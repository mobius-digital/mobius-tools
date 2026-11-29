/* A person's own side of automations: the bell and home list. Every row here is the caller's own. A client reads
   only the plain line, for its own brands. How things reach a person (GET and PUT /api/me/delivery, the notify
   presets with Off) is kept by the old worker (notify.js), so those two rows are forwarded (routes.js). */
// from account-health/worker/src/automations.js (handleAutomations: /api/notices)
import { noticeView, clientNoticeView } from './views.js';
import { meOf, tablesReady } from './people.js';

const NO_TABLES = 'the automations tables are made by the old worker on first use';
const LIVE = ['open', 'done'];

/** GET /api/notices: the home list and the bell. A person's own rows only. */
export async function listNotices(ctx) {
  const me = meOf(ctx);
  if (!(await tablesReady(ctx, me))) return ctx.forward(NO_TABLES);
  const results = await ctx.db.all('automations.noticesMine', { email: me.email });
  const now = ctx.now.toISOString();
  const rows = results.filter(r => LIVE.includes(r.state))
    .filter(r => !me.only || !r.brand_id || me.only.has(r.brand_id))
    .filter(r => !me.client || (r.kind === 'tell' && r.brand_id && me.only.has(r.brand_id)))
    .map(me.client ? clientNoticeView : noticeView);
  const open = rows.filter(r => r.state === 'open');
  return { email: me.email, home: open.filter(r => r.home && (!r.held_until || r.held_until <= now)), bell: rows,
    morning: open.filter(r => r.held_until && r.held_until > now),
    counts: { open: open.length, taps: open.filter(r => r.kind === 'proposal' || r.kind === 'release').length } };
}
