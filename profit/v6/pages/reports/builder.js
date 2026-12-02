/* Reports > Report layout: the team's builder (2026-12-01, report builder PR B). A drawer from the "Report layout"
   button in the Weekly / Monthly head (a bottom sheet on a phone). TEAM ONLY: report.js draws the button only when
   canEdit (never for a client or "See as client"), and the server refuses a client too.
   One layout per brand, for its weekly and monthly reports. The rows are the blocks in order: Move up, Move down,
   Remove (and drag on a desktop); "Add a block" lists what is left, grouped. Every change saves itself (400ms after
   the last one) through write.js 'layout.save' with use: true, so the brand's reports draw it at once. A failed save
   is kept and tried again after 4, 8 and 16 seconds, then it stops and says so; it then waits for the next change
   (or the next time the drawer opens, which sends it at once). "Back to the default order" (asked
   first, in-app) clears the brand's layout through 'layout.use' with layout_id null, in line after any save. A sent
   report keeps the layout it was sent with; only drafts and new reports follow the builder.
   The saver lives per brand for the whole tab (not per drawer): reopening the drawer picks up its row id and any
   change still waiting, and a save that lands after the drawer closed still redraws the page. */

import { h, ic } from '../../kit.js';
import { openPanel } from '../../kit/panel.js';
import { confirm as confirmBox, toast } from '../../kit/overlay.js';
import { write } from '../../write.js';
import { isSample } from '../../data.js';
import { BLOCK, DEFAULT_ORDER, clientLayout } from '../../kit/blocks-catalog.js';
import { fromSpec, toSpec, moveKey, moveTo, canMove, removeKey, addKey, available, isDefault, labelOf } from './layout.js';
import { sampleLayoutSave, sampleLayoutUse } from './sample.js';

export const SAVE_HINT = 'Changes save as you make them.';
export const NOT_SAVED = 'Not saved. Kept in this tab; retrying.';
export const GAVE_UP = 'Report layout not saved. Try again.';
/* the status line while a change waits with no timer (the retries ran out, or a reset failed) */
export const STALLED = 'Not saved yet. It saves with your next change.';
export const NO_LINK_NOTE = 'No block here is on the client link, so the link shows the standard report.';
export const LAYOUT_NAME = 'Report layout';
/* the waits before each retry of a failed save; after the last one the saver stops and says so */
export const BACKOFF = Object.freeze([4000, 8000, 16000]);
const clock = at => { try { return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(at).replace(/\s/g, ' '); } catch { return ''; } };
/** "Saved 9:14 AM. Changes save as you make them." */
export const savedWords = at => `Saved ${clock(at)}. ${SAVE_HINT}`;
/* a refusal the same body will always get (bad layout, no access): say the server's words, do not retry */
const final = e => e && e.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 429;

/** The autosave for one brand. send(name, body) = write.js write (swapped in tests). Hooks (swap with attach):
    onState({ kind: 'waiting'|'saving'|'saved'|'error', at, error, retrying, gaveUp }), onLanded() after every save or
    reset the server took, onGiveUp() once the retries are spent (default: a toast).
    -> { change, flush, reset, stop, attach, setId, id, saved, landings, want, known, busy, waiting, unsaved, stalled } */
export function layoutSaver({ act, id = null, send = write, sample = isSample(), delay = 400, backoff = BACKOFF,
  onState = () => {}, onLanded = () => {}, onGiveUp = () => toast(GAVE_UP, { tone: 'bad' }) } = {}) {
  const hooks = { onState, onLanded, onGiveUp };
  let pending = null, timer = null, chain = Promise.resolve(), lid = id, didSave = false, landings = 0;
  let gen = 0, tries = 0, resetting = false, saving = false, stopped = false;
  /* want = the order the team last asked for (null = the default order); known = asked for anything in this tab.
     took / tookKnown = the last order the server accepted in this tab (null = the default order, after a reset). */
  let want = null, known = false, took = null, tookKnown = false;
  /* a final refusal: what the tab wants goes back to what the server last took (or to "nothing asked") */
  const rollBack = () => { want = took ? [...took] : null; known = tookKnown; };
  const state = s => { try { hooks.onState(s); } catch {} };
  const landed = () => { didSave = true; landings++; try { hooks.onLanded(); } catch {} };
  const answer = async (name, body) => {
    const j = await send(name, body);
    /* the sample world sends nothing: its store answers as the server would */
    if (sample && j && j.sample) return name === 'layout.save' ? sampleLayoutSave(act, body) : sampleLayoutUse(act, body.layout_id);
    return j;
  };
  const save = async () => {
    if (!pending) return;
    const order = pending, g = gen;
    pending = null;
    const body = { ...(lid ? { id: lid } : {}), act, name: LAYOUT_NAME, spec: toSpec(order, act), use: true };
    state({ kind: 'saving' });
    saving = true;
    try {
      const j = await answer('layout.save', body);
      if (j && j.id) lid = j.id;
      tries = 0; took = [...order]; tookKnown = true;
      state({ kind: 'saved', at: new Date() });
      landed();
    } catch (e) {
      /* a reset started meanwhile: this order is history, never put it back */
      if (g !== gen) return;
      const newer = !!pending;                   // a newer change came in while this one was on its way
      if (!newer) pending = order;               // the newer change wins; this one is kept only when alone
      /* stopped: the order stays waiting, nothing is armed */
      if (stopped) return;
      if (final(e)) {
        if (!newer) { pending = null; rollBack(); }   // drop only the order the server refused, never a newer one
        state({ kind: 'error', error: e, retrying: false });
        return;
      }
      /* the newer change has its own debounce on the way: never cut it short or push it back */
      if (newer) return;
      if (tries < backoff.length) {
        const wait = backoff[tries++];
        state({ kind: 'error', error: e, retrying: true });
        clearTimeout(timer); timer = setTimeout(run, wait);
      } else {
        tries = 0;                               // kept: the next change, a flush or the next open tries again
        state({ kind: 'error', error: e, retrying: false, gaveUp: true });
        try { hooks.onGiveUp(); } catch {}
      }
    } finally { saving = false; }
  };
  const run = () => { timer = null; return (chain = chain.then(save)); };
  return {
    change(order) {
      pending = [...order]; want = [...order]; known = true; tries = 0; stopped = false;
      clearTimeout(timer); state({ kind: 'waiting' }); timer = setTimeout(run, delay);
    },
    flush() { clearTimeout(timer); return run(); },
    /* the brand back to today's default order, in line after any save already on its way. The saved row stays, for
       the next change. A save that fails while this waits never comes back (gen). */
    reset() {
      clearTimeout(timer); timer = null;
      const before = pending;
      pending = null; gen++; tries = 0; resetting = true;
      const p = chain.then(async () => {
        try {
          const j = await answer('layout.use', { act, layout_id: null });
          want = null; known = true; took = null; tookKnown = true;
          state({ kind: 'saved', at: new Date() });
          landed();
          return j;
        } catch (e) {
          if (!pending && before) pending = before;   // still the team's last change: kept for the next try
          throw e;
        } finally { resetting = false; }
      });
      chain = p.catch(() => {});
      return p;
    },
    /* no more timers or retries; a change still waiting stays waiting */
    stop() { clearTimeout(timer); timer = null; tries = 0; stopped = true; },
    attach(next = {}) { for (const k of ['onState', 'onLanded', 'onGiveUp']) if (typeof next[k] === 'function') hooks[k] = next[k]; },
    setId(x) { if (!lid && x) lid = x; },
    id: () => lid,
    saved: () => didSave,
    landings: () => landings,
    want: () => (want ? [...want] : null),
    known: () => known,
    busy: () => resetting,
    waiting: () => !!pending,
    /* work the server has not had back yet: a change waiting, a save or a reset on its way */
    unsaved: () => !!pending || saving || resetting,
    /* a change waits and nothing is set to send it (the retries ran out, a reset failed, or stopped) */
    stalled: () => !!pending && !timer && !saving && !resetting,
  };
}

/* one saver per brand for the whole tab, so a reopened drawer never races a second one */
const SAVERS = new Map();
/** The brand's saver (made on first use). opts go to layoutSaver the first time; later, a known row id fills in. */
export function saverFor(act, opts = {}) {
  let s = SAVERS.get(act);
  if (!s) { s = layoutSaver({ ...opts, act }); SAVERS.set(act, s); }
  else if (opts.id) s.setId(opts.id);
  return s;
}
/** Tests: stop and forget every saver. */
export function forgetSavers() { for (const s of SAVERS.values()) s.stop(); SAVERS.clear(); }

/** Where the drawer starts. The saved row id comes apart from the order: after "Back to the default order" the
    brand has no layout in use but keeps its row, and the next change must update that row, not make another.
    The saver's state wins only while it holds work the server has not had back (a change waiting, a save or a
    reset on its way); otherwise the page's fresh read is the truth (another tab or a teammate may have moved it).
    -> { order, id, inUse } */
export function startOf({ current = null, rows = [], currentId = null, saver = null } = {}) {
  const id = (current || (Array.isArray(rows) && rows[0]) || {}).id || null;
  if (saver && saver.known() && saver.unsaved()) {
    const w = saver.want() ? fromSpec(toSpec(saver.want())) : [];
    return { order: w.length ? w : [...DEFAULT_ORDER.page], id: saver.id() || id, inUse: w.length > 0 };
  }
  const from = current && currentId ? fromSpec(current.spec) : [];
  return { order: from.length ? from : [...DEFAULT_ORDER.page], id, inUse: !!currentId && from.length > 0 };
}

/** Is this route still the brand's Weekly or Monthly report page? A save that lands after the drawer closed redraws
    only then: never a page the reader has moved on to. route = router.js currentRoute(). */
export const onReportOf = (route, brand) => !!route && !!brand && route.view !== 'agency' && route.line === 'reports'
  && (route.tab === 'weekly' || route.tab === 'monthly') && route.brand === brand.slug;

/** The quiet line when nothing in the order reaches the client link (the link then draws the standard report). */
export const linkNote = order => (clientLayout({ order }) ? null : NO_LINK_NOTE);

/** Where focus goes after a block is removed: the Remove button of the row now in its place (else the row above),
    or, when that one cannot be removed (the last block left), the removed block's Add button.
    -> [key, 'remove'] or [key, 'add'] */
export function focusAfterRemove(before, key) {
  const at = before.indexOf(key);
  const after = removeKey(before, key);
  if (after.length === before.length) return [key, 'remove'];
  return after.length > 1 ? [after[Math.min(at, after.length - 1)], 'remove'] : [key, 'add'];
}

/* rows can be dragged where there is a mouse; touch uses the buttons (44px) */
const finePointer = () => { try { return matchMedia('(pointer: fine)').matches; } catch { return false; } };

/** Open the builder for a brand. current = the brand's layout row in use (reads.js reportLayouts .current) or null;
    rows = the brand's layout rows; currentId = the id in use; onDone() redraws the page after a save lands (on close
    while the drawer is open, at once once it is closed; report.js redraws only while the route is still that brand's
    report page). */
export function openBuilder({ brand, current = null, rows = [], currentId = null, onDone = () => {} } = {}) {
  if (!brand || !brand.id) return null;
  const saver = saverFor(brand.id, { id: (current || rows[0] || {}).id || null });
  const start = startOf({ current, rows, currentId, saver });
  saver.setId(start.id);
  let order = start.order, inUse = start.inUse, open = true, landedOpen = false;
  const status = h('p', { class: 'rp-bld-st muted', role: 'status', 'aria-live': 'polite' }, saver.stalled() ? STALLED : saver.waiting() ? NOT_SAVED : SAVE_HINT);
  const setStatus = (text, tone) => { status.textContent = text; status.className = 'rp-bld-st ' + (tone === 'bad' ? 'bad' : 'muted'); };
  saver.attach({
    onState(s) {
      if (!open) return;
      if (s.kind === 'waiting' || s.kind === 'saving') setStatus('Saving...');
      else if (s.kind === 'saved') setStatus(savedWords(s.at));
      else if (s.kind === 'error') setStatus(s.retrying ? NOT_SAVED : s.gaveUp ? STALLED : 'Not saved: ' + ((s.error && s.error.message) || 'the server said no') + '.', 'bad');
    },
    onLanded() { if (open) landedOpen = true; else onDone(); },
  });
  /* a change left waiting with nothing set to send it (the retries ran out, a reset failed): opening sends it now */
  if (saver.stalled()) saver.flush();
  const list = h('ol', { class: 'rp-bld-list', tabindex: '-1', 'aria-label': 'Blocks on the report, in order' });
  const adds = h('div', { class: 'rp-bld-add' });
  const note = h('p', { class: 'rp-bld-note muted' }, NO_LINK_NOTE);
  const resetBtn = h('button', { type: 'button', class: 'btn secondary rp-bld-reset' }, ic('undo'), h('span', null, 'Back to the default order'));
  const drag = finePointer();
  let dragKey = null;
  const busy = () => saver.busy();

  const commit = (next, focus) => {
    if (busy()) return;
    if (next.length === order.length && next.every((k, i) => k === order[i])) return;
    order = next; inUse = true;
    paint(focus);
    saver.change(order);
  };
  const btn = (name, label, on, act, key) => {
    const b = h('button', { type: 'button', class: 'rp-bld-b', 'aria-label': label, title: label, dataset: { act, key } }, ic(name));
    if (on && !busy()) b.addEventListener('click', on); else b.disabled = true;
    return b;
  };
  function row(k) {
    const e = BLOCK[k], label = labelOf(k);
    const last = order.length === 1;
    const canDrag = drag && !busy();
    const li = h('li', { class: 'rp-bld-row' + (e.zone === 'top' ? ' top' : ''), dataset: { key: k }, draggable: canDrag ? 'true' : null, 'aria-disabled': busy() ? 'true' : null },
      drag ? h('span', { class: 'rp-bld-grip', 'aria-hidden': 'true' }, ic('drag')) : null,
      h('div', { class: 'rp-bld-n' }, h('b', null, label),
        h('span', { class: 'rp-bld-m' }, e.zone === 'top' ? 'Opens the report' : e.group,
          e.link ? null : h('span', { class: 'rp-bld-chip' }, 'Not on the client link'))),
      h('div', { class: 'rp-bld-acts' },
        btn('arrow-up', `Move ${label} up`, canMove(order, k, -1) ? () => commit(moveKey(order, k, -1), [k, 'up']) : null, 'up', k),
        btn('arrow-down', `Move ${label} down`, canMove(order, k, 1) ? () => commit(moveKey(order, k, 1), [k, 'down']) : null, 'down', k),
        btn('close', last ? 'A report keeps at least one block' : `Remove ${label}`, last ? null : () => commit(removeKey(order, k), focusAfterRemove(order, k)), 'remove', k)));
    if (canDrag) {
      li.addEventListener('dragstart', ev => { dragKey = k; li.classList.add('lifted'); try { ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', k); } catch {} });
      li.addEventListener('dragend', () => { dragKey = null; li.classList.remove('lifted'); list.querySelectorAll('.over').forEach(x => x.classList.remove('over')); });
      li.addEventListener('dragover', ev => { if (!dragKey || dragKey === k) return; ev.preventDefault(); li.classList.add('over'); });
      li.addEventListener('dragleave', () => li.classList.remove('over'));
      li.addEventListener('drop', ev => {
        ev.preventDefault(); li.classList.remove('over');
        const from = dragKey; dragKey = null;
        if (from && from !== k) commit(moveTo(order, from, order.indexOf(k)), null);
      });
    }
    return li;
  }
  function paint(focus) {
    list.replaceChildren(...order.map(row));
    const left = available(order);
    const groups = [...new Set(left.map(x => x.group))];
    adds.replaceChildren(...(left.length ? groups.map(g => h('div', { class: 'rp-bld-g' }, h('h4', null, g), h('div', { class: 'rp-bld-gb' },
      left.filter(x => x.group === g).map(x => {
        const b = h('button', { type: 'button', class: 'rp-bld-addb', dataset: { key: x.key } }, ic('plus'), h('span', null, x.label), x.link ? null : h('small', null, 'Not on the client link'));
        if (busy()) b.disabled = true; else b.addEventListener('click', () => commit(addKey(order, x.key), [x.key, 'up']));
        return b;
      })))) : [h('p', { class: 'muted rp-bld-none' }, 'Every block is on the report.')]));
    note.hidden = !linkNote(order);
    resetBtn.disabled = busy() || (!inUse && isDefault(order));
    /* keep the reader's place inside the panel: the same button on the moved row, the neighbor's Remove after a
       Remove (or the block's Add button), else the row's first live button, else the list itself */
    if (focus) {
      const [k, a] = focus;
      const r = list.querySelector(`li[data-key="${k}"]`);
      const b = a === 'add' ? adds.querySelector(`button[data-key="${k}"]:not([disabled])`)
        : r && (r.querySelector(`button[data-act="${a}"]:not([disabled])`) || r.querySelector('button:not([disabled])'));
      (b || list).focus();
    }
  }
  resetBtn.addEventListener('click', async () => {
    const yes = await confirmBox({ title: 'Back to the default order?', text: 'This brand\'s weekly and monthly reports go back to the standard order. Reports already sent keep the layout they were sent with.', yes: 'Use the default order' });
    if (!yes || busy()) return;
    const p = saver.reset();
    setStatus('Saving...');
    paint(null);                                  // rows off while the reset is on its way
    list.focus();
    try {
      await p;
      order = [...DEFAULT_ORDER.page]; inUse = false;
      paint(null);
    } catch (e) {
      paint(null);
      /* the team's last change came back to wait: it saves with the next change */
      setStatus(saver.stalled() ? STALLED : 'Not saved: ' + ((e && e.message) || 'could not reach the server') + '.', 'bad');
      toast('The default order was not saved. Try again.', { tone: 'bad' });
    }
    list.focus();
  });

  return openPanel({ key: 'report_layout', more: false, title: 'Report layout', sub: brand.name, source: 'Weekly and monthly reports', width: 480,
    render(body) {
      paint(null);
      body.append(h('div', { class: 'rp-bld' },
        h('p', { class: 'rp-bld-p' }, 'Pick the blocks and their order for this brand\'s reports. A sent report keeps the layout it was sent with.'),
        status,
        h('h3', { class: 'rp-sub' }, 'On the report'),
        list,
        note,
        h('h3', { class: 'rp-sub' }, 'Add a block'),
        adds,
        h('div', { class: 'rp-bld-f' }, resetBtn)));
    },
    onClose() {
      open = false;
      /* one redraw for what landed while the drawer was open: now, or when the last change lands (onLanded, closed
         path); a save that lands any time later redraws when it lands */
      const had = landedOpen; landedOpen = false;
      if (!saver.waiting()) { if (had) onDone(); return; }
      const seen = saver.landings();
      saver.flush().finally(() => { if (had && saver.landings() === seen) onDone(); });
    },
  });
}
