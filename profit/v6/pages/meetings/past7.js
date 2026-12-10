/* Meetings > Past meetings on the v7 design system (profit/DESIGN.md 5i), behind the look switch (look.js isV7,
   ?v7=1). past.js hands off here only in the new look; the old look never loads this file.

   The page's question: what did our meetings decide? (the second half of Meetings' "Where are we in this meeting,
   and what did it decide?"). The answer line names the last meeting, its decisions and how many are still open.
   Then one list (wide, a table), newest first: finished team meetings and client calls plus the recordings, with the
   date, team or client and brand, who finished it, how long it ran, what it filed and what is still open. Type chips
   and a brand chip filter it (kept in the address: ?type=&brand=). A row opens a read only sheet with what the
   meeting decided (the lines typed per brand, team notes left out), what Finish made with links, and a link back to
   the call (?call=<id> reopens the sheet on reload).

   Reads, the same as past.js plus two GETs it already had: GET /api/calls/history, GET /api/meetings?open=0,
   GET /api/calls/open?id= per finished call (the result and the typed lines; six at a time), GET /api/actions
   (open tasks, for "still open"). How long: the recording's length when the call made one, else this browser's
   meeting clock (its start to Finish), else "Not timed". Writes: Pull tasks on a recording (meetings.pull,
   meetings.keep), team only, exactly as past.js. */

import { h, ic } from '../../kit/v7-dom.js';
import { card, chip, btn, menu, table7, sheet7, statGrid, stateBox, skeleton7, pageAsk, toast7, keepFocus } from '../../kit/v7.js';
import { addStyles } from '../../kit.js';
import { session, brandBySlug, can } from '../../session.js';
import { isSample, settingNow, ApiError } from '../../data.js';
import { write, setWriter } from '../../write.js';
import { localDate, DEFAULT_TZ } from '../../window.js';
import { historyFor, recordingsFor, pollCall, tasksFor } from './reads.js';
import { sampleWrite, SAMPLE_BRANDS } from './sample.js';
import { pastList, typedLines, keepBody } from './model.js';
import { pastRows7, filterRows7, filedWords, pastAnswer, quietRec, whoWord, recFiledWord, filed as filedOf } from './meet7-model.js';
import { stamp, firstName, dayWord } from './meeting.js';
import { MEET7_CSS } from './meeting7-css.js';

const query = () => new URLSearchParams(String(location.hash).split('?')[1] || '');
const base = () => String(location.hash || '#/agency/all/meetings/past').split('?')[0];
function setParam(k, v) {
  const [path, q] = String(location.hash || '#/').split('?');
  const p = new URLSearchParams(q || '');
  if (v == null || v === '') p.delete(k); else p.set(k, v);
  const s = p.toString();
  try { history.replaceState(history.state, '', location.pathname + location.search + path + (s ? '?' + s : '')); } catch {}
}
const checked = r => { if (r && r.error) throw new ApiError(String(r.error), 200, r); return r; };
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const TYPES = [{ id: 'all', label: 'All' }, { id: 'team', label: 'Team meetings' }, { id: 'client', label: 'Client calls' }, { id: 'recording', label: 'Recordings' }];

function brandOf(act) {
  const b = act ? brandBySlug(act) : null;
  if (b) return b;
  const s = SAMPLE_BRANDS.find(x => x.act_id === act);
  return s ? { id: act, slug: act.replace(/^brand_/, '').replace(/_/g, '-'), name: s.name } : null;
}
const nameMap = () => {
  const out = {};
  for (const b of SAMPLE_BRANDS) out[b.act_id] = b.name;
  for (const b of session().brands || []) out[b.id] = b.name;
  return out;
};
const addDays = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const mondayOf = s => addDays(s, -((new Date(s + 'T12:00:00Z').getUTCDay() + 6) % 7));

/* a few reads at a time, each one allowed to fail on its own */
async function pool(items, n, fn) {
  const out = new Map(); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const it = items[i++]; try { out.set(it, await fn(it)); } catch { out.set(it, null); } } }));
  return out;
}

/** -> stop() */
export function runPast7(root, ctx) {
  addStyles('mt7-css', MEET7_CSS);
  let stopped = false;
  ctx.setHead({ title: 'Past meetings' });
  if ((ctx.session && ctx.session.role) === 'client') { root.replaceChildren(h('div', { class: 'l7 mt7p' }, stateBox({ kind: 'noaccess', title: 'The team\'s page', text: 'Meetings are run by the team.' }))); return () => {}; }
  if (isSample()) setWriter(sampleWrite);
  const page = h('div', { class: 'l7 mt7p' }, skeleton7('line'), skeleton7('rows', { n: 6 }));
  root.replaceChildren(page);
  const names = nameMap();
  const today = localDate(DEFAULT_TZ);
  let rows = [], details = new Map(), notes = [];
  let type = TYPES.some(t => t.id === query().get('type')) ? query().get('type') : 'all';
  let brand = query().get('brand') || '';

  load();
  async function load() {
    swap(skeleton7('line'), skeleton7('rows', { n: 6 }));
    let hist, rec, open;
    try { [hist, rec, open] = await Promise.all([historyFor(), recordingsFor(), tasksFor('all', today).catch(() => ({ items: [], state: 'error' }))]); }
    catch (e) { if (!stopped) swap(stateBox({ kind: 'error', title: 'Past meetings did not load', text: (e && e.message) || 'Check the connection and try again.', action: 'Try again', onAction: load })); return; }
    if (stopped) return;
    const list = pastList(hist.calls, rec.meetings);
    const ids = list.filter(r => r.type === 'call').map(r => r.id);
    const got = await pool(ids, 6, id => pollCall(id).then(r => (r && r.call) || null));
    if (stopped) return;
    details = new Map([...got].filter(([, v]) => v));
    const clocks = new Map(ids.map(id => [id, settingNow('meet.clock:' + id, null)]).filter(([, v]) => v && typeof v === 'object'));
    rows = pastRows7(list, { detail: details, recordings: rec.meetings, clocks, open: open.state === 'ok' ? open.items : null });
    notes = [hist.state === 'error' ? 'Could not read the past calls. ' + (hist.stateNote || '') : '', rec.state === 'error' ? 'Could not read the recordings. ' + (rec.stateNote || '') : '',
      ids.length && details.size < ids.length ? plural(ids.length - details.size, 'call') + ' did not open, so what they filed is not counted.' : '',
      open.state !== 'ok' ? 'Tasks did not load, so open tasks are not shown.' : ''].filter(Boolean);
    draw();
    const want = query().get('call');
    if (want) { const r = rows.find(x => x.id === want); if (r) openSheet(r); }
  }
  function swap(...kids) { page.replaceChildren(...kids.filter(Boolean)); }

  function draw() {
    /* 2026-12-06 audit C-22: All leads with what decided something; recordings that filed nothing fold under the
       Recordings chip, with one line that says how many and opens them */
    const shown = filterRows7(rows, { type, brand, fold: true });
    const folded = type === 'all' ? filterRows7(rows, { type: 'recording', brand }).filter(quietRec).length : 0;
    const lead = rows.filter(r => !quietRec(r));
    const quietN = rows.length - lead.length;
    const answer = rows.length ? pastAnswer(lead, dayWord) + (quietN ? ' ' + plural(quietN, 'recording') + ' filed nothing.' : '') : pastAnswer(rows, dayWord);
    const brands = [...new Set(rows.flatMap(r => r.acts || []))].map(a => ({ id: a, name: names[a] || (brandOf(a) || {}).name || 'Another brand' })).sort((a, b) => a.name.localeCompare(b.name));
    const count = id => filterRows7(rows, { type: id, brand, fold: true }).length;
    const chips = h('div', { class: 'mt7p-chips', role: 'group', 'aria-label': 'Filter the meetings' });
    const paintChips = () => {
      const back = keepFocus(chips);
      const brandChip = chip(brand ? (names[brand] || 'Brand') : 'All brands', { icon: 'filter', menu: true, disabled: !brands.length, aria: 'Brand: ' + (brand ? names[brand] || 'one brand' : 'all brands'),
        onClick: b => menu(b, { title: 'Brand', items: [{ label: 'All brands', checked: !brand, onPick: () => pick({ brand: '' }) }, ...brands.map(x => ({ label: x.name, checked: brand === x.id, onPick: () => pick({ brand: x.id }) }))] }) });
      chips.replaceChildren(...TYPES.map(t => chip(t.label, { on: type === t.id, count: count(t.id), onClick: () => pick({ type: t.id }) })), h('span', { class: 'sp' }), brandChip);
      back();
    };
    paintChips();
    const cols = [
      { key: 'sortName', label: 'Meeting', fmt: (v, r) => h('span', { class: 'mt7p-name' + (r.open > 0 ? ' work' : '') }, h('b', null, r.label), h('small', { class: r.firstLine ? null : 'none', title: r.firstLine || null }, r.firstLine || r.subWord)), title: r => r.label + (r.firstLine ? ': ' + r.firstLine : '') },
      { key: 'date', label: 'Date', fmt: v => (v ? dayWord(v) : 'No date'), keep: true },
      { key: 'who', label: 'Who', fmt: (v, r) => whoWord(r, firstName), drop: true },
      { key: 'minutes', label: 'Length', num: true, fmt: v => (v == null ? 'Not timed' : v + ' min'), drop: true },
      { key: 'filedN', label: 'Filed', num: true, fmt: (v, r) => (r.type === 'recording' && !r.filed ? recFiledWord(r) : filedWords(r.filed)), keep: true },
      { key: 'openN', label: 'Still open', num: true, keep: true, fmt: (v, r) => (r.open == null ? (r.type === 'recording' ? h('span', { class: 'mt7p-dash', 'aria-label': 'Not tracked for a recording' }, '-') : 'Not read') : r.open ? h('span', { class: 'mt7p-open warn' }, ic('clock'), r.open + ' open') : h('span', { class: 'mt7p-open' }, ic('check'), 'All done')) },
    ];
    /* under each name: the first line it decided (the type is already in the name), else "Nothing filed yet";
       a recording keeps its kind (its title is free text) */
    const tableRows = shown.map(r => ({ ...r, label: labelOf(r), firstLine: r.type === 'call' ? firstDecided(r) : '',
      subWord: r.type === 'recording' ? 'Recording' + (r.kind === 'monday' ? ', team' : r.kind === 'client' ? ', client' : '') : 'Nothing filed yet',
      sortName: labelOf(r), filedN: r.filed ? r.filed.total : -1, openN: r.open == null ? -1 : r.open }));
    const list = card({ title: 'Past meetings', win: 'Last 60 days', cls: 'mt7p-list', sub: 'Every meeting from the last 60 days, newest first, with its notes.' });
    /* the page's answer (pageAsk shows the question only): the meetings that count, plus how many recordings filed nothing */
    const foldLine = folded ? h('p', { class: 'mt7p-fold' }, h('span', null, plural(folded, 'recording') + ' filed nothing, so ' + (folded === 1 ? 'it is' : 'they are') + ' folded away.'),
      btn('Show ' + (folded === 1 ? 'it' : 'them'), { kind: 'quiet', icon: 'chevron-right', onClick: () => pick({ type: 'recording' }) })) : null;
    list.append(h('p', { class: 'mt7p-ans', role: 'status' }, answer), latestBlock(), chips, ...notes.map(n => h('p', { class: 'mt7p-err', role: 'status' }, ic('alert'), h('span', null, n))),
      rows.length ? (tableRows.length ? table7({ cols, rows: tableRows, sortKey: 'date', sortDir: 'desc', onRow: r => openSheet(r), caption: plural(tableRows.length, 'meeting') + ', newest first. A row opens what it decided.' })
        : stateBox({ kind: 'filtered', title: 'No meeting matches', text: folded ? 'Only recordings that filed nothing.' : 'Nothing here for these filters.', action: folded ? 'Show the recordings' : 'Show all', onAction: () => pick(folded ? { type: 'recording' } : { type: 'all', brand: '' }) }))
        : stateBox({ kind: 'empty', title: 'No past meetings yet', text: 'A meeting shows here once it is finished.' }), foldLine);
    swap(pageAsk({ q: 'What did our meetings decide?', a: answer }), list);
    /* the newest filed call's decisions, the first three lines, with a way into its sheet */
    function latestBlock() {
      const r = rows.filter(x => x.type === 'call' && x.filed && x.filed.total).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))[0];
      const call = r && details.get(r.id);
      if (!call) return null;
      const client = call.kind === 'client';
      const fromResult = Object.fromEntries(((call.result && call.result.brands) || []).filter(x => x && x.brand_id && x.name).map(x => [x.brand_id, x.name]));
      const lines = typedLines(call.state, client ? 'client' : 'team', { ...fromResult, ...names }, dayWord).flatMap(g => g.rows.flatMap(row => row.lines.map(l => (client ? l : g.name + ': ' + l))));
      if (!lines.length) return null;
      return h('section', { class: 'mt7p-last', 'aria-label': 'What the last filed meeting decided' },
        h('div', { class: 'mt7p-last-h' }, h('b', null, 'Latest decisions: ' + labelOf(r)),
          h('small', null, [r.date ? dayWord(r.date) : '', filedWords(r.filed), r.open ? r.open + ' still open' : r.open === 0 ? 'all done' : ''].filter(Boolean).join(', ')),
          btn('Open it', { kind: 'quiet', icon: 'chevron-right', onClick: () => openSheet(r) })),
        h('ul', null, lines.slice(0, 3).map(l => h('li', null, l)), lines.length > 3 ? h('li', { class: 'mt7p-dash' }, 'and ' + plural(lines.length - 3, 'more line')) : null));
    }
    function pick(next) {
      if ('type' in next) { type = next.type; setParam('type', type === 'all' ? '' : type); }
      if ('brand' in next) { brand = next.brand; setParam('brand', brand); }
      draw();
      const t = page.querySelector('.mt7p-chips [aria-pressed="true"]');
      if (t && next.type) t.focus({ preventScroll: true });
    }
  }

  /* the first line a call decided, as the sheet lists them ("Brand: line" on a team meeting) */
  function firstDecided(r) {
    const call = details.get(r.id);
    if (!call) return '';
    const client = call.kind === 'client';
    const fromResult = Object.fromEntries(((call.result && call.result.brands) || []).filter(x => x && x.brand_id && x.name).map(x => [x.brand_id, x.name]));
    const g = typedLines(call.state, client ? 'client' : 'team', { ...fromResult, ...names }, dayWord)[0];
    const line = g && g.rows[0] && g.rows[0].lines[0];
    return line ? (client ? line : g.name + ': ' + line) : '';
  }
  function labelOf(r) {
    if (r.type === 'recording') return r.title || 'Recording';
    if (r.kind === 'client') { const b = brandOf(r.act); return (b ? b.name : names[r.act] || 'Another brand') + ' client call'; }
    return 'Team meeting';
  }

  /* ---------- the sheet: read only ---------- */
  async function openSheet(r) {
    setParam('call', r.id);
    const body = h('div', { class: 'mt7s' }, skeleton7('rows', { n: 4 }));
    sheet7({ title: labelOf(r) + (r.date ? ', ' + dayWord(r.date) : ''), body, wide: true, onClose: () => setParam('call', '') });
    if (r.type === 'recording') return recordingBody(r, body);
    let call = details.get(r.id) || null;
    if (!call) { try { const j = await pollCall(r.id); call = j && j.call; } catch (e) { body.replaceChildren(stateBox({ kind: 'error', title: 'This call did not open', text: (e && e.message) || 'Check the connection and try again.', action: 'Try again', onAction: () => openSheet(r) })); return; } }
    if (stopped || !call) return;
    const client = call.kind === 'client';
    const f = filedOf(call.result);
    const lengthSub = r.lengthFrom === 'recording' ? 'From the recording' : r.lengthFrom === 'clock' ? 'From the meeting clock in this browser' : 'Start the meeting clock to keep it';
    const grid = statGrid([
      { label: 'Finished by', value: call.finished_by ? firstName(call.finished_by) : 'Not recorded', sub: call.finished_at ? stamp(call.finished_at) : null },
      { label: 'Length', value: r.minutes == null ? 'Not timed' : r.minutes + ' min', sub: lengthSub },
      { label: 'Filed', value: f.total ? plural(f.total, 'decision') : 'Nothing filed', sub: filedWords(f) },
      { label: 'Still open', value: r.open == null ? 'Not read' : r.open ? plural(r.open, 'task') : 'All done', sub: r.open == null ? 'Tasks did not load' : 'Tasks this call made that are not ticked off' },
    ]);
    if (call.status !== 'finished') {
      body.replaceChildren(grid, stateBox({ kind: 'empty', title: 'This call is open again', text: 'It runs on the meeting page.' }), linksFoot(call, true));
      return;
    }
    const fromResult = Object.fromEntries(((call.result && call.result.brands) || []).filter(x => x && x.brand_id && x.name).map(x => [x.brand_id, x.name]));
    const groups = typedLines(call.state, client ? 'client' : 'team', { ...fromResult, ...names }, dayWord);
    const decided = h('section', { class: 'mt7s-sec', 'aria-label': 'Decisions' }, h('h3', null, 'What it decided'),
      groups.length ? groups.map(g => h('div', { class: 'mt7s-b' }, client ? null : h('h3', null, g.name),
        h('dl', null, g.rows.map(row => [h('dt', null, row.label), h('dd', null, row.lines.length > 1 ? h('ul', null, row.lines.map(l => h('li', null, l))) : row.lines[0])]).flat())))
        : h('p', { class: 'mt7s-none' }, 'Nothing typed on this call.'));
    const res = call.result || { brands: [], agency: null, warnings: [] };
    const all = [...(res.brands || []), ...(res.agency ? [res.agency] : [])];
    const made = h('section', { class: 'mt7s-sec', 'aria-label': 'What Finish made' }, h('h3', null, 'What Finish made'),
      all.length ? all.map(x => madeBlock(x)) : h('p', { class: 'mt7s-none' }, 'Nothing was filed. Nothing was posted to Slack.'),
      ...(res.warnings || []).map(w => h('p', { class: 'mt7s-warn' }, ic('alert'), h('span', null, w))));
    body.replaceChildren(grid, decided, made, linksFoot(call, false));
  }
  function madeBlock(x) {
    const act = x.brand_id || '';
    const b = act ? brandOf(act) : null;
    const ok = arr => (arr || []).filter(t => t && !t.error);
    const bad = (x.tasks || []).filter(t => t && t.error).length + (x.asks || []).filter(t => t && t.error).length;
    const link = (label, href) => h('a', { class: 'l7-btn', href }, h('span', null, label), ic('chevron-right'));
    return h('div', { class: 'mt7s-b' }, h('h3', null, x.name || (b ? b.name : 'Agency')),
      ok(x.tasks).length ? h('div', null, h('p', { class: 'mt7s-k' }, plural(ok(x.tasks).length, 'task')), h('ul', null, ok(x.tasks).map(t => h('li', null, t.text || 'Task')))) : null,
      ok(x.asks).length ? h('div', null, h('p', { class: 'mt7s-k' }, plural(ok(x.asks).length, 'client ask')), h('ul', null, ok(x.asks).map(t => h('li', null, t.text || 'Ask')))) : null,
      x.report ? h('p', { class: 'mt7s-none' }, x.report.cleared ? 'This week taken off the weekly draft' : 'This week on the weekly draft') : null,
      bad ? h('p', { class: 'mt7s-warn' }, ic('alert'), h('span', null, plural(bad, 'line') + ' not filed')) : null,
      !ok(x.tasks).length && !ok(x.asks).length && !x.report ? h('p', { class: 'mt7s-none' }, 'Nothing new') : null,
      h('div', { class: 'mt7s-links' },
        ok(x.tasks).length ? link('Tasks', '../?open=actions&act=' + encodeURIComponent(act || 'all')) : null,
        ok(x.asks).length ? link('Requests', '../?open=requests&act=' + encodeURIComponent(act)) : null,
        x.report && b ? link('Weekly report', `#/brand/${encodeURIComponent(b.slug)}/reports/weekly` + (x.report.period_start ? '?start=' + x.report.period_start : '')) : null));
  }
  /* back to the call: the meeting page opens this week's call (or today's client call), so it is offered when that is
     this call; any call has its own link here (?call=) */
  function linksFoot(call, open) {
    const client = call.kind === 'client';
    const b = client ? brandOf(call.act_id) : null;
    const current = open || (client ? call.date === today : call.date === mondayOf(today));
    const page = '#/agency/all/meetings/' + (client ? 'client' + (b ? '?brand=' + encodeURIComponent(b.slug) : '') : 'team');
    const self = base() + '?call=' + encodeURIComponent(call.id);
    const copy = btn('Copy the link to this call', { icon: 'link', onClick: async () => {
      const url = location.href.split('#')[0] + self;
      try { await navigator.clipboard.writeText(url); toast7({ text: 'Link copied' }); } catch { toast7({ text: 'Could not copy. The link is in the address bar.' }); }
    } });
    return h('div', { class: 'mt7s-links' }, current ? h('a', { class: 'l7-btn yes', href: page }, h('span', null, 'Open this call'), ic('arrow')) : null, copy);
  }

  function recordingBody(r, body) {
    const grid = statGrid([
      { label: 'Date', value: r.date ? dayWord(r.date) : 'No date' },
      { label: 'Length', value: r.minutes == null ? 'Not timed' : r.minutes + ' min', sub: 'From the recording' },
      { label: 'With', value: (r.with || []).length ? r.with.join(', ') : 'Team only' },
      { label: 'Filed', value: r.filed ? filedWords(r.filed) : recFiledWord(r) },
    ]);
    const box = h('div', { class: 'mt7s-pull' });
    const pullBtn = can(ctx.session) ? btn('Pull tasks', { icon: 'plus', onClick: () => pull(r, box, pullBtn) }) : null;
    body.replaceChildren(grid, h('section', { class: 'mt7s-sec', 'aria-label': 'Tasks from the recording' }, h('h3', null, 'Tasks from the recording'),
      h('p', { class: 'mt7s-none' }, can(ctx.session) ? 'Suggested from what was said. Nothing is made until you keep it.' : 'Your login can look, not change things.'), pullBtn, box));
  }
  /* Pull tasks: suggestions first (nothing is made), then the ticked ones in one keep (as past.js) */
  async function pull(row, box, b) {
    b.disabled = true;
    let r;
    try { r = checked(await write('meetings.pull', { id: row.id })); }
    catch (e) { b.disabled = false; toast7({ text: e.message || 'Could not read the call' }); return; }
    b.disabled = false;
    if (stopped) return;
    const items = (r && r.items) || [];
    if (!items.length) { box.replaceChildren(h('p', { class: 'mt7s-none' }, (r && r.why) || 'No task came out of this call.')); return; }
    const ticked = new Set(items.map((x, i) => (x.sure !== false ? i : -1)).filter(i => i >= 0));
    const keep = btn('', { kind: 'yes', icon: 'check' });
    const paintKeep = () => { keep.disabled = !ticked.size; keep.lastChild.textContent = ticked.size ? 'Keep ' + plural(ticked.size, 'task') : 'Tick a task to keep'; };
    const rowsEl = items.map((x, i) => {
      const cb = h('input', { type: 'checkbox' });
      cb.checked = ticked.has(i);
      cb.addEventListener('change', () => { if (cb.checked) ticked.add(i); else ticked.delete(i); paintKeep(); });
      const bb = x.act ? brandOf(x.act) : null;
      return h('label', null, cb, h('span', null, x.text, h('small', null, [bb ? bb.name : '', x.owner, x.due ? dayWord(x.due) : '', x.sure === false ? 'not sure' : ''].filter(Boolean).join(', '))));
    });
    keep.addEventListener('click', async () => {
      keep.disabled = true;
      try {
        const k = checked(await write('meetings.keep', keepBody(row.id, items, ticked)));
        const madeN = ((k && k.made) || []).length;
        box.replaceChildren(h('p', null, madeN ? plural(madeN, 'task') + ' added to Tasks.' : 'Nothing new: those tasks were already kept.'), ...((k && k.warnings) || []).map(w => h('p', { class: 'mt7s-warn' }, ic('alert'), h('span', null, w))));
        toast7({ text: madeN ? plural(madeN, 'task') + ' added' + (isSample() ? '. Sample: nothing was sent.' : '') : 'Nothing new to add' });
      } catch (e) { paintKeep(); toast7({ text: e.message || 'Could not keep the tasks' }); }
    });
    paintKeep();
    box.replaceChildren(...rowsEl, h('div', null, keep));
  }

  return () => { stopped = true; if (isSample()) setWriter(null); };
}
