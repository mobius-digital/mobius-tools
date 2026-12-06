/**
 * New client (2026-10-02). Cole: "all I need to do in Locus is create a new client
 * and it does all of my tedious steps for me."
 *
 * One row per new client in p_newclient. The screen in Locus (profit/newclient.js)
 * creates the row, then asks for each step in turn, so every step shows its own
 * result and can be retried on its own:
 *   asana    project from "MD - Template 2026 v2", the picked team added, the old
 *            checklist replaced by the few things a person still does
 *   onboard  the onboarding link, website + contact saved as pre-fill. Since phase 3 of the
 *            brand-first rebuild (2026-10-08) the brand is created when the client is
 *            (p_newclient.act_id = its brand id from the start), so the link files under the
 *            brand. Rows from before that carry pending_act = asana_<project> until adopted.
 *   drive    a client folder: Agreements (Cole + client) and From the client
 *   slack    two PRIVATE channels (<brand> and <brand>-internal), only the picked team
 *   frame    a Frame project for asset review (frame.js)
 *   summary  one post in the internal channel with every link, and #mobius-newbiz (never money)
 *   email, stripe, contract   only when Cole presses Send on each. The welcome email goes
 *            first and also sends the client's Asana invite and Drive shares (stepInvite).
 * Ledger and the website pre-fill are run by the browser and show in the same list.
 *
 * A step that needs a permission we do not have yet FAILS WITH THE REASON and says
 * what to do by hand. It never pretends.
 *
 * Nothing reaches the client until Cole presses Send. The Slack welcome posts as Cole a
 * minute after the client joins their channel.
 *
 * ONBOARDING v2 (2026-11-26, onboard.js): a run made by the new New client screen carries steps_json.v = 2. It has no
 * Asana, no Drive and no voice interview; its steps are link (the Get started token, made here, no Asana), email,
 * contract, stripe (the FIRST INVOICE: a one off invoice, the subscription is made only when it is paid, on the day it
 * was paid), slack (channels and team only), slackInvite (the Slack Connect invite, AFTER the welcome email), frame,
 * ledger (server side) and summary. The hourly tick never posts Slack buttons, form pings or Shopify heads ups for a v2
 * run (the team's lines live in Locus: My day and the bell).
 *
 * steps_json is written ONE KEY AT A TIME (setStep): the screen, the hourly pass and the
 * Stripe / Calendly / Slack webhooks all write it, and a whole-object write from a stale
 * copy would undo another writer's key.
 */
import { asana, asanaAll, googleToken, setDrive, PENDING, onboardAsanaTick } from './asana-brand.js';
import { sendContract, contractDefaults, contractHtml, ensureContractTable, aiEdit, aiAmend, sendAmendment } from './contract.js';
import { frameProject, frameStatus } from './frame.js';
import { sendMail as sendMailAs, testRecipient } from './mail.js';
import { senderToken } from './sender.js';
import { ensureCalendlyHook } from './calendly.js';
/* Every onboarding email comes from the onboarding_email sender (Agency settings > Sending and notifications). */
const sendMail = (env, to, subject, text, o) => sendMailAs(env, to, subject, text, { kind: 'onboarding_email', ...(o || {}) });
import { createBrand, addConnection, resolveBrandId, setTripleWhale } from './brands.js';
import { todaysCard } from './morningcard.js';
import { laneBlocks, fyi } from './lane.js';
/* 2026-10-13: a ping about a brand that already has today's morning card goes in the card's thread. */
const inThread = async (env, ch) => { const c = await todaysCard(env, ch).catch(() => null); return c ? { thread_ts: c.ts } : {}; };
/* 2026-11-09 (the lane format, lane.js): a team ask about a new client, OPS lane, in the internal channel (under today's card). */
async function laneInternal(env, r, msg) {
  const m = laneBlocks({ lane: 'OPS', brand: r.name, ...msg });
  /* 2026-11-26 (the house style): the header and the summary, then the extra blocks (the client's own words, quoted as
     before), then the gray line and the buttons. */
  const tail = m.blocks.filter(b => b.type === 'context' || b.type === 'actions'), top = m.blocks.filter(b => !tail.includes(b));
  return slack(env.SLACK_BOT_TOKEN, 'chat.postMessage', { ...(await inThread(env, r.slack_internal)), channel: r.slack_internal, unfurl_links: false, text: m.text, blocks: [...top, ...(msg.extra || []), ...tail] });
}
const firstId = async (env, list) => Object.values(await slackIds(env, list).catch(() => ({})))[0] || 'Cole';

let F = (...a) => fetch(...a);
export function useFetch(f) { F = f; }

const TEMPLATE = '1218874412343799';            // MD - Template 2026 v2
const DRIVE_TEMPLATE = '1rPYv4HRCpDEny66Ux-gIFmkOqSuurgYF';   // "# Client Template Folder": new folders go beside it
const OWNER = 'cole@go-mobius-digital.com';
const ONBOARD_FORM = 'https://tools.go-mobius-digital.com/onboard/?t=';
const CALENDLY = 'https://calendly.com/mobius-digital/strategy-session';
const ONBOARD_V5 = 'https://locus.go-mobius-digital.com/profit/v5/';
export const STEPS = ['asana', 'onboard', 'drive', 'slack', 'frame', 'stripe', 'contract', 'email', 'summary'];
const NEWBIZ = 'C0BV9L8NV33';   // #mobius-newbiz (private), 2026-09-05
const ROLE_LABEL = { strategist: 'creative strategist', buyer: 'media buyer', editor: 'video editor', designer: 'graphic designer' };
/* A role can hold several people: "a@x, b@y". */
const roleList = v => String(v || '').split(/[,\s]+/).map(x => x.trim().toLowerCase()).filter(emailOk);
const teamList = team => [...new Set(['strategist', 'buyer', 'editor', 'designer'].flatMap(k => roleList(team[k])))];

const safeJson = (s, fb) => { try { return s ? JSON.parse(s) : fb; } catch { return fb; } };
/** A v2 (onboarding) run: the new New client flow. */
export const isV2 = r => safeJson(r?.steps_json, {}).v === 2;
const rid = () => crypto.randomUUID().replace(/-/g, '').slice(0, 16);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const slugOf = name => String(name || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
const emailOk = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s || '');
const firstName = s => String(s || '').trim().split(/\s+/)[0] || 'there';

let tabled = false;
export async function ensureTable(env) {
  if (tabled) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS p_newclient (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, website TEXT, contact_name TEXT, contact_email TEXT,
    retainer REAL, start_date TEXT, team_json TEXT NOT NULL DEFAULT '{}', steps_json TEXT NOT NULL DEFAULT '{}',
    pending_act TEXT, act_id TEXT, asana_project TEXT, asana_url TEXT, token TEXT, drive_url TEXT,
    slack_internal TEXT, slack_client TEXT, slug TEXT,
    created_by TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')))`).run();
  tabled = true;
}
export const getRun = (env, id) => env.DB.prepare(`SELECT * FROM p_newclient WHERE id = ?1`).bind(id).first();
export async function patchRun(env, id, cols) {
  const keys = Object.keys(cols);
  if (!keys.length) return;
  await env.DB.prepare(`UPDATE p_newclient SET ${keys.map((k, i) => `${k} = ?${i + 2}`).join(', ')}, updated_at = datetime('now') WHERE id = ?1`).bind(id, ...keys.map(k => cols[k])).run();
}
/** Writes one key of steps_json in place (undefined removes it). */
export async function setStep(env, id, key, val) {
  if (val === undefined) await env.DB.prepare(`UPDATE p_newclient SET steps_json = json_remove(steps_json, '$.' || ?2), updated_at = datetime('now') WHERE id = ?1`).bind(id, key).run();
  else await env.DB.prepare(`UPDATE p_newclient SET steps_json = json_set(steps_json, '$.' || ?2, json(?3)), updated_at = datetime('now') WHERE id = ?1`).bind(id, key, JSON.stringify(val)).run();
}
const view = r => r && ({
  id: r.id, name: r.name, website: r.website, contact_name: r.contact_name, contact_email: r.contact_email,
  retainer: r.retainer, start_date: r.start_date, team: safeJson(r.team_json, {}), steps: safeJson(r.steps_json, {}),
  pending_act: r.pending_act, act_id: r.act_id, asana_url: r.asana_url, drive_url: r.drive_url,
  onboard_url: r.token ? ONBOARD_FORM + r.token : null, slug: r.slug, created_at: r.created_at,
});

/* ---------------- Asana ---------------- */
async function workspace(env) {
  const me = await asana(env, '/users/me?opt_fields=name,email,workspaces.name');
  const ws = me.workspaces?.find(w => /mobius/i.test(w.name)) || me.workspaces?.[0];
  if (!ws) throw new Error('The Asana token has no workspace.');
  return { ws, me };
}
/* Who can be put on a client. Asana emails (Noma and Ravo are on personal addresses).
   Override with the setting `newClientTeam` = [{name, email, slack}] when the team changes. */
const ROSTER = [
  { name: 'Ahsan', email: 'ahsan@go-mobius-digital.com' },
  { name: 'Noma', email: 'molifenomaqhawe36@gmail.com' },
  { name: 'Ravo', email: 'schubertchannel123@gmail.com' },
  { name: 'William', email: 'william@go-mobius-digital.com' },
  { name: 'Cole', email: OWNER },
];
export async function roster(env) {
  const r = await env.DB.prepare(`SELECT value FROM settings WHERE key = 'newClientTeam'`).first().catch(() => null);
  const list = safeJson(r?.value, null);
  return Array.isArray(list) && list.length ? list : ROSTER;
}
async function teamList_(env) {
  const { ws } = await workspace(env);
  const users = await asanaAll(env, `/users?workspace=${ws.gid}&opt_fields=name,email`);
  return (await roster(env)).map(t => ({ name: t.name, email: t.email.toLowerCase(), gid: users.find(u => (u.email || '').toLowerCase() === t.email.toLowerCase())?.gid || null }));
}

async function stepAsana(env, r) {
  const out = { notes: [] };
  const team = safeJson(r.team_json, {});
  const { ws, me } = await workspace(env);
  let gid = r.asana_project;
  if (!gid) {
    const tpl = await asana(env, `/project_templates/${TEMPLATE}?opt_fields=name,team.gid,requested_dates.gid,requested_dates.name`);
    const day = /^\d{4}-\d{2}-\d{2}$/.test(r.start_date || '') ? r.start_date : new Date().toISOString().slice(0, 10);
    const job = await asana(env, `/project_templates/${TEMPLATE}/instantiateProject`, { method: 'POST', body: {
      name: r.name, team: tpl.team?.gid, public: false,
      ...(tpl.requested_dates?.length ? { requested_dates: tpl.requested_dates.map(d => ({ gid: d.gid, value: day })) } : {}),
    } });
    gid = job.new_project?.gid;
    for (let i = 0; i < 20; i++) {
      const j = await asana(env, `/jobs/${job.gid}?opt_fields=status,new_project.gid`);
      if (j.status === 'succeeded') { gid = j.new_project?.gid || gid; break; }
      if (j.status === 'failed') throw new Error('Asana could not make the project from the template.');
      await sleep(1500);
    }
    if (!gid) throw new Error('Asana is still making the project. Press Retry in a minute.');
    const p = await asana(env, `/projects/${gid}?opt_fields=permalink_url`);
    const filing = r.act_id || PENDING(gid);   // a client started before phase 3 has no brand yet
    await patchRun(env, r.id, { asana_project: gid, asana_url: p.permalink_url, pending_act: filing });
    r.asana_project = gid; r.asana_url = p.permalink_url; r.pending_act = filing;
  }
  /* The project is the brand's asana connection, so the onboarding pass files the link under the brand. */
  if (r.act_id) await addConnection(env, r.act_id, { kind: 'asana', external_id: gid, label: r.name, is_primary: 1, config: r.asana_url ? { url: r.asana_url } : {} })
    .catch(e => out.notes.push(`Asana project not attached to the brand: ${e.message}`));

  /* The team Cole picked, and nobody else. */
  const people = await asanaAll(env, `/users?workspace=${ws.gid}&opt_fields=name,email`);
  const gidOf = email => people.find(u => (u.email || '').toLowerCase() === String(email || '').toLowerCase())?.gid;
  const members = [...new Set([me.gid, ...teamList(team).map(gidOf)].filter(Boolean))];
  if (members.length) await asana(env, `/projects/${gid}/addMembers`, { method: 'POST', body: { members: members.join(',') } }).catch(e => out.notes.push(`Team not added: ${e.message}`));

  /* The client is invited to Asana when the welcome email goes (stepInvite): that email explains it. */

  /* Tidy the project: website in, Marketing Plan out, and the old checklist swapped
     for the few things a person still does. Done once. */
  const flags = safeJson(r.steps_json, {}).asana?.tidy;
  if (!flags) {
    const tasks = await asanaAll(env, `/projects/${gid}/tasks?opt_fields=name,notes,num_subtasks,memberships.section.name`);
    const find = re => tasks.find(t => re.test(t.name || ''));
    const web = find(/^website/i);
    if (web && r.website) await asana(env, `/tasks/${web.gid}`, { method: 'PUT', body: { notes: r.website } }).catch(() => {});
    const plan = find(/^marketing plan/i);
    if (plan) await asana(env, `/tasks/${plan.gid}`, { method: 'DELETE' }).catch(() => {});
    const research = find(/^research$/i);
    const lead = roleList(team.strategist)[0];
    if (research && gidOf(lead)) await asana(env, `/tasks/${research.gid}`, { method: 'PUT', body: { assignee: gidOf(lead), notes: 'Locus > Brand > Research > "Research this brand", once the client has sent the onboarding form. Then read the drafts and approve them before the strategy call.' } }).catch(() => {});
    const ob = tasks.find(t => /^onboarding$/i.test(t.name || '') && t.num_subtasks > 0);
    if (ob) {
      const subs = await asanaAll(env, `/tasks/${ob.gid}/subtasks?opt_fields=name`);
      for (const s of subs) await asana(env, `/tasks/${s.gid}`, { method: 'DELETE' }).catch(() => {});
      const todo = [
        ['Send the Shopify collaborator request (Locus posts the store address in the internal channel within the hour of them typing it)', me.gid],
        ['Once Locus says they shared Meta: add the media buyer to the ad account and page in Meta Business Settings', me.gid],
        ['Before the strategy call: open Locus > Brand > Client answers (the call sheet) and Brand > Research', gidOf(lead) || me.gid],
        ['After the voice interview: read the How we write draft in Locus and approve it', me.gid],
        ['Set the first month in Plan and turn the daily brief on (Locus)', me.gid],
      ];
      for (const [name, assignee] of todo) await asana(env, `/tasks/${ob.gid}/subtasks`, { method: 'POST', body: { name, assignee } }).catch(e => out.notes.push(`Checklist item not added: ${e.message}`));
      await asana(env, `/tasks/${ob.gid}`, { method: 'PUT', body: { assignee: me.gid } }).catch(() => {});
    }
    out.tidy = true;
  } else out.tidy = true;
  out.url = r.asana_url;
  out.text = 'Project made.';
  return out;
}

/* ---------------- onboarding link ---------------- */
async function stepOnboard(env, r) {
  if (!r.asana_project) throw new Error('Make the Asana project first.');
  /* The hourly pass does exactly this for any new template project: makes the link
     under the pending id, writes it on "Start here", posts it as a comment. Run it now. */
  await onboardAsanaTick(env);
  const o = await env.DB.prepare(`SELECT act_id, token, prefill_json FROM p_br_onboard WHERE asana_project = ?1`).bind(r.asana_project).first();
  if (!o) throw new Error('The project has no "Start here" task, so no onboarding link was made. Was it made from MD - Template 2026 v2?');
  const pre = { ...safeJson(o.prefill_json, {}), company: r.name, ...(r.website ? { website: r.website } : {}), ...(r.contact_name ? { contact_name: r.contact_name } : {}), ...(r.contact_email ? { contact_email: r.contact_email } : {}) };
  await env.DB.prepare(`UPDATE p_br_onboard SET prefill_json = ?2, updated_at = datetime('now') WHERE act_id = ?1`).bind(o.act_id, JSON.stringify(pre)).run();
  if (r.website) await env.DB.prepare(`INSERT INTO p_br_doc (act_id, line_id, key, data_json, status, source, updated_at) VALUES (?1, '', 'profile', json_object('website', ?2), 'approved', 'newclient', datetime('now'))
    ON CONFLICT(act_id, line_id, key) DO UPDATE SET data_json = json_set(p_br_doc.data_json, '$.website', ?2), updated_at = datetime('now')`).bind(o.act_id, r.website).run();
  await patchRun(env, r.id, { token: o.token, pending_act: o.act_id });
  return { url: ONBOARD_FORM + o.token, text: 'Onboarding link made and posted on their "Start here" task.' };
}

/* ---------------- Google Drive ---------------- */
async function gapi(env, scope, path, init = {}) {
  const tok = await googleToken(env, OWNER, scope);
  const res = await F(`https://www.googleapis.com/${path}`, { method: init.method || 'GET', headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' }, body: init.body ? JSON.stringify(init.body) : undefined });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error?.message || `Google ${res.status}`);
  return j;
}
const DRIVE = 'https://www.googleapis.com/auth/drive';
const NEEDS_DRIVE = 'Locus may only READ Google Drive today. In Google Admin (Security > API controls > Domain-wide delegation) add the scope https://www.googleapis.com/auth/drive to the Locus service account, then press Retry. Until then: copy the template folder by hand and paste its link into the "Google Drive" task in Asana.';

/* The client's Drive folder has two jobs and nothing else (Cole, 2026-10-03: Frame is for review,
   Locus for research, Asana for production; Drive keeps what none of those should hold):
     Agreements      every signed agreement and amendment, saved by Locus as a PDF the moment it is
                     signed. Cole and the client (view) only; never the team.
     From the client the files they send us that are not in their own library (raw footage, a product
                     shoot, a big brand pack). The client and the team can add; their form links it.
   Finished ads live in Frame and on the client's Your ads page. Runs again safely: missing
   subfolders are made, existing ones are kept. */
const DRIVE_FOLDERS = [['agreements', 'Agreements'], ['inbox', 'From the client']];   // 'Final ads' dropped 2026-10-03: finished ads live in Frame and on the Your ads page
async function stepDrive(env, r) {
  const team = safeJson(r.team_json, {});
  let url = r.drive_url;
  const out = { notes: [] };
  const mk = (name, parent) => gapi(env, DRIVE, 'drive/v3/files?supportsAllDrives=true&fields=id', { method: 'POST', body: { name, mimeType: 'application/vnd.google-apps.folder', ...(parent ? { parents: [parent] } : {}) } });
  if (!url) {
    let parent;
    try { parent = (await gapi(env, DRIVE, `drive/v3/files/${DRIVE_TEMPLATE}?fields=parents&supportsAllDrives=true`)).parents?.[0]; }
    catch (e) { throw new Error(/sign-in failed|unauthorized_client|access_denied/i.test(e.message) ? NEEDS_DRIVE : `Google Drive: ${e.message}`); }
    const root = await mk(r.name, parent);
    url = `https://drive.google.com/drive/folders/${root.id}`;
    await patchRun(env, r.id, { drive_url: url }); r.drive_url = url;
  }
  const rootId = (/folders\/([A-Za-z0-9_-]+)/.exec(url) || [])[1];
  /* The folders, found by name or made. */
  const kids = (await gapi(env, DRIVE, `drive/v3/files?supportsAllDrives=true&includeItemsFromAllDrives=true&fields=files(id,name)&q=${encodeURIComponent(`'${rootId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`)}`)).files || [];
  const ids = {};
  for (const [k, name] of DRIVE_FOLDERS) ids[k] = kids.find(f => f.name === name)?.id || (await mk(name, rootId)).id;
  const link = id => `https://drive.google.com/drive/folders/${id}`;
  /* Sharing runs on every pass (a Retry after a failed share must share), and is harmless to repeat.
     Drive permissions inherit downward, so nobody but Cole is on the root: each folder is shared on
     its own. The team gets From the client only. */
  const share = (id, email, role, notify) => gapi(env, DRIVE, `drive/v3/files/${id}/permissions?supportsAllDrives=true&sendNotificationEmail=${notify}`, { method: 'POST', body: { type: 'user', role, emailAddress: email } });
  const rootPerms = (await gapi(env, DRIVE, `drive/v3/files/${rootId}/permissions?supportsAllDrives=true&fields=permissions(id,emailAddress,role)`).catch(() => ({}))).permissions || [];
  for (const pm of rootPerms.filter(x => x.role !== 'owner' && x.emailAddress && x.emailAddress.toLowerCase() !== OWNER)) await gapi(env, DRIVE, `drive/v3/files/${rootId}/permissions/${pm.id}?supportsAllDrives=true`, { method: 'DELETE' }).catch(() => {});
  for (const e of teamList(team).filter(x => x !== OWNER)) for (const id of [ids.inbox]) await share(id, e, 'writer', false).catch(err => { if (!/already/i.test(err.message)) out.notes.push(`Not shared with ${e}: ${err.message}`); });
  /* The client's two folders are shared when the welcome email goes (stepInvite). A Drive that only
     worked on a Retry after the email went shares them now, or the client would never get them. */
  if (safeJson(r.steps_json, {}).email?.status === 'done' && emailOk(r.contact_email)) out.notes.push(...(await shareClientDrive(env, r, ids)).notes);
  /* Asana Client Resources > Google Drive carries the two client folders; the form links From the client. */
  if (r.asana_project) await upsertResource(env, r.asana_project, 'Google Drive', `Send us files: ${link(ids.inbox)}\nYour signed agreements: ${link(ids.agreements)}`).catch(() => {});
  if (r.pending_act) await setDrive(env, r.act_id || r.pending_act, link(ids.inbox));
  return { ...out, url, folders: ids, text: 'Folder made: Agreements (you and the client only) and From the client.' };
}

/* ---------------- Slack ---------------- */
async function slack(token, method, body, get) {
  const res = get
    ? await F(`https://slack.com/api/${method}?${new URLSearchParams(body)}`, { headers: { Authorization: `Bearer ${token}` } })
    : await F(`https://slack.com/api/${method}`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify(body) });
  return res.json().catch(() => ({ ok: false, error: 'bad_response' }));
}
/** Slack user ids for a list of emails (lookup by email, then first name via the roster). */
async function slackIds(env, emails) {
  const bot = env.SLACK_BOT_TOKEN; const out = {};
  if (!bot) return out;
  const people = await roster(env);
  let members = null;
  for (const e of emails) {
    const j = await slack(bot, 'users.lookupByEmail', { email: e }, true);
    if (j.ok) { out[e] = j.user.id; continue; }
    const who = people.find(t => t.email.toLowerCase() === e.toLowerCase());
    if (who?.slack) { out[e] = who.slack; continue; }
    members ||= ((await slack(bot, 'users.list', { limit: 500 }, true)).members || []).filter(m => !m.deleted && !m.is_bot);
    const first = (who?.name || '').toLowerCase();
    const hits = first ? members.filter(m => `${m.real_name || ''} ${m.profile?.display_name || ''}`.toLowerCase().split(/\s+/).includes(first)) : [];
    if (hits.length === 1) out[e] = hits[0].id;
  }
  return out;
}
const SLACK_HELP = 'The Slack app may not create channels yet. At api.slack.com/apps > Mobius Digital > OAuth & Permissions, add the bot scopes groups:write and conversations.connect:write (users:read.email too if it is missing), reinstall, then press Retry.';

async function stepSlack(env, r, b = {}) {
  const bot = env.SLACK_BOT_TOKEN, user = env.SLACK_USER_TOKEN;
  if (!bot) throw new Error('No SLACK_BOT_TOKEN on the worker.');
  const team = safeJson(r.team_json, {});
  const slug = r.slug || slugOf(r.name);
  const out = { notes: [] };
  const botId = (await slack(bot, 'auth.test', {})).user_id;

  /* A private channel. The bot makes it when it may; otherwise Cole's own token does,
     and the bot is invited so briefs can post there. */
  const make = async name => {
    let j = await slack(bot, 'conversations.create', { name, is_private: true });
    if (j.ok) return { id: j.channel.id, by: bot };
    if (j.error === 'name_taken') throw new Error(`A Slack channel called #${name} already exists. Rename or archive it, or change the brand's short name, then Retry.`);
    if (j.error === 'missing_scope' && user) {
      j = await slack(user, 'conversations.create', { name, is_private: true });
      if (j.ok) { if (botId) await slack(user, 'conversations.invite', { channel: j.channel.id, users: botId }); return { id: j.channel.id, by: user }; }
      if (j.error === 'name_taken') throw new Error(`A Slack channel called #${name} already exists.`);
    }
    throw new Error(j.error === 'missing_scope' ? SLACK_HELP : `Slack: ${j.error}`);
  };
  let internal = r.slack_internal ? { id: r.slack_internal, by: bot } : null;
  let client = r.slack_client ? { id: r.slack_client, by: bot } : null;
  if (!internal) { internal = await make(`${slug}-internal`); await patchRun(env, r.id, { slack_internal: internal.id, slug }); r.slack_internal = internal.id; }
  if (!client) { client = await make(slug); await patchRun(env, r.id, { slack_client: client.id, slug }); r.slack_client = client.id; }

  /* Only the people Cole picked. */
  const found = await slackIds(env, [...new Set([OWNER, ...teamList(team)])]);
  const ids = Object.values(found);
  for (const e of teamList(team)) if (!found[e]) out.notes.push(`${e} not found in Slack. Add them to both channels by hand.`);
  /* The bot may lack groups:write (then Cole's own token made the channels); invites follow the same rule. */
  const invite = async (ch, users) => {
    let j = await slack(bot, 'conversations.invite', { channel: ch.id, users });
    if (!j.ok && j.error === 'missing_scope' && user) j = await slack(user, 'conversations.invite', { channel: ch.id, users });
    return j;
  };
  for (const ch of [internal, client]) {
    if (!ids.length) break;
    let j = await invite(ch, ids.join(','));
    if (!j.ok && j.error !== 'already_in_channel') {
      /* One bad id fails the whole call: go one by one. */
      for (const id of ids) { j = await invite(ch, id); if (!j.ok && !/already_in_channel|cant_invite_self/.test(j.error)) out.notes.push(`Could not add a teammate to a channel (${j.error}).`); }
    }
  }

  /* The client, by Slack Connect, to the client channel only. A v2 run (onboarding) sends it as its own step, slackInvite,
     after the welcome email (Cole's decision 2). */
  if (emailOk(r.contact_email) && !b.noClientInvite) {
    const inv = await slackConnect(env, r, client.id);
    if (inv.ok) out.client_invited = true; else out.notes.push(inv.note);
  }
  await slack(bot, 'conversations.setPurpose', { channel: client.id, purpose: `${r.name} and Mobius Digital` }).catch(() => {});
  await slack(bot, 'conversations.setPurpose', { channel: internal.id, purpose: `${r.name}: Mobius team only. Drafts, alerts and ideas.` }).catch(() => {});
  /* The brand gets the channels now, never over one someone already chose. A client started before
     phase 3 has no brand yet: they land on it when it is adopted (adoptNewClient in asana-brand.js). */
  if (r.act_id) await env.DB.prepare(`UPDATE brands SET internal_channel = COALESCE(NULLIF(internal_channel, ''), ?2), client_channel = COALESCE(NULLIF(client_channel, ''), ?3), updated_at = datetime('now') WHERE id = ?1`).bind(await resolveBrandId(env, r.act_id), internal.id, client.id).run();
  return { ...out, text: `#${slug} and #${slug}-internal made, both private${out.client_invited ? `, ${r.contact_email} invited by Slack Connect` : ''}.` };
}

/** The Slack Connect invite to the client channel (the client's own email). */
async function slackConnect(env, r, channel) {
  const bot = env.SLACK_BOT_TOKEN, user = env.SLACK_USER_TOKEN;
  let j = await slack(bot, 'conversations.inviteShared', { channel, emails: [r.contact_email], external_limited: false });
  if (!j.ok && user && /missing_scope|not_allowed_token_type|invalid_auth/.test(j.error)) j = await slack(user, 'conversations.inviteShared', { channel, emails: [r.contact_email], external_limited: false });
  return j.ok ? { ok: true } : { ok: false, note: `Slack would not send the Slack Connect invite (${j.error}). In #${r.slug || slugOf(r.name)}: Add people > invite ${r.contact_email}.` };
}
/* v2: the Slack Connect invite, its own step, run only after the welcome email went. */
async function stepSlackInvite(env, r) {
  if (!env.SLACK_BOT_TOKEN) throw new Error('No SLACK_BOT_TOKEN on the worker.');
  if (!r.slack_client) throw new Error('Make the Slack channels first.');
  if (!emailOk(r.contact_email)) throw new Error('No client email.');
  const st = safeJson(r.steps_json, {});
  if (st.email?.status !== 'done') throw new Error('The Slack invite goes after the welcome email. Send the welcome first.');
  /* Test mode (settings mailTestTo): the Slack Connect invite is not an email, so it cannot be rewritten; it is held. */
  if (await testRecipient(env)) return { status: 'skipped', text: `Test mode: the Slack invite to ${r.contact_email} was not sent.` };
  const inv = await slackConnect(env, r, r.slack_client);
  if (!inv.ok) throw new Error(inv.note);
  return { text: `${r.contact_email} invited to the shared Slack channel.` };
}

/* ---------------- onboarding v2: the Get started link (no Asana) ----------------
   The token the client's Get started page and the agreement's signing page share. Made straight on p_br_onboard under
   the brand (Cole's decision 2: no Asana project, no "Start here" task). Website into the brand profile. */
const hex16 = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
async function stepLink(env, r) {
  const act = r.act_id;
  if (!act) throw new Error('The client has no brand yet.');
  const pre = { company: r.name, ...(r.website ? { website: r.website } : {}), ...(r.contact_name ? { contact_name: r.contact_name } : {}), ...(r.contact_email ? { contact_email: r.contact_email } : {}) };
  const have = await env.DB.prepare(`SELECT token, prefill_json FROM p_br_onboard WHERE act_id = ?1`).bind(act).first().catch(() => null);
  let token = have?.token;
  if (!token) {
    token = hex16();
    await env.DB.prepare(`INSERT INTO p_br_onboard (act_id, token, prefill_json) VALUES (?1, ?2, ?3)`).bind(act, token, JSON.stringify(pre)).run();
  } else await env.DB.prepare(`UPDATE p_br_onboard SET prefill_json = ?2, updated_at = datetime('now') WHERE act_id = ?1`).bind(act, JSON.stringify({ ...safeJson(have.prefill_json, {}), ...pre })).run();
  if (r.website) await env.DB.prepare(`INSERT INTO p_br_doc (act_id, line_id, key, data_json, status, source, updated_at) VALUES (?1, '', 'profile', json_object('website', ?2), 'approved', 'newclient', datetime('now'))
    ON CONFLICT(act_id, line_id, key) DO UPDATE SET data_json = json_set(p_br_doc.data_json, '$.website', ?2), updated_at = datetime('now')`).bind(act, r.website).run();
  await patchRun(env, r.id, { token, pending_act: act });
  return { text: 'Get started link made.' };
}

/* ---------------- onboarding v2: Ledger, from the server ----------------
   The same body profit/newclient.js sends from the browser today, over the LEDGER binding with a minted owner session. */
const LEDGER_ORIGIN = 'https://mobius-ledger.mobius-digital.workers.dev';
async function stepLedger(env, r, b = {}) {
  if (!(r.retainer > 0)) return { status: 'skipped', text: 'Skipped: no retainer was entered.' };
  if (!env.LEDGER) throw new Error(`The LEDGER binding is missing on this worker. Add ${r.name} in Ledger > Settings by hand.`);
  if (typeof b.mintSession !== 'function') throw new Error('Ledger is not wired here.');
  const tok = (await b.mintSession(env, env.OWNER_EMAIL || OWNER)).token;
  const res = await env.LEDGER.fetch(new Request(`${LEDGER_ORIGIN}/api/client`, { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: r.name, retainer: r.retainer, active: true, billing: 'retainer' }) }));
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || `Ledger answered ${res.status}. Add ${r.name} in Ledger > Settings by hand.`);
  return { text: `Added to Ledger at $${Number(r.retainer).toLocaleString('en-US')} a month.` };
}

/* ---------------- the client's invites: right after the welcome email ----------------
   Cole (2026-10-03): the welcome email goes first because it explains everything else. So the
   Asana invite and the two Drive shares wait for it and go the moment it is sent. */
async function stepInvite(env, r) {
  const out = { notes: [] };
  if (!emailOk(r.contact_email)) throw new Error('No client email.');
  if (r.asana_project) {
    try {
      const { ws } = await workspace(env);
      await asana(env, `/workspaces/${ws.gid}/addUser`, { method: 'POST', body: { user: r.contact_email } }).catch(() => null);
      await asana(env, `/projects/${r.asana_project}/addMembers`, { method: 'POST', body: { members: r.contact_email } });
      out.asana = true;
    } catch (e) { out.notes.push(`Not invited to Asana (${e.message}). Invite ${r.contact_email} from the project's Share button.`); }
  }
  const d = await shareClientDrive(env, r, safeJson(r.steps_json, {}).drive?.folders || {});
  out.drive = d.drive; out.notes.push(...d.notes);
  return { ...out, status: 'done', at: new Date().toISOString(), text: `Invited to ${[out.asana && 'Asana', out.drive && 'their Drive folders'].filter(Boolean).join(' and ') || 'nothing yet'}.` };
}

/* The client's two folders: From the client (they add) and Agreements (they view). Google only lets a
   non-Google address in with the invite email, hence the second try with notify on. */
async function shareClientDrive(env, r, f) {
  const out = { notes: [], drive: false };
  const share = (id, role, notify) => gapi(env, DRIVE, `drive/v3/files/${id}/permissions?supportsAllDrives=true&sendNotificationEmail=${notify}`, { method: 'POST', body: { type: 'user', role, emailAddress: r.contact_email } });
  for (const [id, role] of [[f.inbox, 'writer'], [f.agreements, 'reader']].filter(([id]) => id)) {
    await share(id, role, false).catch(() => share(id, role, true)).then(() => { out.drive = true; }).catch(err => out.notes.push(`Drive not shared with the client: ${err.message}`));
  }
  return out;
}

/* ---------------- welcome email ---------------- */
function welcomeDraft(r) {
  const link = r.token ? ONBOARD_FORM + r.token : '(the onboarding link appears here once it is made)';
  const slug = r.slug || slugOf(r.name);
  const links = [
    `- Start here, your onboarding: ${link}`,
    `- Book your strategy call: ${CALENDLY}`,
    r.asana_url ? `- Your project in Asana, where you see every ad before it runs: ${r.asana_url}` : null,
    r.slack_client ? `- Our shared Slack channel, #${slug}: the invite comes from Slack. Add anyone from your team once you are in.` : null,
  ].filter(Boolean).join('\n');
  return {
    subject: `Welcome to Mobius Digital, ${firstName(r.contact_name)}`,
    body: `Hi ${firstName(r.contact_name)},

Welcome aboard. We are excited to get started on ${r.name}.

Here is everything in one place:
${links}

The onboarding link walks you through the quick admin, giving us access to each platform (every click spelled out), and a few questions about your products and customers. We filled in what we could from your website, so most of it is checking rather than typing. It saves as you go.

${(() => { /* 2026-11-16: a second brand billed and signed under another brand's setup (skip_stripe / skip_contract, or no
     retainer) must not promise an invoice or an agreement. */
  const st = safeJson(r.steps_json, {});
  const extras = [r.retainer > 0 && !st.skip_stripe ? 'the first invoice (from Stripe)' : null, !st.skip_contract ? 'our agreement to sign' : null].filter(Boolean);
  return `Over the next few minutes you will also get invites from Asana and Slack${extras.length ? `, plus ${extras.join(' and ')}` : ''}. ${extras.length ? 'All of them are' : 'Both are'} linked inside your onboarding too, so nothing gets lost.`;
})()}

Talk soon,`,
  };
}
const b64url = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const NEEDS_GMAIL = 'Locus may not send from your Gmail yet. In Google Admin (Security > API controls > Domain-wide delegation) add the scope https://www.googleapis.com/auth/gmail.send to the Locus service account, then press Send again. Until then: Copy the email and send it yourself.';

async function stepEmail(env, r, b) {
  if (!emailOk(r.contact_email)) throw new Error('No client email on this client.');
  const subject = String(b.subject || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 200);
  const body = String(b.body || '').trim();
  if (!subject || !body) throw new Error('The email needs a subject and a message.');
  if (!b.approved) throw new Error('The welcome email is only sent when you press Send on it.');
  if (safeJson(r.steps_json, {}).email?.status === 'done') throw new Error('The welcome email was already sent.');
  try { await sendMail(env, r.contact_email, subject, body, { kind: 'onboarding_email' }); }
  catch (e) { throw new Error(/sign-in failed|unauthorized_client|access_denied|insufficient/i.test(e.message) ? NEEDS_GMAIL : e.message); }
  /* The welcome explains the invites, so they go now, not before. */
  const inv = await stepInvite(env, await getRun(env, r.id)).catch(e => ({ status: 'failed', text: e.message, notes: [] }));
  await setStep(env, r.id, 'invite', inv);
  return { text: `Sent to ${r.contact_email} from your Gmail. ${inv.text || ''}`.trim(), notes: inv.notes || [] };
}

/* ---------------- Stripe: invoice first, then autopay ----------------
   Cole's way: the first invoice goes out and work starts when it is paid; from then
   on the retainer is on autopay. One Stripe subscription does both: it is made with
   collection_method send_invoice (Stripe emails the invoice, the client pays by card
   on Stripe's page, the card is saved on the subscription), and when invoice.paid
   arrives on /stripe/webhook the subscription flips to charge_automatically. The
   webhook endpoint is made through the API the first time, so there is no dashboard
   step. Secret: STRIPE_SECRET_KEY on this worker (a restricted key with write access
   to Customers, Products, Prices, Subscriptions, Invoices and Webhook Endpoints is
   enough). Nothing is charged here; the client pays the invoice themselves. */
const STRIPE_WEBHOOK = 'https://mobius-account-health.mobius-digital.workers.dev/stripe/webhook';
const NEEDS_STRIPE = 'Stripe is not connected to Locus. Paste a key with: cd account-health/worker then npx.cmd wrangler secret put STRIPE_SECRET_KEY. Until then, send the invoice from Stripe by hand.';

function form(obj, prefix = '') {
  const out = [];
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (Array.isArray(v)) v.forEach((x, i) => out.push(typeof x === 'object' ? form(x, `${key}[${i}]`) : `${encodeURIComponent(`${key}[${i}]`)}=${encodeURIComponent(x)}`));
    else if (typeof v === 'object') out.push(form(v, key));
    else out.push(`${encodeURIComponent(key)}=${encodeURIComponent(v)}`);
  }
  return out.filter(Boolean).join('&');
}
export async function stripe(env, method, path, body, idempotencyKey) {
  /* PowerShell can prepend a BOM when a secret is pasted in; strip anything that is not a key character. */
  const key = String(env.STRIPE_SECRET_KEY || '').replace(/[^!-~]/g, '');
  if (!key) throw new Error(NEEDS_STRIPE);
  const res = await F(`https://api.stripe.com/v1/${path}`, { method, headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/x-www-form-urlencoded', 'Stripe-Version': '2024-06-20', ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}) }, body: body ? form(body) : undefined });
  const text = await res.text();
  const j = safeJson(text, {});
  if (!res.ok) throw new Error(`Stripe (${method} ${path.split('?')[0]}): ${j.error?.message || j.error?.type || `${res.status} ${text.slice(0, 300)}`}`);
  return j;
}
/** The webhook that flips a paid subscription to autopay. Made once; the signing
 *  secret lives in settings.stripeWebhook. */
/* 2026-11-26: the endpoint also hears invoice.created, so a v2 subscription's invoice can be held (never two in a month,
   none while one is unpaid). An endpoint made before that is updated once and `events` stored. */
const HOOK_EVENTS = ['invoice.paid', 'invoice.created'];
async function ensureStripeWebhook(env) {
  const have = safeJson((await env.DB.prepare(`SELECT value FROM settings WHERE key = 'stripeWebhook'`).first().catch(() => null))?.value, null);
  if (have?.secret) {
    if (have.id && !HOOK_EVENTS.every(e => (have.events || ['invoice.paid']).includes(e))) {
      await stripe(env, 'POST', `webhook_endpoints/${have.id}`, { enabled_events: HOOK_EVENTS });
      const next = { ...have, events: HOOK_EVENTS };
      await env.DB.prepare(`INSERT INTO settings (key, value) VALUES ('stripeWebhook', ?1) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(JSON.stringify(next)).run();
      return next;
    }
    return have;
  }
  const w = await stripe(env, 'POST', 'webhook_endpoints', { url: STRIPE_WEBHOOK, enabled_events: HOOK_EVENTS, description: 'Locus: first retainer invoice paid, switch the subscription to autopay' });
  const row = { id: w.id, secret: w.secret, made: new Date().toISOString(), events: HOOK_EVENTS };
  await env.DB.prepare(`INSERT INTO settings (key, value) VALUES ('stripeWebhook', ?1) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(JSON.stringify(row)).run();
  return row;
}

/** One Stripe product, "Mobius Digital retainer", made once; each client gets its own price on it. */
async function stripeProduct(env) {
  const have = safeJson((await env.DB.prepare(`SELECT value FROM settings WHERE key = 'stripeProduct'`).first().catch(() => null))?.value, null);
  if (have?.id) return have.id;
  const p = await stripe(env, 'POST', 'products', { name: 'Mobius Digital retainer', description: 'Monthly marketing retainer' });
  await env.DB.prepare(`INSERT INTO settings (key, value) VALUES ('stripeProduct', ?1) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(JSON.stringify({ id: p.id })).run();
  return p.id;
}
async function stepStripe(env, r, b) {
  if (!(r.retainer > 0)) return { status: 'skipped', text: 'Skipped: no retainer was entered.' };
  if (!emailOk(r.contact_email)) throw new Error('No client email, so there is nobody to invoice.');
  const prev = safeJson(r.steps_json, {}).stripe || {};
  const amt = `$${Math.round(r.retainer).toLocaleString('en-US')}`;
  if (prev.subscription) {
    /* Already made: refresh what the invoice says. A first try that stopped after the subscription
       was made but before the invoice went out is finished here, never made twice. */
    let inv = prev.invoice ? await stripe(env, 'GET', `invoices/${prev.invoice}`) : null;
    if (inv?.status === 'draft') {
      if (!b.approved) throw new Error('The invoice is only sent when you press Send on it.');
      await stripe(env, 'POST', `invoices/${inv.id}/finalize`, { auto_advance: false }).catch(e => { if (!/already|finalized/i.test(e.message)) throw e; });
      inv = await stripe(env, 'POST', `invoices/${inv.id}/send`);
    }
    const fin = inv?.status_transitions?.finalized_at;
    const sent_at = prev.sent_at || (fin ? new Date(fin * 1000).toISOString() : prev.at);
    const url = inv?.hosted_invoice_url || prev.url;
    /* Paid, but the webhook was missed: the same autopay switch the webhook does. */
    if (inv?.status === 'paid') return { ...(await markPaid(env, r, prev.subscription, inv)), status: 'done', sent_at, url };
    return { ...prev, status: 'done', paid: false, sent_at, url, text: `Invoice sent, ${inv?.status || 'open'}. ${amt} a month.` };
  }
  if (!b.approved) throw new Error('The invoice is only sent when you press Send on it.');
  await ensureStripeWebhook(env);
  const found = await stripe(env, 'GET', `customers/search?${form({ query: `email:'${r.contact_email.replace(/'/g, '')}'`, limit: 1 })}`);
  const customer = found.data?.[0] || await stripe(env, 'POST', 'customers', { email: r.contact_email, name: r.contact_name || r.name, description: r.name, metadata: { brand: r.name, locus: r.id } });
  const sub = await stripe(env, 'POST', 'subscriptions', {
    customer: customer.id,
    items: [{ price_data: { currency: 'usd', unit_amount: Math.round(r.retainer * 100), recurring: { interval: 'month' }, product: await stripeProduct(env) } }],
    collection_method: 'send_invoice', days_until_due: 7,
    payment_settings: { save_default_payment_method: 'on_subscription' },
    description: `${r.name} monthly retainer`,
    metadata: { brand: r.name, locus: r.id, autopay: 'after first payment' },
  });
  /* Kept before anything else can fail, so Try again finishes THIS subscription instead of making a second. */
  await setStep(env, r.id, 'stripe', { status: 'failed', customer: customer.id, subscription: sub.id, invoice: sub.latest_invoice, text: 'The invoice was made in Stripe but not sent yet. Press Try again.' });
  /* A subscription's first invoice is a draft; Stripe only sends a finalized one. */
  await stripe(env, 'POST', `invoices/${sub.latest_invoice}/finalize`, { auto_advance: false }).catch(e => { if (!/already|finalized/i.test(e.message)) throw e; });
  const inv = await stripe(env, 'POST', `invoices/${sub.latest_invoice}/send`);
  return { status: 'done', customer: customer.id, subscription: sub.id, invoice: inv.id, url: inv.hosted_invoice_url, paid: false, sent_at: new Date().toISOString(),
    text: `Invoice for ${amt} sent to ${r.contact_email}. When they pay, the card is saved and the retainer bills itself every month.` };
}

/* Stripe calls this (public, signed). invoice.paid on a Locus subscription -> autopay. */
async function stripeSig(secret, body, header) {
  const parts = Object.fromEntries((header || '').split(',').map(p => p.split('=')));
  if (!parts.t || !parts.v1 || Math.abs(Date.now() / 1000 - +parts.t) > 300) return false;
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const hex = [...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(`${parts.t}.${body}`)))].map(x => x.toString(16).padStart(2, '0')).join('');
  if (hex.length !== parts.v1.length) return false;
  let d = 0; for (let i = 0; i < hex.length; i++) d |= hex.charCodeAt(i) ^ parts.v1.charCodeAt(i);
  return d === 0;
}
export async function handleStripeWebhook(request, env) {
  const body = await request.text();
  const cfg = safeJson((await env.DB.prepare(`SELECT value FROM settings WHERE key = 'stripeWebhook'`).first().catch(() => null))?.value, null);
  if (!cfg?.secret || !(await stripeSig(cfg.secret, body, request.headers.get('Stripe-Signature')))) return new Response('bad signature', { status: 400 });
  const ev = safeJson(body, {});
  return new Response(await stripeEvent(env, ev), { status: 200 });
}

/** One signed Stripe event (exported for the tests). v2 first invoices and holds first, then the old autopay switch. */
export async function stripeEvent(env, ev) {
  const inv = ev.data?.object || {};
  await ensureTable(env);
  if (ev.type === 'invoice.paid' && inv.metadata?.locus_kind === 'first' && inv.metadata?.locus) {
    const r = await getRun(env, String(inv.metadata.locus));
    if (r) await markFirstPaid(env, r, inv);
    return 'ok';
  }
  if (ev.type === 'invoice.created') return (await holdCheck(env, inv)) || 'ok';
  if (ev.type !== 'invoice.paid') return 'ignored';
  /* The endpoint sends events in the account's own API version; newer ones moved the subscription
     under parent.subscription_details. Read both (subOf), and ask Stripe (in our pinned version) if neither. */
  let subId = subOf(inv);
  if (!subId && inv.id) subId = subOf(await stripe(env, 'GET', `invoices/${inv.id}`).catch(() => null));
  if (!subId) return 'no subscription';
  const rows = (await env.DB.prepare(`SELECT * FROM p_newclient WHERE json_extract(steps_json, '$.stripe.subscription') = ?1`).bind(subId).all()).results || [];
  /* A v2 run's subscription already autopays (or emails its invoice); the old switch is only for old runs. */
  for (const r of rows) if (!isV2(r)) await markPaid(env, r, subId, inv);
  return 'ok';
}
const subOf = i => { const s = i?.subscription || i?.parent?.subscription_details?.subscription; return typeof s === 'string' ? s : s?.id; };

/* ---------------- onboarding v2 billing (Cole's decision 6) ----------------
   Billing day = the day the FIRST invoice is paid; the next invoice one month after that; never two invoices in the same
   month; no new invoice while one is unpaid. Only runs with steps_json.v = 2 and subscriptions with metadata
   locus_v = '2' are ever touched: old runs, old subscriptions and every existing client's invoices are not.
   NOT tested against a real Stripe account (mocked only): whether the card used on Stripe's hosted invoice page is saved
   on the customer, whether a future billing_cycle_anchor with proration_behavior none makes no invoice until the anchor,
   whether invoice.created arrives before Stripe finalizes the draft (about an hour), the endpoint update, idempotent
   replays. Needs a Stripe test account. */
/** The first second of this calendar month in Central, as unix seconds. */
export function centralMonthStart(nowSec = Math.floor(Date.now() / 1000)) {
  const [y, m] = ymdIn(nowSec).split('-').map(Number);
  for (const h of [5, 6, 4, 7]) {
    const t = Date.UTC(y, m - 1, 1, h) / 1000;
    const hh = Number(new Intl.DateTimeFormat('en-US', { timeZone: BILL_TZ, hour: 'numeric', hourCycle: 'h23' }).format(new Date(t * 1000)));
    if (hh === 0 && ymdIn(t) === `${y}-${String(m).padStart(2, '0')}-01`) return t;
  }
  return Date.UTC(y, m - 1, 1, 6) / 1000;
}
/** The same day next month at 12:00 UTC (a 31st becomes the last day of a shorter month). */
export function nextAnchor(paidSec) {
  const [y, m, d] = ymdIn(paidSec).split('-').map(Number);
  const ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1;
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return { anchor: Date.UTC(ny, nm - 1, Math.min(d, last), 12) / 1000, day: d };
}

async function stepFirstInvoice(env, r, b) {
  if (!(r.retainer > 0)) return { status: 'skipped', text: 'No fee typed, so no invoice.' };
  const st = safeJson(r.steps_json, {});
  /* Test mode (settings mailTestTo): Stripe emails the invoice itself, so the customer is made with the test address. */
  const testTo = await testRecipient(env);
  const payer = testTo || String(st.payer || '').trim().toLowerCase() || r.contact_email;
  if (!emailOk(payer)) throw new Error('No client email, so there is nobody to invoice.');
  const prev = st.stripe || {};
  const cents = Math.round(r.retainer * 100);
  const desc = `${r.name} retainer, first month`;
  const amt = `$${Math.round(r.retainer).toLocaleString('en-US')}`;
  if (prev.mode === 'first_invoice' && prev.invoice) {
    /* Made before: finish sending it, or read where it stands ("Check if paid"). Never a second invoice. */
    let inv = await stripe(env, 'GET', `invoices/${prev.invoice}`);
    if (inv.status === 'draft') {
      if (!b.approved) throw new Error('The invoice is only sent when you press Send on it.');
      /* The first try may have stopped between making the invoice and adding its line. An empty draft finalizes to a
         zero total, which Stripe settles as PAID: so the line goes on (same idempotency key) before anything else. */
      if (!(Number(inv.amount_due) === cents && (inv.lines?.data || []).length)) {
        await stripe(env, 'POST', 'invoiceitems', { customer: inv.customer || prev.customer, invoice: inv.id, amount: cents, currency: 'usd', description: desc }, `locus-item-${r.id}`);
        inv = await stripe(env, 'GET', `invoices/${inv.id}`);
        if (Number(inv.amount_due) !== cents) throw new Error(`The invoice in Stripe is for $${Number(inv.amount_due || 0) / 100}, not ${amt}, so it was not sent. Fix it in Stripe, then press Try again.`);
      }
      await stripe(env, 'POST', `invoices/${inv.id}/finalize`, { auto_advance: false }).catch(e => { if (!/already|finalized/i.test(e.message)) throw e; });
      inv = await stripe(env, 'POST', `invoices/${inv.id}/send`);
    }
    if (inv.status === 'paid') {
      const paid = await markFirstPaid(env, r, inv);
      if (!paid) throw new Error(`Stripe shows this invoice as paid, but not for the full ${amt}. Check it in Stripe; nothing was started.`);
      return { ...paid, status: 'done' };
    }
    return { ...prev, status: 'done', paid: false, url: inv.hosted_invoice_url || prev.url, sent_at: prev.sent_at || new Date().toISOString(), text: `First invoice sent, ${inv.status || 'open'}. ${amt}.` };
  }
  if (!b.approved) throw new Error('The invoice is only sent when you press Send on it.');
  await ensureStripeWebhook(env);
  const found = await stripe(env, 'GET', `customers/search?${form({ query: `email:'${payer.replace(/'/g, '')}'`, limit: 1 })}`);
  const customer = found.data?.[0] || await stripe(env, 'POST', 'customers', { email: payer, name: r.contact_name || r.name, description: r.name, metadata: { brand: r.name, locus: r.id } });
  /* The guards, before anything is made. */
  const open = await stripe(env, 'GET', `invoices?${form({ customer: customer.id, status: 'open', limit: 1 })}`);
  if ((open.data || []).length) throw new Error('There is already an unpaid invoice for this customer, so nothing new was made.');
  const month = await stripe(env, 'GET', `invoices?${form({ customer: customer.id, 'created[gte]': centralMonthStart(), limit: 10 })}`);
  if ((month.data || []).some(i => i.status !== 'void')) throw new Error('This customer already has an invoice this month.');
  const inv = await stripe(env, 'POST', 'invoices', { customer: customer.id, collection_method: 'send_invoice', days_until_due: 7, auto_advance: false, pending_invoice_items_behavior: 'exclude',
    description: desc, metadata: { locus: r.id, locus_kind: 'first', locus_v: '2' } }, `locus-first-${r.id}`);
  /* Kept at once, so Try again finishes THIS invoice instead of making a second. */
  await setStep(env, r.id, 'stripe', { mode: 'first_invoice', customer: customer.id, invoice: inv.id, status: 'failed', text: 'Made in Stripe, not sent yet. Press Try again.' });
  await stripe(env, 'POST', 'invoiceitems', { customer: customer.id, invoice: inv.id, amount: cents, currency: 'usd', description: desc }, `locus-item-${r.id}`);
  await stripe(env, 'POST', `invoices/${inv.id}/finalize`, { auto_advance: false }).catch(e => { if (!/already|finalized/i.test(e.message)) throw e; });
  const sent = await stripe(env, 'POST', `invoices/${inv.id}/send`);
  return { status: 'done', mode: 'first_invoice', customer: customer.id, invoice: inv.id, url: sent.hosted_invoice_url || null, sent_at: new Date().toISOString(), paid: false,
    text: `First invoice for ${amt} sent to ${payer}. When it is paid the card is saved and the retainer bills itself on that same day each month.` };
}

/** The first invoice is paid: the billing day is that day; the subscription starts one month later. Idempotent. */
export async function markFirstPaid(env, r, inv) {
  const st = safeJson((await getRun(env, r.id))?.steps_json, {}).stripe || {};
  if (st.subscription) return st;
  /* Only THIS run's first invoice, paid in full, starts billing. An empty draft settles at $0 as "paid" (a first try that
     stopped before its line), and that must never open the gate, set a billing day or skip the first month. */
  const cents = Math.round(r.retainer * 100);
  /* Paid in full: by card (amount_paid), or marked paid outside Stripe (a check or a wire), or settled with a credit or
     a coupon (status paid, nothing left to pay, and the invoice was for the whole retainer). */
  const fullyPaid = inv && (Number(inv.amount_paid) >= cents
    || (inv.status === 'paid' && (inv.paid_out_of_band === true || Number(inv.amount_remaining) === 0) && Number(inv.total ?? inv.amount_due) >= cents));
  if (!inv || !st.invoice || inv.id !== st.invoice || !fullyPaid) return null;
  const paidSec = Number(inv?.status_transitions?.paid_at) || Math.floor(Date.now() / 1000);
  const { anchor, day } = nextAnchor(paidSec);
  const customer = st.customer || (typeof inv.customer === 'string' ? inv.customer : inv.customer?.id);
  let card = null;
  const pi = typeof inv.payment_intent === 'string' ? inv.payment_intent : inv.payment_intent?.id;
  if (pi) {
    try {
      const p = await stripe(env, 'GET', `payment_intents/${pi}`);
      const pm = typeof p.payment_method === 'string' ? p.payment_method : p.payment_method?.id;
      if (pm) { await stripe(env, 'POST', `customers/${customer}`, { invoice_settings: { default_payment_method: pm } }); card = pm; }
    } catch { card = null; }
  }
  /* A subscription this run already made (a "Check if paid" and the webhook in the same second, or a retry after the
     idempotency key ran out) is reused, never made twice. */
  const mine = await stripe(env, 'GET', `subscriptions?${form({ customer, status: 'all', limit: 20 })}`).catch(() => null);
  const have = (mine?.data || []).find(x => String(x.metadata?.locus || '') === r.id && x.status !== 'canceled' && x.status !== 'incomplete_expired');
  const sub = have || await stripe(env, 'POST', 'subscriptions', {
    customer, items: [{ price_data: { currency: 'usd', unit_amount: Math.round(r.retainer * 100), recurring: { interval: 'month' }, product: await stripeProduct(env) } }],
    billing_cycle_anchor: anchor, proration_behavior: 'none', collection_method: card ? 'charge_automatically' : 'send_invoice', ...(card ? { default_payment_method: card } : { days_until_due: 7 }),
    description: `${r.name} monthly retainer`, metadata: { brand: r.name, locus: r.id, locus_v: '2' },
  }, `locus-sub-${r.id}`);
  const paid_at = new Date(paidSec * 1000).toISOString();
  const next = { ...st, status: 'done', paid: true, paid_at, subscription: sub.id, anchor: new Date(anchor * 1000).toISOString(), billing_day: day, autopay: !!card,
    text: `First invoice PAID on ${ymdIn(paidSec)}. The retainer bills on the ${dayWord(day)} each month from ${niceDate(anchor)}${card ? ', on the saved card' : ' (no card saved, so each invoice is emailed)'}.` };
  await setStep(env, r.id, 'stripe', next);
  if (!st.paid) {
    await tickForm(env, r.token, 'st_invoice');
    if (r.slack_internal && env.SLACK_BOT_TOKEN) await fyi(env, { act: r.act_id || '', lane: 'OPS', line: `${r.name} paid their first invoice. Work can start.` }).catch(() => {});
  }
  return next;
}

/** invoice.created on a v2 subscription: held as a draft when the customer has another unpaid invoice or another invoice
 *  this calendar month (Central). Stripe then never finalizes or emails it; the owner gets a line in Locus. */
async function holdCheck(env, inv) {
  if (!inv?.id || inv.status !== 'draft') return 'not a draft';
  const subId = subOf(inv);
  if (!subId) return 'no subscription';
  const sub = await stripe(env, 'GET', `subscriptions/${subId}`).catch(() => null);
  if (!sub || String(sub.metadata?.locus_v || '') !== '2') return 'not ours';
  const customer = typeof inv.customer === 'string' ? inv.customer : inv.customer?.id;
  const open = await stripe(env, 'GET', `invoices?${form({ customer, status: 'open', limit: 5 })}`);
  const month = await stripe(env, 'GET', `invoices?${form({ customer, 'created[gte]': centralMonthStart(), limit: 10 })}`);
  /* Every invoice of this customer counts EXCEPT one that clearly belongs to another run (another subscription, or
     another run's first invoice): two brands paid by the same email share one Stripe customer and must not hold each
     other, but an invoice made by hand in Stripe (no subscription, no run tag) still holds, so a month is never billed twice. */
  const runId = String(sub.metadata?.locus || '');
  const ours = i => {
    if (i.id === inv.id) return false;
    const s = subOf(i), tag = String(i.metadata?.locus || '');
    if (s && s !== subId) return false;
    if (tag && runId && tag !== runId) return false;
    return true;
  };
  const why = (open.data || []).some(ours) ? 'the last one is not paid'
    : (month.data || []).some(i => ours(i) && i.status !== 'void') ? 'there is already an invoice this month' : null;
  if (!why) return 'fine';
  await stripe(env, 'POST', `invoices/${inv.id}`, { auto_advance: false });
  const run = sub.metadata?.locus ? await getRun(env, String(sub.metadata.locus)) : null;
  if (run) {
    const st = safeJson(run.steps_json, {}).stripe || {};
    await setStep(env, run.id, 'stripe', { ...st, held: { invoice: inv.id, why, at: new Date().toISOString() } });
  }
  return 'held';
}

/** The owner's "Send it anyway" on a held invoice: finalize and send, clear the hold. */
export async function releaseHeld(env, r, invoiceId) {
  const st = safeJson(r.steps_json, {}).stripe || {};
  if (!st.held || st.held.invoice !== invoiceId) throw new Error('That invoice is not held.');
  await stripe(env, 'POST', `invoices/${invoiceId}/finalize`, { auto_advance: false }).catch(e => { if (!/already|finalized/i.test(e.message)) throw e; });
  await stripe(env, 'POST', `invoices/${invoiceId}/send`);
  const { held, ...rest } = st;
  await setStep(env, r.id, 'stripe', { ...rest, released: { invoice: invoiceId, at: new Date().toISOString() } });
  return { ok: true, text: 'Sent. Stripe emailed the invoice.' };
}

/** The first invoice is paid: switch the subscription to autopay, tick the form, tell the team.
 *  Shared by the webhook and "Check if paid", so a missed webhook loses nothing. Retries the
 *  autopay switch until it works; the team hears once. */
async function markPaid(env, r, subId, inv) {
  const st = safeJson((await getRun(env, r.id))?.steps_json, {}).stripe || {};
  if (st.autopay) return st;
  const now = new Date().toISOString();
  const paid_at = st.paid_at || now;
  let next;
  try {
    const sub = await stripe(env, 'GET', `subscriptions/${subId}`);
    let pm = null;
    if (!sub.default_payment_method && typeof inv?.payment_intent === 'string') pm = (await stripe(env, 'GET', `payment_intents/${inv.payment_intent}`).catch(() => null))?.payment_method || null;
    if (sub.collection_method !== 'charge_automatically') await stripe(env, 'POST', `subscriptions/${subId}`, { collection_method: 'charge_automatically', ...(typeof pm === 'string' ? { default_payment_method: pm } : {}) });
    next = { ...st, paid: true, paid_at, autopay: true, text: `First invoice PAID on ${paid_at.slice(0, 10)}. Retainer is on autopay.` };
  } catch (e) { next = { ...st, paid: true, paid_at, autopay: false, text: `First invoice paid, but autopay was not switched on: ${e.message}. Press Check if paid to try again, or do it in Stripe.` }; }
  await setStep(env, r.id, 'stripe', next);
  if (!st.paid) {
    await tickForm(env, r.token, 'st_invoice');
    /* 2026-11-09 (lane.js): paid with autopay on asks nobody for anything (a roundup line); autopay off is Cole's ask. */
    if (r.slack_internal && env.SLACK_BOT_TOKEN) {
      if (next.autopay) await fyi(env, { act: r.act_id || '', lane: 'OPS', line: `${r.name} paid their first invoice. The retainer is on autopay; work can start.` });
      else await laneInternal(env, r, { who: 'Cole', ask: `Switch on autopay for ${r.name} in Locus > New client`, why: 'they paid the first invoice, but autopay did not switch on' }).catch(() => {});
    }
  }
  return next;
}

/** What the setup screen shows for the agreement: the blanks to edit, or where it stands. */
async function contractState(env, r) {
  await ensureContractTable(env);
  const row = r.token ? await env.DB.prepare(`SELECT status, sent_at, signed_at, client_name, vars_json, html FROM p_contract WHERE token = ?1`).bind(r.token).first().catch(() => null) : null;
  const rv = safeJson(row?.vars_json, null);
  /* Before it is signed the text can still change: the screen gets the current text to edit from,
     and the earlier versions (what was sent when) without their full text. */
  const history = (rv?.history || []).map(h => ({ version: h.version, sent_at: h.sent_at, custom: !!h.custom, term: h.term }));
  const amendments = r.token ? ((await env.DB.prepare(`SELECT token, status, sent_at, signed_at, client_name, vars_json FROM p_contract WHERE token LIKE ?1 ORDER BY sent_at`).bind(`${r.token}a%`).all().catch(() => ({ results: [] }))).results || []).map(a => ({ n: safeJson(a.vars_json, {}).amendment, status: a.status, sent_at: a.sent_at, signed_at: a.signed_at, signed_by: a.client_name, url: `https://tools.go-mobius-digital.com/onboard/sign.html?t=${a.token}` })) : [];
  return { call: safeJson(r.steps_json, {}).call || null, amendments, defaults: contractDefaults(r), status: row?.status || null, sent_at: row?.sent_at || null, signed_at: row?.signed_at || null, signed_by: row?.client_name || null,
    vars: rv ? Object.fromEntries(Object.entries(rv).filter(([k]) => k !== 'history')) : null, html: row?.status === 'sent' ? row.html : null, version: rv?.version || (row ? 1 : null), history,
    url: r.token ? `https://tools.go-mobius-digital.com/onboard/sign.html?t=${r.token}` : null };
}

/* ---------------- summary ---------------- */
async function stepSummary(env, r) {
  if (!r.slack_internal) throw new Error('No internal channel yet. Make the Slack channels first.');
  const team = safeJson(r.team_json, {});
  const lines = [
    `*${r.name} is set up.* Here is everything in one place:`,
    r.asana_url ? `• Asana project: ${r.asana_url}` : null,
    safeJson(r.steps_json, {}).drive?.folders?.inbox ? `• Drive, From the client (the client drops big files here): https://drive.google.com/drive/folders/${safeJson(r.steps_json, {}).drive.folders.inbox}` : null,
    r.slack_client ? `• Client channel: <#${r.slack_client}>` : null,
    r.website ? `• Website: ${r.website}` : null,
    safeJson(r.steps_json, {}).frame?.url ? `• Frame project: ${safeJson(r.steps_json, {}).frame.url}` : null,
    safeJson(r.steps_json, {}).stripe?.url ? `• First invoice: ${safeJson(r.steps_json, {}).stripe.url}` : null,
    `• Team: strategist ${team.strategist || 'not picked'}, media buyer ${team.buyer || 'not picked'}, editor ${team.editor || 'not picked'}, designer ${team.designer || 'not picked'}`,
    isV2(r) ? `Their setup (sign and pay, connect, the ten questions, the photos link) is in Locus > ${r.name} > Get started. Reminders and waiting lines are on My day.`
      : `Their onboarding answers show up in Locus > Brand > ${r.name} > Client answers as they fill the form in (a call sheet builds itself). Locus posts here when they send it.`,
  ].filter(Boolean);
  const j = await slack(env.SLACK_BOT_TOKEN, 'chat.postMessage', { ...(await inThread(env, r.slack_internal)), channel: r.slack_internal, text: lines.join('\n'), unfurl_links: false });
  if (!j.ok) throw new Error(`Slack: ${j.error}`);
  /* New Biz (#mobius-newbiz, made in the 2026-09-05 Slack restructure): the news, the people, never money. */
  const ids = await slackIds(env, teamList(team));
  const who = ['strategist', 'buyer', 'editor', 'designer'].map(k => { const ps = roleList(team[k]); return ps.length ? `${ROLE_LABEL[k]}: ${ps.map(e => ids[e] ? `<@${ids[e]}>` : e).join(', ')}` : null; }).filter(Boolean).join(' · ');
  const cvars = safeJson((await env.DB.prepare(`SELECT vars_json FROM p_contract WHERE token = ?1`).bind(r.token || '').first().catch(() => null))?.vars_json, null);
  const nb = await slack(env.SLACK_BOT_TOKEN, 'chat.postMessage', { channel: NEWBIZ, unfurl_links: false, text: [`*New client: ${r.name}*${r.website ? ` (${r.website.replace(/^https?:\/\//, '')})` : ''}${r.start_date ? `, starting ${r.start_date}` : ''}.`, who ? `Team: ${who}.` : null, cvars?.term ? `Agreement: ${cvars.custom ? 'custom terms' : 'standard services'}, ${cvars.term}.` : null, `Set up in ${[r.asana_project && 'Asana', r.drive_url && 'Drive', `Slack (<#${r.slack_client}>)`, safeJson(r.steps_json, {}).frame?.url && 'Frame'].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' and $1')} by Locus.`].filter(Boolean).join('\n') });
  return { text: `Posted in the internal channel${nb.ok ? ' and #mobius-newbiz' : ''}.` };
}

/* The agreement: Cole's edits to the blanks come in b.vars; approved is the Send press. */
async function stepContract(env, r, b) {
  if (!emailOk(r.contact_email)) throw new Error('No client email, so there is nobody to send the agreement to.');
  if (!b.approved) throw new Error('The agreement is only sent when you press Send for signature.');
  const s = await sendContract(env, r, b.vars, b.ip);
  const notes = [];
  /* An AI edit can change the price in the words; Stripe still bills r.retainer. Say so when they differ. */
  if (r.retainer > 0) {
    const words = String(b.vars?.html || b.vars?.payment || '');
    const amounts = [...words.matchAll(/\$\s?([\d,]+(?:\.\d{1,2})?)/g)].map(m => Number(m[1].replace(/,/g, '')));
    if (amounts.length && !amounts.includes(Math.round(r.retainer * 100) / 100)) notes.push(`The agreement mentions ${amounts.map(a => `$${a.toLocaleString('en-US')}`).join(', ')} but the invoice is $${r.retainer.toLocaleString('en-US')} a month. If the price changed, change it in Stripe too.`);
  }
  const to = String(b.vars?.sign_email || '').trim().toLowerCase() || r.contact_email;
  return { url: s.url, hash: s.hash, signed: false, notes, sent_to: to, text: `Sent to ${to} for signature. You signed it on sending.` };
}
/** A link task under Client Resources in the client's Asana project: found by name, made if missing. */
async function upsertResource(env, projectGid, name, notes) {
  const tasks = await asanaAll(env, `/projects/${projectGid}/tasks?opt_fields=name,memberships.section.name,memberships.section.gid`);
  const re = new RegExp(`^${name}`, 'i');
  const t = tasks.find(x => re.test(x.name || ''));
  if (t) return asana(env, `/tasks/${t.gid}`, { method: 'PUT', body: { notes } });
  const sec = tasks.flatMap(x => x.memberships || []).map(m => m.section).find(s => /client resources/i.test(s?.name || ''));
  return asana(env, '/tasks', { method: 'POST', body: { name, notes, projects: [projectGid], ...(sec ? { memberships: [{ project: projectGid, section: sec.gid }] } : {}) } });
}
/* ---------------- Frame.io (V4, frame.js) ----------------
   One project per client in the Mobius workspace, the picked team as collaborators. */
async function stepFrame(env, r) {
  const team = safeJson(r.team_json, {});
  const prev = safeJson(r.steps_json, {}).frame || {};
  const emails = teamList(team).filter(x => x !== OWNER);
  const out = await frameProject(env, r.name, emails, prev);
  if (out.url && r.asana_project) await upsertResource(env, r.asana_project, 'Frame', out.url).catch(e => out.notes.push(`Asana link not written: ${e.message}`));
  return { ...out, text: 'Frame project made.' };
}
const RUN = { invite: stepInvite, asana: stepAsana, onboard: stepOnboard, drive: stepDrive, slack: stepSlack, frame: stepFrame, stripe: stepStripe, contract: stepContract, email: stepEmail, summary: stepSummary,
  link: stepLink, slackInvite: stepSlackInvite, ledger: stepLedger };
/* v2 runs bill with the first invoice (stepFirstInvoice) instead of the old subscription-first step. */
const runFn = (r, step) => (step === 'stripe' && isV2(r) ? stepFirstInvoice : RUN[step]);

/** One step, kept with the "a done step stays done" rule (the screen's /api/new-client/step and onboard.js use it). */
export async function runStep(env, runId, step, b = {}) {
  const r = await getRun(env, runId);
  if (!r) throw Object.assign(new Error('unknown client'), { status: 404 });
  const fn = runFn(r, step);
  if (!fn) throw Object.assign(new Error('unknown step'), { status: 400 });
  let res;
  try { res = { status: 'done', ...(await fn(env, r, b)) }; }
  catch (e) { res = { status: 'failed', text: e.message }; }
  /* A failed Retry or "Check if paid" must never wipe what an earlier pass made (the Stripe ids,
     the folder ids): a step that was done stays done with the error as a note. */
  const prev = safeJson((await getRun(env, r.id)).steps_json, {})[step] || {};
  const at = new Date().toISOString();
  /* Billing written by the other path while this one ran (the invoice.paid webhook during a "Check if paid") is read
     fresh and kept: the paid flag, the subscription and the billing day are never overwritten by an older copy. */
  if (step === 'stripe' && res.status !== 'failed' && prev.subscription && !res.subscription) {
    for (const k of ['paid', 'paid_at', 'subscription', 'anchor', 'billing_day', 'autopay', 'held', 'released']) { if (prev[k] === undefined) delete res[k]; else res[k] = prev[k]; }
    if (prev.text && prev.paid) res.text = prev.text;
  }
  const out = res.status !== 'failed' ? { ...res, at }
    : prev.status === 'done' ? { ...prev, notes: [`Last try failed: ${res.text}`] }
    : { ...prev, status: 'failed', text: res.text, at };
  await setStep(env, r.id, step, out);
  return out;
}

/** A new client row and its brand (the body of POST /api/new-client). Throws {status} on a bad or duplicate name. */
export async function insertRun(env, b, who) {
  await ensureTable(env);
  const bad = (m, status = 400, extra = {}) => Object.assign(new Error(m), { status, ...extra });
  const name = String(b.name || '').trim().slice(0, 80);
  if (!name) throw bad('Give the brand a name.');
  let website = String(b.website || '').trim();
  if (website && !/^https?:\/\//i.test(website)) website = 'https://' + website;
  const email = String(b.contact_email || '').trim().toLowerCase();
  if (email && !emailOk(email)) throw bad('That client email does not look right.');
  const dupe = await env.DB.prepare(`SELECT id FROM p_newclient WHERE lower(name) = lower(?1)`).bind(name).first();
  if (dupe) throw bad(`${name} was already started. Open its setup from Home (All clients), under Setting up.`, 409, { id: dupe.id });
  const id = rid();
  const t = b.team || {};
  const team = Object.fromEntries(['strategist', 'buyer', 'editor', 'designer'].map(k => [k, roleList(Array.isArray(t[k]) ? t[k].join(',') : t[k]).join(',')]));
  /* Brand-first: the client IS a brand from the first click; every step files under its id.
     A brand already in Locus with exactly this name is used instead of making a second one. */
  const same = (await env.DB.prepare(`SELECT id FROM brands WHERE lower(name) = lower(?1)`).bind(name).all()).results || [];
  const brandId = same.length === 1 ? same[0].id : (await createBrand(env, { name })).id;
  await env.DB.prepare(`INSERT INTO p_newclient (id, name, website, contact_name, contact_email, retainer, start_date, team_json, slug, created_by, act_id) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)`)
    .bind(id, name, website || null, String(b.contact_name || '').trim().slice(0, 120) || null, email || null, Number(b.retainer) || null, /^\d{4}-\d{2}-\d{2}$/.test(b.start_date || '') ? b.start_date : null, JSON.stringify(team), slugOf(b.slug || name), who || null, brandId).run();
  return getRun(env, id);
}

/* ---------------- Retainer billing day (2026-10-30) ----------------
   Moves a client's retainer subscription to a new day of the month (Yak Sports, the 2nd to the
   15th, was the first). Stripe only takes billing_cycle_anchor 'now' or 'unchanged' on an existing
   subscription, so a future day is reached with a trial that ends on it: trial_end = the next <day>
   on or after the end of the period they already paid for, proration_behavior none. The gap between
   the two is either free (nothing else happens) or charged: a one-off invoice item for the prorated
   gap, made FIRST and attached to the subscription, so it rides on the first invoice of the new day.
   Which subscription: the one the New client run made, else the one saved for the brand in
   settings.stripeSubs (an id pasted once on the card or by the Strategist is kept there). */
const BILL_TZ = 'America/Chicago';
const ymdIn = ts => new Intl.DateTimeFormat('en-CA', { timeZone: BILL_TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ts * 1000));
const isoOf = ts => ts ? new Date(ts * 1000).toISOString() : null;
const dayWord = n => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
const niceDate = ts => new Date(ts * 1000).toLocaleDateString('en-US', { timeZone: BILL_TZ, month: 'short', day: 'numeric', year: 'numeric' });
const money = (cents, cur = 'usd') => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: cur.toUpperCase() });

async function subsMap(env) {
  return safeJson((await env.DB.prepare(`SELECT value FROM settings WHERE key = 'stripeSubs'`).first().catch(() => null))?.value, {}) || {};
}
/** The brand's retainer subscription id: pasted > its New client run > saved for the brand. */
async function subFor(env, act, pasted) {
  const p = String(pasted || '').trim();
  if (p) { if (!/^sub_[A-Za-z0-9]+$/.test(p)) throw new Error('A subscription id starts with sub_ (Stripe > Customers > the client > Subscriptions).'); return p; }
  if (!act) return null;
  const run = await env.DB.prepare(`SELECT json_extract(steps_json, '$.stripe.subscription') AS s FROM p_newclient WHERE act_id = ?1 AND json_extract(steps_json, '$.stripe.subscription') IS NOT NULL ORDER BY created_at DESC LIMIT 1`).bind(act).first().catch(() => null);
  return run?.s || (await subsMap(env))[act]?.sub || null;
}

/** What the card shows: the subscription as Stripe has it now, plus its next invoice. */
export async function readBilling(env, subId) {
  const s = await stripe(env, 'GET', `subscriptions/${subId}?expand[]=customer`);
  const items = s.items?.data || [];
  const amount = items.reduce((t, it) => t + (it.price?.unit_amount || 0) * (it.quantity || 1), 0);
  const up = await stripe(env, 'GET', `invoices/upcoming?subscription=${subId}`).catch(() => null);
  const cust = typeof s.customer === 'object' && s.customer ? s.customer : { id: s.customer };
  const card = !!(s.default_payment_method || cust.invoice_settings?.default_payment_method || cust.default_source);
  const te = s.status === 'trialing' ? s.trial_end : null;
  return {
    sub: s.id, status: s.status, customer: cust.id, customer_name: cust.name || cust.email || cust.id, customer_email: cust.email || null,
    amount, currency: s.currency || 'usd', interval: items[0]?.price?.recurring?.interval || 'month',
    collection: s.collection_method, card_on_file: card,
    period_start: isoOf(s.current_period_start), period_end: isoOf(s.current_period_end), trial_end: isoOf(te),
    billing_day: +ymdIn(te || s.current_period_end).slice(8, 10),
    next_invoice: up ? { date: isoOf(up.next_payment_attempt || up.created), amount_due: up.amount_due, items: (up.lines?.data || []).map(l => ({ text: l.description, amount: l.amount })) } : null,
    schedule: s.schedule || null, cancel_at: isoOf(s.cancel_at),
    _raw: { ps: s.current_period_start, pe: s.current_period_end, te },
  };
}

/** The move, worked out without touching Stripe. start = optional 'YYYY-MM-DD' (must fall on that day). */
export function planBillingDay(info, day, gap, start) {
  day = Math.round(Number(day));
  if (!(day >= 1 && day <= 28)) throw new Error('The billing day has to be 1 to 28 (every month has those).');
  if (!['charge', 'free'].includes(gap)) throw new Error("Say whether the gap is charged ('charge') or free ('free').");
  if (info.interval !== 'month') throw new Error(`This subscription bills every ${info.interval}, not monthly. Change it in Stripe.`);
  if (['canceled', 'incomplete_expired'].includes(info.status)) throw new Error(`This subscription is ${info.status}.`);
  if (info.schedule) throw new Error('This subscription runs on a Stripe schedule, which owns its dates. Change it in Stripe.');
  if (info.cancel_at) throw new Error(`This subscription is set to cancel on ${niceDate(Date.parse(info.cancel_at) / 1000)}. Undo that in Stripe first.`);
  const now = Math.floor(Date.now() / 1000);
  /* Paid through: the end of the current period, or of a trial already running. */
  const from = Math.max(info._raw.te || info._raw.pe, now);
  const at = (yy, mm) => Date.UTC(yy, mm - 1, day, 12) / 1000;   // noon UTC = that calendar day in every US zone
  let target;
  if (start) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || +start.slice(8) !== day) throw new Error(`The start date has to be a ${dayWord(day)} (YYYY-MM-${String(day).padStart(2, '0')}).`);
    target = at(+start.slice(0, 4), +start.slice(5, 7));
    if (target <= now) throw new Error('The start date has to be in the future.');
  } else {
    /* The next <day> on or after the paid-through date. */
    const [y, m, dd] = ymdIn(from).split('-').map(Number);
    const next = () => at(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1);
    target = dd <= day ? at(y, m) : next();
    if (target <= now) target = next();
  }
  if (ymdIn(target) === ymdIn(from)) throw new Error(`It already bills on the ${dayWord(day)}: the next charge is ${niceDate(from)}.`);
  if (target - now > 730 * 86400) throw new Error('Stripe takes a new date up to two years out.');
  const gapSec = Math.max(0, target - from);
  const periodSec = Math.max(1, info._raw.pe - info._raw.ps);
  const gapDays = Math.round(gapSec / 86400);
  const gapAmount = gap === 'charge' ? Math.round(info.amount * gapSec / periodSec) : 0;
  const what = gapSec > 0 ? `${niceDate(from)} to ${niceDate(target)} (${gapDays} day${gapDays === 1 ? '' : 's'})` : '';
  return {
    day, gap, trial_end: target, target: isoOf(target), from: isoOf(from), gap_days: gapDays, gap_amount: gapAmount,
    text: `Bills on the ${dayWord(day)} from ${niceDate(target)}: ${money(info.amount, info.currency)} that day, then every ${dayWord(day)}.`
      + (gapSec <= 0 ? '' : gap === 'charge'
        ? ` The gap, ${what}, is charged: ${money(gapAmount, info.currency)} added to that first invoice.`
        : ` The gap, ${what}, is free: nothing is charged for it.`)
      + (info.collection === 'charge_automatically' && !info.card_on_file ? ' No card is saved on this customer, so that charge fails until they add one.' : ''),
  };
}

/** Does it: the gap item first (if charged), then the trial that lands the new day. b.dry = plan only. */
export async function moveBillingDay(env, act, b, by) {
  const subId = await subFor(env, act, b.sub);
  if (!subId) throw new Error('Locus does not know this brand\'s Stripe subscription yet. Paste its id (sub_...) once.');
  const info = await readBilling(env, subId);
  const plan = planBillingDay(info, b.day, b.gap, b.start);
  if (b.dry) return { info, plan, sub: subId };
  let item = null;
  if (plan.gap_amount > 0) {
    item = await stripe(env, 'POST', 'invoiceitems', {
      customer: info.customer, subscription: subId, amount: plan.gap_amount, currency: info.currency,
      description: `Retainer, ${niceDate(Date.parse(plan.from) / 1000)} to ${niceDate(plan.trial_end)} (billing moves to the ${dayWord(plan.day)})`,
      metadata: { locus: 'billing-day', act: act || '' },
    });
  }
  try {
    await stripe(env, 'POST', `subscriptions/${subId}`, { trial_end: plan.trial_end, proration_behavior: 'none', metadata: { billing_day: String(plan.day) } });
  } catch (e) {
    if (item) await stripe(env, 'DELETE', `invoiceitems/${item.id}`).catch(() => {});
    throw e;
  }
  if (act) {
    const map = await subsMap(env), prev = map[act] || {};
    map[act] = { sub: subId, customer: info.customer, history: [...(prev.history || []).slice(-9), { at: new Date().toISOString(), by: by || null, from_day: info.billing_day, to_day: plan.day, start: plan.target, gap: plan.gap, gap_amount: plan.gap_amount, item: item?.id || null }] };
    await env.DB.prepare(`INSERT INTO settings (key, value) VALUES ('stripeSubs', ?1) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(JSON.stringify(map)).run();
  }
  return { info: await readBilling(env, subId), plan, sub: subId, item: item?.id || null };
}
export const billingView = i => { if (!i) return i; const { _raw, ...rest } = i; return rest; };

/* ---------------- routes (admin) ---------------- */
export async function handleNewClient(request, env, path, json, isAdmin, who) {
  if (!path.startsWith('/api/new-client')) return null;
  if (!(await isAdmin(request, env))) return json({ error: 'unauthorized' }, 401);
  await ensureTable(env);
  const url = new URL(request.url);
  const b = request.method === 'GET' ? Object.fromEntries(url.searchParams) : await request.json().catch(() => ({}));
  try {
    if (path === '/api/new-client/team' && request.method === 'POST') {
      const list = (Array.isArray(b.team) ? b.team : []).map(t => ({ name: String(t.name || '').trim().slice(0, 60), email: String(t.email || '').trim().toLowerCase(), slack: String(t.slack || '').trim() || undefined })).filter(t => t.name && emailOk(t.email));
      if (!list.length) return json({ error: 'The team needs at least one person.' }, 400);
      await env.DB.prepare(`INSERT INTO settings (key, value) VALUES ('newClientTeam', ?1) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(JSON.stringify(list)).run();
      return json({ ok: true, team: await teamList_(env) });
    }
    if (path === '/api/new-client/options') {
      const runs = (await env.DB.prepare(`SELECT * FROM p_newclient ORDER BY created_at DESC LIMIT 30`).all()).results || [];
      let team = [], err = null;
      try { team = await teamList_(env); } catch (e) { err = e.message; }
      return json({ team, team_error: err, owner: OWNER, runs: runs.map(view), steps: STEPS, frame: (await frameStatus(env)).connected, stripe: !!(env.STRIPE_SECRET_KEY || '').trim(), stripe_key: String(env.STRIPE_SECRET_KEY || '').replace(/[^!-~]/g, '').replace(/^(.{7}).*(.{4})$/, '$1...$2') });
    }
    if (path === '/api/new-client' && request.method === 'POST') {
      try {
        const run = await insertRun(env, b, (who && await who(request, env).catch(() => null)) || null);
        return json({ ok: true, run: view(run) });
      } catch (e) { return json({ error: e.message, ...(e.id ? { id: e.id } : {}) }, e.status || 400); }
    }
    /* Retainer billing day (any brand, not only new ones): read, then move (billing-day, dry = preview). */
    /* Retainers are money: the owner only (Cole's session or the admin key), never a teammate or a client (2026-12-06). */
    if (path === '/api/new-client/billing' || path === '/api/new-client/billing-day') {
      const tok = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
      const me = who ? await who(request, env).catch(() => null) : null;
      if (!(env.ADMIN_TOKEN && tok === env.ADMIN_TOKEN) && String(me || '').toLowerCase() !== OWNER) return json({ error: 'Billing is for the owner only.' }, 403);
    }
    if (path === '/api/new-client/billing') {
      const act = b.act ? await resolveBrandId(env, String(b.act)) : null;
      const sub = await subFor(env, act, b.sub);
      if (!sub) return json({ ok: true, act, sub: null, known: false });
      const billing = billingView(await readBilling(env, sub));
      if (act && b.sub) {
        const map = await subsMap(env);
        if (map[act]?.sub !== sub) { map[act] = { ...(map[act] || {}), sub, customer: billing.customer }; await env.DB.prepare(`INSERT INTO settings (key, value) VALUES ('stripeSubs', ?1) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(JSON.stringify(map)).run(); }
      }
      return json({ ok: true, act, sub, known: true, billing });
    }
    if (path === '/api/new-client/billing-day' && request.method === 'POST') {
      const act = b.act ? await resolveBrandId(env, String(b.act)) : null;
      const by = who ? await who(request, env).catch(() => null) : null;
      try { const out = await moveBillingDay(env, act, b, by); return json({ ok: true, ...out, info: undefined, billing: billingView(out.info) }); }
      catch (e) { return json({ error: e.message }, 400); }
    }
    const r = b.id ? await getRun(env, String(b.id)) : null;
    if (!r) return json({ error: 'unknown client' }, 404);
    if (path === '/api/new-client/run') return json({ ok: true, run: view(r), welcome: welcomeDraft(r), contract: await contractState(env, r) });
    if (path === '/api/new-client/contract-preview' && request.method === 'POST') {
      const v = { ...contractDefaults(r), ...Object.fromEntries(Object.entries(b.vars || {}).filter(([, x]) => String(x || '').trim())) };
      const custom = /^<article[\s\S]*<\/article>$/.test(String(b.vars?.html || '').trim()) ? String(b.vars.html).trim() : null;
      return json({ ok: true, html: custom || contractHtml(v) });
    }
    if (path === '/api/new-client/contract-ai' && request.method === 'POST') {
      const v = { ...contractDefaults(r), ...Object.fromEntries(Object.entries(b.vars || {}).filter(([, x]) => String(x || '').trim())) };
      const base = /^<article[\s\S]*<\/article>$/.test(String(b.vars?.html || '').trim()) ? String(b.vars.html).trim() : contractHtml(v);
      try { return json({ ok: true, ...(await aiEdit(env, base, b.instruction)) }); } catch (e) { return json({ error: e.message }, 502); }
    }
    if (path === '/api/new-client/amend-draft' && request.method === 'POST') {
      const signed = await env.DB.prepare(`SELECT * FROM p_contract WHERE token = ?1`).bind(r.token || '').first();
      if (signed?.status !== 'signed') return json({ error: 'Amendments are for a signed agreement.' }, 400);
      const n = ((await env.DB.prepare(`SELECT COUNT(*) AS n FROM p_contract WHERE token LIKE ?1`).bind(`${r.token}a%`).first())?.n || 0) + 1;
      try { return json({ ok: true, n, ...(await aiAmend(env, signed, b.instruction, n, /^<article/.test(String(b.html || '')) ? b.html : null)) }); } catch (e) { return json({ error: e.message }, 502); }
    }
    if (path === '/api/new-client/amend-send' && request.method === 'POST') {
      try { const a = await sendAmendment(env, r, b.html, request.headers.get('CF-Connecting-IP') || ''); return json({ ok: true, ...a, contract: await contractState(env, r) }); }
      catch (e) { return json({ error: e.message }, 400); }
    }
    /* The browser reports the two steps it runs itself (Ledger, the website pre-fill). */
    if (path === '/api/new-client/mark' && request.method === 'POST') {
      if (!['ledger', 'prefill'].includes(b.step)) return json({ error: 'unknown step' }, 400);
      await setStep(env, r.id, b.step, { status: b.ok ? 'done' : 'failed', text: String(b.text || '').slice(0, 400), at: new Date().toISOString() });
      return json({ ok: true, run: view(await getRun(env, r.id)) });
    }
    if (path === '/api/new-client/step' && request.method === 'POST') {
      if (!runFn(r, b.step)) return json({ error: 'unknown step' }, 400);
      b.ip = request.headers.get('CF-Connecting-IP') || '';
      const step = await runStep(env, r.id, b.step, b);
      const now = await getRun(env, r.id);
      return json({ ok: step.status !== 'failed', step, run: view(now), welcome: welcomeDraft(now), contract: await contractState(env, now) });
    }
    /* Take back a welcome post (the bot's or Cole's) so the on-join one can go out fresh. */
    if (path === '/api/new-client/unwelcome' && request.method === 'POST') {
      const steps = safeJson(r.steps_json, {});
      const ts = typeof steps.slack_welcome === 'string' ? steps.slack_welcome : steps.slack_welcome?.ts;
      if (ts && r.slack_client) for (const tok of [env.SLACK_BOT_TOKEN, env.SLACK_USER_TOKEN].filter(Boolean)) {
        await slack(tok, 'pins.remove', { channel: r.slack_client, timestamp: ts }).catch(() => {});
        const d = await slack(tok, 'chat.delete', { channel: r.slack_client, ts });
        if (d.ok) break;
      }
      await setStep(env, r.id, 'slack_welcome', undefined);
      return json({ ok: true });
    }
    if (path === '/api/new-client/remove' && request.method === 'POST') {
      /* Forgets the row. Nothing made in Asana, Drive or Slack is deleted; an UNPAID Stripe
         subscription is canceled so a removed client is never invoiced again. Stripe is asked
         first: a client who paid since the last look is never canceled. */
      const st = safeJson(r.steps_json, {}).stripe;
      /* v2: the first invoice (no subscription yet). An unpaid one is voided; a paid one is never touched. */
      if (isV2(r) && st?.mode === 'first_invoice' && st.invoice && !st.paid) {
        const inv = await stripe(env, 'GET', `invoices/${st.invoice}`).catch(() => null);
        if (!inv) return json({ error: 'Could not check the invoice in Stripe, so nothing was removed. Try again in a minute.' }, 502);
        if (inv.status === 'open') await stripe(env, 'POST', `invoices/${st.invoice}/void`).catch(() => {});
        else if (inv.status === 'draft') await stripe(env, 'DELETE', `invoices/${st.invoice}`).catch(() => {});
      }
      if (st?.subscription && !st.paid) {
        const inv = st.invoice ? await stripe(env, 'GET', `invoices/${st.invoice}`).catch(() => null) : { status: 'none' };
        if (!inv) return json({ error: 'Could not check the invoice in Stripe, so nothing was removed. Try again in a minute.' }, 502);
        if (inv.status !== 'paid') {
          await stripe(env, 'DELETE', `subscriptions/${st.subscription}`).catch(() => {});
          if (inv.status === 'open') await stripe(env, 'POST', `invoices/${st.invoice}/void`).catch(() => {});
        }
      }
      /* Logins come off only while setup is still open: removing a finished client from this list must never lock a
         paying client out (their logins are then managed in Clients). */
      const ob = r.act_id ? await env.DB.prepare(`SELECT finished_at FROM p_onboard WHERE act_id = ?1 AND run_id = ?2`).bind(r.act_id, r.id).first().catch(() => null) : null;
      const setupOpen = !ob || !ob.finished_at;
      await env.DB.prepare(`DELETE FROM p_newclient WHERE id = ?1`).bind(r.id).run();
      /* The onboarding checklist goes with it (onboard.js p_onboard): no more reminders, team lines or Get started gate
         for a client Cole removed. Only this run's row; the table may not exist yet. */
      if (r.act_id) await env.DB.prepare(`DELETE FROM p_onboard WHERE act_id = ?1 AND run_id = ?2`).bind(r.act_id, r.id).run().catch(() => {});
      /* v2: Send made the client login itself (and any colleague a step was handed to). With the checklist gone nothing
         would hold them on Get started, so the brand comes off every client login, the same way POST
         /api/clients/remove takes a brand away; a login left with no brand goes (its invite link with it). */
      let logins = 0;
      if (isV2(r) && r.act_id && setupOpen) logins = await dropBrandFromClients(env, r.act_id);
      return json({ ok: true, logins_removed: logins });
    }
    return json({ error: 'not found' }, 404);
  } catch (e) { return json({ error: e.message }, e.status && e.status !== 401 ? e.status : 500); }
}

/** Take one brand off every client login (settings.clientUsers); a login left with no brand is removed. Returns how
 *  many logins changed. */
async function dropBrandFromClients(env, act) {
  const row = await env.DB.prepare(`SELECT value FROM settings WHERE key = 'clientUsers'`).first().catch(() => null);
  const users = safeJson(row?.value, {}) || {};
  let n = 0;
  for (const [e, u] of Object.entries(users)) {
    if (!u || typeof u !== 'object' || !Array.isArray(u.brands) || !u.brands.includes(act)) continue;
    u.brands = u.brands.filter(b => b !== act);
    if (!u.brands.length) delete users[e];
    n++;
  }
  if (n) await env.DB.prepare(`INSERT INTO settings (key, value) VALUES ('clientUsers', ?1) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(JSON.stringify(users)).run();
  return n;
}

/** The client's Your ads page: the same stable token as their report archive (worker.js reportToken). */
async function yourAdsUrl(env, act) {
  const row = await env.DB.prepare(`SELECT value FROM settings WHERE key = 'reportTokens'`).first().catch(() => null);
  const tokens = safeJson(row?.value, {});
  let tok = Object.keys(tokens).find(k => tokens[k].act_id === act);
  if (!tok) {
    tok = crypto.randomUUID().replace(/-/g, '');
    tokens[tok] = { act_id: act, created: new Date().toISOString() };
    await env.DB.prepare(`INSERT INTO settings (key, value) VALUES ('reportTokens', ?1) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(JSON.stringify(tokens)).run();
  }
  return `https://locus.go-mobius-digital.com/yourads/?t=${tok}`;
}

/* Ticks a box on the client's onboarding form that Locus already knows the answer to, so the
   client is never asked to confirm what we can see ourselves (paid, in Slack). */
async function tickForm(env, token, field) {
  if (!token) return;
  await env.DB.prepare(`UPDATE p_br_onboard SET answers_json = json_set(answers_json, '$.' || ?2, json('true')), updated_at = datetime('now') WHERE token = ?1`).bind(token, field).run().catch(() => {});
}

/* ---------------- the client's welcome, the moment they join their channel ----------------
   Posted as Cole (SLACK_USER_TOKEN), pinned, with every link they need. Not before they are in:
   the hourly tick looks for a member of the client channel from outside the Mobius workspace. */
async function welcomeOnJoin(env, r) {
  /* Who posts the welcome = the onboarding_slack sender (sender.js): Cole's token by default, the app's when set to Locus. */
  const bot = env.SLACK_BOT_TOKEN, user = await senderToken(env, 'onboarding_slack');
  if (!bot || !user || !r.slack_client) return false;
  const ours = (await slack(bot, 'auth.test', {})).team_id;
  const mem = await slack(bot, 'conversations.members', { channel: r.slack_client, limit: 200 }, true);
  if (!mem.ok) return false;
  /* "The client joined" = a person from outside our Slack workspace who is not one of the team
     (some teammates are Slack Connect guests themselves). */
  const teamIds = new Set(Object.values(await slackIds(env, [...new Set([OWNER, ...(await roster(env)).map(t => t.email.toLowerCase())])])));
  let joined = false;
  for (const id of mem.members || []) {
    if (teamIds.has(id)) continue;
    const u = await slack(bot, 'users.info', { user: id }, true);
    if (u.ok && !u.user.is_bot && (u.user.is_stranger || (u.user.team_id && u.user.team_id !== ours))) { joined = true; break; }
  }
  if (!joined) return false;
  /* Claimed first: the join event and the hourly pass can both get here, and only one may post. */
  const claim = await env.DB.prepare(`UPDATE p_newclient SET steps_json = json_set(steps_json, '$.slack_welcome', json(?2)) WHERE id = ?1 AND json_extract(steps_json, '$.slack_welcome') IS NULL`).bind(r.id, JSON.stringify({ claimed: new Date().toISOString() })).run();
  if (!claim.meta?.changes) return false;
  const team = safeJson(r.team_json, {});
  const ids = await slackIds(env, teamList(team));
  const who = await roster(env);
  const nameOf = e => who.find(t => t.email.toLowerCase() === e)?.name || e;
  const people = ['strategist', 'buyer', 'editor', 'designer'].flatMap(k => roleList(team[k]).map(e => `• ${ids[e] ? `<@${ids[e]}>` : `*${nameOf(e)}*`}, ${ROLE_LABEL[k]}`));
  const st = safeJson(r.steps_json, {});
  const v2 = st.v === 2;
  /* v2: a client set up with no agreement or invoice (p_onboard.sign_pay 0) is never told to sign anything. */
  const onbRow = v2 && r.act_id ? await env.DB.prepare(`SELECT sign_pay, uses_agreement, uses_invoice FROM p_onboard WHERE act_id = ?1`).bind(r.act_id).first().catch(() => null) : null;
  const signLine = !onbRow ? (r.retainer > 0 ? 'Sign the agreement and pay the first invoice, if you have not already. Both are on your checklist.' : 'Sign the agreement, if you have not already. It is on your checklist.')
    : !onbRow.sign_pay ? null
    : onbRow.uses_agreement && onbRow.uses_invoice ? 'Sign the agreement and pay the first invoice, if you have not already. Both are on your checklist.'
    : onbRow.uses_agreement ? 'Sign the agreement, if you have not already. It is on your checklist.'
    : onbRow.uses_invoice ? 'Pay the first invoice, if you have not already. It is on your checklist.' : null;
  const links = v2 ? [
    `• Your setup in Locus (sign and pay, connect, ten questions, your photos link): ${ONBOARD_V5}`,
    r.act_id ? `• Every ad we run for you, newest first: ${await yourAdsUrl(env, r.act_id)}` : null,
  ].filter(Boolean) : [
    r.token ? `• Your onboarding link: ${ONBOARD_FORM}${r.token}` : null,
    r.asana_url ? `• Your Asana project (every ad, before it runs): ${r.asana_url}` : null,
    st.drive?.folders?.inbox ? `• A file too big to send here (raw footage, a photo shoot): https://drive.google.com/drive/folders/${st.drive.folders.inbox}` : null,
    `• Book the strategy call: ${CALENDLY}`,
    r.act_id ? `• Every ad we run for you, newest first: ${await yourAdsUrl(env, r.act_id)}` : null,
  ].filter(Boolean);
  /* A FIXED template (Cole, 2026-10-03): the message is pinned and read for weeks, so it must never depend
     on what was paid or booked at the minute it posted. "If you have not already" covers every case. The
     only branch is whether a retainer was entered at setup, which never changes afterwards. */
  const next = v2 ? [
    'Finish Get started in Locus, if you have not already. Connecting your accounts is the part that unlocks everything else.',
    signLine,
    'Then we start: research, first briefs, first ads.',
  ].filter(Boolean).map((s, i) => `${i + 1}. ${s}`) : [
    'Finish your onboarding link, if you have not already. Giving us access to Meta, Google and Shopify is the part that unlocks everything else.',
    'Book the strategy call, if you have not already. We go through your answers together.',
    r.retainer > 0 ? 'Pay the first invoice and sign the agreement, if you have not already. Both came by email.' : 'Sign the agreement, if you have not already. It came by email.',
    'Then we start: research, first briefs, first ads.',
  ].map((s, i) => `${i + 1}. ${s}`);
  const text = [`*Welcome, ${r.name}!* This channel is where we talk day to day. Say hi, ask anything, drop files, tag any of us.`, '',
    '*Your team at Mobius*', '• Cole Wetzler, founder, your main contact', ...people, '',
    '*Your links*', ...links, '',
    '*What happens next*', ...next, '',
    'Add anyone from your side to this channel any time.'].join('\n');
  const m = await slack(user, 'chat.postMessage', { channel: r.slack_client, text, unfurl_links: false });
  if (!m.ok) { await setStep(env, r.id, 'slack_welcome', undefined); return false; }
  await slack(user, 'pins.add', { channel: r.slack_client, timestamp: m.ts }).catch(() => {});
  await setStep(env, r.id, 'slack_welcome', { ts: m.ts, at: new Date().toISOString() });
  await tickForm(env, r.token, 'st_slack');
  return true;
}

/* Where the strategist reads the answers. A client with a brand (every one started since phase 3) opens
   Brand info straight on it; an older pending one has only their form. */
const LOCUS_BRAND = (act, view) => `https://locus.go-mobius-digital.com/profit/?open=brand&act=${encodeURIComponent(act)}&view=${view}`;
const answersBtn = (r, view = 'info') => r.act_id ? [{ label: view === 'research' ? 'Open Research in Locus' : 'Open their answers in Locus', url: LOCUS_BRAND(r.act_id, view) }]
  : r.token ? [{ label: 'Open their answers', url: `${ONBOARD_FORM}${r.token}` }] : [];

/* ---------------- the strategy call, booked in Calendly (calendly.js) ---------------- */
export async function onCallBooked(env, r, info) {
  const st = safeJson(r.steps_json, {});
  const when = info.start ? new Date(info.start).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago' }) + ' CT' : 'a time';
  if (info.canceled) {
    st.call = { ...(st.call || {}), canceled: new Date().toISOString() };
    await env.DB.prepare(`UPDATE p_br_onboard SET answers_json = json_remove(answers_json, '$.st_call') WHERE token = ?1`).bind(r.token || '').run().catch(() => {});
  } else {
    st.call = { start: info.start, when, join: info.join, booked: new Date().toISOString() };
    await tickForm(env, r.token, 'st_call');
    if (r.asana_project) await upsertResource(env, r.asana_project, 'Call Link', `Strategy call: ${when}${info.join ? `\n${info.join}` : ''}`).catch(() => {});
  }
  await setStep(env, r.id, 'call', st.call);
  const team = safeJson(r.team_json, {});
  /* 2026-11-09 (lane.js): a booking is the strategist's ask; a cancellation asks nobody (a roundup line). */
  if (!r.slack_internal) return;
  if (info.canceled) { await fyi(env, { act: r.act_id || '', lane: 'OPS', line: `${r.name} canceled the strategy call (${when}). Their form's "book the call" box is open again.` }); return; }
  await laneInternal(env, r, { who: await firstId(env, roleList(team.strategist)), ask: `Review ${r.name}'s answers and run Research in Locus before the strategy call`, why: `they booked it for ${when}`,
    buttons: answersBtn(r) });
}

/* ---------------- nudges: what the client has not done yet ----------------
   Invoice unpaid or agreement unsigned 3 days after it went, onboarding form not sent 5 days after the
   welcome email: Cole hears once per thing, in the internal channel, with a button that sends the reminder
   as him (Stripe re-sends its own invoice email; the other two come from his Gmail). Never automatic. */
const DAY = 864e5;
async function nudges(env) {
  const rows = (await env.DB.prepare(`SELECT n.*, o.status AS ob_status, c.status AS c_status, c.sent_at AS c_sent FROM p_newclient n
      LEFT JOIN p_br_onboard o ON o.token = n.token LEFT JOIN p_contract c ON c.token = n.token WHERE n.slack_internal IS NOT NULL AND COALESCE(json_extract(n.steps_json, '$.v'), 0) <> 2`).all().catch(() => ({ results: [] }))).results || [];
  let n = 0;
  for (const r of rows) {
    const st = safeJson(r.steps_json, {}); st.nudge ||= {};
    const due = [];
    if (st.stripe?.invoice && !st.stripe.paid && Date.now() - Date.parse(st.stripe.sent_at || st.stripe.at || 0) > 3 * DAY && !st.nudge.invoice) due.push(['invoice', 'has not paid the first invoice', 'Re-send the invoice']);
    if (r.c_status === 'sent' && Date.now() - Date.parse(r.c_sent || 0) > 3 * DAY && !st.nudge.agreement) due.push(['agreement', 'has not signed the agreement', 'Re-send the signing link']);
    if (st.email?.status === 'done' && r.ob_status !== 'submitted' && Date.now() - Date.parse(st.email.at || 0) > 5 * DAY && !st.nudge.form) due.push(['form', 'has not sent the onboarding form', 'Send them a reminder']);
    for (const [kind, what, label] of due) {
      const j = await laneInternal(env, r, { who: 'Cole', ask: `${label} to ${r.name} (it goes as you, only when you press it)`, why: `${r.name} ${what} yet`,
        buttons: [{ type: 'button', style: 'primary', text: { type: 'plain_text', text: label }, action_id: 'nc_remind', value: JSON.stringify({ id: r.id, kind }) }] });
      if (j.ok) { st.nudge[kind] = new Date().toISOString(); n++; }
    }
    if (due.length) await setStep(env, r.id, 'nudge', st.nudge);
  }
  return n;
}

export async function sendReminder(env, r, kind) {
  const st = safeJson(r.steps_json, {});
  const hi = `Hi ${firstName(r.contact_name)},`;
  if (kind === 'invoice') {
    if (!st.stripe?.invoice) throw new Error('No invoice on file.');
    await stripe(env, 'POST', `invoices/${st.stripe.invoice}/send`);
    return 'Stripe sent the invoice to them again.';
  }
  if (kind === 'agreement') {
    const signTo = (await env.DB.prepare(`SELECT client_email FROM p_contract WHERE token = ?1`).bind(r.token).first().catch(() => null))?.client_email || r.contact_email;
    await sendMail(env, signTo, `A quick reminder: our agreement is ready to sign`, `${hi}\n\nJust a reminder that our services agreement for ${r.name} is waiting for your signature. It takes a minute:\nhttps://tools.go-mobius-digital.com/onboard/sign.html?t=${r.token}\n\nThanks,`);
    return 'The signing link went to them again from your Gmail.';
  }
  if (kind === 'form') {
    await sendMail(env, r.contact_email, `Your onboarding, picking up where you left off`, `${hi}\n\nWhenever you have a few minutes, here is your onboarding link again. It saved everything you have filled in so far:\n${ONBOARD_FORM}${r.token}\n\nThe part that helps us most right now is the Access step, giving us access to Meta, Google and Shopify. Anything unclear, use the Message the team button on the page or reply here.\n\nThanks,`);
    return 'The onboarding link went to them again from your Gmail.';
  }
  throw new Error('Unknown reminder.');
}

/* Slack buttons from Locus's New client messages (nc_*), routed here by slack-router. */
export async function handleNewClientAction(env, ctx, payload) {
  const act = (payload.actions || []).find(a => /^nc_/.test(a.action_id || ''));
  if (!act || act.action_id === 'nc_open_partners') return new Response('', { status: 200 });
  const v = safeJson(act.value, {});
  const reply = (text) => payload.response_url && F(payload.response_url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ replace_original: true, text, blocks: [{ type: 'section', text: { type: 'mrkdwn', text } }] }) }).catch(() => {});
  if (act.action_id === 'nc_remind') {
    ctx.waitUntil((async () => {
      await ensureTable(env);
      const r = await getRun(env, String(v.id || ''));
      if (!r) return reply('That client is no longer in Locus.');
      try { const done = await sendReminder(env, r, v.kind); await reply(`✓ ${done}`); }
      catch (e) { await reply(`Reminder not sent: ${e.message}`); }
    })());
    return new Response('', { status: 200 });
  }
  if (act.action_id === 'nc_shopify_sent') {
    ctx.waitUntil((async () => {
      const out = await markShopifySent(env, String(v.id || ''));
      await reply(out.error ? out.error : out.how ? `✓ Collaborator request for *${out.store}* sent. ${out.name} was asked to approve it ${out.how}.` : `✓ Marked as sent, but Locus could not reach ${out.name} (not in Slack, email failed). Tell them to approve it in Shopify > Settings > Users.`);
    })());
  }
  return new Response('', { status: 200 });
}

/** "I sent the request" (Slack button or Locus's You need to do list): tell the client to approve, once. */
export async function markShopifySent(env, id) {
  await ensureTable(env);
  const r = await getRun(env, id);
  if (!r) return { error: 'That client is no longer in Locus.' };
  const st = safeJson(r.steps_json, {});
  if (st.shopify_ping?.sent) return { ok: true, already: true, store: st.shopify_ping.store, name: r.name, how: st.shopify_ping.told || '' };
  let store = st.shopify_ping?.store;
  if (!store && r.token) {
    const ans = safeJson((await env.DB.prepare(`SELECT answers_json FROM p_br_onboard WHERE token = ?1`).bind(r.token).first().catch(() => null))?.answers_json, {});
    const m = /([a-z0-9][a-z0-9-]*)\.myshopify\.com/i.exec(String(ans.shopify_url || ''));
    if (m) store = `${m[1].toLowerCase()}.myshopify.com`;
  }
  store = store || 'your store';
  const note = `We just sent the Shopify collaborator request for ${store}. Please approve it: open the email from Shopify, or in Shopify go to Settings > Users > Collaborators. It takes a few seconds and lets us work in your store without you making us an account.`;
  let how = '';
  const onbTok = await senderToken(env, 'onboarding_slack');
  if (st.slack_welcome && r.slack_client && onbTok) {
    const m = await slack(onbTok, 'chat.postMessage', { channel: r.slack_client, text: note, unfurl_links: false });
    if (m.ok) how = 'in their Slack channel';
  }
  if (!how && emailOk(r.contact_email)) { await sendMail(env, r.contact_email, `Please approve our Shopify request for ${store}`, `Hi ${firstName(r.contact_name)},\n\n${note}\n\nThanks,`).then(() => { how = 'by email'; }).catch(() => {}); }
  await setStep(env, r.id, 'shopify_ping', { at: new Date().toISOString(), ...st.shopify_ping, store, sent: new Date().toISOString(), told: how || null });
  return { ok: true, store, name: r.name, how };
}

/* Shopify has no API for a collaborator request: it is made from the Partner dashboard. So within the
   hour of the client typing their store address (the form saves as they go), Cole gets it in the internal
   channel with the request code and the clicks, once. */
async function shopifyHeadsUp(env) {
  const rows = (await env.DB.prepare(`SELECT n.*, o.answers_json FROM p_newclient n JOIN p_br_onboard o ON o.token = n.token WHERE n.slack_internal IS NOT NULL AND json_extract(n.steps_json, '$.shopify_ping') IS NULL AND COALESCE(json_extract(n.steps_json, '$.v'), 0) <> 2`).all().catch(() => ({ results: [] }))).results || [];
  let told = 0;
  for (const r of rows) {
    const ans = safeJson(r.answers_json, {});
    const m = /([a-z0-9][a-z0-9-]*)\.myshopify\.com/i.exec(String(ans.shopify_url || ''));
    if (!m) continue;
    const store = `${m[1].toLowerCase()}.myshopify.com`;
    const code = String(ans.shopify_code || '').trim();
    /* 2026-11-09 (lane.js): Cole's ask; the store, the code and the clicks stay (they are the job itself). */
    const j = await laneInternal(env, r, { who: 'Cole', ask: `Send ${r.name} the Shopify collaborator request, then press I sent the request`, why: 'they gave their store; Locus then tells them to approve it',
      extra: [
        { type: 'section', fields: [{ type: 'mrkdwn', text: `*Store*\n\`${store}\`` }, { type: 'mrkdwn', text: `*Request code*\n${code ? `\`${code}\`` : 'none needed'}` }] },
        { type: 'context', elements: [{ type: 'mrkdwn', text: 'Partner dashboard > *Stores* > *Add store* > *Request access to a store* > paste the store address' + (code ? ' and the code' : '') + ' > tick *every* permission (full access) > *Request access*.' }] },
      ],
      buttons: [
        { type: 'button', text: { type: 'plain_text', text: 'Open Shopify Partners' }, url: 'https://partners.shopify.com/organizations', action_id: 'nc_open_partners' },
        { type: 'button', style: 'primary', text: { type: 'plain_text', text: 'I sent the request' }, action_id: 'nc_shopify_sent', value: JSON.stringify({ id: r.id }) },
      ] });
    if (j.ok) { await setStep(env, r.id, 'shopify_ping', { store, at: new Date().toISOString() }); told++; }
    if (r.act_id && !isV2(r)) {   /* v2: the team's tick on Get started links the store, never a typed answer */
      const bid = await resolveBrandId(env, r.act_id);
      const has = await env.DB.prepare(`SELECT 1 FROM connections WHERE brand_id = ?1 AND kind = 'triple_whale'`).bind(bid).first().catch(() => null);
      if (!has) await setTripleWhale(env, bid, store).catch(() => {});
    }
  }
  return told;
}

/** Slack's member_joined_channel event: the welcome goes out seconds after the client joins. */
export async function welcomeOnJoinByChannel(env, channel) {
  await ensureTable(env);
  const r = await env.DB.prepare(`SELECT * FROM p_newclient WHERE slack_client = ?1 AND json_extract(steps_json, '$.slack_welcome') IS NULL`).bind(channel || '').first();
  return r ? welcomeOnJoin(env, r) : false;
}

/** On the hourly tick: welcome the client when they join Slack; tell the team when the form is sent. */
export async function newClientTick(env) {
  await ensureTable(env);
  const nudged = await nudges(env).catch(() => 0);
  await ensureCalendlyHook(env).catch(e => console.log('calendly hook: ' + e.message));
  let welcomed = 0;
  for (const r of (await env.DB.prepare(`SELECT * FROM p_newclient WHERE slack_client IS NOT NULL AND json_extract(steps_json, '$.slack_welcome') IS NULL`).all().catch(() => ({ results: [] }))).results || []) {
    if (await welcomeOnJoin(env, r).catch(() => false)) welcomed++;
  }
  const rows = (await env.DB.prepare(`SELECT n.*, o.status AS ob_status FROM p_newclient n JOIN p_br_onboard o ON o.token = n.token WHERE o.status = 'submitted' AND n.slack_internal IS NOT NULL AND COALESCE(json_extract(n.steps_json, '$.v'), 0) <> 2`).all().catch(() => ({ results: [] }))).results || [];
  let told = 0;
  for (const r of rows) {
    const steps = safeJson(r.steps_json, {});
    if (steps.form_ping) continue;
    const team = safeJson(r.team_json, {});
    /* 2026-11-09 (lane.js): the strategist's ask (Cole when none is picked). */
    const j = await laneInternal(env, r, { who: await firstId(env, roleList(team.strategist)), ask: `Press "Research this brand" for ${r.name} in Locus, then review the answers and drafts before the strategy call`,
      why: 'they sent their onboarding form', buttons: answersBtn(r, 'research') });
    if (j.ok) { await setStep(env, r.id, 'form_ping', { status: 'done', at: new Date().toISOString() }); told++; }
    /* The voice interview, where they will see it: their Slack channel (as Cole) once they are in,
       else email. Asana's "Help us find your voice" task already carries it and ticks itself on Finish. */
    if (j.ok && !steps.voice_sent) {
      const link = `https://tools.go-mobius-digital.com/onboard/voice.html?t=${r.token}`;
      const note = `Thanks for sending the onboarding form! One more thing when you have 20 minutes (after our strategy call is perfect): your voice interview.\n${link}\n\nYou talk, we ask, then you rate a few sample lines. It becomes the guide every ad and email we write for you is checked against.`;
      let how = null;
      const onbTok = await senderToken(env, 'onboarding_slack');
      if (steps.slack_welcome && r.slack_client && onbTok) { const m = await slack(onbTok, 'chat.postMessage', { channel: r.slack_client, text: note, unfurl_links: false }); if (m.ok) how = 'slack'; }
      if (!how && emailOk(r.contact_email)) await sendMail(env, r.contact_email, `One more thing: your voice interview`, `Hi ${firstName(r.contact_name)},\n\n${note}\n\nThanks,`).then(() => { how = 'email'; }).catch(() => {});
      if (how) await setStep(env, r.id, 'voice_sent', { how, at: new Date().toISOString() });
    }
    /* Their content library link goes under Client Resources > Assets in Asana. */
    const ans = safeJson((await env.DB.prepare(`SELECT answers_json FROM p_br_onboard WHERE token = ?1`).bind(r.token).first().catch(() => null))?.answers_json, {});
    if (r.asana_project && /^https?:\/\//.test(ans.content_link || '')) await upsertResource(env, r.asana_project, 'Assets', ans.content_link).catch(() => {});
  }
  const shopify = await shopifyHeadsUp(env).catch(() => 0);
  return { told, welcomed, shopify, nudged };
}
