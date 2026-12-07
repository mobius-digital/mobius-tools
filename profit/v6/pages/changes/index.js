/* Changes (route #/brand/<brand>/changes/index, and #/agency/all/changes/index for every brand). Who changed what
   on Meta, why, and whether it was made in the app, newest first, one card per day. A change made in the app in
   the last 24 hours carries Undo for the team (act.js undoSheet: meta.undo {act, write}). A client sees only the
   changes with a line written for them, and no names. The agency view lists the changes that matter on every brand,
   with a Brand column. Reads: reads.js changesFor. */

import { h, ic, swap, segmented, empty, errorState, sheet, block, button } from '../../kit.js';
import { APP_NAME } from '../../config.js';
import { setWriter } from '../../write.js';
import { isSample } from '../../data.js';
import { session } from '../../session.js';
import { relativeTime } from '../../fmt.js';
import { sampleWrite } from '../ads/write-sample.js';
import { canUndo } from '../ads/act-model.js';
import { undoSheet } from '../ads/act.js';
import { afterUndo } from '../ads/suggest.js';
import { changesFor } from './reads.js';
import { dayGroups, filterRows, counts, catWord, longDay, nameOf, KINDS, stamp, pageOf } from './model.js';
import { changesStyles } from './style.js';
import { isV7 } from '../../look.js';

const isClient = () => { const s = session(); return s.role === 'client' || !!s.asClient; };
const APP_TAIL = new RegExp('\\s+in\\s+' + APP_NAME + '$', 'i');
const whoText = (r, chip = false) => [nameOf(String(r.who || '').replace(APP_TAIL, '')), chip && r.app ? null : r.via].filter(Boolean).join(', ');
const brandOf = id => (session().brands || []).find(b => b.id === id) || null;

function openChange(r, d, ctx, redraw) {
  const s = stamp(r.at, ctx.brand && ctx.brand.tz);
  const kv = (label, value) => (value ? h('div', null, h('small', null, label), h('span', null, value)) : null);
  const brand = ctx.brand || brandOf(r.brandId);
  const undoable = !d.client && canUndo(r, session(), Date.now(), brand);
  const sh = sheet({ title: r.what, body: h('div', { class: 'cg-sheet' },
    h('div', { class: 'cg-kv' }, [
      !ctx.brand && r.brandName ? kv('Brand', r.brandName) : null,
      kv('What', catWord(r.cat)),
      r.name ? kv('On', [r.level, r.name].filter(Boolean).join(' ')) : null,
      kv('When', [longDay(s.day), s.time].filter(Boolean).join(', ')),
      d.client ? null : kv('Who', whoText(r) || 'Not named'),
      /* a launch row: each ad keeps its own Undo (review of PR #544) */
      r.items ? kv(r.count + ' ' + (r.cat === 'new_adset' ? 'ad sets' : 'ads'), h('ul', { class: 'cg-parts' }, r.items.map(x => h('li', null, h('span', null, x.name || x.what),
        x.undone ? h('span', { class: 'cg-undone' }, 'Undone') : !d.client && canUndo(x, session(), Date.now(), brand) ? button('Undo', { size: 'sm', icon: 'undo', onClick: () => { sh.close(); undo(x, ctx, redraw); } }) : null)))) : null,
      kv('Why', r.why || (d.client ? '' : h('span', { class: 'cg-quiet' }, 'No reason written yet'))),
      !d.client && r.clientWhy && r.clientWhy !== r.why ? kv('Client reads', r.clientWhy) : null,
      r.write && !d.client ? kv('Write id', r.write) : null,
      r.undone && !d.client ? kv('Undo', 'This change was undone. ' + (r.platform === 'google' ? 'Google' : 'Meta') + ' has the old value back.') : null,
    ].filter(Boolean)),
    undoable ? button('Undo this change', { kind: 'primary', icon: 'undo', onClick: () => { sh.close(); undo(r, ctx, redraw); } }) : null) });
  return sh;
}
function undo(r, ctx, redraw) {
  undoSheet({ act: r.brandId || (ctx.brand && ctx.brand.id), write: r.write, what: r.what, name: [r.level, r.name].filter(Boolean).join(' ') }, async ok => {
    if (!ok) return;
    r.undone = true;
    /* a Yes made in this tab: its suggestion comes back */
    await afterUndo(r.write).catch(() => {});
    redraw();
  });
}

function dayTable(rows, d, ctx, redraw) {
  const agency = !ctx.brand;
  const s = session();
  const head = h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Time'), agency ? h('th', { scope: 'col' }, 'Brand') : null, h('th', { scope: 'col' }, 'What changed'),
    d.client ? null : h('th', { scope: 'col' }, 'Who'), d.client ? null : h('th', { scope: 'col' }, h('span', { class: 'vh' }, 'Undo'))));
  const body = h('tbody', null, rows.map(({ r, time }) => {
    const brand = ctx.brand || brandOf(r.brandId);
    const undoable = !d.client && canUndo(r, s, Date.now(), brand);
    const open = () => openChange(r, d, ctx, redraw);
    const tr = h('tr', { tabindex: '0', 'aria-label': r.what },
      h('td', { class: 't' }, time),
      agency ? h('td', { class: 'b' }, r.brandName || '') : null,
      h('td', { class: 'x' }, h('div', { class: 'cg-what' }, h('b', null, r.what),
        r.name ? h('span', { class: 'cg-on' }, h('i', null, r.level || catWord(r.cat)), r.name) : null,
        r.why ? h('span', { class: 'cg-why' }, r.why) : d.client ? null : h('span', { class: 'cg-why cg-quiet' }, 'No reason written yet'))),
      d.client ? null : h('td', { class: 'w' }, whoText(r, true) || '', r.app ? h('div', null, h('span', { class: 'cg-app' }, ic('check'), 'in the app')) : null),
      d.client ? null : h('td', { class: 'u' }, r.undone ? h('span', { class: 'cg-undone' }, 'Undone')
        : undoable ? button('Undo', { size: 'sm', icon: 'undo', onClick: e => { e.stopPropagation(); undo(r, ctx, redraw); } }) : null));
    tr.addEventListener('click', open);
    tr.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target === tr) { e.preventDefault(); open(); } });
    return tr;
  }));
  return h('table', { class: 'cg-t' }, head, body);
}

export default {
  title: 'Changes',
  controls: ['range'],
  async load(ctx) {
    return changesFor(ctx.brand, ctx.win, { client: isClient() });
  },
  render(el, ctx, d) {
    /* set here, not in load(): an in place update runs cleanup() (which clears it) after load */
    if (isSample()) setWriter(sampleWrite);
    changesStyles();
    const agency = !ctx.brand;
    const label = (ctx.win && ctx.win.dates) || '';
    ctx.setHead({ title: 'Changes', sub: agency ? 'Every brand' : null, asOf: d.asOf, area: isV7() ? null : 'Changes',
      sources: [{ id: 'meta', name: d.client ? 'Changes we made' : 'Meta change log', asOf: d.asOf ? Date.parse(d.asOf) : null, state: d.state === 'error' ? 'error' : 'ok' }] });
    if (isV7() && d.state !== 'error') { const at = location.hash.split('?')[0]; import('./changes7.js').then(V => { if (location.hash.split('?')[0] !== at || !el.isConnected) return; V.renderChanges7(el, ctx, d, { openChange, undo, whoText, brandOf }); }); return; }
    if (d.state === 'error') { el.append(errorState({ title: 'The change list did not answer', text: d.stateNote || 'Nothing was read. Try again in a minute.' })); return; }
    const all = d.rows || [];
    const keyRows = all.filter(r => r.matters);
    let key = !d.client && !agency && keyRows.length > 0 && keyRows.length < all.length;
    let kind = 'all', page = 0;
    const c = counts(all);
    const stat = (t, v, sub) => h('div', { class: 'cg-stat' }, h('small', null, t), h('b', null, String(v)), sub ? h('span', null, sub) : null);
    const stats = h('div', { class: 'cg-stats' },
      stat(d.client ? 'Changes made for you' : 'Changes', c.total, agency ? `across ${c.brands} brand${c.brands === 1 ? '' : 's'}` : d.client ? null : `${c.matters} that matter`),
      stat('Budgets moved', c.budget), stat('Turned off', c.off), stat('New ads and sets', c.fresh));
    const list = h('div', { class: 'cg' });
    const bar = h('div', { class: 'cg-bar' });
    const redraw = () => {
      const rows = filterRows(all, { kind, key });
      const pg = pageOf(rows, page);
      page = pg.page;
      const groups = dayGroups(pg.rows, ctx.brand && ctx.brand.tz);
      swap(list, ...(groups.length ? groups.map(g => block({ title: longDay(g.day), range: `${g.rows.length} change${g.rows.length === 1 ? '' : 's'}`, flush: true, share: false, tag: 'h3' }, dayTable(g.rows, d, ctx, redraw)))
        : [empty({ title: 'None of these on these dates', text: 'Pick another filter or a longer range at the top.' })]),
        pg.pages > 1 ? h('nav', { class: 'cg-more', 'aria-label': 'Pages' }, button('Newer', { size: 'sm', disabled: pg.page === 0, onClick: () => { if (page > 0) { page -= 1; redraw(); } } }),
          h('span', { class: 'cg-note' }, `${pg.from} to ${pg.to} of ${pg.total}`),
          button('Older', { size: 'sm', disabled: pg.page >= pg.pages - 1, onClick: () => { if (page < pg.pages - 1) { page += 1; redraw(); } } })) : null);
    };
    const drawBar = () => swap(bar,
      !d.client && !agency && keyRows.length && keyRows.length < all.length
        ? segmented([{ id: 'key', label: `Changes that matter ${keyRows.length}` }, { id: 'all', label: `Everything ${all.length}` }], key ? 'key' : 'all', id => { key = id === 'key'; page = 0; redraw(); }, { label: 'Which changes', size: 'sm' }) : null,
      segmented(KINDS.filter(k => k[0] === 'all' || all.some(r => k[2](r.cat || ''))).map(([id, l]) => ({ id, label: l })), kind, id => { kind = id; page = 0; redraw(); }, { label: 'Kind of change', size: 'sm' }),
      h('span', { class: 'sp' }),
      h('p', { class: 'cg-note' }, [label || null, d.agency && d.other ? `${d.other} small edits, like renames, left out` : null,
        d.capped ? 'Partial list' : null, d.asOf ? 'read ' + relativeTime(d.asOf) : null].filter(Boolean).join(', ')));
    if (!all.length) {
      el.append(h('div', { class: 'cg' }, empty({ title: 'No changes on these dates', text: d.client ? 'When we change your ads, the change and the reason show here.' : agency && d.other ? `${d.other} small edits, like renames, were left out. Pick a longer range at the top.` : 'Pick a longer range at the top to see earlier changes.' })));
      return;
    }
    drawBar(); redraw();
    el.append(h('div', { class: 'cg' }, stats, bar, list));
  },
  cleanup() { if (isSample()) setWriter(null); },
};
