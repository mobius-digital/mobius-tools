/* Team, sample world only: this week's open our own tasks per person (plus work with no date), today's check-in and
   the plans already made for tomorrow. Every name is invented. Dates follow the sample clock (the week is Monday to
   Sunday around today). */

import { APP_NAME } from '../../config.js';
const OWN = APP_NAME.toLowerCase();
const d0 = s => new Date(s + 'T12:00:00Z');
const addDays = (s, n) => { const d = d0(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const N = { brand_northlake_golf: 'Northlake Golf', brand_harbor_and_pine: 'Harbor & Pine', brand_tallgrass_apparel: 'Tallgrass Apparel', brand_copper_kettle_pets: 'Copper Kettle Pets', brand_summit_sticks: 'Summit Sticks' };

export function sampleTeam(today) {
  const mon = addDays(today, -((d0(today).getUTCDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  let seq = 0;
  /* the worker's url is an old-app link; the page builds its own link into Tasks from the id */
  const t = (name, brand, due, section) => ({ id: 'act_s' + (++seq), name, brand, brand_name: N[brand], due, url: null, section: '', late: !!due && due < today, source: OWN });
  const person = (key, name, role, overdue, list, undated = []) => {
    const days = Object.fromEntries(week.map(x => [x, []]));
    for (const x of list) if (days[x.due]) days[x.due].push(x);
    const late = overdue.length + week.filter(x => x < today).reduce((s, x) => s + days[x].length, 0);
    return { key, name, role, overdue, days, undated, n: overdue.length + list.length + undated.length, late };
  };
  const people = [
    person('p1', 'Riley Chen', 'Editor', [t('Cut 6 holiday videos', 'brand_tallgrass_apparel', addDays(mon, -3), 'Creative Studio')], [
      t('Captions on creator batch 22', 'brand_summit_sticks', week[0], 'Creative Studio'), t('Gift guide video, 3 hooks', 'brand_harbor_and_pine', week[1], 'Creative Studio'),
      t('Recut driver demo, 9:16', 'brand_northlake_golf', week[2], 'Creative Studio'), t('Holiday statics, round 2', 'brand_northlake_golf', week[3], 'Creative Studio'),
      t('Cyber week recap reel', 'brand_copper_kettle_pets', week[4], 'Creative Studio')],
      [t('Sort the November b-roll', 'brand_northlake_golf', null)]),
    person('p2', 'Jordan Lee', 'Media buyer', [], [
      t('Holiday campaign build', 'brand_harbor_and_pine', week[2], 'Ads'), t('Holiday ad copy review', 'brand_copper_kettle_pets', week[3], 'Ads'), t('Gift card ads, round 2', 'brand_summit_sticks', week[4], 'Ads')],
      [t('Write the January test plan', 'brand_harbor_and_pine', null), t('Audit the lookalike audiences', 'brand_northlake_golf', null)]),
    person('p3', 'Avery Stone', 'Strategist', [], [t('Monthly report reads', 'brand_northlake_golf', week[1], 'Reports'), t('Client call prep', 'brand_summit_sticks', week[2], 'Calls')]),
    /* two people who also own cards in the Production sample, so the people x cards join has real overlap */
    person('p4', 'Casey Brooks', 'Designer', [t('Order by statics, resize', 'brand_northlake_golf', addDays(mon, -2), 'Creative Studio'), t('Bundle page banner', 'brand_summit_sticks', addDays(mon, -1), 'Website')], [
      t('Holiday sale images, v5', 'brand_northlake_golf', week[0], 'Creative Studio'), t('Price bigger on all four', 'brand_northlake_golf', week[1], 'Creative Studio'),
      t('Stick bundle statics', 'brand_summit_sticks', week[1], 'Creative Studio'), t('Gift card tiles', 'brand_summit_sticks', week[2], 'Creative Studio'),
      t('Candle flat lays', 'brand_harbor_and_pine', week[2], 'Creative Studio'), t('Winter email header', 'brand_harbor_and_pine', week[3], 'Email'),
      t('Pet bed lifestyle crops', 'brand_copper_kettle_pets', week[3], 'Creative Studio'), t('Story frames, 9:16', 'brand_tallgrass_apparel', week[4], 'Creative Studio'),
      t('Countdown stickers', 'brand_tallgrass_apparel', week[4], 'Creative Studio')]),
    person('p5', 'Sam Rivera', 'Producer', [], [t('Book the January shoot', 'brand_harbor_and_pine', week[1], 'Production'), t('Creator briefs, round 3', 'brand_northlake_golf', week[2], 'Production'),
      t('Gift guide carousel brief', 'brand_northlake_golf', week[3], 'Production'), t('Holiday countdown notes', 'brand_northlake_golf', week[4], 'Production')]),
    person('none', 'Not assigned', '', [], [t('Shipping banner for the store', 'brand_tallgrass_apparel', week[2], 'Website'), t('Answer the gift card question', 'brand_copper_kettle_pets', week[4], 'Inbox')],
      [t('Pick the spring shoot location', 'brand_harbor_and_pine', null)]),
  ];
  const find = name => people.flatMap(p => [...p.overdue, ...Object.values(p.days).flat(), ...p.undated]).find(x => x.name === name) || {};
  const ids = names => names.map(n => find(n).id || null);
  const next = addDays(today, d0(today).getUTCDay() === 5 ? 3 : 1);
  /* out for two workdays: back the workday after (a weekday still ahead of today) */
  const back = addDays(next, d0(next).getUTCDay() === 5 ? 3 : 1);
  const backDay = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d0(back).getUTCDay()];
  return {
    workload: { as_of: new Date().toISOString(), source: OWN, today, week, people, brands: Object.entries(N).map(([id, name]) => ({ id, name })), errors: [], total: people.reduce((s, p) => s + p.n, 0) },
    plans: { date: today, today, tomorrow: next, can_plan_tomorrow: true, weekend: false, counts: { plan: 3, out: 1, none: 1 }, people: [
      { uid: 'u1', name: 'Riley Chen', state: 'plan', plan: { at: today + 'T14:05:00Z', via: OWN }, wrap: null, need: [],
        items: ['Holiday statics, round 2', 'Recut driver demo, 9:16', 'Cut 6 holiday videos', 'Captions on creator batch 22', 'Gift guide video, 3 hooks', 'Sort the November b-roll', 'Send Sam the shot list'],
        task_ids: ids(['Holiday statics, round 2', 'Recut driver demo, 9:16', 'Cut 6 holiday videos', 'Captions on creator batch 22', 'Gift guide video, 3 hooks', 'Sort the November b-roll']).concat('act_s900') },
      { uid: 'u2', name: 'Jordan Lee', state: 'plan', plan: { at: today + 'T13:40:00Z', via: 'slack' }, wrap: { at: today + 'T22:10:00Z', done: 4, of: 5 }, need: [],
        items: ['December budgets for every brand', 'Holiday campaign build', 'New people ad set check', 'Clean up old paused ad sets', 'Cyber week numbers for the call'],
        /* 4 of 5 done: the done ones are no longer open (not in the workload); Holiday campaign build rolled to tomorrow */
        task_ids: ['act_s910', ...ids(['Holiday campaign build']), 'act_s911', 'act_s912', 'act_s901'] },
      { uid: 'u5', name: 'Sam Rivera', state: 'plan', plan: { at: today + 'T15:20:00Z', via: OWN }, wrap: null, need: ['the January shoot budget'],
        items: ['Book the January shoot', 'Creator briefs, round 3'], task_ids: ids(['Book the January shoot', 'Creator briefs, round 3']) },
      { uid: 'u3', name: 'Avery Stone', state: 'none', items: [], task_ids: [], need: [] },
      { uid: 'u4', name: 'Casey Brooks', state: 'out', back: backDay, items: [], task_ids: [], need: [] },
    ] },
    tomorrow: { date: next, today, tomorrow: next, can_plan_tomorrow: true, weekend: false, counts: { plan: 2, out: 0, none: 3 }, people: [
      { uid: 'u2', name: 'Jordan Lee', state: 'plan', plan: { at: today + 'T21:30:00Z', via: OWN }, items: ['Write the January test plan', 'Holiday campaign build'], task_ids: ids(['Write the January test plan', 'Holiday campaign build']), need: [] },
      { uid: 'u1', name: 'Riley Chen', state: 'plan', plan: { at: today + 'T22:00:00Z', via: OWN }, items: ['Cyber week recap reel'], task_ids: ids(['Cyber week recap reel']), need: [] },
      { uid: 'u3', name: 'Avery Stone', state: 'none', items: [], need: [] },
    ] },
  };
}
