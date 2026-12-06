/* The share menu on any section (and on a whole page): Copy as image, Download PNG, Download PDF.
     shareButton({ target, title, range, source, brand, file, label })  -> a small icon button that opens the menu
     exportSection({ target, title, range, source, brand })            -> a canvas: the picture, ready for kit/export.js
   The picture always carries a header with the section title, the date range and the source line, and a footer
   with the app name, the brand and when it was made, so a screenshot reads on its own.
   The DOM capture uses html-to-image, pinned (1.11.11, jsDelivr), loaded on first use only. The PNG and PDF writing
   is the v5 export, ported (kit/export.js). Nothing is sent anywhere: the file stays in this browser. capturePage()
   is the one exception: it hands the picture to Send a note, which sends it with the note when the person says so. */

import { h, ic } from '../kit.js';
import { popover, toast } from './overlay.js';
import { hiCanvas, copyCanvas, downloadCanvas, downloadPdf, fontsReady } from './export.js';
import { APP_NAME } from '../config.js';
import { isV7 } from '../look.js';

export const CAPTURE_LIB = 'https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/dist/html-to-image.js';
let LIB = null;
function capLib() {
  if (window.htmlToImage) return Promise.resolve(window.htmlToImage);
  if (!LIB) LIB = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = CAPTURE_LIB; s.async = true; s.crossOrigin = 'anonymous';
    s.onload = () => (window.htmlToImage ? res(window.htmlToImage) : rej(new Error('The picture tool did not load.')));
    s.onerror = () => { LIB = null; rej(new Error('The picture tool could not load. Check the connection.')); };
    document.head.append(s);
  });
  return LIB;
}
/** A file name: brand, section and date, lower case with dashes between words. */
export const fileName = (...parts) => parts.filter(Boolean).join(' ').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'export';
const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

function wrapText(ctx, text, maxW) {
  const words = String(text || '').split(/\s+/).filter(Boolean), lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur);
  return lines;
}

/** The section as a canvas with its header and footer. target: the element to capture. */
export async function exportSection({ target, title, range, source, brand } = {}) {
  if (!target) throw new Error('Nothing to capture.');
  await fontsReady(['600 16px Onest', '500 32px "Bricolage Grotesque"']);
  const lib = await capLib();
  const bg = css('--bg') || '#FFFFFF', ink = css('--ink') || '#111111', muted = css('--muted') || '#666666';
  const w = Math.ceil(target.getBoundingClientRect().width), hh = Math.ceil(target.getBoundingClientRect().height);
  const pr = Math.min(3, Math.max(2, 3840 / Math.max(1, w + 64)));
  /* the section's own share button and any page control are left out of the picture */
  const shot = await lib.toCanvas(target, { pixelRatio: pr, backgroundColor: css('--surface') || bg, cacheBust: false,
    filter: n => !(n.classList && (n.classList.contains('shr-btn') || n.classList.contains('no-export'))) });
  const pad = 32, line = 20, inner = w;
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = '400 13px Onest, system-ui, sans-serif';
  const srcLines = wrapText(probe, source || '', inner);
  const headH = 24 + 8 + 18 + srcLines.length * line + 16;
  const footH = 36;
  const W = inner + pad * 2, H = pad + headH + hh + footH + pad / 2;
  const { cv, ctx } = hiCanvas(W, H);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  let y = pad + 20;
  ctx.fillStyle = ink; ctx.font = '600 20px Onest, system-ui, sans-serif'; ctx.fillText(title || 'Section', pad, y);
  y += 24; ctx.fillStyle = muted; ctx.font = '500 13px Onest, system-ui, sans-serif';
  ctx.fillText([brand, range].filter(Boolean).join(' · '), pad, y);
  ctx.font = '400 13px Onest, system-ui, sans-serif';
  for (const l of srcLines) { y += line; ctx.fillText(l, pad, y); }
  y += 16;
  ctx.drawImage(shot, pad, y, inner, hh);
  y += hh + 24;
  ctx.fillStyle = muted; ctx.font = '500 12px Onest, system-ui, sans-serif';
  ctx.fillText(APP_NAME + (brand ? ' · ' + brand : '') + ' · Made ' + new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }), pad, y);
  const grad = ctx.createLinearGradient(pad, 0, pad + 64, 0); grad.addColorStop(0, '#FF7A1A'); grad.addColorStop(1, '#FF4D00');
  ctx.fillStyle = grad; ctx.fillRect(pad, pad - 12, 40, 3);
  cv.breaks = [Math.round((pad + headH) * cv.k)];
  return cv;
}

/** The page as the person sees it right now (the viewport), for Send a note (pages/notes/sheet.js). Leaves out every
    element matching `skip` (the note sheet itself, the note button, toasts). -> a JPEG data URL, at most `maxW` wide,
    under `maxChars` characters (a lower quality is tried once), or null when it cannot be made that small. */
export async function capturePage({ skip = '.sheet-host, .note-fab, .toasts, .tip, .pop', maxW = 1280, maxChars = 1400000 } = {}) {
  const lib = await capLib();
  const W = innerWidth, H = innerHeight, k = Math.min(1, maxW / W) * Math.min(2, devicePixelRatio || 1);
  const root = document.body;
  const cv = await lib.toCanvas(root, { width: W, height: H, pixelRatio: k, backgroundColor: css('--bg') || '#FFFFFF', cacheBust: false,
    style: { transform: `translate(${-scrollX}px, ${-scrollY}px)`, transformOrigin: '0 0' },
    filter: n => !(n.matches && n.matches(skip)) });
  let out = document.createElement('canvas');
  const scale = Math.min(1, maxW / cv.width);
  out.width = Math.round(cv.width * scale); out.height = Math.round(cv.height * scale);
  out.getContext('2d').drawImage(cv, 0, 0, out.width, out.height);
  for (const q of [0.72, 0.5]) { const url = out.toDataURL('image/jpeg', q); if (url.length <= maxChars) return url; }
  return null;
}

/** shareButton({ target, title, range, source, brand, label, size }): the share icon and its menu. target may be a
    function returning the element (for a section drawn later). range / source may be functions too. */
export function shareButton(o = {}) {
  const label = o.label || 'Share ' + (o.title || 'this section');
  const b = h('button', { type: 'button', class: 'shr-btn' + (o.page ? ' page' : ''), 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-label': label }, ic(isV7() && !o.page ? 'more' : 'send'), o.page ? h('span', null, 'Share') : null);
  let pop = null;
  const val = v => (typeof v === 'function' ? v() : v);
  const run = async kind => {
    pop && pop.close(true);
    const t = toast(kind === 'copy' ? 'Making the picture' : 'Making the file');
    try {
      const opts = { target: val(o.target), title: val(o.title), range: val(o.range), source: val(o.source), brand: val(o.brand) };
      const name = fileName(opts.brand, opts.title, new Date().toISOString().slice(0, 10));
      const cv = await exportSection(opts);
      if (kind === 'copy') { const r = await copyCanvas(cv, name + '.png'); toast(r === 'copied' ? 'Copied as an image' : 'Saved ' + name + '.png (this browser cannot copy pictures)'); }
      else if (kind === 'png') { await downloadCanvas(cv, name + '.png'); toast('Saved ' + name + '.png'); }
      else { await downloadPdf([cv], name + '.pdf', { fit: true }); toast('Saved ' + name + '.pdf'); }
    } catch (e) { toast((e && e.message) || 'Could not make the file', { tone: 'bad' }); }
    void t;
  };
  b.addEventListener('click', e => {
    e.stopPropagation();
    if (pop) return pop.close(true);
    const item = (k, ico, text) => { const it = h('button', { type: 'button', class: 'menu-i', role: 'menuitem' }, ic(ico), h('span', null, text)); it.addEventListener('click', () => run(k)); return it; };
    const items = [item('copy', 'image', 'Copy as image'), item('png', 'arrow-down', 'Download PNG'), item('pdf', 'report', 'Download PDF')];
    const body = h('div', { class: 'menu-list shr-menu', role: 'menu' }, h('div', { class: 'menu-h' }, val(o.title) || 'Share'), ...items,
      h('p', { class: 'shr-note' }, 'The picture shows the title, the dates and where the numbers came from.'));
    body.addEventListener('keydown', ev => { const i = items.indexOf(document.activeElement); if (ev.key === 'ArrowDown') { ev.preventDefault(); items[(i + 1) % items.length].focus(); } if (ev.key === 'ArrowUp') { ev.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); } });
    pop = popover(b, body, { role: 'presentation', label, placement: 'bottom-end', sheetOnPhone: true, onClose: () => { pop = null; b.setAttribute('aria-expanded', 'false'); } });
    b.setAttribute('aria-expanded', 'true');
    items[0].focus();
  });
  return b;
}
