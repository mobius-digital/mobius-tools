/* look.js: the v7 switch. The address flag wins, then the saved pick, and v6 is the default for everyone. */
import assert from 'node:assert/strict';
import { lookFrom } from '../look.js';

assert.equal(lookFrom(null, null), 'v6', 'nobody switched: v6');
assert.equal(lookFrom(null, 'v7'), 'v7', 'a saved pick');
assert.equal(lookFrom('1', null), 'v7', '?v7=1 turns it on');
assert.equal(lookFrom('0', 'v7'), 'v6', '?v7=0 turns it off over a saved pick');
assert.equal(lookFrom('yes', null), 'v6', 'any other flag is ignored');
assert.equal(lookFrom(null, 'v8'), 'v6', 'an unknown saved pick is v6');
/* audit 12-06: a client login and See as client get the new look always, even over ?v7=0 or a saved v6 */
assert.equal(lookFrom(null, null, true), 'v7', 'a client: the new look');
assert.equal(lookFrom('0', 'v6', true), 'v7', 'a client: no way back to the old look');
assert.equal(lookFrom(null, null, false), 'v6', 'the team keeps their own pick');
console.log('look ok');
