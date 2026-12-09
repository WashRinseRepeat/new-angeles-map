// Midway Station. Names and facts come from Shadow of the Beanstalk (p. 198 on). Every shape, size and position
// is invented. Local origin is the station's center on the tether; +y runs up the tether toward the Castle, so
// Earth lies below.
//
// A thick deck round the tether is the station's ground. Landmarks stand on it like city blocks, with pylons
// above it and a trunk below it. Every landmark is its own module with its own materials, so one can be cut
// open on its own.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { climber } from '../landmarks/hall.js';

const TAU = Math.PI * 2, D = Math.PI / 180;

// A seeded stream, so the station is the same on every visit.

let seed = 1;
const rand = () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---------- textures ----------

function canvasTex(w, h, draw, repeat) {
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

// Windows on a 4 m grid. UVs run in meters, so one tile covers 64 by 32 m.

const windows = () => canvasTex(256, 128, g => {
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 128);
  const cols = ['#ffd9a0', '#ffe9c8', '#7ff3ff', '#ffd0f0', '#fff3d8'];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x++) if (rand() < .3) {
    g.globalAlpha = .35 + rand() * .65;
    g.fillStyle = cols[rand() * cols.length | 0];
    g.fillRect(x * 16 + 3, y * 16 + 5, 10, 6);
  }
  g.globalAlpha = .45; g.fillStyle = '#7ff3ff';
  for (let y = 0; y < 8; y += 4) g.fillRect(0, y * 16 + 14, 256, 1);
}, [1 / 64, 1 / 32]);

// Hull plates in rows 4 m high, each plate 3 to 9 m long in its own shade, with dark seams, hatches and grime.
// One tile covers 32 m.

const plates = () => canvasTex(256, 256, g => {
  g.fillStyle = '#9aa2ab'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = -(rand() * 40 | 0); x < 256;) {
      const w = 24 + rand() * 48 | 0, v = 128 + rand() * 80 | 0;
      g.fillStyle = `rgb(${v},${v + 5},${v + 12})`; g.fillRect(x, y, w, 32);
      g.fillStyle = 'rgba(20,26,34,.85)'; g.fillRect(x, y, 2, 32);
      if (rand() < .18) { g.strokeStyle = 'rgba(30,38,48,.7)'; g.strokeRect(x + 6, y + 7, 10 + rand() * 12 | 0, 12); }
      x += w;
    }
    g.fillStyle = 'rgba(20,26,34,.9)'; g.fillRect(0, y, 256, 2);
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, y + 2, 256, 1);
  }
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(30,24,20,${.05 + rand() * .1})`; g.fillRect(rand() * 256, rand() * 256, 2 + rand() * 6, 20 + rand() * 60); }
}, [1 / 32, 1 / 32]);

// Ribbon windows: a strip 2.5 m high every 8 m, mullions every 1.5 m, lit in runs of warm and cool light with dark
// gaps. One tile covers 64 by 16 m.

const ribbons = () => canvasTex(256, 64, g => {
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 64);
  const cols = ['#ffd9a0', '#ffe2b8', '#fff0d8', '#9ff0ff', '#ffc890'];
  for (const y of [11, 43]) for (let x = 0; x < 256;) {
    const w = 16 + rand() * 48 | 0;
    if (rand() < .82) { g.globalAlpha = .55 + rand() * .45; g.fillStyle = cols[rand() * cols.length | 0]; g.fillRect(x, y, w, 10); }
    x += w;
  }
  g.globalAlpha = 1; g.fillStyle = '#000';
  for (let x = 0; x < 256; x += 6) g.fillRect(x, 0, 1, 64);
}, [1 / 64, 1 / 16]);

// Marker lights for dark hull: a few small lamps and hatch strips on a black tile 64 m across.

const markers = () => canvasTex(256, 256, g => {
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9; i++) { g.fillStyle = ['#fff3d8', '#ffb070', '#ff5040', '#9ff0ff'][rand() * 4 | 0]; g.fillRect(rand() * 252 | 0, rand() * 252 | 0, 2, 2); }
  for (let i = 0; i < 2; i++) { g.fillStyle = '#ffc890'; g.fillRect(rand() * 220 | 0, rand() * 250 | 0, 12 + rand() * 12 | 0, 2); }
}, [1 / 64, 1 / 64]);

// ---------- geometry ----------

function geo(P, N, UV) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  return g;
}

// Quads from four [point, normal, uv] corners in order round the face. The winding follows the normal.

function quads() {
  const P = [], N = [], UV = [];
  const push = c => { for (const [p, n, uv] of c) { P.push(...p); N.push(...n); UV.push(...uv); } };
  return {
    quad(c) {
      const [a, b, cc, d] = c.map(k => new THREE.Vector3(...k[0]));
      const f = cc.clone().sub(a).cross(d.clone().sub(b));
      const q = f.dot(new THREE.Vector3(...c[0][1])) >= 0 ? c : [c[0], c[3], c[2], c[1]];
      push([q[0], q[1], q[2]]); push([q[0], q[2], q[3]]);
    },
    geo: () => geo(P, N, UV),
  };
}

// A module: one landmark or one piece of frame, with geometry bins by material key.

function mod(name) {
  const m = { name, group: new THREE.Group(), bins: {}, interior: false };
  m.put = (key, g) => {
    g = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    (m.bins[key] ??= []).push(g);
  };
  return m;
}

// A closed ring sector between radii r0 and r1, heights y0 and y1 and angles a0 to a1, with x = r cos a and
// z = r sin a. Closed, so a clip plane shows its section.

function arc(m, r0, r1, y0, y1, a0 = 0, a1 = TAU, wall = 'hull', cap = 'plain', under = cap) {
  const full = a1 - a0 >= TAU - 1e-6, seg = Math.max(6, Math.ceil((a1 - a0) * r1 / 12));
  const W = quads(), C = quads(), U = under === cap ? C : quads(), pt = (r, a, y) => [r * Math.cos(a), y, r * Math.sin(a)];
  for (let i = 0; i < seg; i++) {
    const a = a0 + (a1 - a0) * i / seg, b = a0 + (a1 - a0) * (i + 1) / seg;
    const na = [Math.cos(a), 0, Math.sin(a)], nb = [Math.cos(b), 0, Math.sin(b)], neg = v => v.map(x => -x);
    W.quad([[pt(r1, a, y0), na, [a * r1, y0]], [pt(r1, b, y0), nb, [b * r1, y0]], [pt(r1, b, y1), nb, [b * r1, y1]], [pt(r1, a, y1), na, [a * r1, y1]]]);
    if (r0 > 0) W.quad([[pt(r0, a, y0), neg(na), [a * r0, y0]], [pt(r0, b, y0), neg(nb), [b * r0, y0]], [pt(r0, b, y1), neg(nb), [b * r0, y1]], [pt(r0, a, y1), neg(na), [a * r0, y1]]]);
    for (const [y, n, Q] of [[y1, [0, 1, 0], C], [y0, [0, -1, 0], U]]) {
      Q.quad([pt(r0, a, y), pt(r1, a, y), pt(r1, b, y), pt(r0, b, y)].map(p => [p, n, [p[0], p[2]]]));
    }
  }
  if (!full) for (const [a, s] of [[a0, -1], [a1, 1]]) {
    const n = [-Math.sin(a) * s, 0, Math.cos(a) * s];
    C.quad([pt(r0, a, y0), pt(r1, a, y0), pt(r1, a, y1), pt(r0, a, y1)].map(p => [p, n, [Math.hypot(p[0], p[2]), p[1]]]));
  }
  m.put(wall, W.geo()); m.put(cap, C.geo());
  if (U !== C) m.put(under, U.geo());
}
// UVs in meters, projected along each face's main axis, so windows and plates keep their size. On window
// materials, faces that look up or down sample one dark spot between windows, so roofs and undersides stay plain.

function tri(g, key) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2), lit = key === 'hull' || key === 'band';
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const [u, v] = ay > ax && ay > az ? (lit ? [.3, .25] : [p.getX(i), p.getZ(i)]) : ax >= az ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)];
    uv[i * 2] = u; uv[i * 2 + 1] = v;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
const box = (m, w, h, d, x, y, z, key = 'hull', ry = 0) => m.put(key, tri(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), key));
const ball = (m, r, x, y, z, key = 'hull', sx = 1, sy = 1) => m.put(key, tri(new THREE.SphereGeometry(r, 40, 20).scale(sx, sy, sx).translate(x, y, z), key));
const cyl = (m, r0, r1, y0, y1, key = 'hull', x = 0, z = 0) =>
  m.put(key, tri(new THREE.CylinderGeometry(r1, r0, y1 - y0, Math.max(16, Math.ceil(Math.max(r0, r1) / 3))).translate(x, (y0 + y1) / 2, z), key));
const trim = (m, r, y0, y1, a0 = 0, a1 = TAU, key = 'neon') => arc(m, r - .8, r + .8, y0, y1, a0, a1, key, key);
const radial = (m, a, r0, r1, y, w, h, key = 'hull') => {
  const r = (r0 + r1) / 2;
  m.put(key, tri(new THREE.BoxGeometry(r1 - r0, h, w).rotateY(-a).translate(r * Math.cos(a), y, r * Math.sin(a)), key));
};
const polar = (deg, r, y) => [r * Math.cos(deg * D), y, r * Math.sin(deg * D)];

// A lit edge round a w by d roof at height y, turned by ry round its center.

function outline(m, w, d, x, y, z, key = 'neon', ry = 0) {
  for (const [bw, bd, ox, oz] of [[w, .8, 0, d / 2], [w, .8, 0, -d / 2], [.8, d, w / 2, 0], [.8, d, -w / 2, 0]]) {
    m.put(key, new THREE.BoxGeometry(bw, .8, bd).translate(ox, 0, oz).rotateY(ry).translate(x, y, z));
  }
}

// A rod of radius r from p to q, for cables and struts.

function rod(m, p, q, r, key = 'dark') {
  const a = new THREE.Vector3(...p), b = new THREE.Vector3(...q), d = b.clone().sub(a), len = d.length();
  const g = new THREE.CylinderGeometry(r, r, len, 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  m.put(key, g.translate(...a.add(b).multiplyScalar(.5).toArray()));
}

// A flat ring face round (x, z) at height y that looks up or down.

function disc(m, r0, r1, y, up, key, x = 0, z = 0) {
  const g = new THREE.RingGeometry(r0, r1, Math.max(24, Math.ceil(TAU * r1 / 12)), 1);
  m.put(key, tri(g.rotateX(up ? -Math.PI / 2 : Math.PI / 2).translate(x, y, z), key));
}

// A slab w wide on the ray at angle a, its side profile given as [r, y] points.

function fin(m, pts, w, a, key = 'keel') {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([r, y]) => new THREE.Vector2(r, y))), { depth: w, bevelEnabled: false });
  m.put(key, tri(g.translate(0, 0, -w / 2).rotateY(-a), key));
}

// Cubes s across, every step meters from p to q, for lamp rows on cables and edges.

function beads(m, p, q, step, s, key = 'lamp') {
  const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / step));
  for (let i = 0; i <= n; i++) box(m, s, s, s, ...p.map((v, k) => v + (q[k] - v) * i / n), key);
}

// A dome of radius r on a flat base at height y, closed so a cut shows its section.

function dome(m, r, y, sy, key = 'hull') {
  m.put(key, tri(new THREE.SphereGeometry(r, 48, 16, 0, TAU, 0, Math.PI / 2).scale(1, sy, 1).translate(0, y, 0)));
  m.put('plain', new THREE.CircleGeometry(r, 48).rotateX(Math.PI / 2).translate(0, y, 0));
}

// Puts a module at angle a (radians), height y and radius r, its local +x pointing away from the tether.

const at = (m, a, y, r) => { m.group.position.set(r * Math.cos(a), y, r * Math.sin(a)); m.group.rotation.y = -a; };

// Rooms: lit boxes of mixed colors, for interiors. They show only where a landmark is cut open.

const ROOM = [[1, .85, .6], [1, .95, .85], [.5, .95, 1], [1, .5, .8], [.6, 1, .6]];
function room(m, w, h, d, x, y, z, ry = 0) {
  const g = new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z).toNonIndexed();
  const c = ROOM[rand() * ROOM.length | 0], k = .6 + rand() * 1.6, n = g.attributes.position.count;
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => c[i % 3] * k), 3));
  m.put('room', g);
}

// Floors every step meters inside a ring sector, with rooms on them.

function floors(m, r0, r1, y0, y1, a0 = 0, a1 = TAU, step = 9) {
  m.interior = true;
  for (let y = y0 + step; y < y1 - 2; y += step) {
    arc(m, r0 + 1, r1 - 1, y, y + .8, a0, a1, 'deck', 'deck');
    const n = Math.ceil((a1 - a0) * (r0 + r1) / 2 / 14);
    for (let i = 0; i < n; i++) if (rand() < .55) {
      const a = a0 + (a1 - a0) * (i + .5) / n, r = r0 + 4 + rand() * (r1 - r0 - 8);
      room(m, 6 + rand() * 5, step * .55, 5, r * Math.cos(a), y + .8 + step * .28, r * Math.sin(a), -a);
    }
  }
}

// Floors as stacked discs inside a sphere of radius r.

function sphereFloors(m, r, step = 8) {
  m.interior = true;
  for (let y = -r + step; y < r - 2; y += step) {
    const rr = Math.sqrt(r * r - y * y) - 2;
    m.put('deck', new THREE.CylinderGeometry(rr, rr, .8, 40).translate(0, y, 0));
    for (let i = 0; i < 8; i++) if (rand() < .6) { const a = i * TAU / 8 + rand() * .3, q = rr * (.3 + rand() * .6); room(m, 6, step * .55, 5, q * Math.cos(a), y + .4 + step * .28, q * Math.sin(a), -a); }
  }
}

// Floors inside a box.

function boxFloors(m, w, h, d, x, y, z, step = 8) {
  m.interior = true;
  for (let k = -h / 2 + step; k < h / 2 - 2; k += step) {
    box(m, w - 2, .8, d - 2, x, y + k, z, 'deck');
    for (let i = 0; i < Math.round(w / 12); i++) if (rand() < .6) room(m, 7, step * .55, d * .4, x - w / 2 + 6 + i * 12, y + k + .4 + step * .28, z + (rand() - .5) * d * .3);
  }
}


// ---------- districts ----------

// An open cone from radius r0 at height y0 to r1 at y1, seen from inside: the dock's flared mouth.

function funnel(m, r0, y0, r1, y1, key) {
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

// Station Down and, mirrored, Station Up: three tiers that step in toward the far end, round a dock bay that a
// climber rises into through a flared mouth. v counts meters from the trunk toward the mouth. The bay is BAY
// wide in radius and the mouth MOUTH. A docked climber's frame sits at DOCK_V in Station Down and at UP_V in
// Station Up, where it hangs toward the roof. All of it is invented.

const BAY = 34, MOUTH = 52, DOCK_V = 76, UP_V = 92;

function down(m, y, up = false) {
  const s = up ? -1 : 1, Y = v => y - s * v;
  const ys = (a, b) => [Math.min(Y(a), Y(b)), Math.max(Y(a), Y(b))];
  const ring = (r0, r1, v0, v1, wall = 'hull', cap = 'keel') => arc(m, r0, r1, ...ys(v0, v1), 0, TAU, wall, cap);
  const each = (n, f, a0 = 0) => { for (let k = 0; k < n; k++) f((a0 + k * 360 / n) * D); };
  const studs = (n, r, v, size, key, a0 = 0) => each(n, a => radial(m, a, r - size / 2, r + size / 2, Y(v), size, size, key), a0);

  // Tier 1, the concourse drum under the trunk: a gallery band between plated walls, ribs, and a girder ring
  // with floodlights under its overhang.

  ring(14, 150, 0, 14); ring(14, 150, 14, 28, 'band'); ring(14, 150, 28, 50);
  floors(m, 30, 148, ...ys(0, 50), 0, TAU, 10);
  trim(m, 150, ...ys(.5, 2.5));
  each(24, a => radial(m, a, 149, 155, Y(25), 3, 49, 'keel'), 7.5);
  ring(132, 138, 50, 53, 'keel');
  studs(12, 135, 53.8, 1.2, 'lamp', 15);

  // Tier 2, the arrival halls: two gallery bands and ribs. Its first 6 m roof the bay.

  ring(14, 120, 50, 56); ring(BAY + 2, 120, 56, 62); ring(BAY + 2, 120, 62, 72, 'band');
  ring(BAY + 2, 120, 72, 78); ring(BAY + 2, 120, 78, 88, 'band'); ring(BAY + 2, 120, 88, 95);
  trim(m, 120, ...ys(50.5, 52.5), 0, TAU, 'dim');
  each(16, a => radial(m, a, 119, 124, Y(72.5), 2.5, 43, 'keel'), 11.25);
  ring(96, 102, 95, 97.5, 'keel');
  studs(10, 99, 98.3, 1.2, 'lamp');

  // Tier 3, the docking collar: control rooms over dark hull, eight clamp housings with amber strips and red
  // beacons, approach lights round the mouth, and four beacon booms.

  ring(BAY + 2, 80, 95, 104, 'band'); ring(BAY + 2, 80, 104, 110, 'keel'); ring(MOUTH, 80, 110, 122, 'keel');
  trim(m, 80, ...ys(95.5, 97.5)); trim(m, 80, ...ys(119.5, 121.5), 0, TAU, 'dim');
  m.tips = [];
  each(8, a => {
    radial(m, a, 79, 86, Y(109), 12, 20, 'keel');
    radial(m, a, 86, 86.6, Y(109), 2, 16, 'warm');
    m.tips.push(polar(a / D, 87.5, Y(119)));
  }, 22.5);
  each(4, a => {
    radial(m, a, 69, 71, Y(136), 2, 28, 'keel');
    m.tips.push(polar(a / D, 70, Y(151.5)));
  }, 45);

  // The mouth flares from MOUTH to BAY, with amber lights round its lip and white ones where it meets the bay.

  funnel(m, MOUTH, Y(122), BAY, Y(110), 'keel');
  const l = Math.hypot(MOUTH - BAY, 12), nr = -12 / l, nv = (MOUTH - BAY) / l;
  for (const [f, n, k] of [[.12, 20, 'warm'], [.88, 12, 'lamp']]) studs(n, MOUTH + (BAY - MOUTH) * f + nr * .6, 122 - 12 * f + nv * .6, .9, k);

  // The bay: dark plated walls, one gallery that looks in on the docked pods, two lit rings, and lamps under its
  // roof. A berth on each face of the tether: two arms hold a climber's frame, and a gangway reaches its pod's door.

  for (const [a, b, k] of [[56, 84, 'keel'], [84, 90, 'band'], [90, 110, 'keel']]) ring(BAY, BAY + 2, a, b, k);
  for (const v of [66, 104]) trim(m, BAY, ...ys(v - .5, v + .5), 0, TAU, 'dim');
  studs(12, 24, 56.8, 1.2, 'lamp');
  studs(8, BAY - .8, 100, 1.2, 'lamp', 22.5);
  const berth = Y(up ? UP_V : DOCK_V);
  for (const f of [1, -1]) {
    for (const sx of [-1, 1]) {
      box(m, BAY - 7.9, 3, 3, sx * (BAY + 7.9) / 2, berth, f * 3.2, 'keel');
      box(m, BAY - 12, .6, .6, sx * (BAY + 12) / 2, berth + 1.9, f * 3.2, 'warm');
    }
    box(m, 4, 4, BAY - 18.3, 0, berth - 18.85, f * (BAY + 18.3) / 2, 'band');
    box(m, 1, .6, BAY - 19, 0, berth - 21.15, f * (BAY + 19) / 2, 'warm');
  }
  if (up) return;

  // A warm light beside the gangway lights the docked pod's outer side. It stands clear of the path the camera
  // takes out of the pod.

  const light = new THREE.PointLight(0xffc890, 160, 60);
  light.position.set(16, Y(DOCK_V) - 30, 20);
  m.group.add(light);
}


function freefall(m) {
  // A glass bulb that looks down on Earth.
  ball(m, 42, 0, 0, 0, 'plain', 1, .8);
  m.put('glass', new THREE.SphereGeometry(42.4, 40, 12, 0, TAU, Math.PI * .55, Math.PI * .45).scale(1, .8, 1));
  sphereFloors(m, 32, 10);
  trim(m, 43, -2, 0);
}


function exosphere(m) {
  // Stacked condominium blocks round a planted court that glows green.
  for (const [w, h, d, x, y, z] of [[80, 34, 60, 0, 0, 0], [60, 30, 50, 20, 34, -8], [70, 26, 44, -14, -30, 10], [44, 40, 40, 46, 6, 30]]) {
    box(m, w, h, d, x, y, z); boxFloors(m, w, h, d, x, y, z, 8.5);
  }
  ball(m, 20, -40, 12, -24, 'green');
}

function casino(m, r0, r1, y, a0, a1) {
  // Casino Grande's multilevel partial ring round the spine.
  arc(m, r0, r1, y - 40, y + 40, a0, a1);
  floors(m, r0, r1, y - 40, y + 40, a0, a1, 10);
  trim(m, r1, y + 37, y + 40, a0, a1); trim(m, r1, y - 40, y - 37, a0, a1);
  for (let k = 1; k < 6; k++) { const a = a0 + (a1 - a0) * k / 6; radial(m, a, r1, r1 + 2, y, 3, 76, 'neon'); }
}

function carlisle(m) {
  box(m, 90, 170, 70, 0, 0, 0); boxFloors(m, 90, 170, 70, 0, 0, 0, 9);
  outline(m, 90, 70, 0, 85.4, 0);
}


function nbnLobby(m) {
  // NBN's entrance lobby: a geodesic sphere twenty-four meters across, with its holo at the center.
  const g = new THREE.IcosahedronGeometry(12, 1);
  m.put('plain', g.clone());
  m.group.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), m.edge ??= new THREE.LineBasicMaterial({ color: new THREE.Color(0xffb43f).multiplyScalar(4) })));
  m.interior = true;
  room(m, 6, 6, 6, 0, 0, 0);
}

function dishes(m, list, mat, aim = (x, y, z) => [x * 3, y - 260, z * 3]) {
  // NBN dishes, aimed down at Earth.
  const g = new THREE.SphereGeometry(9, 18, 6, 0, TAU, 0, .95).rotateX(Math.PI), o = new THREE.Object3D();
  const im = new THREE.InstancedMesh(g, mat, list.length);
  list.forEach(([x, y, z, s], i) => {
    o.position.set(x, y, z); o.lookAt(...aim(x, y, z)); o.rotateX(Math.PI / 2); o.scale.setScalar(s);
    o.updateMatrix(); im.setMatrixAt(i, o.matrix);
  });
  m.group.add(im);
  return im;
}






const CONCOURSE = 'A cylindrical hall thirty meters wide inside the station. Every passenger crosses it between Down and Up.';
const OPS = 'A spherical room deep in the hub. Ops runs every pod past the halfway point.';
const LOBBY = 'NBN fills about half the station. Its lobby is a geodesic sphere twenty-four meters across.';
const FREEFALL = 'A zero-G restaurant behind a huge glass wall that looks down on Earth.';
const CASINO = "Midway's largest casino, on its own multilevel partial ring.";

function spireUp(m, h) {
  // T. M. Gonzalez Mercantile Spire, rising from the deck to a lit tip.
  cyl(m, 40, 30, 0, h * .5); cyl(m, 24, 16, h * .5, h * .8); cyl(m, 10, 3, h * .8, h);
  for (let y = 26; y < h * .5; y += 26) trim(m, 40.6 - 10 * y / (h * .5), y, y + 1.4);
  m.put('white', new THREE.SphereGeometry(5, 12, 8).translate(0, h + 4, 0));
}

function orbitalDome(m) {
  // The Orbital: a gold-trimmed dome with a ring of suites round its foot.
  dome(m, 80, 0, .62); trim(m, 80, 0, 3);
  m.interior = true;
  for (let y = 8; y < 44; y += 9) {
    const r = 80 * Math.sqrt(1 - (y / 49.6) ** 2) - 4;
    m.put('deck', new THREE.CylinderGeometry(r, r, .8, 40).translate(0, y, 0));
    for (let i = 0; i < 9; i++) if (rand() < .6) { const a = i * TAU / 9, q = r * (.3 + rand() * .55); room(m, 7, 5, 5, q * Math.cos(a), y + 3, q * Math.sin(a), -a); }
  }
  for (let k = 0; k < 10; k++) { const a = k * TAU / 10; ball(m, 11, 100 * Math.cos(a), 11, 100 * Math.sin(a)); }
}

// ---------- dressing for the frame and its landmarks, all invented ----------

// A point at angle a (radians), radius r, t meters to the side and height y.

const slot = (a, r, t, y) => [r * Math.cos(a) - t * Math.sin(a), y, r * Math.sin(a) + t * Math.cos(a)];

// Under the deck, three Earthview galleries (an invented name) hang in rings. They have windows on both faces
// and warm light round the inner foot, which faces a rider arriving up the tether. Twenty-four keel girders,
// deepest at the hub, cross them and end past the rim in lamps and beacons. Tanks, radiators, service pods and
// antenna masts hang in the bays between.

const GALLERIES = [[335, 385, -60], [425, 470, -54], [512, 552, -48]];

function underside(m) {
  for (const [r0, r1, y] of GALLERIES) {
    arc(m, r0, r1, y, -29, 0, TAU, 'band', 'keel');
    trim(m, r0, y + .6, y + 2.2, 0, TAU, 'warm');
  }
  for (let k = 0; k < 24; k++) {
    const deg = k * 15 + 7.5, a = deg * D;
    fin(m, [[245, -100], [640, -60], [640, -29], [318, -29]], 12, a);
    box(m, 1.5, 6, 5, ...polar(deg, 641, -46), 'lamp', -a);
    m.tips.push([...polar(deg, 643, -63), 2]);
  }

  // The bays between girders, in three bands between and beyond the galleries. Freefall and NBN's dishes take
  // some of them.

  for (let k = 0; k < 24; k++) for (const [r, span] of [[405, 36], [491, 38], [576, 44]]) {
    const deg = k * 15, a = deg * D;
    if ((r === 491 && (deg === 15 || deg === 30)) || (r === 576 && deg >= 105 && deg <= 255)) continue;
    const pick = rand();
    if (pick < .3) {
      for (const t of [-11, 11]) {
        m.put('plain', tri(new THREE.CapsuleGeometry(7, 26, 3, 10).rotateX(Math.PI / 2).rotateY(-a).translate(...slot(a, r + t, 0, -44)), 'plain'));
        for (const s of [-10, 10]) box(m, 2, 9, 2, ...slot(a, r + t, s, -33), 'keel', -a);
        box(m, 3, 1.6, 3, ...slot(a, r + t, 0, -51.4), 'warm', -a);
      }
    } else if (pick < .55) {
      for (const t of [-12, 0, 12]) {
        box(m, span * .8, 23, 1.6, ...slot(a, r, t, -41.4), 'dark', -a);
        box(m, span * .8 + .4, 1.6, 2, ...slot(a, r, t, -52.7), 'warm', -a);
      }
    } else if (pick < .78) {
      box(m, 16, 12, 20, ...slot(a, r, 0, -42), 'hull', -a);
      box(m, 4, 7, 4, ...slot(a, r, 0, -33), 'keel', -a);
      box(m, 6, 1.6, 6, ...slot(a, r, 0, -48.6), 'lamp', -a);
    } else {
      for (const [t, len] of [[-6, 28 + rand() * 14], [0, 40 + rand() * 18], [6, 24 + rand() * 12]]) {
        box(m, 1.8, len, 1.8, ...slot(a, r, t, -29.5 - len / 2), 'dark', -a);
        m.tips.push([...slot(a, r, t, -31.4 - len), 1.2]);
      }
      box(m, 10, 3, 16, ...slot(a, r, 0, -31), 'keel', -a);
    }
  }
}

// The Vista Hotel has keel plates, two ribbon-windowed bands of rooms and keel pilasters round its face. An
// Earthview lounge (an invented name) hangs under it between keel ribs, where a rider looks first on arrival.

function vista(m) {
  arc(m, 90, 230, -800, -740, 0, TAU, 'keel', 'plain', 'keel');
  floors(m, 90, 230, -800, -740);
  for (const [y0, y1] of [[-791, -774], [-771, -753]]) arc(m, 225, 231.2, y0, y1, 0, TAU, 'band', 'band');
  trim(m, 230, -743, -740); trim(m, 230, -800, -797, 0, TAU, 'dim');
  arc(m, 186, 220, -813, -799, 0, TAU, 'band', 'keel');
  m.tips = [];
  for (let k = 0; k < 24; k++) {
    const deg = k * 15 + 7.5, a = deg * D;
    radial(m, a, 229, 233, -770, 3, 58, 'keel');
    if (k % 3) continue;
    fin(m, [[92, -814], [238, -806], [238, -799], [92, -799]], 5, a);
    box(m, 1.5, 3, 3, ...polar(deg, 239, -803), 'warm', -a);
    m.tips.push([...polar(deg, 236, -808.5), 1.4]);
  }
}

// A pylon in keel plates with five ribbon-windowed office bands, lit at its crown, with heavy stays to the rim
// strung with lamps.

function pylon(m, deg) {
  radial(m, deg * D, 75, 250, 180, 60, 360, 'keel');
  for (const y of [56, 120, 184, 248, 312]) radial(m, deg * D, 73.5, 251.2, y, 61.6, 18, 'band');
  radial(m, deg * D, 250, 252, 180, 4, 330, 'dim');
  for (const t of [-28, 28]) box(m, 6, 4, 4.6, ...slot(deg * D, 248, t, 357.4), 'lamp', -deg * D);
  for (const s of [-28, 28]) {
    const p = polar(deg, 245, 345), q = polar(deg + s, 620, 26);
    rod(m, p, q, 3);
    beads(m, [p[0], p[1] + 3.1, p[2]], [q[0], q[1] + 3.1, q[2]], 30, 2, 'warm');
  }
}

// A brace runs from the trunk up under the hub's second tier. Keel plates wrap a ribbon-windowed core, and a
// lamp row runs along its outer edge.

function brace(m, deg) {
  const a = deg * D;
  fin(m, [[86, -520], [122, -520], [172, -150], [86, -150]], 36, a);
  fin(m, [[86, -500], [112, -500], [153, -200], [86, -200]], 37.6, a, 'band');
  beads(m, polar(deg, 125, -505), polar(deg, 171.6, -160), 26, 2.4, 'warm');
  for (const t of [-15, 15]) m.tips.push([...slot(a, 120, t, -523), 1.6]);
}

// The Ops hub steps out in six tiers toward the deck. Each tier has ribbon windows, every other one a lit foot,
// and keel brackets carry each ledge.

function hub(m) {
  const Y = [-180, -155, -130, -105, -80, -55, -29], R = Y.slice(1).map(y => 110 + 1.4 * (Math.min(y, -30) + 180));
  for (let i = 0; i < 6; i++) {
    arc(m, 0, R[i], Y[i], Y[i + 1] + (i < 5 ? 1 : 0), 0, TAU, 'band', 'keel');
    if (i % 2) trim(m, R[i], Y[i] + .6, Y[i] + 2.2);
    if (i) for (let k = 0; k < 12; k++) fin(m, [[R[i - 1] - 2, Y[i] + 1], [R[i] - 3, Y[i] + 1], [R[i - 1] - 2, Y[i] - 16]], 5, (k * 30 + 15 * (i % 2)) * D);
  }
}

// Lift shafts run up the trunk and the core, each with two cyan rails and keel fins between them. Cars ride
// the rails, and midway() moves them.

function lifts(m) {
  m.cars = [];
  const shaft = (deg, r, y0, y1, n) => {
    const a = deg * D;
    for (const t of [-5, 5]) box(m, 1.6, y1 - y0 + 8, 1.6, ...slot(a, r + .8, t, (y0 + y1) / 2), 'dim', -a);
    for (let i = 0; i < n; i++) m.cars.push({ a, r: r + 4, y0, y1, period: 34 + rand() * 20, phase: i / n + rand() * .2 });
  };
  for (const deg of [0, 60, 120, 180, 240, 300]) {
    shaft(deg, 90, -730, -190, 2);
    radial(m, (deg + 30) * D, 88, 95, -540, 3, 690, 'keel');
  }
  for (const deg of [0, 120, 240]) {
    shaft(deg, 75, 10, 350, 2);
    shaft(deg, 75, 418, 610, 1);
  }
}

// Lit ring streets run between the rows of blocks on the deck, parks glow round their trees, and lamp rings
// circle the open plazas. Blocks get setbacks, roof lamps, beacons on the tallest and big signs. Signs in the
// commercial half are pink and go in the spire's module, which has the pink accent. Elsewhere they are amber,
// cyan or green.

const PARKS = [[80, 420, 32], [170, 440, 34], [285, 420, 36], [320, 250, 30], [225, 300, 28], [30, 300, 30]];
const PLAZAS = [[0, 215, 116], [150, 205, 27], [48, 440, 50], [-48, 440, 66]];

function ground(m, pink, blocks) {
  for (const r of [168, 204, 240, 276, 348, 384, 420, 456, 492, 564]) disc(m, r - 1.2, r + 1.2, .7, true, 'street');
  for (const [deg, r, R] of PARKS) {
    const [x, , z] = polar(deg, r, 0);
    m.put('lawn', new THREE.CylinderGeometry(R, R, .6, 40).translate(x, -.1, z));
    disc(m, R * .55 - 1, R * .55 + 1, .7, true, 'street', x, z);
    for (const t of [0, 90]) box(m, R * 2 - 2, .1, 2, x, .9, z, 'street', (deg + t) * D);
    m.put('glass', new THREE.CylinderGeometry(6, 6, .8, 24).translate(x, .1, z));
    for (let i = 0; i < 14; i++) {
      const q = (i % 2 ? .78 : .32) * R + rand() * 3, b = i / 14 * TAU + rand() * .3, s = 2.6 + rand() * 2;
      m.put('green', new THREE.IcosahedronGeometry(s, 0).scale(1, 1.3, 1).translate(x + q * Math.cos(b), s * 1.3 + .4, z + q * Math.sin(b)));
    }
  }
  for (const [deg, r, R] of PLAZAS) {
    const [x, , z] = polar(deg, r, 0);
    disc(m, R - 1.5, R + 1.5, .85, true, 'street', x, z);
    for (let i = 0, n = Math.round(TAU * R / 16); i < n; i++) {
      const b = i / n * TAU, px = x + (R + 3) * Math.cos(b), pz = z + (R + 3) * Math.sin(b);
      box(m, .8, 7, .8, px, 3.5, pz, 'dark'); box(m, 1.6, 1.6, 1.6, px, 7.6, pz, 'warm');
    }
  }
  const [gx, , gz] = pink.group.position.toArray();
  for (const [x, z, deg, w, d, h] of blocks) {
    const a = deg * D, sa = ((deg + 180) % 360) - 180;
    let top = h;
    if (h > 30 && rand() < .65) {
      const h2 = h * (.25 + rand() * .3);
      box(m, w * .6, h2 + .5, d * .6, x, h + h2 / 2 - .25, z, 'hull', -a);
      top = h + h2;
    }
    if (top > 62) m.tips.push([x, top + 1.6, z, 1.2]);
    else if (rand() < .15) box(m, 3, 1.6, 3, x, top + .6, z, 'warm', -a);
    if (h > 22 && rand() < .25) {
      const hs = Math.min(h * .45, 22), ws = d * .55, y = Math.min(h * .6, h - 2 - hs / 2), [sx, , sz] = slot(a, Math.hypot(x, z) + w / 2 + 1, 0, 0);
      if (Math.abs(sa) < 100) box(pink, 1.6, hs, ws, sx - gx, y, sz - gz, 'neon', -a);
      else box(m, 1.6, hs, ws, sx, y, sz, ['neon', 'warm', 'warm', 'green'][rand() * 4 | 0], -a);
    }
  }
}

function platform(M, P, K) {
  const RD = 600;
  const frame = M('frame');

  // The spine runs between the dock bays' roofs, stopping 0.5 m inside them.

  box(frame, 40, 1631, 10, 0, -140, 0, 'dark');

  // The deck: a disc thirty meters thick, the station's ground, with a rim of buildings, ring roads and lanes.

  arc(frame, 75, RD, -30, 0, 0, TAU, 'plain', 'keel', 'dark');
  arc(frame, RD, RD + 34, -44, 26, 0, TAU, 'hull', 'plain', 'keel'); trim(frame, RD + 34, 21, 24, 0, TAU, 'dim'); trim(frame, RD + 34, -41, -38, 0, TAU, 'dim');
  for (const r of [300, 520]) trim(frame, r, 0, .5, 0, TAU, 'dim');
  const LANES = [0, 60, 120, 180, 240, 300];
  for (const a of LANES) radial(frame, a * D, 250, RD, .25, 3, .5, 'dim');
  frame.tips = [];
  underside(frame);

  // Three pylons carry a collar round the upper core, with stays out to the rim. Three braces run from the
  // trunk up to the hub.

  for (const a of [60, 180, 300]) pylon(frame, a);
  arc(frame, 75, 270, 360, 410); trim(frame, 270, 403, 406);
  for (let k = 0; k < 12; k++) frame.tips.push([...polar(k * 30 + 15, 271, 412), 1.6]);
  for (const a of [30, 150, 270]) brace(frame, a);

  // The trunk below and the core above hold the Transfer Concourse. The hub under the deck holds Ops.

  const tm = M('Transfer Concourse');
  arc(tm, 20, 90, -900, -180); floors(tm, 22, 88, -900, -180, 0, TAU, 15);
  arc(tm, 20, 75, 0, 620); floors(tm, 22, 73, 0, 620, 0, TAU, 15);
  for (let y = -860; y < 600; y += 120) if (y < -200 || y > 20) trim(tm, y < 0 ? 90 : 75, y, y + 3, 0, TAU, 'white');
  lifts(tm);

  const hm = M('Operations Center');
  hub(hm);
  hm.interior = true;
  for (let y = -166; y < -40; y += 14) {
    if (Math.abs(y + 100) < 32) continue;
    const r = 104 + 210 * (y + 180) / 150;
    hm.put('deck', new THREE.CylinderGeometry(r, r, .8, 48).translate(0, y, 0));
    for (let i = 0; i < 12; i++) if (rand() < .55) { const a = i * TAU / 12 + rand() * .3, q = 30 + rand() * (r - 45); room(hm, 9, 7, 6, q * Math.cos(a), y + 4.4, q * Math.sin(a), -a); }
  }
  ball(hm, 28, 0, -100, 175, 'plain');
  hm.put('neon', new THREE.TorusGeometry(28.4, .7, 6, 48).rotateX(Math.PI / 2).translate(0, -100, 175));
  hm.put('deck', new THREE.CylinderGeometry(25, 25, .8, 40).translate(0, -108, 175));
  for (let k = 0; k < 10; k++) { const a = k * TAU / 10; room(hm, 6, 3, 2, 17 * Math.cos(a), -106, 175 + 17 * Math.sin(a), -a); }
  room(hm, 8, 8, 8, 0, -100, 175);

  const dn = M('Midway Station Down'); down(dn, -900);
  const upm = M('Midway Station Up'); down(upm, 620, true);
  for (const x of [-12, 12]) box(upm, 1, 1600, 1, x, 1542, 5.5, 'neon');

  // Below the deck: Exosphere a third of the way up, the Vista round the trunk near Down, Freefall under the rim.

  const em = M('Exosphere Luxury Condominiums'); exosphere(em); at(em, -30 * D, -430, 150);
  radial(frame, -30 * D, 88, 105, -430, 12, 10, 'plain');
  const vm = M('Vista Hotel'); vista(vm);
  const fm = M('Freefall'); freefall(fm); fm.group.position.set(...polar(20, 490, -126));
  cyl(frame, 7, 7, -92, -29, 'keel', ...[polar(20, 490, 0)[0], polar(20, 490, 0)[2]]);

  // On the deck, the commercial half: the Orbital near the hub, Casino Grande on its partial ring between the
  // Carlisle complex and the Gonzalez spire.

  const om = M('The Orbital Luxury Hotel and Resort'); orbitalDome(om); om.group.position.set(...polar(0, 215, 0));
  const cm = M('Casino Grande'); casino(cm, 360, 450, 40, -28 * D, 28 * D);
  const dc = M('Derek Carlisle Residential Complex'); carlisle(dc); at(dc, -48 * D, 85, 440);
  const gs = M('T. M. Gonzalez Mercantile Spire'); spireUp(gs, 430); gs.group.position.set(...polar(48, 440, 0));

  // NBN's half: its tower with the geodesic lobby at its foot, a dish farm on the deck, more dishes under the rim.

  const lobby = M('NBN Branch Office'); nbnLobby(lobby); at(lobby, 150 * D, 12, 205);
  const hq = M('NBN tower'); box(hq, 100, 110, 80, 0, 55, 0); boxFloors(hq, 100, 110, 80, 0, 55, 0, 10); outline(hq, 100, 80, 0, 110.4, 0);
  at(hq, 150 * D, 0, 310); lobby.parts.push(hq);
  const nb = M('NBN broadcast arrays'), farm = [], under = [];
  for (const [a0, a1] of [[192, 262], [98, 132]]) for (let r = 400; r < 580; r += 62) for (let a = a0; a <= a1; a += 3400 / r) {
    const [x, , z] = polar(a + (rand() - .5) * 3, r + (rand() - .5) * 14, 0), s = 2 + rand() * 1.4;
    farm.push([x, 10 + s * 5, z, s]); box(nb, 8, 10 + s * 4, 8, x, (10 + s * 4) / 2, z, 'dark');
  }
  for (let a = 105; a <= 255; a += 10) { const [x, , z] = polar(a, 560, 0); under.push([x, -92, z, 2.2]); box(frame, 3, 60, 3, x, -59, z, 'keel'); }
  dishes(nb, farm, K.dishMat, (x, y, z) => [x * 1.4, y + 300, z * 1.4]);
  dishes(nb, under, K.dishMat);
  nb.tips = [];
  for (let k = 0; k < 14; k++) {
    const [x, , z] = polar(200 + k * 4.5, 590 - (k % 3) * 40, 0), h = 50 + (k % 4) * 22;
    box(nb, 3, h, 3, x, h / 2, z, 'dark'); nb.tips.push([x, h + 2, z]);
  }

  // The spaceport: berths round the rim, each with a spaxi.

  const sp = M('Spaceport');
  for (let k = 0; k < 16; k++) {
    const a = (k * 22.5 + 11.25) * D;
    radial(sp, a, RD + 34, RD + 118, 6, 18, 10, 'plain'); radial(sp, a, RD + 116, RD + 119, 6, 19, 11, 'dim');
    sp.put('plain', new THREE.CapsuleGeometry(3, 7, 4, 8).rotateZ(Math.PI / 2).rotateY(-a).translate((RD + 96) * Math.cos(a), 17, (RD + 96) * Math.sin(a)));

    // Edge lamps lead in to each berth, with a beacon at its end.

    for (let r = RD + 44; r < RD + 114; r += 17) for (const t of [-8, 8]) box(sp, 1.6, 1.6, 1.6, ...slot(a, r, t, 11.6), 'warm', -a);
    frame.tips.push([...polar(a / D, RD + 121, 6), 2]);
  }

  // The rest of the deck fills with blocks, taller toward the hub, with gaps for plazas.

  const keep = [[...polar(0, 215, 0), 125], [...polar(-48, 440, 0), 70], [...polar(48, 440, 0), 55], [...polar(150, 310, 0), 85], [...polar(150, 205, 0), 30],
    ...PARKS.map(([a, r, R]) => [...polar(a, r, 0), R + 10])];
  const zone = (a, r) => (a > -33 && a < 33 && r > 345 && r < 465) || (a > 186 && a < 268 && r > 380) || (a > 92 && a < 138 && r > 380);
  const blocks = [];
  for (let r = 150; r < 585; r += 36) {
    const n = Math.floor(TAU * r / 40);
    for (let i = 0; i < n; i++) {
      const a = (i + rand() * .3) / n * 360, rr = r + (rand() - .5) * 8, sa = ((a + 180) % 360) - 180;
      const [x, , z] = polar(a, rr, 0);
      if (rand() < .22 || zone(sa, rr) || zone(a, rr) || Math.abs(rr - 300) < 13 || Math.abs(rr - 520) < 13) continue;
      if (LANES.some(l => Math.abs(((a - l + 540) % 360) - 180) * D * rr < (rr < 265 ? 42 : 14))) continue;
      if (keep.some(([kx, , kz, kr]) => Math.hypot(x - kx, z - kz) < kr)) continue;
      const w = 16 + rand() * 14, d = 16 + rand() * 12, h = (8 + rand() ** 2 * 60) * (1.7 - rr / 600);
      box(frame, w, h, d, x, h / 2, z, 'hull', -a * D);
      if (rand() < .25) outline(frame, w, d, x, h + .4, z, 'dim', -a * D);
      blocks.push([x, z, a, w, d, h]);
    }
  }
  ground(frame, gs, blocks);

  P('Midway Station Down', dn, [0, -1040, 0], 'Every beanpod from Earth stops here: arrival zones, maintenance bays, security screening.', 1);
  P('Midway Station Up', upm, [0, 760, 0], 'The Castle end. Slingshot pods for Luna and Mars leave from here.', 1);
  P('Transfer Concourse', tm, [0, -520, 0], CONCOURSE, 2, 'in');
  P('Operations Center', hm, [0, -100, 175], OPS, 1, 'in');
  P('NBN Branch Office', lobby, [0, 20, 0], LOBBY, 1, 'open');
  P('NBN broadcast arrays', nb, polar(228, 480, 70), 'Dishes and towers that talk to every inhabited corner of the solar system.', 2);
  P('Vista Hotel', vm, polar(-60, 232, -736), 'The largest mid-range hotel, close to Down, with views of Earth.', 1);
  P('Freefall', fm, [0, -40, 0], FREEFALL, 2, 'open');
  P('The Orbital Luxury Hotel and Resort', om, [0, 60, 0], 'The five-star choice for layovers, with tranquility chambers.', 1);
  P('Exosphere Luxury Condominiums', em, [0, 60, 0], 'Homes for the super-wealthy and NBN talent, about a third of the way up.', 1);
  P('Casino Grande', cm, polar(0, 450, 84), CASINO, 1, 'open');
  P('Derek Carlisle Residential Complex', dc, [0, 92, 0], 'Housing at one end of the casino ring.', 2);
  P('T. M. Gonzalez Mercantile Spire', gs, [0, 440, 0], 'Shops and trade at the other end of the casino ring.', 2);
  P('Spaceport', sp, polar(270, 700, 30), 'Shuttles to the other stations in geosynchronous orbit.', 2);
  return {
    dockY: -900 - DOCK_V, mouth: -900 - 122, under: -40,

    // Home looks at the station's middle from the south-southwest, its lit side, far enough to take it whole.

    home: { az: 2, pol: 1.22, py: -140, dist: 3000 },

    // Berths are a docked climber's height. A climber at hatch is lifted out of sight above the bay's roof. dir
    // points from the bay along the tether, away from the station.

    berths: { down: { berth: -900 - DOCK_V, hatch: -920, dir: -1 }, up: { berth: 620 + UP_V, hatch: 668, dir: 1 } },
  };
}

// ---------- the station ----------

// Material keys a module can fill. Solid keys get a section twin, so a cut shows a face; glows do not.
//   hull: plates with lit windows. band: darker plates with ribbon windows. plain: bare plates. keel: dark plates
//   with marker lights, for undersides and frames. dark: unlit structure. deck: floors. room: lit rooms.
//   glass, green, neon (the module's accent), dim (accent, faint), white, warm (amber), lamp (floodlight), red.
//   street: faint amber for lit paving. lawn: dark grass with a faint green glow.

const GLOWS = ['neon', 'white', 'dim', 'glass', 'green', 'warm', 'lamp', 'red', 'street'];

export function midway() {
  seed = 1;
  const win = windows(), plate = plates(), ribbon = ribbons(), marks = markers();
  seed = 1;
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .25, ...o });
  const glow = (color, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });
  const ACCENT = { 'Casino Grande': 0xff4fb4, 'Derek Carlisle Residential Complex': 0xff4fb4, 'T. M. Gonzalez Mercantile Spire': 0xff4fb4,
    'The Orbital Luxury Hotel and Resort': 0xffc45f, 'Exosphere Luxury Condominiums': 0x7dff6a, 'NBN Branch Office': 0xffb43f, 'NBN broadcast arrays': 0xffb43f };
  const dishMat = std(0xdfe6ee, { roughness: .35 }), tipMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3a2a).multiplyScalar(5) });

  const group = new THREE.Group(), modules = [], places = [], lifts = [], car = new THREE.Object3D();
  const M = name => {
    const m = mod(name);
    m.parts = [];
    m.accent = ACCENT[name] ?? (name.startsWith('NBN') ? 0xffb43f : 0x7ff3ff);
    modules.push(m); group.add(m.group);
    return m;
  };
  // flag 'open': the landmark opens as the camera comes close. 'in': it also sits inside, so its label shows only then.

  const P = (name, m, at, text, pri, flag = '') => places.push({ name, m, local: new THREE.Vector3(...at), text, pri, inside: flag === 'in', open: !!flag });
  const plan = platform(M, P, { dishMat });

  // Materials and meshes per module, with a section twin for each solid mesh.

  for (const m of modules) {
    m.mats = {
      hull: std(0x9aa4b0, { map: plate, emissive: 0xffffff, emissiveMap: win, emissiveIntensity: 2 }),
      plain: std(0x87919c, { map: plate }),
      dark: std(0x2b323b, { roughness: .8 }),
      deck: std(0x3a4552, { emissive: 0x0e1c2a }),
      keel: std(0x363c44, { map: plate, roughness: .55, metalness: .45, emissive: 0xffffff, emissiveMap: marks, emissiveIntensity: 2.5 }),
      band: std(0x48505a, { map: plate, emissive: 0xffffff, emissiveMap: ribbon, emissiveIntensity: 2.2 }),
      room: new THREE.MeshBasicMaterial({ vertexColors: true }),
      glass: glow(0x6fb6ff, .9),
      green: glow(0x7dff6a, 2.5),
      neon: glow(m.accent, 4), white: glow(0xffffff, 3), dim: glow(m.accent, 1.3),
      warm: glow(0xffa860, 3.2), lamp: glow(0xfff1d6, 2.6), red: glow(0xff3a2a, 3),
      street: glow(0xffb070, 1.15), lawn: std(0x1a2e1c, { emissive: 0x2e8a3c, emissiveIntensity: .55, roughness: .9 }),
    };
    m.section = new THREE.MeshBasicMaterial({ color: 0x3c5770, side: THREE.BackSide });
    m.sections = new THREE.Group();
    m.sections.visible = false;
    for (const [k, list] of Object.entries(m.bins)) {
      const g = mergeGeometries(list), mesh = new THREE.Mesh(g, m.mats[k]);
      if (k === 'room' || k === 'deck') mesh.visible = false;
      (k === 'room' || k === 'deck' ? (m.inner ??= []) : []).push(mesh);
      m.group.add(mesh);
      if (!GLOWS.includes(k) && k !== 'room' && k !== 'deck') m.sections.add(new THREE.Mesh(g, m.section));
    }
    m.group.add(m.sections);
    m.clip = [...Object.values(m.mats), m.section, ...(m.edge ? [m.edge] : [])];
    if (m.tips) {
      const tips = new THREE.InstancedMesh(new THREE.SphereGeometry(1.6, 6, 4), tipMat, m.tips.length), o = new THREE.Object3D();
      m.tips.forEach(([x, y, z, s = 1], i) => { o.position.set(x, y, z); o.scale.setScalar(s); o.updateMatrix(); tips.setMatrixAt(i, o.matrix); });
      m.group.add(tips);
    }

    // Lift cars, one instanced mesh per module. They clip with it when it opens.

    if (m.cars) {
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff1d6).multiplyScalar(3.4) });
      const cars = new THREE.InstancedMesh(new THREE.BoxGeometry(6, 9, 8), mat, m.cars.length);
      cars.frustumCulled = false;
      m.group.add(cars); m.clip.push(mat);
      lifts.push([cars, m.cars]);
    }
  }
  for (const m of modules) for (const p of m.parts) m.clip.push(...p.clip);
  group.updateMatrixWorld(true);
  for (const p of places) p.at = p.m.group.localToWorld(p.local.clone());
  for (const p of places) if (p.open) p.box = new THREE.Box3().setFromObject(p.m.group).expandByScalar(60);

  // ---------- neighbors a kilometer or two out ----------
  // Their names come from the book. Shapes, sizes and places are invented, close enough to show and click.

  const hood = new THREE.Group(), spin = [];
  group.add(hood);
  const hm = {
    hull: std(0x9aa4b0, { map: plate, emissive: 0xffffff, emissiveMap: win, emissiveIntensity: 2 }),
    plain: std(0x87919c, { map: plate }), dark: std(0x2b323b, { roughness: .8 }), glass: glow(0x6fb6ff, 1.4),
  };

  const hilton = new THREE.Group();
  hilton.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), hm.hull));
  for (let k = 0; k < 5; k++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 110, 24), hm.hull);
    c.position.setFromSphericalCoords(100, .5 + k * .5, k * 1.3); c.lookAt(0, 0, 0); c.rotateX(Math.PI / 2);
    hilton.add(c);
  }
  hilton.add(new THREE.Mesh(new THREE.TorusGeometry(56, 1.6, 6, 64), glow(0xff4fb4, 4)));
  hilton.position.set(1500, -450, -1250);

  const sheer = new THREE.Group();
  sheer.add(new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 120, 32), hm.hull));
  for (const y of [-60.5, 60.5]) { const c = new THREE.Mesh(new THREE.CircleGeometry(23, 32), hm.glass); c.position.y = y; c.rotation.x = y > 0 ? -Math.PI / 2 : Math.PI / 2; sheer.add(c); }
  sheer.rotation.z = Math.PI / 2; sheer.position.set(-1750, 250, -1300);
  spin.push([sheer, 'y', 1.2]);

  const platforms = [[-2150, -650, 900], [1900, 560, 1550]].map(([x, y, z]) => {
    const p = new THREE.Group();
    p.add(new THREE.Mesh(new THREE.BoxGeometry(260, 12, 12), hm.dark));
    for (let k = 0; k < 8; k++) {
      const t = new THREE.Mesh(new THREE.BoxGeometry(2, 50, 2), hm.dark); t.position.set(-110 + k * 32, 26, 0); p.add(t);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(3, 8, 6), tipMat); tip.position.set(-110 + k * 32, 52, 0); p.add(tip);
      const d = new THREE.Mesh(new THREE.SphereGeometry(12, 18, 6, 0, TAU, 0, .95).rotateX(Math.PI), dishMat); d.position.set(-110 + k * 32, -18, 0); p.add(d);
    }
    p.position.set(x, y, z); p.rotation.y = x * .001;
    return p;
  });

  const wheels = [[2150, 150, -1450, 200], [-2250, -350, -450, 150]].map(([x, y, z, r]) => {
    const w = new THREE.Group();
    w.add(new THREE.Mesh(new THREE.TorusGeometry(r, r * .1, 16, 96), hm.hull));
    w.add(new THREE.Mesh(new THREE.CylinderGeometry(r * .09, r * .09, r * .4, 16).rotateX(Math.PI / 2), hm.plain));
    for (let k = 0; k < 6; k++) {
      const a = k * TAU / 6, s = new THREE.Mesh(new THREE.BoxGeometry(6, r * .9, 6), hm.dark);
      s.position.set(r / 2 * Math.cos(a), r / 2 * Math.sin(a), 0); s.rotation.z = a + Math.PI / 2; w.add(s);
    }
    w.position.set(x, y, z); w.rotation.set(.4, x * .0002, 0);
    spin.push([w, 'z', .09]);
    return w;
  });
  hood.add(hilton, sheer, ...platforms, ...wheels);

  // ---------- shuttles ----------
  // Spaxies leave the spaceport's sixteen berths for the satellites and for stations far along the belt. Each
  // waits at its berth, flies out, waits and flies back. A light at its nose keeps a far one visible as a moving
  // point. Destinations past the satellites are invented.

  const SATS = [[hilton, 90], [sheer, 80], ...platforms.map(p => [p, 150]), ...wheels.map(w => [w, 260])];
  const shuttles = Array.from({ length: 30 }, (_, k) => {
    const a = ((k % 16) * 22.5 + 11.25) * D, from = new THREE.Vector3(740 * Math.cos(a), 30, 740 * Math.sin(a)), to = new THREE.Vector3();
    if (k < 12) {
      const [o, r] = SATS[k % SATS.length];
      to.copy(o.position).add(from.clone().sub(o.position).setLength(r));
    } else {
      const b = a + (rand() - .5) * 1.6, d = 9000 + rand() * 22000;
      to.set(d * Math.cos(b), d * (rand() - .5) * .25, d * Math.sin(b));
    }
    return { from, to, t0: rand() * 400, period: k < 12 ? 70 + rand() * 40 : 150 + rand() * 90, warm: rand() < .4 };
  });
  const SN = shuttles.length, capsule = new THREE.CapsuleGeometry(3, 8, 4, 8).rotateZ(Math.PI / 2);
  const hulls = new THREE.InstancedMesh(capsule, hm.plain, SN), lightPos = new Float32Array(SN * 3), lightCol = new Float32Array(SN * 3);
  const lightGeo = new THREE.BufferGeometry();
  lightGeo.setAttribute('position', new THREE.BufferAttribute(lightPos, 3));
  lightGeo.setAttribute('color', new THREE.BufferAttribute(lightCol, 3));
  const dot = document.createElement('canvas'); dot.width = dot.height = 32;
  const dg = dot.getContext('2d'), rg = dg.createRadialGradient(16, 16, 0, 16, 16, 16);
  rg.addColorStop(0, '#fff'); rg.addColorStop(.3, 'rgba(255,255,255,.7)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  dg.fillStyle = rg; dg.fillRect(0, 0, 32, 32);
  const lights = new THREE.Points(lightGeo, new THREE.PointsMaterial({ size: 5, sizeAttenuation: false, vertexColors: true, map: new THREE.CanvasTexture(dot),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  for (const o of [hulls, lights]) { o.frustumCulled = false; hood.add(o); }
  const ship = new THREE.Object3D(), dir = new THREE.Vector3(), ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

  // ---------- climber traffic ----------
  // Climbers run the tether into and out of both bays, as at the Root: up climbers on the +z face, down climbers
  // on the -z face. Into a bay, a climber brakes over APPROACH seconds, waits at its berth, and is lifted through
  // the bay's roof into the station, out of sight. Out of a bay, the same runs backwards. Two climbers share each
  // lane, PERIOD apart. While the ride's own pod holds Station Down's up berth, that lane is held, and climbers
  // that set out before it lets go stay hidden.

  const CL = climber(THREE, { WARM: [1.7, 1.25, .8], WHITE: [2.4, 2.4, 2.6], CYAN: [.35, 1.4, 2.2], GREEN: [.3, 2.2, .7] });
  const LANES = [
    { face: 1, inbound: true, ...plan.berths.down, t0: 0 }, { face: -1, inbound: false, ...plan.berths.down, t0: 10 },
    { face: 1, inbound: false, ...plan.berths.up, t0: 5 }, { face: -1, inbound: true, ...plan.berths.up, t0: 15 },
  ];
  const APPROACH = 22, WAIT = 8, LIFT = 5, PERIOD = 40, RUN = 7000, CN = LANES.length * 2;
  const climbBody = new THREE.InstancedMesh(CL.body, std(0x2a313e, { metalness: .7, roughness: .42, flatShading: true }), CN);
  const climbLit = new THREE.InstancedMesh(CL.lit, new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color().setScalar(1.6) }), CN);
  for (const o of [climbBody, climbLit]) { o.frustumCulled = false; group.add(o); }
  const cq = new THREE.Quaternion(), cp = new THREE.Vector3(), cs = new THREE.Vector3(), cm = new THREE.Matrix4(), UP_AXIS = new THREE.Vector3(0, 1, 0);
  let held = false, resumed = -Infinity;

  // Where climber k of a lane is at time t, or null while it is out of sight.

  function climberAt(lane, k, t) {
    const t0 = lane.t0 + k * PERIOD / 2, s = ((t - t0) % PERIOD + PERIOD) % PERIOD, run = lane.dir * RUN;
    if (lane === LANES[0] && (held || t - s < resumed)) return null;
    const u = lane.inbound ? s : APPROACH + WAIT + LIFT - s;
    if (u < 0 || u > APPROACH + WAIT + LIFT) return null;
    if (u < APPROACH) return lane.berth + run * (1 - u / APPROACH) ** 3;
    if (u < APPROACH + WAIT) return lane.berth;
    return lane.berth + (lane.hatch - lane.berth) * ease((u - APPROACH - WAIT) / LIFT);
  }

  places.push(
    { name: 'Honeymoon Hilton', at: hilton.position.clone().add(new THREE.Vector3(0, 90, 0)), text: 'A zero-G hotel satellite a few kilometers out, reached by free spaxi.', pri: 1 },
    { name: 'Sheer Heaven', at: sheer.position.clone().add(new THREE.Vector3(0, 60, 0)), text: 'A small dining satellite that spins for half a g.', pri: 1 },
    { name: 'NBN platform', at: platforms[0].position.clone().add(new THREE.Vector3(0, 80, 0)), text: 'An antenna platform that talks to the whole solar system.', pri: 1 },
    { name: 'Spin habitat', at: wheels[0].position.clone().add(new THREE.Vector3(0, 260, 0)), text: 'Spin gravity, a quarter g. One of several, a few kilometers out.', pri: 1 },
  );

  return {
    group, places, modules, dockY: plan.dockY, mouth: plan.mouth, berths: plan.berths, home: plan.home, under: plan.under,
    top: Math.max(...places.map(p => p.at.y)), bottom: Math.min(...places.map(p => p.at.y)),

    // Holds Station Down's up lane while the ride's pod uses its berth. Letting go at time t starts the lane
    // afresh, so the next climber comes up from far below.

    hold(on, t) { if (held && !on) resumed = t; held = on; },
    update(t) {
      for (const [m, axis, w] of spin) m.rotation[axis] = t * w;
      shuttles.forEach((s, i) => {
        const u = ((t + s.t0) % s.period) / s.period, out = u < .5, e = ease(((out ? u : 1 - u) - .08) / .38);
        ship.position.lerpVectors(s.from, s.to, e);
        dir.copy(out ? s.to : s.from).sub(s.from).normalize();
        if (!out) dir.copy(s.from).sub(s.to).normalize();
        ship.lookAt(dir.add(ship.position));
        ship.rotateY(-Math.PI / 2);
        ship.updateMatrix();
        hulls.setMatrixAt(i, ship.matrix);
        lightPos.set([ship.position.x, ship.position.y, ship.position.z], i * 3);
        const on = Math.sin(t * 5 + i * 1.7) > .2 ? 3 : .5;
        lightCol.set(s.warm ? [on, on * .7, on * .4] : [on, on, on], i * 3);
      });
      hulls.instanceMatrix.needsUpdate = lightGeo.attributes.position.needsUpdate = lightGeo.attributes.color.needsUpdate = true;
      LANES.forEach((lane, l) => {
        for (let k = 0; k < 2; k++) {
          const y = climberAt(lane, k, t), i = l * 2 + k;
          cq.setFromAxisAngle(UP_AXIS, lane.face > 0 ? 0 : Math.PI);
          cm.compose(cp.set(0, y ?? 0, 0), cq, cs.setScalar(y == null ? 0 : 1));
          climbBody.setMatrixAt(i, cm); climbLit.setMatrixAt(i, cm);
        }
      });
      climbBody.instanceMatrix.needsUpdate = climbLit.instanceMatrix.needsUpdate = true;

      // Each car waits at both ends of its shaft and eases between them.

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
