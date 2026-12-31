// The receptionist. Pure functions over a plain chat object, so the same code runs on the server and in the page.
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const clock = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`; };
const lower = s => s ? s[0].toLowerCase() + s.slice(1) : s;
const a = w => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;

export function localNow(tz, now = new Date()) {
  let f; const o = { hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' };
  try { f = new Intl.DateTimeFormat('en-US', { ...o, timeZone: tz }); } catch { f = new Intl.DateTimeFormat('en-US', o); }
  const p = Object.fromEntries(f.formatToParts(now).map(x => [x.type, +x.value]));
  return { y: p.year, m: p.month, d: p.day, min: p.hour * 60 + p.minute };
}
// The next 14 calendar days, each with its hours (null = closed or already over).
export function calendar(c, now) {
  const n = localNow(c.timezone, now);
  return Array.from({ length: 14 }, (_, i) => {
    const t = new Date(Date.UTC(n.y, n.m - 1, n.d + i)), w = t.getUTCDay();
    let h = c.hours[w]; const over = i === 0 && h && n.min > mins(h[1]) - 60;
    return { iso: t.toISOString().slice(0, 10), w, i, over, hours: over ? null : h, from: i === 0 ? n.min : 0,
      label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : `${DAYS[w].slice(0, 3)}, ${MONTHS[t.getUTCMonth()]} ${t.getUTCDate()}` };
  });
}
export function dayLabel(iso) {
  if (!/^\d{4}-\d\d-\d\d$/.test(iso || '')) return iso || '';
  const t = new Date(iso + 'T00:00:00Z'); return `${DAYS[t.getUTCDay()].slice(0, 3)}, ${MONTHS[t.getUTCMonth()]} ${t.getUTCDate()}`;
}
const span = h => mins(h[1]) - mins(h[0]) >= 1439 ? '24 hours' : `${clock(h[0])} to ${clock(h[1])}`;
export function hoursText(c) {
  const order = [1, 2, 3, 4, 5, 6, 0], out = [];
  for (const d of order) {
    const s = c.hours[d] ? span(c.hours[d]) : null, last = out.at(-1);
    if (last && last.s === s) last.to = d; else out.push({ from: d, to: d, s });
  }
  const open = out.filter(o => o.s);
  if (!open.length) return 'The team works by appointment only.';
  if (open.length === 1 && out.length === 1) return `We are open every day, ${open[0].s}.`;
  return 'We are open ' + open.map(o => (o.from === o.to ? DAYS[o.from] : `${DAYS[o.from]} to ${DAYS[o.to]}`) + `, ${o.s}`).join('; ') + '.';
}

// ---- understanding free text ----
const STOP = new Set('a an the do does did you your i my me we is are was it to of for on in at and or can could would will have has get what how when where who which there any take offer with be this that if so please accept provide'.split(' '));
const words = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w && !STOP.has(w)).map(w => w.length > 3 ? w.replace(/(ies|es|s|ing|ed)$/, '') : w);
const isQuestion = t => /\?/.test(t) || /^(what|when|where|who|why|how|are you|is there|is it|do you|does|can i|can you|will you)\b/i.test(t.trim());
const quote = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function isUrgent(c, t) {
  return ['emergency', 'urgent', ...c.urgent].some(w => {
    const m = new RegExp(`\\b${quote(w.toLowerCase())}(s|es|ed|ing)?\\b`, 'i').exec(t.replace(/[’]/g, "'"));
    if (!m) return false;
    return /^(no|not)\b/i.test(w) || !/\b(not|no|isn't|non|never|without)\s+(\w+\s+){0,2}$/i.test(t.slice(0, m.index));
  });
}
export function answer(c, t) {
  if (!isQuestion(t) && !/^(hours|prices?|pricing|cost|location|address|phone)\W*$/i.test(t.trim())) return null;
  const w = new Set(words(t)); let best = null, top = 0;
  for (const f of c.faqs) {
    const q = [...new Set(words(f.q))]; if (!q.length) continue;
    const hit = q.filter(x => w.has(x)).length, s = hit / q.length;
    if (s >= .6 && s > top) { top = s; best = f.a; }
  }
  if (best) return best;
  if (/\b(hours?|open|close[ds]?|closing)\b/i.test(t)) return hoursText(c);
  if (/\b(price|prices|pricing|cost|costs|how much|charge|rates?|fees?)\b/i.test(t)) return c.pricing;
  if (/\b(where are you|located|location|your address|service area|come to|serve|cover)\b/i.test(t)) {
    const s = [c.address && `We are at ${c.address}.`, c.area && `We serve ${c.area}.`].filter(Boolean).join(' ');
    if (s) return s;
  }
  if (/\b(phone|number|call you|email)\b/i.test(t) && (c.phone || c.email)) return `You can reach the team at ${[c.phone, c.email].filter(Boolean).join(' or ')}.`;
  if (/\b(services?|what do you do)\b/i.test(t)) return `We can help with ${c.services.map(lower).join(', ')}.`;
  if (/\b(robot|bot|real person|human|are you (an? )?(ai|person))\b/i.test(t)) return `I am ${c.name}'s automated receptionist. I take your details and the team gets back to you.`;
  return null;
}

// ---- the conversation ----
const FIELD = { service: 'Service', name: 'Name', phone: 'Phone', email: 'Email', address: 'Address', day: 'Day', time: 'Time', notes: 'Notes' };
export const fieldLabel = (c, s) => /^q\d+$/.test(s) ? c.questions[+s.slice(1)]?.label : FIELD[s];
export function flow(c, d) {
  const qs = c.questions.map((_, i) => 'q' + i), site = c.onsite ? ['address'] : [];
  return d.urgent ? ['service', 'name', 'phone', ...site, ...qs, 'notes'] : ['service', ...qs, 'name', 'phone', 'email', ...site, 'day', ...(d.day === 'First available' || d.dayText ? [] : ['time']), 'notes'];
}
function parts(c, chat, now) {
  const day = calendar(c, now).find(x => x.iso === chat.data.day), h = day?.hours;
  if (!h) return ['Morning', 'Afternoon'];
  const s = Math.max(mins(h[0]), day.from), e = mins(h[1]);
  return [['Morning', 0, 720], ['Afternoon', 720, 1020], ['Evening', 1020, 1440]].filter(([, x, y]) => Math.min(e, y) - Math.max(s, x) >= 60).map(x => x[0]);
}
function prompt(c, chat, now) {
  const d = chat.data, s = chat.step;
  if (/^q\d+$/.test(s)) { const q = c.questions[+s.slice(1)]; return [q.ask, q.options]; }
  switch (s) {
    case 'service': return ['What can we help you with?', c.services];
    case 'name': return ['What is your name?', []];
    case 'phone': return ['What is the best phone number to reach you?', []];
    case 'email': return ['What is your email address? You can skip this.', ['Skip']];
    case 'address': return [`What is the address for the ${c.visit}?`, []];
    case 'day': return [`Which day works best for the ${c.visit}?`, [...calendar(c, now).filter(x => x.hours).slice(0, 4).map(x => x.label), 'First available']];
    case 'time': return ['What time of day do you prefer?', parts(c, chat, now)];
    case 'notes': return ['Anything else the team should know?', ['No, that is all']];
    case 'review': return ['Here is your request. Should I send it to the team?', ['Send request', 'Change something']];
    case 'change': return ['What would you like to change?', [...flow(c, d).filter(x => d[x]).map(x => fieldLabel(c, x)), 'Nothing, go back']];
    default: return ['', ['Start a new request']];
  }
}
export const summary = (c, d) => [
  ...['service', ...c.questions.map((_, i) => 'q' + i), 'name', 'phone', 'email', 'address'].filter(k => d[k]).map(k => [fieldLabel(c, k), d[k]]),
  ...(d.urgent ? [['When', 'As soon as possible']] : d.day ? [['When', [dayLabel(d.day), d.time].filter(Boolean).join(', ')]] : []),
  ...(d.notes ? [['Notes', d.notes]] : []), ...(d.asked?.length ? [['Questions', d.asked.join(' ')]] : []),
];
const bot = (chat, text, now, extra) => chat.messages.push({ from: 'desk', text, at: now.getTime(), ...extra });
function ask(c, chat, now, lead = '') {
  const [text, chips] = prompt(c, chat, now);
  bot(chat, [lead, text].filter(Boolean).join(' '), now, chat.step === 'review' ? { summary: summary(c, chat.data) } : undefined);
  chat.chips = chips;
}
export function startChat(c, now = new Date()) {
  const chat = { step: 'service', data: {}, messages: [], chips: [], done: false };
  ask(c, chat, now, c.greeting || `Thanks for contacting ${c.name}. I am the automated receptionist.`);
  return chat;
}
function next(c, chat, now, lead) {
  if (chat.editing && !(chat.editing === 'day' && flow(c, chat.data).includes('time') && !chat.data.time)) { chat.editing = null; chat.step = 'review'; }
  else { const f = flow(c, chat.data); chat.step = f.find(s => chat.data[s] === undefined) || 'review'; }
  ask(c, chat, now, lead);
}
function takeTime(t) {
  const m = /\b(\d{1,2})(?::(\d\d))?\s*(am|pm|a\.m\.|p\.m\.)/i.exec(t);
  if (m && +m[1] >= 1 && +m[1] <= 12) { const h = +m[1] % 12 + (/^p/i.test(m[3]) ? 12 : 0); return { text: clock(`${h}:${m[2] || '00'}`), min: h * 60 + +(m[2] || 0) }; }
  if (/\bnoon\b/i.test(t)) return { text: '12 PM', min: 720 };
  const p = /\b(morning|afternoon|evening)\b/i.exec(t); return p ? { text: p[1][0].toUpperCase() + p[1].slice(1).toLowerCase() } : null;
}
function takeDay(c, t, now) {
  const cal = calendar(c, now), s = t.toLowerCase();
  if (/first available|any ?(time|day)|asap|soon as possible|whenever/.test(s)) return { any: true };
  let x = cal.find(d => d.label.toLowerCase() === s.trim());
  if (!x && /\btoday\b|\btonight\b/.test(s)) x = cal[0];
  if (!x && /\btomorrow\b/.test(s)) x = cal[1];
  if (!x) { const md = new RegExp(`\\b(${MONTHS.join('|')})[a-z]*\\.? (\\d{1,2})\\b`, 'i').exec(t); if (md) x = cal.find(d => dayLabel(d.iso).toLowerCase().endsWith(`${md[1]} ${+md[2]}`.toLowerCase())); if (md && !x) return { text: t }; }
  if (!x) { const w = DAYS.findIndex(d => new RegExp(`\\b${d.slice(0, 3)}(${d.slice(3)})?\\b`, 'i').test(s)); if (w >= 0) x = cal.find(d => d.w === w && d.i > 0 && (d.i >= 7 || !/\bnext\b/.test(s))); }
  return x ? { day: x } : { text: t };
}
const skip = t => /^(skip|no|none|nope|no thanks|n\/a|nothing)[\s.!]*$/i.test(t);

export function reply(c, chat, raw, now = new Date()) {
  const t = String(raw).replace(/\s+/g, ' ').trim().slice(0, 500), d = chat.data; if (!t) return chat;
  chat.messages.push({ from: 'visitor', text: t, at: now.getTime() });
  const s = chat.step, same = (v) => t.toLowerCase() === v.toLowerCase(), chip = chat.chips.find(same), open = /^(service|q\d+|notes|done)$/.test(s);

  // Safety first: the notice shows once, whichever question is on screen.
  let lead = '';
  if (!d.urgent && (open ? isUrgent(c, t) : /\bemergency\b/i.test(t) && isUrgent(c, t))) {
    d.urgent = true; bot(chat, c.urgentMsg || 'If anyone is in danger, call 911 first.', now, { alert: true });
    lead = 'I have marked this as urgent for the team.';
  }
  if (s === 'done') {
    if (chip) { const n = startChat(c, now); return Object.assign(chat, n, { fresh: true }); }
    const ans = answer(c, t); if (!ans) (d.asked ||= []).push(t);
    bot(chat, ans || [lead, 'I have added that to your request.'].filter(Boolean).join(' '), now); return chat;
  }
  // Questions are answered, then the current question is asked again.
  if (!chip) {
    const ans = answer(c, t);
    if (ans) { ask(c, chat, now, [lead, ans].filter(Boolean).join(' ')); return chat; }
    if (/^(what|when|where|who|why|how|are you|is there|do you)\b/i.test(t) && /\?$/.test(t) && !['notes', 'review', 'change'].includes(s)) {
      (d.asked ||= []).push(t); ask(c, chat, now, [lead, 'I do not have that answer, so I will pass your question to the team.'].filter(Boolean).join(' ')); return chat;
    }
  }
  const again = m => { const [, chips] = prompt(c, chat, now); bot(chat, [lead, m].filter(Boolean).join(' '), now); chat.chips = chips; return chat; };
  const go = () => { next(c, chat, now, lead); return chat; };

  if (s === 'service') { d.service = chip || t; return go(); }
  if (/^q\d+$/.test(s)) { d[s] = chip || t; return go(); }
  switch (s) {
    case 'name': {
      const n = t.replace(/^(hi|hello|hey)[, ]+/i, '').replace(/^(my name is|my name's|name is|i am|i'm|this is|it's|it is)\s+/i, '').replace(/[.!]+$/, '').trim();
      if (n.length < 2 || n.length > 60 || /[\d@]/.test(n) || n.split(' ').length > 5) return again('Please type just your name, such as Alex Morgan.');
      d.name = n; lead ||= `Thanks, ${n.split(' ')[0]}.`; return go();
    }
    case 'phone': {
      const n = t.replace(/\D/g, '');
      if (n.length < 10 || n.length > 15) return again('That number looks too short or too long. Please include the area code, such as 555-010-0199.');
      const p = n.length === 11 && n[0] === '1' ? n.slice(1) : n;
      d.phone = p.length === 10 ? `(${p.slice(0, 3)}) ${p.slice(3, 6)}-${p.slice(6)}` : '+' + n; return go();
    }
    case 'email': {
      if (skip(t)) { d.email = ''; return go(); }
      const m = /[^\s@<>,]+@[^\s@<>,]+\.[a-z]{2,}/i.exec(t);
      if (!m) return again('That does not look like an email address. Try again, or tap Skip.');
      d.email = m[0].toLowerCase(); return go();
    }
    case 'address': if (t.length < 5) return again('Please type the street address or nearest cross streets.'); d.address = t; return go();
    case 'day': {
      const r = takeDay(c, t, now); delete d.time; delete d.dayText;
      if (r.any) { d.day = 'First available'; return go(); }
      if (r.text) { if (r.text.length < 3) return again('Please choose a day, or tap First available.'); d.day = r.text; d.dayText = true; return go(); }
      if (!r.day.hours) return again(r.day.over ? 'It is too late to schedule for today. Which other day works?' : `We are closed on ${DAYS[r.day.w]}. Which other day works?`);
      d.day = r.day.iso; const tm = takeTime(t);
      if (tm && fits(c, chat, tm, now)) d.time = tm.text;
      return go();
    }
    case 'time': {
      const tm = takeTime(t);
      if (tm && !fits(c, chat, tm, now)) { const h = calendar(c, now).find(x => x.iso === d.day)?.hours; return again(`That is outside our hours that day${h ? `, which are ${span(h)}` : ''}. What other time works?`); }
      d.time = tm ? tm.text : chip || t; return go();
    }
    case 'notes': d.notes = chip || skip(t) ? '' : t; return go();
    case 'review':
      if (/^(send|yes|yep|yeah|ok|okay|sure|correct|looks good|submit)/i.test(t)) {
        chat.done = true; chat.step = 'done';
        bot(chat, `Your request has been sent to ${c.name}. This is a request, not a confirmed ${c.visit}: the team will contact you at ${d.phone} to ${d.urgent ? 'help as soon as they can' : 'confirm'}.${d.urgent && c.phone ? ` For the fastest help, call ${c.phone}.` : ''}`, now);
        chat.chips = prompt(c, chat, now)[1]; return chat;
      }
      if (/^(change|no|edit|wrong|fix)/i.test(t)) { chat.step = 'change'; ask(c, chat, now); return chat; }
      d.notes = [d.notes, t].filter(Boolean).join(' '); ask(c, chat, now, 'I added that to your notes.'); return chat;
    case 'change': {
      const f = flow(c, d).find(x => d[x] && fieldLabel(c, x).toLowerCase() === t.toLowerCase());
      if (!f) { if (/nothing|back/i.test(t)) { chat.step = 'review'; ask(c, chat, now); return chat; } return again('Please tap the detail you want to change.'); }
      chat.step = chat.editing = f; ask(c, chat, now); return chat;
    }
  }
  return chat;
}
function fits(c, chat, tm, now) {
  const x = calendar(c, now).find(y => y.iso === chat.data.day); if (!x?.hours) return true;
  if (tm.min === undefined) return parts(c, chat, now).includes(tm.text);
  return tm.min >= Math.max(mins(x.hours[0]), x.from) && tm.min < mins(x.hours[1]);
}
