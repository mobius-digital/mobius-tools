/* Clients, sample world only: client logins, setup progress and asks for the sample brands. Every name is
   invented and every email is at example.com. Dates follow the sample clock. */

const d0 = s => new Date(s + 'T12:00:00Z');
const addDays = (s, n) => { const d = d0(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const at = (d, h = 15) => d + 'T' + String(h).padStart(2, '0') + ':00:00Z';
const B = (id, name) => ({ id, name });
const NL = B('brand_northlake_golf', 'Northlake Golf'), HP = B('brand_harbor_and_pine', 'Harbor & Pine'), TA = B('brand_tallgrass_apparel', 'Tallgrass Apparel'),
  CK = B('brand_copper_kettle_pets', 'Copper Kettle Pets'), SS = B('brand_summit_sticks', 'Summit Sticks'), BP = B('brand_brightside_patch', 'Brightside Patch');

/** The answers of /api/clients, /api/onboard/list and /api/requests (asks only; Approvals reads its own). */
export function sampleClients(today) {
  return {
    status: { brand_fairway_supply: 'paused' },
    clients: { clients: [
      { email: 'pat@example.com', name: 'Pat Doyle', brands: [NL, TA], invited_at: at(addDays(today, -50)), last_sign_in: at(addDays(today, -4)), last_seen: at(today, 14) },
      { email: 'jamie@example.com', name: 'Jamie Fox', brands: [HP], invited_at: at(addDays(today, -48)), last_sign_in: at(addDays(today, -1)), last_seen: at(addDays(today, -1), 18) },
      { email: 'orders@example.com', name: null, brands: [NL], invited_at: at(addDays(today, -29)), last_sign_in: null, last_seen: null },
      { email: 'morgan@example.com', name: 'Morgan Ellis', brands: [SS], invited_at: at(addDays(today, -32)), last_sign_in: at(addDays(today, -19)), last_seen: at(addDays(today, -12)) },
      { email: 'casey@example.com', name: 'Casey Ward', brands: [CK], invited_at: at(addDays(today, -20)), last_sign_in: at(addDays(today, -6)), last_seen: at(addDays(today, -6)) },
    ] },
    onboard: { clients: [
      { act: BP.id, slug: 'brightside-patch', name: BP.name, contact: 'Riley Park', sent_at: at(addDays(today, -5)), days: 5, finished_at: null,
        sign_pay: { used: true, signed: true, paid: false }, connect: { done: 2, total: 4 }, brief: { answered: 6, total: 10 }, assets: { linked: false }, waiting_on: 'client' },
    ] },
    requests: { items: [
      { id: 'rq_s1', act_id: NL.id, brand: NL.name, kind: 'request', status: 'open', title: 'New gift guide photos for the holiday ads', by: 'Pat Doyle', by_role: 'client', created_at: at(addDays(today, -3)) },
      { id: 'rq_s2', act_id: SS.id, brand: SS.name, kind: 'approval', status: 'changes', title: 'Hockey stick statics, round 2', by: 'Morgan Ellis', by_role: 'client', created_at: at(addDays(today, -1), 19) },
      { id: 'rq_s3', act_id: CK.id, brand: CK.name, kind: 'ask', status: 'open', title: 'December budget and goal', by: 'Sam Rivera', by_role: 'team', created_at: at(addDays(today, -2)) },
      { id: 'rq_s4', act_id: HP.id, brand: HP.name, kind: 'approval', status: 'open', title: 'Holiday email banners', by: 'Avery Stone', by_role: 'team', created_at: at(addDays(today, -1)) },
      { id: 'rq_s5', act_id: TA.id, brand: TA.name, kind: 'request', status: 'done', title: 'Pause the jacket ads', by: 'Pat Doyle', by_role: 'client', created_at: at(addDays(today, -6)), decided_at: at(addDays(today, -5)) },
    ], waiting_team: 2, waiting_client: 2 },
  };
}
