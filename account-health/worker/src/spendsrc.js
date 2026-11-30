/* The spend switch on account-health (backend one truth item 3). The one spend rule (engine numbers/spend.js) reads
 * Meta from the Meta sync ('platform', the default) or from Triple Whale ('tracker', the old total). The switch lives in
 * settings `spendSource`, the same row the profit worker and the engine read, so flipping it moves every screen, brief
 * and alert back together with no deploy. Read at most once a minute per isolate; a failed read keeps what it had. */
import { sourceOf, SPEND_SOURCE_DEFAULT } from '../../../engine/worker/src/numbers/spend.js';

let cur = { v: SPEND_SOURCE_DEFAULT, at: 0 };
const TTL = 60e3;

/** The switch as last read ('platform' or 'tracker'). */
export const spendSourceNow = () => cur.v;

/** Read the switch when the copy is over a minute old. Never throws. */
export async function refreshSpendSource(env, now = Date.now()) {
  if (now - cur.at < TTL) return cur.v;
  try {
    const row = env && env.DB ? await env.DB.prepare(`SELECT value FROM settings WHERE key = 'spendSource'`).first() : null;
    cur = { v: sourceOf(row && row.value), at: now };
  } catch { cur = { ...cur, at: now }; }
  return cur.v;
}

/** Tests only: forget the copy. */
export const resetSpendSource = () => { cur = { v: SPEND_SOURCE_DEFAULT, at: 0 }; };
