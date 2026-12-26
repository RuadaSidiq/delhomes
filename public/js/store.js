// One interface, two homes for the data: the Node server (server.js), or the
// built-in storage of a hosted preview page when there is no server behind it.
const bootEl = document.getElementById('boot');
export const hasServer = !!bootEl;
export const fallbackSettings = {
  name: 'Delhomes', phone: '(555) 014-0172', email: 'hello@delhomes.site', address: '18 Chandler Street, Old Town', hours: 'Monday to Saturday, 9 to 6',
  currency: 'USD', areaUnit: 'sq ft', intro: 'Houses for sale across the US, UK, Australia, Germany and beyond.', deposit: '10', steps: '', paySteps: '', payMethods: '', payStages: '', hero: '41-tamarack-lane', feature: '9-saltmarsh-road',
};
export const state = { homes: [], settings: fallbackSettings, admin: false };

async function call(method, url, body, type) {
  let r;
  try {
    r = await fetch('api' + url, { method, body: body === undefined ? undefined : type ? body : JSON.stringify(body), headers: body === undefined ? {} : { 'Content-Type': type || 'application/json' } });
  } catch { throw new Error('No connection to the server. Check your internet and try again.'); }
  const out = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(out.error || 'Something went wrong.'); e.status = r.status; if (r.status === 401 && url !== '/login') state.admin = false; throw e; }
  return out;
}

const server = {
  async start() {
    const b = JSON.parse(bootEl.textContent);
    state.homes = b.homes; state.settings = b.settings;
    this.ready = call('GET', '/me').then(async m => { state.admin = m.admin; if (m.admin) [state.homes, state.settings] = await Promise.all([call('GET', '/homes'), call('GET', '/settings')]); }).catch(() => {});
  },
  async login(password) { await call('POST', '/login', { password }); state.admin = true; [state.homes, state.settings] = await Promise.all([call('GET', '/homes'), call('GET', '/settings')]); },
  async logout() { await call('POST', '/logout'); state.admin = false; state.homes = await call('GET', '/homes'); },
  password: (current, next) => call('POST', '/password', { current, next }),
  putHome: (h, isNew) => call('PUT', `/homes/${h.id}${isNew ? '?new=1' : ''}`, h),
  dropHome: id => call('DELETE', '/homes/' + id),
  photo: async blob => (await call('POST', '/photos', blob, 'image/jpeg')).url,
  putSettings: s => call('PUT', '/settings', s),
  enquire: e => call('POST', '/enquiries', e),
  enquiries: () => call('GET', '/enquiries'),
  handle: (id, handled) => call('PATCH', '/enquiries/' + id, { handled }),
  dropEnquiry: id => call('DELETE', '/enquiries/' + id),
  house: id => call('GET', '/house/' + id),
  requestPurchase: b => call('POST', '/purchases', b),
  purchase: token => call('GET', '/purchase/' + token),
  notice: (token, b) => call('POST', `/purchase/${token}/notice`, b),
  purchases: () => call('GET', '/purchases'),
  putPurchase: p => call('PUT', '/purchases/' + p.id, p),
  dropPurchase: id => call('DELETE', '/purchases/' + id),
  accounts: () => call('GET', '/accounts'),
  putAccounts: l => call('PUT', '/accounts', l),
};

let db, assets;
const need = () => { if (!db) throw new Error('This preview can’t save here. Open it while signed in to the account that owns it.'); return db; };
const soon = (p, ms = 10000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('Storage took too long to answer. Try again.')), ms))]);
const rows = async name => (await soon(db.collection(name).get())).docs.map(d => ({ ...structuredClone(d.data()), id: d.id }));
const hosted = {
  async start(changed) {
    state.homes = (await (await fetch('data/homes.json')).json());
    const seed = state.homes;
    state.homes = seed.filter(h => h.status !== 'draft');
    this.ready = (async () => {
      const use = n => window.claude?.use ? window.claude.use(n).catch(() => null) : null;
      const [d, user] = await Promise.all([use('db'), use('user')]);
      db = d;
      state.admin = !!db && !!(await user?.canEdit?.());
      if (state.admin) assets = await use('assets');
      if (!db) return;
      const [saved, conf] = await Promise.all([rows('homes'), soon(db.doc('settings/site').get())]);
      if (conf.exists) state.settings = { ...fallbackSettings, ...conf.data() };
      const byId = new Map(seed.map(h => [h.id, h]));
      for (const h of saved) h.deleted ? byId.delete(h.id) : byId.set(h.id, h);
      state.homes = [...byId.values()].filter(h => state.admin || h.status !== 'draft');
      if (saved.length || conf.exists) changed();
    })().catch(e => { console.warn(e); });
  },
  async putHome(h) { await soon(need().doc('homes/' + h.id).set(h)); return h; },
  async dropHome(id) { await soon(need().doc('homes/' + id).set({ deleted: true })); },
  async photo(blob) { need(); if (!assets) throw new Error('Photo storage isn’t available in this view.'); return (await assets.upload(blob)).url; },
  async putSettings(s) { await soon(need().doc('settings/site').set(s)); return { ...fallbackSettings, ...s }; },
  async enquire(e) { const { website, ...rest } = e; await soon(need().doc('enquiries/' + crypto.randomUUID()).set({ ...rest, created: new Date().toISOString(), handled: false })); },
  async enquiries() { need(); return (await rows('enquiries')).sort((a, b) => b.created < a.created ? -1 : 1); },
  handle: (id, handled) => soon(need().doc('enquiries/' + id).update({ handled })),
  dropEnquiry: id => soon(need().doc('enquiries/' + id).delete()),
};
const live = async () => { throw new Error('Purchases only work on the live website.'); };
Object.assign(hosted, { house: async () => ({ pay: [], buyers: [], deposit: 0, percent: 10 }), requestPurchase: live, purchase: live, notice: live, putPurchase: live, dropPurchase: live, putAccounts: live, purchases: async () => [], accounts: async () => [] });
export const store = hasServer ? server : hosted;

export async function saveHome(h, isNew) {
  const saved = await store.putHome(h, isNew);
  const i = state.homes.findIndex(x => x.id === saved.id);
  i < 0 ? state.homes.push(saved) : state.homes[i] = saved;
  return saved;
}
export async function removeHome(id) { await store.dropHome(id); state.homes = state.homes.filter(h => h.id !== id); }
