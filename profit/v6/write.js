/* The v6 write door. The ONLY place v6 sends a write.
     WRITES   a fixed list: name -> { worker, method, path }. A name not on it is refused before any network.
              tests/readonly.mjs holds its own copy of this list, so adding a write means editing that test too
              (a reviewer sees it). Every write goes straight to an old worker (ah or profit), never the engine.
     write(name, body)   JSON body, the session token, the worker's answer back. 401 fires lx:unauthorized.
              A non 2xx answer throws ApiError(server words, status, answer). After a success the read cache is
              reset, so the next read is new (not for calls.state and calls.parse).
     setWriter(fn)       tests and sample pages: swap the door for fn(name, body, spec). In sample mode with no
              writer set, every write answers { ok: true, sample: true } and sends nothing.
   Two holds before any request (2026-12-01 audit): while the owner sees v6 as a client (config.js preview) nothing is
   sent at all, since the token is the client's; a view only teammate (session.js viewOnly) sends only its own prefs,
   bell and sign in, the same list the worker allows it (account-health VIEWER_MAY).
   No other export on purpose: there is no generic post(path). */

import { workers, token, preview, seeAsMarked } from './config.js';
import { ApiError, isSample, resetCache } from './data.js';
import { session, viewOnly } from './session.js';
import { ONE_SHOT, partSize, sendParts, cancelError, cancelled } from './uploadparts.js';

const W = (worker, method, path) => Object.freeze({ worker, method, path });
export const WRITES = Object.freeze({
  'calls.state': W('ah', 'PUT', '/api/calls/state'),
  'calls.parse': W('ah', 'POST', '/api/calls/parse'),
  /* sign in (pages/signin): public routes, no session yet */
  'auth.google': W('ah', 'POST', '/api/google-login'),
  'auth.link': W('ah', 'POST', '/api/clients/login-link'),
  'auth.redeem': W('ah', 'POST', '/api/clients/signin'),
  'auth.code': W('ah', 'POST', '/api/clients/code'),
  'auth.verify': W('ah', 'POST', '/api/clients/code/verify'),
  'calls.finish': W('ah', 'POST', '/api/calls/finish'),
  'calls.reopen': W('ah', 'POST', '/api/calls/reopen'),
  'actions.done': W('ah', 'POST', '/api/actions/done'),
  'meta.check':     W('ah', 'POST', '/api/meta/write'),          // dry run only; body always carries dry: true
  'meta.write':     W('ah', 'POST', '/api/meta/write'),
  'meta.undo':      W('ah', 'POST', '/api/meta/undo'),
  'buyer.decision': W('ah', 'POST', '/api/buyer-list/decision'),
  'buyer.state':    W('ah', 'POST', '/api/buyer-list/state'),    // fallback when decision fails, as v5
  'buyer.disagree': W('ah', 'POST', '/api/buyer-list/disagree'),
  'buyer.decide':   W('ah', 'POST', '/api/buyer-list/decide'),
  'prod.move': W('ah', 'POST', '/api/production/move'),
  'prod.field': W('ah', 'POST', '/api/production/field'),
  'prod.decide': W('ah', 'POST', '/api/production/decide'),
  'prod.comment': W('ah', 'POST', '/api/production/comment'),
  'prod.send': W('ah', 'POST', '/api/production/send'),
  'prod.share': W('ah', 'POST', '/api/production/share'),
  /* Production in the new look (board7.js): New card = the current app's pair, create the card (POST /api/production/brief
     { act, text, owner, due } -> { id, num }) then save its brief and type (POST /api/production/save { id, brief }). */
  'prod.create': W('ah', 'POST', '/api/production/brief'),
  'prod.save': W('ah', 'POST', '/api/production/save'),
  /* Production in the new look, 2026-12-02 (account-health prodwork.js): edit your own comment { comment_id, body };
     delete one { comment_id, soft: true } (a placeholder stays while replies hang under it); Mentions opened (the
     unread mark per person); and Update, a new version of an ad: the file itself as the body (RAW below), with
     { id, kind: 'version', name, ad, log: '1' } in the address. */
  'prod.commentedit': W('ah', 'POST', '/api/production/comment/edit'),
  'prod.commentdelete': W('ah', 'POST', '/api/production/comment/delete'),
  /* card v4 (2026-12-16): a reference deleted, a misfiled ad moved to Inspo and photos (kind insp) or back, a pinned note resolved */
  'prod.filedelete': W('ah', 'POST', '/api/production/file/delete'),
  'prod.filekind': W('ah', 'POST', '/api/production/file/kind'),
  'prod.fixed': W('ah', 'POST', '/api/production/fixed'),
  'prod.mentionsseen': W('ah', 'POST', '/api/production/mentions/seen'),
  /* Production board pass 2026-12-07 (prod-api.md): team alerts read, and the per-brand Frame copy switch */
  'prod.framecopy': W('ah', 'PUT', '/api/production/frame-copy'),
  'prod.upload': W('ah', 'POST', '/api/production/upload'),
  /* A video's poster frame (2026-12-13, pages/creative/posters.js): the frame as the body (RAW), { file } in the address.
     Team only on the worker. The review grids show it and load the video only when it is opened. */
  'prod.poster': W('ah', 'POST', '/api/production/poster'),
  'prod.picsave': W('ah', 'POST', '/api/production/pics/save'),
  'prod.picfile': W('ah', 'POST', '/api/production/pics/file'),
  'prod.piccheck': W('ah', 'POST', '/api/production/pics/check'),
  'prod.picstatus': W('ah', 'POST', '/api/production/pics/status'),
  'prod.picdelete': W('ah', 'POST', '/api/production/pics/delete'),
  'prod.picsend': W('ah', 'POST', '/api/production/pics/send'),
  'prod.fingerprint': W('ah', 'POST', '/api/production/pics/fingerprint'),
  'prod.picad': W('ah', 'POST', '/api/production/pics/ad'),
  /* A file over 20 MB (uploadparts.js ONE_SHOT) goes up in parts, 2026-12-06: prod.upload opens an R2 multipart upload
     (?id&kind&name&ad&type&size -> { key, uploadId }), sends each part (?id&key&uploadId&n, the bytes as the body),
     makes it whole ({ id, key, uploadId, parts, name, type, size, kind, ad, log } -> the same file row a small upload
     gets) and drops it on a cancel or a failure ({ id, key, uploadId }). Only prod.upload sends these four (PARTS). */
  'prod.upstart': W('ah', 'POST', '/api/production/upload/start'),
  'prod.uppart': W('ah', 'PUT', '/api/production/upload/part'),
  'prod.upfinish': W('ah', 'POST', '/api/production/upload/finish'),
  'prod.upabort': W('ah', 'POST', '/api/production/upload/abort'),
  'launch.prep': W('ah', 'POST', '/api/launch/batch-prep'),
  'launch.preview': W('ah', 'POST', '/api/launch/batch-preview'),
  'launch.create': W('ah', 'POST', '/api/launch/batch-create'),
  /* Creative > Library: save a reference ad (answer { item, already }) and change its note */
  /* Reports > Documents (2026-12-14): turn off a hand-built client page's link { token }. Team (admin) only on the worker. */
  'clientpage.revoke': W('profit', 'POST', '/api/client-page/revoke'),
  'inspo.save': W('profit', 'POST', '/api/inspo'),
  'inspo.note': W('profit', 'PATCH', '/api/inspo'),
  'report.generate': W('ah', 'POST', '/api/report-generate'),
  'read.draft': W('ah', 'POST', '/api/report-read/draft'),
  'read.save': W('ah', 'PUT', '/api/report-read'),
  'me.delivery':  W('ah', 'PUT',  '/api/me/delivery'),
  'me.prefs':     W('ah', 'PUT',  '/api/me/prefs'),
  'me.areas':     W('ah', 'PUT',  '/api/me/notify-areas'),   // what reaches me, by area (team only)
  'notices.done': W('ah', 'POST', '/api/notices/done'),
  'mywork.done':  W('ah', 'PUT',  '/api/mywork/done'),
  'mywork.plan':  W('ah', 'POST', '/api/mywork/plan'),
  'actions.add':  W('ah', 'POST', '/api/actions'),
  /* Work > Tasks: change a task (words, who, date, brand) or drop it ({ id, status: 'dropped' }); wrap up the day */
  'actions.edit': W('ah', 'POST', '/api/actions/edit'),
  'mywork.wrap':  W('ah', 'POST', '/api/mywork/wrap'),
  /* Morning report (owner): a flag onto Cole's Google Tasks list, or handed to someone, then done or undone */
  /* Back office (owner): mark one kind of error fixed, or open it again ({ fp, undo }) */
  'backoffice.fixed': W('ah', 'POST', '/api/backoffice/error/fixed'),
  'backoffice.rollback': W('ah', 'POST', '/api/backoffice/rollback'),
  'backoffice.labs': W('ah', 'PUT', '/api/backoffice/labs'),
  'morning.mine':    W('ah', 'POST', '/api/morning-report/mine'),
  'morning.handoff': W('ah', 'POST', '/api/morning-report/handoff'),
  'morning.done':    W('ah', 'POST', '/api/morning-report/done'),
  'morning.undo':    W('ah', 'POST', '/api/morning-report/undo'),
  'morning.clientline': W('ah', 'POST', '/api/morning-report/client-line'),
  /* Buying check-in (owner): a Yes or No on one move of one check-in, and an answer to one of the four rule questions.
     The Meta change itself goes through meta.check and meta.write first. */
  'checkin.decide': W('ah', 'POST', '/api/buying-checkin/decide'),
  'checkin.rule':   W('ah', 'POST', '/api/buying-checkin/rule'),
  /* a launch date or a "goes to" on one production card, and Make more / Not this one on a creative row */
  'checkin.launch': W('ah', 'POST', '/api/buying-checkin/launch'),
  'checkin.brief':  W('ah', 'POST', '/api/buying-checkin/brief'),
  /* step 2 (2026-12-17): launch a Ready card's ticked ads into a live ad set, now or at a time (real Meta writes:
     made paused, then turned on through meta resume, Change Log, undo); stop a scheduled one */
  'checkin.go':     W('ah', 'POST', '/api/buying-checkin/go'),
  'checkin.goStop': W('ah', 'POST', '/api/buying-checkin/go/cancel'),
  'checkin.goRetry': W('ah', 'POST', '/api/buying-checkin/go/retry'),
  'checkin.goDismiss': W('ah', 'POST', '/api/buying-checkin/go/dismiss'),
  /* step 3: the one Make more team post for a brand: show it, or send it as Cole in the brand's internal channel */
  'checkin.morePost': W('ah', 'POST', '/api/buying-checkin/more-post'),
  /* Creators (P6): review a creator video in Trybe (approve pays the creator), and read Trybe again now */
  'trybe.review': W('ah', 'POST', '/api/trybe/review'),
  'trybe.sync': W('ah', 'POST', '/api/trybe/sync'),
  /* Creator report (owner, only on a tap): answer or post in a creator Discord { act, channel, text, as }, mark a
     question answered { act, id, undo }, mark a creator messaged { act, creator_id, undo }, post Monday's race { act } */
  'cday.say': W('ah', 'POST', '/api/trybe/discord-say'),
  'cday.handled': W('ah', 'POST', '/api/trybe/today/handled'),
  'cday.sent': W('ah', 'POST', '/api/trybe/followups/sent'),
  'cday.race': W('ah', 'POST', '/api/trybe/race'),
  'cday.suggest': W('ah', 'POST', '/api/trybe/suggest'),
  'cday.samples': W('ah', 'PUT', '/api/trybe/samples'),
  'cday.remind': W('ah', 'POST', '/api/trybe/sample-remind'),
  'brand.save': W('ah', 'PUT', '/api/accounts/:id'),
  'rules.save': W('profit', 'PUT', '/api/brand/rules'),
  'posts.save': W('ah', 'PUT', '/api/client-posts'),
  'expenses.save': W('profit', 'PUT', '/api/expenses'),
  'store.source': W('profit', 'PUT', '/api/store-source'),
  'attr.save': W('profit', 'PUT', '/api/attr-source'),
  /* Brand settings > Categories (account-health categories.js, team only): the Shopify collections picked as product
     categories and custom ones, { act, collections: [id], custom: [{ name, products: [id] }] }; both empty clears them */
  'categories.save': W('ah', 'PUT', '/api/product-categories'),
  'read.approve': W('ah', 'POST', '/api/report-read/approve'),
  'report.send': W('ah', 'POST', '/api/report-send'),
  'meetings.pull': W('ah', 'POST', '/api/meetings/pull'),
  'meetings.keep': W('ah', 'POST', '/api/meetings/keep'),
  'report.skip': W('ah', 'POST', '/api/report-skip'),
  'report.link': W('ah', 'POST', '/api/report-link'),
  /* the monthly deck (Reports > Monthly > Export as slides, team only): AI writes the speaker notes from the report's
     frozen numbers { act, period, start }; a person's edits are saved { act, period, start, notes: { slide: text } } */
  'deck.notes': W('ah', 'POST', '/api/report-deck/notes'),
  'deck.save': W('ah', 'PUT', '/api/report-deck'),
  /* the report builder (2026-12-01): save a brand's report layout (a v6 report spec, team only; use: true makes it the
     brand's layout), and pick or clear it (layout_id null = today's default order) */
  'layout.save': W('profit', 'PUT', '/api/dashboard'),
  'layout.use': W('profit', 'PUT', '/api/report-layout'),
  'brief.send':     W('ah', 'POST', '/api/brief-send'),
  'brief.skip':     W('ah', 'POST', '/api/brief-skip'),
  'brief.post':     W('ah', 'PUT',  '/api/brief-client-post'),
  'brief.note':     W('ah', 'PUT',  '/api/brief-note'),
  'brief.draft':    W('ah', 'POST', '/api/brief-draft'),
  /* Ask (pages/ask/panel.js): a question, and Apply or No thanks on a proposal card */
  'ask.send':  W('ah', 'POST', '/api/ask'),
  'ask.apply': W('ah', 'POST', '/api/ask/apply'),
  'notes.send': W('ah', 'POST', '/api/notes'),
  'notes.status': W('ah', 'PUT', '/api/notes/status'),
  /* Tests (pages/testcard/named.js, 2026-12-10): the team names a test, marks it read, stops tracking it. An app record
     (account-health abtests.js), never a platform write. */
  'tests.save': W('ah', 'POST', '/api/abtests'),
  'tests.read': W('ah', 'POST', '/api/abtests/read'),
  'tests.remove': W('ah', 'DELETE', '/api/abtests'),
  /* Tracking > Tags (2026-12-01, account-health adtags.js): a check is always dry: true; apply is the owner's, after a
     check of the same ads; google.suffix is POST /api/google/write kind url_suffix (refused until the owner turns it on) */
  'adtags.check': W('ah', 'POST', '/api/adtags/apply'),
  'adtags.apply': W('ah', 'POST', '/api/adtags/apply'),
  'google.suffix': W('ah', 'POST', '/api/google/write'),
  /* Ads > Google in the new look (v7 tables): a campaign's switch and daily budget, the same route and bodies as v5
     (google.js adsCampaignWrite: pause, resume, budget). google.check always carries dry: true; Google keeps its own
     change history, and undo is the same write back to the before value. */
  'google.check': W('ah', 'POST', '/api/google/write'),
  'google.write': W('ah', 'POST', '/api/google/write'),
  /* Tracking > Pixel (own tracking PR 3, profit shoppixel.js): the owner turns visit tracking on or off for one brand's
     store, { act, on }. The worker refuses anyone else (403) and a store without the two pixel scopes (needs_scopes). */
  'pixel.set': W('profit', 'POST', '/api/shopify/pixel'),
  /* See as client (2026-12-01 audit, ISO-6): the owner asks for one client login's session, { email } -> { token, exp,
     name, brands }; this tab then reads as that client (config.js preview). The worker refuses anyone but the owner. */
  'clients.preview': W('ah', 'POST', '/api/clients/preview'),
  /* Plan in the new look (2026-12-06): the month goal is set where it is read (Pace), the same route the current app's
     Plan saves through: PUT /api/plan { act, month, sales, spend, amer, reagree, assumptions: { derive }, and the saved
     row's story fields sent back as they were }. It writes goals_json[month] (and default) for every other page. */
  'plan.save': W('profit', 'PUT', '/api/plan'),
  /* the content calendar (account-health calendar.js, the team): add or edit a typed date, move it (its end and
     teaser move with it), set its end, take it off (kept as cancelled) and put it back */
  'cal.save': W('ah', 'POST', '/api/calendar/event'),
  'cal.move': W('ah', 'POST', '/api/calendar/move'),
  'cal.end': W('ah', 'POST', '/api/calendar/end'),
  'cal.cancel': W('ah', 'DELETE', '/api/calendar/event?id=:id'),
  'cal.restore': W('ah', 'POST', '/api/calendar/restore'),
  /* Agency > Automations in the new look (account-health automations.js, the team): save one sentence (a new one, a
     template switched on, or a change; the worker cleans it and writes its name), remove one, the owner's workspace
     switch { on }, a dry run that writes and sends nothing, and the builder (one plain sentence -> a draft the person
     checks; the worker never saves it). */
  'auto.save': W('ah', 'PUT', '/api/automations'),
  'auto.delete': W('ah', 'DELETE', '/api/automations?id=:id'),
  'auto.power': W('ah', 'POST', '/api/automations/power'),
  'auto.test': W('ah', 'POST', '/api/automations/test'),
  'auto.draft': W('ah', 'POST', '/api/automations/draft'),
  /* Agency settings in v6 (audit 12-06: the old app's Agency settings rebuilt, pages/settings/agency7.js). The owner
     invites, changes or removes a teammate { email, role, brands } / { email, remove: true }; adds a client login
     { emails, name, brands, send: false } (a sign-in link to copy, never an email from here) or removes one { email };
     sets how the AI thinks { model } / { instructions } and what it knows { text }; switches one agency setting at a
     time (PUT /api/settings { key: value }). The worker refuses anyone but the owner on each. */
  'team.save': W('ah', 'PUT', '/api/team'),
  'clients.invite': W('ah', 'POST', '/api/clients/invite'),
  'clients.remove': W('ah', 'POST', '/api/clients/remove'),
  'clients.access': W('ah', 'POST', '/api/clients/access'),
  'ai.settings': W('ah', 'PUT', '/api/ask/settings'),
  'ai.brief': W('ah', 'PUT', '/api/ask/brief'),
  'agency.save': W('ah', 'PUT', '/api/settings'),
  /* Requests (pages/requests, 2026-12-07: the old app's Requests page in v6): a reply on a thread (both sides), a
     client's Approve or Ask for changes on an open approval, the team's Mark done / Open again { done }, and a client's
     new request { act, kind: 'request', title, text, link }. account-health requests.js checks the brand on each. */
  'requests.reply': W('ah', 'POST', '/api/requests/reply'),
  'requests.decide': W('ah', 'POST', '/api/requests/decide'),
  'requests.done': W('ah', 'POST', '/api/requests/done'),
  'requests.new': W('ah', 'POST', '/api/requests'),
});

/* Writes whose body is a file, not JSON: body = { file: Blob, query: { ... } }. The query rides in the address (the
   upload route reads it there), the file is sent as it is with its own type. A body with no file is refused here. */
const RAW = Object.freeze(new Set(['prod.upload', 'prod.poster']));
/* The four steps of a parts upload: sent by prod.upload alone, never by name from a page. */
const PARTS = Object.freeze(new Set(['prod.upstart', 'prod.uppart', 'prod.upfinish', 'prod.upabort']));

/* What a view only teammate may still send (account-health worker.js VIEWER_MAY, by name). */
const VIEWER_NAMES = new Set(['me.prefs', 'me.areas', 'me.delivery', 'notices.done', 'auth.google', 'auth.link', 'auth.redeem', 'auth.code', 'auth.verify']);
const PREVIEW_HOLD = 'See as client only looks. Go back to your own view to change things.';
const VIEWER_HOLD = 'Your account has view-only access, so this cannot be changed. Ask an admin on your team.';

let WRITER = null;
/* writes that change no number any read shows: the call's own boxes (read fresh, never from a saved copy) and the
   task parse (writes nothing). Every other write empties the read cache. */
const KEEP_CACHE = new Set(['calls.state', 'calls.parse', 'meta.check', 'google.check', 'notes.send', 'ask.send', 'adtags.check', 'auto.test', 'auto.draft']);
const after = name => { if (!KEEP_CACHE.has(name)) resetCache(); };
/** Tests and sample pages: fn(name, body, spec) -> answer. null puts the real door back. */
export function setWriter(fn) { WRITER = typeof fn === 'function' ? fn : null; }

/* WRITES-4: the sign in writes are public routes. They go with no Authorization header: a client who still holds a
   session would otherwise be judged by the client allowlist, which has no row for them (403). */
const PUBLIC = Object.freeze(new Set(['auth.google', 'auth.link', 'auth.redeem', 'auth.code', 'auth.verify']));
const hasWin = typeof window !== 'undefined';
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/* A path with ':id' takes the brand from the body (body.id, else body.act), checked before any request. Paths with no
   ':id' are sent as listed. WRITES-10: the id rides in the path only; it is taken out of the sent body (the worker
   checks the path's brand, and a client's brand fields have no `id`). */
function pathOf(spec, body) {
  if (!spec.path.includes(':id')) return spec.path;
  const id = String((body && (body.id || body.act)) || '');
  if (!/^[\w-]{3,80}$/.test(id)) throw new ApiError('Pick a brand first', 0);
  return spec.path.replace(':id', encodeURIComponent(id));
}

/** Back office (errors.js): one error report to the account-health worker. Its own door on purpose: no sign-in header
    (a client login has no rule for it), no hold for See as client or a viewer (their errors count too), no cache reset,
    text/plain so there is no preflight, keepalive so it finishes while the page unloads. Never throws. */
export function reportError(body) {
  if (isSample()) return;
  try {
    fetch(workers().ah + '/api/backoffice/error', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body), keepalive: true }).catch(() => {});
  } catch { /* never let the reporter throw */ }
}

/** Back office (usage.js): one page open to the account-health worker, with the person's sign-in so the count says
    who. No hold for See as client (usage.js never calls it then), no cache reset, keepalive. Never throws. */
export function reportSeen(page, tok) {
  if (isSample() || !tok) return;
  try {
    fetch(workers().ah + '/api/backoffice/seen', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'text/plain' }, body: JSON.stringify({ page: String(page).slice(0, 200) }), keepalive: true }).catch(() => {});
  } catch { /* never let the counter throw */ }
}

/** Send one named write. -> the worker's JSON answer. */
export async function write(name, body = {}) {
  const spec = own(WRITES, name) ? WRITES[name] : null;
  if (!spec) throw new ApiError('Not in v6 yet', 0);
  /* a live preview, an ended one, or only the flag left: held all the same (never the owner's token by accident) */
  if (preview() || seeAsMarked()) throw new ApiError(PREVIEW_HOLD, 403);
  if (viewOnly(session()) && !VIEWER_NAMES.has(name)) throw new ApiError(VIEWER_HOLD, 403);
  if (WRITER) {
    const j = await WRITER(name, body, spec);
    after(name);
    return j;
  }
  if (isSample()) return { ok: true, sample: true };
  if (PARTS.has(name)) throw new ApiError('Send the file through prod.upload', 0);
  if (RAW.has(name)) return sendRaw(name, spec, body);
  const url = workers()[spec.worker] + pathOf(spec, body);
  let sent = body == null ? {} : body;
  if (spec.path.includes(':id') && sent && typeof sent === 'object' && own(sent, 'id')) { const { id, ...rest } = sent; sent = rest; }
  const res = await fetch(url, {
    method: spec.method,
    headers: PUBLIC.has(name) ? { 'Content-Type': 'application/json' } : { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' },
    body: JSON.stringify(sent),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && hasWin) window.dispatchEvent(new CustomEvent('lx:unauthorized'));
    throw new ApiError((j && j.error) || 'HTTP ' + res.status, res.status, j);
  }
  after(name);
  return j;
}

/* A file write (RAW): the same door, holds and answers as write(), the file as the body. Options beside file and query:
   onProgress({ sent, total }) as the bytes go up, and signal (an AbortSignal) to cancel. A file over ONE_SHOT goes in
   parts (sendInParts); a cancel throws ApiError('Upload cancelled.', 0) with cancelled: true. */
const unauthorized = status => { if (status === 401 && hasWin) window.dispatchEvent(new CustomEvent('lx:unauthorized')); };
const report = (fn, sent, total) => { if (fn) { try { fn({ sent, total }); } catch { /* the screen's problem */ } } };
function cancelOut(e) {
  if (!cancelled(e)) return e;
  const out = new ApiError('Upload cancelled.', 0);
  out.cancelled = true;
  return out;
}
async function sendRaw(name, spec, body) {
  const file = body && body.file;
  if (!file || typeof file !== 'object' || typeof file.size !== 'number') throw new ApiError('Pick a file first', 0);
  const onProgress = typeof body.onProgress === 'function' ? body.onProgress : null;
  const signal = body.signal || undefined;
  if (signal && signal.aborted) throw cancelOut(cancelError());
  if (name === 'prod.upload' && file.size > ONE_SHOT) {
    const j = await sendInParts(file, body.query || {}, { onProgress, signal });
    after(name);
    return j;
  }
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries((body && body.query) || {})) if (v != null && v !== '') q.set(k, String(v));
  const url = workers()[spec.worker] + spec.path + (String(q) ? '?' + q : '');
  report(onProgress, 0, file.size);
  let res;
  try {
    res = await fetch(url, {
      method: spec.method,
      headers: { Authorization: 'Bearer ' + token(), 'Content-Type': file.type || 'application/octet-stream' },
      body: file,
      ...(signal ? { signal } : {}),
    });
  } catch (e) { throw cancelOut(e); }
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    unauthorized(res.status);
    throw new ApiError((j && j.error) || 'HTTP ' + res.status, res.status, j);
  }
  report(onProgress, file.size, file.size);
  after(name);
  return j;
}

/* One step of a parts upload: a PARTS name, the query in the address, a JSON body or the part's bytes. Throws ApiError
   (status 0 when the connection dropped, so the part is tried again). */
async function step(name, { query = {}, json = null, bytes = null, signal } = {}) {
  const spec = WRITES[name];
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v != null && v !== '') q.set(k, String(v));
  const url = workers()[spec.worker] + spec.path + (String(q) ? '?' + q : '');
  let res;
  try {
    res = await fetch(url, {
      method: spec.method,
      headers: { Authorization: 'Bearer ' + token(), 'Content-Type': bytes ? 'application/octet-stream' : 'application/json' },
      body: bytes || JSON.stringify(json || {}),
      ...(signal ? { signal } : {}),
    });
  } catch (e) {
    if (cancelled(e)) throw e;
    throw new ApiError('The connection dropped. Try again.', 0);
  }
  const j = await res.json().catch(() => ({}));
  if (!res.ok || (j && j.error)) {
    unauthorized(res.status);
    throw new ApiError((j && j.error) || 'HTTP ' + res.status, res.ok ? 200 : res.status, j);
  }
  return j;
}

/* A big file: open, send the parts (four at a time, each retried), make it whole. A cancel or a failure after the
   upload opened drops it on the worker (best effort) so R2 keeps no stray parts. Once every part is up the finish is
   not cancelled (the file is whole on the worker by then; the screen hides Cancel at 100%). */
async function sendInParts(file, query, { onProgress, signal }) {
  const type = file.type || '';
  const base = { id: query.id, kind: query.kind, name: query.name, ad: query.ad };
  let st;
  try { st = await step('prod.upstart', { query: { ...base, type, size: file.size }, signal }); }
  catch (e) { throw cancelOut(e); }
  if (!st || !st.key || !st.uploadId) throw new ApiError('The upload could not start. Try again.', 0, st);
  const ids = { id: query.id, key: st.key, uploadId: st.uploadId };
  const drop = () => step('prod.upabort', { json: ids }).catch(() => {});
  try {
    const parts = await sendParts({
      size: file.size, part: partSize(file.size), signal,
      onProgress: p => report(onProgress, p.sent, p.total),
      send: (p, sig) => step('prod.uppart', { query: { ...ids, n: p.n }, bytes: file.slice(p.start, p.end), signal: sig }),
    });
    if (signal && signal.aborted) throw cancelError();
    return await step('prod.upfinish', { json: { ...ids, parts, name: query.name || file.name || '', type, size: file.size, kind: query.kind, ad: query.ad, log: query.log } });
  } catch (e) {
    await drop();
    throw cancelOut(e);
  }
}
