/* Agency > All brands > Best sends and ads (Hiro's picture tab). One question: what worked best across every brand?
   One job: see the winning ads and emails side by side, as pictures, and open the one to copy from.

   Top to bottom:
     the question, the span toggle (Last 7 days | Last 30 days, ?days=30)
     Best ads       the 12 Meta ads with the most credited sales across every brand: the cover, the brand, the name,
                    sales, ROAS, spend. A tile opens the ad in its brand's Ads > Meta.
     Best emails    the 8 Klaviyo campaign sends with the most sales: a small picture of the email (a text shows its
                    words), the brand, the subject, sales and sales per person sent to. A tile opens the send.
     each card says which brands were not counted and why (a failed read is never a zero)
   Reads: best-reads.js. Ranking and words: best-model.js. No writes. The team and the owner only. */

import { h } from '../../kit/v7-dom.js';
import { card, seg, stateBox, pageAsk, rise, skeleton7 } from '../../kit/v7.js';
import { addStyles, empty, put, swap, errorState } from '../../kit.js';
import { isV7 } from '../../look.js';
import { refresh } from '../../router.js';
import { adCreatives } from '../../metrics.js';
import { money as fmtMoney, x as fmtX } from '../../fmt.js';
import { canOpen } from '../approvals/model.js';
import { hashQuery, setParams } from '../plan/style.js';
import { messageFor } from '../email/reads.js';
import { FRAME_SANDBOX, safeDoc, shortDay } from '../email/v7-model.js';
import { addAgency7Css } from '../approvals/style7.js';
import { loadBest } from './best-reads.js';
import { setChoice } from '../../window.js';
import { SPANS, spanFrom, bestAds, bestSends, leaderLine, mixedCurrency } from './best-model.js';

const money = (v, cur) => fmtMoney(v, { cur, cents: false });
const perPersonFmt = (v, cur) => fmtMoney(v, { cur, cents: true });

const CSS = `
.bs7 .bs7-top { display: flex; justify-content: flex-end; margin: 0 0 12px; }
.bs7 .bs7-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 12px; padding: 4px 20px 8px; }
.bs7 .bs7-t { position: relative; display: grid; grid-template-rows: auto 1fr; gap: 8px; padding: 8px; min-width: 0; border: 1px solid var(--line); border-radius: var(--r3); background: var(--surface); color: var(--ink); text-decoration: none; touch-action: manipulation; -webkit-tap-highlight-color: transparent; transition: background-color 180ms var(--ease-out, ease-out), transform 100ms var(--ease-out, ease-out); }
@media (hover: hover) and (pointer: fine) { .bs7 .bs7-t:hover { background: var(--row-hover); } }
.bs7 .bs7-t:active { transform: scale(.985); }
.bs7 .bs7-t:focus-visible { outline: 2px solid var(--ember); outline-offset: 2px; }
.bs7 .bs7-pic { position: relative; aspect-ratio: 4 / 5; overflow: hidden; border-radius: 8px; background: var(--sunk); display: grid; place-items: center; }
.bs7 .bs7-pic img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.bs7 .bs7-pic iframe { position: absolute; top: 0; left: 0; width: 400%; height: 400%; border: 0; transform: scale(.25); transform-origin: 0 0; pointer-events: none; background: #fff; }
.bs7 .bs7-sms { padding: 10px; font-size: var(--t1); color: var(--ink-2); overflow: hidden; display: -webkit-box; -webkit-line-clamp: 10; -webkit-box-orient: vertical; align-self: start; }
.bs7 .bs7-none { font-size: var(--t1); color: var(--muted); padding: 8px; text-align: center; }
.bs7 .bs7-rank { position: absolute; top: 14px; left: 14px; z-index: 1; min-width: 24px; height: 24px; padding: 0 6px; border-radius: var(--pill); display: grid; place-items: center; font: 600 var(--t1)/1 var(--body, inherit); background: color-mix(in oklab, var(--ink) 78%, transparent); color: var(--surface); font-variant-numeric: tabular-nums; }
.bs7 .bs7-rank.one { background: var(--ember); color: #fff; }
.bs7 .bs7-play { position: absolute; right: 8px; bottom: 8px; padding: 2px 8px; border-radius: var(--pill); font-size: var(--t1); background: color-mix(in oklab, var(--ink) 70%, transparent); color: var(--surface); }
.bs7 .bs7-txt { display: grid; gap: 2px; min-width: 0; align-content: start; }
.bs7 .bs7-brand { font-size: var(--t1); color: var(--muted); font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bs7 .bs7-name { font-size: var(--t2); font-weight: 600; line-height: 1.3; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow-wrap: anywhere; }
.bs7 .bs7-v { font-size: var(--t3); font-weight: 600; font-variant-numeric: tabular-nums; margin-top: 2px; }
.bs7 .bs7-s { font-size: var(--t1); color: var(--ink-2); font-variant-numeric: tabular-nums; }
.bs7 .bs7-miss { margin: 4px 20px 16px; color: var(--muted); font-size: var(--t1); line-height: 1.5; }
.bs7 .bs7-src { margin: 4px 20px 20px; color: var(--muted); font-size: var(--t1); line-height: 1.5; max-width: 90ch; }
.bs7 .bs7-empty { padding: 8px 20px 16px; }
@media (max-width: 760px) {
  .bs7 .bs7-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; padding-left: 12px; padding-right: 12px; }
  .bs7 .bs7-miss, .bs7 .bs7-src { margin-left: 16px; margin-right: 16px; }
}
@media (prefers-reduced-motion: reduce) { .bs7 .bs7-t:active { transform: none; } }
`;

const missLine = missed => (missed.length ? h('p', { class: 'bs7-miss' }, 'Not counted: ' + missed.map(m => m.name + ' (' + m.why + ')').join(', ') + '.') : null);
const rank = i => h('span', { class: 'bs7-rank' + (i === 0 ? ' one' : ''), 'aria-hidden': 'true' }, String(i + 1));

function adTile(r, i) {
  const pic = h('span', { class: 'bs7-pic' }, r.thumb ? h('img', { src: r.thumb, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' }) : h('span', { class: 'bs7-none' }, 'No picture yet'),
    r.video ? h('span', { class: 'bs7-play' }, 'Video') : null);
  const s = [r.roas != null ? fmtX(r.roas, 1) + ' ROAS' : null, r.spend != null ? money(r.spend, r.cur) + ' spent' : null].filter(Boolean).join(', ');
  const a = h('a', { class: 'bs7-t', href: r.href, 'aria-label': (i + 1) + '. ' + r.brand + ', ' + r.name + ', ' + money(r.sales, r.cur) + ' in sales' + (s ? ', ' + s : '') + '. Opens the ad.' },
    rank(i), pic, h('span', { class: 'bs7-txt' }, h('span', { class: 'bs7-brand' }, r.brand), h('span', { class: 'bs7-name', title: r.name }, r.name),
      h('span', { class: 'bs7-v' }, money(r.sales, r.cur)), s ? h('span', { class: 'bs7-s' }, s) : null));
  a.picSlot = pic;
  return a;
}

function sendTile(r, i) {
  const stage = h('span', { class: 'bs7-pic' }, skeleton7('line'));
  const s = [r.sent ? shortDay(r.sent) : null, r.channel === 'sms' ? 'Text' : null, r.perPerson != null ? perPersonFmt(r.perPerson, r.cur) + ' per person' : null].filter(Boolean).join(', ');
  const a = h('a', { class: 'bs7-t', href: r.href, 'aria-label': (i + 1) + '. ' + r.brand + ', ' + r.name + ', ' + money(r.sales, r.cur) + ' in sales' + (s ? ', ' + s : '') + '. Opens the send.' },
    rank(i), stage, h('span', { class: 'bs7-txt' }, h('span', { class: 'bs7-brand' }, r.brand), h('span', { class: 'bs7-name', title: r.name }, r.name),
      h('span', { class: 'bs7-v' }, money(r.sales, r.cur)), s ? h('span', { class: 'bs7-s' }, s) : null));
  return { a, stage, r };
}

/* the email pictures: read two at a time (the worker keeps each sent message 30 days); a text shows its words */
function fillSends(slots, alive) {
  let i = 0;
  const next = () => {
    const x = slots[i++];
    if (!x || !alive()) return;
    messageFor(x.r.brandRef, x.r.messageId).then(res => {
      const msg = res && res.data;
      if (!msg || res.error) x.stage.replaceChildren(h('span', { class: 'bs7-none' }, 'No picture from Klaviyo'));
      else if (msg.html && x.r.channel !== 'sms') x.stage.replaceChildren(h('iframe', { inert: '', title: 'The email: ' + x.r.name, sandbox: FRAME_SANDBOX, referrerpolicy: 'no-referrer', tabindex: '-1', 'aria-hidden': 'true', srcdoc: safeDoc(msg.html) }));
      else x.stage.replaceChildren(h('span', { class: 'bs7-sms' }, msg.text || 'No text'));
    }).catch(() => x.stage.replaceChildren(h('span', { class: 'bs7-none' }, 'No picture from Klaviyo'))).finally(next);
  };
  next(); next();
}

let DRAWN = 0, FOCUS_SPAN = false;
/* a tile opens its brand's page on the same dates as this page, so the ad or send is on it (the dates are saved, like any pick) */
const sameDates = (box, span) => box.addEventListener('click', e => { if (e.target.closest('a.bs7-t')) setChoice({ preset: span.preset, from: null, to: null }); });
function renderV7(el, ctx, d) {
  addAgency7Css();
  addStyles('best-v7', CSS);
  ctx.setHead({ title: 'All brands' });
  if (!d || d.refused) { el.replaceChildren(h('div', { class: 'l7 ag7' }, stateBox({ kind: 'noaccess', title: 'The team\'s page', text: 'Best sends and ads is for the team.' }))); return; }
  const my = ++DRAWN, alive = () => my === DRAWN && el.isConnected !== false;
  const span = d.span;
  const page = h('div', { class: 'l7 ag7 bs7' });
  const toggle = seg({ label: 'Dates', value: span.id, items: SPANS.map(s => ({ id: s.id, label: s.label })),
    onChange: id => { FOCUS_SPAN = true; setParams({ days: id === '7' ? null : id }); refresh(); } });
  page.append(pageAsk({ q: 'What worked best across every brand?' }), h('div', { class: 'bs7-top' }, toggle));

  /* ---- best ads ---- */
  const A = bestAds(d.ads, { top: 12 });
  const ac = card({ title: 'Best ads', win: span.label, cls: 'ag7-w12', sub: 'The Meta ads that were credited with the most sales, across every brand. Press one to open it.',
    answer: A.rows.length ? leaderLine(A.rows, 'ad') : null });
  const tiles = A.rows.map(adTile);
  ac.append(A.rows.length ? h('div', { class: 'bs7-grid' }, tiles) : h('div', { class: 'bs7-empty' }, stateBox({ kind: 'empty', title: 'No ad was credited with a sale', text: 'No Meta ad across the brands has a credited sale in ' + span.label.toLowerCase() + '.' })));
  put(ac, missLine(A.missed));
  ac.append(h('p', { class: 'bs7-src' }, 'Sales are Triple Whale’s last click credit for each ad, on the day of the order, for every brand. Spend is Meta’s own. Each brand’s own ' + span.label.toLowerCase() + ', in its own time zone. Meta only for now. Opening one sets the dates to ' + span.label.toLowerCase() + '.' + (mixedCurrency(A.rows) ? ' Brands sell in more than one currency; each is ranked on its own numbers, not converted.' : '')));
  page.append(rise(ac, 0));

  /* ---- best emails ---- */
  const S = bestSends(d.sends, { top: 8 });
  const sc = card({ title: 'Best emails and texts', win: span.label, cls: 'ag7-w12', sub: 'The campaign sends that sold the most, across every brand, as people saw them. Press one to open it.',
    answer: S.rows.length ? leaderLine(S.rows, 'send') : null });
  const slots = S.rows.map(sendTile);
  sc.append(S.rows.length ? h('div', { class: 'bs7-grid' }, slots.map(x => x.a)) : h('div', { class: 'bs7-empty' }, stateBox({ kind: 'empty', title: 'No send sold yet', text: 'No campaign send across the brands has Klaviyo sales in ' + span.label.toLowerCase() + '.' })));
  put(sc, missLine(S.missed));
  sc.append(h('p', { class: 'bs7-src' }, 'Sales are Klaviyo’s count for each send (orders Klaviyo ties to the send), not Triple Whale’s. Klaviyo lists each brand’s newest 60 sends. Flows are not included. Opening one sets the dates to ' + span.label.toLowerCase() + '.' + (mixedCurrency(S.rows) ? ' Brands sell in more than one currency; each is ranked on its own numbers, not converted.' : '')));
  page.append(rise(sc, 1));
  sameDates(page, span);
  el.replaceChildren(page);
  if (FOCUS_SPAN) { FOCUS_SPAN = false; const r = toggle.querySelector('[role="radio"][aria-checked="true"]'); if (r) requestAnimationFrame(() => r.focus()); }

  if (slots.length) fillSends(slots, alive);
  /* covers the creative read has not stored yet: asked once, swapped in place */
  const want = A.rows.filter(r => !r.thumb).map(r => r.id);
  if (want.length) adCreatives(want).then(got => {
    if (!alive()) return;
    A.rows.forEach((r, i) => { const c = got.get(r.id); if (c && c.thumb && !r.thumb) tiles[i].picSlot.replaceChildren(h('img', { src: c.thumb, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' }), r.video ? h('span', { class: 'bs7-play' }, 'Video') : null); });
  }).catch(() => null);
}

export default {
  title: 'Best sends and ads',
  controls: [],
  async load(ctx) {
    if (!canOpen(ctx.session)) return { refused: true };
    if (!isV7()) return { old: true };
    return loadBest(ctx.session.brands, spanFrom(hashQuery()));
  },
  cleanup() { DRAWN++; },
  render(el, ctx, d) {
    if (d && d.old) { ctx.setHead({ title: 'All brands' }); return put(el, empty({ title: 'Best sends and ads is in the new look', text: 'Switch on the new look from the top bar to see every brand’s best ads and emails.' })); }
    el.replaceChildren();
    try { renderV7(el, ctx, d); } catch (e) { console.error(e); swap(el, errorState({ title: 'Could not draw Best sends and ads', text: (e && e.message) || '' })); }
  },
};
