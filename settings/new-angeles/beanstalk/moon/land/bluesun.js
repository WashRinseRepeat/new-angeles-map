// Blue Sun Primary Fusion Plant: a reactor dome whose buttresses end in a crown of rays, turbine halls, radiator fins,
// curtains of falling coolant, solar fields and a guarded fence. Weyland owns it. Shapes, the logo and the liquid metal
// radiator are INVENTED.

import { SITES } from '../layout.js';
import { dress, embers, figure, glows, train } from './melange.js';
import { oct } from '../solid.js';

export const site = { ...SITES.bluesun, accent: 0x3a8cff };

// Curtain i hangs at z = Z + CZ(i) and leaves its lip LIP(i) above the plant's floor. Curtain 0 is the front one, to the
// south. One curtain at a time shuts for OFF seconds, a new one every TURN seconds. The clock repeats after WRAP
// seconds, and every pattern has a whole number of beats in that time, so the repeat does not show.

const N = 3, HALF = 150, G = 1.62, TROUGH = 7, OFF = 15, TURN = 64, WRAP = N * TURN * 5;
const CZ = i => -186 - i * 72, LIP = i => 112 + i * 28, f1 = v => v.toFixed(1);

const BLUE = 0x3a8cff, PALE = 0x9cc8ff, STEEL = 0x4a5564, NAVY = 0x27344a, CERAMIC = 0xa9b0b8, PIPE = 0x5b6b7e;

const NOISE = `
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p, float n) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float a = mod(i.y, n), b = mod(i.y + 1., n); return mix(mix(hash(vec2(i.x, a)), hash(vec2(i.x + 1., a)), f.x), mix(hash(vec2(i.x, b)), hash(vec2(i.x + 1., b)), f.x), f.y); }`;
const FLOW = `float open(float t0, float id) { float c = mod(t0 - id * ${TURN}., ${N * TURN}.); return step(${OFF}., c); }`;

export default async function build(K) {
  const { THREE, V, HUE, P, at, rnd, lerp, ring, face, TAU } = K, [X, Z] = K.center, Y = at(X, Z), D = Math.PI / 180;

  // Points by angle (degrees from east toward south) and distance from the reactor.

  const pt = (a, r) => [X + Math.cos(a * D) * r, Z + Math.sin(a * D) * r], out = a => new V(Math.cos(a * D), 0, Math.sin(a * D));

  // Scales the glow of the shape just added by k(x, y, z) at each corner.

  const shade = (S, k) => { const g = S.parts[S.parts.length - 1], q = g.attributes.position, l = g.attributes.aLook; for (let i = 0; i < q.count; i++) l.setY(i, l.getY(i) * k(q.getX(i), q.getY(i), q.getZ(i))); };
  const near = K.near(1300);

  K.place({
    name: 'Blue Sun Primary Fusion Plant', kicker: 'Power', district: site.district, at: P(X, 70, Z - 60), pri: 1,
    view: { get dist() { return innerWidth < innerHeight ? 1300 : 860; }, az: 34, pol: 76 },
    text: [
      'The Blue Sun Primary Fusion Plant supplies most of Heinlein\'s electricity. Twelve buttresses climb the reactor dome and end above it in a crown of rays, with a blue lens glowing in the center. Pulses of light run up the buttresses day and night. The reaction chamber is only about two meters wide, and most of the dome is shielding.',
      'The reactor burns helium-3 mined from the regolith, which is stored in the frosted tanks near the gate. Four turbine halls point at the dome, each with a round window that shows its rotor turning. Behind them the plant sheds its waste heat through three curtains of liquid metal. The metal falls glowing from high trusses into troughs, and in lunar gravity a drop takes about twelve seconds to come down.',
      'Blue Sun is a Weyland company, though the signs do not mention it. Guards patrol a double fence with a watchtower at each corner. The solar fields outside add power while the Sun is up. Through the two weeks of lunar night the reactor carries the load alone, and electricity costs more.',
    ],
  });

  // ---------- the reactor ----------

  const R = 100, FLOOR = Y + 26;
  K.drum(X, Y - 3, Z, 146, 142, 9, { seg: 48, color: HUE.block, kind: 2, gloss: .1 });
  K.drum(X, Y + 6, Z, 127, 121, 20, { seg: 48, color: HUE.patch, kind: 4 });
  K.drum(X, FLOOR, Z, 114, 112, 2.2, { seg: 48, color: NAVY, kind: 2 });
  const dome = K.dome(X, Z, R, { type: 'rib', h: .74, y: FLOOR + 1, collar: 10, ribs: 24, color: 0x7d858d, ribColor: STEEL });
  dress(K, dome, { bays: 12, turn: Math.PI / 12, color: 0x4a5564, pipe: PIPE, patch: [0x6a737c, 0x8f979e, 0x59626c], lamp: PALE });
  for (const [y, r, g] of [[Y + 8.4, 127, 1.5], [FLOOR + 8.2, 103.6, 1.9]]) K.add(new THREE.CylinderGeometry(r, r, 1.5, 60, 1, true), { color: BLUE, glow: g, at: [X, y, Z] });

  // Twelve buttresses climb the shell and end above it as the rays of a crown. A line of light runs up each one.

  const eye = dome.apex - 7, veins = [];
  ring(12, (a, i) => {
    const o = new V(Math.cos(a), 0, Math.sin(a)), s = new V(-o.z, 0, o.x), long = i % 2 === 0, q = (r, y) => new V(X + o.x * r, y, Z + o.z * r);
    const path = [q(151, Y - 1), q(131, Y + 25)];
    for (let k = 0; k <= 5; k++) { const b = lerp(.2, 1.1, k / 5); path.push(q(R * Math.cos(b) + 5, dome.top + dome.H * Math.sin(b) + 4)); }
    path.push(q(41, eye + 14), q(long ? 60 : 50, eye + (long ? 46 : 30)));
    for (let k = 0; k < path.length - 1; k++) {
      const last = k === path.length - 2, w = lerp(8, 4, k / 7);
      K.beam(path[k], path[k + 1], last ? 2.6 : w, last ? 3.4 : lerp(13, 6, k / 7), { color: k < 1 ? HUE.block : STEEL, kind: 2, gloss: .35 });
      const u = path[k + 1].clone().sub(path[k]).normalize(), n = new V().crossVectors(u, s).normalize(); if (n.dot(o) < 0) n.negate();
      const h = last ? 1.9 : lerp(6.7, 3.2, k / 7);
      if (k > 0) veins.push([path[k].clone().addScaledVector(n, h), path[k + 1].clone().addScaledVector(n, h), last]);
    }
    K.box(X + o.x * 152, Y - 3, Z + o.z * 152, 15, 9, 22, { color: HUE.basalt, kind: 2, yaw: a - Math.PI / 2 });
    K.beacon(path[path.length - 1].clone().add(new V(0, 1.6, 0)), long ? PALE : BLUE, { size: long ? 2.6 : 1.8, mode: 'pulse', rate: .12, phase: i / 12 });
  });

  // The blue lens in the crown, under its cage. It is the plant's emblem from above.

  K.drum(X, eye - 3, Z, 44, 42, 8, { seg: 36, color: NAVY, kind: 2, open: true });
  // Pulses climb the lines on the buttresses, and the plasma turns in the lens.

  const core = K.part(S => {
    for (const [a, b, last] of veins) S.beam(a, b, 1.3, .6, { color: BLUE, glow: last ? 2.2 : 1 });
    S.add(new THREE.SphereGeometry(38, 40, 10, 0, TAU, 0, Math.PI / 2).scale(1, .5, 1), { color: BLUE, glow: 1.5, at: [X, eye + 1, Z] });
  });
  core.material = K.lit(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), { look: true, key: 'bluesun core', head: `
    float bn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(cell(i), cell(i + vec2(1., 0.)), f.x), mix(cell(i + vec2(0., 1.)), cell(i + 1.), f.x), f.y); }`, emit: `
    vec3 q = vWP - vec3(${X.toFixed(1)}, ${eye.toFixed(1)}, ${Z.toFixed(1)}); float r = length(q.xz), breath = .85 + .15 * sin(uTime * .9);
    if (r < 39. && q.y > .5) {
      float tw = uTime * .5 + 5. / (1. + r * .09), c = cos(tw), s = sin(tw); vec2 p = mat2(c, -s, s, c) * q.xz * .13;
      float n = bn(p + vec2(uTime * .3, 0.)) * .6 + bn(p * 2.7 - vec2(0., uTime * .5)) * .4, f = pow(1. - abs(n * 2. - 1.), 4.);
      totalEmissiveRadiance = (vec3(.05, .2, .85) * (.5 + n) + vec3(.4, .75, 1.3) * f + vec3(.6, .9, 1.4) * exp(-r * r / 60.)) * .62 * breath;
    } else {
      float h = q.y + 100., w = fract(h / 150. - uTime * .16), pulse = exp(-pow((w - .5) * 9., 2.));
      totalEmissiveRadiance = totalEmissiveRadiance * (.5 + 1.1 * pulse) + vec3(.35, .5, .6) * pulse * vLook.y;
    }` });
  ring(12, a => { const q = b => new V(X + Math.cos(a) * 39 * Math.cos(b), eye + 1.4 + 20 * Math.sin(b), Z + Math.sin(a) * 39 * Math.cos(b)); for (let k = 0; k < 4; k++) K.beam(q(k * .36), q(k * .36 + .37), 1, 1, { color: NAVY }); });
  K.drum(X, eye + 19.6, Z, 7, 6, 2.4, { seg: 18, color: NAVY, kind: 2 });
  K.crew(X, Z, dome, { n: 7 });

  // The name runs round a sign ring that hangs in front of the buttresses, above the roofs of the turbine halls.

  const SR = 128, SY = Y + 40;
  K.drum(X, SY, Z, SR, SR, 15, { seg: 72, open: true, color: 0x0d131c, kind: 2 }); K.drum(X, SY, Z, SR - 1.4, SR - 1.4, 15, { seg: 72, open: true, color: NAVY, kind: 2 });
  for (const h of [-.6, 15]) { K.drum(X, SY + h, Z, SR + .7, SR + .7, .9, { seg: 72, open: true, color: BLUE, glow: 1.5 }); K.add(new THREE.RingGeometry(SR - 3, SR + 1.4, 72).rotateX(-Math.PI / 2), { color: STEEL, kind: 2, at: [X, SY + h + (h > 0 ? .9 : 0), Z] }); }
  ring(24, a => { const o = new V(Math.cos(a), 0, Math.sin(a)), q = (r, h) => new V(X + o.x * r, SY + h, Z + o.z * r); K.beam(q(SR - 1.6, 13), q(103, 13), 1.4, 1.8, { color: STEEL }); K.beam(q(SR - 1.6, 1), q(112, -4), 1.2, 1.6, { color: STEEL }); K.beam(q(SR + .5, 0), q(SR + .5, 15), .9, .7, { color: STEEL }); });
  for (const a of [20, 84, 154, 235, 305]) {
    K.letters('BLUE SUN', { at: new V(X + Math.cos(a * D) * (SR + 1), SY + 7.5, Z + Math.sin(a * D) * (SR + 1)), yaw: face(Math.cos(a * D), Math.sin(a * D)), size: 10, mode: 'lit', color: PALE, glow: 1.5, around: SR + 1 });
    for (const e of [-19, 19]) { const [x, z] = pt(a + e, SR + 1), yaw = face(Math.cos((a + e) * D), Math.sin((a + e) * D)); K.add(new THREE.RingGeometry(2.2, 3.4, 20).rotateY(-yaw), { color: BLUE, glow: 2, at: [x, SY + 7.5, z] }); for (let k = 0; k < 8; k++) K.add(new THREE.PlaneGeometry(.7, 1.6).translate(0, 4.8, 0).rotateZ(k * TAU / 8).rotateY(-yaw), { color: BLUE, glow: 2, at: [x, SY + 7.5, z] }); }
  }

  // The plinth carries doors, pipes, vents and rooms between the buttresses.

  for (let i = 0; i < 12; i++) for (let k = -4; k <= 4; k++) {
    const a = 15 + i * 30 + k * 2.3, [x, z] = pt(a, 125.4), yaw = a * D - Math.PI / 2, y = Y + 10;
    if (k === 0) { K.box(x, Y + 6, z, 7, 9, 3, { color: HUE.basalt, yaw }); K.box(pt(a, 127)[0], Y + 6, pt(a, 127)[1], 5, 7, .5, { color: HUE.hazard, kind: 7, yaw }); K.box(pt(a, 127.6)[0], Y + 15.6, pt(a, 127.6)[1], 7, .5, 1.6, { color: PALE, glow: 2.2, yaw }); }
    else for (let r = 0; r < 3; r++) if (rnd() < .7) K.box(x, y + r * 4.6, z, 2.6, 1.5, 2.6 - r * .3, rnd() < .75 ? { color: rnd() < .3 ? HUE.amber : PALE, glow: .4 + rnd() * .8, yaw } : { color: 0x11151b, yaw });
    if (Math.abs(k) === 3) near.bar(new V(pt(a, 127.6)[0], Y + 6, pt(a, 127.6)[1]), new V(pt(a, 122)[0], Y + 26, pt(a, 122)[1]), .7, { color: PIPE, gloss: .5 });
  }

  // ---------- turbine halls ----------

  // Barrel halls point at the reactor like rays. Each ends in a round window with its turbine running behind it.

  const rotors = [];
  [[-9, 118], [50, 104], [118, 104], [190, 118]].forEach(([deg, len], i) => {
    const o = out(deg), s = new V(-o.z, 0, o.x), yaw = face(o.x, o.z), r0 = 158, W = 19, mid = r0 + len / 2;
    const c = (r, side, h) => new V(X + o.x * r + s.x * side, Y + h, Z + o.z * r + s.z * side), m = c(mid, 0, 0), turn = g => g.rotateY(-yaw);
    K.box(m.x, Y - 3, m.z, W * 2 + 8, 7, len + 6, { color: HUE.block, kind: 2, yaw });
    K.add(turn(new THREE.CylinderGeometry(W, W, len, 28, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2)), { color: i % 2 ? 0x6d757d : 0x606a74, kind: 4, at: [m.x, Y + 9, m.z] });
    for (const k of [-1, 1]) { const w = c(mid, k * (W - .2), 0); K.box(w.x, Y + 4, w.z, .8, 5.6, len, { color: HUE.patch, win: 1.3, yaw }); }
    for (let k = 0; k <= 8; k++) {
      const r = r0 + 3 + k * (len - 6) / 8;
      K.add(turn(new THREE.TorusGeometry(W + .7, 1.1, 4, 20, Math.PI)), { color: STEEL, gloss: .45, at: c(r, 0, 9) });
      for (const e of [-1, 1]) { const f = c(r, e * (W + .7), 0); K.box(f.x, Y + 3, f.z, 2.2, 6.4, 3, { color: HUE.basalt, yaw }); }
    }

    // A raised roof light with blue panes runs along the ridge.

    K.box(m.x, Y + 27, m.z, 8, 3.6, len - 10, { color: NAVY, kind: 2, yaw });
    for (const k of [-1, 1]) { const w = c(mid, k * 4.2, 28); K.box(w.x, w.y, w.z, .5, 1.8, len - 14, { color: BLUE, glow: 1.6, yaw }); }
    K.box(m.x, Y + 30.7, m.z, 10, .9, len - 8, { color: STEEL, kind: 2, yaw });
    for (let k = 0; k < 4; k++) { const v = c(r0 + len * (.2 + k * .2), 0, 31.5); K.drum(v.x, v.y, v.z, 2.4, 1.8, 5, { seg: 12, color: CERAMIC }); }

    // The front has a wall, a ring, the glowing chamber behind the rotor, a door and a number.

    const e = c(r0 + len - 1.2, 0, 9), F = d => e.clone().addScaledVector(o, d);
    K.add(turn(new THREE.CircleGeometry(W - .6, 28, 0, Math.PI)), { color: STEEL, kind: 2, at: F(0) });
    for (let k = 0; k < 9; k++) {
      const a0 = (k + .08) / 9 * Math.PI, w = Math.PI / 9 * .84;
      K.add(turn(new THREE.RingGeometry(10.2, W - 2, 4, 1, a0, w)), { color: k % 3 === 1 ? 0xffc890 : 0x6fb0ff, glow: k % 3 === 1 ? .5 : .62, at: F(.25) });
      const q = (r, a) => F(.6).addScaledVector(s, -Math.cos(a) * r).add(new V(0, Math.sin(a) * r, 0)); near.bar(q(9, a0 - .03), q(W - 1, a0 - .03), .32, { color: CERAMIC, gloss: .4 });
    }
    K.add(turn(new THREE.TorusGeometry(13.8, .22, 4, 30, Math.PI)), { color: CERAMIC, gloss: .4, at: F(.7) });
    const hub = F(1).add(new V(0, 8.6, 0));
    K.add(turn(new THREE.CircleGeometry(7.6, 28)), { color: BLUE, glow: 1.5, at: hub });
    K.add(turn(new THREE.TorusGeometry(8, 1.1, 6, 30)), { color: CERAMIC, gloss: .5, at: hub.clone().addScaledVector(o, .5) });
    rotors.push([hub.clone().addScaledVector(o, .9), yaw]);

    // A walkway hangs on each flank with lamps, rails and crew. A pipe rack runs beside it on trestles, joined to the hall.

    for (const k of [-1, 1]) {
      const a = c(r0 + 6, k * 21.8, 13), b = c(r0 + len - 5, k * 21.8, 13), L = len - 11, rail = (h, e) => near.bar(a.clone().addScaledVector(s, k * e).add(new V(0, h, 0)), b.clone().addScaledVector(s, k * e).add(new V(0, h, 0)), .1, { color: HUE.hazard, seg: 3 });
      K.beam(a, b, 3.2, .4, { color: STEEL, kind: 2 }); K.beam(a.clone().addScaledVector(s, k * 1.65), b.clone().addScaledVector(s, k * 1.65), .2, .22, { color: PALE, glow: .8 }); rail(1.1, 1.5); rail(2, 1.5);
      for (let u = 0; u <= L; u += 7) { const p = a.clone().lerp(b, u / L); near.box(p.x + s.x * k * 1.5, p.y, p.z + s.z * k * 1.5, .16, 2, .16, { color: HUE.hazard }); near.bar(p, p.clone().addScaledVector(s, -k * 2.6).add(new V(0, -3, 0)), .18, { color: STEEL, seg: 4 }); }
      for (const u of [.18, .43, .66, .9]) { const p = a.clone().lerp(b, u + rnd() * .06); near.box(p.x, p.y + .2, p.z, .7, 1.5, .5, { color: rnd() < .5 ? HUE.chalk : 0xe0a030, yaw }); near.box(p.x, p.y + 1.75, p.z, .5, .55, .5, { color: PALE, glow: 1.2, yaw }); }
      for (const [e, h, r, col] of [[27, 8.6, 1.1, PIPE], [30, 8.4, .8, 0x8a5a3c], [32.2, 8.2, .55, 0x9aa8b4]]) K.bar(c(r0 + 8, k * e, h), c(r0 + len - 8, k * e, h), r, { color: col, gloss: .45, seg: 9, open: false });
      for (let u = 12; u < len - 8; u += 15) { for (const e of [26, 33]) { const p = c(r0 + u, k * e, 0); K.bar(new V(p.x, at(p.x, p.z) - 1, p.z), new V(p.x, Y + 7.4, p.z), .35, { color: STEEL, seg: 4 }); } K.beam(c(r0 + u, k * 25.4, 7), c(r0 + u, k * 33.6, 7), .7, .7, { color: STEEL }); }
      for (const u of [.25, .55, .8]) { const p = c(r0 + len * u, k * 27, 8.6), q = c(r0 + len * u, k * (W - .5), 11); K.bar(p, q, .8, { color: PIPE, gloss: .45, seg: 8 }); K.add(new THREE.TorusGeometry(1.2, .25, 5, 12).rotateX(Math.PI / 2), { color: 0xc23a30, at: p.clone().add(new V(0, 2, 0)) }); near.bar(p, p.clone().add(new V(0, 2, 0)), .18, { color: STEEL }); }
      K.beacon(c(r0 + len - 4, k * 21.8, 16.5), HUE.amber, { size: .9, mode: 'pulse', rate: .5, phase: i * .3 + k * .25 }); K.beacon(c(r0 + len - 8, k * 33.6, 10), HUE.ruby, { size: .7, mode: 'blink', rate: .4, phase: i * .2 });
    }
    const d = c(r0 + len + 4, 0, 0);
    K.lock(d.x, d.z, yaw, { s: 1.5, y: Y - .2 });
    K.letters(`TURBINE ${i + 1}`, { at: F(.1).add(new V(0, -2, 0)).addScaledVector(s, 12), yaw, size: 1.5, mode: 'lit', color: PALE });
    for (const k of [-8, 8]) { const a = c(118, k, 22), b = c(r0 + 6, k, 22); K.bar(a, b, 2.6, { color: PIPE, gloss: .5, seg: 12 }); for (const u of [.3, .7]) K.bar(a.clone().lerp(b, u), a.clone().lerp(b, u + .04), 3.2, { color: HUE.basalt, seg: 12, open: false }); }
    const f = c(r0 + len + 24, 0, 0); K.pool(f.x, f.z, 52, .5);
    for (const k of [-1, 1]) for (const u of [.25, .75]) { const q = c(r0 + len * u, k * 30, 0); K.pool(q.x, q.z, 40, .4, [.35, .6, 1]); }
  });
  await K.rest();
  const blades = K.copies(S => { for (let k = 0; k < 9; k++) S.add(new THREE.BoxGeometry(1.5, 6.2, .35).rotateY(.5).translate(0, 3.9, 0).rotateZ(k / 9 * TAU), { color: 0x10161f, gloss: .7 }); S.add(new THREE.CylinderGeometry(1.5, 1.5, .8, 14).rotateX(Math.PI / 2), { color: STEEL }); }, rotors.map(() => new THREE.Matrix4()), { moving: true });

  // ---------- curtains ----------

  // Two sheets per curtain, 3 m apart, give it depth from the side. The index holds both draw orders, north to south
  // and south to north, and update() picks the one that suits the camera.

  const pos = [], info = [], order = [];
  for (let i = N - 1; i >= 0; i--) for (const s of [-1, 1]) {
    const b = pos.length / 3, h = LIP(i) - TROUGH, y = Y + LIP(i), z = Z + CZ(i) + s * 1.5;
    for (const [x, d] of [[-HALF, 0], [HALF, 0], [HALF, h], [-HALF, h]]) { pos.push(X + x, y - d, z); info.push(x + (s + 1) * 400, d, i, h); }
    order.push([b, b + 2, b + 1, b, b + 3, b + 2]);
  }
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  cg.setAttribute('aC', new THREE.Float32BufferAttribute(info, 4));
  cg.setIndex([...order.flat(), ...order.slice().reverse().flat()]);
  const curtains = new THREE.Mesh(cg, new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'attribute vec4 aC; varying vec4 vC; void main() { vC = aC; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uTime; varying vec4 vC;
      ${FLOW} ${NOISE}
      void main() {
        // A drop that is d below the lip left it sqrt(2 d / g) seconds ago. Everything is a pattern in that moment t0, so
        // it speeds up and stretches on the way down.

        float x = vC.x, d = max(vC.y, 0.), fall = sqrt(2. * d / ${G}), t0 = uTime - fall, id = vC.z;
        if (open(t0, id) < .5) discard;
        float v = sqrt(2. * ${G} * d) + .6, px = max(fwidth(vC.x), length(vec2(dFdx(vC.y), dFdy(vC.y)))), seed = id * 57.;
        float heat = exp(-fall / 4.2);

        // Every curtain falls in panels with open gaps between them, set off from the curtain in front.

        float bay = abs(fract(((x > 400. ? x - 800. : x) + 26. * id) / 50.) - .5) * 50., gap = 1. - smoothstep(21.5 - fall * .22, 22.6, bay);
        float veil = noise(vec2(x / 21. + seed, t0 * .55), ${f1(WRAP * .55)}), thread = noise(vec2(x / 1.9 + seed, t0 * .5), ${f1(WRAP * .5)}), clump = noise(vec2(x / 4.2 + seed, t0 * 2.5), ${f1(WRAP * 2.5)});
        float fine = 1. - smoothstep(.6, 2.4, px), body = .52 + .5 * veil;
        body *= mix(1., .45 + 1.1 * thread, .35 + .5 * fine);
        body *= mix(1., .55 + .9 * clump, 1. - smoothstep(2., 7., px * 3. / max(v * .4, 1.)));
        vec3 col = mix(vec3(.02, .035, .075), vec3(.02, .12, .6), smoothstep(.1, .36, heat));
        col = mix(col, vec3(.2, .56, 1.25), smoothstep(.34, .95, heat));
        col *= .4 + .8 * body;
        float lip = exp(-d / 1.8);
        col += vec3(.6, .85, 1.2) * lip * .8;
        float a = clamp(mix(.2, .9, smoothstep(.05, .6, heat)) * (.3 + body) + lip, 0., .95);
        a *= gap * smoothstep(${HALF}., ${HALF - 3}., abs(x > 400. ? x - 800. : x));
        gl_FragColor = vec4(col, a);
      }`,
  }));
  curtains.userData.noShadow = true;
  curtains.renderOrder = 4;
  curtains.userData.far = core.userData.far = true;
  K.group.add(curtains);

  // Drops that hit the trough bounce up and fall back slowly.

  const DROPS = 700, dp = new Float32Array(DROPS * 3), dr = new Float32Array(DROPS * 4);
  for (let i = 0; i < DROPS; i++) { const c = i % N; dp.set([X + (rnd() * 2 - 1) * (HALF - 4), Y + TROUGH, Z + CZ(c) + (rnd() - .5) * 5], i * 3); dr.set([rnd(), 2 + 4 * rnd() ** 2, (rnd() - .5) * 1.8, c], i * 4); }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  dg.setAttribute('aR', new THREE.BufferAttribute(dr, 4));
  const splash = new THREE.Points(dg, new THREE.ShaderMaterial({
    uniforms: { uTime: curtains.material.uniforms.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 aR; uniform float uTime; varying float vK; ${FLOW}
      void main() {
        float life = ${f1(WRAP)} / floor(${f1(WRAP * G / 2)} / aR.y + .5), s = fract(uTime / life + aR.x) * life, on = open(uTime - s - 13., aR.w);
        vec4 m = viewMatrix * vec4(position + vec3(aR.z * .4 * s, aR.y * s - ${G / 2} * s * s, aR.z * s), 1.);
        gl_Position = projectionMatrix * m;
        float size = 330. / -m.z;
        gl_PointSize = clamp(size, 1.2, 9.); vK = on * smoothstep(.3, 2.2, size) * (1. - .6 * s / life);
      }`,
    fragmentShader: 'varying float vK; void main() { float r = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.3, .7, 1.5) * vK * smoothstep(.5, .2, r), 1.); }',
  }));
  splash.frustumCulled = false;
  splash.userData.noShadow = true;
  splash.renderOrder = 5;
  K.group.add(splash);

  // The curtains light the iron near them. uLit holds the strength of each one.

  const uLit = { value: new Float32Array(N).fill(1) }, iron = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
  iron.userData.uniforms = { uLit, uO: { value: new V(X, Y, Z) } };
  K.lit(iron, {
    look: true, key: 'bluesun iron', head: `uniform float uLit[${N}]; uniform vec3 uO;`, emit: `
    vec3 p = vWP - uO, n = normalize(vWN) * (gl_FrontFacing ? 1. : -1.), blue = vec3(0.);
    for (int i = 0; i < ${N}; i++) {
      float f = float(i), top = ${f1(LIP(0))} + ${f1(LIP(1) - LIP(0))} * f;
      vec3 to = vec3(clamp(p.x, -${HALF}., ${HALF}.) - p.x, clamp(p.y, top - 60., top - 2.) - p.y, ${f1(CZ(0))} - ${f1(CZ(0) - CZ(1))} * f - p.z);
      float l = max(length(to), .5);
      blue += vec3(.12, .42, 1.) * uLit[i] * (.1 + .9 * max(dot(n, to / l), 0.)) / (1. + l * l / 1100.);
    }
    totalEmissiveRadiance += (diffuseColor.rgb + .015) * blue * 2.6;`,
  });
  const rig = K.part(A => {
    for (const k of [-1, 1]) {
      const cx = X + k * (HALF + 17);

      // Each truss ends in a tower: two tapered legs, cross braces, a machine house and stays against the pull.

      for (let i = 0; i < N; i++) {
        const z = Z + CZ(i), h = LIP(i), top = Y + h;
        for (const e of [-1, 1]) A.beam(new V(cx + k * 7, Y - 3, z + e * 15), new V(cx, top - 2, z + e * 6), 5, 6, { color: i % 2 ? STEEL : NAVY, kind: 2, gloss: .4 });
        for (let j = 0; j < 5; j++) {
          const q = (u, e) => new V(cx + k * 7 * (1 - u), Y + h * u, z + e * lerp(15, 6, u));
          A.beam(q(j / 5, -1), q((j + 1) / 5, 1), 1.6, 1.6, { color: STEEL }); A.beam(q(j / 5, 1), q((j + 1) / 5, -1), 1.5, 1.5, { color: STEEL }); A.beam(q(j / 5, 1), q(j / 5, -1), 2, 2, { color: NAVY });
        }
        A.box(cx, top - 3, z, 27, 14, 30, { color: NAVY, kind: 2, win: .7 });
        A.box(cx, top + 11.2, z, 30, 1.3, 33, { color: STEEL, kind: 2 });
        A.box(cx + k * 5, top + 12.6, z - 4, 11, 5, 13, { color: STEEL, kind: 2 });
        A.box(cx, top - 4.6, z + 15.5, 25, 1.2, .5, { color: BLUE, glow: 1.6 });
        A.box(cx + k * 13.9, top - 1, z, .5, 1.2, 22, { color: BLUE, glow: 1.6 });
        for (const e of [-7, 7]) A.tie(new V(cx + k * 12, top, z + e), cx + k * (62 + i * 9), z + e, .45, .7);
        A.box(cx, Y - 3, z, 26, 6, 40, { color: HUE.basalt, kind: 2 });
        K.beacon(new V(cx, top + 14, z), i === N - 1 ? HUE.ruby : PALE, { size: 1.6, mode: i === N - 1 ? 'blink' : 'steady', rate: .5, phase: 0 });
      }

      // Hot pipes leave the plinth and climb the outside of the front tower from step to step.

      for (const e of [0, 6]) {
        const px = cx - k * (17 + e), pts = [new V(X + k * (62 + e), Y + 16, Z - 106), new V(px, Y + 16 + e, Z + CZ(0) + 26), new V(px, Y + LIP(0) - 6, Z + CZ(0) + 20)];
        for (let i = 1; i < N; i++) pts.push(new V(px, Y + LIP(i) - 6, Z + CZ(i) + 20));
        for (let i = 0; i < pts.length - 1; i++) { A.bar(pts[i], pts[i + 1], 2, { color: PIPE, gloss: .5, seg: 10 }); A.add(new THREE.SphereGeometry(2.3, 10, 6), { color: PIPE, gloss: .5, at: pts[i + 1] }); }
      }
    }

    // The trusses carry the hot header and its slot. The troughs under them catch the metal.

    for (let i = 0; i < N; i++) {
      const y0 = Y + LIP(i) + 4, y1 = y0 + 10, z = Z + CZ(i), W = 4.6, B = 12, L = HALF + 4, x = b => X + lerp(-L, L, b / B);
      for (const s of [-1, 1]) for (const y of [y0, y1]) A.beam(new V(X - L, y, z + s * W), new V(X + L, y, z + s * W), 1.7, 1.7, { color: STEEL, gloss: .4 });
      for (let b = 0; b <= B; b++) {
        for (const s of [-1, 1]) { A.beam(new V(x(b), y0, z + s * W), new V(x(b), y1, z + s * W), .9, .9, { color: STEEL }); if (b < B) A.beam(new V(x(b % 2 ? b : b + 1), y0, z + s * (W + .1)), new V(x(b % 2 ? b + 1 : b), y1, z + s * (W + .1)), .8, .8, { color: STEEL }); }
        A.beam(new V(x(b), y1 + .2, z - W), new V(x(b), y1 + .2, z + W), .8, .8, { color: STEEL });
        if (b % 2) A.box(x(b), y1 + 1, z + 3, 1, 1, 1, { color: PALE, glow: 2.6 });
      }
      A.bar(new V(X - L, Y + LIP(i) + 2.2, z), new V(X + L, Y + LIP(i) + 2.2, z), 2, { color: PIPE, gloss: .4, seg: 10 });
      for (const s of [-1, 1]) A.beam(new V(X - HALF, Y + LIP(i) + .3, z + s * 2.4), new V(X + HALF, Y + LIP(i) + .3, z + s * 2.4), .5, 1.8, { color: CERAMIC });
      const T = HALF + 5;
      for (const s of [-1, 1]) A.beam(new V(X - T, Y + TROUGH - 1, z + s * 8), new V(X + T, Y + TROUGH - 1, z + s * 8), 1.4, 6.4, { color: CERAMIC, kind: 2 });
      A.box(X, Y + TROUGH - 4, z, T * 2 - 1, 1, 15, { color: CERAMIC });
      A.box(X, Y + TROUGH - 2.7, z, T * 2 - 2, .7, 14.4, { color: 0x123a8a, glow: .5, gloss: .1 });
      for (let b = 0; b <= 10; b++) A.box(X + lerp(-T + 6, T - 6, b / 10), Y - 3, z, 3, TROUGH - .8, 15.4, { color: HUE.basalt });
      for (let b = -2; b <= 2; b++) K.pool(X + b * 66, z + 20, 80, .3, [.12, .38, 1]);
    }
  });
  rig.material = iron;
  rig.userData.noShadow = false;

  // ---------- radiator fins ----------

  // White fins in ranks on both flanks. The coolant line at the foot is hot, so each fin glows there and fades upward.

  const chalk = new THREE.Color(HUE.chalk);
  for (const k of [-1, 1]) for (let j = 0; j < 7; j++) {
    const z = Z - 356 + j * 34, x0 = X + k * 330, y = at(x0, z), H = 25 - Math.abs(j - 3) * 2.5;
    for (let i = 0; i < 3; i++) {
      const x = x0 + (i - 1) * 40;
      K.add(new THREE.BoxGeometry(37, H, .7).translate(0, H / 2, 0), { color: HUE.chalk, gloss: .1, at: [x, y + 4, z] });
      K.add(new THREE.BoxGeometry(36, H * .55, 1.1, 1, 3, 1).translate(0, H * .275, 0), { color: BLUE, glow: .75, at: [x, y + 4.1, z] });
      shade(K, (a, b) => Math.max(0, 1 - (b - y - 4.1) / (H * .55)) ** 1.6);
      { const g = K.parts[K.parts.length - 1], p = g.attributes.position, c = g.attributes.color; for (let v = 0; v < p.count; v++) { const u = Math.min(1, (p.getY(v) - y - 4.1) / (H * .55)); c.setXYZ(v, lerp(c.getX(v), chalk.r, u), lerp(c.getY(v), chalk.g, u), lerp(c.getZ(v), chalk.b, u)); } }
      for (const e of [-12, 0, 12]) K.box(x + e, y + 3.8, z, .8, H + .8, 1.7, { color: STEEL });
      for (const e of [-14, 14]) K.box(x + e, y - 2, z, 2, 6.4, 3, { color: HUE.basalt });
    }
    K.bar(new V(x0 - 62, y + 3.4, z), new V(x0 + 62, y + 3.4, z), 1.2, { color: PIPE, seg: 8 });
    K.box(x0 - k * 66, y - 2, z, 7, 13, 11, { color: NAVY, kind: 2, win: 1 });
    if (j % 2 === 0) K.pool(x0, z, 90, .28, [.2, .45, 1]);
    if (j < 6) K.bar(new V(x0 - k * 66, y + 8, z), new V(x0 - k * 66, y + 8, z + 34), 1.6, { color: PIPE, seg: 8 });
  }

  // ---------- solar fields ----------

  // Panels stand on arcs round the plant and all face the Sun, which stays low over the plain.

  const mirrors = [], q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2 + 8 * D, 0)), one = new V(1, 1, 1);
  for (const [a0, a1, r0, r1] of [[100, 157, 352, 490], [168, 200, 330, 490]]) for (let r = r0, n = 0; r <= r1; r += 25, n++) {
    const step = 17 / r / D;
    for (let a = a0 + (n % 2) * step / 2; a <= a1; a += step) { const [x, z] = pt(a, r); mirrors.push(new THREE.Matrix4().compose(new V(x, at(x, z), z), q, one)); }
    for (let a = a0 + 6; a <= a1; a += 14) { const [x, z] = pt(a, r + 12); if (n % 2) K.pool(x, z, 34, .3, [.4, .65, 1]); }
  }
  K.copies(S => {
    S.box(0, -1, -.75, 1.1, 8, 1, { color: HUE.basalt }); S.box(0, -1, -.4, 4, 1.5, 3, { color: HUE.basalt });
    S.add(new THREE.BoxGeometry(12.6, 8.4, .3).rotateX(-.09), { color: HUE.foil, gloss: .5, at: [0, 6.6, 0] });
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) S.add(new THREE.PlaneGeometry(3.8, 3.8).translate((i - 1) * 4.1, (j - .5) * 4.1, .32).rotateX(-.09), { color: (i + j) % 2 ? 0x14264e : 0x1a3266, gloss: .95, glow: .1, at: [0, 6.6, 0] });
    S.box(0, 10.95, .3, 12.6, .3, .4, { color: BLUE, glow: 1.1, kind: 6 });
  }, mirrors);

  // ---------- fence ----------

  // Two lines of posts with lit wire, a watchtower at each corner and one gate to the south.

  const corners = [[34, 338], [206, 300], [318, 196], [424, 60], [440, -180], [404, -404], [-404, -404], [-440, -180], [-316, -70], [-306, 130], [-200, 288], [-34, 338]].map(([x, z]) => [X + x, Z + z]);
  const WAYS = [20 * D, 163 * D];
  for (let c = 0; c < corners.length - 1; c++) {
    const [ax, az] = corners[c], [bx, bz] = corners[c + 1], L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 15), yaw = face(-(bz - az), bx - ax);
    for (let i = 0; i < n; i++) {
      const p = k => [lerp(ax, bx, k), lerp(az, bz, k)], [x, z] = p(i / n), [u, w] = p((i + 1) / n), a = Math.atan2((z + w) / 2 - Z, (x + u) / 2 - X);
      K.box((x + u) / 2, at(x, z) - 1, (z + w) / 2, L / n, 2, 1.6, { color: HUE.block, yaw });
      K.box(x, at(x, z), z, .7, 7.4, .9, { color: STEEL, yaw });
      if (WAYS.some(g => Math.abs(a - g) < .03)) continue;
      for (const [h, g] of [[6.9, 2], [4.6, 1.1], [2.4, .9]]) K.bar(P(x, h, z), P(u, h, w), .12, { color: BLUE, glow: g, px: h > 6 ? 1.1 : .7, gone: h > 6 ? 0 : 2200 });
      if (i % 3 === 1) K.pool(x, z, 30, .42, [.45, .68, 1]);
    }
    if (c === 0) continue;
    const y = at(ax, az), f = face(ax - X, az - Z), b = Math.atan2(az - Z, ax - X);
    for (const [e, g] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) K.beam(new V(ax + e * 4, y - 1, az + g * 4), new V(ax + e * 2.6, y + 16, az + g * 2.6), .7, .7, { color: STEEL });
    K.box(ax, y + 15.6, az, 8, 5.4, 8, { color: NAVY, kind: 2, yaw: f });
    K.box(ax, y + 18, az, 8.5, 1.5, 8.5, { color: HUE.white, glow: 1.3, yaw: f });
    K.box(ax, y + 21.1, az, 9.6, .7, 9.6, { color: STEEL, kind: 2, yaw: f });
    K.beacon(new V(ax, y + 24, az), HUE.ruby, { size: 1, mode: 'blink', rate: .4, phase: c / 12 });
    K.pool(ax + Math.cos(b) * 26, az + Math.sin(b) * 26, 46, .5, [.7, .84, 1]);
  }

  // ---------- the gate, the road and the forecourt ----------

  const gz = Z + 338, road = (pts, w) => { for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 14); for (let j = 0; j < n; j++) K.beam(P(lerp(ax, bx, j / n), -.05, lerp(az, bz, j / n)), P(lerp(ax, bx, (j + 1) / n), -.05, lerp(az, bz, (j + 1) / n)), w, .7, { color: 0x2c2d30, gloss: .3 }); } };
  road([[X, Z + 494], [X, Z + 160]], 15);
  road([[X + 6, Z + 248], [X + 70, Z + 257], [X + 128, Z + 245]], 9);
  for (let i = 0; i < 9; i++) for (const k of [-1, 1]) { const z = Z + 196 + i * 34; K.box(X + k * 10.5, at(X, z) - .5, z, .5, 5, .5, { color: STEEL }); K.box(X + k * 9.8, at(X, z) + 4.5, z, 2, .4, .7, { color: HUE.white, glow: 2.4 }); if (k > 0) K.pool(X, z, 32, .7, [1, .86, .66]); }
  for (const k of [-1, 1]) {
    const x = X + k * 24, y = at(x, gz);
    K.box(x, y - 1, gz, 22, 14, 16, { color: HUE.patch, kind: 4, win: 1.2 });
    K.box(x, y + 13.2, gz, 25, 1.6, 19, { color: NAVY, kind: 2 });
    K.box(x, y + 11, gz + 9.7, 24, 1, .4, { color: BLUE, glow: 1.8 });
    K.box(X + k * 6, at(X, gz) + 1.6, gz + 6, 11, .7, .5, { color: HUE.hazard, kind: 7 });
  }
  K.box(X, Y + 13.4, gz, 28, 2.6, 9, { color: NAVY, kind: 2 });

  // The sign by the road shows half a blue sun with its rays over the name. The logo is INVENTED.

  const logo = (p, yaw, s) => {
    const r = new V(Math.cos(yaw), 0, Math.sin(yaw)), f = new V(-Math.sin(yaw), 0, Math.cos(yaw)), w = (a, b, d) => p.clone().addScaledVector(r, a * s).add(new V(0, b * s, 0)).addScaledVector(f, d);
    K.add(new THREE.CircleGeometry(4.4 * s, 28, 0, Math.PI).rotateY(-yaw), { color: BLUE, glow: 2, at: w(0, 0, .3) });
    for (let i = 0; i < 9; i++) { const a = (i + .5) / 9 * Math.PI, l = i % 2 ? 9.2 : 7.6; K.beam(w(Math.cos(a) * 5.6, Math.sin(a) * 5.6, .3), w(Math.cos(a) * l, Math.sin(a) * l, .3), .75 * s, .3, { color: PALE, glow: 1.7 }); }
  };
  const [sx, sz] = [X + 66, Z + 356], sy = at(sx, sz), sw = -.5;
  K.box(sx, sy - 1, sz, 50, 17, 5, { color: HUE.basalt, kind: 2, yaw: sw });
  K.box(sx, sy - 1, sz, 54, 3, 9, { color: HUE.block, kind: 2, yaw: sw });
  K.letters('BLUE SUN', { at: new V(sx - Math.sin(sw) * 2.5, sy + 9, sz + Math.cos(sw) * 2.5), yaw: sw, size: 7.6, mode: 'lit', color: PALE, glow: 2.4 });
  logo(new V(sx, sy + 16.4, sz), sw, 1.7);
  K.pool(sx + 8, sz + 22, 50, .6, [.4, .65, 1]);

  // The control house has stepped slabs with lit bands. A pad and the helium tanks lie beside it.

  {
    const [x, z] = [X + 98, Z + 219], y = at(x, z), yaw = -.42;
    [[46, 10, 26, 0, HUE.crete], [38, 7, 21, 10.2, HUE.patch], [24, 6, 15, 17.4, HUE.crete]].forEach(([w, h, d, up, color], i) => {
      K.box(x, y - 1 + up, z, w, h, d, { color, kind: 4, win: 1.4, yaw });
      K.box(x, y - 1 + up + h, z, w + 2.4, .9, d + 2.4, { color: NAVY, kind: 2, yaw });
      if (i < 2) K.box(x, y + up + h - 2, z, w + .8, .5, d + .8, { color: BLUE, glow: 1.3, yaw });
    });
    K.bar(new V(x, y + 22, z), new V(x, y + 44, z), .35, { px: 1.2 });
    K.beacon(new V(x, y + 45, z), HUE.ruby, { size: 1.3, rate: .5 });
    K.pool(x + 14, z + 26, 50, .45);
  }
  {
    const x = X + 258, z = Z + 128, y = K.pad(x, z, 27, { mark: 'h', light: 'blue' });
    K.can(new V(x - 9, y + 5, z), new V(x + 8, y + 5, z), { r: 3, color: HUE.crete });
    await K.rest();
    K.add(new THREE.SphereGeometry(3.2, 14, 8), { color: NAVY, gloss: .8, at: [x + 9, y + 5, z] });
    for (const [a, b] of [[-8, -5], [-8, 5], [6, -5], [6, 5]]) K.bar(new V(x + a, y + 4, z + b * .5), new V(x + a, y, z + b), .35);
    K.pool(x, z, 46, .8, [.6, .78, 1]);
  }
  for (let i = 0; i < 6; i++) {
    const x = X - 232 + (i % 3) * 30, z = Z + 168 + Math.floor(i / 3) * 32, y = at(x, z);
    K.drum(x, y - 1, z, 11, 9, 5, { seg: 16, color: HUE.basalt, kind: 2 });
    K.add(new THREE.SphereGeometry(11, 22, 14), { color: HUE.crete, kind: 4, gloss: .4, at: [x, y + 13, z] });
    K.add(new THREE.TorusGeometry(11.1, .5, 4, 28).rotateX(Math.PI / 2), { color: BLUE, glow: 1.1, at: [x, y + 13, z] });
    if (i % 3 < 2) K.bar(new V(x, y + 25, z), new V(x + 30, y + 25, z), .7, { color: PIPE, seg: 6 });
    K.drum(x, y + 23.4, z, 2, 2, 2.6, { seg: 10, color: STEEL });
  }

  // Frost grows on the cold tanks round the filling pipe. A main ties both rows to the nearest turbine hall, and valves
  // vent helium that falls back as glitter.

  const vents = [];
  for (let i = 0; i < 6; i++) {
    const x = X - 232 + (i % 3) * 30, z = Z + 168 + Math.floor(i / 3) * 32, y = at(x, z), front = i < 3 ? 1 : -1;
    for (let k = 0; k < 30; k++) { const a = rnd() * TAU, v = .1 + rnd() ** 1.5 * .95, n = new V(Math.sin(v) * Math.cos(a), Math.cos(v), Math.sin(v) * Math.sin(a)); near.add(oct(.5 + rnd() * 1.3, 0).scale(1, .22, 1).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), n)), { color: 0xdcecfa, glow: .16, gloss: .6, at: n.multiplyScalar(11).add(new V(x, y + 13, z)) }); }
    K.add(new THREE.SphereGeometry(11.12, 22, 5, 0, TAU, 0, .52), { color: 0xcfe2f2, glow: .1, gloss: .5, at: [x, y + 13, z] });
    for (const a of [.5, 2.1, 3.7, 5.3]) K.bar(new V(x + Math.cos(a) * 10.4, y - 1, z + Math.sin(a) * 10.4), new V(x + Math.cos(a) * 10.6, y + 12, z + Math.sin(a) * 10.6), .5, { color: STEEL, seg: 5 });
    K.bar(new V(x, y + 25.4, z), new V(x, y + 25.4, z + front * 16), .6, { color: PIPE, gloss: .4 }); near.add(new THREE.TorusGeometry(1.4, .22, 5, 14).rotateX(Math.PI / 2), { color: 0xc23a30, at: [x, y + 27.4, z] });
    for (const h of [.3, 1.4]) near.add(new THREE.TorusGeometry(4.6, .1, 3, 20).rotateX(Math.PI / 2), { color: HUE.hazard, at: [x, y + 23.6 + h, z] });
    for (const e of [-.5, .5]) near.bar(new V(x + e, y, z + front * 11.6), new V(x + e, y + 25, z + front * 11.6), .1, { color: HUE.chalk, seg: 3 }); for (let k = 1; k < 24; k++) near.box(x, y + k, z + front * 11.6, 1, .1, .1, { color: HUE.chalk });
    K.beacon(new V(x, y + 28.4, z), i % 2 ? HUE.ruby : HUE.amber, { size: .8, mode: 'blink', rate: .33, phase: i / 6 });
    for (let k = 0; k < 26; k++) vents.push({ p: new V(x, y + 26, z), v: [(rnd() - .5) * 2.4 + .8, 5 + rnd() * 3.4, (rnd() - .5) * 2.4], period: 12, phase: 12 - i * 2 - rnd() * 2.2, life: 7, size: .5 + rnd() * .7, rgb: [.5, .72, 1] });
  }
  { const y = at(X - 202, Z + 184), a = new V(X - 238, y + 25.4, Z + 184), b = new V(X - 150, y + 25.4, Z + 184), e = pt(118, 236), f = new V(e[0] - 24, Y + 8.6, e[1] - 12); K.bar(a, b, 1.3, { color: PIPE, gloss: .45, seg: 10, open: false }); K.bar(b, new V(b.x, Y + 8.6, b.z), 1.3, { color: PIPE, gloss: .45, seg: 10 }); K.bar(new V(b.x, Y + 8.6, b.z), f, 1.3, { color: PIPE, gloss: .45, seg: 10 }); for (let k = 0; k < 6; k++) { const p = a.clone().lerp(b, (k + .5) / 6); K.bar(new V(p.x, y - 1, p.z), p, .5, { color: STEEL, seg: 5 }); if (k < 5) K.bar(new V(p.x, y + 2, p.z), new V(p.x + 14, y + 23, p.z), .25, { color: STEEL, seg: 4 }); } }
  const mist = embers(K, vents);
  K.pool(X - 202, Z + 184, 80, .6); for (const [x, z] of [[-232, 226], [-172, 226], [-250, 184]]) K.pool(X + x, Z + z, 40, .5, [.6, .8, 1]);

  // ---------- the tube-lev stops ----------

  // One stop on the Starport line to the east, one on the Jinteki line to the west, each with a corridor to the reactor.

  for (const a of [20, 163]) {
    const o = out(a), [x, z] = pt(a, 472), y = at(x, z);
    K.tube([pt(a, 146), pt(a, 452)], 3, { windows: true, nodes: false });
    K.dome(x, z, 20, { type: 'hex', ring: 1.6, ringColor: BLUE, yaw: 0, win: 1.2, collar: 6 });
    K.lock(...pt(a, 490), face(o.x, o.z), { s: 1.5 });
    K.letters('BLUE SUN', { at: new V(x, y + 18, z), yaw: a < 90 ? -.4 : .3, size: 4, mode: 'lit', color: PALE });
    K.bar(new V(x, y + 13, z), new V(x, y + 16, z), .3);
    K.pool(x, z, 60, 1); K.pool(...pt(a, 230), 60, .5); K.pool(...pt(a, 330), 60, .5);
  }

  // ---------- near ----------

  // Trucks on the road, guards at the gate, crew and crates between the halls.

  const man = (x, z) => { const y = at(x, z); near.box(x, y - .1, z, .6, 1.4, .45, { color: rnd() < .5 ? HUE.chalk : BLUE, yaw: rnd() * 6 }); near.box(x, y + 1.35, z, .45, .5, .45, { color: PALE, glow: .9 }); };
  const truck = (x, z, yaw) => { const y = at(x, z) + .8, f = new V(-Math.sin(yaw), 0, Math.cos(yaw)); near.box(x, y, z, 4, 4, 9, { color: HUE.chalk, kind: 2, yaw }); near.box(x + f.x * 6.4, y, z + f.z * 6.4, 3.6, 3, 3, { color: NAVY, kind: 2, yaw }); near.box(x + f.x * 8, y + 1.2, z + f.z * 8, 3, 1, .3, { color: HUE.white, glow: 1.8, yaw }); near.box(x, y - .6, z, 4.6, .9, 10, { color: HUE.basalt, yaw }); };
  truck(X + 3.4, Z + 280, 0); truck(X + 3.4, Z + 262, 0); truck(X - 3.4, Z + 420, Math.PI); truck(X + 60, Z + 255.5, 1.45); truck(X - 60, Z + 214, .6);
  for (let i = 0; i < 26; i++) man(...pt(rnd() * 180, 175 + rnd() * 120));
  for (const k of [-1, 1]) for (let i = 0; i < 3; i++) man(X + k * (11 + i * 1.6), gz + 12 + i);
  for (let i = 0; i < 14; i++) { const [x, z] = pt(62 + i * 3.6, 172 + (i % 3) * 8); near.box(x, at(x, z) - .1, z, 3.4, 2.4, 6, { color: [NAVY, HUE.chalk, STEEL][i % 3], kind: 2, yaw: rnd() * 3 }); }

  // ---------- light on the ground ----------

  ring(12, a => K.pool(X + Math.cos(a) * 172, Z + Math.sin(a) * 172, 74, .5, [.3, .56, 1]));

  // Guards walk the forecourt, and carts and trucks keep the round between the halls and the gate.

  const arc = (r, a0, a1, n = 48) => Array.from({ length: n + 1 }, (_, k) => { const [x, z] = pt(lerp(a0, a1, k / n), r); return P(x, .2, z); });
  const guards = train(K, S => figure(S, { suit: 0x9aa6b4, trim: 0x2b5fb0, lamp: 4 }), [{ pts: arc(149, 0, 360), n: 16, v: 1.3, loop: 1, hop: .25 }, { pts: arc(292, 20, 120), n: 10, v: 1.2, hop: .25 }, { pts: [P(X - 9, .1, Z + 250), P(X - 9, .1, Z + 400)], n: 6, v: 1.1, hop: .25 }]);
  const carts = train(K, S => {
    S.box(0, .7, -.8, 2.8, 1, 6, { color: HUE.chalk, kind: 2 }).box(0, 1.7, 2, 2.6, 1.8, 1.8, { color: NAVY, kind: 2 }).box(0, 2.2, 2.95, 2.2, .8, .1, { color: PALE, glow: 1.2 }).box(0, 1.7, -2, 2.2, 1.6, 2.8, { color: STEEL, kind: 2 });
    for (const x of [-1.3, 1.3]) { for (const z of [-2.6, 1.8]) S.box(x, 0, z, .5, 1.2, 1.2, { color: HUE.basalt }); S.box(x * .7, 1.1, 3, .5, .4, .2, { color: HUE.white, glow: 7 }); }
    S.box(0, 3.6, 2, .5, .4, .5, { color: BLUE, glow: 5 });
  }, [{ pts: arc(300, 4, 122), n: 5, v: 7 }, { pts: [P(X - 3.4, .1, Z + 300), P(X - 3.4, .1, Z + 470)], n: 2, v: 6 }]);
  const haze = [[34, 0, .16, 7], [62, 8, .13, 7], [105, 22, .05, 11]].map(([r, h, g, period]) => ({ p: new V(X, eye + 16 + h, Z), r, rgb: [g * .25, g * .6, g * 1.5], mode: 'breathe', period }));
  const air = glows(K, haze);

  const open = (t, i) => (((t - i * TURN) % (N * TURN)) + N * TURN) % (N * TURN) >= OFF ? 1 : 0, count = order.length * 6;
  const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), spin = new THREE.Quaternion(), UP = new V(0, 1, 0), AX = new V(0, 0, 1);
  return {
    update(t, dt, cam, d) {
      const s = ((t % WRAP) + WRAP) % WRAP + 120;
      curtains.material.uniforms.uTime.value = s;
      curtains.geometry.setDrawRange(cam.matrixWorld.elements[10] > 0 ? 0 : count, count);
      splash.visible = d < 1600; mist.visible = d < 1600; air.visible = d < 9000;
      guards(t, d < 1100); carts(t, d < 1800);
      for (let i = 0; i < N; i++) { const on = (open(s - 1, i) + open(s - 4, i) + open(s - 7, i)) / 3; uLit.value[i] += (on - uLit.value[i]) * Math.min(1, dt * 3); }
      blades.visible = d < 4000;
      if (blades.visible) { rotors.forEach(([p, yaw], i) => blades.setMatrixAt(i, m4.compose(p, q0.setFromAxisAngle(UP, -yaw).multiply(spin.setFromAxisAngle(AX, t * (1.1 + i * .13))), one))); blades.instanceMatrix.needsUpdate = true; }
    },
  };
}
