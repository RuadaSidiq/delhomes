// Vercel sends every request that isn't a file in dist/ here.
import fs from 'node:fs';
import { createSite } from '../lib/site.mjs';
import { blobStore } from '../lib/store-blob.mjs';
const file = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const site = createSite({ store: blobStore, template: file('../public/index.html'), seed: JSON.parse(file('../public/data/homes.json')) });
const run = req => site(req, req.headers.get('x-real-ip') || '');
export { run as GET, run as HEAD, run as POST, run as PUT, run as PATCH, run as DELETE };
