/* The client's campaign page (profit/v6/campaign.html, 2026-12-04). One Meta campaign as the client sees it: the
   structure at the top (budget, end date, the ad groups), then one section per ad group with every LIVE ad (picture,
   headline, primary text, landing page). ALWAYS the client view: there is no team mode here.
   It reads account-health GET /api/season-meta/<Your ads token>?c=<campaign id>&copy=1, which reads Meta live (cached
   5 minutes) and only answers campaigns of that token's own brand. Paused, ended and draft ads never show: only ads
   whose own status is ACTIVE, in an ad group that is ACTIVE.
   A WHITELIST RENDERER: campaignView() copies only named fields into a plain view, and renderCampaign() prints only
   that view. Never printed: ad names (internal codes), ad or campaign ids, spend or any number but the budget.
   This file never imports session.js, router.js, shell.js, write.js or kit/blocks.js (tests/campaignpublic.mjs). */

import { h } from '../../kit.js';
import { readNoStore, isSample, ApiError } from '../../data.js';
import { ORG_NAME } from '../../config.js';

const TOKEN_RE = /^[a-f0-9]{16,}$/i;
const ID_RE = /^\d{6,25}$/;
export const BAD_LINK = 'This campaign link is no longer valid. Ask your ' + ORG_NAME + ' contact for a new one.';
export const NET_ERROR = 'The campaign could not load. Check your connection and try again.';
export const BUSY = 'Meta is busy right now. Refresh in a few minutes.';
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DASHES = new RegExp('\\s*[' + String.fromCharCode(0x2013, 0x2014) + ']\\s*', 'g');
const clean = t => String(t == null ? '' : t).replace(DASHES, ', ').trim();
const money = v => (v == null || !isFinite(+v) ? null : '$' + (Math.round(+v * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: +v % 1 ? 2 : 0 }));

/** The last day something runs, from a Meta end time. Meta ends a schedule at midnight, so an end at 00:00 means it runs
    through the day before. -> 'YYYY-MM-DD' or null */
export function lastDay(end) {
  const m = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}):(\d{2}))?/.exec(String(end || ''));
  if (!m) return null;
  if (m[2] === '00' && m[3] === '00') return new Date(Date.parse(m[1] + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10);
  return m[1];
}
const dayWords = ymd => (ymd ? `${MONTH[+ymd.slice(5, 7) - 1]} ${+ymd.slice(8, 10)}` : '');

/** A landing page as people read it: host and path, no https, no www, no tracking query. */
export function pageLabel(link) {
  try {
    const u = new URL(String(link || ''));
    if (!/^https?:$/.test(u.protocol)) return null;
    return (u.hostname.replace(/^www\./, '') + u.pathname).replace(/\/$/, '');
  } catch { return null; }
}
const safeHref = link => (pageLabel(link) ? String(link) : null);
const safeImg = src => (/^https:\/\//.test(String(src || '')) ? String(src) : null);

/** Our ad group names read "Gifting | Order by Dec 17 | gifts-for-her". The client reads the first two parts. */
export function groupName(name) {
  const parts = String(name || '').split('|').map(clean).filter(Boolean);
  return { title: parts[0] || 'Ad group', offer: parts[1] && !/^[a-z0-9+\-\s]+$/.test(parts[1]) ? parts[1] : null };
}
/** Our campaign names read "Holiday 2026 | Offers". */
const campaignTitle = name => String(name || '').split('|').map(clean).filter(Boolean)[0] || 'Your campaign';

/**
 * The view the page prints, from a /api/season-meta answer (one campaign asked). Pure (no DOM, no network).
 * -> { state: 'ok' | 'none', brand, title, budget, budgetNote, ends, groupsCount, liveCount, stale,
 *      groups: [{ key, title, offer, budget, ends, live, pages: [{ label, href, ads: [{ id, img, video, headline, body }] }] }] }
 */
export function campaignView(answer, { brand = '' } = {}) {
  const a = answer && typeof answer === 'object' ? answer : {};
  const c = (Array.isArray(a.campaigns) ? a.campaigns : [])[0];
  if (!c || typeof c !== 'object') return { state: 'none', brand: clean(brand) };
  const sets = (Array.isArray(c.sets) ? c.sets : []).filter(s => s && s.status === 'ACTIVE');
  const ads = (Array.isArray(c.ads) ? c.ads : []).filter(x => x && x.status === 'ACTIVE');
  const groups = sets.map(s => {
    const mine = ads.filter(x => x.set === s.id);
    const pages = [];
    for (const x of mine.slice().sort((p, q) => String(p.name || '').localeCompare(String(q.name || ''), 'en', { numeric: true }))) {
      const label = pageLabel(x.link) || 'No landing page set';
      let pg = pages.find(p => p.label === label);
      if (!pg) pages.push(pg = { label, href: safeHref(x.link), ads: [] });
      pg.ads.push({ id: String(x.id), img: safeImg(x.thumb), video: !!x.video, headline: String(x.headline || '').trim() || null, body: String(x.body || '').trim() || null });
    }
    const n = groupName(s.name);
    return { key: String(s.id), title: n.title, offer: n.offer, budgetValue: +s.budget || 0, budget: money(s.budget), ends: dayWords(lastDay(s.end || c.end)), live: mine.length, pages };
  }).filter(g => g.live > 0).sort((p, q) => q.budgetValue - p.budgetValue);
  const cbo = c.budget != null && +c.budget > 0;
  const total = cbo ? +c.budget : groups.reduce((t, g) => t + g.budgetValue, 0);
  return {
    state: groups.length ? 'ok' : 'none', brand: clean(brand), title: campaignTitle(c.name), stale: !!a.stale,
    budget: total > 0 ? money(total) : null,
    budgetNote: cbo ? 'Meta moves it between the groups' : groups.length > 1 ? 'Each group has its own budget' : null,
    ends: dayWords(lastDay(c.end || (sets[0] && sets[0].end))), groupsCount: groups.length, liveCount: groups.reduce((t, g) => t + g.live, 0),
    groups: groups.map(({ budgetValue, ...g }) => g),
  };
}

/* ---------- drawing ---------- */
function adCard(ad, pg, play) {
  const pic = h('div', { class: 'cp-pic' },
    ad.img ? h('img', { src: ad.img, alt: ad.headline ? 'Ad: ' + ad.headline : 'Ad picture', loading: 'lazy', decoding: 'async' }) : h('span', { class: 'cp-none' }, 'No picture yet'),
    ad.video ? h('span', { class: 'cp-vid' }, 'Video') : null);
  const media = ad.video && play
    ? h('button', { type: 'button', class: 'cp-media', 'aria-label': 'Play this video', onclick: e => play(ad, e.currentTarget) }, pic, h('span', { class: 'cp-play', 'aria-hidden': 'true' }))
    : h('div', { class: 'cp-media' }, pic);
  const body = ad.body ? h('p', { class: 'cp-body' }, ad.body) : null;
  const more = ad.body && ad.body.length > 220 ? h('button', { type: 'button', class: 'cp-more', onclick: e => { const card = e.currentTarget.closest('.cp-ad'); const open = card.classList.toggle('open'); e.currentTarget.textContent = open ? 'Show less' : 'Show all'; } }, 'Show all') : null;
  return h('article', { class: 'cp-ad' }, media,
    h('div', { class: 'cp-text' },
      h('h4', { class: 'cp-head' }, ad.headline || 'No headline'),
      body, more,
      pg.href ? h('a', { class: 'cp-link', href: pg.href, target: '_blank', rel: 'noopener noreferrer' }, pg.label) : h('span', { class: 'cp-link off' }, pg.label)));
}

export function renderCampaign(root, v, { play = null } = {}) {
  document.title = (v.brand ? v.brand + ': ' : '') + (v.title || 'Your campaign');
  if (v.state !== 'ok') return renderGate(root, 'No live ads right now', 'This campaign has no live ads at the moment. New ads show here as soon as they go live.');
  const facts = [
    v.budget ? ['Daily budget', v.budget, v.budgetNote] : null,
    v.ends ? ['Runs through', v.ends, 'Then it turns off'] : null,
    ['Ad groups', String(v.groupsCount), v.groupsCount === 1 ? 'One audience' : 'Same audience, different offers'],
    ['Live ads', String(v.liveCount), 'Running now'],
  ].filter(Boolean);
  const map = h('ol', { class: 'cp-map' }, ...v.groups.map(g => h('li', null,
    h('a', { href: '#g-' + g.key, class: 'cp-node' },
      h('span', { class: 'cp-node-t' }, g.title),
      g.offer ? h('span', { class: 'cp-node-o' }, g.offer) : null,
      h('span', { class: 'cp-node-f' }, [g.budget ? g.budget + ' a day' : null, g.live + (g.live === 1 ? ' live ad' : ' live ads')].filter(Boolean).join(' · '))))));
  root.replaceChildren(
    h('header', { class: 'cp-top' },
      v.brand ? h('p', { class: 'cp-brand' }, v.brand) : null,
      h('h1', { class: 'cp-title' }, v.title),
      h('p', { class: 'cp-meta' }, 'Live on Facebook and Instagram. This page reads Meta directly, so it always shows what is running now.'),
      v.stale ? h('p', { class: 'cp-warn' }, 'Meta did not answer just now, so this is the last copy we read. Refresh in a few minutes.') : null),
    h('section', { class: 'cp-structure', 'aria-label': 'How the campaign is set up' },
      h('div', { class: 'cp-facts' }, ...facts.map(([l, val, sub]) => h('div', { class: 'cp-fact' },
        h('span', { class: 'cp-fl' }, l), h('span', { class: 'cp-fv' }, val), sub ? h('span', { class: 'cp-fs' }, sub) : null))),
      h('div', { class: 'cp-tree' },
        h('div', { class: 'cp-root' }, h('span', { class: 'cp-node-t' }, v.title), h('span', { class: 'cp-node-f' }, 'Campaign')),
        map)),
    ...v.groups.map(g => h('section', { class: 'cp-group', id: 'g-' + g.key },
      h('div', { class: 'cp-gh' },
        h('h2', { class: 'cp-gt' }, g.title),
        h('p', { class: 'cp-gs' }, [g.offer, g.budget ? g.budget + ' a day' : null, g.live + (g.live === 1 ? ' live ad' : ' live ads')].filter(Boolean).join(' · '))),
      ...g.pages.map(pg => h('div', { class: 'cp-page' },
        g.pages.length > 1 || pg.href ? h('h3', { class: 'cp-pt' }, 'Sends people to ', pg.href ? h('a', { href: pg.href, target: '_blank', rel: 'noopener noreferrer' }, pg.label) : pg.label) : null,
        h('div', { class: 'cp-ads' }, ...pg.ads.map(ad => adCard(ad, pg, play))))))),
    h('p', { class: 'cp-foot' }, 'Ads that are paused or finished are left off this page. Questions about an ad? Reply to us in your channel and name its headline.'));
}

export function renderGate(root, title, text) {
  document.title = title;
  root.replaceChildren(h('div', { class: 'cp-gate' }, h('h1', null, title), h('p', null, text)));
}

/* ---------- sample answer (?sample=1): a sample world brand, no network ---------- */
export function sampleAnswer() {
  const set = (id, name, budget) => ({ id, name, status: 'ACTIVE', budget, start: '2026-12-04T09:00:00-0600', end: '2026-12-18T00:00:00-0600' });
  const ad = (id, set, name, headline, body, link, status = 'ACTIVE') => ({ id, set, name, status, headline, body, link, thumb: null, video: false });
  return {
    at: '2026-12-04T18:00:00Z',
    campaigns: [{ id: '1000001', name: 'Holiday 2026 | Gifts', status: 'ACTIVE', budget: null, end: '2026-12-18T00:00:00-0600',
      sets: [set('2000001', 'Gift guide | Order by Dec 17 | gifts', 120), set('2000002', 'Stocking stuffers | Any 2 for $40 | small-gifts', 60),
        set('2000003', 'Old test | paused', 20)].map((s, i) => (i === 2 ? { ...s, status: 'PAUSED' } : s)),
      ads: [
        ad('3000001', '2000001', '01 Putter for him', 'The gift he keeps', 'He will not buy it for himself. Wrapped and at your door by Christmas.', 'https://example.com/pages/gifts-for-him?utm_source=meta'),
        ad('3000002', '2000001', '02 Gloves for her', 'Warm hands, every round', 'Soft leather, made to last the season.\nOrder by Dec 17 for Christmas.', 'https://example.com/pages/gifts-for-her'),
        ad('3000003', '2000001', '03 Old cut', 'Paused one', 'Not shown.', 'https://example.com/pages/gifts-for-her', 'PAUSED'),
        ad('3000004', '2000002', '04 Ball markers', 'Any 2 for $40', 'Small gifts with a big swing. Mix and match.', 'https://example.com/pages/small-gifts'),
      ] }],
  };
}

/** Read the answer for this page's address. -> { answer } or { gate: { title, text } }. */
export async function loadCampaign(qs, { reader = readNoStore } = {}) {
  if (qs.get('sample') === '1' || isSample()) return { answer: sampleAnswer(), brand: 'Northlake Golf' };
  const tok = String(qs.get('t') || '').trim(), cid = String(qs.get('c') || '').trim();
  if (!TOKEN_RE.test(tok) || !ID_RE.test(cid)) return { gate: { title: 'Campaign unavailable', text: BAD_LINK } };
  try {
    const answer = await reader(`/api/season-meta/${tok}?c=${cid}&copy=1`, { worker: 'ah' });
    return { answer, brand: (answer && typeof answer.brand === 'string' && answer.brand) || '' };
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return { gate: { title: 'Campaign unavailable', text: BAD_LINK } };
    if (e instanceof ApiError && e.status === 502) return { gate: { title: 'Campaign unavailable', text: BUSY } };
    return { gate: { title: 'Campaign unavailable', text: NET_ERROR } };
  }
}

/* A video plays in place through account-health /api/ad-video?yours=<token> (only ads of that brand). */
function player(tok, reader) {
  return async (ad, btn) => {
    if (!tok || btn.dataset.busy) return;
    btn.dataset.busy = '1';
    const box = btn.querySelector('.cp-pic');
    try {
      const j = await reader(`/api/ad-video?ad=${encodeURIComponent(ad.id)}&yours=${encodeURIComponent(tok)}`, { worker: 'ah' });
      if (j && /^https:\/\//.test(j.src || '')) {
        const vid = h('video', { src: j.src, controls: true, autoplay: true, playsinline: true, ...(ad.img ? { poster: ad.img } : {}) });
        btn.replaceWith(h('div', { class: 'cp-media' }, h('div', { class: 'cp-pic cp-playing' }, vid)));
        return;
      }
      box.append(h('span', { class: 'cp-msg' }, 'This video cannot play here yet.'));
    } catch { box.append(h('span', { class: 'cp-msg' }, 'Could not load this video. Tap it again.')); }
    delete btn.dataset.busy;
  };
}

/** The page: read, then draw. root = the <main> element. */
export async function startCampaign(root, qs = new URLSearchParams(location.search)) {
  const got = await loadCampaign(qs);
  if (got.gate) return renderGate(root, got.gate.title, got.gate.text);
  const tok = TOKEN_RE.test(String(qs.get('t') || '')) ? String(qs.get('t')) : null;
  renderCampaign(root, campaignView(got.answer, { brand: got.brand }), { play: tok ? player(tok, readNoStore) : null });
}
