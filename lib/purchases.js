// Purchases and payment accounts, shared by server.js and the Netlify function.
// Both are private: visitors only ever get buyerView() of one purchase, by its secret link.
import crypto from 'node:crypto';
import { isSample } from './validate.js';
import { payRef, samplePurchases } from './samples.js';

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
    dueDate: date(b.dueDate), dueAmount: amount(b.dueAmount), account: str(b.account, 60), share: !!b.share, message: str(b.message, 2000), note: str(b.note, 4000), asked: old?.asked ?? '',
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

// What a visitor sends with the Purchase button.
export function requestPurchase(b, home, fallbackCurrency) {
  if (!home || home.status !== 'sale') return { error: 'This house can’t be purchased at the moment.' };
  if (isSample(home)) return { error: 'This house isn’t open for purchase requests yet. Please call or send a message.' };
  const name = str(b.name, 120), email = str(b.email, 200);
  if (!name || !EMAIL.test(email)) return { error: 'Please give your name and a working email address.' };
  const { purchase, error } = cleanPurchase({ id: crypto.randomUUID(), home: home.id, title: homeTitle(home), name, email, phone: b.phone, address: b.address, method: b.method, price: amount(b.price) || home.price, currency: home.currency || fallbackCurrency, stage: 'request' });
  return error ? { error } : { purchase: { ...purchase, asked: str(b.message, 2000) } };
}
// "I have sent this payment", from the buyer's own page.
export function addNotice(p, b) {
  if (p.stage === 'cancelled') return { error: 'This purchase was cancelled. Please don’t send any money.' };
  const n = { id: crypto.randomUUID(), date: date(b.date), amount: amount(b.amount), from: str(b.from, 120), bankRef: str(b.bankRef, 120), created: new Date().toISOString() };
  if (!n.amount || !n.date) return { error: 'Please enter the amount and the date.' };
  if (list(p.notices).length >= 10) return { error: 'We are still checking your earlier payments. Please call us about this one.' };
  return { purchase: { ...p, notices: [...list(p.notices), n] } };
}
export const homeTitle = h => [`${h.number} ${h.street}`.trim(), h.city || h.area, h.country].filter(Boolean).join(', ');

export function cleanAccounts(b) {
  return list(b).slice(0, 20).map(a => ({
    id: /^[\w-]{1,60}$/.test(a?.id) ? a.id : crypto.randomUUID(), label: str(a?.label, 80), currency: currency(a?.currency), holder: str(a?.holder, 120), bank: str(a?.bank, 120), bankAddress: str(a?.bankAddress, 200),
    number: str(a?.number, 80), code: str(a?.code, 80), swift: str(a?.swift, 40), note: str(a?.note, 600), sample: !/[1-9]/.test(str(a?.number, 80)),
  })).filter(a => a.label || a.number);
}

export function buyerView(p, accounts, homes) {
  const a = p.share && p.stage !== 'cancelled' && accounts.find(x => x.id === p.account), h = homes.find(x => x.id === p.home && x.status !== 'draft');
  const { title, name, price, currency, stage, dueDate, dueAmount, message, created } = p;
  return { title, name, price, currency, stage, dueDate, dueAmount, message, created, ref: payRef(p.id), notices: list(p.notices).map(({ id, date, amount }) => ({ id, date, amount })), home: h?.id || '', payments: p.payments.map(({ date, amount, method, ref }) => ({ date, amount, method, ref })),
    // An account that still has its starting text is never shown to a real buyer.
    account: a && (!a.sample || p.sample) ? { label: a.label, currency: a.currency, holder: a.holder, bank: a.bank, bankAddress: a.bankAddress || '', number: a.number, code: a.code, swift: a.swift, note: a.note } : null };
}
