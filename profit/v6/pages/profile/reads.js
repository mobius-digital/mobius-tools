/* Profile: the reads (GET only, reads.js load()) and the saved column sets in this browser.
     delivery({ preview })  ah GET /api/me/delivery (notify + catalog). See as client: GET /api/me/delivery?as=client&act=
                            (read only; a save there is refused by the server too)
     prefs()                ah GET /api/me/prefs ({ prefs: { morning_dm, nudge, home_tiles } }, worker prefs.js:13-34)
     automations()          ah GET /api/automations ({ power, can_power }): whether anything is sent yet
     savedColumns()         every saved column set in this browser (kit/table.js: table:<id>:cols and the named views
                            table:<id>:views, kit/layout.js), for the list with Delete */

import { isSample, saveSetting } from '../../data.js';
import { load } from '../../reads.js';
import { LS, LS6, token, preview } from '../../config.js';
import { deleteView } from '../../kit/layout.js';
import { previewPath } from './notify.js';
import { sampleDelivery, samplePrefs, sampleAutomations } from './sample.js';

const sample = fn => { try { return { data: fn(), error: null }; } catch (e) { return { data: null, error: e }; } };

export async function delivery({ preview = false, brandId = null, client = false } = {}) {
  if (isSample()) return sample(() => sampleDelivery({ client: client || preview }));
  return load(preview ? previewPath(brandId) : '/api/me/delivery', 'ah', { maxAge: 0, fresh: true });
}
export async function prefs() {
  if (isSample()) return sample(samplePrefs);
  return load('/api/me/prefs', 'ah', { maxAge: 0, fresh: true });
}
export async function automations() {
  if (isSample()) return sample(sampleAutomations);
  return load('/api/automations', 'ah', { maxAge: 60e3 });
}

/* ---------- saved column sets (this browser) ----------
   data.js keeps one JSON object per person under lx6_set|<who> (who = 'sample', or the signed in email as app.js
   setUser stamps it). The settings store has no "list every key", so the list reads that object directly. */
const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
function who() {
  if (isSample()) return 'sample';
  /* See as client: the tab is the client login's (app.js setUser), so the owner's saved columns are never listed here */
  const pv = preview();
  if (pv && pv.email) return pv.email.toLowerCase();
  const e = get(LS.email);
  return (e || 't:' + String(token() || '').slice(-16)).toLowerCase();
}
function allSettings() { try { return JSON.parse(get(LS6.set + '|' + who()) || '{}') || {}; } catch { return {}; } }

/** -> [{ table, kind: 'view' | 'cols', name, columns }] */
export function savedColumns(all = allSettings()) {
  const out = [];
  for (const [k, v] of Object.entries(all || {})) {
    let m = /^table:(.+):views$/.exec(k);
    if (m && Array.isArray(v)) { for (const x of v) if (x && x.name) out.push({ table: m[1], kind: 'view', name: x.name, columns: (x.cols || []).length }); continue; }
    m = /^table:(.+):cols$/.exec(k);
    if (m && Array.isArray(v)) out.push({ table: m[1], kind: 'cols', name: 'Columns picked', columns: v.length });
  }
  return out.sort((a, b) => a.table.localeCompare(b.table) || a.name.localeCompare(b.name));
}
/** Delete one saved set (a named view, or the table's picked columns: it goes back to its default). */
export function deleteColumns(row) {
  if (row.kind === 'view') deleteView(row.table, row.name);
  else saveSetting('table:' + row.table + ':cols', null);
}
/** 'ads.meta.campaigns' -> 'Ads, meta, campaigns' */
export const tableName = id => { const s = String(id || '').split(/[._:-]+/).filter(Boolean).join(', '); return s ? s[0].toUpperCase() + s.slice(1) : 'A table'; };
