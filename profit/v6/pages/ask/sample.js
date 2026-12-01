/* Ask in the sample world (?sample=1): three answers to the Home questions, one with a single proposal and one with a
   grouped proposal (two changes, one approval). Nothing is sent anywhere. sampleWrite answers ask.send by the
   question and ask.apply by marking the proposal used, so a second tap is refused the way the server refuses it.
   Ported from the full Ask page's sample (v5 pages/ask/_sample/index.json). */

import { AI_NAME } from '../../config.js';

const ANSWERS = [
  {
    q: 'How is this month going against the goal?',
    answer: 'Northlake Golf is at $61,240 in store sales this month, 4% behind the pace for the $98,000 goal. Store MER is 2.41x against a 2.50x goal.\n\nThe gap opened after the early sale ended on Nov 15. Meta spend held while new customers fell, so the cost per new customer rose from $44 to $63.',
    chart: { type: 'line', title: 'Cost per new customer, by week', unit: '$', labels: ['Oct 19', 'Oct 26', 'Nov 2', 'Nov 9', 'Nov 16'], series: [{ name: 'Cost per new customer', values: [41, 43, 44, 45, 63] }], goal: 40 },
    lookup: true, sources: 'Shopify orders, Triple Whale', open: { label: 'Open Pace', line: 'month', tab: 'pace' }, ask_why: true,
  },
  {
    q: 'What should I look at first today?',
    answer: 'The Holiday Sale campaign on Meta. It ran 3.10x ROAS at $400 a day for the last 7 days, above its 2.50x goal, and spent its whole budget by 4pm on each of the last three days.\n\nI would raise it 25%, to $500 a day. Nothing has changed yet. Tap Apply to do it.',
    proposals: [{ id: 'sp_budget1', action: 'budget', summary: 'Raise Holiday Sale on Meta from $400 to $500 a day', detail: 'Campaign: Holiday Sale (Northlake Golf)\nNow: $400 a day, 3.10x ROAS last 7 days\nAfter: $500 a day, from the next hour' }],
  },
  {
    q: 'Why did MER move this week?',
    answer: 'Store MER fell from 2.62x to 2.41x this week. Two Meta ads took $1,180 between them with one sale: the course walk video and the gift guide still. Everything else held its ROAS.\n\nTurning both off puts that money back with the ads that sell. Nothing has changed yet. Tap Apply to do them.',
    proposals: [{ id: 'sp_pause1,sp_pause2', group: true, action: 'group', summary: '2 changes, one approval', detail: '1. Turn off Course walk video\n2. Turn off Gift guide still',
      items: [{ id: 'sp_pause1', summary: 'Turn off Course walk video', detail: '$640 in 7 days, 1 sale' }, { id: 'sp_pause2', summary: 'Turn off Gift guide still', detail: '$540 in 7 days, 0 sales' }] }],
  },
];
const STEPS = ['Reading the store numbers', 'Reading Meta by campaign', 'Checking the goal', 'Writing the answer'];

const used = new Set();
let started = 0;
const wait = ms => new Promise(r => setTimeout(r, ms));

/** The sample answers' questions, for the tests. */
export const SAMPLE_QUESTIONS = ANSWERS.map(a => a.q);
/** Forget which sample proposals were used (tests). */
export function resetSample() { used.clear(); }

/** The sample door for this folder's two writes. */
export async function sampleWrite(name, body = {}, { delay = 900 } = {}) {
  if (name === 'ask.send') {
    started = Date.now();
    if (delay) await wait(delay);
    const q = String(body.question || '').trim().toLowerCase();
    const hit = ANSWERS.find(a => a.q.toLowerCase() === q);
    if (!hit) return { answer: 'In sample mode ' + AI_NAME + ' only answers the three questions under Try asking. Signed in, this question goes to the same engine the team uses in Slack and reads the brand\'s own numbers.', sample: true };
    const { q: _q, ...rest } = structuredClone(hit);
    return { ...rest, sample: true, ...(body.full ? { ask_why: false, lookup: false, answer: rest.answer + '\n\nThe reason: the early sale brought buyers forward, so the two weeks after it always run cooler. The goal did not allow for that dip.' } : {}) };
  }
  if (name === 'ask.apply') {
    const ids = String(body.id || '').split(',').filter(Boolean);
    if (!ids.length || ids.some(id => used.has(id))) return { error: 'That proposal has expired or was already handled.' };
    ids.forEach(id => used.add(id));
    if (body.cancel) return { ok: true, cancelled: true };
    if (ids.length > 1) return { ok: true, group: true, summary: ids.length + ' changes', note: 'All ' + ids.length + ' applied (sample, nothing was sent).' };
    return { ok: true, summary: 'Raised Holiday Sale to $500 a day', note: 'Raised Holiday Sale to $500 a day (sample, nothing was sent).' };
  }
  return { ok: true, sample: true };
}

/** The live steps while a sample answer is on its way. */
export function sampleProgress() {
  const n = Math.min(STEPS.length, 1 + Math.floor((Date.now() - started) / 300));
  return { steps: STEPS.slice(0, n), done: false };
}
