/* Creative > Production, sample world only: Northlake Golf's board, four card answers, the launch world (three ad
   sets) and a writer that keeps every change in this tab. Every name here is invented; nothing is real and nothing
   is sent anywhere. Dates follow today, so Late and "Due this week" read the same on any day.
     sampleBoard(act)      GET /api/production?act=        (a client gets needs and coming, as the worker answers)
     sampleCard(id)        GET /api/production/card?id=
     sampleWrite(name, b)  write.js setWriter: move, field, decide, comment, send, share, launch.prep, preview, create,
                           and the new look's comment edit and delete, Mentions opened and Update (a new version)
     sampleMentions()      GET /api/production/mentions?act=all: the comments that @mention the sample person (Sam)
     resetSample()         a clean world (tests) */

import { localDate } from '../../window.js';
import { briefLines, lineOf } from './model.js';

const NL = 'brand_northlake_golf';
const addDays = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const iso = (s, h = 16) => s + 'T' + String(h).padStart(2, '0') + ':10:00Z';
const copy = v => JSON.parse(JSON.stringify(v));
const fail = (msg, status = 400) => Object.assign(new Error(msg), { status });

const ART = {
  bf: { kind: 'ad', text: 'Buy one belt, get one 50% off', bg: '#14261C' },
  cm: { kind: 'ad', text: 'Cyber Monday: 30% off every belt', bg: '#1B2433' },
  gift: { kind: 'ad', text: 'The gift a golfer wears', bg: '#5A2320' },
  green: { kind: 'tone', bg: '#DCE7DD' }, warm: { kind: 'tone', bg: '#F1E7DA' }, slate: { kind: 'tone', bg: '#E3E6EA' },
};

/* Card 483 (card v4, 2026-12-16): the brief of the real card Ahsan got stuck on, told in the sample world (Northlake
   Golf, the Ridge 02 wedge, the sample team), with drawn pictures so the review screen has something to pin notes on.
   A picture is an SVG made here: a 4:5 ad (the headline over a wedge face) or a quieter layout inspo. */
const svg = body => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="1080" height="1350">${body}</svg>`);
const wrapT = (t, n) => { const w = String(t).split(' '), out = ['']; for (const x of w) { if ((out[out.length - 1] + ' ' + x).trim().length > n) out.push(x); else out[out.length - 1] = (out[out.length - 1] + ' ' + x).trim(); } return out; };
const xml = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const lines = (t, x, y, size, n, fill, weight = 700) => wrapT(t, n).map((l, i) => `<text x="${x}" y="${y + i * size * 1.15}" font-family="Helvetica, Arial, sans-serif" font-size="${size}" font-weight="${weight}" fill="${fill}">${xml(l)}</text>`).join('');
function adPic(head, sub, cta, v = 1, shape = 'face') {
  const face = shape === 'split'
    ? `<rect x="40" y="200" width="150" height="180" rx="14" fill="#C9A44C"/><rect x="210" y="200" width="150" height="180" rx="14" fill="#8C7434"/><circle cx="285" cy="290" r="34" fill="#5E4E24"/>${lines('DAY ONE', 52, 400, 13, 40, '#E9DDB8')}${lines('ONE SEASON LATER', 222, 400, 13, 40, '#E9DDB8')}`
    : `<ellipse cx="200" cy="300" rx="120" ry="92" fill="#C9A44C"/><ellipse cx="200" cy="300" rx="54" ry="40" fill="#7E6A30"/>${[0, 1, 2, 3, 4].map(i => `<line x1="110" y1="${266 + i * 17}" x2="290" y2="${266 + i * 17}" stroke="#9B8540" stroke-width="3"/>`).join('')}${shape === 'rings' ? '<circle cx="200" cy="300" r="70" fill="none" stroke="#F26411" stroke-width="3"/><circle cx="200" cy="300" r="40" fill="none" stroke="#F26411" stroke-width="3"/>' : ''}`;
  return svg(`<rect width="400" height="500" fill="#14261C"/>${lines(head, 32, 64, 26, 24, '#F3EAD0')}${face}${lines(sub, 32, 430, 14, 46, '#B9C7BC', 500)}<rect x="32" y="452" width="${Math.min(300, 40 + cta.length * 8)}" height="30" rx="15" fill="#C9A44C"/>${lines(cta, 48, 472, 13, 60, '#14261C')}${v > 1 ? `<text x="368" y="30" font-family="Helvetica" font-size="12" fill="#B9C7BC" text-anchor="end">v${v}</text>` : ''}`);
}
function inspoPic(title, tone) {
  return svg(`<rect width="400" height="500" fill="${tone}"/><rect x="28" y="28" width="344" height="60" rx="6" fill="#00000022"/>${lines(title, 40, 66, 18, 34, '#1B1A1A')}<rect x="60" y="120" width="280" height="250" rx="12" fill="#00000018"/><circle cx="200" cy="245" r="70" fill="#00000022"/><rect x="28" y="400" width="200" height="16" rx="8" fill="#00000026"/><rect x="28" y="428" width="140" height="28" rx="14" fill="#00000030"/>${lines('Layout inspo', 40, 486, 12, 40, '#1B1A1A', 500)}`);
}
function photoPic() {
  return svg(`<rect width="400" height="500" fill="#E7E2D6"/><ellipse cx="200" cy="250" rx="150" ry="118" fill="#B9974A"/><ellipse cx="205" cy="256" rx="70" ry="54" fill="#6F5C28"/>${[0, 1, 2, 3, 4, 5].map(i => `<line x1="90" y1="${200 + i * 20}" x2="310" y2="${200 + i * 20}" stroke="#8E7A3A" stroke-width="3"/>`).join('')}${lines('Played wedge face, after one season', 28, 460, 14, 50, '#474443', 500)}`);
}
export const CARD483 = Object.freeze({
  title: 'Yes, the gold wears', product: 'Ridge 02', format: 'Static',
  idea: 'Get ahead of the most common complaint. The gold finish wears where you hit the ball and it does not change how the club plays, so we show the wear as proof you play.',
  rules: ['Follow the inspo for layout only', 'Northlake dark green and gold, not lime green', 'Real Ridge 02 photos, no AI generations'],
  angle: 'Product aware: honest objection, the gold finish wears', testing: 'New concept', priority: 'High',
  ads: [
    { head: 'Yes, the gold wears. Right where you hit it.', sub: 'Every mark on the face is a shot that checked up.', cta: 'Start wearing yours in', inspo: 'https://frame.example.com/f/face-rings',
      vis: 'Close-up of a played Ridge 02 face with the gold worn off in the center (the grooves after a season photo).', els: 'Target rings drawn over the worn spot. Small label: "After one season".', shape: 'rings', tone: '#E8E4DC', inspoName: 'Face rings' },
    { head: 'Proof you have been hitting it pure.', sub: 'The gold wears where the ball meets the face. It does not change how it plays.', cta: 'Shop Ridge 02', inspo: 'https://frame.example.com/f/no-fear',
      vis: 'Played gold wedge mid-swing against sky and trees, wear visible on the face.', els: 'Pill: "Forged 1020, CNC-milled grooves".', shape: 'face', tone: '#DCE3EA', inspoName: 'No fear over the ball' },
    { head: 'Day one vs one season later', sub: 'Still forged. Still yours.', cta: 'Shop Ridge 02', inspo: 'https://frame.example.com/f/day-one',
      vis: 'New shiny wedge on the left, worn wedge on the right, same angle.', els: 'Two photos labelled "DAY ONE" and "ONE SEASON LATER". Line under: "The finish wears with play. The performance does not."', shape: 'split', tone: '#EDE3D3', inspoName: 'Pro spin vs Saturday' },
    { head: 'We will tell you what most brands will not: the finish wears.', sub: 'It does not change how it plays. It just shows you have been playing.', cta: 'Try it for 60 days', inspo: 'https://frame.example.com/f/spin',
      vis: 'Low angle of a played gold wedge on grass, scuffs visible.', els: 'Pill: "60 days to try it".', shape: 'face', tone: '#E3E9DF', inspoName: 'Why your wedges do not spin' },
  ],
});

const ADSETS = [
  { id: '9900101', name: '{num} | Holiday | Broad', status: 'ACTIVE', campaign: 'Sales | Testing' },
  { id: '9900102', name: 'Evergreen | Best sellers', status: 'ACTIVE', campaign: 'Sales | Evergreen' },
  { id: '9900103', name: 'Past buyers', status: 'PAUSED', campaign: 'Sales | Evergreen' },
];
const LINK = 'https://northlake.example.com/collections/holiday';

/* a real picture on one card, so the board is tried with a real <img> thumbnail (a drag that starts on it) */
const SHOT = new URL('../../../assets/screenshots/2-daily.png', import.meta.url).href;

let W = null;
function world() {
  if (W) return W;
  const t = localDate('America/Chicago');
  const d = n => addDays(t, n);
  const row = (o) => ({ act_id: NL, brand: 'Northlake Golf', late: false, launch_on: '', needs_client: '', approved_by: null, since: d(-10), off_on: null, versions: 0, open_notes: 0, thumb: null, ...o });
  const cards = [
    row({ id: 'card_438', num: '438', title: 'Holiday gift guide', board: 'brief', format: 'Carousel', assignee: 'Sam Rivera', due: d(3), art: ART.warm, needs_client: 'idea', client_sent_at: iso(d(-1)), client_due: d(2) }),
    row({ id: 'card_437', num: '437', title: 'Shopping photos, belts', board: 'brief', format: 'Static', assignee: '', due: d(4) }),
    row({ id: 'card_483', num: '483', title: CARD483.title, board: 'review', format: 'Static', assignee: 'Riley Chen', due: d(-12), late: true, versions: 4, thumb: adPic(CARD483.ads[0].head, CARD483.ads[0].sub, CARD483.ads[0].cta, 1, 'rings'),
      meta: { priority: 'High', angle: CARD483.angle, testing: CARD483.testing, tags: ['Ridge 02', 'Static'], watch: ['Sam Rivera', 'Jordan Lee'], result: '', learning: '', idea: CARD483.idea, rules: CARD483.rules.slice(),
        ads: CARD483.ads.map((a, i) => ({ ad: '483-' + (i + 1), head: a.head, sub: a.sub, cta: a.cta, vis: a.vis, els: a.els, inspo: a.inspo, owner: 'Riley Chen', due: d(-12) })) } }),
    row({ id: 'card_480', num: '480', title: 'Spend the difference on green fees', board: 'live', format: 'Video', assignee: 'Sam Rivera', due: '', since: d(-9), art: ART.green,
      meta: { priority: 'Medium', tags: ['Ridge 02', 'Video'], testing: 'New angle', result: 'Loser', learning: '0.8% CTR, 3 carts, no sales on $161. Drop the green fees angle, test price proof instead.' } }),
    row({ id: 'card_491', num: '491', title: 'Your 3-iron has not left the ground since 2019', board: 'live', format: 'Static', assignee: 'Riley Chen', due: '', since: d(-2), art: ART.slate,
      meta: { tags: ['Static'], testing: 'New concept', result: 'Keep running', learning: 'Too early to call. Read again Friday.' } }),
    row({ id: 'card_431', num: '431', title: 'The belt that does more than a $150 one', board: 'making', format: 'Video', assignee: 'Riley Chen', due: d(2), art: ART.green }),
    row({ id: 'card_430', num: '430', title: 'Christmas order by ads', board: 'making', format: 'Static', assignee: 'Casey Brooks', due: d(-2), late: true, art: ART.warm, thumb: SHOT }),
    row({ id: 'card_434', num: '434', title: 'Holiday sale images', board: 'review', format: 'Static', assignee: 'Casey Brooks', due: d(1), launch_on: d(3), needs_client: 'ad', client_sent_at: iso(d(-3)), client_due: d(1), versions: 4, open_notes: 2, art: ART.bf }),
    row({ id: 'card_435', num: '435', title: 'Holiday countdown', board: 'review', format: 'Video', assignee: 'Sam Rivera', due: d(1), versions: 2, art: ART.slate }),
    row({ id: 'card_424', num: '424', title: 'Cyber week statics', board: 'ready', format: 'Static', assignee: 'Jordan Lee', due: d(0), versions: 3, art: ART.cm }),
    row({ id: 'card_426', num: '426', title: 'Gift guide stills', board: 'ready', format: 'Static', assignee: 'Jordan Lee', due: d(2), versions: 3, open_notes: 1, art: ART.gift }),
    row({ id: 'card_420', num: '420', title: 'Order by reminder', board: 'scheduled', format: 'Static', assignee: 'Jordan Lee', due: d(-1), launch_on: d(2), versions: 2, art: ART.warm }),
    row({ id: 'card_428', num: '428', title: 'Gifting video', board: 'live', format: 'Video', assignee: 'Jordan Lee', due: d(-4), since: d(-3), versions: 3, art: ART.green }),
    row({ id: 'card_373', num: '373', title: 'Lifestyle, on the course', board: 'live', format: 'Static', assignee: 'Jordan Lee', due: '', since: d(-20), art: ART.slate }),
    row({ id: 'card_418', num: '418', title: 'Early sale, 43 ads', board: 'off', format: 'Static', assignee: 'Jordan Lee', due: '', off_on: d(-6) }),
    /* other brands, so the Agency board (act 'all') has more than one brand */
    row({ act_id: 'brand_summit_sticks', brand: 'Summit Sticks', id: 'card_212', num: '212', title: 'Stick bundle, holiday', board: 'making', format: 'Static', assignee: 'Casey Brooks', due: d(1), art: ART.slate }),
    row({ act_id: 'brand_summit_sticks', brand: 'Summit Sticks', id: 'card_214', num: '214', title: 'Coach tips video', board: 'review', format: 'Video', assignee: 'Riley Chen', due: d(-1), late: true, art: ART.green }),
    row({ act_id: 'brand_summit_sticks', brand: 'Summit Sticks', id: 'card_209', num: '209', title: 'Gift card statics', board: 'ready', format: 'Static', assignee: 'Jordan Lee', due: d(2), art: ART.gift }),
    row({ act_id: 'brand_harbor_and_pine', brand: 'Harbor & Pine', id: 'card_88', num: '88', title: 'Winter candles, UGC', board: 'brief', format: 'UGC', assignee: 'Sam Rivera', due: d(5), art: ART.warm }),
    row({ act_id: 'brand_harbor_and_pine', brand: 'Harbor & Pine', id: 'card_86', num: '86', title: 'Gift set carousel', board: 'live', format: 'Carousel', assignee: 'Jordan Lee', due: '', since: d(-5), art: ART.cm }),
  ];
  const brief = (offer, head, text) => ({ v: 2, format: 'Static', sizes: ['Feed 4:5', 'Story 9:16'],
    html: `<p><strong>Idea:</strong> The Ridge belt as the gift a golfer actually wears.</p><p><strong>Offer:</strong> ${offer}</p><p><strong>Must show:</strong> The real belt and buckle, the Northlake logo.</p>` +
      (head ? `<p><strong>Headline:</strong> ${head}</p>` : '') + `<p><strong>Text:</strong> ${text}</p><p><strong>Goes to:</strong> northlake.example.com/collections/holiday</p>` });
  /* every version of each ad (the newest is the one the ad points at), so the card shows its version history */
  const files = (num, n, art, by, vers = {}) => Array.from({ length: n }, (_, i) => {
    const ad = num + '-' + (i + 1), v = vers[i + 1] || 1;
    return Array.from({ length: v }, (_, k) => ({ id: `f${num}_${i + 1}_${k + 1}`, kind: 'version', ad, version: k + 1, name: `Northlake_${ad}_4x5_v${k + 1}.jpg`, mime: 'image/jpeg', size: 268000,
      by: k + 1 < v ? 'Riley Chen' : by, created_at: iso(d(-2 - 2 * (v - k - 1))), px: '1080 x 1350', art, url: null, thumb: null, video: false }));
  }).flat();
  const ads = (num, n, status, by, vers = {}) => Array.from({ length: n }, (_, i) => {
    const v = vers[i + 1] || 1, s = typeof status === 'function' ? status(i + 1) : status;
    return { ad: num + '-' + (i + 1), file_id: `f${num}_${i + 1}_${v}`, status: s, version: v, versions: v, by: s === 'review' ? null : by, open: 0 };
  });
  const sheets = {
    card_434: { brief: brief('Buy one belt, get one 50% off. Ends Sunday.', 'Buy one belt, get one 50% off', 'Holiday at Northlake: buy one Ridge belt, get the second half price.'),
      files: files('434', 4, ART.bf, 'Casey Brooks', { 1: 2 }), ads: ads('434', 4, i => (i === 1 ? 'approved' : i === 4 ? 'changes' : 'review'), 'Avery', { 1: 2 }),
      comments: [
        { id: 'n1', who: 'Avery', kind: 'change_request', body: 'Make the buckle bigger and move the price up.', file_id: 'f434_4_1', created_at: iso(d(-2), 15), parent_id: null, fixed: false },
        { id: 'n2', who: 'Casey Brooks', kind: 'comment', body: 'Sent to the client for a yes.', created_at: iso(d(-3), 17), parent_id: null },
        { id: 'n4', who: 'Casey Brooks', kind: 'reply', body: 'On it. @Avery new version by tomorrow.', created_at: iso(d(-2), 16), parent_id: 'n1' },
        { id: 'n5', who: 'Avery', kind: 'comment', body: '@Sam can you check the buckle on 434-4 before it goes back to the client?', created_at: iso(d(-1), 11), parent_id: null },
        { id: 'n8', who: 'Sam Rivera', kind: 'comment', body: 'The client wants the price bigger on all four. @Casey can you do that today?', created_at: iso(d(-1), 15), edited_at: iso(d(-1), 16), parent_id: null },
      ] },
    card_483: (() => {
      const files = CARD483.ads.map((a, i) => ({ id: 'f483_' + (i + 1) + '_1', kind: 'version', ad: '483-' + (i + 1), version: 1, name: `Northlake_483-${i + 1}_4x5_v1.png`, mime: 'image/svg+xml', size: 240000,
        by: 'Riley Chen', created_at: iso(d(-2), 15), px: '1080 x 1350', url: adPic(a.head, a.sub, a.cta, 1, a.shape), view: adPic(a.head, a.sub, a.cta, 1, a.shape), thumb: adPic(a.head, a.sub, a.cta, 1, a.shape), video: false }))
        .concat(CARD483.ads.map((a, i) => ({ id: 'i483_' + (i + 1), kind: 'insp', ad: '483-' + (i + 1), version: null, name: a.inspoName, mime: 'image/svg+xml', size: 90000, by: 'Sam Rivera', created_at: iso(d(-13), 10),
          url: inspoPic(a.inspoName, a.tone), view: inspoPic(a.inspoName, a.tone), thumb: inspoPic(a.inspoName, a.tone), video: false })))
        .concat([{ id: 'p483_1', kind: 'insp', ad: '', version: null, name: 'Played wedge face.png', mime: 'image/svg+xml', size: 120000, by: 'Riley Chen', created_at: iso(d(0), 9), url: photoPic(), view: photoPic(), thumb: photoPic(), video: false }]);
      const html = CARD483.ads.reduce((h, a, i) => h + `<h3>483-${i + 1}</h3><p><strong>Headline:</strong> ${a.head}</p><p><strong>Text:</strong> ${a.sub}</p><p><strong>Button:</strong> ${a.cta}</p>`,
        `<p><strong>Idea:</strong> ${CARD483.idea}</p><h3>Rules</h3><ul>${CARD483.rules.map(r => `<li>${r}</li>`).join('')}</ul>`);
      return { brief: { v: 2, format: 'Static', sizes: ['Feed 4:5'], html }, files,
        ads: CARD483.ads.map((a, i) => ({ ad: '483-' + (i + 1), file_id: 'f483_' + (i + 1) + '_1', status: 'review', version: 1, versions: 1, by: null, open: 0 })),
        comments: [
          { id: 'n483a', who: 'Riley Chen', kind: 'system', body: 'Uploaded 4 ads.', created_at: iso(d(-2), 15), parent_id: null },
          { id: 'n483b', who: 'Riley Chen', kind: 'system', body: 'Added a reference: Played wedge face.', created_at: iso(d(0), 9), parent_id: null },
          { id: 'n483c', who: 'Riley Chen', kind: 'comment', body: '@Sam all four are up. The played face photo is in Inspo and photos if you want it on Ad 1 instead.', created_at: iso(d(0), 9), parent_id: null },
        ] };
    })(),
    card_438: { brief: { v: 2, format: 'Carousel', sizes: ['Feed 4:5'], html: '<p><strong>Idea:</strong> Five gifts under $60 for the golfer who has everything, one per card.</p><p><strong>Offer:</strong> Free gift wrap on every order this week.</p><p><strong>Must show:</strong> The Ridge belt, the ball marker set, the travel kit.</p>' },
      files: [], ads: [], comments: [] },
    card_435: { brief: { ...brief('Holiday countdown, three days left.', 'Three days left', 'The Ridge belt sale ends Sunday.'), format: 'Video', sizes: ['Story 9:16'] },
      files: files('435', 1, ART.slate, 'Sam Rivera', { 1: 2 }).map(f => ({ ...f, video: true, name: `Northlake_435-1_9x16_v${f.version}.mp4`, mime: 'video/mp4', px: '1080 x 1920' })), ads: ads('435', 1, 'review', 'Sam Rivera', { 1: 2 }),
      comments: [{ id: 'n7', who: 'Riley Chen', kind: 'comment', body: 'Cut the intro to two seconds. @Sam does that work for the client?', created_at: iso(d(-3), 14), parent_id: null }] },
    card_424: { brief: brief('30% off every belt, Cyber week only.', 'Cyber week: 30% off every belt', 'Every Northlake belt is 30% off until Friday.'),
      files: files('424', 3, ART.cm, 'Jordan Lee'), ads: ads('424', 3, 'approved', 'Avery'), comments: [] },
    card_426: { brief: brief('Free gift wrap on every belt.', 'Free gift wrap on every belt', 'Free gift wrap on every Ridge belt, this week only.'),
      files: files('426', 3, ART.gift, 'Jordan Lee'), ads: ads('426', 3, 'approved', 'Avery'),
      comments: [{ id: 'n3', who: 'Jordan Lee', kind: 'comment', body: 'Ad 426-3 is a test with its own headline, still to write.', created_at: iso(d(-1), 14), parent_id: null },
        { id: 'n6', who: 'Jordan Lee', kind: 'comment', body: '@Sam the 426-3 headline is yours. Something about free gift wrap?', created_at: iso(d(-1), 18), parent_id: null }] },
  };
  /* 426-3 has its own heading in the brief with no headline: it is approved but cannot be loaded */
  const held = { card_426: { '426-3': ['headline'] } };
  W = { today: t, cards, sheets, held, loaded: {}, made: 0, seen: iso(d(-2), 12) };
  return W;
}
/** A clean world (tests). */
export function resetSample() { W = null; }

const cardRow = id => world().cards.find(c => c.id === id) || null;
function sheetOf(id) {
  const c = cardRow(id);
  if (!c) return null;
  const s = world().sheets[id];
  const card = { ...copy(c), owner: c.assignee || '', share: null, brief_url: null, meta: metaFull(c.meta) };
  if (!s) return { card, brief: { html: '', format: c.format, blank: true }, files: [], comments: [], ads: [], thin: true };
  const out = copy(s);
  out.comments = out.comments.map(mark);
  return { card, ...out };
}
/* the sample person is Sam Rivera (pages/_sample/me.json): their own comments carry Edit and Delete, as the worker's do */
const ME = 'Sam Rivera';
const FIXED = ['approval', 'change_request', 'reopen', 'system'];
const mark = x => { const mine = x.who === ME && !x.deleted; return { ...x, mine, can_edit: mine && !FIXED.includes(x.kind), can_delete: mine && !FIXED.includes(x.kind) }; };

/** GET /api/production/mentions?act=all in the sample world: the comments that @mention Sam, newest first. */
export function sampleMentions() {
  const w = world();
  const out = [];
  for (const [id, s] of Object.entries(w.sheets)) {
    const c = cardRow(id);
    if (!c) continue;
    for (const x of s.comments) {
      if (x.who === ME || x.deleted || !/@sam\b/i.test(x.body || '')) continue;
      out.push({ id: x.id, card_id: id, act_id: c.act_id, brand: c.brand, num: c.num, title: c.title, who: x.who, body: x.body, kind: x.kind, file_id: x.file_id || null, parent_id: x.parent_id || null,
        created_at: x.created_at, edited: !!x.edited_at, unread: !w.seen || x.created_at > w.seen });
    }
  }
  out.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  return copy({ person: 'Sam', mentions: out, unread: out.filter(m => m.unread).length, seen_at: w.seen, sample: true });
}
/* Team alerts (2026-12-07, the shape in prod-api.md as the backend pass documents it): a card given to me, changes
   asked on a card I own, a card of mine due tomorrow or late, a client answer. Built from the sample cards. */
export function sampleAlerts() {
  const w = world();
  const row = (kind, id, by, text, ago) => { const c = cardRow(id); return c ? { id: 'al_' + kind + '_' + id, kind, card_id: id, act_id: c.act_id, brand: c.brand, num: c.num, title: c.title, by, text, at: new Date(Date.now() - ago * 60e3).toISOString(), read: (w.alertsSeenIds || []).includes(id) } : null; };
  const out = [
    row('changes', 'card_434', 'Casey Brooks', 'asked for changes', 25),
    row('assigned', 'card_437', 'Riley Chen', 'gave you this card', 140),
    row('due', 'card_430', '', 'is late', 300),
  ].filter(Boolean);
  return copy({ alerts: out, unread: out.filter(a => !a.read).length, sample: true });
}
/* the server's Ready rule: every ad approved moves a card in review to Ready and clears the client's flag */
function settle(id) {
  const c = cardRow(id), s = world().sheets[id];
  if (!c || !s) return false;
  const all = s.ads.length > 0 && s.ads.every(a => a.status === 'approved');
  if (all && c.board === 'review') Object.assign(c, { board: 'ready', approved_by: 'Sam Rivera', needs_client: '', late: false });
  return all;
}

/* card v4: the card's own fields, every key present (the worker's cardMeta) */
const META_KEYS = ['priority', 'angle', 'testing', 'tags', 'watch', 'result', 'learning', 'idea', 'rules', 'ads'];
const metaFull = m => Object.fromEntries(META_KEYS.map(k => [k, m && m[k] != null ? copy(m[k]) : (['tags', 'watch', 'rules', 'ads'].includes(k) ? [] : '')]));
/* the board's few card fields (the worker's boardMeta) */
const boardRow = c => { const m = metaFull(c.meta); const { meta, ...rest } = c; return { ...rest, priority: m.priority, tags: m.tags, watch: m.watch, outcome: m.result, learning: m.learning, ads_planned: m.ads.length }; };
/** GET /api/production?act= in the sample world. A client gets only its two lists, as the worker answers. */
export function sampleBoard(act, { client = false } = {}) {
  const w = world();
  const cards = w.cards.filter(c => act === 'all' || c.act_id === act);
  if (!client) return copy({ cards: cards.map(boardRow), today: w.today, synced_at: new Date(Date.now() - 4 * 60e3).toISOString(), team: ['Sam Rivera', 'Riley Chen', 'Casey Brooks', 'Jordan Lee', 'Avery'] });
  const pick = c => ({ id: c.id, num: c.num, title: c.title, format: c.format, thumb: c.thumb, art: c.art, launch_on: c.launch_on });
  return copy({ client: true, today: w.today,
    needs: cards.filter(c => c.needs_client && c.board !== 'live' && c.board !== 'off').map(c => ({ ...pick(c), what: c.needs_client, due: c.client_due || c.due })),
    coming: cards.filter(c => !c.needs_client && ['brief', 'making', 'review', 'ready', 'scheduled', 'live'].includes(c.board)).map(c => ({ ...pick(c), board: c.board })) });
}
/** GET /api/production/card?id= in the sample world. */
export function sampleCard(id) {
  const s = sheetOf(id);
  if (!s) throw fail('No such card.', 404);
  return s;
}

/* ---------- the launch world ---------- */
function prepFor(act, cardId, adset) {
  const c = cardRow(cardId), s = world().sheets[cardId];
  if (!c || !s) throw fail('No such card.', 404);
  const lines = briefLines(s.brief.html);
  const head = lineOf(lines, /headline/i), text = lineOf(lines, /^(text|primary|copy)/i);
  const sets = ADSETS.map(x => ({ ...x, name: x.name.replace('{num}', c.num) }));
  const pick = sets.find(x => x.id === adset) || sets[0];
  const loaded = world().loaded[cardId] || {};
  const ads = s.ads.filter(a => a.status === 'approved').map(a => {
    const missing = ((world().held[cardId] || {})[a.ad]) || (head ? [] : ['headline']);
    const f = s.files.find(x => x.id === a.file_id) || {};
    return { file_id: a.file_id, ad: a.ad, version: a.version, format: c.format, video: !!f.video, thumb: null, art: f.art || null, name: `${a.ad} | ${c.format === 'Video' ? 'Video' : 'Still'}`,
      headline: missing.includes('headline') ? { value: '', source: 'none' } : { value: head, source: 'shared' },
      primary_text: text ? { value: text, source: 'shared' } : { value: '', source: 'none' },
      link: { value: LINK, source: 'shared' }, missing, launched: loaded[a.file_id] ? [{ ad_name: loaded[a.file_id] }] : [] };
  });
  const nHeld = ads.filter(a => a.missing.length).length;
  return { ok: true, can: true, card: { id: c.id, num: c.num, title: c.title }, adsets: sets, suggested: pick.id,
    why: adset ? 'Your pick.' : 'Its own ad set: the name starts with the card number.', cta: 'SHOP_NOW',
    set: { id: pick.id, name: pick.name, count: pick.id === sets[0].id ? 4 : 9, names: [] }, ads,
    warnings: nHeld ? [`${nHeld} of ${ads.length} ads has no headline in the brief. Write it in the brief, shared or under the ad's own heading, and open this again.`] : [] };
}
function checkBody(b) {
  const p = prepFor(b.act, b.card_id, b.adset);
  const set = p.adsets.find(x => x.id === b.adset);
  if (!set) throw fail('Pick an ad set on this brand.');
  if (!Array.isArray(b.ads) || !b.ads.length) throw fail('Pick at least one ad.');
  if (b.ads.length > 12) throw fail('Up to 12 ads in one go.');
  for (const x of b.ads) {
    const a = p.ads.find(y => y.file_id === x.file_id);
    if (!a) return { error: 'One of the picked ads is not approved on this card.' };
    if (a.missing.length) return { error: `Ad ${a.ad} has no headline in the brief. Nothing was loaded.` };
  }
  return { p, set };
}

/** The sample writer: changes stay in this tab. A refusal the worker sends as HTTP 200 with { error } comes back
    the same way, so the page's send() is tested against it. */
export async function sampleWrite(name, body = {}) {
  const w = world();
  /* New card (the new look): the worker's localBrief, the next number on the brand, in Brief */
  if (name === 'prod.create') {
    if (!String(body.act || '')) return { error: 'Pick the brand.' };
    const text = String(body.text || '').trim().slice(0, 300);
    if (!text) return { error: 'Name the brief.' };
    const num = String(Math.max(0, ...w.cards.filter(c => c.act_id === body.act).map(c => +c.num || 0)) + 1);
    const id = 'card_' + num;
    w.cards.push({ act_id: String(body.act), brand: body.act === NL ? 'Northlake Golf' : '', id, num, title: text, board: 'brief', format: 'Static', assignee: String(body.owner || ''), due: /^\d{4}-\d{2}-\d{2}$/.test(body.due || '') ? body.due : '', late: false, launch_on: '', needs_client: '', approved_by: null, since: w.today, off_on: null, versions: 0, open_notes: 0, thumb: null });
    return { ok: true, id, num: +num, url: null, local: true, by: 'Sam Rivera', sample: true };
  }
  if (name === 'prod.framecopy') { const b = body || {}; return { ok: true, act: b.act, on: !!b.on, sample: true }; }
  if (name === 'prod.mentionsseen') { w.seen = new Date().toISOString(); return { ok: true, seen_at: w.seen, sample: true }; }
  if (name === 'prod.upload') { if (body.onProgress) await sampleSending(body); return sampleUpload(body); }
  if (name === 'prod.commentedit' || name === 'prod.commentdelete') return sampleComment(name, body);
  if (name === 'prod.fixed') {
    for (const sh of Object.values(w.sheets)) { const x = sh.comments.find(y => y.id === body.comment_id); if (x) { x.fixed = body.fixed !== false; x.fixed_by = x.fixed ? ME : null; return { ok: true, sample: true }; } }
    throw fail('No such note.', 404);
  }
  if (name === 'prod.filedelete' || name === 'prod.filekind') {
    for (const [cid, sh] of Object.entries(w.sheets)) {
      const f = sh.files.find(x => x.id === body.file_id && !x.deleted);
      if (!f) continue;
      if (name === 'prod.filedelete') {
        sh.files = sh.files.filter(x => x !== f);
        sh.comments.push({ id: 'n' + Date.now(), who: ME, kind: 'system', body: 'Deleted ' + (f.name || 'a file') + '.', created_at: new Date().toISOString(), parent_id: null });
        return { ok: true, file_id: f.id, sample: true };
      }
      const to = body.kind === 'version' ? 'version' : 'insp';
      const same = to === 'insp' && f.kind === 'version' && f.ad ? sh.files.filter(x => x.kind === 'version' && x.ad === f.ad) : [f];
      same.forEach(x => { x.kind = to; });
      const ad = f.ad;
      if (to === 'insp') sh.ads = sh.ads.filter(a => a.ad !== ad);
      else if (!sh.ads.some(a => a.ad === ad)) { const vs = sh.files.filter(x => x.kind === 'version' && x.ad === ad).sort((a, b) => b.version - a.version); sh.ads.push({ ad, file_id: vs[0].id, status: 'review', version: vs[0].version, versions: vs.length, by: null, open: 0 }); sh.ads.sort((x, y) => x.ad.localeCompare(y.ad, undefined, { numeric: true })); }
      sh.comments.push({ id: 'n' + Date.now(), who: ME, kind: 'system', body: to === 'insp' ? 'Moved ' + (ad || f.name) + ' to Inspo and photos. It is a reference, not an ad.' : 'Put ' + (ad || f.name) + ' back as an ad.', created_at: new Date().toISOString(), parent_id: null });
      return { ok: true, kind: to, file_ids: same.map(x => x.id), card_id: cid, sample: true };
    }
    throw fail('That file is gone.', 404);
  }
  if (name.startsWith('prod.')) {
    const c = cardRow(body.id), s = w.sheets[body.id];
    if (!c) throw fail('No such card.', 404);
    if (name === 'prod.move') { c.board = String(body.to || c.board); if (c.board !== 'review') c.needs_client = ''; if (c.board === 'ready' && body.launch_on) c.launch_on = String(body.launch_on); return { ok: true, to: c.board, ...(c.board === 'ready' && c.launch_on ? { launch_on: c.launch_on } : {}), sample: true }; }
    if (name === 'prod.field') {
      if ('owner' in body) c.assignee = String(body.owner || '');
      if ('due' in body) c.due = String(body.due || '');
      if ('launch_on' in body) c.launch_on = String(body.launch_on || '');
      if ('title' in body) { if (!String(body.title || '').trim()) return { error: 'Name the card.' }; c.title = String(body.title).trim(); }
      if ('format' in body) { if (!['Static', 'Video', 'UGC', 'Carousel'].includes(body.format)) return { error: 'Pick a format.' }; c.format = body.format; if (s) s.brief.format = body.format; }
      const keys = META_KEYS.filter(k => k in body);
      if (keys.length) {
        const ok = { priority: ['', 'High', 'Medium', 'Low'], testing: ['', 'New concept', 'New angle', 'Inside a concept'], result: ['', 'Winner', 'Loser', 'Keep running'] };
        for (const k of keys) if (ok[k] && !ok[k].includes(body[k] || '')) return { error: 'Pick one from the list.' };
        c.meta = { ...metaFull(c.meta), ...Object.fromEntries(keys.map(k => [k, copy(body[k] == null ? '' : body[k])])) };
        const said = keys.map(k => ({ priority: 'Set priority to ' + (c.meta.priority || 'none') + '.', testing: 'Testing: ' + (c.meta.testing || 'none') + '.', result: 'Called it: ' + (c.meta.result || 'none') + '.', angle: 'Set the angle.', learning: 'Wrote the learning.', ads: 'Changed the ads in the brief.' })[k]).filter(Boolean).join(' ');
        if (said && s) s.comments.push({ id: 'n' + Date.now() + '_' + (w.n = (w.n || 0) + 1), who: ME, kind: 'system', body: said, created_at: new Date().toISOString(), parent_id: null });
      }
      return { ok: true, sample: true };
    }
    if (name === 'prod.save') {
      const b = body.brief || {};
      w.sheets[c.id] = { ...(s || { files: [], ads: [], comments: [] }), brief: { v: 2, html: String(b.html || ''), format: b.format || c.format, sizes: b.sizes || [] } };
      if (b.format) c.format = b.format;
      return { ok: true, brief: w.sheets[c.id].brief, sample: true };
    }
    if (name === 'prod.comment') {
      if (!String(body.body || '').trim()) return { error: 'Write the note first.' };
      const nid = 'n' + Date.now() + '_' + (w.n = (w.n || 0) + 1);
      if (s) s.comments.push({ id: nid, who: 'Sam Rivera', kind: body.parent_id ? 'reply' : body.file_id ? 'note' : 'comment', body: String(body.body), created_at: new Date().toISOString(), parent_id: body.parent_id || null,
        file_id: body.file_id || null, shape: body.shape ? copy(body.shape) : null, fixed: false });
      c.open_notes = (c.open_notes || 0) + 1;
      return { ok: true, id: nid, mentions: [], sample: true };
    }
    if (name === 'prod.send') {
      const what = String(body.what || '');
      Object.assign(c, { needs_client: what, client_sent_at: what ? new Date().toISOString() : null, client_due: what ? addDays(w.today, 3) : '' });
      if (what === 'ad' && c.board !== 'review') c.board = 'review';
      return { ok: true, needs_client: what, sample: true };
    }
    if (name === 'prod.share') return { ok: true, url: 'https://northlake.example.com/review/' + c.num, sample: true };
    if (name === 'prod.decide') {
      if (!s) return { error: 'This card has no ads yet.' };
      /* an idea sent with no ads: one answer for the whole idea (the worker takes it with no file_id) */
      if (!body.file_id && !body.all && !s.ads.length) {
        if (!c.needs_client && !c.client_sent_at) return { error: 'This card is not waiting for your OK.' };
        if (!body.ok && !body.reset && !String(body.body || '').trim()) return { error: 'Say what needs to change.' };
        s.comments.push({ id: 'n' + Date.now(), who: 'Client', kind: body.ok ? 'approval' : 'change_request', body: body.ok ? 'Approved the idea.' : String(body.body), created_at: new Date().toISOString(), parent_id: null, fixed: false });
        c.needs_client = '';
        return { ok: true, all_approved: !!body.ok, ads: [], sample: true };
      }
      if (body.all) s.ads.forEach(a => { if (a.status !== 'approved') Object.assign(a, { status: 'approved', by: 'Sam Rivera' }); });
      else {
        const a = s.ads.find(x => x.file_id === body.file_id);
        if (!a) return { error: 'No such ad on this card.' };
        if (!body.ok && !body.reset && !String(body.body || '').trim()) return { error: 'Say what needs to change.' };
        if (body.reset) Object.assign(a, { status: 'review', by: null });
        else if (body.ok) Object.assign(a, { status: 'approved', by: 'Sam Rivera' });
        else {
          Object.assign(a, { status: 'changes', by: 'Sam Rivera' });
          s.comments.push({ id: 'n' + Date.now(), who: 'Sam Rivera', kind: 'change_request', body: String(body.body), file_id: a.file_id, created_at: new Date().toISOString(), parent_id: null, fixed: false });
          c.board = 'making';
        }
        if (body.reset && c.board === 'ready') c.board = 'review';
      }
      const all = settle(body.id);
      return { ok: true, all_approved: all, ads: copy(s.ads), sample: true };
    }
  }
  if (name === 'launch.prep') return prepFor(body.act, body.card_id, body.adset);
  if (name === 'launch.preview') {
    const k = checkBody(body);
    if (k.error) return k;
    const rows = body.ads.map(x => ({ file_id: x.file_id, ok: true, name: x.name, cta: body.cta }));
    return { ok: true, dry: true, adset: k.set.name, before: { adset: k.set.name, ads: k.p.set.count, names: [] }, after: { adset: k.set.name, ads: k.p.set.count + rows.length, names: rows.map(r => r.name) }, rows, warnings: [], sample: true };
  }
  if (name === 'launch.create') {
    const k = checkBody(body);
    if (k.error) return k;
    const loaded = w.loaded[body.card_id] = w.loaded[body.card_id] || {};
    const rows = body.ads.map(x => { loaded[x.file_id] = x.name; w.made++; return { file_id: x.file_id, ok: true, name: x.name, launch: { ad_name: x.name, adset_name: k.set.name, write: 'sample_' + w.made }, ads_manager: 'https://www.facebook.com/adsmanager/manage/ads' }; });
    /* the worker's cardToLive: Live only when every approved ad on the card is loaded */
    const s = w.sheets[body.card_id], c = cardRow(body.card_id);
    const approved = s.ads.filter(a => a.status === 'approved');
    const left = approved.filter(a => !loaded[a.file_id]);
    let card;
    if (!left.length) { Object.assign(c, { board: 'live', since: w.today, late: false }); card = { to: 'live' }; }
    else card = { held: true, why: `${left.length} approved ${left.length === 1 ? 'ad is' : 'ads are'} not in Meta yet, so the card stays in Ready.` };
    return { ok: true, made: rows.length, failed: 0, adset: k.set.name, rows, card, sample: true };
  }
  return { ok: true, sample: true };
}

/* Update: the worker's fileRow, the next version of the picked ad (the card's first ad when none is picked), a history
   line on the card, and a card in Brief or Making moves to Review. */
/* The sample world shows the bar move too: ten steps over about two seconds, and Cancel upload stops it. */
async function sampleSending({ file = {}, onProgress, signal }) {
  const total = +file.size || 0;
  for (let i = 0; i <= 10; i++) {
    if (signal && signal.aborted) throw Object.assign(new Error('Upload cancelled.'), { status: 0, cancelled: true });
    onProgress({ sent: Math.round((total * i) / 10), total });
    if (i < 10) await new Promise(r => setTimeout(r, 200));
  }
}
function sampleUpload(body) {
  const w = world();
  const q = body.query || {}, c = cardRow(q.id), file = body.file || {};
  if (!c) throw fail('No such card.', 404);
  if (!/^(image|video)\//.test(String(file.type || ''))) return { error: 'Upload an image or a video.' };
  const s = w.sheets[c.id] || (w.sheets[c.id] = { brief: { v: 2, html: '', format: c.format, sizes: [] }, files: [], ads: [], comments: [] });
  const pic = (() => { try { return typeof Blob !== 'undefined' && file instanceof Blob && URL.createObjectURL ? URL.createObjectURL(file) : null; } catch { return null; } })();
  if (q.kind === 'insp') {
    const r = { id: 'i' + c.num + '_' + (++w.made), kind: 'insp', ad: /^\d{1,4}-\d{1,2}$/.test(String(q.ad || '')) ? String(q.ad) : '', version: null, name: String(file.name || q.name || 'file'), mime: file.type, size: file.size || 0, by: ME,
      created_at: new Date().toISOString(), url: pic, view: pic, thumb: /^image\//.test(file.type) ? pic : null, video: /^video\//.test(file.type) };
    s.files.push(r);
    s.comments.push({ id: 'n' + Date.now(), who: ME, kind: 'system', body: 'Added a reference: ' + r.name + '.', created_at: r.created_at, parent_id: null });
    return { ok: true, file: copy(r), moved: null, sample: true };
  }
  const ad = /^\d{1,4}-\d{1,2}$/.test(String(q.ad || '')) ? String(q.ad) : c.num + '-1';
  const version = Math.max(0, ...s.files.filter(f => f.kind === 'version' && f.ad === ad).map(f => f.version || 0)) + 1;
  const prev = s.files.filter(f => f.ad === ad).pop();
  const f = { id: `f${c.num}_${ad.split('-')[1]}_${version}_${++w.made}`, kind: 'version', ad, version, name: String(file.name || q.name || 'file'), mime: file.type, size: file.size || 0, by: ME,
    created_at: new Date().toISOString(), art: (prev && prev.art) || c.art || null, url: pic, view: pic, thumb: /^image\//.test(file.type) ? pic : null, video: /^video\//.test(file.type) };
  s.files.push(f);
  const a = s.ads.find(x => x.ad === ad);
  if (a) Object.assign(a, { file_id: f.id, version, versions: version, status: 'review', by: null });
  else { s.ads.push({ ad, file_id: f.id, status: 'review', version, versions: 1, by: null, open: 0 }); s.ads.sort((x, y) => x.ad.localeCompare(y.ad, undefined, { numeric: true })); }
  s.comments.push({ id: 'n' + Date.now(), who: ME, kind: 'system', body: `Uploaded v${version} of ${ad} (${f.name}).`, created_at: f.created_at, parent_id: null });
  c.versions = (c.versions || 0) + 1;
  let moved = null;
  if (c.board === 'brief' || c.board === 'making') { c.board = 'review'; moved = 'review'; }
  return { ok: true, file: copy(f), moved, sample: true };
}
/* Edit or delete your own comment: the author only; a delete with replies leaves a placeholder (soft) */
function sampleComment(name, body) {
  const w = world();
  let s = null, x = null;
  for (const sh of Object.values(w.sheets)) { const hit = sh.comments.find(y => y.id === body.comment_id); if (hit) { s = sh; x = hit; break; } }
  if (!x || x.deleted) throw fail('That comment is gone.', 404);
  if (x.who !== ME || FIXED.includes(x.kind)) throw fail('Only the person who wrote it can change it.', 403);
  if (name === 'prod.commentedit') {
    const text = String(body.body || '').trim();
    if (!text) return { error: 'Write the comment, or delete it.' };
    Object.assign(x, { body: text, edited_at: new Date().toISOString() });
    return { ok: true, id: x.id, edited_at: x.edited_at, sample: true };
  }
  const kids = s.comments.filter(y => y.parent_id === x.id);
  if (body.soft && kids.length) { Object.assign(x, { deleted: true, body: 'Comment deleted.' }); return { ok: true, deleted: 1, soft: true, sample: true }; }
  s.comments = s.comments.filter(y => y.id !== x.id && y.parent_id !== x.id);
  s.comments.push({ id: 'n' + Date.now(), who: ME, kind: 'system', body: 'Sam Rivera deleted a comment.', created_at: new Date().toISOString(), parent_id: null });
  return { ok: true, deleted: 1 + kids.length, sample: true };
}
/* the sample world: opening a card marks its team alerts read (for real the server answers the bell notice) */
export function markAlertSeen(id) { const w = world(); w.alertsSeenIds = [...(w.alertsSeenIds || []), String(id || '')]; }
