/* Production card v4 (2026-12-16): the New brief form, replacing New card. Start from a template or copy a past card,
   then the card's fields (name, brand, product, type, awareness and angle, testing, assignee, due, priority), the idea,
   the rules (one per line) and one block per ad (headline, sub, button, picture, on it, inspo link). Create sits pinned
   at the bottom of the sheet.
   Writes (board7-model newBriefWrites): prod.create { act, text, owner, due } -> prod.save { id, brief } -> prod.field
   { id, priority, angle, testing, idea, rules, tags, ads }. The checks are checkNewBrief (checkNewCard's limits plus the
   ads). */

import { h, ic, swap, button, select, sheet, toast } from '../../kit.js';
import { send, why, cardFor } from './reads.js';
import { said } from './sheet.js';
import { shortDay, FORMATS, PRIORITIES, TESTING, AWARENESS, AD_FIELDS, BRIEF_TEMPLATES, checkNewBrief, newBriefWrites, formFromCard } from './board7-model.js';

const FORMAT_ICON = { Static: 'image', Video: 'video', UGC: 'users', Carousel: 'carousel' };
const blankAd = () => ({ head: '', sub: '', cta: '', vis: '', els: '', inspo: '' });

/** openNewBrief({ brands, act, every, brandName, team, cards, me, onMade(made, f) }) */
export function openNewBrief({ brands = [], act = '', every = false, brandName = '', team = [], cards = [], me = '', onMade } = {}) {
  const list = brands.slice();
  if (!every && !list.some(b => b.value === act)) list.unshift({ value: act, label: brandName || act });
  const f = { title: '', act: every ? '' : act, product: '', format: 'Static', awareness: '', angle: '', testing: '', owner: '', due: '', priority: 'Medium', idea: '', rules: '', ads: [blankAd(), blankAd()], watch: me ? [me] : [] };
  const errs = {};
  const form = h('form', { class: 'b7n c4n', novalidate: 'novalidate' });
  const fld = (label, ctl, key, hint) => h('label', { class: 'f' }, h('span', null, label, hint ? h('span', { class: 'b7n-opt' }, ' ' + hint) : null), ctl, errs[key] = h('span', { class: 'err', role: 'alert' }));
  const txt = (key, ph, { area = false, rows = 3, max = 300 } = {}) => {
    const el = h(area ? 'textarea' : 'input', { type: area ? null : 'text', maxlength: String(max), placeholder: ph, rows: area ? String(rows) : null, autocomplete: 'off' });
    el.value = f[key] || '';
    el.addEventListener('input', () => { f[key] = el.value; if (errs[key] && errs[key].textContent) show(); });
    return el;
  };
  const choice = (key, items, label) => {
    const g = h('div', { class: 'types', role: 'radiogroup', 'aria-label': label });
    const paint = () => swap(g, ...items.map(it => {
      const id = typeof it === 'string' ? it : it.id;
      const b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(f[key] === id), title: it.note || null }, FORMAT_ICON[id] && key === 'format' ? ic(FORMAT_ICON[id]) : null, id);
      b.addEventListener('click', () => { f[key] = f[key] === id && key !== 'format' ? '' : id; paint(); g.querySelector('[aria-checked="true"]')?.focus(); });
      return b;
    }));
    paint();
    return g;
  };

  /* start from: a template, or a past card of this brand (its fields and ads copied, as a new card) */
  const past = cards.filter(c => c.id && c.title).slice(0, 40);
  const startSel = select({ label: 'Start from', value: 'blank', options: [{ value: 'blank', label: 'A blank brief' }, ...BRIEF_TEMPLATES.map(t => ({ value: 't:' + t.id, label: 'Template: ' + t.label })),
    ...past.map(c => ({ value: 'c:' + c.id, label: 'Copy #' + c.num + ' ' + c.title }))], search: past.length > 8, onChange: v => startFrom(v) });
  async function startFrom(v) {
    if (v === 'blank') return;
    if (v.startsWith('t:')) {
      const t = BRIEF_TEMPLATES.find(x => 't:' + x.id === v);
      Object.assign(f, { format: t.format, rules: t.rules.join('\n'), ads: Array.from({ length: t.ads }, blankAd) });
      drawAll(); return;
    }
    const id = v.slice(2);
    try {
      const sh = await cardFor(id);
      const c = past.find(x => x.id === id) || {};
      Object.assign(f, formFromCard(sh, c), { act: f.act || c.act_id || act, due: '' });
      if (!f.ads.length) f.ads = [blankAd()];
      drawAll();
      toast('Copied #' + (c.num || '') + '. Change what is new, then Create.');
    } catch (e) { toast(why(e), { tone: 'bad' }); }
  }

  const adsEl = h('div', { class: 'c4n-ads' });
  function drawAds() {
    swap(adsEl, ...f.ads.map((a, i) => {
      const box = h('fieldset', { class: 'c4n-ad' }, h('legend', null, 'Ad ' + (i + 1)));
      if (f.ads.length > 1) {
        const rm = h('button', { type: 'button', class: 'c4n-rm', 'aria-label': 'Remove ad ' + (i + 1) }, ic('close'));
        rm.addEventListener('click', () => { f.ads.splice(i, 1); drawAds(); });
        box.append(rm);
      }
      for (const [k, label] of AD_FIELDS) {
        const big = k === 'vis' || k === 'els';
        const el = h(big ? 'textarea' : 'input', { type: big ? null : k === 'inspo' ? 'url' : 'text', rows: big ? '2' : null, maxlength: k === 'inspo' ? '2000' : '500', 'aria-label': label + ', ad ' + (i + 1), autocomplete: 'off',
          placeholder: k === 'inspo' ? 'https://' : '' });
        el.value = a[k] || '';
        el.addEventListener('input', () => { a[k] = el.value; });
        box.append(h('label', { class: 'f' + (k === 'head' ? ' wide' : '') }, h('span', null, label), el));
      }
      box.append(errs['ad' + i] = h('span', { class: 'err', role: 'alert' }));
      return box;
    }), (() => {
      const add = h('button', { type: 'button', class: 'c4-addrow' }, ic('plus'), 'Add an ad');
      add.addEventListener('click', () => { f.ads.push(blankAd()); drawAds(); const l = adsEl.querySelectorAll('.c4n-ad'); l[l.length - 1].querySelector('input').focus(); });
      return add;
    })(), errs.ads = h('span', { class: 'err', role: 'alert' }));
  }

  let title, due;
  function drawAll() {
    title = txt('title', 'What is being made, e.g. Yes, the gold wears');
    title.setAttribute('aria-required', 'true');
    const brandSel = select({ label: 'Brand', value: f.act, options: list, search: list.length > 8, onChange: v => { f.act = v; } });
    const ownerSel = select({ label: 'Assignee', value: f.owner, options: [{ value: '', label: 'Nobody yet' }, ...team.map(n => ({ value: n, label: n }))], onChange: v => { f.owner = v; } });
    /* the due date in words ("Dec 20"), the browser's own picker behind it */
    const dueIn = h('input', { type: 'date', class: 'c4-datein', value: f.due || '', tabindex: '-1', 'aria-hidden': 'true' });
    due = h('button', { type: 'button', class: 'c4n-date' }, f.due ? shortDay(f.due) : 'Pick a date', ic('calendar'));
    due.addEventListener('click', () => { try { dueIn.showPicker(); } catch { dueIn.focus(); dueIn.click(); } });
    dueIn.addEventListener('change', () => { f.due = dueIn.value; due.firstChild.textContent = f.due ? shortDay(f.due) : 'Pick a date'; });
    drawAds();
    swap(form,
      fld('Start from', startSel, 'start'),
      fld('Name', title, 'title'),
      h('div', { class: 'two' }, fld('Brand', brandSel, 'act'), fld('Product', txt('product', 'e.g. Ridge 02', { max: 80 }), 'product', 'optional')),
      h('div', { class: 'f', role: 'group', 'aria-label': 'Type' }, h('span', { class: 'lb' }, 'Type'), choice('format', FORMATS, 'Type'), errs.format = h('span', { class: 'err', role: 'alert' })),
      h('div', { class: 'f', role: 'group', 'aria-label': 'Awareness' }, h('span', { class: 'lb' }, 'Awareness and angle', h('span', { class: 'b7n-opt' }, ' optional')), choice('awareness', AWARENESS, 'Awareness'), txt('angle', 'The angle: the reason to buy, in a line')),
      h('div', { class: 'f', role: 'group', 'aria-label': 'Testing' }, h('span', { class: 'lb' }, 'Testing'), choice('testing', TESTING, 'Testing')),
      h('div', { class: 'two' }, fld('Assignee', ownerSel, 'owner', 'optional'), fld('Due date', h('span', { class: 'c4-datew' }, due, dueIn), 'due', 'optional')),
      h('div', { class: 'f', role: 'group', 'aria-label': 'Priority' }, h('span', { class: 'lb' }, 'Priority'), choice('priority', PRIORITIES, 'Priority')),
      fld('Idea', txt('idea', 'The one idea every ad carries, in two lines', { area: true, rows: 3, max: 2000 }), 'idea'),
      fld('Rules', txt('rules', 'One per line, e.g. Real product photos, no AI generations', { area: true, rows: 3, max: 2000 }), 'rules', 'one per line'),
      h('div', { class: 'f' }, h('span', { class: 'lb' }, 'The ads', h('span', { class: 'b7n-opt' }, ' one block per ad; the team sees each as a row on the card')), adsEl));
  }
  drawAll();

  const show = () => {
    const r = checkNewBrief(f);
    for (const k of Object.keys(errs)) if (errs[k]) errs[k].textContent = r.errors[k] || '';
    title.setAttribute('aria-invalid', r.errors.title ? 'true' : 'false');
    return r;
  };
  let busy = false;
  const go = button('Create card', { kind: 'primary', onClick: () => form.requestSubmit() });
  const cancel = button('Cancel', { kind: 'ghost', onClick: () => dlg.close() });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    const r = show();
    if (!r.ok) {
      if (r.errors.title) { title.focus(); return; }
      const bad = form.querySelector('.err:not(:empty)'), at = bad && bad.closest('fieldset, .f');
      const el = at && at.querySelector('input, textarea');
      if (el) el.focus(); else if (bad) bad.scrollIntoView({ block: 'center' });
      return;
    }
    busy = true; go.setAttribute('aria-disabled', 'true');
    const w = newBriefWrites(f);
    let made;
    try { made = await send('prod.create', w.create); }
    catch (err) { busy = false; go.removeAttribute('aria-disabled'); toast(why(err), { tone: 'bad' }); return; }
    let note = '';
    try { await send('prod.save', w.save(made.id, made.num)); } catch (err) { note = ' The brief did not save: ' + why(err); }
    try { await send('prod.field', w.field(made.id, made.num)); } catch (err) { note += ' The ads did not save: ' + why(err); }
    dlg.close();
    toast(said('Card ' + (made.num || '') + ' made in Brief with ' + w.field(made.id, made.num).ads.length + (w.field(made.id, made.num).ads.length === 1 ? ' ad.' : ' ads.') + note), { tone: note ? 'bad' : 'good' });
    if (onMade) onMade(made, f);
  });
  const dlg = sheet({ title: 'New brief', sub: 'It starts in Brief. Each ad becomes a row the team makes and reviews.', body: form, footer: h('div', { class: 'b7n-foot' }, cancel, go), width: 640 });
  dlg.el.classList.add('b7n-sheet', 'c4n-sheet');
  requestAnimationFrame(() => title.focus());
  return dlg;
}

export const NEWBRIEF_CSS = `
:root[data-look="v7"] .c4n { display: grid; gap: 24px; }
:root[data-look="v7"] .c4n .two { gap: 24px 16px; }
:root[data-look="v7"] .c4n .lb { display: block; font-size: var(--fs-13); font-weight: 500; }
:root[data-look="v7"] .c4n .b7n-opt { display: inline; font-size: var(--fs-13); font-weight: 400; color: var(--ink-2); }
:root[data-look="v7"] .c4n .f { display: grid; gap: 8px; }
:root[data-look="v7"] .c4n input[type=text], :root[data-look="v7"] .c4n input[type=url], :root[data-look="v7"] .c4n textarea { background: var(--surface); border-color: var(--line-strong); }
:root[data-look="v7"] .c4n-date { display: inline-flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; height: 38px; padding: 0 12px; border: 1px solid var(--line-strong); border-radius: 9px; background: var(--surface); color: var(--ink); font: inherit; font-size: var(--fs-14); cursor: pointer; }
:root[data-look="v7"] .c4n-date .ic { width: 16px; height: 16px; color: var(--ink-2); }
:root[data-look="v7"] .c4n-date:focus-visible { outline: none; box-shadow: var(--focus); }
:root[data-look="v7"] .c4n textarea { min-height: 0; }
:root[data-look="v7"] .c4n-ads { display: grid; gap: 12px; }
:root[data-look="v7"] .c4n-ad { position: relative; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 12px; margin: 0; padding: 12px 14px 14px; border: 0; border-radius: 12px; background: var(--tile-a); box-shadow: inset 0 0 0 1px var(--line); min-width: 0; }
:root[data-look="v7"] .c4n-ad legend { float: left; width: 100%; padding: 0; margin-bottom: 2px; font-size: var(--fs-13); font-weight: 600; grid-column: 1 / -1; }
:root[data-look="v7"] .c4n-ad .wide, :root[data-look="v7"] .c4n-ad label:has(textarea), :root[data-look="v7"] .c4n-ad .err { grid-column: 1 / -1; }
:root[data-look="v7"] .c4n-ad label.f { font-size: var(--fs-12); color: var(--ink-2); gap: 6px; }
:root[data-look="v7"] .c4n-ad input { height: 34px; }
:root[data-look="v7"] .c4n-rm { position: absolute; top: 8px; right: 8px; display: grid; place-items: center; width: 28px; height: 28px; border: 0; border-radius: 50%; background: none; color: var(--muted); cursor: pointer; }
:root[data-look="v7"] .c4n-rm .ic { width: 14px; height: 14px; }
:root[data-look="v7"] .c4n-rm:focus-visible { outline: none; box-shadow: var(--focus); }
@media (hover: hover) { :root[data-look="v7"] .c4n-rm:hover { background: var(--surface-2); color: var(--ink); } }
@media (max-width: 640px) { :root[data-look="v7"] .c4n-ad { grid-template-columns: minmax(0, 1fr); } }
`;
