// The streamlined maglev car, shared by New Angeles (transport.js) and the Moon's tube-lev (moon/train.js and
// moon/ride.js). Each car lofts one rounded cross-section along its length, inside a 3.4 x 2.8 x 11.2 m box. The end
// cars taper to a low nose over their front 5 m. This module builds geometry only and imports nothing but three.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const arc = (cx, cy, r, a0) => Array.from({ length: 7 }, (_, k) => {
  const a = (a0 + k * 15) * Math.PI / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
});
export const PROFILE = [...arc(1.35, -1.05, .35, -90), ...arc(.7, .4, 1, 0), ...arc(-.7, .4, 1, 90), ...arc(-1.35, -1.05, .35, 180)];
export const NOSE = .6;

// A ring places the profile at z, scaled by sx across and sy up about cy. Along a nose the roof drops and the
// sides pull in faster than the floor rises. A body ring keeps the full section.

export const ring = (z, nose = true) => {
  const t = nose ? Math.max(0, (z - NOSE) / (5.6 - NOSE)) : 0, top = 1.4 - 2.2 * t ** 1.5, bottom = -1.4 + .45 * t * t;
  return { z, sx: Math.max(.06, Math.sqrt(1 - t ** 2.5)), sy: (top - bottom) / 2.8, cy: (top + bottom) / 2 };
};
export const rings = (z0, z1, nose) => {
  const a = nose ? Math.max(z0, NOSE) : z1;
  return [ring(z0, !!nose), ...nose ? Array.from({ length: 11 }, (_, i) => ring(a + (z1 - a) * i / 10)).filter(r => r.z > z0) : [ring(z1, false)]];
};

// loft sweeps a profile through rings. A closed profile can cap both ends.

export function loft(profile, R, closed = false, caps = false) {
  const n = profile.length, pos = [], idx = [];
  for (const r of R) for (const [x, y] of profile) pos.push(x * r.sx, r.cy + y * r.sy, r.z);
  const m = closed ? n : n - 1;
  for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < m; k++) {
    const a = i * n + k, b = i * n + (k + 1) % n, c = a + n, d = b + n;
    idx.push(a, b, c, b, d, c);
  }
  if (caps) for (const [r, back] of [[R[0], 1], [R.at(-1), 0]]) {
    const o = pos.length / 3;
    pos.push(0, r.cy, r.z);
    for (const [x, y] of profile) pos.push(x * r.sx, r.cy + y * r.sy, r.z);
    for (let k = 0; k < n; k++) idx.push(o, o + 1 + (back ? (k + 1) % n : k), o + 1 + (back ? k : (k + 1) % n));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
export const side = (y0, y1) => [-1, 1].map(s => [[s * 1.705, y0], [s * 1.705, y1]]);
export const tint = (g, rgb) => g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => rgb).flat(), 3));
export const litGeo = nose => mergeGeometries([
  ...side(-.05, .55).map(p => tint(loft(p, rings(-4.8, nose ? .4 : 4.8)), [.95, .85, .6])),
  ...side(-1, -.82).map(p => tint(loft(p, rings(-5.6, 5.6, nose)), [.2, .8, 1.2])),
  tint(loft([[.12, 1.405], [-.12, 1.405]], rings(-5.6, 5.6, nose)), [.15, .5, .8]),
]);

// The cab's geometry, for the ridden lead car: { hull, glass, ribs, floor, seats, lights }. The hull is the body up to
// the nose and the glass is the nose and a pane over the back. Thin ribs ring the body twice, and a sill runs low along
// both walls into the nose.
//
// The interior has forward-facing double seats on both sides of a darker center aisle, grab poles at the aisle
// edges, a lit ceiling panel over each seat row and a lit door outline in each wall at DOOR. It stays behind the
// nose glass, so the view ahead is clear. Vertex colors set the cushions apart from the seat frames.

const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z).deleteAttribute('uv');
export const DOOR = -2.9;
const ROWS = [-5, -4.1, -1.7, -.8], FRAME = [.5, .58, .65], CUSHION = [.22, .32, .5], POLE = [.85, .87, .9];
export function cabGeos() {
  const hull = loft(PROFILE, rings(-5.6, NOSE));
  const glass = mergeGeometries([loft(PROFILE, rings(NOSE, 5.6, true), true, true), loft(PROFILE, [ring(-5.6), ring(-5.59)], true, true)]);
  const ribs = mergeGeometries([
    ...[-4, -1].map(z => loft(PROFILE.map(([x, y]) => [x * .995, y * .995]), [ring(z - .015), ring(z + .015)], true)),
    ...[1, -1].map(s => loft([[s * 1.69, -.35], [s * 1.69, -.32]], rings(-5.6, 5.6, true))),
  ]);
  const floor = mergeGeometries([
    tint(loft([[1.45, -1.2], [-1.45, -1.2]], rings(-5.6, 4.4, true)), [.23, .25, .28]),
    tint(box(.95, .01, 5.9, 0, -1.19, -2.55), [.07, .08, .1]),
  ]);
  const chairs = ROWS.flatMap(z => [-1, 1].flatMap(s => [tint(box(.95, .1, .5, s, -.75, z), CUSHION), tint(box(.95, .62, .08, s, -.41, z - .25), FRAME)]));
  const poles = [-4.55, DOOR - .75, DOOR + .75, -.35].flatMap(z => [-1, 1].map(s => tint(new THREE.CylinderGeometry(.025, .025, 2.55, 8).translate(s * .48, .07, z).deleteAttribute('uv'), POLE)));
  const doors = [-1, 1].flatMap(s => [box(.04, 2, .05, s * 1.66, -.2, DOOR - .65), box(.04, 2, .05, s * 1.66, -.2, DOOR + .65), box(.04, .05, 1.35, s * 1.66, .8, DOOR)]);
  const seats = mergeGeometries([...chairs, ...poles]);
  const lights = mergeGeometries([...ROWS.map(z => box(.5, .03, .6, 0, 1.33, z - .1)), ...doors]);
  return { hull, glass, ribs, floor, seats, lights };
}
