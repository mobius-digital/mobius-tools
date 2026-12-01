/* Sample world only: a picture for each sample ad, so the ad pages (What works, Production, a report's Best ads,
   Sale day's Top ads, Ads > Meta) can be judged with pictures instead of gray boxes (audit DESIGN-15). Real brands get
   their thumbnails from the ad creative read; nothing here is ever drawn for a signed in brand.
   sampleThumb(seed, { video }) -> an SVG data address, the same picture for the same seed every time. */

const SCENES = [
  ['#2F5D46', '#173326', '#E9E2D0'],   // fairway green
  ['#E8DCC4', '#C9B48E', '#2B2620'],   // bunker sand
  ['#25344F', '#121A2B', '#F2EEE6'],   // night navy
  ['#F08A3C', '#B8451A', '#FFF4E8'],   // ember
  ['#5B6770', '#2F363C', '#F4F1EA'],   // slate
  ['#8FB8A8', '#4E7D6B', '#14261F'],   // sage
];
const hash = s => { let x = 2166136261; for (const ch of String(s || '')) { x ^= ch.charCodeAt(0); x = Math.imul(x, 16777619); } return x >>> 0; };

/* three plain product shapes: a ball, a wedge head, a polo */
const ball = ink => `<circle cx="160" cy="196" r="70" fill="#F7F5F0"/><circle cx="160" cy="196" r="70" fill="url(#sh)"/>`
  + Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `<circle cx="${(160 + Math.cos(a) * 40).toFixed(1)}" cy="${(196 + Math.sin(a) * 40).toFixed(1)}" r="5" fill="${ink}" opacity=".08"/>`; }).join('');
const wedge = () => `<path d="M118 120 L214 104 Q236 101 238 124 L246 236 Q248 262 222 266 L132 276 Q110 278 108 256 Z" fill="#D9DCDF"/><path d="M118 120 L214 104 Q236 101 238 124 L246 236 Q248 262 222 266 L132 276 Q110 278 108 256 Z" fill="url(#sh)"/>`
  + Array.from({ length: 6 }, (_, i) => `<line x1="128" x2="232" y1="${150 + i * 18}" y2="${144 + i * 18}" stroke="#9BA2A8" stroke-width="3" stroke-linecap="round"/>`).join('');
const polo = ink => `<path d="M112 120 L140 104 Q160 118 180 104 L208 120 L236 150 L216 172 L206 162 L206 282 L114 282 L114 162 L104 172 L84 150 Z" fill="${ink}" opacity=".92"/><path d="M146 106 L160 136 L174 106" fill="none" stroke="#FFFFFF" stroke-opacity=".5" stroke-width="3"/>`;

export function sampleThumb(seed, { video = false } = {}) {
  const n = hash(seed);
  const [a, b, ink] = SCENES[n % SCENES.length];
  const shape = [ball, wedge, polo][(n >>> 3) % 3](ink);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 400" width="320" height="400">`
    + `<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`
    + `<radialGradient id="sh" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".35"/><stop offset="1" stop-color="#000000" stop-opacity=".18"/></radialGradient></defs>`
    + `<rect width="320" height="400" fill="url(#bg)"/>`
    + `<ellipse cx="160" cy="300" rx="104" ry="14" fill="#000000" opacity=".18"/>`
    + shape
    + `<rect x="24" y="332" width="${120 + (n % 80)}" height="12" rx="6" fill="${ink}" opacity=".85"/>`
    + `<rect x="24" y="352" width="${70 + (n % 50)}" height="8" rx="4" fill="${ink}" opacity=".45"/>`
    + (video ? `<rect width="320" height="400" fill="#000000" opacity=".12"/>` : '')
    + `</svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
