/* One clock across the three workers (item 2 of the backend one truth plan).
   (a) For fixed instants and a Central and a Pacific brand, the old workers' day helpers, the check-in slot, the
       season's "today" and the engine give the same day and window. The old bodies are kept here as the reference,
       so the swap to the one clock is proven to give the same output.
   (b) A lint: a hand-typed Central zone or a "now" cut with toISOString().slice(0, 10) in a worker file fails, unless
       the file is on the list below of files not moved yet. The list may only shrink. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

register('data:text/javascript,' + encodeURIComponent(`
export async function load(url, ctx, next) {
  if (url.endsWith('.wasm')) return { format: 'module', shortCircuit: true,
    source: 'import fs from "node:fs"; export default new WebAssembly.Module(fs.readFileSync(new URL(' + JSON.stringify(url) + ')));' };
  return next(url, ctx);
}`));

const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const T = await import('../src/platform/time.js');
const standing = await import('../../../account-health/worker/src/standing.js');
const lookups = await import('../../../account-health/worker/src/lookups.js');
const urgent = await import('../../../account-health/worker/src/urgent.js');
const season = await import('../../../profit/worker/src/season.js');

/* The old bodies, as they were before the swap. */
const old = {
  localDate: (tz, d) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d),
  slotOf: d => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day}T${String(+p.hour).padStart(2, '0')}`;
  },
  hourFrac: (tz, d) => {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: 'numeric', hour12: false }).formatToParts(d);
    return (+(parts.find(p => p.type === 'hour')?.value || 0) % 24) + +(parts.find(p => p.type === 'minute')?.value || 0) / 60;
  },
  dayEndIn: (tz, now) => {
    const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
    const wall = ms => { const p = Object.fromEntries(f.formatToParts(new Date(ms)).map(x => [x.type, x.value])); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second); };
    const w = wall(now), d = new Date(w), mid = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
    let t = mid - (w - now); t += mid - wall(t); return t;
  },
};

const INSTANTS = ['2026-11-28T05:30:00Z', '2026-11-28T06:30:00Z', '2026-11-28T08:15:00Z', '2026-12-01T05:59:59Z', '2026-03-08T09:30:00Z', '2026-11-01T06:30:00Z'];
const ZONES = ['America/Chicago', 'America/Los_Angeles'];

test('every worker gives the same day for the same instant and zone', () => {
  for (const iso of INSTANTS) for (const tz of ZONES) {
    const d = new Date(iso), want = old.localDate(tz, d);
    assert.equal(T.dayIn(tz, d), want, `${iso} ${tz}`);
    assert.equal(lookups.todayIn(tz, d), want, `lookups ${iso} ${tz}`);
    assert.equal(T.clockIn(tz, d).hour + T.clockIn(tz, d).minute / 60, old.hourFrac(tz, d), `hour ${iso} ${tz}`);
  }
});

test('the check-in slot and the day end are the old ones, on the one clock', () => {
  for (const iso of INSTANTS) {
    const d = new Date(iso);
    assert.equal(standing.slotOf(d), old.slotOf(d), iso);
    assert.equal(urgent.centralDay(d), old.localDate('America/Chicago', d), iso);
    for (const tz of [...ZONES, 'Asia/Tokyo']) assert.equal(standing.dayEndIn(tz, d.getTime()), old.dayEndIn(tz, d.getTime()), `${iso} ${tz}`);
  }
  assert.equal(standing.dayEndIn('Not/AZone', Date.parse(INSTANTS[0])), old.dayEndIn('America/Chicago', Date.parse(INSTANTS[0])));
});

test("the season's today is the team clock's today", () => {
  const Real = Date;
  for (const iso of INSTANTS) {
    const now = Real.parse(iso);
    globalThis.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } };
    try { assert.equal(season.todayCentral(), T.clockIn(T.TEAM_TZ, new Real(now)).today, iso); }
    finally { globalThis.Date = Real; }
  }
});

test('a Central and a Pacific brand get the same window rule from the old and new helpers', () => {
  for (const iso of INSTANTS) for (const tz of ZONES) {
    const now = new Date(iso), a = T.windowFor(tz, { days: 7 }, now), b = T.windowOf(tz, '7d', now);
    assert.deepEqual([a.from, a.to, a.today], [b.from, b.to, b.today]);
    assert.equal(b.today, old.localDate(tz, now));
  }
  // At 11:30pm Pacific on Nov 27, the Central brand is on Nov 28 and the Pacific brand still on Nov 27.
  const now = new Date('2026-11-28T07:30:00Z');
  assert.equal(T.windowOf('America/Chicago', 'today', now).from, '2026-11-28');
  assert.equal(T.windowOf('America/Los_Angeles', 'today', now).from, '2026-11-27');
});

/* Files that still type the zone or cut "now" in UTC. Moving one to the one clock is done by deleting it here. */
const NOT_MOVED_YET = new Set(`account-health/worker/src/asana-brand.js account-health/worker/src/automations.js account-health/worker/src/blocks.js
account-health/worker/src/brandguard.js account-health/worker/src/brands.js account-health/worker/src/buyerlist.js account-health/worker/src/checknow.js
account-health/worker/src/clarity.js account-health/worker/src/contract.js account-health/worker/src/creatorengine.js account-health/worker/src/drafthold.js
account-health/worker/src/google.js account-health/worker/src/house.js account-health/worker/src/klaviyo.js account-health/worker/src/klaviyowrite.js
account-health/worker/src/leaks.js account-health/worker/src/market.js account-health/worker/src/mcp.js
account-health/worker/src/metawrite.js account-health/worker/src/newclient.js account-health/worker/src/prodwork.js
account-health/worker/src/pulse.js account-health/worker/src/routes.js account-health/worker/src/slackindex.js account-health/worker/src/slackwrite.js
account-health/worker/src/smoke.js account-health/worker/src/socialpost.js account-health/worker/src/strategist.js account-health/worker/src/stratmake.js
account-health/worker/src/stratmem.js account-health/worker/src/survey.js account-health/worker/src/trybe.js account-health/worker/src/worker.js
profit/worker/src/amb.js profit/worker/src/brand.js profit/worker/src/brandguard.js profit/worker/src/costs.js profit/worker/src/worker.js`.split(/\s+/));
const THE_CLOCK = 'engine/worker/src/platform/time.js';
const HAND_CLOCK = /['"]America\/Chicago['"]|new Date\(\)\.toISOString\(\)\.slice\(0, ?10\)/;

function workerFiles() {
  const out = [];
  const walk = rel => {
    for (const name of readdirSync(join(REPO, rel), { withFileTypes: true })) {
      const r = `${rel}/${name.name}`;
      if (name.isDirectory()) { if (!['node_modules', 'vendor', 'samples', 'testkit'].includes(name.name)) walk(r); }
      else if (name.name.endsWith('.js')) out.push(r);
    }
  };
  for (const root of ['account-health/worker/src', 'profit/worker/src', 'engine/worker/src']) walk(root);
  return out;
}

test('no worker file types its own clock, except the ones not moved yet', () => {
  const found = workerFiles().filter(f => f !== THE_CLOCK && HAND_CLOCK.test(readFileSync(join(REPO, f), 'utf8')));
  const fresh = found.filter(f => !NOT_MOVED_YET.has(f));
  assert.deepEqual(fresh, [], 'use TEAM_TZ, dayIn or clockIn from engine/worker/src/platform/time.js');
  const done = [...NOT_MOVED_YET].filter(f => !found.includes(f));
  assert.deepEqual(done, [], 'these files no longer type a clock: take them off NOT_MOVED_YET');
});

test('the screens clock is a copy of the one clock', () => {
  const copy = readFileSync(join(REPO, 'profit/v5/clock.js'), 'utf8').replace(/\r\n/g, '\n');
  const src = readFileSync(join(REPO, THE_CLOCK), 'utf8').replace(/\r\n/g, '\n');
  assert.ok(copy.endsWith(src), 'run node engine/worker/tools/gen-lists.mjs');
});
