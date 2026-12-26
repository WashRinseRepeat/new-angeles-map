// Melange's southeast fan: a transfer hub at its center with docks and belts along the sectors (layout.js FIELDS), and
// the subsidiary station on its south edge, a bought-out company's domes with clone barracks and depots round them.
// Shapes, sizes and the old company's name are INVENTED. The kit's center is the station.

import { SITES } from '../layout.js';
import { OCHRE, DUST, GRIME, DEG, fleet, echelon, conveyor, ore, haze, smoked, bunker, heap, dock, dress, embers, figure, glows, train } from './melange.js';
import { live, rover } from './arena.js';

const FAN = SITES['melange-se'], [SX, SZ] = FAN.station;

export const site = { ...FAN, x: SX, z: SZ, accent: OCHRE };

export default async function build(K) {
  const Life = live(K), { THREE, V, HUE, P, at, rnd, ring, TAU } = K, HX = FAN.x, HZ = FAN.z, hy = at(HX, HZ), sy = at(SX, SZ);
  const polar = (b, r) => [HX + Math.sin(b * DEG) * r, HZ - Math.cos(b * DEG) * r], F = (b, r) => P(polar(b, r)[0], 0, polar(b, r)[1]);
  const S = (dx, dz, h = 0) => P(SX + dx, h, SZ + dz), OLD = 0x3d6a74, IRON = HUE.iron, PALE = 0xb9b2a4;

  const upright = () => innerWidth < innerHeight;
  K.place({
    name: 'Melange Subsidiary Station', kicker: 'Southeast mining fields', district: site.district, at: new V(SX - 10, sy + 34, SZ - 20), look: new V(SX - 26, sy + 24, SZ + 34), pri: 2,
    view: { get dist() { return upright() ? 560 : 375; }, get az() { return upright() ? 6 : 12; }, pol: 73 },
    text: [
      'The Subsidiary Station services the harvesters and haulers of the southeast fields. It was the home of Nectaris & Fenn Minerals until Melange bought the company. Flakes of teal paint still cling to the old domes, and an ochre Melange banner hangs over the end of the Nectaris sign. One corner has come loose and flaps whenever a hopper lands.',
      'The old crews were given a ticket to Lunacent and a week to pack. Melange\'s clones live behind a wire fence in two rows of sheds banked with soil, six to a room, with their washing strung between the walls. One dome is dark. The company let its air freeze and lists it as empty, although drivers on the night haul have seen a hand lamp moving behind the panes. The old ballroom is now a store for harvester tires, stacked under a chandelier that nobody took down.',
    ],
  });

  // ---------- the hub at the fan's center ----------

  const R = 104, hub = K.glass(HX, HZ, R, { h: .52, ribs: 20, rings: 3, tint: 0xff8a3a, glow: .3, pierce: [[HX, HZ, 13]], ribGlow: .1, ribColor: 0x6b655a, win: 1, collar: 10 });
  const smoke = [{ x: HX, z: HZ, r: R * .985, h: .515, y: hub.top - .4, glow: 1.1, seed: .5 }];
  K.drum(HX, hy - 1, HZ, R * 1.12, R * 1.05, 5, { seg: 48, color: DUST, kind: 5 }).drum(HX, hy + 4.2, HZ, R * 1.055, R * 1.055, .8, { seg: 48, open: true, color: OCHRE, glow: 1, kind: 6 });
  K.drum(HX, hy, HZ, 16, 12, 66, { seg: 8, color: GRIME, kind: 2, win: 1 }).drum(HX, hy + 66, HZ, 14, 11, 16, { seg: 8, color: HUE.basalt, win: .4 }).drum(HX, hy + 82, HZ, 12.5, 12.5, 2, { seg: 8, color: OCHRE });
  K.lattice(new V(HX, hy + 84, HZ), new V(HX, hy + 116, HZ), { w: 2.4 }); K.beacon(new V(HX, hy + 117, HZ), HUE.ruby, { size: 2, mode: 'blink' });
  for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) K.letters('2M', { at: new V(HX - Math.sin(yaw) * 13, hy + 74, HZ + Math.cos(yaw) * 13), yaw, size: 9, color: 0xffa63c, mode: 'lit', glow: 1.5 });
  ring(5, a => { const x = HX + Math.cos(a) * 58, z = HZ + Math.sin(a) * 58; K.drum(x, hy, z, 11, 8, 26, { seg: 12, color: 0x4a4640, kind: 2 }).drum(x, hy + 5, z, 11.2, 11, 2.4, { seg: 12, open: true, color: 0xff6a1e, glow: 2.4 }); });
  K.pool(HX, HZ, 150, 1, [1, .56, .26]);

  const parked = [[8, 1, 6], [30, 2, 60], [64, 3, null], [122, 4, 8], [166, 5, 70], [236, 6, 4], [276, 7, null], [324, 8, 64]].map(([b, n, s]) => dock(K, HX, HZ, 132, b, n, s)).filter(Boolean);

  // Silos in a row, their catwalk, and a yard of heaps on the open north side.

  for (let i = 0; i < 6; i++) {
    const [x, z] = [HX - 250 + i * 6, HZ + 60 - i * 34], y = at(x, z) - 1;
    K.drum(x, y, z, 14, 14, 52, { seg: 20, color: [DUST, 0x958c7d][i % 2], kind: 2 }).drum(x, y + 52, z, 14, 4, 8, { seg: 20, color: GRIME, kind: 2 }).drum(x, y + 40, z, 14.4, 14.4, 3, { seg: 20, open: true, color: OCHRE }).drum(x, y + 14, z, 14.5, 14.5, 1, { seg: 20, open: true, color: HUE.amber, glow: 1.4 });
    K.beacon(new V(x, y + 62, z), HUE.amber, { size: 1.2, mode: 'pulse', phase: i / 6 });
  }
  K.pool(HX - 225, HZ - 30, 120, .9);
  for (const [b, r, s] of [[18, 330, 58], [36, 400, 70], [50, 300, 48], [40, 470, 54], [250, 400, 60], [244, 520, 44], [256, 560, 52]]) heap(K, ...polar(b, r), s);
  for (const [b, r] of [[84, 260], [150, 300], [203, 290], [292, 300], [338, 300]]) bunker(K, ...polar(b, r), 50, 13, 32, (b + 180) * DEG, { win: .9 });

  // ---------- belts, transfer houses and the tube ----------

  const house = (b, r) => { const p = F(b, r), yaw = b * DEG; K.box(p.x, p.y - 1, p.z, 24, 34, 30, { color: GRIME, kind: 2, win: 1, yaw }).box(p.x, p.y + 33, p.z, 27, 2.4, 33, { color: OCHRE, yaw }).box(p.x, p.y - 1, p.z, 34, 8, 44, { color: DUST, kind: 5, yaw }); K.beacon(new V(p.x, p.y + 40, p.z), HUE.emerald, { size: 2, mode: 'pulse', phase: r / 900 }); K.pool(p.x, p.z, 130, .9, [1, .74, .46]); };
  const SB = Math.atan2(SX - HX, HZ - SZ) / DEG + 360, SR = Math.hypot(SX - HX, SZ - HZ);
  const lines = [[143, 2960], [189, 2960], [97, 2960], [347, 2960], [SB, SR - 190]].map(([b, r]) => conveyor(K, F(b, 112), F(b, r), 24, { h1: 13, step: 56, lamps: 4 }));
  for (const [b, rs] of [[143, [1200, 2960]], [189, [1500, 2960]], [97, [1900, 2960]], [347, [1300, 2960]], [SB, [1500, SR - 180]]]) for (const r of rs) house(b, r);

  // Passengers ride in a tube: in from Kaguya through the gap at bearing 303, and on to the station beside its belt.

  const [ex, ez] = polar(303, 2950), off = [Math.cos(SB * DEG) * 42, Math.sin(SB * DEG) * 42], tube = { color: PALE, kind: 5, rib: 60, nodes: false, windows: .8 }, stop = [polar(SB, SR - 215)[0] + off[0], polar(SB, SR - 215)[1] + off[1]];
  await K.rest();
  K.tube([[ex, ez], polar(303, 150)], 4, tube); K.tube([[polar(SB, 150)[0] + off[0], polar(SB, 150)[1] + off[1]], stop], 4, tube);
  for (const r of [700, 1300, 1900, 2500]) K.pool(...polar(303, r), 60, .5);
  const platform = (x, z, yaw) => {
    const g = at(x, z), r = [Math.cos(yaw), Math.sin(yaw)];
    K.box(x, g - 3, z, 70, 5, 24, { color: PALE, kind: 5, yaw }).box(x, g + 2, z, 71, .6, 25, { color: OCHRE, yaw }).box(x, g + 2.6, z, 44, 7, 13, { color: GRIME, kind: 2, win: 1.5, yaw }).box(x, g + 9.6, z, 58, 1, 22, { color: DUST, kind: 5, yaw });
    for (const k of [-1, 1]) K.lock(x + r[0] * 29 * k, z + r[1] * 29 * k, yaw, { s: 1.2, color: PALE, y: g + 2 });
    K.letters('MELANGE', { at: new V(x - Math.sin(yaw) * 11.3, g + 13, z + Math.cos(yaw) * 11.3), yaw, size: 4.4, color: 0xffa63c, mode: 'lit', glow: 1.6, track: .2 }); K.pool(x, z, 85, 1);
  };
  platform(ex, ez, K.face(ex - HX, ez - HZ)); platform(...stop, K.face(-off[0], -off[1]));

  // ---------- the station: the old company's domes ----------

  const main = K.dome(SX - 10, SZ - 40, 64, { type: 'geo', h: .66, poor: true, color: 0xcfc8ba, collar: 14, win: 1.2, ring: 1.2, locks: 3, yaw: .4 });
  const second = K.dome(SX - 140, SZ - 74, 44, { type: 'geo', h: .6, poor: true, color: 0xc2baa9, collar: 10, win: 1, ring: 1.1, locks: 2, yaw: .9 });
  const third = K.glass(SX + 112, SZ - 96, 38, { h: .62, ribs: 16, rings: 3, tint: 0xffc890, glow: .3, collar: 8, collarColor: 0xb5ad9c, collarKind: 5, ribColor: 0x5f8f98, ribGlow: .05, win: 1 });
  const roof = { color: 0x57636a, pipe: 0x8a8375, patch: [0xa79d8b, 0x7a7264, OLD], lamp: 0xffc27a };
  dress(K, main, { ...roof, bays: 10 }); dress(K, second, { ...roof, bays: 8, turn: .3 });
  for (const d of [main, second, third]) {
    K.drum(d.x, d.top - 3.8, d.z, d.r * 1.055, d.r * 1.055, 2.4, { seg: 48, open: true, color: 0x3f8c9c, kind: 9, glow: .9 });
    for (let i = 0; i < 9; i++) { const q = i * TAU / 9 + .2, r = d.r * 1.06, x = d.x + Math.cos(q) * r, z = d.z + Math.sin(q) * r; K.box(x, at(x, z) - 1, z, 3.4, d.top - at(x, z), 3, { color: 0x8d8577, kind: 5, yaw: q - Math.PI / 2 }); }
    const y = d.apex; K.drum(d.x, y - 1.5, d.z, d.r * .16, d.r * .13, 4, { seg: 14, color: GRIME, kind: 2 }).drum(d.x + 2, y + 2.4, d.z, 1.6, 1.4, 4, { seg: 9, color: IRON }).box(d.x - 3, y + 2.4, d.z + 1, 4, 2.6, 3, { color: DUST, kind: 2 }); K.bar(new V(d.x, y, d.z - 2), new V(d.x, y + 16, d.z - 2), .25, { px: 1 }); K.beacon(new V(d.x, y + 16.6, d.z - 2), OCHRE, { size: 1.1, mode: 'pulse', phase: d.r / 50 });
  }

  // Teal paint clings to the two old domes in flakes. Pale ghosts and bolt holes show where the name came off, and newer
  // plates cover the leaks.

  for (const [d, a0, word] of [[main, 1.75, 'NECTARIS'], [second, .15, 'N&F']]) {
    const q = (a, b, e = .7) => new V(d.x + Math.sin(a) * (d.r + e) * Math.cos(b), d.top - .3 + (d.H + e) * Math.sin(b), d.z + Math.cos(a) * (d.r + e) * Math.cos(b)), cols = Math.round(d.r * .9);
    for (let j = 0; j < 9; j++) for (let i = 0; i < cols; i++) {
      const b = .24 + j * .085, a = (i + (j % 2) * .5) / cols * TAU, worn = .5 + .5 * Math.sin(a * 3.1 + d.r) * Math.cos(a * 1.7 + j * .5) + (rnd() - .5) * .5, band = 1 - Math.abs(j - 3.5) / 5.5;
      if (worn > band * .82) continue;
      const w = TAU / cols * .5 * Math.min(1, 1.5 - worn);
      K.beam(q(a - w, b), q(a + w, b), .14, .085 * d.H * (.55 + rnd() * .5), { color: [0x2f7884, 0x3d8a94, 0x2a6470, 0x57949a][(i * 7 + j * 3) % 4], kind: 5, gloss: .15 });
    }
    for (let i = 0; i < 26; i++) { const a = rnd() * TAU, b = .12 + rnd() * .8, w = (1.6 + rnd() * 2.4) / d.r; K.beam(q(a - w, b, .95), q(a + w, b, .95), .3, 2 + rnd() * 3.4, { color: [0xa9a294, 0x7a4a32, 0x8d9294, OCHRE][i % 4], kind: 2, gloss: .3 }); if (i % 5 === 0) K.box(q(a, b).x, q(a, b).y - .4, q(a, b).z, 1.8, 1.8, 1.8, { color: GRIME, kind: 2, win: 1 }); }
    for (let i = 0; i < 34; i++) { const a = rnd() * TAU, b = .3 + rnd() * .5; K.beam(q(a, b, .85), q(a, b - .08 - rnd() * .16, .85), .5 + rnd(), .14, { color: 0x6b4a34, gloss: .05 }); }
    K.letters(word, { at: q(a0, .1, 1.1), yaw: Math.atan2(-Math.sin(a0), Math.cos(a0)), size: d.r * .13, color: 0xe6e0d0, around: d.r + 1.1, track: .1 });
    for (let i = 0; i < 40; i++) K.box(q(a0 + (rnd() - .5) * .9, 0).x, d.top + 2 + rnd() * d.r * .13, q(a0 + (rnd() - .5) * .9, 0).z, .3, .3, .3, { color: 0x23211e });
  }

  // The ballroom still has its chandelier and its parquet. Harvester tires fill it to the first ring.

  { const { x, z, r } = third, y = third.top - .2, disc = (k, h = 0) => a => new V(x + Math.cos(a) * r * k, y + h, z + Math.sin(a) * r * k);
    K.drum(x, y - 1.2, z, r * .97, r * .97, 1.2, { seg: 40, color: 0x5a3a24, gloss: .6, glow: .04 }); for (const k of [.3, .62, .92]) K.add(new THREE.RingGeometry(r * k - .5, r * k, 48).rotateX(-Math.PI / 2), { color: 0xc89a52, glow: .2, at: [x, y + .06, z] });
    for (let i = 0; i < 34; i++) {
      const a = i * 2.4, k = .34 + Math.sqrt(i / 34) * .5, p = disc(k)(a), n = 1 + (i * 5) % 4, R0 = 3 + (i % 3) * .35;
      if (Math.abs(a % TAU - 1.6) < .2) continue;
      for (let j = 0; j < n; j++) K.add(new THREE.TorusGeometry(R0 * .74, R0 * .3, 6, 14).rotateX(Math.PI / 2), { color: j === n - 1 && i % 4 === 0 ? 0x4a4640 : 0x24252a, gloss: .15, at: [p.x + Math.sin(i + j) * .3, y + 1 + j * 1.8, p.z] });
      await K.rest();
      if (i % 3 === 0) K.add(new THREE.TorusGeometry(R0 * .74, R0 * .3, 6, 14).rotateY(a), { color: 0x2b2c31, gloss: .15, at: [p.x + Math.cos(a) * 3.4, y + 3, p.z + Math.sin(a) * 3.4] });
    }
    K.bar(new V(x, third.apex - .5, z), new V(x, third.apex - 6, z), .12, { color: 0xc89a52 });
    for (const [R0, h, n] of [[5.4, 7, 14], [3.4, 5.6, 9]]) { K.add(new THREE.TorusGeometry(R0, .18, 5, 28).rotateX(Math.PI / 2), { color: 0xd8a850, gloss: .8, at: [x, third.apex - h, z] }); ring(n, a => K.box(x + Math.cos(a) * R0, third.apex - h, z + Math.sin(a) * R0, .35, 1.1, .35, { color: 0xffe0a8, glow: a % 1.3 < .2 ? .1 : 3 })); }
    Life.put({ move: 'spin', to: new V(x, 0, z), mrate: .02 }, S => { S.box(x + r * .3, y, z, 2.2, 1.8, 3.6, { color: OCHRE, kind: 2 }).box(x + r * .3, y + 1.8, z - .6, 1.8, 1.6, 1.4, { color: HUE.amber, glow: .8 }).box(x + r * .3, y + .6, z + 3, 1.8, .2, 2.4, { color: IRON }).box(x + r * .3, y + .9, z + 3, .5, .4, .4, { color: 0xfff2d8, glow: 5 }); });
    K.pool(x, z, 66, .5, [1, .82, .56]);
  }

  // The dark dome is glass. Behind its panes a hand lamp moves between the frozen beds.

  const dead = { x: SX - 214, z: SZ + 26, r: 40 }, dy = at(dead.x, dead.z);
  K.drum(dead.x, dy - 1, dead.z, 42.4, 40.6, 9, { seg: 36, color: 0x8d867a, kind: 5 }).drum(dead.x, dy + 5, dead.z, 42, 42, 1.8, { seg: 36, open: true, color: 0x35505a }).drum(dead.x, dy + 7.6, dead.z, 39.6, 39.6, .6, { seg: 30, color: 0x23211e, kind: 2, glow: .1 });
  smoke.push({ x: dead.x, z: dead.z, r: 40, h: .6, y: dy + 8, glow: 0, seed: .5 });
  ring(12, q => { for (let k = 0; k < 5; k++) { const p = e => { const w = e / 5 * 1.45; return new V(dead.x + Math.cos(q) * 40.4 * Math.cos(w), dy + 8 + 24.3 * Math.sin(w), dead.z + Math.sin(q) * 40.4 * Math.cos(w)); }; K.beam(p(k), p(k + 1), 1, .8, { color: 0x3d3a35 }); } });
  for (let i = 0; i < 26; i++) { const q = i * 2.4, r = 6 + (i * 7 % 27), x = dead.x + Math.cos(q) * r, z = dead.z + Math.sin(q) * r; K.box(x, dy + 8.2, z, 5, 1.2, 2.4, { color: 0x77838a, yaw: q, glow: .05 }); if (i % 4 === 0) K.box(x, dy + 8.2, z + 3, 6, 6, .4, { color: 0x4f5a60, yaw: q, glow: .06 }); }
  K.drum(dead.x, dy + 31.5, dead.z, 6, 4, 3, { seg: 12, color: IRON });
  K.tube([[SX - 72, SZ - 53], [SX - 97, SZ - 64]], 4, { color: PALE, kind: 5, nodes: false, windows: true }); K.tube([[SX + 50, SZ - 62], [SX + 76, SZ - 84]], 4, { color: PALE, kind: 5, nodes: false, windows: true });
  K.tube([[SX - 176, SZ - 48], [SX - 190, SZ - 6]], 3.4, { color: 0x8d867a, kind: 5, nodes: false, band: 0 });
  K.tube([[SX + 20, SZ - 98], [SX + 60, SZ - 170], [stop[0], stop[1]]], 4, tube);

  // The old name fills a sign wall on the main dome. The new owner's banner hangs over the end of it like a sheet.

  const F0 = .4, FR = 68.6, dir = (q, r, y) => new V(main.x - Math.sin(F0 + q) * r, y, main.z + Math.cos(F0 + q) * r);
  K.add(new THREE.CylinderGeometry(FR, FR, 12, 40, 1, true, -.98, 1.96).rotateY(-F0), { color: 0x3d7f8e, kind: 9, glow: .45, at: [main.x, main.top + 2, main.z] });
  for (const h of [-4, 8]) K.add(new THREE.CylinderGeometry(FR + .4, FR + .4, .9, 40, 1, true, -.98, 1.96).rotateY(-F0), { color: 0x6fc0d0, glow: .5, at: [main.x, main.top + h, main.z] });
  K.letters('NECTARIS & FENN MINERALS', { at: dir(0, FR + .5, main.top + 2.4), yaw: F0, size: 5.6, color: 0xd6ddd6, glow: .75, around: FR + .5 });
  for (let i = 0; i <= 8; i++) { const q = (i / 4 - 1) * .96; K.beam(dir(q, FR - .5, main.top + 7.6), dir(q, FR - 9, main.top - 1), .7, .7, { color: IRON }); }
  // One corner has come loose and flaps when a hopper lands.

  let corner, hinge, axis, lean;
  {
    const c = -.56, w = .3, nu = 44, nv = 10, p = [], y1 = main.top + 9.4, y0 = main.top - 13, fold = (u, v) => 1.7 + (.35 + 1.1 * v) * Math.sin(u * 34 + Math.sin(u * 9) * 1.6) * .6 + v * 1.4, pt = (i, j) => { const u = i / nu, v = j / nv; return dir(c + (u * 2 - 1) * w, FR + fold(u, v), y1 + (y0 - y1) * v - (1 - v) * 1.1 * Math.sin(u * Math.PI * 4) ** 2 - v * .8 * Math.sin(u * 21)); };
    const loose = (i, j) => i >= 31 && j >= 4, lp = []; hinge = pt(38, 4); lean = F0 + c + w * .7;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const [e, f, g, h] = [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)]; for (const q of [e, f, g, e, g, h]) if (loose(i, j)) lp.push(q.x - hinge.x, q.y - hinge.y, q.z - hinge.z); else p.push(q.x, q.y, q.z); }
    corner = K.part(C => C.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)), { color: 0xc4821c, gloss: 0, glow: .62 })); corner.position.copy(hinge); axis = new V(Math.cos(lean), 0, -Math.sin(lean));
    K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), { color: 0xc4821c, gloss: 0, glow: .62 });
    for (let k = 0; k <= 4; k++) { const q = c + (k / 2 - 1) * w; K.bar(dir(q, FR + 1.7, y1), dir(q, FR - 12, y1 + 9), .16, { color: IRON, px: .8 }); if (k % 2) { const l = dir(q, FR + 6, y1 + 3); K.beam(dir(q, FR, y1 - 1), l, .4, .4, { color: IRON }); K.add(new THREE.OctahedronGeometry(1), { color: HUE.white, glow: 4, at: l }); } }
    K.letters('MELANGE', { at: dir(c, FR + 4.4, main.top + 1.4), yaw: F0 + c, size: 6, color: 0xffe9c4, mode: 'lit', glow: 1.8, around: FR + 4.4 });
    K.letters('SOUTHEAST 4', { at: dir(c, FR + 5.2, main.top - 6.6), yaw: F0 + c, size: 3, color: 0xffe0a8, mode: 'lit', glow: .7, around: FR + 5.2 });
  }

  // Two masts on the yard throw light on the banner and the front of the dome.

  for (const q of [-1.05, -.05]) {
    const f = dir(q, FR + 34, 0), g = at(f.x, f.z), top = new V(f.x, g + 17, f.z), to = dir(q * .5 - .28, FR, main.top);
    K.bar(new V(f.x, g - 1, f.z), top, .35, { color: IRON, px: 1 }); K.beam(top, top.clone().lerp(to, .06), 3.4, 1.6, { color: GRIME }); K.beam(top.clone().lerp(to, .061), top.clone().lerp(to, .072), 3, 1.2, { color: 0xfff0d2, glow: 5 });
  }
  K.pool(SX - 6, SZ + 38, 74, 1.7, [1, .84, .58]); K.pool(SX - 62, SZ + 22, 60, 1.2, [1, .84, .58]); K.pool(SX - 10, SZ - 40, 120, 1.3); K.pool(SX - 140, SZ - 74, 84, .8); K.pool(SX + 112, SZ - 96, 74, .8);

  // ---------- clone barracks ----------
  // Two rows of sheds under soil behind a wire, all alike, with numbers for names.

  const bw = [SX + 128, SZ + 84];
  for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) {
    const x = bw[0] - 72 + i * 36, z = bw[1] - 38 + j * 84;
    K.hall(x, z, 60, j ? Math.PI : 0, { color: [0x6d675d, 0x5f5a52][i % 2] });

    // Solar strips lie along both sides of the ridge, with a lit skylight between them.

    { const y = at(x, z); K.box(x, y + 9.2, z, 1.6, .7, 52, { color: 0xffc98a, glow: .45 }); for (const k of [-1, 1]) for (let e = 0; e < 5; e++) K.beam(new V(x + k * 5.4, y + 8.4, z - 24 + e * 10), new V(x + k * 5.4, y + 8.4, z - 15.4 + e * 10), 5.6, .4, { color: 0x24364f, gloss: .3, glow: .05 }); }

    const f = j ? -1 : 1, yaw = j ? Math.PI : 0, fz = z + f * 31.4, y = at(x, z);
    K.box(x, y - .4, z + f * 30.6, 17, 9, 1.6, { color: DUST, kind: 5 }).box(x, y, fz, 4, 4.6, .7, { color: 0xff9a45, glow: 1.2 });
    for (const k of [-6, 6]) K.box(x + k, y + 3.4, fz, 2.4, 1.2, .5, { color: HUE.amber, glow: 1.6 });
    K.letters(`B${j * 5 + i + 1}`, { at: new V(x, y + 6.6, fz + f * .5), yaw, size: 2.4, color: HUE.chalk }); K.pool(x, z + f * 38, 24, .7, [.85, .9, 1]);
    for (const k of [-14, 6]) K.drum(x, y + 7.6, z + k, 1.6, 1.4, 4, { seg: 8, color: IRON });
  }
  const wire = [[-104, -84], [104, -84], [104, 92], [-104, 92]].map(([a, b]) => [bw[0] + a, bw[1] + b]);
  wire.forEach(([x, z], e) => {
    const [x1, z1] = wire[(e + 1) % 4], n = Math.round(Math.hypot(x1 - x, z1 - z) / 16);
    for (let i = 0; i < n; i++) { const a = P(x + (x1 - x) * i / n, 0, z + (z1 - z) * i / n), b = P(x + (x1 - x) * (i + 1) / n, 0, z + (z1 - z) * (i + 1) / n); K.box(a.x, a.y - 1, a.z, .6, 7, .6, { color: IRON }); for (const h of [2, 3.8, 5.6]) K.bar(a.clone().setY(a.y + h), b.clone().setY(b.y + h), .08, { color: IRON, seg: 3, px: .7, gone: 1600 }); if (i % 4 === 0) K.beacon(new V(a.x, a.y + 6.6, a.z), HUE.ruby, { size: .6 }); }
    const y = at(x, z);
    for (const [a, b] of [[-3, -3], [3, -3], [3, 3], [-3, 3]]) K.beam(new V(x + a * 1.4, y - 1, z + b * 1.4), new V(x + a, y + 20, z + b), .8, .8, { color: IRON });
    K.box(x, y + 20, z, 9, 5, 9, { color: GRIME, kind: 2, win: 1.8 }).box(x, y + 25, z, 11, 1, 11, { color: OCHRE }); K.add(new THREE.OctahedronGeometry(1.4, 1), { color: HUE.white, glow: 4, at: [x, y + 27.4, z] }); K.pool(x, z, 62, .42, [.86, .92, 1]);
  });

  // Every room has a night light. Washing hangs between the sheds, and the queue for the mess runs down the alley.

  const alley = bw[1] + 4;
  for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) {
    const x = bw[0] - 72 + i * 36, z = bw[1] - 38 + j * 84, y = at(x, z);
    for (const k of [-1, 1]) for (let e = 0; e < 6; e++) { const zz = z - 25 + e * 10, c = [0xffb561, 0xffb561, 0x7fd0ff, 0xff8a5a, 0x9fe08a][(i * 3 + e * 7 + j) % 5], lit = (i * 5 + e * 3 + j + k) % 4; K.box(x + k * 10.6, y + 2.2, zz, 2.6, 2.7, 3.2, { color: 0x4f4a43, kind: 5 }).box(x + k * 11.95, y + 2.9, zz, .15, 1.3, 1.9, { color: c, glow: lit ? 1.5 : .08 }); }
    K.box(x, y + 9.9, z + (j ? 12 : -12), 9, .3, 9, { color: 0x3a3833 }); K.letters(String(j * 5 + i + 1).padStart(2, '0'), { at: new V(x, y + 10.3, z + (j ? 14.6 : -9.4)), size: 5.4, color: 0xd8a84a, flat: true });
    if (i < 4) for (const e of [-18, 2, 19]) {
      const a = new V(x + 12, y + 6.4, z + e), b = new V(x + 24, y + 6.4, z + e + 3); for (const p of [a, b]) K.bar(p.clone().setY(y - 1), p, .14, { px: .8 });
      const line = K.sag(a, b, .05, .07, 5, { px: .7, gone: 1200, color: 0xd8d4c8 });
      for (let n = 1; n < 6; n++) { const p = line(n / 6.2); Life.put({ move: 'rock', to: p, mphase: 0, mrate: .13 + (n + e % 3) * .013, mamp: .09 }, S => S.box(p.x, p.y - 2.1, p.z, 1.3, 2, .12, { color: [0xc9742a, 0xd8d0c0, 0x5f8f98, 0xb84a3a, 0xc9742a][(n + i) % 5], glow: .12, yaw: .24 })); }
    }
  }
  { const x = bw[0] + 88, y = at(x, alley), yaw = Math.PI / 2;
    K.box(x, y - 1, alley, 16, 9, 24, { color: DUST, kind: 5, win: .6 }).box(x, y + 8, alley, 18, 1, 26, { color: OCHRE, kind: 2 }).box(x - 8.2, y, alley, .5, 4.8, 5, { color: 0xffc07a, glow: 1.4 }).box(x - 10, y + 5.4, alley, 4, .3, 9, { color: 0xb23a28 });
    K.letters('MESS', { at: new V(x - 8.5, y + 6.1, alley), yaw, size: 2.6, color: 0xffb561, mode: 'lit' }); for (const k of [-6, 6]) K.drum(x + 2, y + 9, alley + k, 1.4, 1.2, 4, { seg: 9, color: IRON });
    for (const [px, r] of [[66, 30], [22, 26], [-24, 26]]) K.pool(bw[0] + px, alley, r, .6, [1, .8, .55]);
    for (let i = 0; i < 34; i++) { const qx = x - 12 - i * 2.3, qy = at(qx, alley) + .1; Life.put({ move: 'loop', to: new V(2.3, 0, 0), mrate: .16 }, S => { S.box(qx, qy, alley + (i % 3 - 1) * .3, .5, 1.5, 1, { color: [0xc9742a, 0xb9b0a0, 0xb0602a][i % 3], glow: .08 }).box(qx, qy + 1.5, alley + (i % 3 - 1) * .3, .5, .5, .5, { color: 0xc09a7c }).box(qx + .5, qy + .9, alley + (i % 3 - 1) * .3, .4, .1, .7, { color: 0xd8dce0, glow: .3 }); }); }
  }

  // The lift bay south of the wire: a tractor up on four posts with a wheel off, welders under it, and spare wheels.

  { const lx = SX + 100, lz = SZ + 226, y = at(lx, lz) + .3, h = 6.2, wheel = (x, yy, z, flat) => { K.add(flat ? new THREE.TorusGeometry(2.9, 1.25, 8, 18).rotateX(Math.PI / 2) : new THREE.TorusGeometry(2.9, 1.25, 8, 18).rotateY(Math.PI / 2), { color: 0x26272b, gloss: .15, at: [x, yy, z] }); K.bar(new V(x - (flat ? 0 : .8), yy - (flat ? .8 : 0), z), new V(x + (flat ? 0 : .8), yy + (flat ? .8 : 0), z), 1.7, { color: OCHRE, seg: 10, open: false }); };
    K.box(lx, y - 1.4, lz, 46, 1.5, 34, { color: 0x55524b, kind: 2 }); for (const k of [-1, 1]) K.box(lx, y, lz + k * 17, 46, .25, 1.2, { color: HUE.hazard, kind: 7 });
    for (const a of [-7, 7]) for (const b of [-11, 11]) K.box(lx + a, y, lz + b, 1.6, h + 5, 1.6, { color: HUE.hazard, kind: 7 }).box(lx + a, y + h + 5, lz + b, 2.2, .6, 2.2, { color: IRON }).box(lx + a * .82, y + h - .6, lz + b, 3, .8, 2, { color: IRON });
    K.box(lx, y + h, lz, 9, 2, 26, { color: IRON, kind: 2 }).box(lx, y + h + 2, lz + 7, 9, 6.6, 9, { color: OCHRE, kind: 2, gloss: .4 }).box(lx, y + h + 5, lz + 11.6, 7.6, 2.4, .4, { color: HUE.amber, glow: .9 }).box(lx, y + h + 2, lz - 5, 10, 5, 13, { color: 0xa8741f, kind: 2 }).box(lx, y + h + 8.6, lz + 6, 3, 1, 1, { color: HUE.amber, glow: 3 });
    for (let i = 0; i < 6; i++) K.box(lx, y + h + 2 + i * .8, lz - 11.8, 8, .3, .6, { color: 0x24252a });
    for (const k of [-1, 1]) for (const b of [-9, 0, 9]) if (k < 0 || b !== 9) wheel(lx + k * 6.4, y + h - .4, lz + b, false); K.drum(lx + 5.4, y + h - 1.4, lz + 9, .9, .9, 2, { seg: 10, color: 0x8d9294, gloss: .7 });
    wheel(lx + 15, y + 1.3, lz + 8, true); wheel(lx + 17, y + 3.9, lz + 7.4, true); wheel(lx + 16, y + 1.3, lz - 4, true); wheel(lx - 17, y + 4.1, lz - 9, false);
    for (const [a, b, yy] of [[5.6, 9, h], [-2, -8, h + .2]]) { const p = new V(lx + a, y + yy, lz + b); K.beacon(p, 0xcfe6ff, { size: 2.6, mode: 'flicker' }); Life.put({ fx: 'rack', rate: 2.6, phase: a }, S => S.add(new THREE.OctahedronGeometry(.55), { color: 0xcfe6ff, glow: 6, at: p })); for (let i = 0; i < 12; i++) { const q = i * 1.9; Life.put({ move: 'loop', to: new V(Math.cos(q) * (1.5 + i % 4), -yy, Math.sin(q) * (1.5 + i % 4)), mrate: .6 + (i % 5) * .14, mphase: i * .19 }, S => S.box(p.x, p.y, p.z, .2, .2, .2, { color: 0xffb050, glow: 6 })); } }
    for (const [a, b, q] of [[7.6, 10.5, 2.2], [-3.4, -8, -1.5], [13, 3, .4], [-14, 6, 1.1], [-13, 4, 2.6], [18, -10, 0]]) K.box(lx + a, y, lz + b, .8, 1.5, .7, { color: a % 2 ? 0xc9742a : 0xb9b0a0, yaw: q }).add(new THREE.IcosahedronGeometry(.42, 0), { color: 0xffd9a0, glow: 1, at: [lx + a, y + 1.9, lz + b] });
    for (const a of [-22, 22]) { K.bar(new V(lx + a, y - 1, lz - 15), new V(lx + a, y + 15, lz - 15), .4, { px: 1 }); K.box(lx + a, y + 15, lz - 14.4, 4, 1, 1.4, { color: 0xfff0d2, glow: 3 }); }
    K.pool(lx, lz, 52, .8, [1, .84, .6]);
  }

  // Loaders and drivers work the container yard and the rover pad.

  for (let i = 0; i < 44; i++) {
    const [x, z] = i < 26 ? [SX - 200 + rnd() * 170, SZ + 116 + (i % 4) * 13 + 6.5] : [SX - 40 + rnd() * 70, SZ + 96 + rnd() * 40], y = at(x, z), far = 6 + rnd() * 16, c = i % 3 ? 0xc9742a : 0xd8d0c0;
    Life.put({ move: 'shuttle', to: new V(i < 26 ? far : far * .5, 0, i < 26 ? 0 : far * .6), mphase: rnd(), mrate: .022 }, S => { S.box(x, y, z, .7, 1.05, .5, { color: 0x6a655c }).box(x, y + 1.05, z, .9, .85, .6, { color: c, glow: .1 }).box(x, y + 1.95, z, .55, .5, .55, { color: HUE.amber, glow: 1.4 }); if (i % 4 === 0) S.box(x + .9, y + .9, z, 1.2, .9, 1.2, { color: OLD, kind: 2 }); });
  }
  for (const [x, z, yaw, c] of [[SX + 30, SZ + 98, .5, OLD], [SX - 28, SZ + 88, 2.1, 0x7a4a32], [SX - 14, SZ + 92, 2.2, PALE]]) rover(K, K, x, at(x, z), z, yaw, { s: 1.5, color: OCHRE, load: c });

  // ---------- depots: stores, tanks, a mending gantry and pads ----------

  for (let i = 0; i < 40; i++) { const u = i % 10, v = i / 10 | 0, n = 1 + (rnd() * 3 | 0), x = SX - 190 + u * 15 + (v % 2) * 2, z = SZ + 130 + v * 13; if (rnd() < .14) continue; for (let k = 0; k < n; k++) K.box(x + (rnd() - .5), at(x, z) - .3 + k * 5, z, 13, 4.7, 6, { color: [OCHRE, OLD, DUST, GRIME, 0x7a4a32][rnd() * 5 | 0], kind: 2, yaw: (rnd() - .5) * .06 }); }
  K.pool(SX - 120, SZ + 150, 110, .9); K.pool(SX - 170, SZ + 170, 60, .5);
  bunker(K, SX - 262, SZ + 120, 66, 15, 40, -.9, { win: .9 }); bunker(K, SX + 20, SZ + 212, 58, 13, 34, .1, { win: .8 }); bunker(K, SX - 90, SZ - 176, 48, 12, 30, 2.7, { win: .7 }); bunker(K, SX + 232, SZ - 60, 52, 13, 32, -1.4, { win: .8 });
  await K.rest();
  for (const [dx, dz, r] of [[196, -132, 13], [226, -146, 10], [205, -166, 9]]) { const x = SX + dx, z = SZ + dz, y = at(x, z); ring(6, a => K.bar(new V(x + Math.cos(a) * r * .9, y - 1, z + Math.sin(a) * r * .9), new V(x + Math.cos(a) * r * .8, y + 15, z + Math.sin(a) * r * .8), .6, { color: IRON })); K.drum(x, y + 14, z, r, r, r * 1.4, { seg: 18, color: [PALE, DUST, OLD][r % 3], kind: 5 }).drum(x, y + 14 + r * 1.4, z, r, r * .3, r * .35, { seg: 18, color: GRIME }); K.lampBulb(new V(x, y + 15 + r * 1.75, z), .8); }

  // A harvester stands under the gantry with its bucket drum off. Spare drums lie beside it.

  const gx = SX - 300, gz = SZ - 60, gy = at(gx, gz);
  for (const a of [-26, 26]) for (const b of [-22, 22]) K.beam(new V(gx + a, gy - 1, gz + b * 1.2), new V(gx + a, gy + 40, gz + b * .8), 2, 2, { color: OCHRE });
  for (const a of [-26, 26]) K.beam(new V(gx + a, gy + 40, gz - 24), new V(gx + a, gy + 40, gz + 24), 2.4, 3, { color: OCHRE });
  for (const b of [-10, 10]) K.beam(new V(gx - 34, gy + 43, gz + b), new V(gx + 34, gy + 43, gz + b), 1.8, 3.4, { color: GRIME });
  K.box(gx + 8, gy + 38, gz, 8, 5, 16, { color: IRON, win: 1.6 }); K.bar(new V(gx + 8, gy + 38, gz), new V(gx + 8, gy + 26, gz), .25, { color: IRON });
  for (const a of [-26, 26]) K.box(gx + a, gy + 38, gz, 1, .8, 40, { color: HUE.white, glow: 2.4 });
  for (let i = 0; i < 4; i++) { const x = gx - 40 + (i % 2) * 14, z = gz + 44 + (i >> 1) * 18; K.bar(new V(x, at(x, z) + 5, z - 7), new V(x, at(x, z) + 5, z + 7), 5.2, { color: [IRON, OCHRE][i % 2], seg: 12, open: false }); }
  parked.push(new THREE.Matrix4().makeRotationY(.02).setPosition(gx - 4, gy, gz)); K.pool(gx, gz, 80, 1.2);
  parked.push(new THREE.Matrix4().makeRotationY(-1.2).setPosition(SX - 330, at(SX - 330, SZ + 40), SZ + 40), new THREE.Matrix4().makeRotationY(-.9).setPosition(SX + 210, at(SX + 210, SZ - 250), SZ - 250));

  const deck = K.pad(SX - 60, SZ + 268, 26, { mark: 'cross', light: 'emerald' }); K.pad(SX - 134, SZ + 286, 22, { mark: 'ring', light: 'ruby' }); K.pool(SX - 92, SZ + 276, 80, .4, [.8, .9, 1]);
  const mx = SX + 34, mz = SZ + 34, my = at(mx, mz);
  K.lattice(new V(mx, my, mz), new V(mx, my + 78, mz), { w: 3.4 }); K.beacon(new V(mx, my + 80, mz), HUE.ruby, { size: 1.6, mode: 'blink' }); for (const [h, r, a] of [[48, 5, .4], [60, 4, 2.4]]) K.add(new THREE.SphereGeometry(r, 14, 6, 0, TAU, 0, 1.1).rotateX(1.2).rotateY(a), { color: HUE.chalk, at: [mx, my + h, mz] });
  heap(K, ...polar(SB - 2.6, SR - 230), 46); heap(K, ...polar(SB - 4.4, SR - 300), 58);
  for (let i = 0; i < 9; i++) { const a = 2.2 + i * .36, x = SX - 20 + Math.cos(a) * 300, z = SZ + 40 + Math.sin(a) * 270, g = at(x, z); K.bar(new V(x, g - 1, z), new V(x, g + 18, z), .4, { color: IRON, px: 1 }).box(x, g + 18, z, 3, .6, 1.4, { color: HUE.white, glow: 3 }); K.pool(x, z, 54, .5, [1, .84, .6]); }

  // Crews in the yards.

  const N = K.near(1200);
  for (let i = 0; i < 46; i++) { const [x, z] = i < 26 ? [bw[0] - 80 + rnd() * 160, bw[1] + 2 + rnd() * 14] : [SX - 200 + rnd() * 260, SZ + 88 + rnd() * 30], y = at(x, z), yaw = rnd() * TAU; N.box(x, y, z, .6, .9, .4, { color: 0xb9b0a0, yaw }).box(x, y + .9, z, .75, .75, .5, { color: i < 26 ? 0xc9742a : OCHRE, yaw }).add(new THREE.IcosahedronGeometry(.3, 0), { color: HUE.amber, glow: 1.2, at: [x, y + 1.9, z] }); }

  // ---------- light, dust and motion ----------

  smoked(K, smoke); ore(K, lines);
  haze(K, [[HX, HZ, 40, 90, .4, .9], ...[8, 30, 64, 122, 166, 236, 276, 324].map(b => [...polar(b, 185), 14, 46, .4, .35]), [HX - 230, HZ - 30, 20, 80, .35, .2], [...polar(28, 330), 24, 90, .4, .1], [SX - 120, SZ + 150, 12, 70, .25, .2], [gx, gz, 14, 60, .35, .3], [...polar(SB, SR - 200), 18, 70, .45, .3], [SX + 40, SZ - 10, 10, 90, .18, .2]].map(p => p.flat()));
  const e = (r, mid, n, o) => echelon(HX, HZ, r, mid, n, o);
  const drive = await fleet(K, [
    ...e(780, 120, 2, { amp: 170, lag: 10 }), ...e(2100, 118, 2, { lag: 200 }), ...e(2980, 126, 2, { lag: 90 }), ...e(1300, 166, 2, { amp: 220, lag: 150 }), ...e(2980, 170, 2, { lag: 300 }),
    ...e(2620, 203, 2, { amp: 240, lag: 40 }), ...e(2760, 224, 2, { amp: 240, lag: 250 }), ...e(1000, 204, 1, { amp: 110, lag: 60 }), ...e(1500, 280, 2, { lag: 120 }), ...e(2980, 282, 2, { lag: 20 }), ...e(900, 326, 2, { amp: 170, lag: 230 }), ...e(2980, 326, 2, { lag: 180 }),
  ], parked);
  // A crane works over the containers, a hopper calls at the pad, and a file of clones walks to the lock and back.

  const cy = at(SX - 120, SZ + 150), crane = K.part(C => {
    for (const z of [-30, 30]) { for (const x of [-7, 7]) C.beam(new V(x, 0, z), new V(x * .4, 31, z), 1.5, 1.5, { color: OCHRE }); C.box(0, 0, z, 18, 2, 3, { color: GRIME, kind: 2 }); C.beam(new V(-5.6, 9, z), new V(5.6, 9, z), 1, 1, { color: OCHRE }); C.box(0, 2, z, 3, 2, 3.4, { color: HUE.hazard, kind: 7 }); }
    for (const x of [-2.6, 2.6]) C.box(x, 31, 0, 1.6, 3.4, 70, { color: OCHRE, kind: 2 });
    for (let i = 0; i < 9; i++) C.box(0, 33.6, -32 + i * 8, 5, .5, 1, { color: IRON });
    C.box(0, 34.4, 6, 8, 3.6, 8, { color: IRON, kind: 2 }).box(5, 26, 24, 4, 5, 5, { color: 0x55524b, kind: 2 }).box(7.1, 27.4, 24, .2, 2.4, 4, { color: HUE.amber, glow: 1.6 });
    for (const [x, z] of [[-5, 4], [5, 4], [-5, 8], [5, 8]]) C.bar(new V(x * .5, 32, z), new V(x, 19, z), .14, { color: 0x17181a });
    C.box(0, 18.4, 6, 12, .8, 5, { color: OCHRE }).box(0, 13.6, 6, 13, 4.7, 6, { color: OLD, kind: 2 });
    for (const z of [-26, -8, 14, 28]) C.box(0, 30.5, z, 2.4, .5, 1.6, { color: HUE.white, glow: 4 });
    for (const z of [-30, 30]) C.box(0, 34.6, z, 1, 1, 1, { color: HUE.red, glow: 4 });
  });
  const hull = C => {
    C.can(new V(0, 6.4, -6), new V(0, 6.4, 6), { r: 3.8, color: HUE.chalk, light: 1.6 }); C.add(new THREE.SphereGeometry(3.7, 14, 8), { color: 0x1a1d20, gloss: .8, at: [0, 6.4, 6.6] });
    for (const x of [-1, 1]) for (const z of [-1, 1]) { C.beam(new V(x * 2.6, 5, z * 4), new V(x * 6.4, .6, z * 6.4), .5, .5, { color: IRON }); C.drum(x * 6.4, 0, z * 6.4, 1.3, 1.1, .5, { seg: 9, color: IRON }); C.drum(x * 4.8, 4.6, z * 2, 1.1, .8, 3, { seg: 10, color: 0x3a3b3d }); C.box(x * 4.8, 4.3, z * 2, 1.2, .3, 1.2, { color: 0x9fd0ff, glow: 5 }); }
    C.box(0, 10, -1, 2.4, 1, 8, { color: OCHRE }); C.box(-4.2, 6.2, 5, .6, .6, .6, { color: HUE.ruby, glow: 6 }); C.box(4.2, 6.2, 5, .6, .6, .6, { color: HUE.emerald, glow: 6 }); C.box(0, 2.4, 5, 1.4, .5, .5, { color: HUE.white, glow: 7 });
  }, hopper = K.part(hull);

  // A second hopper stands on a small pad by the yard while a crew loads it.

  {
    const x = SX - 4, z = SZ + 116, y = K.pad(x, z, 15, { mark: 'h', light: 'white' }), n = K.parts.length;
    hull(K);
    const m = new THREE.Matrix4().makeRotationY(-.7).setPosition(x, y, z);
    for (const g of K.parts.slice(n)) g.applyMatrix4(m);
    for (const [a, b, c] of [[9, 8, OLD], [12, 3, OCHRE], [13, 9, PALE]]) K.box(x + a, y, z + b, 3.4, 2.6, 5, { color: c, kind: 2, yaw: .5 });
    K.beam(new V(x + 8, y + 4.4, z + 2), new V(x + 13, y, z + 5), 3, .3, { color: IRON });
    K.pool(x, z, 46, .7, [1, .86, .62]);
  }

  // Flatbeds carry boxes round the container yard.

  const haul = train(K, C => {
    C.box(0, .9, -1.5, 3.4, .7, 11, { color: IRON }).box(0, 1.2, 5.4, 3.4, 3.2, 3.2, { color: OCHRE, kind: 2 }).box(0, 2.7, 7.05, 2.8, 1.1, .15, { color: HUE.amber, glow: 1.6 }).box(0, 1.6, -2, 3.2, 3, 8.6, { color: OLD, kind: 2 });
    for (const x of [-1.8, 1.8]) for (const z of [-5.4, -2.6, 5]) C.bar(new V(x - .4, .9, z), new V(x + .4, .9, z), .95, { color: 0x1c1c1e, seg: 9, open: false });
    for (const x of [-1.1, 1.1]) C.box(x, 1.4, 7.1, .7, .5, .2, { color: HUE.white, glow: 6 }).box(x, 1.2, -7.1, .6, .4, .2, { color: HUE.red, glow: 4 });
    C.box(0, 4.5, 5.2, .8, .5, .5, { color: HUE.amber, glow: 5 });
  }, [{ pts: [P(SX - 212, .1, SZ + 200), P(SX - 212, .1, SZ + 112), P(SX - 34, .1, SZ + 112), P(SX - 28, .1, SZ + 150), P(SX - 34, .1, SZ + 196), P(SX - 208, .1, SZ + 200)], n: 5, gap: 96, v: 8 }]);
  const HOP = 90, puff = [];
  for (const [when, n] of [[11, 90], [54, 110]]) for (let i = 0; i < n; i++) { const q = rnd() * TAU, v = 5 + rnd() * 10, g = .3 + rnd() * .3; puff.push({ p: new V(SX - 60 + Math.cos(q) * 24, deck, SZ + 268 + Math.sin(q) * 24), v: [Math.cos(q) * v, .6 + rnd() * 2.6, Math.sin(q) * v], period: HOP, phase: -when - rnd() * 3, life: 3 + rnd() * 2, size: 2 + rnd() * 3, rgb: [g, g * .94, g * .84] }); }
  { const road = [[-212, 200], [-212, 112], [-34, 112], [-28, 150], [-34, 196], [-208, 200]]; let run = 0;
    for (let i = 0; i < 5; i++) { const [a, b] = [road[i], road[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let u = 0; u < L; u += 5) { const p = S(a[0] + (b[0] - a[0]) * u / L, a[1] + (b[1] - a[1]) * u / L, .6); for (let k = 0; k < 2; k++) puff.push({ p, v: [(rnd() - .5) * 2.4, .5 + rnd() * .9, (rnd() - .5) * 2.4], period: 12, phase: -(run + u) / 8 - .6 - rnd() * .5, life: 2.6 + rnd() * 1.6, size: 1.6 + rnd() * 2, rgb: [.34, .3, .24] }); } run += L; } }
  const dust = embers(K, puff), flare = glows(K, [{ p: new V(dead.x, dy + 12, dead.z), r: 3.6, rgb: [3.4, 2.6, 1.6], mode: 'flicker', wander: [22, 18] }, { p: new V(dead.x, dy + 7.8, dead.z), r: 17, rgb: [.8, .6, .34], mode: 'flicker', wander: [22, 18], flat: 1, level: 1 }, { p: P(SX - 60, 3, SZ + 268), r: 38, rgb: [.6, .75, 1.1], mode: 'flash', period: HOP, phase: -13 }, { p: P(SX - 60, 3, SZ + 268), r: 44, rgb: [.8, .9, 1.2], mode: 'flash', period: HOP, phase: -54 }]);
  const file = train(K, S => figure(S, { suit: 0xb9b0a0, trim: 0xc9742a, lamp: 4 }), [{ pts: [P(bw[0] + 60, .1, bw[1] + 8), P(bw[0] - 86, .1, bw[1] + 8), P(SX + 8, .1, SZ + 62), P(SX - 8, .1, SZ + 34)], n: 24, gap: 3.2, v: 1.4, hop: .3 }, { pts: [P(SX - 200, .1, SZ + 110), P(SX - 40, .1, SZ + 108), P(SX - 60, .1, SZ + 236)], n: 9, v: 1.2, hop: .3 }]);

  // Moving parts stay inside this ball, so the renderer may skip them when it is out of view.

  for (const m of [Life.done(3500)]) { m.geometry.boundingSphere = new THREE.Sphere(new V(SX, sy, SZ), 420); m.frustumCulled = true; }
  const rise = u => u < 14 ? 190 * (1 - u / 14) ** 2 : u < 52 ? 0 : 1.1 * (u - 52) ** 2;
  drive(0);
  return {
    update(t, dt, cam, d) {
      drive(t);
      const e = Math.hypot(cam.position.x - SX, cam.position.z - SZ), u = ((t % HOP) + HOP) % HOP;
      crane.position.set(SX - 122 + 62 * Math.sin(t * .045), cy - .4, SZ + 150);
      hopper.visible = e < 4000 && u < 74; hopper.position.set(SX - 60, deck + rise(u), SZ + 268); hopper.rotation.y = .6 + rise(u) * .004;
      { const gust = Math.max(...[9, 53].map(w => u > w ? Math.exp(-(u - w) / 5) : 0)); corner.quaternion.setFromAxisAngle(axis, -(.12 + .06 * Math.sin(t * .7) + gust * (.75 + .45 * Math.sin(t * 9)))); }
      Life.show(e); dust.visible = flare.visible = e < 3000; file(t, e < 1200); haul(t, e < 2500);
    },
  };
}
