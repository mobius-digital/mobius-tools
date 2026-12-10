/* AN EMAIL FLOW STOPPED SENDING (2026-12-10, Hiro game plan step 10). The read behind the automations trigger
 * `flow_stopped` (automations.js). No new Klaviyo read: it uses klaviyo.js `flows_report` for two date ranges (the
 * last N finished days, and the 28 days before them), the same cached read the Email page's Flows tab makes (kept
 * 6 hours per range, so the hourly job costs Klaviyo at most two reports a brand a day).
 *
 * The rule, in plain words: a flow that sent at least MIN_PRIOR messages in the 28 days before, and is not switched off
 * on purpose, has sent under a tenth of its usual for the last N days (its 28 day pace scaled to N days, and at least
 * MIN_EXPECTED messages expected). Zero sends is the common case; "far below" catches a flow that is half broken.
 *
 * What it can tell and what it cannot:
 *  - Klaviyo says a flow's status: live (sending), manual (built but switched off) or draft. A manual or draft flow is
 *    off on purpose, so it is left out and the log says so. A flow with no status is counted as live, and said.
 *  - An archived flow, or one no longer in Klaviyo's flow list (deleted), is left out too: it stopped on purpose.
 *  - A flow can go quiet because nobody set it off (no sign ups, no carts left, a slow week). Klaviyo cannot tell that
 *    apart from a broken flow, so the message says so and names the usual pace, never "it is broken".
 *  - KLAVIYO ONLY. Ice & Gold sends with Attentive, which is not connected directly (settings emailTool:<brand> =
 *    'attentive'), and a brand with no Klaviyo key has nothing to read. Both are skipped with that said. */

export const PRIOR_DAYS = 28;
export const MIN_PRIOR = 20;       // messages in the 28 days before: a flow under this sends too rarely to judge
export const MIN_EXPECTED = 5;     // messages expected in the last N days
export const FAR_BELOW = 0.1;      // under a tenth of the usual counts as stopped
const OFF = { manual: 'switched off in Klaviyo (manual)', draft: 'still a draft in Klaviyo' };

/** Pure. recent and prior are flows_report answers ({ flows: [{ id, name, status, recipients }] }). days = N.
 *  -> { stopped: [{ id, name, status, sent, expected, prior, status_known }], left: [why], counted } */
export function stoppedFlows(recent, prior, days) {
  const list = (recent && recent.flows) || [];
  const now = Object.fromEntries(list.map(f => [f.id, f]));
  const stopped = [], left = [];
  let counted = 0;
  /* the recent read lists every flow Klaviyo still has (not archived, sending or not): with no list at all, nothing
     can be told apart, so nothing is judged */
  if (!list.length) return { stopped, left: ['Klaviyo listed no flows this time, so nothing was judged'], counted };
  for (const f of (prior && prior.flows) || []) {
    const before = +f.recipients || 0;
    if (before < MIN_PRIOR) continue;
    const cur = now[f.id];
    /* archived (on purpose) or gone from Klaviyo (deleted, or archived with no sends): not a stop */
    if ((cur && cur.archived) || (!cur && f.archived)) { left.push(`${f.name || f.id} is archived in Klaviyo, so it was not counted`); continue; }
    if (!cur || cur.deleted) { left.push(`${f.name || f.id} is no longer in Klaviyo's flow list (deleted or archived), so it was not counted`); continue; }
    const st = String(cur.status || f.status || '').toLowerCase();
    if (OFF[st]) { left.push(`${f.name || f.id} is ${OFF[st]}, so it was not counted`); continue; }
    counted++;
    const expected = before / PRIOR_DAYS * days;
    if (expected < MIN_EXPECTED) continue;
    const sent = +cur.recipients || 0;
    if (sent > expected * FAR_BELOW) continue;
    stopped.push({ id: f.id, name: f.name || f.id, status: st || null, status_known: !!st, sent, expected: Math.round(expected), prior: before });
  }
  return { stopped, left, counted };
}

/** The one sentence for a stopped flow. */
export function flowLine(brand, f, days) {
  const pace = `about ${f.expected.toLocaleString('en-US')} in ${days} day${days === 1 ? '' : 's'} at its usual pace`;
  const what = f.sent === 0 ? `has sent nothing for ${days} day${days === 1 ? '' : 's'}` : `sent only ${f.sent.toLocaleString('en-US')} in ${days} day${days === 1 ? '' : 's'}`;
  return `${brand}: the Klaviyo flow "${f.name}" ${what} (${pace}). It may be broken, or nobody set it off.${f.status_known ? '' : ' Klaviyo did not say whether it is switched on, so it was counted as on.'}`;
}
export const HOW_FLOW = `Counts the messages each Klaviyo flow sent in the last finished days against its own pace over the ${PRIOR_DAYS} days before. It sets off when a flow that sent at least ${MIN_PRIOR} messages in those ${PRIOR_DAYS} days sends under a tenth of its usual. Flows switched off, still a draft, archived or deleted in Klaviyo are left out. A quiet flow can also mean nobody set it off, and Klaviyo cannot tell those apart. Klaviyo brands only: a brand on Attentive or with no Klaviyo key is skipped.`;
