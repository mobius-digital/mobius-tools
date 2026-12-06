/* The sign in page in the new look (look.js isV7, or html[data-look="v7"] from the first paint: the sign in page draws
   before app.js applies the look). index.js imports this module only then, and the page keeps every flow, button and
   write exactly as it is: this file is the look only.
     1000px and wider: two panes. The glow panel (kit/v7.js heroPanel, the one ember use on the page) carries the mark
       and the line; the card on the right holds the form.
     Under 1000px: one calm card on the ground, the mark on top, the line back in the card.
   Buttons are 48px pills (the main one in ink, strong in light and dark) (Google's own button is asked for as a pill), fields are sunk wells, tokens only, every rule
   scoped under .si7 (the page root, which also carries .l7). */

import { h, svgNode } from '../../kit.js';
import { heroPanel } from '../../kit/v7.js';
import { mark } from '../../icons.js';
import { APP_NAME, APP_WORD } from '../../config.js';
import { LEDE } from './model.js';

/** Google's renderButton shape in the new look. */
export const GOOGLE_SHAPE = 'pill';

/** The glow panel beside the card (desktop only; hidden by CSS under 1000px, so it is never read twice). */
export function side() {
  return heroPanel({
    label: APP_NAME,
    kids: [
      h('div', { class: 'si7-brand' }, svgNode(mark(34)), h('b', null, APP_WORD)),
      h('p', { class: 'si7-line' }, LEDE),
    ],
  });
}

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
.si7-brand{display:inline-flex;align-items:center;gap:12px;color:var(--hero-ink)}
.si7-brand b{font:700 24px/1 var(--display);letter-spacing:-.01em}
.si7-line{font-family:var(--display);font-size:var(--t5);font-weight:700;letter-spacing:-.03em;line-height:1.06;color:var(--hero-ink);max-width:13ch;text-wrap:balance}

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
