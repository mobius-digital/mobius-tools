/* The metric side panel SHELL (the metric-sheet page agent fills it). Opens from the right on a desktop and as a
   bottom sheet on a phone that follows the finger (drag the handle down to close, flick to close). Back, Escape,
   the close button and the scrim close it. It is link addressable: opening writes ?panel=<key> into the hash, a
   link with ?panel=<key> opens it on load (call openFromAddress), and Back closes it.
     openPanel({ key, title, sub, source, tabs: [{ id, label }], tab, render(body, { tab, key, setTitle }), onClose, width, more })
       more: false leaves out the new look's ⋯ in the head (a pop-up that draws its own, like the metric pop-up)
       -> { el, body, close(), setTab(id), setTitle(t, sub) }
     openFromAddress(fnForKey)   on a page load: if ?panel= is set, calls fnForKey(key) to open the right panel
     closePanel()               closes the open one */

import { edgeFade } from './edgefade.js';
import { h, ic, nextId } from '../kit.js';
import { setQuery, crossNow, crossToQuery, queryNow } from './query.js';
import { reduced } from '../motion.js';
import { isV7 } from '../look.js';
import { popupMore } from './more.js';

let OPEN = null;
const phone = () => innerWidth < 768;
const FOCUSABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

export function openPanel(o = {}) {
  if (OPEN) OPEN.close({ silent: true, keepAddress: true });
  const from = document.activeElement;
  const tid = nextId('mp');
  const side = phone() ? 'bottom' : 'right';
  /* focus lands on the title (not the close button), so a mouse open shows no ring and a reader hears the name */
  const title = h('h2', { class: 'mp-title', id: tid, tabindex: '-1' }, o.title || '');
  const sub = h('p', { class: 'mp-sub' }, [o.sub, o.source].filter(Boolean).join(' · '));
  const v7 = isV7();
  const closeBtn = h('button', { type: 'button', class: v7 ? 'l7-x mp-x' : 'rbtn mp-x', 'aria-label': 'Close' }, ic('close'));
  const tabs = (o.tabs || []).length ? edgeFade(h('div', { class: 'mp-tabs', role: 'tablist', 'aria-label': 'Views' })) : null;
  const body = h('div', { class: 'mp-b', role: tabs ? 'tabpanel' : null, tabindex: '-1' });
  const handle = side === 'bottom' ? h('div', { class: 'mp-handle', 'aria-hidden': 'true' }, h('i')) : null;
  /* the new look: one quiet ⋯ in the head (Copy link, Download CSV, Copy as a picture) instead of a footer of buttons */
  const more = isV7() && o.more !== false ? popupMore({ target: () => body, title: () => title.textContent, sub: () => sub.textContent, link: !!o.key }) : null;
  /* the new look: the same shell wears the kit sheet (sheet7): floating, rounded, its own close, and it closes when
     the page under it changes (frame pass 12-05) */
  const panel = h('div', { class: 'mp mp-' + side + (v7 ? ' mp7' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': tid, style: o.width && side === 'right' ? { width: o.width + 'px' } : null },
    handle, h('header', { class: 'mp-h' }, h('div', { class: 'mp-ht' }, title, sub), more, closeBtn), tabs, body);
  const scrim = h('div', { class: 'mp-scrim' });
  const root = h('div', { class: 'mp-root' }, scrim, panel);
  document.body.append(root);
  document.documentElement.classList.add('scroll-lock');
  let tab = o.tab || (o.tabs && o.tabs[0] && o.tabs[0].id) || null;
  const draw = () => { body.replaceChildren(); try { o.render && o.render(body, { tab, key: o.key, setTitle: api.setTitle }); } catch (e) { body.append(h('p', { class: 'muted' }, 'This panel could not draw.')); } };
  /* the tab buttons are built once and only their state changes, so a click never drops focus to the page (Escape
     and the focus trap keep working after a tab change) */
  const drawTabs = () => {
    if (!tabs) return;
    if (tabs.children.length !== o.tabs.length) tabs.replaceChildren(...o.tabs.map(t => { const b = h('button', { type: 'button', role: 'tab', dataset: { tab: t.id } }, t.label); b.addEventListener('click', () => api.setTab(t.id)); return b; }));
    [...tabs.children].forEach(b => { const on = b.dataset.tab === tab; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  };
  if (tabs) tabs.addEventListener('keydown', e => { const ids = o.tabs.map(t => t.id); const i = ids.indexOf(tab); if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); api.setTab(ids[(i + (e.key === 'ArrowRight' ? 1 : ids.length - 1)) % ids.length]); tabs.querySelector('[aria-selected="true"]').focus(); } });

  /* the address: ?panel=<key>, and one history entry so Back closes the panel */
  let pushed = false;
  if (o.key && crossNow().panel !== o.key) {
    const [path] = String(location.hash || '#/').split('?'); const q = crossToQuery({ panel: o.key }, queryNow());
    try { history.pushState({ lxPanel: o.key }, '', location.pathname + location.search + path + '?' + q); pushed = true; } catch { setQuery({ panel: o.key }); }
  }
  const pagePath = hash => String(hash || '').split('?')[0];
  const startPath = pagePath(location.hash);
  const onPop = () => { if (OPEN === api) api.close({ fromBack: true }); };
  addEventListener('popstate', onPop);
  const onHash = () => { if (v7 && OPEN === api && pagePath(location.hash) !== startPath) api.close({ fromBack: true }); };
  addEventListener('hashchange', onHash);
  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); api.close(); }
    else if (e.key === 'Tab') { const f = [...panel.querySelectorAll(FOCUSABLE)].filter(x => x.offsetParent); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  };
  root.addEventListener('keydown', onKey);
  /* a backstop: Escape still closes when focus has fallen out of the panel (a redraw removed the focused node) */
  const onDocKey = e => { if (e.key === 'Escape' && OPEN === api && !root.contains(document.activeElement) && !(e.target && e.target.closest && e.target.closest('.pop'))) { e.preventDefault(); api.close(); } };
  document.addEventListener('keydown', onDocKey);
  closeBtn.addEventListener('click', () => api.close());
  scrim.addEventListener('click', () => api.close());

  /* the bottom sheet follows the finger: drag the handle or the head down; past a third, or a flick, closes */
  if (side === 'bottom') {
    const grab = panel.querySelector('.mp-h');
    [handle, grab].forEach(t => t.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      const y0 = e.clientY, t0 = performance.now(); let dy = 0;
      t.setPointerCapture(e.pointerId);
      panel.style.transition = 'none';
      const mv = ev => { dy = Math.max(0, ev.clientY - y0); panel.style.transform = `translateY(${dy}px)`; scrim.style.opacity = String(Math.max(0, 1 - dy / panel.offsetHeight)); };
      const up = () => { t.removeEventListener('pointermove', mv); t.removeEventListener('pointerup', up); t.removeEventListener('pointercancel', up);
        const v = dy / Math.max(1, performance.now() - t0);
        panel.style.transition = ''; scrim.style.opacity = '';
        if (dy > panel.offsetHeight / 3 || v > 0.6) api.close(); else panel.style.transform = ''; };
      t.addEventListener('pointermove', mv); t.addEventListener('pointerup', up); t.addEventListener('pointercancel', up);
    }));
  }
  const api = {
    el: panel, body,
    setTab(id) { tab = id; drawTabs(); draw(); },
    setTitle(t, s) { if (t != null) title.textContent = t; if (s != null) sub.textContent = s; },
    close({ silent, keepAddress, fromBack } = {}) {
      if (OPEN !== api) return;
      OPEN = null;
      removeEventListener('popstate', onPop); removeEventListener('hashchange', onHash); document.removeEventListener('keydown', onDocKey);
      document.documentElement.classList.remove('scroll-lock');
      if (!keepAddress && !fromBack) { if (pushed && history.state && history.state.lxPanel) { try { history.back(); } catch { setQuery({ panel: null }); } } else setQuery({ panel: null }); }
      const done = () => root.remove();
      if (reduced()) done(); else { root.classList.add('out'); setTimeout(done, 200); }
      if (!silent) { try { from && from.focus && from.focus(); } catch {} }
      o.onClose && o.onClose();
    },
  };
  OPEN = api;
  drawTabs(); draw();
  requestAnimationFrame(() => { root.classList.add('in'); title.focus({ preventScroll: true }); });
  return api;
}
/** On a page load: open the panel named in the address. fnForKey(key) must call openPanel for that key. */
export function openFromAddress(fnForKey) { const k = crossNow().panel; if (k && fnForKey) { try { fnForKey(k); } catch {} } return k; }
export function closePanel() { if (OPEN) OPEN.close(); }
export const panelOpen = () => !!OPEN;
