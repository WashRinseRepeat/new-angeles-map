// The arithmetic of the kit's shapes, without three.js, because an import map does not reach into a worker. The page
// (solid.js) and shape.worker.js both run this file. The numbers match three's own BoxGeometry, CylinderGeometry and
// PolyhedronGeometry to the last bit: every step rounds to 32 bits where three's does. gen/shape-check.mjs compares them.

// The shape at hand: one entry per corner, before the triangles spread them out.

let P = new Float32Array(3 * 512), N = new Float32Array(3 * 512), count = 0;

function room(n) {
  count = n;
  if (P.length < n * 3) { P = new Float32Array(n * 3); N = new Float32Array(n * 3); }
}

// Turns and moves points and normals by a matrix without shear, given as 16 numbers. The normal matrix is three's
// Matrix3.getNormalMatrix().

function turn(P, N, n, e) {
  const a1 = e[0], a2 = e[1], a3 = e[2], b1 = e[4], b2 = e[5], b3 = e[6], c1 = e[8], c2 = e[9], c3 = e[10], t1 = c3 * b2 - b3 * c2, t2 = b3 * c1 - c3 * b1, t3 = c2 * b1 - b2 * c1, det = a1 * t1 + a2 * t2 + a3 * t3, d = det && 1 / det;
  const k0 = t1 * d, k3 = (a3 * c2 - c3 * a2) * d, k6 = (b3 * a2 - a3 * b2) * d, k1 = t2 * d, k4 = (c3 * a1 - a3 * c1) * d, k7 = (a3 * b1 - b3 * a1) * d, k2 = t3 * d, k5 = (a2 * c1 - c2 * a1) * d, k8 = (b2 * a1 - a2 * b1) * d;
  for (let i = 0; i < n * 3; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2], a = N[i], b = N[i + 1], c = N[i + 2];
    P[i] = e[0] * x + e[4] * y + e[8] * z + e[12];
    P[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
    P[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    const u = k0 * a + k3 * b + k6 * c, v = k1 * a + k4 * b + k7 * c, w = k2 * a + k5 * b + k8 * c, s = 1 / (Math.sqrt(u * u + v * v + w * w) || 1);
    N[i] = u * s; N[i + 1] = v * s; N[i + 2] = w * s;
  }
}

function move(P, N, n, x, y, z) {
  for (let i = 0; i < n * 3; i += 3) {
    P[i] += x; P[i + 1] += y; P[i + 2] += z;
    const a = N[i], b = N[i + 1], c = N[i + 2], s = 1 / (Math.sqrt(a * a + b * b + c * c) || 1);
    N[i] = a * s; N[i + 1] = b * s; N[i + 2] = c * s;
  }
}

// Small arrays share blocks. One buffer each would leave the browser hundreds of thousands to collect, in long stops.

const BLOCK = 1 << 17;
let block = null, used = BLOCK;
export function floats(n) {
  if (n > 4096) return new Float32Array(n);
  if (used + n > BLOCK) { block = new ArrayBuffer(BLOCK * 4); used = 0; }
  used += n;
  return new Float32Array(block, (used - n) * 4, n);
}

// The shape at hand as triangles, along an index: positions p and normals q.

function spread(idx) {
  const n = idx.length, p = floats(n * 3), q = floats(n * 3);
  for (let i = 0, j = 0; i < n; i++, j += 3) {
    const k = idx[i] * 3;
    p[j] = P[k]; p[j + 1] = P[k + 1]; p[j + 2] = P[k + 2];
    q[j] = N[k]; q[j + 1] = N[k + 1]; q[j + 2] = N[k + 2];
  }
  return { p, q };
}

// A cube of half size 1, side by side as BoxGeometry makes them: the axes of a side's width, height and depth, and the
// signs of all three.

const CP = [], CN = [], CI = [];
for (const [u, v, w, su, sv, sw] of [[2, 1, 0, -1, -1, 1], [2, 1, 0, 1, -1, -1], [0, 2, 1, 1, 1, 1], [0, 2, 1, 1, -1, -1], [0, 1, 2, 1, -1, 1], [0, 1, 2, -1, -1, -1]]) {
  const k = CP.length / 3;
  CI.push(k, k + 2, k + 1, k + 2, k + 3, k + 1);
  for (const b of [-1, 1]) for (const a of [-1, 1]) { const p = [0, 0, 0], q = [0, 0, 0]; p[u] = a * su; p[v] = b * sv; p[w] = q[w] = sw; CP.push(...p); CN.push(...q); }
}

// A box: up lifts it before the matrix m turns it, and x, y, z moves it last.

function box(w, h, d, up, m, x, y, z) {
  room(24);
  w /= 2; h /= 2; d /= 2;
  for (let i = 0; i < 72; i += 3) { P[i] = CP[i] * w; P[i + 1] = CP[i + 1] * h; P[i + 2] = CP[i + 2] * d; }
  if (up) for (let i = 1; i < 72; i += 3) P[i] += up;
  N.set(CN);

  // three turns the normals of a side with a negative size.

  if (w < 0 || h < 0 || d < 0) for (let i = 0; i < 72; i += 3) { if (w < 0) N[i] *= -1; if (h < 0) N[i + 1] *= -1; if (d < 0) N[i + 2] *= -1; }
  if (m) turn(P, N, 24, m);
  move(P, N, 24, x, y, z);
  return spread(CI);
}

// A drum round the y axis, top radius first, with its caps unless open. up, m, x, y and z as in box().

const RIMS = new Map(), RINGS = new Map();
function rim(seg) {
  let r = RIMS.get(seg);
  if (!r) RIMS.set(seg, r = Array.from({ length: seg + 1 }, (_, i) => { const a = i / seg * (Math.PI * 2) + 0; return [Math.sin(a), Math.cos(a)]; }));
  return r;
}
function ring(seg, top, foot) {
  const key = seg * 4 + top * 2 + foot;
  let a = RINGS.get(key);
  if (a) return a;
  a = [];
  const n = seg + 1;
  for (let i = 0; i < seg; i++) a.push(i, i + n, i + 1, i + n, i + n + 1, i + 1);
  let c = 2 * n;
  if (top) { for (let i = 0; i < seg; i++) a.push(c + seg + i, c + seg + i + 1, c + i); c += 2 * seg + 1; }
  if (foot) for (let i = 0; i < seg; i++) a.push(c + seg + i + 1, c + seg + i, c + i);
  RINGS.set(key, a = new Uint16Array(a));
  return a;
}
function drum(top, foot, h, seg, open, up, m, x, y, z) {
  seg = Math.floor(seg);
  const R = rim(seg), hasTop = !open && top > 0, hasFoot = !open && foot > 0, half = h / 2, slope = (foot - top) / h;
  room(2 * (seg + 1) + (2 * seg + 1) * (hasTop + hasFoot));
  let i = 0;
  const put = (a, b, c, u, v, w) => { P[i] = a; P[i + 1] = b; P[i + 2] = c; N[i] = u; N[i + 1] = v; N[i + 2] = w; i += 3; };
  for (let k = 0; k < 2; k++) {
    const r = k * (foot - top) + top;
    for (const [s, c] of R) { const l = 1 / (Math.sqrt(s * s + slope * slope + c * c) || 1); put(r * s, -k * h + half, r * c, s * l, slope * l, c * l); }
  }
  for (const [on, r, sign] of [[hasTop, top, 1], [hasFoot, foot, -1]]) if (on) {
    for (let k = 0; k < seg; k++) put(0, half * sign, 0, 0, sign, 0);
    for (const [s, c] of R) put(r * s, half * sign, r * c, 0, sign, 0);
  }
  if (up) move(P, N, count, 0, up, 0);
  if (m) turn(P, N, count, m);
  move(P, N, count, x, y, z);
  return spread(ring(seg, hasTop, hasFoot));
}

// Flat normals for loose triangles.

export function facets(p) {
  const n = p.length, q = floats(n);
  for (let i = 0; i < n; i += 9) {
    const x = p[i + 3], y = p[i + 4], z = p[i + 5], a = p[i + 6] - x, b = p[i + 7] - y, c = p[i + 8] - z, u = p[i] - x, v = p[i + 1] - y, w = p[i + 2] - z;
    q[i] = b * w - c * v; q[i + 1] = c * u - a * w; q[i + 2] = a * v - b * u;
    const d = q[i], e = q[i + 1], f = q[i + 2], s = 1 / (Math.sqrt(d * d + e * e + f * f) || 1);
    q[i] = q[i + 3] = q[i + 6] = d * s; q[i + 1] = q[i + 4] = q[i + 7] = e * s; q[i + 2] = q[i + 5] = q[i + 8] = f * s;
  }
  return q;
}

// A ball of triangles, as three's IcosahedronGeometry (kind 0) and OctahedronGeometry (kind 1) make it. The unit ball
// of each detail is kept in 64 bits, because three rounds only after the radius.

const T = (1 + Math.sqrt(5)) / 2, UNITS = new Map(), SOLIDS = [
  [[-1, T, 0, 1, T, 0, -1, -T, 0, 1, -T, 0, 0, -1, T, 0, 1, T, 0, -1, -T, 0, 1, -T, T, 0, -1, T, 0, 1, -T, 0, -1, -T, 0, 1],
    [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1]],
  [[1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1], [0, 2, 4, 0, 4, 3, 0, 3, 5, 0, 5, 2, 1, 2, 5, 1, 5, 3, 1, 3, 4, 1, 4, 2]],
];
function unit(kind, detail) {
  const key = kind * 100 + detail;
  if (UNITS.has(key)) return UNITS.get(key);
  const [at, idx] = SOLIDS[kind], n = detail + 1, out = [], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  for (let f = 0; f < idx.length; f += 3) {
    const [a, b, c] = [0, 1, 2].map(k => at.slice(idx[f + k] * 3, idx[f + k] * 3 + 3)), v = Array.from({ length: n + 1 }, (_, i) => {
      const p = mix(a, c, i / n), q = mix(b, c, i / n);
      return Array.from({ length: n - i + 1 }, (_, j) => (i === n ? p : mix(p, q, j / (n - i))));
    });
    for (let i = 0; i < n; i++) for (let j = 0; j < 2 * (n - i) - 1; j++) {
      const k = j >> 1;
      for (const [x, y, z] of j % 2 ? [v[i][k + 1], v[i + 1][k + 1], v[i + 1][k]] : [v[i][k + 1], v[i + 1][k], v[i][k]]) { const s = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); out.push(x * s, y * s, z * s); }
    }
  }
  const u = Float64Array.from(out);
  UNITS.set(key, u);
  return u;
}
function globe(kind, detail, r) {
  const u = unit(kind, detail), n = u.length, p = floats(n);
  for (let i = 0; i < n; i++) p[i] = u[i] * r;
  if (!detail) return { p, q: facets(p) };
  const q = floats(n);
  for (let i = 0; i < n; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2], s = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); q[i] = x * s; q[i + 1] = y * s; q[i + 2] = z * s; }
  return { p, q };
}

// ---------- recipes ----------

// A recipe is the list of numbers that makes one shape:
//   BOX, w, h, d, up, x, y, z, turned, and the matrix if turned
//   DRUM, top, foot, h, seg, open, up, x, y, z, turned, and the matrix if turned
//   BALL, kind, detail, r
// RAW stands for a shape whose arrays travel along.

export const BOX = 0, DRUM = 1, RAW = 2, BALL = 3;
const spun = (r, i) => (r[i] ? r.slice(i + 1, i + 17) : null);
export function make(r, i = 0) {
  if (r[i] === BALL) return globe(r[i + 1], r[i + 2], r[i + 3]);
  return r[i] === BOX ? box(r[i + 1], r[i + 2], r[i + 3], r[i + 4], spun(r, i + 8), r[i + 5], r[i + 6], r[i + 7]) : drum(r[i + 1], r[i + 2], r[i + 3], r[i + 4], !!r[i + 5], r[i + 6], spun(r, i + 10), r[i + 7], r[i + 8], r[i + 9]);
}
const length = (r, i) => { if (r[i] === BALL) return 4; const n = r[i] === BOX ? 8 : 10; return n + 1 + (r[i + n] ? 16 : 0); };

// How many vertices a recipe makes.

export function size(r) {
  if (r[0] === BOX) return 36;
  if (r[0] === BALL) return unit(r[1], r[2]).length / 3;
  const s = Math.floor(r[4]);
  return s * (6 + (r[5] ? 0 : 3 * (r[1] > 0) + 3 * (r[2] > 0)));
}

// Moves a made shape on: count steps from list[i], each 0, x, y, z or 1 and a matrix. Returns the place after them.

export const shift = (p, q, x, y, z) => move(p, q, p.length / 3, x, y, z);
export function carry(p, q, list, i, count) {
  while (count--) if (list[i++]) { turn(p, q, p.length / 3, list.slice(i, i += 16)); } else { shift(p, q, list[i], list[i + 1], list[i + 2]); i += 3; }
  return i;
}

// One paint for n vertices: r, g, b, win, glow, gloss, kind.

export function look(n, c) {
  const a = floats(n * 4);
  for (let i = 0; i < a.length; i += 4) { a[i] = c[3]; a[i + 1] = c[4]; a[i + 2] = c[5]; a[i + 3] = c[6]; }
  return a;
}
export function dye(n, [r, g, b]) {
  const a = floats(n * 3);
  for (let i = 0; i < a.length; i += 3) { a[i] = r; a[i + 1] = g; a[i + 2] = b; }
  return a;
}

// The bounding sphere of some points, round the middle of their box.

export function bounds(a) {
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, far = 0;
  for (let i = 0; i < a.length; i += 3) {
    const x = a[i], y = a[i + 1], z = a[i + 2];
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
    if (z < z0) z0 = z; if (z > z1) z1 = z;
  }
  const x = (x0 + x1) * .5, y = (y0 + y1) * .5, z = (z0 + z1) * .5;
  for (let i = 0; i < a.length; i += 3) { const u = x - a[i], v = y - a[i + 1], w = z - a[i + 2], d = u * u + v * v + w * w; if (d > far) far = d; }
  return { min: [x0, y0, z0], max: [x1, y1, z1], center: { x, y, z }, radius: Math.sqrt(far) };
}

// Half floats as three's DataUtils.toHalfFloat() makes them, by its tables.

const F = new Float32Array(1), U = new Uint32Array(F.buffer), BASE = new Uint32Array(512), CUT = new Uint32Array(512);
for (let i = 0; i < 256; i++) {
  const e = i - 127, [base, cut] = e < -27 ? [0, 24] : e < -14 ? [0x400 >> -e - 14, -e - 1] : e <= 15 ? [e + 15 << 10, 13] : e < 128 ? [0x7c00, 24] : [0x7c00, 13];
  BASE[i] = base; BASE[i | 256] = base | 0x8000;
  CUT[i] = CUT[i | 256] = cut;
}
export function half(v) {
  F[0] = Math.max(-65504, Math.min(65504, v));
  const f = U[0], e = f >> 23 & 511;
  return BASE[e] + ((f & 0x7fffff) >> CUT[e]);
}

// ---------- the copy for far views (far.js) ----------

// Shapes smaller than SMALL meters across are under a pixel or two from the far distance. Wires shorter than WIRE drop out.

const SMALL = 13, WIRE = 45;

// Attributes are stores of 32-bit floats that grow.

export class Store {
  a = new Float32Array(3072); n = 0;
  room(k) { if (this.n + k > this.a.length) { const a = new Float32Array(Math.max(this.a.length * 2, this.n + k)); a.set(this.a.subarray(0, this.n)); this.a = a; } }
  add(list) { this.room(list.length); this.a.set(list, this.n); this.n += list.length; }
}

// Clusters a shape's vertices on a grid of cell meters. Each cell keeps its first vertex, so corners stay on the
// shape. Triangles that collapse or repeat go. Pushes the kept vertices' values into out[name]. g is { index, center,
// attributes: { name: { array, itemSize } } }, and m, if given, turns and moves the result.

export function thin(g, names, cell, out, m = null) {
  const idx = g.index, P = g.attributes.position.array, n = idx ? idx.length : P.length / 3, few = n <= 96, cells = [], first = few ? null : new Map(), kept = [], seen = new Set(), to = names.map(k => { const a = g.attributes[k]; return { o: out[k], from: a.array, s: a.itemSize, at: k === 'position', m: m && a.itemSize === 3 && k !== 'color' ? m : null }; }), id = [0, 0, 0], v = [0, 0, 0], c = g.center;
  const slot = i => {
    const key = (Math.round((P[i * 3] - c.x) / cell) + 4096) * 67108864 + (Math.round((P[i * 3 + 1] - c.y) / cell) + 4096) * 8192 + Math.round((P[i * 3 + 2] - c.z) / cell) + 4096;
    if (few) { const s = cells.indexOf(key); if (s >= 0) return s; cells.push(key); return kept.push(i) - 1; }
    let s = first.get(key);
    if (s === undefined) { first.set(key, s = kept.length); kept.push(i); }
    return s;
  };
  for (let t = 0; t < n; t += 3) {
    for (let k = 0; k < 3; k++) { v[k] = idx ? idx[t + k] : t + k; id[k] = slot(v[k]); }
    if (id[0] === id[1] || id[1] === id[2] || id[0] === id[2]) continue;
    const [i, j, l] = id, lo = Math.min(i, j, l), hi = Math.max(i, j, l), key = lo * 2 ** 34 + (i + j + l - lo - hi) * 2 ** 17 + hi;
    if (seen.has(key)) continue;
    seen.add(key);
    for (const { o, from, s, at, m } of to) {
      o.room(s * 3);
      for (let k = 0; k < 3; k++) {
        const i = (at ? kept[id[k]] : v[k]) * s;
        if (!m) { for (let q = i, e = i + s; q < e; q++) o.a[o.n++] = from[q]; continue; }
        const x = from[i], y = from[i + 1], z = from[i + 2], a = m[0] * x + m[4] * y + m[8] * z, b = m[1] * x + m[5] * y + m[9] * z, c = m[2] * x + m[6] * y + m[10] * z;
        if (at) { o.a[o.n++] = a + m[12]; o.a[o.n++] = b + m[13]; o.a[o.n++] = c + m[14]; } else { const l = 1 / (Math.sqrt(a * a + b * b + c * c) || 1); o.a[o.n++] = a * l; o.a[o.n++] = b * l; o.a[o.n++] = c * l; }
      }
    }
  }
}

// ---------- one job ----------

const LOOK = ['position', 'normal', 'color', 'aLook'], cellOf = r => Math.min(26, Math.max(6, r * .14));
const spray = (a, [x, y, z], from, n) => { for (let i = from * 3, e = i + n * 3; i < e; i += 3) { a[i] = x; a[i + 1] = y; a[i + 2] = z; } };
const stores = () => Object.fromEntries(LOOK.map(k => [k, new Store()]));

// Makes the shapes of a list (encode() in solid.js) and merges them. raw holds the arrays of its RAW shapes, and n the
// vertices of its plain and its thin shapes (px in kit.js).
//
// Gives { sets: [plain, thin] }, packed for the graphics card: normals in bytes, color and look as half floats in one
// array, and the bounds. With far ({ glow, copies }) it adds the far copy of the solid shapes and of the thin ones. With
// loose set it gives { loose }, the arrays as they are, in 32-bit floats.
//
// rest() lets the page draw between shapes. The worker needs none.

export async function work({ list, raw, n, far, loose }, rest = () => {}) {
  const all = n[0] + n[1], L4 = loose && { position: new Float32Array(all * 3), normal: new Float32Array(all * 3), color: new Float32Array(all * 3), aLook: new Float32Array(all * 4), ...n[1] ? { aSlim: new Float32Array(all * 3) } : {} };
  const sets = loose ? [] : n.map((n, i) => n && { position: new Float32Array(n * 3), normal: new Int8Array(n * 4), both: new Uint16Array(n * 8), slim: i ? new Float32Array(n * 3) : null, at: 0, was: new Float32Array(7).fill(NaN), now: new Uint16Array(7) });
  const solid = far && stores(), wires = far && { ...stores(), aSlim: new Store() };
  let i = 0, at = 0, put = 0;
  while (i < list.length) {
    const wait = rest();
    if (wait) await wait;
    let A, B, C, L, paint = null;
    if (list[i] === RAW) {
      const m = list[i + 1];
      A = raw.subarray(at, at += m * 3); B = raw.subarray(at, at += m * 3); C = raw.subarray(at, at += m * 3); L = raw.subarray(at, at += m * 4);
      i += 2;
    } else {
      ({ p: A, q: B } = make(list, i));
      i += length(list, i);
      paint = Float32Array.from(list.subarray(i, i += 7));
      i = carry(A, B, list, i + 1, list[i]);
    }
    const m = A.length / 3, slim = list[i++] ? list.subarray(i, i += 3) : null, ball = list[i++] ? { center: { x: list[i], y: list[i + 1], z: list[i + 2] }, radius: list[(i += 4) - 1] } : null;
    if (loose) {
      C ??= dye(m, paint); L ??= look(m, paint);
      L4.position.set(A, put * 3); L4.normal.set(B, put * 3); L4.color.set(C, put * 3); L4.aLook.set(L, put * 4);
      if (slim) spray(L4.aSlim, slim, put, m);
      put += m;
      continue;
    }
    if (far) {
      const { center, radius } = ball ?? bounds(A);
      if (slim ? radius * 2 >= WIRE && !slim[2] : radius * 2 > SMALL) {
        C ??= dye(m, paint); L ??= look(m, paint);
        const arrays = { position: A, normal: B, color: C, aLook: L };
        if (slim) { for (const k of LOOK) wires[k].add(arrays[k]); for (let k = 0; k < m; k++) wires.aSlim.add(slim); }
        else thin({ center, attributes: Object.fromEntries(LOOK.map(k => [k, { array: arrays[k], itemSize: k === 'aLook' ? 4 : 3 }])) }, LOOK, cellOf(radius), solid);
      }
    }
    const S = sets[slim ? 1 : 0], { normal, both, was, now } = S;
    S.position.set(A, S.at * 3);
    if (slim) spray(S.slim, slim, S.at, m);
    if (paint) for (let k = 0; k < 7; k++) if (paint[k] !== was[k]) now[k] = half(was[k] = paint[k]);
    for (let k = 0, j = 0, l = 0, s = S.at * 4, h = S.at * 8; k < m; k++, j += 3, l += 4, s += 4, h += 8) {
      normal[s] = Math.round(B[j] * 127); normal[s + 1] = Math.round(B[j + 1] * 127); normal[s + 2] = Math.round(B[j + 2] * 127);
      if (!paint) {
        for (let q = 0; q < 3; q++) if (C[j + q] !== was[q]) now[q] = half(was[q] = C[j + q]);
        for (let q = 0; q < 4; q++) if (L[l + q] !== was[q + 3]) now[q + 3] = half(was[q + 3] = L[l + q]);
      }
      both[h] = now[0]; both[h + 1] = now[1]; both[h + 2] = now[2];
      both[h + 4] = now[3]; both[h + 5] = now[4]; both[h + 6] = now[5]; both[h + 7] = now[6];
    }
    S.at += m;
  }
  if (loose) return { loose: L4 };
  const out = { sets: sets.map(S => S && { position: S.position, normal: S.normal, both: S.both, slim: S.slim, ball: bounds(S.position) }) };
  if (far) {
    for (const { g, radius, places } of far.copies) for (const m of places) {
      const wait = rest();
      if (wait) await wait;
      const r = radius * Math.sqrt(m[0] * m[0] + m[1] * m[1] + m[2] * m[2]);
      if (r * 2 > SMALL) thin(g, LOOK, cellOf(r) * radius / r, solid, m);
    }
    out.far = [solid, wires].map(o => ({ ...Object.fromEntries(Object.entries(o).map(([k, s]) => [k, s.a.slice(0, s.n)])), aFar: new Float32Array(o.position.n / 3).fill(far.glow) }));
  }
  return out;
}
