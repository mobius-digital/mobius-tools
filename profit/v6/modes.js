/* Suggestion modes: what the suggestion engine shows a person. Switching a mode never changes what the rules say,
   only what is shown. The app gives people the DATA first; suggestions are an optional layer.
     data   Data only    numbers against the named goal, colored; no suggestions, no buttons (the default, every role)
     rules  My rules     the engine's suggestions with the rule that fired and the goal used; no AI
     ai     Rules + AI   the same plus the AI note on each and the AI's own suggestions, marked AI
   Where suggestions show when a mode is on: an optional side panel or a lower section of the page, never above the
   numbers and never as a menu line. On screen the word is "Suggestions".
   Per person: 'suggest.mode'. Per brand: 'suggest.mode:brand:<id>' (wins over the person's own). The same rule for
   owner and team; a client (and See as client) is always Data only. Local to this browser in v6 (risk R6). */

import { settingNow, saveSetting } from './data.js';
import { session } from './session.js';

export const MODES = [
  { id: 'data', label: 'Data only', text: 'Numbers against the goal. No suggestions.' },
  { id: 'rules', label: 'My rules', text: 'Suggestions from your rules, each with the rule that fired and the goal used.' },
  { id: 'ai', label: 'Rules + AI', text: 'Suggestions from your rules with an AI note on each, plus the AI’s own.' },
];
const IDS = MODES.map(m => m.id);
const valid = v => (IDS.includes(v) ? v : null);
const idOf = b => (b && typeof b === 'object' ? b.id : b) || null;

/** The default for every role: Data only. */
export const DEFAULT_MODE = 'data';
export const defaultMode = () => DEFAULT_MODE;

/** The mode in force for this person and brand. The only reader. */
export function modeFor(brand, s = session()) {
  /* a client login (and See as client) is always Data only (Dec 7 2026, clients on the new app): the ad calls are the
     team's, as in the old app, and a mode kept in this browser by a teammate never carries over to a client */
  if (s && (s.role === 'client' || s.asClient)) return DEFAULT_MODE;
  const id = idOf(brand);
  const own = id && id !== 'all' ? valid(settingNow('suggest.mode:brand:' + id, null)) : null;
  return own || valid(settingNow('suggest.mode', null)) || defaultMode(s && s.role);
}

/** Save a mode, for this person or for one brand ({ brandId }). Fires lx:mode. */
export function setMode(id, { brandId } = {}) {
  const v = valid(id);
  saveSetting(brandId ? 'suggest.mode:brand:' + brandId : 'suggest.mode', v);
  if (typeof window !== 'undefined' && window.dispatchEvent) { try { window.dispatchEvent(new CustomEvent('lx:mode', { detail: v })); } catch {} }
  return v;
}
export function onMode(fn) {
  if (typeof window === 'undefined') return () => {};
  const h = e => fn(e.detail);
  window.addEventListener('lx:mode', h);
  return () => window.removeEventListener('lx:mode', h);
}

/** Filter suggestions by a mode: data returns none, rules drops the AI's own and blanks the AI notes, ai returns all. */
export function filterCalls(calls, mode) {
  if (mode === 'data') return [];
  if (mode === 'rules') return (calls || []).filter(c => c.origin !== 'ai').map(c => (c.aiNote ? { ...c, aiNote: null } : c));
  return (calls || []).slice();
}
