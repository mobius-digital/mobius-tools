// node tests/clientposts.mjs (from profit/v6). The Client posts card's read-back sentence and next send dates.
import assert from 'node:assert/strict';
import { ok, done } from './_fixtures.mjs';
const { postsWords, nextWeekly, nextMonthly } = await import('../pages/settings/v7.js');

await ok('the sentence names every post that is on, in plain words', () => {
  assert.equal(postsWords({ daily: true, weekly: true, monthly: false, day: 1 }), 'What goes out: the daily every morning and the weekly on Mondays.');
  assert.equal(postsWords({ daily: true, weekly: true, monthly: true, day: 3 }), 'What goes out: the daily every morning, the weekly on Wednesdays and the monthly on the 1st.');
  assert.equal(postsWords({ daily: false, weekly: false, monthly: true, day: 1 }), 'What goes out: the monthly on the 1st.');
  assert.equal(postsWords({ daily: false, weekly: false, monthly: false, day: 1 }), 'Nothing goes to the client channel.');
});
await ok('next weekly is the next picked weekday after today, never today; next monthly is the 1st', () => {
  const tue = new Date(2026, 11, 15); // Tue Dec 15 2026
  assert.equal(nextWeekly(1, tue), 'Mon,\u00a0Dec\u00a021');
  assert.equal(nextWeekly(2, tue), 'Tue,\u00a0Dec\u00a022');
  assert.equal(nextWeekly(3, tue), 'Wed,\u00a0Dec\u00a016');
  assert.equal(nextMonthly(tue), 'Fri,\u00a0Jan\u00a01');
});
done('clientposts');
