/* Brand settings (plan Track B, B2). One page, five sections in the address (?s=goals|costs|connections|store|handsoff):
     Goals and ad rules   one sheet: the goal measure, goal ROAS, goal cost per sale, per new customer, per lead, the
                          platform goals, then the ad rules as sentences. The month and sale goals read only. Under it,
                          what each page reads now (goals.js goalFor). Save shows every before and after first.
     Costs                where each cost comes from, and the fixed cost lines (add, edit, remove; the list is read
                          fresh right before each save)
     Connections          one row per source, Shopify from /api/connections with its missing scopes named
     Store source         the mode and its label; the owner changes it, the team reads it. Under it the attribution
                          source (Triple Whale or our own tracking, own tracking PR 4), the same way
     Hands off            the brand's flag and one switch, the owner only
   A client and See as client read the page and save nothing. Every write is a name in write.js (reads.js send). */

import { isV7 } from '../../look.js';
import { h, swap, ic, svgNode, addStyles, button, tabs, segmented, statusDot, pill } from '../../kit.js';
import { block } from '../../kit/blocks.js';
import { empty, skeleton } from '../../kit/states.js';
import { toast, confirm, sheet } from '../../kit/overlay.js';
import { sourceLogo } from '../../icons.js';
import { goalFor } from '../../goals.js';
import { session } from '../../session.js';
import { isSample } from '../../data.js';
import { setWriter } from '../../write.js';
import { DEFAULT_TZ } from '../../window.js';
import { APP_NAME } from '../../config.js';
import { sectionsFor, sectionFor, GOAL_METRICS, NAMES, PLATFORM_KEYS, goalSheet, goalChanges, changeLines, badChanges, valueText, isSet, handsOffState, costSources, lineText, HOW, howOf,
  amountOk, errText, goneError, connectionRows, STORE_MODES, storeView, ATTR_MODES, attrView, attrVisible, perms, MAX_LINES,
  MER_CHANNEL_CHOICES, merChannelsOf, merChannelsNext, merChannelsText } from './model.js';
import { brandsRead, accountsRead, rulesRead, expensesRead, connectionsRead, storeRead, attrRead, saveGoals, saveHandsOff, saveExpenses, saveStore, saveAttr, saveMerChannels } from './reads.js';
import { sampleWrite } from './sample.js';
import { CSS } from './styles.js';
import { renderV7 } from './v7.js';
import { renderAgencySettings } from './agency7.js';

const query = () => new URLSearchParams(String(location.hash).split('?')[1] || '');
function setParam(k, v) {
  const [path, q] = String(location.hash || '#/').split('?');
  const p = new URLSearchParams(q || '');
  if (v == null || v === '') p.delete(k); else p.set(k, v);
  const s = p.toString();
  try { history.replaceState(history.state, '', location.pathname + location.search + path + (s ? '?' + s : '')); } catch {}
}
const SAMPLE_SAID = 'Sample world: saved in this tab only. Nothing was sent.';
const said = j => (isSample() || (j && j.sample) ? SAMPLE_SAID : 'Saved.');
const stamp = (iso, tz = DEFAULT_TZ) => { try { return new Date(iso).toLocaleString('en-US', { timeZone: tz, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch { return ''; } };
const logo = id => svgNode(sourceLogo(id, 18));

let STOP = null;
export default {
  title: 'Brand settings',
  controls: [],
  render(root, ctx) {
    addStyles('st6-css', CSS);
    if (isSample()) setWriter(sampleWrite);
    /* no brand in the agency view: Agency settings (audit 12-06, the old app's page rebuilt here; a client never
       reaches the agency view) */
    if (!ctx.brand && session().role !== 'client' && !session().asClient) { STOP = renderAgencySettings(root, ctx); return; }
    if (isV7()) { STOP = renderV7(root, ctx); return; }
    const brand = ctx.brand;
    if (!brand) { root.append(empty({ title: 'Pick a brand', text: 'Brand settings are kept per brand.', icon: 'gear' })); return; }
    let stopped = false;
    STOP = () => { stopped = true; };
    const P = perms(session(), brand);
    const page = h('div', { class: 'st6' });
    const body = h('div', { class: 'st6-body' });
    /* a client and See as client get Goals and Costs only: Connections, Store source and Hands off are the agency's */
    const list = sectionsFor(session(), 'v6');
    let cur = sectionFor(query().get('s'), session(), 'v6');
    const bar = tabs(list.map(s => ({ id: s.id, label: s.label })), cur, id => { cur = id; setParam('s', id); draw(); }, { label: 'Settings sections', controls: 'st6-panel' });
    body.id = 'st6-panel';
    page.append(bar, body);
    root.append(page);
    const ctxS = { brand, P, redraw: () => draw(), alive: () => !stopped };
    async function draw() {
      swap(body, skeleton('tile', 3));
      const fn = { goals: goalsSection, costs: costsSection, connections: connectionsSection, store: storeSection, handsoff: handsOffSection }[cur];
      let node;
      try { node = await fn(ctxS); } catch (e) { node = empty({ title: 'Could not load this section', text: errText(e), icon: 'alert' }); }
      if (!stopped) swap(body, node);
      /* ?s=costs&at=fixed (Home's Net profit tile, "Add fixed costs"): the first draw lands on the fixed cost lines */
      if (!stopped && landAt && cur === 'costs') { const at = body.querySelector('#st6-' + landAt); landAt = null; if (at) requestAnimationFrame(() => at.scrollIntoView({ block: 'start' })); }
    }
    let landAt = query().get('at') === 'fixed' ? 'fixed' : null;
    draw();
  },
  cleanup() {
    if (STOP) STOP();
    STOP = null;
    /* the sample reader (sample.js) stays on, so Home and Ads show a goal saved here in this tab */
    if (isSample()) setWriter(null);
  },
};

/* ---------- small parts ---------- */
const row = (label, hint, control) => h('div', { class: 'st6-row' }, h('div', { class: 't' }, h('div', { class: 'k' }, label), hint ? h('div', { class: 'hint' }, hint) : null), h('div', { class: 'c' }, control));
function numBox(value, { prefix, suffix, step = 1, label, onInput, width }) {
  const input = h('input', { class: 'st6-num', type: 'number', inputmode: 'decimal', step, min: 0, value: isSet(value) ? String(value) : '', placeholder: 'Not set', 'aria-label': label, style: width ? { width: width + 'px' } : null });
  /* text a number box cannot read (the browser hands '' with badInput) is NaN, so it is refused, never saved as Not set */
  input.addEventListener('input', () => onInput(input.validity && input.validity.badInput ? NaN : input.value === '' ? null : +input.value));
  return h('span', { class: 'st6-box' }, prefix ? h('i', null, prefix) : null, input, suffix ? h('i', null, suffix) : null);
}
const shown = (key, v, measure) => h('b', { class: 'st6-v' + (isSet(v) || key === 'goal_metric' ? '' : ' none') }, valueText(key, v, measure));
const failLine = () => h('p', { class: 'st6-err', role: 'alert', hidden: true });
const showFail = (el, e) => { el.textContent = 'Not saved: ' + errText(e); el.hidden = false; };

/* ---------- 1. goals and ad rules ---------- */
async function goalsSection(S) {
  const { brand, P } = S;
  const [br, rr] = await Promise.all([brandsRead(), rulesRead(brand.id)]);
  const rec = (br.data && (br.data.brands || []).find(b => b.id === brand.id)) || brand;
  if (rr.error && !rr.data) return empty({ title: 'The goals did not load', text: 'The rules read did not answer: ' + errText(rr.error) + ' Nothing is shown rather than a wrong goal.', icon: 'alert' });
  const before = goalSheet(rec, (rr.data && (rr.data.rules || rr.data)) || {});
  const after = { ...before };
  const box = h('div', { class: 'st6-stack' });
  const saveBtn = button('Save goals', { kind: 'primary', onClick: () => doSave() });
  const sayN = h('span', { class: 'st6-n' });
  const fail = failLine();
  const paint = () => {
    const n = goalChanges(before, after).length;
    saveBtn.setAttribute('aria-disabled', n ? 'false' : 'true');
    sayN.textContent = n ? n + (n === 1 ? ' change not saved yet' : ' changes not saved yet') : 'Saved for everyone. Every page reads these goals.';
  };
  let busy = false;
  async function doSave() {
    const list = goalChanges(before, after);
    if (!list.length || busy) return;
    const bad = badChanges(list);
    if (bad.length) { showFail(fail, new Error(bad.join(' '))); return; }
    const ok = await confirm({ title: 'Save these goals?', text: changeLines(list).join('. ') + '. Every page and every person reads the new values right away.' + (isSample() ? ' Sample world: nothing is sent.' : ''), yes: 'Save ' + list.length + (list.length === 1 ? ' change' : ' changes') });
    if (!ok) return;
    busy = true; fail.hidden = true;
    try { await saveGoals(brand, before, after); toast(said()); if (S.alive()) S.redraw(); }
    catch (e) {
      /* part of it saved: the page is redrawn from what is now saved and the toast names what did and did not */
      if (e && e.saved && e.saved.length) { toast('Not all saved: ' + errText(e), { tone: 'bad', ms: 9000 }); if (S.alive()) S.redraw(); }
      else showFail(fail, e);
    }
    busy = false;
  }
  const touched = new Set();
  const edit = (key, o) => (P.save ? numBox(after[key], { ...o, label: NAMES[key], onInput: v => { after[key] = v; touched.add(key); fail.hidden = true; paint(); } }) : shown(key, after[key], after.goal_metric));
  const unitOf = () => (after.goal_metric === 'roas' ? { suffix: 'x', step: 0.05, width: 64 } : { prefix: '$', step: 1, width: 64 });

  const measure = P.save
    ? segmented(GOAL_METRICS.map(m => ({ id: m.id, label: m.label })), after.goal_metric, id => {
      after.goal_metric = id;
      /* a platform goal is in the goal measure: one not typed again is cleared on a change (and back on undo) */
      /* every platform goal, typed or not: one typed in the old unit is not saved as the new one */
      for (const k of PLATFORM_KEYS) { touched.delete(k); after[k] = id === before.goal_metric ? before[k] : null; }
      paint(); drawPlatforms();
    }, { label: 'Goal measure' })
    : shown('goal_metric', after.goal_metric);
  const plat = h('div', { class: 'st6-rows' });
  function drawPlatforms() {
    const u = unitOf();
    const cleared = after.goal_metric !== before.goal_metric && PLATFORM_KEYS.some(k => isSet(before[k]) && !touched.has(k));
    swap(plat, cleared ? h('p', { class: 'st6-warn' }, ic('alert'), 'The platform goals were in the old goal measure, so saving clears them. Type new ones in the new measure, or leave them blank.') : null, ['meta', 'google', 'tiktok'].map(p => row(h('span', { class: 'st6-pl' }, logo(p), NAMES['goal_' + p]),
      'Used instead of the brand goal for ' + NAMES['goal_' + p].replace(' goal', '') + ' ads, in the goal measure (' + (GOAL_METRICS.find(m => m.id === after.goal_metric) || {}).label + ').',
      edit('goal_' + p, u))));
  }
  drawPlatforms();
  const rule = (key, o = {}) => edit(key, { width: 48, ...o });
  const say = (...parts) => h('p', { class: 'st6-say' }, parts);

  /* what every page reads now: the resolver's own answers */
  const reads = h('div', { class: 'st6-reads' }, skeleton('line', 3));
  (async () => {
    const b = session().brands.find(x => x.id === brand.id) || brand;
    const rows = await Promise.all([
      ['Sales', goalFor(b, 'sales')], ['Store MER', goalFor(b, 'store_mer')], ['Meta ROAS', goalFor(b, 'roas', { platform: 'meta' })], ['Meta cost per sale', goalFor(b, 'cpa', { platform: 'meta' })],
    ].map(async ([k, p]) => [k, await p.catch(() => null)]));
    const RUNG = { sale: 'From the sale plan', month: 'From the monthly plan', platform: 'Platform goal on this page', brand: 'Brand goal on this page', none: 'Nothing set' };
    swap(reads, h('table', { class: 'st6-tbl' }, h('thead', null, h('tr', null, h('th', null, 'Number'), h('th', null, 'Goal every page shows'), h('th', null, 'Where it comes from'))),
      h('tbody', null, rows.map(([k, g]) => h('tr', null, h('td', null, k), h('td', null, h('b', null, g ? g.name : 'Goal not loaded')), h('td', { class: 'muted' }, g ? RUNG[g.rung] || '' : ''))))));
  })();

  swap(box,
    block({ title: 'Goals', range: 'What this brand is judged on. Blank means Not set.', share: false },
      h('div', { class: 'st6-rows' },
        row('Goal measure', 'Ad calls judge every ad set on this measure.', measure),
        row(NAMES.target_roas, 'Sales Triple Whale credits to the ads, divided by their spend.', edit('target_roas', { suffix: 'x', step: 0.05, width: 64 })),
        row(NAMES.target_cpa, 'Ad spend for one sale.', edit('target_cpa', { prefix: '$', width: 64 })),
        row(NAMES.goal_ncpa, 'Ad spend for one new customer.', edit('goal_ncpa', { prefix: '$', width: 64 })),
        row(NAMES.goal_cpl, 'Ad spend for one lead.', edit('goal_cpl', { prefix: '$', step: 0.05, width: 64 }))),
      h('h3', { class: 'st6-sub' }, 'Platform goals'), plat),
    /* a client and See as client: no agency in the words (2026-12-01 recheck, ISO-4) */
    block({ title: 'Ad rules', range: (session().role === 'client' || session().asClient) ? 'A 0 or blank box uses the standard rule.' : 'A 0 or blank box uses the agency standard.', share: false },
      say(h('b', null, 'Wait. '), 'Make no call on an ad set until it has spent ', rule('cr_judge_x', { suffix: 'x', step: 0.5 }), ' its goal and run ', rule('cr_min_days', { suffix: 'days' }), '.'),
      say(h('b', null, 'Scale '), 'an ad set with ', rule('cr_scale_buys'), ' or more results on goal.'),
      say(h('b', null, 'Cut '), 'when it spent ', rule('cr_cut_zero_x', { suffix: 'x', step: 0.5 }), ' the goal with no result, or ', rule('cr_cut_spend_x', { suffix: 'x', step: 0.5 }), ' the goal at more than ',
        rule('cr_cut_cpa_x', { suffix: 'x', step: 0.1 }), ' the goal cost. Never while its ROAS beats the goal ROAS.'),
      say(h('b', null, 'A new test '), 'is judged after ', rule('judge_days', { suffix: 'days' }), ' or once it has spent ', rule('judge_spend', { prefix: '$', width: 64 }), '.')),
    P.save ? h('div', { class: 'st6-bar' }, sayN, h('span', { class: 'sp' }), saveBtn, fail) : null,
    merBlock(brand, merChannelsOf(((rr.data && (rr.data.rules || rr.data)) || {}).mer_channels), !P.team),
    block({ title: 'What each page reads', range: 'The goal Home, Ads and Reports show now. Month and sale goals are set on their own plans.', share: false }, reads));
  paint();
  return box;
}

/** Sales that count in MER (Cole 2026-12-07): the brand's rule, each box saves on its own (rules.save mer_channels). */
function merBlock(brand, saved, ro) {
  let cur = merChannelsOf(saved);
  const say = h('p', { class: 'muted', role: 'status' }, 'Counted now: ' + merChannelsText(cur) + '.');
  const box = c => {
    const b = h('input', { type: 'checkbox', class: 'cbx', 'aria-label': c.label + ' counts in MER', disabled: ro ? '' : null });
    b.checked = cur.includes(c.id);
    b.addEventListener('change', async () => {
      const next = merChannelsNext(cur, c.id, b.checked);
      try { await saveMerChannels(brand, next); cur = next; say.textContent = 'Counted now: ' + merChannelsText(cur) + '.'; toast(b.checked ? c.label + ' counts in MER now' : c.label + ' no longer counts in MER'); }
      catch (e) { b.checked = !b.checked; toast('Not saved: ' + errText(e), { tone: 'bad' }); }
    });
    return b;
  };
  const on = h('input', { type: 'checkbox', class: 'cbx', checked: '', disabled: '', 'aria-label': 'Online store counts in MER' });
  return block({ title: 'Sales that count in MER', range: 'Store MER is these sales over all ad spend, the same for everyone. Amazon ads count only when Amazon sales do.', share: false },
    h('div', { class: 'st6-rows' }, row('Online store', 'Always counts.', on), ...MER_CHANNEL_CHOICES.map(c => row(c.label, c.note + '.', box(c)))), say);
}

/* ---------- 2. costs ---------- */
async function costsSection(S) {
  const { brand, P } = S;
  const r = await expensesRead(brand.id);
  if (!r.data) return empty({ title: 'Costs did not load', text: errText(r.error), icon: 'alert' });
  const items = r.data.items || [], src = costSources(r.data.sources);
  const fail = failLine();
  /* -> null when saved, else the words to show. A line someone else already removed is said plainly. */
  const run = async (change, ok, { inSheet = false } = {}) => {
    fail.hidden = true;
    try { const j = await saveExpenses(brand, change); toast(ok + ' ' + said(j)); if (S.alive()) S.redraw(); return null; }
    catch (e) {
      if (e && e.gone) { toast(e.message); if (S.alive()) S.redraw(); return null; }
      if (!inSheet) { showFail(fail, e); toast('Not saved: ' + errText(e), { tone: 'bad' }); }
      return 'Not saved: ' + errText(e);
    }
  };
  const remove = async x => {
    if (!(await confirm({ title: 'Remove ' + x.name + '?', text: 'Removing a line takes it out of every month, past months too, so past profit changes. To stop counting it from now on, edit it and give it an end date instead.', yes: 'Remove', tone: 'bad' }))) return;
    run(list => { if (!list.some(y => String(y.id) === String(x.id))) throw goneError('Already removed.'); return list.filter(y => String(y.id) !== String(x.id)); }, 'Removed.');
  };
  const add = h('div', { class: 'st6-acts' }, P.team ? button('Add a cost', { kind: 'secondary', icon: 'plus', onClick: () => costSheet(null, run), disabled: items.length >= MAX_LINES, title: items.length >= MAX_LINES ? 'Up to ' + MAX_LINES + ' lines. Remove an old one first.' : null }) : null);
  const fixedBlock = block({ title: 'Fixed costs', range: items.length + (items.length === 1 ? ' line' : ' lines') + ', up to ' + MAX_LINES, share: false },
      items.length ? h('div', { class: 'st6-rows' }, items.map(x => row(x.name, [x.category_label || x.category || 'Other', ' · ', 'from ', x.start_date, x.end_date ? ' to ' + x.end_date : '', +x.is_ad_spend ? ' · counts as ad spend' : +x.is_marketing_cost ? ' · marketing cost' : ''].join(''),
        h('span', { class: 'st6-line' }, h('b', null, lineText(x)), P.team ? button('Edit', { kind: 'ghost', size: 'sm', onClick: () => costSheet(x, run) }) : null, P.team ? button('Remove', { kind: 'ghost', size: 'sm', onClick: () => remove(x) }) : null))))
        : h('p', { class: 'muted' }, 'No fixed costs yet.'),
      add, fail);
  fixedBlock.id = 'st6-fixed';
  return h('div', { class: 'st6-stack' },
    block({ title: 'Where each cost comes from', range: 'Last 30 whole days', share: false },
      src.length ? h('div', { class: 'st6-rows' }, src.map(s => row(s.name, s.value, statusDot(s.tone, s.from)))) : h('p', { class: 'muted' }, 'Not read yet.')),
    fixedBlock);
}
function costSheet(x, run) {
  const isNew = !x;
  const today = new Date().toISOString().slice(0, 10);
  const v = x ? { ...x } : { name: '', category: '', kind: 'monthly', amount: '', start_date: today.slice(0, 8) + '01', end_date: null, is_ad_spend: false, is_marketing_cost: false, notes: '' };
  const inp = (label, attrs) => { const i = h('input', { class: 'inp', 'aria-label': label, ...attrs }); return [h('label', { class: 'st6-fl' }, h('span', null, label), i), i]; };
  const [nameL, name] = inp('Name', { type: 'text', maxlength: 80, value: v.name || '', placeholder: 'Warehouse rent' });
  const [catL, cat] = inp('Category', { type: 'text', maxlength: 40, value: v.category_label || v.category || '', placeholder: 'Rent, software, team' });
  const [amtL, amt] = inp('Amount', { type: 'number', inputmode: 'decimal', min: 0, step: 'any', value: v.amount === '' ? '' : String(v.amount) });
  const [startL, start] = inp('Starts', { type: 'date', value: v.start_date || '' });
  const [endL, end] = inp('Ends (optional)', { type: 'date', value: v.end_date || '' });
  const [noteL, note] = inp('Note (optional)', { type: 'text', maxlength: 300, value: v.notes || '' });
  let kind = v.kind || 'monthly';
  const how = segmented(HOW.map(k => ({ id: k.id, label: k.label })), kind, id => { kind = id; }, { label: 'How often', size: 'sm' });
  const ad = h('input', { type: 'checkbox', class: 'cbx', checked: +v.is_ad_spend ? true : null });
  const mk = h('input', { type: 'checkbox', class: 'cbx', checked: !+v.is_ad_spend && +v.is_marketing_cost ? true : null });
  /* ad spend and marketing cost never both */
  ad.addEventListener('change', () => { if (ad.checked) mk.checked = false; });
  mk.addEventListener('change', () => { if (mk.checked) ad.checked = false; });
  const err = h('p', { class: 'st6-err', role: 'alert', hidden: true });
  const go = button(isNew ? 'Add the cost' : 'Save the cost', { kind: 'primary', onClick: async () => {
    if (go.getAttribute('aria-busy')) return;
    const line = { ...(x && x.id ? { id: x.id } : {}), name: name.value.trim(), category: cat.value.trim(), kind, amount: amt.value, start_date: start.value, end_date: end.value || null, is_ad_spend: ad.checked, is_marketing_cost: !ad.checked && mk.checked, notes: note.value.trim() };
    if (!line.name) { err.textContent = 'Give the cost a name.'; err.hidden = false; return; }
    if ((amt.validity && amt.validity.badInput) || !amountOk(line.amount)) { err.textContent = 'Type the amount as a plain number, like 1200 or 49.50.'; err.hidden = false; return; }
    line.amount = +line.amount;
    if (howOf(kind).unit === 'pct' && +line.amount > 100) { err.textContent = 'A percentage cannot be more than 100.'; err.hidden = false; return; }
    if (!line.start_date) { err.textContent = 'Pick the date it starts.'; err.hidden = false; return; }
    /* the sheet stays open until the save lands; a refusal shows in it */
    err.hidden = true; go.setAttribute('aria-busy', 'true');
    const bad = await run(list => {
      if (isNew) return [...list, line];
      if (!list.some(y => String(y.id) === String(x.id))) throw goneError('This line was removed by someone else. Nothing was saved.');
      return list.map(y => (String(y.id) === String(x.id) ? { ...y, ...line, category_label: line.category } : y));
    }, isNew ? 'Added.' : 'Saved.', { inSheet: true });
    go.removeAttribute('aria-busy');
    if (bad) { err.textContent = bad; err.hidden = false; } else sh.close();
  } });
  const sh = sheet({ title: isNew ? 'Add a fixed cost' : 'Edit ' + x.name, body: h('div', { class: 'st6-form' }, nameL, catL, h('div', { class: 'st6-fl' }, h('span', null, 'How often'), how), amtL,
    h('div', { class: 'st6-two' }, startL, endL), h('label', { class: 'cbl' }, ad, h('span', null, 'Counts as ad spend')),
    h('label', { class: 'cbl' }, mk, h('span', null, 'Marketing cost (counts in Fully loaded MER only)')), noteL, err, h('div', { class: 'st6-acts' }, go)) });
}

/* ---------- 3. connections ---------- */
async function connectionsSection(S) {
  const { brand } = S;
  const [br, cr] = await Promise.all([brandsRead(), connectionsRead()]);
  const rec = (br.data && (br.data.brands || []).find(b => b.id === brand.id)) || brand;
  const shop = cr.data ? (cr.data.clients || []).find(c => c.act_id === brand.id) || null : null;
  const rows = connectionRows(rec, shop, { plain: isV7() });
  const tz = brand.tz || DEFAULT_TZ;
  return h('div', { class: 'st6-stack' },
    block({ title: 'Connections', range: 'Every source this brand reads', share: false },
      cr.error && !cr.data ? h('p', { class: 'st6-warn' }, ic('alert'), 'The Shopify read did not answer: ' + errText(cr.error)) : null,
      h('div', { class: 'st6-rows' }, rows.map(c => h('div', { class: 'st6-con' },
        h('div', { class: 'nm' }, logo(c.logo || c.id), h('span', null, h('b', null, c.name), c.note ? h('small', null, c.note) : null)),
        h('div', { class: 'st' }, statusDot(c.tone, c.label),
          c.missing && c.missing.length ? h('div', { class: 'scopes' }, c.missing.map(s => pill('warn', s))) : null),
        h('div', { class: 'meta' },
          c.days != null && c.id === 'shopify' && c.state !== 'none' ? h('span', null, c.days + ' days of orders') : null,
          c.lastSync ? h('span', null, 'Last read ' + stamp(c.lastSync, tz)) : null,
          c.error ? h('span', { class: 'bad' }, 'Last error: ' + c.error) : null,
          c.install ? button(c.state === 'none' ? 'Install in Shopify' : 'Open in Shopify', { kind: 'secondary', size: 'sm', href: c.install, iconRight: 'external' }) : null))))));
}

/* ---------- 4. store source ---------- */
async function storeSection(S) {
  const { brand, P } = S;
  const r = await storeRead(brand.id);
  if (!r.data) return empty({ title: 'The store source did not load', text: errText(r.error), icon: 'alert' });
  const v = storeView(r.data);
  const fail = failLine();
  const control = P.owner
    ? segmented(STORE_MODES.map(m => ({ id: m.id, label: m.label })), v.mode, async id => {
      if (id === v.mode) return;
      const m = STORE_MODES.find(x => x.id === id);
      const ok = await confirm({ title: 'Read store sales from ' + m.label + '?', text: 'Was ' + v.modeLabel + '. ' + m.hint + ' Every page and client report reads it.', yes: 'Change it' });
      if (!ok) { control.set(v.mode); return; }
      try { const j = await saveStore(brand, id); toast(said(j)); if (S.alive()) S.redraw(); }
      catch (e) { control.set(v.mode); showFail(fail, e); }
    }, { label: 'Store source' })
    : h('b', null, v.modeLabel);
  return h('div', { class: 'st6-stack' }, block({ title: 'Store source', range: 'Where store sales are read from', share: false },
    h('div', { class: 'st6-rows' },
      row('Mode', (STORE_MODES.find(m => m.id === v.mode) || {}).hint, control),
      row('Reading now', 'What the last 30 days were read from.', h('b', null, v.label || 'Not read yet'))),
    P.owner ? fail : h('p', { class: 'st6-ro' }, ic('lock'), 'Only the owner changes the store source.')), attrVisible(S.P) ? await attrBlock(S) : null);
}

/* The attribution source: where Sales, ROAS and CPA are credited from when a page names no model. */
async function attrBlock(S) {
  const { brand, P } = S;
  const r = await attrRead(brand.id);
  if (!r.data) return empty({ title: 'The attribution source did not load', text: errText(r.error), icon: 'alert' });
  const v = attrView(r.data);
  const fail = failLine();
  const control = P.owner
    ? segmented(ATTR_MODES.map(m => ({ id: m.id, label: m.label })), v.mode, async id => {
      if (id === v.mode) return;
      const m = ATTR_MODES.find(x => x.id === id);
      const ok = await confirm({ title: 'Credit sales with ' + m.label + '?', text: 'Was ' + v.modeLabel + '. ' + m.hint + ' Spend never changes.', yes: 'Change it' });
      if (!ok) { control.set(v.mode); return; }
      try { const j = await saveAttr(brand, id); toast(said(j)); if (S.alive()) S.redraw(); }
      catch (e) { control.set(v.mode); showFail(fail, e); }
    }, { label: 'Attribution source' })
    : h('b', null, v.modeLabel);
  const seen = v.share == null ? 'No joined orders yet' : Math.round(v.share * 100) + '% of ' + v.orders + ' orders have a touch';
  return block({ title: 'Attribution source', range: 'Where Sales, ROAS and CPA are credited from', share: false },
    h('div', { class: 'st6-rows' },
      row('Mode', (ATTR_MODES.find(m => m.id === v.mode) || {}).hint, control),
      row(APP_NAME + ' tracking', v.from ? 'Rows since ' + v.from + '. Last 14 days.' : 'No rows from our own tracking yet.', h('b', null, seen))),
    P.owner ? fail : h('p', { class: 'st6-ro' }, ic('lock'), 'Only the owner changes the attribution source.'));
}

/* ---------- 5. hands off ---------- */
async function handsOffSection(S) {
  const { brand, P } = S;
  const r = await accountsRead();
  const row0 = r.data && (r.data.accounts || []).find(a => a.act_id === brand.id);
  if (!row0) return empty({ title: 'Hands off did not load', text: r.error ? errText(r.error) : 'The brand was not in the answer.', icon: 'alert' });
  const st = handsOffState(row0.goals, brand.id);
  const fail = failLine();
  const flip = async () => {
    const on = !st.on;
    const ok = await confirm({ title: on ? 'Turn hands off on?' : 'Turn hands off off?', text: on ? 'No calls on this brand anywhere: no Yes, Approve or pause rows, only read only lines.' : 'Calls come back on every page for this brand.', yes: on ? 'Turn on' : 'Turn off', tone: on ? 'bad' : undefined });
    if (!ok) return;
    fail.hidden = true;
    try { await saveHandsOff(brand, on); toast(said()); if (S.alive()) S.redraw(); }
    catch (e) { showFail(fail, e); }
  };
  return h('div', { class: 'st6-stack' }, block({ title: 'Hands off', range: 'No calls are made on a hands off brand', share: false },
    h('div', { class: 'st6-rows' },
      row('State', st.saved ? 'Saved on the brand.' : 'Not saved. The server default applies.', h('b', null, (st.on ? 'Hands off' : 'Calls on') + (st.saved ? '' : ' (server default)'))),
      P.owner ? row('Change it', 'The owner only. Asks first.', button(st.on ? 'Turn hands off off' : 'Turn hands off on', { kind: 'secondary', onClick: flip })) : null),
    P.owner ? fail : h('p', { class: 'st6-ro' }, ic('lock'), 'Only the owner changes hands off.')));
}
