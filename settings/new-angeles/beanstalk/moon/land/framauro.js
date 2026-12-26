// Fra Mauro: a module of odd specialty shops on the line from Lunacent to the Docklands. The name and Eliza's Toolbox
// are canon. The cluster, its arcade, the other shops and their emblems are INVENTED.

import { SITES } from '../layout.js';
import { figure as person, rover, live, air } from './arena.js';

export const site = { ...SITES.framauro, accent: 0x9fd4ff };

export default async function build(K) {
  const { THREE, V, HUE, at, rnd, lerp, ring, TAU, face, P } = K, [X, Z] = K.center, F = live(K), A = air(K);

  // The arcade runs from the Lunacent side (k = 1) to the Docklands side (k = -1) and bends on the way. spot(k, v)
  // gives a point at k, v meters beside it. along(k) is its direction there.

  const U = new V(.93, 0, .366).normalize(), W = new V(-U.z, 0, U.x), HALF = 214;
  const bend = k => 30 * Math.sin(k * 3.1) * (1 - k * k * .35);
  const mid = k => new V(X, 0, Z).addScaledVector(U, HALF * k).addScaledVector(W, bend(k));
  const along = k => mid(k + .01).sub(mid(k - .01)).normalize();
  const spot = (k, v) => { const u = along(k); return mid(k).add(new V(-u.z * v, 0, u.x * v)); };
  const BRASS = 0xd8a24a, SHOW = face(.09, .996), sf = new V(-Math.sin(SHOW), 0, Math.cos(SHOW)), sr = new V(Math.cos(SHOW), 0, Math.sin(SHOW));

  const EK = -.36, EP = spot(EK, 86);
  K.place({
    name: 'Fra Mauro', kicker: 'Specialty shops', district: site.district, at: P(X, 12, Z), look: P(X, 26, Z), view: { dist: 290, az: -9, pol: 78 },
    text: [
      'Fra Mauro is a cluster of small domes full of specialty shops, on the line between Lunacent and the Docklands. A glass arcade runs through the middle under lit hoops. Where the main gallery crosses it, a brass orrery turns on a mast above the roofs. The side galleries are barely wide enough for two people with bags.',
      'Most of the shops are too odd to get a lease in Lunacent. Each keeps a big model of its trade on the roof, because half the customers come from the Docklands and read a dozen different languages. The tooth is a dentist, and the orange fish swims in circles over a shop that sells live ones. The big clock runs, but it is always wrong, and the shop below it does not repair clocks. Many of the owners live in patched domes behind the arcade.',
    ],
  });
  K.place({
    name: "Eliza's Toolbox", kicker: 'Bioroid companions', district: site.district, pri: 2, at: P(EP.x, 9, EP.z), view: { dist: 88, az: 8, pol: 72 },
    text: [
      'Eliza\'s Toolbox sells bioroid companions from a small dome at the end of its own gallery. A brass toolbox with a heart for a keyhole sits on the roof, its lid half open on a pink light. In the bay window, an Eve model in a red dress and an Adonis in a dark suit stand behind glass that is frosted along the bottom.',
      'Eliza Manchester runs the shop herself. She spends about an hour with each customer, mostly talking, to find out what kind of conversation they enjoy. She does not ask who the companion is for, but she does check the credaccount before she takes an order.',
    ],
  });

  // ---------- the arcade ----------

  const near = K.near(900), N = 54, TONES = [0xff7a4a, 0xffc04a, 0x4ad0c0, 0xff6aa0, 0x8ab4ff, 0xb8e05a, 0xffe0a0];
  const up = (p, h) => new V(p.x, at(p.x, p.z) + h, p.z), hub = k => Math.abs(k) < .17;
  for (let i = 0; i < N; i++) {
    const k0 = lerp(-1, 1, i / N), k1 = lerp(-1, 1, (i + 1) / N), km = (k0 + k1) / 2, u = along(km), yaw = face(-u.z, u.x);
    if (hub(km)) continue;
    K.beam(up(mid(k0), .4), up(mid(k1), .4), 6, .8, { color: 0xb09a80, glow: .3, kind: 6 });

    // Shop rows with lit fronts toward the walk and flat backs with a few windows outside.

    for (const s of [-1, 1]) {
      const b = up(spot(km, s * 7), -1), h = 5.6 + (i * 7 + s) % 3 * .5, tone = TONES[(i * 3 + (s > 0 ? 4 : 0)) % 7], L = HALF * 2 / N;
      K.box(b.x, b.y, b.z, L - .3, h + 1, 5.4, { color: [HUE.patch, HUE.crete, 0x9a8f80][i % 3], kind: i % 3 ? 4 : 5, yaw, win: .8 });
      const f = up(spot(km, s * 4.15), .9);
      K.box(f.x, f.y, f.z, L - 1.6, 2.8, .2, { color: tone, glow: .9, yaw });
      const a = up(spot(km, s * 3.5), 4);
      K.box(a.x, a.y, a.z, L - 1, .25, 1.5, { color: tone, glow: .22, yaw });
      if (i % 3 === 0) { const r = up(spot(km, s * 7.3), h); K.box(r.x, r.y, r.z, 2.4, 1.4, 2, { color: HUE.foil, yaw, kind: 2 }); }
    }

    // Lit hoops over the walk, with thin purlins between them that hold the glass.

    const q = (k, b) => up(spot(k, Math.cos(b) * 5.6), 5.4 + Math.sin(b) * 4.4);
    for (let j = 0; j < 7; j++) K.beam(q(k0, j / 7 * Math.PI), q(k0, (j + 1) / 7 * Math.PI), .38, .38, { color: 0xffe2b8, kind: 6, glow: 1.1 });
    for (let j = 0; j < 9; j++) F.put({ fx: 'run', phase: ((i * 9 + j) % 6) / 6, rate: 1.2, amp: 2.2 }, S => { const c = q(k0, (j + .5) / 9 * Math.PI), o = up(mid(k0), 5.4), n = c.clone().sub(o).normalize(); S.add(new THREE.OctahedronGeometry(.42), { color: j % 2 ? 0xffd08a : TONES[i % 7], glow: 2.2, at: c.addScaledVector(n, .5) }); });

    // Outside, the back walls carry pilasters, pipes, vents, tanks and small bracket signs. Some of the signs fail.

    for (const s of [-1, 1]) {
      const L = HALF * 2 / N, out = (v, h, m = 0) => { const p = spot(km, s * v); return new V(p.x + u.x * m, at(p.x, p.z) + h, p.z + u.z * m); }, bx = (v, h, m, w, hh, d, o, S = K) => { const p = out(v, h, m); S.box(p.x, p.y, p.z, w, hh, d, { yaw, ...o }); }, t = (i * 5 + (s > 0 ? 3 : 0)) % 6, c = TONES[(i * 4 + (s > 0 ? 2 : 0)) % 7];
      for (const m of [-.5, .5]) bx(9.8, -.8, m * (L - .5), .6, 6.6, .6, { color: 0x5b554b });
      bx(9.8, 4.9, 0, L, .4, .7, { color: 0x4a453d }); bx(9.9, .9, 0, L, .3, .3, { color: [0x8a5a3a, HUE.foil, 0x5a7a78][i % 3], gloss: .5 });
      if (t === 0) { bx(10, -.2, 0, 2.2, 3, .5, { color: 0x2c2824 }); bx(10.1, 2.9, 0, 3, .3, 1.6, { color: c, glow: .5 }); bx(10.2, 3.3, 0, .6, .4, .4, { color: 0xffe0a8, glow: 3 }); }
      if (t === 1) { const p = out(8, 5.6); K.drum(p.x, p.y, p.z, 1.3, 1.3, 2.4, { seg: 10, color: HUE.patch, kind: 5 }); K.drum(p.x, p.y + 2.4, p.z, 1.4, .3, .7, { seg: 10, color: HUE.iron }); }
      if (t === 2) { bx(10.3, 1.2, 0, 3.4, 2, 1.2, { color: HUE.foil, kind: 2 }); bx(10.95, 1.5, 0, 2.6, 1.3, .1, { color: 0x24262a }); }
      if (t % 2) { bx(11.3, 3.2, 1.4, .3, 2.6, 2.8, { color: 0x1c1816 }); F.put({ fx: t === 3 ? 'fail' : 'breathe', phase: i * .137 + s * .3, rate: .6, amp: t === 3 ? .55 : .4 }, S => { bx(11.3, 3.5, 1.4, .5, 2, 2.2, { color: c, glow: 2 }, S); }); }
      await K.rest();
      if (t === 4) { bx(7, 6.6, 0, .3, 3.4, L * .8, { color: 0x1c1816, yaw: yaw + Math.PI / 2 }); F.put({ fx: i % 4 ? 'breathe' : 'fail', phase: i * .21, rate: .5, amp: .5 }, S => { for (let b = 0; b < 3; b++) bx(7 + .25, 7 + b * .95, 0, L * (.7 - b * .16), .5, .3, { color: c, glow: 1.9 }, S); }); }
    }
    for (const b of [.25, .5, .75]) K.bar(q(k0, b * Math.PI), q(k1, b * Math.PI), .1, { px: .8, color: HUE.rib });
    if (i % 2) K.pool(b2(km, 15).x, b2(km, 15).z, 24, .3, [1, .78, .5]); else K.pool(b2(km, -15).x, b2(km, -15).z, 24, .3, [1, .78, .5]);
    for (let n = 0; n < 2; n++) { const p = up(spot(lerp(k0, k1, rnd()), (rnd() - .5) * 4), .8); person(near, K, p.x, p.y, p.z, rnd() * 6, { s: .9, color: [0x8a3a34, 0x3a5a7a, 0xd8c8a8, 0x4a4a52][Math.floor(rnd() * 4)], glow: .12, trim: 0xffe0b0 }); }
    if (i % 3 === 0 && !hub(k1)) { const p = up(spot(km, (rnd() - .5) * 3), .8), e = up(spot(Math.max(-.98, Math.min(.98, km + (km > 0 ? .12 : -.12))), 0), .8); F.put({ move: 'shuttle', to: e.sub(p), mphase: rnd(), mrate: .014 + rnd() * .012 }, S => person(S, K, p.x, p.y, p.z, yaw + Math.PI / 2, { s: .9, color: TONES[i % 7], trim: 0xffe0b0 })); }
  }
  function b2(k, v) { return spot(k, v); }

  // ---------- the rotunda ----------

  // A glass dome over the crossing. Two rings of stalls stand inside, and an orrery turns over it.

  const C = mid(0), cy = at(C.x, C.z), RG = K.glass(C.x, C.z, 34, { h: .5, ribs: 16, rings: 2, tint: 0xffc890, glow: 1, collar: 4, ribGlow: .9, ribColor: 0xffe2b8, win: 1.2, pierce: [[C.x, C.z, 2.6]] });
  K.drum(C.x, cy - .3, C.z, 33, 33, 1, { seg: 40, color: 0x8a7660, glow: .16 });
  ring(18, (a, i) => { const x = C.x + Math.cos(a) * 25, z = C.z + Math.sin(a) * 25, yaw = face(-Math.cos(a), -Math.sin(a)); K.box(x, cy + .6, z, 6.4, 4 + i % 3 * 1.6, 6, { color: [0xb08a68, 0x8a6a5a, 0xc8a880][i % 3], win: 1.6, yaw }); K.box(x - Math.cos(a) * 3.6, cy + 3.4, z - Math.sin(a) * 3.6, 6, .3, 1.8, { color: TONES[i % 7], glow: .7, yaw }); });
  ring(9, (a, i) => { const x = C.x + Math.cos(a) * 13, z = C.z + Math.sin(a) * 13; K.drum(x, cy + .6, z, 1.6, 1.6, 1.4, { seg: 8, color: 0x7a5a44 }); K.drum(x, cy + 3.6, z, 3, .2, 1.5, { seg: 8, color: TONES[(i * 2) % 7], glow: .5 }); K.bar(new V(x, cy + 1, z), new V(x, cy + 4, z), .12); });
  // The orrery is the landmark: a tall brass mast, a sun that lights the roofs, and five planets on rings that turn.

  const OY = RG.apex + 34, SUN = new V(C.x, OY, C.z), brass = { color: BRASS, gloss: .7, glow: .16 };
  K.drum(C.x, cy, C.z, 2.2, 1.5, OY - cy - 6, { seg: 12, ...brass });
  for (const [h, w] of [[-31, 3.4], [-22, 2.8], [-13, 3], [-8, 4.2]]) K.drum(C.x, OY + h, C.z, w, w * .7, 1.6, { seg: 14, ...brass });
  ring(6, a => { K.beam(new V(C.x + Math.cos(a) * 10, RG.apex - 1.4, C.z + Math.sin(a) * 10), new V(C.x + Math.cos(a) * 1.6, OY - 16, C.z + Math.sin(a) * 1.6), .5, .8, brass); K.spindle(new V(C.x + Math.cos(a) * 2, OY - 9, C.z + Math.sin(a) * 2), new V(C.x + Math.cos(a) * 6.4, OY + 1, C.z + Math.sin(a) * 6.4), .4, brass); });
  F.put({ fx: 'breathe', rate: .12, amp: .3, move: 'spin', to: SUN, mrate: .02 }, S => { S.add(new THREE.IcosahedronGeometry(6.4, 2), { color: 0xffb04a, glow: 1.15, at: SUN }); ring(16, (a, i) => { const e = i % 2 ? 11.5 : 9.4, q = r => new V(C.x + Math.cos(a) * r, OY, C.z + Math.sin(a) * r); S.bar(q(6), q(e), .7, { r1: .06, color: 0xffa83a, glow: 1.2 }); }); });
  A.glow(SUN, 48, 0xffa040, { k: .1, rate: .12 }); A.glow(SUN, 16, 0xffe0a0, { k: .22, rate: .12 });
  [[15, 1.3, 0x9ab0c8, .05, .1], [21, 2, 0xe8a05a, .034, -.12], [28, 2.5, 0x4a90ff, .024, .08], [35, 1.9, 0xe0562e, .016, -.06], [44, 4, 0xe8c48a, .009, .1]].forEach(([r, w, c, sp, tilt], i) => {
    const m = new THREE.Matrix4().makeRotationZ(tilt).setPosition(SUN), g0 = S => { const n = S.parts.length; return () => { for (const g of S.parts.slice(n)) g.applyMatrix4(m); }; };
    F.put({ move: 'spin', to: SUN, mphase: i * .23, mrate: sp }, S => {
      const end = g0(S), O = new V();
      S.add(new THREE.TorusGeometry(r, .26, 5, 72).rotateX(Math.PI / 2), { color: 0xe09a3a, glow: .55, gloss: .7 }); S.add(new THREE.TorusGeometry(r + 1, .12, 4, 72).rotateX(Math.PI / 2), { color: BRASS, glow: .5 });
      S.add(new THREE.SphereGeometry(w, 16, 11), { color: c, glow: .95, at: [r, 0, 0] }); S.beam(O, new V(r, 0, 0), .3, .4, { color: BRASS, glow: .4 }); S.beam(O, new V(-r * .5, 0, 0), .3, .4, { color: BRASS, glow: .4 }); S.add(new THREE.SphereGeometry(1, 8, 6), { color: BRASS, glow: .3, at: [-r * .5, 0, 0] });
      if (i === 2) S.add(new THREE.SphereGeometry(.8, 10, 7), { color: 0xf0f0f0, glow: 1.2, at: [r + 4, .8, 0] });
      if (i === 4) S.add(new THREE.TorusGeometry(6.6, .7, 3, 32).scale(1, 1, .25).rotateX(Math.PI / 2 - .4), { color: 0xffe0b0, glow: .9, at: [r, 0, 0] });
      end();
    });
  });
  K.pool(C.x, C.z, 78, .4, [1, .76, .46]); K.pool(C.x, C.z, 150, .16, [1, .66, .34]);

  // ---------- the shops ----------

  // Emblems stand on a dome's crown: build(p, s) with p the crown and s the size. on() turns drawing coordinates into
  // the plane that faces the show side.

  const on = p => (x, y, o = 0) => p.clone().addScaledVector(sr, x).addScaledVector(sf, o).setY(p.y + y);
  // B is the shape set an emblem draws into. part() draws one piece of it with its own motion, SIZE times as large.

  let B = K;
  const SIZE = 2.3, part = (E, opt, fill) => F.put(opt.to ? { ...opt, to: opt.to.clone().sub(E).multiplyScalar(SIZE).add(E) } : opt, S => { B = S; fill(); for (const g of S.parts) g.translate(-E.x, -E.y, -E.z).scale(SIZE, SIZE, SIZE).translate(E.x, E.y, E.z); B = K; });
  const line = (p, pts, w, o) => { const f = on(p); for (let i = 0; i < pts.length - 1; i++) B.beam(f(...pts[i]), f(...pts[i + 1]), w, w, o); };
  const disc = (p, x, y, r, d, o, z = 0) => { const f = on(p); return B.bar(f(x, y, z - d / 2), f(x, y, z + d / 2), r, { seg: 28, open: false, ...o }); };
  const arcs = (r, a0, a1, n, cx = 0, cy_ = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return [cx + Math.cos(a) * r, cy_ + Math.sin(a) * r]; });
  const INK = { color: 0x201a18 }, post = p => part(p, {}, () => { line(p, [[0, 4], [0, -1]], .5, { color: HUE.iron }); B.drum(p.x, p.y - .8, p.z, 1.6, 1, 1, { seg: 10, color: HUE.iron }); });
  let ball = null;
  const EMBLEM = {

    // The clock runs, but it is wrong.

    clock(p) {
      const f = on(p), c = f(0, 7);
      part(p, {}, () => { disc(p, 0, 7, 6.6, 1.4, { color: BRASS, gloss: .7, glow: .2 }); disc(p, 0, 7, 5.8, 1.8, { color: 0xb8a888, glow: .16 }); disc(p, 0, 7, 4.1, 1.82, { color: 0x9a8a6c, glow: .12 }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; line(p, [[Math.cos(a) * 4.5, 7 + Math.sin(a) * 4.5, 1.15], [Math.cos(a) * 5.4, 7 + Math.sin(a) * 5.4, 1.15]], i % 3 ? .3 : .6, INK); }
        [['12', 0, 1], ['3', 1, 0], ['6', 0, -1], ['9', -1, 0]].forEach(([n, x, y]) => K.letters(n, { at: f(x * 3.6, 7 + y * 3.5 - .65, 1.2).sub(p).multiplyScalar(SIZE).add(p), yaw: SHOW, size: 1.3 * SIZE, color: 0x201a18 }));
        for (const k of [-1, 1]) B.add(new THREE.SphereGeometry(1.6, 12, 8), { color: BRASS, glow: .3, gloss: .7, at: f(k * 4, 13) }); });
      part(p, { move: 'hand', to: c, mrate: 1 / 480, mphase: .6, mamp: SHOW }, () => line(p, [[0, 6, 1.3], [0, 10, 1.3]], .6, INK)); part(p, { move: 'hand', to: c, mrate: 1 / 40, mamp: SHOW }, () => line(p, [[0, 5.6, 1.6], [0, 11.8, 1.6]], .38, INK)); part(p, { move: 'hand', to: c, mrate: -1 / 9, mamp: SHOW }, () => line(p, [[0, 5, 1.9], [0, 12.2, 1.9]], .16, { color: 0xe03a2a, glow: 1.2 }));
      post(p);
    },
    tooth(p) {
      const o = { color: 0xc8c2b4, glow: .1, gloss: .3 }, f = on(p);
      part(p, { move: 'rock', to: f(0, 0), mphase: SHOW, mrate: .1, mamp: .07 }, () => { B.add(new THREE.SphereGeometry(4.4, 18, 12).scale(1, .8, .75), { ...o, at: f(0, 9) }); for (const k of [-1, 1]) { B.add(new THREE.SphereGeometry(2.4, 14, 10), { ...o, at: f(k * 2, 11.6) }); B.spindle(f(k * 2.2, 9.5), f(k * 2.9, .5), 1.9, o); } });
      part(p, { fx: 'run', phase: .3, rate: .35, amp: 3 }, () => { for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI; line(p, [[-2.4 - Math.cos(a) * 1.8, 12 - Math.sin(a) * 1.8, 2.6], [-2.4 + Math.cos(a) * 1.8, 12 + Math.sin(a) * 1.8, 2.6]], .18, { color: 0xffffff, glow: 2 }); } });
    },
    globe(p) {
      ball = { at: on(p)(0, 7.5).sub(p).multiplyScalar(SIZE).add(p), r: 4.9 * SIZE };
      part(p, {}, () => {
        line(p, arcs(6.1, -1.2, 1.9, 20, 0, 7.5), .5, { color: BRASS, glow: .5, gloss: .7 }); line(p, [[0, .4], [0, 2.6]], .5, { color: BRASS, gloss: .7 }); line(p, [[0, 12.4], [0, 14.2]], .4, { color: BRASS, gloss: .7 });
        for (let i = 0; i <= 12; i++) { const a = -1.2 + i / 12 * 3.1; line(p, [[Math.cos(a) * 5.6, 7.5 + Math.sin(a) * 5.6, .3], [Math.cos(a) * 5.95, 7.5 + Math.sin(a) * 5.95, .3]], .1, { color: 0xffe0a0, glow: 1.4 }); }
        B.drum(p.x, p.y - 1, p.z, 3, .8, 3, { seg: 16, color: BRASS, gloss: .7 }).drum(p.x, p.y - 1, p.z, 3.4, 3.2, .7, { seg: 16, color: 0x3a2a1c });
      });
    },
    key(p) { part(p, { move: 'spin', to: p, mrate: .07 }, () => { const o = { color: BRASS, glow: .9, gloss: .7 }; line(p, arcs(2.8, 0, TAU, 18, 0, 11), .9, o); line(p, arcs(1.3, 0, TAU, 10, 0, 11), .35, { color: 0xffe0a0, glow: 1.6 }); line(p, [[0, 8.2], [0, -1]], 1, o); line(p, [[0, 2], [2.8, 2]], .9, o); line(p, [[0, 4], [2, 4]], .9, o); }); },

    // The eye blinks, and its pupil follows the crowd.

    eye(p) {
      const f = on(p), c = f(0, 7), blink = { move: 'blink', to: c, mrate: .19 }, lid = [...arcs(8, .62, Math.PI - .62, 12, 0, 2.4), ...arcs(8, Math.PI + .62, TAU - .62, 12, 0, 11.7), [6.5, 7.05]];
      part(p, blink, () => { line(p, lid, .6, { color: 0x6affd8, glow: 1.8 }); for (let i = 0; i < 7; i++) { const a = lerp(.7, Math.PI - .7, i / 6); line(p, [[Math.cos(a) * 8.6, 2.4 + Math.sin(a) * 8.6], [Math.cos(a) * 10.2, 2.4 + Math.sin(a) * 10.2]], .3, { color: 0x6affd8, glow: 1.3 }); } });
      F.put({ move: 'glance', to: sr.clone().multiplyScalar(2.2 * SIZE), mrate: .4 }, S => { B = S; disc(p, 0, 7, 2.4, .8, { color: 0x2ad0c0, glow: 1.1 }); disc(p, 0, 7, 1.7, 1, { color: 0x8affea, glow: 1.4 }); disc(p, 0, 7, 1.1, 1.3, { color: 0x081014 }); disc(p, .5, 7.6, .35, 1.6, { color: 0xffffff, glow: 2.4 }); for (const g of S.parts) g.translate(-p.x, -p.y, -p.z).scale(SIZE, SIZE, SIZE).translate(p.x, p.y, p.z); B = K; });
      post(p);
    },
    parasol(p) {
      const f = on(p), c = [0xff5a6a, 0xfff0d8];
      part(p, { move: 'spin', to: p, mrate: .06 }, () => { for (let i = 0; i < 12; i++) { B.add(new THREE.SphereGeometry(6.6, 3, 6, i / 12 * TAU, TAU / 12, 0, 1.25).scale(1, .75, 1), { color: c[i % 2], glow: .5, at: f(0, 5) }); const a = i / 12 * TAU; B.add(new THREE.OctahedronGeometry(.32), { color: 0xffd080, glow: 2.4, at: [p.x + Math.cos(a) * 6.2, p.y + 6.2, p.z + Math.sin(a) * 6.2] }); } line(p, [[0, 10.4], [0, -1]], .4, { color: BRASS }); });
    },

    // The fish swims a small round over its shop.

    fish(p) {
      const o = { color: 0xffa03a, glow: 1.6 }, hub_ = p.clone().addScaledVector(sf, -4.5);
      part(p, { move: 'spin', to: hub_, mrate: .055, mamp: .8 }, () => { line(p, [...arcs(7, .7, Math.PI - .7, 10, 0, 2.5), ...arcs(7, Math.PI + .7, TAU - .7, 10, 0, 11.5), [8.6, 9.6], [8.6, 4.4], [5.3, 7]], .55, o); disc(p, -3, 7.8, .6, .6, o); for (const x of [-.6, 1, 2.6]) line(p, arcs(1.3, -1.1, 1.1, 5, x - .8, 7), .28, { color: 0xff6a3a, glow: 1.5 }); });
      part(p, { fx: 'run', phase: .2, rate: .5, amp: 2 }, () => { for (let i = 0; i < 4; i++) B.add(new THREE.TorusGeometry(.5 + i * .12, .12, 4, 10), { color: 0x9ae8ff, glow: 1.4, at: hub_.clone().add(new V(Math.sin(i * 2) * .8, 2 + i * 3, 0)) }); });
    },

    // The hourglass runs for a minute, then it turns over.

    hourglass(p) {
      const f = on(p), c = f(0, 6.45), T = 1 / 60;
      part(p, { move: 'flip', to: c, mrate: T, mamp: SHOW }, () => { for (const y of [0, 12]) B.drum(p.x, p.y + y, p.z, 4.2, 4.2, .9, { seg: 6, color: BRASS, gloss: .7, glow: .25 }); ring(3, a => B.bar(p.clone().add(new V(Math.cos(a) * 3.7, .5, Math.sin(a) * 3.7)), p.clone().add(new V(Math.cos(a) * 3.7, 12.2, Math.sin(a) * 3.7)), .3, { color: BRASS }), .4); for (const k of [-1, 1]) for (const y of [2.2, 4.4]) B.add(new THREE.TorusGeometry(y * .74, .12, 4, 20).rotateX(Math.PI / 2), { color: 0x9ad8ff, glow: 1.1, at: f(0, 6.45 + k * y) }); });
      part(p, { move: 'drain', to: c, mrate: T, mamp: 0 }, () => B.add(new THREE.ConeGeometry(3, 5, 20).rotateX(Math.PI), { color: 0xffd48a, glow: .95, at: f(0, 8.95) }));
      part(p, { move: 'drain', to: f(0, 1), mrate: T, mamp: 1 }, () => B.add(new THREE.ConeGeometry(3.2, 4.6, 20), { color: 0xffd48a, glow: .95, at: f(0, 3.3) }));
      part(p, { fx: 'breathe', rate: 2, amp: .6 }, () => line(p, [[0, 6.4], [0, 1]], .22, { color: 0xffe6a8, glow: 2 }));
    },
  };
  const SHOPS = [
    [.78, 58, 17, 'rib', 'CLOCK', 'clock', 0xffd48a], [.52, -62, 19, 'geo', 'TEETH', 'tooth', 0xf4f0e6], [.42, 70, 21, 'geo', 'OLD EARTH', 'globe', 0x8ac8ff],
    [.24, -96, 15, 'hex', 'KEYS', 'key', 0xffc04a], [-.12, -94, 18, 'rib', 'EYES', 'eye', 0x6affd8], [-.42, -66, 20, 'geo', 'PARASOLS', 'parasol', 0xff8a90],
    [-.72, -58, 16, 'hex', 'LIVE FISH', 'fish', 0xffa03a], [-.8, 54, 16, 'geo', 'LOST TIME', 'hourglass', 0x9ad8ff],
  ];
  const gallery = (p0, p1, tone) => {
    K.tube([[p0.x, p0.z], [p1.x, p1.z]], 2.6, { windows: true, band: 0, rib: 6, nodes: false });
    const d = p1.clone().sub(p0), L = d.length(), n = Math.round(L / 7), s = new V(-d.z / L, 0, d.x / L);
    for (let i = 0; i <= n; i++) for (const k of [-1, 1]) K.lampBulb(up(p0.clone().lerp(p1, i / n).addScaledVector(s, k * 1.5), 4.35), .24);
    for (let i = 1; i < n; i += 3) { const m = p0.clone().lerp(p1, i / n).addScaledVector(s, (i % 2 ? 1 : -1) * 5), y = at(m.x, m.z); K.box(m.x, y - .5, m.z, 6, 4.6, 5, { color: HUE.patch, kind: 5, yaw: face(-d.z, d.x), win: 1.2 }); K.box(m.x, y + 4.1, m.z, 6.3, .35, 5.3, { color: tone, glow: .5, yaw: face(-d.z, d.x) }); }
  };
  SHOPS.forEach(([k, v, R, type, name, emblem, tone], i) => {
    const p = spot(k, v), g0 = spot(k, Math.sign(v) * (hub(k) ? 32 : 9)), g1 = spot(k, v - Math.sign(v) * R * .95), poor = i % 4 === 3;
    const d = K.dome(p.x, p.z, R, { type, poor, color: poor ? HUE.patch : 0xb9b3a7, h: type === 'hex' ? .5 : .62, collar: 5.5, yaw: SHOW + (type === 'hex' ? TAU / 12 : 0), ring: 1.7, ringColor: tone, win: 1.3 });
    K.drum(p.x, d.apex - 1.4, p.z, 5, 3.6, 2.4, { seg: 12, color: HUE.iron, kind: 2, gloss: .5 });
    EMBLEM[emblem](new V(p.x, d.apex + 1.6, p.z)); A.glow(new V(p.x, d.apex + 17, p.z), 24, tone, { k: .2, rate: .15, phase: i / 8 });

    // Each dome wears its own dress: painted stripes, odd patches, a spiral of bulbs, or pipes and tanks.

    const hx = type === 'hex', sk = (a, b, o = .25) => { const k = hx ? .9 : 1; return new V(p.x + Math.cos(a) * Math.cos(b) * (R * k + o), d.top - .3 + Math.sin(b) * (d.H * (hx ? .93 : 1) + o), p.z + Math.sin(a) * Math.cos(b) * (R * k + o)); }, dress = i % 4;
    if (dress === 0) for (let m = 0; m < 12; m++) for (let k = 0; k < 6; k++) K.beam(sk(m / 12 * TAU, k / 6 * 1.35), sk(m / 12 * TAU, (k + 1) / 6 * 1.35), R * .26 * Math.cos((k + .5) / 6 * 1.35), .3, { color: m % 2 ? tone : 0x7a5a48, gloss: .2, glow: .06 });
    if (dress === 1 || dress === 3) for (let m = 0; m < 26; m++) { const a = rnd() * TAU, b = .1 + rnd() * .9, w = 1.6 + rnd() * 3, c = [0x8a6a4a, 0x6f7a80, 0x9a4a3a, 0x4f6a5a, 0xb09a70][m % 5]; K.beam(sk(a, b, .2), sk(a + rnd() * .04, b + w / R, .2), w * (.7 + rnd() * .7), .4, { color: c, kind: 2, gloss: .3 }); }
    if (dress === 2) for (let m = 0; m < 90; m++) { const b = m / 90 * 1.35, a = m * .24; F.put({ fx: 'run', phase: (m % 9) / 9, rate: .8, amp: 2.4 }, S => S.add(new THREE.OctahedronGeometry(.42), { color: m % 3 ? 0xffd08a : tone, glow: 2.1, at: sk(a, b, .5) })); }
    if (dress === 3 || dress === 0) for (let m = 0; m < 3; m++) { const a = Math.atan2(sf.z, sf.x) + 1.4 + m * .5, q = new V(p.x + Math.cos(a) * (R + 4), 0, p.z + Math.sin(a) * (R + 4)); q.y = at(q.x, q.z); K.drum(q.x, q.y - .4, q.z, 1.7, 1.7, 5.4, { seg: 12, color: [HUE.foil, 0x8a5a3a, 0x5a7a78][m], kind: 2 }); K.drum(q.x, q.y + 5, q.z, 1.7, .4, .9, { seg: 12, color: HUE.iron }); K.bar(new V(q.x, q.y + 4.4, q.z), sk(a, .22), .25, { color: HUE.iron }); }
    for (let m = 0; m < 5; m++) { const a = m * 1.27 + i, v = sk(a, .85); K.drum(v.x, v.y - .5, v.z, 1.1, .8, 1.7, { seg: 8, color: HUE.iron, kind: 2 }); K.drum(v.x, v.y + 1.2, v.z, 1.3, 1.3, .3, { seg: 8, color: 0x2a2826 }); }
    { const a = i * 2.1, v = sk(a, .5); K.bar(v, v.clone().add(new V(0, 9 + i % 3 * 3, 0)), .14, { px: .9 }); K.beacon(v.clone().add(new V(0, 9.4 + i % 3 * 3, 0)), HUE.ruby, { size: .6, mode: 'blink', rate: .4 }); }

    // Two or three little domes crowd each shop: stock rooms, workshops and the owner's bed.

    for (let j = 0; j < 2 + i % 2; j++) {
      const a = Math.atan2(-sf.z, -sf.x) + (j - .5 - i % 2 * .5) * 1.25, r = 6 + rnd() * 4, l = R + r * .8 + 3, x = p.x + Math.cos(a) * l, z = p.z + Math.sin(a) * l;
      if (Math.abs(new V(x, 0, z).sub(mid(k)).dot(new V(-along(k).z, 0, along(k).x))) < 18 + r || g0.distanceTo(new V(x, 0, z)) < r + 8) continue;
      K.dome(x, z, r, { type: ['geo', 'rib', 'hex'][(i + j) % 3], poor: j % 2 === 1, color: j % 2 ? HUE.patch : 0xb9b3a7, win: 1.1, ring: 1.2, ringColor: tone });
      K.pool(x, z, r * 2.6, .24);
    }

    // The sign stands on a porch in front of the dome, over a lit door.

    const s = p.clone().addScaledVector(sf, R * 1.02 + 2.4), y = at(s.x, s.z);
    K.box(s.x, y - .5, s.z, 12, 5.6, 6, { color: HUE.crete, kind: poor ? 5 : 4, yaw: SHOW });
    const f = s.clone().addScaledVector(sf, 3.2); K.box(f.x, y + .2, f.z, 7, 3.4, .4, { color: tone, glow: .9, yaw: SHOW });
    const w = K.letters(name, { at: new V(f.x, y + 7.6, f.z), yaw: SHOW, size: 3.6, color: tone, mode: i % 3 === 1 ? 'holo' : 'lit', glow: i % 3 === 1 ? 1.3 : 2 });
    K.box(f.x, y + 5.3, f.z, w + 1.6, .4, .6, { color: tone, glow: 1.2, yaw: SHOW });
    for (const q of [-1, 1]) K.bar(new V(f.x + sr.x * w * .5 * q, y + 4.5, f.z + sr.z * w * .5 * q), new V(f.x + sr.x * w * .5 * q, y + 9.8, f.z + sr.z * w * .5 * q), .12, { px: .8 });
    // The porch: a striped awning, a rim of chasing bulbs, crates, a mat of light, and customers in suits at the lock.

    const pq = (x, h, o) => new V(f.x + sr.x * x + sf.x * o, y + h, f.z + sr.z * x + sf.z * o), pb = (x, h, o, w_, h_, d_, l, S = K) => { const q = pq(x, h, o); S.box(q.x, q.y, q.z, w_, h_, d_, { yaw: SHOW, ...l }); };
    for (let m = 0; m < 8; m++) { K.beam(pq(-5.6 + m * 1.6, 5, 0), pq(-5.6 + m * 1.6, 4, 3.4), 1.6, .18, { color: m % 2 ? 0xe8ddc8 : tone, glow: .22 }); F.put({ fx: 'run', phase: (m % 4) / 4, rate: 1.1, amp: 2.2 }, S => pb(-5.6 + m * 1.6, 3.6, 3.5, .5, .5, .4, { color: 0xffe0a0, glow: 2 }, S)); }
    for (const m of [-1, 1]) K.bar(pq(m * 6, -.5, 3.3), pq(m * 6, 4.1, 3.3), .14, { color: HUE.iron }); pb(0, -.3, 4, 14, .5, 8, { color: 0x5a5148, kind: 2 }); pb(0, .22, 5.2, 5, .06, 3, { color: tone, glow: .5 });
    for (let m = 0; m < 7; m++) { const q = pq((m % 2 ? 1 : -1) * (8 + rnd() * 4), 0, -1 + rnd() * 6), z = 1.1 + rnd() * 1.2; K.box(q.x, at(q.x, q.z) - .1, q.z, z * 1.3, z, z, { yaw: rnd() * 3, color: [0x8a6a44, HUE.foil, 0x6b3a2e, 0x3f5a58][m % 4] }); }
    for (let m = 0; m < 4; m++) { const q = pq(-3 + m * 1.9, .2, 3.6 + (m % 2) * 2.6); person(near, K, q.x, q.y, q.z, SHOW + Math.PI + (m - 1.5) * .3, { s: 1.05, color: [0xe8e4d8, 0xd89a4a, 0xc8ccd4][m % 3], trim: tone }); }
    { const q = pq(3, .2, 7), e = pq(rnd() * 10 - 5, .2, 24 + rnd() * 8); e.y = at(e.x, e.z) + .1; F.put({ move: 'shuttle', to: e.sub(q), mphase: rnd(), mrate: .02 }, S => person(S, K, q.x, q.y, q.z, SHOW, { s: 1.05, color: 0xe8e4d8, trim: tone })); }
    const c = new THREE.Color(tone); K.pool(f.x + sf.x * 6, f.z + sf.z * 6, 26, .5, [c.r, c.g, c.b]); K.pool(p.x, p.z, R * 2.3, .26);
    gallery(g0, g1, tone);
  });

  await K.rest();

  // ---------- Eliza's Toolbox ----------

  // A small smooth dome at the end of its own gallery. A bay window shows two figures in evening dress, and a brass
  // toolbox with a heart for a keyhole stands on the roof.

  const ROSE = 0xff8ab4, VIO = 0xb48aff, ED = K.dome(EP.x, EP.z, 15, { type: 'rib', h: .66, collar: 6, yaw: SHOW, color: 0xa89cb0, ribs: 20, ribColor: 0xb89ac8, ring: 1.6, ringColor: ROSE, win: .5 }), ey = at(EP.x, EP.z);
  gallery(spot(EK, 9), spot(EK, 71), ROSE);
  const bay = (x, h, o) => new V(EP.x, ey + h, EP.z).addScaledVector(sr, x).addScaledVector(sf, o);
  const slab = (x, h, o, w, H, d, look) => { const p = bay(x, h, o); return K.box(p.x, p.y, p.z, w, H, d, { yaw: SHOW, ...look }); };
  slab(0, -.6, 16.5, 19, 1.4, 9, { color: 0x4a3f52, gloss: .5 }); slab(0, 7.6, 16.3, 19.6, 1, 9.2, { color: 0x4a3f52, gloss: .5 });
  slab(0, .8, 15.7, 18, 6.8, .5, { color: 0x7a3f68, glow: .7 }); slab(0, .8, 16.1, 5.6, 6.6, .3, { color: 0xffc0d4, glow: .55 });
  for (const x of [-9.2, -3.1, 3.1, 9.2]) slab(x, .8, 20.4, .35, 6.9, .35, { color: BRASS, gloss: .7, glow: .25 });
  slab(0, 7.9, 21.05, 19.8, .35, .3, { color: ROSE, glow: 1.6 }); slab(0, .5, 21.1, 19.6, .25, .3, { color: VIO, glow: 1.4 });
  for (const x of [-6.1, 6.1]) slab(x, .8, 20.4, 5.8, 1.5, .12, { color: 0xe8d8e8, glow: .35 });

  // The figures: Eve in a long dress, Adonis in a suit.

  const figure = (x, dress) => {
    const q = (h, y0, r0, r1, c, g = .1) => { const p = bay(x, 1.6 + y0, 18.4); K.drum(p.x, p.y, p.z, r0, r1, h, { seg: 12, color: c, glow: g }); };
    q(.7, -.8, 1.7, 1.5, 0xf0e0d0, .7);
    if (dress) { q(2.2, 0, .95, .38, 0xb0203a, .35); q(1.05, 2.2, .38, .5, 0xb0203a, .35); } else { q(2.1, 0, .42, .5, 0x1c2234, .06); q(1.35, 2.1, .46, .68, 0x1c2234, .06); }
    q(.35, dress ? 3.25 : 3.45, .17, .17, 0xe0b090, .25);
    const h = bay(x, 1.6 + (dress ? 3.95 : 4.15), 18.4); K.add(new THREE.SphereGeometry(.42, 12, 10), { color: 0xe0b090, glow: .25, at: h });
    K.add(new THREE.SphereGeometry(.46, 12, 8, 0, TAU, 0, 1.6), { color: dress ? 0x2a1a18 : 0x6a4a2a, glow: .05, at: h.clone().addScaledVector(sf, -.08).setY(h.y + .06) });
    for (const k of [-1, 1]) { const s = bay(x + k * (dress ? .5 : .66), 1.6 + (dress ? 3.1 : 3.3), 18.4), e = bay(x + k * (dress ? .85 : .8), 1.6 + 1.7, 18.7); K.bar(s, e, .15, { color: dress ? 0xe0b090 : 0x1c2234, glow: dress ? .25 : .06 }); }
  };
  figure(-6, true); figure(6, false);

  // The box on the roof, its lid half open on a warm light.

  const tb = new V(EP.x, ED.apex + 1.2, EP.z), t = on(tb), tbox = (x, y, o, w, h, d, look) => { const p = t(x, y, o); return K.box(p.x, p.y, p.z, w, h, d, { yaw: SHOW, ...look }); };
  K.drum(tb.x, ED.apex - 1.2, tb.z, 4.5, 3.6, 2.2, { seg: 16, color: 0x4a3f52 });
  tbox(0, 0, 0, 8.4, 3.6, 4.4, { color: BRASS, gloss: .75, glow: .22 }); tbox(0, 3.1, 0, 7.6, .8, 3.8, { color: 0xffc0d4, glow: 1.5 });
  K.beam(t(-4.2, 5.4, -1.1), t(4.2, 5.4, -1.1), 3.9, .7, { color: BRASS, gloss: .75, glow: .22 }); line(tb, arcs(1.7, 0, Math.PI, 8, 0, 5.8).map(([x, y]) => [x, y, -1.1]), .35, { color: BRASS, glow: .4 });
  line(tb, [[0, .7, 2.45], [-1.1, 2, 2.45], [-.9, 2.6, 2.45], [-.35, 2.65, 2.45], [0, 2.2, 2.45], [.35, 2.65, 2.45], [.9, 2.6, 2.45], [1.1, 2, 2.45], [0, .7, 2.45]], .22, { color: 0xff4a7a, glow: 2.2 });
  { const s = bay(0, 10.6, 20.6); K.letters('ELIZA\u0027S TOOLBOX', { at: s, yaw: SHOW, size: 1.9, color: 0xffb0cc, mode: 'lit', glow: 1.7 }); }
  slab(0, 8.6, 20.2, .3, 1.1, .3, { color: BRASS }); slab(-7, 8.6, 20.2, .3, 1.1, .3, { color: BRASS }); slab(7, 8.6, 20.2, .3, 1.1, .3, { color: BRASS });
  { const p = bay(0, 0, 30); K.pool(p.x, p.z, 27, .22, [1, .5, .7]); K.pool(EP.x, EP.z, 32, .2, [.8, .55, 1]); }

  // ---------- stations and yards ----------

  // One platform at each end of the arcade. Its lock faces the next site on the line.

  for (const [k, dx, dz, name] of [[1, SITES.lunacent.x - site.x, SITES.lunacent.z - site.z, 'LUNACENT'], [-1, SITES.docklands.x - site.x, SITES.docklands.z - site.z, 'DOCKLANDS']]) {
    const e = mid(k), L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, yaw = face(ux, uz), q = r => [e.x + ux * r, e.z + uz * r], [x, z] = q(30), y = at(x, z), side = Math.sign(sf.x * Math.cos(yaw) + sf.z * Math.sin(yaw)) || 1, n = new V(Math.cos(yaw) * side, 0, Math.sin(yaw) * side);
    K.tube([q(-3), q(14)], 4, { windows: true, nodes: false }); K.box(x, y - .8, z, 24, 2.6, 34, { color: HUE.block, kind: 4, yaw }); K.box(x, y + 1.8, z, 13, 6.4, 30, { color: 0x4a4650, win: 1.6, yaw }); K.box(x, y + 8.6, z, 20, .9, 35, { color: HUE.crete, kind: 4, yaw }); K.box(x, y + 9.7, z, 1.2, .5, 34, { color: site.accent, glow: 1.6, yaw });
    for (const u of [-14, -5, 5, 14]) for (const s of [-1, 1]) { const p = new V(x + ux * u + Math.cos(yaw) * 9 * s, y + 1.5, z + uz * u + Math.sin(yaw) * 9 * s); K.bar(p, p.clone().setY(y + 8.8), .3, { color: 0xbfd8ff, glow: .5, kind: 6 }); }
    const [lx, lz] = q(56); K.lock(lx, lz, yaw, { s: 1.4 }); K.tube([q(46), q(52)], 3.4, { nodes: false });
    K.letters(name, { at: new V(x, y + 11.6, z).addScaledVector(n, 8), yaw: face(n.x, n.z), size: 3, color: 0xdceaff, mode: 'lit' }); K.pool(x, z, 52, .5, [.7, .85, 1]);
  }

  // Delivery yards behind the arcade: two pads, crates and gas bottles, and three patched domes where the owners live.

  for (const [k, v, R, l] of [[.02, -118, 15, 'emerald'], [.72, -108, 12, 'ruby']]) { const p = spot(k, v); K.pad(p.x, p.z, R, { light: l, mark: 'cross' }); K.pool(p.x, p.z, R * 2.2, .35); }
  for (const [k, v, R] of [[-.5, -124, 11], [-.66, 108, 12], [.96, 72, 9], [-.62, -100, 8]]) { const p = spot(k, v); K.dome(p.x, p.z, R, { type: 'geo', poor: true, locks: 1, win: .9 }); K.pool(p.x, p.z, R * 2.4, .3); }
  K.tube([spot(-.62, -100), spot(-.5, -124)], 1.6); K.tube([spot(-.8, 54), spot(-.66, 108)], 1.6);
  for (let i = 0; i < 70; i++) {
    const k = lerp(-.85, .9, rnd()), v = (rnd() < .5 ? -1 : 1) * (13 + rnd() * 9), p = spot(k, v), s = .9 + rnd() * 1.5;
    if (Math.abs(k) < .22 || SHOPS.some(o => Math.abs(o[0] - k) < .05) || Math.abs(k - EK) < .05) continue;
    near.box(p.x, at(p.x, p.z) - .2, p.z, s * 1.5, s, s, { yaw: rnd() * 3, color: [0x8a6a44, HUE.foil, 0x6b3a2e, 0x3f5a58][i % 4] });
  }

  // A rover hauls crates between the two pads, and Eliza's heart beats.

  { const a = spot(.05, -104), b = spot(.68, -100); a.y = at(a.x, a.z) + .1; b.y = at(b.x, b.z) + .1; F.put({ move: 'shuttle', to: b.clone().sub(a), mrate: .018 }, S => rover(S, K, a.x, a.y, a.z, face(b.x - a.x, b.z - a.z), { s: 1.3, color: 0xc87a3a, load: 0x6b3a2e })); }
  A.glow(new V(EP.x, ED.apex + 4, EP.z), 16, ROSE, { k: .4, rate: .8 }); { const p = bay(0, 5, 24); A.glow(p, 14, 0xff9ac0, { k: .22, rate: .1 }); }

  // Old Earth's globe is a hologram: today's map under turning clouds, city lights on the night side, scan lines and a
  // thin blue rim of air. The pictures are the sky's own, drawn small, and load when the camera comes near.

  const tex = () => { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  const maps = { uDay: { value: tex() }, uNightMap: { value: tex() }, uCloud: { value: tex() } };
  const holo = new THREE.Mesh(new THREE.SphereGeometry(ball.r, 48, 32), new THREE.ShaderMaterial({
    uniforms: { uTime: K.light.uTime, uNight: K.light.uNight, ...maps },
    vertexShader: 'varying vec2 vUv; varying vec3 vN, vP; void main() { vUv = uv; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uTime, uNight; uniform sampler2D uDay, uNightMap, uCloud; varying vec2 vUv; varying vec3 vN, vP;
      float h(float x) { return fract(sin(x * 91.7) * 43758.5); }
      void main() {
        vec3 n = normalize(vN), eye = normalize(cameraPosition - vP); float nv = max(dot(n, eye), 0.), turn = uTime * .02;
        vec2 u = vec2(vUv.x - turn, vUv.y); vec2 dx = dFdx(vUv), dy = dFdy(vUv);
        vec3 day = textureGrad(uDay, u, dx, dy).rgb, lamps = textureGrad(uNightMap, u, dx, dy).rgb; float cl = textureGrad(uCloud, vec2(vUv.x - turn * 1.3, vUv.y), dx, dy).r;
        vec3 side = normalize(cross(vec3(0., 1., 0.), eye)), sun = normalize(eye * .3 - side * .85 + vec3(0., .35, 0.)); float lit = smoothstep(-.12, .35, dot(n, sun));
        day = day * day * vec3(1.5, 1.45, 1.5) + day * .12;
        vec3 c = mix(lamps * vec3(2.2, 1.6, .9) + vec3(.01, .02, .05), day + cl * .3, lit) + vec3(.12, .4, 1.) * pow(1. - nv, 3.) * .9;
        float px = fwidth(vP.y) * 3.4, line = mix(.84 + .16 * sin(vP.y * 21. - uTime * 3.), .9, smoothstep(.8, 2.4, px * 6.)), band = exp(-40. * abs(fract(vP.y * .03 - uTime * .08) - .5));
        c = c * line + vec3(.05, .16, .3) * band; c *= .96 + .04 * h(floor(uTime * 12.));
        gl_FragColor = vec4(c * mix(.62, .8, uNight), 1.);
        #include <colorspace_fragment>
      }`,
  }));
  holo.position.copy(ball.at); holo.rotation.z = -.3; holo.userData.noShadow = true; K.group.add(holo);
  A.add(new THREE.SphereGeometry(ball.r * 1.07, 32, 20).translate(ball.at.x, ball.at.y, ball.at.z), 'holo', 0x4a9aff, { k: .1 });
  let asked = false;
  const load = () => { asked = true; for (const [k, f] of [['uDay', 'earth-day-4096'], ['uNightMap', 'earth-night-4096'], ['uCloud', 'earth-clouds-2048']]) { const im = new Image(); im.onload = () => { const t = maps[k].value; t.image.getContext('2d').drawImage(im, 0, 0, 1024, 512); t.needsUpdate = true; }; im.src = new URL(`../../${f}.jpg`, import.meta.url).href; } };


  await K.rest();

  // Moving parts stay inside this ball, so the renderer may skip them when it is out of view.

  for (const m of [F.done(9000), A.done(9000)]) { m.geometry.boundingSphere = new THREE.Sphere(new V(K.center[0], at(...K.center), K.center[1]), 640); m.frustumCulled = true; }
  return { update(t, dt, cam, d) { F.show(d); A.show(d); holo.visible = d < 6000; if (!asked && d < 4000) load(); } };
}
