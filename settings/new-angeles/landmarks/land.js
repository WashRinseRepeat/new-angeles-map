// The land round the city as numbers only: real elevation, the distance to the city, the height field, the ground
// mesh's heights and the forest's crowns. terrain.js builds the meshes from them. Nothing here touches the page or
// three.js, so land.worker.js runs the same code off the main thread while the city builds.
//
// landField takes the decoded heightmap { n, e }, the city's outlines { districts, outskirts, highways } and the
// relief { on, reliefAt, channel }: relief.js's own on the page, reliefcore.js's from relief.js's data in a worker.

import { MAP } from '../map.js';
import { FOREST } from '../outskirts.js';
import { CX, CZ, EXT, K, V, VAST, boost } from '../ground.js';
import { hash, rng, smooth } from '../../../engine/maths.js';

export const px = (x, y) => [(x - MAP.cx) * MAP.scale, (y - MAP.cy) * MAP.scale];
export const SEA = -2;                 // sea surface
export const FLAT = 40, BLEND = 450 * K; // flat margin round the city, then the ramp up to real terrain
export const FRAME = [...px(0, 0), ...px(1272, 1600)];

// The Andes behind the suburbs stand steeper: height scales up by 1 + k near at, fading over r. The ground mesh
// keeps its 18 m grid out to x 3700 there, so the forest on those slopes sits on fine ground.

const STEEP = { at: px(1050, 900), r: 2200 * K, k: VAST ? 0 : .6 };
const MESH = [FRAME[0], FRAME[1], 3700 * K, FRAME[3]];
const steep = (x, z) => 1 + STEEP.k * Math.exp(-((x - STEEP.at[0]) ** 2 + (z - STEEP.at[1]) ** 2) / STEEP.r ** 2);

// In the vast feel (the default) ground above 800 real metres rises up to PEAK times higher by 4500 m, so the
// foothills stay low, Cayambe and Cotopaxi stand about 700 m over the city, and their peaks keep more of their
// outline in the haze.

const PEAK = VAST ? 2.5 : 1;
export const lift = e => 1 + (PEAK - 1) * smooth01((e - 800) / 3700);
const smooth01 = t => (t = Math.min(1, Math.max(0, t))) * t * (3 - 2 * t);

// The forest is full below TREELINE[0] real metres and gone above TREELINE[1]. It reaches CLIMB metres past
// its traced belt, thinning with distance.

const TREELINE = [3000, 3700], CLIMB = 2500;

// Height field: real elevation, flat over the districts and along the highways.

export function landField({ n, e }, CITY, relief) {
  const polys = [...CITY.districts, ...(CITY.outskirts ?? [])].map(d => {
    const p = d.poly, xs = p.map(q => q[0]), zs = p.map(q => q[1]);
    return { p, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] };
  });
  const roads = CITY.highways.map(h => h.pts);
  const reach = FLAT + BLEND;
  const real = (x, z) => {
    const u = Math.min(n - 1.001, Math.max(0, (x - CX + EXT) / (2 * EXT) * n - .5));
    const v = Math.min(n - 1.001, Math.max(0, (z - CZ + EXT) / (2 * EXT) * n - .5));
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, k = j * n + i;
    return (e[k] * (1 - fu) + e[k + 1] * fu) * (1 - fv) + (e[k + n] * (1 - fu) + e[k + n + 1] * fu) * fv;
  };

  // The distance to the city: 0 inside a district, else the nearest edge of a district whose box lies within reach,
  // or the nearest highway plus FLAT / 2, whichever is less.

  const segs = [
    ...polys.flatMap(({ p }, k) => p.map((a, i) => [a, p[(i + 1) % p.length], 0, k])),
    ...roads.flatMap(l => l.slice(1).map((b, i) => [l[i], b, FLAT * .5])),
  ], sure = ([, , , k], [x0, z0, x1, z1]) => k === undefined || polys[k].box[0] - reach <= x0 && x1 <= polys[k].box[2] + reach && polys[k].box[1] - reach <= z0 && z1 <= polys[k].box[3] + reach;
  const on = polys.map(() => false), live = s => s[3] === undefined || on[s[3]];
  const distBy = near => (x, z) => {
    for (let k = 0; k < polys.length; k++) {
      const { p, box } = polys[k];
      on[k] = !(x < box[0] - reach || x > box[2] + reach || z < box[1] - reach || z > box[3] + reach);
      if (on[k] && inside(x, z, p)) return 0;
    }
    return near(x, z, live);
  };

  // cityDist(x, z, cap) gives the distance, or cap where that is less. A caller that tells distances apart only up to
  // some cap asks with it, and gets a grid of its own that drops every segment past the cap. Far from the city its
  // cells hold nothing. height tells them apart up to reach.

  const capped = new Map(), full = distBy(nearest(segs, sure));
  const cityDist = (x, z, cap) => cap === undefined ? full(x, z) : (capped.get(cap) ?? capped.set(cap, distBy(nearest(segs, sure, cap))).get(cap))(x, z);
  const reachDist = (x, z) => cityDist(x, z, reach);

  // Sea floor stays down, so the shore meets the city edge without a strip of raised ground. On a relief the city
  // ground is the relief, and the ramp runs from it up to real terrain. Under the districts' own ground it sinks 3 m,
  // so the coarse grid never shows through a terrace. Under a lake it sinks with the lake's channel.

  const height = (x, z, d = reachDist(x, z)) => {
    const r = real(x, z), base = relief.on ? relief.channel(x, z, relief.reliefAt(x, z)) - (d === 0 ? 3 : .5) : -.5;
    if (r < 0) return d === 0 ? base : SEA - .5 + r * V * .3;
    const t = smooth(FLAT, reach, d);
    return d <= FLAT ? base : (r * V * steep(x, z) * lift(r) + boost(r)) * t + base * (1 - t);
  };
  return { real, height, cityDist };
}

export function inside(x, z, p) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++)
    if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
  return c;
}

// nearest(segs, sure, cap) gives (x, z, live) => the least segDist(x, z, a, b) + add over the segments [a, b, add]
// that live passes, the same value a full scan gives, or cap where that is less. Lazy grids of 512 m and then 64 m
// cells keep, per cell, only the segments that can be nearest somewhere in it. A segment that sure(s, box) counts
// at every point of the cell bounds the answer there by its farthest corner, as does cap, and a segment whose box
// lies past that bound is dropped.

export function nearest(segs, sure, cap = Infinity) {
  const keep = (from, x0, z0, S) => {
    const x1 = x0 + S, z1 = z0 + S, box = [x0, z0, x1, z1];
    let U = Infinity;
    for (const s of from) if (sure(s, box)) {
      const [a, b, add] = s;
      U = Math.min(U, add + Math.max(segDist(x0, z0, a, b), segDist(x1, z0, a, b), segDist(x0, z1, a, b), segDist(x1, z1, a, b)));
    }
    U = Math.min(U, cap) + 1e-3;
    return from.filter(([a, b, add]) => add + Math.max(0, Math.min(a[0], b[0]) - x1, x0 - Math.max(a[0], b[0]), Math.min(a[1], b[1]) - z1, z0 - Math.max(a[1], b[1])) <= U);
  };
  const grid = (S, from) => {
    const cells = new Map();
    return (x, z) => {
      const gx = Math.floor(x / S), gz = Math.floor(z / S), k = gx * 65536 + gz;
      let l = cells.get(k);
      if (!l) cells.set(k, l = keep(from(x, z), gx * S, gz * S, S));
      return l;
    };
  };
  const fine = grid(64, grid(512, () => segs));
  return (x, z, live) => {
    let d = Infinity;
    for (const s of fine(x, z)) if (live(s)) d = Math.min(d, segDist(x, z, s[0], s[1]) + s[2]);
    return Math.min(d, cap);
  };
}
function segDist(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}

// Grid lines STEP m apart over the map frame, widening by 8 % a step out to the edge.

const STEP = 18 * K;
function axis(lo, hi, min, max) {
  const a = [];
  for (let v = lo; v <= hi; v += STEP) a.push(v);
  for (let s = STEP, v = lo; v > min; ) a.unshift(v -= (s *= 1.08));
  for (let s = STEP, v = a.at(-1); v < max; ) a.push(v += (s *= 1.08));
  return a;
}

// The ground mesh's vertices over the axes: positions and real elevation, a row per step.

export function* meshHeights(land) {
  const xs = axis(MESH[0], MESH[2], CX - EXT, CX + EXT), zs = axis(MESH[1], MESH[3], CZ - EXT, CZ + EXT);
  const W = xs.length, D = zs.length;
  const pos = new Float32Array(W * D * 3), elev = new Float32Array(W * D);
  for (let j = 0; j < D; j++, yield) for (let i = 0; i < W; i++) {
    const k = j * W + i, x = xs[i], z = zs[j];
    pos[k * 3] = x; pos[k * 3 + 1] = land.height(x, z); pos[k * 3 + 2] = z;
    elev[k] = land.real(x, z);
  }
  return { W, D, pos, elev };
}

// The Andes forest past the suburbs: a closed canopy over the traced belt, one crown per jittered 8 m cell. Past
// the belt it climbs the slopes and thins with distance. Toward the treeline the crowns thin, shrink and darken,
// and the line itself wanders by up to 250 m of elevation.

// forestCrowns gives ten numbers a crown: x, y, z, its turn, its three scales and its rgb.

export function* forestCrowns(land) {
  const r = rng(hash(7177, 233));
  const xs = FOREST.map(p => p[0]), zs = FOREST.map(p => p[1]), at = [];
  const edges = FOREST.map((q, i) => [q, FOREST[(i + 1) % FOREST.length]]);
  const belt = nearest(edges.map(([a, b]) => [a, b, 0]), () => true), all = () => true, outside = (x, z) => belt(x, z, all);
  for (let z = Math.min(...zs) - CLIMB; z < Math.max(...zs) + CLIMB; z += 8, yield) for (let x = Math.min(...xs) - CLIMB; x < Math.max(...xs) + CLIMB; x += 8) {
    const tx = x + (r() - .5) * 6, tz = z + (r() - .5) * 6, roll = r(), e = land.real(tx, tz);
    if (e < 2) continue;
    const line = 1 - smooth(TREELINE[0], TREELINE[1], e + 250 * (Math.sin(tx * .0041 + tz * .0017) * .6 + Math.sin(tz * .0063 - tx * .0029) * .4));
    if (roll > line) continue;
    const near = inside(tx, tz, FOREST) ? 1 : Math.exp(-outside(tx, tz) / 900);
    if (roll > line * near || land.cityDist(tx, tz, 5) <= 4) continue;
    at.push([tx, tz, line]);
  }
  const out = new Float64Array(at.length * 10);
  for (const [i, [x, z, line]] of at.entries()) {
    if (i % 4000 === 3999) yield;
    const s = (4.5 + r() * 4) * (.45 + .55 * line), k = .7 + .3 * line, q = i * 10;
    out[q] = x; out[q + 1] = land.height(x, z) + s * .6; out[q + 2] = z; out[q + 3] = r() * 6;
    out[q + 4] = s * (.8 + r() * .5); out[q + 5] = s * (.55 + r() * .4); out[q + 6] = s * (.8 + r() * .5);
    out[q + 7] = (.02 + r() * .02) * k; out[q + 8] = (.04 + r() * .04) * k; out[q + 9] = (.022 + r() * .015) * k;
  }
  return out;
}
