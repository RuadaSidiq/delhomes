import express from 'express';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { autoTitle } from './public/js/describe.js';
import { cleanHome, cleanSettings, defaults, isSample } from './lib/validate.js';
import { addNotice, buyerView, cleanAccounts, cleanPurchase, houseView, requestPurchase } from './lib/purchases.js';
import { payRef, sampleAccounts, samplePurchases } from './lib/samples.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(ROOT, 'public');
const DATA = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'storage'));
const UPLOADS = path.join(DATA, 'uploads');
const PORT = process.env.PORT || 3000;
const SESSION_DAYS = 14;
fs.mkdirSync(UPLOADS, { recursive: true });

/* ---------- database ---------- */
const db = new DatabaseSync(path.join(DATA, 'delhomes.db'));
db.exec(`PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS homes (id TEXT PRIMARY KEY, status TEXT NOT NULL, body TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS enquiries (id TEXT PRIMARY KEY, created TEXT NOT NULL, handled INTEGER NOT NULL DEFAULT 0, body TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, expires INTEGER NOT NULL);`);
const kvGet = k => { const r = db.prepare('SELECT v FROM kv WHERE k = ?').get(k); return r && JSON.parse(r.v); };
const kvSet = (k, v) => db.prepare('INSERT INTO kv VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').run(k, JSON.stringify(v));
const putHome = h => db.prepare('INSERT INTO homes VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET status = excluded.status, body = excluded.body').run(h.id, h.status, JSON.stringify(h));
const allHomes = () => db.prepare('SELECT body FROM homes').all().map(r => JSON.parse(r.body));
const publicHomes = () => allHomes().filter(h => h.status !== 'draft');
const settings = () => ({ ...defaults, ...kvGet('settings') });

if (!kvGet('seeded')) {
  JSON.parse(fs.readFileSync(path.join(PUBLIC, 'data/homes.json'), 'utf8')).forEach(putHome);
  kvSet('seeded', true); kvSet('purchases', samplePurchases); kvSet('accounts', sampleAccounts);
}

/* ---------- the one admin account ---------- */
const hash = (pw, salt = crypto.randomBytes(16).toString('hex')) => ({ salt, key: crypto.scryptSync(pw, salt, 64).toString('hex') });
const matches = (pw, h) => crypto.timingSafeEqual(Buffer.from(hash(pw, h.salt).key, 'hex'), Buffer.from(h.key, 'hex'));
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
if (!kvGet('admin')) {
  const pw = process.env.ADMIN_PASSWORD || crypto.randomBytes(9).toString('base64url');
  kvSet('admin', hash(pw));
  if (!process.env.ADMIN_PASSWORD) console.log(`\n  Admin password (shown once): ${pw}\n  Sign in at /admin and change it under Details.\n`);
}

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || 1);

app.use((req, res, next) => {
  res.set({
    'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin',
  });
  // Writes must come from this site's own pages.
  if (!['GET', 'HEAD'].includes(req.method)) {
    const o = req.get('origin');
    if (o) { let host; try { host = new URL(o).host; } catch {} if (host !== req.get('host') && host !== req.get('x-forwarded-host')) return res.status(403).json({ error: 'Request blocked: wrong origin.' }); }
  }
  next();
});

const hits = new Map();
const limit = (name, max, minutes) => (req, res, next) => {
  const k = name + req.ip, now = Date.now(), list = (hits.get(k) || []).filter(t => now - t < minutes * 6e4);
  if (list.length >= max) return res.status(429).json({ error: `Too many attempts. Try again in ${minutes} minutes.` });
  list.push(now); hits.set(k, list); req.clearHits = () => hits.delete(k); next();
};
setInterval(() => { const now = Date.now(); for (const [k, l] of hits) if (now - l.at(-1) > 36e5) hits.delete(k); }, 6e5).unref();

const token = req => /(?:^|;\s*)sid=([\w-]+)/.exec(req.get('cookie') || '')?.[1];
const isAdmin = req => { const t = token(req); return !!t && (db.prepare('SELECT expires FROM sessions WHERE token = ?').get(sha(t))?.expires || 0) > Date.now(); };
const admin = (req, res, next) => isAdmin(req) ? next() : res.status(401).json({ error: 'Please sign in again.' });
const json = express.json({ limit: '400kb' });
const cookie = req => ({ httpOnly: true, sameSite: 'strict', secure: req.secure, path: '/' });

const api = express.Router();
app.use('/api', api);
api.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

api.get('/homes', (req, res) => res.json(isAdmin(req) ? allHomes() : publicHomes()));
api.get('/settings', (req, res) => res.json(settings()));
api.get('/me', (req, res) => res.json({ admin: isAdmin(req) }));

api.post('/login', limit('login', 8, 15), json, (req, res) => {
  if (!matches(String(req.body?.password || ''), kvGet('admin'))) return res.status(401).json({ error: 'That password isn’t right.' });
  req.clearHits();
  const t = crypto.randomBytes(32).toString('base64url');
  db.prepare('DELETE FROM sessions WHERE expires < ?').run(Date.now());
  db.prepare('INSERT INTO sessions VALUES (?, ?)').run(sha(t), Date.now() + SESSION_DAYS * 864e5);
  res.cookie('sid', t, { ...cookie(req), maxAge: SESSION_DAYS * 864e5 }).json({ admin: true });
});
api.post('/logout', (req, res) => { const t = token(req); if (t) db.prepare('DELETE FROM sessions WHERE token = ?').run(sha(t)); res.clearCookie('sid', cookie(req)).json({}); });
api.post('/password', admin, limit('password', 8, 15), json, (req, res) => {
  const { current = '', next = '' } = req.body || {};
  if (!matches(String(current), kvGet('admin'))) return res.status(400).json({ error: 'Your current password isn’t right.' });
  if (String(next).length < 10) return res.status(400).json({ error: 'Use at least 10 characters for the new password.' });
  kvSet('admin', hash(String(next)));
  db.prepare('DELETE FROM sessions WHERE token <> ?').run(sha(token(req)));
  res.json({});
});

api.put('/homes/:id', admin, json, (req, res) => {
  const { home, error } = cleanHome({ ...req.body, id: req.params.id });
  if (error) return res.status(400).json({ error });
  const exists = db.prepare('SELECT 1 FROM homes WHERE id = ?').get(home.id);
  if (req.query.new && exists) return res.status(409).json({ error: 'There is already a listing at this address.' });
  putHome(home); res.json(home);
});
api.delete('/homes/:id', admin, (req, res) => {
  const row = db.prepare('SELECT body FROM homes WHERE id = ?').get(req.params.id);
  db.prepare('DELETE FROM homes WHERE id = ?').run(req.params.id);
  // Remove uploaded files that no other listing uses.
  if (row) {
    const rest = JSON.stringify(allHomes());
    for (const p of JSON.parse(row.body).photos) for (const f of [p.src, p.sm])
      if (/^uploads\/[\w-]+\.jpg$/.test(f) && !rest.includes(f)) fs.rmSync(path.join(DATA, f), { force: true });
  }
  res.json({});
});
// Photos are resized to JPEG in the browser, then sent one at a time.
api.post('/photos', admin, express.raw({ type: 'image/jpeg', limit: '12mb' }), (req, res) => {
  const b = req.body;
  if (!Buffer.isBuffer(b) || b.length < 100 || b[0] !== 0xff || b[1] !== 0xd8) return res.status(400).json({ error: 'That file isn’t a JPEG image.' });
  const name = crypto.randomUUID() + '.jpg';
  fs.writeFileSync(path.join(UPLOADS, name), b);
  res.json({ url: 'uploads/' + name });
});
api.put('/settings', admin, json, (req, res) => { kvSet('settings', cleanSettings(req.body || {})); res.json(settings()); });

const clip = (s, n) => String(s ?? '').trim().slice(0, n);
api.post('/enquiries', limit('enquiry', 6, 60), json, (req, res) => {
  const b = req.body || {};
  if (b.website) return res.json({}); // honeypot
  const e = { name: clip(b.name, 120), email: clip(b.email, 200), phone: clip(b.phone, 60), message: clip(b.message, 4000), home: clip(b.home, 120), day: clip(b.day, 10), time: clip(b.time, 20) };
  if (!e.name || !/^\S+@\S+\.\S+$/.test(e.email)) return res.status(400).json({ error: 'Please give your name and a working email address.' });
  db.prepare('INSERT INTO enquiries VALUES (?, ?, 0, ?)').run(crypto.randomUUID(), new Date().toISOString(), JSON.stringify(e));
  res.json({});
});
api.get('/enquiries', admin, (req, res) => res.json(db.prepare('SELECT * FROM enquiries ORDER BY created DESC').all().map(r => ({ ...JSON.parse(r.body), id: r.id, created: r.created, handled: !!r.handled }))));
api.patch('/enquiries/:id', admin, json, (req, res) => { db.prepare('UPDATE enquiries SET handled = ? WHERE id = ?').run(req.body?.handled ? 1 : 0, req.params.id); res.json({}); });
api.delete('/enquiries/:id', admin, (req, res) => { db.prepare('DELETE FROM enquiries WHERE id = ?').run(req.params.id); res.json({}); });
// Purchases and payment details. Visitors get houseView() of a house and one buyer's own page.
const purchases = () => kvGet('purchases') || [], accounts = () => kvGet('accounts') || [];
api.get('/house/:id', (req, res) => {
  const me = isAdmin(req), h = (me ? allHomes() : publicHomes()).find(x => x.id === req.params.id);
  h ? res.json(houseView(h, accounts(), purchases(), settings(), me)) : res.status(404).json({ error: 'That house isn’t listed.' });
});
api.post('/purchases', limit('purchase', 6, 60), json, (req, res) => {
  const b = req.body || {};
  if (b.website) return res.json({}); // honeypot
  const { purchase, error } = requestPurchase(b, allHomes().find(h => h.id === b.home), settings(), accounts());
  if (error) return res.status(400).json({ error });
  kvSet('purchases', [...purchases(), purchase]); res.json({ token: purchase.token, ref: payRef(purchase.id) });
});
api.get('/purchase/:token', (req, res) => {
  const p = purchases().find(x => x.token === req.params.token);
  p ? res.json(buyerView(p, accounts(), allHomes())) : res.status(404).json({ error: 'There is no purchase at this link.' });
});
api.post('/purchase/:token/notice', limit('notice', 10, 60), json, (req, res) => {
  const l = purchases(), i = l.findIndex(x => x.token === req.params.token);
  if (i < 0) return res.status(404).json({ error: 'There is no purchase at this link.' });
  const { purchase, error } = addNotice(l[i], req.body || {});
  if (error) return res.status(400).json({ error });
  l[i] = purchase; kvSet('purchases', l); res.json(buyerView(purchase, accounts(), allHomes()));
});
api.get('/purchases', admin, (req, res) => res.json(purchases()));
api.put('/purchases/:id', admin, json, (req, res) => {
  const l = purchases(), i = l.findIndex(p => p.id === req.params.id), { purchase, error } = cleanPurchase({ ...req.body, id: req.params.id }, l[i]);
  if (error) return res.status(400).json({ error });
  i < 0 ? l.push(purchase) : l[i] = purchase; kvSet('purchases', l); res.json(purchase);
});
api.delete('/purchases/:id', admin, (req, res) => { kvSet('purchases', purchases().filter(p => p.id !== req.params.id)); res.json({}); });
api.get('/accounts', admin, (req, res) => res.json(accounts()));
api.put('/accounts', admin, json, (req, res) => { kvSet('accounts', cleanAccounts(req.body)); res.json(accounts()); });
api.use((req, res) => res.status(404).json({ error: 'Not found' }));

/* ---------- pages ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const template = fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8');
const origin = req => process.env.SITE_URL?.replace(/\/$/, '') || `${req.protocol}://${req.get('host')}`;

app.get('/robots.txt', (req, res) => res.type('text').send(`User-agent: *\nDisallow: /admin\nDisallow: /api\nSitemap: ${origin(req)}/sitemap.xml\n`));
app.get('/sitemap.xml', (req, res) => {
  const urls = ['/', '/homes', '/buying', '/paying', '/sold', '/contact', ...publicHomes().filter(h => !isSample(h)).map(h => '/homes/' + h.id)];
  res.type('xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(u => `<url><loc>${esc(origin(req) + u)}</loc></url>`).join('')}</urlset>`);
});
app.use('/uploads', express.static(UPLOADS, { maxAge: '1y', immutable: true, index: false }));
app.use('/data', (req, res) => res.sendStatus(404)); // the seed file includes drafts
app.use(express.static(PUBLIC, { index: false, setHeaders: (res, f) => { if (/photos|fonts/.test(f)) res.set('Cache-Control', 'public, max-age=2592000'); } }));

const pages = { '/': '', '/homes': 'Homes for sale', '/sold': 'Sold', '/buying': 'How to buy', '/paying': 'How to pay', '/saved': 'Saved homes', '/contact': 'Contact' };
app.get('/{*path}', (req, res) => {
  const s = settings(), homes = publicHomes(), url = req.path.replace(/(.)\/$/, '$1');
  const home = homes.find(h => url === '/homes/' + h.id || url === '/buy/' + h.id), isAdm = /^\/admin(\/|$)/.test(url), mine = /^\/purchase\/[\w-]+$/.test(url);
  const found = home || isAdm || mine || Object.hasOwn(pages, url), hide = isAdm || mine || !found || url.startsWith('/buy/') || (home && isSample(home));
  const title = home ? `${home.number} ${home.street}, ${home.city || home.area}` : isAdm ? 'Admin' : mine ? 'Your purchase' : found ? pages[url] : 'Page not found';
  const desc = home ? `${home.headline || autoTitle(home)}. ${home.beds} bedrooms, ${home.baths} bathrooms.` : s.intro;
  const image = `${origin(req)}/${(home || homes.find(h => h.id === s.hero) || homes[0])?.photos[0]?.src || 'brand/mark.svg'}`;
  const full = title ? `${title} | ${s.name}` : `${s.name}, houses for sale`;
  const head = `<base href="/"><title>${esc(full)}</title>
<meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(origin(req) + url)}">
<meta property="og:title" content="${esc(full)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${esc(image)}">${hide ? '<meta name="robots" content="noindex">' : ''}`;
  const boot = JSON.stringify({ homes, settings: s }).replace(/</g, '\\u003c');
  res.status(found ? 200 : 404).set('Cache-Control', 'no-cache').type('html').send(
    template.replace(/<!--head-->[\s\S]*?<!--\/head-->/, () => head).replace('<!--boot-->', () => `<script type="application/json" id="boot">${boot}</script>`));
});
app.use((err, req, res, next) => {
  const code = err.status || 500; if (code === 500) console.error(err);
  res.status(code).json({ error: code === 413 ? 'That file is too large.' : code === 400 ? 'The request could not be read.' : 'Something went wrong on the server.' });
});
app.listen(PORT, () => console.log(`Delhomes is running on port ${PORT}`));
