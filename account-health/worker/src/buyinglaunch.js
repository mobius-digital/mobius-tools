/* BUYING CHECK-IN: LAUNCHING AND CREATIVE (2026-12-11, step 2; shapes in docs/handoffs/buying-page-contract.md section 6).
 * A buying call is three jobs: budgets (buyingcalls.js), launching (what goes live and when) and what creative to make
 * next. This file is the second and third.
 *
 *   GET  /api/buying-checkin?act=<brand>&part=launch   buildLaunch: the open batches, the 7 day strip, the live ad sets a
 *                                                     card can go to, and the Creative block (winners, needs fresh ads)
 *   POST /api/buying-checkin/launch {act, card, launch_on?, campaign_id?, adset_id?}
 *                                                     a card's launch date (production.js setField, the board's own path)
 *                                                     and / or where it goes (goes_campaign_id / goes_adset_id on the card)
 *   POST /api/buying-checkin/brief  {act, key, answer: make | no}
 *                                                     answers one Creative row once; make = a new brief card made the way
 *                                                     Production's New card makes one, linked to that ad or campaign
 *
 * WHERE A CARD GOES lives on the card (Cole, mock v4): two columns on p_br_batch, added here on first use. Not set =
 * a guess, said as one (`goes.guessed`): where this batch already launched from Locus (p_launch), else the ad set of the
 * brand's last launch from Locus (the Launch window's own default, launch.js batchPrep), and only while that ad set is
 * live. Nothing else is guessed: matching a concept or product line by name would be a word list.
 *
 * EVENTS, NOT A TIMER: a Creative row shows when it happens. Its answer (make / no) is kept per brand and key in
 * p_checkin_creative; after an answer the row shows its state and no button. It comes back (state null, `again`) only
 * when its brief card was archived (or is gone), or the row is still firing 14 days after the answer.
 * The engine's `fix` call ("it needs new ads") ALWAYS shows under Needs fresh ads, with the cards that answer it.
 *
 * Reads: a handful of D1 queries per brand (never one per card), plus buildDay / callsCore, which buyingcheckin.js keeps
 * 10 minutes. Nothing here writes to Meta, Slack or a client. A number not read is null. No em or en dashes. */
import { boardOf } from './asana-brand.js';
import { ensureWork, mirrorOn, addComment } from './prodwork.js';
import { setField, localBrief } from './production.js';
import { makeBrief } from './meetings.js';
import { buildDay, callsCore } from './buyingcheckin.js';
import { noDash } from './morningreport.js';
import { goWrite, goCancel, goRetry, goDismiss, waitingByCard } from './buyinggo.js';
import { DEFAULT_PEOPLE } from './checkin.js';
import { internalChannel } from './clientpost.js';

export const AGAIN_DAYS = 14;
export const JUMP = { times: 2, minSpend: 50 };          // a breakout: yesterday at 2x its other days, $50 or the goal at least
export const CARRY = { share: 0.8, minSpend: 150 };      // one ad with 80%+ of a set's 7 days, on $150 or 3x the goal at least
const YMD = /^\d{4}-\d{2}-\d{2}$/;
const STAGE = { brief: 'Brief', making: 'Making', review: 'Review', ready: 'Ready', scheduled: 'Scheduled' };
const ORDER = { Ready: 0, Scheduled: 1, Review: 2, Making: 3, Brief: 4 };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const num = v => (v == null || v === '' || !Number.isFinite(+v) ? null : +v);
const clip = (s, n) => noDash(String(s ?? '').replace(/\s+/g, ' ').trim()).slice(0, n);
const usd = v => `$${Math.round(v).toLocaleString('en-US')}`;
const pct = v => `${Math.round(v * 100)}%`;
const inl = (n, s = 1) => Array.from({ length: n }, (_, i) => `?${i + s}`).join(',');
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const andList = xs => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const noon = ymd => new Date(`${ymd}T12:00:00Z`);
const plusDays = (ymd, k) => { const t = noon(ymd); t.setUTCDate(t.getUTCDate() + k); return t.toISOString().slice(0, 10); };
const daysBetween = (a, b) => Math.round((noon(b) - noon(a)) / 864e5);
/** 'Fri 11' */
export const dayLabel = ymd => { const t = noon(ymd); return `${DOW[t.getUTCDay()]} ${t.getUTCDate()}`; };
/** 'today', 'tomorrow', 'Dec 12' */
export const whenWord = (ymd, today) => (ymd === today ? 'today' : ymd === plusDays(today, 1) ? 'tomorrow' : `${MON[noon(ymd).getUTCMonth()]} ${noon(ymd).getUTCDate()}`);
const boardOfRow = r => r.board_stage || boardOf(r.asana_section, r.stage);
const archived = r => !r || r.stage === 'done' || r.board_stage === 'done';

/* ---------- the tables ---------- */
let tabled = false;
export function _resetLaunch() { tabled = false; }
async function ensureLaunch(env) {
  if (tabled) return;
  await ensureWork(env);
  /* one read says both are there; the CREATE and ALTERs run only when not */
  const ok = await env.DB.prepare(`SELECT (SELECT goes_adset_id FROM p_br_batch LIMIT 1) a, (SELECT key FROM p_checkin_creative LIMIT 1) b`).first().then(() => true).catch(() => false);
  if (!ok) {
    for (const c of ['goes_campaign_id TEXT', 'goes_adset_id TEXT']) await env.DB.prepare(`ALTER TABLE p_br_batch ADD COLUMN ${c}`).run().catch(() => {});
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS p_checkin_creative (act TEXT NOT NULL, key TEXT NOT NULL, answer TEXT NOT NULL, card_id TEXT, card_num TEXT,
      ref_json TEXT, by_email TEXT, at TEXT NOT NULL, PRIMARY KEY (act, key))`).run();
  }
  /* step 3 (2026-12-17): the one team post per brand per check-in marks the rows it carried */
  await env.DB.prepare(`ALTER TABLE p_checkin_creative ADD COLUMN posted_at TEXT`).run().catch(() => {});
  tabled = true;
}
async function q(env, errors, label, sql, ...b) {
  try { return (await env.DB.prepare(sql).bind(...b).all()).results || []; }
  catch (e) { errors.push(`${label}: ${e.message}`); return []; }
}

/* ---------- the reads ---------- */
async function readAll(env, d, a, errors, { fresh = false } = {}) {
  await ensureLaunch(env);
  const act = a.act_id;
  const metas = (await q(env, errors, 'connections', `SELECT external_id FROM connections WHERE kind = 'meta' AND brand_id = ?1`, act)).map(r => r.external_id);
  const M = metas.length;
  const [cards, files, camps, sets, launches, answers, day, engine] = await Promise.all([
    q(env, errors, 'cards', `SELECT id, num, title, stage, board_stage, asana_section, assignee_name, due_on, launch_on, goes_campaign_id, goes_adset_id FROM p_br_batch
      WHERE act_id = ?1 AND (board_stage IS NULL OR board_stage NOT IN ('done', 'off', 'live')) AND (stage != 'done' OR board_stage = 'scheduled')
      ORDER BY CAST(num AS INTEGER) DESC LIMIT 200`, act),
    q(env, errors, 'files', `SELECT batch_id, COUNT(DISTINCT COALESCE(NULLIF(ad, ''), '_')) n FROM p_work_file WHERE act_id = ?1 AND kind = 'version' AND deleted_at IS NULL GROUP BY batch_id`, act),
    M ? q(env, errors, 'meta_campaigns', `SELECT campaign_id, name, status, objective FROM meta_campaigns WHERE act_id IN (${inl(M)})`, ...metas) : [],
    M ? q(env, errors, 'meta_adsets', `SELECT adset_id, campaign_id, name, status, end_time FROM meta_adsets WHERE act_id IN (${inl(M)}) AND status = 'ACTIVE'`, ...metas) : [],
    env.DB.prepare(`SELECT batch_id, adset_id, adset_name, at FROM p_launch WHERE act = ?1 ORDER BY at DESC LIMIT 200`).bind(act).all().then(r => r.results || []).catch(() => []),
    q(env, errors, 'answers', `SELECT key, answer, card_id, card_num, ref_json, by_email, at FROM p_checkin_creative WHERE act = ?1`, act),
    M ? (d.launchDay || buildDay)(env, d, act, { fresh }).catch(e => { errors.push(`ads: ${e.message}`); return null; }) : null,
    M ? (d.launchCalls || callsCore)(env, d, act, { fresh }).catch(e => { errors.push(`calls: ${e.message}`); return null; }) : null,
  ]);
  /* the cards answers point at that are not open any more (archived, live): one read */
  const open = new Set(cards.map(c => c.id));
  const want = [...new Set(answers.map(x => x.card_id).filter(id => id && !open.has(id)))].slice(0, 90);
  const linked = want.length ? await q(env, errors, 'linked cards', `SELECT id, num, title, stage, board_stage, asana_section, due_on, launch_on, goes_campaign_id, goes_adset_id FROM p_br_batch WHERE id IN (${inl(want.length)})`, ...want) : [];
  /* a stored destination on a set that is not live any more still needs its name: one read for those */
  const live = new Set(sets.map(s => String(s.adset_id)));
  const off = [...new Set(cards.map(c => c.goes_adset_id).filter(id => id && !live.has(String(id))))].slice(0, 90);
  const offSets = off.length && M ? await q(env, errors, 'meta_adsets', `SELECT adset_id, campaign_id, name, status, end_time FROM meta_adsets WHERE adset_id IN (${inl(off.length)})`, ...off) : [];
  return { cards, files, camps, sets, offSets, launches, answers, linked, day, engine };
}

/* ---------- the model (pure) ---------- */
/** Everything the part answers, from the rows. Pure: the tests run it with no D1. */
export function launchModel({ today, cards = [], files = [], camps = [], sets = [], offSets = [], launches = [], answers = [], linked = [], day = null, engine = null }) {
  const C = new Map(camps.map(c => [String(c.campaign_id), c]));
  const liveCamp = id => { const c = C.get(String(id)); return !!c && String(c.status || '').toUpperCase() === 'ACTIVE'; };
  const S = new Map([...offSets, ...sets].map(s => [String(s.adset_id), s]));
  const setText = s => `${clip((C.get(String(s.campaign_id)) || {}).name || 'Campaign', 80)} › ${clip(s.name, 80)}`;
  /* the live ad sets a card can go to */
  const targets = sets.filter(s => String(s.status || '').toUpperCase() === 'ACTIVE' && liveCamp(s.campaign_id))
    .map(s => ({ campaign_id: String(s.campaign_id), campaign: clip(C.get(String(s.campaign_id)).name, 120), adset_id: String(s.adset_id), adset: clip(s.name, 120), text: setText(s) }))
    .sort((x, y) => x.text.localeCompare(y.text));
  const T = new Map(targets.map(t => [t.adset_id, t]));
  const adsOn = new Map(files.map(f => [f.batch_id, +f.n || 0]));
  const lastLaunch = launches.find(l => T.has(String(l.adset_id))) || null;
  const goesOf = c => {
    if (c.goes_adset_id) {
      const s = S.get(String(c.goes_adset_id));
      return { campaign_id: String(c.goes_campaign_id || (s && s.campaign_id) || '') || null, adset_id: String(c.goes_adset_id), text: s ? setText(s) : 'An ad set that is not synced', live: T.has(String(c.goes_adset_id)), guessed: false };
    }
    if (c.goes_campaign_id) { const k = C.get(String(c.goes_campaign_id)); return { campaign_id: String(c.goes_campaign_id), adset_id: null, text: k ? clip(k.name, 120) : 'A campaign that is not synced', live: liveCamp(c.goes_campaign_id), guessed: false }; }
    const own = launches.find(l => l.batch_id === c.id && T.has(String(l.adset_id)));
    if (own) { const t = T.get(String(own.adset_id)); return { campaign_id: t.campaign_id, adset_id: t.adset_id, text: t.text, live: true, guessed: true, why: 'Where this batch already launched from Locus.' }; }
    if (lastLaunch) { const t = T.get(String(lastLaunch.adset_id)); return { campaign_id: t.campaign_id, adset_id: t.adset_id, text: t.text, live: true, guessed: true, why: 'The ad set of the brand\'s last launch from Locus. Change it if this batch has its own.' }; }
    return null;
  };

  /* ---- Launching: one row per open batch ---- */
  const rows = [];
  /* a card that went to Meta from Locus (p_launch) on or after its launch date is not "missed" (349, Cole 12-18) */
  const wentLive = new Map();
  for (const l of launches) { const day = String(l.at || '').slice(0, 10); if (YMD.test(day) && (!wentLive.has(l.batch_id) || day > wentLive.get(l.batch_id))) wentLive.set(l.batch_id, day); }
  for (const c of cards) {
    const board = boardOfRow(c);
    if (!STAGE[board]) continue;
    const launch = YMD.test(c.launch_on || '') ? c.launch_on : null;
    const stage = board === 'ready' && launch && launch > today ? 'Scheduled' : STAGE[board];
    const due = YMD.test(c.due_on || '') ? c.due_on : null;
    const n = adsOn.get(c.id) || 0;
    const sub = [n ? plural(n, 'ad', 'ads') : 'No ads yet', c.assignee_name ? clip(c.assignee_name, 40) : 'Nobody on it'].join(', ');
    rows.push({ id: c.id, n: num(c.num), name: clip(`${c.num || ''} ${c.title || ''}`, 140), sub, stage,
      due, late: !!due && due < today && stage !== 'Ready' && stage !== 'Scheduled', launch_on: launch, launched_on: wentLive.get(c.id) || null, goes: goesOf(c), can_launch: stage === 'Ready' });
  }
  rows.sort((x, y) => ORDER[x.stage] - ORDER[y.stage] || (y.late - x.late) || String(x.launch_on || x.due || '9').localeCompare(String(y.launch_on || y.due || '9')) || (y.n || 0) - (x.n || 0));

  /* ---- the 7 day strip ---- */
  const nums = xs => xs.map(r => r.n ?? r.name).join(', ');
  const days = [];
  for (let i = 0; i < 7; i++) {
    const date = plusDays(today, i), items = [];
    const go = rows.filter(r => r.launch_on === date);
    if (go.length) items.push(`${nums(go)} ${go.length === 1 ? 'launches' : 'launch'}`);
    if (i === 0) {
      const missed = rows.filter(r => r.launch_on && r.launch_on < today && !(r.launched_on && r.launched_on >= r.launch_on));
      if (missed.length) items.push(`${nums(missed)} ${missed.length === 1 ? 'missed its launch day' : 'missed their launch days'}`);
    }
    const due = rows.filter(r => r.due === date && r.stage !== 'Ready' && r.stage !== 'Scheduled');
    if (due.length) items.push(`${nums(due)} due from the ${due.length === 1 ? 'maker' : 'makers'}`);
    /* what ends: a live ad set with an end date that day (meta_adsets.end_time, the account's own clock) */
    const ends = targets.filter(t => String((S.get(t.adset_id) || {}).end_time || '').slice(0, 10) === date);
    for (const t of ends) items.push(`${t.text} ends`);
    days.push({ date, label: dayLabel(date), today: i === 0, items });
  }

  /* ---- the line ---- */
  const can = rows.filter(r => r.stage === 'Ready').length, late = rows.filter(r => r.late).length, undated = rows.filter(r => !r.launch_on).length;
  const line = !rows.length ? 'No batches are open.' : [
    can ? `${plural(can, 'batch is', 'batches are')} ready to launch today.` : 'Nothing is ready to launch today.',
    late ? `${plural(late, 'batch is', 'batches are')} late.` : '',
    undated ? `${undated} ${undated === 1 ? 'has' : 'have'} no launch date.` : '',
  ].filter(Boolean).join(' ');

  return { line, days, rows, targets, creative: creativeModel({ today, day, engine, answers, cards: [...cards, ...linked], rows }) };
}

/** A card's state in plain words: '456 is in brief, due today'. Several: '456 and 457 are in brief, due today and Dec 12'. */
export function stateOf(list, today) {
  const one = c => {
    const b = boardOfRow(c), due = YMD.test(c.due_on || '') ? whenWord(c.due_on, today) : null;
    if (archived(c)) return { base: 'archived' };
    if (b === 'ready') return { base: YMD.test(c.launch_on || '') && c.launch_on > today ? `set to launch ${whenWord(c.launch_on, today)}` : 'ready to launch' };
    if (b === 'scheduled') return { base: 'scheduled' };
    if (b === 'live') return { base: 'live' };
    if (b === 'off') return { base: 'off' };
    return { base: b === 'making' ? 'being made' : b === 'review' ? 'in review' : 'in brief', due };
  };
  const xs = list.filter(Boolean).map(c => ({ n: c.num, ...one(c) }));
  if (!xs.length) return null;
  if (xs.length === 1) return `${xs[0].n} is ${xs[0].base}${xs[0].due ? `, due ${xs[0].due}` : ''}`;
  if (xs.every(x => x.base === xs[0].base)) { const dues = [...new Set(xs.map(x => x.due).filter(Boolean))]; return `${andList(xs.map(x => x.n))} are ${xs[0].base}${dues.length ? `, due ${andList(dues)}` : ''}`; }
  return xs.map(x => `${x.n} is ${x.base}${x.due ? `, due ${x.due}` : ''}`).join('; ');
}

/** The Creative block: winners to make more of, campaigns and ad sets that need fresh ads. Pure. */
/** A name that ties an ad to a date or a sale that ends. */
export const DATED = /\b(bf|cm|ebf|bfcm|black friday|cyber|order by|ship by|ends?|last day|holiday|christmas|xmas|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s?\d{1,2})\b/i;
export function creativeModel({ today, day, engine, answers = [], cards = [] }) {
  const A = new Map(answers.map(x => [x.key, x]));
  const byId = new Map(cards.map(c => [c.id, c]));
  const byNum = new Map(cards.map(c => [String(c.num), c]));
  const G = day ? num(day.goal_cpa) : null;
  /* ad id -> where it sits (the tree has the ids; the creative read has the names only) */
  const where = new Map(), allAds = [];
  for (const c of (day && day.campaigns) || []) for (const s of c.sets || []) for (const ad of s.ads || []) {
    where.set(String(ad.id), { campaign_id: String(c.id), campaign: c.name, adset_id: String(s.id), adset: s.name });
    allAds.push({ ...ad, campaign_id: String(c.id), campaign: c.name, adset_id: String(s.id), adset: s.name });
  }
  /* an answered row: quiet with its state, unless its card was archived or it is still firing 14 days on */
  const judge = (key, extra = []) => {
    const a = A.get(key);
    const mine = a && a.card_id ? byId.get(a.card_id) : null;
    const others = [...new Map(extra.filter(c => c && (!mine || c.id !== mine.id) && !archived(c)).map(c => [c.id, c])).values()];
    const showing = [...(mine && !archived(mine) ? [mine] : []), ...others];
    if (!a) return { state: showing.length ? stateOf(showing, today) : null, cards: showing, answer: null, again: false };
    const dead = a.answer === 'make' && archived(mine);
    const old = daysBetween(String(a.at).slice(0, 10), today) >= AGAIN_DAYS;
    if (dead || old) return { state: null, cards: showing, answer: null, again: true, was: a.answer };
    return { state: a.answer === 'no' ? `Not this one (${whenWord(String(a.at).slice(0, 10), today)})` : stateOf(showing, today) || 'A brief was started', cards: showing, answer: a.answer, again: false };
  };

  /* ---- winners: past the wait line with 3+ sales at goal (the day read), or spend jumping while CPA holds ---- */
  const winners = [], seen = new Set();
  const addWin = (ad, text) => {
    const id = String(ad.id);
    if (seen.has(id) || winners.length >= 6) return;
    seen.add(id);
    const w = where.get(id) || { campaign: ad.campaign, adset: ad.adset };
    const j = judge(`win:${id}`);
    /* a winner tied to a date or a sale that ends (334-8 "order by Dec 16", Cole 12-18): the brief asks for one without it */
    const dated = DATED.test(String(ad.name || ''));   // the ad's own name: a Holiday campaign can hold evergreen ads
    winners.push({ key: `win:${id}`, ad_id: id, media: ad.media || ad.media_type || null, name: clip(ad.name, 140), where: clip(`${w.campaign || ''} | ${w.adset || ''}`, 160),
      line: noDash(text + (dated ? ' It names a date or a sale, so the brief asks for a version without it.' : '')), dated,
      state: j.state, card: j.cards[0] ? num(j.cards[0].num) : null, answered: j.answer, again: j.again });
  };
  if (G > 0) {
    for (const x of (day && day.creative && day.creative.winners) || []) {
      if (x.wait || !x.d7) continue;
      addWin(x, `${plural(x.d7.sales, 'sale', 'sales')} in 7 days at a ${usd(x.d7.cpa)} CPA, under the ${usd(G)} goal.`);
    }
    for (const x of allAds) {
      if (x.wait || !x.y || !x.d7 || x.live === false) continue;
      const rest = (x.d7.spend - x.y.spend) / 6;
      const cpa = x.d3 && x.d3.cpa != null ? x.d3.cpa : x.d7.cpa;
      if (x.y.spend >= Math.max(JUMP.minSpend, G) && rest > 0 && x.y.spend >= JUMP.times * rest && cpa != null && cpa <= G)
        addWin(x, `Spend jumped to ${usd(x.y.spend)} yesterday, from about ${usd(rest)} a day. ${plural(x.d7.sales, 'sale', 'sales')} in 7 days, CPA ${usd(x.d7.cpa ?? cpa)}.`);
    }
  }

  /* ---- needs fresh ads ---- */
  const fresh = new Map();
  const addFresh = (level, id, name, text, cardsFor = []) => {
    const key = `fresh:${id}`;
    if (fresh.has(key)) { fresh.get(key).lines.push(text); fresh.get(key).extra.push(...cardsFor); return; }
    fresh.set(key, { key, level, id: String(id), name: clip(name, 140), lines: [text], extra: [...cardsFor] });
  };
  const openFor = (level, id) => cards.filter(c => !archived(c) && (level === 'campaign' ? String(c.goes_campaign_id || '') === String(id) : String(c.goes_adset_id || '') === String(id)) && ['brief', 'making', 'review', 'ready', 'scheduled'].includes(boardOfRow(c)));
  /* 1. the engine says the campaign needs new ads: ALWAYS here, with the cards that answer it */
  const fixCamps = new Set();
  for (const c of (engine && engine.calls) || []) {
    if (c.kind !== 'fix' || !c.campaign) continue;
    fixCamps.add(String(c.campaign.id));
    const r = c.reads && (c.reads.d3 || c.reads.d7);
    const span = c.reads && c.reads.d3 ? '3 days' : '7 days';
    const text = r && r.cpa != null && G > 0 ? `CPA ${usd(r.cpa)} over ${span} against a ${usd(G)} goal.` : r && r.spend > 0 && !r.sales ? `${usd(r.spend)} spent over ${span} with no sales.` : clip(c.line, 200);
    const engineCards = (c.cards || []).map(n => byNum.get(String(n))).filter(Boolean);
    addFresh('campaign', c.campaign.id, c.campaign.name, text, [...engineCards, ...openFor('campaign', c.campaign.id)]);
  }
  /* a set's reason inside a fix campaign is said on the campaign's row (one row per problem) */
  const setReason = (s, text) => {
    if (fixCamps.has(String(s.campaign_id))) addFresh('campaign', s.campaign_id, s.campaign, `${s.adset}: ${text}`);
    else addFresh('adset', s.adset_id, `${s.campaign} › ${s.adset}`, text, openFor('adset', s.adset_id));
  };
  /* 2. tired: CTR down 20% with frequency up (the day read), one row per ad set */
  const tiredBy = new Map();
  for (const x of (day && day.creative && day.creative.tired) || []) {
    const w = where.get(String(x.id));
    if (!w || !x.tired) continue;
    if (!tiredBy.has(w.adset_id)) tiredBy.set(w.adset_id, { ...w, ads: [] });
    tiredBy.get(w.adset_id).ads.push(x);
  }
  for (const s of tiredBy.values()) {
    const t = s.ads.sort((p, z) => z.tired.drop - p.tired.drop)[0].tired;
    setReason(s, `CTR down ${pct(t.drop)} over 3 days with frequency up from ${t.freq_from} to ${t.freq_to}${s.ads.length > 1 ? ` (${s.ads.length} ads)` : ''}.`);
  }
  /* 3. one ad carries the set */
  for (const c of (day && day.campaigns) || []) for (const s of c.sets || []) {
    const spend = s.d7 && s.d7.spend;
    if (!(spend >= Math.max(CARRY.minSpend, 3 * (G || 0)))) continue;
    const top = (s.ads || []).filter(a => a.d7 && a.d7.spend > 0).sort((p, z) => z.d7.spend - p.d7.spend)[0];
    if (!top || top.d7.spend / spend < CARRY.share) continue;
    setReason({ campaign_id: String(c.id), campaign: c.name, adset_id: String(s.id), adset: s.name },
      top.d7.spend >= spend ? `One ad carries all of its spend: ${clip(top.name, 80)}.` : `One ad takes ${pct(top.d7.spend / spend)} of its spend over 7 days: ${clip(top.name, 80)}.`);
  }
  const freshOut = [...fresh.values()].map(f => {
    const j = judge(f.key, f.extra);
    return { key: f.key, level: f.level, id: f.id, name: f.name, line: noDash(f.lines.join(' ')), state: j.state, cards: [...new Set(j.cards.map(c => num(c.num)).filter(n => n != null))], answered: j.answer, again: j.again,
      fix: fixCamps.has(f.id) };
  });
  freshOut.sort((x, y) => (y.fix - x.fix) || (x.state ? 1 : 0) - (y.state ? 1 : 0));
  return { winners, fresh: freshOut };
}

/* ---------- the part ---------- */
async function brandOf(env, d, act) {
  const all = d.listAccounts ? await d.listAccounts(env, true) : [];
  return (all || []).find(a => a.act_id === act) || null;
}
export async function buildLaunch(env, d, act, { fresh = false } = {}) {
  const a = await brandOf(env, d, act);
  if (!a) return null;
  const errors = [];
  const today = d.centralDate();
  const r = await readAll(env, d, a, errors, { fresh });
  if (r.day && r.day.errors) errors.push(...r.day.errors);
  const m = launchModel({ today, ...r });
  /* a Ready card with ads made and waiting for their time says so (buyinggo.js) */
  const waiting = await waitingByCard(env, act).catch(e => { errors.push(`scheduled launches: ${e.message}`); return new Map(); });
  for (const row of m.rows) if (waiting.has(row.id)) row.waiting = waiting.get(row.id);
  const team_post = await teamPostOf(env, d, act, today).catch(e => { errors.push(`team post: ${e.message}`); return null; });
  if (team_post) m.creative.team_post = team_post;
  /* who a Make more card goes to, said on the row before the tap (Cole 12-18: "where does that go?") */
  for (const x of [...(m.creative.winners || []), ...(m.creative.fresh || [])]) {
    const o = ownerFor(x, d.people || DEFAULT_PEOPLE);
    x.owner = o ? o.name : null; x.owner_role = o ? (o.creator ? 'creator' : o.role) : null;
  }
  return { part: 'launch', act_id: act, today, line: m.line, days: m.days, rows: m.rows, targets: m.targets, creative: m.creative, errors: [...new Set(errors)].map(noDash) };
}

/* ---------- the writes ---------- */
const bad = (status, error) => ({ status, body: { error } });
const firstName = who => String(who || 'Someone').split('@')[0];
async function metaActs(env, act) {
  return ((await env.DB.prepare(`SELECT external_id FROM connections WHERE kind = 'meta' AND brand_id = ?1`).bind(act).all()).results || []).map(r => r.external_id);
}
export async function handleLaunchPost(env, d, path, b, { who, at } = {}) {
  const act = String((b && b.act) || '');
  if (!/^[a-z0-9_]+$/.test(act)) return bad(400, 'Which brand?');
  if (!(await brandOf(env, d, act))) return bad(404, 'That brand is not on the check-in.');
  await ensureLaunch(env);
  if (path === '/api/buying-checkin/launch') return launchWrite(env, d, act, b, { who });
  if (path === '/api/buying-checkin/brief') return briefWrite(env, d, act, b, { who, at });
  /* step 2 of the new flow (2026-12-17): launch now or at a time, real Meta writes (buyinggo.js) */
  if (path === '/api/buying-checkin/go') return goWrite(env, d, act, b, { who });
  if (path === '/api/buying-checkin/go/cancel') return goCancel(env, d, act, b, { who });
  if (path === '/api/buying-checkin/go/retry') return goRetry(env, d, act, b, { who });
  if (path === '/api/buying-checkin/go/dismiss') return goDismiss(env, d, act, b, { who });
  if (path === '/api/buying-checkin/more-post') return morePost(env, d, act, b, { who });
  return bad(404, 'not found');
}

/** A card's launch date and / or where it goes. The date goes through production.js setField (the board's own field
 *  path), the destination onto the card, and the card's history says both (quiet: nobody is told). */
async function launchWrite(env, d, act, b, { who }) {
  const id = String(b.card || '');
  const c = id ? await env.DB.prepare(`SELECT id, act_id, num, title, stage, board_stage, launch_on, goes_campaign_id, goes_adset_id FROM p_br_batch WHERE id = ?1`).bind(id).first() : null;
  if (!c || c.act_id !== act) return bad(404, 'That card is not one of this brand\'s.');
  if (archived(c)) return bad(400, 'That card was archived. Put it back on the board first.');
  const hasDate = 'launch_on' in b, hasDest = 'campaign_id' in b || 'adset_id' in b;
  if (!hasDate && !hasDest) return bad(400, 'Nothing to change.');
  const today = d.centralDate();
  let launch = c.launch_on || null;
  if (hasDate) {
    const v = b.launch_on == null || b.launch_on === '' ? null : String(b.launch_on);
    if (v && (!YMD.test(v) || Number.isNaN(noon(v).getTime()))) return bad(400, 'Pick a date.');
    if (v && v < today) return bad(400, 'Pick today or a later day.');
    launch = v;
  }
  let dest = { campaign_id: c.goes_campaign_id || null, adset_id: c.goes_adset_id || null }, text = null;
  if (hasDest) {
    const metas = await metaActs(env, act);
    const adset = b.adset_id == null || b.adset_id === '' ? null : String(b.adset_id);
    let camp = b.campaign_id == null || b.campaign_id === '' ? null : String(b.campaign_id);
    if (adset) {
      const s = metas.length ? await env.DB.prepare(`SELECT adset_id, campaign_id, name FROM meta_adsets WHERE adset_id = ?1 AND act_id IN (${inl(metas.length, 2)})`).bind(adset, ...metas).first() : null;
      if (!s) return bad(400, 'That ad set is not one of this brand\'s.');
      if (camp && camp !== String(s.campaign_id)) return bad(400, 'That ad set is in another campaign.');
      camp = String(s.campaign_id);
      const k = await env.DB.prepare(`SELECT name FROM meta_campaigns WHERE campaign_id = ?1`).bind(camp).first().catch(() => null);
      text = `${clip(k ? k.name : 'Campaign', 80)} › ${clip(s.name, 80)}`;
    } else if (camp) {
      const k = metas.length ? await env.DB.prepare(`SELECT campaign_id, name FROM meta_campaigns WHERE campaign_id = ?1 AND act_id IN (${inl(metas.length, 2)})`).bind(camp, ...metas).first() : null;
      if (!k) return bad(400, 'That campaign is not one of this brand\'s.');
      text = clip(k.name, 120);
    }
    dest = { campaign_id: camp, adset_id: adset };
  }
  if (hasDate && launch !== (c.launch_on || null)) {
    const shim = { ...d, listBrands: async e => ((d.listAccounts ? await d.listAccounts(e, true) : []) || []).map(x => ({ act_id: x.act_id, name: x.name })) };
    await setField(env, shim, { id: c.id, launch_on: launch || '' }, who);
  }
  if (hasDest) await env.DB.prepare(`UPDATE p_br_batch SET goes_campaign_id = ?2, goes_adset_id = ?3, updated_at = datetime('now') WHERE id = ?1`).bind(c.id, dest.campaign_id, dest.adset_id).run();
  const said = [
    hasDate && launch !== (c.launch_on || null) ? (launch ? `Launch date set to ${launch}` : 'Launch date cleared') : '',
    hasDest ? (text ? `Goes to ${text}` : 'Where it goes was cleared') : '',
  ].filter(Boolean).join('. ');
  if (said) await addComment(env, d, { id: c.id, body: `${said} (buying check-in).`, kind: 'system' }, who, null, { quiet: true }).catch(() => {});
  return { status: 200, body: { ok: true, card: { id: c.id, num: num(c.num), launch_on: launch, goes: dest.adset_id || dest.campaign_id ? { ...dest, text } : null } } };
}

/** One Creative row answered. make = a new brief card (Production's New card path: Locus only, or Asana too when the
 *  mirror is on, the brand has an Asana project and this route was given the Asana door), named from the ad or the
 *  campaign, going where that ad or campaign runs, with one quiet line on the card saying why. */
async function briefWrite(env, d, act, b, { who, at }) {
  const key = String(b.key || '').slice(0, 120), answer = String(b.answer || '');
  if (!/^(win|fresh):[A-Za-z0-9_-]+$/.test(key)) return bad(400, 'Which row?');
  if (!['make', 'no'].includes(answer)) return bad(400, 'Say make or no.');
  const part = await buildLaunch(env, d, act, {});
  const row = part && [...part.creative.winners, ...part.creative.fresh].find(x => x.key === key);
  if (!row) return bad(404, 'That row is not on the page any more.');
  if (row.answered) return bad(409, `Already answered: ${row.state}.`);
  const now = at || new Date().toISOString();
  let card = null;
  if (answer === 'make') {
    const win = key.startsWith('win:');
    const title = clip(win ? `More like ${row.name}${row.dated ? ', no date or sale in it' : ''}` : `Fresh ads for ${row.name}`, 300);
    const own = ownerFor(row, d.people || DEFAULT_PEOPLE);
    const it = { text: title, owner: own ? own.name : '', due: '' };
    const doc = await env.DB.prepare(`SELECT data_json FROM p_br_doc WHERE act_id = ?1 AND line_id = '' AND key = 'asana'`).bind(act).first().catch(() => null);
    const asanaOn = !!(d.asana && doc && /project_gid/.test(doc.data_json || '') && await mirrorOn(env));
    const made = asanaOn ? await makeBrief(env, d, act, it, null, firstName(who), { later: d.waitUntil || null }) : await localBrief(env, act, it, firstName(who));
    /* where it goes: the ad's own ad set, the ad set, or the campaign */
    let campaign_id = null, adset_id = null;
    if (win) {
      const ad = await env.DB.prepare(`SELECT campaign_id, adset_id FROM ads WHERE ad_id = ?1`).bind(row.ad_id).first().catch(() => null);
      if (ad) { campaign_id = ad.campaign_id || null; adset_id = ad.adset_id || null; }
    } else if (row.level === 'campaign') campaign_id = row.id;
    else {
      const s = await env.DB.prepare(`SELECT campaign_id FROM meta_adsets WHERE adset_id = ?1`).bind(row.id).first().catch(() => null);
      campaign_id = s ? s.campaign_id : null; adset_id = row.id;
    }
    if (campaign_id || adset_id) await env.DB.prepare(`UPDATE p_br_batch SET goes_campaign_id = ?2, goes_adset_id = ?3 WHERE id = ?1`).bind(made.id, campaign_id, adset_id).run().catch(() => {});
    await addComment(env, d, { id: made.id, body: noDash(`Started from the buying check-in. ${win ? `${row.name} (${row.where})` : row.name}: ${row.line}`), kind: 'system' }, who, null, { quiet: true }).catch(() => {});
    card = { id: made.id, num: num(made.num), title, asana: asanaOn, owner: it.owner || null };
  }
  await env.DB.prepare(`INSERT INTO p_checkin_creative (act, key, answer, card_id, card_num, ref_json, by_email, at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8)
    ON CONFLICT(act, key) DO UPDATE SET answer = excluded.answer, card_id = excluded.card_id, card_num = excluded.card_num, ref_json = excluded.ref_json, by_email = excluded.by_email, at = excluded.at, posted_at = NULL`)
    .bind(act, key, answer, card ? card.id : null, card ? String(card.num) : null, JSON.stringify({ name: row.name, level: row.level || 'ad', id: row.ad_id || row.id, line: row.line || '',
      ...(answer === 'make' ? { owner: (ownerFor(row, d.people || DEFAULT_PEOPLE) || {}).name || null, slack: (ownerFor(row, d.people || DEFAULT_PEOPLE) || {}).slack || null } : {}) }), who || null, now).run();
  const today = d.centralDate();
  const state = answer === 'no' ? `Not this one (${whenWord(now.slice(0, 10), today)})` : `${card.num} is in brief${card.owner ? `, ${card.owner}` : ''}`;
  return { status: 200, body: { ok: true, key, answer, card, state } };
}

/* ---------- step 3: who makes more, and the one team post (2026-12-17, Cole: "Yes, build it") ----------
 * Make more = a brief card for the right person (the card) + ONE Slack post per brand per check-in in the brand's
 * internal channel, tagging the owners (how the team hears). The post is shown on the page and goes out under Cole's
 * name only when he taps Send. Who: a creator's ad to that creator, a video to the editor, a still to the designer. */
const CREATOR_AD = /\bcreator|ambassador|\bace\b|trybe|@/i;
/** -> { name, slack } or null. people = { slackId: { name, roles } } (checkin.js DEFAULT_PEOPLE or the saved list). Pure. */
export function ownerFor(row, people = DEFAULT_PEOPLE) {
  if (!row) return null;
  const text = `${row.name || ''} ${row.where || ''}`;
  if (CREATOR_AD.test(text)) {
    const handle = (String(row.name || '').match(/@([A-Za-z0-9_.]{2,40})/) || [])[1];
    const set = (String(row.where || '').match(/(?:creator|ace|ambassador)\s*\|\s*([^|]{2,40})/i) || [])[1];
    const who = handle ? '@' + handle : set ? set.trim() : null;
    if (who) return { name: clip(who, 40), slack: null, creator: true };
  }
  const role = /video|ugc|vid\b/i.test(`${row.media || ''} ${row.name || ''}`) ? 'editor' : 'designer';
  const hit = Object.entries(people || {}).find(([, p]) => (p.roles || []).includes(role));
  return hit ? { name: hit[1].name, slack: hit[0], role } : null;
}
/** The post: today's Make more answers not yet posted. -> { n, text, channel } or null when none. */
export async function teamPostOf(env, d, act, today) {
  await ensureLaunch(env);
  const rows = ((await env.DB.prepare(`SELECT key, card_num, ref_json, at FROM p_checkin_creative WHERE act = ?1 AND answer = 'make' AND posted_at IS NULL AND at >= ?2 ORDER BY at`)
    .bind(act, `${plusDays(today, -1)}T00:00:00`).all()).results) || [];
  if (!rows.length) return null;
  const a = await brandOf(env, d, act);
  return { n: rows.length, keys: rows.map(r => r.key), text: teamText(rows), channel: internalChannel(a) || null };
}
/** Pure: the post's words, one line per card. */
export function teamText(rows) {
  const lines = rows.map(r => {
    let ref = {}; try { ref = JSON.parse(r.ref_json || '{}'); } catch {}
    const who = ref.slack ? `<@${ref.slack}>` : ref.owner ? ref.owner : 'Who takes it?';
    const why = clip(String(ref.line || '').replace(/\.$/, ''), 120);
    return `• ${who} ${clip(ref.name || 'An ad', 90)}${why ? `, ${why}` : ''} → card ${r.card_num || '?'}`;
  });
  return noDash(`Want more of these, the cards are made:\n${lines.join('\n')}`);
}
/** {act} = the post to show; {act, send: true, text?} = post it as Cole in the brand's internal channel. */
async function morePost(env, d, act, b, { who }) {
  const today = d.centralDate();
  const p = await teamPostOf(env, d, act, today);
  if (!p) return bad(404, 'Nothing new to tell the team. Tap Make more on a row first.');
  if (!b.send) return { status: 200, body: { ok: true, ...p } };
  if (!p.channel) return bad(400, 'This brand has no internal Slack channel. Set it in Brand settings first.');
  if (!d.slackPost) return bad(500, 'Slack is not wired to the check-in.');
  /* only the cards the page showed are marked posted: one answered since stays for the next post */
  const shown = Array.isArray(b.keys) ? b.keys.map(String).filter(k => p.keys.includes(k)) : p.keys;
  if (!shown.length) return bad(409, 'The list changed. Reload and read the post again.');
  const text = clip(b.text ? String(b.text) : p.text, 3000);
  const r = await d.slackPost(env, p.channel, noDash(text), null, { asUser: true }).catch(e => ({ error: e.message }));
  if (!r || r.ok === false || r.error) return bad(502, `Slack did not take it: ${(r && r.error) || 'no answer'}.`);
  const at = new Date().toISOString();
  for (const k of shown) await env.DB.prepare(`UPDATE p_checkin_creative SET posted_at = ?3 WHERE act = ?1 AND key = ?2`).bind(act, k, at).run();
  return { status: 200, body: { ok: true, posted: shown.length, channel: p.channel, ts: r.ts || null, by: who || null } };
}

/* ---------- step 4: the pipeline read (2026-12-17) ----------
 * Two short lines on what matters in this brand's pipeline (what is late and whose, what launches next, what to
 * nudge today), above the board. A small model writes it at most once per brand per day (kept in settings), or again
 * on Refresh; without a key or on any failure the rule line says it. GET /api/buying-checkin?act=&part=pipeline */
const READ_MODEL = 'claude-haiku-5-5';
/** Pure: the rule line, also the model's fallback. */
export function ruleRead(rows, today) {
  const late = rows.filter(r => r.late), byWho = new Map();
  for (const r of late) { const w = (String(r.sub || '').split(', ').map(x => x.trim()).filter(x => x && !/^\d+ ads?$/.test(x)).pop() || ''); if (w && w !== 'Nobody on it') byWho.set(w, (byWho.get(w) || 0) + 1); }
  const top = [...byWho.entries()].sort((a, b) => b[1] - a[1])[0];
  const ready = rows.filter(r => r.stage === 'Ready'), next = rows.filter(r => r.launch_on && r.launch_on >= today).sort((a, b) => a.launch_on.localeCompare(b.launch_on))[0];
  const bits = [
    late.length ? `${plural(late.length, 'batch is', 'batches are')} late${top && top[1] > 1 ? `, ${top[1]} of them ${top[0]}'s` : ''}.` : 'Nothing is late.',
    ready.length ? `${plural(ready.length, 'batch is', 'batches are')} ready to launch.` : '',
    next ? `${next.n || next.name} launches ${whenWord(next.launch_on, today)}.` : '',
  ];
  return noDash(bits.filter(Boolean).join(' '));
}
export async function buildPipeline(env, d, act, { fresh = false } = {}) {
  const part = await buildLaunch(env, d, act, { fresh });
  if (!part) return null;
  const today = part.today, rows = part.rows || [];
  const stageOf = r => (r.waiting && r.waiting.n ? 'Scheduled' : r.stage);
  const cols = ['Brief', 'Making', 'Review', 'Ready', 'Scheduled'].map(stage => ({ stage, cards: rows.filter(r => stageOf(r) === stage).map(r => ({ id: r.id, n: r.n, name: r.name, sub: r.sub, late: r.late, due: r.due, launch_on: r.launch_on })) }));
  const rule = ruleRead(rows, today);
  const key = `checkin:piperead2:${act}:${today}`;
  let read = null, source = 'rule', readError = null;
  if (!fresh && d.getSetting) { try { const c = JSON.parse((await d.getSetting(env, key)) || 'null'); if (c && c.text) { read = c.text; source = 'ai'; } } catch {} }
  if (!read && rows.length && env.ANTHROPIC_API_KEY && d.xfetch) {
    const facts = rows.slice(0, 40).map(r => `${r.name} | ${r.stage} | ${r.sub || ''}${r.due ? ` | due ${whenWord(r.due, today)}` : ''}${r.late && r.due ? ` | ${Math.round((Date.parse(today) - Date.parse(r.due)) / 864e5)} days late` : r.late ? ' | LATE' : ''}${r.launch_on ? ` | launches ${whenWord(r.launch_on, today)}` : ''}${r.launched_on ? ` | went live ${whenWord(r.launched_on, today)}` : ''}`).join('\n');
    try {
      const res = await d.xfetch('https://api.anthropic.com/v1/messages', { method: 'POST',
        headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model: READ_MODEL, max_tokens: 400, thinking: { type: 'disabled' }, system: 'You read a marketing agency\'s ad production pipeline for its media buyer. Write two short sentences, no more: what is late and whose (the most days late first), what launches next, and the one card worth a nudge today. Plain words, numbers from the list only, dates as written in the list (like Dec 11), each card number once, no em dashes, no lists, no greetings.',
          messages: [{ role: 'user', content: `Today is ${whenWord(today, plusDays(today, 7))}.\n${facts}` }] }) });
      const j = await res.json().catch(() => ({}));
      const text = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join(' ').trim();
      if (!res.ok || !text) readError = noDash(String((j.error && j.error.message) || `HTTP ${res.status}, stop ${j.stop_reason || 'none'}, blocks ${(j.content || []).map(b => b.type).join(' ') || 'none'}`)).slice(0, 200);
      if (res.ok && text) { read = noDash(text).slice(0, 400); source = 'ai'; if (d.putSetting) await d.putSetting(env, key, JSON.stringify({ text: read, at: new Date().toISOString() })).catch(() => {}); }
    } catch (e) { readError = noDash(String(e.message || e)).slice(0, 200); }
  } else if (!read && rows.length) readError = !env.ANTHROPIC_API_KEY ? 'no API key' : 'no fetch';
  return { part: 'pipeline', act_id: act, today, read: read || rule, source, ...(readError ? { read_error: readError } : {}), cols, total: rows.length, late: rows.filter(r => r.late).length, errors: part.errors || [] };
}
