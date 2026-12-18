/* Meetings on the v7 look: the clock and the stepper (meeting.js hands off to these only when isV7()).
   The clock is the page's live answer: time left (or over, in bad with the word "over" and a mark), an ember bar of the
   time used with a tick at each step's even share, how long the current step has run, Start / Pause / Resume, Reset,
   the planned minutes, and Next step. Kept on the call since 2026-12-18 (meeting.js hands in load / save over
   state.run.clock, and stepSince from state.run.step_at), so leaving the page, a reload or another computer never
   restarts it; the pure rules are meet7-model.js on top of model.js clockState.
   The stepper: one row of steps, done steps checked, the current step in ember, "Step 3 of 9". A phone scrolls the row
   sideways with the current step kept in view (meeting.js keeps it in view, the row only, never the page). */

import { h, ic, svgNode } from '../../kit/v7-dom.js';
import { btn, select7 } from '../../kit/v7.js';
import { CLOCK_MINUTES, clockDefault } from './model.js';
import { clock7State, clockStart, clockPause, clockReset, stepRow } from './meet7-model.js';

/* the icon set has no pause mark: drawn here in the same 24px stroke (belongs in icons.js) */
const pauseIc = () => svgNode('<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 6v12M15 6v12"/></svg>');
/** -> { el, paint, noteStep() } load() the saved clock ({ at, min, held }), save(v) keeps it, stepSince() ms the step on
    screen opened (null = unknown); onNext() goes to the next step (null on the last). */
export function clock7(call, kind, nSteps, { load, save, stepSince = () => null, onNext = null, hasNext = () => true, onPaint = null } = {}) {
  const saved = () => { const v = load ? load() : null; return v && typeof v === 'object' ? v : { at: null, min: clockDefault(kind), held: null }; };
  const put = v => { if (save) save(v); };

  const big = h('span', { class: 'mt7-ck-big', role: 'timer', 'aria-live': 'off' });
  const sub = h('span', { class: 'mt7-ck-sub' });
  const fill = h('i', { class: 'mt7-ck-fill' });
  const bar = h('div', { class: 'mt7-ck-bar', role: 'progressbar', 'aria-label': 'Meeting time used' }, fill);
  const stepT = h('span', { class: 'mt7-ck-step' });
  const minSel = select7({ value: +saved().min || clockDefault(kind), label: 'Planned minutes', options: CLOCK_MINUTES.map(m => ({ value: m, label: m + ' min' })), onChange: v => { put({ ...saved(), min: +v }); paint(); } });
  const minPick = minSel.el;
  minPick.classList.add('mt7-ck-min');
  const go = btn('Start', { icon: 'clock', onClick: () => { const v = saved(), st = clock7State(v); put(st.mode === 'run' ? clockPause(v) : clockStart(v)); paint(); } });
  go.classList.add('mt7-ck-go');
  const reset = btn('', { kind: 'ico', icon: 'undo', aria: 'Reset the clock', onClick: () => { put(clockReset(saved(), kind)); paint(); } });
  reset.classList.add('mt7-ck-reset');
  const next = onNext ? btn('Next step', { icon: 'arrow', onClick: () => onNext() }) : null;
  if (next) next.classList.add('mt7-ck-next');
  const el = h('div', { class: 'mt7-clock' },
    h('div', { class: 'mt7-ck-top' }, h('span', { class: 'mt7-ck-mark', 'aria-hidden': 'true' }), big, sub),
    bar,
    h('div', { class: 'mt7-ck-row' }, stepT, h('span', { class: 'sp' }), minPick, reset, go, next));

  function paint() {
    const v = saved();
    const st = clock7State(v, { steps: nSteps, stepSince: stepSince() });
    el.dataset.mode = st.mode;
    el.classList.toggle('over', st.over);
    const mark = el.querySelector('.mt7-ck-mark');
    if (mark) mark.replaceChildren(ic(st.over ? 'alert' : 'clock'));
    big.textContent = st.big;
    sub.textContent = st.sub;
    fill.style.transform = `scaleX(${st.fill.toFixed(4)})`;
    bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', String(st.min)); bar.setAttribute('aria-valuenow', String(Math.min(st.used, st.min)));
    bar.setAttribute('aria-valuetext', st.sub);
    bar.querySelectorAll('.mt7-ck-tick').forEach(t => t.remove());
    for (const x of st.ticks) bar.append(h('i', { class: 'mt7-ck-tick', style: `left:${(x * 100).toFixed(2)}%`, 'aria-hidden': 'true' }));
    stepT.textContent = st.step;
    stepT.classList.toggle('long', st.stepOver);
    const word = st.mode === 'run' ? 'Pause' : st.mode === 'held' ? 'Resume' : 'Start';
    go.replaceChildren(st.mode === 'run' ? pauseIc() : ic('clock'), h('span', null, word));
    go.setAttribute('aria-label', word + ' the clock');
    reset.hidden = st.mode === 'idle';
    if (next) next.disabled = !hasNext();
    if (onPaint) onPaint(st);
  }
  paint();
  return { el, paint, noteStep: () => paint() };
}

/** The stepper row inside the nav meeting.js owns. onGo(step) jumps. -> [count node, list node] */
export function stepper7(list, currentId, { finished = false, ran = null, done = null, onGo } = {}) {
  const r = stepRow(list, currentId, { finished, ran, done });
  const ol = h('ol', { class: 'mt7-steps' }, r.items.map((it, k) => {
    const b = h('button', { type: 'button', class: 'mt7-st ' + it.state + (it.cur ? ' cur' : ''), 'aria-current': it.cur ? 'step' : null },
      h('span', { class: 'mt7-st-dot', 'aria-hidden': 'true' }, it.state === 'done' ? ic('check') : String(it.n)),
      h('span', { class: 'mt7-st-l' }, it.label),
      it.state === 'done' ? h('span', { class: 'sr' }, ', done') : it.state === 'notrun' ? h('span', { class: 'sr' }, ', not run') : null);
    b.addEventListener('click', () => onGo && onGo(list[k]));
    return h('li', null, b);
  }));
  return { count: r.count, list: ol };
}
