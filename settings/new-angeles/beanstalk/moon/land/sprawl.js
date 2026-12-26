// The Docklands Surface Sprawl: warehouses, container yards, cranes and pads along one freight road, with the offices
// of Argus Security at its east side. The Starshield Complex stands a kilometer and a half down the road, a star fort
// of prisec barracks round a patched dome. Shapes, emblems and plans are INVENTED.

import { SITES } from '../layout.js';
import { spot, stacks, gantry, work, rampart, watch, hopper, carrier, weyland, pieces, onto, path, pose, effects, flights, crowd, truck, hoists, jib, PAINT } from './docklands.js';

export const site = { ...SITES.sprawl, accent: 0xffc23d };

const SOOT = 0x34322f, RUST = 0x6b4a38, GRIME = [0x7a7468, 0x686258, 0x867a68, 0x5c5a56, 0x74685a];
const CARGO = [0xa8452e, 0x2f7d78, 0xc08a2c, 0x8f8a80, 0x3a5f8c, 0x6c7782, 0x7a4a34, 0xb8b2a4];

export default function build(K) {
  const { THREE, V, HUE, P, at, rnd, ring, TAU, face } = K, [X, Z] = K.center, [SX, SZ] = SITES.sprawl.starshield;
  const pick = a => a[Math.floor(rnd() * a.length)], span = (a, b) => a + (b - a) * rnd(), up = (p, h) => new V(p.x, p.y + h, p.z);
  const near = K.near(2600), folk = crowd(K), flying = [], cranes = [], trucks = [], guards = [], lights = [];

  // The freight road runs from the Docklands to Starshield. a is across it (east is negative), b along it, south.

  const road = face(SX - X, SZ - Z), L = spot(K, X, Z, road);

  // A tube-lev platform with an airlock at a, b on frame F, its front facing toward the next site.

  const platform = (F, a, b, dx, dz, text, trim) => {
    const q = F.p(a, b), S = spot(K, q.x, q.z, face(dx, dz));
    S.box(0, 0, -5, 54, 8, 22, { color: 0x6e685c, kind: 5 }); S.box(0, 0, 3.15, 50, .3, 18, { color: 0x3a3a3c, kind: 2 });
    for (const s of [-1, 1]) { S.box(0, s * 10, 3.2, 52, .5, .8, { color: HUE.hazard, kind: 7 }); for (const e of [-20, 0, 20]) K.bar(S.p(e, s * 7, 3), S.p(e, s * 8.4, 13), .4, { px: 1 }); }
    S.box(0, 0, 13, 48, .9, 21, { color: 0x7a7468, kind: 2 }); S.box(0, 0, 12.4, 42, .4, 2, { color: 0xffe2b8, glow: 2.2 });
    K.letters(text, { at: S.p(0, 10.6, 15.6), yaw: S.yaw, size: 2.8, mode: 'lit', color: trim, back: 0x1c1d20 });
    const l = S.p(0, 15); K.lock(l.x, l.z, S.yaw, { s: 1.4 }); K.pool(q.x, q.z, 85, .9); K.beacon(S.p(26, 0, 16), HUE.ruby, { size: 1.6 });
  };

  // ---------- the freight road ----------

  const RL = Math.hypot(SX - X, SZ - Z), lerpB = k => -470 + (RL - 345 + 470) * k;
  for (let b = -470; b < RL - 345; b += 24) {
    const q = L.p(Math.sin(b / 210) * 16, b), y = at(q.x, q.z), S = spot(K, q.x, q.z, road - Math.cos(b / 210) * .076, y);
    S.box(0, 0, -1.6, 22, 1.95, 24.6, { color: 0x4a4844, kind: 2, gloss: .15 });
    if (b % 48 === 10) for (const s of [-1, 1]) { K.bar(S.p(s * 13, 0, -1), S.p(s * 12, 0, 12), .28, { px: 1 }); K.beam(S.p(s * 12, 0, 12), S.p(s * 8.5, 0, 12.4), 1, .4, { color: HUE.white, glow: 2.2 }); K.beacon(S.p(s * 8.8, 0, 12), 0xffc98a, { size: 1.6, mode: 'steady' }); const p = S.p(s * 7, 0); K.pool(p.x, p.z, 34, .55); }
  }

  // Flatbeds keep to the right in both directions.

  for (const e of [-1, 1]) {
    const lane = path(K, Array.from({ length: 40 }, (_, i) => { const b = lerpB(e > 0 ? i / 39 : 1 - i / 39); return L.p(Math.sin(b / 210) * 16 - e * 5.2, b); }), { closed: false, ride: .42, n: 240, bend: .5 });
    for (let i = 0; i < 9; i++) trucks.push({ path: lane, T: 118, ph: (i + span(-.25, .25)) / 9, color: pick(CARGO), s: 1.15 });
  }

  // ---------- warehouses ----------

  // A barrel-roofed hall with lit skylights, dock doors on one side and its name on the end wall.

  const store = (a, b, w, len, h, t, name, c = pick(GRIME)) => {
    const S = L.turn(a, b, t), n = 7, m = Math.max(3, Math.round(len / 18)), pos = [], pt = (i, z) => { const k = i / n * Math.PI; return S.p(Math.cos(k) * w / 2, z, h * .55 + Math.sin(k) * h * .45); };
    S.box(0, 0, -2.5, w, h * .55 + 2.5, len, { color: c, kind: 5, win: .35 });
    for (let j = 0; j < m; j++) { const z0 = (j / m - .5) * len, z1 = ((j + 1) / m - .5) * len; for (let i = 0; i < n; i++) pos.push(...pt(i, z0), ...pt(i, z1), ...pt(i + 1, z0), ...pt(i + 1, z0), ...pt(i, z1), ...pt(i + 1, z1)); }
    for (const z of [-len / 2, len / 2]) for (let i = 0; i < n; i++) pos.push(...pt(i, z), ...pt(i + 1, z), ...S.p(0, z, h * .55));
    K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), { color: c, kind: 5, gloss: .2 });
    for (let j = 0; j <= m; j++) { const z = (j / m - .5) * len; for (let i = 0; i < n; i++) K.beam(up(pt(i, z), .35), up(pt(i + 1, z), .35), 1.1, .7, { color: RUST }); if (j < m && rnd() < .85) for (const e of [-1, 1]) K.beam(S.p(e * w * .16, z + len / m * .22, h * .985), S.p(e * w * .16, z + len / m * .78, h * .985), w * .11, .5, { color: 0xffce8c, glow: rnd() < .2 ? .15 : span(.9, 1.7) }); }
    for (let j = 0; j < m; j++) for (const e of [-1, 1]) {
      const D = S.turn(e * (w / 2 + .3), (j + .5) / m * len - len / 2, -e * Math.PI / 2), open = rnd() < .3;
      D.box(0, 0, -.5, 8.4, 6.6, .5, { color: HUE.hazard, kind: 7 }); D.box(0, .35, 0, 6.6, 5.3, .4, open ? { color: 0xffc27a, glow: 1.7 } : { color: HUE.iron, kind: 2 }); D.box(0, 2.4, 6.6, 9, .35, 4.6, { color: SOOT });
      if (open) { const q = D.p(0, 10); K.pool(q.x, q.z, 22, .6); if (rnd() < .7) folk.add(D.p(span(-3, 3), span(5, 9)), rnd() * TAU, { color: pick([0xffa23a, 0xd8d2c4, 0x6f8a94]), sway: 1 }); near.box(q.x, q.y, q.z, 2.6, 2.4, 2.6, { color: pick(CARGO), kind: 2 }); }
    }
    for (const e of [-1, 1]) { const E = S.turn(0, e * len / 2, e > 0 ? 0 : Math.PI); E.box(0, .3, -.5, w * .42, h * .5, .7, { color: HUE.hazard, kind: 7 }); E.box(0, .8, 0, w * .36, h * .45, .6, { color: HUE.iron, kind: 2 }); K.letters(name, { at: E.p(0, .15, h * .73), yaw: E.yaw, size: h * .2, mode: 'lit', color: 0xffd6a0, glow: 1.8 }); }
    const v = S.p(w * .3, -len * .35, h * .8); K.drum(v.x, v.y, v.z, 2, 1.6, 9, { color: RUST, seg: 10 }); K.beacon(up(v, 10), HUE.ruby, { size: 1.2, rate: .4 });
  };
  store(-72, -330, 52, 128, 24, .04, 'SHED 4'); store(-78, -170, 46, 118, 20, -.05, 'SHED 7'); store(-150, -250, 58, 150, 28, .02, 'SHED 9');
  store(84, 40, 54, 136, 26, -.03, 'SHED 12'); store(158, 70, 44, 110, 20, .06, 'COLD 2'); store(80, 208, 50, 120, 22, .08, 'SHED 15', 0x7d5a44);
  store(230, -40, 60, 96, 30, 1.45, 'HEAVY');

  // ---------- container yards, gantries, pads ----------

  for (const [a, b, na, nb] of [[60, -330, 6, 11], [60, -272, 6, 9], [60, -205, 6, 12], [190, -300, 5, 12], [190, -230, 5, 10], [-240, 40, 6, 11], [-240, 100, 6, 10], [150, 190, 5, 12]]) stacks(K, L, a, b, na, nb, 5.5, CARGO, { lit: .06 });
  for (const [a, b, s, h] of [[96, -300, 100, 46], [96, -186, 100, 46], [220, -262, 92, 40], [-206, 92, 100, 50]]) { cranes.push(gantry(K, L, a, b, s, h, pick([0xd09a24, 0xb8482c]), 18, true)); for (const e of [-.36, 0, .36]) { const q = L.p(a + s * e, b + 16); K.pool(q.x, q.z, 48, .5, [1, .9, .74]); } for (let i = 0; i < 4; i++) folk.add(L.p(a + span(-.5, .5) * s, b + span(-16, 16)), rnd() * TAU, { color: 0xffa23a, sway: 1 }); }

  // A tower crane turns over the cold store. Its jib is a copy that slews.

  const TC = L.p(152, -28), tower = { p: new V(TC.x, at(TC.x, TC.z) + 64, TC.z), s: .66 };
  K.lattice(P(TC.x, -1, TC.z), tower.p, { w: 4.4, r: .4, color: 0xd09a24, px: 1.3, sides: 4 }); K.box(TC.x, at(TC.x, TC.z) - 1, TC.z, 10, 3, 10, { color: SOOT, yaw: road }); K.beacon(up(tower.p, 11), HUE.ruby, { size: 2, rate: .4 });
 
  for (const [i, a, b, r, h] of [[0, -250, -400, 40, 2], [1, -330, -300, 30, 2], [2, 320, -160, 44, 2], [3, 330, 80, 34, 12], [4, -330, 170, 36, 2], [5, 250, 220, 30, 2]]) {
    const q = L.p(a, b), y = at(q.x, q.z), T = K.pad(q.x, q.z, r, { h, light: !i ? 'white' : i % 2 ? 'emerald' : 'ruby', mark: ['h', 'cross', 'ring'][i % 3], color: 0x5a5751 }), S = spot(K, q.x, q.z, rnd() * TAU, T);
    if (!i) { const go = (a, b, h) => L.p(a, b, h); flying.push({ path: path(K, [new V(q.x, T, q.z), new V(q.x, T + 18, q.z), new V(q.x, T + 46, q.z), go(-300, -560, 90), go(-120, -900, 140), go(380, -820, 170), go(480, -420, 130), go(40, -380, 110), new V(q.x, T + 58, q.z), new V(q.x, T + 20, q.z)], { n: 220 }), T: 40, rest: .2, s: 1.7, tint: 0xc9b49a, pad: [q.x, T, q.z, r] }); }
    else if (i !== 3) hopper(K, S, 0, 0, 0, { s: r / 21, color: pick([0xa8a296, 0x7d5a44, 0x5c6a70]), trim: pick(PAINT) });
    S.box(r + 9, 0, y - T - 1, 9, 7, 12, { color: pick(GRIME), kind: 5, win: 1.4 }); K.bar(S.p(r + 9, 0, y - T + 5), S.p(r + 9, 0, y - T + 22), .25, { px: 1 }); K.beacon(S.p(r + 9, 0, y - T + 23), HUE.ruby, { size: 1.6 });
    K.pool(q.x, q.z, r * 2, .75, i % 2 ? [.3, 1, .55] : [1, .3, .3]);
  }

  // A belt gallery on trestles crosses the road from the big shed to the raised pad.

  const belt = (a0, b0, h0, a1, b1, h1) => { const A = L.p(a0, b0, h0), Bq = L.p(a1, b1, h1), n = Math.round(A.distanceTo(Bq) / 26), q = k => A.clone().lerp(Bq, k); K.beam(A, Bq, 4.6, 4, { color: 0x867a68, kind: 5 }); K.beam(up(A, -.2), up(Bq, -.2), 4.9, .7, { color: HUE.amber, glow: 1.5 }); for (let i = 1; i < n; i++) { const p = q(i / n), g = at(p.x, p.z); for (const s of [-1, 1]) K.bar(new V(p.x + L.r.x * s * 4 + L.f.x * s * 2, g - 1, p.z + L.r.z * s * 4 + L.f.z * s * 2), up(p, -2), .5, { color: RUST, px: 1 }); } };
  belt(-150, -170, 22, 40, -130, 26); belt(40, -130, 26, 296, 72, 16); belt(-206, 40, 34, -96, -110, 16);

  // The harbor mast: a lattice tower with a glazed traffic cabin, tallest thing on the road.

  {
    const S = L.turn(-34, -60), b0 = S.p(0, 0, -1), t = S.p(0, 0, 118);
    S.box(0, 0, -2, 20, 9, 20, { color: 0x686258, kind: 5, win: 1.2 }); K.lattice(b0, t, { w: 8, r: .8, color: 0xb8482c, px: 1.5, sides: 4 });
    S.drum(0, 0, 112, 6, 11, 5, { color: GRIME[0], kind: 2, seg: 12 }); S.drum(0, 0, 117.1, 10.6, 11.6, 4.6, { color: HUE.amber, glow: 1.6, seg: 12 }); S.drum(0, 0, 121.8, 13, 9, 2, { color: SOOT, seg: 12 }); K.bar(S.p(0, 0, 123), S.p(0, 0, 158), .5, { px: 1.5, r1: .2 });
    for (const [h, m] of [[158.6, 'blink'], [84, 'blink'], [46, 'blink']]) K.beacon(S.p(0, h > 100 ? 0 : 5, h), HUE.ruby, { size: 2.6, mode: m, rate: .4, phase: 0 });
    ring(6, a => K.beacon(S.p(Math.cos(a) * 12.4, Math.sin(a) * 12.4, 115), 0xfff0d8, { size: 2, mode: 'steady' })); K.pool(b0.x, b0.z, 120, .7);
    K.place({
      name: 'Docklands Surface Sprawl', kicker: 'Warehouses and pads', district: site.district, at: S.p(0, 0, 60), view: { dist: 900, az: 40, pol: 70 }, pri: 1,
      text: [
        'The crater filled up years ago, so the freight moved out onto the plain and kept its nickname.',
        'One road, thirty-odd sheds and as many opinions about who owns them. Boxes come off the hoppers here, wait under the gantries and leave by crawler or tube. A shed changes tenants in an afternoon. The dockers live in the rows behind the yards, in units rented by the shift, and the bed is usually still warm.',
        'Weighbridge clerks are paid twice, once by the shipper and once by whoever wants to know the weight. The scale by the south gate has read eleven tons since spring, and the stamp says eleven tons.',
      ],
    });
  }

  // Dockers' rows, small domes and yard clutter fill the ground between.

  for (const [a, b, n, t] of [[-290, -110, 7, .1], [-300, -60, 6, .06], [170, 330, 7, -.05], [-140, 0, 5, 0], [300, -330, 5, .1], [-120, 175, 5, .05]]) for (let i = 0; i < n; i++) {
    const S = L.turn(a + i * 17, b + span(-3, 3), t);
    if (i % 3 === 2) { const q = S.p(0, 0); K.dome(q.x, q.z, 8, { poor: true, locks: 1, win: 1, ring: 1 }); } else { stacks(K, S, 0, -3, 1, 3, 3, PAINT, { lit: .7 }); S.box(7.5, 0, -.5, 2, 8, 2, { color: SOOT }); }
    if (i % 2 === 0) { const q = S.p(6, 9); K.beacon(S.p(6, 9, 7), 0xffc27a, { size: 1, mode: rnd() < .3 ? 'flicker' : 'steady' }); near.bar(S.p(6, 9, -.5), S.p(6, 9, 7), .14); K.pool(q.x, q.z, 30, .6); }
  }
  for (const [a, b] of [[-190, -90], [140, -100], [20, 310], [-60, 300], [330, -40]]) { const S = L.turn(a, b); for (const i of [-1, 0, 1]) { const q = S.p(i * 15, 0); S.drum(i * 15, 0, -1, 6, 6, 15, { color: pick(GRIME), kind: 5, seg: 16 }); S.drum(i * 15, 0, 14, 6, 1.5, 2.6, { color: RUST, seg: 16 }); S.drum(i * 15, 0, 10, 6.2, 6.2, .5, { color: HUE.amber, glow: 1.2, seg: 16 }); if (!i) K.pool(q.x, q.z, 44, .6); } }

  // Sheds, patched domes, skeletons and box stacks take every gap, thinner toward the edge and along the road south.

  {
    const { shed, hab, works, bones } = pieces(K), full = [[-215, 330, 145], [-300, 420, 60], [-34, -60, 26], [152, -28, 13], [-14, -482, 50], [52, 470, 50], [-250, -400, 62], [-330, -300, 52], [320, -160, 66], [330, 80, 56], [-330, 170, 58], [250, 220, 52]];
    for (const [a, b, w, d] of [[-72, -330, 52, 128], [-78, -170, 46, 118], [-150, -250, 58, 150], [84, 40, 54, 136], [158, 70, 44, 110], [80, 208, 50, 120], [230, -40, 96, 60], [96, -300, 130, 80], [96, -186, 130, 90], [220, -262, 110, 130], [-206, 92, 120, 130], [182, 208, 80, 50]]) for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) full.push([a + u * w / 3, b + v * d / 3, Math.max(w, d) / 6 + 12]);
    for (let b = -520; b < 1130; b += 44) for (let a = -470; a <= 470; a += 44) {
      const x = a + span(-9, 9), z = b + span(-9, 9), far = b < 400 ? Math.hypot(a / 470, b / 520) : Math.abs(a) / 210 + .15, w = span(30, 42), mid = Math.sin(z / 210) * 16;
      if (Math.abs(x - mid) < 14 + w / 2 || rnd() < (far - .55) * 1.5 || full.some(([p, q, r]) => Math.hypot(p - x, q - z) < r + w * .42)) continue;
      const S = L.turn(x, z, pick([0, Math.PI / 2, Math.PI]) + span(-.08, .08)), G = spot(K, S.x, S.z, S.yaw), t = rnd();
      G.box(0, 0, -2.4, 40, 2.6, 40, { color: pick([0x6a665e, 0x7a7468, 0x857a68]), kind: 2, gloss: .1 });
      if (t < .38) shed(G, w * .72, w); else if (t < .62) hab(G, w); else if (t < .86) stacks(K, G, -w * .2, -w * .22, 2, 4, 4, CARGO, { lit: .25 }); else if (t < .92) works(G, w); else bones(G, w * .8);
      if (rnd() < .5) K.pool(G.x + 12, G.z + 10, span(40, 62), span(.35, .65), pick([[1, .72, .42], [1, .62, .34], [1, .8, .56], [1, .72, .42], [.8, .9, 1]]));
    }
  }
  for (let i = 0; i < 90; i++) { const q = L.p(span(-340, 340), span(-400, 330)); near.box(q.x, at(q.x, q.z) - .4, q.z, span(1, 4), span(1, 2.6), span(1, 4), { color: pick([...CARGO, ...GRIME]), kind: 2, yaw: rnd() * 3 }); }
  platform(L, -14, -482, SITES.docklands.x - X, SITES.docklands.z - Z, 'SURFACE SPRAWL', 0xffc27a);
  platform(L, 52, 470, SX - X, SZ - Z, 'SPRAWL SOUTH', 0xffc27a);

  // ---------- Argus Security ----------

  let shots = null;

  {
    const q0 = L.p(-215, 330), S = spot(K, q0.x, q0.z, face(.62, .78)), WALL = 0x59626c, BLUE = HUE.bluesun;

    // Three thin slabs of rising height stand side by side, cut by one lit slot. The eye sits over the door.

    for (const [a, b, w, h, d] of [[-30, -12, 32, 74, 22], [2, -16, 28, 104, 22], [32, -10, 30, 56, 22]]) {
      S.box(a, b, -2, w, h, d, { color: WALL, kind: 2, win: .85, gloss: .4 }); S.box(a, b, h - 1.8, w - 3, 1.2, d - 3, { color: SOOT }); S.box(a - w / 2 + .5, b + d / 2 + .5, 2, .9, h - 6, 1.2, { color: BLUE, glow: 1.6 });
      const n = Math.round(w / 5); for (let i = 0; i <= n; i++) for (const e of [-1, 1]) S.box(a - w / 2 + i * w / n, b + e * d / 2, 12, .7, h - 14, 1.7, { color: 0x7b8792, gloss: .5 });
      for (let v = 16.8; v < h - 4; v += 8.4) S.box(a, b, v, w + 1.2, .8, d + 1.2, { color: 0x3c444c }); for (const e of [-1, 1]) S.box(a, b + e * (d / 2 - .6), h - 2, w + 1.4, 2.6, 1.4, { color: 0x7b8792 }); for (const e of [-1, 1]) S.box(a + e * (w / 2 - .6), b, h - 2, 1.4, 2.6, d + 1.4, { color: 0x7b8792 });
      for (const [u, v] of [[-.25, -.2], [.2, .15]]) { S.box(a + u * w, b + v * d, h - 1, 6, 3.4, 5, { color: 0x49515a, kind: 2 }); K.drum(...S.p(a + u * w, b + v * d, h + 2.4).toArray(), 1.8, 1.8, .8, { color: 0x9aa3ab, seg: 10 }); }
    }
    K.bar(S.p(32, -14, 54), S.p(32, -14, 76), .3, { px: 1 }); for (const h of [62, 68]) K.add(new THREE.SphereGeometry(3, 12, 4, 0, TAU, 0, 1).rotateX(1.1).rotateY(-S.yaw + h), { color: 0xc9ced2, at: S.p(32, -13, h) });
    S.box(0, 2, -2, 110, 14, 36, { color: 0x49515a, kind: 2, win: .7 }); S.box(0, 2, 12.1, 111, .8, 37, { color: 0x7b8792 }); for (let a = -52; a <= 52; a += 8) if (Math.abs(a) > 15) S.box(a, 20.4, -.5, 1.4, 13, 1.2, { color: 0x7b8792 });

    // The lobby is cut into the plinth: a lit hall behind mullions, a desk, a canopy and steps.

    S.box(0, 20.6, 0, 28, 9.6, .6, { color: 0xd8e8ff, glow: .34 }); for (const a of [-14, -9.4, -4.7, 4.7, 9.4, 14]) S.box(a, 21.2, 0, .7, 10, 1, { color: 0x23282e }); S.box(0, 21.2, 5.6, 28, .5, 1, { color: 0x23282e }); S.box(0, 25, 10, 34, 1, 11, { color: 0x2c3138 }); S.box(0, 25, 9.6, 30, .4, 8, { color: 0xdff0ff, glow: .8 }); for (const e of [-1, 1]) S.box(e * 15.6, 29.6, 0, 1, 10, 1, { color: BLUE, glow: 1.2 });
    for (let i = 0; i < 3; i++) S.box(0, 25 + i * 1.6, -.4, 32 + i * 2, 1.4 - i * .4, 3, { color: 0x6a737c });

    const E = S.p(2, -4, 78), eye = (r, t, sy, c, g, dz = 0) => K.add(new THREE.TorusGeometry(r, t, 6, 40).scale(1, sy, 1).rotateY(-S.yaw), { color: c, glow: g, at: E.clone().addScaledVector(S.f, dz) });
    S.box(2, -4.9, 62, 26, 32, 1.2, { color: 0x14171c, gloss: .6 }); eye(11, .8, .58, BLUE, 1.7, .2); eye(5, .9, 1, 0xdff0ff, 1.5, .4); K.add(new THREE.SphereGeometry(2, 14, 8), { color: BLUE, glow: 3, at: E.clone().addScaledVector(S.f, .4) });
    K.letters('ARGUS SECURITY', { at: S.p(0, 20.4, 17.5), yaw: S.yaw, size: 7, mode: 'lit', color: 0xdff0ff, glow: 1.4, back: 0x14171c });
    S.box(-30, .2, 39, 29, 20, 1.6, { color: 0x101318, gloss: .6 }); for (const h of [38.6, 59]) S.box(-30, .4, h, 30, .8, 2.2, { color: 0x7b8792 });
    K.letters('WE ARE HIRING', { at: S.p(-30, 1.3, 53), yaw: S.yaw, size: 3.1, mode: 'holo', color: 0xffd23a }); K.letters('BRING BOOTS', { at: S.p(-30, 1.3, 44.6), yaw: S.yaw, size: 3.1, mode: 'holo', color: 0x7fc0ff });
    S.box(32, 1, 24, 22, 25, 1.2, { color: 0x101318, gloss: .6 }); K.letters('A WEYLAND COMPANY', { at: S.p(32, 1.7, 46.4), yaw: S.yaw, size: 1.7, mode: 'lit', color: 0xbcd8ff }); weyland(K, S, 32, 2, 34, 6.5);
    for (const [i, a] of [-58, 58].entries()) { K.bar(S.p(a, 52, 0), S.p(a, 52, 20), .5); K.letters(i ? 'ENLIST' : 'JOIN UP', { at: S.p(a, 52, 24), yaw: S.yaw + (i ? .4 : -.4), size: 6, mode: 'holo', color: i ? 0x7fc0ff : 0xffd23a, back: 0x3a8cff }); }

    // The court follows the road, so its east wall runs at an angle. Carriers stand in painted bays, one of them open with
    // its crew beside it, and two leave by the gatehouse on patrol.

    const dress = { color: 0x5a6068 };
    for (const [j, b] of [40, 66].entries()) for (let i = 0; i < 6; i++) {
      const a = -34 + i * 11.4; for (const e of [-5.7, 5.7]) { const q = S.p(a + e, b); K.box(q.x, at(q.x, q.z) + .05, q.z, .4, .22, 13, { color: 0xc8d2da, yaw: S.yaw }); } if ((j === 1 && i === 2) || (j === 0 && i === 5)) continue;
      const q = S.p(a, b); carrier(K, spot(K, q.x, q.z, S.yaw), 0, 0, 0, dress);
      if (j === 1 && i === 4) { const F = spot(K, q.x, q.z, S.yaw); K.beam(F.p(0, -4.4, 1.4), F.p(0, -8, .1), 2.8, .25, { color: 0x3a4048 }); F.box(0, -4.35, 1.3, 2.4, 1.5, .2, { color: 0xffd9a0, glow: 1.4 }); for (const [u, v] of [[1.6, -8], [-1.8, -9], [3.4, -5], [-3, -3], [2.6, 2]]) folk.add(F.p(u, v), rnd() * TAU, { color: 0x6f8296, sway: .8 }); }
    }
    const pts = [[-60, 112], [-10, 104], [10, 104], [58, 96], [104, 52], [92, 0], [66, -36], [-66, -36], [-74, 40]].map(([a, b]) => { const q = S.p(a, b); return [q.x, q.z]; }); rampart(K, pts, 6, 1.6, { color: WALL, strip: BLUE, glow: 1.6, gate: 1 });
    for (const [a, b] of [[-62, 114], [59, 99], [106, 53]]) { const q = S.p(a, b); watch(K, q.x, q.z, 18, S.yaw, { color: WALL, trim: BLUE, beam: [.6, .8, 1] }); }

    // The gatehouse: a guard block, a roof over the lane and a barrier arm.

    S.box(17, 104, -1, 10, 9, 11, { color: WALL, kind: 2, win: 1 }); S.box(17, 104, 8, 11.4, .8, 12.4, { color: 0x7b8792 }); S.box(-15, 103, -1, 6, 9, 8, { color: WALL, kind: 2 }); S.box(1, 104, 8.8, 40, 1.4, 10, { color: 0x2c3138 }); S.box(1, 109.2, 8.9, 36, .8, .4, { color: BLUE, glow: 1.6 }); S.box(1, 104, 8.5, 22, .3, 7, { color: 0xdff0ff, glow: 1.2 }); K.beam(S.p(11, 107.6, 1.6), S.p(-1, 107.6, 5.6), .5, .5, { color: HUE.hazard, kind: 7 }); S.box(0, 100, -.4, 18, .6, 1.4, { color: HUE.hazard, kind: 7 });
    for (const [a, b] of [[8, 111], [-8.6, 110.4], [6, 24], [-5, 27], [0, 30], [22, 28], [-20, 27]]) folk.add(S.p(a, b), rnd() * TAU, { color: 0x6f8296, sway: .8 }); for (let i = 0; i < 9; i++) folk.add(S.p(5.4 + (i % 2) * .5, 25.5 + i * 1.5), S.yaw + Math.PI, { color: pick([0xb84a3a, 0xc98a4a, 0x6f7d5a, 0xd8d2c4]), sway: 1.2 });

    // The test bay in the east corner: an armored booth, a gun frame on rails and a scarred plate that takes the shots.

    const G = S.turn(76, 26, .5); G.box(0, -14, -1, 22, 10, 10, { color: 0x49515a, kind: 2 }); G.box(0, -8.9, 4, 17, 2.6, .5, { color: 0xffd9a0, glow: 1 }); G.box(0, -14, 9, 23.4, 1, 11.4, { color: 0x7b8792 }); G.box(0, -8.6, 1, 21, 1, .6, { color: HUE.hazard, kind: 7 });
    for (const e of [-1, 1]) { G.box(e * 5, 14, -.6, .8, 1, 40, { color: 0x9aa3ab, gloss: .7 }); for (const b of [-3, 3]) G.box(e * 5, b, .4, 1, 9, 1, { color: 0xd09a24 }); } for (const b of [-3, 3]) G.box(0, b, 9, 11, 1.2, 1.2, { color: 0xd09a24 }); G.box(0, 0, 6, 3.4, 3.4, 7, { color: 0x2c3138, kind: 2 }); K.bar(G.p(0, 3, 7.6), G.p(0, 11, 7.6), .5, { color: 0x15181c, open: false }); G.box(0, 34, -1, 16, 13, 2.6, { color: 0x6b4a38, kind: 5 }); K.pool(G.x, G.z, 40, .5, [.7, .85, 1]);
    shots = { p: G.p(0, 11.4, 7.6), hit: G.p(0, 32.4, 7.6) }; for (let i = 0; i < 16; i++) { const q = G.p(span(-7, 7), 32.5, span(2, 11)); near.box(q.x, q.y, q.z, span(.5, 1.6), span(.5, 1.6), .3, { color: 0x15120f, yaw: G.yaw }); }

    // Patrols: out of the gate, round the block by the road and back in.

    { const loop = path(K, [[0, 60], [0, 100], [-4, 124], [-60, 134], [-104, 90], [-128, 20], [-92, -56], [0, -62], [90, -58], [124, 0], [130, 60], [80, 122], [22, 126], [4, 112], [4, 80], [12, 53], [4, 53]].map(([a, b]) => S.p(a, b)), { ride: .1, bend: .45, n: 220 }); for (const ph of [0, .46]) guards.push({ path: loop, T: 74, ph, color: 0xffffff }); }
    const T = S.p(-104, -8), pt = K.pad(T.x, T.z, 24, { light: 'white', mark: 'h', h: 6 }); hopper(K, spot(K, T.x, T.z, S.yaw + .5, pt), 0, 0, 0, { s: 1.2, color: 0x3a434d, trim: BLUE, dark: true });
    for (const [a, b, r] of [[0, 62, 90], [-40, 84, 60], [40, 78, 60], [0, 30, 50], [0, -46, 60], [0, 126, 60]]) { const q = S.p(a, b); K.pool(q.x, q.z, r, .32, [.62, .8, 1]); }
    K.beacon(S.p(2, -16, 106), HUE.ruby, { size: 2.2, rate: .4 });
    K.place({
      name: 'Argus Security', kicker: 'Recruiting office', district: site.district, pri: 2, at: S.p(2, 20, 42), view: { dist: 310, az: 34, pol: 73 },
      text: [
        'The sergeant at the desk has a chair for you, a form, and a very good memory for what you say while you fill it in.',
        "Argus began as the guards at Weyland's own doors. It now sells protection to other corporations and a few governments, and it builds the vehicles it arrives in. This office hires, trains and posts its people round the colony, and tests new equipment behind the back wall. The carriers in the court are parked facing out.",
        'The bars along the road go quiet when an Argus jacket comes in. Nobody here thinks of it as rudeness. Whatever its officers hear by midnight, someone at Weyland has read by breakfast.',
      ],
    });
  }

  // ---------- the Starshield Complex ----------

  let squad = null;

  {
    const S = spot(K, SX, SZ, face(X - SX, Z - SZ)), N = 8, STEEL = 0x74787c, GOLD = 0xffc94a, RO = 310, RI = 222, pts = [];

    // The wall is an eight-pointed star. Towers stand on the points, and the gate sits in a notch.

    for (let i = 0; i < N * 2; i++) { const t = (i + 1) / N * Math.PI, r = i % 2 ? RI : RO, q = S.p(Math.sin(t) * r, Math.cos(t) * r); pts.push([q.x, q.z]); }
    const ge = S.p(0, RI), notch = [S.p(-15, RI + 4), S.p(15, RI + 4)], wall = [...pts.slice(0, 15), [notch[0].x, notch[0].z], [notch[1].x, notch[1].z]];
    rampart(K, wall, 15, 4, { color: STEEL, strip: GOLD, glow: .85, gate: 15 });
    for (let i = 0; i < N; i++) { const [a, b] = pts[i * 2]; watch(K, a, b, 34, face(a - SX, b - SZ), { color: 0x5c6064, trim: GOLD, live: true }); const f = new V(a - SX, 0, b - SZ).normalize(); lights.push({ x: a + f.x * 5, y: at(a, b) + 35.5, z: b + f.z * 5, f, ph: i * 2.4 }); }
    for (const s of [-1, 1]) { S.box(s * 23, RI + 2, -2, 15, 28, 18, { color: STEEL, kind: 2, win: .8 }); S.box(s * 23, RI + 2, 26.2, 17, 2, 20, { color: SOOT }); S.box(s * 23, RI + 11.4, 5, 2, 17, .7, { color: GOLD, glow: 1.8 }); }
    S.box(0, RI + 2, 16, 32, 6, 9, { color: STEEL, kind: 2 }); K.letters('STARSHIELD', { at: S.p(0, RI + 6.7, 19), yaw: S.yaw, size: 3.6, mode: 'lit', color: 0xffe9b8, glow: 2.4 }); for (let a = -14; a <= 14; a += 4) { const q = S.p(a, RI + 4); K.box(q.x, at(q.x, q.z) - .6, q.z, 4.1, 1.5, 1.4, { color: HUE.hazard, kind: 7, yaw: S.yaw }); }
    for (const s of [-1, 1]) { S.box(s * 23, RI + 2, 8, 16.4, .8, 19.4, { color: 0x9a9b9a }); S.box(s * 23, RI + 2, 17, 16.4, .8, 19.4, { color: 0x9a9b9a }); for (const e of [-7, 7]) S.box(s * 23 + e, RI + 11.4, 0, 1.2, 26, 1, { color: 0x9a9b9a }); folk.add(S.p(s * 11, RI + 12), S.yaw, { color: 0x8a8468, s: 1.3, sway: .5 }); }

    // The emblem: a gold star on a shield.

    const emblem = (F, a, b, h, r) => {
      const sh = [[-.86, .8], [0, 1.02], [.86, .8], [.8, -.1], [.46, -.7], [0, -1.08], [-.46, -.7], [-.8, -.1]], pos = [], five = Array.from({ length: 10 }, (_, i) => { const t = i / 10 * TAU, k = i % 2 ? .26 : .64; return [Math.sin(t) * k, Math.cos(t) * k]; });
      sh.forEach((p, i) => { const q = sh[(i + 1) % 8]; pos.push(...F.p(a, b, h), ...F.p(a + p[0] * r, b, h + p[1] * r), ...F.p(a + q[0] * r, b, h + q[1] * r)); K.beam(F.p(a + p[0] * r, b + .3, h + p[1] * r), F.p(a + q[0] * r, b + .3, h + q[1] * r), r * .09, r * .09, { color: GOLD, glow: 1.3 }); });
      K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), { color: 0x1c2e4e, glow: .5 });
      const st = []; five.forEach((p, i) => { const q = five[(i + 1) % 10]; st.push(...F.p(a, b + .6 + r * .06, h), ...F.p(a + p[0] * r, b + .5, h + p[1] * r), ...F.p(a + q[0] * r, b + .5, h + q[1] * r)); }); K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(st, 3)), { color: 0xffe08a, glow: 1.6 });
    };

    // Paving, a ring road, and a bunker with its own lamp in every point of the star.

    // The paving is draped: rings of cells from the middle out, each corner on the ground.

    {
      const pos = [], edge = (k, m) => { const j = Math.floor(k), f = k - j, [x, z] = pts[(j + 15) % 16], [u, v] = pts[j % 16], q = m * .972; const px = SX + (x + (u - x) * f - SX) * q, pz = SZ + (z + (v - z) * f - SZ) * q; return [px, at(px, pz) + .25, pz]; };
      const n = 26, seg = 9; for (let i = 0; i < 16 * seg; i++) for (let j = 0; j < n; j++) { const a = edge(i / seg, j / n), b = edge((i + 1) / seg % 16, j / n), c = edge(i / seg, (j + 1) / n), d = edge((i + 1) / seg % 16, (j + 1) / n); pos.push(...a, ...c, ...b, ...b, ...c, ...d); }
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); K.add(g, { color: 0x7f8182, kind: 2, gloss: .15 });
    }
    for (let i = 0; i < 128; i++) { const t = (i + .5) / 128 * TAU, q = S.p(Math.sin(t) * (RI - 14), Math.cos(t) * (RI - 14)); if (i > 4 && i < 123 && i % 4) K.box(q.x, at(q.x, q.z) + .22, q.z, 8.4, .2, .8, { color: GOLD, glow: .7, yaw: S.yaw - t }); }
    for (let i = 0; i < N; i++) { const t = (i * 2 + 1) / N * Math.PI, Q = S.turn(Math.sin(t) * (RI + 18), Math.cos(t) * (RI + 18), -t); Q.box(0, 0, -1, 34, 13, 16, { color: 0x5f6265, kind: 2, win: .8 }); Q.box(0, 0, 12.2, 36, 1.1, 18, { color: SOOT }); for (let a = -15; a <= 15; a += 6) Q.box(a, 0, -1, 1, 14, 17.4, { color: 0x85888a }); Q.drum(8, 0, 13, 3, 3, 2, { color: 0x85888a, seg: 12 }); K.bar(Q.p(8, 0, 14), Q.p(8, 9, 17), .5, { color: 0x2c2e30 }); Q.box(0, 18, -1, 14, 9, 12, { color: STEEL, kind: 2, win: 1.2 }); const q = Q.p(0, 8); K.pool(q.x, q.z, 50, .4, [1, .88, .62]); }

    // The keep: two slabs that carry the emblem between them, over a stepped block.

    const TRIM = 0x9a9ea2, fit = (a, b, h0, w, h, d, step = 7) => { for (const e of [-1, 1]) { const n = Math.round(w / step); for (let i = 0; i <= n; i++) S.box(a - w / 2 + i * w / n, b + e * d / 2, h0, 1.1, h, 1.4, { color: TRIM }); const m = Math.round(d / step); for (let i = 0; i <= m; i++) S.box(a + e * w / 2, b - d / 2 + i * d / m, h0, 1.4, h, 1.1, { color: TRIM }); } for (let v = 8.4; v <= h; v += 8.4) S.box(a, b, h0 + v - .5, w + 1.8, .8, d + 1.8, { color: 0x4a4d50 }); };
    S.box(0, -40, -2, 96, 24, 52, { color: 0x5c6064, kind: 2, win: .8 }); fit(0, -40, 0, 96, 22, 52); S.box(0, -40, 21.6, 98, 1.2, 54, { color: TRIM }); S.box(0, -40, 22.2, 84, 12, 42, { color: 0x4e5256, kind: 2, win: .9 }); S.box(0, -40, 33.8, 86, 1.2, 44, { color: TRIM });
    for (const s of [-1, 1]) { S.box(s * 28, -42, 20, 15, 76, 30, { color: 0x5c6064, kind: 2, win: .9, gloss: .35 }); fit(s * 28, -42, 34, 15, 61, 30, 5); S.box(s * 28, -26, 26, 1.4, 68, 1.2, { color: GOLD, glow: 1.4 }); S.box(s * 28, -58, 26, 1.4, 68, 1.2, { color: GOLD, glow: 1.4 }); S.box(s * 28, -42, 96.2, 18, 1.6, 33, { color: SOOT }); S.box(s * 28, -46, 97.6, 8, 5, 10, { color: 0x4a4d50, kind: 2 }); K.bar(S.p(s * 28, -36, 97), S.p(s * 28, -36, 116), .3, { px: 1 }); K.beacon(S.p(s * 28, -36, 117), HUE.ruby, { size: 2.2, rate: .4 }); }
    S.box(0, -13.4, 0, 24, 13, .8, { color: 0xffe2a8, glow: .7 }); for (let a = -12; a <= 12; a += 4) S.box(a, -12.8, 0, .8, 13, 1.2, { color: 0x2c2e30 }); S.box(0, -8, 13, 34, 1.4, 14, { color: 0x3a3c40 }); S.box(0, -8, 12.6, 30, .4, 11, { color: 0xfff0d0, glow: 1.1 }); for (const s of [-1, 1]) { S.box(s * 15, -2, -1, 1.6, 14.4, 1.6, { color: TRIM }); S.box(s * 38, -40, 34.6, 10, 5, 14, { color: 0x4a4d50, kind: 2 }); } for (let i = 0; i < 5; i++) S.box(0, -4 + i * 1.8, -.6, 34, 2.8 - i * .5, 2, { color: 0x7f8182 });
    S.box(0, -44, 40, 40, 44, 6, { color: 0x2a2e36, kind: 2 }); emblem(S, 0, -39.4, 63, 18); emblem(S.turn(0, -44, Math.PI), 0, 4.6, 63, 18);

    // The old station the company took over: a war-damaged dome with a new roof plate, tied into the keep.

    const od = S.p(0, -140), D = K.dome(od.x, od.z, 52, { poor: true, type: 'rib', ring: 1.3, win: .8, locks: 3 }); for (let i = 0; i < 9; i++) { const t = span(0, TAU), b = span(.3, 1.1), q = new V(od.x + Math.cos(t) * 52 * Math.cos(b), D.top + D.H * Math.sin(b), od.z + Math.sin(t) * 52 * Math.cos(b)); K.box(q.x, q.y - 2.6, q.z, span(8, 15), 3.6, span(8, 15), { color: pick([0x74787c, 0x8a8f94, 0x5c6064]), kind: 2, yaw: rnd() * 3 }); }
    const k0 = S.p(0, -64), k1 = S.p(0, -90); K.tube([[k0.x, k0.z], [k1.x, k1.z]], 3, { windows: true, nodes: false }); K.crew(od.x, od.z, D, { n: 5 });

    // Slab barracks stand in ranks on both flanks, each block with its number and a lit stair end.

    // Three kinds take turns: the long block, the stepped block and the block with a barrel-roofed gym. Tubes tie a rank
    // together at its inner ends.

    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
      const b = 70 - i * 44, a = s * (124 + (i === 2 ? 14 : i % 4 ? 6 : -8)), type = i % 3, h = [24, 31, 20][type], q0 = S.p(a, b), W = 0x5f6265, B = spot(K, q0.x, q0.z, S.yaw), w = type === 2 ? 56 : 84, c = type === 2 ? s * 14 : 0;
      B.box(c, 0, -3, w + 3, 5, 18, { color: 0x34363a, kind: 2 }); B.box(c, 0, 2, w, h - 2, 15, { color: W, kind: 2, win: .8 });
      if (type === 1) { B.box(s * 14, 0, h, 50, 8.4, 13, { color: W, kind: 2, win: .8 }); B.box(s * 14, 0, h + 8, 52, 1, 15, { color: TRIM }); }
      if (type === 2) { const G = B.turn(-s * 28, 0); K.bar(G.p(-13, 0, 5), G.p(13, 0, 5), 11, { color: 0x74787c, kind: 2, seg: 20, open: false }); for (let k = -2; k <= 2; k++) K.bar(G.p(k * 6 - .5, 0, 5), G.p(k * 6 + .5, 0, 5), 11.5, { color: TRIM, seg: 20, open: false }); for (const k of [-9, -3, 3, 9]) G.box(k, 0, 15.9, 3.4, .5, 7, { color: 0xffe2a8, glow: 1 }); }
      for (let v = 6; v < h; v += 4.2) B.box(c, 0, v, w + 1, .5, 16.2, { color: v > h - 4.2 ? TRIM : 0x8a8d90 }); B.box(c, 0, h - .6, w + 1.8, 1.2, 17, { color: TRIM });
      for (let k = 0, n = Math.round(w / 7); k <= n; k++) for (const e of [-1, 1]) B.box(c - w / 2 + k * w / n, e * 7.7, 2, .9, h - 2, 1, { color: 0x8a8d90 });
      for (let k = -2; k <= 2; k++) { B.box(c + k * w * .17, -3, h + .6, 5.4, .3, 6, { color: HUE.chalk }); B.box(c + k * w * .17, -3, h + .2, 1, 2.4, 6.4, { color: 0x4a4d50 }); } if (type !== 1) { B.drum(c + 9, 3.6, h, 1.8, 1.8, 3.4, { color: 0x8a8d90, seg: 12 }); B.drum(c + 14, 3.6, h, 1.8, 1.8, 3.4, { color: 0x8a8d90, seg: 12 }); } const mx = c - s * w * .4; K.bar(B.p(mx, 2, h), B.p(mx, 2, h + 13), .2, { px: .9 }); K.beacon(B.p(mx, 2, h + 13.4), GOLD, { size: 1, rate: .4 });

      // The airlock faces the court, and an open stair climbs the outer end wall.

      const D = B.turn(c, 8.4); D.box(0, 0, 0, 9, 7.4, 1.6, { color: 0x34363a, kind: 2 }); D.box(0, .8, .8, 5, 5, .6, { color: 0xffe2a8, glow: .9 }); D.box(0, 1.1, .8, .5, 5, .6, { color: 0x34363a }); D.box(0, 2.6, 7, 11, .6, 5.4, { color: TRIM }); D.box(0, 2.6, 6.7, 8, .3, 3.6, { color: 0xfff0d0, glow: 1.6 }); D.box(0, 4, -.6, 9, 1, 5, { color: 0x7f8182 });
      const e0 = c + s * (w / 2 + 2); for (let k = 0; k * 4.2 + 2 < h - 2; k++) { K.beam(B.p(e0, k % 2 ? 6 : -6, 2 + k * 4.2), B.p(e0, k % 2 ? -6 : 6, 6.2 + k * 4.2), 2.6, .5, { color: TRIM }); B.box(e0, k % 2 ? -7 : 7, 5.9 + k * 4.2, 3, .4, 3, { color: TRIM }); B.box(e0 - s * 1.6, k % 2 ? -4 : 4, 7.4 + k * 4.2, .3, .5, 2, { color: 0xffe2a8, glow: 2 }); } for (const e of [-8, 8]) B.box(e0 + s * 1.2, e, 0, .5, h, .5, { color: 0x4a4d50 });
      B.box(c + s * w * .34, 8.2, h - 11, 11, 8, .6, { color: 0x1c1e22 }); K.letters(`${s > 0 ? 'B' : 'A'}${i + 1}`, { at: B.p(c + s * w * .34, 8.6, h - 7), yaw: S.yaw, size: 5, mode: 'lit', color: 0xffe9b8, glow: 1.3 });
      const q = S.p(a, b + 22); K.pool(q.x, q.z, 40, .3, [1, .9, .7]); if (i < 4) { const u = S.p(s * 84, b - 9), v = S.p(s * 84, b - 35); K.tube([[u.x, u.z], [v.x, v.z]], 2.2, { windows: true, nodes: false, color: 0x8a8d90 }); } for (let k = 0; k < 2; k++) folk.add(S.p(a + span(-34, 34), b + span(13, 26)), rnd() * TAU, { color: 0x8a8468, sway: .8 });
    }

    // The drill court with the star laid in its paving, a roofless kill house, the motor pool and two dropship pads.

    // The court is a plinth as high as the highest ground under it. The recruits run the star's points.

    let CT = -1e9, low = 1e9; for (let a = -59; a <= 59; a += 11.8) for (let b = 43; b <= 167; b += 12.4) { const q = S.p(a, b), h = at(q.x, q.z); CT = Math.max(CT, h); low = Math.min(low, h); } CT += .5;
    const C0 = S.p(0, 105), on = (a, b, h) => { const q = S.p(a, b); return new V(q.x, CT + h, q.z); }, slab = (a, b, w, d, h0, h1, o) => { const q = S.p(a, b); K.box(q.x, h0, q.z, w, h1 - h0, d, { yaw: S.yaw, ...o }); };
    slab(0, 105, 112, 118, low - 1.5, CT, { color: 0x595b5e, kind: 2, gloss: .3 }); for (const e of [-1, 1]) { slab(e * 56, 105, 1.4, 119, low - 1.5, CT + .5, { color: TRIM }); slab(0, 105 + e * 59, 113, 1.4, low - 1.5, CT + .16, { color: TRIM }); for (let k = 0; k < 3; k++) slab(0, 105 + e * (60.4 + k), 40, 1.2, low - 1.5, Math.max(low, CT - .3 - k * .35), { color: 0x7f8182 }); }
    for (let k = -4; k <= 4; k++) if (k) slab(k * 11, 105, .35, 112, CT, CT + .06, { color: 0x85888a });
    { const pos = [], f = k => { const t = k / 10 * TAU, r = k % 2 ? 17 : 44; return on(Math.sin(t) * r, 105 + Math.cos(t) * r, .22); }; for (let i = 0; i < 10; i++) pos.push(...on(0, 105, .22), ...f(i), ...f(i + 1)); K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), { color: 0xb8862c, glow: .26 }); for (let i = 0; i < 10; i++) K.beam(up(f(i), .05), up(f(i + 1), .05), .7, .3, { color: 0xffe08a, glow: .6 }); K.add(new THREE.RingGeometry(48, 50, 64).rotateX(-Math.PI / 2), { color: 0xc89a3c, glow: .45, at: [C0.x, CT + .2, C0.z] }); for (let i = 0; i < 5; i++) { const p = f(i * 2); K.drum(p.x, p.y, p.z, .5, .3, 2.4, { color: HUE.hazard, seg: 8 }); K.beacon(up(p, 2.8), GOLD, { size: 1.2, mode: 'pulse', phase: i / 5, rate: .4 }); } }
    squad = { path: path(K, Array.from({ length: 10 }, (_, k) => { const t = k / 10 * TAU, r = k % 2 ? 19 : 45; return on(Math.sin(t) * r, 105 + Math.cos(t) * r, .25); }), { bend: 0, n: 300 }), ids: Array.from({ length: 16 }, () => folk.add(C0, 0, { color: 0xd8b45a, s: 1.3 })) };
    for (const [a, b] of [[-6, 105], [7, 103]]) folk.add(on(a, b, .1), rnd() * TAU, { color: 0xb8322a, s: 1.35, sway: .6 });
    for (const s of [-1, 1]) for (const b of [50, 160]) { const p = on(s * 53, b, 0); K.bar(p, up(p, 20), .4, { px: 1 }); K.box(p.x, p.y + 20, p.z, 4, 1, 1.4, { color: 0x34363a, yaw: S.yaw }); K.beacon(up(p, 19.6), HUE.white, { size: 2.2, mode: 'steady' }); }
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const q = S.p(s * 72, 60 + i * 13); carrier(K, spot(K, q.x, q.z, S.yaw - s * Math.PI / 2, at(q.x, q.z) + .25), 0, 0, 0, { color: 0x6a6e70, trim: GOLD }); }
    for (let i = 0; i < 26; i++) { const g = 9, u = Math.floor(rnd() * 6), v = Math.floor(rnd() * 5), t = rnd() < .5; S.box(112 + u * g, 100 + v * g + (t ? 0 : g / 2), -1.5, t ? g : .8, 6.5, t ? .8 : g, { color: pick([0x8a8f94, 0xa8452e, 0x85888a]), kind: 2 }); }
    for (const [a, b] of [[116, 104], [130, 118], [148, 126], [134, 138]]) folk.add(S.p(a, b), rnd() * TAU, { color: 0x8a8468, s: 1.2, sway: 1 });
    { const q = S.p(134, 120); K.pool(q.x, q.z, 52, .8, [1, .35, .25]); for (const [a, b] of [[108, 94], [166, 94], [108, 146], [160, 146]]) { K.bar(S.p(a, b, -1), S.p(a, b, 16), .3, { px: 1 }); K.beacon(S.p(a, b, 16.5), HUE.red, { size: 2, mode: 'steady' }); } }
    for (const [i, a, b] of [[0, -132, 122], [1, -104, -158], [2, 104, -158]]) { const q = S.p(a, b), T = K.pad(q.x, q.z, 32, { light: i ? 'emerald' : 'white', mark: 'h', h: 2 }); if (!i) { const go = (r, d, h) => { const t = d * Math.PI / 180; return S.p(Math.sin(t) * r, Math.cos(t) * r, h); }; flying.push({ path: path(K, [new V(q.x, T, q.z), new V(q.x, T + 18, q.z), new V(q.x, T + 50, q.z), go(330, -70, 90), go(420, -130, 120), go(430, 170, 120), go(420, 90, 120), go(400, 20, 110), go(270, -30, 80), new V(q.x, T + 55, q.z), new V(q.x, T + 18, q.z)], { n: 240 }), T: 62, rest: .22, ph: .3, s: 1.9, tint: 0x6a6e74, pad: [q.x, T, q.z, 32] }); } else hopper(K, spot(K, q.x, q.z, S.yaw + i * .7, T), 0, 0, 0, { s: 1.6, color: 0x5c6064, trim: GOLD, dark: true }); K.pool(q.x, q.z, 60, .7, [.9, .95, 1]); }
    { const loop = path(K, Array.from({ length: 24 }, (_, i) => { const t = i / 24 * TAU, r = i % 24 < 2 || i > 21 ? 338 : 352; return S.p(Math.sin(t) * r, Math.cos(t) * r); }), { ride: .1, n: 240 }); for (const ph of [0, .5]) guards.push({ path: loop, T: 190, ph, color: 0xffe6b0 }); }
    for (const [a, b, r, k] of [[0, 105, 100, .5], [0, -4, 60, .5], [0, RI + 30, 70, .7], [0, -140, 100, .45], [-170, -10, 80, .22], [170, -10, 80, .22]]) { const q = S.p(a, b); K.pool(q.x, q.z, r, k, [1, .88, .62]); }
    platform(S, 58, RO + 55, X - SX, Z - SZ, 'STARSHIELD', 0xffe08a);
    K.place({
      name: 'Starshield Complex', kicker: 'Prisec headquarters', district: site.district, at: S.p(0, 10, 40), view: { dist: 480, az: 137, pol: 66 }, pri: 1,
      text: [
        'The recruits run the star at 0500, point to point, in full suits. The instructors call it the scenic route.',
        'Starshield rents out safety. A shopkeeper can have one bored guard for the night, and a corporation can have a company of former soldiers with their own dropships. The payroll here is as long as that of the NAPD on Luna. The contracts say defense. Some clients have paid extra for a loose reading of the word.',
        'The patched dome behind the keep is older than the walls. The company bought it as wreckage after the War, moved in behind a row of air tents and built outward. New hires are shown the burn marks on the inside and told not to paint over them.',
      ],
    });
  }

  // ---------- everything that moves ----------

  folk.build();
  const blank = n => Array.from({ length: n }, () => new THREE.Matrix4()), o = {};
  const lifts = hoists(K, cranes.length + 1, CARGO), arm = K.copies(jib, blank(1), { moving: true }), beds = K.copies(truck, blank(trucks.length), { moving: true });
  const cars = K.copies(S => { const M = onto(K, S); carrier(M, spot(M, 0, 0, 0, 0), 0, 0, 0, { color: 0x6a7078, trim: 0xd8d8d0 }); S.box(0, 4.6, -.6, 1.4, .5, .5, { color: 0x5aa0ff, glow: 3 }); }, blank(guards.length), { moving: true });
  trucks.forEach((r, i) => beds.setColorAt(i, new THREE.Color(r.color))); guards.forEach((r, i) => cars.setColorAt(i, new THREE.Color(r.color)));
  const fort = P(SX, 0, SZ), office = L.p(-215, 330), gun = shots, fx = effects(K, { cones: lights.length + flying.length * 2 + 1, discs: lights.length + flying.length * 2 + trucks.length + guards.length, dots: lights.length + flying.length * 3 + 2 });
  const c0 = fx.take('cone', lights.length + 1), d0 = fx.take('disc', lights.length), d1 = fx.take('disc', trucks.length + guards.length), l0 = fx.take('dot', lights.length + 2), fly = flights(K, fx, flying);

  // Runs the vehicles rs as copies of mesh, each with the light of its headlamps on the ground ahead.

  const drive = (mesh, rs, t, lamp) => {
    for (let i = 0; i < rs.length; i++) { const r = rs[i], u = t / r.T + r.ph, k = u - Math.floor(u), s = (r.s ?? 1) * Math.min(1, k * 60, (1 - k) * 60); r.path.get(k, o); pose(mesh, i, o, { s: s || .001, pitch: -Math.atan(o.slope) }); fx.disc(lamp + i, o.x + Math.sin(o.yaw) * 16, o.z + Math.cos(o.yaw) * 16, 12, .6 * s, .55 * s, .42 * s); }
    mesh.instanceMatrix.needsUpdate = true;
  };
  return {
    update(t, dt, cam, d) {
      fx.show(d < 5000); beds.visible = arm.visible = d < 1600; lifts.show(d); cars.visible = Math.min(cam.position.distanceTo(fort), cam.position.distanceTo(office)) < 700;
      drive(beds, trucks, t, d1); drive(cars, guards, t, d1 + trucks.length); fly(t, d < 5000);
      for (let i = 0; i < cranes.length; i++) work(lifts, i, cranes[i], t, 36, i * .27);
      { const y = Math.sin(t * .05) * 1.4 + .6, r = tower.s * (60 + 20 * Math.sin(t * .06)), w = y - .04 * Math.cos(t * .05), top = tower.p.y + 1; o.x = tower.p.x; o.y = tower.p.y; o.z = tower.p.z; o.yaw = y; pose(arm, 0, o, { s: tower.s }); arm.instanceMatrix.needsUpdate = true; lifts.lift(cranes.length, tower.p.x + Math.sin(w) * r, top - 30 - 12 * Math.sin(t * .1), tower.p.z + Math.cos(w) * r, y + .3, top); }
      lifts.flush();

      // Each tower's searchlight sweeps an arc of ground outside the wall.

      for (let i = 0; i < lights.length; i++) {
        const l = lights[i], a = Math.sin(t * .23 + l.ph) * .85, r = 95 + 26 * Math.sin(t * .17 + l.ph * 1.7), c = Math.cos(a), s = Math.sin(a), x = l.x + (l.f.x * c - l.f.z * s) * r, z = l.z + (l.f.z * c + l.f.x * s) * r, y = at(x, z), dx = x - l.x, dy = y - l.y, dz = z - l.z;
        fx.cone(c0 + i, l.x, l.y, l.z, dx, dy, dz, Math.hypot(dx, dy, dz) * 1.15, 19, .5, .46, .34); fx.disc(d0 + i, x, z, 21, 1.1, 1, .72); fx.dot(l0 + i, l.x, l.y, l.z, 4, 1, .92, .7);
      }

      // The test gun fires three rounds, then waits.

      const w = t % 9, shot = w < 1.5 && w % .5 < .09 ? 1 : 0, h = gun.hit, m = gun.p, n = lights.length;
      fx.cone(c0 + n, m.x, m.y, m.z, h.x - m.x, h.y - m.y, h.z - m.z, 24, 1.2, 1.6 * shot, 1.8 * shot, 2.4 * shot); fx.dot(l0 + n, m.x, m.y, m.z, 7, shot, shot, 1.6 * shot); fx.dot(l0 + n + 1, h.x, h.y, h.z, 6, 1.6 * shot, .9 * shot, .3 * shot);
      if (folk.update(t, cam)) for (let i = 0; i < squad.ids.length; i++) { squad.path.get(t / 78 - i * .0125 - (i >> 2) * .008, o); folk.set(squad.ids[i], o, { s: 1.3, lift: Math.abs(Math.sin(t * 3.2 + i * .9)) * .7, pitch: .14 }); }
      fx.flush();
    },
  };
}
