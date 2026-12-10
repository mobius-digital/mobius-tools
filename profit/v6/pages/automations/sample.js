/* Agency > Automations, sample world only (?sample=1). Every brand, person and run is invented.
     sampleAutomations()   GET /api/automations as the worker answers it (templates and pick lists from sample-data.js)
     sampleWrite(name, b)  write.js setWriter: auto.save, auto.delete, auto.power, auto.test, auto.draft
     resetSample()         a clean world (tests)
   The sample builder reads a few plain words (a stage, a day, an hour, a number, a role, a brand name) to make its
   draft; the real one asks the AI. Its answer says so. */

import { SAMPLE_TEMPLATES, SAMPLE_OPTIONS, SAMPLE_MODES } from './sample-data.js';
import { sentenceOf, whenFor, problemOf } from './model.js';

const BRANDS = [
  { id: 'brand_northlake_golf', name: 'Northlake Golf' }, { id: 'brand_harbor_and_pine', name: 'Harbor & Pine' },
  { id: 'brand_tallgrass_apparel', name: 'Tallgrass Apparel' }, { id: 'brand_copper_kettle_pets', name: 'Copper Kettle Pets' },
  { id: 'brand_summit_sticks', name: 'Summit Sticks' },
];
const NAME = Object.fromEntries(BRANDS.map(b => [b.id, b.name]));
const copy = v => JSON.parse(JSON.stringify(v));
const fail = (msg, status = 400) => Object.assign(new Error(msg), { status });
const ago = (h, now) => new Date(now - h * 36e5).toISOString();

function view(a) {
  const s = sentenceOf(a, { brandName: NAME[a.brand] });
  const notes = [];
  if ((a.do || []).some(x => x.type === 'propose')) notes.push('It arrives as a suggestion. You make the change in Ads and tap "I did it", or tap "No".');
  if ((a.do || []).some(x => x.type === 'draft_report')) notes.push('The report is drafted and held. Nothing is sent to a client. Writing it costs AI, about 10 cents a brand (an estimate).');
  if ((a.do || []).some(x => x.type === 'ai_check')) notes.push('The AI checker reads the words on the card. It does not look at the picture or video yet.');
  return { ...a, name: a.name || s.text, brand_name: a.brand === 'all' ? 'Any brand' : NAME[a.brand] || a.brand, sentence: s, notes, costs_ai: (a.do || []).some(x => x.type === 'draft_report' || x.type === 'ai_check') };
}

let W = null;
function world() {
  if (W) return W;
  const now = Date.now();
  const autos = [
    { id: 'au_s1', template: 'plan_missing', brand: 'all', state: 'on', owner: 'sam@example.com', when: { type: 'plan_missing', hour: 10 }, if: [{ type: 'days', value: 'weekdays' }], do: [], tell: { who: [{ kind: 'me' }], text: '' } },
    { id: 'au_s2', template: 'ready_not_loaded', brand: 'brand_northlake_golf', state: 'on', owner: 'sam@example.com', when: { type: 'card_stale', status: 'ready', days: 2 }, if: [], do: [{ type: 'task', text: 'Load it', due_days: 0 }], tell: { who: [{ kind: 'role', role: 'buyer' }], text: '' } },
    { id: 'au_s3', template: 'brand_weekly', brand: 'all', state: 'on', owner: 'sam@example.com', when: { type: 'schedule', every: 'week', day: 'mon', hour: 7 }, if: [], do: [{ type: 'draft_report', period: 'weekly' }], tell: { who: [{ kind: 'role', role: 'owner' }], text: '' } },
    { id: 'au_s4', template: null, brand: 'brand_harbor_and_pine', state: 'paused', owner: 'riley@example.com', when: { type: 'metric', metric: 'mer', window: 'yesterday', compare: 'below', line: 2.2 }, if: [], do: [{ type: 'propose', change: 'budget', note: 'Bring the prospecting budget back to the weekday level' }], tell: { who: [{ kind: 'role', role: 'buyer' }, { kind: 'me' }], text: '' } },
    { id: 'au_s5', template: 'number_unusual', brand: 'all', state: 'on', owner: 'sam@example.com', when: { type: 'usual_range', metric: 'revenue' }, if: [], do: [], tell: { who: [{ kind: 'role', role: 'owner' }, { kind: 'role', role: 'buyer' }], text: '' } },
  ].map(view);
  const run = (id, a, h, result, why, brand, ai = 0) => ({ id, automation_id: a, brand_id: brand || null, brand: brand ? NAME[brand] : null, started_at: ago(h, now), result, why, title: why, ai_in: ai ? 980 : 0, ai_out: ai ? 140 : 0, ai_usd: ai, tapped_by: null, tapped_at: null });
  const runs = [
    run('rn_01', 'au_s2', 1.2, 'done', 'Card 418, Holiday sale images v5, sat in Ready for 2 days. Put "Load it" on Jordan Lee\'s list and told Jordan Lee in the bell and Slack', 'brand_northlake_golf'),
    run('rn_12', 'au_s5', 2.1, 'done', 'Tallgrass Apparel: store sales yesterday came in at $612.40, more than 15% under the lowest of the same weekday over the last 8 weeks with data ($1,180 to $2,940). Told the brand owner and the buyer', 'brand_tallgrass_apparel'),
    run('rn_02', 'au_s1', 3.4, 'skipped', 'Every plan was in by 10am, so nobody was told (only if missing)'),
    run('rn_03', 'au_s1', 27.4, 'done', 'Avery Stone had no plan in by 10am. Told you in the bell'),
    run('rn_04', 'au_s3', 52.1, 'held', 'Drafted the weekly report for Northlake Golf, Harbor & Pine and Summit Sticks and held them. Waits in your morning read', null, 0.3),
    run('rn_05', 'au_s4', 54.8, 'waiting_for_tap', 'MER yesterday was 1.94x, under 2.20x. Suggested a budget change to the buyer. Waits for "I did it" or "No"', 'brand_harbor_and_pine'),
    run('rn_06', 'au_s2', 75.5, 'done', 'Card 411, Stick bundle statics, sat in Ready for 2 days. Put "Load it" on Jordan Lee\'s list', 'brand_northlake_golf'),
    run('rn_07', 'au_s1', 99.5, 'done', 'Riley Chen and Avery Stone had no plan in by 10am. Told you in the bell'),
    run('rn_08', 'au_s4', 102.2, 'over_limit', 'Not checked: today\'s AI limit for automations ($2) is used up', 'brand_harbor_and_pine'),
    run('rn_09', 'au_s1', 123.4, 'skipped', 'Every plan was in by 10am, so nobody was told (only if missing)'),
    run('rn_10', 'au_s2', 148.9, 'failed', 'Could not tell the buyer: nobody holds the buyer role for Northlake Golf, and the maker of the automation was told instead', 'brand_northlake_golf'),
    run('rn_11', 'au_s3', 220.1, 'done', 'Drafted the weekly report for 5 brands and held them. Told the brand owners', null, 0.5),
  ];
  W = { power: false, autos, runs };
  return W;
}
export function resetSample() { W = null; }

/** GET /api/automations, as the worker answers it. */
export function sampleAutomations({ empty = false } = {}) {
  const w = world();
  const used = new Set(w.autos.filter(a => a.state === 'on').map(a => a.template).filter(Boolean));
  return copy({ power: w.power, can_power: true, can_edit: true, can_clients: true, automations: empty ? [] : w.autos, runs: empty ? [] : w.runs,
    templates: SAMPLE_TEMPLATES.map(t => ({ ...t, on: !empty && used.has(t.key) })), brands: BRANDS, options: SAMPLE_OPTIONS, modes: SAMPLE_MODES, team_size: 5,
    note: w.power ? null : 'Automations are switched off for this workspace. You can set them up and try them. Nothing runs until the owner switches them on.' });
}

/* the sample builder: a few plain words, never the AI */
const STAGES = ['brief', 'making', 'review', 'ready', 'scheduled', 'live'];
const HOUR = s => { const m = s.match(/\b(\d{1,2})\s*(am|pm)\b/) || (/\bnoon\b/.test(s) ? ['', '12', 'pm'] : null); if (!m) return null; const n = +m[1] % 12; return m[2] === 'pm' ? n + 12 : n; };
function sampleDraft(text, brand) {
  const s = text.toLowerCase();
  const hour = HOUR(s);
  const stage = STAGES.find(x => new RegExp('\\b' + x + '\\b').test(s));
  const days = (s.match(/(\d+)\s*days?/) || [])[1];
  const num = (s.match(/(\d+(?:\.\d+)?)\s*x\b/) || s.match(/\$\s*([\d,]+)/) || [])[1];
  const metric = /\bmer\b/.test(s) ? 'mer' : /\broas\b/.test(s) ? 'roas' : /\bspend\b/.test(s) ? 'spend' : null;
  let when;
  if (metric) when = { ...whenFor('metric'), metric, window: /yesterday/.test(s) ? 'yesterday' : 'last7', compare: /\b(over|above)\b/.test(s) ? 'above' : 'below', line: /goal/.test(s) || !num ? 'goal' : +String(num).replace(/,/g, '') };
  else if (/\bplan\b/.test(s) && /missing|not in|no plan/.test(s)) when = { type: 'plan_missing', hour: hour ?? 10 };
  else if (/sync/.test(s)) when = { type: 'sync_failing', hours: 30 };
  else if (/report/.test(s) && /unsent|not sent/.test(s)) when = { type: 'report_unsent', hour: hour ?? 12 };
  else if (stage && /(sat|sits|stuck|still)/.test(s)) when = { type: 'card_stale', status: stage, days: days ? Math.min(60, +days) : 5 };
  else if (stage) when = { type: 'card_status', status: stage };
  else {
    const dow = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].find(d => new RegExp('\\b' + d).test(s));
    when = { type: 'schedule', every: dow ? 'week' : /weekday/.test(s) ? 'weekday' : /month/.test(s) ? 'month' : 'day', hour: hour ?? 8, ...(dow ? { day: dow } : {}) };
  }
  const act = [];
  if (/check|look at/.test(s) && (when.type === 'card_status' || when.type === 'card_stale')) act.push({ type: 'ai_check' });
  if (/draft/.test(s) && /report/.test(s)) act.push({ type: 'draft_report', period: /month/.test(s) ? 'monthly' : 'weekly' });
  const task = text.match(/["“](.+?)["”]/);
  if (task || /\btask\b|\blist\b/.test(s)) act.push({ type: 'task', text: task ? task[1] : 'Look at it', due_days: 1 });
  if (/suggest|propose/.test(s)) act.push({ type: 'propose', change: /budget/.test(s) ? 'budget' : /minimum/.test(s) ? 'min_off' : 'pause', note: '' });
  const who = [];
  const R = { buyer: 'buyer', strategist: 'strategist', maker: 'maker', designer: 'maker', editor: 'maker', 'email owner': 'email_owner', reviewer: 'reviewer', 'brand owner': 'owner' };
  for (const [w, role] of Object.entries(R)) if (s.includes(w) && !who.some(p => p.role === role)) who.push({ kind: 'role', role });
  if (/whole team|the team|everyone/.test(s)) who.push({ kind: 'team' });
  if (/\b(me|i)\b/.test(s) || !who.length) who.push({ kind: 'me' });
  const b = BRANDS.find(x => s.includes(x.name.toLowerCase()) || s.includes(x.name.split(' ')[0].toLowerCase()));
  const a = { when, if: /weekday/.test(s) && when.type !== 'schedule' ? [{ type: 'days', value: 'weekdays' }] : [], do: act, tell: { who, text: '' }, brand: b ? b.id : brand || 'all', state: 'draft' };
  return a;
}

/** The sample side of a write. -> the answer the worker would give (a refusal throws, as write.js does). */
export async function sampleWrite(name, body = {}) {
  const w = world();
  if (name === 'auto.power') { w.power = !!body.on; return { ok: true, power: w.power, sample: true }; }
  if (name === 'auto.delete') { const i = w.autos.findIndex(a => a.id === body.id); if (i < 0) throw fail('No automation with that id.', 404); w.autos.splice(i, 1); return { ok: true, sample: true }; }
  if (name === 'auto.save') {
    const have = body.id ? w.autos.find(a => a.id === body.id) : null;
    if (body.id && !have) throw fail('No automation with that id.', 404);
    const src = have ? { ...have, ...body } : body;
    let a = src;
    if (src.template && !src.when) { const t = SAMPLE_TEMPLATES.find(x => x.key === src.template); if (!t || !t.ready) throw fail('That one is not ready yet.'); a = { ...t.automation, ...src }; }
    const p = problemOf(a);
    if (p) throw fail(p);
    const row = view({ id: have ? have.id : 'au_s' + (Date.now() % 1e6), template: a.template || null, brand: a.brand || 'all', state: ['on', 'paused', 'draft'].includes(a.state) ? a.state : 'draft', owner: 'sam@example.com',
      when: copy(a.when), if: copy(a.if || []), do: copy(a.do || []), tell: copy(a.tell || { who: [] }), name: null });
    if (have) w.autos.splice(w.autos.indexOf(have), 1, row); else w.autos.unshift(row);
    return { ok: true, power: w.power, automation: copy(row), sample: true };
  }
  if (name === 'auto.test') {
    const a = body.automation || body;
    const p = problemOf(a);
    if (p) throw fail(p);
    const s = sentenceOf(a, { brandName: NAME[a.brand] }).text;
    const quiet = a.when && ['metric', 'sync_failing'].includes(a.when.type);
    return { ok: true, test: true, sentence: s, would: quiet ? [] : [{ title: 'Northlake Golf: card 418, Holiday sale images v5', result: 'done', why: 'Would tell ' + (a.tell.who.length ? 'the people it names' : 'nobody') + ' in the bell, by each person\'s own choice' }],
      nothing: quiet ? 'Nothing would have happened: nothing matched in the last day.' : null, note: 'This is a test. Nothing was sent, saved or changed.', sample: true };
  }
  if (name === 'auto.draft') {
    const text = String(body.text || '').trim();
    if (text.length < 8) throw fail('Write a sentence first: when this happens, do this, and tell these people.');
    if (/\bai off\b/i.test(text)) throw Object.assign(fail('Today\'s AI limit for automations ($2) is used up, so the builder cannot read this today. Build it by hand below.', 429), { body: { by_hand: true } });
    const a = sampleDraft(text, body.brand);
    return { ok: true, saved: false, draft: a, sentence: sentenceOf(a, { brandName: NAME[a.brand] }), notes: [], unclear: 'Sample: this builder reads a few plain words. The real one asks the AI.',
      ai: { in: 1150, out: 170, usd: 0.002 }, note: 'A draft. Nothing is saved until you save it.', sample: true };
  }
  throw fail('Not in the sample', 0);
}
