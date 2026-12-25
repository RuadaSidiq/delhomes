export const STATUSES = ['sale', 'offer', 'sold', 'draft'];
export const defaults = {
  name: 'Delhomes', phone: '(555) 014-0172', email: 'hello@delhomes.site', address: '18 Chandler Street, Old Town', hours: 'Monday to Saturday, 9 to 6',
  currency: 'USD', areaUnit: 'sq ft', intro: 'Houses for sale across the US, UK, Australia, Germany and beyond.',
  deposit: '10',
  steps: `Choose a house. Look through the photos and facts, and ask for a viewing if you want one, in person or by video call.
Press Purchase. Enter your details and choose bank transfer, Cash App or PayPal.
Pay the deposit. The payment details are on the same page, so you don’t need to message us first.
Follow your payments. Your private page shows what you have paid, what is left and where to send the next payment.
Get the keys. When the last payment clears and the ownership papers are signed, the house is yours.`,
  paySteps: `Press Purchase on the house page. Enter your name and email.
Choose how to pay. Pick bank transfer, Cash App or PayPal. The details to send the money to appear straight away.
Get your payment reference. Press the button to open your private page, and save the link.
Send the payment. Copy the details exactly and put your payment reference in the note or reference box.
Tell us it is sent. Press “I have sent this payment” on your private page.
We confirm it. When the money arrives, the payment shows on your page and the amount left goes down.`,
  payMethods: `Bank transfer. Best for large payments. Usually arrives the same day or the next working day in the same country, and in one to five working days from abroad.
Cash App. For payments in US dollars. Cash App limits how much you can send in a week, so use bank transfer for larger amounts.
PayPal. Works in most countries. PayPal may charge a fee and may hold a large payment for a short time.
Mortgage or home loan. You pay the deposit and your lender sends the rest directly. Tell us the lender’s name and we will work with them.
Lawyer, escrow or notary. If someone is handling the contract for you, they can hold the money and send it when both sides have signed.`,
  payStages: `Deposit. The first payment. The amount is shown when you press Purchase.
Stage payments. The rest can be paid in parts. Each one is listed on your private page.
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
  if (!home.street || !home.area) return { error: 'A listing needs a street and an area.' };
  if (home.status !== 'draft' && (!home.price || !home.photos.length)) return { error: 'Add a price and at least one photo before publishing, or keep it as a draft.' };
  return { home };
}
export function cleanSettings(b) {
  const out = {};
  for (const k of Object.keys(defaults)) if (k in b) out[k] = str(b[k], /^(steps|pay)/.test(k) ? 4000 : 300);
  if (!/^[A-Z]{3}$/.test(out.currency || '')) out.currency = defaults.currency;
  if (!out.name) out.name = defaults.name;
  if ('deposit' in out) out.deposit = String(Math.min(100, Math.max(1, Math.round(Number(out.deposit)) || 10)));
  return out;
}
