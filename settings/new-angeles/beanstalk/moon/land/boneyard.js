// Melange Boneyard: the field where Melange's old harvesters are cut up. Nine machines stand in stages of stripping
// round a gantry, among scrap heaps and dented launch canisters. The place, its name and its customs are INVENTED.
// u runs along the tube, east-southeast, and w away from it. The tube passes at w = -170.

import { SITES } from '../layout.js';
import { figure, live, rover } from './arena.js';
import { DUST, GRIME, OCHRE, embers, glows, heap, haze } from './melange.js';

export const site = { ...SITES.boneyard, accent: OCHRE };

const ALONG = .192, PIT = 0x3a3630;

// One harvester in its own frame: nose toward +x, its feet at y 0. A whole one is 60 m long and 28 m high, the size of
// the ones in the fields. skin is the share of plates left on the hull, top the share of the upper works.

function hulk(S, K, { skin = 1, top = 1, cab = true, drum = true, boom = true, mast = true, feet = 15, lamps = false } = {}) {
  const { V, HUE, rnd } = K, dark = { color: HUE.basalt, gloss: .35 }, bone = { color: 0x6b5a48, gloss: .3 }, ochre = { color: OCHRE, gloss: .15 }, plate = () => ({ color: rnd() < .28 ? DUST : GRIME, kind: 2, gloss: .2 });

  // Track pods: a skirt, four wheels a side and the pads.

  let n = 0;
  for (const a of [-13, 13]) for (const b of [-10, 10]) if (feet & 1 << n++) {
    S.box(a, 1.1, b, 12, 2.4, 3.6, dark).box(a, 4.4, b, 11, 1.4, 6, ochre);
    for (let k = 0; k < 4; k++) S.bar(new V(a - 5.4 + k * 3.6, 2.1, b - 2.5), new V(a - 5.4 + k * 3.6, 2.1, b + 2.5), 1.7, { color: HUE.iron, gloss: .5, seg: 10, open: false });
    for (let k = 0; k < 9; k++) for (const h of [.15, 4]) S.box(a - 6.6 + k * 1.65, h, b, 1.2, .35, 5.2, dark);
  }
  for (const a of [-13, 13]) S.box(a, 5, 0, 5, 2.4, 20, dark);
  for (const b of [-6.6, 6.6]) S.beam(new V(-22, 5.8, b), new V(18, 5.8, b), 1.2, 1.8, bone);

  // Hull: portal frames, stringers, and the plates that are left.

  const cage = (x0, x1, y0, y1, w, step, left, o) => {
    const m = Math.round((x1 - x0) / step);
    for (let i = 0; i <= m; i++) { const x = x0 + (x1 - x0) * i / m; for (const b of [-w, w]) S.beam(new V(x, y0, b), new V(x, y1, b), .55, .55, bone); S.beam(new V(x, y1, -w), new V(x, y1, w), .55, .7, bone); }
    for (const b of [-w, w]) for (const h of [y0 + .3, (y0 + y1) / 2, y1]) S.beam(new V(x0, h, b), new V(x1, h, b), .35, .35, bone);
    for (let i = 0; i < m; i++) {
      const x = x0 + (x1 - x0) * (i + .5) / m, d = (x1 - x0) / m - .1;
      for (const b of [-w, w]) for (const h of [0, 1]) if (rnd() < left) S.box(x, y0 + h * (y1 - y0) / 2 + .05, b + Math.sign(b) * .4, d, (y1 - y0) / 2 - .1, .3, plate());
      if (rnd() < left) S.box(x, y1 + .4, 0, d, .3, w * 2 - .4, o);
    }
    for (const x of [x0 - .4, x1 + .4]) for (const b of [-.5, .5]) if (rnd() < left) S.box(x, y0, b * w, .3, y1 - y0, w - .1, plate());
  };
  cage(-22, 18, 6, 11, 7.2, 5, skin, plate());
  if (skin > .7) for (const b of [-7.85, 7.85]) S.box(-2, 7.6, b, 40, .9, .3, ochre);
  if (top > 0) cage(-19.5, 5.5, 11.6, 17.4, 6.4, 5, top, { color: PIT, kind: 3, gloss: 0 });

  // What the plates hid: the ore bin, two helium stills and a pipe run.

  if (skin < .9) { S.add(new K.THREE.CylinderGeometry(4.6, 2, 6, 8, 1, true), { color: 0x7a4a30, gloss: .4, at: [-13, 9.4, 0] }); for (const b of [-3, 3]) S.bar(new V(-6, 8.6, b), new V(7, 8.6, b), 2, { color: HUE.foil, gloss: .6, seg: 12, open: false }); S.bar(new V(-18, 7.4, -5.4), new V(16, 7.4, -5.4), .4, { color: 0x8a3a24, seg: 6 }).box(12.6, 6.4, 0, 5, 3.6, 6, { color: HUE.iron, kind: 2, gloss: .5 }); }
  if (cab) S.box(12, 11.6, -3.4, 8, 5.6, 6, { color: HUE.foil, kind: 2 }).box(16.3, 13.2, -3.4, .4, 2.6, 5.2, { color: HUE.basalt, gloss: .9 }).box(12, 13.2, -6.6, 6, 2.2, .4, { color: HUE.basalt, gloss: .9 });
  if (drum) { bucket(S, K, 27, 6, 0); for (const b of [-7, 7]) S.beam(new V(14, 9, b), new V(27, 6, b * 1.95), 1.6, 2.2, ochre); }
  if (boom) S.beam(new V(-14, 12, 0), new V(-31, 21, 0), 3.4, 2, plate()).beam(new V(-14, 17, 0), new V(-26, 26, 0), .7, .7, ochre).beam(new V(-26, 26, 0), new V(-31, 21.6, 0), .5, .5, ochre);
  if (mast) S.bar(new V(4, 11, 4), new V(4, 27, 4), .4, { color: HUE.iron, seg: 5 });
  if (lamps) S.box(-22.8, 8.6, 0, .5, 1, 9, { color: HUE.red, glow: 1.6 }).box(18.9, 9.4, 3, .4, 1.2, 2.4, { color: HUE.white, glow: 3 });
}

// The bucket drum, 26 m wide, with eight bars of teeth.

function bucket(S, K, x, y, z) {
  const { V, HUE } = K;
  S.bar(new V(x, y, z - 13), new V(x, y, z + 13), 4.6, { color: HUE.iron, gloss: .5, seg: 14, open: true });
  for (const b of [-13, -4.3, 4.3, 13]) S.bar(new V(x, y, z + b - .4), new V(x, y, z + b + .4), 5.3, { color: OCHRE, gloss: .2, seg: 14, open: false });
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); S.beam(new V(x + c * 5.5, y + s * 5.5, z - 12.6), new V(x + c * 5.5, y + s * 5.5, z + 12.6), .8, 1, { color: HUE.basalt, gloss: .4 }); for (let k = 0; k < 7; k++) S.box(x + c * 6.2, y + s * 6.2 - .5, z - 11.4 + k * 3.8, 1, 1, 1.1, { color: HUE.foil, gloss: .6 }); }
}

export default async function build(K) {
  const { THREE, V, HUE, at, rnd, TAU } = K, { x: X, z: Z } = site, c = Math.cos(ALONG), s = Math.sin(ALONG), near = K.near(1500), Life = live(K), base = at(X, Z);
  const W = (u, w) => [X + u * c - w * s, Z + u * s + w * c], G = (u, w, h = 0) => { const [x, z] = W(u, w); return new V(x, at(x, z) + h, z); };

  K.place({
    name: 'Melange Boneyard', kicker: 'North plain', district: site.district, at: new V(X, base + 52, Z), look: new V(X, base + 14, Z), pri: 2,
    view: { get dist() { return innerWidth < innerHeight ? 560 : 390; }, az: -16, pol: 72 },
    text: [
      'The Melange Boneyard is where worn-out harvesters are cut up for parts. Nine of them stand here in every state, from a machine that drove in last week to a bare frame on its tracks. Cutting torches flash day and night, and in lunar gravity the sparks take several seconds to come down.',
      'Bearings, motors and helium stills go back to the mine, and steel goes to the furnaces. Anything left belongs to the breakers, who sell it in the Docklands without a receipt. They live in old launch canisters at the east end, dented ones that failed inspection, and they have built a porch from cabin seats. By custom, the last driver of a harvester gets its horn. Most of the horns hang on the porch, because few drivers can say where they would use one.',
    ],
  });

  // Builds in a place's own frame, then turns the new shapes by yaw, leans them and sets them at u, w.

  const m = new THREE.Matrix4(), e = new THREE.Euler(), set = (S, u, w, yaw, fill, { roll = 0, pitch = 0, up = -.25 } = {}) => {
    const n = S.parts.length, p = G(u, w, up);
    fill(S);
    m.makeRotationFromEuler(e.set(roll, -yaw - ALONG, pitch, 'YXZ')).setPosition(p);
    for (const g of S.parts.slice(n)) { g.applyMatrix4(m); g.boundingSphere = g.boundingBox = null; }
    return q => new V(...q).applyMatrix4(m);
  };

  // Two rows of dead machines. The near row faces the tube at a slant, and each one down the line has less left.

  const spots = [];
  const YARD = [
    [-138, -34, -1.95, { lamps: true }, {}],
    [-82, -40, -1.75, { drum: false, mast: false, skin: .86, top: .8 }, {}],
    [-22, -36, -1.9, { drum: false, boom: false, skin: .5, top: .3, cab: false, mast: false }, {}, [[14, 11, -7], [-19, 14, -6.5]]],
    [98, -40, -1.7, { drum: false, boom: false, skin: .16, top: 0, cab: false, mast: false }, {}, [[-8, 11, -7.4]]],
    [-122, 44, 1.2, { cab: false, skin: .7, top: .9, boom: true, drum: false }, {}],
    [-60, 48, 1.4, { boom: false, skin: .42, top: .55, drum: true, mast: false }, { pitch: -.11, up: 1.6 }],
    [44, -4, 0, { drum: false, skin: .32, top: .12, cab: true, boom: false, mast: false }, {}, [[-20, 11, -7.4], [6, 11, 7.6]]],
    [106, 52, 1.75, { drum: false, boom: false, skin: .05, top: 0, cab: false, mast: false, feet: 5 }, { roll: .17, up: -.9 }],
    [14, 62, 1.5, { drum: false, boom: true, skin: .6, top: .42, cab: false, feet: 11 }, { roll: -.12, up: -.6 }, [[2, 17.6, 6]]],
  ];
  for (const [u, w, yaw, o, lean, cuts = []] of YARD) { const q = set(K, u, w, yaw, S => hulk(S, K, o), lean); for (const p of cuts) spots.push(q(p)); await K.rest(); }

  // The gantry over the machine on the slab: legs, rails, a trolley cabin that runs along and a drum on its hook.

  const T = 46, u0 = 44, w0 = -4;
  K.box(...G(u0, w0, -.5).toArray(), 78, .7, 46, { color: HUE.pad, kind: 2, yaw: ALONG });
  for (const a of [-46, 46]) {
    for (const b of [-1, 1]) {
      K.beam(G(u0 + a, w0 + b * 30, -1), G(u0 + a, w0 + b * 21, 0).setY(base + T), 2, 2, { color: OCHRE }).box(...G(u0 + a, w0 + b * 30, -.3).toArray(), 7, 2, 4, { color: HUE.basalt, yaw: ALONG });
      K.lattice(G(u0 + a, w0 + b * 28.6, 5), G(u0 + a, w0 + b * 22, 0).setY(base + T - 5), { w: 3, r: .2, color: 0x8f6420 });
    }
    K.beam(G(u0 + a, w0 - 25).setY(base + T + .4), G(u0 + a, w0 + 25).setY(base + T + .4), 2.4, 3.2, { color: OCHRE });
    K.beacon(G(u0 + a, w0 - 24).setY(base + T + 3), HUE.red, { size: 1.8, mode: 'blink', rate: .45, phase: a > 0 ? .5 : 0, px: 4 });
  }
  for (const b of [-9, 9]) {
    K.beam(G(u0 - 54, w0 + b).setY(base + T + 3.4), G(u0 + 54, w0 + b).setY(base + T + 3.4), 1.8, 2.8, { color: GRIME, kind: 2 });
    K.beam(G(u0 - 52, w0 + b * 1.12).setY(base + T + 1.7), G(u0 + 52, w0 + b * 1.12).setY(base + T + 1.7), .5, .6, { color: HUE.white, glow: 3.4 });
  }
  { const p = G(u0 - 22, w0 - 10.6).setY(base + T + 7), yaw = K.face(s, -c); K.box(p.x + s * -1, p.y - 2, p.z + c * 1, 15, 8.4, .8, { color: HUE.basalt, yaw }); K.letters('2M', { at: p.clone().add(new V(0, 2.2, 0)), yaw, size: 6, color: 0xffa63c, mode: 'lit', glow: 1.8 }); }
  Life.put({ move: 'shuttle', to: new V(c * 62, 0, s * 62), mrate: .018 }, S => {
    const q = (du, w, h) => G(u0 - 31 + du, w0 + w).setY(base + h);
    S.box(...q(0, 0, T + 5).toArray(), 9, 2, 21, { color: OCHRE, yaw: ALONG }).box(...q(0, -6, T + 7).toArray(), 6, 4, 6, { color: HUE.foil, kind: 2, yaw: ALONG }).box(...q(0, -9.2, T + 8.4).toArray(), 5, 1.6, .3, { color: HUE.amber, glow: 2.2, yaw: ALONG });
    for (const w of [-7, 7]) S.bar(q(0, w * .4, T + 5), q(0, w, 32), .16, { color: HUE.basalt, seg: 4 });
    const n = S.parts.length; bucket(S, K, 0, 0, 0); const M = new THREE.Matrix4().makeRotationY(-ALONG).setPosition(q(0, 0, 27)); for (const g of S.parts.slice(n)) g.applyMatrix4(M);
  });
  await K.rest();

  // Pulled drums in a row, stacked wheels, and heaps of cut plate with loose pieces over them.

  for (const [u, w, r] of [[-160, 2, .2], [-146, 3, .26], [-132, 1, .12]]) set(K, u, w, r, S => bucket(S, K, 0, 5.6, 0));
  for (let i = 0; i < 9; i++) { const p = G(-104 + (i % 3) * 7, -2 + (i / 3 | 0) * 1.2, 0), k = i / 3 | 0; K.drum(p.x, p.y + k * 2.2, p.z, 3.1, 3.1, 2, { seg: 14, color: [HUE.basalt, HUE.iron, 0x4a3626][(i + k) % 3], gloss: .4 }); }
  const HEAPS = [[-14, 22, 17, 8], [6, 30, 12, 6], [74, -42, 12, 5.4], [72, 40, 19, 9], [-90, 84, 14, 5.6], [140, -6, 15, 6.4]];
  for (const [u, w, r, h] of HEAPS) { const [x, z] = W(u, w); heap(K, x, z, r, h, 0x4a4038); }

  const TINT = [GRIME, DUST, 0x7a4a30, OCHRE, HUE.iron, HUE.foil], bits = [[], [], []], M4 = (u, w, h, k, flat = 1) => new THREE.Matrix4().compose(G(u, w, h), new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - .5) * flat, rnd() * TAU, (rnd() - .5) * flat)), new V(k * (.7 + rnd() * .8), k, k * (.7 + rnd() * .8)));
  for (const [u, w, r, h] of HEAPS) for (let i = 0; i < r * 9; i++) { const a = rnd() * TAU, q = Math.sqrt(rnd()) * 1.12; bits[i % 3].push(M4(u + Math.cos(a) * r * q, w + Math.sin(a) * r * q, Math.max(h * (1 - q) - .5, .1), .7 + rnd() * .9, 1.7)); }
  for (let i = 0; i < 230; i++) { const [u, w] = [-165 + rnd() * 330, -76 + rnd() * 160]; bits[i % 3].push(M4(u, w, .12, .5 + rnd() * .8, .3)); }
  [S => S.box(0, 0, 0, 4.4, .16, 2.8, { color: TINT[0], kind: 2 }).box(1.6, .1, .8, 1.6, .3, 1.8, { color: TINT[3] }), S => S.box(0, 0, 0, 5.6, .35, .35, { color: TINT[2] }).box(0, .3, .3, 5.6, .35, .12, { color: TINT[2] }).box(-1.6, 0, 1.2, .3, .3, 2.6, { color: TINT[1] }), S => S.bar(new V(-2.4, .3, 0), new V(2.4, .3, 0), .36, { color: TINT[5], gloss: .5, seg: 7 }).bar(new V(-.6, .5, 1), new V(.6, .5, 1), 1.1, { color: TINT[4], seg: 9 })]
    .forEach((f, i) => K.copies(f, bits[i], { dist: 1700 }));
  await K.rest();

  // The breakers' home: dented launch canisters, one on the others, with lit ends, a porch and its string of lamps.

  const HOME = [138, 34], can = (u, w, h, yaw, lit, color) => {
    const d = new V(Math.cos(yaw + ALONG), 0, Math.sin(yaw + ALONG)), p = G(u, w, h), a = p.clone().addScaledVector(d, -9), b = p.clone().addScaledVector(d, 9);
    K.bar(a, b, 3.3, { color, kind: 5, gloss: .3, seg: 14, open: false }).bar(b, b.clone().addScaledVector(d, 3), 3.3, { r1: 1.4, color: HUE.iron, seg: 14, open: false });
    for (const k of [-7, -2, 3, 8]) K.bar(p.clone().addScaledVector(d, k - .25), p.clone().addScaledVector(d, k + .25), 3.55, { color: HUE.iron, seg: 14, open: false });
    if (lit) { K.bar(a.clone().addScaledVector(d, -.25), a, 2.2, { color: HUE.amber, glow: lit, seg: 12, open: false }); for (const k of [-4.4, .6, 5.4]) for (const o of [-1, 1]) { const q = p.clone().addScaledVector(d, k).add(new V(-d.z * 3.28 * o, .5, d.x * 3.28 * o)); K.box(q.x, q.y, q.z, 1.7, 1.1, .3, { color: HUE.amber, glow: lit, yaw: yaw + ALONG }); } }
  };
  const pale = 0xb0a892;
  for (const [du, dw, h, lit, col] of [[0, 0, 3.4, 1.7, pale], [0, 8, 3.4, 1.2, OCHRE], [0, 16, 3.4, 0, pale], [1, 4, 9.4, 1.9, OCHRE], [-1, 12, 9.4, .8, pale]]) can(HOME[0] + du, HOME[1] + dw, h, .08 * du, lit, col);
  for (const [u, w, yaw, h] of [[120, 78, .4, 3], [128, 84, .5, 3], [124, 81, .44, 8.6], [152, -44, 1.1, 3], [-40, 86, 2.2, 3], [-150, 78, .7, 3]]) can(u, w, h, yaw, 0, rnd() < .5 ? pale : 0x8f7a5a);
  { const y = 4.6; for (const w of [-2, 5, 12, 19]) K.bar(G(120, HOME[1] + w - 1, -.5), G(120, HOME[1] + w - 1, y + 1.4), .16, { color: HUE.iron, seg: 5 });
    K.box(...G(124, HOME[1] + 7.5, .1).toArray(), 9, .3, 23, { color: 0x6b5a48, yaw: ALONG }).box(...G(124, HOME[1] + 7.5, y + 1.4).toArray(), 9.6, .25, 24, { color: OCHRE, kind: 5, yaw: ALONG });
    for (let i = 0; i <= 10; i++) K.beacon(G(119.4, HOME[1] - 3 + i * 2.2, y + 1 - .7 * Math.sin(i / 2.5 * Math.PI) ** 2), i % 3 ? 0xffb768 : 0xff6a3a, { size: .5, mode: 'steady' });
    for (let i = 0; i < 6; i++) near.box(...G(121.4, HOME[1] + i * 3.2, .4).toArray(), 1.1, 1.5, 1.2, { color: [0x7a2f28, 0x2f4a5c][i % 2], yaw: ALONG }).add(new THREE.ConeGeometry(.5, 1.5, 8, 1, true).rotateX(Math.PI / 2), { color: 0xc9a24a, gloss: .8, at: G(120.4, HOME[1] + i * 3.2 + 1.5, y).toArray() }); }
  K.pool(...W(122, HOME[1] + 8), 44, .9, [1, .66, .36]);

  // Light towers and warm pools between the rows, crews, a hauler that carries plate and a digger's lamps.

  for (const [u, w] of [[-108, -8], [-52, 6], [2, -14], [74, 14], [116, 6], [-90, 66]]) { const f = G(u, w), y = f.y; K.lattice(f.clone().setY(y - .5), f.clone().setY(y + 19), { w: 1.5, r: .1, px: .7 }); K.box(f.x, y + 19, f.z, 5, 1.9, 1.2, { color: HUE.iron, yaw: ALONG }).box(f.x + s * .75, y + 19.2, f.z - c * .75, 4.5, 1.5, .25, { color: 0xffdcae, glow: 4.6, yaw: ALONG }).box(f.x - s * .75, y + 19.2, f.z + c * .75, 4.5, 1.5, .25, { color: 0xffdcae, glow: 4.6, yaw: ALONG }); K.pool(f.x, f.z, 66, .8, [1, .74, .45]); }
  for (const u of [-150, -108, -52, 8, 70, 126]) { const p = G(u, -76); K.bar(p, p.clone().setY(p.y + 7), .16, { color: HUE.iron, seg: 5 }).box(p.x, p.y + 6.6, p.z, 1.6, .5, .8, { color: HUE.lamp, glow: 4, yaw: ALONG }); K.pool(...W(u, -68), 52, .85, [1, .74, .45]); }
  for (const [u, w, a] of [[-6, -14, 2], [-3, -18, 3.6], [30, -28, 1], [66, -26, 5.2], [88, -22, 2.6], [36, 32, .4], [118, 40, 4.4], [122, 47, 1.4], [-60, 22, 3], [-116, 12, .7]]) { const p = G(u, w); figure(near, K, p.x, p.y, p.z, a, { s: 1.1, arms: u % 4 ? 0 : 1, color: 0xb9874a, trim: HUE.amber }); K.beacon(p.clone().add(new V(0, 2.3, 0)), HUE.white, { size: .32, mode: 'steady' }); }
  for (const [a, b, load, k] of [[[-168, 16], [128, 18], 0x7a4a30, 0], [[-150, -84], [150, -80], DUST, .45]]) { const p = G(...a, .1), q = G(...b, .1), d = q.clone().sub(p); Life.put({ move: 'shuttle', to: d, mphase: k, mrate: .011 }, S => rover(S, K, p.x, p.y, p.z, K.face(d.x, d.z), { s: 1.9, color: OCHRE, load })); }

  // Cutting torches. Each works for a while and rests, and its sparks leave with it and fall in long arcs.

  const list = [], sparks = [];
  spots.forEach((p, i) => {
    const T = 8 + i * 1.3, ph = i * 3.7, out = new V(p.x - X, 0, p.z - Z).normalize();
    list.push({ p, r: 2.4, rgb: [1.8, 2.4, 3.8], mode: 'dying', period: T, phase: ph }, { p, r: 17, rgb: [.14, .2, .34], mode: 'dying', period: T, phase: ph }, { p: p.clone().setY(at(p.x, p.z)), r: 42, rgb: [.2, .29, .5], flat: true, mode: 'dying', period: T, phase: ph });
    for (let k = 0; k < 64; k++) { const u = rnd() * T * .55, a = rnd() * TAU, v = 1.4 + rnd() * 5.4; sparks.push({ p, v: [Math.cos(a) * v + out.x, 1.5 + rnd() * 6, Math.sin(a) * v + out.z], period: T, phase: ph - u, life: 3 + rnd() * 3, size: .3 + rnd() * .3, rgb: rnd() < .25 ? [2, 2.6, 3.6] : [4, 2, .7] }); }
    Life.put({}, S => S.box(p.x, p.y - 2.6, p.z, .5, .5, .5, { color: HUE.iron }));
  });
  const arcs = glows(K, list), fall = embers(K, sparks);
  haze(K, [[...W(44, -4), 14, 46, .3, .5], [...W(-20, -30), 10, 34, .26, .3], [...W(98, -36), 10, 34, .24, .3]]);

  Life.done(3600);
  return { update(t, dt, cam, d) { Life.show(d); arcs.visible = d < 4200; fall.visible = d < 2200; } };
}
