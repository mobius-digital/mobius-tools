// Shared by the node tests: the sample world as the reader, the sample brands in the session. No DOM, no network.
import { setReader, fixtureFor, shapeSample, fixture, resetCache } from '../data.js';
import { setSession } from '../session.js';

globalThis.fetch = async () => { throw new Error('no network in tests'); };

export const NL = 'brand_northlake_golf', CK = 'brand_copper_kettle_pets', SS = 'brand_summit_sticks';
export const NOW = Date.parse('2026-11-28T18:10:00Z');   // Nov 28, 12:10pm Central: the fixtures' "last 7 days" are Nov 21 to 27
export const calls = [];

/** The fixture reader. overrides: { '<fixture name>': json or (json) => json } swaps one answer. */
export async function useFixtures(overrides = {}) {
  setReader(async (path, { worker }) => {
    calls.push(worker + ' ' + path);
    const f = fixtureFor(path, worker);
    if (!f) throw Object.assign(new Error('No sample fixture for ' + worker + ' ' + path), { status: 0 });
    let j = await fixture(f.name);
    if (f.name in overrides) { const o = overrides[f.name]; j = typeof o === 'function' ? o(j) : structuredClone(o); }
    if (j instanceof Error) throw j;
    return shapeSample(j, f);
  }, { sample: true });
  resetCache();
  const me = await fixture('me');
  const { brands } = await fixture('brands');
  setSession({ me: { ...me, role: overrides.role || 'owner' }, brands, brand: null, asClient: false });
}

let n = 0, failed = 0;
export async function ok(name, fn) {
  try { await fn(); n++; console.log('ok   ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + String((e && e.message) || e).split('\n').slice(0, 16).join('\n     ')); }
}
export function done(file) {
  console.log(`${file}: ${n} passed, ${failed} failed`);
  if (failed) process.exitCode = 1;
  /* a page module left a timer running (prod-drag-v7 did): exit once the result is printed, so CI never waits out the
     5 minute limit on a file that already passed */
  setTimeout(() => process.exit(process.exitCode || 0), 300).unref();
}
