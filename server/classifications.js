'use strict';
// Classification pipeline and storage: validate input -> Jev (or keyword rules) -> validate answer -> SQLite.
// Every run and correction is kept in classification_events. Records are visible only to the user who made them.
const rules = require('../js/classify');
const jev = require('./jev');
const { db, q, all, audit, tx, now } = require('./db');

db.exec(`
CREATE TABLE IF NOT EXISTS taxonomy_nodes (
  id TEXT PRIMARY KEY,
  parent_id TEXT REFERENCES taxonomy_nodes(id),
  name TEXT NOT NULL,
  keywords TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS classifications (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  input_text TEXT NOT NULL,
  title TEXT NOT NULL,
  category_id TEXT REFERENCES taxonomy_nodes(id),
  subcategory_id TEXT REFERENCES taxonomy_nodes(id),
  request_type TEXT NOT NULL CHECK (request_type IN ('goods','service','works')),
  category_confidence REAL,
  subcategory_confidence REAL,
  type_confidence REAL,
  urgent REAL,
  status TEXT NOT NULL CHECK (status IN ('classified','needs_review','corrected')),
  provider TEXT NOT NULL CHECK (provider IN ('jev','keyword-rules')),
  model TEXT,
  details TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS classification_attributes (
  id INTEGER PRIMARY KEY,
  classification_id INTEGER NOT NULL REFERENCES classifications(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  value TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('rules','user'))
);
CREATE TABLE IF NOT EXISTS classification_events (
  id INTEGER PRIMARY KEY,
  classification_id INTEGER NOT NULL REFERENCES classifications(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL,
  at TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('classify','reprocess','correct')),
  status TEXT NOT NULL CHECK (status IN ('ok','fallback')),
  provider TEXT,
  model TEXT,
  latency_ms INTEGER,
  attempts INTEGER,
  error TEXT,
  detail TEXT NOT NULL
);
`);

const taxonomy = () => rules.taxonomy(all('classes'));
tx(() => {
  const up = q(`INSERT INTO taxonomy_nodes (id, parent_id, name, keywords) VALUES (?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET parent_id = excluded.parent_id, name = excluded.name, keywords = excluded.keywords`);
  taxonomy().forEach(c => {
    up.run(c.id, null, c.name, c.keywords.join(' '));
    c.children.forEach(s => up.run(s.id, c.id, s.name, s.keywords.join(' ')));
  });
});

class InputError extends Error { constructor(msg, status = 400) { super(msg); this.status = status; } }
function checkText(v) {
  const t = typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim() : '';
  if (t.length < 4) throw new InputError('Describe the requirement in a few words or more.');
  if (t.length > 4000) throw new InputError('Keep the requirement under 4,000 characters.');
  return t;
}

// Runs the decision step. If Jev is not configured or fails, the keyword rules answer instead and the
// record says so; a fallback is never presented as an AI result.
async function decide(text, tax) {
  const steps = [], started = Date.now();
  let t = started;
  const step = (name, ok, note) => { steps.push({ name, ok, ms: Date.now() - t, note }); t = Date.now(); };
  step('Input validated', true, text.length + ' characters');
  let decision, provider = 'keyword-rules', model = null, request = null, response = null, error = null, attempts = 0;
  if (!jev.configured()) step('Jev', false, 'Skipped: TYPESAFE_API_KEY is not set');
  else {
    request = jev.buildRequest(text, tax);
    try {
      const r = await jev.call(request);
      response = r.response; attempts = r.attempts;
      step('Jev answered', true, `${attempts} attempt${attempts > 1 ? 's' : ''}`);
      decision = jev.parseResponse(response, request, tax);
      step('Answer validated', true, 'Choices and scores checked');
      provider = 'jev'; model = response.model;
    } catch (e) {
      error = e.message; attempts = e.attempts || attempts;
      step(response ? 'Answer validated' : 'Jev', false, error);
    }
  }
  if (!decision) { decision = rules.keywordDecision(text, tax); step('Keyword rules', true, 'Used instead of Jev'); }
  const usage = response && response.usage ? response.usage : null;
  return { decision, provider, model, request, response, error, attempts, steps, usage, latency: Date.now() - started, status: error || !jev.configured() ? 'fallback' : 'ok' };
}

function setAttributes(id, attributes) {
  q('DELETE FROM classification_attributes WHERE classification_id = ?').run(id);
  const ins = q('INSERT INTO classification_attributes (classification_id, name, value, source) VALUES (?, ?, ?, ?)');
  attributes.forEach(a => ins.run(id, a.name, a.value, a.source));
}
function addEvent(id, uid, kind, run, detail) {
  q(`INSERT INTO classification_events (classification_id, user_id, at, kind, status, provider, model, latency_ms, attempts, error, detail)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(id, uid, now(), kind, run ? run.status : 'ok', run ? run.provider : null, run ? run.model : null,
    run ? run.latency : null, run ? run.attempts : null, run ? run.error : null, JSON.stringify(detail));
}

async function classify(user, input, existingId) {
  const old = existingId ? get(user, existingId) : null;
  const text = checkText(input == null && old ? old.input : input);
  const tax = taxonomy(), run = await decide(text, tax), d = run.decision;
  const attributes = rules.extract(text);
  const details = { tags: rules.tags(text, tax, d), explanation: rules.explain(text, tax, d, run.provider), probabilities: d.probabilities };
  const id = tx(() => {
    const vals = [text, rules.title(text), d.categoryId, d.subcategoryId, d.requestType, d.categoryConfidence, d.subcategoryConfidence,
      d.typeConfidence, d.urgent, rules.statusFor(d), run.provider, run.model, JSON.stringify(details), now()];
    let cid = existingId;
    if (cid) {
      q(`UPDATE classifications SET input_text = ?, title = ?, category_id = ?, subcategory_id = ?, request_type = ?, category_confidence = ?,
        subcategory_confidence = ?, type_confidence = ?, urgent = ?, status = ?, provider = ?, model = ?, details = ?, updated_at = ? WHERE id = ?`).run(...vals, cid);
    } else {
      cid = Number(q(`INSERT INTO classifications (input_text, title, category_id, subcategory_id, request_type, category_confidence,
        subcategory_confidence, type_confidence, urgent, status, provider, model, details, updated_at, user_id, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(...vals, user.id, now()).lastInsertRowid);
    }
    setAttributes(cid, attributes);
    run.steps.push({ name: 'Saved to SQLite', ok: true, ms: 0, note: 'classifications #' + cid });
    addEvent(cid, user.id, existingId ? 'reprocess' : 'classify', run,
      { steps: run.steps, request: run.request, response: run.response, usage: run.usage, previous: old && snapshot(old) });
    audit(user.id, existingId ? 'classification.reprocess' : 'classification.create', 'classifications/' + cid, { provider: run.provider });
    return cid;
  });
  return get(user, id);
}

const snapshot = c => ({ category: c.category && c.category.name, subcategory: c.subcategory && c.subcategory.name,
  requestType: c.requestType.value, attributes: c.attributes.map(a => ({ name: a.name, value: a.value })), tags: c.tags });

function row(user, id) {
  const r = q('SELECT * FROM classifications WHERE id = ? AND user_id = ?').get(Number(id), user.id);
  if (!r) throw new InputError('Classification not found.', 404);
  return r;
}
function shape(r) {
  const tax = taxonomy(), details = JSON.parse(r.details);
  const ref = (id, confidence) => { const n = id && rules.node(tax, id); return n ? { id, name: n.name, confidence } : null; };
  const attributes = q('SELECT name, value, source FROM classification_attributes WHERE classification_id = ? ORDER BY id').all(r.id).map(a => ({ ...a }));
  const category = ref(r.category_id, r.category_confidence);
  return {
    id: r.id, input: r.input_text, title: r.title, category, subcategory: ref(r.subcategory_id, r.subcategory_confidence),
    requestType: { value: r.request_type, confidence: r.type_confidence }, urgency: r.urgent, status: r.status,
    provider: r.provider, model: r.model, attributes, tags: details.tags, explanation: details.explanation, probabilities: details.probabilities,
    missing: rules.missing({ categoryId: r.category_id, subcategoryId: r.subcategory_id, requestType: r.request_type }, attributes),
    suppliers: category ? all('suppliers').filter(s => s.cls === category.name).map(s => ({ id: s.id, name: s.name, rating: s.rating })) : [],
    createdAt: r.created_at, updatedAt: r.updated_at
  };
}
function get(user, id) {
  const out = shape(row(user, id));
  out.history = q('SELECT at, kind, status, provider, model, latency_ms, attempts, error, detail FROM classification_events WHERE classification_id = ? ORDER BY id DESC')
    .all(out.id).map(e => ({ ...e, detail: JSON.parse(e.detail) }));
  return out;
}
const list = user => q(`SELECT c.id, c.title, c.status, c.provider, c.updated_at, n.name category FROM classifications c
  LEFT JOIN taxonomy_nodes n ON n.id = c.category_id WHERE c.user_id = ? ORDER BY c.updated_at DESC LIMIT 50`).all(user.id);

function correct(user, id, b) {
  const old = get(user, id), tax = taxonomy();
  const cat = tax.find(c => c.id === b.categoryId);
  if (!cat) throw new InputError('Choose a category.');
  const sub = b.subcategoryId ? cat.children.find(s => s.id === b.subcategoryId) : null;
  if (b.subcategoryId && !sub) throw new InputError('That subcategory does not belong to the chosen category.');
  if (!Object.hasOwn(rules.TYPES, b.requestType)) throw new InputError('Choose goods, service or works.');
  const str = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
  if (!Array.isArray(b.attributes) || b.attributes.length > 40 || !b.attributes.every(a => a && str(a.name, 60) && str(a.value, 200)))
    throw new InputError('Each specification needs a name and a value.');
  if (!Array.isArray(b.tags) || b.tags.length > 30 || !b.tags.every(t => str(t, 40))) throw new InputError('Tags must be short words.');
  const note = typeof b.note === 'string' ? b.note.trim().slice(0, 300) : '';
  const attributes = b.attributes.map(a => {
    const name = a.name.trim(), value = a.value.trim();
    const same = old.attributes.find(o => o.name === name && o.value === value);
    return { name, value, source: same ? same.source : 'user' };
  });
  tx(() => {
    // Confidence scores belonged to the machine's choice, so they are cleared where the user changed it.
    const keep = (changed, v) => (changed ? null : v);
    const catChanged = !old.category || old.category.id !== cat.id;
    const subChanged = (old.subcategory ? old.subcategory.id : null) !== (sub ? sub.id : null);
    const details = { tags: [...new Set(b.tags.map(t => t.trim().toLowerCase()))], explanation: [`Confirmed by ${user.name}.`], probabilities: old.probabilities };
    q(`UPDATE classifications SET category_id = ?, subcategory_id = ?, request_type = ?, category_confidence = ?, subcategory_confidence = ?,
      type_confidence = ?, status = 'corrected', details = ?, updated_at = ? WHERE id = ?`).run(cat.id, sub ? sub.id : null, b.requestType,
      keep(catChanged, old.category && old.category.confidence), keep(subChanged, old.subcategory && old.subcategory.confidence),
      keep(old.requestType.value !== b.requestType, old.requestType.confidence), JSON.stringify(details), now(), old.id);
    setAttributes(old.id, attributes);
    addEvent(old.id, user.id, 'correct', null, { before: snapshot(old), after: snapshot(get(user, old.id)), note });
    audit(user.id, 'classification.correct', 'classifications/' + old.id, { category: cat.name });
  });
  return get(user, old.id);
}

// ---------- Technical insights: real schema, counts and rows. Auth tables never expose rows. ----------
const SAMPLES = {
  taxonomy_nodes: () => q('SELECT * FROM taxonomy_nodes ORDER BY id LIMIT 30').all(),
  classifications: u => q('SELECT id, title, category_id, subcategory_id, request_type, category_confidence, status, provider, model, updated_at FROM classifications WHERE user_id = ? ORDER BY id DESC LIMIT 10').all(u.id),
  classification_attributes: u => q('SELECT a.* FROM classification_attributes a JOIN classifications c ON c.id = a.classification_id WHERE c.user_id = ? ORDER BY a.id DESC LIMIT 15').all(u.id),
  classification_events: u => q('SELECT id, classification_id, at, kind, status, provider, latency_ms, error FROM classification_events WHERE user_id = ? ORDER BY id DESC LIMIT 10').all(u.id),
  records: () => q('SELECT col, id, data, updated_at FROM records WHERE scope = 0 ORDER BY seq DESC LIMIT 10').all(),
  audit: u => q('SELECT id, at, action, target FROM audit WHERE user_id = ? ORDER BY id DESC LIMIT 10').all(u.id)
};
function system(user) {
  const tables = q("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(({ name }) => ({
    name,
    rows: q(`SELECT COUNT(*) n FROM "${name}"`).get().n,
    columns: q(`PRAGMA table_info("${name}")`).all().map(c => c.name),
    links: q(`PRAGMA foreign_key_list("${name}")`).all().map(f => `${f.from} → ${f.table}.${f.to}`),
    sample: SAMPLES[name] ? SAMPLES[name](user).map(r => ({ ...r })) : null
  }));
  const events = q('SELECT classification_id, at, kind, status, provider, model, latency_ms, attempts, error, detail FROM classification_events WHERE user_id = ? ORDER BY id DESC LIMIT 20')
    .all(user.id).map(e => ({ ...e, detail: JSON.parse(e.detail) }));
  const c = jev.config();
  return {
    jev: { configured: jev.configured(), model: c.model, endpoint: c.url, timeoutMs: c.timeout,
      lastSuccess: events.find(e => e.provider === 'jev') || null, lastFailure: events.find(e => e.error) || null },
    tables, events, threshold: rules.THRESHOLD
  };
}

module.exports = { classify, get, list, correct, system, taxonomy, InputError };
