// Cloudflare version of server.js: same pages and API. All data, including
// uploaded photos, lives in the SQLite storage of one Durable Object.
import { DurableObject } from 'cloudflare:workers';
import crypto from 'node:crypto';
import { cleanHome, cleanSettings, defaults } from '../lib/validate.js';
import template from '../public/index.html';
import seed from '../public/data/homes.json';
import files from './static.gen.js'; // made by build.mjs

const SESSION_DAYS = 14, CHUNK = 1.5e6;
const HEADERS = {
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin',
};
const hash = (pw, salt = crypto.randomBytes(16).toString('hex')) => ({ salt, key: crypto.scryptSync(pw, salt, 64).toString('hex') });
const matches = (pw, h) => crypto.timingSafeEqual(Buffer.from(hash(pw, h.salt).key, 'hex'), Buffer.from(h.key, 'hex'));
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const clip = (s, n) => String(s ?? '').trim().slice(0, n);
const reply = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers } });
class Stop extends Error { constructor(status, message) { super(message); this.status = status; } }

async function readBody(req, max) {
  if (Number(req.headers.get('content-length')) > max) throw new Stop(413, 'That file is too large.');
  const b = Buffer.from(await req.arrayBuffer());
  if (b.length > max) throw new Stop(413, 'That file is too large.');
  return b;
}
async function readJson(req) {
  if (!/^application\/json/i.test(req.headers.get('content-type') || '')) return {};
  const b = await readBody(req, 400 * 1024);
  try { const v = JSON.parse(b.toString() || '{}'); if (v && typeof v === 'object') return v; } catch {}
  throw new Stop(400, 'The request could not be read.');
}

export class Site extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.q('CREATE TABLE IF NOT EXISTS homes (id TEXT PRIMARY KEY, status TEXT NOT NULL, body TEXT NOT NULL)');
    this.q('CREATE TABLE IF NOT EXISTS enquiries (id TEXT PRIMARY KEY, created TEXT NOT NULL, handled INTEGER NOT NULL DEFAULT 0, body TEXT NOT NULL)');
    this.q('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
    this.q('CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, expires INTEGER NOT NULL)');
    this.q('CREATE TABLE IF NOT EXISTS files (name TEXT NOT NULL, part INTEGER NOT NULL, data BLOB NOT NULL, PRIMARY KEY (name, part))');
    this.q('CREATE TABLE IF NOT EXISTS hits (k TEXT NOT NULL, t INTEGER NOT NULL)');
    ctx.storage.transactionSync(() => {
      if (!this.get('seeded')) { seed.forEach(h => this.putHome(h)); this.set('seeded', true); }
      if (!this.get('admin') && env.ADMIN_PASSWORD) this.set('admin', hash(env.ADMIN_PASSWORD));
    });
  }
  q(sql, ...args) { return this.ctx.storage.sql.exec(sql, ...args).toArray(); }
  get(k) { const r = this.q('SELECT v FROM kv WHERE k = ?', k)[0]; return r && JSON.parse(r.v); }
  set(k, v) { this.q('INSERT INTO kv VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', k, JSON.stringify(v)); }
  putHome(h) { this.q('INSERT INTO homes VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET status = excluded.status, body = excluded.body', h.id, h.status, JSON.stringify(h)); }
  homes(all) { return this.q('SELECT body FROM homes').map(r => JSON.parse(r.body)).filter(h => all || h.status !== 'draft'); }
  settings() { return { ...defaults, ...this.get('settings') }; }

  limit(name, req, max, minutes) {
    const k = `${name} ${req.headers.get('cf-connecting-ip') || ''}`, now = Date.now();
    this.q('DELETE FROM hits WHERE t < ?', now - 36e5);
    if (this.q('SELECT count(*) AS n FROM hits WHERE k = ? AND t > ?', k, now - minutes * 6e4)[0].n >= max) throw new Stop(429, `Too many attempts. Try again in ${minutes} minutes.`);
    this.q('INSERT INTO hits VALUES (?, ?)', k, now);
    return () => this.q('DELETE FROM hits WHERE k = ?', k);
  }

  async fetch(req) {
    const url = new URL(req.url);
    let res;
    try {
      const o = req.headers.get('origin');
      if (!['GET', 'HEAD'].includes(req.method) && o) { let host; try { host = new URL(o).host; } catch {} if (host !== url.host) throw new Stop(403, 'Request blocked: wrong origin.'); }
      res = url.pathname.startsWith('/api/') ? await this.api(req, url) : this.page(req, url);
    } catch (e) {
      if (!(e instanceof Stop)) console.error(e);
      res = reply({ error: e instanceof Stop ? e.message : 'Something went wrong on the server.' }, e.status || 500);
    }
    for (const [k, v] of Object.entries(HEADERS)) res.headers.set(k, v);
    // Only the real domain should appear in search results.
    if (url.host.endsWith('.workers.dev')) res.headers.set('X-Robots-Tag', 'noindex');
    return res;
  }

  async api(req, url) {
    const token = /(?:^|;\s*)sid=([\w-]+)/.exec(req.headers.get('cookie') || '')?.[1];
    const signedIn = !!token && (this.q('SELECT expires FROM sessions WHERE token = ?', sha(token))[0]?.expires || 0) > Date.now();
    const admin = () => { if (!signedIn) throw new Stop(401, 'Please sign in again.'); };
    const cookie = (v, age) => ({ 'Set-Cookie': `sid=${v}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${url.protocol === 'https:' ? '; Secure' : ''}` });
    let id; try { id = decodeURIComponent(url.pathname.split('/')[3] || ''); } catch { throw new Stop(400, 'The request could not be read.'); }
    const route = `${req.method} ${url.pathname.replace(/^\/api\/(homes|enquiries|photos)\/[^/]+$/, '/$1/:id').replace(/^\/api/, '')}`;

    switch (route) {
      case 'GET /homes': return reply(this.homes(signedIn));
      case 'GET /settings': return reply(this.settings());
      case 'GET /me': return reply({ admin: signedIn });
      case 'POST /login': {
        const clear = this.limit('login', req, 8, 15), b = await readJson(req), saved = this.get('admin');
        if (!saved) throw new Stop(503, 'The admin password has not been set up yet.');
        if (!matches(String(b.password || ''), saved)) throw new Stop(401, 'That password isn’t right.');
        clear();
        const t = crypto.randomBytes(32).toString('base64url');
        this.q('DELETE FROM sessions WHERE expires < ?', Date.now());
        this.q('INSERT INTO sessions VALUES (?, ?)', sha(t), Date.now() + SESSION_DAYS * 864e5);
        return reply({ admin: true }, 200, cookie(t, SESSION_DAYS * 86400));
      }
      case 'POST /logout': if (token) this.q('DELETE FROM sessions WHERE token = ?', sha(token)); return reply({}, 200, cookie('', 0));
      case 'POST /password': {
        admin(); this.limit('password', req, 8, 15);
        const { current = '', next = '' } = await readJson(req);
        if (!matches(String(current), this.get('admin'))) throw new Stop(400, 'Your current password isn’t right.');
        if (String(next).length < 10) throw new Stop(400, 'Use at least 10 characters for the new password.');
        this.set('admin', hash(String(next)));
        this.q('DELETE FROM sessions WHERE token <> ?', sha(token));
        return reply({});
      }
      case 'PUT /homes/:id': {
        admin();
        const { home, error } = cleanHome({ ...await readJson(req), id });
        if (error) throw new Stop(400, error);
        if (url.searchParams.get('new') && this.q('SELECT 1 FROM homes WHERE id = ?', home.id).length) throw new Stop(409, 'There is already a listing at this address.');
        this.putHome(home); return reply(home);
      }
      case 'DELETE /homes/:id': {
        admin();
        const row = this.q('SELECT body FROM homes WHERE id = ?', id)[0];
        this.q('DELETE FROM homes WHERE id = ?', id);
        // Remove uploaded files that no other listing uses.
        if (row) {
          const rest = JSON.stringify(this.homes(true));
          for (const p of JSON.parse(row.body).photos) for (const f of [p.src, p.sm])
            if (!rest.includes(f)) this.q('DELETE FROM files WHERE name = ?', f);
        }
        return reply({});
      }
      case 'POST /photos':
      case 'PUT /photos/:id': { // PUT is for upload-photos.mjs, which keeps the sample file names
        admin();
        if (id && !/^[\w-]+\.jpg$/.test(id)) throw new Stop(400, 'That file name can’t be used.');
        const b = await readBody(req, 12 * 1024 * 1024);
        if (b.length < 100 || b[0] !== 0xff || b[1] !== 0xd8) throw new Stop(400, 'That file isn’t a JPEG image.');
        const name = id ? 'photos/' + id : `uploads/${crypto.randomUUID()}.jpg`;
        this.ctx.storage.transactionSync(() => { this.q('DELETE FROM files WHERE name = ?', name); for (let i = 0; i * CHUNK < b.length; i++) this.q('INSERT INTO files VALUES (?, ?, ?)', name, i, new Uint8Array(b.subarray(i * CHUNK, (i + 1) * CHUNK)).buffer); });
        return reply({ url: name });
      }
      case 'PUT /settings': admin(); this.set('settings', cleanSettings(await readJson(req))); return reply(this.settings());
      case 'POST /enquiries': {
        this.limit('enquiry', req, 6, 60);
        const b = await readJson(req);
        if (b.website) return reply({}); // honeypot
        const e = { name: clip(b.name, 120), email: clip(b.email, 200), phone: clip(b.phone, 60), message: clip(b.message, 4000), home: clip(b.home, 120), day: clip(b.day, 10), time: clip(b.time, 20) };
        if (!e.name || !/^\S+@\S+\.\S+$/.test(e.email)) throw new Stop(400, 'Please give your name and a working email address.');
        this.q('INSERT INTO enquiries VALUES (?, ?, 0, ?)', crypto.randomUUID(), new Date().toISOString(), JSON.stringify(e));
        return reply({});
      }
      case 'GET /enquiries': admin(); return reply(this.q('SELECT * FROM enquiries ORDER BY created DESC').map(r => ({ ...JSON.parse(r.body), id: r.id, created: r.created, handled: !!r.handled })));
      case 'PATCH /enquiries/:id': admin(); this.q('UPDATE enquiries SET handled = ? WHERE id = ?', (await readJson(req)).handled ? 1 : 0, id); return reply({});
      case 'DELETE /enquiries/:id': admin(); this.q('DELETE FROM enquiries WHERE id = ?', id); return reply({});
    }
    throw new Stop(404, 'Not found');
  }

  page(req, url) {
    if (!['GET', 'HEAD'].includes(req.method)) throw new Stop(404, 'Not found');
    const origin = this.env.SITE_URL?.replace(/\/$/, '') || url.origin, path = url.pathname.replace(/(.)\/$/, '$1');
    if (/^\/(uploads|photos)\//.test(path)) {
      const parts = this.q('SELECT data FROM files WHERE name = ? ORDER BY part', path.slice(1));
      if (!parts.length) return new Response('Not found', { status: 404 });
      return new Response(Buffer.concat(parts.map(p => Buffer.from(p.data))), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': path.startsWith('/uploads/') ? 'public, max-age=31536000, immutable' : 'public, max-age=2592000' } });
    }
    if (path === '/data' || path.startsWith('/data/')) return new Response('Not found', { status: 404 });
    const homes = this.homes(false), s = this.settings();
    if (path === '/robots.txt') return new Response(`User-agent: *\nDisallow: /admin\nDisallow: /api\nSitemap: ${origin}/sitemap.xml\n`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    if (path === '/sitemap.xml') {
      const urls = ['/', '/homes', '/sold', '/contact', ...homes.map(h => '/homes/' + h.id)];
      return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(u => `<url><loc>${esc(origin + u)}</loc></url>`).join('')}</urlset>`, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
    }
    const pages = { '/': '', '/homes': 'Homes for sale', '/sold': 'Sold', '/saved': 'Saved homes', '/contact': 'Contact' };
    const home = homes.find(h => path === '/homes/' + h.id), isAdm = /^\/admin(\/|$)/.test(path), found = home || isAdm || Object.hasOwn(pages, path);
    const title = home ? `${home.number} ${home.street}, ${home.area}` : isAdm ? 'Admin' : found ? pages[path] : 'Page not found';
    const desc = home ? `${home.headline}. ${home.beds} bedrooms, ${home.baths} bathrooms.` : s.intro;
    const image = `${origin}/${(home || homes.find(h => h.id === s.hero) || homes[0])?.photos[0]?.src || 'brand/mark.svg'}`;
    const full = title ? `${title} | ${s.name}` : `${s.name}, houses for sale`;
    const head = `<base href="/"><title>${esc(full)}</title>
<meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(origin + path)}">
<meta property="og:title" content="${esc(full)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${esc(image)}">${isAdm || !found ? '<meta name="robots" content="noindex">' : ''}`;
    const boot = JSON.stringify({ homes, settings: s }).replace(/</g, '\\u003c');
    return new Response(template.replace(/<!--head-->[\s\S]*?<!--\/head-->/, () => head).replace('<!--boot-->', () => `<script type="application/json" id="boot">${boot}</script>`),
      { status: found ? 200 : 404, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' } });
  }
}

export default {
  fetch(req, env) {
    const { pathname } = new URL(req.url);
    const f = Object.hasOwn(files, pathname) && ['GET', 'HEAD'].includes(req.method) && files[pathname];
    if (!f) return env.SITE.getByName('main').fetch(req);
    const headers = { ...HEADERS, 'Content-Type': f.type, ETag: f.etag, 'Cache-Control': pathname.startsWith('/fonts/') ? 'public, max-age=2592000' : 'no-cache' };
    if (req.headers.get('if-none-match')?.replace(/^W\//, '') === f.etag) return new Response(null, { status: 304, headers });
    return new Response(Buffer.from(f.body, 'base64'), { headers });
  },
};
