// The Courtesy. The first landing site, 1969. Shapes, names and text are INVENTED.
// The descent stage follows the real one: an eight-sided body on four legs, 9.4 m from foot to foot.

import { SUN, SUNLIT } from '../ground.js';

export const site = { x: 5600, z: 1400, accent: 0xffffff };

const RING = 260, D = [-.9903, .1392], M = [-.1392, -.9903], YAW = Math.atan2(D[1], D[0]);
const BLACK = 0x18191c, RIB = 0x303236, IRON = 0x54565a, BRASS = 0xa8843c;

export default function build(K) {
  const { THREE, V, HUE, P, at, rnd, lerp, TAU } = K, [X, Z] = K.center, Y = at(X, Z);
  K.place({
    name: 'The Courtesy', kicker: 'The first landing site, 1969', at: P(X - 40, 2, Z + 8), view: { dist: 84, az: 106, pol: 85 },
    text: 'Nobody walks here. The gallery rides on a rail round the site, always on the side away from the sun, so its shadow never falls on the footprints.',
  });

  // r is the distance from the old spacecraft toward the gallery, o the distance across the gallery.

  const W = (r, o, y) => new V(X + D[0] * r + M[0] * o, y, Z + D[1] * r + M[1] * o);
  const bx = (S, r, o, y, w, h, d, c = {}) => { const p = W(r, o, y); return S.box(p.x, p.y, p.z, w, h, d, { yaw: YAW, ...c }); };
  const iron = { color: IRON, gloss: .45 }, black = { color: BLACK, gloss: .12 }, rib = { color: RIB, gloss: .25 }, amber = g => ({ color: HUE.amber, glow: g });

  // ---------- the rail ----------

  let high = -1e9;
  for (let i = 0; i < 180; i++) high = Math.max(high, at(X + Math.cos(i / 180 * TAU) * RING, Z + Math.sin(i / 180 * TAU) * RING));
  const rail = high + 1.5;
  const hoop = (r0, r1, y, h, o) => K.add(new THREE.LatheGeometry([[r0, 0], [r1, 0], [r1, h], [r0, h], [r0, 0]].map(p => new THREE.Vector2(...p)), 192), { ...o, at: [X, y, Z] });
  for (const r of [RING - 4, RING + 4]) { hoop(r - .22, r + .22, rail - .5, .5, { color: 0x85868a, gloss: .9 }); hoop(r - .8, r + .8, rail - .95, .42, iron); }
  K.ring(240, a => {
    const x = X + Math.cos(a) * RING, z = Z + Math.sin(a) * RING;
    K.box(x, rail - 1.5, z, 12, .5, 1.3, { color: HUE.basalt, gloss: .2, yaw: a });
    for (const k of [-1, 1]) { const px = X + Math.cos(a) * (RING + k * 4), pz = Z + Math.sin(a) * (RING + k * 4), g = at(px, pz) - 1.5; K.box(px, g, pz, 1.7, rail - 1.55 - g, 1.9, { color: HUE.block, kind: 3, gloss: 0, yaw: a }); }
  });

  // ---------- the gallery: a black beam that narrows from the truck to a dark room with twelve seats ----------

  // The beam, its truck and its counterweight are one part that turns about the old spacecraft.

  const floor = Y + 12, wide = r => lerp(3.6, 9, (r - 70) / 190), tall = r => lerp(3, 7, (r - 70) / 190);
  function taper(S, r0, r1, o, grow = 0, n = [1, 1, 1]) {
    const g = new THREE.BoxGeometry(1, 1, 1, ...n), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const r = lerp(r0, r1, p.getX(i) + .5), v = W(r, -p.getZ(i) * (wide(r) + grow * 2), lerp(floor - .9 - grow, floor + tall(r) + grow, p.getY(i) + .5));
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    S.add(g, o);
  }
  const plates = [], deck = rail + 3.4, cr = 292, cy = floor + 2.6;
  const gallery = K.part(S => {
    taper(S, 81, 276, black);
    for (let i = 0; i < 20; i++) { const r = 86 + i * 9.2; if (r < 252) taper(S, r - .3, r + .3, rib, .24); }
    for (const k of [-1, 1]) {
      S.beam(W(83, k * (wide(83) / 2 + .1), floor + .75), W(250, k * (wide(250) / 2 + .1), floor + .75), .3, .34, amber(1.5));
      S.beam(W(81, k * (wide(81) / 2 - .3), floor + tall(81) + .16), W(274, k * (wide(274) / 2 - .3), floor + tall(274) + .16), .3, .3, rib);
      S.beam(W(81, k * (wide(81) / 2 - .5), floor - 1.2), W(250, k * (wide(250) / 2 - .5), floor - 1.2), .5, .6, rib);
    }
    S.beam(W(84, 0, floor - 1.02), W(246, 0, floor - 1.02), 1.2, .3, { color: 0x20262c, gloss: 1 });

    // The room at the tip is open toward the site behind a clear pane.

    bx(S, 75.8, 0, floor - .9, 11, .7, 4, black);
    bx(S, 75.6, 0, floor + 2.7, 11.6, .45, 4.4, black);
    for (const k of [-1, 1]) bx(S, 76, k * 1.9, floor - .15, 10, 2.8, .25, black);
    for (const [o, y, w, h] of [[0, 2.45, 4, .2], [0, -.1, 4, .2], [-1.92, 0, .2, 2.5], [1.92, 0, .2, 2.5]]) bx(S, 70.4, o, floor + y, .3, h, w, iron);
    bx(S, 80.6, 0, floor + .1, .4, 2.2, 3.2, amber(.16));
    for (let i = 0; i < 12; i++) { const r = 72.4 + (i / 3 | 0) * 1.7, o = (i % 3 - 1) * 1.05; bx(S, r, o, floor - .15, .5, .5, .55, rib); bx(S, r + .28, o, floor + .37, .1, .6, .55, rib); }

    // ---------- the truck: sixteen wheels on two rails, and four legs that carry the beam ----------

    for (const k of [-1, 1]) for (const e of [-1, 1]) {
      const r = RING + e * 4, turn = Math.atan2(k * 9, r), c = q => { const a = turn + q / r; return W(Math.cos(a) * r, Math.sin(a) * r, rail); };
      for (const q of [-4.8, -1.6, 1.6, 4.8]) {
        const p = c(q); p.y += 1.4;
        const u = new V(p.x - X, 0, p.z - Z).normalize();
        S.bar(p.clone().addScaledVector(u, -.42), p.clone().addScaledVector(u, .42), 1.4, { color: 0x77787b, gloss: .8, seg: 20, open: false });
        S.bar(p.clone().addScaledVector(u, -.95), p.clone().addScaledVector(u, .95), .4, { ...iron, seg: 10, open: false });
      }
      for (const d of [-.8, .8]) { const a = c(-6.2), b = c(6.2), u = new V(D[0], 0, D[1]).multiplyScalar(d); a.y += 1.7; b.y += 1.7; S.beam(a.add(u), b.add(u), .28, 1.5, iron); }
      bx(S, r, k * 9, rail + 2.75, 3.2, .8, 6, iron);
      S.beam(W(RING + e * 5, k * 10, deck + 1.6), W(RING + e * 3.6, k * 4.9, floor - 1), 1.7, 1.7, iron);
      S.beam(W(RING + e * 5, k * 2, deck + 1.6), W(RING + e * 3.6, k * 4.9, floor + 1.5), .6, .6, iron);
    }
    bx(S, RING, 0, deck + .2, 15, 1.9, 27, { ...iron });
    for (const k of [-1, 1]) { bx(S, RING, k * 13.9, deck + .5, 10, 1.2, .5, rib); bx(S, RING, k * 4.75, floor - .6, 12, 6.4, .8, { ...iron }); }
    bx(S, RING, 0, floor - 1.9, 13, .9, 11, iron);
    bx(S, RING + 3, -8, deck + 2.1, 4, 3, 4, iron);
    for (const k of [-1, 1]) bx(S, RING + 3, -8 + k * 2.02, deck + 3.5, 2.6, .8, .2, amber(1.1));

    // ---------- the counterweight: a stack of blocks in an iron cradle ----------

    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) for (let k = 0; k < 6; k++) {
      if (i > 0 && i < 5 && j > 0 && j < 5 && k > 0 && k < 5) continue;
      const c = new THREE.Color(0xbdb7ab).multiplyScalar(.6 + .3 * rnd()), jig = (rnd() - .5) * .16;
      bx(S, cr + (i - 2.5) * 3, (k - 2.5) * 3 + jig, cy - 9 + j * 3, 2.86, 2.86, 2.86, { color: c.getHex(), gloss: 0 });
      if (k == 0 || k == 5) plates.push([cr + (i - 2.5) * 3, Math.sign(k - 2) * (7.5 + 1.62) + jig, cy - 9 + j * 3 + .85, 0, Math.sign(k - 2)]);
      if (i == 5) plates.push([cr + 7.5 + 1.6, (k - 2.5) * 3 + jig, cy - 9 + j * 3 + .85, 1, 1]);
    }
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      bx(S, cr + a * 9.9, b * 9.9, cy - 10.4, 1, 20.8, 1, iron);
      S.beam(W(cr + a * 9.9, b * 9.9, cy + 10), W(cr + a * 1.5, b * 1.5, cy + 13.4), .8, .8, iron);
    }
    for (const y of [cy - 10.9, cy + 9.3]) for (const k of [-1, 1]) { bx(S, cr, k * 9.95, y, 20.6, .9, .8, iron); bx(S, cr + k * 9.95, 0, y - .06, .8, .9, 19, iron); }
    bx(S, cr, 0, cy - 10.6, 19, .9, 19, rib);
    for (const k of [-1, 1]) { bx(S, cr, k * 10.5, cy - 10.6, 15, .3, .35, amber(1.3)); }
    for (const k of [-1, 1]) { S.beam(W(268, k * 3.6, floor + 6.8), W(cr + 1, k * 1.8, cy + 13.2), 1, 1.3, iron); S.beam(W(268, k * 4.2, floor - 1), W(cr - 9.6, k * 9.4, cy - 9.8), .9, .9, iron); }
  });

  // ---------- how visitors arrive: a tram stop, a half-buried tube and a lit stair tower beside the truck ----------

  const stop = [4950, 1400], foot = W(RING + 14, 22, 0), sy = at(...stop);
  K.can(new V(4932, sy + 17.4, 1396), new V(4968, sy + 17.4, 1405), { light: 1.6 });
  for (const k of [-1, 0, 1]) for (const e of [-1, 1]) K.beam(P(4950 + k * 14 - e * 1.6, -2, 1400.5 + k * 3.5 + e * 7), new V(4950 + k * 14, sy + 13.2, 1400.5 + k * 3.5 + e * 2.6), .9, .9, iron);
  K.box(4968, sy - 3, 1411, 7, 23, 7, { color: IRON, kind: 2, win: 1.1, yaw: .24 });
  const path = [new V(4968, 0, 1411), new V(5120, 0, 1372), new V(foot.x - 6, 0, foot.z)];
  for (let i = 0; i < 2; i++) {
    const a = path[i], b = path[i + 1], n = Math.ceil(a.distanceTo(b) / 48);
    for (let j = 0; j < n; j++) { const p = a.clone().lerp(b, j / n), q = a.clone().lerp(b, (j + 1) / n); p.y = at(p.x, p.z) + .7; q.y = at(q.x, q.z) + .7; K.can(p, q, { r: 2.5, color: 0x5d5b57, light: .9 }); }
  }
  K.drum(path[1].x, at(path[1].x, path[1].z) - 2, path[1].z, 5, 4.6, 6.4, { color: HUE.block, kind: 3, gloss: 0 });
  const fy = at(foot.x, foot.z);
  bx(K, RING + 14, 22, fy - 2, 7, floor + 5.4 - fy, 7, { ...iron, kind: 2 });
  for (let i = 0; i < 4; i++) for (const k of [-1, 1]) bx(K, RING + 14, 22 + k * 3.55, fy + 2.4 + i * 3.6, 4.4, .5, .4, amber(1.2));
  bx(K, RING + 14, 22, floor + 3.5, 8, .8, 8, black);
  K.beam(W(RING + 12, 19, floor + 1), W(RING + 6, 5, floor + 1), 3.4, 3, black);
  K.beam(W(RING + 10.2, 18.6, floor + .9), W(RING + 4.3, 5.6, floor + .9), .3, .3, amber(1.3));
  K.pool(foot.x - 16, foot.z, 32, .5);
  for (const [x, z, len, yaw] of [[4880, 1462, 60, .3], [4918, 1476, 60, .3], [4870, 1330, 60, 1.8], [5010, 1470, 60, .3]]) { K.hall(x, z, len, yaw); K.pool(x - Math.sin(yaw) * len * .6, z + Math.cos(yaw) * len * .6, 40, .6); }
  K.pool(4962, 1420, 46, .8);

  // ---------- the descent stage, 1969 ----------

  const sc = [0xa8813c, 0x9a7434, 0xb58f4c, 0x8a6a34], dark = { color: 0x1c1b1b, gloss: .3 }, strut = { color: 0x9c7c42, gloss: .5, seg: 7 }, alu = { color: 0x84857f, gloss: .5 };
  const o = (r, a, y) => new V(X + Math.cos(a) * r, Y + y, Z + Math.sin(a) * r), front = Math.PI;

  const corner = [-.32, .32].flatMap(k => [0, 1, 2, 3].map(q => q * TAU / 4 + k)).sort((a, b) => a - b);

  // The stage and what lies round it are too small for the colony's shadow map, so their shadows are painted below.

  const stage = K.part(S => {

    // Each of the eight sides is a panel of crumpled foil, or a flat dark plate over the tanks' bays.

    for (let i = 0; i < 8; i++) {
      const a = corner[i], b = corner[(i + 1) % 8] + (i == 7 ? TAU : 0), A = o(2.36, a, 0), B = o(2.36, b, 0), out = o(1, (a + b) / 2, 0).sub(new V(X, Y, Z)), nx = 12, ny = 8, foil = i % 2 == 0;
      const v = Array.from({ length: nx + 1 }, (_, s) => Array.from({ length: ny + 1 }, (_, t) => A.clone().lerp(B, s / nx).setY(Y + 1.45 + t / ny * 1.62).addScaledVector(out, s % nx && t % ny ? (rnd() - .5) * (foil ? .13 : .05) : 0)));
      const pos = [], col = [], c = new THREE.Color();
      for (let s = 0; s < nx; s++) for (let t = 0; t < ny; t++) {
        c.set(foil || t < 2 ? sc[rnd() * 4 | 0] : s < 6 ? 0x232222 : 0x6d6c68).multiplyScalar(.8 + .35 * rnd());
        for (const q of [v[s][t], v[s + 1][t + 1], v[s + 1][t], v[s][t], v[s][t + 1], v[s + 1][t + 1]]) { pos.push(q.x, q.y, q.z); col.push(c.r, c.g, c.b); }
      }
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      S.add(g, { gloss: foil ? .7 : .35 });
      S.beam(A.clone().setY(Y + 3.1), B.clone().setY(Y + 3.1), .12, .12, alu);
      S.beam(A.clone().setY(Y + 1.43), B.clone().setY(Y + 1.43), .12, .1, dark);
    }
    const plate = (y, c) => { const g = new THREE.BufferGeometry(), p = []; for (let i = 0; i < 8; i++) { const a = o(2.3, corner[i], y), b = o(2.3, corner[(i + 1) % 8], y); p.push(X, Y + y, Z, b.x, b.y, b.z, a.x, a.y, a.z); } S.add(g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), c); };
    plate(3.02, { color: 0x3a3733, gloss: .25 }); plate(1.5, dark);

    // The cut bolts, blast shield and torn foil on the deck are what the ascent stage left when it flew.

    S.drum(X, Y + 3.04, Z, .75, .62, .14, { color: 0x24211f, gloss: .2, seg: 20 });
    for (let i = 0; i < 4; i++) { const p = o(1.5, i * TAU / 4 + TAU / 8, 3.04); S.drum(p.x, p.y, p.z, .1, .07, .34, { ...alu, seg: 8 }); }
    for (let i = 0; i < 4; i++) S.beam(o(.8, i * TAU / 4, 3.1), o(2.2, i * TAU / 4, 3.1), .1, .12, dark);
    S.drum(X, Y + .42, Z, .76, .3, 1.12, { color: 0x35302b, gloss: .4, seg: 24, open: true });

    for (let i = 0; i < 4; i++) {
      const a = i * TAU / 4, pad = o(4.35, a, 0), py = at(pad.x, pad.z) - Y, knee = o(3.55, a, 1.3), top = o(2.42, a, 2.95);
      S.bar(top, o(4.3, a, py + .28), .1, { ...strut, seg: 9 });
      S.bar(top.clone().lerp(o(4.3, a, py + .28), .02), knee, .14, { ...strut, seg: 9 });
      for (const k of [-1, 1]) {
        S.bar(o(2.36, a + k * .32, 1.55), knee, .06, strut);
        S.bar(o(2.36, a + k * .32, 2.9), top, .055, strut);
        S.bar(o(2.36, a + k * .32, 1.55), top, .05, strut);
      }
      S.drum(pad.x, pad.y + py - .05, pad.z, .36, .47, .2, { color: 0x9a7434, gloss: .6, seg: 18 });
      S.add(new THREE.SphereGeometry(.14, 8, 6), { ...alu, at: [pad.x, pad.y + py + .24, pad.z] });
      if (i !== 2) S.sag(o(4.6, a, py + .1), o(6.1, a + .1, py + .1), .02, .06, 4, alu);
    }

    // The front leg carries the porch, the nine rungs and a small steel plaque.

    const L0 = o(2.62, front, 2.85), L1 = o(3.92, front, .95), side = new V(0, 0, 1);
    for (const k of [-.24, .24]) S.bar(L0.clone().addScaledVector(side, k), L1.clone().addScaledVector(side, k), .025, alu);
    for (let i = 0; i < 9; i++) { const p = L0.clone().lerp(L1, (i + .5) / 9); S.bar(p.clone().addScaledVector(side, -.24), p.clone().addScaledVector(side, .24), .02, alu); }
    S.beam(o(2.4, front, 3.18), o(3.2, front, 3.18), .85, .06, alu);
    for (const k of [-.42, .42]) { S.bar(o(2.4, front, 3.2).addScaledVector(side, k), o(2.5, front, 3.9).addScaledVector(side, k), .02, alu); S.bar(o(2.5, front, 3.9).addScaledVector(side, k), o(3.2, front, 3.75).addScaledVector(side, k), .02, alu); S.bar(o(3.2, front, 3.75).addScaledVector(side, k), o(3.2, front, 3.2).addScaledVector(side, k), .02, alu); }
    const pq = L0.clone().lerp(L1, .5); S.beam(pq.clone().add(new V(.05, -.12, 0)), pq.clone().add(new V(-.07, .12, 0)), .3, .02, { color: 0xa9aaa6, gloss: .9 });
  });

  // ---------- what the crew left ----------

  const g = (x, z, h = 0) => new V(X + x, at(X + x, Z + z) + h, Z + z);
  const FLAG = [7, 6], TV = [-15, -9.5], TESTS = [2.5, 16.5];
  const f0 = g(...FLAG, .09), f1 = g(FLAG[0] + 1.5, FLAG[1] + 1.8, .06), fv = f1.clone().sub(f0).normalize(), fw = new V(fv.z, 0, -fv.x);
  const tv = g(...TV, 1.35), t0 = g(...TESTS), lr = g(TESTS[0] + 4.2, TESTS[1] - 1.6, .02), dots = [];
  // The flag's cloth lies in folds over a stone, bleached almost white, with two faded bands.

  const cl = (s, t) => { const u = f1.clone().addScaledVector(fv, -t * .95).addScaledVector(fw, s * 1.5); u.y = at(u.x, u.z) + .05 + .4 * THREE.MathUtils.smoothstep(t * .5 + (1 - s) * .5, .2, .85) + .17 * Math.abs(Math.sin(s * 8 + t * 3.1)) * (.55 + .45 * Math.sin(s * 3 + t * 5)); return u; };

  const props = K.part(n => {
    n.bar(f0, f1, .025, alu); n.bar(f1, f1.clone().addScaledVector(fw, 1.45), .018, alu);
    const cloth = [], dye = [], tones = [0xa9a59c, 0x8a5f58, 0xa9a59c, 0x5f6b80, 0xa9a59c].map(c => new THREE.Color(c));
    for (let s = 0; s < 14; s++) for (let t = 0; t < 5; t++) for (const [a, b] of [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]) { const p = cl((s + a) / 14, (t + b) / 5), c = tones[t]; cloth.push(p.x, p.y, p.z); dye.push(c.r, c.g, c.b); }
    n.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(cloth, 3)).setAttribute('color', new THREE.Float32BufferAttribute(dye, 3)), { gloss: 0, glow: .08 });
    for (let i = 0; i < 3; i++) n.bar(g(TV[0] + Math.cos(i * 2.1) * .5, TV[1] + Math.sin(i * 2.1) * .5, -.05), tv, .018, alu);
    n.box(tv.x, tv.y, tv.z, .3, .18, .16, alu); n.bar(tv.clone().add(new V(.14, .09, 0)), tv.clone().add(new V(.34, .09, .04)), .05, { ...dark, open: false });
    { let p = tv.clone().setY(at(tv.x, tv.z) + .05); for (let i = 1; i <= 12; i++) { const q = g(lerp(TV[0], -2.6, i / 12) + Math.sin(i * 1.3) * .5, lerp(TV[1], -1.2, i / 12) + Math.cos(i * 1.7) * .5, .05); n.bar(p, q, .02, { color: 0x8c897f, seg: 4 }); p = q; } }
    n.box(t0.x, t0.y - .05, t0.z, .7, .3, .6, alu);
    for (const k of [-1, 1]) n.beam(t0.clone().add(new V(k * .5, .3, 0)), t0.clone().add(new V(k * 1.5, .75, 0)), 1.1, .04, { color: 0x1c2233, gloss: .8 });
    n.beam(lr.clone().add(new V(-.2, .12, 0)), lr.clone().add(new V(.16, .42, 0)), .6, .07, alu);
    for (let i = 0; i < 25; i++) n.box(lr.x - .15 + (i / 5 | 0) * .075, lr.y + .22 + (i / 5 | 0) * .06, lr.z - .22 + i % 5 * .11, .06, .05, .07, { color: 0x4c5560, gloss: 1 });
    for (const [x, z, w, h, d] of [[-4.6, 2.4, .62, .3, .5], [-5.4, 2.9, .62, .3, .5], [-3.7, 3.1, .4, .25, .3], [-6.3, 1.7, .32, .14, .2], [1.8, -3.4, .5, .12, .4]]) { const p = g(x, z, -.05); dots.push([p.x, p.y + h / 2, p.z, (w + d) / 4]); n.box(p.x, p.y, p.z, w, h, d, { ...alu, yaw: rnd() * 3 }); }
    for (let i = 0; i < 70; i++) { const a = rnd() * TAU, r = 7 + rnd() * 42, p = g(Math.cos(a) * r, Math.sin(a) * r), q = .08 + rnd() ** 3 * .5; dots.push([p.x, p.y + q * .1, p.z, q * .5]); n.add(new THREE.IcosahedronGeometry(q, 0).scale(1, .6, 1), { color: 0x77736b, gloss: 0, at: [p.x, p.y + q * .1, p.z] }); }
  });

  // The trodden soil is one painted layer, 96 x 48 m. It reaches farther west, where the long shadows fall. Each print
  // has a dark wall toward the sun and a bright one beyond.

  const SPAN = [96, 48], MID = [-12, 4], px = K.quality === 'low' ? 16 : 32, cv = document.createElement('canvas'), c2 = cv.getContext('2d');
  cv.width = SPAN[0] * px; cv.height = SPAN[1] * px;
  c2.scale(px, px); c2.translate(SPAN[0] / 2 - MID[0], SPAN[1] / 2 - MID[1]); c2.lineCap = 'round';
  for (let i = 0; i < 90; i++) { const a = rnd() * TAU, r = 5 + rnd() * 14; c2.strokeStyle = `rgba(172,166,154,${.05 + rnd() * .08})`; c2.lineWidth = .1 + rnd() * .4; c2.beginPath(); c2.moveTo(Math.cos(a) * 1.2, Math.sin(a) * 1.2); c2.lineTo(Math.cos(a) * r, Math.sin(a) * r); c2.stroke(); }
  const LAD = [-4.7, .2], walks = [[LAD, [-4, 4.6], [1.5, 7.4], FLAG, 4], [LAD, [-9, -3], TV, 3], [LAD, [-5.5, 7], [-1.5, 13], TESTS, 5], [TESTS, [5, 16.6], [6.7, 14.9], 3], [LAD, [-3.6, 4.6], [1, 5.4], [4.8, 3], [5.2, -2.6], [1, -5.2], [-4, -4], 2], [[5.2, -2.6], [18, -6], [33, -4], 2], [LAD, [-9, 2.6], [-13, 6], [-9, 8.5], [-5.5, 7], 2]];
  const step = (x, z, a, foot) => {
    c2.save(); c2.translate(x - Math.sin(a) * foot * .13, z + Math.cos(a) * foot * .13); c2.rotate(a + (rnd() - .5) * .25);
    const k = .65 + .35 * rnd();
    c2.rotate(-a); c2.translate(-.045, 0); c2.rotate(a); c2.fillStyle = `rgba(226,218,202,${k})`; c2.beginPath(); c2.ellipse(0, 0, .25, .12, 0, 0, TAU); c2.fill();
    c2.rotate(-a); c2.translate(.08, 0); c2.rotate(a); c2.fillStyle = `rgba(20,20,22,${k * .95})`; c2.beginPath(); c2.ellipse(0, 0, .19, .065, 0, 0, TAU); c2.fill(); c2.restore();
  };
  const curves = walks.map(w => [new THREE.CatmullRomCurve3(w.slice(0, -1).map(p => new V(p[0], 0, p[1]))), w.at(-1)]);
  for (const [w, a, al] of [[3.2, 0, .035], [2, 0, .05], [1.1, 0, .06]]) for (const [c] of curves) { c2.strokeStyle = `rgba(48,45,42,${al})`; c2.lineWidth = w; c2.beginPath(); c.getPoints(40).forEach((p, i) => i ? c2.lineTo(p.x, p.z) : c2.moveTo(p.x, p.z)); c2.stroke(); }
  for (const [c, times] of curves) for (let k = 0; k < times; k++) {
    const len = c.getLength(), shift = (rnd() - .5) * 1.3, m = len / .72 | 0;
    for (let i = 0; i < m; i++) { const u = (i + rnd() * .3) / m, p = c.getPointAt(Math.min(u, 1)), d = c.getTangentAt(Math.min(u, 1)); step(p.x - d.z * shift + (rnd() - .5) * .16, p.z + d.x * shift + (rnd() - .5) * .16, Math.atan2(d.z, d.x) + (k % 2 ? Math.PI : 0), i % 2 ? 1 : -1); }
  }
  for (const [x, z, r, m] of [[...LAD, 1.8, 60], [...FLAG, 1.4, 26], [...TESTS, 1.8, 36], [...TV, 1.2, 18]]) for (let i = 0; i < m; i++) { const a = rnd() * TAU, q = Math.sqrt(rnd()) * r; step(x + Math.cos(a) * q, z + Math.sin(a) * q, rnd() * TAU, 1); }

  // Shadows on the painted layer. A ball of radius r throws an ellipse, or half of one if it
  // touches the ground, and a rod is a row of balls.

  const tan = SUN.y / Math.hypot(SUN.x, SUN.z), fall = [-SUN.x / SUN.y, -SUN.z / SUN.y], turnS = Math.atan2(SUN.z, SUN.x);
  const land = (x, y, z) => { let h = at(x, z), u = 0; for (let i = 0; i < 6; i++) { u += (Math.max(y - h, 0) - u) * .7; h = at(x + fall[0] * u, z + fall[1] * u); } return [x + fall[0] * u - X, z + fall[1] * u - Z]; };
  const ball = (x, y, z, r) => { const [a, b] = land(x, y, z), low = y - at(x, z) < r ? 1 : 0; c2.beginPath(); c2.ellipse(a, b, r / tan, r, turnS, low * TAU / 4, TAU - low * TAU / 4); c2.fill(); };
  const rod = (a, b, r) => { const n = Math.ceil(a.distanceTo(b) / .05); for (let i = 0; i <= n; i++) ball(lerp(a.x, b.x, i / n), lerp(a.y, b.y, i / n), lerp(a.z, b.z, i / n), r); };
  c2.fillStyle = '#08080a';
  for (let y = 1.45; y <= 3.12; y += .03) { c2.beginPath(); for (const a of corner) { const p = o(2.36, a, y); c2.lineTo(...land(p.x, p.y, p.z)); } c2.fill(); }
  for (let i = 0; i < 4; i++) {
    const a = i * TAU / 4, pad = o(4.35, a, 0), py = at(pad.x, pad.z) - Y, top = o(2.42, a, 2.95), knee = o(3.55, a, 1.3), foot = o(4.3, a, py + .2);
    rod(top, foot, .12); rod(foot.clone().setY(pad.y + py), foot, .4);
    for (const k of [-1, 1]) { rod(o(2.36, a + k * .32, 1.55), knee, .06); rod(o(2.36, a + k * .32, 1.55), top, .05); }
  }
  rod(o(0, 0, .6), o(0, 0, 1.4), .6); rod(o(2.4, front, 3.2), o(3.2, front, 3.2), .1); rod(o(2.8, front, 3.2), o(2.8, front, 3.85), .04);
  rod(f0, f1, .03); for (let i = 0; i <= 30; i++) for (let j = 0; j <= 20; j++) { const p = cl(i / 30, j / 20); ball(p.x, p.y, p.z, .05); }
  rod(g(...TV), tv, .05); ball(tv.x, tv.y + .09, tv.z, .12); rod(t0, t0.clone().setY(t0.y + .35), .35); rod(lr, lr.clone().setY(lr.y + .3), .25);
  for (const k of [-1, 1]) rod(t0.clone().add(new V(k * .5, .3, 0)), t0.clone().add(new V(k * 1.5, .75, 0)), .1);
  for (const d of dots) ball(...d);

  const soil = new THREE.PlaneGeometry(...SPAN, 72, 36).translate(MID[0], MID[1], 0).rotateX(Math.PI / 2), sp = soil.attributes.position;
  for (let i = 0; i < sp.count; i++) { const x = X + sp.getX(i), z = Z + sp.getZ(i); sp.setXYZ(i, x, at(x, z) + .06, z); }
  soil.computeVertexNormals();
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.flipY = false;
  const prints = new THREE.Mesh(soil, K.lit(new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide }), {
    key: 'prints', emit: `float mu = max(abs(dot(normalize(vWN), normalize(cameraPosition - vWP))), .04);
      totalEmissiveRadiance += diffuseColor.rgb * sunlit(vWP) * (.08 / (.08 + mu) * 1.25 + .05) * 1.7;`,
  }));
  prints.userData.noShadow = true; K.group.add(prints);

  // ---------- the names on the counterweight, and the brass counter of laps on the truck ----------

  const nc = document.createElement('canvas'), t2 = nc.getContext('2d'), COLS = 4, ROWS = 32; nc.width = 1024; nc.height = 1024;
  const FIRST = ['Amara', 'Jonas', 'Li Wen', 'Petra', 'Samuel', 'Noor', 'Ilse', 'Tadeo', 'Mirembe', 'Oskar', 'Priya', 'Callum', 'Yuki', 'Dragan', 'Lucia', 'Femi'], LAST = ['Oyelaran', 'Brandt', 'Zhao', 'Halvorsen', 'Quispe', 'Haddad', 'Marek', 'Ferreira', 'Nakato', 'Lindqvist', 'Raman', 'Doyle'];
  t2.textAlign = 'center'; t2.textBaseline = 'middle';
  for (let i = 0; i < 128; i++) {
    const x = i % 4 * 256, y = (i >> 2) * 32, last = i == 127;
    t2.fillStyle = last ? '#a8843c' : '#6a665f'; t2.fillRect(x, y, 256, 32);
    t2.font = '600 23px Georgia, serif'; t2.fillStyle = last ? '#1a1206' : '#d8d2c4';
    t2.fillText(last ? 'LAPS 1147' : `${FIRST[i * 7 % 16]} ${LAST[(i * 5 + (i >> 4)) % 12]}`, x + 128, y + 17, 240);
  }
  const np = [], nn = [], nu = [];
  const sign = (r, off, y, across, k, w, h, i) => {
    const p = W(r, off, y), out = across ? new V(D[0], 0, D[1]) : new V(M[0] * k, 0, M[1] * k), right = new V(out.z, 0, -out.x), a = p.clone().addScaledVector(right, -w / 2), b = p.clone().addScaledVector(right, w / 2), u = i % 4 / 4, v = 1 - (i >> 2) / 32;
    for (const [q, dy, uu, vv] of [[a, 0, u, v - 1 / 32], [b, 0, u + .25, v - 1 / 32], [b, h, u + .25, v], [a, 0, u, v - 1 / 32], [b, h, u + .25, v], [a, h, u, v]]) { np.push(q.x, q.y + dy, q.z); nn.push(out.x, 0, out.z); nu.push(uu, vv); }
  };
  plates.forEach(([r, off, y, across, k], i) => sign(r, off, y, across, k, 2.5, .34, i % 127));
  bx(K, RING + 4, 13.9, deck + 2.1, 3.4, 1.1, .5, { color: BRASS, gloss: .8 });
  sign(RING + 4, 14.4, deck + 2.3, 0, 1, 3, .6, 127);
  const nm = new THREE.CanvasTexture(nc); nm.colorSpace = THREE.SRGBColorSpace; nm.anisotropy = 8;
  const names = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(np, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(nu, 2)), K.lit(new THREE.MeshStandardMaterial({ map: nm, roughness: .8 }), { key: 'names', emit: 'totalEmissiveRadiance += diffuseColor.rgb * .17;' }));
  names.userData.noShadow = true;

  // ---------- the moving shadow, and the amber line from far off ----------

  // A plain copy of the gallery is pressed flat along the sun's direction onto the ground at every frame.

  const shade = K.part(S => {
    const slab = (r, off, y, w, h, d, n) => { const p = W(r, off, y + h / 2); S.add(new THREE.BoxGeometry(w, h, d, ...n).rotateY(-YAW), { at: p }); };
    taper(S, 70, 276, {}, 0, [28, 6, 1]);
    slab(cr, 0, cy - 10.9, 20.6, 24, 20.6, [4, 14, 4]);
    slab(RING, 0, deck - .9, 15, 3, 27, [2, 2, 4]);
    for (const k of [-1, 1]) for (const e of [-1, 1]) { slab(RING + e * 4.3, k * 7.5, deck + 1, 1.7, floor - deck, 3.4, [1, 6, 1]); slab(RING + e * 4, k * 9, rail, 2, 3, 12, [1, 2, 3]); }
  });
  shade.material = new THREE.ShaderMaterial({
    uniforms: { ...K.light, uSunDir: { value: SUN } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
    vertexShader: `${SUNLIT} uniform vec3 uSunDir;
      float land(vec2 p) { return (max(abs(p.x), abs(p.y)) < uHalfD * .98 ? texture2D(uHD, p / uHalfD * .5 + .5).r : texture2D(uHC, p / uHalfC * .5 + .5).r) - dot(p, p) / 3474800.; }
      void main() {
        vec3 p = (modelMatrix * vec4(position, 1.)).xyz; vec2 q = p.xz; float u = 0.;
        for (int i = 0; i < 5; i++) { u = mix(u, max(p.y - land(q), 0.), .7); q = p.xz - uSunDir.xz / uSunDir.y * u; }
        vec3 g = vec3(q.x, land(q) + .15, q.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(g + normalize(cameraPosition - g) * 2., 1.);
      }`,
    fragmentShader: 'void main() { gl_FragColor = vec4(vec3(.05), 1.); }',
  });

  // The knee line and the end pane keep about a pixel and a half of width at any distance. Each vertex knows the
  // direction of its line, its side and half the line's real width.

  const dp = [], da = [], dl = [], line = (a, b, r) => { const d = b.clone().sub(a).normalize(); for (const [p, k] of [[a, -1], [a, 1], [b, 1], [a, -1], [b, 1], [b, -1]]) { dp.push(p.x, p.y, p.z); da.push(d.x, d.y, d.z); dl.push(k, r); } };
  for (const k of [-1, 1]) line(W(83, k * (wide(83) / 2 + .25), floor + .75), W(250, k * (wide(250) / 2 + .25), floor + .75), .17);
  line(W(70.2, -1.8, floor + 1.2), W(70.2, 1.8, floor + 1.2), 1);
  const dash = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)).setAttribute('aDir', new THREE.Float32BufferAttribute(da, 3)).setAttribute('aSide', new THREE.Float32BufferAttribute(dl, 2)), new THREE.ShaderMaterial({
    uniforms: { uPx: { value: .001 } }, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aDir; attribute vec2 aSide; uniform float uPx;
      void main() {
        vec3 p = (modelMatrix * vec4(position, 1.)).xyz, e = p - cameraPosition, d = mat3(modelMatrix) * aDir;
        p += normalize(cross(d, e) + 1e-5) * aSide.x * max(aSide.y, length(e) * uPx * .8) - normalize(e) * .8;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: 'void main() { gl_FragColor = vec4(1.7, .82, .28, 1.); }',
  }));
  dash.userData.noShadow = true;

  for (const m of [gallery, names, shade, dash]) { m.geometry.translate(-X, 0, -Z); m.geometry.computeBoundingSphere(); }
  gallery.add(names, shade, dash);
  gallery.position.set(X, 0, Z);
  shade.frustumCulled = dash.frustumCulled = false;

  // The map speeds up the gallery's creep. With a visitor close by it swings from the west to the south and back. It
  // never enters the sunny half of the rail, so its shadow stays off the footprints. FAR is the end of its swing.

  const FAR = 1.65, REST = 8, SWING = 42, LOOP = 2 * (REST + SWING), ease = k => k * k * k * (k * (6 * k - 15) + 10);
  let clock = 0;

  return {

    // d is the camera's distance from the spacecraft. The fine layers come and go with it.

    update(t, dt, cam, d) {
      props.visible = d < 900; stage.visible = d < 4000; prints.visible = d < 1600; names.visible = d < 900; shade.visible = d < 3000; dash.visible = d > 300;
      dash.material.uniforms.uPx.value = 2 / (cam.projectionMatrix.elements[5] * innerHeight * Math.min(devicePixelRatio, 2));
      if (d > 1500 && clock < REST) return;
      clock = (clock + Math.min(dt, .25)) % LOOP;
      const u = clock - REST, k = u < 0 ? 0 : u < SWING ? u / SWING : u < SWING + REST ? 1 : 1 - (u - SWING - REST) / SWING;
      gallery.rotation.y = FAR * ease(k);
    },
  };
}
