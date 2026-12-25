// Run once after the first deploy: copies the sample photos into the live site.
//   ADMIN_PASSWORD='...' node cloudflare/upload-photos.mjs https://your-site
// Safe to run again.
import fs from 'node:fs';
import path from 'node:path';
const site = process.argv[2].replace(/\/$/, ''), pub = path.join(import.meta.dirname, '../public');
let cookie = '';
async function call(method, url, body, type = 'application/json') {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(site + '/api' + url, { method, headers: { cookie, ...(body ? { 'Content-Type': type } : {}) }, body });
      if (r.ok) { cookie ||= r.headers.get('set-cookie')?.split(';')[0] || ''; return await r.json(); }
      throw Object.assign(new Error(`${method} ${url}: ${r.status} ${await r.text()}`), { final: r.status < 500 });
    } catch (e) { if (e.final || i === 3) throw e; await new Promise(f => setTimeout(f, 500 * 2 ** i)); }
  }
}
await call('POST', '/login', JSON.stringify({ password: process.env.ADMIN_PASSWORD }));
const homes = await call('GET', '/homes');
const files = [...new Set(homes.flatMap(h => h.photos.flatMap(p => [p.src, p.sm])).filter(f => f.startsWith('photos/')))], queue = [...files];
await Promise.all(Array.from({ length: 6 }, async () => { for (let f; (f = queue.shift());) await call('PUT', '/' + f, fs.readFileSync(path.join(pub, f)), 'image/jpeg'); }));
await call('POST', '/logout');
console.log(`${files.length} sample photos uploaded.`);
