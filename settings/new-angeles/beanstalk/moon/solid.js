// Fast builders for the kit's shapes (kit.js). The colony has 24 million vertices, so these write plain arrays where
// three.js makes a geometry, an index and a copy per shape. The numbers match three's own BoxGeometry and
// CylinderGeometry to the last bit: every step rounds to 32 bits where three's does.

import * as THREE from 'three';

const _n = new THREE.Matrix3(), _c = new THREE.Color();

// The shape at hand: one entry per corner, before the triangles spread them out.

let P = new Float32Array(3 * 512), N = new Float32Array(3 * 512), count = 0;

function room(n) {
  count = n;
  if (P.length < n * 3) { P = new Float32Array(n * 3); N = new Float32Array(n * 3); }
}

// Turns and moves points and normals by a matrix without shear.

function turn(P, N, n, m) {
  const e = m.elements, k = _n.getNormalMatrix(m).elements;
  for (let i = 0; i < n * 3; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2], a = N[i], b = N[i + 1], c = N[i + 2];
    P[i] = e[0] * x + e[4] * y + e[8] * z + e[12];
    P[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
    P[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    const u = k[0] * a + k[3] * b + k[6] * c, v = k[1] * a + k[4] * b + k[7] * c, w = k[2] * a + k[5] * b + k[8] * c, s = 1 / (Math.sqrt(u * u + v * v + w * w) || 1);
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
function floats(n) {
  if (n > 4096) return new Float32Array(n);
  if (used + n > BLOCK) { block = new ArrayBuffer(BLOCK * 4); used = 0; }
  used += n;
  return new Float32Array(block, (used - n) * 4, n);
}

const attr = (a, size) => new THREE.BufferAttribute(a, size);

// The shape at hand as triangles, along an index.

function spread(idx) {
  const n = idx.length, p = floats(n * 3), q = floats(n * 3), g = new THREE.BufferGeometry();
  for (let i = 0, j = 0; i < n; i++, j += 3) {
    const k = idx[i] * 3;
    p[j] = P[k]; p[j + 1] = P[k + 1]; p[j + 2] = P[k + 2];
    q[j] = N[k]; q[j + 1] = N[k + 1]; q[j + 2] = N[k + 2];
  }
  g.attributes.position = attr(p, 3);
  g.attributes.normal = attr(q, 3);
  return g;
}

const CUBE = new THREE.BoxGeometry(1, 1, 1), CP = CUBE.attributes.position.array.map(x => x * 2), CN = CUBE.attributes.normal.array, CI = new Uint16Array(CUBE.index.array);

// A box: up lifts it before the matrix m turns it, and x, y, z moves it last.

export function box(w, h, d, up, m, x, y, z) {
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
export function drum(top, foot, h, seg, open, up, m, x, y, z) {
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

export function facet(g) {
  const p = g.attributes.position.array, n = p.length, q = floats(n);
  for (let i = 0; i < n; i += 9) {
    const x = p[i + 3], y = p[i + 4], z = p[i + 5], a = p[i + 6] - x, b = p[i + 7] - y, c = p[i + 8] - z, u = p[i] - x, v = p[i + 1] - y, w = p[i + 2] - z;
    q[i] = b * w - c * v; q[i + 1] = c * u - a * w; q[i + 2] = a * v - b * u;
    const d = q[i], e = q[i + 1], f = q[i + 2], s = 1 / (Math.sqrt(d * d + e * e + f * f) || 1);
    q[i] = q[i + 3] = q[i + 6] = d * s; q[i + 1] = q[i + 4] = q[i + 7] = e * s; q[i + 2] = q[i + 5] = q[i + 8] = f * s;
  }
  g.attributes.normal = attr(q, 3);
  return g;
}

// A ball of triangles, as three's IcosahedronGeometry and OctahedronGeometry make it, without uv. The unit ball of each
// detail is kept in 64 bits, because three rounds only after the radius.

const T = (1 + Math.sqrt(5)) / 2, UNITS = new Map(), SOLIDS = {
  ico: [[-1, T, 0, 1, T, 0, -1, -T, 0, 1, -T, 0, 0, -1, T, 0, 1, T, 0, -1, -T, 0, 1, -T, T, 0, -1, T, 0, 1, -T, 0, -1, -T, 0, 1],
    [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1]],
  oct: [[1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1], [0, 2, 4, 0, 4, 3, 0, 3, 5, 0, 5, 2, 1, 2, 5, 1, 5, 3, 1, 3, 4, 1, 4, 2]],
};
function unit(kind, detail) {
  const key = kind + detail;
  if (UNITS.has(key)) return UNITS.get(key);
  const [at, idx] = SOLIDS[kind], n = detail + 1, out = [], corner = i => new THREE.Vector3().fromArray(at, i * 3), put = v => { const u = v.clone().normalize(); out.push(u.x, u.y, u.z); };
  for (let f = 0; f < idx.length; f += 3) {
    const [a, b, c] = [0, 1, 2].map(k => corner(idx[f + k])), v = Array.from({ length: n + 1 }, (_, i) => {
      const p = a.clone().lerp(c, i / n), q = b.clone().lerp(c, i / n);
      return Array.from({ length: n - i + 1 }, (_, j) => (i === n ? p : p.clone().lerp(q, j / (n - i))));
    });
    for (let i = 0; i < n; i++) for (let j = 0; j < 2 * (n - i) - 1; j++) {
      const k = j >> 1;
      for (const p of j % 2 ? [v[i][k + 1], v[i + 1][k + 1], v[i + 1][k]] : [v[i][k + 1], v[i + 1][k], v[i][k]]) put(p);
    }
  }
  const u = Float64Array.from(out);
  UNITS.set(key, u);
  return u;
}
function round(kind, r, detail) {
  const u = unit(kind, detail), n = u.length, p = floats(n), g = new THREE.BufferGeometry();
  for (let i = 0; i < n; i++) p[i] = u[i] * r;
  g.attributes.position = attr(p, 3);
  if (!detail) return facet(g);
  const q = floats(n);
  for (let i = 0; i < n; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2], s = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); q[i] = x * s; q[i + 1] = y * s; q[i + 2] = z * s; }
  g.attributes.normal = attr(q, 3);
  return g;
}
export const ico = (r = 1, detail = 0) => round('ico', r, detail), oct = (r = 1, detail = 0) => round('oct', r, detail);

// Any geometry as loose triangles, with only the attributes the kit reads.

const READ = ['position', 'normal', 'color', 'aLook'];
export function flat(g) {
  const out = new THREE.BufferGeometry(), idx = g.index.array, n = idx.length;
  for (const name of READ) {
    const from = g.attributes[name];
    if (!from) continue;
    const s = from.itemSize, a = from.array, b = a instanceof Float32Array ? floats(n * s) : new a.constructor(n * s);
    for (let i = 0, j = 0; i < n; i++) for (let k = 0, q = idx[i] * s; k < s; k++) b[j++] = a[q + k];
    out.attributes[name] = new THREE.BufferAttribute(b, s, from.normalized);
  }
  return out;
}

export function shift(g, x, y, z) {
  const { position, normal } = g.attributes;
  move(position.array, normal.array, position.count, x, y, z);
  g.boundingBox = g.boundingSphere = null;
}

// A shape's bounding sphere, round the middle of its box.

export function sphere(g) {
  const a = g.attributes.position.array, box = new THREE.Box3(), c = new THREE.Vector3();
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, far = 0;
  for (let i = 0; i < a.length; i += 3) {
    const x = a[i], y = a[i + 1], z = a[i + 2];
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
    if (z < z0) z0 = z; if (z > z1) z1 = z;
  }
  box.min.set(x0, y0, z0); box.max.set(x1, y1, z1);
  box.getCenter(c);
  for (let i = 0; i < a.length; i += 3) { const x = c.x - a[i], y = c.y - a[i + 1], z = c.z - a[i + 2], d = x * x + y * y + z * z; if (d > far) far = d; }
  g.boundingBox = box;
  return g.boundingSphere = new THREE.Sphere(c, Math.sqrt(far));
}

// Paints a shape in one color and one look.

const HEX = new Map();
export function paint(g, color, win, glow, gloss, kind) {
  const n = g.attributes.position.count, look = floats(n * 4);
  for (let i = 0; i < look.length; i += 4) { look[i] = win; look[i + 1] = glow; look[i + 2] = gloss; look[i + 3] = kind; }
  g.attributes.aLook = attr(look, 4);
  if (g.attributes.color) return;
  let rgb = HEX.get(color);
  if (!rgb) { _c.set(color); rgb = [_c.r, _c.g, _c.b]; if (typeof color === 'number') HEX.set(color, rgb); }
  const c = floats(n * 3), [r, k, b] = rgb;
  for (let i = 0; i < c.length; i += 3) { c[i] = r; c[i + 1] = k; c[i + 2] = b; }
  g.attributes.color = attr(c, 3);
}

// Merges painted shapes into one geometry for the graphics card: normals in bytes, color and look as half floats in
// one buffer, with the bounds. rest() lets the page draw between shapes. The page drops its copy once the card holds it, so nothing may read these shapes back.

const drop = function () { this.array = null; }, H = THREE.DataUtils.toHalfFloat;
export async function pack(parts, rest, slim = null) {
  let n = 0;
  for (const g of parts) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), small = new Int8Array(n * 4), half = new Uint16Array(n * 8), out = new THREE.BufferGeometry();
  const was = new Float32Array(7).fill(NaN), now = new Uint16Array(7);
  let at = 0;
  for (const g of parts) {
    await rest();
    const { position, normal, color, aLook } = g.attributes, A = position.array, B = normal.array, C = color.array, L = aLook.array, m = position.count;
    pos.set(A, at * 3);
    for (let i = 0, j = 0, l = 0, s = at * 4, h = at * 8; i < m; i++, j += 3, l += 4, s += 4, h += 8) {
      small[s] = Math.round(B[j] * 127); small[s + 1] = Math.round(B[j + 1] * 127); small[s + 2] = Math.round(B[j + 2] * 127);
      if (C[j] !== was[0]) now[0] = H(was[0] = C[j]);
      if (C[j + 1] !== was[1]) now[1] = H(was[1] = C[j + 1]);
      if (C[j + 2] !== was[2]) now[2] = H(was[2] = C[j + 2]);
      if (L[l] !== was[3]) now[3] = H(was[3] = L[l]);
      if (L[l + 1] !== was[4]) now[4] = H(was[4] = L[l + 1]);
      if (L[l + 2] !== was[5]) now[5] = H(was[5] = L[l + 2]);
      if (L[l + 3] !== was[6]) now[6] = H(was[6] = L[l + 3]);
      half[h] = now[0]; half[h + 1] = now[1]; half[h + 2] = now[2];
      half[h + 4] = now[3]; half[h + 5] = now[4]; half[h + 6] = now[5]; half[h + 7] = now[6];
    }
    at += m;
  }
  const both = Object.assign(new THREE.InterleavedBuffer(half, 8), { isFloat16BufferAttribute: true });
  out.setAttribute('position', attr(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(small, 4, true));
  out.setAttribute('color', new THREE.InterleavedBufferAttribute(both, 3, 0));
  out.setAttribute('aLook', new THREE.InterleavedBufferAttribute(both, 4, 4));
  if (slim) out.setAttribute('aSlim', attr(slim, 3));
  sphere(out);
  for (const a of [out.attributes.position, out.attributes.normal, out.attributes.aSlim, both]) a?.onUpload(drop);
  return out;
}
