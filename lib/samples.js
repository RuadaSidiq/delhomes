// The purchases and bank accounts a new site starts with, so the owner can see what goes where.
// An entry counts as the owner's own as soon as the name or details change.
import crypto from 'node:crypto';

// Each purchase has its own payment reference, worked out from its id.
export const payRef = id => 'DH-' + crypto.createHash('sha256').update(id).digest('hex').slice(0, 6).toUpperCase();

// The account numbers are all zeros on purpose, so no money can reach a stranger.
// Buyers of the owner's own houses can't see an entry until its number is changed.
export const isStarting = (type, number) => type === 'bank' ? !/[1-9]/.test(number) : ['', '$delhomespaymentsoffice', 'payments@delhomes.site'].includes(number.toLowerCase());
export const sampleAccounts = [
  { id: 'usd-account', type: 'bank', label: 'US dollar account', currency: 'USD', holder: 'Delhomes LLC', bank: 'Main City Bank', bankAddress: '100 Main Street, New York, NY 10001', number: '0000 0000 0000', code: '000000000', swift: 'XXXXUS00', note: 'Send US dollars only. For a wire from abroad, choose to pay all the fees.', sample: true },
  { id: 'gbp-account', type: 'bank', label: 'UK pound account', currency: 'GBP', holder: 'Delhomes Ltd', bank: 'Main City Bank UK', bankAddress: '10 High Street, London EC1A 1AA', number: '00000000', code: '00-00-00', swift: 'XXXXGB00', note: 'Send pounds only. For a payment from abroad, choose to pay all the fees.', sample: true },
  { id: 'eur-account', type: 'bank', label: 'Euro account', currency: 'EUR', holder: 'Delhomes GmbH', bank: 'Main City Bank Europe', bankAddress: 'Hauptstraße 1, 10115 Berlin', number: 'DE00 0000 0000 0000 0000 00', code: '', swift: 'XXXXDE00', note: 'Send euros only. A SEPA transfer is usually the cheapest way.', sample: true },
  { id: 'aud-account', type: 'bank', label: 'Australian dollar account', currency: 'AUD', holder: 'Delhomes Pty Ltd', bank: 'Main City Bank Australia', bankAddress: '1 George Street, Sydney NSW 2000', number: '000000000', code: '000-000', swift: 'XXXXAU00', note: 'Send Australian dollars only.', sample: true },
  // Longer than Cash App allows, so it can't be anyone's real $Cashtag. The PayPal address is on the site's own domain.
  { id: 'cash-app', type: 'cashapp', label: 'Cash App', currency: 'USD', holder: 'Delhomes LLC', bank: '', bankAddress: '', number: '$DelhomesPaymentsOffice', code: '', swift: '', note: 'Send US dollars only. Put your payment reference in the note.', sample: true },
  { id: 'paypal', type: 'paypal', label: 'PayPal', currency: 'USD', holder: 'Delhomes LLC', bank: '', bankAddress: '', number: 'payments@delhomes.site', code: '', swift: '', note: 'Put your payment reference in the note.', sample: true },
];
const p = (n, o) => ({ id: `starter-${n}`, ref: payRef(`starter-${n}`), notices: [], token: crypto.randomBytes(24).toString('base64url'), sample: true, pub: true, phone: '', address: '', method: 'Bank transfer', payments: [], dueDate: '', dueAmount: 0, account: 'usd-account', share: false, message: '', note: '', asked: '', ...o });
export const samplePurchases = [
  p(1, { created: '2026-12-02T10:00:00.000Z', home: '21-emerald-lake-road', title: '21 Emerald Lake Road, Whitefish, United States', name: 'James Carter', email: 'james.carter@example.com', phone: '+1 406 555 0142', address: '48 Birch Avenue, Missoula, Montana', price: 895000, currency: 'USD', stage: 'paying', share: true,
    payments: [{ date: '2026-12-05', amount: 89500, method: 'Bank transfer', ref: 'Deposit', by: '' }, { date: '2026-12-19', amount: 268500, method: 'Bank transfer', ref: 'Second payment', by: 'Laura Carter' }], dueDate: '2027-01-20', dueAmount: 268500, message: 'Thank you, James. Your second payment has arrived. The third is due on January 20.', note: 'Paying in four stages, agreed by phone. His wife Laura sent the second payment.' }),
  p(2, { created: '2026-11-10T10:00:00.000Z', home: '150-harbourmasters-row', title: '150 Harbourmasters Row, Whitby, United Kingdom', name: 'Emily Thompson', email: 'emily.thompson@example.com', phone: '+44 1632 960 118', address: '9 Station Road, Leeds', price: 675000, currency: 'GBP', stage: 'paid', account: 'gbp-account',
    payments: [{ date: '2026-11-12', amount: 67500, method: 'Bank transfer', ref: 'Deposit', by: '' }, { date: '2026-12-01', amount: 607500, method: 'Solicitor', ref: 'Balance', by: 'Harding Solicitors' }], message: 'Everything is paid. We will call you about the keys.', note: 'Keys to be handed over at the house.' }),
  p(3, { created: '2026-12-15T10:00:00.000Z', home: '52-fairholt-lane', title: '52 Fairholt Lane, Chicago, United States', name: 'Michael Brooks', email: 'michael.brooks@example.com', phone: '+1 312 555 0167', address: '310 Oak Street, Evanston, Illinois', price: 1060000, currency: 'USD', stage: 'agreed', dueDate: '2027-01-08', dueAmount: 106000, share: true, notices: [{ id: 'notice-1', date: '2026-12-24', amount: 106000, from: 'Michael Brooks', bankRef: 'Wire 24 Dec', created: '2026-12-24T15:30:00.000Z' }], message: 'Your lawyer has approved the contract. The 10% deposit is the first payment.', note: 'Lawyer is happy with the contract. Check the bank for the deposit.' }),
  p(4, { created: '2026-12-22T10:00:00.000Z', home: '27-porter-avenue', title: '27 Porter Avenue, Portland, United States', name: 'Sarah Bennett', email: 'sarah.bennett@example.com', phone: '+1 503 555 0121', address: 'Salem, Oregon', price: 700000, currency: 'USD', stage: 'request', method: 'Mortgage', asked: 'My mortgage is approved and I can move in March. Would you accept $700,000?' }),
];
