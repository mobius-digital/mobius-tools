/* The one line curve (Cole 11-29, design note 5): MONOTONE CUBIC interpolation, the Fritsch-Carlson rule d3 uses
   for curveMonotoneX. The line is smooth but never overshoots: between two points it stays inside their own min
   and max, so it never draws a peak or a dip the data does not have. A flat run stays flat; a turn is flat at the
   turning point.
     monotonePath(pts)   pts: [[x, y] | null] in x order. A null breaks the line (a gap stays a gap). -> SVG path d
     monotoneRun(pts)    one run with no nulls -> d (starts with M)
   Two points draw a straight segment, one point a lone M. Every number is rounded to 0.1 (rounding keeps the
   order, so the control points stay inside their segment). Node tests read the output. */

const r1 = n => Math.round(n * 10) / 10;
const sgn = x => (x < 0 ? -1 : 1);

/* the tangent at a middle point from its two neighbors (d3 slope3) */
function slope3(p0, p1, p2) {
  const h0 = p1[0] - p0[0], h1 = p2[0] - p1[0];
  const s0 = h0 ? (p1[1] - p0[1]) / h0 : 0, s1 = h1 ? (p2[1] - p1[1]) / h1 : 0;
  const p = h0 + h1 ? (s0 * h1 + s1 * h0) / (h0 + h1) : 0;
  return (sgn(s0) + sgn(s1)) * Math.min(Math.abs(s0), Math.abs(s1), 0.5 * Math.abs(p)) || 0;
}
/* the tangent at an end point from the one next to it (d3 slope2) */
function slope2(p0, p1, t) {
  const hx = p1[0] - p0[0];
  return hx ? (3 * (p1[1] - p0[1]) / hx - t) / 2 : t;
}

export function monotoneRun(pts) {
  const n = pts.length;
  if (!n) return '';
  let d = `M${r1(pts[0][0])},${r1(pts[0][1])}`;
  if (n === 1) return d;
  if (n === 2) return d + ` L${r1(pts[1][0])},${r1(pts[1][1])}`;
  const t = new Array(n);
  for (let i = 1; i < n - 1; i++) t[i] = slope3(pts[i - 1], pts[i], pts[i + 1]);
  t[0] = slope2(pts[0], pts[1], t[1]);
  t[n - 1] = slope2(pts[n - 2], pts[n - 1], t[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], dx = (x1 - x0) / 3;
    d += ` C${r1(x0 + dx)},${r1(y0 + dx * t[i])} ${r1(x1 - dx)},${r1(y1 - dx * t[i + 1])} ${r1(x1)},${r1(y1)}`;
  }
  return d;
}

export function monotonePath(pts) {
  const runs = [];
  let cur = [];
  (pts || []).forEach(p => {
    if (!p || p[0] == null || p[1] == null || !isFinite(p[0]) || !isFinite(p[1])) { if (cur.length) runs.push(cur); cur = []; return; }
    cur.push(p);
  });
  if (cur.length) runs.push(cur);
  return runs.map(monotoneRun).join(' ');
}
