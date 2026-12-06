/* The sign in page in the new look (look.js isV7, or html[data-look="v7"] from the first paint: the sign in page draws
   before app.js applies the look). index.js imports this module only then, and the page keeps every flow, button and
   write exactly as it is: this file is the look only.
     1000px and wider: two panes. The glow panel (kit/v7.js heroPanel, the one ember use on the page) carries the mark,
       a small still picture of the app made of the real v7 parts (the Store sales card, the MER glass, an AI move and a
       fatigue tile, example numbers, no brand), then the line and three short lines of what is inside. The card on the
       right holds the form.
     Under 1000px: one calm card on the ground, the mark on top, the line back in the card, the three lines under it.
   The picture is decoration: aria-hidden and inert, nothing in it can be focused or pressed, no network, no motion.
   Buttons are 48px pills (the main one in ink, strong in light and dark) (Google's own button is asked for as a pill), fields are sunk wells, tokens only, every rule
   scoped under .si7 (the page root, which also carries .l7). */

import { h, svgNode } from '../../kit.js';
import { ic } from '../../kit/v7-dom.js';
import { heroPanel } from '../../kit/v7.js';
import { mark } from '../../icons.js';
import { APP_NAME, APP_WORD, AI_NAME } from '../../config.js';
import { LEDE, SIDE_LINES } from './model.js';

/** Google's renderButton shape in the new look. */
export const GOOGLE_SHAPE = 'pill';

/* example numbers for the picture (no brand, nothing real): a week of store sales and the week before */
const WEEK = [5.9, 6.4, 6.1, 7.2, 6.8, 8.1, 8.4], PREV = [5.6, 5.8, 5.5, 6.1, 6.0, 6.6, 7.3];
function line() {
  const top = 9, X = i => (i / (WEEK.length - 1)) * 100, Y = v => 100 - (v / top) * 100;
  const d = a => a.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join(' ');
  return svgNode(`<svg class="si7-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="si7-fade" x1="0" y1="0" x2="0" y2="1"><stop class="s0" offset="0"/><stop class="s1" offset="1"/></linearGradient></defs><path class="sa" d="${d(WEEK)} L100 100 L0 100 Z"/><path class="sp" d="${d(PREV)}"/><path class="sl" d="${d(WEEK)}"/></svg>`);
}
const fakeBtn = (label, kind) => h('span', { class: 'l7-btn ' + kind }, h('span', null, label));

/** The still picture of the app: four real v7 parts, slightly overlapping. */
function preview() {
  const sales = h('section', { class: 'l7-card si7-sales' },
    h('div', { class: 'l7-card-h' }, h('h2', null, 'Store sales'), h('span', { class: 'l7-win' }, 'Last 7 days')),
    h('div', { class: 'si7-big' }, h('span', { class: 'l7-num' }, '$48,920'), h('span', { class: 'l7-state good' }, ic('arrow-up'), 'Up 14%')),
    h('div', { class: 'si7-chart' }, line()));
  const mer = h('div', { class: 'l7-glass si7-mer' }, h('div', { class: 'l7-sheen' }),
    h('span', { class: 'l7-gsw' }, 'MER'),
    h('div', { class: 'l7-gn' }, h('span', { class: 'l7-num' }, '3.62', h('span', { class: 'l7-u' }, 'x')), h('span', { class: 'l7-ok' }, ic('check'), 'On goal')),
    h('div', { class: 'l7-gauge' }, h('i', { style: 'width:72%' }), h('span', { class: 'l7-tick goal', style: 'left:50%' }, h('span', null, 'Goal 2.5x'))));
  const ai = h('section', { class: 'l7-card l7-ai si7-ai' },
    h('div', { class: 'l7-card-h' }, h('span', { class: 'l7-ai-mark' }, h('span', { class: 'l7-ring' }), AI_NAME), h('span', { class: 'l7-win' }, 'This morning')),
    h('div', { class: 'l7-tile si7-move' },
      h('div', { class: 'l7-mh' }, h('h3', null, h('span', { class: 'l7-mk' }, 'Budget'), 'Raise Holiday Sale on Meta from $400 to $500 a day'), h('span', { class: 'l7-worth' }, '+$1,150 a week')),
      h('p', null, '3.1x ROAS on $2,800 this week. The goal is 2.5x.'),
      h('div', { class: 'si7-acts' }, fakeBtn('Apply', 'yes'), fakeBtn('Not now', 'no'))));
  const fat = h('div', { class: 'l7-tile si7-fat' }, h('span', { class: 'si7-fat-i' }, ic('flame')),
    h('span', { class: 'si7-fat-t' }, h('b', null, '3 ads fatigued'), h('span', null, 'CTR down 20%, frequency up')));
  return h('div', { class: 'si7-stage', 'aria-hidden': 'true', inert: '' }, sales, mer, ai, fat);
}

const lines = cls => h('ul', { class: cls }, SIDE_LINES.map(l => h('li', null, h('span', { class: 'si7-li-i', 'aria-hidden': 'true' }, ic(l.icon)), h('span', null, l.text))));

/** The glow panel beside the card (desktop only; hidden by CSS under 1000px, so it is never read twice). */
export function side() {
  return heroPanel({
    label: APP_NAME,
    kids: [
      h('div', { class: 'si7-brand' }, svgNode(mark(34)), h('b', null, APP_WORD)),
      preview(),
      h('div', { class: 'si7-say' }, h('p', { class: 'si7-line' }, LEDE), lines('si7-list')),
    ],
  });
}

/** The three lines under the card (under 1000px only; the glow panel says them on a wide screen). */
export function under() { return lines('si7-under'); }

export const CSS = `
.si.si7{min-height:100vh;min-height:100dvh;padding:12px;gap:12px;display:grid;grid-template-columns:minmax(0,1fr);place-items:center;background:none;font-family:var(--sans)}
.si7 .si7-pane{display:grid;place-items:center;width:100%;min-width:0;padding:24px 4px}
.si7 > .l7-hero{display:none}
@media (min-width:1000px){
  .si.si7{grid-template-columns:minmax(0,1.1fr) minmax(460px,1fr);place-items:stretch}
  .si7 > .l7-hero{display:flex;min-height:0;padding:40px 44px;justify-content:space-between}
  .si7 .si-logo{display:none}
  .si7 .lede.plain{display:none}
}
.si7 .si7-under{display:grid;gap:10px;width:100%;max-width:440px;margin:16px 0 0;padding:0 12px;list-style:none;font-size:var(--t2);line-height:1.4;color:var(--ink-2)}
.si7 .si7-under li{display:flex;align-items:center;gap:10px}
.si7 .si7-under .si7-li-i{display:grid;place-items:center;width:28px;height:28px;flex:none;border-radius:var(--pill);background:linear-gradient(180deg,var(--surface),var(--surface-b));box-shadow:var(--sh-tile);color:var(--ink-2)}
.si7 .si7-under .ic{width:15px;height:15px}
@media (min-width:1000px){.si7 .si7-under{display:none}}

.si7 .si7-brand{display:inline-flex;align-items:center;gap:12px;color:var(--hero-ink)}
.si7-brand b{font:700 24px/1 var(--display);letter-spacing:-.01em}
.si7 .si7-say{display:grid;gap:20px}
.si7 .si7-line{font-family:var(--display);font-size:clamp(32px,3vw,42px);font-weight:700;letter-spacing:-.03em;line-height:1.06;color:var(--hero-ink);max-width:16ch;text-wrap:balance}
.si7 .si7-list{display:grid;gap:10px;margin:0;padding:0;list-style:none;font-size:var(--t2);font-weight:500;line-height:1.35;color:var(--hero-ink)}
.si7 .si7-list li{display:flex;align-items:center;gap:12px}
.si7 .si7-li-i{display:grid;place-items:center;width:30px;height:30px;flex:none;border-radius:var(--pill);background:linear-gradient(180deg,var(--surface),var(--surface-b));box-shadow:var(--sh-tile);color:var(--ink)}
.si7 .si7-list .ic{width:16px;height:16px}

.si7 .si7-stage{--zw:1;--zh:1;position:relative;flex:none;width:600px;height:430px;margin:24px auto;zoom:min(var(--zw),var(--zh));pointer-events:none;user-select:none}
@media (max-width:1299px){.si7 .si7-stage{--zw:.86}}
@media (max-width:1199px){.si7 .si7-stage{--zw:.77}}
@media (max-width:1099px){.si7 .si7-stage{--zw:.68}}
@media (max-height:879px){.si7 .si7-stage{--zh:.86}}
@media (max-height:809px){.si7 .si7-stage{--zh:.76}}
@media (max-height:749px){.si7 .si7-stage{--zh:.66}}
@media (max-height:689px){.si7 .si7-list{display:none}}
.si7 .si7-stage > *{position:absolute}
.si7 .si7-stage .l7-card-h{padding:6px 8px 10px 12px;flex-wrap:nowrap}
.si7 .si7-stage .l7-card-h .l7-win{margin-left:0}
.si7 .si7-ai .l7-card-h .l7-win{margin-left:auto}
.si7 .si7-sales{left:0;top:30px;width:64%;padding:8px 8px 14px;z-index:1}
.si7 .si7-big{display:flex;align-items:center;gap:10px;padding:2px 12px 0}
.si7 .si7-big .l7-num{font-size:40px;font-weight:800;letter-spacing:-.035em;color:var(--ink)}
.si7 .si7-big .l7-state{padding:4px 10px 4px 6px;font-size:var(--t1);background:var(--good-bg)}
.si7 .si7-big .l7-state .ic{width:14px;height:14px}
.si7 .si7-chart{height:110px;margin:18px 12px 4px}
.si7 .si7-svg{display:block;width:100%;height:100%;overflow:visible}
.si7 .si7-svg .sa{fill:url(#si7-fade)}
.si7 .si7-svg .s0{stop-color:var(--ember);stop-opacity:.22}
.si7 .si7-svg .s1{stop-color:var(--ember);stop-opacity:0}
.si7 .si7-svg .sl{fill:none;stroke:var(--ember);stroke-width:2.5;vector-effect:non-scaling-stroke;stroke-linejoin:round;stroke-linecap:round}
.si7 .si7-svg .sp{fill:none;stroke:var(--muted);stroke-width:1.5;stroke-dasharray:4 4;vector-effect:non-scaling-stroke}
.si7 .si7-mer{left:auto;right:0;top:0;width:42%;z-index:3}
.si7 .si7-mer .l7-gauge{margin:34px 0 6px}
.si7 .si7-ai{left:22%;top:236px;width:76%;padding:8px;z-index:2}
.si7 .si7-ai .l7-card-h{padding:6px 8px 10px 10px}
.si7 .si7-ai .l7-ai-mark{font-size:var(--t2)}
.si7 .si7-ai .l7-ring{width:16px;height:16px;border-width:3.5px}
.si7 .si7-move{position:relative;padding:14px}
.si7 .si7-move h3{font-family:var(--display);font-size:var(--t2);font-weight:700;line-height:1.3;color:var(--ink);text-wrap:balance}
.si7 .si7-move p{margin-top:4px;font-size:var(--t1);line-height:1.4;color:var(--ink-2)}
.si7 .si7-acts{display:flex;gap:8px;margin-top:12px}
.si7 .si7-acts .l7-btn{height:36px;padding:0 16px;font-size:var(--t1)}
.si7 .si7-fat{left:auto;right:-14px;top:174px;display:flex;flex-direction:row;align-items:center;gap:10px;padding:10px 16px 10px 10px;border-radius:var(--pill);z-index:4}
.si7 .si7-fat-i{display:grid;place-items:center;width:32px;height:32px;border-radius:var(--pill);color:var(--bad);background:var(--bad-bg)}
.si7 .si7-fat-i .ic{width:16px;height:16px}
.si7 .si7-fat-t{display:grid;gap:1px;font-size:var(--t1);color:var(--muted);line-height:1.3}
.si7 .si7-fat-t b{font-size:var(--t2);font-weight:700;color:var(--ink)}

.si7 .si-card{max-width:440px;padding:40px;border-radius:var(--r1);background:linear-gradient(180deg,var(--surface),var(--surface-b));box-shadow:var(--sh-card)}
.si7 .si-logo{gap:10px;margin-bottom:28px}
.si7 .si-logo b{font:700 22px/1 var(--display);letter-spacing:-.01em}
.si7 h1{font-family:var(--display);font-size:var(--t4);line-height:1.15;font-weight:700;letter-spacing:-.02em;text-wrap:balance}
.si7 .lede{margin:0 0 28px;font-size:var(--t2);line-height:1.5;color:var(--ink-2);text-wrap:pretty}
.si7 .si-stack{gap:12px}
.si7 .si-gslot{min-height:48px}

.si7 .si-stack .btn{height:48px;border-radius:var(--pill);font-size:var(--t2);font-weight:600;gap:10px;transition:transform var(--d-press) var(--ease-out),background-color var(--d-fast) ease}
.si7 .btn.primary{background:var(--ink);color:var(--surface);box-shadow:var(--sh-tile)}
.si7 .btn.secondary{background:linear-gradient(180deg,var(--btn-a),var(--btn-b));color:var(--ink);box-shadow:var(--sh-tile)}
.si7 .btn.ghost{background:none;color:var(--ink-2);box-shadow:none}
@media (hover:hover){
  .si7 .btn.secondary:not([aria-disabled="true"]):hover{color:var(--ink);background:linear-gradient(180deg,var(--btn-a),var(--btn-a))}
  .si7 .btn.ghost:not([aria-disabled="true"]):hover{background:color-mix(in oklab,var(--ink) 6%,transparent);color:var(--ink)}
}
.si7 .btn:active:not([aria-disabled="true"]){transform:scale(.97)}
.si7 .btn[aria-disabled="true"]{opacity:.55;box-shadow:none}
.si7 .btn:focus-visible{outline:none;box-shadow:var(--focus)}

.si7 .field{gap:8px}
.si7 .field label{font-size:var(--t2);font-weight:600;color:var(--ink-2)}
.si7 .inp{height:48px;padding:0 16px;border-radius:var(--r3);background:var(--sunk);box-shadow:var(--sh-sunk);font-size:16px;color:var(--ink)}
.si7 .inp:focus-visible{box-shadow:var(--sh-sunk),0 0 0 2px var(--ink)}
.si7 .inp::placeholder{color:var(--muted)}
.si7 .field-h{font-size:var(--t1);line-height:1.45;color:var(--muted)}
.si7 .si-code{height:60px;font:700 28px/1 var(--display);letter-spacing:.4em;padding-left:calc(16px + .4em)}

.si7 .si-or{margin:16px 0;font-size:var(--t1);font-weight:500;color:var(--muted)}
.si7 .si-note{font-size:var(--t1);line-height:1.5;color:var(--muted)}
.si7 .si-line{margin-top:16px;font-size:var(--t2);line-height:1.5;color:var(--ink-2)}
.si7 .si-line:empty{margin-top:0}
.si7 .si-msg{margin:0 0 20px;padding:12px 16px;border-radius:var(--r3);font-size:var(--t2);line-height:1.5}
.si7 .si-inbox{gap:12px;padding:20px;border-radius:var(--r2);background:var(--sunk);box-shadow:var(--sh-sunk)}
.si7 .si-inbox h2{font:700 var(--t3)/1.2 var(--display);letter-spacing:-.01em}
.si7 .si-inbox .si-note{font-size:var(--t2);color:var(--ink-2)}
.si7 .si-foot{align-items:center;margin-top:12px;font-size:var(--t1);color:var(--muted)}
.si7 .si-foot a{display:inline-flex;align-items:center;min-height:44px;padding:0 4px;color:var(--ink-2);text-underline-offset:3px}

@media (max-width:480px){
  .si.si7{padding:8px}
  .si7 .si7-pane{padding:16px 0}
  .si7 .si-card{padding:28px 20px 16px;border-radius:var(--r1)}
  .si7 .si-logo{margin-bottom:24px}
}
`;
