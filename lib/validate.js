export const STATUSES = ['sale', 'offer', 'sold', 'draft'];
export const defaults = {
  name: 'Delhomes', phone: '(555) 014-0172', email: 'hello@delhomes.site', address: '18 Chandler Street, Old Town', hours: 'Monday to Saturday, 9 to 6',
  currency: 'USD', areaUnit: 'sq ft', intro: 'Houses for sale in Harrow Bay, Old Town and the valleys behind them.',
  hero: '41-tamarack-lane', feature: '9-saltmarsh-road',
};
const str = (v, n = 200) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, n);
const num = (v, max) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.min(n, max) : 0; };
const photoUrl = v => /^(photos|uploads)\/[\w-]+\.jpg$/.test(v) ? v : null;

export function cleanHome(b) {
  const id = str(b.id, 120);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) return { error: 'The listing address is not usable as a link.' };
  const home = {
    id, number: str(b.number, 12), street: str(b.street, 100), area: str(b.area, 80), style: str(b.style, 60),
    status: STATUSES.includes(b.status) ? b.status : 'draft',
    price: Math.round(num(b.price, 1e12)), beds: Math.round(num(b.beds, 99)), baths: num(b.baths, 99), sqft: Math.round(num(b.sqft, 1e7)),
    lot: str(b.lot, 60), year: Math.round(num(b.year, 2100)), parking: str(b.parking, 80), heating: str(b.heating, 80), tax: Math.round(num(b.tax, 1e9)),
    listed: /^\d{4}-\d\d-\d\d$/.test(b.listed) ? b.listed : new Date().toISOString().slice(0, 10),
    headline: str(b.headline, 140), text: str(b.text, 6000),
    features: (Array.isArray(b.features) ? b.features : []).map(f => str(f, 120)).filter(Boolean).slice(0, 40),
    photos: (Array.isArray(b.photos) ? b.photos : []).map(p => ({ src: photoUrl(p?.src), sm: photoUrl(p?.sm), alt: str(p?.alt, 200) })).filter(p => p.src && p.sm).slice(0, 60),
  };
  if (!home.street || !home.area) return { error: 'A listing needs a street and an area.' };
  if (home.status !== 'draft' && (!home.price || !home.photos.length)) return { error: 'Add a price and at least one photo before publishing, or keep it as a draft.' };
  return { home };
}
export function cleanSettings(b) {
  const out = {};
  for (const k of Object.keys(defaults)) if (k in b) out[k] = str(b[k], 300);
  if (!/^[A-Z]{3}$/.test(out.currency || '')) out.currency = defaults.currency;
  if (!out.name) out.name = defaults.name;
  return out;
}
