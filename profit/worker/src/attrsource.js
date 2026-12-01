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

/** The brand setting is read only for a request that names one brand in `act` (review 7). No act, or act=all, is
 *  an all-brands read and stays on Triple Whale, even for a caller who sees one brand. The old hub and the engine
 *  both key on this. */
export const oneBrandAsked = act => typeof act === 'string' && act !== '' && act !== 'all';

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

/** A gate summary passes when PR 5's daily run wrote it with pass: true within the last 48 hours (`at`). Anything else
    (missing, not JSON, no at, a stale summary after failed runs) does not. */
export const GATE_MAX_AGE_MS = 48 * 3600e3;
export function gatePasses(text, now = Date.now()) {
  try {
    const g = JSON.parse(text);
    const at = Date.parse(g?.at);
    return g?.pass === true && Number.isFinite(at) && now - at <= GATE_MAX_AGE_MS && at - now <= 3600e3;
  } catch { return false; }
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

/** GET /api/attr-source: the setting, the first joined order day (lc_order, indexed) and 14 days of join coverage. */
export async function attrSourceRead(env, acct, today) {
  const act = acct.act_id;
  const mode = await attrModeOf(env, act);
  const first = await env.DB.prepare(`SELECT MIN(day) d FROM lc_order WHERE act_id = ?1`).bind(act).first().catch(() => null);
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
/** PUT /api/attr-source. -> [status, body]. The caller checked the brand; `owner` says whether the caller is the owner,
 *  `who` names them for the Change Log line (review 12: a switch moves every ROAS on the brand, a forced one past
 *  the checks most of all). */
export async function attrSourceWrite(env, acct, body, { owner = false, who = 'The owner' } = {}) {
  if (!owner) return [403, { error: 'owner only' }];
  if (!ATTR_MODES.includes(body?.mode)) return [400, { error: `mode must be one of ${ATTR_MODES.join(', ')}` }];
  if (body.mode === 'locus' && body.force !== true && !gatePasses(await getSetting(env, gateSettingKey(acct.act_id)))) {
    return [409, { error: 'Locus tracking has not passed its checks for this brand yet. Send force: true to switch anyway.', gate: false }];
  }
  const before = await attrModeOf(env, acct.act_id);
  await env.DB.prepare(`INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value`)
    .bind(attrSettingKey(acct.act_id), body.mode).run();
  const forced = body.mode === 'locus' && body.force === true;
  await logSwitch(env, acct, { who, before, after: body.mode, forced });
  return [200, { ok: true, act: acct.act_id, mode: body.mode, forced }];
}

const MODE_WORDS = { tw: 'Triple Whale', locus: 'Locus tracking' };
/** One Change Log line (activities, the same row shape as a brand setting change in brandguard.js clientAudit).
 *  Never fails the save. */
async function logSwitch(env, acct, { who, before, after, forced }) {
  try {
    const meta = await env.DB.prepare(`SELECT external_id FROM connections WHERE brand_id = ?1 AND kind = 'meta' ORDER BY is_primary DESC LIMIT 1`)
      .bind(acct.act_id).first().catch(() => null);
    const summary = `${who} switched the attribution source from ${MODE_WORDS[before]} to ${MODE_WORDS[after]}${forced ? ' (forced, before the tracking checks passed)' : ''}`;
    await env.DB.prepare(`INSERT INTO activities (id, act_id, event_time, event_type, category, summary, note, confirmed, manual, actor, object_type, object_id, extra_json)
      VALUES (?1, ?2, ?3, 'attr_source', 'goal', ?4, ?5, 1, 1, ?6, 'BRAND', ?7, ?8)`)
      .bind(`manual:${crypto.randomUUID()}`, meta?.external_id || acct.act_id, new Date().toISOString(), summary.slice(0, 300),
        'Sales, ROAS and CPA on every page read the new source when no model is named. Spend does not change.', who, acct.act_id,
        JSON.stringify({ setting: attrSettingKey(acct.act_id), before, after, forced })).run();
  } catch (e) { console.log('attr-source change log: ' + (e?.message || e)); }
}

function addDay(d, n) { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
