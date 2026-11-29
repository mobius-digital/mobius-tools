/* Locus v6, Direction D: Ember Night. Home on SAMPLE data only (Northlake Golf, fake numbers that add up).
   Data only: plain titles, date range and source on every section, marks only for facts (goal, break-even, Now).
   Vanilla, no build step. Charts are inline SVG drawn here. Platform marks come from ../../icons.js BRAND_MARKS
   (Simple Icons, CC0). UI icons below are Tabler outline paths (MIT). */

import { BRAND_MARKS } from '../../icons.js';

const root = document.documentElement;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Tabler icons (MIT), outline, 24 box ---------- */
const T = {
  home: ['M5 12l-2 0l9 -9l9 9l-2 0', 'M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-7', 'M9 21v-6a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v6'],
  ads: ['M18 8a3 3 0 0 1 0 6', 'M10 8v11a1 1 0 0 1 -1 1h-1a1 1 0 0 1 -1 -1v-5', 'M12 8h0l4.524 -3.77a.9 .9 0 0 1 1.476 .692v12.156a.9 .9 0 0 1 -1.476 .692l-4.524 -3.77h-8a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 1 -1h8'],
  creative: ['M15 8h.01', 'M3 6a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v12a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3v-12z', 'M3 16l5 -5c.928 -.893 2.072 -.893 3 0l5 5', 'M14 14l1 -1c.928 -.893 2.072 -.893 3 0l3 3'],
  store: ['M3 21l18 0', 'M3 7v1a3 3 0 0 0 6 0v-1m0 1a3 3 0 0 0 6 0v-1m0 1a3 3 0 0 0 6 0v-1h-18l2 -4h14l2 4', 'M5 21l0 -10.15', 'M19 21l0 -10.15', 'M9 21v-4a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v4'],
  customers: ['M9 7m-4 0a4 4 0 1 0 8 0a4 4 0 1 0 -8 0', 'M3 21v-2a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4v2', 'M16 3.13a4 4 0 0 1 0 7.75', 'M21 21v-2a4 4 0 0 0 -3 -3.85'],
  plan: ['M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12z', 'M16 3v4', 'M8 3v4', 'M4 11h16', 'M11 15h1', 'M12 15v3'],
  reports: ['M9 5h-2a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-12a2 2 0 0 0 -2 -2h-2', 'M9 5a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2z', 'M9 17v-5', 'M12 17v-1', 'M15 17v-3'],
  changes: ['M12 8l0 4l2 2', 'M3.05 11a9 9 0 1 1 .5 4m-.5 5v-5h5'],
  bell: ['M10 5a2 2 0 1 1 4 0a7 7 0 0 1 4 6v3a4 4 0 0 0 2 3h-16a4 4 0 0 0 2 -3v-3a7 7 0 0 1 4 -6', 'M9 17v1a3 3 0 0 0 6 0v-1'],
  selector: ['M8 9l4 -4l4 4', 'M16 15l-4 4l-4 -4'],
  down: ['M6 9l6 6l6 -6'],
  left: ['M15 6l-6 6l6 6'],
  right: ['M9 6l6 6l-6 6'],
  layout: ['M5 4h4a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1v-6a1 1 0 0 1 1 -1', 'M5 16h4a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1v-2a1 1 0 0 1 1 -1', 'M15 12h4a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1v-6a1 1 0 0 1 1 -1', 'M15 4h4a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1v-2a1 1 0 0 1 1 -1'],
  grip: ['M9 5m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0', 'M9 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0', 'M9 19m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0', 'M15 5m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0', 'M15 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0', 'M15 19m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0'],
  up: ['M17 7l-10 10', 'M8 7l9 0l0 9'],
  trendUp: ['M3 17l6 -6l4 4l8 -8', 'M14 7l7 0l0 7'],
  trendDown: ['M3 7l6 6l4 -4l8 8', 'M21 10l0 7l-7 0'],
  calendar: ['M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12z', 'M16 3v4', 'M8 3v4', 'M4 11h16'],
  compare: ['M3 12l3 0', 'M12 3l0 3', 'M7.8 7.8l-2.2 -2.2', 'M16.2 7.8l2.2 -2.2', 'M7.8 16.2l-2.2 2.2', 'M12 12l9 3l-4 2l-2 4l-3 -9'],
  check: ['M5 12l5 5l10 -10'],
  sparkles: ['M16 18a2 2 0 0 1 2 2a2 2 0 0 1 2 -2a2 2 0 0 1 -2 -2a2 2 0 0 1 -2 2zm0 -12a2 2 0 0 1 2 2a2 2 0 0 1 2 -2a2 2 0 0 1 -2 -2a2 2 0 0 1 -2 2zm-7 12a6 6 0 0 1 6 -6a6 6 0 0 1 -6 -6a6 6 0 0 1 -6 6a6 6 0 0 1 6 6z'],
  undo: ['M9 14l-4 -4l4 -4', 'M5 10h11a4 4 0 1 1 0 8h-1'],
  flame: ['M12 10.941c2.333 -3.308 .167 -7.823 -1 -8.941c0 3.395 -2.235 5.299 -3.667 6.706c-1.43 1.408 -2.333 3.621 -2.333 5.588c0 3.704 3.134 6.706 7 6.706s7 -3.002 7 -6.706c0 -1.712 -1.232 -4.403 -2.333 -5.588c-2.084 3.353 -3.257 3.353 -4.667 2.235'],
  dots: ['M5 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0', 'M12 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0', 'M19 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0'],
  store2: ['M6 2l-3 4v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2 -2v-14l-3 -4z', 'M3 6h18', 'M16 10a4 4 0 0 1 -8 0'],
  mail: ['M3 7a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-10z', 'M3 7l9 6l9 -6'],
};
const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${T[n].map(d => `<path d="${d}"/>`).join('')}</svg>`;
const INK_MARK = new Set(['tiktok', 'x']);
const mark = slug => {
  const m = BRAND_MARKS[slug];
  return `<svg class="logo-mark" viewBox="0 0 24 24" role="img" aria-label="${m.title}"><title>${m.title}</title><path fill="${INK_MARK.has(slug) ? 'var(--ink)' : m.hex}" d="${m.d}"/></svg>`;
};
const letters = (t, name) => `<span class="lt" title="${name}">${t}</span>`;


const share = ['M6 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0', 'M18 6m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0', 'M18 18m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0', 'M8.7 10.7l6.6 -3.4', 'M8.7 13.3l6.6 3.4'];
Object.assign(T, {
  share,
  x: ['M18 6l-12 12', 'M6 6l12 12'],
  sliders: ['M4 6l8 0', 'M16 6l4 0', 'M14 6m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0', 'M4 12l2 0', 'M10 12l10 0', 'M8 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0', 'M4 18l11 0', 'M19 18l1 0', 'M17 18m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0'],
  copy: ['M7 9.667a2.667 2.667 0 0 1 2.667 -2.667h8.666a2.667 2.667 0 0 1 2.667 2.667v8.666a2.667 2.667 0 0 1 -2.667 2.667h-8.666a2.667 2.667 0 0 1 -2.667 -2.667z', 'M4.012 16.737a2.005 2.005 0 0 1 -1.012 -1.737v-10c0 -1.1 .9 -2 2 -2h10c.75 0 1.158 .385 1.5 1'],
  download: ['M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2', 'M7 11l5 5l5 -5', 'M12 4l0 12'],
  pdf: ['M14 3v4a1 1 0 0 0 1 1h4', 'M5 12v-7a2 2 0 0 1 2 -2h7l5 5v4', 'M5 18h1.5a1.5 1.5 0 0 0 0 -3h-1.5v6', 'M17 18h2', 'M20 15h-3v6', 'M11 15v6h1a2 2 0 0 0 2 -2v-2a2 2 0 0 0 -2 -2h-1z'],
});


/* ---------- formatting ---------- */
const money = (n, d = 2) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const money0 = n => money(Math.round(n), 0);
const k1 = n => n >= 1000 ? '$' + (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'K' : '$' + Math.round(n);
const k1d = n => '$' + (n / 1000).toFixed(1) + 'K';
const pct = (n, d = 0) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n * 100).toFixed(d) + '%';
const r2 = n => Math.round(n * 100) / 100;
const sum = a => a.reduce((x, y) => x + y, 0);
const hl = h => h === 0 ? '12a' : h < 12 ? h + 'a' : h === 12 ? '12p' : (h - 12) + 'p';
function fitTo(arr, target, fix) {
  const s = sum(arr);
  const out = arr.map(v => r2(v / s * target));
  out[fix] = r2(out[fix] + r2(target - sum(out)));
  return out;
}

/* ---------- the sample world: Sunday, Nov 29, through 2:14 PM ---------- */
const NOW_H = 14, NOW_MIN = 14;
const SALES_TODAY = 14443.62;
const PARTIAL = 548.60;                                  // the first 14 minutes of the 2 PM hour
const sales = [...fitTo([420, 260, 140, 96, 88, 174, 468, 812, 1186, 1402, 1538, 1706, 1824, 1968], SALES_TODAY - PARTIAL, 13), PARTIAL];
const LW_SAME_HOURS = r2(SALES_TODAY / 1.12);          // same hours last Sunday, so today reads +12%
const lwShape = [380, 240, 128, 90, 80, 150, 410, 720, 1050, 1260, 1390, 1540, 1650, 1780, 1810, 1720, 1640, 1590, 1660, 1720, 1480, 1120, 820, 560];
const lwK = LW_SAME_HOURS / (sum(lwShape.slice(0, 14)) + lwShape[14] * NOW_MIN / 60);
const lw = lwShape.map(v => r2(v * lwK));
const lwFull = sum(lw);
const AD_SPEND = 5210;
// a morning prospecting push: MER sits under goal from 6a and climbs back over it at 11a
const spend = fitTo([70, 46, 32, 26, 26, 84, 300, 440, 480, 440, 400, 380, 440, 500, 150], AD_SPEND, 13);
const merRun = []; { let cs = 0, cp = 0; for (let h = 0; h <= NOW_H; h++) { cs += sales[h]; cp += spend[h]; merRun.push(cs / cp); } }
const MER = SALES_TODAY / AD_SPEND;                      // 2.77x
const GOAL = 2.5, BE = 1.8;
const ORDERS = 211, NEWC = 96, NEWC_REV = 8388.10;
const AOV = SALES_TODAY / ORDERS, CPN = AD_SPEND / NEWC, NCMER = NEWC_REV / AD_SPEND;
const ordersH = fitTo(sales.map(v => v), ORDERS, 13).map(Math.round);
{ const d = ORDERS - sum(ordersH); ordersH[13] += d; }
const PROJ_DAY = Math.round(lwFull * 1.12 / 100) * 100;
/* last Sunday, same hours: every comparison on the page is worked out from these, never from a rounded percent */
const LW_SPEND = 5010, LW_NEWC = 89, LW_ORDERS = 194;
const LW_CPN = LW_SPEND / LW_NEWC, LW_AOV = LW_SAME_HOURS / LW_ORDERS, LW_MER = LW_SAME_HOURS / LW_SPEND;
const SESSIONS = 6840, LW_SESSIONS = 6510;                  // store sessions, same hours
const LW_NCMER = 1.53, NC_GOAL = 1.5;                         // last Sunday's new-customer MER (1.61 / 1.53 = +5%), its goal
const LW_PART = r2(lw[NOW_H] * NOW_MIN / 60);               // last Sunday 2:00 to 2:14
const LW_HOUR = r2(lw[NOW_H]);                               // last Sunday's whole 2 PM hour
/* where the lead came from: running gap to last Sunday by the end of each hour */

const SRC = [
  { id: 'meta', name: 'Meta', short: 'Meta', note: 'Facebook and Instagram', logo: mark('meta'), sw: 'sw-meta', spend: 3640, sales: 6880.40, newc: 52, goal: 1.8, d7: [2.1, 1.7, 1.9, 2.2, 1.6, 1.8, 1.89] },
  { id: 'google', name: 'Google Ads', short: 'Google', note: 'Search and Shopping', logo: mark('googleads'), sw: 'sw-google', spend: 1120, sales: 2914.20, newc: 21, goal: 2.2, d7: [2.4, 2.7, 2.2, 2.5, 2.9, 2.3, 2.60] },
  { id: 'tiktok', name: 'TikTok', short: 'TikTok', note: 'Spark ads', logo: mark('tiktok'), sw: 'sw-tiktok', spend: 380, sales: 612.80, newc: 8, goal: 1.6, d7: [1.2, 1.5, 1.1, 1.7, 1.4, 1.3, 1.61] },
  { id: 'email', name: 'Email and SMS', short: 'Email', note: 'Klaviyo, no ad spend', logo: letters('K', 'Klaviyo'), sw: 'sw-email', spend: 0, sales: 1986.30, newc: 4, d7s: [1210, 1880, 940, 2410, 1320, 1650, 1986] },
  { id: 'other', name: 'Other paid', short: 'Other', note: 'Creator fees and other costs we enter', logo: ic('dots', 'sm'), sw: 'sw-other', spend: 70, sales: 0, newc: 0 },
];
const CREDITED = r2(sum(SRC.map(s => s.sales)));
const REST = r2(SALES_TODAY - CREDITED);
const REST_NEWC = NEWC - sum(SRC.map(s => s.newc));
const DIRECT = { id: 'direct', name: 'Direct, organic', short: 'Direct', note: 'Not credited to a channel', logo: mark('shopify'), sw: 'sw-rest', spend: 0, sales: REST, newc: REST_NEWC, d7s: [1720, 2140, 1610, 2380, 1890, 2010, REST], rest: true };
const ALL_SRC = [...SRC, DIRECT];
console.assert(sum(SRC.map(s => s.spend)) === AD_SPEND, 'spend adds up');
console.assert(Math.abs(sum(sales) - SALES_TODAY) < .005, 'hours add up');
console.assert(Math.abs(sum(spend) - AD_SPEND) < .005, 'hourly spend adds up');

/* November: 28 finished days plus today, adding up to month to date */
const cumNew = [0, 1, 1, 1, 1, 2, 5, 11, 19, 30, 42, 55, 68, 82, 96];
const cumNewLw = [0, 1, 1, 1, 1, 2, 4, 9, 17, 27, 38, 50, 62, 75, 89];
const MTD = 386240, PLAN = 400000, PLAN_DAY = PLAN / 30;
const NOV30_FC = 21000;                                  // Cyber Week opens Monday; forecast, above the $13.3K plan pace
const PROJ = Math.round(MTD + (PROJ_DAY - SALES_TODAY) + NOV30_FC);   // 386,240 + 17,556 left today + 21,000 = 424,796, rounded the same way as its parts
const monthDays = [...fitTo([9.1, 10.4, 11.2, 10.8, 12.9, 15.8, 14.2, 9.8, 10.6, 11.0, 11.9, 12.3, 16.1, 14.9, 10.2, 11.4, 12.0, 12.8, 13.4, 17.2, 16.0, 12.1, 13.6, 14.4, 15.8, 18.9, 24.6, 21.3], MTD - SALES_TODAY, 26), SALES_TODAY];
const BF_I = 26;                                         // Nov 27, Black Friday
console.assert(Math.abs(sum(monthDays) - MTD) < .01, 'month adds up');

/* ---------- SVG helpers ---------- */
function smooth(pts, t = .18) {
  if (pts.length < 2) return '';
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) * t, p1[1] + (p2[1] - p0[1]) * t];
    const c2 = [p2[0] - (p3[0] - p1[0]) * t, p2[1] - (p3[1] - p1[1]) * t];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}
const DEFS = () => `
  <linearGradient id="emberBar" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#C93D00"/><stop offset="1" stop-color="#FF9440"/></linearGradient>
  <linearGradient id="locusGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF7A1A"/><stop offset="1" stop-color="#FF4D00"/></linearGradient>
  <linearGradient id="locusGradH" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FF7A1A"/><stop offset="1" stop-color="#FF4D00"/></linearGradient>
  <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF7A1A" stop-opacity=".28"/><stop offset="1" stop-color="#FF7A1A" stop-opacity="0"/></linearGradient>
  <filter id="dotGlow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="lineGlow" x="-10%" y="-50%" width="120%" height="200%"><feGaussianBlur stdDeviation="4"/></filter>
  <filter id="segGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;

/* a fact mark: a dashed line and a small label at its right end (goal, break-even). No callouts. */
function factLine(y, x1, x2, label, cls, dy = -5, dx = 0) {
  return `<line class="fact-ln ${cls}" x1="${x1}" x2="${x2}" y1="${y}" y2="${y}"/>
    <text class="fact-lb fact-lb-bg ${cls}" x="${x2 + dx}" y="${y + dy}" text-anchor="end">${label}</text><text class="fact-lb ${cls}" x="${x2 + dx}" y="${y + dy}" text-anchor="end">${label}</text>`;
}

/* ---------- the hero chart: dot pillars per hour + running MER. Marks are facts only: goal, break-even, Now ---------- */
function pillars({ uid = 'D', W, padL = 40, padR = 22, padT = 30, padB = 26, pitch = 10.4, r = 3.9, rows = 26, phone = false }) {
  const plotW = W - padL - padR, colW = plotW / 24, plotH = rows * pitch, H = padT + plotH + padB;
  const base = padT + plotH;
  const cx = h => padL + colW * (h + .5);
  const cy = i => base - pitch * (i + .5);
  /* two scales that share one grid: $500 of sales per hour on the left = 1x MER on the right,
     so the goal (2.5x) and break-even (1.8x) lines are read on the MER axis they belong to */
  const MER_STEP = 500;
  const merY = m => base - (m * MER_STEP / 100) * pitch;
  const lit = sales.map(v => Math.round(v / 100));
  let s = `<svg viewBox="0 0 ${W} ${H.toFixed(0)}" role="img" aria-label="Sales by hour, Sunday Nov 29 through 2:14 PM, one dot per $100 on the left axis, last Sunday as a dashed step line, store MER on the right axis with goal ${GOAL}x and break-even ${BE}x"><defs>
    <linearGradient id="emberV${uid}" gradientUnits="userSpaceOnUse" x1="0" y1="${base}" x2="0" y2="${padT + plotH * .1}"><stop offset="0" stop-color="#7A2604"/><stop offset=".45" stop-color="#E05000"/><stop offset="1" stop-color="#FFA060"/></linearGradient></defs>`;
  const xr = W - padR;
  for (const m of phone ? [2, 4] : [1, 2, 3, 4]) {
    const v = m * MER_STEP, y = base - (v / 100) * pitch;
    s += `<line class="gl" x1="${padL - 6}" x2="${xr}" y1="${y}" y2="${y}" opacity=".5"/>`;
    s += `<text class="ax" x="${padL - (phone ? 6 : 10)}" y="${y + 3.5}" text-anchor="end">${k1(v)}</text>`;
    s += `<line class="ax2-tk" x1="${xr}" x2="${xr + 4}" y1="${y}" y2="${y}"/><text class="ax ax2" x="${xr + (phone ? 6 : 8)}" y="${y + 3.5}">${m}x</text>`;
  }
  s += `<line class="ax2-ln" x1="${xr}" x2="${xr}" y1="${padT - 4}" y2="${base}"/>`;
  for (let h = 0; h < 24; h++) {
    const cur = h === NOW_H, fut = h > NOW_H;
    let g = `<g class="col${cur ? ' cur' : ''}" data-h="${h}"><rect class="colbg" x="${cx(h) - colW / 2 + 1}" y="${padT - 6}" width="${colW - 2}" height="${plotH + 10}" rx="8"/>`;
    const n = fut ? 0 : lit[h];
    for (let i = 0; i < rows; i++) {
      const x = cx(h).toFixed(1), y = cy(i).toFixed(1);
      if (i < n) {
        const delay = h * 26 + i * 14;
        const top = cur && i === n - 1;
        g += `<circle class="${cur ? 'd-now' : 'd-lit'} d-in${top ? ' d-top' : ''}" style="--d:${delay}ms"${cur ? '' : ` fill="url(#emberV${uid})"`} cx="${x}" cy="${y}" r="${r}"/>`;
      } else {
        g += `<circle class="d-off" cx="${x}" cy="${y}" r="${r * .62}"/>`;
      }
    }
    g += `<rect class="hit" x="${cx(h) - colW / 2}" y="0" width="${colW}" height="${H}"/></g>`;
    s += g;
  }
  // last Sunday, Nov 22: one dashed step per hour on the same $ scale (the 2 PM step is its whole hour)
  { let d = ''; for (let h = 0; h < 24; h++) { const y = (base - lw[h] / 100 * pitch).toFixed(1), x0 = (cx(h) - colW / 2).toFixed(1), x1 = (cx(h) + colW / 2).toFixed(1); d += (h ? ` L${x0},${y}` : `M${x0},${y}`) + ` L${x1},${y}`; }
    s += `<path class="lw-ln" d="${d}"/>`; }
  s += `<text class="ax ax1-h" x="0" y="${padT - (phone ? 8 : 12)}">${phone ? 'Sales $' : 'Sales ($, per hour)'}</text>`;
  s += `<text class="ax ax2 ax2-h" x="${W}" y="${padT - (phone ? 8 : 12)}" text-anchor="end">${phone ? 'MER' : 'Store MER (x)'}</text>`;
  s += factLine(merY(GOAL), padL - 6, xr, `${phone ? 'Goal' : 'MER goal'} ${GOAL}x`, 'go', -5, phone ? 0 : -6);
  s += factLine(merY(BE), padL - 6, xr, `Break-even ${BE}x`, 'be', 12, phone ? 0 : -6);
  // MER, drawn from 6a when the ads ramp (before that a handful of orders makes the ratio meaningless)
  const pts = merRun.map((m, h) => [cx(h), merY(m)]).slice(6);
  const path = smooth(pts);
  s += `<path class="mer-glow draw" d="${path}"/><path class="mer-ln draw" d="${path}"/>`;
  const e = pts[pts.length - 1];
  s += `<circle cx="${e[0]}" cy="${e[1]}" r="4.2" class="mer-end d-top"/>`;
  s += `<text class="goal-tx mer-tx" x="${e[0] + (phone ? 6 : 9)}" y="${e[1] - (phone ? 6 : 8)}">${MER.toFixed(2)}x${phone ? '' : ' MER'}</text>`;
  for (let h = 0; h < 24; h += phone ? 6 : 3) {
    if (Math.abs(h - NOW_H) < (phone ? 2 : 1)) continue;
    s += `<text class="ax" x="${cx(h)}" y="${H - 6}" text-anchor="middle">${hl(h)}</text>`;
  }
  s += `<text class="ax now" x="${cx(NOW_H)}" y="${H - 6}" text-anchor="middle">Now</text>`;
  s += '</svg>';
  return { svg: s, W, H, cx, cy, lit, colW, base };
}

function tipHTML(h) {
  const cur = h === NOW_H, fut = h > NOW_H;
  const lab = (h % 12 || 12) + (h < 12 ? ' AM' : ' PM');
  if (fut) return `<div class="t1">${lab} · not yet</div><div class="t2">${money0(lw[h])}</div><div class="t3">Last Sun, Nov 22</div>`;
  const [w, c] = money(sales[h]).split('.');
  const lines = cur
    ? `<div class="t3">Last Sun by 2:14 <b>${money0(LW_PART)}</b></div><div class="t3">Last Sun, whole hour <b>${money0(LW_HOUR)}</b></div>`
    : `<div class="t3">Last Sun <b>${money0(lw[h])}</b></div>`;
  return `<div class="t1"><i></i>${lab}${cur ? ' · first 14 min' : ''}</div>
    <div class="t2">${w}<small>.${c}</small></div>${lines}<div class="t3">Running MER <b>${merRun[h].toFixed(2)}x</b></div>`;
}

function wireChart(wrap, geo, phoneMode = false) {
  if (!wrap) return;
  const svg = wrap.querySelector('svg'), tip = wrap.querySelector('.tip');
  const place = h => {
    const W = svg.getBoundingClientRect().width, scale = W / geo.W;
    const n = h > NOW_H ? Math.round(lw[h] / 100) : geo.lit[h];
    const colX = geo.cx(h) * scale, off = geo.colW * scale * .5 + 8;
    const right = colX + off + 168 < W;
    const topY = geo.cy(Math.max(n, 1) - 1) * scale;
    const yC = Math.min((geo.base - 52) * scale, Math.max(90, topY + 18));
    tip.className = 'tip ' + (right ? 'right' : 'left');
    tip.innerHTML = tipHTML(h);
    tip.style.left = (right ? colX + off : colX - off) + 'px'; tip.style.top = yC + 'px';
    svg.querySelectorAll('.col.on').forEach(c => c.classList.remove('on'));
    svg.querySelector(`.col[data-h="${h}"]`).classList.add('on');
  };
  svg.querySelectorAll('.col').forEach(c => c.addEventListener('mouseenter', () => { svg.classList.add('focus'); place(+c.dataset.h); }));
  svg.addEventListener('mouseleave', () => { svg.classList.remove('focus'); place(NOW_H); svg.querySelector('.col.on')?.classList.remove('on'); });
  place(NOW_H);
  svg.querySelector('.col.on')?.classList.remove('on');
  // at rest the tooltip is hidden: the hero already says the number, and the future hours stay readable
  tip.style.opacity = 0;
  svg.addEventListener('pointerdown', () => { tip.style.opacity = 1; });
  svg.querySelectorAll('.col').forEach(c => c.addEventListener('mouseenter', () => { tip.style.opacity = 1; }));
  svg.addEventListener('mouseleave', () => { tip.style.opacity = 0; });
  addEventListener('resize', () => place(NOW_H));
}

/* ---------- November by day against the plan pace. Marks: plan line and Now only ---------- */
function paceChart({ W = 560, H = 196 } = {}) {
  const padT = 22, padB = 20, n = monthDays.length, gap = 3;
  const max = Math.max(...monthDays) * 1.04, plotH = H - padT - padB, base = padT + plotH;
  const bw = (W - gap * (n - 1)) / n, X = i => i * (bw + gap), Y = v => base - v / max * plotH;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="November store sales by day, Nov 1 to 29, against the plan pace of ${k1d(PLAN_DAY)} a day"><defs>
    <linearGradient id="pbGrad" gradientUnits="userSpaceOnUse" x1="0" y1="${base}" x2="0" y2="${padT}"><stop offset="0" stop-color="#FF7A1A" stop-opacity=".30"/><stop offset="1" stop-color="#FF7A1A" stop-opacity=".62"/></linearGradient>
    <linearGradient id="pbGradL" gradientUnits="userSpaceOnUse" x1="0" y1="${base}" x2="0" y2="${padT}"><stop offset="0" stop-color="#FF4D00" stop-opacity=".72"/><stop offset="1" stop-color="#FF7A1A" stop-opacity=".82"/></linearGradient>
    <linearGradient id="pbNow" gradientUnits="userSpaceOnUse" x1="0" y1="${base}" x2="0" y2="${padT}"><stop offset="0" stop-color="#FF4D00"/><stop offset="1" stop-color="#FF7A1A"/></linearGradient></defs>
    <line class="pl-base" x1="0" x2="${W}" y1="${base + .5}" y2="${base + .5}"/>`;
  for (const v of [10000, 20000]) { const y = Y(v); s += `<line class="pl-gl" x1="0" x2="${W}" y1="${y}" y2="${y}"/>`; }
  monthDays.forEach((v, i) => {
    s += `<rect class="${i === n - 1 ? 'pb-now' : 'pb'}" x="${X(i).toFixed(1)}" y="${Y(v).toFixed(1)}" width="${bw.toFixed(1)}" height="${(base - Y(v)).toFixed(1)}" rx="2"><title>Nov ${i + 1}: ${money0(v)}</title></rect>`;
  });
  const py = Y(PLAN_DAY);
  s += `<line class="pl-ln" x1="0" x2="${W}" y1="${py}" y2="${py}"/>`;
  for (const v of [10000, 20000]) { const y = Y(v); s += `<text class="pl-ax pl-tx-bg" x="2" y="${y - 4}">${k1(v)}</text><text class="pl-ax" x="2" y="${y - 4}">${k1(v)}</text>`; }
  for (const [i, l] of [[0, 'Nov 1'], [14, 'Nov 15']]) s += `<text class="pl-ax" x="${X(i) + (i ? bw / 2 : 0)}" y="${H - 4}" text-anchor="${i === 0 ? 'start' : 'middle'}">${l}</text>`;
  s += `<text class="pl-ax now" x="${W}" y="${H - 4}" text-anchor="end">Today</text>`;
  return s + '</svg>';
}

/* ---------- tile charts ---------- */
function bars(vals, { w = 200, h = 54, hi = vals.length - 1, gap = 3, mark: mk } = {}) {
  const max = Math.max(...vals), bw = (w - gap * (vals.length - 1)) / vals.length;
  let s = `<svg viewBox="0 0 ${w} ${h + (mk ? 18 : 0)}">`;
  const off = mk ? 18 : 0;
  s += vals.map((v, i) => { const bh = Math.max(3, v / max * h); return `<rect class="${i === hi ? 'bar-now' : 'bar-dim'}" x="${(i * (bw + gap)).toFixed(1)}" y="${(off + h - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="${Math.min(3, bw / 2)}"/>`; }).join('');
  if (mk) { const x = mk.i * (bw + gap) + bw / 2; s += `<line class="note-ln" x1="${x}" x2="${x}" y1="12" y2="${off + h}"/><text class="mini-note" x="${x - 4}" y="10" text-anchor="end">${mk.t}</text>`; }
  return s + '</svg>';
}
function spark(vals, { w = 200, h = 54, ghost, goal, goalLabel, min, max, area = true, endDot = true, endLabel } = {}) {
  const all = [...vals, ...(ghost || []), ...(goal != null ? [goal] : [])];
  const lo = min ?? Math.min(...all), hi = max ?? Math.max(...all);
  const n = Math.max(vals.length, ghost?.length || 0);
  const X = i => i / (n - 1) * w, Y = v => h - 4 - (v - lo) / (hi - lo || 1) * (h - 10);
  const p = vals.map((v, i) => [X(i), Y(v)]);
  const d = smooth(p, .16);
  let s = `<svg viewBox="0 0 ${w} ${h}">`;
  if (goal != null) s += `<line class="goal-h" x1="0" x2="${w}" y1="${Y(goal)}" y2="${Y(goal)}"/><text class="goal-h-tx" x="0" y="${Y(goal) - 4}">${goalLabel}</text>`;
  if (ghost) s += `<path class="ghost" d="${smooth(ghost.map((v, i) => [X(i), Y(v)]), .16)}"/>`;
  if (area) s += `<path class="spark-area" d="${d} L${p[p.length - 1][0]},${h} L0,${h} Z"/>`;
  s += `<path class="spark" d="${d}"/>`;
  if (endDot) { const e = p[p.length - 1]; s += `<circle class="end-dot" cx="${e[0]}" cy="${e[1]}" r="3.6"/>`; }
  if (endLabel && ghost) { const e = p[p.length - 1], g = ghost[ghost.length - 1]; s += `<text class="mini-note" x="${e[0] - 8}" y="${e[1] + 2}" text-anchor="end">${endLabel}</text><text class="goal-h-tx" x="${e[0] - 8}" y="${Y(g) + 14}" text-anchor="end">Last Sun ${g}</text>`; }
  return s + '</svg>';
}

/* ---------- pieces ---------- */
const delta = (v, good) => `<span class="delta ${good === null ? 'flat' : good ? 'up' : 'down'}">${ic(v >= 0 ? 'trendUp' : 'trendDown')}${pct(v, 0)}</span>`;
const bigMoney = (n, id) => { const [w, c] = money(n).slice(1).split('.'); return `<div class="big num"><span class="cur">$</span><span class="whole-wrap"><span class="whole" ${id ? `id="${id}"` : ''} data-to="${n}">${w}</span><i class="whole-ul" aria-hidden="true"></i></span><span class="cents">.${c}</span></div>`; };
const grip = `<button class="grip" aria-label="Move tile">${ic('grip', 'sm')}</button>`;
const split2 = n => money(n).slice(1).split('.');

/* every section says what it is, when, and where the numbers come from, so a screenshot of it reads on its own */
const TODAY = 'Sun, Nov 29, 12 AM to 2:14 PM';
const shareBtn = (id, label) => `<button class="sx-share" data-shr="${id}" data-shr-name="${label}" aria-haspopup="menu" aria-expanded="false" aria-label="Share ${label}">${ic('share', 'sm')}</button>`;
function secHead(title, meta, { id, tag = 'h2', right = '' } = {}) {
  return `<header class="sx"><div class="sx-t"><${tag} class="sx-h">${title}</${tag}><p class="sx-m">${meta}</p></div><div class="sx-r">${right}${id ? shareBtn(id, title) : ''}</div></header>`;
}
const src = t => `<span class="sx-src">${t}</span>`;

function kpisHTML() {
  const cs = [], co = [], cp = []; { let a = 0, b = 0, c = 0; for (let h = 0; h <= NOW_H; h++) { a += sales[h]; b += ordersH[h]; c += spend[h]; cs.push(a); co.push(b); cp.push(c); } }
  const from = 6, w = 270, h = 40;
  const sess = fitTo(sales.map(v => v + 40), SESSIONS, 13).map(Math.round); { const d = SESSIONS - sum(sess); sess[13] += d; }
  const csess = []; { let a = 0; for (let i = 0; i <= NOW_H; i++) { a += sess[i]; csess.push(a); } }
  const cvRun = co.map((v, i) => v / Math.max(1, csess[i]) * 100).slice(from);
  const aovRun = cs.map((v, i) => v / Math.max(1, co[i])).slice(from);
  const ncRun = cp.map((v, i) => (NEWC_REV * cumNew[i] / NEWC) / v).slice(from);
  const opt = { w, h, area: false };
  const CV = ORDERS / SESSIONS * 100, LW_CV = LW_ORDERS / LW_SESSIONS * 100;
  const c = [
    ['Conversion rate', `${CV.toFixed(2)}<small>%</small>`, delta(CV / LW_CV - 1, true), `${ORDERS} orders / ${SESSIONS.toLocaleString('en-US')} sessions`, 'Shopify, orders / sessions', spark(cvRun, { ...opt, goal: LW_CV, goalLabel: `Last Sun ${LW_CV.toFixed(2)}%` })],
    ['Orders', `${ORDERS}`, delta(ORDERS / LW_ORDERS - 1, true), `Last Sun ${LW_ORDERS}`, 'Shopify, paid orders, by hour', dotRow(ordersH, { w, h })],
    ['AOV', `$${split2(AOV)[0]}<small>.${split2(AOV)[1]}</small>`, delta(AOV / LW_AOV - 1, true), `Last Sun ${money(LW_AOV)}`, 'Store sales / orders', spark(aovRun, { ...opt, goal: LW_AOV, goalLabel: `Last Sun ${money(LW_AOV)}` })],
    ['New-customer MER', `${NCMER.toFixed(2)}<small>x</small>`, delta(NCMER / LW_NCMER - 1, true), `New-customer sales ${money0(NEWC_REV)}`, 'New-customer sales / ad spend', spark(ncRun, { ...opt, goal: NC_GOAL, goalLabel: `Goal ${NC_GOAL}x` })],
  ];
  return c.map(([l, v, d, note, how, viz]) => `<article class="card kpi lift">${grip}<div class="k-top"><h3>${l}</h3>${d}</div><div class="k-v num">${v}</div><div class="k-note">${note}</div><div class="k-viz">${viz}</div><div class="k-how">${how} · 12a to now</div></article>`).join('');
}
function dotRow(vals, { w = 270, h = 28 } = {}) {
  const pitch = w / 24, r = Math.min(pitch * .3, 2.3), rows = Math.max(3, Math.floor(h / (r * 2 + 1.8)));
  const per = Math.ceil(Math.max(...vals) / rows), step = h / rows;
  let s = `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">`;
  for (let i = 0; i < 24; i++) {
    const x = (pitch * (i + .5)).toFixed(1), n = i <= NOW_H ? Math.max(1, Math.round(vals[i] / per)) : 0;
    for (let j = 0; j < rows; j++) {
      const y = (h - step * (j + .5)).toFixed(1);
      const cls = j < n ? (i === NOW_H ? 'kd-now' : 'kd-lit') : 'kd-off';
      s += `<circle class="${cls}" cx="${x}" cy="${y}" r="${j < n ? r : r * .7}"/>`;
    }
  }
  return s + '</svg>';
}

/* ---------- MER: one number, one precise bar, three references (Linear, not a dial) ---------- */
function merBar(w = 360) {
  const H = 46, y = 22, X = v => Math.min(v, 4) / 4 * w;
  let s = `<svg viewBox="0 0 ${w} ${H}" role="img" aria-label="Store MER ${MER.toFixed(2)}x on a 0 to 4x scale, break-even ${BE}x, goal ${GOAL}x">`;
  s += `<rect class="mb-track" x="0" y="${y - 4}" width="${w}" height="8" rx="4"/>`;
  s += `<rect class="mb-loss" x="0" y="${y - 4}" width="${X(BE)}" height="8" rx="4"/>`;
  s += `<rect class="mb-fill" x="0" y="${y - 4}" width="${X(MER)}" height="8" rx="4"/>`;
  s += `<circle class="mb-end" cx="${X(MER)}" cy="${y}" r="5.5"/>`;
  for (const [v, l, cls] of [[BE, `Break-even ${BE}x`, 'be'], [GOAL, `Goal ${GOAL}x`, 'go']]) {
    s += `<line class="mb-tk ${cls}" x1="${X(v)}" x2="${X(v)}" y1="${y - 9}" y2="${y + 9}"/>`;
    s += `<text class="mb-lab ${cls}" x="${X(v)}" y="${cls === 'be' ? y - 13 : y - 13}" text-anchor="${cls === 'be' ? 'end' : 'start'}" dx="${cls === 'be' ? -2 : 2}">${l}</text>`;
  }
  s += `<text class="mb-ax" x="0" y="${H - 2}">0x</text><text class="mb-ax" x="${w}" y="${H - 2}" text-anchor="end">4x</text>`;
  return s + '</svg>';
}
/* the last seven full days plus today so far, one bar per day, goal and break-even as hairlines */
/* Nov 22 to 28: each day's store sales come from the month series, spend is set so the day reads its MER.
   Every window figure is total sales / total spend, never an average of daily ratios */
const MER_WEEK_DAY = [2.21, 2.52, 2.38, 2.61, 2.40, 2.70, 2.54];
const WEEK_SALES = monthDays.slice(21, 28);
const WEEK_SPEND = WEEK_SALES.map((v, i) => Math.round(v / MER_WEEK_DAY[i]));
const MER_WEEK = WEEK_SALES.map((v, i) => v / WEEK_SPEND[i]);
const WEEK_MER = sum(WEEK_SALES) / sum(WEEK_SPEND);
const MTD_SPEND = 148000;                                       // Nov 1 to 29, 2:14 PM, all ad spend
const MTD_MER = MTD / MTD_SPEND;
function merWeek(w = 360, h = 84) {
  const vals = [...MER_WEEK, MER], n = vals.length, gap = 9, top = 2, lab = 30, plotH = h - lab - top, max = 3.0;
  const bw = (w - gap * (n - 1)) / n, base = top + plotH, Y = v => base - v / max * plotH;
  const days = ['Su 22', 'Mo 23', 'Tu 24', 'We 25', 'Th 26', 'Fr 27', 'Sa 28', 'Today'];
  let s = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Store MER by day, Nov 22 to 28 and today so far, goal ${GOAL}x, break-even ${BE}x">`;
  s += `<line class="mw-go" x1="0" x2="${w}" y1="${Y(GOAL)}" y2="${Y(GOAL)}"/><line class="mw-be" x1="0" x2="${w}" y1="${Y(BE)}" y2="${Y(BE)}"/>`;
  vals.forEach((v, i) => {
    const x = i * (bw + gap), cur = i === n - 1, mx = (x + bw / 2).toFixed(1);
    s += `<rect class="${cur ? 'mw-now' : 'mw-b'}" x="${x.toFixed(1)}" y="${Y(v).toFixed(1)}" width="${bw.toFixed(1)}" height="${(base - Y(v)).toFixed(1)}" rx="2"><title>${cur ? 'Today so far' : 'Nov ' + (22 + i)}: ${v.toFixed(2)}x</title></rect>`;
    // value and day sit under the baseline, so no label ever crosses the goal or break-even line
    s += `<text class="mw-v${cur ? ' now' : ''}" x="${mx}" y="${base + 13}" text-anchor="middle">${v.toFixed(2)}</text>`;
    s += `<text class="mb-ax${cur ? ' now' : ''}" x="${mx}" y="${h - 2}" text-anchor="middle">${days[i]}</text>`;
  });
  s += `<line class="mw-base" x1="0" x2="${w}" y1="${base + .5}" y2="${base + .5}"/>`;
  return s + '</svg>';
}
function gaugeCard(cls = '') {
  return `<article class="card mer-card flat ${cls}">
    ${secHead('Store MER', `${TODAY} · ${src('Store sales / all ad spend')}`, { id: 'mer' })}
    <div class="mc-v"><span class="num">${MER.toFixed(2)}<small>x</small></span>${delta(MER / LW_MER - 1, true)}<span class="basis">Last Sun ${LW_MER.toFixed(2)}x</span></div>
    <div class="mc-bar">${merBar()}</div>
    <div class="mc-wk"><div class="mc-wk-h"><span>By day, Nov 22 to 28 and today</span><span>Lines at ${GOAL}x and ${BE}x</span></div>${merWeek()}</div>
    <dl class="mc-row"><div><dt>Nov 1 to 29</dt><dd class="num">${MTD_MER.toFixed(2)}x</dd></div><div><dt>Nov 22 to 28</dt><dd class="num">${WEEK_MER.toFixed(2)}x</dd></div><div><dt>Today so far</dt><dd class="num">${MER.toFixed(2)}x</dd></div></dl>
  </article>`;
}

function paceCard(cls = '', chart = {}) {
  const sc = PROJ * 1.02;
  return `<article class="card pace-card ${cls}">
    <div class="pc-head">${secHead('November pace', `Nov 1 to Nov 29, 2:14 PM · ${src('Shopify, net of tax · plan from Plan')}`, { id: 'pace' })}</div>
    <div class="pc-l">
      <div class="pc-top">
        <span class="pc-k">Month to date</span>
        <div class="pc-v num grad-t">${money0(MTD)}</div>
        <div class="pc-sub"><b>${Math.round(MTD / PLAN * 100)}%</b> of ${money0(PLAN)} plan</div>
        <div class="pc-left">Left: rest of Nov 29 and Nov 30</div>
      </div>
      <div class="pc-bot">
        <div class="pace-bar"><i class="fill" style="width:${MTD / sc * 100}%"></i><i class="proj" style="left:${MTD / sc * 100}%;width:${(PROJ - MTD) / sc * 100}%"></i><i class="tick" style="left:${PLAN / sc * 100}%"></i></div>
        <div class="pace-scale"><span><i class="ps-sw f"></i>So far</span><span><i class="ps-sw p"></i>Forecast</span><span><i class="ps-sw t"></i>Plan ${k1(PLAN)}</span></div>
      </div>
    </div>
    <div class="pc-r"><div class="pc-leg"><span><i class="pb-sw"></i>Store sales by day, $</span><span><i class="pl-sw"></i>Plan pace ${k1d(PLAN_DAY)} a day</span></div>${paceChart({ H: 178, ...chart })}</div>
    <dl class="pc-how">
      <div><dt>So far</dt><dd class="num">${money0(MTD)}</dd></div>
      <div><dt>Rest of Nov 29, forecast</dt><dd class="num">+${money0(PROJ_DAY - SALES_TODAY)}</dd></div>
      <div><dt>Nov 30, forecast</dt><dd class="num">+${money0(NOV30_FC)}</dd></div>
      <div><dt>November, forecast</dt><dd class="num et">${money0(PROJ)}</dd></div>
    </dl>
  </article>`;
}

let THUMB_N = 0;
function thumbArt(k, w = 64, h = 80) {
  const P = [['#3A2A1E', '#C46A2C', '#F2C59A'], ['#1F2A22', '#4F7A52', '#D9E4C8'], ['#2A2220', '#8C5A44', '#F0D2BC']][k];
  const id = 'th' + k + '_' + (++THUMB_N);
  return `<svg class="thumb" viewBox="0 0 ${w} ${h}" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P[1]}"/><stop offset="1" stop-color="${P[0]}"/></linearGradient></defs>
    <rect width="${w}" height="${h}" rx="8" fill="url(#${id})"/>
    ${k === 0 ? `<rect x="0" y="${h * .62}" width="${w}" height="${h * .38}" fill="${P[0]}" opacity=".7"/><circle cx="${w * .7}" cy="${h * .28}" r="${w * .12}" fill="${P[2]}" opacity=".85"/><path d="M${w * .2} ${h * .62} l${w * .16} -${h * .3} l${w * .05} ${h * .3}z" fill="${P[2]}" opacity=".55"/>`
      : k === 1 ? `<circle cx="${w * .5}" cy="${h * .36}" r="${w * .16}" fill="${P[2]}" opacity=".7"/><rect x="${w * .28}" y="${h * .52}" width="${w * .44}" height="${h * .48}" rx="${w * .2}" fill="${P[2]}" opacity=".45"/>`
      : `<rect x="${w * .18}" y="${h * .42}" width="${w * .64}" height="${h * .4}" rx="4" fill="${P[2]}" opacity=".6"/><path d="M${w * .18} ${h * .42} l${w * .32} -${h * .14} l${w * .32} ${h * .14}" fill="${P[2]}" opacity=".35"/>`}
    <circle cx="${w / 2}" cy="${h / 2}" r="11" fill="rgba(0,0,0,.45)"/><path d="M${w / 2 - 3} ${h / 2 - 5}v10l8 -5z" fill="#fff"/>
    <rect x="5" y="${h - 15}" width="24" height="10" rx="3" fill="rgba(0,0,0,.55)"/><text x="17" y="${h - 7.5}" text-anchor="middle" font-size="6.5" fill="#fff" font-family="Onest">0:15</text></svg>`;
}

function axisFoot(w, h) {
  return `<line class="t-base" x1="0" x2="${w}" y1="${h + .5}" y2="${h + .5}"/><text class="ax" x="0" y="${h + 13}">12a</text><text class="ax now" x="${w}" y="${h + 13}" text-anchor="end">Now</text>`;
}
/* slim finished charts: the hero already carries the big hourly picture */
const yGrid = (w, Y, ticks, fmt) => ticks.map(t => `<line class="t-gl" x1="0" x2="${w}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}"/><text class="ax t-ax" x="0" y="${(Y(t) - 4).toFixed(1)}">${fmt(t)}</text>`).join('');
function tileSpend(w = 260, h = 150) {
  const vals = spend.slice(0, NOW_H), n = vals.length, max = Math.max(...vals) * 1.12;
  const X = i => i / (n - 1) * w, Y = v => h - v / max * h;
  const p = vals.map((v, i) => [X(i), Y(v)]), d = smooth(p, .16), e = p[n - 1];
  return `<svg viewBox="0 0 ${w} ${h + 15}" role="img" aria-label="Ad spend by hour, 12 AM to 2 PM">${yGrid(w, Y, [300, 600], v => '$' + v)}<path class="q-area" d="${d} L${w},${h} L0,${h} Z"/><path class="q-ln" d="${d}"/><circle class="end-dot" cx="${e[0]}" cy="${e[1]}" r="3.4"/>${axisFoot(w, h)}</svg>`;
}
function tileNew(w = 260, h = 150) {
  const n = cumNew.length, max = 110;
  const X = i => i / (n - 1) * w, Y = v => h - v / max * h;
  const p = cumNew.map((v, i) => [X(i), Y(v)]), g = cumNewLw.map((v, i) => [X(i), Y(v)]);
  const d = smooth(p, .16), e = p[n - 1];
  return `<svg viewBox="0 0 ${w} ${h + 15}" role="img" aria-label="New customers through the day, today against last Sunday">${yGrid(w, Y, [50, 100], v => v)}<path class="q-area" d="${d} L${w},${h} L0,${h} Z"/><path class="ghost" d="${smooth(g, .16)}"/><path class="q-ln" d="${d}"/><circle class="end-dot" cx="${e[0]}" cy="${e[1]}" r="3.4"/>${axisFoot(w, h)}</svg>`;
}
const miniLeg = (a, b) => `<div class="mleg"><span><i class="ml-a"></i>${a}</span>${b ? `<span><i class="ml-b"></i>${b}</span>` : ''}</div>`;
function tilesHTML() {
  const paid = SRC.filter(s => s.spend > 0 && s.goal);
  const spendRows = paid.map(s => `<div class="tr"><span class="tr-l">${s.logo}${s.short}</span><span class="tr-b"><i style="width:${s.spend / AD_SPEND * 100}%"></i></span><b class="num">${money0(s.spend)}</b></div>`).join('')
    + `<div class="tr mute"><span class="tr-l">${ic('dots', 'xs')}Other</span><span class="tr-b"><i style="width:${70 / AD_SPEND * 100}%"></i></span><b class="num">${money0(AD_SPEND - sum(paid.map(s => s.spend)))}</b></div>`;
  const restNew = NEWC - SRC[0].newc - SRC[1].newc;
  const newRows = [[mark('meta'), 'Meta', SRC[0].newc], [mark('googleads'), 'Google', SRC[1].newc], [ic('dots', 'xs'), 'All others', restNew]]
    .map(([l, n, v], i) => `<div class="tr${i === 2 ? ' mute' : ''}"><span class="tr-l">${l}${n}</span><span class="tr-b"><i style="width:${v / NEWC * 100}%"></i></span><b class="num">${v}</b></div>`).join('');
  return [
    `<article class="card tile t3 flat">${secHead('Spend by source', `12a to 2:14p · ${src('each platform')}`, { id: 'spend', tag: 'h3' })}
      <div class="val num">${money0(AD_SPEND)}</div><div class="row">${delta(AD_SPEND / LW_SPEND - 1, null)}<span class="basis">Last Sun ${money0(LW_SPEND)}</span></div>
      <div class="viz">${miniLeg('Spend by hour')}${tileSpend()}</div><div class="t-rows">${spendRows}</div></article>`,
    `<article class="card tile t3 flat">${secHead('New customers', `12a to 2:14p · ${src('Shopify · TW last click')}`, { id: 'newc', tag: 'h3' })}
      <div class="val num">${NEWC}</div><div class="row">${delta(NEWC / LW_NEWC - 1, true)}<span class="basis">Last Sun ${LW_NEWC}</span></div>
      <div class="viz">${miniLeg('Today, running', 'Last Sun')}${tileNew()}</div><div class="t-rows">${newRows}</div></article>`,
  ];
}

/* ROAS against the platform's own goal: one 0 to 4x scale for every bar on the page, only the goal tick is orange */
const ROAS_MAX = 4;
const PLAT = { meta: 'Meta', googleads: 'Google', tiktok: 'TikTok' };
const roasBar = (roas, goal, plat) => `<span class="rg" title="${plat} ROAS goal ${goal}x"><span class="rg-b"><i style="width:${Math.min(1, roas / ROAS_MAX) * 100}%"></i><u style="left:${goal / ROAS_MAX * 100}%"></u></span><b>${roas.toFixed(2)}x</b><em>/ ${goal}x</em></span>`;

/* ---------- top ads today: data for the media buyer. Suggestions stay inside Ads, off by default ---------- */
const TOP_ADS = [
  { n: 'UGC 14', t: 'Range test', p: 'meta', c: 'Prospecting, broad', art: 0, spend: 820, sales: 2140, goal: 1.8, newc: 14 },
  { n: 'Static 07', t: 'Bundle offer', p: 'meta', c: 'Prospecting, broad', art: 2, spend: 540, sales: 610, goal: 1.8, newc: 4 },
  { n: 'UGC 09', t: 'First swing', p: 'meta', c: 'Retargeting, 30 days', art: 1, spend: 460, sales: 1010, goal: 1.8, newc: 6 },
  { n: 'Search', t: 'Brand terms', p: 'googleads', c: 'Brand Search', art: -1, spend: 310, sales: 1120, goal: 2.2, newc: 9 },
  { n: 'UGC 21', t: 'Unboxing', p: 'tiktok', c: 'Spark ads', art: 1, spend: 210, sales: 402, goal: 1.6, newc: 3 },
];
function adsCard() {
  const tSpend = sum(TOP_ADS.map(a => a.spend));
  const rows = TOP_ADS.map(a => {
    const roas = a.sales / a.spend;
    return `<div class="ta"><span class="ta-th">${a.art < 0 ? `<span class="ta-srch">${mark(a.p)}</span>` : thumbArt(a.art, 36, 45)}</span>
      <span class="ta-n"><b>${a.n}</b> <span>${a.t}</span><small>${mark(a.p)}${a.c}</small></span>
      <span class="ta-v num">${money0(a.spend)}</span><span class="ta-v num">${money0(a.sales)}</span>
      ${roasBar(roas, a.goal, PLAT[a.p])}
      <span class="ta-v num">${a.newc}</span></div>`;
  }).join('');
  return `<section class="card ads-card flat">
    ${secHead('Top ads by spend', `${TODAY} · ${src('Spend: each platform · Sales: Triple Whale, last click')}`, { id: 'ads', right: `<a class="act" href="#">Open Ads ${ic('right', 'xs')}</a>` })}
    <div class="ta ta-hd"><span></span><span>Ad</span><span>Spend, $</span><span>Sales, $<small>TW last click</small></span><span>ROAS / platform goal<small>bar 0 to 4x</small></span><span>New</span></div>
    <div class="ta-list">${rows}</div>
    <div class="ta ta-ft"><span></span><span>Top 5 of 23 live ads</span><span class="num">${money0(tSpend)}</span><span class="num">${money0(sum(TOP_ADS.map(a => a.sales)))}</span><span class="num">${(sum(TOP_ADS.map(a => a.sales)) / tSpend).toFixed(2)}x</span><span class="num">${sum(TOP_ADS.map(a => a.newc))}</span></div>
  </section>`;
}

/* ---------- sources: one precise table that adds up ---------- */
const p1 = n => (n * 100).toFixed(1) + '%';
function stackBar(key, label) {
  const tot = key === 'spend' ? AD_SPEND : SALES_TODAY;
  return `<div class="sb-row"><span class="sb-k">${label}</span><div class="sb">${ALL_SRC.filter(s => s[key] > 0).map(s => `<i class="${s.sw}" style="flex:${s[key] / tot}" title="${s.name} ${p1(s[key] / tot)}"></i>`).join('')}</div><span class="sb-v num">${key === 'spend' ? money0(tot) : money(tot)}</span></div>`;
}
function sourcesTable() {
  const rows = ALL_SRC.map(s => {
    const roas = s.spend && s.sales ? s.sales / s.spend : null;
    const sp = s.d7;
    const roasCell = roas != null && s.goal
      ? roasBar(roas, s.goal, s.short)
      : '<span class="muted">-</span>';
    return `<tr><td><span class="tn"><span class="src-logo sm tint-${s.id}">${s.logo}</span><span>${s.name}<small>${s.note}</small></span></span></td>
      <td>${s.spend ? money0(s.spend) : '<span class="muted">$0</span>'}</td><td class="m">${s.spend ? p1(s.spend / AD_SPEND) : '-'}</td>
      <td class="strong">${s.sales ? money(s.sales) : '<span class="muted">$0.00</span>'}</td><td class="m">${s.sales ? p1(s.sales / SALES_TODAY) : '-'}</td>
      <td>${roasCell}</td><td>${s.newc}</td><td class="m">${s.spend && s.newc ? money(s.spend / s.newc) : '-'}</td>
      <td class="spk">${sp ? spark(sp, { w: 72, h: 22, area: false, endDot: true, goal: s.goal, goalLabel: '' }) : '<span class="muted">-</span>'}</td></tr>`;
  }).join('');
  return `<section class="card sources lin">
    ${secHead('Spend and sales by source', `${TODAY} · ${src('Spend: each platform · Credited sales: Triple Whale, last click · Total: Shopify, net of tax')}`, { id: 'sources', right: `<a class="act" href="#">Open Ads ${ic('right', 'xs')}</a>` })}
    <div class="sbars">${stackBar('spend', 'Ad spend')}${stackBar('sales', 'Store sales')}
      <div class="sb-key">${ALL_SRC.map(s => `<span><i class="${s.sw}"></i>${s.short}</span>`).join('')}<span class="sb-note"><i class="sbn-tk"></i>Platform ROAS goal (Meta, Google, TikTok) · 7-day lines Nov 23 to 29, hairline at goal</span></div></div>
    <div class="tbl-wrap"><table class="lt">
      <thead><tr><th>Source</th><th>Spend, $</th><th>Share</th><th>Credited sales, $</th><th>Share</th><th>ROAS / platform goal <span class="th-s">0 to 4x</span></th><th>New</th><th>Cost per new</th><th>ROAS, last 7 days</th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><td>Total <span class="match">${ic('check', 'xs')}Adds up to store sales</span></td><td>${money0(AD_SPEND)}</td><td class="m">100%</td><td class="strong">${money(SALES_TODAY)}</td><td class="m">100%</td><td><b>${MER.toFixed(2)}x</b> <em class="muted">MER</em></td><td>${NEWC}</td><td class="m">${money(CPN)}</td><td></td></tr></tfoot>
    </table></div>
  </section>`;
}
function sourcesList() {
  return `<section class="card p-list lin src-l">
    ${secHead('Sales by source', `Today, 12a to 2:14p · ${src('TW last click')}`, { id: 'sources-p', tag: 'h3' })}
    ${ALL_SRC.map(s => { const roas = s.spend && s.sales ? s.sales / s.spend : null; return `<div class="li"><span class="src-logo sm tint-${s.id}">${s.logo}</span><span class="li-n">${s.name}<small>${roas != null && s.goal ? `${money0(s.spend)} spend · ${roas.toFixed(2)}x / ${s.goal}x` : s.spend ? `${money0(s.spend)} spend` : s.note}</small></span><span class="li-v num">${s.sales ? money(s.sales) : '$0.00'}<small>${s.sales ? p1(s.sales / SALES_TODAY) : '-'}</small></span></div>`; }).join('')}
    <div class="li tot"><span></span><span class="li-n">Total<small><span class="match">${ic('check', 'xs')}Adds up</span></small></span><span class="li-v num">${money(SALES_TODAY)}<small>${money0(AD_SPEND)} spend · ${MER.toFixed(2)}x MER</small></span></div>
  </section>`;
}

const CHANGES = [
  { t: '1:10 PM', who: 'Sam R.', logo: mark('meta'), what: 'Prospecting budget $1,200 to $1,500', note: 'Meta, Prospecting campaign' },
  { t: '9:40 AM', who: 'Priya K.', logo: mark('googleads'), what: 'Paused ad group "Gloves, clearance"', note: 'Google Ads, Shopping campaign' },
  { t: '8:05 AM', who: 'Sam R.', logo: mark('tiktok'), what: 'Turned on new ad "UGC 21, Unboxing"', note: 'TikTok, Spark ads' },
];
const SOON = [
  ['Mon', '30', 'Cyber Monday sale starts', 'Mon, Nov 30, 12:00 AM', true],
  ['Tue', '1', 'Last-chance email', 'Tue, Dec 1 · Klaviyo'],
  ['Thu', '3', 'Holiday bundles go live', 'Thu, Dec 3 · site and ads'],
];
function lowerHTML() {
  return `<section class="card chg2 lin">
      ${secHead(`Changes today`, `Sun, Nov 29 · ${CHANGES.length} changes · ${src('Locus change log')}`, { id: 'changes', tag: 'h3', right: `<a class="act" href="#">All changes ${ic('right', 'xs')}</a>` })}
      ${CHANGES.map(c => `<div class="lrow"><span class="lr-t num">${c.t}</span><span class="lr-lg">${c.logo}</span><span class="lr-m">${c.what}<small>${c.who} · ${c.note}</small></span><button class="undo">${ic('undo', 'xs')}Undo</button></div>`).join('')}
    </section>
    <section class="card soon2 lin">
      ${secHead('Coming up', `Nov 30 to Dec 6 · ${src('Plan calendar')}`, { id: 'soon', tag: 'h3', right: `<a class="act" href="#">Plan ${ic('right', 'xs')}</a>` })}
      ${SOON.map(([d, n, t, c, hot]) => `<div class="lrow s${hot ? ' hot' : ''}"><span class="dblk"><small>${d}</small><b class="num">${n}</b></span><span class="lr-m">${t}<small>${c}</small></span></div>`).join('')}
    </section>`;
}

/* ---------- all brands (agency only): sorted by MER against goal ---------- */
const BRANDS = [
  { n: 'Lumen Skin', d: -.18, mer: 1.62, goal: 2.5, st: 'red' },
  { n: 'Pinecrest Outdoor', d: -.04, mer: 2.31, goal: 2.5, st: 'amber' },
  { n: 'Northlake Golf', d: .12, mer: MER, goal: GOAL, st: 'green', here: true },
  { n: 'Harbor Roast', d: .07, mer: 3.10, goal: 2.8, st: 'green' },
  { n: 'Fieldnote Supply', d: .03, mer: 2.66, goal: 2.5, st: 'green' },
  { n: 'Kettle & Oak', d: .21, mer: 3.42, goal: 3.0, st: 'green' },
];
function fleetHTML() {
  const need = BRANDS.filter(b => b.mer < b.goal).length;
  return `<nav class="fleet" aria-label="All brands, store MER today against each brand's goal"><a href="#" class="fl-all"><span>All brands<small>MER today / goal</small></span><span class="fl-cnt" title="${need} brands under their MER goal today">${need} under goal</span></a>
    <div class="fl-row">${BRANDS.map(b => `<a href="#" class="fl ${b.st}${b.here ? ' here' : ''}"${b.here ? ' aria-current="page"' : ''} title="${b.n}: store MER ${b.mer.toFixed(2)}x today, goal ${b.goal}x"><i class="fl-dot"></i><span class="fl-n">${b.n}</span><span class="fl-m num"><b class="${b.mer < b.goal ? 'neg' : ''}">${b.mer.toFixed(2)}x</b> / ${b.goal}x</span></a>`).join('')}</div></nav>`;
}

/* ---------- shell ---------- */
const NAV = [['home', 'Home'], ['ads', 'Ads'], ['creative', 'Creative'], ['store', 'Store'], ['customers', 'Customers'], ['plan', 'Plan'], ['reports', 'Reports'], ['changes', 'Changes']];
const LOGO = `<svg viewBox="0 0 24 24"><path d="M7.8 4.6v8.6a4.4 4.4 0 0 0 4.4 4.4h5.6" fill="none" stroke="#1A0D04" stroke-width="2.8" stroke-linecap="round"/></svg>`;
const SYNCS = [[mark('shopify'), 'Shopify', '2:14 PM'], [mark('meta'), 'Meta', '2:05 PM'], [mark('googleads'), 'Google Ads', '1:40 PM'], ['<span class="lt">TW</span>', 'Triple Whale', '1:58 PM']];
const syncHTML = () => `<div class="sync" tabindex="0" aria-label="All sources synced, latest 2:14 PM"><span class="st"></span>All synced <b>2:14</b>
  <div class="sync-pop" role="tooltip"><div class="sp-h">Data as of</div>${SYNCS.map(([l, n, t]) => `<div class="sp-r">${l}<span>${n}</span><em>${t}</em><i></i></div>`).join('')}</div></div>`;

function heroLeft(phone) {
  return `<span class="live-tag"><span class="pulse"></span>Store sales · live</span>
    <div class="day-step"><button aria-label="Previous day">${ic('left', 'sm')}</button><span>Sun, Nov 29</span><button aria-label="Next day" disabled>${ic('right', 'sm')}</button></div>
    ${bigMoney(SALES_TODAY, phone ? 'bigP' : 'bigD')}
    <div class="big-lbl">12 AM to 2:14 PM · Shopify, net of tax</div>
    <div class="hero-delta">${delta(.12, true)}<span class="basis">Last Sun, same hours ${money(LW_SAME_HOURS)}</span></div>
    ${phone ? '' : `<dl class="hero-facts">
      <div><dt>Ad spend</dt><dd class="num">${money0(AD_SPEND)}</dd></div>
      <div><dt>New customers</dt><dd class="num">${NEWC}</dd></div>
      <div><dt>Cost per new customer</dt><dd class="num">${money(CPN)}</dd></div>
      <div><dt>Last Sun, full day</dt><dd class="num">${money0(lwFull)}</dd></div>
    </dl>
    <div class="hero-src">${SYNCS.slice(0, 2).map(([l, n, t]) => `<span>${l}${n} ${t}</span>`).join('')}</div>`}`;
}
const legend = () => `<div class="legend"><span class="lg-g">Left, $</span><span><i class="lit"></i>Today, 1 dot = $100</span><span><i class="lwk"></i>Last Sun, Nov 22</span><span class="lg-g r">Right, x</span><span><i class="ln"></i>Store MER</span><span><i class="lgo"></i>MER goal ${GOAL}x</span><span><i class="lbe"></i>Break-even ${BE}x</span></div>`;

function desk() {
  const geo = pillars({ W: 920, padR: 40, padT: 30, pitch: 13, r: 4.2 });
  return { html: `<div class="desk">
    <aside class="rail"><div class="logo" title="Locus">${LOGO}</div>
      <nav class="nav">${NAV.map(([k, l], i) => `<a href="#" class="${i === 0 ? 'on' : ''}">${ic(k)}<span>${l}</span></a>`).join('')}</nav>
      <div class="rail-foot"><button class="icon-btn" aria-label="Notifications">${ic('bell')}<span class="bell-dot"></span></button><span class="avatar">JD</span></div></aside>
    <main class="main">
      <div class="ember-bleed" aria-hidden="true"></div>
      <header class="top">
        <button class="brand-sw"><span class="bm">NG</span><b>Northlake Golf</b>${ic('selector', 'sm')}</button>
        <span class="tsep"></span>
        <button class="pill">${ic('calendar', 'sm')}Today so far${ic('down', 'xs')}</button>
        <button class="pill"><span class="lbl">vs</span>Last Sun, same hours${ic('down', 'xs')}</button>
        <button class="pill"><span class="lbl">Attribution</span>TW last click${ic('down', 'xs')}</button>
        <span class="grow"></span>
        ${syncHTML()}
        <div class="seg" role="group" aria-label="Mode"><button class="on">Data only</button><button>Suggestions</button></div>
        <button class="btn icon-only" aria-label="Customize tiles">${ic('layout', 'sm')}</button>
        <button class="btn grad" data-shr="page" data-shr-name="Home" aria-haspopup="menu" aria-expanded="false">${ic('share', 'sm')}Share</button>
      </header>
      ${fleetHTML()}
      <div class="grid">
        <section class="card hero"><div class="hero-glow" aria-hidden="true"></div><div class="hero-in">
          <div class="hero-left">${heroLeft(false)}</div>
          <div class="hero-right">
            ${secHead('Sales by hour', `${TODAY} · ${src('Sales: Shopify, net of tax · MER: store sales / all ad spend')}`, { id: 'hero', right: `<div class="seg" role="group" aria-label="Chart view"><button class="on">By hour</button><button>Running total</button></div>` })}
            ${legend()}
            <div class="chart-wrap" id="chartD">${geo.svg}<div class="tip"></div></div>
          </div></div></section>
        ${paceCard()}
        ${gaugeCard()}
        ${sourcesTable()}
        ${kpisHTML()}
        ${adsCard()}
        <div class="right-col"><div class="tiles2">${tilesHTML().join('')}</div></div>
        ${lowerHTML()}
      </div>
    </main></div>`, geo };
}

function phone() {
  const geo = pillars({ uid: 'P', W: 358, padL: 34, padR: 24, padT: 20, padB: 22, pitch: 7.4, r: 2.25, rows: 24, phone: true });
  const sd = (v, good) => `<em class="${good === null ? '' : good ? 'up' : 'down'}">${pct(v)}</em>`;
  const STATS = [
    ['Store MER', `${MER.toFixed(2)}x`, sd(MER / LW_MER - 1, true), `goal ${GOAL}x`],
    ['Ad spend', money0(AD_SPEND), sd(AD_SPEND / LW_SPEND - 1, null), ''],
    ['New customers', `${NEWC}`, sd(NEWC / LW_NEWC - 1, true), ''],
  ];
  const MORE = [
    ['Cost per new', money(CPN), sd(CPN / LW_CPN - 1, true), ''],
    ['Orders', `${ORDERS}`, sd(ORDERS / LW_ORDERS - 1, true), ''],
    ['November', k1d(MTD), `<em>${Math.round(MTD / PLAN * 100)}%</em>`, 'of plan'],
  ];
  return { html: `<div class="phone">
    <header class="p-top"><button class="brand-sw"><span class="bm">NG</span><b>Northlake Golf</b>${ic('selector', 'sm')}</button><span class="grow"></span>
      <button class="icon-btn q-ic" data-shr="page" data-shr-name="Home" aria-haspopup="menu" aria-expanded="false" aria-label="Share this page">${ic('share', 'sm')}</button>
      <button class="icon-btn" aria-label="Notifications">${ic('bell')}<span class="bell-dot"></span></button></header>
    <div class="p-ctrl-wrap"><div class="p-ctrl"><button class="pill">${ic('calendar', 'sm')}Today${ic('down', 'xs')}</button><button class="pill"><span class="lbl">vs</span>Last Sun${ic('down', 'xs')}</button><button class="pill">${ic('sliders', 'sm')}Options<span class="opt-n">TW last click</span></button></div></div>
    <section class="card hero p-hero"><div class="hero-glow" aria-hidden="true"></div><div class="hero-pad">${heroLeft(true)}</div>
      <div class="p-chart-h">${secHead('Sales by hour', `12a to 2:14p · ${src('Shopify, net of tax')}`, { id: 'hero-p', tag: 'h3' })}
        <div class="legend p-leg"><span><i class="lit"></i>1 dot = $100</span><span><i class="lwk"></i>Last Sun</span><span><i class="ln"></i>MER, right</span><span><i class="lgo"></i>Goal</span><span><i class="lbe"></i>Break-even</span></div></div>
      <div class="p-scroll" id="pScroll"><div class="chart-wrap" id="chartP"><div class="now-glow" aria-hidden="true" style="left:${(geo.cx(NOW_H) / geo.W * 100).toFixed(2)}%"></div>${geo.svg}<div class="tip"></div></div></div>
      <dl class="p-stats" aria-label="Today vs last Sunday, same hours">${STATS.map(([l, v, d, n]) => `<div><dt>${l}</dt><dd class="num">${v}</dd><span class="ps-d">${d}${n ? ` <small>${n}</small>` : ''}</span></div>`).join('')}</dl>
      <div class="p-stats-f"><span>Change vs last Sun, same hours</span><button class="p-more" aria-expanded="false" aria-controls="pMore">More metrics ${ic('down', 'xs')}</button></div>
      <dl class="p-stats p-more-l" id="pMore" hidden>${MORE.map(([l, v, d, n]) => `<div><dt>${l}</dt><dd class="num">${v}</dd><span class="ps-d">${d}${n ? ` <small>${n}</small>` : ''}</span></div>`).join('')}</dl>
    </section>
    ${sourcesList()}
    <nav class="tabbar">${[['home', 'Home'], ['ads', 'Ads'], ['store', 'Store'], ['customers', 'Customers'], ['dots', 'More']].map(([k, l], i) => `<a href="#" class="${i === 0 ? 'on' : ''}">${ic(k)}<span>${l}</span></a>`).join('')}</nav>
  </div>`, geo };
}

/* ---------- share: the existing feature. Any page or section goes out as an image or a PDF ---------- */
const slug = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function shareMenu() {
  return `<div class="shm" role="menu" aria-label="Share" hidden>
    <div class="shm-h"><b class="shm-t"></b><small class="shm-f"></small></div>
    <button role="menuitem" data-k="copy">${ic('copy', 'sm')}<span>Copy as image</span></button>
    <button role="menuitem" data-k="png">${ic('download', 'sm')}<span>Download PNG</span></button>
    <button role="menuitem" data-k="pdf">${ic('pdf', 'sm')}<span>Download PDF</span></button>
  </div>`;
}
function wireShare() {
  const m = document.querySelector('.shm');
  let btn = null;
  const close = () => { if (m.hidden) return; m.hidden = true; m.classList.remove('on'); btn && btn.setAttribute('aria-expanded', 'false'); btn && btn.focus(); btn = null; };
  const open = b => {
    btn && btn.setAttribute('aria-expanded', 'false');
    btn = b; b.setAttribute('aria-expanded', 'true');
    const name = b.dataset.shrName || 'Home';
    m.querySelector('.shm-t').textContent = name;
    m.querySelector('.shm-f').textContent = `northlake-golf-${slug(name)}-2026-11-29`;
    m.hidden = false;
    const r = b.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
    let left = r.right - mw + scrollX, top = r.bottom + 6 + scrollY;
    left = Math.max(8 + scrollX, Math.min(left, scrollX + innerWidth - mw - 8));
    if (r.bottom + 6 + mh > innerHeight && r.top - mh - 6 > 0) top = r.top - mh - 6 + scrollY;
    m.style.left = left + 'px'; m.style.top = top + 'px';
    requestAnimationFrame(() => m.classList.add('on'));
    m.querySelector('button').focus({ preventScroll: true });
  };
  document.querySelectorAll('[data-shr]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); btn === b ? close() : open(b); }));
  m.addEventListener('click', e => {
    const it = e.target.closest('[data-k]'); if (!it) return;
    const f = m.querySelector('.shm-f').textContent, k = it.dataset.k;
    close();
    toast(k === 'copy' ? 'Copied as an image' : `Saved ${f}.${k}`);
  });
  m.addEventListener('keydown', e => {
    const items = [...m.querySelectorAll('[data-k]')], i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
  });
  addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  addEventListener('click', e => { if (!m.contains(e.target)) close(); });
  addEventListener('resize', close);
}

/* ---------- mount ---------- */
const defs = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${DEFS()}</defs></svg>`;
const D = desk(), P = phone();
document.getElementById('app').innerHTML = defs + D.html + P.html + shareMenu();
wireChart(document.getElementById('chartD'), D.geo);
wireChart(document.getElementById('chartP'), P.geo, true);


// the ember light: centered on the Now column, inside the hero and bleeding onto the page behind it
function placeGlow() {
  const hero = document.querySelector('.desk .hero'), main = document.querySelector('.desk .main');
  const cur = hero && hero.querySelector('.col.cur .colbg');
  if (!cur || !hero.offsetParent) return;
  const hr = hero.getBoundingClientRect(), cr = cur.getBoundingClientRect(), mr = main.getBoundingClientRect();
  const x = cr.left + cr.width / 2, y = cr.top + cr.height * .72;
  hero.style.setProperty('--gx', (x - hr.left) + 'px'); hero.style.setProperty('--gy', (y - hr.top) + 'px');
  main.style.setProperty('--bx', (x - mr.left) + 'px'); main.style.setProperty('--by', (y - mr.top) + 'px');
}
placeGlow();
addEventListener('resize', placeGlow);
document.fonts && document.fonts.ready.then(placeGlow);

function countUp(el) {
  if (!el || REDUCED) return;
  const to = +el.dataset.to, whole = Math.floor(to);
  const t0 = performance.now(), dur = 1100, isFull = el.id === 'bigS';
  const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4); el.textContent = isFull ? (k < 1 ? '$' + Math.round(whole * e).toLocaleString('en-US') : money(to)) : Math.round(whole * e).toLocaleString('en-US'); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
requestAnimationFrame(() => { document.body.classList.add('in'); ['bigD', 'bigP', 'bigS'].forEach(id => countUp(document.getElementById(id))); });
setTimeout(() => {
  document.querySelectorAll('.d-in, .seg-in').forEach(el => { el.classList.remove('d-in', 'seg-in'); el.style.removeProperty('--d'); });
  document.querySelectorAll('.draw').forEach(el => el.classList.remove('draw'));
  document.body.classList.remove('in'); document.body.classList.add('settled');
}, REDUCED ? 0 : 2300);

// a small confirmation in place
const toast = (() => { let el; return msg => { if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); } el.textContent = msg; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 1800); }; })();

// two-way switches: one pressed button per group
document.querySelectorAll('.seg').forEach(g => {
  const bs = [...g.querySelectorAll('button')];
  const sync = () => bs.forEach(b => b.setAttribute('aria-pressed', b.classList.contains('on')));
  bs.forEach(b => b.addEventListener('click', () => { bs.forEach(x => x.classList.toggle('on', x === b)); sync(); }));
  sync();
});

wireShare();

// phone: the rest of the numbers sit behind one button, so the first screen is one number, one chart, one list
document.querySelectorAll('.p-more').forEach(b => b.addEventListener('click', () => {
  const l = document.getElementById(b.getAttribute('aria-controls')), open = l.hidden;
  l.hidden = !open; b.setAttribute('aria-expanded', open); b.classList.toggle('on', open);
}));
