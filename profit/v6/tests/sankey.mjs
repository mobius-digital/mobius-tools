// node tests/sankey.mjs (from profit/v6). The flow chart (kit/sankey.js) and its data (life/model.js pathFlows), Dec 11
// 2026: one scale for both columns, no band overflows its node (people can sit in two flows), bands never overlap inside
// a node, small flows are left out, the rest beyond the 6 biggest fold into Other products.
import assert from 'node:assert/strict';
import { useFixtures, ok, done } from './_fixtures.mjs';

await useFixtures();
const { sankeyLayout, ribbon } = await import('../kit/sankey.js');
const { pathFlows, OTHER_NEXT, MIN_PATH } = await import('../pages/customers/life/model.js');

await ok('layout: one scale, nodes hold their bands, bands stack without overlap', () => {
  const L = sankeyLayout({ height: 300,
    left: [{ id: 'a', value: 100 }, { id: 'b', value: 50 }],
    right: [{ id: 'x', value: 0 }, { id: 'y', value: 0 }],
    links: [{ from: 'a', to: 'x', value: 60 }, { from: 'a', to: 'y', value: 70 }, { from: 'b', to: 'x', value: 20 }] });
  const a = L.nodes.left[0];
  assert.equal(a.size, 130, 'a node is as big as its bands when they add past its count (overlapping carts)');
  for (const n of [...L.nodes.left, ...L.nodes.right]) assert.ok(n.outOff <= n.h + 0.01 && n.inOff <= n.h + 0.01, 'bands fit in ' + n.id);
  const fromA = L.links.filter(l => l.from === 'a');
  assert.ok(Math.abs(fromA[1].y0 - (fromA[0].y0 + fromA[0].t)) < 0.01, 'bands leave a node one under the other');
  assert.ok(L.H >= 300 * 0.9, 'the plot keeps its height');
  assert.ok(Math.abs(L.links[0].t - 60 * L.k) < 1e-9, 'thickness is people times one scale');
});
await ok('layout: an empty chart and a band to nowhere do not break', () => {
  assert.equal(sankeyLayout({}).links.length, 0);
  assert.equal(sankeyLayout({ left: [{ id: 'a', value: 5 }], right: [], links: [{ from: 'a', to: 'z', value: 5 }] }).links.length, 0);
  assert.match(ribbon(0, 10, 0, 5, 2), /^M0\.0,0\.0 C/);
});
await ok('pathFlows: top 5 firsts, small flows left out, the rest past 6 fold into Other', () => {
  const firsts = ['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => ({ id, people: 100 - i }));
  const rows = [];
  firsts.forEach(f => ['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8'].forEach((to, j) => rows.push({ step: 1, from: f.id, to, people: 12 - j, starting: 40 })));
  rows.push({ step: 1, from: 'a', to: 'tiny', people: MIN_PATH - 1, starting: 40 });
  const F = pathFlows({ steps: [firsts], rows, names: {} });
  assert.deepEqual(F.left.map(n => n.id), ['a', 'b', 'c', 'd', 'e']);
  assert.equal(F.left[0].value, 40); assert.equal(F.left[0].first, 100);
  assert.equal(F.right.length, 7); assert.equal(F.right[6].id, OTHER_NEXT);
  assert.ok(!F.links.some(l => l.to === 'tiny'), 'a flow under ' + MIN_PATH + ' people is left out');
  assert.equal(F.links.filter(l => l.from === 'a' && l.to === OTHER_NEXT)[0].value, 6 + 5, 'n7 and n8 fold into Other for a');
  assert.ok(F.right.slice(0, 6).every(n => n.id !== OTHER_NEXT));
});
await ok('pathFlows: no products, no flows', () => {
  const F = pathFlows({ steps: [[]], rows: [] });
  assert.equal(F.left.length + F.right.length + F.links.length, 0);
});
done('sankey.mjs');
