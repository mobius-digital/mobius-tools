/* Owner-only writes that had no check on the server (review of PR #547): pausing or running a brand
   (PUT /api/accounts/<id> { active }) and how the AI thinks (PUT /api/ask/settings, PUT /api/ask/brief).
   The v6 Agency settings screen only shows these controls to the owner; this is the same rule at the door, so a
   teammate or a client login calling the route directly is refused too.
   Everything else those routes accept stays open as before: a teammate saving a brand's goals or channels with the
   status left as it is, and reading the AI settings. Pure: worker.js calls it with the facts it already has. */

/** -> null when the write may go ahead, else the words of the 403. */
export function ownerRefusal({ path, method, body, cur = null, isOwner = false }) {
  if (isOwner || method !== 'PUT') return null;
  const b = body && typeof body === 'object' ? body : {};
  if (path === '/api/ask/brief') return 'Only the owner changes what the AI knows about the agency.';
  if (path === '/api/ask/settings' && ['model', 'instructions', 'indexChannels'].some(k => b[k] !== undefined)) return 'Only the owner changes how the AI thinks.';
  if (/^\/api\/accounts\/[^/]+$/.test(path) && cur && b.active != null) {
    const next = b.active ? 'active' : cur.status === 'demo' ? 'demo' : 'paused';
    if (next !== cur.status) return 'Only the owner pauses or runs a brand.';
  }
  return null;
}
