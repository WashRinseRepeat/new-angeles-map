// The paths of the tube-lev: every line, belt and road of plan.json with its heights, and the loop that the ride
// follows. Plain JS without three.js or the page, so the engine and the planner (tools/heinlein) get the same numbers.
// at(x, z) is the ground's height. Meters, x east, y up, z south.

import { corridor, resolveLine, stationEnds } from './ends.js';

const { abs, exp, floor, hypot, max, min, round } = Math;
const mix = (a, b, k) => a + (b - a) * k, sat = v => min(1, max(0, v)), ease = k => k * k * (3 - 2 * k);

// ---------- curves ----------

// A centripetal Catmull-Rom curve through [x, z] points, as three.js draws it. Returns f(t), t from 0 to 1.

function spline(pts, closed) {
  const l = pts.length, axis = (a, b, c, d, r, s, t) => {
    const u = ((b - a) / r - (c - a) / (r + s) + (c - b) / s) * s, v = ((c - b) / s - (d - b) / (s + t) + (d - c) / t) * s;
    return [b, u, -3 * b + 3 * c - 2 * u - v, 2 * b - 2 * c + u + v];
  };
  const segs = Array.from({ length: closed ? l : l - 1 }, (_, i) => {
    const b = pts[i], c = pts[(i + 1) % l];
    const a = closed || i > 0 ? pts[(i - 1 + l) % l] : [2 * b[0] - c[0], 2 * b[1] - c[1]], d = closed || i + 2 < l ? pts[(i + 2) % l] : [2 * c[0] - b[0], 2 * c[1] - b[1]];
    let [r, s, t] = [[a, b], [b, c], [c, d]].map(([p, q]) => hypot(q[0] - p[0], q[1] - p[1]) ** .5);
    if (s < 1e-4) s = 1;
    if (r < 1e-4) r = s;
    if (t < 1e-4) t = s;
    return [0, 1].map(k => axis(a[k], b[k], c[k], d[k], r, s, t));
  });
  return t => {
    const p = t * segs.length, i = min(segs.length - 1, floor(p)), w = p - i;
    return segs[i].map(([a, b, c, d]) => a + w * (b + w * (c + w * d)));
  };
}

// Even points along the curve, about step apart, both ends included. knots receives the share of
// the length at each given point.

export function curve(pts, step, closed = false, knots = null) {
  if (pts.length === 2 && !closed) { const n = max(1, round(hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) / step)); return Array.from({ length: n + 1 }, (_, i) => [mix(pts[0][0], pts[1][0], i / n), mix(pts[0][1], pts[1][1], i / n)]); }
  const f = spline(pts, closed), lengths = n => { const a = [0]; let p = f(0); for (let i = 1; i <= n; i++) { const q = f(i / n); a.push(a[i - 1] + hypot(q[0] - p[0], q[1] - p[1])); p = q; } return a; };
  const L = lengths(200)[200], m = max(200, round(L / (closed ? 1 : 10))), a = lengths(m), n = max(2, round(L / step));
  if (knots) for (let i = 0; i < pts.length; i++) { const p = i / (closed ? pts.length : pts.length - 1) * m, j = min(m - 1, floor(p)); knots.push(mix(a[j], a[j + 1], p - j) / a[m]); }
  let j = 0;
  return Array.from({ length: n + 1 }, (_, i) => {
    const d = i / n * a[m];
    while (j < m - 1 && a[j + 1] <= d) j++;
    return f((j + sat((d - a[j]) / (a[j + 1] - a[j] || 1))) / m);
  });
}

// A path with a height for each point. The line bridges hollows narrower than reach meters and then smooths out, so it
// crosses small craters on tall legs. rise(u, x, z) is the height over that line. ends pins both ends to the stations.
// Returns { X, Y, Z, S, G, n, len }: the points, and the length and the ground at each.

export function path(at, pts, step, rise, { reach = 0, ends = null } = {}) {
  const out = curve(pts, step), n = out.length, g = out.map(([x, z]) => at(x, z)), W = round(reach / step), X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), Sm = new Float32Array(n), G = new Float32Array(n);
  const win = (a, w, f) => a.map((_, i) => { let v = a[i]; for (let k = max(0, i - w); k <= min(n - 1, i + w); k++) v = f(v, a[k]); return v; });
  let y = W ? win(win(g, W, max), W, min) : g;
  for (let pass = 0; pass < (reach ? 3 : 0); pass++) y = y.map((_, i) => { let s = 0, w = 0; for (let k = -2; k <= 2; k++) { const j = min(n - 1, max(0, i + k)); s += y[j] * (3 - abs(k)); w += 3 - abs(k); } return s / w; });
  out.forEach(([x, z], i) => { X[i] = x; Z[i] = z; Sm[i] = i ? Sm[i - 1] + hypot(x - X[i - 1], z - Z[i - 1]) : 0; });
  const len = Sm[n - 1];
  out.forEach(([x, z], i) => {
    let v = max(y[i], g[i] - .5) + rise(Sm[i] / len, x, z);
    if (ends) for (const [e, s] of [[0, Sm[i]], [1, len - Sm[i]]]) { const q = ease(sat(s / 170)), foot = (e ? g[n - 1] : g[0]) + ends[e]; v = mix(max(foot, g[i] + min(ends[e], 4.4)), v, q); }
    Y[i] = v; G[i] = g[i];
  });
  return { X, Y, Z, S: Sm, G, n, len };
}

// ---------- crossings ----------

// How far the center of a tube stays over the middle of what it crosses, and how wide a lift is: RAMP meters from its
// top it is down to a third, and at 250 m to a sixteenth.

const CLEAR = { line: 14, belt: 15, corridor: 18.7, track: 13 }, RAMP = 150;
const hill = d => exp(-((d / RAMP) ** 2));

// Where path p crosses path q in plan: s along p, the point, and the height of each there.

export function crossings(p, q) {
  const out = [], box = o => [o.X, o.Z].map(a => a.reduce((b, v) => [min(b[0], v), max(b[1], v)], [1e9, -1e9])), [a, b] = [p.box ??= box(p), q.box ??= box(q)];
  if ([0, 1].some(k => a[k][0] > b[k][1] || b[k][0] > a[k][1])) return out;
  for (let i = 0; i + 1 < p.n; i++) {
    const x = p.X[i], z = p.Z[i], dx = p.X[i + 1] - x, dz = p.Z[i + 1] - z;
    for (let j = 0; j + 1 < q.n; j++) {
      const ex = q.X[j + 1] - q.X[j], ez = q.Z[j + 1] - q.Z[j], fx = q.X[j] - x, fz = q.Z[j] - z, den = dx * ez - dz * ex;
      if (!den) continue;
      const u = (fx * ez - fz * ex) / den, v = (fx * dz - fz * dx) / den;
      if (u >= 0 && u < 1 && v >= 0 && v < 1) out.push({ s: mix(p.S[i], p.S[i + 1], u), x: x + dx * u, z: z + dz * u, y: mix(p.Y[i], p.Y[i + 1], u), qy: mix(q.Y[j], q.Y[j + 1], v) });
    }
  }
  return out;
}

// The lifts that carry path p over the others: { s, x, z, h }, h meters at the crossing. apart(a, b) is the distance
// between two crossings, skip(c) leaves one out.

export function liftsOver(p, others, apart, skip) {
  const lifts = [], found = others.flatMap(q => crossings(p, q).map(c => ({ ...c, top: c.qy + CLEAR[q.kind] })));
  for (const c of found.sort((a, b) => a.s - b.s)) {
    if (skip(c)) continue;
    const h = c.top - c.y - lifts.reduce((t, l) => t + l.h * hill(apart(l, c)), 0);
    if (h > .05) lifts.push({ s: c.s, x: c.x, z: c.z, h });
  }
  return lifts;
}

// ---------- the lines, belts and roads ----------

// The share of a low stretch (cut) at u of a line, 0 to 1. The line's len0 is its length from point to point.

export const inCut = (l, u) => { for (const [a, b] of l.cut ?? []) { const e = 150 / l.len0; if (u > a && u < b) return sat(min(u - a, b - u) / e); } return 0; };

// Every path of plan.json but the ride. A line rises over the belts, the launch track, the corridor to Angel Arena and
// the lines before it in the list. Each line's path has l, the line with its points resolved, and lifts. all lists
// everything that a tube has to cross.

export function network(plan, at) {
  const S = plan.sites, ends = stationEnds(S), T = plan.track, over = (a, b) => hypot(a.x - b.x, a.z - b.z);
  const roads = plan.roads.map(r => Object.assign(path(at, r.pts, 21, () => 0), { r }));
  const belts = plan.belts.map(b => Object.assign(path(at, b, 30, () => 9, { reach: 200 }), { kind: 'belt' }));
  const walk = Object.assign(path(at, corridor(S), 24, () => 2.6), { kind: 'corridor' });

  // The launch track is straight and climbs from its breech (land/track.js).

  const L = hypot(T.to[0] - T.from[0], T.to[1] - T.from[1]), y0 = at(...T.from) + 7;
  const track = { X: [T.from[0], T.to[0]], Z: [T.from[1], T.to[1]], Y: [y0, y0 + .0075 * L], S: [0, L], n: 2, len: L, kind: 'track' };
  const all = [...belts, walk, track], lines = [];
  for (const line of plan.lines) {
    const l = { ...line, pts: resolveLine(line, S, plan.junctions, ends) };
    l.len0 = l.pts.slice(1).reduce((s, q, i) => s + hypot(q[0] - l.pts[i][0], q[1] - l.pts[i][1]), 0);
    const make = lifts => path(at, l.pts, l.far ? 48 : 36, (u, x, z) => { let h = mix(l.dead ? 6 : 11, 3.6, inCut(l, u)); for (const c of lifts) h += c.h * hill(over(c, { x, z })); return h; }, { reach: l.dead ? 120 : 260, ends: l.ends });
    let p = make([]);

    // A branch touches its line where it starts, so the first and last meters do not count.

    const lifts = liftsOver(p, all, over, c => c.s < 40 || c.s > p.len - 40);
    if (lifts.length) p = make(lifts);
    lines.push(Object.assign(p, { l, lifts, kind: 'line' }));
    all.push(p);
  }
  return { lines, roads, belts, walk, track, all };
}

// ---------- the loop ----------

// The ride's closed path. lines are the paths it rises over, network(plan, at).all if left out. s runs in meters along
// the plan of the loop, wraps round, and is 0 at the first point.
//
// Each point lies y over the ground under it, or -y under it. A stretch between two points over the ground keeps its
// height over the ground and bridges hollows as the lines do. Every other stretch runs straight from point to point,
// through hills and across craters. The loop is in a tunnel wherever it runs below the ground.
//
//   sample(s)   { x, y, z, dir, under, ground }: y absolute, dir a unit tangent, ground the ground's height there
//   near(x, z)  { s, x, y, z, dist }: the loop's nearest point in plan
//   spans       [{ s0, s1, shallow }] underground, s0 > s1 when one runs past the start
//   portals     [{ s, x, z, dir, down, out }] where the loop meets the ground, down when the ride goes under there,
//               out the length of the open stretch on its outer side
//   sights      [{ s, name }] and hints [{ s, kind, side, x, y, z, dir }], in the order of the ride
//   lifts       [{ s, h, short }] where it rises over a line, short the meters a nearby portal leaves it lacking
//   grade(s)    height per meter    radius(s)  the bend's radius in plan, Infinity when straight

const STEP = 12;

// A portal needs a bore this many meters under the ground, at most reach meters behind it.

export const COVER = { depth: 7.6, reach: 700 };

export function ridePath(plan, at, lines = network(plan, at).all) {
  const { pts, sights = [], hints = [] } = plan.ride, knots = [], ring = curve(pts, STEP, true, knots), n = ring.length - 1, X = ring.map(p => p[0]), Z = ring.map(p => p[1]);
  let len = 0;
  for (let i = 0; i < n; i++) len += hypot(X[i + 1] - X[i], Z[i + 1] - Z[i]);
  const step = len / n, idx = i => ((i % n) + n) % n, wrap = s => ((s % len) + len) % len;
  const gap = (a, b) => { const d = abs(a.s - b.s) % len; return min(d, len - d); };
  const all = f => Array.from({ length: n }, (_, i) => f(i));
  const win = (a, r, f) => { const w = round(r / step); return a.map((_, i) => { let v = a[i]; for (let k = -w; k <= w; k++) v = f(v, a[idx(i + k)]); return v; }); };

  // Three running means come close to a bell curve about r meters wide on each side.

  const soft = (a, r) => { const w = max(1, round(r / step)); for (let pass = 0; pass < 3; pass++) { let t = 0; const b = a; for (let k = -w; k <= w; k++) t += b[idx(k)]; a = b.map((_, i) => { const v = t / (2 * w + 1); t += b[idx(i + w + 1)] - b[idx(i - w)]; return v; }); } return a; };

  // Over the ground the height runs from point to point as a monotone cubic, flat at each peak and floor. A straight
  // stretch joins the points' absolute heights. on is 1 on stretches over the ground and 0 on straight ones.

  const N = pts.length, H = i => pts[i % N][2], K = i => knots[i % N] * len + (i >= N ? len : 0);
  const G = all(i => at(X[i], Z[i])), A = i => H(i) + G[idx(round(K(i) / step))];
  const slope = pts.map((_, i) => { const a = i || N, h0 = K(a) - K(a - 1), h1 = K(a + 1) - K(a), d0 = (H(a) - H(a - 1)) / h0, d1 = (H(a + 1) - H(a)) / h1; return d0 * d1 <= 0 ? 0 : 3 * (h0 + h1) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1); });
  const rel = [], line = [], on = [];
  for (let i = 0, from = 0; i < n; i++) {
    const s = i * step;
    while (from < N - 1 && K(from + 1) <= s) from++;
    const h = K(from + 1) - K(from), u = (s - K(from)) / h, a = H(from), b = H(from + 1);
    rel.push(a + (b - a) * u * u * (3 - 2 * u) + h * u * (1 - u) * ((1 - u) * slope[from] - u * slope[(from + 1) % N]));
    line.push(mix(A(from), A(from + 1), u));
    on.push(a > 0 && b > 0 ? 1 : 0);
  }

  // The two kinds blend over about 100 m round the point they share, and straight stretches round their corners.

  const span = soft(win(win(G, 260, max), 260, min), 72), light = soft(G, 20), blend = soft(on, 48), straight = soft(line, 50);
  let Y = soft(all(i => mix(straight[i], mix(light[i], max(span[i], G[i] - .5), ease(sat(rel[i] / 8))) + rel[i], blend[i])), 18);

  // The loop rises over the lines it crosses above the ground. The lifts fade out toward a portal, so the loop still
  // meets the ground there.

  const S = all(i => i * step), closed = a => [...a, a[0]], over = Y.map((y, i) => y - G[i]);
  const lifts = liftsOver({ X, Z, Y: closed(Y), S: [...S, len], n: n + 1 }, lines, gap, c => { const i = floor(c.s / step); return min(over[i], over[idx(i + 1)]) < 0; });
  Y = Y.map((y, i) => y + ease(sat(over[i] / 11)) * lifts.reduce((t, l) => t + l.h * hill(gap(l, { s: S[i] })), 0));

  // Between two points the loop is a cubic, so its direction has no corners.

  const cubic = (A, s) => {
    const p = wrap(s) / step, i = floor(p), u = p - i, a = A[idx(i - 1)], b = A[idx(i)], c = A[idx(i + 1)], d = A[idx(i + 2)], m = (c - a) / 2, q = (d - b) / 2, e = 2 * b - 2 * c + m + q, f = 3 * c - 3 * b - 2 * m - q;
    return [b + u * (m + u * (f + u * e)), (m + u * (2 * f + 3 * u * e)) / step];
  };
  function sample(s) {
    const [x, dx] = cubic(X, s), [y, dy] = cubic(Y, s), [z, dz] = cubic(Z, s), L = hypot(dx, dy, dz), ground = at(x, z);
    return { x, y, z, dir: [dx / L, dy / L, dz / L], under: y < ground, ground };
  }
  function near(x, z) {
    let best = { d: 1e18, s: 0 };
    for (let i = 0; i < n; i++) { const a = X[i], b = Z[i], dx = X[i + 1] - a, dz = Z[i + 1] - b, u = sat(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz)), d = (a + dx * u - x) ** 2 + (b + dz * u - z) ** 2; if (d < best.d) best = { d, s: (i + u) * step }; }
    const s = wrap(best.s), p = sample(s);
    return { s, x: p.x, y: p.y, z: p.z, dist: hypot(p.x - x, p.z - z) };
  }
  const grade = s => { const [, dx] = cubic(X, s), [, dy] = cubic(Y, s), [, dz] = cubic(Z, s); return dy / hypot(dx, dz); };
  const radius = s => { const [[, ax], [, az], [, bx], [, bz]] = [cubic(X, s - STEP), cubic(Z, s - STEP), cubic(X, s + STEP), cubic(Z, s + STEP)], turn = abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)); return turn < 1e-5 ? Infinity : 2 * STEP / turn; };

  const portals = [], high = Y.map((y, i) => y - G[i]);
  for (let i = 0; i < n; i++) {
    const a = high[i], b = high[idx(i + 1)];
    if ((a < 0) !== (b < 0)) { const s = (i + a / (a - b)) * step, p = sample(s); portals.push({ s, x: p.x, z: p.z, dir: p.dir, down: b < 0 }); }
  }
  portals.forEach((p, i) => { const q = portals[(i + (p.down ? -1 : 1) + portals.length) % portals.length]; p.out = portals.length > 1 ? (p.down ? wrap(p.s - q.s) : wrap(q.s - p.s)) : len; });

  // A span is shallow if the bore is not COVER meters under the ground by the middle, counted from either end.

  const spans = portals.flatMap((p, i) => {
    if (!p.down) return [];
    const s0 = p.s, s1 = portals[(i + 1) % portals.length].s, half = min(COVER.reach, wrap(s1 - s0) / 2), deep = way => { for (let k = 0; k <= half; k += 2) { const q = sample((way > 0 ? s0 : s1) + way * k); if (q.ground - q.y >= COVER.depth) return true; } return false; };
    return [{ s0, s1, shallow: !deep(1) || !deep(-1) }];
  });
  const along = (a, b) => a.s - b.s;
  return {
    len, sample, near, spans, portals, lifts: lifts.map(({ s, h }) => ({ s, h, short: h * (1 - ease(sat(over[idx(round(s / step))] / 11))) })), grade, radius,
    sights: sights.map(({ name, at: [x, z] }) => ({ s: near(x, z).s, name })).sort(along),
    hints: hints.map(({ kind, side, at: [x, z] }) => { const s = near(x, z).s, p = sample(s); return { s, kind, side, x: p.x, y: p.y, z: p.z, dir: p.dir }; }).sort(along),
  };
}
