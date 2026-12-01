/* The change log for a client (2026-12-01, copy audit COPY-4). The change log is the team's: a client reads only the
   changes written for them (client_why), never an "Undone:" row or a Locus write that was later undone, never a
   dismissed row, and never who made it or the team's own notes. The same rule, line for line, as account-health
   brandguard.js clientActivities (test/ads/clientrows.test.mjs keeps the two in step) and v6
   pages/changes/model.js clientChanges. */
const UNDO_ROW = a => /^\s*Undone:/i.test(String(a.summary || '')) || /\bUndo of\b/i.test(String(a.note || ''));
const writeIdOf = a => (String(a.note || '').match(/\b(mw_[0-9a-z]+)/i) || [])[1] || null;
export function clientActivities(rows) {
  const all = (rows || []).filter(a => a && a.confirmed !== -1);
  const undone = new Set(all.filter(UNDO_ROW).map(writeIdOf).filter(Boolean));
  return all.filter(a => String(a.client_why || '').trim() && !UNDO_ROW(a) && !(writeIdOf(a) && undone.has(writeIdOf(a))))
    .map(a => ({ ...a, actor: 'Our team', reason: a.client_why, suggested_reason: null, note: null, extra_json: null }));
}
