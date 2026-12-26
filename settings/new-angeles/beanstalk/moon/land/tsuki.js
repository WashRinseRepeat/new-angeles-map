// Tsuki-no-Miyako, the Japanese module. A town of tiled roofs steps down into a bowl in the rock under one glass dome.
// The Sky Shinto Temple stands in the middle on tall bundled pillars with one long stair, after the old tales of the
// high shrine of Izumo. Its great torii stands outside on the bare soil to the north, and the Earth hangs in it.
// Shapes INVENTED.

import { SITES } from '../layout.js';
import { station, person, folk } from './tranquility.js';
import { grove, petalfall, water, koi, leafy, motes } from './jinteki.js';

export const site = { ...SITES.tsuki, accent: 0xff6a5a };

const RED = 0xc8371f, TILE = [0x52606e, 0x5d6975, 0x495665, 0x63605c], WOOD = [0x5a4232, 0x473428, 0x6b5340], PLASTER = [0xcfc4ae, 0xbfb39c, 0xd8cfbd], PAPER = 0xffc27a, STONE = 0x7c786f;

export default async function build(K) {
  const { THREE, V, HUE, at, rnd, lerp, TAU } = K, [X, Z] = K.center, Y = at(X, Z), R = 140, near = K.near(900), pick = a => a[rnd() * a.length | 0];
  const p = (x, y, z) => new V(X + x, Y + y, Z + z);

  K.place({
    name: 'Tsuki-no-Miyako', kicker: 'The Japanese module', district: site.district, at: p(0, 20, -14), view: { dist: 245, az: 34, pol: 77 },
    text: [
      'Tsuki-no-Miyako is the Japanese module of Heinlein, a small town in a bowl cut into the rock. Tiled roofs step down four terraces under a single glass dome, and paper lanterns hang on lines over the lanes. The Sky Shinto Temple stands in the middle on tall pillars, under three roofs of green tile. In the evening shift people climb its one long stair in their work clothes to look at the Earth.',
      'The founders came from Japan together in the first mining boom. They named the module after the capital of the Moon in the Tale of the Bamboo Cutter, in which a girl found inside a glowing stalk grows up and goes home to the Moon. Bamboo lines the main passages, where it freshens the air, and the cuttings feed the food vats. One stalk glows. Outside the north lock, a path of lanterns and stone foxes leads to a great torii with the Earth hanging in it. Jinteki surprised everyone by building its offices elsewhere, but many of its staff live here and commute.',
    ],
  });

  // ---------- the bowl: four terraces of stone, cut into the rock ----------

  K.hole(X, Z, R - 4);
  const T = [[R - 1, 108, -2], [108, 82, -9], [82, 54, -16], [54, 0, -22]];
  T.forEach(([r1, r0, h], i) => {
    const g = new THREE.RingGeometry(Math.max(r0, .01), r1, 72, 1).rotateX(-Math.PI / 2);
    K.add(g, { color: [0x857d70, 0x8a8172, 0x82796b, 0x958b7a][i], gloss: .05, glow: .035, at: [X, Y + h, Z] });
    K.add(new THREE.CylinderGeometry(r1, r1, i ? T[i - 1][2] - h + .5 : 4, 72, 1, true), { color: STONE, kind: 3, at: [X, Y + h + (i ? (T[i - 1][2] - h + .5) / 2 : 2), Z] });
    if (i) for (let k = 0; k < 72; k++) { const a = k / 72 * TAU, b = (k + 1) / 72 * TAU; K.beam(p(Math.cos(a) * r1, T[i - 1][2] + 1.1, Math.sin(a) * r1), p(Math.cos(b) * r1, T[i - 1][2] + 1.1, Math.sin(b) * r1), .3, .3, { color: RED, glow: .12 }); }
  });
  const level = r => T.find(([, r0]) => r >= r0)[2];
  K.glass(X, Z, R, { h: .54, collar: 5, win: .7, ribs: 24, rings: 3, tint: 0xffa45c, glow: 1.25, ribColor: 0x8d5a4a, ribGlow: .25 });

  // ---------- houses ----------

  // A gabled tile roof, its ridge along the front. The slopes sag a little and the eaves lift.

  const roof = (S, x, y, z, w, d, h, yaw, o = {}) => {
    const f = [-Math.sin(yaw), Math.cos(yaw)], s = [Math.cos(yaw), Math.sin(yaw)], prof = [[-1, .06], [-.72, .16], [-.36, .5], [0, 1], [.36, .5], [.72, .16], [1, .06]], pos = [];
    const v = (e, k, lift = 0) => { const q = prof[k][0] * d / 2, flare = Math.abs(e) > .9 ? h * .07 : 0; return new V(x + s[0] * e * w / 2 + f[0] * q, y + prof[k][1] * h + flare + lift, z + s[1] * e * w / 2 + f[1] * q); };
    const E = [-1, -.6, .6, 1];
    for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) for (const l of [0, -.45]) { const a = v(E[i], k, l), b = v(E[i + 1], k, l), c = v(E[i + 1], k + 1, l), e = v(E[i], k + 1, l); for (const q of [a, b, c, a, c, e]) pos.push(q.x, q.y, q.z); }
    for (const e of [-1, 1]) for (let k = 0; k < 6; k++) for (const q of [v(e, k), v(e, k, -.45), v(e, k + 1), v(e, k + 1), v(e, k, -.45), v(e, k + 1, -.45)]) pos.push(q.x, q.y, q.z);
    for (const k of [0, 6]) for (let i = 0; i < 3; i++) for (const q of [v(E[i], k), v(E[i], k, -.45), v(E[i + 1], k), v(E[i + 1], k), v(E[i], k, -.45), v(E[i + 1], k, -.45)]) pos.push(q.x, q.y, q.z);
    S.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), { gloss: .75, ...o });

    // The lanterns under the eaves warm the lowest tiles.

    if (o.town) { const g = S.parts.at(-1), q = g.attributes.position, l = g.attributes.aLook, c = g.attributes.color, warm = new THREE.Color(0xb07a48); for (let i = 0; i < q.count; i++) { const k = (1 - THREE.MathUtils.clamp((q.getY(i) - y) / h, 0, 1)) ** 1.6; l.setY(i, .05 + .3 * k); c.setXYZ(i, lerp(c.getX(i), warm.r, k * .55), lerp(c.getY(i), warm.g, k * .55), lerp(c.getZ(i), warm.b, k * .55)); } for (const k of [0, 6]) S.beam(v(-1, k, -.3), v(1, k, -.3), .14, .2, { color: 0xffa65c, glow: .9 }); }
    S.beam(v(-1, 3, .15), v(1, 3, .15), h * .16 + .2, h * .12 + .3, { color: o.ridge ?? 0xa3adb5, gloss: .7, glow: o.ridge ? 0 : .16 });
    if (o.ribs) for (let i = 0, n = w / 1.8 | 0; i < n; i++) for (const k of [1, 2, 3, 4]) { const e = ((i + .5) / n * 2 - 1) * .96; near.beam(v(e, k, .06), v(e, k + 1, .06), .22, .16, { color: o.town ? 0x8797a6 : 0x6b7681, gloss: .7, glow: o.town ? .1 : 0 }); }
    return v;
  };
  const house = (x, y, z, w, d, two, yaw) => {
    const f = [-Math.sin(yaw), Math.cos(yaw)], s = [Math.cos(yaw), Math.sin(yaw)], q = (fw, o) => [x + f[0] * fw + s[0] * o, z + f[1] * fw + s[1] * o], h = two ? 6.6 : 3.7, wood = pick(WOOD), shop = rnd() < .45;
    K.box(x, y - .3, z, w, h + .6, d, { yaw, color: two || rnd() < .5 ? pick(PLASTER) : wood, gloss: .05 });
    const pane = (h0, h1, g) => { const [gx, gz] = q(d / 2 + .06, 0); K.box(gx, y + h0, gz, w * .86, h1, .2, { yaw, color: PAPER, glow: g }); const n = w / 1.5 | 0; for (let i = 0; i <= n; i++) { const [mx, mz] = q(d / 2 + .22, (i / n - .5) * w * .88); K.box(mx, y + h0 - .1, mz, .16, h1 + .2, .16, { yaw, color: wood }); } const [bx, bz] = q(d / 2 + .24, 0); K.box(bx, y + h0 + h1 * .55, bz, w * .88, .14, .14, { yaw, color: wood }); };
    pane(.5, 2.1, .5 + rnd() * .8); if (two) pane(4.4, 1.5, rnd() < .3 ? .1 : .4 + rnd() * .6);
    const [bx, bz] = q(-d / 2 - .05, 0); K.box(bx, y + h * .55, bz, w * .5, 1, .2, { yaw, color: PAPER, glow: .5 });
    if (two) { const [ex, ez] = q(d / 2 + .7, 0); K.beam(new V(ex - s[0] * w * .5, y + 3.4, ez - s[1] * w * .5), new V(ex + s[0] * w * .5, y + 3.4, ez + s[1] * w * .5), 2.2, .3, { color: pick(TILE), gloss: .4 }); }
    roof(K, x, y + h, z, w + 1.5, d + 2.8, 2.6 + rnd() * .9, yaw, { color: pick(TILE), ribs: true, town: true });
    if (shop) { const [nx, nz] = q(d / 2 + 1.3, 0); near.box(nx, y + 2.3, nz, w * .55, .9, .08, { yaw, color: pick([0x24406e, 0x7a2430, 0x2f5a42]) }); }
    for (const o of shop ? [-.42, .42] : [.42]) { const [lx, lz] = q(d / 2 + 1.3, w * o); K.drum(lx, y + 2, lz, .42, .42, 1, { seg: 8, color: shop ? 0xff4a2c : 0xffd9a0, glow: 1.9 }); }
  };

  const STAIRS = [.5, 1.15, 2.0, 2.65, 3.6, 4.15, 5.25, 5.9], gap = (a, m) => STAIRS.some(s => Math.abs(Math.atan2(Math.sin(a - s), Math.cos(a - s))) < m), groves = [], hung = [];
  T.slice(0, 3).forEach(([r1, r0, h], i) => {
    for (let row = 0; row < (i === 0 ? 1 : 1); row++) for (let a = .02; a < TAU - .03;) {
      const w = 7 + rnd() * 6, d = 8 + rnd() * 3, r = r1 - 4.5 - d / 2, da = (w + 1.1 + rnd() * .8) / r, m = a + da / 2;
      a += da;
      const front = Math.abs(Math.atan2(Math.sin(m - TAU / 4), Math.cos(m - TAU / 4)));
      if (gap(m, 5 / r + da / 2) || (i > 0 && front < 13 / r)) { groves.push([Math.cos(m) * (r + 2), h, Math.sin(m) * (r + 2)]); continue; }
      if (rnd() < .07) { groves.push([Math.cos(m) * r, h, Math.sin(m) * r]); continue; }
      house(X + Math.cos(m) * r, Y + h, Z + Math.sin(m) * r, w, d, rnd() < .6, K.face(-Math.cos(m), -Math.sin(m)));
    }
  });

  await K.rest();

  // Stone stairs join the terraces. Lanterns hang on lines over the lanes.

  for (const a of STAIRS) for (let i = 0; i < 3; i++) {
    const [, r0, h] = T[i], h1 = T[i + 1][2], n = 12, yaw = K.face(Math.cos(a), Math.sin(a));
    for (let k = 0; k < n; k++) { const r = r0 - .4 - k * .95; K.box(X + Math.cos(a) * r, Y + h1 - .2, Z + Math.sin(a) * r, 5, (h - h1) * (1 - (k + .5) / n) + .2, .96, { yaw, color: 0xa59b89 }); }
    for (const o of [-3.2, 3.2]) { const r = r0 + 1, x = Math.cos(a) * r - Math.sin(a) * o, z = Math.sin(a) * r + Math.cos(a) * o; K.box(X + x, Y + h, Z + z, .9, 1.6, .9, { color: 0x9a9385 }); K.box(X + x, Y + h + 1.6, Z + z, 1.1, .8, 1.1, { color: PAPER, glow: 2 }); K.box(X + x, Y + h + 2.45, Z + z, 1.7, .4, 1.7, { color: 0x8a8376 }); }
  }
  for (const [r, h, n] of [[113, -2, 26], [88, -9, 20], [60, -16, 14], [40, -22, 9]]) for (let i = 0; i < n; i++) {
    const a = i / n * TAU, b = (i + 1) / n * TAU, A = p(Math.cos(a) * r, h + 5.2, Math.sin(a) * r), B = p(Math.cos(b) * (r + 5), h + 5.2, Math.sin(b) * (r + 5));
    K.pool(A.x, A.z, r * .16 + 14, .55, [1, .62, .32]);
    K.bar(p(Math.cos(a) * r, h, Math.sin(a) * r), A, .1, { color: 0x3a2c22, px: .7, gone: 900 });
    for (let k = 1; k < 5; k++) { const q = A.clone().lerp(B, k / 5); q.y -= 1.4 * 4 * (k / 5) * (1 - k / 5); hung.push([q.x, q.y, q.z, rnd() * TAU, i % 3]); }
    near.sag(A, B, .03, .04, 5, { color: 0x2c2420 });
  }

  // Paper lanterns hang on the lines and sway. Origin at the hook.

  const lamps = K.copies(S => {
    S.add(new THREE.LatheGeometry([[.2, -1.32], [.42, -1.2], [.55, -.86], [.55, -.66], [.42, -.32], [.2, -.2]].map(q => new THREE.Vector2(...q)), 7), { color: 0xffffff, glow: 1.7 });
    for (const y of [-1.4, -.24]) S.drum(0, y, 0, .24, .24, .1, { seg: 6, color: 0x2a1c18 }); for (const y of [-.8]) S.drum(0, y, 0, .57, .57, .05, { seg: 7, color: 0x9a5a34, open: true });
    S.box(0, -.2, 0, .04, .22, .04, { color: 0x2a1c18 }).box(0, -1.8, 0, .1, .42, .1, { color: RED, glow: .4 });
  }, hung.map(([x, y, z]) => new THREE.Matrix4().setPosition(x, y, z)), { moving: true, dist: 1700 });
  hung.forEach((h, i) => lamps.setColorAt(i, new THREE.Color([0xff4a2c, 0xffb45e, 0xffb45e][h[4]])));

  // Larger lanterns rise slowly through the thin gravity, hang under the glass and sink again.

  const FLOAT = 46, floats = Array.from({ length: FLOAT }, (_, i) => { const r = Math.sqrt((i + .5) / FLOAT) * 100, a = i * 2.4; return [X + Math.cos(a) * r, Y + level(r) + 8, Z + Math.sin(a) * r, (i * .618) % 1, 20 + 26 * (1 - (r / 128) ** 2) + (r > 50 ? 6 : 14)]; });
  const sky = K.copies(S => { S.add(new THREE.LatheGeometry([[.9, 0], [1.25, .7], [1.2, 2], [.7, 2.7], [.05, 2.8]].map(q => new THREE.Vector2(...q)), 9), { color: 0xffffff, glow: 1 }); S.drum(0, -.05, 0, .92, .92, .16, { seg: 9, color: 0x5a2a18, open: true }); S.box(0, .1, 0, .5, .4, .5, { color: 0xffe0a0, glow: 3 }); }, floats.map(([x, y, z]) => new THREE.Matrix4().setPosition(x, y, z)), { moving: true, dist: 1700 }), SM = sky.instanceMatrix.array;
  floats.forEach((_, i) => sky.setColorAt(i, new THREE.Color([0xff9a4a, 0xffb868, 0xff7a4a][i % 3])));

  // Street things: food stalls, vending machines, benches, bicycles, sacks and pots of flowers along the house fronts.

  const spot = (r, a, f) => { const x = X + Math.cos(a) * r, z = Z + Math.sin(a) * r, y = Y + level(r), c = [Math.cos(a), Math.sin(a)]; f((o, i, h) => [x - c[1] * o - c[0] * i, y + h, z + c[0] * o - c[1] * i], K.face(-c[0], -c[1]), -a - TAU / 4); };
  for (const [r, n] of [[120.5, 15], [90, 10], [64.5, 7]]) for (let i = 0; i < n; i++) { const a = (i + .3 + rnd() * .4) / n * TAU; if (gap(a, 7 / r)) continue; spot(r, a, (q, yaw, turn) => {
    const cloth = pick([0xc8371f, 0x24507a, 0xd8a53a, 0x2f6a4c]), b = (o, d, h, w, H, D, c) => near.box(...q(o, d, h), w, H, D, { yaw, ...c });
    b(0, 0, 0, 3.4, 1.05, 1.3, { color: 0x6b4a34 }); b(0, 0, 1.05, 3.6, .12, 1.6, { color: 0xb08a5c }); b(0, -.3, 1.9, 3, .5, .3, { color: PAPER, glow: .8 });
    for (const o of [-1.7, 1.7]) for (const d of [-.8, .8]) b(o, d, 0, .1, 2.9, .1, { color: 0x3a2a20 });
    for (let k = 0; k < 6; k++) b(-1.75 + k * .7, 0, 2.85, .7, .12, 2.6, { color: k % 2 ? 0xe4dac4 : cloth, glow: .15 });
    for (let k = 0; k < 5; k++) b(-1.4 + k * .7, 1.25, 2.3, .6, .55, .05, { color: cloth, glow: .2 });
    for (const o of [-1.9, 1.9]) { const [x, y, z] = q(o, 1.2, 1.9); near.drum(x, y, z, .26, .26, .7, { seg: 8, color: 0xff5230, glow: 2 }); }
    for (let k = 0; k < 3; k++) { const [x, y, z] = q(-1 + k, .2, 1.17); near.drum(x, y, z, .3, .34, .3, { seg: 9, color: 0x26262a, gloss: .6 }); }
    person(K, near, ...q(0, -1, 0), turn, 0xd8d0c0); for (const o of [-.9, .6]) if (rnd() < .8) person(K, near, ...q(o, 1.7, 0), turn + Math.PI, pick([0x33445a, 0x7a3038, 0x4a5a42]), { h: .95 + rnd() * .1 });
  }); }
  await K.rest();
  for (const [r, n] of [[124, 44], [93, 30], [67, 18]]) for (let i = 0; i < n; i++) { const a = (i + rnd() * .6) / n * TAU; if (gap(a, 6 / r)) continue; spot(r, a, (q, yaw, turn) => {
    const k = rnd(), b = (o, d, h, w, H, D, c) => near.box(...q(o, d, h), w, H, D, { yaw, ...c });
    if (k < .2) { const c = pick([0x7fd8ff, 0xffffff, 0xff8a70]); b(0, 0, 0, 1.1, 2, .8, { color: 0x30343a, gloss: .5 }); b(0, .42, .7, .95, 1.1, .05, { color: c, glow: 1.3 }); for (let j = 0; j < 3; j++) b(0, .46, .85 + j * .32, .85, .2, .04, { color: [0xe04030, 0x3a9a5a, 0xe0b030][j], glow: .5 }); }
    else if (k < .4) { b(0, 0, .42, 2, .1, .5, { color: 0x8a6a4a }); for (const o of [-.8, .8]) b(o, 0, 0, .12, .42, .45, { color: 0x4a3a2e }); if (rnd() < .7) person(K, near, ...q(.4, 0, 0), turn + Math.PI, pick([0x33445a, 0x7a3038, 0x8a7a5a]), { sit: true }); }
    else if (k < .7) for (let j = 0; j < 3; j++) { const [x, y, z] = q(-.8 + j * .8, 0, 0); near.drum(x, y, z, .24, .32, .5, { seg: 7, color: 0x8a5a44 }); near.add(new THREE.IcosahedronGeometry(.45, 0), { color: pick([0x5a8c40, 0xe87aa0, 0x7a6ad0, 0xf0d060]), glow: .15, at: [x, y + .8, z] }); }
    else if (k < .85) for (const o of [-.55, .55]) { near.add(new THREE.TorusGeometry(.33, .04, 4, 12).rotateY(-yaw), { color: 0x1c1c20, at: q(o, 0, .36) }); if (o > 0) { b(0, 0, .55, 1, .06, .06, { color: RED }); b(-.3, 0, .6, .07, .4, .07, { color: RED }); b(.45, 0, .5, .07, .55, .4, { color: 0x55555a }); } }
    else for (let j = 0; j < 4; j++) b(-.7 + (j % 3) * .72, 0, j === 3 ? .6 : 0, .66, .6, .6, { color: pick([0x9a7a50, 0x7a5a3c, 0xb09468]) });
  }); }

  // Bamboo stands along the stairs and lanes. One stalk glows, as in the tale.

  const bamboo = (x, h, z, n, w) => { for (let i = 0; i < n; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * w, H = 8 + rnd() * 8, A = p(x + Math.cos(a) * r, h - .1, z + Math.sin(a) * r), B = A.clone().add(new V((rnd() - .5) * 2, H, (rnd() - .5) * 2)); K.bar(A, B, .12, { color: 0x6f9a48, seg: 5, glow: .06, r1: .05 });
    const leaf = [], put = (...v) => { for (const q of v) leaf.push(q.x, q.y, q.z); };
    for (let k = 0; k < 46; k++) { const u = .34 + .66 * Math.sqrt(k / 45), b = rnd() * TAU, L = (1.4 + rnd() * 1.6) * (1.25 - u * .5), q = A.clone().lerp(B, u), d = new V(Math.cos(b), 0, Math.sin(b)), s = new V(-d.z, 0, d.x).multiplyScalar(.1 + rnd() * .07), m = q.clone().addScaledVector(d, L * .5).add(new V(0, .5, 0)), e = q.clone().addScaledVector(d, L).add(new V(0, -.7, 0)); put(q, m.clone().add(s), m.clone().sub(s), m.clone().add(s), e, m.clone().sub(s)); }
    K.add(leafy(K, new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(leaf, 3)), pick([0x6c9f45, 0x86b556, 0x5a8c40])), { gloss: 0, glow: .1 });
  } };
  for (const [x, h, z] of groves) bamboo(x, h, z, 8, 3.4);
  await K.rest();
  for (let i = 0; i < 20; i++) { const a = i / 20 * TAU + .1; if (Math.abs(a - TAU / 4) > .4) bamboo(Math.cos(a) * 49, -22, Math.sin(a) * 49, 6, 2.8); }
  K.bar(p(-33, -22, 34), p(-32.4, -9, 34.4), .3, { color: 0xffe27a, glow: 2.6 }); bamboo(-33, -22, 34, 9, 4);

  // ---------- the garden at the bottom: a pond round the shrine's rock, with the Moon's rabbit in stone ----------

  K.drum(X, Y - 21.8, Z - 14, 34, 34, .5, { seg: 48, color: 0xa39a88 }); 
  const pond = [{ x: X, y: Y - 21.1, z: Z - 14, r: 32, k: 1 }]; water(K, pond);
  for (let i = 0; i < 60; i++) { const a = rnd() * TAU, r = 32 + rnd() * 3; K.add(new THREE.IcosahedronGeometry(1 + rnd() * 2, 0).scale(1.2, .8, 1), { color: STONE, at: [X + Math.cos(a) * r, Y - 21.4, Z - 14 + Math.sin(a) * r] }); }
  for (let i = 0; i < 40; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * 15, s = 2.5 + rnd() * 5; K.add(new THREE.IcosahedronGeometry(s, 1).scale(1, .55 + rnd() * .3, 1), { color: pick([0x6d6a63, 0x5d5a55, 0x7a766c]), at: [X + Math.cos(a) * r, Y - 21.5, Z - 14 + Math.sin(a) * r] }); }
  const trees = grove(K, 1300), boughs = [];
  for (const [x, z, h] of [[-27, 20, 13], [24, 24, 12], [38, 2, 14], [-38, 0, 12], [-20, -48, 13], [22, -47, 12], [44, -20, 11], [-45, -22, 12]]) boughs.push(...trees.tree(X + x, Y - 22, Z + z, h + 2));
  await K.rest();
  for (const a of [.25, .9, 1.42, 2.35, 3.1, 3.9, 4.7, 5.6]) boughs.push(...trees.tree(X + Math.cos(a) * 78, Y - 16, Z + Math.sin(a) * 78, 9));
  { const S = near, c = { color: 0xb3ada0, gloss: .1 }, x = X + 14, y = Y - 21.9, z = Z + 34, ball = (dx, dy, dz, a, b, e) => S.add(new THREE.SphereGeometry(1, 12, 9).scale(a, b, e), { ...c, at: [x + dx, y + dy, z + dz] });
    S.box(x, y, z, 6, .9, 4, { color: 0x8a8376 }); ball(-1.2, 2, 0, 1, 1.25, .95); ball(-.9, 3.6, 0, .72, .68, .62); for (const o of [-.26, .26]) S.bar(new V(x - 1, y + 4, z + o), new V(x - 1.6, y + 5.6, z + o * 1.6), .2, { ...c, r1: .12, open: false }); S.drum(x + 1.4, y + .9, z, .6, .9, 1.3, c); S.bar(new V(x + 1.4, y + 2, z), new V(x + 1.1, y + 4.6, z), .16, c); S.bar(new V(x - .5, y + 2.6, z), new V(x + 1.2, y + 3.4, z), .2, c); }

  // ---------- the Sky Shinto Temple ----------

  // Lamps at the pillars' feet light them. wash() raises the glow of the last shape on S toward height y1.

  const DECK = 20, SZ = -14, red = { color: RED, gloss: .35, glow: .16 }, gold = { color: 0xd9a84e, gloss: .8, glow: .45 }, GREEN = 0x2f8a7c, T0 = Z + SZ;
  const wash = (S, y0, y1, a, b) => { const g = S.parts.at(-1), l = g.attributes.aLook, q = g.attributes.position; for (let i = 0; i < q.count; i++) l.setY(i, lerp(a, b, THREE.MathUtils.clamp((q.getY(i) - y0) / (y1 - y0), 0, 1) ** .6)); };
  for (const x of [-9, 0, 9]) for (const z of [-8, 0, 8]) {
    for (let k = 0; k < 3; k++) { const a = k / 3 * TAU; for (const [h0, h1] of [[-21, -4], [-4, DECK - 3]]) { K.bar(p(x + Math.cos(a) * .85, h0, SZ + z + Math.sin(a) * .85), p(x + Math.cos(a) * .85, h1, SZ + z + Math.sin(a) * .85), .95, { ...red, seg: 8, open: true }); wash(K, Y - 21, Y - 3, .7, .08); } }
    for (let h = -12; h < DECK - 4; h += 8) K.drum(X + x, Y + h, T0 + z, 2.1, 2.1, .8, { seg: 12, ...gold });
    for (const [k, w] of [[3, 3.4], [2.1, 5], [1.2, 6.8]]) { K.box(X + x, Y + DECK - k, T0 + z, w, .5, 1, { color: 0xe05030, glow: .4 }).box(X + x, Y + DECK - k, T0 + z, 1, .5, w, { color: 0xe05030, glow: .4 }); for (const o of [-1, 1]) near.box(X + x + o * (w / 2 - .4), Y + DECK - k + .5, T0 + z, .8, .4, 1.2, gold).box(X + x, Y + DECK - k + .5, T0 + z + o * (w / 2 - .4), 1.2, .4, .8, gold); }
    if (x || z) K.drum(X + x * 1.32, Y - 19.6, T0 + z * 1.4, .7, .5, .5, { seg: 8, color: 0xffc27a, glow: 3 });
  }
  for (const h of [-12, -4, 4, 12]) { for (const x of [-9, 0, 9]) K.beam(p(x, h, SZ - 10.5), p(x, h, SZ + 10.5), .8, 1.2, red); for (const z of [-8, 0, 8]) K.beam(p(-11.5, h, SZ + z), p(11.5, h, SZ + z), .8, 1.2, red); }
  for (const [h0, h1] of [[-11, -4.6], [-3, 3.4], [5, 11.4]]) for (const s of [-1, 1]) for (const k of [-1, 1]) { K.beam(p(k * 9, h0, SZ + s * 8), p(0, h1, SZ + s * 8), .4, .5, red); K.beam(p(s * 9, h0, SZ + k * 8), p(s * 9, h1, SZ), .4, .5, red); }

  // A deck on brackets with a red rail, a hall with paper walls on all four sides, and three roofs of green tile.

  K.box(X, Y + DECK, T0, 30, 1, 28, { color: 0x7a5640, gloss: .2 }).box(X, Y + DECK - .4, T0, 28.6, .35, 26.6, { color: 0xffb468, glow: .9 }).box(X, Y + DECK + .3, T0, 30.5, .25, 28.5, gold);
  for (const [a, b] of [[[-14.5, -13.5], [14.5, -13.5]], [[-14.5, -13.5], [-14.5, 13.5]], [[14.5, -13.5], [14.5, 13.5]], [[-14.5, 13.5], [-4, 13.5]], [[4, 13.5], [14.5, 13.5]]]) { const A = p(a[0], DECK + 2.4, SZ + a[1]), B = p(b[0], DECK + 2.4, SZ + b[1]), n = Math.round(A.distanceTo(B) / 2.2); for (const h of [0, -.7]) K.beam(A.clone().add(new V(0, h, 0)), B.clone().add(new V(0, h, 0)), .25, .25, { ...red, glow: .4 }); for (let i = 0; i <= n; i++) { const q = A.clone().lerp(B, i / n); K.box(q.x, q.y - 1.5, q.z, .28, 1.8, .28, red); if (i % 3 === 0) near.box(q.x, q.y + .3, q.z, .4, .35, .4, gold); } }
  const storey = (y, w, d, h) => {
    K.box(X, y, T0, w, h, d, { color: 0xe6d8ba, glow: .25 });
    for (const s of [-1, 1]) {
      K.box(X, y + h * .12, T0 + s * (d / 2 + .1), w - 1.4, h * .72, .3, { color: PAPER, glow: 1.05 }).box(X + s * (w / 2 + .1), y + h * .12, T0, .3, h * .72, d - 1.4, { color: PAPER, glow: 1 });
      const nx = Math.round(w / 2), nz = Math.round(d / 2);
      for (let i = 0; i <= nx; i++) K.box(X + (i / nx - .5) * w, y, T0 + s * (d / 2 + .3), i % 2 ? .16 : .4, h, .4, red); for (let i = 0; i <= nz; i++) K.box(X + s * (w / 2 + .3), y, T0 + (i / nz - .5) * d, .4, h, i % 2 ? .16 : .4, red);
      for (const k of [.36, .6]) { near.box(X, y + h * k, T0 + s * (d / 2 + .32), w, .12, .2, { color: 0x5a2018 }); near.box(X + s * (w / 2 + .32), y + h * k, T0, .2, .12, d, { color: 0x5a2018 }); }
      K.box(X, y + h - .5, T0 + s * (d / 2 + .5), w + 1.2, .5, .6, gold).box(X + s * (w / 2 + .5), y + h - .5, T0, .6, .5, d + 1.2, gold);
    }
  };

  // A hipped skirt roof: four curved slopes whose corners lift, ribs of round tile, a lit underside and a gold rim.

  const skirt = (y, w0, d0, w1, d1, h) => {
    const N = 10, M = 5, top = [], under = [], at4 = (side, u, k) => { const w = lerp(w1, w0, k) / 2, d = lerp(d1, d0, k) / 2, e = u * 2 - 1, H = h * k ** 1.7 + (1 - k) ** 2 * Math.abs(e) ** 4 * h * .5; return side === 0 ? [e * w, H, d] : side === 1 ? [w, H, -e * d] : side === 2 ? [-e * w, H, -d] : [-w, H, e * d]; };
    for (let q = 0; q < 4; q++) {
      const v = (i, k, o = 0) => { const a = at4(q, i / N, k / M); return new V(X + a[0], y + a[1] + o, T0 + a[2]); };
      for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) { const a = v(i, k), b = v(i + 1, k), c = v(i + 1, k + 1), d = v(i, k + 1); for (const e of [a, b, c, a, c, d]) top.push(e.x, e.y, e.z); if (k < 3) { const [A, B, C, D] = [a, b, c, d].map(e => e.clone().setY(e.y - .4)); for (const e of [A, C, B, A, D, C]) under.push(e.x, e.y, e.z); } }
      for (let i = 0; i < N; i++) K.beam(v(i, 0, -.15), v(i + 1, 0, -.15), .35, .5, { ...gold, glow: .7 });
      for (let k = 0; k < M; k++) K.beam(v(0, k, .2), v(0, k + 1, .2), .5, .5, { ...gold, glow: .5 });
      const n = Math.round((q % 2 ? d1 : w1) / .9); for (let i = 1; i < n; i++) for (let k = 0; k < M; k++) { const f = kk => { const a = at4(q, i / n, kk / M); return new V(X + a[0], y + a[1] + .07, T0 + a[2]); }; near.beam(f(k), f(k + 1), .2, .16, { color: 0x4aa596, gloss: .5, glow: .1 }); }
      const c = v(0, 0); hung2.push(new V(c.x, c.y - .3, c.z)); K.beam(c, v(0, 1).sub(c).multiplyScalar(-.35).add(c).add(new V(0, .9, 0)), .3, .3, gold);
    }
    K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(top, 3)), { color: GREEN, gloss: .45, glow: .2 });
    K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(under, 3)), { color: 0xffa860, glow: .75 });
  }, hung2 = [], B0 = Y + DECK + .9;
  storey(B0, 17, 14, 6.4); skirt(B0 + 5.9, 13.4, 11.4, 29, 26, 4.2);
  storey(B0 + 9.8, 12, 10, 4.2); skirt(B0 + 13.4, 9.4, 8, 22, 19.4, 3.4);
  storey(B0 + 16.6, 8.4, 7, 3.2);
  const top = B0 + 19.4; roof(K, X, top, T0, 17, 15, 7.6, 0, { color: GREEN, glow: .22, ridge: 0xd9a84e, ribs: true });
  K.box(X, top - .1, T0, 15.6, .2, 13.6, { color: 0xffa860, glow: .8 });
  for (const s of [-1, 1]) { K.beam(new V(X - 9.2, top + .5, T0 + s * 7.6), new V(X + 9.2, top + .5, T0 + s * 7.6), .35, .45, { ...gold, glow: 1.1 }); for (const e of [-1, 1]) { K.beam(new V(X + e * 7.9, top + 6.6, T0 - s * .9), new V(X + e * 7.9, top + 12.6, T0 + s * 3.2), .4, .7, { ...gold, glow: .8 }); K.beam(new V(X + e * 8.5, top + .5, T0 + s * 7.4), new V(X + e * 8.5, top + 7.8, T0), .3, .5, { ...gold, glow: .8 }); } }
  K.beam(new V(X - 8.8, top + 8.1, T0), new V(X + 8.8, top + 8.1, T0), .6, .5, { ...gold, glow: .9 });
  for (let i = -2; i <= 2; i++) K.bar(new V(X + i * 2.8, top + 8.5, T0 - 1.6), new V(X + i * 2.8, top + 8.5, T0 + 1.6), .42, { ...gold, open: false });
  for (const q of hung2) { K.drum(q.x, q.y - 1.7, q.z, .4, .5, 1.3, { seg: 8, color: 0xffb45a, glow: 2.6 }); K.drum(q.x, q.y - .4, q.z, .6, .2, .4, { seg: 8, ...gold }); }
  K.letters('\u5929\u795e\u793e', { at: p(0, DECK + 6.2, SZ + 13.6), yaw: 0, size: 1.7, color: 0xffd27a, mode: 'lit', back: 0x2a1a16 });

  // The great straw rope over the doors, with its tassels, a bell and an offering box.

  { const a = p(-5, DECK + 6, SZ + 8.4), b = p(5, DECK + 6, SZ + 8.4); K.sag(a, b, .45, .08, 8, { color: 0xd9b46a, seg: 7, glow: .15 }); for (let i = 1; i < 6; i++) { const q = a.clone().lerp(b, i / 6); near.drum(q.x, q.y - 2.5, q.z, .5, .12, 1.8, { seg: 7, color: 0xe2c88a, glow: .15 }); } near.box(X, Y + DECK + 1, T0 + 10, 2.6, 1.1, 1.2, { color: 0x6b4530 }); near.add(new THREE.SphereGeometry(.5, 10, 8), { ...gold, at: [X, Y + DECK + 4.6, T0 + 9.6] }); for (const o of [-1, 1]) { const S = near, x = X + o * 6, z = T0 + 11.5; S.box(x, Y + DECK + 1, z, 1.3, .9, 2, { color: 0x8a8376 }); S.add(new THREE.SphereGeometry(.6, 8, 6).scale(.8, 1.1, 1.1), { color: 0xb3ada0, at: [x, Y + DECK + 2.5, z] }); S.add(new THREE.SphereGeometry(.45, 8, 6), { color: 0xb3ada0, at: [x, Y + DECK + 3.4, z + .5] }); } }

  // One stair climbs from the south terrace to the deck, 96 steps on its own trestle.

  const s0 = new V(0, -9, 86), s1 = new V(0, DECK + .9, SZ + 12.6), sq = k => s0.clone().lerp(s1, k);
  for (let i = 0; i < 96; i++) { const q = sq((i + .5) / 96); K.box(X, Y + q.y - .7, Z + q.z, 7, .7, .95, { color: 0x9c7a58 }); }
  for (const o of [-3.8, 3.8]) {
    const d = (k, h) => sq(k).add(new V(X + o, Y + h, Z));
    K.beam(d(0, -.9), d(1, -.9), .5, 1.1, red); K.beam(d(0, 1.8), d(1, 1.8), .3, .3, red);
    for (let i = 0; i <= 18; i++) { K.beam(d(i / 18, -.6), d(i / 18, 2), .28, .28, red); if (i % 2 == 0) { const q = d(i / 18, 2); K.drum(q.x, q.y, q.z, .45, .45, 1, { seg: 8, color: 0xffb45a, glow: 2.2 }); } }
    for (let i = 1; i < 8; i++) { const q = d(i / 8, -1.4), r = Math.hypot(q.x - X, q.z - Z); K.bar(new V(q.x, Y + level(r), q.z), q, .55, { ...red, seg: 8 }); }
  }
  for (let i = 1; i < 8; i++) { const q = sq(i / 8), r = Math.abs(q.z), lo = level(r); if (q.y - lo > 9) K.beam(p(-3.8, lerp(lo, q.y, .55), q.z), p(3.8, lerp(lo, q.y, .55), q.z), .4, .6, red); }

  const torii = (x, y, z, h, o = red) => {
    const w = h * .62, r = h * .045, lean = h * .03, V0 = (dx, dy) => new V(x + dx, y + dy, z), n = 10;
    for (const s of [-1, 1]) { K.bar(V0(s * (w / 2 + lean), -.4), V0(s * w / 2, h * .9), r, { ...o, r1: r * .85, seg: 16, open: false }); K.drum(x + s * (w / 2 + lean), y - .3, z, r * 1.7, r * 1.6, h * .05, { seg: 16, color: 0x1f1d1d, gloss: .4 }); }
    K.beam(V0(-w * .66, h * .7), V0(w * .66, h * .7), r * 1.2, r * 1.7, o);
    const c = (k, d) => V0((k - .5) * w * 1.62, h * d + h * .07 * (2 * k - 1) ** 2);
    for (let i = 0; i < n; i++) { K.beam(c(i / n, .905), c((i + 1.02) / n, .905), r * 1.7, r * 1.8, o); K.beam(c(i / n, .955), c((i + 1.02) / n, .955), r * 2.4, r * 1, { color: 0x23262b, gloss: .5 }); }
    K.box(x, y + h * .7, z, r * 2, h * .21, r * 1.2, { color: 0x23262b }); K.box(x, y + h * .755, z + r * .75, r * 1.5, h * .1, .2, { color: 0xd9b46a, glow: .7 });
  };
  torii(X, Y - 9, Z + 95, 9);
  for (let i = 0; i < 7; i++) torii(X + 0, Y - 22, Z + 45 - i * 3.2, 5.6);
  await K.rest();
  for (let i = 0; i < 26; i++) { const o = pick([-12, 12, -11, 11]), z = (rnd() - .5) * 22; person(K, near, X + o, Y + DECK + 1, T0 + z, rnd() * 6, pick([0x33445a, 0x7a3038, 0xc9bfa8, 0x5a6a48])); }

  // People climb and leave the stair, and stroll round the terraces.

  const CLIMB = 46, WALK = 74, crowd = folk(K, CLIMB + WALK, { dist: 1000 }), gait = Array.from({ length: CLIMB + WALK }, (_, i) => i < CLIMB ? [i % 2, rnd(), .75 + rnd() * .5, .7 + rnd() * 2.2] : [pick([111, 117, 85, 90, 57, 62, 45]) + rnd() * 2, rnd() * TAU, (.5 + rnd() * .7) * (rnd() < .5 ? -1 : 1), 0]);

  // ---------- outside: the great torii on the bare soil, with a lantern path from the north lock ----------

  // The path bends toward the Earth's bearing, so the Earth hangs in the gate for people who walk out of the lock.

  const P0 = (x, z, h) => new V(x, at(x, z) + h, z), NZ = Z - 236, NX = X + 14, NY = at(NX, NZ), bend = z => (Z - R - z) / (236 - R) * 14;
  torii(NX, NY, NZ, 62, { color: 0xc8371f, gloss: .3, glow: .16 });
  for (const s of [-1, 1]) { K.pool(NX + s * 20, NZ + 8, 42, 1.1, [1, .5, .34]); K.drum(NX + s * 30, NY - .2, NZ + 9, 1.6, 1.3, 1.6, { seg: 12, color: HUE.iron }); K.drum(NX + s * 30, NY + 1.5, NZ + 9, 1.1, 1.1, .3, { seg: 12, color: 0xffd0a0, glow: 3 }); }
  K.lock(X, Z - R - 2, Math.PI, { s: 1.6 });
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const z = Z - R - 14 - i * 9.4, x = X + bend(z) + s * 6, y = at(x, z); K.box(x, y - .3, z, 1.2, 2.6, 1.2, { color: 0x8f897c, gloss: 0 }); K.box(x, y + 2.3, z, 1.6, 1.3, 1.6, { color: PAPER, glow: 2 }); K.box(x, y + 3.65, z, 2.6, .5, 2.6, { color: 0x7c776c }); if (s > 0 && i % 2 == 0) K.pool(X + bend(z), z, 20, 1.1, [1, .68, .4]); }
  for (let i = 0; i < 9; i++) { const z = Z - R - 12 - i * 9.4, x = X + bend(z), y = at(x, z); K.box(x, y - .3, z, 6, .5, 6.5, { color: 0xa09a8e, gloss: 0 }); }

  // Stone foxes with red bibs sit in pairs along the path, banners stand between them, and a low stone fence and raked
  // gravel close the court round the gate.

  const fox = (x, z, yaw, s = 1.5) => {
    const y = at(x, z) - .2, c = { color: 0xb9b3a6, gloss: .1, glow: .05 }, f = [-Math.sin(yaw), Math.cos(yaw)], q = (u, h, w = 0) => new V(x + (f[0] * u - f[1] * w) * s, y + h * s, z + (f[1] * u + f[0] * w) * s);
    K.box(x, y - .4, z, 1.7 * s, 1.1 * s, 2.3 * s, { yaw, color: 0x86807a, kind: 3, gloss: 0 });
    K.bar(q(-.35, .6), q(.3, 2.1), .5 * s, { ...c, r1: .3 * s, seg: 8, open: false }); K.bar(q(.2, 2.2), q(.95, 2.1), .32 * s, { ...c, r1: .07 * s, seg: 7, open: false }); K.bar(q(.45, .6, .28), q(.4, 1.6, .25), .13 * s, c); K.bar(q(.45, .6, -.28), q(.4, 1.6, -.25), .13 * s, c); K.bar(q(-.6, .7), q(-1, 2.2), .16 * s, { ...c, r1: .34 * s, open: false }); K.bar(q(-1, 2.2), q(-.75, 2.9), .34 * s, { ...c, r1: .03 * s, open: false });
    for (const w of [-.17, .17]) K.bar(q(.2, 2.4, w), q(.15, 2.95, w * 1.2), .13 * s, { ...c, r1: .02 * s, seg: 4 }); K.bar(q(.12, 1.75), q(.45, 1.7), .42 * s, { color: RED, glow: .35, r1: .36 * s, seg: 8 });
  };
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const z = Z - R - 18.7 - i * 18.8; fox(X + bend(z) + s * 9.5, z, s * Math.PI / 2); }
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const z = Z - R - 9 - i * 15, x = X + bend(z) + s * 14, y = at(x, z); K.bar(new V(x, y - .3, z), new V(x, y + 9, z), .12, { color: 0x5a4232, px: .8, gone: 1200 }); K.box(x + s * .95, y + 2.6, z, 1.7, 6, .1, { color: i % 2 ? 0xe9dcc4 : RED, glow: .3 }); }
  for (let j = 0; j < 7; j++) { const r = 14 + j * 5, l = []; for (let i = 0; i < 48; i++) { const f = (a, q) => P0(NX + Math.cos(a) * q, NZ + 6 + Math.sin(a) * q, .12), a = i / 48 * TAU, b = (i + 1) / 48 * TAU, w = [f(a, r), f(b, r), f(b, r + 3.6), f(a, r + 3.6)]; for (const e of [w[0], w[2], w[1], w[0], w[3], w[2]]) l.push(e.x, e.y, e.z); } K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(l, 3)), { color: j % 2 ? 0x938c80 : 0xa39b8d, kind: 10 }); }
  for (let i = 0; i < 64; i++) { const a = (i + .5) / 64 * TAU; if (Math.abs(Math.atan2(Math.sin(a - TAU / 4), Math.cos(a - TAU / 4))) < .4 || Math.abs(Math.atan2(Math.sin(a + TAU / 4), Math.cos(a + TAU / 4))) < .45) continue; const q = P0(NX + Math.cos(a) * 51, NZ + 6 + Math.sin(a) * 51, -.3); K.box(q.x, q.y, q.z, 1, 2.6, 1, { yaw: a, color: 0x9a9385, kind: 3 }); K.box(q.x, q.y + 1.5, q.z, .5, .5, 5.2, { yaw: a, color: 0x8a8376 }); if (i % 6 === 0) { K.box(q.x, q.y + 2.6, q.z, 1.3, 1.1, 1.3, { yaw: a, color: PAPER, glow: 1.6 }); K.box(q.x, q.y + 3.7, q.z, 2, .4, 2, { yaw: a, color: 0x7c776c }); K.pool(q.x, q.z, 26, .55, [1, .66, .4]); } }
  for (let i = 0; i < 22; i++) { const a = rnd() * TAU, r = 6 + rnd() * 34, q = P0(NX + Math.cos(a) * r, NZ + 6 + Math.sin(a) * r, .1); person(K, near, q.x, q.y, q.z, i % 3 ? Math.PI : rnd() * 6, pick([0xd8d2c4, 0x9fb0c0, 0xc88a5a]), { h: 1.15, head: 0xffc890 }); }

  // The air plant, the vat farms and the food stores hug the west and south rim. The stop stands on the east side.

  for (const [a, d, r, t] of [[2.55, 34, 30, 'rib'], [3.05, 26, 22, 'geo'], [2.12, 27, 23, 'hex'], [3.5, 30, 26, 'rib'], [1.72, 18, 14, 'geo'], [.52, 24, 19, 'geo'], [.98, 20, 15, 'hex'], [5.55, 24, 18, 'rib'], [3.95, 18, 13, 'geo']]) {
    const x = X + Math.cos(a) * (R + d), z = Z + Math.sin(a) * (R + d), k = K.dome(x, z, r, { type: t, poor: r < 20, color: 0xb9ae9c, collar: 5, win: .9, ring: 1.6, ringColor: 0xff8a4a, ribColor: 0x8d5a4a, locks: 0 });
    K.drum(x, k.apex - 1, z, r * .16, r * .14, r * .1 + 1, { seg: 12, color: r > 21 ? 0x9dff9a : PAPER, glow: 1.1 }); K.pool(x, z, r * 2, .9, [1, .66, .4]);
    K.can(new V(X + Math.cos(a) * (R - 1), Y + 3, Z + Math.sin(a) * (R - 1)), new V(X + Math.cos(a) * (R + d - r * .9), Y + 3, Z + Math.sin(a) * (R + d - r * .9)), { r: 2.6, color: 0xa89d8c });
  }
  for (let i = 0; i < 46; i++) { const a = 1.5 + rnd() * 2.6, r = R + 10 + rnd() * 62, x = X + Math.cos(a) * r, z = Z + Math.sin(a) * r, y = at(x, z) - .3; if ([[2.55, 34, 30], [3.05, 26, 22], [2.12, 27, 23], [3.5, 30, 26], [1.72, 18, 14], [3.95, 18, 13]].some(([b, d, q]) => Math.hypot(X + Math.cos(b) * (R + d) - x, Z + Math.sin(b) * (R + d) - z) < q + 5)) continue; if (i % 3) K.box(x, y, z, 5 + rnd() * 5, 3 + rnd() * 3, 4 + rnd() * 3, { yaw: a, color: pick([0x8d8577, 0xa59d8e, 0x7d4a38]), kind: 5, win: i % 2 }); else { const q = 1.6 + rnd() * 1.6; K.drum(x, y, z, q, q, 5 + rnd() * 5, { seg: 14, color: 0x9c9486, kind: 2 }); } }
  K.letters('\u6708\u306e\u90fd', { at: p(0, 19, R + 7), yaw: 0, size: 9, color: 0xff7a4a, mode: 'lit', glow: 1.7 });
  for (const o of [-15, 15]) K.lattice(p(o, -.5, R + 6.6), p(o, 25, R + 6.6), { w: 1.4, r: .14, color: 0x6b4a3e }); K.beam(p(-16, 11, R + 6.6), p(16, 11, R + 6.6), .5, .6, { color: 0x6b4a3e }); K.beam(p(-16, 25, R + 6.6), p(16, 25, R + 6.6), .5, .6, { color: 0x6b4a3e });
  K.lock(X, Z + R + 3, 0, { s: 1.8 }); K.pool(X, Z + R + 16, 44, .8, [1, .5, .34]);

  const dx = SITES.jinteki.x - X, dz = SITES.jinteki.z - Z, L = Math.hypot(dx, dz), st = station(K, X + dx / L * 252, Z + dz / L * 252, dx, dz, { color: 0xc4b8a4, glow: 0xff8a4a });
  K.tube([[st.back.x, st.back.z], [X + dx / L * (R + 2), Z + dz / L * (R + 2)]], 3.6, { windows: true, lift: 4.5, nodes: false, color: 0xb9ae9c });

  const blossom = trees.done(), petals = petalfall(K, boughs, 680, Y - 21.4), swim = koi(K, pond, 32), M = lamps.instanceMatrix.array;

  // Fireflies keep round the glowing stalk and the pond. Incense smokes on the shrine's deck and at the stair's foot.

  const few = i => (i * .618) % 1, rare = i => (i * .7549) % 1, sparks = [];
  for (let i = 0; i < 90; i++) { const stalk = i < 50, a = few(i) * TAU, r = stalk ? 1 + 8 * rare(i) : 20 + 26 * rare(i); sparks.push({ p: p(stalk ? -33 + Math.cos(a) * r : Math.cos(a) * r, -20 + (stalk ? 13 : 6) * few(i * 3), stalk ? 34 + Math.sin(a) * r : -14 + Math.sin(a) * r), to: [3.5, 2.2, 3.5], rate: .07 + .05 * few(i), phase: rare(i * 5), size: .75, rgb: [1.5, 1.9, .45] }); }
  for (const [x, y, z] of [[-4.5, DECK + 1.6, SZ + 11.8], [4.5, DECK + 1.6, SZ + 11.8], [9, -20.5, 40]]) { K.drum(X + x, Y + y - .9, Z + z, .5, .75, .9, { seg: 10, color: 0x8a6a3a, gloss: .7 }); for (let k = 0; k < 9; k++) sparks.push({ p: p(x, y, z), to: [1.6, 11, 1], mode: 'rise', rate: .06, phase: k / 9, size: 2.6, rgb: [.13, .12, .11] }); }
  const flies = motes(K, sparks);

  // The glass: warm streaks from the lanterns below.

  const H = R * .54, skin = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 20, 0, TAU, 0, Math.PI / 2).scale(R - .8, H - .6, R - .8).translate(X, Y + 5, Z), new THREE.ShaderMaterial({
    uniforms: { uTime: K.light.uTime, uNight: K.light.uNight, uC: { value: new V(X, Y + 5, Z) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uTime, uNight; uniform vec3 uC; varying vec3 vP;
      float h(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
      void main() {
        vec3 d = normalize((vP - uC) / vec3(${R.toFixed(1)}, ${H.toFixed(1)}, ${R.toFixed(1)})), N = normalize((vP - uC) / vec3(${(R * R).toFixed(1)}, ${(H * H).toFixed(1)}, ${(R * R).toFixed(1)})), E = normalize(cameraPosition - vP);
        float fres = pow(1. - abs(dot(N, E)), 2.5), a = atan(d.x, d.z), near = smoothstep(18., 120., distance(cameraPosition, vP));
        float streak = pow(n(vec2(a * 26., d.y * 5. - uTime * .02)), 4.) * (1. - d.y);
        vec3 c = vec3(1., .5, .24) * (fres * .13 + streak * .16) * mix(.8, 1., uNight);
        gl_FragColor = vec4(c * near, 1.);
      }`,
  }));
  skin.userData.noShadow = true; skin.renderOrder = 5; K.group.add(skin);
  return {
    update(t, dt, cam, d) {
      blossom.visible = d < 1300; petals.visible = d < 900; flies.visible = d < 900; skin.visible = d < 4000;
      if (d > 900) return;
      for (let i = 0; i < FLOAT; i++) { const [x, y, z, ph, H1] = floats[i], o = i * 16, k = (t / 70 + ph) % 1; SM[o] = SM[o + 5] = SM[o + 10] = 1.3; SM[o + 12] = x + 3 * Math.sin(t * .11 + i); SM[o + 13] = y + H1 * (.5 - .5 * Math.cos(k * TAU)); SM[o + 14] = z + 3 * Math.cos(t * .09 + i * 2); }
      sky.instanceMatrix.needsUpdate = true;

      // A lantern swings on two axes round its hook. Small angles need no true rotation.

      for (let i = 0; i < hung.length; i++) { const h = hung[i], o = i * 16, a = .16 * Math.sin(t * 1.3 + h[3]) + .06 * Math.sin(t * .5 + h[0]), b = .12 * Math.sin(t * 1.05 + h[3] * 2); M[o + 1] = a; M[o + 4] = -a; M[o + 6] = b; M[o + 9] = -b; }
      lamps.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < CLIMB; i++) {
        const [down, k0, v, o] = gait[i], k = (k0 + t * v * .011) % 1, u = down ? 1 - k : k, side = down ? -o : o, q = Math.floor(u * 96) / 96 + .5 / 96;
        crowd.set(i, X + side, Y + lerp(s0.y, s1.y, q) + .05 * Math.abs(Math.sin(t * 5 * v + i)), Z + lerp(s0.z, s1.z, u), down ? 0 : Math.PI);
      }
      for (let i = CLIMB; i < CLIMB + WALK; i++) { const [r, a0, v] = gait[i], a = a0 + t * v * 1.3 / r; crowd.set(i, X + Math.cos(a) * r, Y + level(r) + .06 * Math.abs(Math.sin(t * 5 * v + i)), Z + Math.sin(a) * r, v > 0 ? -a : Math.PI - a); }
      crowd.done(); swim(t);
    },
  };
}
