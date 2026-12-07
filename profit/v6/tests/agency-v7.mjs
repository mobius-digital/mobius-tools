// node tests/agency-v7.mjs (from profit/v6). Agency settings (pages/settings/agency7.js) drawn for real in the sample
// world: every tab and every sheet renders, none throws, none comes back empty or as "This did not load" (review of #547).
import assert from 'node:assert/strict';
import { useFixtures, ok, done } from './_fixtures.mjs';

/* a tiny DOM (tests/settings-v7.mjs's) */
class El {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.attrs = {}; this.children = []; this.style = { setProperty: (k, v) => { this.style[k] = v; } }; this.dataset = {}; this.listeners = {}; this.parent = null;
    const cls = new Set(); this.classList = { add: c => { cls.add(c); this.attrs.class = ((this.attrs.class || '') + ' ' + c).trim(); }, remove: c => cls.delete(c), toggle: (c, on) => ((on === undefined ? !cls.has(c) : on) ? cls.add(c) : cls.delete(c)), contains: c => cls.has(c) || (this.attrs.class || '').split(' ').includes(c) }; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  hasAttribute(k) { return k in this.attrs; }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...k) { k.forEach(c => { if (c && c.nodeType === 1) c.parent = this; }); this.children.push(...k.filter(c => c != null)); }
  prepend(...k) { this.children.unshift(...k); }
  replaceChildren(...k) { this.children = []; this.append(...k); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this); this.parent = null; }
  get isConnected() { return true; }
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  async fire(t, e = {}) { for (const f of (this.listeners[t] || []).slice()) await f({ stopPropagation() {}, preventDefault() {}, target: this, currentTarget: this, ...e }); }
  focus() {} matches() { return false; } getBoundingClientRect() { return { left: 0, top: 0, width: 680, height: 240 }; }
  get clientWidth() { return 680; }
  get nodeType() { return 1; }
  get firstChild() { return this.children[0] || null; }
  set innerHTML(v) { this._html = String(v); }
  get innerHTML() { return this._html || ''; }
  get content() { const e = new El('svg'); e._html = this._html; return { firstChild: e }; }
  set textContent(v) { this.children = [{ nodeType: 3, text: String(v) }]; }
  get textContent() { return this.children.map(c => (c && c.nodeType === 1 ? c.textContent : c ? c.text || '' : '')).join(''); }
  get className() { return this.attrs.class || ''; }
  set className(v) { this.attrs.class = v; }
  all(fn) { const out = []; const walk = n => n.children.forEach(c => { if (c && c.nodeType === 1) { if (fn(c)) out.push(c); walk(c); } }); walk(this); return out; }
  byClass(c) { return this.all(x => x.className.split(' ').includes(c)); }
  querySelector(sel) { return sel.startsWith('.') ? this.byClass(sel.slice(1))[0] || null : this.all(c => c.tagName === sel.toUpperCase())[0] || null; }
  querySelectorAll(sel) { return sel.startsWith('.') ? this.byClass(sel.slice(1)) : this.all(c => c.tagName === sel.toUpperCase()); }
  closest() { return null; }
}
globalThis.document = { createElement: t => new El(t), createElementNS: (ns, t) => new El(t), createTextNode: t => ({ nodeType: 3, text: String(t) }), getElementById: () => null, body: new El('body'), head: new El('head'), documentElement: new El('html'), addEventListener() {}, removeEventListener() {}, contains: () => true, activeElement: null };
globalThis.requestAnimationFrame = f => setTimeout(f, 0);
globalThis.innerWidth = 1440; globalThis.innerHeight = 900; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};

await useFixtures();
globalThis.location = { search: '?v7=1&sample=1', hash: '#/agency/all/settings/index', pathname: '/v6/', href: 'http://x/v6/' };
globalThis.history = { state: null, replaceState() {}, pushState() {} };
const A = await import('../pages/settings/agency7.js');
const { TABS } = await import('../pages/settings/agency-model.js');
const { session } = await import('../session.js');
const tick = () => new Promise(r => setTimeout(r, 0));
const settle = async () => { for (let i = 0; i < 40; i++) await tick(); };
const words = n => n.textContent.replace(/\s+/g, ' ').trim();
const brands = () => session().brands || [];

for (const t of TABS) {
  await ok('tab ' + t.id + ': draws, is not empty, did not fail', async () => {
    const node = await A.AGENCY_PARTS.SECTIONS[t.id]({ fresh: false, brands: brands(), redraw() {} });
    const w = words(node);
    assert.ok(w.length > 40, 'too little on ' + t.id + ': ' + w);
    assert.ok(!/This did not load|undefined|NaN|\bnull\b/.test(w), t.id + ': ' + w.slice(0, 300));
  });
}

await ok('the whole page through renderAgencySettings, each ?s= tab', async () => {
  for (const t of TABS) {
    globalThis.location.hash = '#/agency/all/settings/index?s=' + t.id;
    const root = new El('div');
    const stop = A.renderAgencySettings(root, {});
    await settle();
    const body = root.byClass('st7-body')[0];
    assert.ok(body && body.children.length, 'empty body on ' + t.id);
    assert.ok(!/This did not load/.test(words(body)), t.id + ' failed: ' + words(body).slice(0, 200));
    stop();
  }
});

const lastSheet = () => { const s = document.body.byClass('l7-sheet')[0]; return s ? words(s) : ''; };
await ok('sheets: invite or change a person, add a client login, change or remove a client login', async () => {
  const team = { domain: 'example.com', live: [] };
  A.AGENCY_PARTS.personSheet(null, team, brands(), () => {});
  assert.match(lastSheet(), /Invite someone/);
  A.AGENCY_PARTS.personSheet({ email: 'sam@example.com', viewer: false, brands: [] }, team, brands(), () => {});
  assert.match(lastSheet(), /sam@example\.com[\s\S]*Remove access/);
  A.AGENCY_PARTS.inviteSheet(null, brands(), () => {});
  assert.match(lastSheet(), /Add a client login[\s\S]*Brands they can open/);
  A.AGENCY_PARTS.removeSheet({ name: 'Northlake Golf', people: [{ email: 'owner@example.com', name: 'Jordan', readOnly: true }] }, () => {});
  assert.match(lastSheet(), /Look and approve only[\s\S]*Remove from Northlake Golf/);
});

await ok('the v5 features have a v6 home: senders, quiet jobs, pause a brand, Messages, look and approve, usage by day', async () => {
  const S = A.AGENCY_PARTS.SECTIONS, b = brands();
  const send = words(await S.sending({ brands: b, redraw() {} }));
  assert.match(send, /Who each message comes from[\s\S]*Client daily/);
  assert.match(send, /Quiet jobs[\s\S]*Task reminders/);
  const cl = words(await S.clients({ brands: b, redraw() {} }));
  assert.match(cl, /Running brands[\s\S]*Summit Sticks/);
  assert.ok(!/Harborline/.test(cl), 'no demo brand to pause');
  assert.match(words(await S.messages({})), /Every message .* sends[\s\S]*Client daily update/);
  const ai = await S.ai({ redraw() {} });
  assert.equal(ai.byClass('ag8-bars')[0].children.length, 30, 'one bar per day');
});

/* ---- re-check of #547 ---- */
const SA = (await import('../pages/settings/agency-sample.js')).AGENCY_SAMPLE_ANSWERS;
const { quietOff } = await import('../pages/settings/agency-model.js');
const S7 = A.AGENCY_PARTS.SECTIONS;
const sws = n => n.byClass('st7-sw'), segs = n => n.byClass('l7-segc');
const label = (n, l) => n.all(x => x.getAttribute('aria-label') === l);

await ok('item 1: senders or quiet jobs missing from the answer = a "Could not load" card, never a dropped one', async () => {
  const keep = { senders: SA['/api/settings'].senders, jobs: SA['/api/settings'].jobs };
  try {
    delete SA['/api/settings'].senders; delete SA['/api/settings'].jobs;
    const w = words(await S7.sending({ brands: brands(), redraw() {} }));
    assert.match(w, /Who each message comes from[\s\S]*Could not load who each message comes from/);
    assert.match(w, /Quiet jobs[\s\S]*Could not load the quiet jobs/);
    assert.ok(!/undefined|NaN|\bnull\b/.test(w), w);
  } finally { Object.assign(SA['/api/settings'], keep); }
});

await ok('item 3: as v5, Task reminders and Today\'s calls are no switch while their quiet job is off', async () => {
  assert.equal(quietOff({ jobs: [{ id: 'taskReminders', switch_on: false, on: false }] }, 'taskReminders'), true);
  assert.equal(quietOff({ jobs: [{ id: 'taskReminders', switch_on: true, on: false }] }, 'taskReminders'), false, 'switched on, just not posting');
  assert.equal(quietOff({}, 'taskReminders'), false, 'no jobs list keeps the old switch');
  const keep = SA['/api/settings'].morningCard;
  try {
    SA['/api/settings'].morningCard = false;   // so Today's calls would be drawn at all
    let n = await S7.sending({ brands: brands(), redraw() {} });
    assert.equal(label(n, 'Task reminders').filter(x => x.className.includes('st7-sw')).length, 1, 'sample: taskReminders job is off, only its Quiet jobs toggle is a switch');
    assert.match(words(n), /Task reminders ?A Slack line the morning a task is due\. ?Quiet\. Switch it on under Quiet jobs\./);
    assert.equal(label(n, "Today's calls post").filter(x => x.className.includes('st7-sw')).length, 2, 'todayPost job is on: the old switch stays beside its job toggle');
    const tp = SA['/api/settings'].jobs.find(j => j.id === 'todayPost');
    tp.switch_on = false;
    n = await S7.sending({ brands: brands(), redraw() {} });
    assert.equal(label(n, "Today's calls post").filter(x => x.className.includes('st7-sw')).length, 1, 'todayPost off: only the job toggle');
    tp.switch_on = true;
  } finally { SA['/api/settings'].morningCard = keep; }
});

await ok('item 4: the owner gets the real controls (pause, look and approve, sender pickers, job toggles)', async () => {
  const b = brands();
  const cl = await S7.clients({ brands: b, redraw() {} });
  assert.ok(label(cl, 'Run Summit Sticks').some(x => x.className.includes('st7-sw')), 'pause switch per brand');
  const change = cl.all(x => x.tagName === 'BUTTON' && /Change one/.test(words(x)))[0];
  assert.ok(change, 'Change one button');
  await change.fire('click');
  const sheet = document.body.byClass('l7-sheet').slice(-1)[0];
  assert.ok(label(sheet, 'Look and approve only').some(x => x.className.includes('st7-sw')), 'look-and-approve switch');
  const send = await S7.sending({ brands: b, redraw() {} });
  const st = SA['/api/settings'];
  const pickable = Object.keys(st.senders.resolved || {}).length;
  assert.ok(segs(send).some(x => x.getAttribute('aria-label') === 'Client daily'), 'a sender picker');
  assert.ok(segs(send).length >= 1 && pickable >= 1);
  for (const j of st.jobs) assert.ok(label(send, j.name).some(x => x.className.includes('st7-sw')), 'job toggle ' + j.name);
  const ai = await S7.ai({ redraw() {} });
  assert.ok(sws(ai).length + segs(ai).length + ai.all(x => x.tagName === 'TEXTAREA' || x.tagName === 'BUTTON').length > 0);
});

await ok('item 4: a non-owner sees the same tabs with zero controls', async () => {
  await useFixtures({ role: 'team' });
  try {
    const b = brands();
    for (const id of ['clients', 'sending']) {
      const n = await S7[id]({ brands: b, redraw() {} });
      assert.equal(sws(n).length, 0, id + ': no switches');
      assert.equal(segs(n).length, 0, id + ': no pickers');
      assert.equal(n.all(x => x.tagName === 'BUTTON' && /Change one|Add a client login|Add another|Add a login/.test(words(x))).length, 0, id + ': no login buttons');
      assert.match(words(n), /Only the owner/);
    }
  } finally { await useFixtures(); }
});

/* walk Dec 6: the TikTok app row printed its whole how-to (wrangler commands and a URL) on the page */
const TIKTOK_FIX = '1) business-api.tiktok.com: sign in with the Mobius TikTok for Business account, Become a Developer, then My Apps > Create an app (Marketing API). 2) Ask for the scopes Ad Account Management (read) and Reporting. 3) Advertiser redirect URL: https://mobius-account-health.mobius-digital.workers.dev/tiktok/callback 4) When TikTok approves it (usually a few days), run these in account-health/worker and paste each value when asked: npx.cmd wrangler secret put TIKTOK_APP_ID, then npx.cmd wrangler secret put TIKTOK_APP_SECRET. 5) Ads > TikTok > Connect TikTok, sign in, tick every ad account.';
await ok('fixFold: nothing while working, a short fix inline, long numbered steps folded one per line', async () => {
  const { fixFold } = await import('../pages/settings/agency-model.js');
  assert.equal(fixFold({ state: 'ok', fix: 'x' }), null);
  assert.equal(fixFold({ state: 'off', fix: '' }), null);
  assert.deepEqual(fixFold({ state: 'warn', fix: 'Check the agency still has access.' }), { inline: 'Check the agency still has access.' });
  const f = fixFold({ state: 'off', fix: TIKTOK_FIX });
  assert.equal(f.label, 'How to set it up');
  assert.equal(f.steps.length, 5);
  assert.match(f.steps[0], /^business-api\.tiktok\.com/);
  assert.match(f.steps[4], /^Ads > TikTok > Connect/);
  assert.equal(fixFold({ state: 'bad', fix: 'x'.repeat(200) }).label, 'How to fix it');
});
await ok('Connections: the TikTok app row says one plain line; the steps sit in a closed "How to set it up"', async () => {
  const keep = SA['/api/integrations'].agency;
  try {
    SA['/api/integrations'].agency = [...keep.filter(a => a.key !== 'tiktok'), { key: 'tiktok', name: 'TikTok app', group: 'Ads', state: 'off', note: 'No TikTok developer app yet.', fix: TIKTOK_FIX, used_by: 'Ads > TikTok' }];
    const node = await S7.connections({ fresh: true, brands: brands(), redraw() {} });
    const row = node.byClass('ag8-row').find(r => /TikTok app/.test(words(r)));
    assert.ok(row, 'the TikTok row');
    const how = row.byClass('ag8-how')[0];
    assert.ok(how && how.tagName === 'DETAILS', 'a disclosure');
    assert.ok(!how.hasAttribute('open'), 'closed by default');
    assert.equal(words(how.querySelector('summary')), 'How to set it up');
    assert.equal(how.querySelectorAll('li').length, 5);
    assert.ok(!row.byClass('ag8-fix').length, 'no inline "To fix:" paragraph');
    const outside = row.children.filter(c => c && c.nodeType === 1).map(c => c.all(x => true).includes(how) ? words(c).replace(words(how), '') : words(c)).join(' ');
    assert.match(outside, /No TikTok developer app yet\./);
    assert.ok(!/wrangler|https?:\/\//.test(outside), 'no commands or links outside the fold: ' + outside);
  } finally { SA['/api/integrations'].agency = keep; }
});

done('agency-v7');
process.exit(process.exitCode || 0);
