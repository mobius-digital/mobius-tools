/* Canvas chart language, hand-rolled SVG. One set of marks: 4px data ends on bars, 2px lines, 8px markers,
   dotted grid at 3 levels, no border, 11px muted ticks, direct labels on last (and max/min where it helps).
   Every chart keeps true values from the first frame; the one-time wipe only reveals them. */
import { esc, say, showTip, hideTip, drawOnce, isPhone, compactMoney, ratio, moneyT } from './core.js';

const NS = 'http://www.w3.org/2000/svg';
export const HATCH_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <pattern id="hatchStore" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" class="ch-store"/><rect width="2" height="6" class="ch-store-cap"/></pattern>
  <pattern id="hatchSpend" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" class="ch-spend"/><rect width="2" height="6" class="ch-spend-cap"/></pattern>
  <pattern id="hatchSpend2" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(135)"><rect width="6" height="6" class="ch-spend"/><rect width="1.5" height="6" class="ch-spend-cap"/></pattern>
</defs></svg>`;

const nice = v => { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const n = v / p; return ([1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(s => n <= s)) * p; };
/** bar path with 4px rounded data end, anchored at the baseline */
export function barPath(x, y, w, h, r = 4) {
  if (h <= 0) return '';
  r = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}
const ln = (x1, y1, x2, y2, cls) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}"/>`;
const tx = (x, y, s, cls = 'ch-axis', anchor = 'start', extra = '') => `<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}" ${extra}>${esc(s)}</text>`;
const pinShape = (kind, x, y) => {
  if (kind === 'up') return `<path class="ch-pin" d="M${x},${y - 5}L${x + 5},${y + 4}H${x - 5}Z"/>`;
  if (kind === 'down') return `<path class="ch-pin" d="M${x},${y + 5}L${x + 5},${y - 4}H${x - 5}Z"/>`;
  if (kind === 'on') return `<circle class="ch-pin" cx="${x}" cy="${y}" r="4.5"/>`;
  if (kind === 'off') return `<circle class="ch-pin hollow" cx="${x}" cy="${y}" r="4.5"/>`;
  if (kind === 'new') return `<path class="ch-pin" d="M${x - 5},${y}H${x + 5}M${x},${y - 5}V${y + 5}" stroke-width="2" fill="none"/>`;
  return `<circle class="ch-pin" cx="${x}" cy="${y}" r="3"/>`;
};
export const pinKind = c => c.category === 'budget' ? (/to \$([\d,]+)/.test(c.summary) && parseFloat(c.summary.split(' to ')[1].replace(/[$,]/g, '')) < parseFloat(c.summary.replace(/[$,]/g, '')) ? 'down' : 'up') : c.category === 'campaign_paused' ? 'off' : c.category === 'new_creative' ? 'new' : 'on';

/** ResizeObserver-driven host: re-render on width change, never animate on resize. */
export function mount(host, render) {
  let lastW = 0, lastH = 0;
  const go = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || (w === lastW && Math.abs(h - lastH) < 2)) return; lastW = w; lastH = h; render(w); lastH = host.clientHeight; };
  const ro = new ResizeObserver(go); ro.observe(host); go();
  return () => ro.disconnect();
}

/* -------------------------------------------------------------------------------------------
   Day panel: stacked plots on one x axis with one crosshair. mode 'day' (slots = days) or 'hour'.
   ------------------------------------------------------------------------------------------- */
export function dayPanel(host, o) {
  const phone = isPhone();
  return mount(host, W => {
    const H = phone ? { s: 120, p: 24, m: 72, sp: 40, a: 20 } : { s: 168, p: 24, m: 96, sp: 56, a: 22 };
    const avail = host.clientHeight - (host.querySelector('.readout.on')?.offsetHeight || 0);
    if (!phone && avail > 160) { const f = Math.max(0.5, Math.min(1.25, (avail - 8 - 32 - H.p - H.a) / (H.s + H.m + H.sp))); H.s = Math.round(H.s * f); H.m = Math.round(H.m * f); H.sp = Math.round(H.sp * f); }
    const GL = phone ? 44 : 112, GR = phone ? 44 : 92, gap = 8;
    const PW = W - GL - GR, n = o.slots.length, sw = PW / n, bw = Math.max(3, sw * (o.mode === 'hour' ? 0.62 : 0.5));
    const y0 = 8, yS = y0, yP = yS + H.s + gap, yM = yP + H.p + gap, ySp = yM + H.m + gap, yA = ySp + H.sp;
    const TH = yA + H.a;
    const cx = i => GL + sw * i + sw / 2;
    let g = '', plot = '';
    // weekend tint
    if (o.mode === 'day') o.slots.forEach((s, i) => { if (s.weekend) g += `<rect class="ch-wkd" x="${GL + sw * i}" y="${yS}" width="${sw}" height="${ySp + H.sp - yS}"/>`; });
    // panel labels
    const pl = (y, t) => tx(0, y + 12, t, 'ch-panel-l');
    if (!phone) { g += pl(yP, 'Changes'); g += pl(yM, o.mode === 'hour' ? 'MER so far' : 'MER'); g += pl(ySp, 'Ad spend'); }
    /* sales */
    const sales = o.slots.map(s => s.sales);
    let smax;
    if (o.running) {
      let a = 0, b = 0; const cum = o.slots.map(s => (s.sales == null ? null : (a += s.sales)));
      const ccum = o.slots.map(s => (s.cmp == null ? null : (b += s.cmp)));
      smax = nice(Math.max(...cum.filter(v => v != null), ...ccum.filter(v => v != null), 1) * 1.05);
      const yv = v => yS + H.s - (v / smax) * H.s;
      g += grid(GL, PW, yS, H.s, smax, v => compactMoney(v), phone);
      const pts = cum.map((v, i) => v == null ? null : [cx(i), yv(v)]).filter(Boolean);
      const cpts = ccum.map((v, i) => v == null ? null : [cx(i), yv(v)]).filter(Boolean);
      if (cpts.length && pts.length) {
        const m = Math.min(pts.length, cpts.length);
        const ahead = pts[m - 1][1] <= cpts[m - 1][1];
        plot += `<path d="M${pts.slice(0, m).map(p => p.join(',')).join('L')}L${cpts.slice(0, m).reverse().map(p => p.join(',')).join('L')}Z" style="fill:var(${ahead ? '--ahead' : '--short'});opacity:.12"/>`;
        plot += `<path class="ch-cmp" d="M${cpts.map(p => p.join(',')).join('L')}"/>`;
      }
      plot += `<path class="ch-line" style="stroke:var(--store-cap)" d="M${pts.map(p => p.join(',')).join('L')}"/>`;
      const lp = pts.at(-1); if (lp) { plot += `<circle class="ch-dot" style="fill:var(--store-cap)" cx="${lp[0]}" cy="${lp[1]}" r="4"/>`; plot += tx(lp[0] + 8, lp[1] + 4, compactMoney(cum.filter(v => v != null).at(-1)), 'ch-lab'); }
    } else {
      smax = nice(Math.max(...sales.filter(v => v != null), ...o.slots.map(s => s.cmp || 0), 1) * 1.04);
      const yv = v => yS + H.s - (v / smax) * H.s;
      g += grid(GL, PW, yS, H.s, smax, v => compactMoney(v), phone);
      o.slots.forEach((s, i) => {
        const x = cx(i) - bw / 2;
        if (o.mode === 'day' && s.cmp != null) { const h = (s.cmp / smax) * H.s; plot += `<path class="ch-cmpbar slot" data-i="${i}" d="${barPath(x - 3, yv(s.cmp), bw + 6, h, 4)}"/>`; }
        if (s.sales == null) return;
        const h = (s.sales / smax) * H.s, y = yv(s.sales);
        plot += `<g class="slot" data-i="${i}"><path class="${s.partial ? 'ch-hatch-store' : 'ch-store'}" d="${barPath(x, y, bw, h)}"/>${h > 3 ? `<rect class="ch-store-cap" x="${x + 1}" y="${y}" width="${bw - 2}" height="2" rx="1"/>` : ''}</g>`;
        if (s.partial) plot += tx(cx(i), y - 6, 'so far', 'ch-lab2', 'middle');
        if (o.selected === i) plot += `<path class="ch-sel" d="${barPath(x - 2, y - 2, bw + 4, h + 2)}"/>`;
      });
      // direct labels: max and last
      const real = sales.map((v, i) => [v, i]).filter(([v]) => v != null);
      if (real.length) {
        const mx = real.reduce((a, b) => (b[0] > a[0] ? b : a)); const last = real.at(-1);
        const lab = ([v, i], dx) => tx(cx(i) + dx, yv(v) - (o.slots[i].partial ? 18 : 6), compactMoney(v), 'ch-lab', dx ? 'start' : 'middle');
        if (o.mode === 'day') { plot += lab(last, 0); if (mx[1] !== last[1]) plot += lab(mx, 0); }
        else plot += tx(cx(last[1]) + bw / 2 + 6, yv(last[0]) + 4, compactMoney(last[0]), 'ch-lab');
      }
      if (o.cmpMissing && !phone) g += tx(GL + PW, yS + H.s - 6, o.cmpMissing, 'ch-axis', 'end');
    }
    /* pins */
    g += ln(GL, yP + H.p / 2, GL + PW, yP + H.p / 2, 'ch-grid');
    const pinsAny = o.slots.some(s => s.pins?.length);
    if (!pinsAny) g += `<rect x="${GL + PW / 2 - 64}" y="${yP + 3}" width="128" height="18" rx="4" style="fill:var(--surface)"/>` + tx(GL + PW / 2, yP + 16, o.mode === 'hour' ? 'No changes today' : 'No changes in this window', 'ch-axis', 'middle');
    o.slots.forEach((s, i) => {
      if (!s.pins?.length) return;
      const x = cx(i), y = yP + H.p / 2;
      plot += s.pins.length > 1 ? `<circle cx="${x}" cy="${y}" r="8" class="ch-pin"/>` + tx(x, y + 4, String(s.pins.length), 'ch-axis', 'middle', 'style="fill:var(--surface)"') : `<g class="pin" data-i="${i}">${pinShape(pinKind(s.pins[0]), x, y)}</g>`;
      plot += `<rect class="ch-hit pin-hit" data-pin="${i}" x="${x - 12}" y="${yP}" width="24" height="${H.p}"/>`;
    });
    /* MER */
    const mers = o.slots.map(s => s.mer);
    const gvals = [...(o.goalSteps || []), ...(o.lines || [])].map(s => s.value);
    const lo = Math.max(0, Math.min(...mers.filter(v => v != null), ...gvals) * 0.8), hi = Math.max(...mers.filter(v => v != null), ...gvals) * 1.08;
    const ym = v => yM + H.m - ((v - lo) / (hi - lo)) * H.m;
    g += ln(GL, yM + H.m, GL + PW, yM + H.m, 'ch-grid') + ln(GL, yM, GL + PW, yM, 'ch-grid');
    g += tx(GL - 8, yM + 8, hi.toFixed(1) + 'x', 'ch-axis', 'end') + tx(GL - 8, yM + H.m, lo.toFixed(1) + 'x', 'ch-axis', 'end');
    // goal steps (dashed, named at right end and at each step)
    (o.goalSteps || []).forEach((st, k, arr) => {
      const x1 = k === 0 ? GL : GL + sw * st.from, x2 = k === arr.length - 1 ? GL + PW : GL + sw * arr[k + 1].from;
      g += `<path class="ch-goal" d="M${x1},${ym(st.value)}H${x2}"/>`;
      if (k > 0) g += `<path class="ch-goal" d="M${x1},${ym(arr[k - 1].value)}V${ym(st.value)}"/>`;
      const label = st.label;
      if (k === arr.length - 1) g += phone ? tx(GL + PW + 6, ym(st.value) + 4, st.value.toFixed(2) + 'x', 'ch-lab2') : tx(GL + PW - 4, ym(st.value) - 6, label.replace(/ goal /, ' goal '), 'ch-lab2', 'end');
      else if (!phone) g += tx(x1 + 4, ym(st.value) + 13, label, 'ch-lab2');
    });
    (o.lines || []).forEach(L => {   // break-even: a quieter dashed line, named under its line at the right end, where the running line has already climbed past it
      g += `<path class="ch-goal ch-be" d="M${GL},${ym(L.value)}H${GL + PW}"/>`;
      g += phone ? tx(GL + PW + 6, ym(L.value) + 4, L.value.toFixed(2) + 'x', 'ch-lab2') : tx(GL + PW - 4, ym(L.value) + 13, L.label, 'ch-lab2 halo', 'end');
    });
    if (o.windowMer && !phone) { g += ln(GL, ym(o.windowMer), GL + PW, ym(o.windowMer), 'ch-grid'); }
    const mp = mers.map((v, i) => v == null ? null : [cx(i), ym(v)]).filter(Boolean);
    if (mp.length) {
      plot += `<path class="ch-line" d="M${mp.map(p => p.join(',')).join('L')}"/>`;
      if (o.mode === 'day') mp.forEach(p => { plot += `<circle class="ch-dot" cx="${p[0]}" cy="${p[1]}" r="3.5"/>`; });
      const lp = mp.at(-1); plot += `<circle class="ch-dot" cx="${lp[0]}" cy="${lp[1]}" r="4"/>`;
      plot += tx(lp[0] + 8, lp[1] - 4, ratio(mers.filter(v => v != null).at(-1)), 'ch-lab');
    }
    /* spend */
    const spmax = nice(Math.max(...o.slots.map(s => s.spend || 0)) * 1.05);
    g += ln(GL, ySp + H.sp, GL + PW, ySp + H.sp, 'ch-base');
    g += tx(GL - 8, ySp + 8, compactMoney(spmax), 'ch-axis', 'end');
    o.slots.forEach((s, i) => {
      if (s.spend == null) return;
      const x = cx(i) - bw / 2;
      if (s.parts) {
        let yy = ySp + H.sp;
        s.parts.forEach((p, k) => {
          const h = (p.v / spmax) * H.sp; if (h <= 0) return;
          const top = k === s.parts.length - 1 || s.parts.slice(k + 1).every(q => !q.v);
          plot += top ? `<path class="${p.cls} slot" data-i="${i}" d="${barPath(x, yy - h, bw, h - (k ? 0 : 0))}"/>` : `<rect class="${p.cls} slot" data-i="${i}" x="${x}" y="${yy - h + 1}" width="${bw}" height="${Math.max(0, h - 2)}"/>`;
          yy -= h;
        });
      } else {
        const h = (s.spend / spmax) * H.sp;
        plot += `<path class="${s.partial ? 'ch-hatch-spend' : 'ch-spend'} slot" data-i="${i}" d="${barPath(x, ySp + H.sp - h, bw, h)}"/>`;
      }
    });
    /* axis */
    o.slots.forEach((s, i) => { if (s.tick) g += tx(cx(i), yA + 14, s.tick, 'ch-axis', 'middle'); });
    /* hit areas + crosshair */
    let hits = '';
    o.slots.forEach((s, i) => { hits += `<rect class="ch-hit" data-slot="${i}" x="${GL + sw * i}" y="${yS}" width="${sw}" height="${yA - yS}"/>`; });
    const note = phone && o.cmpMissing && !o.running ? `<p class="ch-note">${esc(o.cmpMissing)}</p>` : '';
    host.innerHTML = `${note}<div class="readout" aria-hidden="true"></div><svg width="${W}" height="${TH}" viewBox="0 0 ${W} ${TH}" tabindex="0" role="img" aria-label="${esc(o.aria)}" style="touch-action:pan-y">
      ${g}<g class="plot">${plot}</g><line class="ch-cross" x1="0" x2="0" y1="${yS}" y2="${yA}" style="display:none"/>${hits}</svg>`;
    drawOnce(o.id, host.querySelector('.plot'));
    wireCross(host, o.slots.length, cx, o.tip, o.readout, o.onPin, o.onSelect);
  });
}
function grid(GL, PW, y, h, max, f, phone) {
  let s = '';
  [0, 0.5, 1].forEach(t => {
    const yy = y + h - t * h;
    s += ln(GL, yy, GL + PW, yy, t === 0 ? 'ch-base' : 'ch-grid');
    if (t > 0) s += tx(GL - 8, yy + 4, f(max * t), 'ch-axis', 'end');
  });
  return s;
}

/** shared crosshair: hover (fine), keyboard Left/Right, tap readout + hold-to-scrub (touch) */
function wireCross(host, n, cx, tip, readout, onPin, onSelect) {
  const svg = host.querySelector('svg'), cross = svg.querySelector('.ch-cross'), ro = host.querySelector('.readout');
  let cur = -1;
  const set = (i, ev, announce) => {
    cur = i;
    if (i < 0) { cross.style.display = 'none'; svg.classList.remove('ch-dim'); svg.querySelectorAll('.slot.on').forEach(e => e.classList.remove('on')); hideTip(); return; }
    cross.style.display = ''; cross.setAttribute('x1', cx(i)); cross.setAttribute('x2', cx(i));
    svg.classList.add('ch-dim');
    svg.querySelectorAll('.slot').forEach(e => e.classList.toggle('on', +e.dataset.i === i));
    if (ev && ev.pointerType === 'mouse') showTip({ x: ev.clientX + 14, y: ev.clientY + 14 }, tip(i));
    if (announce) say(readout(i));
  };
  svg.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const h = e.target.closest('[data-slot]'); if (h) set(+h.dataset.slot, e);
  });
  svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') set(-1); });
  svg.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const i = cur < 0 ? (e.key === 'ArrowRight' ? 0 : n - 1) : Math.max(0, Math.min(n - 1, cur + (e.key === 'ArrowRight' ? 1 : -1)));
      set(i, null, true);
      const r = svg.getBoundingClientRect(); showTip({ x: r.left + cx(i) + 12, y: r.top + 20 }, tip(i));
    }
    if (e.key === 'Enter' && cur >= 0 && onSelect) onSelect(cur);
  });
  svg.addEventListener('blur', () => set(-1));
  svg.addEventListener('click', e => {
    const p = e.target.closest('[data-pin]');
    if (p && onPin) { onPin(+p.dataset.pin, p); return; }
    const h = e.target.closest('[data-slot]'); if (!h) return;
    const i = +h.dataset.slot;
    if (e.pointerType !== 'mouse') { ro.textContent = readout(i); ro.classList.add('on'); set(i); }
    onSelect?.(i);
  });
  // touch: hold 300ms, then scrub
  let hold, scrubbing = false;
  svg.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return;
    const sx = e.clientX, sy = e.clientY;
    hold = setTimeout(() => { scrubbing = true; svg.setPointerCapture(e.pointerId); svg.style.touchAction = 'none'; }, 300);
    const mv = ev => {
      if (!scrubbing) { if (Math.abs(ev.clientY - sy) > 8 || Math.abs(ev.clientX - sx) > 8) clearTimeout(hold); return; }
      const r = svg.getBoundingClientRect(); const x = ev.clientX - r.left;
      let best = 0, bd = 1e9; for (let i = 0; i < n; i++) { const d = Math.abs(cx(i) - x); if (d < bd) { bd = d; best = i; } }
      if (best !== cur) { set(best); ro.textContent = readout(best); ro.classList.add('on'); }
    };
    const end = () => { clearTimeout(hold); scrubbing = false; svg.style.touchAction = 'pan-y'; svg.removeEventListener('pointermove', mv); svg.removeEventListener('pointerup', end); svg.removeEventListener('pointercancel', end); };
    svg.addEventListener('pointermove', mv); svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  });
}

/* -------------------------------------------------------------------------------------------
   Bars with compare outlines, goal steps, weekend tint, optional part panels, selectable day.
   ------------------------------------------------------------------------------------------- */
export function barsChart(host, o) {
  return mount(host, W => {
    const phone = isPhone();
    const GL = phone ? 40 : 84, GR = phone ? 52 : 130, H = o.h || (phone ? 150 : 200), PH = phone ? 40 : 52;
    const n = o.values.length, PW = W - GL - GR, sw = PW / n, bw = Math.max(4, sw * 0.5);
    const parts = o.parts || [];
    const TH = 10 + H + parts.length * (PH + 14) + (o.pins ? 30 : 0) + 22;
    const cx = i => GL + sw * i + sw / 2;
    const gv = (o.goalSteps || []).map(s => s.value);
    const vmax = Math.max(...o.values.filter(v => v != null), ...(o.cmp || []).filter(v => v != null), ...gv);
    const max = o.ratio ? Math.ceil(vmax * 1.1) : nice(vmax * 1.05);
    const yv = v => 10 + H - (v / max) * H;
    let g = '', plot = '';
    o.weekend?.forEach((w, i) => { if (w) g += `<rect class="ch-wkd" x="${GL + sw * i}" y="10" width="${sw}" height="${TH - 32}"/>`; });
    [0, 0.5, 1].forEach(t => { const yy = 10 + H - t * H; g += ln(GL, yy, GL + PW, yy, t ? 'ch-grid' : 'ch-base'); if (t) g += tx(GL - 8, yy + 4, o.fmtAxis(max * t), 'ch-axis', 'end'); });
    const fill = o.color === 'ink' ? 'style="fill:var(--ink)"' : o.color === 'meta' ? 'style="fill:var(--p-meta)"' : 'class="ch-store"';
    o.values.forEach((v, i) => {
      const x = cx(i) - bw / 2;
      if (o.cmp?.[i] != null) plot += `<path class="ch-cmpbar" d="${barPath(x - 3, yv(o.cmp[i]), bw + 6, (o.cmp[i] / max) * H)}"/>`;
      if (v == null) return;
      const h = (v / max) * H;
      plot += `<g class="slot" data-i="${i}"><path ${o.partial === i ? 'class="ch-hatch-store"' : fill} d="${barPath(x, yv(v), bw, h)}"/>${o.color === 'store' && o.partial !== i ? `<rect class="ch-store-cap" x="${x + 1}" y="${yv(v)}" width="${bw - 2}" height="2" rx="1"/>` : ''}</g>`;
      if (o.selected === i) plot += `<path class="ch-sel" d="${barPath(x - 3, yv(v) - 3, bw + 6, h + 3, 5)}"/>`;
    });
    let over = '';
    (o.goalSteps || []).forEach((st, k, arr) => {
      const x1 = k === 0 ? GL : GL + sw * st.from, x2 = k === arr.length - 1 ? GL + PW : GL + sw * arr[k + 1].from;
      over += `<path class="ch-goal-bg" d="M${x1},${yv(st.value)}H${x2}"/><path class="ch-goal ch-goal-on" d="M${x1},${yv(st.value)}H${x2}"/>`;
      if (k > 0) over += `<path class="ch-goal ch-goal-on" d="M${x1},${yv(arr[k - 1].value)}V${yv(st.value)}"/>`;
      if (k === arr.length - 1) over += tx(GL + PW + 6, yv(st.value) + 4, phone ? st.value.toFixed(2) + 'x' : st.label, 'ch-lab2 halo');
      else if (!phone) over += tx(x1 + 4, yv(st.value) - 6, st.label, 'ch-lab2 halo');
    });
    // labels on max, min, last
    const real = o.values.map((v, i) => [v, i]).filter(([v]) => v != null);
    const mx = real.reduce((a, b) => b[0] > a[0] ? b : a), mn = real.reduce((a, b) => b[0] < a[0] ? b : a), last = real.at(-1);
    new Set([mx[1], mn[1], last[1]]).forEach(i => { plot += tx(cx(i), yv(o.values[i]) - 7, o.fmt(o.values[i]), 'ch-lab', 'middle'); });
    let y = 10 + H + 14;
    if (o.pins) {
      g += ln(GL, y + 8, GL + PW, y + 8, 'ch-grid'); if (!phone) g += tx(0, y + 12, 'Changes', 'ch-panel-l');
      o.pins.forEach((ps, i) => { if (ps?.length) { plot += pinShape(pinKind(ps[0]), cx(i), y + 8); plot += `<rect class="ch-hit" data-pin="${i}" x="${cx(i) - 12}" y="${y - 4}" width="24" height="24"/>`; } });
      y += 30;
    }
    parts.forEach(p => {
      const pm = nice(Math.max(...p.values) * 1.05);
      if (!phone) g += tx(0, y + 12, p.label, 'ch-panel-l'); g += ln(GL, y + PH, GL + PW, y + PH, 'ch-base');
      g += tx(GL - 8, y + 10, compactMoney(pm), 'ch-axis', 'end');
      p.values.forEach((v, i) => { const h = (v / pm) * PH; plot += `<path class="${p.cls}" d="${barPath(cx(i) - bw / 2, y + PH - h, bw, h)}"/>`; });
      y += PH + 14;
    });
    o.labels.forEach((l, i) => { if (!phone || n <= 8 || i % Math.ceil(n / 7) === 0) g += tx(cx(i), TH - 6, l, 'ch-axis', 'middle'); });
    let hits = ''; o.values.forEach((v, i) => { hits += `<rect class="ch-hit" data-slot="${i}" x="${GL + sw * i}" y="10" width="${sw}" height="${H}"/>`; });
    host.innerHTML = `<div class="readout"></div><svg width="${W}" height="${TH}" viewBox="0 0 ${W} ${TH}" tabindex="0" role="img" aria-label="${esc(o.aria)}" style="touch-action:pan-y">${g}<g class="plot">${plot}</g>${over}<line class="ch-cross" y1="10" y2="${10 + H}" style="display:none"/>${hits}</svg>`;
    drawOnce(o.id, host.querySelector('.plot'));
    wireCross(host, n, cx, o.tip, o.readout, o.onPin, o.onSelect);
  });
}

/** now vs then lines on one axis, both labeled at their right ends */
export function lineCompare(host, o) {
  return mount(host, W => {
    const phone = isPhone();
    const GL = phone ? 40 : 56, GR = phone ? 56 : 96, H = phone ? 150 : 190, n = o.now.length, PW = W - GL - GR;
    const all = [...o.now, ...o.then].filter(v => v != null);
    let lo = Math.min(...all), hi = Math.max(...all); const pad = (hi - lo) * 0.25 || hi * 0.1; lo = Math.max(0, lo - pad); hi += pad;
    const x = i => GL + (PW * i) / (n - 1), y = v => 10 + H - ((v - lo) / (hi - lo)) * H;
    let g = '';
    [0, 0.5, 1].forEach(t => { const yy = 10 + H - t * H; g += ln(GL, yy, GL + PW, yy, t ? 'ch-grid' : 'ch-base'); g += tx(GL - 8, yy + 4, o.fmtAxis(lo + (hi - lo) * t), 'ch-axis', 'end'); });
    const path = arr => 'M' + arr.map((v, i) => `${x(i)},${y(v)}`).join('L');
    let plot = `<path class="ch-cmp" d="${path(o.then)}"/><path class="ch-line" style="stroke:${o.color || 'var(--store-cap)'}" d="${path(o.now)}"/>`;
    plot += `<circle class="ch-dot" style="fill:${o.color || 'var(--store-cap)'}" cx="${x(n - 1)}" cy="${y(o.now[n - 1])}" r="4"/>`;
    const a = y(o.now[n - 1]), b = y(o.then[n - 1]); const sep = Math.abs(a - b) < 14 ? (a < b ? -7 : 7) : 0;
    plot += tx(x(n - 1) + 8, a + 4 + sep, `${o.fmt(o.now[n - 1])} now`, 'ch-lab') + tx(x(n - 1) + 8, b + 4 - sep, `${o.fmt(o.then[n - 1])} then`, 'ch-lab2');
    o.labels.forEach((l, i) => { g += tx(x(i), 10 + H + 16, l, 'ch-axis', 'middle'); });
    host.innerHTML = `<svg width="${W}" height="${H + 32}" viewBox="0 0 ${W} ${H + 32}" role="img" aria-label="${esc(o.aria)}">${g}<g class="plot">${plot}</g></svg>`;
    drawOnce(o.id, host.querySelector('.plot'));
  });
}

/** Ads daily: spend bars, credited sales line, the stepped "needed for goal" line, ahead/short gap; ROAS strip below */
export function adsDaily(host, o) {
  return mount(host, W => {
    const phone = isPhone();
    const GL = phone ? 40 : 56, GR = phone ? 52 : 150, H = phone ? 150 : 190, RH = phone ? 44 : 60, n = o.labels.length, PW = W - GL - GR, sw = PW / n, bw = sw * 0.42;
    const cx = i => GL + sw * i + sw / 2;
    const max = nice(Math.max(...o.sales, ...o.needed, ...(o.cmpSales || [])) * 1.05);
    const y = v => 10 + H - (v / max) * H;
    const yP = 10 + H + 10, yR = yP + 30, TH = yR + RH + 24;
    let g = '', plot = '';
    [0, 0.5, 1].forEach(t => { const yy = 10 + H - t * H; g += ln(GL, yy, GL + PW, yy, t ? 'ch-grid' : 'ch-base'); if (t) g += tx(GL - 8, yy + 4, compactMoney(max * t), 'ch-axis', 'end'); });
    o.spend.forEach((v, i) => { plot += `<g class="slot" data-i="${i}"><path class="ch-spend" d="${barPath(cx(i) - bw / 2, y(v), bw, (v / max) * H)}"/><rect class="ch-spend-cap" x="${cx(i) - bw / 2 + 1}" y="${y(v)}" width="${bw - 2}" height="2" rx="1"/></g>`; });
    if (o.showCmp && o.cmpSales) plot += `<path class="ch-cmp" d="M${o.cmpSales.map((v, i) => `${cx(i)},${y(v)}`).join('L')}"/>`;
    // gap fill per day segment, colored by sign
    for (let i = 0; i < n - 1; i++) {
      const ahead = (o.sales[i] + o.sales[i + 1]) >= (o.needed[i] + o.needed[i + 1]);
      plot += `<path d="M${cx(i)},${y(o.sales[i])}L${cx(i + 1)},${y(o.sales[i + 1])}L${cx(i + 1)},${y(o.needed[i + 1])}L${cx(i)},${y(o.needed[i])}Z" style="fill:var(${ahead ? '--ahead' : '--short'});opacity:.14"/>`;
    }
    // stepped needed line
    let d = ''; o.needed.forEach((v, i) => { const x1 = GL + sw * i, x2 = x1 + sw; d += `${i ? 'L' : 'M'}${x1},${y(v)}H${x2}`; });
    g += `<path class="ch-goal" d="${d}"/>`;
    if (!phone) { const ln_ = y(o.needed[n - 1]), ls_ = y(o.sales[n - 1]); const below = ln_ >= ls_; g += tx(GL + PW + 8, below ? Math.max(ln_ + 14, ls_ + 22) : Math.min(ln_ - 6, ls_ - 22), `Needed for ${o.goalLabel}`, 'ch-lab2'); }
    plot += `<path class="ch-line" style="stroke:var(--p-meta)" d="M${o.sales.map((v, i) => `${cx(i)},${y(v)}`).join('L')}"/>`;
    o.sales.forEach((v, i) => { plot += `<circle class="ch-dot" style="fill:var(--p-meta)" cx="${cx(i)}" cy="${y(v)}" r="${i === n - 1 ? 4 : 3}"/>`; });
    plot += tx(phone ? cx(n - 1) + 8 : GL + PW + 8, phone ? y(o.sales[n - 1]) - 6 : y(o.sales[n - 1]) + 4, `${compactMoney(o.sales[n - 1])} credited`, 'ch-lab');
    // pins
    g += ln(GL, yP + 10, GL + PW, yP + 10, 'ch-grid'); if (!phone) g += tx(0, yP + 14, 'Changes', 'ch-panel-l');
    o.pins.forEach((ps, i) => { if (ps?.length) { plot += pinShape(pinKind(ps[0]), cx(i), yP + 10); plot += `<rect class="ch-hit" data-pin="${i}" x="${cx(i) - 12}" y="${yP - 2}" width="24" height="24"/>`; } });
    // ROAS strip
    const rhi = Math.max(...o.roas, o.goal), rlo = Math.min(...o.roas, o.goal), rspan = Math.max(rhi - rlo, rhi * 0.25); const rmax = rhi + rspan * 0.35, rmin = Math.max(0, rlo - rspan * 0.45);
    const yr = v => yR + RH - ((v - rmin) / (rmax - rmin)) * RH;
    // the strip is ROAS by default; a row whose ROAS never moves can show cost per sale instead (stripLabel / stripFmt)
    const sf = o.stripFmt || (v => v.toFixed(2));
    if (!phone) g += tx(0, yR + 12, o.stripLabel || 'ROAS', 'ch-panel-l');
    g += ln(GL, yR + RH, GL + PW, yR + RH, 'ch-grid') + `<path class="ch-goal" d="M${GL},${yr(o.goal)}H${GL + PW}"/>` + tx(GL + PW + 8, yr(o.goal) + 4, phone ? (o.stripFmt ? sf(o.goal) : o.goal.toFixed(2) + 'x') : (o.stripGoalLabel || o.goalLabel), 'ch-lab2');
    plot += `<path class="ch-line" d="M${o.roas.map((v, i) => `${cx(i)},${yr(v)}`).join('L')}"/>`;
    o.roas.forEach((v, i) => { plot += `<circle class="ch-dot" cx="${cx(i)}" cy="${yr(v)}" r="3"/>`; if (!phone || i === n - 1) { const up = v >= o.goal; plot += tx(cx(i), up ? yr(v) - 7 : yr(v) + 14, sf(v), 'ch-axis', 'middle'); } });
    o.labels.forEach((l, i) => { g += tx(cx(i), TH - 6, l, 'ch-axis', 'middle'); });
    let hits = ''; o.labels.forEach((l, i) => { hits += `<rect class="ch-hit" data-slot="${i}" x="${GL + sw * i}" y="10" width="${sw}" height="${H}"/>`; });
    host.innerHTML = `<div class="readout"></div><svg width="${W}" height="${TH}" viewBox="0 0 ${W} ${TH}" tabindex="0" role="img" aria-label="${esc(o.aria)}" style="touch-action:pan-y">${g}<g class="plot">${plot}</g><line class="ch-cross" y1="10" y2="${yR + RH}" style="display:none"/>${hits}</svg>`;
    drawOnce(o.id, host.querySelector('.plot'));
    wireCross(host, n, cx, o.tip, o.readout, o.onPin);
  });
}

/** sparkline (only beside a figure, a period and a compare): 2px line, dotted ghost, end dot */
export function spark(vals, prev, { w = 200, h = 40, color = 'var(--store-cap)', hollow = false, ends = null } = {}) {
  const all = [...vals, ...(prev || [])].filter(v => v != null);
  const lo = Math.min(...all), hi = Math.max(...all), r = hi - lo || 1;
  const x = i => 3 + ((w - 6) * i) / (vals.length - 1), y = v => 4 + (h - 8) - ((v - lo) / r) * (h - 8);
  const p = a => 'M' + a.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('L');
  const lv = vals.at(-1);
  const dot = `<circle cx="${x(vals.length - 1)}" cy="${y(lv)}" r="3.5" fill="${hollow ? 'var(--surface)' : color}" stroke="${color}" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`;
  return `<svg class="tile-spark" viewBox="0 0 ${w} ${h + (ends ? 14 : 0)}" preserveAspectRatio="none" height="${h + (ends ? 14 : 0)}" aria-hidden="true">
    ${prev ? `<path d="${p(prev)}" fill="none" stroke="var(--faint)" stroke-width="1" stroke-dasharray="1 3" vector-effect="non-scaling-stroke"/>` : ''}
    <path d="${p(vals)}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>${dot}
  </svg>${ends ? `<div class="spark-ends"><span>${esc(ends[0])}</span><span>${esc(ends[1])}</span></div>` : ''}`;
}

/** inline day sparkline for table cells (7 cells, sheet day axis) */
export function miniSpark(vals, color = 'var(--ink-2)') {
  const w = 64, h = 18, lo = Math.min(...vals), hi = Math.max(...vals), r = hi - lo || 1;
  const d = 'M' + vals.map((v, i) => `${(2 + (60 * i) / (vals.length - 1)).toFixed(1)},${(2 + 14 - ((v - lo) / r) * 14).toFixed(1)}`).join('L');
  return `<svg width="${w}" height="${h}" aria-hidden="true" style="vertical-align:middle"><path d="${d}" fill="none" stroke="${color}" stroke-width="1.5"/></svg>`;
}
export { moneyT };
