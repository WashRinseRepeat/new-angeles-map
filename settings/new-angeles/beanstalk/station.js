// Midway Station. Names and facts come from Shadow of the Beanstalk (p. 198 on). Every shape, size and position
// is invented. Local origin is the station's center on the tether; +y runs up the tether toward the Castle, so
// Earth lies below.
//
// A thick deck round the tether is the station's ground. Landmarks stand on it like city blocks, with pylons
// above it and a trunk below it. Every landmark is its own module with its own materials, so one can be cut
// open on its own.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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

const plates = () => canvasTex(128, 128, g => {
  g.fillStyle = '#b9c0c8'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 40; i++) {
    const v = 150 + rand() * 70 | 0;
    g.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
    g.fillRect(rand() * 128 | 0, rand() * 128 | 0, 8 + rand() * 40 | 0, 8 + rand() * 24 | 0);
  }
  g.strokeStyle = 'rgba(40,50,60,.6)';
  for (let i = 0; i <= 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); }
}, [1 / 16, 1 / 16]);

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

function arc(m, r0, r1, y0, y1, a0 = 0, a1 = TAU, wall = 'hull', cap = 'plain') {
  const full = a1 - a0 >= TAU - 1e-6, seg = Math.max(6, Math.ceil((a1 - a0) * r1 / 12));
  const W = quads(), C = quads(), pt = (r, a, y) => [r * Math.cos(a), y, r * Math.sin(a)];
  for (let i = 0; i < seg; i++) {
    const a = a0 + (a1 - a0) * i / seg, b = a0 + (a1 - a0) * (i + 1) / seg;
    const na = [Math.cos(a), 0, Math.sin(a)], nb = [Math.cos(b), 0, Math.sin(b)], neg = v => v.map(x => -x);
    W.quad([[pt(r1, a, y0), na, [a * r1, y0]], [pt(r1, b, y0), nb, [b * r1, y0]], [pt(r1, b, y1), nb, [b * r1, y1]], [pt(r1, a, y1), na, [a * r1, y1]]]);
    if (r0 > 0) W.quad([[pt(r0, a, y0), neg(na), [a * r0, y0]], [pt(r0, b, y0), neg(nb), [b * r0, y0]], [pt(r0, b, y1), neg(nb), [b * r0, y1]], [pt(r0, a, y1), neg(na), [a * r0, y1]]]);
    for (const [y, n] of [[y1, [0, 1, 0]], [y0, [0, -1, 0]]]) {
      C.quad([pt(r0, a, y), pt(r1, a, y), pt(r1, b, y), pt(r0, b, y)].map(p => [p, n, [p[0], p[2]]]));
    }
  }
  if (!full) for (const [a, s] of [[a0, -1], [a1, 1]]) {
    const n = [-Math.sin(a) * s, 0, Math.cos(a) * s];
    C.quad([pt(r0, a, y0), pt(r1, a, y0), pt(r1, a, y1), pt(r0, a, y1)].map(p => [p, n, [Math.hypot(p[0], p[2]), p[1]]]));
  }
  m.put(wall, W.geo()); m.put(cap, C.geo());
}
// UVs in meters, projected along each face's main axis, so windows keep their size. Faces that look up or down
// sample one dark spot between windows, so roofs and undersides stay plain.

function tri(g) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const [u, v] = ay > ax && ay > az ? [.3, .25] : ax >= az ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)];
    uv[i * 2] = u; uv[i * 2 + 1] = v;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
const box = (m, w, h, d, x, y, z, key = 'hull', ry = 0) => m.put(key, tri(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z)));
const ball = (m, r, x, y, z, key = 'hull', sx = 1, sy = 1) => m.put(key, tri(new THREE.SphereGeometry(r, 40, 20).scale(sx, sy, sx).translate(x, y, z)));
const cyl = (m, r0, r1, y0, y1, key = 'hull', x = 0, z = 0) =>
  m.put(key, tri(new THREE.CylinderGeometry(r1, r0, y1 - y0, Math.max(16, Math.ceil(Math.max(r0, r1) / 3))).translate(x, (y0 + y1) / 2, z)));
const trim = (m, r, y0, y1, a0 = 0, a1 = TAU, key = 'neon') => arc(m, r - .8, r + .8, y0, y1, a0, a1, key, key);
const radial = (m, a, r0, r1, y, w, h, key = 'hull') => {
  const r = (r0 + r1) / 2;
  m.put(key, tri(new THREE.BoxGeometry(r1 - r0, h, w).rotateY(-a).translate(r * Math.cos(a), y, r * Math.sin(a))));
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

function down(m, y, up = false) {
  const s = up ? -1 : 1, Y = v => y - s * v;
  const ys = (a, b) => [Math.min(Y(a), Y(b)), Math.max(Y(a), Y(b))];
  arc(m, 14, 150, ...ys(0, 50)); arc(m, 14, 120, ...ys(50, 95)); arc(m, 14, 80, ...ys(95, 122));
  floors(m, 30, 148, ...ys(0, 50), 0, TAU, 10);
  trim(m, 150, ...ys(24, 27)); trim(m, 120, ...ys(80, 83)); trim(m, 80, ...ys(117, 120));
  for (const z of [-9, 9]) box(m, 16, 1.4, 1.4, 0, Y(123), z + 3.5 * Math.sign(z), 'white');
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

function platform(M, P, K) {
  const RD = 600;
  const frame = M('frame');
  box(frame, 40, 1900, 10, 0, -140, 0, 'dark');

  // The deck: a disc thirty meters thick, the station's ground, with a rim of buildings, ring roads and lanes.

  arc(frame, 75, RD, -30, 0, 0, TAU, 'plain', 'plain');
  arc(frame, RD, RD + 34, -44, 26); trim(frame, RD + 34, 21, 24, 0, TAU, 'dim'); trim(frame, RD + 34, -41, -38, 0, TAU, 'dim');
  for (const r of [300, 520]) trim(frame, r, 0, .5, 0, TAU, 'dim');
  const LANES = [0, 60, 120, 180, 240, 300];
  for (const a of LANES) radial(frame, a * D, 250, RD, .25, 3, .5, 'dim');
  for (let k = 0; k < 24; k++) radial(frame, k * 15 * D + 7.5 * D, 300, RD, -52, 10, 44, 'plain');

  // Three pylons carry a collar round the upper core, with stays out to the rim. Three buttresses brace the
  // trunk below.

  for (const a of [60, 180, 300]) {
    radial(frame, a * D, 75, 250, 180, 60, 360, 'plain');
    radial(frame, a * D, 250, 252, 180, 4, 330, 'dim');
    for (const s of [-28, 28]) rod(frame, polar(a, 245, 345), polar(a + s, RD + 20, 26), 1.8);
  }
  arc(frame, 75, 270, 360, 410); trim(frame, 270, 403, 406);
  for (const a of [30, 150, 270]) {
    radial(frame, a * D, 80, 200, -330, 50, 300, 'plain');
    radial(frame, a * D, 200, 202, -330, 4, 270, 'dim');
  }

  // The trunk below and the core above hold the Transfer Concourse. The hub under the deck holds Ops.

  const tm = M('Transfer Concourse');
  arc(tm, 20, 90, -900, -180); floors(tm, 22, 88, -900, -180, 0, TAU, 15);
  arc(tm, 20, 75, 0, 620); floors(tm, 22, 73, 0, 620, 0, TAU, 15);
  for (let y = -860; y < 600; y += 120) if (y < -200 || y > 20) trim(tm, y < 0 ? 90 : 75, y, y + 3, 0, TAU, 'white');

  const hm = M('Operations Center');
  cyl(hm, 110, 320, -180, -30);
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
  const vm = M('Vista Hotel'); arc(vm, 90, 230, -800, -740); floors(vm, 90, 230, -800, -740); trim(vm, 230, -743, -740); trim(vm, 230, -800, -797);
  const fm = M('Freefall'); freefall(fm); fm.group.position.set(...polar(20, 490, -126));
  cyl(frame, 7, 7, -92, -74, 'plain', ...[polar(20, 490, 0)[0], polar(20, 490, 0)[2]]);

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
  for (let a = 105; a <= 255; a += 10) { const [x, , z] = polar(a, 560, 0); under.push([x, -92, z, 2.2]); }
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
  }

  // The rest of the deck fills with blocks, taller toward the hub, with gaps for plazas.

  const keep = [[...polar(0, 215, 0), 125], [...polar(-48, 440, 0), 70], [...polar(48, 440, 0), 55], [...polar(150, 310, 0), 85], [...polar(150, 205, 0), 30]];
  const zone = (a, r) => (a > -33 && a < 33 && r > 345 && r < 465) || (a > 186 && a < 268 && r > 380) || (a > 92 && a < 138 && r > 380);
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
    }
  }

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
    dockY: -1026, home: { pol: 1.02, py: -90, k: .92 }, under: -40,
  };
}

// ---------- the station ----------

export function midway() {
  seed = 1;
  const win = windows(), plate = plates();
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .25, ...o });
  const glow = (color, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });
  const ACCENT = { 'Casino Grande': 0xff4fb4, 'Derek Carlisle Residential Complex': 0xff4fb4, 'T. M. Gonzalez Mercantile Spire': 0xff4fb4,
    'The Orbital Luxury Hotel and Resort': 0xffc45f, 'Exosphere Luxury Condominiums': 0x7dff6a, 'NBN Branch Office': 0xffb43f, 'NBN broadcast arrays': 0xffb43f };
  const dishMat = std(0xdfe6ee, { roughness: .35 }), tipMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3a2a).multiplyScalar(5) });

  const group = new THREE.Group(), modules = [], places = [];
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
      room: new THREE.MeshBasicMaterial({ vertexColors: true }),
      glass: glow(0x6fb6ff, .9),
      green: glow(0x7dff6a, 2.5),
      neon: glow(m.accent, 4), white: glow(0xffffff, 3), dim: glow(m.accent, 1.3),
    };
    m.section = new THREE.MeshBasicMaterial({ color: 0x3c5770, side: THREE.BackSide });
    m.sections = new THREE.Group();
    m.sections.visible = false;
    for (const [k, list] of Object.entries(m.bins)) {
      const g = mergeGeometries(list), mesh = new THREE.Mesh(g, m.mats[k]);
      if (k === 'room' || k === 'deck') mesh.visible = false;
      (k === 'room' || k === 'deck' ? (m.inner ??= []) : []).push(mesh);
      m.group.add(mesh);
      if (!['neon', 'white', 'dim', 'glass', 'green', 'room', 'deck'].includes(k)) m.sections.add(new THREE.Mesh(g, m.section));
    }
    m.group.add(m.sections);
    m.clip = [...Object.values(m.mats), m.section, ...(m.edge ? [m.edge] : [])];
    if (m.tips) {
      const tips = new THREE.InstancedMesh(new THREE.SphereGeometry(1.6, 8, 6), tipMat, m.tips.length), o = new THREE.Object3D();
      m.tips.forEach(([x, y, z], i) => { o.position.set(x, y, z); o.updateMatrix(); tips.setMatrixAt(i, o.matrix); });
      m.group.add(tips);
    }
  }
  for (const m of modules) for (const p of m.parts) m.clip.push(...p.clip);
  group.updateMatrixWorld(true);
  for (const p of places) p.at = p.m.group.localToWorld(p.local.clone());
  for (const p of places) if (p.open) p.box = new THREE.Box3().setFromObject(p.m.group).expandByScalar(60);

  // ---------- neighbors a few kilometers out ----------

  const hood = new THREE.Group(), spin = [];
  group.add(hood);
  const hm = {
    hull: std(0x9aa4b0, { map: plate, emissive: 0xffffff, emissiveMap: win, emissiveIntensity: 2 }),
    plain: std(0x87919c, { map: plate }), dark: std(0x2b323b, { roughness: .8 }), glass: glow(0x6fb6ff, 1.4),
  };
  const R = 1.15;

  const hilton = new THREE.Group();
  hilton.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), hm.hull));
  for (let k = 0; k < 5; k++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 110, 24), hm.hull);
    c.position.setFromSphericalCoords(100, .5 + k * .5, k * 1.3); c.lookAt(0, 0, 0); c.rotateX(Math.PI / 2);
    hilton.add(c);
  }
  hilton.add(new THREE.Mesh(new THREE.TorusGeometry(56, 1.6, 6, 64), glow(0xff4fb4, 4)));
  hilton.position.set(3200 * R, -500, -2400 * R);

  const sheer = new THREE.Group();
  sheer.add(new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 120, 32), hm.hull));
  for (const y of [-60.5, 60.5]) { const c = new THREE.Mesh(new THREE.CircleGeometry(23, 32), hm.glass); c.position.y = y; c.rotation.x = y > 0 ? -Math.PI / 2 : Math.PI / 2; sheer.add(c); }
  sheer.rotation.z = Math.PI / 2; sheer.position.set(-3400 * R, 300, -3000 * R);
  spin.push([sheer, 'y', 1.2]);

  const platforms = [[-5200 * R, -700, 2000 * R], [4800 * R, 900, 3200 * R]].map(([x, y, z]) => {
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

  const wheels = [[6000 * R, 300, -4200 * R, 200], [-5600 * R, -400, -1200 * R, 150]].map(([x, y, z, r]) => {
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

  // Spaxies on lit lanes from the spaceport ring to the satellites.

  const port = places.find(p => p.name.startsWith('Spaceport')).at;
  const stops = [hilton.position, sheer.position, ...wheels.map(w => w.position), ...platforms.map(p => p.position)];
  const lanes = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(stops.flatMap(s => [port, s])),
    new THREE.LineDashedMaterial({ color: new THREE.Color(.5, .9, 1).multiplyScalar(1.4), dashSize: 60, gapSize: 90, transparent: true, opacity: .22 }));
  lanes.computeLineDistances();
  hood.add(lanes);
  const spaxM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(6) });
  const spaxies = Array.from({ length: 10 }, (_, k) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.CapsuleGeometry(3, 8, 4, 8).rotateZ(Math.PI / 2), hm.plain));
    g.add(new THREE.Mesh(new THREE.SphereGeometry(2, 6, 4).translate(6, 0, 0), spaxM));
    hood.add(g);
    return { g, to: stops[k % stops.length], t0: k * 11, period: 70 + k * 9 };
  });

  places.push(
    { name: 'Honeymoon Hilton', at: hilton.position.clone().add(new THREE.Vector3(0, 90, 0)), text: 'A zero-G hotel satellite a few kilometers out, reached by free spaxi.', pri: 1 },
    { name: 'Sheer Heaven', at: sheer.position.clone().add(new THREE.Vector3(0, 60, 0)), text: 'A small dining satellite that spins for half a g.', pri: 1 },
    { name: 'NBN platform', at: platforms[0].position.clone().add(new THREE.Vector3(0, 80, 0)), text: 'An antenna platform that talks to the whole solar system.', pri: 2 },
    { name: 'Spin habitat', at: wheels[0].position.clone().add(new THREE.Vector3(0, 260, 0)), text: 'Spin gravity, a quarter g. One of several, a few kilometers out.', pri: 2 },
  );

  return {
    group, places, modules, dockY: plan.dockY, home: plan.home, under: plan.under,
    top: Math.max(...places.map(p => p.at.y)), bottom: Math.min(...places.map(p => p.at.y)),
    update(t) {
      for (const [m, axis, w] of spin) m.rotation[axis] = t * w;
      for (const s of spaxies) {
        const u = ((t + s.t0) % s.period) / s.period, k = u < .5 ? u * 2 : 2 - u * 2, e = k * k * (3 - 2 * k);
        s.g.position.lerpVectors(port, s.to, e);
        s.g.lookAt(u < .5 ? s.to : port);
        s.g.rotateY(-Math.PI / 2);
      }
      spaxM.color.setScalar(Math.sin(t * 7) > .4 ? 6 : .3);
      tipMat.color.setRGB(Math.sin(t * 2.2) > .3 ? 5 : .2, .3, .2);
    },
  };
}
