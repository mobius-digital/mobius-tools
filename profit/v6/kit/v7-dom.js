/* The two DOM helpers the v7 parts need, with no other imports than the icons, so the parts and the kit gallery
   also run on their own (v6/kit.html). Same behavior as kit.js h() and ic(). */
import { icon } from '../icons.js';

function setAttrs(el, attrs) {
  if (!attrs) return;
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.setAttribute('class', v);
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) p.startsWith('--') ? el.style.setProperty(p, x) : (el.style[p] = x);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'html') el.innerHTML = v;
    else if (/^on[A-Z]/.test(k) && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
}
export function put(el, ...kids) {
  for (const k of kids.flat(Infinity)) { if (k == null || k === false) continue; el.append(k.nodeType ? k : document.createTextNode(String(k))); }
  return el;
}
export function h(tag, attrs, ...kids) { const el = document.createElement(tag); setAttrs(el, attrs); put(el, ...kids); return el; }
export function svgNode(str) { const t = document.createElement('template'); t.innerHTML = String(str).trim(); return t.content.firstChild; }
export const ic = (name, cls) => svgNode(icon(name, cls));
