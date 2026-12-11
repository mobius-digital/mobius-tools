/* Email / SMS > Health (the new look only, 2026-12-10).
   Its question: are our emails reaching people, and is anything hurting that?
   Its job: catch a send or flow that hurts the list (bounces, unsubscribes, spam complaints) before inboxes start to
   hide the brand, and see whether it is getting better. Read only: a problem is fixed in Klaviyo.
     Email and Texts (?ch=sms) when the brand sends texts.
     1. Health score: one number out of 100 and its grade, with the change on the period before; a graded row per
        metric (open, click, bounce, unsubscribe and spam complaint rate) with its line written under it.
     2. Score by week: its own 12 weeks (email only).
   Texts get their two grades (click and unsubscribe rate) and no score: two measures are too few for one.
     3. Campaigns and flows to look at: a Poor open or click rate, or a Fair or Poor bounce, unsubscribe or spam
        complaint rate, that cell shaded.
     4. How it's calculated.
   Reads: more/reads.js healthRead (Klaviyo's counts by day, campaigns, flows for these dates). */

import { h } from '../../kit/v7-dom.js';
import { card, table7, seg, barChart, stateChip } from '../../kit/v7.js';
import { holdFocus, howFold, ask } from '../creative/all/view.js';
import { param, setParam } from '../customers/life/view.js';
import { MENU_LABEL } from './v7.js';
import { isV7 } from '../../look.js';
import { FLOWS_ATTR } from './model.js';
import { healthRead } from './more/reads.js';
import { emFrame, ptPill, gradeChip, note } from './more/view.js';
import { metricsOf, stepOf, coverFrom, scoreOf, ratesFromDays, scoreWeeks, problemRows, campaignRates, flowRates, hasSms, inside, beforeOf, gradeOf,
  HOW, count, pct, plural, spanText, md, GRADE_MIN } from './more/model.js';

let FRAME = null;

export default {
  title: () => MENU_LABEL,
  controls: ['range'],
  attrLine: FLOWS_ATTR,
  render(el, ctx) {
    if (FRAME) FRAME.stop();
    /* the old look has no Health tab: a saved link opens its Overview */
    if (!isV7()) { try { location.replace(String(location.hash).replace('/email/health', '/email/overview')); } catch {} return; }
    FRAME = emFrame(el, ctx, { words: 'Grading opens, clicks, bounces and complaints', failTitle: 'Health did not load', what: 'Health',
      read: fresh => healthRead(ctx, { fresh }), draw: d => draw(ctx, d) });
  },
  cleanup() { if (FRAME) FRAME.stop(); FRAME = null; },
};

const winText = w => (w ? w.dates || spanText(w.from, w.to) : '');

/** The rates for a window: Klaviyo's counts by day, else (counts not read) each send's own results. */
export function healthRates(d, w, ch) {
  const daily = d.daily && !d.daily.error ? d.daily.data : null;
  const fromDays = daily ? ratesFromDays(daily, w, ch) : { rates: null, sent: null };
  if (fromDays.rates) return { ...fromDays, from: 'days' };
  if (daily && fromDays.sent === 0) return { rates: null, sent: 0, from: 'days' };
  /* no counts by day: weigh each campaign's results by who got it (flows have no dates of their own here) */
  const items = inside(d.rows, w).filter(r => r.channel === ch && !r.notRead).map(campaignRates);
  if (!items.length) return { rates: null, sent: null, from: 'sends' };
  const ms = metricsOf(ch), rates = {};
  for (const m of ms) { let t = 0, n = 0; for (const x of items) if (x[m.id] != null && x.recipients) { t += x[m.id] * x.recipients; n += x.recipients; } rates[m.id] = n ? t / n : null; }
  return { rates, sent: items.reduce((t, x) => t + (x.recipients || 0), 0), from: 'sends' };
}

function draw(ctx, d) {
  const win = ctx.win, W = winText(win), before = beforeOf(win), BW = before ? spanText(before.from, before.to) : 'the period before';
  const flows = d.flows && !d.flows.error && d.flows.data ? d.flows.data.flows || [] : [];
  const daily = d.daily && !d.daily.error ? d.daily.data : null;
  const sms = hasSms(d.rows, flows, daily);
  const st = { ch: sms && param('ch') === 'sms' ? 'sms' : 'email' };
  const holder = h('div', { class: 'cx em8' });
  const paint = () => { const back = holdFocus(holder); holder.replaceChildren(...body(d, st, win, W, before, BW, flows, daily, sms, paint)); back(); };
  paint();
  return h('div', { class: 'l7 cx em8' }, ask('Are our emails reaching people, and is anything hurting that?', ['klaviyo']), holder, howFold([...HOW.health, HOW.common[1]]));
}

function body(d, st, win, W, before, BW, flows, daily, sms, paint) {
  const ch = st.ch, word = ch === 'sms' ? 'Text' : 'Email';
  const out = [];
  if (sms) {
    const pick = seg({ label: 'Channel', value: ch, items: [{ id: 'email', label: 'Email' }, { id: 'sms', label: 'Texts' }], onChange: v => { st.ch = v; setParam('ch', v === 'sms' ? 'sms' : null); paint(); } });
    [...pick.querySelectorAll('button')].forEach(b => (b.dataset.fk = 'ch:' + b.dataset.id));
    out.push(h('div', { class: 'cx-tools', style: 'padding:0' }, pick));
  }
  const now = healthRates(d, win, ch);
  /* the period before is compared only where its numbers exist: inside Klaviyo's counts by day, or (read from the
     sends) inside the campaigns Klaviyo gives results for */
  const lo = now.from === 'days' ? (daily && daily.from) || null : coverFrom(d.rows, d.today);
  const was = before && (!lo || before.from >= lo) ? healthRates(d, before, ch) : { rates: null };
  if (was.from && was.from !== now.from) was.rates = null;
  const S = scoreOf(now.rates, ch), P = was.rates ? scoreOf(was.rates, ch) : null;
  const weakest = S.rows.filter(r => r.grade).sort((a, b) => b.grade.pts === a.grade.pts ? 0 : a.grade.pts - b.grade.pts)[0];
  const texts = ch === 'sms';
  const graded = S.rows.filter(r => r.grade);
  const c = card({ title: word + ' health', win: W, answer: S.score == null ? null
    : texts ? 'Texts are graded on ' + graded.length + ' measures: ' + graded.map(r => r.label.toLowerCase() + ' ' + pct(r.value) + ', ' + r.grade.label).join('; ') + '.'
    : word + ' health is ' + S.grade.label + ': ' + S.score + ' out of 100.' + (weakest && weakest.grade.id !== 'excellent' ? ' ' + weakest.label + ' is the weakest: ' + pct(weakest.value) + ', ' + weakest.grade.label + '.' : ' Every metric is Excellent.') });
  out.push(c);
  if (S.score == null) {
    c.append(note(now.sent === 0 ? 'No ' + (ch === 'sms' ? 'text' : 'email') + ' went out in ' + W + '. Pick a longer range at the top.'
      : d.daily && d.daily.error && !/not connected/i.test(d.daily.error) ? 'Klaviyo’s counts by day did not load (' + d.daily.error + '), and no send in these dates has results. Try again in a minute.'
      : 'Klaviyo has no ' + (ch === 'sms' ? 'text' : 'email') + ' counts for ' + W + '.'));
  } else {
    const scoreChip = P && P.score != null ? (S.score === P.score ? stateChip(null, 'Flat') : stateChip(S.score > P.score ? 'good' : 'bad', (S.score > P.score ? 'Up ' : 'Down ') + Math.abs(S.score - P.score))) : null;
    const sentLine = h('p', { class: 'cx-q', style: 'margin:0' }, now.from === 'days' ? count(now.sent) + (texts ? ' texts' : ' emails') + ' received, campaigns and flows.' : 'Read from each campaign’s results.');
    /* texts: two measures are too few for a score out of 100, so they keep their two grades */
    const big = texts ? h('div', { class: 'em8-big' }, h('b', null, String(graded.length), h('small', null, 'measures')), sentLine,
        h('p', { class: 'cx-q', style: 'margin:0' }, 'Text clicks can include link previews some phones open on their own, so a click rate may read high.'))
      : h('div', { class: 'em8-big' }, h('b', null, String(S.score), h('small', null, 'out of 100')), gradeChip(S.grade),
        h('div', { class: 'cx-vs' }, scoreChip, h('span', null, P && P.score != null ? 'vs ' + P.score + ' ' + BW : 'Nothing to compare with ' + BW)), sentLine);
    const rows = h('ul', { class: 'em8-rows', 'aria-label': 'Graded metrics' }, S.rows.map(r => h('li', { class: 'em8-row' },
      h('span', { class: 'em8-row-l' }, r.label), h('span', { class: 'em8-row-v' }, r.value == null ? 'Not read' : pct(r.value)), gradeChip(r.grade),
      r.value == null ? null : ptPill(r.value, was.rates ? was.rates[r.id] : null, { lowBetter: !r.higher, word: BW, step: stepOf(metricsOf(ch).find(m => m.id === r.id)) }),
      h('p', { class: 'em8-row-t' }, r.line))));
    c.append(h('div', { class: 'em8-body' }, h('div', { class: 'em8-score' }, big, rows)));
    if (S.missing.length) c.append(note(S.missing.join(' and ') + (S.missing.length === 1 ? ' is' : ' are') + ' not counted for this brand: Klaviyo did not return ' + (S.missing.length === 1 ? 'that count' : 'those counts') + '.' + (texts ? '' : ' The score is the average of the rest.')));
    if (now.from === 'sends') c.append(note('Klaviyo’s counts by day did not load, so this reads each campaign’s own results' + (ch === 'email' ? ' and leaves flows out' : '') + '. Try again in a minute for the full picture.'));
  }
  if (!texts) out.push(weeksCard(d, daily, ch, word));
  out.push(problemCard('Campaigns to look at', inside(d.rows, win).filter(r => r.channel === ch && !r.notRead).map(campaignRates), ch, W, 'campaign'));
  const fr = flows.map(f => flowRates(f, ch)).filter(Boolean);
  const fc = problemCard('Flows to look at', fr, ch, d.flowsFallback ? 'Klaviyo’s last 90 days' : W, 'flow');
  if (d.flows && d.flows.error) fc.append(note('Flows did not load: ' + d.flows.error + '. Try again in a minute.'));
  else if (d.flowsFallback) fc.append(note(d.flowsFallback + '.'));
  out.push(fc);
  return out;
}

function weeksCard(d, daily, ch, word) {
  const weeks = daily ? scoreWeeks(daily, d.today, ch) : [];
  const have = weeks.filter(w => w.score != null);
  const last = have[have.length - 1];
  const c = card({ title: 'Score by week', win: 'Last 12 weeks', own: true, answer: have.length >= 2 ? 'This week reads ' + last.score + ' (' + last.grade.label + '). The best week was ' + have.reduce((a, b) => (b.score > a.score ? b : a)).score + ', the lowest ' + have.reduce((a, b) => (b.score < a.score ? b : a)).score + '. The dates at the top do not change this chart.' : null });
  if (have.length < 2) { c.append(note(daily ? 'Not enough weeks with ' + (ch === 'sms' ? 'texts' : 'emails') + ' to draw the score over time.' : 'Klaviyo’s counts by day did not load, so the score by week cannot be drawn. Try again in a minute.')); return c; }
  c.append(h('div', { class: 'em8-body' }, barChart({ best: false, axis: v => String(Math.round(v)), height: 200, labelEvery: 2,
    points: weeks.map(w => ({ label: md(w.week), value: w.score, tip: { t: 'Week of ' + md(w.week), v: w.score == null ? 'No ' + word.toLowerCase() + 's' : w.score + ', ' + w.grade.label, s: w.sent ? count(w.sent) + ' received' : null } })) })));
  return c;
}

function problemCard(title, items, ch, W, kind) {
  const ms = metricsOf(ch);
  const rows = problemRows(items, ch);
  const graded = items.filter(x => (x.recipients || 0) >= GRADE_MIN).length;
  const c = card({ title, win: W, answer: !graded ? null : rows.length ? plural(rows.length, kind) + ' of ' + graded + (ch === 'sms' ? ' had a Fair or Poor unsubscribe rate or a Poor click rate.' : ' had a Poor open or click rate, or a Fair or Poor bounce, unsubscribe or spam complaint rate.') : 'No ' + kind + ' had a result to look at.' });
  if (!graded) { c.append(note(items.length ? 'Every ' + kind + ' here went to fewer than ' + count(GRADE_MIN) + ' people, too few to grade.' : 'No ' + kind + ' sent ' + (ch === 'sms' ? 'texts' : 'emails') + ' in ' + W + '.')); return c; }
  if (!rows.length) return c;
  /* only a result that put the row here is shaded; the rest say their grade quietly */
  const cell = (x, m) => { const v = x.cells[m.id]; if (v.value == null) return h('span', { class: 'cx-q' }, 'Not read'); const g = gradeOf(m, v.value);
    return h('span', { class: 'em8-cell g-' + (x.flagged.includes(m.id) ? g.id : 'good'), title: m.label + ' ' + pct(v.value) + ', ' + g.label }, h('span', null, pct(v.value)), h('small', null, g.label)); };
  /* a phone has room for the name and one column: the results that put the row here, each in words */
  const narrow = typeof matchMedia === 'function' && matchMedia('(max-width: 767px)').matches;
  const worst = x => h('span', { class: 'em8-worst' }, ms.filter(m => x.flagged.includes(m.id)).map(m => {
    const v = x.cells[m.id].value, g = gradeOf(m, v);
    return h('span', { class: 'em8-cell g-' + g.id }, h('span', null, m.label + ' ' + pct(v)), h('small', null, g.label)); }));
  c.append(table7({ caption: title + ', ' + W, rows, sortKey: null, cols: [
    { key: 'name', label: kind === 'flow' ? 'Flow' : 'Campaign', fmt: (v, x) => h('span', { class: 'em8-subj' }, h('b', null, v), h('small', null, [x.sub, x.sent ? md(x.sent) : null, count(x.recipients) + ' recipients'].filter(Boolean).join(', '))), title: x => x.name },
    ...(narrow ? [{ key: 'worst', label: 'To look at', num: true, sort: false, keep: true, fmt: (v, x) => worst(x) }]
      : ms.map(m => ({ key: m.id, label: m.label, num: true, sort: false, keep: true, fmt: (v, x) => cell(x, m) }))),
  ] }));
  return c;
}
