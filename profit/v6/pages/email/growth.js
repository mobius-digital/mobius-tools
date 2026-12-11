/* Email / SMS > List growth (the new look only, 2026-12-11, Hiro leftover 4).
   Its question: where do new subscribers come from, and do our sign-up forms work?
   Its job: see which ways onto the list carry it (forms, checkout, imports, other apps) and which form to fix or copy.
     Email and Texts (?ch=sms) when the brand gains text subscribers.
     1. New subscribers by day: one stacked bar a day, split by how they joined (the four biggest ways, the rest as one).
     2. How they joined: each way, its count and share.
     3. Sign-up forms: each form's views, sign-ups and sign-up rate (Klaviyo keeps 60 days of form numbers a day).
     4. How it's calculated.
   Who left is on Overview (List growth there is joined against left). Read only: a form is changed in Klaviyo.
   Reads: Klaviyo what=list_growth (account-health klaviyo.js listGrowthRead), kept 6 hours. */

import { h } from '../../kit/v7-dom.js';
import { card, table7, seg, stackBars, rankBars, withTable } from '../../kit/v7.js';
import { holdFocus, howFold, ask } from '../creative/all/view.js';
import { param, setParam } from '../customers/life/view.js';
import { MENU_LABEL } from './v7.js';
import { isV7 } from '../../look.js';
import { klaviyoFor, oldest, headSources } from './reads.js';
import { emFrame, note } from './more/view.js';
import { count, pct, plural, spanText, md } from './more/model.js';
import { sourcesIn, chartSeries, formsIn, formStars } from './growth-model.js';

let FRAME = null;
const isPhone = () => { try { return matchMedia('(max-width: 600px)').matches; } catch { return false; } };
const SHADES = ['var(--ember)', 'color-mix(in oklab, var(--ink) 62%, var(--surface))', 'color-mix(in oklab, var(--ink) 42%, var(--surface))',
  'color-mix(in oklab, var(--ink) 26%, var(--surface))', 'color-mix(in oklab, var(--ink) 14%, var(--surface))'];
const REST = 'Everything else';
export const HOW = [
  'New subscribers are Klaviyo’s Subscribed to Email Marketing (or SMS Marketing) events, counted by the day they happened in the brand’s time zone.',
  'How they joined is Klaviyo’s own Method on that event: a Klaviyo form, Shopify checkout, an import, another app through the API, or added by hand. Same-meaning methods are one line; a method we do not know keeps Klaviyo’s name.',
  'Sign-up rate is sign-ups over form views, per form. A form with A/B versions is one row, all versions added up.',
  'Limits. Klaviyo returns 90 days of subscriber events and 60 days of form numbers a day, so dates before that are left out and the card says so. Someone who signed up twice counts twice.',
];

export async function readGrowth(ctx, { fresh = false } = {}) {
  const g = await klaviyoFor(ctx.brand, 'list_growth', { fresh });
  return { camps: g.error ? { error: g.error } : null, g, asOf: oldest([g]), sources: headSources([{ id: 'klaviyo', name: 'Klaviyo', reads: [g] }]) };
}

export default {
  title: () => MENU_LABEL,
  controls: ['range'],
  render(el, ctx) {
    if (FRAME) FRAME.stop();
    /* the old look has no List growth tab: a saved link opens its Overview */
    if (!isV7()) { try { location.replace(String(location.hash).replace('/email/growth', '/email/overview')); } catch {} return; }
    FRAME = emFrame(el, ctx, { words: 'Counting who joined and how', failTitle: 'List growth did not load', what: 'List growth',
      read: fresh => readGrowth(ctx, { fresh }), draw: d => draw(ctx, d) });
  },
  cleanup() { if (FRAME) FRAME.stop(); FRAME = null; },
};

function draw(ctx, d) {
  const data = d.g.data || {};
  const hasSms = !!(data.sources && Array.isArray(data.sources.sms) && data.sources.sms.length);
  const st = { ch: hasSms && param('ch') === 'sms' ? 'sms' : 'email' };
  const holder = h('div', { class: 'cx em8' });
  const paint = () => { const back = holdFocus(holder); holder.replaceChildren(...body(ctx, data, st, hasSms, paint)); back(); };
  paint();
  return h('div', { class: 'l7 cx em8' }, ask('Where do new subscribers come from, and do our sign-up forms work?', ['klaviyo']), holder, howFold(HOW));
}

/* the dates at the top reach before what Klaviyo keeps (its limit), or past the last read (the copy is from earlier) */
const cutNote = (r, what, days) => (!r || !r.cut ? null : r.early ? note('Klaviyo returns ' + days + ' days of ' + what + ', so this card reads ' + spanText(r.from, r.to) + ', not all of the dates at the top.')
  : note('These numbers were last read through ' + spanText(r.to, r.to) + '. Press Refresh at the top for the newest.'));

function body(ctx, data, st, hasSms, paint) {
  const ch = st.ch, out = [];
  if (hasSms) {
    const pick = seg({ label: 'Channel', value: ch, items: [{ id: 'email', label: 'Email' }, { id: 'sms', label: 'Texts' }], onChange: v => { st.ch = v; setParam('ch', v === 'sms' ? 'sms' : null); paint(); } });
    [...pick.querySelectorAll('button')].forEach(b => (b.dataset.fk = 'ch:' + b.dataset.id));
    out.push(h('div', { class: 'cx-tools', style: 'padding:0' }, pick));
  }
  const S = sourcesIn(data, ch, ctx.win);
  out.push(byDayCard(S, ch, data));
  const j = joinedCard(S, ch); if (j) out.push(j);
  if (ch === 'email') out.push(formsCard(data, ctx.win));
  return out;
}

function byDayCard(S, ch, data) {
  const who = ch === 'sms' ? 'text' : 'email';
  const W = S.range ? spanText(S.range.from, S.range.to) : '';
  const lead = S.rows[0];
  const c = card({ title: 'New ' + who + ' subscribers by day', win: W,
    answer: S.total ? plural(S.total, 'person', 'people') + ' joined ' + (ch === 'sms' ? 'texts' : 'email') + '. ' + lead.label + ' brought ' + (S.rows.length === 1 ? 'all of them.' : pct(lead.share) + '.') : null });
  if (!S.read) { c.append(note(data.metrics_missing && data.metrics_missing.includes(ch === 'sms' ? 'sms_gained' : 'gained') ? 'This Klaviyo account has no ' + (ch === 'sms' ? 'SMS' : 'email') + ' subscribe event, so there is nothing to count.' : 'Klaviyo did not return subscriber counts' + (data.results_note ? ': ' + data.results_note : '') + '. Try again in a minute.')); return c; }
  if (!S.range) { c.append(note('Klaviyo’s subscriber counts reach back 90 days (' + spanText(data.from, data.to) + '). Pick dates inside them at the top.')); return c; }
  if (!S.total) { c.append(note('Nobody joined ' + who + ' in ' + W + '.')); return c; }
  const { top, rest } = chartSeries(S.rows);
  const series = top.map((l, i) => ({ id: l, label: l, color: SHADES[i] })).concat(rest.length ? [{ id: REST, label: REST, color: SHADES[4] }] : []);
  const points = S.days.map(dd => {
    const parts = Object.fromEntries(top.map(l => [l, dd.parts[l] || 0]));
    if (rest.length) parts[REST] = rest.reduce((t, l) => t + (dd.parts[l] || 0), 0);
    const all = Object.values(dd.parts).reduce((t, v) => t + v, 0);
    return { label: md(dd.date), parts, tip: { t: md(dd.date), v: plural(all, 'person', 'people') + ' joined', s: top.filter(l => parts[l]).map(l => l + ' ' + count(parts[l])).concat(rest.length && parts[REST] ? [REST + ' ' + count(parts[REST])] : []).join(', ') || null } };
  });
  const table = { cols: [{ key: 'date', label: 'Day', fmt: v => md(v), keep: true }, { key: 'all', label: 'Joined', num: true, fmt: count, keep: true },
    ...series.map(s => ({ key: s.id, label: s.label, num: true, fmt: count }))],
    rows: points.map((p, i) => ({ date: S.days[i].date, all: Object.values(p.parts).reduce((t, v) => t + v, 0), ...p.parts })) };
  c.append(withTable(stackBars({ series, points, axis: v => count(v), height: isPhone() ? 200 : 240, label: 'New ' + who + ' subscribers by day, by how they joined' }), table));
  const cut = cutNote(S.range, 'subscriber counts', 90); if (cut) c.append(cut);
  return c;
}

function joinedCard(S, ch) {
  const W = S.range ? spanText(S.range.from, S.range.to) : '';
  const c = card({ title: 'How they joined', win: W, sub: 'Every way onto the ' + (ch === 'sms' ? 'text' : 'email') + ' list, biggest first.' });
  if (!S.read || !S.range) return null;
  if (!S.total) { c.append(note('Nobody joined in these dates.')); return c; }
  c.append(rankBars({ label: 'Ways people joined', rows: S.rows.map(r => ({ label: r.label, value: r.count, valueText: count(r.count),
    sub: pct(r.share) + ' of new subscribers' + (r.methods.length > 1 || r.methods[0] !== r.label ? '. In Klaviyo: ' + r.methods.filter(Boolean).join(', ') : ''),
    tip: { t: r.label, v: plural(r.count, 'person', 'people'), s: pct(r.share) + ' of everyone who joined' } })) }));
  return c;
}

function formsCard(data, win) {
  const F = formsIn(data, win);
  const W = F.range ? spanText(F.range.from, F.range.to) : '';
  const stars = formStars(F.rows);
  const live = F.rows.filter(r => r.status === 'live').length;
  const answer = F.views ? plural(F.submits, 'sign-up') + ' from ' + plural(F.views, 'form view') + ', ' + pct(F.rate) + '.'
    + (stars.best ? ' ' + stars.best.name + ' turns the most viewers into sign-ups (' + pct(stars.best.rate) + ')' + (stars.worst ? '; ' + stars.worst.name + ' the fewest (' + pct(stars.worst.rate) + ').' : '.') : '') : null;
  const c = card({ title: 'Sign-up forms', win: W, answer, sub: F.rows.length ? plural(F.rows.length, 'form') + ' in Klaviyo, ' + count(live) + ' live.' : null });
  if (data.forms_error) { c.append(note(data.forms_error)); if (!F.rows.length) return c; }
  if (!F.rows.length) { c.append(note('This Klaviyo account has no sign-up forms.')); return c; }
  if (!F.range) { c.append(note('Klaviyo keeps 60 days of form numbers. Pick dates inside them at the top.')); return c; }
  const status = r => (r.status === 'live' ? 'Live' : r.status === 'draft' ? 'Draft' : r.status === 'removed' ? 'Removed' : r.status || '');
  c.append(table7({ caption: 'Sign-up forms, ' + W, rows: F.rows, sortKey: 'submits', sortDir: 'desc', cols: [
    { key: 'name', label: 'Form', keep: true, title: r => r.name, fmt: (v, r) => h('span', { class: 'em8-subj' }, h('b', null, v), h('small', null, [status(r), r.ab_test ? 'A/B test' : null].filter(Boolean).join(', '))) },
    { key: 'views', label: 'Views', num: true, fmt: (v, r) => (r.notRead ? 'Not read' : count(v)) },
    { key: 'submits', label: 'Sign-ups', num: true, keep: true, fmt: (v, r) => (r.notRead ? 'Not read' : count(v)) },
    { key: 'rate', label: 'Sign-up rate', num: true, keep: true, fmt: v => (v == null ? '' : pct(v)) },
  ] }));
  if (F.rows.some(r => r.notRead)) c.append(note('A form marked Not read had no numbers from Klaviyo in these dates, usually because it never showed.'));
  const cut = cutNote(F.range, 'form numbers a day', 60); if (cut) c.append(cut);
  return c;
}

