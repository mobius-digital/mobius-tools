/* The monthly deck's slides, from the report page's own data (Hiro game plan step 10). Pure: no DOM, no network, so
   node tests it (tests/deck.mjs). The page (deck.js) draws these as previews and pptx.js writes them as a .pptx.
     deckSlides(d)  -> { brand, title, sub, file, slides: [{ key, title, lines, notes }] }
   Seven slides, the same keys the worker's notes use (account-health reportdeck.js DECK_KEYS): title, numbers, sales,
   ads, email, worked, next. Every number is the one the page shows (the frozen copy when there is one); a number that
   is missing says "No data", never a zero. Changes are against the month before, with its name.
   Fit: every slide holds MAX_LINES lines at most and every line MAX_CHARS characters at most (cut at a word, with
   "..."), so no slide runs past its foot in PowerPoint, Google Slides or Keynote. No raw ad codes or Change Log
   summaries go on a slide: ads show their headline (or "a video ad"), changes the team's own plain words (client_why)
   and a count of the rest. */

import { numText } from '../../kit/number.js';
import { bestAds, isPlatformChange } from './model.js';

export const DECK_KEYS = ['title', 'numbers', 'sales', 'ads', 'email', 'worked', 'next'];
export const DECK_TITLES = { title: 'Monthly report', numbers: 'The month in numbers', sales: 'Sales', ads: 'Ads', email: 'Email', worked: 'What worked', next: 'Next month' };
export const MAX_NOTE = 1500;
export const MAX_LINES = 7, MAX_CHARS = 90;
/** One line cut to fit: at a word, with "..." (never mid word when a space is near). */
export function clip(t, n = MAX_CHARS) {
  const x = String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
  if (x.length <= n) return x;
  const cut = x.slice(0, n - 3), sp = cut.lastIndexOf(' ');
  return (sp > n * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,.;:]+$/, '') + '...';
}
/** A slide's lines made to fit: MAX_LINES at most, each part clipped. */
export const fitLines = lines => (lines || []).slice(0, MAX_LINES).map(l => (typeof l === 'string' ? clip(l)
  : { ...l, label: clip(l.label, 48), value: clip(l.value, 24), note: l.note == null ? null : clip(l.note, 36) }));
/** An ad as a client reads it: its headline when Meta gave one, else what kind of ad it is. Never the ad's code name. */
export const adWords = a => (a && a.title && String(a.title).trim() ? `"${clip(a.title, 44)}"` : a && a.mediaType === 'video' ? 'a video ad' : 'an image ad');
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MON = MONTH.map(m => m.slice(0, 3));
const monthOf = s => (s ? MONTH[+s.slice(5, 7) - 1] : '');
const md = s => (s ? MON[+s.slice(5, 7) - 1] + ' ' + +s.slice(8, 10) : '');
const okN = x => x != null && x !== '' && isFinite(+x);
const val = m => (m && okN(m.value) ? +m.value : null);
const prevOf = m => (m && m.compare && okN(m.compare.value) ? +m.compare.value : null);
const PNAME = { meta: 'Meta', google: 'Google', tiktok: 'TikTok', other: 'Other paid' };

/** "Up 7% vs January", "Down 3% vs January", "Flat vs January"; nothing before = "Nothing to compare with January".
    A cost reads the same words; the slide says which way is good in the label. */
export function changeWords(cur, prev, before) {
  if (!okN(cur)) return null;
  if (!okN(prev) || !+prev) return `Nothing to compare with ${before}`;
  const r = cur / prev - 1;
  if (Math.abs(r) < 0.005) return `Flat vs ${before}`;
  return `${r > 0 ? 'Up' : 'Down'} ${Math.abs(Math.round(r * 100))}% vs ${before}`;
}
const line = (label, m, format, before, cur) => {
  const v = val(m);
  return { label, value: numText(v, format, { cur }), note: v == null ? null : changeWords(v, prevOf(m), before) };
};

/** The slides for one monthly report page's data (report.js load()). */
export function deckSlides(d) {
  const brand = (d.b && d.b.name) || 'Brand', p = d.p || {}, cur = (d.b && d.b.currency) || 'USD';
  const month = `${monthOf(p.from)} ${String(p.from || '').slice(0, 4)}`.trim();
  const before = monthOf(d.prevP ? d.prevP.from : '') || 'the month before';
  const data = d.frozenRead && d.frozenRead.data ? d.frozenRead.data : null;
  const slides = [];
  slides.push({ key: 'title', title: DECK_TITLES.title, lines: [month, p.from && p.to ? `${md(p.from)} to ${md(p.to)}, ${p.from.slice(0, 4)}` : ''].filter(Boolean) });
  slides.push({ key: 'numbers', title: DECK_TITLES.numbers, lines: [
    line('Store sales', d.store, 'money', before, cur), line('Ad spend', d.spend, 'money', before, cur), line('MER (store sales / ad spend)', d.mer, 'ratio', before, cur),
    line('New customers', d.nc, 'count', before, cur), line('Cost per new customer', d.ncCost, 'money', before, cur)] });
  const weeks = (Array.isArray(d.weeks) ? d.weeks : data && Array.isArray(data.weeks) ? data.weeks : []).filter(w => w && w.from);
  slides.push({ key: 'sales', title: DECK_TITLES.sales, lines: [
    line('Store sales', d.store, 'money', before, cur), line('Orders', d.ord, 'count', before, cur), line('Average order', d.avg, 'money', before, cur),
    ...weeks.slice(0, 5).map(w => `Week of ${md(w.from)}: ${numText(okN(w.sales) ? +w.sales : null, 'money', { cur })} in sales`)] });
  const rows = (d.spend && d.spend.breakdown && d.spend.breakdown.rows) || [];
  const roasLines = Object.entries(d.roas || {}).filter(([, m]) => val(m) != null).map(([id, m]) => `${PNAME[id] || id} ROAS ${numText(val(m), 'ratio')} (Triple Whale)`);
  const top = bestAds(d.ads && d.ads.rows, { n: 3 });
  /* seven lines at most, so the slide never runs over its foot: the total, the biggest platforms, ROAS, then top ads */
  const plat = rows.filter(r => okN(r.value)).slice(0, 3).map(r => ({ label: r.label || PNAME[r.id] || r.id, value: numText(+r.value, 'money', { cur }), note: okN(r.share) ? Math.round(r.share * 100) + '% of spend' : null }));
  const adLines = [line('Ad spend', d.spend, 'money', before, cur), ...plat, ...roasLines.slice(0, 2)];
  slides.push({ key: 'ads', title: DECK_TITLES.ads, lines: [...adLines, ...top.slice(0, Math.max(0, MAX_LINES - adLines.length)).map(a => `Top ad: ${adWords(a)}, ${numText(a.spend, 'money', { cur })} spent`)] });
  const email = d.emailOwn && okN(d.emailOwn.value) ? d.emailOwn : null;
  slides.push({ key: 'email', title: DECK_TITLES.email, lines: email
    ? [{ label: 'Email sales (the email tool\'s own count)', value: numText(+email.value, 'money', { cur }), note: val(d.store) ? Math.round((+email.value / val(d.store)) * 100) + '% of store sales' : null }]
    : ['No email number in this report. Say what went out in the notes.'] });
  const team = ((d.ch && d.ch.rows) || []).filter(r => r && !isPlatformChange(r));
  const why = team.map(r => String(r.clientWhy || r.client_why || '').trim()).filter(Boolean).slice(0, 3);
  const rest = team.length - why.length;
  const said = data && data.summary ? data.summary : d.frozenRead && d.frozenRead.summary ? d.frozenRead.summary : '';
  slides.push({ key: 'worked', title: DECK_TITLES.worked, lines: [
    ...(said ? [String(said).split(/(?<=\.)\s/)[0]] : []),
    ...why,
    ...(rest > 0 ? [`${why.length ? 'Plus' : 'We made'} ${rest} ${why.length ? 'more ' : ''}${rest === 1 ? 'change' : 'changes'} to budgets and ads this month.`] : [])] });
  const lines = v => (Array.isArray(v) ? v : []).map(x => (typeof x === 'string' ? x : x && (x.text || x.title)) || '').map(s => String(s).trim()).filter(Boolean);
  const plan = lines(data && data.this_week), need = lines(data && data.need_from_you);
  const asks = need.slice(0, 2).map(x => 'We need from you: ' + x);
  slides.push({ key: 'next', title: DECK_TITLES.next, lines: [...plan.slice(0, MAX_LINES - asks.length), ...asks] });
  for (const s of slides) s.lines = s.lines.length ? fitLines(s.lines) : ['Nothing here yet. Add it in the notes.'];
  const slug = String(brand).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'brand';
  return { brand, title: `Monthly report, ${month}`, sub: month, file: `${slug}-${String(p.from || '').slice(0, 7)}-report.pptx`, slides };
}

/** The deck with the notes placed on its slides (a missing note is an empty notes page). */
export const withNotes = (deck, notes = {}) => ({ ...deck, slides: deck.slides.map(s => ({ ...s, notes: String((notes && notes[s.key]) || '').slice(0, MAX_NOTE) })) });

/** The sample world's "AI" notes: a plain sentence per slide from its own lines. Never a model call. */
export function sampleNotes(deck) {
  const low = t => t.charAt(0).toLowerCase() + t.slice(1);
  const say = l => (typeof l === 'string' ? l : `${l.label} came in at ${l.value}${l.note ? ', ' + low(l.note) : ''}`);
  return Object.fromEntries(deck.slides.map(s => [s.key, s.key === 'title'
    ? `Thanks for the time. This is ${deck.brand}'s ${deck.sub}: the numbers first, then what worked and the plan.`
    : s.lines.slice(0, 3).map(say).join('. ').replace(/\.?$/, '.')]));
}
