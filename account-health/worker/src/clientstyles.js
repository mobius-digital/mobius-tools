/* THE CLIENT DAILY, ROUND 3 TRIALS (2026-12-09 night). Cole saw the round 2 daily in real Slack: the section names were
 * bold text, not headings; the dates sat far under them; Sales, Ad spend and MER were squished two across with MER alone
 * on the next row; plans showed on some numbers and not others; the thread was one long stack. Three ways to draw the
 * same numbers with Slack's newer blocks, posted side by side to Cole's DM by POST /api/brief-test {act, style} until he
 * picks one. THE REAL SEND KEEPS clientpost.js dailyCard UNTIL THEN.
 *
 *   A  layout:  per section a header ("Yesterday · Tue, Dec 8") and ONE layout row of three items (Total sales, Ad spend,
 *               Store MER), each a section with the value bold and its plan or goal in italics under it. Each section
 *               sits in an attachment with its MER bar.
 *   B  table:   one table for the whole day: a row per section (Yesterday, Week to date, December so far), columns Total
 *               sales, Plan, Online store (brands with more channels), Ad spend, Plan, Store MER, Goal, numbers right
 *               aligned and bold. The row names carry a colored dot; the attachment bar is yesterday's.
 *   C  cards:   per section a header with the colored dot, then ONE layout row of three cards: the value as the card's
 *               title, the name as its subtitle, plan and goal in its body. No attachments (cards are top-level blocks).
 *
 * Each builder returns a LIST of messages, best first: the trial, then safer shapes. The test send posts the first and,
 * when Slack refuses it, the next, and reports Slack's own error text, so nobody has to guess what Slack accepts
 * (open questions on 2026-12-09: does `layout` render inside a legacy attachment, does `header`, more than one `table`
 * in one message). The last of every list is a shape Slack already took in round 2.
 *
 * SALES SOP (Cole, same night): a brand that sells through more channels (Amazon, TikTok Shop, Whatnot, whatever it has
 * saved under Daily channels) leads with TOTAL SALES = every channel blended, with one small "Online store $8,219" line
 * under it. The MER stays the approved Store MER (online store sales over all ad spend) and is labeled so. A brand with
 * only an online store says "Sales". The thread gets "Sales by channel" above "Ad spend by channel".
 * PLANS: every number with a plan shows it, in every section: Sales plan, Ad spend plan (the month's spend goal split by
 * the same day weights as sales; a week = the sum of its days), Store MER goal. */
import { STATUS_COLOR } from './house.js';
import { money, longDay, rangeLabel, headerDay, merTone, ATTR_LABEL, PLATFORM_COLOR, GRAY_BAR, changesBlock, noGoalLine } from './clientpost.js';

const has = v => v != null && isFinite(v);
const x = n => (has(n) ? `${n.toFixed(2)}x` : null);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const nextDay = ymd => { const d = new Date(`${ymd}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };
const noDash = s => String(s ?? '').replace(/\s*[—–]\s*/g, ', ').replace(/\s+/g, ' ').trim();
const clip = (s, n) => String(s).slice(0, n);
/* the colored dot for a tone, where a bar cannot go (a header, a table row) */
export const DOT = { good: 'large_green_circle', warn: 'large_yellow_circle', bad: 'red_circle' };
const dotText = t => (DOT[t] ? `:${DOT[t]}: ` : '');
const PLATFORM_SQUARE = { Meta: 'large_blue_square', Google: 'large_green_square', Amazon: 'large_orange_square', TikTok: 'black_large_square' };
export const STYLES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'];
const STYLE_NAME = { a: 'Layout A', b: 'Layout B', c: 'Layout C', d: 'Layout D', e: 'Layout E', f: 'Layout F', g: 'Layout G', h: 'Layout H', i: 'Layout I' };

const mrkdwn = text => ({ type: 'mrkdwn', text });
const section = text => ({ type: 'section', text: mrkdwn(text) });
const context = text => ({ type: 'context', elements: [mrkdwn(text)] });
const header = text => ({ type: 'header', text: { type: 'plain_text', text: clip(text, 150), emoji: true } });
const tag = (style, i = 0) => context(`${STYLE_NAME[style] || style}${i ? ` (fallback ${i}: Slack would not take the shape before it)` : ''}`);
/* rich text table cells */
const rt = (text, { bold = false, emoji = null } = {}) => ({ type: 'rich_text', elements: [{ type: 'rich_text_section', elements: [
  ...(emoji ? [{ type: 'emoji', name: emoji }, { type: 'text', text: ' ' }] : []),
  { type: 'text', text: String(text), ...(bold ? { style: { bold: true } } : {}) }] }] });
const raw = text => ({ type: 'raw_text', text: String(text) || ' ' });

/** The numbers of the day in one shape for every style: the sections (Yesterday, Week to date, Month so far), each with
 *  total sales, online store sales, spend, Store MER, its tone, and the plans; the top line; the changes. `input` = the
 *  same object worker.js clientDailyFor hands dailyCard, plus spend_plan on day, week and month and plan on week. */
export function dailyModel(input = {}) {
  const { brand, date, currency = 'USD', day = {}, week = null, month = {}, extra = [], scope = null, goal_set = true,
    goal_mer = null, break_even = null, changes = [], updates_url = null, today = null } = input;
  const goalOn = goal_set !== false;
  const goal = goal_mer > 0 ? goal_mer : null, be = goal && break_even > 0 && break_even < goal ? break_even : null;
  const chans = (Array.isArray(extra) ? extra : []).filter(c => c && c.label).map(c => ({ ...c, label: noDash(c.label) }));
  const multi = chans.length > 0;
  const ym = month.ym || String(date).slice(0, 7);
  const sec = (key, name, when, o) => {
    const store = has(o.sales) ? o.sales : null;
    const other = chans.reduce((n, c) => n + (has(c[key]?.sales) ? c[key].sales : 0), 0);
    const mer = has(o.mer) ? o.mer : o.spend > 0 && has(store) ? store / o.spend : null;
    const nc = has(o.new_cust) ? o.new_cust : null;
    return { key, name, when, store, new_cust: nc, cac: nc > 0 && o.spend > 0 ? o.spend / nc : null, total: has(store) ? store + other : (multi && other ? other : null), spend: has(o.spend) ? o.spend : null, mer,
      tone: merTone(mer, goal, be), plan: goalOn && o.plan > 0 ? o.plan : null, spend_plan: goalOn && o.spend_plan > 0 ? o.spend_plan : null,
      channels: chans.map(c => ({ label: c.label, sales: has(c[key]?.sales) ? c[key].sales : 0 })) };
  };
  const yName = (!today || today === nextDay(date)) ? 'Yesterday' : DAYS[new Date(`${date}T12:00:00Z`).getUTCDay()];
  const sections = [sec('day', yName, headerDay(date), day)];
  if (week && (has(week.sales) || has(week.spend))) sections.push(sec('week', 'Week to date', rangeLabel(week.from || date, date), week));
  if (has(month.sales) || has(month.spend)) sections.push(sec('month', `${MONTHS[+ym.slice(5, 7) - 1]} so far`, rangeLabel(`${ym}-01`, date), month));
  const where = scope === 'web' ? 'online store' : 'whole store';
  const goalWords = goal ? `goal ${x(goal)}${be ? `, break-even ${x(be)}` : ''}` : '';
  const top = [
    multi ? `Total sales = ${[where, ...chans.map(c => c.label)].join(' + ')}` : '',
    `Store MER = ${where} ÷ all ad spend`,
    goalWords, !goalOn ? noGoalLine(ym) : '',
  ].filter(Boolean).join(' · ');
  return { brand: noDash(brand), date, currency, title: clip(`${noDash(brand)} · ${longDay(date)}`, 150), top, sections, goal, be, multi,
    salesLabel: multi ? 'Total sales' : 'Sales', merLabel: 'Store MER',
    changes: changesBlock(changes, updates_url), tone: sections[0].tone };
}

/* the three numbers of a section, each with its small lines */
function stats(m, s) {
  const $ = n => money(n, m.currency);
  return [
    { label: m.salesLabel, value: has(s.total) ? $(s.total) : '-', small: [s.plan ? `plan ${$(s.plan)}` : '', m.multi && has(s.store) ? `online store ${$(s.store)}` : ''].filter(Boolean) },
    { label: 'Ad spend', value: has(s.spend) ? $(s.spend) : '-', small: s.spend_plan ? [`plan ${$(s.spend_plan)}`] : [] },
    { label: m.merLabel, value: x(s.mer) || '-', small: m.goal ? [`goal ${x(m.goal)}`] : [] },
  ];
}
const bold = v => (v === '-' ? '-' : `*${v}*`);
const statText = st => `${st.label}\n${bold(st.value)}${st.small.map(l => `\n_${l}_`).join('')}`;
/* the round 2 fields, for a layout's fallback (clients that do not draw layouts) */
const fieldsBlock = sts => ({ type: 'section', fields: sts.map(st => mrkdwn(`${st.label}\n${bold(st.value)}${st.small.length ? `   _${st.small.join(' · ')}_` : ''}`)) });
const layoutRow = (label, items, fallback) => ({ type: 'layout', label: clip(label, 150), rows: [{ items }], fallback });
const sectionHead = s => `${s.name} · ${s.when}`;
const fallbackText = m => `${m.title}. ${m.salesLabel} ${money(m.sections[0].total, m.currency)}${x(m.sections[0].mer) ? `, Store MER ${x(m.sections[0].mer)}` : ''}.`;
const topBlocks = (style, m) => [tag(style), header(m.title), context(m.top)];
const withChanges = (m, atts) => [...atts, ...(m.changes ? [m.changes] : [])];

/* A: a header and one row of three per section, inside the section's bar */
function styleA(m) {
  const body = s => { const sts = stats(m, s); return [header(sectionHead(s)), layoutRow(s.name, sts.map(st => ({ block: section(statText(st)) })), [fieldsBlock(sts)])]; };
  const text = fallbackText(m);
  const inBars = { text, blocks: [...topBlocks('a', m), { type: 'divider' }], attachments: withChanges(m, m.sections.map(s => ({ color: STATUS_COLOR[s.tone] || GRAY_BAR, blocks: body(s) }))) };
  /* no bars: the same blocks at the top level, the tone as a dot in each header */
  const flat = { text, blocks: [...topBlocks('a', m), ...m.sections.flatMap(s => { const b = body(s); b[0] = header(dotText(s.tone) + sectionHead(s)); return [{ type: 'divider' }, ...b]; })],
    attachments: withChanges(m, []) };
  return m.goal ? [inBars, flat, roundTwo('a', m)] : [flat, roundTwo('a', m)];
}
/* B: one table */
function styleB(m) {
  const $ = n => money(n, m.currency);
  const head = [' ', m.salesLabel, 'Plan', ...(m.multi ? ['Online store'] : []), 'Ad spend', 'Plan', m.merLabel, 'Goal'];
  const rows = m.sections.map(s => [
    rt(s.name, { bold: true, emoji: DOT[s.tone] || null }),
    rt(has(s.total) ? $(s.total) : '-', { bold: true }), raw(s.plan ? $(s.plan) : '-'),
    ...(m.multi ? [raw(has(s.store) ? $(s.store) : '-')] : []),
    rt(has(s.spend) ? $(s.spend) : '-', { bold: true }), raw(s.spend_plan ? $(s.spend_plan) : '-'),
    rt(x(s.mer) || '-', { bold: true }), raw(m.goal ? x(m.goal) : '-'),
  ]);
  const table = { type: 'table', column_settings: [{ align: 'left' }, ...head.slice(1).map(() => ({ align: 'right' }))], rows: [head.map(raw), ...rows] };
  const dates = context(m.sections.map(s => `${s.name}: ${s.when}`).join(' · '));
  const text = fallbackText(m);
  const inBar = { text, blocks: topBlocks('b', m), attachments: withChanges(m, [{ color: STATUS_COLOR[m.tone] || GRAY_BAR, blocks: [table, dates] }]) };
  const flat = { text, blocks: [...topBlocks('b', m), table, dates], attachments: withChanges(m, []) };
  return m.tone ? [inBar, flat, roundTwo('b', m)] : [flat, roundTwo('b', m)];
}
/* C: a header with the dot and one row of three cards per section */
function styleC(m) {
  const card = st => ({ type: 'card', title: mrkdwn(clip(bold(st.value), 150)), subtitle: { type: 'plain_text', text: clip(st.label, 150) },
    ...(st.small.length ? { body: mrkdwn(clip(st.small.join(' · '), 200)) } : {}) });
  const text = fallbackText(m);
  const blocks = [...topBlocks('c', m), ...m.sections.flatMap(s => { const sts = stats(m, s); return [{ type: 'divider' }, header(dotText(s.tone) + sectionHead(s)), layoutRow(s.name, sts.map(st => ({ block: card(st) })), [fieldsBlock(sts)])]; })];
  return [{ text, blocks, attachments: withChanges(m, []) }, styleA(m).slice(-2)[0], roundTwo('c', m)];
}
/* D (Cole, 2026-12-09 night, "look at this from scratch"): per section a real heading with its dot and dates on ONE
 * line ("🟢 Yesterday · Tue, Dec 8"), then a small table of three columns (Sales, Ad spend, Store MER): the number bold,
 * its plan or goal in italics under it. Three columns fit a phone with no sideways scroll (checked in Slack's Block Kit
 * Builder, mobile). The main message carries only the three numbers: the online store split and the platforms are in the
 * thread. The definitions sit in one small line under the brand's title. Slack's limit is 10,000 characters across all
 * table cells of a message, not one table a message. */
const cellLines = lines => ({ type: 'rich_text', elements: [{ type: 'rich_text_section', elements: lines.filter(l => l && l.text).flatMap((l, i) => [
  ...(i ? [{ type: 'text', text: '\n' }] : []), ...(l.emoji ? [{ type: 'emoji', name: l.emoji }, { type: 'text', text: ' ' }] : []),
  { type: 'text', text: String(l.text), ...(l.style ? { style: l.style } : {}) }]) }] });
function styleD(m) {
  const B = { bold: true }, I = { italic: true };
  const table = s => { const sts = stats(m, s).map(st => ({ ...st, small: st.small.filter(l => !l.startsWith('online store')) }));
    return { type: 'table', column_settings: sts.map(() => ({ align: 'left' })), rows: [sts.map(st => raw(st.label)),
      sts.map(st => cellLines([{ text: st.value, style: B }, ...st.small.map(l => ({ text: l, style: I }))]))] }; };
  const text = fallbackText(m);
  const body = m.sections.flatMap(s => [header(dotText(s.tone) + sectionHead(s)), table(s)]);
  const tables = { text, blocks: [tag('d'), header(m.title), context(m.top), ...body], attachments: withChanges(m, []) };
  return [tables, styleA(m).slice(-2)[0]];
}
/* E (Cole, 2026-12-09 night, after D: "I don't like it being a table... it needs to look elegant... quick, and the
 * details in the thread"): round 2's colored bars kept, each section cut to one or two lines of words, no fields grid,
 * no table. Yesterday leads with its three numbers bold; the week and the month are one line each with the MER bold.
 * Every plan sits in one small gray line under its section. The online store split and the platforms are in the thread. */
/* E round 2 (Cole, same night): real big headings (Slack's markdown block, "# " and "## ", the War Room's look; a header
 * block if Slack will not take markdown inside the bars), no definitions up top, only the goal and break-even, and each
 * plan as "over / under plan" in percent so nobody does the math. */
const md = text => ({ type: 'markdown', text });
export const vsPlan = (v, plan) => { if (!has(v) || !(plan > 0)) return null; const p = Math.round((v / plan - 1) * 100);
  return p === 0 ? 'on plan' : `${p > 0 ? '▲' : '▼'} ${Math.abs(p).toLocaleString('en-US')}% ${p > 0 ? 'over' : 'under'} plan`; };
function styleE(m) {
  const $ = n => (has(n) ? money(n, m.currency) : '-');
  const sales = m.multi ? 'total sales' : 'sales';
  const goalLine = m.goal ? `Goal *${x(m.goal)}* MER${m.be ? `  ·  break-even *${x(m.be)}*` : ''}` : m.top;
  const body = (s, i, h) => {
    const b = v => (i === 0 ? `*${v}*` : v);
    const line = `${b($(s.total))} ${sales}  ·  ${b($(s.spend))} ad spend  ·  *${x(s.mer) || '-'}* MER`;
    const ps = vsPlan(s.total, s.plan), pp = vsPlan(s.spend, s.spend_plan);
    const plan = [i ? s.when : '', ps ? `Sales ${ps} (${$(s.plan)})` : '', pp ? `Spend ${pp} (${$(s.spend_plan)})` : ''].filter(Boolean).join('  ·  ');
    return [h(s.name), section(line), ...(plan ? [context(plan)] : [])];
  };
  const make = (top, h) => ({ text: fallbackText(m), blocks: [tag('e'), top(m.title), context(goalLine)],
    attachments: withChanges(m, m.sections.map((s, i) => ({ color: STATUS_COLOR[s.tone] || GRAY_BAR, blocks: body(s, i, h) }))) });
  return [make(t => md(`# ${t}`), t => md(`## ${t}`)), make(t => md(`# ${t}`), header), make(header, header), roundTwo('e', m)];
}
/* F and G (Cole, 2026-12-09 late: "still too long... they wake up: here's what happened yesterday, here's what we
 * changed; the rest in the thread, or a link"). The main message is YESTERDAY ONLY. Round 2 of F/G (same night): no
 * brand and date heading, no "x% over plan" line; the goal, then the FORECAST beside the ACTUAL in two short columns
 * (Slack fields, which keep their two columns on a phone, so nothing wraps), money in K over $1,000, MER exact, the
 * bar in the MER color. F puts the week, the month and every channel in the thread; G posts no thread and links the
 * full daily page (dailyPageHtml, mobiuslocus.com/daily/<brand>/<date>.<sig>). */
export const kMoney = (n, cur = 'USD') => !has(n) ? '-' : Math.abs(n) < 1000 ? money(n, cur)
  : new Intl.NumberFormat('en-US', { style: 'currency', currency: cur || 'USD', notation: 'compact', maximumFractionDigits: 1 }).format(n);
/** The forecast column (plan sales, plan spend, the goal MER) and the actual column, as one section's fields. No plan
 *  and no goal = the actual alone. `head` puts a bold line above both columns (the thread's period name). */
export function forecastFields(m, s, head = '') {
  const k = n => kMoney(n, m.currency);
  const anyF = s.plan || s.spend_plan || m.goal;
  const f = `*Forecast*\n${s.plan ? k(s.plan) : '-'} sales\n${s.spend_plan ? k(s.spend_plan) : '-'} spend\n${m.goal ? x(m.goal) : '-'} MER`;
  const a = `*Actual*\n*${k(s.total)}* sales\n*${k(s.spend)}* spend\n*${x(s.mer) || '-'}* MER`;
  return { type: 'section', ...(head ? { text: mrkdwn(head) } : {}), fields: [...(anyF ? [mrkdwn(f)] : []), mrkdwn(a)] };
}
const goalWords = m => (m.goal ? `Goal *${x(m.goal)}* MER${m.be ? `  ·  break-even *${x(m.be)}*` : ''}` : m.top);
function styleFG(style, m) {
  const d = m.sections[0];
  const link = style === 'g' && m.daily_url ? [{ type: 'actions', elements: [{ type: 'button', action_id: 'noop_open', text: { type: 'plain_text', text: 'See the full daily' }, url: m.daily_url }] }] : [];
  const more = style === 'f' ? [context('The week, the month and each channel are in the thread.')] : [];
  const main = { text: fallbackText(m), blocks: [tag(style), context(`*${d.name}*, ${d.when}  ·  ${goalWords(m)}`)],
    attachments: withChanges(m, [{ color: STATUS_COLOR[d.tone] || GRAY_BAR, blocks: [forecastFields(m, d), ...link, ...more] }]) };
  return [main, roundTwo(style, m)];
}
/* H and I (Cole, 2026-12-09 night, after F/G round 2): the real numbers FIRST, the forecast to the side, and CAC under
 * MER (all ad spend / new paying customers). No "Actual" or "Yesterday" label: the day's date names the real numbers.
 * H = two columns, the day's numbers then Forecast (a narrow screen puts Forecast under them, still in order).
 * I = one line a number with its up or down against the forecast (MER against the goal), no forecast column.
 * Both: no thread; the button opens the full daily. */
const upDown = (v, f) => { if (!has(v) || !(f > 0)) return ''; const p = Math.round((v / f - 1) * 100);
  return p === 0 ? 'on forecast' : `${p > 0 ? '▲' : '▼'} ${Math.abs(p).toLocaleString('en-US')}%`; };
function styleHI(style, m) {
  const k = n => kMoney(n, m.currency), d = m.sections[0];
  const cac = has(d.cac) ? `*${money(d.cac, m.currency)}* CAC` : '';
  let body;
  if (style === 'h') {
    const real = [`*${d.when}*`, `*${k(d.total)}* sales`, `*${k(d.spend)}* spend`, `*${x(d.mer) || '-'}* MER`, cac].filter(Boolean).join('\n');
    const fc = (d.plan || d.spend_plan || m.goal) ? `Forecast\n${d.plan ? k(d.plan) : '-'} sales\n${d.spend_plan ? k(d.spend_plan) : '-'} spend\n${m.goal ? `${x(m.goal)} MER` : '-'}` : '';
    body = { type: 'section', fields: [mrkdwn(real), ...(fc ? [mrkdwn(fc)] : [])] };
  } else {
    const line = (shown, word, v, f, vs) => { const u = upDown(v, f); return `${shown}${word}${u ? `     ${u} vs ${vs}` : ''}`; };
    body = section([`*${d.when}*`,
      line(`*${k(d.total)}*`, ' sales', d.total, d.plan, 'forecast'),
      line(`*${k(d.spend)}*`, ' spend', d.spend, d.spend_plan, 'forecast'),
      line(`*${x(d.mer) || '-'}*`, ' MER', d.mer, m.goal, 'goal'),
      cac].filter(Boolean).join('\n'));
  }
  const link = m.daily_url ? [{ type: 'actions', elements: [{ type: 'button', action_id: 'noop_open', text: { type: 'plain_text', text: 'See the full daily' }, url: m.daily_url }] }] : [];
  const goal = m.goal ? `Goal *${x(m.goal)}* MER${m.be ? `  ·  break-even *${x(m.be)}*` : ''}` : m.top;
  const main = { text: fallbackText(m), blocks: [tag(style), context(goal)],
    attachments: withChanges(m, [{ color: STATUS_COLOR[d.tone] || GRAY_BAR, blocks: [body, ...link] }]) };
  return [main, roundTwo(style, m)];
}
/* the last resort: round 2's shape (sections with fields inside the bars, which Slack took), with the new numbers */
function roundTwo(style, m) {
  const body = s => [section(`*${s.name}*`), context(s.when), fieldsBlock(stats(m, s))];
  return { text: fallbackText(m), blocks: [...topBlocks(style, m), { type: 'divider' }],
    attachments: withChanges(m, m.sections.map(s => ({ color: STATUS_COLOR[s.tone] || GRAY_BAR, blocks: body(s) }))) };
}

/** The daily in a trial style: the messages to try in order (see the top of this file). */
export function dailyStyle(style, input) {
  const m = { ...dailyModel(input), daily_url: input.daily_url || null };
  const list = (style === 'h' || style === 'i') ? styleHI(style, m) : (style === 'f' || style === 'g') ? styleFG(style, m) : style === 'e' ? styleE(m) : style === 'd' ? styleD(m) : style === 'b' ? styleB(m) : style === 'c' ? styleC(m) : styleA(m);
  return retag(style, list);
}
/* every message leads with its own style's line; a safer shape says it is one, so Cole knows what he is looking at */
function retag(style, list) {
  const quiet = ['f', 'g', 'h', 'i'].includes(style); /* Cole: the two finalists show as the real thing, no layout line */
  return list.map((msg, i) => ({ ...msg, blocks: [...(quiet ? [] : [tag(style, i)]), ...msg.blocks.slice(1)], attachments: msg.attachments && msg.attachments.length ? msg.attachments : undefined }));
}

/* ---- the thread ---- */
/** The thread's numbers: Sales by channel (yesterday; only for a brand with more than the online store) and Ad spend
 *  by channel (clientChannelsFor rows: {name, spend, attr: {rev, orders} | null}). */
export function threadModel({ currency = 'USD', channels = [], date = null, today = null, daily = null } = {}) {
  const chans = (channels || []).filter(c => c && c.spend > 0).sort((a, b) => b.spend - a.spend).map(c => ({ ...c, name: noDash(c.name) }));
  const d0 = daily?.sections?.[0];
  const sales = daily?.multi && d0 ? [{ label: daily.top.includes('whole store') ? 'Whole store' : 'Online store', sales: d0.store }, ...d0.channels] : [];
  const anyAttr = chans.some(c => c.attr);
  const lead = date ? `${(!today || today === nextDay(date)) ? 'Yesterday, ' : ''}${headerDay(date)}` : '';
  return { currency, chans, sales, total: d0?.total ?? null, lead,
    ctx: `${lead ? `${lead} · ` : ''}Spend: each platform · Attributed: ${anyAttr ? ATTR_LABEL : 'not synced yet, spend only'}` };
}
function platStats(t, c) {
  const cents = n => new Intl.NumberFormat('en-US', { style: 'currency', currency: t.currency || 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  const ord = c.attr ? Math.round(c.attr.orders || 0) : null;
  return [
    { label: 'Ad spend', value: money(c.spend, t.currency), small: [] },
    ...(c.attr ? [
      { label: 'Attributed sales', value: money(c.attr.rev || 0, t.currency), small: [] },
      { label: 'Attributed orders', value: ord.toLocaleString('en-US'), small: [] },
      { label: 'Cost per order', value: ord > 0 ? cents(c.spend / ord) : 'no orders', small: [] },
    ] : []),
  ];
}
const rowsOf = (items, n) => { const out = []; for (let i = 0; i < items.length; i += n) out.push({ items: items.slice(i, i + n) }); return out.slice(0, 5); };

/** The thread in a trial style: the messages to try in order. null when nothing spent and there is no sales split. */
export function threadStyle(style, opts = {}) {
  const list = threadList(style, opts);
  return list ? retag(style, list) : null;
}
function threadList(style, opts = {}) {
  const t = threadModel(opts);
  if (!t.chans.length && !t.sales.length) return null;
  const $ = n => money(n, t.currency);
  const text = t.sales.length ? 'Sales and ad spend by channel' : 'Ad spend by channel';
  const salesFields = { type: 'section', fields: t.sales.slice(0, 10).map(c => mrkdwn(`${c.label}\n${bold($(c.sales))}`)) };
  const salesHead = t.sales.length ? [header('Sales by channel'), context(`${t.lead}${t.total != null ? ` · total ${$(t.total)}` : ''}`)] : [];
  const spendHead = t.chans.length ? [header('Ad spend by channel'), context(t.ctx)] : [];
  /* the round 2 shape, last resort */
  const old = { text, blocks: [tag(style), ...salesHead, ...(t.sales.length ? [salesFields] : []), ...spendHead],
    attachments: t.chans.map(c => ({ color: PLATFORM_COLOR[c.name] || GRAY_BAR, blocks: [section(`*${c.name}*`), fieldsBlock(platStats(t, c))] })) };
  if (style === 'b') {
    const salesTable = { type: 'table', column_settings: [{ align: 'left' }, { align: 'right' }], rows: [[raw('Channel'), raw('Sales')], ...t.sales.map(c => [raw(c.label), rt($(c.sales), { bold: true })])] };
    const spendTable = { type: 'table', column_settings: [{ align: 'left' }, { align: 'right' }, { align: 'right' }, { align: 'right' }, { align: 'right' }],
      rows: [['Platform', 'Ad spend', 'Attributed sales', 'Orders', 'Cost per order'].map(raw), ...t.chans.map(c => {
        const s = platStats(t, c), v = i => (s[i] ? s[i].value : '-');
        return [rt(c.name, { bold: true, emoji: PLATFORM_SQUARE[c.name] || null }), rt(v(0), { bold: true }), raw(v(1)), raw(v(2)), raw(v(3))];
      })] };
    const both = { text, blocks: [tag('b'), ...salesHead, ...(t.sales.length ? [salesTable] : []), ...spendHead, ...(t.chans.length ? [spendTable] : [])] };
    /* one table a message, if Slack holds to that: the sales split as fields */
    const one = { text, blocks: [tag('b'), ...salesHead, ...(t.sales.length ? [salesFields] : []), ...spendHead, ...(t.chans.length ? [spendTable] : [])] };
    return [both, one, old];
  }
  if (style === 'g' || style === 'h' || style === 'i') return null;
  if (style === 'f') {
    /* the full breakdown, all in bars so it reads top to bottom: each period in its MER color, the sales split, then
     * each platform in its own color */
    const k = n => kMoney(n, t.currency);
    const secs = (opts.daily?.sections || []), multi = !!opts.daily?.multi;
    const label = t.sales[0]?.label || 'Online store';
    const periods = secs.map(s => ({ color: STATUS_COLOR[s.tone] || GRAY_BAR, blocks: [forecastFields({ ...opts.daily, currency: t.currency }, s, `*${s.name}*`)] }));
    const split = t.sales.length && secs.length ? [{ color: GRAY_BAR, blocks: [section(`*Sales by channel*\n${secs.map(s => `${s.name}:  ${label} ${k(s.store)}  ·  ${s.channels.map(c => `${c.label} ${k(c.sales)}`).join('  ·  ')}`).join('\n')}`)] }] : [];
    const plats = t.chans.map(c => { const st = platStats(t, c);
      const roas = c.attr && c.spend > 0 ? `${((c.attr.rev || 0) / c.spend).toFixed(2)}x` : null;
      const head = st.length > 1 ? `*${c.name}*  ·  ROAS *${roas}*  ·  CPA *${st[3].value}*` : `*${c.name}*`;
      const sub = st.length > 1 ? `${k(c.spend)} spend  ·  ${k(c.attr.rev || 0)} sales  ·  ${st[2].value} orders` : `${k(c.spend)} spend  ·  attribution not synced yet`;
      return { color: PLATFORM_COLOR[c.name] || GRAY_BAR, blocks: [section(`${head}\n${sub}`)] }; });
    const blocks = [tag('f'), context(`The full daily  ·  ${t.lead}${plats.length ? `  ·  platform sales: ${t.chans.some(c => c.attr) ? ATTR_LABEL : 'not synced yet'}` : ''}`)];
    return [{ text, blocks, attachments: [...periods, ...split, ...plats] }, old];
  }
  if (style === 'e') {
    /* Plain labeled lines, no tables. Sales by channel for each period, then each platform in its color bar with spend,
     * sales, ROAS and CPA (spend over the orders Triple Whale credits it). */
    const secs = (opts.daily?.sections || []);
    const label = t.sales[0]?.label || 'Online store';
    const per = x => `*${x.name}:*  ${label} ${$(x.store)}  ·  ${x.channels.map(c => `${c.label} ${$(c.sales)}`).join('  ·  ')}  ·  *Total ${has(x.total) ? $(x.total) : '-'}*`;
    const build = h => {
      const salesBlocks = t.sales.length && secs.length ? [h('Sales by channel'), section(secs.map(per).join('\n'))] : [];
      const blocks = [tag('e'), ...salesBlocks, ...(t.chans.length ? [h('Ad spend by channel'), context(t.ctx)] : [])];
      const attachments = t.chans.map(c => { const st = platStats(t, c);
        const roas = c.attr && c.spend > 0 ? `${((c.attr.rev || 0) / c.spend).toFixed(2)}x` : null;
        const text = st.length > 1 ? `*${c.name}*\nSpend ${st[0].value}  ·  Sales ${st[1].value}  ·  ROAS *${roas}*  ·  CPA *${st[3].value}* (${st[2].value} orders)`
          : `*${c.name}*\nSpend ${st[0].value}  ·  attribution not synced yet`;
        return { color: PLATFORM_COLOR[c.name] || GRAY_BAR, blocks: [section(text)] }; });
      return { text, blocks, ...(attachments.length ? { attachments } : {}) };
    };
    return [build(t2 => md(`## ${t2}`)), build(header), old];
  }
  if (style === 'd') {
    /* four short columns each, so both fit a phone (a 5-column table scrolled sideways in Slack's narrow thread pane) */
    const secs = (opts.daily?.sections || []);
    const salesRows = t.sales.length && secs.length ? [
      [raw('Sales'), ...secs.map(x => raw(x.key === 'day' ? x.name : x.key === 'week' ? 'Week' : x.name.replace(/ so far$/, '').slice(0, 3)))],
      [raw(t.sales[0].label), ...secs.map(x => raw(has(x.store) ? $(x.store) : '-'))],
      ...secs[0].channels.map((c, i) => [raw(c.label), ...secs.map(x => raw($(x.channels[i]?.sales || 0)))]),
      [rt('Total', { bold: true }), ...secs.map(x => rt(has(x.total) ? $(x.total) : '-', { bold: true }))],
    ] : null;
    const salesTable = salesRows ? { type: 'table', column_settings: salesRows[0].map((_, i) => ({ align: i ? 'right' : 'left' })), rows: salesRows } : null;
    const spendTable = t.chans.length ? { type: 'table', column_settings: [{ align: 'left' }, { align: 'right' }, { align: 'right' }, { align: 'right' }],
      rows: [['Ad spend', 'Spend', 'Sales', 'Per order'].map(raw), ...t.chans.map(c => {
        const st = platStats(t, c), v = i => (st[i] ? st[i].value : '-');
        const per = st[3] ? cellLines([{ text: v(3) }, { text: `${v(2)} orders`, style: { italic: true } }]) : raw('-');
        return [rt(c.name, { bold: true, emoji: PLATFORM_SQUARE[c.name] || null }), raw(v(0)), raw(v(1)), per];
      })] } : null;
    const blocks = [tag('d'), ...(salesTable ? [salesTable] : []), ...(spendTable ? [spendTable] : []),
      context(`${t.lead ? `Ad spend: ${t.lead} · ` : ''}Spend from each platform · sales and orders: ${t.chans.some(c => c.attr) ? ATTR_LABEL : 'not synced yet'}`)];
    return [{ text, blocks }, old];
  }
  if (style === 'c') {
    const card = (title, subtitle, body) => ({ type: 'card', title: mrkdwn(clip(title, 150)), subtitle: { type: 'plain_text', text: clip(subtitle, 150) }, ...(body ? { body: mrkdwn(clip(body, 200)) } : {}) });
    const salesCards = t.sales.map(c => ({ block: card(bold($(c.sales)), c.label) }));
    const platCards = t.chans.map(c => { const s = platStats(t, c); return { block: card(`*${c.name}*`, `${s[0].value} ad spend`, s.length > 1 ? `${s[1].value} attributed sales · ${s[2].value} orders · ${s[3].value} per order` : 'attribution not synced yet') }; });
    const blocks = [tag('c'),
      ...(salesCards.length ? [...salesHead, { type: 'layout', label: 'Sales by channel', rows: rowsOf(salesCards, 3), fallback: [salesFields] }] : []),
      ...(platCards.length ? [...spendHead, { type: 'layout', label: 'Ad spend by channel', rows: rowsOf(platCards, 3), fallback: t.chans.map(c => fieldsBlock(platStats(t, c))) }] : [])];
    return [{ text, blocks }, threadList('a', opts)[1], old];
  }
  /* A: a header per platform and two rows of two, in the platform's bar */
  const salesLayout = t.sales.length ? [{ type: 'layout', label: 'Sales by channel', rows: rowsOf(t.sales.map(c => ({ block: section(`${c.label}\n${bold($(c.sales))}`) })), 3), fallback: [salesFields] }] : [];
  const platBody = c => { const s = platStats(t, c); return [header(c.name), { type: 'layout', label: c.name, rows: rowsOf(s.map(st => ({ block: section(statText(st)) })), 2), fallback: [fieldsBlock(s)] }]; };
  const inBars = { text, blocks: [tag('a'), ...salesHead, ...salesLayout, ...spendHead], attachments: t.chans.map(c => ({ color: PLATFORM_COLOR[c.name] || GRAY_BAR, blocks: platBody(c) })) };
  const flat = { text, blocks: [tag('a'), ...salesHead, ...salesLayout, ...spendHead, ...t.chans.flatMap(c => { const b = platBody(c); if (PLATFORM_SQUARE[c.name]) b[0] = header(`:${PLATFORM_SQUARE[c.name]}: ${c.name}`); return b; })] };
  return [inBars, flat, old];
}

/* ---- the full daily as a page (layout G's button) ---- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TONE_WORDS = { good: 'At or above goal', warn: 'Under goal, above break-even', bad: 'Under break-even' };
/* the Locus mark (logo/locus/locus-mark-on-light.svg); the dot follows the text color so it works on dark too */
const LOCUS_MARK = '<svg viewBox="0 0 48 48" width="28" height="28" aria-hidden="true"><defs><linearGradient id="lo" x1="10" y1="6" x2="40" y2="40" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#FFA62B"/><stop offset=".45" stop-color="#FF7A1A"/><stop offset="1" stop-color="#FF5226"/></linearGradient></defs><g transform="translate(1.5 1.5)"><path d="M13 7V26A10 10 0 0 0 23 36H41" fill="none" stroke="url(#lo)" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="31.5" cy="17.5" r="5" fill="currentColor"/></g></svg>';
/** One page in Locus's own look (Onest and Bricolage Grotesque, the warm paper, ember orange, the L mark): each period
 *  as actual beside forecast, the sales split, each platform, the changes. No scripts; light and dark; a phone keeps
 *  every row on one line (three numbers a row, platforms two by two). */
export function dailyPageHtml(input, channels = []) {
  const m = dailyModel(input);
  const t = threadModel({ currency: m.currency, channels, date: input.date, today: input.today, daily: m });
  const k = n => esc(kMoney(n, m.currency));
  const stat = (big, label, small = '') => `<div class="st"><b>${big}</b><span>${label}</span>${small ? `<i>${small}</i>` : ''}</div>`;
  const pill = tone => (tone && TONE_WORDS[tone] ? `<span class="pill ${tone}"><em></em>${TONE_WORDS[tone]}</span>` : '');
  const periods = m.sections.map((s, i) => `<section class="card${i ? '' : ' lead'}"><div class="ch"><h2>${esc(s.name)}</h2>${pill(s.tone)}</div>
    <div class="row3">${stat(k(s.total), m.multi ? 'total sales' : 'sales', s.plan ? `forecast ${k(s.plan)}` : '')}${stat(k(s.spend), 'ad spend', s.spend_plan ? `forecast ${k(s.spend_plan)}` : '')}${stat(esc(x(s.mer) || '-'), 'Store MER', m.goal ? `goal ${esc(x(m.goal))}` : '')}</div></section>`).join('');
  const label = t.sales[0]?.label || 'Online store';
  const split = t.sales.length ? `<h3 class="sub">Sales by channel</h3><section class="card list">${m.sections.map(s => `<div class="li"><div><b>${esc(s.name)}</b><span>${esc(label)} ${k(s.store)}${s.channels.map(c => ` · ${esc(c.label)} ${k(c.sales)}`).join('')}</span></div><strong>${k(s.total)}</strong></div>`).join('')}</section>` : '';
  const plats = t.chans.map(c => { const st = platStats(t, c), roas = c.attr && c.spend > 0 ? `${((c.attr.rev || 0) / c.spend).toFixed(2)}x` : null;
    return `<section class="card"><div class="ch"><h2><em class="sq" style="background:${PLATFORM_COLOR[c.name] || '#A0A0A0'}"></em>${esc(c.name)}</h2></div><div class="row4">${stat(k(c.spend), 'spend')}${st.length > 1
      ? `${stat(k(c.attr.rev || 0), 'sales')}${stat(esc(roas), 'ROAS')}${stat(esc(st[3].value), `CPA · ${esc(st[2].value)} orders`)}` : '<div class="st"><span>attribution not synced yet</span></div>'}</div></section>`; }).join('');
  const changes = (input.changes || []).length ? `<h3 class="sub">What we changed yesterday</h3><section class="card"><ul>${input.changes.map(l => `<li>${esc(String(l).replace(/\*/g, ''))}</li>`).join('')}</ul>${input.updates_url ? `<a class="btn" href="${esc(input.updates_url)}">See every change in Locus</a>` : ''}</section>` : '';
  const goal = m.goal ? `Goal <b>${esc(x(m.goal))}</b> MER${m.be ? ` · break-even <b>${esc(x(m.be))}</b>` : ''}` : esc(m.top);
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<meta name="color-scheme" content="light dark"><title>${esc(m.brand)} · ${esc(longDay(m.date))}</title><link rel="icon" href="https://mobiuslocus.com/logo/locus/locus-app-1024.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500..800&family=Onest:wght@400;500;600;700&display=swap">
<style>
:root{--bg:#FCFBFA;--surface:#FFFFFF;--ink:#1D1915;--ink2:#4A433C;--muted:#665E56;--faint:#756C63;--line:rgba(60,35,15,.08);--line2:rgba(60,35,15,.14);--brand:#FF7A1A;--brand-ink:#C2410C;
--good:#1F7A47;--good-bg:rgba(46,129,80,.10);--warn:#7A5A00;--warn-dot:#D9A400;--warn-bg:#FBF3CC;--bad:#B83A2B;--bad-bg:rgba(188,68,52,.09)}
@media (prefers-color-scheme:dark){:root{--bg:#0E0C0B;--surface:#151311;--ink:#F7F1EB;--ink2:#D9D0C7;--muted:#B3AAA1;--faint:#9C938A;--line:rgba(255,236,218,.07);--line2:rgba(255,236,218,.13);--brand-ink:#FFA45C;
--good:#86C79B;--good-bg:rgba(134,199,155,.12);--warn:#F0CC4A;--warn-dot:#F0CC4A;--warn-bg:#332A08;--bad:#EE9A8C;--bad-bg:rgba(233,145,131,.12)}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.45 'Onest',system-ui,-apple-system,'Segoe UI',sans-serif;-webkit-font-smoothing:antialiased}
main{max-width:680px;margin:0 auto;padding:20px 16px 48px}
.top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:26px}.logo{display:flex;align-items:center;gap:8px;font:700 19px/1 'Bricolage Grotesque',sans-serif;letter-spacing:-.01em;color:var(--ink)}
.brand{font-size:13px;font-weight:600;color:var(--muted);border:1px solid var(--line2);border-radius:999px;padding:5px 11px;white-space:nowrap}
h1{font:700 32px/1.1 'Bricolage Grotesque',sans-serif;letter-spacing:-.02em;margin:0 0 6px}.goal{color:var(--muted);margin:0 0 22px}.goal b{color:var(--ink)}
.card{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:16px 18px;margin:0 0 10px;box-shadow:0 1px 2px rgba(60,35,15,.04)}
.card.lead{border-color:var(--line2);box-shadow:0 2px 10px rgba(60,35,15,.06)}
.ch{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}h2{font:700 17px/1.2 'Bricolage Grotesque',sans-serif;margin:0;display:flex;align-items:center;gap:8px}
.pill{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;border-radius:999px;padding:4px 10px;white-space:nowrap}.pill em{width:7px;height:7px;border-radius:50%;background:currentColor}
.pill.good{color:var(--good);background:var(--good-bg)}.pill.warn{color:var(--warn);background:var(--warn-bg)}.pill.warn em{background:var(--warn-dot)}.pill.bad{color:var(--bad);background:var(--bad-bg)}
.row3,.row4{display:grid;gap:12px}.row3{grid-template-columns:repeat(3,1fr)}.row4{grid-template-columns:repeat(4,1fr)}
.st{display:flex;flex-direction:column;min-width:0}.st b{font:700 26px/1.1 'Bricolage Grotesque',sans-serif;letter-spacing:-.02em;font-variant-numeric:tabular-nums}.lead .st b{font-size:30px}
.st span{font-size:13px;color:var(--muted);margin-top:3px}.st i{font-style:normal;font-size:12px;color:var(--faint);margin-top:2px}
.sq{width:10px;height:10px;border-radius:3px;display:inline-block}
.sub{font:600 12px/1 'Onest',sans-serif;text-transform:uppercase;letter-spacing:.06em;color:var(--faint);margin:24px 2px 10px}
.list{padding:4px 18px}.li{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0;border-top:1px solid var(--line)}.li:first-child{border-top:0}
.li div{display:flex;flex-direction:column;min-width:0}.li span{font-size:13px;color:var(--muted)}.li strong{font:700 18px/1 'Bricolage Grotesque',sans-serif;white-space:nowrap}
ul{margin:0;padding-left:18px}li{margin:5px 0;color:var(--ink2)}
.btn{display:inline-flex;align-items:center;height:36px;margin-top:14px;padding:0 16px;border-radius:10px;background:var(--brand);color:#fff;font-weight:600;font-size:14px;text-decoration:none}
.foot{font-size:12px;color:var(--faint);margin:24px 2px 0}
@media (max-width:520px){h1{font-size:28px}.row4{grid-template-columns:repeat(2,1fr)}.st b{font-size:22px}.lead .st b{font-size:25px}.card{padding:14px 15px}.row3{gap:8px}}
</style></head>
<body><main><div class="top"><div class="logo">${LOCUS_MARK}Locus</div><div class="brand">${esc(m.brand)}</div></div>
<h1>${esc(longDay(m.date))}</h1><p class="goal">${goal}</p>${periods}${split}${plats ? `<h3 class="sub">Ad spend by platform · ${esc(t.lead)}</h3>${plats}` : ''}${changes}
<p class="foot">Store MER = online store sales ÷ all ad spend. Platform sales: ${esc(ATTR_LABEL)}. Forecast = this month's plan for the day.</p></main></body></html>`;
}
