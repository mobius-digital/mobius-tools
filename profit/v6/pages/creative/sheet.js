/* Creative > Production: one card, opened as a drawer (the address keeps ?card=<id>, so a reload opens it again).
   The ads with their versions, the brief as plain lines, the notes, and for the team the daily jobs, each one named
   write through reads.js send():
     Move to                prod.move     { id, to }
     Who has it             prod.field    { id, owner }
     Approve one ad         prod.decide   { id, file_id, ok: true, reset: false, body: '' }
     Ask for changes        prod.decide   { id, file_id, ok: false, reset: false, body }
     Open for review again  prod.decide   { id, file_id, ok: false, reset: true, body: '' }
     Approve all            prod.decide   { id, all: true }
     Add a note             prod.comment  { id, body }
     Send to the client     prod.send     { id, what: 'ad' | 'idea' }, take back with what ''   (confirm first)
     Copy client link       prod.share    { id }
     Load into Meta         the Load sheet (load.js), when the card is in Ready
   No write button is drawn when canWrite is false (a client, See as client, a viewer). */

import { h, ic, swap, button, statusDot, pill, select, skeleton, empty, drawer, toast, confirm } from '../../kit.js';
import { relativeTime } from '../../fmt.js';
import { APP_NAME } from '../../config.js';
import { isSample } from '../../data.js';
import { MOVES, briefLines, lineOf, adState, fileOf, isLate, daysBetween } from './model.js';
import { cardFor, send, why } from './reads.js';
import { openLoad } from './load.js';

const MOVE_LABEL = Object.fromEntries(MOVES);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const day = s => (/^\d{4}-\d{2}-\d{2}/.test(String(s || '')) ? MON[+String(s).slice(5, 7) - 1] + ' ' + (+String(s).slice(8, 10)) : '');
export const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
/** The words after a write; the sample world says nothing left this tab. */
export const said = text => (text ? text + ' ' : '') + (isSample() ? 'Sample: nothing was sent.' : '');

/* the address after '?' in the hash, kept with replaceState (the router does not redraw for it) */
export const query = () => new URLSearchParams(String(location.hash).split('?')[1] || '');

/** WRITES-15: the Approve all toast from the worker's answer ({ count, all_approved, moved }), never fixed text. */
export function approveAllWords(x) {
  const n = x && x.count ? x.count : 0;
  const head = n === 1 ? '1 ad approved.' : n ? n + ' ads approved.' : 'Approved.';
  if (x && x.moved) return head + ' The card moved to Ready.';
  if (x && x.all_approved) return head + ' Every ad on the card is approved.';
  return head + ' Some ads still wait, so the card stays in Review.';
}
/** WRITES-16: the worker saves a note and tells the people named after it answers ({ later: true }), so the toast
    says what will happen when the note names someone, and what did happen when the answer lists them. */
export function commentWords(x, text = '') {
  if (x && x.mentions && x.mentions.length) return 'Note added. The people named were told in Slack.';
  if (x && x.later && /@\w/.test(String(text))) return 'Note added. The people named get a Slack message.';
  return 'Note added.';
}

export function setParam(k, v) {
  const [path, q] = String(location.hash || '#/').split('?');
  const p = new URLSearchParams(q || '');
  if (v == null || v === '') p.delete(k); else p.set(k, v);
  const s = p.toString();
  try { history.replaceState(history.state, '', location.pathname + location.search + path + (s ? '?' + s : '')); } catch {}
}
/** The same card in the current app (new card, upload a version: not in v6 yet). */
export const oldCardLink = (act, id) => '../?open=production&act=' + encodeURIComponent(act || 'all') + (id ? '&card=' + encodeURIComponent(id) : '');

/** picture({ src, art, video, tall }): a real picture, the sample's own color block, or a quiet mark. */
export function picture({ src, art, video = false, tall = false, alt = '' } = {}) {
  const el = h('div', { class: 'pr-pic' + (tall ? ' tall' : ''), style: art && art.bg ? { background: art.bg } : null });
  if (src) {
    const img = h('img', { src, alt, loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
    img.addEventListener('error', () => img.replaceWith(ic(video ? 'video' : 'image')), { once: true });
    el.append(img);
  } else if (art && art.kind === 'ad' && art.text) el.append(h('span', { class: 'pr-art' }, art.text));
  else el.append(ic(video ? 'video' : 'image'));
  if (video && (src || art)) el.append(h('span', { class: 'pr-play', 'aria-hidden': 'true' }, ic('play')));
  return el;
}
/** The card's mark on the board and in the sheet: Late, With the client since, Scheduled. */
export function mark(c, today) {
  if (c.needs_client && c.board !== 'live' && c.board !== 'off') {
    const d = c.client_sent_at ? daysBetween(String(c.client_sent_at).slice(0, 10), today) : null;
    return pill('warn', 'With the client' + (c.client_sent_at ? ' since ' + day(c.client_sent_at) : '') + (d != null && d > 0 ? ', ' + plural(d, 'day') : ''));
  }
  if (isLate(c)) return pill('bad', 'Late');
  if (c.board === 'scheduled') return pill('quiet', 'Scheduled' + (c.launch_on ? ' ' + day(c.launch_on) : ''));
  return null;
}

/** openCard(ctx, card, { act, today, team, canWrite, onChange }): the drawer. onChange runs after a write landed. */
export function openCard(ctx, card, { act, today, team = [], canWrite = false, onChange } = {}) {
  const box = h('div', { class: 'ps' }, skeleton('title'), skeleton('row', 4));
  const state = { ad: 0, asking: null, askText: {}, cur: null, open: true, loadAt: 0 };
  setParam('card', card.id);
  const sh = drawer({ title: 'Card ' + (card.num || '') + ', ' + (card.title || 'Untitled card'), body: box, width: 640,
    onClose: () => { state.open = false; if (!state.leaving && query().get('card') === card.id) setParam('card', null); } });
  /* the page is going away (a new route, a redraw): close but keep ?card= so the next draw opens it again */
  sh.leave = () => { state.leaving = true; sh.close(true); };

  const paint = () => { if (state.open && state.cur) swap(box, ...body(state.cur)); };
  const reread = async () => {
    try { state.cur = await cardFor(card.id); paint(); }
    catch (e) { swap(box, empty({ title: 'This card could not load', text: why(e), icon: 'alert' })); }
  };
  reread();

  /* one write: busy button, the server's words on a refusal, then the card read again and the board redrawn */
  async function run(btn, name, body, ok) {
    if (btn) btn.setAttribute('aria-disabled', 'true');
    try {
      const r = await send(name, body);
      await reread();
      if (onChange) { try { await onChange(); } catch {} }
      const words = typeof ok === 'function' ? ok(r) : ok;
      toast(said(words), { tone: 'good' });
      return r;
    } catch (e) {
      toast(why(e), { tone: 'bad' });
      /* a refused Move or owner change: draw the saved values again, never the unsaved pick */
      paint();
      return null;
    }
  }

  function adBlock(sh0) {
    const ads = sh0.ads || [];
    if (!ads.length) return h('section', null, h('p', { class: 'ps-quiet' }, sh0.thin ? 'No ads on this card yet.' : 'No ads uploaded yet.'));
    state.ad = Math.min(state.ad, ads.length - 1);
    const ad = ads[state.ad], f = fileOf(sh0, ad) || {}, st = adState(ad);
    const lines = briefLines(sh0.brief && sh0.brief.html);
    const word = (label, re) => { const t = lineOf(lines, re); return t ? h('div', null, h('span', { class: 'ps-cap' }, label), h('p', null, t)) : null; };
    return h('section', null,
      h('div', { class: 'ps-ad' },
        picture({ src: f.thumb || (f.video ? null : f.url), art: f.art, video: !!f.video, tall: true, alt: 'Ad ' + ad.ad }),
        h('div', { class: 'ps-side' },
          h('div', { class: 'ps-kick' }, h('b', null, 'Ad ' + (ad.ad || '1')), statusDot(st[0], st[1] + (ad.by ? ', ' + ad.by : ''))),
          h('span', { class: 'ps-quiet' }, 'Version ' + (ad.version || 1) + (ad.versions > 1 ? ' of ' + ad.versions : '') + (f.created_at ? ', ' + relativeTime(f.created_at) : '')),
          word('Headline', /headline/i), word('Text', /^(text|primary|copy)/i), word('Goes to', /(goes to|link|landing)/i),
          canWrite ? adActs(sh0, ad) : null)),
      ads.length > 1 ? h('div', { class: 'ps-strip', role: 'group', 'aria-label': 'Ads on this card' }, ads.map((a, i) => h('button', { type: 'button', 'aria-pressed': String(i === state.ad),
        onClick: () => { state.ad = i; state.asking = null; paint(); } }, h('b', null, a.ad || String(i + 1)), h('span', { class: 'muted' }, adState(a)[1] + ', v' + (a.version || 1))))) : null);
  }
  function adActs(sh0, ad) {
    const id = card.id;
    if (!ad.file_id) return null;
    if (state.asking === ad.file_id) {
      const ta = h('textarea', { class: 'ps-ta', rows: '3', placeholder: 'Say what needs to change', 'aria-label': 'What should change' });
      /* a change draft per ad: switching ads never carries one ad's words to another */
      ta.value = state.askText[ad.file_id] || '';
      ta.addEventListener('input', () => { state.askText[ad.file_id] = ta.value; });
      setTimeout(() => ta.focus(), 30);
      const sendB = button('Send it back', { kind: 'primary', size: 'sm', onClick: async () => {
        const text = ta.value.trim();
        if (!text) { ta.focus(); toast('Say what needs to change.'); return; }
        /* the words stay in the box until the server took them */
        const r = await run(sendB, 'prod.decide', { id, file_id: ad.file_id, ok: false, reset: false, body: text }, 'Sent back to be fixed. The card moved to Making.');
        if (r) { state.asking = null; delete state.askText[ad.file_id]; paint(); }
      } });
      return h('div', { class: 'ps-ad-ask' }, ta, h('div', { class: 'ps-acts' }, sendB, button('Cancel', { kind: 'ghost', size: 'sm', onClick: () => { state.asking = null; delete state.askText[ad.file_id]; paint(); } })));
    }
    if (ad.status === 'review' || !ad.status) {
      const ok = button('Approve', { kind: 'primary', size: 'sm', icon: 'check', onClick: async () => {
        if (sh0.card.needs_client && !(await confirm({ title: 'Approve for the client?', text: 'It is waiting on the client. Approving here answers for them. Use this only when the client said yes some other way.', yes: 'Approve' }))) return;
        await run(ok, 'prod.decide', { id, file_id: ad.file_id, ok: true, reset: false, body: '' }, r => (r && r.all_approved ? 'Every ad is approved. The card moved to Ready.' : 'Approved.'));
      } });
      return h('div', { class: 'ps-acts' }, ok, button('Ask for changes', { size: 'sm', onClick: () => { state.asking = ad.file_id; paint(); } }));
    }
    const again = button('Open for review again', { size: 'sm', onClick: () => run(again, 'prod.decide', { id, file_id: ad.file_id, ok: false, reset: true, body: '' }, 'Open for review again.') });
    return h('div', { class: 'ps-acts' }, again);
  }

  function workBlock(sh0) {
    const c = sh0.card, ads = sh0.ads || [], id = card.id;
    const waiting = ads.filter(a => a.status === 'review' || !a.status).length;
    const owner = c.owner != null ? c.owner : c.assignee || '';
    const names = [...new Set([...team, owner].filter(Boolean))];
    const moveSel = select({ label: 'Move to', value: MOVE_LABEL[c.board] ? c.board : '', placeholder: c.board === 'scheduled' ? 'Scheduled' : c.board === 'live' ? 'Live' : c.board === 'off' ? 'Off' : 'Pick a stage',
      options: MOVES.map(([k, l]) => ({ value: k, label: l })),
      onChange: to => { if (to !== c.board) run(null, 'prod.move', { id, to }, 'Moved to ' + (MOVE_LABEL[to] || to) + '.'); } });
    const ownerSel = select({ label: 'Who has it', value: owner, options: [{ value: '', label: 'Nobody yet' }, ...names.map(n => ({ value: n, label: n }))],
      onChange: v => run(null, 'prod.field', { id, owner: v }, v ? v + ' has it now.' : 'Nobody has it now.') });
    const what = ads.length ? 'ad' : 'idea';
    const sendB = c.needs_client
      ? button('Take back from the client', { onClick: async () => {
        if (!(await confirm({ title: 'Take it back from the client?', text: 'It leaves their Needs you list.', yes: 'Take it back' }))) return;
        await run(sendB, 'prod.send', { id, what: '' }, 'Taken back from the client.');
      } })
      : button(what === 'ad' ? 'Send to the client' : 'Send the idea to the client', { icon: 'send', onClick: async () => {
        if (!(await confirm({ title: what === 'idea' ? 'Send the idea to the client?' : 'Send the ads to the client?',
          text: (what === 'idea' ? 'It goes on their Needs you list for a yes or changes.' : 'The newest version of each ad goes on their Needs you list for a yes or changes.') + ' Waiting on: ' + (owner || 'the team') + ', then the client.', yes: 'Send it' }))) return;
        await run(sendB, 'prod.send', { id, what }, 'Sent. It is waiting on the client.');
      } });
    const allB = c.board === 'review' && waiting > 1 ? button('Approve all ' + waiting, { kind: 'primary', icon: 'check', onClick: async () => {
      if (!(await confirm({ title: 'Approve all ' + waiting + ' ads?', text: (c.needs_client ? 'It is waiting on the client. Approving here answers for them. ' : '') + 'Every ad still waiting is approved. Once every ad on the card is approved, it moves to Ready.', yes: 'Approve all' }))) return;
      await run(allB, 'prod.decide', { id, all: true }, approveAllWords);
    } }) : null;
    /* one Load at a time: a second press (or a double click) while the Load step is up does nothing */
    const loadB = c.board === 'ready' ? button('Load into Meta', { kind: 'primary', icon: 'meta', onClick: () => {
      if (!box.isConnected || Date.now() - state.loadAt < 1500) return;
      state.loadAt = Date.now();
      openLoad({ sheet: sh, act, card: { ...card, ...c }, onDone: async () => { await reread(); if (onChange) await onChange(); } });
    } }) : null;
    const shareB = button('Copy client link', { icon: 'link', onClick: async () => {
      const r = await run(shareB, 'prod.share', { id }, 'Client link made.');
      if (!r || !r.url) return;
      try { await navigator.clipboard.writeText(r.url); toast('Client link copied. It opens with no login.'); }
      catch { toast('The link: ' + r.url, { ms: 9000 }); }
    } });
    return h('section', { class: 'ps-do', 'aria-label': 'Change this card' },
      h('h3', null, 'Change this card'),
      h('div', { class: 'ps-row' }, h('span', { class: 'ps-cap' }, 'Move to'), moveSel),
      h('div', { class: 'ps-row' }, h('span', { class: 'ps-cap' }, 'Who has it'), ownerSel),
      h('div', { class: 'ps-acts' }, loadB, allB, sendB, shareB),
      h('p', { class: 'ps-quiet' }, 'Scheduled, Live and Off follow Meta by themselves. ', h('a', { href: oldCardLink(act, id), target: '_blank', rel: 'noopener' }, 'Upload a new version in the current ' + APP_NAME)));
  }

  function briefBlock(sh0) {
    const lines = briefLines(sh0.brief && sh0.brief.html).filter(l => !/headline|^(text|primary|copy)|goes to|link|landing/i.test(l.label));
    return h('section', null, h('h3', null, 'Brief'),
      lines.length ? h('dl', { class: 'ps-brief' }, lines.slice(0, 8).map(l => [h('dt', null, l.label || ''), h('dd', null, l.text)]))
        : h('p', { class: 'ps-quiet' }, 'No brief written yet.'));
  }
  function notesBlock(sh0) {
    const all = (sh0.comments || []).filter(c => !c.parent_id);
    const verb = c => (c.kind === 'approval' ? ' approved' : c.kind === 'change_request' ? ' asked for changes' : c.kind === 'reopen' ? ' reopened it' : '');
    let add = null;
    if (canWrite) {
      const ta = h('textarea', { class: 'ps-ta', rows: '3', placeholder: 'Write a note for the team', 'aria-label': 'Add a note' });
      ta.value = state.note || '';
      ta.addEventListener('input', () => { state.note = ta.value; });
      const post = button('Add a note', { kind: 'primary', size: 'sm', onClick: async () => {
        const text = ta.value.trim();
        if (!text) { ta.focus(); toast('Write the note first.'); return; }
        state.note = '';
        const r = await run(post, 'prod.comment', { id: card.id, body: text }, x => commentWords(x, text));
        if (!r) { state.note = text; paint(); }
      } });
      add = h('div', { class: 'ps-add' }, ta, h('div', { class: 'ps-acts' }, post));
    }
    return h('section', null, h('h3', null, 'Notes', all.length ? ' (' + all.length + ')' : ''),
      all.length ? h('div', { class: 'ps-notes' }, all.slice(-12).map(c => h('div', { class: 'ps-note' },
        h('div', { class: 'h' }, h('b', null, c.who || 'Someone'), verb(c), c.created_at ? h('time', null, relativeTime(c.created_at)) : null,
          c.kind === 'change_request' ? statusDot(c.fixed ? 'good' : 'warn', c.fixed ? 'Fixed' : 'Open') : null),
        c.body ? h('p', null, c.body) : null))) : h('p', { class: 'ps-quiet' }, 'No notes yet.'),
      add);
  }

  function body(sh0) {
    const c = { ...card, ...sh0.card };
    return [
      h('div', { class: 'ps-kick' }, h('span', null, (sh0.brief && sh0.brief.format) || c.format || ''), (sh0.ads || []).length ? h('span', null, plural(sh0.ads.length, 'ad')) : null,
        c.due ? h('span', null, 'Due ' + day(c.due)) : null, h('span', null, c.owner || c.assignee || 'Nobody has it'), mark(c, today)),
      adBlock(sh0),
      canWrite ? workBlock(sh0) : null,
      briefBlock(sh0),
      notesBlock(sh0),
      !canWrite ? h('p', { class: 'ps-quiet' }, 'You can look here. Changes are made by the team.') : null,
    ];
  }
  return sh;
}
