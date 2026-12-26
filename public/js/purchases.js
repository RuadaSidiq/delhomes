// Admin: purchases, payment accounts and the how-to guide.
import { state, store, saveHome } from './store.js';
import { $, $$, esc, money, day, localDate, href, STATUS, STAGE, CURRENCIES, sums, isSample, plate, toast, ask, plural } from './util.js';
import { go, setGuard } from './app.js';
import { account, bar, copy } from './buy.js';

const title = h => [`${h.number} ${h.street}`.trim(), h.city || h.area, h.country].filter(Boolean).join(', ');
const options = (l, sel) => l.map(([v, t]) => `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(t)}</option>`).join('');
const METHODS = ['Bank transfer', 'Cash App', 'PayPal', 'Mortgage', 'Part mortgage, part cash', 'In stages', 'Not sure yet'];

/* ---------- list ---------- */
let show = '';
export async function purchases(pane, fail) {
  pane.innerHTML = '<p class="loading">Loading purchases</p>'; let all;
  try { all = await store.purchases(); } catch (e) { return fail(e); }
  if (!pane.isConnected) return;
  const live = all.filter(p => p.stage !== 'cancelled'), curs = [...new Set(live.map(p => p.currency))];
  const n = k => all.filter(p => p.stage === k).length;
  pane.innerHTML = `<div class="head"><div><h1>Purchases</h1><p>Who is buying, what they have paid and what is left. Only you can see this page.</p></div><a class="btn" href="${href('admin-purchase:new')}">Add a purchase</a></div>
  ${curs.length ? `<div class="money">${curs.map(c => { const l = live.filter(p => p.currency === c), got = l.reduce((t, p) => t + sums(p).paid, 0), left = l.reduce((t, p) => t + sums(p).left, 0); return `<dl><div><dt>Received, ${c}</dt><dd>${money(got, c)}</dd></div><div><dt>Still to come</dt><dd>${money(left, c)}</dd></div></dl>`; }).join('')}</div>` : ''}
  <div class="filters"><div class="tabs" role="group" aria-label="Show">${[['', 'All', all.length], ...Object.entries(STAGE).map(([k, t]) => [k, t, n(k)]).filter(x => x[2])].map(([k, t, c]) => `<button type="button" data-s="${k}" aria-pressed="${show === k}">${t} <span>${c}</span></button>`).join('')}</div></div><div id="plist"></div>`;
  const draw = () => {
    const l = all.filter(p => !show || p.stage === show).sort((a, b) => !!b.notices?.length - !!a.notices?.length || (b.stage === 'request') - (a.stage === 'request') || (a.created < b.created ? 1 : -1));
    $('#plist').innerHTML = l.length ? `<ul class="plist">${l.map(p => { const { paid, left, pct } = sums(p), last = p.payments.map(x => x.date).sort().at(-1), late = p.dueDate && p.dueDate < localDate() && left > 0 && !/done|cancelled/.test(p.stage);
      return `<li><a href="${esc(href('admin-purchase:' + p.id))}"><div class="b"><b>${esc(p.name)}</b><i>${esc(p.title)}</i></div><span class="stage ${p.notices?.length ? 'request' : p.stage}">${p.notices?.length ? 'Check payment' : STAGE[p.stage]}</span>
        <div class="m">${bar(p)}<p><b>${money(paid, p.currency)}</b> paid of ${money(p.price, p.currency)}, ${pct}%</p></div><div class="l"><b>${money(left, p.currency)} left</b><i class="${late ? 'late' : ''}">${late ? 'Late, was due ' + day(p.dueDate, { day: 'numeric', month: 'short' }) : p.dueDate && left ? 'Next due ' + day(p.dueDate, { day: 'numeric', month: 'short' }) : last ? 'Last paid ' + day(last, { day: 'numeric', month: 'short' }) : 'Nothing paid yet'}</i></div></a></li>`; }).join('')}</ul>` : '<p class="none">No purchases here yet. Requests from the Purchase button arrive on this page, and you can add one yourself.</p>';
  };
  if (show && !n(show)) show = '';
  draw(); $$('.tabs button', pane).forEach(b => b.onclick = () => { show = b.dataset.s; $$('.tabs button', pane).forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); });
}

/* ---------- one purchase ---------- */
export async function purchase(pane, id, fail) {
  pane.innerHTML = '<p class="loading">Opening</p>'; let all, accounts;
  try { [all, accounts] = await Promise.all([store.purchases(), store.accounts()]); } catch (e) { return fail(e); }
  if (!pane.isConnected) return;
  const isNew = id === 'new', found = all.find(p => p.id === id);
  if (!isNew && !found) return void (pane.innerHTML = `<div class="head"><h1>That purchase no longer exists</h1><a class="btn" href="${href('admin-purchases')}">Back to purchases</a></div>`);
  const p = structuredClone(found || { id: crypto.randomUUID(), home: '', title: '', name: '', email: '', phone: '', address: '', method: 'Bank transfer', price: '', currency: state.settings.currency, stage: 'agreed', payments: [], dueDate: '', dueAmount: '', account: '', share: true, pub: true, message: '', note: '', asked: '' });
  const houses = [...state.homes].sort((a, b) => a.street.localeCompare(b.street)), listed = () => state.homes.find(h => h.id === p.home);
  const inp = (k, label, c = 'w6', o = '') => `<label class="${c}">${label}<input id="u-${k}" name="${k}" value="${esc(p[k] || '')}" ${o}></label>`;
  pane.innerHTML = `<form id="pf" class="ed" novalidate autocomplete="off"><div class="head"><div><a class="back" href="${href('admin-purchases')}">All purchases</a><h1>${isNew ? 'Add a purchase' : esc(p.name)}</h1></div></div>
  ${(p.notices || []).map(n => `<div class="notice told"><p><strong>${esc(n.from || p.name)} says ${money(n.amount, p.currency)} was sent on ${day(n.date)}${n.method ? ` by ${esc(n.method)}` : ''}.</strong>${n.bankRef ? ` Payment number: ${esc(n.bankRef)}.` : ''} Check that the money is there first. It should show reference ${esc(p.ref || '')}.</p><div><button type="button" class="btn" data-got="${esc(n.id)}">It has arrived</button><button type="button" class="btn quiet" data-no="${esc(n.id)}">Remove</button></div></div>`).join('')}
  ${p.asked ? `<p class="notice"><strong>Their message:</strong> ${esc(p.asked)}</p>` : ''}
  ${/^(paid|done)$/.test(p.stage) ? `<section class="closed"><h2>${p.stage === 'done' ? 'Purchase complete' : 'Paid in full'}</h2>${account(p)}</section>` : ''}
  <div class="cols"><div>
    <fieldset><legend>House and price</legend><label class="w12">House<select id="u-home" name="home"><option value="">Choose a house</option>${houses.map(h => `<option value="${esc(h.id)}"${h.id === p.home ? ' selected' : ''}>${esc(title(h))}</option>`).join('')}${p.home && !listed() ? `<option value="${esc(p.home)}" selected>${esc(p.title)} (listing deleted)</option>` : ''}</select></label>
      ${inp('price', 'Agreed price', 'w6', 'type="number" min="0" step="0.01" inputmode="decimal" placeholder="The full price you agreed"')}<label class="w6">Currency<select id="u-currency" name="currency">${options([...new Set([p.currency, ...CURRENCIES])].map(c => [c, c]), p.currency)}</select></label></fieldset>
    <fieldset><legend>Payments</legend><p class="hint">Add a line each time money arrives. Paid and left are worked out for you.${p.ref ? ` This buyer’s payment reference is <strong>${esc(p.ref)}</strong>.` : ''}</p><ul id="pay" class="pays"></ul><div class="addpay"><button type="button" class="btn quiet" id="addpay">Add a payment</button></div>
      <label class="w6">Next payment due<input id="u-dueDate" name="dueDate" type="date" value="${esc(p.dueDate)}"></label>${inp('dueAmount', 'Next amount', 'w6', 'type="number" min="0" step="0.01" inputmode="decimal"')}</fieldset>
    <fieldset><legend>Buyer</legend>${inp('name', 'Full name', 'w6', 'placeholder="Who is buying"')}${inp('email', 'Email', 'w6', 'type="email"')}${inp('phone', 'Phone', 'w6', 'type="tel"')}<label class="w6">Paying by<select id="u-method" name="method">${options([...new Set([p.method, ...METHODS])].filter(Boolean).map(c => [c, c]), p.method)}</select></label>${inp('address', 'Address', 'w12')}</fieldset>
    <fieldset><legend>Private notes</legend><label class="w12"><span class="vh">Private notes</span><textarea id="u-note" name="note" rows="4" placeholder="Solicitor’s name, what was agreed on the phone. The buyer never sees this.">${esc(p.note)}</textarea></label></fieldset>
  </div><aside><fieldset><legend>Status</legend><div class="w12" id="tot"></div><label class="w12">Purchase<select id="u-stage" name="stage">${options(Object.entries(STAGE), p.stage)}</select></label><p class="hint w12">Choose Completed once the keys are handed over.</p>
      <label class="w12" id="hs">Listing on the website<select id="u-hstatus">${options(Object.entries(STATUS), '')}</select></label><p class="err" role="alert"></p><button class="btn" type="submit">${isNew ? 'Save purchase' : 'Save changes'}</button></fieldset>
    <fieldset><legend>Buyer’s page</legend><label class="w12">Message to the buyer<textarea id="u-message" name="message" rows="3" placeholder="Shows at the top of their page">${esc(p.message)}</textarea></label>
      <label class="w12">Payment method chosen<select id="u-account" name="account"><option value="">Not chosen yet</option>${options(accounts.map(a => [a.id, a.type === 'bank' || !a.type ? `${a.label} (${a.currency})` : a.label]), p.account)}</select></label>
      <label class="w12 check"><input type="checkbox" id="u-share" name="share"${p.share ? ' checked' : ''}><span>Show the payment details to this buyer</span></label>
      <label class="w12 check"><input type="checkbox" id="u-pub" name="pub"${p.pub ? ' checked' : ''}><span>Show the buyer on the house page<small>Their name and the amount paid, once a payment has arrived. Buyers can ask you to keep this off.</small></span></label>
      ${accounts.some(a => a.id === p.account && a.sample) && !p.sample ? '<p class="hint w12">This buyer won’t see these details until you change them to yours under Details.</p>' : ''}
      ${isNew ? '<p class="hint w12">Save first to get the buyer’s private link.</p>' : `<div class="w12 stack"><button type="button" class="btn quiet" id="plink">Copy the buyer’s link</button><a class="see" href="${esc(href('purchase:' + p.token))}" target="_blank" rel="noopener">See what they see</a></div>`}</fieldset>
    ${isNew ? '' : '<button type="button" class="textbtn" id="pdel">Delete this purchase</button>'}</aside></div></form>`;
  const form = $('#pf'), ul = $('#pay'); let dirty = false;
  setGuard(async () => !dirty || ask('Leave without saving?', 'Your changes to this purchase will be lost.', 'Leave', 'Keep editing'));
  const warn = e => { if (!form.isConnected) return removeEventListener('beforeunload', warn); if (dirty) e.preventDefault(); }; addEventListener('beforeunload', warn);
  const read = () => { const f = Object.fromEntries(new FormData(form)); for (const k of ['home', 'currency', 'stage', 'dueDate', 'account', 'message', 'note', 'name', 'email', 'phone', 'address', 'method']) p[k] = (f[k] || '').trim(); p.price = +f.price || 0; p.dueAmount = +f.dueAmount || 0; p.share = !!f.share; p.pub = !!f.pub; p.payments = $$('li', ul).map(li => ({ ...Object.fromEntries($$('[data-k]', li).map(i => [i.dataset.k, i.value.trim()])) })).map(x => ({ ...x, amount: +x.amount || 0 })); const h = listed(); if (h) p.title = title(h); };
  const totals = () => { const { paid, left, pct } = sums(p), more = Math.round((paid - p.price) * 100) / 100; $('#tot').innerHTML = `${bar(p)}<dl class="spec"><div><dt>Paid</dt><dd>${money(paid, p.currency)}</dd></div><div><dt>Left</dt><dd>${money(left, p.currency)}</dd></div><div><dt>Progress</dt><dd>${pct}%</dd></div>${p.price && more > 0 ? `<div><dt>Overpaid</dt><dd>${money(more, p.currency)}</dd></div>` : ''}</dl>`; };
  const lines = () => { ul.innerHTML = p.payments.map((x, i) => `<li><label>Date<input id="y-d${i}" data-k="date" type="date" value="${esc(x.date)}"></label><label>Amount<input id="y-a${i}" data-k="amount" type="number" min="0" step="0.01" inputmode="decimal" value="${x.amount || ''}"></label><label>What for<input id="y-r${i}" data-k="ref" value="${esc(x.ref)}" placeholder="Deposit"></label><label>How<input id="y-m${i}" data-k="method" value="${esc(x.method)}" placeholder="Bank transfer"></label><label>Paid by, if not the buyer<input id="y-b${i}" data-k="by" value="${esc(x.by)}"></label><button type="button" class="textbtn" data-x="${i}">Remove</button></li>`).join(''); };
  const house = first => { const h = listed(); $('#hs').hidden = !h; if (h) { $('#u-hstatus').value = h.status; if (!first) { if (!+$('#u-price').value) $('#u-price').value = h.price; $('#u-currency').value = h.currency || state.settings.currency; } } };
  lines(); totals(); house(true);
  form.addEventListener('input', e => { dirty = true; read(); if (e.target.id === 'u-home') { house(); read(); } totals(); });
  $('#addpay').onclick = () => { read(); p.payments.push({ date: localDate(), amount: 0, method: 'Bank transfer', ref: p.payments.length ? '' : 'Deposit', by: '' }); dirty = true; lines(); $(`#y-a${p.payments.length - 1}`).focus(); };
  ul.addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (!b) return; read(); p.payments.splice(+b.dataset.x, 1); dirty = true; lines(); totals(); });
  // The listing follows the purchase: under offer once money is in, sold once it is all paid.
  const follow = () => { const s = $('#u-hstatus'), k = $('#u-stage').value; if (listed()) s.value = /paid|done/.test(k) ? 'sold' : k === 'paying' && s.value === 'sale' ? 'offer' : s.value; };
  $('#u-stage').addEventListener('change', follow);
  const told = id => p.notices.find(n => n.id === id), clearIt = id => { p.cleared = [...(p.cleared || []), id]; dirty = true; };
  $$('[data-got]', form).forEach(b => b.onclick = () => {
    const n = told(b.dataset.got); read(); clearIt(n.id); p.payments.push({ date: n.date, amount: n.amount, method: n.method || 'Bank transfer', ref: p.payments.length ? 'Payment' : 'Deposit', by: n.from && n.from !== p.name ? n.from : '' }); lines();
    if (+$('#u-dueAmount').value <= n.amount) { $('#u-dueAmount').value = ''; $('#u-dueDate').value = ''; }
    const left = Math.round((p.price - p.payments.reduce((t, x) => t + (+x.amount || 0), 0)) * 100) / 100;
    $('#u-stage').value = left <= 0 ? 'paid' : /request|agreed/.test($('#u-stage').value) ? 'paying' : $('#u-stage').value;
    follow(); form.requestSubmit();
  });
  $$('[data-no]', form).forEach(b => b.onclick = async () => { if (!await ask('Remove this message?', 'The payment won’t be recorded, and the buyer’s page will stop showing it as waiting.', 'Remove message')) return; read(); clearIt(b.dataset.no); form.requestSubmit(); });
  $('#plink')?.addEventListener('click', () => copy(new URL(href('purchase:' + p.token), location.href).href));
  $('#pdel')?.addEventListener('click', async () => { if (!await ask('Delete this purchase?', `The record for ${p.name} and its payments will be removed for good, and their link will stop working.`, 'Delete purchase')) return; try { await store.dropPurchase(p.id); dirty = false; toast('Purchase deleted'); go('admin-purchases'); } catch (x) { fail(x); } });
  form.addEventListener('submit', async e => {
    e.preventDefault(); read(); const err = $('.err', form), btn = $('button[type=submit]', form); err.textContent = '';
    if (!p.home) { err.textContent = 'Choose the house.'; return $('#u-home').focus(); }
    if (!p.name) { err.textContent = 'Add the buyer’s name.'; return $('#u-name').focus(); }
    btn.disabled = true;
    try {
      const saved = await store.putPurchase(p), h = listed(), want = $('#u-hstatus').value; dirty = false;
      if (h && want && want !== h.status) await saveHome({ ...h, status: want });
      toast('Purchase saved'); isNew ? go('admin-purchase:' + saved.id) : purchase(pane, saved.id, fail);
    } catch (x) { btn.disabled = false; err.textContent = x.message; if (x.status === 401) toast('You were signed out. Sign in again in another tab, then save.', true); }
  });
}

/* ---------- payment accounts, inside Details ---------- */
export async function accountsForm(box, fail) {
  let l; try { l = await store.accounts(); } catch (e) { return fail(e); }
  if (!box.isConnected) return;
  const KIND = { bank: 'Bank account', cashapp: 'Cash App', paypal: 'PayPal', other: 'Another way to pay' };
  const F = {
    bank: a => [['holder', 'Account name', 'The name on the account'], ['bank', 'Bank', 'Bank’s name'], ['number', a.currency === 'EUR' ? 'IBAN' : 'Account number', ''], ['code', { USD: 'Routing number', GBP: 'Sort code', AUD: 'BSB' }[a.currency] || 'Bank code', ''], ['swift', 'SWIFT or BIC', 'For payments from abroad'], ['bankAddress', 'Bank address', 'For payments from abroad'], ['label', 'Your name for this account', 'US dollar account']],
    cashapp: () => [['number', '$Cashtag', '$YourName'], ['holder', 'Name shown in Cash App', '']],
    paypal: () => [['number', 'PayPal email', ''], ['holder', 'Name shown in PayPal', '']],
    other: () => [['label', 'What it is called', 'Zelle'], ['number', 'Where to send it', 'Phone, email or address'], ['holder', 'Name shown', '']],
  };
  const kind = a => a.type || 'bank', ORDER = ['bank', 'cashapp', 'paypal', 'other'];
  l.sort((a, b) => ORDER.indexOf(kind(a)) - ORDER.indexOf(kind(b)));
  const read = () => l = $$('.acc', box).map((d, i) => ({ ...l[i], ...Object.fromEntries($$('[data-k]', d).map(e => [e.dataset.k, e.value.trim()])) }));
  const draw = () => {
    box.innerHTML = `<form id="accs"><fieldset><legend>Where buyers send money</legend><p class="hint">Buyers see these when they press Purchase and choose how to pay. Change them to yours at any time. The website updates within a few minutes of saving.</p>${l.map((a, i) => { const t = kind(a); return `<div class="acc" id="acc-${t}-${i}"><h3>${KIND[t]}${t === 'bank' && a.label ? `, ${esc(a.label)}` : ''}</h3>${a.sample ? '<p class="smp">Change this to yours</p>' : ''}<div class="fields">${F[t](a).map(([k, n, ph]) => `<label>${n}<input id="c-${k}${i}" data-k="${k}" value="${esc(a[k] || '')}" placeholder="${esc(ph)}"></label>`).join('')}${t === 'bank' ? `<label>Currency<select id="c-cur${i}" data-k="currency">${options([...new Set([a.currency, ...CURRENCIES])].map(c => [c, c]), a.currency)}</select></label>` : ''}<label>Instructions for the buyer<input id="c-note${i}" data-k="note" value="${esc(a.note || '')}" placeholder="Put your payment reference in the note"></label></div><button type="button" class="textbtn" data-x="${i}">Remove</button></div>`; }).join('')}
      <div class="addpay">${ORDER.map(t => `<button type="button" class="btn quiet" data-add="${t}">Add ${t === 'bank' ? 'a bank account' : t === 'other' ? 'another way' : KIND[t]}</button>`).join('')}</div></fieldset><button class="btn">Save payment details</button></form>`;
    $$('[data-add]', box).forEach(b => b.onclick = () => { read(); const t = b.dataset.add; l.push({ id: crypto.randomUUID(), type: t, label: { cashapp: 'Cash App', paypal: 'PayPal' }[t] || '', currency: state.settings.currency, holder: '', bank: '', bankAddress: '', number: '', code: '', swift: '', note: '' }); draw(); $$('.acc', box).at(-1).querySelector('input').focus(); });
    $$('[id^=c-cur]', box).forEach(c => c.onchange = () => { read(); draw(); });
    $$('[data-x]', box).forEach(b => b.onclick = () => { read(); l.splice(+b.dataset.x, 1); draw(); toast('Removed. Press Save payment details to keep the change.'); });
    $('#accs').onsubmit = async e => { e.preventDefault(); read(); const b = $('#accs > .btn'); if (l.some(a => !a.number)) return toast('Fill in where to send the money, or remove that one.', true); b.disabled = true; try { l = await store.putAccounts(l); toast('Payment details saved'); draw(); } catch (x) { fail(x); b.disabled = false; } };
  };
  draw();
}

/* ---------- what is still to do ---------- */
export function todo() {
  const s = state.settings, n = state.homes.filter(isSample).length;
  return [[/555/.test(s.phone), 'Add your real phone number', 'admin-details'], [/18 Chandler Street/.test(s.address), 'Add your real address', 'admin-details'], [s.email === 'hello@delhomes.site', 'Check that your email address works', 'admin-details'], [n > 0, `Add your own photos to ${plural(n, 'house')}`, 'admin']].filter(x => x[0]);
}

/* ---------- how-to guide ---------- */
const G = [
  ['Start here', [['What to change first', ['Open Details and enter your own bank account, Cash App and PayPal, then your phone, address and email.', 'Open each house and add your own photos, address and price. The ones still to do are marked Add your photos.', 'Open each purchase and change the name, the amounts and the dates, or delete it.', 'To clear every house without your own photos at once, open Details and press Remove these houses.'], 'admin-details', 'Open Details'],
    ['Change the words on the front page', ['Open Details and find Front page.', 'Change the opening line, and choose which two houses appear large.', 'Change the How to buy steps. Put each step on its own line. The first sentence becomes the heading.', 'Press Save details. The website changes within a few minutes.'], 'admin-details', 'Open Details']]],
  ['Houses', [['Add a house', ['Press Add a house and choose the photos. The first photo is the cover.', 'Fill in the street, area, city, state and country. Buyers can search by any of them.', 'Set the price and its currency. Each house can have its own.', 'Choose For sale and save. Choose Draft if you want to finish it later.'], 'admin-new', 'Add a house'],
    ['Finish a title or description', ['Open the house and fill in the address, facts and features.', 'Press Write it for me. The title and description are written from what you entered.', 'Change any words you like, then save.', 'If you leave them empty, the website writes them for you.'], 'admin', 'Open Listings'],
    ['Change a house that is already listed', ['Open the house and add your own photos.', 'Remove the old photos, then change the address, price and text.', 'Save. Buyers can send a purchase request once your own photos are on it.'], 'admin', 'Open Listings'],
    ['What each status means', ['Draft: only you can see it.', 'For sale: on the website, with the Purchase button.', 'Under offer: still on the website, but it can’t be purchased.', 'Sold: stays on the website, marked as sold, and also appears on the Sold page.'], 'admin', 'Open Listings']]],
  ['Purchases and payments', [['Change where buyers send money', ['Open Details. Where buyers send money is at the top.', 'Type over the bank account, Cash App and PayPal details with your own. You can have a bank account for each currency.', 'Remove any you don’t use, or add another.', 'Press Save payment details. Within a few minutes, buyers see the new details on every house that has your own photos.'], 'admin-details', 'Open Details'],
    ['When someone presses Purchase', ['They choose how to pay and get a payment reference. The purchase appears under Purchases as a new request.', 'They send the money and press I have sent this payment. The purchase is then marked Check payment.', 'When the money is there, press It has arrived. The house changes to Under offer, or to Sold if it is all paid.', 'To agree a different price, open the purchase and change it. Their page updates.'], 'admin-purchases', 'Open Purchases'],
    ['When a buyer says they have paid', ['The purchase moves to the top of the list and is marked Check payment.', 'Look in your bank, Cash App or PayPal for the money. The reference starts with DH and is shown in the purchase.', 'Open the purchase and press It has arrived. The payment is recorded and the balance updates.', 'If the money isn’t there, leave the message and call the buyer. Never hand over papers or keys before the money is in your account.'], 'admin-purchases', 'Open Purchases'],
    ['Change the How to pay page', ['Open Details and find How to pay page.', 'Put each step on its own line. The first sentence becomes the heading.', 'You can also change the deposit, the ways to pay and when each payment is due.', 'Press Save details.'], 'admin-details', 'Open Details'],
    ['Record a payment', ['Open the purchase and press Add a payment.', 'Enter the date, the amount, what it was for and how it was paid.', 'Paid, left and the percentage update as you type.', 'Set the next date and amount if more is due, then save.'], 'admin-purchases', 'Open Purchases'],
    ['Show who bought a house', ['Open the purchase and tick Show the buyer on the house page.', 'Once a payment has arrived, the house page shows the buyer’s name and the amount paid.', 'Buyers can choose to keep their name off the website when they purchase. Respect that choice.'], 'admin-purchases', 'Open Purchases'],
    ['Fix a mistake', ['Open the purchase. Every line can be changed or removed at any time.', 'Save. The buyer’s page shows the correction straight away.'], 'admin-purchases', 'Open Purchases'],
    ['Send a buyer their page again', ['Open the purchase and press Copy the buyer’s link.', 'Send it only to the buyer. Anyone who has the link can open the page.', 'Untick Show the payment details if they shouldn’t pay any more.'], 'admin-purchases', 'Open Purchases']]],
  ['Looking after the site', [['Answer a message', ['Viewing requests and questions arrive under Enquiries. They are not emailed to you, so check often.', 'Reply by email or phone, then press Mark as answered.'], 'admin-enquiries', 'Open Enquiries'],
    ['Change your password', ['Open Details and find Password.', 'Use several unrelated words. The admin holds your buyers’ details.'], 'admin-details', 'Open Details'],
    ['Use the admin on your phone', ['Open the same address in your phone’s browser and sign in.', 'You can take photos of a house and add them straight from the phone.'], 'admin', 'Open Listings']]],
];
export function guide(pane) {
  pane.innerHTML = `<div class="head"><div><h1>How to</h1><p>Short steps for everything you can do here.</p></div></div><div class="guide">${G.map(([t, l], g) => `<section><h2>${t}</h2>${l.map(([q, a, r, b], i) => `<details${g || i ? '' : ' open'}><summary>${q}</summary><ol>${a.map(x => `<li>${x}</li>`).join('')}</ol><a class="more" href="${href(r)}">${b}</a></details>`).join('')}</section>`).join('')}</div>`;
}
