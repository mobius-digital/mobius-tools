/* Creative > Library, sample world only: Northlake Golf's photo library (14 photos, 3 still waiting for tags, 2 looks
   made in Studio), 6 saved reference ads (one with no picture) and its folder link. Every name here is invented;
   nothing is real and nothing is sent anywhere. Other sample brands have an empty library.
     sampleAssets(act, filters)   GET /api/assets?act=&q=&people=&setting=&source=   (filtered as the server does)
     sampleInspo(act)             GET /api/inspo?act=
     sampleLink(act)              GET /api/brand/assets-link?act=
     sampleMade(act)              GET /api/production/files?act=   (every finished file on the sample Production cards)
     sampleWrite(name, body)      write.js setWriter: inspo.save and inspo.note stay in this tab
     resetSample()                a clean world (tests) */

import { STUDIO, peopleFilter } from './model.js';

const NL = 'brand_northlake_golf';
const copy = v => JSON.parse(JSON.stringify(v));
const DAY = 864e5;
const ago = (days, h = 15) => { const d = new Date(Date.now() - days * DAY); d.setUTCHours(h, 10, 0, 0); return d.toISOString(); };
const fail = (msg, status = 400) => Object.assign(new Error(msg), { status });

const TONE = ['#DCE7DD', '#F1E7DA', '#E3E6EA', '#D9E2EC', '#EDE3D4', '#E6E0EE', '#DDE9E4'];
const photo = (n, o) => ({ file_id: 'ph_' + String(n).padStart(3, '0'), w: 1600, h: 2000, status: 'tagged', people: 0, setting: '', shot: '', products: '', colors: '',
  descr: '', thumb_key: null, source: 'drive', kind: 'image', path: 'Brand shoots / 2026 Fall', art: { kind: 'tone', bg: TONE[n % TONE.length] }, ...o });

function photos() {
  return [
    photo(1, { name: 'fall-belt-close.jpg', modified: ago(2), setting: 'studio', shot: 'close up', products: 'Classic Leather Belt', colors: 'brown, gold', descr: 'Leather belt buckle close up on a linen backdrop' }),
    photo(2, { name: 'course-walk-01.jpg', modified: ago(4), people: 1, setting: 'golf course', shot: 'lifestyle', products: 'Classic Leather Belt, Club Polo', colors: 'green, navy', descr: 'Golfer walking the fairway in a navy polo' }),
    photo(3, { name: 'course-walk-02.jpg', modified: ago(4), people: 2, setting: 'golf course', shot: 'lifestyle', products: 'Club Polo', colors: 'green, white', descr: 'Two friends laughing on the green' }),
    photo(4, { name: 'flatlay-gift.jpg', modified: ago(6), setting: 'studio', shot: 'flat lay', products: 'Gift Box, Classic Leather Belt', colors: 'red, brown', descr: 'Holiday gift box with a belt and a card' }),
    photo(5, { name: 'clubhouse-01.jpg', modified: ago(9), people: 1, setting: 'clubhouse', shot: 'portrait', products: 'Club Polo', colors: 'navy', descr: 'Man in a polo at the clubhouse bar' }),
    photo(6, { name: 'range-swing.jpg', modified: ago(12), people: 1, setting: 'driving range', shot: 'action', products: 'Club Polo', colors: 'white, green', descr: 'Swing at the range, belt in frame' }),
    photo(7, { name: 'buckle-detail.jpg', modified: ago(15), setting: 'studio', shot: 'close up', products: 'Classic Leather Belt', colors: 'black, silver', descr: 'Black belt with the silver buckle' }),
    photo(8, { name: 'cart-path.jpg', modified: ago(21), people: 1, setting: 'golf course', shot: 'lifestyle', products: 'Classic Leather Belt', colors: 'tan', descr: 'Golfer by the cart, tan belt' }),
    photo(9, { name: 'look-holiday-01.png', modified: ago(3), source: STUDIO, path: '', setting: 'studio', shot: 'product', products: 'Gift Box', colors: 'red', descr: 'Gift box on a snowy table' }),
    photo(10, { name: 'look-holiday-02.png', modified: ago(5), source: STUDIO, path: '', setting: 'studio', shot: 'product', products: 'Classic Leather Belt', colors: 'gold', descr: 'Belt coiled on a gold tray' }),
    photo(11, { name: 'summer-archive-11.jpg', modified: ago(48), people: 1, setting: 'golf course', shot: 'lifestyle', products: 'Club Polo', colors: 'white', descr: 'Summer round, white polo' }),
    photo(12, { name: 'IMG_2041.jpg', modified: ago(1), status: 'new' }),
    photo(13, { name: 'IMG_2042.jpg', modified: ago(1), status: 'new' }),
    photo(14, { name: 'IMG_2043.jpg', modified: ago(1), status: 'new' }),
  ];
}
function refs() {
  return [
    { id: 'in_s01', act: NL, kind: 'link', url: 'https://ads.example.com/ad/belt-gift', image: null, art: { kind: 'ad', text: 'The gift he will wear every round', bg: '#5A2320' }, title: 'Gift ad, red box', site: 'ads.example.com', note: 'Copy the box opening. Ours with the belt.', by: 'sam@example.com', at: ago(1) },
    { id: 'in_s02', act: NL, kind: 'link', url: 'https://ads.example.com/ad/two-polos', image: null, art: { kind: 'ad', text: 'Two polos. One price.', bg: '#14261C' }, title: 'Bundle offer, two polos', site: 'ads.example.com', note: 'The price in big type works.', by: 'alex@example.com', at: ago(3) },
    { id: 'in_s03', act: NL, kind: 'link', url: 'https://video.example.com/watch/fairway', image: null, art: { kind: 'ad', text: 'Walk the course with me', bg: '#1B2433' }, title: 'Creator walk and talk', site: 'video.example.com', note: '', by: 'sam@example.com', at: ago(6) },
    { id: 'in_s04', act: NL, kind: 'link', url: 'https://shop.example.com/belts', image: null, title: 'Belt collection page', site: 'shop.example.com', note: 'No picture came with this one.', by: 'jordan@example.com', at: ago(9) },
    { id: 'in_s05', act: NL, kind: 'link', url: 'https://ads.example.com/ad/review-card', image: null, art: { kind: 'ad', text: '"Best belt I own"', bg: '#3A2E22' }, title: 'Review card static', site: 'ads.example.com', note: 'Review quote, five stars.', by: 'alex@example.com', at: ago(14) },
    { id: 'in_s06', act: NL, kind: 'link', url: 'https://ads.example.com/ad/before-after', image: null, art: { kind: 'tone', bg: '#E3E6EA' }, title: 'Before and after swing', site: 'ads.example.com', note: '', by: 'sam@example.com', at: ago(20) },
  ];
}

/* the files on the sample Production cards (pages/creative/sample.js uses the same card ids and file ids, so Open the
   card lands on the card), newest first; the pictures are local sample ad pictures, a video has no picture */
function made() {
  const pic = n => 'pages/_sample/ads/ad-' + String(n).padStart(2, '0') + '.jpg';
  const f = (id, card, num, title, board, ad, version, by, days, h, o = {}) => ({ id, card_id: card, num, title, board, ad, version, by, from_frame: by === 'Frame',
    name: 'Northlake_' + ad + '_4x5_v' + version + '.jpg', mime: 'image/jpeg', size: 268000, video: false, created_at: ago(days, h), meta: null, ...o });
  const img = n => ({ thumb: pic(n), view: pic(n), url: pic(n), download: pic(n) });
  const vid = (ad, v, bg) => ({ name: 'Northlake_' + ad + '_9x16_v' + v + '.mp4', mime: 'video/mp4', size: 18400000, video: true, thumb: null, view: null, url: null, download: null, art: { kind: 'tone', bg } });
  const inMeta = (state, name, days) => ({ meta: { state, ad_name: name, checked_at: ago(days, 9) } });
  return [
    f('f434_4_1', 'card_434', '434', 'Holiday sale images', 'review', '434-4', 1, 'Casey Brooks', 1, 17, img(4)),
    f('f434_3_1', 'card_434', '434', 'Holiday sale images', 'review', '434-3', 1, 'Casey Brooks', 1, 16, img(3)),
    f('f434_2_1', 'card_434', '434', 'Holiday sale images', 'review', '434-2', 1, 'Casey Brooks', 1, 15, img(2)),
    f('f434_1_2', 'card_434', '434', 'Holiday sale images', 'review', '434-1', 2, 'Casey Brooks', 1, 14, img(1)),
    f('f435_1_2', 'card_435', '435', 'Holiday countdown', 'review', '435-1', 2, 'Sam Rivera', 2, 18, vid('435-1', 2, '#1B2433')),
    f('f424_3_1', 'card_424', '424', 'Cyber week statics', 'ready', '424-3', 1, 'Jordan Lee', 3, 15, img(7)),
    f('f424_2_1', 'card_424', '424', 'Cyber week statics', 'ready', '424-2', 1, 'Jordan Lee', 3, 14, img(6)),
    f('f424_1_1', 'card_424', '424', 'Cyber week statics', 'ready', '424-1', 1, 'Jordan Lee', 3, 13, img(5)),
    f('f434_1_1', 'card_434', '434', 'Holiday sale images', 'review', '434-1', 1, 'Riley Chen', 3, 11, img(9)),
    f('f435_1_1', 'card_435', '435', 'Holiday countdown', 'review', '435-1', 1, 'Riley Chen', 4, 16, vid('435-1', 1, '#14261C')),
    f('f426_3_1', 'card_426', '426', 'Gift guide stills', 'ready', '426-3', 1, 'Jordan Lee', 5, 15, img(10)),
    f('f426_2_1', 'card_426', '426', 'Gift guide stills', 'ready', '426-2', 1, 'Jordan Lee', 5, 14, img(11)),
    f('f426_1_1', 'card_426', '426', 'Gift guide stills', 'ready', '426-1', 1, 'Jordan Lee', 5, 13, img(12)),
    f('f420_2_1', 'card_420', '420', 'Order by reminder', 'scheduled', '420-2', 1, 'Jordan Lee', 6, 15, { ...img(14), ...inMeta('paused', '420-2 | Holiday | Broad', 0) }),
    f('f420_1_1', 'card_420', '420', 'Order by reminder', 'scheduled', '420-1', 1, 'Jordan Lee', 6, 14, { ...img(13), ...inMeta('paused', '420-1 | Holiday | Broad', 0) }),
    f('f428_1_3', 'card_428', '428', 'Gifting video', 'live', '428-1', 3, 'Frame', 7, 12, { ...vid('428-1', 3, '#5A2320'), ...inMeta('on', '428-1 | Video | Gifting', 0) }),
    f('f373_2_1', 'card_373', '373', 'Lifestyle, on the course', 'live', '373-2', 1, 'Riley Chen', 22, 15, { ...img(16), ...inMeta('on', '373-2 | Still | Evergreen', 0) }),
    f('f373_1_1', 'card_373', '373', 'Lifestyle, on the course', 'live', '373-1', 1, 'Riley Chen', 22, 14, { ...img(15), ...inMeta('in', '373-1 | Still | Evergreen', 1) }),
  ];
}

let W = null;
const world = () => (W || (W = { photos: photos(), refs: refs(), made: made(), n: 0 }));
/** A clean world (tests). */
export function resetSample() { W = null; }

const words = x => [x.descr, x.name, x.products, x.colors, x.setting, x.shot, x.path].join(' ').toLowerCase();
/** GET /api/assets, filtered as listAssets does. */
export function sampleAssets(act, { q = '', people = 'all', setting = '', kind = 'photos', offset = 0 } = {}) {
  if (act !== NL) return { act, items: [], looks: 0, ads: 0, counts: {}, settings: [], synced_at: null, sources: [] };
  const all = world().photos;
  const f = peopleFilter(people);
  const ws = String(q || '').toLowerCase().split(/\s+/).filter(w => w.length > 1);
  const items = all.filter(x => (f.people !== 'yes' || +x.people > 0) && (f.people !== 'no' || !+x.people) && (!f.source || x.source === f.source)
    && (!setting || x.setting === setting) && ws.every(w => words(x).includes(w)))
    .sort((a, b) => String(b.modified).localeCompare(String(a.modified)));
  const tagged = all.filter(x => x.status === 'tagged');
  const by = {};
  for (const x of tagged) by[x.setting] = (by[x.setting] || 0) + 1;
  return {
    /* the sample folder holds no finished ads: kind=ads is empty, photos and all are the same; offset pages like the server */
    act, items: kind === 'ads' ? [] : copy(items.slice(Math.max(0, +offset || 0))), looks: tagged.filter(x => x.source === STUDIO).length, ads: 0,
    counts: { tagged: tagged.length, new: all.filter(x => x.status === 'new').length },
    settings: Object.entries(by).map(([s, n]) => ({ setting: s, n })).sort((a, b) => b.n - a.n),
    synced_at: new Date(Date.now() - 12 * 60e3).toISOString(),
    sources: [{ kind: 'drive', name: 'Brand shoots' }],
  };
}
/** GET /api/inspo */
export function sampleInspo(act) { return { items: act === NL ? copy(world().refs) : [] }; }
/** GET /api/production/files: one brand's finished files, newest first (another sample brand has none). */
export function sampleMade(act) {
  const files = act === NL ? copy(world().made) : [];
  return { act, files, total: files.length, cap: 400 };
}
/** GET /api/brand/assets-link */
export function sampleLink(act) {
  return act === NL ? { url: 'https://drive.example.com/folders/northlake-brand-shoots', label: 'Brand shoots', kind: 'drive', from: 'link' } : { url: null, label: '', kind: null, from: null };
}

/** write.js setWriter for this page: the two named writes, kept in this tab. */
export async function sampleWrite(name, body = {}) {
  const w = world();
  if (name === 'inspo.save') {
    if (body.act !== NL) throw fail('Pick a brand to save it to.');
    let u;
    try { u = new URL(String(body.url || '')); } catch { throw fail('That is not a link that can be opened.'); }
    const dup = w.refs.find(x => x.url === u.href || x.url === String(body.url));
    if (dup) return { item: copy(dup), already: true };
    const site = u.hostname.replace(/^www\./, '');
    const item = { id: 'in_new' + (++w.n), act: NL, kind: 'link', url: String(body.url), image: null, title: site, site, note: body.note || null, by: 'you@example.com', at: new Date().toISOString() };
    w.refs.unshift(item);
    return { item: copy(item) };
  }
  if (name === 'inspo.note') {
    const it = w.refs.find(x => x.id === body.id);
    if (!it) throw fail('not found', 404);
    it.note = String(body.note || '').trim() || null;
    return { item: copy(it) };
  }
  return { ok: true, sample: true };
}
