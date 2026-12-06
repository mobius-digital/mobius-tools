/* look.js: the v7 switch. The address flag wins, then the saved pick, and v6 is the default for everyone. */
import assert from 'node:assert/strict';
import { lookFrom } from '../look.js';

assert.equal(lookFrom(null, null), 'v6', 'nobody switched: v6');
assert.equal(lookFrom(null, 'v7'), 'v7', 'a saved pick');
assert.equal(lookFrom('1', null), 'v7', '?v7=1 turns it on');
assert.equal(lookFrom('0', 'v7'), 'v6', '?v7=0 turns it off over a saved pick');
assert.equal(lookFrom('yes', null), 'v6', 'any other flag is ignored');
assert.equal(lookFrom(null, 'v8'), 'v6', 'an unknown saved pick is v6');
console.log('look ok');
