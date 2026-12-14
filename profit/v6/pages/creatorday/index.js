/* Agency > Creator desk (owner, the new look only, 2026-12-14; Cole approved mock v3). Step 3 of Cole's morning,
   after the Morning report (pages/morning) and the Buying check-in (pages/checkin). Its own page.

   MOBIUS ONLY: this desk is how Mobius Digital runs its clients' Trybe programs. It is not part of the app for another
   agency or a brand (menu.js MOBIUS_LINES, config.js isMobius); its worker routes are team only and never on
   brandguard CLIENT_RULES.

   One brand at a time (tabs at the top), top to bottom, everything doable from here:
     Questions            creator messages nobody answered in the brand's Discord (chip: Discord); reply goes back to the
                          same channel (cday.say) or Already answered (cday.handled). Trybe messages cannot be read by
                          Trybe's API, so they sit under "Do in Trybe".
     Videos               every pending video: play it, the AI read (labeled, one line, why on tap), a note, then
                          Approve or Send back (trybe.review). Reject sits behind ••• and says it counts against their
                          score: sending back is the normal path.
     Creators to nudge    sold then quiet, owes a sample video (last 45 days), approved then quiet; a drafted line
                          (labeled as a draft by the app) to Copy, then I sent it (cday.sent, 14 day snooze).
     Do in Trybe          Messages, Applications, Sample requests: links to the portal (no API for them).
     Samples              the month's goal and progress (cday.samples), who mails them, a gentle reminder to the brand
                          posted as Cole in the client channel only on his tap (cday.remind).
     Posts to Discord     this week's post in #this-week and Monday's race in #winners (names only, never a count).
   The Lucky tab: the Lucky app's numbers and what the app still lacks. Nothing posts without a tap. */

import { h } from '../../kit/v7-dom.js';
import { card, tile, btn, stateChip, stateBox, skeleton7, toast7 } from '../../kit/v7.js';
import { isSample } from '../../data.js';
import { write, setWriter } from '../../write.js';
import { isV7 } from '../../look.js';
import { session } from '../../session.js';
import { isMobius, APP_NAME } from '../../config.js';
import * as R from './reads.js';
import { sampleWrite } from './sample.js';
import { css } from './style.js';

/* Grunk stopped creators on 2026-12-07: still keyed in Trybe, so it would show up in the programs list. */
const STOPPED = new Set(['brand_grunk_dolfer']);
const LUCKY = 'brand_lucky_golf';
const CH = { questions: '#questions', 'feedback-before-upload': '#feedback-before-upload', vip: '#vip' };
const NUDGE = { sold: 'Sold, gone quiet', sample: 'Owes a sample video', quiet: 'Quiet' };
const errText = e => (typeof e === 'string' && e) || (e && (e.message || e.error)) || 'That did not go through. Try again.';
const sure = r => { if (r && r.error) throw new Error(r.error); return r; };
const when = iso => { const t = Date.parse(iso || ''); return t ? new Date(t).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''; };
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const first = n => String(n || '').trim().split(/\s+/)[0] || '';
const monthName = ym => { const t = Date.parse((ym || '') + '-15T12:00:00Z'); return t ? new Date(t).toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' }) : 'this month'; };
const chip = (kind, text) => h('span', { class: 'cd7-chip cd7-' + kind }, text);
const aiTag = text => h('span', { class: 'cd7-ai', title: `Written by ${APP_NAME}. Check it before you use it.` }, '✦ ', text || APP_NAME);

let TICKET = 0, EL = null, CUR = null;
let PROGS = [], TODAY = new Map(), CARDS = new Map(), RACE = new Map(), LUCKYC = null, LUCKYW = null, ERR = null;
const DONE = new Set();     // question ids, creator ids, video ids, race acts, post acts handled this visit
const ASKED = new Set();    // brands the AI was asked to read this visit
const PLAY = new Map();     // video id -> { url } | { error }

async function tap(button, name, body, okText, after) {
  button.disabled = true;
  try { const r = sure(await write(name, body)); toast7({ text: okText }); after && after(r); }
  catch (e) { button.disabled = false; toast7({ text: errText(e) }); }
}
const td = act => (TODAY.get(act) || {}).data || null;
const openQ = t => (t.questions || []).filter(x => !DONE.has(x.id));
const openV = t => ((t.videos || {}).items || []).filter(x => !DONE.has(x.id));

/* ---------- the top ---------- */
function flow() {
  const a = (href, n, label, on) => h('a', { href, 'aria-current': on ? 'page' : null }, h('span', { class: 'l7-num' }, String(n)), label);
  return h('nav', { class: 'cd7-flow', 'aria-label': 'The morning' },
    a('#/agency/all/morning/index', 1, 'Morning report'), a('#/agency/all/checkin/index', 2, 'Buying check-in'), a('#/agency/all/creatorday/index', 3, 'Creators', true));
}
function tabs() {
  const list = [...PROGS.map(p => ({ act: p.act_id, name: p.name })), { act: LUCKY, name: 'Lucky Golf' }];
  const nav = h('div', { class: 'cd7-tabs', role: 'tablist', 'aria-label': 'Brand' });
  for (const b of list) {
    const t = td(b.act), n = t ? openQ(t).length + openV(t).length : null;
    nav.append(h('button', { type: 'button', role: 'tab', class: 'cd7-tab', 'aria-selected': b.act === CUR ? 'true' : 'false', onclick: () => { CUR = b.act; paint(); } },
      b.name, n ? h('span', { class: 'cd7-n', 'aria-label': `${n} waiting` }, String(n)) : null));
  }
  return nav;
}

/* ---------- one brand ---------- */
function hero(t) {
  const q = openQ(t).length, v = openV(t).length, nn = (t.nudges || []).filter(x => !DONE.has(t.act + x.creator_id)).length;
  const bits = [q ? plural(q, 'question', 'questions') : null, v ? plural(v, 'video to review', 'videos to review') : null, nn ? plural(nn, 'creator to nudge', 'creators to nudge') : null].filter(Boolean);
  return h('div', { class: 'cd7-head' },
    h('p', { class: 'cd7-hero' }, bits.length ? `${t.name}: ${bits.join(', ')}.` : `${t.name}: nothing waiting on you.`),
    h('span', { class: 'cd7-only', title: `Built for how Mobius runs its clients. Not part of ${APP_NAME} for anyone else.` }, 'Mobius only'));
}
function questions(t) {
  const sec = h('section', { class: 'cd7-sec' }, h('h3', null, 'Questions'));
  if (!t.discord) { sec.append(h('p', { class: 'l7-wn' }, 'This brand has no creator Discord connected.')); return sec; }
  const list = openQ(t);
  if (!list.length) { sec.append(h('p', { class: 'l7-wn' }, 'Nobody in Discord is waiting on an answer. Trybe messages are under Do in Trybe.')); return sec; }
  for (const x of list) {
    const L = x.ai, box = h('textarea', { 'aria-label': `Answer to ${x.who}` }); box.value = L && L.reply ? L.reply : first(x.who) + ', ';
    const post = btn(`Reply in ${CH[x.channel] || '#' + x.channel}`, { kind: 'yes', aria: `Post the answer to ${x.who} in ${x.channel}`, onClick: () => {
      const text = box.value.trim(); if (text.length < first(x.who).length + 4) { toast7({ text: 'Write the answer first.' }); return; }
      tap(post, 'cday.say', { act: t.act, channel: x.channel, text, as: 'Cole' }, 'Posted in Discord', () => { DONE.add(x.id); write('cday.handled', { act: t.act, id: x.id }).catch(() => {}); paint(); });
    } });
    const done = btn('Already answered', { kind: 'quiet', onClick: () => tap(done, 'cday.handled', { act: t.act, id: x.id }, 'Marked answered', () => { DONE.add(x.id); paint(); }) });
    sec.append(h('div', { class: 'cd7-q' },
      h('div', { class: 'cd7-meta' }, chip('discord', 'Discord'), ` ${x.who} in ${CH[x.channel] || '#' + x.channel}, ${when(x.at)}`),
      h('p', null, x.text || '(no text, a file or a sticker)'),
      h('label', { class: 'cd7-lbl' }, 'Your reply', L && L.reply ? aiTag(`${APP_NAME} draft`) : (ASKED.has(t.act) ? h('span', { class: 'cd7-meta' }, ` ${APP_NAME} is drafting...`) : null)), box,
      L && L.missing ? h('p', { class: 'cd7-warn' }, `Fill in the part in brackets: ${APP_NAME} does not know ${L.missing.replace(/^[A-Z]/, c => c.toLowerCase()).replace(/\.$/, '')}.`) : null,
      h('div', { class: 'cd7-acts' }, post, done, x.link && x.link !== '#' ? h('a', { href: x.link, target: '_blank', rel: 'noopener', class: 'l7-wn' }, 'Open in Discord') : null)));
  }
  return sec;
}
function player(t, v) {
  const box = h('div', { class: 'cd7-play' });
  const show = () => {
    const p = PLAY.get(v.id);
    if (p && p.url) box.replaceChildren(h('video', { src: p.url, poster: v.thumb || null, controls: '', autoplay: '', playsinline: '', preload: 'metadata' }));
    else box.replaceChildren(v.thumb ? h('img', { src: v.thumb, alt: `Cover of ${v.creator}'s video`, loading: 'lazy' }) : h('div', { class: 'cd7-noimg' }, 'No cover'),
      h('button', { type: 'button', class: 'cd7-pbtn', 'aria-label': `Play ${v.creator}'s video`, onclick: async () => {
        box.classList.add('is-load');
        let r; try { r = await R.readVideo(t.act, v.id); } catch (e) { r = { error: errText(e) }; }
        box.classList.remove('is-load');
        if (r && r.data && r.data.url) { PLAY.set(v.id, { url: r.data.url }); show(); }
        else toast7({ text: (r && r.error) ? errText(r.error) : 'Trybe sent no playable file. Open it in Trybe.' });
      } }, '▶'));
  };
  show();
  return box;
}
function video(t, v) {
  const L = v.ai, say = L ? (L.verdict === 'approve' ? 'approve' : 'send back') : null;
  const note = h('textarea', { 'aria-label': `Note to ${v.creator}` });
  note.value = L && L.note ? L.note : '';
  const why = L && L.why ? h('details', { class: 'cd7-why' }, h('summary', null, aiTag(`${APP_NAME}: ${say}`)), h('p', null, L.why)) : null;
  const decide = (b, decision, ok) => {
    const comment = note.value.trim();
    if (decision === 'changes' && comment.length < 8) { toast7({ text: 'Say what to change first. The creator reads this.' }); note.focus(); return; }
    tap(b, 'trybe.review', { act: t.act, id: v.id, decision, comment }, ok, () => { DONE.add(v.id); paint(); });
  };
  const ap = btn('Approve', { kind: !L || L.verdict === 'approve' ? 'yes' : '', aria: `Approve ${v.creator}'s video. Trybe pays them for it.`, onClick: () => decide(ap, 'approve', `Approved. ${v.first || 'They'} hear from Trybe.`) });
  const sb = btn('Send back', { kind: L && L.verdict === 'changes' ? 'yes' : '', aria: `Send ${v.creator}'s video back with the note`, onClick: () => decide(sb, 'changes', `Sent back to ${v.first || 'the creator'} with your note.`) });
  const rj = btn('Reject, counts against their score', { kind: 'no', onClick: () => {
    if (rj.dataset.sure !== '1') { rj.dataset.sure = '1'; rj.querySelector('span').textContent = 'Tap again to reject'; return; }
    decide(rj, 'reject', 'Rejected.');
  } });
  const more = h('details', { class: 'cd7-more' }, h('summary', { 'aria-label': 'More choices' }, '•••'), h('div', { class: 'cd7-menu' }, rj));
  return h('article', { class: 'cd7-vid' }, player(t, v),
    h('div', { class: 'cd7-vbody' },
      h('div', { class: 'cd7-who' }, h('strong', null, v.creator), chip('trybe', 'Trybe'), h('span', { class: 'cd7-meta' }, [v.product, v.days != null ? (v.days ? `waiting ${plural(v.days, 'day', 'days')}` : 'sent today') : null].filter(Boolean).join(', '))),
      v.line ? h('p', { class: 'cd7-line' }, `“${v.line}”`) : null,
      why || (L ? null : h('p', { class: 'cd7-meta' }, ASKED.has(t.act) ? `${APP_NAME} is reading it...` : `No ${APP_NAME} read yet.`)),
      h('label', { class: 'cd7-lbl' }, 'Note to the creator', L && L.note ? aiTag(`${APP_NAME} draft`) : null), note,
      h('div', { class: 'cd7-acts' }, ap, sb, more)));
}
function videos(t) {
  const v = t.videos || {}, list = openV(t);
  const sec = h('section', { class: 'cd7-sec' }, h('h3', null, 'Videos to review'));
  if (!list.length) sec.append(h('p', { class: 'l7-wn' }, v.review ? 'All reviewed this visit.' : 'No videos waiting.'));
  else sec.append(h('div', { class: 'cd7-vids' }, ...list.map(x => video(t, x))));
  if (v.review > (v.items || []).length) sec.append(h('p', { class: 'cd7-meta' }, `${v.review - v.items.length} more in Trybe.`));
  if (v.launch) sec.append(h('p', null, stateChip('bad', 'Launch first'), ' ', `${plural(v.launch, 'approved video is', 'approved videos are')} not live in Meta yet.`));
  return sec;
}
function nudges(t) {
  const sec = h('section', { class: 'cd7-sec' }, h('h3', null, 'Creators to nudge'));
  const list = (t.nudges || []);
  if (t.follow_error) sec.append(h('p', { class: 'l7-wn' }, errText(t.follow_error)));
  else if (!list.length) sec.append(h('p', { class: 'l7-wn' }, 'Nobody to nudge today.'));
  for (const p of list) {
    const k = t.act + p.creator_id, gone = DONE.has(k);
    const box = h('textarea', { 'aria-label': `Message to ${p.name}` }); box.value = p.message || '';
    const copy = btn('Copy', { kind: 'quiet', icon: 'copy', onClick: async () => { try { await navigator.clipboard.writeText(box.value); toast7({ text: 'Copied. Send it in Trybe or Discord.' }); } catch { toast7({ text: 'Copy did not work here. Select the text instead.' }); } } });
    const sent = btn(gone ? 'Sent' : 'I sent it', { kind: gone ? 'quiet' : '', disabled: gone, onClick: () => tap(sent, 'cday.sent', { act: t.act, creator_id: p.creator_id }, `Marked sent. ${p.first} drops off for 14 days.`, () => { DONE.add(k); paint(); }) });
    sec.append(h('div', { class: 'cd7-p' + (gone ? ' cd7-done' : '') },
      h('div', { class: 'cd7-who' }, h('strong', null, p.name), stateChip(p.kind === 'sold' ? 'good' : null, NUDGE[p.kind] || p.kind), h('span', { class: 'cd7-meta' }, p.why || '')),
      h('label', { class: 'cd7-lbl' }, 'Message', aiTag(`${APP_NAME} draft`)), box, h('div', { class: 'cd7-acts' }, copy, sent)));
  }
  const tail = [t.nudges_more ? `${t.nudges_more} more on the list` : null, t.sample_old ? `${plural(t.sample_old, 'sample video', 'sample videos')} owed from over 45 days ago, left out` : null].filter(Boolean);
  if (tail.length) sec.append(h('p', { class: 'cd7-meta' }, tail.join('. ') + '.'));
  sec.append(h('p', { class: 'cd7-meta' }, 'Quiet = approved before, no new video in a while. Owes a sample video = Trybe says the video for a sample they got is late.'));
  return sec;
}
function inTrybe(t) {
  const portal = t.portal || 'https://brand.jointrybe.com';
  const row = (label, text) => h('li', null, h('a', { href: portal, target: '_blank', rel: 'noopener' }, label), h('span', { class: 'cd7-meta' }, ' ', text));
  return h('section', { class: 'cd7-sec' }, h('h3', null, 'Do in Trybe'),
    h('p', { class: 'cd7-meta' }, 'Trybe' + "'" + 's API only reads creators and videos, so these three open the Trybe portal.'),
    h('ul', { class: 'cd7-needs' }, row('Messages', 'creators who wrote to the brand in Trybe'), row('Applications', 'new creators asking to join the program'), row('Sample requests', 'approve who gets product')));
}
function samples(t) {
  const s = t.samples || {}, sec = h('section', { class: 'cd7-sec' }, h('h3', null, 'Samples'));
  const goal = h('input', { type: 'number', min: '0', max: '500', inputmode: 'numeric', class: 'cd7-num', 'aria-label': 'Sample goal this month', value: String(s.goal || '') , placeholder: 'Goal' });
  const save = btn('Save goal', { kind: 'quiet', onClick: () => tap(save, 'cday.samples', { act: t.act, goal: +goal.value || 0 }, 'Goal saved', () => { s.goal = +goal.value || 0; paint(); }) });
  const got = s.month, pct = s.goal && got != null ? Math.min(100, Math.round(got / s.goal * 100)) : null;
  sec.append(h('div', { class: 'cd7-goal' },
    h('div', { class: 'cd7-gtop' }, h('strong', null, got == null ? 'Not read' : `${got}${s.goal ? ` of ${s.goal}` : ''}`), h('span', { class: 'cd7-meta' }, ` creators asked for a sample in ${monthName(s.month_label)}`)),
    pct != null ? h('div', { class: 'cd7-bar', role: 'meter', 'aria-valuenow': String(got), 'aria-valuemin': '0', 'aria-valuemax': String(s.goal), 'aria-label': 'Samples this month' }, h('i', { style: `width:${pct}%` })) : null,
    h('div', { class: 'cd7-acts' }, goal, save)));
  const pick = (who, label) => h('button', { type: 'button', role: 'radio', class: 'cd7-seg', 'aria-checked': s.mailer === who ? 'true' : 'false', onclick: ev => tap(ev.currentTarget, 'cday.samples', { act: t.act, mailer: who }, 'Saved', () => { s.mailer = who; paint(); }) }, label);
  sec.append(h('p', { class: 'cd7-lbl' }, `Who mails ${t.name}'s samples after you approve one`),
    h('div', { class: 'cd7-segs', role: 'radiogroup', 'aria-label': 'Who mails the samples' }, pick('brand', `${t.name} mails them`), pick('us', 'We mail them')));
  if (s.mailer === 'brand') {
    const box = h('textarea', { 'aria-label': 'Reminder to the brand' });
    box.value = `Hey! Quick reminder on creator samples: anyone approved in Trybe this week is waiting on product. Could you ship those out when you get a sec? Thanks!`;
    const send = btn('Send in their client channel', { kind: 'yes', aria: 'Post this reminder as Cole in the brand client channel', onClick: () => {
      if (send.dataset.sure !== '1') { send.dataset.sure = '1'; send.querySelector('span').textContent = 'Tap again: posts as you to the client'; return; }
      tap(send, 'cday.remind', { act: t.act, text: box.value.trim() }, 'Reminder sent in Slack', () => paint());
    } });
    sec.append(h('label', { class: 'cd7-lbl' }, 'Gentle reminder to the brand', aiTag(`${APP_NAME} draft`)), box, h('div', { class: 'cd7-acts' }, send),
      h('p', { class: 'cd7-meta' }, 'Posts as you in the brand' + "'" + 's client Slack channel. Nothing goes out without your tap.'));
  } else if (s.mailer === 'us') sec.append(h('p', { class: 'cd7-meta' }, 'We mail them: approve the sample in Trybe, then ship from our stock.'));
  else sec.append(h('p', { class: 'cd7-meta' }, `Pick who mails them so ${APP_NAME} knows whether to remind the brand.`));
  return sec;
}
function posts(t) {
  const sec = h('section', { class: 'cd7-sec' }, h('h3', null, 'Posts to the creator Discord'));
  const wk = CARDS.get(t.act), w = wk && wk.week, idea = wk && (wk.ideas || [])[0];
  /* this week's card */
  const card1 = h('div', { class: 'cd7-post' }, h('div', { class: 'cd7-who' }, chip('discord', 'Discord #this-week'), h('strong', null, w ? w.title || 'This week' : 'This week')));
  if (w && w.ask && w.ask.text) card1.append(h('p', { class: 'cd7-meta' }, `The week's ask: ${w.ask.text}`));
  if (!idea) card1.append(h('p', { class: 'l7-wn' }, 'No idea on this week' + "'" + 's card to post about.'));
  else if (DONE.has('talk' + t.act)) card1.append(stateChip('good', 'Posted'));
  else {
    const box = h('textarea', { 'aria-label': 'Post for #this-week' });
    box.value = `This week's idea to film: ${idea.title}. Who's filming it first?${wk.hub_url || t.hub ? ` The how-to is here: ${wk.hub_url || t.hub}` : ''}`;
    const post = btn('Post in #this-week', { onClick: () => tap(post, 'cday.say', { act: t.act, channel: 'this-week', text: box.value.trim() }, 'Posted in #this-week', () => { DONE.add('talk' + t.act); paint(); }) });
    card1.append(box, h('div', { class: 'cd7-acts' }, post));
  }
  /* Monday's race */
  const r = RACE.get(t.act);
  const card2 = h('div', { class: 'cd7-post' }, h('div', { class: 'cd7-who' }, chip('discord', `Discord #${(r && r.channel) || 'winners'}`), h('strong', null, 'Monday race')));
  if (!r) card2.append(h('p', { class: 'l7-wn' }, 'The race did not load.'));
  else if (!r.text) card2.append(h('p', { class: 'l7-wn' }, r.skipped || 'Nothing to post this week.'));
  else {
    card2.append(h('ol', { class: 'cd7-race' }, (r.top || []).slice(0, 3).map(x => h('li', null, ['🥇', '🥈', '🥉'][x.rank - 1] || x.rank + '.', ' ', x.name))));
    if (r.posted || DONE.has('race' + t.act)) card2.append(stateChip('good', 'Posted'));
    else {
      const post = btn(`Post in #${r.channel || 'winners'}`, { aria: `Post the race for ${t.name}`, onClick: () => tap(post, 'cday.race', { act: t.act }, 'Race posted', () => { DONE.add('race' + t.act); paint(); }) });
      card2.append(h('p', { class: 'cd7-meta' }, 'Top 3 by creator sales last week. The post shows names only, never sales or counts.'), h('div', { class: 'cd7-acts' }, post));
    }
  }
  sec.append(card1, card2);
  return sec;
}
function brandView(act) {
  const x = TODAY.get(act), p = PROGS.find(y => y.act_id === act);
  const c = card({ title: p ? p.name : act });
  if (!x) { c.append(h('div', { class: 'cd7-sec' }, skeleton7('rows', { n: 4 }))); return c; }
  if (x.error) { c.append(stateBox({ kind: 'error', title: 'This brand did not load', text: errText(x.error), action: 'Try again', onAction: () => loadBrand(act, true) })); return c; }
  const t = x.data;
  return h('div', { class: 'cd7-brand' }, hero(t), questions(t), videos(t), nudges(t), inTrybe(t), samples(t), posts(t));
}

/* ---------- Lucky ---------- */
function luckyView() {
  const c = card({ title: 'Lucky Golf', sub: 'Organic, boosting and Aces. From the Lucky creator app.' });
  const k = LUCKYC, w = LUCKYW, l7 = (k && k.last_7) || {};
  if (!k && !w) c.append(h('div', { class: 'cd7-sec' }, skeleton7('tiles')));
  else c.append(h('div', { class: 'cd7-sec' }, h('div', { class: 'cd7-tally' },
    tile({ label: 'Review queue', text: w && w.review != null ? String(w.review) : 'Not read' }),
    tile({ label: 'Clubhouse questions', text: w && w.discord != null ? String(w.discord) : 'Not read' }),
    tile({ label: 'Creator ads, 7 days', text: l7.spend != null ? '$' + Math.round(l7.spend).toLocaleString('en-US') : 'Not read', sub: l7.cpa != null ? h('div', { class: 'cd7-meta' }, `CPA $${Math.round(l7.cpa)}${l7.goal ? ` vs $${Math.round(l7.goal)} goal` : ''}`) : null }),
    tile({ label: 'Approved, launched', text: l7.approved != null ? `${l7.approved}, ${l7.launched ?? 0}` : 'Not read' }),
    tile({ label: 'Active creators', text: k && k.creators_active != null ? String(k.creators_active) : 'Not read', sub: k && k.new_joins_7 != null ? h('div', { class: 'cd7-meta' }, `${k.new_joins_7} joined this week`) : null }))));
  if (k && k.error) c.append(h('p', { class: 'cd7-sec l7-wn' }, k.error));
  c.append(h('div', { class: 'cd7-sec' }, h('h3', null, 'What Lucky needs to be a full desk'),
    h('ul', { class: 'cd7-needs' },
      h('li', null, 'The Clubhouse questions themselves (who asked, the text, a link), not only the count.'),
      h('li', null, 'Each Ace' + "'" + 's posts this week, so we know who to talk to.'),
      h('li', null, 'Organic posts by creator and which ones are worth a boost.'),
      h('li', null, 'One read route on creators.luckygolf.com that sends all of it. ' + APP_NAME + ' has no Lucky creator data of its own.'))));
  return c;
}

/* ---------- painting and loading ---------- */
function paint() {
  if (!EL || !EL.isConnected) return;
  const page = h('div', { class: 'l7 cd7' }, flow());
  if (ERR) page.append(stateBox({ kind: 'error', title: 'The creator desk did not load', text: errText(ERR), action: 'Try again', onAction: () => start(true) }));
  else if (!PROGS.length) page.append(h('div', { class: 'l7-card' }, skeleton7('rows', { n: 4 })));
  else page.append(tabs(), CUR === LUCKY ? luckyView() : brandView(CUR));
  /* keep what was typed in any box that is still on screen after the repaint */
  const typed = new Map([...EL.querySelectorAll('[data-typed="1"][aria-label]')].map(x => [x.getAttribute('aria-label'), x.value]));
  page.addEventListener('input', e => { if (e.target && e.target.dataset) e.target.dataset.typed = '1'; });
  const y = window.scrollY;
  EL.replaceChildren(page);
  for (const x of page.querySelectorAll('textarea[aria-label],input[aria-label]')) { const v = typed.get(x.getAttribute('aria-label')); if (v != null) { x.value = v; x.dataset.typed = '1'; } }
  window.scrollTo(0, y);
}
/* The AI reads the waiting videos it has not read yet (up to 4 a brand a visit, about a fifth of a cent each). */
async function askLocus(act) {
  const t = td(act); if (!t || ASKED.has(act)) return;
  const need = openV(t).filter(v => !v.ai).map(v => v.id).slice(0, 4);
  const qs = openQ(t).filter(q => !q.ai).slice(0, 4).map(q => ({ id: q.id, who: q.who, channel: q.channel, text: q.text }));
  if (!need.length && !qs.length) return;
  ASKED.add(act); if (act === CUR) paint();
  const my = TICKET;
  try {
    const r = sure(await write('cday.suggest', { act, ids: need, questions: qs }));
    if (my !== TICKET) return;
    const got = new Map((r.items || []).filter(x => x.verdict).map(x => [x.id, x]));
    for (const v of (t.videos.items || [])) if (got.has(v.id)) v.ai = got.get(v.id);
    const dr = new Map((r.drafts || []).filter(x => x.reply).map(x => [x.id, x]));
    for (const q of (t.questions || [])) if (dr.has(q.id)) q.ai = dr.get(q.id);
  } catch {}
  if (my === TICKET && act === CUR) paint();
}
async function loadBrand(act, fresh = false) {
  const my = TICKET;
  TODAY.delete(act); if (act === CUR) paint();
  let r; try { r = await R.readToday(act, { fresh }); } catch (e) { r = { data: null, error: errText(e) }; }
  if (my !== TICKET || !EL) return;
  TODAY.set(act, r.data ? { data: r.data } : { error: r.error || 'Not read' });
  paint();
  if (r.data) askLocus(act);
}
async function start(fresh = false) {
  const my = ++TICKET;
  ERR = null; PROGS = []; TODAY = new Map(); paint();
  const [wk, cards, race, lucky] = await Promise.all([R.readWeek({ fresh }), R.readCards({ fresh }), R.readRace({ fresh }), R.readLucky({ fresh })].map(p => p.catch(e => ({ data: null, error: errText(e) }))));
  if (my !== TICKET || !EL || !EL.isConnected) return;
  if (!wk.data) { ERR = wk.error || 'Not read'; paint(); return; }
  const progs = wk.data.programs || [];
  PROGS = progs.filter(p => p.act_id !== LUCKY && !STOPPED.has(p.act_id)).sort((a, b) => String(a.name).localeCompare(String(b.name)));
  LUCKYW = progs.find(p => p.act_id === LUCKY) || null;
  CARDS = new Map(((cards.data && cards.data.brands) || []).map(b => [b.act_id, b]));
  RACE = new Map(((race.data && race.data.brands) || []).map(b => [b.act, b]));
  LUCKYC = ((lucky.data && lucky.data.cards) || []).find(c => c.act_id === LUCKY) || (lucky.error ? { error: 'The Lucky numbers did not load.' } : null);
  if (!CUR || (CUR !== LUCKY && !PROGS.some(p => p.act_id === CUR))) CUR = PROGS.length ? PROGS[0].act_id : LUCKY;
  paint();
  for (const p of PROGS) loadBrand(p.act_id, fresh);
}

export default {
  title: 'Creator desk',
  controls: [],
  render(el, ctx) {
    ctx.setHead && ctx.setHead({ title: 'Creator desk' });
    if (!isMobius()) { el.replaceChildren(h('div', { class: 'l7' }, stateBox({ kind: 'noaccess', title: `Not part of this ${APP_NAME}`, text: 'The creator desk is Mobius Digital' + "'" + 's own tool.' }))); return; }
    if (!isV7()) { el.replaceChildren(h('div', { class: 'plain-body' }, h('p', null, 'The creator desk opens in the new look. Turn it on from the top bar.'))); return; }
    const s = session() || {};
    if (s.role !== 'owner' || s.asClient) { el.replaceChildren(h('div', { class: 'l7' }, stateBox({ kind: 'noaccess', title: 'The creator desk is the owner’s', text: 'It approves videos and posts in every creator Discord.' }))); return; }
    css();
    if (isSample()) setWriter(sampleWrite);
    EL = el; DONE.clear(); ASKED.clear(); PLAY.clear();
    start();
  },
  cleanup() { TICKET++; EL = null; },
};
