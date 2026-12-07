/* Email and SMS > Flows. "Are the always-on emails and texts there, and earning?"
   Header: flows are read on Klaviyo's last 90 days, so the page has no date range or compare. The five core flows
   (Welcome, Abandoned cart, Browse abandonment, Post purchase, Win back) as slots, matched by trigger and name, then
   name alone, then trigger alone ("by trigger only"); the slot says which. Then every flow with its status and
   results; a row opens to its messages (Klaviyo what=flow&id=, read on first open). Results Klaviyo did not return
   are dashes with the reason, never zeros.
   Reads: Klaviyo what=flows_report and what=flow. Read only; no load(). */

import { h, swap, addStyles, skeleton, errorState, staleStamp, block, dataTable, statusDot, toast } from '../../kit.js';
import { money } from '../../fmt.js';
import { klaviyoFor, flowsFor, oldest, headSources } from './reads.js';
import { flowsModel, flowMessages, ok, FLOWS_ATTR } from './model.js';
import { footLine, klaviyoState, usd, rate, notReadLine } from './sheet.js';
import { CSS } from './styles.js';
import { isV7 } from '../../look.js';
import { flowsV7, MENU_LABEL } from './v7.js';

let TICKET = 0, ALIVE = false;
export const LAST_90 = "Flows are read on Klaviyo's last 90 days";

export async function readFlows(ctx, { fresh = false } = {}) {
  /* the new look follows the date bar (audit 12-06: flows were fixed to 90 days whatever the dates said); the old look
     keeps Klaviyo's last 90 days */
  const { rep, fallback } = isV7() ? await flowsFor(ctx.brand, ctx.win, { fresh }) : { rep: await klaviyoFor(ctx.brand, 'flows_report', { fresh }), fallback: null };
  return { asOf: oldest([rep]), sources: headSources([{ id: 'klaviyo', name: 'Klaviyo', reads: [rep] }]), model: { ...flowsModel(rep.error ? { error: rep.error } : rep.data), fallback } };
}

export const flowStatus = s => (s === 'live' ? statusDot('good', 'Live') : s === 'manual' ? statusDot('warn', 'Switched off') : s === 'draft' ? statusDot('off', 'Draft') : statusDot('off', s ? String(s) : 'Not read'));
const channelWords = ch => (ch && ch.length ? ch.map(c => (c === 'sms' ? 'Text' : 'Email')).join(' and ') : 'No sends');

export default {
  title: () => (isV7() ? MENU_LABEL : 'Email and SMS'),
  /* the date bar in the new look only (the old look reads Klaviyo's last 90 days) */
  get controls() { return isV7() ? ['range'] : []; },
  attrLine: FLOWS_ATTR,
  render(el, ctx) {
    addStyles('em-css', CSS);
    ctx.setHead({ ownModel: true });
    const my = ++TICKET; ALIVE = true;
    const root = h('div', { class: 'em' }, skeleton('tile', 5), skeleton('row', 7));
    swap(el, root);
    if (!ctx.brand) { swap(root, errorState({ title: 'Pick a brand', text: 'Email and SMS shows one brand. Pick a brand at the top.' })); return; }
    const run = fresh => readFlows(ctx, { fresh }).then(d => { if (my === TICKET && ALIVE) draw(root, ctx, d, () => run(true), my); })
      .catch(e => { if (my === TICKET && ALIVE) swap(root, errorState({ title: 'Could not load flows', text: (e && e.message) || 'Try again.', onRetry: () => run(true) })); });
    run(false);
  },
  cleanup() { ALIVE = false; TICKET++; },
};

function draw(root, ctx, d, refresh, my) {
  /* the reads go to the top bar in the new look only (its Refresh dot); the old look keeps its own stamp and no chip */
  ctx.setHead({ ownModel: true, ...(isV7() ? { asOf: d.asOf, sources: d.sources } : {}) });
  const m = d.model;
  if (isV7()) { flowsV7(root, ctx, d, { flowTable: box => flowTable(box, ctx, m.rows, my) }); return; }
  const top = h('div', { class: 'em-top' }, h('span', null, h('b', null, LAST_90), '.'), h('span', { class: 'sp' }), (isV7() ? null : staleStamp({ asOf: d.asOf, onRefresh: refresh })));
  if (m.error) { swap(root, top, block({ title: 'Flows', range: 'Last 90 days', source: 'Klaviyo', share: false }, klaviyoState(ctx.brand, m, 'Flows')), footLine()); return; }
  const tableBox = h('div');
  swap(root, top, notReadLine(m.reason), core(m), block({ title: 'Every flow', range: "Last 90 days · Klaviyo's count · tap a flow for its messages", source: 'Klaviyo', share: false, flush: true }, tableBox),
    footLine());
  flowTable(tableBox, ctx, m.rows, my);
}

const HOW = { both: 'Matched by trigger and name', name: 'Matched by name', trigger: 'Matched by trigger only' };
function core(m) {
  return block({ title: 'The five core flows', range: 'Live or not, and what each made in the last 90 days', source: 'Klaviyo', share: false },
    h('div', { class: 'em-core' }, m.core.map(c => {
      const f = c.flow;
      return h('div', { class: 'em-slot' + (f ? '' : ' miss') },
        h('b', null, c.label),
        f ? flowStatus(f.status) : statusDot('bad', 'Not found'),
        f ? h('span', { title: f.name }, f.name) : h('span', null, 'No flow by this name'),
        f ? h('span', { class: 'num' }, f.notRead ? 'Sales not read' : usd(f.sales || 0) + ' sales') : null,
        h('small', null, f ? HOW[c.how] + (c.how === 'trigger' ? ': ' + f.trigger : '') : 'Looked for by name and trigger'));
    })));
}

/* the table, its open flows kept across a redraw of the table alone */
function flowTable(box, ctx, rows, my) {
  const loaded = new Map(), open = new Set(), busy = new Set();
  const cols = [
    { id: 'name', label: 'Flow', format: 'text' },
    { id: 'status', label: 'Status', format: 'text', cell: r => (r.msg ? (r.channel === 'sms' ? 'Text' : 'Email') : busy.has(r.id) ? 'Reading' : flowStatus(r.status)) },
    { id: 'channels', label: 'Sends by', format: 'text', value: r => (r.msg ? null : channelWords(r.channels)), cell: r => (r.msg ? '' : channelWords(r.channels)) },
    { id: 'recipients', label: 'Messages', format: 'count' },
    { id: 'open_rate', label: 'Opened', format: 'pct', cell: r => (r.notRead ? '' : r.channel === 'sms' || (r.channels && r.channels.length === 1 && r.channels[0] === 'sms') ? 'Text' : rate(r.open_rate)) },
    { id: 'click_rate', label: 'Clicked', format: 'pct', cell: r => (r.notRead ? '' : rate(r.click_rate)) },
    { id: 'orders', label: 'Orders', format: 'count' },
    { id: 'sales', label: "Sales, Klaviyo's count", format: 'money' },
    { id: 'per_message', label: 'Per message', format: 'money_precise', cell: r => (ok(r.per_message) ? money(r.per_message, { cents: true }) : '') },
  ];
  const paint = () => {
    const shaped = rows.map(r => (loaded.has(r.id) ? { ...r, children: loaded.get(r.id) } : r));
    const t = dataTable({ label: 'Flows, last 90 days', chooser: false, views: false, rows: shaped, columns: cols, open: [...open].map(id => '/' + id), onRow: toggle });
    swap(box, t.el);
  };
  async function toggle(r) {
    if (r.msg) return;
    if (loaded.has(r.id)) { open.has(r.id) ? open.delete(r.id) : open.add(r.id); paint(); return; }
    if (busy.has(r.id)) return;
    busy.add(r.id); paint();
    const res = await klaviyoFor(ctx.brand, 'flow', { id: r.id });
    busy.delete(r.id);
    if (my !== TICKET || !ALIVE) return;
    if (res.error) { toast('Could not read the messages of ' + r.name + ': ' + res.error, { tone: 'bad' }); paint(); return; }
    const msgs = flowMessages(res.data).map(x => ({ ...x, id: r.id + '_' + x.id, msg: true }));
    if (!msgs.length) { toast(r.name + ' sent no messages in the last 90 days.'); paint(); return; }
    loaded.set(r.id, msgs); open.add(r.id); paint();
  }
  paint();
}
