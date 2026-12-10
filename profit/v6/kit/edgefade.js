/* The soft fade on a row that scrolls sideways (Hiro game plan, phones, 2026-12-10). On a phone an in-page tab row is
   often wider than the screen; without a cue the tabs past the edge look like they are not there. edgeFade(row) marks
   the row with data-fade="r" while more sits past the right edge, "l" while more sits past the left, "l r" for both,
   and nothing when it all fits, so the fade never shows on a row that does not scroll. The look is one CSS rule on
   [data-fade] (v7-system.css and app.css): a mask that fades the last 24px. No imports, so every kit can use it. */

/** Which sides have more past the edge: '' | 'l' | 'r' | 'l r'. A 1px slack covers rounding on zoomed screens. */
export function fadeSides({ scrollLeft = 0, scrollWidth = 0, clientWidth = 0 } = {}) {
  if (scrollWidth - clientWidth <= 1) return '';
  const left = Math.abs(scrollLeft) > 1, right = Math.abs(scrollLeft) + clientWidth < scrollWidth - 1;
  return [left && 'l', right && 'r'].filter(Boolean).join(' ');
}

/** Keep row's data-fade current as it scrolls or resizes. Returns row, so it wraps a part in place. */
export function edgeFade(row) {
  if (!row || typeof row.addEventListener !== 'function') return row;
  const mark = () => {
    const s = fadeSides(row);
    if (s) row.setAttribute('data-fade', s); else row.removeAttribute('data-fade');
  };
  row.addEventListener('scroll', mark, { passive: true });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(mark).observe(row);
  else if (typeof requestAnimationFrame !== 'undefined') requestAnimationFrame(mark);
  /* the box keeps its width when the words inside change: a web font landing, a picked tab turning bold, new tabs */
  try { if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) document.fonts.ready.then(mark, () => {}); } catch { /* no font API */ }
  if (typeof MutationObserver !== 'undefined') new MutationObserver(() => (typeof requestAnimationFrame !== 'undefined' ? requestAnimationFrame(mark) : mark()))
    .observe(row, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['aria-selected'] });
  return row;
}
