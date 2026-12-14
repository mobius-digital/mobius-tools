// node tests/whatsnew.mjs (from profit/v6). What's new: the releases are newest first with real dates, every link is a
// real menu line and tab, the words follow the house rules (no em dashes, no exclamation marks, tags from the list),
// a client (and See as client) never sees team or owner items, the unread dot, the page line is in the client
// allowlist and opens at #/whats-new.
import assert from 'node:assert/strict';
import { ok, done } from './_fixtures.mjs';
import { RELEASES, PICS, picUrl, releasesFor, canSeeItem, isClientView, latestFor, isUnread, readSeen, markSeen, hasNew, SEEN_KEY, linkFor, linkLabel, dateWords } from '../whatsnew.js';
import { lineOf, canOpen, CLIENT_LINES, TOP, HIDDEN_IDS, AD_PLATFORMS, ALL_CHANNELS_TAB, CREDIT_TAB, EMAIL_V7, STORE_V7, TABS_V7 } from '../menu.js';
import { BUILT } from '../router.js';
import { APP_NAME } from '../config.js';
import { setSession } from '../session.js';
import { normalise } from '../router.js';

/* the new look (every login's default): v7-only lines (Automations, the Notifications Settings tab) are in the menu */
globalThis.location = { search: '?v7=1', href: 'http://x/?v7=1', hash: '' };

const items = RELEASES.flatMap(r => r.items.map(i => ({ ...i, date: r.date })));
const memStore = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m }; };
const client = { role: 'client' }, asClient = { role: 'client', asClient: true }, team = { role: 'team' }, owner = { role: 'owner' };

await ok('releases are newest first, one per date, real dates', () => {
  assert.ok(RELEASES.length >= 4);
  for (const r of RELEASES) assert.match(r.date, /^\d{4}-\d{2}-\d{2}$/), assert.ok(!isNaN(Date.parse(r.date + 'T00:00:00Z')), r.date);
  const dates = RELEASES.map(r => r.date);
  assert.deepEqual(dates, [...dates].sort().reverse(), 'sorted newest first');
  assert.equal(new Set(dates).size, dates.length, 'one release per date');
  assert.equal(dateWords('2026-12-10'), 'Dec 10');
});

await ok('the Dec 10 release names the new menu and this page, marked to edit with the menu PR', () => {
  const r = RELEASES.find(x => x.date === '2026-12-10');
  assert.ok(r);
  const ids = r.items.map(i => i.id);
  assert.ok(ids.includes('menu-v2') && ids.includes('whats-new'));
  assert.ok(r.items.filter(i => i.menu).length >= 2);
  assert.match(r.items.find(i => i.id === 'menu-v2').title + JSON.stringify(r.items[0].bullets), /Numbers/);
});

await ok('every item has a tag, a place, a headline and words; ids are unique', () => {
  const ids = new Set();
  for (const i of items) {
    assert.ok(['New', 'Improved', 'Fixed'].includes(i.tag), i.id + ' tag');
    for (const k of ['id', 'where', 'title', 'text']) assert.ok(typeof i[k] === 'string' && i[k].trim(), i.id + ' ' + k);
    assert.ok(['all', 'team', 'owner', undefined].includes(i.who), i.id + ' who');
    assert.ok(!ids.has(i.date + i.id), 'duplicate ' + i.id); ids.add(i.date + i.id);
    if (i.bullets) for (const b of i.bullets) assert.ok(Array.isArray(b) && b.length === 2 && b[0] && b[1], i.id + ' bullet');
  }
});

await ok('every link is a real menu line and one of its tabs', () => {
  for (const i of items.filter(x => x.link)) {
    const line = lineOf(i.link.line);
    assert.ok(line, i.id + ': no menu line ' + i.link.line);
    const tabs = new Set([...(line.tabs || []).map(t => t.id), 'index']);
    if (line.id === 'ads') [...AD_PLATFORMS, ALL_CHANNELS_TAB, CREDIT_TAB].forEach(t => tabs.add(t.id));
    if (line.id === 'email') EMAIL_V7.tabs.forEach(t => tabs.add(t.id));
    if (line.id === 'store') STORE_V7.tabs.forEach(t => tabs.add(t.id));
    if (line.id === 'creative') TABS_V7.creative.forEach(t => tabs.add(t.id));
    if (line.id === 'customers') TABS_V7.customers.forEach(t => tabs.add(t.id));
    assert.ok(tabs.has(i.link.tab || 'index'), i.id + ': ' + i.link.line + ' has no tab ' + i.link.tab);
    /* an item everyone sees must link to a page a client may open */
    if (!i.who || i.who === 'all') assert.ok(canOpen(line, 'client'), i.id + ': a client cannot open ' + line.id);
  }
});

await ok('words: no em or en dashes, no exclamation marks, no Title Case headlines', () => {
  for (const r of RELEASES) {
    const all = [r.title, ...r.items.flatMap(i => [i.where, i.title, i.text, ...(i.bullets || []).flat()])].join('\n');
    assert.ok(!/[\u2014\u2013]/.test(all), r.date + ' has a dash');
    assert.ok(!/!/.test(all), r.date + ' has an exclamation mark');
    for (const t of [r.title, ...r.items.map(i => i.title)]) {
      const words = t.split(/\s+/).slice(1).filter(w => /^[a-z]/i.test(w) && w.length > 3);
      const caps = words.filter(w => /^[A-Z][a-z]/.test(w) && w !== APP_NAME && !/^(Meta|Google|Shopify|Triple|Whale|Numbers|Work|Asana|Frame|Slack|Store|Pace|Plan|Home|Requests|Daily|MER)$/.test(w));
      assert.ok(caps.length < 2 || caps.length < words.length / 2, 'Title Case? ' + t);
    }
  }
});

await ok('a client and See as client never see team or owner items', () => {
  assert.ok(items.some(i => i.who === 'team') && items.some(i => i.who === 'owner'), 'the list has team and owner items');
  for (const v of [client, asClient, { role: 'owner', asClient: true }]) {
    assert.ok(isClientView(v));
    const seen = releasesFor(v).flatMap(r => r.items);
    assert.ok(seen.length);
    assert.ok(seen.every(i => !i.who || i.who === 'all'), 'client sees only who: all');
  }
  assert.ok(releasesFor(team).flatMap(r => r.items).some(i => i.who === 'team'));
  assert.ok(!releasesFor(team).flatMap(r => r.items).some(i => i.who === 'owner'), 'owner items are the owner’s');
  assert.ok(releasesFor(owner).flatMap(r => r.items).some(i => i.who === 'owner'));
  assert.equal(canSeeItem({ who: 'team' }, client), false);
  assert.equal(canSeeItem({}, client), true);
  /* a release with only team items drops out for a client */
  const list = [{ date: '2026-12-20', items: [{ id: 'x', who: 'team' }] }, { date: '2026-12-01', items: [{ id: 'y' }] }];
  assert.deepEqual(releasesFor(client, list).map(r => r.date), ['2026-12-01']);
  assert.equal(latestFor(client, list), '2026-12-01');
  assert.equal(latestFor(team, list), '2026-12-20');
});

await ok('the unread dot: never visited, newer, same, older, and per viewer', () => {
  assert.equal(isUnread('2026-12-10', null), true);
  assert.equal(isUnread('2026-12-10', '2026-12-09'), true);
  assert.equal(isUnread('2026-12-10', '2026-12-10'), false);
  assert.equal(isUnread('2026-12-10', '2026-12-11'), false);
  assert.equal(isUnread(null, null), false);
  const s = memStore();
  assert.equal(hasNew(team, s), true, 'first visit shows the dot');
  markSeen(latestFor(team), s);
  assert.equal(s.m.get(SEEN_KEY), RELEASES[0].date);
  assert.equal(hasNew(team, s), false, 'gone after the visit');
  markSeen('2026-01-01', s);
  assert.equal(readSeen(s), RELEASES[0].date, 'an older date never moves it back');
  const later = [{ date: '2099-01-01', items: [{ id: 'z' }] }, ...RELEASES];
  assert.equal(hasNew(team, s, later), true, 'a newer release brings it back');
  /* a client who saw everything they can see: a newer team-only release does not light the dot */
  const c = memStore(); markSeen(latestFor(client), c);
  assert.equal(hasNew(client, c, [{ date: '2099-01-01', items: [{ id: 't', who: 'team' }] }, ...RELEASES]), false);
  /* storage that throws: no dot, no error */
  const bad = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.doesNotThrow(() => markSeen('2026-12-10', bad));
  assert.equal(readSeen(bad), null);
});

await ok('links: brand lines on the brand on screen, agency lines on the agency view, none for what you cannot open', () => {
  const s = { role: 'team', brands: [{ slug: 'northlake-golf' }] };
  assert.equal(linkFor({ link: { line: 'ads', tab: 'meta' } }, { route: { brand: 'copper-kettle' }, s }), '#/brand/copper-kettle/ads/meta');
  assert.equal(linkFor({ link: { line: 'ads', tab: 'meta' } }, { route: { brand: null }, s }), '#/brand/northlake-golf/ads/meta');
  assert.equal(linkFor({ link: { line: 'automations', tab: 'index' } }, { s }), '#/agency/all/automations');
  assert.equal(linkFor({ link: { line: 'checkin', tab: 'index' } }, { s }), null, 'owner line, team viewer');
  assert.equal(linkFor({ link: { line: 'automations' } }, { s: { role: 'client' } }), null, 'agency line, client viewer');
  assert.equal(linkFor({ link: { line: 'whats-new' } }, { s }), null, 'never a link to this page');
  assert.equal(linkFor({}, { s }), null);
  assert.equal(linkLabel({ link: { line: 'ads', tab: 'meta' } }), 'Ads > Meta');
  assert.equal(linkLabel({ link: { line: 'home', tab: 'index' } }), 'Home');
  assert.equal(linkLabel({ link: { line: 'reports', tab: 'daily' } }), 'Reports > Daily');
});

await ok('the page: a hidden line everyone may open, in the client allowlist, a top route and a built module', () => {
  const l = lineOf('whats-new');
  assert.ok(l && l.who === 'all');
  assert.ok(CLIENT_LINES.includes('whats-new'));
  assert.ok(canOpen(l, 'client') && canOpen(l, 'team'));
  assert.ok(TOP.includes('whats-new') && HIDDEN_IDS.includes('whats-new'));
  assert.ok(BUILT.has('whats-new/index'));
});

await ok('a brandless #/whats-new: a client and See as client get their own brand, the team keeps the top route', () => {
  const OWN = { id: 'brand_northlake_golf', name: 'Northlake Golf', slug: 'northlake-golf' };
  const OTHER = { id: 'brand_copper_kettle_pets', name: 'Copper Kettle Pets', slug: 'copper-kettle-pets' };
  const raw = { top: 'whats-new', view: 'brand', brand: null, line: 'whats-new', tab: 'index' };
  setSession({ me: { email: 'dana@example.com', role: 'client', client: { brands: [{ id: OWN.id }] } }, brands: [OWN], brand: null, preview: null, asClient: false });
  let n = normalise(raw);
  assert.deepEqual([n.top, n.line, n.brand], ['whats-new', 'whats-new', OWN.slug], 'client: its own brand, never All brands');
  setSession({ me: { email: 'cole@example.com', role: 'owner' }, brands: [OTHER, OWN], brand: null, preview: null, asClient: true });
  n = normalise(raw);
  assert.equal(n.brand, OTHER.slug, 'See as client: a brand, never All brands');
  setSession({ me: { email: 'avery@example.com', role: 'team' }, brands: [OWN, OTHER], brand: null, preview: null, asClient: false });
  n = normalise(raw);
  assert.deepEqual([n.top, n.brand], ['whats-new', null], 'team: the brandless top route as before');
  n = normalise({ ...raw, brand: OWN.slug });
  assert.equal(n.brand, OWN.slug, 'a brand in the address is kept');
});

await ok('the old look shows no What\u2019s new link and no dot (shell.js)', async () => {
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../shell.js', import.meta.url), 'utf8');
  assert.match(src, /isV7\(\) \? link\('What\u2019s new'/);
  assert.match(src, /const dot = isV7\(\) && hasNew\(S\.session\)/);
});

/* the pictures: real files in img/whatsnew, the size in the data, alt words that say what is shown */
const webpSize = buf => {
  const c = buf.toString('latin1', 12, 16);
  if (buf.toString('latin1', 0, 4) !== 'RIFF' || buf.toString('latin1', 8, 12) !== 'WEBP') return null;
  if (c === 'VP8X') return { w: 1 + buf.readUIntLE(24, 3), h: 1 + buf.readUIntLE(27, 3) };
  if (c === 'VP8 ') return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
  if (c === 'VP8L') { const v = buf.readUInt32LE(21); return { w: (v & 0x3fff) + 1, h: ((v >> 14) & 0x3fff) + 1 }; }
  return null;
};

await ok('every picture has both files, the size in the data, and fits the budget', async () => {
  const fs = await import('node:fs');
  const dir = new URL('../img/whatsnew/', import.meta.url);
  const pics = items.filter(i => i.img);
  assert.ok(pics.length >= 15, 'most big items have a picture');
  for (const id of Object.keys(PICS)) assert.ok(items.some(i => i.id === id), `${id}: a picture with no item`);
  let total = 0;
  for (const it of pics) {
    assert.ok(!it.small, `${it.id}: small tiles get no picture`);
    for (const t of ['light', 'dark']) {
      const f = new URL(`${it.date}-${it.id}-${t}.webp`, dir);
      assert.ok(fs.existsSync(f), `${it.id}: ${t} file is missing`);
      const buf = fs.readFileSync(f);
      total += buf.length;
      assert.ok(buf.length < 180 * 1024, `${it.id} ${t}: ${Math.round(buf.length / 1024)} KB, over 180 KB`);
      assert.deepEqual(webpSize(buf), { w: it.img.w, h: it.img.h }, `${it.id} ${t}: the file size does not match img.w and img.h`);
      assert.ok(picUrl(it, t).endsWith(`/img/whatsnew/${it.date}-${it.id}-${t}.webp?v=${it.img.w}x${it.img.h}`), picUrl(it, t));
    }
    const ratio = it.img.w / it.img.h;
    if (it.img.phone) assert.ok(it.img.w >= 500 && it.img.w <= 800 && ratio < 1, `${it.id}: a phone picture is narrow and tall`);
    else assert.ok(it.img.w >= 1000 && it.img.w <= 1600 && ratio >= 1 && ratio <= 4.5, `${it.id}: ${it.img.w}x${it.img.h}`);
  }
  assert.ok(total < 4 * 1024 * 1024, `all pictures ${Math.round(total / 1024)} KB, over 4 MB`);
  for (const f of fs.readdirSync(dir)) {
    const m = f.match(/^(\d{4}-\d{2}-\d{2})-(.+)-(light|dark)\.webp$/);
    assert.ok(m, `${f}: not a picture name`);
    assert.ok(pics.some(i => i.date === m[1] && i.id === m[2]), `${f}: no item uses this file`);
  }
});

await ok('picture alt words say what is shown, in the house words', () => {
  for (const it of items.filter(i => i.img)) {
    const a = it.img.alt;
    assert.ok(a.length >= 30 && a.length <= 140, `${it.id}: alt is ${a.length} characters`);
    assert.notEqual(a, it.title, `${it.id}: alt repeats the headline`);
    assert.doesNotMatch(a, /screenshot|picture of|image of/i, it.id);
    assert.doesNotMatch(a, /[\u2013\u2014!]/, it.id);
  }
});

await ok('every picture has a recipe in the shots tool', async () => {
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../tools/whatsnew-shots.mjs', import.meta.url), 'utf8');
  for (const it of items.filter(i => i.img)) assert.match(src, new RegExp(`'${it.id}': \\{ path: `), `${it.id}: no recipe`);
});

await ok('the page draws a picture after the text, with size, alt and lazy loading', async () => {
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../pages/whats-new/index.js', import.meta.url), 'utf8');
  assert.match(src, /h\('img', \{ src: picUrl\(it, themeNow\(\)\), alt: it\.img\.alt, width: it\.img\.w, height: it\.img\.h, loading: first \? 'eager' : 'lazy'/);
  assert.match(src, /h\('p', \{ class: 'wn-text' \}, it\.text\), pic,/);
  assert.match(src, /addEventListener\('lx:theme', onTheme\)/);
});

done('whatsnew');
