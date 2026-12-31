// Everything the app does, written once over a small synchronous store:
//   get(kind, id), put(kind, doc), del(kind, id), all(kind)
// server.js gives it SQLite. The browser preview gives it localStorage.
import { startChat, reply } from './engine.js';
import { companyFrom, industry, INDUSTRIES } from './industries.js';

export class Problem extends Error { constructor(m, status = 400) { super(m); this.status = status; } }
export const STATUSES = ['new', 'contacted', 'booked', 'won', 'lost'];
export const newId = (n = 16) => [...crypto.getRandomValues(new Uint8Array(n))].map(b => (b % 36).toString(36)).join('');
const str = (v, max = 200) => String(v ?? '').trim().slice(0, max);
const need = (x, what) => { if (!x) throw new Problem(`${what} not found.`, 404); return x; };
const arr = v => Array.isArray(v) ? v : [];
const slugify = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'company';
const newest = (x, y) => y.createdAt - x.createdAt;

export function createCore(store, { onLead = () => {}, clock = () => new Date() } = {}) {
  const now = () => clock().getTime();
  const bySlug = slug => need(store.all('companies').find(c => c.slug === slug), 'Company');
  const byToken = t => need(t && store.all('companies').find(c => c.portalToken === t), 'Page');
  const settings = () => ({ id: 'main', brand: 'DeskRelay', email: '', phone: '', ...store.get('settings', 'main') });
  const publicCompany = c => ({ slug: c.slug, name: c.name, industry: industry(c.industry).name, color: c.color, phone: c.phone, active: c.active });
  const publicChat = h => ({ id: h.id, messages: h.messages, chips: h.chips, done: h.done });
  const fresh = (c, base) => { const h = { ...startChat(c, clock()), ...base }; store.put('chats', h); return h; };

  function syncLead(c, h) {
    const d = h.data; if (!d.phone) return;
    const old = h.leadId && store.get('leads', h.leadId), first = !old;
    if (h.leadId && !old) return; // the owner deleted it
    const lead = old || { id: newId(12), num: 1001 + store.all('leads').reduce((m, l) => Math.max(m, l.num - 1000), 0), companyId: c.id, chatId: h.id, status: 'new', note: '', value: 0, appt: '', sample: c.sample, createdAt: now() };
    const wasDone = lead.complete, wasUrgent = lead.urgent;
    Object.assign(lead, {
      service: d.service, name: d.name, phone: d.phone, email: d.email || '', address: d.address || '', day: d.urgent ? 'As soon as possible' : d.day || '', time: d.urgent ? '' : d.time || '', notes: d.notes || '',
      answers: c.questions.map((q, i) => [q.label, d['q' + i]]).filter(x => x[1]), asked: d.asked || [], urgent: !!d.urgent, complete: h.done, updatedAt: now(),
    });
    store.put('leads', lead); h.leadId = lead.id;
    if (h.done && !wasDone) onLead('request.completed', c, lead);
    else if (lead.urgent && (first || !wasUrgent)) onLead('lead.urgent', c, lead);
  }
  function cleanCompany(x, old) {
    const name = str(x.name, 80); if (!name) throw new Problem('Enter the company name.');
    const hours = [0, 1, 2, 3, 4, 5, 6].map(i => {
      const h = x.hours?.[i]; if (!h) return null;
      if (!/^\d\d:\d\d$/.test(h[0]) || !/^\d\d:\d\d$/.test(h[1])) throw new Problem('Enter an opening and closing time for each open day.');
      if (h[0] >= h[1]) throw new Problem('Closing time must be later than opening time. Use 11:59 PM for midnight.'); return [h[0], h[1]];
    });
    const services = arr(x.services).map(s => str(s, 60)).filter(Boolean).slice(0, 12);
    if (!services.length) throw new Problem('Add at least one service.');
    const webhook = str(x.webhook, 500); if (webhook && !/^https:\/\/[^\s]+$/.test(webhook)) throw new Problem('The notification link must start with https://');
    let timezone = str(x.timezone, 60) || 'America/New_York'; try { new Intl.DateTimeFormat('en', { timeZone: timezone }); } catch { throw new Problem('Choose a valid time zone.'); }
    let slug = old?.slug;
    if (!slug) { const base = slugify(name), used = new Set(store.all('companies').map(c => c.slug)); slug = base; for (let i = 2; used.has(slug); i++) slug = `${base}-${i}`; }
    return {
      id: old?.id || newId(12), slug, portalToken: old?.portalToken || newId(28), createdAt: old?.createdAt || now(), sample: old?.sample || false,
      name, industry: industry(x.industry).key, visit: str(x.visit, 30) || 'appointment', onsite: !!x.onsite, services, hours, timezone, webhook,
      questions: arr(x.questions).map(q => ({ label: str(q.label, 40) || str(q.ask, 40), ask: str(q.ask, 200), options: arr(q.options).map(o => str(o, 60)).filter(Boolean).slice(0, 8) })).filter(q => q.ask).slice(0, 8),
      faqs: arr(x.faqs).map(f => ({ q: str(f.q, 200), a: str(f.a, 600) })).filter(f => f.q && f.a).slice(0, 40),
      urgent: arr(x.urgent).map(u => str(u, 40)).filter(Boolean).slice(0, 40), urgentMsg: str(x.urgentMsg, 500), pricing: str(x.pricing, 500) || companyFrom('other').pricing,
      color: /^#[0-9a-f]{6}$/i.test(x.color) ? x.color : '#2b3fc4', phone: str(x.phone, 30), email: str(x.email, 120), address: str(x.address), area: str(x.area), greeting: str(x.greeting, 300), active: x.active !== false,
    };
  }
  const leadRow = l => ({ ...l, company: store.get('companies', l.companyId)?.name || 'Deleted company' });
  function patchLead(l, p) {
    if (p.status !== undefined) { if (!STATUSES.includes(p.status)) throw new Problem('Unknown status.'); l.status = p.status; }
    if (p.note !== undefined) l.note = str(p.note, 2000);
    if (p.appt !== undefined) l.appt = str(p.appt, 40);
    if (p.value !== undefined) l.value = Math.min(1e9, Math.max(0, Number(p.value) || 0));
    l.updatedAt = now(); store.put('leads', l); return leadRow(l);
  }
  const withChat = l => ({ ...leadRow(l), messages: store.get('chats', l.chatId)?.messages || [] });

  const open = { // anyone can call these
    brand: () => { const { brand, email, phone } = settings(); return { brand, email, phone }; },
    company: ({ slug }) => publicCompany(bySlug(slug)),
    chatStart: ({ slug }) => { const c = bySlug(slug); if (!c.active) throw new Problem('This receptionist is switched off right now.'); return publicChat(fresh(c, { id: newId(24), companyId: c.id, createdAt: now() })); },
    chatGet: ({ id }) => publicChat(need(store.get('chats', str(id)), 'Conversation')),
    chatSend: ({ id, text }) => {
      const h = need(store.get('chats', str(id)), 'Conversation'), c = need(store.get('companies', h.companyId), 'Company');
      if (!c.active) throw new Problem('This receptionist is switched off right now.');
      if (h.done && h.chips.some(x => x.toLowerCase() === str(text).toLowerCase())) return publicChat(fresh(c, { id: newId(24), companyId: c.id, createdAt: now() }));
      if (h.messages.length > 200) throw new Problem('This conversation is full. Please start a new one.');
      h.spoke = true; reply(c, h, text, clock()); syncLead(c, h); store.put('chats', h); return publicChat(h);
    },
    inquiry: x => {
      const q = { id: newId(12), business: str(x.business, 80), industry: str(x.industry, 40), name: str(x.name, 80), phone: str(x.phone, 30), email: str(x.email, 120), message: str(x.message, 1000), status: 'new', createdAt: now() };
      if (!q.business || !q.name) throw new Problem('Enter your name and business.');
      if (q.phone.replace(/\D/g, '').length < 10 && !/^\S+@\S+\.\S+$/.test(q.email)) throw new Problem('Enter a phone number with area code or an email address.');
      store.put('inquiries', q); return { ok: true };
    },
    portal: ({ token }) => { const c = byToken(token); return { company: publicCompany(c), leads: store.all('leads').filter(l => l.companyId === c.id).sort(newest).map(withChat) }; },
    portalLead: ({ token, id, patch = {} }) => { const c = byToken(token), l = store.get('leads', id); if (l?.companyId !== c.id) throw new Problem('Lead not found.', 404); return patchLead(l, patch); },
  };
  const owner = { // signed-in owner only
    overview: () => {
      const leads = store.all('leads').sort(newest), chats = store.all('chats').filter(h => h.spoke);
      return { conversations: chats.length, leads: leads.length, requests: leads.filter(l => l.complete).length, booked: leads.filter(l => l.status === 'booked' || l.status === 'won').length, won: leads.reduce((s, l) => s + (l.status === 'won' ? l.value : 0), 0),
        waiting: leads.filter(l => l.status === 'new').sort((x, y) => y.urgent - x.urgent || newest(x, y)).slice(0, 8).map(leadRow),
        companies: store.all('companies').length, inquiries: store.all('inquiries').filter(q => q.status === 'new').length, samples: store.all('companies').some(c => c.sample) };
    },
    leads: () => store.all('leads').sort(newest).map(leadRow),
    lead: ({ id }) => withChat(need(store.get('leads', id), 'Lead')),
    updateLead: ({ id, patch }) => patchLead(need(store.get('leads', id), 'Lead'), patch || {}),
    deleteLead: ({ id }) => { const l = need(store.get('leads', id), 'Lead'); store.del('chats', l.chatId); store.del('leads', id); return { ok: true }; },
    companies: () => { const leads = store.all('leads'); return store.all('companies').sort((x, y) => x.name.localeCompare(y.name)).map(c => ({ ...c, leads: leads.filter(l => l.companyId === c.id).length, waiting: leads.filter(l => l.companyId === c.id && l.status === 'new').length })); },
    saveCompany: x => { const c = cleanCompany(x, x.id ? need(store.get('companies', x.id), 'Company') : null); store.put('companies', c); return c; },
    resetPortal: ({ id }) => { const c = need(store.get('companies', id), 'Company'); c.portalToken = newId(28); store.put('companies', c); return c; },
    deleteCompany: ({ id }) => { need(store.get('companies', id), 'Company'); for (const k of ['leads', 'chats']) for (const x of store.all(k)) if (x.companyId === id) store.del(k, x.id); store.del('companies', id); return { ok: true }; },
    inquiries: () => store.all('inquiries').sort(newest),
    updateInquiry: ({ id, status }) => { const q = need(store.get('inquiries', id), 'Inquiry'); q.status = status === 'done' ? 'done' : 'new'; store.put('inquiries', q); return q; },
    deleteInquiry: ({ id }) => { store.del('inquiries', id); return { ok: true }; },
    saveSettings: x => { const s = { ...settings(), brand: str(x.brand, 40) || 'DeskRelay', email: str(x.email, 120), phone: str(x.phone, 30) }; store.put('settings', s); return s; },
    backup: () => ({ exportedAt: now(), settings: settings(), ...Object.fromEntries(['companies', 'leads', 'chats', 'inquiries'].map(k => [k, store.all(k)])) }),
    addSamples: () => {
      if (store.all('companies').some(c => c.sample)) return { ok: true };
      const T = now(), H = 36e5;
      const S = [['plumbing', '#1f6f8b', 'Dana Whitfield', ['There is a burst pipe in my basement', '', '555-010-0142', '418 Alder Court', 'House', 'Yes, actively leaking', 'Shutoff valve is stuck'], .4, 'new', 0],
        ['dental', '#0b7a6b', 'Marcus Lee', ['Cleaning and exam', 'New', 'Yes', '', '555-010-0177', 'marcus@example.com', 'First available', 'No, that is all'], 5, 'new', 0],
        ['law', '#5b2a3c', 'Priya Raman', ['Estate planning', 'No', 'None', '', '555-010-0118', 'Skip', 'First available', 'We would like wills for two people'], 26, 'contacted', 0],
        ['salon', '#a8432a', 'Jo Castellano', ['Color', 'No preference', 'Long', '', '555-010-0163', 'Skip', 'First available', 'No, that is all'], 30, 'booked', 0],
        ['roofing', '#2b3fc4', 'Sam Okafor', ['Roof replacement', 'House', 'Over 20 years', '', '555-010-0109', 'sam@example.com', '77 Birch Lane', 'First available', 'No, that is all'], 74, 'won', 9800],
        ['catering', '#7a5a00', 'Elena Brooks', ['Corporate lunch', '25 to 75', 'March 12', '', '555-010-0135'], 98, 'new', 0]];
      for (const [k, color, name, says, ago, status, value] of S) {
        const c = { ...cleanCompany(companyFrom(k, { color, phone: '555-010-0100' })), sample: true }; store.put('companies', c);
        const at = new Date(T - ago * H), h = { ...startChat(c, at), id: newId(24), companyId: c.id, createdAt: +at, spoke: true, sample: true };
        for (const t of [...says.map(x => x || name), ...(says.length > 5 ? ['Send request'] : [])]) reply(c, h, t, at);
        syncLead2(c, h, +at, status, value);
      }
      return { ok: true };
    },
    removeSamples: () => { for (const c of store.all('companies')) if (c.sample) owner.deleteCompany({ id: c.id }); return { ok: true }; },
  };
  function syncLead2(c, h, at, status, value) { const keep = onLead; onLead = () => {}; try { syncLead(c, h); } finally { onLead = keep; } store.put('chats', h); const l = store.get('leads', h.leadId); Object.assign(l, { createdAt: at, updatedAt: at, status, value }); store.put('leads', l); }
  return { open, owner };
}
export { INDUSTRIES };
