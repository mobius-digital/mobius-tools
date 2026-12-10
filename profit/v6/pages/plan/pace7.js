/* Plan > Pace on the v7 design system (DESIGN.md 5i). Drawn by pace.js render() when the new look is on.
   Cole's Dec 1 walk: "purpose unclear". The one question: will this month hit its goal? The one job: set the goal,
   here, where it is read (CLAUDE.md: Plan is the only place a goal is set; every other page reports against it).

   Top to bottom:
     hero      where the month lands (about, or final) against the goal, the plain sentence, the whole month on one line
               (running total, even pace to the goal dashed, the estimate dotted, the goal in ember), and four tiles:
               store sales so far, ad spend so far, Store MER, needed a day. A month in progress is measured against
               the goal pro-rated to the days gone (model.js proRate), never the whole month's.
     goal      the month goal: this month and the next four; two of store sales, ad spend and Store MER typed, the third
               worked out (goalSet); how reachable it is against the last 28 days (goalReach, a yardstick, never an
               input); Save (team only) through PUT /api/plan, with Undo. A month nobody planned says so and offers a
               starting point (the last complete month), never the inherited default as if it were a plan.
     by day    store sales by day across the whole month (days to come drawn empty), what each day left needs.
     past      the months before, open one to see its pace; ad spend by platform this month.
   Numbers: metrics.js paceFrom and the store Metrics (the same as the old look); nothing here works one out beyond
   the goal arithmetic in model.js. */

import { h, ic } from '../../kit/v7-dom.js';
import { APP_NAME } from '../../config.js';
import { card, fig, tile, heroPanel, paceLine, barChart, rankBars, table7, withTable, stateChip, stateBox, seg, btn, field, toast7, rise } from '../../kit/v7.js';
import { paceFrom } from '../../metrics.js';
import { write } from '../../write.js';
import { isSample } from '../../data.js';
import { refresh } from '../../router.js';
import { okN, money, ratio, short, isPhone } from '../store/v7parts.js';
import { monthName, shiftMonth, dayName, goalSet, goalReach, proRate, goalMonths, boxGoal, planBody, GOAL_FIELDS, landingHow, planSuggestions, WHOLE_LINE, totalCheck, wholeProgress } from './model.js';
import { loadGoal } from './reads.js';
import { sampleSaveGoals } from './sample.js';
import { setParams } from './style.js';
import { addPlan7Css, planAsk, suggestCard } from './style7.js';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dow = d => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(d + 'T12:00:00Z').getUTCDay()];
const signedMoney = v => (okN(v) ? (v < 0 ? '−' : '+') + money(Math.abs(v)) : '');
const pctOff = (a, b) => (okN(a) && okN(b) && b > 0 ? Math.round((a / b - 1) * 100) : null);

/* ---------- the month stepper (goes by month; up to 8 back) ---------- */
function stepper(month, today) {
  const cur = today.slice(0, 7), lo = shiftMonth(cur, -8);
  const go = m => { setParams({ m: m === cur ? null : m }); refresh(); };
  return h('span', { class: 'pl7-step', role: 'group', 'aria-label': 'Month' },
    btn('', { icon: 'chevron-left', aria: 'Month before', disabled: month <= lo, onClick: () => go(shiftMonth(month, -1)) }),
    h('b', null, monthName(month) + ' ' + month.slice(0, 4)),
    btn('', { icon: 'chevron-right', aria: 'Month after', disabled: month >= cur, onClick: () => go(shiftMonth(month, 1)) }));
}

/* ---------- the hero: where the month lands, the line, the four tiles ---------- */
function hero(d, P) {
  const name = monthName(d.month), goal = P.plan ? P.plan.sales : null;
  const proj = d.current ? (P.projection ? P.projection.value : null) : P.tiles[0].value;
  const sales = P.tiles[0].value, toDate = d.current ? proRate(goal, P.dayN, P.dim) : goal;
  const gap = okN(proj) && okN(goal) ? proj - goal : null;
  /* no goal: the big number is what the store has sold, never a projection standing in for a goal (audit 12-06) */
  const headline = d.current && okN(goal) && okN(proj);
  const head = h('div', { class: 'l7-card-h' }, h('h2', null, !d.current ? name + ' finished at' : headline ? name + ' is heading for' : name + ' so far'), stepper(d.month, d.today),
    h('span', { class: 'l7-win' }, d.current ? `Day ${P.dayN} of ${P.dim}, today so far included` : 'Final, every day in'));
  const chip = gap != null ? stateChip(gap >= 0 ? 'good' : 'bad', (gap >= 0 ? 'Above the goal by ' : 'Under the goal by ') + money(Math.abs(gap))) : null;
  const big = h('div', { class: 'l7-hero-n' }, fig(headline ? proj : sales, money, { cls: 'l7-hn', label: headline ? 'Projected sales' : 'Store sales' }), chip);
  const ahead = pctOff(sales, toDate);
  const say = P.state === 'no_goal'
    ? [h('b', null, `No goal for ${name} yet.`), ` Store sales are ${money(sales)} so far.` + (okN(proj) && d.current ? ` At this pace the month lands at about ${money(proj)}.` : '') + ' Set the goal below and every page reads it.']
    : d.current
      ? [`Store sales are `, h('b', null, money(sales)), ` after ${P.dayN} ${P.dayN === 1 ? 'day' : 'days'}, ` + (ahead == null ? '' : ahead === 0 ? 'right on the even pace' : `${Math.abs(ahead)}% ${ahead > 0 ? 'ahead of' : 'behind'} the even pace`) + ` to the ${money(goal)} goal.` +
        (okN(proj) ? ` ${P.projection.kind === 'forecast' ? 'If the rest of the budget is spent' : 'At this pace'}, ${name} lands at about ${money(proj)}.` : ' Not enough days in to say where it lands.')]
      : [`${name} ended at `, h('b', null, money(sales)), okN(goal) ? `, ${gap >= 0 ? money(gap) + ' over' : money(-gap) + ' under'} the ${money(goal)} goal.` : '.'];
  /* how the landing number is worked out, in one line (audit 12-06: "$77,553, how?") */
  const how = d.current && okN(proj) ? landingHow(P, d.forecast, money) : null;
  const days = P.running.map(p => p.date);
  const line = paceLine({ days, run: P.running.map(p => p.value), plan: P.planLine ? P.planLine.map(p => p.value) : null, proj: P.projectionLine ? P.projectionLine.map(p => p.value) : null, goal,
    fmt: money, axis: short, from: dayName(days[0]), to: dayName(days[days.length - 1]),
    legend: ['Store sales so far', P.planLine ? 'Even pace to the goal' : '', P.projectionLine ? 'Where it lands, about' : '', okN(goal) ? 'Goal ' + money(goal) : ''],
    tip: i => { const run = P.running[i].value, pl = P.planLine ? P.planLine[i].value : null, pj = P.projectionLine ? P.projectionLine[i].value : null;
      return { t: dow(days[i]) + ', ' + dayName(days[i]), v: okN(run) ? money(run) + ' so far' : okN(pj) ? 'About ' + money(pj) : 'Not yet', s: okN(pl) ? 'Even pace ' + money(pl) : null }; } });
  /* the table view of the hero chart (DESIGN 5d): each day, sales so far, even pace and the landing estimate */
  const lineBox = h('div', { class: 'l7-hero-line' }, withTable(line, { cols: [{ key: 'd', label: 'Day', sort: false }, { key: 'run', label: 'Sales so far', num: true, keep: true, fmt: v => (okN(v) ? money(v) : '') },
      { key: 'pl', label: 'Even pace', num: true, fmt: v => (okN(v) ? money(v) : '') }, { key: 'pj', label: 'Projected', num: true, keep: true, fmt: v => (okN(v) ? money(v) : '') }],
    rows: P.running.map((p, i) => ({ d: dow(p.date) + ', ' + dayName(p.date), run: p.value, pl: P.planLine ? P.planLine[i].value : null, pj: P.projectionLine ? P.projectionLine[i].value : null })) }));
  /* the four tiles: a month in progress against the goal pro-rated to the days gone */
  const T = Object.fromEntries(P.tiles.map(t => [t.key, t]));
  const budgetToDate = d.current ? proRate(P.plan && P.plan.spend, P.dayN, P.dim) : P.plan && P.plan.spend;
  const vs = (v, ref, better, word) => (okN(v) && okN(ref) && ref > 0 ? stateChip((better === 'up' ? v >= ref : v <= ref) ? 'good' : 'bad', (v >= ref ? 'Above ' : 'Under ') + word + ' ' + short(ref)) : null);
  const salesTile = tile({ label: 'Store sales so far', value: T.store_sales.value, fmt: money, cls: 'l7-hstat',
    sub: okN(toDate) ? vs(T.store_sales.value, toDate, 'up', d.current ? 'pace' : 'goal') : h('div', { class: 'l7-wn' }, 'No goal to measure against') });
  const spendTile = tile({ label: 'Ad spend so far', value: T.ad_spend.value, fmt: money, cls: 'l7-hstat',
    sub: okN(budgetToDate) ? h('div', { class: 'l7-wn' }, (d.current ? 'Budget to date ' : 'Budget ') + money(budgetToDate)) : h('div', { class: 'l7-wn' }, 'No budget set') });
  const merGoal = T.store_mer.goal;
  const merTile = tile({ label: 'Store MER', value: T.store_mer.value, fmt: ratio, cls: 'l7-hstat',
    sub: okN(merGoal) && okN(T.store_mer.value) ? (() => { const a = Math.round(T.store_mer.value * 100), b = Math.round(merGoal * 100);   // compared as printed, so 3.62x never reads under a 3.62x goal
      return a === b ? h('div', { class: 'l7-wn' }, 'On the ' + ratio(merGoal) + ' goal') : stateChip(a > b ? 'good' : 'bad', (a > b ? 'Above ' : 'Under ') + ratio(merGoal)); })() : h('div', { class: 'l7-wn' }, 'No MER goal set') });
  const needTile = d.current && P.state !== 'no_goal' && P.left > 0
    ? tile({ label: 'Needed a day', text: P.need === 0 ? 'Goal met' : money(P.need), cls: 'l7-hstat', sub: h('div', { class: 'l7-wn' }, okN(P.runRate) ? '7-day average ' + short(P.runRate) : P.left + ' days left') })
    : tile({ label: d.current ? 'Days left' : 'Days', text: String(d.current ? P.left : P.dim), cls: 'l7-hstat', sub: h('div', { class: 'l7-wn' }, d.current ? 'in ' + monthName(d.month) : 'every day in') });
  const stats = h('div', { class: 'l7-hstats' }, salesTile, spendTile, merTile, needTile);
  return heroPanel({ label: name + ' pace', kids: [head, big, h('p', { class: 'pl7-say' }, ...say), how ? h('p', { class: 'pl7-say pl7-how' }, how) : null, lineBox, stats].filter(Boolean) });
}

/* ---------- the whole-business goal: beside the store goal, progress only from channels the app reads ---------- */
function wholeBox(d, month, total, { line = true } = {}) {
  const box = h('div', { class: 'pl7-whole' });
  const W = month === d.month ? d.whole : null;
  const P = wholeProgress(total, W);
  box.append(h('div', { class: 'pl7-whole-h' }, h('small', null, 'Whole business goal'), h('b', null, okN(total) ? money(total) : 'Not set')));
  if (P) {
    box.append(h('div', { class: 'pl7-whole-bar', role: 'img', 'aria-label': `${P.pct}% of the whole business goal` }, h('i', { style: { width: Math.min(100, P.pct) + '%' } })),
      h('p', { class: 'pl7-whole-n' }, h('b', null, money(W.value)), (d.current && month === d.month ? ' so far, ' : ' in ' + monthName(month) + ', ') + P.pct + '% of the goal' + (P.left > 0 ? ', ' + money(P.left) + ' to go.' : '. Goal met.')));
  } else if (okN(total) && W && W.value == null) box.append(h('p', { class: 'pl7-whole-n' }, 'No progress to show yet.'));
  if (okN(total) && W && W.line) box.append(h('p', { class: 'pl7-note' }, W.line));
  if (line) box.append(h('p', { class: 'pl7-note' }, WHOLE_LINE));
  return box;
}

/* ---------- the goal box: set it where it is read ---------- */
function goalCard(d, client, onSaved) {
  const months = goalMonths(d.today);
  const c = card({ title: 'Set the goal', cls: 'pl7-goal', sub: 'The store sales goal for a month. Every pace on this page is read against it.' });
  const body = h('div');
  let month = months.includes(d.month) ? d.month : months[0];
  const answers = new Map([[d.month, d.planAnswer]]);
  const draw = a => {
    /* a goal nobody set for the month is not a plan (model.js boxGoal = planIsReal): the box shows it unset, as Pace does */
    const G = boxGoal(a);
    const name = monthName(month);
    if (client) {
      body.replaceChildren(...(G.planned
        ? [h('div', { class: 'pl7-ro' }, GOAL_FIELDS.map(f => h('div', null, h('small', null, f.label), h('b', null, G.goal[f.id] == null ? 'Not set' : f.fmt === 'ratio' ? ratio(G.goal[f.id]) : money(G.goal[f.id]))))),
          okN(G.goal.total) ? wholeBox(d, month, G.goal.total) : null].filter(Boolean)
        : [h('p', { class: 'pl7-note' }, `No goal for ${name} yet. Your team sets it with you.`)]));
      return;
    }
    let derive = G.derive;
    const start = G.goal || (G.basis ? { sales: G.basis.sales, spend: null, mer: null } : {});
    const vals = { sales: start.sales ?? '', spend: start.spend ?? '', mer: start.mer ?? '', total: start.total ?? '' };
    /* the whole-business goal: optional, every channel; typed here, saved with the month, never in the store math */
    const totalBox = h('div', { class: 'pl7-totalbox' });
    const totalField = field({ label: 'Whole business goal ($), optional', type: 'number', value: vals.total === '' ? '' : Math.round(+vals.total).toLocaleString('en-US'), step: 1000,
      hint: WHOLE_LINE, validate: v => totalCheck(String(v).replace(/[$,\s]/g, ''), goalSet(vals, derive).sales),
      onInput: v => { vals.total = String(v).replace(/[$,\s]/g, ''); update(); } });
    const tin = totalField.el.querySelector('input');
    if (tin) tin.addEventListener('blur', () => { tin.value = vals.total === '' || !isFinite(+vals.total) ? String(vals.total) : Math.round(+vals.total).toLocaleString('en-US'); });
    /* the line sits under the field already (its hint), so the progress box below does not say it twice */
    totalBox.append(totalField.el, month === d.month && okN(G.goal && G.goal.total) ? wholeBox(d, month, G.goal.total, { line: false }) : null);
    const out = h('div', { class: 'pl7-gf' });
    const reach = h('p', { class: 'pl7-reach', 'aria-live': 'polite' });
    const why = h('p', { class: 'pl7-note', role: 'status' });
    const saveBtn = btn(G.planned ? 'Save ' + name + "'s goal" : 'Set ' + name + "'s goal", { kind: 'yes', onClick: () => save() });
    const fieldsFor = () => {
      const S = goalSet(vals, derive);
      out.replaceChildren(...GOAL_FIELDS.map(f => {
        if (f.id === derive) return h('div', { class: 'pl7-calc' }, h('small', null, f.label + ', worked out'), h('b', null, S[f.id] == null ? 'Type the other two' : f.fmt === 'ratio' ? ratio(S[f.id]) : money(S[f.id])),
          h('button', { type: 'button', onclick: () => {
            /* the worked-out one becomes typed and the next one is worked out; every value freezes first so nothing jumps */
            const order = ['mer', 'spend', 'sales'];
            for (const k of order) if (S[k] != null) vals[k] = String(S[k]);
            derive = order[(order.indexOf(derive) + 1) % 3]; fieldsFor();
            const first = out.querySelector('input'); if (first) first.focus();
          } }, 'Type it instead'));
        const show = v => (v === '' || !isFinite(+v) ? String(v) : f.fmt === 'ratio' ? String(+(+v).toFixed(2)) : Math.round(+v).toLocaleString('en-US'));
        const fl = field({ label: f.fmt === 'ratio' ? f.label : f.label + ' ($)', type: 'number', value: show(vals[f.id]), step: f.fmt === 'ratio' ? 0.1 : 1000,
          hint: f.id === 'sales' && !G.planned && G.basis ? 'Last full month: ' + money(G.basis.sales) : f.fmt === 'ratio' ? 'Store sales over all ad spend' : null,
          validate: v => (v === '' || (isFinite(+v) && +v > 0) ? '' : 'Type a number above 0.'),
          onInput: v => { vals[f.id] = String(v).replace(/[$,x\s]/g, ''); update(); } });
        const inp = fl.el.querySelector('input');
        if (inp) inp.addEventListener('blur', () => { inp.value = show(vals[f.id]); });
        return fl.el;
      }));
      update();
    };
    const update = () => {
      const S = goalSet(vals, derive);
      const calc = out.querySelector('.pl7-calc b');
      const D = GOAL_FIELDS.find(f => f.id === derive);
      if (calc) calc.textContent = S[derive] == null ? 'Type the other two' : D.fmt === 'ratio' ? ratio(S[derive]) : money(S[derive]);
      const R = goalReach(S, G.ctx);
      reach.replaceChildren(...(R ? [stateChip(R.word === 'achievable' ? null : R.tone, R.word === 'achievable' ? 'Within reach' : R.word === 'stretch' ? 'A stretch' : 'Out of reach'), h('span', null, R.text)] : []));
      const tBad = totalCheck(vals.total, S.sales);
      why.textContent = !S.ok ? S.why || '' : tBad || (G.planned ? '' : `Nothing is set for ${name} yet. Saving makes this the goal every page reads.`);
      saveBtn.disabled = !S.ok || !!tBad;
    };
    const save = async () => {
      const S0 = goalSet(vals, derive);
      if (!S0.ok || totalCheck(vals.total, S0.sales)) return;
      const S = { ...S0, total: vals.total === '' ? null : +vals.total };
      const before = G.planned ? { ...G.goal, derive: G.derive } : null;
      saveBtn.disabled = true;
      try {
        await write('plan.save', planBody(d.brand.id, month, S, a && a.plan, G.basis));
        if (isSample()) sampleSaveGoals(d.brand.id, month, { sales: S.sales, spend: S.spend, amer: S.mer, total: S.total, derive: S.derive });
        const undo = before ? async () => {
          try { await write('plan.save', planBody(d.brand.id, month, before, a && a.plan, G.basis)); if (isSample()) sampleSaveGoals(d.brand.id, month, { sales: before.sales, spend: before.spend, amer: before.mer, total: before.total, derive: before.derive });
            reload(true); if (month === d.month) onSaved(before); toast7({ text: name + "'s goal is back to " + money(before.sales) + '.' }); } catch (e) { toast7({ text: 'Undo did not go through: ' + ((e && e.message) || 'no answer') }); }
        } : null;
        toast7({ text: name + "'s goal is " + money(S.sales) + ' on ' + money(S.spend) + ' of ad spend.', undo });
        reload(true);
        if (month === d.month) onSaved(S);
      } catch (e) {
        saveBtn.disabled = false;
        why.textContent = 'Not saved: ' + ((e && e.message) || 'the server did not answer') + '.';
      }
    };
    fieldsFor();
    body.replaceChildren(
      G.planned ? h('p', { class: 'pl7-typed' }, h('span', { class: 'l7-chip-n' }, 'Typed for ' + name), ' Change two numbers and save to move it.')
        : h('p', { class: 'pl7-typed' }, stateChip('bad', 'No goal set for ' + name), G.basis ? ` Starting from last full month's ${money(G.basis.sales)}.` : ''),
      out, totalBox, reach, h('div', { class: 'pl7-act' }, saveBtn, why));
  };
  const reload = async (fresh = false) => {
    body.replaceChildren(stateBox({ kind: 'loading', title: 'Reading ' + monthName(month) }));
    const r = month === d.month && !fresh && answers.get(month) ? { data: answers.get(month) } : await loadGoal(d.brand, month, { fresh });
    if (!r.data) { body.replaceChildren(stateBox({ kind: 'error', title: 'The plan did not answer', text: r.error || '' })); return; }
    answers.set(month, r.data);
    draw(r.data);
  };
  const pick = seg({ items: months.map(m => ({ id: m, label: MON[+m.slice(5, 7) - 1] })), value: month, label: 'Month to plan', onChange: m => { month = m; reload(); } });
  c.append(h('p', { class: 'l7-ans' }, 'Two numbers typed, the third worked out. Every page in ' + APP_NAME + ' reads this goal.'), pick, body);
  if (answers.get(month)) draw(answers.get(month)); else reload();
  return c;
}

/* ---------- store sales by day across the month, what each day left needs ---------- */
function byDayCard(d, P) {
  const by = new Map((d.sales.series || []).map(p => [p.date, p.value]));
  const perDay = P.plan ? P.plan.sales / P.dim : null;
  const sale = date => { const ph = (d.phases || []).find(x => x.start && x.start <= date && (x.end || x.start) >= date); return ph ? ph.name : null; };
  const points = P.running.map(p => {
    const v = p.date <= (d.current ? d.today : p.date) && okN(by.get(p.date)) ? +by.get(p.date) : null;
    const s = sale(p.date);
    return { label: String(+p.date.slice(8, 10)), value: v, next: d.current && p.date > d.today,
      tip: { t: dow(p.date) + ', ' + dayName(p.date) + (p.date === d.today ? ', so far' : ''), v: okN(v) ? money(v) : d.current && p.date > d.today ? 'To come' : 'No sales read', s: [s, okN(perDay) ? 'Plan ' + money(perDay) + ' a day' : null].filter(Boolean).join(' · ') || null } };
  });
  const answer = d.current && P.state !== 'no_goal' && P.left > 0
    ? (P.need === 0 ? `The goal is met. Every day left is extra.` : `Each of the ${P.left} days left needs ${money(P.need)}.` + (okN(P.runRate) ? ` The last 7 days averaged ${money(P.runRate)}.` : ''))
    : (okN(perDay) ? `The goal works out to ${money(perDay)} a day, split evenly.` : null);
  const c = card({ title: 'Store sales by day', win: monthName(d.month) + ' ' + d.month.slice(0, 4), sub: 'Each day of the month so far, against what the goal needs a day.', answer,
    how: { text: 'The goal split evenly is the month’s goal over its days. What each day left needs is the goal minus sales so far, over the days left. The last 7 days average is the run rate.', limits: 'Today is still filling in. A day that has not synced yet reads blank, never $0.' } });
  const legend = [h('span', null, h('i', { class: 'sw' }), 'Store sales'), h('span', null, h('i', { class: 'sb' }), 'Best day')];
  const chart = barChart({ points, axis: short, legend, bestLabel: 'Best day', height: isPhone() ? 200 : 260, labelEvery: isPhone() ? 5 : 3 });
  c.append(withTable(chart, { cols: [{ key: 'd', label: 'Day', sort: false }, { key: 'v', label: 'Store sales', num: true, fmt: v => (okN(v) ? money(v) : ''), keep: true }, { key: 's', label: 'On', sort: false }],
    rows: P.running.filter(p => !d.current || p.date <= d.today).map(p => ({ d: dow(p.date) + ', ' + dayName(p.date), v: okN(by.get(p.date)) ? +by.get(p.date) : null, s: sale(p.date) || '' })),
    total: { d: 'Total', v: P.tiles[0].value, s: '' } }));
  if (!P.runningMatches) c.append(h('p', { class: 'pl7-note' }, 'Some days are not synced yet, so the days add up to less than the total.'));
  return c;
}

/* ---------- past months and ad spend by platform ---------- */
function pastCard(d) {
  const H = d.history;
  const c = card({ title: 'Past months', win: H.rows.length ? 'Last ' + H.rows.length + ' months' : null, sub: 'Store sales, ad spend and MER for each month before this one.', answer: H.rows.length ? 'Open a month to see how it paced.' : null });
  if (!H.rows.length) { c.append(stateBox({ kind: 'empty', title: 'No past months read yet', text: H.stateNote || '' })); return c; }
  const lo = shiftMonth(d.today.slice(0, 7), -8);
  c.append(table7({ cols: [{ key: 'name', label: 'Month', sort: false }, { key: 'sales', label: 'Store sales', num: true, fmt: money, keep: true }, { key: 'spend', label: 'Ad spend', num: true, fmt: money }, { key: 'mer', label: 'Store MER', num: true, fmt: ratio, keep: true }],
    rows: H.rows.map(r => ({ name: monthName(r.month) + ' ' + r.month.slice(0, 4), sales: r.sales, spend: r.spend, mer: r.mer, month: r.month })), density: 'compact',
    onRow: r => { if (r.month >= lo) { setParams({ m: r.month }); refresh(); } } }));
  return c;
}
function platformCard(d) {
  const rows = ((d.spend.breakdown && d.spend.breakdown.rows) || []).filter(r => okN(r.value) && !r.negative && r.value > 0).sort((a, b) => b.value - a.value);
  const tot = rows.reduce((a, r) => a + r.value, 0);
  const c = card({ title: 'Ad spend by platform', win: monthName(d.month) + ' so far', sub: 'Where this month’s ad money went, platform by platform.', answer: rows.length ? `${rows[0].label} took ${Math.round(rows[0].value / tot * 100)}% of ${money(tot)}.` : null });
  if (!rows.length) { c.append(stateBox({ kind: 'empty', title: 'No ad spend this month yet' })); return c; }
  c.append(rankBars({ rows: rows.map(r => ({ label: r.label, value: r.value, valueText: money(r.value), sub: Math.round(r.value / tot * 100) + '% of ad spend' })), label: 'Ad spend by platform' }));
  c.append(h('p', { class: 'pl7-note' }, 'No budget set per platform, so each shows its spend and share.'));
  return c;
}

/** renderPaceV7(el, d, { client }): the page. The hero answers the question; the goal box sits beside the days so a
    goal set here redraws the hero at once (paceFrom again with the new goal, no reload). */
export function renderPaceV7(el, d, { client = false, mode = 'data' } = {}) {
  addPlan7Css();
  const page = h('div', { class: 'l7 pl7' });
  let P = d.pace;
  const heroBox = h('div');
  const drawHero = () => heroBox.replaceChildren(rise(hero(d, P), 0));
  const onSaved = g => {
    P = paceFrom({ sales: d.sales, spend: d.spend, mer: { ...d.mer, goal: okN(g.mer) ? { value: g.mer, name: 'Goal ' + ratio(g.mer) } : d.mer.goal }, last7: d.last7, plan: { sales: g.sales, spend: g.spend },
      forecast: d.forecast, planned: true, day: d.current ? d.today : d.month + '-' + String(d.pace.dim).padStart(2, '0'), month: d.month, current: d.current }, { brand: d.brand, win: d.win });
    d.pace = P; drawHero();
  };
  drawHero();
  page.append(planAsk('Will ' + monthName(d.month) + ' hit its goal?', client ? 'Where the month is heading and what each day needs.' : 'The goal is set here and every page reads it.'), heroBox);
  const grid = h('div', { class: 'pl7-grid' });
  const put = (node, w) => { if (node) { node.classList.add('pl7-w' + w); grid.append(node); } };
  put(byDayCard(d, P), 7);
  put(goalCard(d, client, onSaved), 5);
  put(pastCard(d), 7);
  put(platformCard(d), 5);
  page.append(grid);
  /* Suggestions (the top switch): rule lines, none in Data only, never for a client */
  const sug = client ? [] : planSuggestions('pace', d, { mode, money, ratio });
  if (sug.length) page.append(suggestCard(sug));
  if (d.copiedFrom && !client) page.append(h('p', { class: 'pl7-note' }, `The saved goal for ${monthName(d.month)} matches ${monthName(d.copiedFrom)}'s actual numbers and nobody set it on Plan, so it reads as a copy, not a plan. Type ${monthName(d.month)}'s own goal above.`));
  if (d.forecastError && !client) page.append(h('p', { class: 'pl7-note' }, 'The forecast did not load (' + d.forecastError + '), so the estimate uses the pace so far.'));
  el.append(page);
}
