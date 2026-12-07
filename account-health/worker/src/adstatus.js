/* Each ad's own delivery status (audit 2026-12-06, group A line 10).
   ROOT CAUSE of "every ad shows Off inside a live ad set": `ads.status` existed in the schema but nothing ever wrote it.
   The structure sync read campaign and ad set status only, and the Ads > Meta tree read (profit hub.js / engine
   metabrand.js) sent ad rows with no status at all, so the page read every ad as Off and gave it no switch.
   This fills `ads.status` with Meta's effective_status (the same field the campaign and ad set rows carry), inside
   the structure sync (every 6 hours) and after a write from Locus.
     syncAdStatus(env, acct, { first, next })   first() -> page of /ads, next(url) -> the following page
   A read that reached the last page also marks the ads Meta no longer lists (archived or deleted) as ARCHIVED, so an
   archived ad never keeps an old ACTIVE. A read cut short by the page cap changes only the ads it saw. */

export const AD_STATUS_FIELDS = 'id,effective_status';
export const AD_STATUS_PAGE = 500;
export const AD_STATUS_PAGES = 20;
/** Every status Meta lists for an ad that is not archived or deleted (the edge then skips the archive). */
export const AD_LIVEISH = ['ACTIVE', 'PAUSED', 'CAMPAIGN_PAUSED', 'ADSET_PAUSED', 'PENDING_REVIEW', 'IN_PROCESS', 'WITH_ISSUES', 'DISAPPROVED', 'PREAPPROVED', 'PENDING_BILLING_INFO'];
const CHUNK = 400;

async function ensureCol(env) {
  await env.DB.prepare(`ALTER TABLE ads ADD COLUMN status_at TEXT`).run().catch(() => {});
}

/** Write one page of { id, effective_status } into ads (rows that exist only; the ads sync makes the rows). */
export async function writeAdStatus(env, actId, list, at) {
  const rows = (list || []).filter(a => a && a.id && a.effective_status).map(a => ({ i: String(a.id), s: String(a.effective_status) }));
  for (let i = 0; i < rows.length; i += CHUNK) {
    const part = JSON.stringify(rows.slice(i, i + CHUNK));
    await env.DB.prepare(`UPDATE ads SET status = (SELECT json_extract(j.value, '$.s') FROM json_each(?2) j WHERE json_extract(j.value, '$.i') = ads.ad_id), status_at = ?3
      WHERE act_id = ?1 AND ad_id IN (SELECT json_extract(value, '$.i') FROM json_each(?2))`).bind(actId, part, at).run();
  }
  return rows.length;
}

export async function syncAdStatus(env, acct, { first, next, maxPages = AD_STATUS_PAGES, now = () => new Date().toISOString() }) {
  await ensureCol(env);
  const at = now();
  let page = await first(), pages = 0, n = 0, whole = false;
  while (page) {
    n += await writeAdStatus(env, acct.act_id, page.data || [], at);
    pages++;
    const url = page.paging && page.paging.next;
    if (!url) { whole = true; break; }
    if (pages >= maxPages) break;
    page = await next(url);
  }
  let gone = 0;
  if (whole) {
    const r = await env.DB.prepare(`UPDATE ads SET status = 'ARCHIVED', status_at = ?2 WHERE act_id = ?1 AND status IS NOT NULL AND status <> 'ARCHIVED' AND (status_at IS NULL OR status_at < ?2)`).bind(acct.act_id, at).run();
    gone = (r && r.meta && r.meta.changes) || 0;
  }
  return { ads: n, pages, whole, archived: gone };
}

/** After a write from Locus: the ad's row takes the new status at once, so the tree agrees before the next sync. */
export async function adStatusAfterWrite(env, adId, vals) {
  if (!vals) return;
  if (vals.status) await env.DB.prepare(`UPDATE ads SET status = ?2 WHERE ad_id = ?1`).bind(String(adId), String(vals.status)).run().catch(() => {});
  if (vals.name) await env.DB.prepare(`UPDATE ads SET name = ?2 WHERE ad_id = ?1`).bind(String(adId), String(vals.name)).run().catch(() => {});
}
