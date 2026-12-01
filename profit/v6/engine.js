/* Which engine answers a read. v5's engine.js with every write path taken out: v6 only reads.
   A GET for a path the new engine has ported goes there first; if it fails, is out of time or answers
   something that is not JSON, data.js asks the old worker. PORTED is the generated list in ../v5/engine-paths.js
   (one copy, read only from here). */

import { workers, LS6, ENGINE_DEFAULT, SAMPLE } from './config.js';
import { PORTED } from '../v5/engine-paths.js';

/* How long a ported read waits on the engine before the old worker is asked (12 s until 2026-12-01: a slow or stuck
   engine held every ported read that long before the fallback even started). */
const READ_MS = 6e3;
const get = k => { try { return localStorage.getItem(k); } catch { return null; } };

/** 'new' or 'old' for this browser. Sample mode never asks an engine. */
export function engineMode() {
  if (SAMPLE) return 'old';
  const own = get(LS6.engine);
  return own === 'old' || own === 'new' ? own : ENGINE_DEFAULT === 'new' ? 'new' : 'old';
}

const READS = PORTED.filter(k => k.startsWith('GET '));
const EXACT = new Set(READS.filter(k => !k.includes(':')));
const SHAPES = READS.filter(k => k.includes(':')).map(k => {
  const p = k.slice(4);
  return new RegExp('^' + p.split('/').map(s => (s.startsWith(':') ? '[^/]+' : s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('/') + '$');
});
const prefix = which => (which === 'ah' ? '/ah' : '/pw');
/** True when the new engine answers this read with its own code. */
export function ported(which, path) {
  const p = prefix(which) + String(path).split('?')[0].replace(/\/+$/, '');
  return EXACT.has('GET ' + p) || SHAPES.some(re => re.test(p));
}

/* The engine is left alone for a minute after three misses in a row. A miss: no answer in time, a 5xx, or a refusal
   (400, 401, 403) the old worker is then asked again for, so each one doubled the read. A 404 goes to the old worker
   too but is not counted: the engine is up, it just has no such row. */
let downs = 0, restUntil = 0;
const health = up => { if (up) downs = 0; else if (++downs >= 3) { downs = 0; restUntil = Date.now() + 60e3; } };

async function timed(url, init, ms) {
  const ctl = new AbortController();
  const outer = init.signal;
  const stop = () => ctl.abort();
  if (outer) { if (outer.aborted) ctl.abort(); else outer.addEventListener('abort', stop, { once: true }); }
  const timer = setTimeout(stop, ms);
  try { return await fetch(url, { headers: init.headers, signal: ctl.signal }); }
  finally { clearTimeout(timer); if (outer) outer.removeEventListener('abort', stop); }
}

/** For data.js read() only. null: ask the old worker. { ok: true, json }: the new engine answered. */
export async function tryEngine(which, path, init) {
  if (engineMode() !== 'new' || Date.now() < restUntil || !ported(which, path)) return null;
  try {
    const res = await timed(workers().engine + prefix(which) + path, init, READ_MS);
    health(res.ok || res.status === 404);
    const j = await res.json().catch(() => undefined);
    if (res.ok && j && typeof j === 'object') {
      if (j.meta && j.meta.engine && !Array.isArray(j)) delete j.meta;
      return { ok: true, json: j };
    }
  } catch (e) {
    if (init.signal && init.signal.aborted) throw e;
    health(false);
  }
  return null;
}
