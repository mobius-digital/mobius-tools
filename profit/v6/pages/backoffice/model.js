/* Agency > Back office, the pure parts (no DOM; tests/backoffice-v7.mjs). The worker is account-health backoffice.js. */
import { APP_NAME } from '../../config.js';

export const SOURCE_WORDS = { page: 'App screen', server: 'Engine (account health)', profit: 'Engine (profit)' };
export const FILTERS = [{ id: 'open', label: 'Open' }, { id: 'fixed', label: 'Fixed' }, { id: 'all', label: 'All' }];

/** 0.9987 -> "99.9%"; a whole 1 -> "100%"; null -> "No checks yet". */
export function pct(v) {
  if (v == null || !isFinite(v)) return 'No checks yet';
  if (v >= 0.99995) return '100%';
  return (Math.floor(v * 1000) / 10).toFixed(1) + '%';
}

/** Minutes as plain words: 45 -> "45 min", 130 -> "2 hr 10 min". */
export function minutes(m) {
  if (m == null || !isFinite(m)) return '';
  m = Math.max(0, Math.round(m));
  if (m < 60) return m + ' min';
  const hr = Math.floor(m / 60), r = m % 60;
  return hr + ' hr' + (r ? ' ' + r + ' min' : '');
}

/** Is the app up right now, in one word, from the uptime block: 'up' | 'down' | 'quiet' (no check for a while) | 'off'. */
export function nowState(up, now = Date.now()) {
  if (!up || !up.set_up) return 'off';
  const last = up.last_check;
  if (!last) return 'quiet';
  if (now - Date.parse(last.at) > 30 * 60e3) return 'quiet';
  return last.ok ? 'up' : 'down';
}

/** The page's one answer line. */
export function answerLine(d, now = Date.now(), app = APP_NAME) {
  if (!d) return '';
  const st = nowState(d.uptime, now);
  const open = (d.summary && d.summary.open) || 0;
  const first = st === 'up' ? app + ' is up' : st === 'down' ? app + ' is down right now' : st === 'quiet' ? 'No uptime check has come in for over 30 minutes' : 'The uptime check is not switched on yet';
  const second = open === 0 ? 'nothing is breaking' : open === 1 ? '1 error is open' : open + ' errors are open';
  return first + ', and ' + second + '.';
}

/** The error rows for a filter, open first then newest. */
export function errorRows(errors, filter = 'open') {
  const list = (errors || []).filter(e => (filter === 'open' ? e.open : filter === 'fixed' ? !e.open : true));
  return list.slice().sort((a, b) => (b.open - a.open) || String(b.last_at).localeCompare(String(a.last_at)));
}

/** "3 people" / "1 person" / "No one signed in". */
export function peopleWords(people) {
  const n = (people || []).length;
  return n === 0 ? 'No one signed in' : n === 1 ? '1 person' : n + ' people';
}

/** Where it happened, in words: '#/ads/meta' -> 'Ads > Meta'; 'GET /api/x' stays as it is. */
export function placeWords(place) {
  const p = String(place || '');
  if (!p.startsWith('#/')) return p || 'Unknown';
  const parts = p.slice(2).split(/[/?]/).filter(Boolean).slice(0, 2);
  if (!parts.length) return 'Home';
  return parts.map(x => x.replace(/-/g, ' ').replace(/^\w/, c => c.toUpperCase())).join(' > ');
}

/** One outage in words: "Dec 9, 2:10 AM, 20 min: site 502" (or "down now for 12 min"). */
export function outageWords(o, fmt) {
  const when = fmt ? fmt(o.from) : o.from;
  return o.to ? `${when}, ${minutes(o.minutes)}: ${o.why}` : `Down now for ${minutes(o.minutes)} (since ${when}): ${o.why}`;
}
