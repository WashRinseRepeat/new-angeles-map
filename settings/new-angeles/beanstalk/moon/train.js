// The tube-lev cars: New Angeles' maglev car (engine/carshape.js), WIDE times as wide, in the Moon's colors. One model
// draws at every distance. land/loop.js and land/city.js draw the trains.
//
// Each function fills a set of shapes (kit.js) for one car that heads for +z, its origin at the car's middle. A train
// is a head, body cars and a tail, CAR meters apart. A body car has a door each side at DOORS, the head and the tail
// one each side at the end away from the nose, so a train that stands in the middle of a stop meets the same gates
// either way round (GATES in station.js).

import * as THREE from 'three';
import { DOOR, PROFILE, ring } from '../../../../engine/carshape.js';

const { PI } = Math;
export const LINE = 0x9fdcff, CAR = 11.8, WIDE = .85, DOORS = [DOOR, -DOOR];
const SHELL = 0xb8c0cc, DARK = 0x1b2026, WARM = 0xffd9a8, LOOK = {
  hull: { color: SHELL, gloss: .85 }, stripe: { color: LINE, glow: 1.6 }, roof: { color: LINE, glow: 1.2 }, win: { color: WARM, glow: .65 },
  head: { color: 0xf4fbff, glow: 2.2 }, tail: { color: 0xff2a22, glow: 2.4 }, door: { color: LINE, glow: 1.2 },
};

// The right half of the section, from the floor's middle up to the roof's, each point with the band that runs from it
// to the next. The bands lie in the hull's own surface, so nothing overlaps it: the low stripe, the lamps' band,
// the windows and the roof line. The left half mirrors it.

const arc = (cx, cy, k) => [cx + Math.cos(k * PI / 180), cy + Math.sin(k * PI / 180)];
const RIGHT = [
  [[0, -1.4], 'hull'], ...PROFILE.slice(0, 7).map(p => [p, 'hull']), [[1.7, -1], 'stripe'], [[1.7, -.82], 'lamp'], [[1.7, -.6], 'hull'],
  [[1.7, -.05], 'win'], [PROFILE[7], 'win'], [arc(.7, .4, 8.63), 'hull'], ...PROFILE.slice(8, 14).map(p => [p, 'hull']), [[.12, 1.4], 'roof'], [[0, 1.4], null],
];
const LOOP = RIGHT.map(([[x, y], k]) => [x * WIDE, y, k]);
for (let i = RIGHT.length - 1; i > 0; i--) { LOOP.at(-1)[2] = RIGHT[i - 1][1]; LOOP.push([-RIGHT[i - 1][0][0] * WIDE, RIGHT[i - 1][0][1], null]); }
const RUNS = [];
for (let i = 0; i < LOOP.length - 1; i++) { const k = LOOP[i][2]; if (RUNS.at(-1)?.k !== k) RUNS.push({ k, pts: [LOOP[i]] }); RUNS.at(-1).pts.push(LOOP[i + 1]); }

// The rings of the hull between z0 and z1, at NA's ring places. Along a nose the section shrinks (ring in carshape.js).

const NOSED = [-5.6, ...Array.from({ length: 11 }, (_, i) => .6 + i * .5)];
const span = (z0, z1, nose) => [z0, ...(nose ? NOSED.filter(z => z > z0 + 1e-6 && z < z1 - 1e-6) : []), z1].map(z => ring(z, nose));

function skin(pts, R) {
  const pos = [], idx = [], n = pts.length;
  for (const r of R) for (const [x, y] of pts) pos.push(x * r.sx, r.cy + y * r.sy, r.z);
  for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < n - 1; k++) { const a = i * n + k, b = a + 1, c = a + n, d = b + n; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// A flat end, facing +z or -z.

function cap(z, back) {
  const r = ring(z, false), pos = [], n = PROFILE.length, at = ([x, y]) => [x * WIDE * r.sx, r.cy + y * r.sy, z];
  for (let k = 0; k < n; k++) { const a = PROFILE[k], b = PROFILE[(k + 1) % n]; pos.push(0, r.cy, z, ...at(back ? b : a), ...at(back ? a : b)); }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

// One car. nose: 'head' or 'tail' for an end car, whose lamps take that look; a tail turns round.

function build(S, nose) {
  const parts = [], put = (g, look) => parts.push([g, look]), end = !!nose;
  const cut = (pts, cuts, looks) => cuts.slice(1).forEach((z1, i) => put(skin(pts, span(cuts[i], z1, end)), looks[i]));
  for (const { k, pts } of RUNS) {
    if (k === 'win') cut(pts, [-5.6, -4.8, end ? .4 : 4.8, 5.6], [LOOK.hull, LOOK.win, LOOK.hull]);
    else if (k === 'lamp' && end) cut(pts, [-5.6, 4.4, 5.6], [LOOK.hull, LOOK[nose]]);
    else put(skin(pts, span(-5.6, 5.6, end)), LOOK[k === 'lamp' ? 'hull' : k]);
  }
  put(cap(-5.6, true), LOOK.hull);
  if (!end) put(cap(5.6, false), LOOK.hull);

  // Door outlines just off the wall, and a skirt down toward the guideway.

  const x = 1.7 * WIDE + .012, bar = (w, h, y, z) => new THREE.PlaneGeometry(w, h).rotateY(PI / 2).translate(x, y, z);
  for (const z of end ? [DOOR] : DOORS) for (const s of [-1, 1]) {
    const g = [bar(.06, 1.5, -.25, z - .65), bar(.06, 1.5, -.25, z + .65), bar(1.36, .06, .5, z)];
    for (const b of g) put(s < 0 ? b.scale(-1, 1, 1) : b, LOOK.door);
  }
  put(new THREE.BoxGeometry(1.6, .6, end ? 8.4 : 10.4).translate(0, -1.7, end ? -1.2 : 0), { color: DARK });
  for (const [g, look] of parts) S.add(nose === 'tail' ? g.rotateY(PI) : g, look);
}

export const car = S => build(S, null);
export const head = S => build(S, 'head');
export const tail = S => build(S, 'tail');
