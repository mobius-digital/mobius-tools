/* The creator hub (Ambassadors), one brand's page for its Trybe creators.
 * Data: GET {API}/api/angles/<slug>. No sign-in, no money on the page: no sales counts, no dollar figures (the pay rate
 * the team typed is the one number a creator sees).
 * Built by angles/build.py, which inlines the Lucide icons into app.js.
 *
 * v3 (2026-12-07, plan https://claude.ai/artifact/GpyoM9ZZFoLtZHmqX5o6wb). Phone first, four tabs (a bottom tab bar on a
 * phone, tabs under the header on a desktop), the brand's accent:
 *   This week   the Week Card the team approved on Monday: the title, the one ask with its date, the call (when, Join,
 *               the latest recording), "Film one of these 5", "Copy these 3" (the winners with why), the script
 *   Ideas       "Watch these. Make your version.": category chips, the video board with one "Start here" star, every idea.
 *               An idea opens as one short sheet: example, the idea in a sentence, hooks, beats, the close, what to skip
 *   Winners     the top 5 creator videos of the last 7 days by rank, then "Best ads in our account" (90 days)
 *   Start here  the 4 rules, how pay works, the Discord, past calls, the product (folded), a 5-step checklist
 * The tab lives in the address (#week, #ideas, #winners, #start); old links (#rules, #sold, #top, #videos, #home) land on
 * the right tab, and ?idea=<id> opens that idea. Everything is edited in Locus (Ads > Trybe > Week cards, and Creators).
 */
(function () {
'use strict';
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
// Local testing only: ?api=http://127.0.0.1:8799 points the page at a dev worker.
const API = (LOCAL && new URLSearchParams(location.search).get('api')) || 'https://mobius-profit.mobius-digital.workers.dev';
/* A signed-in Mobius team member (same origin as Locus) sees a switched-off page in
   full, flagged as a preview. Creators have no session and never send one. */
function staffToken() {
  try {
    const own = localStorage.getItem('pf_token');
    if (own) return own;
    const t = localStorage.getItem('mobius_session');
    const exp = +localStorage.getItem('mobius_session_exp') || 0;
    return t && (exp === 0 || exp > Date.now() + 60e3) ? t : '';
  } catch { return ''; }
}
const TOK = staffToken();
const authed = () => (TOK ? { headers: { Authorization: 'Bearer ' + TOK } } : undefined);
const ICONS = {"copy": "<rect width=\"14\" height=\"14\" x=\"8\" y=\"8\" rx=\"2\" ry=\"2\"/><path d=\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\"/>", "external-link": "<path d=\"M15 3h6v6\"/><path d=\"M10 14 21 3\"/><path d=\"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6\"/>", "play": "<path d=\"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z\"/>", "arrow-left": "<path d=\"m12 19-7-7 7-7\"/><path d=\"M19 12H5\"/>", "arrow-right": "<path d=\"M5 12h14\"/><path d=\"m12 5 7 7-7 7\"/>", "chevron-right": "<path d=\"m9 18 6-6-6-6\"/>", "chevron-down": "<path d=\"m6 9 6 6 6-6\"/>", "x": "<path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/>", "sparkles": "<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\"/><path d=\"M20 2v4\"/><path d=\"M22 4h-4\"/><circle cx=\"4\" cy=\"20\" r=\"2\"/>", "ban": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M4.929 4.929 19.07 19.071\"/>", "shield-check": "<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"/><path d=\"m9 12 2 2 4-4\"/>", "calendar-days": "<path d=\"M8 2v3\"/><path d=\"M16 2v3\"/><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/><path d=\"M3 9h18\"/><path d=\"M8 13h.01\"/><path d=\"M12 13h.01\"/><path d=\"M16 13h.01\"/><path d=\"M8 17h.01\"/><path d=\"M12 17h.01\"/><path d=\"M16 17h.01\"/>", "clapperboard": "<path d=\"m12.296 3.464 3.02 3.956\"/><path d=\"M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3z\"/><path d=\"M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/><path d=\"m6.18 5.276 3.1 3.899\"/>", "eye": "<path d=\"M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>", "type": "<path d=\"M12 4v16\"/><path d=\"M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2\"/><path d=\"M9 20h6\"/>", "music": "<path d=\"M9 18V5l12-2v13\"/><circle cx=\"6\" cy=\"18\" r=\"3\"/><circle cx=\"18\" cy=\"16\" r=\"3\"/>", "flame": "<path d=\"M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4\"/>", "leaf": "<path d=\"M11 20a10 10 0 0010-10 25.9 25.9 0 00-1.04-7.281 1 1 0 00-1.755-.325C15.833 5.5 13 5.5 9.8 6.1A7 7 0 0011 20\"/><path d=\"M2 21a5 5 0 012.911-4.544C7.613 15.212 8.351 15.24 11 13\"/>", "check": "<path d=\"M20 6 9 17l-5-5\"/>", "lightbulb": "<path d=\"M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5\"/><path d=\"M9 18h6\"/><path d=\"M10 22h4\"/>", "video": "<path d=\"m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5\"/><rect x=\"2\" y=\"6\" width=\"14\" height=\"12\" rx=\"2\"/>", "image": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" ry=\"2\"/><circle cx=\"9\" cy=\"9\" r=\"2\"/><path d=\"m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21\"/>", "link": "<path d=\"M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71\"/><path d=\"M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71\"/>", "upload": "<path d=\"M12 3v12\"/><path d=\"m17 8-5-5-5 5\"/><path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/>", "pencil": "<path d=\"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\"/><path d=\"m15 5 4 4\"/>", "plus": "<path d=\"M5 12h14\"/><path d=\"M12 5v14\"/>", "grip-vertical": "<circle cx=\"9\" cy=\"12\" r=\"1\"/><circle cx=\"9\" cy=\"5\" r=\"1\"/><circle cx=\"9\" cy=\"19\" r=\"1\"/><circle cx=\"15\" cy=\"12\" r=\"1\"/><circle cx=\"15\" cy=\"5\" r=\"1\"/><circle cx=\"15\" cy=\"19\" r=\"1\"/>", "search": "<path d=\"m21 21-4.34-4.34\"/><circle cx=\"11\" cy=\"11\" r=\"8\"/>", "eye-off": "<path d=\"M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49\"/><path d=\"M14.084 14.158a3 3 0 0 1-4.242-4.242\"/><path d=\"M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143\"/><path d=\"m2 2 20 20\"/>", "download": "<path d=\"M12 15V3\"/><path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/><path d=\"m7 10 5 5 5-5\"/>", "qr-code": "<rect width=\"5\" height=\"5\" x=\"3\" y=\"3\" rx=\"1\"/><rect width=\"5\" height=\"5\" x=\"16\" y=\"3\" rx=\"1\"/><rect width=\"5\" height=\"5\" x=\"3\" y=\"16\" rx=\"1\"/><path d=\"M21 16h-3a2 2 0 0 0-2 2v3\"/><path d=\"M21 21v.01\"/><path d=\"M12 7v3a2 2 0 0 1-2 2H7\"/><path d=\"M3 12h.01\"/><path d=\"M12 3h.01\"/><path d=\"M12 16v.01\"/><path d=\"M16 12h1\"/><path d=\"M21 12v.01\"/><path d=\"M12 21v-1\"/>", "users": "<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"/><path d=\"M16 3.128a4 4 0 0 1 0 7.744\"/><path d=\"M22 21v-2a4 4 0 0 0-3-3.87\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/>", "file-text": "<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M10 9H8\"/><path d=\"M16 13H8\"/><path d=\"M16 17H8\"/>", "lock": "<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\"/><path d=\"M7 11V7a5 5 0 0 1 10 0v4\"/>", "rocket": "<path d=\"M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5\"/><path d=\"M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09\"/><path d=\"M9 12a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.4 22.4 0 0 1-4 2z\"/><path d=\"M9 12H4s.55-3.03 2-4c1.62-1.08 5 .05 5 .05\"/>", "star": "<path d=\"M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z\"/>", "target": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><circle cx=\"12\" cy=\"12\" r=\"6\"/><circle cx=\"12\" cy=\"12\" r=\"2\"/>", "ghost": "<path d=\"M15 10v1\"/><path d=\"M7.528 20.472a1.6 1.6 0 012.277 0l1.057 1.056a1.6 1.6 0 002.276 0l1.057-1.056a1.6 1.6 0 012.277 0l1.114 1.114a1.4 1.4 0 002.414-1V10a8 8 0 00-16 0v10.586a1.4 1.4 0 002.414 1z\"/><path d=\"M9 10v1\"/>", "gift": "<path d=\"M12 7v14\"/><path d=\"M20 11v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8\"/><path d=\"M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5\"/><rect x=\"3\" y=\"7\" width=\"18\" height=\"4\" rx=\"1\"/>", "shuffle": "<path d=\"m18 14 4 4-4 4\"/><path d=\"m18 2 4 4-4 4\"/><path d=\"M2 18h1.973a4 4 0 0 0 3.3-1.7l5.454-8.6a4 4 0 0 1 3.3-1.7H22\"/><path d=\"M2 6h1.972a4 4 0 0 1 3.6 2.2\"/><path d=\"M22 18h-6.041a4 4 0 0 1-3.3-1.8l-.359-.45\"/>", "refresh-cw": "<path d=\"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8\"/><path d=\"M21 3v5h-5\"/><path d=\"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16\"/><path d=\"M8 16H3v5\"/>", "list": "<path d=\"M3 5h.01\"/><path d=\"M3 12h.01\"/><path d=\"M3 19h.01\"/><path d=\"M8 5h13\"/><path d=\"M8 12h13\"/><path d=\"M8 19h13\"/>", "zap": "<path d=\"M15.914 4a1.5 1.5 0 00-2.474-1.561l-9 9A1.5 1.5 0 005.5 14h4.002a.5.5 0 01.471.666L8.086 20a1.5 1.5 0 002.475 1.56l9-9A1.5 1.5 0 0018.5 10h-3.997a.5.5 0 01-.472-.667z\"/>", "chevron-up": "<path d=\"m18 15-6-6-6 6\"/>", "list-checks": "<path d=\"M13 5h8\"/> <path d=\"M13 12h8\"/> <path d=\"M13 19h8\"/> <path d=\"m3 17 2 2 4-4\"/> <path d=\"m3 7 2 2 4-4\"/>", "megaphone": "<path d=\"M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z\"/> <path d=\"M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14\"/> <path d=\"M8 6v8\"/>", "trending-up": "<polyline points=\"22 7 13.5 15.5 8.5 10.5 2 17\"/><polyline points=\"16 7 22 7 22 13\"/>"};
const ic = (n, s = 16) => `<svg class="i" viewBox="0 0 24 24" style="width:${s}px;height:${s}px" aria-hidden="true">${ICONS[n] || ''}</svg>`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const app = document.getElementById('app');
const canHover = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function slugFromUrl() {
  const q = new URLSearchParams(location.search).get('b');
  if (q) return q.toLowerCase();
  const m = location.pathname.match(/\/angles\/([a-z0-9-]+)\/?$/i);
  return m ? m[1].toLowerCase() : '';
}
const SLUG = slugFromUrl();
let D = null;
let CAT = 'all';
let TILES = [];
let SHOW_ALL = false;

function toast(msg) {
  document.querySelectorAll('.toast').forEach(t => t.remove());
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg; t.setAttribute('role', 'status');
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2400);
}

/* ---------- colour: one brand accent, readable on both themes ---------- */
function hexToRgb(h) { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); if (!m) return null; const n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
const mix = (rgb, w, t) => rgb.map((c, i) => Math.round(c * (1 - t) + w[i] * t));
const toHex = rgb => '#' + rgb.map(c => c.toString(16).padStart(2, '0')).join('');
function lum(rgb) { const a = rgb.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * a[0] + .7152 * a[1] + .0722 * a[2]; }
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
function toward(rgb, target, bg, ratio) { let c = rgb; for (let i = 0; i < 20 && contrast(c, bg) < ratio; i++) c = mix(c, target, .1); return c; }
function applyAccent(hex) {
  const rgb = hexToRgb(hex) || [143, 179, 255];
  const r = document.documentElement.style;
  r.setProperty('--acc-d', toHex(toward(rgb, [255, 255, 255], [19, 19, 22], 4.5)));
  r.setProperty('--acc-l', toHex(toward(rgb, [0, 0, 0], [255, 255, 255], 4.5)));
  r.setProperty('--acc-rgb', rgb.join(','));
}

/* ---------- small words ---------- */
const plat = () => D.brand.submit_platform || 'TRYBE';
const W = () => D.brand.week || {};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** "2026-12-10" -> "Wed, Dec 10". A phrase ("Friday") passes through. */
function dateLabel(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '').trim());
  if (!m) return String(s || '').trim();
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12));
  return `${DAYS[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}
const head = (title, sub) => `<div class="sec-h"><h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div>`;
const upBtn = (label, cls = '') => (D.brand.submit_url ? `<a class="btn btn-acc ${cls}" href="${esc(D.brand.submit_url)}" target="_blank" rel="noopener">${esc(label)}${ic('arrow-right', 15)}</a>` : '');

/* ---------- the ideas and their videos ---------- */
const isTheirs = p => p.kind === 'inspo' || (p.kind === 'upload' && /inspiration|another brand/i.test(p.who || ''));
const whoOf = p => String(p.who || '').replace(/\s*\(inspiration\)\s*$/i, '').replace(/^another brand$/i, '').trim();
const SHOW_FIRST = 12;
function ideas() {
  const seen = new Set();
  return [D.hot, ...D.sections].filter(s => s && s.angles.length).flatMap(s => s.angles).filter(a => !seen.has(a.id) && seen.add(a.id));
}
const ideaById = id => ideas().find(a => a.id === id) || null;
const secName = id => D.sections.find(s => s.id === id)?.name || '';
const isScript = a => !!a && a.kind === 'script';
const playableProof = p => p.kind === 'meta' || p.kind === 'upload' || ((p.kind === 'post' || p.kind === 'typed') && p.url && p.thumb);
/* Deal round-robin so one idea never shows twice in a row: every idea's lead video, then every
   idea's second video, and so on. Inside an idea our own videos lead and other brands' follow. */
function dealt(list) {
  const out = [];
  const seen = new Set();
  list.forEach(([a, pr], ai) => {
    let r = 0;
    for (const p of pr) {
      const key = p.ad_id || p.file || p.url;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ p, a, theirs: isTheirs(p), hot: !!a.hot, r: r++, ai });
    }
  });
  return out.sort((x, y) => (y.hot && y.r === 0) - (x.hot && x.r === 0) || (x.r - y.r) || (x.ai - y.ai));
}
/* The video board, filled the way the team set it on the Creators tab (board_mode):
     picked  the board picks (ads and uploads chosen straight from the account, in order), then the ideas' videos
     auto    the brand's own Meta video ads ranked by Triple Whale orders (ids and rank only), then other brands' clips
   ONE "Start here" star, on the very first video. */
function buildTiles() {
  const all = ideas();
  const ideaOf = {};
  for (const a of all) for (const p of a.proof || []) if (p.kind === 'meta' && p.ad_id && !ideaOf[p.ad_id]) ideaOf[p.ad_id] = a;
  let out;
  if (D.board && D.board.length) {
    const ours = D.board.map(x => ({ p: { kind: 'meta', ad_id: x.ad_id }, a: ideaOf[x.ad_id] || null, theirs: false, rank: x.rank }));
    out = [...ours, ...dealt(all.map(a => [a, (a.proof || []).filter(p => playableProof(p) && isTheirs(p))]))];
  } else {
    const picks = (D.picks || []).map(p => ({ p, a: (p.ad_id && ideaOf[p.ad_id]) || null, theirs: isTheirs(p) }));
    const taken = new Set(picks.map(t => t.p.ad_id));
    out = [...picks, ...dealt(all.map(a => [a, (a.proof || []).filter(p => playableProof(p) && !(p.ad_id && taken.has(p.ad_id))).sort((x, y) => isTheirs(x) - isTheirs(y))]))];
    // The team's order (Creators > Videos, board_sort) wins; videos it has not placed keep the dealt order after them.
    out = out.map((t, k) => [t, t.p.board_sort ?? 1e6 + k]).sort((x, y) => x[1] - y[1]).map(x => x[0]);
  }
  return out.map((t, i) => ({ ...t, star: i === 0, sec: t.p.section_id || t.a?.section_id || '', i }));
}
const shownTiles = () => TILES.filter(t => CAT === 'all' || t.sec === CAT);
const examplesOf = a => (a ? [...TILES.filter(t => t.a && t.a.id === a.id && !t.theirs), ...TILES.filter(t => t.a && t.a.id === a.id && t.theirs)] : []);
/* A preview image for anything that plays: a stored frame, the ad's cover (filled in by loadCovers), or the clip's first frame. */
const thumbOf = t => !t ? '' : t.p.thumb ? `<img src="${esc(t.p.thumb)}" alt="" loading="lazy" onerror="this.remove()">`
  : t.p.kind === 'upload' ? `<video class="pv" data-src="${esc(API + t.p.file)}#t=0.8" preload="none" muted playsinline tabindex="-1" aria-hidden="true"></video>` : '';
const coverOf = t => (t && t.p.kind === 'meta' && !t.p.thumb ? `data-cover="${esc(t.p.ad_id)}"` : '');
/* What a tile says: the caption in bold, one small line under it, the category (or Script) top right. */
function words(t) {
  const p = t.p;
  if (t.top) return { cap: t.top.cap, sub: t.top.sub, chip: '' };
  const chip = isScript(t.a) ? 'Script' : secName(t.sec);
  if (t.theirs) return { cap: p.note || t.a?.title || '', sub: `From ${whoOf(p) || 'another brand'}, not ours`, chip };
  if (t.rank) return { cap: t.a?.title || '', sub: `Top ad #${t.rank}`, chip: chip || 'Our ad', capAd: t.a ? '' : p.ad_id };
  return { cap: p.note || t.a?.title || '', sub: p.kind === 'meta' ? 'Ran as our ad' : 'Our video', chip: chip || (t.a ? '' : 'Our ad'), capAd: !p.note && !t.a && p.kind === 'meta' ? p.ad_id : '' };
}
function tile(t, attr = `data-t="${t.i}"`) {
  const w = words(t);
  return `<button class="tile${t.theirs ? ' them' : ''}" type="button" ${attr} ${coverOf(t)} aria-label="Play: ${esc(w.cap || 'video')}">
    ${thumbOf(t)}
    ${t.star ? `<span class="tl-star">${ic('star', 11)}Start here</span>` : ''}
    ${w.chip ? `<span class="tl-chip${w.chip === 'Script' ? ' sc' : ''}">${esc(w.chip)}</span>` : ''}
    <span class="tl-play">${ic('play', 18)}</span>
    <span class="tl-cap"><b ${w.capAd ? `data-cap-ad="${esc(w.capAd)}"` : ''}>${esc(w.cap || 'One of our top ads')}</b><small>${esc(w.sub)}</small></span>
  </button>`;
}
/* One idea as a card: the preview on the left, then what it is and the first line to say. */
function ideaCard(a, o = {}) {
  const ex = examplesOf(a)[0] || null;
  const say = o.opener || (a.openers || []).find(Boolean) || '';
  const tag = o.n ? `Idea ${o.n}` : secName(a.section_id);
  return `<button class="icard" type="button" data-idea="${esc(a.id)}">
    <span class="ic-th" ${coverOf(ex)}>${thumbOf(ex)}${ex ? `<i>${ic('play', 12)}</i>` : `<em>${ic('video', 18)}</em>`}</span>
    <span class="ic-b"><span class="ic-n">${isScript(a) ? '<span class="badge">Script</span>' : ''}${esc(tag)}</span>
      <b>${esc(o.title || a.title)}</b>
      ${say ? `<span class="ic-say">Say first: “${esc(say)}”</span>` : a.argument ? `<span class="ic-say">${esc(a.argument)}</span>` : ''}</span>
    <span class="ic-go">${ic('chevron-right', 18)}</span>
  </button>`;
}

/* ---------- This week ---------- */
function weekTab() {
  const w = W(), c = w.call || {}, recs = c.recordings || [];
  const parts = [];
  parts.push(`<section class="wk-top">
    ${w.week_of ? `<p class="eyebrow">Week of ${esc(dateLabel(w.week_of).replace(/^\w+, /, ''))}</p>` : '<p class="eyebrow">This week</p>'}
    <h1>${esc(w.title || `What to film for ${D.brand.display_name}`)}</h1>
  </section>`);
  if (w.ask && w.ask.text) {
    parts.push(`<section class="ask"><span class="lbl">The ask</span><p class="ask-t">${esc(w.ask.text)}</p>
      ${w.ask.due ? `<span class="due">${ic('calendar-days', 14)}Due ${esc(dateLabel(w.ask.due))}</span>` : ''}</section>`);
  }
  // No offer box: no offer goes to creators after BFCM (the worker leaves `offer` out of the public card).
  if (c.when || c.join || recs.length) {
    const meet = /meet\.google\.com/i.test(c.join || '');
    parts.push(`<section class="call">
      <div class="call-h"><span class="lbl">${ic('users', 14)}Weekly call</span>${c.when ? `<b>${esc(c.when)}</b>` : ''}<p>What sold, and what to film next. 30 minutes.</p></div>
      <div class="call-a">${c.join ? `<a class="btn btn-acc" href="${esc(c.join)}" target="_blank" rel="noopener">${meet ? 'Join on Google Meet' : 'Join the call'}${ic('arrow-right', 15)}</a>` : ''}
      ${recs[0] ? `<a class="btn btn-line" href="${esc(recs[0].url)}" target="_blank" rel="noopener">${ic('play', 14)}Watch the last call</a>` : ''}</div>
    </section>`);
  }
  parts.push(filmFive());
  parts.push(copyThree());
  const sc = w.script_id ? ideaById(w.script_id) : null;
  if (sc) {
    parts.push(`<section class="script"><span class="lbl">${ic('file-text', 14)}This week's script</span><b>${esc(sc.title)}</b>${sc.argument ? `<p>${esc(sc.argument)}</p>` : ''}
      <button class="btn btn-line" type="button" data-idea="${esc(sc.id)}">Open the script${ic('arrow-right', 15)}</button></section>`);
  }
  parts.push(`<div class="wk-up">${upBtn(`Filmed it? Upload on ${plat()}`, 'wide')}</div>`);
  return parts.join('');
}
function filmFive() {
  const w = W();
  const rows = (w.daily || []).map(x => ({ x, a: x.angle_id ? ideaById(x.angle_id) : null }));
  if (rows.length) {
    const linked = rows.some(r => r.a);
    return `<section>${head(`Film one of these ${rows.length}`, linked ? 'Tap one to see how to film it.' : '')}
      <div class="icards">${rows.map(({ x, a }, k) => a ? ideaCard(a, { n: k + 1, title: x.title, opener: x.opener })
        : `<div class="icard flat"><span class="ic-th"><em>${ic('video', 18)}</em></span><span class="ic-b"><span class="ic-n">Idea ${k + 1}</span><b>${esc(x.title)}</b>${x.opener ? `<span class="ic-say">Say first: “${esc(x.opener)}”</span>` : ''}</span></div>`).join('')}</div></section>`;
  }
  // No weekly list yet: the ideas the team marked as hot, so the tab never opens empty.
  const list = ((D.hot && D.hot.angles.length) ? D.hot.angles : ideas()).slice(0, 5);
  if (!list.length) return '';
  return `<section>${head('Start with one of these', 'Tap one to see how to film it.')}
    <div class="icards">${list.map((a, k) => ideaCard(a, { n: k + 1 })).join('')}</div></section>`;
}
/* "Copy these 3": the winners the team picked for this week, ranked, each with why it worked. */
let PICKS = [];
function copyThree() {
  PICKS = (W().winners || []).filter(x => x && (x.ad_id || x.thumb)).slice(0, 3).map((x, k) => ({
    p: { kind: 'meta', ad_id: x.ad_id, thumb: x.thumb || '' }, a: null, theirs: false, i: k,
    top: { cap: x.name || 'Creator', sub: x.product || 'Creator video', line: '', why: x.why || '', rank: x.rank || k + 1 } }));
  if (!PICKS.length) return '';
  return `<section>${head('Copy these 3', 'They worked. Watch why, then make your version.')}
    <div class="wins list">${PICKS.map(t => winCard(t, 'data-pick')).join('')}</div></section>`;
}
function winCard(t, key) {
  const why = t.top.why ? `<span class="why"><em>Why it worked:</em> ${esc(t.top.why)}</span>`
    : t.top.line && !SALE.test(t.top.line) ? `<span class="why">First line:“${esc(t.top.line)}”</span>` : '';
  return `<button class="win" type="button" ${key}="${t.i}" ${t.p.ad_id ? '' : 'disabled'} aria-label="Play number ${t.top.rank}, ${esc(t.top.cap)}">
    <span class="win-th" ${coverOf(t)}>${thumbOf(t)}<span class="rank">#${t.top.rank}</span>${t.p.ad_id ? `<i>${ic('play', 13)}</i>` : ''}</span>
    <span class="win-b"><b>${esc(t.top.cap)}</b><small>${esc(t.top.sub)}</small>${t.ran ? '<span class="ran">Ran as an ad</span>' : ''}${why}</span>
  </button>`;
}

/* ---------- Ideas ---------- */
function ideasTab() {
  const all = ideas();
  const n = {};
  for (const t of TILES) if (t.sec) n[t.sec] = (n[t.sec] || 0) + 1;
  for (const a of all) if (a.section_id && !n[a.section_id]) n[a.section_id] = 0;
  const cs = D.sections.filter(s => s.id in n);
  if (CAT !== 'all' && !cs.some(c => c.id === CAT)) CAT = 'all';
  const vids = shownTiles();
  const cut = SHOW_ALL ? vids.length : Math.min(vids.length, SHOW_FIRST);
  const list = all.filter(a => CAT === 'all' || a.section_id === CAT);
  return `${head('Watch these. Make your version.', 'Tap a video to see the idea behind it.')}
    ${cs.length > 1 ? `<div class="cats" role="group" aria-label="Show"><button class="cat ${CAT === 'all' ? 'on' : ''}" type="button" data-cat="all">All</button>${cs.map(c => `<button class="cat ${CAT === c.id ? 'on' : ''}" type="button" data-cat="${esc(c.id)}">${esc(c.name)}</button>`).join('')}</div>` : ''}
    ${vids.length ? `<div class="grid">${vids.slice(0, cut).map(t => tile(t)).join('')}</div>
      ${cut < vids.length ? `<button class="more" type="button" data-more>Show all ${vids.length} videos${ic('chevron-down', 15)}</button>` : ''}` : ''}
    ${list.length ? `${head(CAT === 'all' ? 'Every idea' : `${secName(CAT)} ideas`, '')}<div class="icards two">${list.map(a => ideaCard(a)).join('')}</div>` : (vids.length ? '' : '<p class="empty">No ideas here yet.</p>')}`;
}

/* ---------- Winners ---------- */
let TOP = [], VAULT = [];
/* The worker leaves promo videos and promo lines out (amb.js PROMO_RE, isSaleVideo). This is the same phrase check, for
   the old API and for ad copy that arrives with a cover: change it with amb.js and account-health trybe.js. */
const SALE = /\b(?:use|using|my|our|promo|discount|coupon)\s+code\b|\bcode\s*:?\s*[a-z]+\d+[a-z\d]*\b|\bat\s+checkout\b|\d+\s*%\s*off\b|\bpercent\s+off\b|\$\s?\d+(?:\.\d\d)?\s*off\b|\bfree\s+(?:shipping|gifts?)\b|\bbogo\b|\bbuy\s+one,?\s+get\s+one\b|\b(?:\d+|two|three)\s+for\s+\$|\bon\s+sale\b|\bsale\s+ends\b|\bblack\s*friday\b|\bcyber\s*(?:monday|week)\b|\bbfcm\b|\bhalf\s+off\b|\boff\s+sitewide\b/i;
function buildWinners() {
  // The hub API before v3 sent `leaders` (30 days, with counts): use its videos by rank only, sale videos left out.
  const list = D.winners || ((D.leaders && D.leaders.videos) || []).filter(v => !SALE.test(v.line || '')).map((v, k) => ({ rank: k + 1, name: v.name, product: v.product, line: v.line, thumb: v.thumb, ad_id: v.ad_id }));
  TOP = list.filter(v => v.ad_id || v.thumb).slice(0, 5).map((v, k) => ({ p: { kind: 'meta', ad_id: v.ad_id, thumb: v.thumb || '' }, a: null, theirs: false, i: k, ran: !!v.ad_id,
    top: { cap: v.name || 'Creator', sub: v.product || 'Creator video', line: v.line || '', rank: v.rank || k + 1 } }));
  VAULT = (D.vault || []).filter(v => v.ad_id).map((v, k) => ({ p: { kind: 'meta', ad_id: v.ad_id }, a: null, theirs: false, i: k, vault: true,
    top: { cap: '', sub: `Our ad #${v.rank || k + 1}`, line: '', rank: v.rank || k + 1 } }));
}
function winnersTab() {
  const vt = VAULT.map(t => `<button class="tile" type="button" data-vault="${t.i}" ${coverOf(t)} aria-label="Play our ad #${t.top.rank}">
      ${thumbOf(t)}<span class="tl-star">#${t.top.rank}</span><span class="tl-play">${ic('play', 18)}</span>
      <span class="tl-cap"><b data-cap-ad="${esc(t.p.ad_id)}">One of our best ads</b><small>${esc(t.top.sub)}</small></span></button>`).join('');
  return `<section>${head('Top creator videos this week', 'The last 7 days, ranked. Tap one to watch it.')}
    ${TOP.length ? `<div class="wins five">${TOP.map(t => winCard(t, 'data-top')).join('')}</div>`
      : `<p class="note">No winners yet this week. Yours could be the first one up here.</p>`}</section>
    ${VAULT.length ? `<section>${head('Best ads in our account', "Don't copy them. Re-skin the idea.")}<div class="grid">${vt}</div></section>` : ''}`;
}

/* ---------- Start here ---------- */
const STEPS = () => [
  W().discord ? ['discord', 'Join the Discord', 'Ask questions and get a video checked before you upload.'] : null,
  ['winners', 'Watch this week’s 3 winners', 'See what worked before you film.'],
  ['pick', 'Pick one of this week’s 5 ideas', 'Each one has an example and the lines to say.'],
  ['film', 'Film it on your phone', '30 to 45 seconds. Product in the first 2 seconds.'],
  ['upload', `Upload it on ${plat()}`, 'We review it, then run the best ones as ads.'],
].filter(Boolean);
const stepKey = () => `hub:${SLUG}:steps`;
function stepsDone() { try { return JSON.parse(localStorage.getItem(stepKey()) || '{}') || {}; } catch { return {}; } }
const SKIP_RE = /^\s*(never|don'?t|do not|avoid|skip|no\b)/i;
function ruleLists() {
  const b = D.brand, c = b.checklist;
  let say = [], skip = [];
  if (c && ((c.say || []).length || (c.skip || []).length)) { say = c.say || []; skip = c.skip || []; }
  else {
    const r = b.rules || [], own = Array.isArray(b.skip);
    say = own ? r : r.filter(x => !SKIP_RE.test(x));
    skip = [...(b.avoid || []).map(x => x.title + (x.why ? `. ${x.why}` : '')), ...(own ? b.skip : r.filter(x => SKIP_RE.test(x)))];
  }
  return { say, skip: [...((b.brief || {}).offer_dont || []), ...skip] };
}
function startTab() {
  const b = D.brand, w = W(), br = b.brief || {}, recs = (w.call || {}).recordings || [];
  let R = (w.top_rules || []).map(x => [x.title, x.text]);
  if (!R.length) R = ((b.checklist && b.checklist.do) || []).slice(0, 4).map(x => [x.title, x.text || '']);
  const done = stepsDone();
  const steps = STEPS();
  const nDone = steps.filter(s => done[s[0]]).length;
  const parts = [];
  parts.push(`<section class="steps"><div class="steps-h">${head('New here? Start with these 5', '')}<span class="count" data-count>${nDone} of ${steps.length} done</span></div>
    <ol class="check">${steps.map(([k, t, s], i) => `<li><label><input type="checkbox" data-step="${k}" ${done[k] ? 'checked' : ''}><span class="ck-n">${i + 1}</span><span class="ck-t"><b>${esc(t)}</b><small>${esc(s)}</small></span></label></li>`).join('')}</ol></section>`);
  if (R.length) {
    parts.push(`<section>${head(`The ${R.length} rules`, 'Break one and we can’t run your video as an ad.')}
      <div class="rules">${R.map(([t, x], k) => `<div><i>${k + 1}</i><div><b>${esc(t)}</b>${x ? `<span>${esc(x)}</span>` : ''}</div></div>`).join('')}</div></section>`);
  }
  const pay = w.pay ? (/^\$/.test(w.pay) ? `You get ${w.pay} for every sale your video makes.` : `You get ${w.pay} of every sale your video makes.`) : 'You earn on every sale your video makes.';
  parts.push(`<section class="pay">${head('How pay works', '')}
    <ul class="ticks"><li>${ic('check', 15)}<span>${esc(pay)}</span></li>
      <li>${ic('check', 15)}<span>3 approved videos live at once gets you your own ad budget.</span></li>
      <li>${ic('check', 15)}<span>${esc(plat())} tracks your sales and pays you.</span></li></ul></section>`);
  if (w.discord) {
    parts.push(`<section class="disc"><b>The creator Discord</b><p>Ask anything, get a video checked before you upload, and hear about new ideas first.</p>
      <a class="btn disc-btn" href="${esc(w.discord)}" target="_blank" rel="noopener">Join the Discord${ic('arrow-right', 15)}</a></section>`);
  }
  if (recs.length) {
    parts.push(`<section>${head('Past calls', 'Missed one? Watch it here.')}
      <div class="recs">${recs.slice(0, 8).map(r => `<a href="${esc(r.url)}" target="_blank" rel="noopener">${ic('play', 14)}<span>${esc(r.title)}</span>${ic('external-link', 14)}</a>`).join('')}</div></section>`);
  }
  const feats = br.features || [];
  if (b.about || feats.length) {
    parts.push(`<details class="fold"><summary>About the product${ic('chevron-down', 16)}</summary><div class="fold-b">
      ${b.about ? `<p>${esc(b.about)}</p>` : ''}
      ${feats.length ? `<dl class="feat">${feats.map(f => `<div><dt>${esc(f.name)}</dt><dd>${esc(f.line)}</dd></div>`).join('')}</dl>` : ''}
      <p class="muted">Only talk about a feature you have used yourself.</p></div></details>`);
  }
  const L = ruleLists(), names = br.names || [];
  if (names.length || L.say.length || L.skip.length) {
    const li = (items, icon) => `<ul class="ticks ${icon === 'x' ? 'bad' : ''}">${items.map(x => `<li>${ic(icon, 15)}<span>${esc(x)}</span></li>`).join('')}</ul>`;
    parts.push(`<details class="fold"><summary>Names and what not to say${ic('chevron-down', 16)}</summary><div class="fold-b">
      ${names.length ? `<p class="fold-l">Say the names right</p>${li(names, 'check')}` : ''}
      ${L.say.length ? `<p class="fold-l">If it comes up, say it this way</p>${li(L.say, 'check')}` : ''}
      ${L.skip.length ? `<p class="fold-l">Never film or say these</p>${li(L.skip, 'x')}` : ''}</div></details>`);
  }
  if (br.label) parts.push(`<details class="fold"><summary>How to label your upload${ic('chevron-down', 16)}</summary><div class="fold-b"><p>${esc(br.label)}</p></div></details>`);
  return parts.join('');
}

/* ---------- the page ---------- */
const TABS = [['week', 'This week', 'calendar-days'], ['ideas', 'Ideas', 'lightbulb'], ['winners', 'Winners', 'star'], ['start', 'Start here', 'list-checks']];
const OLD_TAB = { rules: 'start', checklist: 'start', how: 'start', sold: 'winners', top: 'winners', videos: 'ideas', home: 'week' };
let TAB = 'week';
const tabFrom = h => { const t = OLD_TAB[h] || h; return TABS.some(x => x[0] === t) ? t : ''; };
function goTab(id) {
  TAB = id; SHOW_ALL = false;
  try { const u = new URL(location.href); u.searchParams.delete('idea'); u.hash = TAB; history.replaceState(null, '', u); } catch {}
  render(); scrollTo(0, 0);
}
function render() {
  const b = D.brand;
  document.title = `${b.display_name} creator hub`;
  const pv = D.preview ? `<div class="pv-bar" role="status"><b>Preview.</b> This link is switched off, so creators see "being set up". Only signed-in Mobius staff can see this page.</div>` : '';
  const body = TAB === 'ideas' ? ideasTab() : TAB === 'winners' ? winnersTab() : TAB === 'start' ? startTab() : weekTab();
  const tabBtns = cls => TABS.map(([id, l, i]) => `<button type="button" role="tab" data-tab="${id}" class="${cls}${TAB === id ? ' on' : ''}" aria-selected="${TAB === id}">${ic(i, 20)}<span>${esc(l)}</span></button>`).join('');
  app.innerHTML = `${pv}
  <header class="top"><div class="col">
    <a class="brand" href="#week" aria-label="${esc(b.display_name)} creator hub">${b.logo_url ? `<img src="${esc(LOGO_TRIM[b.logo_url] || b.logo_url)}" alt="${esc(b.display_name)}" crossorigin="anonymous" data-logo="${esc(b.logo_url)}">` : `<span class="nm">${esc(b.display_name)}</span>`}<span class="tag-c">Creator hub</span></a>
    ${b.submit_url ? `<a class="top-up" href="${esc(b.submit_url)}" target="_blank" rel="noopener">${ic('upload', 15)}<span>Upload</span></a>` : ''}
  </div></header>
  <nav class="tabs" role="tablist" aria-label="Sections"><div class="col">${tabBtns('tab')}</div></nav>
  <main class="col" id="panel" data-tab-panel="${TAB}">${body}</main>
  <footer><div class="col"><span>${W().discord ? 'Questions? Ask in the Discord.' : `Questions? Message ${esc(b.display_name)} on ${esc(plat())}.`}</span><span>Powered by Mobius Digital</span></div></footer>
  <nav class="bar" role="tablist" aria-label="Sections">${tabBtns('bt')}</nav>`;
  wire();
}
function copyText(s) {
  const done = () => toast('Copied');
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(s).then(done, () => toast('Press and hold the line to copy it'));
  else toast('Press and hold the line to copy it');
}
function wire() {
  app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => goTab(b.dataset.tab));
  app.querySelector('.brand').onclick = e => { e.preventDefault(); goTab('week'); };
  app.querySelectorAll('[data-idea]').forEach(h => h.onclick = () => { const a = ideaById(h.dataset.idea); if (a) openIdea(a); });
  app.querySelectorAll('[data-copy]').forEach(c => c.onclick = () => copyText(c.dataset.copy));
  app.querySelectorAll('[data-top]').forEach(el => el.onclick = () => openPlayer(TOP[+el.dataset.top], TOP));
  app.querySelectorAll('[data-pick]').forEach(el => el.onclick = () => openPlayer(PICKS[+el.dataset.pick], PICKS));
  app.querySelectorAll('[data-vault]').forEach(el => el.onclick = () => openPlayer(VAULT[+el.dataset.vault], VAULT));
  app.querySelectorAll('[data-cat]').forEach(c => c.onclick = () => {
    const bar = app.querySelector('.cats');
    const y = bar.getBoundingClientRect().top, x = bar.scrollLeft;
    CAT = c.dataset.cat; SHOW_ALL = false;
    render();
    const n = app.querySelector('.cats'); if (!n) return;
    n.scrollLeft = x; scrollBy(0, n.getBoundingClientRect().top - y);
  });
  app.querySelector('[data-more]')?.addEventListener('click', () => { const y = scrollY; SHOW_ALL = true; render(); scrollTo(0, y); });
  app.querySelectorAll('[data-t]').forEach(el => {
    const t = TILES[+el.dataset.t];
    // A video that belongs to an idea opens the idea (its example first); any other video just plays.
    el.onclick = () => (t.a ? openIdea(t.a, t) : openPlayer(t, shownTiles()));
    if (!canHover()) return;
    const v = el.querySelector('video');
    if (!v) return;
    el.addEventListener('mouseenter', () => { if (v.dataset.src) loadPreview(v); v.play().catch(() => {}); });
    el.addEventListener('mouseleave', () => { v.pause(); try { v.currentTime = .8; } catch {} });
  });
  app.querySelectorAll('input[data-step]').forEach(cb => cb.onchange = () => {
    const d = stepsDone(); d[cb.dataset.step] = cb.checked;
    try { localStorage.setItem(stepKey(), JSON.stringify(d)); } catch {}
    const steps = STEPS(), n = steps.filter(s => d[s[0]]).length, el = app.querySelector('[data-count]');
    if (el) el.textContent = `${n} of ${steps.length} done`;
  });
  wirePreviews();
  loadCovers();
}

/* ---------- one idea, one short sheet (target 120 words) ----------
   Order: the example video, the idea in one sentence, "Hook, pick one" (up to 3 lines to say, plus the picture to open
   on as "Visual only"), the beats as numbered lines, the close (the idea's own, else the brand's call-to-action rule),
   and what to skip (2 lines at most). */
function closeLine(a) {
  if (a.close) return a.close;
  const r = (W().top_rules || []).find(x => /call to action|what to do|end (by|with)/i.test(`${x.title} ${x.text}`));
  if (!r) return '';
  const q = /[“"]([^”"]{6,})[”"]/.exec(r.text || '');
  return q ? q[1] : (r.text || '');
}
function openIdea(a, from = null) {
  closePlayer();
  let exs = examplesOf(a);
  if (from && exs.includes(from)) exs = [from, ...exs.filter(t => t !== from)];
  const all = ideas();
  const shots = (a.shots || []).filter(sh => sh && sh.text);
  const hooks = (a.openers || []).filter(Boolean).slice(0, 3);
  const close = closeLine(a);
  const blk = (label, body) => (body ? `<div class="is-blk"><span class="is-l">${esc(label)}</span>${body}</div>` : '');
  const w = document.createElement('div');
  w.className = 'pl-wrap'; w.id = 'player';
  w.innerHTML = `<div class="pl is${exs.length ? '' : ' novid'}" role="dialog" aria-modal="true" aria-label="${esc(a.title)}">
    <span class="grab" aria-hidden="true"></span>
    <button class="pl-x" type="button" data-close aria-label="Close">${ic('x', 18)}</button>
    ${exs.length ? `<div class="is-v"><div class="pl-v" id="isV"></div>
      ${exs.length > 1 ? `<div class="is-more">${exs.slice(0, 5).map((t, k) => `<button type="button" data-ex="${k}" class="${k ? '' : 'on'}" ${coverOf(t)} aria-label="Example ${k + 1}">${thumbOf(t)}</button>`).join('')}</div>` : ''}</div>` : ''}
    <div class="is-b">
      <div class="is-tags">${isScript(a) ? '<span class="badge">Script</span>' : ''}${secName(a.section_id) ? `<span class="chip">${esc(secName(a.section_id))}</span>` : ''}</div>
      <b class="pl-t">${esc(a.title)}</b>
      ${a.argument ? `<p class="is-p">${esc(a.argument)}</p>` : ''}
      ${blk('Hook, pick one', hooks.length || a.visual_hook ? `<ul class="is-say">${hooks.map(o => `<li><span>“${esc(o)}”</span><button class="copy" type="button" data-copy="${esc(o)}" aria-label="Copy this line">${ic('copy', 13)}</button></li>`).join('')}
        ${a.visual_hook ? `<li class="vis"><span><em>Visual only.</em> ${esc(a.visual_hook)}</span></li>` : ''}</ul>` : '')}
      ${blk('The beats', shots.length ? `<ol class="is-shots">${shots.map(sh => `<li>${sh.label ? `<b>${esc(sh.label)}.</b> ` : ''}${esc(sh.text)}</li>`).join('')}</ol>` : '')}
      ${blk('Close with', close ? `<p class="is-close">“${esc(close)}”</p>` : '')}
      ${a.dont_text ? `<div class="is-skip"><span class="is-l">Skip</span><p>${esc(a.dont_text)}</p></div>` : ''}
      ${upBtn(`Filmed it? Upload on ${plat()}`, 'is-go')}
      <div class="pl-nav"><button class="btn btn-line" type="button" data-step="-1" aria-label="Previous idea">${ic('arrow-left', 16)}</button><button class="btn btn-line pl-next" type="button" data-step="1">Next idea${ic('arrow-right', 16)}</button></div>
    </div>
  </div>`;
  mountSheet(w);
  const box = w.querySelector('#isV');
  const poster = t => {
    box.innerHTML = `<button class="is-poster" type="button" ${coverOf(t)} aria-label="Play the example video">${thumbOf(t)}<span class="tl-play">${ic('play', 20)}</span><small>${t.theirs ? `From ${esc(whoOf(t.p) || 'another brand')}. Same idea, film it with ${esc(D.brand.display_name)}.` : 'Example. Tap to play.'}</small></button>`;
    box.querySelector('.is-poster').onclick = () => { box.innerHTML = '<div class="loading">Loading the video…</div>'; loadMedia(box, t.p); };
    box.querySelectorAll('video.pv[data-src]').forEach(loadPreview);
    loadCovers();
  };
  if (exs.length) poster(exs[0]);
  w.querySelectorAll('[data-ex]').forEach(b => b.onclick = () => { w.querySelectorAll('[data-ex]').forEach(x => x.classList.toggle('on', x === b)); poster(exs[+b.dataset.ex]); });
  w.querySelectorAll('.is-more video.pv[data-src]').forEach(loadPreview);
  w.querySelectorAll('[data-copy]').forEach(c => c.onclick = () => copyText(c.dataset.copy));
  const k = all.indexOf(a);
  w.querySelectorAll('[data-step]').forEach(b => b.onclick = () => { const n = all[(k + +b.dataset.step + all.length) % all.length]; if (n) openIdea(n); });
  loadCovers();
}

/* First frames: a clip's <video> gets its src only when it is near the screen. */
function loadPreview(v) { if (v.dataset.src) { v.src = v.dataset.src; v.preload = 'metadata'; delete v.dataset.src; } }
const previewIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => {
  for (const e of es) if (e.isIntersecting) { loadPreview(e.target); previewIO.unobserve(e.target); }
}, { rootMargin: '400px 0px' }) : null;
function wirePreviews() { app.querySelectorAll('video.pv[data-src]').forEach(v => previewIO ? previewIO.observe(v) : loadPreview(v)); }

/* ---------- the player: a sheet from the bottom on a phone, a card on a desktop ---------- */
function mountSheet(w) {
  document.body.appendChild(w);
  document.body.classList.add('locked');
  requestAnimationFrame(() => w.classList.add('on'));
  w.querySelector('[data-close]').onclick = closePlayer;
  w.addEventListener('click', e => { if (e.target === w) closePlayer(); });
  // Swipe down to close, only from the top of the sheet and never on the video itself.
  let y0 = null;
  const g = w.querySelector('.pl');
  g.addEventListener('touchstart', e => { y0 = e.target.closest('video,iframe') || g.scrollTop > 0 ? null : e.touches[0].clientY; }, { passive: true });
  g.addEventListener('touchend', e => { if (y0 != null && e.changedTouches[0].clientY - y0 > 80 && g.scrollTop <= 0) closePlayer(); y0 = null; }, { passive: true });
  setTimeout(() => w.querySelector('[data-close]')?.focus({ preventScroll: true }), 30);
}
function openPlayer(t, list) {
  if (!t || !t.p.ad_id && t.p.kind === 'meta') return;
  closePlayer();
  const p = t.p, a = t.a, wd = words(t);
  const cap = wd.capAd || t.vault ? (document.querySelector(`[data-cap-ad="${CSS.escape(p.ad_id)}"]`)?.textContent || wd.cap) : wd.cap;
  const info = t.theirs
    ? `<span class="chip">${esc(whoOf(p) || 'Another brand')}</span><b class="pl-t">${esc(cap)}</b>
       <p class="pl-s">Not our brand, but they did it well. Take the idea, film it with ${esc(D.brand.display_name)}.</p>`
    : t.vault
      ? `<span class="chip">${esc(t.top.sub)}</span><b class="pl-t">${esc(cap || 'One of our best ads')}</b><p class="pl-s">Don't copy it. Take the idea and make it yours.</p>`
      : `<span class="chip">${t.top ? `#${t.top.rank}${t.ran || t.top.why ? ', ran as an ad' : ''}` : esc(wd.sub)}</span>
         <b class="pl-t">${esc(t.top ? `${t.top.cap}${t.top.sub ? `, ${t.top.sub}` : ''}` : cap || 'One of our top ads')}</b>
         ${t.top?.why ? `<p class="pl-s">Why it worked: ${esc(t.top.why)}</p>` : t.top?.line && !SALE.test(t.top.line) ? `<p class="pl-s">Their first line:“${esc(t.top.line)}”</p>` : a?.argument ? `<p class="pl-s">${esc(a.argument)}</p>` : ''}`;
  const L = (list || []).filter(x => x && (x.p.ad_id || x.p.file || x.p.url));
  const w = document.createElement('div');
  w.className = 'pl-wrap'; w.id = 'player';
  w.innerHTML = `<div class="pl" role="dialog" aria-modal="true" aria-label="Video">
    <span class="grab" aria-hidden="true"></span>
    <button class="pl-x" type="button" data-close aria-label="Close">${ic('x', 18)}</button>
    <div class="pl-v"><div class="loading">Loading the video…</div></div>
    <div class="pl-info">${info}${a && a.id ? `<button class="btn btn-acc pl-brief" type="button" data-brief>See how to film this idea${ic('arrow-right', 15)}</button>` : ''}
      ${L.length > 1 ? `<div class="pl-nav"><button class="btn btn-line" type="button" data-step="-1" aria-label="Previous video">${ic('arrow-left', 16)}</button><button class="btn btn-line pl-next" type="button" data-step="1">Next video${ic('arrow-right', 16)}</button></div>` : ''}
    </div>
  </div>`;
  mountSheet(w);
  const k = L.indexOf(t);
  w.querySelectorAll('[data-step]').forEach(b => b.onclick = () => { const n = L[(k + +b.dataset.step + L.length) % L.length]; if (n) openPlayer(n, L); });
  w.querySelector('[data-brief]')?.addEventListener('click', () => openIdea(a, t));
  loadMedia(w.querySelector('.pl-v'), p);
}
function closePlayer() {
  const w = document.getElementById('player');
  if (!w) return;
  w.querySelectorAll('video').forEach(v => v.pause());
  w.remove();
  document.body.classList.remove('locked');
}
document.addEventListener('keydown', e => {
  if (!document.getElementById('player')) return;
  if (e.key === 'Escape') closePlayer();
  if (e.key === 'ArrowRight') document.querySelector('#player [data-step="1"]')?.click();
  if (e.key === 'ArrowLeft') document.querySelector('#player [data-step="-1"]')?.click();
});
async function loadMedia(box, p) {
  const put = html => { box.innerHTML = html; box.querySelector('video')?.play().catch(() => {}); };
  if (p.kind === 'upload') return put(`<video src="${esc(API + p.file)}" controls autoplay playsinline></video>`);
  if (p.kind !== 'meta') { put(`<a class="btn btn-acc pl-out" href="${esc(p.url)}" target="_blank" rel="noopener">Watch it on ${/tiktok/i.test(p.url) ? 'TikTok' : /instagram/i.test(p.url) ? 'Instagram' : 'the web'}${ic('external-link', 15)}</a>`); return; }
  try {
    const res = D.preview
      ? await fetch(`${API}/api/ad-video?ad=${encodeURIComponent(p.ad_id)}`, authed())
      : await fetch(`${API}/api/ad-video?ad=${encodeURIComponent(p.ad_id)}&angles=${encodeURIComponent(SLUG)}`);
    const v = await res.json();
    if (!res.ok) throw new Error(v.error || 'This video cannot be played right now.');
    if (v.src) put(`<video src="${esc(v.src)}" controls autoplay playsinline></video>`);
    else if (v.preview) put(`<iframe class="frame" src="${esc(v.preview)}" allow="autoplay; encrypted-media; fullscreen" allowfullscreen title="The ad, as Meta shows it"></iframe>`);
    else throw new Error('This ad has no video to play.');
  } catch (e) { box.innerHTML = `<div class="loading">${esc(e.message)}</div>`; }
}

/* ---------- logo ---------- */
// Store logos often carry wide clear margins, which make the mark tiny at header height.
// Trim them once per URL (Shopify's CDN allows the cross-origin read); on any failure the
// original image stays as it is.
const LOGO_TRIM = {};
document.addEventListener('load', e => {
  const im = e.target;
  if (!(im instanceof HTMLImageElement) || !im.dataset.logo || LOGO_TRIM[im.dataset.logo]) return;
  try {
    const w = im.naturalWidth, h = im.naturalHeight;
    if (!w || !h) return;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.drawImage(im, 0, 0);
    const px = g.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (px[(y * w + x) * 4 + 3] > 16) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 < 0 || (x1 - x0 + 1 > w * 0.95 && y1 - y0 + 1 > h * 0.95)) { LOGO_TRIM[im.dataset.logo] = im.dataset.logo; return; }
    const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
    o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
    LOGO_TRIM[im.dataset.logo] = o.toDataURL('image/png');
    document.querySelectorAll('img[data-logo]').forEach(n => { if (n.dataset.logo === im.dataset.logo) n.src = LOGO_TRIM[im.dataset.logo]; });
  } catch { LOGO_TRIM[im.dataset.logo] = im.dataset.logo; }
}, true);

/* ---------- Meta ad covers ---------- */
async function loadCovers() {
  const ids = [...new Set([...document.querySelectorAll('[data-cover]')].filter(m => !m.querySelector('img')).map(m => m.dataset.cover))].filter(Boolean);
  for (let i = 0; i < ids.length; i += 80) {
    try {
      // A preview page is not live, so the slug does not authorise its ads yet: use the staff session.
      const q = encodeURIComponent(ids.slice(i, i + 80).join(','));
      const r = await (D.preview
        ? fetch(`${API}/api/ad-creatives?ads=${q}`, authed())
        : fetch(`${API}/api/ad-creatives?angles=${encodeURIComponent(SLUG)}&ads=${q}`)).then(x => x.json());
      for (const [id, v] of Object.entries(r.assets || {})) {
        /* An ad with no idea of its own takes the first line of its copy (the hook) as the caption; the headline is usually
           an offer. Copy that pitches a promotion anywhere (the worker marks it `sale`; the staff preview gets raw copy, so
           check here too) is never shown: a "Best ads in our account" tile comes off, a board tile keeps its own caption. */
        const promo = !!v.sale || SALE.test(`${v.body || ''}\n${v.headline || ''}\n${v.description || ''}`);
        const line = promo ? '' : String(v.body || v.headline || '').split(/\n|(?<=[.!?])\s/)[0].trim().slice(0, 90);
        document.querySelectorAll(`[data-cap-ad="${CSS.escape(id)}"]`).forEach(c => {
          const tile = c.closest('[data-vault]');
          if (promo && tile) tile.remove(); else if (line) c.textContent = line;
        });
        if (!v.thumb) continue;
        document.querySelectorAll(`[data-cover="${CSS.escape(id)}"]`).forEach(m => { if (!m.querySelector('img')) m.insertAdjacentHTML('afterbegin', `<img src="${esc(v.thumb)}" alt="" loading="lazy">`); });
      }
    } catch { /* the placeholder stays */ }
  }
}

/* ---------- boot ---------- */
async function boot() {
  if (!SLUG) { app.innerHTML = `<div class="center"><div><h1>Creator hub</h1><p class="sub">This link is missing the brand. Check the link you were sent.</p></div></div>`; return; }
  app.innerHTML = `<div class="wrap" style="padding-top:64px;display:grid;gap:14px;max-width:720px"><div class="skel" style="height:44px;width:70%"></div><div class="skel"></div><div class="skel" style="height:260px;margin-top:20px"></div></div>`;
  try {
    const res = await fetch(`${API}/api/angles/${encodeURIComponent(SLUG)}`, authed());
    const j = await res.json();
    if (!res.ok) throw new Error(j.error || 'This page could not be loaded.');
    applyAccent(j.brand?.accent);
    if (!j.live) {
      app.innerHTML = `<div class="center"><div><h1>${esc(j.brand?.display_name || '')} creators</h1><p class="sub">This page is being set up. Check back soon.</p></div></div>`;
      return;
    }
    D = j;
    TILES = buildTiles();
    buildWinners();
    TAB = tabFrom(location.hash.slice(1)) || 'week';
    render();
    // ?idea=<id> (the call screen's script link) or #a=<id> (Locus's "See it on the link") opens that idea.
    const want = new URLSearchParams(location.search).get('idea') || (/^#a=([a-f0-9]{16})$/.exec(location.hash) || [])[1];
    const a = want && ideaById(want);
    if (a) openIdea(a);
  } catch (e) {
    app.innerHTML = `<div class="center"><div><h1>Page not found</h1><p class="sub">${esc(e.message)}</p></div></div>`;
  }
}
boot();
/* A link to another tab of the page that is already open (#winners from a Discord post) switches tabs. */
addEventListener('hashchange', () => { const h = tabFrom(location.hash.slice(1)); if (D && h && h !== TAB) { TAB = h; render(); scrollTo(0, 0); } });
})();
