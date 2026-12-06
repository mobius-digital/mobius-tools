/* Team, sample world only: this week's open tasks per person and today's check-in. Every name is invented.
   Dates follow the sample clock (the week is Monday to Sunday around today). */

const d0 = s => new Date(s + 'T12:00:00Z');
const addDays = (s, n) => { const d = d0(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const N = { brand_northlake_golf: 'Northlake Golf', brand_harbor_and_pine: 'Harbor & Pine', brand_tallgrass_apparel: 'Tallgrass Apparel', brand_copper_kettle_pets: 'Copper Kettle Pets', brand_summit_sticks: 'Summit Sticks' };

export function sampleTeam(today) {
  const mon = addDays(today, -((d0(today).getUTCDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  const t = (name, brand, due, section) => ({ name, brand, brand_name: N[brand], due, url: null, section, late: due < today });
  const person = (key, name, role, overdue, list) => {
    const days = Object.fromEntries(week.map(x => [x, []]));
    for (const x of list) if (days[x.due]) days[x.due].push(x);
    const late = overdue.length + week.filter(x => x < today).reduce((s, x) => s + days[x].length, 0);
    return { key, name, role, overdue, days, n: overdue.length + list.length, late };
  };
  const people = [
    person('p1', 'Riley Chen', 'Editor', [t('Cut 6 holiday videos', 'brand_tallgrass_apparel', addDays(mon, -3), 'Creative Studio')], [
      t('Captions on creator batch 22', 'brand_summit_sticks', week[0], 'Creative Studio'), t('Gift guide video, 3 hooks', 'brand_harbor_and_pine', week[1], 'Creative Studio'),
      t('Recut driver demo, 9:16', 'brand_northlake_golf', week[2], 'Creative Studio'), t('Holiday statics, round 2', 'brand_northlake_golf', week[3], 'Creative Studio'),
      t('Cyber week recap reel', 'brand_copper_kettle_pets', week[4], 'Creative Studio')]),
    person('p2', 'Jordan Lee', 'Media buyer', [], [
      t('December budgets for every brand', 'brand_northlake_golf', week[1], 'Ads'), t('Holiday campaign build', 'brand_harbor_and_pine', week[2], 'Ads'), t('New people ad set check', 'brand_copper_kettle_pets', week[3], 'Ads')]),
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
    person('none', 'Not assigned', '', [], [t('Shipping banner for the store', 'brand_tallgrass_apparel', week[2], 'Website'), t('Answer the gift card question', 'brand_copper_kettle_pets', week[4], 'Inbox')]),
  ];
  return {
    workload: { as_of: new Date().toISOString(), today, week, people, brands: Object.entries(N).map(([id, name]) => ({ id, name })), errors: [], total: people.reduce((s, p) => s + p.n, 0) },
    plans: { weekend: false, counts: { plan: 2, out: 1, none: 1 }, people: [
      { name: 'Riley Chen', state: 'plan', plan: { at: today + 'T14:05:00Z' }, items: ['Holiday statics, round 2', 'Recut driver demo'], wrap: null, need: [] },
      { name: 'Jordan Lee', state: 'plan', plan: { at: today + 'T13:40:00Z' }, items: ['December budgets', 'Holiday campaign build', 'Ad set check', 'Cyber week numbers'], wrap: { done: 1, of: 4 }, need: [] },
      { name: 'Avery Stone', state: 'none', items: [], need: [] },
      { name: 'Casey Brooks', state: 'out', back: 'Mon', items: [], need: [] },
    ] },
  };
}
