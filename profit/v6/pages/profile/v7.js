/* Profile on the v7 design system (profit/DESIGN.md 5i, kit/V7-PARTS.md). Drawn only behind ?v7=1 (look.js isV7);
   the old look never reaches this file. Plan: side-session-notes page-plan-profile.md.

   The page's one question: how should the app reach you? (On this device carries the look.)
   What you do here: pick how alerts reach you (a preset or Off), switch channels, fine-tune one kind, switch the
   morning brief DM, pick theme, credited sales model and suggestions, remove saved column sets.

     How the app reaches you   wide: presets (Off included), Also send to, Morning brief DM (team only)
     What each kind sends      a table: one row per kind, one check per ready channel (left, 7 of 12)
     On this device            theme, credited sales model, suggestions (right; above the table on a phone)
     Your saved columns        each saved set with Remove (Undo puts it back)

   Every write is the old look's own: index.js saveAccount / saveOff / saveChannel / saveMorning (me.delivery and
   me.prefs through bell.js bellWrite; the sample world answers in the tab), theme.js setTheme, sources.js
   setAttribution, modes.js setMode, reads.js deleteColumns. Nothing new is stored anywhere. */

import { h, ic } from '../../kit/v7-dom.js';
import { addStyles } from '../../kit.js';
import { card, btn, seg, stateBox, skeleton7, toast7, stateParam } from '../../kit/v7.js';
import { session } from '../../session.js';
import { APP_NAME } from '../../config.js';
import { MODES, modeFor, setMode } from '../../modes.js';
import { themePick, setTheme } from '../../theme.js';
import { pickerModels, attribution, setAttribution } from '../../sources.js';
import { isSample, settingNow, saveSetting } from '../../data.js';
import { normalNotify, applyPreset, applyChannels, applyCell, applyOff, cellOn, isCustom, isOff, isClientCatalog, groupTitle, brandLine, cellBody, pickPreset, briefOn } from './notify.js';
import { savedColumns, deleteColumns, tableName } from './reads.js';
import { saveAccount, saveOff, saveChannel, saveMorning, channelsBeforeOff } from './index.js';
import { PF7_CSS } from './v7-style.js';

export const ASK = 'How should ' + APP_NAME + ' reach you?';
export const TITLES = { reach: 'How ' + APP_NAME + ' reaches you', reachClient: 'How ' + APP_NAME + ' reaches the client', kinds: 'What each alert sends', device: 'On this device', cols: 'Your saved columns' };
export function styles() { addStyles('pf7-css', PF7_CSS); }

const GROUPS = ['urgent', 'needs_me', 'brief'];
const SHORT = { slack_dm: 'Slack', email: 'Email', push: 'Phone' };
const THEME_ITEMS = [{ id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }, { id: 'system', label: 'System' }];
const why = e => (e && e.message) || 'no answer';
const list = names => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1]);

/* ---------- the answer line ---------- */
const LEAD = { only_urgent: ['Urgent alerts', 'reach'], urgent_brief: ['Urgent alerts and a morning brief', 'reach'], everything: ['Everything that needs you', 'reaches'], custom: ['The kinds you picked below', 'reach'] };
/** The sentence under the question: what leaves the app, by which channel, and whether anything is sent today.
 *  power false = automations are off for the workspace: the choice is kept and nothing is sent until they are on. */
export function answerLine(st, cat, { client = false, preview = false, failed = false, power = true, morning = null } = {}) {
  if (failed) return 'Your alert choices did not load, so nothing about them changed. Everything still shows in the bell.';
  if (preview) return 'This is what reaches the client, read only. Nothing you tap here is saved.';
  const where = client ? 'here' : 'in the bell';
  if (!st || !cat) return 'Everything shows ' + where + '.';
  if (isOff(st)) return 'Nothing leaves ' + APP_NAME + '. Everything waits ' + where + '.';
  const chans = (cat.channels || []).filter(c => c.id !== 'in_app' && !c.always && st.channels[c.id] && c.ready).map(c => c.name);
  /* the morning brief switch is the truth for the brief: a preset that holds it reads without it when the switch is off */
  let [what, verb] = LEAD[st.preset] || LEAD.urgent_brief;
  if (morning === false && st.preset === 'urgent_brief') [what, verb] = LEAD.only_urgent;
  if (morning === false && st.preset === 'everything') what = 'Everything that needs you, except the morning brief,';
  const always = client ? ' Every item still shows here.' : ' The bell still has every item.';
  if (!chans.length) return 'No outside channel is ready yet, so everything shows ' + where + '.';
  if (power === false) return what + ' will reach you by ' + list(chans) + ' once automations are on. Until then nothing leaves ' + APP_NAME + '.' + always;
  return what + ' ' + verb + ' you by ' + list(chans) + '.' + always;
}

/* ---------- small parts kept in this folder (the kit has no switch or choice card) ---------- */
/** An on/off switch: a button with role=switch; the words beside it say the state too. */
export function switch7({ label, on, onChange, disabled = false }) {
  const b = h('button', { type: 'button', class: 'pf7-sw', role: 'switch', 'aria-checked': String(!!on), 'aria-label': label, disabled: disabled ? '' : null }, h('i', { 'aria-hidden': 'true' }));
  b.addEventListener('click', () => { if (!b.disabled) onChange(!on); });
  return b;
}
const pill = (label, { on = false, locked = false, off = false, aria, onClick, sub } = {}) => {
  if (locked) return h('span', { class: 'pf7-pill locked', 'aria-label': aria || label + ', always on' }, ic('check'), label);
  return h('button', { type: 'button', class: 'pf7-pill', 'aria-pressed': String(!!on && !off), 'aria-disabled': off ? 'true' : null, 'aria-label': aria || null, onclick: onClick },
    on && !off ? ic('check') : null, label, sub ? h('small', null, sub) : null);
};

/* ---------- the shared state of the two delivery cards ---------- */
function deliveryModel(d, { client, preview, morning }) {
  const cat = d.catalog, types = cat.types, channels = cat.channels || [];
  const m = { cat, types, channels, client, preview, st: normalNotify(d.notify, types), morning, seq: 0, paints: [], status: null };
  m.chan = id => channels.find(c => c.id === id) || null;
  m.ready = id => { const c = m.chan(id); return !!(c && (c.always || c.ready)); };
  m.paint = () => m.paints.forEach(f => f());
  /* one status line: in the sample world its resting text says where saves go, so no second note is needed */
  const idle = isSample() ? 'Sample world: changes save in this tab only.' : '';
  m.say = (text, tone) => { if (!m.status) return; m.status.textContent = text || idle; m.status.className = 'pf7-status' + (tone ? ' ' + tone : ''); m.status.setAttribute('role', tone === 'bad' ? 'alert' : 'status'); };
  /* each tap fills the page at once, then saves; only the newest answer repaints (the old look's rule) */
  m.save = async (next, run, { morning = null } = {}) => {
    const before = m.st, mb = m.morning, mine = ++m.seq;
    m.st = next; if (morning != null) m.morning = morning; m.paint(); m.say('');
    if (preview) { m.st = before; m.morning = mb; m.paint(); m.say('See as client: nothing is saved.'); return; }
    m.say('Saving...');
    try {
      const r = await run();
      if (mine !== m.seq) return;
      if (r && r.notify) m.st = normalNotify(r.notify, types);
      if (r && r.morning_dm != null) m.morning = !!r.morning_dm;
      m.paint();
      if (r && r.partial) { m.say(r.partial, 'warn'); return; }
      m.say(isSample() ? 'Saved in this tab (sample world).' : 'Saved.', 'good');
    } catch (e) {
      if (mine !== m.seq) return;
      m.st = before; m.morning = mb; m.paint();
      m.say('Not saved: ' + why(e) + '. Your choice is back to what it was.', 'bad');
    }
  };
  m.send = body => () => saveAccount('me.delivery', body, { client });
  /* The morning brief switch and the preset tell one story (team only; a client has no switch). After a delivery
     write, the switch follows the new state: a preset with the brief turns it on, Only urgent or Off turns it off. */
  m.tied = () => !client && !preview && m.morning != null;
  /** the switch's value after a write that lands on `next` (null = no switch on this page) */
  m.briefAfter = next => (m.tied() ? briefOn(next) : null);
  m.withBrief = (next, run, was) => async () => {
    const r = await run();
    if (was == null || client || preview) return r;
    const want = briefOn(r && r.notify ? normalNotify(r.notify, types) : next);
    const now = r && r.morning_dm != null ? !!r.morning_dm : was;
    if (want === now) return r;
    try { await saveMorning(want, { client }); return { ...(r || {}), morning_dm: want }; }
    catch (e) { return { ...(r || {}), partial: 'Saved, but the morning brief switch could not follow (' + why(e) + '). Use the switch below.' }; }
  };
  return m;
}

/* ---------- How the app reaches you ---------- */
/** A channel's reason in plain words ("Email starts when the product mailbox is set up."), never "Email: Saved. ..." */
export function reasonOf(ch) {
  const n = String((ch && ch.note) || '').replace(/^Saved\.\s*/i, '').trim();
  if (!n || /^not ready/i.test(n)) return ch.name + ' is not ready yet.';
  if (/^coming soon\.?$/i.test(n)) return ch.name + ' is coming soon.';
  return /[.!?]$/.test(n) ? n : n + '.';
}
function reachCard(m) {
  const { cat, types, channels, client, preview } = m;
  const c = card({ title: preview ? TITLES.reachClient : TITLES.reach, answer: 'Pick what also reaches you outside ' + APP_NAME + '. Kept on your account.', cls: 'pf7-reach' });
  const body = h('div', { class: 'pf7-body' });
  m.status = h('p', { class: 'pf7-status', role: 'status' });
  const paint = () => {
    const st = m.st, off = isOff(st);
    const presets = (cat.presets || []).filter(p => p.id !== 'custom' && p.id !== 'off');
    const choice = (id, name, sub, on, tap) => {
      const b = h('button', { type: 'button', class: 'pf7-choice' + (id === 'off' ? ' off' : ''), role: 'radio', 'aria-checked': String(on), tabindex: on ? '0' : '-1', 'data-id': id },
        h('i', { class: 'pf7-radio', 'aria-hidden': 'true' }), h('span', null, h('b', null, name), sub ? h('small', null, sub) : null));
      b.addEventListener('click', tap);
      return b;
    };
    /* a preset picked while Off turns back on the channels that were on before (Slack DM if none were kept) */
    const items = presets.map(p => choice(p.id, p.name, p.sub, !off && st.preset === p.id, () => {
      if (!off && st.preset === p.id) return;
      const pk = pickPreset(st, types, p.id, channelsBeforeOff());
      m.save(pk.next, m.withBrief(pk.next, m.send(pk.body), m.morning), { morning: m.briefAfter(pk.next) });
    })).concat(choice('off', 'Off', 'Nothing leaves ' + APP_NAME + '.', off, () => { const mo = m.morning, ch = st.channels; if (!off) m.save(applyOff(st, types), () => saveOff(cat, { client, morning: mo, channels: ch })); }));
    if (!items.some(b => b.getAttribute('aria-checked') === 'true')) items[0].tabIndex = 0;
    /* arrows move focus only; Space or Enter picks. Every pick is a save on the account (Off writes twice), so walking
       the row with the arrow keys must not save each step on the way. */
    items.forEach((b, i) => b.addEventListener('keydown', e => {
      const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (!d) return; e.preventDefault(); items[(i + d + items.length) % items.length].focus();
    }));
    const reasons = [];
    const pills = channels.filter(ch => !ch.always && ch.id !== 'in_app').map(ch => {
      if (!m.ready(ch.id)) { reasons.push(reasonOf(ch)); return pill(ch.name, { off: true, aria: ch.name + ', not ready. ' + reasonOf(ch), sub: 'Not ready', onClick: () => m.say(reasonOf(ch)) }); }
      const on = !!st.channels[ch.id];
      return pill(ch.name, { on, aria: ch.name + (on ? ', on' : ', off'), onClick: () => { const cur = m.st, next = applyChannels(cur, types, { [ch.id]: !on }); m.save(next, m.withBrief(next, () => saveChannel(cur, types, ch.id, !on, { client }), m.morning), { morning: m.briefAfter(next) }); } });
    });
    const morningRow = client || preview ? null : h('div', { class: 'pf7-row pf7-mrow' },
      h('div', { class: 'pf7-rl' }, h('b', null, 'Morning brief by Slack DM'), h('small', null, m.morning == null ? 'Could not read this setting just now. Open the page again to try.' : off ? 'Off with everything else. Pick a preset to send it again.' : m.morning ? 'One short DM each morning with what needs you.' : 'It waits in the bell instead.')),
      m.morning == null ? null : h('div', { class: 'pf7-rc' }, h('span', { class: 'pf7-sw-l', 'aria-hidden': 'true' }, m.morning ? 'On' : 'Off'), switch7({ label: 'Morning brief by Slack DM', on: m.morning, disabled: off, onChange: v => tapMorning(v) })));
    body.replaceChildren(...[
      client ? (t => (t ? h('p', { class: 'pf7-note' }, t) : null))(brandLine((m.brands) || [])) : null,
      h('div', { class: 'pf7-choices', role: 'radiogroup', 'aria-label': 'How alerts reach you' }, ...items),
      isCustom(st) && !off ? h('p', { class: 'pf7-custom', role: 'status' }, ic('edit'), h('span', null, h('b', null, 'Custom. '), 'You changed a kind below. Pick a preset to reset it.')) : null,
      off ? h('p', { class: 'pf7-note' }, 'Every outside channel is off. Pick a preset to turn them back on.') : null,
      h('div', { class: 'pf7-also' },
        h('h3', { class: 'pf7-h3' }, 'Also send to'),
        h('p', { class: 'pf7-always' }, ic('check'), 'Always in ' + APP_NAME)),
      h('div', { class: 'pf7-pills', role: 'group', 'aria-label': 'Also send to' }, ...pills),
      reasons.length ? h('p', { class: 'pf7-note' }, reasons.join(' ')) : null,
      morningRow,
    ].filter(Boolean));
  };
  /* the switch moves the preset with it: off under "urgent + brief" = Only urgent, on under Only urgent = urgent +
     brief; under Everything or Custom only the morning brief's own row changes */
  async function tapMorning(v) {
    if (preview || isOff(m.st)) return;
    const st = m.st;
    let next = null, body = null;
    if (!v && st.preset === 'urgent_brief') { next = applyPreset(st, types, 'only_urgent'); body = { notify: { preset: 'only_urgent' } }; }
    else if (v && st.preset === 'only_urgent') { next = applyPreset(st, types, 'urgent_brief'); body = { notify: { preset: 'urgent_brief' } }; }
    else if (types.some(t => t.id === 'morning_brief') && briefOn(st) !== v) {
      next = channels.filter(c => !c.always && c.id !== 'in_app' && st.channels[c.id]).reduce((acc, c) => applyCell(acc, types, 'morning_brief', c.id, v), st);
      body = cellBody(next, 'morning_brief');
    }
    if (next) { m.save(next, async () => { const r = await saveAccount('me.delivery', body, { client }); await saveMorning(v, { client }); return { ...(r || {}), morning_dm: v }; }, { morning: v }); return; }
    const before = m.morning; m.morning = v; m.paint(); m.say('Saving...');
    try { await saveMorning(v, { client }); m.say(isSample() ? 'Saved in this tab (sample world).' : 'Saved.', 'good'); }
    catch (e) { m.morning = before; m.paint(); m.say('Not saved: ' + why(e) + '. The switch is back to what it was.', 'bad'); }
  }
  m.paints.push(paint); paint();
  c.append(body, m.status);
  m.say('');
  return c;
}

/* ---------- What each kind sends: one table, one header row, one check per ready channel ---------- */
function kindsCard(m) {
  const { types, channels, client, preview } = m;
  const c = card({ title: TITLES.kinds, answer: 'Change one kind and the preset becomes Custom.', cls: 'pf7-kinds' });
  const body = h('div', { class: 'pf7-body' });
  /* the morning brief has its own switch on the card above (team only), so its row is not drawn twice */
  const hideBrief = !client && !preview && m.morning != null;
  const paint = () => {
    const st = m.st;
    const cols = channels.filter(ch => !ch.always && ch.id !== 'in_app' && m.ready(ch.id));
    const rows = types.filter(t => !(hideBrief && t.id === 'morning_brief'));
    if (!rows.length) { body.replaceChildren(stateBox({ kind: 'empty', title: 'No kinds listed', text: 'The server sent no kinds of alert. Everything still shows in the bell.' })); return; }
    const cell = (t, ch) => {
      const live = !!st.channels[ch.id];
      const on = live && cellOn(st, t.id, ch.id);
      const b = h('button', { type: 'button', class: 'pf7-cell', role: 'checkbox', 'aria-checked': String(on), 'aria-disabled': live ? null : 'true', 'aria-label': t.name + ': ' + ch.name + (live ? '' : ', turn it on under Also send to') }, h('i', { 'aria-hidden': 'true' }, on ? ic('check') : null));
      b.addEventListener('click', () => {
        if (!live) { m.say('Turn on ' + ch.name + ' under Also send to first.'); return; }
        const next = applyCell(m.st, types, t.id, ch.id, !on); m.save(next, m.send(cellBody(next, t.id)));
      });
      return h('td', null, b);
    };
    const groups = GROUPS.map(g => {
      const list = rows.filter(t => t.group === g);
      if (!list.length) return [];
      return [h('tr', { class: 'pf7-gr' }, h('th', { scope: 'colgroup', colspan: String(2 + cols.length) }, groupTitle(g, client)))]
        .concat(list.map(t => h('tr', { class: 'pf7-k', 'data-type': t.id },
          h('th', { scope: 'row' }, h('b', null, t.name), t.note ? h('small', null, t.note) : null),
          h('td', null, h('span', { class: 'pf7-fixed', 'aria-label': 'Always in ' + APP_NAME }, ic('check'))),
          ...cols.map(ch => cell(t, ch)))));
    }).flat();
    body.replaceChildren(...[
      h('table', { class: 'pf7-kt' },
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Kind'), h('th', { scope: 'col' }, APP_NAME), ...cols.map(ch => h('th', { scope: 'col' }, SHORT[ch.id] || ch.name)))),
        h('tbody', null, ...groups)),
      cols.length ? null : h('p', { class: 'pf7-note' }, 'No outside channel is ready yet, so every kind shows in ' + APP_NAME + ' only.')].filter(Boolean));
  };
  m.paints.push(paint); paint();
  c.append(body);
  return c;
}

/* ---------- On this device ---------- */
function deviceCard(ctx) {
  const c = card({ title: TITLES.device, answer: 'How ' + APP_NAME + ' looks and reads for you here. Saved in this browser only; another computer or phone keeps its own.', cls: 'pf7-device' });
  const row = (title, note, control) => h('div', { class: 'pf7-row' }, h('div', { class: 'pf7-rl' }, h('b', null, title), note), h('div', { class: 'pf7-rc' }, control));
  const noteEl = text => h('small', null, text);
  const themeNote = noteEl('');
  const sayTheme = id => { themeNote.textContent = id === 'system' ? 'Follows your computer or phone: light by day, dark at night if it is set that way.' : 'Always ' + id + ' here, whatever the system says.'; };
  sayTheme(themePick());
  const theme = seg({ items: THEME_ITEMS, value: themePick(), label: 'Theme', onChange: id => { setTheme(id); sayTheme(id); toast7({ text: 'Theme: ' + THEME_ITEMS.find(t => t.id === id).label + '. Saved in this browser.' }); } });
  const models = pickerModels(null, ctx.brand).filter(x => !x.disabled && !/^platform/.test(x.id));
  const attrNote = noteEl('');
  const sayAttr = id => { const x = models.find(y => y.id === id); attrNote.textContent = (x && (x.use || x.help)) ? String(x.use || x.help) + ' Every credited sales number uses it until you pick another on a page.' : 'Every credited sales number uses it until you pick another on a page.'; };
  const cur = attribution(); sayAttr(cur);
  const attr = models.length ? seg({ items: models.map(x => ({ id: x.id, label: x.label })), value: models.some(x => x.id === cur) ? cur : models[0].id, label: 'Credited sales', onChange: id => { setAttribution(id); sayAttr(id); toast7({ text: 'Credited sales: ' + (models.find(x => x.id === id) || {}).label + '. Saved in this browser.' }); } })
    : h('small', { class: 'pf7-quiet' }, 'No Triple Whale on this brand');
  const modeNote = noteEl((MODES.find(x => x.id === modeFor(null)) || MODES[0]).text);
  const mode = seg({ items: MODES.map(x => ({ id: x.id, label: x.label })), value: modeFor(null), label: 'Suggestions', onChange: id => { setMode(id); modeNote.textContent = (MODES.find(x => x.id === id) || {}).text || ''; toast7({ text: 'Suggestions: ' + (MODES.find(x => x.id === id) || {}).label + '. Saved in this browser.' }); } });
  c.append(h('div', { class: 'pf7-body pf7-rows' },
    row('Theme', themeNote, theme),
    row('Credited sales', attrNote, attr),
    row('Suggestions', modeNote, mode)));
  return c;
}

/* ---------- Your saved columns ---------- */
const COL_LIMIT = 6;
export function columnsCard({ preview = false } = {}) {
  const c = card({ title: TITLES.cols, answer: 'Column picks and named views from the tables, in this browser. Remove one and its table goes back to its own columns.', cls: 'pf7-cols' });
  const box = h('div', { class: 'pf7-body' });
  let all = false;
  const paint = () => {
    const rows = savedColumns();
    if (!rows.length) { box.replaceChildren(stateBox({ kind: 'empty', title: 'No saved columns yet', text: 'Pick columns or save a view on any table and it shows here, ready to remove.' })); return; }
    /* a long list shows its first few and says how many more (a person with dozens of sets keeps a short card) */
    const shown = all || rows.length <= COL_LIMIT ? rows : rows.slice(0, COL_LIMIT);
    box.replaceChildren(h('p', { class: 'pf7-count' }, rows.length + (rows.length === 1 ? ' saved set' : ' saved sets')),
      h('ul', { class: 'pf7-cl' }, ...shown.map(r => {
        const what = r.kind === 'view' ? r.name : tableName(r.table);
        const key = 'table:' + r.table + ':' + (r.kind === 'view' ? 'views' : 'cols');
        const sub = (r.kind === 'view' ? tableName(r.table) + ', ' : 'Your columns, ') + r.columns + (r.columns === 1 ? ' column' : ' columns');
        const del = preview ? null : btn('', { kind: 'ico', icon: 'close', aria: 'Remove ' + what, onClick: () => {
          const prev = settingNow(key, null);
          deleteColumns(r); paint();
          toast7({ text: 'Removed ' + what + '.', undo: () => { saveSetting(key, prev); paint(); } });
        } });
        if (del) del.title = 'Remove';
        return h('li', { class: 'pf7-c' }, h('div', { class: 'pf7-rl' }, h('b', { title: what }, what), h('small', null, sub)), del);
      })),
      shown.length < rows.length ? btn('Show all ' + rows.length, { onClick: () => { all = true; paint(); } }) : null);
  };
  paint();
  c.append(box);
  return c;
}

/* ---------- the page ---------- */
const retry = () => import('../../router.js').then(r => r.refresh()).catch(() => { try { location.reload(); } catch {} });
const skel = title => { const c = card({ title }); c.append(skeleton7('rows', { n: 4 })); return c; };
const grid = (...kids) => h('div', { class: 'pf7-grid' }, ...kids.filter(Boolean));
const w = (n, el) => { el.classList.add('pf7-w' + n); return el; };

export function profileV7(root, ctx, d) {
  styles();
  const s = session(), me = s.me || {};
  const preview = !!s.asClient, client = s.role === 'client' && !preview;
  const role = s.asClient ? 'Seeing as a client' : client ? 'Client' : s.realRole === 'owner' ? 'Owner' : 'Team';
  /* the title stays for screen readers; the question is the page's headline and the name shows once, in the who line */
  ctx.setHead({ title: 'Profile', hideTitle: true });
  const forced = stateParam();
  const dl = d && d.delivery;

  let reach, kinds, m = null;
  if (forced === 'loading') { reach = skel(preview ? TITLES.reachClient : TITLES.reach); kinds = skel(TITLES.kinds); }
  else if (!dl || forced === 'error') {
    reach = card({ title: TITLES.reach }); reach.append(stateBox({ kind: 'error', title: 'Your alert choices did not load', text: (d && d.error ? why(d.error) + '. ' : '') + 'Nothing was changed. Everything still reaches you in the bell.', action: 'Retry', onAction: retry }));
  } else if ((preview && !isClientCatalog(dl)) || forced === 'noaccess') {
    reach = card({ title: TITLES.reachClient }); reach.append(stateBox({ kind: 'noaccess', title: 'This is the client’s own page', text: 'It shows when the client is signed in. Go back to the team view to change your own.' }));
  } else if (!dl.catalog || !Array.isArray(dl.catalog.types) || forced === 'empty') {
    reach = card({ title: TITLES.reach }); reach.append(stateBox({ kind: 'empty', title: 'Your choices show here soon', text: 'The server has not been updated for this page yet. Everything still reaches you in the bell.' }));
  } else {
    m = deliveryModel(dl, { client, preview, morning: d.morning });
    m.brands = dl.brands;
    reach = reachCard(m);
    kinds = kindsCard(m);
  }

  const say = h('p', { class: 'pf7-say' });
  const paintSay = () => { say.textContent = answerLine(m && m.st, m && m.cat, { client, preview, failed: !dl || forced === 'error', power: d && d.power, morning: m && m.tied() ? m.morning : null }); };
  if (m) m.paints.push(paintSay);
  paintSay();
  const who = h('p', { class: 'pf7-who' }, ic('users'), h('span', null, [me.name || 'Signed in', me.email, role].filter(Boolean).join(', ')));
  const device = deviceCard(ctx), cols = columnsCard({ preview });

  root.replaceChildren(h('div', { class: 'l7 pf7' },
    h('div', { class: 'pf7-ask' }, h('h2', { class: 'pf7-q' }, ASK), say, who),
    reach,
    /* a desk: the kinds table left, the device and saved columns right. A phone (side folds open): device, kinds, columns */
    kinds ? grid(w(7, kinds), w(5, h('div', { class: 'pf7-side' }, device, cols))) : grid(w(7, device), w(5, cols))));
}
