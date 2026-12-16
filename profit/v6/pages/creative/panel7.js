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
import { cardFor, send, why, uploadVersion, uploadRef } from './reads.js';
import { menu as menu7 } from '../../kit/v7.js';
import { openReview7, openLightbox7, priorityMark } from './review7.js';
import { CARD4_CSS } from './card4-css.js';
import { openLoad } from './load.js';
import { aiSection, AIPICS_CSS } from './aipics7.js';
import { addStyles } from '../../kit.js';
import { mark, said, setParam, query, oldCardLink, approveAllWords, commentWords, plural } from './sheet.js';
import { panelFields, cardLinks, statusOf, moveChoices, mentionAt, mentionText, FORMATS, shortDay, threads,
  versionsOf, nextAdName, uploadProblem, dragHasFiles, progressWords, briefEdit, cleanBrief, briefHasBody, splitFeed, panelOrder, dropWords,
  metaOf, showsResult, adRows, adPill, refsOf, lightboxOf, notesFor, PRIORITIES, TESTING, RESULTS, TAG_IDEAS, resultTone } from './board7-model.js';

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
  const st = { cur: null, open: true, ad: 0, asking: null, askText: {}, note: '', loadAt: 0, at, editing: null, editText: '', upload: false, upAd: '', sending: null, exp: null, editAd: null, editMeta: null, gone: new Set() };
  setParam('card', card.id);
  /* AI pictures (aipics7.js): built once, re-appended under the brief on each repaint so its state survives */
  addStyles('aipics7', AIPICS_CSS);
  addStyles('card4', CARD4_CSS);
  const ai = aiSection({ id: card.id, act: act || card.act_id, canWrite, onChange });
  const sh = sheet({ title: card.title || 'Card ' + (card.num || ''), body: box, width: 820,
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
      if (fs.length) whereTo(fs);
    });
  }
  /* a pasted picture asks where it goes too (not while typing) */
  const onPaste = e => {
    if (!st.open) { document.removeEventListener('paste', onPaste); return; }
    const a = document.activeElement;
    if (!canWrite || !st.cur || (a && (/INPUT|TEXTAREA/.test(a.tagName) || a.isContentEditable))) return;
    const fs = [...((e.clipboardData && e.clipboardData.files) || [])];
    if (fs.length) { e.preventDefault(); whereTo(fs); }
  };
  document.addEventListener('paste', onPaste);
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
  /* card v4: a drop or a paste asks where it goes: the next version of one ad, or a reference (never an ad) */
  function whereTo(files) {
    const anchor = box.querySelector('#c4-ads h3') || box.querySelector('.b7p-title') || box;
    const rows = adRows(st.cur, card);
    const one = files[0] && files[0].name ? files[0].name : 'the file';
    menu7(anchor, { title: 'Where does ' + (files.length > 1 ? 'this go' : one) + '?', note: files.length > 1 ? plural(files.length, 'file') + '. The first goes where you pick; the rest each become a new ad.' : '', items: [
      ...rows.map(r => ({ label: r.label + (r.made ? ', becomes v' + (r.versions + 1) : ', its first version'), note: r.head ? r.head.slice(0, 60) : '', onPick: () => uploadAll(files, r.ad) })),
      { label: 'A new ad, ' + adLabel2(nextAdName(st.cur, (st.cur.card || {}).num || card.num)), onPick: () => uploadAll(files, nextAdName(st.cur, (st.cur.card || {}).num || card.num)) },
      { label: 'A reference', note: 'Inspo or a photo to work from. It never becomes an ad.', onPick: () => refsUp(files, '') },
    ] });
  }
  const adLabel2 = ad => 'Ad ' + (String(ad).split('-')[1] || '');
  /* references go up one by one as kind insp: never an ad, never a move, nobody pinged */
  async function refsUp(files, ad) {
    if (st.sending) { toast('One upload at a time. Wait for this one to finish.'); return; }
    for (const f of files) {
      const bad = uploadProblem(f);
      if (bad) { toast(bad, { tone: 'bad' }); return; }
      const ctrl = new AbortController();
      st.sending = { ad: 'a reference', name: f.name || 'file', sent: 0, total: f.size || 0, ctrl }; paint();
      try { await uploadRef(id, f, ad, { onProgress: p => { if (st.sending && st.sending.ctrl === ctrl) { st.sending.sent = p.sent; st.sending.total = p.total; showProgress(); } }, signal: ctrl.signal }); }
      catch (e) { st.sending = null; paint(); toast(e && e.cancelled ? 'Upload cancelled. Nothing was kept.' : why(e), { tone: e && e.cancelled ? null : 'bad' }); return; }
      st.sending = null;
    }
    await reread();
    if (onChange) { try { await onChange(); } catch {} }
    toast(said(files.length > 1 ? plural(files.length, 'reference') + ' added. Nothing moved, nobody pinged.' : 'Reference added. Nothing moved, nobody pinged.'), { tone: 'good' });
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

  /* what the card waits on, in words (the prototype's next step line) */
  function nextStep(s, c, waiting) {
    const rows = adRows(s, c), todo = rows.filter(r => !r.made).length;
    const fix = rows.reduce((n, r) => n + (r.made ? notesFor(s, r.ad).filter(x => !x.fixed && x.pinned).length : 0), 0);
    const who = c.owner || c.assignee || 'the maker';
    if (c.board === 'review') return waiting.length ? plural(waiting.length, 'ad') + ' waiting on review' : 'Every ad reviewed';
    if (c.board === 'making') return fix ? plural(fix, 'note') + ' to fix, with ' + who : todo ? plural(todo, 'ad') + ' still to make, with ' + who : 'Made. Upload sends it to review.';
    if (c.board === 'brief') return rows.length ? 'Brief written, nothing made yet' : 'Write the brief and its ads';
    if (c.board === 'ready' || c.board === 'scheduled') return 'Every ad approved';
    if (c.board === 'live') return 'Live in Meta';
    return '';
  }
  /* ---------- the action strip: what to do next (2026-12-07: the status moved into the facts row) ---------- */
  function bar(s, c) {
    const ads = s.ads || [];
    const waiting = ads.filter(a => a.status === 'review' || !a.status);
    /* the next step, in words, then its one button (card v4): Review ads opens the review screen on the first ad waiting */
    const next = nextStep(s, c, waiting);
    const check = ads.length ? button(waiting.length ? 'Review ads (' + waiting.length + ')' : 'See the ads', { kind: waiting.length && canWrite && c.board === 'review' ? 'primary' : 'secondary', size: 'sm', icon: 'eye',
      title: waiting.length ? plural(waiting.length, 'ad') + ' wait for a yes' : 'See the ads full size', onClick: () => openRev(((waiting[0] || ads[0]) || {}).ad) }) : null;
    const update = null;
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
    return h('div', { class: 'b7p-acts', role: 'toolbar', 'aria-label': 'Card actions' }, h('span', { class: 'c4-next' }, next), h('span', { class: 'sp', style: { flex: '1' } }), check, update, loadB,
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
      h('div', { class: 'b7p-crumb' }, h('b', null, brandName || c.brand || 'Brand'), c.num ? [dot(), h('span', null, '#' + c.num)] : null, fmt ? [dot(), h('span', null, fmt)] : null, mark(c, today)),
      ta);
  }

  /* ---------- 2. the card's fields, like an Asana task: one click each (card v4, 2026-12-16) ----------
     Status, Assignee, Due date (late in red), Priority (a neutral 3-bar mark), Angle, Testing, Type, Goes live (on a Ready
     card), Result and Learning (once Live, or once set), Tags, Watching. Each writes prod.field, so it lands in the Change Log. */
  function fields(s, c) {
    const m = metaOf(s, c);
    const names = [...new Set([...team, c.owner || c.assignee || ''].filter(Boolean))];
    const grid = h('div', { class: 'c4-fields', role: 'group', 'aria-label': 'Card fields' });
    const row = (k, v, cls = '') => grid.append(h('span', { class: 'c4-fk' }, k), h('div', { class: 'c4-fvw' + (cls ? ' ' + cls : '') }, v));
    const fv = (kids, { label, onClick, wrap = false, cls = '' } = {}) => {
      const b = h(canWrite ? 'button' : 'span', { type: canWrite ? 'button' : null, class: 'c4-fv' + (wrap ? ' wrap' : '') + (cls ? ' ' + cls : '') + (canWrite ? '' : ' ro'), 'aria-label': canWrite ? label : null, 'aria-haspopup': canWrite && onClick && !wrap ? 'menu' : null }, kids);
      if (canWrite && onClick) b.addEventListener('click', () => onClick(b));
      return b;
    };
    const setM = (key, v, ok) => run(null, 'prod.field', { id, [key]: v }, ok);
    const quiet = t => h('span', { class: 'c4-ph' }, t);
    row('Status', statusPill(c));
    const owner = c.owner || c.assignee || '';
    row('Assignee', fv([owner ? photoOf(owner, photos, 20) : null, owner || quiet('Nobody yet')], { label: 'Assignee, ' + (owner || 'nobody'), onClick: b => menu7(b, { title: 'Who is making it', items: [
      ...names.map(n => ({ label: n, checked: n === owner, onPick: () => n !== owner && run(null, 'prod.field', { id, owner: n }, n + ' has it now.') })),
      { label: 'Nobody yet', checked: !owner, onPick: () => owner && run(null, 'prod.field', { id, owner: '' }, 'Nobody has it now.') }] }) }));
    /* the due date: the date field opens the calendar; a late card says so in red, in words */
    const late = isLate(c) && c.due ? Math.max(1, Math.round((Date.parse(today + 'T12:00:00Z') - Date.parse(c.due + 'T12:00:00Z')) / 864e5)) : 0;
    const dueText = c.due ? shortDay(c.due) : '';
    if (canWrite) {
      const inp = dateBehind(c.due || '', v => { if (v !== (c.due || '')) run(null, 'prod.field', { id, due: v }, v ? 'Due ' + shortDay(v) + '.' : 'Due date cleared.'); });
      const b = fv([dueText || quiet('Add a date'), late ? h('span', { class: 'c4-late' }, late + (late === 1 ? ' day late' : ' days late')) : null], { label: 'Due date, ' + (dueText || 'none') + (late ? ', ' + late + ' days late' : '') + '. Change', cls: late ? 'late' : '', onClick: () => openPicker(inp) });
      b.removeAttribute('aria-haspopup');
      row('Due date', h('span', { class: 'c4-datew' }, b, inp));
    } else row('Due date', h('span', { class: 'c4-fv ro' + (late ? ' late' : '') }, dueText ? dueText + (late ? ', ' + late + ' days late' : '') : 'No date'));
    row('Priority', fv(m.priority ? [priorityMark(m.priority), m.priority] : quiet('None'), { label: 'Priority, ' + (m.priority || 'none'), onClick: b => menu7(b, { title: 'Priority', items: [
      ...PRIORITIES.map(p => ({ label: p, checked: p === m.priority, onPick: () => p !== m.priority && setM('priority', p, 'Priority ' + p + '.') })),
      { label: 'None', checked: !m.priority, onPick: () => m.priority && setM('priority', '', 'Priority cleared.') }] }) }));
    row('Angle', textField(m, 'angle', 'Add the angle: awareness, then the reason to buy', 'Angle'));
    row('Testing', fv(m.testing || quiet('Pick one'), { label: 'Testing, ' + (m.testing || 'not set'), onClick: b => menu7(b, { title: 'Testing', items: TESTING.map(t => ({ label: t.id, note: t.note, checked: t.id === m.testing, onPick: () => t.id !== m.testing && setM('testing', t.id, 'Testing: ' + t.id + '.') })) }) }));
    const fmt = (s.brief && s.brief.format) || c.format || '';
    row('Type', fv(fmt || quiet('Pick a type'), { label: 'Type, ' + (fmt || 'not set'), onClick: b => menu7(b, { title: 'Type', items: FORMATS.map(f => ({ label: f, checked: f === fmt, onPick: () => f !== fmt && run(null, 'prod.field', { id, format: f }, 'Type set to ' + f + '.') })) }) }));
    if (c.board === 'ready' || c.board === 'scheduled' || c.launch_on) {
      if (canWrite) {
        const li = dateBehind(c.launch_on || '', v => { if (v !== (c.launch_on || '')) run(null, 'prod.field', { id, launch_on: v }, v ? 'Goes live ' + shortDay(v) + '.' : 'Launch date cleared.'); });
        const b = fv(c.launch_on ? shortDay(c.launch_on) : quiet('Add a date'), { label: 'Goes live, ' + (c.launch_on ? shortDay(c.launch_on) : 'no date') + '. Change', onClick: () => openPicker(li) });
        b.removeAttribute('aria-haspopup');
        row('Goes live', h('span', { class: 'c4-datew' }, b, li));
      } else row('Goes live', h('span', { class: 'c4-fv ro' }, shortDay(c.launch_on) || 'No date'));
    }
    if (showsResult(c, m)) {
      row('Result', fv(m.result ? h('span', { class: 'c4-res ' + resultTone(m.result) }, m.result) : quiet('Not called yet'), { label: 'Result, ' + (m.result || 'not called'), onClick: b => menu7(b, { title: 'Result', items: [
        ...RESULTS.map(r => ({ label: r, checked: r === m.result, onPick: () => r !== m.result && setM('result', r, m.learning ? 'Result saved.' : 'Result saved. Add the learning so the next brief can use it.') })),
        { label: 'Not called yet', checked: !m.result, onPick: () => m.result && setM('result', '', 'Result cleared.') }] }) }));
      row('Learning', textField(m, 'learning', 'What did this teach us? Numbers first.', 'Learning'));
    }
    const tagList = [...new Set([...m.tags, ...TAG_IDEAS])];
    row('Tags', [...m.tags.map(t => h('span', { class: 'c4-tag' }, t)), canWrite ? fv(m.tags.length ? 'Edit' : quiet('Add tags'), { label: 'Edit tags', cls: 'add', onClick: b => menu7(b, { title: 'Tags', multi: true, items: tagList.map(t => ({ label: t, checked: m.tags.includes(t), onPick: () => setM('tags', m.tags.includes(t) ? m.tags.filter(x => x !== t) : [...m.tags, t], 'Tags saved.') })) }) }) : (m.tags.length ? null : quiet('None'))], 'tags');
    const people = [...new Set([...team, ...m.watch].filter(Boolean))];
    row('Watching', fv(m.watch.length ? [...m.watch.slice(0, 3).map(n => photoOf(n, photos, 20)), m.watch.map(n => String(n).split(/\s+/)[0]).join(', ')] : quiet('Nobody'), { label: 'Watching, ' + (m.watch.join(', ') || 'nobody'), onClick: b => menu7(b, { title: 'Watchers get every update', multi: true, items: people.map(n => ({ label: n, checked: m.watch.includes(n), onPick: () => setM('watch', m.watch.includes(n) ? m.watch.filter(x => x !== n) : [...m.watch, n], m.watch.includes(n) ? n + ' stopped watching.' : n + ' is watching.') })) }) }));
    return grid;
  }
  /* a date shown in words ("Dec 4"), the browser's own picker behind it */
  function dateBehind(value, onPick) {
    const inp = h('input', { type: 'date', class: 'c4-datein', value, tabindex: '-1', 'aria-hidden': 'true' });
    inp.addEventListener('change', () => onPick(inp.value));
    return inp;
  }
  function openPicker(inp) { try { inp.showPicker(); } catch { inp.focus(); inp.click(); } }
  /* a one-line field you edit in place: click, type, Enter saves, Escape leaves it */
  function textField(m, key, ph, label) {
    if (st.editMeta === key && canWrite) {
      const ta = h('textarea', { class: 'c4-ta', rows: '2', 'aria-label': label, maxlength: key === 'angle' ? '300' : '600', placeholder: ph });
      ta.value = m[key] || '';
      const stop = () => { st.editMeta = null; paint(); };
      const save = () => { const v = ta.value.replace(/\s+/g, ' ').trim(); st.editMeta = null; if (v === (m[key] || '')) { paint(); return; } run(null, 'prod.field', { id, [key]: v }, label + ' saved.'); };
      ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); save(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stop(); } });
      ta.addEventListener('blur', () => { if (st.editMeta === key) save(); });
      setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 20);
      return ta;
    }
    const b = h(canWrite ? 'button' : 'span', { type: canWrite ? 'button' : null, class: 'c4-fv wrap' + (canWrite ? '' : ' ro'), 'aria-label': canWrite ? label + ': ' + (m[key] || 'not set') + '. Edit' : null }, m[key] ? m[key] : h('span', { class: 'c4-ph' }, canWrite ? ph : 'Not set'));
    if (canWrite) b.addEventListener('click', () => { st.editMeta = key; paint(); });
    return b;
  }

  /* ---------- 3b. Inspo and photos: references, never ads. Click one to see it big; delete with Undo ---------- */
  function refsBlock(s, c) {
    const refs = refsOf(s, c).filter(r => !st.gone.has(r.key));
    const lb = lightboxOf(refs);
    const tiles = refs.map(r => {
      const open = h('button', { type: 'button', class: 'c4-ref', 'aria-label': r.title + ', ' + (r.kind === 'inspo' ? 'layout inspo' : 'photo to use') + (r.src ? ', open big' : ', open the link') },
        h('span', { class: 'im' + (r.thumb ? '' : ' none') }, r.thumb ? h('img', { src: r.thumb, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', draggable: 'false' }) : ic('link')),
        h('b', null, r.title), h('span', { class: 'k' }, r.kind === 'inspo' ? 'Inspo' : 'Photo to use'));
      open.addEventListener('click', () => {
        if (r.src) openLightbox7(lb, r.key, { canDelete: x => canWrite && !!x.file, onDelete: x => dropRef(x) });
        else if (r.link) window.open(r.link, '_blank', 'noopener');
      });
      const del = canWrite && r.file ? h('button', { type: 'button', class: 'c4-refx', 'aria-label': 'Delete ' + r.title }, ic('close')) : null;
      if (del) del.addEventListener('click', () => dropRef(r));
      return h('div', { class: 'c4-refw' }, open, del);
    });
    if (canWrite) {
      const input = h('input', { type: 'file', accept: 'image/*,video/*', multiple: '', class: 'c4-filein', tabindex: '-1', 'aria-hidden': 'true' });
      input.addEventListener('change', () => { const fs = [...(input.files || [])]; input.value = ''; if (fs.length) refsUp(fs, ''); });
      const add = h('button', { type: 'button', class: 'c4-ref add', 'aria-label': 'Add inspo or a photo. It never becomes an ad.' }, h('span', { class: 'im' }, ic('plus')), h('b', null, 'Add inspo or a photo'), h('span', { class: 'k' }, 'Never becomes an ad'));
      add.addEventListener('click', () => input.click());
      tiles.push(h('div', { class: 'c4-refw' }, add, input));
    }
    if (!tiles.length) return null;
    return h('div', { class: 'c4-refs' }, h('h4', null, 'Inspo and photos', h('span', null, lb.length ? 'Click one to see it big' : '')), h('div', { class: 'c4-refgrid' }, tiles));
  }
  /* delete with Undo: hidden at once, the delete is sent only once the Undo has gone (8 seconds) */
  function dropRef(r) {
    if (!r || !r.file) return;
    st.gone.add(r.key); paint();
    let undone = false;
    toast(r.title + ' deleted.', { undo: () => { undone = true; st.gone.delete(r.key); paint(); }, ms: 8000 });
    setTimeout(async () => {
      if (undone) return;
      try { await send('prod.filedelete', { file_id: r.file.id }); if (st.open) await reread(); }
      catch (e) { st.gone.delete(r.key); paint(); toast(why(e), { tone: 'bad' }); }
    }, 8600);
  }

  /* ---------- 4. the ads as subtask rows: thumbnail, name, headline, status, who, due, menu; a row opens its spec ---------- */
  function adsBlock(s, c) {
    const rows = adRows(s, c);
    const ok = rows.filter(r => r.status === 'approved').length;
    const sec = h('section', { id: 'c4-ads', class: 'b7p-sec', 'aria-label': 'Ads' },
      h('h3', null, 'Ads', rows.length ? h('span', { class: 'n' }, ok + ' of ' + rows.length + ' approved') : null));
    if (st.sending) sec.append(picker(s));
    if (!rows.length) sec.append(h('p', { class: 'b7p-quiet' }, canWrite ? 'No ads yet. Add one below, or drop its file on the card.' : 'No ads yet.'));
    const list = h('div', { class: 'c4-rows', role: 'list' }, rows.map(r => adRow(s, c, r)));
    sec.append(list);
    if (canWrite) {
      const add = h('button', { type: 'button', class: 'c4-addrow' }, ic('plus'), 'Add an ad');
      add.addEventListener('click', () => {
        const m = metaOf(s, c), next = nextAdName({ ads: rows }, (s.card && s.card.num) || card.num);
        const ads = [...m.ads, { ad: next, head: '', sub: '', cta: '', vis: '', els: '', inspo: '', owner: c.owner || c.assignee || '', due: c.due || '' }];
        st.exp = next; st.editAd = next;
        run(null, 'prod.field', { id, ads }, adLabel2(next) + ' added. Write what it should say.');
      });
      sec.append(add);
    }
    return sec;
  }
  function fileInput(onPick) {
    const input = h('input', { type: 'file', accept: 'image/*,video/*', class: 'c4-filein', tabindex: '-1', 'aria-hidden': 'true' });
    input.addEventListener('change', () => { const f = (input.files || [])[0]; input.value = ''; if (f) onPick(f); });
    return input;
  }
  function adRow(s, c, r) {
    const notes = r.made ? notesFor(s, r.ad) : [];
    const open = notes.filter(n => !n.fixed).length;
    const pill = adPill(r, open);
    const x = st.exp === r.ad;
    const input = canWrite ? fileInput(f => uploadAll([f], r.ad)) : null;
    const f = r.file || {};
    const pic = r.made
      ? h('button', { type: 'button', class: 'c4-pic', 'aria-label': 'Review ' + r.label }, thumb({ src: f.thumb || (f.video ? null : f.url), art: f.art, video: !!f.video, alt: '' }))
      : h(canWrite ? 'button' : 'span', { type: canWrite ? 'button' : null, class: 'c4-pic none', 'aria-label': canWrite ? 'Upload ' + r.label : null }, ic(canWrite ? 'plus' : 'image'));
    if (r.made) pic.addEventListener('click', () => openRev(r.ad));
    else if (canWrite) pic.addEventListener('click', () => input.click());
    const tt = h('button', { type: 'button', class: 'c4-tt', 'aria-expanded': String(x), 'aria-label': r.label + (r.head ? ', ' + r.head : '') + (x ? ', hide the spec' : ', show the spec') },
      h('span', { class: 'n' }, r.label), h('span', { class: 'hd' + (r.head ? '' : ' none') }, r.head || 'No headline yet'));
    tt.addEventListener('click', () => { st.exp = x ? null : r.ad; if (x && st.editAd === r.ad) st.editAd = null; paint(); });
    const items = [];
    if (r.made) items.push({ label: 'Open to review', icon: 'eye', onPick: () => openRev(r.ad) });
    if (canWrite) {
      items.push({ label: r.made ? 'Upload v' + (r.versions + 1) : 'Upload the first version', icon: 'arrow-up', onPick: () => input.click() });
      items.push({ label: 'Edit the copy', icon: 'edit', onPick: () => { st.exp = r.ad; st.editAd = r.ad; paint(); } });
      if (r.made) items.push({ label: 'This is a reference, not an ad', icon: 'image', onPick: () => toRef(r) });
      if (!r.made) items.push({ label: 'Remove from the brief', icon: 'close', danger: true, onPick: () => removeAd(s, c, r) });
    }
    const who = r.owner ? h('span', { class: 'c4-who', title: r.owner }, String(r.owner).split(/\s+/)[0]) : h('span', { class: 'c4-who none' }, 'Nobody');
    const line = h('div', { class: 'c4-r1' }, pic, tt,
      h('span', { class: 'c4-pill ' + pill.tone }, pill.tone === 'good' ? ic('check') : null, pill.text),
      who, h('span', { class: 'c4-due' }, r.due ? shortDay(r.due) : ''),
      items.length ? menuButton(r.label + ' options', items, { iconOnly: true, size: 'sm' }) : h('span'), input);
    return h('div', { class: 'c4-row' + (x ? ' x' : ''), role: 'listitem' }, line, x ? (st.editAd === r.ad && canWrite ? adEditor(s, c, r) : adSpecEl(s, r)) : null);
  }
  function adSpecEl(s, r) {
    const sp = r.spec || {};
    const kv = (k, v) => (v ? h('div', { class: 'c4-kv' }, h('b', null, k), h('span', null, v)) : null);
    const insp = refsOf(s, card).find(x => x.kind === 'inspo' && x.ad === r.ad);
    const lb = lightboxOf(refsOf(s, card));
    let inspEl = null;
    if (insp && insp.src) { inspEl = h('button', { type: 'button', class: 'c4-inl' }, insp.thumb ? h('img', { src: insp.thumb, alt: '' }) : null, 'Layout inspo'); inspEl.addEventListener('click', () => openLightbox7(lb, insp.key, { canDelete: x => canWrite && !!x.file, onDelete: x => dropRef(x) })); }
    else if (sp.inspo) inspEl = h('a', { class: 'c4-inl', href: sp.inspo, target: '_blank', rel: 'noopener' }, 'Layout inspo', ic('external'));
    const f = r.file;
    const edit = canWrite ? button('Edit', { kind: 'ghost', size: 'sm', icon: 'edit', onClick: () => { st.editAd = r.ad; paint(); } }) : null;
    const has = sp.sub || sp.cta || sp.vis || sp.els;
    return h('div', { class: 'c4-spec' }, has ? null : h('p', { class: 'b7p-quiet' }, 'No spec written for this ad yet.'),
      kv('Sub', sp.sub), kv('Button', sp.cta), kv('Picture', sp.vis), kv('On it', sp.els),
      h('div', { class: 'c4-meta' }, inspEl, h('span', null, f ? 'v' + (r.version || 1) + ' by ' + (f.by || 'someone') + (f.created_at ? ', ' + relativeTime(f.created_at) : '') : 'Not made yet'), h('span', { class: 'sp', style: { flex: '1' } }), edit));
  }
  function adEditor(s, c, r) {
    const sp = { head: '', sub: '', cta: '', vis: '', els: '', inspo: '', ...(r.spec || {}), head: (r.spec && r.spec.head) || r.head || '' };
    const ins = {};
    const fl = (k, label, big) => { const el = h(big ? 'textarea' : 'input', { class: 'c4-in', rows: big ? '2' : null, 'aria-label': label + ' for ' + r.label }); el.value = sp[k] || ''; ins[k] = el; return h('label', { class: 'c4-fl' }, h('span', null, label), el); };
    const save = button('Save', { kind: 'primary', size: 'sm', onClick: async () => {
      const v = Object.fromEntries(Object.entries(ins).map(([k, el]) => [k, el.value.replace(/\s+/g, ' ').trim()]));
      if (v.inspo && !/^https?:\/\//i.test(v.inspo)) { toast('The inspo link starts with https://', { tone: 'bad' }); ins.inspo.focus(); return; }
      const m = metaOf(s, c);
      const ads = m.ads.some(a => a.ad === r.ad) ? m.ads.map(a => (a.ad === r.ad ? { ...a, ...v } : a)) : [...m.ads, { ad: r.ad, owner: r.owner, due: r.due, ...v }];
      const res = await run(save, 'prod.field', { id, ads }, r.label + ' copy saved.');
      if (res) { st.editAd = null; paint(); }
    } });
    const cancel = button('Cancel', { kind: 'ghost', size: 'sm', onClick: () => { st.editAd = null; paint(); } });
    const form = h('div', { class: 'c4-edit' }, fl('head', 'Headline'), fl('sub', 'Sub'), fl('cta', 'Button'), fl('vis', 'Picture: what the photo shows', true), fl('els', 'On it: labels, pills, arrows', true), fl('inspo', 'Layout inspo link'),
      h('div', { class: 'row' }, save, cancel, h('span', { class: 'b7p-quiet hint' }, 'Reviewers see this beside the picture.')));
    form.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); st.editAd = null; paint(); } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save.click(); } });
    setTimeout(() => ins.head.focus(), 20);
    return form;
  }
  /* a misfiled ad (Ahsan's 483-1): every version of it moves to Inspo and photos; Undo puts it back */
  async function toRef(r) {
    if (!r.upload) return;
    try {
      const res = await send('prod.filekind', { file_id: r.upload.file_id, kind: 'insp' });
      await reread(); if (onChange) { try { await onChange(); } catch {} }
      toast(said(r.label + ' moved to Inspo and photos. It is not an ad any more.'), { tone: 'good', undo: async () => {
        try { await send('prod.filekind', { file_id: ((res && res.file_ids) || [r.upload.file_id])[0], kind: 'version' }); await reread(); if (onChange) await onChange(); } catch (e) { toast(why(e), { tone: 'bad' }); }
      } });
    } catch (e) { toast(why(e), { tone: 'bad' }); }
  }
  function removeAd(s, c, r) {
    const m = metaOf(s, c), was = m.ads;
    run(null, 'prod.field', { id, ads: was.filter(a => a.ad !== r.ad) }, r.label + ' removed from the brief.').then(x => {
      if (x) toast(r.label + ' removed from the brief.', { undo: () => run(null, 'prod.field', { id, ads: was }, r.label + ' is back.') });
    });
  }
  /* the review screen (review7.js): tabs per ad, compare, pin and box notes, Approve / Ask for changes */
  function openRev(ad) {
    if (!st.cur) return;
    openReview7({ sheet: () => st.cur, card, ad, canWrite, today,
      write: (name, b) => send(name, b), reread: async () => { await reread(); if (onChange) { try { await onChange(); } catch {} } return st.cur; },
      upload: (file, a) => uploadAll([file], a) });
  }

  /* the upload under way: the file, its progress and Cancel upload (where it goes was picked on the ad row, from the
     drop's "Where does this go?" menu or the review screen) */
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
    return null;
  }
  /* ---------- 3. the brief: what to make. Edit in place (the app holds it now, not Asana) ---------- */
  /* The brief is drawn and edited WHOLE (its own html, cleaned by cleanBrief): links, pictures and length kept, never
     cut to a few lines. A long one folds behind "Show the whole brief". */
  function briefBlock(s, c = {}) {
    const html = cleanBrief(s.brief && s.brief.html);
    const has = briefHasBody(html);
    const m = metaOf(s, c);
    /* card v4: a brief written in the New brief form has its idea and rules apart; the page itself folds behind
       "Show the full brief" (the per-ad lines live on each ad's row, so they are not printed twice) */
    const short = !!(m.idea || m.rules.length);
    const editB = canWrite && !st.briefEdit ? button(has ? 'Edit' : 'Write the brief', { kind: 'ghost', size: 'sm', icon: 'edit', onClick: () => { st.briefEdit = true; st.briefHtml = html; st.briefOpen = true; paint(); } }) : null;
    const sec = h('section', { class: 'b7p-sec', 'aria-label': 'Brief' }, h('h3', null, 'The brief', h('span', { class: 'sp', style: { flex: '1' } }), editB));
    if (st.briefEdit) { sec.append(briefEditor(s)); return sec; }
    if (short) {
      if (m.idea) sec.append(h('p', { class: 'c4-idea' }, m.idea));
      if (m.rules.length) sec.append(h('ul', { class: 'c4-rules', 'aria-label': 'Rules' }, m.rules.map(r => h('li', null, r))));
      if (has) {
        const t = button(st.briefOpen ? 'Hide the full brief' : 'Show the full brief', { kind: 'ghost', size: 'sm', onClick: () => { st.briefOpen = !st.briefOpen; paint(); } });
        t.setAttribute('aria-expanded', String(!!st.briefOpen));
        sec.append(t);
        if (st.briefOpen) { const body = h('div', { class: 'b7p-briefhtml open' }); body.innerHTML = html; sec.append(body); }
      }
    } else if (!has) sec.append(h('p', { class: 'b7p-quiet' }, canWrite ? 'No brief yet. Write what to make: the idea, the offer, what must show.' : 'No brief written yet.'));
    else {
      const body = h('div', { class: 'b7p-briefhtml' + (st.briefOpen ? ' open' : '') });
      body.innerHTML = html;
      sec.append(body);
      requestAnimationFrame(() => {
        if (st.briefOpen || body.scrollHeight <= body.clientHeight + 4) { body.classList.add('open'); return; }
        const more = button('Show the whole brief', { kind: 'ghost', size: 'sm', onClick: () => { st.briefOpen = true; body.classList.add('open'); more.remove(); } });
        body.after(more);
      });
    }
    const refs = refsBlock(s, c);
    if (refs) sec.append(refs);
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
    const parts = { head: () => [head(s, c), fields(s, c), bar(s, c)], facts: () => null, brief: () => [briefBlock(s, c), ai.el], files: () => adsBlock(s, c), comments: () => commentsBlock(s), activity: () => activity(s) };
    return [canWrite ? h('div', { class: 'b7p-dropnote', 'aria-hidden': 'true' }, ic('arrow-up'), h('span', null, 'Drop to upload as ', h('b', null, ''))) : null,
      h('div', { class: 'b7p-main' }, panelOrder({ canWrite }).map(k => parts[k]()),
        !canWrite ? h('p', { class: 'b7p-quiet' }, 'You can look here. Changes are made by the team.') : null)];
  }
  return sh;
}
