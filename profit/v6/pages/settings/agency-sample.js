/* Agency settings in the sample world: the routes agency7.js reads, answered with made-up people and brands (the
   sample brands' ids). No network. agencySample(path) -> the answer, or null for a route it does not know. */

const BRANDS = [
  { id: 'brand_northlake_golf', name: 'Northlake Golf' },
  { id: 'brand_summit_sticks', name: 'Summit Sticks' },
];
const items = ok => [
  { key: 'shopify', name: 'Shopify store', group: 'Data', state: ok ? 'ok' : 'off' },
  { key: 'meta', name: 'Meta ad account', group: 'Ads', state: 'ok' },
  { key: 'google', name: 'Google Ads', group: 'Ads', state: ok ? 'ok' : 'warn' },
  { key: 'klaviyo', name: 'Klaviyo', group: 'Email', state: ok ? 'ok' : 'off' },
];
const ANSWERS = {
  '/api/integrations': {
    as_of: '2026-12-06T15:00:00Z',
    agency: [
      { key: 'meta', name: 'Meta business', group: 'Ads', state: 'ok', note: 'Every ad account reachable. Read and manage access.', used_by: 'Meta pages and budget changes' },
      { key: 'tw', name: 'Triple Whale', group: 'Data', state: 'ok', note: 'Key works. Sales credited up to yesterday on every shop.', used_by: 'every sale, ROAS and MER' },
      { key: 'slack', name: 'Slack', group: 'Messages', state: 'ok', note: 'Bot in every brand channel.', used_by: 'alerts, drafts and client dailies' },
      { key: 'tiktok', name: 'TikTok app', group: 'Ads', state: 'warn', note: 'Connected, but one advertiser has not answered for 3 days.', fix: 'Check the agency still has access to the advertiser in TikTok Ads Manager.', used_by: 'TikTok pages' },
    ],
    brands: BRANDS.map((b, i) => ({ ...b, items: items(i === 0) })),
  },
  '/api/team': {
    domain: 'example.com', you: 'pat@example.com', owner: 'pat@example.com', can_set_brands: true,
    members: [
      { email: 'pat@example.com', role: 'admin', guest: false, brands: [] },
      { email: 'sam@example.com', role: 'admin', guest: false, brands: [] },
      { email: 'riley@example.com', role: 'viewer', guest: true, brands: ['brand_northlake_golf'] },
    ],
  },
  '/api/clients?act=all': {
    clients: [{ email: 'owner@example.com', name: 'Jordan', brands: [{ id: 'brand_northlake_golf', name: 'Northlake Golf' }], last_seen: '2026-12-04T15:00:00Z' }],
  },
  '/api/ask/settings': { model: 'smart', instructions: 'Short answers. Say the number first.' },
  '/api/ask/findings': { brief: 'We run paid ads and creative for golf brands. We judge every brand on MER first.' },
  '/api/ask/usage?days=30': { answers: 214, cost: 18.4 },
  '/api/settings': { slackSendWho: 'owner', briefClientStyle: 'short', morningCard: true, todayPost: true, actionRemind: true, movedPost: true, morningHour: 8, features: { creatorProgram: true, socialPosting: false } },
};
export function agencySample(path) {
  const j = ANSWERS[path];
  return j ? JSON.parse(JSON.stringify(j)) : null;
}
