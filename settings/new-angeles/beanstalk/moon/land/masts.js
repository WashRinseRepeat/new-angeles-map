// Wolff Relay Line: seven radio masts along the north plain that carry the observatory's signal to the city. A white
// light runs down the line, mast by mast, the way the Melange Loop travels. Masts, name and customs are INVENTED.

import { SITES } from '../layout.js';
import { figure, live, rover } from './arena.js';
import { glows } from './melange.js';

export const site = { ...SITES.masts, accent: 0xfff2dc };

// The feet, west to east, 110 m south of the tube and 450 m apart, and the mast's height.

const FEET = [[-5449, -8068], [-5017, -8124], [-4575, -8139], [-4130, -8128], [-3683, -8104], [-3234, -8079], [-2799, -8026]], TALL = 85;

// The light takes RUN seconds from one start to the next and STEP of that from mast to mast.

const RUN = 7, STEP = .115, CLIMB = .06;

export default async function build(K) {
  const { THREE, V, HUE, P, at, TAU } = K, Life = live(K), N = FEET.length, near = K.near(2600), sheen = [];
  const [cx, cz] = FEET[3], WHITE = 0xe8eefc, PAINT = 0xb8402c, CHALK = 0xcfcac0;

  K.place({
    name: 'Wolff Relay Line', kicker: 'North plain', district: site.district, at: new V(cx, at(cx, cz) + TALL + 8, cz), look: new V(cx + 60, at(cx, cz) + 40, cz), pri: 2,
    view: { dist: 520, az: -58, pol: 78 },
    text: [
      'The Wolff Relay Line is a row of seven radio masts that carries the observatory\'s data across the north plain to Heinlein. The line runs round the mountain, which blocks the straight way, and each mast passes the signal to the next one. If one is down for repair, its neighbors reach over it. Red lamps mark the tops for hopper pilots.',
      'The white light that runs down the line shows the way to the city. Pilots call it the hare, and line crews bet on whether a tube-lev can catch it. Each mast has a numbered hut at its foot with a bunk, a stove and a shelf of paperbacks. The crews swap the books from hut to hut, and the last chapter of one thriller has been missing since hut four.',
    ],
  });

  for (let i = 0; i < N; i++) {
    const [x, z] = FEET[i], y = at(x, z), q = (dx, h, dz) => new V(x + dx, y + h, z + dz), ph = i * STEP, to = FEET[i + 1] ?? null, from = FEET[i - 1] ?? null;
    const [ax, az] = [(to ?? FEET[i])[0] - (from ?? FEET[i])[0], (to ?? FEET[i])[1] - (from ?? FEET[i])[1]], way = Math.atan2(az, ax);

    // The tower: a three-sided lattice in red and white bands on a plinth, with two platforms and a spike.

    K.drum(x, y - 1, z, 5.4, 4.4, 2.6, { seg: 8, color: HUE.block, kind: 3 });
    for (let b = 0; b < 5; b++) K.lattice(q(0, 1.4 + b * TALL / 5, 0), q(0, 1.4 + (b + 1) * TALL / 5, 0), { w: 3.2, r: .16, color: b % 2 ? CHALK : PAINT, px: .9 });
    for (const h of [36, 71]) { K.drum(x, y + h, z, 3.1, 3.4, .5, { seg: 10, color: HUE.iron, kind: 2 }); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, b = a + TAU / 6, e = v => q(Math.cos(v) * 3.3, h + 1.7, Math.sin(v) * 3.3); near.bar(e(a), e(b), .07, { color: HUE.hazard, seg: 4 }).bar(e(a).add(new V(0, -1.3, 0)), e(a), .06, { color: HUE.hazard, seg: 4 }); } }
    K.bar(q(0, TALL, 0), q(0, TALL + 9, 0), .22, { color: CHALK, seg: 5, px: .8 });

    // Guys on three sides at two heights, each to a block with its load lamp.

    for (let k = 0; k < 3; k++) {
      const a = way + Math.PI / 6 + k / 3 * TAU, gx = x + Math.cos(a) * 40, gz = z + Math.sin(a) * 40, foot = K.anchor(gx, gz, q(0, 60, 0), .3);
      for (const h of [37, 72]) K.bar(foot, q(0, h, 0), .07, { color: HUE.tie, seg: 4, px: .55 });
    }

    // Two dishes, one toward each neighbor, and panel aerials on the upper platform.

    for (const s of [-1, 1]) {
      const v = s < 0 ? from : to;
      const a = v ? Math.atan2(v[1] - z, v[0] - x) : i ? way - .5 : way + Math.PI - 1.1, d = new V(Math.cos(a), 0, Math.sin(a)), h = 61 + s * 4, c = q(d.x * 3.4, h, d.z * 3.4);
      const pts = Array.from({ length: 6 }, (_, j) => new THREE.Vector2(Math.max(j / 5 * 3.6, .01), (j / 5) ** 2 * 1.3));
      K.add(new THREE.LatheGeometry(pts, 18).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d)), { color: HUE.crete, gloss: .3, at: c });
      K.bar(c.clone().addScaledVector(d, -1.8), c, .7, { color: HUE.iron, seg: 8, open: false }).beam(c.clone().addScaledVector(d, -1.6), q(0, h, 0), .4, .4);
      near.bar(c, c.clone().addScaledVector(d, 2.8), .09, { color: HUE.iron, seg: 4 }).box(c.x + d.x * 2.8, c.y - .3, c.z + d.z * 2.8, .6, .6, .6, { color: PAINT });
    }
    for (let k = 0; k < 3; k++) { const a = way + k / 3 * TAU; near.box(x + Math.cos(a) * 2.7, y + 73, z + Math.sin(a) * 2.7, .5, 3.6, 1.1, { color: HUE.crete, yaw: a }); }

    // The run: a strip of light on each band of the tower flashes in turn from foot to top, then the next mast's does.

    for (let b = 0; b < 5; b++) {
      const p = ph + b / 4 * CLIMB, h = 4 + b * TALL / 5;
      Life.put({ fx: 'run', phase: p, rate: 1 / RUN, amp: 9 }, S => { for (let k = 0; k < 3; k++) { const a = way + k / 3 * TAU + .5; S.box(x + Math.cos(a) * 2.15, y + h, z + Math.sin(a) * 2.15, .34, 11.5, .34, { color: WHITE, glow: .5 }); } });
      K.beacon(q(0, h + 6, 0), WHITE, { size: b === 4 ? 7 : 3, mode: 'chase', phase: p, rate: 1 / RUN, px: b === 4 ? 9 : 0 });
    }
    sheen.push({ p: q(0, 0, 0), r: 84, rgb: [.42, .46, .56], flat: true, mode: 'flash', period: RUN, phase: -ph * RUN });
    sheen.push({ p: q(0, TALL - 6, 0), r: 13, rgb: [.8, .88, 1.1], mode: 'flash', period: RUN, phase: -(ph + CLIMB) * RUN });
    K.beacon(q(0, TALL + 9.6, 0), HUE.red, { size: 1.8, mode: 'steady', px: 4 }).beacon(q(2.6, 38, 0), HUE.red, { size: 1, mode: 'steady' });

    // The hut: a patched can with a porch lamp, lit windows, its number, tanks and an antenna whip. It faces the tube.

    const hx = x + Math.cos(way) * 17, hz = z + Math.sin(way) * 17 + 3, hy = at(hx, hz), u = new V(Math.cos(way), 0, Math.sin(way)), f = new V(u.z, 0, -u.x), h = (a, b, c) => new V(hx, hy + c, hz).addScaledVector(u, a).addScaledVector(f, b), yaw = K.face(f.x, f.z);
    K.box(hx, hy - .6, hz, 13, 1.2, 8, { color: HUE.block, kind: 3, yaw });
    K.can(h(-5, 0, 3.4), h(5, 0, 3.4), { r: 2.7, color: [HUE.crete, HUE.patch][i % 2], light: 0 }).box(h(1.5, 2.7, 0).x, hy + .4, h(1.5, 2.7, 0).z, 2.4, 3.4, 2, { color: HUE.patch, kind: 5, yaw });
    near.box(h(1.5, 3.76, 0).x, hy + .7, h(1.5, 3.76, 0).z, 1.4, 2.5, .2, { color: HUE.hazard, kind: 7, yaw });
    for (const a of [-3.6, -1.6, 4]) K.box(h(a, 2.62, 0).x, hy + 3.4, h(a, 2.62, 0).z, 1.2, .9, .3, { color: HUE.amber, glow: 2, yaw });
    K.letters(String(i + 1), { at: h(-2.6, 3, 5.8), yaw, size: 2.6, color: HUE.amber, mode: 'lit', glow: 1.6 });
    for (const a of [-8.4, -10.6]) K.drum(h(a, 0, 0).x, hy - .3, h(a, 0, 0).z, .95, .95, 3.6, { seg: 10, color: HUE.foil, gloss: .5 });
    near.bar(h(-7, 1, 1.2), h(-4, 1, 1.2), .14, { color: HUE.iron, seg: 5 }).beam(q(0, 1.6, 0), h(-6, 0, 1), .3, .3, { color: HUE.basalt });
    K.beacon(h(1.5, 4.2, 4.4), HUE.amber, { size: .7, mode: 'steady' }); K.pool(hx + f.x * 5, hz + f.z * 5, 34, .9); K.pool(x, z, 26, .5);

    // A service cage climbs every other mast with a lamp under its floor.

    if (i % 2) Life.put({ move: 'shuttle', to: new V(0, 62, 0), mphase: i * .13, mrate: .012 }, S => { const c = q(Math.cos(way + 1.6) * 3.4, 3, Math.sin(way + 1.6) * 3.4); S.box(c.x, c.y, c.z, 2, .25, 2, { color: HUE.hazard }).box(c.x, c.y + 2.5, c.z, 2, .25, 2, { color: HUE.hazard }).box(c.x, c.y - .3, c.z, 1.2, .25, 1.2, { color: HUE.amber, glow: 4 }); for (const a of [-1, 1]) for (const b of [-1, 1]) S.bar(new V(c.x + a * .9, c.y, c.z + b * .9), new V(c.x + a * .9, c.y + 2.6, c.z + b * .9), .08, { color: HUE.iron, seg: 4 }); figure(S, K, c.x, c.y + .25, c.z, way, { color: CHALK, trim: HUE.amber }); });
    if (i % 3 === 0) { const r = h(9, 6, 0); r.y = at(r.x, r.z); rover(near, K, r.x, r.y + .05, r.z, way - 1.9, { s: 1.1, color: 0xd8a83a }); const p = h(4, 7, 0); figure(near, K, p.x, at(p.x, p.z), p.z, way, { arms: 1, trim: HUE.amber }); }
    await K.rest();
  }

  // The line crew's rover drives from hut to hut on the south side, its headlights on.

  { const legs = 8, p = k => { const u = k / legs * 4, i = Math.min(3, Math.floor(u)), f = u - i, A = FEET[1 + i], B = FEET[2 + i]; return P(K.lerp(A[0], B[0], f), .15, K.lerp(A[1], B[1], f) + 52); };
    for (let k = 0; k < legs; k += 2) { const s = p(k), e = p(k + 2), d = e.clone().sub(s), yaw = K.face(d.x, d.z); Life.put({ move: 'shuttle', to: d, mphase: k * .1, mrate: .009 }, S => rover(S, K, s.x, s.y, s.z, yaw, { s: 1.4, color: 0xd8a83a, load: 0x5a6a70 })); }
  }

  const flash = glows(K, sheen);
  Life.done(4600);
  return { update(t, dt, cam, d) { Life.show(d); flash.visible = d < 5200; } };
}
