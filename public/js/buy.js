// The Purchase form, a buyer's private page, and the "How to buy" page.
import { state, store } from './store.js';
import { $, esc, money, day, href, plate, img, isSample, place, facts, STAGE, sums, toast } from './util.js';

const tel = () => state.settings.phone.replace(/[^\d+]/g, '');
const steps = () => (state.settings.steps || '').split(/\n+/).map(s => s.trim()).filter(Boolean).map(s => { const i = s.indexOf('. '); return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + 2)]; });
export const stepList = () => `<ol class="steps">${steps().map(([a, b], i) => `<li><span class="plate" aria-hidden="true">${i + 1}</span><div><h3>${esc(a)}</h3><p>${esc(b)}</p></div></li>`).join('')}</ol>`;

export function buying(main, faq) {
  main.innerHTML = `<section class="wrap buying"><div class="intro"><h1>How to buy</h1><p class="sub">From first look to keys, wherever you are buying from.</p><a class="btn" href="${href('homes')}">See the houses</a></div>${stepList()}</section>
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
    <div><h1>Purchase this house</h1>${sample ? '<p class="notice"><strong>Sample listing.</strong> This page shows how a purchase works. The house isn’t real, so the form can’t be sent.</p>' : ''}
    ${open ? `<p class="sub">Send your details to start. Nothing is charged here and you are not committed to anything. We reply to agree the price, the dates and how to pay.</p>
    <form id="buy" class="enq" novalidate><label>Full name<input id="b-name" name="name" autocomplete="name"></label><label>Email<input id="b-email" name="email" type="email" autocomplete="email"></label>
      <label>Phone, with country code<input id="b-phone" name="phone" type="tel" autocomplete="tel" placeholder="+1 555 014 0000"></label><label>Where you live<input id="b-address" name="address" autocomplete="country-name" placeholder="City and country"></label>
      <label>Your offer, ${esc(h.currency || state.settings.currency)}<input id="b-price" name="price" type="number" inputmode="decimal" min="0" value="${h.price}"></label><label>How you plan to pay<select id="b-method" name="method"><option>Bank transfer</option><option>Mortgage</option><option>Part mortgage, part cash</option><option>In stages</option><option>Not sure yet</option></select></label>
      <label class="full">Anything we should know?<textarea id="b-msg" name="message" rows="3"></textarea></label><label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
      <p class="err" role="alert"></p><button class="btn" type="submit"${sample ? ' disabled' : ''}>Send purchase request</button></form>` : `<p class="sub">This house is ${h.status === 'offer' ? 'under offer' : 'sold'}, so it can’t be purchased at the moment.</p><a class="btn" href="${href('homes')}">See other houses</a>`}</div></section>`;
  const f = $('#buy');
  f?.addEventListener('submit', async e => {
    e.preventDefault(); if (sample) return; const b = Object.fromEntries(new FormData(f)), err = $('.err', f), btn = $('.btn', f); err.textContent = '';
    if (!b.name.trim()) { err.textContent = 'Please add your name.'; return $('#b-name').focus(); }
    if (!/^\S+@\S+\.\S+$/.test(b.email.trim())) { err.textContent = 'That email address doesn’t look complete.'; return $('#b-email').focus(); }
    btn.disabled = true;
    try {
      const { token } = await store.requestPurchase({ ...b, home: h.id });
      const link = token ? new URL(href('purchase:' + token), location.href).href : '';
      f.previousElementSibling.remove();
      f.outerHTML = `<div class="sent" role="status"><p><strong>Your request is in.</strong></p><p>We will reply to ${esc(b.email.trim())}.</p>${link ? `<p>This private page will show the price, your payments and what is left. Save the link now, because it is only shown here.</p><p class="linkbox">${esc(link)}</p><p><button type="button" class="btn quiet" id="copylink">Copy link</button> <a class="btn" href="${esc(href('purchase:' + token))}">Open your page</a></p>` : ''}</div>`;
      $('#copylink')?.addEventListener('click', () => copy(link)); scrollTo({ top: 0 });
    } catch (x) { err.textContent = `${x.message} You can also call ${state.settings.phone}.`; btn.disabled = false; }
  });
}
export const copy = async t => { try { await navigator.clipboard.writeText(t); toast('Link copied'); } catch { toast('Copying is blocked here. Select the link and copy it.', true); } };

export const bar = p => { const { paid, pct } = sums(p); return `<div class="meter" role="img" aria-label="${pct}% paid"><span style="width:${pct}%"></span></div>`; };
export const paidTable = p => p.payments.length ? `<ul class="paid">${[...p.payments].sort((a, b) => a.date < b.date ? 1 : -1).map(x => `<li><span>${day(x.date) || 'No date'}<i>${esc([x.ref, x.method].filter(Boolean).join(', '))}</i></span><b>${money(x.amount, p.currency)}</b></li>`).join('')}</ul>` : '<p class="hint">No payments recorded yet.</p>';

export async function mine(main, token) {
  main.innerHTML = '<p class="loading">Opening your purchase</p>'; let p;
  try { p = await store.purchase(token); } catch (e) { return void (main.innerHTML = `<section class="empty wrap"><h1>We can’t open this purchase</h1><p>${esc(e.message)} Check the link, or call ${esc(state.settings.phone)}.</p></section>`); }
  const { paid, left, pct } = sums(p), a = p.account, over = p.stage === 'cancelled', row = (k, v) => v ? `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>` : '';
  main.innerHTML = `<section class="wrap mine">${p.sample ? '<p class="notice"><strong>Sample purchase.</strong> This is what a buyer sees on their private page. The names and amounts are made up.</p>' : ''}
    <header><p class="sub">${esc(p.name)}</p><h1>${esc(p.title)}</h1><p class="stage ${p.stage}">${STAGE[p.stage]}</p></header>
    <dl class="totals"><div><dt>Price</dt><dd>${money(p.price, p.currency)}</dd></div><div><dt>Paid</dt><dd>${money(paid, p.currency)}</dd></div><div><dt>Left to pay</dt><dd>${money(left, p.currency)}</dd></div></dl>${bar(p)}<p class="hint">${pct}% paid</p>
    ${p.message ? `<p class="say2">${esc(p.message)}</p>` : ''}
    <div class="two-col"><section><h2>Payments</h2>${paidTable(p)}</section><section><h2>Next payment</h2>${over ? '<p>This purchase was cancelled. Please don’t send any money.</p>' : left <= 0 && p.price ? '<p>Everything is paid. Thank you.</p>' : p.dueDate || p.dueAmount ? `<p class="big">${p.dueAmount ? money(p.dueAmount, p.currency) : ''}</p><p>${p.dueDate ? 'Due ' + day(p.dueDate) : ''}</p>` : '<p>We will agree the next payment with you first.</p>'}
      ${a ? `<h3>Pay into this account</h3><dl class="spec">${row('Name', a.holder)}${row('Bank', a.bank)}${row('Account or IBAN', a.number)}${row('Sort, routing or BSB', a.code)}${row('SWIFT or BIC', a.swift)}${row('Currency', a.currency)}</dl>${a.note ? `<p class="hint">${esc(a.note)}</p>` : ''}
      <p class="notice"><strong>Call before you pay.</strong> Check these details with us on <a href="tel:${esc(tel())}">${esc(state.settings.phone)}</a>. We never change bank details by email or text.</p>` : over ? '' : '<p class="hint">Payment details appear here once everything is agreed. Don’t pay anyone who sends you bank details another way.</p>'}</section></div>
    <p>${p.home ? `<a class="more" href="${esc(href('home:' + p.home))}">See the house</a>` : ''}</p></section>`;
}
