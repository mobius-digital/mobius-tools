/* Creative > Library on the v7 design system (profit/DESIGN.md 5i), behind the look switch (look.js isV7, ?v7=1).
   library.js hands off here only in the new look; the old look never loads this file. Same reads and writes as the
   old page (lib/reads.js, lib/model.js createFlow), so Add and Save note land the same way.

   The page's question: what do we have to make the next ad with?
   Top to bottom (card size follows the data):
     1. The question line, which says what the library is: photos from the brand's folder and ads the team saved to copy.
     2. The pictures (no count tiles: the tabs and chips already carry the counts, audit 2026-12-06) (wide): Photos | Reference ads as tabs with counts, the folder link and Add in the card head.
        Photos: search (sent to the server), People and Setting chips, a grid that keeps each photo's own shape.
        Reference ads: the saved ads, newest first, each with its note.
        A picture opens its sheet: the photo big with its tags and where it came from, or the reference with its
        note (editable for the team). ?item=<id> reopens it on reload.
   No Add and no note edit for a client, See as client or a viewer (model.js canWrite). Sample mode: lib/sample.js
   writes stay in the tab; the sample photos show local product pictures (pages/_sample/ads). */

import { h, ic } from '../../kit/v7-dom.js';
import { keepFocus, card, btn, sheet7, chip, tabs7, search7, field, stateBox, skeleton7, pageAsk, toast7 } from '../../kit/v7.js';
import { addStyles } from '../../kit.js';
import { workers, APP_NAME } from '../../config.js';
import { isSample, settingNow, saveSetting } from '../../data.js';
import { setWriter } from '../../write.js';
import { num } from '../../fmt.js';
import { headSource, headAsOf, SHELF } from '../../heads.js';
import { canWrite } from './model.js';
import { query, setParam, said } from './sheet.js';
import { assetsFor, inspoFor, linkFor, send, why } from './lib/reads.js';
import { sampleWrite } from './lib/sample.js';
import { sampleWrite as sampleProdWrite } from './sample.js';
import { openNewCard } from './newcard7.js';
import { PEOPLE, STUDIO, PHOTO_CAP, REF_CAP, countRow, capLine, settingChips, photoSrc, refFace, savedBy, linkProblem, dayLabel, peopleStart, hasLooks, createFlow, safeHref } from './lib/model.js';
import { LIB7_CSS } from './lib7-css.js';

const PEOPLE_KEY = 'library.people';
let ALIVE = false, TICKET = 0;
const plural = (n, one, many) => num(n) + ' ' + (n === 1 ? one : many || one + 's');

async function readAll(act, { fresh = false } = {}) {
  const [photos, refs, link] = await Promise.all([assetsFor(act, {}, { fresh }), inspoFor(act, { fresh }), linkFor(act).catch(() => null)]);
  return { photos, refs, link };
}

export function renderLibrary7(el, ctx) { run(el, ctx); }
export function cleanupLibrary7() { ALIVE = false; TICKET++; if (isSample()) setWriter(null); }

function run(el, ctx) {
  addStyles('lib7-css', LIB7_CSS);
  const my = ++TICKET;
  ALIVE = true;
  const alive = () => my === TICKET && ALIVE;
  /* the sample world sends nothing: library writes to its sample writer, a new card to the production one */
  if (isSample()) setWriter((name, body, spec) => (String(name).startsWith('prod.') ? sampleProdWrite(name, body, spec) : sampleWrite(name, body, spec)));
  if (!ctx.brand) { el.replaceChildren(h('div', { class: 'l7' }, stateBox({ kind: 'empty', title: 'Pick a brand', text: "The library shows one brand's photos and saved ads. Pick a brand at the top." }))); return; }
  el.replaceChildren(h('div', { class: 'l7 l7-lib' }, skeleton7('tiles', { n: 8 })));
  readAll(ctx.brand.id, { fresh: true }).then(d => { if (alive()) page(el, ctx, d, alive); },
    e => { if (alive()) el.replaceChildren(h('div', { class: 'l7' }, stateBox({ kind: 'error', title: 'The library did not load', text: why(e), action: 'Try again', onAction: () => run(el, ctx) }))); });
}

/* a sample photo has no picture kept: show a local product picture so the page reads as it will with real photos */
const sampleSrc = i => 'pages/_sample/ads/ad-' + String((i % 24) + 1).padStart(2, '0') + '.jpg';

function page(el, ctx, first, alive) {
  const act = ctx.brand.id, write = canWrite(ctx.session), base = workers().ah;
  const F = createFlow({ act, first, view: query().get('v') === 'refs' ? 'refs' : 'photos', readAll: o => readAll(act, o), readRefs: async o => {
    const r = await inspoFor(act, o);
    if (r.error) throw new Error('Saved, but the list could not be read again: ' + r.error);
    return r.data;
  }, send });
  const st = { q: '', people: peopleStart(settingNow(PEOPLE_KEY, 'all'), first.photos && first.photos.data), setting: '', waiting: false };
  let grid = first.photos, gridTicket = 0, timer = null;
  const S = () => F.state;
  const srcOf = (x, i) => photoSrc(base, act, x) || (isSample() ? sampleSrc(i) : null);
  const filtered = () => !!(st.q || st.people !== 'all' || st.setting);

  const bodyEl = h('div', { class: 'l7-lib-body' });
  const tabsHost = h('div', { class: 'l7-lib-tabs' });
  const headActs = h('div', { class: 'l7-lib-acts' });
  /* no card title: the page ask above already says what this is (audit 2026-12-06); the tabs take its place in the head
     row, the folder link and Add at its right */
  const libCard = card({ head: h('div', { class: 'l7-lib-hrow' }, tabsHost, headActs), cls: 'l7-lib-card' });
  libCard.append(bodyEl);

  const photos = () => S().photos, refs = () => S().refs, link = () => S().link;
  const photoCount = () => (photos().data ? countRow(photos().data)[0].value : null);
  const refCount = () => (refs().data ? (refs().data.items || []).length : null);

  function head() {
    const p = photos();
    if (p.data || p.error) {
      const l = link();
      const src = [headSource({ id: 'library', name: l && l.label ? l.label + ' (photo folder)' : 'Photo folder', asOf: p.data && p.data.synced_at, error: p.error || null, shelf: SHELF.hourly })];
      ctx.setHead({ asOf: headAsOf(src), sources: src });
    }
  }

  function setView(v) {
    if (S().view === v) return;
    S().view = v; setParam('v', v === 'refs' ? 'refs' : null); drawTabs(); drawBody();
  }
  function drawTabs() {
    const items = [{ id: 'photos', label: 'Photos', count: photoCount() == null ? null : num(photoCount()) }, { id: 'refs', label: 'Reference ads', count: refCount() == null ? null : num(refCount()) }];
    tabsHost.replaceChildren(tabs7({ items, value: S().view, label: 'Library views', onChange: v => setView(v) }));
    const l = link();
    headActs.replaceChildren(
      l && safeHref(l.url) ? h('a', { class: 'l7-btn quiet', href: safeHref(l.url), target: '_blank', rel: 'noopener noreferrer' }, ic('external'), h('span', null, l.label || (l.kind === 'frame' ? 'Frame folder' : 'Drive folder'))) : null,
      write ? btn('Add a reference ad', { kind: 'yes', icon: 'plus', onClick: openAdd }) : null);
  }

  function drawBody() { return S().view === 'refs' ? drawRefs() : drawPhotos(); }

  /* ---------- Photos ---------- */
  let filtersEl = null, gridEl = null, nEl = null, capEl = null;
  function drawPhotos() {
    const p = photos();
    if (!p.data) { bodyEl.replaceChildren(stateBox({ kind: 'error', title: 'Could not read the photos', text: p.error || 'Check the connection and try again.', action: 'Try again', onAction: reread })); return; }
    const d = p.data;
    if (!photoCount() && !(d.items || []).length) {
      const linked = (d.sources && d.sources.length) || (link() && link().url);
      bodyEl.replaceChildren(stateBox({ kind: 'empty', title: linked ? 'The folder is being read' : 'No photo folder is connected',
        text: linked ? 'Photos show here once they are read, a few at a time each hour.' : write ? "Add the brand's photo folder in Brand settings. Every photo in it is read and tagged once." : 'Share your photo folder with the team and they connect it here.' }));
      return;
    }
    const q = search7({ value: st.q, label: 'Search the photos', placeholder: 'Search: man in a polo, buckle close up', onInput: v => { st.q = v; refilter(); } });
    filtersEl = h('div', { class: 'l7-lib-chips' });
    nEl = h('p', { class: 'l7-lib-n', role: 'status' });
    gridEl = h('div', { class: 'l7-lib-grid', role: 'list', 'aria-label': 'Photos' });
    capEl = h('p', { class: 'l7-lib-n' });
    bodyEl.replaceChildren(h('div', { class: 'l7-lib-tools' }, q.el, nEl), filtersEl, gridEl, capEl);
    drawFilters(); drawGrid();
  }
  function drawFilters() {
    if (!filtersEl || !photos().data) return;
    const d = photos().data;
    const people = PEOPLE.filter(p => p.id !== 'studio' || hasLooks(d)).map(p => chip(p.label, { on: !st.waiting && st.people === p.id, onClick: () => {
      st.people = p.id; st.waiting = false; saveSetting(PEOPLE_KEY, p.id === 'all' ? null : p.id); drawFilters(); refilter();
    } }));
    const waiting = chip('Waiting for tags', { on: st.waiting, onClick: () => { st.waiting = !st.waiting; drawFilters(); drawGrid(); } });
    const sets = settingChips(d.settings).map(x => chip(x.label, { on: st.setting === x.id, count: x.n, onClick: () => { st.setting = st.setting === x.id ? '' : x.id; drawFilters(); refilter(); } }));
    const back = keepFocus(filtersEl);
    /* one filter row: who is in it, then the settings after a thin line (audit 2026-12-06: photos start higher) */
    filtersEl.replaceChildren(h('div', { class: 'l7-lib-row', role: 'group', 'aria-label': 'Filter the photos' },
      h('span', { role: 'group', 'aria-label': 'People', style: 'display:contents' }, ...people, waiting),
      sets.length ? h('span', { class: 'l7-lib-sep', 'aria-hidden': 'true' }) : null,
      sets.length ? h('span', { role: 'group', 'aria-label': 'Setting', style: 'display:contents' }, ...sets) : null));
    back();
  }
  async function readGrid({ fresh = false } = {}) {
    const my = ++gridTicket;
    const r = await assetsFor(act, { q: st.q, people: st.people, setting: st.setting }, { fresh });
    if (my !== gridTicket || !alive()) return false;
    grid = r; return true;
  }
  function refilter({ fresh = false } = {}) {
    clearTimeout(timer);
    if (!filtered()) { gridTicket++; grid = photos(); drawGrid(); return; }
    if (gridEl) gridEl.replaceChildren(skeleton7('tiles', { n: 8 }));
    timer = setTimeout(async () => { if (await readGrid({ fresh })) drawGrid(); }, 250);
  }
  function drawGrid() {
    if (!gridEl) return;
    if (!grid.data) { gridEl.replaceChildren(stateBox({ kind: 'error', title: 'Could not search the photos', text: grid.error || 'Try again.', action: 'Try again', onAction: () => refilter({ fresh: true }) })); return; }
    let items = grid.data.items || [];
    if (st.waiting) items = items.filter(x => x.status === 'new');
    const on = filtered() || st.waiting;
    nEl.textContent = on ? plural(items.length, 'photo') + ' match' : plural(items.length, 'photo') + ', newest first';
    capEl.textContent = capLine(items.length, PHOTO_CAP) || '';
    if (!items.length) { gridEl.replaceChildren(stateBox({ kind: 'filtered', title: 'No photo matches', text: 'Try fewer words or another chip.' })); return; }
    gridEl.replaceChildren(...items.map((x, i) => photoTile(x, i)));
  }
  function photoTile(x, i) {
    const src = srcOf(x, i);
    const ratio = x.w && x.h ? `${x.w} / ${x.h}` : '4 / 5';
    const badge = x.source === STUDIO ? 'Made in Studio' : x.status === 'new' ? 'Waiting for tags' : +x.people > 0 ? plural(+x.people, 'person', 'people') : null;
    const pic = h('span', { class: 'l7-lib-pic', style: `aspect-ratio:${ratio};${x.art && x.art.bg ? 'background:' + x.art.bg : ''}` },
      src ? h('img', { src, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' }) : ic('image'),
      badge ? h('span', { class: 'l7-lib-badge' }, badge) : null);
    const img = pic.querySelector('img');
    if (img) img.addEventListener('error', () => img.replaceWith(ic('image')), { once: true });
    const b = h('button', { type: 'button', class: 'l7-lib-tile', 'aria-label': x.descr || x.name || 'Photo' }, pic,
      h('span', { class: 'l7-lib-t' }, x.descr || x.name || 'Photo'),
      h('span', { class: 'l7-lib-m' }, x.status === 'new' ? 'Not tagged yet' : [x.setting, x.shot].filter(Boolean).join(', ') || 'No tags'));
    b.addEventListener('click', () => openPhoto(x, i));
    /* Make an ad from this sits on the tile itself (beside the tile's button, never inside it) */
    const make = write ? h('button', { type: 'button', class: 'l7-lib-tmake', 'aria-label': 'Make an ad from this: ' + (x.descr || x.name || 'photo') }, ic('plus'), h('span', null, 'Make an ad')) : null;
    if (make) make.addEventListener('click', e => { e.stopPropagation(); makeAd(x, src); });
    return h('div', { role: 'listitem', class: 'l7-lib-item' }, b, make);
  }
  /* the sheet's actions: open the file where it lives (a Drive file opens on its own page), or the whole folder */
  function photoActs(x, src) {
    const l = link();
    const drive = x.file_id && x.source !== STUDIO && (!l || l.kind !== 'frame') && /^[\w-]{10,}$/.test(String(x.file_id)) ? 'https://drive.google.com/file/d/' + x.file_id + '/view' : null;
    const fileHref = safeHref(drive || src || '');
    const folderHref = l && safeHref(l.url);
    if (!fileHref && !folderHref) return null;
    const a = (href, icon, text) => h('a', { class: 'l7-btn quiet', href, target: '_blank', rel: 'noopener noreferrer' }, ic(icon), h('span', null, text));
    return h('div', { class: 'l7-lib-acts l7-lib-shacts' }, fileHref ? a(fileHref, 'external', drive ? 'Open in Drive' : 'Open the full photo') : null, folderHref ? a(folderHref, 'external', 'Open the folder') : null);
  }
  /* Make an ad from this: the same create-card sheet What works opens for a new version, the photo named in the brief */
  function makeAd(x, src) {
    const l = link();
    const drive = x.file_id && x.source !== STUDIO && (!l || l.kind !== 'frame') && /^[\w-]{10,}$/.test(String(x.file_id)) ? 'https://drive.google.com/file/d/' + x.file_id + '/view' : null;
    const href = safeHref(drive || (src && /^https?:/.test(src) ? src : '') || '');
    const label = x.descr || x.name || 'this photo';
    openNewCard({ sheetTitle: 'Make an ad from this', card: { title: 'New ad: ' + label, act, format: 'Static',
      brief: ['Idea: a new ad built on the photo "' + label + '".',
        x.name ? 'Photo: ' + x.name + (x.path ? ', in ' + x.path : '') : null,
        href ? 'Link: ' + href : null,
        [x.setting, x.shot].filter(Boolean).length ? 'In it: ' + [x.setting, x.shot].filter(Boolean).join(', ') : null].filter(Boolean).join('\n') },
      face: { thumb: src, name: label, sub: 'Photo' + (x.w && x.h ? ' · ' + x.w + ' x ' + x.h : '') } });
  }
  function openPhoto(x, i) {
    const src = srcOf(x, i);
    const facts = [
      ['People', x.status === 'new' ? '' : +x.people > 0 ? plural(+x.people, 'person', 'people') : 'No people'],
      ['Setting', x.setting], ['Shot', x.shot], ['Products', x.products], ['Colors', x.colors],
      ['Size', x.w && x.h ? x.w + ' x ' + x.h : ''],
      ['Where it came from', x.source === STUDIO ? 'Made in Studio' : x.path],
      ['File', x.name], ['Added', dayLabel(x.modified)],
    ].filter(f => f[1]);
    const tags = [x.setting, x.shot, ...String(x.products || '').split(',')].map(t => String(t || '').trim()).filter(Boolean);
    const body = h('div', { class: 'l7-lib-sh' },
      h('div', { class: 'l7-lib-shpic', style: x.w && x.h ? `aspect-ratio:${x.w} / ${x.h}` : null }, src ? h('img', { src, alt: x.descr || '', referrerpolicy: 'no-referrer' }) : ic('image')),
      h('div', { class: 'l7-lib-shfacts' },
        x.status === 'new' ? h('p', { class: 'l7-lib-n' }, 'Waiting for tags. New photos are tagged a few at a time each hour.') : null,
        tags.length ? h('div', { class: 'l7-lib-tags' }, tags.map(t => h('span', null, t))) : null,
        write ? h('div', { class: 'l7-lib-make' }, btn('Make an ad from this', { kind: 'yes', icon: 'plus', onClick: () => makeAd(x, src) })) : null,
        h('dl', { class: 'l7-lib-dl' }, facts.map(([k, v]) => [h('dt', null, k), h('dd', null, String(v))])),
        photoActs(x, src),
        h('p', { class: 'l7-lib-n' }, APP_NAME + ' does not record yet which ads used this photo.')));
    openSheet(x.file_id, x.descr || x.name || 'Photo', body);
  }

  /* ---------- Reference ads ---------- */
  function drawRefs() {
    const r = refs();
    if (!r.data) { bodyEl.replaceChildren(stateBox({ kind: 'error', title: 'Could not read the reference ads', text: r.error || 'Check the connection and try again.', action: 'Try again', onAction: reread })); return; }
    const items = r.data.items || [];
    if (!items.length) {
      bodyEl.replaceChildren(stateBox({ kind: 'empty', title: 'No reference ads saved yet', text: write ? 'Add saves the link of another brand’s ad worth copying, with a note on what to copy.' : 'The team saves ads worth copying here.', action: write ? 'Add a reference ad' : null, onAction: openAdd }));
      return;
    }
    const cap = capLine(items.length, REF_CAP);
    bodyEl.replaceChildren(
      h('p', { class: 'l7-lib-n' }, plural(items.length, 'saved ad') + ', newest first. Open one for its note and the link.'),
      h('div', { class: 'l7-lib-grid refs', role: 'list', 'aria-label': 'Reference ads' }, items.map(refTile)),
      cap ? h('p', { class: 'l7-lib-n' }, cap) : null);
  }
  function refPic(it, big = false) {
    const f = refFace(it);
    const words = () => h('span', { class: 'l7-lib-face' + (big ? ' big' : '') }, ic('link'), f.site ? h('small', null, f.site) : null, h('b', null, f.title));
    const box = h('span', { class: 'l7-lib-pic ref', style: it.art && it.art.bg ? `background:${it.art.bg}` : null });
    if (f.src) {
      const img = h('img', { src: f.src, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
      img.addEventListener('error', () => img.replaceWith(words()), { once: true });
      box.append(img);
    } else if (it.art && it.art.kind === 'ad' && it.art.text) box.append(h('span', { class: 'l7-lib-art' }, it.art.text));
    else box.append(words());
    return box;
  }
  function refTile(it) {
    const f = refFace(it);
    const b = h('button', { type: 'button', class: 'l7-lib-tile' + (it.id === S().newId ? ' new' : ''), 'aria-label': f.title },
      refPic(it),
      h('span', { class: 'l7-lib-t' }, f.title),
      it.note ? h('span', { class: 'l7-lib-note' }, it.note) : null,
      h('span', { class: 'l7-lib-m' }, savedBy(it.by) + (it.at ? ', ' + dayLabel(it.at) : '')));
    b.addEventListener('click', () => openRef(it));
    return h('div', { role: 'listitem' }, b);
  }
  function openRef(it) {
    const f = refFace(it);
    const noteBox = h('section', { class: 'l7-lib-notebox' });
    const drawNote = cur => {
      if (!write) { noteBox.replaceChildren(h('h3', null, 'What to copy from it'), h('p', { class: cur.note ? '' : 'l7-lib-n' }, cur.note || 'No note.')); return; }
      const ta = h('textarea', { class: 'l7-in l7-lib-ta', rows: '3', placeholder: 'What to copy from it', 'aria-label': 'What to copy from it' });
      ta.value = cur.note || '';
      const save = btn('Save the note', { kind: 'yes', onClick: async () => {
        if (save.disabled) return;
        save.disabled = true;
        try {
          const list = await F.note({ id: cur.id, note: ta.value });
          if (!alive()) return;
          toast7({ text: said('Note saved.') });
          drawNote(list.find(x => x.id === cur.id) || { ...cur, note: ta.value.trim() });
          drawTabs(); if (S().view === 'refs') drawRefs();
        } catch (e) { toast7({ text: why(e) }); save.disabled = false; }
      } });
      noteBox.replaceChildren(h('h3', null, 'What to copy from it'), ta, h('div', { class: 'l7-lib-row' }, save));
    };
    drawNote(it);
    const facts = [['Saved by', savedBy(it.by)], ['Saved', dayLabel(it.at)], ['Site', f.site]].filter(x => x[1]);
    const href = safeHref(it.url);
    const body = h('div', { class: 'l7-lib-sh' },
      h('div', { class: 'l7-lib-shpic' }, refPic(it, true)),
      h('div', { class: 'l7-lib-shfacts' },
        href ? h('a', { class: 'l7-btn', href, target: '_blank', rel: 'noopener noreferrer' }, ic('external'), h('span', null, 'Open the ad')) : null,
        h('dl', { class: 'l7-lib-dl' }, facts.map(([k, v]) => [h('dt', null, k), h('dd', null, String(v))])),
        noteBox));
    openSheet(it.id, f.title, body);
  }

  /* ---------- Add ---------- */
  function openAdd() {
    if (!write) return;
    const url = field({ label: 'Link to the ad', type: 'url', placeholder: 'https://', hint: 'An ad library page, a post or a video link.', validate: v => linkProblem(v) || '' });
    const note = field({ label: 'What to copy from it', placeholder: 'Optional', hint: 'The hook, the layout, the offer: one line.' });
    let busy = false;
    const go = async () => {
      if (busy || !url.check()) { if (!busy) url.input.focus(); return; }
      busy = true; save.disabled = true;
      try {
        const r = await F.save({ url: url.value(), note: note.value() });
        if (!alive()) return;
        sh.close();
        setParam('v', 'refs');
        toast7({ text: said(r.already ? 'Already saved. It is on the list.' : 'Saved to Reference ads.') });
        drawTabs(); drawBody();
      } catch (e) { url.setError(why(e)); }
      finally { busy = false; if (save.isConnected) save.disabled = false; }
    };
    [url.input, note.input].forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } }));
    const save = btn('Save the ad', { kind: 'yes', icon: 'check', onClick: go });
    const sh = sheet7({ title: 'Save a reference ad', body: h('div', { class: 'l7-lib-add' },
      h('p', { class: 'l7-lib-n' }, 'A reference is another brand’s ad worth copying. It shows on Reference ads for the whole team, newest first.'),
      url.el, note.el, h('div', { class: 'l7-lib-row' }, save, btn('Cancel', { kind: 'quiet', onClick: () => sh.close() }))) });
    setTimeout(() => url.input.focus(), 60);
  }

  /* ---------- the one sheet ---------- */
  function openSheet(id, title, body) {
    setParam('item', id);
    sheet7({ title, body, wide: true, onClose: () => { if (query().get('item') === id) setParam('item', null); } });
  }

  async function reread() {
    try { await F.reread(); } catch (e) { if (alive()) toast7({ text: 'Could not read the library again: ' + why(e) }); return; }
    if (!alive()) return;
    if (filtered()) await readGrid({ fresh: true }); else { gridTicket++; grid = photos(); }
    if (alive()) { head(); drawTabs(); drawBody(); }
  }

  head();
  el.replaceChildren(h('div', { class: 'l7 l7-lib' },
    pageAsk({ q: 'Photos and ads to make the next ad from', a: 'Photos from the brand’s folder, tagged by what is in them, and ads the team saved to copy from. Open one to see where it came from.' }),
    libCard));
  drawTabs(); drawBody();
  if (st.people !== 'all') refilter({ fresh: true });
  const want = query().get('item');
  if (want) {
    const pi = S().view === 'photos' && photos().data ? (photos().data.items || []).findIndex(x => x.file_id === want) : -1;
    const r = S().view === 'refs' && refs().data && (refs().data.items || []).find(x => x.id === want);
    if (pi >= 0) openPhoto(photos().data.items[pi], pi); else if (r) openRef(r); else setParam('item', null);
  }
}
