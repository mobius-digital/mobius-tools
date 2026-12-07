/* Clients: the reads and the pure model (no DOM; tests/agency.mjs). Read only (v5 a-clients):
     ah GET /api/brands            every brand with its status (paused ones too; the session keeps active ones only)
     ah GET /api/clients?act=all   client logins: email, name, brands, invited_at, last_sign_in, last_seen
     ah GET /api/requests?act=all  asks, counted per brand and listed on the Requests tab
     ah GET /api/onboard/list      new clients still setting up
   What waits to send per brand comes from the Approvals reads. Inviting or removing a client login and New client
   stay in v5. Money: the server leaves money fields out for anyone but the owner; this page draws a money column
   only when the answer carries one (retainer), never a placeholder. */

import { isSample } from '../../data.js';
import { load } from '../../reads.js';
import { localDate } from '../../window.js';
import { loadApprovals } from '../approvals/reads.js';
import { approvalsModel, waitingByBrand, approvalsHref, ageDays, ageText } from '../approvals/model.js';
import { sampleClients } from './sample.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
export const NEW_CLIENT_HREF = '../v5/#/agency/all/a-clients/new';

export async function loadClients(sessionBrands) {
  const today = localDate('America/Chicago');
  let raw, ap;
  if (isSample()) {
    await wait(80);
    const s = sampleClients(today);
    raw = { brands: (sessionBrands || []).map(b => ({ ...b, status: s.status[b.id] || b.status })), clients: s.clients, requests: s.requests, onboard: s.onboard };
  } else {
    const [br, c] = await Promise.all([load('/api/brands', 'ah', { maxAge: 5 * 60e3 }), load('/api/clients?act=all', 'ah', { maxAge: 60e3 })]);
    const [r, o] = await Promise.all([load('/api/requests?act=all', 'ah', { maxAge: 60e3 }), load('/api/onboard/list', 'ah', { maxAge: 5 * 60e3 })]);
    if (!c.data) throw c.error || new Error('The client list did not answer');
    raw = { brands: (br.data && br.data.brands) || null, clients: c.data, requests: r.data, onboard: o.data };
  }
  ap = await loadApprovals().catch(() => null);
  return { ...raw, waiting: ap ? waitingByBrand(approvalsModel(ap, { brands: sessionBrands })) : null, today };
}

const seenDay = p => String(p.last_seen || p.last_sign_in || '').slice(0, 10);
const slugOf = (b, known) => b.slug || (known && known.slug) || String(b.id || '').replace(/^brand_/, '').replace(/_/g, '-');
const OPEN_US = i => (i.kind === 'request' && i.status === 'open') || (i.kind === 'approval' && i.status === 'changes');
const OPEN_CLIENT = i => (i.kind === 'approval' || i.kind === 'ask') && i.status === 'open';
const KIND_WORD = { request: 'Request', approval: 'Approval', ask: 'Ask' };

/* Not a client (audit 12-06): a demo brand (Harborline Supply), a paused one, an archived one. Only status 'active'
   is a client; the rest are counted once in "not listed". */
const isClient = b => !b.status || b.status === 'active';
/* The signed-in person's own login is not listed as a client login. Exact email only (or the same user id when both
   carry one): a first name or the part before the @ is never enough, two people can share it. */
const norm = e => String(e || '').trim().toLowerCase();
const isMe = (p, me) => !!me && ((me.id != null && p.id != null && String(me.id) === String(p.id))
  || (!!norm(me.email) && norm(p.email) === norm(me.email)));

/** The page model. Rows drop money when the answer carries none. me: the signed-in person ({ name, email }). */
export function clientsModel(d, { brands = [], today, me = null } = {}) {
  const known = new Map((brands || []).map(b => [b.id, b]));
  const src = Array.isArray(d.brands) && d.brands.length ? d.brands : brands;
  const all = src.map(b => ({ id: b.id, name: b.name || (known.get(b.id) || {}).name || b.id, slug: slugOf(b, known.get(b.id)), status: b.status || 'active', color: b.color || (known.get(b.id) || {}).color || null,
    ...('retainer' in b ? { retainer: b.retainer } : {}) }));
  const running = all.filter(isClient);
  const logins = ((d.clients && d.clients.clients) || []).map(({ id, email, name, brands: bs, invited_at, last_sign_in, last_seen }) => ({ id, email, name, brands: bs || [], invited_at, last_sign_in, last_seen }))
    .filter(p => !isMe(p, me));
  const items = (d.requests && d.requests.items) || [];
  const onb = new Map(((d.onboard && d.onboard.clients) || []).map(o => [o.act, o]));
  const of = id => logins.filter(p => (p.brands || []).some(b => (b.id || b) === id));
  const money = running.some(b => 'retainer' in b);
  const rows = running.map(b => {
    const ps = of(b.id), last = ps.map(seenDay).filter(Boolean).sort().pop() || null;
    const mine = items.filter(i => i.act_id === b.id);
    const o = onb.get(b.id) || null;
    const row = { id: b.id, name: b.name, slug: b.slug, color: b.color, people: ps, lastSeen: last, lastText: ps.length ? (last ? ageText(ageDays(last, today)) + (last === today ? '' : ' ago') : 'never') : 'No login',
      us: mine.filter(OPEN_US).length, client: mine.filter(OPEN_CLIENT).length, setup: o && !o.finished_at ? o : null,
      waiting: d.waiting ? d.waiting[b.id] || 0 : null, waitingHref: approvalsHref('brand=' + encodeURIComponent(b.slug)),
      homeHref: '#/brand/' + encodeURIComponent(b.slug) + '/home/index' };
    if (money) row.retainer = b.retainer ?? null;
    return row;
  });
  rows.sort((a, b) => (b.setup ? 1000 : 0) - (a.setup ? 1000 : 0) || (b.us * 10 + b.client) - (a.us * 10 + a.client) || String(a.name).localeCompare(String(b.name)));
  const requests = items.filter(i => OPEN_US(i) || OPEN_CLIENT(i)).map(i => ({ id: i.id, act_id: i.act_id, brand: (known.get(i.act_id) || {}).name || i.brand || i.act_id, kind: KIND_WORD[i.kind] || i.kind,
    title: i.title, by: i.by || '', waitsOn: OPEN_US(i) ? 'us' : 'client', since: String(i.created_at || '').slice(0, 10), age: ageText(ageDays(String(i.created_at || '').slice(0, 10), today)) }))
    .sort((a, b) => (a.waitsOn === 'us' ? 0 : 1) - (b.waitsOn === 'us' ? 0 : 1) || a.since.localeCompare(b.since));
  return {
    rows, requests, money,
    /* recent = CLIENTS (rows) someone looked at in the last 7 days, the same thing the Last sign-in column shows per row
       (audit 12-06: "2 looked this week" counted people while 3 rows showed a sign-in inside 7 days) */
    counts: { running: running.length, paused: all.length - running.length, logins: logins.length,
      recent: rows.filter(r => r.lastSeen && ageDays(r.lastSeen, today) <= 7).length, never: logins.filter(p => !p.last_sign_in && !p.last_seen).length,
      us: requests.filter(r => r.waitsOn === 'us').length, client: requests.filter(r => r.waitsOn === 'client').length },
  };
}
