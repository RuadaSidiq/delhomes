// Admin: purchases, payment accounts and the how-to guide.
import { state, store, saveHome } from './store.js';
import { $, $$, esc, money, day, localDate, href, STATUS, STAGE, CURRENCIES, sums, isSample, plate, toast, ask, plural } from './util.js';
import { go, setGuard } from './app.js';
import { bar, copy } from './buy.js';

const title = h => [`${h.number} ${h.street}`.trim(), h.city || h.area, h.country].filter(Boolean).join(', ');
const options = (l, sel) => l.map(([v, t]) => `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(t)}</option>`).join('');
const METHODS = ['Bank transfer', 'Mortgage', 'Part mortgage, part cash', 'In stages', 'Not sure yet'];
const tag = p => p.sample ? '<em class="smp">Sample</em>' : '';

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
    const l = all.filter(p => !show || p.stage === show).sort((a, b) => (b.stage === 'request') - (a.stage === 'request') || (a.created < b.created ? 1 : -1));
    $('#plist').innerHTML = l.length ? `<ul class="plist">${l.map(p => { const { paid, left, pct } = sums(p), last = p.payments.map(x => x.date).sort().at(-1), late = p.dueDate && p.dueDate < localDate() && left > 0 && !/done|cancelled/.test(p.stage);
      return `<li><a href="${esc(href('admin-purchase:' + p.id))}"><div class="b"><b>${esc(p.name)} ${tag(p)}</b><i>${esc(p.title)}</i></div><span class="stage ${p.stage}">${STAGE[p.stage]}</span>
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
  const p = structuredClone(found || { id: crypto.randomUUID(), home: '', title: '', name: '', email: '', phone: '', address: '', method: 'Bank transfer', price: '', currency: state.settings.currency, stage: 'agreed', payments: [], dueDate: '', dueAmount: '', account: '', share: false, message: '', note: '', asked: '' });
  const houses = [...state.homes].sort((a, b) => a.street.localeCompare(b.street)), listed = () => state.homes.find(h => h.id === p.home);
  const inp = (k, label, c = 'w6', o = '') => `<label class="${c}">${label}<input id="u-${k}" name="${k}" value="${esc(p[k] || '')}" ${o}></label>`;
  pane.innerHTML = `<form id="pf" class="ed" novalidate autocomplete="off"><div class="head"><div><a class="back" href="${href('admin-purchases')}">All purchases</a><h1>${isNew ? 'Add a purchase' : esc(p.name)} ${tag(p)}</h1></div></div>
  ${p.asked ? `<p class="notice"><strong>Their message:</strong> ${esc(p.asked)}</p>` : ''}
  <div class="cols"><div>
    <fieldset><legend>House and price</legend><label class="w12">House<select id="u-home" name="home"><option value="">Choose a house</option>${houses.map(h => `<option value="${esc(h.id)}"${h.id === p.home ? ' selected' : ''}>${esc(title(h))}</option>`).join('')}${p.home && !listed() ? `<option value="${esc(p.home)}" selected>${esc(p.title)} (listing deleted)</option>` : ''}</select></label>
      ${inp('price', 'Agreed price', 'w6', 'type="number" min="0" step="0.01" inputmode="decimal" placeholder="The full price you agreed"')}<label class="w6">Currency<select id="u-currency" name="currency">${options([...new Set([p.currency, ...CURRENCIES])].map(c => [c, c]), p.currency)}</select></label></fieldset>
    <fieldset><legend>Payments</legend><p class="hint">Add a line each time money arrives. Paid and left are worked out for you.</p><ul id="pay" class="pays"></ul><div class="addpay"><button type="button" class="btn quiet" id="addpay">Add a payment</button></div>
      <label class="w6">Next payment due<input id="u-dueDate" name="dueDate" type="date" value="${esc(p.dueDate)}"></label>${inp('dueAmount', 'Next amount', 'w6', 'type="number" min="0" step="0.01" inputmode="decimal"')}</fieldset>
    <fieldset><legend>Buyer</legend>${inp('name', 'Full name', 'w6', 'placeholder="Who is buying"')}${inp('email', 'Email', 'w6', 'type="email"')}${inp('phone', 'Phone', 'w6', 'type="tel"')}<label class="w6">Paying by<select id="u-method" name="method">${options([...new Set([p.method, ...METHODS])].filter(Boolean).map(c => [c, c]), p.method)}</select></label>${inp('address', 'Address', 'w12')}</fieldset>
    <fieldset><legend>Private notes</legend><label class="w12"><span class="vh">Private notes</span><textarea id="u-note" name="note" rows="4" placeholder="Solicitor’s name, what was agreed on the phone. The buyer never sees this.">${esc(p.note)}</textarea></label></fieldset>
  </div><aside><fieldset><legend>Status</legend><div class="w12" id="tot"></div><label class="w12">Purchase<select id="u-stage" name="stage">${options(Object.entries(STAGE), p.stage)}</select></label>
      <label class="w12" id="hs">Listing on the website<select id="u-hstatus">${options(Object.entries(STATUS), '')}</select></label><p class="err" role="alert"></p><button class="btn" type="submit">${isNew ? 'Save purchase' : 'Save changes'}</button></fieldset>
    <fieldset><legend>Buyer’s page</legend><label class="w12">Message to the buyer<textarea id="u-message" name="message" rows="3" placeholder="Shows at the top of their page">${esc(p.message)}</textarea></label>
      <label class="w12">Account to pay into<select id="u-account" name="account"><option value="">None</option>${options(accounts.map(a => [a.id, `${a.label} (${a.currency})`]), p.account)}</select></label>
      <label class="w12 check"><input type="checkbox" id="u-share" name="share"${p.share ? ' checked' : ''}><span>Show the account details to this buyer</span></label>
      ${accounts.some(a => a.id === p.account && a.sample) && !p.sample ? '<p class="hint w12">That is the example account, so buyers won’t see it. Add your own in Details.</p>' : ''}
      ${isNew ? '<p class="hint w12">Save first to get the buyer’s private link.</p>' : `<div class="w12 stack"><button type="button" class="btn quiet" id="plink">Copy the buyer’s link</button><a class="see" href="${esc(href('purchase:' + p.token))}" target="_blank" rel="noopener">See what they see</a></div>`}</fieldset>
    ${isNew ? '' : '<button type="button" class="textbtn" id="pdel">Delete this purchase</button>'}</aside></div></form>`;
  const form = $('#pf'), ul = $('#pay'); let dirty = false;
  setGuard(async () => !dirty || ask('Leave without saving?', 'Your changes to this purchase will be lost.', 'Leave', 'Keep editing'));
  const warn = e => { if (!form.isConnected) return removeEventListener('beforeunload', warn); if (dirty) e.preventDefault(); }; addEventListener('beforeunload', warn);
  const read = () => { const f = Object.fromEntries(new FormData(form)); for (const k of ['home', 'currency', 'stage', 'dueDate', 'account', 'message', 'note', 'name', 'email', 'phone', 'address', 'method']) p[k] = (f[k] || '').trim(); p.price = +f.price || 0; p.dueAmount = +f.dueAmount || 0; p.share = !!f.share; p.payments = $$('li', ul).map(li => ({ ...Object.fromEntries($$('[data-k]', li).map(i => [i.dataset.k, i.value.trim()])) })).map(x => ({ ...x, amount: +x.amount || 0 })); const h = listed(); if (h) p.title = title(h); };
  const totals = () => { const { paid, left, pct } = sums(p), more = Math.round((paid - p.price) * 100) / 100; $('#tot').innerHTML = `${bar(p)}<dl class="spec"><div><dt>Paid</dt><dd>${money(paid, p.currency)}</dd></div><div><dt>Left</dt><dd>${money(left, p.currency)}</dd></div><div><dt>Progress</dt><dd>${pct}%</dd></div>${p.price && more > 0 ? `<div><dt>Overpaid</dt><dd>${money(more, p.currency)}</dd></div>` : ''}</dl>`; };
  const lines = () => { ul.innerHTML = p.payments.map((x, i) => `<li><label>Date<input id="y-d${i}" data-k="date" type="date" value="${esc(x.date)}"></label><label>Amount<input id="y-a${i}" data-k="amount" type="number" min="0" step="0.01" inputmode="decimal" value="${x.amount || ''}"></label><label>What for<input id="y-r${i}" data-k="ref" value="${esc(x.ref)}" placeholder="Deposit"></label><label>How<input id="y-m${i}" data-k="method" value="${esc(x.method)}" placeholder="Bank transfer"></label><label>Paid by, if not the buyer<input id="y-b${i}" data-k="by" value="${esc(x.by)}"></label><button type="button" class="textbtn" data-x="${i}">Remove</button></li>`).join(''); };
  const house = first => { const h = listed(); $('#hs').hidden = !h; if (h) { $('#u-hstatus').value = h.status; if (!first) { if (!+$('#u-price').value) $('#u-price').value = h.price; $('#u-currency').value = h.currency || state.settings.currency; } } };
  lines(); totals(); house(true);
  form.addEventListener('input', e => { dirty = true; read(); if (e.target.id === 'u-home') { house(); read(); } totals(); });
  $('#addpay').onclick = () => { read(); p.payments.push({ date: localDate(), amount: 0, method: 'Bank transfer', ref: p.payments.length ? '' : 'Deposit', by: '' }); dirty = true; lines(); $(`#y-a${p.payments.length - 1}`).focus(); };
  ul.addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (!b) return; read(); p.payments.splice(+b.dataset.x, 1); dirty = true; lines(); totals(); });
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
  const F = [['label', 'Name for this account', 'UK account'], ['holder', 'Account holder', 'Name on the account'], ['bank', 'Bank', 'Bank’s name'], ['number', 'Account number or IBAN', ''], ['code', 'Sort, routing or BSB code', ''], ['swift', 'SWIFT or BIC', 'For payments from abroad']];
  const read = () => l = $$('.acc', box).map((d, i) => { const x = Object.fromEntries($$('[data-k]', d).map(e => [e.dataset.k, e.value.trim()])), old = l[i]; return { ...old, ...x, sample: old.sample && Object.keys(x).every(k => x[k] === (old[k] ?? '')) }; });
  const draw = () => {
    box.innerHTML = `<form id="accs"><fieldset><legend>Payment accounts</legend><p class="hint">Where buyers send money. Nobody sees these until you switch on “Show the account details” in one buyer’s purchase.</p>${l.map((a, i) => `<div class="acc">${a.sample ? '<p class="smp">Example. Type your own details over it, or remove it.</p>' : ''}<div class="fields">${F.map(([k, t, ph]) => `<label>${t}<input id="c-${k}${i}" data-k="${k}" value="${esc(a[k] || '')}" placeholder="${esc(ph)}"></label>`).join('')}<label>Currency<select id="c-cur${i}" data-k="currency">${options([...new Set([a.currency, ...CURRENCIES])].map(c => [c, c]), a.currency)}</select></label><label>Instructions for the buyer<input id="c-note${i}" data-k="note" value="${esc(a.note || '')}" placeholder="What to write as the reference"></label></div><button type="button" class="textbtn" data-x="${i}">Remove this account</button></div>`).join('')}<div class="addpay"><button type="button" class="btn quiet" id="addacc">Add an account</button></div></fieldset><button class="btn">Save accounts</button></form>`;
    $('#addacc').onclick = () => { read(); l.push({ id: crypto.randomUUID(), label: '', currency: state.settings.currency, holder: '', bank: '', number: '', code: '', swift: '', note: '' }); draw(); $(`#c-label${l.length - 1}`).focus(); };
    $$('[data-x]', box).forEach(b => b.onclick = () => { read(); l.splice(+b.dataset.x, 1); draw(); toast('Removed. Press Save accounts to keep the change.'); });
    $('#accs').onsubmit = async e => { e.preventDefault(); read(); const b = $('#accs > .btn'); b.disabled = true; try { l = await store.putAccounts(l); toast('Accounts saved'); draw(); } catch (x) { fail(x); b.disabled = false; } };
  };
  draw();
}

/* ---------- what is still a placeholder ---------- */
export function todo() {
  const s = state.settings, n = state.homes.filter(isSample).length;
  return [[/555/.test(s.phone), 'Add your real phone number', 'admin-details'], [/18 Chandler Street/.test(s.address), 'Add your real address', 'admin-details'], [s.email === 'hello@delhomes.site', 'Check that your email address works', 'admin-details'], [n > 0, `Replace ${plural(n, 'sample house')} with your own`, 'admin-new']].filter(x => x[0]);
}

/* ---------- how-to guide ---------- */
const G = [
  ['Start here', [['Which things are examples?', ['Anything marked Sample came with the site to show how it looks: the houses, four purchases and two payment accounts.', 'Your phone, address and email in Details are examples too, until you change them.', 'When your own houses are ready, open Details and press Remove samples. Your own listings and purchases stay.'], 'admin-details', 'Open Details'],
    ['Change the words on the front page', ['Open Details and find Front page.', 'Change the opening line, and choose which two houses appear large.', 'Change the How to buy steps. Put each step on its own line. The first sentence becomes the heading.', 'Press Save details. The website changes straight away.'], 'admin-details', 'Open Details']]],
  ['Houses', [['Add a house', ['Press Add a house and choose the photos. The first photo is the cover.', 'Fill in the street, area, city, state and country. Buyers can search by any of them.', 'Set the price and its currency. Each house can have its own.', 'Choose For sale and save. Choose Draft if you want to finish it later.'], 'admin-new', 'Add a house'],
    ['Turn a sample house into a real one', ['Open the sample house and add your own photos.', 'Remove the old photos, then change the address, price and text.', 'Save. The Sample label goes away once one of your own photos is on it.'], 'admin', 'Open Listings'],
    ['What each status means', ['Draft: only you can see it.', 'For sale: on the website, with the Purchase button.', 'Under offer: still on the website, but it can’t be purchased.', 'Sold: moved to the Sold page.'], 'admin', 'Open Listings']]],
  ['Purchases and payments', [['Add your bank account', ['Open Details and find Payment accounts.', 'Type your details over the example, or add another account. You can have one for each currency.', 'Press Save accounts. The details stay private until you share them with a buyer.'], 'admin-details', 'Open Details'],
    ['When someone presses Purchase', ['Their request appears under Purchases as a new request.', 'Call them. Agree the price and check who they are.', 'Open the request, set the agreed price and change the status to Price agreed.', 'Set the listing to Under offer, so nobody else can purchase it.'], 'admin-purchases', 'Open Purchases'],
    ['Record a payment', ['Open the purchase and press Add a payment.', 'Enter the date, the amount, what it was for and how it was paid.', 'Paid, left and the percentage update as you type.', 'Set the next date and amount if more is due, then save.'], 'admin-purchases', 'Open Purchases'],
    ['Fix a mistake', ['Open the purchase. Every line can be changed or removed at any time.', 'Save. The buyer’s page shows the correction straight away.'], 'admin-purchases', 'Open Purchases'],
    ['Let the buyer see their balance', ['Open the purchase and press Copy the buyer’s link.', 'Send it to them. Anyone who has the link can open the page, so send it only to the buyer.', 'Choose the account and tick Show the account details when they are ready to pay.', 'Tell them by phone too. Criminals often send fake bank details by email.'], 'admin-purchases', 'Open Purchases']]],
  ['Looking after the site', [['Answer a message', ['Viewing requests and questions arrive under Enquiries. They are not emailed to you, so check often.', 'Reply by email or phone, then press Mark as answered.'], 'admin-enquiries', 'Open Enquiries'],
    ['Change your password', ['Open Details and find Password.', 'Use several unrelated words. The admin holds your buyers’ details.'], 'admin-details', 'Open Details'],
    ['Use the admin on your phone', ['Open the same address in your phone’s browser and sign in.', 'You can take photos of a house and add them straight from the phone.'], 'admin', 'Open Listings']]],
];
export function guide(pane) {
  pane.innerHTML = `<div class="head"><div><h1>How to</h1><p>Short steps for everything you can do here.</p></div></div><div class="guide">${G.map(([t, l], g) => `<section><h2>${t}</h2>${l.map(([q, a, r, b], i) => `<details${g || i ? '' : ' open'}><summary>${q}</summary><ol>${a.map(x => `<li>${x}</li>`).join('')}</ol><a class="more" href="${href(r)}">${b}</a></details>`).join('')}</section>`).join('')}</div>`;
}
