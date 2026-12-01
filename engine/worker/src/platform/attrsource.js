/* Which attribution family a brand reads: Triple Whale's models or Locus's own lc: models (own tracking PR 4).
   Pure: names, labels and the mapping. No database. Groups may import this file (tools/check-rules.mjs).
   The brand setting is `attrSource:<brand>`, 'tw' (default) or 'locus'. An explicit model always wins. */
// from profit/worker/src/attrsource.js (the pure part; profit/worker/test-attrsource.mjs checks the two agree)

export const ATTR_MODES = ['tw', 'locus'];
export const attrSettingKey = act => `attrSource:${act}`;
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

export const isLocusModel = m => LC_SET.has(m);

export function splitModel(m) {
  const x = /^lc:([A-Za-z]+)(@7|@life)?$/.exec(String(m || ''));
  return x ? { model: x[1], win: x[2] || '' } : { model: String(m || ''), win: '' };
}

/** The brand setting is read only for a request that names one brand in `act` (review 7). No act, or act=all, is
 *  an all-brands read and stays on Triple Whale, even for a caller who sees one brand. The old hub and the engine
 *  both key on this. */
export const oneBrandAsked = act => typeof act === 'string' && act !== '' && act !== 'all';

export function modelFor(mode, model = 'lastPlatformClick', win = '') {
  if (attrMode(mode) !== 'locus' || !TW_MODELS.includes(model)) return model;
  return `lc:${model}${LC_WINDOWS.includes(win) ? win : ''}`;
}

export function attrLabel(m) {
  if (Object.prototype.hasOwnProperty.call(TW_LABEL, m)) return TW_LABEL[m];
  if (!isLocusModel(m)) return null;
  const { model, win } = splitModel(m);
  return `Locus, ${LC_WORD[model]}, ${LC_WIN[win]}`;
}

export const ALL_MODELS = [...Object.keys(TW_LABEL), ...LC_MODELS];

export function touchModel(m) {
  if (m === 'linear') return 'linearAll';
  if (m === 'platform') return 'lastPlatformClick';
  if (!isLocusModel(m)) return m;
  const { model } = splitModel(m);
  return `lc:${model === 'linear' ? 'linearAll' : model}`;
}

export function sideModels(m) {
  if (!isLocusModel(m)) return { first: 'fullFirstClick', last: 'lastPlatformClick' };
  const { win } = splitModel(m);
  return { first: `lc:fullFirstClick${win}`, last: `lc:lastPlatformClick${win}` };
}

/* pass: true written within the last 48 hours (at); a stale summary does not pass. */
export const GATE_MAX_AGE_MS = 48 * 3600e3;
export function gatePasses(text, now = Date.now()) {
  try {
    const g = JSON.parse(text);
    const at = Date.parse(g?.at);
    return g?.pass === true && Number.isFinite(at) && now - at <= GATE_MAX_AGE_MS && at - now <= 3600e3;
  } catch { return false; }
}
