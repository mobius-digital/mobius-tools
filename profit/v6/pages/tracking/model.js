/* Agency > Tracking: the pure parts (no DOM, no network), so tests/tracking.mjs can run them.
   The tag states come from account-health adtags.js metaTagState: standard, legacy, partial, untagged.
   The staged apply: a Check (write.js 'adtags.check', always dry: true) comes first; Apply ('adtags.apply', the owner
   only) is open only after a Check of the same body, and sends only the ads that Check said are ready. */

export const STATE_ORDER = ['untagged', 'partial', 'legacy', 'standard'];
export const STATE_WORD = { standard: 'Standard', legacy: 'Old tags', partial: 'Some tags', untagged: 'No tags', locked: 'Meta will not let us', ready: 'Ready', done: 'Tagged', skipped: 'Skipped', later: 'Next run', error: 'Error' };
export const STATE_TONE = { standard: 'good', legacy: 'quiet', partial: 'warn', untagged: 'bad', locked: 'bad', ready: 'good', done: 'good', skipped: 'quiet', later: 'quiet', error: 'bad' };
export const STATE_HELP = {
  standard: 'Carries the ad id in utm_content and lc_adid. Shopify and our pixel can credit this ad.',
  legacy: 'Carries tw_adid. Our pixel can credit it; Shopify only by ad name. Left alone unless you ask.',
  partial: 'Some UTM tags, no ad id. Shopify cannot tell which ad sold.',
  untagged: 'No tags at all. Nothing can tell which ad sold.',
};
export const GOOGLE_WORD = { ok: 'Our suffix on', other: 'Another suffix', none: 'No suffix', not_connected: 'Not connected', error: 'Could not read' };
export const GOOGLE_TONE = { ok: 'good', other: 'warn', none: 'bad', not_connected: 'quiet', error: 'bad' };
export const WARNING = 'Meta reviews the ad again and the ad set may re-enter Learning.';
export const RULES = 'Dry run first. At most 10 ads per run and 3 per ad set a day. Ad sets in Learning are skipped. Ads that already carry tw_adid are left alone.';
export const TIKTOK_NOTE = 'TikTok is pasted by hand on each ad. The macro names are not checked against a live click yet.';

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

/** Google: Check the account suffix (dry), then the owner may Apply when Google tags are on for the brand. */
export function googleStager(act, { owner = false, on = false, send } = {}) {
  const st = { checked: null };
  return {
    step: () => (owner && on && st.checked ? 'apply' : 'check'),
    async check() { const r = await send('google.suffix', { act, kind: 'url_suffix', dry: true }); st.checked = r && r.before ? r.before : null; return r; },
    async apply() {
      if (!owner) throw new Error('Only the owner can change the Google suffix.');
      if (!on) throw new Error('Google tags are off for this brand. Turn them on after Radhesh confirms.');
      if (!st.checked) throw new Error('Check the suffix first.');
      const r = await send('google.suffix', { act, kind: 'url_suffix', dry: false, expect: st.checked });
      st.checked = null;
      return r;
    },
  };
}
