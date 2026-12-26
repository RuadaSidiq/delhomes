// Copies the public files to dist for hosting, leaving out the page template and the
// seed file (it has a draft). The function in api/ reads those two itself.
import fs from 'node:fs';
import path from 'node:path';
const root = path.join(import.meta.dirname, '..'), pub = path.join(root, 'public'), dist = path.join(root, 'dist');
fs.rmSync(dist, { recursive: true, force: true });
fs.cpSync(pub, dist, { recursive: true, filter: f => ![path.join(pub, 'index.html'), path.join(pub, 'data')].includes(f) });
