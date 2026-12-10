/* All brands > Pacing: the words (no DOM, no network, no number worked out: metrics.js pacingFrom does the math).
   One plain sentence per brand, the status chip words, the head line and the row link. tests/pacing.mjs. */

import { pct, money as fmtMoney } from '../../fmt.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/* whole dollars in a sentence, at any size ($940, never $940.00) */
export const money = v => fmtMoney(v, { cents: false });
export const monthWord = ym => MONTHS[+String(ym).slice(5, 7) - 1] || '';
/** "Dec 9, 2025" */
export const dayWord = d => MON[+d.slice(5, 7) - 1] + ' ' + (+d.slice(8, 10)) + ', ' + d.slice(0, 4);

/** The chips, in order (Cole's Hiro read: Behind, Within 10%, Ahead, No benchmark), and Not read (only when a brand is). */
export const STATUSES = [
  { id: 'behind', label: 'Behind more than 10%' },
  { id: 'within', label: 'Within 10%' },
  { id: 'ahead', label: 'Ahead' },
  { id: 'none', label: 'No benchmark' },
  { id: 'unread', label: 'Not read', onlyIf: true },
];
export const statusLabel = id => (STATUSES.find(s => s.id === id) || STATUSES[3]).label;
/** ?vs=month | year (default year); ?st=<status> filters the list. */
export const vsFrom = q => (new URLSearchParams(String(q || '')).get('vs') === 'month' ? 'month' : 'year');
export const stFrom = q => { const v = new URLSearchParams(String(q || '')).get('st'); return STATUSES.some(s => s.id === v) ? v : null; };

const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
/** "Dec 8" */
export const shortDay = d => MON[+d.slice(5, 7) - 1] + ' ' + (+d.slice(8, 10));
/** The benchmark in words: "last December" (vs last year) or "last month". */
export const benchName = P => (P.vs === 'month' ? 'last month' : 'last ' + monthWord(P.benchMonth));
/** What the finished days are compared with: "last December through the 8th", "last month through the 8th", or "all of
    February" when this month has run past the end of a shorter one. */
export const benchRef = P => (P.benchAll ? 'all of ' + monthWord(P.benchMonth) : benchName(P) + ' through the ' + ord(+String(P.benchDay).slice(8, 10)));
/** "+28%", "-14%", "0%" */
export const pctText = P => (P.pct == null ? null : pct(P.pct, { signed: true }));
const end = s => (/[.!?]$/.test(s) ? s : s + '.');

/** The plain sentence: "$4,312 through Dec 8, $1,208 ahead of last December through the 8th. On pace for $6,240 at the
    last 7 days' rate; last December $4,410." */
export function paceSentence(P) {
  if (P.soFar == null) return end(P.reason || 'This month is not read yet');
  const head = money(P.soFar) + ' through ' + shortDay(P.through);
  if (P.status === 'none') return head + '. No ' + monthWord(P.benchMonth) + ' ' + P.benchMonth.slice(0, 4) + ' to compare with: ' + end(lower(P.reason || 'not read'));
  const g = P.gap;
  const vs = Math.abs(g) < 0.5 ? 'level with ' + benchRef(P) : money(Math.abs(g)) + (g > 0 ? ' ahead of ' : ' behind ') + benchRef(P);
  const parts = [head + ', ' + vs + '.'];
  const rate = P.projection != null ? 'on pace for ' + money(P.projection) + ' at the last 7 days’ rate' : null;
  if (P.beat && !P.benchAll) parts.push('Already past all of ' + benchName(P) + ' (' + money(P.benchTotal) + ')' + (rate ? '; ' + rate : '') + '.');
  else if (rate) parts.push(cap(rate) + (P.benchTotal != null && !P.benchAll ? '; ' + benchName(P) + ' ' + money(P.benchTotal) : '') + '.');
  else if (P.benchTotal != null && !P.benchAll) parts.push(cap(benchName(P)) + ' ' + money(P.benchTotal) + '.');
  return parts.join(' ');
}
const lower = s => String(s).charAt(0).toLowerCase() + String(s).slice(1);
const cap = s => String(s).charAt(0).toUpperCase() + String(s).slice(1);

/** The head: "December pacing, day 9 of 31, through Dec 8" (the day most brands are on; brands keep their own clock). */
export function headLine(rows, vs) {
  if (!rows.length) return null;
  const tally = new Map();
  for (const r of rows) { const k = r.pace.month + '|' + r.pace.dayN; tally.set(k, (tally.get(k) || 0) + 1); }
  const [ym, n] = [...tally.entries()].sort((a, b) => b[1] - a[1])[0][0].split('|');
  const P = rows.find(r => r.pace.month === ym && String(r.pace.dayN) === n).pace;
  return { title: monthWord(ym) + ' pacing, day ' + n + ' of ' + P.dim + (P.through ? ', through ' + shortDay(P.through) : ''), month: ym, dayN: +n, dim: P.dim, through: P.through,
    against: vs === 'month' ? 'Against last month' : 'Against last year' };
}

/** Bullet bar geometry, each row on its own scale (brands differ 20 times in size): the largest of so far, the
    benchmark month and the projection is the full width. -> shares 0..1 */
export function bulletScale(P) {
  const top = Math.max(P.soFar || 0, P.benchTotal || 0, P.benchToDate || 0, P.projection || 0);
  if (!(top > 0)) return null;
  const s = v => (v == null ? null : Math.max(0, Math.min(1, v / top)));
  return { soFar: s(P.soFar), tick: s(P.benchToDate), total: s(P.benchTotal), top };
}
