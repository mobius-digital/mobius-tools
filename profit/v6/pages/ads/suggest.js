/* Ads > Meta: the Suggestions side panel (kit/panel.js: right side on a desktop, a bottom sheet on a phone). It never
   leads the page: it opens from the Suggestion column, the count chip over the table, or a link.
   Address (after '?', kept on Back and in a shared link):
     sg=side       the panel is open
     sgmode=rules|ai   show that mode in the panel (the person's own mode is not changed); default the page's mode,
                   My rules when the page is on Data only
     sgrow=<key>   open on that row (the buyer list key)
   Blocks: the head (mode, goal, when read, hands off); "N to decide" with every open row grouped by ad set, the
   set's own line first (the ad set first rule); Too early (collapsed); Decided today, with Undo for a Yes made here.
   Yes, No and Undo are act.js; the lists are act-model.js sections(). A decision made here shows at once (this
   tab's overlay) and the read cache is reset by the write, so the next read is the server's. */

import { h, ic, swap, segmented, callChip, empty, skeleton, errorState, addStyles } from '../../kit.js';
import { openPanel } from '../../kit/panel.js';
import { callsFor } from '../../calls.js';
import { session } from '../../session.js';
import { relativeTime } from '../../fmt.js';
import { setPage } from './shared.js';
import { sections, withLocal, canUndo, UNDO_MS } from './act-model.js';
import { yesNo, undoSheet, mayWrite } from './act.js';
import { clearDecision, actRow, moveOf, blocked, moveText, decidable, canWrite, prospecting } from './act-model.js';
import { APP_NAME } from '../../config.js';
import { localDate } from '../../window.js';
import { write } from '../../write.js';
import { rowView, rowPicture, setCardEl, deliveryEl, lastChangeEl, cpaSparkEl, SGROW_CSS } from './sgrow.js';
import { modeFor } from '../../modes.js';

const CSS = `
.sg{display:grid;gap:18px}
.sg-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px}
.sg-head .sp{flex:1}
.sg-chipline{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;background:var(--surface-2,transparent);box-shadow:inset 0 0 0 1px var(--line);font-size:12.5px;color:var(--ink-2,var(--ink))}
.sg-chipline svg{width:14px;height:14px}
.sg-lock{color:var(--bad)}
.sg-h3{margin:0;font-size:15px;font-weight:600;display:flex;align-items:baseline;gap:8px}
.sg-h3 small{font-weight:400;color:var(--muted);font-size:12.5px}
.sg-g{display:grid;border-radius:var(--r-card,14px);box-shadow:inset 0 0 0 1px var(--line);overflow:hidden}
.sg-gh{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;padding:10px 14px;background:var(--surface-2,transparent);font-size:13px}
.sg-gh b{font-weight:600}.sg-gh span{color:var(--muted);font-size:12px}
.sg-r{display:grid;gap:6px;padding:12px 14px;border-top:1px solid var(--line);scroll-margin:80px}
.sg-gh+.sg-r{border-top:0}
.sg-r.set{background:color-mix(in srgb,var(--surface-2,transparent) 50%,transparent)}
.sg-r.hit{box-shadow:inset 3px 0 0 var(--brand,var(--data))}
.sg-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
.sg-top .call{flex:none}
.sg-lv{font-size:11.5px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}
.sg-nm{font-weight:600;font-size:14px;overflow-wrap:anywhere;min-width:0}
.sg-why{margin:0;font-size:13.5px;line-height:1.45;color:var(--ink-2,var(--ink))}
.sg-f{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12.5px;color:var(--muted);font-variant-numeric:tabular-nums}
.sg-f b{color:var(--ink);font-weight:600}.sg-f .good b{color:var(--good)}.sg-f .bad b{color:var(--bad)}
.sg-rule,.sg-ai{margin:0;font-size:12px;color:var(--muted)}
.sg-ai{display:flex;gap:6px;align-items:flex-start}.sg-ai svg{width:14px;height:14px;flex:none;margin-top:1px}
.sg-note{font-size:12.5px;color:var(--muted)}
.sg-does{margin:0;font-size:13px;font-weight:600;color:var(--ink)}
.sg-dec{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:12.5px;color:var(--muted)}
.sg-dec b{color:var(--ink);font-weight:600}
.sg-early summary{cursor:pointer;font-weight:600;font-size:15px;list-style:revert;padding:4px 0}
.sg-early summary small{font-weight:400;color:var(--muted);font-size:12.5px;margin-left:6px}
.sg-early .sg-g{margin-top:10px}
.sg-none{margin:0;padding:12px 14px;color:var(--muted);font-size:13.5px}
.c-chipbtn{border:0;background:none;padding:0;cursor:pointer;font:inherit}
.c-chipbtn:focus-visible{outline:2px solid var(--focus,var(--brand));outline-offset:2px;border-radius:999px}
.c-chip .lk,.call .lk{width:12px;height:12px;margin-right:2px;vertical-align:-1px}
.ads-sgbtn{border:0;cursor:pointer;font:inherit}
`;
export const suggestStyles = () => { addStyles('sg-css', CSS); addStyles('sg-row-css', SGROW_CSS); };

/* this tab's own decisions, by call id: { decision: 'yes'|'no'|null, by, at, day, note, writes, undone, summary, row }.
   Suggestions are read for one Central day: an entry from an earlier day is dropped (a tab left open overnight). */
const OVERLAY = new Map();
const today = () => localDate('America/Chicago');
function pruneOverlay() { const d = today(); for (const [k, o] of OVERLAY) if (!o || o.day !== d) OVERLAY.delete(k); return OVERLAY; }
const LISTENERS = new Set();
const changed = () => LISTENERS.forEach(fn => { try { fn(); } catch {} });
/** fn() after any decision or Undo made in this tab. Returns an unsubscribe. */
export function onSuggest(fn) { LISTENERS.add(fn); return () => LISTENERS.delete(fn); }
/** The call with this tab's own decision on top. */
export const liveCall = call => (call ? withLocal(call, pruneOverlay().get(call.id)) : call);
/** The number to decide in a list of calls, with this tab's decisions applied. */
export const openCount = calls => sections(calls || [], pruneOverlay()).count;
/** Record a decision made on this tab (act.js onDone answers). */
export function noteDecision(call, res) {
  if (!call) return;
  if (!res || res.decision == null) OVERLAY.set(call.id, { decision: null, day: today() });
  else OVERLAY.set(call.id, { decision: res.decision, by: res.by || null, at: new Date().toISOString(), day: today(), note: res.note || null, writes: res.writes || [], undone: [], summary: res.summary || null, row: actRow(call) });
  changed();
}
/** A write was undone from Changes: a Yes made in this tab for it comes off, so its suggestion is back (as the
    toast's Undo does). A minimum and pause pair comes off only once both of its writes are undone. */
export async function afterUndo(writeId) {
  if (!canWrite(session())) return;
  for (const [id, o] of pruneOverlay()) {
    if (!o || !o.decision || !(o.writes || []).includes(writeId)) continue;
    o.undone = [...new Set([...(o.undone || []), writeId])];
    if (!o.writes.every(w => o.undone.includes(w))) continue;
    if (o.row) await clearDecision((n, b) => write(n, b), o.row);
    OVERLAY.set(id, { decision: null, day: today() });
  }
  changed();
}

const MODES = [{ id: 'rules', label: 'My rules' }, { id: 'ai', label: 'Rules + AI' }];
const validMode = v => (v === 'rules' || v === 'ai' ? v : null);
/** The panel's keys in the address now: { sg, sgmode, sgrow }. */
export function sgNow() {
  const q = new URLSearchParams(typeof location !== 'undefined' ? String(location.hash).split('?')[1] || '' : '');
  return { sg: q.get('sg'), sgmode: validMode(q.get('sgmode')), sgrow: q.get('sgrow') };
}
const LEVEL = { ad: 'Ad', adset: 'Ad set', campaign: 'Campaign', brand: 'Brand' };
const nameOf = v => { const s = String(v || ''); return s.includes('@') ? s.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, m => m.toUpperCase()) : s; };
const rowId = id => 'sg-row-' + String(id).replace(/[^\w-]/g, '_');

/** The chip a row shows: the kit's call chip, with a lock on a hands off brand. onOpen makes it a button. */
export function suggestChip(call, { onOpen } = {}) {
  const c = liveCall(call);
  const shown = c.decided ? { ...c, label: c.decided.decision === 'yes' ? 'Done' : 'Said no', tone: 'quiet' } : c;
  const el = callChip(shown, onOpen ? { onOpen: () => onOpen(call) } : {});
  if (c.aiChanged && c.origin !== 'ai') { el.prepend(ic('ai', 'lk')); el.setAttribute('aria-label', 'Changed by the AI: ' + shown.label); }
  if (c.handsOff) { el.prepend(ic('lock', 'lk')); el.setAttribute('aria-label', 'Hands off, read only: ' + shown.label); }
  return el;
}

/** The number waiting for a Yes or No on a brand's Meta (this tab's decisions applied), whatever the page's mode:
    the count the top bar, the rail and Home print (UL-4). null for someone who may not write here or a hands off brand. */
export async function sgWaiting(brand, s = session()) {
  if (!brand || brand === 'all' || typeof brand !== 'object' || !canWrite(s, brand)) return null;
  const mode = modeFor(brand) === 'ai' ? 'ai' : 'rules';
  const r = await callsFor(brand, { mode });
  if (r.error && !(r.calls || []).length) return null;
  return { n: openCount(r.calls), platform: 'meta', label: 'Meta' };
}

let OPEN = null, KEEP = false, SRC = null;
/** Open the panel. ctx: the page's (brand, win, mode). row: a buyer list key to open on. src: what the rows draw
    beside their words (the page's Meta tree index, change log rows, goal cost, openAd), sgrow.js rowView. */
export function openSuggest(ctx, { row = null, src = null } = {}) {
  if (src) SRC = src;
  const S = src || SRC || {};
  suggestStyles();
  const brand = ctx.brand;
  const q = sgNow();
  let mode = validMode(q.sgmode) || (ctx.mode && ctx.mode !== 'data' ? ctx.mode : 'rules');
  let focus = row || q.sgrow || null;
  setPage({ sg: 'side', sgrow: focus, sgmode: q.sgmode ? mode : null });
  /* the page this panel belongs to: a close that comes from leaving it (Back, a link) leaves the new address alone */
  const path0 = String(location.hash).split('?')[0];
  let body = null, data = null, live = true;
  const off = onSuggest(() => draw());
  const panel = openPanel({ title: 'Suggestions', sub: (brand ? brand.name + ', ' : '') + 'Meta', width: 520,
    render: b => { body = b; draw(); },
    onClose: () => { live = false; off(); if (OPEN === panel) OPEN = null; if (!KEEP && String(location.hash).split('?')[0] === path0) setPage({ sg: null, sgmode: null, sgrow: null }); } });
  OPEN = panel;
  const s = session();
  const client = s.role === 'client' || s.asClient;

  async function load() {
    data = null; draw();
    try { data = await callsFor(brand, { mode, win: ctx.win }); } catch (e) { data = { calls: [], error: (e && e.message) || 'No answer' }; }
    if (live) draw();
  }
  const done = call => res => noteDecision(call, res);

  function rowEl(call, { compact = false } = {}) {
    const c = liveCall(call);
    const raw = c.raw || {};
    const facts = (c.facts || []).slice(0, 4);
    /* UL-5: the ad, its ad set, cost per sale by day, role, delivery and the last change, beside the words */
    const v = compact ? null : rowView(c, S);
    const cur = raw.currency || (brand && brand.currency) || 'USD';
    const openAd = v && S.openAd && c.level === 'ad' ? id => S.openAd(id) : v && S.openAd && v.ad ? id => S.openAd(id) : null;
    const nameEl = openAd && c.level === 'ad'
      ? h('button', { type: 'button', class: 'sg-nmb', onclick: () => openAd(String(raw.ad_id || c.objectId)) }, c.objectName || raw.name || '')
      : h('span', { class: 'sg-nm' }, c.objectName || raw.name || '');
    const why = c.handsOff ? 'Hands off: read only' : c.expired ? 'Old read: past its window'
      : blocked(c) ? (prospecting(c) ? APP_NAME + ' will not turn off or cut a New people set. It needs new ads.' : 'No Yes here: it would not make exactly the change this row shows.') : null;
    const act = compact ? null : yesNo(c, done(call));
    /* what Yes does, printed from the body the write sends (shown = sent) */
    const does = !compact && act ? h('p', { class: 'sg-does' }, moveText(actRow(c), (c.raw || {}).suggested_budget || undefined, (c.raw || {}).currency || 'USD')) : null;
    /* the picture beside one column of words (no grid rows left empty under a short row) */
    const parts = [
      h('div', { class: 'sg-top' }, suggestChip(call), h('span', { class: 'sg-lv' }, LEVEL[c.level] || 'Ad set'), nameEl),
      c.reason ? h('p', { class: 'sg-why' }, c.reason) : null,
      facts.length && !compact ? h('div', { class: 'sg-f' }, facts.map(f => h('span', { class: f.tone || '' }, f.label + ' ', h('b', null, f.value)))) : null,
      v ? deliveryEl(v, cur) : null,
      v ? cpaSparkEl(v, brand, c.goal, cur, S.model) : null,
      v ? setCardEl(v, c, cur, S.changesRange) : null,
      v ? lastChangeEl(v, S.changesRange || undefined) : null,
      c.rule && !compact ? h('p', { class: 'sg-rule' }, 'Rule: ' + String(c.rule).replace(/\.+$/, '') + (c.goal && c.goal.name ? '. Judged against ' + String(c.goal.name).replace(/^Goal /, 'the goal of ') : '')) : null,
      mode === 'ai' && c.aiNote && !compact ? h('p', { class: 'sg-ai' }, ic('ai'), c.aiNote) : null,
      c.aiChanged && !compact ? h('p', { class: 'sg-ai' }, ic('ai'), 'The AI changed this suggestion; the words and the move are the AI’s.') : null,
      does,
      act || (why ? h('span', { class: 'sg-note' }, why) : !compact && !client && mayWrite(c) && !act ? h('span', { class: 'sg-note' }, 'Nothing to change in Meta from this one') : null)];
    return h('div', { class: 'sg-r' + (c.level === 'adset' ? ' set' : '') + (v ? ' wpic' : ''), id: rowId(c.id), dataset: { key: c.id } },
      ...(v ? [rowPicture(v, openAd), h('div', { class: 'sg-main' }, parts)] : parts));
  }
  function groupEl(g, opts) {
    return h('div', { class: 'sg-g' }, h('div', { class: 'sg-gh' }, h('b', null, g.name || 'Ad set'), h('span', null, [LEVEL[g.level] || 'Ad set', g.sub].filter(Boolean).join(', '))), g.rows.map(c => rowEl(c, opts)));
  }
  function decidedEl(c) {
    const d = c.decided;
    const yes = d.decision === 'yes';
    const sess = session();
    const undoable = yes && d.local && (d.writes || []).length && canUndo({ write: d.writes[0], at: d.at, undone: false }, sess, Date.now(), brand);
    return h('div', { class: 'sg-r', id: rowId(c.id) },
      h('div', { class: 'sg-top' }, suggestChip(c), h('span', { class: 'sg-lv' }, LEVEL[c.level] || 'Ad set'), h('span', { class: 'sg-nm' }, c.objectName || '')),
      h('div', { class: 'sg-dec' }, h('b', null, yes ? 'Yes' : 'No'), d.by ? h('span', null, 'by ' + nameOf(d.by)) : null, d.at ? h('span', null, relativeTime(d.at)) : null),
      d.summary || d.note ? h('p', { class: 'sg-why' }, d.summary || d.note) : null,
      undoable && !client ? h('div', { class: 'mw-act' }, h('button', { type: 'button', class: 'btn sm secondary', onclick: () => undoSheet({ act: c.brandId, writes: d.writes, what: d.summary || c.label, name: c.objectName },
        async ok => { if (!ok) return; await clearDecision((n, b) => write(n, b), actRow(c)); noteDecision(c, { decision: null }); }) }, ic('undo'), 'Undo')) : null,
      yes && !d.local && brand && !client ? h('a', { class: 'sg-note', href: '#/brand/' + encodeURIComponent(brand.slug) + '/changes/index' }, 'Undo it in Changes') : null);
  }

  function draw() {
    if (!body || !live) return;
    if (client) { swap(body, empty({ title: 'Suggestions are for the team', text: 'Nothing for you to decide here. The changes we make are under Changes.', icon: 'lock' })); return; }
    if (!brand) { swap(body, empty({ title: 'Pick a brand', text: 'Suggestions show one brand at a time.' })); return; }
    const head = h('div', { class: 'sg-head' },
      segmented(MODES, mode, id => { mode = id; setPage({ sgmode: id }); load(); }, { label: 'Suggestions to show', size: 'sm' }),
      h('span', { class: 'sp' }),
      data && data.calls && data.calls[0] && data.calls[0].goal && data.calls[0].goal.name ? h('span', { class: 'sg-chipline' }, ic('target'), data.calls[0].goal.name) : null,
      data && data.asOf ? h('span', { class: 'sg-chipline' }, 'Read ' + relativeTime(data.asOf)) : null,
      brand.handsOff ? h('span', { class: 'sg-chipline sg-lock' }, ic('lock'), 'Hands off, read only') : null);
    if (!data) { swap(body, h('div', { class: 'sg' }, head, skeleton('row', 5))); return; }
    if (data.error && !(data.calls || []).length) { swap(body, h('div', { class: 'sg' }, head, errorState({ title: 'Suggestions did not load', text: data.error, onRetry: load }))); return; }
    const S = sections(data.calls, pruneOverlay());
    const writer = canWrite(session(), brand);
    const shown = S.groups.reduce((t, g) => t + g.rows.length, 0);
    const parts = [head,
      h('h3', { class: 'sg-h3' }, writer ? S.count + ' to decide' : shown + (shown === 1 ? ' suggestion' : ' suggestions'), h('small', null, 'by ad set, the set first')),
      ...(S.groups.length ? S.groups.map(g => groupEl(g)) : [h('p', { class: 'sg-none' }, 'Nothing to decide today.')])];
    if (S.early.length) parts.push(h('details', { class: 'sg-early', open: focus && S.early.some(c => c.id === focus) ? true : null },
      h('summary', null, 'Too early to judge', h('small', null, S.early.length + ', judged after 2x the goal cost is spent')),
      groupEl({ name: 'Waiting for data', level: 'ad', sub: null, rows: S.early }, { compact: true })));
    parts.push(h('h3', { class: 'sg-h3' }, 'Decided today', h('small', null, String(S.decided.length))),
      S.decided.length ? h('div', { class: 'sg-g' }, S.decided.map(decidedEl)) : h('p', { class: 'sg-none' }, 'Nothing decided yet today.'));
    swap(body, h('div', { class: 'sg' }, ...parts));
    if (focus) {
      const el = body.querySelector('#' + rowId(focus));
      if (el) { el.classList.add('hit'); try { el.scrollIntoView({ block: 'center' }); } catch {} }
      focus = null;
    }
  }
  load();
  return panel;
}
/** Is the panel open now? */
export const suggestOpen = () => !!OPEN;
/** Close the panel when the page goes. */
export function closeSuggest() { if (OPEN) { KEEP = true; try { OPEN.close({ silent: true, keepAddress: true }); } catch {} KEEP = false; OPEN = null; } }
export { UNDO_MS };
