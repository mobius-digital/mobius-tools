/* Buying check-in: the Launching and Creative sections (GET /api/buying-checkin?act=&part=launch) and their two
   writes (POST /api/buying-checkin/launch, /brief). Stub: the shapes are in docs/handoffs/buying-page-contract.md. */
export async function buildLaunch(env, d, act, { fresh = false } = {}) {
  return { part: 'launch', act_id: act, line: '', days: [], rows: [], creative: { winners: [], fresh: [] }, errors: [] };
}
export async function handleLaunchPost(env, d, path, b, { who, at } = {}) {
  return { status: 501, body: { error: 'Not built yet.' } };
}
