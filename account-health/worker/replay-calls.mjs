/* Replays a saved morning through the ONE calls engine (src/buyingcalls.js) and prints the calls, beside what the two
 * old lists said that morning. Offline: reads fixtures/calls-<date>/<brand>.json, never Locus, Meta or Slack.
 *   node replay-calls.mjs                       every brand in fixtures/calls-2026-12-11
 *   node replay-calls.mjs dartee_golf           one brand
 *   node replay-calls.mjs --numbers dartee_golf with every ad set's windows
 *   node replay-calls.mjs --dir fixtures/calls-2026-12-11
 * The fixtures say where their numbers came from and how much of the brand's spend they cover. */
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { goalFor, callsFor, reconcileRows, movesFrom } from './src/buyingcalls.js';

const HERE = dirname(fileURLToPath(import.meta.url));
/* the standing answers the check-in seeds until Brand settings saves them (buyingcheckin.js BRAND_HOLDS) */
const HOLDS = {
  brand_lucky_golf: { creator_offs: 'suggest' },
  brand_vetripaws: { no_cuts: 'Cole: VetriPaws spend stays where it is for now. Fix it with better ads and a better offer, not a cut.' },
  brand_grunk_dolfer: { drop_campaigns: ['120251274010350115'] },
  brand_ice_and_gold: { hands_off: 'Fela runs Ice & Gold buying herself. Read only here.' },
};
const usd = n => (n == null ? '-' : '$' + (Math.round(n * 100) / 100).toLocaleString('en-US'));
const w = x => (x && x.spend > 0 ? `${usd(Math.round(x.spend))}/${Math.round((x.sales || 0) * 10) / 10}${x.revenue != null && x.spend > 0 ? `/${(x.revenue / x.spend).toFixed(2)}x` : ''}` : '-');

export function replay(fx) {
  const sets = fx.campaigns.flatMap(c => c.sets || []);
  const t7 = sets.reduce((t, s) => ({ rev: t.rev + ((s.d7 && s.d7.revenue) || 0), sales: t.sales + ((s.d7 && s.d7.sales) || 0) }), { rev: 0, sales: 0 });
  const goal = goalFor(fx.account, { ...(HOLDS[fx.act_id] || {}), ...(fx.rules_doc || {}) }, { aov: t7.sales > 0 ? t7.rev / t7.sales : null });
  const engine = callsFor({ goal, store: { ...fx.store, channels: [] }, today: fx.today, half: 'am', campaigns: fx.campaigns });
  const rec = reconcileRows((fx.before && fx.before.buyer_rows) || [], engine);
  return { goal, engine, moves: movesFrom(engine.calls), rows_left: rec.rows, rows_gone: rec.dropped };
}

export function print(fx, { numbers = false } = {}) {
  const { goal, engine, rows_left, rows_gone } = replay(fx), out = [];
  const say = s => out.push(s);
  say(`\n## ${fx.name} (morning of ${fx.today}, numbers through ${fx.day})`);
  say(`Goal now: ${goal.says}. ${engine.mer.text}`);
  const og = fx.old_goal || {};
  say(`Goal before: check-in judged on ${og.checkin && og.checkin.goal_cpa != null ? `${usd(og.checkin.goal_cpa)} a sale, floor ${og.checkin.floor}x` : 'not read'}; rule rows on ${og.rule_rows ? `${og.rule_rows.metric} ${og.rule_rows.metric === 'roas' ? og.rule_rows.goal_roas + 'x' : usd(og.rule_rows.goal)}` : 'no rule row that day'}.`);
  if (fx.coverage) say(`Coverage: ad sets read hold ${Math.round((fx.coverage.d7.share || 0) * 100)}% of the brand's 7 day Meta spend, ${Math.round((fx.coverage.d14.share || 0) * 100)}% of 14 days.`);
  for (const n of engine.notes) say(`Note: ${n}`);
  say('\nBefore, Buying check-in:');
  const bm = (fx.before && fx.before.checkin_moves) || [];
  if (!bm.length) say('  (no budget moves)');
  for (const m of bm) say(`  ${m.kind.toUpperCase()} ${m.name}${m.kind === 'hold' ? '' : ` ${usd(m.from)} to ${usd(m.to)}`}: ${m.why}`);
  say(`Before, Buyer list${fx.before && fx.before.buyer_rows_cut ? ' (saved read was cut, so the list may be longer)' : ''}:`);
  const br = (fx.before && fx.before.buyer_rows) || [];
  if (!br.length) say('  (no rows)');
  for (const r of br) say(`  ${r.kind === 'ai' ? 'AI ' + (r.ai_type || '') : r.kind} | ${r.action} | ${r.name} | ${r.why}`);
  say('\nAfter, one list:');
  for (const c of engine.calls) {
    say(`  [${c.kind}${c.your_call ? ', your call' : ''}${c.held ? ', held' : ''}] ${c.campaign.name} (${c.campaign.type} ${usd(c.campaign.budget)}): ${c.line}`);
    if (c.why) say(`      why: ${c.why}`);
    if (c.risk) say(`      risk: ${c.risk}`);
    if (c.held) say(`      held: ${c.held}`);
    if (c.wait) say(`      wait: ${c.wait}`);
    for (const x of c.writes) say(`      write: ${x.kind === 'pause' ? `turn off ${x.level} ${x.name}` : `${x.level} ${x.name} ${usd(x.from)} to ${usd(x.to)}${x.big ? ' (over 50%)' : ''}`}${x.note ? ` [${x.note}]` : ''}${x.suggest ? ' (suggestion)' : ''}`);
    say(`      button: ${c.yes ? c.yes_label : c.yes_label || 'none'}`);
  }
  if (rows_gone.length) say(`Buyer list rows that leave (the check-in makes the call): ${rows_gone.map(r => `${r.action} | ${r.name}`).join('; ')}`);
  if (rows_left.length) say(`Buyer list rows that stay: ${rows_left.map(r => `${r.action} | ${r.name}`).join('; ')}`);
  if (numbers) {
    say('\nNumbers (spend/sales/ROAS, Triple Whale last platform click): yesterday | 3 days | 7 days | 14 days | first click 7d');
    for (const c of fx.campaigns) {
      say(`  ${c.name} [${c.budget ? 'CBO ' + usd(c.budget) : 'ABO'}]${c.partial ? ' PARTIAL: ' + c.partial : ''}`);
      for (const s of c.sets) say(`    ${s.name}${s.budget ? ' ' + usd(s.budget) : ''}${s.first_day ? ' since ' + s.first_day : ''}: ${w(s.y)} | ${w(s.d3)} | ${w(s.d7)} | ${w(s.d14)} | ${s.d7 && s.d7.first != null ? s.d7.first : '-'}`);
    }
  }
  return out.join('\n');
}

export function loadFixtures(dir = join(HERE, 'fixtures', 'calls-2026-12-11'), only = []) {
  return readdirSync(dir).filter(f => f.endsWith('.json') && (!only.length || only.some(o => f.includes(o)))).sort((a, b) => (a.startsWith('dartee') ? -1 : b.startsWith('dartee') ? 1 : a.localeCompare(b)))
    .map(f => JSON.parse(readFileSync(join(dir, f), 'utf8')));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2), di = args.indexOf('--dir');
  const dir = di >= 0 ? join(HERE, args[di + 1]) : undefined, numbers = args.includes('--numbers');
  const only = args.filter((a, i) => !a.startsWith('--') && (di < 0 || i !== di + 1));
  for (const fx of loadFixtures(dir, only)) console.log(print(fx, { numbers }));
}
