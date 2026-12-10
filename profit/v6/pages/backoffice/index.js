/* Agency > Back office (owner, the new look only). Cole, Dec 10 2026: "what's the back end supposed to look like ...
   where we see what's breaking". Step 1 of the back office plan: errors and uptime. Later steps (releases and undo,
   job alarms, usage and AI spend) add their own cards here.

   The page's question: is the app up, and is anything breaking for anyone?
   Top to bottom: the answer line, four tiles (up in the last 24 hours, last check, open errors, people hit today),
   the errors list (Open / Fixed / All; a row opens its sheet with the full message, where, who and the stack; Mark
   fixed), then uptime (the week, how fast it answers, every outage).
   Read: GET /api/backoffice (account-health backoffice.js), owner only. Write: backoffice.fixed (write.js). */

import { h } from '../../kit/v7-dom.js';
import { card, tile, btn, sheet7, stateBox, skeleton7, pageAsk, table7, relTime, toast7, stateParam } from '../../kit/v7.js';
import { addStyles } from '../../kit.js';
import { isSample } from '../../data.js';
import { load } from '../../reads.js';
import { write, setWriter } from '../../write.js';
import { APP_NAME } from '../../config.js';
import { sampleBackoffice, sampleWrite } from './sample.js';
import * as M from './model.js';

let TICKET = 0, FILTER = 'open';
const errText = e => (e && (e.message || e.error)) || 'That did not go through. Try again.';
const fmtWhen = iso => { try { return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch { return ''; } };

const CSS = `
.bo .bo-tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:0 0 16px}
.bo .bo-st.up .l7-num{color:var(--good)}.bo .bo-st.down .l7-num{color:var(--bad)}
.bo .bo-chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}
.bo .bo-msg{display:block;font-weight:600;overflow-wrap:anywhere}
.bo .bo-where{display:block;color:var(--muted);font-size:13px}
.bo .bo-out{list-style:none;margin:0;padding:0}
.bo .bo-out li{padding:10px 0;border-top:1px solid var(--line)}
.bo .bo-out li.now{color:var(--bad);font-weight:600}
.bo-sheet pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px;background:var(--well, rgba(127,127,127,.08));padding:12px;border-radius:8px;max-height:280px;overflow:auto}
.bo-sheet dl{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:6px 16px;margin:0 0 16px}
.bo-sheet dt{color:var(--muted)}.bo-sheet dd{margin:0;overflow-wrap:anywhere}
@media(max-width:720px){.bo .bo-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}}
`;

async function readAll() {
  if (isSample()) { await new Promise(r => setTimeout(r, 40)); return { data: sampleBackoffice(stateParam()), error: null }; }
  return load('/api/backoffice', 'ah', { maxAge: 0, fresh: true });
}

function errorSheet(e, onFixed) {
  const body = h('div', { class: 'bo-sheet' },
    h('p', { class: 'bo-msg' }, e.message),
    h('dl', null,
      h('dt', null, 'Where'), h('dd', null, M.placeWords(e.place)),
      h('dt', null, 'Raw place'), h('dd', null, e.place || ''),
      h('dt', null, 'From'), h('dd', null, M.SOURCE_WORDS[e.source] || e.source),
      e.status ? h('dt', null, 'Answer') : null, e.status ? h('dd', null, String(e.status)) : null,
      h('dt', null, 'Times'), h('dd', null, String(e.count)),
      h('dt', null, 'First'), h('dd', null, fmtWhen(e.first_at)),
      h('dt', null, 'Last'), h('dd', null, fmtWhen(e.last_at)),
      h('dt', null, 'Who'), h('dd', null, (e.people || []).length ? e.people.join(', ') : 'No one signed in'),
      e.build ? h('dt', null, 'Build') : null, e.build ? h('dd', null, e.build) : null,
      e.fixed_at ? h('dt', null, 'Marked fixed') : null, e.fixed_at ? h('dd', null, fmtWhen(e.fixed_at)) : null),
    e.stack ? h('pre', null, e.stack) : null,
    btn(e.open ? 'Mark fixed' : 'Open again', { kind: e.open ? 'yes' : '', icon: e.open ? 'check' : 'undo', onClick: () => {
      /* the kit keeps its close private: press the sheet's own close button */
      const x = document.querySelector('.l7-sheet .l7-x'); if (x) x.click();
      onFixed(e);
    } }));
  sheet7({ title: e.open ? 'Open error' : 'Fixed error', body, wide: true });
}

export default {
  title: 'Back office',
  controls: [],
  render(el, ctx) {
    const my = ++TICKET;
    const alive = () => my === TICKET && el.isConnected;
    addStyles('backoffice', CSS);
    if (isSample()) setWriter(sampleWrite);
    ctx.setHead && ctx.setHead({ title: 'Back office', sub: 'Errors and uptime' });
    const root = h('div', { class: 'l7 bo' }, pageAsk({ q: `Is ${APP_NAME} up, and is anything breaking for anyone?` }), skeleton7('tiles'));
    el.replaceChildren(root);
    let DATA = null;

    const markFixed = async e => {
      const undo = !e.open;
      try {
        await write('backoffice.fixed', { fp: e.fp, undo });
        e.open = undo; e.fixed_at = undo ? null : new Date().toISOString();
        if (DATA) DATA.summary.open = DATA.errors.filter(x => x.open).length;
        draw();
        toast7({ text: undo ? 'Opened again.' : 'Marked fixed. It opens again if it happens again.' });
      } catch (err) { toast7({ text: errText(err) }); }
    };

    const draw = () => {
      if (!alive() || !DATA) return;
      const d = DATA, up = d.uptime || {}, st = M.nowState(up);
      const last = up.last_check;
      const tiles = h('div', { class: 'bo-tiles' },
        tile({ label: 'Up, last 24 hours', text: M.pct(up.up_24h), cls: 'bo-st ' + st, win: st === 'down' ? 'Down right now' : st === 'quiet' ? 'No recent check' : st === 'off' ? 'Not switched on' : 'Up now' }),
        tile({ label: 'Last check', text: last ? relTime(last.at) : 'None yet', win: last && last.site_ms != null ? `Site ${last.site_ms} ms, engine ${last.api_ms ?? '?'} ms` : 'Every 10 minutes' }),
        tile({ label: 'Open errors', text: String(d.summary.open || 0), win: (d.summary.kinds_24h || 0) + ' kinds seen today' }),
        tile({ label: 'People hit today', text: String(d.summary.people_24h || 0), win: 'Signed-in people who saw an error' }));

      const errCard = card({ title: 'Errors', win: 'Last 7 days', answer: d.summary.open ? `${d.summary.open} open. Each row is one kind of failure; tap it for who, where and the details.` : 'Nothing open. Every failure anyone hits shows up here within a minute.' });
      const chips = h('div', { class: 'bo-chips', role: 'group', 'aria-label': 'Which errors' }, M.FILTERS.map(f => {
        const b = h('button', { type: 'button', class: 'l7-chip', 'aria-pressed': String(FILTER === f.id) }, f.label);
        b.addEventListener('click', () => { FILTER = f.id; draw(); });
        return b;
      }));
      const rows = M.errorRows(d.errors, FILTER);
      errCard.append(chips, rows.length || FILTER !== 'open'
        ? table7({
          cols: [
            { key: 'message', label: 'Error', sort: false, fmt: (v, r) => h('span', null, h('span', { class: 'bo-msg' }, v), h('span', { class: 'bo-where' }, M.placeWords(r.place) + ' · ' + (M.SOURCE_WORDS[r.source] || r.source))) },
            { key: 'count', label: 'Times', num: true },
            { key: 'people', label: 'Who', sort: false, fmt: v => M.peopleWords(v) },
            { key: 'last_at', label: 'Last', fmt: v => relTime(v) },
            { key: 'fp', label: '', sort: false, keep: true, fmt: (v, r) => { const b = btn(r.open ? 'Mark fixed' : 'Open again', { kind: 'quiet', onClick: ev => { ev.stopPropagation(); markFixed(r); } }); return b; } },
          ],
          rows, empty: FILTER === 'fixed' ? 'Nothing marked fixed this week.' : 'No errors this week.',
          onRow: r => errorSheet(r, x => { markFixed(x); }),
        })
        : stateBox({ kind: 'empty', title: 'Nothing is breaking', text: 'No open errors from the app screens or the engine.' }));

      const upCard = card({ title: 'Uptime', win: 'Last 7 days' });
      if (!up.set_up) {
        upCard.append(stateBox({ kind: 'stale', title: 'The uptime check is not switched on yet', text: 'It needs one key added to GitHub and the engine. Once it is on, ' + APP_NAME + ' is checked every 10 minutes and you get a message the moment it goes down.' }));
      } else {
        const speed = up.site_ms_24h != null ? ` The site answers in about ${up.site_ms_24h} ms and the engine in about ${up.api_ms_24h ?? '?'} ms.` : '';
        upCard.append(h('p', { class: 'l7-ans' }, `Up ${M.pct(up.up_7d)} of the last 7 days, from ${up.checks_24h || 0} checks in the last day.${speed}`));
        const outs = up.outages || [];
        upCard.append(outs.length
          ? h('ul', { class: 'bo-out' }, outs.map(o => h('li', { class: o.to ? '' : 'now' }, M.outageWords(o, fmtWhen))))
          : h('p', { class: 'bo-where' }, 'No outages in the last 14 days.'));
      }

      root.replaceChildren(pageAsk({ q: `Is ${APP_NAME} up, and is anything breaking for anyone?` }), h('p', { class: 'l7-ans' }, M.answerLine(d)), tiles, errCard, upCard);
    };

    readAll().then(r => {
      if (!alive()) return;
      if (!r || !r.data) {
        root.replaceChildren(stateBox({ kind: 'error', title: 'The back office did not answer', text: errText(r && r.error), action: 'Try again', onAction: () => this.render(el, ctx) }));
        return;
      }
      DATA = r.data;
      draw();
    });
  },
};
