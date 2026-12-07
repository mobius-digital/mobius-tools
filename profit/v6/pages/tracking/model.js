/* Agency > Tracking (Tags, Pixel, Coverage): the pure parts (no DOM, no network), so tests/tracking.mjs can run them.
   The tag states come from account-health adtags.js metaTagState: standard, legacy, partial, untagged.
   The staged apply: a Check (write.js 'adtags.check', always dry: true) comes first; Apply ('adtags.apply', the owner
   only) is open only after a Check of the same body, and sends only the ads that Check said are ready. */

export const STATE_ORDER = ['untagged', 'partial', 'legacy', 'standard'];
export const STATE_WORD = { standard: 'Tagged', legacy: 'Old tags', partial: 'Some tags', untagged: 'No tags', locked: 'Meta will not let us', ready: 'Ready', done: 'Tagged', skipped: 'Skipped', later: 'Next run', error: 'Error' };
export const STATE_TONE = { standard: 'good', legacy: 'quiet', partial: 'warn', untagged: 'bad', locked: 'bad', ready: 'good', done: 'good', skipped: 'quiet', later: 'quiet', error: 'bad' };
export const STATE_HELP = {
  standard: 'Carries the ad id in utm_content and lc_adid. Shopify and our pixel can credit this ad.',
  legacy: 'Carries the older Triple Whale tag. Our pixel can credit it; Shopify only by the ad name. Left alone unless you ask.',
  partial: 'Some UTM tags, no ad id. Shopify cannot tell which ad sold.',
  untagged: 'No tags at all. Nothing can tell which ad sold.',
};
export const GOOGLE_WORD = { ok: 'Tagged', other: 'Tagged by someone else', none: 'Not tagged', not_connected: 'Not connected', error: 'Could not read' };
export const GOOGLE_TONE = { ok: 'good', other: 'warn', none: 'bad', not_connected: 'quiet', error: 'bad' };
export const WARNING = 'Meta reviews the ad again and the ad set may re-enter Learning.';
export const RULES = 'Check comes first: it shows what would change and sends nothing. At most 10 ads a run and 3 per ad set a day. Ad sets still learning are skipped. Ads with the older tags are left alone.';
export const TIKTOK_NOTE = 'TikTok tags go on each ad by hand. They are not checked against a real click yet.';
const many = (n, one, more) => n + ' ' + (n === 1 ? one : more || one + 's');
/** The Tags tab's one question and its answer, from the totals. */
export function tagsAsk(t) {
  const need = t.partial + t.untagged;
  const a = !t.brands ? 'No brand has been checked yet.'
    : need ? `${many(need, 'live Meta ad needs', 'live Meta ads need')} tags, so their sales cannot be tied to them. Open a brand to check and tag them.`
      : `Yes. Every live Meta ad that was read carries tags.${t.unread ? ` ${many(t.unread, 'brand was', 'brands were')} not read yet.` : ''}`;
  return { q: 'Can every live ad be tied to the sales it makes?', a };
}

const n0 = v => (Number.isFinite(+v) ? +v : 0);
/** The overview: one row per brand from the nightly snapshot. */
export function overviewRows(brands = []) {
  return brands.map(b => {
    const s = b.snapshot || null;
    const m = s && s.meta && s.meta.live != null ? s.meta : null;
    const gState = (s && s.google && s.google.state) || null;
    return { act: b.act, name: b.name || b.act, at: s ? s.at : null, meta: !!b.meta_act,
      counts: m ? { live: n0(m.live), standard: n0(m.standard), legacy: n0(m.legacy), partial: n0(m.partial), untagged: n0(m.untagged) } : null,
      google: gState, googleOverrides: s && s.google ? n0(s.google.overrides) : 0, googleOk: !!b.google_ok,
      tiktok: s && s.tiktok ? (s.tiktok.connected ? 'connected' : 'paste') : null };
  }).sort((a, b) => ((b.counts ? b.counts.untagged + b.counts.partial : -1) - (a.counts ? a.counts.untagged + a.counts.partial : -1)) || String(a.name).localeCompare(b.name));
}
/** Totals across brands for the strip on top. */
export function totals(rows = []) {
  const t = { brands: rows.length, live: 0, standard: 0, legacy: 0, partial: 0, untagged: 0, unread: 0 };
  for (const r of rows) { if (!r.counts) { t.unread++; continue; } for (const k of ['live', 'standard', 'legacy', 'partial', 'untagged']) t[k] += r.counts[k]; }
  return t;
}
/** The ads of one brand, untagged first, then by ad set. */
export function adRows(meta) {
  const rows = (meta && meta.rows) || [];
  const rank = s => { const i = STATE_ORDER.indexOf(s); return i < 0 ? 9 : i; };
  return rows.map(r => ({ id: String(r.id), name: r.name || r.id, adset: r.adset || r.adset_id || '', adset_id: r.adset_id || '', state: r.state, word: STATE_WORD[r.state] || r.state, tone: STATE_TONE[r.state] || 'quiet' }))
    .sort((a, b) => rank(a.state) - rank(b.state) || a.adset.localeCompare(b.adset) || a.name.localeCompare(b.name));
}
/** What one dry run or apply answer says, one line. */
export function resultLine(r) {
  const rows = (r && r.rows) || [];
  const c = k => rows.filter(x => x.result === k).length;
  if (!rows.length) return 'Nothing to tag: every live ad is standard or has old tags.';
  const parts = [r.dry ? `${c('ready')} ready to tag` : `${c('done')} tagged`, c('skipped') && `${c('skipped')} skipped`, c('locked') && `${c('locked')} Meta will not let us edit`, c('later') && `${c('later')} for the next run`, c('error') && `${c('error')} errors`];
  return parts.filter(Boolean).join(', ') + '.';
}

/** WRITES-17: the toast after a real apply, from its rows: { text, tone }. Good only when at least one ad was tagged
    and none errored; nothing tagged is said as such, never "Tags applied". */
export function applyToast(r) {
  const rows = (r && r.rows) || [];
  const done = rows.filter(x => x.result === 'done').length, bad = rows.filter(x => x.result === 'error').length;
  const undo = ' Undo is in Changes for 24 hours; an undo swaps the creative back and Meta reviews the ad again.';
  if (!done) return { text: 'No ad was tagged. ' + resultLine(r), tone: 'bad' };
  if (bad) return { text: `${done} tagged, ${bad} could not be.` + undo, tone: 'bad' };
  return { text: (done === 1 ? '1 ad tagged.' : done + ' ads tagged.') + undo, tone: 'good' };
}

/** The staged apply for one brand. send(name, body) -> answer. owner: the owner may Apply. */
export function stager(act, { owner = false, send } = {}) {
  /* skip: ads a Check answered locked; "Check the next 10" leaves them out so a run never sticks behind them */
  const st = { checked: null, result: null, busy: false, skip: new Set() };
  const bodyOf = (ids = null) => ({ act, platform: 'meta', ...(ids && ids.length ? { ids: ids.map(String) } : {}) });
  const key = ids => JSON.stringify(bodyOf(ids));
  const S = {
    body: bodyOf,
    /** 'check' or 'apply': the button to show for these ids (null = the next untagged and partial ads) */
    step: (ids = null) => (owner && st.checked === key(ids) ? 'apply' : 'check'),
    async check(ids = null) {
      const r = await send('adtags.check', { ...bodyOf(ids), ...(!ids && st.skip.size ? { skip: [...st.skip] } : {}), dry: true });
      st.checked = key(ids); st.result = r;
      for (const x of (r && r.rows) || []) if (x.result === 'locked') st.skip.add(String(x.id));
      return r;
    },
    readyIds: () => ((st.result && st.result.rows) || []).filter(x => x.result === 'ready').map(x => String(x.id)),
    async apply(ids = null) {
      if (!owner) throw new Error('Only the owner can apply tags.');
      if (st.checked !== key(ids)) { st.checked = null; throw new Error('Check these ads first. Apply sends only what the check showed.'); }
      const ready = S.readyIds();
      if (!ready.length) throw new Error('Nothing in the check can be tagged.');
      if (st.busy) throw new Error('Already applying.');
      st.busy = true;
      try { const r = await send('adtags.apply', { ...bodyOf(ready), dry: false }); st.checked = null; st.result = r; return r; }
      finally { st.busy = false; }
    },
    skipped: () => [...st.skip],
    reset() { st.checked = null; st.result = null; },
    last: () => st.result,
  };
  return S;
}

/* ---------- Tracking > Pixel (own tracking PR 3): profit shoppixel.js, GET /api/shopify/pixel?act=all ---------- */
export const PIXEL_WORD = { on: 'On', quiet: 'On, no visits yet', scopes: 'Waiting on Shopify', off: 'Off' };
export const PIXEL_TONE = { on: 'good', quiet: 'warn', scopes: 'bad', off: 'quiet' };
export const PIXEL_HELP = {
  on: 'Visits are arriving. Each order can be tied to the clicks before it.',
  quiet: 'The pixel is on but no visit has arrived in 24 hours. Check the theme embed is switched on in the store.',
  scopes: 'The store has not allowed the two pixel permissions yet. That waits on Shopify approving the Mobius Digital app; then the store owner opens the app inside Shopify and presses Turn on.',
  off: 'Visit tracking is off for this store.',
};
/** One brand's pixel state in a word: on (visits in 24 hours), quiet (on, none), scopes (cannot turn on yet), off. */
export function pixelState(r) {
  if (r && r.on) return n0(r.events_24h) > 0 ? 'on' : 'quiet';
  return r && r.scopes_ok === false ? 'scopes' : 'off';
}
/** Every brand with a store, the ones that need a look first (quiet, then needs permission, then off, then on). */
export function pixelRows(brands = []) {
  const rank = { quiet: 0, scopes: 1, off: 2, on: 3 };
  return brands.map(b => {
    const state = pixelState(b);
    return { act: b.act_id, name: b.name || b.act_id, shop: b.shop, on: !!b.on, state, word: PIXEL_WORD[state], tone: PIXEL_TONE[state],
      events24h: b.events_24h == null ? null : n0(b.events_24h), lastEvent: b.last_event_at || null, embedSeen: b.embed_seen_at || null, emailMatch: !!b.email_match };
  }).sort((a, b) => rank[a.state] - rank[b.state] || String(a.name).localeCompare(b.name));
}
export function pixelTotals(rows = []) {
  return { stores: rows.length, on: rows.filter(r => r.on).length, visits: rows.reduce((s, r) => s + (r.events24h || 0), 0), quiet: rows.filter(r => r.state === 'quiet').length,
    waiting: rows.filter(r => r.state === 'scopes').length };
}
/** The Pixel tab's one question and its answer. allWaiting: every store waits on the permissions (nothing to show). */
export function pixelAsk(t) {
  const allWaiting = t.stores > 0 && t.waiting === t.stores;
  const a = !t.stores ? 'No store has the Mobius Digital app yet.'
    : allWaiting ? `Not yet. All ${t.stores} stores wait on Shopify to approve the Mobius Digital app. Once it is approved, each store owner opens the app inside Shopify and presses Turn on. Nothing to do here until then.`
      : t.quiet ? `${many(t.on, 'store has', 'stores have')} it on; ${many(t.quiet, 'gets', 'get')} no visits yet. Check the theme embed is switched on in that store.`
        : `${many(t.on, 'store has', 'stores have')} it on${t.waiting ? `, ${t.waiting} wait on Shopify` : ''}.`;
  return { q: 'Is our visit pixel on in every store?', a, allWaiting };
}
/** The owner's Turn on / Turn off: the named write pixel.set, { act, on }. Never for the team. */
export async function pixelSet(act, on, { owner = false, send } = {}) {
  if (!owner) throw new Error('Only the owner can turn visit tracking on or off.');
  if (!act) throw new Error('Which brand?');
  return send('pixel.set', { act, on: !!on });
}

/* ---------- Tracking > Coverage (own tracking PR 3): profit attr.js, GET /api/attr/coverage ---------- */
export const VIAS = ['pixel', 'checkout_token', 'cart_attr', 'person', 'shopify_journey', 'landing_site', 'none'];
export const VIA_WORD = { pixel: 'Our pixel', checkout_token: 'Checkout', cart_attr: 'Cart tag', person: 'Same person', shopify_journey: 'Shopify journey', landing_site: 'Landing page only', none: 'No touch' };
export const VIA_HELP = {
  pixel: 'The checkout our pixel saw carried this order number.',
  checkout_token: 'Our pixel saw the checkout this order came from.',
  cart_attr: 'The theme embed put the visitor on the cart.',
  person: 'Found through the same customer on another device.',
  shopify_journey: 'Shopify\'s own record of the visits before the order.',
  landing_site: 'Only the last landing page Shopify kept.',
  none: 'Nothing tells where this order came from.',
};
/** A share as a whole percent, or null when there is nothing to divide. */
export const pct = (a, b) => (n0(b) > 0 ? Math.round((n0(a) / n0(b)) * 100) : null);
/** One coverage line (a day or a brand) with its shares. */
export function coverageLine(l = {}) {
  const via = Object.fromEntries(VIAS.map(v => [v, n0(l.via && l.via[v])]));
  const web = n0(l.web_orders);
  return { web, joined: n0(l.joined), noTouch: n0(l.no_touch), cross: n0(l.cross_device), paid: n0(l.with_paid), via,
    joinedPct: pct(l.joined, web), touchedPct: web ? pct(web - n0(l.no_touch), web) : null, paidPct: pct(l.with_paid, web) };
}
/** act=all: one row per brand, names from the pixel list (or the id), the least covered first. */
export function coverageBrands(answer, names = {}) {
  return ((answer && answer.brands) || []).map(b => ({ act: b.act_id, name: names[b.act_id] || b.act_id, ...coverageLine(b) }))
    .sort((a, b) => (a.touchedPct ?? 101) - (b.touchedPct ?? 101) || String(a.name).localeCompare(b.name));
}
/** The via columns worth a column: any with an order on some row (audit 12-06: four columns were all zeros). */
export const liveVias = (rows, list = VIAS) => list.filter(v => (rows || []).some(r => r.via && r.via[v] > 0));
/** The Coverage tab's one question and its answer. */
export function coverageAsk(sum, rows = []) {
  const low = rows.filter(r => r.touchedPct != null && r.touchedPct < 70).map(r => r.name);
  const a = !sum.web ? 'No web orders joined yet.'
    : `${sum.touchedPct}% of ${sum.web} web orders were tied to a visit; ${sum.noTouch} were not.${low.length ? ' Under 70%: ' + low.join(', ') + '.' : ''}`;
  return { q: 'Can we see where each web order came from?', a };
}
/** One brand: per day, oldest first, and the total. */
export function coverageDays(answer) {
  return { days: ((answer && answer.days) || []).map(d => ({ day: d.day, ...coverageLine(d) })), total: coverageLine((answer && answer.total) || {}) };
}

/** Google: Check the account suffix (dry), then the owner may Apply when Google tags are on for the brand. */
export function googleStager(act, { owner = false, on = false, send } = {}) {
  const st = { checked: null };
  return {
    step: () => (owner && on && st.checked ? 'apply' : 'check'),
    async check() { const r = await send('google.suffix', { act, kind: 'url_suffix', dry: true }); st.checked = r && r.before ? r.before : null; return r; },
    async apply() {
      if (!owner) throw new Error('Only the owner can change the Google link tags.');
      if (!on) throw new Error('Google tags are off for this brand. Turn them on after Radhesh confirms.');
      if (!st.checked) throw new Error('Check the Google links first.');
      const r = await send('google.suffix', { act, kind: 'url_suffix', dry: false, expect: st.checked });
      st.checked = null;
      return r;
    },
  };
}
