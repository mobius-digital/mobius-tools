/* Ads page: the change list every platform tab shares. Team and app actions show by default; the platform's own
   events (Meta "Ad delivered", "Account billed"; Google's automatic changes) sit behind a "Show Meta events" toggle,
   kept in the address (?chg=all). Read only: no Undo is drawn here, it opens in the live app. */

import { h } from '../../kit.js';
import { isPlatformEvent } from './model.js';
import { pageNow, setPage } from './shared.js';

/** changeList({ rows: [{ at, who, what, why }], platform: 'Meta', tz, limit, empty }) -> element.
    rows are already folded (echoes) and newest first. who: the actor as the log names it. */
import { plainStatus } from '../../metrics.js';
import { clientCount } from '../changes/model.js';
export { plainStatus };
export function changeList({ rows = [], platform = 'Meta', tz, limit = 10, empty, client = false } = {}) {
  const box = h('div', { class: 'chg-box' });
  /* a client reads only the changes made for them (pages/changes/model.js clientChanges): no Meta events toggle */
  let all = !client && pageNow().chg === 'all';
  const team = rows.filter(r => !isPlatformEvent(r.who, platform));
  const events = rows.length - team.length;
  const when = at => { try { return new Date(at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: tz || undefined }); } catch { return ''; } };
  const draw = () => {
    const list = (all ? rows : team).slice(0, limit);
    const btn = events && !client ? h('button', { type: 'button', class: 'chg-tg', 'aria-pressed': String(all) }, h('i', { class: 'chg-box-i', 'aria-hidden': 'true' }), 'Show ' + platform + ' events', h('small', null, String(events))) : null;
    if (btn) btn.addEventListener('click', () => { all = !all; setPage({ chg: all ? 'all' : null }); draw(); });
    const body = !list.length
      ? h('p', { class: 'muted chg-none' }, client ? 'No changes made for you on these dates.' : all || !events ? (empty || 'No changes for these dates.') : 'No team changes for these dates.')
      : h('div', { class: 'chg-wrap' }, h('table', { class: 'chg' }, h('thead', { class: 'vh' }, h('tr', null, h('th', { scope: 'col' }, 'When'), h('th', { scope: 'col' }, 'Who'), h('th', { scope: 'col' }, 'What changed'))), h('tbody', null, list.map(r => h('tr', { class: isPlatformEvent(r.who, platform) ? 'ev' : '' },
        h('td', { class: 't' }, when(r.at)),
        h('td', { class: 'w' }, r.who || platform),
        h('td', null, plainStatus(r.what || ''), r.why ? h('span', { class: 'why' }, r.why) : null))))));
    const n = client ? clientCount(team.length) : team.length + (team.length === 1 ? ' team change' : ' team changes');
    box.replaceChildren(...[btn || (client && team.length) ? h('div', { class: 'chg-bar' }, h('span', { class: 'chg-n' }, n), btn) : null, body].filter(Boolean));
  };
  draw();
  return box;
}
