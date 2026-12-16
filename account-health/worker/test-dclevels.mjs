/* Posting levels (src/dclevels.js): the rules Cole's Party Patch plan set (2026-12-01). */
import assert from 'node:assert/strict';
import { levelFor, nextLevel, boostDays, memberCounts, nudgeDue, levelUpText, levelDownText, nudgeText, isBoostPost, crossDue, crossText, affSets, isAffiliate } from './src/dclevels.js';
import { welcomeText } from './src/trybe.js';

const T = '2026-12-08';
let n = 0; const ok = (name, fn) => { fn(); n++; };

ok('levels by posting, not sales', () => {
  assert.equal(levelFor({ posts30: 0, live: 0 }), 'new');
  assert.equal(levelFor({ posts30: 2, live: 5 }), 'new');
  assert.equal(levelFor({ posts30: 3, live: 2 }), 'active');
  assert.equal(levelFor({ posts30: 3, live: 3 }), 'featured');
});
ok('up at once, down one step a week at most', () => {
  assert.equal(nextLevel('new', 'featured', '2026-12-07', T), 'featured');
  assert.equal(nextLevel('featured', 'new', '2026-12-05', T), 'featured');       // changed 3 days ago: hold
  assert.equal(nextLevel('featured', 'new', '2026-11-30', T), 'active');         // a week on: one step
  assert.equal(nextLevel('active', 'new', null, T), 'new');
  assert.equal(nextLevel('active', 'active', '2026-12-01', T), 'active');
  assert.equal(nextLevel(undefined, 'new', null, T), 'new');
});
ok('a boost post is a person with a link', () => {
  const msgs = [
    { author: { id: '1' }, content: 'my post https://www.tiktok.com/@a/video/1', timestamp: '2026-12-07T10:00:00Z' },
    { author: { id: '1' }, content: 'thanks!', timestamp: '2026-12-07T11:00:00Z' },
    { author: { id: '2', bot: true }, content: 'https://x.com', timestamp: '2026-12-07T11:00:00Z' },
    { author: { id: '3' }, webhook_id: '9', content: 'https://x.com', timestamp: '2026-12-07T11:00:00Z' },
    { author: { id: '1' }, content: 'https://instagram.com/p/2', timestamp: '2026-11-01T11:00:00Z' },
  ];
  const m = boostDays(msgs);
  assert.deepEqual(m.get('1'), ['2026-12-07', '2026-11-01']);
  assert.equal(m.has('2'), false); assert.equal(m.has('3'), false);
  assert.equal(isBoostPost({ author: { id: '4' }, content: 'no link' }), false);
});
ok('counts: Trybe uploads plus boost posts in 30 days', () => {
  const c = memberCounts({ subDays: ['2026-12-01T00:00:00Z', '2026-10-01T00:00:00Z'], boost: ['2026-12-07', '2026-11-20'], live: 1 }, T);
  assert.equal(c.posts30, 3); assert.equal(c.ever, 4); assert.equal(c.last, '2026-12-07'); assert.equal(c.live, 1);
});
ok('nudges: day 3 and day 14, once each, only before a first post', () => {
  const none = { ever: 0 };
  assert.equal(nudgeDue({ joined_at: '2026-12-06T00:00:00Z' }, none, T), null);
  assert.equal(nudgeDue({ joined_at: '2026-12-05T00:00:00Z' }, none, T), 'day3');
  assert.equal(nudgeDue({ joined_at: '2026-12-05T00:00:00Z', nudged_at: T }, none, T), null);
  assert.equal(nudgeDue({ joined_at: '2026-11-24T00:00:00Z' }, none, T), 'day14');
  assert.equal(nudgeDue({ joined_at: '2026-11-24T00:00:00Z', nudged14_at: '2026-12-01' }, none, T), null);
  assert.equal(nudgeDue({ joined_at: '2026-11-24T00:00:00Z' }, { ever: 1 }, T), null);
  assert.equal(nudgeDue({ joined_at: '2026-11-24T00:00:00Z', level: 'active' }, none, T), null);
});
ok('the words: no dashes, no dollars, channel links', () => {
  const ch = { 'this-week': '11', 'feedback-before-upload': '12', questions: '13' };
  for (const t of [levelUpText('active', '<@1>', ch), levelUpText('featured', '<@1>', ch), levelDownText('Amy', 'new', ch), nudgeText('day3', 'Amy', 'Party Patch', ch), nudgeText('day14', 'Amy', 'Party Patch', ch)]) {
    assert.ok(!/[—–]/.test(t), t); assert.ok(!/\$\d/.test(t), t);
  }
  assert.ok(nudgeText('day3', 'Amy', 'Party Patch', ch).includes('<#11>'));
});
ok('welcome sends a levels server to #get-set-up', () => {
  const ch = { 'get-set-up': '5', 'this-week': '6', questions: '7' };
  assert.ok(welcomeText(['<@1>'], 's', ch, true).includes('<#5>'));
  assert.ok(!welcomeText(['<@1>'], 's', ch, false).includes('<#5>'));
});
ok('cross prompts: once, a week in, the right side, never without knowing', () => {
  const links = { affiliate: 'https://pp.goaffpro.com/create-account', trybe: 'https://jointrybe.com/x' };
  const affs = affSets([{ email: 'lucy@x.com', name: 'Lucy F' }, { first_name: 'Dan', last_name: 'Brown', email: 'd@b.com' }]);
  const tr = { creator_id: 'c1', name: 'Sam Smith', joined_at: '2026-12-01T10:00:00Z' };
  assert.equal(crossDue(tr, T, links, affs), 'affiliate');
  assert.equal(crossDue({ ...tr, joined_at: '2026-12-05T10:00:00Z' }, T, links, affs), null);       // under a week
  assert.equal(crossDue({ ...tr, crossed_at: '2026-12-08' }, T, links, affs), null);               // once
  assert.equal(crossDue({ ...tr, name: 'Dan Brown' }, T, links, affs), null);                      // already an affiliate, by name
  assert.equal(crossDue({ ...tr, email: 'LUCY@x.com' }, T, links, affs), null);                    // by email
  assert.equal(crossDue(tr, T, links, null), null);                                                // GoAffPro not read: unknown
  assert.equal(crossDue(tr, T, { ...links, affiliate: '' }, affs), null);                          // no link
  const gap = { creator_id: 'gap_9', source: 'goaffpro', name: 'Ana', joined_at: '2026-11-01T00:00:00Z' };
  assert.equal(crossDue(gap, T, links, null), 'trybe');
  assert.equal(crossDue(gap, T, { ...links, trybe: '' }, affs), null);
  assert.equal(isAffiliate({ name: 'Lucy' }, affSets([{ name: 'Lucy' }])), false);                  // one word never matches
  for (const k of ['affiliate', 'trybe']) { const t = crossText(k, 'Sam', 'Party Patch', links, { questions: '5' }); assert.ok(t.includes(links[k])); assert.ok(!/[—–]|\$\d/.test(t)); assert.ok(t.length < 2000); }
});
console.log(`dclevels: ${n} passed`);

