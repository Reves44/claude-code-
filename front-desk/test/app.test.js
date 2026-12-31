import test from 'node:test';
import assert from 'node:assert/strict';
import { INDUSTRIES, companyFrom } from '../public/industries.js';
import { startChat, reply, flow, hoursText, calendar } from '../public/engine.js';
import { createServer } from '../server.js';

const NOW = new Date('2026-06-10T15:00:00Z'); // Wednesday, 11 AM in New York
const C = (k, x) => ({ ...companyFrom(k, x), id: 'c' });
const say = (c, h, ...t) => { for (const x of t) reply(c, h, x, NOW); return h; };
const last = h => h.messages.at(-1).text;

test('every industry runs from greeting to sent request', () => {
  assert.ok(INDUSTRIES.length >= 45); assert.equal(new Set(INDUSTRIES.map(i => i.key)).size, INDUSTRIES.length);
  for (const i of INDUSTRIES) for (const first of i.services) {
    const c = C(i.key), h = startChat(c, NOW); say(c, h, first);
    for (let n = 0; n < 20 && !h.done; n++) {
      const s = h.step; say(c, h, { name: 'Alex Morgan', phone: '555-010-0199', email: 'Skip', address: '12 Main Street' }[s] || h.chips[0] || 'Some detail');
      assert.notEqual(h.step, s, `${i.key} is stuck on ${s}`);
    }
    assert.ok(h.done, i.key); assert.equal(h.data.phone, '(555) 010-0199');
    for (const k of flow(c, h.data)) assert.notEqual(h.data[k], undefined, `${i.key} ${k}`);
    assert.ok(i.questions.every(q => q.label && q.ask) && i.faqs.every(f => f.q && f.a));
  }
});
test('answers questions without losing its place', () => {
  const c = C('dental'), h = startChat(c, NOW);
  say(c, h, 'What are your hours?'); assert.match(last(h), /Monday to Friday, 9 AM to 5 PM/); assert.equal(h.step, 'service');
  say(c, h, 'do you take my insurance?'); assert.match(last(h), /Coverage depends/);
  say(c, h, 'Cleaning and exam', 'New', 'Yes', 'How much is it?'); assert.match(last(h), /Prices depend/); assert.equal(h.step, 'name');
  say(c, h, "I'm Alex Morgan"); assert.equal(h.data.name, 'Alex Morgan');
  say(c, h, 'What color is your building?'); assert.match(last(h), /pass your question/); assert.equal(h.data.asked.length, 1);
});
test('urgent requests get a safety notice and skip scheduling', () => {
  const c = C('plumbing'), h = startChat(c, NOW); say(c, h, 'A burst pipe is flooding my kitchen');
  assert.ok(h.data.urgent && h.messages.some(m => m.alert)); assert.equal(h.step, 'name'); assert.ok(!flow(c, h.data).includes('day'));
  const k = startChat(c, NOW); say(c, k, 'It is not an emergency, just a clogged drain'); assert.ok(!k.data.urgent);
  const d = C('it'), m = startChat(d, NOW); say(d, m, 'Email', 'Just me', 'Not urgent'); assert.ok(!m.data.urgent);
});
test('scheduling respects opening hours', () => {
  const c = C('dental'), h = startChat(c, NOW); say(c, h, 'Whitening', 'New', 'No', 'Alex Morgan', '5550100199', 'Skip');
  assert.equal(h.step, 'day'); say(c, h, 'Sunday'); assert.match(last(h), /closed on Sunday/);
  say(c, h, 'Friday at 9 pm'); assert.equal(h.step, 'time'); say(c, h, '8 pm'); assert.match(last(h), /outside our hours/);
  say(c, h, '2:30 pm'); assert.equal(h.data.day, '2026-06-12'); assert.equal(h.data.time, '2:30 PM');
  say(c, h, 'No, that is all', 'Change something', 'Day', 'Monday', 'Morning'); assert.equal(h.step, 'review'); assert.equal(h.data.day, '2026-06-15');
  say(c, h, 'Change something', 'Name', 'Sam Lee'); assert.equal(h.step, 'review'); assert.equal(h.data.name, 'Sam Lee');
  assert.equal(calendar(c, new Date('2026-06-10T20:30:00Z'))[0].hours, null); assert.match(hoursText(C('towing')), /every day, 24 hours/);
});
test('rejects bad contact details', () => {
  const c = C('salon'), h = startChat(c, NOW); say(c, h, 'Haircut', 'No preference', 'Short', '12345'); assert.equal(h.step, 'name');
  say(c, h, 'Alex', '12345'); assert.equal(h.step, 'phone'); say(c, h, '555 010 0199', 'nope@'); assert.equal(h.step, 'email');
});

test('server: accounts, client separation, leads and notifications', async t => {
  const sent = [], app = createServer({ setupCode: 'abc', send: async (u, o) => { sent.push([u, JSON.parse(o.body)]); return { status: 200 }; } });
  await new Promise(r => app.server.listen(0, r)); t.after(() => { app.server.close(); app.server.closeAllConnections(); });
  const base = `http://localhost:${app.server.address().port}`; let cookie = '';
  const call = async (m, args = {}, auth = true) => { const r = await fetch(`${base}/api/${m}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(auth && { cookie }) }, body: JSON.stringify(args) }); if (r.headers.get('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0]; return { status: r.status, ...(await r.json()) }; };
  assert.equal((await call('overview')).status, 401); assert.equal((await call('constructor')).status, 404);
  assert.equal((await call('setup', { code: 'no', password: 'long enough pw' })).status, 403);
  assert.equal((await call('setup', { code: 'abc', password: 'long enough pw' })).status, 200);
  assert.equal((await call('setup', { code: 'abc', password: 'long enough pw' })).status, 409);
  const one = await call('saveCompany', companyFrom('towing', { name: 'Tow One', webhook: 'https://example.com/hook' })), two = await call('saveCompany', companyFrom('salon', { name: 'Tow One' }));
  assert.equal(one.slug, 'tow-one'); assert.equal(two.slug, 'tow-one-2');
  assert.equal((await call('saveCompany', { ...one, webhook: 'http://x' })).status, 400);
  const pub = await call('company', { slug: 'tow-one' }, false); assert.equal(pub.portalToken, undefined); assert.equal(pub.webhook, undefined);
  let h = await call('chatStart', { slug: 'tow-one' }, false);
  for (const x of ['Tow', 'Honda Civic', 'No, I am near traffic', 'Alex Morgan', '555-010-0199', 'Mile 12', 'No, that is all', 'Send request']) h = await call('chatSend', { id: h.id, text: x }, false);
  assert.ok(h.done); assert.deepEqual(sent.map(x => x[1].event), ['lead.urgent', 'request.completed']);
  const p1 = await call('portal', { token: one.portalToken }, false), p2 = await call('portal', { token: two.portalToken }, false);
  assert.equal(p1.leads.length, 1); assert.equal(p2.leads.length, 0); assert.equal((await call('portal', {}, false)).status, 404);
  assert.equal((await call('portalLead', { token: two.portalToken, id: p1.leads[0].id, patch: { status: 'won' } }, false)).status, 404);
  assert.equal((await call('updateLead', { id: p1.leads[0].id, patch: { status: 'won', value: 250 } })).value, 250);
  assert.equal((await call('overview')).won, 250);
  await call('addSamples'); assert.equal((await call('companies', {})).status, 200); const o = await call('overview'); assert.equal(o.leads, 7); assert.equal(o.companies, 8); assert.equal(sent.length, 2);
  await call('removeSamples'); assert.equal((await call('overview')).leads, 1);
  const old = cookie; await call('signOut'); cookie = old; assert.equal((await call('leads')).status, 401);
  assert.equal((await call('signIn', { password: 'wrong' })).status, 401); assert.equal((await call('signIn', { password: 'long enough pw' })).status, 200);
  assert.equal((await fetch(base + '/server.js')).status, 404); assert.match((await fetch(base + '/c/tow-one')).headers.get('content-security-policy'), /ancestors \*/);
  assert.match((await fetch(base + '/')).headers.get('content-security-policy') || '', /ancestors 'none'/);
});
