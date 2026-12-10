/* Creative > Production in the new look: one card in a centred pop-up (the kit sheet; on a phone the kit's bottom
   sheet). The address keeps ?card=<id>. Rebuilt 2026-12-07 after Cole: "When I click into stuff ... it's a little
   clunky ... I'm trying to understand where to upload stuff ... and the hierarchy." One column, read top to bottom
   (PANEL_ORDER in board7-model.js), like an Asana task or a Linear issue:
     1 head      Brand · Static (the number is the pop-up title, Card 434), then the name (edit in place)
     2 facts     Status (opens Move to), Assigned to, Due, then Goes live and Type; the next step under them
                 (Review 2, Upload, Load into Meta on a Ready card, ⋯ for the client link, Asana and the rest)
     3 brief     what to make; Edit turns it into plain lines ("Offer: Buy one") and Save writes it (BRIEF_WRITE)
     4 files     ONE drop zone, always open: "Drop files or click to upload", and where it goes ("A new version of
                 434-1" or "A new ad, 434-5"); the ads as thumbs, the chosen one big (video plays), Approve / Ask for
                 changes beside it, its versions under it
     5 comments  people talking: threads, @name picks a teammate (the worker DMs them)
     6 activity  what happened (uploads, moves, approvals the system wrote), newest first, folded past six
   Every write is a write.js name through reads.js send(), so each one lands in the Change Log:
     prod.move { id, to }   prod.field { id, owner | due | launch_on | format | title }   prod.save { id, brief }
     prod.decide { id, file_id, ok, reset, body } / { id, all: true }   prod.comment { id, body }
     prod.send { id, what }   prod.share { id }   prod.commentedit { comment_id, body }   prod.commentdelete { comment_id, soft: true }
     prod.upload   the file, ?id&kind=version&ad&log=1 (over 20 MB in parts, up to 10 GB, Cancel upload drops it)
   A file dropped anywhere on the pop-up goes up too. Leaving the page while a file goes up asks first. openPanel's
   `at` scrolls to one comment (Mentions). */

import { h, ic, swap, button, select, skeleton, empty, sheet, toast, confirm, popover, avatar, menuButton, statusDot } from '../../kit.js';
import { relativeTime } from '../../fmt.js';
import { briefLines, lineOf, adState, fileOf, isLate } from './model.js';
import { cardFor, send, why, uploadVersion } from './reads.js';
import { openLoad } from './load.js';
import { aiSection, AIPICS_CSS } from './aipics7.js';
import { addStyles } from '../../kit.js';
import { mark, said, setParam, query, oldCardLink, approveAllWords, commentWords, plural } from './sheet.js';
import { panelFields, cardLinks, statusOf, moveChoices, mentionAt, mentionText, FORMATS, shortDay, threads,
  versionsOf, nextAdName, uploadProblem, dragHasFiles, progressWords, briefEdit, cleanBrief, briefHasBody, splitFeed, panelOrder, dropWords } from './board7-model.js';

/* The brief write. prod.save is the route the current app saves the brief through; the backend source-of-truth
   pass (claude/prod-replace-asana, prod-api.md) keeps that shape, so the panel writes the same body either way. */
export const BRIEF_WRITE = 'prod.save';

/** A picture for the board and the panel: the real thumb, the sample's own color block, or a quiet mark. */
export function thumb({ src, art, video = false, alt = '' } = {}) {
  const el = h('div', { class: 'b7-thumb', style: art && art.bg ? { background: art.bg } : null });
  if (src) {
    /* draggable false: a mouse drag on the picture must move the card, not start the browser's own image drag */
    const img = h('img', { src, alt, loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer', draggable: 'false' });
    img.addEventListener('dragstart', e => e.preventDefault());
    img.addEventListener('error', () => img.replaceWith(ic(video ? 'video' : 'image')), { once: true });
    el.append(img);
  } else if (art && art.kind === 'ad' && art.text) el.append(h('span', { class: 'pr-art' }, art.text));
  else el.append(ic(video ? 'video' : 'image'));
  if (video && (src || art)) el.append(h('span', { class: 'pr-play', 'aria-hidden': 'true' }, ic('play')));
  return el;
}
/** The owner's face (photo when the team has one) or an empty ring for nobody. */
export function face(name, photos = {}, size = 22) {
  if (!name) return h('span', { class: 'b7-nobody', title: 'Nobody has it', 'aria-label': 'Nobody has it' }, ic('users'));
  /* a photo when the team has one, else the first name in neutral ink (DESIGN 5g: never an initials avatar) */
  if (!photos[name]) return h('span', { class: 'b7-person', title: name }, String(name).trim().split(/\s+/)[0]);
  const a = avatar({ name, photo: photos[name] }, { size });
  a.title = name;
  return a;
}
/** A photo beside a name that is already written out, or nothing (no initials stand-in). */
export const photoOf = (name, photos = {}, size = 22) => (name && photos[name] ? avatar({ name, photo: photos[name] }, { size }) : null);

/** The Move to menu at an anchor. onPick(to). Arrow keys move, Enter picks, Esc closes. */
export function moveMenu(anchor, card, onPick, { extra = [] } = {}) {
  const menu = h('div', { class: 'b7-menu', role: 'menu', 'aria-label': 'Move to' }, h('div', { class: 'cap' }, 'Move to'));
  let pop = null;
  for (const m of moveChoices(card)) {
    const b = h('button', { type: 'button', role: 'menuitem', tabindex: '-1', 'aria-disabled': m.ok ? null : 'true' },
      h('i', { class: 'b7-dot ' + m.id, 'aria-hidden': 'true' }), h('span', null, m.label), m.here ? ic('check') : null);
    b.addEventListener('click', () => { if (!m.ok) return; pop.close(true); onPick(m.id); });
    menu.append(b);
  }
  if (card.board === 'scheduled' || card.board === 'live') menu.append(h('div', { class: 'cap' }, statusOf(card).label + ' follows Meta by itself.'));
  for (const x of extra) {
    const b = h('button', { type: 'button', role: 'menuitem', tabindex: '-1' }, h('span', null, x.label));
    b.addEventListener('click', () => { pop.close(true); x.onPick(); });
    menu.append(b);
  }
  menu.addEventListener('keydown', e => {
    const all = [...menu.querySelectorAll('[role=menuitem]')], i = all.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); all[(i + 1) % all.length].focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); all[(i - 1 + all.length) % all.length].focus(); }
    else if (e.key === 'Tab') pop.close(false);
  });
  pop = popover(anchor, menu, { placement: 'bottom-end', role: 'presentation', sheetOnPhone: true, onClose: () => anchor.setAttribute('aria-expanded', 'false') });
  anchor.setAttribute('aria-expanded', 'true');
  (menu.querySelector('[role=menuitem]:not([aria-disabled])') || menu.querySelector('[role=menuitem]')).focus();
  return pop;
}

const VERB = { approval: 'approved', change_request: 'asked for changes', reopen: 'reopened it', system: '', reply: 'replied' };
const ICON = { status: 'board', owner: 'users', due: 'calendar', launch: 'clock', brand: 'store', format: 'image' };

/** openPanel(ctx, card, { act, today, team, photos, canWrite, brandName, onChange, onMove }) -> the sheet api.
    onMove(id, to) runs the board's optimistic move (so the board and the panel move together). */
export function openPanel(ctx, card, { act, today, team = [], photos = {}, canWrite = false, brandName = '', onChange, onMove, at = null } = {}) {
  const box = h('div', { class: 'b7p' }, skeleton('title'), skeleton('row', 5));
  /* editing: the comment being edited; upload: the picker is open; upAd: the ad it goes to; sending: a file in flight */
  const st = { cur: null, open: true, ad: 0, asking: null, askText: {}, note: '', loadAt: 0, at, editing: null, editText: '', upload: false, upAd: '', sending: null };
  setParam('card', card.id);
  /* AI pictures (aipics7.js): built once, re-appended under the brief on each repaint so its state survives */
  addStyles('aipics7', AIPICS_CSS);
  const ai = aiSection({ id: card.id, act: act || card.act_id, canWrite, onChange });
  const sh = sheet({ title: 'Card ' + (card.num || ''), body: box, width: 820,
    onClose: () => { st.open = false; if (!st.leaving && query().get('card') === card.id) setParam('card', null); } });
  if (sh.el) sh.el.classList.add('b7p-sheet');
  sh.leave = () => { st.leaving = true; sh.close(true); };
  const id = card.id;

  /* a repaint keeps where each part was scrolled (the body on a phone, the card and the activity columns on a desktop) */
  const paint = () => {
    if (!st.open || !st.cur) return;
    const q = k => box.querySelector(k);
    const y = sh.body.scrollTop, m = q('.b7p-main') ? q('.b7p-main').scrollTop : 0, f = q('.b7p-feed'), fy = f ? f.scrollTop : null;
    swap(box, ...body(st.cur));
    sh.body.scrollTop = y;
    if (q('.b7p-main')) q('.b7p-main').scrollTop = m;
    const f2 = q('.b7p-feed'); if (f2) f2.scrollTop = fy == null || st.feedEnd ? f2.scrollHeight : fy;
    st.feedEnd = false;
    /* a mention opened the card: its comment, scrolled to and marked once */
    if (st.at) {
      const el = box.querySelector('.b7p-c[data-c="' + String(st.at).replace(/[^\w-]/g, '') + '"]');
      st.at = null;
      if (el) { el.classList.add('hl'); el.scrollIntoView({ block: 'center' }); }
    }
  };
  const reread = async () => {
    try { st.cur = await cardFor(id); paint(); }
    catch (e) { swap(box, empty({ title: 'This card could not load', text: why(e), icon: 'alert' })); }
  };
  reread();

  /* a file dropped anywhere on the pop-up: the next version of the ad on screen (or a new ad when there is none) */
  const dropOn = sh.el || box;
  const target = () => st.upAd || ((st.cur && (st.cur.ads || [])[st.ad]) || {}).ad || nextAdName(st.cur, (st.cur && st.cur.card && st.cur.card.num) || card.num);
  if (canWrite) {
    dropOn.addEventListener('dragover', e => { if (!dragHasFiles(e) || !st.cur) return; e.preventDefault(); if (!box.classList.contains('b7p-dropping')) { box.classList.add('b7p-dropping'); const t = box.querySelector('.b7p-dropnote b'); if (t) t.textContent = dropWords(st.cur, target(), (st.cur.card || {}).num || card.num).replace(/^Goes up as /, ''); } });
    dropOn.addEventListener('dragleave', e => { if (!dropOn.contains(e.relatedTarget)) box.classList.remove('b7p-dropping'); });
    dropOn.addEventListener('drop', e => {
      if (!dragHasFiles(e)) return;
      e.preventDefault(); box.classList.remove('b7p-dropping');
      const fs = [...((e.dataTransfer && e.dataTransfer.files) || [])];
      if (fs.length) uploadAll(fs, target());
    });
  }
  /* several files: the first goes where the menu says, each next one becomes a new ad (named after the newest read) */
  async function uploadAll(files, firstAd) {
    if (st.sending) { toast('One upload at a time. Wait for this one to finish.'); return; }
    const bad = files.map(uploadProblem).find(Boolean);
    if (bad) { toast(bad, { tone: 'bad' }); return; }
    st.queue = files.slice(1);
    let ok = await upload(files[0], firstAd);
    while (ok && st.queue && st.queue.length && st.open) {
      const f = st.queue.shift();
      ok = await upload(f, nextAdName(st.cur, (st.cur && st.cur.card && st.cur.card.num) || card.num));
    }
    st.queue = [];
  }
  async function upload(file, ad) {
    const bad = uploadProblem(file);
    if (bad) { toast(bad, { tone: 'bad' }); return false; }
    if (st.sending) { toast('One file at a time. Wait for this one to finish.'); return false; }
    const ctrl = new AbortController();
    st.sending = { ad, name: file.name || 'file', sent: 0, total: file.size || 0, ctrl }; paint();
    const leaving = e => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', leaving);
    const onProgress = p => { if (st.sending && st.sending.ctrl === ctrl) { st.sending.sent = p.sent; st.sending.total = p.total; showProgress(); } };
    try {
      const r = await uploadVersion(id, file, ad, { onProgress, signal: ctrl.signal });
      const f = (r && r.file) || {};
      st.sending = null; st.upload = false; st.upAd = '';
      await reread();
      const i = ((st.cur && st.cur.ads) || []).findIndex(a => a.ad === f.ad);
      if (i >= 0) { st.ad = i; paint(); }
      if (onChange) { try { await onChange(); } catch {} }
      toast(said('Version ' + (f.version || '') + (f.ad ? ' of ' + f.ad : '') + ' is up.' + (r && r.moved === 'review' ? ' The card moved to Review.' : '')), { tone: 'good' });
      return true;
    } catch (e) {
      st.sending = null; paint();
      if (e && e.cancelled) toast('Upload cancelled. Nothing was kept.');
      else toast(why(e), { tone: 'bad' });
      return false;
    } finally { window.removeEventListener('beforeunload', leaving); }
  }
  /* the bar, percent and MB move in place (no repaint per part); at 100% the worker makes the file whole */
  function showProgress() {
    const el = box.querySelector('.b7p-prog'), s = st.sending;
    if (!el || !s) return;
    const g = progressWords(s.sent, s.total), whole = s.total > 0 && s.sent >= s.total;
    const bar = el.querySelector('.b7p-bar');
    bar.setAttribute('aria-valuenow', String(g.pct)); bar.firstChild.style.width = g.pct + '%';
    el.querySelector('[data-pct]').textContent = whole ? 'Finishing' : g.text;
    el.querySelector('[data-bytes]').textContent = g.bytes;
    const x = el.querySelector('.b7p-upx'); if (x) x.style.display = whole ? 'none' : '';
  }

  /* one request per press: the button is really disabled while it runs (a double click never sends twice) */
  async function run(btn, name, bodyIn, ok) {
    if (btn && (btn.disabled || btn.dataset.busy)) return null;
    if (btn) { btn.disabled = true; btn.dataset.busy = '1'; btn.setAttribute('aria-disabled', 'true'); }
    try {
      const r = await send(name, bodyIn);
      await reread();
      if (onChange) { try { await onChange(); } catch {} }
      toast(said(typeof ok === 'function' ? ok(r) : ok), { tone: 'good' });
      return r;
    } catch (e) {
      toast(why(e), { tone: 'bad' });
      paint();
      return null;
    } finally {
      if (btn) { btn.disabled = false; delete btn.dataset.busy; btn.removeAttribute('aria-disabled'); }
    }
  }

  /* ---------- the action strip: what to do next (2026-12-07: the status moved into the facts row) ---------- */
  function bar(s, c) {
    const ads = s.ads || [];
    const waiting = ads.filter(a => a.status === 'review' || !a.status);
    const check = button(waiting.length ? 'Review ' + waiting.length : 'See the files', { kind: waiting.length && canWrite ? 'primary' : 'secondary', size: 'sm', icon: 'check',
      title: waiting.length ? plural(waiting.length, 'ad') + ' wait for a yes' : 'See the files', onClick: () => {
        const i = ads.findIndex(a => a.status === 'review' || !a.status);
        st.ad = i >= 0 ? i : 0; paint();
        const el = box.querySelector('#b7p-ads'); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
      } });
    /* Upload goes to the one drop zone (it is always open in Files); the button only takes you there */
    const update = canWrite ? button('Upload', { size: 'sm', icon: 'arrow-up', title: 'Upload a file: a new version of an ad, or a new ad', onClick: () => {
      const el = box.querySelector('#b7p-ads'); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
      const z = box.querySelector('.b7p-drop input'); if (z) setTimeout(() => z.focus({ preventScroll: true }), 250);
    } }) : null;
    const loadB = canWrite && c.board === 'ready' ? button('Load into Meta', { kind: 'primary', size: 'sm', icon: 'meta', onClick: () => {
      if (Date.now() - st.loadAt < 1500) return;
      st.loadAt = Date.now();
      openLoad({ sheet: sh, act, card: { ...card, ...c }, onDone: async () => { await reread(); if (onChange) await onChange(); } });
    } }) : null;
    const items = [];
    if (canWrite) {
      if (c.board === 'review' && waiting.length > 1) items.push({ label: 'Approve all ' + waiting.length, icon: 'check', onPick: async () => {
        if (!(await confirm({ title: 'Approve all ' + waiting.length + ' ads?', text: (c.needs_client ? 'It is waiting on the client. Approving here answers for them. ' : '') + 'Once every ad on the card is approved, it moves to Ready.', yes: 'Approve all' }))) return;
        run(null, 'prod.decide', { id, all: true }, approveAllWords);
      } });
      const what = ads.length ? 'ad' : 'idea';
      items.push(c.needs_client
        ? { label: 'Take back from the client', icon: 'undo', onPick: async () => { if (await confirm({ title: 'Take it back from the client?', text: 'It leaves their Needs you list.', yes: 'Take it back' })) run(null, 'prod.send', { id, what: '' }, 'Taken back from the client.'); } }
        : { label: what === 'ad' ? 'Send to the client' : 'Send the idea to the client', icon: 'send', onPick: async () => {
          if (await confirm({ title: what === 'idea' ? 'Send the idea to the client?' : 'Send the ads to the client?', text: what === 'idea' ? 'It goes on their Needs you list for a yes or changes.' : 'The newest version of each ad goes on their Needs you list.', yes: 'Send it' })) run(null, 'prod.send', { id, what }, 'Sent. It is waiting on the client.');
        } });
      items.push({ label: 'Copy client link', icon: 'link', onPick: async () => {
        const r = await run(null, 'prod.share', { id }, 'Client link made.');
        if (!r || !r.url) return;
        try { await navigator.clipboard.writeText(r.url); toast('Client link copied. It opens with no login.'); } catch { toast('The link: ' + r.url, { ms: 9000 }); }
      } });
    }
    for (const l of cardLinks(s, c)) items.push({ label: 'Open ' + l.label.toLowerCase(), icon: 'external', onPick: () => window.open(l.url, '_blank', 'noopener') });
    items.push({ label: 'Open in the current app', icon: 'external', onPick: () => window.open(oldCardLink(act, id), '_blank', 'noopener') });
    return h('div', { class: 'b7p-acts', role: 'toolbar', 'aria-label': 'Card actions' }, check, update, h('span', { class: 'sp', style: { flex: '1' } }), loadB,
      menuButton('More actions', items, { iconOnly: true, size: 'sm' }));
  }
  /* the status as a pill that opens Move to (a card Meta moves shows its status, no menu) */
  function statusPill(c) {
    const stt = statusOf(c);
    const movable = canWrite && moveChoices(c).some(m => m.ok);
    const mv = h('button', { type: 'button', class: 'b7p-move', 'aria-haspopup': movable ? 'menu' : null, 'aria-expanded': movable ? 'false' : null, 'aria-disabled': movable ? null : 'true', 'aria-label': 'Status ' + stt.label + (movable ? ', move to' : '') },
      h('i', { class: 'b7-dot ' + c.board, 'aria-hidden': 'true' }), h('span', null, stt.label), movable ? ic('chevron') : null);
    if (movable) mv.addEventListener('click', () => moveMenu(mv, c, async to => {
      if (onMove) { const r = await onMove(id, to); if (r && r.ok) await reread(); else paint(); }
      else run(null, 'prod.move', { id, to }, 'Moved to ' + to + '.');
    }));
    return mv;
  }

  /* ---------- 1. who and what: brand, number, type, then the name (edit in place) ---------- */
  function head(s, c) {
    const ta = h('textarea', { class: 'b7p-title', rows: '1', 'aria-label': 'Card name', readonly: canWrite ? null : 'readonly', maxlength: '300' });
    ta.value = c.title || '';
    const fit = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
    ta.addEventListener('input', fit);
    requestAnimationFrame(fit);
    const save = () => {
      const v = ta.value.replace(/\s+/g, ' ').trim();
      if (!v) { ta.value = c.title || ''; toast('A card needs a name.'); return; }
      if (v === (c.title || '')) return;
      run(null, 'prod.field', { id, title: v }, 'Renamed.');
    };
    if (canWrite) {
      ta.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ta.blur(); } else if (e.key === 'Escape') { ta.value = c.title || ''; e.stopPropagation(); ta.blur(); } });
      ta.addEventListener('blur', save);
    }
    const fmt = (s.brief && s.brief.format) || c.format || '';
    const dot = () => h('span', { class: 'sep', 'aria-hidden': 'true' }, '·');
    return h('div', { class: 'b7p-head' },
      h('div', { class: 'b7p-crumb' }, h('b', null, brandName || c.brand || 'Brand'), fmt ? [dot(), h('span', null, fmt)] : null, mark(c, today)),
      ta);
  }

  /* ---------- 2. where it stands: status, owner, due in one row; goes live and type beside them ---------- */
  function fields(s, c) {
    const rows = panelFields(s, c, { brandName });
    const names = [...new Set([...team, ...rows.filter(r => r.key === 'owner').map(r => r.value)].filter(Boolean))];
    const out = h('div', { class: 'b7p-facts', role: 'group', 'aria-label': 'Status, owner and dates' });
    for (const r of rows) {
      if (r.key === 'brand') continue;      // the brand is in the line above the name
      let val;
      if (r.key === 'status') val = statusPill(c);
      else if (!canWrite || !r.edit) val = h('span', { class: 'ro' }, r.key === 'due' || r.key === 'launch' ? (shortDay(r.value) || 'No date') : r.value || 'Not set');
      else if (r.edit === 'owner') {
        val = select({ label: 'Owner', value: r.value, options: [{ value: '', label: 'Nobody yet' }, ...names.map(n => ({ value: n, label: n }))], size: 'sm',
          onChange: v => run(null, 'prod.field', { id, owner: v }, v ? v + ' has it now.' : 'Nobody has it now.') });
      } else if (r.edit === 'format') {
        val = select({ label: 'Type', value: FORMATS.includes(r.value) ? r.value : '', placeholder: 'Pick a type', options: FORMATS.map(f => ({ value: f, label: f })), size: 'sm',
          onChange: v => run(null, 'prod.field', { id, format: v }, 'Type set to ' + v + '.') });
      } else {
        const key = r.edit;
        const inp = h('input', { type: 'date', class: 'b7p-date', value: r.value || '', 'aria-label': r.label });
        inp.addEventListener('change', () => { if (inp.value !== (r.value || '')) run(null, 'prod.field', { id, [key]: inp.value }, inp.value ? r.label + ' ' + shortDay(inp.value) + '.' : r.label + ' cleared.'); });
        val = [inp, r.key === 'due' && isLate(c) ? statusDot('bad', 'Late') : null];
      }
      out.append(h('div', { class: 'b7p-fact' + (r.key === 'status' || r.key === 'owner' || r.key === 'due' ? ' main' : '') }, h('span', { class: 'k' }, r.label === 'Owner' ? 'Assigned to' : r.label), h('span', { class: 'v' }, val)));
    }
    return out;
  }

  /* ---------- 4. files: one drop zone, the ads, a big preview, versions, approve or ask for changes ---------- */
  function adsBlock(s) {
    const ads = s.ads || [];
    const sec = h('section', { id: 'b7p-ads', class: 'b7p-sec', 'aria-label': 'Files' }, h('h3', null, 'Files', ads.length ? h('span', { class: 'n' }, plural(ads.length, 'ad')) : null));
    if (canWrite) sec.append(picker(s));
    if (!ads.length) { if (!canWrite) sec.append(h('p', { class: 'b7p-quiet' }, 'No files yet.')); return sec; }
    st.ad = Math.min(st.ad, ads.length - 1);
    if (ads.length > 1) sec.append(h('div', { class: 'b7p-files', role: 'group', 'aria-label': 'Ads on this card' }, ads.map((a, i) => {
      const f = fileOf(s, a) || {}, t = adState(a);
      const b = h('button', { type: 'button', class: 'b7p-file', 'aria-pressed': String(i === st.ad), 'aria-label': 'Ad ' + a.ad + ', ' + t[1] },
        thumb({ src: f.thumb || (f.video ? null : f.url), art: f.art, video: !!f.video, alt: 'Ad ' + a.ad }),
        h('span', { class: 'cap' }, h('b', null, a.ad || String(i + 1)), statusDot(t[0], t[1])));
      b.addEventListener('click', () => { st.ad = i; st.asking = null; paint(); });
      return b;
    })));
    const ad = ads[st.ad], f = fileOf(s, ad) || {}, t = adState(ad);
    const lines = briefLines(s.brief && s.brief.html);
    const word = (label, re) => { const x = lineOf(lines, re); return x ? h('div', { class: 'kv' }, h('span', { class: 'k' }, label), h('span', null, x)) : null; };
    const full = f.view || f.url;
    const big = h('div', { class: 'b7p-preview' + (f.video ? ' video' : '') },
      f.video && f.url ? h('video', { src: f.url, poster: f.thumb || null, controls: '', preload: 'metadata', playsinline: '', 'aria-label': 'Ad ' + ad.ad }) : thumb({ src: f.url || f.thumb, art: f.art, video: !!f.video, alt: 'Ad ' + (ad.ad || '') }),
      full ? h('a', { class: 'b7p-full', href: full, target: '_blank', rel: 'noopener', 'aria-label': 'Open ad ' + (ad.ad || '') + ' full size' }, ic('external')) : null);
    sec.append(h('div', { class: 'b7p-ad' }, big,
      h('div', { class: 'b7p-adside' },
        h('div', { class: 'row' }, h('b', { class: 'ad' }, 'Ad ' + (ad.ad || '')), statusDot(t[0], t[1])),
        h('p', { class: 'b7p-quiet' }, 'Version ' + (ad.version || 1) + (ad.versions > 1 ? ' of ' + ad.versions : '') + (f.created_at ? ', ' + relativeTime(f.created_at) : '') + (f.name ? ' · ' + f.name : '')),
        word('Headline', /headline/i), word('Text', /^(text|primary|copy)/i),
        canWrite ? adActs(s, ad) : null, versions(s, ad))));
    return sec;
  }
  /* the ad's versions, newest first: v2 (on screen), who uploaded it and when; a link opens the file */
  function versions(s, ad) {
    const vs = versionsOf(s, ad);
    if (!vs.length) return null;
    return h('div', { class: 'b7p-vers' }, h('div', { class: 'cap' }, 'Versions'), h('ol', null, vs.map(f => h('li', { class: f.current ? 'cur' : '' },
      h('b', null, 'v' + (f.version || 1)),
      h('span', null, f.by || 'Someone'),
      f.created_at ? h('time', { datetime: f.created_at }, relativeTime(f.created_at)) : null,
      f.current ? h('span', { class: 'now' }, 'On screen') : null,
      (f.view || f.url) ? h('a', { href: f.view || f.url, target: '_blank', rel: 'noopener', 'aria-label': 'Open v' + (f.version || 1) }, ic('external')) : null))));
  }
  /* the one place to upload: "Drop files or click to upload", where it goes underneath (the whole pop-up takes a
     drop too). Several files at once: the first goes where the menu says, the rest each become a new ad. */
  function picker(s) {
    if (st.sending) {
      const s0 = st.sending, g = progressWords(s0.sent, s0.total), whole = s0.total > 0 && s0.sent >= s0.total;
      const x = button('Cancel upload', { kind: 'ghost', size: 'sm', cls: 'b7p-upx', onClick: () => { if (st.sending === s0) { st.queue = []; s0.ctrl.abort(); } } });
      if (whole) x.style.display = 'none';
      return h('div', { class: 'b7p-up b7p-prog' },
        h('div', { class: 'row' }, h('span', { class: 'b7p-spin', 'aria-hidden': 'true' }), h('span', { class: 'lbl' }, 'Uploading ' + s0.name + ' as ' + s0.ad + (st.queue && st.queue.length ? ', ' + plural(st.queue.length, 'more file') + ' after it' : '')), h('span', { style: { flex: '1' } }), x),
        h('div', { class: 'b7p-bar', role: 'progressbar', 'aria-label': 'Upload progress', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(g.pct) }, h('i', { style: { width: g.pct + '%' } })),
        h('div', { class: 'row b7p-quiet' }, h('b', { 'data-pct': '' }, whole ? 'Finishing' : g.text), h('span', { 'data-bytes': '' }, g.bytes)));
    }
    const fresh = nextAdName(s, (s.card && s.card.num) || card.num);
    const opts = [...(s.ads || []).map(a => ({ value: a.ad, label: 'A new version of ' + a.ad + ' (now v' + (a.version || 1) + ')' })), { value: fresh, label: 'A new ad, ' + fresh }];
    if (!opts.some(o => o.value === st.upAd)) st.upAd = (((s.ads || [])[st.ad] || {}).ad) || opts[0].value;
    const input = h('input', { type: 'file', accept: 'image/*,video/*', multiple: '', class: 'b7p-file-in', 'aria-label': 'Drop files or click to upload' });
    input.addEventListener('change', () => { const fs = [...(input.files || [])]; if (fs.length) uploadAll(fs, st.upAd); });
    const zone = h('label', { class: 'b7p-drop' }, input, h('span', { class: 'b7p-dropic', 'aria-hidden': 'true' }, ic('arrow-up')), h('b', null, 'Drop files or click to upload'), h('span', null, 'Images or videos, up to 10 GB each. The card moves to Review.'));
    zone.addEventListener('dragover', e => { if (dragHasFiles(e)) zone.classList.add('over'); });
    zone.addEventListener('dragleave', () => zone.classList.remove('over'));
    zone.addEventListener('drop', () => zone.classList.remove('over'));
    return h('div', { class: 'b7p-up' }, zone,
      h('div', { class: 'row' }, h('span', { class: 'lbl' }, 'Goes up as'), select({ label: 'Goes up as', value: st.upAd, options: opts, size: 'sm', onChange: v => { st.upAd = v; } })));
  }
  function adActs(s, ad) {
    if (!ad.file_id) return null;
    if (st.asking === ad.file_id) {
      const ta = h('textarea', { class: 'ps-ta', rows: '3', placeholder: 'Say what needs to change', 'aria-label': 'What should change' });
      ta.value = st.askText[ad.file_id] || '';
      ta.addEventListener('input', () => { st.askText[ad.file_id] = ta.value; });
      setTimeout(() => ta.focus(), 30);
      const sendB = button('Send it back', { kind: 'primary', size: 'sm', onClick: async () => {
        const text = ta.value.trim();
        if (!text) { ta.focus(); toast('Say what needs to change.'); return; }
        const r = await run(sendB, 'prod.decide', { id, file_id: ad.file_id, ok: false, reset: false, body: text }, 'Sent back to be fixed. The card moved to Making.');
        if (r) { st.asking = null; delete st.askText[ad.file_id]; paint(); }
      } });
      return h('div', { class: 'b7p-ask' }, ta, h('div', { class: 'row' }, sendB, button('Cancel', { kind: 'ghost', size: 'sm', onClick: () => { st.asking = null; paint(); } })));
    }
    if (ad.status === 'review' || !ad.status) {
      const ok = button('Approve', { kind: 'primary', size: 'sm', icon: 'check', onClick: async () => {
        if (s.card.needs_client && !(await confirm({ title: 'Approve for the client?', text: 'It is waiting on the client. Approving here answers for them.', yes: 'Approve' }))) return;
        run(ok, 'prod.decide', { id, file_id: ad.file_id, ok: true, reset: false, body: '' }, r => (r && r.all_approved ? 'Every ad is approved. The card moved to Ready.' : 'Approved.'));
      } });
      return h('div', { class: 'row b7p-decide' }, ok, button('Ask for changes', { size: 'sm', onClick: () => { st.asking = ad.file_id; paint(); } }));
    }
    const again = button('Open for review again', { size: 'sm', onClick: () => run(again, 'prod.decide', { id, file_id: ad.file_id, ok: false, reset: true, body: '' }, 'Open for review again.') });
    return h('div', { class: 'row b7p-decide' }, again);
  }

  /* ---------- 3. the brief: what to make. Edit in place (the app holds it now, not Asana) ---------- */
  /* The brief is drawn and edited WHOLE (its own html, cleaned by cleanBrief): links, pictures and length kept, never
     cut to a few lines. A long one folds behind "Show the whole brief". */
  function briefBlock(s) {
    const html = cleanBrief(s.brief && s.brief.html);
    const has = briefHasBody(html);
    const editB = canWrite && !st.briefEdit ? button(has ? 'Edit' : 'Write the brief', { kind: 'ghost', size: 'sm', icon: 'edit', onClick: () => { st.briefEdit = true; st.briefHtml = html; paint(); } }) : null;
    const sec = h('section', { class: 'b7p-sec', 'aria-label': 'Brief' }, h('h3', null, 'Brief', h('span', { class: 'sp', style: { flex: '1' } }), editB));
    if (st.briefEdit) { sec.append(briefEditor(s)); return sec; }
    if (!has) { sec.append(h('p', { class: 'b7p-quiet' }, canWrite ? 'No brief yet. Write what to make: the idea, the offer, what must show.' : 'No brief written yet.')); return sec; }
    const body = h('div', { class: 'b7p-briefhtml' + (st.briefOpen ? ' open' : '') });
    body.innerHTML = html;
    sec.append(body);
    requestAnimationFrame(() => {
      if (st.briefOpen || body.scrollHeight <= body.clientHeight + 4) { body.classList.add('open'); return; }
      const more = button('Show the whole brief', { kind: 'ghost', size: 'sm', onClick: () => { st.briefOpen = true; body.classList.add('open'); more.remove(); } });
      body.after(more);
    });
    return sec;
  }
  function briefEditor(s) {
    const ed = h('div', { class: 'b7p-edit b7p-briefed', contenteditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'The brief', 'data-ph': 'The idea, the offer, what must show, the headline and text. Paste links and pictures right in.' });
    ed.innerHTML = st.briefHtml || '';
    ed.addEventListener('input', () => { st.briefHtml = ed.innerHTML; });
    const stop = () => { st.briefEdit = false; st.briefHtml = ''; paint(); };
    const save = button('Save brief', { kind: 'primary', size: 'sm', onClick: async () => {
      const w = briefEdit(id, ed.innerHTML, s.brief || {});
      if (!w.ok) { toast(w.error, { tone: 'bad' }); ed.focus(); return; }
      const r = await run(save, BRIEF_WRITE, w.body, 'Brief saved.');
      if (r) { st.briefEdit = false; st.briefHtml = ''; paint(); }
    } });
    ed.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stop(); }
      else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save.click(); }
    });
    setTimeout(() => { ed.focus(); try { const r = document.createRange(); r.selectNodeContents(ed); r.collapse(false); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); } catch {} }, 30);
    return h('div', { class: 'b7p-editbox' }, ed,
      h('div', { class: 'row' }, save, button('Cancel', { kind: 'ghost', size: 'sm', onClick: stop }), h('span', { class: 'b7p-quiet hint' }, 'The whole brief, links and pictures kept. Ctrl+Enter saves.')));
  }

  /* ---------- activity and comments ---------- */
  function withMentions(text) {
    const out = [];
    let last = 0;
    for (const m of String(text).matchAll(/@[A-Za-z][A-Za-z'-]{1,20}/g)) {
      if (m.index > last) out.push(text.slice(last, m.index));
      out.push(h('span', { class: 'at' }, m[0]));
      last = m.index + m[0].length;
    }
    out.push(text.slice(last));
    return out;
  }
  function comment(x, reply = false) {
    const own = canWrite && !x.deleted && (x.can_edit || x.can_delete);
    const items = own ? [
      x.can_edit ? { label: 'Edit', icon: 'edit', onPick: () => { st.editing = x.id; st.editText = x.body || ''; paint(); } } : null,
      x.can_delete ? { label: 'Delete', icon: 'close', danger: true, onPick: async () => {
        const kids = (x.replies || []).length;
        if (!(await confirm({ title: 'Delete this comment?', text: kids ? 'Its replies stay, under a "Comment deleted." line.' : 'It cannot be brought back.', yes: 'Delete', tone: 'bad' }))) return;
        run(null, 'prod.commentdelete', { comment_id: x.id, soft: true }, 'Comment deleted.');
      } } : null].filter(Boolean) : [];
    const editing = st.editing === x.id;
    return h('div', { class: 'b7p-c' + (x.kind === 'system' ? ' sys' : '') + (reply ? ' reply' : '') + (x.deleted ? ' gone' : ''), dataset: { c: x.id } },
      photoOf(x.who, photos, reply ? 22 : 28),
      h('div', null,
        h('div', { class: 'h' }, h('b', null, x.who || 'Someone'), VERB[x.kind] && !reply ? h('span', { class: 'b7p-quiet' }, VERB[x.kind]) : null,
          x.created_at ? h('time', { datetime: x.created_at }, relativeTime(x.created_at)) : null,
          x.edited_at && !x.deleted ? h('span', { class: 'edited', title: 'Edited ' + relativeTime(x.edited_at) }, 'edited') : null,
          x.kind === 'change_request' ? statusDot(x.fixed ? 'good' : 'warn', x.fixed ? 'Fixed' : 'Open') : null,
          items.length && !editing ? h('span', { class: 'b7p-cmenu' }, menuButton('Comment actions', items, { iconOnly: true, size: 'sm' })) : null),
        editing ? editor(x) : x.body ? h('p', null, x.deleted ? x.body : withMentions(x.body)) : null,
        x.replies && x.replies.length ? h('div', { class: 'b7p-replies', role: 'group', 'aria-label': x.replies.length + ' replies' }, x.replies.map(r => comment(r, true))) : null));
  }
  /* edit in place: Save writes prod.commentedit; Esc or Cancel leaves it as it was */
  function editor(x) {
    const ta = h('textarea', { class: 'b7p-edit', rows: '3', 'aria-label': 'Edit your comment' });
    ta.value = st.editText;
    ta.addEventListener('input', () => { st.editText = ta.value; });
    const stop = () => { st.editing = null; st.editText = ''; paint(); };
    const save = button('Save', { kind: 'primary', size: 'sm', onClick: async () => {
      const text = ta.value.trim();
      if (!text) { ta.focus(); toast('Write the comment, or delete it.'); return; }
      if (text === (x.body || '').trim()) { stop(); return; }
      st.editing = null;
      const r = await run(save, 'prod.commentedit', { comment_id: x.id, body: text }, 'Comment changed.');
      if (!r) { st.editing = x.id; st.editText = text; paint(); }
    } });
    ta.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stop(); }
      else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save.click(); }
    });
    setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 30);
    return h('div', { class: 'b7p-editbox' }, ta, h('div', { class: 'row' }, save, button('Cancel', { kind: 'ghost', size: 'sm', onClick: stop })));
  }
  /* ---------- 5. comments: people talking (threads, @mentions) ---------- */
  function commentsBlock(s) {
    const { talk } = splitFeed(s.comments || []);
    const all = threads(talk);
    const feed = h('div', { class: 'b7p-feed' }, all.length ? all.slice(-30).map(x => comment(x)) : h('p', { class: 'b7p-quiet' }, canWrite ? 'No comments yet.' : 'No comments yet.'));
    return h('section', { class: 'b7p-sec b7p-act', 'aria-label': 'Comments' }, h('h3', null, 'Comments', talk.length ? h('span', { class: 'n' }, String(talk.length)) : null), feed, canWrite ? composer() : null);
  }
  /* ---------- 6. activity: what happened (uploads, moves, approvals), newest first, folded past six ---------- */
  function activity(s) {
    const { log } = splitFeed(s.comments || []);
    if (!log.length) return null;
    const shown = st.allLog ? log : log.slice(0, 6);
    const more = log.length > 6 && !st.allLog ? button('Show all ' + log.length, { kind: 'ghost', size: 'sm', onClick: () => { st.allLog = true; paint(); } }) : null;
    return h('section', { class: 'b7p-sec b7p-log', 'aria-label': 'Activity' }, h('h3', null, 'Activity', h('span', { class: 'n' }, String(log.length))),
      h('ol', null, shown.map(x => h('li', null, h('i', { 'aria-hidden': 'true' }), h('span', { class: 't' }, x.body || ''), h('span', { class: 'w' }, [x.who, x.created_at ? relativeTime(x.created_at) : ''].filter(Boolean).join(', '))))), more);
  }
  function composer() {
    const ta = h('textarea', { placeholder: 'Write a comment. Type @ to mention someone.', 'aria-label': 'Write a comment' });
    ta.value = st.note || '';
    const pick = h('div', { class: 'b7p-mention', role: 'listbox', 'aria-label': 'Mention someone', hidden: true });
    let opts = [], act0 = 0, at = null;
    const people = [...new Set(team.filter(Boolean))];
    const hide = () => { pick.hidden = true; opts = []; at = null; };
    const choose = name => {
      if (!at) return;
      const caret = ta.selectionStart, ins = mentionText(name) + ' ';
      ta.value = ta.value.slice(0, at.start) + ins + ta.value.slice(caret);
      const p = at.start + ins.length;
      ta.setSelectionRange(p, p); st.note = ta.value; hide(); ta.focus();
    };
    const drawPick = () => {
      swap(pick, ...opts.map((n, i) => {
        const b = h('button', { type: 'button', role: 'option', class: i === act0 ? 'act' : '', 'aria-selected': String(i === act0) }, photoOf(n, photos, 20), n);
        b.addEventListener('pointerdown', e => { e.preventDefault(); choose(n); });
        return b;
      }));
      pick.hidden = !opts.length;
    };
    ta.addEventListener('input', () => {
      st.note = ta.value;
      at = mentionAt(ta.value, ta.selectionStart);
      opts = at ? people.filter(n => n.toLowerCase().split(/\s+/).some(w => w.startsWith(at.q))).sort((x, y) => (y.toLowerCase().startsWith(at.q) - x.toLowerCase().startsWith(at.q))).slice(0, 6) : [];
      act0 = 0; drawPick();
    });
    ta.addEventListener('keydown', e => {
      if (!pick.hidden && opts.length) {
        if (e.key === 'ArrowDown') { e.preventDefault(); act0 = (act0 + 1) % opts.length; drawPick(); return; }
        if (e.key === 'ArrowUp') { e.preventDefault(); act0 = (act0 - 1 + opts.length) % opts.length; drawPick(); return; }
        if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); choose(opts[act0]); return; }
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); hide(); return; }
      }
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); post.click(); }
    });
    ta.addEventListener('blur', () => setTimeout(hide, 120));
    const post = button('Comment', { kind: 'primary', size: 'sm', onClick: async () => {
      if (post.disabled || st.posting) return;   // one comment per press, even on a double click
      const text = ta.value.trim();
      if (!text) { ta.focus(); toast('Write the comment first.'); return; }
      st.note = ''; st.feedEnd = true;
      st.posting = true;
      const r = await run(post, 'prod.comment', { id, body: text }, x => commentWords(x, text).replace('Note added', 'Comment added'));
      st.posting = false;
      if (!r) { st.note = text; paint(); }
    } });
    return h('div', { class: 'b7p-compose' }, pick, ta, h('div', { class: 'row' }, h('span', { class: 'hint' }, '@name sends them a Slack message'), h('span', { style: { flex: '1' } }), post));
  }

  /* top to bottom (PANEL_ORDER): who and what, where it stands, the brief, the files, comments, activity */
  function body(s) {
    const c = { ...card, ...s.card };
    const parts = { head: () => [head(s, c), fields(s, c), bar(s, c)], facts: () => null, brief: () => [briefBlock(s), ai.el], files: () => adsBlock(s), comments: () => commentsBlock(s), activity: () => activity(s) };
    return [canWrite ? h('div', { class: 'b7p-dropnote', 'aria-hidden': 'true' }, ic('arrow-up'), h('span', null, 'Drop to upload as ', h('b', null, ''))) : null,
      h('div', { class: 'b7p-main' }, panelOrder({ canWrite }).map(k => parts[k]()),
        !canWrite ? h('p', { class: 'b7p-quiet' }, 'You can look here. Changes are made by the team.') : null)];
  }
  return sh;
}
