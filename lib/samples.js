// Example purchases and payment account, so a new site shows how the admin works.
// They belong to sample houses, are marked as samples, and go with "Remove samples".
export const sampleAccounts = [
  { id: 'example-usd', label: 'Example account, US dollars', currency: 'USD', holder: 'Your business name', bank: 'Your bank’s name', number: 'Your account number', code: 'Your routing number', swift: 'Your SWIFT code', note: 'Use your purchase reference with every payment.', sample: true },
  { id: 'example-gbp', label: 'Example account, pounds', currency: 'GBP', holder: 'Your business name', bank: 'Your bank’s name', number: 'Your account number', code: 'Your sort code', swift: '', note: 'Use your purchase reference with every payment.', sample: true },
];
const p = (n, o) => ({ id: `sample-${n}`, token: `sample-purchase-${n}`, sample: true, email: `buyer${n}@example.com`, phone: '', address: '', method: 'Bank transfer', payments: [], dueDate: '', dueAmount: 0, account: 'example-usd', share: false, message: '', note: '', asked: '', ...o });
export const samplePurchases = [
  p(1, { created: '2026-12-02T10:00:00.000Z', home: '21-emerald-lake-road', title: '21 Emerald Lake Road, Whitefish, United States', name: 'Placeholder buyer 1', price: 895000, currency: 'USD', stage: 'paying', share: true,
    payments: [{ date: '2026-12-05', amount: 89500, method: 'Bank transfer', ref: 'Deposit', by: '' }, { date: '2026-12-19', amount: 268500, method: 'Bank transfer', ref: 'Second payment', by: '' }], dueDate: '2027-01-20', dueAmount: 268500, message: 'Write a message to the buyer here. It shows on their private page.', note: 'Write notes to yourself here. The buyer never sees them.' }),
  p(2, { created: '2026-11-10T10:00:00.000Z', home: '150-harbourmasters-row', title: '150 Harbourmasters Row, Whitby, United Kingdom', name: 'Placeholder buyer 2', price: 675000, currency: 'GBP', stage: 'paid', account: 'example-gbp',
    payments: [{ date: '2026-11-12', amount: 67500, method: 'Bank transfer', ref: 'Deposit', by: '' }, { date: '2026-12-01', amount: 607500, method: 'Solicitor', ref: 'Balance', by: 'Placeholder solicitor' }] }),
  p(3, { created: '2026-12-15T10:00:00.000Z', home: '52-fairholt-lane', title: '52 Fairholt Lane, Chicago, United States', name: 'Placeholder buyer 3', price: 1060000, currency: 'USD', stage: 'agreed', dueDate: '2027-01-08', dueAmount: 106000 }),
  p(4, { created: '2026-12-22T10:00:00.000Z', home: '27-porter-avenue', title: '27 Porter Avenue, Portland, United States', name: 'Placeholder buyer 4', price: 700000, currency: 'USD', stage: 'request', method: 'Mortgage', asked: 'A buyer’s message appears here.' }),
];
