/* Tests (Hiro game plan step 8, 2026-12-10): the one verdict engine every test card uses, Email / SMS and Creative.
   No DOM. tests/tests-card.mjs checks it.

   callVersions(versions, metric, rules): the call on one test by one measure.
     A rate (open rate, click rate, order rate, CTR): the leader must beat the next one by a gap a two-proportion test
     says is very unlikely to be chance (z 1.645, about 90%).
     Money per something (sales per recipient, ROAS, cost per sale): money is too lumpy to test like a rate, so its
     gate rate must pass that test (order rate, sales per click), or every version must reach a minimum count of orders.
     -> { state: 'winner' | 'leading' | 'early', winner, leader, lead, why, more }
        more: { n, word } about how many more orders (or clicks, opens) per version would settle a lead, when it can say.
        runner: the version the leader is compared with (the call compares the top two).
     Money per also needs a lead of 10% or more (MIN_LEAD), so a near tie with plenty of orders is not a winner.
   waitOf(...): the ad call wait window (2x the goal cost per sale spent by the two ads the call compares AND 3 days),
     else why it is early.
   statusOf(...): Running / Ready to read / Read, from the named record, the read day and the call. */

export const Z90 = 1.645;
/* money per (sales per recipient, ROAS, cost per sale) only wins with at least this lead, whichever way it passed */
export const MIN_LEAD = 0.10;
/* a measure's name in a sentence: lower case, but ROAS and CTR stay as they are */
export const lowWords = s => String(s).split(' ').map(w => (/^[A-Z]{2,}$/.test(w) ? w : w.toLowerCase())).join(' ');
const fin = v => v != null && v !== '' && !isNaN(+v);
const count = v => Math.round(+v).toLocaleString('en-US');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const md = d => (d ? MON[+String(d).slice(5, 7) - 1] + ' ' + +String(d).slice(8, 10) : '');
export const daysFrom = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
export const addDay = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

/** The two-proportion z score for rate a on na people against rate b on nb (0 when it cannot be worked out). */
export function zOf(a, na, b, nb) {
  if (!(na > 0 && nb > 0) || !fin(a) || !fin(b)) return 0;
  const p = (a * na + b * nb) / (na + nb), se = Math.sqrt(p * (1 - p) * (1 / na + 1 / nb));
  return se > 0 ? (a - b) / se : 0;
}

/** About how many more of the counted thing (orders, clicks) each version needs before a gap this size passes the
    test, at today's rates. -> a whole number, or null when the gap is 0 or a rate is missing. */
export function moreNeeded(a, na, b, nb, z = Z90) {
  if (!fin(a) || !fin(b) || !(na > 0) || !(nb > 0) || a === b) return null;
  const p = (a * na + b * nb) / (na + nb);
  if (!(p > 0 && p < 1)) return null;
  const n = (2 * z * z * p * (1 - p)) / ((a - b) * (a - b));
  const extra = n - Math.min(na, nb);
  return extra > 0 ? Math.max(1, Math.round(extra * p)) : null;
}

/** The call on one test by one measure.
    metric: { id, label, lower (smaller is better), base (who a rate is over), minBase, unitWord (what a rate counts),
              gate: { id, base, label } (money per: the rate that must pass), count (the count key), minLead }
    rules:  { src ('Klaviyo'), unit ('version'), base, minBase, baseWord, minCount, countWord, z, only } */
export function callVersions(vs = [], m = {}, o = {}) {
  const unit = o.unit || 'version', z = o.z || Z90, label = lowWords(m.label || m.id);
  const val = v => +v[m.id];
  if (vs.length < 2) return { state: 'early', winner: null, leader: null, lead: 0, why: 'Only one ' + unit + ' has results, so there is nothing to compare yet.' };
  if (vs.some(v => !fin(v[m.id]))) return { state: 'early', winner: null, leader: null, lead: 0, why: (o.src || 'The source') + ' has no ' + label + ' for every ' + unit + '.' };
  const base = m.base || o.base, minBase = m.minBase != null ? m.minBase : o.minBase;
  if (base && minBase) {
    const small = vs.reduce((s, v) => Math.min(s, +v[base] || 0), Infinity);
    if (small < minBase) return { state: 'early', winner: null, leader: null, lead: 0, why: 'Each ' + unit + ' needs ' + count(minBase) + ' ' + (m.baseWord || o.baseWord || base) + '. The smallest had ' + count(small) + '.' };
  }
  const [a, b] = vs.slice().sort((x, y) => (m.lower ? val(x) - val(y) : val(y) - val(x)));
  const countKey = m.count || o.count;
  if (m.minLead && countKey && (+a[countKey] || 0) < m.minLead) {
    const has = +a[countKey] || 0;
    return { state: 'early', winner: null, leader: null, lead: 0, why: a.name + ' is best on ' + label + ' but has ' + count(has) + ' ' + (has === 1 ? o.countOne || 'sale' : o.countWord || 'sales') + '. A lead needs ' + m.minLead + '.' };
  }
  /* lower is better (cost per sale): the lead is how much cheaper the best is than the next (1 - a / b) */
  const lead = m.lower ? (!isFinite(val(b)) ? (isFinite(val(a)) ? Infinity : 0) : val(b) > 0 ? 1 - val(a) / val(b) : 0) : val(b) > 0 ? val(a) / val(b) - 1 : val(a) > 0 ? Infinity : 0;
  const ahead = isFinite(lead) ? Math.round(lead * 100) + '% ' + (m.lower ? 'cheaper' : 'ahead') : o.only || 'the only one with any';
  let sure, more = null, small = false;
  if (m.gate) {
    const g = m.gate;
    const zz = zOf(+a[g.id], +a[g.base], +b[g.id], +b[g.base]);
    const big = lead >= MIN_LEAD;
    sure = big && ((+a[g.id] >= +b[g.id] && zz >= z) || (o.minCount > 0 && vs.every(v => (+v[countKey] || 0) >= o.minCount)));
    /* how many more only makes sense when the leader's gate rate is also ahead: else more of the same never settles it */
    const n = +a[g.id] >= +b[g.id] ? moreNeeded(+a[g.id], +a[g.base], +b[g.id], +b[g.base], z) : null;
    if (n) more = { n, word: n === 1 ? o.countOne || 'order' : o.countWord || 'orders' };
    if (!sure && lead > 0 && !big && vs.every(v => (+v[countKey] || 0) >= (o.minCount || Infinity))) small = true;
  } else {
    sure = zOf(val(a), +a[base], val(b), +b[base]) >= z;
    const n = moreNeeded(val(a), +a[base], val(b), +b[base], z);
    if (n) more = { n, word: n === 1 ? m.unitOne || 'result' : m.unitWord || 'results' };
  }
  if (!(lead > 0)) return { state: 'leading', winner: null, leader: null, runner: null, lead: 0, why: 'The top two are level on ' + label + '.' };
  if (!sure && small) return { state: 'leading', winner: null, leader: a.key, runner: b.key, lead, more: null, why: a.name + ' leads on ' + label + ', ' + ahead + '. Every ' + unit + ' has enough ' + (o.countWord || 'orders') + ', but a winner needs a lead of ' + Math.round(MIN_LEAD * 100) + '% or more.' };
  if (!sure) {
    const tail = m.gate ? ': it needs a clear gap in ' + m.gate.label + ', or ' + o.minCount + ' ' + (o.countWord || 'orders') + ' on every ' + unit + '.' : '.';
    const need = more ? ' About ' + count(more.n) + ' more ' + more.word + ' per ' + unit + ' would settle it.' : '';
    return { state: 'leading', winner: null, leader: a.key, runner: b.key, lead, more, why: a.name + ' leads on ' + label + ', ' + ahead + ', but the gap could still be chance' + tail + need };
  }
  return { state: 'winner', winner: a.key, leader: a.key, runner: b.key, lead, why: a.name + ' won on ' + label + ', ' + ahead + '.' };
}

/** The ad call wait window for a test: the two ads the call compares (the leader and the next) have each spent 2x the
    goal cost per sale, and the test has run 3 days. Not every ad: in a campaign budget set Meta starves some ads on purpose.
    ads: [{ spend, age, firstSpend }] (the ads to judge; age: days the ad has run; firstSpend: its first day, when known);
    goalCpa: the goal cost per sale (or null: then the wait is by days only); started: the day the team says the test
    began (optional); from: the first day of the dates read, used when no ad has an age or a first day; today.
    -> null (past the window) or why, in words. days, when known, is the oldest ad's run or the days since started,
    whichever is longer. */
export const WAIT = { spendX: 2, days: 3 };
export function waitDays({ ads = [], started = null, from = null, today = null } = {}) {
  const runs = [];
  for (const a of ads) {
    if (fin(a.age)) runs.push(+a.age);
    else if (a.firstSpend && today) runs.push(daysFrom(String(a.firstSpend).slice(0, 10), today));
  }
  if (started && today) runs.push(daysFrom(started, today));
  if (!runs.length && from && today) runs.push(daysFrom(from, today) + 1);
  return runs.length ? Math.max(0, runs.reduce((s, x) => Math.max(s, x), -Infinity)) : null;
}
const dayWord = n => n + ' ' + (n === 1 ? 'day' : 'days');
export function waitOf({ ads = [], goalCpa = null, started = null, from = null, today = null, spendWords = '' } = {}) {
  const money = v => '$' + count(v);
  const days = waitDays({ ads, started, from, today });
  const short = days != null && days < WAIT.days;
  let low = null;
  if (fin(goalCpa) && +goalCpa > 0 && ads.length) {
    const lo = ads.reduce((s, a) => Math.min(s, +a.spend || 0), Infinity);
    if (lo < WAIT.spendX * +goalCpa) low = lo;
  }
  if (low == null && !short) return null;
  const who = ads.length > 1 ? 'The two ads the call compares each need ' : 'The ad needs ';
  const need = who + money(WAIT.spendX * +goalCpa) + ' spent' + spendWords + ' (' + WAIT.spendX + 'x the ' + money(goalCpa) + ' goal cost per sale) and ' + WAIT.days + ' days.';
  if (low != null && short) return need + ' The lower has ' + money(low) + ', after ' + dayWord(days) + '.';
  if (low != null) return need + ' The lower has ' + money(low) + '.';
  return 'A test needs ' + WAIT.days + ' days before it is read. This one has run ' + dayWord(days) + '.';
}

export const STATUS = { running: 'Running', ready: 'Ready to read', over: 'Over', read: 'Read' };
/** Where a test stands. named: the app record (or null); today: YYYY-MM-DD; call: callVersions' answer; early: why it
    is too early (or null); done: the test is over on its own (an email test that has sent).
    Over (quiet) is a test that ended on its own with nobody asking for a read: an unnamed email test that sent, or one
    too small to call. Ready to read (the ember chip) asks for an action, so it never sits beside Too early to call.
    -> { id: 'running' | 'ready' | 'over' | 'read', words, line } */
export function statusOf({ named = null, today = null, call = null, early = null, done = false } = {}) {
  const s = (id, line) => ({ id, words: STATUS[id], line });
  if (named && named.read_at) return s('read', 'Read ' + md(String(named.read_at).slice(0, 10)) + '.');
  if (done && early) return s('over', 'The test is over, but it was too small to call.');
  if (named && named.read_on) {
    if (!today || today < named.read_on) return s('running', 'Read on ' + md(named.read_on) + '.');
    if (early) return s('running', 'The read day was ' + md(named.read_on) + ', but it is still too early.');
    return s('ready', named.read_on === today ? 'Read day is today.' : 'The read day was ' + md(named.read_on) + '.');
  }
  if (done) return named ? s('ready', 'The test is over.') : s('over', 'The test is over.');
  if (early) return s('running', 'Too early to read.');
  if (today && call && call.state === 'winner') return s('ready', 'It has a winner.');
  return s('running', 'No read day set.');
}

/** Counts per status for the chips. */
export function statusCounts(list = []) {
  const out = { all: list.length, running: 0, ready: 0, over: 0, read: 0 };
  for (const x of list) if (x && x.status && out[x.status.id] != null) out[x.status.id]++;
  return out;
}
