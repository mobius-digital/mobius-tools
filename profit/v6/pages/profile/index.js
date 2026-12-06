/* Profile: who you are, the four settings kept on this device (Suggestion mode, theme, attribution, saved column
   sets) and how things reach you (kept on the account). v5 profit/v5/pages/profile (delivery.js, settings.js,
   _notify.js), trimmed.
     Suggestion mode   modes.js setMode            this device
     Theme             theme.js setTheme           this device
     Attribution       sources.js setAttribution   this device
     Saved columns     kit/table.js settings       this device (list and delete)
     How you hear      PUT /api/me/delivery { notify: { preset } } | { notify: { channels } } | { notify: { preset: 'custom', types } }
                       Off (no worker change): { notify: { channels: all off } } then PUT /api/me/prefs { morning_dm: false };
                       { notify: { preset: 'off' } } when the catalog lists it (notify.js offWrites)
   Every account write goes through bell.js bellWrite (then the count again). Sample mode answers in the tab. */

import { h, button, card, segmented, toast, empty, toggle } from '../../kit.js';
import { session } from '../../session.js';
import { MODES, modeFor, setMode } from '../../modes.js';
import { THEMES, themePick, setTheme } from '../../theme.js';
import { pickerModels, attribution, setAttribution } from '../../sources.js';
import { APP_NAME } from '../../config.js';
import { bellWrite } from '../../bell.js';
import { normalNotify, applyPreset, applyChannels, applyCell, cellOn, isCustom, isClientCatalog, groupTitle, brandLine, copyNotes, isOff, applyOff, offWrites, presetBody, channelBody, cellBody, leavesOff, pickPreset } from './notify.js';
import { delivery, automations, prefs, savedColumns, deleteColumns, tableName } from './reads.js';
import { isSample, settingNow, saveSetting } from '../../data.js';
import { sampleApply } from './sample.js';
import { css } from './style.js';
import { isV7 } from '../../look.js';
import { profileV7 } from './v7.js';

const DEVICE = 'Saved on this device.';
const CHAN_SHORT = { in_app: 'In ' + APP_NAME, slack_dm: 'Slack', email: 'Email', push: 'Phone' };
const GROUPS = ['urgent', 'needs_me', 'brief'];

/** One account write (me.delivery, me.prefs): through the bell's door, and in the sample world into this tab. */
export async function saveAccount(name, body, { client = false } = {}) {
  let j = await bellWrite(name, body);
  if (isSample()) j = sampleApply(name, body, { client });
  return j;
}
/* Off switches the morning line DM off too (notify.js offWrites). Whether it was on is kept on this device, so
   leaving Off (turning an outside channel back on) switches it on again; the switch on the card shows it either way. */
export const MORNING_KEY = 'profile.morningBeforeOff';
/* The channels that were on before Off, kept on this device, so picking a preset after Off turns them back on
   (notify.js pickPreset; Slack DM when nothing was kept). */
export const CHANNELS_KEY = 'profile.channelsBeforeOff';
export const channelsBeforeOff = () => settingNow(CHANNELS_KEY, null);
const why = e => (e && e.message) || 'no answer';
/** Off: me.delivery, then me.prefs { morning_dm: false }. A failed first write throws (nothing changed). A failed
    second write is the true state, said in words: { ...answer, partial }. -> the delivery answer plus morning_dm. */
export async function saveOff(catalog, { client = false, morning = null, channels = null } = {}) {
  const [del, pref] = offWrites(catalog);
  if (channels && Object.values(channels).some(Boolean)) saveSetting(CHANNELS_KEY, { ...channels });
  const r = await saveAccount(del.name, del.body, { client });
  if (morning === true) saveSetting(MORNING_KEY, true);
  try { await saveAccount(pref.name, pref.body, { client }); return { ...(r || {}), morning_dm: false }; }
  catch (e) { return { ...(r || {}), partial: 'Every outside channel is off, but the morning summary DM could not be switched off (' + why(e) + '). Use the switch below.' }; }
}
/** One channel on or off. Leaving Off brings the morning line DM back when Off had switched it off. */
export async function saveChannel(before, types, id, on, { client = false } = {}) {
  const after = applyChannels(before, types, { [id]: on });
  const r = await saveAccount('me.delivery', channelBody(before, id, on), { client });
  if (!leavesOff(before, after) || !settingNow(MORNING_KEY, false)) return r;
  try { await saveAccount('me.prefs', { morning_dm: true }, { client }); saveSetting(MORNING_KEY, null); return { ...(r || {}), morning_dm: true }; }
  catch (e) { return { ...(r || {}), partial: 'Saved, but the morning summary DM could not be switched back on (' + why(e) + '). Use the switch below.' }; }
}
/** The morning line DM switch (v5 profile/settings.js:41). */
export async function saveMorning(on, { client = false } = {}) {
  const r = await saveAccount('me.prefs', { morning_dm: !!on }, { client });
  saveSetting(MORNING_KEY, null);
  return r;
}

/* ---------- the four device settings ---------- */
function deviceCard(title, note, control) {
  return card({ title, note }, h('div', { class: 'pf-row' }, control, h('p', { class: 'pf-dev' }, DEVICE)));
}
function deviceBlocks(ctx) {
  const brandId = null;
  const mode = segmented(MODES.map(m => ({ id: m.id, label: m.label })), modeFor(brandId), id => { setMode(id); toast('Suggestions: ' + MODES.find(m => m.id === id).label + '. ' + DEVICE); }, { label: 'Suggestion mode' });
  const theme = segmented(THEMES.map(t => ({ id: t.id, label: t.id === 'system' ? 'System' : t.label, icon: t.id === 'light' ? 'sun' : t.id === 'dark' ? 'moon' : 'grid' })), themePick(), id => setTheme(id), { label: 'Theme' });
  const models = pickerModels(null, ctx.brand).filter(m => !m.disabled && !/^platform/.test(m.id));
  const attr = segmented(models.map(m => ({ id: m.id, label: m.label })), attribution(), id => { setAttribution(id); toast('Attribution: ' + (models.find(m => m.id === id) || {}).label + '. ' + DEVICE); }, { label: 'Attribution' });
  return [
    deviceCard('Suggestions', MODES.find(m => m.id === modeFor(brandId)).text, mode),
    deviceCard('Theme', 'Light, dark or the same as this device.', theme),
    deviceCard('Attribution', 'The model every credited sales number uses until you pick another on a page.', attr),
  ];
}
function columnsCard() {
  const box = h('div', { class: 'pf-cols' });
  const paint = () => {
    const rows = savedColumns();
    /* Delete names what it takes away (2026-12-01 audit, ISO-14: on a phone a bare "Delete" said nothing): only this
       person's saved set on this device; the table goes back to its own columns. */
    box.replaceChildren(...(rows.length ? rows.map(r => { const what = r.kind === 'view' ? r.name : tableName(r.table);
      const del = (session() || {}).preview ? null : button('Delete', { size: 'sm', kind: 'ghost', icon: 'close', onClick: () => { deleteColumns(r); paint(); toast('Deleted ' + what + '. ' + DEVICE); } });
      if (del) del.setAttribute('aria-label', 'Delete the saved columns ' + what + ' from this device');
      return h('div', { class: 'pf-col' },
        h('div', null, h('b', null, what), h('small', null, (r.kind === 'view' ? tableName(r.table) + ', ' : 'Your columns, ') + r.columns + (r.columns === 1 ? ' column' : ' columns'))),
        del); })
      : [h('p', { class: 'pf-why' }, 'No saved column sets yet. Pick columns or save a view on any table and it lists here.')]));
  };
  paint();
  return card({ title: 'Saved columns', note: 'Column picks and named views from the tables. Delete takes one off this device and the table goes back to its own columns.' }, box, h('p', { class: 'pf-dev' }, DEVICE));
}

/* ---------- how you hear (port of v5 delivery.js) ---------- */
function deliveryCard(d, ctx, { preview, client, power, morning: morning0 = null }) {
  const cat = d && d.catalog;
  if (!d) return card({ title: 'How things reach you' }, empty({ title: 'Could not read your choices', text: 'Check the connection and open this page again. Nothing was changed.' }));
  if (preview && !isClientCatalog(d)) return card({ title: 'How things reach the client' }, empty({ title: 'The client\'s own page', text: 'It shows when the client is signed in.' }));
  if (!cat || !Array.isArray(cat.types)) return card({ title: 'How things reach you' }, empty({ title: 'Your choices show here soon', text: 'The server has not been updated for this page yet. Everything still reaches you in the bell.' }));
  const types = cat.types, channels = cat.channels || [];
  const chanOf = id => channels.find(c => c.id === id) || null;
  const ready = id => { const c = chanOf(id); return !!(c && (c.always || c.ready)); };
  let st = normalNotify(d.notify, types);
  let morning = morning0;            // the morning line DM (GET /api/me/prefs), null when it could not be read
  const root = h('div', { class: 'pf-row' });
  const saved = h('p', { class: 'pf-saved', role: 'status' });
  let seq = 0;
  /* each tap fills the page at once, then saves; only the newest answer repaints (v5 delivery.js:205-219) */
  const save = async (next, run) => {
    const before = st, mine = ++seq;
    st = next; paint(); saved.textContent = '';
    if (preview) return toast('See as client: nothing is saved.');
    try {
      const r = await run();
      if (mine !== seq) return;
      if (r && r.notify) st = normalNotify(r.notify, types);
      if (r && r.morning_dm != null) morning = !!r.morning_dm;
      paint();
      /* half saved (Off: channels off, the morning DM not): the true state, in words, never a full revert */
      if (r && r.partial) { saved.textContent = r.partial; toast(r.partial, { tone: 'warn' }); return; }
      saved.textContent = 'Saved.';
      toast('Saved.', { tone: 'good' });
    } catch (e) {
      if (mine !== seq) return;
      st = before; paint();
      toast((e && e.message) || 'Not saved.', { tone: 'bad' });
    }
  };
  const send = body => () => saveAccount('me.delivery', body, { client });
  function paint() {
    const off = isOff(st);
    root.dataset.off = String(off);
    const presets = (cat.presets || []).filter(p => p.id !== 'custom' && p.id !== 'off');
    const presetBox = h('div', { class: 'pf-presets', role: 'group', 'aria-label': 'How you hear' },
      presets.map(p => h('button', { type: 'button', class: 'pf-preset', 'aria-pressed': String(!off && st.preset === p.id),
        onClick: () => { if (off || st.preset !== p.id) { const pk = pickPreset(st, types, p.id, channelsBeforeOff()); save(pk.next, send(pk.body)); } } }, h('b', null, p.name), p.sub ? h('span', null, p.sub) : null)),
      h('button', { type: 'button', class: 'pf-preset', 'aria-pressed': String(off), onClick: () => { const m = morning; if (!off) { const ch = st.channels; save(applyOff(st, types), () => saveOff(cat, { client, morning: m, channels: ch })); } } },
        h('b', null, 'Off'), h('span', null, 'Nothing leaves ' + APP_NAME + '. Everything still shows in the bell.')),
      isCustom(st) && !off ? h('div', { class: 'pf-preset custom', 'aria-pressed': 'true', role: 'status' }, h('b', null, 'Custom'), h('span', null, 'You changed one below. Pick a preset to reset.')) : null);
    const notes = [];
    const pills = channels.map(c => {
      if (c.always || c.id === 'in_app') return h('span', { class: 'pf-pill locked', 'aria-label': c.name + ', always on' }, c.name, h('small', null, 'Always'));
      if (!ready(c.id)) {
        const short = c.note && c.note.length <= 16;
        if (c.note && !short) notes.push(c.name + ': ' + c.note);
        return h('button', { type: 'button', class: 'pf-pill', 'aria-pressed': 'false', 'aria-disabled': 'true', 'aria-label': c.name + (c.note ? ', ' + c.note : ''), onClick: () => toast(c.note || c.name + ' is not ready yet.') }, c.name, short ? h('small', null, c.note) : null);
      }
      const on = !!st.channels[c.id];
      if (c.note) notes.push(c.name + ': ' + c.note);
      return h('button', { type: 'button', class: 'pf-pill', 'aria-pressed': String(on), onClick: () => { const cur = st; save(applyChannels(cur, types, { [c.id]: !on }), () => saveChannel(cur, types, c.id, !on, { client })); } }, c.name);
    });
    const cellPill = (t, c) => {
      if (c.id === 'in_app' || c.always) return h('span', { class: 'pf-pill locked', 'aria-label': t.name + ': ' + c.name + ', always on' }, CHAN_SHORT.in_app);
      const label = CHAN_SHORT[c.id] || c.name;
      if (!ready(c.id) || !st.channels[c.id]) return h('button', { type: 'button', class: 'pf-pill', 'aria-pressed': 'false', 'aria-disabled': 'true', 'aria-label': t.name + ': ' + c.name,
        onClick: () => toast(!ready(c.id) ? c.note || c.name + ' is not ready yet.' : 'Turn on ' + c.name + ' above') }, label);
      const on = cellOn(st, t.id, c.id);
      return h('button', { type: 'button', class: 'pf-pill', 'aria-pressed': String(on), 'aria-label': t.name + ': ' + c.name,
        onClick: () => { const next = applyCell(st, types, t.id, c.id, !on); save(next, send(cellBody(next, t.id))); } }, label);
    };
    const groups = GROUPS.map(g => {
      const list = types.filter(t => t.group === g);
      if (!list.length) return null;
      const copies = copyNotes(list, { client, copiesOn: !!cat.copies_on });
      return h('section', { class: 'pf-g', 'aria-label': groupTitle(g, client) }, h('h4', null, groupTitle(g, client)),
        list.map(t => h('div', { class: 'pf-t', dataset: { type: t.id } }, h('div', null, h('b', null, t.name), t.note ? h('p', null, t.note) : null),
          h('div', { class: 'pf-pills', role: 'group', 'aria-label': t.name }, channels.map(c => cellPill(t, c))))),
        copies.length ? h('p', { class: 'pf-why' }, copies.join(' ')) : null);
    }).filter(Boolean);
    const about = client ? brandLine(d.brands) : '';
    /* the morning line DM (v5 profile/settings.js:41): team only, as v5; Off switches it off too */
    const morningRow = client || preview ? null : h('div', { class: 'pf-t' }, h('div', null, h('b', null, 'Morning summary as a Slack DM'),
        h('p', null, morning == null ? 'Could not read this setting just now.' : 'Off means it waits in the bell when you open ' + APP_NAME + '.')),
      morning == null ? null : toggle({ label: morning ? 'On' : 'Off', checked: morning, onChange: v => saveMorningTap(v) }));
    /* null and false never reach replaceChildren (it would print them as text) */
    root.replaceChildren(...[
      about ? h('p', { class: 'pf-why' }, about) : null,
      power === false ? h('p', { class: 'pf-why' }, 'Automations are off for this workspace, so nothing is sent outside ' + APP_NAME + ' yet. Your choice is kept for when they are on.') : null,
      presetBox,
      off ? h('p', { class: 'pf-why' }, 'Off: every outside channel is off, and ' + CHAN_SHORT.in_app + ' stays on. Turn a channel on under Also send to and the preset you pick applies.') : null,
      h('h4', { class: 'card-n', style: { margin: 'var(--sp-3) 0 0' } }, 'Also send to'),
      h('div', { class: 'pf-pills', role: 'group', 'aria-label': 'Also send to' }, pills),
      ...notes.map(n => h('p', { class: 'pf-why' }, n)),
      morningRow ? h('h4', { class: 'card-n', style: { margin: 'var(--sp-3) 0 0' } }, 'Morning summary') : null,
      morningRow,
      h('h4', { class: 'card-n', style: { margin: 'var(--sp-3) 0 0' } }, 'Each kind'),
      ...groups].filter(Boolean));
  }
  async function saveMorningTap(v) {
    const before = morning;
    morning = v; paint();
    try { await saveMorning(v, { client }); saved.textContent = 'Saved.'; toast('Saved.', { tone: 'good' }); }
    catch (e) { morning = before; paint(); toast('Not saved: ' + why(e), { tone: 'bad' }); }
  }
  paint();
  return card({ title: preview ? 'How things reach the client' : 'How things reach you', note: (client ? 'Everything always shows here. This picks what also reaches you from your team outside it.' : 'Everything always shows in the bell. This picks what also reaches you outside it.') + ' Kept on your account.' }, root, saved);
}

function draw(el, ctx, d) {
  if (isV7()) { profileV7(el, ctx, d); return; }
  css();
  const s = session(), me = s.me || {};
  const client = s.role === 'client';
  ctx.setHead({ title: 'Profile', sub: me.name || '' });
  el.replaceChildren(h('div', { class: 'pf' },
    card({ title: 'Who you are' }, h('div', { class: 'pf-who' }, h('div', null, h('b', null, me.name || 'Signed in'), h('small', null, [me.email, s.asClient ? 'Seeing as a client' : client ? 'Client' : s.realRole === 'owner' ? 'Owner' : 'Team'].filter(Boolean).join(', '))))),
    ...deviceBlocks(ctx),
    deliveryCard(d.delivery, ctx, { preview: !!s.asClient, client, power: d.power, morning: d.morning }),
    columnsCard()));
}

export default {
  title: 'Profile',
  controls: [],
  async load(ctx) {
    const s = session();
    const preview = !!s.asClient, client = s.role === 'client' && !preview;
    const [dl, au, pr] = await Promise.all([delivery({ preview, client, brandId: (ctx.brand || s.brands[0] || {}).id }), client || preview ? { data: null } : automations(), client || preview ? { data: null } : prefs()]);
    /* the morning line DM: remembered so Off can bring it back (v5 profile/settings.js:59-60) */
    const morning = pr.data && pr.data.prefs ? !!pr.data.prefs.morning_dm : null;
    return { delivery: dl.data ? { ...dl.data, preview } : null, error: dl.error, power: au.data ? au.data.power : null, canPower: au.data ? !!au.data.can_power : null, morning };
  },
  render: draw,
};
