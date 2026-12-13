/* The card's review link (profit/v6/review.html, 2026-12-13): what a client opens from Share on a production card. No
   sign in: the link's token is the key (account-health prodwork.js handleReviewLink, GET /api/review/<token> for the
   card, its brief, the ads and their versions, the notes and the AI pictures). It replaces the old page at
   profit/review.html, which now forwards here with the same address, so every link already sent lands on this look.
   What it does, the same as the old page:
     Pictures for your OK   the AI pictures sent to the client: Approve / Fix (with a note) / Shoot it, one tap each
                            (review.pic); a decided one shows who and when, and Change opens the buttons again.
     The ads                every ad as a tile (the newest version, or a carousel's first card), Approve / Ask for
                            changes (review.decide) once the team has asked for the client's OK; Change reopens one.
                            The tile opens the full screen viewer (../review-ui.js, the same one the team uses) to
                            look full size, flip versions and draw notes (review.note).
     The brief              the card's brief, rebuilt from a short list of safe tags (never set as raw markup).
   Every write is a write.js name (review.note, review.decide, review.pic) with the token as `id` (it rides in the
   path only) and the reviewer's name, asked once on this device (localStorage rv_name, the old page's key).
   This file never imports session.js, router.js or shell.js (tests/reviewpublic.mjs). ?sample=1 is a Northlake Golf
   card from sample.js, answered in memory. */

import { h, ic } from '../../kit/v7-dom.js';
import { btn, toast7 } from '../../kit/v7.js';
import { readNoStore, isSample, ApiError } from '../../data.js';
import { write, setWriter } from '../../write.js';
import { ORG_NAME } from '../../config.js';
import { sampleDoc, sampleWrite, SAMPLE_TOKEN } from './sample.js';

export const TOKEN_RE = /^[a-f0-9]{32}$/;
export const BAD_LINK = 'The link is not complete. Copy the whole link from the message.';
export const OFF_LINK = 'This review link was turned off. Ask ' + ORG_NAME + ' for a new one.';
export const NET_ERROR = 'The review could not load. Check your connection and try again.';
const NAME_KEY = 'rv_name';

/* ---------- pure parts (node tests) ---------- */
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** 'Dec 13' from a date or a worker time ('2026-12-13 13:53:43', UTC) */
export function shortDay(iso) {
  if (!iso) return '';
  const s = String(iso);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return MON[+s.slice(5, 7) - 1] + ' ' + +s.slice(8, 10);
  const d = new Date(/Z|[+-]\d\d:?\d\d$/.test(s) ? s : s.replace(' ', 'T') + 'Z');
  return isNaN(d) ? '' : MON[d.getMonth()] + ' ' + d.getDate();
}
/** a picture address the page may show: https, a data: picture (the sample world), or a local worker on this machine */
export function safeSrc(u) {
  const s = typeof u === 'string' ? u.trim() : '';
  if (/^https:\/\//i.test(s) || /^data:image\//i.test(s) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(s)) return s;
  return null;
}
const safeHref = u => (/^https?:\/\//i.test(String(u || '').trim()) ? String(u).trim() : null);

/** The team asked for the client's OK on the ads (an ad call is open), else the ads are only for notes. */
export const canCall = card => !!(card && (card.needs_client === 'ad' || card.client_sent_at));

const AD_STATE = { review: ['warn', 'Waiting for you'], changes: ['bad', 'Changes asked'], approved: ['good', 'Approved'] };
const PIC_STATE = { client: ['warn', 'Waiting for you'], approved: ['good', 'Approved'], final: ['good', 'Approved'], fix: ['bad', 'Fix asked'], shoot: ['bad', 'Shoot it'] };

/** One ad's versions, oldest first. */
export const versionsOf = (doc, ad) => (doc.files || []).filter(f => (f.ad || '') === (ad || '')).sort((a, b) => (a.version || 0) - (b.version || 0));
/** A carousel ad's cards in swipe order. */
export const cardsOf = (doc, a) => (Array.isArray(a.cards) ? a.cards : []).map(c => { const f = (doc.files || []).find(x => x.id === c.file_id); return f && { ...f, card: c.k }; }).filter(Boolean);
const adLabel = ad => (ad ? 'Ad ' + ad : 'The ad');

/** What the full screen viewer takes (review-ui.js ReviewUI.open ads). */
export const viewerAds = doc => (doc.ads || []).map(a => (a.carousel
  ? { ad: a.ad, label: adLabel(a.ad) + ', carousel', status: a.status, by: a.by, carousel: true, files: cardsOf(doc, a) }
  : { ad: a.ad, label: adLabel(a.ad), status: a.status, by: a.by, files: versionsOf(doc, a.ad) }));

/** A note as the client reads it: links taken out (an approval made in Slack carries the thread's address). */
export const cleanNote = n => String(n || '').replace(/<?https?:\/\/[^\s>]+>?/gi, '').replace(/\s+/g, ' ').replace(/[\s:,.;-]+$/, '').trim();
const decidedWords = (word, by, at, note) => { const n = cleanNote(note); return word + (by ? ' by ' + by : '') + (at ? ', ' + shortDay(at) : '') + (n ? ': ' + n : ''); };

/**
 * The view the page prints, from a /api/review/<token> answer. reopened = picture ids the reviewer pressed Change on
 * (their buttons show again; nothing is written until they answer). Pure.
 */
export function reviewView(doc, { reopened = new Set() } = {}) {
  const d = doc && typeof doc === 'object' ? doc : {};
  const card = d.card || {};
  const call = canCall(card);
  const ads = (Array.isArray(d.ads) ? d.ads : []).map(a => {
    const cards = a.carousel ? cardsOf(d, a) : null, vs = versionsOf(d, a.ad), top = cards ? cards[0] : vs[vs.length - 1];
    if (!top) return null;
    const status = AD_STATE[a.status] ? a.status : 'review';
    const [tone, text] = call ? AD_STATE[status] : ['quiet', 'For your notes'];
    return { ad: a.ad || '', label: adLabel(a.ad), status, tone, text, fileId: a.file_id || top.id, topId: top.id,
      img: safeSrc(top.thumb || top.url), src: safeSrc(top.url), video: !!top.video, cards: cards ? cards.length : 0,
      versions: cards ? 1 : vs.length, notes: +a.notes || 0,
      decided: status === 'review' ? '' : decidedWords(status === 'approved' ? 'Approved' : 'Sent back', a.by, a.at) };
  }).filter(Boolean);
  const count = st => ads.filter(a => a.status === st).length;
  const pics = (Array.isArray(d.pics) ? d.pics : []).map(p => {
    const f = p.file || {};
    const status = reopened.has(p.id) ? 'client' : PIC_STATE[p.status] ? p.status : 'client';
    const [tone, text] = PIC_STATE[status];
    return { id: String(p.id), scene: p.scene || 'Picture', status, tone, text, open: status === 'client',
      canChange: status !== 'client' && status !== 'final', img: safeSrc(f.thumb || f.url), view: safeSrc(f.view || f.url),
      decided: status === 'client' ? '' : decidedWords(text, p.decided_by, p.decided_at, p.note) };
  });
  return {
    brand: card.brand || '', title: card.title || 'Your ads', num: card.num || '', launch: shortDay(card.launch_on), call,
    ads, counts: { approved: count('approved'), changes: count('changes'), review: count('review') },
    decided: count('approved') + count('changes'),
    pics, picsDone: pics.filter(p => !p.open).length, picWait: pics.some(p => p.open),
    brief: d.brief && typeof d.brief.html === 'string' ? d.brief.html : '',
    format: (d.brief && d.brief.format) || null,
  };
}

/* The bodies the three writes send (write.js takes `id`, the token, into the path). */
export const decideBody = (tok, name, fileId, { ok = false, reset = false, body = '' } = {}) => ({ id: tok, name, file_id: fileId, ok: !!ok, reset: !!reset, body });
export const picBody = (tok, name, picId, verdict, note = '') => ({ id: tok, name, pic_id: picId, verdict, note });
export const noteBody = (tok, name, fileId, body, shape, at, parentId) => ({ id: tok, name, file_id: fileId, body, shape, at, ...(parentId ? { parent_id: parentId } : {}) });

/** The brief's markup with the empty placeholders and blank lines taken out (the old page did the same). */
export const briefSource = html => String(html || '').replace(/<span data-ph>[\s\S]*?<\/span>/g, '').replace(/<p>(\s|&nbsp;|<br\s*\/?>)*<\/p>/gi, '').trim();

/** Read the card for this page's address. -> { doc, tok } or { gate: { title, text } }. */
export async function loadReview(qs, { reader = readNoStore } = {}) {
  if (qs.get('sample') === '1' || isSample()) return { doc: sampleDoc(), tok: SAMPLE_TOKEN, sample: true };
  const tok = String(qs.get('t') || '').trim();
  if (!TOKEN_RE.test(tok)) return { gate: { title: 'This link does not open', text: BAD_LINK } };
  try {
    return { doc: await reader('/api/review/' + tok, { worker: 'ah' }), tok };
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return { gate: { title: 'This link does not open', text: e.message && !/^HTTP /.test(e.message) ? e.message : OFF_LINK } };
    return { gate: { title: 'The review did not load', text: NET_ERROR } };
  }
}

/* ---------- the brief, rebuilt from safe tags ---------- */
const BLOCK = { P: 'p', DIV: 'p', H1: 'h3', H2: 'h3', H3: 'h4', H4: 'h4', H5: 'h4', H6: 'h4', UL: 'ul', OL: 'ol', LI: 'li', BLOCKQUOTE: 'blockquote' };
const INLINE = { STRONG: 'b', B: 'b', EM: 'i', I: 'i', U: 'u', S: 's', CODE: 'code' };
function cleanKids(node) {
  const out = [];
  for (const n of node.childNodes) {
    if (n.nodeType === 3) { if (n.nodeValue) out.push(document.createTextNode(n.nodeValue)); continue; }
    if (n.nodeType !== 1) continue;
    const tag = n.tagName;
    if (tag === 'BR') { out.push(h('br')); continue; }
    if (tag === 'IMG') { const src = safeSrc(n.getAttribute('src')); if (src) out.push(h('img', { src, alt: '', loading: 'lazy', decoding: 'async' })); continue; }
    if (tag === 'A') {
      const href = safeHref(n.getAttribute('href'));
      out.push(href ? h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, cleanKids(n)) : h('span', null, cleanKids(n)));
      continue;
    }
    if (/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|svg|SVG|TEMPLATE|NOSCRIPT|FORM|INPUT|BUTTON|SELECT|TEXTAREA)$/.test(tag)) continue;
    const t = BLOCK[tag] || INLINE[tag];
    out.push(t ? h(t, null, cleanKids(n)) : h('span', null, cleanKids(n)));
  }
  return out;
}
/** The brief as page nodes (DOMParser reads the markup without running anything; only the tags above come out). */
export function briefNodes(html) {
  const src = briefSource(html);
  if (!src || typeof DOMParser === 'undefined') return [];
  const docu = new DOMParser().parseFromString('<body>' + src + '</body>', 'text/html');
  return cleanKids(docu.body).filter(n => n.nodeType !== 3 || n.nodeValue.trim());
}

/* ---------- the page ---------- */
const loadName = () => { try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; } };
const saveName = v => { try { if (v) localStorage.setItem(NAME_KEY, v); else localStorage.removeItem(NAME_KEY); } catch { /* private mode */ } };
const why = e => String((e && e.message) || 'Something went wrong.').replace(/^HTTP \d+$/, 'Something went wrong. Try again.');

const statusPill = (tone, text) => h('span', { class: 'rp-st ' + tone }, h('i', { 'aria-hidden': 'true' }), text);

export function renderGate(root, title, text) {
  document.title = title;
  root.replaceChildren(h('div', { class: 'rp-gate' }, h('span', { class: 'rp-gate-i', 'aria-hidden': 'true' }, ic('link')), h('h1', null, title), h('p', null, text)));
}

/**
 * Draw the page and answer its buttons. doc = the /api/review answer; tok = the link's token; reader re-reads the card
 * after every write (the sample world reads its own copy).
 */
export function mountReview(root, { doc, tok, reread }) {
  const S = { doc, name: loadName(), nameErr: '', askAd: null, askPic: null, draft: '', busy: false, err: '', errAt: null, reopened: new Set(), focus: null };
  const lb = { open: false };

  async function refresh() { try { S.doc = await reread(); } catch { /* keep what is on screen; the next press reads again */ } }

  function needName() {
    if (S.name) return false;
    S.nameErr = 'Add your name first, so the team knows who answered.';
    S.focus = 'name'; paint();
    return true;
  }
  async function send(name, body, at, done) {
    S.busy = true; S.err = ''; S.errAt = null; paint();
    try {
      const r = await write(name, body);
      await refresh();
      done && done(r);
    } catch (e) { S.err = why(e); S.errAt = at; }
    S.busy = false; paint();
  }

  /* -- ads -- */
  function adActions(v, a) {
    if (!v.call) return null;
    const err = S.errAt === 'ad:' + a.fileId && S.err ? h('p', { class: 'rp-err', role: 'alert' }, S.err) : null;
    if (a.status === 'review' && S.askAd === a.fileId) {
      const ta = h('textarea', { class: 'rp-ta', rows: '3', 'data-focus': 'ask', placeholder: 'Make the product bigger, it gets lost', 'aria-label': 'What should change' });
      ta.value = S.draft;
      ta.addEventListener('input', () => { S.draft = ta.value; });
      const go = () => {
        const body = S.draft.trim();
        if (!body) { S.err = 'Say what should change.'; S.errAt = 'ad:' + a.fileId; S.focus = 'ask'; paint(); return; }
        send('review.decide', decideBody(tok, S.name, a.fileId, { ok: false, body }), 'ad:' + a.fileId, () => { S.askAd = null; S.draft = ''; toast7({ text: 'Sent to the team.' }); });
      };
      ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); go(); } });
      return h('div', { class: 'rp-ask' },
        h('label', { class: 'rp-lab' }, 'What should change?', ta),
        h('span', { class: 'rp-hint' }, 'Enter sends. Shift and Enter for a new line.'), err,
        h('div', { class: 'rp-acts end' },
          btn('Cancel', { onClick: () => { S.askAd = null; S.err = ''; paint(); } }),
          btn('Send', { kind: 'yes', disabled: S.busy, onClick: go })));
    }
    if (a.status === 'review') {
      return h('div', null, err, h('div', { class: 'rp-acts two' },
        btn('Approve', { kind: 'yes', icon: 'check', disabled: S.busy, onClick: () => {
          if (needName()) return;
          send('review.decide', decideBody(tok, S.name, a.fileId, { ok: true }), 'ad:' + a.fileId, r => toast7({ text: r && r.all_approved ? 'All approved. Thank you.' : 'Approved.' }));
        } }),
        btn('Ask for changes', { disabled: S.busy, onClick: () => { if (needName()) return; S.askAd = a.fileId; S.askPic = null; S.draft = ''; S.err = ''; S.focus = 'ask'; paint(); } })));
    }
    return h('div', null, err, h('div', { class: 'rp-done-row' }, h('span', { class: 'rp-quiet' }, a.decided),
      btn('Change', { disabled: S.busy, onClick: () => {
        if (needName()) return;
        send('review.decide', decideBody(tok, S.name, a.fileId, { reset: true }), 'ad:' + a.fileId);
      } })));
  }
  function adTile(v, a) {
    const media = a.video && a.src
      ? h('video', { src: a.src + '#t=0.5', muted: true, preload: 'metadata', playsinline: true, 'aria-hidden': 'true' })
      : a.img ? h('img', { src: a.img, alt: '', loading: 'lazy', decoding: 'async' }) : h('span', { class: 'rp-none' }, 'No picture yet');
    const open = h('button', { type: 'button', class: 'rp-media', 'aria-label': 'Open ' + a.label + ' full size' + (v.call ? ' to leave notes' : '') },
      media,
      h('span', { class: 'rp-tag tl' }, a.label),
      a.cards ? h('span', { class: 'rp-tag tr' }, ic('carousel'), a.cards + ' cards') : a.versions > 1 ? h('span', { class: 'rp-tag tr' }, 'Version ' + a.versions) : null,
      a.video ? h('span', { class: 'rp-tag bl' }, ic('play'), 'Video') : null,
      h('span', { class: 'rp-open' }, h('span', null, ic('expand'), 'View full size and mark up')));
    open.addEventListener('click', () => openViewer(a.topId));
    return h('article', { class: 'rp-item' }, open,
      h('div', { class: 'rp-body' },
        h('div', { class: 'rp-row' }, statusPill(a.tone, a.text), h('span', { class: 'rp-sp' }),
          h('span', { class: 'rp-quiet' }, a.notes ? a.notes + (a.notes === 1 ? ' note' : ' notes') : 'No notes')),
        adActions(v, a)));
  }

  /* -- pictures -- */
  function picActions(p) {
    const err = S.errAt === 'pic:' + p.id && S.err ? h('p', { class: 'rp-err', role: 'alert' }, S.err) : null;
    const tap = (verdict, note = '') => {
      if (needName()) return;
      const words = { approve: 'Approved.', fix: 'Sent to the team.', shoot: 'Noted: we will shoot it for real.' }[verdict];
      send('review.pic', picBody(tok, S.name, p.id, verdict, note), 'pic:' + p.id, () => { S.askPic = null; S.draft = ''; S.reopened.delete(p.id); toast7({ text: words }); });
    };
    if (p.open && S.askPic === p.id) {
      const ta = h('textarea', { class: 'rp-ta', rows: '3', 'data-focus': 'ask', placeholder: 'The zip looks wrong', 'aria-label': 'What should we fix' });
      ta.value = S.draft;
      ta.addEventListener('input', () => { S.draft = ta.value; });
      const go = () => { const note = S.draft.trim(); if (!note) { S.err = 'Say what to fix.'; S.errAt = 'pic:' + p.id; S.focus = 'ask'; paint(); return; } tap('fix', note); };
      ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); go(); } });
      return h('div', { class: 'rp-ask' }, h('label', { class: 'rp-lab' }, 'What should we fix?', ta), err,
        h('div', { class: 'rp-acts end' },
          btn('Cancel', { onClick: () => { S.askPic = null; S.err = ''; paint(); } }),
          btn('Send', { kind: 'yes', disabled: S.busy, onClick: go })));
    }
    if (p.open) {
      return h('div', null, err, h('div', { class: 'rp-acts three' },
        btn('Approve', { kind: 'yes', disabled: S.busy, onClick: () => tap('approve') }),
        btn('Fix', { disabled: S.busy, onClick: () => { if (needName()) return; S.askPic = p.id; S.askAd = null; S.draft = ''; S.err = ''; S.focus = 'ask'; paint(); } }),
        btn('Shoot it', { disabled: S.busy, onClick: () => tap('shoot') })));
    }
    return h('div', null, err, h('div', { class: 'rp-done-row' }, h('span', { class: 'rp-quiet' }, p.decided),
      p.canChange ? btn('Change', { onClick: () => { S.reopened.add(p.id); S.askPic = null; paint(); } }) : null));
  }
  function picTile(p, i, list) {
    const open = h('button', { type: 'button', class: 'rp-media', 'aria-label': 'Open ' + p.scene + ' full size' },
      p.img ? h('img', { src: p.img, alt: '', loading: 'lazy', decoding: 'async' }) : h('span', { class: 'rp-none' }, 'No picture yet'),
      h('span', { class: 'rp-tag tl' }, p.scene),
      h('span', { class: 'rp-open' }, h('span', null, ic('expand'), 'View full size')));
    open.addEventListener('click', () => openPicture(list, i, open));
    return h('article', { class: 'rp-item' }, open,
      h('div', { class: 'rp-body' }, h('div', { class: 'rp-row' }, statusPill(p.tone, p.text)), picActions(p)));
  }

  /* -- full size: the ads in the shared viewer, the pictures in a light box -- */
  function openViewer(fileId) {
    const R = typeof window !== 'undefined' ? window.ReviewUI : null;
    const d = S.doc, f = (d.files || []).find(x => x.id === fileId);
    if (!R || typeof R.open !== 'function') { if (f) window.open(safeSrc(f.view || f.url) || '#', '_blank', 'noopener'); return; }
    const card = d.card || {};
    R.open({
      title: card.title, num: card.brand || 'Back', format: d.brief && d.brief.format, ads: viewerAds(d), comments: d.comments || [], mode: 'guest',
      needsName: true, name: S.name, startAd: f ? f.ad || '' : undefined, start: fileId, canDecide: canCall(card),
      api: {
        note: (fid, body, shape, at, name, parentId) => { setName(name); return write('review.note', noteBody(tok, name, fid, body, shape, at, parentId)); },
        decide: (ok, body, fid, name, reset) => { setName(name); return write('review.decide', decideBody(tok, name, fid, { ok, reset, body })); },
        fixed: async () => {},
        reload: async () => { await refresh(); return { ads: viewerAds(S.doc), comments: S.doc.comments || [], canDecide: canCall(S.doc.card) }; },
      },
      onClose: () => paint(),
    });
  }
  function openPicture(list, start, back) {
    if (lb.open) return;
    lb.open = true;
    let i = start;
    const img = h('img', { alt: '' });
    const cap = h('p', { class: 'rp-lb-cap' });
    const closeB = h('button', { type: 'button', class: 'rp-lb-b', 'aria-label': 'Close' }, ic('close'));
    const prev = h('button', { type: 'button', class: 'rp-lb-b', 'aria-label': 'The picture before' }, ic('chevron-left'));
    const next = h('button', { type: 'button', class: 'rp-lb-b nx', 'aria-label': 'The next picture' }, ic('chevron-right'));
    const full = h('a', { class: 'rp-lb-link', target: '_blank', rel: 'noopener noreferrer' }, ic('external'), 'Open the file');
    const box = h('div', { class: 'rp-lb', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Picture full size' },
      h('div', { class: 'rp-lb-top' }, cap, h('span', { class: 'rp-sp' }), full, closeB),
      h('div', { class: 'rp-lb-stage' }, list.length > 1 ? prev : null, img, list.length > 1 ? next : null));
    const show = () => {
      const p = list[i];
      img.src = p.view || p.img || '';
      img.alt = p.scene;
      cap.replaceChildren(h('b', null, p.scene), list.length > 1 ? h('span', { class: 'rp-quiet' }, ' ' + (i + 1) + ' of ' + list.length) : null);
      if (p.view) full.setAttribute('href', p.view); else full.removeAttribute('href');
    };
    const step = n => { i = (i + n + list.length) % list.length; show(); };
    const close = () => { lb.open = false; box.remove(); document.documentElement.classList.remove('rp-lock'); document.removeEventListener('keydown', key, true); back && back.focus(); };
    const key = e => {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'ArrowLeft' && list.length > 1) step(-1);
      else if (e.key === 'ArrowRight' && list.length > 1) step(1);
    };
    closeB.addEventListener('click', close);
    prev.addEventListener('click', () => step(-1));
    next.addEventListener('click', () => step(1));
    box.addEventListener('click', e => { if (e.target === box || e.target.classList.contains('rp-lb-stage')) close(); });
    document.addEventListener('keydown', key, true);
    show();
    document.documentElement.classList.add('rp-lock');
    document.body.append(box);
    closeB.focus();
  }

  function setName(v) { S.name = String(v || '').trim().slice(0, 60); S.nameErr = ''; saveName(S.name); }

  /* -- the page -- */
  function nameCard(v) {
    if (S.name || !(v.call || v.picWait)) return null;
    const inp = h('input', { class: 'rp-in', autocomplete: 'name', maxlength: '60', 'data-focus': 'name', 'aria-describedby': 'rpNameHint' });
    const form = h('form', { class: 'rp-name' },
      h('label', { class: 'rp-lab' }, 'Your name', h('span', { class: 'rp-hint', id: 'rpNameHint' }, 'So the team knows who answered. Asked once on this device.'), inp),
      btn('Start reviewing', { kind: 'yes' }),
      S.nameErr ? h('p', { class: 'rp-err', role: 'alert' }, S.nameErr) : null);
    form.querySelector('button').setAttribute('type', 'submit');
    form.addEventListener('submit', e => { e.preventDefault(); if (inp.value.trim()) { setName(inp.value); paint(); } else { S.nameErr = 'Type your name to start.'; S.focus = 'name'; paint(); } });
    return form;
  }
  function head(v) {
    const meta = [v.num ? 'Card ' + v.num : null, v.launch ? 'Goes live ' + v.launch : null].filter(Boolean).join(' · ');
    const who = S.name ? h('p', { class: 'rp-who' }, 'Reviewing as ', h('b', null, S.name), ' ',
      h('button', { type: 'button', class: 'rp-link', onclick: () => { setName(''); S.focus = 'name'; paint(); } }, 'Not you?')) : null;
    return h('header', { class: 'rp-top' },
      v.brand ? h('p', { class: 'rp-brand' }, v.brand) : null,
      h('h1', { class: 'rp-title' }, v.title),
      meta ? h('p', { class: 'rp-meta' }, meta) : null,
      who);
  }
  function picsCard(v) {
    if (!v.pics.length) return null;
    return h('section', { class: 'l7-card rp-card', 'aria-label': 'Pictures for your OK' },
      h('div', { class: 'l7-card-h' }, h('h2', null, 'Pictures for your OK'), h('span', { class: 'l7-win' }, v.picsDone + ' of ' + v.pics.length + ' decided')),
      h('p', { class: 'l7-ans' }, 'Just the picture, no words yet. Approve it, ask for a fix, or say "Shoot it" and we will do it as a real photo.'),
      h('div', { class: 'rp-grid' }, v.pics.map((p, i) => picTile(p, i, v.pics))));
  }
  function adsCard(v) {
    if (!v.ads.length) return null;
    const n = v.ads.length;
    const lead = v.call
      ? (n === 1 ? 'One ad' : n + ' ads') + ' for your OK. Approve each one, or ask for changes. Open an ad to see it full size and draw on anything you want changed.'
      : 'Open an ad to see it full size and leave notes. ' + ORG_NAME + ' will ask for your OK here when it is ready.';
    const progress = v.call ? h('div', { class: 'rp-prog' },
      h('div', { class: 'rp-bars', role: 'img', 'aria-label': v.decided + ' of ' + n + ' ads decided' }, v.ads.map(a => h('span', { class: a.status === 'review' ? '' : a.tone }))),
      h('div', { class: 'rp-legend' },
        h('span', null, h('b', { class: 'good' }, String(v.counts.approved)), ' approved'),
        h('span', null, h('b', { class: 'bad' }, String(v.counts.changes)), ' changes asked'),
        h('span', null, h('b', { class: 'warn' }, String(v.counts.review)), ' waiting'))) : null;
    const done = v.call && !v.counts.review ? h('div', { class: 'rp-finished', role: 'status' }, ic('check'),
      h('div', null, h('b', null, (n === 1 ? 'Decided' : 'All ' + n + ' decided') + '. Thank you' + (S.name ? ', ' + S.name : '') + '.'), h('span', null, 'The team sees it right away.'))) : null;
    return h('section', { class: 'l7-card rp-card', 'aria-label': v.call ? 'Ads for your OK' : 'Your ads' },
      h('div', { class: 'l7-card-h' }, h('h2', null, v.call ? 'Ads for your OK' : 'Your ads'), h('span', { class: 'l7-win' }, v.call ? v.decided + ' of ' + n + ' decided' : n === 1 ? 'One ad' : n + ' ads')),
      h('p', { class: 'l7-ans' }, lead), progress, done,
      h('div', { class: 'rp-grid' }, v.ads.map(a => adTile(v, a))));
  }
  function briefCard(v) {
    const kids = briefNodes(v.brief);
    if (!kids.length) return null;
    return h('section', { class: 'l7-card rp-card' },
      h('details', { class: 'rp-brief' }, h('summary', null, h('span', null, 'Read the brief'), ic('chevron')), h('div', { class: 'rp-doc' }, kids)));
  }

  function paint() {
    const v = reviewView(S.doc, { reopened: S.reopened });
    document.title = v.title + (v.brand ? ' · ' + v.brand : '');
    const top = S.err && !S.errAt ? h('p', { class: 'rp-err', role: 'alert' }, S.err + ' Try again.') : null;
    const empty = !v.ads.length && !v.pics.length
      ? h('section', { class: 'l7-card rp-card' }, h('p', { class: 'l7-ans rp-empty' }, 'The ads are not uploaded yet. This link stays the same, so check back soon.')) : null;
    root.replaceChildren(...[
      head(v), nameCard(v), top, picsCard(v), adsCard(v), empty, briefCard(v),
      h('footer', { class: 'rp-foot' }, h('span', null, 'Questions? Leave a note on any ad, or message the team in your Slack channel.'), h('span', { class: 'rp-sp' }), h('span', null, 'From ' + ORG_NAME)),
    ].filter(Boolean));
    if (S.focus) {
      const el = root.querySelector('[data-focus="' + S.focus + '"]');
      S.focus = null;
      if (el) { el.focus(); if (el.tagName === 'TEXTAREA') el.setSelectionRange(el.value.length, el.value.length); }
    }
  }
  paint();
  return { paint, state: S };
}

/** The page: read, then draw. root = the <main> element. */
export async function startReview(root, qs = new URLSearchParams(location.search)) {
  const got = await loadReview(qs);
  if (got.gate) return renderGate(root, got.gate.title, got.gate.text);
  if (got.sample) {
    const doc = got.doc;
    setWriter(sampleWrite(doc));
    return mountReview(root, { doc, tok: got.tok, reread: async () => doc });
  }
  return mountReview(root, { doc: got.doc, tok: got.tok, reread: () => readNoStore('/api/review/' + got.tok, { worker: 'ah' }) });
}
