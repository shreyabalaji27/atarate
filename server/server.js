'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
try { process.loadEnvFile(path.join(ROOT, '.env')); } catch (e) { /* no .env: defaults + dev-mode email */ }
const store = require('./db'), mail = require('./mail');
const cls = require('./classifications');
const { q, all, get, put, replaceList, audit, tx, now, SHARED } = store;

const PORT = +(process.env.PORT || 8000);
const SECURE = process.env.COOKIE_SECURE === '1';
const SESSION_MS = 8 * 3600e3, CODE_MS = 10 * 60e3, MAX_TRIES = 5;
const sha = s => crypto.createHash('sha256').update(s).digest('hex');

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const fail = (status, msg) => { throw new HttpError(status, msg); };

// ---------- passwords, codes, sessions ----------
const SCRYPT = { N: 16384, r: 8, p: 1 };
function hashPw(pw) {
  const salt = crypto.randomBytes(16);
  return `scrypt$${salt.toString('hex')}$${crypto.scryptSync(pw, salt, 64, SCRYPT).toString('hex')}`;
}
function checkPw(pw, stored) {
  const [, salt, hash] = stored.split('$');
  return crypto.timingSafeEqual(crypto.scryptSync(pw, Buffer.from(salt, 'hex'), 64, SCRYPT), Buffer.from(hash, 'hex'));
}
const DUMMY = hashPw(crypto.randomBytes(12).toString('hex'));

function issueCode(uid, purpose) {
  q('UPDATE codes SET used = 1 WHERE user_id = ? AND purpose = ? AND used = 0').run(uid, purpose);
  const id = crypto.randomBytes(16).toString('hex'), code = String(crypto.randomInt(0, 1e6)).padStart(6, '0');
  q('INSERT INTO codes (id, user_id, purpose, code_hash, expires_at) VALUES (?, ?, ?, ?, ?)').run(id, uid, purpose, sha(id + code), Date.now() + CODE_MS);
  return { id, code };
}
function useCode(id, code) {
  const c = typeof id === 'string' ? q('SELECT * FROM codes WHERE id = ?').get(id) : null;
  if (!c || c.used || c.expires_at < Date.now()) fail(400, 'This code has expired. Go back and sign in again for a new one.');
  if (c.attempts >= MAX_TRIES) fail(429, 'Too many wrong codes. Go back and sign in again for a new one.');
  if (!/^\d{6}$/.test(code || '') || sha(id + code) !== c.code_hash) {
    q('UPDATE codes SET attempts = attempts + 1 WHERE id = ?').run(id);
    fail(400, 'That code is not right.');
  }
  q('UPDATE codes SET used = 1 WHERE id = ?').run(id);
  return c;
}
function startSession(res, uid) {
  const token = crypto.randomBytes(32).toString('base64url');
  q('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)').run(sha(token), uid, Date.now() + SESSION_MS, now());
  res.setHeader('Set-Cookie', `sid=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_MS / 1000}${SECURE ? '; Secure' : ''}`);
}
const sid = req => (/(?:^|;\s*)sid=([^;]+)/.exec(req.headers.cookie || '') || [])[1];
function currentUser(req) {
  const t = sid(req);
  return t ? q('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?').get(sha(t), Date.now()) || null : null;
}
const pub = u => u && { id: u.id, name: u.name, email: u.email, role: u.role, company: u.company };
const mask = e => e.replace(/^(.).*(@.*)$/, '$1•••$2');

// In-memory rate limit for auth endpoints.
const hits = new Map();
function limit(key, max = 10, win = 15 * 60e3) {
  const t = Date.now(), a = (hits.get(key) || []).filter(x => t - x < win);
  a.push(t); hits.set(key, a);
  if (a.length > max) fail(429, 'Too many attempts. Wait a few minutes and try again.');
}

async function email(user, subject, text) {
  let status;
  try { status = await mail.send(user.email, subject, text); } catch (e) { status = 'failed'; console.error('Email failed:', e.message); }
  q('INSERT INTO emails (at, user_id, to_addr, subject, status) VALUES (?, ?, ?, ?, ?)').run(now(), user.id, user.email, subject, status);
  return status;
}
const DATA_NOTICE = `What we store about you:
- Your name, email address, role and company.
- Your password, as a salted scrypt hash (never the password itself).
- One-time codes, stored only as hashes and valid for 10 minutes.
- A log of the actions you take (for example awarding or accepting an offer) and of the emails we send you.

How it is used: to sign you in, to send you sign-in codes, and to confirm the decisions you make in Atarate.
It is not shared with anyone else.`;

// ---------- validation ----------
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const text = (v, max = 200) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const companies = () => [...new Set([...all('suppliers').map(s => s.name), ...all('quotes').map(x => x.supplier)])].sort();

// Fields and allowed statuses for collections the front end writes back. Field names match js/data.js.
const SCHEMA = {
  reqs: { id: /^REQ-\d{1,9}$/, f: { title: 's', dept: 's', budget: 'n', due: 'd', status: 's', by: 's?', cls: 's?' }, st: ['status', ['Draft', 'Open', 'Quoting', 'Awarded', 'Closed']] },
  orders: { id: /^PO-\d{1,9}$/, f: { supplier: 's', item: 's', amount: 'n', eta: 's', status: 's' }, st: ['status', ['Processing', 'In transit', 'Delivered', 'Cancelled']] },
  appr: { id: /^AP-\d{1,9}$/, f: { item: 's', amount: 'n', by: 's', state: 's' }, st: ['state', ['Pending', 'Approved', 'Rejected', 'Withdrawn']] },
  grn: { id: /^GR-\d{1,9}$/, f: { po: 's', item: 's', supplier: 's', due: 'd', status: 's' }, st: ['status', ['Awaiting', 'Received']] },
  exc: { id: /^EX-\d{1,9}$/, f: { title: 's', ref: 's', owner: 's', opened: 'd', status: 's' }, st: ['status', ['Open', 'Resolved']] }
};
function clean(col, it) {
  const s = SCHEMA[col], out = {};
  if (!it || typeof it !== 'object' || !s.id.test(it.id)) fail(400, `Invalid ${col} record id.`);
  out.id = it.id;
  for (const [k, t] of Object.entries(s.f)) {
    const v = it[k];
    if (t.endsWith('?') && v == null) continue;
    const ok = t[0] === 'n' ? typeof v === 'number' && isFinite(v) && v >= 0 && v < 1e12
      : t[0] === 'd' ? typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) : text(v, 300);
    if (!ok) fail(400, `${it.id}: "${k}" is missing or invalid.`);
    out[k] = typeof v === 'string' ? v.trim() : v;
  }
  if (!s.st[1].includes(out[s.st[0]])) fail(400, `${it.id}: "${out[s.st[0]]}" is not a valid ${s.st[0]}.`);
  return out;
}
const nextId = (col, prefix, base) => prefix + (Math.max(base, ...all(col).map(r => +String(r.id).split('-')[1] || 0)) + 1);

// ---------- offers ----------
function offerAction(u, id, act) {
  return tx(() => {
    const o = get('quotes', id);
    if (!o) fail(404, 'Offer not found.');
    const req = get('reqs', o.req), others = all('quotes').filter(x => x.req === o.req && x.id !== o.id);
    const notify = [];
    if (act === 'award' || act === 'reject') {
      if (u.role !== 'buyer') fail(403, 'Only buyer accounts can award or reject offers.');
      if (o.status !== 'Open') fail(409, `This offer is already ${o.status.toLowerCase()}.`);
      if (act === 'award') {
        const taken = others.find(x => x.status === 'Awarded' || x.status === 'Accepted');
        if (taken) fail(409, `${o.req} is already awarded to ${taken.supplier}.`);
        const po = nextId('orders', 'PO-', 2200), ap = nextId('appr', 'AP-', 310), title = req ? req.title : o.req;
        put('orders', po, { id: po, supplier: o.supplier, item: title, amount: o.price, eta: new Date(Date.now() + o.lead * 864e5).toISOString().slice(0, 10), status: 'Processing' }, u.id);
        put('appr', ap, { id: ap, item: title + ' PO', amount: o.price, by: u.name, state: 'Pending' }, u.id);
        if (req) put('reqs', req.id, { ...req, status: 'Awarded' }, u.id);
        Object.assign(o, { status: 'Awarded', po, ap, awardedBy: u.id, awardedAt: now() });
      } else Object.assign(o, { status: 'Rejected', rejectedBy: u.id, rejectedAt: now() });
      q("SELECT * FROM users WHERE role = 'seller' AND company = ? AND verified = 1").all(o.supplier).forEach(s => notify.push(s));
    } else {
      if (u.role !== 'seller' || u.company !== o.supplier) fail(403, 'Only the supplier who made this offer can accept or decline the award.');
      if (o.status !== 'Awarded') fail(409, 'Only an awarded offer can be accepted or declined.');
      if (act === 'accept') Object.assign(o, { status: 'Accepted', acceptedBy: u.id, acceptedAt: now() });
      else {
        Object.assign(o, { status: 'Declined', declinedBy: u.id, declinedAt: now() });
        const po = get('orders', o.po), ap = get('appr', o.ap);
        if (po) put('orders', po.id, { ...po, status: 'Cancelled' }, u.id);
        if (ap && ap.state === 'Pending') put('appr', ap.id, { ...ap, state: 'Withdrawn' }, u.id);
        if (req) put('reqs', req.id, { ...req, status: 'Quoting' }, u.id);
      }
      const b = o.awardedBy && q('SELECT * FROM users WHERE id = ?').get(o.awardedBy);
      if (b) notify.push(b);
    }
    put('quotes', o.id, o, u.id);
    audit(u.id, 'offer.' + act, 'quotes/' + o.id, { req: o.req, supplier: o.supplier, price: o.price });
    return { o, notify };
  });
}
const PAST = { award: 'awarded', reject: 'rejected', accept: 'accepted', decline: 'declined' };

// ---------- HTTP ----------
function body(req) {
  return new Promise((resolve, reject) => {
    let n = 0; const chunks = [];
    req.on('data', c => { n += c.length; if (n > 200e3) { reject(new HttpError(413, 'Request too large.')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks)) : {}); } catch (e) { reject(new HttpError(400, 'Invalid JSON.')); } });
    req.on('error', reject);
  });
}
const send = (res, status, obj) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
const need = u => u || fail(401, 'Please sign in first.');

async function api(req, res, p) {
  const m = req.method, ip = req.socket.remoteAddress;
  if (m !== 'GET') {
    const o = req.headers.origin;
    if (o && o !== `http://${req.headers.host}` && o !== `https://${req.headers.host}`) fail(403, 'Cross-site request blocked.');
    if (!/^application\/json/.test(req.headers['content-type'] || '')) fail(415, 'Send JSON.');
  }
  const b = m === 'GET' ? {} : await body(req), u = currentUser(req);

  if (m === 'GET' && p === 'state') {
    const data = {}; SHARED.forEach(c => (data[c] = all(c)));
    return send(res, 200, { user: pub(u), mail: mail.mode(), companies: companies(), data,
      mine: { stars: u ? all('stars', u.id) : [], done: u ? all('done', u.id) : [] } });
  }
  if (m === 'POST' && p === 'auth/register') {
    limit('reg:' + ip);
    const name = b.name, em = String(b.email || '').trim().toLowerCase(), role = b.role, company = String(b.company || '').trim();
    if (!text(name, 80)) fail(400, 'Enter your name.');
    if (!EMAIL.test(em)) fail(400, 'Enter a valid email address.');
    if (typeof b.password !== 'string' || b.password.length < 10 || b.password.length > 200) fail(400, 'Use a password of at least 10 characters.');
    if (!['buyer', 'seller'].includes(role)) fail(400, 'Choose buyer or seller.');
    if (!text(company, 120)) fail(400, 'Enter your company.');
    if (role === 'seller' && !companies().includes(company)) fail(400, 'Choose your company from the supplier list.');
    if (b.consent !== true) fail(400, 'Please agree to how your data is used.');
    const ex = q('SELECT * FROM users WHERE email = ?').get(em);
    if (ex && ex.verified) fail(409, 'An account with this email already exists. Sign in instead.');
    const uid = tx(() => {
      if (ex) q('DELETE FROM users WHERE id = ?').run(ex.id);
      const r = q('INSERT INTO users (email, name, role, company, pw_hash, consent_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(em, name.trim(), role, company, hashPw(b.password), now(), now());
      audit(r.lastInsertRowid, 'user.register', 'users/' + r.lastInsertRowid, { role, company });
      return Number(r.lastInsertRowid);
    });
    const user = q('SELECT * FROM users WHERE id = ?').get(uid), c = issueCode(uid, 'verify');
    await email(user, 'Confirm your Atarate account', `Hi ${user.name},\n\nYour Atarate confirmation code is ${c.code}. It expires in 10 minutes.\n\n${DATA_NOTICE}\n\nIf you did not create this account, ignore this email and it will not be activated.`);
    return send(res, 200, { challenge: c.id, purpose: 'verify', to: mask(em), mail: mail.mode() });
  }
  if (m === 'POST' && p === 'auth/login') {
    const em = String(b.email || '').trim().toLowerCase();
    limit('login:' + ip, 20); limit('login:' + em);
    const user = q('SELECT * FROM users WHERE email = ?').get(em);
    const ok = checkPw(String(b.password || ''), user ? user.pw_hash : DUMMY) && !!user;
    if (!ok) { audit(user ? user.id : null, 'auth.login_failed', null, null); fail(401, 'Email or password is not right.'); }
    const purpose = user.verified ? 'login' : 'verify', c = issueCode(user.id, purpose);
    await email(user, purpose === 'login' ? 'Your Atarate sign-in code' : 'Confirm your Atarate account',
      `Hi ${user.name},\n\nYour Atarate ${purpose === 'login' ? 'sign-in' : 'confirmation'} code is ${c.code}. It expires in 10 minutes.\n\nIf this was not you, change your password; nobody can sign in without this code.`);
    return send(res, 200, { challenge: c.id, purpose, to: mask(em), mail: mail.mode() });
  }
  if (m === 'POST' && p === 'auth/confirm') {
    limit('code:' + ip, 30);
    const c = useCode(b.challenge, String(b.code || '').trim());
    if (c.purpose === 'verify') q('UPDATE users SET verified = 1 WHERE id = ?').run(c.user_id);
    const user = q('SELECT * FROM users WHERE id = ?').get(c.user_id);
    startSession(res, user.id);
    audit(user.id, c.purpose === 'verify' ? 'user.verified' : 'auth.login', 'users/' + user.id, null);
    if (c.purpose === 'verify') await email(user, 'Your Atarate account is confirmed',
      `Hi ${user.name},\n\nYour email address is confirmed and your ${user.role} account for ${user.company} is active.\n\n${DATA_NOTICE}\n\nYou agreed to this on ${user.consent_at.slice(0, 10)}. You can see what we hold under "Your record" in Atarate.`);
    return send(res, 200, { user: pub(user) });
  }
  if (m === 'POST' && p === 'auth/logout') {
    const t = sid(req); if (t) q('DELETE FROM sessions WHERE token_hash = ?').run(sha(t));
    if (u) audit(u.id, 'auth.logout', null, null);
    res.setHeader('Set-Cookie', 'sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
    return send(res, 200, { ok: true });
  }
  if (m === 'GET' && p === 'me/data') {
    need(u);
    return send(res, 200, {
      user: { ...pub(u), verified: !!u.verified, consentAt: u.consent_at, createdAt: u.created_at, password: 'Stored as a salted scrypt hash' },
      emails: q('SELECT at, subject, status FROM emails WHERE user_id = ? ORDER BY id DESC LIMIT 50').all(u.id),
      actions: q('SELECT at, action, target FROM audit WHERE user_id = ? ORDER BY id DESC LIMIT 50').all(u.id)
    });
  }
  let r;
  if (m === 'POST' && p === 'classify') {
    need(u); limit('classify:' + u.id, 30);
    return send(res, 200, { classification: await cls.classify(u, b.text) });
  }
  if (m === 'GET' && p === 'classifications') { need(u); return send(res, 200, { items: cls.list(u) }); }
  if (m === 'GET' && (r = /^classifications\/(\d+)$/.exec(p))) { need(u); return send(res, 200, { classification: cls.get(u, r[1]) }); }
  if (m === 'POST' && (r = /^classifications\/(\d+)\/(correct|reprocess)$/.exec(p))) {
    need(u);
    if (r[2] === 'correct') return send(res, 200, { classification: cls.correct(u, r[1], b) });
    limit('classify:' + u.id, 30);
    return send(res, 200, { classification: await cls.classify(u, b.text, Number(r[1])) });
  }
  if (m === 'GET' && p === 'system') { need(u); return send(res, 200, cls.system(u)); }
  if (m === 'PUT' && (r = /^data\/(\w+)$/.exec(p))) {
    need(u); const col = r[1], items = b.items;
    if (!Array.isArray(items) || items.length > 2000) fail(400, 'Send an "items" array.');
    if (col === 'stars' || col === 'done') {
      if (!items.every(x => typeof x === 'string' && /^[\w-]{1,40}$/.test(x))) fail(400, 'Invalid ids.');
      tx(() => replaceList(col, u.id, [...new Set(items)], u.id));
      return send(res, 200, { ok: true });
    }
    if (!SCHEMA[col]) fail(404, 'Unknown collection.');
    if (u.role !== 'buyer') fail(403, 'Only buyer accounts can change this.');
    const rows = items.map(it => clean(col, it));
    const changed = tx(() => rows.filter(it => {
      const old = get(col, it.id), merged = old ? { ...old, ...it } : it, a = put(col, it.id, merged, u.id);
      if (a) audit(u.id, col + '.' + a, col + '/' + it.id, it);
      return a;
    }).length);
    return send(res, 200, { ok: true, changed });
  }
  if (m === 'POST' && (r = /^offers\/([\w-]+)\/(award|reject|accept|decline)$/.exec(p))) {
    need(u);
    const { o, notify } = offerAction(u, r[1], r[2]), past = PAST[r[2]], what = `${o.supplier}'s offer of $${Number(o.price).toLocaleString('en-US')} on ${o.req}`;
    await email(u, `Confirmed: you ${past} an offer`, `Hi ${u.name},\n\nThis confirms that you ${past} ${what} on ${now().slice(0, 16).replace('T', ' ')} UTC.\n\nIf this was not you, contact your administrator.`);
    for (const n of notify) await email(n, `Offer ${past}: ${o.req}`, `Hi ${n.name},\n\n${u.name} (${u.company}) ${past} ${what}.${r[2] === 'award' ? '\n\nSign in to Atarate to accept or decline the award.' : ''}`);
    return send(res, 200, { offer: o });
  }
  fail(404, 'Not found.');
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const STATIC = /^\/(index\.html|css\/[\w.-]+\.css|js\/[\w.-]+\.js)$/;
const HEADERS = {
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
};

http.createServer(async (req, res) => {
  Object.entries(HEADERS).forEach(([k, v]) => res.setHeader(k, v));
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url.pathname.slice(5));
    const p = url.pathname === '/' ? '/index.html' : url.pathname;
    if (req.method !== 'GET' || !STATIC.test(p)) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    fs.readFile(path.join(ROOT, p), (err, buf) => {
      if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)], 'Cache-Control': 'no-cache' }); res.end(buf);
    });
  } catch (e) {
    const known = e instanceof HttpError || e instanceof cls.InputError;
    if (!known) console.error(e);
    if (!res.headersSent) send(res, e.status || 500, { error: known ? e.message : 'Something went wrong on the server.' });
  }
}).listen(PORT, () => console.log(`Atarate running at http://localhost:${PORT}  (email: ${mail.mode() === 'dev' ? 'DEV MODE, codes print here' : 'SMTP'}; Jev: ${process.env.TYPESAFE_API_KEY ? 'key set' : 'no API key, keyword rules'})`));
