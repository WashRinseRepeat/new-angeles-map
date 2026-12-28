// A giant natural lava tube that the bore crosses on a viaduct, open on both sides of the track: lava benches along the
// walls, a channel down the floor, strings of lamps down both branches, and a survey camp whose scanner sends rings of
// light along the tube. The tube, its camp and its crew are INVENTED.
//
// It stands in the local space of workings() (sealed.js): x along the ride, y up, z out to the hint's side. The tube runs
// along s, LEAN off the z axis, so its branch on the hint's side opens ahead of the car.

import * as THREE from 'three';
import { workings } from './sealed.js';
import { ico } from '../solid.js';

const V = THREE.Vector3, { sin, cos, max, min, abs, exp, atan2, sign, PI } = Math, TAU = PI * 2;
export const OPEN = { len: 140, sides: 'both', lo: -6.4, hi: 6.4, walk: true };

// The tube's section is an ellipse WIDE across, HIGH above MID and DEEP below it, filled to a lava floor at FL. Where
// the bore cuts it the section is exact, so the two surfaces cut each other cleanly in the shader. The cut stays
// inside the window: x up to (WIDE + 6.4 sin LEAN) / cos LEAN = 68 m.

const LEAN = .3, SL = sin(LEAN), CL = cos(LEAN), WIDE = 63, HIGH = 28, DEEP = 34, MID = 4, FL = -24, FAR = 290, LO = -2.35, CAMP = 92, BS = 72;
const smooth = (a, b, v) => { const k = max(0, min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const smax = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return max(a, b) + h * h * k * .25; };

// Past the crossing the tube bends away and falls along +s. A drained lava channel winds down its floor.

const bend = s => -sign(s) * 34 * smooth(70, 280, abs(s));
const drop = s => -.05 * (s - max(-70, min(70, s)));
const chan = s => 7 * sin(s * .018);
const ground = (s, a) => { const u = (a - chan(s)) / 4.8, d = max(0, 1 - u * u); return FL + .35 * sin(s * .09 + a * .05) - 4.2 * d * d; };
const FLOOR = (s, a) => ground(s, a) + drop(s);

// The wall at s and the angle t: its place across the tube (with the bend) and its height.

function wall(s, t) {
  const c = cos(t), h = sin(t), y0 = MID + (h > 0 ? HIGH : DEEP) * h;
  const loose = 1 - (1 - smooth(30, 42, abs(s))) * (1 - smooth(8, 13, abs(y0))), big = 1 + .07 * smooth(40, 80, abs(s)) * sin(s * .023 + 1);
  const shelf = [-19.5, -11, 3].reduce((n, l, i) => { const d = y0 - l - 1.2 * sin(s * .031 + i * 2); return n + (d < 0 ? exp(d * .45) : exp(-d * 2.2)) * (3.2 - i * .6); }, 0);
  const lump = .8 * sin(s * .19 + t * 6) + .45 * sin(s * .47 - t * 13) + (h < -.3 ? .5 * abs(sin(s * .7 + 2.2 * sin(c * 7))) : 0);
  const a = c * (WIDE * big - loose * (shelf * smooth(.05, .5, abs(c)) - lump));
  return [a + bend(s), smax(y0 + loose * lump * h * .8, ground(s, a), 2.5) + drop(s)];
}
const cave = (s, across, y) => [s * SL + across * CL, y, s * CL - across * SL];

// Sheet parameters: more cells near the crossing along s, and on the floor round the section.

const ALONG = u => { const v = 2 * u - 1; return FAR * (.49 * v + .51 * v * v * v); };
const ROUND = w => -PI / 2 + PI * (2 * w - 1) + .4 * sin(TAU * w);

// The wall's place on side e (+1 or -1 across) at the height y.

function side(s, e, y) {
  let lo = -PI / 2, hi = PI / 2;
  for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (MID + (m > 0 ? HIGH : DEEP) * sin(m) + drop(s) < y) lo = m; else hi = m; }
  return wall(s, e > 0 ? lo : PI - lo);
}

const HOT = [4.4, 2.7, 1.2], COOL = [1.5, 2.1, 2.8], GREEN = [.15, 1, .5];
const lamp = (s, x, y, c, r) => ({ p: cave(s, x + bend(s), y), c, r });

export const prep = (K, a) => workings(K, a, {
  key: 'lavatube', hoops: [.5, .6, .74], fog: [.010, .0085, .0075], haze: .0045,
  lamps: [
    lamp(CAMP, -18, FLOOR(CAMP, -18) + 7, HOT.map(n => n * 1.6), 44), lamp(106, -32, FLOOR(106, -32) + 5, [5.4, 2.9, 1.1], 30),
    lamp(42, -50, -9, HOT, 34), lamp(58, 48, -8, HOT, 34), lamp(160, 0, FLOOR(160, 0) + 10, COOL.map(n => n * 1.4), 52),
    lamp(-46, 50, -9, HOT, 34), lamp(-78, -44, -12, [4.8, 2.8, 1.2], 34), lamp(-160, 8, FLOOR(-160, 8) + 10, COOL.map(n => n * 1.4), 52),
    { p: [-30, -15, 0], c: COOL, r: 28 }, { p: [30, -15, 0], c: COOL, r: 28 }, { p: [0, 24, 0], c: [3.4, 3, 2.6], r: 42 },
    { p: [-50, 8, 7], c: [2.6, 1.6, .7], r: 22 }, { p: [50, 8, -7], c: [2.6, 1.6, .7], r: 22 },
  ],
  glsl: `
    if (k > 26.5) {
      if (length(vP.yz) < 6.4 && abs(vP.x) < 70.) discard;
      float along = vP.x * ${SL.toFixed(4)} + vP.z * ${CL.toFixed(4)}, run = vP.y * .9 + 1.2 * vn(vec2(along * .05, vP.y * .2)) + .3 * vn(vec2(along * .4, vP.y * 1.5)), id = floor(run), f = run - id, fine = 1. - smoothstep(.08, .5, px);
      vec3 rock = mix(vec3(.105, .092, .088), vec3(.25, .135, .075), smoothstep(.35, .85, cell(vec2(id, 3.)) * .65 + .5 * vn(vec2(along * .1, vP.y * .35))));
      rock = mix(rock, vec3(.33, .27, .2), .55 * smoothstep(.75, 1., cell(vec2(id, 9.))));
      if (abs(n.y) > .7) { vec2 q = vec2(along, vP.x - vP.z); float rope = sin(q.x * 2.2 + 3. * vn(q * .25) + 1.4 * sin(q.y * .35)); rock = vec3(.13, .11, .1) * (.75 + .45 * rope * fine) + .05 * vn(q * 2.); }
      rock *= (.7 + .6 * vn(wall * 1.1)) * (1. - .45 * fine * smoothstep(.16, 0., f)) * (1. + fine * (.35 * vn(wall * 9.) - .17));

      // The lamp strings light a band along both walls, as far as they run.

      float bd = -34. * sign(along) * smoothstep(70., 280., abs(along)), dr = -.05 * (along - clamp(along, -70., 70.));
      vec2 sq = vec2(abs(vP.x * ${CL.toFixed(4)} - vP.z * ${SL.toFixed(4)} - bd) - 57.4, vP.y - dr + 8.5);
      L += vec3(1., .62, .28) * .55 * smoothstep(18., 30., abs(along)) * (1. - smoothstep(240., 262., abs(along))) / (1. + dot(sq, sq) * .01);
      float shine = pow(max(dot(n, normalize(eye + vec3(0., .55, 0.))), 0.), 14.);
      c = rock * (L * 1.5 + vec3(.034, .029, .027) * 2.) + L * shine * .07;

      // The scanner's rings run out both ways from the camp.

      float sp = fract(uTime / 15.) * 15., w = max(.08, px * 1.2), r1 = (along - ${CAMP.toFixed(1)} - 17. * sp) / w, r2 = (along - ${CAMP.toFixed(1)} + 17. * sp) / w;
      c += vec3(${GREEN.map(n => n.toFixed(2)).join(', ')}) * .6 * (exp(-r1 * r1) + exp(-r2 * r2)) * smoothstep(0., .6, sp) * (1. - smoothstep(11., 15., sp));
    } else if (k > 20.5 && k < 21.5) {
      float across = vP.x * ${CL.toFixed(4)} - vP.z * ${SL.toFixed(4)}, hy = vP.y - ${MID.toFixed(2)}, h = hy / (hy > 0. ? ${HIGH.toFixed(2)} : ${DEEP.toFixed(2)});
      float e = across * across / ${(WIDE * WIDE).toFixed(2)} + h * h;
      if (e < .985) discard;
      c = mix(vec3(.9, .5, .2) * .16, c, smoothstep(.985, 1.04, e));
    }`,
});

export default async function build(K, a, W = prep(K, a)) {
  const { rnd } = K;
  W.open(K);
  const { D: S, B } = W, v = (x, y, z) => new V(x, y, z), at = (s, x, y) => v(...cave(s, x + bend(s), y));

  // ---------- the bore and the viaduct ----------

  // The bore stays whole from the cut to the window's ends, and the crown light runs on to meet the cut.

  for (const e of [-1, 1]) {
    await W.wide(S, 9, 56, (u, w) => [e * (61 + 9 * u), B * sin(w * TAU), B * cos(w * TAU)], { color: 0xffffff, kind: 21 });
    S.box(e * 67.65, B - .32, 0, 4.7, .3, .7, { color: 0x3c4246, gloss: .4 }).box(e * 67.65, B - .4, 0, 4.7, .1, .3, { color: 0xc4e4ff, glow: 1.6 });
  }

  // Edge girders under both walkways, a box girder under the guideway's channel, and a lit strip along each side.

  const long = (w, h, d, o, p) => S.add(new THREE.BoxGeometry(w, h, d, Math.ceil(w / 6), 1, 1), { ...o, at: p });
  for (const e of [-1, 1]) {
    long(134, 2.25, 2.1, { color: 0x4c5254, kind: 23, gloss: .4 }, [0, -3.575, e * 5.05]);
    long(134, .2, .2, { color: 0xffc27a, glow: 2.2 }, [0, -3.1, e * 6.13]);
  }
  long(134, 1.6, 12.4, { color: 0x3c4246, kind: 23, gloss: .3 }, [0, -5.4, 0]);

  // A rail along both walkways: posts 6 m apart, each with a small lamp at its foot.

  for (const e of [-1, 1]) {
    for (let x = -66; x < 66; x += 12) for (const h of [.5, 1]) S.bar(v(x, LO + h, e * 5.85), v(x + 12, LO + h, e * 5.85), .035, { color: 0xe0a020, gloss: .4 });
    for (let x = -66; x <= 66; x += 6) S.bar(v(x, LO, e * 5.85), v(x, LO + 1, e * 5.85), .04, { color: 0xe0a020, gloss: .4 }).box(x, LO + .1, e * 5.8, .3, .08, .06, { color: 0xffc27a, glow: 2.4 });
  }

  // Four piers of cut stone stand on the floor, each two columns under a cap, lit from below the cap.

  for (const x of [-45, -15, 15, 45]) {
    S.box(x, -7.6, 0, 3.2, 1.45, 9.6, { color: 0x8a8478, kind: 22 }).box(x, -17.6, 0, 1.6, 1.2, 6.8, { color: 0x8a8478, kind: 22 });
    for (const e of [-1, 1]) {
      S.box(x, -31, e * 3.4, 2.4, 24.9, 2.2, { color: 0x8a8478, kind: 22 }).box(x, -9.4, e * 3.4, 2.56, .7, 2.36, { color: 0xe0a020, gloss: .3 });
      S.box(x + e * 1.42, -7.81, 0, .3, .26, .8, { color: 0xd8ecff, glow: 4.5 });
      W.cone([x + e * 1.42, -7.9, 0], [0, -1, 0], 15, 5, [.08, .11, .15], 4);
      W.halo([x + e * 1.42, -8.1, 0], [.3, .4, .55], 1.6);
    }
  }
  await W.flush(S);

  // ---------- the tube ----------

  // Four pieces along s, each its own mesh, so no step of the build runs long.

  for (const [u0, u1] of [[0, .25], [.25, .5], [.5, .75], [.75, 1]]) {
    await W.wide(S, 30, 104, (u, w) => { const s = ALONG(u0 + (u1 - u0) * u); return cave(s, ...wall(s, ROUND(w))); }, { color: 0xffffff, kind: 27 });
    await W.flush(S);
  }

  // The ends close in a choke of fallen rock, far down both branches.

  for (const e of [-1, 1]) await W.wide(S, 3, 104, (u, w) => { const s = e * FAR, p = wall(s, ROUND(w)), cx = bend(s), cy = MID - 6 + drop(s); return cave(e * (FAR + u * 3), cx + (p[0] - cx) * (1 - u), cy + (p[1] - cy) * (1 - u)); }, { color: 0xffffff, kind: 27 });

  // Blocks that fell from the roof lie about the floor, clear of the channel, the camp and the piers.

  const block = (s, x, r) => {
    const g = new THREE.IcosahedronGeometry(r, 1), q = g.attributes.position, i = rnd() * 9;
    for (let j = 0; j < q.count; j++) { const k = .8 + .3 * sin(q.getX(j) * 5 / r + i) * cos(q.getZ(j) * 4 / r); q.setXYZ(j, q.getX(j) * k * 1.2, q.getY(j) * k * .75, q.getZ(j) * k); }
    g.computeVertexNormals(); S.add(g, { color: 0xffffff, kind: 27, at: at(s, x, FLOOR(s, x) + r * .25) });
  };
  for (let i = 0, n = 0; i < 400 && n < 64; i++) {
    const s = (i % 2 ? 1 : -1) * (12 + rnd() * 250), x = (rnd() - .5) * 74, r = .5 + rnd() ** 3 * 3.6;
    if (abs(x - chan(s)) < 6 + r || abs(s - BS) < 9 || s > CAMP - 18 && s < CAMP + 22 && x < -6 && x > -38) continue;
    const lx = s * SL + x * CL; if (abs(s) < 40 && [-45, -15, 15, 45].some(p => abs(lx - p) < 4 + r)) continue;
    block(s, x, r); n++;
    if (n % 8 === 0) await K.rest();
  }
  await W.flush(S);

  // ---------- the lamps ----------

  // Cables with bulbs swing from hook to hook along both walls, just above the middle bench. Far down the tube only
  // the bulbs show, so no thin cable shimmers.

  const bulb = (p, r, halo, fine) => { S.add(ico(r, fine ? 1 : 0), { color: 0xffd9a0, glow: 5, at: p }); W.halo(p.toArray(), [.5, .3, .12], halo); };
  for (const e of [-1, 1]) for (const f of [-1, 1]) {
    const hook = i => { const s = e * (26 + i * 12), [x, y] = side(s, f, -8.5); return v(...cave(s, x - f * 1.2, y)); };
    for (let i = 0; i < 19; i++) {
      const p = hook(i), q = hook(i + 1), near = i < 6, sag = k => p.clone().lerp(q, k).add(v(0, -1.6 * 4 * k * (1 - k), 0));
      if (near) for (let k = 0; k < 6; k++) S.bar(sag(k / 6), sag((k + 1) / 6), .04, { color: 0x17181a, seg: 3 });
      for (const k of [0, .25, .5, .75]) bulb(sag(k), near ? .18 : .24, near ? 1.4 : 2.1, near);
    }
  }

  // Work lamps on stands throw cones across the floor and up the walls.

  for (const [s, x, ts, tx, ty, c] of [[86, -10, 100, -58, 8, [.2, .13, .06]], [104, -22, 128, 12, 6, [.2, .13, .06]], [-50, 22, -64, 56, -6, [.1, .13, .17]], [-92, -8, -104, -52, -4, [.2, .13, .06]]]) {
    const p = at(s, x, FLOOR(s, x) + 3.2), d = at(ts, tx, ty).sub(p);
    for (let i = 0; i < 3; i++) S.bar(p, p.clone().add(v(cos(i * 2.1) * 1.1, -3.3, sin(i * 2.1) * 1.1)), .06, { color: 0xd8a020, seg: 4 });
    S.box(p.x, p.y - .1, p.z, .8, .55, .8, { color: 0xffe6bc, glow: 5 }); W.halo(p.toArray(), c.map(n => n * 5), 3.2); W.cone(p.toArray(), d.toArray(), 30, 9, c, 4);
  }
  await W.flush(S);

  // ---------- the camp ----------

  for (const [s, x, c, yaw] of [[88, -20, 0xe87a2c, .4], [96, -28, 0x3a9ab0, -.5], [101, -17, 0xe8b040, 1.1], [82, -29, 0xe87a2c, .8]]) {
    const p = at(s, x, FLOOR(s, x) - .1);
    S.add(new THREE.SphereGeometry(3, 16, 7, 0, TAU, 0, PI / 2).scale(1, .85, 1.25).rotateY(yaw), { color: c, glow: .75, at: p });
    for (const r of [-.5, .5]) S.add(new THREE.TorusGeometry(3.04, .07, 4, 20, PI).scale(1, .85, 1).rotateY(yaw).translate(sin(yaw) * r * 3, 0, cos(yaw) * r * 3), { color: 0xf4ead8, at: p });
    W.halo([p.x, p.y + 1.5, p.z], [.34, .2, .08], 6.5);
  }
  const taken = [[88, -20, 4], [96, -28, 4], [101, -17, 4], [82, -29, 4], [CAMP, -12, 2.2], [88.5, -14.5, 1.2], [90.2, -16, 1.2], [98, -22, 1.2]];
  for (let i = 0, n = 0; i < 80 && n < 14; i++) {
    const s = CAMP - 12 + rnd() * 26, x = -12 - rnd() * 20; if (taken.some(([ts, tx, r]) => (s - ts) ** 2 + (x - tx) ** 2 < r * r)) continue; n++;
    const p = at(s, x, FLOOR(s, x) - .1), h = .5 + rnd() * .6; S.box(p.x, p.y, p.z, h * 1.5, h, h * 1.1, { yaw: rnd() * 3, color: [0xd8862c, 0x6f7a80, 0x3a7a9a][i % 3], kind: 23, gloss: .4 }); }

  // The scanner: a mast on a tripod with a green head, where the rings start.

  { const s = CAMP, x = -12, f = FLOOR(s, x), p = at(s, x, f + 6.2);
    for (let i = 0; i < 3; i++) S.bar(at(s + cos(i * 2.1) * 1.6, x + sin(i * 2.1) * 1.6, f), p.clone().add(v(0, -2.5, 0)), .07, { color: 0xd8d2c4, seg: 4 });
    S.bar(p.clone().add(v(0, -2.6, 0)), p, .09, { color: 0x8d8f8e, gloss: .5, seg: 5 }).add(ico(.42, 1), { color: 0x5cffa0, glow: 6, at: p });
    W.halo(p.toArray(), GREEN.map(n => n * .7), 3.5); }

  // A rope bridge crosses the lava channel by the camp.

  const SPAN = 8.5, CX = chan(BS), BANK = FLOOR(BS, CX + SPAN + 1) + .4, UP = v(0, 1, 0), ROPE = { color: 0xc8a468, seg: 4 };
  const deck = k => at(BS + 2 * (k - .5), CX + (k - .5) * 2 * SPAN, BANK - 1.4 * 4 * k * (1 - k));
  for (let i = 0; i < 34; i++) {
    const p = deck(i / 34), q = deck((i + 1) / 34), d = q.clone().sub(p).normalize(), wide = v(d.z, 0, -d.x).multiplyScalar(.62), m = p.clone().lerp(q, .5);
    S.beam(m.clone().sub(wide), m.clone().add(wide), .3, .06, { color: i % 7 === 3 ? 0xc89058 : 0x8a5c34 });
    for (const e of [-1, 1]) {
      const o = wide.clone().multiplyScalar(e), hand = k => deck(k).add(o).addScaledVector(UP, 1.15 + .5 * (2 * k - 1) ** 2);
      S.bar(p.clone().add(o), q.clone().add(o), .035, ROPE).bar(hand(i / 34), hand((i + 1) / 34), .035, ROPE);
      if (i % 2 === 0) S.bar(p.clone().add(o), hand(i / 34), .018, { ...ROPE, seg: 3 });
      if (i % 5 === 2 && e > 0) bulb(hand(i / 34), .12, .9, true);
    }
  }
  for (const k of [0, 1]) { const p = deck(k); for (const e of [-.7, .7]) S.bar(p.clone().add(v(e * SL, -2.4, e * CL)), p.clone().add(v(e * SL, 1.9, e * CL)), .1, { color: 0x8d8f8e, gloss: .5 }); }

  // Crew at the camp and two under the viaduct at a pier's foot.

  const crew = [[88.5, -14.5, 2.3, 0xd8d2c4, .2, 1.1], [90.2, -16, 3.6, 0xe0a04a, .15, .3], [98, -22, .5, 0xd8d2c4, 0, .4]];
  for (const [s, x, yaw, suit, bend_, arm] of crew) { const p = at(s, x, FLOOR(s, x) - .05); W.person(S, p.x, p.y, p.z, yaw, { suit, bend: bend_, arm }); }
  for (const [lx, lz, yaw, suit, arm] of [[-12.5, 7, 1.3, 0xd8d2c4, 1.3], [-11, 8.6, 4.2, 0xe0a04a, .4]]) {
    const s = lx * SL + lz * CL, x = lx * CL - lz * SL; W.person(S, lx, FLOOR(s, x) - .05, lz, yaw, { suit, arm });
  }
  for (let i = 0; i < 130; i++) { const s = (rnd() - .5) * 90; W.mote(at(s, (rnd() - .5) * 80, -20 + rnd() * 30).toArray(), [.9, .62, .34]); }
  await W.flush(S);

  // ---------- what moves ----------

  // Climbers on fixed ropes. Each goes up and down a stretch of the wall and swings a little. The rope hangs clear of
  // the benches between the ends of the climb.

  const moving = [], climbs = [[-4, -1, -8, 1, 0xe8622a, 0], [4, 1, -7, 2, 0xd8d2c4, 2.4], [40, -1, -17, -5, 0xe0a04a, 1.1], [-40, 1, -15, -4, 0xe8622a, 3.4], [80, -1, -16, -6, 0xd8d2c4, 5]];
  const ropes = climbs.map(([s, e, y0, y1]) => {
    let edge = 99;
    for (let y = y0 - 1; y < max(3, y1 + 4.5); y += .5) edge = min(edge, abs(side(s, e, y)[0] - bend(s)));
    return [cave(s, e * (edge - .3) + bend(s), max(2.5, y1 + 4)), cave(s, e * (edge - .3) + bend(s), FLOOR(s, e * (edge - .3))), cave(s, e * (edge - .65) + bend(s), y0)];
  });
  for (const [top, foot] of ropes) S.bar(v(...top), v(...foot), .04, { color: 0xf0e2b8, seg: 4 }).box(top[0], top[1] - .1, top[2], .5, .3, .5, { color: 0x8d8f8e, gloss: .6 });
  await W.flush(S);
  for (const [i, [, e, y0, y1, suit, ph]] of climbs.entries()) {
    await K.rest();
    const [top, , p] = ropes[i], yaw = atan2(-CL * e, -SL * e);
    W.person(S, p[0], p[1], p[2], yaw, { suit, bend: -.25, arm: 1.5, glow: 2.4 });
    S.bar(v(p[0], p[1] + .9, p[2]), v(top[0], p[1] + 1.7, top[2]), .03, { color: 0xe05a2a, seg: 4 }).add(ico(.12, 1), { color: 0xffffff, glow: 7, at: [p[0], p[1] + 2.02, p[2]] });
    moving.push([W.mesh(S, p), t => { const k = .5 - .5 * cos(t * .22 + ph), step = .16 * abs(sin(t * 1.5 + ph)); return [p[0] + .12 * sin(t * .9 + ph), y0 + (y1 - y0) * k + step, p[2]]; }]);
  }
  await K.rest();

  // Two of the crew cross the rope bridge, one walks the camp and one walks the floor under the viaduct.

  const walk = (suit, f) => { W.person(S, 0, 0, 0, 0, { suit, arm: .5, glow: 2 }); const m = W.mesh(S, [0, 0, 0]); moving.push([m, f, true]); };
  const back = (t, T, ph) => { const k = ((t / T + ph) % 1 + 1) % 1; return k < .5 ? [k * 2, 1] : [2 - k * 2, -1]; };
  for (const [suit, T, ph] of [[0xe8622a, 32, 0], [0xd8d2c4, 32, .09]]) walk(suit, t => { const [k, d] = back(t, T, ph), p = deck(.03 + .94 * k); return [p.x, p.y + .05 * abs(sin(t * 5)), p.z, d]; });
  for (const [suit, T, ph, s0, s1, x] of [[0xe0a04a, 44, .2, 78, 110, -8], [0xe8622a, 40, .6, -14, -54, -14]]) walk(suit, t => { const [k, d] = back(t, T, ph), s = s0 + (s1 - s0) * k, p = at(s, x, FLOOR(s, x)); return [p.x, p.y + .16 * abs(sin(t * 3)), p.z, d]; });
  const ahead = W.turn(0, 0, 0, 1), facing = atan2(ahead.x, ahead.z), last = moving.map(() => null), Q = new THREE.Quaternion(), d = new V();
  const api = W.done(t => moving.forEach(([m, f, faces], i) => {
    const [x, y, z] = f(t), p = W.spot(x, y, z);
    if (faces && last[i]) { d.copy(p).sub(last[i]); if (d.x * d.x + d.z * d.z > 1e-6) m.quaternion.slerp(Q.setFromAxisAngle(UP, atan2(d.x, d.z) - facing), .15); }
    m.position.copy(p); last[i] = p;
  }));

  // Nothing draws for a camera above ground.

  return { update(t, dt, cam) { if (cam && cam.position.y > K.at(cam.position.x, cam.position.z)) S.group.visible = false; else api.update(t, dt, cam); } };
}
