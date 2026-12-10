/* Creative across every ad platform: the small parts the four new tabs share (v7 kit parts only, DESIGN.md 5 and 5i).
     note(text)                 the blue note: why something is empty or missing, and what to do next
     vsPill(now, before, fmt)   a change pill and "vs $X the period before" (Hiro's habit on every big number)
     howFold(lines)             the "How it’s calculated" fold every page ends on
     waiting(words)             loading: grey shapes plus one line of words
     platformChips(...)         All / Meta / Google / TikTok, each with the platform's real mark and a count
     adName(row)                the platform's mark, the ad's name and where it sits (ad set first on Meta)
     shade(node, level)         a table cell shaded by its rank in its column (neutral ink, darker is better)
     pageFrame(...)             the page's run: one ticket, a skeleton after 300ms, an error with Try again
   No color other than the tokens: the note uses --slate, shading uses --ink, goal state stays green and red. */

import { h, ic, svgNode } from '../../../kit/v7-dom.js';
import { numText } from '../../../kit/number.js';
import { stateChip, skeleton7, stateBox, chip, pageAsk, srcBadge, table7 } from '../../../kit/v7.js';
import { addStyles } from '../../../kit.js';
import { sourceLogo } from '../../../icons.js';
import { changeOf, pillOf, platformOf, rankShade } from './model.js';

const ok = v => v != null && v !== '' && isFinite(+v);
export const money = v => (!ok(v) ? 'No data' : numText(Math.round(+v), 'money').replace(/\.00$/, ''));
export const cents = v => (!ok(v) ? 'No data' : numText(+v, 'money_precise'));
export const ratio = v => (!ok(v) ? 'No data' : numText(+v, 'ratio'));
export const count = v => (!ok(v) ? 'No data' : Math.round(+v).toLocaleString('en-US'));
export const pct = (v, d) => (!ok(v) ? 'No data' : (+v * 100).toFixed(d != null ? d : +v < 0.1 ? 1 : 0) + '%');
export const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
export const isClient = ctx => !!(ctx && ctx.session && (ctx.session.role === 'client' || ctx.session.asClient));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const md = d => (d ? MON[+d.slice(5, 7) - 1] + ' ' + +d.slice(8, 10) : '');
export const winText = w => (!w ? '' : w.forToday ? 'Yesterday' : !w.label || w.label === w.dates ? w.dates || '' : w.label);
const addDays = (ymd, n) => { const d = new Date(ymd + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const span = (a, b) => (a.slice(0, 7) === b.slice(0, 7) ? md(a) + ' to ' + +b.slice(8, 10) : md(a) + ' to ' + md(b));
/** The refresh rule's two weeks as dates: the 7 days ending at the range's last day, and the 7 before them. */
export const watchDates = to => (/^\d{4}-\d{2}-\d{2}$/.test(String(to || '')) ? span(addDays(to, -6), to) + ' vs ' + span(addDays(to, -13), addDays(to, -7)) : 'Last 7 days vs the 7 before');
export const mark = id => svgNode(sourceLogo(platformOf(id).logo || id, 16));

export function note(text, { action, onAction } = {}) {
  if (!text) return null;
  return h('div', { class: 'cx-note', role: 'note' }, ic('info'), h('div', null, h('p', null, text), action ? h('button', { type: 'button', class: 'l7-btn cx-note-a', onclick: onAction }, action) : null));
}

/* spend moving is neither good nor bad: its pill keeps the arrow and the word, with no green or red */
const tone = (p, neutral) => (p && neutral ? { ...p, tone: null } : p);
/** A change pill against the period before, and the line under it. fmt: how the before number prints. */
export function vsPill(now, before, fmt = money, { lowBetter = false, neutral = false, word = 'the period before' } = {}) {
  const p = tone(pillOf(changeOf(now, before), { lowBetter }), neutral);
  if (!p) return ok(before) ? h('div', { class: 'cx-vs' }, h('span', null, 'vs ' + fmt(before) + ' ' + word)) : h('div', { class: 'cx-vs' }, h('span', null, 'Nothing to compare with ' + word));
  return h('div', { class: 'cx-vs' }, stateChip(p.tone, p.words), h('span', null, 'vs ' + fmt(before) + ' ' + word));
}
/** Just the pill, for a table cell. */
export function pillCell(now, before, { lowBetter = false, neutral = false } = {}) {
  /* nothing now and nothing before: no change to show, and not "New" either */
  if (+now === 0 && +before === 0 && now != null && before != null) return '';
  const p = tone(pillOf(changeOf(now, before), { lowBetter }), neutral);
  return p ? stateChip(p.tone, p.words) : h('span', { class: 'cx-q' }, 'New');
}

export function howFold(lines = []) {
  return h('details', { class: 'cx-fold l7-card' }, h('summary', null, 'How it’s calculated'), h('ul', null, lines.filter(Boolean).map(l => h('li', null, l))));
}

/** Grey shapes plus one line of words (DESIGN 5e). */
export function waiting(words, shape = 'tiles') {
  return h('div', { class: 'cx-wait', 'aria-live': 'polite' }, h('p', { class: 'cx-wait-l' }, words), skeleton7(shape), skeleton7('rows', { n: 4 }));
}

export function platformChips(items = [], value, onPick) {
  return h('div', { class: 'cx-chips', role: 'group', 'aria-label': 'Platform' }, items.map(it => {
    const b = chip(it.label, { on: it.id === value, count: it.count, onClick: () => onPick(it.id), aria: it.label + (it.count != null ? ', ' + it.count : '') });
    b.dataset.fk = 'plat:' + it.id;
    if (it.id !== 'all') b.insertBefore(h('span', { class: 'cx-chip-m', 'aria-hidden': 'true' }, mark(it.id)), b.firstChild);
    /* one pick at a time: the chip that is on says so */
    b.setAttribute('aria-pressed', String(it.id === value));
    return b;
  }));
}

/** The ad's name with its platform's mark and a quiet line under it (Meta: the ad set first; Google: the ad group). */
export function adName(r, { sub = true } = {}) {
  const where = r.platform === 'meta' ? (r.set ? 'Ad set: ' + r.set : r.campaign) : r.platform === 'google' ? [r.kind, r.set || r.campaign].filter(Boolean).join(', ') : r.kind;
  return h('span', { class: 'cx-ad' }, r.thumb ? h('img', { src: r.thumb, alt: '', loading: 'lazy' }) : h('span', { class: 'cx-ad-m', 'aria-hidden': 'true' }, mark(r.platform)),
    h('span', { class: 'cx-ad-t' }, h('span', { class: 'cx-ad-n', title: r.name }, r.name), sub && where ? h('small', null, h('span', { class: 'l7-sr' }, platformOf(r.platform).label + ', '), where) : null));
}

/** A cell's text on a shade 0 to 4 (rank in its column). */
export const shade = (text, level) => h('span', { class: 'cx-sh s' + (level || 0) }, text);

/** Ads from any platform as one table, every number cell shaded by its rank in its column (cost per sale: the lowest
    is darkest). A cell the app cannot fill says why on hover, never a zero. winner: a row key that gets the Best tag. */
export function adsTable(rows = [], { caption = 'Ads', onRow, winner = null, sortKey = 'spend', shadeRows = rows } = {}) {
  /* shadeRows: the whole list the shown rows came from (What works shows 25 of them), so a shade means the same rank */
  const s = { spend: rankShade(shadeRows, 'spend'), revenue: rankShade(shadeRows, 'revenue'), roas: rankShade(shadeRows, 'roas'), cpa: rankShade(shadeRows, 'cpa', { lowBetter: true }), ctr: rankShade(shadeRows, 'ctr') };
  const no = r => (r.lead ? h('span', { class: 'cx-q' }, 'Lead ad') : whyCell('Not credited', r.why));
  /* on a phone a row keeps Sales and ROAS (the two numbers that say if it works); spend moves to the row's tap */
  return table7({ caption, rows, onRow, sortKey, cols: [
    { key: 'name', label: 'Ad', fmt: (v, r) => { const n = adName(r); if (winner && r.key === winner) n.querySelector('.cx-ad-n').after(h('span', { class: 'cx-win-tag' }, ic('flame'), 'Leader')); return n; }, title: r => r.name },
    { key: 'spend', label: 'Spend', num: true, fmt: (v, r) => shade(money(v), s.spend.get(r.key)) },
    { key: 'revenue', label: 'Sales', num: true, keep: true, fmt: (v, r) => (v == null ? no(r) : shade(money(v), s.revenue.get(r.key))) },
    { key: 'roas', label: 'ROAS', num: true, keep: true, fmt: (v, r) => (v == null ? (r.revenue == null ? '' : 'No data') : shade(ratio(v), s.roas.get(r.key))) },
    { key: 'cpa', label: 'CPA', num: true, drop: true, fmt: (v, r) => (v == null ? '' : shade(cents(v), s.cpa.get(r.key))) },
    { key: 'ctr', label: 'CTR', num: true, drop: true, fmt: (v, r) => (v == null ? '' : shade(pct(v, 2), s.ctr.get(r.key))) },
  ] });
}

/** Keep the keyboard where it was across a redraw of box: the element with the same data-fk (a chip, a group row), else
    the same label. -> a function to call after the redraw. */
export function holdFocus(box) {
  const a = typeof document !== 'undefined' ? document.activeElement : null;
  if (!box || !a || !box.contains(a)) return () => {};
  const fk = a.dataset && a.dataset.fk, label = a.getAttribute('aria-label') || a.textContent;
  /* after the microtasks the redraw queued (a row marks itself once it is in its table) */
  return () => queueMicrotask(() => {
    const n = (fk && [...box.querySelectorAll('[data-fk]')].find(x => x.dataset.fk === fk))
      || [...box.querySelectorAll('button, [tabindex]')].find(x => (x.getAttribute('aria-label') || x.textContent) === label);
    if (n) n.focus({ preventScroll: true });
  });
}

/** A cell that cannot be filled: its words, and a tap (or Enter) shows why under them; never only a hover title. */
export function whyCell(text, why) {
  if (!why) return h('span', { class: 'cx-q' }, text);
  const more = h('small', { class: 'cx-why', hidden: '' }, why);
  const b = h('button', { type: 'button', class: 'cx-whyb', 'aria-expanded': 'false', title: why }, text, h('span', { 'aria-hidden': 'true', class: 'cx-whyq' }, '?'));
  b.addEventListener('click', e => { e.stopPropagation(); const open = more.hidden; more.hidden = !open; b.setAttribute('aria-expanded', String(open)); });
  b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); });
  return h('span', { class: 'cx-whyc' }, b, more);
}

/** The page's opening line: the question, with the sources it reads. */
export const ask = (q, srcs = []) => pageAsk({ q, src: srcs.map(srcBadge).filter(Boolean) });

/** One run of a page: a ticket per run, the skeleton with words after 300ms, an error with Try again.
    read(fresh) -> promise of data; draw(data) -> node. -> { run, stop } */
export function pageFrame(el, { words, read, draw, failTitle }) {
  let ticket = 0, alive = true;
  const run = fresh => {
    const my = ++ticket;
    const live = () => alive && my === ticket;
    const t = setTimeout(() => { if (live()) el.replaceChildren(h('div', { class: 'l7 cx' }, waiting(words))); }, 300);
    return Promise.resolve().then(() => read(fresh)).then(d => { clearTimeout(t); if (live()) el.replaceChildren(draw(d, live)); },
      e => { clearTimeout(t); if (live()) el.replaceChildren(h('div', { class: 'l7 cx' }, stateBox({ kind: 'error', title: failTitle, text: (e && e.message) || 'Check the connection and try again.', action: 'Try again', onAction: () => run(true) }))); });
  };
  return { run, stop: () => { alive = false; ticket++; } };
}

export const CX_CSS = `
.cx { display: grid; gap: var(--gap); }
.cx-note { display: flex; gap: 12px; align-items: flex-start; margin: 0; padding: 14px 16px; border-radius: var(--r3, 12px); border: 1px solid color-mix(in oklab, var(--slate) 50%, transparent); background: color-mix(in oklab, var(--slate) 16%, var(--surface)); color: var(--ink); font-size: var(--t2); line-height: 1.5; }
.cx-note > svg { flex: none; width: 18px; height: 18px; margin-top: 2px; color: var(--slate); }
.cx-note p { margin: 0; max-width: 72ch; text-wrap: pretty; }
.cx-note-a { margin-top: 10px; }
.l7-card > .cx-note { margin: 0 12px 12px; }
.cx-vs { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; font-size: var(--t1); color: var(--muted); margin-top: 6px; }
.cx-vs .l7-state { padding: 3px 9px 3px 6px; font-size: var(--t1); }
.cx-q { font-size: var(--t1); color: var(--muted); }
.cx-whyc { display: inline-grid; justify-items: end; gap: 4px; max-width: 220px; }
.cx-whyb { display: inline-flex; align-items: center; gap: 6px; min-height: 32px; padding: 2px 4px; border: 1px solid transparent; background: none; color: var(--muted); font: inherit; font-size: var(--t1); cursor: pointer; border-radius: 6px; }
.cx-whyb:hover { color: var(--ink); }
.cx-whyb:focus-visible { outline: 2px solid var(--ember-500); outline-offset: 2px; }
.cx-whyq { display: inline-grid; place-items: center; width: 16px; height: 16px; border-radius: 50%; border: 1px solid currentColor; font-size: 11px; line-height: 1; }
.cx-why { display: block; font-size: var(--t1); color: var(--ink-2); text-align: right; white-space: normal; line-height: 1.4; }
.cx-tsub { margin-top: 6px; }
.cx-fold { font-size: var(--t2); color: var(--ink-2); padding: 4px 24px; }
.cx-fold summary { cursor: pointer; min-height: 48px; display: flex; align-items: center; gap: 10px; font-weight: 600; color: var(--ink); list-style: none; }
.cx-fold summary::-webkit-details-marker { display: none; }
.cx-fold summary::before { content: ''; width: 7px; height: 7px; border-right: 2px solid var(--muted); border-bottom: 2px solid var(--muted); transform: rotate(-45deg); transition: transform .18s var(--ease-out); }
.cx-fold[open] summary::before { transform: rotate(45deg); }
.cx-fold summary:focus-visible { outline: 2px solid var(--ember-500); outline-offset: 2px; border-radius: 6px; }
.cx-fold ul { margin: 0 0 16px; padding-left: 18px; display: grid; gap: 6px; max-width: 80ch; line-height: 1.5; }
.cx-wait { display: grid; gap: 16px; }
.cx-wait-l { margin: 0; font-size: var(--t2); color: var(--muted); }
.cx-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.cx-chip-m { display: inline-grid; place-items: center; width: 16px; height: 16px; }
.cx-chip-m svg { width: 16px; height: 16px; }
.cx-ad { display: flex; align-items: center; gap: 12px; min-width: 0; }
.cx-ad img, .cx-ad-m { flex: none; width: 40px; height: 40px; border-radius: 8px; object-fit: cover; background: var(--bg-sunk); border: 1px solid var(--line); }
.cx-ad-m { display: grid; place-items: center; }
.cx-ad-m svg { width: 18px; height: 18px; }
.cx-ad-t { display: grid; min-width: 0; }
.cx-ad-n { font-weight: 600; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cx-ad-t small { font-size: var(--t1); color: var(--muted); font-weight: 400; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
/* the kit makes every span in a row head a block (ellipsis); the ad cell keeps its picture beside its name */
.l7-tbl tbody th span.cx-ad { display: flex; white-space: normal; }
.l7-tbl tbody th span.cx-ad-t { display: grid; }
.l7-tbl tbody th span.cx-ad-m { display: grid; }
.l7-tbl tbody th span.cx-win-tag { display: inline-flex; }
.cx-sh { display: inline-block; min-width: 64px; padding: 4px 8px; border-radius: 6px; text-align: right; font-variant-numeric: tabular-nums; }
.cx-sh.s1 { background: color-mix(in oklab, var(--ink) 3%, transparent); }
.cx-sh.s2 { background: color-mix(in oklab, var(--ink) 6%, transparent); }
.cx-sh.s3 { background: color-mix(in oklab, var(--ink) 10%, transparent); color: var(--ink); }
.cx-sh.s4 { background: color-mix(in oklab, var(--ink) 15%, transparent); color: var(--ink); font-weight: 600; }
.cx-key { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 12px 8px; font-size: var(--t1); color: var(--muted); }
.cx-key i { display: inline-block; width: 18px; height: 12px; border-radius: 3px; }
.cx-key i.s1 { background: color-mix(in oklab, var(--ink) 3%, transparent); } .cx-key i.s4 { background: color-mix(in oklab, var(--ink) 15%, transparent); }
.cx-list { list-style: none; margin: 0; padding: 0 12px 12px; display: grid; gap: 4px; }
.cx-li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 12px; align-items: center; padding: 10px 8px; border-radius: 10px; border: 1px solid transparent; }
.cx-li.go { cursor: pointer; }
.cx-li.go:hover { background: var(--row-hover); }
.cx-li:focus-visible { outline: 2px solid var(--ember-500); outline-offset: 2px; }
.cx-li-n { text-align: right; font-variant-numeric: tabular-nums; font-weight: 600; color: var(--ink); white-space: nowrap; }
.cx-li-n small { display: block; font-weight: 400; color: var(--muted); font-size: var(--t1); }
.cx-li p { grid-column: 1 / -1; margin: 0; font-size: var(--t1); color: var(--ink-2); line-height: 1.45; }
.cx-tools { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding: 0 12px 12px; }
.cx-tools .l7-dd { width: auto; min-width: 180px; }
.cx-sub { margin: 0; padding: 0 12px 12px; font-size: var(--t1); color: var(--muted); }
.cx-win { margin: 0 12px; font-size: var(--t1); color: var(--muted); }
.cx-test { display: grid; gap: 12px; }
.cx-test + .cx-test { border-top: 1px solid var(--line); padding-top: 16px; }
.cx-test-h { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 0 12px; }
.cx-test-h h3 { margin: 0; font-size: var(--t3, 16px); }
.cx-test-v { margin: 0; padding: 0 12px; font-size: var(--t2); color: var(--ink); }
.cx-win-tag { display: inline-flex; align-items: center; gap: 4px; margin-left: 8px; font-size: var(--t1); font-weight: 600; color: var(--ink); }
.cx-win-tag svg { width: 14px; height: 14px; }
@media (max-width: 767px) {
  .cx-fold { padding: 4px 16px; }
  .cx-sh { min-width: 0; }
}
`;
export const cxStyles = () => addStyles('cx-css', CX_CSS);
