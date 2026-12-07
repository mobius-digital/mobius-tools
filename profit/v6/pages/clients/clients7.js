/* Agency > Clients on the v7 design system (profit/DESIGN.md 5i). Drawn by index.js render() when isV7().
   One question: is every client set up and looked after? Same reads and model as v6 (reads.js clientsModel).
   Read only here: answering an ask, inviting a login and New client open the current app (askHref, INVITE_HREF,
   NEW_CLIENT_HREF), which still owns those writes.

   Top to bottom:
     ask                the answer line names what needs someone (no tile row: the counts are in the sentence)
     two cards          Open asks, on us then on them, each with Answer (the old Requests tab) / Setting up and
                        Not signing in, each with Open or Invite
     Every client       the wide table; a row opens the client's sheet: setup steps, who can sign in, open asks,
                        what waits to send (Open Approvals for that brand) */

import { h, ic } from '../../kit/v7-dom.js';
import { card, table7, stateBox, pageAsk, rise, sheet7 } from '../../kit/v7.js';
import { numText } from '../../kit/number.js';
import { ageDays, ageText } from '../approvals/model.js';
import { clientsModel, NEW_CLIENT_HREF } from './reads.js';

/* where the team answers a client ask and invites a login: the current app still owns both (no v6 write yet) */
const slugOf = r => String(r.slug || r.act_id || '').replace(/^brand_/, '').replace(/_/g, '-');
const askHref = r => '../v5/#/brand/' + encodeURIComponent(slugOf(r)) + '/requests/index';
/* inviting a client login is v6 Agency settings > Client logins now (audit 12-06: never into the old app) */
const INVITE_HREF = '#/agency/all/settings/index?s=clients';
import { addAgency7Css } from '../approvals/style7.js';

const many = (n, one, more) => n + ' ' + (n === 1 ? one : more || one + 's');
const seen = (p, today) => { const d = String(p.last_seen || p.last_sign_in || '').slice(0, 10); return d ? 'seen ' + ageText(ageDays(d, today)) + (d === today ? '' : ' ago') : 'never signed in'; };
const linkBtn = (label, href, kind = '') => h('a', { class: 'l7-btn' + (kind ? ' ' + kind : ''), href }, h('span', null, label));

/* "Connected 2 of 4": the word, then the count as one piece under it (splitting at every number put "4" on its own line) */
const lblParts = text => { const m = String(text).match(/^(.*?) (\d.*)$/); return m ? [m[1], h('small', null, m[2])] : [String(text)]; };
function steps(o) {
  if (!o) return null;
  const sp = o.sign_pay || {}, c = o.connect || {}, b = o.brief || {}, a = o.assets || {};
  /* done = all of it, half = some of it (Connected 1 of 3), so a partly done step never reads as untouched */
  const st = (done, text, half) => h('span', { class: 'ag7-step' + (done ? ' done' : half ? ' half' : ''), role: 'listitem', 'aria-label': text + (done ? ', done' : half ? ', partly done' : ', not yet') },
    h('i', { class: 'ag7-dot', 'aria-hidden': 'true' }, done ? ic('check') : null), h('span', { class: 'ag7-lbl' }, ...lblParts(text)));
  const list = [sp.used !== false ? st(!!sp.signed, 'Signed') : null, sp.used !== false ? st(!!sp.paid, 'Paid') : null,
    c.total ? st(c.done >= c.total, 'Connected ' + (c.done || 0) + ' of ' + c.total, c.done > 0) : null,
    b.total ? st(b.answered >= b.total, 'Brief ' + (b.answered || 0) + ' of ' + b.total, b.answered > 0) : null,
    st(!!a.linked, 'Assets in')].filter(Boolean);
  return h('div', { class: 'ag7-steps line', role: 'list', 'aria-label': 'Setup steps', style: '--n:' + list.length }, list);
}

function openClient(r, today) {
  const people = r.people.length ? h('div', { class: 'ag7-people' }, r.people.map(p => h('div', { class: 'ag7-person' },
    h('span', null, h('b', null, p.name || p.email), h('small', null, [p.name ? p.email : null, p.invited_at ? 'invited ' + String(p.invited_at).slice(0, 10) : null].filter(Boolean).join(', '))),
    h('span', null, seen(p, today))))) : h('div', null, h('p', { class: 'ag7-note' }, 'Nobody from this client can sign in yet.'), h('div', { class: 'l7-sh-acts' }, linkBtn('Invite someone', INVITE_HREF)));
  let sh = null;
  const shut = () => { if (sh) sh.close(); };
  const body = h('div', { class: 'ag7-sheet' },
    r.setup ? h('div', null, h('p', { class: 'ag7-lab' }, 'Setup, still going'), steps(r.setup)) : null,
    h('p', { class: 'ag7-lab' }, 'Who can sign in'), people,
    h('p', { class: 'ag7-lab' }, 'Open asks'),
    h('p', null, r.us || r.client ? [r.us ? many(r.us, 'ask waits', 'asks wait') + ' on us' : null, r.client ? many(r.client, 'ask waits', 'asks wait') + ' on them' : null].filter(Boolean).join(', ') + '.' : 'Nothing open.'),
    h('p', { class: 'ag7-lab' }, 'Waiting on a yes'),
    h('p', null, r.waiting == null ? 'Did not load.' : r.waiting ? many(r.waiting, 'row waits', 'rows wait') + ' in Approvals.' : 'Nothing waits in Approvals.'),
    h('div', { class: 'l7-sh-acts wrap' }, r.waiting ? linkBtn('Clear ' + r.waiting + ' in Approvals', r.waitingHref, 'yes') : null, linkBtn('Open the brand', r.homeHref)));
  body.querySelectorAll('a').forEach(a => a.addEventListener('click', shut));
  sh = sheet7({ title: r.name, body });
}

export function renderClientsV7(el, ctx, d) {
  addAgency7Css();
  ctx.setHead({ title: 'Clients' });
  if (!d || d.refused) { el.replaceChildren(h('div', { class: 'l7 ag7' }, stateBox({ kind: 'noaccess', title: 'The team\'s page', text: 'Clients is for the team.' }))); return; }
  const m = clientsModel(d, { brands: ctx.session.brands, today: d.today, me: ctx.session.me || null });
  const c = m.counts, today = d.today;
  const page = h('div', { class: 'l7 ag7' });
  const setup = m.rows.filter(r => r.setup);
  /* one line per person, never once per brand (audit 12-06: Pranitha and Rob sit on VetriPaws and SpeedIn) */
  const byEmail = new Map();
  for (const r of m.rows) for (const p of r.people) { const k = String(p.email || p.name).toLowerCase(); const o = byEmail.get(k) || { p, rs: [] }; o.rs.push(r); byEmail.set(k, o); }
  const quiet = [...byEmail.values()].filter(({ p }) => { const s = String(p.last_seen || p.last_sign_in || '').slice(0, 10); return !s || ageDays(s, today) > 14; })
    .map(({ p, rs }) => ({ p, r: rs[0], names: rs.map(x => x.name).join(' and ') }));
  const noLogin = m.rows.filter(r => !r.people.length);

  const bits = [c.us ? many(c.us, 'ask waits', 'asks wait') + ' on us' : null, setup.length ? many(setup.length, 'client is', 'clients are') + ' still setting up' : null,
    c.never ? many(c.never, 'login has', 'logins have') + ' never signed in' : null, noLogin.length ? many(noLogin.length, 'client has', 'clients have') + ' no login' : null].filter(Boolean);
  page.append(pageAsk({ q: 'Is every client set up and looked after?', a: bits.length ? bits.join(', ').replace(/^./, s => s.toUpperCase()) + '.' : 'Yes. Every client is set up, signed in and nothing waits on us.' }));

  const grid = h('div', { class: 'ag7-grid' });
  /* asks: on us first, oldest first (the model's order), then on them */
  const ac = card({ title: 'Open asks', id: 'ag7-asks', answer: m.requests.length ? 'On us first, then on the client. Oldest first. Answer opens the thread.' : null });
    const askRow = r => h('div', { class: 'ag7-row' },
    h('div', { class: 'ag7-what' },
      h('div', { class: 'ag7-top' }, h('span', { class: 'ag7-brand' }, h('span', null, r.brand)), h('span', { class: 'ag7-type' }, r.kind), h('span', { class: 'ag7-age' + (r.waitsOn === 'us' && ageDays(r.since, today) > 3 ? ' old' : '') }, r.age)),
      h('b', null, r.title), r.by ? h('small', null, 'From ' + r.by) : null),
    h('div', { class: 'ag7-acts' }, h('span', { class: 'ag7-chip' + (r.waitsOn === 'us' ? ' us' : '') }, r.waitsOn === 'us' ? 'On us' : 'On them'),
      linkBtn(r.waitsOn === 'us' ? 'Answer' : 'Open the thread', askHref(r), r.waitsOn === 'us' ? 'yes' : '')));
  ac.append(m.requests.length ? h('div', { class: 'ag7-rows' }, m.requests.map(askRow)) : stateBox({ kind: 'empty', title: 'No open asks', text: 'Nothing is waiting between us and a client.' }));
  const side = h('div', { class: 'ag7-col' });
  if (setup.length) {
    const sc = card({ title: 'Setting up', answer: 'New clients still on their onboarding link.' });
    sc.append(h('div', { class: 'ag7-rows' }, setup.map(r => h('div', { class: 'ag7-row' },
      h('div', { class: 'ag7-what' }, h('b', null, r.name), h('small', null, [r.setup.contact, r.setup.days != null ? 'sent ' + many(r.setup.days, 'day') + ' ago' : null, r.setup.waiting_on ? 'waiting on ' + (r.setup.waiting_on === 'client' ? 'them' : 'us') : null].filter(Boolean).join(', ')), steps(r.setup)),
      h('div', { class: 'ag7-acts' }, linkBtn('Open setup', r.homeHref))))));
    side.append(sc);
  }
  const qc = card({ title: 'Not signing in', id: 'ag7-quiet', answer: quiet.length || noLogin.length ? 'Never signed in, or not in the last two weeks. Worth a nudge on the next call.' : null });
  qc.append(quiet.length || noLogin.length ? h('div', { class: 'ag7-rows tight' },
    ...quiet.map(({ p, r, names }) => h('div', { class: 'ag7-row' }, h('div', { class: 'ag7-what' }, h('b', null, p.name || p.email), h('small', null, names + ', ' + seen(p, today))),
      h('div', { class: 'ag7-acts' }, linkBtn('Open the brand', r.homeHref)))),
    ...noLogin.map(r => h('div', { class: 'ag7-row' }, h('div', { class: 'ag7-what' }, h('b', null, r.name), h('small', null, 'No client login yet')),
      h('div', { class: 'ag7-acts' }, linkBtn('Invite', INVITE_HREF)))))
    : stateBox({ kind: 'empty', title: 'Everyone signed in', text: 'Every client login signed in within two weeks.' }));
  side.append(qc);
  ac.classList.add('ag7-w7'); side.classList.add('ag7-w5');
  grid.append(ac, side);

  /* Every client: setting up and waiting on us first (the model's order); a row opens the client's sheet */
  const newBtn = h('a', { class: 'l7-btn ag7-headbtn', href: NEW_CLIENT_HREF, title: 'Opens New client in v5' }, h('span', null, 'New client'), ic('arrow'));
  const tc = card({ title: 'Every client', head: newBtn, cls: 'ag7-w12', answer: many(c.running, 'client', 'clients') + ', ' + many(c.logins, 'person', 'people') + ' can sign in, ' + many(c.recent, 'client', 'clients') + ' looked this week.' });
  const asks = r => (r.us ? h('span', { class: 'ag7-chip us' }, r.us + ' on us') : r.client ? h('span', { class: 'ag7-chip' }, r.client + ' on them') : h('span', { class: 'ag7-chip none' }, 'None'));
  tc.append(table7({
    cols: [
      { key: 'name', label: 'Client', fmt: (v, r) => h('span', null, h('span', { class: 'ag7-name' }, h('i', { style: r.color ? `--dot:${r.color}` : null, 'aria-hidden': 'true' }), h('span', null, v)),
        h('span', { class: 'ag7-sub' }, (r.setup ? 'Setting up. ' : '') + (r.people.length ? r.people.map(p => p.name || String(p.email).split('@')[0]).join(', ') : 'No client login yet'))) },
      { key: 'logins', label: 'Logins', num: true },
      { key: 'lastSeen', label: 'Last sign-in', fmt: (v, r) => r.lastText, drop: true },
      { key: 'open', label: 'Open asks', num: true, keep: true, fmt: (v, r) => asks(r) },
      { key: 'waiting', label: 'Waiting', num: true, fmt: (v, r) => (v == null ? 'Not read' : h('a', { class: 'ag7-link ag7-cnt' + (v ? '' : ' zero'), href: r.waitingHref, onclick: e => e.stopPropagation(), 'aria-label': v + ' waiting in Approvals' }, String(v))) },
      ...(m.money ? [{ key: 'retainer', label: 'Retainer', num: true, fmt: v => (v == null ? '' : numText(v, 'money')) }] : []),
    ],
    rows: m.rows.map(r => ({ ...r, logins: r.people.length, open: r.us * 10 + r.client })),
    onRow: r => openClient(r, today),
  }));
  if (c.paused) tc.append(h('p', { class: 'ag7-nosync' }, many(c.paused, 'brand is', 'brands are') + ' not listed: paused, demo or archived.'));
  grid.append(tc);
  page.append(rise(grid, 1));
  el.replaceChildren(page);
  /* the old Requests tab address (?tab=requests, Approvals links it) lands on the asks card */
  if (/[?&]tab=requests/.test(String(location.hash))) requestAnimationFrame(() => { const t = page.querySelector('#ag7-asks'); if (t) t.scrollIntoView({ block: 'start' }); });
}
