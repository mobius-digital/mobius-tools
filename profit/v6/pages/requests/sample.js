/* Requests, sample world only: the shape of account-health GET /api/requests for the sample brands. Every name is
   invented and every link is example.com. Dates follow the sample clock (today passed in). */

const d0 = s => new Date(s + 'T12:00:00Z');
const addDays = (s, n) => { const d = d0(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const at = (d, h = 15) => d + 'T' + String(h).padStart(2, '0') + ':00:00Z';

/** Every sample item; sampleRequests(act, today) keeps one brand's. */
function all(today) {
  const NL = 'brand_northlake_golf', HP = 'brand_harbor_and_pine', SS = 'brand_summit_sticks';
  return [
    { id: 'rq_s1', act_id: NL, brand: 'Northlake Golf', kind: 'approval', what: 'studio', title: 'Holiday belt ads, 8 stills', body: 'Eight stills for the gifting push, each with the order-by date. They go live Thursday night once you say yes.', link: '', status: 'open', by: 'Sam Rivera', by_role: 'team', created_at: at(addDays(today, -2), 15), updated_at: at(addDays(today, -1), 16),
      thread: [{ by: 'Pat Doyle', role: 'client', text: 'Looking tonight. Can ad 4 say "Order by Dec 18"?', at: at(addDays(today, -1), 16) }],
      ads: [1, 2, 3, 4, 5, 6, 7, 8].map(i => ({ id: 'a' + i, approved: i <= 2, headline: ['Gift the belt he will wear every day', 'Order by Dec 18', 'Built for the 19th hole', 'The last belt he needs', 'Free gift wrap this week', 'Leather that ages well', 'Made for the course', 'One belt, every round'][i - 1] })) },
    { id: 'rq_s2', act_id: NL, brand: 'Northlake Golf', kind: 'request', title: 'Add the gift card to the December ads', body: 'We are selling a $50 gift card from Dec 1. Can it go in the gifting ads?', status: 'open', by: 'Pat Doyle', by_role: 'client', created_at: at(addDays(today, -3), 19), updated_at: at(addDays(today, -3), 19), thread: [] },
    { id: 'rq_s3', act_id: NL, brand: 'Northlake Golf', kind: 'ask', title: 'Send the new belt photos', body: 'The six studio shots from last week, full size.', status: 'open', by: 'Jordan Lee', by_role: 'team', created_at: at(addDays(today, -5), 14), updated_at: at(addDays(today, -4), 10),
      thread: [{ by: 'Pat Doyle', role: 'client', text: 'Uploading Friday.', at: at(addDays(today, -4), 10) }] },
    { id: 'rq_s4', act_id: NL, brand: 'Northlake Golf', kind: 'approval', what: 'offer', title: 'Cyber Monday offer', body: 'Buy two belts, get the third free. Monday only.', status: 'approved', by: 'Alex Morgan', by_role: 'team', decided_by: 'Pat Doyle', decided_at: at(addDays(today, -9), 13), created_at: at(addDays(today, -10), 12), updated_at: at(addDays(today, -9), 13), thread: [] },
    { id: 'rq_s5', act_id: NL, brand: 'Northlake Golf', kind: 'approval', what: 'date', title: 'Holiday gifting dates', body: '', status: 'changes', decision_note: 'Can the last order date be Dec 18, not Dec 16?', by: 'Sam Rivera', by_role: 'team', decided_by: 'Pat Doyle', decided_at: at(addDays(today, -1), 9), created_at: at(addDays(today, -4), 12), updated_at: at(addDays(today, -1), 9),
      thread: [{ by: 'Pat Doyle', role: 'client', text: 'Changes: Can the last order date be Dec 18, not Dec 16?', at: at(addDays(today, -1), 9) }],
      date: { id: 'ev9', name: 'Order by Christmas', start: addDays(today, -6), end: addDays(today, 9), offer: 'Free shipping, order by the cutoff', confirmed: false } },
    { id: 'rq_s6', act_id: NL, brand: 'Northlake Golf', kind: 'request', title: 'Turn off the early sale ads', body: 'The early sale ended last Sunday.', status: 'done', by: 'Pat Doyle', by_role: 'client', created_at: at(addDays(today, -12), 22), updated_at: at(addDays(today, -11), 8),
      thread: [{ by: 'Jordan Lee', role: 'team', text: 'Done, all 12 are off.', at: at(addDays(today, -11), 8) }] },
    { id: 'rq_s7', act_id: HP, brand: 'Harbor & Pine', kind: 'approval', what: 'link', title: 'Gift guide landing page', body: 'The page for the gifting ads.', link: 'https://example.com/gift-guide', status: 'open', by: 'Casey Brooks', by_role: 'team', created_at: at(addDays(today, -2), 17), updated_at: at(addDays(today, -2), 17), thread: [] },
    { id: 'rq_s8', act_id: HP, brand: 'Harbor & Pine', kind: 'request', title: 'Can we test a video with the new necklace?', body: 'Jamie has a phone clip of the gold necklace. Worth an ad?', status: 'open', by: 'Jamie Fox', by_role: 'client', created_at: at(addDays(today, -1), 11), updated_at: at(addDays(today, -1), 11), thread: [] },
    { id: 'rq_s9', act_id: SS, brand: 'Summit Sticks', kind: 'ask', title: 'Confirm the holiday stick price', body: 'Is it $149 or $139 for the gifting ads?', status: 'open', by: 'Alex Morgan', by_role: 'team', created_at: at(addDays(today, -1), 18), updated_at: at(addDays(today, -1), 18), thread: [] },
  ];
}

/** One brand's answer, shaped like the worker's. */
export function sampleRequests(act, today) {
  const items = all(today).filter(i => i.act_id === act);
  return { items, waiting_client: items.filter(i => (i.kind === 'approval' || i.kind === 'ask') && i.status === 'open').length,
    waiting_team: items.filter(i => (i.kind === 'request' && i.status === 'open') || (i.kind === 'approval' && i.status === 'changes')).length, sample: true };
}
