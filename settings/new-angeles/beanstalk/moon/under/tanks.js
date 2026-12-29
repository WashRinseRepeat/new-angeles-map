// The cold store of the Starport Line, seen through a window strip in the bore: six frosted spheres of helium-3 stand in
// two rows that recede into a cavern, with an aisle between them that opens as the train passes the middle. Uprights of
// liquid oxygen for the ferries stand on both flanks. The tank farm, its signs and its machines are INVENTED. Melange
// Mining's hold on helium-3 is canon (Worlds of Android pp. 161-162).
//
// It stands in the frame of stage() (service.js): x out from the track, y up, z along it. The window opens the bore's
// wall from LO to HI, and the floor lies at Y.

import * as THREE from 'three';
import { room } from './service.js';
import { ico, pack } from '../solid.js';

const V = THREE.Vector3, { sin, cos, asin, acos, atan2, sqrt, PI, min, max, abs, ceil } = Math, TAU = PI * 2;
const LO = -2.25, HI = 5.8, HALF = 80, END = 112, ROOF = 30, BACK = 150, Y = -15, BORE = 6.4;
const T0 = asin(LO / BORE), T1 = asin(HI / BORE), EDGE = BORE * cos(T1);
export const OPEN = { len: 2 * HALF, sides: 'right', lo: LO, hi: HI };

const STEEL = 0x7f8a90, DARK = 0x252c32, OCHRE = 0xc8802c, RAIL = 0xe0a020, FROST = 0xb4c6d2, ICE = 0x8fd8ff, COLD = 0xd4ecff, AMBER = 0xffa030, OXY = 0x2f6fb0;

// The spheres: radius, height of the center, and per tank its place, number and fill level over the center.

const RAD = 14, CY = 2, WALK = CY - 4.6;
const TANKS = [[58, -22, 1, 9.6], [58, 22, 2, 7.1], [93, -22, 3, 4], [93, 22, 4, 10], [128, -22, 5, 9.4], [128, 22, 6, -9.4]].map(([x, z, n, level]) => ({ x, z, n, level }));

// The inspection drone flies to and fro before the front spheres. Its lamp is the last of the hall's lamps.

const FLY = { a: [37, 5, -44], b: [37, 9, 44], speed: 5 }, EYE = 7;

export const prep = (K, a) => room(K, a, {
  slope: 1, amb: [[.05, .072, .095], [.02, .032, .048]], haze: [.008, .017, .026], thick: .0042,
  lights: [
    { at: [30, 21, 0], c: [.62, .86, 1.12], r: 19, every: 88 }, { at: [75, 21, 0], c: [.72, 1.05, 1.4], r: 15, every: 44 }, { at: [112, 20, 0], c: [.72, 1.08, 1.45], r: 15, every: 44 },
    { at: [BACK - 9, 5, 0], c: [.9, 1.5, 2.1], r: 13, every: 36 }, { at: [BACK - 10, Y + 9, 0], c: [2.6, 1.5, .55], r: 9 },
    { at: [58, Y + 2.5, 0], c: [.3, .75, 1.1], r: 9, every: 44 }, { at: [26, Y + 7, 0], c: [.55, .75, .9], r: 8, every: 40 }, { at: FLY.a, c: [2.4, 2.6, 2.7], r: 6 },
  ],
});

export default async function build(K, a, R = prep(K, a)) {
  R.open(K);
  const { S } = R, { HUE } = K, p3 = (x, y, z) => new V(x, y, z);

  // Long parts go in pieces of 13 m, which follow the track's bend.

  const cut = (a, b, f, step = 13) => { const n = ceil(abs(b - a) / step); for (let i = 0; i < n; i++) f(a + (b - a) * i / n, a + (b - a) * (i + 1) / n); };
  const pipe = (x, y, z0, z1, r, o) => cut(z0, z1, (s, e) => S.bar(p3(x, y, s), p3(x, y, e), r, { seg: 10, ...o }));
  const slab = (x, y, z0, z1, w, h, o) => cut(z0, z1, (s, e) => S.box(x, y, (s + e) / 2, w, h, abs(e - s), o));

  // ---------- the cavern ----------

  // Sprayed rock overhead. It climbs steeply from the window's upper edge, so no view passes over it.

  {
    const g = new THREE.PlaneGeometry(1, 1, 30, 48), v = g.attributes.position, bump = (x, y) => 1.5 * sin(x * .23 + 1.7 * sin(y * .31)) + .9 * sin(x * .61 + y * .8);
    for (let i = 0; i < v.count; i++) { const x = EDGE + (BACK + 1 - EDGE) * (v.getX(i) + .5) ** 1.5, z = v.getY(i) * 2 * END; v.setXYZ(i, x, min(HI + .15 + 8 * (x - EDGE), ROOF + bump(z * .6, x * .6) - 5 * (x / BACK) ** 4), z); if (i % 300 === 299) await K.rest(); }
    const n = g.toNonIndexed();
    n.computeVertexNormals();
    S.add(n, { color: 0x3c4852, gloss: .2 });
    await K.rest();
  }
  slab((7 + BACK) / 2, Y - .8, -END, END, BACK - 7, .8, { color: 0x66747e, kind: 8, gloss: .7 });

  // Insulated panels line the walls. The wall under the window closes the bore, and so do the walls past its ends.

  const lined = { color: 0x5a6a76, kind: 2, gloss: .3 }, bare = { color: 0x4a545c, kind: 8 };
  slab(BACK + .5, Y - 1, -END, END, 1, ROOF + 3 - Y, lined);
  slab(7.1, Y - 1, -HALF, HALF, 1, LO + .7 - Y, bare);
  for (const e of [-1, 1]) { slab(8.6, Y - 1, e * HALF, e * END, 1, ROOF + 3 - Y, bare); S.box((7 + BACK) / 2, Y - 1, e * END, BACK - 6, ROOF + 3 - Y, 1, { ...lined, color: 0x3c4852 }); }
  await K.rest();

  // Tall light bars on the back wall stand behind the spheres and draw their edges.

  for (let z = -99; z < END; z += 18) { S.box(BACK - .5, Y + 4, z, .5, 25, 1.1, { color: COLD, glow: 1.9 }).box(BACK - .2, Y + 3.4, z, .8, 26.2, 1.9, { color: DARK }); R.air([BACK - 2, Y + 16, z], [0, 0, 8], [0, 18, 0], ICE, 3, .38); }

  // The blast door at the end of the aisle, under the store's sign.

  S.box(BACK - .6, Y, 0, 1.2, 14.6, 16.6, { color: 0x4c565e, kind: 2, gloss: .5 });
  for (const e of [-1, 1]) S.box(BACK - 1.5, Y + .1, e * 3.35, .8, 12, 6.5, { color: 0x9a6a30, kind: 2, gloss: .5 }).box(BACK - 1.6, Y, e * 7.4, 1.2, 13.2, .8, { color: RAIL, kind: 7, glow: .35 });
  S.box(BACK - 2, Y + 4.8, 0, .3, 1, 13, { color: RAIL, kind: 7, glow: .35 }).box(BACK - 1.9, Y + 13.1, 0, 1, .5, 12, { color: AMBER, glow: 2.6 });
  R.air([BACK - 3, Y + 11, 0], [0, 0, 13], [0, 9, 0], AMBER, 3, .5);
  S.letters('HELIUM-3', { at: R.on(BACK - .7, 7.4, 0), yaw: PI / 2, size: 2.8, align: 'center', color: COLD, mode: 'lit', glow: 1.8 });
  S.letters('MELANGE MINING', { at: R.on(BACK - .7, 4.2, 0), yaw: PI / 2, size: 1.5, align: 'center', color: 0xffc878, mode: 'lit', glow: 1.8 });
  await K.rest();

  // Lamps along both edges of the aisle and a painted lane draw the eye to the door.

  for (const e of [-1, 1]) { S.box(92, Y + .02, e * 6.4, 108, .12, .35, { color: RAIL, glow: .25 }); for (let x = 46; x < BACK - 4; x += 6) S.box(x, Y + .1, e * 6.4, 1.6, .3, .5, { color: ICE, glow: 2.8 }); }

  // ---------- the spheres ----------

  // A band of a sphere between two heights over its center.

  const band = (t, h0, h1, o) => { const a0 = acos(min(1, h1 / RAD)), a1 = acos(max(-1, h0 / RAD)); S.add(new THREE.SphereGeometry(RAD, 60, max(2, ceil((a1 - a0) * 12)), 0, TAU, a0, a1 - a0), { at: [t.x, CY, t.z], kind: 14, ...o }); };
  const ring = (t, r, y, w, seg, o, sides = 5) => S.add(new THREE.TorusGeometry(r, w, sides, seg).rotateX(PI / 2), { at: [t.x, y, t.z], ...o });

  for (const t of TANKS) {
    const out = Math.sign(t.z), near = t.x < 70;
    band(t, 8, RAD, { color: 0x7f95a4, win: .5, gloss: .5 });
    band(t, 6.2, 8, { color: OCHRE, win: -.75, gloss: .5 });
    band(t, -6.2, 6.2, { color: 0x71889a, win: .3, gloss: .7 });
    band(t, -8, -6.2, { color: OCHRE, win: -.6, gloss: .5 });
    band(t, -RAD, -8, { color: 0x6c808e, win: .3, gloss: .7 });
    await K.rest();

    // Ten legs carry the sphere from its equator down, with a girder ring, braces and striped feet.

    const leg = (i, y, r = RAD + .2) => p3(t.x + cos((i + .5) * TAU / 10) * r, y, t.z + sin((i + .5) * TAU / 10) * r);
    for (let i = 0; i < 10; i++) {
      const q = leg(i, Y);
      S.bar(q, leg(i, CY + .6), .55, { seg: 8, color: FROST, gloss: .4 }).drum(q.x, Y, q.z, .8, .8, 1.6, { seg: 8, color: RAIL, kind: 7, glow: .15 });
      S.bar(leg(i, Y + 1.8), leg(i + 1, WALK - 1), .14, { seg: 4, color: STEEL }).bar(leg(i + 1, Y + 1.8), leg(i, WALK - 1), .14, { seg: 4, color: STEEL });
    }
    ring(t, RAD + .2, WALK - .7, .35, 40, { color: STEEL });
    await K.rest();

    // The catwalk round the belly, its rails and the lamps under it.

    S.add(new THREE.RingGeometry(RAD + .8, RAD + 3, 48).rotateX(-PI / 2), { color: 0x8f9a9c, kind: 5, at: [t.x, WALK, t.z] });
    ring(t, RAD + 3, WALK - .1, .16, 48, { color: RAIL, gloss: .3 }, 4);
    for (const h of [.6, 1.15]) ring(t, RAD + 2.95, WALK + h, .05, 48, { color: RAIL }, 4);
    for (let i = 0; i < 20; i++) { const b = i * TAU / 20, x = t.x + cos(b) * (RAD + 2.95), z = t.z + sin(b) * (RAD + 2.95); S.bar(p3(x, WALK - .1, z), p3(x, WALK + 1.15, z), .06, { seg: 4, color: RAIL }); if (i % 2) S.box(t.x + cos(b) * (RAD + 1.9), WALK - .45, t.z + sin(b) * (RAD + 1.9), .8, .2, .8, { color: COLD, glow: 2.4 }); }
    await K.rest();

    // The crown: a platform, a relief valve and a feed pipe that runs over the outer side down to the floor.

    S.drum(t.x, CY + RAD - .3, t.z, 2.6, 3, .9, { seg: 16, color: STEEL, kind: 2 }).drum(t.x, CY + RAD + .5, t.z, .5, .7, 2.6, { seg: 10, color: FROST }).drum(t.x, CY + RAD + 3, t.z, .9, .5, .5, { seg: 10, color: OCHRE });
    ring(t, 2.5, CY + RAD + 1.6, .06, 20, { color: RAIL }, 4);
    S.add(ico(.35, 1), { color: 0xff4a30, glow: 4, at: [t.x + 1.6, CY + RAD + 2.2, t.z] });
    S.add(new THREE.TorusGeometry(RAD + 1.1, .5, 8, 20, PI / 2).rotateY(-out * PI / 2), { color: FROST, kind: 14, win: .5, at: [t.x, CY, t.z] });
    { const z = t.z + out * (RAD + 1.1); S.bar(p3(t.x, CY, z), p3(t.x, Y, z), .5, { seg: 8, color: FROST, kind: 14, win: .6 }); for (const y of [CY - 8, Y + 2]) S.drum(t.x, y, z, .85, .85, .4, { seg: 10, color: OCHRE }); }

    // The drain under the belly, wreathed in cold vapor.

    S.bar(p3(t.x, Y + .5, t.z), p3(t.x, CY - RAD + .4, t.z), 1, { seg: 10, color: FROST, kind: 14, win: .9 });
    R.plume(t.x, Y, t.z, 20, 5.5, 0xa8dcff, 1, near ? .24 : .16);
    R.air([t.x, CY - 6, t.z], [0, 0, 19], [0, 12, 0], ICE, 3, .12);
    await K.rest();

    // The tank's number stands on both sides of the gauge, in the gaps between the legs. The front spheres name the gas too.

    for (const e of [-1, 1]) { const b = PI + e * TAU / 10, r = RAD + .12; S.letters(`0${t.n}`, { at: R.on(t.x + cos(b) * r, CY - .6, t.z + sin(b) * r), yaw: atan2(-cos(b), sin(b)), size: 5, align: 'center', color: 0x5a3a14, mode: 'lit', glow: .5 }); if (near) { const q = sqrt(RAD ** 2 - 2.9 ** 2) + .1; S.letters('He-3', { at: R.on(t.x + cos(b) * q, CY + 3.9, t.z + sin(b) * q), yaw: atan2(-cos(b), sin(b)), size: 2.8, align: 'center', color: 0x5a3a14, mode: 'lit', glow: .5 }); } }
  }

  // Footbridges join the catwalks over the aisle.

  for (const x of [93, 128]) { S.box(x, WALK - .25, 0, 2.2, .25, 11.4, { color: 0x8f9a9c, kind: 5 }); for (const e of [-1, 1]) { S.box(x + e * 1.15, WALK - .4, 0, .16, .5, 11.4, { color: RAIL, kind: 7, glow: .2 }); for (const h of [.6, 1.15]) S.bar(p3(x + e * 1.15, WALK + h, -5.8), p3(x + e * 1.15, WALK + h, 5.8), .05, { seg: 4, color: RAIL }); } }
  await K.rest();

  // ---------- the oxygen ----------

  // Uprights in a cluster on each flank, blue banded, on short legs.

  for (const e of [-1, 1]) for (const [x, z, h] of [[62, 66, 23], [80, 72, 27], [98, 64, 23], [116, 72, 27], [134, 65, 23], [72, 90, 23], [106, 92, 27], [56, 100, 27], [89, 102, 23]]) {
    const at = [x, 0, e * z], r = 5, y = Y + 3, prof = [[0, y], [2.6, y + .5], [4.4, y + 1.8], [r, y + 3.6], [r, y + h - 3.6], [4.4, y + h - 1.8], [2.6, y + h - .5], [0, y + h]], tube = (h0, h1, k, o) => S.add(new THREE.CylinderGeometry(k, k, h1 - h0, 24, 1, true), { ...o, at: [x, (h0 + h1) / 2, e * z] });
    S.add(new THREE.LatheGeometry(prof.map(q => new THREE.Vector2(...q)), 24), { color: 0x71889a, kind: 14, win: .3, gloss: .5, at });
    tube(y + h - 8, y + h - 5.4, r + .1, { color: OXY, kind: 14, win: -.8, gloss: .5 });
    tube(y + 5, y + 5.5, r + .15, { color: ICE, glow: 1.6 });
    for (let i = 0; i < 4; i++) { const b = (i + .5) * PI / 2; S.bar(p3(x + cos(b) * 3.8, Y, e * z + sin(b) * 3.8), p3(x + cos(b) * 3.8, Y + 6, e * z + sin(b) * 3.8), .5, { seg: 6, color: FROST }); }
    S.drum(x, y + h - .1, e * z, .4, .5, 2, { seg: 8, color: FROST });
    [...'LOX'].forEach((c, i) => { const b = PI - (i - 1) * .36, q = r + .15; S.letters(c, { at: R.on(x + cos(b) * q, y + h / 2 - .5, e * z + sin(b) * q), yaw: atan2(-cos(b), sin(b)), size: 2.4, align: 'center', color: 0x1c4a80, mode: 'lit', glow: .6 }); });
    R.plume(x, Y, e * z, 13, 5, 0xa8dcff, 1, .16);
    await K.rest();
  }

  // ---------- the pipes ----------

  // The main rack runs along the track on trestles, under the line of sight: thick frosted headers over thinner lines.

  const RX = 27, RY = Y + 3.6;
  for (let z = -105; z < END; z += 15) { for (const e of [-2.6, 2.6]) S.bar(p3(RX + e, Y, z), p3(RX + e, RY + 1, z), .28, { seg: 6, color: DARK }); for (const y of [RY - 2.9, RY - .3]) S.box(RX, y, z, 6, .35, .5, { color: DARK }); }
  for (const [dx, y, r, o] of [[-1.5, RY + 1, .95, { color: FROST, win: .7 }], [1.1, RY + .85, .8, { color: FROST, win: .5 }], [-1.9, RY - 1.9, .6, { color: OCHRE, win: -.55 }], [-.2, RY - 2, .5, { color: OXY, win: -.55 }], [1.4, RY - 1.9, .6, { color: FROST, win: .5 }]]) { pipe(RX + dx, y, -END, END, r, { kind: 14, gloss: .5, ...o }); await K.rest(); }
  for (let z = -97.5; z < END; z += 15) S.bar(p3(RX - 1.5, RY + 1, z - .35), p3(RX - 1.5, RY + 1, z + .35), 1.2, { seg: 10, color: OCHRE, gloss: .5, open: false });
  for (let z = -90; z < END; z += 36) R.air([RX - 2.4, RY - 2.4, z], [0, 0, 8], [0, 3.4, 0], 0xb8e4ff, 4, .5);

  // A valve manifold before each front sphere, with a branch line in under its belly.

  for (const e of [-1, 1]) for (const [z, wide] of [[22, 1], [66, 0]]) {
    const Z = e * z, X = 36;
    S.box(X, Y, Z, 4, .5, 11, { color: 0x4c565e, kind: 2 }).box(X - 2.1, Y + .5, Z, .2, .4, 11, { color: RAIL, kind: 7, glow: .2 });
    for (let k = -1; k <= 1; k++) { S.bar(p3(X, Y + .5, Z + k * 3.6), p3(X, RY + .85, Z + k * 3.6), .5, { seg: 8, color: FROST, kind: 14, win: .5 }).bar(p3(RX + 1.1, RY + .85, Z + k * 3.6), p3(X, RY + .85, Z + k * 3.6), .5, { seg: 8, color: FROST, kind: 14, win: .5 }).box(X, Y + 2.4, Z + k * 3.6, 1.6, 1.3, 1.6, { color: k ? OCHRE : OXY, gloss: .4 }); S.add(new THREE.TorusGeometry(.95, .12, 5, 16).rotateY(PI / 2), { color: 0xd84030, at: [X - 1.4, Y + 3, Z + k * 3.6] }); }
    S.box(X, Y + .5, Z + 6.6, 1.4, 2.6, 1.6, { color: DARK, kind: 2 }).box(X - .75, Y + 1.5, Z + 6.6, .08, 1.2, 1.3, { color: ICE, glow: 1.6, kind: 9, gloss: .3 + .1 * e });

    // The branch lines cross the tankers' lane on a pipe bridge.

    if (wide) {
      for (const d of [-1.4, 1.4]) { const o = { seg: 8, color: d < 0 ? FROST : OCHRE, kind: 14, win: d < 0 ? .6 : -.5 }, run = [[X, 1.3], [37.6, 1.3], [37.6, 5.5], [43.4, 5.5], [43.4, 1.3], [128, 1.3]].map(([x, y]) => p3(x, Y + y, Z + d)); run.slice(1).forEach((q, i) => { S.bar(run[i], q, .5, o); if (i < 4) S.add(ico(.66, 1), { color: STEEL, gloss: .5, at: q.toArray() }); }); }
      for (const x of [38.4, 42.6]) { S.box(x, Y + 4.6, Z, .4, .4, 5.4, { color: RAIL, kind: 7, glow: .3 }); for (const d of [-2.5, 2.5]) S.box(x, Y, Z + d, .35, 4.6, .35, { color: DARK }); }
    }
    R.plume(X, Y + .4, Z, 12, 5, 0xc0e8ff, 1, .3);
    await K.rest();
  }

  // Floodlights hang from the roof where the hall's lamps shine from.

  for (const [x, zs] of [[32, [-88, 0, 88]], [75, [-88, -44, 0, 44, 88]], [112, [-88, -44, 0, 44, 88]]]) for (const z of zs) { S.bar(p3(x, 22, z), p3(x, ROOF + 2, z), .1, { seg: 5, color: DARK }).box(x, 21.4, z, 3.4, .6, 2.4, { color: COLD, glow: 3.8 }); R.air([x, 21, z], [0, 0, 5], [0, 5, 0], ICE, 3, .6); R.plume(x, Y, z, 15, 36, COLD, 0, .085); }
  await K.rest();

  // ---------- the machines ----------

  // Tankers without drivers cross the floor between the rack and the spheres. A gate with a raised door stands at each end
  // of their lane, and light bars on the end walls draw the edges of the uprights.

  const LANE = 40.5;
  for (const e of [-1, 1]) {
    S.box(LANE, Y, e * (END - .7), 9, 8, .6, { color: 0x0a0e12 }).box(LANE, Y + 4.8, e * (END - 1.1), 9, 3.2, .4, { color: 0x9a6a30, kind: 2, gloss: .5 }).box(LANE, Y + 4.4, e * (END - 1.15), 9, .5, .5, { color: RAIL, kind: 7, glow: .35 });
    S.box(LANE, Y + 8, e * (END - .9), 10.6, .9, 1, { color: RAIL, kind: 7, glow: .3 }).box(LANE, Y + 9.3, e * (END - .9), 9, .4, .8, { color: COLD, glow: 2.6 });
    for (const s of [-1, 1]) S.box(LANE + s * 4.9, Y, e * (END - .9), .9, 8, 1, { color: RAIL, kind: 7, glow: .3 });
    S.letters(`GATE ${e < 0 ? 1 : 2}`, { at: R.on(LANE, Y + 11.6, e * (END - .7)), yaw: e < 0 ? 0 : PI, size: 2.4, align: 'center', color: 0xffc878, mode: 'lit', glow: 1.6 });
    for (let x = 52; x < BACK - 8; x += 18) { S.box(x, Y + 4, e * (END - .8), 1.1, 25, .5, { color: COLD, glow: 1.9 }).box(x, Y + 3.4, e * (END - .5), 1.9, 26.2, .8, { color: DARK }); R.air([x, Y + 16, e * (END - 2)], [8, 0, 0], [0, 18, 0], ICE, 3, .38); }
  }
  await R.movers(S => {
    S.box(0, .5, 0, 2.5, .5, 10, { color: DARK }).bar(p3(0, 2.4, -4.6), p3(0, 2.4, 2.6), 1.45, { seg: 14, color: 0xc4d4de, kind: 14, win: .4, open: false }).box(0, .9, 4.1, 2.5, 2.2, 1.8, { color: OCHRE, kind: 2, gloss: .4 });
    for (const z of [-3, 1]) S.bar(p3(0, 2.4, z - .25), p3(0, 2.4, z + .25), 1.55, { seg: 14, color: OCHRE, open: false });
    for (const s of [-1, 1]) { S.box(s * .85, 1.3, 5.02, .5, .35, .1, { color: 0xfff4e0, glow: 6 }).box(s * 1.28, 1, -1, .06, .16, 7, { color: AMBER, glow: 2.6 }); for (const z of [-3.6, -2.2, 3.6]) S.add(new THREE.CylinderGeometry(.55, .55, .4, 10).rotateZ(PI / 2), { color: 0x14181c, at: [s * 1.1, .55, z] }); }
    S.drum(0, 3.1, 4.1, .2, .2, .3, { seg: 8, color: AMBER, glow: 5 });
  }, [0, .37, .7].map(phase => [[LANE, Y, 4 - END], [LANE, Y, END - 4], { speed: 5, phase, mode: 3 }]));

  // The drone: a ring of four fans round a body with a lamp that looks at the spheres.

  await R.movers(S => {
    S.add(ico(.7, 1).scale(1, .6, 1), { color: 0xd8c8a4, gloss: .6 }).box(.55, -.35, 0, .3, .4, .7, { color: 0xffffff, glow: 7 }).box(-.6, 0, 0, .2, .25, .8, { color: AMBER, glow: 3 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) S.bar(p3(0, 0, 0), p3(x * 1.2, .2, z * 1.2), .08, { seg: 4, color: DARK }).add(new THREE.TorusGeometry(.7, .09, 5, 16).rotateX(PI / 2), { color: OCHRE, at: [x * 1.2, .25, z * 1.2] });
  }, [[FLY.a, FLY.b, { speed: FLY.speed, phase: 0, mode: 1, d: [0, .3, 1.3, 0] }]]);

  // ---------- the window ----------

  // A sill along the bore's cut, a beam along its upper edge, and ribs between them that carry the bore's rings across.

  const n = Math.round(2 * HALF / 11.5), step = 2 * HALF / n;
  for (let i = 0; i < n; i++) {
    const z = -HALF + i * step, l = (x, y, w, h, o) => S.beam(p3(x, y, z), p3(x, y, z + step), w, h, o);
    l(6.6, LO - .25, 1.6, .5, { color: STEEL, kind: 2, gloss: .6 }); l(7, LO + .06, .2, .12, { color: ICE, glow: .8 });
    l(EDGE + .1, HI + .15, .5, .4, { color: 0x5c666a, kind: 2, gloss: .4 }); l(EDGE + .3, HI - .1, .14, .1, { color: ICE, glow: .7 });
    if (i) S.add(new THREE.TorusGeometry(BORE + .15, .16, 4, 10, T1 - T0).rotateZ(T0), { color: DARK, gloss: .7, at: [0, 0, z] });
    R.air([6.75, (LO + 3.2) / 2, z + step / 2], [0, 0, step / 2], [0, (3.2 - LO) / 2, 0], 0x9fd0e8, 2, .018);
    R.air([4.9, 4.6, z + step / 2], [0, 0, step / 2], [-1.8, 1.4, 0], 0x9fd0e8, 2, .018);
  }
  await K.rest();

  // A jamb at each end closes the gap between the bore and the cavern.

  const arc = Array.from({ length: 13 }, (_, i) => { const t = T1 + (T0 - T1) * i / 12; return [BORE * cos(t), BORE * sin(t)]; });
  const jamb = new THREE.Shape([...arc, [BORE * cos(T0), LO - .5], [9.6, LO - .5], [9.6, ROOF + 2], [EDGE + (ROOF + 2 - HI) / 8, ROOF + 2], [EDGE, HI + .15]].map(q => new THREE.Vector2(...q)));
  for (const z of [-HALF, HALF]) {
    S.add(new THREE.ExtrudeGeometry(jamb, { depth: .8, bevelEnabled: false }), { color: 0x5c666a, kind: 2, gloss: .5, at: [0, 0, z < 0 ? z - .02 : z - .78] });
    S.add(new THREE.TorusGeometry(BORE - .05, .12, 4, 12, T1 - T0).rotateZ(T0), { color: HUE.hazard, kind: 7, at: [0, 0, z - z / HALF * .45] });
  }

  // ---------- what moves by the clock ----------

  // Puffs from the relief valves, and the drone's halo and beam. One small mesh of air quads, written anew each frame.

  const time = R.uniforms.uTime, gauges = [], PUFFS = 6, QUADS = TANKS.length * PUFFS + 2, air = new THREE.BufferGeometry(), CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const pos = new THREE.BufferAttribute(new Float32Array(QUADS * 12), 3).setUsage(THREE.DynamicDrawUsage), looks = new THREE.BufferAttribute(new Float32Array(QUADS * 16), 4).setUsage(THREE.DynamicDrawUsage);
  air.setAttribute('position', pos).setAttribute('aLook', looks);
  air.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: QUADS }, () => [0, 0, 1, 0, 1, 1, 0, 1]).flat(), 2));
  air.setAttribute('aCol', new THREE.Float32BufferAttribute(Array.from({ length: QUADS * 4 }, () => [.62, .84, 1]).flat(), 3));
  air.setIndex(Array.from({ length: QUADS }, (_, i) => [0, 1, 2, 0, 2, 3].map(k => i * 4 + k)).flat());
  const quad = (i, x, y, z, ux, uz, vx, vy, kind, seed, k) => CORNERS.forEach(([s, t], j) => { pos.setXYZ(i * 4 + j, x + ux * s + vx * t, y + vy * t, z + uz * s); looks.setXYZW(i * 4 + j, kind, seed, k, 0); });
  let spot = null;

  const api = await R.done(() => {
    const t = time.value;
    TANKS.forEach((q, i) => {
      const k = min(1, ((t / 8 + i * .37) % 1) * 1.4), f = .34 * min(1, k * 10) * (1 - k) ** 1.3;
      for (let j = 0; j < PUFFS; j++) { const w = (1 + 5 * sqrt(k)) * (.8 + .12 * j), b = j * 2.4 + i, d = j ? .55 * w : 0; quad(i * PUFFS + j, q.x + cos(b) * d, CY + RAD + 4 + sqrt(k) * (3 + 1.5 * j), q.z + sin(b) * d, w * .5 * (j % 2 ? 1 : -1), w, 0, w * .9, 3, 0, f); }
      if (gauges[i]) gauges[i].value = .88 + .12 * sin(t * .9 - i * .8);
    });
    const L = Math.hypot(...FLY.b.map((v, i) => v - FLY.a[i])), k = .5 - .5 * cos(t * FLY.speed / (2 * L) * TAU), [x, y, z] = FLY.a.map((v, i) => v + (FLY.b[i] - v) * k), o = TANKS.length * PUFFS;
    quad(o, x + .4, y - .3, z, 0, 3.4, 0, 3.4, 3, 0, 1); quad(o + 1, x + 4, y - .6, z, 4, 0, 0, 1.6, 3, .4, .5);
    spot?.set(x + 1.5, y - .4, z, 0);
    pos.needsUpdate = looks.needsUpdate = true;
  });
  const { still, airy } = R;
  spot = still.uniforms.uSpot.value[EYE];
  R.show(new THREE.Mesh(air, airy)).renderOrder = 3;

  // Each sphere's gauge: a bar up its face and a ring round it at the fill level, which pulse slowly. The gauges draw with
  // the hall's program and a glow of their own. The pulse stays over the bloom's threshold, or the halos blink.

  for (const t of TANKS) {
    const foot = asin(-10.5 / RAD), top = asin(t.level / RAD), full = asin(10.5 / RAD), low = t.level < 0, hue = low ? AMBER : 0x28b4ff, arcs = (r, w, a0, a1, seg, o) => S.add(new THREE.TorusGeometry(r, w, 5, seg, a1 - a0).rotateZ(a0).rotateY(PI), { at: [t.x, CY, t.z], ...o });
    arcs(RAD, .75, foot - .04, full + .04, 30, { color: DARK });
    arcs(RAD + .65, .4, foot, top, 24, { color: hue, glow: 4.4 });
    S.add(new THREE.TorusGeometry(sqrt(RAD ** 2 - t.level ** 2) * (1 + .35 / RAD), .34, 6, 72).rotateX(PI / 2), { color: hue, glow: 4.2, at: [t.x, CY + t.level * (1 + .35 / RAD), t.z] });
    const m = still.clone(), glow = { value: 1 };
    m.uniforms = { ...still.uniforms, uGlow: glow };
    R.show(new THREE.Mesh(await pack(S.parts.splice(0), K.rest), m));
    gauges.push(glow);
    await K.rest();
  }
  R.group.updateMatrixWorld(true);
  return api;
}
