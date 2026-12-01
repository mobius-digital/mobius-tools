/* Own tracking PR 4: the Triple Whale attribution sync keeps Locus's own lc: model rows.
 * worker.js does not import under node, so its delete, MIN and freshness SQL live in src/twattrsql.js; this runs that
 * exact text over node:sqlite and checks worker.js and integrations.js use it (no unfiltered DELETE left behind).
 *   node test-twattrsql.mjs   (from account-health/worker) */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { TW_ATTR_DELETE, TW_TOUCH_DELETE, TW_TOUCH_MIN } from './src/twattrsql.js';

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('PASS ', name); };
const named = sql => sql.replace(/\?(\d+)/g, (_, i) => ':p' + i);
const run = (db, sql, ...a) => db.prepare(named(sql)).run(Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v])));

function setup() {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE tw_ad_attr (act_id TEXT NOT NULL, ad_id TEXT NOT NULL, date TEXT NOT NULL, model TEXT NOT NULL, platform TEXT,
    revenue REAL NOT NULL DEFAULT 0, orders REAL NOT NULL DEFAULT 0, PRIMARY KEY (act_id, ad_id, date, model))`);
  db.exec(`CREATE TABLE tw_order_touch (act_id TEXT NOT NULL, order_id TEXT NOT NULL, date TEXT NOT NULL, model TEXT NOT NULL,
    platform TEXT, ad_id TEXT NOT NULL, weight REAL NOT NULL DEFAULT 1, click_date TEXT, PRIMARY KEY (act_id, order_id, model, ad_id))`);
  const attr = db.prepare('INSERT INTO tw_ad_attr (act_id, ad_id, date, model, platform, revenue, orders) VALUES (?, ?, ?, ?, ?, ?, ?)');
  const touch = db.prepare('INSERT INTO tw_order_touch (act_id, order_id, date, model, platform, ad_id) VALUES (?, ?, ?, ?, ?, ?)');
  for (const d of ['2026-11-20', '2026-11-25', '2026-11-29']) {
    for (const m of ['lastPlatformClick', 'fullFirstClick', 'lc:lastPlatformClick', 'lc:linear@7', 'lc:fullFirstClick@life']) {
      attr.run('brand_a', 'ad1', d, m, 'meta', 100, 1);
      attr.run('brand_b', 'ad1', d, m, 'meta', 100, 1);
      touch.run('brand_a', 'o' + d, d, m, 'meta', 'ad1');
    }
  }
  return db;
}
const count = (db, sql) => db.prepare(sql).get().n;

ok('the nightly delete clears Triple Whale rows in the window and keeps every lc: row', () => {
  const db = setup();
  run(db, TW_ATTR_DELETE, 'brand_a', '2026-11-23', '2026-11-29');
  assert.equal(count(db, `SELECT COUNT(*) n FROM tw_ad_attr WHERE act_id = 'brand_a' AND model NOT LIKE 'lc:%' AND date >= '2026-11-23'`), 0);
  assert.equal(count(db, `SELECT COUNT(*) n FROM tw_ad_attr WHERE act_id = 'brand_a' AND model LIKE 'lc:%'`), 9);
  assert.equal(count(db, `SELECT COUNT(*) n FROM tw_ad_attr WHERE act_id = 'brand_a' AND date = '2026-11-20'`), 5);   // outside the window
  assert.equal(count(db, `SELECT COUNT(*) n FROM tw_ad_attr WHERE act_id = 'brand_b'`), 15);                          // another brand
});

ok('the touch delete does the same on tw_order_touch', () => {
  const db = setup();
  run(db, TW_TOUCH_DELETE, 'brand_a', '2026-11-23', '2026-11-29');
  assert.equal(count(db, `SELECT COUNT(*) n FROM tw_order_touch WHERE model NOT LIKE 'lc:%' AND date >= '2026-11-23'`), 0);
  assert.equal(count(db, `SELECT COUNT(*) n FROM tw_order_touch WHERE model LIKE 'lc:%'`), 9);
});

ok('the touch backfill start reads Triple Whale rows only', () => {
  const db = setup();
  db.prepare(`INSERT INTO tw_order_touch (act_id, order_id, date, model, platform, ad_id) VALUES ('brand_a', 'old', '2026-10-01', 'lc:lastPlatformClick', 'meta', 'ad1')`).run();
  assert.equal(db.prepare(named(TW_TOUCH_MIN)).get({ p1: 'brand_a' }).d, '2026-11-20');
});

ok('worker.js and integrations.js run the filtered SQL (no unfiltered delete, MIN or freshness MAX is left)', () => {
  const src = readFileSync(new URL('./src/worker.js', import.meta.url), 'utf8');
  assert.match(src, /prepare\(TW_ATTR_DELETE\)/);
  assert.match(src, /prepare\(TW_TOUCH_DELETE\)/);
  assert.match(src, /prepare\(TW_TOUCH_MIN\)/);
  assert.doesNotMatch(src, /DELETE FROM tw_ad_attr WHERE/);
  assert.doesNotMatch(src, /DELETE FROM tw_order_touch WHERE/);
  assert.doesNotMatch(src, /MIN\(date\) d FROM tw_order_touch WHERE act_id = \?1`/);
  const integ = readFileSync(new URL('./src/integrations.js', import.meta.url), 'utf8');
  assert.match(integ, /MAX\(date\) AS latest FROM tw_ad_attr WHERE act_id IN \(\$\{IN\}\) AND model NOT LIKE 'lc:%'/);
});

console.log(`\n${n} passed`);
