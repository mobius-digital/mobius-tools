/* Where one brand's attributed numbers come from (own tracking PR 4, 2026-12-01). Beside storesource.js.
 *
 * Triple Whale's models (lastPlatformClick, fullFirstClick, fullLastClick, linear, linearAll) and Locus's own (`lc:`
 * names written by track/worker/src/models.js) sit side by side in tw_ad_attr and tw_order_touch. The brand setting
 * `attrSource:<brand>` = 'tw' (default) or 'locus' picks which family a screen reads when it names no model. An explicit
 * model always wins. Nothing switches in PR 4: 'locus' needs the brand's gate (`lcGate:<brand>`, written by PR 5) to pass,
 * or `force: true` from the owner.
 *
 * The engine keeps a copy of the pure part in engine/worker/src/platform/attrsource.js; test-attrsource.mjs checks both
 * give the same answers.
 *
 *   GET /api/attr-source?act=   -> { act, mode, modes, lc_from, coverage_14d, gate }
 *   PUT /api/attr-source { act, mode, force? }   owner only
 */
export const ATTR_MODES = ['tw', 'locus'];
export const attrSettingKey = act => `attrSource:${act}`;
export const gateSettingKey = act => `lcGate:${act}`;
export const attrMode = v => (v === 'locus' ? 'locus' : 'tw');

export const TW_MODELS = ['lastPlatformClick', 'fullFirstClick', 'fullLastClick', 'linear', 'linearAll'];
export const LC_WINDOWS = ['', '@7', '@life'];
export const LC_MODELS = TW_MODELS.flatMap(m => LC_WINDOWS.map(w => `lc:${m}${w}`));
const LC_SET = new Set(LC_MODELS);

export const TW_LABEL = { lastPlatformClick: 'Triple Whale, last platform click', fullFirstClick: 'Triple Whale, first click',
  fullLastClick: 'Triple Whale, last click', linear: 'Triple Whale, linear (paid)', linearAll: 'Triple Whale, linear (all)',
  platform: 'Platform reported' };
const LC_WORD = { lastPlatformClick: 'last platform click', fullFirstClick: 'first click', fullLastClick: 'last click',
  linear: 'linear (paid)', linearAll: 'linear (all)' };
const LC_WIN = { '': '30 days', '@7': '7 days', '@life': 'since tracking began' };

/** True for one of the 15 Locus model names. */
export const isLocusModel = m => LC_SET.has(m);
/** 'lc:linear@7' -> { model: 'linear', win: '@7' }; a Triple Whale name -> { model, win: '' }. */
export function splitModel(m) {
  const x = /^lc:([A-Za-z]+)(@7|@life)?$/.exec(String(m || ''));
  return x ? { model: x[1], win: x[2] || '' } : { model: String(m || ''), win: '' };
}

/** The model a screen reads: 'tw' -> the model unchanged; 'locus' -> its lc: name ('platform' stays 'platform'). */
export function modelFor(mode, model = 'lastPlatformClick', win = '') {
  if (attrMode(mode) !== 'locus' || !TW_MODELS.includes(model)) return model;
  return `lc:${model}${LC_WINDOWS.includes(win) ? win : ''}`;
}

/** "Locus, last platform click, 30 days"; Triple Whale names keep their old label. */
export function attrLabel(m) {
  if (Object.prototype.hasOwnProperty.call(TW_LABEL, m)) return TW_LABEL[m];
  if (!isLocusModel(m)) return null;
  const { model, win } = splitModel(m);
  return `Locus, ${LC_WORD[model]}, ${LC_WIN[win]}`;
}

/** Every model name a screen may ask for: Triple Whale's, 'platform' and the 15 Locus names. */
export const ALL_MODELS = [...Object.keys(TW_LABEL), ...LC_MODELS];

/** The order list (tw_order_touch) keeps four models, 30 days. The model that answers for one that keeps none. */
export function touchModel(m) {
  if (m === 'linear') return 'linearAll';
  if (m === 'platform') return 'lastPlatformClick';
  if (!isLocusModel(m)) return m;
  const { model } = splitModel(m);
  return `lc:${model === 'linear' ? 'linearAll' : model}`;
}

/** First click and last click beside a screen's model, in the same family and window. */
export function sideModels(m) {
  if (!isLocusModel(m)) return { first: 'fullFirstClick', last: 'lastPlatformClick' };
  const { win } = splitModel(m);
  return { first: `lc:fullFirstClick${win}`, last: `lc:lastPlatformClick${win}` };
}

/** A gate summary passes when PR 5 wrote it with pass: true. Anything else (missing, not JSON) does not. */
export function gatePasses(text) {
  try { return JSON.parse(text)?.pass === true; } catch { return false; }
}

const getSetting = async (env, key) => (await env.DB.prepare(`SELECT value FROM settings WHERE key = ?1`).bind(key).first().catch(() => null))?.value ?? null;

/** The brand's mode, read from settings ('tw' when unset). */
export async function attrModeOf(env, act) {
  return attrMode(await getSetting(env, attrSettingKey(act)));
}

/** The default model for a screen that named none: 'lastPlatformClick' for a 'tw' brand, its lc: name for 'locus'. */
export async function defaultModel(env, act) {
  return modelFor(await attrModeOf(env, act), 'lastPlatformClick');
}

/** GET /api/attr-source: the setting, the first day with Locus rows and 14 days of join coverage. */
export async function attrSourceRead(env, acct, today) {
  const act = acct.act_id;
  const mode = await attrModeOf(env, act);
  const first = await env.DB.prepare(`SELECT MIN(date) d FROM tw_ad_attr WHERE act_id = ?1 AND model LIKE 'lc:%'`).bind(act).first().catch(() => null);
  const from = addDay(today, -14), to = addDay(today, -1);
  const cov = await env.DB.prepare(`SELECT COUNT(*) orders, SUM(CASE WHEN touches > 0 THEN 1 ELSE 0 END) touched,
      SUM(CASE WHEN paid_touches > 0 THEN 1 ELSE 0 END) paid FROM lc_order WHERE act_id = ?1 AND day BETWEEN ?2 AND ?3`)
    .bind(act, from, to).first().catch(() => null);
  const orders = Number(cov?.orders) || 0;
  return { act, mode, modes: ATTR_MODES, lc_from: first?.d || null, gate: gatePasses(await getSetting(env, gateSettingKey(act))),
    coverage_14d: { from, to, orders, touched: Number(cov?.touched) || 0, paid: Number(cov?.paid) || 0,
      share: orders ? (Number(cov?.touched) || 0) / orders : null } };
}

/** PUT /api/attr-source. -> [status, body]. The caller checked the brand; `owner` says whether the caller is the owner. */
export async function attrSourceWrite(env, acct, body, { owner = false } = {}) {
  if (!owner) return [403, { error: 'owner only' }];
  if (!ATTR_MODES.includes(body?.mode)) return [400, { error: `mode must be one of ${ATTR_MODES.join(', ')}` }];
  if (body.mode === 'locus' && body.force !== true && !gatePasses(await getSetting(env, gateSettingKey(acct.act_id)))) {
    return [409, { error: 'Locus tracking has not passed its checks for this brand yet. Send force: true to switch anyway.', gate: false }];
  }
  await env.DB.prepare(`INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value`)
    .bind(attrSettingKey(acct.act_id), body.mode).run();
  return [200, { ok: true, act: acct.act_id, mode: body.mode, forced: body.mode === 'locus' && body.force === true }];
}

function addDay(d, n) { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
