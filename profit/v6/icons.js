/* Icons as SVG strings. UI icons are strokes on a 24 box in currentColor.
   Source logos are simple original marks (plain glyph shapes, no copied brand art), keyed by Source id,
   each on a small tinted tile so a 14px logo still reads. */

import { APP_NAME } from './config.js';

const p = d => `<path d="${d}"/>`;
const wrap = (d, cls) => `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${d}</svg>`;

const ICON = {
  home: p('M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'),
  store: p('M4 9h16l-1-5H5zM5 9v11h14V9M9 20v-6h6v6'),
  chart: p('M4 20V10M10 20V4M16 20v-7M22 20H2'),
  line: p('M3 17l5-5 4 3 8-9M3 21h18'),
  grid: p('M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z'),
  calendar: p('M4 5h16v15H4zM4 10h16M9 3v4M15 3v4'),
  users: '<circle cx="9" cy="8" r="4"/>' + p('M2 21a7 7 0 0 1 14 0M17 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6'),
  board: p('M4 5h4v14H4zM10 5h4v9h-4zM16 5h4v12h-4z'),
  report: p('M6 3h9l4 4v14H6zM9 12h7M9 16h7'),
  send: p('M4 12l16-8-6 16-3-6z'),
  day: p('M5 5h14v15H5zM5 10h14M9 14l2 2 4-4'),
  bell: p('M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2.2 2.2 0 0 0 4 0'),
  gear: '<circle cx="12" cy="12" r="3"/>' + p('M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1'),
  flame: p('M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5 1-8.5z'),
  sparkle: p('M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z'),
  search: '<circle cx="11" cy="11" r="6.5"/>' + p('M16 16l4.5 4.5'),
  chevron: p('M6 9l6 6 6-6'),
  'chevron-right': p('M9 6l6 6-6 6'),
  'chevron-left': p('M15 6l-6 6 6 6'),
  'arrow-up': p('M12 19V5M6 11l6-6 6 6'),
  'arrow-down': p('M12 5v14M6 13l6 6 6-6'),
  arrow: p('M5 12h14M13 6l6 6-6 6'),
  back: p('M19 12H5M11 6l-6 6 6 6'),
  close: p('M6 6l12 12M18 6L6 18'),
  check: p('M5 12.5l4.5 4.5L19 7.5'),
  plus: p('M12 5v14M5 12h14'),
  minus: p('M5 12h14'),
  more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
  columns: p('M4 4h16v16H4zM9.5 4v16M14.5 4v16'),
  sort: p('M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4'),
  filter: p('M3 5h18l-7 8v6l-4 2v-8z'),
  refresh: p('M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7'),
  undo: p('M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3'),
  play: p('M7 4.5v15l12-7.5z'),
  image: p('M4 5h16v14H4zM4 15l5-5 4 4 3-3 4 4') + '<circle cx="15.5" cy="9" r="1.5"/>',
  video: p('M4 6h11v12H4zM15 10l5-3v10l-5-3z'),
  carousel: p('M7 5h10v14H7zM3 7v10M21 7v10'),
  link: p('M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1'),
  external: p('M14 4h6v6M20 4l-9 9M18 14v6H4V6h6'),
  info: '<circle cx="12" cy="12" r="9"/>' + p('M12 11v6M12 7.5v.5'),
  alert: p('M12 3l10 18H2zM12 10v5M12 18v.5'),
  lock: p('M7 11V8a5 5 0 0 1 10 0v3M5 11h14v9H5z'),
  plug: p('M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4'),
  clock: '<circle cx="12" cy="12" r="9"/>' + p('M12 7v5l3 2'),
  drag: '<circle cx="9" cy="6" r="1.3"/><circle cx="15" cy="6" r="1.3"/><circle cx="9" cy="12" r="1.3"/><circle cx="15" cy="12" r="1.3"/><circle cx="9" cy="18" r="1.3"/><circle cx="15" cy="18" r="1.3"/>',
  sun: '<circle cx="12" cy="12" r="4"/>' + p('M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4'),
  moon: p('M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z'),
  menu: p('M4 7h16M4 12h16M4 17h16'),
  signout: p('M10 5H5v14h5M14 8l4 4-4 4M18 12H9'),
  empty: p('M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10'),
  wallet: p('M4 7h15v12H4zM4 7l11-3v3M15 13h2'),
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  bolt: p('M13 3L5 13.5h6L10 21l8-10.5h-6z'),
  mail: p('M3 6h18v12H3zM3 7l9 6.5L21 7'),
  ai: p('M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6zM18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z'),
};

/** icon('home') or icon('home', 'lg'): a UI icon as an SVG string. Unknown names fall back to grid. */
export function icon(name, cls) { return wrap(ICON[name] || ICON.grid, cls); }
export const ICON_NAMES = Object.keys(ICON);

/** The mark: the L and the point, in the ember gradient. Needs no outside defs (the gradient is inline). */
let markN = 0;
export function mark(size = 28) {
  const id = 'mk' + (++markN);
  return `<svg class="mark" width="${size}" height="${size}" viewBox="0 0 48 48" role="img" aria-label="${APP_NAME}"><defs><linearGradient id="${id}" x1="10" y1="6" x2="40" y2="40" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#FFA62B"/><stop offset=".45" stop-color="#FF7A1A"/><stop offset="1" stop-color="#FF5226"/></linearGradient></defs><path d="M13 7V26A10 10 0 0 0 23 36H41" fill="none" stroke="url(#${id})" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/><circle class="mark-pt" cx="31.5" cy="17.5" r="5"/></svg>`;
}

/* Source logos. Each is a rounded tile in the source's color with a plain glyph in white (or ink on light).
   Drawn on a 20 box. These are simple original marks, recognizable by shape and color, not brand art. */
const T = (fill, glyph, ink = '#FFFFFF') => `<rect width="20" height="20" rx="5" fill="${fill}"/><g fill="none" stroke="${ink}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${glyph}</g>`;
const LOGO = {
  /* a shopping bag */
  shopify: () => T('var(--c-shopify)', '<path d="M5.5 7.5h9l-.8 8h-7.4z"/><path d="M8 7.5V6a2 2 0 0 1 4 0v1.5"/>'),
  /* a whale tail */
  triple_whale: () => T('var(--c-tw)', '<path d="M10 15.5V10M10 10c-1.5-2.5-4-3-5.5-2.5 1 1.8 3 2.6 5.5 2.5zM10 10c1.5-2.5 4-3 5.5-2.5-1 1.8-3 2.6-5.5 2.5z"/>'),
  /* an infinity loop */
  meta: () => T('var(--c-meta)', '<path d="M4 10c0-2 1.2-3 2.5-3C9 7 11 13 13.5 13 14.8 13 16 12 16 10s-1.2-3-2.5-3C11 7 9 13 6.5 13 5.2 13 4 12 4 10z"/>'),
  /* a G */
  google: () => T('var(--c-google)', '<path d="M15 7a5 5 0 1 0 1 4.5h-5"/>'),
  /* a music note */
  tiktok: () => T('var(--ink)', '<path d="M11 4.5v8.5a2.6 2.6 0 1 1-2.6-2.6M11 4.5c.4 2 1.8 3.3 4 3.5"/>', 'var(--bg)'),
  /* a smile arrow */
  amazon: () => T('var(--c-amazon)', '<path d="M5 12.5c3 2.2 7 2.2 10 0M13.5 11.5l1.8 1-.6 1.9"/><path d="M7.5 9.5c0-1.6 1-2.5 2.5-2.5s2.5.9 2.5 2.5"/>', 'var(--bg)'),
  /* an envelope flag */
  klaviyo: () => T('var(--c-klaviyo)', '<path d="M5 6.5h10l-3 3.5 3 3.5H5z"/>', 'var(--bg)'),
  /* the app: worked out here; the ember tile with the L */
  app: () => `<rect width="20" height="20" rx="5" fill="#FF7A1A"/><path d="M6.5 4.5v6.5a3.5 3.5 0 0 0 3.5 3.5h4.5" fill="none" stroke="#1A0E05" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12.8" cy="8.2" r="1.6" fill="#1A0E05"/>`,
  /* more than one platform: three stacked bars */
  mixed: () => T('var(--slate)', '<path d="M5 6.5h10M5 10h10M5 13.5h10"/>', 'var(--bg)'),
};
export const SOURCE_IDS = Object.keys(LOGO);
const NAMES = { shopify: 'Shopify', triple_whale: 'Triple Whale', meta: 'Meta', google: 'Google', tiktok: 'TikTok', amazon: 'Amazon', klaviyo: 'Klaviyo', app: APP_NAME, mixed: 'All ad platforms' };
export const sourceName = id => NAMES[id] || 'Unknown source';

/** sourceLogo('meta', 14): the logo tile as an SVG string. Unknown ids draw a neutral tile. */
export function sourceLogo(id, size = 14) {
  const body = LOGO[id] ? LOGO[id]() : T('var(--faint)', '<circle cx="10" cy="10" r="3"/>');
  return `<svg class="src-logo" width="${size}" height="${size}" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${body}</svg>`;
}
