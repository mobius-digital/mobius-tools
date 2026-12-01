/* Sample world only: a stand-in ad picture per ad id, so every screen that shows a creative is laid out and judged
   against a real looking 4:5 picture instead of a gray box. Drawn here (golf gear on a two tone ground, a short
   headline), never a real brand's ad, never fetched. The same id always gets the same picture. */

const PALETTES = [
  ['#F2B66A', '#E07B2E'], ['#8FB4C9', '#456E8A'], ['#D9C1A3', '#9C7A58'], ['#E79A9A', '#B4495A'],
  ['#9CC7A5', '#4E8A5E'], ['#C7B5E0', '#7B62A8'], ['#A7C9D9', '#4F7F96'], ['#E3C59A', '#A87A3E'],
];
const SHAPES = {
  wedge: '<g transform="translate(200 270) rotate(-28)"><rect x="-6" y="-170" width="12" height="190" rx="5" fill="#E9E4DA"/><path d="M-34 18h62q14 0 14 14v18q0 10-12 10h-70q-10 0-10-10z" fill="#C9C2B4"/></g>',
  putter: '<g transform="translate(210 260) rotate(14)"><rect x="-5" y="-170" width="10" height="200" rx="4" fill="#D9D3C7"/><rect x="-46" y="28" width="96" height="30" rx="10" fill="#2B2724"/></g>',
  ball: '<circle cx="210" cy="300" r="70" fill="#FBF8F3"/><circle cx="185" cy="280" r="6" fill="#E2DDD2"/><circle cx="222" cy="272" r="6" fill="#E2DDD2"/><circle cx="240" cy="306" r="6" fill="#E2DDD2"/><circle cx="200" cy="318" r="6" fill="#E2DDD2"/>',
  bag: '<rect x="150" y="170" width="110" height="230" rx="40" fill="#1E3A2E"/><rect x="170" y="130" width="14" height="60" rx="6" fill="#C9C2B4"/><rect x="200" y="110" width="14" height="80" rx="6" fill="#C9C2B4"/><rect x="230" y="140" width="14" height="50" rx="6" fill="#C9C2B4"/>',
  driver: '<g transform="translate(190 250) rotate(-18)"><rect x="-5" y="-180" width="10" height="200" rx="4" fill="#DAD4C8"/><ellipse cx="-10" cy="40" rx="62" ry="34" fill="#22201E"/></g>',
};
const LABELS = ['WEDGE TRIO', 'NEW PUTTER', 'FROM THE FOUNDER', 'GIFT GUIDE', 'BLACK FRIDAY', 'SLOW MO', '4.9 STARS', 'RANGE DAY', 'BAG DROP', 'TOUR SPIN'];
const hash = s => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const shapeFor = (name, k) => {
  const n = String(name || '').toLowerCase();
  for (const key of Object.keys(SHAPES)) if (n.includes(key)) return key;
  return Object.keys(SHAPES)[k % 5];
};

/** A 4:5 sample ad picture (data: url) for an ad id; name picks the gear when it names one. */
export function sampleArt(id, name = '') {
  const k = hash(id);
  const [a, b] = PALETTES[k % PALETTES.length];
  const label = LABELS[hash('label:' + id + ':' + name) % LABELS.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500" viewBox="0 0 400 500"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>`
    + `<rect width="400" height="500" fill="url(#g)"/><ellipse cx="205" cy="430" rx="120" ry="16" fill="#000" opacity=".12"/>${SHAPES[shapeFor(name, k)]}`
    + `<text x="28" y="118" font-family="Arial, Helvetica, sans-serif" font-size="30" font-weight="800" fill="#fff" letter-spacing="1">${label}</text>`
    + `<rect x="28" y="440" width="132" height="34" rx="17" fill="#fff" opacity=".92"/><text x="94" y="463" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="15" font-weight="700" fill="#222">SHOP NOW</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
