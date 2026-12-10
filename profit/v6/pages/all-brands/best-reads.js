/* All brands > Best sends and ads: the reads, GET only, three brands at a time.
     ads       metrics.js ads(brand, win)           profit GET /api/hub/creative (Meta spend, Triple Whale last click
                                                    always: one model for every brand, whatever a person saved)
     sends     email reads.js klaviyoFor(campaigns)  ah GET /api/klaviyo?what=campaigns (newest 60 sends, 90 days results)
   Each brand's own Last 7 or Last 30 days in its own time zone. A failed read comes back as state 'error' with the
   reason; the ranking (best-model.js) lists it as not counted. No writes. */
import { ads } from '../../metrics.js';
import { windowFor } from '../../window.js';
import { klaviyoFor } from '../email/reads.js';
import { campaignsModel } from '../email/model.js';

async function pool(list, n, fn) {
  const out = new Array(list.length);
  let at = 0;
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => { while (at < list.length) { const i = at++; out[i] = await fn(list[i]); } }));
  return out;
}
const why = e => String((e && e.message) || e || 'The read failed');

/** -> { ads: [{ brand, rows, state, note }], sends: [{ brand, model }], span } */
export async function loadBest(brands, span, now = Date.now()) {
  const live = (brands || []).filter(b => !b.status || b.status === 'active');
  const per = await pool(live, 3, async b => {
    const win = windowFor(b, { preset: span.preset }, now);
    const [a, c] = await Promise.all([
      ads(b, win, { model: 'tw_pixel' }).then(rows => ({ brand: b, rows, state: rows.state || 'ok', note: rows.stateNote || null })).catch(e => ({ brand: b, rows: [], state: 'error', note: why(e) })),
      klaviyoFor(b, 'campaigns').then(r => ({ brand: b, model: campaignsModel({ camps: r.error ? { error: r.error } : r.data, hub: null, win, tz: b.tz || 'America/Chicago' }) }))
        .catch(e => ({ brand: b, model: { error: why(e) } })),
    ]);
    return { a, c };
  });
  return { ads: per.map(x => x.a), sends: per.map(x => x.c), span };
}
