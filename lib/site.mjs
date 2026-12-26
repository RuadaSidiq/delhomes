// The website for hosts without a disk of their own (Vercel): same pages and API as server.js.
// Where the data lives is passed in, see lib/store-blob.mjs.
import crypto from 'node:crypto';
import { autoTitle } from '../public/js/describe.js';
import { cleanHome, cleanSettings, defaults, isSample } from './validate.js';
import { addNotice, buyerView, cleanAccounts, cleanPurchase, houseView, requestPurchase } from './purchases.js';
import { payRef, sampleAccounts, samplePurchases } from './samples.js';

const SESSION_DAYS = 14, MAX_PHOTO = 4.4e6; // Vercel accepts about 4.5 MB per upload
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

export function createSite({ store, template, seed }) {
/* ---------- data ---------- */
const read = async (key, fallback) => (await store.get(key))?.data ?? fallback;
// For visitors: a copy up to a minute old is fine, and saves reading storage on every visit.
const kept = new Map();
async function soft(key, fallback) {
  const k = kept.get(key);
  if (k && Date.now() - k.at < 6e4) return k.v ?? fallback;
  const v = (await store.get(key, true))?.data; kept.set(key, { v, at: Date.now() });
  return v ?? fallback;
}
async function write(key, value) { await store.set(key, value); kept.set(key, { v: value, at: Date.now() }); }
// Read, change, write; starts again if someone else wrote in between.
async function update(key, fallback, change) {
  for (let i = 0; i < 8; i++) {
    const old = await store.get(key), next = change(old ? old.data : structuredClone(fallback));
    if (await store.swap(key, next, old?.etag)) { if (!key.startsWith('hits/')) kept.set(key, { v: next, at: Date.now() }); return next; }
    await new Promise(f => setTimeout(f, 30 + Math.random() * 120 * (i + 1)));
  }
  throw new Stop(503, 'The site is busy. Please try again.');
}
const homes = async (all, get = read) => (await get('homes', seed)).filter(h => all || h.status !== 'draft');
const settings = async (get = read) => ({ ...defaults, ...await get('settings', {}) });

// Counted in memory first, so someone hammering the site can't use up the storage allowance.
const recent = new Map();
async function limit(name, ip, max, minutes) {
  const key = `hits/${sha(name + ip)}`, now = Date.now(), full = () => new Stop(429, `Too many attempts. Try again in ${minutes} minutes.`), fresh = l => l.filter(t => now - t < minutes * 6e4);
  const mem = fresh(recent.get(key) || []); if (mem.length >= max) throw full();
  if (recent.size > 5000) recent.clear();
  recent.set(key, [...mem, now]);
  await update(key, [], list => { list = fresh(list); if (list.length >= max) { recent.set(key, list); throw full(); } return [...list, now]; });
  return () => { recent.delete(key); return store.del(key); };
}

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

/* ---------- the one admin account ---------- */
// ADMIN_PASSWORD works until the owner changes the password in the admin.
// `version` goes up on each change, which signs out every older session.
async function checkPassword(pw) {
  const saved = await read('admin');
  if (saved) return matches(pw, saved) && saved.version;
  if (!process.env.ADMIN_PASSWORD) throw new Stop(503, 'The admin password has not been set up yet.');
  return crypto.timingSafeEqual(Buffer.from(sha(pw)), Buffer.from(sha(process.env.ADMIN_PASSWORD))) && 1;
}
async function session(req) {
  const token = /(?:^|;\s*)sid=([\w-]+)/.exec(req.headers.get('cookie') || '')?.[1];
  if (!token) return null;
  const key = `sessions/${sha(token)}`, [s, a] = await Promise.all([read(key), read('admin', { version: 1 })]);
  return s && s.expires > Date.now() && s.version === a.version ? { key, ...s } : null;
}

async function api(req, url, ip) {
  let me; const admin = async () => { me = await session(req); if (!me) throw new Stop(401, 'Please sign in again.'); };
  const cookie = (v, age) => ({ 'Set-Cookie': `sid=${v}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${url.protocol === 'https:' ? '; Secure' : ''}` });
  let id; try { id = decodeURIComponent(url.pathname.split('/')[3] || ''); } catch { throw new Stop(400, 'The request could not be read.'); }
  const route = `${req.method} ${url.pathname.replace(/^\/api\/(homes|house|enquiries|purchases|purchase)\/[^/]+$/, '/$1/:id').replace(/^\/api\/purchase\/[^/]+\/notice$/, '/purchase/:id/notice').replace(/^\/api/, '')}`;
  if (route.includes('/enquiries/:id') && !/^[\w-]{36}$/.test(id)) throw new Stop(404, 'Not found');

  switch (route) {
    case 'GET /homes': { const s = !!await session(req); return reply(await homes(s, s ? read : soft)); }
    case 'GET /settings': return reply(await settings());
    case 'GET /me': return reply({ admin: !!await session(req) });
    case 'POST /login': {
      const clear = await limit('login', ip, 8, 15), version = await checkPassword(String((await readJson(req)).password || ''));
      if (!version) throw new Stop(401, 'That password isn’t right.');
      const t = crypto.randomBytes(32).toString('base64url');
      await Promise.all([clear(), store.set(`sessions/${sha(t)}`, { version, expires: Date.now() + SESSION_DAYS * 864e5 })]);
      return reply({ admin: true }, 200, cookie(t, SESSION_DAYS * 86400));
    }
    case 'POST /logout': { const s = await session(req); if (s) await store.del(s.key); return reply({}, 200, cookie('', 0)); }
    case 'POST /password': {
      await admin(); await limit('password', ip, 8, 15);
      const { current = '', next = '' } = await readJson(req);
      if (!await checkPassword(String(current))) throw new Stop(400, 'Your current password isn’t right.');
      if (String(next).length < 10) throw new Stop(400, 'Use at least 10 characters for the new password.');
      const { version } = await update('admin', { version: 1 }, a => ({ ...hash(String(next)), version: a.version + 1 }));
      await store.set(me.key, { version, expires: me.expires });
      return reply({});
    }
    case 'PUT /homes/:id': {
      await admin();
      const { home, error } = cleanHome({ ...await readJson(req), id });
      if (error) throw new Stop(400, error);
      await update('homes', seed, list => {
        const i = list.findIndex(h => h.id === home.id);
        if (i >= 0 && url.searchParams.get('new')) throw new Stop(409, 'There is already a listing at this address.');
        i < 0 ? list.push(home) : list[i] = home; return list;
      });
      return reply(home);
    }
    case 'DELETE /homes/:id': {
      await admin();
      let gone; const rest = JSON.stringify(await update('homes', seed, list => { gone = list.find(h => h.id === id); return list.filter(h => h.id !== id); }));
      // Remove uploaded files that no other listing uses.
      const files = (gone?.photos || []).flatMap(p => [p.src, p.sm]).filter(f => f.startsWith('uploads/') && !rest.includes(f));
      await Promise.all(files.map(f => store.delPhoto(f.slice(8))));
      return reply({});
    }
    case 'POST /photos': {
      await admin();
      const b = await readBody(req, MAX_PHOTO);
      if (b.length < 100 || b[0] !== 0xff || b[1] !== 0xd8) throw new Stop(400, 'That file isn’t a JPEG image.');
      const name = crypto.randomUUID() + '.jpg';
      await store.setPhoto(name, b);
      return reply({ url: 'uploads/' + name });
    }
    case 'PUT /settings': await admin(); await write('settings', cleanSettings(await readJson(req))); return reply(await settings());
    case 'POST /enquiries': {
      await limit('enquiry', ip, 6, 60);
      const b = await readJson(req);
      if (b.website) return reply({}); // honeypot
      const e = { name: clip(b.name, 120), email: clip(b.email, 200), phone: clip(b.phone, 60), message: clip(b.message, 4000), home: clip(b.home, 120), day: clip(b.day, 10), time: clip(b.time, 20) };
      if (!e.name || !/^\S+@\S+\.\S+$/.test(e.email)) throw new Stop(400, 'Please give your name and a working email address.');
      const key = crypto.randomUUID();
      await update('enquiries', [], l => [...l, { ...e, id: key, created: new Date().toISOString(), handled: false }]);
      return reply({});
    }
    case 'GET /enquiries': {
      await admin();
      return reply((await read('enquiries', [])).sort((a, b) => b.created < a.created ? -1 : 1));
    }
    case 'PATCH /enquiries/:id': {
      await admin();
      const handled = !!(await readJson(req)).handled;
      await update('enquiries', [], l => { if (!l.some(e => e.id === id)) throw new Stop(404, 'Not found'); return l.map(e => e.id === id ? { ...e, handled } : e); });
      return reply({});
    }
    case 'DELETE /enquiries/:id': await admin(); await update('enquiries', [], l => l.filter(e => e.id !== id)); return reply({});

    // Purchases and payment details. Visitors get houseView() of a house and one buyer's own page.
    case 'GET /house/:id': {
      const s = !!await session(req), get = s ? read : soft, h = (await homes(s, get)).find(x => x.id === id);
      if (!h) throw new Stop(404, 'That house isn’t listed.');
      const [a, p, conf] = await Promise.all([get('accounts', sampleAccounts), get('purchases', samplePurchases), settings(get)]);
      return reply(houseView(h, a, p, conf, s));
    }
    case 'POST /purchases': {
      await limit('purchase', ip, 6, 60);
      const b = await readJson(req);
      if (b.website) return reply({}); // honeypot
      const { purchase, error } = requestPurchase(b, (await homes(true)).find(h => h.id === b.home), await settings(), await read('accounts', sampleAccounts));
      if (error) throw new Stop(400, error);
      await update('purchases', samplePurchases, l => [...l, purchase]);
      return reply({ token: purchase.token, ref: payRef(purchase.id) });
    }
    case 'GET /purchase/:id': {
      const p = (await read('purchases', samplePurchases)).find(x => x.token === id);
      if (!p) throw new Stop(404, 'There is no purchase at this link.');
      return reply(buyerView(p, await read('accounts', sampleAccounts), await homes(true)));
    }
    case 'POST /purchase/:id/notice': {
      await limit('notice', ip, 10, 60);
      const b = await readJson(req), token = url.pathname.split('/')[3]; let saved;
      await update('purchases', samplePurchases, l => {
        const i = l.findIndex(x => x.token === token);
        if (i < 0) throw new Stop(404, 'There is no purchase at this link.');
        const { purchase, error } = addNotice(l[i], b);
        if (error) throw new Stop(400, error);
        l[i] = saved = purchase; return l;
      });
      return reply(buyerView(saved, await read('accounts', sampleAccounts), await homes(true)));
    }
    case 'GET /purchases': await admin(); return reply(await read('purchases', samplePurchases));
    case 'PUT /purchases/:id': {
      await admin();
      const b = await readJson(req); let saved;
      await update('purchases', samplePurchases, l => {
        const i = l.findIndex(p => p.id === id), { purchase, error } = cleanPurchase({ ...b, id }, l[i]);
        if (error) throw new Stop(400, error);
        saved = purchase; i < 0 ? l.push(purchase) : l[i] = purchase; return l;
      });
      return reply(saved);
    }
    case 'DELETE /purchases/:id': await admin(); await update('purchases', samplePurchases, l => l.filter(p => p.id !== id)); return reply({});
    case 'GET /accounts': await admin(); return reply(await read('accounts', sampleAccounts));
    case 'PUT /accounts': { await admin(); const l = cleanAccounts(await readJson(req)); await write('accounts', l); return reply(l); }
  }
  throw new Stop(404, 'Not found');
}

/* ---------- pages ---------- */
async function page(req, url) {
  if (!['GET', 'HEAD'].includes(req.method)) throw new Stop(404, 'Not found');
  const origin = process.env.SITE_URL?.replace(/\/$/, '') || url.origin, path = url.pathname.replace(/(.)\/$/, '$1');
  const missing = () => new Response('Not found', { status: 404 });
  if (path.startsWith('/uploads/')) {
    const name = path.slice(9), file = /^[\w-]+\.jpg$/.test(name) && await store.getPhoto(name);
    return file ? new Response(file, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable' } }) : missing();
  }
  if (/\.\w+$/.test(path) && !['/robots.txt', '/sitemap.xml'].includes(path)) return missing();
  if (path === '/robots.txt') return new Response(`User-agent: *\nDisallow: /admin\nDisallow: /api\nSitemap: ${origin}/sitemap.xml\n`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  // The admin starts from the newest data, so an old value is never shown in a form and saved again.
  const isAdm = /^\/admin(\/|$)/.test(path), get = isAdm ? read : soft, [list, s] = await Promise.all([homes(false, get), settings(get)]);
  if (path === '/sitemap.xml') {
    const urls = ['/', '/homes', '/buying', '/paying', '/sold', '/contact', ...list.filter(h => !isSample(h)).map(h => '/homes/' + h.id)];
    return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(u => `<url><loc>${esc(origin + u)}</loc></url>`).join('')}</urlset>`, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
  }
  const pages = { '/': '', '/homes': 'Homes for sale', '/sold': 'Sold', '/buying': 'How to buy', '/paying': 'How to pay', '/saved': 'Saved homes', '/contact': 'Contact' };
  const home = list.find(h => path === '/homes/' + h.id || path === '/buy/' + h.id), mine = /^\/purchase\/[\w-]+$/.test(path);
  const found = home || isAdm || mine || Object.hasOwn(pages, path), hide = isAdm || mine || !found || path.startsWith('/buy/') || (home && isSample(home));
  const title = home ? `${home.number} ${home.street}, ${home.city || home.area}` : isAdm ? 'Admin' : mine ? 'Your purchase' : found ? pages[path] : 'Page not found';
  const desc = home ? `${home.headline || autoTitle(home)}. ${home.beds} bedrooms, ${home.baths} bathrooms.` : s.intro;
  const image = `${origin}/${(home || list.find(h => h.id === s.hero) || list[0])?.photos[0]?.src || 'brand/mark.svg'}`;
  const full = title ? `${title} | ${s.name}` : `${s.name}, houses for sale`;
  const head = `<base href="/"><title>${esc(full)}</title>
<meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(origin + path)}">
<meta property="og:title" content="${esc(full)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${esc(image)}">${hide ? '<meta name="robots" content="noindex">' : ''}`;
  const boot = JSON.stringify({ homes: list, settings: s }).replace(/</g, '\\u003c');
  return new Response(template.replace(/<!--head-->[\s\S]*?<!--\/head-->/, () => head).replace('<!--boot-->', () => `<script type="application/json" id="boot">${boot}</script>`),
    { status: found ? 200 : 404, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', ...(found && !isAdm && !mine ? { 'Vercel-CDN-Cache-Control': 's-maxage=60, stale-while-revalidate=300' } : {}) } });
}

return async (req, ip) => {
  const url = new URL(req.url);
  let res;
  try {
    const o = req.headers.get('origin');
    if (!['GET', 'HEAD'].includes(req.method) && o) { let host; try { host = new URL(o).host; } catch {} if (host !== url.host) throw new Stop(403, 'Request blocked: wrong origin.'); }
    res = await (url.pathname.startsWith('/api/') ? api(req, url, ip || '') : page(req, url));
  } catch (e) {
    if (!(e instanceof Stop)) console.error(e);
    res = reply({ error: e instanceof Stop ? e.message : 'Something went wrong on the server.' }, e instanceof Stop ? e.status : 500);
  }
  for (const [k, v] of Object.entries(HEADERS)) res.headers.set(k, v);
  // Only the real domain should appear in search results.
  if (url.host.endsWith('.vercel.app')) res.headers.set('X-Robots-Tag', 'noindex');
  return res;
};
}
