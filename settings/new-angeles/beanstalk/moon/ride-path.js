// The paths of the tube-lev: every line, belt and road of plan.json with its heights, and the routes of the
// rides. Plain JS without three.js or the page, so the engine and the planner (tools/heinlein) get the same numbers.
// at(x, z) is the ground's height. Meters, x east, y up, z south.

import { corridor, resolveLine, stationEnds } from './ends.js';
import { DWELL, END_DWELL } from './ride-time.js';

const { abs, exp, floor, hypot, max, min, round } = Math;
const mix = (a, b, k) => a + (b - a) * k, sat = v => min(1, max(0, v)), ease = k => k * k * (3 - 2 * k);

// The network and the rides take seconds on a phone, and every kit on a route asks for them. keep() holds the last
// results per height function, keyed by the content that made them, so an edited plan gets new paths.

const KEPT = new WeakMap(), IDS = new WeakMap();
let nextId = 0;
const idOf = o => { if (!IDS.has(o)) IDS.set(o, ++nextId); return IDS.get(o); };
const listKey = list => list.map(idOf).join(',');
function keep(at, key, make) {
  let m = KEPT.get(at);
  if (!m) KEPT.set(at, (m = new Map()));
  if (!m.has(key)) {
    m.set(key, make());
    if (m.size > 24) m.delete(m.keys().next().value);
  }
  return m.get(key);
}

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
  if (pts.length === 2 && !closed) { knots?.push(0, 1); const n = max(1, round(hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) / step)); return Array.from({ length: n + 1 }, (_, i) => [mix(pts[0][0], pts[1][0], i / n), mix(pts[0][1], pts[1][1], i / n)]); }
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
const hill = (d, { flat = 0, ramp = RAMP } = {}) => exp(-((max(0, d - flat) / ramp) ** 2));

// Where path p crosses path q in plan: s along p, the point, and the height of each there. q's segments sit in cells
// of GRID meters, and a segment of p tests only those in the cells its box covers.

const GRID = 160, cell = (a, b) => (a + 32768) * 65536 + b + 32768;
const span = (u, v) => [floor(min(u, v) / GRID), floor(max(u, v) / GRID)];
function cellsOf(q) {
  const m = new Map();
  for (let j = 0; j + 1 < q.n; j++) {
    const [x0, x1] = span(q.X[j], q.X[j + 1]), [z0, z1] = span(q.Z[j], q.Z[j + 1]);
    for (let a = x0; a <= x1; a++) for (let b = z0; b <= z1; b++) { const k = cell(a, b); if (!m.has(k)) m.set(k, []); m.get(k).push(j); }
  }
  return m;
}

export function crossings(p, q) {
  const out = [], box = o => [o.X, o.Z].map(a => a.reduce((b, v) => [min(b[0], v), max(b[1], v)], [1e9, -1e9])), [a, b] = [p.box ??= box(p), q.box ??= box(q)];
  if ([0, 1].some(k => a[k][0] > b[k][1] || b[k][0] > a[k][1])) return out;
  const grid = (q.grid ??= cellsOf(q)), seen = new Int32Array(q.n).fill(-1), near = [];
  for (let i = 0; i + 1 < p.n; i++) {
    const x = p.X[i], z = p.Z[i], dx = p.X[i + 1] - x, dz = p.Z[i + 1] - z, [x0, x1] = span(x, x + dx), [z0, z1] = span(z, z + dz);
    near.length = 0;
    for (let c = x0; c <= x1; c++) for (let d = z0; d <= z1; d++) for (const j of grid.get(cell(c, d)) ?? []) if (seen[j] !== i) { seen[j] = i; near.push(j); }
    near.sort((u, v) => u - v);
    for (const j of near) {
      const ex = q.X[j + 1] - q.X[j], ez = q.Z[j + 1] - q.Z[j], fx = q.X[j] - x, fz = q.Z[j] - z, den = dx * ez - dz * ex;
      if (!den) continue;
      const u = (fx * ez - fz * ex) / den, v = (fx * dz - fz * dx) / den;
      if (u >= 0 && u < 1 && v >= 0 && v < 1) out.push({ q, s: mix(p.S[i], p.S[i + 1], u), x: x + dx * u, z: z + dz * u, y: mix(p.Y[i], p.Y[i + 1], u), qy: mix(q.Y[j], q.Y[j + 1], v) });
    }
  }
  return out;
}

// The lifts that carry path p over the others: { s, x, z, h }, h meters at the crossing. apart(a, b) is the distance
// between two crossings, skip(c) leaves one out. level(c) makes a lift flat round a stop: { s, flat, ramp }, the middle of
// the flat stretch, the meters to each side of it and the ramp's width.

export function liftsOver(p, others, apart, skip, level = () => null) {
  const lifts = [], found = others.flatMap(q => crossings(p, q).map(c => ({ ...c, top: c.qy + CLEAR[q.kind] })));
  for (const c of found.sort((a, b) => a.s - b.s)) {
    if (skip(c)) continue;
    const h = c.top - c.y - lifts.reduce((t, l) => t + l.h * hill(apart(l, c), l), 0);
    if (h > .05) lifts.push({ s: c.s, at: c.s, x: c.x, z: c.z, h, ...level(c, h) });
  }
  return lifts;
}

// ---------- the lines, belts and roads ----------

// The share of a low stretch (cut) at u of a line, 0 to 1. The line's len0 is its length from point to point.

export const inCut = (l, u) => { for (const [a, b] of l.cut ?? []) { const e = 150 / l.len0; if (u > a && u < b) return sat(min(u - a, b - u) / e); } return 0; };

// Every path of plan.json but the rides. A line rises over the belts, the launch track, the corridor to Angel Arena and
// the lines before it in the list. Each line's path has l, the line with its points resolved, and lifts. all lists
// everything that a tube has to cross.

export function network(plan, at) {
  const { rides, ride, ...rest } = plan;
  return keep(at, 'net ' + JSON.stringify(rest), () => makeNetwork(plan, at));
}
function makeNetwork(plan, at) {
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

// ---------- the rides ----------

// Every ride of a plan. A version 1 plan holds one loop under "ride".

export const ridesOf = plan => plan.rides ?? (plan.ride ? [{ id: 'loop', name: 'Tube-lev Loop', closed: true, color: '#69f0ae', music: { key: 'moon-tubelev', mood: 'smooth driving electronic, a glass train gliding across the Moon and down through tunnels' }, pts: plan.ride.pts, stops: [], sights: plan.ride.sights, hints: plan.ride.hints }] : []);

// The path of every ride, in the plan's order, with its id and name. Each ride also rises over the rides before it in the list.

export function ridePaths(plan, at, lines = network(plan, at).all) {
  return keep(at, `rides ${listKey(lines)} ${JSON.stringify(ridesOf(plan))}`, () => makeRides(plan, at, lines));
}
function makeRides(plan, at, lines) {
  const paths = [];
  for (const ride of ridesOf(plan)) paths.push(Object.assign(routePath(ride, at, [...lines, ...paths.map(p => p.track)]), { id: ride.id, name: ride.name }));
  return paths;
}

// ---------- interchanges ----------

// Stops of two rides join when they have the same name, lie within JOIN meters in plan and meet in one of two ways.
// Stacked, their tubes lie STACK meters or more apart in height. Side by side, both lie over or both under the ground,
// SIDES meters apart, and run within PARALLEL degrees of each other over the whole platform.

export const JOIN = 60, STACK = 10, SIDES = [8, 40], PARALLEL = 25;
export const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

// How two stops stand to each other: { kind, dist, gap, angle }. kind is 'stacked', 'side' or null. dist is the way
// between the stops in plan, or between the tracks for two that run side by side. q is the path's sample at the stop.

export function meet(a, b) {
  const dist = hypot(a.q.x - b.q.x, a.q.z - b.q.z), gap = abs(a.q.y - b.q.y), way = ({ dir: [x, , z] }) => Math.atan2(x, z), turn = abs(Math.sin(way(a.q) - way(b.q))), angle = Math.asin(min(1, turn)) * 180 / Math.PI;
  if (gap >= STACK) return { kind: dist <= JOIN ? 'stacked' : null, dist, gap, angle };
  const tracks = angle <= PARALLEL ? b.path.near(a.q.x, a.q.z).dist : dist;
  return { kind: dist <= JOIN && a.q.under === b.q.under && angle <= PARALLEL && tracks >= SIDES[0] && tracks <= SIDES[1] ? 'side' : null, dist: tracks, gap, angle };
}

// Every interchange of the rides: [{ name, kind, stops: [{ ride, s, q }] }]. ride is the index in paths, and q the
// path's sample at the stop. Stacked stops come lowest first, the others in the plan's order. Three or more may join if
// they are all side by side or all STACK meters apart in height. Side by side goes first, so a third ride that crosses
// over such a pair keeps a station of its own.

export function interchanges(paths) {
  const all = paths.flatMap((path, ride) => path.stops.map(o => ({ ride, path, name: o.name, s: o.s, q: path.sample(o.s) }))), seen = new Set(), out = [];
  for (const kind of ['side', 'stacked']) for (const first of all) {
    if (seen.has(first)) continue;
    const group = [first];
    for (const a of group) for (const b of all) {
      if (seen.has(b) || group.some(o => o.ride === b.ride) || !sameName(a.name, b.name) || meet(a, b).kind !== kind) continue;
      if (kind === 'side' || group.every(o => abs(o.q.y - b.q.y) >= STACK)) group.push(b);
    }
    if (group.length < 2) continue;
    for (const o of group) seen.add(o);
    out.push({ name: first.name, kind, stops: group.sort((a, b) => (kind === 'stacked' ? a.q.y - b.q.y : a.ride - b.ride)).map(({ ride, s, q }) => ({ ride, s, q })) });
  }
  return out;
}

// The stretches of a route above the ground or less than deep meters under it, as paths { X, Y, Z, n }. Buildings and
// pylons keep clear of them.

export function shallows({ track: { X, Y, Z, S, n }, sample }, deep = 16) {
  const out = [];
  let run = null;
  for (let i = 0; i < n; i++) {
    if (Y[i] - sample(S[i]).ground < -deep) { run = null; continue; }
    if (!run) out.push(run = { X: [], Y: [], Z: [], n: 0 });
    run.X.push(X[i]); run.Y.push(Y[i]); run.Z.push(Z[i]); run.n++;
  }
  return out;
}

// Whether path p comes within d meters of a point in plan. Only the segments in the cells round the point can.

export function passes(p, x, z, d) {
  const grid = (p.grid ??= cellsOf(p)), [x0, x1] = span(x - d, x + d), [z0, z1] = span(z - d, z + d);
  for (let c = x0; c <= x1; c++) for (let e = z0; e <= z1; e++) for (const i of grid.get(cell(c, e)) ?? []) {
    const a = p.X[i], b = p.Z[i], dx = p.X[i + 1] - a, dz = p.Z[i + 1] - b, u = sat(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz));
    if (hypot(a + dx * u - x, b + dz * u - z) < d) return true;
  }
  return false;
}

// The path of the ride "loop", or of the first ride.

export function ridePath(plan, at, lines) {
  return ridePaths(plan, at, lines)[Math.max(0, ridesOf(plan).findIndex(r => r.id === 'loop'))];
}

// The path of one ride. lines are the paths it rises over, network(plan, at).all. s runs in meters along the plan of
// the route and is 0 at the first point. On a loop s wraps round. On a line sample() runs straight on past 0 and len.
//
// Each point lies y over the ground under it, or -y under it. A stretch between two points over the ground keeps its
// height over the ground and bridges hollows as the lines do. Every other stretch runs straight from point to point,
// through hills and across craters. The route is in a tunnel wherever it runs below the ground.
//
//   sample(s)   { x, y, z, dir, under, ground }: y absolute, dir a unit tangent, ground the ground's height there
//   closed      true for a loop, false for a line
//   near(x, z)  { s, x, y, z, dist }: the route's nearest point in plan
//   spans       [{ s0, s1, shallow }] underground, s0 > s1 when one runs past a loop's start. On a line one may start at
//               0 or end at len, with no portal there
//   portals     [{ s, x, z, dir, down, out }] where the route meets the ground, down when the ride goes under there,
//               out the length of the open stretch on its outer side
//   stops       [{ s, name, dwell, under, x, z }] in the order of the ride, dwell in seconds
//   sights      [{ s, name }] and hints [{ s, kind, side, x, y, z, dir }], in the order of the ride
//   track       the route as a path { X, Y, Z, S, n, kind, stops } that a later ride rises over
//   lifts       [{ s, h, short }] where it rises over a line, short the meters a nearby portal leaves it lacking
//   grade(s)    height per meter    radius(s)  the bend's radius in plan, Infinity when straight

const STEP = 12;

// A portal needs a bore this many meters under the ground, at most reach meters behind it.

export const COVER = { depth: 7.6, reach: 700 };

// A portal's ramp, in meters from the portal into the tunnel: open, where the trench starts, hood, where the bore does,
// and shut, where the ground closes over it. into is 1 when the ride goes under there. down(h) is where the tube's center
// lies h over the ground, or over the height that at(x, z) gives.

export function rampOf({ sample }, { s, down, out }) {
  const into = down ? 1 : -1, find = (h, at = null) => { let k = -min(400, out / 2); for (; k < COVER.reach; k += 1) { const q = sample(s + into * k); if (q.y - (at ? at(q.x, q.z) : q.ground) <= h) break; } return k; };
  return { into, open: find(4.4), hood: find(-3.6), shut: find(-COVER.depth), find };
}

// Where the route rises over another ride at a stop they share, the lift is level LEVEL meters to each side of the stop.
// Its ramps are wide enough to stay under 11 %.

const LEVEL = 55;

// A line's track runs TAIL meters past its first and last stops. trackEnds() gives both ends of the track along the route.

export const TAIL = 63;
export const trackEnds = ({ closed, len, stops }) => (closed ? [0, len] : [Math.min(0, (stops[0]?.s ?? TAIL) - TAIL), Math.max(len, (stops.at(-1)?.s ?? 0) + TAIL)]);

export function routePath(ride, at, lines) {
  const { pts, closed = true, stops = [], sights = [], hints = [] } = ride;
  return keep(at, `route ${listKey(lines)} ${JSON.stringify({ pts, closed, stops, sights, hints })}`, () => makeRoute(ride, at, lines));
}
function makeRoute({ pts, closed = true, stops = [], sights = [], hints = [] }, at, lines) {
  const knots = [], ring = curve(pts, STEP, closed, knots), n = ring.length - 1, X = ring.map(p => p[0]), Z = ring.map(p => p[1]);
  let len = 0;
  for (let i = 0; i < n; i++) len += hypot(X[i + 1] - X[i], Z[i + 1] - Z[i]);

  // A loop has n points, a line one more. idx keeps an index on the route. pick reads past a line's end by running on
  // in the same direction, so smoothing keeps the end's height and slope.

  const step = len / n, m = closed ? n : n + 1, idx = i => (closed ? ((i % n) + n) % n : min(n, max(0, i))), wrap = s => (closed ? ((s % len) + len) % len : min(len, max(0, s)));
  const pick = (a, i) => (closed || (i >= 0 && i <= n) ? a[idx(i)] : i < 0 ? 2 * a[0] - a[min(n, -i)] : 2 * a[n] - a[max(0, 2 * n - i)]);
  const gap = (a, b) => { const d = abs(a.s - b.s); return closed ? min(d % len, len - d % len) : d; };
  const all = f => Array.from({ length: m }, (_, i) => f(i));
  const win = (a, r, f) => { const w = round(r / step); return a.map((_, i) => { let v = a[i]; for (let k = -w; k <= w; k++) v = f(v, pick(a, i + k)); return v; }); };

  // Three running means come close to a bell curve about r meters wide on each side.

  const soft = (a, r) => { const w = max(1, round(r / step)); for (let pass = 0; pass < 3; pass++) { let t = 0; const b = a; for (let k = -w; k <= w; k++) t += pick(b, k); a = b.map((_, i) => { const v = t / (2 * w + 1); t += pick(b, i + w + 1) - pick(b, i - w); return v; }); } return a; };

  // Over the ground the height runs from point to point as a monotone cubic, flat at each peak and floor and at a
  // line's ends. A straight stretch joins the points' absolute heights. on is 1 on stretches over the ground and 0 on
  // straight ones.

  const N = pts.length, H = i => pts[i % N][2], K = i => knots[i % N] * len + (i >= N ? len : 0);
  const G = all(i => at(X[i], Z[i])), A = i => H(i) + G[idx(round(K(i) / step))];
  const slope = pts.map((_, i) => { if (!closed && (!i || i === N - 1)) return 0; const a = i || N, h0 = K(a) - K(a - 1), h1 = K(a + 1) - K(a), d0 = (H(a) - H(a - 1)) / h0, d1 = (H(a + 1) - H(a)) / h1; return d0 * d1 <= 0 ? 0 : 3 * (h0 + h1) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1); });
  const rel = [], line = [], on = [];
  for (let i = 0, from = 0; i < m; i++) {
    const s = i * step;
    while (from < (closed ? N - 1 : N - 2) && K(from + 1) <= s) from++;
    const h = K(from + 1) - K(from), u = (s - K(from)) / h, a = H(from), b = H(from + 1);
    rel.push(a + (b - a) * u * u * (3 - 2 * u) + h * u * (1 - u) * ((1 - u) * slope[from] - u * slope[(from + 1) % N]));
    line.push(mix(A(from), A(from + 1), u));
    on.push(a > 0 && b > 0 ? 1 : 0);
  }

  // The two kinds blend over about 100 m round the point they share, and straight stretches round their corners.

  const span = soft(win(win(G, 260, max), 260, min), 72), light = soft(G, 20), blend = soft(on, 48), straight = soft(line, 50);
  let Y = soft(all(i => mix(straight[i], mix(light[i], max(span[i], G[i] - .5), ease(sat(rel[i] / 8))) + rel[i], blend[i])), 18);

  // The route rises over the lines it crosses above the ground. The lifts fade out toward a portal, so it still
  // meets the ground there.

  const S = all(i => i * step), whole = a => (closed ? [...a, a[0]] : a), over = Y.map((y, i) => y - G[i]);
  const flat = { X, Z, Y: whole(Y), S: closed ? [...S, len] : S, n: n + 1 };
  function level(c, h) {
    const o = c.q.stops && stops.find(o => hypot(o.at[0] - c.x, o.at[1] - c.z) < 2 * JOIN && c.q.stops.some(q => sameName(q.name, o.name) && hypot(o.at[0] - q.x, o.at[1] - q.z) <= JOIN));
    if (!o) return null;
    let d = nearest(...o.at).s - c.s;
    if (closed) d -= len * round(d / len);
    const a = min(0, d - LEVEL), b = max(0, d + LEVEL);
    return { s: wrap(c.s + (a + b) / 2), flat: (b - a) / 2, ramp: max(RAMP, h * 8) };
  }
  const lifts = liftsOver(flat, lines, gap, c => { const i = floor(c.s / step); return min(over[i], over[idx(i + 1)]) < 0; }, level);
  Y = Y.map((y, i) => y + ease(sat(over[i] / 11)) * lifts.reduce((t, l) => t + l.h * hill(gap(l, { s: S[i] }), l), 0));

  // Between two points the route is a cubic, so its direction has no corners.

  const cubic = (A, s) => {
    const p = wrap(s) / step, i = closed ? floor(p) : min(n - 1, floor(p)), u = p - i, [a, b, c, d] = [-1, 0, 1, 2].map(k => pick(A, i + k)), m = (c - a) / 2, q = (d - b) / 2, e = 2 * b - 2 * c + m + q, f = 3 * c - 3 * b - 2 * m - q;
    return [b + u * (m + u * (f + u * e)), (m + u * (2 * f + 3 * u * e)) / step];
  };
  function sample(s) {
    let [x, dx] = cubic(X, s), [y, dy] = cubic(Y, s), [z, dz] = cubic(Z, s);
    const past = closed ? 0 : s - wrap(s);
    if (past) { x += dx * past; y += dy * past; z += dz * past; }
    const L = hypot(dx, dy, dz), ground = at(x, z);
    return { x, y, z, dir: [dx / L, dy / L, dz / L], under: y < ground, ground };
  }
  function nearest(x, z) {
    let best = { d: 1e18, s: 0 };
    for (let i = 0; i < n; i++) { const a = X[i], b = Z[i], dx = X[i + 1] - a, dz = Z[i + 1] - b, u = sat(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz)), d = (a + dx * u - x) ** 2 + (b + dz * u - z) ** 2; if (d < best.d) best = { d, s: (i + u) * step }; }
    return best;
  }
  function near(x, z) {
    const s = wrap(nearest(x, z).s), p = sample(s);
    return { s, x: p.x, y: p.y, z: p.z, dist: hypot(p.x - x, p.z - z) };
  }
  const grade = s => { const [, dx] = cubic(X, s), [, dy] = cubic(Y, s), [, dz] = cubic(Z, s); return dy / hypot(dx, dz); };
  const radius = s => { const [[, ax], [, az], [, bx], [, bz]] = [cubic(X, s - STEP), cubic(Z, s - STEP), cubic(X, s + STEP), cubic(Z, s + STEP)], turn = abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)); return turn < 1e-5 ? Infinity : (closed ? 2 * STEP : wrap(s + STEP) - wrap(s - STEP)) / turn; };

  const portals = [], high = Y.map((y, i) => y - G[i]);
  for (let i = 0; i < n; i++) {
    const a = high[i], b = high[idx(i + 1)];
    if ((a < 0) !== (b < 0)) { const s = (i + a / (a - b)) * step, p = sample(s); portals.push({ s, x: p.x, z: p.z, dir: p.dir, down: b < 0 }); }
  }
  if (!closed) portals.forEach((p, i) => { p.out = p.down ? p.s - (portals[i - 1]?.s ?? 0) : (portals[i + 1]?.s ?? len) - p.s; });
  else portals.forEach((p, i) => { const q = portals[(i + (p.down ? -1 : 1) + portals.length) % portals.length]; p.out = portals.length > 1 ? (p.down ? wrap(p.s - q.s) : wrap(q.s - p.s)) : len; });

  // A span is shallow if the bore is not COVER meters under the ground by the middle, counted from either portal.

  const bores = portals.flatMap((p, i) => (p.down ? [[p.s, closed ? portals[(i + 1) % portals.length].s : portals[i + 1]?.s ?? len]] : []));
  if (!closed && high[0] < 0) bores.unshift([0, portals[0]?.s ?? len]);
  const spans = bores.map(([s0, s1]) => {
    const half = min(COVER.reach, wrap(s1 - s0) / 2), deep = way => { for (let k = 0; k <= half; k += 2) { const q = sample((way > 0 ? s0 : s1) + way * k); if (q.ground - q.y >= COVER.depth) return true; } return false; };
    return { s0, s1, shallow: ((closed || s0 > 0) && !deep(1)) || ((closed || s1 < len) && !deep(-1)) };
  });
  const along = (a, b) => a.s - b.s;

  // A line turns back at its first and last stops.

  const halts = stops.map(({ name, dwell, at: [x, z] }) => { const { s } = near(x, z), p = sample(s); return { s, name, dwell, under: p.under, x: p.x, z: p.z }; }).sort(along);
  halts.forEach((h, i) => { h.dwell ??= !closed && (!i || i === halts.length - 1) ? END_DWELL : DWELL; });
  return {
    len, closed, sample, near, spans, portals, stops: halts, track: { X: whole(X), Y: whole(Y), Z: whole(Z), S: closed ? [...S, len] : S, n: n + 1, kind: 'line', stops: halts }, lifts: lifts.map(({ at: s, h }) => ({ s, h, short: h * (1 - ease(sat(over[idx(round(s / step))] / 11))) })), grade, radius,
    sights: sights.map(({ name, at: [x, z] }) => ({ s: near(x, z).s, name })).sort(along),
    hints: hints.map(({ kind, side, at: [x, z] }) => { const s = near(x, z).s, p = sample(s); return { s, kind, side, x: p.x, y: p.y, z: p.z, dir: p.dir }; }).sort(along),
  };
}
