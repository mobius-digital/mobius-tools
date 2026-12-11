/* Email / SMS > List growth: the pure part. Reads Klaviyo what=list_growth (account-health klaviyo.js listGrowthRead):
     sources.email / sources.sms  [{ how (Klaviyo's Method), days: [count a day] }], aligned with dates (90 days)
     forms                        [{ id, name, status, views: [a day] | null, submits: [a day] | null }], aligned with
                                  form_dates (60 days, Klaviyo's daily limit for form reports)
   Every function takes the dates at the top (win {from, to}) and cuts them to what Klaviyo returned, saying so. */

export const ok = v => v != null && isFinite(+v);

/* Klaviyo's Method is how a person joined. Its own words are terse ("Klaviyo Form", "API"), so each is said plainly and
   same-meaning methods are one line. Anything not matched keeps Klaviyo's name. */
const NAMES = [
  [/\b(form|forms|popup|signup|sign-up|flyout|embed)\b/i, 'Sign-up forms'],
  [/\b(checkout|shopify)\b/i, 'Checkout'],
  [/\b(import|imported|upload|csv|bulk)\b/i, 'Imported lists'],
  [/\b(manual|admin|by hand)\b/i, 'Added by hand'],
  [/\b(api|integration|zapier)\b/i, 'Other apps (API)'],
  [/\bback in stock\b/i, 'Back in stock'],
  [/\b(text keyword|sms keyword|keyword)\b/i, 'Text keyword'],
];
export function methodName(m) {
  const s = String(m || '').trim();
  if (!s || /^not named$/i.test(s)) return 'Not named by Klaviyo';
  for (const [re, name] of NAMES) if (re.test(s)) return name;
  return s;
}

/** The part of the dates at the top that Klaviyo returned: { from, to, cut } (cut = the top dates reach further). */
export function clip(win, from, to) {
  if (!from || !to) return null;
  const a = win && win.from && win.from > from ? win.from : from, b = win && win.to && win.to < to ? win.to : to;
  if (a > b) return null;
  const early = !!(win && win.from && win.from < from), late = !!(win && win.to && win.to > to);
  return { from: a, to: b, cut: early || late, early };
}

/** New subscribers on a channel, by how they joined, inside the window.
    -> { total, rows: [{ label, methods, count, share }] biggest first, days: [{ date, parts: { label: n } }], range } */
export function sourcesIn(data, ch, win) {
  const list = data && data.sources && Array.isArray(data.sources[ch]) ? data.sources[ch] : null;
  const dates = data && Array.isArray(data.dates) ? data.dates : [];
  const range = clip(win, data && data.from, data && data.to);
  if (!list || !range) return { total: 0, rows: [], days: [], range, read: !!list };
  const keep = dates.map((d, i) => (d >= range.from && d <= range.to ? i : -1)).filter(i => i >= 0);
  const by = new Map();
  for (const s of list) {
    const label = methodName(s.how);
    const g = by.get(label) || { label, methods: [], count: 0, days: keep.map(() => 0) };
    g.methods.push(String(s.how || ''));
    keep.forEach((i, j) => { const v = +((s.days || [])[i]) || 0; g.days[j] += v; g.count += v; });
    by.set(label, g);
  }
  const rows = [...by.values()].filter(g => g.count > 0).sort((a, b) => b.count - a.count);
  const total = rows.reduce((t, r) => t + r.count, 0);
  for (const r of rows) r.share = total ? r.count / total : null;
  const days = keep.map((i, j) => ({ date: dates[i], parts: Object.fromEntries(rows.map(r => [r.label, r.days[j]])) }));
  return { total, rows: rows.map(({ days: _d, ...r }) => r), days, range, read: true };
}

/** The chart's lines: the four biggest sources, the rest as one. */
export function chartSeries(rows, max = 4) {
  const top = rows.slice(0, rows.length > max + 1 ? max : max + 1);
  const rest = rows.slice(top.length);
  return { top: top.map(r => r.label), rest: rest.map(r => r.label) };
}

/** Each form's views, submits and submit rate inside the window. Klaviyo keeps 60 days of daily form numbers.
    -> { rows: [{ id, name, status, ab_test, views, submits, rate, notRead }], views, submits, rate, range } */
export function formsIn(data, win) {
  const fd = data && Array.isArray(data.form_dates) ? data.form_dates : [];
  const range = fd.length ? clip(win, fd[0], fd[fd.length - 1]) : clip(win, data && data.form_from, data && data.to);
  const keep = range ? fd.map((d, i) => (d >= range.from && d <= range.to ? i : -1)).filter(i => i >= 0) : [];
  const sum = arr => (Array.isArray(arr) ? keep.reduce((t, i) => t + (+arr[i] || 0), 0) : null);
  const rows = (data && Array.isArray(data.forms) ? data.forms : []).map(f => {
    const views = sum(f.views), submits = sum(f.submits);
    return { id: f.id, name: f.name || 'A form', status: f.status || null, ab_test: !!f.ab_test, views, submits,
      rate: ok(views) && views > 0 && ok(submits) ? submits / views : null, notRead: views == null };
  });
  /* live forms and any form with views first, then by views; a draft that never showed sits at the bottom */
  rows.sort((a, b) => (b.views || 0) - (a.views || 0) || (a.status === 'live' ? -1 : 0) - (b.status === 'live' ? -1 : 0));
  const read = rows.filter(r => !r.notRead);
  const views = read.reduce((t, r) => t + r.views, 0), submits = read.reduce((t, r) => t + r.submits, 0);
  return { rows, views, submits, rate: views > 0 ? submits / views : null, range };
}

/** A form worth naming: the most sign-ups, and the best rate among forms seen by at least `min` people. */
export function formStars(rows, min = 200) {
  const most = rows.filter(r => (r.submits || 0) > 0).sort((a, b) => b.submits - a.submits)[0] || null;
  const seen = rows.filter(r => (r.views || 0) >= min && r.rate != null);
  const best = seen.length > 1 ? seen.slice().sort((a, b) => b.rate - a.rate)[0] : null;
  const worst = seen.length > 1 ? seen.slice().sort((a, b) => a.rate - b.rate)[0] : null;
  return { most, best, worst: worst && best && worst.id !== best.id ? worst : null };
}
