// The Purchase form, a buyer's private payment page, and the "How to buy" and "How to pay" pages.
import { state, store } from './store.js';
import { $, $$, esc, money, day, localDate, href, plate, img, isSample, place, facts, STAGE, sums, toast } from './util.js';

const tel = () => state.settings.phone.replace(/[^\d+]/g, '');
const lines = k => (state.settings[k] || '').split(/\n+/).map(s => s.trim()).filter(Boolean).map(s => { const i = s.indexOf('. '); return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + 2)]; });
export const stepList = (k = 'steps') => `<ol class="steps">${lines(k).map(([a, b], i) => `<li><span class="plate" aria-hidden="true">${i + 1}</span><div><h3>${esc(a)}</h3><p>${esc(b)}</p></div></li>`).join('')}</ol>`;
const terms = k => `<dl>${lines(k).map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>`;

export function paying(main) {
  main.innerHTML = `<section class="wrap buying"><div class="intro"><h1>How to pay</h1><p class="sub">Pay by bank transfer, Cash App or PayPal. Choose a house, choose how to pay, and the details appear on the page.</p><a class="btn" href="${href('homes')}">See the houses</a></div>${stepList('paySteps')}</section>
  <section class="wrap rules"><h2>Ways to pay</h2>${terms('payMethods')}</section>
  <section class="wrap rules"><h2>When you pay</h2>${terms('payStages')}</section>
  <section class="wrap rules"><h2>What to copy</h2><dl>
    <div><dt>Bank transfer</dt><dd>The account name, the account number and the routing number. In the UK it is a sort code, in Australia a BSB and in Europe an IBAN. From abroad, add the SWIFT code.</dd></div>
    <div><dt>Cash App</dt><dd>The $Cashtag. Check that the name shown in the app matches the name on this site.</dd></div>
    <div><dt>PayPal</dt><dd>The email address. Check the name before you press send.</dd></div>
    <div><dt>Payment reference</dt><dd>Your own code, which starts with DH. It tells us the money is yours.</dd></div></dl></section>
  <section class="wrap rules"><h2>Keep your money safe</h2><div><p class="notice"><strong>Only use the payment details on this website.</strong> We never send new ones by email or text. If a message says our account has changed, don’t pay. Call us on <a href="tel:${esc(tel())}">${esc(state.settings.phone)}</a>, using the number here and not the one in the message.</p>
    <p>If you have already paid the wrong account, contact your bank, Cash App or PayPal straight away and ask them to stop the payment.</p></div></section>
  <section class="wrap faq"><h2>Payment questions</h2><div>
    <details open><summary>Do I need to contact you before I pay?</summary><p>No. Press Purchase on the house page, choose how to pay, and send the payment with your reference. You can still call us first if you have a question.</p></details>
    <details><summary>Can I pay in more than one payment?</summary><p>Yes. Use the same reference each time and tell us about each one on your private page.</p></details>
    <details><summary>Can someone else pay for me?</summary><p>Yes. Ask them to use your reference, and put their name in when you tell us it is sent.</p></details>
    <details><summary>My payment doesn’t show yet. What should I do?</summary><p>We check each payment ourselves. Transfers from abroad can take up to five working days. After that, call us with proof of the payment.</p></details>
    <details><summary>Do I get a receipt?</summary><p>Your private page lists every payment we have received. Press Print statement to save it or print it.</p></details></div></section>`;
}

/* ---------- choosing how to pay, on the Purchase page and on a buyer's own page ---------- */
const CODE = { USD: 'Routing number', GBP: 'Sort code', AUD: 'BSB' };
const row = (k, v, raw) => v ? `<div><dt>${k}</dt><dd>${esc(v)}</dd><button type="button" data-copy="${esc(raw ?? v)}" data-what="${k}" aria-label="Copy ${esc(k.toLowerCase())}">Copy</button></div>` : '';
const copies = box => $$('[data-copy]', box).forEach(b => b.onclick = () => copy(b.dataset.copy, b.dataset.what));
function details(a, amount, cur, ref) {
  const own = { bank: () => row('Account name', a.holder) + row('Bank', a.bank) + row(a.currency === 'EUR' ? 'IBAN' : 'Account number', a.number) + row(CODE[a.currency] || 'Bank code', a.code) + row('SWIFT or BIC', a.swift) + row('Bank address', a.bankAddress),
    cashapp: () => row('$Cashtag', a.number) + row('Name shown', a.holder), paypal: () => row('PayPal email', a.number) + row('Name shown', a.holder), other: () => row('Send to', a.number) + row('Name shown', a.holder) }[a.type]();
  return `<dl class="bank">${own}${row('Amount', money(amount, cur), amount)}${row('Payment reference', ref)}</dl>${a.note ? `<p class="paynote">${esc(a.note)}</p>` : ''}${a.currency !== cur && a.type === 'bank' ? `<p class="paynote">This account is in ${esc(a.currency)}. Your bank will convert the amount.</p>` : ''}
    ${a.hidden ? `<p class="onlyyou">Only you can see this. ${a.hidden === 'house' ? 'Visitors will see it once this house has your own photos.' : 'Visitors will see it once you change the number under Details.'}</p>` : ''}`;
}
// Draws the choices into a box and keeps the details under them in step. get() gives the amount, currency and reference.
export function picker(box, list, chosen, get) {
  const banks = list.filter(a => a.type === 'bank').length, name = a => a.type === 'bank' && banks > 1 ? `Bank transfer, ${a.label}` : a.way;
  const first = list.find(a => a.id === chosen) || list[0];
  box.innerHTML = `<div class="ways" role="radiogroup" aria-label="How do you want to pay?">${list.map(a => `<label><input type="radio" name="account" value="${esc(a.id)}"${a === first ? ' checked' : ''}><span>${esc(name(a))}</span></label>`).join('')}</div><div class="to" aria-live="polite"></div>`;
  const now = () => list.find(a => a.id === $('input:checked', box)?.value) || first;
  const draw = () => { const { amount, cur, ref } = get(); $('.to', box).innerHTML = details(now(), amount, cur, ref); copies(box); };
  box.addEventListener('change', draw); draw();
  return { now, draw };
}

export function buying(main, faq) {
  main.innerHTML = `<section class="wrap buying"><div class="intro"><h1>How to buy</h1><p class="sub">From first look to keys, wherever you are buying from.</p><a class="btn" href="${href('homes')}">See the houses</a></div>${stepList()}</section>
  <section class="wrap rules"><h2>Paying for the house</h2><div><p>Pay by bank transfer, Cash App or PayPal. The details appear when you press Purchase and choose one.</p><a class="more" href="${href('paying')}">How to pay, step by step</a></div></section>
  <section class="wrap rules"><h2>Who handles the contract</h2><dl>
    <div><dt>United States</dt><dd>A title or escrow company, or an attorney in some states, usually holds the money and records the sale.</dd></div>
    <div><dt>United Kingdom</dt><dd>Your solicitor or conveyancer checks the title and exchanges contracts. Scotland uses its own process, led by a solicitor.</dd></div>
    <div><dt>Australia</dt><dd>A conveyancer or solicitor handles settlement. Buyers from overseas may need government approval first.</dd></div>
    <div><dt>Germany</dt><dd>The contract is only valid once a notary has certified it, and the notary tells you when to pay.</dd></div>
    <div><dt>Elsewhere</dt><dd>Ask us. We will explain who does what in that country before you commit to anything.</dd></div></dl>
    <p class="hint">This is a short guide, not legal advice. Have your own lawyer read the contract before you pay.</p></section>
  <section class="wrap faq"><h2>Common questions</h2><div>${faq}</div></section>`;
}

export function buy(main, h) {
  const sample = isSample(h), open = h.status === 'sale';
  main.innerHTML = `<section class="wrap checkout"><aside><a class="back" href="${esc(href('home:' + h.id))}">Back to the house</a><div class="pic">${img(h.photos[0], '(max-width:800px) 100vw, 38vw', 'fetchpriority="high"')}</div>
    <div class="who">${plate(h)}<div><h2>${esc(h.street)}</h2><p>${esc(place(h))}</p><p>${facts(h)}</p></div></div><p class="big">${money(h.price, h.currency)}</p></aside>
    <div><h1>Purchase this house</h1>${sample ? '<p class="notice">This house isn’t open for payment yet, so please don’t send any money for it. Call us and we will tell you when it is.</p>' : ''}
    ${open ? `${sample ? '' : '<p class="sub">Enter your details, choose how to pay and send the payment. You don’t need to message us first.</p>'}
    <form id="buy" class="enq" novalidate><h2 class="full">Your details</h2><label>Full name<input id="b-name" name="name" autocomplete="name"></label><label>Email<input id="b-email" name="email" type="email" autocomplete="email"></label>
      <label>Phone, with country code<input id="b-phone" name="phone" type="tel" autocomplete="tel" placeholder="+1 555 014 0000"></label><label>Where you live<input id="b-address" name="address" autocomplete="country-name" placeholder="City and country"></label>
      <h2 class="full">How do you want to pay?</h2><label class="full">What are you paying now?<select id="b-pay" name="pay"></select></label><div class="full" id="ways"><p class="hint">Loading the payment details</p></div>
      <label class="full">Anything we should know?<textarea id="b-msg" name="message" rows="2"></textarea></label><label class="full check"><input type="checkbox" id="b-private" name="private"><span>Keep my name off the website<small>When a house is purchased, its page shows the buyer’s name and the amount paid. Tick this if you don’t want that.</small></span></label>
      <label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
      <p class="err" role="alert"></p><p class="full hint">Press the button before you send the money. You get a payment reference to put on it, and a private page that follows your payments.</p><button class="btn" type="submit"${sample ? ' disabled' : ''}>Get my payment reference</button></form>` : `<p class="sub">This house is ${h.status === 'offer' ? 'under offer' : 'sold'}, so it can’t be purchased at the moment.</p><a class="btn" href="${href('homes')}">See other houses</a>`}</div></section>`;
  const f = $('#buy');
  if (f) store.house(h.id).then(v => {
    if (!f.isConnected) return; const cur = h.currency || state.settings.currency;
    $('#b-pay').innerHTML = `${v.percent < 100 ? `<option value="deposit">Deposit, ${v.percent}% (${money(v.deposit, cur)})</option>` : ''}<option value="full">Full price (${money(h.price, cur)})</option>`;
    if (!v.pay.length) return void ($('#ways').innerHTML = `<p class="notice">Call us on <a href="tel:${esc(tel())}">${esc(state.settings.phone)}</a> for the payment details. You can still send your details now.</p>`);
    const pick = picker($('#ways'), v.pay, '', () => ({ amount: $('#b-pay').value === 'full' ? h.price : v.deposit, cur, ref: '' })); $('#b-pay').onchange = pick.draw;
  }).catch(x => { if (f.isConnected) $('#ways').innerHTML = `<p class="err">${esc(x.message)}</p>`; });
  f?.addEventListener('submit', async e => {
    e.preventDefault(); if (sample) return; const b = Object.fromEntries(new FormData(f)), err = $('.err', f), btn = $('.btn', f); err.textContent = '';
    if (!b.name.trim()) { err.textContent = 'Please add your name.'; return $('#b-name').focus(); }
    if (!/^\S+@\S+\.\S+$/.test(b.email.trim())) { err.textContent = 'That email address doesn’t look complete.'; return $('#b-email').focus(); }
    btn.disabled = true;
    try {
      const { token, ref } = await store.requestPurchase({ ...b, home: h.id });
      const link = token ? new URL(href('purchase:' + token), location.href).href : '';
      f.previousElementSibling.remove();
      f.outerHTML = `<div class="sent" role="status"><p><strong>You can send the payment now.</strong></p>${ref ? `<p>Your payment reference is <b class="ref">${esc(ref)}</b>. Put it in the note or reference box.</p>` : ''}${link ? `<p>Your private page has the payment details, and shows what you have paid and what is left. Save the link now, because it is only shown here.</p><p class="linkbox">${esc(link)}</p><p><a class="btn" href="${esc(href('purchase:' + token))}">Open my payment page</a> <button type="button" class="btn quiet" id="copylink">Copy link</button></p>` : ''}</div>`;
      $('#copylink')?.addEventListener('click', () => copy(link)); scrollTo({ top: 0 });
    } catch (x) { err.textContent = `${x.message} You can also call ${state.settings.phone}.`; btn.disabled = false; }
  });
}
export const copy = async (t, what = 'Link') => { try { await navigator.clipboard.writeText(t); toast(`${what} copied`); } catch { toast('Copying is blocked here. Select the text and copy it.', true); } };

export const bar = p => { const { paid, pct } = sums(p); return `<div class="meter" role="img" aria-label="${pct}% paid"><span style="width:${pct}%"></span></div>`; };
// The whole account of one purchase in one place: price, paid, balance and when the last payment came.
export const account = p => {
  const { paid, left } = sums(p), last = p.payments.map(x => x.date).filter(Boolean).sort().at(-1), row = (k, v) => v ? `<div><dt>${k}</dt><dd>${v}</dd></div>` : '';
  return `<dl class="spec">${row('House', esc(p.title))}${row('Buyer', esc(p.name))}${row('Price agreed', money(p.price, p.currency))}${row('Amount paid', money(paid, p.currency))}${row('Balance left', money(left, p.currency))}${row('Payments made', String(p.payments.length))}${row(left > 0 ? 'Last payment' : 'Paid in full on', last && day(last))}${row('Payment reference', esc(p.ref || ''))}</dl>`;
};
export const paidTable = p => p.payments.length ? `<ul class="paid">${[...p.payments].sort((a, b) => a.date < b.date ? 1 : -1).map(x => `<li><span>${day(x.date) || 'No date'}<i>${esc([x.ref, x.method].filter(Boolean).join(', '))}</i></span><b>${money(x.amount, p.currency)}</b></li>`).join('')}</ul>` : '<p class="hint">No payments recorded yet.</p>';

export async function mine(main, token) {
  main.innerHTML = '<p class="loading">Opening your purchase</p>'; let p;
  try { p = await store.purchase(token); } catch (e) { return void (main.innerHTML = `<section class="empty wrap"><h1>We can’t open this purchase</h1><p>${esc(e.message)} Check the link, or call ${esc(state.settings.phone)}.</p></section>`); }
  show(main, token, p);
}
function show(main, token, p) {
  const { paid, left, pct } = sums(p), ways = p.pay || [], over = p.stage === 'cancelled', clear = !over && left <= 0 && p.price, next = Math.min(p.dueAmount || left, left), phone = `<a href="tel:${esc(tel())}">${esc(state.settings.phone)}</a>`;
  const waiting = p.notices.length ? `<div class="waiting"><h3>Waiting for us to confirm</h3><ul class="paid">${p.notices.map(n => `<li><span>Sent ${day(n.date)}</span><b>${money(n.amount, p.currency)}</b></li>`).join('')}</ul><p class="hint">We check the account each working day. A transfer from abroad can take up to five working days.</p></div>` : '';
  // Once the next payment has been reported, fold the steps away so nobody pays it twice.
  const told = next > 0 && p.notices.reduce((t, n) => t + n.amount, 0) >= next;
  const how = `<ol class="payflow">
      <li><h3>Choose how to pay and send the money</h3><div id="ways"></div><p class="paynote">Only use the details on this page. We never send new ones by email or text. Questions? Call ${phone}.</p></li>
      <li><h3>Tell us it is sent</h3><form id="sent" class="enq" novalidate><label>Amount sent, ${esc(p.currency)}<input id="n-amount" name="amount" type="number" min="0" step="0.01" inputmode="decimal" value="${next || ''}"></label><label>Date sent<input id="n-date" name="date" type="date" value="${localDate()}"></label><label>Name on the account it came from<input id="n-from" name="from" value="${esc(p.name)}"></label><label>Payment number, if you have one<input id="n-ref" name="bankRef"></label><p class="err" role="alert"></p><button class="btn" type="submit">I have sent this payment</button></form></li>
      <li><h3>We confirm it</h3><p>When the money arrives, the payment appears under Payments received and the amount left goes down.</p></li></ol>`;
  main.innerHTML = `<section class="wrap mine">
    <header><p class="sub">${esc(p.name)}</p><h1>${esc(p.title)}</h1><p class="stage ${p.stage}">${STAGE[p.stage]}</p></header>
    ${p.message ? `<p class="say2">${esc(p.message)}</p>` : ''}
    <dl class="totals"><div><dt>Price</dt><dd>${money(p.price, p.currency)}</dd></div><div><dt>Paid</dt><dd>${money(paid, p.currency)}</dd></div><div><dt>Left to pay</dt><dd>${money(left, p.currency)}</dd></div></dl>${bar(p)}<p class="hint">${pct}% paid</p>
    <div class="paycols"><section class="next"><h2>${over ? 'Purchase cancelled' : clear ? p.stage === 'done' ? 'Purchase complete' : 'Everything is paid' : 'Next payment'}</h2>${over ? `<p>Please don’t send any money. Call ${phone} if you have questions.</p>` : clear ? `<p>${p.stage === 'done' ? 'The house is yours. Thank you.' : 'Thank you. We will be in touch about the papers and the keys.'}</p>${account(p)}` : `${p.dueAmount || p.dueDate ? `<p class="big">${money(next, p.currency)}</p>${p.dueDate ? `<p class="due">Due ${day(p.dueDate)}</p>` : ''}` : '<p>We will agree the amount and the date with you first.</p>'}${waiting}
      ${ways.length ? told ? `<details class="again"><summary>Show the payment steps again</summary>${how}</details>` : how : `<p class="notice">Call us on ${phone} for the payment details. Don’t pay anyone who sends you details another way.</p><p><a class="more" href="${href('paying')}">How paying works</a></p>`}`}</section>
    <section class="got"><h2>Payments received</h2>${paidTable(p)}${clear ? '' : `<dl class="spec"><div><dt>Payment reference</dt><dd>${esc(p.ref)}</dd></div></dl>`}<div class="acts"><button type="button" class="btn quiet" id="print">Print statement</button>${p.home ? `<a class="more" href="${esc(href('home:' + p.home))}">See the house</a>` : ''}<a class="more" href="${href('paying')}">Payment help</a></div></section></div></section>`;
  $('#print').onclick = () => print();
  const pick = $('#ways') && picker($('#ways'), ways, p.chosen, () => ({ amount: next, cur: p.currency, ref: p.ref }));
  const f = $('#sent');
  f?.addEventListener('submit', async e => {
    e.preventDefault(); const b = Object.fromEntries(new FormData(f)), err = $('.err', f), btn = $('.btn', f); err.textContent = '';
    if (!(+b.amount > 0)) { err.textContent = 'Please enter the amount you sent.'; return $('#n-amount').focus(); }
    if (!b.date) { err.textContent = 'Please choose the date you sent it.'; return $('#n-date').focus(); }
    btn.disabled = true;
    try { show(main, token, await store.notice(token, { ...b, method: pick?.now().way || '' })); toast('Thank you. We will confirm it when it arrives.'); $('.waiting').scrollIntoView({ block: 'center' }); } catch (x) { err.textContent = `${x.message} You can also call ${state.settings.phone}.`; btn.disabled = false; }
  });
}
