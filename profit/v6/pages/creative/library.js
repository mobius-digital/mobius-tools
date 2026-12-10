/* Creative > Library. "What do we have to make ads with?"
   Two views (address ?v=photos|refs): Photos, every picture in the brand's folder and the looks made in Studio, with
   a count row, search and People / Setting chips sent to the server, and a photo sheet; Reference ads, the ads the
   team saved to copy from, with a sheet where the note can be changed. One Add button saves a link (inspo.save) and
   the new tile lands first. A sheet keeps ?item=<id> in the address, so a reload opens it again.
   Reads: lib/reads.js. Writes: write.js names through lib/reads.js send() (inspo.save, inspo.note). No Add and no
   note edit for a client, See as client or a viewer. Sample mode: lib/sample.js, with setWriter(sampleWrite) on
   render and setWriter(null) on cleanup, so nothing leaves the tab.
   Not here yet (current app): the Table and Coverage views, Used in results, Sync now, connecting a folder, upload,
   Remove, and paging past the newest 400 photos or 200 references. */

import { h, swap, ic, addStyles, empty, skeleton, errorState, toast, tabs, button, drawer, iconButton } from '../../kit.js';
import { workers } from '../../config.js';
import { isSample, settingNow, saveSetting } from '../../data.js';
import { setWriter } from '../../write.js';
import { relativeTime, num } from '../../fmt.js';
import { isV7 } from '../../look.js';
import { headSource, headAsOf, SHELF } from '../../heads.js';
import { canWrite } from './model.js';
import { picture, query, setParam, said } from './sheet.js';
import { assetsFor, inspoFor, linkFor, send, why } from './lib/reads.js';
import { sampleWrite } from './lib/sample.js';
import { PEOPLE, STUDIO, PHOTO_CAP, REF_CAP, countRow, capLine, settingChips, photoSrc, refFace, savedBy, linkProblem, dayLabel, peopleStart, hasLooks, olderThan, createFlow, safeHref } from './lib/model.js';
import { CSS } from './lib/styles.js';
import { CSS as PR_CSS } from './styles.js';

const PEOPLE_KEY = 'library.people';
let SHEET = null, ALIVE = false, TICKET = 0, V7MOD = null;
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');

async function readAll(act, { fresh = false } = {}) {
  const [photos, refs, link] = await Promise.all([assetsFor(act, {}, { fresh }), inspoFor(act, { fresh }), linkFor(act).catch(() => null)]);
  return { photos, refs, link };
}

/* No load(): the page reads inside render (as Production does), so a newer saved read (lx:fresh) never redraws the
   grid under an open sheet. Each render gets a ticket; an answer for an older ticket is dropped. */
export default {
  /* Menu v2: the new look calls it Files (Work > Files) */
  title: () => (isV7() ? 'Files' : 'Library'),
  controls: [],
  render(el, ctx) {
    /* the new look has its own page (lib7.js); the old look below is unchanged */
    if (isV7()) { ++TICKET; import('./lib7.js').then(M => { V7MOD = M; M.renderLibrary7(el, ctx); }); return; }
    addStyles('lb-css', CSS);
    addStyles('pr-css', PR_CSS);
    const my = ++TICKET;
    ALIVE = true;
    if (isSample()) setWriter(sampleWrite);
    const root = h('div', { class: 'lb' }, skeleton('tile', 1), skeleton('card', 3));
    swap(el, root);
    if (!ctx.brand) {
      swap(root, empty({ title: 'Pick a brand', text: "The library shows one brand's photos and saved ads. Pick a brand at the top.", icon: 'image' }));
      return;
    }
    readAll(ctx.brand.id, { fresh: true }).then(d => {
      if (my !== TICKET || !ALIVE) return;
      page(root, ctx, d, my);
    }, e => {
      if (my !== TICKET || !ALIVE) return;
      swap(root, errorState({ title: 'Could not load the library', text: why(e), onRetry: () => this.render(el, ctx) }));
    });
  },
  cleanup() {
    if (V7MOD) V7MOD.cleanupLibrary7();
    ALIVE = false;
    TICKET++;
    if (SHEET) { try { SHEET.leave(); } catch {} SHEET = null; }
    if (isSample()) setWriter(null);
  },
};


/** A reference's face: its picture; a picture that will not load, or none, shows the site and title instead. */
function refPic(item, { big = false } = {}) {
  const f = refFace(item);
  const words = () => h('div', { class: 'lb-face' + (big ? ' big' : '') }, ic('link'), f.site ? h('small', null, f.site) : null, h('b', null, f.title));
  if (f.src) {
    const box = h('div', { class: 'pr-pic tall' });
    const img = h('img', { src: f.src, alt: f.title, loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
    img.addEventListener('error', () => box.replaceWith(words()), { once: true });
    box.append(img);
    return box;
  }
  if (item && item.art) return picture({ art: item.art, tall: true });
  return words();
}

function page(root, ctx, first, ticket) {
  const s = ctx.session, act = ctx.brand.id, write = canWrite(s);
  /* this render's page only: a newer render (a new brand, a redraw) or cleanup makes every later answer here stale */
  const live = () => ALIVE && ticket === TICKET;
  const base = workers().ah;
  /* the data and the order rules between Read again and the writes (lib/model.js createFlow) */
  const F = createFlow({ act, first, view: query().get('v') === 'refs' ? 'refs' : 'photos', readAll: o => readAll(act, o), readRefs: o => rereadRefs(o), send });
  const st = {
    get view() { return F.state.view; }, set view(v) { F.state.view = v; },
    q: '', people: peopleStart(settingNow(PEOPLE_KEY, 'all'), first.photos && first.photos.data), setting: '',
    adding: false, url: '', note: '', busy: false, newId: null, pending: false,
  };
  let photos = first.photos, refs = first.refs, link = first.link;
  const pull = () => { photos = F.state.photos; refs = F.state.refs; link = F.state.link; st.newId = F.state.newId; };
  let grid = photos;           // the filtered read the grid draws from (the base read when no filter is on)
  let gridTicket = 0, timer = null;

  const topEl = h('div', { class: 'lb-top' }), addEl = h('div', { hidden: true }), bodyEl = h('div', { class: 'lb-main' });
  swap(root, topEl, addEl, bodyEl);

  const photoCount = () => (photos.data ? countRow(photos.data)[0].value : null);
  const refCount = () => (refs.data ? (refs.data.items || []).length : null);

  function drawTop() {
    const t = tabs([{ id: 'photos', label: 'Photos', count: photoCount() == null ? null : num(photoCount()) }, { id: 'refs', label: 'Reference ads', count: refCount() == null ? null : num(refCount()) }],
      st.view, id => { st.view = id; setParam('v', id === 'refs' ? 'refs' : null); drawBody(); }, { label: 'Library views' });
    const synced = photos.data && photos.data.synced_at;
    /* the new look: no read time and no Read again here. The one Refresh at the top reads the library again (a new
       render, past every saved copy) and its dot carries the folder's read time. */
    const v7 = isV7();
    if (v7 && (photos.data || photos.error)) { const src = [headSource({ id: 'library', name: link && link.label ? link.label + ' (photo folder)' : 'Photo folder', asOf: synced, error: photos.error || null, shelf: SHELF.hourly })]; ctx.setHead({ asOf: headAsOf(src), sources: src }); }
    swap(topEl, t, h('span', { class: 'sp' }),
      link && safeHref(link.url) ? h('a', { class: 'lb-folder', href: safeHref(link.url), target: '_blank', rel: 'noopener noreferrer' }, ic('external'), h('span', null, link.label || (link.kind === 'frame' ? 'Frame folder' : 'Drive folder'))) : null,
      v7 ? null : h('span', { class: 'lb-read', role: 'status' }, synced ? 'Read ' + relativeTime(synced) : photos.data ? 'Folder not read yet' : ''),
      v7 ? null : iconButton('refresh', { label: 'Read again', size: 'sm', onClick: reread }),
      write ? button('Add', { kind: 'primary', size: 'sm', icon: 'plus', onClick: () => { st.adding = true; drawAdd(); } }) : null);
  }

  const filtered = () => !!(st.q || st.people !== 'all' || st.setting);
  /* Read again: photos, the folder link and the grid always; the reference list only when no write landed meanwhile */
  async function reread() {
    try { await F.reread(); }
    catch (e) { if (live()) toast('Could not read the library again: ' + why(e), { tone: 'bad' }); return; }
    if (!live()) return;
    pull();
    clearTimeout(timer);
    if (filtered()) { if (await readGrid({ fresh: true })) st.pending = false; }
    else { gridTicket++; grid = photos; st.pending = false; }
    if (live()) { drawTop(); drawBody(); }
  }

  function drawAdd() {
    addEl.hidden = !st.adding || !write;
    if (!st.adding || !write) { swap(addEl); return; }
    const msg = h('p', { class: 'lb-msg', role: 'alert' });
    const urlIn = h('input', { class: 'inp', type: 'url', inputmode: 'url', placeholder: 'https://', 'aria-label': 'Link to the ad', value: st.url });
    const noteIn = h('input', { class: 'inp', type: 'text', placeholder: 'What to copy from it (optional)', 'aria-label': 'Note', value: st.note });
    urlIn.addEventListener('input', () => { st.url = urlIn.value; msg.textContent = ''; });
    noteIn.addEventListener('input', () => { st.note = noteIn.value; });
    const go = async () => {
      if (st.busy) return;
      const bad = linkProblem(st.url);
      if (bad) { msg.textContent = bad; urlIn.focus(); return; }
      st.busy = true; saveB.setAttribute('aria-disabled', 'true');
      try {
        /* the save always applies its own list and opens Reference ads */
        const r = await F.save({ url: st.url, note: st.note });
        if (!live()) return;
        pull();
        st.url = ''; st.note = ''; st.adding = false; setParam('v', 'refs');
        toast(said(r.already ? 'Already saved. It is on the list.' : 'Saved to Reference ads.'), { tone: r.already ? undefined : 'good' });
        drawAdd(); drawTop(); drawBody();
      } catch (e) {
        msg.textContent = why(e);
      } finally { st.busy = false; if (saveB.isConnected) saveB.removeAttribute('aria-disabled'); }
    };
    urlIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    noteIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    const saveB = button('Save the ad', { kind: 'primary', icon: 'check', onClick: go });
    swap(addEl, h('section', { class: 'lb-add', 'aria-label': 'Save a reference ad' },
      h('h3', null, 'Save a reference ad'),
      h('div', { class: 'lb-add-f' }, urlIn, noteIn),
      msg,
      h('div', { class: 'lb-acts' }, saveB, button('Cancel', { kind: 'ghost', onClick: () => { st.adding = false; drawAdd(); } }))));
    setTimeout(() => urlIn.focus(), 30);
  }
  const rereadRefs = async o => {
    const r = await inspoFor(act, o);
    if (r.error) throw new Error('Saved, but the list could not be read again: ' + r.error);
    return r.data;
  };

  /* the grid's own read: the filters go to the server */
  async function readGrid({ fresh = false } = {}) {
    const my = ++gridTicket;
    const f = { q: st.q, people: st.people, setting: st.setting };
    let r = await assetsFor(act, f, { fresh });
    /* a kept copy older than the page's base read (from before Read again) is read again fresh */
    if (!fresh && r.data && olderThan(r.asOf, photos.asOf) && my === gridTicket && live()) r = await assetsFor(act, f, { fresh: true });
    if (my !== gridTicket || !live()) return false;
    grid = r;
    return true;
  }
  function refilter({ fresh = false } = {}) {
    clearTimeout(timer);
    if (!filtered()) { gridTicket++; grid = photos; st.pending = false; drawGrid(); return; }
    /* until the server answers, the grid shows its shape, never the last answer under the new filter */
    st.pending = true;
    drawGrid();
    timer = setTimeout(async () => {
      if (await readGrid({ fresh })) { st.pending = false; drawGrid(); }
    }, 300);
  }
  const gridEl = () => bodyEl.querySelector('[data-lb="grid"]');

  function drawBody() {
    if (st.view === 'refs') return drawRefs();
    return drawPhotos();
  }

  /* ---------- Photos ---------- */
  function drawPhotos() {
    if (!photos.data) {
      swap(bodyEl, errorState({ title: 'Could not read the photos', text: photos.error || 'Check the connection and try again.', onRetry: reread }));
      return;
    }
    const d = photos.data;
    const total = photoCount();
    if (!total && !(d.items || []).length) {
      const linked = (d.sources && d.sources.length) || (link && link.url);
      swap(bodyEl, empty({
        title: linked ? 'The folder is being read' : 'No photo folder is connected',
        text: linked ? 'Photos show here once they are read, a few at a time each hour.' : write ? "Add the brand's photo folder in Brand settings. Every photo in it is read and tagged once." : 'Share your photo folder with the team and they connect it here.',
        icon: 'image',
      }));
      return;
    }
    const counts = h('div', { class: 'lb-counts', role: 'group', 'aria-label': 'The library in numbers' }, countRow(d).map(c =>
      h('div', { class: 'lb-count' }, h('b', null, c.value == null ? '-' : num(c.value)), h('span', null, c.label), h('small', null, c.note))));
    const qBox = h('input', { class: 'inp', type: 'search', placeholder: 'Search: man in a polo, buckle close up', 'aria-label': 'Search the photos', value: st.q });
    qBox.addEventListener('input', () => { st.q = qBox.value; refilter(); });
    const chip = (label, on, n, pick) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(on), onClick: pick }, label, n != null ? h('i', null, String(n)) : null);
    const peopleRow = h('div', { class: 'lb-chips', role: 'group', 'aria-label': 'People' }, h('span', null, 'People'),
      PEOPLE.filter(p => p.id !== 'studio' || hasLooks(d)).map(p => chip(p.label, st.people === p.id, null, () => {
        st.people = p.id; saveSetting(PEOPLE_KEY, p.id === 'all' ? null : p.id); drawPhotos(); refilter();
      })));
    const sets = settingChips(d.settings);
    const setRow = sets.length ? h('div', { class: 'lb-chips', role: 'group', 'aria-label': 'Setting' }, h('span', null, 'Setting'),
      chip('Any', !st.setting, null, () => { st.setting = ''; drawPhotos(); refilter(); }),
      sets.map(x => chip(x.label, st.setting === x.id, x.n, () => { st.setting = st.setting === x.id ? '' : x.id; drawPhotos(); refilter(); }))) : null;
    const nEl = h('span', { class: 'lb-n', 'data-lb': 'n' });
    swap(bodyEl, counts,
      h('div', { class: 'lb-tools' }, h('div', { class: 'lb-find' }, h('label', { class: 'lb-q' }, ic('search'), qBox), nEl), peopleRow, setRow),
      h('div', { class: 'lb-grid', 'data-lb': 'grid' }),
      h('p', { class: 'lb-cap', 'data-lb': 'cap' }));
    drawGrid();
  }
  function drawGrid() {
    const g = gridEl(), nEl = bodyEl.querySelector('[data-lb="n"]'), cap = bodyEl.querySelector('[data-lb="cap"]');
    if (!g) return;
    if (st.pending) { if (nEl) nEl.textContent = ''; if (cap) cap.textContent = ''; swap(g, skeleton('card', 4)); return; }
    if (!grid.data) { swap(g, h('div', { class: 'lb-err', style: { gridColumn: '1 / -1' } }, errorState({ title: 'Could not search the photos', text: grid.error || 'Try again.', onRetry: refilter }))); return; }
    const items = grid.data.items || [];
    const filtered = !!(st.q || st.people !== 'all' || st.setting);
    if (nEl) nEl.textContent = filtered ? plural(items.length, 'photo') + ' match' : plural(items.length, 'photo') + ', newest first';
    if (cap) cap.textContent = capLine(items.length, PHOTO_CAP) || '';
    if (!items.length) { swap(g, h('p', { class: 'lb-n', style: { gridColumn: '1 / -1' } }, 'No photo matches. Try fewer words or another chip.')); return; }
    swap(g, ...items.map(photoTile));
  }
  function photoTile(x) {
    const badge = x.source === STUDIO ? 'Made in Studio' : +x.people > 0 ? plural(+x.people, 'person', 'people') : null;
    const b = h('button', { type: 'button', class: 'lb-tile', 'aria-label': x.descr || x.name || 'Photo' },
      h('div', { class: 'lb-pic' }, picture({ src: photoSrc(base, act, x), art: x.art, tall: true, alt: x.descr || '' }), badge ? h('span', { class: 'lb-badge' }, badge) : null),
      h('span', { class: 't' }, x.descr || x.name || 'Photo'),
      h('span', { class: 'm' }, x.status === 'new' ? 'Waiting for tags' : [x.setting, x.shot].filter(Boolean).join(', ') || 'No tags'));
    b.addEventListener('click', () => openPhoto(x));
    return b;
  }
  function openPhoto(x) {
    closeSheet();
    const facts = [
      ['People', x.status === 'new' ? '' : +x.people > 0 ? plural(+x.people, 'person', 'people') : 'No people'],
      ['Setting', x.setting], ['Shot', x.shot], ['Products', x.products], ['Colors', x.colors],
      ['Size', x.w && x.h ? x.w + ' x ' + x.h : ''],
      ['Where', x.source === STUDIO ? 'Made in Studio' : x.path],
      ['File', x.name], ['Added', dayLabel(x.modified)],
    ].filter(f => f[1]);
    const tags = [x.setting, x.shot, ...String(x.products || '').split(',')].map(t => String(t || '').trim()).filter(Boolean);
    const body = h('div', { class: 'lbs' },
      picture({ src: photoSrc(base, act, x), art: x.art, tall: true, alt: x.descr || '' }),
      x.status === 'new' ? h('p', { class: 'lbs-quiet' }, 'Waiting for tags. New photos are tagged a few at a time each hour.') : null,
      tags.length ? h('div', { class: 'lbs-tags' }, tags.map(t => h('span', null, t))) : null,
      h('dl', { class: 'lbs-facts' }, facts.map(([k, v]) => [h('dt', null, k), h('dd', null, String(v))])),
      h('section', null, h('h3', null, 'Used in'), h('p', { class: 'lbs-quiet' }, 'No link recorded yet.')));
    openSheet(x.file_id, x.descr || x.name || 'Photo', body);
  }

  /* ---------- Reference ads ---------- */
  function drawRefs() {
    if (!refs.data) {
      swap(bodyEl, errorState({ title: 'Could not read the reference ads', text: refs.error || 'Check the connection and try again.', onRetry: reread }));
      return;
    }
    const items = refs.data.items || [];
    if (!items.length) {
      swap(bodyEl, empty({ title: 'No reference ads saved yet', text: write ? 'Press Add and paste the link of an ad worth copying.' : 'The team saves ads worth copying here.', icon: 'image' }));
      return;
    }
    const cap = capLine(items.length, REF_CAP);
    swap(bodyEl,
      h('p', { class: 'lb-read' }, plural(items.length, 'saved ad') + ', newest first'),
      h('div', { class: 'lb-grid refs' }, items.map(refTile)),
      cap ? h('p', { class: 'lb-cap' }, cap) : null);
  }
  function refTile(it) {
    const f = refFace(it);
    const b = h('button', { type: 'button', class: 'lb-tile' + (it.id === st.newId ? ' new' : ''), 'aria-label': f.title },
      refPic(it),
      h('span', { class: 't' }, f.title),
      it.note ? h('span', { class: 'n' }, it.note) : null,
      h('span', { class: 'm' }, savedBy(it.by) + (it.at ? ', ' + dayLabel(it.at) : ''), f.site && f.site !== f.title ? h('span', null, f.site) : null));
    b.addEventListener('click', () => openRef(it));
    return b;
  }
  function openRef(it) {
    closeSheet();
    const f = refFace(it);
    const noteBox = h('section', null, h('h3', null, 'Note'));
    const drawNote = cur => {
      if (!write) { swap(noteBox, h('h3', null, 'Note'), h('p', { class: cur.note ? 'lbs-note' : 'lbs-quiet' }, cur.note || 'No note.')); return; }
      const ta = h('textarea', { class: 'lbs-ta', rows: '3', placeholder: 'What to copy from it', 'aria-label': 'Note' });
      ta.value = cur.note || '';
      const saveB = button('Save note', { kind: 'primary', size: 'sm', onClick: async () => {
        if (saveB.getAttribute('aria-disabled') === 'true') return;
        saveB.setAttribute('aria-disabled', 'true');
        try {
          /* the note save always applies its own list */
          const list = await F.note({ id: cur.id, note: ta.value });
          if (!live()) return;
          pull();
          const now = list.find(x => x.id === cur.id) || { ...cur, note: ta.value.trim() };
          toast(said('Note saved.'), { tone: 'good' });
          drawNote(now);
          drawTop();
          if (st.view === 'refs') drawRefs();
        } catch (e) { toast(why(e), { tone: 'bad' }); saveB.removeAttribute('aria-disabled'); }
      } });
      swap(noteBox, h('h3', null, 'Note'), ta, h('div', { class: 'lb-acts' }, saveB));
    };
    drawNote(it);
    const facts = [['Saved by', savedBy(it.by)], ['Saved', dayLabel(it.at)], ['Site', f.site]].filter(x => x[1]);
    const body = h('div', { class: 'lbs' },
      refPic(it, { big: true }),
      safeHref(it.url) ? h('div', { class: 'lb-acts' }, button('Open the ad', { href: safeHref(it.url), icon: 'external', kind: 'secondary', size: 'sm' })) : null,
      h('dl', { class: 'lbs-facts' }, facts.map(([k, v]) => [h('dt', null, k), h('dd', null, String(v))])),
      noteBox);
    openSheet(it.id, f.title, body);
    const a = body.querySelector('a.btn');
    if (a) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
  }

  /* ---------- the one sheet ---------- */
  function closeSheet() { if (SHEET) { try { SHEET.close(true); } catch {} SHEET = null; } }
  function openSheet(id, title, body) {
    setParam('item', id);
    let leaving = false;
    const sh = drawer({ title, body, width: 520, more: true, onClose: () => { if (!leaving && query().get('item') === id) setParam('item', null); if (SHEET === sh) SHEET = null; } });
    sh.leave = () => { leaving = true; sh.close(true); };
    SHEET = sh;
  }

  drawTop();
  drawBody();
  /* the people chip saved from last time: the grid reads with it */
  if (st.people !== 'all') refilter({ fresh: true });
  /* a link with ?item= opens that photo or reference */
  const want = query().get('item');
  if (want) {
    const p = st.view === 'photos' && photos.data && (photos.data.items || []).find(x => x.file_id === want);
    const r = st.view === 'refs' && refs.data && (refs.data.items || []).find(x => x.id === want);
    if (p) openPhoto(p); else if (r) openRef(r); else setParam('item', null);
  }
}
