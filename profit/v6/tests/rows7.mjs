// rows7.js pure helpers: the area and brand grouping of bell rows (My day and Notifications on v7)
import assert from 'node:assert/strict';
const { areaOf, byArea, byBrand } = await import('../pages/my-day/rows7.js');
assert.equal(areaOf({ urgent: true, kind: 'calls' }), 'alerts');
assert.equal(areaOf({ kind: 'calls' }), 'ads');
assert.equal(areaOf({ kind: 'review' }), 'creative');
assert.equal(areaOf({ kind: 'send' }), 'reports');
assert.equal(areaOf({ request: {} }), 'clients');
assert.equal(areaOf({ item: { source: 'slack' } }), 'slack');
assert.equal(areaOf({ items: [{}] }), 'tasks');
assert.equal(areaOf({ notice: { id: 'n1' } }), 'automations');
assert.equal(areaOf({}), 'other');
const rows = [{ kind: 'send' }, { urgent: true }, { kind: 'calls' }, { kind: 'send' }];
const a = byArea(rows);
assert.deepEqual(a.map(g => g.area.id), ['alerts', 'ads', 'reports']);
assert.equal(a.reduce((s, g) => s + g.rows.length, 0), rows.length, 'every row lands in one area');
const b = byBrand([{ brand: 'A' }, {}, { brand: 'B' }, { brand: 'B' }]);
assert.deepEqual(b.map(g => g.brand), ['A', 'B', 'Across brands'], 'first-seen order, no brand last');
assert.equal(b[2].none, true);
// the page's own split adds up to the bell's count, every row once
const { split, countOf } = await import('../pages/my-day/model.js');
const bell = { needs: [{ text: 'a', brand: 'A' }, { text: 'b', agency: true }, { text: 'c', urgent: true }], watching: [], done: [] };
const sp = split(bell);
assert.equal(sp.mine.length + sp.agency.length, countOf(bell));
assert.equal(byArea(bell.needs).reduce((s2, g) => s2 + g.rows.length, 0), countOf(bell));
const { rowId } = await import('../pages/my-day/rows7.js');
assert.equal(rowId({ notice: { id: 'n1' } }), 'n1');
assert.equal(rowId({ id: 'm9' }), 'm9');
console.log('rows7 ok');
