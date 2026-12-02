/* Creative > Production in the new look: one card in a centred pop-up (the kit sheet, about 960 wide; Cole asked for
   pop-ups, and a side drawer covered three columns at 1440). Like ClickUp's and Asana's task window: the card on the
   left, the activity on the right. On a phone it is the kit's bottom sheet, one column. The address keeps ?card=<id>.
   Left, top to bottom: the action bar (Move to, Check, Update, Load into Meta, more), the title (edit in place), the
   fields (status, owner, due, goes live, brand, type), the ads with their files, the brief, the links. Right: the
   activity, each comment with its replies under it, and a box to add one, with @name picking a teammate.
   Every write is a write.js name through reads.js send(), the same routes the current app uses, so each one lands in
   the Change Log:
     prod.move    { id, to }                      Move to
     prod.field   { id, owner | due | launch_on | format | title }
     prod.decide  { id, file_id, ok, reset, body } / { id, all: true }
     prod.comment { id, body }                    the worker DMs each @First name it knows (prodwork.js notifyComment)
     prod.send    { id, what }   prod.share { id }
   Update = upload a new version: the upload route takes the file's bytes and has no v6 write door yet, so it opens the
   card in the current app (as the old look's sheet does). */

import { h, ic, swap, button, select, skeleton, empty, sheet, toast, confirm, popover, avatar, menuButton, statusDot } from '../../kit.js';
import { relativeTime } from '../../fmt.js';
import { briefLines, lineOf, adState, fileOf, isLate } from './model.js';
import { cardFor, send, why } from './reads.js';
import { openLoad } from './load.js';
import { mark, said, setParam, query, oldCardLink, approveAllWords, commentWords, plural } from './sheet.js';
import { panelFields, cardLinks, statusOf, moveChoices, mentionAt, mentionText, FORMATS, shortDay, threads, briefShown } from './board7-model.js';

/** A picture for the board and the panel: the real thumb, the sample's own color block, or a quiet mark. */
export function thumb({ src, art, video = false, alt = '' } = {}) {
  const el = h('div', { class: 'b7-thumb', style: art && art.bg ? { background: art.bg } : null });
  if (src) {
    const img = h('img', { src, alt, loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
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
  const a = avatar({ name, photo: photos[name] || null }, { size });
  a.title = name;
  return a;
}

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
export function openPanel(ctx, card, { act, today, team = [], photos = {}, canWrite = false, brandName = '', onChange, onMove } = {}) {
  const box = h('div', { class: 'b7p' }, skeleton('title'), skeleton('row', 5));
  const st = { cur: null, open: true, ad: 0, asking: null, askText: {}, note: '', loadAt: 0 };
  setParam('card', card.id);
  const sh = sheet({ title: 'Card ' + (card.num || ''), body: box, width: 960,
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
  };
  const reread = async () => {
    try { st.cur = await cardFor(id); paint(); }
    catch (e) { swap(box, empty({ title: 'This card could not load', text: why(e), icon: 'alert' })); }
  };
  reread();

  async function run(btn, name, bodyIn, ok) {
    if (btn) btn.setAttribute('aria-disabled', 'true');
    try {
      const r = await send(name, bodyIn);
      await reread();
      if (onChange) { try { await onChange(); } catch {} }
      toast(said(typeof ok === 'function' ? ok(r) : ok), { tone: 'good' });
      return r;
    } catch (e) {
      toast(why(e), { tone: 'bad' });
      if (btn) btn.removeAttribute('aria-disabled');
      paint();
      return null;
    }
  }

  /* ---------- the action bar ---------- */
  function bar(s, c) {
    const ads = s.ads || [];
    const waiting = ads.filter(a => a.status === 'review' || !a.status);
    const stt = statusOf(c);
    const movable = canWrite && moveChoices(c).some(m => m.ok);
    const mv = h('button', { type: 'button', class: 'b7p-move', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-disabled': movable ? null : 'true', 'aria-label': 'Status ' + stt.label + (movable ? ', move to' : '') },
      h('i', { class: 'b7-dot ' + c.board, 'aria-hidden': 'true' }), h('span', null, stt.label), movable ? ic('chevron') : null);
    if (movable) mv.addEventListener('click', () => moveMenu(mv, c, async to => {
      if (onMove) { const r = await onMove(id, to); if (r && r.ok) await reread(); else paint(); }
      else run(null, 'prod.move', { id, to }, 'Moved to ' + to + '.');
    }));
    const check = button(waiting.length ? 'Check ' + waiting.length : 'Check', { kind: waiting.length && canWrite ? 'primary' : 'secondary', size: 'sm', icon: 'check',
      title: waiting.length ? plural(waiting.length, 'ad') + ' wait for a yes' : 'See the ads', onClick: () => {
        const i = ads.findIndex(a => a.status === 'review' || !a.status);
        st.ad = i >= 0 ? i : 0; paint();
        const el = box.querySelector('#b7p-ads'); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
      } });
    const update = canWrite ? button('Update', { size: 'sm', icon: 'refresh', href: oldCardLink(act, id), title: 'Upload a new version (opens the card in the current app)' }) : null;
    if (update) { update.target = '_blank'; update.rel = 'noopener'; }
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
    items.push({ label: 'Open in the current app', icon: 'external', onPick: () => window.open(oldCardLink(act, id), '_blank', 'noopener') });
    return h('div', { class: 'b7p-acts', role: 'toolbar', 'aria-label': 'Card actions' }, mv, check, update, h('span', { class: 'sp', style: { flex: '1' } }), loadB,
      menuButton('More actions', items, { iconOnly: true, size: 'sm' }));
  }

  /* ---------- title and fields ---------- */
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
    return h('div', { class: 'b7p-head' },
      h('div', { class: 'b7p-crumb' }, h('span', null, brandName || c.brand || ''), fmt ? [h('span', { 'aria-hidden': 'true' }, '/'), h('span', null, fmt)] : null, mark(c, today)),
      ta);
  }
  function fields(s, c) {
    const rows = panelFields(s, c, { brandName });
    const names = [...new Set([...team, ...rows.filter(r => r.key === 'owner').map(r => r.value)].filter(Boolean))];
    const dl = h('dl', { class: 'b7p-fields' });
    for (const r of rows) {
      let val;
      if (r.key === 'status') val = h('span', { class: 'b7-status' }, h('i', { class: 'b7-dot ' + c.board, 'aria-hidden': 'true' }), r.value);
      else if (!canWrite || !r.edit) val = h('span', { class: 'ro' }, r.key === 'due' || r.key === 'launch' ? (shortDay(r.value) || 'No date') : r.value || 'Not set');
      else if (r.edit === 'owner') {
        val = [face(r.value, photos, 24), select({ label: 'Owner', value: r.value, options: [{ value: '', label: 'Nobody yet' }, ...names.map(n => ({ value: n, label: n }))], size: 'sm',
          onChange: v => run(null, 'prod.field', { id, owner: v }, v ? v + ' has it now.' : 'Nobody has it now.') })];
      } else if (r.edit === 'format') {
        val = select({ label: 'Type', value: FORMATS.includes(r.value) ? r.value : '', placeholder: 'Pick a type', options: FORMATS.map(f => ({ value: f, label: f })), size: 'sm',
          onChange: v => run(null, 'prod.field', { id, format: v }, 'Type set to ' + v + '.') });
      } else {
        const key = r.edit;
        const inp = h('input', { type: 'date', class: 'b7p-date', value: r.value || '', 'aria-label': r.label });
        inp.addEventListener('change', () => { if (inp.value !== (r.value || '')) run(null, 'prod.field', { id, [key]: inp.value }, inp.value ? r.label + ' ' + shortDay(inp.value) + '.' : r.label + ' cleared.'); });
        val = [inp, r.key === 'due' && isLate(c) ? statusDot('bad', 'Late') : null];
      }
      dl.append(h('dt', null, ic(ICON[r.key] || 'info'), r.label), h('dd', null, val));
    }
    return dl;
  }

  /* ---------- ads and files ---------- */
  function adsBlock(s) {
    const ads = s.ads || [];
    const sec = h('section', { id: 'b7p-ads', 'aria-label': 'Ads and files' }, h('h3', null, 'Ads and files', ads.length ? h('span', { class: 'n' }, String(ads.length)) : null));
    if (!ads.length) { sec.append(h('p', { class: 'b7p-quiet' }, 'No ads uploaded yet. Update opens the card in the current app to upload one.')); return sec; }
    st.ad = Math.min(st.ad, ads.length - 1);
    sec.append(h('div', { class: 'b7p-files', role: 'group', 'aria-label': 'Ads on this card' }, ads.map((a, i) => {
      const f = fileOf(s, a) || {}, t = adState(a);
      const b = h('button', { type: 'button', class: 'b7p-file', 'aria-pressed': String(i === st.ad), 'aria-label': 'Ad ' + a.ad + ', ' + t[1] },
        thumb({ src: f.thumb || (f.video ? null : f.url), art: f.art, video: !!f.video, alt: 'Ad ' + a.ad }),
        h('span', { class: 'cap' }, h('b', null, a.ad || String(i + 1)), statusDot(t[0], t[1])));
      b.addEventListener('click', () => { st.ad = i; st.asking = null; paint(); });
      return b;
    })));
    const ad = ads[st.ad], f = fileOf(s, ad) || {};
    const lines = briefLines(s.brief && s.brief.html);
    const word = (label, re) => { const t = lineOf(lines, re); return t ? h('div', { class: 'row' }, h('span', { class: 'b7p-quiet', style: { minWidth: '72px' } }, label), h('span', null, t)) : null; };
    sec.append(h('div', { class: 'b7p-ad' },
      h('div', { class: 'row' }, h('b', null, 'Ad ' + (ad.ad || '')), h('span', { class: 'b7p-quiet' }, 'Version ' + (ad.version || 1) + (ad.versions > 1 ? ' of ' + ad.versions : '') + (f.created_at ? ', ' + relativeTime(f.created_at) : '') + (f.name ? ' · ' + f.name : ''))),
      word('Headline', /headline/i), word('Text', /^(text|primary|copy)/i),
      canWrite ? adActs(s, ad) : null));
    return sec;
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
      return h('div', { style: { display: 'grid', gap: '8px' } }, ta, h('div', { class: 'row' }, sendB, button('Cancel', { kind: 'ghost', size: 'sm', onClick: () => { st.asking = null; paint(); } })));
    }
    if (ad.status === 'review' || !ad.status) {
      const ok = button('Approve', { kind: 'primary', size: 'sm', icon: 'check', onClick: async () => {
        if (s.card.needs_client && !(await confirm({ title: 'Approve for the client?', text: 'It is waiting on the client. Approving here answers for them.', yes: 'Approve' }))) return;
        run(ok, 'prod.decide', { id, file_id: ad.file_id, ok: true, reset: false, body: '' }, r => (r && r.all_approved ? 'Every ad is approved. The card moved to Ready.' : 'Approved.'));
      } });
      return h('div', { class: 'row' }, ok, button('Ask for changes', { size: 'sm', onClick: () => { st.asking = ad.file_id; paint(); } }));
    }
    const again = button('Open for review again', { size: 'sm', onClick: () => run(again, 'prod.decide', { id, file_id: ad.file_id, ok: false, reset: true, body: '' }, 'Open for review again.') });
    return h('div', { class: 'row' }, again);
  }

  /* ---------- brief and links ---------- */
  function briefBlock(s) {
    const lines = briefShown(briefLines(s.brief && s.brief.html), (s.ads || []).length > 0);
    return h('section', { 'aria-label': 'Brief' }, h('h3', null, 'Brief'),
      lines.length ? h('dl', { class: 'b7p-brief' }, lines.map(l => [h('dt', null, l.label || ''), h('dd', null, l.text)])) : h('p', { class: 'b7p-quiet' }, 'No brief written yet.'));
  }
  function linksBlock(s, c) {
    const links = cardLinks(s, c);
    return h('section', { 'aria-label': 'Links' }, h('h3', null, 'Links'),
      h('div', { class: 'b7p-links' }, links.map(l => h('a', { class: 'b7p-link', href: l.url, target: '_blank', rel: 'noopener' }, ic('link'), l.label)),
        h('a', { class: 'b7p-link', href: oldCardLink(act, id), target: '_blank', rel: 'noopener' }, ic('external'), 'Card in the current app')));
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
    return h('div', { class: 'b7p-c' + (x.kind === 'system' ? ' sys' : '') + (reply ? ' reply' : '') },
      avatar({ name: x.who || 'Someone', photo: photos[x.who] || null }, { size: reply ? 22 : 28 }),
      h('div', null,
        h('div', { class: 'h' }, h('b', null, x.who || 'Someone'), VERB[x.kind] && !reply ? h('span', { class: 'b7p-quiet' }, VERB[x.kind]) : null,
          x.created_at ? h('time', { datetime: x.created_at }, relativeTime(x.created_at)) : null,
          x.kind === 'change_request' ? statusDot(x.fixed ? 'good' : 'warn', x.fixed ? 'Fixed' : 'Open') : null),
        x.body ? h('p', null, withMentions(x.body)) : null,
        x.replies && x.replies.length ? h('div', { class: 'b7p-replies', role: 'group', 'aria-label': x.replies.length + ' replies' }, x.replies.map(r => comment(r, true))) : null));
  }
  function activity(s) {
    const all = threads(s.comments || []);
    const n = (s.comments || []).length;
    const feed = h('div', { class: 'b7p-feed' }, all.length ? all.slice(-30).map(x => comment(x)) : h('p', { class: 'b7p-quiet' }, 'No comments yet. Start the thread below.'));
    return h('section', { class: 'b7p-act', 'aria-label': 'Activity' }, h('h3', null, 'Activity', n ? h('span', { class: 'n' }, String(n)) : null), feed, canWrite ? composer() : null);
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
        const b = h('button', { type: 'button', role: 'option', class: i === act0 ? 'act' : '', 'aria-selected': String(i === act0) }, avatar({ name: n, photo: photos[n] || null }, { size: 20 }), n);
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
      const text = ta.value.trim();
      if (!text) { ta.focus(); toast('Write the comment first.'); return; }
      st.note = ''; st.feedEnd = true;
      const r = await run(post, 'prod.comment', { id, body: text }, x => commentWords(x, text).replace('Note added', 'Comment added'));
      if (!r) { st.note = text; paint(); }
    } });
    return h('div', { class: 'b7p-compose' }, pick, ta, h('div', { class: 'row' }, h('span', { class: 'hint' }, '@name sends them a Slack message'), h('span', { style: { flex: '1' } }), post));
  }

  function body(s) {
    const c = { ...card, ...s.card };
    return [bar(s, c), h('div', { class: 'b7p-cols' },
      h('div', { class: 'b7p-main' }, head(s, c), fields(s, c), adsBlock(s), briefBlock(s), linksBlock(s, c),
        !canWrite ? h('p', { class: 'b7p-quiet' }, 'You can look here. Changes are made by the team.') : null),
      h('aside', { class: 'b7p-side' }, activity(s)))];
  }
  return sh;
}
