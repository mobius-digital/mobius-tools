/* Account changes as an OVERVIEW (Morning report fixes, 2026-12-09, Cole: the long list of changes was too much to
   read at 5am). Pure, for node tests. Takes the change log rows already folded (metrics.foldChanges + foldSame) and
   returns the window in a few counts:
     budget raises and cuts: how many, the net dollars a day, the biggest of each by name
     ads, ad sets and campaigns turned on and off; new ads, new ad sets, new campaigns; copy edits
   Noise never counts: "Image edited in library", Meta's delivery and billing notices, the "Relaunched campaign"
   echo that rides with a change, ad review and pending process lines. The rest is "other". */

const NOISE = /^(image edited in library|ad delivered|account billed|relaunched\b)|pending process|in process|pending review/i;
const isNoise = r => r.category === 'billing' || r.category === 'review' || NOISE.test(String(r.summary || '').trim());
const num = s => +String(s).replace(/[$,]/g, '');
const quoted = s => { const m = /"([^"]+)"/.exec(String(s || '')); return m ? m[1] : null; };

/** A budget line's before and after, a day: "$200/day to $260/day", "Budget: $210.00/day → $300.00/day",
    'Budget: ad set "X" budget $200/day → $260/day (+30%)'. An "Undone:" line went back: after and before swap. */
export function budgetMove(summary) {
  const s = String(summary || '');
  const m = /\$([\d,]+(?:\.\d+)?)(?:\/day)?\s*(?:→|->|\bto\b)\s*\$([\d,]+(?:\.\d+)?)/i.exec(s);
  if (!m) return null;
  let from = num(m[1]), to = num(m[2]);
  if (/^undone:/i.test(s.trim())) [from, to] = [to, from];
  return isFinite(from) && isFinite(to) && from !== to ? { from, to } : null;
}

/** 'on' | 'off' | null for a row that turned something on or off. */
export function onOffOf(r) {
  const c = String(r.category || ''), s = String(r.summary || '');
  if (/_paused$/.test(c)) return 'off';
  if (/_relaunched$/.test(c)) return 'on';
  if (/\b(ACTIVE|on)\s*(?:→|->|\bto\b)\s*(PAUSED|off)\b/.test(s) || /^turn(ed)? off\b/i.test(s)) return 'off';
  if (/\b(PAUSED|off)\s*(?:→|->|\bto\b)\s*(ACTIVE|on)\b/.test(s) || /^turn(ed)? on\b/i.test(s)) return 'on';
  return null;
}
/** 'ad' | 'set' | 'campaign' for an on or off row. */
function levelOf(r) {
  const c = String(r.category || ''), t = String(r.objectType || r.object_type || '').toUpperCase(), s = String(r.summary || '');
  if (/^adset_/.test(c) || /ADSET|AD_SET/.test(t) || /\bad set\b/i.test(s)) return 'set';
  if (/^campaign_/.test(c) || /CAMPAIGN/.test(t) || /\bcampaign\b/i.test(s)) return 'campaign';
  return 'ad';
}

export function changeOverview(rows) {
  const o = { total: 0, noise: 0, raises: { n: 0, net: 0, top: null }, cuts: { n: 0, net: 0, top: null },
    on: { ad: 0, set: 0, campaign: 0 }, off: { ad: 0, set: 0, campaign: 0 }, newAds: 0, newSets: 0, newCampaigns: 0, copy: 0, other: 0 };
  for (const r of rows || []) {
    if (!r) continue;
    if (isNoise(r)) { o.noise++; continue; }
    o.total++;
    const cat = String(r.category || ''), s = String(r.summary || '');
    /* a launch folded into one row (groupLaunches) carries its count */
    const n = r.count > 1 ? r.count : 1;
    const bm = cat === 'budget' || /^(undone:\s*)?budget\b/i.test(s) ? budgetMove(s) : null;
    if (bm) {
      const k = bm.to > bm.from ? o.raises : o.cuts, d = bm.to - bm.from;
      k.n++; k.net += d;
      if (!k.top || Math.abs(d) > Math.abs(k.top.to - k.top.from)) k.top = { name: quoted(s) || r.objectName || r.object_name || 'a budget', from: bm.from, to: bm.to };
      continue;
    }
    if (cat === 'new_creative') { o.newAds += n; continue; }
    if (cat === 'new_adset') { o.newSets += n; continue; }
    if (cat === 'new_campaign') { o.newCampaigns += n; continue; }
    if (cat === 'creative' || /^new words on\b/i.test(s) || /\b(copy|primary text|headline) (edited|changed)\b/i.test(s)) { o.copy++; continue; }
    const w = onOffOf(r);
    if (w) { o[w][levelOf(r)]++; continue; }
    o.other++;
  }
  o.net = o.raises.net + o.cuts.net;
  return o;
}

const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const listOf = parts => (parts.length < 2 ? parts.join('') : parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1]);
const levelWords = x => listOf([x.ad ? plural(x.ad, 'ad', 'ads') : '', x.set ? plural(x.set, 'ad set', 'ad sets') : '', x.campaign ? plural(x.campaign, 'campaign', 'campaigns') : ''].filter(Boolean));

/** The overview in short lines: [{ k, label, text }]. money(v) prints a dollar figure (the brand currency). */
export function overviewLines(o, money = v => '$' + Math.round(v).toLocaleString('en-US')) {
  const L = [];
  const a = v => money(Math.abs(v));
  if (o.raises.n || o.cuts.n) {
    const parts = [];
    if (o.raises.n) parts.push(plural(o.raises.n, 'raise', 'raises'));
    if (o.cuts.n) parts.push(plural(o.cuts.n, 'cut', 'cuts'));
    const net = Math.round(o.net) === 0 ? 'no change a day overall' : (o.net > 0 ? '+' : '-') + a(o.net) + ' a day overall';
    const big = [o.raises.top ? `biggest raise ${o.raises.top.name}, ${money(o.raises.top.from)} to ${money(o.raises.top.to)}` : '',
      o.cuts.top ? `biggest cut ${o.cuts.top.name}, ${money(o.cuts.top.from)} to ${money(o.cuts.top.to)}` : ''].filter(Boolean);
    L.push({ k: 'budget', label: 'Budgets', text: listOf(parts) + ', ' + net + '.' + (big.length ? ' ' + big.map(x => x[0].toUpperCase() + x.slice(1)).join('. ') + '.' : '') });
  }
  const on = levelWords(o.on), off = levelWords(o.off);
  if (on || off) L.push({ k: 'onoff', label: 'On and off', text: [on ? 'Turned on ' + on : '', off ? (on ? 'turned off ' : 'Turned off ') + off : ''].filter(Boolean).join('; ') + '.' });
  const made = [o.newAds ? plural(o.newAds, 'new ad', 'new ads') : '', o.newSets ? plural(o.newSets, 'new ad set', 'new ad sets') : '', o.newCampaigns ? plural(o.newCampaigns, 'new campaign', 'new campaigns') : '',
    o.copy ? plural(o.copy, 'copy edit', 'copy edits') : ''].filter(Boolean);
  if (made.length) { const t = listOf(made); L.push({ k: 'new', label: 'New and edited', text: t[0].toUpperCase() + t.slice(1) + '.' }); }
  if (o.other) L.push({ k: 'other', label: 'Other', text: plural(o.other, 'other change', 'other changes') + ' (audience, schedule, names).' });
  return L;
}
