/* classify() table, and KEEP_KEYS the same in all three places (worker, pixel, theme embed), and the track schema
 * file the same as the worker's own DDL.   node test-tags.mjs   (from track/worker) */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classify, KEEP_KEYS, keepOnly, platformOf } from './src/tags.js';
import { TRACK_DDL } from './src/store.js';

let n = 0; const ok = (name, fn) => { fn(); n++; console.log('PASS ', name); };

ok('classify: lc_adid, tw_adid alias, digits in utm_content, bare fbclid, gclid alone, email, sms, direct', () => {
  const lc = classify({ lc_src: 'meta', lc_adid: '120200000000001', lc_asid: '120200000000002', lc_cid: '120200000000003', fbclid: 'IwAR1' });
  assert.deepEqual(lc, { channel: 'paid', platform: 'meta', campaign_id: '120200000000003', adset_id: '120200000000002', ad_id: '120200000000001', click_id_type: 'fbclid', click_id: 'IwAR1' });
  const tw = classify({ utm_source: 'facebook', tw_source: 'fb', tw_adid: '120200000000009', fbclid: 'IwAR2' });
  assert.equal(tw.ad_id, '120200000000009'); assert.equal(tw.channel, 'paid'); assert.equal(tw.platform, 'meta');
  const dig = classify({ utm_source: 'facebook', utm_medium: 'paid', utm_content: '120200000000011' });
  assert.equal(dig.ad_id, '120200000000011'); assert.equal(dig.channel, 'paid'); assert.equal(dig.platform, 'meta');
  const name = classify({ utm_source: 'facebook', utm_medium: 'paid', utm_content: 'Carver video 3' });
  assert.equal(name.ad_id, null, 'an ad name is not an id'); assert.equal(name.channel, 'paid');
  const notPaid = classify({ utm_source: 'newsletter', utm_content: '123456789' });
  assert.equal(notPaid.ad_id, null, 'digits from an unpaid source are not an ad id');
  const fb = classify({ fbclid: 'IwAR3' }, 'l.facebook.com');
  assert.equal(fb.channel, 'organic_social'); assert.equal(fb.ad_id, null); assert.equal(fb.platform, 'meta');
  const g = classify({ gclid: 'Cj0K' });
  assert.equal(g.channel, 'paid'); assert.equal(g.platform, 'google'); assert.equal(g.click_id_type, 'gclid');
  assert.equal(classify({ wbraid: 'x' }).platform, 'google');
  assert.equal(classify({ ttclid: 't' }).platform, 'tiktok');
  assert.equal(classify({ msclkid: 'm', utm_medium: 'cpc' }).channel, 'paid');
  assert.equal(classify({ utm_source: 'klaviyo', utm_medium: 'email' }).channel, 'email');
  assert.equal(classify({ utm_source: 'attentive', utm_medium: 'sms' }).channel, 'sms');
  assert.equal(classify({}, 'www.google.com').channel, 'organic_search');
  assert.equal(classify({}, 'www.instagram.com').channel, 'organic_social');
  assert.equal(classify({}, 'golfblog.example').channel, 'referral');
  assert.equal(classify({}).channel, 'direct');
  assert.equal(platformOf('Instagram'), 'meta'); assert.equal(platformOf(''), null);
  assert.equal(platformOf('{{site_source_name}}'), null); assert.equal(platformOf('direct'), null);
});
ok('KEEP_KEYS: the worker, the pixel and the theme embed carry the same list, in the same order', () => {
  const pixel = readFileSync(new URL('../../profit/extensions/locus-pixel/src/core.js', import.meta.url), 'utf8');
  const embed = readFileSync(new URL('../../profit/extensions/locus-embed/assets/locus-embed.js', import.meta.url), 'utf8');
  const listOf = (src, re) => { const m = src.match(re); assert.ok(m, 'list found'); return [...m[1].matchAll(/'([a-z_]+)'/g)].map(x => x[1]); };
  assert.deepEqual(listOf(pixel, /export const KEEP_KEYS = \[([^\]]+)\]/), KEEP_KEYS);
  assert.deepEqual(listOf(embed, /var K=\[([^\]]+)\]/), KEEP_KEYS);
  assert.deepEqual(Object.keys(keepOnly({ utm_source: 'a', _kx: 'secret', email: 'x@y.z', gclid: 'g' })), ['utm_source', 'gclid']);
});
ok('schema.sql holds exactly the statements the worker creates', () => {
  const norm = s => s.replace(/\s+/g, ' ').replace(/\( /g, '(').replace(/ \)/g, ')').trim();
  const file = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8').split('\n').filter(l => !l.trim().startsWith('--')).join('\n')
    .split(';').map(norm).filter(Boolean);
  assert.deepEqual(file, TRACK_DDL.map(norm));
});
ok('review 1: wrangler.toml keeps our own logs but switches invocation logs (request metadata per hit) off', () => {
  const toml = readFileSync(new URL('./wrangler.toml', import.meta.url), 'utf8');
  assert.match(toml, /^\[observability\]\s*\nenabled = true$/m);
  assert.match(toml, /^\[observability\.logs\]\s*\nenabled = true\ninvocation_logs = false$/m);
});
console.log(`\n${n}/4 passed`);
if (n !== 4) process.exit(1);
