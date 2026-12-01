/**
 * The nightly notes run's door to Locus (notes.js). The 9pm job on the worker builds "Tonight's notes" and DMs Cole;
 * the scheduled Claude task on Cole's machine then runs this script to write the fix brief to disk, and again to
 * mark the notes Fixing (with the PR link) or Fixed (after the merge is live). It talks to Locus through the Locus
 * MCP endpoint with the token Claude Code already has (~/.claude.json, mcpServers.locus), so no new secret.
 *
 *   node scripts/notes-night.mjs brief  [--day YYYY-MM-DD] [--out <folder>] [--build]   writes <out>/<day>/brief.md + shots/
 *   node scripts/notes-night.mjs brief  --night <night.json> [--out <folder>]           same, from a saved night (tests)
 *   node scripts/notes-night.mjs fixing --day YYYY-MM-DD --pr <url> [--ids a,b]          marks notes Fixing (the fixed asks;
 *                                                                                     their same-as notes come along)
 *   node scripts/notes-night.mjs fixed  --pr <url>                                       marks that PR's notes Fixed
 *   node scripts/notes-night.mjs status --day YYYY-MM-DD                                 prints the night as JSON
 *
 * Default --out: %LOCALAPPDATA%/mobius-notes-nights (outside every repo: briefs hold client words and pictures).
 * Prints one JSON line with what it did. Never merges, deploys or messages anyone.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const cmd = args[0];
const opt = k => { const i = args.indexOf('--' + k); return i > 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : null; };
const centralDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const OUT = opt('out') || path.join(process.env.LOCALAPPDATA || os.homedir(), 'mobius-notes-nights');

function locusConfig() {
  const j = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.claude.json'), 'utf8'));
  let found = null;
  const walk = o => { if (!o || typeof o !== 'object' || found) return; for (const [k, v] of Object.entries(o)) { if (k === 'locus' && v && v.url) { found = v; return; } walk(v); } };
  walk(j);
  if (!found) throw new Error('No locus MCP server in ~/.claude.json');
  return { url: found.url, auth: (found.headers || {}).Authorization };
}
let rpcId = 0;
async function tool(name, input) {
  const { url, auth } = locusConfig();
  const res = await fetch(url, { method: 'POST', headers: { Authorization: auth, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'User-Agent': 'Locus notes night (Claude Code)' },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method: 'tools/call', params: { name, arguments: input } }) });
  const j = await res.json();
  if (j.error) throw new Error(j.error.message || JSON.stringify(j.error));
  const text = (j.result && j.result.content || []).map(c => c.text || '').join('');
  let out; try { out = JSON.parse(text); } catch { out = { text }; }
  if (out && out.error) throw new Error(out.error);
  return out;
}
const get = (p, query) => tool('locus_get', { path: p, query });
const post = (p, body, why) => tool('locus_post', { path: p, body, why });

async function brief() {
  let night;
  if (opt('night')) night = JSON.parse(fs.readFileSync(opt('night'), 'utf8'));
  else {
    const day = opt('day') || centralDay();
    night = opt('build') ? (await post('/api/notes/night', { day }, 'Build tonight\'s notes')).night : (await get('/api/notes/night', { day })).night;
    if (!night) return { ok: true, day, count: 0, note: 'No list for that night yet (the 9pm job has not run, or the route is not deployed).' };
  }
  const dir = path.join(OUT, night.day);
  fs.mkdirSync(path.join(dir, 'shots'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'brief.md'), night.brief_md || '');
  fs.writeFileSync(path.join(dir, 'night.json'), JSON.stringify(night, null, 1));
  const ids = [...new Set((night.groups || []).flatMap(g => g.items.flatMap(i => i.shots || [])))];
  let saved = 0, missing = 0;
  if (!opt('night')) for (const id of ids) {
    try {
      const s = await get('/api/notes/shot', { id });
      const m = String(s.data || '').match(/^data:image\/(\w+);base64,(.+)$/);
      if (!m) { missing++; continue; }
      fs.writeFileSync(path.join(dir, 'shots', id + '.jpg'), Buffer.from(m[2], 'base64'));
      saved++;
    } catch { missing++; }
  } else missing = ids.length;
  return { ok: true, day: night.day, count: night.count, asks: (night.groups || []).reduce((n, g) => n + g.items.length, 0), brief: path.join(dir, 'brief.md'), shots: saved, shots_missing: missing, pr_url: night.pr_url || null };
}

async function main() {
  if (cmd === 'brief') return brief();
  if (cmd === 'fixing') return post('/api/notes/fixing', { day: opt('day'), pr_url: opt('pr'), ...(opt('ids') ? { ids: String(opt('ids')).split(',').filter(Boolean) } : {}) }, 'Nightly fix run opened its PR');
  if (cmd === 'fixed') return post('/api/notes/fixed', { pr_url: opt('pr') }, 'The nightly PR is merged and live');
  if (cmd === 'status') return get('/api/notes/night', { day: opt('day') || centralDay() });
  throw new Error('Say brief, fixing, fixed or status.');
}
main().then(r => console.log(JSON.stringify(r)), e => { console.log(JSON.stringify({ ok: false, error: e.message })); process.exitCode = 1; });
