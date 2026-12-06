/* Agency > Production (the new look only; menu.js shows the line only when look.js isV7). "What is the team making,
   for every brand, and what is late?"
   Why it lives in Agency: the board is the team's work queue, not a brand's numbers. Designers and editors work every
   brand at once, @mentions already cross brands, the Monday team meeting reads it, and a client never sees it (they
   get the review page under their brand's Creative > Production). In the brand menu the team had to switch brand to
   see their own week.
   The same board as Creative > Production (board7.js: Board, List, Calendar, the card panel, New card, Mentions) read
   for every brand (GET /api/production?act=all), with a brand chip row (?brand=<act>) and Mine. Writes are the same
   write.js names, so moves and new cards land exactly as they do from a brand's board. Sample mode: sample.js. */

import { h } from '../../kit/v7-dom.js';
import { pageAsk, stateBox, skeleton7 } from '../../kit/v7.js';
import { isSample } from '../../data.js';
import { setWriter } from '../../write.js';
import { boardFor, photosFor } from '../creative/reads.js';
import { sampleWrite } from '../creative/sample.js';
import { canWrite } from '../creative/model.js';
import { teamBoard7 } from '../creative/board7.js';

let ALIVE = false, TICKET = 0, SHEET = null;

async function readAll({ fresh = false } = {}) {
  const [b, photos] = await Promise.all([boardFor('all', { fresh }), photosFor()]);
  if (b.state === 'error') throw new Error(b.stateNote);
  return { board: b.data || {}, asOf: b.asOf, photos };
}

export default {
  title: 'Production',
  controls: [],
  render(el, ctx) {
    const my = ++TICKET;
    ALIVE = true;
    const alive = () => my === TICKET && ALIVE;
    if (isSample()) setWriter(sampleWrite);
    ctx.setHead && ctx.setHead({ title: 'Production' });
    const s = ctx.session || {};
    if (s.role === 'client' || s.asClient) { el.replaceChildren(h('div', { class: 'l7' }, stateBox({ kind: 'noaccess', title: 'Production is for the team', text: 'Your brand’s ads waiting for a yes are under Creative, Production.' }))); return; }
    const host = h('div', { class: 'pr' });
    const page = h('div', { class: 'l7 l7-prod' }, pageAsk({ q: 'What is the team making, and what is late?', a: 'Every brand’s ad cards from brief to live. Pick a brand to see only its cards, or Mine for your own.' }), host);
    el.replaceChildren(page);
    host.replaceChildren(skeleton7('tiles', { n: 5 }));
    /* the board works on a brand id: 'all' reads and shows every brand */
    const bctx = { ...ctx, brand: { id: 'all', name: '', tz: 'America/Chicago' } };
    readAll({ fresh: true }).then(d => {
      if (!alive()) return;
      teamBoard7(host, bctx, d, { canWrite: canWrite(s), alive, reread: () => readAll({ fresh: true }), keep: sh => { SHEET = sh; } });
    }, e => {
      if (!alive()) return;
      host.replaceChildren(stateBox({ kind: 'error', title: 'Could not load Production', text: (e && e.message) || 'Check the connection and try again.', action: 'Try again', onAction: () => this.render(el, ctx) }));
    });
  },
  cleanup() {
    ALIVE = false;
    TICKET++;
    if (SHEET) { try { SHEET.leave ? SHEET.leave() : SHEET.close(true); } catch {} SHEET = null; }
    if (isSample()) setWriter(null);
  },
};
