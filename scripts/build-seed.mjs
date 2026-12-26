// Downloads the photos and writes public/data/homes.json
import { H, alt as ALT } from './seed-source.mjs';
import { relocate, slug as placeSlug } from './places.mjs';
import { MORE, ROOMS } from './more-homes.mjs';
import { TEXT } from './texts.mjs';
import { autoFacts, autoPlace } from '../public/js/describe.js';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const alt = { ...ALT, ...ROOMS };
const dir = new URL('../', import.meta.url).pathname;
const idx = Object.fromEntries(fs.readFileSync(dir + 'scripts/photo-index.txt', 'utf8').trim().split('\n').map(l => { const [i, f] = l.split(' '); return [i, f.replace('.jpg', '')]; }));
const url = (k, w) => k[0] === 'p'
  ? `https://images.pexels.com/photos/${k.slice(1)}/pexels-photo-${k.slice(1)}.jpeg?auto=compress&cs=tinysrgb&w=${w}`
  : `https://images.unsplash.com/photo-${k.slice(1)}?q=70&fm=jpg&w=${w}`;
const slug = s => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-');
fs.mkdirSync(dir + 'public/photos', { recursive: true });
const need = new Set();
const homes = H.map(([no, street, area, style, status, price, beds, baths, sqft, lot, year, parking, heating, tax, listed, ph, headline, text, features]) => {
  const address = `${no} ${street}`;
  return { id: slug(address), number: String(no), street, area, style, status, price, beds, baths, sqft, lot, year, parking, heating, tax, listed, headline, text, features,
    photos: ph.map((p, i) => { need.add(p); return { src: `photos/${p}.jpg`, sm: `photos/${p}-s.jpg`, alt: i ? alt[p] || '' : `Front of ${address}` }; }) };
});
const more = MORE.map(([no, street, area, city, region, country, currency, unit, style, status, price, beds, baths, sqft, lot, year, parking, heating, tax, listed, ph, headline, text, features]) => ({
  id: placeSlug(`${no} ${street}`), number: String(no), street, area, style, status, price, beds, baths, sqft, lot, year, parking, heating, tax, listed, headline, text, features,
  photos: ph.map((p, i) => { need.add(p); return { src: `photos/${p}.jpg`, sm: `photos/${p}-s.jpg`, alt: i ? alt[p] || '' : `Front of ${no} ${street}` }; }), city, region, country, currency, unit }));
for (const p of need) for (const [w, s] of [[1600, ''], [760, '-s']]) {
  const out = `${dir}public/photos/${p}${s}.jpg`;
  if (!fs.existsSync(out)) execFileSync('curl', ['-sf', '--retry', '3', '-m', '60', '-o', out, url(idx[p], w)]);
}
// Every description ends with the size of the house and where it is.
const finish = h => ({ ...h, text: [TEXT[h.id] || h.text, autoFacts(h), autoPlace(h)].join('\n') });
fs.writeFileSync(dir + 'public/data/homes.json', '[\n' + [...homes.map(relocate), ...more].map(finish).map(h => JSON.stringify(h)).join(',\n') + '\n]\n');
console.log(homes.length + more.length, 'homes', need.size, 'photos', [...homes, ...more].flatMap(h => h.photos).filter(p => !p.alt).length, 'missing alt');
