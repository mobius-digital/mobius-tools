/* Morning report > brand sheet > Campaigns and ad sets (Cole 2026-12-08: he could only act on the calls the app made). Every
   Meta campaign and ad set of the brand, live from Meta, with the controls the buyer uses most, right on the sheet:
     the switch        On or Off (pause, resume)
     the budget        a campaign's daily budget (Advantage campaign budget) or an ad set's (its own budget)
     the limits        an ad set's daily minimum and daily cap inside a campaign budget (0 or empty clears one)
   No new route and no new write: the same door as the Ads page (write.js meta.check, then meta.write; edit-model.js
   bodies, checkEdit and makeEdit), so every change is checked with Meta first, shows the before and after, lands in the
   Change Log with the client line, and has Undo for 24 hours. A change over 50% says so in red; a budget cut under
   what it already spent today says it stops it until midnight. "Open in Ads" goes to the full Meta page on that row.
   Reads: GET /api/meta/live?act= (ah); with &campaign= &today= for a budget's spend today. */

import { h } from '../../kit/v7-dom.js';
import { toast7 } from '../../kit/v7.js';
import { read, isSample } from '../../data.js';
import { write } from '../../write.js';
import { doneToast, undoWrites } from '../ads/act.js';
import * as E from '../ads/edit-model.js';
import { clientWhy } from '../ads/v7-model.js';

const send = (name, body) => write(name, body);
const keep = (...a) => a.flat().filter(x => x != null && x !== false);   // replaceChildren would print null as text
const errOf = e => (e && (e.message || e.error)) || 'Meta did not answer.';
const num = v => (v == null || v === '' || !isFinite(+v) ? null : +v);
const GONE = new Set(['DELETED', 'ARCHIVED']);
const isOn = o => String(o.status || '').toUpperCase() === 'ACTIVE';
const effWord = o => {
  const e = String(o.eff || o.status || '').toUpperCase();
  if (e === 'ACTIVE') return 'On';
  if (e === 'CAMPAIGN_PAUSED') return 'Off with its campaign';
  if (e === 'ADSET_PAUSED') return 'Off with its ad set';
  if (e === 'PAUSED') return 'Off';
  if (e === 'WITH_ISSUES') return 'On, with issues';
  if (e === 'IN_PROCESS' || e === 'PENDING_REVIEW') return 'In review';
  return e ? e.charAt(0) + e.slice(1).toLowerCase().replace(/_/g, ' ') : 'Off';
};

/** The sample world: a small brand, so the panel can be seen without Meta. */
function sampleLive() {
  return { can: true, campaigns: {
    '9100000001': { name: 'Holiday 2026', status: 'ACTIVE', eff: 'ACTIVE', daily: 400, lifetime: null },
    '9100000002': { name: 'Evergreen | ABO', status: 'ACTIVE', eff: 'ACTIVE', daily: null, lifetime: null },
    '9100000003': { name: 'Black Friday 2026', status: 'PAUSED', eff: 'PAUSED', daily: 1500, lifetime: null } },
  adsets: {
    '9200000001': { name: 'New people', status: 'ACTIVE', eff: 'ACTIVE', campaign: '9100000001', daily: null, min: null, cap: null },
    '9200000002': { name: 'Past buyers', status: 'ACTIVE', eff: 'ACTIVE', campaign: '9100000001', daily: null, min: null, cap: 40 },
    '9200000003': { name: 'Putters | Still', status: 'ACTIVE', eff: 'ACTIVE', campaign: '9100000002', daily: 60, min: null, cap: null },
    '9200000004': { name: 'Wedges | Video', status: 'PAUSED', eff: 'PAUSED', campaign: '9100000002', daily: 30, min: null, cap: null },
    '9200000005': { name: 'Black Friday | Everyone', status: 'ACTIVE', eff: 'CAMPAIGN_PAUSED', campaign: '9100000003', daily: null, min: null, cap: null } } };
}

/** The section. brand: the session brand { id, slug, name, currency }. */
export function campaignsBox(brand) {
  const cur = (brand && brand.currency) || 'USD';
  const money = v => E.money(v, cur);
  const adsHref = (q = '') => `#/brand/${encodeURIComponent(brand.slug)}/ads/meta${q ? '?' + q : ''}`;
  let live = null, mode = 'live', openKey = null;
  const list = h('div', { class: 'mr-cs-list', 'aria-live': 'polite' }, h('p', { class: 'mr-note' }, 'Reading Meta...'));
  const seg = h('span', { class: 'mr-vt', role: 'group', 'aria-label': 'Show' });
  for (const [k, w] of [['live', 'On now'], ['all', 'Everything']]) {
    const b = h('button', { type: 'button', 'aria-pressed': String(k === mode) }, w);
    b.addEventListener('click', () => { mode = k; seg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(); });
    seg.append(b);
  }
  const box = h('div', { class: 'mr-shs mr-cs' },
    h('div', { class: 'mr-cardh' }, h('h3', null, 'Campaigns and ad sets'), h('span', { class: 'mr-cs-tools' }, seg, h('a', { class: 'mr-link', href: adsHref() }, 'Open in Ads'))),
    h('p', { class: 'mr-ans' }, 'Turn things on or off, change a budget, or set an ad set’s minimum and cap. Each change is checked with Meta first and can be undone for 24 hours.'),
    list);

  async function load() {
    if (isSample()) { live = sampleLive(); draw(); return; }
    try {
      const j = await read('/api/meta/live?act=' + encodeURIComponent(brand.id), { worker: 'ah', fresh: true, maxAge: 0 });
      if (!j || j.error) throw new Error((j && j.error) || 'Meta did not answer.');
      live = j;
    } catch (e) { list.replaceChildren(h('p', { class: 'mr-note' }, 'Meta could not be read: ' + errOf(e))); return; }
    draw();
  }

  function rowsNow() {
    const C = live.campaigns || {}, S = live.adsets || {};
    const camps = Object.entries(C).filter(([, c]) => !GONE.has(String(c.status).toUpperCase()) && (mode === 'all' || isOn(c)))
      .sort(([, a], [, b]) => (isOn(b) - isOn(a)) || ((num(b.daily) || 0) - (num(a.daily) || 0)) || String(a.name).localeCompare(String(b.name)));
    return camps.map(([id, c]) => ({ id, c, sets: Object.entries(S).filter(([, s]) => String(s.campaign) === id && !GONE.has(String(s.status).toUpperCase()) && (mode === 'all' || isOn(s)))
      .sort(([, a], [, b]) => (isOn(b) - isOn(a)) || ((num(b.daily) || 0) - (num(a.daily) || 0)) || String(a.name).localeCompare(String(b.name))) }));
  }

  function draw() {
    if (!live) return;
    if (live.can === false) { list.replaceChildren(h('p', { class: 'mr-note' }, 'This login cannot change this ad account in Meta.')); return; }
    const all = rowsNow(), shown = all.slice(0, 40);
    if (!shown.length) { list.replaceChildren(h('p', { class: 'mr-note' }, mode === 'live' ? 'Nothing is on in Meta right now. Pick Everything to see what is off.' : 'No campaigns in Meta.')); return; }
    /* one line that answers "what is running and at what money", then one card per campaign with its ad sets inside */
    const onC = all.filter(x => isOn(x.c)).length, onS = all.reduce((n, x) => n + x.sets.filter(([, s]) => isOn(s)).length, 0);
    const daily = all.filter(x => isOn(x.c)).reduce((n, x) => n + (num(x.c.daily) || 0) + x.sets.filter(([, s]) => isOn(s)).reduce((m, [, s]) => m + (num(s.daily) || 0), 0), 0);
    const sum = h('div', { class: 'mr-cs-sum' }, [['Campaigns on', String(onC)], ['Ad sets on', String(onS)], ['Daily budgets on', daily > 0 ? money(daily) : '-']].map(([l, v]) => h('div', null, h('span', null, l), h('b', null, v))));
    list.replaceChildren(...keep(sum, shown.map(({ id, c, sets }) => {
      const cbo = num(c.daily) > 0 || num(c.lifetime) > 0;
      const head = row({ level: 'campaign', id, o: c, campaignId: id, cbo });
      return h('div', { class: 'mr-cs-camp' + (isOn(c) ? '' : ' off') }, ...keep(head,
        sets.length ? h('ul', { class: 'mr-cs-sets', 'aria-label': 'Ad sets in ' + c.name }, sets.map(([sid, s]) => h('li', null, row({ level: 'adset', id: sid, o: s, campaignId: id, cbo })))) : h('p', { class: 'mr-cs-none' }, mode === 'live' ? 'No ad set on.' : 'No ad sets.')));
    }), all.length > shown.length ? h('p', { class: 'mr-note' }, `${all.length - shown.length} more in Ads.`) : null));
  }

  /* one campaign or ad set: the switch, the name, its money, and the editor under it when open */
  function row(r) {
    const { level, id, o, cbo } = r;
    const key = level + ':' + id;
    const on = isOn(o);
    const sw = h('button', { type: 'button', class: 'mr-sw' + (on ? ' on' : ''), role: 'switch', 'aria-checked': String(on), 'aria-label': (on ? 'Turn off ' : 'Turn on ') + o.name }, h('i'));
    sw.addEventListener('click', () => openEditor(r, on ? 'pause' : 'resume'));
    const money$ = [];
    if (level === 'campaign') {
      if (num(o.daily) > 0) money$.push(valBtn(r, 'budget', money(o.daily) + ' a day', 'Change the daily budget of ' + o.name));
      else if (num(o.lifetime) > 0) money$.push(h('span', { class: 'mr-cs-v' }, money(o.lifetime) + ' lifetime'));
      else money$.push(h('span', { class: 'mr-cs-v q' }, 'Budget on its ad sets'));
    } else {
      if (num(o.daily) > 0) money$.push(valBtn(r, 'budget', money(o.daily) + ' a day', 'Change the daily budget of ' + o.name));
      if (cbo) money$.push(valBtn(r, 'limits', 'Min ' + (num(o.min) > 0 ? money(o.min) : 'none') + ' · Cap ' + (num(o.cap) > 0 ? money(o.cap) : 'none'), 'Change the minimum and cap of ' + o.name));
    }
    const st = effWord(o);
    const name = h('span', { class: 'mr-cs-n' }, ...keep(level === 'campaign' ? h('small', { class: 'lv' }, cbo ? 'Campaign, one budget' : 'Campaign') : null, h('b', { title: o.name }, o.name), st !== 'On' && st !== 'Off' ? h('small', null, st) : null));
    const open = h('a', { class: 'mr-link', href: adsHref('row=' + encodeURIComponent(id)), 'aria-label': 'Open ' + o.name + ' in Ads' }, 'Open');
    const line = h('div', { class: 'mr-cs-row ' + level }, sw, name, h('span', { class: 'mr-cs-m' }, ...keep(money$)), open);
    const wrap = h('div', { 'data-k': key }, line);
    if (openKey && openKey.key === key) wrap.append(openKey.el);
    return wrap;
  }
  const valBtn = (r, what, text, aria) => { const b = h('button', { type: 'button', class: 'mr-cs-v btn', 'aria-label': aria }, text); b.addEventListener('click', () => openEditor(r, what)); return b; };

  /* the editor under a row: inputs when there is a number to type, the check with Meta, the before and after, Yes */
  function openEditor(r, what) {
    const key = r.level + ':' + r.id;
    const el = h('div', { class: 'mr-cs-ed', role: 'group', 'aria-label': 'Change ' + r.o.name });
    openKey = { key, el };
    draw();
    const msg = h('div', { class: 'mr-cs-msg', role: 'status' });
    const yes = h('button', { type: 'button', class: 'mr-btn pri', disabled: true }, 'Yes, change it');
    const no = h('button', { type: 'button', class: 'mr-btn' }, 'Cancel');
    no.addEventListener('click', () => { openKey = null; draw(); });
    const over = h('input', { type: 'text', maxlength: '200', placeholder: 'Why it should run again', 'aria-label': 'Why it should run again', hidden: true });
    let plan = null, inputs = [], doIt = null, seq = 0;
    const lines = arr => msg.replaceChildren(...arr.filter(Boolean).map(l => h('p', { class: 'mr-cs-l ' + (l.tone || '') }, l.text)));
    const prev = { daily: num(r.o.daily), min: num(r.o.min), cap: num(r.o.cap) };

    if (what === 'budget') {
      const amt = h('input', { type: 'number', min: '1', step: '1', inputmode: 'decimal', value: prev.daily != null ? String(prev.daily) : '', 'aria-label': 'New daily budget' });
      inputs = [h('label', { class: 'mr-cs-in' }, 'Daily budget', amt)];
      doIt = () => checkBudget(+amt.value);
      amt.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
      setTimeout(() => { amt.focus(); amt.select(); }, 30);
    } else if (what === 'limits') {
      const mn = h('input', { type: 'number', min: '0', step: '1', inputmode: 'decimal', value: prev.min != null ? String(prev.min) : '', placeholder: 'none', 'aria-label': 'Daily minimum' });
      const cp = h('input', { type: 'number', min: '0', step: '1', inputmode: 'decimal', value: prev.cap != null ? String(prev.cap) : '', placeholder: 'none', 'aria-label': 'Daily cap' });
      inputs = [h('label', { class: 'mr-cs-in' }, 'Minimum a day', mn), h('label', { class: 'mr-cs-in' }, 'Cap a day', cp)];
      doIt = () => checkLimits(mn.value.trim() === '' ? 0 : +mn.value, cp.value.trim() === '' ? 0 : +cp.value);
      for (const x of [mn, cp]) x.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
      setTimeout(() => mn.focus(), 30);
    } else doIt = () => checkStatus(what);
    const check = h('button', { type: 'button', class: 'mr-btn' }, 'Check');
    check.addEventListener('click', () => run());
    el.replaceChildren(h('div', { class: 'mr-cs-ins' }, ...inputs, inputs.length ? check : null), over, msg, h('div', { class: 'mr-cs-go' }, no, yes));
    if (!inputs.length) run();
    else lines([{ tone: 'note', text: what === 'limits' ? 'Empty or 0 takes a limit off. A minimum makes Meta spend at least that on this set.' : 'Type the new amount, then Check.' }]);

    async function run() {
      const my = ++seq; yes.disabled = true; plan = null; lines([{ tone: 'note', text: 'Checking with Meta...' }]);
      let res; try { res = await doIt(); } catch (e) { res = { error: errOf(e) }; }
      if (my !== seq || !el.isConnected) return;
      if (res.need === 'over_pause') {
        over.hidden = false; over.focus();
        const hd = res.held || {};
        lines([{ tone: 'warn', text: `${hd.by || 'Someone'} turned this off${hd.day ? ' on ' + hd.day : ''}${hd.why ? ', because: ' + hd.why : ''}. Say why it should run again, then Check.` }]);
        if (!inputs.length) { el.querySelector('.mr-cs-ins').replaceChildren(check); }
        return;
      }
      if (res.error) { lines([{ tone: 'bad', text: res.error }]); return; }
      plan = res;
      lines([{ text: res.what }, ...(res.lines || [])]);
      yes.textContent = res.big ? 'Yes, make this big change' : 'Yes, change it';
      yes.classList.toggle('red', !!res.big);
      yes.disabled = false; yes.focus();
    }
    yes.addEventListener('click', async () => {
      if (!plan) return;
      yes.disabled = true; const was = yes.textContent; yes.textContent = 'Writing to Meta...';
      const w = await E.makeEdit(send, plan.plan, plan.why);
      if (w.error) { lines([{ tone: 'bad', text: w.error }]); yes.textContent = was; yes.disabled = false; return; }
      Object.assign(r.o, plan.after);
      openKey = null; draw();
      if (w.warn) toast7({ text: w.warn });
      doneToast(w.summary ? w.summary.charAt(0).toUpperCase() + w.summary.slice(1) : 'Done.', w.writes.length ? () => undoWrites(brand.id, w.writes, ok => { if (ok) { Object.assign(r.o, plan.before); draw(); } }) : null);
    });

    /* the three checks: the body, the dry run, the lines to read before Yes, and what the row shows after */
    async function checkStatus(kind) {
      const why = clientWhy({ kind, level: r.level, name: r.o.name });
      const body = E.statusBody(brand.id, { level: r.level, id: r.id }, kind, why, over.hidden ? '' : over.value.trim());
      if (!over.hidden && over.value.trim().length < 4) return { error: 'Say in a few words why it should run again.' };
      const p = await E.checkEdit(send, body, { sample: isSample() });
      if (p.need === 'over_pause') return p;
      if (p.error) return p;
      const ls = [];
      if (kind === 'pause' && r.level === 'adset' && /new people|prospect/i.test(r.o.name)) ls.push({ tone: 'warn', text: 'House rule: a New people set is not turned off for weak sales. Fix it with new ads instead.' });
      if (kind === 'pause' && r.level === 'campaign') ls.push({ tone: 'warn', text: 'This turns off the whole campaign and every ad set in it.' });
      return { plan: p, why, what: (kind === 'pause' ? 'Turn off ' : 'Turn on ') + r.o.name + '?', lines: ls,
        after: { status: kind === 'pause' ? 'PAUSED' : 'ACTIVE', eff: kind === 'pause' ? 'PAUSED' : 'ACTIVE' }, before: { status: r.o.status, eff: r.o.eff } };
    }
    async function checkBudget(amount) {
      if (!(amount > 0)) return { error: 'Type the new daily budget.' };
      amount = Math.round(amount * 100) / 100;
      const from = prev.daily;
      if (from != null && amount === from) return { error: 'That is the budget it has now.' };
      const why = clientWhy({ kind: 'budget', level: r.level, name: r.o.name, from, to: amount, cur });
      const holder = { level: r.level, id: r.id, daily: from };
      const p = await E.checkEdit(send, E.budgetBody(brand.id, holder, amount, why), { sample: isSample() });
      if (p.error) return p;
      const ls = [];
      const ch = E.changeOf(from, amount);
      if (p.big || ch.big) ls.push({ tone: 'bad', text: E.bigText(p.change != null ? p.change : ch.change) + ' Our rule is 50% at a time.' });
      if (from != null && amount < from) {
        let today = { state: 'unknown' };
        if (!isSample()) {
          try {
            const t = await read('/api/meta/live?act=' + encodeURIComponent(brand.id) + '&campaign=' + encodeURIComponent(r.campaignId) + '&today=' + encodeURIComponent(r.id), { worker: 'ah', fresh: true, maxAge: 0 });
            today = E.todayOf(t, holder);
          } catch {}
        }
        const stop = today.state === 'ok' ? E.cutStopsToday(from, amount, today.spent, cur) : null;
        ls.push(stop || (today.state === 'ok' ? null : { tone: 'warn', text: E.TODAY_UNKNOWN }));
      }
      const min = E.minWarning(holder, amount, live, cur);
      if (min) ls.push({ tone: 'bad', text: min });
      return { plan: p, why, big: !!(p.big || ch.big), what: `Daily budget ${from != null ? money(from) + ' to ' : ''}${money(amount)}.`, lines: ls, after: { daily: amount }, before: { daily: from } };
    }
    async function checkLimits(min, cap) {
      if (!(min >= 0) || !(cap >= 0)) return { error: 'Type a number, or leave it empty for none.' };
      if (min > 0 && cap > 0 && cap < min) return { error: 'The cap has to be at least the minimum.' };
      const same = (a, b) => (a || 0) === (b || 0);
      if (same(min, prev.min) && same(cap, prev.cap)) return { error: 'Those are the limits it has now.' };
      const parts = [];
      if (!same(min, prev.min)) parts.push(min > 0 ? `minimum ${money(min)} a day` : 'no minimum');
      if (!same(cap, prev.cap)) parts.push(cap > 0 ? `cap ${money(cap)} a day` : 'no cap');
      const why = `Set the ${parts.join(' and ')} on the ad set "${String(r.o.name).slice(0, 120)}".`;
      const body = { act: brand.id, kind: 'min_spend', level: 'adset', object: String(r.id), reason: E.reasonOf(why), ...(!same(min, prev.min) ? { min } : {}), ...(!same(cap, prev.cap) ? { cap } : {}) };
      const p = await E.checkEdit(send, body, { sample: isSample() });
      if (p.error) return p;
      const ls = min > (prev.min || 0) ? [{ tone: 'warn', text: 'A minimum makes Meta spend at least that here, even when the set is not selling.' }] : [];
      return { plan: p, why, what: 'Set ' + parts.join(' and ') + '?', lines: ls, after: { min: min || null, cap: cap || null }, before: { min: prev.min, cap: prev.cap } };
    }
  }

  load();
  return box;
}
