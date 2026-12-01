/* Node loader for the worker tests: a `.wasm` import (src/standingimg.js loads resvg's wasm the Workers way) becomes an
 * empty module, so the worker imports in plain node. Use it either way:
 *   node --import ./stubwasm.mjs test-x.mjs     (from account-health/worker)
 *   import './stubwasm.mjs';                    (first import of a test that loads the worker later with await import)
 * Nothing a test runs draws a standing picture; a call that did would fail on the empty module, not pass. */
import { register } from 'node:module';

const hooks = `export async function load(url, context, next) {
  if (url.split('?')[0].endsWith('.wasm')) return { format: 'module', source: 'export default {};', shortCircuit: true };
  return next(url, context);
}`;
register('data:text/javascript,' + encodeURIComponent(hooks));
