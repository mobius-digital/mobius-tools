/* The look switch: v6 (today's look, the default) or v7 (the design-led redo, Cole's Dec 1 walkthrough), per person.
   On: ?v7=1 in the address (kept for this person), or "Try the new look" in the top bar. Off: ?v7=0 or the same
   button. html[data-look="v7"] carries it, so v7.css and the v7 views only ever draw behind it and v6 is untouched
   for the team and clients. Saved through data.js like the theme, plus a copy under lx6_look for the first paint.
   Pure parts (lookFrom) run in node for tests/look.mjs. */

import { settingNow, saveSetting } from './data.js';

export const FIRST_PAINT_KEY = 'lx6_look';
export const LOOKS = ['v6', 'v7'];

/** The look for an address flag ('1' | '0' | null) and a saved pick ('v7' | 'v6' | null). The flag wins. Since Dec 6 2026
    the new look is everyone's default (Cole): only an explicit 'v6' pick (the top bar's way back) or ?v7=0 keeps the old. A client
    login (and See as client) always gets the new look, whatever was saved (audit 12-06: clients still got the old look
    with Edit layout and the clock chip; they have no look switch to change it). */
export const lookFrom = (flag, saved, client = false) => (client ? 'v7' : flag === '1' ? 'v7' : flag === '0' ? 'v6' : saved === 'v6' ? 'v6' : 'v7');
let CLIENT = false;
/** Set once the session is known (app.js, before applyLook): true for a client login or See as client. */
export function setClientLook(on) { CLIENT = !!on; }

const urlFlag = () => { try { return new URLSearchParams(location.search).get('v7'); } catch { return null; } };

/** The look on screen now. */
export function lookNow() {
  if (typeof location === 'undefined') return 'v6'; /* node tests without an address draw the old look unless they set one */
  return lookFrom(urlFlag(), settingNow('look', null), CLIENT);
}
export const isV7 = () => lookNow() === 'v7';

/** Put the look on <html>, and keep an address flag as the person's pick (so a shared ?v7=1 link sticks). */
export function applyLook() {
  const f = typeof location !== 'undefined' ? urlFlag() : null;
  if (f === '1' || f === '0') keep(f === '1' ? 'v7' : 'v6');
  const look = lookNow();
  if (typeof document !== 'undefined') {
    if (look === 'v7') document.documentElement.dataset.look = 'v7'; else delete document.documentElement.dataset.look;
  }
  return look;
}
function keep(look) {
  saveSetting('look', look === 'v6' ? 'v6' : 'v7');
  try { localStorage.setItem(FIRST_PAINT_KEY, look); } catch {}
}
/** Switch looks: saves the pick, drops an address flag that would undo it, and reloads so every page draws once in
    the new look (a look is not a theme: the v7 views are other code, so a clean draw is the honest switch). */
export function setLook(look) {
  keep(look);
  try {
    const u = new URL(location.href);
    if (u.searchParams.has('v7')) { u.searchParams.delete('v7'); history.replaceState(history.state, '', u.toString()); }
  } catch {}
  try { location.reload(); } catch {}
}
