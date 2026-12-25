import { state, hasServer } from './store.js';
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const money = n => new Intl.NumberFormat('en-US', { style: 'currency', currency: state.settings.currency || 'USD', maximumFractionDigits: 0 }).format(n || 0);
export const shortMoney = n => new Intl.NumberFormat('en-US', { style: 'currency', currency: state.settings.currency || 'USD', notation: 'compact', maximumFractionDigits: 2 }).format(n);
export const count = n => new Intl.NumberFormat('en-US').format(n || 0);
export const plural = (n, one, many = one + 's') => `${count(n)} ${n === 1 ? one : many}`;
export const day = (s, o = { day: 'numeric', month: 'long', year: 'numeric' }) => { const d = new Date(s?.length === 10 ? s + 'T12:00' : s); return isNaN(d) ? '' : d.toLocaleDateString('en-US', o); };
export const localDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const slug = s => s.normalize('NFKD').toLowerCase().replace(/[’'\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const STATUS = { sale: 'For sale', offer: 'Under offer', sold: 'Sold', draft: 'Draft' };

// Routes are names such as "homes" or "home:41-tamarack-lane".
const PATHS = { '': '/', 'admin-new': '/admin/new', 'admin-enquiries': '/admin/enquiries', 'admin-details': '/admin/details' };
export const href = r => {
  const [n, id] = r.split(':');
  if (!hasServer) return '#' + (r.replace(':', '-') || 'start');
  return n === 'home' ? '/homes/' + id : n === 'admin-edit' ? '/admin/edit/' + id : PATHS[r] ?? '/' + r;
};
export const route = () => {
  if (!hasServer) {
    const h = location.hash.slice(1);
    const m = /^(home|admin-edit)-(.+)$/.exec(h);
    return m ? `${m[1]}:${m[2]}` : h === 'start' || h === 'main' ? '' : h;
  }
  const p = location.pathname.replace(/\/$/, '') || '/';
  const m = /^\/homes\/(.+)$/.exec(p) || /^\/admin\/edit\/(.+)$/.exec(p);
  return m ? `${p.startsWith('/homes') ? 'home' : 'admin-edit'}:${m[1]}` : Object.keys(PATHS).find(k => PATHS[k] === p) ?? p.slice(1);
};

export const plate = h => h.number ? `<span class="plate${h.number.length > 3 ? ' wide' : ''}" aria-hidden="true">${esc(h.number)}</span>` : '';
export const img = (p, sizes, extra = '') => p ? `<img src="${esc(p.src)}" srcset="${esc(p.sm)} 760w, ${esc(p.src)} 1600w" sizes="${sizes}" alt="${esc(p.alt)}" ${extra || 'loading="lazy"'} decoding="async">` : '<span class="nophoto">No photo yet</span>';
export const facts = h => [h.beds && `${h.beds} bed`, h.baths && `${h.baths} bath`, h.sqft && `${count(h.sqft)}\u00a0${state.settings.areaUnit.replace(' ', '\u00a0')}`].filter(Boolean).join(', ');

let timer;
export function toast(msg, bad) {
  const t = $('#toast'); t.textContent = msg; t.className = 'on' + (bad ? ' bad' : '');
  clearTimeout(timer); timer = setTimeout(() => t.className = '', bad ? 6000 : 3200);
}
export const ask = (title, text, yes, no = 'Cancel') => new Promise(done => {
  const d = document.createElement('dialog'); d.className = 'ask';
  d.innerHTML = `<h2>${esc(title)}</h2><p>${esc(text)}</p><form method="dialog"><button class="btn quiet" value="">${esc(no)}</button><button class="btn danger" value="yes">${esc(yes)}</button></form>`;
  d.addEventListener('close', () => { done(d.returnValue === 'yes'); d.remove(); });
  document.body.append(d); d.showModal();
});

// Saved homes stay in this browser.
export const saved = {
  all() { try { return JSON.parse(localStorage.getItem('delhomes-saved')) || []; } catch { return this.mem || []; } },
  has(id) { return this.all().includes(id); },
  toggle(id) { const l = this.all(), on = !l.includes(id); this.mem = on ? [...l, id] : l.filter(x => x !== id); try { localStorage.setItem('delhomes-saved', JSON.stringify(this.mem)); } catch {} return on; },
};
