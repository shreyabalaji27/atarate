'use strict';
// Adapter for TypeSafe's Jev model: POST https://api.typesafe.ai/v1/systemone (Bearer key).
// Docs: https://docs.typesafe.ai/api/system-one.md. The API key stays on the server.
const { TYPES } = require('../js/classify');

const NONE = 'None of these';
const RETRIES = 2;
const config = () => ({
  key: process.env.TYPESAFE_API_KEY || '',
  model: process.env.JEV_MODEL || 'jev-latest',
  url: process.env.JEV_URL || 'https://api.typesafe.ai/v1/systemone',
  timeout: +(process.env.JEV_TIMEOUT_MS || 15000)
});
const configured = () => !!config().key;

// One request answers everything: a subcategory question is asked for every category up front,
// and only the one belonging to the chosen category is read.
function buildRequest(text, tax) {
  const choice = (instructions, criteria) => ({ type: 'choice', instructions, criteria });
  const questions = {
    category: choice('Which procurement category does this requirement belong to?', Object.fromEntries([
      ...tax.map(c => [c.name, `Covers: ${c.children.map(s => s.name).join(', ')}`]),
      [NONE, 'The requirement does not belong to any other category listed']])),
    request_type: choice('What kind of purchase is being asked for?', TYPES),
    urgent: { type: 'noul', instructions: 'Does the text say this is urgent or time critical?' }
  };
  tax.forEach(c => {
    questions['sub_' + c.id.replace(/\W/g, '_')] = choice(`Assuming this is a "${c.name}" requirement, which subcategory fits best?`,
      Object.fromEntries([...c.children.map(s => [s.name, s.name]), [NONE, 'None of the other subcategories fits']]));
  });
  return { model: config().model, state: text, questions };
}

const unit = n => typeof n === 'number' && n >= 0 && n <= 1;
function readChoice(answers, id, criteria) {
  const a = answers[id];
  if (!a || a.type !== 'choice' || !Object.hasOwn(criteria, a.choice) || !unit(a.confidence) ||
    !a.probabilities || !Object.values(a.probabilities).every(unit)) throw new Error(`Jev returned an invalid answer for "${id}".`);
  return a;
}
function parseResponse(res, request, tax) {
  if (!res || typeof res.model !== 'string' || !res.answers) throw new Error('Jev returned an unexpected response shape.');
  const q = request.questions, cat = readChoice(res.answers, 'category', q.category.criteria);
  const type = readChoice(res.answers, 'request_type', q.request_type.criteria);
  const urgent = res.answers.urgent && res.answers.urgent.noul;
  if (!unit(urgent)) throw new Error('Jev returned an invalid answer for "urgent".');
  const c = tax.find(x => x.name === cat.choice) || null;
  let sub = null, subAnswer = null;
  if (c) {
    const id = 'sub_' + c.id.replace(/\W/g, '_');
    subAnswer = readChoice(res.answers, id, q[id].criteria);
    sub = c.children.find(x => x.name === subAnswer.choice) || null;
  }
  return {
    categoryId: c && c.id, categoryConfidence: cat.confidence,
    subcategoryId: sub && sub.id, subcategoryConfidence: sub ? subAnswer.confidence : null,
    requestType: type.choice, typeConfidence: type.confidence, urgent,
    probabilities: { category: cat.probabilities, subcategory: subAnswer ? subAnswer.probabilities : {} }
  };
}

const wait = ms => new Promise(r => setTimeout(r, ms));
// Retries network errors, timeouts, 429 and 5xx (529 = overloaded) with exponential backoff.
async function call(request) {
  const { key, url, timeout } = config();
  for (let attempt = 1; ; attempt++) {
    let error, retry = true;
    try {
      const r = await fetch(url, {
        method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify(request), signal: AbortSignal.timeout(timeout)
      });
      if (r.ok) {
        try { return { response: await r.json(), attempts: attempt }; }
        catch (e) { error = 'Jev returned a response that is not JSON.'; retry = false; }
      } else {
        error = r.status === 401 ? 'Jev rejected the API key (401).' : `Jev request failed (HTTP ${r.status}).`;
        retry = r.status === 429 || r.status >= 500;
      }
    } catch (e) {
      error = e.name === 'TimeoutError' ? 'Jev did not answer in time.' : 'Could not reach Jev.';
    }
    if (!retry || attempt > RETRIES) throw Object.assign(new Error(error), { attempts: attempt });
    await wait(300 * 2 ** (attempt - 1));
  }
}

module.exports = { configured, config, buildRequest, parseResponse, call };
