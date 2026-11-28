/* Suggestion modes: what the calls engine shows a person. Switching a mode never changes what the rules say,
   only what is shown.
     data   Data only    numbers against the named goal, colored; no calls, no buttons
     rules  My rules     the engine's calls with the rule that fired and the goal used; no AI
     ai     Rules + AI   the same calls plus the AI note on each and the AI's own calls, marked AI
   Per person: 'suggest.mode'. Per brand: 'suggest.mode:brand:<id>' (a client's brand value wins; with none, data).
   Local to this browser in v6 (risk R6). */

import { settingNow, saveSetting } from './data.js';
import { session } from './session.js';

export const MODES = [
  { id: 'data', label: 'Data only', text: 'Numbers against the goal. No calls.' },
  { id: 'rules', label: 'My rules', text: 'The rule calls, each with the rule that fired and the goal used.' },
  { id: 'ai', label: 'Rules + AI', text: 'The rule calls with an AI note on each, plus the AI’s own calls.' },
];
const IDS = MODES.map(m => m.id);
const valid = v => (IDS.includes(v) ? v : null);
const idOf = b => (b && typeof b === 'object' ? b.id : b) || null;

/** The default for a role. */
export const defaultMode = role => (role === 'client' ? 'data' : 'rules');

/** The mode in force for this person and brand. The only reader. */
export function modeFor(brand, s = session()) {
  const id = idOf(brand);
  const own = id && id !== 'all' ? valid(settingNow('suggest.mode:brand:' + id, null)) : null;
  if (s.role === 'client') return own || 'data';
  return own || valid(settingNow('suggest.mode', null)) || defaultMode(s.role);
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

/** Filter calls by a mode: data returns none, rules drops AI calls and blanks the AI notes, ai returns all. */
export function filterCalls(calls, mode) {
  if (mode === 'data') return [];
  if (mode === 'rules') return (calls || []).filter(c => c.origin !== 'ai').map(c => (c.aiNote ? { ...c, aiNote: null } : c));
  return (calls || []).slice();
}
