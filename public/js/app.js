import { state, store, hasServer } from './store.js';
import { $, $$, esc, money, shortMoney, count, plural, day, localDate, STATUS, href, route, plate, img, facts, toast, saved } from './util.js';

const main = $('#main');
const S = () => state.settings;
const live = () => state.homes.filter(h => h.status === 'sale' || h.status === 'offer').sort((a, b) => a.listed < b.listed ? 1 : -1);
const find = id => state.homes.find(h => h.id === id);
const uniq = k => [...new Set(live().map(h => h[k]))].filter(Boolean).sort();
const link = (r, inner, cls = '') => `<a href="${esc(href(r))}"${cls && ` class="${cls}"`}>${inner}</a>`;

/* ---------- filters, shared by the front page sentence and the homes page ---------- */
const blank = () => ({ style: '', area: '', beds: '', max: '', sort: 'new', q: '' });
let filter = blank();
const CAPS = [500000, 750000, 1000000, 1500000, 2000000, 3000000];
const match = f => {
  const l = live().filter(h => (!f.style || h.style === f.style) && (!f.area || h.area === f.area) && (!f.beds || h.beds >= +f.beds) && (!f.max || h.price <= +f.max)
    && (!f.q || `${h.number} ${h.street} ${h.area} ${h.style} ${h.headline} ${h.features.join(' ')}`.toLowerCase().includes(f.q.toLowerCase().trim())));
  return f.sort === 'low' ? l.sort((a, b) => a.price - b.price) : f.sort === 'high' ? l.sort((a, b) => b.price - a.price) : f.sort === 'size' ? l.sort((a, b) => b.sqft - a.sqft) : l;
};
const opts = (list, sel) => list.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(sel) ? ' selected' : ''}>${esc(t)}</option>`).join('');
const fields = f => ({
  style: opts([['', 'any house'], ...uniq('style').map(s => [s, s.toLowerCase()])], f.style),
  area: opts([['', 'any area'], ...uniq('area').map(s => [s, s])], f.area),
  beds: opts([['', 'any number of'], ...[1, 2, 3, 4, 5, 6].map(n => [n, `${n} or more`])], f.beds),
  max: opts([['', 'any price'], ...CAPS.map(n => [n, shortMoney(n)])], f.max),
});
function readQuery() { if (!hasServer) return; const q = new URLSearchParams(location.search); filter = blank(); for (const k in filter) if (q.get(k)) filter[k] = q.get(k); }
function writeQuery() { if (!hasServer) return; const q = new URLSearchParams(Object.entries(filter).filter(([k, v]) => v && !(k === 'sort' && v === 'new'))); history.replaceState(null, '', '/homes' + (q.size ? '?' + q : '')); }

/* ---------- pieces ---------- */
const statusTag = h => h.status === 'offer' ? '<span class="tag">Under offer</span>' : h.status === 'sold' ? '<span class="tag sold">Sold</span>' : h.status === 'draft' ? '<span class="tag">Draft</span>' : '';
const saveBtn = (h, label) => `<button class="save" type="button" data-save="${esc(h.id)}" aria-pressed="${saved.has(h.id)}" aria-label="Save ${esc(h.number)} ${esc(h.street)}"><svg viewBox="0 0 16 20" aria-hidden="true"><path d="M2 1.5h12v16.2l-6-4.4-6 4.4z"/></svg>${label ? `<span>${saved.has(h.id) ? 'Saved' : 'Save'}</span>` : ''}</button>`;
const tile = (h, sizes) => `<article class="tile"><a href="${esc(href('home:' + h.id))}"><div class="pic">${img(h.photos[0], sizes)}</div>
  <div class="cap">${plate(h)}<div><h3>${esc(h.street)}</h3><p>${esc(h.area)}</p></div><div class="r"><strong>${money(h.price)}</strong><p>${facts(h)}</p></div></div></a>${statusTag(h)}${saveBtn(h)}</article>`;

function chrome(r) {
  const n = r.split(':')[0], isAdmin = n.startsWith('admin'), s = S();
  document.body.classList.toggle('admin', isAdmin);
  const logo = c => s.name === 'Delhomes' ? `<img src="brand/delhomes${c}.svg" alt="Delhomes, home" width="930" height="210">` : `<b>${esc(s.name)}</b>`;
  const cur = k => (k === n || (k === 'homes' && n === 'home')) ? ' aria-current="page"' : '';
  const k = saved.all().filter(id => find(id)).length;
  $('#top').innerHTML = isAdmin ? '' : `<header class="top"><a class="logo" href="${href('')}">${logo('')}</a>
    <nav aria-label="Main"><a href="${href('homes')}"${cur('homes')}>Homes for sale</a><a href="${href('sold')}"${cur('sold')}>Sold</a><a href="${href('saved')}"${cur('saved')}>Saved${k ? ` <span class="n">${k}</span>` : ''}</a><a href="${href('contact')}"${cur('contact')}>Contact</a></nav>
    <a class="tel" href="tel:${esc(s.phone.replace(/[^\d+]/g, ''))}">${esc(s.phone)}</a></header>`;
  $('#foot').innerHTML = isAdmin ? '' : `<footer class="foot"><a class="logo" href="${href('')}">${logo('-white')}</a>
    <address>${esc(s.address)}<br>${esc(s.hours)}</address>
    <p><a href="tel:${esc(s.phone.replace(/[^\d+]/g, ''))}">${esc(s.phone)}</a><br><a href="mailto:${esc(s.email)}">${esc(s.email)}</a></p>
    <ul>${uniq('area').map(a => `<li><a href="${href('homes')}" data-area="${esc(a)}">${esc(a)}</a></li>`).join('')}</ul>
    <small>© ${new Date().getFullYear()} ${esc(s.name)}. Details are given in good faith and should be checked before you commit to buy. <a href="${href('admin')}">Owner sign in</a></small></footer>`;
}

/* ---------- front page ---------- */
function start() {
  const all = live(); if (!all.length) return void (main.innerHTML = `<section class="empty wrap"><h1>No houses are listed right now</h1><p>Call ${esc(S().phone)} to hear what is coming up.</p></section>`);
  const pick = (id, not) => { const h = find(id); return h && all.includes(h) ? h : all.find(x => x !== not); };
  const hero = pick(S().hero), feat = pick(S().feature, hero);
  const fresh = all.filter(h => h !== hero && h !== feat).slice(0, 7), f = fields(blank());
  const small = all.filter(h => h.price < 900000 && !fresh.includes(h)).sort((a, b) => a.price - b.price).slice(0, 9);
  const areas = uniq('area').map(a => { const l = all.filter(h => h.area === a).map(h => h.price); return [a, l.length, Math.min(...l), Math.max(...l)]; }).sort((a, b) => b[1] - a[1]);
  const porch = all.find(h => h.id === '72-marlowe-street')?.photos[1] || all.at(-1).photos[0];
  main.innerHTML = `
  <section class="hero"><div class="lede"><h1>${esc(S().intro)}</h1></div>
    <a class="shot" href="${esc(href('home:' + hero.id))}">${img(hero.photos[0], '(max-width:800px) 100vw, 76vw', 'fetchpriority="high"')}<span class="on">${plate(hero)}<span>${esc(hero.street)}, ${esc(hero.area)}<br>${money(hero.price)}</span></span></a></section>
  <form class="sentence" id="sentence"><p>Show me <label><span class="vh">Type of house</span><select id="s-style" name="style">${f.style}</select></label> in <label><span class="vh">Area</span><select id="s-area" name="area">${f.area}</select></label> with <label><span class="vh">Bedrooms</span><select id="s-beds" name="beds">${f.beds}</select></label> bedrooms, up to <label><span class="vh">Highest price</span><select id="s-max" name="max">${f.max}</select></label>.</p><button class="btn white" type="submit">See ${plural(all.length, 'home')}</button></form>

  ${fresh.length ? `<section class="index wrap"><div class="stick">${fresh.map((h, i) => `<div class="view${i ? '' : ' on'}">${img(h.photos[0], '(max-width:800px) 1px, 42vw')}</div>`).join('')}</div>
    <div><h2>Newest on the list</h2><ol>${fresh.map(h => `<li><a href="${esc(href('home:' + h.id))}"><span class="th">${img(h.photos[0], '96px')}</span>${plate(h)}<span class="a"><b>${esc(h.street)}</b><i>${esc(h.area)}, ${facts(h)}</i></span><span class="p">${money(h.price)}<i>${h.status === 'offer' ? 'Under offer' : day(h.listed, { day: 'numeric', month: 'short' })}</i></span></a></li>`).join('')}</ol>
    ${link('homes', 'The full list', 'more')}</div></section>` : ''}

  ${feat && feat !== hero ? `<section class="feature"><a class="one" href="${esc(href('home:' + feat.id))}" tabindex="-1" aria-hidden="true">${img(feat.photos[2] || feat.photos[0], '(max-width:800px) 100vw, 60vw')}</a>
    <div class="words">${plate(feat)}<h2>${esc(feat.headline)}</h2><p>${esc(feat.text)}</p><p class="price">${esc(feat.street)}, ${esc(feat.area)}<br>${money(feat.price)}</p>${link('home:' + feat.id, 'See the house', 'btn')}</div>
    ${feat.photos[3] ? `<figure class="two">${img(feat.photos[3], '(max-width:800px) 60vw, 25vw')}</figure>` : ''}<figure class="three">${img(feat.photos[0], '(max-width:800px) 100vw, 40vw')}</figure></section>` : ''}

  <section class="areas wrap"><h2>By area</h2><ul>${areas.map(([a, n, lo, hi]) => `<li><a href="${href('homes')}" data-area="${esc(a)}"><b>${esc(a)}</b><span>${plural(n, 'home')}</span><span>${n > 1 ? `${shortMoney(lo)} to ${shortMoney(hi)}` : money(lo)}</span></a></li>`).join('')}</ul></section>

  ${small.length > 2 ? `<section class="strip"><div class="head wrap"><h2>Under ${shortMoney(900000)}</h2><div class="arrows"><button type="button" data-by="-1" aria-label="Previous homes">${arrow(1)}</button><button type="button" data-by="1" aria-label="More homes">${arrow()}</button></div></div>
    <div class="run" tabindex="0" aria-label="Homes under ${shortMoney(900000)}">${small.map(h => `<a href="${esc(href('home:' + h.id))}">${img(h.photos[0], '480px')}<span class="cap">${plate(h)}<span><b>${esc(h.street)}</b><br>${money(h.price)}</span></span></a>`).join('')}</div></section>` : ''}

  <section class="visit"><div class="pic">${img(porch, '(max-width:800px) 100vw, 45vw')}</div><div class="qa"><h2>Seeing a house in person</h2>
    <details open><summary>How do I ask for a viewing?</summary><p>Open the house you like, choose a day and a time of day, and send the form. You will hear back by phone or email to settle the exact time.</p></details>
    <details><summary>Who will I be dealing with?</summary><p>The same person from first call to keys. Every house on this site is posted and looked after by one person, so nobody needs to look up the answer and call you back.</p></details>
    <details><summary>What does “under offer” mean?</summary><p>The seller has accepted an offer but nothing is signed yet. You can still view the house and leave your details in case the sale falls through.</p></details>
    <details><summary>Should I bring anything?</summary><p>A tape measure, your questions and anyone who will be living there. If you are borrowing, a letter from your lender helps when you are ready to make an offer.</p></details>
    ${link('contact', 'Ask something else', 'more')}</div></section>`;

  const form = $('#sentence');
  const read = () => ({ ...blank(), ...Object.fromEntries(new FormData(form)) });
  const size = () => $$('select', form).forEach(s => { const c = document.createElement('canvas').getContext('2d'); c.font = getComputedStyle(s).font; s.style.width = Math.ceil(c.measureText(s.selectedOptions[0].text).width) + 30 + 'px'; });
  size(); document.fonts?.ready.then(size);
  form.addEventListener('change', () => { size(); const n = match(read()).length; $('button', form).textContent = n ? `See ${plural(n, 'home')}` : 'Nothing matches yet'; $('button', form).disabled = !n; });
  form.addEventListener('submit', e => { e.preventDefault(); filter = read(); go('homes', true); });
  const views = $$('.stick .view');
  $$('.index li').forEach((li, i) => ['pointerenter', 'focusin'].forEach(ev => li.addEventListener(ev, () => views.forEach((v, j) => v.classList.toggle('on', i === j)))));
  const run = $('.run'); if (run) { $$('.arrows button').forEach(b => b.onclick = () => run.scrollBy({ left: b.dataset.by * run.clientWidth * .7, behavior: 'smooth' })); keys(run); }
}
const arrow = back => `<svg viewBox="0 0 24 24" aria-hidden="true"${back ? ' style="transform:scaleX(-1)"' : ''}><path d="M4 12h15M13 6l6 6-6 6"/></svg>`;
const keys = el => el.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); el.scrollBy({ left: d * el.clientWidth * .6, behavior: 'smooth' }); } });

/* ---------- homes for sale ---------- */
function homes() {
  const f = fields(filter);
  main.innerHTML = `<section class="wrap listing"><h1 id="tally"></h1>
  <form class="bar" id="bar" role="search"><label class="q">Search<input id="f-q" name="q" type="search" placeholder="Street, area or “pool”" value="${esc(filter.q)}"></label>
    <label>Type<select id="f-style" name="style">${f.style}</select></label><label>Area<select id="f-area" name="area">${f.area}</select></label><label>Bedrooms<select id="f-beds" name="beds">${f.beds.replace('any number of', 'any')}</select></label><label>Up to<select id="f-max" name="max">${f.max}</select></label>
    <label>Order<select id="f-sort" name="sort">${opts([['new', 'newest first'], ['low', 'lowest price'], ['high', 'highest price'], ['size', 'largest']], filter.sort)}</select></label></form><div id="results"></div></section>`;
  const draw = () => {
    const l = match(filter), any = Object.entries(filter).some(([k, v]) => v && k !== 'sort');
    $('#tally').textContent = l.length ? `${plural(l.length, 'home')} for sale${filter.area ? ' in ' + filter.area : ''}` : 'No homes match that';
    $('#results').innerHTML = l.length ? `<div class="grid">${l.map(h => tile(h, '(max-width:800px) 100vw, 55vw')).join('')}</div>` : `<div class="empty"><p>Try a higher price or another area. New houses are added most weeks.</p></div>`;
    if (any) $('#results').insertAdjacentHTML('afterbegin', '<button type="button" class="clear">Clear filters</button>');
    $('.clear')?.addEventListener('click', () => { filter = blank(); writeQuery(); homes(); });
  };
  $('#bar').addEventListener('input', () => { filter = { ...filter, ...Object.fromEntries(new FormData($('#bar'))) }; writeQuery(); draw(); });
  $('#bar').addEventListener('submit', e => e.preventDefault());
  draw();
}

function savedPage() {
  const l = saved.all().map(find).filter(h => h && h.status !== 'draft');
  main.innerHTML = `<section class="wrap listing"><h1>${l.length ? `${plural(l.length, 'home')} you saved` : 'Nothing saved yet'}</h1>${l.length ? `<p class="sub">Kept in this browser only.</p><div class="grid">${l.map(h => tile(h, '(max-width:800px) 100vw, 55vw')).join('')}</div>` : `<div class="empty"><p>Use the bookmark on any house to keep it here while you decide.</p>${link('homes', 'Look through the homes', 'btn')}</div>`}</section>`;
}

function sold() {
  const l = state.homes.filter(h => h.status === 'sold').sort((a, b) => a.listed < b.listed ? 1 : -1);
  main.innerHTML = `<section class="wrap soldlist"><h1>Sold</h1><p class="sub">Past houses stay here as a record of what sold and the last asking price.</p>${l.length ? `<ul>${l.map(h => `<li><a href="${esc(href('home:' + h.id))}"><div class="pic">${img(h.photos[0], '(max-width:800px) 40vw, 24vw')}</div>${plate(h)}<div class="a"><h2>${esc(h.street)}</h2><p>${esc(h.area)}, ${facts(h)}</p></div><p class="h">${esc(h.headline)}</p><p class="p">${money(h.price)}<br><span>Listed ${day(h.listed, { month: 'long', year: 'numeric' })}</span></p></a></li>`).join('')}</ul>` : '<p>No sales recorded yet.</p>'}</section>`;
}

/* ---------- one house ---------- */
function home(id) {
  const h = find(id); if (!h) return missing();
  const open = h.status === 'sale' || h.status === 'offer';
  const near = live().filter(x => x.id !== h.id).sort((a, b) => ((b.area === h.area) - (a.area === h.area)) || Math.abs(a.price - h.price) - Math.abs(b.price - h.price)).slice(0, 3);
  const rows = [['Type', h.style], ['Bedrooms', h.beds], ['Bathrooms', h.baths], ['Inside', h.sqft && `${count(h.sqft)} ${S().areaUnit}`], ['Plot', h.lot], ['Built', h.year], ['Parking', h.parking], ['Heating', h.heating], ['Property tax', h.tax && `${money(h.tax)} a year`], [`Price per ${S().areaUnit}`, h.price && h.sqft && money(h.price / h.sqft)], ['Listed', day(h.listed)]].filter(r => r[1]);
  main.innerHTML = `<article class="house">
  <div class="film" tabindex="0" aria-label="Photos of the house">${h.photos.map((p, i) => `<button type="button" data-i="${i}" aria-label="Enlarge: ${esc(p.alt || 'photo ' + (i + 1))}">${img(p, '(max-width:800px) 100vw, 75vw', i ? '' : 'fetchpriority="high"')}</button>`).join('')}</div>
  <div class="filmbar wrap"><p id="shotname">${esc(h.photos[0]?.alt || '')}</p><span id="shotno">1 of ${h.photos.length}</span><div class="arrows"><button type="button" data-by="-1" aria-label="Previous photo">${arrow(1)}</button><button type="button" data-by="1" aria-label="Next photo">${arrow()}</button></div></div>
  <header class="wrap title">${plate(h)}<div><h1>${esc(h.street)}</h1><p>${esc(h.area)}</p></div><div class="ask-price"><strong>${money(h.price)}</strong><p>${STATUS[h.status]}</p></div></header>
  <div class="wrap body"><div class="story"><h2>${esc(h.headline)}</h2>${h.text.split(/\n+/).map(t => `<p>${esc(t)}</p>`).join('')}
    ${h.features.length ? `<ul class="feat">${h.features.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}
    <div class="tools">${saveBtn(h, true)}<button type="button" class="textbtn" id="copy">Copy link</button></div></div>
    <dl class="spec">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div>
  ${open ? `<div class="act"><section class="view-form" id="viewing"><h2>${h.status === 'offer' ? 'Register your interest' : 'Ask for a viewing'}</h2>${enquiry(h)}</section>
  <section class="cost"><h2>What it might cost a month</h2><form id="calc"><label>Deposit <output id="o-dep"></output><input id="c-dep" type="range" min="0" max="60" step="5" value="20"></label><label>Interest rate <output id="o-rate"></output><input id="c-rate" type="range" min="1" max="12" step="0.1" value="6.5"></label><label>Length of loan <output id="o-yrs"></output><input id="c-yrs" type="range" min="10" max="35" step="5" value="30"></label></form><p class="sum"><strong id="o-sum"></strong> a month</p><p class="note" id="o-note"></p></section></div>` : ''}
  <section class="wrap near"><h2>${near.some(x => x.area === h.area) ? `Also around ${esc(h.area)}` : 'Other homes'}</h2><div class="grid trio">${near.map(x => tile(x, '(max-width:800px) 100vw, 45vw')).join('')}</div></section></article>`;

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
      $('#o-dep').textContent = `${d}%, ${money(h.price * d / 100)}`; $('#o-rate').textContent = r.toFixed(1) + '%'; $('#o-yrs').textContent = y + ' years'; $('#o-sum').textContent = money(pay + h.tax / 12);
      $('#o-note').textContent = `${money(pay)} for the loan${h.tax ? ` and ${money(h.tax / 12)} in property tax` : ''}. A guide only. Insurance and fees are extra, and your lender sets the real rate.`; };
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
const TITLES = { '': '', homes: 'Homes for sale', sold: 'Sold', saved: 'Saved homes', contact: 'Contact' };
let last, guard;
export const setGuard = f => guard = f;
async function draw(keep) {
  const r = route(), [n, id] = r.split(':');
  chrome(r);
  if (n.startsWith('admin')) { main.innerHTML = '<p class="loading">Opening the admin</p>'; await store.ready; const m = await import('./admin.js'); if (route() !== r) return; m.admin(n, id, main); }
  else ({ '': start, homes, sold, saved: savedPage, contact, home: () => home(id) }[n] || missing)();
  const h = n === 'home' && find(id), t = h ? `${h.number} ${h.street}, ${h.area}` : n.startsWith('admin') ? 'Admin' : TITLES[n] ?? 'Page not found';
  if (hasServer) document.title = t ? `${t} | ${S().name}` : `${S().name}, houses for sale`;
  if (!keep && r !== last) { scrollTo({ top: 0, behavior: 'instant' }); if (last !== undefined) main.focus({ preventScroll: true }); }
  last = r;
}
export async function go(r, keepFilter) {
  if (guard && !(await guard())) return; guard = null;
  if (r === 'homes' && !keepFilter) filter = blank();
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
    e.preventDefault(); if (a.dataset.area) filter = { ...blank(), area: a.dataset.area };
    const back = hasServer ? new URL(u, location.origin).pathname : u;
    const r = nameOf(back); go(r, !!a.dataset.area);
  }
});
function nameOf(u) {
  if (!hasServer) { const h = u.slice(1), m = /^(home|admin-edit)-(.+)$/.exec(h); return m ? `${m[1]}:${m[2]}` : h === 'start' ? '' : h; }
  const m = /^\/(homes|admin\/edit)\/(.+)$/.exec(u); return m ? `${m[1] === 'homes' ? 'home' : 'admin-edit'}:${m[2]}` : u === '/' ? '' : u.slice(1).replace('/', '-');
}
readQuery();
store.start(() => { if (!route().startsWith('admin') && !$('#enq')?.contains(document.activeElement)) draw(true); }).then(() => draw(), () => { main.innerHTML = '<section class="empty wrap"><h1>The houses didn’t load</h1><p>Check your connection and refresh the page.</p></section>'; });
