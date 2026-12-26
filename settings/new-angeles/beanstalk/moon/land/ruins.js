// The abandoned subsidiary station: a rival mining house's dome, broken in the War and never mended. The shell has a
// breach toward the south, and the decks behind it stand open to space. Name, shapes and text are INVENTED.

import { SITES } from '../layout.js';
import { figure, train, embers, glows } from './melange.js';
import { motes } from './jinteki.js';
import { path, pose, effects } from './docklands.js';

export const site = { ...SITES.ruins, accent: 0x8fa9b8 };

const CRETE = 0xa49d90, INNER = 0x5d5a55, SCORCH = 0x19181a, TORN = 0xc9c6be, FROST = 0xc6dbe8, RUST = 0x6b4a38, BAND = 0x4c6f7c;

export default async function build(K) {
  const { THREE, V, HUE, P, at, rnd, lerp, face, TAU } = K, [X, Z] = K.center, D = Math.PI / 180, UP = new V(0, 1, 0);
  const near = K.near(1300), span = (a, b) => lerp(a, b, rnd()), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

  K.place({
    name: 'Abandoned Subsidiary Station', kicker: 'Ruins of the War', district: site.district, at: P(X, 42, Z + 10),
    view: { get dist() { return innerWidth < innerHeight ? 900 : 560; }, az: 30, pol: 74 },
    text: [
      'This station belonged to a mining house that competed with Melange before the War. A shell opened the south side of its dome almost to the crown, and the air blew out through the hole. Four decks of rooms now stand open to space like the tiers of a theater, with bunks, lockers and frozen laundry still in them. Water from the burst tanks froze on the ground outside in a fan of white blades. The company\'s name on the collar has lost some of its letters.',
      'Zigzag trenches run around the ring, a troop hopper lies broken in two beside them, and the signal tower leans on its last guy cable. The tube-lev line from the colony has been dead since the fighting. One lamp on the upper decks still burns. Scavengers park their rover in the breach and work through the rooms with hand lamps.',
    ],
  });

  // ---------- the dome ----------

  // The shell is a grid of cells, NA round and NV up. a runs from east toward south, b from the collar to the top.

  const R = 128, H = 88, NA = 54, NV = 11, WALL = 13, Y = at(X, Z), BREACH = 82 * D, WAR = 38 * D;
  const skin = (a, v, off = 0) => { const b = v * Math.PI / 2; return new V(X + Math.cos(a) * (R + off) * Math.cos(b), Y + WALL + (H + off) * Math.sin(b), Z + Math.sin(a) * (R + off) * Math.cos(b)); };
  const rough = (a, k) => .5 * Math.sin(a * 5 + k) + .3 * Math.sin(a * 11 + k * 2.1) + .2 * Math.sin(a * 23 + k * 3.7);

  // The breach takes the south side almost to the top. A narrow crack runs on over the crown and down the back.

  const kept = Array.from({ length: NA }, () => []);
  for (let i = 0; i < NA; i++) for (let j = 0; j < NV; j++) {
    const a = (i + .5) / NA * TAU, v = (j + .5) / NV, d = Math.abs(wrap(a - BREACH)) / (.86 + .2 * rough(v * 9, 1)), u = (v - .4) / (.5 + .1 * rough(a, 2));
    const crack = Math.abs(wrap(a - BREACH - Math.PI - .3 * Math.sin(v * 13))) * Math.cos(v * 1.5) < .075 && v > .22;
    kept[i][j] = !(Math.hypot(d, u) < 1 || (v > .84 && Math.abs(wrap(a - BREACH)) < 1.2) || crack || (Math.hypot(d, u) < 1.35 && rnd() < .22) || rnd() < .02);
  }
  const has = (i, j) => j >= 0 && j < NV && kept[(i + NA) % NA][j], pos = { out: [], in: [], rim: [] }, quad = (l, a, b, c, d) => l.push(...a, ...b, ...c, ...a, ...c, ...d);
  const plates = [];
  for (let i = 0; i < NA; i++) for (let j = 0; j < NV; j++) {
    const a0 = i / NA * TAU, a1 = (i + 1) / NA * TAU, v0 = j / NV, v1 = (j + 1) / NV;
    if (!kept[i][j]) { plates.push([i, j]); continue; }
    const c = off => [skin(a0, v0, off), skin(a1, v0, off), skin(a1, v1, off), skin(a0, v1, off)], O = c(0), I = c(-2.4);
    quad(pos.out, O[0], O[3], O[2], O[1]); quad(pos.in, I[0], I[1], I[2], I[3]);
    [[0, 1, i, j - 1], [1, 2, i + 1, j], [2, 3, i, j + 1], [3, 0, i - 1, j]].forEach(([p, q, m, n]) => { if (n >= 0 && n < NV && !has(m, n)) quad(pos.rim, O[p], O[q], I[q], I[p]); });
  }
  for (const [l, o] of [[pos.out, { color: CRETE, kind: 9, gloss: .1, glow: .1 }], [pos.in, { color: INNER, kind: 2, gloss: .1, glow: .1 }], [pos.rim, { color: 0xb4c6d8, gloss: .2, kind: 6, glow: .55 }]]) K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(l, 3)), o);

  // Ribs run on where the shell is gone. The lower stumps bend outward, the upper ends hang down into the hole.

  for (let i = 0; i < NA; i += 2) {
    const a = i / NA * TAU, o = new V(Math.cos(a), 0, Math.sin(a)), t = new V(-o.z, 0, o.x), look = { color: 0x3c3b3b, kind: 2, gloss: .4 };
    for (let j = 0; j < NV - 1; j++) if (has(i, j) || has(i - 1, j)) K.beam(skin(a, j / NV, .8), skin(a, (j + 1) / NV, .8), lerp(2.6, 1.2, j / NV), 1.6, look);
    const lost = j => !has(i, j) && !has(i - 1, j);
    let j0 = 0; while (j0 < NV && !lost(j0)) j0++;
    let j1 = NV - 1; while (j1 > j0 && lost(j1)) j1--;
    if (Math.abs(wrap(a - BREACH)) > 1.2) continue;
    let p = skin(a, j0 / NV), dir = UP.clone().multiplyScalar(.9).addScaledVector(o, .1), side = span(-.12, .12);
    for (let k = 0, n = 3 + Math.floor(rnd() * 5); k < n; k++) { const q = p.clone().addScaledVector(dir, 8.5); K.beam(p, q, lerp(2.6, 1, k / n), 1.5, { color: k === n - 1 ? TORN : 0x3c3b3b, gloss: .5 }); p = q; dir.addScaledVector(o, .17).addScaledVector(t, side).add(new V(0, -.05, 0)).normalize(); }
    if (j1 > j0 && j1 < NV - 1) { p = skin(a, (j1 + 1) / NV); for (let k = 0; k < 3; k++) { const q = p.clone().add(new V(-o.x * 1.5 + side * 9, -span(4, 8), -o.z * 1.5)); K.beam(p, q, 1.1, 1, { color: k === 2 ? TORN : 0x3c3b3b }); p = q; } }
  }
  for (const j of [2, 5, 8]) for (let i = 0; i < NA; i++) if (has(i, j) || has(i, j - 1)) K.beam(skin(i / NA * TAU, j / NV, .9), skin((i + 1) / NA * TAU, j / NV, .9), 1.1, 1.6, { color: 0x4a4847, kind: 2 });

  // The collar wall, broken open under the breach, with the faded band and the house's painted name.

  for (let i = 0; i < 72; i++) {
    const a = (i + .5) / 72 * TAU, w = Math.abs(wrap(a - BREACH)), h = w < .75 ? Math.max(0, span(-3, 7) * (.3 + w)) : WALL + 1, L = TAU * (R + 2) / 72 + .6, x = X + Math.cos(a) * (R + 1.6), z = Z + Math.sin(a) * (R + 1.6);
    if (h < 1) continue;
    K.box(x, at(x, z) - 2, z, L, h + 2, 5, { color: w < .9 ? 0x57524c : CRETE, kind: 9, glow: .09, yaw: a - Math.PI / 2 });
    if (h > WALL) K.box(x + Math.cos(a) * 2.5, at(x, z) + 8.6, z + Math.sin(a) * 2.5, L, 1.6, .5, { color: BAND, yaw: a - Math.PI / 2 });
    if (h > WALL && i % 6 === 0) K.box(x + Math.cos(a) * 3, at(x, z) - 2, z + Math.sin(a) * 3, 5, WALL + 5, 5, { color: 0x6f6a62, kind: 2, yaw: a - Math.PI / 2 });
  }
  for (const a of [18, 200]) K.letters('KH NSU M NING', { at: new V(X + Math.cos(a * D) * (R + 4.1), Y + 5, Z + Math.sin(a * D) * (R + 4.1)), yaw: face(Math.cos(a * D), Math.sin(a * D)), size: 4.4, color: 0x2e4650, around: R + 4.1, lift: .4 });

  // ---------- the decks ----------

  // Four decks of rooms line the back of the dome like the tiers of a theater. The blast dropped the upper ones in places.

  for (let k = 0; k < 6; k++) for (let i = 0; i < 40; i++) {
    const a = (i + .5) / 40 * TAU, w = Math.abs(wrap(a - BREACH)), r1 = (R - 6) * Math.cos(Math.asin(Math.min(.98, k * 9 / H))) - 3, r0 = Math.max(30, 74 - k * 6 + 5 * rough(a, k)), h = Y + 3 + k * 9;
    if (w < .92 + k * .06 || r1 - r0 < 12 || rnd() < .05 * k) continue;
    const o = new V(Math.cos(a), 0, Math.sin(a)), mid = (r0 + r1) / 2, yaw = a - Math.PI / 2, W = r => TAU * r / 40, tilt = rnd() < .14 ? span(-3, -1) : 0;
    K.beam(new V(X + o.x * r0, h + tilt, Z + o.z * r0), new V(X + o.x * r1, h, Z + o.z * r1), W(mid) * 1.03, .9, { color: 0x6a665f, kind: 2, glow: .24 });
    await K.rest();
    K.box(X + o.x * (r0 + 16), h + .5, Z + o.z * (r0 + 16), W(r0 + 16) * 1.02, 8, .8, { color: [0x57707c, 0x6b7a7c, 0x7a7568][(i + k) % 3], glow: .17, yaw });
    if (rnd() < .7) K.box(X + o.x * (r0 + 15.4), h + .6, Z + o.z * (r0 + 15.4), 2.2, 4, .4, { color: 0x0b0c0e, yaw });
    if (i % 2) K.beam(new V(X + o.x * (r0 + 2), h + 4.3, Z + o.z * (r0 + 2)), new V(X + o.x * (r0 + 15), h + 4.3, Z + o.z * (r0 + 15)), .6, 8, { color: 0x5e6d74, glow: .22 });
    if (rnd() < .45) { const p = new V(X + o.x * r0, h, Z + o.z * r0); K.bar(p, p.clone().addScaledVector(o, -span(2, 7)).add(new V(span(-2, 2), -span(1, 6), span(-2, 2))), .28, { color: TORN, gloss: .6, seg: 4 }); }
    if (rnd() < .5) near.box(X + o.x * (r0 + 8), h + .5, Z + o.z * (r0 + 8), 2.4, span(.8, 2), 1.2, { color: [0x9a5a3a, 0xb9ab90, BAND][i % 3], yaw: rnd() * 6, glow: .06 });
  }

  // What the crews left on the open side of each room: bunks, lockers, a table with stools, frozen laundry, loose cables.

  for (let k = 0; k < 5; k++) for (let i = 0; i < 40; i++) {
    const a = (i + .5) / 40 * TAU, w = Math.abs(wrap(a - BREACH)), r1 = (R - 6) * Math.cos(Math.asin(Math.min(.98, k * 9 / H))) - 3, r0 = Math.max(30, 74 - k * 6 + 5 * rough(a, k)), use = (i * 7 + k * 3) % 5;
    if (w < 1 + k * .06 || r1 - r0 < 16) continue;
    const yaw = a - Math.PI / 2, h = Y + 3.5 + k * 9, q = (u, v, e) => new V(X + Math.cos(a) * (r0 + v) - Math.sin(a) * u, h + e, Z + Math.sin(a) * (r0 + v) + Math.cos(a) * u), b = (u, v, e, x, y, z, color, glow = .16) => { const p = q(u, v, e); near.box(p.x, p.y, p.z, x, y, z, { color, glow, yaw }); };
    const CLOTH = [0x8a4a3a, 0x9a8f78, 0x4c6f7c, 0x7a7a4a, 0xb9ab90];
    if (use === 0) for (const u of [-2.6, 1.6]) { for (const e of [.7, 2.9]) { b(u, 9, e, 2.2, .25, 5, 0x7d858a); b(u, 9.3, e + .25, 1.9, .3, 4.2, CLOTH[(i + k + (e > 1 ? 2 : 0)) % 5], .22); } for (const s of [-1.05, 1.05]) for (const z of [6.6, 11.4]) b(u + s, z, 0, .16, 4.4, .16, 0x5b6064); }
    if (use === 1) { b(0, 7, 1.7, 4.4, .2, 2.4, 0x94784f, .2); for (const s of [-1.8, 1.8]) b(s, 7, 0, .3, 1.7, 1.8, 0x5b6064); for (const s of [-1.4, 1.2]) { b(s, 4.6, 0, 1, 1, 1, 0x8a4a3a); b(s * .6, 7, 1.9, .4, .5, .4, 0xc6dbe8, .4); } }
    if (use === 2) { near.bar(q(-4, 3, 6.6), q(4, 3, 6.2), .07, { color: TORN, px: .7, gone: 900 }); for (let n = 0; n < 5; n++) b(-3.2 + n * 1.6, 3, 4.2 + n % 2 * .5, 1.1, 2 - n % 2 * .5, .1, CLOTH[(n + i) % 5], .28); }
    if (use === 3) for (let n = 0; n < 6; n++) { const out = (n + i) % 4 === 0; b(-3.4 + n * 1.3, 14.4, 0, 1.2, 4.2, 1, n % 2 ? 0x5f7d8a : 0x6f8a94, .2); if (out) b(-3 + n * 1.3, 13.2, .1, .1, 4, 1.2, 0x86a0aa, .24); }
    if (use === 4) for (let n = 0; n < 3; n++) near.sag(q(-3 + n * 2.6, 1 + n, 8), q(-1 + n * 1.4, 13, 7.6), .12, .5 + n * .2, 6, { color: 0x24262a, px: .7, gone: 900 });
  }

  // The lift spindle leans in the middle, its cage cables slack.

  const s0 = new V(X - 6, Y - 2, Z - 6), s1 = new V(X + 9, Y + 66, Z + 1);
  K.bar(s0, s1, 7, { color: 0x6f6b66, kind: 2, seg: 10, open: false });
  for (let k = 1; k < 7; k++) { const p = s0.clone().lerp(s1, k / 7), u = s1.clone().sub(s0).normalize(); K.bar(p, p.clone().addScaledVector(u, 1.4), 9.4 - k * .2, { color: 0x3f3e3e, seg: 10, open: false }); }
  for (let k = 0; k < 5; k++) { const a = rnd() * TAU, p = s0.clone().lerp(s1, span(.6, .98)); K.sag(p, new V(X + Math.cos(a) * 62, Y + span(12, 40), Z + Math.sin(a) * 62), .16, .25, 7, { px: .8, gone: 1800 }); }
  K.drum(X, Y - 2.4, Z, R - 2, R - 2, 3, { seg: 40, color: 0x3b3935, kind: 3 });

  // ---------- what the breach threw out ----------

  // Fallen plates lie in a fan outside the hole, with rubble in rays and a scorched mark where the shell struck.

  // Scorched streaks: ragged tapered strips laid on the ground.

  const streak = (cx, cz, a, r0, r1, w) => {
    const n = 5, o = [Math.cos(a), Math.sin(a)], l = [], e = Array.from({ length: n + 1 }, (_, i) => { const r = lerp(r0, r1, i / n), k = w * (1 - i / n) ** .7 * span(.6, 1.2), m = span(-.25, .25) * w; return [-1, 1].map(s => P(cx + o[0] * r - o[1] * (m + s * k), .16, cz + o[1] * r + o[0] * (m + s * k))); });
    for (let i = 0; i < n; i++) { const [p, q] = e[i], [u, v] = e[i + 1]; l.push(...p, ...q, ...v, ...p, ...v, ...u); }
    K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(l, 3)), { color: 0x34322f, gloss: 0 });
  };
  const fan = (r, w) => { const a = BREACH + (rnd() + rnd() - 1) * w; return [X + Math.cos(a) * r, Z + Math.sin(a) * r, a]; };
  plates.forEach((_, i) => {
    const inside = i % 3 === 0, [x, z] = inside ? fan(span(25, 105), 1.6) : fan(R + span(4, 120) * (i % 5 ? 1 : 1.5), .75), s = span(4, 11), y = at(x, z);
    K.add(new THREE.BoxGeometry(s, .9, s * span(.4, 1.1)).rotateX(span(-.5, .5)).rotateZ(span(-.6, .6)).rotateY(rnd() * 6), { color: i % 4 ? CRETE : INNER, kind: i % 4 ? 9 : 2, glow: i % 4 ? .16 : 0, at: [x, y + span(.2, 2), z] });
  });
  await K.rest();
  for (let i = 0; i < 170; i++) { const [x, z] = fan(span(70, 330), .62 + .1 * Math.sin(i)), s = span(.6, 3.4); K.add(new THREE.TetrahedronGeometry(s, 0).rotateY(rnd() * 6), { color: rnd() < .3 ? TORN : 0x4d4a46, at: [x, at(x, z) + s * .2, z] }); }
  for (let i = 0; i < 9; i++) streak(X, Z, BREACH + (rnd() + rnd() - 1) * .7, R + span(2, 40), R + span(50, 130), span(5, 14));

  // Water from the burst tanks froze as it left the hole. It stands there as a low fan of white blades.

  for (let i = 0; i < 90; i++) {
    const a = BREACH + .5 + (rnd() + rnd() - 1) * .5, r = span(R - 26, R + 58), x = X + Math.cos(a) * r, z = Z + Math.sin(a) * r, h = span(3, 13) * (1 - Math.abs(r - R - 8) / 80), p = P(x, -1, z);
    K.bar(p, p.clone().add(new V(Math.cos(a) * h * 1.4 + span(-2, 2), h + 1, Math.sin(a) * h * 1.4 + span(-2, 2))), span(.9, 2.6), { r1: .08, color: FROST, gloss: .85, glow: .3, kind: 6, seg: 5 });
  }

  // ---------- frozen modules ----------

  // Pressure cans and small domes hang off the back of the ring. Dust has drifted half over them.

  const mod = (deg, r, len, c) => { const a = deg * D, p = q => new V(X + Math.cos(a) * q, at(X + Math.cos(a) * q, Z + Math.sin(a) * q) + 5, Z + Math.sin(a) * q); K.can(p(r), p(r + len), { r: 8, color: c, light: 0, ring: 0x4a4846 }); const e = p(r + len + 1); K.bar(p(r + len - 1), e, 6.4, { color: 0x0c0d0f, seg: 14, open: false }); return [e.x, e.z]; };
  mod(150, R + 5, 48, 0x8d8b85); mod(172, R + 5, 66, 0x7a7974); mod(212, R + 5, 40, FROST); mod(-58, R + 5, 58, 0x8d8b85); mod(-82, R + 5, 36, 0x7a7974);
  const drift = (x, z, w, h, d, yaw) => K.add(new THREE.SphereGeometry(1, 16, 6, 0, TAU, 0, Math.PI / 2).scale(w, h, d).rotateY(-yaw), { color: HUE.block, kind: 3, gloss: 0, at: [x, at(x, z) - .4, z] });
  for (const [deg, r, w] of [[158, 160, 26], [180, 176, 22], [205, 158, 24], [-66, 168, 28], [-88, 152, 20], [118, 141, 22], [-20, 142, 18]]) drift(X + Math.cos(deg * D) * r, Z + Math.sin(deg * D) * r, w, span(5, 9), w * .55, rnd() * 3);
  K.dome(X - 226, Z + 52, 30, { type: 'geo', poor: true, color: 0x99938a });
  for (let i = 0; i < 6; i++) K.add(new THREE.CircleGeometry(span(2, 5), 5).rotateX(-Math.PI / 2 + .6).rotateY(rnd() * 6), { color: 0x0c0d0f, at: [X - 226 + Math.cos(i * 2.2) * 21, at(X - 226, Z + 52) + 17, Z + 52 + Math.sin(i * 2.2) * 21] });
  K.frame(X - 158, Z - 196, 38, { done: .45, lamps: false, color: 0x5a4a42, w: .7 });
  K.dome(X + 118, Z - 214, 24, { type: 'hex', poor: true, color: 0x8b8880 });
  K.tube([[X - 122, Z + 40], [X - 198, Z + 48]], 3, { band: 0, nodes: false, color: 0x8d8b85, kind: 5 });
  K.tube([[X + 62, Z - 118], [X + 106, Z - 196]], 3, { band: 0, nodes: false, color: 0x8d8b85, kind: 5 });

  // ---------- trenches ----------

  // Two zigzag lines with thrown-up banks, a dark floor and firing steps. The War's trenches ran like this on the Moon.

  const bank = (a, b, w, h) => { const d = b.clone().sub(a), L = d.length(), up = new V(0, h - .42, 0); K.beam(a.clone().add(up), b.clone().add(up), w * .34, .2, { color: 0x7d848c, glow: .06, kind: 6 }); const g = new THREE.CylinderGeometry(w * .16, w * .62, h, 4, 1).rotateY(Math.PI / 4).scale(1, 1, L / w * 1.12); K.add(g.rotateY(Math.atan2(d.x, d.z)), { color: [0x7b766e, 0x6d6861, 0x837d74][Math.floor(rnd() * 3)], kind: 3, gloss: 0, at: [(a.x + b.x) / 2, (a.y + b.y) / 2 + h / 2 - .5, (a.z + b.z) / 2] }); };
  const trench = pts => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), s = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
      if (rnd() < .13) { streak((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, rnd() * TAU, -8, 16, 8); continue; }
      K.beam(P(a[0], .15, a[1]), P(b[0], .15, b[1]), 5, .4, { color: 0x111113, gloss: 0 });
      for (const k of [-1, 1]) bank(P(a[0] + s[0] * 6 * k, 0, a[1] + s[1] * 6 * k), P(b[0] + s[0] * 6 * k, 0, b[1] + s[1] * 6 * k), span(5, 7.5), span(2, 3.6) + (k > 0 ? .8 : 0));
      if (i % 3 === 1) { const x = (a[0] + b[0]) / 2 + s[0] * 5, z = (a[1] + b[1]) / 2 + s[1] * 5; K.box(x, at(x, z) + 3, z, 9, 1.6, 6, { color: 0x5b5751, kind: 2, yaw: Math.atan2(b[1] - a[1], b[0] - a[0]) }); }
    }
  };
  const zig = (a0, a1, r0, r1, n, amp) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, (i + span(-.22, .22)) / n) * D, r = lerp(r0, r1, i / n) + (i % 2 ? amp : -amp) * span(.45, 1.25); return [X + Math.cos(a) * r, Z + Math.sin(a) * r]; });
  const FRONT = zig(-14, 128, 268, 236, 17, 15);
  trench(FRONT);
  await K.rest();
  trench(zig(24, 84, 334, 322, 9, 16));
  trench(zig(168, 236, 262, 280, 9, 14));

  // A gun stands knocked over in its pit on the front line.

  { const [x, z] = [X + 246, Z + 122], y = at(x, z);
    K.drum(x, y - .5, z, 13, 10, 3, { seg: 9, color: 0x858077, kind: 3 });
    K.drum(x, y + 2.4, z, 5, 4, 3, { seg: 8, color: 0x3b3e3a, kind: 2 });
    K.box(x + 1, y + 4.6, z, 7, 5, 6, { color: 0x4a4e47, kind: 2, yaw: .5 });
    for (const k of [-1, 1]) K.bar(new V(x + 2, y + 7, z + k * 1.6), new V(x + 21, y + 2.4, z + 12 + k * 1.6), .7, { color: SCORCH, seg: 6 }); }

  // ---------- the signal tower ----------

  const lights = [];

  // It stopped halfway down. One guy cable still holds it, and the dish hangs from its arm.

  { const b = P(X - 118, -1, Z + 176), t = b.clone().add(new V(-52, 112, 30)), u = t.clone().sub(b).normalize(), on = k => b.clone().lerp(t, k), side = new V(30, 0, 52).normalize(), IRON = 0x6d6a66;
    K.box(b.x, b.y - 1, b.z, 20, 6, 20, { color: HUE.basalt, kind: 2, yaw: .4 });
    for (let k = 0; k < 3; k++) K.lattice(on(k / 3), on((k + 1) / 3), { w: 8.6 - k * 2, r: .62 - k * .12, px: 1.2, sides: 4, color: k === 2 ? RUST : IRON });
    for (const [k, l] of [[.62, 17], [.78, 13], [.93, 9]]) { K.lattice(on(k).addScaledVector(side, -l), on(k).addScaledVector(side, l * (k > .7 ? 1 : .45)), { w: 2, r: .3, px: 1.1, color: IRON }); }
    const c = on(.62).addScaledVector(side, -15).add(new V(0, -10, 0));
    K.add(new THREE.SphereGeometry(10, 18, 5, 0, TAU, 0, .95).rotateX(2).rotateZ(.7), { color: CRETE, kind: 5, at: c });
    K.bar(c, on(.62).addScaledVector(side, -14), .3, { color: SCORCH });
    K.tie(on(.9), b.x + 74, b.z - 46, .3, .6);
    K.sag(on(.86), P(b.x - 96, 0, b.z - 30), .2, .3, 9, { px: .9 });
    for (const [dx, dz] of [[-50, 60], [40, 70]]) K.anchor(b.x + dx, b.z + dz, t, .5);
K.add(new THREE.OctahedronGeometry(1.5, 1), { color: 0x7a1420, glow: .5, at: t.clone().addScaledVector(u, 2) });
    lights.push({ p: t.clone().addScaledVector(u, 2), r: 15, rgb: [2.4, .16, .22], mode: 'dying', period: 9 }, { p: t.clone().addScaledVector(u, 2), r: 3.4, rgb: [7, .9, 1.1], mode: 'dying', period: 9 }, { p: P(t.x, 0, t.z), r: 32, rgb: [.4, .025, .04], mode: 'dying', period: 9, flat: 1 }); }

  // ---------- wrecks ----------

  // A troop hopper broke in two short of the trenches. Burnt carriers stand where they stopped.

  { const [x, z] = [X + 176, Z + 238], y = at(x, z);
    K.beam(P(x + 60, .1, z - 12), P(x + 8, .1, z), 15, .35, { color: SCORCH, gloss: 0 });
    K.can(new V(x - 14, y + 5, z + 2), new V(x + 12, y + 7.5, z - 2), { r: 6, color: 0x6e736d, light: 0, ring: 0x3a3b39 });
    K.can(new V(x + 24, y + 3.6, z + 9), new V(x + 42, y + 4, z + 20), { r: 5.6, color: 0x3f403e, light: 0, ring: 0x2a2a2a });
    K.add(new THREE.SphereGeometry(6, 14, 7), { color: 0x1a1d20, gloss: .7, at: [x - 15, y + 5, z + 2] });
    for (const [a, b, c, d] of [[-8, -8, -16, -20], [6, 7, 12, 20], [-10, 8, -14, 22]]) K.bar(new V(x + a, y + 5, z + b), P(x + c, .3, z + d), .7, { color: 0x4a4846 });
    for (const k of [-1, 1]) K.bar(new V(x + 40, y + 4, z + 18), new V(x + 47, y + 5 + k, z + 23 + k * 3), 2.4, { r1: 3.4, color: 0x2a2b2c, seg: 10 }); }
  const carrier = (x, z, yaw, c, tip = 0) => {
    const y = at(x, z), S = near, f = (w, h, d, o, u) => K.add(new THREE.BoxGeometry(w, h, d).translate(...u).rotateZ(tip).rotateY(-yaw), { ...o, at: [x, y + (tip ? 2.5 : 0), z] });
    f(7, 3, 13, { color: c, kind: 2 }, [0, 3.4, 0]); f(5, 2.4, 6, { color: SCORCH, kind: 2 }, [0, 6, -1]); f(.8, .8, 8, { color: SCORCH }, [0, 6.4, 5]);
    for (const k of [-1, 1]) for (const e of [-4.6, 0, 4.6]) K.add(new THREE.CylinderGeometry(1.9, 1.9, 1.5, 9).rotateZ(Math.PI / 2).translate(k * 3.9, 1.8, e).rotateZ(tip).rotateY(-yaw), { color: 0x232325, at: [x, y + (tip ? 2.5 : 0), z] });
    S.box(x + 7, y - .2, z + 3, 2, .8, 1.4, { color: TORN, yaw: 1 });
  };
  carrier(X + 212, Z + 34, 1.9, 0x5a5e54); carrier(X + 296, Z + 66, 1.2, 0x454843, 1.9); carrier(X + 88, Z + 270, .3, 0x565a50); carrier(X - 250, Z - 74, -1.1, 0x4c4f49); carrier(X + 318, Z + 190, 2.6, 0x3a3b3a);

  // ---------- the dead line ----------

  // The stop on the east edge keeps a sagging roof and one tram off its rail. The corridor to the dome has pieces missing.

  { const a = -22 * D, o = new V(Math.cos(a), 0, Math.sin(a)), t = new V(-o.z, 0, o.x), yaw = face(o.x, o.z), p = (r, s, h) => P(X + o.x * r + t.x * s, h, Z + o.z * r + t.z * s);
    K.box(p(372, 0, 0).x, p(372, 0, -1).y, p(372, 0, 0).z, 34, 4.4, 40, { color: 0x6f6a62, kind: 5, yaw });
    for (const r of [356, 372, 388]) for (const k of [-1, 1]) K.beam(p(r, k * 13, 2), p(r + (k > 0 && r > 380 ? 5 : 0), k * 12, r > 380 && k > 0 ? 8 : 15), 1, 1.2, { color: 0x4a4846 });
    K.beam(p(352, 1, 16), p(376, 0, 15.6), 31, 1, { color: CRETE, kind: 5 }); K.beam(p(376, 0, 15.4), p(394, 6, 7.4), 28, 1, { color: 0x7a746a, kind: 5 });
    K.can(p(379, 26, 4), p(402, 33, 6), { r: 4, color: 0x7d8486, light: 0 });
    K.letters('KH NSU', { at: p(391, 0, 2.6).addScaledVector(o, .8), yaw, size: 2, color: 0x2e4650 });
    for (const [r0, r1] of [[140, 178], [196, 226], [262, 276], [298, 346]]) K.tube([[X + o.x * r0, Z + o.z * r0], [X + o.x * r1, Z + o.z * r1]], 3, { band: 0, nodes: false, color: 0x8d8b85, kind: 5 });
    for (const r of [184, 236, 244, 284, 291]) { const q = p(r, span(-5, 5), .6); K.add(new THREE.CylinderGeometry(3, 3, 5, 10, 1, true, 0, 3.6).rotateX(1.3).rotateY(rnd() * 6), { color: 0x7a746a, kind: 5, at: q }); } }

  // ---------- the lamp nobody has found ----------

  // One room on the upper decks is lit. Its bed, its table and its cold light are all in order.

  const spot = (deg, r, h) => new V(X + Math.cos(deg * D) * r, Y + h, Z + Math.sin(deg * D) * r), LA = 242, room = spot(LA, 66, 39.6), ry = LA * D - Math.PI / 2, rm = (u, h, w) => new V(room.x + Math.cos(ry) * u - Math.sin(ry) * w, room.y + h, room.z + Math.sin(ry) * u + Math.cos(ry) * w);
  const rb = (u, h, w, a, b, d, o) => { const q = rm(u, h, w); K.box(q.x, q.y, q.z, a, b, d, { yaw: ry, ...o }); };
  rb(0, -1, 0, 17, 1, 13, { color: 0x6a665f, kind: 2 }); rb(0, 0, 6, 17, 8, .6, { color: 0x8fb4c8, glow: .55 }); rb(0, 8, 0, 17.6, .8, 13.6, { color: 0x57707c, kind: 2 });
  for (const k of [-1, 1]) rb(k * 8.3, 0, 0, .5, 8, 13, { color: 0x7fa2b4, glow: .4 });
  rb(-5, 0, 3.6, 5, 1.4, 2.4, { color: 0xb9ab90, glow: .35 }); rb(3, 0, 2.6, 3, 2, 2, { color: 0x6b4a38, glow: .3 }); rb(3, 2, 2.6, .8, 1, .8, { color: 0xdff0ff, glow: 2.6 }); rb(6.4, 0, 4.6, 1.6, 5, 1.6, { color: 0x9a5a3a, glow: .3 }); rb(0, 7.4, 1, 9, .4, .6, { color: 0xcfe8ff, glow: 2 });
  for (let k = -3; k <= 3; k++) rb(k * 2.6, 0, -6.2, .2, 1.8, .2, { color: TORN }); rb(0, 1.8, -6.2, 16, .2, .2, { color: TORN });
  lights.push({ p: rm(0, 5, -3), r: 20, rgb: [.08, .13, .2], mode: 'flicker', phase: 3 }, { p: rm(0, 0, 0), r: 60, rgb: [.028, .046, .07], mode: 'breathe', period: 11 });
  for (const [deg, r, h, q] of [[215, 74, 20, 40], [265, 72, 12, 42], [300, 78, 22, 36], [180, 80, 14, 34]]) lights.push({ p: spot(deg, r, h), r: q, rgb: [.028, .042, .062], mode: 'breathe', period: 13, phase: deg });
  K.pool(X - 20, Z - 26, 110, .5, [.5, .75, 1]); K.pool(X + 30, Z + 78, 150, .3, [.5, .72, 1]);

  // ---------- the torn cable ----------

  // A cable still carries power to the edge of the breach. It arcs against the ribs every seven seconds.

  const grains = [], arcAt = (p, period, phase) => {
    lights.push({ p, r: 8, rgb: [1.7, 2.3, 3.5], mode: 'spark', period, phase }, { p, r: 46, rgb: [.18, .25, .38], mode: 'spark', period, phase });
    for (let i = 0; i < 90; i++) { const a = BREACH + span(-1.6, 1.6), v = span(1, 9); grains.push({ p, v: [Math.cos(a) * v, span(-1, 7), Math.sin(a) * v], period, phase: phase - span(0, 1.1), life: span(2, 7), size: .55, rgb: i % 4 ? [1.2, 1.5, 2.2] : [2.6, 1.6, .7] }); }
  };
  const c0 = spot(48, 116, 46), c1 = spot(112, 108, 34);
  K.sag(spot(20, 112, 52), c0, .32, .2, 7, { color: SCORCH, px: 1 }); K.sag(spot(150, 100, 48), c1, .32, .24, 7, { color: SCORCH, px: 1 });
  arcAt(c0, 7, 0); arcAt(c1, 9.5, 4);

  // ---------- scavengers ----------

  // A rover is parked in the breach with its headlights on the decks. Its crew works through the rooms with hand lamps.

  { const a = 96 * D, r = R + 46, x = X + Math.cos(a) * r, z = Z + Math.sin(a) * r, y = at(x, z), yaw = face(-Math.cos(a), -Math.sin(a)), f = [-Math.cos(a), -Math.sin(a)], n = [-f[1], f[0]];
    const b = (u, h, w, i, j, k, o) => K.box(x + n[0] * u + f[0] * w, y + h, z + n[1] * u + f[1] * w, i, j, k, { yaw, ...o });
    b(0, 1.6, 0, 5.4, 1, 12, { color: 0x4a4846 }); b(0, 2.6, 3, 5, 3.4, 4.6, { color: 0xa8622e, kind: 5 }); b(0, 3.8, 5.4, 4.2, 1.6, .3, { color: 0x9fd4ff, glow: .5 }); b(0, 2.6, -3, 5.2, 1.8, 6, { color: 0x6b4a38, kind: 2 });
    for (const [u, w, h] of [[-1.2, -4, 1.4], [1, -2, 2], [0, -4.6, 2.4]]) b(u, 4.4, w, 1.8, h, 1.8, { color: [CRETE, BAND, RUST][Math.round(h) % 3], kind: 2 });
    for (const k of [-1, 1]) { for (const w of [-4.4, 0, 4.4]) { const q = new V(x + n[0] * k * 3 + f[0] * w, y + 1.4, z + n[1] * k * 3 + f[1] * w); K.bar(q.clone().add(new V(n[0] * -.6, 0, n[1] * -.6)), q.clone().add(new V(n[0] * .6, 0, n[1] * .6)), 1.5, { color: 0x232325, seg: 11, open: false }); }
      b(k * 1.7, 2.9, 5.5, .9, .8, .4, { color: 0xfff0d0, glow: 3 }); b(k * 1.8, 6.1, 4.6, .8, .6, .5, { color: 0xfff0d0, glow: 2.4 });
      for (const [d, q, g] of [[24, 18, .24], [52, 28, .16], [92, 40, .09]]) lights.push({ p: P(x + f[0] * d + n[0] * k * d * .16, 0, z + f[1] * d + n[1] * k * d * .16), r: q, rgb: [g * 1.2, g, g * .7], flat: 1 }); }
    lights.push({ p: new V(x + f[0] * 8, y + 4, z + f[1] * 8), r: 11, rgb: [.5, .41, .28] }, { p: spot(262, 60, 14), r: 50, rgb: [.09, .075, .05] });
    K.pool(x, z, 34, .4, [1, .8, .55]);
    for (let i = 0; i < 9; i++) { const u = span(-9, 9), w = span(-16, -8); b(u, 0, w, span(1, 2.6), span(.8, 2), span(1, 2.6), { color: [CRETE, BAND, 0x9a5a3a][i % 3], kind: 2 }); } }
  const way = (a0, a1, r, h) => Array.from({ length: 9 }, (_, i) => spot(lerp(a0, a1, i / 8), r, h));
  const crew = train(K, S => { figure(S, { suit: 0x8a7f6c, trim: 0xa8622e, lamp: 4, tool: 7 }); S.add(new THREE.OctahedronGeometry(.9, 1), { color: 0xfff0d0, glow: 2.2, at: [.45, 1.2, 1.1] }); }, [
    { pts: way(196, 246, 80, 12.6), n: 1, v: 1.1, hop: .3 }, { pts: way(260, 312, 76, 21.6), n: 1, v: .9, hop: .3, phase: 20 }, { pts: way(232, 290, 82, 3.6), n: 1, v: 1.2, hop: .3 }, { pts: [P(X + 4, .2, Z + R + 34), P(X + 2, 1, Z + 96), spot(80, 40, 1)], n: 2, v: 1.3, hop: .4 },
  ]);

  // Two scavengers walk with headlamps, one through the wreckage and one along the front trench. A third cuts a rib.

  const arc = (a0, a1, r0, r1, n = 9) => Array.from({ length: n }, (_, i) => { const a = lerp(a0, a1, i / (n - 1)) * D, r = lerp(r0, r1, i / (n - 1)) + 7 * Math.sin(i * 2.3); return P(X + Math.cos(a) * r, 0, Z + Math.sin(a) * r); });
  const rounds = [[arc(58, 116, 158, 182), 46], [arc(6, 78, 285, 262, 11), 96]].map(([p, T]) => ({ path: path(K, [...p, ...p.slice(1, -1).reverse()], { ride: .1, n: 160 }), T }));
  const walk = K.copies(S => figure(S, { suit: 0xa89c86, trim: 0xa8622e, lamp: 4 }), rounds.map(() => new THREE.Matrix4()), { moving: true, dist: 1500 }), step = {}, ra = 66 * D, cut = P(X + Math.cos(ra) * (R + 6), 9, Z + Math.sin(ra) * (R + 6)), fx = effects(K, { cones: 2, discs: 3, dots: 2, welds: [cut.toArray()] });
  K.beam(cut.clone().add(new V(1, -10, 1)), cut.clone().add(new V(-2, 7, -1)), 2.2, 1.4, { color: 0x3c3b3b, kind: 2 }); K.box(cut.x + 2.4, cut.y - 9.5, cut.z + 2, 3, 6.6, 3, { color: RUST, kind: 2 });

  // A cold emergency strip flickers on one deck and a battery lamp dies in the trench.

  const em = spot(286, 74, 28.4), bat = FRONT[8], bp = P(bat[0], 1.6, bat[1]);
  K.box(em.x, em.y, em.z, 7, .35, .5, { color: 0xbfe4ff, glow: .8, yaw: 286 * D - Math.PI / 2 }); near.box(bp.x, bp.y - 1.4, bp.z, .8, 1.2, .8, { color: HUE.hazard, glow: .3 });
  lights.push({ p: em, r: 5, rgb: [.7, 1, 1.4], mode: 'flicker', phase: 5 }, { p: em, r: 26, rgb: [.06, .1, .15], mode: 'flicker', phase: 5 }, { p: bp, r: 5, rgb: [1.5, .8, .28], mode: 'dying', period: 11 }, { p: bp, r: 24, rgb: [.42, .22, .07], mode: 'dying', period: 11, flat: 1 });

  // Dust hangs in the torn hall and frost glints on the ice.

  const haze = [], few = i => (i * .618) % 1, rare = i => (i * .7549) % 1;
  for (let i = 0; i < 110; i++) { const a = BREACH + (few(i) - .5) * 2.4, r = 30 + rare(i) * 150; haze.push({ p: P(X + Math.cos(a) * r, 5 + 44 * ((i * .37) % 1) * (r > R ? .4 : 1), Z + Math.sin(a) * r), to: [9, 4, 9], rate: .012 + .01 * few(i), phase: rare(i), size: i % 9 ? .5 : 18, rgb: i % 9 ? [.2, .21, .24] : [.011, .013, .017] }); }
  for (let i = 0; i < 90; i++) { const a = BREACH + .5 + (few(i) + few(i * 3 + 1) - 1) * .5, r = R - 24 + rare(i) * 78; haze.push({ p: P(X + Math.cos(a) * r, 1.5 + 8 * few(i * 5) * (1 - Math.abs(r - R - 8) / 80), Z + Math.sin(a) * r), to: [.05, .05, .05], rate: .1 + .2 * few(i), phase: rare(i), size: .5, rgb: [.8, 1.1, 1.5] }); }
  const dust = motes(K, haze);

  const glow = glows(K, lights), sparks = embers(K, grains);
  return { update(t, dt, cam, d) {
    crew(t, d < 1800); fx.show(d < 2500); dust.visible = d < 1500;
    if (d < 2500) {
      rounds.forEach((r, i) => { r.path.get(t / r.T + i * .3, step); const s = Math.sin(step.yaw), c = Math.cos(step.yaw), look = .5 * Math.sin(t * .6 + i * 2), u = s * Math.cos(look) + c * Math.sin(look), v = c * Math.cos(look) - s * Math.sin(look); pose(walk, i, step, { s: 1.6, lift: .35 * Math.abs(Math.sin(t * 2.6 + i)) }); fx.cone(i, step.x, step.y + 3, step.z, u, -.11, v, 40, 9, .55, .5, .4); fx.disc(i, step.x + u * 26, step.z + v * 26, 15, .5, .45, .34); fx.dot(i, step.x + u * .5, step.y + 3.1, step.z + v * .5, 1.6, 1, .92, .74); });
      walk.instanceMatrix.needsUpdate = true; fx.weld(2, 0, t, 22); fx.flush();
    } sparks.visible = d < 2500; glow.visible = d < 9000;
  } };
}
