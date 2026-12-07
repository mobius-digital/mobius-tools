/* Profile on the v7 design system (profit/DESIGN.md 5i, kit/V7-PARTS.md). Drawn only behind ?v7=1 (look.js isV7);
   the old look never reaches this file. Plan: side-session-notes page-plan-profile.md.

   The page's one question: how should the app reach you? (On this device carries the look.)
   What you do here: pick how alerts reach you (a preset or Off; the preset decides the morning brief), switch
   channels, fine-tune one kind, pick theme, credited sales model and suggestions, remove saved column sets.

     Outside the app            presets (Off included), Also send to; a "Not sending yet" line while automations are off
     What each alert sends      a table: one row per kind, one check per ready channel (left, 7 of 12)
     On this device             theme, credited sales model, suggestions (right; below the table on a phone)
     Your saved columns        each saved set with Remove (Undo puts it back)

   Every write is the old look's own: index.js saveAccount / saveOff / saveChannel / saveMorning (me.delivery and
   me.prefs through bell.js bellWrite; the sample world answers in the tab), theme.js setTheme, sources.js
   setAttribution, modes.js setMode, reads.js deleteColumns. Nothing new is stored anywhere. */

import { h, ic } from '../../kit/v7-dom.js';
import { addStyles } from '../../kit.js';
import { card, btn, seg, stateBox, skeleton7, toast7, stateParam } from '../../kit/v7.js';
import { session, whoName } from '../../session.js';
import { APP_NAME } from '../../config.js';
import { MODES, modeFor, setMode, onMode } from '../../modes.js';
import { themePick, setTheme } from '../../theme.js';
import { pickerModels, attribution, setAttribution } from '../../sources.js';
import { isSample, settingNow, saveSetting } from '../../data.js';
import { normalNotify, applyPreset, applyChannels, applyCell, applyOff, cellOn, isCustom, isOff, isClientCatalog, groupTitle, brandLine, cellBody, pickPreset, briefOn } from './notify.js';
import { savedColumns, deleteColumns, tableName } from './reads.js';
import { saveAccount, saveOff, saveChannel, saveMorning, channelsBeforeOff } from './index.js';
import { PF7_CSS } from './v7-style.js';

export const ASK = 'How should ' + APP_NAME + ' reach you?';
export const TITLES = { reach: 'Alert channels', reachClient: 'Client alert channels', kinds: 'Alert types', device: 'On this device', cols: 'Saved columns' };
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
  /* morning = false reads a preset that holds the brief without it (the page itself passes no value: the presets decide) */
  let [what, verb] = LEAD[st.preset] || LEAD.urgent_brief;
  if (morning === false && st.preset === 'urgent_brief') [what, verb] = LEAD.only_urgent;
  if (morning === false && st.preset === 'everything') what = 'Everything that needs you, except the morning brief,';
  const always = client ? ' Every item still shows here.' : ' The bell still has every item.';
  if (!chans.length) return 'No outside channel is ready yet, so everything shows ' + where + '.';
  /* custom with every kind unticked: nothing goes out, say so instead of naming a channel */
  const readyIds = (cat.channels || []).filter(c => c.id !== 'in_app' && !c.always && st.channels[c.id] && c.ready).map(c => c.id);
  if (st.preset === 'custom' && !(cat.types || []).some(t => readyIds.some(c => cellOn(st, t.id, c)))) return 'No kinds picked, so nothing leaves ' + APP_NAME + '.' + always;
  if (power === false) return what + ' will reach you by ' + list(chans) + ' once automations are on. Until then nothing leaves ' + APP_NAME + '.' + always;
  return what + ' ' + verb + ' you by ' + list(chans) + '.' + always;
}

/* ---------- small parts kept in this folder (the kit has no choice card or channel pill) ---------- */
/* one toast at a time: a new one replaces the last instead of stacking */
let lastToast = null;
const toast1 = o => { if (lastToast) lastToast.close(); lastToast = toast7(o); return lastToast; };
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
  m.save = async (next, run, { morning = null, said = null } = {}) => {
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
      m.say((said ? said + ' ' : '') + (isSample() ? 'Saved in this tab (sample world).' : 'Saved.'), 'good');
    } catch (e) {
      if (mine !== m.seq) return;
      m.st = before; m.morning = mb; m.paint();
      m.say('Not saved: ' + why(e) + '. Your choice is back to what it was.', 'bad');
    }
  };
  m.send = body => () => saveAccount('me.delivery', body, { client });
  /* The presets decide the morning brief (there is no separate switch on this page). The morning line DM setting
     (me.prefs morning_dm) follows them after each delivery write, team only: a preset with the brief turns it on,
     Only urgent or Off turns it off, so the two can never tell different stories. */
  m.tied = () => !client && !preview && m.morning != null;
  /** the morning DM's value after a write that lands on `next` (null = not tied here) */
  m.briefAfter = next => (m.tied() ? briefOn(next) : null);
  m.withBrief = (next, run, was) => async () => {
    const r = await run();
    if (was == null || client || preview) return r;
    const want = briefOn(r && r.notify ? normalNotify(r.notify, types) : next);
    const now = r && r.morning_dm != null ? !!r.morning_dm : was;
    if (want === now) return r;
    try { await saveMorning(want, { client }); return { ...(r || {}), morning_dm: want }; }
    catch (e) { return { ...(r || {}), partial: 'Saved, but the morning brief DM could not follow (' + why(e) + '). Pick the preset again to retry.' }; }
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
  const c = card({ title: preview ? TITLES.reachClient : TITLES.reach, answer: 'Pick what also comes to you, and where. Kept on your account.', cls: 'pf7-reach' });
  /* Everything says plainly that it holds the morning brief (or a client's daily update and reports) */
  const briefInEverything = types.some(t => t.group === 'brief' && (t.presets || []).includes('everything'));
  const subOf = p => (p.id === 'everything' && briefInEverything ? (p.sub ? p.sub + ' ' : '') + (client ? 'Includes your daily update and reports.' : 'Includes the morning brief.') : p.sub);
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
    const items = presets.map(p => choice(p.id, p.name, subOf(p), !off && st.preset === p.id, () => {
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
      /* turning a channel back on after Off brings back the last preset (or the custom picks): said, never a silent jump */
      return pill(ch.name, { on, aria: ch.name + (on ? ', on' : ', off'), onClick: () => {
        const cur = m.st, next = applyChannels(cur, types, { [ch.id]: !on });
        const back = isOff(cur) && !isOff(next) ? ch.name + ' is on again with ' + (isCustom(next) ? 'your custom picks' : '"' + (((cat.presets || []).find(p => p.id === next.preset) || {}).name || next.preset) + '"') + '.' : null;
        m.save(next, m.withBrief(next, () => saveChannel(cur, types, ch.id, !on, { client }), m.morning), { morning: m.briefAfter(next), said: back });
      } });
    });
    body.replaceChildren(...[
      client ? (t => (t ? h('p', { class: 'pf7-note' }, t) : null))(brandLine((m.brands) || [])) : null,
      m.power === false && !off ? h('p', { class: 'pf7-power', role: 'status' }, ic('info'), h('span', null, h('b', null, 'Not sending yet: automations are off. '), m.canPower ? 'You can switch them on under Automations.' : 'The workspace owner switches them on.')) : null,
      h('div', { class: 'pf7-choices', role: 'radiogroup', 'aria-label': 'How alerts reach you' }, ...items),
      isCustom(st) && !off ? h('p', { class: 'pf7-custom', role: 'status' }, ic('edit'), h('span', null, h('b', null, 'Custom. '), 'You changed a kind below. Pick a preset to reset it.')) : null,
      h('div', { class: 'pf7-also' },
        h('h3', { class: 'pf7-h3' }, 'Also send to'),
        h('p', { class: 'pf7-always' }, ic('check'), 'Always in ' + APP_NAME)),
      h('div', { class: 'pf7-pills', role: 'group', 'aria-label': 'Also send to' }, ...pills),
      reasons.length ? h('p', { class: 'pf7-note' }, reasons.join(' ')) : null,
    ].filter(Boolean));
  };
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
  const ans = c.querySelector('.l7-ans');
  const paint = () => {
    const st = m.st, off = isOff(st);
    if (ans) ans.textContent = off ? 'Off. Pick a preset above to choose kinds.' : 'Change one kind and the preset becomes Custom.';
    const cols = channels.filter(ch => !ch.always && ch.id !== 'in_app' && m.ready(ch.id));
    const rows = types;
    if (!rows.length) { body.replaceChildren(stateBox({ kind: 'empty', title: 'No kinds listed', text: 'The server sent no kinds of alert. Everything still shows in the bell.' })); return; }
    const cell = (t, ch) => {
      const live = !!st.channels[ch.id];
      const on = live && cellOn(st, t.id, ch.id);
      const b = h('button', { type: 'button', class: 'pf7-cell', role: 'checkbox', 'aria-checked': String(on), 'aria-disabled': live ? null : 'true', 'aria-label': t.name + ': ' + ch.name + (live ? '' : off ? '. Off. Pick a preset above to choose kinds.' : ', turn it on under Also send to') }, h('i', { 'aria-hidden': 'true' }, on ? ic('check') : null));
      b.addEventListener('click', () => {
        if (!live) { m.say(off ? 'Off. Pick a preset above to choose kinds.' : 'Turn on ' + ch.name + ' under Also send to first.'); return; }
        const next = applyCell(m.st, types, t.id, ch.id, !on); m.save(next, m.withBrief(next, m.send(cellBody(next, t.id)), m.morning), { morning: m.briefAfter(next) });
      });
      return h('td', null, b);
    };
    const groups = GROUPS.map(g => {
      const list = rows.filter(t => t.group === g);
      if (!list.length) return [];
      return [h('tr', { class: 'pf7-gr' }, h('th', { scope: 'colgroup', colspan: String(1 + cols.length) }, groupTitle(g, client)))]
        .concat(list.map(t => h('tr', { class: 'pf7-k', 'data-type': t.id },
          h('th', { scope: 'row' }, h('b', null, t.name), t.note ? h('small', null, String(t.note).replace(/\s*Also a Slack DM until [^.]*\./, '')) : null),
          ...cols.map(ch => cell(t, ch)))));
    }).flat();
    body.replaceChildren(...[
      h('table', { class: 'pf7-kt' },
        h('caption', null, 'Always in ' + APP_NAME),
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Alert'), ...cols.map(ch => h('th', { scope: 'col' }, SHORT[ch.id] || ch.name)))),
        h('tbody', null, ...groups)),
      cols.length ? null : h('p', { class: 'pf7-note' }, 'No outside channel is ready yet, so every kind shows in ' + APP_NAME + ' only.')].filter(Boolean));
  };
  m.paints.push(paint); paint();
  c.append(body);
  return c;
}

/* ---------- On this device ---------- */
function deviceCard(ctx) {
  const c = card({ title: TITLES.device, answer: 'How ' + APP_NAME + ' looks and reads for you here. Saved in this browser only. Another computer or phone keeps its own.', cls: 'pf7-device' });
  const row = (title, note, control) => h('div', { class: 'pf7-row' }, h('div', { class: 'pf7-rl' }, h('b', null, title), note), h('div', { class: 'pf7-rc' }, control));
  const noteEl = text => h('small', null, text);
  const themeNote = noteEl('');
  const sayTheme = id => { themeNote.textContent = id === 'system' ? 'Follows your computer or phone: light by day, dark at night if it is set that way.' : 'Always ' + id + ' here, whatever the system says.'; };
  sayTheme(themePick());
  const theme = seg({ items: THEME_ITEMS, value: themePick(), label: 'Theme', onChange: id => { setTheme(id); sayTheme(id); toast1({ text: 'Theme: ' + THEME_ITEMS.find(t => t.id === id).label + '. Saved in this browser.' }); } });
  const models = pickerModels(null, ctx.brand).filter(x => !x.disabled && !/^platform/.test(x.id));
  const attrNote = noteEl('');
  const sayAttr = id => { const x = models.find(y => y.id === id); attrNote.textContent = (x && (x.use || x.help)) ? String(x.use || x.help) + ' Every credited sales number uses it until you pick another on a page.' : 'Every credited sales number uses it until you pick another on a page.'; };
  const cur = attribution(); sayAttr(cur);
  const attr = models.length ? seg({ items: models.map(x => ({ id: x.id, label: x.label })), value: models.some(x => x.id === cur) ? cur : models[0].id, label: 'Credited sales', onChange: id => { setAttribution(id); sayAttr(id); toast1({ text: 'Credited sales: ' + (models.find(x => x.id === id) || {}).label + '. Saved in this browser.' }); } })
    : h('small', { class: 'pf7-quiet' }, 'No Triple Whale on this brand');
  /* one value: the same reader the top bar uses (modeFor on the brand in view); a switch in the top bar redraws this one */
  const modeNow = () => modeFor(ctx.brand);
  const modeText = id => (MODES.find(x => x.id === id) || MODES[0]).text;
  const modeNote = noteEl(modeText(modeNow()));
  /* the same two choices as the top bar, Data only and Suggestions (audit 12-06: three here, two there); with
     Suggestions on, a second switch says whether the AI's notes come too (modes.js rules / ai) */
  const pick = id => { setMode(id); modeNote.textContent = modeText(id); toast1({ text: 'Suggestions: ' + (MODES.find(x => x.id === id) || {}).label + '. Saved in this browser.' }); };
  const modeSeg = () => {
    const id = modeNow();
    const main = seg({ items: SHOW_ITEMS, value: id === 'data' ? 'data' : 'on', label: 'Suggestions', onChange: v => pick(v === 'data' ? 'data' : 'rules') });
    const ai = id === 'data' ? null : seg({ items: AI_ITEMS, value: id === 'ai' ? 'ai' : 'rules', label: 'AI notes', onChange: v => pick(v) });
    return h('div', { class: 'pf7-mode', 'data-mode': id }, main, ai);
  };
  let mode = modeSeg();
  const stop = onMode(() => {
    if (mode.isConnected === false) { stop(); return; }   /* the page was left: let go of the listener */
    const id = modeNow();
    if (mode.getAttribute('data-mode') === id) return;
    const next = modeSeg(); mode.replaceWith(next); mode = next; modeNote.textContent = modeText(id);
  });
  /* a client (and See as client) is always Data only (modes.js): the Suggestions row would do nothing, so it is left out */
  const ss = session() || {};
  const fixedData = ss.role === 'client' || !!ss.asClient;
  c.append(h('div', { class: 'pf7-body pf7-rows' },
    row('Theme', themeNote, theme),
    row('Credited sales', attrNote, attr),
    fixedData ? null : row('Suggestions', modeNote, mode)));
  return c;
}

/** Profile's Suggestions choices: the top bar's two, then (Suggestions on) rules alone or rules with AI notes. */
export const SHOW_ITEMS = [{ id: 'data', label: 'Data only' }, { id: 'on', label: 'Suggestions' }];
export const AI_ITEMS = [{ id: 'rules', label: 'Rules only' }, { id: 'ai', label: 'With AI notes' }];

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
          toast1({ text: 'Removed ' + what + '.', undo: () => { saveSetting(key, prev); paint(); } });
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

/* the team's per-area picks (Production, Tasks, Calendar) live on Notifications > Settings; the link keeps the view */
function areasLink() {
  const [view, brand] = String((typeof location !== 'undefined' && location.hash) || '').split('?')[0].replace(/^#\/?/, '').split('/');
  const href = '#/' + [view === 'brand' ? 'brand' : 'agency', (view === 'brand' && brand) || 'all', 'notifications', 'settings'].join('/');
  return h('a', { class: 'pf7-areas', href }, ic('bell'), h('span', null, h('b', null, 'Production, tasks and calendar'), h('small', null, 'Pick what reaches you from each, in the app or on Slack')), ic('chevron-right'));
}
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
    m.brands = dl.brands; m.power = d.power; m.canPower = d.canPower;
    reach = reachCard(m);
    kinds = kindsCard(m);
  }

  const say = h('p', { class: 'pf7-say' });
  const paintSay = () => { say.textContent = answerLine(m && m.st, m && m.cat, { client, preview, failed: !dl || forced === 'error', power: d && d.power }); };
  if (m) m.paints.push(paintSay);
  paintSay();
  const who = h('p', { class: 'pf7-who' }, ic('users'), h('span', null, [whoName(me) || 'Signed in', me.email, role].filter(Boolean).join(', ')));
  const device = deviceCard(ctx), cols = columnsCard({ preview });

  root.replaceChildren(h('div', { class: 'l7 pf7' },
    h('div', { class: 'pf7-ask' }, h('h2', { class: 'pf7-q' }, ASK), say, who, client || preview ? null : areasLink()),
    reach,
    /* a desk: the kinds table left, the device and saved columns right. A phone (side folds open): device, kinds, columns */
    kinds ? grid(w(7, kinds), w(5, h('div', { class: 'pf7-side' }, device, cols))) : grid(w(7, device), w(5, cols))));
}
