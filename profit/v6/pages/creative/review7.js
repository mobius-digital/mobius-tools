/* Production card v4 (2026-12-16): the review screen and the references lightbox, both full screen over the card.
   Cole approved the clickable prototype (card 483); this is that screen on the real data.
     openReview7({ sheet, card, ad, canWrite, today, write, reread, upload })
       tabs per ad (a dot for approved or sent back), compare (just the ad / next to its layout inspo / next to the version
       before), click the picture = pin a note, drag = a box note, the side panel (what it should say, the brief rules,
       the notes with Resolve, the versions), the footer ("N of M decided", Ask for changes (N), Approve), keys A and C,
       arrows between ads, Escape closes (a note being written first).
       Writes: prod.comment { id, body, file_id, shape } (the worker's shape_json, 0 to 1 of the picture), prod.fixed
       { comment_id }, prod.decide { id, file_id, ok, reset: false, body }.
     openLightbox7(items, key, { canDelete, onDelete })   one reference big: arrows, Escape, Open the link, Delete.
     priorityMark(p)   the neutral 3-bar mark for High, Medium, Low (never red). */

import { h, ic, swap, toast, confirm, button } from '../../kit.js';
import { btn } from '../../kit/v7.js';
import { adRows, notesFor, decided, changesBody, shapeOf, versionsOf, refsOf, metaOf } from './board7-model.js';

/** Three bars, filled up to the priority: High 3, Medium 2, Low 1. Ink, never a warning color. */
export function priorityMark(p) {
  const n = { High: 3, Medium: 2, Low: 1 }[p] || 0;
  const el = h('span', { class: 'c4-pri', 'aria-hidden': 'true' });
  for (let i = 0; i < 3; i++) el.append(h('i', { class: i < n ? 'on' : '', style: { height: (5 + i * 4) + 'px' } }));
  return el;
}

/* Escape belongs to the top layer: while one of these is open, the card's own sheet never sees the key. */
function trapKeys(onKey) {
  const k = e => { onKey(e); if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); } };
  document.addEventListener('keydown', k, true);
  return () => document.removeEventListener('keydown', k, true);
}
const back = el => { if (el && el.focus && document.contains(el)) el.focus({ preventScroll: true }); };

/** A picture to look at: the file's big view, else the sample's drawn block with its words. */
function picture(f, alt) {
  if (!f) return h('div', { class: 'c4-art' }, h('span', null, 'Not made yet'));
  const src = f.view || f.url || f.thumb;
  if (f.video && f.url) return h('video', { src: f.url, poster: f.thumb || null, controls: '', playsinline: '', preload: 'metadata', 'aria-label': alt });
  if (src) return h('img', { src, alt, draggable: 'false', referrerpolicy: 'no-referrer' });
  return h('div', { class: 'c4-art', style: f.art && f.art.bg ? { background: f.art.bg } : null, role: 'img', 'aria-label': alt }, h('span', null, (f.art && f.art.text) || alt));
}

export function openLightbox7(items = [], key, { canDelete = () => false, onDelete } = {}) {
  if (!items.length) return null;
  let i = Math.max(0, items.findIndex(x => x.key === key));
  const from = document.activeElement;
  const root = h('div', { class: 'c4-lb', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Inspo and photos' });
  const close = () => { off(); root.remove(); back(from); };
  const go = n => { if (n >= 0 && n < items.length) { i = n; draw(); } };
  const draw = () => {
    const it = items[i];
    const x = h('button', { type: 'button', class: 'c4-x', 'aria-label': 'Close' }, ic('close'));
    x.addEventListener('click', close);
    const prev = h('button', { type: 'button', class: 'c4-ar', 'aria-label': 'Previous', disabled: i ? null : '' }, ic('chevron-left'));
    const next = h('button', { type: 'button', class: 'c4-ar', 'aria-label': 'Next', disabled: i < items.length - 1 ? null : '' }, ic('chevron-right'));
    prev.addEventListener('click', () => go(i - 1)); next.addEventListener('click', () => go(i + 1));
    /* Delete sits at the bottom left, away from Close, and asks first (the toast after it still has Undo) */
    const del = canDelete(it) ? button('Delete this reference', { kind: 'danger', size: 'sm', onClick: async () => {
      close();
      if (await confirm({ title: 'Delete ' + it.title + '?', text: 'It leaves Inspo and photos. You can undo it for a few seconds.', yes: 'Delete', tone: 'bad' })) onDelete && onDelete(it);
    } }) : null;
    swap(root,
      h('div', { class: 'c4-lbt' }, h('div', { class: 't' }, h('b', null, it.title), h('span', null, it.kind === 'inspo' ? 'Layout inspo. Copy the layout only, in the brand colors.' : it.sub || 'Photo to use')),
        del ? null : h('span', { class: 'ct' }, (i + 1) + ' of ' + items.length),
        it.link ? h('a', { class: 'l7-btn quiet', href: it.link, target: '_blank', rel: 'noopener' }, 'Open the link', ic('external')) : null, x),
      h('div', { class: 'c4-lbs' }, prev, h('figure', null, picture(it.file || { view: it.src }, it.title)), next),
      del ? h('div', { class: 'c4-lbf' }, h('span', { class: 'ct' }, (i + 1) + ' of ' + items.length), del) : null);
    x.focus({ preventScroll: true });
  };
  root.addEventListener('click', e => { if (e.target === root || e.target.classList.contains('c4-lbs')) close(); });
  const off = trapKeys(e => { if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') go(i + 1); else if (e.key === 'ArrowLeft') go(i - 1); });
  document.body.append(root);
  draw();
  return { close };
}

export function openReview7({ sheet, card = {}, ad, canWrite = false, write, reread, upload } = {}) {
  const S = () => sheet() || {};
  const made = () => adRows(S(), card).filter(r => r.made);
  if (!made().length) { toast('Nothing to review yet. Upload the first version.'); return null; }
  const R = { ad: made().some(r => r.ad === ad) ? ad : made()[0].ad, ver: null, pop: null, hi: null, cmp: 'none', busy: false };
  const from = document.activeElement;
  const root = h('div', { class: 'c4-rv', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Review ads' });
  let drag = null;
  const close = () => { off(); root.remove(); back(from); };
  const row = () => made().find(r => r.ad === R.ad) || made()[0];
  const idx = () => made().findIndex(r => r.ad === row().ad);
  const go = n => { const m = made(); if (n >= 0 && n < m.length) { R.ad = m[n].ad; R.ver = null; R.pop = null; R.hi = null; draw(); } };
  const nextUndecided = () => { const m = made(), i = idx(); for (let k = 1; k <= m.length; k++) { const r = m[(i + k) % m.length]; if (r.status === 'review') return r.ad; } return null; };
  /* messages on this screen sit in the action bar, on the left, never over the ad */
  let msgTimer = 0;
  function say(text, tone = '') {
    clearTimeout(msgTimer);
    R.msg = { text, tone };
    if (tone !== 'bad') msgTimer = setTimeout(() => { R.msg = null; if (document.contains(root)) draw(); }, 4000);
    if (document.contains(root)) draw();
  }
  async function act(name, body, ok, after) {
    if (R.busy) return null;
    R.busy = true; draw();
    try {
      const res = await write(name, body);
      if (res && res.error) throw new Error(res.error);
      await reread();
      if (ok) say(typeof ok === 'function' ? ok(res) : ok, 'good');
      if (after) after(res);
      return res;
    } catch (e) { say(String((e && e.message) || 'That did not save. Try again.'), 'bad'); return null; }
    finally { R.busy = false; if (document.contains(root)) draw(); }
  }

  function draw() {
    const s = S(), r = row();
    if (!r) { close(); return; }
    const vs = versionsOf(s, r.upload);
    const f = (R.ver && vs.find(v => v.id === R.ver)) || r.file || vs[0];
    const prevF = vs.find(v => (v.version || 1) === (f.version || 1) - 1) || null;
    const refs = refsOf(s, card).filter(x => x.kind === 'inspo' && x.ad === r.ad && x.src);
    const insp = refs[0] || null;
    const opts = [['none', 'Just the ad'], insp ? ['insp', 'Next to inspo'] : null, prevF ? ['prev', 'Next to v' + prevF.version] : null].filter(Boolean);
    const mode = opts.some(o => o[0] === R.cmp) ? R.cmp : 'none';
    const notes = notesFor(s, r.ad);
    const onThis = notes.filter(n => n.file_id === f.id);
    const meta = metaOf(s, card);
    const dec = decided(made());
    const c = { ...card, ...(s.card || {}) };

    /* top: the card, the ad, a tab per ad with its decision dot */
    const x = h('button', { type: 'button', class: 'c4-x', id: 'c4-rvx', 'aria-label': 'Close review' }, ic('close'));
    x.addEventListener('click', close);
    const tabs = h('div', { class: 'c4-tabs', role: 'tablist', 'aria-label': 'Ads' }, made().map((m, j) => {
      const b = h('button', { type: 'button', role: 'tab', 'aria-selected': String(m.ad === r.ad), 'aria-label': m.label + ', ' + (m.status === 'approved' ? 'approved' : m.status === 'changes' ? 'changes asked' : 'to review') },
        h('i', { class: m.status === 'approved' ? 'ok' : m.status === 'changes' ? 'ch' : '', 'aria-hidden': 'true' }), String(m.label).replace('Ad ', ''));
      b.addEventListener('click', () => go(j));
      return b;
    }));
    const top = h('div', { class: 'c4-rvtop' }, h('div', { class: 't' }, h('b', null, c.title || 'Card'), h('span', null, r.label)), tabs, x);

    /* the stage: the picture with its pins and boxes; a second picture to compare */
    const canvas = h('div', { class: 'c4-cv' + (canWrite ? ' can' : ''), id: 'c4-cv' }, picture(f, r.label + ', version ' + (f.version || 1)));
    for (const n of onThis) canvas.append(...marks(n));
    if (R.pop) canvas.append(...popEl(r, f, notes.length + 1));
    const fig = h('figure', { class: 'c4-fig' }, canvas, mode !== 'none' ? h('figcaption', null, r.label + ', v' + (f.version || 1)) : null);
    let other = null;
    if (mode === 'insp') other = h('figure', { class: 'c4-fig' }, h('div', { class: 'c4-cv' }, picture(insp.file || { view: insp.src }, 'Layout inspo')), h('figcaption', null, 'Inspo: ' + insp.sub));
    if (mode === 'prev') {
      const pv = h('div', { class: 'c4-cv' }, picture(prevF, 'Version ' + prevF.version));
      for (const n of notes.filter(n => n.file_id === prevF.id)) pv.append(...marks(n, true));
      other = h('figure', { class: 'c4-fig' }, pv, h('figcaption', null, 'v' + prevF.version + ', before'));
    }
    const cmp = opts.length > 1 ? h('div', { class: 'c4-cmp', role: 'group', 'aria-label': 'Compare' }, opts.map(([k, l]) => {
      const b = h('button', { type: 'button', 'aria-pressed': String(mode === k) }, l);
      b.addEventListener('click', () => { R.cmp = k; R.pop = null; draw(); });
      return b;
    })) : null;
    const stage = h('div', { class: 'c4-stage' }, cmp, h('div', { class: 'c4-pair' + (other ? ' two' : '') }, fig, other));

    /* the side: what it should say, the rules, the notes, the versions */
    const sp = r.spec || {};
    const kv = (k, v) => (v ? h('div', null, h('b', null, k), h('span', null, v)) : null);
    const noteEls = notes.length ? notes.map(n => {
      const el = h('div', { class: 'c4-note' + (n.fixed ? ' done' : '') + (R.hi === n.id ? ' hi' : ''), tabindex: '0', role: 'button', 'aria-label': 'Note ' + n.num + ': ' + (n.body || '') },
        h('span', { class: 'c4-pn' + (n.fixed ? ' f' : '') }, String(n.num)),
        h('div', { class: 'nb' }, n.body || '', h('small', null, (n.who || 'Someone') + ' on v' + n.v + (n.fixed ? ', fixed' + (n.fixed_by ? ' by ' + n.fixed_by : '') : ''))),
        canWrite && !n.fixed ? (() => { const b = btn('Resolve', { kind: 'quiet', onClick: () => act('prod.fixed', { comment_id: n.id }, 'Note ' + n.num + ' resolved.') }); b.addEventListener('click', e => e.stopPropagation()); return b; })() : null);
      const pick = () => { R.hi = n.id; const v = (versionsOf(S(), r.upload).find(z => z.id === n.file_id)); if (v) R.ver = v.id; draw(); };
      el.addEventListener('click', pick);
      el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
      return el;
    }) : [h('p', { class: 'c4-hint' }, canWrite ? 'Click the ad to pin a note, or drag to mark an area.' : 'No notes on this ad.')];
    const vers = vs.length > 1 || canWrite ? h('div', { class: 'c4-vers' }, vs.slice().reverse().map(v => {
      const b = h('button', { type: 'button', 'aria-pressed': String(v.id === f.id) }, 'v' + (v.version || 1));
      b.addEventListener('click', () => { R.ver = v.id; R.pop = null; draw(); });
      return b;
    }), canWrite && upload ? (() => {
      const input = h('input', { type: 'file', accept: 'image/*,video/*', class: 'c4-filein', tabindex: '-1', 'aria-hidden': 'true' });
      input.addEventListener('change', async () => { const file = (input.files || [])[0]; input.value = ''; if (file) { await upload(file, r.ad); R.ver = null; draw(); } });
      const b = h('button', { type: 'button', class: 'add' }, ic('arrow-up'), 'Upload v' + ((vs[0] && vs[0].version || 0) + 1));
      b.addEventListener('click', () => input.click());
      return [b, input];
    })() : null) : null;
    const side = h('aside', { class: 'c4-side', 'aria-label': 'About ' + r.label },
      h('section', null, h('h5', null, 'What it should say'), h('div', { class: 'c4-say' }, kv('Headline', r.head), kv('Sub', sp.sub), kv('Button', sp.cta), kv('On it', sp.els),
        !(r.head || sp.sub || sp.cta || sp.els) ? h('p', { class: 'c4-hint' }, 'No copy in the brief for this ad.') : null)),
      meta.rules.length ? h('section', null, h('h5', null, 'Brief rules'), h('ul', { class: 'c4-rl' }, meta.rules.map(x => h('li', null, x)))) : null,
      h('section', null, h('h5', null, 'Notes on ' + r.label + (notes.length ? ', ' + notes.filter(n => !n.fixed).length + ' open' : '')), ...noteEls),
      vers ? h('section', null, h('h5', null, 'Versions'), vers) : null);

    /* the footer: where the review stands and the two decisions */
    const prev = h('button', { type: 'button', class: 'c4-ar', 'aria-label': 'Previous ad', disabled: idx() > 0 ? null : '' }, ic('chevron-left'));
    const next = h('button', { type: 'button', class: 'c4-ar', 'aria-label': 'Next ad', disabled: idx() < made().length - 1 ? null : '' }, ic('chevron-right'));
    prev.addEventListener('click', () => go(idx() - 1)); next.addEventListener('click', () => go(idx() + 1));
    const openN = notes.filter(n => !n.fixed).length;
    let acts = [];
    if (canWrite) {
      const ask = btn('Ask for changes' + (openN ? ' (' + openN + ')' : ''), { disabled: !openN, onClick: () => askChanges() });
      ask.dataset.act = 'changes'; ask.title = openN ? 'Sends the open notes back to the maker' : 'Pin a note first';
      ask.append(h('kbd', { class: 'c4-kbd', 'aria-hidden': 'true' }, 'C'));
      const yes = btn(r.status === 'approved' ? 'Approved' : 'Approve', { kind: r.status === 'approved' ? 'quiet' : 'yes', icon: r.status === 'approved' ? 'check' : null, disabled: r.status === 'approved', onClick: () => approve() });
      if (R.busy) { yes.setAttribute('aria-busy', 'true'); ask.setAttribute('aria-busy', 'true'); }
      yes.dataset.act = 'approve';
      yes.append(h('kbd', { class: 'c4-kbd', 'aria-hidden': 'true' }, 'A'));
      acts = [ask, yes];
    }
    const foot = h('div', { class: 'c4-foot' }, prev,
      h('div', { class: 'st', role: 'status' }, R.msg ? h('span', { class: 'c4-msg ' + (R.msg.tone || '') }, R.msg.tone === 'bad' ? ic('alert') : R.msg.tone === 'good' ? ic('check') : null, R.msg.text) : [h('b', null, dec.done + ' of ' + dec.of), ' decided', dec.done === dec.of ? '. All done.' : '']), ...acts, next);

    swap(root, top, h('div', { class: 'c4-rvb' }, stage, side), foot);
    { const ft = root.querySelector('.c4-foot'); if (ft) document.documentElement.style.setProperty('--c4-foot-h', Math.round(ft.getBoundingClientRect().height) + 'px'); }
    if (R.pop) { const t = root.querySelector('#c4-popt'); if (t) t.focus({ preventScroll: true }); }
  }

  /* pins and boxes: stored 0 to 1 of the picture, drawn in percent so a resized picture lines up */
  function marks(n, still = false) {
    const sh = n.shape;
    if (!sh || (sh.tool !== 'pin' && sh.tool !== 'box')) return [];
    const pct = v => (v * 100).toFixed(2) + '%';
    const out = [];
    if (sh.tool === 'box') out.push(h('div', { class: 'c4-box' + (n.fixed ? ' f' : '') + (R.hi === n.id ? ' hi' : ''), style: { left: pct(sh.x), top: pct(sh.y), width: pct(sh.w), height: pct(sh.h) } }));
    const pin = h(still ? 'span' : 'button', { type: still ? null : 'button', class: 'c4-pin' + (n.fixed ? ' f' : '') + (R.hi === n.id ? ' hi' : ''), style: { left: pct(sh.x), top: pct(sh.y) }, 'aria-label': still ? null : 'Note ' + n.num + ': ' + (n.body || '') }, String(n.num));
    if (!still) pin.addEventListener('click', e => { e.stopPropagation(); R.hi = n.id; R.pop = null; draw(); });
    out.push(pin);
    return out;
  }
  function popEl(r, f, num) {
    const p = R.pop, pct = v => (v * 100).toFixed(2) + '%';
    const right = p.x > 0.58, low = (p.y + (p.h || 0)) > 0.62;
    const ta = h('textarea', { id: 'c4-popt', rows: '3', placeholder: 'What should change here?', 'aria-label': 'Note' });
    const cancel = btn('Cancel', { kind: 'quiet', onClick: () => { R.pop = null; draw(); } });
    const ok = btn('Pin note', { kind: 'yes', onClick: () => pinIt(r, f, ta.value) });
    ta.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); pinIt(r, f, ta.value); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); R.pop = null; draw(); }
    });
    const pop = h('div', { class: 'c4-pop', style: { [right ? 'right' : 'left']: right ? pct(Math.max(0.02, 1 - p.x - (p.w || 0))) : pct(p.x + (p.w ? 0 : 0.03)), [low ? 'bottom' : 'top']: low ? pct(1 - p.y + 0.03) : pct(p.y + (p.h || 0) + 0.015) } },
      ta, h('div', { class: 'r' }, h('small', null, 'Enter to pin'), cancel, ok));
    pop.addEventListener('pointerdown', e => e.stopPropagation());
    return [p.w ? h('div', { class: 'c4-box tmp', style: { left: pct(p.x), top: pct(p.y), width: pct(p.w), height: pct(p.h) } }) : null,
      h('span', { class: 'c4-pin new', style: { left: pct(p.x), top: pct(p.y) }, 'aria-hidden': 'true' }, String(num)), pop].filter(Boolean);
  }
  function pinIt(r, f, text) {
    const v = String(text || '').trim();
    if (!v) { const t = root.querySelector('#c4-popt'); if (t) t.focus(); return; }
    const shape = shapeOf(R.pop);
    R.pop = null;
    act('prod.comment', { id: card.id, body: v, file_id: f.id, shape }, 'Note pinned.', res => { if (res && res.id) R.hi = res.id; });
  }
  function approve() {
    const r = row();
    if (!r || r.status === 'approved' || !r.upload) return;
    act('prod.decide', { id: card.id, file_id: r.upload.file_id, ok: true, reset: false, body: '' },
      res => (res && res.all_approved ? 'Every ad is approved. The card moved to Ready.' : r.label + ' approved.'),
      () => { const n = nextUndecided(); if (n) { R.ad = n; R.ver = null; R.hi = null; } });
  }
  function askChanges() {
    const r = row();
    if (!r || !r.upload) return;
    const notes = notesFor(S(), r.ad);
    if (!notes.some(n => !n.fixed)) { say('Pin a note first: click the ad where it should change.'); return; }
    act('prod.decide', { id: card.id, file_id: r.upload.file_id, ok: false, reset: false, body: changesBody(r, notes) }, 'Changes asked on ' + r.label + '. The card moved to Making.',
      () => { const n = nextUndecided(); if (n) { R.ad = n; R.ver = null; R.hi = null; } });
  }

  /* click = a pin, drag = a box; a press on a pin, a note or the open note box is not a new note */
  root.addEventListener('pointerdown', e => {
    const cv = e.target.closest('#c4-cv');
    if (!cv || !canWrite || e.button || e.target.closest('button,.c4-pop,video')) return;
    if (R.pop) { R.pop = null; draw(); return; }
    const pic = cv.querySelector('img,.c4-art') || cv;
    drag = { r: pic.getBoundingClientRect(), x0: e.clientX, y0: e.clientY, box: null };
    e.preventDefault();
  });
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const onMove = e => {
    if (!drag) return;
    const { r, x0, y0 } = drag;
    if (!drag.box && Math.abs(e.clientX - x0) + Math.abs(e.clientY - y0) < 10) return;
    if (!drag.box) { drag.box = h('div', { class: 'c4-box tmp' }); const cv = root.querySelector('#c4-cv'); if (cv) cv.append(drag.box); }
    const X = cl(e.clientX, r.left, r.right), Y = cl(e.clientY, r.top, r.bottom), X0 = cl(x0, r.left, r.right), Y0 = cl(y0, r.top, r.bottom);
    Object.assign(drag.box.style, { left: ((Math.min(X, X0) - r.left) / r.width * 100) + '%', top: ((Math.min(Y, Y0) - r.top) / r.height * 100) + '%', width: (Math.abs(X - X0) / r.width * 100) + '%', height: (Math.abs(Y - Y0) / r.height * 100) + '%' });
  };
  const onUp = e => {
    if (!drag) return;
    const d = drag; drag = null;
    const { r } = d;
    if (d.box) {
      const X = cl(e.clientX, r.left, r.right), Y = cl(e.clientY, r.top, r.bottom), X0 = cl(d.x0, r.left, r.right), Y0 = cl(d.y0, r.top, r.bottom);
      R.pop = { x: (Math.min(X, X0) - r.left) / r.width, y: (Math.min(Y, Y0) - r.top) / r.height, w: Math.abs(X - X0) / r.width, h: Math.abs(Y - Y0) / r.height };
    } else {
      if (d.x0 < r.left || d.x0 > r.right || d.y0 < r.top || d.y0 > r.bottom) return;
      R.pop = { x: (d.x0 - r.left) / r.width, y: (d.y0 - r.top) / r.height };
    }
    draw();
  };
  addEventListener('pointermove', onMove);
  addEventListener('pointerup', onUp);
  const offKeys = trapKeys(e => {
    const typing = /INPUT|TEXTAREA/.test((e.target && e.target.tagName) || '');
    if (e.key === 'Escape') { if (R.pop) { R.pop = null; draw(); } else close(); return; }
    if (typing) return;
    if (e.key === 'ArrowRight') go(idx() + 1);
    else if (e.key === 'ArrowLeft') go(idx() - 1);
    else if (canWrite && (e.key === 'a' || e.key === 'A') && !e.metaKey && !e.ctrlKey) { const b = root.querySelector('[data-act=approve]'); if (b && !b.disabled) b.click(); }
    else if (canWrite && (e.key === 'c' || e.key === 'C') && !e.metaKey && !e.ctrlKey) { const b = root.querySelector('[data-act=changes]'); if (b && !b.disabled) b.click(); }
  });
  const off = () => { offKeys(); removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp); };
  document.body.append(root);
  draw();
  const x = root.querySelector('#c4-rvx'); if (x) x.focus({ preventScroll: true });
  return { close };
}
