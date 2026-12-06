/* Meetings > Past meetings (plan Track B, B4). One list, newest first: the finished team meetings and client calls
   (ah GET /api/calls/history) and the recordings (ah GET /api/meetings?open=0). A call opens read only on the same
   page (?call=<id>, ah GET /api/calls/open?id=): what Finish made, with links, and the lines typed on the call. Team
   notes stay out. Reopen lives on the meeting page only. A recording offers Pull tasks: POST /api/meetings/pull
   suggests up to five, the ticked ones are kept with one POST /api/meetings/keep. Team and owner only. */

import { h, ic, pill, addStyles, swap } from '../../kit.js';
import { block } from '../../kit/blocks.js';
import { empty, skeleton } from '../../kit/states.js';
import { toast } from '../../kit/overlay.js';
import { session, brandBySlug, can } from '../../session.js';
import { isSample, ApiError } from '../../data.js';
import { write, setWriter } from '../../write.js';
import { historyFor, recordingsFor, pollCall } from './reads.js';
import { sampleWrite, SAMPLE_BRANDS } from './sample.js';
import { pastList, typedLines, keepBody, minutes } from './model.js';
import { finishedBlock, stamp, firstName, dayWord } from './meeting.js';
import { CSS } from './styles.js';
import { isV7 } from '../../look.js';

const query = () => new URLSearchParams(String(location.hash).split('?')[1] || '');
const base = () => String(location.hash || '#/agency/all/meetings/past').split('?')[0];
/* a worker that answers 200 with { error } still said no */
const checked = r => { if (r && r.error) throw new ApiError(String(r.error), 200, r); return r; };
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

function brandOf(act) {
  const b = act ? brandBySlug(act) : null;
  if (b) return b;
  const s = SAMPLE_BRANDS.find(x => x.act_id === act);
  return s ? { id: act, slug: act.replace(/^brand_/, '').replace(/_/g, '-'), name: s.name } : null;
}
const nameMap = () => {
  const out = {};
  for (const b of SAMPLE_BRANDS) out[b.act_id] = b.name;
  for (const b of session().brands || []) out[b.id] = b.name;
  return out;
};

let STOP = null;
export default {
  title: 'Past meetings',
  controls: [],
  render(root, ctx) {
    if (STOP) STOP();
    /* the new look has its own page (past7.js, same reads and writes); the old look below is unchanged */
    if (isV7()) { let stop = null, gone = false; STOP = () => { gone = true; if (stop) stop(); }; import('./past7.js').then(M => { if (!gone) stop = M.runPast7(root, ctx); }); return; }
    addStyles('mt-css', CSS);
    STOP = run(root, ctx);
  },
  cleanup() { if (STOP) STOP(); STOP = null; },
};

function run(root, ctx) {
  let stopped = false, seq = 0;
  ctx.setHead({ title: 'Past meetings' });
  if ((ctx.session && ctx.session.role) === 'client') { root.append(empty({ title: 'The team\'s page', text: 'Meetings are run by the team.', icon: 'lock' })); return () => {}; }
  if (isSample()) setWriter(sampleWrite);
  const page = h('div', { class: 'mt' });
  root.append(page);

  const draw = () => { const id = query().get('call'); seq++; return id ? drawCall(id, seq) : drawList(seq); };
  const onQuery = () => draw();
  window.addEventListener('lx:query', onQuery);
  draw();

  async function drawList(my) {
    swap(page, h('h1', { class: 'mt-title mt-dup' }, 'Past meetings'), skeleton('line', 6));
    const [hist, rec] = await Promise.all([historyFor(), recordingsFor()]);
    if (stopped || my !== seq) return;
    const rows = pastList(hist.calls, rec.meetings);
    const notes = [hist.state === 'error' ? 'Could not read the past calls. ' + (hist.stateNote || '') : '', rec.state === 'error' ? 'Could not read the recordings. ' + (rec.stateNote || '') : ''].filter(Boolean);
    const list = rows.length ? h('ul', { class: 'mt-past' }, rows.map(row => (row.type === 'call' ? callRow(row) : recordingRow(row))))
      : empty({ title: 'No past meetings yet', text: 'A meeting shows here once it is finished.', icon: 'calendar' });
    swap(page, h('div', { class: 'mt-head' }, h('h1', { class: 'mt-title mt-dup' }, 'Past meetings'), h('span', { class: 'mt-week' }, rows.length ? plural(rows.length, 'meeting') : '')),
      block({ title: 'Finished calls and recordings', range: 'Newest first', source: 'The last 30 finished calls · Recordings: the last 60 days', share: false },
        ...notes.map(n => h('p', { class: 'mt-err' }, ic('alert'), h('span', null, n))), list));
  }

  function callRow(row) {
    const b = row.kind === 'client' ? brandOf(row.act) : null;
    const name = (row.kind === 'client' ? (b ? b.name + ' client call' : 'Client call') : 'Team meeting') + (row.date ? ', ' + dayWord(row.date) : '');
    const sub = [row.at ? 'Finished ' + stamp(row.at) : 'Finished', row.who ? 'by ' + firstName(row.who) : ''].filter(Boolean).join(' · ');
    return h('li', null, h('a', { class: 'mt-past-row', href: base() + '?call=' + encodeURIComponent(row.id), title: row.title },
      h('span', { class: 'mt-past-t' }, name), h('span', { class: 'mt-past-s' }, sub), h('span', { class: 'mt-past-r' }, pill('good', 'Finished'), ic('chevron'))));
  }

  function recordingRow(row) {
    const made = row.made ? [row.made.tasks ? plural(row.made.tasks, 'task') : '', row.made.asks ? plural(row.made.asks, 'ask') : ''].filter(Boolean).join(', ') : '';
    const sub = ['Recording', dayWord(row.date), minutes(row.duration), row.with.length ? 'with ' + row.with.join(', ') : '', made ? 'made ' + made : row.status === 'new' ? 'not filed yet' : ''].filter(Boolean).join(' · ');
    /* Pull tasks writes (meetings.pull, meetings.keep): no button for a view only teammate */
    const btn = can(ctx.session) ? h('button', { type: 'button', class: 'btn secondary sm' }, ic('plus'), 'Pull tasks') : null;
    const li = h('li', null, h('div', { class: 'mt-past-row' }, h('span', { class: 'mt-past-t' }, row.title), h('span', { class: 'mt-past-s' }, sub), h('span', { class: 'mt-past-r' }, btn)));
    if (btn) btn.addEventListener('click', () => pull(row, li, btn));
    return li;
  }

  /* Pull tasks: suggestions first (nothing is made), then the ticked ones in one keep */
  async function pull(row, li, btn) {
    const old = li.querySelector('.mt-pull'); if (old) { old.remove(); btn.setAttribute('aria-expanded', 'false'); return; }
    btn.disabled = true;
    let r;
    try { r = checked(await write('meetings.pull', { id: row.id })); }
    catch (e) { btn.disabled = false; toast(e.message || 'Could not read the call', { tone: 'bad' }); return; }
    btn.disabled = false;
    if (stopped) return;
    const box = h('div', { class: 'mt-pull' });
    li.append(box); btn.setAttribute('aria-expanded', 'true');
    const items = (r && r.items) || [];
    if (!items.length) { box.append(h('p', { class: 'muted' }, (r && r.why) || 'No task came out of this call.')); return; }
    const ticked = new Set(items.map((x, i) => (x.sure !== false ? i : -1)).filter(i => i >= 0));
    const keep = h('button', { type: 'button', class: 'btn primary sm' });
    const paintKeep = () => { keep.disabled = !ticked.size; keep.replaceChildren(ic('check'), ticked.size ? 'Keep ' + plural(ticked.size, 'task') : 'Tick a task to keep'); };
    const boxes = items.map((x, i) => {
      const cb = h('input', { type: 'checkbox' });
      cb.checked = ticked.has(i);
      cb.addEventListener('change', () => { if (cb.checked) ticked.add(i); else ticked.delete(i); paintKeep(); });
      const b = x.act ? brandOf(x.act) : null;
      return h('label', null, cb, h('span', null, x.text, h('small', null, ' ' + [b ? b.name : '', x.owner, x.due ? dayWord(x.due) : '', x.sure === false ? 'not sure' : ''].filter(Boolean).join(' · '))));
    });
    keep.addEventListener('click', async () => {
      keep.disabled = true;
      try {
        const k = checked(await write('meetings.keep', keepBody(row.id, items, ticked)));
        const made = (k && k.made) || [];
        swap(box, h('p', null, made.length ? plural(made.length, 'task') + ' added to Tasks.' : 'Nothing new: those tasks were already kept.'),
          ...((k && k.warnings) || []).map(w => h('p', { class: 'mt-warn' }, w)));
        toast(made.length ? plural(made.length, 'task') + ' added' + (isSample() ? '. Sample: nothing was sent.' : '') : 'Nothing new to add', { tone: made.length ? 'good' : 'quiet' });
      } catch (e) { paintKeep(); toast(e.message || 'Could not keep the tasks', { tone: 'bad' }); }
    });
    paintKeep();
    box.append(h('p', { class: 'muted' }, 'Suggested from the call. Nothing is made until you keep it.'), ...boxes, h('div', null, keep));
  }

  async function drawCall(id, my) {
    const back = h('a', { class: 'mt-back', href: base() }, ic('back'), 'All past meetings');
    swap(page, back, skeleton('line', 6));
    let r;
    try { r = await pollCall(id); } catch (e) {
      if (stopped || my !== seq) return;
      swap(page, back, empty({ title: 'Could not open the call', text: (e && e.message) || 'Check the connection and try again.', icon: 'alert' }));
      return;
    }
    if (stopped || my !== seq) return;
    const call = r && r.call;
    if (!call) { swap(page, back, empty({ title: 'No such call', icon: 'empty' })); return; }
    const client = call.kind === 'client';
    const b = client ? brandOf(call.act_id) : null;
    const head = h('div', { class: 'mt-head' }, h('h1', { class: 'mt-title' }, client ? (b ? 'Client call, ' + b.name : call.title || 'Client call') : 'Team meeting'),
      h('span', { class: 'mt-week' }, dayWord(call.date)), pill('quiet', 'Read only'));
    if (call.status !== 'finished') {
      const live = h('a', { class: 'btn secondary sm', href: '#/agency/all/meetings/' + (client ? 'client' + (b ? '?brand=' + encodeURIComponent(b.slug) : '') : 'team') }, 'Open the meeting');
      swap(page, back, head, block({ title: 'Not finished', share: false }, h('p', { class: 'muted' }, 'This call is open again. It runs on the meeting page.'), live));
      return;
    }
    /* names: the session's brands, else the name the Finish result carries; never a raw brand id */
    const fromResult = Object.fromEntries(((call.result && call.result.brands) || []).filter(r => r && r.brand_id && r.name).map(r => [r.brand_id, r.name]));
    const groups = typedLines(call.state, client ? 'client' : 'team', { ...fromResult, ...nameMap() }, dayWord);
    const typed = block({ title: 'Typed on this call', range: 'As it was when the call finished', source: client ? 'The call' : 'The call · Team notes are not shown here', share: false },
      groups.length ? h('div', { class: 'mt-typed' }, groups.map(g => h('div', null, client ? null : h('h3', null, g.name),
        h('dl', null, g.rows.map(row => [h('dt', null, row.label), h('dd', null, row.lines.length > 1 ? h('ul', null, row.lines.map(l => h('li', null, l))) : row.lines[0])]).flat()))))
        : h('p', { class: 'muted' }, 'Nothing typed on this call.'));
    /* the team's page: the team's Finish block (links, not filed counts, warnings, who) even for a client call */
    swap(page, back, head, finishedBlock(call, { client: false, brandOf }), typed);
  }

  return () => {
    stopped = true;
    window.removeEventListener('lx:query', onQuery);
    if (isSample()) setWriter(null);
  };
}
