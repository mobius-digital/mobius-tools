/* Agency > Back office (owner, the new look only). Cole, Dec 10 2026: "what's the back end supposed to look like ...
   where we see what's breaking". Step 1 of the back office plan: errors and uptime. Later steps (releases and undo,
   job alarms, usage and AI spend) add their own cards here.

   The page's question: is the app up, and is anything breaking for anyone?
   Top to bottom: the answer line, four tiles (up in the last 24 hours, last check, open errors, people hit today),
   the errors list (Open / Fixed / All; a row opens its sheet with the full message, where, who and the stack; Mark
   fixed), then uptime (the week, how fast it answers, every outage), then releases (per part of the app: what shipped
   from main, what is live, Roll back on an earlier main release; a version deployed by hand is flagged), then the test
   copy (on production: when main last reached it and each PR's preview; on the test copy: every call it held back).
   Read: GET /api/backoffice (account-health backoffice.js), owner only. Writes: backoffice.fixed, backoffice.rollback. */

import { h } from '../../kit/v7-dom.js';
import { card, tile, btn, sheet7, stateBox, skeleton7, pageAsk, table7, relTime, toast7, stateParam } from '../../kit/v7.js';
import { addStyles } from '../../kit.js';
import { isSample } from '../../data.js';
import { load } from '../../reads.js';
import { write, setWriter } from '../../write.js';
import { APP_NAME } from '../../config.js';
import { sampleBackoffice, sampleWrite } from './sample.js';
import { labLines } from '../../menu.js';
import * as M from './model.js';

let TICKET = 0, FILTER = 'open', WHO = '';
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
.bo .bo-rel h3{font-size:14px;margin:16px 0 4px}
.bo .bo-rel ul{list-style:none;margin:0;padding:0}
.bo .bo-rel li{display:flex;gap:12px;align-items:center;padding:10px 0;border-top:1px solid var(--line)}
.bo .bo-rel li>div{flex:1;min-width:0}
.bo .bo-rel .bo-tag{font-size:12px;font-weight:600;padding:2px 8px;border-radius:999px;background:var(--well, rgba(127,127,127,.12));white-space:nowrap}
.bo .bo-rel .bo-tag.live{color:var(--good)}.bo .bo-rel .bo-tag.hand{color:var(--bad)}
.bo .bo-warn{color:var(--bad);font-weight:600}
.bo .bo-lab{padding:12px 0;border-top:1px solid var(--line)}
.bo .bo-lab .bo-ppl{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:8px 0 0}
.bo .bo-lab .bo-add{display:flex;gap:8px;margin:8px 0 0;max-width:460px}
.bo .bo-lab input{flex:1;min-width:0;font:inherit;padding:6px 10px;border:1px solid var(--line);border-radius:8px;background:transparent;color:inherit}
.bo .bo-aud td{vertical-align:top}
.bo-sheet dt{color:var(--muted)}.bo-sheet dd{margin:0;overflow-wrap:anywhere}
@media(max-width:720px){.bo .bo-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}}
`;

async function readAudit(who, before) {
  if (isSample()) {
    const a = sampleBackoffice(stateParam()).audit;
    return { data: { ...a, rows: a.rows.filter(r => !who || r.who === who) }, error: null };
  }
  const q = new URLSearchParams(); if (who) q.set('who', who); if (before) q.set('before', before);
  return load('/api/backoffice/audit?' + q, 'ah', { maxAge: 0, fresh: true });
}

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

function rollSheet(r, onGo) {
  const body = h('div', { class: 'bo-sheet' },
    h('p', null, `${M.targetWords(r.target)} goes back to this release:`),
    h('dl', null,
      h('dt', null, 'Change'), h('dd', null, r.message || 'No message'),
      h('dt', null, 'Shipped'), h('dd', null, fmtWhen(r.at)),
      r.commit_sha ? h('dt', null, 'Commit') : null, r.commit_sha ? h('dd', null, String(r.commit_sha).slice(0, 7)) : null,
      h('dt', null, 'Version'), h('dd', null, r.version_id)),
    h('p', { class: 'bo-where' }, 'It takes about a minute. Database changes made since then stay as they are, and the next merge to main ships over it. Main itself is not changed: revert the change there too, or it ships again.'),
    btn('Roll back', { kind: 'yes', icon: 'undo', onClick: () => {
      const x = document.querySelector('.l7-sheet .l7-x'); if (x) x.click();
      onGo(r);
    } }));
  sheet7({ title: 'Roll back ' + M.targetWords(r.target).toLowerCase() + '?', body });
}

export default {
  title: 'Back office',
  controls: [],
  render(el, ctx) {
    const my = ++TICKET;
    const alive = () => my === TICKET && el.isConnected;
    addStyles('backoffice', CSS);
    if (isSample()) setWriter(sampleWrite);
    ctx.setHead && ctx.setHead({ title: 'Back office', sub: 'Errors, uptime, releases, labs and the change log' });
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

    const rollBack = async r => {
      try {
        await write('backoffice.rollback', { id: r.id });
        toast7({ text: `Roll back started. ${M.targetWords(r.target)} is back on that release in about a minute.` });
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

      const upCard = card({ title: 'Uptime', win: 'Last 7 days', sub: 'How often the app answered when it was checked.' });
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

      const rel = d.releases || {};
      const relCard = card({ title: 'Releases', win: 'Only main ships', answer: M.releasesAnswer(rel) });
      if (!rel.set_up) {
        relCard.append(stateBox({ kind: 'stale', title: 'Releases are not recorded yet', text: 'They start the first time main ships after the GitHub key is added. Every release then shows here with a Roll back button.' }));
      } else {
        if (!rel.roll_back_ready) relCard.append(h('p', { class: 'bo-where' }, 'Roll back needs one more GitHub key before the button works.'));
        for (const g of M.releaseGroups(rel.list)) {
          relCard.append(h('div', { class: 'bo-rel' }, h('h3', null, g.name), h('ul', null, g.rows.map(r => h('li', null,
            h('div', null, h('span', { class: 'bo-msg' }, r.message || (r.commit_sha ? 'Commit ' + String(r.commit_sha).slice(0, 7) : 'Release')),
              h('span', { class: 'bo-where' }, fmtWhen(r.at) + ' · ' + M.kindWords(r))),
            r.kind === 'hand' ? h('span', { class: 'bo-tag hand' }, r.live ? 'Live, not from main' : 'Not from main') : r.live ? h('span', { class: 'bo-tag live' }, 'Live') : null,
            r.can_roll_back && rel.roll_back_ready ? btn('Roll back', { kind: 'quiet', onClick: () => rollSheet(r, rollBack) }) : null)))));
        }
      }

      const tc = d.test_copy;
      const tcCard = card({ title: 'Test copy', win: tc && tc.here ? 'This copy' : 'Main and pull requests', answer: M.testCopyAnswer(tc, fmtWhen) });
      if (tc && tc.here) {
        if ((tc.held || []).length) tcCard.append(h('ul', { class: 'bo-out' }, tc.held.slice(0, 20).map(c => h('li', null, fmtWhen(c.at) + ' · ' + M.heldWords(c)))));
      } else if (tc) {
        tcCard.append(h('p', { class: 'bo-where' }, 'Test database with one demo brand. Meta, Slack, email and payments are held there, never sent.'));
        tcCard.append(h('div', { class: 'bo-rel' }, h('ul', null, [
          h('li', null, h('div', null, h('span', { class: 'bo-msg' }, 'Main'), h('span', { class: 'bo-where' }, tc.last ? fmtWhen(tc.last.at) + ' · ' + (tc.last.message || '') : 'Not shipped yet')),
            btn('Open', { kind: 'quiet', onClick: () => window.open(tc.url, '_blank', 'noopener') })),
          ...(tc.previews || []).map(p => h('li', null, h('div', null, h('span', { class: 'bo-msg' }, `Pull request ${p.pr}: ${p.message}`), h('span', { class: 'bo-where' }, fmtWhen(p.at))),
            btn('Open', { kind: 'quiet', onClick: () => window.open(p.url, '_blank', 'noopener') }))),
        ])));
      }

      const jb = d.jobs;
      const jobCard = card({ title: 'Scheduled jobs', win: 'Timers and their jobs', answer: M.jobsAnswer(jb) });
      if (jb && jb.recorded) {
        jobCard.append(h('ul', { class: 'bo-out' }, jb.timers.map(t => h('li', { class: t.late || t.ok === false ? 'now' : '' }, M.timerWords(t, fmtWhen)))));
        const trouble = jb.jobs.filter(x => x.fail_streak > 0);
        jobCard.append(trouble.length
          ? h('ul', { class: 'bo-out' }, trouble.slice(0, 20).map(x => h('li', { class: x.failing ? 'now' : '' }, M.jobWords(x, fmtWhen))))
          : h('p', { class: 'bo-where' }, `All ${jb.jobs.length} jobs in the hourly run worked last time.`));
      }

      const u = d.usage;
      const useCard = card({ title: 'Who uses what', win: u && u.days ? `Last ${u.days} days` : 'Pages', answer: M.usageAnswer(u) });
      if (u && (u.pages || []).length) {
        useCard.append(table7({ density: 'compact', caption: 'Pages', sortKey: 'opens', rows: u.pages.map(p => ({ ...p, name: M.pageWords(p.page) })), cols: [
          { key: 'name', label: 'Page' }, { key: 'opens', label: 'Opens', num: true }, { key: 'opens7', label: 'This week', num: true },
          { key: 'people', label: 'People', num: true }, { key: 'client_opens', label: 'By clients', num: true, drop: true },
        ] }));
        useCard.append(h('ul', { class: 'bo-out' }, u.people.slice(0, 30).map(p => h('li', { class: p.role === 'client' && !p.opens7 ? 'now' : '' }, M.personWords(p, fmtWhen)))));
      }
      const sp = u && u.spend;
      const aiCard = card({ title: 'Claude bill', win: 'Per feature', answer: M.spendAnswer(sp) });
      if (sp && (sp.features || []).length) {
        aiCard.append(table7({ density: 'compact', caption: 'Claude cost per feature', sortKey: 'usd', rows: sp.features.map(f => ({ ...f, model: (f.models[0] || {}).model || '' })), cols: [
          { key: 'feature', label: 'Feature' }, { key: 'usd', label: `${u.days} days`, num: true, fmt: v => M.usd(v) },
          { key: 'usd7', label: 'This week', num: true, fmt: v => M.usd(v) }, { key: 'calls', label: 'Calls', num: true },
          { key: 'model', label: 'Main model', drop: true },
        ] }));
        aiCard.append(h('p', { class: 'bo-where' }, 'Counted where each call leaves the engine, at list price. Studio images (OpenAI) and video (Gemini) are not in this bill.'));
      }

      /* Labs: unfinished screens, seen by the owner and the people picked per lab */
      const labs = M.labRows(d.labs, labLines());
      const labCard = card({ title: 'Labs', win: 'Unfinished screens', answer: M.labsAnswer(labs) });
      const saveLab = async (id, people, remove = false) => {
        try {
          await write('backoffice.labs', { lab: id, emails: people, remove });
          if (remove) delete d.labs[id]; else d.labs = { ...(d.labs || {}), [id]: people };
          draw();
          toast7({ text: remove ? 'Lab forgotten.' : 'Saved. They see it the next time they open ' + APP_NAME + '.' });
        } catch (err) { toast7({ text: errText(err) }); }
      };
      for (const lab of labs) {
        const inp = h('input', { type: 'email', placeholder: 'name@example.com', 'aria-label': 'Add a person to ' + lab.id });
        const add = () => { const more = M.emailsFrom(inp.value); if (!more.length) { toast7({ text: 'Type an email address.' }); return; } saveLab(lab.id, [...new Set([...lab.people, ...more])]); };
        inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') add(); });
        labCard.append(h('div', { class: 'bo-lab' },
          h('span', { class: 'bo-msg' }, lab.lines.length ? lab.lines.join(', ') : lab.id),
          h('span', { class: 'bo-where' }, lab.lines.length ? 'Lab ' + lab.id : 'No menu line uses this lab'),
          h('div', { class: 'bo-ppl' }, lab.people.length ? lab.people.map(e => btn(e + ' ×', { kind: 'quiet', onClick: () => saveLab(lab.id, lab.people.filter(x => x !== e)) }))
            : h('span', { class: 'bo-where' }, 'Only you so far.'),
            !lab.lines.length ? btn('Forget this lab', { kind: 'quiet', onClick: () => saveLab(lab.id, [], true) }) : null),
          h('div', { class: 'bo-add' }, inp, btn('Add', { kind: 'quiet', onClick: add }))));
      }

      /* Who changed what: every change from any screen, newest first */
      const au = d.audit || { rows: [], people: [] };
      const audCard = card({ title: 'Who changed what', win: 'Every change, kept a year', answer: M.auditAnswer(au) });
      if ((au.people || []).length) {
        audCard.append(h('div', { class: 'bo-chips', role: 'group', 'aria-label': 'Whose changes' }, [{ who: '', label: 'Everyone' }, ...au.people.map(p => ({ who: p.who, label: `${p.who || 'unknown'} (${p.n})` }))].map(p => {
          const b = h('button', { type: 'button', class: 'l7-chip', 'aria-pressed': String(WHO === (p.who || '')) }, p.label);
          b.addEventListener('click', async () => {
            WHO = p.who || '';
            const r = await readAudit(WHO);
            if (r && r.data) d.audit = { ...r.data, people: au.people };
            draw();
          });
          return b;
        })));
      }
      if ((au.rows || []).length) {
        audCard.append(h('div', { class: 'bo-aud' }, table7({ density: 'compact', caption: 'Changes', rows: au.rows, cols: [
          { key: 'at', label: 'When', fmt: v => fmtWhen(v) },
          { key: 'who', label: 'Who', fmt: v => v || 'unknown' },
          { key: 'path', label: 'What', sort: false, fmt: (v, r) => h('span', null, h('span', { class: 'bo-msg' }, M.changePlace(v)), h('span', { class: 'bo-where' }, M.bodyWords(r.body) || r.method + ' ' + v)) },
          { key: 'act', label: 'Brand', drop: true, fmt: v => v || '' },
        ] })));
        if (au.more) audCard.append(btn('Show older', { kind: 'quiet', onClick: async () => {
          const r = await readAudit(WHO, au.more);
          if (r && r.data) { d.audit = { ...au, rows: [...au.rows, ...(r.data.rows || [])], more: r.data.more }; draw(); }
        } }));
        audCard.append(h('p', { class: 'bo-where' }, 'Keys and passwords are hidden. The row before a change on the same place shows what it was.'));
      }

      root.replaceChildren(pageAsk({ q: `Is ${APP_NAME} up, and is anything breaking for anyone?` }), h('p', { class: 'l7-ans' }, M.answerLine(d)), tiles, errCard, upCard, jobCard, relCard, tcCard, useCard, aiCard, labCard, audCard);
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
