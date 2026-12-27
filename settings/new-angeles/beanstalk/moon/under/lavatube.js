// A natural lava tube that the bore cuts through, open on both sides of the track: smooth flow ledges, a rope bridge,
// strings of lamps, climbers on their ropes and a survey camp. The cave, its camp and its crew are INVENTED.
//
// It stands in the local space of workings() (sealed.js): x along the ride, y up, z out to the hint's side. The cave runs
// along s, LEAN off the z axis, so its far end shows ahead of the car on the hint's side.

import * as THREE from 'three';
import { workings } from './sealed.js';

const V = THREE.Vector3, { sin, cos, asin, max, min, abs, exp, atan2, sign, PI } = Math, TAU = PI * 2;
export const OPEN = { len: 48, sides: 'both', lo: -6.4, hi: 6.4, walk: true };

// The cave's section is an ellipse WIDE by HIGH about the height MID. Near the bore it is exact, so the two surfaces cut
// each other cleanly in the shader.

const LEAN = .56, SL = sin(LEAN), CL = cos(LEAN), WIDE = 13.5, HIGH = 10.2, MID = 1.6, LO = -2.35, FAR = 84;
const smooth = (a, b, v) => { const k = max(0, min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const mid = s => 7 * smooth(26, 84, abs(s)) * sin(abs(s) * .045 + (s > 0 ? 0 : 1.4));

// The wall at s and the angle t: its distance across the cave and its height.

function wall(s, t) {
  const loose = smooth(17, 27, abs(s)), c = cos(t), h = sin(t), y = MID + HIGH * h, big = 1 + loose * .12 * sin(s * .11 + 1);
  const shelf = [-4.2, -.8, 3.4].reduce((n, l, i) => { const d = y - l - .5 * sin(s * .07 + i * 2) ; return n + (d < 0 ? exp(d * 1.1) : exp(-d * 5)) * (1.9 - i * .3); }, 0);
  const lump = .35 * sin(s * .45 + t * 5) + .22 * sin(s * 1.1 - t * 9) + (h < -.55 ? .22 * abs(sin(s * 1.5 + 2.2 * sin(c * 5))) : 0);
  return [c * (WIDE * big - loose * (shelf * smooth(.05, .5, abs(c)) - lump)) + mid(s), y * (1 + loose * .06 * sin(s * .13)) + loose * lump * h];
}
const cave = (s, across, y) => [s * SL + across * CL, y, s * CL - across * SL];
const FLOOR = s => wall(s, -PI / 2 + .3)[1] + .1;

export default async function build(K, a) {
  const { rnd } = K, lamp = (s, x, y, c, r, o = {}) => ({ p: cave(s, x + mid(s), y), c, r, ...o }), HOT = [4.4, 2.7, 1.2], COOL = [1.5, 2.1, 2.8];
  const W = workings(K, a, {
    key: 'lavatube', hoops: [.5, .6, .74], fog: [.010, .0085, .0075], haze: .0075,
    lamps: [
      lamp(20, -8, 6, HOT, 17), lamp(24, 8, 5, HOT, 15), lamp(41, -5, 7, [4.8, 2.8, 1.2], 19), lamp(62, 3, 5, [5.4, 2.9, 1.1], 21), lamp(36, 5, -4, COOL, 13),
      lamp(-19, 7, 6, HOT, 17), lamp(-36, -5, 6, [4.8, 2.8, 1.2], 19), lamp(-60, 2, 4, COOL, 24), lamp(0, 0, 10, [1.7, 1.5, 1.3], 13),
    ],
    glsl: `
      if (k > 26.5) {
        if (length(vP.yz) < 6.4 && abs(vP.x) < 30.) discard;
        float along = vP.x * ${SL.toFixed(4)} + vP.z * ${CL.toFixed(4)}, run = vP.y * 1.5 + 1.2 * vn(vec2(along * .07, vP.y * .3)) + .3 * vn(vec2(along * .5, vP.y * 2.)), id = floor(run), f = run - id, fine = 1. - smoothstep(.08, .5, px);
        vec3 rock = mix(vec3(.105, .092, .088), vec3(.25, .135, .075), smoothstep(.35, .85, cell(vec2(id, 3.)) * .65 + .5 * vn(vec2(along * .13, vP.y * .5))));
        rock = mix(rock, vec3(.33, .27, .2), .55 * smoothstep(.75, 1., cell(vec2(id, 9.))));
        if (abs(n.y) > .7) { vec2 q = vec2(along, vP.x - vP.z); float rope = sin(q.x * 3.4 + 3. * vn(q * .35) + 1.4 * sin(q.y * .5)); rock = vec3(.13, .11, .1) * (.75 + .45 * rope * fine) + .05 * vn(q * 2.); }
        rock *= (.7 + .6 * vn(wall * 1.4)) * (1. - .45 * fine * smoothstep(.16, 0., f)) * (1. + fine * (.35 * vn(wall * 11.) - .17));
        float shine = pow(max(dot(n, normalize(eye + vec3(0., .55, 0.))), 0.), 14.);
        c = rock * (L * 1.5 + vec3(.034, .029, .027) * 2.) + L * shine * .07;
      } else if (k > 20.5 && k < 21.5) {
        float across = vP.x * ${CL.toFixed(4)} - vP.z * ${SL.toFixed(4)}, h = (vP.y - ${MID.toFixed(2)}) / ${HIGH.toFixed(2)};
        float e = across * across / ${(WIDE * WIDE).toFixed(2)} + h * h;
        if (e < .975) discard;
        c = mix(vec3(.9, .5, .2) * .16, c, smoothstep(.975, 1.07, e));
      }`,
  });
  const { D: S, B } = W, v = (x, y, z) => new V(x, y, z), at = (s, x, y) => v(...cave(s, x + mid(s), y)), T0 = asin(LO / B);

  // ---------- the bore ----------

  W.sheet(S, 60, 56, (u, w) => [-24 + 48 * u, B * sin(w * TAU), B * cos(w * TAU)], { color: 0xffffff, kind: 21 });
  for (let s = Math.ceil((a.s - 23.9) / 12) * 12; s < a.s + 24; s += 12) {
    const x = s - a.s, big = s % 72 === 0, w = big ? .7 : .34, o = { color: 0xc4e4ff, glow: big ? 1.5 : .95 }, arc = (t, r) => [r * sin(t), r * cos(t)];
    if (abs(x) < 20) continue;
    W.arch(S, x, w + .5, B - .1, B + .3, T0 - .02, PI - T0 + .02, 40, arc, { color: 0x3c4246, gloss: .5 });
    W.arch(S, x, w, B - .2, B - .1, T0, PI - T0, 40, arc, o);
  }
  for (const e of [-1, 1]) S.box(e * 22, B - .32, 0, 4, .3, .7, { color: 0x3c4246, gloss: .4 }).box(e * 22, B - .4, 0, 4, .1, .3, { color: 0xc4e4ff, glow: 1.6 });

  // A rail with small lamps along both edges of the deck where it crosses the cave.

  for (const e of [-1, 1]) {
    for (const h of [.5, 1]) S.bar(v(-19, LO + h, e * 5.85), v(19, LO + h, e * 5.85), .03, { color: 0xe0a020, gloss: .4 });
    for (let x = -19; x <= 19; x += 2) S.bar(v(x, LO, e * 5.85), v(x, LO + 1, e * 5.85), .03, { color: 0xe0a020, gloss: .4 }).box(x, LO + .1, e * 5.8, .3, .08, .06, { color: 0xffc27a, glow: 2.4 });
    S.box(0, LO - .5, e * 6.05, 40, .5, .16, { color: 0x4c5254, kind: 23 });
  }
  await K.rest();

  // ---------- the cave ----------

  W.sheet(S, 150, 60, (u, w) => { const s = (u - .5) * 2 * FAR; return cave(s, ...wall(s, w * TAU)); }, { color: 0xffffff, kind: 27 });
  for (const e of [-1, 1]) W.sheet(S, 3, 40, (u, w) => { const p = wall(e * FAR, w * TAU); return cave(e * (FAR + u * 2), mid(e * FAR) + (p[0] - mid(e * FAR)) * (1 - u), MID + (p[1] - MID) * (1 - u)); }, { color: 0xffffff, kind: 27 });
  await K.rest();

  // Lava icicles under the roof and blocks that fell from it.

  for (let i = 0; i < 90; i++) {
    const e = i % 2 ? 1 : -1, s = e * (15 + rnd() * 60), t = PI / 2 + (rnd() - .5) * 1.5, [x, y] = wall(s, t), l = .5 + rnd() ** 2 * 2.6;
    S.add(new THREE.ConeGeometry(.12 + l * .1, l, 6).rotateX(PI), { color: 0xffffff, kind: 27, at: cave(s, x, y - l / 2 + .25) });
  }
  for (let i = 0; i < 46; i++) {
    const e = i % 2 ? 1 : -1, s = e * (15 + rnd() * 58), x = (rnd() < .5 ? -1 : 1) * (4.5 + rnd() * 4.5), r = .3 + rnd() ** 3 * 1.9, g = new THREE.IcosahedronGeometry(r, 1), q = g.attributes.position;
    for (let j = 0; j < q.count; j++) { const k = .8 + .3 * sin(q.getX(j) * 5 / r + i) * cos(q.getZ(j) * 4 / r); q.setXYZ(j, q.getX(j) * k * 1.2, q.getY(j) * k * .8, q.getZ(j) * k); }
    g.computeVertexNormals(); S.add(g, { color: 0xffffff, kind: 27, at: cave(s, x + mid(s), FLOOR(s) + r * .3) });
  }
  await K.rest();

  // ---------- the lamps ----------

  // Cables with bulbs swing from hook to hook along both walls.

  const bulb = (p, r = .13, halo = 1.1) => { S.add(new THREE.IcosahedronGeometry(r, 1), { color: 0xffd9a0, glow: 5, at: p }); W.halo(p.toArray(), [.5, .3, .12], halo); };
  for (const e of [-1, 1]) for (const t of [.42, PI - .42]) {
    const hook = i => { const s = e * (14 + i * 7.5), [x, y] = wall(s, t); return v(...cave(s, x - sign(cos(t)) * .7, y)); };
    for (let i = 0; i < 8; i++) {
      const p = hook(i), q = hook(i + 1), f = k => p.clone().lerp(q, k).add(v(0, -1.5 * 4 * k * (1 - k), 0));
      for (let k = 0; k < 6; k++) S.bar(f(k / 6), f((k + 1) / 6), .03, { color: 0x17181a, seg: 3 });
      for (const k of [0, .2, .4, .6, .8]) bulb(f(k));
    }
  }

  // Work lamps on stands throw cones across the cave.

  for (const [s, x, tx, c] of [[27, 7, -9, [.2, .13, .06]], [46, -6.5, 8, [.2, .13, .06]], [-30, -6, 8, [.1, .13, .17]]]) {
    const f = FLOOR(s), p = at(s, x, f + 2.6), d = at(s + 5, tx, f + 9).sub(p);
    for (let i = 0; i < 3; i++) S.bar(p, p.clone().add(v(cos(i * 2.1) * .9, -2.7, sin(i * 2.1) * .9)), .045, { color: 0xd8a020, seg: 4 });
    S.box(p.x, p.y - .1, p.z, .7, .5, .7, { color: 0xffe6bc, glow: 5 }); W.halo(p.toArray(), c.map(n => n * 5), 2.6); W.cone(p.toArray(), d.toArray(), 17, 6, c, 4);
  }

  // ---------- the rope bridge ----------

  const BS = 33, SPAN = 9.6, deck = k => at(BS + 3 * (k - .5), (k - .5) * 2 * SPAN, 1.7 - 2.1 * 4 * k * (1 - k)), UP = v(0, 1, 0), ROPE = { color: 0xc8a468, seg: 4 };
  for (let i = 0; i < 40; i++) {
    const p = deck(i / 40), q = deck((i + 1) / 40), d = q.clone().sub(p).normalize(), side = v(d.z, 0, -d.x).multiplyScalar(.62), m = p.clone().lerp(q, .5);
    S.beam(m.clone().sub(side), m.clone().add(side), .3, .06, { color: i % 7 === 3 ? 0xc89058 : 0x8a5c34 });
    for (const e of [-1, 1]) {
      const o = side.clone().multiplyScalar(e), hand = k => deck(k).add(o).addScaledVector(UP, 1.15 + .5 * (2 * k - 1) ** 2);
      S.bar(p.clone().add(o), q.clone().add(o), .035, ROPE).bar(hand(i / 40), hand((i + 1) / 40), .035, ROPE);
      if (i % 2 === 0) S.bar(p.clone().add(o), hand(i / 40), .018, { ...ROPE, seg: 3 });
      if (i % 5 === 2 && e > 0) bulb(hand(i / 40), .1, .8);
    }
  }
  for (const k of [0, 1]) { const p = deck(k), o = (k - .5) * 3; for (const e of [-.7, .7]) S.bar(p.clone().add(v(e * SL, -1.6, e * CL)), p.clone().add(v(e * SL, 1.9, e * CL)), .1, { color: 0x8d8f8e, gloss: .5 }); const q = at(BS + o * .5, o * 6.8, 1.45); S.box(q.x, q.y - .5, q.z, 3.4, .5, 3.2, { yaw: LEAN, color: 0x7c766c, kind: 22 }); }
  await K.rest();

  // ---------- the camp ----------

  for (const [s, x, c, yaw] of [[52, 4.5, 0xe87a2c, .4], [58, -3.5, 0x3a9ab0, -.5], [64, 4, 0xe8b040, 1.1], [-46, 3.5, 0xe87a2c, .8]]) {
    const p = at(s, x, FLOOR(s) - .1);
    S.add(new THREE.SphereGeometry(2, 14, 7, 0, TAU, 0, PI / 2).scale(1, .85, 1.25).rotateY(yaw), { color: c, glow: .75, at: p });
    for (const r of [-.5, .5]) S.add(new THREE.TorusGeometry(2.03, .05, 4, 18, PI).scale(1, .85, 1).rotateY(yaw).translate(sin(yaw) * r * 2, 0, cos(yaw) * r * 2), { color: 0xf4ead8, at: p });
    W.halo([p.x, p.y + 1, p.z], [.34, .2, .08], 4.5);
  }
  for (let i = 0; i < 14; i++) { const s = i < 9 ? 46 + rnd() * 20 : -38 - rnd() * 14, p = at(s, (i % 2 ? 1 : -1) * (1.5 + rnd() * 5), FLOOR(s) - .1), h = .5 + rnd() * .6; S.box(p.x, p.y, p.z, h * 1.5, h, h * 1.1, { yaw: rnd() * 3, color: [0xd8862c, 0x6f7a80, 0x3a7a9a][i % 3], kind: 23, gloss: .4 }); }

  // A scanner on a tripod draws a line of light round the cave.

  const people = [[29, -3.5, 2.3, 0xd8d2c4, .2, 1.1], [30.5, -1.6, 3.6, 0xe0a04a, .15, .3], [50, 1, .5, 0xd8d2c4, 0, .4], [55, .5, 2.5, 0xe0a04a, .35, .8], [-24, 4, .2, 0xd8d2c4, 0, 1.3], [-26, 2, 1.2, 0xe0a04a, .2, .4], [-44, -1, 2.4, 0xd8d2c4, 0, .5]];
  for (const [s, x, yaw, suit, bend, arm] of people) { const p = at(s, x, FLOOR(s) - .05); W.person(S, p.x, p.y, p.z, yaw, { suit, bend, arm }); }
  for (let i = 0; i < 150; i++) { const s = (i % 2 ? 1 : -1) * (8 + rnd() * 44); W.mote(at(s, (rnd() - .5) * 18, -5 + rnd() * 13).toArray(), [.9, .62, .34]); }
  W.mesh(S);
  await K.rest();

  // ---------- what moves ----------

  // Climbers on fixed ropes. Each goes up and down a stretch of the wall and swings a little.

  const moving = [];
  for (const [s, e, y0, y1, suit, ph] of [[22.5, -1, -3, 4.5, 0xe8622a, 0], [27, -1, -1, 5.5, 0xd8d2c4, 2.4], [43, 1, -4, 4.8, 0xe0a04a, 1.1], [-21, 1, -3, 5, 0xe8622a, 3.4], [-34, -1, -4, 4, 0xd8d2c4, 5]]) {

    // The rope hangs clear of the ledges between the ends of the climb.

    let edge = 99;
    for (let k = -.6; k < .7; k += .05) edge = min(edge, abs(wall(s, e > 0 ? k : PI - k)[0]));
    const top = cave(s, e * (edge - .3), 9.4), foot = cave(s, e * (edge - .3), FLOOR(s)), p = cave(s, e * (edge - .65), y0), yaw = atan2(-CL * e, -SL * e);
    S.bar(v(...top), v(...foot), .035, { color: 0xf0e2b8, seg: 4 }).box(top[0], top[1] - .1, top[2], .5, .3, .5, { color: 0x8d8f8e, gloss: .6 }); W.mesh(S);
    W.person(S, p[0], p[1], p[2], yaw, { suit, bend: -.25, arm: 1.5, glow: 2.4 });
    S.bar(v(p[0], p[1] + .9, p[2]), v(top[0], p[1] + 1.7, top[2]), .03, { color: 0xe05a2a, seg: 4 }).add(new THREE.IcosahedronGeometry(.1, 1), { color: 0xffffff, glow: 7, at: [p[0], p[1] + 2.02, p[2]] });
    moving.push([W.mesh(S, p), t => { const k = .5 - .5 * cos(t * .22 + ph), step = .16 * abs(sin(t * 1.5 + ph)); return [p[0] + .12 * sin(t * .9 + ph), y0 + (y1 - y0) * k + step, p[2]]; }]);
  }

  // Two of the crew cross the bridge, and a pair walks the floor on the other side.

  const walk = (suit, f) => { W.person(S, 0, 0, 0, 0, { suit, arm: .5, glow: 2 }); const m = W.mesh(S, [0, 0, 0]); moving.push([m, f, true]); };
  const back = (t, T, ph) => { const k = ((t / T + ph) % 1 + 1) % 1; return k < .5 ? [k * 2, 1] : [2 - k * 2, -1]; };
  for (const [suit, T, ph] of [[0xe8622a, 32, 0], [0xd8d2c4, 32, .09]]) walk(suit, t => { const [k, d] = back(t, T, ph), p = deck(.03 + .94 * k); return [p.x, p.y + .05 * abs(sin(t * 5)), p.z, d]; });
  for (const [suit, T, ph, s0, s1] of [[0xe0a04a, 44, .2, 24, 66], [0xe8622a, 40, .6, -20, -60]]) walk(suit, t => { const [k, d] = back(t, T, ph), s = s0 + (s1 - s0) * k, p = at(s, 1.5, FLOOR(s)); return [p.x, p.y + .16 * abs(sin(t * 3)), p.z, d]; });
  const ahead = W.turn(0, 0, 0, 1), facing = atan2(ahead.x, ahead.z), last = moving.map(() => null), Q = new THREE.Quaternion(), d = new V();
  const api = W.done(t => moving.forEach(([m, f, faces], i) => {
    const [x, y, z] = f(t), p = W.spot(x, y, z);
    if (faces && last[i]) { d.copy(p).sub(last[i]); if (d.x * d.x + d.z * d.z > 1e-6) m.quaternion.slerp(Q.setFromAxisAngle(UP, atan2(d.x, d.z) - facing), .15); }
    m.position.copy(p); last[i] = p;
  }));

  // Nothing draws for a camera above ground.

  return { update(t, dt, cam) { if (cam && cam.position.y > K.at(cam.position.x, cam.position.z)) S.group.visible = false; else api.update(t, dt, cam); } };
}
