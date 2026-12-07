/* THE SEND GATE (audit 12-06): what may go to a client's channel, checked on the server for every send path
   (account-health sendBrief and sendReport, so Locus v6, the v5 page, the Slack card and the approve route all pass
   through it). Two rules:
   1. SENDS OFF: a per-brand flag, brands.goals_json.sends_off (true or false). When a brand never saved it, the default
      list applies: Dental Fresh and Veterinary Formula (Synergy, not ours yet). Ice & Gold is NOT here: its hands off
      (handsoff.js) is media buying only; we still make its ads and send its reports. Nothing is ever sent for a brand
      with sends off, not even with Send anyway.
   2. OLD: a daily update more than 2 days past its day, a weekly report more than 14 days past its week, a monthly
      report more than 21 days past its month. Refused unless the person pressed Send anyway (anyway: true).
   One file for both workers and the same numbers as profit/v6/pages/approvals/model.js OLD_AFTER (tests check). */
export const SENDS_OFF_DEFAULT = Object.freeze(['brand_dental_fresh', 'brand_veterinary_formula']);
export const OLD_AFTER = Object.freeze({ brief: 2, weekly: 14, monthly: 21 });

const goalsOf = a => {
  if (!a) return {};
  if (a.goals && typeof a.goals === 'object') return a.goals;
  try { const g = JSON.parse(a.goals_json || '{}'); return g && typeof g === 'object' ? g : {}; } catch { return {}; }
};
/** True when nothing may be sent to this brand's client. a: a brand row ({act_id, goals | goals_json}) or an id. */
export function sendsOff(a) {
  const id = typeof a === 'string' ? a : a && (a.act_id || a.brand_id || a.id);
  const v = typeof a === 'string' ? undefined : goalsOf(a).sends_off;
  if (v === true || v === 1 || v === 'true') return true;
  if (v === false || v === 0 || v === 'false') return false;
  return SENDS_OFF_DEFAULT.includes(String(id || ''));
}

const day = s => Date.parse(String(s).slice(0, 10) + 'T12:00:00Z');
/** The last day a report covers: its stored end, else the week's Sunday or the month's last day. */
export function periodEnd(period, start, end) {
  if (end) return String(end).slice(0, 10);
  if (!start) return null;
  const d = new Date(day(start));
  if (period === 'monthly') { d.setUTCMonth(d.getUTCMonth() + 1, 0); return d.toISOString().slice(0, 10); }
  d.setUTCDate(d.getUTCDate() + 6);
  return d.toISOString().slice(0, 10);
}
/** Whole days past the limit's date, or null when not old. kind 'brief' (at = the day) or 'report' (period, at = end). */
export function oldDays({ kind, period, at }, today) {
  if (!at || !today) return null;
  const n = Math.round((day(today) - day(at)) / 864e5);
  const lim = kind === 'brief' ? OLD_AFTER.brief : period === 'monthly' ? OLD_AFTER.monthly : OLD_AFTER.weekly;
  return n > lim ? n : null;
}
/** null when the send may go; else { error, code: 'sends_off' | 'old', days }. */
export function sendGate(acct, item, today, { anyway = false } = {}) {
  if (sendsOff(acct)) return { code: 'sends_off', error: `Not sent: we do not send to ${(acct && acct.name) || 'this brand'}'s client (sends are off for this brand).` };
  const n = oldDays(item, today);
  if (n != null && !anyway) {
    const what = item.kind === 'brief' ? 'This daily update is for a day' : 'This report covers a period that ended';
    return { code: 'old', days: n, error: `Not sent: ${what} ${n} days ago. Send it anyway from Locus if the client still wants it.` };
  }
  return null;
}
