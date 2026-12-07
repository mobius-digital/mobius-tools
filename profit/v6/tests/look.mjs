/* look.js: the v7 switch. The address flag wins, then the saved pick; the new look (v7) is everyone's default since
   Dec 6 2026, and only an explicit v6 pick ("Old look") or ?v7=0 keeps the old one. */
import assert from 'node:assert/strict';
import { lookFrom } from '../look.js';

assert.equal(lookFrom(null, null), 'v7', 'nobody switched: the new look');
assert.equal(lookFrom(null, 'v6'), 'v6', 'the way back is kept');
assert.equal(lookFrom(null, 'v7'), 'v7', 'a saved pick');
assert.equal(lookFrom('1', 'v6'), 'v7', '?v7=1 turns it on over a saved v6');
assert.equal(lookFrom('0', 'v7'), 'v6', '?v7=0 turns it off over a saved pick');
assert.equal(lookFrom('yes', null), 'v7', 'any other flag is ignored');
assert.equal(lookFrom(null, 'v8'), 'v7', 'an unknown saved pick is the default');
/* audit 12-06: a client login and See as client get the new look always, even over ?v7=0 or a saved v6 */
assert.equal(lookFrom(null, null, true), 'v7', 'a client: the new look');
assert.equal(lookFrom('0', 'v6', true), 'v7', 'a client: no way back to the old look');
console.log('look ok');
