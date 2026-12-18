/* Meetings > Team meeting and Client call. The screen a call runs from (pagebook meetings.md, plan Track A).
   A call is a walk down fixed steps: Scoreboard, one step per brand in the server's order, Agency, Finish (a client
   call: its one brand, then Finish). The address keeps the step (?step=<brand slug>), so a reload lands on it.
   Every number on a brand step is the brand's weekly report for the last full week, as it will be sent (the frozen
   data_json, draft or sent), drawn through the Reports blocks. The page works no number out.
   The typed band saves one box at a time (an op, never the whole state) through write.js, re-reads the call every
   4 seconds while visible and paints other people's typing into every box this tab has not touched.
   Finish sends v6: true: nothing is posted to Slack and no model is called.
   The page has no load(): it loads inside render, so a newer saved read (lx:fresh) never redraws a call mid typing. */

import { fixedLine } from '../../sources.js';
import { APP_NAME } from '../../config.js';
import { h, ic, pill, addStyles, svgNode, swap } from '../../kit.js';
import { block } from '../../kit/blocks.js';
import { kpiTile } from '../../kit/tile.js';
import { grainChart, phoneWidth } from '../../kit/ember.js';
import { adCard } from '../../kit/adcard.js';
import { empty, skeleton } from '../../kit/states.js';
import { toast, confirm } from '../../kit/overlay.js';
import { numText, columnText, wholeColumn } from '../../kit/number.js';
import { title } from '../../defs.js';
import { changes, changeSplit, plainStatus, sourceRows, adsState, adCreatives } from '../../metrics.js';
import { goalFor } from '../../goals.js';
import { localDate, windowFor, DEFAULT_TZ } from '../../window.js';
import { datesLabel, NONE } from '../../fmt.js';
import { sourceLogo } from '../../icons.js';
import { session, brandBySlug, can, onSession } from '../../session.js';
import { isSample, settingNow } from '../../data.js';
import { write, setWriter } from '../../write.js';
import { bestAds } from '../reports/model.js';
import { generateReport, madeWords } from '../reports/panel.js';
import { openCall, pollCall, tasksFor, boardFor, reportFor } from './reads.js';
import { sampleWrite } from './sample.js';
import { peekButton } from '../../kit/peek7.js';
import { steps as stepList, slugOf, BOXES, brandPath, topPath, textOp, rowOp, removeOp, boxKey, newRid, applyLocal, mergeRemote,
  finishPreview, clientBand, dueBy, taskCounts, boardColumns, queueAdd, afterSend, cleanLine, clockState, clockDefault, CLOCK_MINUTES, pager,
  runOp, runOf, openStep, movedPast, clockFrom, spentAfter } from './model.js';
import { CSS } from './styles.js';
/* the v7 look (isV7, ?v7=1): a CSS layer, the clock and stepper, the figures line. Behavior is the same code below. */
import { isV7 } from '../../look.js';
import { pageAsk } from '../../kit/v7.js';
import { MEET7_CSS } from './meeting7-css.js';
import { clock7, stepper7 } from './clock7.js';
import { answerLine, clock7State, byApp, ranSteps, platSplit } from './meet7-model.js';
import { typedLines } from './model.js';

const POLL_MS = 4000, TEXT_MS = 600, RETRY_MS = 3000, CLAIM_MS = 2 * 60e3;
const FROZEN_MODEL = 'tw_pixel';
const query = () => new URLSearchParams(String(location.hash).split('?')[1] || '');
function setParam(k, v) {
  const [path, q] = String(location.hash || '#/').split('?');
  const p = new URLSearchParams(q || '');
  if (v == null || v === '') p.delete(k); else p.set(k, v);
  const s = p.toString();
  try { history.replaceState(history.state, '', location.pathname + location.search + path + (s ? '?' + s : '')); } catch {}
}
const money = x => (x == null ? NONE : numText(x, 'money'));
const ratio = x => (x == null ? NONE : numText(x, 'ratio'));
const count = x => (x == null ? NONE : numText(x, 'count'));
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayWord = s => { if (!s) return ''; const d = new Date(s + 'T12:00:00Z'); return `${WD[d.getUTCDay()]} ${MON[d.getUTCMonth()]} ${d.getUTCDate()}`; };
const clock = (iso, tz = DEFAULT_TZ) => { try { return new Date(iso).toLocaleTimeString('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }); } catch { return ''; } };
const stamp = (iso, tz = DEFAULT_TZ) => { try { return new Date(iso).toLocaleString('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch { return ''; } };
/* the old auto finish stamp ("<app> (finished at noon)") reads as the app name, never the raw stamp */
const firstName = e => { if (byApp(e)) return APP_NAME; const w =String(e || '').split('@')[0].split(/[._-]/)[0]; return w ? w[0].toUpperCase() + w.slice(1) : 'the team'; };
/* the phone layout (B4): the same break the styles use */
const narrow = () => typeof matchMedia === 'function' && matchMedia('(max-width: 767px)').matches;
const KEEP = id => 'lx6_meet|' + id;
const kept = id => { try { return JSON.parse(sessionStorage.getItem(KEEP(id)) || 'null'); } catch { return null; } };
const PARK = id => 'lx6_meet_parked|' + id;
const keptParked = id => { try { return JSON.parse(sessionStorage.getItem(PARK(id)) || 'null'); } catch { return null; } };
const keepParked = (id, ops) => { try { if (ops && ops.length) sessionStorage.setItem(PARK(id), JSON.stringify(ops)); else sessionStorage.removeItem(PARK(id)); } catch {} };
const keep = (id, ops) => { try { if (ops && ops.length) sessionStorage.setItem(KEEP(id), JSON.stringify(ops)); else sessionStorage.removeItem(KEEP(id)); } catch {} };

/** The page module for one kind of call ('team' | 'client'). */

/** WRITES-26: the call's status after Reopen is the worker's answer (a Finish still running stays 'finishing'), never
    assumed 'live'. An answer with no status (sample mode) is 'live'. */
export const reopenedStatus = j => (j && typeof j.status === 'string' && j.status ? j.status : 'live');

export function meetingPage(kind) {
  let C = null;
  return {
    title: kind === 'client' ? 'Client call' : 'Team meeting',
    controls: [],
    /* the v7 attribution line: the call's numbers are Triple Whale, last platform click (FROZEN_MODEL) */
    attrLine: fixedLine(FROZEN_MODEL),
    render(root, ctx) {
      addStyles('mt-css', CSS);
      if (isV7()) addStyles('mt7-css', MEET7_CSS);
      C = controller(root, ctx, kind);
      C.start();
    },
    cleanup() { if (C) C.stop(); C = null; },
  };
}

function controller(root, ctx, kind) {
  const C = {
    kind, call: null, brands: [], team: [], state: {}, rev: 0, pending: [], typing: new Set(), focus: null,
    saving: false, timers: new Map(), retry: null, poll: null, stopped: false, steps: [], step: null,
    paints: new Map(), cache: new Map(), act: null, today: localDate(DEFAULT_TZ), lastSaved: null, saveErr: null,
    parked: [], single: 0, saveSeq: 0, next: null,
  };
  const v7 = isV7();
  const page = h('div', { class: 'mt' + (v7 ? ' l7 mt7' : '') });
  /* v7 only: the head card (where we are + the clock, then the steps) and this call's decisions so far */
  const whereEl = h('div', { class: 'mt7-where' }), decidedEl = h('section', { class: 'mt7-decided', 'aria-labelledby': 'mt7-dec-h' });
  let answerEl = null;
  const headEl = h('div', { class: 'mt-head' }), pillsEl = h('nav', { class: 'mt-pills', 'aria-label': 'Steps' }), stepEl = h('div', { class: 'mt-step' }), footEl = h('div', { class: 'mt-foot mt-pager' });
  const clockSlot = h('div', { class: 'mt-clock-slot' });
  const saveEl = h('span', { class: 'mt-save', role: 'status', 'aria-live': 'polite' });
  const role = ctx.session && ctx.session.role;
  const finished = () => !!(C.call && C.call.status === 'finished');
  /* a Finish running now (here or in another tab); one older than the worker's claim window was cut off */
  const finishing = () => !!(C.call && C.call.status === 'finishing');
  /* 2026-12-06 audit (C-18): a call the app closed (the old noon auto finish) was not run by anyone: its steps say
     "Not run" unless something was typed on them, and the head says who closed it */
  const closedByApp = () => finished() && byApp(C.call.finished_by);
  const finishedPill = () => (closedByApp()
    ? pill('warn', 'Not run, closed by ' + APP_NAME + ' ' + clock(C.call.finished_at))
    : pill('good', 'Finished ' + clock(C.call.finished_at) + (isClient ? '' : ' by ' + firstName(C.call.finished_by))));
  const staleFinish = () => finishing() && !C.finishingHere && Date.now() - Date.parse(C.call.updated_at || 0) > CLAIM_MS;
  const isClient = kind === 'client';
  /* the report state chip: Reports says "Read drafted" (its read is drafted); in a meeting it reads as the report */
  /* 2026-12-06 audit (C-48): "Drafted" and "Report drafted" sat side by side for two different states. In a meeting
     the report is the subject, so the words say which part is drafted. */
  const chipWord = t => (t === 'Read drafted' ? 'Summary drafted' : t === 'Drafted' ? 'Report drafted' : t);

  /* ---------- start ---------- */
  C.start = async () => {
    ctx.setHead({ title: isClient ? 'Client call' : 'Team meeting' });
    if (role === 'client') { root.append(empty({ title: 'The team\'s page', text: 'Meetings are run by the team.', icon: 'lock' })); return; }
    /* a view only teammate: every box and button here writes (calls.state on each keystroke), so it gets the note */
    if (!can(ctx.session)) { root.append(empty({ title: 'View only', text: 'Your login can look, not change things, and a meeting is all changes. Ask an admin on your team.', icon: 'lock' })); return; }
    if (isSample()) setWriter(sampleWrite);
    root.append(page);
    page.append(skeleton('tile', 4));
    if (isClient) {
      const want = query().get('brand');
      const b = want ? brandBySlug(want) : null;
      if (!b) {
        /* 2026-12-06 audit (C-8): the picker listens for the pick itself. It used to return before the lx:query listener
           was added, so a picked brand changed the address and nothing else. A brand in the address the session has
           not loaded yet opens as soon as the brands arrive. */
        window.addEventListener('lx:query', onQuery);
        if (want) C.offSession = onSession(() => { if (!C.stopped && brandBySlug(want)) restart(); });
        return pickBrand();
      }
      C.act = b.id;
    }
    let open;
    try { open = await openCall(isClient ? 'client' : 'monday', C.act, C.today); }
    catch (e) { return failed(e); }
    if (C.stopped) return;
    C.call = open.call; C.brands = open.brands || []; C.team = open.team || [];
    C.rev = +C.call.rev || 0;
    C.state = C.call.state || {};
    /* typing a save never landed for (a closed tab, the network): put it back and send it again */
    const waiting = kept(C.call.id);
    C.parked = keptParked(C.call.id) || [];
    if (Array.isArray(waiting) && waiting.length) {
      /* on a finished call it waits for a Reopen in this tab, never replayed over newer words on its own */
      if (finished()) { C.parked = queueAdd(C.parked, waiting); keep(C.call.id, []); keepParked(C.call.id, C.parked); }
      else { C.pending = waiting; C.state = applyLocal(C.state, waiting); }
    }
    C.steps = stepList(isClient ? 'client' : 'team', C.brands, C.act);
    /* where the meeting is (2026-12-18): the step the address names, else the one the meeting was on; the address then
       carries it, so Back and a copied link land on it too */
    C.step = openStep(C.steps, query().get('step'), runOf(C.state));
    if (C.step) setParam('step', C.step.id);
    C.stepOpened = Date.now();
    if (!finished() && C.step) {
      const r = runOf(C.state), patch = {};
      if (r.step !== C.step.id) { patch.step = C.step.id; patch.step_at = new Date().toISOString(); }
      /* a clock this browser kept before the clock moved to the call goes up once, so it keeps running everywhere */
      const old = settingNow('meet.clock:' + C.call.id, null);
      if (!r.clock && old && typeof old === 'object' && (old.at || old.held)) patch.clock = clockFrom(null, old, isClient ? 'client' : 'team');
      if (Object.keys(patch).length) C.state = applyLocal(C.state, [runOp(patch)]), C.pending = queueAdd(C.pending, [runOp(patch)]), keep(C.call.id, C.pending);
    }
    if (v7) swap(page, headEl, h('section', { class: 'mt7-top', 'aria-label': 'Where we are' }, h('div', { class: 'mt7-top-r' }, whereEl, clockSlot), pillsEl), stepEl, decidedEl, footEl);
    else swap(page, headEl, pillsEl, clockSlot, stepEl, footEl);
    drawHead(); drawPills(); drawStep(); drawFoot();
    if (C.pending.length) flush();
    C.poll = setInterval(tick, POLL_MS);
    C.clockTimer = setInterval(() => { if (C.clock) C.clock.paint(); }, 15e3);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('lx:query', onQuery);
  };
  C.stop = () => {
    /* typing still in its debounce is sent (or kept in this tab), never dropped */
    if (!C.stopped) fireTimers();
    C.stopped = true;
    if (C.stepRO) C.stepRO.disconnect();
    clearInterval(C.poll); clearInterval(C.clockTimer); clearTimeout(C.retry);
    if (C.next) C.next.stop();
    if (C.offSession) { C.offSession(); C.offSession = null; }
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('lx:query', onQuery);
    document.body.classList.remove('mt-present');
    if (isSample()) setWriter(null);
  };
  const onVis = () => { if (document.visibilityState === 'visible') tick(); };
  /* a brand picked on a client call changes ?brand= (the router does not redraw for a query change) */
  /* a new controller replaces this one; this one's stop() stops it too, so the page's cleanup reaches it */
  const restart = () => { C.stop(); swap(root); C.stopped = true; const n = controller(root, ctx, kind); C.next = n; n.start(); };
  const onQuery = () => { if (isClient && query().get('brand') && (!C.act || brandBySlug(query().get('brand'))?.id !== C.act)) restart(); };

  function failed(e) {
    const retry = h('button', { type: 'button', class: 'btn secondary' }, ic('refresh'), 'Try again');
    retry.addEventListener('click', restart);
    swap(page, empty({ title: 'Could not open the call', text: (e && e.message) || 'Check the connection and try again.', icon: 'alert', action: retry }));
  }
  function pickBrand() {
    const list = (session().brands || []).filter(b => b.status !== 'paused');
    swap(page, block({ title: 'Client call', range: 'Pick the brand on the call', share: false },
      h('ul', { class: 'mt-list' }, list.map(b => {
        const href = String(location.hash).split('?')[0] + '?brand=' + encodeURIComponent(b.slug);
        /* the pick opens the call right here: the address is set and the page redrawn, never left to a hashchange */
        const a = h('a', { class: 'mt-t', href }, b.name);
        a.addEventListener('click', e => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
          e.preventDefault();
          setParam('brand', b.slug);
          restart();
        });
        return h('li', null, a);
      }))));
  }

  /* ---------- head, pills, foot ---------- */
  function weekLabel() { const b = brandOf(C.act || (C.brands[0] && C.brands[0].act_id)); const tz = b ? b.tz : DEFAULT_TZ; const t = localDate(tz); const from = lastMonday(t); return datesLabel(from, addDays(from, 6)); }
  function drawHead() {
    const present = h('button', { type: 'button', class: 'btn secondary sm mt-present-b', 'aria-pressed': String(document.body.classList.contains('mt-present')) }, ic('external'), 'Present');
    present.addEventListener('click', () => { const on = document.body.classList.toggle('mt-present'); present.setAttribute('aria-pressed', String(on)); present.lastChild.textContent = on ? 'End present' : 'Present'; });
    const b = isClient ? C.brands.find(x => x.act_id === C.act) : null;
    if (v7) {
      const ask = pageAsk({ q: 'Where are we in this meeting, and what did it decide?', a: ' ' });
      answerEl = ask.querySelector('span');
      swap(headEl, ask,
        h('div', { class: 'mt7-meta' }, h('span', { class: 'mt-week' }, (isClient ? 'Client call, ' + (b ? b.name : '') + ', ' : 'Team meeting, ') + 'week of ' + weekLabel()),
          finishing() ? pill('warn', staleFinish() ? 'Finish cut off' : 'Finishing') : null,
          finished() ? finishedPill() : null,
          h('span', { class: 'sp' }), saveEl, present),
        h('p', { class: 'mt-model' }, 'Numbers from each brand\'s weekly report as it will be sent. Spend from each platform. Sales credited by Triple Whale last platform click.'));
      paintSave(); paintAnswer();
      return;
    }
    swap(headEl, 
      h('h1', { class: 'mt-title' + (isClient ? '' : ' mt-dup') }, isClient ? 'Client call, ' + (b ? b.name : '') : 'Team meeting'),
      h('span', { class: 'mt-week' }, weekLabel()),
      finishing() ? pill('warn', staleFinish() ? 'Finish cut off' : 'Finishing') : null,
      finished() ? finishedPill() : null,
      h('span', { class: 'sp' }), saveEl, present,
      h('p', { class: 'mt-model' }, 'Numbers from each brand\'s weekly report as it will be sent. Spend from each platform. Sales credited by Triple Whale last platform click.'));
    paintSave();
  }
  function paintSave() {
    if (C.saveErr) { saveEl.className = 'mt-save bad'; saveEl.textContent = C.saveErr; return; }
    saveEl.className = 'mt-save';
    saveEl.textContent = C.saving || C.pending.length || C.typing.size ? 'Saving' : C.lastSaved ? 'Saved ' + clock(C.lastSaved) : '';
  }
  /* v7: the answer line under the question, from the step and the clock */
  function paintAnswer() {
    if (!v7 || !answerEl || !C.call) return;
    const v = clockNow();
    const made = finished() ? (pv => (pv.nothing ? '' : pv.rows.map(r => r.name + ': ' + (isClient ? clientWords(r.asks, r.tasks) : r.text)).concat(pv.agency ? ['Agency: ' + pv.agency.text] : []).join('. ')))(finishPreview(C.state, isClient ? 'client' : 'team', C.brands, C.act)) : '';
    answerEl.textContent = answerLine({ list: C.steps, currentId: C.step && C.step.id, clock: finished() ? null : clock7State(v, { steps: C.steps.length }), finished: finished(), made, app: closedByApp() ? APP_NAME : false });
  }
  function drawPills() {
    if (v7) {
      const ran = closedByApp() ? ranSteps(C.state, C.steps) : null;
      const st = stepper7(C.steps, C.step && C.step.id, { finished: finished(), ran, done: new Set(runOf(C.state).done || []), onGo: go });
      swap(pillsEl, st.list);
      swap(whereEl, h('span', { class: 'mt7-count' }, ran ? (ran.size ? `Not run, ${ran.size} of ${C.steps.length} steps typed on` : 'Not run') : finished() ? 'Finished, ' + C.steps.length + ' steps' : st.count), h('h2', { class: 'mt7-now' }, C.step ? C.step.label : ''),
        C.step && C.step.kind === 'brand' && !isClient && C.step.strat ? h('span', { class: 'mt7-strat' }, 'Strategist ' + C.step.strat) : null);
    } else swap(pillsEl, ...C.steps.map(s => {
      const b = h('button', { type: 'button', class: 'mt-pill', 'aria-current': s === C.step ? 'step' : null }, s.kind === 'finish' && finished() ? ic('check') : null, s.label);
      b.addEventListener('click', () => go(s));
      return b;
    }));
    if (v7 && C.clock && C.clock.noteStep) C.clock.noteStep();
    /* the pill row scrolls sideways on a narrow screen: keep the current step in view (the row only, never the page) */
    const on = pillsEl.querySelector('[aria-current="step"]');
    /* v7: the row that scrolls is the list inside the nav; its edges fade where more steps sit out of view */
    const row = v7 ? pillsEl.querySelector('.mt7-steps') : pillsEl;
    if (on && row && pillsEl.isConnected) {
      try {
        const pr = row.getBoundingClientRect(), r = on.getBoundingClientRect(), pad = v7 ? 48 : 16;
        if (r.left < pr.left + pad) row.scrollLeft += r.left - pr.left - pad;
        else if (r.right > pr.right - pad) row.scrollLeft += r.right - pr.right + pad;
      } catch {}
    }
    if (v7 && row) {
      const fade = () => { const max = row.scrollWidth - row.clientWidth; row.classList.toggle('fade-l', row.scrollLeft > 2); row.classList.toggle('fade-r', max - row.scrollLeft > 2); };
      row.addEventListener('scroll', fade, { passive: true });
      if (C.stepRO) C.stepRO.disconnect();
      if (typeof ResizeObserver !== 'undefined') (C.stepRO = new ResizeObserver(fade)).observe(row);
      fade();
    }
    drawClock();
  }
  /* the clock and the step timer, read from the call (state.run) and saved like a box */
  const clockKind = () => (isClient ? 'client' : 'team');
  const clockNow = () => clockFrom(runOf(C.state).clock, settingNow('meet.clock:' + C.call.id, null), clockKind());
  const saveRun = patch => { if (finished() || !C.call) return; send([runOp(patch)]); };
  /* the step timer: when this visit opened, less the minutes the step already had (minutes are kept per step) */
  const stepSince = () => {
    const r = runOf(C.state), t = Date.parse(r.step_at || ''), had = (C.step && r.spent && +r.spent[C.step.id]) || 0;
    const at = C.step && r.step === C.step.id && isFinite(t) ? t : C.stepOpened;
    return at ? at - had : null;
  };
  /* the clock: hidden on a finished call */
  function drawClock() {
    if (finished()) paintAnswer();
    if (finished()) { C.clock = null; swap(clockSlot); return; }
    if (!C.clock) {
      if (v7) {
        const k = clock7(C.call, clockKind(), C.steps.length, { load: clockNow, save: v => saveRun({ clock: v }), stepSince, hasNext: () => C.steps.indexOf(C.step) < C.steps.length - 1, onPaint: () => paintAnswer() });
        C.clock = k;
      } else C.clock = clockBar(C.call, clockKind(), C.steps.length, { load: clockNow, save: v => saveRun({ clock: v }) });
    }
    if (C.clock.el.parentNode !== clockSlot) swap(clockSlot, C.clock.el);
    C.clock.paint();
  }
  function go(s) {
    if (!s || s === C.step) return;
    const r = runOf(C.state), from = C.step && C.step.id;
    const done = movedPast(r.done, C.steps, from, s.id);
    const spent = r.step === from ? spentAfter(r.spent, from, r.step_at) : r.spent || {};
    C.step = s; setParam('step', s.id); C.stepOpened = Date.now();
    saveRun({ step: s.id, step_at: new Date().toISOString(), done, spent });
    drawPills(); drawStep(); drawFoot();
    try { window.scrollTo(0, 0); } catch {}
  }
  /* v7: what this call has decided so far, read only, from the typed state (team notes never shown) */
  function drawDecided() {
    if (!v7) return;
    const names = Object.fromEntries(C.brands.map(b => [b.act_id, b.name]));
    const groups = typedLines(C.state, isClient ? 'client' : 'team', names, dayWord);
    const n = groups.reduce((a, g) => a + g.rows.reduce((x, r) => x + r.lines.length, 0), 0);
    swap(decidedEl, h('div', { class: 'mt7-dec-h' }, h('h2', { id: 'mt7-dec-h' }, finished() ? 'Decisions' : 'Decided so far'), h('span', { class: 'l7-win' }, n ? n + (n === 1 ? ' line' : ' lines') : finished() ? 'Nothing decided' : 'Nothing yet')),
      groups.length ? h('div', { class: 'mt7-dec-g' }, groups.map(g => h('div', { class: 'mt7-dec-b' }, isClient ? null : h('h3', null, g.name),
        h('dl', null, g.rows.map(row => [h('dt', null, row.label), h('dd', null, row.lines.length > 1 ? h('ul', null, row.lines.map(l => h('li', null, l))) : row.lines[0])]).flat()))))
        : h('p', { class: 'mt7-dec-none' }, closedByApp() ? 'Nobody ran this meeting. ' + APP_NAME + ' closed it and nothing was decided.' : finished() ? 'Nothing was typed on this call.' : 'Lines typed in the band under each step gather here as the call goes.'));
  }
  function drawFoot() {
    drawDecided(); paintAnswer();
    const i = C.steps.indexOf(C.step);
    const back = h('button', { type: 'button', class: 'btn ghost', disabled: i <= 0 }, ic('back'), 'Back');
    back.addEventListener('click', () => go(C.steps[i - 1]));
    const next = h('button', { type: 'button', class: 'btn primary', disabled: i >= C.steps.length - 1 }, 'Next', ic('arrow'));
    next.addEventListener('click', () => go(C.steps[i + 1]));
    const pv = finishPreview(C.state, isClient ? 'client' : 'team', C.brands, C.act);
    const nBrands = C.steps.filter(s => s.kind === 'brand').length;
    const where = C.step && C.step.kind === 'brand' && !isClient ? `${C.step.label}, ${C.steps.filter(s => s.kind === 'brand').indexOf(C.step) + 1} of ${nBrands} brands` : '';
    /* a phone shows "3 of 9 brands" (or the step's name) between Back and Next */
    const pg = pager(C.steps, C.step && C.step.id);
    swap(footEl, back, h('span', { class: 'muted mt-where' }, where), h('span', { class: 'mt-pg', 'aria-hidden': 'true' }, pg.label), h('span', { class: 'sp' }),
      finished() ? null : h('span', { class: 'mt-will' }, pv.nothing ? 'Nothing typed yet' : isClient ? 'Finish files: ' + clientWords(pv.rows.reduce((a, r) => a + r.asks, 0), pv.rows.reduce((a, r) => a + r.tasks, 0)) : 'Finish will make: ' + [pv.rows.reduce((a, r) => a + r.tasks, 0) + (pv.agency ? pv.agency.tasks : 0), pv.rows.reduce((a, r) => a + r.asks, 0)].map((n, k) => n ? n + (k ? (n === 1 ? ' ask' : ' asks') : (n === 1 ? ' task' : ' tasks')) : '').filter(Boolean).concat((n => (n ? [n + ' This week line' + (n === 1 ? '' : 's')] : []))(pv.rows.reduce((a, r) => a + r.client, 0))).join(', ')),
      next);
  }

  /* ---------- saving: one box at a time ---------- */
  const dirty = () => {
    const out = new Set(C.typing);
    if (C.focus) out.add(C.focus);
    for (const op of C.pending) out.add(op.upsert ? boxKey(op.path, op.upsert.rid) : 'remove' in op ? boxKey(op.path, op.remove) : boxKey(op.path));
    return out;
  };
  function send(ops) {
    if (finished()) return;
    /* new typing: the last refused change has been seen */
    C.refused = null;
    C.state = applyLocal(C.state, ops);
    C.pending = queueAdd(C.pending, ops);
    keep(C.call.id, C.pending);
    paintSave(); drawFoot();
    flush();
  }
  /* send what is still in a text box's debounce (Finish, leaving the page) instead of dropping it */
  function fireTimers() { C.timers.forEach(t => { clearTimeout(t.timer); t.fire(); }); C.timers.clear(); }
  async function flush() {
    if (C.saving || C.stopped || !C.pending.length) return;
    C.saving = true; C.saveSeq++; clearTimeout(C.retry); C.retry = null;
    /* after a refused batch, the ops go one at a time so one bad box never loses the others */
    const ops = C.single > 0 ? C.pending.slice(0, 1) : C.pending.slice();
    let again = false;
    try {
      const r = await write('calls.state', { id: C.call.id, ops });
      /* by identity: typing queued while this save was in the air stays queued (M1) */
      C.pending = afterSend(C.pending, ops);
      if (C.single > 0) C.single--;
      keep(C.call.id, C.pending);
      C.saveErr = C.refused || null; C.lastSaved = (r && r.at) || new Date().toISOString();
      if (r && r.rev != null) C.rev = Math.max(C.rev, +r.rev);
      if (r && r.state) { C.state = mergeRemote(C.state, applyLocal(r.state, C.pending), dirty()); repaint(); }
      again = true;
    } catch (e) {
      if (e && e.status === 400 && /finished/i.test(e.message || '')) {
        /* the call was finished by someone else: keep the typing in this tab for a Reopen, never drop it */
        C.parked = queueAdd(C.parked, C.pending); C.pending = []; C.single = 0;
        keep(C.call.id, []); keepParked(C.call.id, C.parked);
        C.saveErr = 'Not saved: the call was finished. Your typing is kept in this tab and goes in if the call is reopened.';
        tick();
      } else if (e && e.status === 400 && ops.length > 1) {
        C.single = ops.length; again = true;
      } else if (e && e.status === 400) {
        C.pending = afterSend(C.pending, ops); if (C.single > 0) C.single--;
        keep(C.call.id, C.pending);
        C.saveErr = C.refused = 'Not saved: ' + (e.message || 'the server refused it');
        again = true;
      } else {
        C.saveErr = 'Not saved. Your typing is kept in this tab. Trying again.';
        C.retry = setTimeout(flush, RETRY_MS);
      }
    } finally {
      C.saving = false; paintSave();
      if (again && C.pending.length && !C.retry) flush();
    }
  }
  /* the poll: another person's typing lands in every box this tab has not touched */
  async function tick() {
    if (C.stopped || !C.call || (typeof document !== 'undefined' && document.visibilityState === 'hidden') || C.saving) return;
    const seq = C.saveSeq;
    let r;
    try { r = await pollCall(C.call.id); } catch { return; }
    if (C.stopped || !r || !r.call) return;
    const was = C.call.status;
    /* an answer older than a save made while it was in the air would rewind the screen (S1): drop it */
    if (r.call.status === was && (C.saving || seq !== C.saveSeq || +r.call.rev < C.rev)) return;
    const changed = +r.call.rev !== C.rev || r.call.status !== was;
    C.call = { ...C.call, ...r.call, state: undefined };
    if (!changed) return;
    C.rev = +r.call.rev || 0;
    C.state = mergeRemote(C.state, applyLocal(r.call.state || {}, C.pending), dirty());
    if (r.call.status !== was) {
      if (r.call.status === 'live') replayParked();
      drawHead(); drawPills(); drawStep(); drawFoot(); return;
    }
    repaint(); drawFoot();
    /* someone started, paused or reset the clock on another computer */
    if (C.clock) C.clock.paint();
  }
  /* typing refused because the call was finished goes in once the call is open again (S4) */
  function replayParked() {
    if (!C.parked.length) return;
    const ops = C.parked; C.parked = []; keepParked(C.call.id, []);
    C.saveErr = null;
    send(ops);
  }
  function repaint() { const d = dirty(); C.paints.forEach((paint, key) => { if (!d.has(key)) paint(); }); }

  /* ---------- the typed boxes ---------- */
  const at = path => path.reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), C.state);
  function textBox(path, box, { rows = 3, hiddenLabel = false } = {}) {
    const key = boxKey(path), id = 'mt-' + key.replace(/[^a-z0-9]/gi, '-');
    const ta = h('textarea', { id, rows: String(rows), spellcheck: 'true', readonly: finished() ? '' : null });
    ta.value = String(at(path) || '');
    ta.addEventListener('focus', () => { C.focus = key; });
    ta.addEventListener('blur', () => { C.focus = null; const t = C.timers.get(key); if (t) { clearTimeout(t.timer); C.timers.delete(key); C.typing.delete(key); send([textOp(path, ta.value)]); } });
    ta.addEventListener('input', () => {
      if (finished()) return;
      C.typing.add(key); paintSave();
      const t = C.timers.get(key); if (t) clearTimeout(t.timer);
      const fire = () => { C.timers.delete(key); C.typing.delete(key); send([textOp(path, ta.value)]); };
      C.timers.set(key, { timer: setTimeout(fire, TEXT_MS), fire });
    });
    C.paints.set(key, () => { if (document.activeElement !== ta) ta.value = String(at(path) || ''); });
    return h('div', { class: 'mt-box' }, h('label', { for: id, class: hiddenLabel ? 'sr' : null }, box.label), ta, h('p', { class: 'mt-goes' }, box.goes));
  }
  /* a list box: one row per line, Enter adds; Tasks rows are split into owner and due by calls.parse */
  function listBox(path, box, { act = '', parse = false, owner = true } = {}) {
    const key = boxKey(path), id = 'mt-' + key.replace(/[^a-z0-9]/gi, '-');
    const ul = h('ul', { class: 'mt-list' });
    const paint = () => {
      const rows = (at(path) || []).filter(x => x && cleanLine(x.text));
      swap(ul, ...rows.map(x => {
        const rm = h('button', { type: 'button', class: 'mt-x', 'aria-label': 'Remove ' + x.text, disabled: finished() }, ic('close'));
        rm.addEventListener('click', () => send([removeOp(path, x.rid)]));
        return h('li', { class: x.on === false ? 'off' : '' }, h('span', { class: 'mt-t' }, x.text),
          owner && x.owner ? h('span', { class: 'mt-w' }, x.owner) : null, owner && x.due ? h('span', { class: 'mt-w' }, dayWord(x.due)) : null, finished() ? null : rm);
      }));
    };
    C.paints.set(key, paint);
    paint();
    const input = h('input', { type: 'text', id, placeholder: finished() ? '' : 'Type and press Enter', readonly: finished() ? '' : null, autocomplete: 'off' });
    input.addEventListener('keydown', async e => {
      if (e.key !== 'Enter' || finished()) return;
      e.preventDefault();
      const text = cleanLine(input.value);
      if (!text) return;
      input.value = '';
      const rid = newRid();
      send([rowOp(path, { rid, text, ...(owner ? { owner: '', due: '' } : {}), on: true })]);
      paint();
      if (parse) {
        /* owner and due from the words (read only: the parse writes nothing) */
        try {
          const p = await write('calls.parse', { text, act });
          /* the row may have been removed while the parse ran: never bring it back empty */
          const still = (at(path) || []).some(x => x && x.rid === rid);
          if (still && p && (p.owner || p.due)) { send([rowOp(path, { rid, owner: p.owner || '', due: p.due || '' })]); paint(); }
        } catch {}
      }
    });
    return h('div', { class: 'mt-box' }, h('label', { for: id }, box.label), ul, finished() ? null : input, h('p', { class: 'mt-goes' }, box.goes));
  }
  function band(act) {
    if (isClient) {
      return h('section', { class: 'mt-band', 'aria-labelledby': 'mt-band-h' }, h('h2', { id: 'mt-band-h' }, 'Call notes'),
        h('div', { class: 'mt-band-g' },
          textBox(topPath('news'), BOXES.news, { rows: 3 }),
          h('div', { class: 'mt-box' }, listBox(topPath('asks'), BOXES.casks, { act, owner: false }), listBox(topPath('promised'), BOXES.promised, { act, parse: false, owner: false }))));
    }
    return h('section', { class: 'mt-band', 'aria-labelledby': 'mt-band-h' }, h('h2', { id: 'mt-band-h' }, 'Call notes'),
      h('div', { class: 'mt-band-g' },
        h('div', { class: 'mt-box' }, textBox(brandPath(act, 'client'), BOXES.client, { rows: 3 }), textBox(brandPath(act, 'plan'), BOXES.plan, { rows: 3 })),
        h('div', { class: 'mt-box' }, listBox(brandPath(act, 'jobs'), BOXES.jobs, { act, parse: true }), listBox(brandPath(act, 'asks'), BOXES.asks, { act, owner: false }))),
      h('details', { class: 'mt-notes' }, h('summary', null, BOXES.read.label), textBox(brandPath(act, 'read'), BOXES.read, { rows: 3, hiddenLabel: true })));
  }

  /* ---------- steps ---------- */
  function drawStep() {
    C.paints.clear();
    const s = C.step;
    if (!s) { swap(stepEl, empty({ title: 'No brands on this call', text: 'The brand list did not come back.', icon: 'empty' })); return; }
    if (s.kind === 'score') return scoreStep();
    if (s.kind === 'agency') return agencyStep();
    if (s.kind === 'finish') return finishStep();
    return brandStep(s);
  }

  function brandOf(act) {
    const meta = C.brands.find(x => x.act_id === act);
    const b = act ? brandBySlug(act) : null;
    return b || (meta ? { id: act, slug: slugOf(meta.name), name: meta.name, tz: DEFAULT_TZ, currency: 'USD', connections: null } : null);
  }
  function loadBrand(act) {
    if (C.cache.has(act)) return C.cache.get(act);
    const b = brandOf(act);
    const today = localDate(b.tz);
    const rep = reportFor(b, today).catch(e => ({ read: 'error', note: e.message, state: { text: 'Not read', tone: 'warn' } }));
    const winP = rep.then(r => (r.p ? { ...windowFor(b, { preset: 'custom', from: r.p.from, to: r.p.to }), label: datesLabel(r.p.from, r.p.to) } : null));
    const x = {
      b, today, rep,
      goals: rep.then(r => (r.p ? Promise.all([goalFor(b, 'store_mer', { from: r.p.from, date: r.p.to }).catch(() => null), goalFor(b, 'ncpa', { platform: 'meta' }).catch(() => null)]) : [null, null])),
      changes: winP.then(w => (w ? changes(b, w) : { rows: [], state: 'ok' })).catch(e => ({ rows: [], state: 'error', stateNote: e.message })),
      tasks: isClient ? Promise.resolve(null) : tasksFor(act, today),
      board: boardFor(act),
      ads: Promise.all([rep, winP]).then(async ([r, w]) => {
        const top = r.data && r.data.ads && Array.isArray(r.data.ads.top) ? r.data.ads.top : null;
        if (top) {
          const attr = r.data.attr && r.data.attr.ads && r.data.attr.ads.lastPlatformClick;
          return { rows: top.filter(a => a && !a.lead).map(a => { const t = attr ? attr[a.ad_id] || { revenue: 0, orders: 0 } : null; return { id: a.ad_id, name: a.name, thumb: a.thumb || null, video: !!a.video, spend: a.spend, purchases: t ? t.orders : null, roas: t && a.spend ? t.revenue / a.spend : null, attribution: FROZEN_MODEL }; }), state: 'ok', frozen: true };
        }
        if (!w) return { rows: [], state: 'ok' };
        const st = await adsState(b, w, { model: FROZEN_MODEL });
        const best = bestAds(st.rows, { n: 4, floor: 50 });
        const cre = best.length ? await adCreatives(best.map(a => a.id)).catch(() => new Map()) : new Map();
        return { ...st, rows: best.map(a => (cre.has(a.id) && cre.get(a.id).thumb ? { ...a, thumb: cre.get(a.id).thumb } : a)) };
      }).catch(e => ({ rows: [], state: 'error', stateNote: e.message })),
    };
    C.cache.set(act, x);
    return x;
  }
  /* a block whose body fills when its read lands; a failed read says so and the rest of the step works */
  function later(o, promise, fill) {
    const body = h('div', null, skeleton('line', 3));
    const el = block({ share: false, ...o }, body);
    promise.then(v => { if (!C.stopped) swap(body, ...[].concat(fill(v)).filter(Boolean)); },
      e => { if (!C.stopped) swap(body, errLine('Could not load ' + (o.title || 'this') + '.', e && e.message)); });
    return el;
  }
  const errLine = (text, note) => h('p', { class: 'mt-err' }, ic('alert'), h('span', null, text, note ? ' ' + note : ''));

  function brandStep(s) {
    const x = loadBrand(s.act);
    const head = h('div', { class: 'mt-bh' }, h('h2', null, s.label), isClient ? null : s.strat ? h('span', { class: 'muted' }, 'Strategist ' + s.strat) : null, peekButton(s.act, 'week', { extra: { name: s.label } }));
    const top = block({ share: false, hero: true, cls: 'mt-cover' }, head, h('div', null, skeleton('tile', 5)));
    const body = top.lastChild;
    x.rep.then(async r => {
      if (C.stopped) return;
      const [merGoal, cacGoal] = await x.goals;
      if (r.read === 'none') {
        if (!isClient) head.append(pill('quiet', 'Report not made yet'));
        const make = !isClient ? h('button', { type: 'button', class: 'btn primary sm' }, 'Make it') : null;
        if (make) make.addEventListener('click', async () => {
          make.disabled = true; make.textContent = 'Making';
          try {
            const j = await generateReport(write, { act: s.act, period: 'weekly', start: r.p.from }, confirm);
            if (j && j.cancelled) { make.disabled = false; make.textContent = 'Make it'; return; }
            const w = madeWords(j); if (w) toast(w, { tone: 'bad' });
            C.cache.delete(s.act); if (C.step === s) drawStep();
          }
          catch (e) { make.disabled = false; make.textContent = 'Make it'; toast(e.message || 'Could not make the report', { tone: 'bad' }); }
        });
        swap(body, h('div', { class: 'mt-none' }, h('p', null, isClient ? 'Your weekly report comes after our Monday call.' : 'Report not made yet for ' + datesLabel(r.p.from, r.p.to) + '.'), make));
        return;
      }
      if (r.read === 'error') { swap(body, errLine('Could not read the weekly report.', r.note)); return; }
      const f = r.frozen;
      /* native append prints a null as the word: a client call skips the report state pill */
      head.append(...[isClient ? null : pill(r.state.tone, chipWord(r.state.text)),
        h('span', { class: 'mt-note' }, 'Numbers as they will be sent' + (r.generatedAt ? ', made ' + stamp(r.generatedAt, x.b.tz) : '')),
        h('span', { class: 'mt-note' }, title('store_sales') + ': ' + r.scope)].filter(Boolean));
      const prevWord = 'Previous week';
      const tile = (m, key, { goal, foot } = {}) => {
        const prev = m.compare && m.compare.value != null ? m.compare.value : null;
        return kpiTile({ key, label: title(key), value: m.value, format: m.format, cur: x.b.currency, state: 'ok',
          change: prev ? m.value / prev - 1 : null, changeLabel: 'vs previous week', goal: goal && goal.value != null ? goal.value : null,
          cmp: prev != null ? `${prevWord} ${numText(prev, m.format, { cur: x.b.currency })}` : 'No earlier week', trendKind: 'none', foot: foot || '' });
      };
      if (v7) {
        /* v7: no KPI tiles (page plan, the clock is the head); the week's five figures as one line */
        const fig = (m, key, goal) => {
          const prev = m.compare && m.compare.value != null ? m.compare.value : null;
          const ch = prev ? m.value / prev - 1 : null;
          const g = goal && goal.value != null ? goal.value : null;
          const lower = key === 'cac';
          const miss = g != null && m.value != null && (lower ? m.value > g : m.value < g);
          return h('div', null, h('dt', null, title(key)), h('dd', { class: 'mt7-fig-v' }, m.value == null ? NONE : numText(m.value, m.format, { cur: x.b.currency })),
            h('dd', { class: 'mt7-fig-s' }, ch == null ? 'No earlier week' : (ch >= 0 ? 'Up ' : 'Down ') + Math.round(Math.abs(ch) * 100) + '% vs previous week'),
            g != null ? h('dd', { class: 'mt7-fig-s' + (miss ? ' bad' : '') }, miss ? ic('alert') : null, (miss ? (lower ? 'Over goal ' : 'Under goal ') : 'Goal ') + numText(g, m.format, { cur: x.b.currency })) : null);
        };
        swap(body, h('dl', { class: 'mt7-figs' }, fig(f.store, 'store_sales'), fig(f.spend, 'ad_spend'), fig(f.mer, 'store_mer', merGoal), fig(f.nc, 'new_customers'), fig(f.ncCost, 'cac', cacGoal)),
          r.summary ? h('div', { class: 'mt-read' }, h('b', null, 'Summary. '), r.summary) : null);
        return;
      }
      swap(body, h('div', { class: 'mt-tiles' },
        tile(f.store, 'store_sales', { foot: r.scope }),
        tile(f.spend, 'ad_spend', { foot: 'Each platform' }),
        tile(f.mer, 'store_mer', { goal: merGoal, foot: merGoal && merGoal.value != null ? merGoal.name : 'No goal set' }),
        tile(f.nc, 'new_customers', { foot: 'Report as sent' }),
        tile(f.ncCost, 'cac', { goal: cacGoal, foot: cacGoal && cacGoal.value != null ? cacGoal.name : 'Ad spend / new customers' })),
        r.summary ? h('div', { class: 'mt-read' }, h('b', null, 'Summary. '), r.summary) : null);
    });

    const platBlock = later({ title: 'By platform', source: 'Spend: each platform · Sales: Triple Whale last platform click' }, x.rep, r => {
      if (!r.frozen) return h('p', { class: 'muted' }, r.read === 'none' ? 'Comes with the weekly report.' : 'Not read.');
      const f = r.frozen;
      const credit = Object.entries(f.credited || {}).filter(([, m]) => m && m.value != null).map(([id, m]) => ({ id, label: id, revenue: m.value }));
      const spendRows = ((f.spend.breakdown && f.spend.breakdown.rows) || []).filter(z => !z.negative && z.value != null).map(z => ({ id: z.id === 'other' ? 'extra' : z.id, label: z.label, value: z.value }));
      const sr = sourceRows({ spend: spendRows, credit, store: f.store.value, newCustomers: null, outside: ['amazon'] });
      sr.total = { ...sr.total, nc: f.nc.value, cpn: f.ncCost.value };
      const slug = encodeURIComponent(x.b.slug);
      const links = isClient ? {} : Object.fromEntries(['meta', 'google', 'tiktok', 'amazon'].map(id => [id, `#/brand/${slug}/ads/${id}`]));
      /* the rows add up to the store through the remainder row; the same check Reports prints */
      /* 2026-12-06 audit (C-20): the meeting's own platform table. The Total row is the sum of the rows above it, new
         customers are said once for the store (Triple Whale does not split them by platform here), no empty column */
      return platTable(platSplit(sr), { links, nc: f.nc.value, store: f.store.value });
    });
    const dayBlock = later({ title: 'Day by day', source: 'Store sales by day, the previous week dashed' }, x.rep, r => {
      const s2 = r.frozen && r.frozen.store;
      if (!s2 || !s2.series || s2.series.length < 2) return h('p', { class: 'muted' }, 'No days in the report yet.');
      const cmp = s2.compareSeries && s2.compareSeries.length ? s2.series.map((_, i) => (s2.compareSeries[i] ? { date: s2.compareSeries[i].date, value: s2.compareSeries[i].value } : null)) : null;
      const c = grainChart({ store: true, grain: 'day', series: s2.series.map(z => ({ key: z.date, date: z.date, label: z.date, value: z.value })), compare: cmp,
        seriesLabel: datesLabel(r.p.from, r.p.to), compareLabel: r.prev ? datesLabel(r.prev.from, r.prev.to) : 'Previous week', format: 'money',
        width: phoneWidth() ? 360 : 560, height: 180, lit: -1, phone: false, title: `${title('store_sales')} by day, ${datesLabel(r.p.from, r.p.to)}` });
      return c.el;
    });
    const changeRows = ch => (changeSplit(ch.rows || []).team || []).filter(r2 => !isClient || (r2.clientWhy && !/pending process|relaunch/i.test(r2.summary || ''))).slice(0, 8);
    const chBlock = later({ title: 'What we changed', source: 'Change log' }, x.changes, ch => {
      if (ch.state === 'error') return errLine('Could not read the change log.', isClient ? null : ch.stateNote);
      const rows = changeRows(ch);
      if (!rows.length) return h('p', { class: 'muted' }, 'No changes in these dates.');
      const tz = x.b.tz;
      const when = iso => { try { return new Date(iso).toLocaleDateString('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric' }); } catch { return ''; } };
      return h('ol', { class: 'mt-ch' }, rows.map(r2 => h('li', null, h('span', { class: 'muted' }, when(r2.at)),
        svgNode(sourceLogo(r2.objectType && /google/i.test(r2.objectType) ? 'google' : 'meta', 16)),
        h('div', null, h('b', null, plainStatus(r2.summary || r2.category || 'Change')), h('span', { class: 'muted' }, [r2.objectName, isClient ? 'Our team' : r2.actor].filter(Boolean).join(' · ')), r2.clientWhy ? h('span', { class: 'mt-why' }, r2.clientWhy) : null))));
    });
    const adsBlock = later({ title: 'Best ads', source: 'Meta ads by spend · Sales: Triple Whale last platform click' }, x.ads, st => {
      if (st.state === 'error') return errLine('Could not read the ads.', isClient ? null : st.stateNote);
      const list = bestAds(st.rows, { n: 4, floor: 50 });
      if (!list.length) return h('p', { class: 'muted' }, 'No ads over $50 of spend in these dates.');
      return h('div', { class: 'mt-ads' }, list.map(a => adCard(a, { metrics: ['spend', 'purchases', 'roas'], mode: 'data', detail: {} })));
    });
    const tasksBlock = isClient ? null : later({ title: 'Last week\'s tasks', source: 'Tasks, open and due by today' }, x.tasks, t => tasksList(t, x.today));
    const boardBlock = later({ title: 'In production', source: 'Production' }, x.board, bd => {
      if (bd.state === 'error') return errLine('Could not read Production.', isClient ? null : bd.stateNote);
      const cols = boardColumns(bd.cards);
      if (!cols.some(c => c.cards.length)) return h('p', { class: 'muted' }, 'Nothing in Production for this brand.');
      return h('div', { class: 'mt-cols' }, cols.map(c => h('div', { class: 'mt-col' }, h('h3', null, `${c.label} ${c.cards.length}`),
        h('ul', null, c.cards.slice(0, 6).map(k => h('li', null, (k.num ? '#' + k.num + ' ' : '') + (k.title || 'Card'),
          h('small', null, isClient ? (c.id === 'review' ? 'Waiting for your OK' : k.due ? 'Due ' + dayWord(k.due) : '') : [k.assignee, k.due ? dayWord(k.due) : ''].filter(Boolean).join(' · '))))))));
    });
    /* on a phone the long blocks fold closed, their count in the summary */
    const n = (p, f) => p.then(f, () => null);
    const platRows = r => (r.frozen && r.frozen.spend.breakdown && r.frozen.spend.breakdown.rows || []).filter(z => !z.negative && z.value != null).length;
    const dueText = t => { if (!t || t.state === 'error') return null; const due = dueBy(t.items, x.today); const late = due.filter(i => i.due < x.today).length; return due.length + (late ? `, ${late} late` : ''); };
    swap(stepEl, top, fold(platBlock, 'By platform', n(x.rep, r => (r.frozen ? platRows(r) : null))), h('div', { class: 'mt-row' }, dayBlock,
      fold(chBlock, 'What we changed', n(x.changes, ch => (ch.state === 'error' ? null : changeRows(ch).length)))), adsBlock,
      h('div', { class: 'mt-row' }, ...[tasksBlock ? fold(tasksBlock, 'Last week\'s tasks', n(x.tasks, dueText)) : null,
        fold(boardBlock, 'Being made', n(x.board, bd => (bd.state === 'error' ? null : boardColumns(bd.cards).reduce((a, c) => a + c.cards.length, 0))))].filter(Boolean)), band(s.act));
  }
  function fold(el, label, countP) {
    if (!narrow()) return el;
    const count = h('span', { class: 'mt-fold-n' });
    if (countP) countP.then(v => { if (v != null && v !== '' && !C.stopped) count.textContent = String(v); });
    return h('details', { class: 'mt-fold' }, h('summary', null, h('span', { class: 'mt-fold-t' }, label), count, ic('chevron')), el);
  }

  function tasksList(t, today, { agency = false } = {}) {
    if (!t) return null;
    if (t.state === 'error') return errLine('Could not read the tasks.', t.stateNote);
    const due = dueBy(t.items, today);
    if (!due.length) return h('p', { class: 'muted' }, agency ? 'No agency tasks due.' : 'No open tasks due by today.');
    return h('ul', { class: 'mt-list' }, due.map(item => {
      const box = h('input', { type: 'checkbox', 'aria-label': 'Done: ' + item.text });
      box.addEventListener('change', async () => {
        box.disabled = true;
        try { await write('actions.done', { id: item.id, done: box.checked }); box.closest('li').classList.toggle('off', box.checked); }
        catch (e) { box.checked = !box.checked; toast(e.message || 'Could not save the tick', { tone: 'bad' }); }
        box.disabled = false;
      });
      const late = item.due < today;
      return h('li', null, box, h('span', { class: 'mt-t' }, item.text), item.owner ? h('span', { class: 'mt-w' }, item.owner) : null,
        h('span', { class: 'mt-w' + (late ? ' late' : '') }, (late ? 'Late, was due ' : 'Due ') + dayWord(item.due)));
    }));
  }

  /* By platform on a brand step: Platform, Spend, Sales, ROAS. */
  function platTable(m, { links = {}, nc = null, store = null } = {}) {
    const name = r => {
      const kids = [r.logo ? svgNode(sourceLogo(r.logo, 16)) : null, h('span', null, r.label), r.outside ? h('small', null, 'Not in store sales') : null];
      return links[r.id] ? h('a', { class: 'mt-pt-ch', href: links[r.id] }, ...kids) : h('span', { class: 'mt-pt-ch' }, ...kids);
    };
    /* a money column holding $1,000 or more is whole dollars all the way down (as the kit's tables do) */
    const wS = wholeColumn([...m.rows.map(r => r.spend), m.total.spend]), wR = wholeColumn([...m.rows.map(r => r.sales), m.total.sales]);
    const cellMoney = (v, whole) => (v == null ? h('span', { class: 'muted' }, 'None') : columnText(v, 'money', { whole }));
    const table = h('table', { class: 'mt-pt', 'aria-label': 'By platform' },
      h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Platform'), h('th', { scope: 'col', class: 'n' }, 'Spend'), h('th', { scope: 'col', class: 'n' }, 'Sales'), h('th', { scope: 'col', class: 'n' }, 'ROAS'))),
      h('tbody', null, m.rows.map(r => h('tr', { class: r.remainder ? 'rest' : null }, h('th', { scope: 'row' }, name(r)),
        h('td', { class: 'n' }, r.remainder ? '' : cellMoney(r.spend, wS)), h('td', { class: 'n' }, cellMoney(r.sales, wR)),
        h('td', { class: 'n' }, r.remainder ? '' : r.roas == null ? h('span', { class: 'muted' }, r.spend ? 'No sales' : 'No spend') : ratio(r.roas))))),
      h('tfoot', null, h('tr', null, h('th', { scope: 'row' }, 'Total'), h('td', { class: 'n' }, cellMoney(m.total.spend, wS)), h('td', { class: 'n' }, cellMoney(m.total.sales, wR)),
        h('td', { class: 'n' }, m.total.spend > 0 && m.total.sales != null ? ratio(m.total.sales / m.total.spend) : ''))));
    const notes = [
      m.over != null && store != null ? `Platforms were credited ${money(m.total.sales)} against ${money(store)} of store sales: Triple Whale credits some orders to more than one platform.` : null,
      m.outside ? `${m.outside} is not in store sales, so it is left out of the total.` : null,
      nc != null ? `New customers are not split by platform: ${count(nc)} for the store.` : null,
    ].filter(Boolean);
    return [h('div', { class: 'mt-tw' }, table), ...notes.map(t => h('p', { class: 'mt-pt-note' }, t))];
  }

  function scoreStep() {
    const rows = C.brands.map(b => ({ b, x: loadBrand(b.act_id) }));
    const allTasks = tasksFor('all', C.today);
    const table = h('table', { class: 'mt-sb' },
      /* 2026-12-06 audit (C-19): the strategist rides under the brand name (one column less), so the table fits the
         card at 1280 and the Report column is never cut off */
      h('thead', null, h('tr', null, ...['Brand', title('store_sales'), 'vs last week', title('ad_spend'), title('store_mer'), title('new_customers'), title('cac'), 'Tasks open', 'Report'].map((t, i) => h('th', { scope: 'col', class: i >= 1 && i <= 7 ? 'n' : null }, t)))),
      h('tbody', null, rows.map(({ b, x }) => {
        /* each cell names itself (data-l): a phone draws the row as two lines with these words in front */
        const CELLS = [['sales', title('store_sales')], ['vs', ''], ['spend', title('ad_spend')], ['mer', 'MER'], ['nc', 'New'], ['cac', title('cac')], ['tasks', 'Tasks'], ['rep', '']];
        const tr = h('tr', { tabindex: '0' }, h('th', { scope: 'row', class: 'c-brand' }, h('span', { class: 'c-bn' }, b.name), b.strat ? h('small', { class: 'c-strat' }, b.strat) : null),
          ...CELLS.map(([k, l], i) => h('td', { class: (i < 7 ? 'n ' : '') + 'c-' + k, 'data-l': l || null }, '')));
        const step = C.steps.find(s => s.act === b.act_id);
        tr.addEventListener('click', () => go(step));
        tr.addEventListener('keydown', e => { if (e.key === 'Enter') go(step); });
        const cells = [...tr.children].slice(1);
        Promise.all([x.rep, x.goals, allTasks]).then(([r, [merGoal], t]) => {
          if (C.stopped) return;
          const f = r.frozen;
          const tc = taskCounts(t.items, C.today)[b.act_id] || { open: 0, late: 0 };
          const ch = f && f.store.compare && f.store.compare.value ? f.store.value / f.store.compare.value - 1 : null;
          const under = f && merGoal && merGoal.value != null && f.mer.value != null && f.mer.value < merGoal.value;
          const vals = f ? [money(f.store.value), ch == null ? NONE : (ch >= 0 ? 'Up ' : 'Down ') + Math.round(Math.abs(ch) * 100) + '%', money(f.spend.value),
            h('span', { class: under ? 'under' : null }, ratio(f.mer.value), merGoal && merGoal.value != null ? h('small', null, (v7 && under ? 'under goal ' : 'goal ') + ratio(merGoal.value)) : h('small', null, 'no goal')), count(f.nc.value), money(f.ncCost.value)]
            : null;
          const tail = [t.state === 'error' ? NONE : tc.open + (tc.late ? `, ${tc.late} late` : ''),
            pill(r.state ? r.state.tone : 'quiet', r.state ? chipWord(r.state.text) : 'Not read')];
          if (vals) [...vals, ...tail].forEach((v, i) => cells[i].replaceChildren(v));
          else {
            /* 2026-12-06 audit (C-21): no report = one plain line across the six number columns, never a word sitting
               under Store sales with blanks beside it */
            cells[0].colSpan = 6; cells[0].className = 'c-none'; cells[0].removeAttribute('data-l');
            cells[0].replaceChildren(r.read === 'none' ? 'No numbers yet: this week\'s report is not made' : 'No numbers: the weekly report did not load');
            cells.slice(1, 6).forEach(c => c.remove());
            tail.forEach((v, i) => cells[6 + i].replaceChildren(v));
          }
        });
        return tr;
      })));
    const p = C.brands[0] ? null : null;
    swap(stepEl, block({ title: 'Every brand', range: weekLabel(), source: 'Each brand\'s weekly report as it will be sent · Tasks', share: false, flush: true }, h('div', { class: 'mt-tw' }, table)), p);
  }

  function agencyStep() {
    const t = tasksFor('', C.today);
    swap(stepEl, later({ title: 'Agency tasks due', source: 'Tasks with no brand' }, t, v => tasksList(v, C.today, { agency: true })),
      h('section', { class: 'mt-band' }, h('h2', null, 'Call notes'), listBox(topPath('agency'), BOXES.agency, { act: '', parse: true })));
  }

  function finishStep() {
    if (finished()) return finishedView();
    if (finishing()) {
      const reopen = staleFinish() ? h('button', { type: 'button', class: 'btn secondary' }, ic('undo'), 'Reopen') : null;
      if (reopen) reopen.addEventListener('click', async () => {
        reopen.disabled = true;
        try { const j = await write('calls.reopen', { id: C.call.id }); C.call = { ...C.call, status: reopenedStatus(j) }; replayParked(); drawHead(); drawPills(); drawStep(); drawFoot(); }
        catch (e) { reopen.disabled = false; toast(e.message || 'Could not reopen', { tone: 'bad' }); }
      });
      swap(stepEl, block({ title: 'Finish', range: reopen ? 'The last Finish was cut off' : 'Finishing the call', share: false },
        h('p', { class: 'muted' }, reopen ? 'Reopen the call, then press Finish again. Nothing is made twice.' : 'Filing what was typed. This takes a few seconds.'),
        h('div', { class: 'mt-foot' }, h('span', { class: 'sp' }), reopen || h('button', { type: 'button', class: 'btn primary', disabled: true }, 'Finishing'))));
      return;
    }
    const pv = finishPreview(C.state, isClient ? 'client' : 'team', C.brands, C.act);
    const btn = h('button', { type: 'button', class: 'btn primary' }, ic('check'), 'Finish the call');
    btn.addEventListener('click', async () => {
      /* typing still on its way lands first */
      fireTimers();
      for (let i = 0; i < 25 && (C.pending.length || C.saving); i++) { if (!C.saving) flush(); await new Promise(r => setTimeout(r, 200)); }
      if (C.pending.length) { toast('Some typing is not saved yet. Try again in a moment.', { tone: 'warn' }); return; }
      const now = finishPreview(C.state, isClient ? 'client' : 'team', C.brands, C.act);
      const ok = await confirm({ title: 'Finish the call?', text: now.nothing ? 'Nothing typed on this call. It is filed with nothing made.' : isClient ? 'What we need from you goes to your Requests. What we send goes on our list. Nothing is posted to Slack.' : 'Tasks go to Tasks, asks to the client\'s Requests, Tell the client lines to the weekly report draft. Nothing is posted to Slack.', yes: 'Finish' });
      if (!ok) return;
      btn.disabled = true; C.finishingHere = true;
      try {
        const r = await write('calls.finish', { id: C.call.id, v6: true });
        C.call = { ...C.call, status: 'finished', finished_at: new Date().toISOString(), finished_by: (session().me && session().me.email) || '', result: r.result || null };
        drawHead(); drawPills(); drawStep(); drawFoot();
      } catch (e) { btn.disabled = false; toast(e.message || 'Could not finish the call', { tone: 'bad' }); }
      finally { C.finishingHere = false; }
    });
    const list = pv.nothing ? h('p', { class: 'muted' }, 'Nothing typed on this call.')
      : h('ul', { class: 'mt-fin' }, [...pv.rows.map(r => h('li', null, h('b', null, r.name), h('span', null, isClient ? clientWords(r.asks, r.tasks) : r.text))), pv.agency ? h('li', null, h('b', null, 'Agency'), h('span', null, pv.agency.text)) : null].filter(Boolean));
    swap(stepEl, block({ title: 'Finish', range: 'What Finish will make', source: 'Nothing is posted to Slack', share: false }, list, h('div', { class: 'mt-foot' }, h('span', { class: 'sp' }), btn)));
  }
  function finishedView() {
    const reopen = h('button', { type: 'button', class: 'btn secondary' }, ic('undo'), 'Reopen');
    reopen.addEventListener('click', async () => {
      reopen.disabled = true;
      try { const j = await write('calls.reopen', { id: C.call.id }); const st = reopenedStatus(j); C.call = { ...C.call, status: st, ...(st === 'live' ? { finished_at: null, finished_by: null } : {}) }; replayParked(); drawHead(); drawPills(); drawStep(); drawFoot(); }
      catch (e) { reopen.disabled = false; toast(e.message || 'Could not reopen', { tone: 'bad' }); }
    });
    swap(stepEl, finishedBlock(C.call, { client: isClient, brandOf, actions: [reopen] }));
  }

  return C;
}

/* a client call never shows tasks, owners or our own warnings (plan 3.4): their asks and what we send, counted */
const clientWords = (asks, sends) => [asks ? asks + (asks === 1 ? ' thing' : ' things') + ' we need from you' : '', sends ? sends + (sends === 1 ? ' thing' : ' things') + ' we send you' : ''].filter(Boolean).join(', ') || 'Nothing new';

/** The Finish result of a finished call, as one block: per brand what was made with links to Tasks, Requests and the
    weekly report, then the warnings. Drawn by the live meeting's Finish step and, read only, by Past meetings.
    brandOf(act) -> { name, slug } | null. actions: buttons for the block's foot (the live page's Reopen). */
export function finishedBlock(call, { client = false, brandOf = () => null, actions = [] } = {}) {
  const res = (call && call.result) || { brands: [], agency: null, warnings: [] };
  const all = [...(res.brands || []), ...(res.agency ? [res.agency] : [])];
  const ok = arr => (arr || []).filter(t => !t.error).length;
  const foot = actions.length ? h('div', { class: 'mt-foot' }, h('span', { class: 'sp' }), ...actions) : null;
  const line = r => {
    const act = r.brand_id || '';
    const b = act ? brandOf(act) : null;
    const parts = [ok(r.tasks) ? `${ok(r.tasks)} task${ok(r.tasks) === 1 ? '' : 's'}` : '', ok(r.asks) ? `${ok(r.asks)} client ask${ok(r.asks) === 1 ? '' : 's'}` : '', r.report ? (r.report.cleared ? 'This week taken off the weekly draft' : 'This week on the weekly draft') : ''].filter(Boolean);
    const failedN = (r.tasks || []).filter(t => t.error).length + (r.asks || []).filter(t => t.error).length;
    return h('li', null, h('b', null, r.name || (b ? b.name : 'Agency')), h('span', null, parts.join(', ') || 'Nothing new'),
      failedN ? h('span', { class: 'mt-warn' }, `${failedN} not filed`) : null,
      ok(r.tasks) ? h('a', { href: '../?open=actions&act=' + encodeURIComponent(act || 'all') }, 'Tasks') : null,
      ok(r.asks) ? h('a', { href: '../?open=requests&act=' + encodeURIComponent(act) }, 'Requests') : null,
      r.report && b ? h('a', { href: `#/brand/${encodeURIComponent(b.slug)}/reports/weekly` + (r.report.period_start ? '?start=' + r.report.period_start : '') }, 'Weekly report') : null);
  };
  if (client) {
    const r = all[0] || {};
    return block({ title: 'Finished', range: call && call.finished_at ? stamp(call.finished_at) : '', share: false },
      h('p', null, all.length ? clientWords(ok(r.asks), ok(r.tasks)) + '.' : 'Nothing typed on this call.'), foot);
  }
  const auto = !!(call && byApp(call.finished_by));
  return block({ title: auto ? 'Not run' : 'Finished', range: call && call.finished_at ? (auto ? 'Closed by ' + APP_NAME + ' ' : '') + stamp(call.finished_at) + (auto ? '' : ' by ' + firstName(call.finished_by)) : '', source: 'Nothing was posted to Slack', share: false },
    all.length ? h('ul', { class: 'mt-fin' }, all.map(line)) : h('p', { class: 'muted' }, auto ? 'Nobody ran this meeting. ' + APP_NAME + ' closed it and nothing was decided.' : 'Nothing typed on this call.'),
    ...(res.warnings || []).map(w => h('p', { class: 'mt-warn' }, w)), foot);
}
export { stamp, firstName, dayWord };

/* ---------- the clock (B4) ---------- */
/** The clock bar under the pills: a 4px track of the planned minutes, elapsed as the fill, a tick at each step's even
    share, "12 of 60 min". Kept on the call (load / save over state.run.clock, 2026-12-18). -> { el, paint } */
function clockBar(call, kind, nSteps, { load, save } = {}) {
  const saved = () => { const v = load ? load() : null; return v && typeof v === 'object' ? v : { at: null, min: clockDefault(kind) }; };
  const fill = h('span', { class: 'mt-clock-fill' });
  const track = h('div', { class: 'mt-clock-track', role: 'progressbar', 'aria-label': 'Meeting time' }, fill);
  const label = h('span', { class: 'mt-clock-l' });
  const pick = h('select', { class: 'mt-clock-min', 'aria-label': 'Planned minutes' }, CLOCK_MINUTES.map(m => h('option', { value: String(m) }, m + ' min')));
  const start = h('button', { type: 'button', class: 'btn ghost sm' });
  const el = h('div', { class: 'mt-clock' }, track, h('div', { class: 'mt-clock-row' }, label, h('span', { class: 'sp' }), pick, start));
  const paint = () => {
    const v = saved();
    const st = clockState({ at: v.at, min: v.min, steps: nSteps, now: Date.now() });
    pick.value = String(st.min);
    fill.style.width = (st.fill * 100).toFixed(2) + '%';
    el.classList.toggle('over', st.over);
    track.setAttribute('aria-valuemin', '0'); track.setAttribute('aria-valuemax', String(st.min)); track.setAttribute('aria-valuenow', String(Math.min(st.elapsed, st.min)));
    track.setAttribute('aria-valuetext', st.label);
    track.querySelectorAll('.mt-clock-tick').forEach(t => t.remove());
    for (const x of st.ticks) track.append(h('i', { class: 'mt-clock-tick', style: `left:${(x * 100).toFixed(2)}%`, 'aria-hidden': 'true' }));
    label.textContent = st.label;
    start.replaceChildren(ic(st.running ? 'undo' : 'clock'), st.running ? 'Reset' : 'Start');
  };
  pick.addEventListener('change', () => { if (save) save({ ...saved(), min: +pick.value }); paint(); });
  /* Start, or Reset when running (a stale start counts as not running, so one press starts it again) */
  start.addEventListener('click', () => { const v = saved(); const on = clockState({ at: v.at, min: v.min }).running; if (save) save({ min: v.min, at: on ? null : new Date().toISOString(), held: null }); paint(); });
  paint();
  return { el, paint };
}

const addDays = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
/* the Monday of the last full week (the week the report covers) */
const lastMonday = s => addDays(addDays(s, -((new Date(s + 'T12:00:00Z').getUTCDay() + 6) % 7)), -7);
export const _test = { lastMonday, clientBand };
