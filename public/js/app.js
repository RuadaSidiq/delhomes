import { state, store, hasServer } from './store.js';
import { $, $$, esc, money, shortMoney, count, plural, day, localDate, STATUS, STAGE, href, route, deep, plate, img, facts, toast, saved, rough, place, town } from './util.js';
import { autoTitle, autoText } from './describe.js';
import { buying, paying, buy, mine, stepList } from './buy.js';

const main = $('#main');
const S = () => state.settings;
const live = () => state.homes.filter(h => h.status === 'sale' || h.status === 'offer').sort((a, b) => a.listed < b.listed ? 1 : -1);
const soldOnes = () => state.homes.filter(h => h.status === 'sold').sort((a, b) => a.listed < b.listed ? 1 : -1);
const find = id => state.homes.find(h => h.id === id);
const uniq = k => [...new Set(live().map(h => h[k]))].filter(Boolean).sort();
const link = (r, inner, cls = '') => `<a href="${esc(href(r))}"${cls && ` class="${cls}"`}>${inner}</a>`;

const FAQ = `<details open><summary>How do I ask for a viewing?</summary><p>Open the house you like, choose a day and a time of day, and send the form. You will hear back by phone or email to settle the exact time.</p></details>
    <details><summary>Who will I be dealing with?</summary><p>Us, the agents, from the first viewing to the keys. We have already agreed everything with the seller, so you never need to contact them.</p></details>
    <details><summary>What does “under offer” mean?</summary><p>The seller has accepted an offer but nothing is signed yet. You can still view the house and leave your details in case the sale falls through.</p></details>
    <details><summary>Should I bring anything?</summary><p>A tape measure, your questions and anyone who will be living there. If you are borrowing, a letter from your lender helps when you are ready to make an offer.</p></details>`;

/* ---------- filters, shared by the front page sentence and the homes page ---------- */
const blank = () => ({ style: '', country: '', city: '', beds: '', max: '', sort: 'new', q: '' });
let filter = blank();
const CAPS = [500000, 750000, 1000000, 1500000, 2000000, 3000000];
const worth = h => rough(h.price, h.currency), metres = h => (h.unit || S().areaUnit) === 'm²' ? h.sqft : h.sqft * .0929;
const match = f => {
  // Sold houses stay in the list, after the ones that can still be bought.
  const l = [...live(), ...soldOnes()].filter(h => (!f.style || h.style === f.style) && (!f.country || h.country === f.country) && (!f.city || h.city === f.city) && (!f.beds || h.beds >= +f.beds) && (!f.max || rough(h.price, h.currency) <= rough(+f.max))
    && (!f.q || `${h.number} ${h.street} ${place(h)} ${h.style} ${h.headline} ${h.features.join(' ')}`.toLowerCase().includes(f.q.toLowerCase().trim())));
  const sort = f.sort === 'low' ? l.sort((a, b) => worth(a) - worth(b)) : f.sort === 'high' ? l.sort((a, b) => worth(b) - worth(a)) : f.sort === 'size' ? l.sort((a, b) => metres(b) - metres(a)) : l;
  return [...sort.filter(h => h.status !== 'sold'), ...sort.filter(h => h.status === 'sold')];
};
const opts = (list, sel) => list.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(sel) ? ' selected' : ''}>${esc(t)}</option>`).join('');
const fields = f => ({
  style: opts([['', 'any house'], ...uniq('style').map(s => [s, s.toLowerCase()])], f.style),
  country: opts([['', 'any country'], ...uniq('country').map(s => [s, s])], f.country),
  city: opts([['', 'any city'], ...[...new Set(live().filter(h => !f.country || h.country === f.country).map(h => h.city))].filter(Boolean).sort().map(s => [s, s])], f.city),
  beds: opts([['', 'any number of'], ...[1, 2, 3, 4, 5, 6].map(n => [n, `${n} or more`])], f.beds),
  max: opts([['', 'any price'], ...CAPS.map(n => [n, shortMoney(n)])], f.max),
});
function readQuery() { if (!hasServer) return; const q = new URLSearchParams(location.search); filter = blank(); for (const k in filter) if (q.get(k)) filter[k] = q.get(k); }
function writeQuery() { if (!hasServer) return; const q = new URLSearchParams(Object.entries(filter).filter(([k, v]) => v && !(k === 'sort' && v === 'new'))); history.replaceState(null, '', '/homes' + (q.size ? '?' + q : '')); }

/* ---------- pieces ---------- */
const soldBy = () => `Sold by ${esc(S().name)}`;
const statusTag = h => { const t = h.status !== 'sale' && STATUS[h.status]; return !t ? '' : `<span class="tag${h.status === 'sold' ? ' sold' : ''}">${h.status === 'sold' ? soldBy() : t}</span>`; };
const saveBtn = (h, label) => `<button class="save" type="button" data-save="${esc(h.id)}" aria-pressed="${saved.has(h.id)}" aria-label="Save ${esc(h.number)} ${esc(h.street)}"><svg viewBox="0 0 16 20" aria-hidden="true"><path d="M2 1.5h12v16.2l-6-4.4-6 4.4z"/></svg>${label ? `<span>${saved.has(h.id) ? 'Saved' : 'Save'}</span>` : ''}</button>`;
const CARD = '(max-width:620px) 100vw, (max-width:1000px) 50vw, 33vw';
const tile = (h, sizes) => `<article class="tile"><a href="${esc(href('home:' + h.id))}"><div class="pic">${img(h.photos[0], sizes)}</div>
  <div class="cap">${plate(h)}<div><h3>${esc(h.street)}</h3><p>${esc(town(h))}</p></div><div class="r"><strong>${money(h.price, h.currency)}</strong><p>${facts(h)}</p></div></div></a>${statusTag(h)}${saveBtn(h)}</article>`;

function chrome(r) {
  const n = r.split(':')[0], isAdmin = n.startsWith('admin'), s = S();
  document.body.classList.toggle('admin', isAdmin);
  const logo = c => s.name === 'Delhomes' ? `<img src="brand/delhomes${c}.svg" alt="Delhomes, home" width="930" height="210">` : `<b>${esc(s.name)}</b>`;
  const cur = k => (k === n || (k === 'homes' && /^(home|buy)$/.test(n))) ? ' aria-current="page"' : '';
  const k = saved.all().filter(id => find(id)).length;
  $('#top').innerHTML = isAdmin ? '' : `<header class="top"><a class="logo" href="${href('')}">${logo('')}</a>
    <button type="button" class="menu" aria-expanded="false" aria-controls="nav">Menu</button>
    <nav id="nav" aria-label="Main"><a href="${href('homes')}"${cur('homes')}>Homes for sale</a><a href="${href('buying')}"${cur('buying')}>How to buy</a><a href="${href('paying')}"${cur('paying')}>How to pay</a><a href="${href('sold')}"${cur('sold')}>Sold</a><a href="${href('saved')}"${cur('saved')}>Saved${k ? ` <span class="n">${k}</span>` : ''}</a><a href="${href('contact')}"${cur('contact')}>Contact</a><a class="navtel" href="tel:${esc(s.phone.replace(/[^\d+]/g, ''))}">Call ${esc(s.phone)}</a></nav>
    <a class="tel" href="tel:${esc(s.phone.replace(/[^\d+]/g, ''))}">${esc(s.phone)}</a></header>`;
  $('.menu')?.addEventListener('click', e => { const on = $('.top').classList.toggle('open'); e.target.setAttribute('aria-expanded', on); e.target.textContent = on ? 'Close' : 'Menu'; });
  $('#foot').innerHTML = isAdmin ? '' : `<footer class="foot"><a class="logo" href="${href('')}">${logo('-white')}</a>
    <address>${esc(s.address)}<br>${esc(s.hours)}</address>
    <p><a href="tel:${esc(s.phone.replace(/[^\d+]/g, ''))}">${esc(s.phone)}</a><br><a href="mailto:${esc(s.email)}">${esc(s.email)}</a></p>
    <ul>${uniq('country').map(a => `<li><a href="${href('homes')}" data-country="${esc(a)}">${esc(a)}</a></li>`).join('')}</ul>
    <small>© ${new Date().getFullYear()} ${esc(s.name)}. Details are given in good faith and should be checked before you commit to buy. <a href="${href('admin')}">Agent sign in</a></small></footer>`;
}

/* ---------- front page ---------- */
function start() {
  const all = live(); if (!all.length) return void (main.innerHTML = `<section class="empty wrap"><h1>No houses are listed right now</h1><p>Call ${esc(S().phone)} to hear what is coming up.</p></section>`);
  const pick = (id, not) => { const h = find(id); return h && all.includes(h) ? h : all.find(x => x !== not); };
  const hero = pick(S().hero), feat = pick(S().feature, hero);
  const fresh = all.filter(h => h !== hero && h !== feat).slice(0, 6), f = fields(blank());
  const small = all.filter(h => worth(h) < 900000 && !fresh.includes(h) && h !== hero && h !== feat).sort((a, b) => worth(a) - worth(b)).slice(0, 9);
  const lands = uniq('country').map(c => { const l = all.filter(h => h.country === c); return [c, l.length, [...new Set(l.map(h => h.city))].filter(Boolean)]; }).sort((a, b) => b[1] - a[1]);
  const porch = all.find(h => h.id === '72-marlowe-street')?.photos[1] || all.at(-1).photos[0];
  main.innerHTML = `
  <section class="hero"><div class="lede"><ul class="lands">${lands.slice(0, 6).map(([c]) => `<li><a href="${href('homes')}" data-country="${esc(c)}">${esc(c)}</a></li>`).join('')}</ul><div><h1>${esc(S().intro)}</h1><p class="go">${link('homes', 'See the houses', 'btn')}${link('buying', 'How to buy', 'btn quiet')}</p></div></div>
    <a class="shot" href="${esc(href('home:' + hero.id))}">${img(hero.photos[0], '(max-width:800px) 100vw, 76vw', 'fetchpriority="high"')}<span class="on">${plate(hero)}<span>${esc(hero.street)}, ${esc(hero.city || hero.area)}<br>${money(hero.price, hero.currency)}</span></span>${statusTag(hero)}</a></section>
  ${fresh.length ? `<section class="wrap showcase"><div class="head"><h2>Houses for sale</h2>${link('homes', 'View all houses', 'btn caps')}</div>
    <div class="grid">${fresh.map(h => tile(h, CARD)).join('')}</div><p class="morebtn">${link('homes', 'View all houses', 'btn quiet caps')}</p></section>` : ''}
  <form class="sentence" id="sentence"><p>Show me <label><span class="vh">Type of house</span><select id="s-style" name="style">${f.style}</select></label> in <label><span class="vh">Country</span><select id="s-country" name="country">${f.country}</select></label> with <label><span class="vh">Bedrooms</span><select id="s-beds" name="beds">${f.beds}</select></label> bedrooms, up to <label><span class="vh">Highest price</span><select id="s-max" name="max">${f.max}</select></label>.</p><button class="btn white" type="submit">See the houses</button></form>

  ${feat && feat !== hero ? `<section class="feature"><a class="one" href="${esc(href('home:' + feat.id))}" tabindex="-1" aria-hidden="true">${img(feat.photos[2] || feat.photos[0], '(max-width:800px) 100vw, 60vw')}</a>
    <div class="words">${plate(feat)}<h2>${esc(feat.headline || autoTitle(feat))}</h2><p>${esc((feat.text || autoText(feat, S().areaUnit)).split('\n')[0])}</p><p class="price">${esc(feat.street)}, ${esc(town(feat))}<br>${money(feat.price, feat.currency)}</p>${link('home:' + feat.id, 'See the house', 'btn')}</div>
    ${feat.photos[3] ? `<figure class="two">${img(feat.photos[3], '(max-width:800px) 60vw, 25vw')}</figure>` : ''}<figure class="three">${img(feat.photos[0], '(max-width:800px) 100vw, 40vw')}</figure></section>` : ''}

  <section class="areas wrap"><h2>By country</h2><ul>${lands.map(([c, , cities]) => `<li><a href="${href('homes')}" data-country="${esc(c)}"><b>${esc(c)}</b><span>${esc(cities.slice(0, 6).join(', '))}${cities.length > 6 ? ' and more' : ''}</span></a></li>`).join('')}</ul></section>

  ${small.length > 2 ? `<section class="strip"><div class="head wrap"><h2>Under ${shortMoney(900000)}</h2><div class="arrows"><button type="button" data-by="-1" aria-label="Previous homes">${arrow(1)}</button><button type="button" data-by="1" aria-label="More homes">${arrow()}</button></div></div>
    <div class="run" tabindex="0" aria-label="Homes under ${shortMoney(900000)}">${small.map(h => `<a href="${esc(href('home:' + h.id))}">${img(h.photos[0], '480px')}<span class="cap">${plate(h)}<span><b>${esc(h.street)}, ${esc(h.city || h.area)}</b><br>${money(h.price, h.currency)}</span></span></a>`).join('')}</div></section>` : ''}

  <section class="wrap how"><h2>How buying works</h2>${stepList()}</section>
  <section class="visit"><div class="pic">${img(porch, CARD)}</div><div class="qa"><h2>Seeing a house in person</h2>
    ${FAQ}
    ${link('contact', 'Ask something else', 'more')}</div></section>`;

  const form = $('#sentence');
  const read = () => ({ ...blank(), ...Object.fromEntries(new FormData(form)) });
  const size = () => $$('select', form).forEach(s => { const c = document.createElement('canvas').getContext('2d'); c.font = getComputedStyle(s).font; s.style.width = Math.ceil(c.measureText(s.selectedOptions[0].text).width) + 30 + 'px'; });
  size(); document.fonts?.ready.then(size);
  form.addEventListener('change', () => { size(); const n = match(read()).length; $('button', form).textContent = n ? 'See the houses' : 'Nothing matches yet'; $('button', form).disabled = !n; });
  form.addEventListener('submit', e => { e.preventDefault(); filter = read(); go('homes', true); });
  const run = $('.run'); if (run) { $$('.arrows button').forEach(b => b.onclick = () => run.scrollBy({ left: b.dataset.by * run.clientWidth * .7, behavior: 'smooth' })); keys(run); }
}
const arrow = back => `<svg viewBox="0 0 24 24" aria-hidden="true"${back ? ' style="transform:scaleX(-1)"' : ''}><path d="M4 12h15M13 6l6 6-6 6"/></svg>`;
const keys = el => el.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); el.scrollBy({ left: d * el.clientWidth * .6, behavior: 'smooth' }); } });

/* ---------- homes for sale ---------- */
const STEP = 24; let shown = STEP;
function homes() {
  const f = fields(filter);
  main.innerHTML = `<section class="wrap listing"><h1 id="tally"></h1>
  <form class="bar" id="bar" role="search"><label class="q">Search<input id="f-q" name="q" type="search" placeholder="Street, city or “pool”" value="${esc(filter.q)}"></label><button type="button" class="btn quiet filt" aria-expanded="false">Filters</button>
    <label>Type<select id="f-style" name="style">${f.style}</select></label><label>Country<select id="f-country" name="country">${f.country}</select></label><label>City<select id="f-city" name="city">${f.city}</select></label><label>Bedrooms<select id="f-beds" name="beds">${f.beds.replace('any number of', 'any')}</select></label><label>Up to<select id="f-max" name="max">${f.max}</select></label>
    <label>Order<select id="f-sort" name="sort">${opts([['new', 'newest first'], ['low', 'lowest price'], ['high', 'highest price'], ['size', 'largest']], filter.sort)}</select></label></form><div id="results"></div></section>`;
  const draw = () => {
    const l = match(filter), any = Object.entries(filter).some(([k, v]) => v && k !== 'sort');
    $('#tally').textContent = l.length ? `Homes for sale${filter.city || filter.country ? ' in ' + (filter.city || filter.country) : ''}` : 'No homes match that';
    $('#results').innerHTML = l.length ? `<div class="grid">${l.slice(0, shown).map(h => tile(h, CARD)).join('')}</div>${l.length > shown ? '<p class="morebtn"><button type="button" class="btn quiet" id="moreh">Show more houses</button></p>' : ''}` : `<div class="empty"><p>Try a higher price or another country. New houses are added most weeks.</p></div>`;
    if (any) $('#results').insertAdjacentHTML('afterbegin', '<button type="button" class="clear">Clear filters</button>');
    $('#moreh')?.addEventListener('click', () => { const at = shown; shown += STEP; draw(); $$('#results .tile a')[at]?.focus({ preventScroll: true }); });
    $('.clear')?.addEventListener('click', () => { filter = blank(); shown = STEP; writeQuery(); homes(); });
  };
  $('#bar').addEventListener('input', e => { shown = STEP; filter = { ...filter, ...Object.fromEntries(new FormData($('#bar'))) }; if (e.target.name === 'country') { filter.city = ''; $('#f-city').innerHTML = fields(filter).city; } writeQuery(); draw(); });
  $('.filt').onclick = e => { const on = $('#bar').classList.toggle('open'); e.target.setAttribute('aria-expanded', on); e.target.textContent = on ? 'Hide filters' : 'Filters'; };
  $('#bar').addEventListener('submit', e => e.preventDefault());
  draw();
}

function savedPage() {
  const l = saved.all().map(find).filter(h => h && h.status !== 'draft');
  main.innerHTML = `<section class="wrap listing"><h1>${l.length ? 'Homes you saved' : 'Nothing saved yet'}</h1>${l.length ? `<p class="sub">Kept in this browser only.</p><div class="grid">${l.map(h => tile(h, CARD)).join('')}</div>` : `<div class="empty"><p>Use the bookmark on any house to keep it here while you decide.</p>${link('homes', 'Look through the homes', 'btn')}</div>`}</section>`;
}

function sold() {
  const l = soldOnes();
  main.innerHTML = `<section class="wrap soldlist"><h1>Sold</h1><p class="sub">Past houses stay here as a record of what sold and the last asking price.</p>${l.length ? `<ul>${l.map(h => `<li><a href="${esc(href('home:' + h.id))}"><div class="pic">${img(h.photos[0], '(max-width:800px) 40vw, 24vw')}</div>${plate(h)}<div class="a"><h2>${esc(h.street)}</h2><p>${esc(town(h))}</p><p>${facts(h)}</p><p class="soldby">${soldBy()}</p></div><p class="h">${esc(h.headline)}</p><p class="p">${money(h.price, h.currency)}<br><span>Listed ${day(h.listed, { month: 'long', year: 'numeric' })}</span></p></a></li>`).join('')}</ul>` : '<p>No sales recorded yet.</p>'}</section>`;
}

/* ---------- one house ---------- */
// Who bought it and how much is paid. Only for a house that is sold or under offer.
async function buyers(h) {
  const box = $('#deal'); if (!box) return; let l = [];
  try { l = (await store.house(h.id)).buyers; } catch { /* the page still works without it */ }
  if (!box.isConnected || (h.status !== 'sold' && !l.length)) return;
  box.innerHTML = `<section class="deal"><h2>${h.status === 'sold' ? soldBy() : 'Being purchased'}</h2>${l.map(p => `<dl class="spec"><div><dt>Purchased by</dt><dd>${esc(p.name)}</dd></div><div><dt>Amount paid</dt><dd>${money(p.paid, p.currency)}</dd></div>${p.paid < p.price ? `<div><dt>Left to pay</dt><dd>${money(p.price - p.paid, p.currency)}</dd></div>` : ''}<div><dt>Status</dt><dd>${STAGE[p.stage]}</dd></div></dl>
    ${p.hidden ? `<p class="onlyyou">Only you can see this buyer. ${p.hidden === 'starting' ? 'Visitors see the buyers you add yourself.' : 'Tick “Show the buyer on the house page” in the purchase to show them.'}</p>` : ''}`).join('') || '<p>This house is no longer available. Call us to hear about others like it.</p>'}</section>`;
}
function home(id) {
  const h = find(id); if (!h) return missing();
  const open = h.status === 'sale' || h.status === 'offer';
  const near = live().filter(x => x.id !== h.id).sort((a, b) => ((b.country === h.country) - (a.country === h.country)) || Math.abs(worth(a) - worth(h)) - Math.abs(worth(b) - worth(h))).slice(0, 3);
  const cash = n => money(n, h.currency), unit = h.unit || S().areaUnit, title = [h.number, h.street].filter(Boolean).join(' ');
  const rows = [['City', h.city], ['State or region', h.region !== h.city && h.region], ['Country', h.country], ['Type', h.style], ['Bedrooms', h.beds], ['Bathrooms', h.baths], ['Inside', h.sqft && `${count(h.sqft)} ${unit}`], ['Plot', h.lot], ['Built', h.year], ['Parking', h.parking], ['Heating', h.heating], ['Property tax', h.tax && `${cash(h.tax)} a year`], [`Price per ${unit}`, h.price && h.sqft && cash(Math.round(h.price / h.sqft))], ['Listed', day(h.listed)]].filter(r => r[1]);
  main.innerHTML = `<article class="house">
  <div class="film" tabindex="0" aria-label="Photos of the house">${h.photos.map((p, i) => `<button type="button" data-i="${i}" aria-label="Enlarge: ${esc(p.alt || 'photo ' + (i + 1))}">${img(p, '(max-width:800px) 100vw, 75vw', i ? '' : 'fetchpriority="high"')}</button>`).join('')}</div>
  <div class="filmbar wrap"><p id="shotname">${esc(h.photos[0]?.alt || '')}</p><span id="shotno">1 of ${h.photos.length}</span><div class="arrows"><button type="button" data-by="-1" aria-label="Previous photo">${arrow(1)}</button><button type="button" data-by="1" aria-label="Next photo">${arrow()}</button></div></div>
  <header class="wrap title">${plate(h)}<div><h1>${esc(h.street)}</h1><p>${esc(place(h))}</p></div><div class="ask-price"><strong>${cash(h.price)}</strong><p>${h.status === 'sold' ? soldBy() : STATUS[h.status]}</p>${open ? `<p class="go">${h.status === 'sale' ? link('buy:' + h.id, 'Purchase this house', 'btn') : ''}<button type="button" class="btn quiet" id="toview">${h.status === 'sale' ? 'Ask for a viewing' : 'Register your interest'}</button></p>` : ''}</div></header>
  <div class="wrap body"><div class="story"><h2>${esc(h.headline || autoTitle(h))}</h2>${(h.text || autoText(h, S().areaUnit)).split(/\n+/).map(t => `<p>${esc(t)}</p>`).join('')}
    ${h.features.length ? `<ul class="feat">${h.features.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}
    <div class="tools">${saveBtn(h, true)}<button type="button" class="textbtn" id="copy">Copy link</button></div>${h.status === 'sold' || h.status === 'offer' ? '<div id="deal"></div>' : ''}</div>
    <dl class="spec">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div>
  ${open ? `<div class="act"><section class="view-form" id="viewing"><h2>${h.status === 'offer' ? 'Register your interest' : 'Ask for a viewing'}</h2>${enquiry(h)}</section>
  <section class="cost"><h2>What it might cost a month</h2><form id="calc"><label>Deposit <output id="o-dep"></output><input id="c-dep" type="range" min="0" max="60" step="5" value="20"></label><label>Interest rate <output id="o-rate"></output><input id="c-rate" type="range" min="1" max="12" step="0.1" value="6.5"></label><label>Length of loan <output id="o-yrs"></output><input id="c-yrs" type="range" min="10" max="35" step="5" value="30"></label></form><p class="sum"><strong id="o-sum"></strong> a month</p><p class="note" id="o-note"></p></section></div>` : ''}
  <section class="wrap near"><h2>${near.length && near.every(x => x.country === h.country) ? `More in ${esc(h.country || h.area)}` : 'Other homes'}</h2><div class="grid trio">${near.map(x => tile(x, CARD)).join('')}</div></section>
  ${h.status === 'sale' ? `<div class="buybar"><span><b>${cash(h.price)}</b>${esc(title)}</span>${link('buy:' + h.id, 'Purchase', 'btn')}</div>` : ''}</article>`;
  buyers(h);
  $('#toview')?.addEventListener('click', () => { $('#viewing').scrollIntoView({ behavior: 'smooth' }); $('#e-name').focus({ preventScroll: true }); });

  const film = $('.film'), shots = $$('.film button'); let at = 0;
  const show = i => { at = Math.max(0, Math.min(shots.length - 1, i)); $('#shotname').textContent = h.photos[at]?.alt || ''; $('#shotno').textContent = `${at + 1} of ${shots.length}`; };
  const to = i => { show(i); film.scrollTo({ left: shots[at].offsetLeft - film.offsetLeft, behavior: 'smooth' }); clearTimeout(film.hold); film.hold = setTimeout(() => film.hold = 0, 600); };
  film.addEventListener('scroll', () => { if (film.hold) return; const end = film.scrollLeft + film.clientWidth >= film.scrollWidth - 4; let best = 0; shots.forEach((s, i) => { if (Math.abs(s.offsetLeft - film.scrollLeft) < Math.abs(shots[best].offsetLeft - film.scrollLeft)) best = i; }); if (!(end && at > best)) show(best); }, { passive: true });
  $$('.filmbar .arrows button').forEach(b => b.onclick = () => to(at + +b.dataset.by));
  film.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); to(at + d); } });
  shots.forEach((s, i) => s.onclick = () => lightbox(h, i));
  $('#copy').onclick = async () => { try { await navigator.clipboard.writeText(location.href); toast('Link copied'); } catch { toast('Copying is blocked here. Use the address bar.', true); } };
  if (open) {
    bindEnquiry(h);
    const calc = () => { const d = +$('#c-dep').value, r = +$('#c-rate').value, y = +$('#c-yrs').value, L = h.price * (1 - d / 100), m = r / 1200, n = y * 12, pay = L * m / (1 - (1 + m) ** -n);
      $('#o-dep').textContent = `${d}%, ${cash(Math.round(h.price * d / 100))}`; $('#o-rate').textContent = r.toFixed(1) + '%'; $('#o-yrs').textContent = y + ' years'; $('#o-sum').textContent = cash(Math.round(pay + h.tax / 12));
      $('#o-note').textContent = `${cash(Math.round(pay))} for the loan${h.tax ? ` and ${cash(Math.round(h.tax / 12))} in property tax` : ''}. A guide only. Insurance and fees are extra, and your lender sets the real rate.`; };
    $('#calc').addEventListener('input', calc); calc();
  }
}

function lightbox(h, i) {
  const d = document.createElement('dialog'); d.className = 'box'; d.setAttribute('aria-label', 'Photos');
  d.innerHTML = `<div class="reel">${h.photos.map(p => `<figure><img src="${esc(p.src)}" alt="${esc(p.alt)}"><figcaption>${esc(p.alt)}</figcaption></figure>`).join('')}</div><button class="x" type="button">Close</button><div class="arrows"><button type="button" data-by="-1" aria-label="Previous photo">${arrow(1)}</button><button type="button" data-by="1" aria-label="Next photo">${arrow()}</button></div>`;
  document.body.append(d); d.showModal();
  const reel = $('.reel', d), step = n => reel.scrollBy({ left: n * reel.clientWidth, behavior: 'smooth' });
  reel.scrollTo({ left: i * reel.clientWidth, behavior: 'instant' });
  $('.x', d).onclick = () => d.close(); $$('.arrows button', d).forEach(b => b.onclick = () => step(+b.dataset.by));
  d.addEventListener('keydown', e => { const n = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (n) { e.preventDefault(); step(n); } });
  d.addEventListener('close', () => d.remove());
}

/* ---------- enquiries ---------- */
const enquiry = h => `<form id="enq" class="enq" novalidate>
  <label>Your name<input id="e-name" name="name" autocomplete="name" required></label><label>Email<input id="e-email" name="email" type="email" autocomplete="email" required></label>
  <label>Phone, if you prefer a call<input id="e-phone" name="phone" type="tel" autocomplete="tel"></label>
  ${h ? `<div class="pair"><label>Day<input id="e-day" name="day" type="date" min="${localDate()}"></label><label>Time of day<select id="e-time" name="time"><option value="">Any time</option><option>Morning</option><option>Afternoon</option><option>Early evening</option></select></label></div>` : ''}
  <label class="full">${h ? 'Anything we should know?' : 'Your message'}<textarea id="e-msg" name="message" rows="${h ? 3 : 6}"></textarea></label>
  <label class="hp" aria-hidden="true">Website<input id="e-web" name="website" tabindex="-1" autocomplete="off"></label>
  <p class="err" role="alert"></p><button class="btn" type="submit">${h ? h.status === 'offer' ? 'Send my details' : 'Ask for this viewing' : 'Send message'}</button></form>`;
function bindEnquiry(h) {
  const f = $('#enq');
  f.addEventListener('submit', async e => {
    e.preventDefault(); const b = Object.fromEntries(new FormData(f)), err = $('.err', f), btn = $('button', f); err.textContent = '';
    if (!b.name.trim()) { err.textContent = 'Please add your name.'; return $('#e-name').focus(); }
    if (!/^\S+@\S+\.\S+$/.test(b.email.trim())) { err.textContent = 'That email address doesn’t look complete.'; return $('#e-email').focus(); }
    if (!h && !b.message.trim()) { err.textContent = 'Please write a message.'; return $('#e-msg').focus(); }
    btn.disabled = true;
    try { await store.enquire({ ...b, home: h?.id || '' }); f.outerHTML = `<div class="sent" role="status"><p><strong>Thank you, ${esc(b.name.trim().split(' ')[0])}. Your message is in.</strong></p><p>The reply will go to ${esc(b.email.trim())}.</p></div>`; }
    catch (x) { err.textContent = `${x.message} You can also call ${S().phone}.`; btn.disabled = false; }
  });
}
function contact() {
  const s = S(); const pic = live().find(h => h.id === '112-orchard-street')?.photos[0] || live()[0]?.photos[0];
  main.innerHTML = `<section class="contact"><div class="say"><h1>Call, write or come by</h1><dl><dt>Phone</dt><dd><a href="tel:${esc(s.phone.replace(/[^\d+]/g, ''))}">${esc(s.phone)}</a></dd><dt>Email</dt><dd><a href="mailto:${esc(s.email)}">${esc(s.email)}</a></dd><dt>Office</dt><dd>${esc(s.address)}</dd><dt>Hours</dt><dd>${esc(s.hours)}</dd></dl></div>
  <div class="write"><h2>Send a message</h2>${enquiry()}</div><div class="pic">${img(pic, '(max-width:800px) 100vw, 40vw')}</div></section>`;
  bindEnquiry();
}
const missing = () => { main.innerHTML = `<section class="empty wrap"><h1>There’s no page at this address</h1><p>The house may have been taken off the list.</p>${link('homes', 'See what is for sale', 'btn')}</section>`; };

/* ---------- routing ---------- */
const TITLES = { '': '', homes: 'Homes for sale', sold: 'Sold', saved: 'Saved homes', contact: 'Contact', buying: 'How to buy', paying: 'How to pay', purchase: 'Your purchase' };
let last, guard;
export const setGuard = f => guard = f;
async function draw(keep) {
  const r = route(), [n, id] = r.split(':');
  chrome(r);
  if (n.startsWith('admin')) { main.innerHTML = '<p class="loading">Opening the admin</p>'; await store.ready; const m = await import('./admin.js'); if (route() !== r) return; m.admin(n, id, main); }
  else ({ '': start, homes, sold, saved: savedPage, contact, home: () => home(id), buying: () => buying(main, FAQ), paying: () => paying(main), buy: () => { const h = find(id); h ? buy(main, h) : missing(); }, purchase: () => mine(main, id) }[n] || missing)();
  document.body.classList.toggle('has-bar', !!$('.buybar'));
  const h = /^(home|buy)$/.test(n) && find(id), t = h ? `${h.number} ${h.street}, ${h.city || h.area}` : n.startsWith('admin') ? 'Admin' : TITLES[n] ?? 'Page not found';
  if (hasServer) document.title = t ? `${t} | ${S().name}` : `${S().name}, houses for sale`;
  if (!keep && r !== last) { scrollTo({ top: 0, behavior: 'instant' }); if (last !== undefined) main.focus({ preventScroll: true }); }
  last = r;
}
export async function go(r, keepFilter) {
  if (guard && !(await guard())) return; guard = null;
  if (r === 'homes') { shown = STEP; if (!keepFilter) filter = blank(); }
  if (hasServer) { history.pushState(null, '', href(r)); if (r === 'homes') writeQuery(); draw(); }
  else if (location.hash === href(r)) draw(); else location.hash = href(r);
}
addEventListener('popstate', async () => { if (!hasServer) return; if (guard && !(await guard())) return history.pushState(null, '', href(last)); guard = null; if (route() === 'homes') readQuery(); draw(); });
addEventListener('hashchange', () => { if (!hasServer && location.hash !== '#main' && route() !== last) { guard = null; draw(); } });
document.addEventListener('click', e => {
  const s = e.target.closest('[data-save]');
  if (s) { const on = saved.toggle(s.dataset.save); $$(`[data-save="${s.dataset.save}"]`).forEach(b => { b.setAttribute('aria-pressed', on); const t = $('span', b); if (t) t.textContent = on ? 'Saved' : 'Save'; }); toast(on ? 'Saved to your list' : 'Removed from your list'); chrome(route()); return; }
  const a = e.target.closest('a[href]'); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target) return;
  const u = a.getAttribute('href');
  if (u === '#main') { e.preventDefault(); return main.focus(); }
  if (hasServer ? u.startsWith('/') : u.startsWith('#')) {
    e.preventDefault(); if (a.dataset.country) filter = { ...blank(), country: a.dataset.country };
    const back = hasServer ? new URL(u, location.origin).pathname : u;
    const r = nameOf(back); go(r, !!a.dataset.country);
  }
});
function nameOf(u) {
  if (!hasServer) { const h = u.slice(1), m = /^(home|buy|admin-edit)-(.+)$/.exec(h); return m ? `${m[1]}:${m[2]}` : h === 'start' ? '' : h; }
  return deep(u) || (u === '/' ? '' : u.slice(1).replace('/', '-'));
}
readQuery();
store.start(() => { if (!/^(admin|buy|purchase)/.test(route()) && !$('#enq')?.contains(document.activeElement)) draw(true); }).then(() => draw(), () => { main.innerHTML = '<section class="empty wrap"><h1>The houses didn’t load</h1><p>Check your connection and refresh the page.</p></section>'; });
