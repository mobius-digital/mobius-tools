/* What's new (#/whats-new, the profile menu): what changed in the app, newest first (whatsnew.js).
   Its one question: what changed since I last looked, and where do I see it? Its one job: take the reader to the page.
   Shape: a list page, so it opens on the list. Each release is one card (the date, a plain title, its main items,
   then its small items two across as tiles). Desktop: a sticky rail of dates on the left; the date in view opens to
   its items. Phone: the dates are one row of chips that scrolls sideways. The rail and chips are buttons that scroll
   (an in-page #anchor would move the app's hash route).
   Who: a client login and See as client never see team or owner items (whatsnew.js releasesFor). Opening the page
   marks the newest release read, so the dot on the profile menu goes away. No reads, no writes.
   Pictures: an item with img shows its picture after the text (Hiro's order), light or dark to match the app, swapped
   on the lx:theme event; tap opens it full size. The first picture loads at once, the rest lazily. */

import { h, ic } from '../../kit/v7-dom.js';
import { addStyles } from '../../kit.js';
import { session } from '../../session.js';
import { releasesFor, latestFor, markSeen, dateWords, linkFor, linkLabel, picUrl } from '../../whatsnew.js';
import { themeNow } from '../../theme.js';
import { lightbox } from '../../kit/overlay.js';
import { CSS } from './style.js';

let OFF = null;
const quiet = n => { n.setAttribute('aria-hidden', 'true'); return n; };
const TAGS = { New: 't-new', Improved: 't-imp', Fixed: 't-fix' };
const relId = r => 'wn-' + r.date;
const itemId = (r, i) => 'wn-' + r.date + '-' + i.id;
const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

function jump(id, focusSel) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
  const f = focusSel ? el.querySelector(focusSel) : el;
  if (f) { f.setAttribute('tabindex', '-1'); f.focus({ preventScroll: true }); }
}

/* the picture of one item: one img whose file follows the theme on screen */
function picNode(it, first) {
  const img = h('img', { src: picUrl(it, themeNow()), alt: it.img.alt, width: it.img.w, height: it.img.h, loading: first ? 'eager' : 'lazy', decoding: 'async', dataset: { wnPic: it.id } });
  img._wnItem = it;
  const b = h('button', { type: 'button', class: 'wn-pic' + (it.img.phone ? ' phone' : ''), 'aria-label': 'Open the picture full size: ' + it.img.alt }, img);
  b.addEventListener('click', () => lightbox([{ kind: 'image', url: img.currentSrc || img.src, name: it.title }]));
  return b;
}

function itemNode(r, it, ctx, small) {
  const href = linkFor(it, ctx);
  const pic = !small && it.img ? picNode(it, !ctx.picked) : null;
  if (pic) ctx.picked = true;
  const meta = h('div', { class: 'wn-meta' }, h('span', { class: 'wn-tag ' + (TAGS[it.tag] || '') }, it.tag), h('span', { class: 'wn-where' }, it.where));
  const kids = [meta, h('h3', null, it.title), h('p', { class: 'wn-text' }, it.text), pic,
    it.bullets && it.bullets.length ? h('ul', { class: 'wn-bul' }, it.bullets.map(([lead, rest]) => h('li', null, h('b', null, lead), ' ', rest))) : null,
    href ? h('a', { class: small ? 'wn-go sm' : 'wn-go', href }, h('span', null, 'Open ' + (linkLabel(it, ctx.s.brand || null) || it.where)), quiet(ic('arrow'))) : null];
  return h(small ? 'div' : 'article', { class: small ? 'l7-tile wn-tile' : 'wn-item', id: itemId(r, it) }, ...kids);
}

function releaseNode(r, ctx) {
  const big = r.items.filter(i => !i.small), small = r.items.filter(i => i.small);
  const n = r.items.length;
  return h('section', { class: 'l7-card wn-rel', id: relId(r), 'aria-labelledby': relId(r) + '-h' },
    h('header', { class: 'wn-rel-h' },
      h('h2', { id: relId(r) + '-h' }, h('time', { datetime: r.date }, dateWords(r.date))),
      h('p', null, r.title, h('span', { class: 'wn-n' }, n + (n === 1 ? ' change' : ' changes')))),
    big.length ? h('div', { class: 'wn-items' }, big.map(i => itemNode(r, i, ctx, false))) : null,
    small.length ? h('div', { class: 'wn-small' }, small.map(i => itemNode(r, i, ctx, true))) : null);
}

export default {
  title: 'What’s new',
  controls: [],
  async load() { return {}; },
  render(el, ctx) {
    addStyles('whats-new', CSS);
    if (OFF) { OFF(); OFF = null; }
    const s = session();
    const viewer = { role: s.role, asClient: s.asClient };
    const list = releasesFor(viewer);
    const c = { route: ctx.route, s };
    ctx.setHead && ctx.setHead({ title: 'What’s new', sub: 'What changed in the app, newest first' });

    let active = list.length ? list[0].date : null;
    const railBtns = new Map(), chipBtns = new Map(), subs = new Map();
    const rail = h('nav', { class: 'wn-rail', 'aria-label': 'Release dates' }, h('ol', null, list.map(r => {
      const b = h('button', { type: 'button', class: 'wn-rd' }, h('b', null, dateWords(r.date)), h('small', null, r.title));
      b.addEventListener('click', () => { setActive(r.date); jump(relId(r), 'h2'); });
      railBtns.set(r.date, b);
      const sub = h('ul', { class: 'wn-rs' }, r.items.map(i => {
        const x = h('button', { type: 'button' }, i.title);
        x.addEventListener('click', () => jump(itemId(r, i), 'h3'));
        return h('li', null, x);
      }));
      subs.set(r.date, sub);
      return h('li', null, b, sub);
    })));
    const chips = h('nav', { class: 'wn-chips', 'aria-label': 'Release dates' }, list.map(r => {
      const b = h('button', { type: 'button', class: 'l7-chip wn-chip' }, dateWords(r.date));
      b.addEventListener('click', () => { setActive(r.date); jump(relId(r), 'h2'); });
      chipBtns.set(r.date, b);
      return b;
    }));
    const setActive = d => {
      active = d;
      for (const [k, b] of railBtns) { b.setAttribute('aria-current', k === d ? 'true' : 'false'); subs.get(k).hidden = k !== d; }
      for (const [k, b] of chipBtns) {
        b.setAttribute('aria-current', k === d ? 'true' : 'false');
        if (k === d && chips.scrollWidth > chips.clientWidth) chips.scrollTo({ left: b.offsetLeft - 16, behavior: reduced() ? 'auto' : 'smooth' });
      }
    };
    setActive(active);

    const body = h('div', { class: 'wn-list' }, list.map(r => releaseNode(r, c)));
    const root = h('div', { class: 'l7 wn' }, chips, h('div', { class: 'wn-grid' }, rail, body));
    el.append(root);

    /* the date in view: the last release whose top has passed a line under the top bar (the last one at the foot) */
    const secs = [...body.querySelectorAll('.wn-rel')];
    let raf = 0;
    const spy = () => {
      raf = 0;
      if (!root.isConnected) return;
      const atFoot = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
      let at = secs[0];
      for (const x of secs) if (x.getBoundingClientRect().top <= 140) at = x;
      if (atFoot) at = secs[secs.length - 1];
      const d = at && at.id.slice(3);
      if (d && d !== active) setActive(d);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(spy); };
    addEventListener('scroll', onScroll, { passive: true });
    /* the pictures follow the theme: a pick in the profile menu, or the system when the pick is Match the system */
    const onTheme = () => { const t = themeNow(); body.querySelectorAll('img[data-wn-pic]').forEach(i => { const u = picUrl(i._wnItem, t); if (i.src !== u) i.src = u; }); };
    addEventListener('lx:theme', onTheme);
    let mq = null;
    try { mq = matchMedia('(prefers-color-scheme: dark)'); mq.addEventListener('change', onTheme); } catch {}
    OFF = () => { removeEventListener('scroll', onScroll); removeEventListener('lx:theme', onTheme); if (mq) mq.removeEventListener('change', onTheme); if (raf) cancelAnimationFrame(raf); };

    /* read: the dot on the profile menu goes away now and stays away until a newer release */
    markSeen(latestFor(viewer));
    document.querySelectorAll('.wn-dot').forEach(d => {
      const btn = d.closest('.me-btn');
      if (btn) btn.setAttribute('aria-label', 'Profile, theme and sign out');
      d.remove();
    });
  },
  cleanup() { if (OFF) { OFF(); OFF = null; } },
};
