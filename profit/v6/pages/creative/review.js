/* Creative > Production for a client (a client login, the team's See as client, or ?as=client in the sample world).
   "Which of these ads are good to go?" What waits on the client, one ad at a time, with the words that run with it.
   Approve and Request changes go through prod.decide { id, file_id, ok, body }. In See as client both buttons are
   drawn but off: a team press would answer as the team and take the card off the client's list.
   No owner names, no team notes count, no team buttons. */

import { h, swap, button, statusDot, empty, toast } from '../../kit.js';
import { clientLists, briefLines, lineOf, adState, fileOf, reviewKind, decideBody } from './model.js';
import { cardFor, send, why } from './reads.js';
import { picture, plural, day, said } from './sheet.js';

/** The client's data: the two lists and the sheets of the first three waiting cards a client can answer (ads to
    look at, or an idea sent with no ads yet). A card still with no files is read, skipped and not counted. */
export async function loadReview(answer, { max = 3, reads = 8 } = {}) {
  const { needs, coming } = clientLists(answer);
  const sheets = {};
  let n = 0;
  for (const need of needs.slice(0, reads)) {
    if (n >= max) break;
    try { const sh = await cardFor(need.id); if (reviewKind(need, sh)) { sheets[need.id] = sh; n++; } }
    catch { /* the list still draws */ }
  }
  return { needs, coming, sheets };
}

/** render(el, data, { canAnswer }) */
export function renderReview(el, data, { canAnswer = false, today = '' } = {}) {
  const ready = data.needs.filter(n => reviewKind(n, data.sheets[n.id]));
  const st = { card: ready[0] && ready[0].id, ad: -1, asking: false, busy: false };
  const root = h('div', { class: 'rv' });
  const coming = () => (data.coming.length ? h('section', { class: 'eb' }, h('h2', null, 'Coming up'),
    h('div', { class: 'rv-coming' }, data.coming.slice(0, 8).map(c => h('div', null, h('b', null, c.num), h('span', null, c.title), h('span', { class: 'sp' }),
      statusDot(c.stage === 'Live' ? 'good' : 'quiet', c.stage || ''), c.launch ? h('span', { class: 'muted' }, (c.stage === 'Live' ? 'Since ' : 'Goes live ') + day(c.launch)) : null)))) : null);
  if (!ready.length) {
    swap(el, root);
    swap(root, empty({ title: data.needs.length ? plural(data.needs.length, 'card') + ' waiting on you' : 'Nothing is waiting on you',
      text: data.needs.length ? 'Nothing is ready to look at yet. Look again in a few minutes.' : 'When ads are ready for your yes, they show here one at a time.', icon: 'check' }), coming());
    return;
  }
  const next = ads => { const i = ads.findIndex((a, j) => j > st.ad && a.status === 'review'); return i >= 0 ? i : Math.max(0, ads.findIndex(a => a.status === 'review')); };
  async function answer(need, sh, ad, ok, note) {
    if (st.busy || !canAnswer) return;
    st.busy = true; draw();
    try {
      const r = await send('prod.decide', decideBody({ id: need.id, fileId: ad ? ad.file_id : null, ok, note }));
      if (!ad) sh.idea = ok ? 'approved' : 'changes';
      else if (r && Array.isArray(r.ads) && r.ads.length) sh.ads = r.ads; else ad.status = ok ? 'approved' : 'changes';
      st.asking = false; if (ad) st.ad = next(sh.ads);
      toast(said(ok ? (r && r.all_approved ? 'All approved. Thank you.' : 'Approved.') : 'Sent to the team.'), { tone: 'good' });
    } catch (e) { toast('Not saved: ' + why(e), { tone: 'bad' }); }
    st.busy = false; draw();
  }
  /* an idea sent with no ads: the brief as plain lines, one answer for the whole idea */
  function drawIdea(need, sh) {
    const off = !canAnswer || st.busy;
    const offWhy = canAnswer ? null : 'The client answers here. The team sees the buttons only.';
    const lines = briefLines(sh.brief && sh.brief.html);
    const ta = h('textarea', { class: 'ps-ta', rows: '3', placeholder: 'What should change on this idea?', 'aria-label': 'What should change' });
    if (st.asking) setTimeout(() => ta.focus(), 30);
    const done = sh.idea === 'approved' ? 'You approved the idea.' : sh.idea === 'changes' ? 'You asked for changes to the idea.' : 'The idea is waiting on your answer.';
    swap(root,
      chips(need),
      h('div', null, h('h2', null, (sh.card && sh.card.title) || need.title), h('p', { class: 'muted' }, 'An idea, before any ad is made. ' + (need.due ? 'Please look by ' + day(need.due) + '.' : ''))),
      h('section', { class: 'eb' }, h('h3', null, 'The idea'),
        lines.length ? h('dl', { class: 'ps-brief' }, lines.map(l => [h('dt', null, l.label || ''), h('dd', null, l.text)])) : h('p', { class: 'ps-quiet' }, 'The brief is still being written.')),
      st.asking ? h('div', { class: 'ps-add' }, ta, h('div', { class: 'ps-acts' },
        button('Send', { kind: 'primary', disabled: off, onClick: () => { const t = ta.value.trim(); if (!t) { ta.focus(); return; } answer(need, sh, null, false, t); } }),
        button('Cancel', { kind: 'ghost', onClick: () => { st.asking = false; draw(); } }))) : null,
      h('div', { class: 'rv-bar' },
        h('p', null, h('b', null, done), offWhy ? ' ' + offWhy : ''),
        button('Request changes', { disabled: off || st.asking, title: offWhy, onClick: () => { st.asking = true; draw(); } }),
        button(sh.idea === 'approved' ? 'Approved' : 'Approve', { kind: 'primary', icon: 'check', disabled: off || sh.idea === 'approved', title: offWhy, onClick: () => answer(need, sh, null, true, '') })),
      coming());
  }
  const chips = need => (ready.length > 1 ? h('div', { class: 'rv-list', role: 'group', 'aria-label': 'Cards waiting on you' }, ready.map(n => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(n.id === need.id),
    onClick: () => { st.card = n.id; st.ad = -1; st.asking = false; draw(); } }, n.title))) : null);
  function draw() {
    const need = ready.find(n => n.id === st.card) || ready[0], sh = data.sheets[need.id];
    if (reviewKind(need, sh) === 'idea') return drawIdea(need, sh);
    const ads = sh.ads;
    if (st.ad < 0 || st.ad >= ads.length) st.ad = Math.max(0, ads.findIndex(a => a.status === 'review'));
    const ad = ads[st.ad], f = fileOf(sh, ad) || {}, s = adState(ad);
    const lines = briefLines(sh.brief && sh.brief.html);
    const word = (label, re) => { const t = lineOf(lines, re); return t ? h('div', null, h('span', { class: 'ps-cap' }, label), h('p', null, t)) : null; };
    const left = ads.filter(a => a.status === 'review').length;
    const off = !canAnswer || st.busy;
    const offWhy = canAnswer ? null : 'The client answers here. The team sees the buttons only.';
    const ta = h('textarea', { class: 'ps-ta', rows: '3', placeholder: 'What should change on this ad?', 'aria-label': 'What should change' });
    const askBox = st.asking ? h('div', { class: 'ps-add' }, ta, h('div', { class: 'ps-acts' },
      button('Send', { kind: 'primary', disabled: off, onClick: () => { const t = ta.value.trim(); if (!t) { ta.focus(); return; } answer(need, sh, ad, false, t); } }),
      button('Cancel', { kind: 'ghost', onClick: () => { st.asking = false; draw(); } }))) : null;
    if (st.asking) setTimeout(() => ta.focus(), 30);
    swap(root,
      chips(need),
      h('div', null, h('h2', null, (sh.card && sh.card.title) || need.title),
        h('p', { class: 'muted' }, [plural(ads.length, 'ad') + ', ' + left + ' to go.', need.launch ? 'Goes live ' + day(need.launch) + '.' : '', need.due ? 'Please look by ' + day(need.due) + (today && need.due < today ? ', now overdue.' : '.') : ''].filter(Boolean).join(' '))),
      h('div', { class: 'rv-main' },
        h('div', { class: 'rv-stage' },
          picture({ src: f.thumb || (f.video ? null : f.url), art: f.art, video: !!f.video, tall: true, alt: 'Ad ' + ad.ad }),
          h('div', { class: 'rv-nav' },
            button('Back', { kind: 'ghost', size: 'sm', icon: 'chevron-left', disabled: st.ad <= 0, onClick: () => { st.ad--; st.asking = false; draw(); } }),
            h('span', null, `Ad ${ad.ad}, ${st.ad + 1} of ${ads.length}`),
            button('Next', { kind: 'ghost', size: 'sm', iconRight: 'chevron-right', disabled: st.ad >= ads.length - 1, onClick: () => { st.ad++; st.asking = false; draw(); } }))),
        h('section', { class: 'eb' }, h('div', { class: 'ps-kick' }, h('b', null, 'Ad ' + ad.ad), statusDot(s[0], s[1])),
          h('span', { class: 'ps-quiet' }, 'Version ' + (ad.version || 1)),
          word('Headline', /headline/i), word('Text', /^(text|primary|copy)/i), word('Goes to', /(goes to|link|landing)/i))),
      askBox,
      h('div', { class: 'rv-bar' },
        h('p', null, h('b', null, 'Ad ' + ad.ad), ad.status === 'approved' ? ' is approved.' : ad.status === 'changes' ? ' has changes asked.' : ' is waiting on your answer.', offWhy ? ' ' + offWhy : ''),
        button('Request changes', { disabled: off || st.asking, title: offWhy, onClick: () => { st.asking = true; draw(); } }),
        button(ad.status === 'approved' ? 'Approved' : 'Approve', { kind: 'primary', icon: 'check', disabled: off || ad.status === 'approved', title: offWhy, onClick: () => answer(need, sh, ad, true, '') })),
      coming());
  }
  swap(el, root);
  draw();
}
