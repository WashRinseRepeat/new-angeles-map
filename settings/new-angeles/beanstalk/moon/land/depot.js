// Prosperity Mining Depot, bombed during the miners' protest that started the Insurrection, and kept as it was. The
// torn hall opens on the blast circle, and a curved wall carries the names of the dead. Site, shapes, the memorial and
// every name are INVENTED.

import { SITES } from '../layout.js';
import { figure, train, embers, glows, lift } from './melange.js';
import { ico } from '../solid.js';

export const site = { ...SITES.depot, accent: 0xffe2b8 };

const GIVEN = 'A B C D E F G H I J K L M N O P R S T V W Y'.split(' ');
const FAMILY = 'ABARA ADEYEMI ALVARADO AMARU ANDRADE BAKKER BALOGUN BANERJEE BASTOS BELTRAN BOATENG CAICEDO CARDOSO CHAVEZ CHEN CISSE CORDOVA DELGADO DIALLO DUARTE ESPINOZA FARAH FERREIRA FLORES GALARZA GARZON GUAMAN GUTIERREZ HADDAD HERRERA HOANG IBARRA IDOWU IVANOV JAIN KAMARA KIM KOVAC KUMAR LAGOS LARA LIMA LOZANO LUNA MACIAS MAMANI MARTIN MENSAH MOLINA MORALES MOREIRA NAVARRO NGUYEN NOWAK OBI OCAMPO OKAFOR ORTIZ PARK PATEL PENA PEREIRA PETROV QUISPE RAMOS REYES RIOS ROMERO SAID SALAZAR SANTOS SATO SILVA SINGH SOSA SUAREZ TANAKA TAPIA TORRES TRAN VARGAS VEGA VERA WALSH YAMADA YEPEZ ZAMORA ZHANG'.split(' ');
const CONCRETE = 0x8a857b, BRONZE = 0x3a332b, SCORCH = 0x141314, TORN = 0xc4beb2, IRON = 0x55504a, RUST = 0x744f3a, WARM = [1, .78, .5];

export default async function build(K) {
  const { THREE, V, HUE, P, at, rnd, lerp, face, ring, TAU } = K, [X, Z] = K.center, D = Math.PI / 180, UP = new V(0, 1, 0);
  const near = K.near(900), span = (a, b) => lerp(a, b, rnd()), [BX, BZ] = [X + 14, Z + 34], pt = (a, r) => [BX + Math.cos(a * D) * r, BZ + Math.sin(a * D) * r];

  K.place({
    name: 'Prosperity Mining Depot', kicker: 'Memorial', district: site.district, at: P(X - 12, 16, Z + 14),
    view: { get dist() { return innerWidth < innerHeight ? 520 : 220; }, az: 62, pol: 70 },
    text: [
      'The Prosperity Mining Depot is the memorial to the miners who were killed here while they protested their hours and pay. An unmarked shuttle bombed the crowded hall, and hundreds suffocated. No company ever admitted to sending the shuttle. The other miners seized the mines, and the Insurrection began.',
      'Nobody has repaired the hall or pumped air back into it. Its roof is peeled open, a gantry crane lies across the opening, and the miners\' banners still hang on the back wall. Black scorch marks run out from the point where the bomb fell, which is now covered by a small glass dome full of flowers. The flowers are always fresh, although the maintenance log lists no gardener. Across the circle a curved wall carries the names of the dead, crew by crew, in letters bright enough to see from kilometers away at night. Visitors walk over from the tube-lev stop in suits.',
    ],
  });

  // Scorched streaks: ragged tapered strips laid on the ground.

  const streak = (cx, cz, a, r0, r1, w) => {
    const n = 5, o = [Math.cos(a), Math.sin(a)], l = [], e = Array.from({ length: n + 1 }, (_, i) => { const r = lerp(r0, r1, i / n), k = w * (1 - i / n) ** .7 * span(.6, 1.2), m = span(-.25, .25) * w; return [-1, 1].map(s => P(cx + o[0] * r - o[1] * (m + s * k), .16, cz + o[1] * r + o[0] * (m + s * k))); });
    for (let i = 0; i < n; i++) { const [p, q] = e[i], [u, v] = e[i + 1]; l.push(...p, ...q, ...v, ...p, ...v, ...u); }
    K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(l, 3)), { color: 0x35322e, gloss: 0 });
  };

  // ---------- the torn hall ----------

  // A barrel hall runs east to west on the north side of the circle. x runs along it, t over the arch from the south
  // foot to the north foot. The blast bends what is left of the south side back over the roof.

  const L = 176, W = 30, H = 31, NX = 44, NT = 12, HX = X - 4, HZ = Z - 52, Y = at(HX, HZ), mouth = BX - HX;
  const arch = (x, t, off = 0) => {
    const a = t * Math.PI, y = Math.sin(a) * (H + off), z = Math.cos(a) * (W + off), k = Math.max(0, 1 - Math.hypot((x - mouth) / 66, (t - .26) / .52)), push = k * k * 26;
    return new V(HX + x + (x - mouth) * k * .16, Y + 2 + Math.max(-1, y + push * Math.sin(a) * .7), HZ + z - push * .5);
  };
  const lost = (i, j) => { const x = (i + .5) / NX * L - L / 2, t = (j + .5) / NT, d = Math.hypot((x - mouth) / 50, (t - .2) / .46); return d < 1 + .22 * Math.sin(i * 2.3) + .12 * Math.sin(i * 5.1 + j) || (d < 1.6 && rnd() < .13) || rnd() < .015; };
  const kept = Array.from({ length: NX }, (_, i) => Array.from({ length: NT }, (_, j) => !lost(i, j))), pos = { out: [], in: [], rim: [] }, quad = (l, a, b, c, d) => l.push(...a, ...b, ...c, ...a, ...c, ...d);
  let gone = 0;
  for (let i = 0; i < NX; i++) for (let j = 0; j < NT; j++) {
    if (!kept[i][j]) { gone++; continue; }
    const x0 = i / NX * L - L / 2, x1 = (i + 1) / NX * L - L / 2, c = o => [arch(x0, j / NT, o), arch(x1, j / NT, o), arch(x1, (j + 1) / NT, o), arch(x0, (j + 1) / NT, o)], O = c(0), I = c(-1.1);
    quad(pos.out, ...O); quad(pos.in, I[0], I[3], I[2], I[1]);
    [[0, 1, i, j - 1], [1, 2, i + 1, j], [2, 3, i, j + 1], [3, 0, i - 1, j]].forEach(([p, q, m, n]) => { if (n >= 0 && n < NT && !kept[m]?.[n]) quad(pos.rim, O[p], O[q], I[q], I[p]); });
  }

  // Earthlight draws the torn edge.

  for (let k = 0; k < pos.rim.length; k += 18) { const a = new V(...pos.rim.slice(k, k + 3)), b = new V(...pos.rim.slice(k + 3, k + 6)); if (a.distanceTo(b) > .3) K.beam(a, b, .22, .22, { color: 0xb4d0ff, kind: 6, glow: .9 }); }
  for (const [l, o] of [[pos.out, { color: 0xb3ab9c, kind: 5, gloss: .15 }], [pos.in, { color: 0x4e4943, kind: 2, glow: .03 }], [pos.rim, { color: TORN, gloss: .3 }]]) K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(l, 3)), o);

  // The lamps at the glass throw warm light into the hall round the mouth.

  {
    const g = K.parts[K.parts.length - 2], q = g.attributes.position, l = g.attributes.aLook, c = g.attributes.color, t = new THREE.Color(0x9a7650);
    for (let i = 0; i < q.count; i++) { const k = Math.max(0, 1 - Math.hypot((q.getX(i) - BX) / 80, (q.getZ(i) - HZ - 12) / 62)); l.setY(i, .02 + .6 * k * k); c.setXYZ(i, lerp(c.getX(i), t.r, k), lerp(c.getY(i), t.g, k), lerp(c.getZ(i), t.b, k)); }
  }

  // The arches stand all the way over. Across the mouth they are cut and splayed.

  for (let i = 0; i <= NX; i += 2) {
    const x = i / NX * L - L / 2, open = Math.abs(x - mouth) < 52;
    for (let j = 0; j < NT; j++) { const ok = kept[Math.min(NX - 1, i)][j] || kept[Math.max(0, i - 1)][j]; if (ok || !open) { K.beam(arch(x, j / NT, .7), arch(x, (j + 1) / NT, .7), 1.1, 1.3, { color: 0x6e685f, kind: 2, gloss: .35 }); if (i % 4 === 0) K.beam(arch(x, j / NT, 1.45), arch(x, (j + 1) / NT, 1.45), .22, .16, { color: 0xa9c8ff, kind: 6, glow: .6 }); } }
    if (!open) continue;
    let p = new V(HX + x, Y, HZ + W), dir = new V((x - mouth) * .006, 1, .12).normalize();
    for (let k = 0, n = 2 + Math.floor(rnd() * 3); k < n; k++) { const q = p.clone().addScaledVector(dir, 5.5); K.beam(p, q, 1.5 - k * .2, 1.6, { color: k === n - 1 ? TORN : IRON, gloss: .4 }); p = q; dir.add(new V((x - mouth) * .008, -.1, .42)).normalize(); }
    let j = 0; while (j < NT && !(kept[Math.min(NX - 1, i)][j])) j++;
    p = arch(x, j / NT, 0); for (let k = 0; k < 2; k++) { const q = p.clone().add(new V(span(-3, 3), span(-2, 5), span(2, 7))); K.beam(p, q, .9, 1, { color: k ? TORN : IRON }); p = q; }
  }
  K.box(HX, Y - 2.2, HZ, L + 6, 3, W * 2 + 8, { color: 0x5f5a53, kind: 2 });
  for (const j of [4, 6, 8]) for (let i = 0; i < NX; i++) if (kept[i][j]) K.beam(arch(i / NX * L - L / 2, j / NT, 1), arch((i + 1) / NX * L - L / 2, j / NT, 1), .9, 1, { color: IRON });

  // The ends: a wall with a tall freight door each. The name over the west door has faded.

  for (const k of [-1, 1]) {
    const x = HX + k * (L / 2 - 1), g = new THREE.CircleGeometry(1, 24, 0, Math.PI).scale(W - 1, H - 1, 1).rotateY(k * Math.PI / 2);
    K.add(g, { color: 0x9c9486, kind: 5, at: [x, Y + 2, HZ] });
    K.box(x + k * .8, Y + .4, HZ, 24, 18, 1.4, { color: HUE.hazard, kind: 7, yaw: Math.PI / 2 });
    K.box(x + k * 1.5, Y + .5, HZ + (k < 0 ? 4 : 0), 20, 15.6, 1.2, { color: 0x3a3836, kind: 2, yaw: Math.PI / 2 });
    K.letters('PROSPERITY', { at: new V(x + k * .2, Y + 24, HZ), yaw: face(k, 0), size: 3.4, color: 0x3a2f28 });
    for (const e of [-1, 1]) K.box(x, Y - 2, HZ + e * (W + 3), 7, 17, 7, { color: 0x77716a, kind: 5 });
  }

  // Low lamps on the floor light the inner skin and the bent ribs. The night shift's things lie where they fell.

  const n0 = near.parts.length, FY = Y + .8, soft = [];
  for (let i = 0; i < 9; i++) for (const e of [-17, 13]) { const x = HX - 70 + i * 17.5; K.box(x, FY, HZ + e, .8, .7, .8, { color: BRONZE }).box(x, FY + .7, HZ + e, .9, .5, .9, { color: 0xffd9a0, glow: 2.6 }); if (i % 2 === (e > 0 ? 1 : 0)) soft.push({ p: new V(x, FY + 2, HZ + e), r: 15, rgb: [.42, .27, .13], mode: 'flicker', phase: i * 9 + e }); }
  for (const x of [mouth - 34, mouth, mouth + 30]) K.pool(HX + x, HZ + 2, 46, .8, WARM);
  for (const z of [-6.2, -3.8]) K.box(HX, FY, HZ + z, L - 14, .35, .35, { color: RUST, glow: .05 });
  for (let i = 0; i < 20; i++) near.box(HX - 78 + i * 8.2, FY - .05, HZ - 5, .8, .25, 4.4, { color: 0x4a3a2c });
  [[-66, 0], [-54, 0], [-20, 1.25], [-4, .5], [10, 1.6], [44, 0]].forEach(([dx, tip], i) => {
    const o = { color: i % 2 ? RUST : 0x7d745f, kind: 2 }, g = (w, h, d, u) => K.add(new THREE.BoxGeometry(w, h, d).translate(...u).rotateX(tip).rotateY(tip * .5), { ...o, glow: .06, at: [HX + dx, FY + (tip ? 2.2 : 0), HZ - 5 + (tip ? 3 : 0)] });
    g(8, .5, 3.6, [0, 1.2, 0]); g(8, 2.6, .4, [0, 2.6, 1.8]); g(8, 2.6, .4, [0, 2.6, -1.8]); g(.4, 2.6, 3.6, [4, 2.6, 0]); g(.4, 2.6, 3.6, [-4, 2.6, 0]);
    for (const e of [-2.4, 2.4]) K.add(new THREE.CylinderGeometry(.9, .9, 3.4, 9).rotateX(Math.PI / 2).translate(e, .8, 0).rotateX(tip).rotateY(tip * .5), { color: IRON, at: [HX + dx, FY + (tip ? 2.2 : 0), HZ - 5 + (tip ? 3 : 0)] });
    if (tip) for (let k = 0; k < 9; k++) near.add(ico(.4 + rnd() * .7, 0), { color: 0x6f675b, at: [HX + dx + span(-6, 6), FY + .3, HZ + span(0, 8)] });
  });
  for (let i = 0; i < 34; i++) { const x = HX - 74 + i * 2.1, open = i % 5 === 2; near.box(x, FY, HZ - 24, 1.9, 5.4, 1.8, { color: i % 7 === 3 ? 0x8a5a34 : 0x5f7078, kind: 2 }); near.box(x + (open ? .9 : 0), FY + .3, HZ - 22.9 + (open ? .8 : 0), open ? .15 : 1.6, 4.8, open ? 1.7 : .15, { color: 0x71828a }); near.box(x, FY + 4.4, HZ - 22.7, .9, .4, .1, { color: 0xd8cfae }); }

  // A gantry crane fell across the mouth. One leg still stands.

  K.lattice(new V(BX - 44, FY + 23, HZ - 20), new V(BX - 6, FY + 3, HZ + 6), { w: 3.6, r: .34, color: 0xb08a2a }); K.lattice(new V(BX - 44, FY, HZ - 24), new V(BX - 44, FY + 24, HZ - 20), { w: 3, r: .3, color: 0xb08a2a });
  K.lattice(new V(BX + 6, FY + 1, HZ + 14), new V(BX + 34, FY + 8, HZ - 10), { w: 2.6, r: .28, color: 0xb08a2a }); K.sag(new V(BX - 40, FY + 21, HZ - 18), new V(BX - 12, FY + 1, HZ - 8), .14, .3, 8, { color: 0x2a2826 });

  // The miners' banners still hang on the back wall. The slogans are INVENTED.

  [['NO AIR NO ORE', -58, 0x8c2f26], ['EIGHT HOURS', -24, 0xb9a888], ['WE BREATHE TOO', 12, 0x8c2f26], ['CREW 7 STANDS', 50, 0x3d5a66]].forEach(([t, dx, c], i) => {
    const w = t.length * 1.75 + 3, g = new THREE.PlaneGeometry(w, 6, 18, 4), q = g.attributes.position;
    for (let k = 0; k < q.count; k++) { const u = q.getX(k) / w + .5; q.setXYZ(k, q.getX(k), q.getY(k) - Math.sin(u * Math.PI) * 1.4 - (i % 2 ? u * 2 : 0), .3 * Math.sin(u * 19 + i)); }
    g.computeVertexNormals(); K.add(g, { color: c, glow: .3, at: [HX + dx, FY + 13.4, HZ - 23] });
    K.letters(t, { at: new V(HX + dx, FY + 12.2 - (i % 2 ? 1 : 0), HZ - 22.4), yaw: 0, size: 2, color: i % 2 ? 0x2a2320 : 0xf2e6cc, glow: .4 });
  });
  await K.rest();
  for (let i = 0; i < 40; i++) near.add(new THREE.SphereGeometry(.42, 8, 6, 0, TAU, 0, 1.8), { color: [0xd8a12c, 0xe6e2d8, 0xb8452e][i % 3], gloss: .4, at: [HX + span(-70, 70), FY + .3, HZ + span(-16, 12)] });
  lift(near, n0, .1);

  // Inside, conveyor frames, lockers and a gantry crane lie where they fell.

  for (let i = 0; i < 9; i++) { const x = HX - L / 2 + 14 + i * 18; K.beam(new V(x, Y + .8, HZ - 14), new V(x + 14, Y + 4 + (i % 3), HZ - 12), 5, 1, { color: RUST, kind: 2 }); if (i % 2) K.box(x + 5, Y + .8, HZ - 22, 11, 7, 3, { color: 0x5f7078, kind: 2, glow: .05 }); }
  for (let i = 0; i < 26; i++) near.box(HX - 74 + i * 5.8, Y + .8, HZ + span(-10, 6), 1.6, span(.6, 1.6), 1.2, { color: [0x5f7078, RUST, 0x8d8578][i % 3], yaw: rnd() * 6 });
  for (const x of [HX - 58, HX + 72]) K.pool(x, HZ + 2, 34, .35, WARM);

  // ---------- the blast circle ----------

  // Black rays run out from the point of impact between low stone curbs. The memorial keeps them clear of dust.

  K.drum(BX, at(BX, BZ) - 1.6, BZ, 25, 24, 2, { seg: 48, color: CONCRETE, kind: 2 });
  const tips = [];
  for (let i = 0; i < 26; i++) { const a = i / 26 * 360 + span(-6, 6), r1 = 26 + span(8, 50); if (pt(a, r1)[1] > HZ + W + 6) tips.push([a, r1 + 2.4]) && streak(BX, BZ, a * D, 24.6, r1, span(1, 2.8)); }
  for (const r of [46, 72]) for (let i = 0; i < 60; i++) { const a = i * 6, [x, z] = pt(a, r); if (z < HZ + W + 10 || i % 10 === 0) continue; K.box(x, at(x, z) - .5, z, r * .1, .95, .9, { color: CONCRETE, yaw: a * D - Math.PI / 2 }); if (r > 50 && i % 5 === 2) { K.box(x, at(x, z) + .55, z, .8, .5, .8, { color: 0xffd9a0, glow: 1.6, kind: 6 }); K.pool(x, z, 20, .4, WARM); } }
  for (let i = 0; i < Math.min(gone, 110); i++) {
    const a = 90 + (rnd() + rnd() - 1) * 85, r = span(30, 128), [x, z] = pt(a, r); if (r > 78 && r < 100) continue;
    const s = span(1, 4.4); K.add(new THREE.BoxGeometry(s, .5, s * span(.5, 1)).rotateX(span(-.6, .6)).rotateZ(span(-.6, .6)).rotateY(rnd() * 6), { color: i % 3 ? 0xa39b8d : IRON, kind: i % 3 ? 5 : 2, at: [x, at(x, z) + span(.2, 1), z] });
  }

  // ---------- flowers under glass ----------

  // A small dome keeps air over the place where the bomb came down.

  { const y = at(BX, BZ) + .4, r = 10;
    K.drum(BX, y, BZ, r + 2.4, r + 1.2, 1.3, { seg: 32, color: BRONZE, kind: 2 });
    K.drum(BX, y + 1.3, BZ, r - .6, r - .8, .5, { seg: 28, color: 0x2b2018 });
    K.glass(BX, BZ, r, { h: .72, ribs: 12, rings: 2, tint: 0xffc98a, glow: .8, y: y + 1.2, fade: [.1, .2] });
    ring(28, (a, i) => K.box(BX + Math.cos(a) * (r + .6), y + 1.4, BZ + Math.sin(a) * (r + .6), .9, .35, .5, { color: 0xffc98a, glow: 1.6, yaw: a - Math.PI / 2 }));
    for (let i = 0; i < 90; i++) {
      const a = i * 2.4, q = Math.sqrt((i + .5) / 90) * (r - 1.6), x = BX + Math.cos(a) * q, z = BZ + Math.sin(a) * q, h = span(.8, 2.6) * (1.25 - q / r * .6), c = [0xe8443a, 0xf4f0e6, 0xf2b233, 0xe8443a, 0xb06ad0][i % 5];
      K.bar(new V(x, y + 1.7, z), new V(x + span(-.2, .2), y + 1.8 + h, z), .06, { color: 0x2f6a34, seg: 3 });
      K.add(new THREE.ConeGeometry(.42, .5, 6).rotateX(Math.PI), { color: c, glow: .55, at: [x, y + 2 + h, z] });
      if (i % 2) K.add(new THREE.ConeGeometry(.5, 1.1, 4), { color: 0x2c7038, glow: .16, at: [x + .3, y + 2.1, z + .2] });
    }
    K.pool(BX, BZ, 40, .8, WARM); }

  // ---------- the wall of names ----------

  // The wall closes the circle on the southwest. Its face leans toward the glass, and light runs along its foot and top.

  const WR = 88, A0 = 84, A1 = 194, TALL = 11, seg = 44;
  for (let i = 0; i < seg; i++) {
    const a = lerp(A0, A1, (i + .5) / seg), [x, z] = pt(a, WR + 1.5), y = at(x, z), l = (A1 - A0) * D * (WR + 3) / seg + .3, yaw = a * D - Math.PI / 2, o = [Math.cos(a * D), Math.sin(a * D)];
    K.box(x, y - 1.5, z, l, TALL + 1.5, 3, { color: BRONZE, gloss: .5, yaw });
    K.box(x + o[0] * 2.2, y - 1.5, z + o[1] * 2.2, l, TALL - 1, 1.6, { color: CONCRETE, kind: 5, yaw });
    K.box(x, y + TALL + .1, z, l, .6, 3.8, { color: CONCRETE, yaw });
    K.box(x - o[0] * 1.95, y + TALL - .25, z - o[1] * 1.95, l, .3, .35, { color: 0xffd9a0, glow: 1.5, kind: 6, yaw });
    K.box(x - o[0] * 3.4, y - .5, z - o[1] * 3.4, l, 1, 1, { color: CONCRETE, yaw });
    K.box(x - o[0] * 2.4, y + .15, z - o[1] * 2.4, l, .3, .5, { color: 0xffd9a0, glow: 2.2, kind: 6, yaw });
    if (i % 2) { const [u, w] = pt(a, WR - 9); K.pool(u, w, 26, .15, WARM); }
  }

  // The names are set in eleven panels, one for each crew, in three ruled columns under a heading. All of them are one
  // texture of two bands, about 45 pixels to the meter. The light passes from crew to crew, and single names answer it.

  const CREWS = ['NIGHT CREW', 'LOADING', 'SHAFT 2', 'SHAFT 5', 'HAULAGE', 'KITCHEN', 'SMELTER', 'CREW 7', 'MEDICS', 'RIGGERS', 'DAY CREW'], TURN = 5;
  let arcs = null;
  {
    const cv = document.createElement('canvas'), W2 = 4096, H2 = 1024, half = H2 / 2; cv.width = W2; cv.height = H2;
    const c = cv.getContext('2d'), PW = Math.floor(W2 / 6), tall = 8.6; let n = 0;
    c.fillStyle = '#000'; c.fillRect(0, 0, W2, H2); c.textBaseline = 'middle';
    for (let i = 0; i < 11; i++) {
      const band = i < 6 ? 0 : 1, x0 = (band ? i - 6 : i) * PW, y0 = band * half;
      c.save(); c.beginPath(); c.rect(x0, y0, PW, half); c.clip();
      c.strokeStyle = '#777'; c.lineWidth = 3; c.strokeRect(x0 + 12, y0 + 8, PW - 24, half - 16); c.fillStyle = '#777'; c.fillRect(x0 + 24, y0 + 72, PW - 48, 3);
      c.fillStyle = '#fff'; c.font = 'bold 46px "Arial Narrow", Arial, sans-serif'; c.fillText(CREWS[i], x0 + 28, y0 + 43, PW * .7);
      c.font = 'bold 40px "Arial Narrow", Arial, sans-serif';
      for (let k = 0; k < 3; k++) for (let r = 0; r < 9; r++) { c.fillText(`${GIVEN[(n * 7 + r) % GIVEN.length]}. ${FAMILY[(n * 37 + k) % FAMILY.length]}`, x0 + 28 + k * (PW - 48) / 3, y0 + 100 + r * 46, (PW - 48) / 3 - 14); n++; }
      c.restore();
    }
    const map = new THREE.CanvasTexture(cv); map.anisotropy = 8;
    const p = [], u = [], w = [], n2 = [], B0 = A0 + 1.6, B1 = A1 - 1.6, S2 = 66;
    for (let i = 0; i < S2; i++) {
      const e = [i / S2, (i + 1) / S2].map(k => { const a = lerp(B0, B1, k), [x, z] = pt(a, WR - .12); return [x, at(...pt(a, WR)) + 1.15, z, k * 11, a * D]; }), pan = Math.floor(i / 6), band = pan < 6 ? 0 : 1;
      const U = k => ((k - (band ? 6 : 0)) * PW) / W2;
      for (const [q, h] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const v = e[q]; p.push(v[0], v[1] + h * tall, v[2]); u.push(U(v[3]), 1 - (band + 1 - h) / 2); w.push(v[3], h); n2.push(-Math.cos(v[4]), 0, -Math.sin(v[4])); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('aW', new THREE.Float32BufferAttribute(w, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n2, 3));
    const names = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uTime: K.light.uTime, uNight: K.light.uNight, map: { value: map } }, side: THREE.DoubleSide,
      vertexShader: 'attribute vec2 aW; varying vec2 vU, vP; void main() { vU = uv; vP = aW; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D map; uniform float uTime, uNight; varying vec2 vU, vP;
        float h1(vec2 p) { return fract(sin(dot(p, vec2(12.9, 78.2))) * 4375.5); }
        void main() {
          float far = smoothstep(.02, .12, fwidth(vP.y)), id = floor(vP.x), turn = mod(uTime / ${TURN}. - vP.x + .5, 11.);
          float lit = smoothstep(0., .5, turn) * (1. - smoothstep(.9, 3.4, turn)), swell = pow(.5 + .5 * sin(vP.x * 1.7 + uTime * .23 + vP.y), 4.);
          vec2 cell = vec2(floor(fract(vP.x) * 3.) + id * 3., floor((1. - vP.y) * 11.)); float own = h1(cell + floor(uTime / 7. + h1(cell) * 9.)), wink = step(.94, own) * pow(sin(3.1416 * fract(uTime / 7. + h1(cell) * 9.)), 2.);
          float ink = texture2D(map, vU).r;
          vec3 warm = vec3(1., .8, .54), wash = vec3(.075, .056, .036) * (.6 + 1.1 * (1. - vP.y) * (1. - vP.y) + .5 * vP.y * vP.y) * (.6 + 4.5 * lit) * mix(.8, 1., uNight);
          gl_FragColor = vec4(wash + warm * ink * (.2 + 1.5 * lit + .14 * swell + .8 * wink) * mix(1., 2.6, far), 1.);
        }`,
    }));
    names.userData.noShadow = true; K.group.add(names);

    // The light of the names falls on the ground in front of them and travels with the wave.

    const q = [], s = []; for (let i = 0; i < 66; i++) for (let j = 0; j < 4; j++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const u = (i + a) / 66, v = (j + b) / 4, [x, z] = pt(lerp(B0, B1, u), WR - 2.6 - v * 24); q.push(x, at(x, z) + .3, z); s.push(u * 11, v); }
    arcs = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(q, 3)).setAttribute('aW', new THREE.Float32BufferAttribute(s, 2)), new THREE.ShaderMaterial({ uniforms: { uTime: K.light.uTime }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
      vertexShader: 'attribute vec2 aW; varying vec2 vP; void main() { vP = aW; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float uTime; varying vec2 vP; void main() { float turn = mod(uTime / ${TURN}. - vP.x + .5, 11.), lit = smoothstep(0., .6, turn) * (1. - smoothstep(.8, 3.4, turn)); gl_FragColor = vec4(vec3(1., .74, .44) * .55 * lit * (1. - vP.y) * (1. - vP.y) * smoothstep(0., .4, vP.x) * smoothstep(11., 10.6, vP.x), 1.); }` }));
    arcs.userData.noShadow = true; arcs.renderOrder = 2; K.group.add(arcs);
  }

  // A helmet for every crew stands on the ledge at the foot of the wall.

  for (let i = 0; i < 62; i++) { const [x, z] = pt(lerp(A0 + 2, A1 - 2, i / 61), WR - 1.9), y = at(x, z) + .55; near.add(new THREE.SphereGeometry(.5, 9, 7), { color: [0xd8a12c, 0xe6e2d8, 0xb8452e][i % 3], gloss: .5, at: [x, y + .42, z] }); near.add(new THREE.SphereGeometry(.4, 8, 5), { color: 0x101418, gloss: .9, at: [x + (BX - x) / WR * .2, y + .42, z + (BZ - z) / WR * .2] }); }

  // Behind the wall eleven blades of light climb toward the stars, one for each crew inside. Each rises to full in its
  // crew's turn.

  const blades = [];
  for (let i = 0; i < 11; i++) {
    const a = lerp(A0 + 8, A1 - 6, i / 10), [x, z] = pt(a, WR + 15), y = at(x, z), h = 16 + 44 * (i / 10) ** 1.5, yaw = a * D - Math.PI / 2, o = [Math.cos(a * D), Math.sin(a * D)];
    K.add(new THREE.CylinderGeometry(.5, 1.7, h, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 2.1).translate(0, h / 2, 0).rotateY(-yaw), { color: 0x9b958a, kind: 2, gloss: .4, at: [x, y - 1, z] });
blades.push([new V(x - o[0] * 2.75, y + 1, z - o[1] * 2.75), new V(x - o[0] * 1.05, y + h - 1.4, z - o[1] * 1.05)]);
    K.pool(x, z, 24, .2, WARM);
  }

  const edge = K.part(S => blades.forEach(([p, q]) => S.beam(p, q, .7, .4, { color: 0xffe6c4, glow: 1 })));
  edge.material = K.lit(new THREE.MeshStandardMaterial({ vertexColors: true }), { look: true, key: 'depot blades', emit: `
    vec2 q = vWP.xz - vec2(${BX.toFixed(1)}, ${BZ.toFixed(1)}); float a = atan(q.y, q.x) / ${D.toFixed(8)}; if (a < 0.) a += 360.;
    float id = floor((a - ${(A0 + 8).toFixed(1)}) / ${((A1 - A0 - 14) / 10).toFixed(3)} + .5), turn = mod(uTime / ${TURN}. - id, 11.), h = (vWP.y - ${at(BX, BZ).toFixed(1)}) / (16. + 44. * pow(max(id, 0.) / 10., 1.5));
    float rise = smoothstep(h - .06, h, turn * 1.1) * (1. - smoothstep(1.4, 3.6, turn));
    totalEmissiveRadiance *= .45 + 1.9 * rise + .8 * rise * smoothstep(.12, 0., abs(h - turn * 1.1));` });

  // ---------- the path, the stop and the fence ----------

  // Visitors come from the line on the west and pass between the hall and the end of the wall.

  const S = [X - 322, Z + 26], path = [S, [X - 190, Z + 20], [X - 104, Z + 4], pt(206, 60), pt(206, 27)];
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i], [bx, bz] = path[i + 1], l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / 9);
    for (let j = 0; j < n; j++) {
      const q = k => [lerp(ax, bx, k), lerp(az, bz, k)], [x0, z0] = q(j / n), [x1, z1] = q((j + .93) / n);
      K.beam(P(x0, .1, z0), P(x1, .1, z1), 7, .5, { color: 0x6f6a61, kind: 2 });
      if (j % 3 === 1) { const s = [-(bz - az) / l * 5, (bx - ax) / l * 5]; for (const k of [-1, 1]) { const x = x0 + s[0] * k, z = z0 + s[1] * k; K.box(x, at(x, z) - .4, z, .6, 1.8, .6, { color: BRONZE }); K.box(x, at(x, z) + 1.5, z, .7, .35, .7, { color: 0xffd9a0, glow: 2 }); } K.pool(x0, z0, 24, .6, WARM); }
    }
  }
  { const [x, z] = S, y = at(x, z);
    K.dome(x + 6, z, 15, { type: 'hex', yaw: 0, collar: 5, win: .9, ring: 1.2, color: 0xb9b2a5 });
    K.lock(x - 11, z, face(-1, 0), { s: 1.4 }); K.lock(x + 22, z, face(1, 0), { s: 1.2 });
    K.letters('PROSPERITY', { at: new V(x + 6, y + 15.4, z), yaw: -.5, size: 2.4, mode: 'lit', color: 0xffe0b0, glow: 1.8 });
    K.bar(new V(x + 6, y + 9, z), new V(x + 6, y + 13.6, z), .3);
    K.pool(x, z, 50, .9, WARM); }

  const line = [[-150, -106], [-40, -124], [96, -112], [150, -62], [146, 40], [118, 112], [44, 166], [-56, 160], [-134, 104], [-152, 40]].map(([x, z]) => [X + x, Z + z]);
  line.forEach(([ax, az], c) => {
    if (c === 9) return;
    const [bx, bz] = line[(c + 1) % line.length], n = Math.round(Math.hypot(bx - ax, bz - az) / 9);
    for (let i = 0; i < n; i++) {
      const q = k => [lerp(ax, bx, k), lerp(az, bz, k)], [x, z] = q(i / n), [u, w] = q((i + 1) / n);
      K.box(x, at(x, z) - .5, z, .5, 3.6, .5, { color: BRONZE });
      for (const h of [2.7, 1.4]) K.sag(P(x, h, z), P(u, h, w), .09, .07, 3, { color: 0x8d857a, px: .7, gone: 1500 });
    }
  });

  await K.rest();

  // ---------- the old depot yard ----------

  // Two silos stand north of the hall and a third lies across the spur, with its string of ore cars.

  for (let i = 0; i < 2; i++) { const x = X + 116 - i * 34, z = Z - 146, y = at(x, z); K.drum(x, y - 1, z, 14, 14, 34, { color: 0x98907f, kind: 5, seg: 20 }); K.drum(x, y + 33, z, 14.4, 5, 7, { color: IRON, kind: 2, seg: 20 }); for (const h of [8, 17, 26]) K.drum(x, y + h, z, 14.5, 14.5, 1, { color: RUST, seg: 20 }); }
  K.lattice(P(X + 116, 40, Z - 146), P(X + 48, 32, Z - 84), { w: 3.4, r: .3, color: RUST });
  { const a = P(X - 34, 11, Z - 152), b = P(X + 8, 9, Z - 132); K.bar(a, b, 13, { color: 0x857d6f, kind: 5, seg: 18, open: false }); K.bar(b, b.clone().add(b.clone().sub(a).normalize().multiplyScalar(6)), 13.2, { r1: 6, color: IRON, seg: 18, open: false }); }
  for (const k of [-2.2, 2.2]) for (let i = 0; i < 16; i++) K.beam(P(X - 210 + i * 14, .5, Z - 170 + i * 2 + k), P(X - 197 + i * 14, .5, Z - 168.3 + i * 2 + k), .5, .7, { color: RUST });
  for (let i = 0; i < 6; i++) { const x = X - 196 + i * 21, z = Z - 168 + i * 3, y = at(x, z), tip = i === 4 ? .9 : 0; K.add(new THREE.CylinderGeometry(6.6, 4.4, 6, 4, 1).rotateY(Math.PI / 4).scale(1.6, 1, .8).translate(0, 5, 0).rotateX(tip).rotateY(-.14), { color: i % 2 ? RUST : 0x6a625a, kind: 2, at: [x, y, z] }); K.box(x, y + .6, z, 13, 1.4, 5, { color: SCORCH, yaw: .14 }); }
  for (const [dx, dz, r, h] of [[196, -110, 30, 13], [232, -84, 22, 9], [-236, -118, 26, 10]]) K.add(new THREE.ConeGeometry(r, h, 14, 3), { color: 0x4f4b46, kind: 3, gloss: 0, at: [X + dx, at(X + dx, Z + dz) + h / 2 - 1, Z + dz] });
  for (const [dx, dz, w, d] of [[-216, -56, 44, 26], [-250, 90, 30, 22]]) { const x = X + dx, z = Z + dz, y = at(x, z); K.box(x, y - 1, z, w, 1.8, d, { color: 0x5f5a53, kind: 2, yaw: .2 }); for (let i = 0; i < 6; i++) K.bar(P(x - w * .35 + i * w * .14, 0, z + (i % 2 ? 1 : -1) * d * .3), P(x - w * .35 + i * w * .14 + span(-1, 1), span(2, 6), z + (i % 2 ? 1 : -1) * d * .3), .3, { color: RUST, seg: 4 }); }

  // Steel hoops, ladders and a lamp at the foot of each silo keep them clear of the dark.

  for (let i = 0; i < 2; i++) { const x = X + 116 - i * 34, z = Z - 146, y = at(x, z), f = [x - 6, z + 14.6];
    for (const h of [33, 16]) K.add(new THREE.TorusGeometry(14.7, .16, 4, 40).rotateX(Math.PI / 2), { color: 0xa9c8ff, kind: 6, glow: .7, at: [x, y + h, z] });
    for (const e of [-.6, .6]) near.bar(new V(f[0] + e, y, f[1]), new V(f[0] + e, y + 35, f[1]), .12, { color: 0x9a9184, seg: 4 }); for (let k = 1; k < 30; k++) near.box(f[0], y + k * 1.15, f[1], 1.2, .12, .12, { color: 0x9a9184 });
    K.box(x + 8, y - .5, z + 19, .5, 3, .5, { color: BRONZE }); K.box(x + 8, y + 2.4, z + 19, 1, .5, .8, { color: 0xffd9a0, glow: 2.6 }); K.pool(x + 4, z + 20, 42, .8, WARM); }
  for (const [x, z, r] of [[HX + L / 2 + 16, HZ + 6, 44], [HX + 40, HZ - W - 14, 46], [HX - 30, HZ - W - 14, 46], [HX + 62, HZ + W + 12, 30]]) { K.pool(x, z, r, .38, WARM); K.box(x, at(x, z) - .4, z, .6, 1.6, .6, { color: BRONZE }); K.box(x, at(x, z) + 1.2, z, .9, .4, .9, { color: 0xffd9a0, glow: 2.4 }); }

  // Where a black ray ends, a crew has set down a helmet, a lamp and flowers.

  for (const [a, r] of tips) {
    const [x, z] = pt(a, r), y = at(x, z);
    K.drum(x, y - .4, z, 1.9, 1.7, .8, { seg: 9, color: CONCRETE, kind: 5 });
    near.add(new THREE.SphereGeometry(.55, 11, 8), { color: [0xd8a12c, 0xe6e2d8, 0xb8452e][Math.floor(rnd() * 3)], gloss: .5, at: [x, y + .85, z] }); near.add(new THREE.SphereGeometry(.44, 10, 7), { color: 0x101418, gloss: .9, at: [x + (BX - x) / r * .22, y + .85, z + (BZ - z) / r * .22] });
    K.drum(x + 1, y + .4, z + .5, .26, .22, .7, { seg: 7, color: 0xffb35a, glow: 2.6 }); soft.push({ p: new V(x + 1, y + .9, z + .5), r: 2.6, rgb: [.8, .45, .2], mode: 'flicker', phase: a * 7 });
    for (let k = 0; k < 7; k++) { const b = rnd() * TAU, q = span(.7, 1.5), h = span(.7, 1.5), u = x + Math.cos(b) * q, w = z + Math.sin(b) * q; near.bar(new V(u, y + .3, w), new V(u, y + .4 + h, w), .05, { color: 0x3f7a40, seg: 3 }); near.add(new THREE.ConeGeometry(.3, .4, 6).rotateX(Math.PI), { color: [0xe8443a, 0xf4f0e6, 0xf2b233][k % 3], glow: .5, at: [u, y + .5 + h, w] }); }
  }

  // The open ground belongs to the dead: a helmet on a short stake and a small lamp for each of them, in rows round the
  // point of impact. Two lanes stay free.

  { const M = [], c = [0xe8e6e0, 0xffffff, 0xc2ccd2, 0xe6cf9a, 0xe8e6e0, 0xd8a698, 0xffffff].map(h => new THREE.Color(h));
    for (let k = 0; k < 7; k++) { const r = 80 + k * 6.4, n = Math.round(r * 1.75 / 3.7); for (let i = 0; i <= n; i++) { const a = lerp(-14, 80, i / n); if (Math.abs(a - 18) < 3.4 || Math.abs(a - 52) < 2.6) continue; const [x, z] = pt(a, r + span(-.3, .3)); if (z < HZ + W + 12) continue; M.push(new THREE.Matrix4().makeRotationY(-a * D - Math.PI / 2 + span(-.16, .16)).setPosition(x, at(x, z), z)); } }
    const field = K.copies(S => { S.box(0, -.3, 0, .16, 1.5, .16, { color: 0xb0a894 }); S.add(new THREE.SphereGeometry(.36, 8, 6), { color: 0x9c9a94, gloss: .4, at: [0, 1.42, 0] }); S.box(0, 1.28, .24, .44, .28, .22, { color: 0x0c1014, gloss: .8 }); S.box(0, .1, .55, .22, .3, .22, { color: 0xffdcae, glow: 2 }); }, M, { dist: 1400 });
    M.forEach((_, i) => field.setColorAt(i, c[i * 5 % 7]));
    for (const a of [-4, 12, 30, 44, 60, 74]) for (const r of [86, 108]) { const [x, z] = pt(a, r); K.pool(x, z, 30, .1, WARM); } }

  // Visitors in suits stand along the wall, each with a hand lamp.

  for (let i = 0; i < 13; i++) { const [x, z] = pt(span(A0 + 6, 200), span(46, WR - 7)), y = at(x, z); const c = [HUE.chalk, 0x6f8390, 0xb8452e][i % 3]; for (const e of [-.17, .17]) near.drum(x + e, y - .1, z, .15, .17, .95, { seg: 7, color: c }); near.drum(x, y + .8, z, .3, .36, .7, { seg: 9, color: c }); near.box(x + .3, y + .85, z + .2, .5, .65, .3, { color: IRON, yaw: 2 }); near.add(new THREE.SphereGeometry(.27, 9, 7), { color: 0xd8b070, gloss: .9, glow: .12, at: [x, y + 1.72, z] }); near.box(x - .42, y + .62, z, .3, .4, .3, { color: 0xffd9a0, glow: 3 }); soft.push({ p: new V(x - .42, y + .9, z), r: 3.2, rgb: [1.2, .8, .42], mode: 'flicker', phase: i * 13 }); K.pool(x, z, 12, .5, WARM); }

  // Small lamps stand round the flowers. More visitors walk the path from the stop, with their helmet lamps lit.

  ring(16, a => { const r = 13.6 + rnd() * 2.6, x = BX + Math.cos(a) * r, z = BZ + Math.sin(a) * r, y = at(BX, BZ) + .4; K.drum(x, y, z, .3, .24, .7, { seg: 7, color: 0xffb35a, glow: 2.4 }); soft.push({ p: new V(x, y + .7, z), r: 2.6, rgb: [1.5, .85, .35], mode: 'flicker', phase: a * 31 }); });
  soft.push({ p: new V(BX, at(BX, BZ) + 5, BZ), r: 26, rgb: [.34, .2, .09], mode: 'breathe', period: 9 }, { p: P(BX, 2, HZ + 8), r: 44, rgb: [.2, .12, .055], mode: 'breathe', period: 14 });
  const glow = glows(K, soft), walk = path.map(([x, z]) => P(x, .5, z)), side = k => walk.map(p => p.clone().add(new V(0, 0, k)));
  const arc = Array.from({ length: 17 }, (_, i) => { const [x, z] = pt(lerp(A0 + 4, 206, i / 16), WR - 7); return P(x, .1, z); });
  const visit = train(K, S => figure(S, { suit: 0xc9c3b6, trim: 0x6f8390, lamp: 5 }), [{ pts: side(-1.6), n: 7, v: 1.1, hop: .25 }, { pts: side(1.6), n: 5, v: .9, hop: .25, phase: 30 }, { pts: arc, n: 7, v: .45, hop: .05 }]);

  // Embers of light leave the flowers, turn slowly as they climb and go out over the dome.

  const drift = (() => {
    const n = 150, a = [], b = []; for (let i = 0; i < n; i++) { const q = rnd() * TAU, r = 7.4 * Math.sqrt(rnd()); a.push(BX + Math.cos(q) * r, at(BX, BZ) + 6, BZ + Math.sin(q) * r); b.push(span(15, 26), rnd() * 26, span(.16, .42), rnd() * TAU); }
    const m = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(a, 3)).setAttribute('aE', new THREE.Float32BufferAttribute(b, 4)), new THREE.ShaderMaterial({ uniforms: { uTime: K.light.uTime, uTall: K.light.uTall }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 aE; uniform float uTime, uTall; varying vec3 vC;
        void main() {
          float k = fract(uTime / aE.x + aE.y), h = k * 46., w = aE.w + k * 3.4; vec3 p = position + vec3(cos(w), 0., sin(w)) * (1. + 9. * k * k) + vec3(sin(uTime * .5 + aE.w * 5.) * .8, h, 0.);
          vec4 q = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; float px = aE.z * 3.6 * uTall * projectionMatrix[1][1] * .5 / max(-q.z, 1.); gl_PointSize = clamp(px, 3., 60.);
          vC = mix(vec3(1.5, .95, .5), vec3(1.3, .42, .16), k) * smoothstep(0., .1, k) * pow(max(1. - k, 0.), 1.3) * (.7 + .3 * sin(uTime * 3. + aE.w * 9.)) * clamp(px / 3., .6, 1.) * 1.7;
        }`,
      fragmentShader: 'varying vec3 vC; void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * (pow(max(1. - r, 0.), 2.) * 1.3 + step(r, .3) * .8), 1.); }' }));
    m.frustumCulled = false; m.userData.noShadow = true; m.renderOrder = 7; K.group.add(m); return m;
  })();

  // Dust sifts down from the torn edge now and then.

  const dust = embers(K, Array.from({ length: 70 }, (_, i) => ({ p: arch(mouth + span(-46, 46), span(.45, .62), -1), v: [span(-.2, .2), 0, span(0, .5)], period: 13, phase: (i % 4) * 3.1 + rnd(), life: 5.4, size: .5, rgb: [.5, .4, .28] })));
  return { update(t, dt, cam, d) { visit(t, d < 1200); glow.visible = d < 2500; dust.visible = d < 700; arcs.visible = drift.visible = d < 2000; } };
}
