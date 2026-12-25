// Packs the design files (not the photos) into one module for the Worker.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const pub = path.join(import.meta.dirname, '../public'), out = {};
const types = { '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
for (const dir of ['css', 'js', 'brand', 'fonts']) for (const f of fs.readdirSync(path.join(pub, dir))) {
  const type = types[path.extname(f)]; if (!type) continue;
  const b = fs.readFileSync(path.join(pub, dir, f));
  out[`/${dir}/${f}`] = { type, etag: `"${crypto.createHash('sha256').update(b).digest('hex').slice(0, 16)}"`, body: b.toString('base64') };
}
fs.writeFileSync(path.join(import.meta.dirname, 'static.gen.js'), `export default ${JSON.stringify(out)};\n`);
