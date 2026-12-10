/* Agency > Automations (the new look only; menu.js shows the line only when look.js isV7). Cole, Dec 1: "Automations
   with a library and an AI builder."

   The page's question: what runs on its own, and what did it do? Its job: switch ready-made automations on, write
   your own as one sentence, and read what each one did. (DESIGN.md 5i: a list page opens on its work, no glow.)
   Top to bottom:
     1. The question and one answer line (how many are on, and whether the workspace switch lets them run).
     2. The workspace switch (the owner's, POST /api/automations/power) beside the builder: "Describe what you want",
        read by the AI (POST /api/automations/draft) into a DRAFT the person checks in the editor. Nothing saves on its
        own. AI off or over the day limit: the answer says so in plain words and the editor opens empty.
     3. Your automations: every saved one as its sentence, who hears it, its last run, an on/off switch. A row opens the
        editor: When / If / Do / Tell, each a pick list built from the worker's own options, "Try it" (a dry run), Save.
     4. The library: the worker's templates by what they watch (ads, cards, reports, plans), each with a switch, who
        hears it and its last run. A template that is not ready says what it waits for and has no switch.
     5. The run log: the last 50 runs, when, which automation, what it did.
   Reads: GET /api/automations (reads.js). Writes: write.js auto.save, auto.delete, auto.power, auto.test, auto.draft.
   The worker decides who may do what (can_power, can_edit, can_clients); the page only hides what it would refuse. */

import { h, ic } from '../../kit/v7-dom.js';
import { card, btn, sheet7, stateBox, skeleton7, pageAsk, table7, relTime, field, toast7, stateParam, keepFocus } from '../../kit/v7.js';
import { addStyles } from '../../kit.js';
import { isSample } from '../../data.js';
import { load } from '../../reads.js';
import { write, setWriter } from '../../write.js';
import { isV7 } from '../../look.js';
import { AI_NAME } from '../../config.js';
import { modeFor } from '../../modes.js';
import { headSource, headAsOf, SHELF } from '../../heads.js';
import { sampleAutomations, sampleWrite } from './sample.js';
import { AUTO7_CSS } from './auto7-css.js';
import {
  sentenceOf, whoLine, lastRunOf, logRows, libraryGroups, answerLine, ALREADY_RUNS, readyGroups, editable, saveBody, whenFor, everyId, everyFrom, doChoices, whoChoices, whoId, whoFrom, newAction, problemOf, CARD_TRIGGER,
} from './model.js';

let ALIVE = false, TICKET = 0, SHEET = null;
const fmtWhen = iso => { try { return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch { return ''; } };
const errText = e => (e && (e.message || e.error)) || 'That did not go through. Try again.';

async function readAll() {
  if (isSample()) { await new Promise(r => setTimeout(r, 60)); return { data: sampleAutomations({ empty: stateParam() === 'empty' }), asOf: Date.now() - 60e3 }; }
  const r = await load('/api/automations', 'ah', { maxAge: 0, fresh: true });
  if (!r.data) throw r.error || new Error('Automations did not answer');
  return r;
}
/** One write; a worker answer with { error } counts as a refusal (the sample answers that way too). */
async function send(name, body) {
  const j = await write(name, body);
  if (j && j.error) throw Object.assign(new Error(j.error), { body: j });
  return j;
}

export default {
  title: 'Automations',
  controls: [],
  render(el, ctx) {
    const my = ++TICKET;
    ALIVE = true;
    const alive = () => my === TICKET && ALIVE;
    ctx.setHead && ctx.setHead({ title: 'Automations' });
    const s = ctx.session || {};
    if (!isV7()) { el.replaceChildren(h('div', { class: 'plain-body' }, h('p', null, 'Automations open in the new look. Turn it on from the top bar.'))); return; }
    addStyles('auto7-css', AUTO7_CSS);
    if (isSample()) setWriter(sampleWrite);
    if (s.role === 'client' || s.asClient || stateParam() === 'noaccess') {
      el.replaceChildren(h('div', { class: 'l7 au7' }, stateBox({ kind: 'noaccess', title: 'Automations are for the team', text: 'The team sets up what runs on its own. Your messages from the team arrive in the bell.' })));
      return;
    }
    const host = h('div', { class: 'l7 au7' }, skeleton7('rows', { n: 3 }), skeleton7('rows', { n: 6 }));
    el.replaceChildren(host);
    const reread = () => readAll().then(r => { if (alive()) page(host, ctx, r, { alive, reread }); }, e => { if (alive()) fail(host, e, () => this.render(el, ctx)); });
    if (stateParam() === 'error') { fail(host, new Error('Automations did not answer'), () => this.render(el, ctx)); return; }
    reread();
  },
  cleanup() {
    ALIVE = false;
    TICKET++;
    if (SHEET) { try { SHEET.close(); } catch {} SHEET = null; }
    if (isSample()) setWriter(null);
  },
};

function fail(host, e, retry) {
  host.replaceChildren(stateBox({ kind: 'error', title: 'Could not load Automations', text: (e && e.message) || 'Check the connection and try again.', action: 'Try again', onAction: retry }));
}

/* ---------- small parts ---------- */
/** A sentence with its changeable words bold and underlined. */
const sentenceEl = (sen, cls = '') => h('p', { class: 'au7-s' + (cls ? ' ' + cls : '') }, ((sen && sen.parts) || [{ t: 'text', text: (sen && sen.text) || '' }]).map(p => (p.t === 'slot' ? h('b', null, p.text) : p.text)));
/** An on / off switch (role=switch). onChange(next) returns a promise; the switch moves only when it resolves true. */
function switchEl({ on, label, onChange, disabled = false }) {
  const b = h('button', { type: 'button', role: 'switch', class: 'au7-sw', 'aria-checked': String(!!on), 'aria-label': label, disabled: disabled ? '' : null }, h('i', { 'aria-hidden': 'true' }));
  b.addEventListener('click', async () => {
    if (b.disabled) return;
    const next = b.getAttribute('aria-checked') !== 'true';
    b.disabled = true;
    let ok = false;
    try { ok = await onChange(next); } finally { if (b.isConnected) b.disabled = false; }
    if (ok !== false && b.isConnected) b.setAttribute('aria-checked', String(next));
  });
  return b;
}
/** The last run in one line (the full words on hover), or "Not run yet". */
const lastLine = last => (last
  ? h('span', { class: 'au7-last', title: fmtWhen(last.at) + ': ' + last.word + (last.did ? '. ' + last.did : '') }, h('b', null, 'Last ran ' + relTime(last.at) + ': '), last.word.toLowerCase() + (last.did ? '. ' + last.did : ''))
  : h('span', { class: 'au7-last' }, 'Not run yet'));
/** The meta line under a sentence: who hears it, its tags, and whether it waits for the workspace switch. */
const metaLine = (a, { power, on, tags = [] }) => h('span', { class: 'au7-meta' }, h('span', null, ic('bell'), 'Tells ' + whoLine(a).replace(/^./, c => c.toLowerCase())),
  ...tags.map(t => h('span', { class: 'au7-tag' }, t)), on && !power ? h('span', null, ic('clock'), 'Waits for the workspace switch') : null);

/* ---------- the page ---------- */
function page(host, ctx, r, { alive, reread }) {
  const d = r.data;
  const autos = d.automations || [], runs = d.runs || [], options = d.options || {}, brands = d.brands || [];
  const canEdit = d.can_edit !== false;
  const src = [headSource({ id: 'automations', name: 'Automations', asOf: r.asOf, shelf: SHELF.live })];
  ctx.setHead && ctx.setHead({ title: 'Automations', asOf: headAsOf(src), sources: src });
  const env = { d, options, brands, canEdit, canClients: !!d.can_clients, power: !!d.power, reread, alive };

  /* the switch on one saved automation: on, or paused (the worker's "off" for a saved row) */
  const flip = a => async next => {
    try { await send('auto.save', { id: a.id, state: next ? 'on' : 'paused' }); toast7({ text: next ? (d.power ? 'Switched on. It runs on the next hour.' : 'Switched on. It runs once the workspace switch is on.') : 'Switched off.' }); reread(); return true; }
    catch (e) { toast7({ text: errText(e) }); return false; }
  };

  /* 2. the workspace switch and the builder */
  const pw = card({ title: 'The workspace switch', cls: 'au7-pw' });
  const stWord = h('span', { class: 'au7-pw-st' }, d.power ? 'On' : 'Off');
  pw.append(h('div', { class: 'au7-pw-b' }, stWord,
    d.can_power ? switchEl({ on: d.power, label: 'Automations for the workspace', onChange: async next => {
      try { await send('auto.power', { on: next }); stWord.textContent = next ? 'On' : 'Off'; toast7({ text: next ? 'Automations are on for the workspace.' : 'Automations are off for the workspace. Nothing runs.' }); reread(); return true; }
      catch (e) { toast7({ text: errText(e) }); return false; }
    } }) : null),
  h('p', { class: 'au7-pw-p' }, d.power
    ? 'On: every automation switched on below runs once an hour. It tells people, puts tasks on home lists and drafts reports. It never changes an ad, and a client hears nothing until a person says send.'
    : 'Off: nothing runs. Turning it on lets every automation switched on below run once an hour. It tells people, puts tasks on home lists and drafts reports. It never changes an ad, and a client hears nothing until a person says send.'),
  ...(d.can_power ? [] : [h('p', { class: 'au7-pw-who' }, 'The workspace owner turns this on or off.')]));

  /* Data only = no AI blocks (audit 12-06: the AI builder sat first in Data only); building by hand stays */
  const dataOnly = modeFor(null) === 'data';
  const top = h('div', { class: 'au7-top' + (dataOnly ? ' solo' : '') }, pw, dataOnly ? null : builder(env));

  /* 3. your automations */
  const mine = card({ title: 'Your automations', win: autos.length ? autos.filter(a => a.state === 'on').length + ' of ' + autos.length + ' on' : null });
  if (!autos.length) mine.append(stateBox({ kind: 'empty', title: 'No automations yet', text: 'Switch one on from the library below, or describe what you want in the builder above.', action: canEdit ? 'Build one by hand' : null, onAction: () => openEditor(env, editable({}), { fresh: true }) }));
  else mine.append(h('div', { class: 'au7-list' }, autos.map(a => {
    const on = a.state === 'on';
    const last = lastRunOf(a, runs);
    return h('div', { class: 'au7-row go' },
      h('button', { type: 'button', class: 'au7-open', 'aria-label': 'Change: ' + a.name, onclick: () => openEditor(env, editable(a), { row: a }) },
        sentenceEl(a.sentence),
        metaLine(a, { power: d.power, on, tags: [a.costs_ai ? 'Uses AI' : null, a.template ? null : 'Your own'].filter(Boolean) }), lastLine(last)),
      h('div', { class: 'au7-side' }, last ? h('span', { class: 'au7-tag ' + last.tone }, last.word) : null,
        switchEl({ on, label: (on ? 'On: ' : 'Off: ') + a.name, disabled: !canEdit, onChange: flip(a) })));
  })));
  if (autos.length && canEdit) mine.append(h('div', { class: 'au7-bd-a' }, btn('Build one by hand', { icon: 'plus', onClick: () => openEditor(env, editable({}), { fresh: true }) })));

  /* 4. the library */
  /* only what can be switched on today (audit 12-06: 15 "not ready yet" rows read as a broken library) */
  const groups = readyGroups(libraryGroups(d.templates || [], autos, runs));
  const cards = groups.map(g => {
    const c = card({ title: g.title, win: g.on ? g.on + ' on' : null, head: g.sub ? h('p', null, g.sub) : null });
    c.append(h('div', { class: 'au7-list' }, g.rows.filter(t => t.ready).map(t => {
      const flipT = async next => {
        try {
          if (t.saved) await send('auto.save', { id: t.saved.id, state: next ? 'on' : 'paused' });
          else if (next) await send('auto.save', { template: t.key, state: 'on' });
          toast7({ text: next ? (d.power ? 'Switched on. It runs on the next hour.' : 'Switched on. It runs once the workspace switch is on.') : 'Switched off.' });
          reread(); return true;
        } catch (e) { toast7({ text: errText(e) }); return false; }
      };
      return h('div', { class: 'au7-row' },
        h('div', { class: 'au7-open' }, sentenceEl(t.sentence),
          metaLine(t.saved || t.automation, { power: d.power, on: t.on, tags: [t.ai ? 'Uses AI' : null, t.tap ? 'Waits for an answer' : null].filter(Boolean) }),
          t.saved ? lastLine(t.last) : null,
          t.note ? h('span', { class: 'au7-meta' }, t.note) : null,
          canEdit ? btn('Change the words', { kind: 'quiet', onClick: () => openEditor(env, editable(t.saved || { ...t.automation, template: t.key }), { row: t.saved, template: t }) }) : null),
        h('div', { class: 'au7-side' }, switchEl({ on: t.on, label: (t.on ? 'On: ' : 'Off: ') + t.sentence.text, disabled: !canEdit, onChange: flipT })));
    })));
    c.querySelectorAll('.au7-row .l7-btn.quiet').forEach(b => b.classList.add('au7-chg'));
    return c;
  });
  /* dealt into two stacks (on a phone they read one after the other: left stack, then right) */
  const lib = h('div', { class: 'au7-lib' }, h('div', { class: 'au7-stack' }, cards.filter((_, i) => i % 2 === 0)), h('div', { class: 'au7-stack' }, cards.filter((_, i) => i % 2 === 1)));

  /* 5. the run log */
  const rows = logRows(runs, autos);
  const log = card({ title: 'What ran', sub: 'Each time an automation ran, and whether it worked.', win: rows.length ? 'Last ' + rows.length + ' runs' : null, cls: 'au7-log' });
  log.append(rows.length ? table7({ density: 'compact', caption: 'The last 50 runs, newest first', cols: [
    /* on a phone the row stacks to When and Result; the automation's name rides under When there (l7-ph) */
    { key: 'at', label: 'When', fmt: (v, r) => h('span', null, h('span', { title: fmtWhen(v) }, relTime(v)), h('span', { class: 'l7-ph au7-phn' }, r.name)), sort: false },
    { key: 'name', label: 'Automation', fmt: (v, r) => h('span', null, h('span', { class: 'au7-nm', title: v }, v), r.brand ? h('small', null, r.brand) : null), sort: false },
    { key: 'did', label: 'What it did', fmt: v => h('span', { class: 'au7-did' }, v), sort: false, drop: true },
    { key: 'word', label: 'Result', fmt: (v, r) => h('span', { class: 'au7-tag ' + r.tone }, v), sort: false, keep: true },
  ], rows }) : stateBox({ kind: 'empty', title: 'Nothing has run yet', text: d.power ? 'Each run shows here with what it did, and when it did nothing, why.' : 'Nothing runs until the workspace switch is on and an automation is switched on.' }));

  /* what the app already does on its own, without a switch here (audit 12-06: the page said "Nothing runs yet" while
     reports, dailies and meeting wrap-ups ran) */
  const runs0 = card({ title: 'Already running on its own', cls: 'au7-runs' });
  runs0.append(h('ul', { class: 'au7-rl' }, ALREADY_RUNS.map(x => h('li', null, h('b', null, x.what), h('span', null, x.when)))));
  host.replaceChildren(pageAsk({ q: 'What runs on its own, and what did it do?' }), h('p', { class: 'au7-ans' }, answerLine(d)), runs0, top, mine,
    h('div', { class: 'au7-h' }, h('h2', null, 'The library'), h('p', null, 'Ready-made automations by what they watch. Each starts off until you switch it on.')), lib, log);
}

/* ---------- the builder (the one AI card) ---------- */
function builder(env) {
  const c = card({ ai: true, cls: 'au7-bd', title: h('span', { class: 'l7-ai-mark' }, h('span', { class: 'l7-ring', 'aria-hidden': 'true' }), 'Describe what you want') });
  c.append(h('p', { class: 'l7-ai-read' }, 'Drafted by ' + AI_NAME + ' from your words, using only what automations can do. Nothing saves until you check it.'));
  const ta = h('textarea', { id: 'au7-bd-t', class: 'l7-in au7-ta', rows: '3', maxlength: '600', placeholder: 'When a card sits in Ready for 2 days, put "Load it" on the buyer\'s list' });
  const out = h('div', { 'aria-live': 'polite' });
  const go = btn('Draft it', { kind: 'yes', onClick: () => run() });
  const hand = btn('Build it by hand', { onClick: () => openEditor(env, editable({}), { fresh: true }) });
  if (!env.canEdit) { ta.disabled = true; go.disabled = true; hand.disabled = true; }
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) run(); });
  c.append(h('div', { class: 'au7-bd-f' }, h('label', { for: 'au7-bd-t' }, 'In one sentence: when this happens, do this, and tell these people'), ta,
    h('p', { class: 'au7-bd-h' }, env.canEdit ? 'It can watch cards, reports, plans, syncs and ad numbers, and it can tell people, add a task, draft a report or suggest a change.' : 'Your login is view only, so you cannot make automations.')),
    h('div', { class: 'au7-bd-a' }, go, hand), out);
  let busy = false;
  async function run() {
    const text = ta.value.trim();
    if (busy || !env.canEdit) return;
    if (text.length < 8) { out.replaceChildren(h('div', { class: 'au7-bd-out bad' }, h('p', null, 'Write a sentence first: when this happens, do this, and tell these people.'))); ta.focus(); return; }
    busy = true; go.disabled = true; go.querySelector('span').textContent = 'Reading';
    try {
      const j = await send('auto.draft', { text });
      if (!env.alive()) return;
      const draft = editable(j.draft || {});
      const open = () => openEditor(env, draft, { fresh: true, from: text, unclear: j.unclear });
      out.replaceChildren(h('div', { class: 'au7-bd-out' }, sentenceEl(j.sentence || sentenceOf(draft, { brandName: brandName(env, draft.brand) })),
        j.unclear ? h('p', null, j.unclear) : null, h('div', null, btn('Check it and save', { onClick: open }))));
      open();
    } catch (e) {
      if (!env.alive()) return;
      const byHand = (e.body && e.body.by_hand) || (e.status && [429, 422, 502, 503].includes(e.status));
      out.replaceChildren(h('div', { class: 'au7-bd-out bad' }, h('p', null, errText(e)), byHand ? h('div', null, btn('Build it by hand', { onClick: () => openEditor(env, editable({}), { fresh: true, from: text }) })) : null));
    } finally { busy = false; go.disabled = !env.canEdit; const sp = go.querySelector('span'); if (sp) sp.textContent = 'Draft it'; }
  }
  return c;
}

const brandName = (env, id) => (id && id !== 'all' ? (env.brands.find(b => b.id === id) || {}).name : null);

/* ---------- the editor: When / If / Do / Tell, each a pick list from the worker's options ---------- */
function openEditor(env, a, { row = null, template = null, fresh = false, from = null, unclear = null } = {}) {
  const O = env.options;
  const opt = key => (O[key] || []).map(o => ({ value: o.id, label: o.label }));
  const live = h('div', { class: 'au7-ed-s', 'aria-live': 'polite' });
  const form = h('div', { class: 'au7-ed' });
  const tryBox = h('div');
  const err = h('p', { class: 'au7-err', role: 'alert' });
  const paint = () => { live.replaceChildren(sentenceEl(sentenceOf(a, { brandName: brandName(env, a.brand) }), 'big')); err.textContent = ''; };
  const redraw = () => { const back = keepFocus(form); draw(); back(); paint(); };

  const sel = (label, value, options, set, extra = {}) => field({ label, type: 'select', value, options, onInput: v => { set(v); redraw(); }, ...extra }).el;
  const num = (label, value, min, max, set) => field({ label, type: 'number', value: String(value ?? ''), min, max, onInput: v => { const n = Math.round(Number(v)); if (Number.isFinite(n)) { set(Math.max(min, Math.min(max, n))); paint(); } } }).el;
  const txt = (label, value, set, hint) => field({ label, value: value || '', hint, onInput: v => { set(v); paint(); } }).el;

  function whenFields() {
    const w = a.when;
    const f = [sel('What sets it off', w.type, opt('when.type'), v => { a.when = whenFor(v, a.when); if (!CARD_TRIGGER(v)) a.do = a.do.filter(x => x.type !== 'ai_check'); })];
    if (w.type === 'schedule') {
      f.push(sel('How often', everyId(w), opt('when.every'), v => { const e = everyFrom(v); a.when.every = e.every; if (e.day) a.when.day = e.day; else delete a.when.day; }));
      f.push(sel('At', w.hour, opt('when.hour'), v => { a.when.hour = +v; }));
    } else if (w.type === 'card_status' || w.type === 'card_stale') {
      f.push(sel('Stage', w.status, opt('when.status'), v => { a.when.status = v; }));
      if (w.type === 'card_stale') f.push(num('For how many days', w.days, 1, 60, v => { a.when.days = v; }));
    } else if (w.type === 'plan_missing' || w.type === 'report_unsent') f.push(sel('By', w.hour, opt('when.hour'), v => { a.when.hour = +v; }));
    else if (w.type === 'report_drafted') f.push(sel('Which reports', w.period || 'any', opt('when.period'), v => { a.when.period = v; }));
    else if (w.type === 'sync_failing') f.push(num('Hours without a sync', w.hours, 6, 240, v => { a.when.hours = v; }));
    else if (w.type === 'metric') {
      f.push(sel('The number', w.metric, opt('when.metric'), v => { a.when.metric = v; }));
      f.push(sel('Over', w.window, opt('when.window'), v => { a.when.window = v; }));
      f.push(sel('Is', w.compare, opt('when.compare'), v => { a.when.compare = v; }));
      f.push(sel('The line', w.line === 'goal' ? 'goal' : 'num', [{ value: 'goal', label: 'The brand\'s goal' }, { value: 'num', label: 'A number I type' }], v => { a.when.line = v === 'goal' ? 'goal' : (w.metric === 'spend' ? 500 : 2); }));
      if (w.line !== 'goal') f.push(field({ label: w.metric === 'spend' ? 'Dollars' : 'Multiple, like 2.5', type: 'number', value: String(w.line), min: 0, step: w.metric === 'spend' ? 50 : 0.1, onInput: v => { a.when.line = v; paint(); } }).el);
    }
    else if (w.type === 'usual_range') f.push(sel('The number', w.metric, opt('when.usual'), v => { a.when.metric = v; }, { hint: 'Yesterday against the same weekday over the last 8 weeks: it goes off at 15% under the lowest of them (CPA: 15% over the highest). Rare on steady numbers, about 1 day in 50 or fewer.' }));
    else if (w.type === 'flow_stopped') f.push(num('Days with no sends', w.days, 1, 14, v => { a.when.days = v; }));
    f.push(sel('For', a.brand || 'all', [{ value: 'all', label: 'Any brand' }, ...env.brands.map(b => ({ value: b.id, label: b.name }))], v => { a.brand = v; }));
    return f;
  }
  const remove = (list, i, what) => btn('', { kind: 'quiet ico', icon: 'close', aria: 'Remove ' + what, onClick: () => { list.splice(i, 1); redraw(); } });

  function draw() {
    const ifItems = a.if.map((c, i) => h('div', { class: 'au7-item' }, h('div', { class: 'au7-fl' },
      c.type === 'days' ? sel('Only on', c.value, opt('if.days').map(o => ({ value: o.value, label: o.value === 'weekend' ? 'Weekends' : 'Weekdays' })), v => { c.value = v; })
        : txt('The name has these words', c.value, v => { c.value = v; })), remove(a.if, i, 'this check')));
    const canAddIf = a.if.length < 4;
    const doItems = a.do.map((x, i) => {
      const label = ((O['do.type'] || []).find(o => o.id === x.type) || {}).label || x.type;
      const note = ((O['do.type'] || []).find(o => o.id === x.type) || {}).not_yet;
      const f = [];
      if (x.type === 'task') { f.push(txt('The task says', x.text, v => { x.text = v; })); f.push(num('Due in days', x.due_days, 0, 30, v => { x.due_days = v; })); }
      else if (x.type === 'draft_report') f.push(sel('Report', x.period, opt('do.period'), v => { x.period = v; }));
      else if (x.type === 'propose' || x.type === 'stop_spend') { f.push(sel('Suggest', x.change, opt('do.change'), v => { x.change = v; })); f.push(txt('A note for the person', x.note, v => { x.note = v; })); }
      return h('div', { class: 'au7-item' }, h('div', null, h('b', null, label), f.length ? h('div', { class: 'au7-fl', style: 'margin-top:10px' }, f) : null), remove(a.do, i, label), note ? h('p', null, note) : null);
    });
    const doAdd = a.do.length < 5 ? doChoices(O, a).filter(o => !o.disabled) : [];
    const whoList = whoChoices(O, { clients: env.canClients });
    const tellItems = a.tell.who.map((p, i) => h('div', { class: 'au7-item' }, h('div', { class: 'au7-fl' },
      sel('Tell', whoId(p), whoList, v => { a.tell.who[i] = whoFrom(v, p.email || ''); }),
      p.kind === 'person' ? txt('Their email', p.email, v => { p.email = v.trim(); }) : null), remove(a.tell.who, i, 'this person')));
    form.replaceChildren(
      h('section', { class: 'au7-sec' }, h('h3', null, 'When'), h('div', { class: 'au7-fl' }, whenFields())),
      h('section', { class: 'au7-sec' }, h('h3', null, 'If'), h('p', null, a.if.length ? 'Every check must pass.' : 'No checks: it acts every time.'), ...ifItems,
        canAddIf ? h('div', { class: 'au7-add' }, btn('Only on weekdays or weekends', { icon: 'plus', onClick: () => { a.if.push({ type: 'days', value: 'weekdays' }); redraw(); } }),
          btn('Only when the name has', { icon: 'plus', onClick: () => { a.if.push({ type: 'title_has', value: '' }); redraw(); } })) : null),
      h('section', { class: 'au7-sec' }, h('h3', null, 'Do'), h('p', null, a.do.length ? 'In this order.' : 'Nothing to do: it only tells people.'), ...doItems,
        doAdd.length ? h('div', { class: 'au7-add' }, doAdd.map(o => btn(o.label, { icon: 'plus', onClick: () => { a.do.push(newAction(o.value)); redraw(); } }))) : null),
      h('section', { class: 'au7-sec' }, h('h3', null, 'Tell'), h('p', null, 'Each person picks how it reaches them in their profile. A client only ever gets a draft a person sends.'), ...tellItems,
        a.tell.who.length < 12 ? h('div', { class: 'au7-add' }, btn('Add someone', { icon: 'plus', onClick: () => { a.tell.who.push({ kind: 'me' }); redraw(); } })) : null,
        txt('What the message says (optional)', a.tell.text, v => { a.tell.text = v; }, 'Left empty, it says what happened.')),
    );
  }

  const isNew = !a.id;
  const save = async state => {
    const p = problemOf(a);
    if (p) { err.textContent = p; return; }
    try {
      await send('auto.save', saveBody(a, state));
      if (SHEET) SHEET.close();
      toast7({ text: state === 'on' ? (env.power ? 'Saved and on. It runs on the next hour.' : 'Saved and on. It runs once the workspace switch is on.') : isNew ? 'Saved, off. Switch it on when you are ready.' : 'Saved.' });
      env.reread();
    } catch (e) { err.textContent = errText(e); }
  };
  const tryIt = async () => {
    const p = problemOf(a);
    if (p) { err.textContent = p; return; }
    tryBox.replaceChildren(h('div', { class: 'au7-try' }, 'Trying it on the last day...'));
    try {
      const j = await send('auto.test', { automation: saveBody(a) });
      const would = j.would || [];
      tryBox.replaceChildren(h('div', { class: 'au7-try' }, h('b', null, would.length ? 'In the last day it would have:' : (j.nothing || 'Nothing would have happened.')),
        would.length ? h('ul', null, would.slice(0, 8).map(x => h('li', null, [x.title, x.why].filter(Boolean).join(': ')))) : null,
        h('span', { style: 'color:var(--muted);font-size:var(--t1)' }, j.note || 'This is a test. Nothing was sent, saved or changed.')));
    } catch (e) { tryBox.replaceChildren(h('div', { class: 'au7-try' }, h('span', { class: 'au7-err' }, errText(e)))); }
  };
  const del = async () => {
    try { await send('auto.delete', { id: a.id }); if (SHEET) SHEET.close(); toast7({ text: 'Removed. Its runs stay in the log.' }); env.reread(); }
    catch (e) { err.textContent = errText(e); }
  };
  const on = a.state === 'on';
  const acts = h('div', { class: 'au7-ed-a' },
    !isNew && env.canEdit ? btn('Remove', { kind: 'quiet', onClick: del }) : null, h('span', { class: 'gap' }),
    btn('Try it', { onClick: tryIt }),
    env.canEdit ? btn(on ? 'Save' : 'Save, off', { onClick: () => save(on ? 'on' : isNew ? 'draft' : a.state) }) : null,
    env.canEdit && !on ? btn('Save and switch on', { onClick: () => save('on') }) : null);
  /* the worker's notes on the row, less the ones each action already says beside itself (a suggestion is a suggestion) */
  const said = a.do.map(x => ((O['do.type'] || []).find(o => o.id === x.type) || {}).not_yet).filter(Boolean);
  const notes = [...((row && row.notes) || []), ...(template && template.note ? [template.note] : [])].filter(n => !said.some(y => y.includes(n) || n.includes(y) || (/suggestion/.test(n) && /suggestion/.test(y))));
  const head = from ? h('p', { class: 'au7-ed-from' }, h('b', null, 'Drafted by ' + AI_NAME + ' from: '), '"' + from + '". Check every word before you save.', unclear ? ' ' + unclear : '') : null;
  draw(); paint();
  const body = h('div', { class: 'au7-ed' }, head, live, form, notes.length ? h('ul', { class: 'au7-notes' }, notes.map(n => h('li', null, n))) : null, tryBox, err, acts);
  SHEET = sheet7({ title: fresh ? (from ? 'Check the draft' : 'A new automation') : template && !row ? 'From the library' : 'Change the automation', body, wide: true });
}
