/* Agency > Money: what the agency takes in and keeps, per client. The owner only, read only.
   Address: #/agency/all/money/index?tab=billing|margin&month=YYYY-MM&client=<brand id> (client opens that row's sheet).
     Head      the month (from the answer's months, the current one "<Month> so far"), Billing | Margin, the read stamp
               and Refresh
     Strip     Money in, Team cost (Estimate), AI cost, Margin $ and %. No team cost set: Team cost "Not set" and Margin
               "Needs team cost"; the Ledger down: "Could not read the Ledger". Never $0 for a number not read.
     Trust     a chip only where there is a gap (payers not matched, Asana not read, people with no cost), then the
               model line. The worker's sentence shows only with Suggestions on.
     Margin    a row per client, "AI not tied to a client", the totals row checked with addsUp; a row opens a sheet with
               the AI split and the hours
     Billing   a row per brand (retainer, status, collection, card, billing day, next invoice; not linked = a dash),
               then Upcoming money (next invoices in 30 days, MRR)
   Setting costs and moving a billing day stay in the current app (links). A teammate, a client and See as client get
   the "Owner's page" state and nothing is read. Reads: reads.js. Sample world: sample.js. No load(): it reads inside
   render with a ticket, so a newer saved read never redraws under an open sheet. */

import { h, put, swap, ic, addStyles, tabs, pill, statusDot } from '../../kit.js';
import { empty, skeleton, errorState, staleStamp } from '../../kit/states.js';
import { isV7 } from '../../look.js';
import { headSource, headAsOf, SHELF } from '../../heads.js';
import { sheet, select } from '../../kit/overlay.js';
import { money, relativeTime } from '../../fmt.js';
import { APP_NAME } from '../../config.js';
import { localDate } from '../../window.js';
import { style as abStyle } from '../all-brands/style.js';
import { TABS, tabOf, MONTH_RE, canSeeMoney, monthOptions, monthName, strip, trust, marginTable, billingRows, upcoming, statusOf } from './model.js';
import { moneyRead, billingBrands, thisMonth, oldestAsOf } from './reads.js';
import { CSS } from './styles.js';

const query = () => new URLSearchParams(String(location.hash).split('?')[1] || '');
function setParam(k, v) {
  const [path, q] = String(location.hash || '#/').split('?');
  const p = new URLSearchParams(q || '');
  if (v == null || v === '') p.delete(k); else p.set(k, v);
  const s = p.toString();
  try { history.replaceState(history.state, '', location.pathname + location.search + path + (s ? '?' + s : '')); } catch {}
}
const OLD_HREF = '../?open=economics&act=all';
const oldLink = text => h('a', { class: 'btn secondary sm', href: OLD_HREF, target: '_blank', rel: 'noopener' }, h('span', { class: 'btn-l' }, text), ic('external'));
const usd = v => (v == null ? '' : money(v));
const pctText = v => (v == null ? '' : (Math.round(v * 10) / 10).toLocaleString('en-US') + '%');
const day = d => { try { return new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }); } catch { return d; } };
const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
/* a cell: the value, or a quiet dash with a label for screen readers */
const cell = (v, text, { neg = false, label = 'Not available' } = {}) => (v == null
  ? h('td', { class: 'nil', 'aria-label': label }, '-')
  : h('td', { class: neg && v < 0 ? 'neg' : null }, text));

let TICKET = 0, ALIVE = false, SHEET = null, UNLISTEN = null, V7MOD = null;

export default {
  title: 'Money',
  controls: ['mode'],
  render(el, ctx) {
    /* the new look has its own page (money7.js, which keeps the owner guard before any read); the old look below is unchanged */
    if (isV7()) { ++TICKET; ALIVE = false; import('./money7.js').then(M => { V7MOD = M; M.renderMoney7(el, ctx); }); return; }
    addStyles('mn-css', CSS); abStyle();
    const my = ++TICKET;
    ALIVE = true;
    ctx.setHead({ title: 'Money' });
    /* the guard comes before any read: only the real owner, never See as client */
    if (!canSeeMoney(ctx.session)) { swap(el, empty({ title: 'Owner\'s page', text: 'Money is for the owner only.', icon: 'lock' })); return; }
    const q = query();
    const st = {
      tab: tabOf(q.get('tab')), month: MONTH_RE.test(q.get('month') || '') ? q.get('month') : thisMonth(),
      econ: null, asOf: null, econErr: null, answers: {}, busy: false, run: 0,
      suggestions: ctx.mode && ctx.mode !== 'data',
    };
    const root = h('div', { class: 'mn' });
    const topEl = h('div', { class: 'mn-top' }), stripEl = h('div', { class: 'ab-strip mn-strip' }), trustEl = h('div', { class: 'mn-tr', style: { display: 'grid', gap: '6px' } }), sayEl = h('div'), panel = h('div', { id: 'mn-panel', role: 'tabpanel' });
    swap(root, topEl, stripEl, trustEl, sayEl, panel);
    swap(el, root);
    const live = () => my === TICKET && ALIVE;

    function run({ fresh = false } = {}) {
      const r = ++st.run;
      st.busy = true; st.econErr = null;
      if (fresh || !st.econ || st.econ.month !== st.month) { st.econ = null; drawStrip(); drawPanel(); }
      drawTop();
      const asked = st.month;
      moneyRead(ctx.session, {
        month: asked, tab: st.tab, fresh,
        onEcon: e => {
          if (!live() || r !== st.run) return;
          st.econ = e.data; st.asOf = e.asOf;
          /* the worker answers the last full month for a month it will not give (a future one): show the month it sent */
          const got = e.data && e.data.month;
          if (MONTH_RE.test(String(got || '')) && got !== st.month) { st.month = got; setParam('month', got === thisMonth() ? null : got); }
          drawAll();
        },
        onBilling: (id, a) => { if (!live() || r !== st.run) return; st.answers[id] = a; if (st.tab === 'billing') drawPanel(); },
      }).then(() => { if (!live() || r !== st.run) return; st.busy = false; drawTop(); },
        e => { if (!live() || r !== st.run) return; st.busy = false; st.econErr = (e && e.message) || 'Check the connection and try again.'; drawAll(); });
    }
    function drawAll() { drawTop(); drawStrip(); drawTrust(); drawPanel(); }

    function drawTop() {
      const opts = monthOptions(st.econ, st.month);
      const pick = select({ value: st.month, options: opts.length ? opts : [{ value: st.month, label: monthName(st.month) }], label: 'Month', onChange: v => { st.month = v; setParam('month', v === thisMonth() ? null : v); run(); } });
      const bar = tabs(TABS, st.tab, id => { st.tab = id; setParam('tab', id === TABS[0].id ? null : id); drawPanel(); if (id === 'billing' && !Object.keys(st.answers).length) run(); }, { label: 'Money sections', controls: 'mn-panel' });
      /* the new look: no stamp (staleStamp draws nothing); the oldest read goes to the top bar's one Refresh */
      if (isV7()) { const failed = Object.values(st.answers || {}).some(a => a && a.state === 'error'); const src = [headSource({ id: 'money', name: 'Stripe, Ledger and costs', asOf: oldestAsOf(st.answers) || st.asOf, error: failed ? 'failed' : null, shelf: SHELF.hourly })]; ctx.setHead({ title: 'Money', asOf: headAsOf(src), sources: src }); }
      swap(topEl, pick, bar, h('span', { class: 'sp' }), staleStamp({ asOf: st.asOf, busy: st.busy, onRefresh: () => { st.answers = {}; run({ fresh: true }); } }));
    }

    function fig(label, value, sub, { state, extra } = {}) {
      return h('div', { class: 'ab-fig mn-fig' }, h('span', { class: 'l' }, label),
        state ? h('span', { class: 'v state' }, state) : h('span', { class: 'v' }, value, extra ? h('small', null, extra) : null),
        sub ? h('span', { class: 's' }, sub) : null);
    }
    function drawStrip() {
      if (st.econErr) { swap(stripEl, errorState({ title: 'Could not read agency money', text: st.econErr, onRetry: () => run({ fresh: true }) })); return; }
      if (!st.econ) { swap(stripEl, skeleton('tile', 4)); return; }
      const s = strip(st.econ);
      const which = (st.econ.current ? 'so far in ' : 'in ') + monthName(st.econ.month || st.month).split(' ')[0];
      swap(stripEl,
        fig('Money in', usd(s.money_in), 'Paid ' + which + ', from the Ledger', { state: s.moneyInText }),
        fig('Team cost', usd(s.team), 'Estimate, from Asana time', { state: s.teamText }),
        fig('AI cost', usd(s.ai), 'Every AI run ' + which),
        fig('Margin', usd(s.margin), s.margin != null ? 'Money in less team and AI' : null, { state: s.marginText, extra: s.margin_pct != null ? pctText(s.margin_pct) : null }));
    }
    function drawTrust() {
      if (!st.econ) { swap(trustEl); swap(sayEl); return; }
      const chips = trust(st.econ);
      const led = strip(st.econ).ledger;
      swap(trustEl,
        led ? h('p', { class: 'mn-trust mn-err', role: 'alert' }, ic('alert'), ' Could not read the Ledger: ' + led) : null,
        chips.length ? h('div', { class: 'mn-trust' }, chips.map(c => {
          const p = pill(c.tone, c.text);
          if (c.names) p.setAttribute('title', c.names.join(', '));
          return p;
        })) : null,
        st.econ.model ? h('p', { class: 'mn-model' }, st.econ.model) : null);
      swap(sayEl, st.suggestions && st.econ.sentence ? h('p', { class: 'mn-say' }, h('b', null, 'Suggestions'), st.econ.sentence) : null);
    }

    function drawPanel() {
      if (st.tab === 'margin') return swap(panel, marginPanel());
      swap(panel, billingPanel());
    }

    function marginPanel() {
      if (st.econErr) return null;
      if (!st.econ) return skeleton('row', 5);
      const m = marginTable(st.econ);
      const card = h('section', { class: 'ab-card' }, h('header', null, h('h3', null, 'Margin by client'), h('p', null, 'Money in, less the team time and AI each client took. Team cost is an estimate.')));
      if (!m.rows.length) {
        card.append(h('div', { style: { padding: '0 20px 16px' } }, empty({ title: 'Nothing this month', text: 'No client paid, had work done or used AI in ' + monthName(st.econ.month || st.month) + '.', icon: 'wallet' })));
        return card;
      }
      const head = h('tr', null, ['Client', 'Money in', 'Team cost', 'AI cost', 'Margin', 'Margin %', 'Per hour'].map((t, i) => h('th', { scope: 'col', style: i ? null : { textAlign: 'left' } }, t)));
      const row = r => {
        const tr = h('tr', { class: r.unassigned ? 'un static' : null, tabindex: r.unassigned ? null : '0', dataset: { id: r.id } },
          h('th', { scope: 'row' }, r.name, r.asana === false ? h('div', { class: 'ab-st' }, 'No Asana project') : r.noRevenue ? h('div', { class: 'ab-st' }, 'Nothing paid') : null),
          cell(r.revenue, usd(r.revenue)), cell(r.team_cost, usd(r.team_cost), { label: 'Not set' }), cell(r.ai_cost, usd(r.ai_cost)),
          cell(r.margin, usd(r.margin), { neg: true }), cell(r.margin_pct, pctText(r.margin_pct), { neg: true }), cell(r.per_hour, usd(r.per_hour)));
        if (!r.unassigned) {
          tr.addEventListener('click', () => openRow(r));
          tr.addEventListener('keydown', e => { if (e.key === 'Enter') openRow(r); });
        }
        return tr;
      };
      const t = m.total;
      const foot = h('tr', null, h('th', { scope: 'row' }, 'Total'), cell(t.revenue, usd(t.revenue)), cell(t.team_cost, usd(t.team_cost), { label: 'Not set' }), cell(t.ai_cost, usd(t.ai_cost)),
        cell(t.margin, usd(t.margin), { neg: true }), cell(t.margin_pct, pctText(t.margin_pct), { neg: true }), h('td', null, ''));
      put(card,
        m.check.ok ? null : h('p', { class: 'mn-warn', role: 'alert' }, 'The total does not match its rows: ' + m.check.off.map(o => o.key.replace(/_/g, ' ') + ' rows ' + usd(o.sum) + ', total ' + usd(o.total)).join('; ') + '.'),
        h('div', { class: 'ab-scroll' }, h('table', { class: 'ab-t mn-t', 'aria-label': 'Margin by client' }, h('thead', null, head), h('tbody', null, m.rows.map(row)), h('tfoot', null, foot))),
        h('div', { class: 'mn-foot' }, h('span', null, 'Tap a client for its AI split and hours.'), h('span', { class: 'sp' }), oldLink('Set costs in the current ' + APP_NAME)));
      /* a link with ?client= opens that row */
      const want = query().get('client');
      const hit = want && m.rows.find(r => r.id === want && !r.unassigned);
      if (hit && !SHEET && !st.opened) {
        st.opened = true;
        setTimeout(() => { if (live() && st.tab === 'margin') openRow(hit); }, 0);
      }
      return card;
    }

    function openRow(r) {
      if (SHEET) { try { SHEET.close(true); } catch {} SHEET = null; }
      setParam('client', r.id);
      const kv = pairs => h('dl', { class: 'mn-kv' }, pairs.flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)]));
      const a = r.ai || {};
      const AI = [['Strategist', a.strategist], ['Ideas', a.ideas], ['Studio', a.studio], ['Tagging', a.tagging], ['Client questions', a.client_ask]];
      SHEET = sheet({ title: r.name, sub: monthName(st.econ.month || st.month), onClose: () => { SHEET = null; setParam('client', null); },
        body: h('div', { class: 'mn-sheet' },
          kv([['Money in', r.revenue == null ? 'Could not read the Ledger' : usd(r.revenue)], ['Team cost (estimate)', r.team_cost == null ? 'Not set' : usd(r.team_cost)], ['AI cost', usd(r.ai_cost)],
            ['Margin', r.margin == null ? '-' : usd(r.margin) + (r.margin_pct != null ? ', ' + pctText(r.margin_pct) : '')]]),
          h('p', { class: 'mn-sub' }, 'AI cost by kind'),
          kv(AI.map(([k, v]) => [k, money(v || 0, { cents: true })])),
          h('p', { class: 'mn-sub' }, 'Team time'),
          kv([['Asana tasks done or moved', r.tasks == null ? '-' : String(r.tasks)], ['Hours (estimate)', r.hours == null ? '-' : String(r.hours)], ['Money in per hour', r.per_hour == null ? '-' : usd(r.per_hour)]]),
          r.asana === false ? h('p', { class: 'mn-model' }, 'This client has no Asana project, so no team time is counted for it.') : null) });
    }

    function billingPanel() {
      const brands = billingBrands(ctx.session);
      const rows = billingRows(brands, st.answers);
      const today = localDate('America/Chicago');
      const up = upcoming(rows, today, 30);
      const head = h('tr', null, ['Client', 'Retainer', 'Status', 'Collection', 'Card', 'Billing day', 'Next invoice'].map((t, i) => h('th', { scope: 'col', style: i ? null : { textAlign: 'left' } }, t)));
      const dash = n => Array.from({ length: n }, () => h('td', { class: 'nil', 'aria-label': 'Not linked' }, '-'));
      const row = r => h('tr', { class: 'static' }, h('th', { scope: 'row' }, r.name, r.state === 'ok' && r.customer && r.customer !== r.name ? h('div', { class: 'ab-st' }, r.customer) : null),
        r.state === 'loading' ? h('td', { colspan: '6', class: 'nil' }, 'Reading') :
        r.state === 'error' ? h('td', { colspan: '6', class: 'mn-err', style: { textAlign: 'left', whiteSpace: 'normal' } }, 'Could not read billing: ' + r.error) :
        r.state === 'none' ? dash(6) : [
          cell(r.retainer, usd(r.retainer) + (r.interval && r.interval !== 'month' ? ' a ' + r.interval : '')),
          h('td', null, (s => statusDot(s.tone, s.text))(statusOf(r.status))),
          cell(r.collection, r.collection),
          h('td', null, r.card ? statusDot('good', 'Card on file') : statusDot(r.collection === 'Auto charge' ? 'bad' : 'quiet', 'No card')),
          cell(r.billing_day, r.billing_day ? ord(r.billing_day) : ''),
          cell(r.next, r.next ? day(r.next.date) + ', ' + usd(r.next.amount) : ''),
        ]);
      const reading = rows.some(r => r.state === 'loading');
      const table = h('section', { class: 'ab-card' }, h('header', null, h('h3', null, 'Retainers'), h('p', null, 'From Stripe. A dash means no subscription is linked to the brand.'),
        (t => (t && !isV7() ? h('p', { class: 'mn-stamp' }, 'Oldest read ' + relativeTime(t)) : null))(oldestAsOf(st.answers))),
        brands.length ? h('div', { class: 'ab-scroll' }, h('table', { class: 'ab-t mn-t', 'aria-label': 'Retainers' }, h('thead', null, head), h('tbody', null, rows.map(row))))
          : h('div', { style: { padding: '0 20px 16px' } }, empty({ title: 'No brands', text: 'There are no brands on this account yet.', icon: 'wallet' })),
        h('div', { class: 'mn-foot' }, h('span', null, rows.filter(r => r.state === 'ok').length + ' of ' + rows.length + ' linked'), h('span', { class: 'sp' }), oldLink('Move a billing day in the current ' + APP_NAME)));
      const money30 = h('section', { class: 'ab-card' }, h('header', null, h('h3', null, 'Upcoming money'), h('p', null, 'Next invoices in the next ' + up.days + ' days')),
        reading ? h('div', { style: { padding: '0 20px 16px' } }, skeleton('row', 2)) : h('div', { class: 'mn-up' },
          up.list.length ? up.list.flatMap(x => [h('span', null, day(x.date) + ', ' + x.name), h('span', null, usd(x.amount))]) : [h('span', { class: 'ab-st' }, 'No invoice in the next ' + up.days + ' days'), h('span')],
          h('span', { class: 'tot' }, 'Next ' + up.days + ' days'), h('span', { class: 'tot' }, usd(up.total)),
          h('span', null, 'Monthly retainers (MRR)'), h('span', null, usd(up.mrr))),
        h('div', { class: 'mn-foot' }, h('span', null, 'MRR counts active, trial and past due retainers.')));
      return h('div', { class: 'ab', style: { gap: 'var(--sp-5)' } }, table, money30);
    }

    /* a typed link that changes only what is after '?' (the router does not draw again): follow tab and month */
    const onQuery = () => {
      if (!live()) return;
      const q2 = query(), tab = tabOf(q2.get('tab')), month = MONTH_RE.test(q2.get('month') || '') ? q2.get('month') : thisMonth();
      if (tab === st.tab && month === st.month) return;
      const reread = month !== st.month || (tab === 'billing' && !Object.keys(st.answers).length);
      st.tab = tab; st.month = month;
      if (reread) run(); else drawAll();
    };
    window.addEventListener('lx:query', onQuery);
    UNLISTEN = () => window.removeEventListener('lx:query', onQuery);
    drawAll();
    run();
  },
  cleanup() {
    ALIVE = false;
    TICKET++;
    if (V7MOD) V7MOD.cleanupMoney7();
    if (UNLISTEN) { UNLISTEN(); UNLISTEN = null; }
    if (SHEET) { try { SHEET.close(true); } catch {} SHEET = null; }
  },
};
