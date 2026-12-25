// Purchases and payment accounts, shared by server.js and the Netlify function.
// Visitors get houseView() of one house, and buyerView() of one purchase by its secret link.
import crypto from 'node:crypto';
import { isSample } from './validate.js';
import { isStarting, payRef, samplePurchases } from './samples.js';

export const STAGES = ['request', 'agreed', 'paying', 'paid', 'done', 'cancelled'];
const str = (v, n = 200) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, n);
const amount = v => { const n = Math.round(Number(v) * 100) / 100; return Number.isFinite(n) && n > 0 ? Math.min(n, 1e12) : 0; };
const date = v => /^\d{4}-\d\d-\d\d$/.test(v) ? v : '';
const list = v => Array.isArray(v) ? v : [];
const currency = v => /^[A-Z]{3}$/.test(v) ? v : 'USD';
const EMAIL = /^\S+@\S+\.\S+$/;
export const newToken = () => crypto.randomBytes(24).toString('base64url');

// What the owner saves. The link, the creation date and the sample mark can't be changed.
export function cleanPurchase(b, old) {
  const p = {
    id: str(b.id, 60), token: old?.token || newToken(), created: old?.created || new Date().toISOString(), sample: false,
    home: str(b.home, 120), title: str(b.title, 200), name: str(b.name, 120), email: str(b.email, 200), phone: str(b.phone, 60), address: str(b.address, 300), method: str(b.method, 60),
    price: amount(b.price), currency: currency(b.currency), stage: STAGES.includes(b.stage) ? b.stage : 'request',
    payments: list(b.payments).map(x => ({ date: date(x?.date), amount: amount(x?.amount), method: str(x?.method, 60), ref: str(x?.ref, 120), by: str(x?.by, 120) })).filter(x => x.amount).slice(0, 200),
    dueDate: date(b.dueDate), dueAmount: amount(b.dueAmount), account: str(b.account, 60), share: !!b.share, pub: !!b.pub, message: str(b.message, 2000), note: str(b.note, 4000), asked: old?.asked ?? '',
    // Buyers add these from their page. The owner can only clear them, so one that arrives while the owner is editing isn't lost.
    ref: payRef(str(b.id, 60)), notices: list(old?.notices).filter(n => !list(b.cleared).includes(n.id)),
  };
  if (!/^[\w-]{1,60}$/.test(p.id)) return { error: 'That purchase can’t be saved.' };
  // A starter entry becomes the owner's own once the buyer is changed.
  p.sample = samplePurchases.some(x => x.id === p.id && x.name === p.name && x.email === p.email);
  if (!p.name) return { error: 'Add the buyer’s name.' };
  if (!p.title) return { error: 'Choose the house.' };
  return { purchase: p };
}

export const TYPES = ['bank', 'cashapp', 'paypal', 'other'];
const WAY = { bank: 'Bank transfer', cashapp: 'Cash App', paypal: 'PayPal', other: 'Other' };
const wayName = a => a.type === 'other' ? a.label || WAY.other : WAY[a.type || 'bank'];

// Where the money for one purchase can go. Starting details only go with starting houses and real details
// only with real houses, so nobody pays real money for a house that isn't theirs to sell. The owner sees both.
export function payTo(accounts, cur, starting, admin = false, chosen = '') {
  const l = accounts.map(a => ({ ...a, type: a.type || 'bank' })).filter(a => a.number && (admin || a.sample === starting));
  const banks = l.filter(a => a.type === 'bank'), pick = [cur, 'USD'].find(c => banks.some(a => a.currency === c));
  return l.filter(a => a.id === chosen || (a.type === 'bank' ? (pick ? a.currency === pick : !starting) : a.type === 'cashapp' ? cur === 'USD' : true))
    .map(({ id, type, label, currency, holder, bank, bankAddress = '', number, code, swift, note, sample }) => ({ id, type, way: wayName({ type, label }), label, currency, holder, bank, bankAddress, number, code, swift, note, ...(sample !== starting ? { hidden: sample ? 'details' : 'house' } : {}) }));
}
export const depositOf = (price, settings) => Math.round(price * (Number(settings.deposit) || 10)) / 100;

// What a house page may show about paying for it and about who bought it.
export function houseView(h, accounts, purchases, settings, admin) {
  const starting = isSample(h), cur = h.currency || settings.currency;
  return {
    pay: h.status === 'sale' ? payTo(accounts, cur, starting, admin) : [], deposit: depositOf(h.price, settings), percent: Number(settings.deposit) || 10,
    buyers: purchases.filter(p => p.home === h.id && /^(paying|paid|done)$/.test(p.stage) && (admin || (p.pub && !p.sample))).map(p => ({ name: p.name, price: p.price, currency: p.currency, stage: p.stage, paid: Math.round(p.payments.reduce((t, x) => t + x.amount, 0) * 100) / 100, ...(p.sample || !p.pub ? { hidden: p.sample ? 'starting' : 'private' } : {}) })),
  };
}

// What a visitor sends with the Purchase button. The price is always the one on the listing.
export function requestPurchase(b, home, settings, accounts) {
  if (!home || home.status !== 'sale') return { error: 'This house can’t be purchased at the moment.' };
  if (isSample(home)) return { error: 'This house isn’t open for purchase requests yet. Please call or send a message.' };
  const name = str(b.name, 120), email = str(b.email, 200), cur = home.currency || settings.currency;
  if (!name || !EMAIL.test(email)) return { error: 'Please give your name and a working email address.' };
  const ways = payTo(accounts, cur, false), way = ways.find(a => a.id === b.account);
  if (ways.length && !way) return { error: 'Please choose how you want to pay.' };
  const { purchase, error } = cleanPurchase({ id: crypto.randomUUID(), home: home.id, title: homeTitle(home), name, email, phone: b.phone, address: b.address, method: way?.way || 'Not sure yet', price: home.price, currency: cur, stage: 'request',
    account: way?.id || '', share: true, pub: !b.private, dueAmount: b.pay === 'full' ? home.price : depositOf(home.price, settings) });
  return error ? { error } : { purchase: { ...purchase, asked: str(b.message, 2000) } };
}
// "I have sent this payment", from the buyer's own page.
export function addNotice(p, b) {
  if (p.stage === 'cancelled') return { error: 'This purchase was cancelled. Please don’t send any money.' };
  const n = { id: crypto.randomUUID(), date: date(b.date), amount: amount(b.amount), from: str(b.from, 120), bankRef: str(b.bankRef, 120), method: str(b.method, 60), created: new Date().toISOString() };
  if (!n.amount || !n.date) return { error: 'Please enter the amount and the date.' };
  if (list(p.notices).length >= 10) return { error: 'We are still checking your earlier payments. Please call us about this one.' };
  return { purchase: { ...p, notices: [...list(p.notices), n] } };
}
export const homeTitle = h => [`${h.number} ${h.street}`.trim(), h.city || h.area, h.country].filter(Boolean).join(', ');

export function cleanAccounts(b) {
  return list(b).slice(0, 20).map(x => ({ ...x, type: TYPES.includes(x?.type) ? x.type : 'bank' })).map(a => ({
    id: /^[\w-]{1,60}$/.test(a?.id) ? a.id : crypto.randomUUID(), type: a.type, label: str(a?.label, 80), currency: currency(a?.currency), holder: str(a?.holder, 120), bank: str(a?.bank, 120), bankAddress: str(a?.bankAddress, 200),
    number: str(a?.number, 80), code: str(a?.code, 80), swift: str(a?.swift, 40), note: str(a?.note, 600), sample: isStarting(a.type, str(a?.number, 80)),
  })).filter(a => a.label || a.number);
}

export function buyerView(p, accounts, homes) {
  const pay = p.share && p.stage !== 'cancelled' ? payTo(accounts, p.currency, p.sample, false, p.account) : [], h = homes.find(x => x.id === p.home && x.status !== 'draft');
  const { title, name, price, currency, stage, dueDate, dueAmount, message, created } = p;
  return { title, name, price, currency, stage, dueDate, dueAmount, message, created, ref: payRef(p.id), notices: list(p.notices).map(({ id, date, amount }) => ({ id, date, amount })), home: h?.id || '', payments: p.payments.map(({ date, amount, method, ref }) => ({ date, amount, method, ref })),
    pay, chosen: p.account };
}
