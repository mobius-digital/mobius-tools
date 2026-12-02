/* The pop-up "more" menu (new look only, Cole Dec 1: "copy link, Download CSV, send icon, all platform read clutter
   at the bottom of pop-ups"). Every pop-up and sheet in the new look gets ONE quiet ⋯ in its head, beside close, the
   way the metric pop-up does it (pages/metric/v7.js): Copy link, Download CSV (only while a table is on screen),
   Copy as a picture. Kit panels get it unless they say more: false;
   kit sheets only when they ask (more: true). The section share icons and footer notes inside a pop-up are hidden by
   v7.css, so nothing sits at the bottom. The old look never calls this.
     moreItems({ link, csv, picture })   -> the menu rows that apply (pure: the tests read it)
     popupMore({ target, title, sub })   -> the ⋯ button (kit/overlay.js menuButton)
     tableCsv(table, { title, sub })     -> CSV text of a <table> (or null when it has no rows)
     csvText(rows)                       -> CSV text of an array of rows (pure) */

import { menuButton, toast } from './overlay.js';

/** The rows of the more menu, in order: Copy link, Download CSV, Copy as a picture. A row only when it applies. */
export function moreItems({ link = true, csv = true, picture = true } = {}) {
  return [link ? { id: 'link', label: 'Copy link', icon: 'link' } : null, csv ? { id: 'csv', label: 'Download CSV', icon: 'arrow-down' } : null,
    picture ? { id: 'picture', label: 'Copy as a picture', icon: 'image' } : null].filter(Boolean);
}

/** CSV text of rows of cells: a cell with a comma, quote or line break is quoted. */
export function csvText(rows) {
  const q = v => { const s = v == null ? '' : String(v).replace(/\s+/g, ' ').trim(); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return rows.map(r => r.map(q).join(',')).join('\n');
}

/** A <table> as CSV: its head, body and foot rows, cell text only, with what it is on top. null with no body rows. */
export function tableCsv(table, { title = '', sub = '' } = {}) {
  if (!table) return null;
  const rows = [...table.querySelectorAll('tr')].map(tr => [...tr.children].map(c => c.textContent));
  if (rows.length < 2) return null;
  return csvText([[title], sub ? [sub] : null, [], ...rows].filter(Boolean));
}

const fileName = (...parts) => parts.filter(Boolean).join(' ').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'export';

/** The ⋯ for a pop-up head. target: the element (or a function returning it) whose table and picture are taken;
    title, sub: strings or functions (the pop-up's title can change after it opens). */
export function popupMore({ target, title, sub, link = true } = {}) {
  const val = v => (typeof v === 'function' ? v() : v);
  const el = () => val(target);
  const run = {
    async link() {
      try { await navigator.clipboard.writeText(location.href); toast('Link copied'); }
      catch { toast('This browser would not copy the link', { tone: 'bad' }); }
    },
    csv() {
      const box = el();
      const table = box && [...box.querySelectorAll('table')].find(t => t.offsetParent !== null);
      const text = tableCsv(table, { title: val(title), sub: val(sub) });
      if (!text) { toast('No table in this view to download'); return; }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
      a.download = fileName(val(title), new Date().toISOString().slice(0, 10)) + '.csv';
      document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    },
    async picture() {
      toast('Making the picture');
      try {
        const { exportSection, fileName: fn } = await import('./share.js');
        const { copyCanvas } = await import('./export.js');
        const cv = await exportSection({ target: el(), title: val(title), range: val(sub) });
        const name = fn(val(title), new Date().toISOString().slice(0, 10));
        const r = await copyCanvas(cv, name + '.png');
        toast(r === 'copied' ? 'Copied as a picture' : 'Saved ' + name + '.png (this browser cannot copy pictures)');
      } catch (e) { toast((e && e.message) || 'Could not make the picture', { tone: 'bad' }); }
    },
  };
  /* the rows are worked out when the menu opens: Download CSV only while a table is on screen */
  const hasTable = () => { const box = el(); return !!(box && [...box.querySelectorAll('table')].some(t => t.offsetParent !== null)); };
  const b = menuButton('More', () => moreItems({ link, csv: hasTable() }).map(it => ({ label: it.label, icon: it.icon, onPick: () => run[it.id]() })), { iconOnly: true, icon: 'more', size: 'sm' });
  b.classList.add('pop-more', 'no-export');
  return b;
}
