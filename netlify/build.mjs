// Netlify build: copies the public files to dist, leaving out the page template
// and the seed file (it has a draft), and hands those two to the function.
import fs from 'node:fs';
import path from 'node:path';
const root = path.join(import.meta.dirname, '..'), pub = path.join(root, 'public'), dist = path.join(root, 'dist');
fs.rmSync(dist, { recursive: true, force: true });
fs.cpSync(pub, dist, { recursive: true, filter: f => ![path.join(pub, 'index.html'), path.join(pub, 'data')].includes(f) });
const template = fs.readFileSync(path.join(pub, 'index.html'), 'utf8'), seed = JSON.parse(fs.readFileSync(path.join(pub, 'data/homes.json'), 'utf8'));
fs.writeFileSync(path.join(import.meta.dirname, 'content.gen.mjs'), `export const template = ${JSON.stringify(template)};\nexport const seed = ${JSON.stringify(seed)};\n`);
