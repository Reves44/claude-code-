import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { createCore, Problem } from './public/core.js';

const PUBLIC = join(dirname(fileURLToPath(import.meta.url)), 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const sha = s => createHash('sha256').update(s).digest('hex');
const hash = (pw, salt = randomBytes(16).toString('hex')) => `${salt}:${scryptSync(pw, salt, 64).toString('hex')}`;
const matches = (pw, h) => { const [salt, k] = h.split(':'); return timingSafeEqual(Buffer.from(k, 'hex'), scryptSync(pw, salt, 64)); };

function sqliteStore(file) {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS docs (kind TEXT, id TEXT, json TEXT NOT NULL, PRIMARY KEY (kind, id)) WITHOUT ROWID');
  const g = db.prepare('SELECT json FROM docs WHERE kind=? AND id=?'), p = db.prepare('INSERT OR REPLACE INTO docs VALUES (?,?,?)'), d = db.prepare('DELETE FROM docs WHERE kind=? AND id=?'), a = db.prepare('SELECT json FROM docs WHERE kind=?');
  return {
    get: (k, id) => { const r = g.get(k, String(id ?? '')); return r ? JSON.parse(r.json) : null; },
    put: (k, doc) => { p.run(k, doc.id, JSON.stringify(doc)); }, del: (k, id) => { d.run(k, String(id ?? '')); },
    all: k => a.all(k).map(r => JSON.parse(r.json)), close: () => db.close(),
  };
}

export function createServer({ file = ':memory:', setupCode = randomBytes(4).toString('hex'), trustProxy = false, secure = false, send = fetch } = {}) {
  const store = sqliteStore(file);
  const notify = (event, c, lead) => {
    if (!c.webhook) return;
    send(c.webhook, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10000), headers: { 'content-type': 'application/json' }, body: JSON.stringify({ event, company: c.name, lead }) })
      .then(r => { if (r.status >= 300) console.error(`Notification for ${c.slug} got HTTP ${r.status}`); }, e => console.error(`Notification for ${c.slug} failed: ${e.message}`));
  };
  const core = createCore(store, { onLead: notify });

  // Fixed-window limits per visitor address.
  const hits = new Map();
  const limit = (ip, name, max, ms) => {
    const k = ip + name, t = Date.now(), h = hits.get(k);
    if (!h || h.until < t) { if (hits.size > 20000) for (const [x, v] of hits) if (v.until < t) hits.delete(x); hits.set(k, { n: 1, until: t + ms }); return; }
    if (++h.n > max) throw new Problem('Too many tries. Please wait a few minutes.', 429);
  };
  const LIMITS = { chatSend: [90, 6e4], chatStart: [30, 6e5], inquiry: [5, 36e5], signIn: [10, 9e5], setup: [10, 9e5] };
  const cookie = req => /(?:^|;\s*)fd_session=([a-f0-9]{64})/.exec(req.headers.cookie || '')?.[1];
  const signedIn = req => { const t = cookie(req), s = t && store.get('sessions', sha(t)); return !!s && s.until > Date.now(); };
  const setCookie = (res, v, age) => res.setHeader('set-cookie', `fd_session=${v}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${age}${secure ? '; Secure' : ''}`);
  const begin = res => { const t = randomBytes(32).toString('hex'), age = 30 * 86400; for (const s of store.all('sessions')) if (s.until < Date.now()) store.del('sessions', s.id); store.put('sessions', { id: sha(t), until: Date.now() + age * 1000 }); setCookie(res, t, age); };
  const goodPassword = p => { if (typeof p !== 'string' || p.length < 10 || p.length > 200) throw new Problem('Use a password of at least 10 characters.'); return p; };

  const account = {
    session: (_, req) => ({ signedIn: signedIn(req), needsSetup: !store.get('account', 'owner') }),
    setup: ({ code, password }, req, res) => {
      if (store.get('account', 'owner')) throw new Problem('An owner account already exists. Sign in instead.', 409);
      if (sha(String(code).trim()) !== sha(setupCode)) throw new Problem('That setup code is not right. It is printed in the server log.', 403);
      store.put('account', { id: 'owner', password: hash(goodPassword(password)) }); begin(res); return { ok: true };
    },
    signIn: ({ password }, req, res) => { const o = store.get('account', 'owner'); if (!o || typeof password !== 'string' || password.length > 200 || !matches(password, o.password)) throw new Problem('That password is not right.', 401); begin(res); return { ok: true }; },
    signOut: (_, req, res) => { const t = cookie(req); if (t) store.del('sessions', sha(t)); setCookie(res, '', 0); return { ok: true }; },
  };
  const changePassword = ({ current, password }, req, res) => {
    const o = store.get('account', 'owner'); if (typeof current !== 'string' || !matches(current.slice(0, 200), o.password)) throw new Problem('Your current password is not right.', 403);
    o.password = hash(goodPassword(password)); store.put('account', o); for (const s of store.all('sessions')) store.del('sessions', s.id); begin(res); return { ok: true };
  };
  const own = (o, k) => Object.hasOwn(o, k) ? o[k] : null;

  async function body(req) {
    let size = 0; const parts = [];
    for await (const b of req) { size += b.length; if (size > 200000) throw new Problem('That is too large.', 413); parts.push(b); }
    let x; try { x = JSON.parse(Buffer.concat(parts).toString() || '{}'); } catch { throw new Problem('Bad request.'); }
    if (!x || typeof x !== 'object' || Array.isArray(x)) throw new Problem('Bad request.'); return x;
  }
  async function api(name, req, res) {
    // Requiring JSON means other sites cannot post here with the owner's cookie.
    if (req.method !== 'POST' || !/^application\/json/.test(req.headers['content-type'] || '')) throw new Problem('Not found.', 404);
    const ip = (trustProxy && String(req.headers['x-forwarded-for'] || '').split(',').at(-1).trim()) || req.socket.remoteAddress;
    const lim = own(LIMITS, name); if (lim) limit(ip, name, ...lim);
    const args = await body(req), pub = own(account, name) || own(core.open, name);
    if (pub) return pub(args, req, res);
    const priv = name === 'changePassword' ? changePassword : own(core.owner, name);
    if (!priv) throw new Problem('Not found.', 404);
    if (!signedIn(req)) throw new Problem('Please sign in.', 401);
    return priv(args, req, res);
  }
  const server = http.createServer(async (req, res) => {
    const json = (status, x) => { res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(x)); };
    res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('referrer-policy', 'no-referrer');
    try {
      const path = new URL(req.url, 'http://x').pathname;
      if (path === '/healthz') return json(200, { ok: true });
      if (path.startsWith('/api/')) return json(200, await api(path.slice(5), req, res));
      if (req.method !== 'GET' && req.method !== 'HEAD') throw new Problem('Not found.', 404);
      const page = path === '/' || /^\/(c|portal)\/[a-z0-9-]+\/?$/.test(path), name = page ? 'index.html' : path.slice(1);
      if (!/^[a-z-]+\.(html|js|css|svg)$/.test(name)) throw new Problem('Not found.', 404);
      let data; try { data = await readFile(join(PUBLIC, name)); } catch { throw new Problem('Not found.', 404); }
      // Only the customer chat may be framed by other websites.
      const frame = path.startsWith('/c/') ? '*' : "'none'";
      res.writeHead(200, { 'content-type': TYPES[extname(name)], 'cache-control': 'no-cache', ...(page && { 'content-security-policy': `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors ${frame}` }) });
      res.end(req.method === 'HEAD' ? undefined : data);
    } catch (e) {
      if (!(e instanceof Problem)) console.error(e);
      if (!res.headersSent) json(e instanceof Problem ? e.status : 500, { error: e instanceof Problem ? e.message : 'Something went wrong on the server.' }); else res.end();
    }
  });
  server.on('close', () => store.close());
  return { server, setupCode, needsSetup: () => !store.get('account', 'owner') };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.env.DATA_DIR || join(dirname(fileURLToPath(import.meta.url)), 'data'), port = +process.env.PORT || 3000;
  await mkdir(dir, { recursive: true });
  const on = v => v === '1' || v === 'true';
  const app = createServer({ file: join(dir, 'front-desk.db'), setupCode: process.env.SETUP_CODE || undefined, trustProxy: on(process.env.TRUST_PROXY), secure: on(process.env.SECURE_COOKIES) });
  app.server.listen(port, () => {
    console.log(`Front desk is running on http://localhost:${port}`);
    if (app.needsSetup()) console.log(`Create your owner account at http://localhost:${port}/#leads with setup code: ${app.setupCode}`);
  });
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { app.server.close(() => process.exit(0)); app.server.closeAllConnections(); });
}
