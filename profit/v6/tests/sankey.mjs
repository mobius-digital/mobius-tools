// node tests/sankey.mjs (from profit/v6). The flow chart (kit/sankey.js) and its data (life/model.js pathFlows), Dec 11
// 2026, three columns: one scale for every column, no band overflows its node (people can sit in two flows), bands never
// overlap inside a node, every band keeps the first product it started from, small flows are left out, the rest fold
// into Other products.
import assert from 'node:assert/strict';
import { useFixtures, ok, done } from './_fixtures.mjs';

await useFixtures();
const { sankeyLayout, ribbon } = await import('../kit/sankey.js');
const { pathFlows, OTHER_NEXT, MIN_PATH } = await import('../pages/customers/life/model.js');

await ok('layout: three columns, one scale, nodes hold their bands, bands stack without overlap', () => {
  const L = sankeyLayout({ height: 300, keys: ['a', 'b'],
    cols: [[{ id: '1:a', value: 100 }, { id: '1:b', value: 50 }], [{ id: '2:x' }, { id: '2:y' }], [{ id: '3:z' }]],
    links: [{ from: '1:a', to: '2:x', value: 60, key: 'a' }, { from: '1:a', to: '2:y', value: 70, key: 'a' }, { from: '1:b', to: '2:x', value: 20, key: 'b' },
      { from: '2:x', to: '3:z', value: 10, key: 'a' }, { from: '2:x', to: '3:z', value: 5, key: 'b' }] });
  assert.equal(L.cols[0][0].size, 130, 'a node is as big as its bands when they add past its count (overlapping carts)');
  for (const n of L.cols.flat()) assert.ok(n.outOff <= n.h + 0.01 && n.inOff <= n.h + 0.01, 'bands fit in ' + n.id);
  const fromA = L.links.filter(l => l.from === '1:a');
  assert.ok(Math.abs(fromA[1].y0 - (fromA[0].y0 + fromA[0].t)) < 0.01, 'bands leave a node one under the other');
  const intoZ = L.links.filter(l => l.to === '3:z').sort((p, q) => p.y1 - q.y1);
  assert.deepEqual(intoZ.map(l => l.key), ['a', 'b'], 'inside one node the bands keep the order of their first product');
  assert.ok(Math.abs(intoZ[1].y1 - (intoZ[0].y1 + intoZ[0].t)) < 0.01);
  assert.ok(Math.abs(L.links[0].t - 60 * L.k) < 1e-9, 'thickness is people times one scale');
});
await ok('layout: an empty chart, a band to nowhere and a band that skips a column do not break', () => {
  assert.equal(sankeyLayout({}).links.length, 0);
  assert.equal(sankeyLayout({ cols: [[{ id: 'a', value: 5 }], []], links: [{ from: 'a', to: 'z', value: 5 }] }).links.length, 0);
  assert.equal(sankeyLayout({ cols: [[{ id: 'a' }], [{ id: 'b' }], [{ id: 'c' }]], links: [{ from: 'a', to: 'c', value: 5 }] }).links.length, 0);
  assert.match(ribbon(0, 10, 0, 5, 2), /^M0\.0,0\.0 C/);
});
await ok('pathFlows: top 5 firsts, small flows left out, the rest past 7 fold into Other, keys follow the first product', () => {
  const firsts = ['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => ({ id, people: 100 - i }));
  const rows = [];
  ['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8', 'n9'].forEach((to, i) => rows.push({ step: 1, from: 'a', to, people: 20 - i, starting: 60 }));
  rows.push({ step: 1, from: 'b', to: 'n1', people: MIN_PATH - 1, starting: 40 });
  rows.push({ step: 1, from: 'b', to: 'n2', people: 9, starting: 40 });
  rows.push({ step: 1, from: 'f', to: 'n1', people: 30, starting: 50 });
  const chains = [{ from: 'a', next: [{ id: 'n1', third: 8, then: [{ id: 't1', people: 4 }, { id: 't2', people: 1 }] }, { id: 'n9', third: 3, then: [{ id: 't1', people: 2 }] }] },
    { from: 'b', next: [{ id: 'n1', third: 5, then: [{ id: 't1', people: 3 }] }, { id: 'n2', third: 4, then: [{ id: 't3', people: 2 }] }] }];
  const F = pathFlows({ steps: [firsts], rows, chains, names: {} });
  assert.deepEqual(F.cols[0].map(n => n.key), ['a', 'b'], 'only the top 5 with a band; f is the 6th');
  assert.deepEqual(F.keys, ['a', 'b']);
  assert.equal(F.cols[1].length, 8); assert.equal(F.cols[1][7].id, '2:' + OTHER_NEXT); assert.ok(F.cols[1][7].quiet);
  assert.equal(F.links.find(l => l.from === '1:a' && l.to === '2:' + OTHER_NEXT).value, 13 + 12, 'n8 and n9 fold into Other for a');
  assert.ok(!F.links.some(l => l.from === '1:b' && l.to === '2:n1'), 'a flow under MIN_PATH is left out');
  const third = F.links.filter(l => l.to.startsWith('3:'));
  assert.ok(third.some(l => l.from === '2:n1' && l.to === '3:t1' && l.key === 'a' && l.value === 4));
  assert.ok(third.some(l => l.from === '2:' + OTHER_NEXT && l.key === 'a' && l.value === 2), 'a third buy after an Other product comes out of Other');
  assert.ok(!third.some(l => l.key === 'a' && l.to === '3:t2'), 'one person in a third band is left out');
  assert.ok(!third.some(l => l.key === 'b' && l.from === '2:n1'), 'a 2nd to 3rd band only follows a 1st to 2nd band the chart drew');
  assert.ok(third.some(l => l.key === 'b' && l.from === '2:n2' && l.to === '3:t3'));
});
await ok('pathFlows: no products, no flows', () => {
  const F = pathFlows({ steps: [[]], rows: [] });
  assert.equal(F.links.length, 0); assert.equal(F.cols[0].length, 0);
});
done();
