/* Agency settings in v6 (audit 12-06: #/agency/all/settings said "Pick a brand" and the bell's Open Integrations
   dropped the team into the old app, which froze the tab). Drawn by index.js when the settings page opens with no
   brand in the agency view. Same v7 look as Brand settings (tabs, cards, the st7 switch); the pure parts are
   agency-model.js. One question: is the agency plugged in, and who can get in?

   Tabs (?s=):
     connections   agency connections worst first, then every per-brand tool counted across brands (read only)
     team          who can sign in; the owner invites, changes access or brands, removes (team.save)
     clients       client logins per brand; the owner adds one (a link to copy), removes one, turns look and approve
                   only on or off per login, and pauses or runs a brand
     ai            the AI: how it thinks, what it knows about the agency, its last 30 days (owner saves)
     sending       what the app posts on its own, who each message comes from, the quiet jobs, who may press Send,
                   the agency features (owner switches)
     messages      every message the app sends, read only (owner only, the worker checks)
     ads           How we run ads: the rules are kept per brand; each brand's Goals and ad rules is one tap away
   Nothing here links into the old app. Everyone on the team reads; only the owner changes (the worker checks too). */

import { h, ic } from '../../kit/v7-dom.js';
import { card, btn, field, seg, table7, sheet7, stateBox, skeleton7, toast7, tabs7, rise, select7 } from '../../kit/v7.js';
import { session } from '../../session.js';
import { isSample } from '../../data.js';
import { load } from '../../reads.js';
import { write } from '../../write.js';
import { addStyles } from '../../kit.js';
import { APP_NAME, AI_NAME, APP_SENDER_ID } from '../../config.js';
import { localDate } from '../../window.js';
import { numText } from '../../kit/number.js';
import { addSt7Css } from './v7-style.js';
import { switch7, ask7, RULE_STD } from './v7.js';
import { TABS, tabFor, connectionsModel, STATE_WORD, toolLine, teamModel, accessWord, brandsWord, teamBody, clientLoginsModel, inviteBody,
  MODELS, usageModel, SWITCHES, FEATURES, settingBody, hourWord, ruleLines, senderRows, senderBody, jobRows, pauseRows, catalogGroups, quietOff, fixFold } from './agency-model.js';
import { agencySample } from './agency-sample.js';

export const AGENCY_ASK = 'Is the agency plugged in, and who can get in?';
const SAMPLE_SAID = ' Sample world: nothing was sent.';
const said = (j, ok) => ok + (isSample() || (j && j.sample) ? SAMPLE_SAID : '');
const query = () => new URLSearchParams(String(location.hash).split('?')[1] || '');
function setParam(k, v) {
  const [path, q] = String(location.hash || '#/').split('?');
  const p = new URLSearchParams(q || '');
  if (v == null || v === '') p.delete(k); else p.set(k, v);
  const s = p.toString();
  try { history.replaceState(history.state, '', location.pathname + location.search + path + (s ? '?' + s : '')); } catch {}
}
async function get(path, { fresh = false } = {}) {
  if (isSample()) { const j = agencySample(path); return j ? { data: j, error: null } : { data: null, error: new Error('No sample answer') }; }
  const r = await load(path, 'ah', { maxAge: fresh ? 0 : 60e3, fresh });
  return { data: r.data, error: r.error };
}
const errText = e => String((e && e.message) || e || 'try again');
const note = text => h('p', { class: 'st7-note' }, text);
const lock = text => h('p', { class: 'st7-lock' }, ic('lock'), text);
const isOwner = () => { const s = session() || {}; return s.role === 'owner' && !s.asClient && !s.preview; };
const tone = st => (st === 'ok' ? 'good' : st === 'bad' ? 'bad' : st === 'warn' ? 'warn' : '');

const CSS = `
.ag8-rows { display: grid; gap: 0; }
.ag8-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px 16px; align-items: center; padding: 14px 12px; border-top: 1px solid var(--line); }
.ag8-row:first-child { border-top: 0; }
.ag8-row b { display: block; font-size: var(--t2); font-weight: 700; color: var(--ink); }
.ag8-row small { display: block; margin-top: 2px; font-size: var(--t1); line-height: 1.45; color: var(--muted); }
.ag8-row .ag8-fix { color: var(--ink-2); }
.ag8-how { margin-top: 4px; font-size: var(--t1); color: var(--ink-2); }
.ag8-how summary { cursor: pointer; width: fit-content; color: var(--muted); font-weight: 600; }
.ag8-how summary:hover { color: var(--ink); }
.ag8-how ol { margin: 6px 0 0; padding-left: 18px; line-height: 1.45; }
.ag8-how li { margin-top: 2px; overflow-wrap: anywhere; }
.ag8-acts { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; }
.ag8-pill { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: var(--pill); font-size: var(--t1); font-weight: 600; white-space: nowrap;
  background: color-mix(in oklab, var(--ink) 6%, transparent); color: var(--ink-2); }
.ag8-pill i { width: 8px; height: 8px; border-radius: 50%; background: var(--muted); }
.ag8-pill.good i { background: var(--good); } .ag8-pill.bad i { background: var(--bad); } .ag8-pill.warn i { background: var(--warn-dot, var(--warn)); }
.ag8-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: var(--gap); }
.ag8-grid > * { grid-column: span 12; min-width: 0; }
@media (min-width: 1100px) { .ag8-grid > .ag8-w6 { grid-column: span 6; } }
.ag8-form { display: grid; gap: 14px; }
.ag8-checks { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 6px 12px; }
.ag8-checks label { display: flex; align-items: center; gap: 8px; min-height: 36px; font-size: var(--t2); color: var(--ink); cursor: pointer; }
.ag8-link { display: flex; gap: 8px; align-items: center; padding: 10px 12px; border-radius: var(--r3); background: var(--sunk); font-size: var(--t1); word-break: break-all; }
.ag8-ta { width: 100%; min-height: 120px; padding: 10px 12px; font: inherit; font-size: var(--t2); line-height: 1.5; resize: vertical; }
.ag8-inline { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 0 12px 12px; }
.ag8-bars { display: flex; align-items: flex-end; gap: 3px; height: 96px; padding: 8px 12px 0; }
.ag8-bars i { flex: 1 1 0; min-width: 2px; min-height: 2px; border-radius: 3px 3px 0 0; background: var(--accent, var(--ink)); opacity: .75; }
.ag8-axis { display: flex; justify-content: space-between; padding: 4px 12px 12px; font-size: var(--t1); color: var(--muted); }
.ag8-grp { padding: 12px 12px 4px; font-size: var(--t1); font-weight: 700; text-transform: uppercase; letter-spacing: .04em; color: var(--muted); }
.ag8-rules { margin: 0; padding: 4px 12px 12px 32px; display: grid; gap: 6px; font-size: var(--t2); line-height: 1.5; color: var(--ink); }
@media (max-width: 767px) { .ag8-row { grid-template-columns: minmax(0, 1fr); } .ag8-acts { justify-content: flex-start; } }
`;

/** -> a stop function. */
export function renderAgencySettings(root, ctx) {
  addSt7Css(); addStyles('ag8-css', CSS);
  let stopped = false, ticket = 0;
  try { ctx.setHead && ctx.setHead({ title: 'Agency settings' }); } catch {}
  try { document.title = 'Agency settings · ' + APP_NAME; } catch {}
  let cur = tabFor(query().get('s'));
  const body = h('div', { class: 'st7-body', role: 'tabpanel' });
  const bar = tabs7({ items: TABS, value: cur, label: 'Agency settings sections', onChange: id => { cur = id; setParam('s', id); draw(); } });
  root.append(h('div', { class: 'l7 st7' }, h('div', { class: 'st7-ask' }, h('h2', { class: 'st7-q' }, AGENCY_ASK)), h('nav', { class: 'st7-tabs' }, bar), body));
  const brands = () => ((session() || {}).brands || []);
  const redraw = () => { if (!stopped) draw(true); };

  async function draw(fresh = false) {
    const my = ++ticket;
    const t = setTimeout(() => { if (my === ticket) body.replaceChildren(skeleton7('rows')); }, 300);
    let node;
    try { node = await SECTIONS[cur]({ fresh, brands: brands(), redraw }); }
    catch (e) { node = stateBox({ kind: 'error', title: 'This did not load', text: errText(e), action: 'Try again', onAction: () => draw(true) }); }
    clearTimeout(t);
    if (stopped || my !== ticket) return;
    body.replaceChildren(rise(node, 0));
  }
  draw();
  return () => { stopped = true; };
}

/* ---------- Connections ---------- */
/* the fix: a short line inline, long steps folded behind a closed "How to set it up" (no how-to paragraphs, walk Dec 6) */
function fixNode(x) {
  const f = fixFold(x);
  if (!f) return null;
  if (f.inline) return h('small', { class: 'ag8-fix' }, 'To fix: ' + f.inline);
  return h('details', { class: 'ag8-how' }, h('summary', null, f.label), h('ol', null, f.steps.map(s => h('li', null, s))));
}
async function connections({ fresh }) {
  const r = await get('/api/integrations', { fresh });
  if (!r.data) throw r.error || new Error('The connections list did not answer.');
  const m = connectionsModel(r.data);
  const wrap = h('div', { class: 'ag8-grid' });
  const a = card({ title: 'Made once for the agency', answer: m.broken ? m.broken + (m.broken === 1 ? ' connection needs' : ' connections need') + ' a look. Every brand rides on these.' : 'All working. Every brand rides on these.' });
  a.append(m.agency.length ? h('div', { class: 'ag8-rows' }, m.agency.map(x => h('div', { class: 'ag8-row' },
    h('div', null, h('b', null, x.name), x.note ? h('small', null, x.note) : null, fixNode(x), x.usedBy ? h('small', null, 'Used by ' + x.usedBy) : null),
    h('span', { class: 'ag8-pill ' + tone(x.state) }, h('i', { 'aria-hidden': 'true' }), STATE_WORD[x.state] || 'Not connected'))))
    : stateBox({ kind: 'empty', title: 'Nothing read yet', text: 'The agency connections did not answer. Try again in a minute.' }));
  const b = card({ title: 'Made per brand', answer: m.brands ? 'Each client gives access to their own. Counted across ' + m.brands + ' brands; open a brand\'s settings for its own list.' : null });
  b.append(m.tools.length ? h('div', { class: 'ag8-rows' }, m.tools.map(t => h('div', { class: 'ag8-row' },
    h('div', null, h('b', null, t.name), h('small', null, toolLine(t))),
    h('span', { class: 'ag8-pill ' + (t.ok === t.of ? 'good' : t.ok ? 'warn' : '') }, h('i', { 'aria-hidden': 'true' }), t.ok + ' of ' + t.of))))
    : stateBox({ kind: 'empty', title: 'No brand connections read', text: 'Nothing came back per brand.' }));
  a.classList.add('ag8-w6'); b.classList.add('ag8-w6');
  wrap.append(a, b);
  return wrap;
}

/* ---------- Team ---------- */
async function team({ fresh, brands, redraw }) {
  const r = await get('/api/team', { fresh });
  if (!r.data) throw r.error || new Error('The team list did not answer.');
  const m = teamModel(r.data);
  const own = isOwner();
  const c = card({ title: 'Who can sign in', head: own ? btn('Invite someone', { kind: 'yes', icon: 'plus', onClick: () => personSheet(null, m, brands, redraw) }) : null,
    answer: m.live.length + (m.live.length === 1 ? ' person' : ' people') + ' on the list.' + (m.domain ? ' Anyone with an @' + m.domain + ' email can also sign in.' : '') });
  c.append(table7({
    cols: [
      { key: 'email', label: 'Person', fmt: (v, p) => h('span', null, v, p.guest ? h('small', { class: 'st7-tsub' }, ' Guest') : null) },
      { key: 'access', label: 'Access', fmt: (v, p) => accessWord(p) },
      { key: 'brandsW', label: 'Brands', drop: true },
    ],
    rows: m.live.map(p => ({ ...p, access: accessWord(p), brandsW: brandsWord(p, brands) })),
    onRow: own ? p => { if (!p.owner) personSheet(p, m, brands, redraw); } : null,
  }));
  if (!own) c.append(lock('Only the owner changes who can sign in.'));
  return c;
}
function brandChecks(list, picked) {
  const boxes = list.map(b => { const i = h('input', { type: 'checkbox', value: b.id }); i.checked = picked.includes(b.id); return { b, i }; });
  return { el: h('div', { class: 'ag8-checks' }, boxes.map(({ b, i }) => h('label', null, i, h('span', null, b.name)))), value: () => boxes.filter(x => x.i.checked).map(x => x.b.id) };
}
function personSheet(p, m, brands, redraw) {
  const email = field({ label: 'Email', value: p ? p.email : '', placeholder: 'name@example.com' });
  if (p) email.input.setAttribute('disabled', '');
  let viewer = p ? p.viewer : false, every = p ? !p.brands.length : true;
  const access = seg({ items: [{ id: 'admin', label: 'Can change things' }, { id: 'viewer', label: 'Can look only' }], value: viewer ? 'viewer' : 'admin', label: 'Access', onChange: v => { viewer = v === 'viewer'; } });
  const checks = brandChecks(brands, p ? p.brands : []);
  const scope = seg({ items: [{ id: 'all', label: 'Every brand' }, { id: 'some', label: 'Some brands' }], value: every ? 'all' : 'some', label: 'Brands', onChange: v => { every = v === 'all'; checks.el.hidden = every; } });
  checks.el.hidden = every;
  const err = h('p', { class: 'st7-err', role: 'alert', hidden: '' });
  const save = btn(p ? 'Save' : 'Invite', { kind: 'yes', onClick: async () => {
    const out = teamBody({ email: email.value(), viewer, brands: every ? [] : checks.value(), domain: m.domain });
    if (out.error) { err.textContent = out.error; err.hidden = false; return; }
    save.disabled = true;
    try { const j = await write('team.save', out.body); sh.close(); toast7({ text: said(j, p ? 'Saved.' : 'Invited. They sign in with Google at this address.') }); redraw(); }
    catch (e) { err.textContent = 'Not saved: ' + errText(e); err.hidden = false; save.disabled = false; }
  } });
  const remove = p ? btn('Remove access', { kind: 'no', onClick: async () => {
    sh.close();
    if (!(await ask7({ title: 'Remove ' + p.email + '?', body: h('p', null, 'They can no longer sign in. Their brand list is kept in case they come back.'), yes: 'Remove', tone: 'bad' }))) return;
    try { const j = await write('team.save', { email: p.email, remove: true }); toast7({ text: said(j, 'Removed.') }); redraw(); }
    catch (e) { toast7({ text: 'Not removed: ' + errText(e) }); }
  } }) : null;
  const sh = sheet7({ title: p ? p.email : 'Invite someone', body: h('div', { class: 'ag8-form' }, email.el, h('div', null, h('p', { class: 'st7-pl' }, 'Access'), access), h('div', null, h('p', { class: 'st7-pl' }, 'Brands'), scope), checks.el, err,
    h('div', { class: 'l7-sh-acts' }, remove, save)) });
}

/* ---------- Client logins ---------- */
async function clients({ fresh, brands, redraw }) {
  const r = await get('/api/clients?act=all', { fresh });
  if (!r.data) throw r.error || new Error('The client logins did not answer.');
  const rows = clientLoginsModel(r.data, brands, localDate('America/Chicago'));
  const own = isOwner();
  const none = rows.filter(x => !x.people.length).length;
  const c = card({ title: 'Client logins', head: own ? btn('Add a client login', { kind: 'yes', icon: 'plus', onClick: () => inviteSheet(null, brands, redraw) }) : null,
    answer: none ? none + (none === 1 ? ' client has' : ' clients have') + ' no login yet.' : 'Every client has a login.' });
  c.append(h('div', { class: 'ag8-rows' }, rows.map(b => h('div', { class: 'ag8-row' },
    h('div', null, h('b', null, b.name), b.people.length ? b.people.map(p => h('small', null, (p.name ? p.name + ', ' : '') + p.email + '. ' + p.seen + (p.readOnly ? '. Looks and approves only' : '')))
      : h('small', null, 'No client login yet.')),
    own ? h('div', { class: 'ag8-acts' }, btn(b.people.length ? 'Add another' : 'Add a login', { onClick: () => inviteSheet(b, brands, redraw) }),
      b.people.length ? btn('Change one', { kind: 'quiet', onClick: () => removeSheet(b, redraw) }) : null) : null))));
  if (!own) c.append(lock('Only the owner adds, changes or removes client logins.'));
  return h('div', { class: 'ag8-grid' }, c, await pauseCard({ fresh, redraw, own }));
}
/* Pause or run a brand (PUT /api/accounts/<id> { active }, owner only; never a demo brand). A paused brand stops its
   briefs, calls and client posts; its history is kept. The status shown is read back from /api/brands, never assumed. */
async function pauseCard({ fresh, redraw, own }) {
  const r = await get('/api/brands', { fresh });
  const rows = pauseRows(r.data);
  const paused = rows.filter(x => x.paused).length;
  const c = card({ title: 'Running brands', answer: r.data ? (paused ? paused + (paused === 1 ? ' brand is' : ' brands are') + ' paused: no briefs, calls or client posts.' : 'Every brand is running.') : 'The brand list did not answer.' });
  if (!rows.length) return c;
  c.append(h('div', { class: 'ag8-rows' }, rows.map(b => h('div', { class: 'ag8-row' },
    h('div', null, h('b', null, b.name), h('small', null, b.paused ? 'Paused. Running it again restarts its briefs, calls and client posts.' : 'Running.')),
    own ? switch7({ on: !b.paused, label: 'Run ' + b.name, onChange: async on => {
      if (!(await ask7({ title: (on ? 'Run ' : 'Pause ') + b.name + '?', body: h('p', null, on ? 'Its briefs, calls and client posts start again.' : 'Its briefs, calls and client posts stop until it runs again. Its history is kept.'), yes: on ? 'Run it' : 'Pause it', tone: on ? '' : 'bad' }))) { redraw(); return; }
      try { const j = await write('brand.save', { id: b.id, active: !!on }); toast7({ text: said(j, on ? 'Running.' : 'Paused.') }); } catch (e) { toast7({ text: 'Not saved: ' + errText(e) }); }
      redraw();
    } }) : h('span', { class: 'ag8-pill ' + (b.paused ? '' : 'good') }, h('i', { 'aria-hidden': 'true' }), b.paused ? 'Paused' : 'Running')))));
  if (!own) c.append(lock('Only the owner pauses a brand.'));
  return c;
}
function inviteSheet(b, brands, redraw) {
  const email = field({ label: 'Email', placeholder: 'client@example.com' });
  const name = field({ label: 'Name (optional)' });
  const list = brands.filter(x => !/^demo_/.test(String(x.id)));
  const checks = brandChecks(list, b ? [b.id] : []);
  const err = h('p', { class: 'st7-err', role: 'alert', hidden: '' });
  const out = h('div');
  const add = btn('Add the login', { kind: 'yes', onClick: async () => {
    const o = inviteBody({ email: email.value(), name: name.value(), brands: checks.value() });
    if (o.error) { err.textContent = o.error; err.hidden = false; return; }
    add.disabled = true; err.hidden = true;
    try {
      const j = await write('clients.invite', o.body);
      if (j && j.failed && j.failed.length) throw new Error(j.failed.map(f => f.error).join(' '));
      const link = j && j.links ? j.links[o.body.emails[0]] : null;
      const copy = link ? btn('Copy the link', { icon: 'copy', onClick: () => { try { navigator.clipboard.writeText(link); toast7({ text: 'Copied.' }); } catch {} } }) : null;
      out.replaceChildren(...[note(link ? 'Added. Send them this sign-in link yourself (nothing was emailed):' : said(j, 'Added.')), link ? h('div', { class: 'ag8-link' }, h('span', null, link)) : null, copy].filter(Boolean));
      redraw();
    } catch (e) { err.textContent = 'Not added: ' + errText(e); err.hidden = false; add.disabled = false; }
  } });
  sheet7({ title: b ? 'Add a login for ' + b.name : 'Add a client login', body: h('div', { class: 'ag8-form' }, email.el, name.el, h('div', null, h('p', { class: 'st7-pl' }, 'Brands they can open'), checks.el), err, out,
    h('div', { class: 'l7-sh-acts' }, add)) });
}
function removeSheet(b, redraw) {
  let sh = null;
  const rows = b.people.map(p => h('div', { class: 'ag8-row' }, h('div', null, h('b', null, p.name || p.email), h('small', null, p.email),
      h('div', { class: 'ag8-inline', style: 'padding:8px 0 0' }, switch7({ on: !!p.readOnly, label: 'Look and approve only', onChange: async v => {
        try { const j = await write('clients.access', { email: p.email, read_only: !!v }); toast7({ text: said(j, v ? 'Now looks and approves only.' : 'Can change things again.') }); redraw(); }
        catch (e) { toast7({ text: 'Not saved: ' + errText(e) }); }
      } }), h('small', null, 'Look and approve only'))),
    btn('Remove from ' + b.name, { kind: 'no', onClick: async () => {
      sh.close();
      if (!(await ask7({ title: 'Remove ' + p.email + '?', body: h('p', null, 'They can no longer open ' + b.name + '.'), yes: 'Remove', tone: 'bad' }))) return;
      try { const j = await write('clients.remove', { email: p.email, brand: b.id }); toast7({ text: said(j, 'Removed.') }); redraw(); }
      catch (e) { toast7({ text: 'Not removed: ' + errText(e) }); }
    } })));
  sh = sheet7({ title: b.name + ': client logins', body: h('div', { class: 'ag8-rows' }, rows) });
}

/* ---------- the AI ---------- */
async function ai({ fresh, redraw }) {
  const [st, fd, us] = await Promise.all([get('/api/ask/settings', { fresh }), get('/api/ask/findings', { fresh }), get('/api/ask/usage?days=30', { fresh })]);
  if (!st.data) throw st.error || new Error(AI_NAME + ' did not answer.');
  const own = isOwner();
  const s = st.data, u = usageModel(us.data);
  const wrap = h('div', { class: 'ag8-grid' });
  const how = card({ title: 'How it thinks', answer: (MODELS.find(x => x.id === (s.model || 'smart')) || MODELS[1]).note });
  how.append(h('div', { class: 'ag8-inline' }, own ? seg({ items: MODELS, value: s.model || 'smart', label: 'How ' + AI_NAME + ' thinks', onChange: async v => {
    try { const j = await write('ai.settings', { model: v }); toast7({ text: said(j, 'Saved.') }); redraw(); } catch (e) { toast7({ text: 'Not saved: ' + errText(e) }); }
  } }) : h('span', { class: 'ag8-pill' }, (MODELS.find(x => x.id === s.model) || MODELS[1]).label)));
  const use = card({ title: 'Last 30 days', answer: u ? (u.answers != null ? numText(u.answers, 'count') + ' answers' : 'Answers not counted') + (u.cost != null ? ', ' + numText(u.cost, 'money') + ' in AI cost.' : '.') : 'The usage read did not answer.' });
  const text = (title, words, value, save, ph) => {
    const c = card({ title, answer: words });
    if (!own) { c.append(value ? h('p', { class: 'st7-note' }, value) : note('Nothing written yet.'), lock('Only the owner changes this.')); return c; }
    const ta = h('textarea', { class: 'ag8-ta', maxlength: '4000', placeholder: ph, 'aria-label': title }); ta.value = value || '';
    const b = btn('Save', { kind: 'yes', onClick: async () => { b.disabled = true; try { const j = await save(ta.value); toast7({ text: said(j, 'Saved.') }); } catch (e) { toast7({ text: 'Not saved: ' + errText(e) }); } b.disabled = false; } });
    c.append(h('div', { class: 'ag8-inline' }, ta, b));
    return c;
  };
  if (u && u.days.length) {
    const max = Math.max(1, ...u.days.map(d => d.answers));
    use.append(h('div', { class: 'ag8-bars', role: 'img', 'aria-label': 'Answers by day, last ' + u.days.length + ' days' },
      u.days.map(d => h('i', { style: 'height:' + Math.round(d.answers / max * 100) + '%', title: d.day + ': ' + numText(d.answers, 'count') + ' answers, ' + numText(d.cost, 'money') }))),
      h('div', { class: 'ag8-axis' }, h('span', null, u.days[0].day), h('span', null, u.days[u.days.length - 1].day)));
  }
  how.classList.add('ag8-w6'); use.classList.add('ag8-w6');
  wrap.append(how, use,
    text('About your agency', 'Every answer reads this first.', fd.data && typeof fd.data.brief === 'string' ? fd.data.brief : '', v => write('ai.brief', { text: v }), 'We run paid ads and creative for ecommerce brands. We judge every brand on MER first.'),
    text('Standing instructions', 'How every answer should be written.', s.instructions || '', v => write('ai.settings', { instructions: v }), 'Short answers. Say the number first.'));
  return wrap;
}

/* ---------- Sending ---------- */
async function sending({ fresh, redraw }) {
  const r = await get('/api/settings', { fresh });
  if (!r.data) throw r.error || new Error('The settings did not answer.');
  const s = r.data, own = isOwner();
  const set = async (key, v) => {
    const b = settingBody(key, v);
    if (!b) return false;
    try { const j = await write('agency.save', b); toast7({ text: said(j, 'Saved.') }); redraw(); return true; } catch (e) { toast7({ text: 'Not saved: ' + errText(e) }); return false; }
  };
  const swRow = (label, sub, on, key) => h('div', { class: 'ag8-row' }, h('div', null, h('b', null, label), h('small', null, sub)),
    own ? switch7({ on, label, onChange: v => set(key, v) }) : h('span', { class: 'ag8-pill ' + (on ? 'good' : '') }, h('i', { 'aria-hidden': 'true' }), on ? 'On' : 'Off'));
  const wrap = h('div', { class: 'ag8-grid' });
  const posts = card({ title: 'What ' + APP_NAME + ' posts on its own', answer: 'Each brand\'s team channel in Slack. Your own alerts are in Notifications, Settings.' });
  const hours = Array.from({ length: 8 }, (_, i) => i + 5);
  posts.append(h('div', { class: 'ag8-rows' },
    SWITCHES.filter(x => !x.when || x.when(s)).map(x => quietOff(s, x.job)
      ? h('div', { class: 'ag8-row' }, h('div', null, h('b', null, x.label), h('small', null, x.note)), h('span', { class: 'ag8-pill' }, 'Quiet. Switch it on under Quiet jobs.'))
      : swRow(x.label, x.note, s[x.key] !== false, x.key)),
    h('div', { class: 'ag8-row' }, h('div', null, h('b', null, 'Morning hour'), h('small', null, 'When the morning posts go out.')),
      own ? select7({ label: 'Morning hour', value: String(s.morningHour ?? 8), options: hours.map(x => ({ value: String(x), label: hourWord(x) })), onChange: v => set('morningHour', +v) }).button : h('span', { class: 'ag8-pill' }, hourWord(s.morningHour)))));
  const clientCard = card({ title: 'Messages to clients', sub: 'Who may send client messages, and how they go out.' });
  clientCard.append(h('div', { class: 'ag8-rows' },
    h('div', { class: 'ag8-row' }, h('div', null, h('b', null, 'Who may press Send'), h('small', null, 'A client message goes out under the owner\'s name.')),
      own ? seg({ items: [{ id: 'owner', label: 'Only the owner' }, { id: 'anyone', label: 'Anyone on the team' }], value: s.slackSendWho === 'anyone' ? 'anyone' : 'owner', label: 'Who may press Send', onChange: v => set('slackSendWho', v) })
        : h('span', { class: 'ag8-pill' }, s.slackSendWho === 'anyone' ? 'Anyone on the team' : 'Only the owner')),
    h('div', { class: 'ag8-row' }, h('div', null, h('b', null, 'What a client reads each day'), h('small', null, 'For a client with a ' + APP_NAME + ' login.')),
      own ? seg({ items: [{ id: 'short', label: 'Short' }, { id: 'full', label: 'The whole brief' }], value: s.briefClientStyle === 'full' ? 'full' : 'short', label: 'Client daily', onChange: v => set('briefClientStyle', v) })
        : h('span', { class: 'ag8-pill' }, s.briefClientStyle === 'full' ? 'The whole brief' : 'Short'))));
  const feats = card({ title: 'Agency features', answer: 'Pages that only show when they are on.' });
  feats.append(h('div', { class: 'ag8-rows' }, FEATURES.map(f => swRow(f.label, f.note, !!(s.features && s.features[f.key]), f.key))));
  const sendRows = senderRows(s.senders);
  const person = s.senderPerson || 'The owner';
  /* Never dropped (review of #547): missing fields say so instead of the card quietly disappearing. */
  const missing = (title, what) => { const c = card({ title }); c.append(stateBox({ kind: 'error', title: 'Could not load ' + what, text: 'The settings answered without them. Reload, or try again in a minute.' })); return c; };
  const who = s.senders && typeof s.senders === 'object' ? card({ title: 'Who each message comes from', answer: APP_NAME + ' the app, or ' + person + '. Locked ones say why.' }) : missing('Who each message comes from', 'who each message comes from');
  if (s.senders && typeof s.senders === 'object') who.append(h('div', { class: 'ag8-rows' }, sendRows.map(x => h('div', { class: 'ag8-row' },
    h('div', null, h('b', null, x.label), x.why ? h('small', null, x.why) : null),
    own && !x.locked && !x.noApp ? seg({ items: [{ id: APP_SENDER_ID, label: APP_NAME }, { id: 'cole', label: person }], value: x.who, label: x.label, onChange: v => set('senders', senderBody(s.senders, x.kind, v)) })
      : h('span', { class: 'ag8-pill' }, x.who === 'cole' ? person : APP_NAME)))));
  const jobs = jobRows(s);
  const quiet = Array.isArray(s.jobs) ? card({ title: 'Quiet jobs', answer: 'Off means quiet: the check still runs, only its Slack post stops.' }) : missing('Quiet jobs', 'the quiet jobs');
  if (Array.isArray(s.jobs)) quiet.append(jobs.length ? h('div', { class: 'ag8-rows' }, jobs.map(j => swRow(j.name, j.note || (j.on ? 'Posts.' : 'Quiet.'), j.on, 'job:' + j.id)))
    : stateBox({ kind: 'empty', title: 'No quiet jobs yet' }));
  posts.classList.add('ag8-w6'); clientCard.classList.add('ag8-w6');
  wrap.append(posts, clientCard, who, quiet, feats);
  if (!own) wrap.append(lock('Only the owner changes these.'));
  return wrap;
}

/* ---------- How we run ads ---------- */
async function ads({ brands }) {
  const c = card({ title: 'The ad call rules', answer: 'Every brand starts from these. A brand can change its own numbers in its Brand settings, Goals and ad rules.' });
  c.append(h('ol', { class: 'ag8-rules' }, ruleLines(RULE_STD).map(t => h('li', null, t))));
  const list = card({ title: 'Each brand\'s goals and rules' });
  list.append(h('div', { class: 'ag8-rows' }, brands.filter(b => !/^demo_/.test(String(b.id))).map(b => h('div', { class: 'ag8-row' }, h('div', null, h('b', null, b.name)),
    h('a', { class: 'l7-btn', href: '#/brand/' + encodeURIComponent(b.slug || b.id) + '/settings/index?s=goals' }, h('span', null, 'Open goals and rules'))))));
  return h('div', { class: 'ag8-grid' }, c, list);
}

/* ---------- Messages: every message the app sends (read only; the worker answers the owner only) ---------- */
async function messages({ fresh }) {
  const r = await get('/api/messages/catalog', { fresh });
  if (!r.data) {
    if (!isOwner()) return stateBox({ kind: 'empty', title: 'Only the owner sees this list', text: 'Every message ' + APP_NAME + ' sends, who gets it and when.' });
    throw r.error || new Error('The message list did not answer.');
  }
  const groups = catalogGroups(r.data);
  const n = groups.reduce((t, g) => t + g.rows.length, 0);
  const c = card({ title: 'Every message ' + APP_NAME + ' sends', answer: n + (n === 1 ? ' message' : ' messages') + '. Who gets each one, when, and who it comes from. Change the sender on Sending.' });
  if (!n) { c.append(stateBox({ kind: 'empty', title: 'No messages listed', text: 'The list came back empty.' })); return c; }
  for (const g of groups) c.append(h('p', { class: 'ag8-grp' }, g.group), h('div', { class: 'ag8-rows' }, g.rows.map(x => h('div', { class: 'ag8-row' },
    h('div', null, h('b', null, x.name), h('small', null, [x.who ? 'To ' + x.who : '', x.when].filter(Boolean).join('. ')), x.from ? h('small', null, 'From ' + x.from) : null),
    x.status ? h('span', { class: 'ag8-pill ' + (x.status === 'Keep' ? 'good' : x.status === 'Turned off' ? 'bad' : '') }, h('i', { 'aria-hidden': 'true' }), x.status) : h('span')))));
  return c;
}

const SECTIONS = { connections, team, clients, ai, sending, messages, ads };
/** For tests/agency-v7.mjs: every tab and every sheet, drawn without a click. */
export const AGENCY_PARTS = { SECTIONS, personSheet, inviteSheet, removeSheet };
