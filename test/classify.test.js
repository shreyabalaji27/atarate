'use strict';
// End-to-end tests against a temporary database and a LOCAL STUB standing in for Jev.
// They prove the pipeline, validation and fallback; they do not prove the real Jev service works.
const test = require('node:test'), assert = require('node:assert');
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const { spawn } = require('child_process');
const rules = require('../js/classify');

test('rules extract specifications and avoid substring matches', () => {
  const a = Object.fromEntries(rules.extract('We need 240 LED lights 150W for the main warehouse by 5 November. Budget $48,000.').map(x => [x.name, x.value]));
  assert.equal(a.Quantity, '240');
  assert.equal(a['Power rating'], '150W');
  assert.equal(a['Needed by'], '5 November');
  assert.equal(a.Budget, '$48,000');
  assert.match(a.Location, /warehouse/);
  assert.equal(rules.title('Hi team, we need 3 pallets'), 'we need 3 pallets');
  assert.equal(rules.title('Hello,\nBurst pipe in the office'), 'Burst pipe in the office');
  const tax = rules.taxonomy([{ id: 'C-2', name: 'HVAC & air', kw: 'air filter' }]);
  assert.equal(rules.keywordDecision('60 office chairs', tax).categoryId, null);
});

const PORT = 8791;
let stub, server, dir, log = '', cookie = '', mode = 'ok';

function answer(question, pick) {
  const names = Object.keys(question.criteria), choice = names.includes(pick) ? pick : names[0];
  return { type: 'choice', choice, confidence: 0.9, probabilities: Object.fromEntries(names.map(n => [n, n === choice ? 0.9 : 0.1 / (names.length - 1)])) };
}
async function api(p, body, jar = cookie) {
  const r = await fetch(`http://localhost:${PORT}/api/${p}`, { method: body ? 'POST' : 'GET', headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), Cookie: jar }, body: body && JSON.stringify(body) });
  return { status: r.status, cookie: (r.headers.get('set-cookie') || '').split(';')[0], ...(await r.json()) };
}
async function signUp(email) {
  const reg = await api('auth/register', { name: 'Test', email, password: 'long-enough-password', role: 'buyer', company: 'Northwind Facilities', consent: true }, '');
  await new Promise(r => setTimeout(r, 100));
  const code = [...log.matchAll(/confirmation code is (\d{6})/g)].pop()[1];
  return (await api('auth/confirm', { challenge: reg.challenge, code }, '')).cookie;
}

test.before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atarate-test-'));
  stub = http.createServer((req, res) => {
    let raw = '';
    req.on('data', c => (raw += c));
    req.on('end', () => {
      if (mode === 'down') { res.writeHead(529); return res.end('{}'); }
      const { questions } = JSON.parse(raw), answers = {};
      for (const [id, q] of Object.entries(questions)) {
        answers[id] = q.type === 'noul' ? { type: 'noul', noul: 0.1 } : answer(q, id === 'category' ? 'Electrical & lighting' : id === 'request_type' ? 'goods' : 'Lighting');
      }
      if (mode === 'invalid') answers.category.choice = 'Made-up category';
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ model: 'stub-model', answers, usage: { input_tokens: 1, output_tokens: 1 } }));
    });
  });
  await new Promise(r => stub.listen(0, r));
  // Blank SMTP values override anything in .env, so tests never send real email.
  server = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'server.js')], {
    env: { ...process.env, PORT: String(PORT), DB_PATH: path.join(dir, 't.db'), SMTP_HOST: '', SMTP_USER: '', SMTP_PASS: '', TYPESAFE_API_KEY: 'test-key', JEV_URL: `http://localhost:${stub.address().port}` }
  });
  server.stdout.on('data', d => (log += d));
  server.stderr.on('data', d => (log += d));
  for (let i = 0; i < 50 && !log.includes('running'); i++) await new Promise(r => setTimeout(r, 100));
  cookie = await signUp('one@example.test');
});
test.after(async () => {
  const closed = new Promise(r => server.once('close', r));
  server.kill(); stub.close(); await closed;
  fs.rmSync(dir, { recursive: true, force: true });
});

test('classification needs sign-in and valid input', async () => {
  assert.equal((await api('classify', { text: 'LED lights' }, '')).status, 401);
  assert.equal((await api('classify', { text: 'a' })).status, 400);
});

test('classify, correct, reprocess and retrieve', async () => {
  const { classification: c } = await api('classify', { text: 'We need 240 LED lights 150W' });
  assert.equal(c.provider, 'jev');
  assert.equal(c.status, 'classified');
  assert.equal(c.subcategory.name, 'Lighting');
  assert.equal(c.suppliers.length, 2);
  assert.ok(!JSON.stringify(c.history).includes('test-key'));

  const bad = await api(`classifications/${c.id}/correct`, { categoryId: 'C-1', subcategoryId: 'C-2.1', requestType: 'goods', attributes: [], tags: [] });
  assert.equal(bad.status, 400);
  const fixed = (await api(`classifications/${c.id}/correct`, { categoryId: 'C-3', subcategoryId: null, requestType: 'works', attributes: [{ name: 'Quantity', value: '200' }], tags: ['racking'], note: 'wrong' })).classification;
  assert.equal(fixed.status, 'corrected');
  assert.equal(fixed.category.confidence, null);
  assert.equal(fixed.attributes[0].source, 'user');
  assert.equal(fixed.history[0].detail.before.category, 'Electrical & lighting');

  const again = (await api(`classifications/${c.id}/reprocess`, {})).classification;
  assert.equal(again.history.length, 3);
  assert.equal((await api(`classifications/${c.id}`)).classification.category.name, 'Electrical & lighting');
});

test('Jev failure or invalid answer falls back and is recorded', async () => {
  for (const [m, error] of [['down', /HTTP 529/], ['invalid', /invalid answer/]]) {
    mode = m;
    const { classification: c } = await api('classify', { text: 'burst pipe under the sink' });
    assert.equal(c.provider, 'keyword-rules');
    assert.equal(c.status, 'needs_review');
    assert.match(c.history[0].error, error);
    assert.equal(c.history[0].attempts, m === 'down' ? 3 : 1);
  }
  mode = 'ok';
});

test('users cannot see each other\'s records; system view hides account rows', async () => {
  const other = await signUp('two@example.test');
  assert.equal((await api('classifications/1', null, other)).status, 404);
  assert.equal((await api('classifications', null, other)).items.length, 0);
  const sys = await api('system');
  for (const name of ['users', 'sessions', 'codes', 'emails']) assert.equal(sys.tables.find(t => t.name === name).sample, null);
  assert.equal((await api('system', null, other)).events.length, 0);
});
