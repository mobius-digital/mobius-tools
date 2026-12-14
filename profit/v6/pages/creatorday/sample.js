/* Creator report: the sample world. Made-up brands and creators, the same shapes the routes answer. Sends nothing. */
const A = 'brand_sample_one', B = 'brand_sample_two';
export const sampleWeek = () => ({ today: '2026-12-14', programs: [
  { act_id: A, name: 'Sample Golf', review: 6, launch: 2, stale: 1, discord: 2 },
  { act_id: B, name: 'Sample Jewelry', review: 3, launch: 0, stale: 0, discord: 0 },
  { act_id: 'brand_lucky_golf', name: 'Lucky Golf', review: 12, launch: null, stale: null, discord: 0 },
] });
export function sampleToday(act) {
  if (act === B) return { act, name: 'Sample Jewelry', today: '2026-12-14', hub: 'https://example.com/hub/', discord: true, questions: [],
    videos: { review: 3, review_old: 1, launch: 0, launch_stale: 0, oldest: 0 },
    people: [{ kind: 'posted', creator_id: 'creator_00000002', name: 'Jamie Rivera', first: 'Jamie', product: 'Gold chain', pending: true, message: 'Hey Jamie, thanks for the new Gold chain video! We will look at it today.' }] };
  return { act, name: 'Sample Golf', today: '2026-12-14', hub: 'https://example.com/hub/', discord: true,
    questions: [
      { id: '100000000000000001', channel: 'questions', who: 'Alex Moore', at: '2026-12-12T15:04:00Z', text: 'Is the commission on the new belts the same as before?', link: '#' },
      { id: '100000000000000002', channel: 'vip', who: 'Sam Lee', at: '2026-12-13T19:20:00Z', text: 'Can I film the gift box on a table or does it need to be on course?', link: '#' },
    ],
    videos: { review: 6, review_old: 4, launch: 2, launch_stale: 1, oldest: 5 },
    people: [
      { kind: 'new', creator_id: 'creator_00000001', name: 'Taylor Brooks', first: 'Taylor', since: '2026-12-12', message: 'Hey Taylor, welcome to the Sample Golf creators! Glad you are here. Here is what to film this week: https://example.com/hub/' },
      { kind: 'posted', creator_id: 'creator_00000003', name: 'Jordan Kim', first: 'Jordan', product: 'Belt', pending: true, message: 'Hey Jordan, thanks for the new Belt video! We will look at it today.' },
      { kind: 'sold', creator_id: 'creator_00000004', name: 'Riley Shaw', first: 'Riley', days: 16, message: 'Hey Riley! Your Belt video has been selling for Sample Golf. Could you film 2 more in the same style this week?' },
    ] };
}
export const sampleCards = () => ({ brands: [
  { act_id: A, name: 'Sample Golf', hub_url: 'https://example.com/hub/', week: { title: 'First Round Week', status: 'live', ask: { text: 'Send 2 on-course videos', due: '2026-12-17' } },
    ideas: [{ title: 'Four belts, four kinds of golfer' }, { title: 'The marker trick' }] },
  { act_id: B, name: 'Sample Jewelry', hub_url: 'https://example.com/hub2/', week: { title: 'Everyday Gold Week', status: 'live', ask: { text: 'Send 1 morning routine video', due: '2026-12-17' } },
    ideas: [{ title: 'Getting ready in 30 seconds' }] },
] });
export const sampleRace = () => ({ monday: '2026-12-14', brands: [
  { act: A, name: 'Sample Golf', channel: 'winners', posted: null, top: [{ rank: 1, name: 'Riley S.' }, { rank: 2, name: 'Jordan K.' }, { rank: 3, name: 'Alex M.' }], text: 'Weekly race: Dec 7 to Dec 13\n\n1. Riley S.\n2. Jordan K.\n3. Alex M.\n\nA new race starts today. Share your link!' },
  { act: B, name: 'Sample Jewelry', channel: 'winners', posted: null, top: [], text: null, skipped: 'No creator sales last week.' },
] });
export const sampleLucky = () => ({ cards: [{ act_id: 'brand_lucky_golf', name: 'Lucky Golf', source: 'lucky_app',
  last_7: { spend: 1725, orders: 14, cpa: 123, goal: 64, videos_in: 11, approved: 29, launched: 0 }, creators_active: 109, discord: 81, new_joins_7: 1, payouts_owed: 125 }] });
export async function sampleWrite(name) { await new Promise(r => setTimeout(r, 150)); return { ok: true, sample: true, name }; }
