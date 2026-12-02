/* Creative > Production: Load a Ready card's approved ads into Meta (the same flow and bodies as v5 _load.js):
     1. launch.prep     { act, card_id, adset? }                                  the approved ads, their copy, the ad sets
     2. launch.preview  { act, card_id, adset, cta, ads: [{ file_id, name, link }] }   a dry run, nothing written
     3. launch.create   the same body                                             the ads, made PAUSED
   Two taps: "Check N first (nothing is written)" then "Load N into Meta, paused". The Load body must equal the
   checked body, else it resets to Check (model.js createLoad). Up to 12 ads; an ad with no headline cannot be ticked.
   The worker moves the card to Live only when every approved ad on it is loaded; the answer says so
   (card: { to: 'live' } or { held: true, why }). This page never moves a card to Live itself.
   Undo on a made ad shows only when write.js has 'meta.undo' (Track A); otherwise the Ads Manager link alone. */

import { h, ic, swap, button, statusDot, select, skeleton, toast } from '../../kit.js';
import { WRITES } from '../../write.js';
import { createLoad, cardOutcome, canTick, CTAS, MISSING_SAY, MAX_GO } from './model.js';
import { send, why } from './reads.js';
import { picture, plural, said } from './sheet.js';

const UNDO = Object.prototype.hasOwnProperty.call(WRITES, 'meta.undo');
const SRC_SAY = { shared: 'from the brief', ad: "this ad's own line in the brief", set: 'from the ad set', none: 'not in the brief yet' };

/** openLoad({ sheet, act, card, onDone }): pushes the Load step onto the card's drawer (Back returns to the card). */
export function openLoad({ sheet, act, card, onDone } = {}) {
  const box = h('div', { class: 'ld' }, h('p', { class: 'ps-quiet' }, 'Reading the card, the brief and the ad sets. A few seconds.'), skeleton('row', 3));
  sheet.push({ title: 'Load ' + (card.num || '') + ' into Meta', body: box });
  send('launch.prep', { act, card_id: card.id }).then(P => form(P), e => swap(box, h('p', { class: 'ld-msg bad', role: 'alert' }, why(e))));

  function form(P) {
    const L = createLoad({ act, cardId: card.id, prep: P, send });
    const msg = h('p', { class: 'ld-msg', role: 'status' });
    const dryBox = h('div');
    const rows = h('div', { class: 'ld-ads' });
    const go = button('', { kind: 'primary' });
    const setMsg = (t, tone = '') => { msg.textContent = t || ''; msg.className = 'ld-msg ' + tone; };
    /* busy: a check or a create is in flight (nothing on the sheet may change); prepping: the ad set's prep is read */
    let busy = false, prepping = false;
    const sync = () => {
      const n = L.picked.size, step = L.step();
      if (step === 'check') swap(dryBox);
      go.querySelector('.btn-l').textContent = step === 'load' ? `Load ${n} into Meta, paused` : `Check ${n} first (nothing is written)`;
      const off = busy || prepping || !!L.refusal();
      if (off) go.setAttribute('aria-disabled', 'true'); else go.removeAttribute('aria-disabled');
      [adsetSel, ctaSel].forEach(x => { x.disabled = busy; });
      rows.querySelectorAll('input').forEach(x => { x.disabled = busy || x.dataset.held === '1'; });
      rows.querySelectorAll('[data-row]').forEach(r => r.classList.toggle('off', !L.picked.has(r.dataset.row)));
    };
    const adsetSel = select({ label: 'Ad set', value: L.state.adset,
      options: (P.adsets || []).map(s => ({ value: s.id, label: s.name, note: (s.status === 'ACTIVE' ? 'On' : 'Off') + (s.campaign ? ', ' + s.campaign : '') + (s.id === P.suggested ? ', suggested' : '') })),
      onChange: async v => {
        const no = L.setAdset(v);
        if (no) { setMsg(no, 'bad'); return; }
        setMsg(''); whyEl.textContent = 'Your pick. Reading the links this ad set already uses.';
        prepping = true; sync();
        try {
          const q = await send('launch.prep', { act, card_id: card.id, adset: v });
          if (L.state.adset !== v) return;
          L.applyPrep(q);
          whyEl.textContent = v === P.suggested ? (P.why || '') : 'Your pick.';
          swap(rows, (P.ads || []).map(row));
        } catch (e) { setMsg(why(e), 'bad'); }
        finally { if (L.state.adset === v) prepping = false; sync(); }
      } });
    const whyEl = h('small', null, P.why || '');
    const ctaSel = select({ label: 'Button', value: L.state.cta, options: CTAS.map(([k, l]) => ({ value: k, label: l })), onChange: v => { const no = L.setCta(v); setMsg(no || '', no ? 'bad' : ''); sync(); } });
    const field = (label, f) => h('div', { class: 'ld-f' }, h('span', { class: 'ps-cap' }, label),
      h('p', { class: f && f.value ? '' : 'none' }, (f && f.value) || 'Not in the brief yet'), h('small', null, SRC_SAY[(f && f.source) || 'none'] || ''));
    const row = a => {
      const held = !canTick(a);
      const tick = h('input', { type: 'checkbox', checked: L.picked.has(a.file_id), disabled: held, dataset: { held: held ? '1' : '0' }, 'aria-label': 'Load ad ' + (a.ad || '') });
      tick.addEventListener('change', () => {
        const no = L.tick(a.file_id, tick.checked);
        if (no) { tick.checked = L.picked.has(a.file_id); setMsg(no, 'bad'); } else setMsg('');
        sync();
      });
      const nameIn = h('input', { class: 'inp', value: L.state.names[a.file_id] || '', 'aria-label': 'Name in Meta' });
      nameIn.addEventListener('input', () => { if (L.setName(a.file_id, nameIn.value)) nameIn.value = L.state.names[a.file_id] || ''; sync(); });
      const linkIn = h('input', { class: 'inp', value: L.state.links[a.file_id] || '', placeholder: 'Empty: the brief or ad set link', disabled: held, dataset: { held: held ? '1' : '0' }, 'aria-label': 'Link' });
      linkIn.addEventListener('input', () => { if (L.setLink(a.file_id, linkIn.value)) linkIn.value = L.state.links[a.file_id] || ''; sync(); });
      return h('div', { class: 'ld-ad' + (held ? ' held' : ''), dataset: { row: a.file_id } },
        h('label', { class: 'ld-pick' }, tick),
        picture({ src: a.thumb, art: a.art, video: !!a.video, tall: true }),
        h('div', { class: 'ld-adb' },
          h('div', { class: 'ld-adh' }, h('b', null, 'Ad ' + (a.ad || '')), h('span', null, 'v' + (a.version || 1) + ', ' + (a.format || '')),
            held ? statusDot('bad', (a.missing || []).map(k => MISSING_SAY[k] || k).join('; ')) : null,
            (a.launched || []).length ? statusDot('warn', 'Already in Meta: ' + a.launched.map(l => l.ad_name).join(', ')) : null),
          h('label', { class: 'ld-f' }, h('span', { class: 'ps-cap' }, 'Name in Meta'), nameIn),
          field('Headline', a.headline), field('Primary text', a.primary_text),
          h('label', { class: 'ld-f' }, h('span', { class: 'ps-cap' }, 'Link'), linkIn)));
    };
    swap(rows, (P.ads || []).map(row));

    go.addEventListener('click', async () => {
      if (go.getAttribute('aria-disabled') === 'true') return;
      busy = true; sync();
      try {
        if (L.step() === 'check') {
          setMsg(`Checking ${plural(L.picked.size, 'ad')} with Meta. Nothing is written.`);
          const r = await L.check();
          swap(dryBox, dryView(r, L.state.cta));
          const bad = (r.rows || []).filter(x => !x.ok);
          setMsg(bad.length ? `${plural(bad.length, 'ad')} would fail. Leave ${bad.length === 1 ? 'it' : 'them'} out or fix the brief.` : 'Looks right? Load them. They go in switched off and spend nothing until someone turns them on.', bad.length ? 'bad' : 'ok');
        } else {
          setMsg(`Making ${plural(L.picked.size, 'ad')} in Meta, one after the other.`);
          const r = await L.load();
          await result(r);
          return;
        }
      } catch (e) { setMsg(why(e), 'bad'); if (L.step() === 'check') swap(dryBox); }
      busy = false; sync();
    });

    swap(box,
      h('div', { class: 'ld-box' }, h('b', null, 'Every picked ad goes into one ad set, switched off (paused).'),
        h('span', null, 'Nothing spends until someone turns it on. The headline and words come from the brief.')),
      (P.warnings || []).length ? h('div', { class: 'ld-warn' }, P.warnings.map(w => h('p', null, w))) : null,
      P.can === false ? h('p', { class: 'ld-msg bad' }, 'Our Meta login can read this ad account but cannot change it, so loading is off until that is fixed in Meta.') : null,
      h('div', { class: 'ld-where' },
        h('div', { class: 'ld-f' }, h('span', { class: 'ps-cap' }, 'Ad set it goes into'), adsetSel, whyEl),
        h('div', { class: 'ld-f' }, h('span', { class: 'ps-cap' }, 'Button'), ctaSel, h('small', null, 'The same button on every ad.'))),
      h('div', null, h('h3', null, 'The ads'), h('p', { class: 'ps-quiet' }, `Only approved ads are listed, up to ${MAX_GO} in one go. An ad with no headline in its brief is held back.`)),
      rows, dryBox, msg,
      h('div', { class: 'ld-foot' }, button('Back to the card', { kind: 'ghost', onClick: () => sheet.back() }), go));
    sync();
  }

  function dryView(r, cta) {
    const okRow = (r.rows || []).find(x => x.ok);
    const btn = (CTAS.find(c => c[0] === ((okRow && okRow.cta) || cta)) || [0, (okRow && okRow.cta) || cta])[1];
    return h('div', { class: 'ld-dry' },
      (r.warnings || []).length ? h('div', { class: 'ld-warn' }, r.warnings.map(w => h('p', null, w))) : null,
      h('div', { class: 'ld-ba' },
        h('div', null, h('span', { class: 'ps-cap' }, 'Before'), h('p', null, h('b', null, (r.before && r.before.adset) || 'The ad set')), h('p', null, plural((r.before && r.before.ads) || 0, 'ad'))),
        h('div', null, h('span', { class: 'ps-cap' }, 'After'), h('p', null, h('b', null, (r.after && r.after.adset) || 'The ad set')), h('p', null, plural((r.after && r.after.ads) || 0, 'ad')))),
      h('ul', null, (r.rows || []).map(x => (x.ok ? h('li', null, h('b', null, x.name), ', new and paused') : h('li', { class: 'bad' }, h('b', null, x.name || 'An ad'), ': ' + (x.error || 'would fail'))))),
      okRow ? h('small', null, 'Button: ' + btn) : null);
  }

  async function result(r) {
    const ok = (r.rows || []).filter(x => x.ok), bad = (r.rows || []).filter(x => !x.ok);
    const out = cardOutcome(r);
    const line = x => {
      const undo = UNDO && x.ok && x.launch && x.launch.write ? button('Undo', { size: 'sm', icon: 'undo', onClick: async () => {
        undo.setAttribute('aria-disabled', 'true');
        try { await send('meta.undo', { act, write: x.launch.write }); undo.replaceWith(statusDot('quiet', 'Undone, archived in Meta')); }
        catch (e) { undo.removeAttribute('aria-disabled'); toast(why(e), { tone: 'bad' }); }
      } }) : null;
      return h('div', { class: 'ld-res' },
        h('div', null, x.ok ? statusDot('good', 'Made') : statusDot('bad', 'Not made'), ' ', h('b', null, x.name || 'An ad'), x.ok ? null : ': ' + (x.error || '')),
        h('div', { class: 'ps-acts' }, x.ok && x.ads_manager ? h('a', { class: 'btn secondary sm', href: x.ads_manager, target: '_blank', rel: 'noopener' }, ic('external'), h('span', { class: 'btn-l' }, 'Ads Manager')) : null, undo));
    };
    const where = out.to === 'live' ? 'The card is in Live now.' : out.to === 'held' || out.to === 'error' ? out.why : '';
    swap(box,
      h('h3', null, ok.length ? `Made ${plural(ok.length, 'ad')} in Meta, paused` : 'Nothing was made'),
      h('p', { class: 'ps-quiet' }, [ok.length ? `In "${r.adset || 'the ad set'}". Nothing spends until someone turns ${ok.length === 1 ? 'it' : 'them'} on.` : '',
        bad.length ? `${bad.length} not made; the reason is beside each.` : '', where].filter(Boolean).join(' ')),
      h('div', null, (r.rows || []).map(line)),
      h('div', { class: 'ld-foot' }, button('Done', { kind: 'primary', onClick: () => sheet.close() })));
    toast(said(ok.length ? `Made ${plural(ok.length, 'ad')}, paused. ${where}` : 'Nothing was made.'), { tone: ok.length && out.to !== 'error' ? 'good' : 'bad' });
    if (onDone) { try { await onDone(r); } catch {} }
  }
}
