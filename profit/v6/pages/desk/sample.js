/* Agency > Desk: the sample world (?sample=1). Made-up people and brands only (this repo is public). The clients and
   flags come from the Morning report's sample, the task board from the Team page's sample. */
import { sampleReport, sampleStates } from '../morning/sample.js';
import { sampleTeam } from '../team/sample.js';
import { localDate } from '../../window.js';

const at = (day, hm) => `${day}T${hm}:00-06:00`;

export function sampleDesk() {
  const today = localDate('America/Chicago');
  const team = sampleTeam(today);
  const ev = (cal, title, s, e, extra = {}) => ({ id: cal + s, cal, title, start: at(today, s), end: at(today, e), all_day: false, free: false, task: null, people: 0, meet: null, link: null, ...extra });
  return {
    report: sampleReport({ at: 'am', day: 'thu', conn: 'all', states: sampleStates() }),
    workload: team.workload || team,
    plans: { posted: true, ...(team.plans || {}) },
    day: { date: today, errors: [], events: [
      ev('routine', 'Start', '05:00', '05:30'), ev('routine', 'Buy', '05:30', '06:30'), ev('routine', 'Creators', '06:30', '07:00'),
      ev('lucky', 'Second company · Promote', '07:00', '10:00', { free: true }),
      ev('lucky', 'Write the gift guide email', '07:00', '07:30', { task: '1' }),
      ev('routine', 'Gym', '10:00', '12:00'),
      ev('calls', 'Weekly call: Northlake Golf', '12:30', '13:00', { people: 3, meet: 'https://meet.example/abc' }),
      ev('lucky', 'Second company · Deliver', '12:30', '14:00', { free: true }),
      ev('mobius', 'Agency · Build', '14:00', '17:30'),
      ev('routine', 'Shutdown', '17:30', '18:00'),
    ] },
    backoffice: { uptime: { last_check: { ok: 1, at: new Date().toISOString() } }, jobs: { failing: [] }, summary: { open: 1 } },
    econ: { label: 'This month', ledger: { ok: true, revenue: 12400 }, totals: { team_cost: 6100, ai_cost: 41 }, people: [{ name: 'Sam (Google)' }, { name: 'Riley (Amazon)' }] },
  };
}
