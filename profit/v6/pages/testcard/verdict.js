/* Tests (Hiro game plan step 8, 2026-12-10): the one verdict engine every test card uses, Email / SMS and Creative.
   No DOM. tests/tests-card.mjs checks it.

   callVersions(versions, metric, rules): the call on one test by one measure.
     A rate (open rate, click rate, order rate, CTR): the leader must beat the next one by a gap a two-proportion test
     says is very unlikely to be chance (z 1.645, about 90%).
     Money per something (sales per recipient, ROAS, cost per sale): money is too lumpy to test like a rate, so its
     gate rate must pass that test (order rate, sales per click), or every version must reach a minimum count of orders.
     -> { state: 'winner' | 'leading' | 'early', winner, leader, lead, why, more }
        more: { n, word } about how many more orders (or clicks, opens) per version would settle a lead, when it can say.
   waitOf(...): the ad call wait window (2x the goal cost per sale spent on every ad AND 3 days), else why it is early.
   statusOf(...): Running / Ready to read / Read, from the named record, the read day and the call. */

export const Z90 = 1.645;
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
  let sure, more = null;
  if (m.gate) {
    const g = m.gate;
    const zz = zOf(+a[g.id], +a[g.base], +b[g.id], +b[g.base]);
    sure = (+a[g.id] >= +b[g.id] && zz >= z) || (o.minCount > 0 && vs.every(v => (+v[countKey] || 0) >= o.minCount));
    const n = moreNeeded(+a[g.id], +a[g.base], +b[g.id], +b[g.base], z);
    if (n) more = { n, word: o.countWord || 'orders' };
  } else {
    sure = zOf(val(a), +a[base], val(b), +b[base]) >= z;
    const n = moreNeeded(val(a), +a[base], val(b), +b[base], z);
    if (n) more = { n, word: m.unitWord || 'results' };
  }
  if (!(lead > 0)) return { state: 'leading', winner: null, leader: null, lead: 0, why: 'The top two are level on ' + label + '.' };
  if (!sure) {
    const tail = m.gate ? ': it needs a clear gap in ' + m.gate.label + ', or ' + o.minCount + ' ' + (o.countWord || 'orders') + ' on every ' + unit + '.' : '.';
    const need = more ? ' About ' + count(more.n) + ' more ' + more.word + ' per ' + unit + ' would settle it.' : '';
    return { state: 'leading', winner: null, leader: a.key, lead, more, why: a.name + ' leads on ' + label + ', ' + ahead + ', but the gap could still be chance' + tail + need };
  }
  return { state: 'winner', winner: a.key, leader: a.key, lead, why: a.name + ' won on ' + label + ', ' + ahead + '.' };
}

/** The ad call wait window for a test: every ad has spent 2x the goal cost per sale, and the test has run 3 days.
    ads: [{ spend, age }] (age: days the ad has run, when known); goalCpa: the brand's goal cost per sale (or null);
    started: the day the test began (a named test), else the oldest ad's age is used. -> null (past the window) or why. */
export const WAIT = { spendX: 2, days: 3 };
export function waitOf({ ads = [], goalCpa = null, started = null, today = null } = {}) {
  const parts = [];
  if (fin(goalCpa) && +goalCpa > 0 && ads.length) {
    const need = WAIT.spendX * +goalCpa;
    const low = ads.reduce((s, a) => Math.min(s, +a.spend || 0), Infinity);
    if (low < need) parts.push({ spend: true, need, low });
  }
  let days = null;
  if (started && today) days = daysFrom(started, today);
  else { const ages = ads.map(a => a.age).filter(fin).map(Number); if (ages.length) days = ages.reduce((s, x) => Math.max(s, x), 0); }
  if (days != null && days < WAIT.days) parts.push({ days });
  if (!parts.length) return null;
  const sp = parts.find(p => p.spend), dy = parts.find(p => p.days != null);
  const money = v => '$' + count(v);
  const need = 'Each ad needs ' + money(WAIT.spendX * +goalCpa) + ' spent (' + WAIT.spendX + 'x the ' + money(goalCpa) + ' goal cost per sale) and ' + WAIT.days + ' days.';
  if (sp && dy) return need + ' The lowest has ' + money(sp.low) + ', after ' + dy.days + ' ' + (dy.days === 1 ? 'day' : 'days') + '.';
  if (sp) return need + ' The lowest has ' + money(sp.low) + '.';
  return 'A test needs ' + WAIT.days + ' days before it is read. This one has run ' + dy.days + ' ' + (dy.days === 1 ? 'day' : 'days') + '.';
}

export const STATUS = { running: 'Running', ready: 'Ready to read', read: 'Read' };
/** Where a test stands. named: the app record (or null); today: YYYY-MM-DD; call: callVersions' answer; early: the
    wait window's why (or null); done: the test is over on its own (an email test that has sent).
    -> { id: 'running' | 'ready' | 'read', words, line } */
export function statusOf({ named = null, today, call = null, early = null, done = false } = {}) {
  const s = (id, line) => ({ id, words: STATUS[id], line });
  if (named && named.read_at) return s('read', 'Read ' + md(String(named.read_at).slice(0, 10)) + '.');
  if (named && named.read_on) {
    if (today < named.read_on) return s('running', 'Read on ' + md(named.read_on) + '.');
    if (early) return s('running', 'The read day was ' + md(named.read_on) + ', but it is still too early.');
    return s('ready', named.read_on === today ? 'Read day is today.' : 'The read day was ' + md(named.read_on) + '.');
  }
  if (early) return s('running', 'Too early to read.');
  if (done) return s('ready', 'The test is over.');
  if (call && call.state === 'winner') return s('ready', 'It has a winner.');
  return s('running', 'No read day set.');
}

/** Counts per status for the chips. */
export function statusCounts(list = []) {
  const out = { all: list.length, running: 0, ready: 0, read: 0 };
  for (const x of list) if (x && x.status && out[x.status.id] != null) out[x.status.id]++;
  return out;
}
