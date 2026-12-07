/* Agency > Clients: every brand we run, who at the client can sign in and when they last looked, setup progress,
   open asks and what waits to send. Two tabs: All clients and Requests (?tab=requests). Read only: New client and
   inviting or removing a login stay in v5. A row opens a sheet: the people and their last sign in, setup steps,
   open asks, and what is waiting (a link to Approvals for that brand). */

import { h, put, swap, button, statusDot, pill, empty, errorState, avatar, tabs } from '../../kit.js';
import { sheet } from '../../kit/overlay.js';
import { numText } from '../../kit/number.js';
import { canOpen, ageDays, ageText } from '../approvals/model.js';
import { loadClients, clientsModel, NEW_CLIENT_HREF } from './reads.js';
import { style as abStyle } from '../all-brands/style.js';
import { style as apStyle } from '../approvals/style.js';
import { isV7 } from '../../look.js';
import { renderClientsV7 } from './clients7.js';

const query = () => new URLSearchParams(String(location.hash).split('?')[1] || '');
function setTab(id) {
  const [path] = String(location.hash || '#/').split('?');
  const q = query(); if (id === 'all') q.delete('tab'); else q.set('tab', id);
  const s = q.toString();
  try { history.replaceState(history.state, '', location.pathname + location.search + path + (s ? '?' + s : '')); } catch {}
}
const asksCell = r => (r.us ? statusDot('warn', r.us + ' waiting for us') : r.client ? statusDot('quiet', r.client + ' waiting for them') : statusDot('good', 'Nothing open'));

function steps(o) {
  if (!o) return null;
  const sp = o.sign_pay || {}, c = o.connect || {}, b = o.brief || {}, a = o.assets || {};
  const chip = (done, text) => pill(done ? 'good' : 'quiet', text);
  return h('span', { class: 'ap-acts', style: { justifyContent: 'flex-start' } },
    sp.used !== false ? chip(!!sp.signed, 'Signed') : null, sp.used !== false ? chip(!!sp.paid, 'Paid') : null,
    c.total ? chip(c.done >= c.total, 'Connected ' + (c.done || 0) + ' of ' + c.total) : null,
    b.total ? chip(b.answered >= b.total, 'Brief ' + (b.answered || 0) + ' of ' + b.total) : null,
    chip(!!a.linked, 'Assets'));
}

function openClient(r, today) {
  const people = r.people.length ? r.people.map(p => h('div', { class: 'ap-row', style: { gridTemplateColumns: 'auto minmax(0,1fr) auto' } },
    avatar({ name: p.name || p.email }, { size: 34 }),
    h('span', { class: 'ap-what' }, h('b', null, p.name || p.email), h('small', null, [p.email, p.invited_at ? 'invited ' + String(p.invited_at).slice(0, 10) : null].filter(Boolean).join(', '))),
    h('span', { class: 'ap-age' }, p.last_seen || p.last_sign_in ? 'seen ' + ageText(ageDays(String(p.last_seen || p.last_sign_in).slice(0, 10), today)) + (String(p.last_seen || p.last_sign_in).slice(0, 10) === today ? '' : ' ago') : 'never signed in')))
    : [h('p', { class: 'ap-note' }, 'Nobody from this client can sign in yet.')];
  let sh = null;
  const shut = () => { if (sh) sh.close(); };
  sh = sheet({ title: r.name, body: h('div', { class: 'ap-sheet' },
    r.setup ? h('div', null, h('p', { class: 'ap-lab', style: { marginBottom: '8px' } }, 'Setup, still going'), steps(r.setup)) : null,
    h('p', { class: 'ap-lab', style: { marginBottom: '0' } }, 'Who can sign in'), h('div', { class: 'ap-grp' }, people),
    h('p', { class: 'ap-lab', style: { marginBottom: '0' } }, 'Open asks'),
    h('div', { class: 'ab-strip' }, h('div', { class: 'ab-fig' }, h('span', { class: 'l' }, 'Waiting for us'), h('span', { class: 'v' }, String(r.us))), h('div', { class: 'ab-fig' }, h('span', { class: 'l' }, 'Waiting for them'), h('span', { class: 'v' }, String(r.client)))),
    h('p', { class: 'ap-lab', style: { marginBottom: '0' } }, 'Waiting on a yes'),
    h('p', { class: 'ap-where' }, r.waiting == null ? 'Not read just now.' : r.waiting ? r.waiting + (r.waiting === 1 ? ' row waits' : ' rows wait') + ' in Approvals.' : 'Nothing waits in Approvals.'),
    h('div', { class: 'ap-btns' }, button('Open Approvals', { kind: 'primary', href: r.waitingHref, onClick: shut }), button('Open the brand', { href: r.homeHref, onClick: shut }), button('Requests', { kind: 'ghost', onClick: () => { shut(); setTab('requests'); window.dispatchEvent(new CustomEvent('lx:query')); } }))) });
}

let OFF = null;
function draw(el, ctx, d) {
  abStyle(); apStyle();
  const m = clientsModel(d, { brands: ctx.session.brands, today: d.today, me: ctx.session.me || null });
  const tab = query().get('tab') === 'requests' ? 'requests' : 'all';
  const body = h('div');
  const c = m.counts;
  const strip = h('div', { class: 'ab-strip' },
    h('div', { class: 'ab-fig' }, h('span', { class: 'l' }, 'Clients running'), h('span', { class: 'v' }, String(c.running)), h('span', { class: 's' }, c.paused ? c.paused + ' paused or demo, not listed' : 'none paused')),
    h('div', { class: 'ab-fig' }, h('span', { class: 'l' }, 'Client logins'), h('span', { class: 'v' }, String(c.logins)), h('span', { class: 's' }, c.recent + ' looked this week')),
    h('div', { class: 'ab-fig' }, h('span', { class: 'l' }, 'Never signed in'), h('span', { class: 'v' }, String(c.never)), h('span', { class: 's' }, c.never ? 'invited, not in yet' : 'everyone is in')),
    h('a', { class: 'ab-fig', href: '#/agency/all/clients/index?tab=requests', onClick: e => { e.preventDefault(); setTab('requests'); window.dispatchEvent(new CustomEvent('lx:query')); } }, h('span', { class: 'l' }, 'Asks waiting for us'), h('span', { class: 'v' }, String(c.us)), h('span', { class: 's' }, c.client + ' waiting for them')));
  const tb = tabs([{ id: 'all', label: 'All clients', count: m.rows.length }, { id: 'requests', label: 'Requests', count: m.requests.length }], tab, id => { setTab(id); paint(id); }, { label: 'Clients' });
  const money = v => (v == null ? '' : numText(v, 'money'));
  function paint(id) {
    if (id === 'requests') {
      return swap(body, h('section', { class: 'ab-card' }, h('header', null, h('h3', null, 'Open asks'), h('p', null, 'Waiting for us first, then waiting for the client, oldest first')),
        m.requests.length ? m.requests.map(r => h('div', { class: 'ap-row' },
          h('span', { class: 'ap-kind' }, r.kind),
          h('span', { class: 'ap-what' }, h('b', null, r.title), h('small', null, r.brand + (r.by ? ', from ' + r.by : ''))),
          h('span', { class: 'ap-age' }, r.age),
          h('span', { class: 'ap-acts' }, statusDot(r.waitsOn === 'us' ? 'warn' : 'quiet', r.waitsOn === 'us' ? 'Waiting for us' : 'Waiting for them'))))
          : h('div', { class: 'ap-empty' }, empty({ title: 'No open asks', text: 'Nothing is waiting between us and a client.', icon: 'check' }))));
    }
    const head = ['Client', 'Logins', 'Last looked', 'Open asks', 'Waiting', ...(m.money ? ['Retainer'] : [])];
    const table = h('table', { class: 'ab-t' },
      h('thead', null, h('tr', null, head.map((x, i) => h('th', { scope: 'col', style: i === 0 || i === 3 ? { textAlign: 'left' } : null }, x)))),
      h('tbody', null, m.rows.map(r => h('tr', { onClick: e => { if (!e.target.closest('a')) openClient(r, d.today); } },
        h('td', null, h('span', { class: 'ab-name' }, h('i', { class: 'ab-sw', style: { '--dot': r.color || 'var(--faint)' } }), h('span', null, r.name)), r.setup ? ' ' : null, r.setup ? pill('warn', 'Setting up') : null,
          h('div', { class: 'ab-st' }, r.people.length ? r.people.map(p => p.name || p.email.split('@')[0]).join(', ') : 'No client login yet')),
        h('td', null, String(r.people.length)), h('td', null, r.lastText), h('td', { class: 'l' }, asksCell(r)),
        h('td', null, r.waiting == null ? h('span', { class: 'ab-q' }, 'Not read') : h('a', { class: 'ab-link' + (r.waiting ? '' : ' zero'), href: r.waitingHref, onClick: e => e.stopPropagation() }, String(r.waiting))),
        ...(m.money ? [h('td', null, money(r.retainer))] : [])))));
    const list = h('div', { class: 'ab-list' }, m.rows.map(r => h('div', { class: 'ab-item', role: 'button', tabindex: '0', onClick: () => openClient(r, d.today) },
      h('div', { class: 'ab-item-h' }, h('i', { class: 'ab-sw', style: { '--dot': r.color || 'var(--faint)' } }), h('b', null, r.name), asksCell(r)),
      h('div', { class: 'ab-figs' }, h('span', null, h('small', null, 'Logins'), h('b', null, String(r.people.length))), h('span', null, h('small', null, 'Last looked'), h('b', null, r.lastText)),
        h('span', null, h('small', null, 'Waiting'), h('b', null, r.waiting == null ? 'Not read' : String(r.waiting)))))));
    swap(body, h('section', { class: 'ab-card' }, h('header', null, h('h3', null, 'Every client'), h('p', null, 'Setting up and waiting on us first. Tap a client for who can sign in.')), h('div', { class: 'ab-scroll' }, table), list));
  }
  paint(tab);
  /* ?tab= changed while the page is open (a typed link, Back, the sheet's Requests button): the router fires lx:query */
  const onQuery = () => { const t = query().get('tab') === 'requests' ? 'requests' : 'all'; paint(t); tb.set(t); };
  if (OFF) OFF();
  window.addEventListener('lx:query', onQuery);
  OFF = () => window.removeEventListener('lx:query', onQuery);
  put(el, h('div', { class: 'ab' }, strip,
    h('div', { class: 'ap-tools' }, tb, h('span', { style: { flex: '1' } }), button('New client', { kind: 'primary', icon: 'arrow', href: NEW_CLIENT_HREF, title: 'Opens New client in v5' })),
    body));
}

export default {
  title: 'Clients',
  controls: [],
  async load(ctx) {
    if (!canOpen(ctx.session)) return { refused: true };
    return loadClients(ctx.session.brands);
  },
  render(el, ctx, d) {
    ctx.setHead({ title: 'Clients' });
    if (!d || d.refused) return put(el, empty({ title: 'The team\'s page', text: 'Clients is for the team.', icon: 'lock' }));
    if (isV7()) { el.replaceChildren(); try { renderClientsV7(el, ctx, d); } catch (e) { swap(el, errorState({ title: 'Could not draw Clients', text: (e && e.message) || '' })); } return; }
    try { draw(el, ctx, d); } catch (e) { swap(el, errorState({ title: 'Could not draw Clients', text: (e && e.message) || '' })); }
  },
  cleanup() { if (OFF) OFF(); OFF = null; },
};
