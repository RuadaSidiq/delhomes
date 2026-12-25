// The purchases and bank accounts a new site starts with, so the owner can see what goes where.
// An entry counts as the owner's own as soon as the name or details change.
import crypto from 'node:crypto';

export const sampleAccounts = [
  { id: 'usd-account', label: 'US dollar account', currency: 'USD', holder: 'Account holder name', bank: 'Bank name', number: 'Account number', code: 'Routing number', swift: 'SWIFT code', note: 'Write the house address as the payment reference.', sample: true },
  { id: 'gbp-account', label: 'UK pound account', currency: 'GBP', holder: 'Account holder name', bank: 'Bank name', number: 'Account number', code: 'Sort code', swift: 'SWIFT code', note: 'Write the house address as the payment reference.', sample: true },
];
const p = (n, o) => ({ id: `starter-${n}`, token: crypto.randomBytes(24).toString('base64url'), sample: true, phone: '', address: '', method: 'Bank transfer', payments: [], dueDate: '', dueAmount: 0, account: 'usd-account', share: false, message: '', note: '', asked: '', ...o });
export const samplePurchases = [
  p(1, { created: '2026-12-02T10:00:00.000Z', home: '21-emerald-lake-road', title: '21 Emerald Lake Road, Whitefish, United States', name: 'James Carter', email: 'james.carter@example.com', phone: '+1 406 555 0142', address: '48 Birch Avenue, Missoula, Montana', price: 895000, currency: 'USD', stage: 'paying', share: true,
    payments: [{ date: '2026-12-05', amount: 89500, method: 'Bank transfer', ref: 'Deposit', by: '' }, { date: '2026-12-19', amount: 268500, method: 'Bank transfer', ref: 'Second payment', by: 'Laura Carter' }], dueDate: '2027-01-20', dueAmount: 268500, message: 'Thank you, James. Your second payment has arrived. The third is due on January 20.', note: 'Paying in four stages, agreed by phone. His wife Laura sent the second payment.' }),
  p(2, { created: '2026-11-10T10:00:00.000Z', home: '150-harbourmasters-row', title: '150 Harbourmasters Row, Whitby, United Kingdom', name: 'Emily Thompson', email: 'emily.thompson@example.com', phone: '+44 1632 960 118', address: '9 Station Road, Leeds', price: 675000, currency: 'GBP', stage: 'paid', account: 'gbp-account',
    payments: [{ date: '2026-11-12', amount: 67500, method: 'Bank transfer', ref: 'Deposit', by: '' }, { date: '2026-12-01', amount: 607500, method: 'Solicitor', ref: 'Balance', by: 'Harding Solicitors' }], message: 'Everything is paid. We will call you about the keys.', note: 'Keys to be handed over at the house.' }),
  p(3, { created: '2026-12-15T10:00:00.000Z', home: '52-fairholt-lane', title: '52 Fairholt Lane, Chicago, United States', name: 'Michael Brooks', email: 'michael.brooks@example.com', phone: '+1 312 555 0167', address: '310 Oak Street, Evanston, Illinois', price: 1060000, currency: 'USD', stage: 'agreed', dueDate: '2027-01-08', dueAmount: 106000, note: 'Deposit of 10% due once his lawyer has read the contract.' }),
  p(4, { created: '2026-12-22T10:00:00.000Z', home: '27-porter-avenue', title: '27 Porter Avenue, Portland, United States', name: 'Sarah Bennett', email: 'sarah.bennett@example.com', phone: '+1 503 555 0121', address: 'Salem, Oregon', price: 700000, currency: 'USD', stage: 'request', method: 'Mortgage', asked: 'My mortgage is approved and I can move in March. Would you accept $700,000?' }),
];
