/* Agency > Desk (owner, 2026-12-10). Cole: one screen on a stand next to the Mac (the iPad), in the agency's own colors,
   that shows where everything stands at a glance: every client against goal (the second company too, it is a client),
   what needs him, his day from his own calendar, what the team owes and whether they checked in, whether everything is
   connected, and money (blurred until tapped, so it is safe on camera). Every row opens a sheet; nothing here is new
   math (model.js names each read). Full screen hides the app around it (the iPad "Add to Home Screen" view).
   It reads again every 5 minutes while the screen is on, and the clock moves every 20 seconds.
   Writes, through write.js: morning.mine and morning.undo (the Morning report's own: Mine puts the flag on the owner's
   task list, which lands as an event in a block on his calendar). */

import { h, ic } from '../../kit/v7-dom.js';
import { sheet7, toast7, stateBox, skeleton7, btn } from '../../kit/v7.js';
import { isSample } from '../../data.js';
import { load } from '../../reads.js';
import { write, setWriter } from '../../write.js';
import { APP_NAME, ORG_SHORT } from '../../config.js';
import { session } from '../../session.js';
import { sampleWrite } from '../morning/sample.js';
import { sampleDesk } from './sample.js';
import { css } from './style.js';
import * as M from './model.js';

const FULL_KEY = 'lx6_desk_full';
const REFRESH = 5 * 60e3;
const SVG = 'http://www.w3.org/2000/svg';
const COLORS = { good: '#5FD292', warn: '#EBBF63', bad: '#F09182', quiet: '#4a5d6a' };
const TONE = { good: 'g', warn: 'w', bad: 'b', quiet: 'q' };
const MORNING = '#/agency/all/morning/index', TEAM = '#/agency/all/team/index', BACK = '#/agency/all/backoffice/index', MONEY = '#/agency/all/money/index';
let TICKET = 0, TIMERS = [], DATA = null, EL = null, AT = 0, HIDE = null;
const errText = e => (e && (e.message || e.error)) || 'That did not go through. Try again.';
const defaultAt = () => (+new Date().toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hourCycle: 'h23' }) < 12 ? 'am' : 'pm');
const sv = (tag, a) => { const e = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(a || {})) e.setAttribute(k, v); return e; };
const slug = id => String(id || '').replace(/^brand_/, '');

/* the Mobius mark (logo/mobius-mark-gradient.svg), drawn here so the page needs no file from outside v6 */
function mark() {
  const s = sv('svg', { viewBox: '0 0 2400 1655', 'aria-hidden': 'true' });
  const d = sv('defs'), g = sv('linearGradient', { id: 'dk-mg', x1: '120', y1: '0', x2: '2280', y2: '0', gradientUnits: 'userSpaceOnUse' });
  [['0', '#c6e2d5'], ['.5', '#72c0e4'], ['1', '#bec5b9']].forEach(([o, c]) => g.append(sv('stop', { offset: o, 'stop-color': c })));
  d.append(g); s.append(d);
  s.append(sv('path', { fill: 'url(#dk-mg)', d: 'M221.2 1393.6C120 1292.4 120 1126.9 221.2 1025.7L1025.9 221.2C1127.1 120 1292.8 120 1394 221.2C1495.2 322.4 1495.2 487.9 1394 589.1L589.2 1393.6C488 1494.8 322.4 1494.8 221.2 1393.6M2232.8 701.2L1738.6 1195.3V1252.5C1738.6 1395.6 1855.7 1512.6 1998.8 1512.6C2142 1512.6 2259.1 1395.6 2259.1 1252.5V671.6C2251 681.8 2242.3 691.8 2232.8 701.2M1392 1433.8L2178.8 647.2C2280 546.1 2280 380.5 2178.8 279.3C2077.6 178.1 1912 178.1 1810.8 279.3L1023.9 1065.9C922.7 1167.1 922.7 1332.6 1023.9 1433.8C1125.1 1535 1290.8 1535 1392 1433.8Z' }));
  return s;
}

/* ---------- reads ---------- */
async function readAll(fresh) {
  if (isSample()) { await new Promise(r => setTimeout(r, 60)); return { ...sampleDesk(), at: Date.now(), failed: [] }; }
  const o = { maxAge: fresh ? 0 : 4 * 60e3, fresh };
  const paths = { report: '/api/morning-report?at=' + defaultAt(), workload: '/api/agency/workload', plans: '/api/mywork/plans', day: '/api/desk/today',
    backoffice: '/api/backoffice', econ: '/api/agency/economics?month=' + new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }).slice(0, 7) };
  const keys = Object.keys(paths);
  const res = await Promise.all(keys.map(k => load(paths[k], 'ah', o).catch(e => ({ data: null, error: e }))));
  const out = { at: Date.now(), failed: [] };
  keys.forEach((k, i) => { out[k] = res[i] && res[i].data && !res[i].data.error ? res[i].data : null; if (!out[k]) out.failed.push(k); });
  return out;
}

/* ---------- small parts ---------- */
function bars(r) {
  const box = h('div', { class: 'dk-bars', 'aria-hidden': 'true' });
  const vals = r.days.map(d => d.mer).filter(v => v != null);
  if (!vals.length) { box.append(h('em', { class: 'none' }, r.empty ? 'No spend yet' : 'No days yet')); return box; }
  const top = Math.max(4, (r.goal || 2.5) * 1.6);
  for (const d of r.days) box.append(h('i', { style: { height: Math.max(8, Math.min(d.mer || 0, top) / top * 100) + '%', background: COLORS[M.tone(d.mer, r.goal, r.be)] } }));
  if (r.goal) box.append(h('span', { class: 'gl', style: { bottom: (r.goal / top * 100) + '%' } }));
  return box;
}
const tapRow = (cls, label, onOpen, ...kids) => h('button', { type: 'button', class: 'dk-tap ' + cls, 'aria-label': label, onClick: onOpen }, ...kids);

function clientCard(rows) {
  return h('section', { class: 'dk-card', 'aria-label': 'Clients' },
    h('h2', null, h('span', null, 'Clients · store MER yesterday vs goal'), h('b', null, M.clientLine(rows))),
    h('div', { class: 'dk-ch', 'aria-hidden': 'true' }, h('span', null, 'Client'), h('span', null, 'Yesterday'), h('span', null, 'Week'), h('span', null, 'Last 14 days, dash = goal'), h('span', null, 'Spend')),
    rows.map(r => tapRow('dk-cr' + (r.lucky ? ' lucky' : ''), `${r.name}: ${M.xx(r.mer)} yesterday, goal ${M.xx(r.goal)}. Open details.`, () => clientSheet(r),
      h('div', { class: 'dk-nm' }, h('span', null, r.name), h('small', null, r.empty ? 'No numbers yet' : r.goal ? 'goal ' + M.xx(r.goal) + (r.lucky ? ' · website' : '') : 'no goal set')),
      h('div', { class: 'dk-mer ' + TONE[r.tone] }, r.mer == null ? M.DASH : M.xx(r.mer)),
      h('div', { class: 'dk-wk' }, M.xx(r.week)), bars(r), h('div', { class: 'dk-sp' }, M.money(r.spend)))));
}

function moneyCard(m) {
  if (!m) return null;
  const box = h('button', { type: 'button', class: 'dk-money dk-tap hide', 'aria-label': 'Money this month. Tap to show or hide.' },
    h('div', { class: 'dk-m' }, h('span', null, 'Collected · ' + (m.label || 'this month')), h('b', null, M.money(m.collected))),
    h('div', { class: 'dk-m' }, h('span', null, 'Team cost so far'), h('b', null, M.money(m.team))),
    h('div', { class: 'dk-m' }, h('span', null, 'AI cost'), h('b', null, M.money(m.ai))));
  const lab = h('b', null, 'tap to show');
  box.addEventListener('click', () => {
    const hidden = box.classList.toggle('hide'); lab.textContent = hidden ? 'tap to show' : 'tap to hide';
    clearTimeout(HIDE); if (!hidden) HIDE = setTimeout(() => { box.classList.add('hide'); lab.textContent = 'tap to show'; }, 20000);
  });
  return h('section', { class: 'dk-card', 'aria-label': 'Money' }, h('h2', null, h('span', null, `${ORG_SHORT} money`), lab), box,
    h('p', { class: 'dk-foot' }, 'From the Ledger and the team cost estimate. ', h('a', { href: MONEY, style: { color: 'var(--blue)' } }, 'Open Money')));
}

function flagCard(flags) {
  const open = flags.filter(f => !f.state);
  return h('section', { class: 'dk-card', 'aria-label': 'Needs you' },
    h('h2', null, h('span', null, 'Needs you'), h('b', null, open.length ? `${open.length} open · tap to act` : 'Nothing open')),
    flags.length ? flags.map(f => tapRow('dk-fl' + (f.state ? ' done' : ''), f.lead + '. Open.', () => flagSheet(f),
      h('i', { style: { background: COLORS[f.tone] } }),
      h('div', null, h('b', null, f.lead), h('span', { class: 'dk-tag ' + (f.lucky ? 'lu' : 'mo') }, f.lucky ? 'Lucky' : ORG_SHORT),
        h('small', null, f.state ? (f.state.kind === 'mine' ? 'On your list' : 'Handed off') : f.facts || '')))) : h('p', { class: 'dk-foot' }, 'No red flags this morning.'));
}

function dayCard(day) {
  const rows = M.dayRows(day);
  const all = M.allDay(day);
  const tz = new Date().toLocaleDateString('en-US', { weekday: 'short', timeZone: 'America/Chicago' });
  return h('section', { class: 'dk-card', 'aria-label': 'Today' },
    h('h2', null, h('span', null, 'Today · your calendar'), h('b', null, tz)),
    all.length ? h('p', { class: 'dk-allday' }, all.map(e => e.title).join(' · ')) : null,
    !day ? h('p', { class: 'dk-foot' }, 'Your calendar did not answer.') : !rows.length ? h('p', { class: 'dk-foot' }, 'Nothing on the calendar today.') :
      rows.map(e => tapRow(`dk-ev ${e.cal} ${e.when}${e.free ? ' free' : ''}${e.task ? ' task' : ''}`, `${M.clock(e.start)} ${e.title}`, () => eventSheet(e),
        h('span', null, M.clock(e.start)), h('b', null, e.title))));
}

function teamCard(team, sys) {
  const max = Math.max(10, ...team.map(p => p.open));
  return h('section', { class: 'dk-card', 'aria-label': 'Team and systems' },
    h('h2', null, h('span', null, 'Team · open tasks'), h('b', null, team.reduce((a, p) => a + p.late, 0) + ' late')),
    team.map(p => tapRow('dk-pp', `${p.name}: ${M.teamSub(p)}. Open.`, () => personSheet(p),
      h('span', { class: 'nm' }, p.name.split(' ')[0], h('small', null, p.check || (p.role || ''))),
      h('em', null, p.open ? (p.late ? p.late + ' late' : p.open + ' open') : 'none'),
      h('span', { class: 'dk-track' }, h('i', { style: { width: (p.onTime / max * 100) + '%', background: '#62BDEA' } }), h('i', { style: { width: (p.late / max * 100) + '%', background: '#F09182' } })))),
    h('div', { class: 'dk-key' }, h('span', null, h('i', { style: { background: '#62BDEA' } }), 'on time'), h('span', null, h('i', { style: { background: '#F09182' } }), 'late')),
    h('h2', { style: { marginTop: '12px' } }, h('span', null, 'Connected'), h('b', null, sys.filter(s => s.tone === 'bad').length ? sys.filter(s => s.tone === 'bad').length + ' down' : 'All up')),
    h('div', { class: 'dk-sys' }, sys.map(s => tapRow('dk-sy', `${s.label}: ${s.note}. Open.`, () => systemSheet(s), h('i', { style: { background: COLORS[s.tone] } }), s.label, h('small', null, s.note)))));
}

/* ---------- sheets ---------- */
const sheetBody = (...kids) => h('div', { class: 'dk-sh' }, ...kids);
const linkBtn = (label, href, primary) => h('a', { class: 'l7-btn' + (primary ? ' yes' : ''), href, onClick: () => { const x = document.querySelector('.l7-sheet .l7-x'); if (x) x.click(); } }, label);

function clientSheet(r) {
  const cols = (DATA && DATA.report && DATA.report.cols) || [];
  const head = ['', ...[0, 1, 2].map(i => (cols[i] && cols[i].title) || ['Yesterday', 'This week', 'This month'][i])];
  const line = (label, f) => h('tr', null, h('td', null, label), ...[0, 1, 2].map(i => h('td', null, f((r.cols || [])[i] || {}))));
  const top = (r.top || []).filter(M.namedAd).slice(0, 3);
  const extra = r.extra || {};
  sheet7({ title: r.name, body: sheetBody(
    h('p', null, r.goal ? `Goal ${M.xx(r.goal)}${r.be ? ', break-even ' + M.xx(r.be) : ''}. Store MER = online store sales over all ad spend.` : 'No goal set yet.'),
    r.empty ? h('p', null, 'No sales or spend read yet. Numbers start when spend starts.') : h('table', null,
      h('thead', null, h('tr', null, head.map(x => h('th', null, x)))),
      h('tbody', null, line('Store MER', c => M.xx(c.mer)), line('Web sales', c => M.money(c.sales)), r.lucky ? null : line('Ad spend', c => M.money(c.spend)),
        line('Orders', c => M.int(c.orders)), r.lucky ? null : line('New customers', c => M.int(c.new_customers)), r.lucky ? null : line('CAC', c => M.money(c.cac)))),
    top.length ? h('div', null, h('b', null, 'Top ads yesterday'), h('ul', null, top.map(a => h('li', null, `${a.name}: ${a.sales} sales${a.cps ? ' at ' + M.money(a.cps) + ' each' : ''}`)))) : null,
    r.lucky && extra.creators ? h('p', null, `Creators: ${extra.creators.videos_waiting || 0} videos waiting, ${extra.creators.posted_week || 0} posted this week.`) : null,
    r.lucky && (extra.notConnected || []).length ? h('div', null, h('b', null, 'Not connected yet'), h('ul', null, extra.notConnected.map(x => h('li', null, `${x.label}: ${x.needs}`)))) : null,
    h('div', { class: 'row' }, linkBtn('Open ' + r.name, '#/brand/' + slug(r.id) + '/home', true), linkBtn('Morning report', MORNING))) });
}

async function setFlag(f, name, body, said) {
  try {
    const j = await write(name, { flag_id: f.id, ...body });
    if (j && j.error) throw new Error(j.error);
    f.state = name === 'morning.undo' ? null : (j && j.state) || { kind: 'mine' };
    toast7({ text: said, undo: name === 'morning.undo' ? null : () => setFlag(f, 'morning.undo', {}, 'Undone.') });
    draw();
  } catch (e) { toast7({ text: 'Not saved: ' + errText(e) }); }
}
function flagSheet(f) {
  const close = () => { const x = document.querySelector('.l7-sheet .l7-x'); if (x) x.click(); };
  sheet7({ title: f.lead, body: sheetBody(
    f.facts ? h('p', null, f.facts) : null, f.why ? h('p', null, f.why) : null, f.ask ? h('p', null, h('b', null, 'The ask: '), f.ask) : null,
    f.state ? h('p', null, f.state.kind === 'mine' ? 'On your list. It sits in a block on your calendar; finish it there or in the app.' : 'Handed off.') : null,
    h('div', { class: 'row' },
      f.state ? btn('Undo', { onClick: () => { close(); setFlag(f, 'morning.undo', {}, 'Undone.'); } })
        : btn('Mine', { kind: 'yes', onClick: () => { close(); setFlag(f, 'morning.mine', { title: f.lead, notes: [f.facts, f.why, f.link].filter(Boolean).join('\n') }, 'On your list. It lands in a block on your calendar.'); } }),
      f.state ? null : linkBtn('Hand off', MORNING),
      f.act_id ? linkBtn('Open ' + (f.brand || 'brand'), '#/brand/' + slug(f.act_id) + '/home') : null)) });
}

function personSheet(p) {
  const late = p.tasks.filter(t => t.late).slice(0, 12), soon = p.tasks.filter(t => !t.late).slice(0, 8);
  const li = t => h('li', null, t.url ? h('a', { href: t.url, target: '_blank', rel: 'noopener' }, t.name) : t.name, h('span', { style: { opacity: .7 } }, ` · ${t.brand_name || ''}, due ${t.due ? new Date(t.due + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '?'}`));
  sheet7({ title: p.name, body: sheetBody(
    h('p', null, [p.role, p.check, M.teamSub(p)].filter(Boolean).join(' · ') + '.'),
    p.items.length ? h('div', null, h('b', null, 'Today’s plan'), h('ul', null, p.items.map(x => h('li', null, typeof x === 'string' ? x : x.text || '')))) : null,
    !p.open ? h('p', null, 'No open tasks on the task board. Work done outside it (Google Ads, Amazon) does not show here yet.') : null,
    late.length ? h('div', null, h('b', null, `Late (${p.late})`), h('ul', null, late.map(li))) : null,
    soon.length ? h('div', null, h('b', null, 'Due this week'), h('ul', null, soon.map(li))) : null,
    h('div', { class: 'row' }, linkBtn('Open Team', TEAM, true))) });
}

const SYS_TEXT = {
  app: [`Is ${APP_NAME} answering. Checked every few minutes.`, BACK], jobs: ['The timed jobs behind reports, syncs and nudges.', BACK], errors: ['Errors people hit in the app, open until marked fixed.', BACK],
  calendar: ['Your Google Calendar, read for Today.', null], gtasks: ['Hand offs go into the person’s own Google Tasks. It needs the Tasks scope added in Google Admin (domain-wide delegation).', MORNING],
  glucky: ['The second company’s Google sign-in, for its Tasks and Sheets. It needs the client ID and scope added in that Google Admin.', MORNING],
  slack: ['The 9am team check-in post in Slack, where each person posts their plan.', TEAM],
};
function systemSheet(s) {
  const [what, where] = SYS_TEXT[s.key] || ['', null];
  const g = DATA && DATA.report && DATA.report.google;
  const detail = s.key === 'glucky' && g && s.tone === 'bad' ? g.lucky : s.key === 'calendar' && DATA.day && (DATA.day.errors || []).length ? DATA.day.errors.map(e => e.error).join('; ') : null;
  sheet7({ title: s.label, body: sheetBody(h('p', null, h('b', { class: TONE[s.tone] }, s.note), '. ', what), detail ? h('p', null, detail) : null, where ? h('div', { class: 'row' }, linkBtn('Open', where, true)) : null) });
}

function eventSheet(e) {
  const t = `${M.clock(e.start)} to ${M.clock(e.end)}`;
  sheet7({ title: e.title, body: sheetBody(
    h('p', null, t + (e.people ? ` · ${e.people} ${e.people === 1 ? 'guest' : 'guests'}` : '') + (e.free ? ' · a frame, people can book over it' : '')),
    e.task ? h('p', null, 'A task from your list, placed in this block. Delete the event when it is done and the task closes in the app too.') : null,
    h('div', { class: 'row' }, e.meet ? linkBtn('Join the call', e.meet, true) : null, e.link ? h('a', { class: 'l7-btn', href: e.link, target: '_blank', rel: 'noopener' }, 'Open in Google Calendar') : null)) });
}

/* ---------- the page ---------- */
const isFull = () => document.documentElement.dataset.desk === 'full';
const markFull = on => { if (on) document.documentElement.dataset.desk = 'full'; else delete document.documentElement.dataset.desk; };
function setFull(on) {
  markFull(on);
  try { localStorage.setItem(FULL_KEY, on ? '1' : '0'); } catch {}
  if (on && document.fullscreenEnabled && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
  if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {});
  draw();
}
const nowWords = () => {
  const d = new Date();
  return [d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'America/Chicago' }), d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago' })];
};

function draw() {
  if (!EL || !EL.isConnected || !DATA) return;
  const rows = M.clientRows(DATA.report), flags = M.flagRows(DATA.report), team = M.teamRows(DATA.workload, DATA.plans, DATA.econ);
  const sys = M.systemRows({ backoffice: DATA.backoffice, report: DATA.report, plans: DATA.plans, day: DATA.day, appName: APP_NAME });
  const [date, time] = nowWords();
  const upd = new Date(DATA.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago' });
  const refresh = h('button', { type: 'button', class: 'dk-pill', 'aria-label': 'Read again now', onClick: () => reload(true) }, ic('refresh'), 'Updated ' + upd);
  const full = h('button', { type: 'button', class: 'dk-pill' + (isFull() ? ' on' : ''), 'aria-pressed': String(isFull()), onClick: () => setFull(!isFull()) }, ic(isFull() ? 'shrink' : 'expand'), isFull() ? 'Exit' : 'Full screen');
  EL.replaceChildren(h('div', { class: 'dk' },
    h('header', { class: 'dk-top' }, h('div', { class: 'dk-logo' }, mark(), ORG_SHORT), h('div', { class: 'dk-when' }, date + ' · ', h('b', { class: 'dk-clock' }, time)), h('div', { class: 'dk-tools' }, refresh, full)),
    DATA.failed.length ? h('p', { class: 'dk-foot', style: { margin: '0 6px 10px' } }, 'Not read this time: ' + DATA.failed.join(', ') + '. The rest is current.') : null,
    h('div', { class: 'dk-grid' },
      h('div', { class: 'dk-col' }, DATA.report ? clientCard(rows) : h('section', { class: 'dk-card' }, h('p', { class: 'dk-foot' }, 'The client numbers did not answer. Tap Updated to try again.')), moneyCard(M.moneyTile(DATA.econ))),
      h('div', { class: 'dk-col' }, flagCard(flags), h('div', { class: 'dk-two' }, dayCard(DATA.day), teamCard(team, sys))))));
}

async function reload(fresh) {
  const my = ++TICKET;
  try {
    const d = await readAll(fresh);
    if (my !== TICKET) return;
    DATA = d; AT = Date.now(); draw();
  } catch (e) {
    if (my !== TICKET || !EL) return;
    if (!DATA) EL.replaceChildren(h('div', { class: 'l7' }, stateBox({ kind: 'error', title: 'The desk did not load', text: errText(e), action: 'Try again', onAction: () => reload(true) })));
    else toast7({ text: 'Could not read again: ' + errText(e) });
  }
}

export default {
  title: 'Desk',
  controls: [],
  render(el, ctx) {
    ctx.setHead && ctx.setHead({ title: 'Desk' });
    const s = session() || {};
    if (s.role !== 'owner' || s.asClient) { el.replaceChildren(h('div', { class: 'l7' }, stateBox({ kind: 'noaccess', title: 'The desk is the owner’s', text: 'It reads both companies for the owner.' }))); return; }
    css();
    if (isSample()) setWriter(sampleWrite);
    EL = el;
    let full = false;
    try { full = new URLSearchParams(location.hash.split('?')[1] || '').get('full') === '1' || localStorage.getItem(FULL_KEY) === '1'; } catch {}
    markFull(full);
    if (DATA) draw(); else el.replaceChildren(h('div', { class: 'l7' }, skeleton7('tiles')));
    reload(false);
    TIMERS.push(setInterval(() => { const c = EL && EL.querySelector('.dk-clock'); if (c) c.textContent = nowWords()[1]; }, 20e3));
    TIMERS.push(setInterval(() => { if (document.visibilityState === 'visible' && Date.now() - AT >= REFRESH - 5e3) reload(true); }, 60e3));
  },
  cleanup() {
    TICKET++; TIMERS.forEach(clearInterval); TIMERS = []; clearTimeout(HIDE); EL = null;
    markFull(false);
  },
};
