/* One tab made of two or more old tabs (the tab cuts, Dec 10 2026: "40 tabs down to about 20, nothing loses data").
   stack(title, parts) -> a page module that draws each part's page one under the other, each in its own section with
   an anchor (#part-<id>) so an old link (Customers > Retention) lands on its part (menu.js movedRoute gives the part).

   parts = [{ id, key: 'customers/retention', label, note }]: key names the old page module; note is one line over the
   part when it does not follow the dates at the top (ALL_TIME, or its own words), so nobody wonders.
   Each part keeps its own reads, cards and words. The head: one title (the tab's), the date controls of every part,
   and the sources of every part together. Pure parts (stackControls, mergeSources) run in node (tests/tab-cuts.mjs). */

import { h } from '../kit/v7-dom.js';

/** The controls of every part, in a fixed order, each once. Pure. */
const ORDER = ['range', 'compare', 'attribution', 'mode'];
export function stackControls(mods) {
  const all = new Set(mods.flatMap(m => (m && Array.isArray(m.controls) ? m.controls : [])));
  return [...ORDER.filter(c => all.has(c)), ...[...all].filter(c => !ORDER.includes(c))];
}
/** The head's sources from every part, each source once (by id and name). Pure. */
export function mergeSources(lists) {
  const out = [], seen = new Set();
  for (const l of lists) for (const s of l || []) {
    const k = (s && (s.id || '')) + '|' + (s && (s.name || ''));
    if (!s || seen.has(k)) continue;
    seen.add(k); out.push(s);
  }
  return out;
}

/* An old link to a part (?part=retention) lands on it. A part can draw late (it reads first), so look again for up to
   4 seconds, and follow it for 3 more while the parts above draw; stop once the reader scrolls or the page changes.
   Then ?part= leaves the address, so the next redraw does not pull the reader back. */
function landOnPart(root, tries = 0) {
  const want = (String(location.hash).match(/[?&]part=([a-z-]+)/) || [])[1];
  if (!want || typeof document === 'undefined') return;
  if (tries === 0) LAND = { root, y: window.scrollY, at: null, checks: 0 };
  if (!LAND || LAND.root !== root || !root.isConnected) return;
  /* landed already: the page's own scroll to the top can come after us, so look again a few times; any other
     position means the reader scrolled, and we leave it */
  if (LAND.at != null) {
    if (window.scrollY !== LAND.at && window.scrollY !== 0) { dropPart(); return; }
    /* the page scrolled to the top, or the parts above grew as they drew: land again */
    const t = document.getElementById('part-' + want);
    if (t && Math.abs(t.getBoundingClientRect().top - LAND.top) > 4) { t.scrollIntoView({ block: 'start' }); LAND.at = window.scrollY; }
    if (++LAND.checks < 15) setTimeout(() => landOnPart(root, tries + 1), 200);
    else dropPart();
    return;
  }
  if (window.scrollY !== LAND.y && window.scrollY !== 0) { dropPart(); return; }
  const t = document.getElementById('part-' + want);
  if (t && t.offsetHeight) { t.scrollIntoView({ block: 'start' }); LAND.at = window.scrollY; LAND.top = t.getBoundingClientRect().top; setTimeout(() => landOnPart(root, tries + 1), 200); return; }
  if (tries < 20) setTimeout(() => landOnPart(root, tries + 1), 200);
}
let LAND = null;
/* Landed: take ?part= out of the address, so a date change or a fresh answer does not pull the reader back to it.
   replaceState fires no hashchange, so the router stays put. */
function dropPart() {
  try {
    const [path, q = ''] = String(location.hash).split('?');
    const sp = new URLSearchParams(q); if (!sp.has('part')) return;
    sp.delete('part'); const rest = sp.toString();
    history.replaceState(history.state, '', location.pathname + location.search + path + (rest ? '?' + rest : ''));
  } catch {}
}

const importer = key => import('./' + key + '.js').then(m => m.default || null);

/** stack(title, parts, { controls, load }) -> page module. controls = the union of the parts' controls, written out
    (the router reads them before any part is imported; tests/tab-cuts.mjs checks they match). load(key) is for tests. */
export const ALL_TIME = 'All time: this part does not follow the dates at the top.';
export function stack(title, parts, { controls = ['range'], attrLine, load = importer } = {}) {
  let mods = null, live = 0;
  const ready = () => (mods || (mods = Promise.all(parts.map(p => load(p.key).catch(() => null)))));
  const page = {
    title,
    controls,
    ...(attrLine !== undefined ? { attrLine } : {}),
    /* load only when a part reads through it (data: true). The router redraws a page with a load on every fresh
       answer, so a stack of parts that read for themselves keeps no load, and an open sheet in it stays open. */
    ...(parts.some(p => p.data) ? { async load(ctx) {
      const ms = await ready();
      return Promise.all(ms.map((m, i) => (parts[i].data && m && m.load ? m.load(ctx).catch(e => ({ __failed: e })) : null)));
    } } : {}),
    render(el, ctx, datas) {
      const my = ++live;
      const heads = parts.map(() => ({}));
      const sync = () => {
        if (my !== live) return;
        /* the oldest part's time; parts give ISO strings or milliseconds */
        const asOf = heads.map(x => x.asOf).filter(Boolean).sort((a, b) => +new Date(a) - +new Date(b))[0] || null;
        /* a part on its own fixed model locks the picker only when the page has no attribution picker for the others */
        const ownModel = (!controls.includes('attribution') && heads.some(x => x.ownModel)) || undefined;
        ctx.setHead({ title, sources: mergeSources(heads.map(x => x.sources)), asOf, ownModel });
      };
      const root = h('div', { class: 'l7-merge' });
      el.append(root);
      ready().then(ms => {
        if (my !== live) return;
        ms.forEach((m, i) => {
          const p = parts[i];
          const sec = h('section', { class: 'l7-merge-part', id: 'part-' + p.id, 'aria-label': p.label || p.id },
            p.note ? h('p', { class: 'l7-merge-note', role: 'note' }, p.note) : null);
          const body = h('div', { class: 'l7-merge-body' });
          sec.append(body);
          root.append(sec);
          if (!m) { body.append(h('p', { class: 'muted' }, 'This part did not load. Refresh to try again.')); return; }
          /* inStack: the part's id, so a part can leave a shared link (?send=) to the part above it */
          const sub = { ...ctx, inStack: p.id, setHead: (o = {}) => { const { title: _t, ...rest } = o; Object.assign(heads[i], rest); sync(); } };
          const d = datas && datas[i];
          if (d && d.__failed) { body.append(h('p', { class: 'muted' }, (d.__failed && d.__failed.message) || 'This part did not load.')); return; }
          try { m.render(body, sub, d); } catch (e) { console.warn('stack part', p.key, e); body.append(h('p', { class: 'muted' }, 'This part did not load. Refresh to try again.')); }
        });
        sync();
        /* an old link to a part lands on it */
        /* after the frame commits and scrolls to the top, or that scroll reads as the reader's */
        setTimeout(() => landOnPart(root), 60);
      });
    },
    cleanup() { live++; if (mods) mods.then(ms => ms.forEach(m => { if (m && m.cleanup) { try { m.cleanup(); } catch {} } })); },
  };
  return page;
}
