// Tranquility Home, the oldest domes on the Moon, grown round the Apollo 11 site. A worn glass dome full of pod
// apartments, a crowd of patched plascrete domes against its walls, and the museum's glass gallery over the old
// spacecraft. The museum stands on the east edge, where the low sun passes under the gallery and lights the soil.
// Shapes and shop names are INVENTED. The descent stage follows the real one: 9.4 m from foot to foot.

import { SITES } from '../layout.js';
import { SUN, earthKey } from '../ground.js';

export const site = { ...SITES.tranquility, accent: 0xffd9a0 };

const STAIN = [0xb9b0a0, 0xa9a397, 0x9c9384, 0xc4bcab, 0x938b80], POD = [0x8d877b, 0xa59d8e, 0x7b766d, 0x9a8a74, 0x6d7075], NEON = [0xff4fa0, 0x3ad6ff, 0xffb03a, 0xff3b30, 0x8dff6a];
const LILAC = 0xc79af0, COOL = 0xcfe4ff;

// A tube-lev stop: a deck 6 m up under ribbed arches, open at the end that faces dx, dz. The line meets the deck's end
// at x, z plus 30 m along that direction. All three places of the southwest use it.

export function station(K, x, z, dx, dz, { color = K.HUE.crete, glow = K.HUE.amber } = {}) {
  const { V, HUE, at } = K, L = Math.hypot(dx, dz), u = new V(dx / L, 0, dz / L), s = new V(-u.z, 0, u.x), yaw = K.face(u.x, u.z), y = at(x, z) + 6;
  const p = (f, o, h) => new V(x + u.x * f + s.x * o, y + h, z + u.z * f + s.z * o);
  const bx = (f, o, h, w, t, d, c) => { const q = p(f, o, h); K.box(q.x, q.y, q.z, w, t, d, { yaw, ...c }); };
  bx(0, 0, -1.2, 18, 1.2, 60, { color, kind: 4 });
  for (const f of [-22, 0, 22]) for (const o of [-6, 6]) bx(f, o, -7, 1.6, 6, 3, { color: HUE.iron, kind: 2 });
  for (const o of [-1, 1]) { bx(0, o * 6.2, .1, 4.2, .9, 58, { color, kind: 4 }); bx(0, o * 4.2, 1.12, .3, .12, 57, { color: glow, glow: 2, kind: 6 }); bx(0, o * 8.7, .1, .3, 4.4, 58, { color: HUE.foil, win: 1.1, kind: 2 }); }
  for (let i = 0; i <= 8; i++) {
    const f = -28 + i * 7, a = Array.from({ length: 9 }, (_, k) => p(f, Math.cos(k / 8 * Math.PI) * 9, 4.4 + Math.sin(k / 8 * Math.PI) * 5));
    for (let k = 0; k < 8; k++) K.beam(a[k], a[k + 1], .5, .7, { color: HUE.rib, gloss: .4 });
    if (i % 2 == 0) { bx(f + 3.5, 0, 9, 1, .3, 3, { color: HUE.white, glow: 2.2 }); K.beacon(p(f, 0, 10), glow, { size: .5 }); }
  }
  for (const o of [-1, 1]) for (const k of [.35, .75]) K.beam(p(-28, Math.cos(k * Math.PI / 2) * 9 * o, 4.4 + Math.sin(k * Math.PI / 2) * 5), p(28, Math.cos(k * Math.PI / 2) * 9 * o, 4.4 + Math.sin(k * Math.PI / 2) * 5), .4, .4, { color: HUE.rib });
  K.pool(x, z, 60, .7);
  return { deck: y, end: p(30, 0, 0), back: p(-30, 0, 0) };
}

// One standing person on S, facing yaw as three.js turns it (0 is south). sit folds the legs for a bench or a curb.

export function person({ THREE }, S, x, y, z, yaw, color, { sit = false, h = 1, head = 0xc09a7c } = {}) {
  const c = Math.cos(yaw), s = Math.sin(yaw), up = sit ? .5 : .82, b = (u, v, w, W, H, D, col, o) => S.add(new THREE.BoxGeometry(W * h, H * h, D * h).rotateY(yaw), { gloss: .1, color: col, ...o, at: [x + (u * c + w * s) * h, y + (v + H / 2) * h, z + (w * c - u * s) * h] });
  for (const k of [-1, 1]) { if (sit) b(k * .13, .38, .22, .17, .18, .5, 0x2c2c32); else b(k * .12, 0, k * .1, .17, .84, .2, 0x2c2c32); b(k * .3, up + .08, k * .05, .13, .56, .16, color); }
  b(0, up, 0, .44, .62, .26, color); b(0, up + .68, 0, .22, .27, .24, head);
}

// A crowd that moves, in one draw. The last own figures take their colors without the kit's random numbers. set() stands figure i at a point, facing yaw; s 0 hides it. Call done() after the last.

export function folk(K, n, { dist = 1100, suit = false, own = 0, tones = [0x5a7390, 0xa05a50, 0xd0c8b4, 0x4a4a54, 0xc8963c, 0x6f8a62, 0x8a6a94] } = {}) {
  const { THREE, rnd } = K, m4 = new THREE.Matrix4().makeScale(0, 0, 0);
  const mesh = K.copies(S => {
    const b = (x, y, z, w, h, d, color, o = {}) => S.box(x, y, z, w, h, d, { color, gloss: suit ? .3 : .1, ...o });
    for (const k of [-1, 1]) { b(k * .12, 0, k * .17, .17, .84, .22, suit ? 0xd0d0d0 : 0x5a5a62); b(k * .3, .86, -k * .1, .13, .58, .18, 0xe0e0e0); }
    b(0, .82, 0, .46, .64, .28, 0xffffff);
    if (suit) { b(0, .95, -.26, .38, .55, .26, 0x8a8a8a); S.add(new THREE.IcosahedronGeometry(.25, 1), { color: 0xffffff, gloss: .6, at: [0, 1.68, 0] }); b(0, 1.6, .16, .28, .18, .12, 0xffc46a, { glow: .9 }); b(.2, 1.86, .1, .09, .09, .1, 0xffffff, { glow: 5 }); }
    else { b(0, 1.5, 0, .22, .27, .24, 0xffd9bc); b(0, 1.7, -.03, .25, .12, .27, 0x4a3a34); }
  }, Array.from({ length: n }, () => m4), { moving: true, dist }), a = mesh.instanceMatrix.array, c = new THREE.Color();
  for (let i = 0; i < n; i++) { const [p, q] = i < n - own ? [rnd(), rnd()] : [i * .618 % 1, i * .377 % 1]; mesh.setColorAt(i, c.set(tones[p * tones.length | 0]).multiplyScalar(.75 + q * .5)); }
  return {
    mesh, n,
    set(i, x, y, z, yaw, s = 1) { const o = i * 16, p = Math.cos(yaw) * s, q = Math.sin(yaw) * s; a[o] = p; a[o + 2] = -q; a[o + 5] = s; a[o + 8] = q; a[o + 10] = p; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; },
    done() { mesh.instanceMatrix.needsUpdate = true; },
  };
}

export default async function build(K) {
  const { THREE, V, HUE, P, at, rnd, lerp, TAU } = K, [X, Z] = K.center, pick = a => a[rnd() * a.length | 0];
  const DX = X - 110, DZ = Z - 40, DR = 190, DY = at(DX, DZ), MX = X + 345, MZ = Z + 70, MY = at(MX, MZ);
  const near = K.near(1300);
  const lathe = (prof, o, seg = 96, a0 = 0, a = TAU) => { const g = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(...p)), seg, a0, a).toNonIndexed(); g.deleteAttribute('normal'); return K.add(g, o); };

  K.place({
    name: 'Tranquility Home', kicker: 'The oldest domes on the Moon', district: site.district, pri: .5, at: P(X - 20, 60, Z + 40), view: { dist: 860, az: 28, pol: 69 },
    text: [
      'Tranquility Home is the oldest settlement on the Moon and one of its most crowded. It began as an American research station of two domes beside the Apollo 11 site. When mining took hold, Melange and Alpha Prospecting housed their workers here, and the station grew into a town.',
      "Rings of pod blocks fill the big ribbed glass dome, cut by eight streets of shops and hanging signs. The station's first dome still stands in the middle, painted white. Outside, dozens of smaller domes lean against each other, stained with dust and rust and patched with bolted plates. There is always one behind a scaffold.",
      'Most people live in the pods or in the levels below the streets. A pod is a single room where the bed, the toilet and the kitchen fold out of the wall, one at a time. Even so, the rent is high, and residents pay for water by the liter and for the air as well. The streets near the museum are swept for visitors. Farther in, the air smells of the last shift.',
    ],
  });

  // The museum's card looks over the gallery at the crown ring with its film screens, and at the spacecraft under it. On
  // a narrow screen it stands farther back and looks lower, so the spacecraft clears the card.

  K.place({
    name: 'Tranquility Home Museum', kicker: 'Apollo 11 landing site', district: site.district, pri: 2, at: P(MX, 5, MZ), min: 24,
    get look() { return P(MX - 1, innerWidth < innerHeight ? 0 : 21, MZ + 3); }, view: { get dist() { return innerWidth < innerHeight ? 145 : 86; }, az: 104, pol: 67 },
    text: [
      'The museum protects the Apollo 11 landing site, where two men first walked on the Moon in July 1969. A pressurized glass gallery stands on columns in a ring round the site, and tubes of lit stairs climb to a smaller ring above the middle. Nobody is allowed on the ground. For fifty meters round the spacecraft, the soil lies untouched in open vacuum.',
      'Spotlights pick out the descent stage in its crumpled foil. The flag lies in folds where the engine blew it over, bleached almost white. Holographic guides in old spacesuits can tell you who made each boot print, from Neil Armstrong to Janice Hamilton, who came much later. Six screens over the upper walk play the original film all day, scratches included. Families from Earth usually stay about an hour.',
    ],
  });

  // ---------- the main dome: pod blocks in rings, cut by streets ----------

  K.glass(DX, DZ, DR, { h: .42, collar: 15, win: 1.2, ribs: 24, rings: 4, tint: LILAC, glow: 1.3, ribGlow: .3, ribColor: 0xb8b2a8 });
  K.drum(DX, DY - .3, DZ, DR - 1, DR - 1, .9, { seg: 64, color: 0x7d776d, glow: .06, gloss: .2 });
  const F = DY + .6, polar = (r, a) => [DX + Math.cos(a) * r, DZ + Math.sin(a) * r], roof = r => 13 + DR * .42 * Math.sqrt(Math.max(0, 1 - (r / DR) ** 2));
  const GA = 1.25, GR = 92, [GX, GZ] = polar(GR, GA);
  const open = (x, z, m) => {
    const u = x - DX, v = z - DZ, along = u * Math.cos(GA) + v * Math.sin(GA), off = Math.abs(-u * Math.sin(GA) + v * Math.cos(GA));
    return Math.hypot(x - GX, z - GZ) < 25 + m || (along > GR && off < 13 + m);
  };
  const blocks = [];
  for (const [r0, r1, n] of [[48, 66, 14], [76, 98, 20], [110, 132, 26], [144, 162, 34], [170, 185, 44]]) for (let i = 0; i < n; i++) {
    await K.rest();
    const a = (i + .5) / n * TAU, r = (r0 + r1) / 2, [x, z] = polar(r, a), w = TAU * r / n - 3.4 - rnd() * 2, d = r1 - r0 - rnd() * 4;
    const st = a / TAU * 8, street = Math.abs(st - Math.round(st)) * TAU / 8 * r < 5 + w * .25;
    if (open(x, z, w * .5) || (street && r < 165)) continue;
    const yaw = K.face(-Math.cos(a), -Math.sin(a)), h = Math.min(roof(r + d / 2) - 7, lerp(16, 58, rnd() ** 1.3) * (r > 165 ? .8 : 1)), color = pick(POD);
    K.box(x, F - .5, z, w, h, d, { yaw, color, kind: 5, glow: .07 });
    blocks.push([x, z, w, h, d, a]);

    // Pods hang out over the street, no two alike, and a strip of light marks the shop floor.

    const f = [-Math.cos(a), -Math.sin(a)], s = [-f[1], f[0]], q = (fw, o) => [x + f[0] * fw + s[0] * o, z + f[1] * fw + s[1] * o];
    for (let k = 0, m = 3 + h / 6 | 0; k < m; k++) {
      const pw = 3 + rnd() * 3, o = (rnd() - .5) * (w - pw), [px, pz] = q(d / 2 + .6, o), y = F + 5 + rnd() * (h - 9);
      K.box(px, y, pz, pw, 2.7, 2.6 + rnd() * 1.4, { yaw, color: pick(POD), kind: 2, gloss: .3, glow: .14 }); K.box(px, y + 2.7, pz, pw + .3, .18, 3.4, { yaw, color: 0x3c3a38 }); near.box(px, y - .25, pz, pw * .7, .25, 2, { yaw, color: rnd() < .5 ? HUE.amber : COOL, glow: 1.1 });
      if (rnd() < .7) { const [gx, gz] = q(d / 2 + 2.3, o); K.box(gx, y + .7, gz, pw * .6, 1.1, .8, { yaw, color: rnd() < .75 ? HUE.amber : COOL, glow: .7 + rnd() }); }
    }
    { const [gx, gz] = q(d / 2 + .15, 0); K.box(gx, F + 2.6, gz, w * .8, .5, .4, { yaw, color: rnd() < .5 ? pick(NEON) : HUE.amber, glow: 1.6 }); }
    for (let k = 0; k < 3; k++) { const [px, pz] = q((rnd() - .5) * d * .7, (rnd() - .5) * w * .7); K.box(px, F + h - .7, pz, 2 + rnd() * 4, 1.6 + rnd() * 3, 2 + rnd() * 3, { yaw, color: pick(POD), kind: 2 }); }
  }

  // Lit floor lines, walkways and cables between the blocks. The windows and signs are one mesh with its own motion.

  const wins = windows(K);
  blocks.forEach(([x, z, w, h, d, a], bi) => {
    const f = [-Math.cos(a), -Math.sin(a)], s = [-f[1], f[0]], yaw = K.face(...f), q = (fw, o, u) => new V(x + f[0] * fw + s[0] * o, F + u, z + f[1] * fw + s[1] * o);
    for (let u = 6.2; u < h - 2; u += 6.4) { const e = q(d / 2 + .1, 0, u); K.box(e.x, e.y, e.z, w + .3, .22, .5, { yaw, color: bi % 5 ? 0xffc48a : 0xb7a4ff, glow: .55 }); const g = q(d / 2 + .55, 0, u - .2); near.box(g.x, g.y, g.z, w, .14, 1.1, { yaw, color: 0x4a4744 }); near.box(g.x - s[0] * 0 + f[0] * .5, g.y + .9, g.z + f[1] * .5, w, .06, .06, { yaw, color: 0x8a8478 }); }
    for (const [c, n, wide] of [[[...f], s, w], [[-f[0], -f[1]], s, w], [s, f, d], [[-s[0], -s[1]], f, d]]) { const out = (c === s || (c[0] === -s[0] && c[1] === -s[1]) ? w : d) / 2 + .06, m = Math.floor((wide - 1.2) / 2.5); for (let i = 0; i < m; i++) for (let u = 3.6; u < h - 2; u += 3.2) if (rnd() < .82) wins.add(new V(x + c[0] * out + n[0] * (i - (m - 1) / 2) * 2.5, F + u, z + c[1] * out + n[1] * (i - (m - 1) / 2) * 2.5), n, .62 + rnd() * .2, .55, rnd()); }
    const c = blocks[bi + 1]; if (c && bi % 2) { const e = Math.hypot(c[0] - x, c[1] - z), u = Math.min(h, c[3]) * (.4 + rnd() * .4); if (e < 40) { const A = new V(x, F + u, z), B = new V(c[0], F + u, c[1]); K.beam(A, B, 2, .4, { color: 0x6d675d, kind: 2, glow: .06 }); for (const k of [-1, 1]) near.beam(A.clone().add(new V(f[0] * k, 1, f[1] * k)), B.clone().add(new V(f[0] * k, 1, f[1] * k)), .1, .1, { color: HUE.amber, glow: .7 }); } }
    if (rnd() < .6) near.sag(q(d / 2, w * .3, h * .8), q(d / 2 + 14, w * (rnd() - .5), h * .5 + 4), .06, .1, 6, { color: 0x2a2826 });
    for (let k = 0; k < 3; k++) { const e = q(d / 2 + .5, (rnd() - .5) * w * .8, 4 + rnd() * h * .7); near.box(e.x, e.y, e.z, 1.1, .8, .8, { yaw, color: 0xa39d90, kind: 2 }); near.bar(new V(e.x, F, e.z), e, .07, { color: 0x6a5a4a, seg: 4 }); }
    if (rnd() < .4) { const o = w * .36 * (rnd() < .5 ? 1 : -1), hh = Math.min(h * .4, 14), c0 = q(d / 2 + 1.7, o, h * .3 + hh / 2), col = pick(NEON); wins.sign(c0, f, 1, hh / 2, col, rnd()); wins.sign(c0, [-f[0], -f[1]], 1, hh / 2, col, rnd()); const b = q(d / 2 + .8, o, h * .3 + hh * .8); near.box(b.x, b.y, b.z, .15, .15, 2, { yaw, color: HUE.iron }); }
    if (rnd() < .5) { const e = q(d / 2 + 1.2, (rnd() - .5) * w * .4, 2.9); near.beam(e.clone().add(new V(-s[0] * 2, 0, -s[1] * 2)), e.clone().add(new V(s[0] * 2, 0, s[1] * 2)), 1.9, .12, { color: pick([0xa83a30, 0x2f6a74, 0xc09040, 0x5a4a80]), glow: .15 }); const k = q(d / 2 + 1.2, (rnd() - .5) * w * .5, 0); near.box(k.x, k.y, k.z, 2.6, 1, 1, { yaw, color: pick(POD) }); near.box(k.x, k.y + 1, k.z, 2.3, .35, .8, { yaw, color: pick([0xc84a30, 0x5a9a4a, 0xd8a84a]), glow: .1 }); }
  });

  await K.rest();

  // The first dome of the old station stands at the middle, kept white.

  K.dome(DX, DZ, 27, { type: 'geo', h: .72, color: HUE.crete, collar: 4, locks: 4, ring: 2.2, ringColor: COOL, win: .8, y: F - .3, yaw: .2 });
  K.bar(new V(DX, F + 21, DZ), new V(DX, F + 40, DZ), .25, { color: HUE.foil, px: 1 }); K.beacon(new V(DX, F + 40.5, DZ), HUE.ruby, { size: 1, mode: 'pulse', rate: .4 });
  for (let i = 0; i < 8; i++) for (const r of [38, 71, 104, 138, 166]) { const [x, z] = polar(r, i / 8 * TAU); K.pool(x, z, 30, .6, i % 2 ? [1, .72, .45] : [.9, .6, 1]); near.bar(new V(x, F, z), new V(x, F + 5, z), .12, { color: HUE.iron }); near.box(x, F + 5, z, 1.3, .3, 1.3, { color: HUE.white, glow: 2.4 }); }

  // ---------- the grave: bare ground under a small dome, where a street has to go round it ----------

  K.drum(GX, F - .4, GZ, 9.4, 9, .9, { seg: 8, color: 0x6a655d, kind: 2, gloss: .4 });
  K.drum(GX, F + .5, GZ, 7, 7, .75, { seg: 8, color: 0xb9b0a0, kind: 4 });
  K.drum(GX, F + 1.2, GZ, 6.4, 6.4, .2, { seg: 32, color: 0x6e6a62, glow: .08, gloss: 0 });
  K.glass(GX, GZ, 6.6, { h: .62, ribs: 8, rings: 1, collar: .5, y: F + 1.1, win: 0, tint: 0xfff0d8, glow: .5, ribGlow: .5, ribColor: 0x8d8778 });
  {
    const y = F + 1.4, fx = -Math.cos(GA), fz = -Math.sin(GA), g = (f, o, h = 0) => new V(GX - fx * f + fz * o, y + h, GZ - fz * f - fx * o), yaw = K.face(-fx, -fz);
    for (let i = 0; i < 46; i++) { const p = g((rnd() - .5) * 4.4, (rnd() - .5) * 1.9), r = .22 + rnd() * .22, e = 1 - Math.hypot((p.x - GX) / 3, (p.z - GZ) / 3); near.add(new THREE.IcosahedronGeometry(r, 0), { color: rnd() < .5 ? 0xb0aa9e : 0x8a857b, glow: .14, gloss: 0, at: [p.x, p.y + Math.max(0, e) * .5, p.z] }); }
    const head = g(-2.9, 0); near.box(head.x, head.y - .2, head.z, .9, 1.7, .12, { yaw, color: HUE.foil, gloss: .8 });
    near.add(new THREE.SphereGeometry(.42, 16, 12), { color: HUE.chalk, gloss: .5, at: [head.x, head.y + 1.8, head.z] });
    const vis = g(-2.62, 0, 1.8); near.add(new THREE.SphereGeometry(.32, 14, 10), { color: 0xc8963a, gloss: 1, glow: .25, at: [vis.x, vis.y, vis.z] });
    for (let i = 0; i < 14; i++) { const p = g(1 + (i % 7) * .55, 3 + (i % 2) * .4 - i * .05); near.box(p.x, p.y, p.z, .28, .11, .6, { yaw: yaw + .2, color: 0x4c4a47, gloss: 0 }); }
    K.pool(GX, GZ, 40, .4, [1, .9, .72]);
    for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU, x = GX + Math.cos(a) * 11.5, z = GZ + Math.sin(a) * 11.5; near.bar(new V(x, F, z), new V(x, F + 1.1, z), .09, { color: 0xb8954a, gloss: .8 }); const b = a + TAU / 8; near.bar(new V(x, F + 1, z), new V(GX + Math.cos(b) * 11.5, F + 1, GZ + Math.sin(b) * 11.5), .06, { color: 0xb8954a, gloss: .8 }); near.box(x, F + .02, z, .5, .3, .5, { color: HUE.white, glow: 2 }); }
    const [sx, sz] = polar(GR - 24, GA), fyaw = K.face(Math.cos(GA), Math.sin(GA));
    K.letters('NIPPON NOODLE', { at: new V(sx, F + 7, sz), yaw: fyaw, size: 1.6, color: NEON[0], mode: 'lit', glow: 1.3, back: 0x16141a });
    for (const [t, k, c, h] of [['O2 REFILLS', -1, NEON[1], 7], ['PAWN', 1, NEON[2], 9], ['CLEAN AIR LOUNGE', 1, NEON[4], 14], ['PODS BY THE HOUR', -1, NEON[3], 13]]) {
      const a = GA + k * (h > 10 ? .3 : .27), [x, z] = polar(h > 10 ? 107 : 121, a);
      K.letters(t, { at: new V(x, F + h, z), yaw: K.face(GX - x + Math.cos(GA) * 45, GZ - z + Math.sin(GA) * 45), size: 1.5, color: c, mode: 'lit', glow: 1.3, back: 0x17171c });
      K.bar(new V(x, F, z), new V(x, F + h - 1, z), .25, { color: HUE.iron });
    }
  }
  K.place({
    name: 'Grave of the First Lunar Death', kicker: 'Preserved ground', district: site.district, at: P(GX, 6, GZ), look: new V(GX - 2, F + 5, GZ - 7), min: 40, view: { dist: 44, az: 14, pol: 74 }, pri: 2,
    text: [
      'This small glass dome in the middle of a shopping street covers the grave of the first man to die on the Moon. He was buried in open ground, long before there was a street, and the town later grew round him. Under the glass are a low mound of stones, a line of boot prints and a gold headstone with a helmet on top. The crowd splits in two to get past.',
      'Tranquility Home keeps other patches of bare ground under transplas nearby. One marks the first foundations, and another holds the old helium-3 test diggings between two shops. Office crews eat their noodles on the benches by the rail. On the anniversary of the death, someone leaves a full oxygen bottle beside the headstone.',
    ],
  });
  // The street round the grave: drain lines, lamp posts, benches with people at lunch, stalls and a tea cart, and a full
  // oxygen bottle by the headstone.

  {
    const q = (r, a, h = 0) => new V(GX + Math.cos(a) * r, F + h, GZ + Math.sin(a) * r), front = GA;
    for (const r of [10.4, 14, 19]) for (let i = 0; i < 40; i++) near.beam(q(r, i / 40 * TAU, .04), q(r, (i + 1) / 40 * TAU, .04), r === 14 ? .4 : .14, .06, { color: r === 14 ? 0x2c2b2a : 0x4f4b45 });
    for (let i = 0; i < 24; i++) near.beam(q(10.4, i / 24 * TAU, .04), q(27, i / 24 * TAU, .04), .1, .05, { color: 0x4f4b45 });
    for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU, l = q(16.6, a); near.bar(l, l.clone().add(new V(0, 4.6, 0)), .1, { color: 0x3a3836 }); near.drum(l.x, l.y + 4.3, l.z, .3, .45, .6, { seg: 8, color: 0xffd9a0, glow: 2.2 }).drum(l.x, l.y + 4.9, l.z, .55, .1, .25, { seg: 8, color: 0x3a3836 }).drum(l.x, l.y, l.z, .3, .2, .5, { seg: 8, color: 0x3a3836 }); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .2, c = q(12.4, a), yaw = K.face(Math.cos(a), Math.sin(a)); near.box(c.x, c.y + .42, c.z, 2.6, .12, .6, { yaw, color: 0x9a7a54 }); for (const k of [-1, 1]) near.box(c.x + Math.cos(yaw) * k, c.y, c.z + Math.sin(yaw) * k, .14, .42, .5, { yaw, color: 0x3a3836 }); for (const k of [-.7, .6]) if (rnd() < .75) { person(K, near, c.x + Math.cos(yaw) * k, c.y + .06, c.z + Math.sin(yaw) * k, -yaw, pick([0x3a5a7c, 0x8a4a44, 0xb8b0a0, 0x6a6a74, 0xc8983c]), { sit: true }); if (rnd() < .5) near.box(c.x + Math.cos(yaw) * k + Math.cos(a) * .4, c.y + .75, c.z + Math.sin(yaw) * k + Math.sin(a) * .4, .3, .12, .22, { yaw, color: 0xe8e0cc }); } }
    for (let i = 0; i < 10; i++) {
      const a = front + (i + .5) / 10 * TAU, c = q(20.8, a), yaw = K.face(-Math.cos(a), -Math.sin(a)), tint = pick([0xb83a30, 0x2f6a74, 0xc8953a, 0x6a4a90]), b = (o, d, h, w, H, D, col) => { const s = [Math.cos(yaw), Math.sin(yaw)], f = [-s[1], s[0]]; near.box(c.x + s[0] * o + f[0] * d, c.y + h, c.z + s[1] * o + f[1] * d, w, H, D, { yaw, ...col }); };
      if (Math.abs(i - 4.5) < 1 || rnd() < .15) continue;
      b(0, 0, 0, 3.2, 1, 1.3, { color: 0x6a5f52, kind: 2 }); b(0, 0, 1, 3.4, .1, 1.5, { color: 0xb8a88c }); for (const o of [-1.6, 1.6]) b(o, -.7, 0, .1, 2.7, .1, { color: 0x3a3836 });
      for (let k = 0; k < 5; k++) b(-1.36 + k * .68, .1, 2.65, .68, .1, 2.2, { color: k % 2 ? 0xd8cfba : tint, glow: .12 }); b(0, .1, 2.45, 3, .08, .12, { color: 0xffd9a0, glow: 2.4 }); b(0, -.8, 1.3, 2.8, .9, .1, { color: tint, glow: .9 });
      for (let k = 0; k < 6; k++) b(-1.3 + k * .5, .1, 1.1, .32, .22 + rnd() * .2, .4, { color: pick([0xd86a3a, 0x8ab04a, 0xe8d8b0, 0x5a8ab0]), glow: .1 }); person(K, near, c.x + Math.cos(a) * 1.1, c.y, c.z + Math.sin(a) * 1.1, Math.PI - yaw + Math.PI, 0xd8d0c0);
    }
    { const c = q(16, front + 2.6); near.box(c.x, c.y + .5, c.z, 1.8, .9, .9, { color: 0xa83228, gloss: .5 }).drum(c.x - .4, c.y + 1.4, c.z, .3, .26, .7, { seg: 9, color: 0xc8a04a, gloss: .9 }).drum(c.x, c.y + 2.6, c.z, 1.5, .05, .5, { seg: 10, color: 0xe8dcc0, glow: .3 }); near.bar(new V(c.x + .5, c.y + 1.4, c.z), new V(c.x, c.y + 2.7, c.z), .04, { color: 0x3a3836 }); for (const k of [-.6, .6]) near.add(new THREE.TorusGeometry(.34, .06, 5, 12), { color: 0x222, at: [c.x + k, c.y + .36, c.z + .5] }); person(K, near, c.x + 1.4, c.y, c.z, 1, 0xe8e0d0); }
    const o2 = q(2.3, front + 2.6, 1.5); near.drum(o2.x, o2.y, o2.z, .17, .17, .8, { seg: 10, color: 0x2f8ac0, gloss: .8, glow: .25 }).drum(o2.x, o2.y + .8, o2.z, .16, .06, .14, { seg: 10, color: 0xd0d0d0, gloss: .8 });
  }

  // The crowd: two streams that part round the grave, walkers along the eight streets, and visitors in the museum's gallery.

  const PART = 64, STREET = 130, GUESTS = 60, EXTRA = 220, crowd = folk(K, PART + STREET + GUESTS + EXTRA, { dist: 1300, own: EXTRA });
  const gait = Array.from({ length: PART + STREET + GUESTS }, (_, i) => i < PART ? [i % 2 ? 1 : -1, rnd(), .8 + rnd() * .5, 12.2 + rnd() * 5.2] : i < PART + STREET ? [(i % 8) / 8 * TAU, rnd(), (rnd() < .5 ? -1 : 1) * (.8 + rnd() * .5), (rnd() - .5) * 6] : [rnd() * TAU, (rnd() < .5 ? -1 : 1) * (rnd() < .3 ? 0 : .3 + rnd() * .5), 57.8 + rnd() * 3, 0]);
  for (let i = 0; i < EXTRA; i++) gait.push(i % 4 ? [i * 2.39996, 0, 57.8 + i % 5 * .3, 0] : [i * 2.39996, (i % 8 ? 1 : -1) * (.3 + i % 7 * .07), 60 + i % 9 * .6, 0]);

  // ---------- the crowd of small domes, each grown against the ones before it ----------

  const kids = [{ x: DX, z: DZ, r: DR * 1.02 }], sizes = [74, 68, 58, 62, 50, 54, 46, 40, 48, 36, 44, 34, 38, 30, 42, 28, 32, 26, 36, 24, 30, 22, 27, 20, 33, 18, 24, 21, 17, 26, 16, 22, 15, 19, 14, 18, 15, 20, 13, 16];
  for (const r of sizes) {
    let best = null;
    for (let i = 0; i < 90; i++) {
      const p = pick(kids), a = rnd() * TAU, d = p.r + r * .97, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
      if (Math.hypot(x - X, z - Z) + r > 545 || x + r > MX - 108 || (Math.abs(x - X) < 45 + r && z - r < Z - 440)) continue;
      if (Math.abs(x - GX - (z - GZ) * .25) < 20 + r && z > DZ + 150 && r > 30) continue;
      if (kids.some(k => k !== p && Math.hypot(k.x - x, k.z - z) < (k.r + r) * .97)) continue;
      const s = Math.hypot(x - X, z - Z) + rnd() * 150;
      if (!best || s < best.s) best = { x, z, r, s, p };
    }
    if (best) kids.push(best);
  }
  const GLASS = { 4: [0x9dff9a, .9], 9: [0xffb070, 1.1], 14: [0x9dff9a, .8] };
  for (const [i, k] of kids.slice(1).entries()) {
    await K.rest();
    const { x, z, r } = k, g = GLASS[i], y = at(x, z);
    if (g) {
      Object.assign(k, K.glass(x, z, r, { h: .5, collar: 6, win: 1, tint: g[0], glow: g[1], ribs: 12, rings: 2, ribColor: 0xa8a298 }));
      await K.rest();
      K.drum(x, y, z, r - 1, r - 1, .8, { color: 0x34322e });
      if (g[0] === 0x9dff9a) for (let j = -4; j <= 4; j++) { const w = Math.sqrt(Math.max(0, 1 - (j / 4.8) ** 2)) * (r - 5); K.box(x, y + .8, z + j * r / 5, w * 2, 2.4, r / 9, { color: 0x3f7a3c, kind: 3 }); K.box(x, y + 6 + r * .18, z + j * r / 5, w * 1.7, .3, .6, { color: 0xffd0f0, glow: 1.3 }); }
      else for (let j = 0; j < 16; j++) { const a = rnd() * TAU, q = Math.sqrt(rnd()) * (r - 9); K.box(x + Math.cos(a) * q, y + .5, z + Math.sin(a) * q, 5 + rnd() * 6, 5 + rnd() * r * .3 * (1.2 - q / r), 5 + rnd() * 6, { yaw: a, color: pick(POD), win: 1.4 }); }
      continue;
    }
    const type = r < 22 ? (rnd() < .5 ? 'hex' : 'geo') : rnd() < .72 ? 'geo' : 'rib', dead = rnd() < .16;
    const d = Object.assign(k, K.dome(x, z, r, { type, h: type === 'hex' ? .42 : .46 + rnd() * .2, poor: rnd() < .72, color: pick(STAIN), kind: rnd() < .75 ? 5 : 4, collar: 4 + rnd() * 9, win: dead ? .2 : .9 + rnd() * .5, ring: dead ? 0 : 1.6, ringColor: rnd() < .7 ? HUE.amber : COOL, ribColor: 0x97907f }));

    // Five kinds of old dome: 0 ribbed with pipes, 1 paneled and patched, 2 half glazed with lit pod floors, 3 with a
    // lean-to storey, 4 under repair behind a scaffold. on() is a point on the shell at angle a and elevation b.

    const on = (a, b, out = .3) => { const c = Math.cos(b), p = new V(x + Math.cos(a) * r * c, d.top - .3 + d.H * Math.sin(b), z + Math.sin(a) * r * c), n = new V(Math.cos(a) * c / r, Math.sin(b) / d.H, Math.sin(a) * c / r).normalize(); return [p.addScaledVector(n, out), n]; };
    const form = r < 17 ? i % 2 : [2, 3, 1, 2, 4, 3, 0, 2, 3, 1][i % 10], away = Math.atan2(z - DZ, x - DX);
    const patch = (S, a, b, da, db, out, c, n = 3) => { const v = [], P0 = (u, w, o = out) => on(a + (u / n - .5) * da / Math.cos(Math.min(b, 1.2)), b + (w / n - .5) * db, o)[0]; for (let u = 0; u < n; u++) for (let w = 0; w < n; w++) { const A = P0(u, w), B = P0(u + 1, w), C = P0(u + 1, w + 1), E = P0(u, w + 1); for (const q of [A, C, B, A, E, C]) v.push(q.x, q.y, q.z); } S.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3)), c); return P0; };
    const plate = 1 / Math.sqrt(r) * 1.6;

    // Patches follow the shell, with a raised rim and bolts. Rust and dust run down below each vent.

    for (let j = 0, m = form === 1 ? 5 + r / 7 | 0 : 2 + r / 14 | 0; j < m; j++) {
      const a = rnd() * TAU, b = .18 + rnd() * .85, da = plate * (.5 + rnd() * .8), db = plate * (.6 + rnd() * .8), P0 = patch(K, a, b, da, db, .42, { color: pick([0x8a5a3a, 0x6c6e70, 0xc9c2b2, 0x5f5a50, 0xa8863e]), kind: 2, gloss: .3 });
      for (const [u0, w0, u1, w1] of [[0, 0, 3, 0], [3, 0, 3, 3], [3, 3, 0, 3], [0, 3, 0, 0]]) for (let k = 0; k < 3; k++) near.beam(P0(lerp(u0, u1, k / 3), lerp(w0, w1, k / 3)), P0(lerp(u0, u1, (k + 1) / 3), lerp(w0, w1, (k + 1) / 3)), .22, .22, { color: 0x4a4640, gloss: .3 });
    }
    await K.rest();
    for (let j = 0, m = 3 + r / 9 | 0; j < m; j++) {
      const a = rnd() * TAU, b = .5 + rnd() * .55, [v, n] = on(a, b, .3), rust = rnd() < .55 ? 0x6a3a20 : 0x4a453d;
      near.bar(v.clone().addScaledVector(n, -.4), v.clone().addScaledVector(n, .7), .55, { color: 0x3a3a3a, seg: 8, open: false }); patch(near, a, b - .19 - rnd() * .05, .035 + rnd() * .03, .34, .3, { color: rust, gloss: 0, kind: 3 }); patch(near, a + .05, b - .13, .02, .2, .32, { color: rust, gloss: 0, kind: 3 });
    }

    // Portholes in rows, most of them lit, each in a dark ring.

    if (form !== 2) for (const b of r > 30 ? [.2, .42, .66] : r > 20 ? [.24, .5] : [.3]) for (let j = 0, m = Math.cos(b) * r * TAU / 4.6 | 0; j < m; j++) {
      if (rnd() < .3) continue;
      const a = (j + rnd() * .3) / m * TAU, [v, n] = on(a, b, .34); if (form === 4 && Math.abs(Math.atan2(Math.sin(a - away), Math.cos(a - away))) < .55) continue;
      const lit = !dead && rnd() < .72, q = new THREE.Quaternion().setFromUnitVectors(new V(0, 0, 1), n), S = r > 30 && b < .5 ? K : near;
      S.add(new THREE.CircleGeometry(.62, 7).applyQuaternion(q), { color: lit ? (rnd() < .8 ? 0xffc070 : COOL) : 0x1c1c20, glow: lit ? .9 + rnd() : 0, gloss: .6, at: v }); near.add(new THREE.CircleGeometry(.86, 7).applyQuaternion(q), { color: 0x57534b, gloss: .4, at: v.clone().addScaledVector(n, -.05) });
    }

    // Pipes and a ladder climb the shell. Tanks and sector numbers stand at its foot.

    for (let j = 0, m = form === 0 ? 4 : 1; j < m; j++) { const a = rnd() * TAU, bend = (rnd() - .5) * .5, col = pick([0x7a4a30, 0x6c6e70, 0x9a8f7c]); for (let k = 0; k < 7; k++) near.bar(on(a + bend * k / 7, k * .16, .6)[0], on(a + bend * (k + 1) / 7, (k + 1) * .16, .6)[0], .28, { color: col, kind: 2, seg: 6 }); }
    { const a = rnd() * TAU; for (const o of [-.6, .6]) for (let k = 0; k < 8; k++) near.bar(on(a + o / r, k * .15, .8)[0], on(a + o / r, (k + 1) * .15, .8)[0], .06, { color: 0xb08a3c, seg: 3 }); for (let k = 0; k < r * .9; k++) near.bar(on(a - .6 / r, k / (r * .9) * 1.2, .8)[0], on(a + .6 / r, k / (r * .9) * 1.2, .8)[0], .05, { color: 0xb08a3c, seg: 3 }); }
    await K.rest();
    if (r > 19) for (const o of [.35, 2.6]) { const a = away + o; if (kids.every(e => e === k || Math.hypot(e.x - x - Math.cos(a) * (r + 3), e.z - z - Math.sin(a) * (r + 3)) > e.r)) K.letters(`${'ABCDEFGH'[i % 8]}${i + 1}`, { at: new V(x + Math.cos(a) * r * 1.05, y + Math.max(1.4, (d.top - y) * .25), z + Math.sin(a) * r * 1.05), yaw: K.face(Math.cos(a), Math.sin(a)), size: 2.6, color: 0xc89a3a }); }

    await K.rest();

    // Awnings in laundry colors, with washing lines, along the collar.

    for (let j = 0, m = r / 8 | 0; j < m; j++) { const a = away + (rnd() - .5) * 2.6, c = [Math.cos(a), Math.sin(a)], yaw = K.face(...c), e = new V(x + c[0] * (r * 1.04 + 1.3), y + 3.2, z + c[1] * (r * 1.04 + 1.3)); near.box(e.x, e.y, e.z, 4, .16, 2.8, { yaw, color: pick([0xb8463a, 0x3a7a84, 0xc8984a, 0x74589a, 0x6a8a4a]), glow: .14 }); for (const o of [-1.8, 1.8]) near.bar(new V(e.x + Math.cos(yaw) * o + c[0] * 1.2, y, e.z + Math.sin(yaw) * o + c[1] * 1.2), new V(e.x + Math.cos(yaw) * o + c[0] * 1.2, y + 3.2, e.z + Math.sin(yaw) * o + c[1] * 1.2), .07, { color: 0x3a3836, seg: 4 }); near.box(e.x - c[0], y + 2.8, e.z - c[1], 2.6, .2, .2, { yaw, color: HUE.amber, glow: 1.8 }); }

    if (form === 2) {

      // Pod floors behind glass on the side that faces out: lit rooms between slabs and posts.

      const arc = 2.1, rows = Math.max(3, d.H * .8 / 3.4 | 0), cols = arc * r / 3 | 0, top = 1.02;
      await K.rest();
      for (let v = 0; v < rows; v++) { const b0 = .06 + (v + .12) / rows * top, b1 = .06 + (v + .88) / rows * top; for (let u = 0; u < cols; u++) { const a0 = away + ((u + .08) / cols - .5) * arc, a1 = away + ((u + .92) / cols - .5) * arc, A = on(a0, b0, .28)[0], B = on(a1, b0, .28)[0], C = on(a1, b1, .28)[0], E = on(a0, b1, .28)[0], l = rnd(), g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([A, C, B, A, E, C].flatMap(q => [q.x, q.y, q.z]), 3)); K.add(g, { color: l < .22 ? 0x23232a : l < .8 ? pick([0xffb870, 0xffd09a, 0xff9a5a]) : COOL, glow: l < .22 ? 0 : dead ? .1 : .35 + rnd() * .75, gloss: .8 }); if (l > .5) { const s = A.clone().lerp(B, .3 + rnd() * .4); near.beam(s, s.clone().lerp(E.clone().lerp(C, .5), .55), .7, .3, { color: 0x2a2422 }); } } for (let u = 0; u < 12; u++) K.beam(on(away + (u / 12 - .5) * arc, b0 - .02, .5)[0], on(away + ((u + 1) / 12 - .5) * arc, b0 - .02, .5)[0], .5, .7, { color: 0x6a655b, kind: 2 }); }
      for (let u = 0; u <= 8; u++) for (let v = 0; v < 6; v++) K.beam(on(away + (u / 8 - .5) * arc, .04 + v / 6 * (top + .06), .55)[0], on(away + (u / 8 - .5) * arc, .04 + (v + 1) / 6 * (top + .06), .55)[0], .55, .6, { color: 0x8d8778, kind: 2 });
    }
    await K.rest();
    if (form === 3) {

      // A lean-to storey of pods stacked against the collar and up the shell, with stairs, tanks and roof gardens.

      for (let v = 0; v < (r > 30 ? 3 : 2); v++) for (let u = 0, m = r * 2.2 / 6 | 0; u < m; u++) {
        if (rnd() < .16 + v * .2) continue;
        const a = away + (u / m - .5) * 2.3, c = [Math.cos(a), Math.sin(a)], R1 = r * 1.03 + 1.4 - v * 1.9, w = 4.6 + rnd() * 1.2, yaw = K.face(...c), e = new V(x + c[0] * R1, y + v * 3.5, z + c[1] * R1);
        K.box(e.x, e.y, e.z, w, 3.4, 6, { yaw, color: pick(STAIN), kind: 5, glow: .03 }); K.box(e.x + c[0] * 3.05, e.y + 1.1, e.z + c[1] * 3.05, w * .55, 1.2, .2, { yaw, color: rnd() < .8 ? 0xffbd78 : COOL, glow: dead ? .1 : .7 + rnd() }); near.box(e.x + c[0] * 3.6, e.y - .1, e.z + c[1] * 3.6, w, .14, 1.3, { yaw, color: 0x4a4640 }); near.box(e.x + c[0] * 4.2, e.y + .8, e.z + c[1] * 4.2, w, .07, .07, { yaw, color: 0xa89a80 });
        const t = rnd(); if (t < .3) K.drum(e.x, e.y + 3.4, e.z, 1.1, 1.1, 1.9, { seg: 10, color: pick([0x8a5a3a, 0x9a9488, 0x5f7a80]), kind: 2 }); else if (t < .6) near.box(e.x + c[0] * 1.5, e.y + 3.4, e.z + c[1] * 1.5, 2.4, .7, 1, { yaw, color: 0x5a8a4a, glow: .12 }); else near.box(e.x, e.y + 3.4, e.z, 1.3, .9, 1.3, { yaw, color: 0x8a857a, kind: 2 });
        for (let q = 0; q < 3; q++) if (rnd() < .5) near.box(e.x + c[0] * 4.2 + Math.cos(yaw) * (q - 1) * 1.1, e.y + .1, e.z + c[1] * 4.2 + Math.sin(yaw) * (q - 1) * 1.1, .7, .7, .05, { yaw, color: pick([0xd8d0c0, 0xb8463a, 0x3a6a9a, 0xd8a84a]), glow: .1 });
      }
    }
    await K.rest();
    if (form === 4) {

      // Bare ribs where the skin is off, warm light inside, and a scaffold with crews and welding sparks.

      patch(K, away, .5, .75, .7, .3, { color: 0xff9a50, glow: .55, kind: 3 }, 5);
      for (let u = 0; u <= 8; u++) K.beam(on(away + (u / 8 - .5) * .84, .16, .6)[0], on(away + (u / 8 - .5) * .84, .84, .6)[0], .4, .5, { color: 0x4a4640 }); for (let v = 0; v <= 5; v++) for (let u = 0; u < 4; u++) K.beam(on(away + (u / 4 - .5) * .84, .16 + v * .136, .6)[0], on(away + ((u + 1) / 4 - .5) * .84, .16 + v * .136, .6)[0], .3, .4, { color: 0x4a4640 });
      for (let u = 0; u < 7; u++) for (let v = 0; v < 6; v++) {
        const a = away + (u - 3) * .13, b = .1 + v * .14, A = on(a, b, 3.4)[0], up = on(a, b + .14, 3.4)[0], side = on(a + .13, b, 3.4)[0]; if (v < 5) near.bar(A, up, .1, { color: 0xb8a060, seg: 4 }); near.bar(on(a, b, .4)[0], A, .08, { color: 0xb8a060, seg: 3 });
        if (u < 6) { near.bar(A, side, .1, { color: 0xb8a060, seg: 4 }); near.beam(on(a, b, 2.4)[0], on(a + .13, b, 2.4)[0], 1.5, .1, { color: 0x8a6a44 }); if (rnd() < .25) near.beam(A, on(a + .13, b + .14, 3.5)[0], .8, .05, { color: 0x4a7a5a, glow: .1 }); if (rnd() < .22) person(K, near, ...on(a + .06, b, 2.4)[0].add(new V(0, .1, 0)).toArray(), rnd() * 6, 0xe08a30, { head: 0xe8e0d0 }); }
      }
      for (let u = 0; u < 5; u++) K.beacon(on(away + (rnd() - .5) * .8, .2 + rnd() * .6, .9)[0], [0xcfe0ff, 0xffd9a0][u % 2], { size: .9, mode: u % 2 ? 'steady' : 'flicker' });
    }
    if (rnd() < .6) { K.drum(x, d.apex - 1.2, z, r * .16, r * .15, r * .1 + 1.2, { seg: 12, color: dead ? HUE.iron : rnd() < .6 ? HUE.amber : LILAC, glow: dead ? 0 : .7 }); K.drum(x, d.apex + r * .1 + .1, z, r * .2, r * .05, r * .06, { seg: 12, color: HUE.iron, kind: 2 }); }
    else { K.drum(x, d.apex - 1, z, r * .1, r * .08, r * .22, { seg: 10, color: HUE.iron, kind: 2 }); }
    if (r > 28 && rnd() < .7) { const [p] = on(rnd() * TAU, 1.1), t = p.clone().add(new V(0, 18 + rnd() * 22, 0)); K.lattice(p, t, { w: 1.6, r: .1 }); K.beacon(t, HUE.ruby, { size: .9, mode: rnd() < .3 ? 'flicker' : 'pulse', rate: .3 + rnd() * .2, phase: rnd() }); }
    for (let j = 0, m = r > 26 ? 4 : 2; j < m; j++) { const a = rnd() * TAU, c = [x + Math.cos(a) * (r + 1), z + Math.sin(a) * (r + 1)]; if (kids.every(o => o === k || Math.hypot(o.x - c[0], o.z - c[1]) > o.r + 3)) K.beacon(new V(c[0] + Math.cos(a) * 1.2, y + 4, c[1] + Math.sin(a) * 1.2), dead ? HUE.red : HUE.amber, { size: .6, mode: rnd() < .3 ? 'flicker' : 'steady', phase: rnd() }); }
    if (r > 40) K.crew(x, z, d, { n: 5 });
    K.pool(x, z, r * 1.5 + 12, dead ? .3 : .75);
  }

  // Inside the large plascrete domes: homes in terraces round the wall, washing lines between them and a market on the floor.

  // Each hall draws only while the camera is in its dome or at its skin.

  const halls = [], MARKET = [];
  let ri = 7; const rin = () => { ri = (ri * 16807) % 2147483647; return ri / 2147483647; }, pin = a => a[rin() * a.length | 0];
  for (const [n, k] of kids.slice(1).entries()) {
    await K.rest();
    const { x, z, r } = k; if (r < 40 || GLASS[n]) continue;
    halls.push([await K.part(async inside => {
    await K.rest();
    const y = Math.max(...[0, 1, 2, 3, 4, 5, 6, 7].map(i => at(x + Math.cos(i * TAU / 8) * r * .5, z + Math.sin(i * TAU / 8) * r * .5)), at(x, z)) + .3, wall = k.top - y;
    const c = (q, a, h) => new V(x + Math.cos(a) * q, y + h, z + Math.sin(a) * q), reach = h => r * Math.sqrt(Math.max(0, 1 - (Math.max(0, h - wall) / k.H) ** 2)) - 2.4;
    inside.drum(x, y - 2, z, r - 1.6, r - 1.6, 2, { seg: 48, color: 0x6f675b, kind: 2, gloss: .15, glow: .1 });
    for (let i = 0; i < 9; i++) inside.drum(x, y + .02 * (i % 2) - .02, z, r * (.62 - i * .06), r * (.62 - i * .06), .05, { seg: 40, color: i % 2 ? 0x4f4a42 : 0x857a68, glow: .1 });

    // The terraces step back under the shell. Every home has a lit front, a balcony and something hung out to dry.

    const tiers = Math.min(6, k.H * .72 / 3.6 | 0);
    for (let v = 0; v < tiers; v++) {
      await K.rest();
      const h = v * 3.6, R = Math.min(reach(h + 3.8), r - 5) - 1.5, m = R * TAU / 6.4 | 0;
      for (let u = 0; u < m; u++) {
        const a = (u + (v % 2) * .3) / m * TAU, yaw = K.face(-Math.cos(a), -Math.sin(a)); if (Math.abs(Math.sin(a * 2 + n)) < .07) continue;
        const p = c(R - 2, a, h), b = (o, w, e, W, H, D, col) => inside.box(p.x - Math.cos(a) * w - Math.sin(a) * o, p.y + e, p.z - Math.sin(a) * w + Math.cos(a) * o, W, H, D, { yaw, ...col });
        b(0, 0, 0, 5.9 + rin() * .5, 3.5, 5, { color: pin(POD), kind: 5, glow: .16 }); b(0, 3, 0, 6.3, .16, 1.5, { color: 0x5a544a, glow: .12 }); b(0, 3.7, .95, 6.2, .07, .07, { color: 0xc8a04a });
        b(-1.4, 2.6, 1, 2.3, 1.5, .14, { color: rin() < .8 ? pin([0xffb566, 0xffc888, 0xff9a4a]) : COOL, glow: rin() < .8 ? .55 + rin() * .7 : .06 }); b(1.5, 2.6, .1, 1.1, 2.3, .14, { color: pin([0x7a3a2c, 0x2f6a74, 0xb08a3c, 0x4a5a3a]), glow: .3 });
        if (rin() < .55) for (let q = 0; q < 4; q++) b(-2 + q * .95, 3.75, .1 + rin() * .2, .7, .85, .05, { color: pin([0xd8d0c0, 0xb8463a, 0x3a6a9a, 0xd8a84a, 0x6f8a62]), glow: .22 });
        if (rin() < .2) b(2.3, 3.2, .2, .8, .8, .7, { color: 0x5a8a4a, glow: .25 }); if (rin() < .3) person(K, inside, p.x - Math.cos(a) * 3.3, p.y + .16, p.z - Math.sin(a) * 3.3, a - Math.PI / 2, pin([0x5a7390, 0xa05a50, 0xd0c8b4, 0xc8963c]));
      }
    }

    // Washing lines and lamps hang across the hall. Stalls under colored awnings stand in rings with lanes between them.

    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU + n, h = 8 + i % 3 * 3, A = c(reach(h) - 8, a, h), B = c(reach(h) - 8, a + 2.2 + rin() * .8, h), s = B.clone().sub(A), yaw = K.face(-s.z, s.x), L = s.length();
      inside.sag(A, B, .05, .05, 8, { color: 0x2a2826 });
      for (let q = 3; q < L / 1.5 - 3; q++) { const t = q * 1.5 / L, e = A.clone().lerp(B, t), y1 = e.y - 4 * .05 * L * t * (1 - t); if (i % 3 === 2 ? q % 4 === 0 : rin() < .7) i % 3 === 2 ? inside.drum(e.x, y1 - .7, e.z, .3, .4, .5, { seg: 7, color: HUE.amber, glow: 2.4 }) : inside.box(e.x, y1 - 1.3, e.z, 1, 1 + rin() * .4, .05, { yaw, color: pin([0xd8d0c0, 0xb8463a, 0x3a6a9a, 0xd8a84a, 0x6f8a62, 0x8a5a8a]), glow: .24 }); }
    }
    for (const q of [.2, .36, .52]) for (let i = 0, m = q * r * TAU / 5.4 | 0; i < m; i++) {
      const a = i / m * TAU, yaw = K.face(Math.cos(a), Math.sin(a)); if (i % 6 === 0 || rin() < .08) continue;
      const p = c(q * r, a, 0), tint = pin([0xb83a30, 0x2f6a74, 0xc8953a, 0x6a4a90, 0x4a7a4a]), b = (o, w, e, W, H, D, col) => inside.box(p.x + Math.cos(a) * w - Math.sin(a) * o, p.y + e, p.z + Math.sin(a) * w + Math.cos(a) * o, W, H, D, { yaw, ...col });
      b(0, 0, 0, 3.2, 1, 1.3, { color: 0x6a5f52, kind: 2, glow: .1 }); for (let j = 0; j < 5; j++) b(-1.36 + j * .68, .2, 2.6, .68, .1, 2.4, { color: j % 2 ? 0xd8cfba : tint, glow: .3 }); for (const o of [-1.6, 1.6]) b(o, -.8, 0, .1, 2.6, .1, { color: 0x3a3836 });
      b(0, .1, 2.42, 2.8, .09, .14, { color: 0xffd9a0, glow: 2.2 }); for (let j = 0; j < 5; j++) b(-1.2 + j * .6, .1, 1, .42, .2 + rin() * .3, .5, { color: pin([0xd86a3a, 0x8ab04a, 0xe8d8b0, 0x5a8ab0, 0xc84a5a]), glow: .3 });
      MARKET.push([p.x + Math.cos(a) * (1.6 + rin() * 1.4), y, p.z + Math.sin(a) * (1.6 + rin() * 1.4), Math.PI + yaw]);
    }
    inside.drum(x, y, z, 3.4, 3.4, 1, { seg: 12, color: 0x8d877b, kind: 2, glow: .15 }).drum(x, y + 1, z, 1, .8, 9, { seg: 10, color: HUE.iron, kind: 2 }).drum(x, y + 10, z, 2.6, 1.4, 1.2, { seg: 12, color: HUE.amber, glow: 1.5 });
    K.pool(x, z, r * .9, .5, [1, .74, .46]);
    }), x, z, r + 8, k.apex + 6]);
  }
  const buyers = folk(K, MARKET.length, { dist: 620, own: MARKET.length }); MARKET.forEach(([x, y, z, a], i) => buyers.set(i, x, y, z, a)); buyers.done();

  // Patched modules, tanks and tubes fill the gaps between the domes.

  const clear = (x, z, m) => kids.every(o => Math.hypot(o.x - x, o.z - z) > o.r + m) && Math.hypot(x - MX, z - MZ) > 118 && Math.hypot(x - X, z - Z) < 560;
  for (let i = 1, n = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length && n < 26; j++) {
    const a = kids[i], b = kids[j], d = Math.hypot(a.x - b.x, a.z - b.z), gap = d - a.r - b.r;
    if (gap < 5 || gap > 46) continue;
    const u = [(b.x - a.x) / d, (b.z - a.z) / d], q = (o, s) => new V(o.x + u[0] * o.r * .99 * s, at(o.x, o.z) + 4.2, o.z + u[1] * o.r * .99 * s), m = q(a, 1).lerp(q(b, -1), .5);
    if (kids.some(o => o !== a && o !== b && Math.hypot(o.x - m.x, o.z - m.z) < o.r + 4)) continue;
    n++; K.can(q(a, 1), q(b, -1), { r: 2.6 + rnd(), color: pick(STAIN), light: 1.5 });
  }
  for (let i = 0; i < 420; i++) {
    const p = pick(kids), a = rnd() * TAU, d = p.r + 4 + rnd() ** 2 * 34, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, yaw = K.face(Math.cos(a), Math.sin(a)) + (rnd() < .3 ? .4 : 0), y = at(x, z) - .4, s = rnd();
    if (!clear(x, z, 3.4)) continue;
    if (s < .5) { const w = 4 + rnd() * 7, h = 3 + rnd() * 5; K.box(x, y, z, w, h, 4 + rnd() * 4, { yaw, color: pick(STAIN), kind: 5, win: rnd() < .6 ? 1.2 : 0 }); if (rnd() < .5) K.box(x + 1, y + h - .5, z, w * .5, 2.4, 3, { yaw, color: pick(POD), kind: 2 }); if (rnd() < .25) K.pool(x, z, 20, .9); }
    else if (s < .72) { const r = 1.6 + rnd() * 2; K.drum(x, y, z, r, r, 4 + rnd() * 6, { seg: 14, color: pick([0xb9b0a0, 0x8a5a3a, 0x74777a]), kind: 2 }); }
    else if (s < .86) for (let k = 0; k < 4; k++) near.box(x + (rnd() - .5) * 7, y, z + (rnd() - .5) * 7, 2.4, 2.2 + (k ? 0 : 2), 5, { yaw: yaw + rnd() * .3, color: pick([0x7a4a30, 0x4b5a63, 0x8c8880, 0xb08a3c]), kind: 2 });
    else K.fin(x, y + 1.5, z, 10 + rnd() * 8, 3.5);
  }

  // ---------- the stop on the north edge, its tube, and scrapped foundations outside ----------

  const st = station(K, X + 72, Z - 535, SITES.jinteki.x - site.x, SITES.jinteki.z - site.z, { color: 0xc4bcab });
  const gate = kids.slice(1).reduce((m, k) => { const d = Math.hypot(k.x - st.back.x, k.z - st.back.z) - k.r; return d < m.d ? { d, k } : m; }, { d: 1e9 }).k ?? kids[0];
  K.tube([[st.back.x, st.back.z], [gate.x + (st.back.x - gate.x) / Math.hypot(st.back.x - gate.x, st.back.z - gate.z) * gate.r, gate.z + (st.back.z - gate.z) / Math.hypot(st.back.x - gate.x, st.back.z - gate.z) * gate.r]], 4, { windows: true, lift: 5, color: 0xb9b0a0, kind: 5 });
  K.tube([[DX + DR + 2, DZ + 40], [MX - 92, MZ - 6]], 3.6, { windows: true, color: HUE.crete });
  for (const [x, z, r] of [[-470, 230, 26], [-380, -400, 34], [150, 470, 30]]) { const f = clear(X + x, Z + z, r) && K.frame(X + x, Z + z, r, { done: .35, h: .5, color: 0x6a5a4c }); if (f) K.pool(X + x, Z + z, r * 1.6, .5); }

  // Two worn pads and a yard of crates on the open ground west and south.

  for (const [dx, dz, r, light] of [[-430, 60, 30, 'emerald'], [330, 330, 34, 'ruby'], [255, 415, 22, 'ruby']]) {
    const x = X + dx, z = Z + dz; if (!clear(x, z, r + 4)) continue;
    const y = K.pad(x, z, r, { mark: 'h', light, color: 0x565452 }); K.pool(x, z, r * 1.8, .5);
    K.box(x, y + .8, z, 7, 3.4, 12, { color: 0x8d877b, kind: 2, win: .8, yaw: .5 }); for (const o of [-4.5, 4.5]) K.box(x + o * .88, y + .1, z + o * .48, 1.4, 2, 9, { color: HUE.iron, yaw: .5 });
    for (let i = 0; i < 26; i++) { const a = rnd() * TAU, d = r + 6 + rnd() * 24, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (clear(px, pz, 4)) K.box(px, at(px, pz) - .3, pz, 2.6, i % 4 ? 2.6 : 5.2, 6, { yaw: (rnd() * 4 | 0) * .8, color: pick([0x7a4a30, 0x4b5a63, 0x8c8880, 0xb08a3c]), kind: 2 }); }
  }

  // ---------- the museum: a ring of glass on columns, and a smaller walkway round its crown ----------

  const m = (r, a, h) => new V(MX + Math.cos(a) * r, MY + h, MZ + Math.sin(a) * r), here = { at: [MX, MY, MZ] }, white = { color: 0xaeaaa0, kind: 4, gloss: .3 };
  lathe([[55.5, 12.9], [57.5, 11.6], [62, 10.4], [66.5, 11.6], [68.5, 12.9], [68.5, 13.5], [55.5, 13.5], [55.5, 12.9]], { ...white, ...here });
  lathe([[56.6, 17.8], [67.4, 17.8], [66, 18.9], [58, 18.9], [56.6, 17.8]], { ...white, ...here });
  lathe([[57.6, 13.66], [66.4, 13.66]].reverse(), { color: 0x59658a, glow: .3, kind: 6, ...here });
  lathe([[59, 17.62], [65, 17.62]], { color: 0xaebfd8, glow: .6, ...here });
  for (const [r, s] of [[55.35, 1], [68.65, 1]]) K.add(new THREE.CylinderGeometry(r, r, .28, 96, 1, true), { color: COOL, glow: 1.2, at: [MX, MY + 13.2, MZ] });
  lathe([[21.5, 34.2], [26, 33], [30.5, 34.2], [30.5, 34.8], [21.5, 34.8], [21.5, 34.2]], { ...white, ...here }, 60);
  lathe([[22, 38.4], [30, 38.4], [28.6, 39.3], [23.4, 39.3], [22, 38.4]], { ...white, ...here }, 60);
  lathe([[23, 34.95], [29, 34.95]].reverse(), { color: LILAC, glow: 1, kind: 6, ...here }, 60);
  for (const r of [21.3, 30.7]) K.add(new THREE.CylinderGeometry(r, r, .26, 60, 1, true), { color: COOL, glow: 1.3, at: [MX, MY + 34.5, MZ] });
  for (let i = 0; i < 12; i++) {
    const a = (i + .5) / 12 * TAU, yaw = K.face(Math.cos(a), Math.sin(a));
    const b = m(62, a, -1); K.box(b.x, b.y, b.z, 2, 12.4, 1.2, { yaw, ...white }); K.box(b.x, b.y, b.z, 4, 1.8, 3.4, { yaw, ...white });
    for (const k of [-1, 1]) K.beam(m(62, a, 7), m(62 + k * 5, a, 12), 1.1, .9, white);
    const l = m(56.6, a, 11.9); K.box(l.x, l.y - .5, l.z, 1.4, .5, .8, { yaw, color: HUE.white, glow: 3 });
    for (const r of [56.6, 67.4]) K.bar(m(r, a, 13.4), m(r, a, 17.9), .16, { color: HUE.rib }); 
  }
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + .26, A = m(60, a, 18), B = m(28.5, a, 35.4);

    // Each stair to the crown is a tube of lit glass in hoops, on a truss, with a collar at both ends.

    const on = t => A.clone().lerp(B, t), side = new V(-Math.sin(a), 0, Math.cos(a)), up = B.clone().sub(A).normalize().cross(side).normalize(); if (up.y < 0) up.negate();
    K.bar(A, B, 1.05, { color: 0x6f84a8, glow: .32, gloss: .8, seg: 10 });
    for (let k = 0; k <= 14; k++) { const t = lerp(.03, .97, k / 14), w = k % 7 ? .11 : .5; K.bar(on(t - w / 36), on(t + w / 36), k % 7 ? 1.28 : 1.6, { ...white, seg: 12 }); }
    for (const [u, v] of [[1.15, .2], [-1.15, .2]]) K.bar(on(0).addScaledVector(side, u).addScaledVector(up, v), on(1).addScaledVector(side, u).addScaledVector(up, v), .1, { color: HUE.iron, seg: 5 });
    K.bar(on(.02).addScaledVector(up, 1.32), on(.98).addScaledVector(up, 1.32), .1, { color: COOL, glow: 1.5, kind: 6, seg: 5 });
    for (const u of [-.8, .8]) K.bar(on(.02).addScaledVector(side, u).addScaledVector(up, -2.3), on(.98).addScaledVector(side, u).addScaledVector(up, -2.3), .13, { color: HUE.iron, seg: 5 });
    for (let k = 0; k < 14; k++) for (const u of [-.8, .8]) near.bar(on(.02 + k * .0686).addScaledVector(side, u).addScaledVector(up, k % 2 ? -2.3 : -.9), on(.02 + (k + 1) * .0686).addScaledVector(side, u).addScaledVector(up, k % 2 ? -.9 : -2.3), .08, { color: HUE.iron, seg: 4 });
    K.lattice(m(26, a, 39), m(26, a, 56 + i % 3 * 7), { w: 1.2, r: .08 }); K.beacon(m(26, a, 56.6 + i % 3 * 7), HUE.ruby, { size: .8, mode: 'pulse', rate: .35, phase: i / 6 });
  }
  for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, c = [Math.cos(a), Math.sin(a)], rail = m(57.4, a, 14.6), next = m(57.4, a + TAU / 48, 14.6); near.bar(rail, next, .05, { color: 0xc8a04a, gloss: .8 }); near.bar(m(57.4, a, 13.6), rail, .04, { color: 0xc8a04a, gloss: .8 }); if (i % 3 === 0) { const p = m(58, a, 13.6); person(K, near, p.x, p.y, p.z, Math.atan2(-c[0], -c[1]), pick([0x3a5a7c, 0x8a3a34, 0x2c2c30, 0xd0c0a0]), { h: i % 9 ? 1 : .65 }); } if (i % 6 === 2) { const p = m(64.6, a, 13.6); near.box(p.x, p.y, p.z, 1.6, .5, .6, { yaw: K.face(...c), color: 0x8a8478 }); } if (i % 6 === 5) { const p = m(65.4, a, 13.6); near.box(p.x, p.y, p.z, 1.1, 1.1, .5, { yaw: K.face(...c), color: 0x2c2e34 }).box(p.x - c[0] * .3, p.y + 1.1, p.z - c[1] * .3, 1, .6, .1, { yaw: K.face(...c), color: 0x7fb8ff, glow: 1.2 }); } }
  K.ring(12, a => K.pool(MX + Math.cos(a) * 60, MZ + Math.sin(a) * 60, 38, .16, [.8, .88, 1])); K.pool(MX, MZ, 64, .1, [.9, .94, 1]);

  // Narrow museum spots under the crown pick out the stage, the flag, the camera and the first footprints.

  for (const [x, z, r, k] of [[0, 0, 12, .55], [7.5, 7, 7, .5], [-15, -9.5, 6, .45], [3.5, 16, 7, .45], [-5, 1, 9, .3]]) K.pool(MX + x, MZ + z, r, k, [1, .9, .74]);
  const beams = spots(K, [[2.6, 0, 2, 0, 5.2], [1.1, 7.5, 0, 7, 3], [3.7, -15, 0, -9.5, 2.6], [.4, 3.5, 0, 16, 3], [4.4, 1, 2, 0, 5]].map(([a, x, y, z, r]) => [m(24, a, 33), new V(MX + x, MY + y - 1, MZ + z), r]));

  // The ticket halls west of the ring: sloped white slabs with louvers and striped ends.

  for (let i = 0; i < 5; i++) {
    const a0 = Math.PI - .84 + i * .35, a1 = a0 + .28, prof = [[75, -1], [80, 9.5], [96, 12.5], [104, 3], [104, -1]], phi = Math.PI / 2 - a1;
    lathe(prof.slice().reverse(), { ...white, ...here }, 5, phi, a1 - a0);
    for (const [a, s] of [[a0, 1], [a1, -1]]) { const sh = []; for (let k = 1; k < prof.length - 1; k++) for (const q of [prof[0], prof[k], prof[k + 1]]) { const v = m(q[0], a, q[1]); sh.push(v.x, v.y, v.z); } K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(sh, 3)), { color: i % 2 ? HUE.iron : HUE.hazard, kind: i % 2 ? 2 : 7 }); }
    for (let k = 0; k < 8; k++) { const t = .12 + k * .1, r = lerp(75, 80, t) - .35, h = lerp(-1, 9.5, t); K.beam(m(r, a0 + .03, h), m(r, a1 - .03, h), .5, .42, { color: k === 5 ? COOL : 0x2b2d31, glow: k === 5 ? 1.8 : 0 }); }
  }
  K.letters('TRANQUILITY HOME MUSEUM', { at: m(90, Math.PI, 23.6).add(new V(0, 0, 18)), yaw: K.face(1, 0), size: 3.2, color: HUE.white, mode: 'lit', glow: 1.1, back: 0x15171c });
  for (const o of [-20, -4, 12, 28, 44]) K.bar(m(90, Math.PI, 11).add(new V(-.4, 0, o)), m(90, Math.PI, 26.5).add(new V(-.4, 0, o)), .22, { color: HUE.iron, px: 1 });
  K.beam(m(90, Math.PI, 22.6).add(new V(-.4, 0, -22)), m(90, Math.PI, 22.6).add(new V(-.4, 0, 46)), .4, .4, { color: HUE.iron });

  const film = gallery(K, m), craft = spacecraft(K, MX, MZ), glow = wins.done();
  await K.rest();
  const mid = new V(MX, MY, MZ), ca = Math.cos(GA), sa = Math.sin(GA);
  return {
    update(t, dt, cam, dd) {
      const d = cam.position.distanceTo(mid);
      film.material.uniforms.uNight.value = K.light.uNight.value;
      let within = false; for (const [h, x, z, r, top] of halls) { h.visible = cam.position.y < top && Math.hypot(cam.position.x - x, cam.position.z - z) < r; within ||= h.visible; }
      buyers.mesh.visible = within;
      craft(d); glow.visible = dd < 9000; beams.visible = dd < 2500;
      if (dd > 1300) return;
      for (let i = 0; i < gait.length; i++) {
        const [a, b, c, e] = gait[i], hop = .05 * Math.abs(Math.sin(t * 5 + i * 1.7));
        if (i < PART) {

          // A stream runs along the street and swells to clear the grave.

          const go = i % 4 < 2 ? 1 : -1, u = (((b + t * c * .018) % 1) * 2 - 1) * go, v = a * Math.max(e * Math.sqrt(Math.max(0, 1 - (u * 1.55) ** 2)), 2 + (e - 12) * .5), lx = u * 27, k = go > 0 ? 0 : Math.PI;
          crowd.set(i, GX + ca * lx - sa * v, F + hop, GZ + sa * lx + ca * v, Math.atan2(ca, sa) + k);
        } else if (i < PART + STREET) {
          const k = (((b + t * c / 130) % 1) + 1) % 1, r = 32 + k * 132; crowd.set(i, DX + Math.cos(a) * r - Math.sin(a) * e, F + hop, DZ + Math.sin(a) * r + Math.cos(a) * e, Math.atan2(Math.cos(a) * c, Math.sin(a) * c));
        } else { const w = a + t * b / 60; crowd.set(i, MX + Math.cos(w) * c, MY + 13.68 + (b ? hop : 0), MZ + Math.sin(w) * c, b ? Math.atan2(-Math.sin(w) * b, Math.cos(w) * b) : Math.atan2(-Math.cos(w), -Math.sin(w))); }
      }
      crowd.done();
    },
  };
}

// Beams of light in one mesh: [from, to, radius at the foot]. They fade toward their rims and their foot.

function spots(K, list) {
  const { THREE, V, TAU } = K, pos = [], nor = [], aT = [];
  for (const [a, b, r] of list) {
    const d = b.clone().sub(a).normalize(), s = new V(0, 1, 0).cross(d).normalize(), u = d.clone().cross(s);
    const p = (i, t) => { const c = s.clone().multiplyScalar(Math.cos(i / 28 * TAU)).addScaledVector(u, Math.sin(i / 28 * TAU)); return [a.clone().lerp(b, t).addScaledVector(c, .35 + (r - .35) * t), c, t]; };
    for (let i = 0; i < 28; i++) for (const [j, t] of [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]) { const [q, n, k] = p(i + j, t); pos.push(q.x, q.y, q.z); nor.push(n.x, n.y, n.z); aT.push(k); }
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)).setAttribute('aT', new THREE.Float32BufferAttribute(aT, 1));
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uNight: K.light.uNight }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float aT; varying float vT; varying vec3 vN, vP; void main() { vT = aT; vN = normal; vP = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uNight; varying float vT; varying vec3 vN, vP;
      void main() { float f = max(dot(normalize(vN), normalize(cameraPosition - vP)), 0.); gl_FragColor = vec4(vec3(1., .9, .72) * pow(f, 2.5) * mix(.42, .15, vT) * mix(.55, 1.5, uNight), 1.); }` }));
  mesh.userData.noShadow = true; mesh.renderOrder = 2; K.group.add(mesh);
  return mesh;
}

// The windows and hanging signs of the pod blocks in one mesh. Some windows flicker with a screen's blue light, some
// go out for a while, and a chase of bulbs runs down each sign.

function windows(K) {
  const { THREE, V } = K, pos = [], uv = [], col = [], c = new THREE.Color();
  const quad = (p, n, w, h, seed, mode, tint) => { c.set(tint); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { pos.push(p.x + n[0] * u * w, p.y + v * h, p.z + n[1] * u * w); uv.push(u * w, v * h, seed, mode); col.push(c.r, c.g, c.b); } };
  return {
    add(p, n, w, h, seed) { quad(p, n, w, h, seed, 0, seed < .7 ? 0xffb066 : seed < .85 ? 0xffd9b0 : 0xc4dcff); },
    sign(p, f, w, h, tint, seed) { quad(p.clone().add(new V(f[0] * .12, 0, f[1] * .12)), [f[0], f[1]].map((_, i) => i ? -f[0] : f[1]), w, h, seed, 1, tint); },
    done() {
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('aU', new THREE.Float32BufferAttribute(uv, 4)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uTime: K.light.uTime, uWin: K.light.uWin, uNight: K.light.uNight }, vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
        vertexShader: 'attribute vec4 aU; varying vec4 vU; varying vec3 vC; void main() { vU = aU; vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `uniform float uTime, uWin, uNight; varying vec4 vU; varying vec3 vC;
          float h(float x) { return fract(sin(x * 91.7) * 43758.5); }
          void main() {
            float s = vU.z * 977.; vec3 c;
            if (vU.w < .5) {
              float on = step(mix(.45, .28, uNight), h(s + 3. + floor(uTime / (30. + 50. * h(s)) + h(s + 9.)))), px = max(length(fwidth(vU.xy)), 1e-3);
              c = vC * on * (.35 + .75 * h(s + 1.));
              if (h(s + 5.) < .1) c = vec3(.3, .6, 1.25) * (.35 + .8 * h(floor(uTime * (3. + 5. * h(s))) + s));
              c *= mix(1., .45 + .55 * smoothstep(-.5, .3, vU.y + .25 * sin(vU.x * 5. + s)), 1. - smoothstep(.05, .3, px));
              c = (c + vec3(.02, .018, .016)) * uWin * 1.15;
            } else {
              float bulb = step(.35, length(vec2(fract(vU.y * .9) - .5, vU.x * .9))), run = pow(fract(vU.y * .14 + uTime * .7 + vU.z), 5.), edge = step(.82, abs(vU.x));
              c = vC * (edge * 1.5 + (1. - edge) * (1. - bulb) * (.5 + 2.2 * run) + .16) * (h(floor(uTime * 8.) + s) < .02 ? .3 : 1.);
            }
            gl_FragColor = vec4(c, 1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }` }));
      m.userData.noShadow = true; K.group.add(m); return m;
    },
  };
}

// The gallery's glass and the six film screens over the crown walk, in one mesh. The film is painted here, four scenes
// that jump, scratch and flicker like worn flatfilm.

function gallery(K, m) {
  const { THREE, V, TAU } = K, pos = [], uv = [], kind = [];
  const quad = (a, b, c, d, k, u = [0, 0, 1, 1]) => { for (const [p, s, t] of [[a, 0, 0], [b, 1, 0], [c, 1, 1], [a, 0, 0], [c, 1, 1], [d, 0, 1]]) { pos.push(p.x, p.y, p.z); uv.push(s, t); kind.push(k); } };
  for (const [r0, r1, h0, h1, n] of [[56.4, 57.2, 13.5, 17.8, 96], [68, 67, 13.5, 17.8, 96], [21.6, 22.2, 34.8, 38.4, 48], [30.4, 29.8, 34.8, 38.4, 48]])
    for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU; quad(m(r0, a, h0), m(r0, b, h0), m(r1, b, h1), m(r1, a, h1), 0); }
  for (let i = 0; i < 6; i++) {
    const a = (i + .5) / 6 * TAU + .26, c = m(28.5, a, 46.5), s = new V(-Math.sin(a), 0, Math.cos(a)), up = new V(Math.cos(a) * -.2, 1, Math.sin(a) * -.2).normalize(), n = new V().crossVectors(up, s).normalize();
    const q = (x, y) => c.clone().addScaledVector(s, x * 8).addScaledVector(up, y * 5.4);
    quad(q(1, -1), q(-1, -1), q(-1, 1), q(1, 1), i + 1);
    const w = (x, y) => q(x, y).addScaledVector(n, -1);
    quad(w(-1, -1), w(1, -1), w(1, 1), w(-1, 1), i + 3);
    K.add(new THREE.BoxGeometry(16.8, 11.6, .4).applyMatrix4(new THREE.Matrix4().makeBasis(s, up, n.clone().negate()).setPosition(c.clone().addScaledVector(n, -.5))), { color: 0x1a1b1e, gloss: .1 });
    for (const e of [-1, 1]) { K.beam(q(-1.07, e * 1.09).addScaledVector(n, -.5), q(1.07, e * 1.09).addScaledVector(n, -.5), .5, 1.3, { color: 0x7a7c80, gloss: .5 }); K.beam(q(e * 1.06, -1.09).addScaledVector(n, -.5), q(e * 1.06, 1.09).addScaledVector(n, -.5), .5, 1.3, { color: 0x7a7c80, gloss: .5 }); K.beam(q(-1.05, e * 1.15).addScaledVector(n, -.5), q(1.05, e * 1.15).addScaledVector(n, -.5), .16, .5, { color: 0xc79af0, glow: 1.6 }); }
    for (const k of [-1, 1]) { K.bar(q(k * .7, -1), m(27.5, a + k * .2, 39), .24, { color: K.HUE.iron, px: .8 }); K.bar(q(k * .7, .6).addScaledVector(n, -.8), m(23.8, a + k * .2, 39), .16, { color: K.HUE.iron, px: .8 }); }
  }
  const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = 1280; cv.height = 192;
  const man = (x, y, s) => { g.fillStyle = '#e8e8e8'; g.fillRect(x - 6 * s, y - 34 * s, 12 * s, 18 * s); g.fillRect(x - 9 * s, y - 33 * s, 4 * s, 16 * s); g.fillRect(x - 6 * s, y - 17 * s, 5 * s, 17 * s); g.fillRect(x + 1 * s, y - 17 * s, 5 * s, 17 * s); g.beginPath(); g.arc(x, y - 39 * s, 7 * s, 0, 7); g.fill(); g.fillStyle = '#333'; g.beginPath(); g.arc(x + 2 * s, y - 39 * s, 4 * s, 0, 7); g.fill(); };
  const scene = (i, sky, f) => { g.save(); g.translate(i * 256, 0); g.beginPath(); g.rect(0, 0, 256, 192); g.clip(); g.fillStyle = sky; g.fillRect(0, 0, 256, 192); f(); g.restore(); };
  const land = () => { g.fillStyle = '#8a8a88'; g.fillRect(0, 124, 256, 68); for (let i = 0; i < 40; i++) { g.fillStyle = i % 2 ? '#777' : '#9c9c9a'; g.fillRect(i * 53 % 256, 128 + i * 29 % 62, 18, 3); } };
  const craft = (x, y) => { g.fillStyle = '#b8b8b4'; g.fillRect(x - 24, y - 40, 48, 22); g.fillStyle = '#d8d8d6'; g.fillRect(x - 17, y - 70, 34, 30); g.strokeStyle = '#ccc'; g.lineWidth = 4; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(x + k * 20, y - 38); g.lineTo(x + k * 42, y); g.stroke(); } g.fillStyle = '#222'; g.fillRect(x - 10, y - 62, 7, 8); g.fillRect(x + 3, y - 62, 7, 8); };
  scene(0, '#3c3c3c', () => { land(); craft(168, 140); man(80, 166, 1.5); });
  scene(1, '#343434', () => { land(); man(150, 168, 1.9); g.strokeStyle = '#ddd'; g.lineWidth = 3; g.beginPath(); g.moveTo(78, 168); g.lineTo(78, 60); g.stroke(); for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? '#777' : '#eee'; g.fillRect(79, 62 + i * 6, 62, 6); } g.fillStyle = '#444'; g.fillRect(79, 62, 26, 24); });
  scene(2, '#484848', () => { g.fillStyle = '#1c1c1c'; g.translate(128, 96); g.rotate(-.3); g.beginPath(); g.ellipse(0, 0, 34, 78, 0, 0, 7); g.fill(); g.fillStyle = '#aaa'; for (let i = -6; i < 7; i++) g.fillRect(-28, i * 11, 56, 4); });
  scene(3, '#4c4c4c', () => { g.fillStyle = '#eee'; g.fillRect(118, 20, 20, 110); g.fillStyle = '#222'; g.fillRect(118, 44, 10, 12); g.fillRect(128, 76, 10, 14); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(118, 130); g.lineTo(138, 130); g.lineTo(160, 192); g.lineTo(96, 192); g.fill(); g.fillStyle = '#555'; g.fillRect(172, 30, 16, 162); });
  scene(4, '#000', () => { man(128, 184, 3.4); });
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace;

  // Holographic guides in suits stand in the gallery, each over a lit disc.

  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .1, c = m(62, a, 13.7), s = new V(-Math.sin(a), 0, Math.cos(a)); const p = (u, v) => c.clone().addScaledVector(s, u * 1.7).add(new V(0, v * 2.6, 0)); quad(p(-1, 0), p(1, 0), p(1, 1), p(-1, 1), 9); }
  for (const a of [Math.PI + .5, Math.PI - .62]) { const c = m(15, a, 0), s = new V(0, 0, 1); const p = (u, v) => c.clone().addScaledVector(s, u * 2.3).add(new V(0, v * 3.5 + .1, 0)); quad(p(1, 0), p(-1, 0), p(-1, 1), p(1, 1), 9); }
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: { uMap: { value: map }, uTime: K.light.uTime, uNight: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true,
    vertexShader: 'attribute float aKind; varying vec2 vU; varying float vK; varying vec3 vN, vP; void main() { vU = uv; vK = aKind; vN = normal; vP = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D uMap; uniform float uTime, uNight; varying vec2 vU; varying float vK; varying vec3 vN, vP;
      float h(float x) { return fract(sin(x * 91.7) * 43758.5); }
      void main() {
        if (vK < .5) {
          float f = pow(1. - abs(dot(normalize(vN), normalize(cameraPosition - vP))), 3.);
          gl_FragColor = vec4(mix(vec3(.05, .07, .13), vec3(.24, .3, .5), f) * mix(.5, 1.1, uNight), .1 + .45 * f);
        } else if (vK > 8.5) {
          float c = texture2D(uMap, vec2(.8 + clamp(vU.x, .01, .99) * .2, vU.y)).g, line = .6 + .4 * sin(vP.y * 60. - uTime * 6.), f = .75 + .25 * step(.06, h(floor(uTime * 9.) + floor(vP.x)));
          c += .5 * smoothstep(.06, 0., vU.y) * smoothstep(.5, .2, abs(vU.x - .5));
          gl_FragColor = vec4(vec3(.3, .75, 1.2) * c * line * f * 1.3, c * .25);
        } else {
          float t = uTime + vK * 11., s = floor(t / 7.), k = mod(s + vK, 4.), j = floor(t * 12.);
          vec2 u = vec2(vU.x, fract(vU.y + (h(j) - .5) * .015 + step(.985, h(floor(t * 3.))) * fract(t * 3.)));
          u.x = mix(.03, .97, u.x) + sin(uTime * .3) * .015;
          float c = texture2D(uMap, vec2((k + clamp(u.x, .01, .99)) * .2, u.y)).g;
          c = c * (.82 + .18 * h(j + 3.)) + (h(dot(floor(vU * vec2(160., 110.)), vec2(1.3, 7.7)) + j) - .5) * .1;
          c *= .9 + .1 * sin(vU.y * 330. + uTime * 5.);
          c += .35 * step(abs(vU.x - h(floor(t * 2.))), .002);
          c *= 1. - .8 * pow(length(vU - .5) * 1.25, 4.);
          c *= smoothstep(0., .4, fract(t / 7.) * 7.);
          if (!gl_FrontFacing) c = .02;
          gl_FragColor = vec4(vec3(1., .97, .9) * max(c, 0.) * mix(.8, .95, uNight), 1.);
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.userData.noShadow = true; mesh.renderOrder = 1; K.group.add(mesh);
  return mesh;
}

// The descent stage, what its crew left, and the soil they trod. X, Z is the middle of the stage. Returns a function
// that shows the fine parts by the camera's distance.

function spacecraft(K, X, Z) {
  const { THREE, V, at, rnd, lerp, TAU } = K, Y = at(X, Z);

  const sc = [0xa8813c, 0x9a7434, 0xb58f4c, 0x8a6a34], dark = { color: 0x1c1b1b, gloss: .3 }, strut = { color: 0x9c7c42, gloss: .5, seg: 7, glow: .3 }, alu = { color: 0x84857f, gloss: .5, glow: .14 };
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
      S.add(g, { gloss: foil ? .7 : .35, glow: foil ? .5 : .16 });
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
    n.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(cloth, 3)).setAttribute('color', new THREE.Float32BufferAttribute(dye, 3)), { gloss: 0, glow: .5 });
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
  const sh = document.createElement('canvas'), c3 = sh.getContext('2d'), sp2 = px / 2;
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

  // The shadows lie in a second picture, red for sunlight and green for Earthlight. A ball of radius r throws an ellipse, or half of one if it
  // touches the ground, and a rod is a row of balls.

  sh.width = SPAN[0] * sp2; sh.height = SPAN[1] * sp2;
  c3.fillStyle = '#000'; c3.fillRect(0, 0, sh.width, sh.height);
  c3.scale(sp2, sp2); c3.translate(SPAN[0] / 2 - MID[0], SPAN[1] / 2 - MID[1]); c3.globalCompositeOperation = 'lighter';
  for (const [key, ink] of [[SUN, '#f00'], [earthKey(40), '#0f0']]) {
  const tan = key.y / Math.hypot(key.x, key.z), fall = [-key.x / key.y, -key.z / key.y], turnS = Math.atan2(key.z, key.x);
  const land = (x, y, z) => { let h = at(x, z), u = 0; for (let i = 0; i < 6; i++) { u += (Math.max(y - h, 0) - u) * .7; h = at(x + fall[0] * u, z + fall[1] * u); } return [x + fall[0] * u - X, z + fall[1] * u - Z]; };
  const ball = (x, y, z, r) => { const [a, b] = land(x, y, z), low = y - at(x, z) < r ? 1 : 0; c3.beginPath(); c3.ellipse(a, b, r / tan, r, turnS, low * TAU / 4, TAU - low * TAU / 4); c3.fill(); };
  const rod = (a, b, r) => { const n = Math.ceil(a.distanceTo(b) / .05); for (let i = 0; i <= n; i++) ball(lerp(a.x, b.x, i / n), lerp(a.y, b.y, i / n), lerp(a.z, b.z, i / n), r); };
  c3.fillStyle = ink;
  for (let y = 1.45; y <= 3.12; y += .03) { c3.beginPath(); for (const a of corner) { const p = o(2.36, a, y); c3.lineTo(...land(p.x, p.y, p.z)); } c3.fill(); }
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
  }

  const soil = new THREE.PlaneGeometry(...SPAN, 72, 36).translate(MID[0], MID[1], 0).rotateX(Math.PI / 2), sp = soil.attributes.position;
  for (let i = 0; i < sp.count; i++) { const x = X + sp.getX(i), z = Z + sp.getZ(i); sp.setXYZ(i, x, at(x, z) + .06, z); }
  soil.computeVertexNormals();
  const map = new THREE.CanvasTexture(cv), shade = new THREE.CanvasTexture(sh); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.flipY = shade.flipY = false;
  const mat = K.lit(new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide }), {
    key: 'trodden', emit: `float mu = max(abs(dot(normalize(vWN), normalize(cameraPosition - vWP))), .04);
      totalEmissiveRadiance += diffuseColor.rgb * sunlit(vWP) * (.08 / (.08 + mu) * 1.25 + .05) * 1.7 * (1. - uNight);`,
  }), was = mat.onBeforeCompile;
  mat.onBeforeCompile = s => {
    was(s);
    s.uniforms.uShade = { value: shade };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uShade;').replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 q = texture2D(uShade, vMapUv).rg; float k = mix(q.r * .97, q.g * .75, uNight); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.004), k); diffuseColor.a = max(diffuseColor.a, k); }`);
  };
  const prints = new THREE.Mesh(soil, mat);
  prints.userData.noShadow = true; K.group.add(prints);
  return d => { props.visible = d < 700; stage.visible = d < 3000; prints.visible = d < 1200; };
}
