export const STATUSES = ['sale', 'offer', 'sold', 'draft'];
export const defaults = {
  name: 'Delhomes', phone: '(555) 014-0172', email: 'hello@delhomes.site', address: '18 Chandler Street, Old Town', hours: 'Monday to Saturday, 9 to 6',
  currency: 'USD', areaUnit: 'sq ft', intro: 'Houses for sale across the US, UK, Australia, Germany and beyond.',
  steps: `Choose a house. Look through the photos and ask for a viewing, in person or by video call.
Send a purchase request. Press Purchase on the house page. It costs nothing and commits you to nothing.
Agree the price. We confirm the price, the dates and the payment plan with you, and the contract is checked by your own lawyer.
Pay in stages. You get a private page that shows what you have paid, what is left and when the next payment is due.
Get the keys. When the last payment clears and the ownership papers are signed, the house is yours.`,
  paySteps: `Open your payment page. After we agree the price, we send you a private link. It shows the amount, the due date, the bank account and your payment reference.
Call to check the account. Ring us on the number on this website and read the account number back to us before you send anything.
Send the payment. Use your bank’s app, website or branch. Copy the details exactly and put your payment reference on the transfer.
Tell us it is sent. Press “I have sent this payment” on your page and enter the date and the amount.
We confirm it. When the money arrives, the payment shows on your page and the amount left goes down.`,
  payMethods: `Bank transfer in the same country. Usually arrives the same day or the next working day. Some banks limit how much you can send at once, so ask about your limit a few days before.
International transfer. Usually takes one to five working days. Give your bank the SWIFT or BIC code and the bank’s address, and choose to pay all the fees so that the full amount arrives.
Mortgage or home loan. You pay the deposit and your lender sends the rest directly. Tell us the lender’s name and we will work with them.
Lawyer, escrow or notary. If someone is handling the contract for you, they can hold the money and send it when both sides have signed.`,
  payStages: `Deposit. Often 10% of the price. Due when the contract is signed.
Stage payments. The amounts and dates we agree with you. Each one is listed on your payment page.
Final payment. Everything that is left. Due before you receive the keys.`,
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
  const o = b.owner || {}, owner = { name: str(o.name, 120), role: str(o.role, 60), phone: str(o.phone, 60), email: str(o.email, 200), note: str(o.note, 1000) };
  if (owner.name) home.owner = owner;
  if (!home.street || !home.area) return { error: 'A listing needs a street and an area.' };
  if (home.status !== 'draft' && (!home.price || !home.photos.length)) return { error: 'Add a price and at least one photo before publishing, or keep it as a draft.' };
  return { home };
}
export function cleanSettings(b) {
  const out = {};
  for (const k of Object.keys(defaults)) if (k in b) out[k] = str(b[k], /^(steps|pay)/.test(k) ? 4000 : 300);
  if (!/^[A-Z]{3}$/.test(out.currency || '')) out.currency = defaults.currency;
  if (!out.name) out.name = defaults.name;
  return out;
}
