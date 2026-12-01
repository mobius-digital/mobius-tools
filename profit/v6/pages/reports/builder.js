/* Reports > Report layout: the team's builder (2026-12-01, report builder PR B). A drawer from the "Report layout"
   button in the Weekly / Monthly head (a bottom sheet on a phone). TEAM ONLY: report.js draws the button only when
   canEdit (never for a client or "See as client"), and the server refuses a client too.
   One layout per brand, for its weekly and monthly reports. The rows are the blocks in order: Move up, Move down,
   Remove (and drag on a desktop); "Add a block" lists what is left, grouped. Every change saves itself (400ms after
   the last one) through write.js 'layout.save' with use: true, so the brand's reports draw it at once; a failed save
   is kept in this tab and tried again. "Back to the default order" (asked first, in-app) clears the brand's layout
   through 'layout.use' with layout_id null. A sent report keeps the layout it was sent with; only drafts and new
   reports follow the builder. Closing the drawer redraws the page. */

import { h, ic } from '../../kit.js';
import { openPanel } from '../../kit/panel.js';
import { confirm as confirmBox, toast } from '../../kit/overlay.js';
import { write } from '../../write.js';
import { isSample } from '../../data.js';
import { BLOCK, DEFAULT_ORDER } from '../../kit/blocks-catalog.js';
import { fromSpec, toSpec, moveKey, moveTo, canMove, removeKey, addKey, available, isDefault, labelOf } from './layout.js';
import { sampleLayoutSave, sampleLayoutUse } from './sample.js';

export const SAVE_HINT = 'Changes save as you make them.';
export const NOT_SAVED = 'Not saved. Kept in this tab; retrying.';
export const LAYOUT_NAME = 'Report layout';
const clock = at => { try { return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(at).replace(/\s/g, ' '); } catch { return ''; } };
/** "Saved 9:14 AM. Changes save as you make them." */
export const savedWords = at => `Saved ${clock(at)}. ${SAVE_HINT}`;
/* a refusal the same body will always get (bad layout, no access): say the server's words, do not retry */
const final = e => e && e.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 429;

/** The autosave. send(name, body) = write.js write (swapped in tests). onState({ kind: 'waiting'|'saving'|'saved'|
    'error', at, error, retrying }). -> { change(order), flush(), reset(), id(), saved() } */
export function layoutSaver({ act, id = null, send = write, sample = isSample(), delay = 400, retryMs = 4000, onState = () => {} } = {}) {
  let pending = null, timer = null, chain = Promise.resolve(), lid = id, didSave = false;
  const answer = async (name, body) => {
    const j = await send(name, body);
    /* the sample world sends nothing: its store answers as the server would */
    if (sample && j && j.sample) return name === 'layout.save' ? sampleLayoutSave(act, body) : sampleLayoutUse(act, body.layout_id);
    return j;
  };
  const save = async () => {
    if (!pending) return;
    const order = pending;
    pending = null;
    const body = { ...(lid ? { id: lid } : {}), act, name: LAYOUT_NAME, spec: toSpec(order, act), use: true };
    onState({ kind: 'saving' });
    try {
      const j = await answer('layout.save', body);
      if (j && j.id) lid = j.id;
      didSave = true;
      onState({ kind: 'saved', at: new Date() });
    } catch (e) {
      if (!pending) pending = order;           // a newer change wins; else keep this one
      const retrying = !final(e);
      onState({ kind: 'error', error: e, retrying });
      if (retrying) { clearTimeout(timer); timer = setTimeout(run, retryMs); }
      else pending = null;
    }
  };
  const run = () => (chain = chain.then(save));
  return {
    change(order) { pending = [...order]; clearTimeout(timer); onState({ kind: 'waiting' }); timer = setTimeout(run, delay); },
    flush() { clearTimeout(timer); return run(); },
    /* the brand back to today's default order (its saved row stays, for the next change) */
    async reset() {
      clearTimeout(timer); pending = null;
      await chain;
      const j = await answer('layout.use', { act, layout_id: null });
      didSave = true;
      onState({ kind: 'saved', at: new Date() });
      return j;
    },
    id: () => lid,
    saved: () => didSave,
  };
}

/* rows can be dragged where there is a mouse; touch uses the buttons (44px) */
const finePointer = () => { try { return matchMedia('(pointer: fine)').matches; } catch { return false; } };

/** Open the builder for a brand. current = the brand's layout row (reads.js reportLayouts .current) or null;
    currentId = the brand's layout id; onDone() runs after the drawer closes when anything was saved. */
export function openBuilder({ brand, current = null, currentId = null, onDone = () => {} } = {}) {
  if (!brand || !brand.id) return null;
  const start = current ? fromSpec(current.spec) : [];
  let order = start.length ? start : [...DEFAULT_ORDER.page];
  let inUse = !!currentId;
  const status = h('p', { class: 'rp-bld-st muted', role: 'status', 'aria-live': 'polite' }, SAVE_HINT);
  const setStatus = (text, tone) => { status.textContent = text; status.className = 'rp-bld-st ' + (tone === 'bad' ? 'bad' : 'muted'); };
  const saver = layoutSaver({ act: brand.id, id: current ? current.id : null, onState(s) {
    if (s.kind === 'waiting' || s.kind === 'saving') setStatus('Saving...');
    else if (s.kind === 'saved') setStatus(savedWords(s.at));
    else if (s.kind === 'error') setStatus(s.retrying ? NOT_SAVED : 'Not saved: ' + ((s.error && s.error.message) || 'the server said no') + '.', 'bad');
  } });
  const list = h('ol', { class: 'rp-bld-list', 'aria-label': 'Blocks on the report, in order' });
  const adds = h('div', { class: 'rp-bld-add' });
  const resetBtn = h('button', { type: 'button', class: 'btn secondary rp-bld-reset' }, ic('undo'), h('span', null, 'Back to the default order'));
  const drag = finePointer();
  let dragKey = null;

  const commit = (next, focus) => {
    if (next.length === order.length && next.every((k, i) => k === order[i])) return;
    order = next; inUse = true;
    paint(focus);
    saver.change(order);
  };
  const btn = (name, label, on, act, key) => {
    const b = h('button', { type: 'button', class: 'rp-bld-b', 'aria-label': label, title: label, dataset: { act, key } }, ic(name));
    if (on) b.addEventListener('click', on); else b.disabled = true;
    return b;
  };
  function row(k) {
    const e = BLOCK[k], label = labelOf(k);
    const last = order.length === 1;
    const li = h('li', { class: 'rp-bld-row' + (e.zone === 'top' ? ' top' : ''), dataset: { key: k }, draggable: drag ? 'true' : null },
      drag ? h('span', { class: 'rp-bld-grip', 'aria-hidden': 'true' }, ic('drag')) : null,
      h('div', { class: 'rp-bld-n' }, h('b', null, label),
        h('span', { class: 'rp-bld-m' }, e.zone === 'top' ? 'Opens the report' : e.group,
          e.link ? null : h('span', { class: 'rp-bld-chip' }, 'Not on the client link'))),
      h('div', { class: 'rp-bld-acts' },
        btn('arrow-up', `Move ${label} up`, canMove(order, k, -1) ? () => commit(moveKey(order, k, -1), [k, 'up']) : null, 'up', k),
        btn('arrow-down', `Move ${label} down`, canMove(order, k, 1) ? () => commit(moveKey(order, k, 1), [k, 'down']) : null, 'down', k),
        btn('close', last ? 'A report keeps at least one block' : `Remove ${label}`, last ? null : () => commit(removeKey(order, k), null), 'remove', k)));
    if (drag) {
      li.addEventListener('dragstart', ev => { dragKey = k; li.classList.add('lifted'); try { ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', k); } catch {} });
      li.addEventListener('dragend', () => { dragKey = null; li.classList.remove('lifted'); list.querySelectorAll('.over').forEach(x => x.classList.remove('over')); });
      li.addEventListener('dragover', ev => { if (!dragKey || dragKey === k) return; ev.preventDefault(); li.classList.add('over'); });
      li.addEventListener('dragleave', () => li.classList.remove('over'));
      li.addEventListener('drop', ev => { ev.preventDefault(); li.classList.remove('over'); if (dragKey && dragKey !== k) commit(moveTo(order, dragKey, order.indexOf(k)), null); });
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
        b.addEventListener('click', () => commit(addKey(order, x.key), [x.key, 'up']));
        return b;
      })))) : [h('p', { class: 'muted rp-bld-none' }, 'Every block is on the report.')]));
    resetBtn.disabled = !inUse && isDefault(order);
    /* keep the reader's place: the same button on the moved row, else the row's first live button */
    if (focus) {
      const [k, a] = focus;
      const r = list.querySelector(`li[data-key="${k}"]`);
      const b = r && (r.querySelector(`button[data-act="${a}"]:not([disabled])`) || r.querySelector('button:not([disabled])'));
      if (b) b.focus();
    }
  }
  resetBtn.addEventListener('click', async () => {
    const yes = await confirmBox({ title: 'Back to the default order?', text: 'This brand\'s weekly and monthly reports go back to the standard order. Reports already sent keep the layout they were sent with.', yes: 'Use the default order' });
    if (!yes) return;
    try {
      await saver.reset();
      order = [...DEFAULT_ORDER.page]; inUse = false;
      paint(null);
    } catch (e) {
      setStatus('Not saved: ' + ((e && e.message) || 'could not reach the server') + '.', 'bad');
      toast('The default order was not saved. Try again.', { tone: 'bad' });
    }
  });

  return openPanel({ key: 'report_layout', title: 'Report layout', sub: brand.name, source: 'Weekly and monthly reports', width: 480,
    render(body) {
      paint(null);
      body.append(h('div', { class: 'rp-bld' },
        h('p', { class: 'rp-bld-p' }, 'Pick the blocks and their order for this brand\'s reports. A sent report keeps the layout it was sent with.'),
        status,
        h('h3', { class: 'rp-sub' }, 'On the report'),
        list,
        h('h3', { class: 'rp-sub' }, 'Add a block'),
        adds,
        h('div', { class: 'rp-bld-f' }, resetBtn)));
    },
    onClose() { saver.flush().finally(() => { if (saver.saved()) onDone(); }); },
  });
}
