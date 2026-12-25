export const STATUSES = ['sale', 'offer', 'sold', 'draft'];
export const defaults = {
  name: 'Delhomes', phone: '(555) 014-0172', email: 'hello@delhomes.site', address: '18 Chandler Street, Old Town', hours: 'Monday to Saturday, 9 to 6',
  currency: 'USD', areaUnit: 'sq ft', intro: 'Houses for sale across the US, UK, Australia, Germany and beyond.',
  steps: `Choose a house. Look through the photos and ask for a viewing, in person or by video call.
Send a purchase request. Press Purchase on the house page. It costs nothing and commits you to nothing.
Agree the price. We confirm the price, the dates and the payment plan with you, and the contract is checked by your own lawyer.
Pay in stages. You get a private page that shows what you have paid, what is left and when the next payment is due.
Get the keys. When the last payment clears and the ownership papers are signed, the house is yours.`,
  hero: '41-tamarack-lane', feature: '9-saltmarsh-road',
};
const str = (v, n = 200) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, n);
const num = (v, max) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.min(n, max) : 0; };
const photoUrl = v => /^(photos|uploads)\/[\w-]+\.jpg$/.test(v) ? v : null;

// The sample houses use the photos that came with the site. A house stops being
// a sample as soon as it has a photo of its own.
export const isSample = h => h.photos.length > 0 && h.photos.every(p => p.src.startsWith('photos/'));

export function cleanHome(b) {
  const id = str(b.id, 120);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) return { error: 'The listing address is not usable as a link.' };
  const home = {
    id, number: str(b.number, 12), street: str(b.street, 100), area: str(b.area, 80), city: str(b.city, 80), region: str(b.region, 80), country: str(b.country, 60), currency: /^[A-Z]{3}$/.test(b.currency) ? b.currency : '', unit: ['sq ft', 'm²'].includes(b.unit) ? b.unit : '', style: str(b.style, 60),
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
  for (const k of Object.keys(defaults)) if (k in b) out[k] = str(b[k], k === 'steps' ? 4000 : 300);
  if (!/^[A-Z]{3}$/.test(out.currency || '')) out.currency = defaults.currency;
  if (!out.name) out.name = defaults.name;
  return out;
}
