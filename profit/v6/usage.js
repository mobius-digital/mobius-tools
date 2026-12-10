/* Back office step 5 (2026-12-10): page use. Each page this browser opens is posted to the account-health worker
   (write.js reportSeen: POST /api/backoffice/seen {page}, with the sign-in), so the owner's Back office shows which pages get used and by
   whom. The worker strips the brand from the address. Never in sample mode, a see-as preview or on localhost, never
   without a sign-in, and the same page at most once a minute. A failed post is dropped: it must never touch the page. */

import { SAMPLE, token, preview, seeAsMarked } from './config.js';
import { reportSeen } from './write.js';

const GAP_MS = 60e3;
const last = new Map();

/** Whether this page open is sent. Pure, for tests. */
export function shouldSend(page, now, seen, { sample = false, local = false, previewing = false, signedIn = true } = {}) {
  if (sample || local || previewing || !signedIn || !page) return false;
  const at = seen.get(page);
  return !(at != null && now - at < GAP_MS);
}

export function noteSeen(page) {
  try {
    if (typeof window === 'undefined') return;
    const previewing = !!(preview() || seeAsMarked());
    const tok = previewing || SAMPLE ? '' : token();
    const now = Date.now();
    const ok = shouldSend(page, now, last, {
      sample: SAMPLE, local: /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(location.hostname),
      previewing, signedIn: !!tok,
    });
    if (!ok) return;
    last.set(page, now);
    reportSeen(page, tok);
  } catch { /* never let the counter throw */ }
}
