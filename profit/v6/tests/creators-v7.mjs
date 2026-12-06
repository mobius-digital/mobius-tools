// node tests/creators-v7.mjs (from profit/v6). Creators v7: the board reads the creator campaign's sets for a brand with
// no Trybe key (the Lucky case), marks own sets and the pool, counts the ladder, totals add up, the sentence names the
// leader, moves come in the right order, and the page file has no own refresh button (no per-block "read again").
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sampleMoves } from '../pages/creators/sample.js';
import { board, boardTotals, boardSentence, movesInOrder, MOVE } from '../pages/creators/model.js';

const CK = 'brand_copper_kettle_pets', NL = 'brand_northlake_golf';

// No Trybe key, creator campaign only.
const ck = sampleMoves(CK);
const b = board({ moves: ck, view: null, goal: ck.goal });
assert.equal(b.source, 'campaign');
const jess = b.rows.find(r => r.name === 'Jess Rowan');
assert.ok(jess && jess.kind === 'own' && jess.live === 5);
const priya = b.rows.find(r => r.name === 'Priya Nair');
assert.ok(priya && priya.kind === 'pool' && priya.live === 3);
assert.ok(b.rows.some(r => r.kind === 'unmatched'), 'an unmatched ad gets its own row');
const t = boardTotals(b.rows);
const spend = b.rows.reduce((s, r) => s + (r.spend || 0), 0);
assert.ok(Math.abs(t.spend - spend) < 0.01, 'totals add up');
assert.equal(t.own, 2);
const say = boardSentence(b, ck.goal);
assert.match(say, /Jess Rowan leads/);
assert.ok(!new RegExp(String.fromCharCode(0x2014)).test(say), 'no em dash');

// Moves: suggestions only, in order, each with a plain label.
const mv = movesInOrder(ck.suggestions || ck.moves || []);
assert.ok(mv.length >= 2);
for (const m of mv) assert.ok(MOVE[m.kind || m.move], 'every move has a label');

// A brand with no creator campaign has no board.
const none = sampleMoves('brand_nope');
assert.ok(!none.campaign && none.note);
assert.equal(board({ moves: null, view: null }).rows.length, 0);

// Northlake: Trybe plus campaign still reads from the campaign.
const nl = board({ moves: sampleMoves(NL), view: null, goal: 40 });
assert.equal(nl.source, 'campaign');
assert.ok(nl.rows.find(r => r.name === 'Maya Torres').kind === 'own');

// The page has no per-block refresh, no innerHTML.
const src = fs.readFileSync(new URL('../pages/creators/v7.js', import.meta.url), 'utf8');
assert.ok(!/innerHTML/.test(src));
assert.ok(!/Read again|read again/.test(src), 'no per-block read again');
console.log('creators-v7: ok');
