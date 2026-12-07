// node tests/tour-v7.mjs (from profit/v6). The welcome tour (tour.js, 2026-12-07): five steps in order (brand, menu,
// dates, a number, Send a note last); client words for a client; no note step for a view only teammate; phone targets
// the bottom bar and More; it starts only in the new look, never in See as client, never once seen here or on the
// worker, and never when the worker did not answer; seen is saved in this browser; the card stays inside the window;
// "Show the tour again" sits in the profile menu; plain words, no em dashes; reduce motion respected.
import assert from 'node:assert/strict';
const EM = String.fromCharCode(8212), EM_RX = new RegExp(EM);
import fs from 'node:fs';
import { ok, done, useFixtures } from './_fixtures.mjs';
import { settingNow } from '../data.js';
import { tourSteps, shouldStart, cardSpot, phoneEdge, markSeen, TOUR_ID, SEEN_KEY } from '../tour.js';

await ok('the five steps in order, Send a note last and most said', () => {
  const s = tourSteps({ client: false, canNote: true, phone: false });
  assert.deepEqual(s.map(x => x.id), ['brand', 'menu', 'dates', 'number', 'note']);
  const note = s[4];
  assert.equal(note.title, 'Send a note');
  for (const w of ['broken', 'idea', 'question', 'One thing per note', 'picture', '9pm', 'New, Fixing or Fixed', 'reply']) assert.ok(note.text.includes(w), 'note says ' + w);
  assert.ok(s[1].text.includes('Agency pages'), 'the team hears about the agency lines');
  assert.equal(s[4].targets[0], '.rail .v7-note');
});

await ok('a client: client words, no agency line; one brand reads "Your brand"', () => {
  const s = tourSteps({ client: true, canNote: true, phone: false, brands: 1 });
  assert.equal(s[0].title, 'Your brand');
  assert.ok(!s[1].text.includes('Agency'));
  assert.equal(s.length, 5, 'a client can send notes');
  assert.equal(tourSteps({ client: true, brands: 3 })[0].title, 'Pick a brand');
});

await ok('a view only teammate (cannot send notes) gets no note step', () => {
  assert.deepEqual(tourSteps({ canNote: false }).map(x => x.id), ['brand', 'menu', 'dates', 'number']);
});

await ok('phone: the bottom bar, the dates chip, Send a note under More', () => {
  const s = tourSteps({ phone: true });
  assert.equal(s[1].targets[0], '.tabbar');
  assert.ok(s[2].targets[0].includes('.pchip'));
  assert.equal(s[4].targets[0], '.tabbar .tb-i:last-child');
  assert.ok(s[4].text.endsWith('It sits under More.'));
  assert.ok(s[3].text.startsWith('Tap a number'));
});

await ok('plain words: no em dashes, short steps', () => {
  for (const o of [{}, { client: true }, { phone: true }, { client: true, phone: true, brands: 1 }]) {
    for (const st of tourSteps(o)) {
      assert.ok(!EM_RX.test(st.title + st.text), st.id + ' has an em dash');
      assert.ok(st.text.split(/\s+/).length <= 60, st.id + ' is short');
    }
  }
  const src = fs.readFileSync(new URL('../tour.js', import.meta.url), 'utf8');
  assert.ok(!src.includes(EM), 'no em dash in tour.js');
});

await ok('shouldStart: new look only, never in See as client, never once seen, never on a failed read', () => {
  const base = { v7: true, previewing: false, localSeen: false, serverSeen: false, serverOk: true };
  assert.equal(shouldStart(base), true);
  assert.equal(shouldStart({ ...base, v7: false }), false, 'old look');
  assert.equal(shouldStart({ ...base, previewing: true }), false, 'See as client');
  assert.equal(shouldStart({ ...base, localSeen: true }), false, 'seen in this browser');
  assert.equal(shouldStart({ ...base, serverSeen: true }), false, 'seen on another device');
  assert.equal(shouldStart({ ...base, serverOk: false }), false, 'the worker did not answer: next time');
});

await ok('markSeen keeps it in this browser for this login (sample mode sends nothing)', async () => {
  await useFixtures();
  assert.equal(settingNow(SEEN_KEY, null), null);
  await markSeen();
  assert.equal(settingNow(SEEN_KEY, null), TOUR_ID);
});

await ok('cardSpot: below the target, else above, else beside; always inside the window', () => {
  const view = { w: 1280, h: 800 }, card = { w: 340, h: 200 };
  assert.equal(cardSpot({ left: 100, top: 20, right: 300, bottom: 60 }, card, view).side, 'below');
  assert.equal(cardSpot({ left: 100, top: 700, right: 300, bottom: 760 }, card, view).side, 'above');
  const rail = cardSpot({ left: 0, top: 80, right: 96, bottom: 760 }, card, view);
  assert.equal(rail.side, 'right'); assert.equal(rail.x, 110);
  const edge = cardSpot({ left: 1200, top: 20, right: 1270, bottom: 60 }, card, view);
  assert.ok(edge.x + card.w <= view.w - 12, 'kept inside on the right');
});

await ok('wired: app.js starts it after the first page; the profile menu has "Show the tour again"; reduce motion and Esc handled', () => {
  const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  assert.ok(app.includes("import('./tour.js').then(m => m.maybeStartTour())"));
  const shell = fs.readFileSync(new URL('../shell.js', import.meta.url), 'utf8');
  assert.ok(shell.includes("'Show the tour again'") && shell.includes('m.startTour()'));
  const src = fs.readFileSync(new URL('../tour.js', import.meta.url), 'utf8');
  assert.ok(src.includes("prefers-reduced-motion: reduce") && src.includes('reduced()'), 'reduce motion');
  assert.ok(src.includes("e.key === 'Escape'"), 'Esc closes');
  assert.ok(src.includes("write('me.prefs', { tour_seen: TOUR_ID })"), 'seen saved per login on the worker');
  assert.ok(src.includes("'aria-modal': 'true'"), 'a real dialog');
});

await ok('phone: the sheet comes from the bottom, or from the top when it points at the tab bar, so it never covers it', () => {
  assert.equal(phoneEdge({ top: 10, bottom: 50 }, 812), 'bottom', 'the brand switcher');
  assert.equal(phoneEdge({ top: 750, bottom: 812 }, 812), 'top', 'the tab bar and More');
});

done('tour-v7');
