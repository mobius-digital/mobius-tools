/* Profile in the sample world: the answers of GET /api/me/delivery (the team list and the client list, the same
   catalogs as v5's sample), GET /api/me/prefs and GET /api/automations, kept in this tab
   (sessionStorage, like the Notes sample) so a tap reads back and a reload keeps it; nothing leaves the browser.
   sampleApply(name, body) is the sample side of me.delivery and me.prefs. Every name is invented. */

import { APP_NAME } from '../../config.js';
import { normalNotify, applyPreset, applyChannels, CHANNELS } from './notify.js';

const IN_APP = 'In ' + APP_NAME;
const TEAM_CATALOG = {"types": [{"id": "spend_high", "name": "Spend far above normal", "note": "A brand spends much more than its normal day and its budgets.", "group": "urgent", "urgent": true, "presets": ["only_urgent", "urgent_brief", "everything"], "copy": "dec5"}, {"id": "spend_low", "name": "Spend far below normal", "note": "A brand spends much less than its normal day, so ads may have stopped.", "group": "urgent", "urgent": true, "presets": ["only_urgent", "urgent_brief", "everything"], "copy": "dec5"}, {"id": "brief_failed", "name": "A client daily did not go out", "note": "A daily update for a client failed or was skipped.", "group": "urgent", "urgent": true, "presets": ["only_urgent", "urgent_brief", "everything"], "copy": "dec5"}, {"id": "claude_failed", "name": "Claude key or credit failed", "note": "The AI key was refused or ran out of credit.", "group": "urgent", "urgent": true, "presets": ["only_urgent", "urgent_brief", "everything"], "copy": "dec5"}, {"id": "meta_sync", "name": "Meta sync failing", "note": "A brand we run has not synced from Meta.", "group": "urgent", "urgent": true, "presets": ["only_urgent", "urgent_brief", "everything"], "copy": "dec5"}, {"id": "outage", "name": "Shopify, Meta or Google is down", "note": "A platform we rely on reports a problem.", "group": "urgent", "urgent": true, "presets": ["only_urgent", "urgent_brief", "everything"], "copy": "dec5"}, {"id": "ad_calls", "name": "Ad calls waiting on you", "note": "Suggested ad changes that wait on Yes or No.", "group": "needs_me", "urgent": false, "presets": ["everything"], "copy": "soon"}, {"id": "client_send", "name": "Client updates to send", "note": "Daily updates and reports drafted and not sent.", "group": "needs_me", "urgent": false, "presets": ["everything"], "copy": "soon"}, {"id": "review", "name": "Review waiting on you", "note": "Creative cards in Review for you.", "group": "needs_me", "urgent": false, "presets": ["everything"], "copy": "soon"}, {"id": "client_requests", "name": "Client requests", "note": "Requests and questions from clients.", "group": "needs_me", "urgent": false, "presets": ["everything"], "copy": "soon"}, {"id": "card_changes", "name": "Card comments and changes asked", "note": "Comments on your cards and changes someone asked for.", "group": "needs_me", "urgent": false, "presets": ["everything"], "copy": "soon"}, {"id": "tasks_late", "name": "Tasks late or due today", "note": "Your tasks that are late or due today.", "group": "needs_me", "urgent": false, "presets": ["everything"], "copy": "soon"}, {"id": "war_room", "name": "War Room check-in waiting", "note": "A sale check-in that waits on Approve.", "group": "needs_me", "urgent": false, "presets": ["everything"], "copy": "soon"}, {"id": "morning_brief", "name": "Morning brief", "note": "One short message each morning with what needs you.", "group": "brief", "urgent": false, "presets": ["urgent_brief", "everything"], "copy": "now"}], "presets": [{"id": "only_urgent", "name": "Only urgent", "sub": "Money at risk or something broken."}, {"id": "urgent_brief", "name": "Only urgent + morning brief", "sub": "The same, plus one short morning brief."}, {"id": "everything", "name": "Everything that needs me", "sub": "Every row in your bell, the moment it lands."}, {"id": "custom", "name": "Custom", "sub": "Shown only when it is the state; not tappable."}], "channels": [{"id": "in_app", "name": "@@INAPP@@", "always": true, "ready": true, "note": null}, {"id": "slack_dm", "name": "Slack DM", "ready": true, "note": null}, {"id": "email", "name": "Email", "ready": false, "note": "Saved. Email starts when the product mailbox is set up."}, {"id": "push", "name": "Phone", "ready": false, "note": "Coming soon"}], "copies_on": false};
const CLIENT_CATALOG = {"audience": "client", "types": [{"id": "client_approval_due", "name": "An approval is due soon", "note": "Something waiting on your yes has a deadline today or is already late.", "group": "urgent", "urgent": true, "presets": ["only_urgent", "urgent_brief", "everything"], "copy": "soon"}, {"id": "client_waiting", "name": "Waiting on your approval", "note": "New ads to review and requests that need your yes.", "group": "needs_me", "urgent": false, "presets": ["everything"], "copy": "soon"}, {"id": "client_replies", "name": "Replies from your team", "note": "Answers to your requests and your comments.", "group": "needs_me", "urgent": false, "presets": ["everything"], "copy": "soon"}, {"id": "client_daily", "name": "Your daily update", "note": "How your brand did yesterday, in a few lines.", "group": "brief", "urgent": false, "presets": ["urgent_brief", "everything"], "copy": "soon"}, {"id": "client_reports", "name": "A report is ready", "note": "Your weekly and monthly reports, when they are ready to read.", "group": "brief", "urgent": false, "presets": ["urgent_brief", "everything"], "copy": "soon"}], "presets": [{"id": "only_urgent", "name": "Only urgent", "sub": "Only when an approval is due soon."}, {"id": "urgent_brief", "name": "Only urgent + morning brief", "sub": "The same, plus your daily update and reports."}, {"id": "everything", "name": "Everything that needs me", "sub": "Every approval, reply and update from your team, as it comes in."}, {"id": "custom", "name": "Custom", "sub": "You changed one below. Pick a preset to reset."}], "channels": [{"id": "in_app", "name": "@@INAPP@@", "always": true, "ready": true, "note": "Always"}, {"id": "slack_dm", "name": "Slack DM", "ready": true, "note": null}, {"id": "email", "name": "Email", "ready": false, "note": "Saved. Email starts when the product mailbox is set up."}, {"id": "push", "name": "Phone", "ready": false, "note": "Coming soon"}], "copies_on": false};
const TEAM_NOTIFY = {"preset": "urgent_brief", "channels": {"slack_dm": true, "email": false, "push": false}, "types": {"spend_high": {"slack_dm": true, "email": false, "push": false}, "spend_low": {"slack_dm": true, "email": false, "push": false}, "brief_failed": {"slack_dm": true, "email": false, "push": false}, "claude_failed": {"slack_dm": true, "email": false, "push": false}, "meta_sync": {"slack_dm": true, "email": false, "push": false}, "outage": {"slack_dm": true, "email": false, "push": false}, "ad_calls": {"slack_dm": false, "email": false, "push": false}, "client_send": {"slack_dm": false, "email": false, "push": false}, "review": {"slack_dm": false, "email": false, "push": false}, "client_requests": {"slack_dm": false, "email": false, "push": false}, "card_changes": {"slack_dm": false, "email": false, "push": false}, "tasks_late": {"slack_dm": false, "email": false, "push": false}, "war_room": {"slack_dm": false, "email": false, "push": false}, "morning_brief": {"slack_dm": true, "email": false, "push": false}}};
const CLIENT_NOTIFY = {"preset": "urgent_brief", "channels": {"slack_dm": false, "email": false, "push": false}, "types": {"client_approval_due": {"slack_dm": false, "email": false, "push": false}, "client_waiting": {"slack_dm": false, "email": false, "push": false}, "client_replies": {"slack_dm": false, "email": false, "push": false}, "client_daily": {"slack_dm": false, "email": false, "push": false}, "client_reports": {"slack_dm": false, "email": false, "push": false}}};
const fill = cat => JSON.parse(JSON.stringify(cat).split('@@INAPP@@').join(IN_APP));
const copy = v => JSON.parse(JSON.stringify(v));

const KEY = 'lx6_sample_profile';
const load = () => { try { const v = JSON.parse(sessionStorage.getItem(KEY) || 'null'); return v && v.team && v.client && v.prefs ? v : null; } catch { return null; } };
const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
let S = null;
const state = () => S || (S = load()) || (S = {
  team: { ok: true, email: 'sam@example.com', notify: copy(TEAM_NOTIFY), catalog: fill(TEAM_CATALOG) },
  client: { ok: true, email: 'pat@example.com', notify: copy(CLIENT_NOTIFY), catalog: fill(CLIENT_CATALOG), brands: [{ id: 'brand_northlake_golf', name: 'Northlake Golf' }] },
  prefs: { morning_dm: true, nudge: {}, home_tiles: [] },
  automations: { power: false, can_power: true },
});
/** Tests: start again. offPreset: true serves a catalog that lists a real Off preset (PR 387). */
export function resetProfileSample({ offPreset = false } = {}) {
  S = null;
  try { sessionStorage.removeItem(KEY); } catch {}
  if (offPreset) for (const k of ['team', 'client']) state()[k].catalog.presets.splice(3, 0, { id: 'off', name: 'Off', sub: 'Nothing leaves the app.' });
  return state();
}

export const sampleDelivery = ({ client = false } = {}) => copy(state()[client ? 'client' : 'team']);
export const samplePrefs = () => ({ prefs: copy(state().prefs) });
export const sampleAutomations = () => copy(state().automations);

/** The sample side of a write. -> the answer the worker would give. */
export function sampleApply(name, body = {}, { client = false } = {}) {
  const st = state();
  if (name === 'me.prefs') {
    Object.assign(st.prefs, body.morning_dm != null ? { morning_dm: !!body.morning_dm } : {});
    /* nudge keys merge one at a time, a state of null removes one (worker prefs.js updatePrefs); the bell's Hide for today */
    if (body.nudge && typeof body.nudge === 'object') {
      const n = st.prefs.nudge || (st.prefs.nudge = {});
      for (const [k, v] of Object.entries(body.nudge)) { if (!v || v.state == null) delete n[k]; else n[k] = { state: v.state, until: +v.until || Date.now() + 864e5 }; }
    }
    keep(); return { ok: true, prefs: copy(st.prefs) };
  }
  if (name === 'me.delivery') {
    const d = st[client ? 'client' : 'team'], types = d.catalog.types, n = (body && body.notify) || {};
    let cur = normalNotify(d.notify, types);
    if (n.preset === 'off') cur = applyChannels(cur, types, Object.fromEntries(CHANNELS.map(c => [c, false])));
    else if (n.preset && n.preset !== 'custom') cur = applyPreset(cur, types, n.preset);
    if (n.channels) cur = applyChannels(cur, types, n.channels);
    if (n.preset === 'custom' && n.types) cur = { preset: 'custom', channels: cur.channels, types: { ...cur.types, ...n.types } };
    d.notify = cur;
    keep();
    return { ok: true, notify: copy(cur), catalog: copy(d.catalog) };
  }
  return { ok: true, sample: true };
}
