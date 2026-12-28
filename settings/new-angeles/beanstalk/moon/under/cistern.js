// The colony's water store, seen through a window strip in the bore: a forest of flared pillars that stand in black water,
// lamps on floats, slow drips that ring it, inspectors in a skiff, and a lit outfall in the far wall. The hall and its
// signs are INVENTED.
//
// A hint on the right is the full cistern in teal light. One on the left is a melt basin in amber light: its water stands
// lower, polar ice floats in it, and a crew on a raft scrubs the tide marks off the pillars.
//
// It stands in the frame of stage() (service.js): x out from the track, y up, z along it. The hall is level and the track
// climbs through it, so the window and the piers follow R.dy(z), and the water stands below the window's lowest sill.

import * as THREE from 'three';
import { stand } from '../kit.js';
import { room, person } from './service.js';
import { ico } from '../solid.js';

const V = THREE.Vector3, { sin, cos, PI, floor } = Math;
const LO = -2.25, HI = 5.8, HALF = 85, END = 128, ROOF = 16, BACK = 124, STEP = 16, ROWS = [30, 46, 62, 78, 94, 110], DROPS = 16;
export const OPEN = { len: 2 * HALF, sides: 'right', lo: LO, hi: HI };

const STEEL = 0x7f8a90, DARK = 0x2c3236, RAIL = 0xe0a020, WARM = 0xffc27a;

// The water over the mirrored hall. uDrops holds x, z, period and phase of each drip, uSkiff the skiff's course: x,
// both ends in z, and its speed. Every cistern shares one program.

const WATER_V = `
  uniform vec4 uBX; varying vec3 vL, vV;
  void main() { vL = position; vec3 p = position; float z = p.z; p.x += z * (uBX.x + z * (uBX.y + z * (uBX.z + z * uBX.w))); vec4 w = modelMatrix * vec4(p, 1.); vV = transpose(mat3(modelMatrix)) * (cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`;
const WATER_F = `
  uniform float uTime; uniform vec4 uDrops[DROPS]; uniform vec3 uTint, uLamp; uniform vec4 uSkiff; varying vec3 vL, vV;
  float cell(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vn(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(cell(i), cell(i + vec2(1., 0.)), f.x), mix(cell(i + vec2(0., 1.)), cell(i + 1.), f.x), f.y); }
  float ring(vec2 d, float k, float T) { float age = k * T, r = length(d) - .3 - 1.5 * age; return exp(-r * r * 5.) * cos(r * 7.) * (1. - k) * (1. - k); }
  void main() {
    vec2 p = vL.xz; float far = length(vV), look = abs(vV.y) / far, t = uTime, px = max(length(fwidth(p)), 1e-4), near = 1. - smoothstep(.2, 1.2, px), w = 0.;
    for (int i = 0; i < DROPS; i++) { vec4 d = uDrops[i]; w += ring(p - d.xy, fract(t / d.z + d.w), d.z); }
    float k = .5 - .5 * cos((t * uSkiff.w / (2. * abs(uSkiff.z - uSkiff.y))) * 6.28318);
    vec2 s = p - vec2(uSkiff.x, mix(uSkiff.y, uSkiff.z, k)); float d = length(s);
    w += .35 * sin(d * 3.2 - t * 3.) * exp(-d * .16);
    float swell = vn(p * .45 + t * .12) + .5 * vn(p * 1.3 - t * .2) - .75, streak = vn(vec2(p.x * .7 + swell, p.y * 2.6 + t * .25));
    float hide = mix(.3, .86, smoothstep(.04, .5, look)) + .22 * near * (streak - .5) + .1 * swell;
    vec3 c = uTint * (.05 + .05 * swell) + uLamp * .9 * exp(-d * d * .05);
    c += (uTint * 1.6 + .1) * max(w, 0.) * mix(.35, 1., near);
    c += uTint * .35 * near * smoothstep(.62, .95, streak);
    float fog = 1. - exp(-far * .006);
    gl_FragColor = vec4(mix(c, vec3(.004, .009, .012), fog), clamp(hide + max(w, 0.) * .3, .1, .95));
  }`;

// The hall under the melt works holds warm water, the other one cold.

const look = a => {
  const melt = a.side < 0, W = melt ? -7 : -5.7, FULL = melt ? -4.6 : W + .35;
  const GLOW = melt ? 0xffa23c : 0x38e0d8, tint = melt ? [1, .5, .16] : [.12, .85, .8], T3 = (k, w = 0) => tint.map((v, i) => v * k + [1, .8, .55][i] * w);
  return { melt, W, FULL, GLOW, tint, T3 };
};

export function prep(K, a) {
  const { melt, W, tint, T3 } = look(a), R = room(K, a, {
    slope: 0, amb: melt ? [[.04, .034, .03], [.05, .032, .018]] : [[.022, .04, .046], [.02, .05, .052]], haze: melt ? [.009, .006, .004] : [.003, .010, .012], thick: .0062,
    lights: [
      { at: [38, W + 1.6, 8], c: T3(2), r: 6, every: 2 * STEP }, { at: [54, W + 1.6, 24], c: T3(2.1), r: 6.5, every: 2 * STEP }, { at: [70, W + 2.4, 8], c: T3(2.3), r: 8, every: 2 * STEP }, { at: [86, 2, 24], c: T3(1.8), r: 11, every: 2 * STEP },
      { at: [10.5, 4.6, 0], c: [1.7, 1.05, .5], r: 4.5, every: STEP }, { at: [BACK - 10, 4, 0], c: T3(2.4, .3), r: 18 },
    ],
  });
  R.water = new THREE.ShaderMaterial({ uniforms: { ...R.uniforms, uDrops: { value: Array.from({ length: DROPS }, () => new THREE.Vector4(0, 0, 1, 0)) }, uTint: { value: new V(...tint) }, uLamp: { value: new V(1, .75, .4) }, uSkiff: { value: new THREE.Vector4(0, 0, 1, 0) } }, vertexShader: WATER_V, fragmentShader: WATER_F, defines: { DROPS }, transparent: true, depthWrite: false });
  R.stands.push(stand(R.water, { position: 3, normal: 3, uv: 2 }));
  return R;
}

export default async function build(K, a, R = prep(K, a)) {
  const { melt, W, FULL, GLOW, tint, T3 } = look(a);
  R.open(K);
  const { S } = R, { rnd } = K, p3 = (x, y, z) => new V(x, y, z), people = [], lathe = (pts, seg, o) => S.add(new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(...q)), seg), o);
  const TILE = melt ? 0xa8895e : 0x7f9896, DIM = melt ? 0x6e5a40 : 0x52625f, WET = melt ? 0x5a4630 : 0x34504e, up = Math.sign(R.dy(40)) || 1;

  // ---------- the hall ----------

  // Long runs go in pieces under 14 m. stage() cuts longer faces itself, into many slivers in one long step.

  const run = (x, y, w, h, o, len = 2 * END) => { const n = Math.ceil(len / 13.5), l = len / n; for (let i = 0; i < n; i++) S.box(x, y, (i + .5) * l - len / 2, w, h, l, o); };
  run((8 + BACK) / 2, ROOF, BACK - 8, 1, { color: melt ? 0x5a4e40 : 0x46565a, kind: 8 });
  run(BACK, W, 1.5, ROOF - W, { color: TILE, kind: 12, gloss: .5 });
  run(BACK - .85, FULL + .1, .12, .22, { color: GLOW, glow: 1.1 }, 2 * END - 4);
  for (const e of [-1, 1]) S.box((8 + BACK) / 2, W, e * END, BACK - 8, ROOF - W, 1.5, { color: DIM, kind: 12, gloss: .6 });
  for (const x of ROWS) run(x, ROOF - 1, 1.1, 1, { color: TILE, kind: 8 });

  // The pillars stand in a square grid, 16 m apart, so the view opens down its diagonals. The two back rows leave a bay
  // open before the great outfall.

  for (let z = 8 - END; z < END - 7; z += STEP) {
    S.box((8 + BACK) / 2, ROOF - 1, z, BACK - 8, 1, 1.1, { color: TILE, kind: 8 });
    for (const x of ROWS) {
      if (x > 90 && Math.abs(z) < 10) continue;
      const seg = x < 50 ? 16 : 12, o = { at: [x, 0, z] };
      lathe([[1.6, W], [1.6, FULL], [1.34, FULL + .14]], seg, { ...o, color: WET, kind: 12, gloss: 1.4 });
      lathe([[1.22, FULL + .1], [1.08, 5.2]], seg, { ...o, color: TILE, kind: 12, gloss: .9 });
      lathe([[1.45, 5.1], [1.45, 5.6], [1.15, 5.7], [1.3, 8], [2.1, 10.6], [3.8, 13], [6.4, 14.8], [7.2, 15.1]], seg, { ...o, color: TILE, kind: 8, gloss: .4 });
      S.add(new THREE.TorusGeometry(1.62, .09, 5, seg).rotateX(PI / 2), { color: GLOW, glow: 2.2, at: [x, FULL + .22, z] });
      await K.rest();
      if (x < 50) S.add(new THREE.TorusGeometry(1.47, .05, 4, seg).rotateX(PI / 2), { color: WARM, glow: 1.3, at: [x, 5.72, z] });
    }
    await K.rest();
  }

  // The back wall: the great outfall under the cistern's sign, smaller outfalls behind grilles to each side.

  const gy = 1.5, pour = melt ? 0xffd8a0 : 0xa8fff4;
  S.add(new THREE.CircleGeometry(5, 40).rotateY(-PI / 2), { color: GLOW, glow: 1.2, at: [BACK - .9, gy, 0] }).add(new THREE.TorusGeometry(5.3, .6, 8, 44).rotateY(PI / 2), { color: STEEL, at: [BACK - 1.1, gy, 0] });
  for (let k = -3; k <= 3; k++) { const h = Math.sqrt(25 - (k * 1.3) ** 2); S.box(BACK - 1.5, gy - h, k * 1.3, .22, 2 * h, .22, { color: DARK }); }
  S.box(BACK - 1.6, gy - .15, 0, .3, .3, 10.2, { color: DARK });
  for (let k = 0; k < 3; k++) R.air([BACK - 2.4 - k * .7, (gy - 1 + W) / 2, 0], [0, 0, 3.8 - k * .6], [0, (gy - 1 - W) / 2, 0], pour, 4, 1.1);
  R.plume(BACK - 4, W, 0, 12, 5, melt ? 0xffc890 : 0x90fff0, 1, .6);
  R.air([BACK - 6, gy, 0], [0, 0, 13], [0, 11, 0], GLOW, 3, .5);
  S.letters(melt ? 'MELT BASIN 2' : 'CISTERN 4', { at: R.on(BACK - 1, 9.8, 0), yaw: PI / 2, size: 2.6, align: 'center', color: 0xfff0d0, mode: 'lit', glow: 1.5 });
  S.letters(melt ? 'Ice to water' : 'Drinking water', { at: R.on(BACK - 1, 8.1, 0), yaw: PI / 2, size: 1.2, align: 'center', color: GLOW, mode: 'lit', glow: 1.4 });
  for (const z of [-84, -56, -28, 28, 56, 84]) { S.add(new THREE.CircleGeometry(3, 24).rotateY(-PI / 2), { color: GLOW, glow: .9, at: [BACK - .9, 1, z] }).add(new THREE.TorusGeometry(3.2, .4, 6, 26).rotateY(PI / 2), { color: STEEL, at: [BACK - 1, 1, z] }); for (let k = -2; k < 3; k++) S.box(BACK - 1.2, -1.6, z + k, .14, 5.2, .14, { color: DARK }); R.air([BACK - 5, 1, z], [0, 0, 8], [0, 7, 0], GLOW, 3, .5); }
  await K.rest();

  // The end walls stay dark, so the eye stays on the outfall. Each carries a dim door and a stair down to the water.

  const steps = Math.ceil((-.9 - W) / .35);
  for (const e of [-1, 1]) {
    const f = e * (END - 1);
    S.box(38, -.2, f, 3, 3.4, .3, { color: 0x9a6a3a, glow: .3, kind: 9, gloss: .3 }).box(38, -.6, f - e * 1.6, 14, .3, 3, { color: 0x8f9a9c, kind: 5 });
    for (let i = 0; i < steps; i++) S.box(46 + i * .7, -.6 - (i + 1) * .35, f - e * 1.6, .7, .2, 2.6, { color: 0x8f9a9c, kind: 5 });
    for (const y of [.5, 1]) S.bar(p3(31, -.6 + y, f - e * 3), p3(45, -.6 + y, f - e * 3), .04, { color: RAIL });
    for (let x = 31; x < 46; x += 2) S.bar(p3(x, -.6, f - e * 3), p3(x, .4, f - e * 3), .035, { color: RAIL, seg: 4 });
    people.push([[34, -.28, f - e * 2.2], [43, -.28, f - e * 2.2], { speed: 1, color: 0xe8622a, d: [.2, rnd(), 0, 1] }]);
  }

  // Lamps on floats in the lanes between the rows, and shafts of light from the roof hatches.

  const floats = [];
  for (let i = 0; i < 46; i++) { const x = 19 + floor(rnd() * 6) * STEP + rnd() * 6, z = -116 + i * 5.1; floats.push([[x, W, z], [x + .6, W, z + .8], { speed: .12, mode: 1, d: [rnd() * 6, .06, .8 + rnd() * .4, 0] }]); R.air([x + .3, W + .5, z + .4], [2.6, 0, 0], [0, 2, 0], GLOW, 3, .35); }
  await R.movers(S => S.drum(0, -.1, 0, .5, .5, .28, { seg: 12, color: 0xe8e0d0 }).drum(0, .18, 0, .3, .24, .4, { seg: 10, color: GLOW, glow: 3 }).drum(0, .58, 0, .32, .1, .12, { seg: 10, color: DARK }), floats);
  for (const [x, z] of [[38, -64], [54, -16], [38, 32], [70, 64], [86, -48], [70, 16]]) { S.box(x, ROOF - .3, z, 3, .3, 3, { color: 0xe8f4ff, glow: 2.6 }); R.plume(x, W, z, 6, ROOF - W, melt ? 0xffd8a8 : 0xb8f0ff, 0, .16); }

  // ---------- the drips ----------

  const drops = Array.from({ length: DROPS }, (_, i) => { const T = 4 + rnd() * 2.6; return [15 + (i % 3) * 4 + rnd() * 3, -80 + i * 10.6, T, rnd()]; });
  await R.movers(S => S.add(ico(.075, 1).scale(1, 2.6, 1), { color: 0xd8fff8, glow: 1.8 }), drops.map(([x, z, T, phase]) => [[x, ROOF - .6, z], [x, W, z], { speed: (ROOF - .6 - W) / T, phase, mode: 3 }]));

  // ---------- the boat ----------

  // A person in waders. The boat carries them, so they are part of its shape.

  const mate = (S, x, y, z, turn, coat, reach) => {
    const q = (r, h, f) => p3(x + cos(turn) * r + sin(turn) * f, y + h, z + cos(turn) * f - sin(turn) * r);
    for (const s of [-1, 1]) S.bar(q(s * .13, 0, 0), q(s * .12, .85, 0), .1, { color: 0x2a3438, seg: 6 }).bar(q(s * .24, 1.4, 0), q(s * .22, 1.4 - .5 * (1 - reach), .15 + .4 * reach), .07, { color: coat, seg: 5 });
    S.bar(q(0, .8, 0), q(0, 1.5, 0), .2, { r1: .24, seg: 8, color: coat, open: false }).add(ico(.15, 1), { color: 0xb07a58, at: q(0, 1.68, 0) }).add(ico(.18, 1).scale(1, .7, 1), { color: 0xf0c030, at: q(0, 1.78, -.02) }).add(ico(.06, 0), { color: 0xffffff, glow: 4, at: q(0, 1.8, .17) });
    return q;
  };
  const skiff = [24, -60, 50, 1.7];
  await R.movers(S => {
    const hull = (l, w, h, y, o) => { const s = new THREE.Shape(); s.moveTo(-w, -l * .8); s.lineTo(-w, l * .45); s.quadraticCurveTo(-w * .8, l * .85, 0, l); s.quadraticCurveTo(w * .8, l * .85, w, l * .45); s.lineTo(w, -l * .8); s.closePath(); S.add(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 6 }).rotateX(PI / 2).translate(0, y + h, 0), o); };
    if (melt) {
      for (const s of [-1, 1]) S.bar(p3(s * 1.3, .1, -2.8), p3(s * 1.3, .1, 2.8), .42, { seg: 10, color: 0xd87a28, gloss: .5, open: false });
      S.box(0, .45, 0, 3.6, .14, 5.8, { color: 0x9aa2a4, kind: 5 });
    } else { hull(3.2, 1.05, .55, -.1, { color: 0xd8dcd4, gloss: .8 }); hull(2.9, .86, .06, .42, { color: 0x3a4a4c }); for (const s of [-1, 1]) S.box(s * 1.05, .38, -.4, .08, .12, 4, { color: 0xe06a34, gloss: .4 }); }
    const y = melt ? .59 : .45;
    S.box(0, y, -1.9, .8, .7, .7, { color: DARK, gloss: .5 }).bar(p3(-.5, y, -2.1), p3(-.5, y + 2.7, -2.1), .05, { color: STEEL }).box(-.5, y + 2.7, -2.1, .5, .22, .3, { color: 0xfff0d0, glow: 5 });
    const q = mate(S, -.3, y, 1.3, melt ? PI / 2 : .3, 0xe8622a, 1), r = mate(S, .3, y, -.7, melt ? 1.1 : -1.2, melt ? 0xd8a820 : 0x2f8fa8, .5);
    if (melt) { S.bar(q(0, 1.2, .4), q(.3, 1.9, 3.1), .05, { color: STEEL }).box(q(.3, 1.9, 3.1).x, q(0, 1.7, 0).y, q(.3, 1.9, 3.1).z, .3, .5, 1, { color: 0x3a7a9a }); S.box(.9, y, .4, .9, .8, 1.2, { color: 0x3a7a9a, kind: 2 }).box(.9, y + .8, .4, .5, .06, .8, { color: 0x7af0ff, glow: 1.4 }); }
    else S.bar(q(.2, 1.2, .5), q(.5, -1.1, 1.9), .035, { color: 0xf0f0e0 }).box(r(0, 1.05, .5).x, r(0, 1.05, .5).y, r(0, 1.05, .5).z, .4, .3, .06, { color: 0x7af0ff, glow: 2, yaw: 1.2 });
  }, [[[skiff[0], W, skiff[1]], [skiff[0], W, skiff[2]], { speed: skiff[3], phase: 0, mode: 1, d: [0, .05, 1.1, 0] }]]);
  await K.rest();

  // Polar ice floats in the melt basin.

  if (melt) {
    const ice = [];
    for (let i = 0; i < 40; i++) { const x = 36 + rnd() * 82, z = -116 + rnd() * 232; ice.push([[x, W + .1, z], [x + 1.5, W + .1, z + 2], { speed: .1, mode: 1, d: [rnd() * 6, .08, .8 + rnd() * 1.5, 0] }]); }
    await R.movers(S => {
      for (const [x, z, h, w, tilt] of [[0, 0, 1.5, 1.7, .16], [1.1, .7, .95, 1.1, -.3], [-1, .8, .7, 1, .35]]) S.add(new THREE.CylinderGeometry(w * .55, w, h, 6).rotateZ(tilt).rotateX(tilt * .6).toNonIndexed(), { color: 0x9ae8ff, glow: .7, kind: 11, at: [x, h * .22, z] });
    }, ice);
    for (let i = 0; i < 8; i++) R.plume(30 + i * 11, W, -84 + i * 24, 12, 5, 0xffd8b0, 1, .22);
  }

  // The piers under the window, with their crew. They follow the track's slope, and their posts stand 5 m or more apart,
  // so they do not flicker past the cab.

  for (const [c, l] of [[-30 * up, 12], [42 * up, 16]]) {
    const z0 = c - l / 2, z1 = c + l / 2, at = (x, y, z) => p3(x, y + R.dy(z), z), n = Math.round(l / 5);
    S.beam(at(10, LO - .65, z0), at(10, LO - .65, z1), 3.2, .2, { color: 0x9aa2a4, kind: 5 }).beam(at(11.6, LO - .7, z0), at(11.6, LO - .7, z1), .2, .4, { color: RAIL, kind: 7 });
    for (const y of [.5, 1]) S.bar(at(11.5, LO - .55 + y, z0), at(11.5, LO - .55 + y, z1), .035, { color: RAIL });
    for (let k = 0; k <= n; k++) { const z = z0 + k * l / n; S.bar(p3(11.5, W, z), at(11.5, LO + .45, z), .04, { color: RAIL, seg: 4 }); }
    people.push([at(10.2, LO - .53, c - 2).toArray(), at(10.5, LO - .53, c - 2.1).toArray(), { color: 0xd8a820, d: [.1, rnd(), 1, 1] }], [at(9.6, LO - .53, c + 1).toArray(), at(9.6, LO - .53, z1 - 1).toArray(), { speed: 1, color: 0x2f8fa8, d: [.7, rnd(), 0, 1] }]);
    const b = at(11, LO - .55, c - 3.4);
    S.box(b.x, b.y, b.z, .8, 1.1, 1, { color: 0x3a7a9a, kind: 2 }).box(b.x, b.y + 1.1, b.z, .5, .06, .8, { color: 0x7af0ff, glow: 1.6 });
  }
  await K.rest();
  await R.movers(person, people);

  // The window: a steel frame along the bore with slim posts and a lit reveal. Its head reaches in to the bore's cut.

  const n = Math.round(2 * HALF / 11.5), st = 2 * HALF / n;
  for (let i = 0; i < n; i++) {
    const z = i * st - HALF, y0 = R.dy(z), y1 = R.dy(z + st), l = (x, y, w, h, o) => S.beam(p3(x, y0 + y, z), p3(x, y1 + y, z + st), w, h, o);
    l(6.6, LO - .25, 1.6, .5, { color: STEEL, kind: 2, gloss: .6 }); l(5.2, HI + .3, 4.8, .6, { color: 0x5c666a, kind: 2, gloss: .4 }); l(7.3, LO + .06, .2, .12, { color: GLOW, glow: .8 }); l(6.9, HI - .06, .3, .1, { color: WARM, glow: .75 });
    if (i) S.beam(p3(7.2, y0 + LO, z), p3(6.7, y0 + HI, z), .16, .3, { color: DARK, gloss: .7 });
    R.air([7, (y0 + y1) / 2 + (LO + HI) / 2, z + st / 2], [0, (y1 - y0) / 2, st / 2 - .05], [0, (HI - LO) / 2, 0], 0x9fd0e8, 2, .016);
  }
  for (const z of [-HALF, HALF]) S.box(6.6, R.dy(z) + LO, z, 1.8, HI - LO, .8, { color: 0x5c666a, kind: 2, gloss: .5 });
  await K.rest();

  // ---------- the water ----------

  // The hall stands on its head under the surface, so the water mirrors it.

  const api = await R.done(), flip = new THREE.Group();
  await K.rest();
  for (const m of R.group.children.filter(m => m.isMesh)) { const c = new THREE.Mesh(m.geometry, m.material); c.frustumCulled = false; c.userData.noShadow = true; c.renderOrder = m.renderOrder ? 1 : 0; flip.add(c); }
  flip.scale.y = -1; flip.position.y = 2 * W;
  flip.updateMatrixWorld(true);
  R.group.add(flip);
  R.water.uniforms.uDrops.value = drops.map(d => new THREE.Vector4(...d));
  R.water.uniforms.uSkiff.value.set(...skiff);
  R.show(new THREE.Mesh(new THREE.PlaneGeometry(BACK - 7, 2 * END, 1, 40).rotateX(-PI / 2).translate((7 + BACK) / 2, W, 0), R.water)).renderOrder = 2;
  R.group.updateMatrixWorld(true);
  return api;
}
