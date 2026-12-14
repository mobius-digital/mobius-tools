/* Agency > Creator report (owner, the new look only, 2026-12-14). Step 3 of Cole's morning, after the Morning report
   (pages/morning) and the Buying check-in (pages/checkin). Its own page, not a section of the Morning report.

   One card per Trybe brand (the programs /api/trybe/week lists, less STOPPED), top to bottom:
     Questions to answer by noon   creator messages in #questions, #feedback-before-upload and #vip nobody on the team
                                   answered (/api/trybe/today); type the answer, Post answer = cday.say into that
                                   channel; Already answered = cday.handled (drops it off)
     3 to talk to                  new joiner, just posted, selling (else just approved, else quiet), each with a drafted
                                   line Cole edits; Copy puts it on the clipboard, Sent = cday.sent (14 day snooze)
     Videos                        waiting review (and 2+ days), approved not live
     Talk about today              approved videos not live = launch first; otherwise a post about this week's first idea,
                                   Post = cday.say into #this-week
     Monday race                   top 3 by Trybe sales, ranked, names only (never a count, never a dollar), Post = cday.race
     Week card                     the live card's title, status and ask (/api/amb/week)
   Then the Lucky card: the Lucky app's numbers (scorecard + week) and what Locus still lacks to make it a real card.
   Nothing posts without a tap. */

import { h } from '../../kit/v7-dom.js';
import { card, tile, btn, stateChip, stateBox, skeleton7, toast7 } from '../../kit/v7.js';
import { isSample } from '../../data.js';
import { write, setWriter } from '../../write.js';
import { isV7 } from '../../look.js';
import { session } from '../../session.js';
import * as R from './reads.js';
import { sampleWrite } from './sample.js';
import { css } from './style.js';

/* Grunk stopped creators on 2026-12-07: still keyed in Trybe, so it would show up in the programs list. */
const STOPPED = new Set(['brand_grunk_dolfer']);
const LUCKY = 'brand_lucky_golf';
const KIND = { new: 'New', posted: 'Just posted', sold: 'Selling, gone quiet', approved: 'Just approved', quiet: 'Quiet' };
const CH = { questions: '#questions', 'feedback-before-upload': '#feedback-before-upload', vip: '#vip' };
const errText = e => (typeof e === 'string' && e) || (e && (e.message || e.error)) || 'That did not go through. Try again.';
const sure = r => { if (r && r.error) throw new Error(r.error); return r; };
const when = iso => { const t = Date.parse(iso || ''); return t ? new Date(t).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''; };
const dayName = iso => { const t = Date.parse(String(iso || '').slice(0, 10) + 'T12:00:00Z'); return t ? new Date(t).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }) : ''; };
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const first = n => String(n || '').trim().split(/\s+/)[0] || '';

let TICKET = 0, EL = null;
let PROGS = [], TODAY = new Map(), CARDS = new Map(), RACE = new Map(), LUCKYC = null, LUCKYW = null, ERR = null;
const DONE = new Set();   // question ids, creator ids, race acts, talk acts handled this visit

async function tap(button, name, body, okText, after) {
  button.disabled = true;
  try { sure(await write(name, body)); toast7({ text: okText }); after && after(); }
  catch (e) { button.disabled = false; toast7({ text: errText(e) }); }
}

/* ---------- the top ---------- */
function flow() {
  const a = (href, n, label, on) => h('a', { href, 'aria-current': on ? 'page' : null }, h('span', { class: 'l7-num' }, String(n)), label);
  return h('nav', { class: 'cd7-flow', 'aria-label': 'The morning' },
    a('#/agency/all/morning/index', 1, 'Morning report'), a('#/agency/all/checkin/index', 2, 'Buying check-in'), a('#/agency/all/creatorday/index', 3, 'Creators', true));
}
function hero() {
  const ts = PROGS.map(p => TODAY.get(p.act_id)).filter(t => t && t.data);
  const q = ts.reduce((s, t) => s + ((t.data.questions || []).filter(x => !DONE.has(x.id)).length), 0);
  const ppl = ts.reduce((s, t) => s + ((t.data.people || []).filter(x => !DONE.has(t.data.act + x.creator_id)).length), 0);
  const old = ts.reduce((s, t) => s + (t.data.videos.review_old || 0), 0);
  const live = ts.reduce((s, t) => s + (t.data.videos.launch || 0), 0);
  const races = PROGS.filter(p => { const r = RACE.get(p.act_id); return r && r.text && !r.posted && !DONE.has('race' + p.act_id); }).length;
  const loading = ts.length < PROGS.length;
  const line = loading ? 'Reading every creator program...' : q ? `${plural(q, 'question', 'questions')} to answer by noon${races ? `, and ${plural(races, 'race post', 'race posts')} ready` : ''}.` : races ? `No questions waiting. ${plural(races, 'race post', 'race posts')} ready.` : 'No questions waiting. Talk to three creators per brand.';
  return [h('p', { class: 'cd7-hero' }, line), loading ? null : h('div', { class: 'cd7-tally' },
    tile({ label: 'Questions', text: String(q) }), tile({ label: 'Creators to talk to', text: String(ppl) }),
    tile({ label: 'Waiting review 2+ days', text: String(old) }), tile({ label: 'Approved, not live', text: String(live) }))];
}

/* ---------- one brand ---------- */
function questions(t) {
  const sec = h('div', { class: 'cd7-sec' }, h('h3', null, 'Questions to answer by noon'));
  if (!t.discord) { sec.append(h('p', { class: 'l7-wn' }, 'This brand has no creator Discord connected.')); return sec; }
  const list = (t.questions || []).filter(x => !DONE.has(x.id));
  if (!list.length) { sec.append(h('p', { class: 'l7-wn' }, 'Nobody is waiting on an answer.')); return sec; }
  for (const x of list) {
    const box = h('textarea', { 'aria-label': `Answer to ${x.who}` });
    box.value = first(x.who) + ', ';
    const row = h('div', { class: 'cd7-q' },
      h('div', { class: 'cd7-meta' }, `${x.who} in ${CH[x.channel] || '#' + x.channel}, ${when(x.at)}`),
      h('p', null, x.text || '(no text, a file or a sticker)'), box);
    const post = btn('Post answer', { aria: `Post the answer to ${x.who} in ${x.channel}`, onClick: () => {
      const text = box.value.trim(); if (text.length < first(x.who).length + 4) { toast7({ text: 'Write the answer first.' }); return; }
      tap(post, 'cday.say', { act: t.act, channel: x.channel, text, as: 'Cole' }, 'Posted in Discord', () => { DONE.add(x.id); write('cday.handled', { act: t.act, id: x.id }).catch(() => {}); paintBrand(t.act); });
    } });
    const done = btn('Already answered', { kind: 'quiet', onClick: () => tap(done, 'cday.handled', { act: t.act, id: x.id }, 'Marked answered', () => { DONE.add(x.id); paintBrand(t.act); }) });
    row.append(h('div', { class: 'cd7-acts' }, post, done, x.link && x.link !== '#' ? h('a', { href: x.link, target: '_blank', rel: 'noopener', class: 'l7-wn' }, 'Open in Discord') : null));
    sec.append(row);
  }
  return sec;
}
function people(t) {
  const sec = h('div', { class: 'cd7-sec' }, h('h3', null, '3 to talk to'));
  const list = t.people || [];
  if (!list.length) { sec.append(h('p', { class: 'l7-wn' }, 'Nobody new, nobody posting this week. Post the talk-about below.')); return sec; }
  for (const p of list) {
    const k = t.act + p.creator_id, gone = DONE.has(k);
    const box = h('textarea', { 'aria-label': `Message to ${p.name}` }); box.value = p.message || '';
    const on = p.since ? ' ' + dayName(p.since) : '';
    const why = p.kind === 'new' ? `joined${on}` : p.kind === 'posted' ? `sent a video${on}${p.pending ? ', waiting review' : ''}` : p.kind === 'approved' ? `approved${on}` : p.days != null ? `no new video in ${p.days} days` : '';
    const copy = btn('Copy', { kind: 'quiet', icon: 'copy', onClick: async () => { try { await navigator.clipboard.writeText(box.value); toast7({ text: 'Copied. Send it in Trybe or Discord.' }); } catch { toast7({ text: 'Copy did not work here. Select the text instead.' }); } } });
    const sent = btn(gone ? 'Sent' : 'I sent it', { kind: gone ? 'quiet' : '', disabled: gone, onClick: () => tap(sent, 'cday.sent', { act: t.act, creator_id: p.creator_id }, `Marked sent. ${p.first} drops off for 14 days.`, () => { DONE.add(k); paintBrand(t.act); }) });
    sec.append(h('div', { class: 'cd7-p' + (gone ? ' cd7-done' : '') },
      h('div', { class: 'cd7-who' }, h('strong', null, p.name), stateChip(p.kind === 'sold' ? 'good' : null, KIND[p.kind] || p.kind), h('span', { class: 'cd7-meta' }, why)),
      box, h('div', { class: 'cd7-acts' }, copy, sent)));
  }
  return sec;
}
function videos(t) {
  const v = t.videos || {};
  return h('div', { class: 'cd7-sec' }, h('h3', null, 'Videos'), h('div', { class: 'cd7-vids' },
    tile({ label: 'Waiting review', text: String(v.review || 0), sub: v.review_old ? h('div', null, stateChip('bad', `${v.review_old} for 2+ days`)) : null }),
    tile({ label: 'Approved, not live', text: String(v.launch || 0), sub: v.launch_stale ? h('div', null, stateChip('bad', `${v.launch_stale} for 3+ days`)) : null })));
}
function talk(t, wk) {
  const sec = h('div', { class: 'cd7-sec' }, h('h3', null, 'Talk about today'));
  const v = t.videos || {};
  if (v.launch > 0) { sec.append(h('p', null, stateChip('bad', 'Launch first'), ' ', `${plural(v.launch, 'approved video is', 'approved videos are')} not live yet. Get them into Meta before asking for new ones.`)); return sec; }
  const idea = wk && (wk.ideas || [])[0];
  if (!idea) { sec.append(h('p', { class: 'l7-wn' }, 'No idea on this week' + "'" + 's card to post about.')); return sec; }
  if (DONE.has('talk' + t.act)) { sec.append(h('p', { class: 'l7-wn' }, 'Posted in #this-week.')); return sec; }
  const box = h('textarea', { 'aria-label': 'Post for #this-week' });
  box.value = `This week's idea to film: ${idea.title}. Who's filming it first?${wk.hub_url || t.hub ? ` The how-to is here: ${wk.hub_url || t.hub}` : ''}`;
  const post = btn('Post in #this-week', { onClick: () => tap(post, 'cday.say', { act: t.act, channel: 'this-week', text: box.value.trim() }, 'Posted in #this-week', () => { DONE.add('talk' + t.act); paintBrand(t.act); }) });
  sec.append(box, h('div', { class: 'cd7-acts' }, post));
  return sec;
}
function race(t) {
  const r = RACE.get(t.act);
  const sec = h('div', { class: 'cd7-sec' }, h('h3', null, 'Monday race'));
  if (!r) { sec.append(h('p', { class: 'l7-wn' }, 'The race did not load.')); return sec; }
  if (!r.text) { sec.append(h('p', { class: 'l7-wn' }, r.skipped || 'Nothing to post this week.')); return sec; }
  sec.append(h('ol', { class: 'cd7-race' }, (r.top || []).slice(0, 3).map(x => h('li', null, ['🥇', '🥈', '🥉'][x.rank - 1] || x.rank + '.', ' ', x.name))));
  if (r.posted || DONE.has('race' + t.act)) { sec.append(stateChip('good', 'Posted')); return sec; }
  const post = btn(`Post in #${r.channel || 'winners'}`, { aria: `Post the race for ${t.name}`, onClick: () => tap(post, 'cday.race', { act: t.act }, 'Race posted', () => { DONE.add('race' + t.act); paintBrand(t.act); }) });
  sec.append(h('p', { class: 'cd7-meta' }, 'Names only. No sales or counts in the post.'), h('div', { class: 'cd7-acts' }, post));
  return sec;
}
function weekCard(wk) {
  const sec = h('div', { class: 'cd7-sec' }, h('h3', null, 'Week card'));
  const w = wk && wk.week;
  if (!w) { sec.append(h('p', null, stateChip('bad', 'No card'), ' ', 'This brand has no week card live.')); return sec; }
  sec.append(h('p', null, stateChip(w.status === 'live' ? 'good' : null, w.status === 'live' ? 'Live' : (w.status || 'Draft')), ' ', h('strong', null, w.title || 'Untitled')),
    w.ask && w.ask.text ? h('p', { class: 'cd7-meta' }, `Ask: ${w.ask.text}${w.ask.due ? `, by ${dayName(w.ask.due)}` : ''}`) : null);
  return sec;
}
function brandCard(p) {
  const x = TODAY.get(p.act_id);
  const c = card({ title: p.name });
  c.dataset.act = p.act_id;
  if (!x) { c.append(h('div', { class: 'cd7-sec' }, skeleton7('rows', { n: 3 }))); return c; }
  if (x.error) { c.append(stateBox({ kind: 'error', title: 'This brand did not load', text: errText(x.error), action: 'Try again', onAction: () => loadBrand(p.act_id, true) })); return c; }
  const t = x.data, wk = CARDS.get(p.act_id);
  c.append(questions(t), people(t), videos(t), talk(t, wk), race(t), weekCard(wk));
  return c;
}
function paintBrand(act) {
  const old = EL && EL.querySelector(`[data-act="${act}"]`), p = PROGS.find(x => x.act_id === act);
  if (old && p) old.replaceWith(brandCard(p));
  const hd = EL && EL.querySelector('.cd7-head'); if (hd) hd.replaceChildren(...hero().filter(Boolean));
}

/* ---------- Lucky ---------- */
function luckyCard() {
  const c = card({ title: 'Lucky Golf', sub: 'Organic, boosting and Aces. From the Lucky creator app.', cls: 'cd7-lucky' });
  const k = LUCKYC, w = LUCKYW, l7 = (k && k.last_7) || {};
  if (!k && !w) c.append(h('div', { class: 'cd7-sec' }, skeleton7('tiles')));
  else c.append(h('div', { class: 'cd7-sec' }, h('div', { class: 'cd7-tally' },
    tile({ label: 'Review queue', text: w && w.review != null ? String(w.review) : 'Not read' }),
    tile({ label: 'Clubhouse questions', text: w && w.discord != null ? String(w.discord) : 'Not read' }),
    tile({ label: 'Creator ads, 7 days', text: l7.spend != null ? '$' + Math.round(l7.spend).toLocaleString('en-US') : 'Not read', sub: l7.cpa != null ? h('div', { class: 'cd7-meta' }, `CPA $${Math.round(l7.cpa)}${l7.goal ? ` vs $${Math.round(l7.goal)} goal` : ''}`) : null }),
    tile({ label: 'Approved, launched', text: l7.approved != null ? `${l7.approved}, ${l7.launched ?? 0}` : 'Not read' }),
    tile({ label: 'Active creators', text: k && k.creators_active != null ? String(k.creators_active) : 'Not read', sub: k && k.new_joins_7 != null ? h('div', { class: 'cd7-meta' }, `${k.new_joins_7} joined this week`) : null }))));
  if (k && k.error) c.append(h('p', { class: 'cd7-sec l7-wn' }, k.error));
  c.append(h('div', { class: 'cd7-sec' }, h('h3', null, 'What Lucky needs to be a full card'),
    h('ul', { class: 'cd7-needs' },
      h('li', null, 'The Clubhouse questions themselves (who asked, the text, a link), not only the count.'),
      h('li', null, 'Each Ace' + "'" + 's posts this week, so we know who to talk to.'),
      h('li', null, 'Organic posts by creator and which ones are worth a boost.'),
      h('li', null, 'Named creators who joined, posted or got approved, for the 3 to talk to.'),
      h('li', null, 'One read route on creators.luckygolf.com (like /api/locus/review-queue) that sends all four. Locus has no Lucky creator data of its own.'))));
  return c;
}

/* ---------- painting and loading ---------- */
function paint() {
  if (!EL || !EL.isConnected) return;
  const page = h('div', { class: 'l7 cd7' }, flow(), h('div', { class: 'cd7-head' }, ...hero().filter(Boolean)));
  if (ERR) page.append(stateBox({ kind: 'error', title: 'The creator report did not load', text: errText(ERR), action: 'Try again', onAction: () => start(true) }));
  else if (!PROGS.length) page.append(h('div', { class: 'l7-card' }, skeleton7('rows', { n: 4 })));
  else page.append(h('div', { class: 'cd7-brands' }, ...PROGS.map(brandCard), luckyCard()));
  EL.replaceChildren(page);
}
async function loadBrand(act, fresh = false) {
  const my = TICKET;
  TODAY.delete(act); paintBrand(act);
  let r; try { r = await R.readToday(act, { fresh }); } catch (e) { r = { data: null, error: errText(e) }; }
  if (my !== TICKET || !EL) return;
  TODAY.set(act, r.data ? { data: r.data } : { error: r.error || 'Not read' });
  paintBrand(act);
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
  paint();
  for (const p of PROGS) loadBrand(p.act_id, fresh);
}

export default {
  title: 'Creator report',
  controls: [],
  render(el, ctx) {
    ctx.setHead && ctx.setHead({ title: 'Creator report' });
    if (!isV7()) { el.replaceChildren(h('div', { class: 'plain-body' }, h('p', null, 'The creator report opens in the new look. Turn it on from the top bar.'))); return; }
    const s = session() || {};
    if (s.role !== 'owner' || s.asClient) { el.replaceChildren(h('div', { class: 'l7' }, stateBox({ kind: 'noaccess', title: 'The creator report is the owner’s', text: 'It posts in every creator Discord.' }))); return; }
    css();
    if (isSample()) setWriter(sampleWrite);
    EL = el; DONE.clear();
    start();
  },
  cleanup() { TICKET++; EL = null; },
};
