/* The ad card (one card everywhere), the ad detail body, and the call chip (spec 5.7).
   The thumb opens the lightbox; anything else opens the detail in a sheet. Neither leaves the page.
   v6 never sends an action: the Yes button is drawn disabled with the reason. */

import { srcIcon, swap, h, ic, svgNode, button, tooltip, pill, statusDot, valueText, modelName } from '../kit.js';
import { sheet, lightbox } from './overlay.js';
import { lineChart, legend } from './charts.js';
import { skeleton, errorState, empty } from './states.js';
import { sourceLogo } from '../icons.js';
import { fmtValue, money, num, pct, x, relativeTime, NONE } from '../fmt.js';

const ok = v => v != null && isFinite(v);
const logo = (id, size = 12) => (id ? srcIcon(id, { size }) : null);
const FORMAT = { video: 'Video', image: 'Image', carousel: 'Carousel' };

/* Which way is good for each ad number, for goal coloring. */
const STAT = {
  spend: { label: 'Spend', format: 'money', src: 'platform' },
  roas: { label: 'ROAS', format: 'ratio', better: 'up', goal: 'roas', src: 'result' },
  cpa: { label: 'CPA', format: 'money', better: 'down', goal: 'cpa', src: 'result' },
  purchases: { label: 'Sales', format: 'count', src: 'result' },
  revenue: { label: 'Sales value', format: 'money', src: 'result' },
  ctr: { label: 'CTR', format: 'pct', src: 'platform' },
  cpm: { label: 'CPM', format: 'money', src: 'platform' },
  hook: { label: 'Hook', format: 'pct', src: 'platform' },
  hold: { label: 'Hold', format: 'pct', src: 'platform' },
  frequency: { label: 'Frequency', format: 'ratio_plain', src: 'platform' },
};
const fmtStat = (k, v) => { const s = STAT[k]; if (!ok(v)) return NONE; if (s.format === 'ratio_plain') return num(v, 2); return fmtValue(v, s.format); };
const resultSrc = ad => ad.attribution && ad.attribution !== 'platform' ? 'triple_whale' : (ad.source && ad.source.id) || 'meta';
function toneOf(k, v, goal) {
  const s = STAT[k];
  if (!s || !s.goal || !goal || goal.value == null || !ok(v)) return '';
  if (s.goal === 'roas' && goal.measure !== 'roas') return '';
  if (s.goal === 'cpa' && !['cpa', 'ncpa'].includes(goal.measure)) return '';
  const good = s.better === 'up' ? v >= goal.value : v <= goal.value;
  return good ? 'good' : 'bad';
}

/** callChip(call, { onOpen }): label and tone; hover shows the reason and the rule. Expired reads 'Old read'. */
export function callChip(call, { onOpen } = {}) {
  if (!call) return null;
  const expired = call.expired;
  const tone = expired ? 'quiet' : call.tone || 'quiet';
  const el = h(onOpen ? 'button' : 'span', { class: 'call ' + tone + (call.origin === 'ai' ? ' ai' : ''), type: onOpen ? 'button' : null, tabindex: onOpen ? null : '0' },
    call.origin === 'ai' && h('span', { class: 'call-ai', 'aria-label': 'AI suggestion' }, ic('ai')),
    h('span', null, expired ? 'Old read' : call.label),
    h('span', { class: 'sr' }, expired ? ', this suggestion is past its window' : ', ' + (call.reason || '')));
  tooltip(el, () => [h('b', null, (expired ? 'Old read: ' : '') + call.label), call.reason && h('span', null, call.reason), call.rule && h('span', { class: 'tip-f' }, 'Rule: ' + call.rule), call.goal && call.goal.name && h('span', { class: 'tip-m' }, 'Judged against ' + call.goal.name)].filter(Boolean));
  if (onOpen) el.addEventListener('click', e => { e.stopPropagation(); onOpen(call); });
  return el;
}

function thumbBox(ad, size) {
  const media = ad.thumb ? h('img', { src: ad.thumb, alt: '', loading: 'lazy', width: size === 'sm' ? 48 : 320, height: size === 'sm' ? 60 : 400 })
    : h('span', { class: 'ph' }, ic(ad.mediaType === 'video' ? 'video' : ad.mediaType === 'carousel' ? 'carousel' : 'image'), size !== 'sm' && h('span', null, 'No preview'));
  const b = h('button', { type: 'button', class: 'ad-th', 'aria-label': (ad.mediaType === 'video' ? 'Play ' : 'View ') + ad.name }, media,
    size !== 'sm' && ad.mediaType && h('span', { class: 'ad-fmt' }, FORMAT[ad.mediaType] || ad.mediaType),
    ad.mediaType === 'video' && h('span', { class: 'ad-play', 'aria-hidden': 'true' }, ic('play')));
  b.addEventListener('click', e => { e.stopPropagation(); openMedia(ad); });
  return b;
}
const openMedia = ad => lightbox([{ kind: ad.mediaType === 'video' ? 'video' : 'image', url: ad.mediaType === 'video' ? ad.videoUrl : (ad.full || ad.thumb), poster: ad.thumb, name: ad.name }]);

/** adCard(ad, { size: 'md'|'sm'|'lg', onOpen, metrics: ['spend', 'roas', 'cpa'], goal, mode }) */
export function adCard(ad, { size = 'md', onOpen, metrics = ['spend', 'roas', 'cpa'], goal, mode = 'rules', detail } = {}) {
  const g = goal || (ad.call && ad.call.goal) || null;
  const stats = h('div', { class: 'ad-stats' }, metrics.map(k => {
    const v = ad[k], src = STAT[k] && STAT[k].src === 'result' ? resultSrc(ad) : 'meta';
    const tone = toneOf(k, v, g);
    return h('div', { class: 'ad-st' + (tone ? ' ' + tone : '') }, h('span', { class: 'ad-k' }, logo(src, 10), STAT[k] ? STAT[k].label : k), h('b', { class: 'num' }, fmtStat(k, v)), tone && h('span', { class: 'sr' }, tone === 'good' ? ', on goal' : ', off goal'));
  }));
  const name = h('span', { class: 'ad-n' }, ad.name);
  const open = () => onOpen ? onOpen(ad) : openAd(ad, { goal: g, mode, ...(detail || {}) });
  const card = h('article', { class: 'adc ' + size + (ad.status && ad.status !== 'active' ? ' off' : ''), tabindex: '0', 'aria-label': ad.name },
    thumbBox(ad, size),
    h('div', { class: 'ad-b' }, name, size === 'sm' && h('span', { class: 'ad-meta muted' }, ad.adsetName || ''), stats, mode !== 'data' && ad.call && h('div', { class: 'ad-call' }, callChip(ad.call))));
  tooltip(name, ad.name);
  card.addEventListener('click', open);
  card.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target === card) { e.preventDefault(); open(); } });
  return card;
}

/* A funnel where each step states its base, so no step reads over 100% without saying why. */
function funnel(ad) {
  const steps = [
    { label: 'Impressions', v: ad.impressions },
    { label: 'Link clicks', v: ad.clicks, base: ad.impressions, of: 'of impressions' },
    { label: 'Add to carts', v: ad.atc, base: ad.clicks, of: 'per click' },
    { label: 'Checkouts', v: ad.checkouts, base: ad.atc, of: 'per cart' },
    { label: 'Purchases', v: ad.purchases, base: ad.checkouts, of: 'per checkout' }];
  const top = ad.impressions || 1;
  return h('ol', { class: 'funnel' }, steps.map(s => {
    const r = ok(s.v) && ok(s.base) && s.base > 0 ? s.v / s.base : null;
    return h('li', null,
      h('span', { class: 'fn-l' }, s.label),
      h('span', { class: 'fn-bar', 'aria-hidden': 'true' }, h('i', { style: { transform: `scaleX(${ok(s.v) ? Math.max(0.02, Math.min(1, Math.log10(s.v + 1) / Math.log10(top + 1))) : 0})` } })),
      h('b', { class: 'num' }, ok(s.v) ? num(s.v) : NONE),
      h('span', { class: 'fn-r muted' }, r == null ? '' : pct(r, { digits: r < 0.1 ? 1 : 0 }) + ' ' + s.of + (r > 1 ? ' (more than one per step)' : '')));
  }));
}

/** adDetail(ad, { loadDays, loadOrders, siblings, goal, mode, adset }): the body for a sheet. */
export function adDetail(ad, { loadDays, loadOrders, siblings, goal, mode = 'rules', adset, onOrders } = {}) {
  const g = goal || (ad.call && ad.call.goal);
  const head = h('div', { class: 'add-h' },
    thumbBox(ad, 'lg'),
    h('div', { class: 'add-hm' },
      h('div', { class: 'add-tags' }, statusDot(ad.status === 'active' ? 'good' : 'quiet', ad.status === 'active' ? 'Active' : 'Off'), ad.mediaType && pill('quiet', FORMAT[ad.mediaType]), ad.age != null && pill('quiet', ad.age + ' days live')),
      h('p', { class: 'muted' }, [ad.campaign, ad.adsetName].filter(Boolean).join(' › ')),
      ad.landingUrl && h('a', { class: 'linkish', href: ad.landingUrl, target: '_blank', rel: 'noopener noreferrer' }, ic('external'), 'Landing page')));
  const call = mode !== 'data' && ad.call ? h('section', { class: 'add-call ' + (ad.call.expired ? 'quiet' : ad.call.tone) },
    h('div', { class: 'add-ch' }, callChip(ad.call), h('span', { class: 'muted' }, ad.call.origin === 'ai' ? 'AI suggestion' : ad.call.origin === 'war_room' ? 'Sale day' : 'Your rules'), h('span', { class: 'sp' }), ad.call.asOf && h('span', { class: 'muted' }, relativeTime(ad.call.asOf))),
    h('p', null, ad.call.reason),
    ad.call.rule && h('p', { class: 'muted' }, 'Rule: ' + ad.call.rule + (ad.call.goal ? '. Goal used: ' + ad.call.goal.name : '')),
    ad.call.facts && h('dl', { class: 'facts' }, ad.call.facts.map(f => h('div', { class: f.tone || '' }, h('dt', null, f.label), h('dd', { class: 'num' }, f.value)))),
    mode === 'ai' && ad.call.aiNote && h('p', { class: 'add-ai' }, ic('ai'), ad.call.aiNote),
    ad.call.action && h('div', { class: 'add-act' },
      h('span', null, ad.call.action.summary, ad.call.action.before != null && h('span', { class: 'muted' }, ` (${ad.call.action.before} to ${ad.call.action.after})`)),
      button('Yes, ' + ad.call.label.toLowerCase(), { kind: 'primary', size: 'sm', disabled: true, title: 'Read only preview' }))) : null;
  const nums = h('dl', { class: 'numgrid' }, ['spend', 'purchases', 'revenue', 'roas', 'cpa', 'ctr', 'cpm', 'frequency', 'hook', 'hold'].map(k => {
    const src = STAT[k].src === 'result' ? resultSrc(ad) : 'meta';
    const tone = toneOf(k, ad[k], g);
    return h('div', { class: tone }, h('dt', null, logo(src, 12), STAT[k].label), h('dd', { class: 'num' }, fmtStat(k, ad[k])));
  }));
  const role = ok(ad.firstClickRevenue) || ok(ad.lastClickRevenue)
    ? h('p', { class: 'add-role' }, pill(ad.firstClickRevenue > ad.lastClickRevenue ? 'brand' : 'quiet', ad.firstClickRevenue > ad.lastClickRevenue ? 'Opener' : 'Closer'),
      h('span', null, `First click ${money(ad.firstClickRevenue)}, last click ${money(ad.lastClickRevenue)}`)) : null;
  const days = h('div', { class: 'add-days' });
  if (loadDays) {
    days.append(skeleton('chart'));
    loadDays().then(d => swap(days, d && d.length ? lineChart({ series: d.map(p => ({ date: p.date, value: p.revenue })), second: { series: d.map(p => ({ date: p.date, value: p.spend })), name: 'Spend' }, format: 'money', height: 180, name: 'Sales' }) : empty({ title: 'No days with spend' }), d && d.length ? legend([{ label: 'Sales', kind: 'brand' }, { label: 'Spend', kind: 'slate' }]) : null),
      e => swap(days, errorState({ text: String(e.message || e) })));
  }
  const sib = siblings && siblings.length ? h('section', null, h('h3', { class: 'add-s' }, 'Ad set first'),
    adset && h('div', { class: 'scorecard' }, h('b', null, adset.name), h('span', { class: 'num' }, money(adset.spend) + ' spent'), h('span', { class: 'num' }, x(adset.roas) + ' ROAS'), h('span', { class: 'num' }, money(adset.cpa) + ' CPA'), adset.call && mode !== 'data' && callChip(adset.call)),
    h('div', { class: 'sibs' }, siblings.map(s => adCard(s, { size: 'sm', mode, goal: g, onOpen: sa => openAd(sa, { goal: g, mode, siblings, adset, loadDays, loadOrders }) })))) : null;
  return h('div', { class: 'addetail' }, head, call, h('h3', { class: 'add-s' }, 'Numbers', h('span', { class: 'muted add-attr' }, ad.attribution ? 'Results by ' + modelName(ad.attribution, 'meta') + '. Spend and delivery from Meta.' : '')), nums, role,
    h('h3', { class: 'add-s' }, 'Funnel'), funnel(ad), loadDays && h('h3', { class: 'add-s' }, 'Day by day'), days, sib,
    loadOrders && h('div', { class: 'add-o' }, button('Open orders', { icon: 'store', onClick: () => onOrders ? onOrders(ad) : null })));
}

/** openAd(ad, opts): the ad detail in a sheet (720 wide). Returns { close }. */
export function openAd(ad, opts = {}) {
  return sheet({ title: ad.name, sub: [ad.campaign, ad.adsetName].filter(Boolean).join(' › '), body: adDetail(ad, opts), width: 720 });
}
