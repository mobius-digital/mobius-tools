/* How things reach me: the pure rules, a port of v5 profit/v5/pages/profile/_notify.js (the same three rules as the
   account-health worker, src/notify.js), so a tap fills the page at once and the server answer only confirms it.
   No DOM: tests/profile.mjs runs the v5 cases (profit/v5/test-notify.mjs) on it in node. v6 adds Off (bottom).

   notify = {
     preset:   'only_urgent' | 'urgent_brief' | 'everything' | 'custom',
     channels: { slack_dm, email, push },                     "Also send to". In the app is always on and never stored.
     types:    { [typeId]: { slack_dm, email, push } }        one cell per type and channel
   }
   catalog = the server's list of types: [{ id, presets: [preset ids it is on in], ... }] (or { types: [...] }).

   - Picking a preset (not custom): every cell is refilled from the preset and the channels that are on.
   - Changing the channels while the preset is not custom: refill. While custom: the cells stay as stored (a channel
     switched off reads as off for every type, and switching it back brings the cells back).
   - Editing one cell: the preset becomes custom. It is never matched back to a preset by itself. */

import { APP_NAME } from '../../config.js';

export const CHANNELS = ['slack_dm', 'email', 'push'];
export const PRESETS = ['only_urgent', 'urgent_brief', 'everything', 'custom'];

const listOf = catalog => (Array.isArray(catalog) ? catalog : (catalog && Array.isArray(catalog.types)) ? catalog.types : []);
const cleanChannels = ch => Object.fromEntries(CHANNELS.map(c => [c, !!(ch && ch[c])]));

/** For each type: a cell is on when the type is in the preset AND that channel is on. */
export function fillPreset(catalog, presetId, channels) {
  const on = cleanChannels(channels), out = {};
  for (const t of listOf(catalog)) {
    if (!t || !t.id) continue;
    const inPreset = Array.isArray(t.presets) && t.presets.includes(presetId);
    out[t.id] = Object.fromEntries(CHANNELS.map(c => [c, inPreset && on[c]]));
  }
  return out;
}

/** The state for a person with nothing saved: Only urgent + morning brief, every channel off, so every cell is off. */
export function defaultNotify(catalog) {
  const channels = cleanChannels(null);
  return { preset: 'urgent_brief', channels, types: fillPreset(catalog, 'urgent_brief', channels) };
}

/** Any saved or answered notify, made complete for this catalog (unknown types and channels dropped). */
export function normalNotify(raw, catalog) {
  const base = defaultNotify(catalog);
  if (!raw || typeof raw !== 'object') return base;
  const preset = PRESETS.includes(raw.preset) ? raw.preset : base.preset;
  const channels = cleanChannels(raw.channels);
  if (preset !== 'custom') return { preset, channels, types: fillPreset(catalog, preset, channels) };
  const types = {};
  for (const t of listOf(catalog)) {
    if (!t || !t.id) continue;
    types[t.id] = cleanChannels(raw.types && raw.types[t.id]);
  }
  return { preset, channels, types };
}

/** Pick a preset. 'custom' is a state, not a choice: picking it changes nothing. */
export function applyPreset(notify, catalog, presetId) {
  const cur = normalNotify(notify, catalog);
  if (presetId === 'custom' || !PRESETS.includes(presetId)) return cur;
  return { preset: presetId, channels: cur.channels, types: fillPreset(catalog, presetId, cur.channels) };
}

/** Change "Also send to" (a partial set of channels). Refills unless the preset is custom. */
export function applyChannels(notify, catalog, channels) {
  const cur = normalNotify(notify, catalog);
  const next = cleanChannels({ ...cur.channels, ...(channels || {}) });
  if (cur.preset === 'custom') return { preset: 'custom', channels: next, types: cur.types };
  return { preset: cur.preset, channels: next, types: fillPreset(catalog, cur.preset, next) };
}

/** Change one cell. The preset becomes custom. */
export function applyCell(notify, catalog, typeId, channel, value) {
  const cur = normalNotify(notify, catalog);
  if (!CHANNELS.includes(channel) || !cur.types[typeId]) return cur;
  return { preset: 'custom', channels: cur.channels, types: { ...cur.types, [typeId]: { ...cur.types[typeId], [channel]: !!value } } };
}

export const isCustom = notify => !!notify && notify.preset === 'custom';

/** What a cell reads as: in_app is always on; any other channel only while it is on in "Also send to". */
export function cellOn(notify, typeId, channel) {
  if (channel === 'in_app') return true;
  return !!(notify && notify.channels && notify.channels[channel] && notify.types && notify.types[typeId] && notify.types[typeId][channel]);
}

/* ---- the client page (2026-11-26): pure helpers, so test-notify.mjs checks them in node ---- */

/** Is this answer the client list? Only then does "See as client" draw it (never the team's list by mistake). */
export const isClientCatalog = d => !!(d && d.catalog && d.catalog.audience === 'client' && Array.isArray(d.catalog.types));

/** The read only "See as client" address: the client page for this brand. */
export const previewPath = brandId => '/api/me/delivery?as=client' + (brandId ? '&act=' + encodeURIComponent(brandId) : '');

const TEAM_GROUPS = { urgent: 'Urgent', needs_me: 'Needs you', brief: 'Morning' };
const CLIENT_GROUPS = { urgent: 'Due soon', needs_me: 'Waiting on you', brief: 'Updates and reports' };
/** A group's heading, in the reader's words. */
export const groupTitle = (group, client = false) => (client ? CLIENT_GROUPS : TEAM_GROUPS)[group] || group;

/** "About Northlake Golf." for a client: its own brands, as the server named them. Empty when there are none. */
export function brandLine(brands) {
  const names = (Array.isArray(brands) ? brands : []).map(b => b && String(b.name || '').trim()).filter(Boolean);
  if (!names.length) return '';
  const list = names.length === 1 ? names[0] : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
  return 'About ' + list + ' only.';
}

/** The small line under a group: when copies outside the app start. */
export function copyNotes(list, { client = false, copiesOn = false } = {}) {
  const out = [];
  if ((list || []).some(t => t.copy === 'dec5') && !copiesOn) out.push('Slack and email copies start Dec 5. Until then they show here in ' + APP_NAME + '.');
  if ((list || []).some(t => t.copy === 'soon')) out.push(client ? 'Copies outside ' + APP_NAME + ' are coming soon. Until then they show here in ' + APP_NAME + '.' : 'Slack copies are coming soon.');
  return out;
}

/* ---- Off (v6, 2026-12-01). The worker has four presets and no 'off' (account-health src/notify.js NOTIFY_PRESETS).
   Off is built with no worker change: a fourth card, selected when all three outside channels are off; picking it
   turns every outside channel off ({ notify: { channels } }) and In the app stays on. If the catalog ever lists a
   preset 'off' (PR 387), Off sends { notify: { preset: 'off' } } instead. Channels off stop the morning brief DM
   (mywork.js reads channels.slack_dm), but NOT the morning line DM (morning.js reads userPrefs morning_dm only), so
   Off also sends me.prefs { morning_dm: false }. ---- */
export const OFF_CHANNELS = Object.freeze({ slack_dm: false, email: false, push: false });
/** Off is selected exactly when every outside channel is off. */
export const isOff = notify => !!notify && CHANNELS.every(c => !(notify.channels && notify.channels[c]));
const presetList = catalog => (catalog && Array.isArray(catalog.presets) ? catalog.presets : []);
/** Does the server's catalog know a real 'off' preset? */
export const hasOffPreset = catalog => presetList(catalog).some(p => p && p.id === 'off');
/** The state after Off: every outside channel off (the cells read off; a custom list keeps its cells). */
export const applyOff = (notify, catalog) => applyChannels(notify, (catalog && catalog.types) || catalog, OFF_CHANNELS);
/* The bodies each tap on the page sends (v5 delivery.js:230, :249, :268), so tests check what the page builds. */
export const presetBody = id => ({ notify: { preset: id } });
export const channelBody = (notify, id, on) => ({ notify: { channels: { ...Object.fromEntries(CHANNELS.map(c => [c, !!(notify && notify.channels && notify.channels[c])])), [id]: !!on } } });
export const cellBody = (next, typeId) => ({ notify: { preset: 'custom', types: { [typeId]: next.types[typeId] } } });
/** Turning an outside channel on while every channel is off leaves Off. */
export const leavesOff = (before, after) => isOff(before) && !isOff(after);
/** The writes Off sends, in order: [{ name, body }]. */
export function offWrites(catalog) {
  const delivery = hasOffPreset(catalog) ? { notify: { preset: 'off' } } : { notify: { channels: { ...OFF_CHANNELS } } };
  return [{ name: 'me.delivery', body: delivery }, { name: 'me.prefs', body: { morning_dm: false } }];
}

/* ---- Leaving Off by picking a preset (2026-12-06). applyPreset keeps the channels as they are, which is right for the
   worker (it applies a body's channels first, then its preset) but made Off a trap on the page: after Off every
   channel is off, so a preset picked there filled every cell with nothing and looked like a dead tap. pickPreset is
   the page's tap: while Off it turns back on the channels that were on before Off (kept on this device by the
   page), else Slack DM, and the body carries those channels with the preset so the worker lands in the same place.
   applyPreset itself is unchanged (sample.js plays the worker with it). ---- */
export const DEFAULT_ON = Object.freeze({ slack_dm: true, email: false, push: false });
/** -> { next, body } for a preset tap. restore = the channels that were on before Off (null = Slack DM). */
export function pickPreset(notify, catalog, presetId, restore = null) {
  const cur = normalNotify(notify, catalog);
  if (!isOff(cur) || presetId === 'custom') return { next: applyPreset(cur, catalog, presetId), body: presetBody(presetId) };
  const back = cleanChannels(restore);
  const channels = CHANNELS.some(c => back[c]) ? back : { ...DEFAULT_ON };
  const next = applyPreset({ ...cur, channels }, catalog, presetId);
  return { next, body: { notify: { preset: presetId, channels: { ...next.channels } } } };
}
/** Does this state send the morning brief? (The preset holds it, or a custom list has its cell on, and not Off.) */
export function briefOn(notify, typeId = 'morning_brief') {
  if (!notify || isOff(notify)) return false;
  if (notify.preset === 'custom') return CHANNELS.some(c => cellOn(notify, typeId, c));
  return notify.preset === 'urgent_brief' || notify.preset === 'everything';
}
