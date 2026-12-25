import { state, store, hasServer, saveHome, removeHome } from './store.js';
import { $, $$, esc, money, plural, day, localDate, slug, STATUS, CURRENCIES, href, plate, facts, toast, ask, rough, town, isSample, STAGE, sums } from './util.js';
import { purchases, purchase, accountsForm, guide, todo } from './purchases.js';
import { go, setGuard } from './app.js';
import { autoTitle, autoText } from './describe.js';

let main, view = { status: '', q: '', sort: 'new' };
export function admin(name, id, el) {
  main = el; setGuard(null);
  if (!state.admin) return signIn(name);
  const tab = (r, t) => `<a href="${href(r)}"${name === r || (r === 'admin' && /new|edit/.test(name)) || (r === 'admin-purchases' && name === 'admin-purchase') ? ' aria-current="page"' : ''}>${t}</a>`;
  main.innerHTML = `<div class="adm"><header><a class="logo" href="${href('')}"><img src="brand/delhomes-white.svg" alt="Delhomes, view the website" width="930" height="210"></a>
    <nav aria-label="Admin">${tab('admin', 'Listings')}${tab('admin-purchases', 'Purchases <span class="n" id="newbuys" hidden></span>')}${tab('admin-enquiries', 'Enquiries <span class="n" id="newcount" hidden></span>')}${tab('admin-details', 'Details')}${tab('admin-guide', 'How to')}</nav>
    <div class="end"><a href="${href('')}">View website</a>${hasServer ? '<button type="button" id="out">Sign out</button>' : ''}</div></header><div id="pane"></div></div>`;
  $('#out')?.addEventListener('click', async () => { try { await store.logout(); go(''); } catch (e) { toast(e.message, true); } });
  const badge = (sel, n) => { const b = $(sel); if (b && n) { b.hidden = false; b.textContent = n; } };
  store.enquiries().then(l => badge('#newcount', l.filter(e => !e.handled).length)).catch(() => {});
  store.purchases().then(l => badge('#newbuys', l.filter(p => p.stage === 'request' || p.notices?.length).length)).catch(() => {});
  $('.adm nav [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  const pane = $('#pane');
  if (name === 'admin') list(pane); else if (name === 'admin-new') editor(pane); else if (name === 'admin-edit') editor(pane, state.homes.find(h => h.id === id) || null, id);
  else if (name === 'admin-enquiries') inbox(pane); else if (name === 'admin-details') details(pane);
  else if (name === 'admin-purchases') purchases(pane, fail); else if (name === 'admin-purchase') purchase(pane, id, fail); else if (name === 'admin-guide') guide(pane); else go('admin');
}
const fail = e => { toast(e.message, true); if (e.status === 401) signIn('admin'); };

function signIn() {
  const pic = state.homes.find(h => h.status === 'sale')?.photos[0];
  main.innerHTML = `<section class="signin">${pic ? `<img src="${esc(pic.src)}" alt="">` : ''}<div><a href="${href('')}"><img src="brand/delhomes.svg" alt="Delhomes, back to the website" width="930" height="210"></a>
    ${hasServer ? `<h1>Owner sign in</h1><form id="in"><label>Password<input id="pw" type="password" autocomplete="current-password" required></label><p class="err" role="alert"></p><button class="btn">Sign in</button></form>` : `<h1>Only the owner can open this</h1><p>Sign in to the account this preview belongs to, then reload the page.</p>`}</div></section>`;
  $('#in')?.addEventListener('submit', async e => { e.preventDefault(); const b = $('#in button'); b.disabled = true; $('#in .err').textContent = ''; try { await store.login($('#pw').value); go('admin'); } catch (x) { $('#in .err').textContent = x.message; b.disabled = false; $('#pw').select(); } });
}

/* ---------- listings ---------- */
function list(pane) {
  const all = state.homes, n = s => all.filter(h => h.status === s).length;
  const worth = all.filter(h => h.status === 'sale' || h.status === 'offer').reduce((t, h) => t + rough(h.price, h.currency), 0), left = todo();
  pane.innerHTML = `<div class="head"><div><h1>Listings</h1><p>${plural(n('sale') + n('offer'), 'home')} on the website, about ${money(Math.round(worth / 1e5) * 1e5, 'USD')} in total</p></div><a class="btn" href="${href('admin-new')}">Add a house</a></div>
  ${left.length ? `<section class="todo"><h2>Still to do</h2><ul>${left.map(([, t, to]) => `<li><a href="${href(to)}">${t}</a></li>`).join('')}</ul><a class="more" href="${href('admin-guide')}">Read the how-to guide</a></section>` : ''}
  <div class="filters"><div class="tabs" role="group" aria-label="Show">${[['', 'All', all.length], ...Object.entries(STATUS).map(([k, t]) => [k, t, n(k)])].map(([k, t, c]) => `<button type="button" data-s="${k}" aria-pressed="${view.status === k}">${t} <span>${c}</span></button>`).join('')}</div>
    <label><span class="vh">Search listings</span><input id="a-q" type="search" placeholder="Search address or city" value="${esc(view.q)}"></label>
    <label><span class="vh">Order</span><select id="a-sort"><option value="new">Newest first</option><option value="high">Highest price</option><option value="low">Lowest price</option><option value="az">Street A to Z</option></select></label></div><div id="rows"></div>`;
  $('#a-sort').value = view.sort;
  // Under each house that has a buyer: who, how much is paid and what is left.
  let buys = [];
  const bought = () => $$('#rows tr[data-id]').forEach(tr => {
    $('.bought', tr).innerHTML = buys.filter(p => p.home === tr.dataset.id && !/request|cancelled/.test(p.stage)).map(p => { const { paid, left } = sums(p); return `<a href="${esc(href('admin-purchase:' + p.id))}"><span><b>${esc(p.name)}</b>, ${STAGE[p.stage].toLowerCase()}<br>${money(paid, p.currency)} paid, ${money(left, p.currency)} left</span></a>`; }).join('');
  });
  store.purchases().then(l => { buys = l; if (pane.isConnected && $('#rows')) bought(); }).catch(() => {});
  const draw = () => {
    const q = view.q.toLowerCase().trim(), l = all.filter(h => (!view.status || h.status === view.status) && (!q || `${h.number} ${h.street} ${h.area} ${h.city} ${h.region} ${h.country}`.toLowerCase().includes(q)))
      .sort({ new: (a, b) => a.listed < b.listed ? 1 : -1, high: (a, b) => rough(b.price, b.currency) - rough(a.price, a.currency), low: (a, b) => rough(a.price, a.currency) - rough(b.price, b.currency), az: (a, b) => a.street.localeCompare(b.street) }[view.sort]);
    $('#rows').innerHTML = l.length ? `<table class="rows"><thead><tr><th>House</th><th>Price</th><th>Status</th><th>Photos</th><th>Listed</th><th><span class="vh">Actions</span></th></tr></thead><tbody>${l.map(h => `<tr data-id="${esc(h.id)}">
      <td><a href="${esc(href('admin-edit:' + h.id))}">${h.photos[0] ? `<img src="${esc(h.photos[0].sm)}" alt="" loading="lazy" width="88" height="60">` : '<span class="nophoto"></span>'}<span><b>${esc(h.number)} ${esc(h.street)}${isSample(h) ? ' <em class="smp">Add your photos</em>' : ''}</b><i>${esc(town(h))}${facts(h) ? ', ' + facts(h) : ''}</i></span></a><div class="bought"></div></td>
      <td data-l="Price">${money(h.price, h.currency)}</td><td data-l="Status"><select class="st ${h.status}" aria-label="Status of ${esc(h.number)} ${esc(h.street)}">${Object.entries(STATUS).map(([k, t]) => `<option value="${k}"${k === h.status ? ' selected' : ''}>${t}</option>`).join('')}</select></td>
      <td data-l="Photos">${h.photos.length}</td><td data-l="Listed">${day(h.listed, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
      <td class="do"><a href="${esc(href('admin-edit:' + h.id))}">Edit</a><button type="button" data-do="copy">Duplicate</button><button type="button" data-do="del">Delete</button></td></tr>`).join('')}</tbody></table>` : `<p class="none">${all.length ? 'No listings match.' : 'No listings yet. Add your first house to put it on the website.'}</p>`;
    bought();
  };
  draw();
  $$('.tabs button').forEach(b => b.onclick = () => { view.status = b.dataset.s; $$('.tabs button').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); });
  $('#a-q').oninput = e => { view.q = e.target.value; draw(); }; $('#a-sort').onchange = e => { view.sort = e.target.value; draw(); };
  $('#rows').addEventListener('change', async e => {
    const h = all.find(x => x.id === e.target.closest('tr').dataset.id); e.target.disabled = true;
    try { await saveHome({ ...h, status: e.target.value }); toast(`${h.number} ${h.street} is now ${STATUS[e.target.value].toLowerCase()}`); list(pane); } catch (x) { e.target.value = h.status; e.target.disabled = false; fail(x); }
  });
  $('#rows').addEventListener('click', async e => {
    const b = e.target.closest('[data-do]'); if (!b) return; const h = all.find(x => x.id === b.closest('tr').dataset.id);
    try {
      if (b.dataset.do === 'copy') { let i = 2, id; do id = `${h.id}-copy${i > 2 ? '-' + i : ''}`; while (i++ && state.homes.some(x => x.id === id)); await saveHome({ ...structuredClone(h), id, status: 'draft', listed: localDate() }, true); toast('Duplicated as a draft'); go('admin-edit:' + id); }
      else if (await ask(`Delete ${h.number} ${h.street}?`, 'The listing and its uploaded photos will be removed for good. To take it off the website but keep it, set it to Draft instead.', 'Delete listing')) { await removeHome(h.id); toast('Listing deleted'); list(pane); }
    } catch (x) { fail(x); }
  });
}

/* ---------- add and edit ---------- */
async function shrink(file, max, q) {
  let bmp; try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error(`${file.name} can’t be read here. Use a JPEG, PNG or WebP photo.`); }
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('The photo could not be prepared.')), 'image/jpeg', q));
}
function editor(pane, home, id) {
  if (home === null) return void (pane.innerHTML = `<div class="head"><div><h1>That listing no longer exists</h1><p>${esc(id)}</p></div><a class="btn" href="${href('admin')}">Back to listings</a></div>`);
  const isNew = !home, h = structuredClone(home || { id: '', number: '', street: '', area: '', city: '', region: '', country: '', currency: state.settings.currency, unit: state.settings.areaUnit, style: '', status: 'draft', price: '', beds: '', baths: '', sqft: '', lot: '', year: '', parking: '', heating: '', tax: '', listed: localDate(), headline: '', text: '', features: [], photos: [] });
  const known = k => [...new Set(state.homes.map(x => x[k]))].filter(Boolean).sort().map(v => `<option value="${esc(v)}">`).join('');
  const inp = (k, label, o = {}) => `<label${o.c ? ` class="${o.c}"` : ''}>${label}<input id="h-${k}" name="${k}" value="${esc(h[k] || '')}" type="${o.t || 'text'}"${o.t === 'number' ? ` min="0" step="${o.step || 1}" inputmode="decimal"` : ''}${o.list ? ` list="l-${k}"` : ''}${o.ph ? ` placeholder="${esc(o.ph)}"` : ''}>${o.list ? `<datalist id="l-${k}">${known(k)}</datalist>` : ''}</label>`;
  pane.innerHTML = `<form id="ed" class="ed" novalidate autocomplete="off"><div class="head"><div><a class="back" href="${href('admin')}">All listings</a><h1>${isNew ? 'Add a house' : `${esc(h.number)} ${esc(h.street)}`}</h1></div></div>
  <div class="cols"><div>
    <fieldset class="photos"><legend>Photos</legend><p>The first photo is the cover. Drag to change the order.</p><ul id="ph"></ul>
      <label class="drop" id="drop"><input id="h-files" type="file" accept="image/*" multiple><b>Choose photos</b> or drop them here<small id="prog" role="status">JPEG, PNG or WebP, any size. They are resized for the web as they upload.</small></label></fieldset>
    <fieldset><legend>Address</legend>${inp('number', 'House number', { c: 'w2' })}${inp('street', 'Street', { c: 'w6' })}${inp('area', 'Area', { list: 1, c: 'w4', ph: 'Neighbourhood' })}${inp('city', 'City or town', { list: 1, c: 'w4' })}${inp('region', 'State or region', { list: 1, c: 'w4', ph: 'Texas, Bavaria' })}${inp('country', 'Country', { list: 1, c: 'w4', ph: 'United States' })}</fieldset>
    <fieldset><legend>Description</legend>${inp('headline', 'Headline', { ph: 'One line on what makes it different', c: 'w12' })}<label class="w12">About the house<textarea id="h-text" name="text" rows="7" placeholder="How the rooms connect, the light, what has been renewed and when, what is nearby">${esc(h.text)}</textarea></label><div class="w12 auto"><button type="button" class="btn quiet" id="auto">Write it for me</button><p class="hint">Uses the address, facts and features on this page. You can change the words afterwards.</p></div><label class="w12">Features, one per line<textarea id="h-features" name="features" rows="5" placeholder="New roof 2024&#10;South-facing garden&#10;Ten minutes on foot to the station">${esc(h.features.join('\n'))}</textarea></label></fieldset>
    <fieldset><legend>Owner of the house</legend><p class="hint">Shown on the house page, so buyers know who they are speaking to. Leave the phone or email empty to use the ones in Details.</p>${[['name', 'Owner’s name', 'text', 'Full name', 'w6'], ['role', 'Role', 'text', 'Owner', 'w6'], ['phone', 'Phone', 'tel', state.settings.phone, 'w6'], ['email', 'Email', 'email', state.settings.email, 'w6']].map(([k, t, ty, ph, c]) => `<label class="${c}">${t}<input id="o-${k}" name="o-${k}" type="${ty}" value="${esc(h.owner?.[k] || '')}" placeholder="${esc(ph)}"${k === 'name' ? ' list="l-owner"' : ''}></label>`).join('')}<datalist id="l-owner">${[...new Set(state.homes.map(x => x.owner?.name))].filter(Boolean).sort().map(v => `<option value="${esc(v)}">`).join('')}</datalist><label class="w12">A few words from the owner<textarea id="o-note" name="o-note" rows="3" placeholder="When to call, and what you can help with">${esc(h.owner?.note || '')}</textarea></label></fieldset>
    <fieldset><legend>Facts</legend>${inp('style', 'Type of house', { list: 1, c: 'w4' })}${inp('beds', 'Bedrooms', { t: 'number', c: 'w4' })}${inp('baths', 'Bathrooms', { t: 'number', step: .5, c: 'w4' })}${inp('sqft', 'Inside, floor area', { t: 'number', c: 'w4' })}<label class="w4">Measured in<select id="h-unit" name="unit">${['sq ft', 'm²'].map(u => `<option${u === (h.unit || state.settings.areaUnit) ? ' selected' : ''}>${u}</option>`).join('')}</select></label>${inp('lot', 'Plot', { ph: '0.25 acre', c: 'w4' })}${inp('year', 'Year built', { t: 'number', c: 'w4' })}${inp('parking', 'Parking', { list: 1, c: 'w4' })}${inp('heating', 'Heating', { list: 1, c: 'w4' })}${inp('tax', 'Property tax a year', { t: 'number', c: 'w4' })}</fieldset>
  </div><aside><fieldset><legend>Publishing</legend>${inp('price', 'Price', { t: 'number', c: 'w6' })}<label class="w6">Currency<select id="h-currency" name="currency">${[...new Set([h.currency || state.settings.currency, ...CURRENCIES])].map(c => `<option>${esc(c)}</option>`).join('')}</select></label><div class="w12 radios" role="radiogroup" aria-label="Status">${[['draft', 'Draft', 'Only you can see it'], ['sale', 'For sale', 'On the website'], ['offer', 'Under offer', 'On the website, marked'], ['sold', 'Sold', 'Moved to the Sold page']].map(([k, t, d]) => `<label><input type="radio" id="h-st-${k}" name="status" value="${k}"${h.status === k ? ' checked' : ''}><span>${t}<small>${d}</small></span></label>`).join('')}</div>${inp('listed', 'Date listed', { t: 'date', c: 'w12' })}
    <p class="err" role="alert"></p><button class="btn" type="submit">${isNew ? 'Save listing' : 'Save changes'}</button>${isNew ? '' : `<a class="see" href="${esc(href('home:' + h.id))}">View on the website</a>`}</fieldset></aside></div></form>`;

  const form = $('#ed'), ul = $('#ph'); let dirty = false, busy = 0, from = null;
  const touch = () => { dirty = true; };
  setGuard(async () => !dirty || ask('Leave without saving?', 'Your changes to this listing will be lost.', 'Leave', 'Keep editing'));
  const warn = e => { if (!form.isConnected) return removeEventListener('beforeunload', warn); if (dirty) e.preventDefault(); }; addEventListener('beforeunload', warn);
  const drawPhotos = () => {
    ul.innerHTML = h.photos.map((p, i) => `<li draggable="true" data-i="${i}"><img src="${esc(p.sm)}" alt="" draggable="false">${i ? '' : '<span class="tag">Cover</span>'}<input id="h-alt-${i}" aria-label="Caption for photo ${i + 1}" placeholder="Caption, e.g. Kitchen" value="${esc(p.alt)}"><div><button type="button" data-m="-1" ${i ? '' : 'disabled'}>Earlier</button><button type="button" data-m="1" ${i < h.photos.length - 1 ? '' : 'disabled'}>Later</button><button type="button" data-m="x">Remove</button></div></li>`).join('');
  };
  drawPhotos();
  const move = (a, b) => { const [p] = h.photos.splice(a, 1); h.photos.splice(b, 0, p); touch(); drawPhotos(); };
  ul.addEventListener('input', e => { h.photos[+e.target.closest('li').dataset.i].alt = e.target.value; });
  ul.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return; const i = +b.closest('li').dataset.i; if (b.dataset.m === 'x') { h.photos.splice(i, 1); touch(); drawPhotos(); } else { const t = i + +b.dataset.m; move(i, t); $(`li[data-i="${t}"] [data-m="${b.dataset.m}"]:not(:disabled)`, ul)?.focus(); } });
  ul.addEventListener('dragstart', e => { from = +e.target.closest('li').dataset.i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); });
  ul.addEventListener('dragover', e => { if (from === null) return; e.preventDefault(); $$('li', ul).forEach(l => l.classList.toggle('over', l === e.target.closest('li'))); });
  ul.addEventListener('drop', e => { const l = e.target.closest('li'); if (from === null || !l) return; e.preventDefault(); e.stopPropagation(); move(from, +l.dataset.i); from = null; });
  ul.addEventListener('dragend', () => { from = null; $$('li', ul).forEach(l => l.classList.remove('over')); });

  const add = async files => {
    files = [...files].filter(f => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name)); if (!files.length) return;
    const prog = $('#prog'); busy++; let done = 0; const bad = [];
    for (const f of files) {
      prog.textContent = `Uploading ${done + 1} of ${files.length}`;
      try { const [L, M] = [await shrink(f, 1800, .82), await shrink(f, 800, .78)]; const src = await store.photo(L), sm = await store.photo(M); h.photos.push({ src, sm, alt: '' }); touch(); if (form.isConnected) drawPhotos(); }
      catch (x) { bad.push(x.message); if (x.status === 401) { fail(x); break; } }
      done++;
    }
    busy--; prog.textContent = bad.length ? bad.join(' ') : `${plural(files.length, 'photo')} added. Save the listing to keep ${files.length === 1 ? 'it' : 'them'}.`; prog.classList.toggle('bad', !!bad.length);
  };
  $('#h-files').addEventListener('change', e => { add(e.target.files).then(() => e.target.value = ''); });
  const drop = $('#drop');
  form.addEventListener('dragover', e => { if (from === null && e.dataTransfer.types.includes('Files')) { e.preventDefault(); drop.classList.add('over'); } });
  form.addEventListener('dragleave', e => { if (!form.contains(e.relatedTarget)) drop.classList.remove('over'); });
  form.addEventListener('drop', e => { if (from !== null) return; e.preventDefault(); drop.classList.remove('over'); add(e.dataTransfer.files); });
  form.addEventListener('input', e => { if (e.target.id !== 'h-files') touch(); });
  // Choosing an owner who already has a house fills in the rest of their details.
  $('#o-name').addEventListener('change', e => { const o = state.homes.find(x => x.id !== h.id && x.owner?.name === e.target.value.trim())?.owner; if (o) for (const k of ['role', 'phone', 'email', 'note']) if (!$('#o-' + k).value) $('#o-' + k).value = o[k] || ''; });
  $('#auto').onclick = async () => {
    const f = Object.fromEntries(new FormData(form)), x = { ...f, beds: +f.beds || 0, baths: +f.baths || 0, sqft: +f.sqft || 0, features: f.features.split('\n').map(s => s.trim()).filter(Boolean) };
    if (!f.city.trim() && !f.area.trim()) return toast('Add the city first, so the description can say where the house is.', true);
    if (f.text.trim() && !await ask('Replace the description?', 'The words you have now will be replaced. Nothing changes on the website until you save.', 'Replace', 'Keep mine')) return;
    if (!f.headline.trim()) $('#h-headline').value = autoTitle(x);
    $('#h-text').value = autoText(x, state.settings.areaUnit); touch(); toast('Written. Read it through, then save.');
  };
  form.addEventListener('submit', async e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(form)), err = $('.err', form), btn = $('button[type=submit]', form);
    const out = { ...h }; for (const k of ['number', 'street', 'area', 'city', 'region', 'country', 'currency', 'unit', 'style', 'lot', 'parking', 'heating', 'listed', 'headline', 'text', 'status']) out[k] = (f[k] || '').trim();
    for (const k of ['price', 'beds', 'baths', 'sqft', 'year', 'tax']) out[k] = Math.max(0, +f[k] || 0);
    out.owner = Object.fromEntries(['name', 'role', 'phone', 'email', 'note'].map(k => [k, (f['o-' + k] || '').trim()])); if (out.owner.name) out.owner.role ||= 'Owner';
    out.features = f.features.split('\n').map(s => s.trim()).filter(Boolean); out.listed ||= localDate(); if (isNew) out.id = slug(`${out.number} ${out.street}`);
    const stop = (m, el) => { err.textContent = m; el?.focus(); }; err.textContent = '';
    if (busy) return stop('Photos are still uploading. Give them a moment.');
    if (!out.street) return stop('Add the street.', $('#h-street')); if (!out.area && !out.city) return stop('Add the area or city.', $('#h-area')); out.area ||= out.city;
    if (!out.id) return stop('The street needs at least one letter or number from A to Z.', $('#h-street'));
    if (out.status !== 'draft' && !out.price) return stop('Add a price before publishing.', $('#h-price')); if (out.status !== 'draft' && !out.photos.length) return stop('Add at least one photo before publishing, or save it as a draft.');
    if (isNew && state.homes.some(x => x.id === out.id)) return stop('There is already a listing at this address.', $('#h-number'));
    btn.disabled = true;
    try { await saveHome(out, isNew); dirty = false; toast(out.status === 'draft' ? 'Draft saved' : 'Saved. The website is up to date.'); if (isNew) go('admin-edit:' + out.id); else { btn.disabled = false; $('h1', pane).textContent = `${out.number} ${out.street}`; } }
    catch (x) { btn.disabled = false; err.textContent = x.message; if (x.status === 401) toast('You were signed out. Sign in again in another tab, then save.', true); }
  });
}

/* ---------- enquiries ---------- */
async function inbox(pane) {
  pane.innerHTML = '<div class="head"><h1>Enquiries</h1></div><p class="loading">Loading</p>';
  let l; try { l = await store.enquiries(); } catch (e) { return fail(e); }
  if (!pane.isConnected) return;
  const open = l.filter(e => !e.handled).length;
  const one = e => { const h = state.homes.find(x => x.id === e.home); return `<li data-id="${esc(e.id)}" class="${e.handled ? 'done' : ''}"><div class="who"><b>${esc(e.name)}</b><a href="mailto:${esc(e.email)}${h ? '?subject=' + encodeURIComponent(`${h.number} ${h.street}`) : ''}">${esc(e.email)}</a>${e.phone ? `<a href="tel:${esc(e.phone.replace(/[^\d+]/g, ''))}">${esc(e.phone)}</a>` : ''}<time>${day(e.created, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</time></div>
    <div class="what">${h ? `<a class="on" href="${esc(href('home:' + h.id))}">${plate(h)}${esc(h.street)}, ${esc(h.area)}</a>` : e.home ? '<p>About a listing you have since deleted</p>' : '<p>General message</p>'}${e.day || e.time ? `<p>Would like to view ${e.day ? 'on ' + day(e.day, { weekday: 'long', day: 'numeric', month: 'long' }) : 'any day'}${e.time ? ', ' + esc(e.time.toLowerCase()) : ''}</p>` : ''}${e.message ? `<p class="msg">${esc(e.message)}</p>` : ''}</div>
    <div class="do"><button type="button" data-do="flip">${e.handled ? 'Mark as open' : 'Mark as answered'}</button><button type="button" data-do="del">Delete</button></div></li>`; };
  pane.innerHTML = `<div class="head"><div><h1>Enquiries</h1><p>${l.length ? open ? `${plural(open, 'message')} waiting for a reply` : 'All answered' : 'Viewing requests and messages from the website arrive here.'}</p></div></div>${l.length ? `<ul class="inbox">${[...l.filter(e => !e.handled), ...l.filter(e => e.handled)].map(one).join('')}</ul>` : '<p class="none">No messages yet.</p>'}`;
  $('.inbox', pane)?.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-do]'); if (!b) return; const e = l.find(x => x.id === b.closest('li').dataset.id);
    try { if (b.dataset.do === 'flip') await store.handle(e.id, !e.handled); else if (!await ask('Delete this message?', `The message from ${e.name} will be removed for good.`, 'Delete message')) return; else await store.dropEnquiry(e.id); admin('admin-enquiries', '', main); } catch (x) { fail(x); }
  });
}

/* ---------- business details ---------- */
const samples = () => state.homes.filter(isSample);
function details(pane) {
  const s = state.settings, f = (k, t, c = 'w6') => `<label class="${c}">${t}<input id="d-${k}" name="${k}" value="${esc(s[k])}"></label>`;
  const pub = state.homes.filter(h => h.status === 'sale' || h.status === 'offer').sort((a, b) => a.street.localeCompare(b.street));
  const pick = (k, t) => `<label class="w6">${t}<select id="d-${k}" name="${k}">${pub.map(h => `<option value="${esc(h.id)}"${s[k] === h.id ? ' selected' : ''}>${esc(h.number)} ${esc(h.street)}</option>`).join('')}</select></label>`;
  pane.innerHTML = `<div class="head"><div><h1>Details</h1><p>Shown in the header, footer and contact page.</p></div></div><div class="ed narrow"><form id="det"><fieldset><legend>Business</legend>${f('name', 'Name')}${f('phone', 'Phone')}${f('email', 'Email')}${f('hours', 'Opening hours')}${f('address', 'Address', 'w12')}</fieldset>
    <fieldset><legend>Front page</legend>${f('intro', 'Opening line', 'w12')}${pick('hero', 'House in the opening photo')}${pick('feature', 'House featured further down')}<label class="w12">How to buy, one step on each line<textarea id="d-steps" name="steps" rows="9">${esc(s.steps)}</textarea></label></fieldset>
    <fieldset><legend>How to pay page</legend><p class="hint">Put each point on its own line. The first sentence becomes the heading.</p>${[['paySteps', 'Steps for making a payment', 10], ['payStages', 'When each payment is due', 5], ['payMethods', 'Ways to pay', 9]].map(([k, t, n]) => `<label class="w12">${t}<textarea id="d-${k}" name="${k}" rows="${n}">${esc(s[k])}</textarea></label>`).join('')}</fieldset>
    <fieldset><legend>Units</legend><label class="w6">Currency<select id="d-currency" name="currency">${[...new Set([s.currency, ...CURRENCIES])].map(c => `<option${c === s.currency ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></label><label class="w6">Floor area<select id="d-areaUnit" name="areaUnit">${['sq ft', 'm²'].map(c => `<option${c === s.areaUnit ? ' selected' : ''}>${c}</option>`).join('')}</select></label><p class="w12 hint">Used when a house has no currency or unit of its own. Nothing is converted.</p></fieldset><button class="btn">Save details</button></form><div id="accbox" class="gap"></div>
    ${hasServer ? `<form id="pwd"><fieldset><legend>Password</legend><label class="w6">Current password<input id="p-now" type="password" autocomplete="current-password" required></label><label class="w6">New password<input id="p-new" type="password" autocomplete="new-password" minlength="10" required></label><p class="w12 hint">At least 10 characters. Other devices will be signed out.</p></fieldset><button class="btn quiet">Change password</button></form>` : ''}${samples().length ? `<form id="wipe"><fieldset><legend>Clear the starting houses</legend><p class="hint">${plural(samples().length, 'house')} still ${samples().length === 1 ? 'has' : 'have'} only the photos that came with the website. This removes them, with the purchases you haven’t changed.</p></fieldset><button class="btn quiet">Remove these houses</button></form>` : ''}</div>`;
  accountsForm($('#accbox'), fail);
  $('#wipe')?.addEventListener('submit', async e => { e.preventDefault(); if (!await ask('Remove every house without your own photos?', 'Listings with your photos, and purchases you have changed, stay as they are. This can’t be undone.', 'Remove houses')) return; const b = $('#wipe .btn'); b.disabled = true; try { for (const p of (await store.purchases()).filter(p => p.sample)) await store.dropPurchase(p.id); for (const h of samples()) { b.textContent = `Removing, ${samples().length} left`; await removeHome(h.id); } toast('Houses removed'); } catch (x) { fail(x); } if (pane.isConnected) details(pane); });
  $('#det').addEventListener('submit', async e => { e.preventDefault(); const b = $('#det .btn'); b.disabled = true; try { state.settings = await store.putSettings(Object.fromEntries(new FormData(e.target))); toast('Details saved'); } catch (x) { fail(x); } b.disabled = false; });
  $('#pwd')?.addEventListener('submit', async e => { e.preventDefault(); try { await store.password($('#p-now').value, $('#p-new').value); e.target.reset(); toast('Password changed'); } catch (x) { fail(x); } });
}
