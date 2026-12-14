/* Creator report: the sample world. Made-up brands and creators, the same shapes the routes answer. Sends nothing. */
const A = 'brand_sample_one', B = 'brand_sample_two';
export const sampleWeek = () => ({ today: '2026-12-14', programs: [
  { act_id: A, name: 'Sample Golf', review: 6, launch: 2, stale: 1, discord: 2 },
  { act_id: B, name: 'Sample Jewelry', review: 3, launch: 0, stale: 0, discord: 0 },
  { act_id: 'brand_lucky_golf', name: 'Lucky Golf', review: 12, launch: null, stale: null, discord: 0 },
] });
export function sampleToday(act) {
  if (act === B) return { act, name: 'Sample Jewelry', today: '2026-12-14', hub: 'https://example.com/hub/', discord: true, questions: [], mobius_only: true,
    videos: { review: 3, review_old: 1, launch: 0, launch_stale: 0, oldest: 0, items: [] }, nudges: [], samples: { goal: 0, mailer: null, month: 2, month_label: '2026-12' },
    people: [{ kind: 'posted', creator_id: 'creator_00000002', name: 'Jamie Rivera', first: 'Jamie', product: 'Gold chain', pending: true, message: 'Hey Jamie, thanks for the new Gold chain video! We will look at it today.' }] };
  return { act, name: 'Sample Golf', today: '2026-12-14', hub: 'https://example.com/hub/', discord: true,
    questions: [
      { id: '100000000000000001', channel: 'questions', who: 'Alex Moore', at: '2026-12-12T15:04:00Z', text: 'Is the commission on the new belts the same as before?', link: '#', locus: { reply: 'Hey Alex, yes, same as before: [the rate]. Shout if anything looks off.', missing: 'The commission rate on the new belts.', by: 'Locus' } },
      { id: '100000000000000002', channel: 'vip', who: 'Sam Lee', at: '2026-12-13T19:20:00Z', text: 'Can I film the gift box on a table or does it need to be on course?', link: '#' },
    ],
    videos: { review: 6, review_old: 4, launch: 2, launch_stale: 1, oldest: 5, items: [
      { id: 'submission_00000000-0000-0000-0000-000000000001', creator_id: 'creator_00000003', creator: 'Jordan Kim', first: 'Jordan', product: 'Belt', media: 'video', thumb: null, line: 'I tried four belts this year and this is the only one that stays put on the backswing.', created_at: '2026-12-09T15:00:00Z', days: 5,
        locus: { verdict: 'approve', why: 'Product is on screen in the first second and the hook is a clear claim.', note: 'Thanks Jordan, great hook!', by: 'Locus' } },
      { id: 'submission_00000000-0000-0000-0000-000000000002', creator_id: 'creator_00000007', creator: 'Morgan Ellis', first: 'Morgan', product: 'Gift box', media: 'video', thumb: null, line: 'So my wife got me this for Christmas, let me show you what is inside.', created_at: '2026-12-12T15:00:00Z', days: 2, locus: null },
    ] },
    mobius_only: true, portal: 'https://brand.jointrybe.com',
    nudges: [
      { kind: 'sold', creator_id: 'creator_00000004', name: 'Riley Shaw', first: 'Riley', days: 16, why: 'Sold before, quiet 16 days', message: 'Hey Riley! Your Belt video has been selling for Sample Golf. Could you film 2 more in the same style this week?' },
      { kind: 'sample', creator_id: 'creator_00000005', name: 'Casey Ford', first: 'Casey', days: 9, why: 'Got a sample, video 9 days late', message: 'Hey Casey, hope the belt fit! Your sample video is due in Trybe. Any questions on what to film?' },
      { kind: 'quiet', creator_id: 'creator_00000006', name: 'Drew Park', first: 'Drew', days: 23, why: 'Approved before, no new video in 23 days', message: 'Hey Drew, miss your videos! This week we want on-course clips. Up for one?' },
    ], nudges_more: 4, sample_old: 18,
    samples: { goal: 20, mailer: 'brand', month: 7, month_label: '2026-12' },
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
export const sampleVideo = () => ({ url: null, note: 'No video file in the sample world.' });
export async function sampleWrite(name, body = {}) {
  await new Promise(r => setTimeout(r, 150));
  if (name === 'cday.suggest') return { ok: true, sample: true, drafts: (body.questions || []).map(q => ({ id: q.id, reply: `Hey ${String(q.who).split(' ')[0]}, good question! [the answer]. Ask anytime.`, missing: 'The answer to this one.', by: 'Locus' })), items: (body.ids || []).map(id => ({ id, verdict: 'changes', why: 'The gift box never opens on screen, so nobody sees the product.', note: 'Hey Morgan, love the setup! Open the box in the first 3 seconds so we see the belt. Then send it back.', by: 'Locus' })) };
  return { ok: true, sample: true, name };
}
