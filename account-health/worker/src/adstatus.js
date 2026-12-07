/* Each ad's own delivery status (audit 2026-12-06, group A line 10).
   ROOT CAUSE of "every ad shows Off inside a live ad set": `ads.status` existed in the schema but nothing ever wrote it.
   The structure sync read campaign and ad set status only, and the Ads > Meta tree read (profit hub.js / engine
   metabrand.js) sent ad rows with no status at all, so the page read every ad as Off and gave it no switch.
   This fills `ads.status` inside the structure sync (every 6 hours) and after a write from Locus.
     syncAdStatus(env, acct, { first, next })   first() -> page of /ads, next(url) -> the following page
   WHAT IS STORED (`storedStatus`): the ad's own switch decides. An ad whose configured `status` is PAUSED, ARCHIVED or
   DELETED is stored as that; an ad whose own switch is on is stored as Meta's `effective_status` (ACTIVE, ADSET_PAUSED,
   CAMPAIGN_PAUSED, or a review / issue state such as PENDING_REVIEW or DISAPPROVED). So a review state on the row always
   means "the ad's own switch is on": the page draws it On with the state as a label, and its switch pauses.
   FRESHNESS: every row carries `status_at`. A sync page writes only rows whose status_at is not later than the moment
   that page was ASKED for, so a write from Locus that landed while the sync ran is never put back. A read that reached
   the last page also marks the ads Meta no longer lists (archived or deleted) as ARCHIVED, including rows that never had
   a status (an ad archived before the first sync). A read cut short changes only the ads it saw. */

export const AD_STATUS_FIELDS = 'id,status,effective_status';
export const AD_STATUS_PAGE = 500;
export const AD_STATUS_PAGES = 20;
/** Every status Meta lists for an ad that is not archived or deleted (the edge then skips the archive). */
export const AD_LIVEISH = ['ACTIVE', 'PAUSED', 'CAMPAIGN_PAUSED', 'ADSET_PAUSED', 'PENDING_REVIEW', 'IN_PROCESS', 'WITH_ISSUES', 'DISAPPROVED', 'PREAPPROVED', 'PENDING_BILLING_INFO'];
const CHUNK = 400;

async function ensureCol(env) {
  await env.DB.prepare(`ALTER TABLE ads ADD COLUMN status_at TEXT`).run().catch(() => {});
}

/** The one status kept per ad: its own switch when that is off or gone, else Meta's effective status. */
export function storedStatus(a) {
  const own = String((a && a.status) || '').toUpperCase(), eff = String((a && a.effective_status) || '').toUpperCase();
  if (own === 'PAUSED' || own === 'ARCHIVED' || own === 'DELETED') return own;
  return eff || own || null;
}

/** Write one page of { id, status, effective_status } into ads (rows that exist only; the ads sync makes the rows).
    fetchedAt: when the page was asked for; a row stamped later (a Locus write since) is left alone. */
export async function writeAdStatus(env, actId, list, fetchedAt) {
  const rows = (list || []).map(a => ({ i: a && a.id ? String(a.id) : '', s: storedStatus(a) })).filter(a => a.i && a.s);
  for (let i = 0; i < rows.length; i += CHUNK) {
    const part = JSON.stringify(rows.slice(i, i + CHUNK));
    await env.DB.prepare(`UPDATE ads SET status = (SELECT json_extract(j.value, '$.s') FROM json_each(?2) j WHERE json_extract(j.value, '$.i') = ads.ad_id), status_at = ?3
      WHERE act_id = ?1 AND ad_id IN (SELECT json_extract(value, '$.i') FROM json_each(?2)) AND (status_at IS NULL OR status_at <= ?3)`).bind(actId, part, fetchedAt).run();
  }
  return rows.length;
}

export async function syncAdStatus(env, acct, { first, next, maxPages = AD_STATUS_PAGES, now = () => new Date().toISOString() }) {
  await ensureCol(env);
  const start = now();
  let at = start;
  let page = await first(), pages = 0, n = 0, whole = false;
  while (page) {
    n += await writeAdStatus(env, acct.act_id, page.data || [], at);
    pages++;
    const url = page.paging && page.paging.next;
    if (!url) { whole = true; break; }
    if (pages >= maxPages) break;
    at = now();
    page = await next(url);
  }
  let gone = 0;
  if (whole) {
    /* every ad of this account the read did not stamp (Meta no longer lists it), whatever it held, NULL included; a row
       Locus wrote after the read began carries a later stamp and is left alone */
    const r = await env.DB.prepare(`UPDATE ads SET status = 'ARCHIVED', status_at = ?2 WHERE act_id = ?1 AND (status IS NULL OR status <> 'ARCHIVED')
      AND (status_at IS NULL OR status_at < ?2)`).bind(acct.act_id, start).run();
    gone = (r && r.meta && r.meta.changes) || 0;
  }
  return { ads: n, pages, whole, archived: gone };
}

/** After a write from Locus: the ad's row takes the new status at once (stamped now, so a sync page read before the
    write cannot put the old one back), and the tree agrees before the next sync. */
export async function adStatusAfterWrite(env, adId, vals, now = () => new Date().toISOString()) {
  if (!vals) return;
  if (vals.status) {
    await ensureCol(env);
    await env.DB.prepare(`UPDATE ads SET status = ?2, status_at = ?3 WHERE ad_id = ?1`).bind(String(adId), String(vals.status), now()).run().catch(() => {});
  }
  if (vals.name) await env.DB.prepare(`UPDATE ads SET name = ?2 WHERE ad_id = ?1`).bind(String(adId), String(vals.name)).run().catch(() => {});
}
