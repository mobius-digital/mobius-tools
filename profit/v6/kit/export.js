/* Picture and PDF export, all in the browser, no route. PORTED from v5 (pages/a-black-friday/_export.js), the
   existing Black Friday export: the same 3x quality rule, the same clipboard fallback, the same hand written PDF
   (catalog, pages, one JPEG per page), so nothing but the DOM capture is new.
     copyCanvas(cv, file)          the picture to the clipboard as a PNG (falls back to a download): 'copied' | 'downloaded'
     downloadCanvas(cv, file)      save the picture as a PNG
     downloadPdf(canvases, file, o) one PDF; tall canvases run over letter pages, cut at cv.breaks; o.fit = one page each
     hiCanvas(w, h), exportScale(w, h), fontsReady(faces)
   kit/share.js builds the section picture (title, date range, source line, the section itself) on top of these. */

/* ---------- quality ---------- */
/** At least 3x, and at least 3840 pixels wide for a wide layout; held under the browser's canvas limits. */
export const EXPORT_SCALE = 3;
/* iPhone and iPad Safari draw a blank canvas over about 16.7 million pixels, so there the scale drops toward 1.5 to 2x */
const IOS = typeof navigator !== 'undefined' && (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent)));
const MAX_SIDE = IOS ? 16000 : 32000, MAX_AREA = IOS ? 16e6 : 200e6;
export function exportScale(w, h) {
  let k = Math.max(EXPORT_SCALE, 3840 / Math.max(1, w));
  k = Math.min(k, MAX_SIDE / Math.max(1, w), MAX_SIDE / Math.max(1, h), Math.sqrt(MAX_AREA / Math.max(1, w * h)));
  return Math.max(1, k);
}
/** A canvas for a w x h layout, drawn at the export scale. Draw with layout pixels; cv.k is the scale. */
export function hiCanvas(w, h) {
  const k = exportScale(w, h), cv = document.createElement('canvas');
  cv.width = Math.round(w * k); cv.height = Math.round(h * k); cv.k = k;
  const ctx = cv.getContext('2d');
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  return { cv, ctx, k };
}
/** Wait for the web fonts, so the export never draws in a fallback face. faces: CSS font strings to load first. */
export async function fontsReady(faces = []) {
  try {
    if (!document.fonts) return;
    if (document.fonts.load) await Promise.all(faces.map(f => document.fonts.load(f).catch(() => null)));
    await document.fonts.ready;
  } catch {}
}

/* ---------- PNG ---------- */
const blobOf = (cv, type = 'image/png', q) => new Promise(res => cv.toBlob(b => res(b), type, q));
function saveBlob(b, file) {
  const url = URL.createObjectURL(b), a = document.createElement('a');
  a.href = url; a.download = file;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
export async function downloadCanvas(cv, file) {
  const b = await blobOf(cv);
  if (!b) throw new Error('The browser could not draw the picture.');
  saveBlob(b, file || 'export.png');
}
export async function copyCanvas(cv, file) {
  try {
    if (!navigator.clipboard || !window.ClipboardItem) throw new Error('no image clipboard');
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobOf(cv) })]);
    return 'copied';
  } catch {
    await downloadCanvas(cv, file);
    return 'downloaded';
  }
}

/* ---------- PDF ---------- */
const PAGE_W = 612, PAGE_H = 792, MARGIN = 24;        // US letter in points, a small white margin
/** Cut a canvas into page-tall slices (by the page's shape at the canvas's width). A cut lands on the last content
    break (cv.breaks, y values between blocks and rows) that fits the page, so no row or line is cut in half;
    only when no break fits does it cut at the full page height. */
function slices(cv) {
  const inner = PAGE_W - 2 * MARGIN, sliceH = Math.floor(cv.width * (PAGE_H - 2 * MARGIN) / inner);
  const breaks = (cv.breaks || []).filter(b => b > 0 && b < cv.height).sort((p, q) => p - q);
  const out = [];
  for (let y = 0; y < cv.height;) {
    let end = Math.min(y + sliceH, cv.height);
    if (end < cv.height) {
      const fit = breaks.filter(b => b > y + sliceH * 0.3 && b <= end).pop();
      if (fit) end = Math.ceil(fit);
    }
    const h = end - y, c = document.createElement('canvas');
    c.width = cv.width; c.height = h;
    const x = c.getContext('2d');
    x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, c.width, h);
    x.drawImage(cv, 0, y, cv.width, h, 0, 0, cv.width, h);
    out.push(c);
    y = end;
  }
  return out;
}
const enc = s => new TextEncoder().encode(s);
/** A PDF from JPEG pages: [{ bytes: Uint8Array, w, h }] (pixels). Returns a Blob. */
export function pdfOf(pages) {
  const parts = [], offs = [];
  let len = 0;
  const push = u => { parts.push(u); len += u.length; };
  const obj = (n, body) => { offs[n] = len; push(enc(`${n} 0 obj\n`)); for (const b of body) push(typeof b === 'string' ? enc(b) : b); push(enc('\nendobj\n')); };
  push(enc('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'));
  const n = pages.length, kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  obj(1, ['<< /Type /Catalog /Pages 2 0 R >>']);
  obj(2, [`<< /Type /Pages /Kids [${kids}] /Count ${n} >>`]);
  pages.forEach((p, i) => {
    const pg = 3 + i * 3, ct = pg + 1, im = pg + 2;
    const inner = PAGE_W - 2 * MARGIN, innerH = PAGE_H - 2 * MARGIN;
    /* full width; a page taller than the page shape (a fit page) shrinks to the page height instead */
    const k = Math.min(inner / p.w, innerH / p.h), dw = p.w * k, dh = p.h * k, dx = MARGIN + (inner - dw) / 2;
    const draw = `q ${dw.toFixed(2)} 0 0 ${dh.toFixed(2)} ${dx.toFixed(2)} ${(PAGE_H - MARGIN - dh).toFixed(2)} cm /Im0 Do Q`;
    obj(pg, [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /XObject << /Im0 ${im} 0 R >> >> /Contents ${ct} 0 R >>`]);
    obj(ct, [`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`]);
    obj(im, [`<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`, p.bytes, '\nendstream']);
  });
  const total = 3 + n * 3, xref = len;
  let x = `xref\n0 ${total}\n0000000000 65535 f \n`;
  for (let i = 1; i < total; i++) x += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
  push(enc(x + `trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`));
  return new Blob(parts, { type: 'application/pdf' });
}
/** Save the canvases as one PDF (tall ones run over several pages, or with o.fit each shrinks onto one page). */
export async function downloadPdf(canvases, file, o = {}) {
  const pages = [];
  for (const cv of [].concat(canvases)) {
    for (const s of o.fit ? [cv] : slices(cv)) {
      const b = await blobOf(s, 'image/jpeg', 0.95);
      if (!b) throw new Error('The browser could not draw the page.');
      pages.push({ bytes: new Uint8Array(await b.arrayBuffer()), w: s.width, h: s.height });
    }
  }
  if (!pages.length) throw new Error('Nothing to put in the PDF.');
  saveBlob(pdfOf(pages), file || 'export.pdf');
}
