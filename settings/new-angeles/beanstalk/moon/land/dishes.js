// The Quiet Field: fourteen radio dishes on three arms of rail that all turn together, with a listening post where the
// arms meet. The place, its name and its story are INVENTED.
//
// Points are measured from the site's center: x east, z south. The tube passes 330 m to the east, a road 224 m away.

import { SITES } from '../layout.js';
import { figure } from './arena.js';
import { path, pose } from './docklands.js';

export const site = { ...SITES.dishes, accent: 0xffb561 };

const SLEW = 40, MOVE = 11, DISH = 13, HIGH = 17.5, WHITE = 0xe9e8e2, PANEL = 0xb9b7b0, D = Math.PI / 180;

export default async function build(K) {
  const { THREE, V, HUE, at, rnd, lerp, TAU, face } = K, [X, Z] = K.center, Y = at(X, Z), near = K.near(1100), smooth = THREE.MathUtils.smootherstep;
  const p = (x, z, h = 0) => new V(X + x, at(X + x, Z + z) + h, Z + z), AMBER = [1, .7, .36];

  // ---------- rails ----------

  // Three arms 120 degrees apart, one of them toward the tube. on(k, r, s) is a point r out along arm k and s across it.

  const ARMS = [-14, 106, 226].map(a => a * D), on = (k, r, s = 0, h = 0) => p(Math.cos(ARMS[k]) * r - Math.sin(ARMS[k]) * s, Math.sin(ARMS[k]) * r + Math.cos(ARMS[k]) * s, h);
  for (let k = 0; k < 3; k++) {
    const end = k === 1 ? 146 : 176, yaw = face(Math.cos(ARMS[k]), Math.sin(ARMS[k]));
    for (let r = 20; r < end; r += 12) for (const s of [-3.4, 3.4]) K.beam(on(k, r, s, .55), on(k, Math.min(end, r + 12), s, .55), .55, .5, { color: 0xb9bcc0, gloss: .7 });
    for (let r = 20; r < end; r += 12) K.beam(on(k, r, 0, .06), on(k, Math.min(end, r + 12), 0, .06), 11, .34, { color: HUE.dust, kind: 3, gloss: 0 });
    for (let r = 21.5; r < end; r += 3) { const c = on(k, r); near.box(c.x, c.y + .16, c.z, 9.4, .3, .9, { color: 0x55565a, yaw }); }
    { const c = on(k, end); K.box(c.x, c.y - .3, c.z, 9.6, 2.6, 1.2, { color: HUE.hazard, kind: 7, yaw }); K.beacon(on(k, end, 0, 3.4), HUE.ruby, { mode: 'pulse', rate: .25, size: 1, px: 3 }); }
    for (let r = 26; r < end; r += 10) for (const s of [-6.6, 6.6]) { const c = on(k, r, s); near.box(c.x, c.y - .2, c.z, .4, 1, .4, { color: HUE.iron }); K.beacon(on(k, r, s, .95), HUE.amber, { mode: 'chase', rate: .12, phase: r / 176 * .8, size: .7, px: 2.2 }); }
  }

  // ---------- the dishes ----------

  const seats = []; for (let k = 0; k < 3; k++) for (let i = 0; i < (k === 1 ? 4 : 5); i++) seats.push({ k, r: 36 + i * 32 });
  const N = seats.length, spots = seats.map(o => on(o.k, o.r)), yaws = seats.map(o => face(Math.cos(ARMS[o.k]), Math.sin(ARMS[o.k]))), blank = () => spots.map(q => new THREE.Matrix4().makeTranslation(q.x, q.y, q.z));

  // The carriage rolls on the rails and holds a round tower with a turning ring.

  spots.forEach((q, i) => {
    const yaw = yaws[i], c = Math.cos(yaw), s = Math.sin(yaw);
    K.box(q.x, q.y + 1.5, q.z, 9.6, 1.7, 9, { color: WHITE, kind: 4, yaw }).box(q.x, q.y + 3.1, q.z, 7, .5, 6.6, { color: HUE.iron, yaw });
    for (const a of [-3.4, 3.4]) for (const b of [-3, 3]) near.box(q.x + a * c - b * s, q.y + .7, q.z + a * s + b * c, 1, 1.3, 2.2, { color: HUE.basalt, yaw });
    K.drum(q.x, q.y + 3.5, q.z, 3, 2.2, 6.3, { seg: 16, color: WHITE, kind: 8, glow: .05 }).drum(q.x, q.y + 9.7, q.z, 2.9, 2.9, .7, { seg: 20, color: HUE.iron, gloss: .5 });
    K.box(q.x - 4.9 * c, q.y + 2, q.z - 4.9 * s, .3, .8, 3, { color: HUE.amber, glow: 2, yaw }); K.pool(q.x, q.z, 23, .42, [1, .82, .58]);
    near.box(q.x + 2.9 * c, q.y + 3.5, q.z + 2.9 * s, 1.5, 2.5, 1.5, { color: 0xc9ccd0, kind: 2, yaw });
  });

  // The fork turns about the tower, the bowl tips between its arms. The bowl points along +z when level.

  const fork = K.copies(S => {
    S.drum(0, 10.4, 0, 2.6, 2.6, 1, { seg: 16, color: 0xc9ccd0 }).box(0, 11.2, -.6, 10.4, 1.5, 2.6, { color: WHITE, kind: 8, glow: .05 });
    for (const e of [-1, 1]) S.beam(new V(e * 4.7, 11.8, -.6), new V(e * 4.7, HIGH + .6, 0), 1, 2, { color: WHITE, kind: 8, glow: .05 }).bar(new V(e * 3.8, HIGH, 0), new V(e * 5.6, HIGH, 0), .9, { color: HUE.iron, seg: 10, open: false });
  }, blank(), { moving: true, dist: 3400 });
  const curve = r => r * r / 34, FLOOR = 2.6;
  const shell = (flip, off) => { const g = new THREE.LatheGeometry([0, 1.6, 4, 6.6, 9.2, 11.4, DISH].map(r => new THREE.Vector2(Math.max(r, .01), curve(r) + off)), 36).rotateX(Math.PI / 2).translate(0, 0, FLOOR); if (flip) { const i = g.index.array; for (let t = 0; t < i.length; t += 3) [i[t], i[t + 1]] = [i[t + 1], i[t]]; g.computeVertexNormals(); } return g; };
  const bowl = K.copies(S => {
    S.add(shell(false, .02), { color: PANEL, gloss: .1, kind: 8, glow: .2 }).add(shell(true, -.3), { color: 0x9c9da0, gloss: .1, kind: 8, glow: .07 });
    S.add(new THREE.TorusGeometry(DISH, .2, 4, 36).translate(0, 0, FLOOR + curve(DISH) - .1), { color: WHITE, gloss: .3 });
  }, blank(), { moving: true });
  bowl.userData.far = true;
  const bones = K.copies(S => {
    const rim = (a, r, h = 0) => new V(Math.cos(a) * r, Math.sin(a) * r, FLOOR + curve(r) + h);
    S.bar(new V(0, 0, -1.6), new V(0, 0, FLOOR), 2.4, { r1: 1.7, color: 0xb9bcc0, seg: 14, open: false }).bar(new V(-4.2, 0, 0), new V(4.2, 0, 0), .8, { color: HUE.iron, seg: 10 }).box(0, -.9, -4.4, 3.4, 1.8, 2.6, { color: 0x8d9095, kind: 2 });
    for (const e of [-1, 1]) S.beam(new V(e * 1.2, 0, -1), new V(e * 1.2, 0, -4), .5, 1, { color: HUE.iron });
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; S.beam(rim(a, 1.8, -1.8), rim(a, 7, -.9), .22, .8, { color: 0xaeb1b5 }).beam(rim(a, 7, -.9), rim(a, 12.6, -.45), .2, .5, { color: 0xaeb1b5 }); }
    S.add(new THREE.TorusGeometry(7, .16, 4, 30).translate(0, 0, FLOOR + curve(7) - 1.1), { color: 0xaeb1b5 });
    for (let i = 0; i < 4; i++) S.bar(rim(i / 4 * TAU + .785, 10.6), new V(Math.cos(i / 4 * TAU + .785) * .9, Math.sin(i / 4 * TAU + .785) * .9, FLOOR + 10.4), .11, { color: WHITE, seg: 5 });
    S.bar(new V(0, 0, FLOOR + 9.9), new V(0, 0, FLOOR + 10.7), 1.7, { r1: 1.1, color: WHITE, seg: 14, open: false }).bar(new V(0, 0, FLOOR), new V(0, 0, FLOOR + 2.6), .9, { r1: .6, color: HUE.chalk, seg: 12, open: false });
  }, blank(), { moving: true, dist: 1900 });
  bones.instanceMatrix = bowl.instanceMatrix;

  // Amber lamps on the rim and the feed brighten while the field turns.

  const lamps = K.copies(S => { for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; S.box(Math.cos(a) * (DISH + .2), Math.sin(a) * (DISH + .2) - .35, FLOOR + curve(DISH), .7, .7, .7, { color: 0xffffff, glow: 3.4 }); } S.box(0, -.4, FLOOR + 10.9, .8, .8, .4, { color: 0xffffff, glow: 3.4 }); }, blank(), { moving: true, dist: 3400 });
  lamps.instanceMatrix = bowl.instanceMatrix;

  // ---------- the listening post ----------

  K.drum(X, Y - 2, Z, 19, 17.4, 2.6, { seg: 36, color: HUE.pad }).drum(X, Y + .6, Z, 11, 10.4, 5.4, { seg: 8, color: WHITE, kind: 4 }).drum(X, Y + 3, Z, 10.95, 10.85, 1.5, { seg: 8, open: true, color: HUE.amber, glow: 1.5 }).drum(X, Y + 6, Z, 11.6, 11.6, .7, { seg: 8, color: HUE.iron });
  K.drum(X, Y + 6.7, Z, 6, 5.6, 3.4, { seg: 16, color: WHITE, kind: 4 }).drum(X, Y + 7.6, Z, 6, 5.9, 1.4, { seg: 16, open: true, color: 0xffd9a0, glow: 1.7 }).dome(X, Z, 5.8, { type: 'geo', h: .8, color: WHITE, y: Y + 10, collar: .6 });
  for (const a of ARMS) { const b = a + 60 * D; K.lock(X + Math.cos(b) * 12, Z + Math.sin(b) * 12, face(Math.cos(b), Math.sin(b)), { s: .62, color: WHITE, y: Y + .5 }); K.pool(X + Math.cos(b) * 21, Z + Math.sin(b) * 21, 22, .55, AMBER); }
  K.pool(X, Z, 48, .55, AMBER); K.lattice(new V(X - 7, Y + 6.6, Z + 5), new V(X - 7, Y + 23, Z + 5), { w: .9, r: .08, color: WHITE, px: 1 }); K.beacon(new V(X - 7, Y + 24, Z + 5), HUE.ruby, { mode: 'pulse', rate: .25, size: 1.2, px: 3 });

  // Two bunk domes and a store by the road side.

  { const b = [[34, 36, 6], [47, 28, 4.6]]; K.tube([[X + 9, Z + 10], [X + 34, Z + 36]], 1.8, { color: WHITE, windows: true, bandColor: HUE.amber, nodes: false }); for (const [x, z, r] of b) { K.dome(X + x, Z + z, r, { type: 'hex', h: .62, color: WHITE, collar: 1.2, ring: 1.4, ringColor: HUE.amber, win: .7 }); K.pool(X + x + 6, Z + z, 20, .45, AMBER); } }
  for (let i = 0; i < 6; i++) { const c = p(56 + (i % 3) * 4.4, 38 + Math.floor(i / 3) * 4); near.box(c.x, c.y - .1, c.z, 3.4, 1.6 + (i % 2) * .9, 3, { color: [WHITE, 0x8fa3b0, HUE.amber][i % 3], kind: 2, yaw: .05 * i }); }

  // A sign to the tube asks for silence.

  { const c = p(150, 62), yaw = face(1, -.12); for (const e of [-1, 1]) K.bar(p(150, 62 + e * 14, -1), p(150, 62 + e * 14, 7.9), .3, { color: HUE.iron }); for (const h of [1.6, 7]) K.box(c.x - .4, c.y + h, c.z, 31, .35, .35, { color: HUE.iron, yaw }); K.letters('QUIET PLEASE', { at: new V(c.x + .3, c.y + 2.4, c.z), yaw, size: 3.5, color: HUE.amber, mode: 'lit', glow: 2, align: 'center' }); K.pool(c.x + 8, c.z, 22, .4, AMBER); }
  for (const [x, z, f, arms] of [[23, 10, 1, 0], [25, 12, 4, 0], [-18, 20, 2, 1], [40, 44, .4, 0], [66, -10, 5.4, 1], [-54, 96, 2.8, 0]]) { const c = p(x, z); figure(near, K, c.x, c.y, c.z, f, { s: 1.15, trim: HUE.amber, arms }); }

  // The crew rides pedal carts, because a motor would drown out the sky.

  const cart = K.copies(S => { S.box(0, .75, 0, 1.3, .25, 3, { color: HUE.amber }).box(0, 1, -.9, 1.2, .8, 1, { color: WHITE }).box(0, 1.3, 1.5, .5, .3, .2, { color: 0xfff0c8, glow: 5 }); for (const e of [-1, 1]) for (const b of [-1.1, 1.1]) S.bar(new V(e * .75, .55, b), new V(e * .95, .55, b), .55, { color: HUE.basalt, seg: 10, open: false }); figure(S, K, 0, .5, -.1, 0, { trim: HUE.amber, arms: 1 }); }, [new THREE.Matrix4(), new THREE.Matrix4()], { moving: true, dist: 1300 });
  const lane = path(K, [on(0, 24, 11), on(0, 90, 11), on(0, 168, 12), on(0, 180, 0), on(0, 168, -12), on(0, 90, -11), on(0, 30, -13), on(2, 34, 12), on(2, 100, 11), on(2, 168, 12), on(2, 179, 0), on(2, 168, -12), on(2, 90, -11), on(2, 30, -13), on(1, 36, 16)], { n: 300, bend: .5 });

  // ---------- the slew ----------

  // Every 40 seconds the field takes a new target, and all dishes swing to it at once. In between they follow the sky.

  const AIM = [[58, 38], [128, 56], [20, 30], [96, 70], [162, 34], [74, 48], [-24, 40], [110, 26]], aim = i => AIM[((i % AIM.length) + AIM.length) % AIM.length], m = new THREE.Matrix4(), e = new THREE.Euler(0, 0, 0, 'YXZ'), q4 = new THREE.Quaternion(), one = new V(1, 1, 1), hub = new V(), tint = new THREE.Color(), o = {};
  function slew(t) {
    for (let i = 0; i < N; i++) {
      const u = t / SLEW - i * .0006, k = Math.floor(u), c = (u - k) * SLEW, w = smooth(c, 0, MOVE), a = aim(k - 1), b = aim(k), az = lerp(a[0] + 2.4, b[0], w) + 2.4 * c / SLEW * w, el = lerp(a[1], b[1], w), s = spots[i];
      q4.setFromEuler(e.set(0, az * D, 0)); fork.setMatrixAt(i, m.compose(s, q4, one));
      q4.setFromEuler(e.set(-el * D, az * D, 0)); bowl.setMatrixAt(i, m.compose(hub.set(s.x, s.y + HIGH, s.z), q4, one));
      const on = c < MOVE ? .55 + .45 * Math.sin(t * 5) : .2; lamps.setColorAt(i, tint.set(HUE.lamp).multiplyScalar(on * 1.3));
    }
    fork.instanceMatrix.needsUpdate = bowl.instanceMatrix.needsUpdate = lamps.instanceColor.needsUpdate = true;
  }
  slew(20);

  // ---------- the card ----------

  K.place({
    name: 'The Quiet Field', kicker: 'Radio observatory', district: site.district, at: new V(X, Y + 36, Z), look: new V(X + 10, Y + 6, Z), pri: 2, view: { dist: 400, az: 48, pol: 66 },
    text: [
      'The Quiet Field is a radio observatory of fourteen dishes that work as one ear. They stand on three arms of rail in the plain west of Heinlein, where the hills hold back the city\'s radio noise. Every forty seconds the whole field swings to a new patch of sky, and the amber lamps brighten while it moves.',
      'Six astronomers and a cook live around the listening post in the middle. They get about on pedal carts, since any motor nearby shows up in the data. The tube-lev does too, so the night shift keeps a printed timetable on the wall and cuts each train out of the recording by hand. Visitors may come on the first Sunday of the month. Phones stay in a lead box by the door.',
    ],
  });

  return { update(t, dt, cam, d = 0) {
    if (d > 4200) return;
    slew(t); if (d > 1300) return;
    for (const i of [0, 1]) { lane.get(t / 330 + i * .43, o); pose(cart, i, o, { s: 1, pitch: -Math.atan(o.slope) }); }
    cart.instanceMatrix.needsUpdate = true;
  } };
}
