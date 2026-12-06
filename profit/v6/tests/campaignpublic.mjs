// node tests/campaignpublic.mjs (from profit/v6). The client's campaign page (campaign.html + pages/campaign/public.js):
// only ACTIVE ads in ACTIVE ad groups print; ad names and ids never print; the budget is the campaign's (CBO) or the
// sum of the live groups (ABO); an end at midnight reads as the day before; ads group by landing page; the read asks
// the one public route with copy=1; a bad link, a 404 and a busy Meta are plain gates; no banned imports.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ok, done } from './_fixtures.mjs';
import { campaignView, loadCampaign, lastDay, pageLabel, groupName, sampleAnswer, BAD_LINK, BUSY, NET_ERROR } from '../pages/campaign/public.js';
import { ApiError } from '../data.js';

const qs = s => new URLSearchParams(s);

await ok('only live ads in live groups print, with no ad names or ids; budget, end and counts', () => {
  const v = campaignView(sampleAnswer(), { brand: 'Northlake Golf' });
  assert.equal(v.state, 'ok');
  assert.equal(v.title, 'Holiday 2026');
  assert.equal(v.budget, '$180', 'ABO: the sum of the live groups, the paused group left out');
  assert.equal(v.budgetNote, 'Each group has its own budget');
  assert.equal(v.ends, 'December 17', 'Meta ends at midnight Dec 18: runs through Dec 17');
  assert.equal(v.groupsCount, 2); assert.equal(v.liveCount, 3);
  assert.deepEqual(v.groups.map(g => [g.title, g.offer, g.budget, g.live]), [['Gift guide', 'Order by Dec 17', '$120', 2], ['Stocking stuffers', 'Any 2 for $40', '$60', 1]]);
  const s = JSON.stringify(v);
  for (const secret of ['Paused one', '01 Putter for him', '03 Old cut', 'Old test', '3000003']) assert.ok(!s.includes(secret), 'printed: ' + secret);
  assert.deepEqual(v.groups[0].pages.map(p => [p.label, p.ads.length]), [['example.com/pages/gifts-for-him', 1], ['example.com/pages/gifts-for-her', 1]]);
});

await ok('a CBO campaign reads its own budget; nothing live is the none state', () => {
  const a = sampleAnswer(); a.campaigns[0].budget = 250;
  const v = campaignView(a);
  assert.equal(v.budget, '$250'); assert.equal(v.budgetNote, 'Meta moves it between the groups');
  const off = sampleAnswer(); off.campaigns[0].ads.forEach(x => { x.status = 'PAUSED'; });
  assert.equal(campaignView(off).state, 'none');
  assert.equal(campaignView({ campaigns: [] }).state, 'none');
  assert.equal(campaignView(null).state, 'none');
});

await ok('helpers: last day, landing page label, group name', () => {
  assert.equal(lastDay('2026-12-18T00:00:00-0500'), '2026-12-17');
  assert.equal(lastDay('2026-12-17T23:59:00-0500'), '2026-12-17');
  assert.equal(lastDay(null), null);
  assert.equal(pageLabel('https://www.example.com/pages/his-and-hers/?utm_source=x'), 'example.com/pages/his-and-hers');
  assert.equal(pageLabel('javascript:alert(1)'), null);
  assert.deepEqual(groupName('His & Hers | 15% off the pair | his-and-hers'), { title: 'His & Hers', offer: '15% off the pair' });
  assert.deepEqual(groupName('Broad | gifts-for-her + gifts-for-him'), { title: 'Broad', offer: null });
});

await ok('only https pictures and http(s) links reach the page', () => {
  const a = sampleAnswer();
  a.campaigns[0].ads[0].thumb = 'javascript:alert(1)'; a.campaigns[0].ads[1].thumb = 'https://example.com/a.webp';
  a.campaigns[0].ads[3].link = 'javascript:alert(1)';
  const v = campaignView(a);
  const ads = v.groups.flatMap(g => g.pages.flatMap(p => p.ads));
  assert.ok(ads.every(x => x.img === null || x.img.startsWith('https://')));
  const stock = v.groups[1].pages[0];
  assert.equal(stock.href, null); assert.equal(stock.label, 'No landing page set');
});

await ok('the read: one public route with copy=1; bad link, 404, busy and network are plain gates', async () => {
  let asked;
  const tok = '0123456789abcdef0123', cid = '1000001';
  const got = await loadCampaign(qs(`t=${tok}&c=${cid}`), { reader: async (p, o) => { asked = [p, o.worker]; return { brand: 'Northlake Golf', campaigns: [] }; } });
  assert.deepEqual(asked, [`/api/season-meta/${tok}?c=${cid}&copy=1`, 'ah']);
  assert.equal(got.brand, 'Northlake Golf');
  assert.equal((await loadCampaign(qs('t=nope&c=' + cid))).gate.text, BAD_LINK);
  assert.equal((await loadCampaign(qs('t=' + tok + '&c=abc'))).gate.text, BAD_LINK);
  const fail = e => loadCampaign(qs(`t=${tok}&c=${cid}`), { reader: async () => { throw e; } });
  assert.equal((await fail(new ApiError('x', 404))).gate.text, BAD_LINK);
  assert.equal((await fail(new ApiError('x', 502))).gate.text, BUSY);
  assert.equal((await fail(new Error('offline'))).gate.text, NET_ERROR);
});

await ok('public.js and campaign.html import none of the banned modules', () => {
  const BANNED = ['session.js', 'router.js', 'shell.js', 'write.js', 'kit/blocks.js'];
  for (const f of ['../pages/campaign/public.js', '../campaign.html']) {
    const src = fs.readFileSync(new URL(f, import.meta.url), 'utf8');
    const imports = [...src.matchAll(/import\s[^;]*?from\s+'([^']+)'/g)].map(m => m[1]);
    for (const b of BANNED) assert.ok(!imports.some(i => i.endsWith('/' + b) || i === './' + b), `${f} imports ${b}`);
    assert.ok(!/innerHTML/.test(src), f + ' uses no innerHTML');
  }
});

done('campaignpublic');
