import { INDUSTRIES, GROUPS, industry, companyFrom } from './industries.js';
import { startChat, reply, summary, dayLabel } from './engine.js';

const PREVIEW = document.documentElement.dataset.mode === 'preview';
const $ = (s, r = document) => r.querySelector(s), app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const toast = m => { const t = $('#toast'); t.textContent = m; clearTimeout(toast.t); toast.t = setTimeout(() => t.textContent = '', 3500); };
const STATUS = { new: 'New', contacted: 'Contacted', booked: 'Booked', won: 'Won', lost: 'Lost' };
const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const when = t => { const s = (Date.now() - t) / 6e4; return s < 1 ? 'Just now' : s < 60 ? `${Math.floor(s)} min ago` : s < 1440 ? `${Math.floor(s / 60)} hr ago` : new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
const money = n => '$' + Number(n || 0).toLocaleString('en-US');
const inkOn = c => { const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return v[0] * .299 + v[1] * .587 + v[2] * .114 > 150 ? '#111' : '#fff'; };
const dl = xs => `<dl>${xs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
const opts = (xs, v) => xs.map(([k, n]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(n)}</option>`).join('');
const industryOpts = v => GROUPS.map(g => `<optgroup label="${esc(g)}">${opts(INDUSTRIES.filter(i => i.group === g).map(i => [i.key, i.name]), v)}</optgroup>`).join('');
const link = { chat: s => PREVIEW ? `#chat-${s}` : `/c/${s}`, portal: t => PREVIEW ? `#portal-${t}` : `/portal/${t}` };

const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICON = {
  overview: svg('<path d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z"/>'), leads: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.4-4 3-6 6.500-6s6.100 2 6.500 6M16 5a3.500 3.500 0 0 1 0 6.500M18 14.500c2 .8 3.200 2.600 3.500 5.500"/>'),
  companies: svg('<path d="M4 21V4h10v17M14 9h6v12M2 21h20M8 8h2M8 12h2M8 16h2M17 13h.01M17 17h.01"/>'), inquiries: svg('<path d="M3 6h18v13H3zM3 7l9 7 9-7"/>'),
  workspace: svg('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.500"/><circle cx="8" cy="17" r="2.500"/>'), home: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'), out: svg('<path d="M10 4H4v16h6M15 8l4 4-4 4M19 12H9"/>'),
  ask: svg('<path d="M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5"/>'), alert: svg('<path d="M12 3 2.500 20h19zM12 10v4M12 17h.01"/>'), day: svg('<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4"/>'), done: svg('<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h6"/>'),
};
const brandLink = b => `<a class="brand" href="#home"><svg viewBox="0 0 30 30" aria-hidden="true"><rect width="30" height="30" rx="7" fill="#13808a"/><path d="M7 20h16M9 17a6 6 0 0 1 12 0zM15 11V9" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>${esc(b)}</a>`;

// ---- one call() for both homes: the server, or this browser in the preview ----
let call;
if (PREVIEW) {
  const { createCore } = await import('./core.js');
  const KEY = 'front-desk-preview-1'; let db; try { db = JSON.parse(localStorage.getItem(KEY)); } catch {}
  const seeded = !!db; db ||= {};
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} }, copy = x => x === undefined ? null : JSON.parse(JSON.stringify(x));
  const core = createCore({ get: (k, id) => copy(db[k]?.[id]), put: (k, d) => { (db[k] ||= {})[d.id] = copy(d); save(); }, del: (k, id) => { if (db[k]) delete db[k][id]; save(); }, all: k => Object.values(db[k] || {}).map(copy) });
  if (!seeded) core.owner.addSamples();
  const extra = { session: () => ({ signedIn: true, needsSetup: false }) };
  call = async (m, a = {}) => (extra[m] || core.open[m] || core.owner[m])(a);
} else call = async (m, a = {}) => {
  let r; try { r = await fetch('/api/' + m, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(a) }); } catch { throw new Error('Cannot reach the server. Check your connection and try again.'); }
  const x = await r.json().catch(() => ({ error: 'Something went wrong.' }));
  if (!r.ok) throw Object.assign(new Error(x.error), { status: r.status }); return x;
};

function confirmBox(title, text, yes) {
  const d = $('#dlg'); d.innerHTML = `<form method="dialog" class="gap"><h3>${esc(title)}</h3><p>${esc(text)}</p><div class="row"><button class="bad" value="yes">${esc(yes)}</button><button value="no">Cancel</button></div></form>`;
  d.returnValue = ''; d.showModal(); return new Promise(r => d.addEventListener('close', () => r(d.returnValue === 'yes'), { once: true }));
}
async function copyText(t, done = 'Copied') { try { await navigator.clipboard.writeText(t); toast(done); } catch { const d = $('#dlg'); d.innerHTML = `<form method="dialog" class="gap"><h3>Copy this text</h3><textarea readonly>${esc(t)}</textarea><button>Close</button></form>`; d.showModal(); $('textarea', d).select(); } }

// ---- chat window, used by the landing demo and the real customer page ----
function mountChat(el, { name, sub, color, phone, start, send, onChange = () => {} }) {
  el.style.setProperty('--c', color); el.style.setProperty('--ci', inkOn(color));
  el.innerHTML = `<header><div><b>${esc(name)}</b><span>${esc(sub)}</span></div>${phone ? `<a class="btn" href="tel:${esc(phone)}">Call</a>` : ''}<button type="button" class="over">Start over</button></header><div class="log" role="log" aria-live="polite" tabindex="0" aria-label="Conversation"></div><p class="err wrap" role="alert"></p><div class="chips"></div><form class="say"><input aria-label="Your message" placeholder="Type a message" maxlength="500" autocomplete="off"><button class="pri">Send</button></form>`;
  const log = $('.log', el), chips = $('.chips', el), input = $('input', el), err = $('.err', el); let busy = false;
  const draw = h => {
    log.innerHTML = h.messages.map(m => `<div class="msg ${m.from}${m.alert ? ' alert' : ''}">${esc(m.text)}${m.summary ? dl(m.summary) : ''}</div>`).join('');
    chips.innerHTML = h.chips.map(c => `<button type="button">${esc(c)}</button>`).join(''); log.scrollTop = log.scrollHeight; onChange(h);
  };
  const run = async f => { if (busy) return; busy = true; err.textContent = ''; try { draw(await f()); return true; } catch (e) { err.textContent = e.message; } finally { busy = false; } };
  $('form', el).onsubmit = async e => { e.preventDefault(); const t = input.value.trim(); if (t && await run(() => send(t))) input.value = ''; };
  chips.onclick = e => { const b = e.target.closest('button'); if (b) run(() => send(b.textContent)).then(() => input.focus({ preventScroll: true })); };
  $('.over', el).onclick = () => run(() => start(true)); return run(() => start(false));
}

// ---- public pages ----
let trade = 'roofing';
async function landing(anchor) {
  const [b, s] = await Promise.all([call('brand'), call('session')]);
  app.innerHTML = `<div class="public">${PREVIEW ? '<div class="note"><p>Preview with made-up companies and people. Whatever you type stays in this browser and is not sent to anyone.</p></div>' : ''}
  <header class="top wrap row"><div class="grow">${brandLink(b.brand)}</div><a class="btn txt" href="#setup">Get set up</a><a class="btn" href="#overview">${s.signedIn ? 'Open dashboard' : 'Sign in'}</a></header>
  <section class="hero"><div class="wrap"><div class="intro"><div class="gap"><h1>A front desk that answers while you work</h1><p>It greets your customers, answers common questions, takes their details and collects appointment requests, day or night.</p></div>
  <label for="trade">Try it as a customer of<select id="trade">${industryOpts(trade)}</select></label></div>
  <div class="demo"><div class="chat" id="demo"></div><div class="ticket" id="ticket"></div></div></div></section>
  <section class="band"><div class="wrap"><h2>Ready for ${INDUSTRIES.length} kinds of business</h2><p>Each one comes with its own services, questions and urgent-call rules, and you can change all of them. Pick one to load it in the demo.</p><div class="trades">${GROUPS.map(g => `<section><h3>${esc(g)}</h3><div>${INDUSTRIES.filter(i => i.group === g).map(i => `<button type="button" data-trade="${i.key}" aria-pressed="false">${esc(i.name)}</button>`).join('')}</div></section>`).join('')}</div></div></section>
  <section class="band ground"><div class="wrap"><h2>What happens when a customer writes in</h2><div class="steps">
  <div>${ICON.ask}<h3>It asks what your crew would ask</h3><p>A roofer needs the age of the roof. A caterer needs a guest count. Every business has its own questions.</p></div>
  <div>${ICON.alert}<h3>It spots urgent calls</h3><p>A burst pipe or a stranded driver gets safety steps right away and goes to the top of your list.</p></div>
  <div>${ICON.day}<h3>It offers days you are open</h3><p>Customers choose a day and time within your hours. You confirm it, so nothing is booked behind your back.</p></div>
  <div>${ICON.done}<h3>You get a complete request</h3><p>Name, phone number, job details and the whole conversation, ready to call, book and mark as won.</p></div></div></div></section>
  <section class="band" id="setup"><div class="wrap ask"><div class="gap" style="align-content:start"><h2>Get a front desk for your business</h2><p>Tell us what you do. We will set up the services, questions and hours with you, then give you a link and a chat button for your website.</p>${b.phone || b.email ? `<p>${[b.phone && `<a href="tel:${esc(b.phone)}">${esc(b.phone)}</a>`, b.email && `<a href="mailto:${esc(b.email)}">${esc(b.email)}</a>`].filter(Boolean).join(' or ')}</p>` : ''}</div>
  <form id="inq" class="gap"><div class="two"><label>Your name<input id="i-name" name="name" autocomplete="name" required maxlength="80"></label><label>Business name<input id="i-biz" name="business" autocomplete="organization" required maxlength="80"></label><label>Phone<input id="i-phone" name="phone" type="tel" autocomplete="tel"></label><label>Email<input id="i-email" name="email" type="email" autocomplete="email"></label></div><label>Kind of business<select id="i-ind" name="industry">${industryOpts(trade)}</select></label><label>Anything we should know? (optional)<textarea id="i-msg" name="message" maxlength="1000"></textarea></label><p class="err" role="alert"></p><div><button class="pri">Request setup</button></div></form></div></section>
  <footer><div class="wrap row"><div class="grow">${brandLink(b.brand)}</div><span>The demo companies are fictional. The receptionist is automated and follows a script.</span></div></footer></div>`;
  const load = k => {
    trade = k; $('#trade').value = k; $('#i-ind').value = k; for (const x of app.querySelectorAll('[data-trade]')) x.setAttribute('aria-pressed', x.dataset.trade === k);
    const c = companyFrom(k); let h;
    return mountChat($('#demo'), { name: c.name, sub: 'Automated receptionist, demo', color: '#14292c', start: async () => h = startChat(c), send: async t => h = reply(c, h, t), onChange: h => ticket(c, h) });
  };
  const ticket = (c, h) => {
    const got = new Map(summary(c, h.data)), keys = ['Service', ...c.questions.map(q => q.label), 'Name', 'Phone', ...(c.onsite ? ['Address'] : []), 'When'];
    for (const k of ['Email', 'Notes', 'Questions']) if (got.has(k)) keys.push(k);
    $('#ticket').innerHTML = `<h3>Customer request <span class="tag${h.data.urgent ? ' urgent' : h.data.service && !h.done ? ' new' : ''}">${h.data.urgent ? 'Urgent, ' : ''}${h.done ? 'sent' : h.data.phone ? 'lead saved' : h.data.service ? 'in progress' : 'waiting'}</span></h3>${dl(keys.map(k => [k, got.get(k) || '']))}<p>${h.done ? 'This is what the business receives.' : 'Watch this fill in as you chat. It is what the business sees.'}</p>`;
  };
  $('#trade').onchange = e => load(e.target.value);
  $('.trades').onclick = e => { const k = e.target.dataset.trade; if (k) { load(k); $('.hero').scrollIntoView(); } };
  $('#inq').onsubmit = submit(async f => { await call('inquiry', f); $('#inq').innerHTML = `<h3>Thanks, your request is in.</h3><p>${PREVIEW ? 'In this preview it only appears in the dashboard, under Inquiries.' : 'We will contact you to get started.'}</p>`; });
  await load(trade); if (anchor && anchor !== 'home') document.getElementById(anchor)?.scrollIntoView();
}
const submit = fn => async e => {
  e.preventDefault(); const f = e.target, b = $('button.pri', f), err = $('.err', f); err.textContent = ''; b.disabled = true;
  try { await fn(Object.fromEntries(new FormData(f)), f); } catch (x) { err.textContent = x.message; } finally { b.disabled = false; }
};
async function chatPage(slug) {
  const c = await call('company', { slug }), k = 'chat-' + slug; document.title = `Chat with ${c.name}`;
  app.innerHTML = `${PREVIEW ? '<div class="note"><a href="#companies">Back to dashboard</a></div>' : ''}<div class="solo"><div class="chat"></div></div>`;
  let id; try { id = sessionStorage.getItem(k); } catch {}
  const keep = h => { id = h.id; try { sessionStorage.setItem(k, id); } catch {} return h; };
  await mountChat($('.chat'), { name: c.name, sub: 'Automated receptionist', color: c.color, phone: c.phone, start: async again => { if (id && !again) try { return await call('chatGet', { id }); } catch {} return keep(await call('chatStart', { slug })); }, send: async text => keep(await call('chatSend', { id, text })) });
}

// ---- leads, shared by the owner desk and each client's own page ----
const lf = { q: '', status: '', company: '' };
const tags = l => `${l.urgent ? '<span class="tag urgent">Urgent</span> ' : ''}<span class="tag ${l.status}">${STATUS[l.status]}</span>`;
const leadItem = (l, on, showCo = true) => `<li><a class="item" href="#lead-${l.id}"${on ? ' aria-current="true"' : ''}><b>${esc(l.name)}</b><span class="r">${when(l.createdAt)}</span><span>${esc([showCo && l.company, l.service].filter(Boolean).join(', '))}</span><span class="r">${tags(l)}</span></a></li>`;
function leadList(leads, sel, showCo) {
  const f = lf.q.toLowerCase(), xs = leads.filter(l => (!lf.status || l.status === lf.status) && (!showCo || !lf.company || l.companyId === lf.company) && (!f || [l.name, l.phone, l.email, l.service, l.company, l.address, l.num].join(' ').toLowerCase().includes(f)));
  return xs.length ? `<ul class="list">${xs.map(l => leadItem(l, l.id === sel, showCo)).join('')}</ul>` : `<div class="empty"><p>${leads.length ? 'No leads match. Clear the search or choose another status.' : 'No leads yet. They appear here as soon as a customer gives the receptionist a phone number.'}</p></div>`;
}
const leadFields = l => [['Service', l.service], ...l.answers, ['Phone', l.phone], ['Email', l.email], ['Address', l.address], ['When', [dayLabel(l.day), l.time].filter(Boolean).join(', ')], ['Notes', l.notes], ['Questions', l.asked.join(' ')]].filter(x => x[1]);
const tel = p => p.replace(/[^\d+]/g, '');
const leadView = (l, owner) => `<div class="gap"><div class="ticket"><h3>${esc(l.name)} <span>${l.urgent ? '<span class="tag urgent">Urgent</span> ' : ''}<span class="tag">No. ${l.num}</span></span></h3>${dl(leadFields(l))}<p>${l.complete ? 'The customer sent this request. It is not confirmed until you contact them.' : 'The customer left before finishing. You have their number, so follow up.'}</p></div>
  <div class="row"><a class="btn pri" href="tel:${esc(tel(l.phone))}">Call</a><a class="btn" href="sms:${esc(tel(l.phone))}">Text</a>${l.email ? `<a class="btn" href="mailto:${esc(l.email)}">Email</a>` : ''}<button type="button" id="copyl">Copy details</button></div>
  <form id="lform" class="gap"><div class="two"><label>Status<select id="l-status" name="status">${opts(Object.entries(STATUS), l.status)}</select></label><label>Confirmed appointment<input id="l-appt" name="appt" type="datetime-local" value="${esc(l.appt)}"></label><label>Job value ($)<input id="l-value" name="value" type="number" min="0" step="any" value="${l.value || ''}"></label></div><label>Your notes<textarea id="l-note" name="note" maxlength="2000">${esc(l.note)}</textarea></label><p class="err" role="alert"></p><div class="row"><button class="pri">Save lead</button>${owner ? '<button type="button" class="bad" id="dell">Delete</button>' : ''}</div></form>
  <details><summary>Read the conversation</summary><div class="talk">${l.messages.map(m => `<div class="msg ${m.from}${m.alert ? ' alert' : ''}" ${m.from === 'visitor' ? 'style="justify-self:end"' : ''}>${esc(m.text)}</div>`).join('')}</div></details></div>`;
function bindLead(l, save, done) {
  $('#copyl').onclick = () => copyText([l.name, ...leadFields(l).map(x => x.join(': '))].join('\n'));
  $('#lform').onsubmit = submit(async p => { await save(p); toast('Lead saved'); await done(); });
}
function csv(leads) {
  const cell = v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; };
  return [['Number', 'Created', 'Company', 'Status', 'Urgent', 'Name', 'Phone', 'Email', 'Address', 'Service', 'Details', 'Preferred', 'Appointment', 'Value', 'Customer notes', 'Your notes'], ...leads.map(l => [l.num, new Date(l.createdAt).toISOString(), l.company, STATUS[l.status], l.urgent ? 'Yes' : 'No', l.name, l.phone, l.email, l.address, l.service, l.answers.map(x => x.join(': ')).join('; '), [l.day, l.time].filter(Boolean).join(' '), l.appt, l.value, l.notes, l.note])].map(r => r.map(cell).join(',')).join('\r\n');
}
function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
const give = (name, text, type) => PREVIEW ? copyText(text, 'Copied. Paste it into a spreadsheet or file.') : download(name, text, type);

async function leadsPage(el, id, src) {
  const leads = await src.list(), sel = id && await src.one(id, leads);
  el.innerHTML = `<div class="row"><h2 class="grow">Leads</h2><button type="button" id="csv">${PREVIEW ? 'Copy as CSV' : 'Download CSV'}</button></div>
  <div class="split${sel ? ' has' : ''}"><div class="pane gap"><div class="filters"><input id="f-q" type="search" placeholder="Search name, phone or service" aria-label="Search leads" value="${esc(lf.q)}"><select id="f-status" aria-label="Status">${opts([['', 'Any status'], ...Object.entries(STATUS)], lf.status)}</select>${src.owner ? `<select id="f-company" aria-label="Company">${opts([['', 'All companies'], ...new Map(leads.map(l => [l.companyId, l.company]))], lf.company)}</select>` : ''}</div><div id="ll"></div></div><div>${sel ? `<p><a class="btn txt" href="#leads">Back to all leads</a></p>${leadView(sel, src.owner)}` : leads.length ? '<div class="empty"><p>Choose a lead to see its details.</p></div>' : ''}</div></div>`;
  const draw = () => $('#ll').innerHTML = leadList(leads, id, src.owner); draw();
  $('#f-q').oninput = e => { lf.q = e.target.value; draw(); }; $('#f-status').onchange = e => { lf.status = e.target.value; draw(); };
  if (src.owner) $('#f-company').onchange = e => { lf.company = e.target.value; draw(); };
  $('#csv').onclick = () => give('leads.csv', csv(leads), 'text/csv');
  if (sel) { bindLead(sel, p => src.save(id, p), route); if (src.owner) $('#dell').onclick = async () => { if (await confirmBox('Delete this lead?', 'The lead and its conversation are removed for good.', 'Delete lead')) { await call('deleteLead', { id }); location.hash = 'leads'; } }; }
}
async function portalPage(token, h) {
  const { company } = await call('portal', { token }); document.title = `${company.name} leads`;
  app.innerHTML = `<main class="page wrap"><div class="row"><h1 class="grow" style="font-size:32px">${esc(company.name)}</h1><a class="btn" href="${PREVIEW ? '#companies' : link.chat(company.slug)}">${PREVIEW ? 'Back to dashboard' : 'Open your chat page'}</a></div><div class="gap" id="pl"></div></main>`;
  await leadsPage($('#pl'), /^lead-(.+)/.exec(h)?.[1], { owner: false, list: async () => (await call('portal', { token })).leads, one: async (id, ls) => ls.find(l => l.id === id), save: (id, patch) => call('portalLead', { token, id, patch }) });
}

// ---- owner desk ----
async function signPage(needsSetup) {
  app.innerHTML = `<form class="sign"><h1>${needsSetup ? 'Create your account' : 'Sign in'}</h1>${needsSetup ? '<p>The setup code is printed in the server log when the app starts.</p><label>Setup code<input name="code" required autocomplete="off"></label>' : ''}<label>Password<input name="password" type="password" required ${needsSetup ? 'minlength="10" autocomplete="new-password"' : 'autocomplete="current-password"'}>${needsSetup ? '<small>At least 10 characters</small>' : ''}</label><p class="err" role="alert"></p><button class="pri">${needsSetup ? 'Create account' : 'Sign in'}</button><a href="#home">Back to the website</a></form>`;
  $('form').onsubmit = submit(async f => { await call(needsSetup ? 'setup' : 'signIn', f); await route(); });
}
const NAV = [['overview', 'Overview'], ['leads', 'Leads'], ['companies', 'Companies'], ['inquiries', 'Inquiries'], ['workspace', 'Workspace']];
async function desk(h) {
  const s = await call('session'); if (!s.signedIn) return signPage(s.needsSetup);
  const { brand } = await call('brand'), tab = /^lead/.test(h) ? 'leads' : /^compan/.test(h) ? 'companies' : h; document.title = `${brand} dashboard`;
  app.innerHTML = `<div class="office"><aside class="side">${brandLink(brand)}<nav aria-label="Dashboard">${NAV.map(([k, n]) => `<a href="#${k}"${k === tab ? ' aria-current="page"' : ''}>${ICON[k]}${n}</a>`).join('')}${PREVIEW ? `<a href="#home">${ICON.home}Website</a>` : `<button type="button" id="out">${ICON.out}Sign out</button>`}</nav></aside><main class="page" id="m"><p>Loading…</p></main></div>`;
  if (!PREVIEW) $('#out').onclick = async () => { await call('signOut'); location.hash = 'home'; };
  const m = $('#m'), id = /^(?:lead|company)-(.+)/.exec(h)?.[1];
  if (tab === 'leads') return leadsPage(m, id, { owner: true, list: () => call('leads'), one: id => call('lead', { id }), save: (id, patch) => call('updateLead', { id, patch }) });
  if (id) return companyPage(m, id);
  return { overview, companies, inquiries, workspace }[tab](m);
}
async function overview(m) {
  const o = await call('overview');
  m.innerHTML = `<h2>${o.waiting.length ? `${o.leads && o.waiting.length === 8 ? '8 or more' : o.waiting.length} ${o.waiting.length === 1 ? 'lead is' : 'leads are'} waiting for a call` : 'No one is waiting for a call'}</h2>
  ${o.samples ? '<p class="soft">The figures include sample companies and made-up leads. <button type="button" class="txt" id="rm">Remove samples</button></p>' : ''}
  <div class="nums">${[[o.conversations, 'Conversations'], [o.leads, 'Leads'], [o.requests, 'Requests sent'], [o.booked, 'Booked or won'], [money(o.won), 'Value won']].map(([n, l]) => `<div><b>${n}</b>${l}</div>`).join('')}</div>
  ${o.inquiries ? `<p><a href="#inquiries">${o.inquiries} new ${o.inquiries === 1 ? 'business wants' : 'businesses want'} a front desk</a></p>` : ''}
  ${o.companies ? `<div><h3>Call these first</h3>${o.waiting.length ? `<ul class="list">${o.waiting.map(l => leadItem(l)).join('')}</ul>` : '<p>New leads show up here, with urgent ones at the top.</p>'}</div>` : `<div class="empty"><h3>Add your first company</h3><p>Pick its industry and the services, questions and urgent rules are filled in for you.</p><div class="row"><a class="btn pri" href="#company-new">Add a company</a><button type="button" id="add">Load sample companies</button></div></div>`}`;
  const act = (id, f) => { const b = $(id); if (b) b.onclick = async () => { await call(f); await route(); }; }; act('#rm', 'removeSamples'); act('#add', 'addSamples');
}
async function companies(m) {
  const cs = await call('companies');
  m.innerHTML = `<div class="row"><h2 class="grow">Companies</h2><a class="btn pri" href="#company-new">Add a company</a></div>${cs.length ? `<ul class="list">${cs.map(c => `<li><a class="item" href="#company-${c.id}"><b>${esc(c.name)}</b><span class="r">${c.leads} ${c.leads === 1 ? 'lead' : 'leads'}</span><span>${esc(industry(c.industry).name)}${c.sample ? ', sample' : ''}${c.active ? '' : ', switched off'}</span><span class="r">${c.waiting ? `<span class="tag new">${c.waiting} waiting</span>` : ''}</span></a></li>`).join('')}</ul>` : '<div class="empty"><p>No companies yet. Add one to get its chat page and website button.</p></div>'}`;
}
async function inquiries(m) {
  const qs = await call('inquiries');
  m.innerHTML = `<h2>Inquiries</h2><p>Businesses that asked for a front desk through your website.</p>${qs.length ? `<ul class="list">${qs.map(q => `<li class="gap" style="padding:16px 0"><div><h3>${esc(q.business)} ${q.status === 'new' ? '<span class="tag new">New</span>' : '<span class="tag">Done</span>'}</h3><p>${esc([q.name, q.phone, q.email, industry(q.industry).name].filter(Boolean).join(', '))}</p>${q.message ? `<p class="soft">${esc(q.message)}</p>` : ''}</div><div class="row"><button type="button" class="pri" data-a="make" data-id="${q.id}">Create company</button><button type="button" data-a="done" data-id="${q.id}">${q.status === 'new' ? 'Mark done' : 'Mark new'}</button><button type="button" class="bad" data-a="del" data-id="${q.id}">Delete</button></div></li>`).join('')}</ul>` : '<div class="empty"><p>None yet. Share your website and requests from the setup form will land here.</p></div>'}`;
  m.onclick = async e => {
    const { a, id } = e.target.dataset, q = qs.find(x => x.id === id); if (!q) return;
    if (a === 'make') { draft = companyFrom(q.industry, { name: q.business, phone: q.phone, email: q.email }); draftFrom = q.id; location.hash = 'company-new'; return; }
    if (a === 'del') { if (!await confirmBox('Delete this inquiry?', `${q.business} is removed from the list for good.`, 'Delete inquiry')) return; await call('deleteInquiry', { id }); }
    if (a === 'done') await call('updateInquiry', { id, status: q.status === 'new' ? 'done' : 'new' }); await inquiries(m);
  };
}
async function workspace(m) {
  const b = await call('brand');
  m.innerHTML = `<h2>Workspace</h2><form id="ws" class="gap"><fieldset><legend>Your business</legend><p class="soft">Shown on your public website.</p><div class="two"><label>Name<input id="w-brand" name="brand" value="${esc(b.brand)}" maxlength="40" required></label><label>Phone<input id="w-phone" name="phone" type="tel" value="${esc(b.phone)}"></label><label>Email<input id="w-email" name="email" type="email" value="${esc(b.email)}"></label></div></fieldset><p class="err" role="alert"></p><div><button class="pri">Save</button></div></form>
  ${PREVIEW ? '' : '<form id="pw" class="gap"><fieldset><legend>Password</legend><div class="two"><label>Current password<input name="current" type="password" autocomplete="current-password" required></label><label>New password<input name="password" type="password" autocomplete="new-password" minlength="10" required><small>At least 10 characters</small></label></div></fieldset><p class="err" role="alert"></p><div><button class="pri">Change password</button></div></form>'}
  <fieldset><legend>Backup</legend><p>A copy of every company, lead, conversation and inquiry.</p><div><button type="button" id="bk">${PREVIEW ? 'Copy backup' : 'Download backup'}</button></div></fieldset>`;
  $('#ws').onsubmit = submit(async f => { await call('saveSettings', f); toast('Saved'); await route(); });
  if ($('#pw')) $('#pw').onsubmit = submit(async (f, el) => { await call('changePassword', f); el.reset(); toast('Password changed'); });
  $('#bk').onclick = async () => give('front-desk-backup.json', JSON.stringify(await call('backup'), null, 1), 'application/json');
}

let draft = null, draftFrom = null;
const ZONES = [['America/New_York', 'Eastern'], ['America/Chicago', 'Central'], ['America/Denver', 'Mountain'], ['America/Phoenix', 'Arizona'], ['America/Los_Angeles', 'Pacific'], ['America/Anchorage', 'Alaska'], ['Pacific/Honolulu', 'Hawaii'], ['America/Puerto_Rico', 'Puerto Rico'], ['America/Toronto', 'Toronto'], ['America/Vancouver', 'Vancouver'], ['Europe/London', 'London'], ['Europe/Paris', 'Central Europe'], ['Asia/Dubai', 'Dubai'], ['Asia/Kolkata', 'India'], ['Asia/Manila', 'Manila'], ['Australia/Sydney', 'Sydney']];
const qRow = q => `<div class="pair q"><input data-k="label" aria-label="Short name" placeholder="Short name" value="${esc(q.label)}"><input data-k="ask" aria-label="Question" placeholder="Question" value="${esc(q.ask)}"><input data-k="options" aria-label="Choices, separated by |" placeholder="Choice | Choice" value="${esc(q.options.join(' | '))}"><button type="button" class="bad" data-rm>Remove</button></div>`;
const fRow = f => `<div class="pair"><input data-k="q" aria-label="Customer question" placeholder="Do you offer free estimates?" value="${esc(f.q)}"><textarea data-k="a" aria-label="Answer" placeholder="Your answer" style="min-height:70px">${esc(f.a)}</textarea><button type="button" class="bad" data-rm>Remove</button></div>`;
async function companyPage(m, id) {
  const isNew = id === 'new', c = isNew ? draft || companyFrom('roofing', { name: '' }) : (await call('companies')).find(x => x.id === id);
  if (!c) { m.innerHTML = '<div class="empty"><p>This company no longer exists.</p><a href="#companies">All companies</a></div>'; return; }
  const chat = location.origin + '/c/' + c.slug, portal = location.origin + '/portal/' + c.portalToken, code = `<script src="${location.origin}/widget.js" data-company="${c.slug}" data-color="${c.color}" defer></` + 'script>';
  const F = (k, label, x = '') => `<label>${label}<input id="c-${k}" name="${k}" value="${esc(c[k])}" ${x}></label>`;
  m.innerHTML = `<div class="row"><h2 class="grow">${isNew ? 'Add a company' : esc(c.name)}</h2>${isNew ? '' : `<a class="btn" href="${link.chat(c.slug)}"${PREVIEW ? '' : ' target="_blank"'}>Open chat page</a><a class="btn" href="${link.portal(c.portalToken)}"${PREVIEW ? '' : ' target="_blank"'}>Open client page</a>`}</div>
  ${isNew ? '' : PREVIEW ? '<div class="empty"><p>Once the app is hosted, this is where you copy the company\'s chat link, website button code and private client link.</p></div>' : `<div class="empty"><h3>Share it</h3><p>Chat link for texts, social profiles and business listings:</p><pre>${esc(chat)}</pre><p>Chat button for the company's website. Paste it before the closing body tag:</p><pre>${esc(code)}</pre><p>Private page where the client sees only their own leads. Anyone with this link can open it:</p><pre>${esc(portal)}</pre><div class="row"><button type="button" data-copy="${esc(chat)}">Copy chat link</button><button type="button" data-copy="${esc(code)}">Copy button code</button><button type="button" data-copy="${esc(portal)}">Copy client link</button><button type="button" class="bad" id="newlink">Replace client link</button></div></div>`}
  <form id="cf" class="gap"><fieldset><legend>Company</legend><div class="two"><label>Industry<select id="c-industry" name="industry">${industryOpts(c.industry)}</select><small>${isNew ? 'Fills in the rest of this page' : 'Changing this keeps your current answers'}</small></label>${F('name', 'Company name', 'required maxlength="80"')}${F('phone', 'Phone', 'type="tel"')}${F('email', 'Email', 'type="email"')}${F('address', 'Address')}${F('area', 'Service area', 'placeholder="Knox County and nearby"')}</div><label class="check"><input id="c-active" type="checkbox" name="active"${c.active ? ' checked' : ''}>Receptionist is switched on</label></fieldset>
  <fieldset><legend>What it says</legend><label>Greeting<input id="c-greeting" name="greeting" maxlength="300" value="${esc(c.greeting)}" placeholder="Thanks for contacting ${esc(c.name || 'us')}. I am the automated receptionist."></label><label>Answer when someone asks about price<textarea id="c-pricing" name="pricing" maxlength="500">${esc(c.pricing)}</textarea></label><div class="two">${F('visit', 'What do you call a visit?', 'maxlength="30"')}<label>Chat colour<input id="c-color" type="color" name="color" value="${esc(c.color)}"></label></div><label class="check"><input id="c-onsite" type="checkbox" name="onsite"${c.onsite ? ' checked' : ''}>You travel to the customer, so ask for an address</label></fieldset>
  <fieldset><legend>Services</legend><label>One per line, up to 12<textarea id="c-services" name="services" style="min-height:150px">${esc(c.services.join('\n'))}</textarea></label></fieldset>
  <fieldset><legend>Questions to ask</legend><p class="soft">Separate choices with a | mark, or leave them empty to let people type.</p><div class="gap" id="qs">${c.questions.map(qRow).join('')}</div><div><button type="button" id="addq">Add a question</button></div></fieldset>
  <fieldset><legend>Answers to common questions</legend><p class="soft">Check these with the company. The receptionist repeats them word for word.</p><div class="gap" id="fs">${c.faqs.map(fRow).join('')}</div><div><button type="button" id="addf">Add an answer</button></div></fieldset>
  <fieldset><legend>Urgent requests</legend><label>Words that mean it is urgent, one per line<textarea id="c-urgent" name="urgent">${esc(c.urgent.join('\n'))}</textarea></label><label>Safety message to show<textarea id="c-urgentMsg" name="urgentMsg" maxlength="500">${esc(c.urgentMsg)}</textarea></label></fieldset>
  <fieldset><legend>Hours</legend><label>Time zone<select id="c-timezone" name="timezone">${opts(ZONES.some(z => z[0] === c.timezone) ? ZONES : [[c.timezone, c.timezone], ...ZONES], c.timezone)}</select></label>${[1, 2, 3, 4, 5, 6, 0].map(d => `<div class="hour"><label class="check"><input type="checkbox" id="h-${d}"${c.hours[d] ? ' checked' : ''}>${DAY[d]}</label><input type="time" id="h-${d}-a" aria-label="${DAY[d]} opens" value="${c.hours[d]?.[0] || '09:00'}"><input type="time" id="h-${d}-b" aria-label="${DAY[d]} closes" value="${c.hours[d]?.[1] || '17:00'}"></div>`).join('')}</fieldset>
  <fieldset><legend>Notifications</legend><label>Webhook link (optional)<input id="c-webhook" name="webhook" type="url" value="${esc(c.webhook)}" placeholder="https://hooks.zapier.com/..."><small>Each request and urgent lead is sent here. Zapier or Make can turn it into a text or an email.${PREVIEW ? ' Not active in this preview.' : ''}</small></label></fieldset>
  <div class="savebar"><p class="err" role="alert"></p><div class="row"><button class="pri">${isNew ? 'Create company' : 'Save changes'}</button><a class="btn txt grow" style="justify-content:flex-start" href="#companies">Cancel</a>${isNew ? '' : '<button type="button" class="bad" id="delc">Delete</button>'}</div></div></form>`;
  const rows = (sel, f) => [...document.querySelectorAll(sel + ' .pair')].map(r => f(k => $(`[data-k=${k}]`, r).value.trim())), lines = s => s.split('\n').map(x => x.trim()).filter(Boolean);
  if (isNew) $('#c-industry').onchange = e => { const keep = k => $('#c-' + k).value; draft = companyFrom(e.target.value, Object.fromEntries(['name', 'phone', 'email', 'address', 'area', 'timezone', 'color'].map(k => [k, keep(k)]))); companyPage(m, id); };
  $('#addq').onclick = () => { $('#qs').insertAdjacentHTML('beforeend', qRow({ label: '', ask: '', options: [] })); $('#qs .pair:last-child input').focus(); };
  $('#addf').onclick = () => { $('#fs').insertAdjacentHTML('beforeend', fRow({ q: '', a: '' })); $('#fs .pair:last-child input').focus(); };
  m.onclick = e => { if (e.target.dataset.rm !== undefined) e.target.closest('.pair').remove(); if (e.target.dataset.copy) copyText(e.target.dataset.copy); };
  $('#cf').onsubmit = submit(async f => {
    const saved = await call('saveCompany', { ...f, id: isNew ? undefined : c.id, active: $('#c-active').checked, onsite: $('#c-onsite').checked, services: lines(f.services), urgent: lines(f.urgent),
      questions: rows('#qs', g => ({ label: g('label'), ask: g('ask'), options: g('options').split('|').map(x => x.trim()).filter(Boolean) })), faqs: rows('#fs', g => ({ q: g('q'), a: g('a') })),
      hours: [0, 1, 2, 3, 4, 5, 6].map(d => $(`#h-${d}`).checked ? [$(`#h-${d}-a`).value, $(`#h-${d}-b`).value] : null) });
    if (isNew) { if (draftFrom) await call('updateInquiry', { id: draftFrom, status: 'done' }).catch(() => {}); draft = draftFrom = null; location.hash = 'company-' + saved.id; } else await route();
    toast(isNew ? 'Company created' : 'Changes saved');
  });
  if (!isNew) $('#delc').onclick = async () => { if (await confirmBox(`Delete ${c.name}?`, 'Its chat page stops working, and its leads and conversations are removed for good.', 'Delete company')) { await call('deleteCompany', { id: c.id }); location.hash = 'companies'; } };
  if ($('#newlink')) $('#newlink').onclick = async () => { if (await confirmBox('Replace the client link?', 'The old link stops working right away. Send the client the new one.', 'Replace link')) { await call('resetPortal', { id: c.id }); await route(); toast('Client link replaced'); } };
}

// ---- routes ----
let portalToken = null;
async function route() {
  const h = location.hash.slice(1), path = PREVIEW ? '' : location.pathname, c = /^\/c\/([^/]+)/.exec(path)?.[1] || (PREVIEW && /^chat-(.+)/.exec(h)?.[1]), p = /^\/portal\/([^/]+)/.exec(path)?.[1] || (PREVIEW && /^portal-(.+)/.exec(h)?.[1]);
  if (h !== 'company-new') draft = draftFrom = null;
  try {
    if (c) return await chatPage(c);
    if (p) portalToken = p; else if (!PREVIEW || !/^leads?(-|$)/.test(h) || !route.inPortal) portalToken = null;
    route.inPortal = !!portalToken;
    if (portalToken) return await portalPage(portalToken, h);
    if (/^(overview|leads|lead-.+|companies|company-.+|inquiries|workspace)$/.test(h)) return await desk(h);
    document.title = 'Front desk for every trade'; await landing(h);
  } catch (e) { (($('#m')) || app).innerHTML = `<div class="sign"><h2>${e.status === 404 ? 'Page not found' : 'This page did not load'}</h2><p>${esc(e.message)}</p><a href="#home">Go to the start page</a></div>`; if (!e.status) console.error(e); }
}
addEventListener('hashchange', () => { const l = /^#(home)?$|^#setup$/.test(location.hash) && $('#demo'); if (l) { (location.hash === '#setup' ? $('#setup') : document.body).scrollIntoView(); return; } route().then(() => { if (!/^#setup$/.test(location.hash)) scrollTo(0, 0); }); });
// New leads appear on their own while you are looking at a list.
setInterval(() => { if (!document.hidden && /^#(overview|leads)$/.test(location.hash) && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName) && !$('#dlg').open) route(); }, 20000);
await route();
