// The Challenger Planetoid's shape. Everything here is INVENTED: the canon gives only a carbonaceous asteroid about
// 5 km across. The look follows the sourcebook art (near-black, crumpled like crushed foil) and real small bodies
// (Steins' facets, Eros' ponds and grooves, Itokawa's boulders).
//
// The shape is one radius per direction, held on the height cube (rock.cube.js). It is built in this order:
//   base      ellipsoid, facet planes, big concavities, crags outside the districts' ground and the crumple
//             (folds), a pure function per face
//   craters   a power-law spread, oldest first, each replacing the ground under it
//   grooves   pit chains along the meridians of the flanks, where loose rock slides toward Farside, and slanted
//             sets that the low sun picks out
//   ponds     regolith pressed onto Nearside, level across the tether axis
//   stamps    the districts' cuts
// Then come occlusion, boulders, the detail texture, mesh chunks on request and the floodlight bake.
// The file has no DOM or three.js in it, so it runs in a worker (rock.worker.js), on the main thread and in node.

import { FACES, Q, toFace, toDir, cube } from './rock.cube.js';

const D = Math.PI / 180, RREF = 2400, CQ = 128;
export const AXES = [2400, 2700, 2100];
export const dirAt = (θ, φ) => [Math.sin(θ * D) * Math.cos(φ * D), -Math.cos(θ * D), Math.sin(θ * D) * Math.sin(φ * D)];

export function rng(seed) {
  let s = seed | 0;
  return () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const norm = v => { const k = 1 / Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2] + 1e-24); v[0] *= k; v[1] *= k; v[2] *= k; return v; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// A tangent frame at a direction: ex toward growing φ (east), ey toward growing θ (away from the Nearside pole).

function frame(c) {
  let ex = cross([0, -1, 0], c);
  if (Math.hypot(...ex) < 1e-4) ex = [0, 0, 1]; else ex = norm(ex);
  return { ex, ey: norm(cross(ex, c)) };
}

// Smooth value noise on a lattice, for the slow fields (lumps, warp, weathering).

function hash3(x, y, z, s) {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(z, 0x9e3779b1) ^ s;
  h = Math.imul(h ^ h >>> 15, 0x85ebca6b); h = Math.imul(h ^ h >>> 13, 0xc2b2ae35);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
}
function vnoise(x, y, z, s) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let a = x - xi, b = y - yi, c = z - zi;
  a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c);
  const l = (p, q, t) => p + (q - p) * t;
  return l(l(l(hash3(xi, yi, zi, s), hash3(xi + 1, yi, zi, s), a), l(hash3(xi, yi + 1, zi, s), hash3(xi + 1, yi + 1, zi, s), a), b),
    l(l(hash3(xi, yi, zi + 1, s), hash3(xi + 1, yi, zi + 1, s), a), l(hash3(xi, yi + 1, zi + 1, s), hash3(xi + 1, yi + 1, zi + 1, s), a), b), c) * 2 - 1;
}

// Lattice noise that is flat inside each cell's six tetrahedra: values on a cubic lattice, joined linearly. Cut by
// the rock's surface it gives flat facets that meet in straight creases running every way.

function facetNoise(x, y, z, s) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), a = x - xi, b = y - yi, c = z - zi;
  const v0 = hash3(xi, yi, zi, s), v3 = hash3(xi + 1, yi + 1, zi + 1, s);
  let v1, v2, f1, f2, f3;
  if (a >= b) {
    if (b >= c) { v1 = hash3(xi + 1, yi, zi, s); v2 = hash3(xi + 1, yi + 1, zi, s); f1 = a; f2 = b; f3 = c; }
    else if (a >= c) { v1 = hash3(xi + 1, yi, zi, s); v2 = hash3(xi + 1, yi, zi + 1, s); f1 = a; f2 = c; f3 = b; }
    else { v1 = hash3(xi, yi, zi + 1, s); v2 = hash3(xi + 1, yi, zi + 1, s); f1 = c; f2 = a; f3 = b; }
  } else if (a >= c) { v1 = hash3(xi, yi + 1, zi, s); v2 = hash3(xi + 1, yi + 1, zi, s); f1 = b; f2 = a; f3 = c; }
  else if (b >= c) { v1 = hash3(xi, yi + 1, zi, s); v2 = hash3(xi, yi + 1, zi + 1, s); f1 = b; f2 = c; f3 = a; }
  else { v1 = hash3(xi, yi, zi + 1, s); v2 = hash3(xi, yi + 1, zi + 1, s); f1 = c; f2 = b; f3 = a; }
  return (v0 + f1 * (v1 - v0) + f2 * (v2 - v1) + f3 * (v3 - v2)) * 2 - 1;
}

// ---------- the base shape ----------

// Facet planes: [θ, φ, depth under the ellipsoid]. Each cuts a flat off the ellipsoid, as on Steins, and meets the
// rest in an edge rounded over 30 m. The first is
// the Nearside floor across the tether, where the terminal stands.
// Hollows: [θ, φ, radius, depth], old basins that bite into the outline. The first is the old carbon quarry's basin
// (PLAN §3.1, θ 112, φ 15).

const FACETS = [
  [0, 0, 135], [80, 114, 320], [62, 30, 300], [118, 300, 420], [58, 250, 330],
  [150, 150, 380], [140, 40, 260], [78, 180, 180], [45, 150, 160], [100, 235, 240], [120, 86, 440], [60, 276, 400],
];
const HOLLOWS = [[112, 15, 950, 620], [84, 288, 780, 500], [77, 208, 600, 360], [146, 215, 520, 220], [52, 75, 380, 90]];

// Clefts: [[θ, φ] from, [θ, φ] to, half width, depth], long valleys that notch the outline when seen end on.

const CLEFTS = [[[62, 262], [116, 304], 430, 270], [[68, 40], [104, 60], 300, 210]];

// The crumple: octaves of facet noise, each on its own turned lattice, as [nine matrix entries over the cell size,
// offset, amplitude, cell size]. A slow warp bends the lattices a little, so the facets stay flat but never line up.

const lattice = (q, w, cell, offset, amp) => {
  const sw = Math.sin(w / 2), x = q[0] * sw, y = q[1] * sw, z = q[2] * sw, c = Math.cos(w / 2), k = 1 / cell;
  return [(1 - 2 * (y * y + z * z)) * k, 2 * (x * y - z * c) * k, 2 * (x * z + y * c) * k, 2 * (x * y + z * c) * k, (1 - 2 * (x * x + z * z)) * k, 2 * (y * z - x * c) * k,
    2 * (x * z - y * c) * k, 2 * (y * z + x * c) * k, (1 - 2 * (x * x + y * y)) * k, offset, amp, cell];
};
const FOLDS = (() => {
  const r = rng(7102), list = [];
  for (const [cell, amp] of [[540, 105], [262, 72], [129, 42], [63, 18], [31, 6.2], [15.2, 2]]) {
    const q = norm([r() - .5, r() - .5, r() - .5, r() - .5].slice(0, 3)), w = r() * 6.2832;
    list.push(lattice(q, w, cell, r() * 100, amp));
  }
  return list;
})();

// Ground the districts stand on, as [θ, φ, radius in meters]. The crags below leave it as it is. SITES are the
// sites of PLAN §3.1; the crags fade in from 120 m to 600 m outside them. SEATS are modules seated on bare ground
// without a stamp: traffic.js's RACKS and ROCKETS on the equator and mcnair/banks.js's SITES. They and every stamp
// passed to build() fade in from 60 m to 300 m outside.

const SITES = [
  [0, 0, 620], [34, 105, 520], [22, 60, 320], [16, 165, 160], [24, 300, 220],
  [36, 182, 420], [40, 205, 420], [42, 228, 420], [44, 325, 420], [47, 350, 420], [48, 15, 420],
  [50, 255, 320], [68, 98, 380], [68, 116, 380], [68, 134, 380], [105, 140, 360], [118, 168, 260],
  [122, 205, 700], [180, 0, 500], [140, 240, 380], [132, 275, 320], [150, 330, 260],
  [128, 75, 260], [128, 88, 260], [128, 100, 260], [118, 55, 260], [148, 80, 220], [112, 15, 820],
];
const SEATS = [
  ...[68, 95, 168, 192, 252, 280, 340].map(φ => [90, φ, 180]), ...[45, 135, 225, 315].map(φ => [90, φ, 45]),
  [97, 120.4, 100], [82.3, 298.9, 100], [142.5, 19.8, 100], [54.3, 36.9, 100], [67.7, 207.1, 100],
  [145.6, 191.6, 100], [24.7, 271.9, 100], [39.5, 138.8, 100], [107.6, 248.7, 100], [102.7, 65.7, 100],
];

// The kept ground for a list of stamps, as [unit direction, full keep, no keep, cosine of the reach]. A trench
// keeps a row of discs along its line.

export function keep(stamps = []) {
  const list = SITES.map(k => [...k, 120, 600]).concat(SEATS.map(k => [...k, 60, 300]));
  for (const s of stamps) {
    if (s.kind === 'trench') {
      const A = dirAt(...s.from), B = dirAt(...s.to), r = s.width / 2 + (s.edge ?? 20), steps = Math.ceil(Math.acos(clamp(dot(A, B), -1, 1)) * RREF / r);
      for (let i = 0; i <= steps; i++) {
        const d = norm([0, 1, 2].map(q => A[q] + (B[q] - A[q]) * i / steps));
        list.push([Math.acos(-d[1]) / D, Math.atan2(d[2], d[0]) / D, r, 60, 300]);
      }
    } else if (Number.isFinite(s.θ) && Number.isFinite(s.φ)) {
      const r = s.kind === 'slot' ? Math.hypot(s.w, s.h) / 2 : s.kind === 'bowl' ? s.r * 1.12 : s.r;
      list.push([s.θ, s.φ, r + (s.edge ?? 20), 60, 300]);
    }
  }
  return list.map(([θ, φ, r, a, b]) => [...dirAt(θ, φ), r + a, r + b, Math.cos(Math.min(Math.PI, (r + b) / 2450))]);
}

// How much of the kept ground lies at the unit direction d: 1 inside, 0 where the crags are free.

export function kept(d, list) {
  let k = 0;
  for (const s of list) {
    const c = d[0] * s[0] + d[1] * s[1] + d[2] * s[2];
    if (c > s[5]) k = Math.max(k, 1 - smooth(s[3], s[4], Math.acos(Math.min(1, c)) * 2450));
  }
  return k;
}

// Crags, outside that ground: bites as [θ, φ, radius, depth], clefts as CLEFTS, flat cuts as FACETS and the BLOCKS
// octave below. They notch the outline, and their walls stay under about 35°. The 262 m folds there take a lattice whose crease planes all
// lean 30° to 70° off the tether axis, so no long straight creases run down the flanks.

const CRAG_HOLLOWS = [[64, 56, 600, 210], [154, 22, 460, 200], [100, 240, 520, 230], [104, 90, 380, 150], [74, 2, 500, 210], [118, 344, 520, 220]];
const CRAG_CLEFTS = [[[60, 212], [84, 226], 480, 230], [[98, 300], [124, 316], 480, 220], [[138, 122], [152, 182], 520, 240]];
const CRAG_FACETS = [[70, 12, 190], [110, 276, 210], [146, 160, 170], [72, 334, 180]];
const TURN = (() => { const r = rng(2709); return lattice(norm([r() - .5, r() - .5, r() - .5]), r() * 6.2832, 262, 37.3, 72); })();

// Big flat-sided lumps and bites on crag ground: one octave of facet noise with 1150 m cells, mostly cutting in.

const BLOCKS = (() => { const r = rng(4417); return lattice(norm([r() - .5, r() - .5, r() - .5]), r() * 6.2832, 1150, 11.9, 1); })();

// Groove sets that cross the flanks, as [θ, φ of the middle, heading in degrees from the meridian toward east,
// length, lines, gap between lines, width], in meters. The first slants, so the low sun at home shades one wall of
// each line. The others run near the meridians, as loose rock slides toward Farside.

const CRAG_GROOVES = [[68, 168, 70, 1500, 5, 130, 52], [60, 72, 32, 1100, 4, 115, 46], [118, 318, 24, 1200, 4, 120, 48]];

const COARSE = 8;

// One face of the base shape. Returns the heights and the slow fields the later steps reuse.

export function baseFace(f, n, stamps = []) {
  const [fn, e1, e2] = FACES[f], KEPT = keep(stamps).filter(s => s[0] * fn[0] + s[1] * fn[1] + s[2] * fn[2] > Math.cos(Math.min(Math.PI, .96 + Math.acos(s[5]))));
  const m = n + 1, h = new Float32Array(m * m), tan = new Float64Array(m);
  for (let i = 0; i < m; i++) tan[i] = Math.tan((-1 + 2 * i / n) * Q);

  // Slow fields on a coarse grid: lumps, a warp vector, roughness and weathering.

  const cn = n / COARSE, cm = cn + 1, S = 7, slow = new Float32Array(cm * cm * S), d = [0, 0, 0];
  for (let j = 0; j < cm; j++) for (let i = 0; i < cm; i++) {
    toDir(f, -1 + 2 * i / cn, -1 + 2 * j / cn, d);
    const x = d[0] * 2.2, y = d[1] * 2.2, z = d[2] * 2.2, k = (j * cm + i) * S;
    slow[k + 6] = kept(d, KEPT);
    slow[k] = .62 * vnoise(x * .8, y * .8, z * .8, 11) + .38 * vnoise(x * 1.9, y * 1.9, z * 1.9, 12);
    slow[k + 1] = vnoise(x * 1.3, y * 1.3, z * 1.3, 21);
    slow[k + 2] = vnoise(x * 1.3, y * 1.3, z * 1.3, 22);
    slow[k + 3] = vnoise(x * 1.3, y * 1.3, z * 1.3, 23);
    slow[k + 4] = .6 * vnoise(x * 3.3, y * 3.3, z * 3.3, 31) + .4 * vnoise(x * 8.7, y * 8.7, z * 8.7, 32);
    slow[k + 5] = .5 * vnoise(x * 4.4, y * 4.4, z * 4.4, 41) + .3 * vnoise(x * 11, y * 11, z * 11, 42) + .2 * vnoise(x * 27, y * 27, z * 27, 43);
  }
  const facets = FACETS.map(([θ, φ, dep]) => { const d = dirAt(θ, φ); return [...d, 1 / Math.sqrt((d[0] / AXES[0]) ** 2 + (d[1] / AXES[1]) ** 2 + (d[2] / AXES[2]) ** 2) - dep]; });
  const hollows = HOLLOWS.map(([θ, φ, r, dep]) => [...dirAt(θ, φ), r / RREF, dep]);
  const valley = ([from, to, half, dep]) => {
    const A = dirAt(...from), B = dirAt(...to), gc = norm(cross(A, B));
    return { A, gc, side: cross(gc, A), total: Math.acos(clamp(dot(A, B), -1, 1)), half: half / RREF, dep };
  };
  const clefts = CLEFTS.map(valley), cragClefts = CRAG_CLEFTS.map(valley);
  const cragHollows = CRAG_HOLLOWS.map(([θ, φ, r, dep]) => [...dirAt(θ, φ), r / RREF, dep]);
  const cragFacets = CRAG_FACETS.map(([θ, φ, dep]) => { const d = dirAt(θ, φ); return [...d, 1 / Math.sqrt((d[0] / AXES[0]) ** 2 + (d[1] / AXES[1]) ** 2 + (d[2] / AXES[2]) ** 2) - dep]; });
  const weather = new Uint8Array(m * m), s6 = [0, 0, 0, 0, 0, 0, 0];
  for (let j = 0; j < m; j++) {
    const cj = Math.min(cn - 1, j / COARSE | 0), tj = j / COARSE - cj;
    for (let i = 0; i < m; i++) {
      const a = tan[i], b = tan[j], kk = 1 / Math.sqrt(1 + a * a + b * b);
      const dx = (fn[0] + a * e1[0] + b * e2[0]) * kk, dy = (fn[1] + a * e1[1] + b * e2[1]) * kk, dz = (fn[2] + a * e1[2] + b * e2[2]) * kk;
      const ci = Math.min(cn - 1, i / COARSE | 0), ti = i / COARSE - ci, c0 = (cj * cm + ci) * S;
      for (let q = 0; q < S; q++) s6[q] = (slow[c0 + q] * (1 - ti) + slow[c0 + S + q] * ti) * (1 - tj) + (slow[c0 + cm * S + q] * (1 - ti) + slow[c0 + cm * S + S + q] * ti) * tj;
      const crag = 1 - s6[6];
      let r = 1 / Math.sqrt((dx / AXES[0]) ** 2 + (dy / AXES[1]) ** 2 + (dz / AXES[2]) ** 2);
      r *= 1 + .025 * s6[0];
      let flat = 0, floor = 0;
      for (const p of facets) {
        const c = dx * p[0] + dy * p[1] + dz * p[2];
        if (c > .2) {
          const q = p[3] / c, t = clamp(.5 + .5 * (q - r) / 30, 0, 1);
          if (t < 1) { flat = Math.min(1, Math.max(0, r - q) / 60); floor = p === facets[0] ? flat : 0; r = q + (r - q) * t - 30 * t * (1 - t); }
        }
      }
      for (const p of hollows) {
        const c = dx * p[0] + dy * p[1] + dz * p[2];
        if (c > .5) { const t = Math.sqrt(Math.max(0, 2 - 2 * c)) / p[3]; if (t < 1) r -= p[4] * (1 - t * t) * (1 - .25 * t * t); }
      }
      for (const c of clefts) r -= cleft(c, dx, dy, dz);

      // Crags: carve is their depth and steep the slope of their walls, as rise over run.

      let carve = 0, steep = 0, cut = 0;
      if (crag > 0) {
        for (const p of cragHollows) {
          const c = dx * p[0] + dy * p[1] + dz * p[2];
          if (c > .5) {
            const t = Math.sqrt(Math.max(0, 2 - 2 * c)) / p[3];
            if (t < 1) { carve += p[4] * (1 - t * t) * (1 - .25 * t * t) * crag; steep += p[4] * (2.5 * t - t * t * t) / (p[3] * RREF) * crag; }
          }
        }
        for (const c of cragClefts) {
          const lat = Math.abs(dx * c.gc[0] + dy * c.gc[1] + dz * c.gc[2]) / c.half;
          if (lat >= 1) continue;
          const al = Math.atan2(dx * c.side[0] + dy * c.side[1] + dz * c.side[2], dx * c.A[0] + dy * c.A[1] + dz * c.A[2]) / c.total;
          if (al <= -.3 || al >= 1.3) continue;
          const ends = smooth(-.3, .15, al) * (1 - smooth(.85, 1.3, al)), q = 1 - lat * lat;
          carve += c.dep * q * q * ends * crag; steep += c.dep * 4 * lat * q / (c.half * RREF) * ends * crag;
        }
        const v = facetNoise(dx * RREF * BLOCKS[0] + dy * RREF * BLOCKS[1] + dz * RREF * BLOCKS[2] + BLOCKS[9], dx * RREF * BLOCKS[3] + dy * RREF * BLOCKS[4] + dz * RREF * BLOCKS[5] + BLOCKS[9], dx * RREF * BLOCKS[6] + dy * RREF * BLOCKS[7] + dz * RREF * BLOCKS[8] + BLOCKS[9], 911);
        carve += 200 * (.3 - v) * crag * crag;
        for (const p of cragFacets) {
          const c = dx * p[0] + dy * p[1] + dz * p[2];
          if (c > .2) {
            const q = p[3] / c, t = clamp(.5 + .5 * (q - r + carve) / 40, 0, 1);
            if (t < 1) { const d = (r - carve) - (q + (r - carve - q) * t - 40 * t * (1 - t)); carve += d * crag; cut = Math.max(cut, Math.min(1, d / 80) * crag); }
          }
        }
      }
      r -= carve;

      // Folds are strongest on Farside and the flanks. Nearside is mantled with dust, so its small folds fade. On
      // crag ground they sample the carved point, so they change down a wall, and a longer warp breaks their lattice.

      const far = smooth(-.55, .35, dy), rough = clamp(1 + .45 * s6[4], .45, 1.5), wr = RREF - carve, ww = 55 + 110 * crag;
      const px = dx * wr + ww * s6[1], py = dy * wr + ww * s6[2], pz = dz * wr + ww * s6[3];
      let fold = 0;
      for (let o = 0; o < FOLDS.length; o++) {
        const w = FOLDS[o], small = w[11] < 100 ? (.45 + .55 * far) * rough : 1, seed = 600 + o, share = o === 1 ? 1 - crag : 1;
        if (share > 0) fold += facetNoise(px * w[0] + py * w[1] + pz * w[2] + w[9], px * w[3] + py * w[4] + pz * w[5] + w[9], px * w[6] + py * w[7] + pz * w[8] + w[9], seed) * w[10] * small * share;
        if (o === 1 && crag > 0) { const t = TURN; fold += facetNoise(px * t[0] + py * t[1] + pz * t[2] + t[9], px * t[3] + py * t[4] + pz * t[5] + t[9], px * t[6] + py * t[7] + pz * t[8] + t[9], seed) * t[10] * small * crag; }
      }

      // Crags are younger than the crumple: its folds lie lower on their steep walls and flat cuts, so the walls do
      // not rib and the cuts keep a straight edge.

      h[j * m + i] = r + fold * (1 - .25 * flat) * (1 - .8 * floor) * (1 - .45 * smooth(.35, 1, steep)) * (1 - .35 * cut);
      weather[j * m + i] = clamp(128 + 70 * s6[5] + 14 * s6[4], 40, 215);
    }
  }
  return { h, weather };
}

// How deep a cleft cuts at the unit direction (dx, dy, dz).

function cleft(c, dx, dy, dz) {
  const lat = Math.abs(dx * c.gc[0] + dy * c.gc[1] + dz * c.gc[2]) / c.half;
  if (lat >= 1) return 0;
  const al = Math.atan2(dx * c.side[0] + dy * c.side[1] + dz * c.side[2], dx * c.A[0] + dy * c.A[1] + dz * c.A[2]) / c.total;
  return al > -.3 && al < 1.3 ? c.dep * (1 - lat * lat) * smooth(-.3, .15, al) * (1 - smooth(.85, 1.3, al)) : 0;
}

// ---------- positions across faces ----------

// Reads a height cube of n cells per side as points and normals. Indices past a face's edge read the neighbor face
// along the direction, so nothing changes at the cube's seams.

function grid(n, H) {
  const C = cube(n), m = n + 1, size = m * m, tan = new Float64Array(m), d3 = [0, 0, 0];
  for (let i = 0; i < m; i++) tan[i] = Math.tan((-1 + 2 * i / n) * Q);
  const height = (f, i, j) => {
    if (i >= 0 && i <= n && j >= 0 && j <= n) return H[f * size + j * m + i];
    toDir(f, -1 + 2 * i / n, -1 + 2 * j / n, d3);
    return C.sample(H, d3[0], d3[1], d3[2]);
  };
  const point = (f, i, j, out) => {
    if (i >= 0 && i <= n && j >= 0 && j <= n) {
      const a = tan[i], b = tan[j], k = H[f * size + j * m + i] / Math.sqrt(1 + a * a + b * b), F = FACES[f], N = F[0], E1 = F[1], E2 = F[2];
      out[0] = (N[0] + a * E1[0] + b * E2[0]) * k; out[1] = (N[1] + a * E1[1] + b * E2[1]) * k; out[2] = (N[2] + a * E1[2] + b * E2[2]) * k;
      return out;
    }
    toDir(f, -1 + 2 * i / n, -1 + 2 * j / n, out);
    const r = C.sample(H, out[0], out[1], out[2]);
    out[0] *= r; out[1] *= r; out[2] *= r;
    return out;
  };
  const pa = [0, 0, 0], pb = [0, 0, 0], pc = [0, 0, 0], pd = [0, 0, 0];
  const normal = (f, i, j, s, out) => {
    point(f, i + s, j, pa); point(f, i - s, j, pb); point(f, i, j + s, pc); point(f, i, j - s, pd);
    const ax = pa[0] - pb[0], ay = pa[1] - pb[1], az = pa[2] - pb[2], bx = pc[0] - pd[0], by = pc[1] - pd[1], bz = pc[2] - pd[2];
    out[0] = ay * bz - az * by; out[1] = az * bx - ax * bz; out[2] = ax * by - ay * bx;
    return norm(out);
  };
  return { n, m, size, H, height, point, normal };
}

// The same cube at half the cells, each sample the weighted mean of the nine round it. Coarse chunks read these, so
// far ground is smooth instead of a random pick of the fine ground.

function halve(g) {
  const n = g.n / 2, m = n + 1, size = m * m, H = new Float32Array(size * 6), src = g.H;
  for (let f = 0; f < 6; f++) for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const I = i * 2, J = j * 2;
    let v;
    if (I > 0 && I < g.n && J > 0 && J < g.n) {
      const o = f * g.size + J * g.m + I;
      v = src[o] * 4 + (src[o - 1] + src[o + 1] + src[o - g.m] + src[o + g.m]) * 2 + src[o - g.m - 1] + src[o - g.m + 1] + src[o + g.m - 1] + src[o + g.m + 1];
    } else {
      v = g.height(f, I, J) * 4 + (g.height(f, I - 1, J) + g.height(f, I + 1, J) + g.height(f, I, J - 1) + g.height(f, I, J + 1)) * 2
        + g.height(f, I - 1, J - 1) + g.height(f, I + 1, J - 1) + g.height(f, I - 1, J + 1) + g.height(f, I + 1, J + 1);
    }
    H[f * size + j * m + i] = v / 16;
  }
  weld(H, n);
  return grid(n, H);
}

// ---------- the builder ----------

// pool, when given, asks helper workers for the occlusion of each face (see server), so the scans run side by side
// while this worker seats the boulders. build() then resolves once they are in. saved, when given, is a shape built
// before ({ H, alb, pond, cut, AO, boulders, stats }, see server), and build() only assembles it.

export async function build({ n = 1024, stamps = [], seed = 5, base = null, pool = null, saved = null, log = () => {} } = {}) {
  const C = cube(n), m = C.m, size = C.size, cell = RREF * Math.PI / 2 / n;
  const H = saved?.H ?? new Float32Array(size * 6), alb = saved?.alb ?? new Uint8Array(size * 6), pond = saved?.pond ?? new Uint8Array(size * 6), cut = saved?.cut ?? new Uint8Array(size * 6);
  const tan = new Float64Array(m), t3 = [0, 0, 0], d3 = [0, 0, 0];
  for (let i = 0; i < m; i++) tan[i] = Math.tan((-1 + 2 * i / n) * Q);
  let t0 = performance.now();
  const lap = name => { const t = performance.now(); log(`${name} ${(t - t0).toFixed(0)} ms`); t0 = t; };

  const rad = c => C.sample(H, c[0], c[1], c[2]);

  // Calls fn(k, dx, dy, dz, cos) for every sample within the angle α of the direction c.

  function splat(c, α, fn) {
    const cosα = Math.cos(Math.min(Math.PI, α));
    for (let f = 0; f < 6; f++) {
      const [fn_, e1, e2] = FACES[f], cn = dot(c, fn_);
      let i0 = 0, i1 = n, j0 = 0, j1 = n;
      if (α < .3) {
        if (cn < .3) continue;
        const u = Math.atan(dot(c, e1) / cn) / Q, v = Math.atan(dot(c, e2) / cn) / Q, r = α / Q * 1.7 * n / 2 + 1;
        i0 = Math.max(0, Math.floor((u + 1) * n / 2 - r)); i1 = Math.min(n, Math.ceil((u + 1) * n / 2 + r));
        j0 = Math.max(0, Math.floor((v + 1) * n / 2 - r)); j1 = Math.min(n, Math.ceil((v + 1) * n / 2 + r));
        if (i0 > i1 || j0 > j1) continue;
      } else if (cn < Math.cos(Math.min(Math.PI, α + .96))) continue;
      for (let j = j0; j <= j1; j++) {
        const b = tan[j];
        for (let i = i0; i <= i1; i++) {
          const a = tan[i], k = 1 / Math.sqrt(1 + a * a + b * b);
          const dx = (fn_[0] + a * e1[0] + b * e2[0]) * k, dy = (fn_[1] + a * e1[1] + b * e2[1]) * k, dz = (fn_[2] + a * e1[2] + b * e2[2]) * k;
          const cs = dx * c[0] + dy * c[1] + dz * c[2];
          if (cs >= cosα) fn(f * size + j * m + i, dx, dy, dz, cs);
        }
      }
    }
  }

  const { height, point, normal } = grid(n, H);
  const an = n / 2, am = an + 1, asize = am * am, AO = saved?.AO ?? new Uint8Array(asize * 6);

  // carve() builds the shape: base faces, craters, grooves, ponds, stamps, occlusion and boulders. A saved shape
  // skips it.

  async function carve() {
    for (let f = 0; f < 6; f++) {
      const b = base?.[f] ?? baseFace(f, n, stamps);
      H.set(b.h, f * size);
      alb.set(b.weather, f * size);
    }
    lap('base');

    // Edge samples belong to two faces, and corner samples to three. After a pass that reads and writes heights,
    // the copies must agree again, or the mesh cracks along the cube's edges.

    // ---------- craters ----------

    const R = rng(seed * 7919 + 13), craters = [];
    const far = dir => smooth(-.4, .4, dir[1]);
    const randDir = () => { const z = R() * 2 - 1, a = R() * 6.2832, s = Math.sqrt(1 - z * z); return [s * Math.cos(a), z, s * Math.sin(a)]; };

    // Sizes follow N(>D) ∝ D^-1.9 from 26 m to 520 m. The few largest are old. Age 0 is the oldest.

    const NC = n >= 1024 ? 900 : 620, DMIN = n >= 1024 ? 26 : 40;
    for (let i = 0; i < NC; i++) {
      const dia = Math.min(520, DMIN * Math.pow(1 - R(), -1 / 1.9)), c = randDir();
      if (c[1] < -.985 && dia > 60) continue;
      let age = R();
      if (dia > 260) age *= .45;
      craters.push({ c, r: dia / 2, age });
    }
    // A few placed craters: a sharp young one on the sunlit flank that home sees, and a chain beside the old basin.
    craters.push({ c: dirAt(63, 141), r: 150, age: .97 }, { c: dirAt(96, 96), r: 95, age: .93 }, { c: dirAt(44, 262), r: 120, age: .9 });
    for (let i = 0; i < 6; i++) craters.push({ c: dirAt(86 - i * 5.2, 338 + i * 2.2), r: 62 - i * 5, age: .5 + i * .02 });
    craters.sort((a, b) => a.age - b.age);

    function crater({ c, r, age }) {
      const rc = rad(c), α = r / rc, { ex, ey } = frame(c);
      const fresh = Math.pow(age, 3), dep = r * 2 * (.085 + .13 * age), rim = r * 2 * (.012 + .035 * age), w = .5 + .42 * age;

      // The ground before the impact, as a plane through twelve points just outside the rim.

      let mean = 0, gx = 0, gy = 0;
      for (let q = 0; q < 12; q++) {
        const a = q * Math.PI / 6, s = Math.sin(α * 1.12), co = Math.cos(α * 1.12);
        const v = rad([c[0] * co + (ex[0] * Math.cos(a) + ey[0] * Math.sin(a)) * s, c[1] * co + (ex[1] * Math.cos(a) + ey[1] * Math.sin(a)) * s, c[2] * co + (ex[2] * Math.cos(a) + ey[2] * Math.sin(a)) * s]);
        mean += v / 12; gx += v * Math.cos(a) / 6; gy += v * Math.sin(a) / 6;
      }
      const sα = Math.sin(α * 1.12), rays = [3 + (R() * 4 | 0), R() * 6.28, 7 + (R() * 6 | 0), R() * 6.28], reach = fresh > .3 ? 3.4 : 2.4;
      splat(c, α * reach, (k, dx, dy, dz, cs) => {
        const x = dx * ex[0] + dy * ex[1] + dz * ex[2], y = dx * ey[0] + dy * ey[1] + dz * ey[2];
        const t = Math.sqrt(Math.max(0, 2 - 2 * cs)) / α;
        if (t < 1) {
          const t2 = t * t, ref = mean + (gx * x + gy * y) / sα;
          H[k] += (ref - H[k]) * w * (1 - t2 * t2) + (rim + dep) * t2 - dep;
          alb[k] += (128 - alb[k]) * .7 * (1 - t2 * t2);
          if (fresh > .25) alb[k] = Math.min(255, alb[k] + fresh * 70 * (.25 + .75 * t2));
          pond[k] = 0;
        } else {
          const e = 1 - smooth(reach * .6, reach, t);
          H[k] += rim * e / (t * t * t);
          if (fresh > .25) {
            const a = Math.atan2(y, x), ray = Math.pow(.5 + .5 * Math.sin(a * rays[0] + rays[1]) * Math.sin(a * rays[2] + rays[3]), 2);
            alb[k] = Math.min(255, Math.max(alb[k], 128 + fresh * 95 * e * (.35 + .65 * ray) / (t * Math.sqrt(t))));
          }
        }
      });
    }
    for (const c of craters) crater(c);
    lap(`craters ${craters.length}`);

    // ---------- grooves ----------

    // Sets of parallel pit chains run along the meridians of the flanks.

    let grooves = 0;
    for (let set = 0; set < 10; set++) {
      const φ0 = set === 0 ? 84 : set === 1 ? 148 : R() * 360, lines = 3 + (R() * 3 | 0), gap = 3.4 + R() * 3, θa = 48 + R() * 20, θb = θa + 36 + R() * 30, wide = 34 + R() * 30;
      for (let l = 0; l < lines; l++) {
        const φl = φ0 + l * gap + (R() - .5), wob = R() * 6.28, w = wide * (.75 + R() * .5), a = θa + R() * 10, b = θb - R() * 12, stepθ = w * .5 / RREF / D;
        for (let θ = a; θ < b; θ += stepθ) {
          if (Math.sin(θ * .9 + wob * 3) > .93) continue;
          const c = dirAt(θ, φl + 1.1 * Math.sin(θ * .11 + wob) + .35 * Math.sin(θ * .5 + wob * 2));
          const ends = smooth(a, a + 6, θ) * (1 - smooth(b - 6, b, θ)), dep = w * .2 * ends * (.75 + .25 * Math.sin(θ * 1.7 + wob));
          const α = w / rad(c);
          splat(c, α, (k, dx, dy, dz, cs) => {
            const t2 = (2 - 2 * cs) / (α * α);
            if (t2 < 1) { const q = 1 - t2; H[k] -= dep * q * q; }
          });
          grooves++;
        }
      }
    }

    // The slanted sets, outside the districts' ground, from their own stream so nothing else moves.

    const G = rng(seed * 131 + 7), KEPT = keep(stamps);
    for (const [θ, φ, head, len, lines, gap, wide] of CRAG_GROOVES) {
      const c = dirAt(θ, φ), { ex, ey } = frame(c), h = head * D, along = [0, 1, 2].map(i => ey[i] * Math.cos(h) + ex[i] * Math.sin(h)), across = cross(c, along);
      for (let l = 0; l < lines; l++) {
        const off = (l - (lines - 1) / 2) * gap / RREF + (G() - .5) * .01, w = wide * (.8 + G() * .4), wob = G() * 6.28, a = -len / 2 * (.8 + G() * .2), b = len / 2 * (.8 + G() * .2);
        const drift = (G() - .5) * .00012;
        for (let t = a; t < b; t += w * (.4 + G() * .25)) {
          if (Math.sin(t * .0041 + wob * 3) > .8) continue;
          const s = t / RREF + .0006 * Math.sin(t * .004 + wob), q = off + drift * t + .004 * Math.sin(t * .0013 + wob * 2);
          const d = norm([0, 1, 2].map(i => c[i] + along[i] * s + across[i] * q));
          if (kept(d, KEPT) > 0) continue;
          const ends = smooth(a, a + 120, t) * (1 - smooth(b - 120, b, t)), dep = w * .22 * ends * (.6 + .4 * G()), α = w * (.8 + .35 * G()) / rad(d);
          splat(d, α, (k, dx, dy, dz, cs) => {
            const t2 = (2 - 2 * cs) / (α * α);
            if (t2 < 1) { const q2 = 1 - t2; H[k] -= dep * q2 * q2; }
          });
          grooves++;
        }
      }
    }
    lap(`grooves ${grooves}`);

    // ---------- ponds ----------

    // The Castle's weight points up the tether (+y), so loose regolith is pressed onto Nearside. It settles level
    // across an axis between the tether and the local plumb line, so ponds lie toward the flank side of their
    // craters. A crater fills from its floor toward its spill point, the lowest point of its rim.

    let ponds = 0;
    const fill = (c, r, share) => {
      const rc = rad(c), α = r / rc, { ex, ey } = frame(c), ax = norm([-c[0] * .55, .45 - c[1] * .55, -c[2] * .55]);
      let spill = -1e9, floor = -1e9;
      for (let q = 0; q < 24; q++) {
        const a = q * Math.PI / 12, s = Math.sin(α), co = Math.cos(α);
        const p = [c[0] * co + (ex[0] * Math.cos(a) + ey[0] * Math.sin(a)) * s, c[1] * co + (ex[1] * Math.cos(a) + ey[1] * Math.sin(a)) * s, c[2] * co + (ex[2] * Math.cos(a) + ey[2] * Math.sin(a)) * s];
        spill = Math.max(spill, rad(p) * dot(p, ax));
      }
      splat(c, α * .9, (k, dx, dy, dz) => { floor = Math.max(floor, H[k] * (dx * ax[0] + dy * ax[1] + dz * ax[2])); });
      if (floor - spill < Math.max(1.5, r * .02)) return;
      const level = floor - share * (floor - spill);
      splat(c, α * .98, (k, dx, dy, dz) => {
        const da = dx * ax[0] + dy * ax[1] + dz * ax[2];
        if (da < -.3 && H[k] * da > level) { H[k] = level / da; pond[k] = 255; alb[k] += (112 - alb[k]) * .8; }
      });
      ponds++;
    };
    for (const c of craters) if (c.c[1] < -.1 && c.r > 30 && c.age < .92 && R() < .85) fill(c.c, c.r, .3 + R() * .5);
    for (const [θ, φ, r] of HOLLOWS) if (θ < 80) fill(dirAt(θ, φ), r * .55, .5);
    lap(`ponds ${ponds}`);

    // ---------- stamps ----------

    // The districts' cuts. A stamp only lowers the ground, except flat, which also fills hollows up to its plane.
    // Every stamp works in the plane across its own axis: x east, y along the meridian away from the Nearside pole,
    // in meters on that plane.

    // Where a cut meets the ground the two blend over SOFT meters, so the rim is not a saw of grid steps.

    const SOFT = cell * 2.5, smin = (a, b) => { const t = clamp(.5 + .5 * (b - a) / SOFT, 0, 1); return b + (a - b) * t - SOFT * t * (1 - t); };
    const mark = (k, v) => { if (v > cut[k]) cut[k] = v; if (v > 100) pond[k] = 0; };
    function stamp(s, index) {
      if (s.kind === 'trench') {
        const A = dirAt(...s.from), B = dirAt(...s.to), mid = norm([A[0] + B[0], A[1] + B[1], A[2] + B[2]]);
        const gc = norm(cross(A, B)), side = cross(gc, A), total = Math.acos(clamp(dot(A, B), -1, 1));
        const ra = rad(A) - s.depth, rb = rad(B) - s.depth, rm = (ra + rb) / 2, edge = s.edge ?? Math.max(cell * 2, s.width * .12), half = s.width / 2;
        splat(mid, total / 2 + (half + edge) / rm * 1.5, (k, dx, dy, dz) => {
          const lat = Math.asin(clamp(dx * gc[0] + dy * gc[1] + dz * gc[2], -1, 1)) * rm;
          const al = Math.atan2(dx * side[0] + dy * side[1] + dz * side[2], dx * A[0] + dy * A[1] + dz * A[2]);
          const out = Math.max(Math.abs(lat) - half, -al * rm, (al - total) * rm);
          if (out > edge) return;
          const g = clamp(al / total, 0, 1);
          const floor = s.straight ? ra * rb * Math.sin(total) / Math.max(1e-6, ra * Math.sin(total * g) + rb * Math.sin(total * (1 - g))) : ra + (rb - ra) * g;
          const v = floor + Math.max(0, out) / edge * s.depth * 1.3;
          if (v < H[k] + SOFT) { H[k] += (smin(H[k], v) - H[k]) * (1 - smooth(edge * .75, edge, out)); mark(k, out < 0 ? 255 : v < H[k] ? 160 : 0); }
        });
        return;
      }
      const c = dirAt(s.θ, s.φ), rc = rad(c), { ex, ey } = frame(c), yaw = (s.yaw ?? 0) * D, cy = Math.cos(yaw), sy = Math.sin(yaw);
      const level = s.level ?? rc - (s.depth ?? 0), reach = s.kind === 'slot' ? Math.hypot(s.w, s.h) / 2 : s.r;
      const edge = s.edge ?? (s.kind === 'flat' ? Math.max(20, reach * .2) : Math.max(cell * 2, 8));
      const α = Math.atan((reach + edge) * 1.15 / level);

      // bench: ring levels. Each tread lies at the mean ground of its ring minus its share of the depth.

      let treads = null, wave = null;
      if (s.kind === 'bench') {
        const steps = s.steps ?? 5, sum = new Float64Array(steps + 1), cnt = new Float64Array(steps + 1);
        wave = [.09, 3, index * 2.1 + 1, .05, 5, index * 1.3];
        for (let q = 0; q < 720; q++) {
          const a = q * .618 * 6.2832, ρ = s.r * Math.sqrt((q + .5) / 720), ang = Math.atan(ρ / level), s1 = Math.sin(ang), c1 = Math.cos(ang);
          const p = [c[0] * c1 + (ex[0] * Math.cos(a) + ey[0] * Math.sin(a)) * s1, c[1] * c1 + (ex[1] * Math.cos(a) + ey[1] * Math.sin(a)) * s1, c[2] * c1 + (ex[2] * Math.cos(a) + ey[2] * Math.sin(a)) * s1];
          const ring = Math.min(steps, ρ / s.r * (steps + 1) | 0);
          sum[ring] += rad(p) * dot(p, c); cnt[ring]++;
        }
        treads = [...sum].map((v, i) => v / Math.max(1, cnt[i]) - s.depth * (steps - i + 1) / (steps + 1));
        treads[0] = Math.min(treads[0], rc - s.depth);
        for (let i = 1; i <= steps; i++) treads[i] = Math.max(treads[i], treads[i - 1] + s.depth / (steps + 1) * .35);
      }
      const ρs = s.kind === 'bowl' ? (s.r * s.r + s.depth * s.depth) / (2 * s.depth) : 0, cz = rc - s.depth + ρs;
      splat(c, α, (k, dx, dy, dz, cs) => {
        const gx = (dx * ex[0] + dy * ex[1] + dz * ex[2]) / cs * level, gy = (dx * ey[0] + dy * ey[1] + dz * ey[2]) / cs * level;
        const x = gx * cy + gy * sy, y = gy * cy - gx * sy, ρ = Math.hypot(x, y), plane = level / cs;
        if (s.kind === 'flat') {
          if (ρ > s.r + edge) return;
          const w = 1 - smooth(s.r, s.r + edge, ρ);
          H[k] += (plane - H[k]) * w; mark(k, 255 * w);
        } else if (s.kind === 'pit' || s.kind === 'slot') {
          const out = s.kind === 'pit' ? ρ - s.r : Math.max(Math.abs(x) - s.w / 2, Math.abs(y) - s.h / 2);
          if (out > edge) return;
          const v = plane + Math.max(0, out) / edge * (s.depth ?? 30) * 1.3;
          if (v < H[k] + SOFT) { H[k] += (smin(H[k], v) - H[k]) * (1 - smooth(edge * .75, edge, out)); mark(k, out < 0 ? 255 : v < H[k] ? 160 : 0); }
        } else if (s.kind === 'bowl') {
          if (ρ > s.r * 1.12) return;
          const b = cs * cz, disc = b * b - cz * cz + ρs * ρs;
          if (disc <= 0) return;
          const v = b - Math.sqrt(disc);
          if (v < H[k] + SOFT) { const lower = v < H[k]; H[k] += (smin(H[k], v) - H[k]) * (1 - smooth(s.r * 1.04, s.r * 1.12, ρ)); if (lower) mark(k, 255); }
        } else if (s.kind === 'bench') {
          const steps = treads.length - 1, a = Math.atan2(y, x), ρw = ρ * (1 + wave[0] * Math.cos(a * wave[1] + wave[2]) + wave[3] * Math.cos(a * wave[4] + wave[5]));
          if (ρw > s.r) return;
          const g = ρw / s.r * (steps + 1), ring = Math.min(steps, g | 0), riser = Math.min(.3, cell * 2.2 / (s.r / (steps + 1)));
          const next = treads[Math.min(steps, ring + 1)], v = (treads[ring] + (next - treads[ring]) * smooth(1 - riser, 1, g - ring)) / cs;
          if (v < H[k] + SOFT) { const lower = v < H[k]; H[k] += (smin(H[k], v) - H[k]) * (1 - smooth(.94, 1, ρw / s.r)); if (lower) mark(k, 255); }
        }
      });
    }
    stamps.forEach((s, i) => { try { stamp(s, i); } catch (e) { log(`stamp ${i} ${s.kind}: ${e.message}`); } });
    lap(`stamps ${stamps.length}`);

    // Edge samples belong to two faces and corner samples to three. Each copy takes the mean, so the faces meet
    // without a crack.

    weld(H, n);
    for (const a of [alb, pond, cut]) weld(a, n);

    // ---------- occlusion ----------

    // A horizon scan on every second sample: eight directions, six steps that double. The sky a point sees is the
    // mean of cos² of its horizons. With a pool, each face's scan runs in a helper.

    const scans = [];
    {
      // Each face's positions with a margin read from its neighbors, so the scan never leaves the array.
      const pw = am + 2 * REACH, q = [0, 0, 0];
      for (let f = 0; f < 6; f++) {
        const P = new Float32Array(pw * pw * 3);
        for (let j = -REACH; j <= an + REACH; j++) for (let i = -REACH; i <= an + REACH; i++) {
          point(f, i * 2, j * 2, q);
          const o = ((j + REACH) * pw + i + REACH) * 3;
          P[o] = q[0]; P[o + 1] = q[1]; P[o + 2] = q[2];
        }
        if (pool) scans.push(pool.ask({ type: 'occlude', P, an }, [P.buffer]).then(r => AO.set(r.ao, f * asize)));
        else occlude(P, an, AO, f * asize);
      }
    }
    lap('occlusion');

    // ---------- boulders ----------

    // Sizes follow N(>D) ∝ D^-2.9. Three classes by size: large ones always show, the rest shrink away with
    // distance. Boulders gather on rough ground, round fresh craters and on Farside, and keep off ponds and cuts.
    // Each is a 4×4 matrix, sunk a third into the ground, plus [occlusion, tint, seed].

    const CLASSES = n >= 1024 ? [[12, 56, 420, 0], [3.6, 12, 6000, 2], [1.2, 3.6, 110000, 3]] : [[12, 56, 420, 0], [3.6, 12, 4200, 2], [1.4, 3.6, 36000, 2]];
    const boulders = CLASSES.map(([lo, hi, count, tiles]) => {
      const list = [], nn = [0, 0, 0], B = rng(seed * 31 + count);
      let guard = count * 30;
      while (list.length < count && guard-- > 0) {
        const z = B() * 2 - 1, a = B() * 6.2832, s = Math.sqrt(1 - z * z), d = [s * Math.cos(a), z, s * Math.sin(a)];
        toFace(d[0], d[1], d[2], t3);
        const f = t3[0], i = Math.round((t3[1] + 1) * n / 2), j = Math.round((t3[2] + 1) * n / 2), k = f * size + j * m + i;
        if (pond[k] > 40 || cut[k] > 20) continue;
        normal(f, i, j, 2, nn);
        const steep = 1 - (nn[0] * d[0] + nn[1] * d[1] + nn[2] * d[2]), field = vnoise(d[0] * 9, d[1] * 9, d[2] * 9, 77) * .5 + vnoise(d[0] * 31, d[1] * 31, d[2] * 31, 78) * .5;
        const dens = clamp(.08 + .5 * smooth(-.1, .45, field) + .5 * smooth(.02, .2, steep) + .4 * smooth(150, 210, alb[k]), 0, 1) * (.45 + .55 * far(d));
        if (B() > dens) continue;
        const sz = Math.min(hi, lo * Math.pow(1 - B(), -1 / 2.9)), r = C.sample(H, d[0], d[1], d[2]) + sz * (.1 - B() * .14);

        // A random turn and three unequal axes, so one mesh gives many shapes.

        const q = norm([B() - .5, B() - .5, B() - .5]), w = B() * 6.2832, sw = Math.sin(w / 2), qx = q[0] * sw, qy = q[1] * sw, qz = q[2] * sw, qw = Math.cos(w / 2);
        const sx = sz * (.5 + B() * .12), sy = sz * (.3 + B() * .14), sz2 = sz * (.38 + B() * .16);
        list.push({
          f, tx: Math.max(0, Math.min(tiles - 1, (t3[1] + 1) / 2 * tiles | 0)), ty: Math.max(0, Math.min(tiles - 1, (t3[2] + 1) / 2 * tiles | 0)), sz, d, r,
          m: [(1 - 2 * (qy * qy + qz * qz)) * sx, 2 * (qx * qy + qz * qw) * sx, 2 * (qx * qz - qy * qw) * sx, 0,
            2 * (qx * qy - qz * qw) * sy, (1 - 2 * (qx * qx + qz * qz)) * sy, 2 * (qy * qz + qx * qw) * sy, 0,
            2 * (qx * qz + qy * qw) * sz2, 2 * (qy * qz - qx * qw) * sz2, (1 - 2 * (qx * qx + qy * qy)) * sz2, 0,
            d[0] * r, d[1] * r, d[2] * r, 1],
          c: [0, (alb[k] - 128) / 127 + (B() - .5) * .5, B()],
          k,
        });
      }
      return { lo, hi, tiles, list };
    });

    // Each boulder of the two larger classes darkens the ground it stands on, once the scans are in.

    await Promise.all(scans);
    lap('boulders placed, scans in');
    for (const cls of boulders.slice(0, 2)) for (const b of cls.list) {
      const α = b.sz * 1.1 / b.r;
      toFace(b.d[0], b.d[1], b.d[2], t3);
      const ci = (t3[1] + 1) * an / 2, cj = (t3[2] + 1) * an / 2, rr = Math.max(1, b.sz * 1.1 / (cell * 2));
      for (let j = Math.max(0, Math.floor(cj - rr)); j <= Math.min(an, Math.ceil(cj + rr)); j++) for (let i = Math.max(0, Math.floor(ci - rr)); i <= Math.min(an, Math.ceil(ci + rr)); i++) {
        const t = Math.hypot(i - ci, j - cj) / rr;
        if (t < 1) { const k = t3[0] * asize + j * am + i; AO[k] *= 1 - .55 * (1 - t * t); }
      }
    }
    weld(AO, an);
    const sampleAO = d => { toFace(d[0], d[1], d[2], t3); return AO[t3[0] * asize + Math.round((t3[2] + 1) * an / 2) * am + Math.round((t3[1] + 1) * an / 2)] / 255; };
    const packed = boulders.map(({ lo, hi, tiles, list }) => {
      const groups = new Map();
      for (const b of list) { const key = tiles ? (b.f * tiles + b.ty) * tiles + b.tx : 0; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(b); }
      return {
        lo, hi, tiles: [...groups.values()].map(g => {
          const mat = new Float32Array(g.length * 16), col = new Float32Array(g.length * 3), mid = [0, 0, 0];
          g.forEach((b, i) => { mat.set(b.m, i * 16); col[i * 3] = sampleAO(b.d); col[i * 3 + 1] = b.c[1]; col[i * 3 + 2] = b.c[2]; mid[0] += b.m[12] / g.length; mid[1] += b.m[13] / g.length; mid[2] += b.m[14] / g.length; });
          let rr = 0;
          for (const b of g) rr = Math.max(rr, Math.hypot(b.m[12] - mid[0], b.m[13] - mid[1], b.m[14] - mid[2]) + b.sz);
          return { mat, col, sphere: [...mid, rr], dirs: g.map(b => b.d) };
        }),
      };
    });
    lap(`boulders ${boulders.map(b => b.list.length).join(' ')}`);
    return { boulders: packed, stats: { craters: craters.length, grooves, ponds } };
  }
  const { boulders: packed, stats } = saved ?? await carve();

  // ---------- floodlight ----------

  // Lamp light on the rock, on every second sample, as √ of an eighth of the light in three bytes. A lamp of power 1
  // lights facing rock at its foot about as bright as the sun does, and fades to nothing at its range. Rock between a
  // sample and its lamp blocks it.

  const flood = new Uint8Array(asize * 6 * 3);
  function bake(lamps) {
    flood.fill(0);
    const acc = new Float32Array(asize * 6 * 3), nn = [0, 0, 0];
    for (const L of lamps) {
      const p = L.p, pl = Math.hypot(p[0], p[1], p[2]), c = [p[0] / pl, p[1] / pl, p[2] / pl], range = L.range ?? 200;
      const gap = Math.max(1, pl - rad(c)), reach = Math.sqrt(Math.max(0, range * range - gap * gap));
      if (reach <= 0) continue;
      const α = Math.atan(reach / Math.max(200, pl - gap)) * 1.2;
      // splat() walks the full grid; the flood grid is every second sample of it.
      splat(c, α, (k, dx, dy, dz) => {
        const f = k / size | 0, r = k - f * size, j = r / m | 0, i = r - j * m;
        if ((i | j) & 1) return;
        const h = H[k], x = dx * h, y = dy * h, z = dz * h, lx = p[0] - x, ly = p[1] - y, lz = p[2] - z, dist = Math.hypot(lx, ly, lz);
        if (dist >= range) return;
        normal(f, i, j, 2, nn);
        const nl = (nn[0] * lx + nn[1] * ly + nn[2] * lz) / Math.max(1e-3, dist);
        if (nl <= 0) return;
        for (let s = 1; s < 6; s++) {
          const t = s / 6, qx = x + lx * t, qy = y + ly * t, qz = z + lz * t, ql = Math.hypot(qx, qy, qz);
          if (ql < C.sample(H, qx / ql, qy / ql, qz / ql) - 1.5) return;
        }
        const q = 1 - (dist / range) ** 2, e = (L.power ?? 1) * 2.4 * nl * q * q / (1 + (dist * 3 / range) ** 2);
        const o = (f * asize + (j >> 1) * am + (i >> 1)) * 3;
        acc[o] += e * L.color[0]; acc[o + 1] += e * L.color[1]; acc[o + 2] += e * L.color[2];
      });
    }
    for (let i = 0; i < acc.length; i++) flood[i] = Math.min(255, Math.sqrt(acc[i] / 8) * 255);
    for (let q = 0; q < 3; q++) weld(flood, an, 3, q);
  }

  // ---------- chunks ----------

  // A chunk is a square of CQ × CQ quads at one level of a face's quadtree, with a skirt round it that hides the
  // cracks between levels. Level 0 covers a face. Attributes per vertex:
  //   pos    position
  //   nor    normal, from positions one step apart on the next finer level, so far ground keeps its creases. It
  //          reads across faces, so no seam shows. w is a skirt vertex's
  //          drop over 64 m, so the shader can light the skirt as the edge it hangs from
  //   a      occlusion, cavity (128 flat, above is a ridge), albedo (128 neutral), pond
  //   b      cut, then the floodlight's r, g, b

  const levels = Math.log2(n / CQ) | 0, CV = CQ + 1, VERTS = CV * CV + 4 * CV, mips = [grid(n, H)];
  for (let k = 1; k <= levels; k++) mips.push(halve(mips[k - 1]));
  lap('mips');
  function chunk(f, level, cx, cy) {
    const g = mips[levels - level], fine = mips[levels - level - 1], s = n / g.n, i0 = cx * CQ, j0 = cy * CQ;
    const pos = new Float32Array(VERTS * 3), nor = new Int16Array(VERTS * 4), a = new Uint8Array(VERTS * 4);
    const p = [0, 0, 0], nn = [0, 0, 0], mid = [0, 0, 0];
    for (let y = 0; y < CV; y++) for (let x = 0; x < CV; x++) {
      const i = i0 + x, j = j0 + y, v = y * CV + x, I = i * s, J = j * s, k = f * size + J * m + I, h = g.H[f * g.size + j * g.m + i];
      g.point(f, i, j, p);
      pos[v * 3] = p[0]; pos[v * 3 + 1] = p[1]; pos[v * 3 + 2] = p[2];
      mid[0] += p[0]; mid[1] += p[1]; mid[2] += p[2];
      if (fine) fine.normal(f, i * 2, j * 2, 1, nn); else g.normal(f, i, j, 1, nn);
      nor[v * 4] = nn[0] * 32767; nor[v * 4 + 1] = nn[1] * 32767; nor[v * 4 + 2] = nn[2] * 32767;

      // Cavity: the height against the mean of its neighbors one and two steps off, in units of slope.

      const ring = (g.height(f, i + 2, j) + g.height(f, i - 2, j) + g.height(f, i, j + 2) + g.height(f, i, j - 2)) * .15 + (g.height(f, i + 2, j + 2) + g.height(f, i - 2, j + 2) + g.height(f, i + 2, j - 2) + g.height(f, i - 2, j - 2)) * .1;
      const near = (g.height(f, i + 1, j) + g.height(f, i - 1, j) + g.height(f, i, j + 1) + g.height(f, i, j - 1)) * .25;
      const cav = ((h - ring) * .8 + (h - near) * 1.6) / (s * cell);
      a[v * 4] = AO[f * asize + (J >> 1) * am + (I >> 1)];
      if ((I | J) & 1) {
        const i1 = Math.min(an, (I + 1) >> 1), j1 = Math.min(an, (J + 1) >> 1);
        a[v * 4] = (AO[f * asize + (J >> 1) * am + (I >> 1)] + AO[f * asize + (J >> 1) * am + i1] + AO[f * asize + j1 * am + (I >> 1)] + AO[f * asize + j1 * am + i1]) >> 2;
      }
      a[v * 4 + 1] = clamp(128 + cav * 127, 0, 255);
      a[v * 4 + 2] = alb[k];
      a[v * 4 + 3] = pond[k];
    }
    const cnt = CV * CV;
    mid[0] /= cnt; mid[1] /= cnt; mid[2] /= cnt;
    let r2 = 0;
    for (let v = 0; v < cnt; v++) r2 = Math.max(r2, (pos[v * 3] - mid[0]) ** 2 + (pos[v * 3 + 1] - mid[1]) ** 2 + (pos[v * 3 + 2] - mid[2]) ** 2);

    // The skirt: each border vertex again, pulled toward the center.

    const drop = s * cell * 1.6 + 2;
    for (let e = 0; e < 4; e++) for (let q = 0; q < CV; q++) {
      const src = e === 0 ? q : e === 1 ? CQ * CV + q : e === 2 ? q * CV : q * CV + CQ, v = cnt + e * CV + q;
      const x = pos[src * 3], y = pos[src * 3 + 1], z = pos[src * 3 + 2], k = 1 - drop / Math.hypot(x, y, z);
      pos[v * 3] = x * k; pos[v * 3 + 1] = y * k; pos[v * 3 + 2] = z * k;
      for (let c = 0; c < 4; c++) { nor[v * 4 + c] = nor[src * 4 + c]; a[v * 4 + c] = a[src * 4 + c]; }
      nor[v * 4 + 3] = Math.min(1, drop / 64) * 32767;
    }
    return { f, level, cx, cy, pos, nor, a, b: light(f, level, cx, cy), sphere: [...mid, Math.sqrt(r2)] };
  }

  // Positions only, without a skirt, for the sun's shadow map.

  function shadowChunk(f, level, cx, cy) {
    const g = mips[levels - level], pos = new Float32Array(CV * CV * 3), p = [0, 0, 0];
    for (let y = 0; y < CV; y++) for (let x = 0; x < CV; x++) { g.point(f, cx * CQ + x, cy * CQ + y, p); pos.set(p, (y * CV + x) * 3); }
    return pos;
  }

  // A chunk's b attribute: the cut mask and the floodlight.

  function light(f, level, cx, cy) {
    const s = n / (CQ << level), i0 = cx * CQ * s, j0 = cy * CQ * s, cnt = CV * CV, b = new Uint8Array(VERTS * 4);
    for (let y = 0; y < CV; y++) for (let x = 0; x < CV; x++) {
      const i = i0 + x * s, j = j0 + y * s, v = y * CV + x, o = (f * asize + (j >> 1) * am + (i >> 1)) * 3;
      b[v * 4] = cut[f * size + j * m + i];
      if ((i | j) & 1) {
        const o1 = (f * asize + (j >> 1) * am + Math.min(an, (i + 1) >> 1)) * 3, o2 = (f * asize + Math.min(an, (j + 1) >> 1) * am + (i >> 1)) * 3, o3 = (f * asize + Math.min(an, (j + 1) >> 1) * am + Math.min(an, (i + 1) >> 1)) * 3;
        for (let c = 0; c < 3; c++) b[v * 4 + 1 + c] = (flood[o + c] + flood[o1 + c] + flood[o2 + c] + flood[o3 + c]) >> 2;
      } else for (let c = 0; c < 3; c++) b[v * 4 + 1 + c] = flood[o + c];
    }
    for (let e = 0; e < 4; e++) for (let q = 0; q < CV; q++) {
      const src = e === 0 ? q : e === 1 ? CQ * CV + q : e === 2 ? q * CV : q * CV + CQ, v = cnt + e * CV + q;
      for (let c = 0; c < 4; c++) b[v * 4 + c] = b[src * 4 + c];
    }
    return b;
  }

  // The light a boulder stands in, per tile, as r, g, b floats.

  const boulderFlood = dirs => {
    const out = new Float32Array(dirs.length * 3);
    dirs.forEach((d, i) => {
      toFace(d[0], d[1], d[2], t3);
      const o = (t3[0] * asize + Math.round((t3[2] + 1) * an / 2) * am + Math.round((t3[1] + 1) * an / 2)) * 3;
      for (let c = 0; c < 3; c++) out[i * 3 + c] = (flood[o + c] / 255) ** 2 * 8;
    });
    return out;
  };

  return { n, m, size, cell, levels, H, AO, alb, pond, cut, flood, boulders: packed, chunk, shadowChunk, light, bake, boulderFlood, rad, stats };
}

// Occlusion of one face by a horizon scan: eight directions, six steps that double, on every second sample. The sky
// a point sees is the mean of cos² of its horizons. P holds the face's positions with a margin of REACH samples.

const REACH = 32;
function occlude(P, an, AO, at) {
  const am = an + 1, pw = am + 2 * REACH, DI = [1, 1, 0, -1, -1, -1, 0, 1], DJ = [0, 1, 1, 1, 0, -1, -1, -1], w = pw * 3;
  for (let j = 0; j <= an; j++) for (let i = 0; i <= an; i++) {
    const o0 = ((j + REACH) * pw + i + REACH) * 3, x0 = P[o0], y0 = P[o0 + 1], z0 = P[o0 + 2];
    const ax = P[o0 + 3] - P[o0 - 3], ay = P[o0 + 4] - P[o0 - 2], az = P[o0 + 5] - P[o0 - 1];
    const bx = P[o0 + w] - P[o0 - w], by = P[o0 + w + 1] - P[o0 - w + 1], bz = P[o0 + w + 2] - P[o0 - w + 2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const k = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz + 1e-20);
    nx *= k; ny *= k; nz *= k;
    let sky = 0;
    for (let a = 0; a < 8; a++) {
      const step = (DJ[a] * pw + DI[a]) * 3;
      let hi = 0;
      for (let s = 1; s <= REACH; s *= 2) {
        const o = o0 + step * s, vx = P[o] - x0, vy = P[o + 1] - y0, vz = P[o + 2] - z0, up = vx * nx + vy * ny + vz * nz;
        if (up > 0) { const e = up * up / (vx * vx + vy * vy + vz * vz); if (e > hi) hi = e; }
      }
      sky += 1 - hi;
    }
    sky /= 8;
    AO[at + j * am + i] = 255 * sky * Math.sqrt(Math.sqrt(sky));
  }
}

// Makes the copies of edge and corner samples agree: every copy takes the mean of all copies.

export function weld(data, n, stride = 1, offset = 0) {
  const m = n + 1, size = m * m, d = [0, 0, 0], t = [0, 0, 0], seen = new Map();
  for (let f = 0; f < 6; f++) for (let e = 0; e < 4; e++) for (let q = 0; q < m; q++) {
    const i = e === 0 ? q : e === 1 ? q : e === 2 ? 0 : n, j = e === 0 ? 0 : e === 1 ? n : q;
    toDir(f, -1 + 2 * i / n, -1 + 2 * j / n, d);
    const key = `${Math.round(d[0] * 1e5)},${Math.round(d[1] * 1e5)},${Math.round(d[2] * 1e5)}`;
    if (!seen.has(key)) seen.set(key, []);
    seen.get(key).push((f * size + j * m + i) * stride + offset);
  }
  for (const list of seen.values()) {
    if (list.length < 2) continue;
    let sum = 0;
    for (const k of list) sum += data[k];
    for (const k of list) data[k] = sum / list.length;
  }
}

// The chunk index, shared by every chunk: the grid, then the skirt, which faces away from the chunk.

export function chunkIndex() {
  const CV = CQ + 1, idx = new Uint16Array(CQ * CQ * 6 + 4 * CQ * 6);
  let o = 0;
  for (let y = 0; y < CQ; y++) for (let x = 0; x < CQ; x++) {
    const a = y * CV + x, b = a + 1, c = a + CV, d = c + 1;
    idx[o++] = a; idx[o++] = b; idx[o++] = d; idx[o++] = a; idx[o++] = d; idx[o++] = c;
  }
  const cnt = CV * CV;
  for (let e = 0; e < 4; e++) for (let q = 0; q < CQ; q++) {
    const a = e === 0 ? q : e === 1 ? CQ * CV + q : e === 2 ? q * CV : q * CV + CQ, b = e < 2 ? a + 1 : a + CV, sa = cnt + e * CV + q, sb = sa + 1;
    if (e === 0 || e === 3) { idx[o++] = a; idx[o++] = sa; idx[o++] = b; idx[o++] = b; idx[o++] = sa; idx[o++] = sb; }
    else { idx[o++] = a; idx[o++] = b; idx[o++] = sa; idx[o++] = b; idx[o++] = sb; idx[o++] = sa; }
  }
  return idx;
}

// ---------- the detail texture ----------

// A tiling map of the fine crumple, grit and pebbles: slope in r and g, height in b, grit in a. The shader lays it
// on the rock from three sides at three scales. Its folds are the same triangle waves as the crumple, with whole
// wave counts across the tile.

export function detail(px = 512) {
  const h = new Float32Array(px * px), R = rng(991);

  // Octaves of facet noise on turned square lattices. A lattice with the whole-number axes (p, q) and (-q, p)
  // repeats with the tile, and its p² + q² cells fold onto one ring of hash values.

  for (const [p, q] of [[7, 2], [8, 5], [13, 5], [17, 9], [29, 11], [41, 23], [71, 30]]) {
    const N = p * p + q * q, amp = Math.pow(1 / Math.sqrt(N), .95), seed = N;
    let inv = 1;
    while (inv * p % N !== 1) inv++;
    const a = q * inv % N, val = (i, j) => hash3((((i * a + j) % N) + N) % N, 3, 5, seed);
    for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
      const u = (p * x + q * y) / px, v = (-q * x + p * y) / px, i = Math.floor(u), j = Math.floor(v), fa = u - i, fb = v - j;
      const v00 = val(i, j), v11 = val(i + 1, j + 1);
      h[y * px + x] += amp * (fa >= fb ? v00 + fa * (val(i + 1, j) - v00) + fb * (v11 - val(i + 1, j)) : v00 + fb * (val(i, j + 1) - v00) + fa * (v11 - val(i, j + 1)));
    }
  }
  for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) h[y * px + x] += vnoiseTile(x / 4, y / 4, px / 4, 3) * .004 + vnoiseTile(x / 2, y / 2, px / 2, 4) * .002;

  // Pebbles and pits, wrapped round the tile.

  for (let i = 0; i < 260; i++) {
    const cx = R() * px, cy = R() * px, r = 2 + Math.pow(R(), 3) * 11, up = R() < .65 ? 1 : -1, amp = r / px * (up > 0 ? 1.1 : .8);
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const t = Math.hypot(x - cx, y - cy) / r;
      if (t < 1) h[((y % px + px) % px) * px + (x % px + px) % px] += up * amp * (up > 0 ? Math.sqrt(1 - t * t) * .8 : (1 - t * t));
    }
  }
  const out = new Uint8Array(px * px * 4), gx = new Float32Array(px * px), gy = new Float32Array(px * px);
  let lo = 1e9, hi = -1e9, peak = 0;
  for (const v of h) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
    const k = y * px + x;
    gx[k] = (h[y * px + (x + 1) % px] - h[y * px + (x + px - 1) % px]) * px * .5;
    gy[k] = (h[((y + 1) % px) * px + x] - h[((y + px - 1) % px) * px + x]) * px * .5;
    peak = Math.max(peak, Math.abs(gx[k]), Math.abs(gy[k]));
  }

  // Slopes are stored against the steepest one, which the shader gets back as slope.

  const slope = peak * .7;
  for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
    const k = y * px + x;
    out[k * 4] = clamp(128 + gx[k] / slope * 127, 0, 255);
    out[k * 4 + 1] = clamp(128 + gy[k] / slope * 127, 0, 255);
    out[k * 4 + 2] = (h[k] - lo) / (hi - lo) * 255;
    out[k * 4 + 3] = clamp(128 + vnoiseTile(x / 2, y / 2, px / 2, 17) * 90 + vnoiseTile(x / 7, y / 7, Math.round(px / 7), 18) * 60, 0, 255);
  }
  return { px, data: out, slope, relief: hi - lo };
}

function vnoiseTile(x, y, period, s) {
  const xi = Math.floor(x), yi = Math.floor(y), w = k => ((k % period) + period) % period;
  let a = x - xi, b = y - yi;
  a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
  const h = (i, j) => hash3(w(i), w(j), 7, s);
  return ((h(xi, yi) * (1 - a) + h(xi + 1, yi) * a) * (1 - b) + (h(xi, yi + 1) * (1 - a) + h(xi + 1, yi + 1) * a) * b) * 2 - 1;
}

// ---------- the message handler ----------

// Answers the worker's messages (see rock.worker.js) through reply(message, transferables).

// A helper takes a port for build()'s pool: { type: 'serve', port }. Over it, it answers 'occlude' with one face's
// occlusion and 'detail' with the detail texture, each tagged with the asking id.

function pool(ports) {
  const waiting = new Map();
  let id = 0;
  for (const p of ports) p.onmessage = e => { waiting.get(e.data.id)(e.data); waiting.delete(e.data.id); };
  return {
    ask: (msg, move = []) => new Promise(done => { msg.id = ++id; waiting.set(id, done); ports[id % ports.length].postMessage(msg, move); }),
    close: () => ports.forEach(p => p.close()),
  };
}

// ---------- the browser's store ----------

// A built shape and its lamp bake keep in IndexedDB, one of each per resolution. The shape's key covers this file's
// and rock.cube.js's source, the stamps and the detail size, so any change to them builds afresh. The bake's key adds
// the lamps. Where the store fails, as in node or with storage off, the rock builds as before.

function idb(mode, store, act) {
  return new Promise((done, fail) => {
    if (typeof indexedDB === 'undefined') return fail(new Error('no IndexedDB'));
    const open = indexedDB.open('beanstalk-rock', 1);
    open.onupgradeneeded = () => { for (const name of ['shape', 'flood']) open.result.createObjectStore(name); };
    open.onerror = () => fail(open.error);
    open.onsuccess = () => {
      const db = open.result, tx = db.transaction(store, mode), q = act(tx.objectStore(store));
      tx.oncomplete = () => { db.close(); done(q.result); };
      tx.onerror = tx.onabort = () => { db.close(); fail(tx.error); };
    };
  });
}
const load = (store, n, key) => idb('readonly', store, s => s.get(n)).then(v => (v?.key === key ? v : null), () => null);
const save = (store, n, value) => idb('readwrite', store, s => s.put(value, n)).catch(() => {});
const fnv = (text, h) => { for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
const digest = text => `${fnv(text, 2166136261)}.${fnv(text, 0x9747b28c)}.${text.length}`;
async function shapeKey({ n, stamps, detail: px }) {
  const src = await Promise.all(['./rock.gen.js', './rock.cube.js'].map(f => fetch(new URL(f, import.meta.url), { cache: 'force-cache' }).then(r => r.text())));
  return digest(src.join('\n') + JSON.stringify([n, stamps, px]));
}

// A boulder tile's directions store as one flat array.

const flatDirs = dirs => Float64Array.from(dirs.flat());
const dirsOf = flat => Array.from({ length: flat.length / 3 }, (_, i) => [flat[i * 3], flat[i * 3 + 1], flat[i * 3 + 2]]);

export function server(reply) {
  let R = null, key = null, saved = null;
  return async msg => {
    if (msg.type === 'ping') return reply({ type: 'ping' });

    // Whether the store holds this shape. build() then assembles it instead of building it.

    if (msg.type === 'saved') {
      key = await shapeKey(msg).catch(() => null);
      saved = key && await load('shape', msg.n, key);
      if (saved) for (const c of saved.boulders) for (const t of c.tiles) t.dirs = dirsOf(t.dirs);
      return reply({ type: 'saved', id: msg.id, hit: !!saved });
    }
    if (msg.type === 'serve') {
      const port = msg.port, help = server((m, move) => port.postMessage(m, move ?? []));
      port.onmessage = e => help(e.data);
      return;
    }
    if (msg.type === 'occlude') {
      const ao = new Uint8Array((msg.an + 1) ** 2);
      occlude(msg.P, msg.an, ao, 0);
      return reply({ type: 'occluded', id: msg.id, ao }, [ao.buffer]);
    }
    if (msg.type === 'detail') {
      const tex = detail(msg.px);
      return reply({ type: 'detail', id: msg.id, tex }, [tex.data.buffer]);
    }
    if (msg.type === 'base') {
      const b = baseFace(msg.f, msg.n, msg.stamps);
      return reply({ type: 'base', f: msg.f, h: b.h, weather: b.weather }, [b.h.buffer, b.weather.buffer]);
    }
    if (msg.type === 'build') {
      const t0 = performance.now(), log = [], helpers = msg.ports?.length ? pool(msg.ports) : null;
      const px = msg.detail ?? 512, texed = saved ? null : helpers?.ask({ type: 'detail', px });
      R = await build({ n: msg.n, stamps: msg.stamps, base: msg.base, pool: helpers, saved, log: s => log.push(s) });
      let t1 = performance.now();

      // The first meshes: levels 0 and 1 for drawing, and the shadow level as bare positions.

      const chunks = [], shadow = [], move = [];
      for (let level = 0; level <= 1; level++) for (let f = 0; f < 6; f++) for (let cy = 0; cy < 1 << level; cy++) for (let cx = 0; cx < 1 << level; cx++) {
        const c = R.chunk(f, level, cx, cy);
        chunks.push(c);
        move.push(c.pos.buffer, c.nor.buffer, c.a.buffer, c.b.buffer);
      }
      const sl = Math.min(R.levels, msg.shadowLevel ?? 2);
      for (let f = 0; f < 6; f++) for (let cy = 0; cy < 1 << sl; cy++) for (let cx = 0; cx < 1 << sl; cx++) {
        const pos = R.shadowChunk(f, sl, cx, cy);
        shadow.push(pos);
        move.push(pos.buffer);
      }
      log.push(`chunks ${(performance.now() - t1).toFixed(0)} ms`);
      t1 = performance.now();
      const tex = saved?.tex ?? (texed ? (await texed).tex : detail(px)), index = chunkIndex(), H = R.H.slice();
      helpers?.close();
      log.push(`detail ${(performance.now() - t1).toFixed(0)} ms`);

      // A new shape goes to the store after the reply, with copies of what the reply hands over.

      const keep = !saved && key && {
        key, H: R.H, alb: R.alb, pond: R.pond, cut: R.cut, AO: R.AO, stats: R.stats, tex: { ...tex, data: tex.data.slice() },
        boulders: R.boulders.map(c => ({ ...c, tiles: c.tiles.map(t => ({ ...t, mat: t.mat.slice(), col: t.col.slice(), dirs: flatDirs(t.dirs) })) })),
      };
      for (const cls of R.boulders) for (const t of cls.tiles) move.push(t.mat.buffer, t.col.buffer);
      move.push(tex.data.buffer, index.buffer, H.buffer);
      reply({
        type: 'ready', n: R.n, levels: R.levels, cell: R.cell, H, chunks, shadow, shadowLevel: sl, index, detail: tex,
        boulders: R.boulders.map(c => ({ lo: c.lo, hi: c.hi, tiles: c.tiles.map(t => ({ mat: t.mat, col: t.col, sphere: t.sphere })) })),
        stats: { ...R.stats, saved: !!saved }, log, ms: performance.now() - t0,
      }, move);
      saved = null;
      if (keep) await save('shape', msg.n, keep);
      return;
    }
    if (msg.type === 'chunk') {
      const c = R.chunk(msg.f, msg.level, msg.cx, msg.cy);
      return reply({ type: 'chunk', id: msg.id, pos: c.pos, nor: c.nor, a: c.a, b: c.b, sphere: c.sphere }, [c.pos.buffer, c.nor.buffer, c.a.buffer, c.b.buffer]);
    }
    if (msg.type === 'bake') {
      const t0 = performance.now(), bakeKey = key && `${key}/${digest(JSON.stringify(msg.lamps))}`, had = bakeKey && await load('flood', R.n, bakeKey);
      if (had) R.flood.set(had.flood); else R.bake(msg.lamps);
      const tiles = had?.tiles ?? R.boulders.map(c => c.tiles.map(t => R.boulderFlood(t.dirs)));
      const keep = !had && bakeKey && { key: bakeKey, flood: R.flood.slice(), tiles: tiles.map(c => c.map(a => a.slice())) };
      reply({ type: 'baked', id: msg.id, ms: performance.now() - t0, saved: !!had, tiles }, tiles.flat().map(a => a.buffer));
      if (keep) await save('flood', R.n, keep);
      return;
    }
    if (msg.type === 'light') {
      const b = R.light(msg.f, msg.level, msg.cx, msg.cy);
      return reply({ type: 'light', id: msg.id, b }, [b.buffer]);
    }
  };
}

export { CQ };
