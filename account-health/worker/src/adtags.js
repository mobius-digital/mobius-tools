/**
 * AD TAGS (2026-12-01, Locus own tracking 1/5). One tag standard for Meta, Google and TikTok, a check that lists every
 * live ad by tag state per brand, and a staged apply that is dry by default.
 *
 * Why so careful: the Oct 20 bulk url_tags pass put 62 live Lucky ads back into Learning and MER fell 2.09 -> 1.25.
 * So nothing here touches a live ad unless the owner sends dry: false, only untagged and partial ads are picked by
 * default, at most 10 ads per call and 3 per ad set per day, an ad set in Learning is skipped, and every write goes
 * through metawrite.js locusWrite (brand check, Manage check, p_meta_write, Change Log, undo). New ads get the tags at
 * launch: metawrite.js TW_URL_TAGS = metaTags().
 *
 * metawrite.js is imported only inside functions (await import), because metawrite.js imports this file and calls
 * metaTags() while it loads.
 */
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
/** The Google Ads account final URL suffix. Google has no campaign name macro, so utm_campaign is the campaign id.
 *  Auto-tagging (gclid) stays on. */
export const GOOGLE_SUFFIX = 'utm_source=google&utm_medium=cpc&utm_campaign={campaignid}&utm_content={creative}&utm_term={keyword}'
  + '&lc_src=google&lc_adid={creative}&lc_asid={adgroupid}&lc_cid={campaignid}&lc_nw={network}&lc_dev={device}';
/** TikTok, pasted on the landing page URL. UNVERIFIED: these macro names are from TikTok's docs and have not been
 *  checked against a live click yet (research item). No TikTok write exists in this PR. */
export const TIKTOK_TAGS = 'utm_source=tiktok&utm_medium=paid&utm_campaign=__CAMPAIGN_NAME__&utm_term=__AID_NAME__'
  + '&utm_content=__CID__&lc_src=tiktok&lc_adid=__CID__&lc_asid=__AID__&lc_cid=__CAMPAIGN_ID__';
export const TIKTOK_UNVERIFIED = 'TikTok macro names are not checked against a live click yet.';
export const LEARNING_WARNING = 'Meta reviews the ad again and the ad set may re-enter Learning.';

/** "a=1&b=2" (a leading ? is fine) -> Map in order. A key seen twice keeps its first value. */
export function parseTags(str) {
  const m = new Map();
  for (const part of String(str || '').replace(/^[?&]+/, '').split('&')) {
    if (!part) continue;
    const i = part.indexOf('=');
    const k = (i < 0 ? part : part.slice(0, i)).trim();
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
/** 'standard' | 'legacy' | 'partial' | 'untagged'.
 *  standard: lc_adid and utm_content are the ad id, plus source, medium and campaign.
 *  legacy:   an ad id tag is there (tw_adid or lc_adid) but not the standard: our pixel can credit it, the Shopify
 *            journey only by ad name.
 *  partial:  some UTMs, no ad id (a hard-coded ?utm_ in the link counts).
 *  untagged: nothing. */
export function metaTagState(urlTags, link) {
  const t = parseTags(urlTags);
  const q = String(link || '').includes('?') ? parseTags(String(link).split('?')[1].split('#')[0]) : new Map();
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
/** Every ACTIVE ad of the brand's Meta accounts with its tag state. -> { accounts, rows, counts } */
export async function metaTagCheck(env, d, brandId) {
  const M = await mw();
  const metas = await M.metaActs(env, brandId);
  if (!metas.length) return { connected: false, rows: [], counts: countOf([]) };
  const rows = [], accounts = [];
  for (const m of metas) {
    let ads;
    try {
      ads = await M.gall(d, env, `${m.act}/ads`, { fields: AD_FIELDS, filtering: [{ field: 'effective_status', operator: 'IN', value: ['ACTIVE'] }], limit: '200' }, 5);
    } catch (e) { accounts.push({ act: m.act, name: m.name, error: e.message }); continue; }
    accounts.push({ act: m.act, name: m.name, ads: ads.length });
    for (const a of ads) {
      const c = a.creative || {};
      const tags = c.url_tags || c.asset_feed_spec?.link_urls?.[0]?.url_tags || '';
      const link = linkOf(c);
      rows.push({ id: String(a.id), name: a.name, act: m.act, adset_id: String(a.adset_id || ''), adset: a.adset?.name || null, campaign_id: String(a.campaign_id || ''),
        creative: c.id || null, post: c.effective_object_story_id || null, tags: clip(tags, 600), link: clip(link, 300), state: metaTagState(tags, link) });
    }
  }
  return { connected: true, accounts, rows, counts: countOf(rows) };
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

/* ---------------- the write: one ad's url_tags (an action like metawrite's) ---------------- */
/* The method of the Oct 20 pass: Meta cannot edit a creative, so a new creative is made on the SAME post
   (object_story_id = the ad's effective_object_story_id, so likes and comments stay; asset_feed_spec kept when real)
   with url_tags = mergeTags(existing, standard), checked first with validate_only, then the ad swaps to it. Before and
   after are creative ids, so meta_undo puts the old creative back. */
export function urlTagsAction(d) {
  return {
    name: 'meta_url_tags',
    description: `Put the Locus tag standard on one live Meta ad (a copy of its creative on the same post, so likes and comments stay; tags we do not own, like trybe_adid, are kept). ${LEARNING_WARNING} Use the staged apply (/api/adtags/apply) for more than one ad.`,
    input_schema: { type: 'object', properties: { brand: { type: 'string' }, target: { type: 'string', description: 'The ad id.' }, reason: { type: 'string' } }, required: ['brand', 'target', 'reason'] },
    propose: async (env, input, h, ctx) => {
      const M = await mw();
      const r = await M.prep(env, d, { ...input, level: 'ad' }, ctx, 'ad'); if (r.error) return r;
      const ad = await M.gget(d, env, r.obj.id, { fields: 'name,adset_id,creative{id,name,url_tags,effective_object_story_id,object_story_id,object_story_spec,asset_feed_spec}' });
      const c = ad.creative || {};
      const story = c.effective_object_story_id || c.object_story_id;
      if (!story) return { error: `"${ad.name}" has no post behind its creative, so a tagged copy cannot keep its likes and comments. Tag it in Ads Manager.`, locked: true };
      const was = c.url_tags || '';
      const next = mergeTags(was, metaTags());
      if (metaTagState(was, linkOf(c)) === 'standard' || next === was) return { error: `"${ad.name}" already has the standard tags.` };
      const afsReal = c.asset_feed_spec && ['images', 'videos', 'bodies', 'titles', 'link_urls'].some(k => Array.isArray(c.asset_feed_spec[k]) && c.asset_feed_spec[k].length);
      const params = { name: clip(`${c.name || ad.name} (tags ${new Date().toISOString().slice(0, 10)})`, 300), object_story_id: story, url_tags: next, ...(afsReal ? { asset_feed_spec: c.asset_feed_spec } : {}) };
      const bad = await M.validate(d, env, `${r.act}/adcreatives`, params);
      if (bad) return { error: bad, locked: true };
      const line = `Tag ad "${ad.name}" with the Locus standard`;
      return { summary: `${r.brand.name}: ${line}`,
        detail: `Tags before: ${was || '(none)'}\nTags after: ${next}\nCreative ${c.id} -> a copy on the same post (likes and comments stay).\n${LEARNING_WARNING}\nWhy: ${clip(input.reason, 300)}`,
        patch: { action: 'meta_url_tags', act: r.act, brand: r.brand.act_id, level: 'ad', id: r.obj.id, name: r.obj.name, adset: String(ad.adset_id || r.obj.adset_id || ''),
          reason: clip(input.reason, 300), client_why: input.client_why ? clip(input.client_why, 600) : null, proposer: ctx?.who || null,
          old: c.id, params, before: { url_tags: was, creative: c.id }, after: { url_tags: next }, logLine: `${line}: creative ${c.id} -> tagged copy` } };
    },
    apply: async (env, p, h, ctx) => {
      const M = await mw();
      const now = await M.gget(d, env, p.id, { fields: 'creative{id}' });
      if (now.creative?.id !== p.old) return { error: `"${p.name}" changed creative since this card was made. Nothing was written; ask again.` };
      const cr = await M.gpost(d, env, `${p.act}/adcreatives`, p.params);
      await M.gpost(d, env, p.id, { creative: { creative_id: cr.id } });
      const wid = await M.record(env, p, ctx, { before: { creative: { creative_id: p.old } }, after: { creative: { creative_id: cr.id } }, summary: p.logLine, category: 'creative' });
      return { ok: true, write: wid, note: `Ad "${p.name}" now carries the standard tags (creative ${cr.id}). ${LEARNING_WARNING} Logged (undo: ${wid}).` };
    },
  };
}

/* ---------------- the staged apply ---------------- */
export const MAX_PER_CALL = 10, MAX_PER_SET_DAY = 3;
/** body { act, platform: 'meta', ids?, states?, include_legacy?, limit?, dry?, force?, reason?, client_why? }, ctx { who }.
 *  dry defaults to true: every ad is proposed (Meta checks it with validate_only) and nothing is written. */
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
  const ids = Array.isArray(body.ids) && body.ids.length ? new Set(body.ids.map(String)) : null;
  const pool = check.rows.filter(r => (!ids || ids.has(r.id)) && states.includes(r.state));
  const setOf = new Map(check.rows.map(r => [r.id, r.adset_id]));
  /* today = the last 24 hours of tag writes on this brand, counted per ad set */
  const since = new Date(Date.now() - 864e5).toISOString();
  const done = (await env.DB.prepare(`SELECT object FROM p_meta_write WHERE brand = ?1 AND action = 'meta_url_tags' AND undone IS NULL AND at >= ?2`).bind(act, since).all().catch(() => ({ results: [] }))).results || [];
  const perSet = new Map();
  for (const w of done) { const s = setOf.get(String(w.object)); if (s) perSet.set(s, (perSet.get(s) || 0) + 1); }
  const learning = new Map();
  const out = [];
  let picked = 0;
  for (const row of pool) {
    const base = { id: row.id, name: row.name, adset_id: row.adset_id, adset: row.adset, state: row.state };
    if (picked >= limit) { out.push({ ...base, result: 'later', why: `Over ${limit} ads in one call. Run again for the rest.` }); continue; }
    if ((perSet.get(row.adset_id) || 0) >= MAX_PER_SET_DAY) { out.push({ ...base, result: 'skipped', why: `${MAX_PER_SET_DAY} ads in this ad set were tagged in the last 24 hours.` }); continue; }
    if (!learning.has(row.adset_id)) learning.set(row.adset_id, await M.gget(d, env, row.adset_id, { fields: 'learning_stage_info' }).then(a => a.learning_stage_info?.status || null).catch(() => null));
    if (learning.get(row.adset_id) === 'LEARNING' && !body.force) { out.push({ ...base, result: 'skipped', why: 'The ad set is in Learning. Wait until it leaves Learning.' }); continue; }
    const r = await M.locusWrite(env, d, { act, kind: 'url_tags', level: 'ad', object: row.id, dry,
      reason: clip(body.reason || 'Locus tag standard (staged apply)', 300), ...(body.client_why ? { client_why: body.client_why } : {}) }, ctx);
    if (r.error) { out.push({ ...base, result: r.locked ? 'locked' : 'error', why: r.error }); continue; }
    picked++;
    perSet.set(row.adset_id, (perSet.get(row.adset_id) || 0) + 1);
    out.push({ ...base, result: dry ? 'ready' : 'done', ...(dry ? { detail: r.detail } : { write: r.write || null }) });
  }
  return { ok: true, dry, act, states, limit, picked, warning: LEARNING_WARNING, rows: out, counts: check.counts };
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
 *  A dry run is allowed (it only reads). The suffix is always the standard. */
export async function googleSuffixWrite(env, d, act, b, ctx) {
  const on = String(await d.getSetting(env, `adtagsGoogleOk:${act}`).catch(() => null) || '') === '1';
  if (!b.dry && !String(ctx?.who || '').trim()) return { error: 'Say who is making this change: add "by" to the body.' };
  if (!b.dry && !on) return { error: 'Google tags are off for this brand. The owner turns them on after Radhesh confirms no review or learning reset.', need: 'adtagsGoogleOk' };
  return adsAccountSuffix(env, act, { dry: !!b.dry, validate: !!b.validate, expect: b.expect, reason: b.reason, suffix: GOOGLE_SUFFIX }, ctx);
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
    if (!(await h.isOwner(request, env))) return json({ error: 'Only the owner can do this.' }, 403);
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
