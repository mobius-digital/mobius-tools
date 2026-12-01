/* Ember blocks every page shares:
     block({ title, range, source, actions, share, hero, glow, cls, tag }, ...kids)  a section card whose head says what
        it is, when and where the numbers came from (so a screenshot reads alone), with its share menu
     heroNumber({ value, format, label, live })      the one giant number (Home): kit/number.js rule, gradient on all
     deltaChip({ value, prev, good, label })        +12% chip with an arrow; the word, never color alone
     breakdownPicker({ value, options, onChange })   by platform, campaign, ad set, ad, product, channel, day, week...
     comparePicker({ value, win, onChange })         previous period, same day last week, last year, custom
     crossControls({ breakdowns, compare, win, onChange })  both, wired to the address (kit/query.js) so links match
   Pages pass numbers from metrics.js; nothing here works one out. */

import { h, ic, svgNode, nextId, srcIcon } from '../kit.js';
import { select, popover } from './overlay.js';
import { calendar } from './dates.js';
import { shareButton } from './share.js';
import { BREAKDOWNS, COMPARES, crossNow, setQuery, compareFor } from './query.js';
import { fmtValue, pct, datesLabel } from '../fmt.js';
import { sourceLogo } from '../icons.js';
import { bigNumber } from './number.js';
import { session } from '../session.js';
import { APP_NAME } from '../config.js';
import { screenText } from './states.js';

/** block(opts, ...kids): the Ember section card. opts.range is the subtitle (dates, items, sort and model, rule 1);
    opts.source is the plain source ("Spend: each platform · Sales: pixel"), drawn as a chip in the card head, never
    in the subtitle. share defaults to on. */
export function block(o = {}, ...kids) {
  const id = o.id || nextId('blk');
  const Tag = o.tag || 'h2';
  const meta = o.range || '';
  const el = h('section', { class: 'eb' + (o.hero ? ' eb-hero' : '') + (o.glow ? ' eb-glow' : '') + (o.flush ? ' eb-flush' : '') + (o.cls ? ' ' + o.cls : ''), 'aria-labelledby': id + '-t', id });
  const src = o.source ? h('span', { class: 'eb-src', title: 'Source: ' + o.source }, o.source) : null;
  const right = h('div', { class: 'eb-r' }, src, ...(o.actions || []));
  if (o.share !== false) right.append(shareButton({ target: () => el, title: o.title, range: o.range, source: o.source, brand: o.brand }));
  const head = o.title ? h('header', { class: 'eb-h' }, h('div', { class: 'eb-t' }, h(Tag, { class: 'eb-title', id: id + '-t' }, o.title), meta ? h('p', { class: 'eb-meta' }, meta) : null), right) : null;
  if (o.glow) el.append(h('div', { class: 'eb-glowfx', 'aria-hidden': 'true' }));
  el.append(...[head, ...kids].filter(Boolean));
  return el;
}

/** heroNumber({ value, format, cur, label, sub, live, tone }): the big number. One rule (kit/number.js): money
    $1,000 and up without cents, under $1,000 with cents at full size; ratios 2 decimals; the gradient on the whole
    number; no underline in either theme. */
export function heroNumber(o = {}) {
  const f = o.format || 'money';
  const main = o.value == null ? h('div', { class: 'hero-n none' }, 'No data')
    : h('div', { class: 'hero-n' }, bigNumber({ value: o.value, format: f, cur: o.cur, size: 'hero', label: o.label, tone: o.tone }));
  return h('div', { class: 'hero' }, o.label ? h('span', { class: 'hero-l' }, o.live ? h('i', { class: 'pulse', 'aria-hidden': 'true' }) : null, o.label) : null, main, o.sub ? h('div', { class: 'hero-sub' }, o.sub) : null);
}

/** deltaChip({ value, prev, good, label }): the change from prev (or a ready share in value). good: true when up is good,
    false when down is good, null for neutral (spend). */
export function deltaChip({ value, prev, change, good = true, label } = {}) {
  const ch = change != null ? change : value != null && prev ? value / prev - 1 : null;
  if (ch == null || !isFinite(ch)) return null;
  const up = ch >= 0, flat = Math.abs(ch) < 0.005, tone = good == null || flat ? 'flat' : (up === good ? 'up' : 'down');
  /* under half a percent: no arrow ('0%'); otherwise the arrow alone says the direction, no sign beside it */
  if (flat) return h('span', { class: 'dchip flat', 'aria-label': 'No change' + (label ? ' ' + label : '') }, '0%');
  return h('span', { class: 'dchip ' + tone, 'aria-label': (up ? 'Up ' : 'Down ') + pct(Math.abs(ch)) + (label ? ' ' + label : '') }, ic(up ? 'arrow-up' : 'arrow-down'), String(pct(Math.abs(ch))));
}

/** breakdownPicker({ value, options: [ids the page can serve], onChange }): only what the metrics layer supplies. */
export function breakdownPicker({ value = 'none', options, onChange, label = 'Break down by', rowsOnly = false } = {}) {
  /* a picker of rows only (Ads "Rows": campaign, ad set, ad) offers no "No breakdown", and its options carry no group note */
  const list = BREAKDOWNS.filter(b => !options || options.includes(b.id) || (b.id === 'none' && !rowsOnly));
  return select({ value, label, showLabel: true, cls: 'xsel', options: list.map(b => ({ value: b.id, label: b.label, note: rowsOnly || b.group === 'Total' ? null : b.group })), onChange });
}
/** comparePicker({ value, custom, win, onChange }): each option prints the dates it would use. Custom opens a calendar. */
export function comparePicker({ value = 'none', custom = null, win, onChange, label = 'Compare' } = {}) {
  const note = id => { const c = compareFor(win, { cmp: id, custom }); return c ? datesLabel(c.from, c.to) : null; };
  const btn = select({ value, label, showLabel: true, cls: 'xsel', options: COMPARES.map(c => ({ value: c.id, label: c.label, note: c.id === 'custom' ? (custom ? datesLabel(custom.from, custom.to) : 'Pick dates') : note(c.id) })),
    onChange: id => {
      if (id !== 'custom') return onChange && onChange({ cmp: id, custom: null });
      let pop = null;
      const cal = calendar({ from: custom && custom.from, to: custom && custom.to, onChange: r => { if (r && r.from && r.to) { pop && pop.close(true); onChange && onChange({ cmp: 'custom', custom: { from: r.from, to: r.to } }); } } });
      pop = popover(btn, h('div', { class: 'xcal' }, h('p', { class: 'muted' }, 'Pick the first and last day to compare with'), cal), { label: 'Custom compare dates', placement: 'bottom-start', sheetOnPhone: true });
    } });
  return btn;
}
/** crossControls({ breakdowns, compare, win, defaults, onChange }): both pickers, the address holds the state.
    onChange(state, compareWindow) on every change; read the current state any time with crossNow(). */
export function crossControls({ breakdowns, compare = true, win, defaults = {}, onChange } = {}) {
  const st = crossNow(defaults);
  const box = h('div', { class: 'xctl', role: 'group', 'aria-label': 'Breakdown and compare' });
  const fire = patch => { setQuery(patch); const now = crossNow(defaults); draw(now); onChange && onChange(now, compareFor(win, now)); };
  const draw = s => {
    box.replaceChildren(
      breakdowns ? breakdownPicker({ value: s.by, options: breakdowns, onChange: by => fire({ by }) }) : null,
      compare ? comparePicker({ value: s.cmp, custom: s.custom, win, onChange: c => fire(c) }) : null);
  };
  draw(st);
  return box;
}

/** platformLabel({ id, name, note }): the logo, the name and a quiet note, for table first columns and legends. */
export const platformLabel = ({ id, name, note }) => h('span', { class: 'plabel' }, id ? srcIcon(id, { size: 16 }) : null, h('b', null, name), note ? h('small', null, note) : null);

/** missingText(text): a "<thing>: not connected yet" chip in plain words (Cole 11-30, fix 6: he read "Not connected"
    as broken). -> { missing: true, text: 'Not in <app> yet: <thing>.' } for a part no read serves yet, else
    { missing: false, text } (a real state: "The store is not connected", "Placements did not load"). */
export function missingText(text) {
  const t = String(text == null ? '' : text).trim();
  const m = /^(.*?):\s*not connected yet\.?\s*(.*)$/i.exec(t);
  if (m) {
    /* a tail clause (", so CTR here is link CTR") becomes its own sentence */
    let tail = String(m[2] || '').replace(/^[,;]\s*(so\s+)?/i, '').trim();
    if (tail) tail = tail.charAt(0).toUpperCase() + tail.slice(1) + (/[.!?]$/.test(tail) ? '' : '.');
    return { missing: true, text: `Not in ${APP_NAME} yet: ${m[1]}.${tail ? ' ' + tail : ''}` };
  }
  if (/^not connected yet\.?$/i.test(t)) return { missing: true, text: `Not in ${APP_NAME} yet.` };
  return { missing: false, text: t };
}
/** The viewer is a client (or the team viewing as one): team-only workings stay hidden. */
export const clientView = () => { const s = session(); return !!s && (s.role === 'client' || !!s.asClient); };
/** notConnected(text): the quiet state for a data point that has no source yet (Page book rows marked
    "needs a data source"). Never a sample number in its place. A part no read serves yet ("<thing>: not connected
    yet") is TEAM ONLY and says it plainly ("Not in <app> yet: <thing>"); a client never sees it (null). */
export const notConnected = (text = 'Not connected yet') => {
  const m = missingText(screenText(text));
  if (m.missing && clientView()) return null;
  return h('p', { class: 'notconn' + (m.missing ? ' team' : ''), title: m.missing ? 'Only the team sees this. This part is not built yet.' : null }, ic(m.missing ? 'clock' : 'plug'), h('span', null, m.text));
};
