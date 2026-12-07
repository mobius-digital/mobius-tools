/* Reports > Sale recaps (audit 12-06: the tab was an empty stub). One row per sale that RAN and has finished: the
   sales on Plan > Calendar marked confirmed (plan/model.js ranSales; a penciled "Plan B" never ran), each with the
   store's own numbers over its own dates (metrics.js eventResults: store sales, ad spend, Store MER, the same reads
   as every other page). Sales that share days say so, so a shared day is never read as two sales' money. A brand
   with no finished sale on the calendar gets one plain line and the way to add one, never a made up recap. */
import { h, addStyles } from '../../kit.js';
import { block, clientView } from '../../kit/blocks.js';
import { isSample } from '../../data.js';
import { hashQuery } from '../plan/style.js';
import { empty, errorState } from '../../kit/states.js';
import { dataTable } from '../../kit/table.js';
import { CSS } from './styles.js';
import { session } from '../../session.js';
import { localDate } from '../../window.js';
import { eventResults, merChannelsFor } from '../../metrics.js';
import { readCalendar } from '../plan/reads.js';
import { forViewer, ranSales, span, isClientView } from '../plan/model.js';
import { recapRows, merRuleText } from './model.js';

export default {
  title: 'Reports',
  controls: [],
  async load(ctx) {
    const b = ctx.brand;
    if (!b) return { none: true };
    const today = localDate(b.tz);
    const client = isClientView({ session: ctx.session, query: hashQuery(), sample: isSample() }) || clientView() || (session() || {}).role === 'client';
    const cal = await readCalendar(b, today, { full: false }).catch(e => ({ error: String((e && e.message) || e), items: [] }));
    if (cal.error && !(cal.items || []).length) return { error: cal.error };
    const ran = ranSales(forViewer(cal, { client }).items, today, 12);
    const results = await Promise.all(ran.map(e => eventResults(b, e).catch(e2 => ({ state: 'error', stateNote: String((e2 && e2.message) || e2) }))));
    /* the brand's MER channels (Brand settings), so the rule sentence says what the numbers counted */
    const inc = await merChannelsFor(b).catch(() => []);
    return { rows: recapRows(ran.map((e, i) => ({ event: e, result: results[i] }))), inc };
  },
  render(root, ctx, d) {
    addStyles('rp-css', CSS);
    ctx.setHead({ title: 'Reports', ownPeriod: { label: 'By sale', reason: 'Recaps go by sale' } });
    const slug = ctx.brand ? encodeURIComponent(ctx.brand.slug) : 'all';
    const toCal = h('a', { class: 'btn secondary', href: `#/brand/${slug}/plan/calendar` }, 'Open Plan > Calendar');
    if (!ctx.brand || (d && d.none)) { root.append(h('div', { class: 'rp' }, empty({ title: 'Pick a brand', text: 'Sale recaps go one brand at a time.' }))); return; }
    if (d && d.error) { root.append(h('div', { class: 'rp' }, errorState({ title: 'The calendar did not answer', text: d.error }))); return; }
    const rows = (d && d.rows) || [];
    if (!rows.length) {
      root.append(h('div', { class: 'rp' }, block({ title: 'Sale recaps', source: 'Sales that ran, from Plan > Calendar', share: false },
        empty({ title: 'No finished sale on the calendar yet', text: 'A sale shows here once it is on Plan > Calendar as confirmed and its last day has passed: its store sales, ad spend and Store MER over its own dates.', icon: 'flame', action: toCal }))));
      return;
    }
    const cols = [{ id: 'name', label: 'Sale', format: 'text' }, { id: 'dates', label: 'Dates', format: 'text' }, { id: 'sales', label: 'Store sales', format: 'money' },
      { id: 'spend', label: 'Ad spend', format: 'money' }, { id: 'mer', label: 'Store MER', format: 'ratio' }, { id: 'note', label: 'Note', format: 'text' }];
    const t = dataTable({ id: 'reports.recaps', label: 'Sale recaps', columns: cols, rows: rows.map(r => ({ ...r, dates: span(r.from, r.to) })), views: false, chooser: false });
    root.append(h('div', { class: 'rp' }, block({ title: 'Sale recaps', source: 'Sales that ran, from Plan > Calendar · Store numbers over each sale\'s own dates', share: false },
      t.el, h('p', { class: 'rp-note muted' }, merRuleText((d && d.inc) || []) + ' The same rule as every report. Sales that share days each count those days.'))));
  },
};
