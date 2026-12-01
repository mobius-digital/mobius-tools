/* Notes in the sample world: a fixed set of notes from the team and two brands' clients, plus whatever this tab sent
   or changed (kept in sessionStorage, so a reload keeps it and nothing leaves the browser). The client filter here is
   model.js canSee, the same rule the worker holds. */

import { STATUS_WORD } from './model.js';

const KEY = 'lx6_sample_notes';
const today = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
const at = (h, now = Date.now()) => new Date(new Date(today(now) + 'T00:00:00-06:00').getTime() + h * 3600e3).toISOString();

/** The fixed notes. Sam Rivera (sam@example.com) is the sample login, a client of Northlake Golf in ?as=client. */
export function baseNotes(now = Date.now()) {
  const n = (id, o) => ({ id, has_shot: false, version: 'v6 preview', status: 'new', status_word: 'New', reply: null, status_at: null, night: null, pr_url: null, ...o, status_word: STATUS_WORD[o.status || 'new'] });
  return [
    n('n_s01', { act_id: 'brand_northlake_golf', brand_name: 'Northlake Golf', page: '#/brand/northlake-golf/ads/meta', page_key: 'brand/ads/meta', page_label: 'Ads > Meta', role: 'client', email: 'sam@example.com', name: 'Sam Rivera', text: 'The ROAS column is cut off on my laptop. I have to scroll sideways to see it.', created_at: at(9.2, now) }),
    n('n_s02', { act_id: 'brand_northlake_golf', brand_name: 'Northlake Golf', page: '#/brand/northlake-golf/ads/meta', page_key: 'brand/ads/meta', page_label: 'Ads > Meta', role: 'client', email: 'riley@example.com', name: 'Riley Chen', text: 'Can we see the ad name in full when I hover it?', created_at: at(10.5, now) }),
    n('n_s03', { act_id: 'brand_harbor_and_pine', brand_name: 'Harbor & Pine', page: '#/brand/harbor-and-pine/home/index', page_key: 'brand/home/index', page_label: 'Home', role: 'client', email: 'dana@example.com', name: 'Dana Brooks', text: 'Store sales today does not match what Shopify shows me this morning.', created_at: at(11.1, now) }),
    n('n_s04', { act_id: 'brand_northlake_golf', brand_name: 'Northlake Golf', page: '#/brand/northlake-golf/reports/weekly', page_key: 'brand/reports/weekly', page_label: 'Reports > Weekly', role: 'team', email: 'alex@example.com', name: 'Alex Kim', text: 'The best ads row should start with the ad that sold the most, not the one that spent the most.', created_at: at(13.4, now) }),
    n('n_s05', { act_id: null, brand_name: null, page: '#/agency/all/meetings/team', page_key: 'agency/meetings/team', page_label: 'Meetings > Team meeting', role: 'owner', email: 'sam@example.com', name: 'Sam Rivera', text: 'Present mode should hide the note button too.', created_at: at(15.8, now) }),
    n('n_s06', { act_id: 'brand_northlake_golf', brand_name: 'Northlake Golf', page: '#/brand/northlake-golf/home/index', page_key: 'brand/home/index', page_label: 'Home', role: 'client', email: 'sam@example.com', name: 'Sam Rivera', text: 'The hourly chart labels overlap on my phone.', created_at: at(-20, now), status: 'fixing', pr_url: 'https://github.com/example/repo/pull/1' }),
    n('n_s07', { act_id: 'brand_tallgrass_apparel', brand_name: 'Tallgrass Apparel', page: '#/brand/tallgrass-apparel/ads/google', page_key: 'brand/ads/google', page_label: 'Ads > Google', role: 'team', email: 'jordan@example.com', name: 'Jordan Lee', text: 'Add a Pinterest tab.', created_at: at(-30, now), status: 'wont_fix', reply: 'Pinterest comes after the test; it is on the list.' }),
    n('n_s08', { act_id: 'brand_northlake_golf', brand_name: 'Northlake Golf', page: '#/brand/northlake-golf/reports/weekly', page_key: 'brand/reports/weekly', page_label: 'Reports > Weekly', role: 'client', email: 'sam@example.com', name: 'Sam Rivera', text: 'Dates on the weekly report read day first, I expected month first.', created_at: at(-44, now), status: 'fixed', reply: 'Month first now, everywhere.' }),
  ];
}

const get = () => { try { return JSON.parse(sessionStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
const put = v => { try { sessionStorage.setItem(KEY, JSON.stringify(v)); } catch {} };

/** Every sample note with this tab's own notes and status changes on top. */
export function sampleAll(now = Date.now()) {
  const s = get();
  const list = [...(s.added || []), ...baseNotes(now)];
  const ch = s.changed || {};
  return list.map(n => (ch[n.id] ? { ...n, ...ch[n.id], status_word: STATUS_WORD[ch[n.id].status] } : n));
}
/** A note this tab sent, as the worker would store it. */
export function sampleAdd(body, ctx, now = Date.now()) {
  const s = get();
  const id = 'n_t' + Math.random().toString(16).slice(2, 10);
  const note = { id, act_id: body.act || null, brand_name: ctx.brand_name || null, page: body.page, page_key: '', page_label: body.page_label, role: ctx.role === 'owner' ? 'owner' : ctx.role, email: ctx.email, name: ctx.user || 'You', text: body.text, has_shot: !!body.shot, version: body.version, viewport: body.viewport, created_at: new Date(now).toISOString(), status: 'new', status_word: 'New', reply: null, status_at: null, night: null, pr_url: null };
  s.added = [note, ...(s.added || [])].slice(0, 50);
  if (body.shot) { s.shots = { ...(s.shots || {}), [id]: body.shot }; }
  try { put(s); } catch { delete s.shots; put(s); }
  return note;
}
export function sampleStatus(id, status, reply) {
  const s = get();
  s.changed = { ...(s.changed || {}), [id]: { status, reply: reply == null ? null : reply, status_at: new Date().toISOString() } };
  put(s);
}
export const sampleShot = id => (get().shots || {})[id] || null;
