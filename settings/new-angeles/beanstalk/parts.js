// The module kit that Midway (station.js) and the Castle (castle/) build with. Every shape is invented.
//
//   mod(name, { district, open, accent, palette, shared, rand })   a module: a group, geometry bins by material key,
//     m.tips ([x, y, z, size] beacons) and m.cars (lift cars). See mod() for the options.
//   box, ball, cyl, arc, trim, radial, outline, rod, disc, fin, beads, dome, funnel   shapes into a module's bins
//   room, floors, sphereFloors, boxFloors   lit rooms, shown only where a module is cut open
//   geo, quads, tri, polar, slot, at   geometry helpers and placement
//   canvasTex, windows(palette), plates, ribbons(palette), markers, hazard, seams, streaks   textures; PALETTES
//   stencil(text, { color, bg, font })   sign text on a transparent canvas texture
//   finish(modules, { patch, tex, tipMat }) -> { update(t) }   materials, one mesh per key, section twins, tips, cars
//   std, glow, GLOWS, SECTION, ROCKCUT   material helpers, the glow keys and the section colors
//   WIDE, spans(g)   the glow keys held at least a pixel wide, and the part offsets their shader needs
//   rand, seed(n), stream(n)   the kit's stream (station.js seeds it) and new seeded streams
//   pause(wait)   awaits wait() and puts the kit's stream back where it was
//
// Material keys are listed above finish(). Randomness: a module draws from m.rand. Midway's modules share the
// kit's stream. A module with a district gets its own stream, seeded from its district and name, unless opts.rand
// passes one in (such as a district's ctx.rng).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const TAU = Math.PI * 2, D = Math.PI / 180;

// ---------- random ----------

const next = s => { let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
let s0 = 1;
export const rand = () => next(s0 = s0 + 0x6d2b79f5 | 0);
export const seed = n => { s0 = n; };

// A build that yields to the browser keeps its place in the kit's stream, so another build that draws from it
// meanwhile never changes the first build's numbers.

export async function pause(wait) {
  const s = s0;
  await wait();
  s0 = s;
}

export function stream(n) {
  let s = n | 0;
  return () => next(s = s + 0x6d2b79f5 | 0);
}
const hash = str => { let h = 0x811c9dc5; for (const c of str) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };

// ---------- textures ----------

export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 8;
  return t;
}

// Window palettes: lit window colors, the floor line every 16 m, and the ribbon windows' runs. midway is Midway's
// own. The Castle's floodlit districts use cool, its homes warm, the shuttle port amber and the Lunar Club gold.

export const PALETTES = {
  midway: { win: ['#ffd9a0', '#ffe9c8', '#7ff3ff', '#ffd0f0', '#fff3d8'], line: '#7ff3ff', ribbon: ['#ffd9a0', '#ffe2b8', '#fff0d8', '#9ff0ff', '#ffc890'] },
  cool: { win: ['#eef6ff', '#d4e8ff', '#fff8ec', '#b4dcff', '#ffffff'], line: '#a8d4ff', ribbon: ['#eef6ff', '#d4e8ff', '#fff4e0', '#b4dcff', '#ffffff'] },
  warm: { win: ['#ffd9a0', '#ffe2b8', '#fff0d8', '#ffc890', '#ffe9c8'], line: '#ffb878', ribbon: ['#ffd9a0', '#ffe2b8', '#fff0d8', '#ffc890', '#ffb070'] },
  amber: { win: ['#ffb347', '#ffc870', '#ffa030', '#ffd9a0', '#ff9a40'], line: '#ff9a40', ribbon: ['#ffb347', '#ffc870', '#ffa030', '#ffd9a0', '#ff9a40'] },
  gold: { win: ['#ffc845', '#ffd76a', '#ffb92e', '#ffe08a', '#f0b040'], line: '#ffc845', ribbon: ['#ffc845', '#ffd76a', '#ffb92e', '#ffe08a', '#f0b040'] },
};
const pal = p => PALETTES[p] ?? p;

// Windows on a 4 m grid. UVs run in meters, so one tile covers 64 by 32 m.

export const windows = (palette = 'midway', r = rand) => canvasTex(256, 128, g => {
  const { win: cols, line } = pal(palette);
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x++) if (r() < .3) {
    g.globalAlpha = .35 + r() * .65;
    g.fillStyle = cols[r() * cols.length | 0];
    g.fillRect(x * 16 + 3, y * 16 + 5, 10, 6);
  }
  g.globalAlpha = .45; g.fillStyle = line;
  for (let y = 0; y < 8; y += 4) g.fillRect(0, y * 16 + 14, 256, 1);
}, [1 / 64, 1 / 32]);

// Hull plates in rows 4 m high, each plate 3 to 9 m long in its own shade, with dark seams, hatches and grime.
// One tile covers 32 m.

export const plates = (r = rand) => canvasTex(256, 256, g => {
  g.fillStyle = '#9aa2ab'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = -(r() * 40 | 0); x < 256;) {
      const w = 24 + r() * 48 | 0, v = 128 + r() * 80 | 0;
      g.fillStyle = `rgb(${v},${v + 5},${v + 12})`; g.fillRect(x, y, w, 32);
      g.fillStyle = 'rgba(20,26,34,.85)'; g.fillRect(x, y, 2, 32);
      if (r() < .18) { g.strokeStyle = 'rgba(30,38,48,.7)'; g.strokeRect(x + 6, y + 7, 10 + r() * 12 | 0, 12); }
      x += w;
    }
    g.fillStyle = 'rgba(20,26,34,.9)'; g.fillRect(0, y, 256, 2);
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, y + 2, 256, 1);
  }
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(30,24,20,${.05 + r() * .1})`; g.fillRect(r() * 256, r() * 256, 2 + r() * 6, 20 + r() * 60); }
}, [1 / 32, 1 / 32]);

// Ribbon windows: a strip 2.5 m high every 8 m, mullions every 1.5 m, lit in runs with dark gaps. One tile covers
// 64 by 16 m.

export const ribbons = (palette = 'midway', r = rand) => canvasTex(256, 64, g => {
  const cols = pal(palette).ribbon;
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 64);
  for (const y of [11, 43]) for (let x = 0; x < 256;) {
    const w = 16 + r() * 48 | 0;
    if (r() < .82) { g.globalAlpha = .55 + r() * .45; g.fillStyle = cols[r() * cols.length | 0]; g.fillRect(x, y, w, 10); }
    x += w;
  }
  g.globalAlpha = 1; g.fillStyle = '#000';
  for (let x = 0; x < 256; x += 6) g.fillRect(x, 0, 1, 64);
}, [1 / 64, 1 / 16]);

// Marker lights for dark hull: a few small lamps and hatch strips on a black tile 64 m across.

export const markers = (r = rand) => canvasTex(256, 256, g => {
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9; i++) { g.fillStyle = ['#fff3d8', '#ffb070', '#ff5040', '#9ff0ff'][r() * 4 | 0]; g.fillRect(r() * 252 | 0, r() * 252 | 0, 2, 2); }
  for (let i = 0; i < 2; i++) { g.fillStyle = '#ffc890'; g.fillRect(r() * 220 | 0, r() * 250 | 0, 12 + r() * 12 | 0, 2); }
}, [1 / 64, 1 / 64]);

// Yellow and black stripes at 45°, each 1 m wide along a face. One tile covers 8 m.

export const hazard = () => canvasTex(64, 64, g => {
  g.fillStyle = '#16171a'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#f0c02c';
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if ((x + y) % 16 < 8) g.fillRect(x, y, 1, 1);
}, [1 / 8, 1 / 8]);

// Hull panels: a 6 m grid of pale plates, never staggered, inside ring frames and stringers every 24 m. Many cells
// merge into 12 m plates. A plate is a quilted shield with a raised border and bolts, or a hatch, a vent grille,
// a dark radiator or a sensor cluster. One tile covers 48 m.

export const seams = (r = rand) => canvasTex(512, 512, g => {
  const C = 64, FRAME = 4 * C, dark = a => `rgba(34,38,46,${a})`;
  g.fillStyle = '#d6d9dd'; g.fillRect(0, 0, 512, 512);
  const bolts = (x, y, w, h) => {
    g.fillStyle = dark(.55);
    for (let t = 6; t < w - 4; t += 14) { g.fillRect(x + t, y + 3, 2, 2); g.fillRect(x + t, y + h - 5, 2, 2); }
    for (let t = 6; t < h - 4; t += 14) { g.fillRect(x + 3, y + t, 2, 2); g.fillRect(x + w - 5, y + t, 2, 2); }
  };
  const plate = (x, y, w, h, tone) => {
    const v = tone + (r() * 14 - 7) | 0, kind = r();
    g.fillStyle = `rgb(${v},${v + 3},${v + 7})`; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(x + 8, y + 8, w - 16, 1); g.fillRect(x + 8, y + 8, 1, h - 16);
    g.fillStyle = dark(.18); g.fillRect(x + 8, y + h - 9, w - 16, 1); g.fillRect(x + w - 9, y + 8, 1, h - 16);
    if (kind < .07) {
      const hw = 18 + r() * 14 | 0, hh = 22 + r() * 12 | 0, hx = x + (w - hw) / 2 | 0, hy = y + (h - hh) / 2 | 0;
      g.fillStyle = dark(.07); g.fillRect(hx, hy, hw, hh);
      g.strokeStyle = dark(.4); g.lineWidth = 2; g.strokeRect(hx + 1, hy + 1, hw - 2, hh - 2);
      g.fillStyle = '#d9a83c'; g.fillRect(hx + hw - 6, hy + 4, 3, 6);
    } else if (kind < .13) {
      g.fillStyle = dark(.3);
      for (let t = y + 16; t < y + h - 16; t += 6) g.fillRect(x + 16, t, w - 32, 2);
    } else if (kind < .17) {
      g.fillStyle = '#aab1ba'; g.fillRect(x + 6, y + 6, w - 12, h - 12);
      g.fillStyle = 'rgba(30,34,40,.22)'; for (let t = x + 8; t < x + w - 8; t += 3) g.fillRect(t, y + 6, 1, h - 12);
    } else if (kind < .23) {
      for (let k = 0; k < 3; k++) {
        const sx = x + 12 + r() * (w - 30) | 0, sy = y + 12 + r() * (h - 30) | 0, sz = 4 + r() * 5 | 0;
        g.fillStyle = dark(.3); g.fillRect(sx, sy, sz, sz);
      }
    }
    bolts(x, y, w, h);
    g.fillStyle = dark(.8); g.fillRect(x, y, w, 2); g.fillRect(x, y, 2, h);
  };

  // Each 24 m bay takes its own tone, so the frames read as structure. Cells merge into 12 m plates within it.

  for (let by = 0; by < 512; by += FRAME) for (let bx = 0; bx < 512; bx += FRAME) {
    const tone = 206 + r() * 22 | 0, used = new Set();
    for (let cy = 0; cy < 4; cy++) for (let cx = 0; cx < 4; cx++) {
      if (used.has(cy * 4 + cx)) continue;
      const q = r(), free = cx < 3 && !used.has(cy * 4 + cx + 1), big = free && cy < 3 && q < .22;
      const w = big || (free && q < .5) ? 2 : 1, h = big || (cy < 3 && q > .84) ? 2 : 1;
      for (let a = 0; a < h; a++) for (let b = 0; b < w; b++) used.add((cy + a) * 4 + cx + b);
      plate(bx + cx * C, by + cy * C, w * C, h * C, tone);
    }
  }

  // Ring frames and stringers: a dark rib with a lit edge.

  for (let t = 0; t < 512; t += FRAME) {
    g.fillStyle = dark(.92); g.fillRect(0, t, 512, 5); g.fillRect(t, 0, 5, 512);
    g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(0, t + 5, 512, 1); g.fillRect(t + 5, 0, 1, 512);
  }
  for (let i = 0; i < 10; i++) { g.fillStyle = `rgba(60,50,40,${.03 + r() * .05})`; g.fillRect(r() * 512, r() * 512, 4 + r() * 10, 40 + r() * 120); }
}, [1 / 48, 1 / 48]);

// Weathered metal: dark seams every 8 m, with runs of rust streaking down from them. One tile covers 32 m.

export const streaks = (r = rand) => canvasTex(128, 128, g => {
  g.fillStyle = '#8a8580'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 90; i++) {
    const x = r() * 128 | 0, y = (r() * 4 | 0) * 32 + 2, h = 6 + r() * 40, v = r();
    g.fillStyle = v < .55 ? `rgba(120,52,22,${.25 + r() * .5})` : v < .85 ? `rgba(70,34,18,${.2 + r() * .4})` : `rgba(200,120,70,${.2 + r() * .3})`;
    g.fillRect(x, y, 1 + r() * 3 | 0, h);
  }
  for (let y = 0; y < 128; y += 32) { g.fillStyle = 'rgba(30,20,16,.85)'; g.fillRect(0, y, 128, 2); }
}, [1 / 32, 1 / 32]);

// Text for signs on a transparent canvas, one line per \n. Use it as the map of a plane opts.height tall and
// height × texture.userData.aspect wide.

export function stencil(text, { color = '#f2efe6', bg = null, font = '700 96px "DIN Condensed", "Arial Narrow", Arial, sans-serif', pad = .25 } = {}) {
  const lines = String(text).split('\n'), c = document.createElement('canvas'), g = c.getContext('2d');
  const px = parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? 96), lh = px * 1.1, m = px * pad;
  g.font = font;
  c.width = Math.ceil(Math.max(...lines.map(l => g.measureText(l).width)) + m * 2);
  c.height = Math.ceil(lines.length * lh + m * 2);
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); }
  g.font = font; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((l, i) => g.fillText(l, c.width / 2, m + lh * (i + .5)));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.userData.aspect = c.width / c.height;
  return t;
}

// ---------- geometry ----------

export function geo(P, N, UV) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  return g;
}

// Quads from four [point, normal, uv] corners in order round the face. The winding follows the normal. corners(s)
// takes one quad as 32 numbers, [x, y, z, nx, ny, nz, u, v] for each corner, so a busy caller makes no arrays.
// Values go straight into float arrays, which round them as geo() would. A missing coordinate counts as 0 in the
// winding test, as in a Vector3. size, if given, makes room for that many quads up front.

const or0 = x => x === undefined ? 0 : x, KEEP = [0, 8, 16, 0, 16, 24], FLIP = [0, 24, 16, 0, 16, 8];
const grow = (a, k) => { const b = new Float32Array(Math.max(2 * a.length, k)); b.set(a); return b; };

export function quads(size = 8) {
  let P = new Float32Array(18 * size), N = new Float32Array(18 * size), UV = new Float32Array(12 * size), np = 0, nn = 0, nu = 0;
  const push = c => {
    const p = c[0], n = c[1], uv = c[2];
    if (np + p.length > P.length) P = grow(P, np + p.length);
    if (nn + n.length > N.length) N = grow(N, nn + n.length);
    if (nu + uv.length > UV.length) UV = grow(UV, nu + uv.length);
    for (let i = 0; i < p.length; i++) P[np++] = p[i];
    for (let i = 0; i < n.length; i++) N[nn++] = n[i];
    for (let i = 0; i < uv.length; i++) UV[nu++] = uv[i];
  };
  return {
    quad(c) {
      const a = c[0][0], b = c[1][0], cc = c[2][0], d = c[3][0], n = c[0][1];
      const ex = or0(cc[0]) - or0(a[0]), ey = or0(cc[1]) - or0(a[1]), ez = or0(cc[2]) - or0(a[2]);
      const gx = or0(d[0]) - or0(b[0]), gy = or0(d[1]) - or0(b[1]), gz = or0(d[2]) - or0(b[2]);
      const fx = ey * gz - ez * gy, fy = ez * gx - ex * gz, fz = ex * gy - ey * gx;
      if (fx * or0(n[0]) + fy * or0(n[1]) + fz * or0(n[2]) >= 0) { push(c[0]); push(c[1]); push(c[2]); push(c[0]); push(c[2]); push(c[3]); }
      else { push(c[0]); push(c[3]); push(c[2]); push(c[0]); push(c[2]); push(c[1]); }
    },
    corners(s) {
      const ex = s[16] - s[0], ey = s[17] - s[1], ez = s[18] - s[2], gx = s[24] - s[8], gy = s[25] - s[9], gz = s[26] - s[10];
      const fx = ey * gz - ez * gy, fy = ez * gx - ex * gz, fz = ex * gy - ey * gx;
      const o = fx * s[3] + fy * s[4] + fz * s[5] >= 0 ? KEEP : FLIP;
      if (np + 18 > P.length) P = grow(P, np + 18);
      if (nn + 18 > N.length) N = grow(N, nn + 18);
      if (nu + 12 > UV.length) UV = grow(UV, nu + 12);
      for (let k = 0; k < 6; k++) {
        const j = o[k];
        P[np] = s[j]; P[np + 1] = s[j + 1]; P[np + 2] = s[j + 2]; np += 3;
        N[nn] = s[j + 3]; N[nn + 1] = s[j + 4]; N[nn + 2] = s[j + 5]; nn += 3;
        UV[nu] = s[j + 6]; UV[nu + 1] = s[j + 7]; nu += 2;
      }
    },
    geo: () => geo(P.subarray(0, np), N.subarray(0, nn), UV.subarray(0, nu)),
  };
}

// QS holds one quad for corners(). corner(k, ...) fills its kth corner.

const QS = new Float64Array(32);
const corner = (k, x, y, z, nx, ny, nz, u, v) => {
  const o = 8 * k;
  QS[o] = x; QS[o + 1] = y; QS[o + 2] = z; QS[o + 3] = nx; QS[o + 4] = ny; QS[o + 5] = nz; QS[o + 6] = u; QS[o + 7] = v;
};

// The kit builds three's BoxGeometry and CylinderGeometry as drafts. A draft holds n indexed corners in the float
// arrays P, N and UV, with the index I and the groups G. Each value takes the same float steps as in three, so a
// draft moved by move(), mapped by uvs() and expanded by flat() holds the same bits as the three geometry after
// applyMatrix4, tri() and toNonIndexed(), without three's objects for each shape. There is one draft, so a shape
// must flat() it before the next shape starts.

const mx = new THREE.Matrix4(), nm = new THREE.Matrix3();
const DRAFT = { P: new Float32Array(240), N: new Float32Array(240), UV: new Float32Array(160), n: 0, I: null, G: null };
function draft(n, I, G) {
  if (DRAFT.P.length < 3 * n) { DRAFT.P = new Float32Array(3 * n); DRAFT.N = new Float32Array(3 * n); DRAFT.UV = new Float32Array(2 * n); }
  DRAFT.n = n; DRAFT.I = I; DRAFT.G = G;
  return DRAFT;
}
const BOX_I = [], BOX_G = [];
for (let f = 0; f < 6; f++) { const b = 4 * f; BOX_I.push(b, b + 2, b + 1, b + 2, b + 3, b + 1); BOX_G.push([6 * f, 6, f]); }

// Writes one face of a box as three's buildPlane makes it, with one segment each way. u, v and w index x, y and z.

function face(P, N, UV, u, v, w, udir, vdir, width, height, depth, at) {
  const widthHalf = width / 2, heightHalf = height / 2, depthHalf = depth / 2, nw = depth > 0 ? 1 : -1;
  for (let iy = 0; iy < 2; iy++) {
    const y = iy * height - heightHalf;
    for (let ix = 0; ix < 2; ix++) {
      const x = ix * width - widthHalf, k = at + 2 * iy + ix;
      P[3 * k + u] = x * udir; P[3 * k + v] = y * vdir; P[3 * k + w] = depthHalf;
      N[3 * k + u] = 0; N[3 * k + v] = 0; N[3 * k + w] = nw;
      UV[2 * k] = ix; UV[2 * k + 1] = 1 - iy;
    }
  }
}

function boxDraft(width = 1, height = 1, depth = 1) {
  const s = draft(24, BOX_I, BOX_G), { P, N, UV } = s;
  face(P, N, UV, 2, 1, 0, -1, -1, depth, height, width, 0);
  face(P, N, UV, 2, 1, 0, 1, -1, depth, height, -width, 4);
  face(P, N, UV, 0, 2, 1, 1, 1, width, depth, height, 8);
  face(P, N, UV, 0, 2, 1, 1, -1, width, depth, -height, 12);
  face(P, N, UV, 0, 1, 2, 1, -1, width, height, depth, 16);
  face(P, N, UV, 0, 1, 2, -1, -1, width, height, -depth, 20);
  return s;
}

// cylDraft() builds a closed cylinder with one height segment round the full turn. Its sines, index and groups
// depend only on the segment count and its caps, so the kit keeps them per count.

const rings = new Map(), cylIndex = new Map();
function ring(n) {
  let t = rings.get(n);
  if (!t) {
    t = [[], []];
    for (let x = 0; x <= n; x++) { const theta = x / n * (Math.PI * 2) + 0; t[0].push(Math.sin(theta)); t[1].push(Math.cos(theta)); }
    rings.set(n, t);
  }
  return t;
}
function cylDraft(radiusTop = 1, radiusBottom = 1, height = 1, radialSegments = 32) {
  const n = Math.floor(radialSegments), top = radiusTop > 0, bottom = radiusBottom > 0, [sin, cos] = ring(n);
  const count = Math.max(0, 2 * (n + 1) + (top ? 2 * n + 1 : 0) + (bottom ? 2 * n + 1 : 0)), halfHeight = height / 2;
  const d = draft(count, null, null), { P, N, UV } = d, slope = (radiusBottom - radiusTop) / height;
  let k = 0;
  for (let v = 0; v <= 1; v++) {
    const radius = v * (radiusBottom - radiusTop) + radiusTop;
    for (let x = 0; x <= n; x++, k++) {
      const s = sin[x], c = cos[x], f = 1 / (Math.sqrt(s * s + slope * slope + c * c) || 1);
      P[3 * k] = radius * s; P[3 * k + 1] = -v * height + halfHeight; P[3 * k + 2] = radius * c;
      N[3 * k] = s * f; N[3 * k + 1] = slope * f; N[3 * k + 2] = c * f;
      UV[2 * k] = x / n; UV[2 * k + 1] = 1 - v;
    }
  }
  if (top) k = cylCap(P, N, UV, k, sin, cos, radiusTop, halfHeight, 1);
  if (bottom) cylCap(P, N, UV, k, sin, cos, radiusBottom, halfHeight, -1);
  const key = 4 * n + 2 * top + bottom;
  let ig = cylIndex.get(key);
  if (!ig) {
    const I = [], G = [];
    for (let x = 0; x < n; x++) I.push(x, n + 1 + x, x + 1, n + 1 + x, n + 2 + x, x + 1);
    G.push([0, I.length, 0]);
    let at = 2 * (n + 1);
    if (top) {
      const start = I.length;
      for (let x = 0; x < n; x++) { const c = at + x, i = at + n + x; I.push(i, i + 1, c); }
      G.push([start, I.length - start, 1]);
      at += 2 * n + 1;
    }
    if (bottom) {
      const start = I.length;
      for (let x = 0; x < n; x++) { const c = at + x, i = at + n + x; I.push(i + 1, i, c); }
      G.push([start, I.length - start, 2]);
    }
    cylIndex.set(key, ig = { I, G });
  }
  d.I = ig.I; d.G = ig.G;
  return d;
}

// Writes a cylinder's cap from corner k on, with n centers and then a ring of n + 1 corners. Returns the next free
// corner.

function cylCap(P, N, UV, k, sin, cos, radius, halfHeight, sign) {
  const n = sin.length - 1;
  for (let x = 1; x <= n; x++, k++) {
    P[3 * k] = 0; P[3 * k + 1] = halfHeight * sign; P[3 * k + 2] = 0;
    N[3 * k] = 0; N[3 * k + 1] = sign; N[3 * k + 2] = 0;
    UV[2 * k] = .5; UV[2 * k + 1] = .5;
  }
  for (let x = 0; x <= n; x++, k++) {
    const s = sin[x], c = cos[x];
    P[3 * k] = radius * s; P[3 * k + 1] = halfHeight * sign; P[3 * k + 2] = radius * c;
    N[3 * k] = 0; N[3 * k + 1] = sign; N[3 * k + 2] = 0;
    UV[2 * k] = c * .5 + .5; UV[2 * k + 1] = s * .5 * sign + .5;
  }
  return k;
}

// Moves a draft by a Matrix4 as BufferGeometry.applyMatrix4 does. Positions go through the full matrix. Normals go
// through its normal matrix and are normalized. Each step rounds to float.

function move(s, matrix) {
  const { P, N } = s, e = matrix.elements, end = 3 * s.n;
  for (let i = 0; i < end; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2], w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
    P[i] = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w;
    P[i + 1] = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w;
    P[i + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
  }
  const n = nm.getNormalMatrix(matrix).elements;
  for (let i = 0; i < end; i += 3) {
    const x0 = N[i], y0 = N[i + 1], z0 = N[i + 2];
    const x = n[0] * x0 + n[3] * y0 + n[6] * z0, y = n[1] * x0 + n[4] * y0 + n[7] * z0, z = n[2] * x0 + n[5] * y0 + n[8] * z0;
    const f = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    N[i] = x * f; N[i + 1] = y * f; N[i + 2] = z * f;
  }
  return s;
}

// Sets a draft's UVs as tri() does.

function uvs(s, key) {
  const { P, N, UV } = s, lit = key === 'hull' || key === 'band';
  for (let i = 0; i < s.n; i++) {
    const ax = Math.abs(N[3 * i]), ay = Math.abs(N[3 * i + 1]), az = Math.abs(N[3 * i + 2]);
    if (ay > ax && ay > az) { UV[2 * i] = lit ? .3 : P[3 * i]; UV[2 * i + 1] = lit ? .25 : P[3 * i + 2]; }
    else if (ax >= az) { UV[2 * i] = P[3 * i + 2]; UV[2 * i + 1] = P[3 * i + 1]; }
    else { UV[2 * i] = P[3 * i]; UV[2 * i + 1] = P[3 * i + 1]; }
  }
  return s;
}

// Expands a draft into the geometry toNonIndexed() makes, with one corner per index and the same groups.

function flat({ P, N, UV, I, G }) {
  const n = I.length, p = new Float32Array(3 * n), q = new Float32Array(3 * n), t = new Float32Array(2 * n);
  for (let k = 0; k < n; k++) {
    const i = I[k];
    p[3 * k] = P[3 * i]; p[3 * k + 1] = P[3 * i + 1]; p[3 * k + 2] = P[3 * i + 2];
    q[3 * k] = N[3 * i]; q[3 * k + 1] = N[3 * i + 1]; q[3 * k + 2] = N[3 * i + 2];
    t[2 * k] = UV[2 * i]; t[2 * k + 1] = UV[2 * i + 1];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(q, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(t, 2));
  for (const [start, count, k] of G) g.addGroup(start, count, k);
  return g;
}

// A module: one landmark or one piece of frame, with geometry bins by material key. opts:
//   district  the Castle district it belongs to. Its modules default to the cool palette and a pale accent.
//   open      it can be cut open, so it keeps its section twins and rooms. Default: true unless shared.
//   accent    the color of its neon and dim keys. palette: its windows (PALETTES).
//   shared    a key. Modules with the same key and district merge their bins into one mesh per material key, named
//             '<district>/<key>:<material key>'. They cannot open.
//   rand      its random stream (see the top of this file).

export function mod(name, { district = null, open, accent, palette, shared = null, rand: r } = {}) {
  const m = {
    name, district, group: new THREE.Group(), bins: {}, interior: false, parts: [], shared, open: open ?? !shared,
    accent: accent ?? (district ? 0xdfeeff : 0x7ff3ff), palette: palette ?? (district ? 'cool' : 'midway'),
    rand: r ?? (district ? stream(hash(`${district}/${name}`)) : rand),
  };
  if (shared && open) console.warn(`parts: shared module ${name} cannot open`);
  if (district) m.group.name = name;
  m.put = (key, g) => {
    g = g.index ? unindex(g) : g;
    for (const k of Object.keys(g.attributes)) if (!BINNED.has(k)) g.deleteAttribute(k);
    (m.bins[key] ??= []).push(g);
  };
  kitPut.add(m.put);
  return m;
}

// Shapes build drafts only for a module whose put is the kit's own. Any other sink, such as one that keeps raw
// geometry, gets three's indexed geometry.

const BINNED = new Set(['position', 'normal', 'uv', 'color']), kitPut = new WeakSet(), own = m => kitPut.has(m.put);

// Does what toNonIndexed() does for a module's bins, but skips the attributes put() drops. Geometry with interleaved
// or morph attributes goes through three.

function unindex(g) {
  const I = g.index.array, A = g.attributes, n = I.length;
  for (const k in g.morphAttributes) return g.toNonIndexed();
  for (const k in A) if (A[k].isInterleavedBufferAttribute) return g.toNonIndexed();
  const out = new THREE.BufferGeometry();
  for (const k in A) {
    if (!BINNED.has(k)) continue;
    const { array: a, itemSize: s, normalized } = A[k], b = new a.constructor(n * s);
    if (s === 3) for (let i = 0; i < n; i++) { const j = 3 * I[i]; b[3 * i] = a[j]; b[3 * i + 1] = a[j + 1]; b[3 * i + 2] = a[j + 2]; }
    else if (s === 2) for (let i = 0; i < n; i++) { const j = 2 * I[i]; b[2 * i] = a[j]; b[2 * i + 1] = a[j + 1]; }
    else for (let i = 0, o = 0; i < n; i++) for (let j = I[i] * s, e = j + s; j < e; j++) b[o++] = a[j];
    out.setAttribute(k, new THREE.BufferAttribute(b, s, normalized));
  }
  out.morphTargetsRelative = g.morphTargetsRelative;
  for (const { start, count, materialIndex } of g.groups) out.addGroup(start, count, materialIndex);
  return out;
}

// A closed ring sector between radii r0 and r1, heights y0 and y1 and angles a0 to a1, with x = r cos a and
// z = r sin a. Closed, so a clip plane shows its section.

export function arc(m, r0, r1, y0, y1, a0 = 0, a1 = TAU, wall = 'hull', cap = 'plain', under = cap) {
  const full = a1 - a0 >= TAU - 1e-6, seg = Math.max(6, Math.ceil((a1 - a0) * r1 / 12));
  const W = quads(r0 > 0 ? 2 * seg : seg), C = quads(under === cap ? 2 * seg + 2 : seg + 2), U = under === cap ? C : quads(seg);

  // Each segment starts at the angle the last one ended on, so it reuses that angle's cosine and sine.

  let a = a0 + (a1 - a0) * 0 / seg, ca = Math.cos(a), sa = Math.sin(a);
  for (let i = 0; i < seg; i++) {
    const b = a0 + (a1 - a0) * (i + 1) / seg, cb = Math.cos(b), sb = Math.sin(b);
    corner(0, r1 * ca, y0, r1 * sa, ca, 0, sa, a * r1, y0); corner(1, r1 * cb, y0, r1 * sb, cb, 0, sb, b * r1, y0);
    corner(2, r1 * cb, y1, r1 * sb, cb, 0, sb, b * r1, y1); corner(3, r1 * ca, y1, r1 * sa, ca, 0, sa, a * r1, y1);
    W.corners(QS);
    if (r0 > 0) {
      corner(0, r0 * ca, y0, r0 * sa, -ca, -0, -sa, a * r0, y0); corner(1, r0 * cb, y0, r0 * sb, -cb, -0, -sb, b * r0, y0);
      corner(2, r0 * cb, y1, r0 * sb, -cb, -0, -sb, b * r0, y1); corner(3, r0 * ca, y1, r0 * sa, -ca, -0, -sa, a * r0, y1);
      W.corners(QS);
    }
    const x0 = r0 * ca, z0 = r0 * sa, x1 = r1 * ca, z1 = r1 * sa, x2 = r1 * cb, z2 = r1 * sb, x3 = r0 * cb, z3 = r0 * sb;
    corner(0, x0, y1, z0, 0, 1, 0, x0, z0); corner(1, x1, y1, z1, 0, 1, 0, x1, z1);
    corner(2, x2, y1, z2, 0, 1, 0, x2, z2); corner(3, x3, y1, z3, 0, 1, 0, x3, z3);
    C.corners(QS);
    corner(0, x0, y0, z0, 0, -1, 0, x0, z0); corner(1, x1, y0, z1, 0, -1, 0, x1, z1);
    corner(2, x2, y0, z2, 0, -1, 0, x2, z2); corner(3, x3, y0, z3, 0, -1, 0, x3, z3);
    U.corners(QS);
    a = b; ca = cb; sa = sb;
  }
  if (!full) for (const [e, s] of [[a0, -1], [a1, 1]]) {
    const c = Math.cos(e), sn = Math.sin(e), nx = -sn * s, nz = c * s, x0 = r0 * c, z0 = r0 * sn, x1 = r1 * c, z1 = r1 * sn;
    const h0 = Math.hypot(x0, z0), h1 = Math.hypot(x1, z1);
    corner(0, x0, y0, z0, nx, 0, nz, h0, y0); corner(1, x1, y0, z1, nx, 0, nz, h1, y0);
    corner(2, x1, y1, z1, nx, 0, nz, h1, y1); corner(3, x0, y1, z0, nx, 0, nz, h0, y1);
    C.corners(QS);
  }
  m.put(wall, W.geo()); m.put(cap, C.geo());
  if (U !== C) m.put(under, U.geo());
}

// UVs in meters, projected along each face's main axis, so windows and plates keep their size. On window
// materials, faces that look up or down sample one dark spot between windows, so roofs and undersides stay plain.

export function tri(g, key) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2), lit = key === 'hull' || key === 'band';
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    if (ay > ax && ay > az) { uv[i * 2] = lit ? .3 : p.getX(i); uv[i * 2 + 1] = lit ? .25 : p.getZ(i); }
    else if (ax >= az) { uv[i * 2] = p.getZ(i); uv[i * 2 + 1] = p.getY(i); }
    else { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getY(i); }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
export const box = (m, w, h, d, x, y, z, key = 'hull', ry = 0) => {
  if (!own(m)) return m.put(key, tri(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), key));
  const s = move(boxDraft(w, h, d), mx.makeRotationY(ry));
  return m.put(key, flat(uvs(move(s, mx.makeTranslation(x, y, z)), key)));
};
export const ball = (m, r, x, y, z, key = 'hull', sx = 1, sy = 1) => m.put(key, tri(new THREE.SphereGeometry(r, 40, 20).scale(sx, sy, sx).translate(x, y, z), key));
export const cyl = (m, r0, r1, y0, y1, key = 'hull', x = 0, z = 0) => {
  const n = Math.max(16, Math.ceil(Math.max(r0, r1) / 3));
  if (!own(m)) return m.put(key, tri(new THREE.CylinderGeometry(r1, r0, y1 - y0, n).translate(x, (y0 + y1) / 2, z), key));
  return m.put(key, flat(uvs(move(cylDraft(r1, r0, y1 - y0, n), mx.makeTranslation(x, (y0 + y1) / 2, z)), key)));
};
export const trim = (m, r, y0, y1, a0 = 0, a1 = TAU, key = 'neon') => arc(m, r - .8, r + .8, y0, y1, a0, a1, key, key);
export const radial = (m, a, r0, r1, y, w, h, key = 'hull') => {
  const r = (r0 + r1) / 2;
  if (!own(m)) { m.put(key, tri(new THREE.BoxGeometry(r1 - r0, h, w).rotateY(-a).translate(r * Math.cos(a), y, r * Math.sin(a)), key)); return; }
  const s = move(boxDraft(r1 - r0, h, w), mx.makeRotationY(-a));
  m.put(key, flat(uvs(move(s, mx.makeTranslation(r * Math.cos(a), y, r * Math.sin(a))), key)));
};
export const polar = (deg, r, y) => [r * Math.cos(deg * D), y, r * Math.sin(deg * D)];

// A point at angle a (radians), radius r, t meters to the side and height y.

export const slot = (a, r, t, y) => [r * Math.cos(a) - t * Math.sin(a), y, r * Math.sin(a) + t * Math.cos(a)];

// A lit edge round a w by d roof at height y, turned by ry round its center.

export function outline(m, w, d, x, y, z, key = 'neon', ry = 0) {
  for (const [bw, bd, ox, oz] of [[w, .8, 0, d / 2], [w, .8, 0, -d / 2], [.8, d, w / 2, 0], [.8, d, -w / 2, 0]]) {
    if (!own(m)) { m.put(key, new THREE.BoxGeometry(bw, .8, bd).translate(ox, 0, oz).rotateY(ry).translate(x, y, z)); continue; }
    const s = move(move(boxDraft(bw, .8, bd), mx.makeTranslation(ox, 0, oz)), mx.makeRotationY(ry));
    m.put(key, flat(move(s, mx.makeTranslation(x, y, z))));
  }
}

// A rod of radius r from p to q, for cables and struts.

export function rod(m, p, q, r, key = 'dark') {
  const a = new THREE.Vector3(...p), b = new THREE.Vector3(...q), d = b.clone().sub(a), len = d.length();
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), c = a.add(b).multiplyScalar(.5);
  if (!own(m)) { m.put(key, new THREE.CylinderGeometry(r, r, len, 6).applyQuaternion(turn).translate(c.x, c.y, c.z)); return; }
  const s = move(cylDraft(r, r, len, 6), mx.makeRotationFromQuaternion(turn));
  m.put(key, flat(move(s, mx.makeTranslation(c.x, c.y, c.z))));
}

// A flat ring face round (x, z) at height y that looks up or down.

export function disc(m, r0, r1, y, up, key, x = 0, z = 0) {
  const g = new THREE.RingGeometry(r0, r1, Math.max(24, Math.ceil(TAU * r1 / 12)), 1);
  m.put(key, tri(g.rotateX(up ? -Math.PI / 2 : Math.PI / 2).translate(x, y, z), key));
}

// A slab w wide on the ray at angle a, its side profile given as [r, y] points.

export function fin(m, pts, w, a, key = 'keel') {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([r, y]) => new THREE.Vector2(r, y))), { depth: w, bevelEnabled: false });
  m.put(key, tri(g.translate(0, 0, -w / 2).rotateY(-a), key));
}

// Cubes s across, every step meters from p to q, for lamp rows on cables and edges.

export function beads(m, p, q, step, s, key = 'lamp') {
  const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / step));
  for (let i = 0; i <= n; i++) box(m, s, s, s, ...p.map((v, k) => v + (q[k] - v) * i / n), key);
}

// A dome of radius r on a flat base at height y, closed so a cut shows its section.

export function dome(m, r, y, sy, key = 'hull') {
  m.put(key, tri(new THREE.SphereGeometry(r, 48, 16, 0, TAU, 0, Math.PI / 2).scale(1, sy, 1).translate(0, y, 0)));
  m.put('plain', new THREE.CircleGeometry(r, 48).rotateX(Math.PI / 2).translate(0, y, 0));
}

// An open cone from radius r0 at height y0 to r1 at y1, seen from inside, such as a dock's flared mouth.

export function funnel(m, r0, y0, r1, y1, key) {
  const Q = quads(), seg = 48, l = Math.hypot(r1 - r0, y1 - y0);
  let nr = -(y1 - y0) / l, ny = (r1 - r0) / l;
  if (nr > 0) { nr = -nr; ny = -ny; }
  const P = (r, y, a) => [[r * Math.cos(a), y, r * Math.sin(a)], [nr * Math.cos(a), ny, nr * Math.sin(a)], [a * r, y]];
  for (let i = 0; i < seg; i++) {
    const a = i / seg * TAU, b = (i + 1) / seg * TAU;
    Q.quad([P(r0, y0, a), P(r0, y0, b), P(r1, y1, b), P(r1, y1, a)]);
  }
  m.put(key, Q.geo());
}

// Puts a module at angle a (radians), height y and radius r, its local +x pointing away from the tether.

export const at = (m, a, y, r) => { m.group.position.set(r * Math.cos(a), y, r * Math.sin(a)); m.group.rotation.y = -a; };

// ---------- interiors ----------

// Rooms: lit boxes of mixed colors. They show only where a module is cut open.

const ROOM = [[1, .85, .6], [1, .95, .85], [.5, .95, 1], [1, .5, .8], [.6, 1, .6]];
export function room(m, w, h, d, x, y, z, ry = 0) {
  const g = flat(move(move(boxDraft(w, h, d), mx.makeRotationY(ry)), mx.makeTranslation(x, y, z)));
  const c = ROOM[m.rand() * ROOM.length | 0], k = .6 + m.rand() * 1.6, n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) col[i] = c[i % 3] * k;
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  m.put('room', g);
}

// Floors every step meters inside a ring sector, with rooms on them.

export function floors(m, r0, r1, y0, y1, a0 = 0, a1 = TAU, step = 9) {
  m.interior = true;
  for (let y = y0 + step; y < y1 - 2; y += step) {
    arc(m, r0 + 1, r1 - 1, y, y + .8, a0, a1, 'deck', 'deck');
    const n = Math.ceil((a1 - a0) * (r0 + r1) / 2 / 14);
    for (let i = 0; i < n; i++) if (m.rand() < .55) {
      const a = a0 + (a1 - a0) * (i + .5) / n, r = r0 + 4 + m.rand() * (r1 - r0 - 8);
      room(m, 6 + m.rand() * 5, step * .55, 5, r * Math.cos(a), y + .8 + step * .28, r * Math.sin(a), -a);
    }
  }
}

// Floors as stacked discs inside a sphere of radius r.

export function sphereFloors(m, r, step = 8) {
  m.interior = true;
  for (let y = -r + step; y < r - 2; y += step) {
    const rr = Math.sqrt(r * r - y * y) - 2;
    m.put('deck', own(m) ? flat(move(cylDraft(rr, rr, .8, 40), mx.makeTranslation(0, y, 0))) : new THREE.CylinderGeometry(rr, rr, .8, 40).translate(0, y, 0));
    for (let i = 0; i < 8; i++) if (m.rand() < .6) { const a = i * TAU / 8 + m.rand() * .3, q = rr * (.3 + m.rand() * .6); room(m, 6, step * .55, 5, q * Math.cos(a), y + .4 + step * .28, q * Math.sin(a), -a); }
  }
}

// Floors inside a box.

export function boxFloors(m, w, h, d, x, y, z, step = 8) {
  m.interior = true;
  for (let k = -h / 2 + step; k < h / 2 - 2; k += step) {
    box(m, w - 2, .8, d - 2, x, y + k, z, 'deck');
    for (let i = 0; i < Math.round(w / 12); i++) if (m.rand() < .6) room(m, 7, step * .55, d * .4, x - w / 2 + 6 + i * 12, y + k + .4 + step * .28, z + (m.rand() - .5) * d * .3);
  }
}

// ---------- finishing ----------

// Material keys a module can fill. Solid keys get a section twin, so a cut shows a face; glows do not.
//   hull: plates with lit windows. band: darker plates with ribbon windows. plain: bare plates. keel: dark plates
//   with marker lights, for undersides and frames. dark: unlit structure. deck: floors. room: lit rooms.
//   glass, green, neon (the module's accent), dim (accent, faint), white, warm (amber), lamp (floodlight), red.
//   street: faint amber for lit paving. lawn: dark grass with a faint green glow.
//   The Castle adds gold, copper and rust metal, hazard (yellow and black stripes), shell (pale blast-shell plates)
//   and rockcut (bare rock, whose cut face shows ROCKCUT).

export const GLOWS = ['neon', 'white', 'dim', 'glass', 'green', 'warm', 'lamp', 'red', 'street'];
export const SECTION = 0x3c5770, ROCKCUT = 0x2e2924;
export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .25, ...o });
export const glow = (color, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });

// Small lights. A lamp, bead or strip thinner than a pixel breaks up and blinks as the camera moves. The glow keys in
// WIDE hold each part at least 1.25 CSS pixels and 1.5 device pixels across, at most WIDE_MAX times its size, and
// dim it by the square root of the widening, so it stays bright enough to bloom. spans(g) finds each connected part
// of a non-indexed geometry and its three main axes, and stores every vertex's offset from the part's center along
// each axis (aSpan0 to aSpan2). The vertex shader stretches each offset to half the size it needs on screen, so no
// vertex moves more than about a pixel. An axis that faces the camera keeps its size. A build may run spans() on a
// module's glow bins early, in its own slices, and finish() then skips those geometries.

export const WIDE = ['neon', 'white', 'dim', 'green', 'warm', 'lamp', 'red'];
const WIDE_MAX = 4, wideU = { uWideH: { value: 800 }, uWidePx: { value: 1.5 } }, bufSize = new THREE.Vector2(), spanned = new WeakSet();

// Finds the axes of part r with Jacobi sweeps on its spread, C[9r] to C[9r + 8]. Axis j goes to AX[9r + j],
// AX[9r + 3 + j] and AX[9r + 6 + j].

const A3 = new Float64Array(9), V9 = new Float64Array(9);
function axes3(C, r, AX) {
  const c = A3, v = V9;
  for (let k = 0; k < 9; k++) { c[k] = C[9 * r + k]; v[k] = k % 4 === 0 ? 1 : 0; }
  for (let sweep = 0; sweep < 8; sweep++) for (let pq = 0; pq < 3; pq++) {
    const p = pq === 2 ? 1 : 0, q = pq === 0 ? 1 : 2;
    if (Math.abs(c[3 * p + q]) < 1e-9) continue;
    const th = (c[3 * q + q] - c[3 * p + p]) / (2 * c[3 * p + q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.hypot(th, 1));
    const co = 1 / Math.hypot(t, 1), s = t * co;
    for (let k = 0; k < 3; k++) { const x = c[3 * k + p], y = c[3 * k + q]; c[3 * k + p] = co * x - s * y; c[3 * k + q] = s * x + co * y; }
    for (let k = 0; k < 3; k++) { const x = c[3 * p + k], y = c[3 * q + k]; c[3 * p + k] = co * x - s * y; c[3 * q + k] = s * x + co * y; }
    for (let k = 0; k < 3; k++) { const x = v[3 * k + p], y = v[3 * k + q]; v[3 * k + p] = co * x - s * y; v[3 * k + q] = s * x + co * y; }
  }
  AX.set(v, 9 * r);
}

// spans() keeps its scratch arrays from call to call for parts of up to 16k corners, and grows them to fit. It finds
// equal corners through an open-addressed table (hk, hv, hs) whose size is a power of two. A slot is in use when its
// stamp is the current call's.

const SC = {}, scratch = (sc, k, Type, n) => sc[k]?.length >= n ? sc[k] : (sc[k] = new Type(n));
let stamp = 0;

export function spans(g) {
  if (spanned.has(g)) return g;
  spanned.add(g);
  g.computeBoundingBox();
  const P = g.attributes.position.array, n = P.length / 3, { min, max } = g.boundingBox;
  const q = Math.max(1e-3, (Math.max(max.x - min.x, max.y - min.y, max.z - min.z) + 1) / 131000);
  const sc = n <= 16384 ? SC : {}, id = scratch(sc, 'id', Int32Array, n), first = scratch(sc, 'first', Int32Array, n), up = scratch(sc, 'up', Int32Array, n);
  let size = 1024;
  while (size < 2 * n) size *= 2;
  const hk = scratch(sc, 'hk', Float64Array, size), hv = scratch(sc, 'hv', Int32Array, size), hs = scratch(sc, 'hs', Int32Array, size);
  if (++stamp > 1e9) { SC.hs?.fill(0); hs.fill(0); stamp = 1; }

  // Corners closer than q (a millimeter in most parts) are one corner. Triangles join their corners into parts.

  const U = weld(P, n, q, min.x, min.y, min.z, id, first, up, hk, hv, hs);
  for (let i = 0; i + 2 < n; i += 3) { const r = find(up, id[i]); up[find(up, id[i + 1])] = r; up[find(up, id[i + 2])] = find(up, id[i]); }

  // Each part's center and the spread of its corners about it, whose eigenvectors are its axes.

  const root = scratch(sc, 'root', Int32Array, U), M = scratch(sc, 'M', Float64Array, 3 * U), AX = scratch(sc, 'AX', Float64Array, 9 * U);
  const sum = scratch(sc, 'sum', Float64Array, 4 * U).fill(0, 0, 4 * U), C = scratch(sc, 'C', Float64Array, 9 * U).fill(0, 0, 9 * U);
  for (let u = 0; u < U; u++) root[u] = find(up, u);
  spread(P, U, first, root, sum, M, C);
  for (let u = 0; u < U; u++) if (root[u] === u) axes3(C, u, AX);
  const S = [0, 1, 2].map(() => new Float32Array(n * 3));
  offsets(P, n, id, first, root, M, AX, S[0], S[1], S[2]);
  S.forEach((s, a) => g.setAttribute(`aSpan${a}`, new THREE.BufferAttribute(s, 3)));
  return g;
}

// The phases of spans() are functions of their own, so each one compiles early and fast. find() returns the
// union-find root of i and halves the path on the way.

function find(up, i) {
  while (up[i] !== i) i = up[i] = up[up[i]];
  return i;
}

// Gives each corner the index of its key in id, and each key its first corner in first. Keys match as in a Map, so
// every NaN key is one key. Returns the count of keys.

function weld(P, n, q, x0, y0, z0, id, first, up, hk, hv, hs) {
  const mask = hk.length - 1;
  let U = 0, nan = -1;
  for (let i = 0; i < n; i++) {
    const key = (Math.round((P[3 * i] - x0) / q) * 131072 + Math.round((P[3 * i + 1] - y0) / q)) * 131072 + Math.round((P[3 * i + 2] - z0) / q);
    let u;
    if (key !== key) {
      if (nan < 0) { nan = U; up[U] = U; first[U++] = i; }
      u = nan;
    } else {
      let h = Math.imul((key >>> 0) ^ Math.imul((key / 4294967296) | 0, 0x85ebca6b), 0x9e3779b1);
      h = (h ^ h >>> 15) & mask;
      while (hs[h] === stamp && hk[h] !== key) h = h + 1 & mask;
      if (hs[h] === stamp) u = hv[h];
      else { hs[h] = stamp; hk[h] = key; hv[h] = u = U; up[U] = U; first[U++] = i; }
    }
    id[i] = u;
  }
  return U;
}

// Sums each part's corners, one per key, into its center M and its spread C.

function spread(P, U, first, root, sum, M, C) {
  for (let u = 0; u < U; u++) { const r = root[u], i = first[u]; for (let a = 0; a < 3; a++) sum[4 * r + a] += P[3 * i + a]; sum[4 * r + 3]++; }
  for (let r = 0; r < U; r++) if (root[r] === r) { const c = sum[4 * r + 3]; M[3 * r] = sum[4 * r] / c; M[3 * r + 1] = sum[4 * r + 1] / c; M[3 * r + 2] = sum[4 * r + 2] / c; }
  for (let u = 0; u < U; u++) {
    const r = root[u], i = first[u], o = 9 * r;
    const d0 = P[3 * i] - M[3 * r], d1 = P[3 * i + 1] - M[3 * r + 1], d2 = P[3 * i + 2] - M[3 * r + 2];
    C[o] += d0 * d0; C[o + 1] += d0 * d1; C[o + 2] += d0 * d2;
    C[o + 3] += d1 * d0; C[o + 4] += d1 * d1; C[o + 5] += d1 * d2;
    C[o + 6] += d2 * d0; C[o + 7] += d2 * d1; C[o + 8] += d2 * d2;
  }
}

// Each corner's offset from its part's center along each axis. A corner at the very same point as its key's first
// corner, zeros signed alike, copies that corner's offsets.

function offsets(P, n, id, first, root, M, AX, S0, S1, S2) {
  for (let i = 0, k = 0; i < n; i++, k += 3) {
    const x = P[k], y = P[k + 1], z = P[k + 2], j = 3 * first[id[i]];
    if (j < k && x === P[j] && y === P[j + 1] && z === P[j + 2] && (x !== 0 || 1 / x === 1 / P[j]) && (y !== 0 || 1 / y === 1 / P[j + 1]) && (z !== 0 || 1 / z === 1 / P[j + 2])) {
      S0[k] = S0[j]; S0[k + 1] = S0[j + 1]; S0[k + 2] = S0[j + 2];
      S1[k] = S1[j]; S1[k + 1] = S1[j + 1]; S1[k + 2] = S1[j + 2];
      S2[k] = S2[j]; S2[k + 1] = S2[j + 1]; S2[k + 2] = S2[j + 2];
      continue;
    }
    const r = root[id[i]], o = 9 * r, dx = x - M[3 * r], dy = y - M[3 * r + 1], dz = z - M[3 * r + 2];
    let ex = AX[o], ey = AX[o + 3], ez = AX[o + 6], t = dx * ex + dy * ey + dz * ez;
    S0[k] = ex * t; S0[k + 1] = ey * t; S0[k + 2] = ez * t;
    ex = AX[o + 1]; ey = AX[o + 4]; ez = AX[o + 7]; t = dx * ex + dy * ey + dz * ez;
    S1[k] = ex * t; S1[k + 1] = ey * t; S1[k + 2] = ez * t;
    ex = AX[o + 2]; ey = AX[o + 5]; ez = AX[o + 8]; t = dx * ex + dy * ey + dz * ez;
    S2[k] = ex * t; S2[k + 1] = ey * t; S2[k + 2] = ez * t;
  }
}

// Copies a bin's geometry and moves it as g.clone().applyMatrix4(matrix) does, through move() when its corners and
// normals are plain floats. Only the merged mesh keeps the copy, so the copy leaves out what merging ignores, such
// as groups and bounds.

function moved(g, matrix) {
  const A = g.attributes, p = A.position, n = A.normal;
  const plain = a => a?.isBufferAttribute && a.itemSize === 3 && !a.normalized && a.array instanceof Float32Array;
  if (g.index || A.tangent || !plain(p) || !plain(n) || p.count !== n.count) return g.clone().applyMatrix4(matrix);
  for (const k in g.morphAttributes) return g.clone().applyMatrix4(matrix);
  const c = new THREE.BufferGeometry();
  for (const k in A) c.setAttribute(k, A[k].clone());
  c.morphTargetsRelative = g.morphTargetsRelative;
  move({ P: c.attributes.position.array, N: c.attributes.normal.array, n: p.count }, matrix);
  return c;
}

// Makes a glow material widen its parts as above. Before it draws, the mesh sets the frame's height and the width it
// needs, both in device pixels.

function widen(mat) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, wideU);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aSpan0, aSpan1, aSpan2;\nuniform float uWideH, uWidePx;\nvarying float vWideDim;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vWideDim = 1.;
        vec3 wideC = position - aSpan0 - aSpan1 - aSpan2;
        vec4 wideW = modelMatrix * vec4(wideC, 1.);
        float wideZ = -(viewMatrix * wideW).z;
        if (wideZ > 0.) {
          float need = uWidePx * 2. * wideZ / (projectionMatrix[1][1] * uWideH), area = 1.;
          vec3 wideV = normalize(cameraPosition - wideW.xyz);
          vec3 sp[3]; sp[0] = aSpan0; sp[1] = aSpan1; sp[2] = aSpan2;
          for (int i = 0; i < 3; i++) {
            float e = 2. * length(sp[i]);
            if (e < 1e-4) continue;
            float k = clamp(need / e, 1., ${WIDE_MAX.toFixed(1)});
            k = mix(k, 1., abs(dot(normalize(mat3(modelMatrix) * sp[i]), wideV)));
            transformed += sp[i] * (k - 1.);
            area *= k;
          }
          vWideDim = inversesqrt(area);
        }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vWideDim;')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( diffuse * vWideDim, opacity );');
  };
  return mat;
}
const wideFrame = renderer => {
  const t = renderer.getRenderTarget();
  wideU.uWideH.value = t ? t.height : renderer.getDrawingBufferSize(bufSize).y;
  wideU.uWidePx.value = Math.max(1.5, 1.25 * renderer.getPixelRatio());
};

// Builds each module's materials and meshes. Every module that is not shared gets its own materials and one mesh
// per key, and if it can open, its rooms and a hidden section twin for each solid mesh. Each set of shared modules
// gets one material set (from its first module) and one mesh per key, in its first module's parent, with no rooms
// or sections. Tips become one instanced mesh of blinking red beacons per module or shared set, and cars one
// instanced mesh per module.
// opts.tex brings textures ({ win, plate, ribbon, marks }) for the midway palette, opts.tipMat the beacons'
// material, and opts.patch(material) runs on every lit material made here. m.own lists materials a module made
// itself, which clip with it. Returns { tipMat, lifts, update(t) }, where update moves the cars and blinks the tips.

export function finish(modules, { patch, tex, tipMat } = {}) {
  const T = new Map(), R = stream(0x5ca1e);
  let base, hazardTex, seamTex, rustTex;
  const texOf = p => {
    if (!T.has(p)) T.set(p, p === 'midway' && tex ? tex : { win: windows(p, stream(hash(`win/${p}`))), ribbon: ribbons(p, stream(hash(`ribbon/${p}`))), ...(base ??= { plate: plates(R), marks: markers(R) }) });
    return T.get(p);
  };
  tipMat ??= new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3a2a).multiplyScalar(5) });

  const lifts = [], lit = (mats, k, make) => { const m = mats[k] = make(); patch?.(m); };
  function materials(m, bins = m.bins) {
    const { win, plate, ribbon, marks } = texOf(m.palette);
    const mats = {}, L = (k, make) => lit(mats, k, make);
    L('hull', () => std(0x9aa4b0, { map: plate, emissive: 0xffffff, emissiveMap: win, emissiveIntensity: 2 }));
    L('plain', () => std(0x87919c, { map: plate }));
    L('dark', () => std(0x2b323b, { roughness: .8 }));
    L('deck', () => std(0x3a4552, { emissive: 0x0e1c2a }));
    L('keel', () => std(0x363c44, { map: plate, roughness: .55, metalness: .45, emissive: 0xffffff, emissiveMap: marks, emissiveIntensity: 2.5 }));
    L('band', () => std(0x48505a, { map: plate, emissive: 0xffffff, emissiveMap: ribbon, emissiveIntensity: 2.2 }));
    Object.assign(mats, {
      room: new THREE.MeshBasicMaterial({ vertexColors: true }),
      glass: glow(0x6fb6ff, .9),
      green: glow(0x7dff6a, 2.5),
      neon: glow(m.accent, 4), white: glow(0xffffff, 3), dim: glow(m.accent, 1.3),
      warm: glow(0xffa860, 3.2), lamp: glow(0xfff1d6, 2.6), red: glow(0xff3a2a, 3),
      street: glow(0xffb070, 1.15),
    });
    for (const k of WIDE) widen(mats[k]);
    L('lawn', () => std(0x1a2e1c, { emissive: 0x2e8a3c, emissiveIntensity: .55, roughness: .9 }));

    // The Castle's keys, made only where a module uses them.

    const has = k => k in bins;
    if (has('gold')) L('gold', () => std(0xd9a441, { map: seamTex ??= seams(R), metalness: .55, roughness: .3, emissive: 0x3c2806 }));
    if (has('copper')) L('copper', () => std(0xb06a40, { map: seamTex ??= seams(R), metalness: .45, roughness: .4 }));
    if (has('rust')) L('rust', () => std(0xb0805e, { map: rustTex ??= streaks(R), metalness: .2, roughness: .85 }));
    if (has('hazard')) L('hazard', () => std(0xffffff, { map: hazardTex ??= hazard(), roughness: .6, metalness: .1, emissive: 0xffffff, emissiveMap: hazardTex, emissiveIntensity: .25 }));
    if (has('shell')) L('shell', () => std(0xc6c8ca, { map: seamTex ??= seams(R), roughness: .65, metalness: .15 }));
    if (has('rockcut')) L('rockcut', () => std(0x2b2926, { roughness: .95, metalness: 0 }));
    return mats;
  }
  const tipsOf = (list, parent) => {
    const tips = new THREE.InstancedMesh(new THREE.SphereGeometry(1.6, 6, 4), tipMat, list.length), o = new THREE.Object3D();
    list.forEach(([x, y, z, s = 1], i) => { o.position.set(x, y, z); o.scale.setScalar(s); o.updateMatrix(); tips.setMatrixAt(i, o.matrix); });
    parent.add(tips);
  };
  const merge = (m, k, list) => {
    if (WIDE.includes(k)) list.forEach(spans);
    const g = mergeGeometries(list);
    if (!g) console.error(`parts: ${m.name} mixes attributes in its ${k} bin, which is left out`);
    return g;
  };
  const cars = m => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff1d6).multiplyScalar(3.4) });
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(6, 9, 8), mat, m.cars.length);
    mesh.frustumCulled = false;
    m.group.add(mesh); m.clip.push(mat);
    lifts.push([mesh, m.cars]);
  };

  const sets = new Map();
  for (const m of modules) {
    if (m.shared) {
      const key = m.district ? `${m.district}/${m.shared}` : m.shared;
      if (!sets.has(key)) sets.set(key, []);
      sets.get(key).push(m);
      continue;
    }
    m.mats = materials(m);
    m.section = new THREE.MeshBasicMaterial({ color: SECTION, side: THREE.BackSide });
    if (m.open && 'rockcut' in m.bins) m.rockSection = new THREE.MeshBasicMaterial({ color: ROCKCUT, side: THREE.BackSide });
    m.sections = new THREE.Group();
    m.sections.visible = false;
    for (const [k, list] of Object.entries(m.bins)) {
      const inner = k === 'room' || k === 'deck', g = (!inner || m.open) && merge(m, k, list);
      if (!g) continue;
      const mesh = new THREE.Mesh(g, m.mats[k]);
      if (WIDE.includes(k)) mesh.onBeforeRender = wideFrame;
      mesh.userData.static = true;
      if (k === 'glass') mesh.userData.casts = false;
      if (inner) mesh.visible = false;
      (inner ? (m.inner ??= []) : []).push(mesh);
      m.group.add(mesh);
      if (m.open && !GLOWS.includes(k) && !inner) m.sections.add(new THREE.Mesh(g, k === 'rockcut' ? m.rockSection : m.section));
    }
    m.group.add(m.sections);
    m.clip = [...Object.values(m.mats), m.section, ...(m.rockSection ? [m.rockSection] : []), ...(m.edge ? [m.edge] : []), ...(m.own ?? [])];
    if (m.tips) tipsOf(m.tips, m.group);

    // Lift cars, one instanced mesh per module. They clip with it when it opens.

    if (m.cars) cars(m);
  }

  // Shared sets: each module's bins move into its first module's parent, through the module's own transform.

  const rel = new THREE.Matrix4(), inv = new THREE.Matrix4(), v = new THREE.Vector3();
  for (const [key, list] of sets) {
    const head = list[0], root = head.group.parent ?? head.group, bins = {}, tips = [];
    root.updateWorldMatrix(true, false);
    inv.copy(root.matrixWorld).invert();
    for (const m of list) {
      m.group.updateWorldMatrix(true, false);
      rel.multiplyMatrices(inv, m.group.matrixWorld);
      for (const [k, geos] of Object.entries(m.bins)) if (k !== 'room' && k !== 'deck') for (const g of geos) (bins[k] ??= []).push(moved(g, rel));
      for (const [x, y, z, s] of m.tips ?? []) tips.push([...v.set(x, y, z).applyMatrix4(rel).toArray(), s]);
    }
    const mats = materials(head, bins);
    for (const m of list) {
      Object.assign(m, { mats, clip: [], sections: new THREE.Group(), inner: [] });
      if (m.cars) cars(m);
    }
    for (const [k, geos] of Object.entries(bins)) {
      const g = merge(head, k, geos);
      if (!g) continue;
      const mesh = new THREE.Mesh(g, mats[k]);
      if (WIDE.includes(k)) mesh.onBeforeRender = wideFrame;
      mesh.name = `${key}:${k}`;
      mesh.userData.static = true;
      if (k === 'glass') mesh.userData.casts = false;
      root.add(mesh);
    }
    if (tips.length) tipsOf(tips, root);
  }

  // A module's parts open with it.

  for (const m of modules) for (const p of m.parts) m.clip.push(...p.clip);

  const car = new THREE.Object3D();
  return {
    tipMat, lifts,

    // Each car waits at both ends of its shaft and eases between them. Tips blink together.

    update(t) {
      for (const [mesh, list] of lifts) {
        for (let i = 0; i < list.length; i++) {
          const c = list[i], u = (t / c.period + c.phase) % 1, k = Math.min(1, Math.max(0, ((u < .5 ? u * 2 : 2 - u * 2) - .12) / .76));
          car.position.set(c.r * Math.cos(c.a), c.y0 + (c.y1 - c.y0) * k * k * (3 - 2 * k), c.r * Math.sin(c.a));
          car.rotation.y = -c.a;
          car.updateMatrix();
          mesh.setMatrixAt(i, car.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
      }
      tipMat.color.setRGB(Math.sin(t * 2.2) > .3 ? 5 : .2, .3, .2);
    },
  };
}
