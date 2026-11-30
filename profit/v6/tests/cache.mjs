// node tests/cache.mjs (from profit/v6). The session read cache (kit/cache.js, data.js readRec) and read ahead
// (prefetch.js): a hit, a quiet refresh that only redraws on a change, errors never kept, sessionStorage limits,
// read() still refuses anything but a GET, and the read ahead list.
import assert from 'node:assert/strict';
import { ok, done } from './_fixtures.mjs';
import { createCache, prefetchPlan, runIdle, signature, PREFETCH_READS } from '../kit/cache.js';
import { read, readRec, setReader, prefetch as readAhead, recentReads, ApiError, resetCache } from '../data.js';
import { targetsFor } from '../prefetch.js';

const flush = () => new Promise(r => setTimeout(r, 5));
function fakeStorage() {
  const m = new Map();
  return { m, getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); } };
}

await ok('a kept answer comes back at once, one read for many callers', async () => {
  let n = 0;
  const c = createCache({ storage: null });
  const f = async () => { n++; await flush(); return { v: 1 }; };
  const [a, b] = await Promise.all([c.get('k', f), c.get('k', f)]);
  assert.equal(n, 1);
  assert.equal(a.cached, false); assert.deepEqual(b.data, { v: 1 });
  const c2 = await c.get('k', f);
  assert.equal(c2.cached, true); assert.equal(n, 1);
});

await ok('stale while revalidate: old answer at once, refresh behind, onChange only when it changed', async () => {
  let t = 1000, v = 1, n = 0; const changes = [];
  const c = createCache({ storage: null, now: () => t });
  const f = async () => { n++; return { v }; };
  await c.get('k', f, { maxAge: 100 });
  t += 50;
  await c.get('k', f, { maxAge: 100, onChange: k => changes.push(k) });
  assert.equal(n, 1, 'younger than maxAge: no read');
  t += 100;
  const same = await c.get('k', f, { maxAge: 100, onChange: k => changes.push(k) });
  assert.equal(same.cached, true); await flush();
  assert.equal(n, 2); assert.deepEqual(changes, [], 'same answer: no redraw');
  t += 200; v = 2;
  const old = await c.get('k', f, { maxAge: 100, onChange: k => changes.push(k) });
  assert.deepEqual(old.data, { v: 1 }, 'the kept answer first'); await flush();
  assert.deepEqual(changes, ['k']);
  assert.deepEqual((await c.get('k', f, { maxAge: 1e6 })).data, { v: 2 });
  t += 7 * 3600e3;
  const waited = await c.get('k', f, { maxAge: 100 });
  assert.equal(waited.cached, false, 'older than 6 hours: the page waits for a new answer');
  const forced = await c.get('k', f, { maxAge: 1e9, wait: true });
  assert.equal(forced.cached, false, 'fresh: true waits');
});

await ok('errors are never kept, and a failed refresh keeps the old answer', async () => {
  let t = 0, fail = true, n = 0;
  const c = createCache({ storage: fakeStorage(), now: () => t });
  const f = async () => { n++; if (fail) throw new Error('502'); return { v: n }; };
  await assert.rejects(c.get('k', f), /502/);
  assert.equal(c.peek('k'), null);
  await assert.rejects(c.get('k', f), /502/);
  assert.equal(n, 2, 'a failed read is read again');
  fail = false;
  const good = await c.get('k', f);
  t += 1e5; fail = true;
  const stale = await c.get('k', f, { maxAge: 10 });
  await flush();
  assert.deepEqual(stale.data, good.data);
  assert.deepEqual(c.peek('k').data, good.data, 'still the good answer');
});

await ok('sessionStorage: survives a new cache, skips huge answers, oldest out past the budget', async () => {
  let t = 1;
  const s = fakeStorage();
  const c = createCache({ storage: s, now: () => t++, limits: { entryChars: 200, sessionChars: 500 } });
  await c.get('small', async () => ({ a: 1 }));
  await c.get('huge', async () => ({ text: 'x'.repeat(300) }));
  const c2 = createCache({ storage: s, now: () => t });
  assert.deepEqual(c2.peek('small').data, { a: 1 }, 'kept across a reload');
  assert.equal(c2.peek('huge'), null, 'too big for sessionStorage: memory only');
  assert.deepEqual(c.peek('huge').data.text.length, 300, 'still in memory');
  for (let i = 0; i < 6; i++) await c.get('k' + i, async () => ({ text: 'y'.repeat(100) }));
  assert.ok(c.size().chars <= 500, 'under the budget: ' + c.size().chars);
  const c3 = createCache({ storage: s, now: () => t });
  assert.equal(c3.peek('small'), null, 'the oldest went first');
  assert.ok(c3.peek('k5'), 'the newest stays');
  assert.equal(signature('abc'), signature('abc')); assert.notEqual(signature('abc'), signature('abd'));
});

await ok('read() still refuses a method or a body, with an answer kept', async () => {
  setReader(async () => ({ ok: 1 }));
  await read('/api/brands', { worker: 'ah' });
  for (const opts of [{ ['method']: 'POST' }, { ['method']: 'GET' }, { body: '{}' }]) {
    await assert.rejects(read('/api/brands', { worker: 'ah', ...opts }), e => e instanceof ApiError && e.status === 0);
    await assert.rejects(readRec('/api/brands', { worker: 'ah', ...opts }), e => e instanceof ApiError && e.status === 0);
  }
  setReader(null);
});

await ok('data.js: one read per path, errors read again, keys hold the brand and the dates', async () => {
  const calls = [];
  let fail = true;
  setReader(async path => { calls.push(path); if (path.includes('bad') && fail) throw new ApiError('HTTP 502', 502); return { path }; });
  const p7 = '/api/client?act=brand_a&from=2026-11-23&to=2026-11-29';
  const p1 = '/api/client?act=brand_a&from=2026-11-29&to=2026-11-29';
  assert.equal((await readRec(p7, { maxAge: 60e3 })).data.path, p7);
  assert.equal((await readRec(p7, { maxAge: 60e3 })).cached, true);
  assert.equal((await readRec(p1)).data.path, p1, 'another window is another key');
  assert.equal((await readRec('/api/client?act=brand_b&from=2026-11-23&to=2026-11-29')).cached, false, 'another brand is another key');
  await assert.rejects(readRec('/api/bad'));
  await assert.rejects(readRec('/api/bad'));
  fail = false;
  assert.equal((await readRec('/api/bad')).cached, false);
  assert.equal(calls.filter(c => c === p7).length, 1);
  assert.equal(calls.filter(c => c === '/api/bad').length, 3);
  setReader(null);
});

await ok('prefetch list: the page\'s reads moved to Today, Yesterday, 7 and 30 days, nothing else', () => {
  const B = 'brand_a';
  const recent = [
    { worker: 'profit', path: `/api/client?act=${B}&from=2026-11-23&to=2026-11-29` },
    { worker: 'profit', path: `/api/hub/paid?platform=meta&act=${B}&from=2026-11-23&to=2026-11-29&cmp=prev&model=lastPlatformClick` },
    { worker: 'profit', path: `/api/client?act=${B}&from=2026-11-16&to=2026-11-22` },
    { worker: 'profit', path: `/api/client?act=${B}&from=2026-11-23&to=2026-11-29` },
    { worker: 'profit', path: `/api/client?act=${B}&from=2026-11-01&to=2026-11-29` },
    { worker: 'profit', path: `/api/client?act=brand_b&from=2026-11-23&to=2026-11-29` },
    { worker: 'ah', path: `/api/google/ads?act=${B}&from=2026-11-23&to=2026-11-29` },
    { worker: 'ah', path: `/api/activities?act=${B}&from=2026-11-22&to=2026-11-30T14:00:00` },
    { worker: 'profit', path: `/api/season/war?act=${B}` },
  ];
  const cur = { from: '2026-11-23', to: '2026-11-29', cmp: { from: '2026-11-16', to: '2026-11-22' } };
  const targets = [
    { id: 'today', from: '2026-11-30', to: '2026-11-30', cmp: { from: '2026-11-29', to: '2026-11-29' } },
    { id: 'yesterday', from: '2026-11-29', to: '2026-11-29', cmp: { from: '2026-11-28', to: '2026-11-28' } },
    { id: '7d', from: '2026-11-23', to: '2026-11-29', cmp: { from: '2026-11-16', to: '2026-11-22' } },
    { id: '30d', from: '2026-10-31', to: '2026-11-29', cmp: { from: '2026-10-01', to: '2026-10-30' } },
  ];
  const plan = prefetchPlan({ recent, brandId: B, cur, targets });
  assert.deepEqual(plan.map(p => p.target + ' ' + p.path), [
    `today /api/client?act=${B}&from=2026-11-30&to=2026-11-30`,
    `today /api/hub/paid?platform=meta&act=${B}&from=2026-11-30&to=2026-11-30&cmp=prev&model=lastPlatformClick`,
    `today /api/client?act=${B}&from=2026-11-29&to=2026-11-29`,
    `yesterday /api/hub/paid?platform=meta&act=${B}&from=2026-11-29&to=2026-11-29&cmp=prev&model=lastPlatformClick`,
    `yesterday /api/client?act=${B}&from=2026-11-28&to=2026-11-28`,
    `30d /api/client?act=${B}&from=2026-10-31&to=2026-11-29`,
    `30d /api/hub/paid?platform=meta&act=${B}&from=2026-10-31&to=2026-11-29&cmp=prev&model=lastPlatformClick`,
    `30d /api/client?act=${B}&from=2026-10-01&to=2026-10-30`,
  ]);
  assert.ok(plan.every(p => p.worker === 'profit' && PREFETCH_READS.test(p.path.split('?')[0])), 'never Google Ads, the change log or another worker');
  assert.deepEqual(prefetchPlan({ recent, brandId: null, cur, targets }), []);
});

await ok('targets: Today, Yesterday, 7 and 30 days with their compare windows, in the brand\'s zone', () => {
  const now = Date.parse('2026-11-30T18:00:00Z');
  const t = targetsFor({ id: 'brand_a', tz: 'America/New_York' }, 'previous', now);
  assert.deepEqual(t.map(x => [x.id, x.from, x.to, x.cmp && x.cmp.from, x.cmp && x.cmp.to]), [
    ['today', '2026-11-30', '2026-11-30', '2026-11-29', '2026-11-29'],
    ['yesterday', '2026-11-29', '2026-11-29', '2026-11-28', '2026-11-28'],
    ['7d', '2026-11-23', '2026-11-29', '2026-11-16', '2026-11-22'],
    ['30d', '2026-10-31', '2026-11-29', '2026-10-01', '2026-10-30'],
  ]);
  assert.equal(targetsFor({ id: 'b' }, 'none', now)[0].cmp, null);
});

await ok('prefetch runs two at a time, GET only through the reader, skips what is kept, never in sample mode', async () => {
  let active = 0, peak = 0; const got = [];
  setReader(async (path, opts) => { got.push(path); active++; peak = Math.max(peak, active); await flush(); active--; return { path }; });
  const B = 'brand_a', since = Date.now();
  await readRec(`/api/client?act=${B}&from=2026-11-23&to=2026-11-29`);
  await readRec(`/api/hub/store?act=${B}&from=2026-11-23&to=2026-11-29`);
  await readRec(`/api/client?act=${B}&from=2026-11-29&to=2026-11-29`);   // already kept: Yesterday's client read
  assert.equal(recentReads(since).length, 3);
  got.length = 0;
  const targets = targetsFor({ id: B, tz: 'America/New_York' }, 'none', Date.parse('2026-11-30T18:00:00Z'));
  const r = await readAhead({ brandId: B, cur: { from: '2026-11-23', to: '2026-11-29', cmp: null }, targets, since });
  assert.equal(r.planned, 6);
  assert.equal(r.skipped, 1, 'the kept one is not read again');
  assert.equal(r.done, 5);
  assert.ok(peak <= 2, 'at most two at a time: ' + peak);
  assert.ok(!got.includes(`/api/client?act=${B}&from=2026-11-29&to=2026-11-29`));
  assert.equal((await readRec(`/api/client?act=${B}&from=2026-10-31&to=2026-11-29`)).cached, true, 'the switch to 30 days is a hit');
  const ctl = new AbortController(); ctl.abort();
  const stopped = await readAhead({ brandId: B, cur: { from: '2026-11-23', to: '2026-11-29', cmp: null }, targets: targetsFor({ id: B }, 'previous'), since, signal: ctl.signal });
  assert.equal(stopped.done, 0, 'a brand change stops it');
  setReader(async () => ({}), { sample: true });
  await readRec(`/api/client?act=${B}&from=2026-11-23&to=2026-11-29`);
  const s = await readAhead({ brandId: B, cur: { from: '2026-11-23', to: '2026-11-29', cmp: null }, targets, since: 0 });
  assert.equal(s.planned, 0, 'sample mode reads nothing ahead');
  setReader(null); resetCache();
});

await ok('runIdle never runs more than asked at once', async () => {
  let active = 0, peak = 0;
  const jobs = Array.from({ length: 7 }, () => async () => { active++; peak = Math.max(peak, active); await flush(); active--; });
  const r = await runIdle(jobs, { concurrency: 2, idle: () => Promise.resolve() });
  assert.equal(r.done, 7); assert.equal(peak, 2);
});

done('cache');
