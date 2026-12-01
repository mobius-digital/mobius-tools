/* AD TAGS (2026-12-01, Locus own tracking 1/5): one tag standard for Meta, Google and TikTok, a check of every live ad
   by tag state per brand, and a staged apply that is dry by default. Why so careful: the Oct 20 bulk url_tags pass put
   62 live Lucky ads back into Learning and MER fell 2.09 -> 1.25. So a live ad is touched only on the owner's dry: false,
   untagged and partial only by default, 10 ads per call, 3 per ad set a day, Learning sets skipped, every write through
   metawrite.js locusWrite (brand and Manage checks, p_meta_write, Change Log, undo). New ads: TW_URL_TAGS = metaTags().
   metawrite.js is imported only inside functions, because it imports this file and calls metaTags() while it loads. */
import { adsCustomer, adsQuery, adsError, adsAccountSuffix } from './google.js';
import { tiktokStatus, tiktokLink, tt } from './tiktok.js';

const clip = (s, n) => String(s ?? '').slice(0, n);
const parse = (v, fb) => { if (v == null) return fb; if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch { return fb; } };
const mw = () => import('./metawrite.js');

/* ---------------- the standard ---------------- */
/** Decision D1 (pending Cole): utm_content carries the ad id instead of the ad name. Shopify's order journey keeps only
 *  the five UTM fields, so the id has to ride in one of them. Flip to false to keep the ad name. */
export const utmContentIsId = true;
const ID = '{{ad.id}}';
const CONTENT = () => (utmContentIsId ? ID : '{{ad.name}}');
/** The Meta url_tags. keepTw: false drops tw_source and tw_adid once a brand leaves Triple Whale. */
export function metaTags({ keepTw = true } = {}) {
  return [
    'utm_source=facebook', 'utm_medium=paid', 'utm_campaign={{campaign.name}}', 'utm_term={{adset.name}}', `utm_content=${CONTENT()}`,
    'lc_src=meta', `lc_adid=${ID}`, 'lc_asid={{adset.id}}', 'lc_cid={{campaign.id}}', 'lc_pl={{placement}}',
    ...(keepTw ? ['tw_source={{site_source_name}}', `tw_adid=${ID}`] : []),
  ].join('&');
}
export const META_TAGS = metaTags();
/** Google Ads account final URL suffix. No campaign name macro, so utm_campaign is the id. Auto-tagging stays on. */
export const GOOGLE_SUFFIX = 'utm_source=google&utm_medium=cpc&utm_campaign={campaignid}&utm_content={creative}&utm_term={keyword}'
  + '&lc_src=google&lc_adid={creative}&lc_asid={adgroupid}&lc_cid={campaignid}&lc_nw={network}&lc_dev={device}';
/** TikTok, pasted on the landing page URL. UNVERIFIED macro names (TikTok docs, no live click yet). No TikTok write. */
export const TIKTOK_TAGS = 'utm_source=tiktok&utm_medium=paid&utm_campaign=__CAMPAIGN_NAME__&utm_term=__AID_NAME__'
  + '&utm_content=__CID__&lc_src=tiktok&lc_adid=__CID__&lc_asid=__AID__&lc_cid=__CAMPAIGN_ID__';
export const TIKTOK_UNVERIFIED = 'TikTok macro names are not checked against a live click yet.';
export const LEARNING_WARNING = 'Meta reviews the ad again and the ad set may re-enter Learning.';

/** "a=1&b=2" (a leading ? is fine) -> Map in order. A key seen twice keeps its first value. */
export function parseTags(str) {
  const m = new Map();
  for (const part of String(str || '').replace(/^[?&]+/, '').split('&')) {
    const i = part.indexOf('='), k = (i < 0 ? part : part.slice(0, i)).trim();
    if (k && !m.has(k)) m.set(k, i < 0 ? '' : part.slice(i + 1));
  }
  return m;
}
/* Keys the standard owns: replaced by the standard, or dropped when the standard leaves them out (keepTw: false). */
const OURS = /^(utm_(source|medium|campaign|term|content)|lc_[a-z]+|tw_source|tw_adid)$/;
/** The standard first, then every key of `existing` we do not own (trybe_adid, utm_id, ...). Never a duplicate key. */
export function mergeTags(existing, standard = META_TAGS) {
  const out = new Map(parseTags(standard));
  for (const [k, v] of parseTags(existing)) if (!OURS.test(k) && !out.has(k)) out.set(k, v);
  return [...out].map(([k, v]) => `${k}=${v}`).join('&');
}

/** The landing page of a creative, wherever Meta keeps it. */
export function linkOf(c = {}) {
  const s = c.object_story_spec || {};
  return s.link_data?.link || s.video_data?.call_to_action?.value?.link || s.template_data?.link
    || c.asset_feed_spec?.link_urls?.[0]?.website_url || '';
}
const linkQuery = link => (String(link || '').includes('?') ? parseTags(String(link).split('?')[1].split('#')[0]) : new Map());
/** Does the landing page link itself carry a key the standard owns (utm_*, lc_*, tw_*)? */
export const linkHasOurTags = link => [...linkQuery(link).keys()].some(k => OURS.test(k));
/** The url_tags of a creative, read the same way by the check and the write. */
export const tagsOf = (c = {}) => c.url_tags || c.asset_feed_spec?.link_urls?.[0]?.url_tags || '';
/** 'standard' | 'legacy' | 'partial' | 'untagged'.
 *  standard: lc_adid and utm_content are the ad id, plus source, medium and campaign.
 *  legacy:   an ad id tag is there (tw_adid or lc_adid) but not the standard: our pixel can credit it, the Shopify
 *            journey only by ad name.
 *  partial:  some UTMs, no ad id, or the link itself hard-codes tags we own (then it is never standard).
 *  untagged: nothing. */
export function metaTagState(urlTags, link) {
  const t = parseTags(urlTags);
  const q = linkQuery(link);
  /* the link itself hard-codes tags we own: after tagging the landing URL would carry both sets, so it is never standard */
  if ([...q.keys()].some(k => OURS.test(k))) return 'partial';
  const get = k => (t.has(k) ? t.get(k) : q.get(k));
  const has = k => t.has(k) || q.has(k);
  if (get('lc_adid') === ID && get('utm_content') === CONTENT() && has('utm_source') && has('utm_medium') && has('utm_campaign')) return 'standard';
  if (get('tw_adid') === ID || get('lc_adid') === ID) return 'legacy';
  if ([...t.keys(), ...q.keys()].some(k => /^utm_/.test(k))) return 'partial';
  return 'untagged';
}
const STATES = ['standard', 'legacy', 'partial', 'untagged'];
const countOf = rows => Object.fromEntries([['live', rows.length], ...STATES.map(s => [s, rows.filter(r => r.state === s).length])]);

/* ---------------- the checks (reads only) ---------------- */
const AD_FIELDS = 'id,name,effective_status,adset_id,campaign_id,adset{name},creative{id,url_tags,effective_object_story_id,object_story_spec,asset_feed_spec}';
/* Every status Meta still counts as live. A creative swap puts an ad back in review (PENDING_REVIEW / IN_PROCESS), so
   the ad set cap must still see those ads; only ACTIVE ones are picked for tagging. */
export const LIVE_STATUSES = ['ACTIVE', 'IN_PROCESS', 'WITH_ISSUES', 'PENDING_REVIEW', 'PREAPPROVED'];
const PAGE = 100, PAGES = 15;
/** Every live ad of the brand's Meta accounts with its tag state. -> { accounts, rows, counts, truncated } */
export async function metaTagCheck(env, d, brandId) {
  const M = await mw();
  const metas = await M.metaActs(env, brandId);
  if (!metas.length) return { connected: false, rows: [], counts: countOf([]) };
  const rows = [], accounts = [];
  let truncated = false;
  for (const m of metas) {
    let ads;
    try { ads = await M.gall(d, env, `${m.act}/ads`, { fields: AD_FIELDS, filtering: [{ field: 'effective_status', operator: 'IN', value: LIVE_STATUSES }], limit: String(PAGE) }, PAGES); }
    catch (e) { accounts.push({ act: m.act, name: m.name, error: e.message }); continue; }
    /* gall stops at PAGES pages: a full last page means there may be more we did not read */
    const cut = ads.length >= PAGE * PAGES;
    truncated = truncated || cut;
    accounts.push({ act: m.act, name: m.name, ads: ads.length, ...(cut ? { truncated: true } : {}) });
    for (const a of ads) {
      const c = a.creative || {};
      const tags = tagsOf(c);
      const link = linkOf(c);
      rows.push({ id: String(a.id), name: a.name, act: m.act, effective_status: a.effective_status || null, adset_id: String(a.adset_id || ''), adset: a.adset?.name || null, campaign_id: String(a.campaign_id || ''),
        creative: c.id || null, post: c.effective_object_story_id || null, tags: clip(tags, 600), link: clip(link, 300), state: metaTagState(tags, link), ...(linkHasOurTags(link) ? { link_utms: true } : {}) });
    }
  }
  return { connected: true, accounts, rows, counts: countOf(rows), ...(truncated ? { truncated: true } : {}) };
}

const PMAX_SHOP = new Set(['SHOPPING', 'PERFORMANCE_MAX']);
/** The Google Ads account suffix against the standard, campaigns that override it, and Shopping / PMax flagged. */
export async function googleTagCheck(env, act) {
  const cid = await adsCustomer(env, act);
  if (!cid) return { connected: false };
  try {
    const cust = ((await adsQuery(env, cid, 'SELECT customer.final_url_suffix, customer.tracking_url_template, customer.auto_tagging_enabled FROM customer')).results || [])[0]?.customer || {};
    const camps = ((await adsQuery(env, cid, "SELECT campaign.id, campaign.name, campaign.advertising_channel_type, campaign.final_url_suffix, campaign.tracking_url_template FROM campaign WHERE campaign.status = 'ENABLED'")).results || [])
      .map(r => r.campaign || {});
    const suffix = cust.finalUrlSuffix || '';
    const state = suffix === GOOGLE_SUFFIX ? 'ok' : suffix ? 'other' : 'none';
    const overrides = camps.filter(c => (c.finalUrlSuffix && c.finalUrlSuffix !== GOOGLE_SUFFIX) || c.trackingUrlTemplate)
      .map(c => ({ id: String(c.id), name: c.name, type: c.advertisingChannelType, suffix: c.finalUrlSuffix || null, template: c.trackingUrlTemplate || null }));
    const feed = camps.filter(c => PMAX_SHOP.has(c.advertisingChannelType))
      .map(c => ({ id: String(c.id), name: c.name, type: c.advertisingChannelType, note: 'Campaign-level credit only; feed links may carry Shopify product_sync UTMs.' }));
    return { connected: true, customer: cid, state, suffix, template: cust.trackingUrlTemplate || null, auto_tagging: cust.autoTaggingEnabled !== false, overrides, feed, campaigns: camps.length };
  } catch (e) { return { connected: true, customer: cid, error: `Google Ads did not answer: ${adsError(e)}` }; }
}

/** TikTok: a read only check of each enabled ad's landing page. Not connected or not linked: the paste string. */
export async function tiktokTagCheck(env, act, d) {
  const st = await tiktokStatus(env).catch(() => ({ connected: false }));
  const link = st.connected ? await tiktokLink(env, act).catch(() => ({})) : {};
  if (!st.connected || !link.advertiser_id) return { connected: !!st.connected, linked: !!link.advertiser_id, paste: TIKTOK_TAGS, unverified: TIKTOK_UNVERIFIED };
  try {
    const tok = parse(await d.getSetting(env, 'tiktok_tokens'), {})?.access_token;
    const q = `advertiser_id=${link.advertiser_id}&fields=${encodeURIComponent(JSON.stringify(['ad_id', 'ad_name', 'landing_page_url', 'operation_status']))}&page_size=200`;
    const j = await tt(env, `/ad/get/?${q}`, { token: tok });
    const rows = (j.list || []).filter(a => a.operation_status === 'ENABLE').map(a => {
      const t = parseTags(String(a.landing_page_url || '').split('?')[1] || '');
      const state = t.get('lc_adid') === '__CID__' && t.get('utm_content') === '__CID__' ? 'standard' : [...t.keys()].some(k => /^utm_/.test(k)) ? 'partial' : 'untagged';
      return { id: String(a.ad_id), name: a.ad_name, link: clip(a.landing_page_url, 300), state };
    });
    return { connected: true, linked: true, rows, counts: countOf(rows), untagged: rows.filter(r => r.state !== 'standard').length, paste: TIKTOK_TAGS, unverified: TIKTOK_UNVERIFIED };
  } catch (e) { return { connected: true, linked: true, error: e.message, paste: TIKTOK_TAGS, unverified: TIKTOK_UNVERIFIED }; }
}

/* ---------------- the guard every tag write passes (the card path and the staged apply) ----------------
   At most MAX_PER_SET_DAY tag writes per ad set in the last 24 hours (undone writes count: an undo is a second creative
   swap on the same set), and no ad set in Learning (or whose Learning state cannot be read) unless forced. Fails closed:
   a failed count is a refusal. ctx may carry memos from applyBatch: adtagsSets (ad id -> ad set id), adtagsExtra (dry
   picks of this run per ad set), adtagsLearning (ad set id -> status), adtagsForce. */
export const MAX_PER_CALL = 10, MAX_PER_SET_DAY = 3;
const wait = (why, text) => ({ error: text, need: 'wait', held: { why } });
async function tagWritesToday(env, brand) {
  const since = new Date(Date.now() - 864e5).toISOString();
  return (await env.DB.prepare(`SELECT object FROM p_meta_write WHERE brand = ?1 AND action = 'meta_url_tags' AND at >= ?2`).bind(brand, since).all()).results || [];
}
async function setGuard(env, d, M, brand, adsetId, ctx = {}) {
  let rows;
  try { rows = await tagWritesToday(env, brand); }
  catch (e) { return wait('unknown', `Could not count today's tag writes (${e.message}). Nothing was written.`); }
  const sets = ctx.adtagsSets || new Map();
  let n = (ctx.adtagsExtra && ctx.adtagsExtra.get(adsetId)) || 0;
  for (const w of rows) {
    const id = String(w.object);
    if (!sets.has(id)) {
      try { sets.set(id, String((await M.gget(d, env, id, { fields: 'adset_id' })).adset_id || '')); }
      catch (e) { return wait('unknown', `Could not read the ad set of ad ${id}, tagged in the last 24 hours (${e.message}). Nothing was written.`); }
    }
    if (sets.get(id) === adsetId) n++;
  }
  if (n >= MAX_PER_SET_DAY) return wait('cap', `${MAX_PER_SET_DAY} ads in this ad set were tagged in the last 24 hours.`);
  if (ctx.adtagsForce) return null;
  const memo = ctx.adtagsLearning || new Map();
  if (!memo.has(adsetId)) memo.set(adsetId, await M.gget(d, env, adsetId, { fields: 'learning_stage_info' }).then(a => a.learning_stage_info?.status || null).catch(() => 'UNKNOWN'));
  if (memo.get(adsetId) === 'LEARNING') return wait('learning', 'The ad set is in Learning. Wait until it leaves Learning.');
  if (memo.get(adsetId) === 'UNKNOWN') return wait('learning', 'Could not read the ad set\'s Learning state.');
  return null;
}
/* Meta refusals that mean "we may not edit this ad" (a creator partnership, no Page permission, a Shop ad). Anything
   else (a rate limit, a token error) is an error, not a lock. */
const LOCK_RE = /permission|partner|branded content|shop|not authori[sz]ed|cannot be edited|can't be edited|not allowed to edit/i;

/* ---------------- the write: one ad's url_tags (an action like metawrite's) ---------------- */
/* The method of the Oct 20 pass: Meta cannot edit a creative, so a new creative is made on the SAME post
   (object_story_id = the ad's effective_object_story_id, so likes and comments stay; asset_feed_spec kept when real)
   with url_tags = mergeTags(existing, standard), checked first with validate_only, then the ad swaps to it. Before and
   after are creative ids, so meta_undo puts the old creative back. */
export function urlTagsAction(d) {
  return {
    name: 'meta_url_tags',
    description: `Put the Locus tag standard on one live Meta ad (a copy of its creative on the same post, so likes and comments stay; tags we do not own, like trybe_adid, are kept). ${LEARNING_WARNING} At most 3 per ad set a day; ad sets in Learning are refused. Use the staged apply (/api/adtags/apply) for more than one ad.`,
    input_schema: { type: 'object', properties: { brand: { type: 'string' }, target: { type: 'string', description: 'The ad id.' }, reason: { type: 'string' }, force: { type: 'boolean', description: 'Only when Cole said to tag an ad set that is in Learning.' } }, required: ['brand', 'target', 'reason'] },
    propose: async (env, input, h, ctx) => {
      const M = await mw();
      const r = await M.prep(env, d, { ...input, level: 'ad' }, ctx, 'ad'); if (r.error) return r;
      const ad = await M.gget(d, env, r.obj.id, { fields: 'name,adset_id,creative{id,name,url_tags,effective_object_story_id,object_story_id,object_story_spec,asset_feed_spec}' });
      const c = ad.creative || {};
      const adset = String(ad.adset_id || r.obj.adset_id || '');
      const held = await setGuard(env, d, M, r.brand.act_id, adset, { ...ctx, adtagsForce: !!(input.force || ctx?.adtagsForce) });
      if (held) return held;
      const story = c.effective_object_story_id || c.object_story_id;
      if (!story) return { error: `"${ad.name}" has no post behind its creative, so a tagged copy cannot keep its likes and comments. Tag it in Ads Manager.`, locked: true };
      if (linkHasOurTags(linkOf(c))) return { error: `"${ad.name}" has UTM tags written into its link. Take the UTMs out of the link in Ads Manager first.`, locked: true };
      const was = tagsOf(c);
      const next = mergeTags(was, metaTags());
      if (metaTagState(was, linkOf(c)) === 'standard' || next === was) return { error: `"${ad.name}" already has the standard tags.` };
      const afsReal = c.asset_feed_spec && ['images', 'videos', 'bodies', 'titles', 'link_urls'].some(k => Array.isArray(c.asset_feed_spec[k]) && c.asset_feed_spec[k].length);
      const params = { name: clip(`${c.name || ad.name} (tags ${new Date().toISOString().slice(0, 10)})`, 300), object_story_id: story, url_tags: next, ...(afsReal ? { asset_feed_spec: c.asset_feed_spec } : {}) };
      const bad = await M.validate(d, env, `${r.act}/adcreatives`, params);
      if (bad) return { error: bad, locked: LOCK_RE.test(bad) };
      const line = `Tag ad "${ad.name}" with the Locus standard`;
      return { summary: `${r.brand.name}: ${line}`,
        detail: `Tags before: ${was || '(none)'}\nTags after: ${next}\nCreative ${c.id} -> a copy on the same post (likes and comments stay).\n${LEARNING_WARNING}${input.force ? '\nForced past Learning.' : ''}\nWhy: ${clip(input.reason, 300)}`,
        patch: { action: 'meta_url_tags', act: r.act, brand: r.brand.act_id, level: 'ad', id: r.obj.id, name: r.obj.name, adset,
          reason: clip(input.reason, 300), client_why: input.client_why ? clip(input.client_why, 600) : null, proposer: ctx?.who || null,
          old: c.id, params, force: !!input.force, before: { url_tags: was, creative: c.id }, after: { url_tags: next }, logLine: `${line}: creative ${c.id} -> tagged copy` } };
    },
    apply: async (env, p, h, ctx) => {
      const M = await mw();
      const held = await setGuard(env, d, M, p.brand, p.adset, { ...ctx, adtagsForce: !!(p.force || ctx?.adtagsForce) }); // again: a card may be tapped later
      if (held) return held;
      const now = await M.gget(d, env, p.id, { fields: 'creative{id}' });
      if (now.creative?.id !== p.old) return { error: `"${p.name}" changed creative since this card was made. Nothing was written; ask again.` };
      const cr = await M.gpost(d, env, `${p.act}/adcreatives`, p.params);
      await M.gpost(d, env, p.id, { creative: { creative_id: cr.id } });
      let wid;
      try { wid = await M.record(env, p, ctx, { before: { creative: { creative_id: p.old } }, after: { creative: { creative_id: cr.id } }, summary: p.logLine, category: 'creative' }); }
      catch (e) { return { ok: true, write: null, unrecorded: true, note: `Ad "${p.name}" now carries the standard tags (creative ${cr.id}), but the Change Log write failed (${e.message}): undo it by hand in Ads Manager (old creative ${p.old}).` }; }
      return { ok: true, write: wid, note: `Ad "${p.name}" now carries the standard tags (creative ${cr.id}). ${LEARNING_WARNING} Logged (undo: ${wid}; an undo swaps the creative back and Meta reviews the ad again).` };
    },
  };
}

/* ---------------- the staged apply ---------------- */
/** body { act, platform: 'meta', ids?, states?, include_legacy?, limit?, dry?, force?, reason?, client_why? }, ctx { who }. skip: ad ids to leave out (the page sends those a Check found locked).
 *  dry defaults to true: every ad is proposed (Meta checks it with validate_only) and nothing is written. The ad set cap
 *  and the Learning skip live in the write's own guard (setGuard), shared with the card path. */
export async function applyBatch(env, d, body = {}, ctx = {}) {
  const M = await mw();
  if ((body.platform || 'meta') !== 'meta') return { error: 'Only Meta tags can be applied here. Google is one account setting (Brand settings); TikTok is pasted by hand.' };
  const act = String(body.act || '');
  const dry = body.dry !== false;
  if (!dry && !String(ctx.who || '').trim()) return { error: 'Say who is making this change: add "by" to the body.' };
  const asked = Array.isArray(body.states) && body.states.length ? body.states : ['untagged', 'partial'];
  const states = asked.filter(s => s === 'untagged' || s === 'partial' || (s === 'legacy' && body.include_legacy));
  if (body.include_legacy && !states.includes('legacy')) states.push('legacy');
  const limit = Math.min(MAX_PER_CALL, Math.max(1, Math.floor(+body.limit || MAX_PER_CALL)));
  const check = await metaTagCheck(env, d, act);
  if (!check.connected) return { error: 'This brand has no Meta ad account connected.' };
  const bad = (check.accounts || []).find(a => a.error);
  if (bad) return { error: `Could not read every ad of this brand (${bad.error}). Nothing was written.` };
  const ids = Array.isArray(body.ids) && body.ids.length ? new Set(body.ids.map(String)) : null;
  /* only ACTIVE ads are tagged; every live ad (in review too) maps a past write to its ad set */
  const skip = new Set((Array.isArray(body.skip) ? body.skip : []).map(String));
  const pool = check.rows.filter(r => r.effective_status === 'ACTIVE' && (!ids || ids.has(r.id)) && !skip.has(r.id) && states.includes(r.state));
  const sets = new Map(check.rows.map(r => [r.id, r.adset_id]));
  /* fail closed before anything: the day's writes must be countable and each one's ad set known */
  let done;
  try { done = await tagWritesToday(env, act); } catch (e) { return { error: `Could not count today's tag writes (${e.message}). Nothing was written.` }; }
  for (const w of done) {
    const id = String(w.object);
    if (sets.has(id)) continue;
    try { sets.set(id, String((await M.gget(d, env, id, { fields: 'adset_id' })).adset_id || '')); }
    catch (e) { return { error: `Could not read the ad set of ad ${id}, tagged in the last 24 hours (${e.message}). Nothing was written.` }; }
  }
  const extra = new Map();
  const c = { ...ctx, adtagsSets: sets, adtagsExtra: extra, adtagsLearning: new Map(), adtagsForce: !!body.force };
  const out = [];
  let picked = 0, tries = 0;
  for (const row of pool) {
    const base = { id: row.id, name: row.name, adset_id: row.adset_id, adset: row.adset, state: row.state };
    if (picked >= limit || tries >= limit * 3) { out.push({ ...base, result: 'later', why: picked >= limit ? `Over ${limit} ads in one call. Run again for the rest.` : 'Too many ads could not be tagged in this run. Run again for the rest.' }); continue; }
    if (row.link_utms) /* known locked from the check: no try, no Graph call */ { out.push({ ...base, result: 'locked', why: 'UTM tags are written into the link. Take the UTMs out of the link in Ads Manager first.' }); continue; }
    tries++;
    let r;
    try { r = await M.locusWrite(env, d, { act, kind: 'url_tags', level: 'ad', object: row.id, dry, reason: clip(body.reason || 'Locus tag standard (staged apply)', 300), ...(body.client_why ? { client_why: body.client_why } : {}) }, c); }
    catch (e) { r = { error: e.message }; }
    if (r.error) { out.push({ ...base, result: r.need === 'wait' ? 'skipped' : r.locked ? 'locked' : 'error', why: r.error }); continue; }
    picked++;
    if (dry || !r.write) /* dry picks and unrecorded writes; recorded ones are counted from D1 */ extra.set(row.adset_id, (extra.get(row.adset_id) || 0) + 1);
    out.push({ ...base, result: dry ? 'ready' : 'done', ...(dry ? { detail: r.detail } : { write: r.write || null, ...(r.write ? {} : { why: r.note }) }) });
  }
  return { ok: true, dry, act, states, limit, picked, warning: LEARNING_WARNING, rows: out, counts: check.counts, ...(check.truncated ? { truncated: true } : {}) };
}

/** /api/meta/write may only preview a tag write (the real one: POST /api/adtags/apply). -> null, or the refusal. */
export function metaWriteGate(body = {}) {
  return body.kind === 'url_tags' && body.dry !== true ? 'Tags on live ads go through POST /api/adtags/apply (owner, dry first).' : null;
}

/* ---------------- the nightly snapshot and the route reads ---------------- */
/** One brand: Meta counts, Google state, TikTok state. Saved in settings adtags:<brand>. */
export async function brandSummary(env, d, act, { meta } = {}) {
  const m = meta || await metaTagCheck(env, d, act).catch(e => ({ error: e.message }));
  const g = await googleTagCheck(env, act).catch(e => ({ error: e.message }));
  const t = await tiktokTagCheck(env, act, d).catch(e => ({ error: e.message }));
  return { at: new Date().toISOString(),
    meta: m.error ? { error: m.error } : m.connected === false ? { connected: false } : m.counts,
    google: { state: g.connected === false ? 'not_connected' : g.error ? 'error' : g.state, overrides: (g.overrides || []).length, ...(g.error ? { error: g.error } : {}) },
    tiktok: { connected: !!t.connected && !!t.linked, untagged: t.untagged ?? null } };
}
/** deps { xfetch, listAccounts, getSetting, putSetting, canAfford } */
export async function tagSnapshot(env, deps) {
  const brands = (await deps.listAccounts(env, true)).filter(b => b.meta_act);
  const out = { done: [], deferred: [] };
  for (const b of brands) {
    if (deps.canAfford && !deps.canAfford(25)) { out.deferred.push(b.act_id); continue; }
    const s = await brandSummary(env, deps, b.act_id).catch(e => ({ error: e.message }));
    await deps.putSetting(env, `adtags:${b.act_id}`, JSON.stringify(s)).catch(() => {});
    out.done.push({ brand: b.act_id, ...(s.meta?.live != null ? { live: s.meta.live, standard: s.meta.standard } : {}) });
  }
  return out;
}
const CACHE_MS = 15 * 60e3;
/** GET /api/adtags/check: live, cached 15 minutes in settings adtagc:<brand>:<platform>, plus the last nightly snapshot. */
export async function tagCheck(env, d, act, platform = 'all', fresh = false) {
  const key = `adtagc:${act}:${platform}`;
  const hit = parse(await d.getSetting(env, key).catch(() => null), null);
  const snapshot = parse(await d.getSetting(env, `adtags:${act}`).catch(() => null), null);
  if (!fresh && hit && Date.now() - Date.parse(hit.at) < CACHE_MS) return { ...hit, cached: true, snapshot };
  const all = platform === 'all';
  const res = { at: new Date().toISOString(), act, standard: { meta: META_TAGS, google: GOOGLE_SUFFIX, tiktok: TIKTOK_TAGS } };
  if (all || platform === 'meta') res.meta = await metaTagCheck(env, d, act).catch(e => ({ error: e.message }));
  if (all || platform === 'google') res.google = await googleTagCheck(env, act).catch(e => ({ error: e.message }));
  if (all || platform === 'tiktok') res.tiktok = await tiktokTagCheck(env, act, d).catch(e => ({ error: e.message }));
  await d.putSetting(env, key, JSON.stringify(res)).catch(() => {});
  return { ...res, cached: false, snapshot };
}
/** Google: the account suffix write is refused unless the owner turned it on for the brand (D4: Radhesh's OK first).
 *  Dry unless the body says dry: false (or validate: true); a dry run is allowed (it only reads). A real write must carry
 *  expect.final_url_suffix (what the check showed). The suffix is always the standard. */
export async function googleSuffixWrite(env, d, act, b = {}, ctx) {
  const validate = !!b.validate;
  const dry = b.dry !== false && !validate;
  const on = String(await d.getSetting(env, `adtagsGoogleOk:${act}`).catch(() => null) || '') === '1';
  if (!dry && !String(ctx?.who || '').trim()) return { error: 'Say who is making this change: add "by" to the body.' };
  if (!dry && !on) return { error: 'Google tags are off for this brand. The owner turns them on after Radhesh confirms no review or learning reset.', need: 'adtagsGoogleOk' };
  if (!dry && !validate && !(b.expect && 'final_url_suffix' in b.expect)) return { error: 'Check the suffix first: a real write must carry expect.final_url_suffix from the check.' };
  return adsAccountSuffix(env, act, { dry, validate, expect: b.expect, reason: b.reason, suffix: GOOGLE_SUFFIX }, ctx);
}

/* ---------------- routes (worker.js mounts this) ----------------
   h { isAdmin, isOwner, isClient, sessionEmail, brandsFor, resolveBrandId, listAccounts, md } */
export async function handleAdTags(request, env, url, path, json, h) {
  if (!path.startsWith('/api/adtags/')) return null;
  if (!(await h.isAdmin(request, env))) return json({ error: 'unauthorized' }, 401);
  if (h.isClient && h.isClient(request)) return json({ error: 'forbidden' }, 403);
  const email = await h.sessionEmail(env, request).catch(() => null);
  const only = await h.brandsFor(env, email).catch(() => null);
  const body = request.method === 'GET' ? {} : await request.json().catch(() => ({}));
  const raw = String((request.method === 'GET' ? url.searchParams.get('act') : body.act) || '');
  const act = raw ? await h.resolveBrandId(env, raw).catch(() => '') : '';
  if (act && only && !only.has(act)) return json({ error: 'You do not have access to this brand.' }, 403);
  try {
    if (path === '/api/adtags/standard' && request.method === 'GET') return json({ meta: META_TAGS, google: GOOGLE_SUFFIX, tiktok: TIKTOK_TAGS, utm_content_is_id: utmContentIsId, tiktok_note: TIKTOK_UNVERIFIED, warning: LEARNING_WARNING });
    if (path === '/api/adtags/check' && request.method === 'GET') {
      if (!act) {
        /* no brand: the last nightly snapshot of every brand this person sees (no live read) */
        const brands = (await h.listAccounts(env, true)).filter(b => !only || only.has(b.act_id));
        const rows = [];
        for (const b of brands) rows.push({ act: b.act_id, name: b.name, meta_act: b.meta_act || null, snapshot: parse(await h.md.getSetting(env, `adtags:${b.act_id}`).catch(() => null), null),
          google_ok: String(await h.md.getSetting(env, `adtagsGoogleOk:${b.act_id}`).catch(() => null) || '') === '1' });
        return json({ brands: rows });
      }
      const platform = ['meta', 'google', 'tiktok'].includes(url.searchParams.get('platform')) ? url.searchParams.get('platform') : 'all';
      const r = await tagCheck(env, h.md, act, platform, url.searchParams.get('fresh') === '1');
      return json({ ...r, google_ok: String(await h.md.getSetting(env, `adtagsGoogleOk:${act}`).catch(() => null) || '') === '1' });
    }
    if (!act) return json({ error: 'Pick a brand first.' }, 400);
    /* the team may Check (a dry run); only a real apply (dry: false) and the Google switch are the owner's */
    const real = (path === '/api/adtags/apply' && body.dry === false) || path === '/api/adtags/google-ok';
    if (real && !(await h.isOwner(request, env))) return json({ error: 'Only the owner can do this.' }, 403);
    const who = email || clip(String(body.by || '').trim(), 80);
    if (path === '/api/adtags/apply' && request.method === 'POST') {
      if (body.dry === false && !who) return json({ error: 'Say who is making this change: add "by", e.g. "Cole via Claude chat".' }, 400);
      return json(await applyBatch(env, h.md, { ...body, act }, { who }));
    }
    if (path === '/api/adtags/google-ok' && request.method === 'PUT') {
      const on = body.ok === true || body.ok === 1 || body.ok === '1';
      await h.md.putSetting(env, `adtagsGoogleOk:${act}`, on ? '1' : '0');
      await h.md.putSetting(env, `adtagsGoogleNote:${act}`, JSON.stringify({ ok: on, note: clip(body.note, 300), by: who || 'owner', at: new Date().toISOString() }));
      return json({ ok: true, act, google_ok: on });
    }
    return json({ error: 'not found' }, 404);
  } catch (e) { return json({ error: e.message }, 502); }
}
