/* Brand settings > Goals > Buying calls (Cole 2026-12-10: "no per-brand special rules"). The same card on every brand,
   the agency team only: the switches the Buying check-in reads, saved in the rules doc with one rules.save. Saving asks
   first ("this refreshes every suggestion"), then reads the check-in again so its calls are worked out on the new values.
   Pure parts: buying-model.js. The local parts (numIn, switch7, ask7) come from v7.js through `parts`, so this file does
   not import v7.js back. */
import { h, ic, put } from '../../kit/v7-dom.js';
import { card, btn, select7, toast7 } from '../../kit/v7.js';
import { isSample } from '../../data.js';
import { BUY_STD, buyingSheet, buyingChanges, buyingLines, badBuying } from './buying-model.js';
import { saveBuying } from './reads.js';
import { readCalls, readChips } from '../checkin/reads.js';

const errText = e => (e && (e.message || e.error)) || 'That did not go through. Try again.';
const todayLocal = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

/** -> the card. rules = the saved rules doc (rulesRead); goalRoas = the brand's goal ROAS (the floor when blank). */
export function buyingCard(brand, rules, { ro = false, goalRoas = null, parts, onSaved } = {}) {
  const { numIn, switch7, ask7 } = parts;
  let before = buyingSheet(rules), after = JSON.parse(JSON.stringify(before));
  const count = h('span', { class: 'st7-count', role: 'status' });
  const failEl = h('p', { class: 'st7-note bad', role: 'alert', hidden: '' });
  const saveBtn = btn('Save buying calls', { kind: 'yes', onClick: () => doSave() });
  const paint = () => {
    const n = Object.keys(buyingChanges(before, after)).length;
    saveBtn.disabled = ro || !n;
    saveBtn.querySelector('span').textContent = n ? 'Save ' + n + (n === 1 ? ' change' : ' changes') : 'Save buying calls';
    count.textContent = n ? n + (n === 1 ? ' change not saved yet' : ' changes not saved yet') : 'Saved. The Buying check-in reads these.';
  };
  const typed = key => v => { const t = String(v).trim(); const bad = badBuying(key, t); failEl.hidden = !bad; failEl.textContent = bad || ''; after[key] = t === '' || bad ? null : +t; paint(); };
  const box = (key, o) => numIn({ value: after[key], label: o.label, disabled: ro, std: o.std, prefix: o.prefix, suffix: o.suffix, step: o.step || 1, onInput: typed(key) });
  const line = (word, ...rest) => h('p', { class: 'st7-rule' }, h('b', null, word), ' ', ...rest);

  const nums = h('div', { class: 'st7-rules' },
    line('Break-even MER', 'Store MER under ', box('mer_floor', { label: 'Break-even MER', suffix: 'x', step: 0.05, std: goalRoas ? String(goalRoas) : 'goal' }),
      ' is shown beside every raise. It never hides one: a raise under it is your call.'),
    line('No tiny moves', 'Leave out a budget move smaller than ', box('min_step', { label: 'Smallest budget move', prefix: '$', std: String(BUY_STD.min_step) }), '.'),
    line('Creator floors', 'A creator pool holds at least ', box('creator_pool_floor', { label: 'Creator pool floor', prefix: '$', std: String(BUY_STD.creator_pool_floor) }),
      ' a day and a creator’s own ad set ', box('creator_set_floor', { label: 'Creator set floor', prefix: '$', std: String(BUY_STD.creator_set_floor) }), '. Cuts never go under them.'));

  /* no cuts: a switch, and the reason the check-in shows on every held call */
  const why = h('input', { class: 'st7-txt', type: 'text', maxlength: 300, value: after.no_cuts, placeholder: 'Why, in one line: better ads and a better offer, not a cut', 'aria-label': 'Why there are no cuts', disabled: ro ? '' : null });
  const whyRow = h('div', { class: 'st7-why', hidden: after.no_cuts ? null : '' }, why);
  /* an emptied reason turns the switch off: no cuts always carries its reason */
  why.addEventListener('input', () => { after.no_cuts = why.value.trim(); paint(); });
  why.addEventListener('change', () => { if (!why.value.trim()) { sw1.setAttribute('aria-checked', 'false'); whyRow.hidden = true; } });
  const sw1 = switch7({ on: !!after.no_cuts, label: 'No budget cuts right now', disabled: ro, onChange: on => {
    whyRow.hidden = !on; after.no_cuts = on ? (why.value.trim() || 'No budget cuts on this brand right now. Fix it with the ads, not a cut.') : '';
    if (on && !why.value.trim()) why.value = after.no_cuts; paint(); if (on) why.focus(); return true; } });
  const sw2 = switch7({ on: after.creator_offs === 'suggest', label: 'Creator sets come off only after the creator review', disabled: ro, onChange: on => { after.creator_offs = on ? 'suggest' : 'auto'; paint(); return true; } });
  const row = (label, note, sw) => h('div', { class: 'st7-swl' }, h('span', null, h('b', null, label), h('small', null, note)), sw);

  /* new drops: campaigns the calls treat as a new drop (keep the budget, fix the ads) for 45 days from the date */
  const drops = h('div', { class: 'st7-drops' });
  let CAMPS = null, pickId = null, pickFrom = todayLocal();
  const drawDrops = () => {
    const list = after.drop_campaigns.map(x => h('div', { class: 'st7-swl' },
      h('span', null, h('b', null, x.name || x.id), h('small', null, x.from ? 'A new drop from ' + x.from + ' for 45 days' : 'A new drop')),
      ro ? null : btn('Remove', { kind: 'quiet', onClick: () => { after.drop_campaigns = after.drop_campaigns.filter(y => y.id !== x.id); drawDrops(); paint(); } })));
    const free = (CAMPS || []).filter(c => !after.drop_campaigns.some(x => x.id === c.id));
    const date = h('input', { class: 'st7-txt st7-date', type: 'date', value: pickFrom, 'aria-label': 'New drop from' });
    date.addEventListener('change', () => { pickFrom = date.value || todayLocal(); });
    const adder = ro ? null : CAMPS == null ? h('p', { class: 'st7-sub' }, 'Reading the live campaigns...')
      : !free.length ? h('p', { class: 'st7-sub' }, 'No other live campaign to mark.')
      : h('div', { class: 'st7-add' }, select7({ value: pickId || free[0].id, label: 'Campaign', options: free.map(c => ({ value: c.id, label: c.name })), onChange: v => { pickId = v; } }).button, date,
          btn('Mark as a new drop', { onClick: () => { const id = pickId || free[0].id, c = free.find(x => x.id === id); if (!c) return; after.drop_campaigns = [...after.drop_campaigns, { id: c.id, from: pickFrom, name: c.name }]; pickId = null; drawDrops(); paint(); } }));
    drops.replaceChildren(...(list.length ? list : [h('p', { class: 'st7-sub' }, 'None marked. A campaign named like a drop, or one under 14 days old that has not had 3 days and 3x the goal cost of a sale spent, is already treated as new.')]), adder || '');
  };
  drawDrops();
  if (!ro) readCalls(brand.id).then(r => { CAMPS = ((r.data && r.data.account && r.data.account.campaigns) || []).map(c => ({ id: String(c.id), name: c.name })); drawDrops(); }).catch(() => { CAMPS = []; drawDrops(); });

  async function doSave() {
    const ch = buyingChanges(before, after);
    if (!Object.keys(ch).length || saveBtn.getAttribute('aria-busy')) return;
    if (typeof ch.no_cuts === 'string') ch.no_cuts = ch.no_cuts.trim();
    const ok = await ask7({ title: 'Save and refresh every suggestion?', yes: 'Save and refresh', no: 'Keep editing',
      body: h('div', null, h('ul', { class: 'st7-diff' }, buyingLines(before, after, { goalRoas }).map(t => h('li', null, h('span', null, t)))),
        h('p', { class: 'st7-sub' }, 'The Buying check-in works out every call for ' + brand.name + ' again on these values.' + (isSample() ? ' Sample world: nothing is sent.' : ''))) });
    if (!ok) return;
    saveBtn.setAttribute('aria-busy', 'true'); failEl.hidden = true;
    try {
      await saveBuying(brand, ch);
      before = JSON.parse(JSON.stringify(after)); paint();
      /* the check-in keeps a brand's calls 10 minutes: read it fresh so the next visit shows the new calls */
      await Promise.all([readCalls(brand.id, null, { fresh: true }), readChips({ fresh: true })]).catch(() => null);
      toast7({ text: isSample() ? 'Saved in this tab. Sample world: nothing was sent.' : 'Saved. The Buying check-in has new calls.' });
      onSaved && onSaved();
    } catch (e) { failEl.hidden = false; failEl.textContent = 'Not saved: ' + errText(e); }
    saveBtn.removeAttribute('aria-busy');
  }
  paint();
  const c = card({ title: 'Buying calls', answer: 'The switches the Buying check-in reads for ' + brand.name + '. Every brand has the same ones with the same standard. A blank box uses the standard, shown in gray inside it.' });
  put(c, h('div', { class: 'st7-in' }, nums,
    row('No budget cuts right now', 'Cut calls turn into fix-the-ads calls, with this reason on them', sw1), whyRow,
    row('Creator sets come off only after the creator review', 'The check-in suggests the off instead of making it', sw2),
    h('h3', { class: 'st7-h3' }, 'New drops'), h('p', { class: 'st7-sub' }, 'A new drop is never a cut call for 45 days: the budget holds and the ads get fixed.'), drops,
    ro ? h('p', { class: 'st7-sub' }, 'The agency team sets the buying calls.') : h('div', { class: 'st7-save' }, count, h('span', { class: 'sp' }), failEl, saveBtn)));
  return c;
}
