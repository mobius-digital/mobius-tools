/* Light and dark. The theme follows the system unless the person picks one (profile menu): 'system' | 'light' | 'dark'.
   Saved per person through data.js ('theme'), plus a copy under lx6_theme so the very first paint (index.html,
   before anyone is known) draws in the right colors. A ?theme= flag in the address wins (design sheet, screenshots).
   Pure parts (resolveTheme, nextTheme, contrast) run in node for tests. */

import { settingNow, saveSetting } from './data.js';

export const THEMES = [
  { id: 'system', label: 'Match the system' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];
const IDS = THEMES.map(t => t.id);
export const FIRST_PAINT_KEY = 'lx6_theme';

/** 'light' | 'dark' for a pick and the system setting. */
export const resolveTheme = (pick, systemDark) => (pick === 'light' || pick === 'dark' ? pick : systemDark ? 'dark' : 'light');
/** The next pick in the cycle (the header toggle): system, light, dark. */
export const nextTheme = pick => IDS[(IDS.indexOf(IDS.includes(pick) ? pick : 'system') + 1) % IDS.length];

const urlTheme = () => { try { const t = new URLSearchParams(location.search).get('theme'); return IDS.includes(t) ? t : null; } catch { return null; } };
const sysDark = () => { try { return matchMedia('(prefers-color-scheme: dark)').matches; } catch { return false; } };

/** The person's pick: the address flag, then their saved setting, then 'system'. */
export function themePick() {
  const u = typeof location !== 'undefined' ? urlTheme() : null;
  if (u) return u;
  const v = settingNow('theme', null);
  return IDS.includes(v) ? v : 'system';
}
/** The theme on screen now. */
export const themeNow = () => resolveTheme(themePick(), typeof matchMedia !== 'undefined' && sysDark());

/** Put the pick on <html>: data-theme only for an explicit pick, so the CSS media query handles 'system'. */
export function applyTheme(pick = themePick()) {
  if (typeof document === 'undefined') return pick;
  const root = document.documentElement;
  if (pick === 'light' || pick === 'dark') root.dataset.theme = pick; else delete root.dataset.theme;
  try {
    let meta = document.querySelector('meta[name="theme-color"]:not([media])');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.append(meta); }
    meta.content = resolveTheme(pick, sysDark()) === 'dark' ? '#0E0C0B' : '#FCFBFA';
  } catch {}
  try { window.dispatchEvent(new CustomEvent('lx:theme', { detail: { pick, theme: resolveTheme(pick, sysDark()) } })); } catch {}
  return pick;
}
/** Save the person's pick and apply it. */
export function setTheme(pick) {
  const v = IDS.includes(pick) ? pick : 'system';
  saveSetting('theme', v === 'system' ? null : v);
  try { localStorage.setItem(FIRST_PAINT_KEY, v); } catch {}
  return applyTheme(v);
}
/** Follow a system change while the pick is 'system'. Call once. */
export function watchSystem() {
  try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (themePick() === 'system') applyTheme('system'); }); } catch {}
}

/* ---------- contrast (WCAG), for the token check in tests/theme.mjs ---------- */
const hex = s => { const m = /^#?([0-9a-f]{6})$/i.exec(String(s).trim()); if (!m) return null; const n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const lin = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
export const luminance = rgb => 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
/** Contrast ratio between two #rrggbb colors. */
export function contrast(a, b) {
  const x = hex(a), y = hex(b); if (!x || !y) return 0;
  const [l1, l2] = [luminance(x), luminance(y)].sort((p, q) => q - p);
  return (l1 + 0.05) / (l2 + 0.05);
}
