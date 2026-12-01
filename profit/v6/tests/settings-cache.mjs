// node tests/settings-cache.mjs (from profit/v6). Brand settings against the saved copies a browser keeps (IndexedDB):
// after a save the next plain read, a reload included, shows what was saved. Home's goal, the Meta call and the cost
// list never paint from the copy saved before the save. Real mode (not sample), a pretend server, a fake IndexedDB.

/* a fake IndexedDB, set before data.js first opens it (node has none, which would hide the saved copies) */
const IDB = new Map();
globalThis.indexedDB = { open() {
  const req = {};
  const dbo = { createObjectStore() {}, transaction() {
    const tx = {};
    tx.objectStore = () => ({ get: k => ({ result: IDB.get(k) }), put: (v, k) => { IDB.set(k, structuredClone(v)); return { result: k }; }, clear: () => { IDB.clear(); return {}; } });
    setTimeout(() => tx.oncomplete && tx.oncomplete(), 0);
    return tx;
  } };
  req.result = dbo;
  setTimeout(() => { req.onupgradeneeded && req.onupgradeneeded(); req.onsuccess && req.onsuccess(); }, 0);
  return req;
} };

const assert = (await import('node:assert/strict')).default;
const { ok, done, NL } = await import('./_fixtures.mjs');
const { setReader, resetCache, fixtureFor, fixture, shapeSample } = await import('../data.js');
const { setWriter } = await import('../write.js');
const { setSession, session } = await import('../session.js');
const { goalFor } = await import('../goals.js');
const { callsFor } = await import('../calls.js');
const { setMode } = await import('../modes.js');
const R = await import('../pages/settings/reads.js');

const tick = (ms = 30) => new Promise(r => setTimeout(r, ms));
/* the pretend server: the settings routes from srv, every other route from the sample fixtures (as real answers) */
const srv = { rules: { goal_metric: 'roas', goal_meta: 2.2 }, items: [{ id: 1, name: 'Rent', category: 'rent', kind: 'monthly', amount: 100, start_date: '2026-01-01' }],
  goals: { note: 'kept' }, mode: 'auto' };
const brandsJ = (await fixture('brands')).brands;
setReader(async (path, { worker }) => {
  const p = path.split('?')[0];
  if (p === '/api/brand/rules') return { ok: true, act_id: NL, rules: structuredClone(srv.rules) };
  if (p === '/api/expenses') return { act: NL, items: structuredClone(srv.items), sources: {} };
  if (p === '/api/accounts') return { accounts: [{ act_id: NL, goals: structuredClone(srv.goals) }] };
  if (p === '/api/brands') return { brands: brandsJ.map(b => (b.id === NL ? { ...b, goals_json: JSON.stringify(srv.goals) } : b)) };
  if (p === '/api/store-source') return { act: NL, mode: srv.mode, store_label: srv.mode };
  const f = fixtureFor(path, worker);
  if (!f) throw new Error('no ' + path);
  return shapeSample(await fixture(f.name), f);
}, { sample: false });
setWriter(async (name, body) => {
  if (name === 'rules.save') Object.assign(srv.rules, body.rules);
  if (name === 'expenses.save') srv.items = body.items.map((x, i) => ({ ...x, id: x.id || 100 + i }));
  if (name === 'brand.save' && body.goals) srv.goals = body.goals;
  if (name === 'store.source') srv.mode = body.mode;
  return { ok: true };
});
setSession({ me: { role: 'owner', email: 'sam@example.com' }, brands: brandsJ, brand: NL, asClient: false });
setMode('rules');
const nl = () => session().brands.find(b => b.id === NL);
/* a reload: the memory copies go, the IndexedDB copies stay */
const reload = async () => { await tick(); resetCache(); };

await ok('a saved Meta goal reaches Home and the Meta call, after a reload too', async () => {
  assert.equal((await goalFor(nl(), 'roas', { platform: 'meta' })).value, 2.2);
  const r0 = (await R.rulesRead(NL)).data.rules;
  await tick();
  await R.saveGoals(nl(), { goal_metric: 'roas', goal_meta: r0.goal_meta }, { goal_metric: 'roas', goal_meta: 2.8 });
  assert.equal((await goalFor(nl(), 'roas', { platform: 'meta' })).value, 2.8, 'Home asks goalFor(b, roas, { platform: meta })');
  assert.equal((await R.rulesRead(NL)).data.rules.goal_meta, 2.8, 'the page redraw');
  await reload();
  assert.equal((await goalFor(nl(), 'roas', { platform: 'meta' })).value, 2.8, 'after a reload, from the saved copy');
  const c = (await callsFor(nl())).calls.find(x => x.id === 'bl_nl_1');
  /* the row was judged on 2.50x (the buyer list's goal_roas): it names that one goal (UL-6) and carries the saved one beside it */
  assert.equal(c.goal.screen, 2.8); assert.equal(c.goal.name, 'Goal 2.50x');
});

await ok('costs never duplicate: the redraw after a save is the saved list, the next save starts from it', async () => {
  await reload();
  assert.equal((await R.expensesRead(NL)).data.items.length, 1);
  await tick();
  await R.saveExpenses(nl(), l => [...l, { name: 'Tape', kind: 'monthly', amount: 5, start_date: '2026-12-01' }]);
  assert.equal((await R.expensesRead(NL)).data.items.length, 2, 'the redraw');
  await reload();
  const now = (await R.expensesRead(NL)).data.items;
  assert.deepEqual(now.map(x => x.name), ['Rent', 'Tape']);
  await R.saveExpenses(nl(), l => l.filter(x => x.name !== 'Tape'));
  assert.equal(srv.items.length, 1);
  await reload();
  assert.equal((await R.expensesRead(NL)).data.items.length, 1);
});

await ok('hands off and the store source read back what was saved', async () => {
  await reload();
  assert.equal((await R.accountsRead()).data.accounts[0].goals.hands_off, undefined);
  await tick();
  await R.saveHandsOff(nl(), true);
  assert.equal((await R.accountsRead()).data.accounts[0].goals.hands_off, true);
  assert.deepEqual(srv.goals, { note: 'kept', hands_off: true });
  assert.equal(nl().handsOff, true);
  await reload();
  assert.equal((await R.accountsRead()).data.accounts[0].goals.hands_off, true);
  assert.equal((await R.storeRead(NL)).data.mode, 'auto');
  await tick();
  await R.saveStore(nl(), 'tw');
  assert.equal((await R.storeRead(NL)).data.mode, 'tw');
  await reload();
  assert.equal((await R.storeRead(NL)).data.mode, 'tw');
});

setReader(null); setWriter(null);
done('settings-cache');
