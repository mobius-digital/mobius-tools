// node tests/nulltext-v7.mjs (from profit/v6). The real DOM's append() and replaceChildren() write a null as the text
// "null" (h() and put() skip it, the native calls do not). Walk Dec 6 2026 found it on Ads > Google ("Find a campaign,
// ad group or ad / null") and Creative > What works (after the Fatigued ads table). This scans the v7 pages: a name
// that may be null (const x = cond ? node : null) never goes bare into a native append() or replaceChildren().
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done } from './_fixtures.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : /7\.js$/.test(e.name) ? [path.join(d, e.name)] : []));

/** -> [{ file, line, name }] where a maybe-null name is handed bare to a native append/replaceChildren. */
export function nullAppends(code, file = '') {
  const maybe = new Set();
  /* const x = <plain condition> ? node : null;  or  ... ? null : node; */
  for (const m of code.matchAll(/(?:const|let)\s+(\w+)\s*=\s*[\w.!&|=' "<>+-]+\?(?:[^;\n]*:\s*null\s*;|\s*null\s*:)/g)) maybe.add(m[1]);
  const out = [];
  code.split('\n').forEach((ln, i) => {
    for (const m of ln.matchAll(/\.(append|replaceChildren)\(([^;]*)\);?/g)) {
      const args = m[2];
      if (/\.filter\(Boolean\)/.test(args)) continue;
      /* a top-level argument list split on commas outside brackets */
      let depth = 0, cur = '', parts = [];
      for (const ch of args) { if ('([{'.includes(ch)) depth++; if (')]}'.includes(ch)) depth--; if (ch === ',' && depth === 0) { parts.push(cur.trim()); cur = ''; } else cur += ch; }
      parts.push(cur.trim());
      for (const p of parts) {
        if (maybe.has(p)) out.push({ file, line: i + 1, name: p });
        if (/^[\w.!&|=' "<>+-]+\?[\s\S]*:\s*null$/.test(p)) out.push({ file, line: i + 1, name: p.slice(0, 40) });
      }
    }
  });
  return out;
}

await ok('the scan catches the walk cases and passes the fixed form', () => {
  assert.equal(nullAppends("const more = all ? null : h('div');\nbody.replaceChildren(tbl, stack, more);").length, 1);
  assert.equal(nullAppends("const err = bad ? h('p') : null;\nbox.append(bar, err, say);").length, 1);
  assert.equal(nullAppends("x.replaceChildren(n > 2 ? btn('Show all') : null);").length, 1);
  assert.equal(nullAppends("const err = bad ? h('p') : null;\nbox.append(...[bar, err, say].filter(Boolean));").length, 0);
  assert.equal(nullAppends("x.replaceChildren(...(n > 2 ? [btn('Show all')] : []));").length, 0);
});

await ok('Ads > Google and Creative > What works hand no null to a native append (walk Dec 6)', () => {
  for (const f of ['pages/ads/google7.js', 'pages/creative/ww7.js']) {
    const hits = nullAppends(fs.readFileSync(path.join(ROOT, f), 'utf8'), f);
    assert.deepEqual(hits, [], f + ': ' + hits.map(x => x.line + ' ' + x.name).join('; '));
  }
});

await ok('no v7 page hands a maybe-null name to a native append or replaceChildren', () => {
  const hits = walk(path.join(ROOT, 'pages')).flatMap(f => nullAppends(fs.readFileSync(f, 'utf8'), path.relative(ROOT, f)));
  assert.deepEqual(hits.map(x => x.file + ':' + x.line + ' ' + x.name), []);
});

done('nulltext-v7.mjs');
