// Harriman Dome: a subcolony beside Lunacent. The ground opens as a wedge and shows seven levels round one elevator
// spindle. The place and its levels are canon; shapes, sizes and signs are INVENTED after the cutaway in Worlds of
// Android.

import * as THREE from 'three';
import { PLAN, SITES } from '../layout.js';
import { network, ridesOf, routePath } from '../ride-path.js';
import { deepOf } from '../kit.js';
import { figure, rover, live, air } from './arena.js';

export const site = { ...SITES.harriman, accent: 0xffb561 };

// The wedge: direction (x, z), cosine of half its angle, length. Angles named a run round the spindle from its axis.

const WEDGE = [Math.SQRT1_2, Math.SQRT1_2, .407, 285], HALF = Math.acos(.407) + .003, FLOOR = -262, ROOF = -12;

// The levels from the top: height of the deck below ground, radius, name, and the light it gives.

const LEVELS = [
  [-31, 32, 'AIR', [.4, .6, .75]],
  [-60, 38, 'WATER', [.18, .4, .85]],
  [-94, 50, 'GROW', [.25, .8, .25]],
  [-124, 54, 'HARVEST', [.14, .6, .55]],
  [-174, 70, 'SUBDOME', [1, .66, .34]],
  [-208, 80, 'RINGS', [.66, .34, .17]],
  [-254, 90, 'HOMES', [.26, .27, .4]],
];

// The cavern's radius at depth y, cut in steps like the drills left it.

const cave = y => { let r = 47; for (const [ly, lr] of LEVELS) if (y < ly + 22) r = lr + 7; return y < -228 ? 97 : r; };

// The ramp's height at radius r, steep from the floor to the lip.

const LIP = WEDGE[3] - 10, mix = (a, b, k) => a + (b - a) * k;
const ramp = r => r < 124 ? FLOOR : r > LIP ? mix(-9, -.4, Math.min(1, (r - LIP) / 10)) : mix(FLOOR, -9, ((r - 124) / (LIP - 124)) ** 1.08);

// Where the tube-lev loop runs through the open shaft, or null when it misses. s0 and s1 are the loop's meters at the
// two mouths in the rock, s the point nearest the spindle and off its distance from the axis. y is the tube's height
// there over the ground Y. gap(x, z) is the distance in plan from the tube's center line. turn is the lift cars' angle
// that keeps them farthest from the tube. LOOP_R is the glass tube's radius, as in city.js.

export const LOOP_R = 4.8, slope = r => ramp(r);
let found = null;
export function crossing(at) {
  if (found?.at === at) return found.hit;
  const { x: X, z: Z } = SITES.harriman;
  let Y = -1e9;
  for (let i = 0; i < 24; i++) Y = Math.max(Y, at(X + Math.cos(i / 24 * 2 * Math.PI) * 46, Z + Math.sin(i / 24 * 2 * Math.PI) * 46));
  found = { at, hit: null };
  const ride = ridesOf(PLAN).find(r => r.hints?.some(h => h.kind === 'harriman'));
  if (!ride) return null;
  const path = routePath(ride, at, network(PLAN, at).all), { s, dist } = path.near(X, Z);
  const rock = p => {
    const x = p.x - X, z = p.z - Z, r = Math.hypot(x, z), y = p.y - Y;
    return y > ROOF - 8 || y < FLOOR + 8 || ((x * WEDGE[0] + z * WEDGE[1]) / Math.max(r, .01) > WEDGE[2] ? r > LIP || y < ramp(r) : r > cave(y));
  };
  if (dist > 40 || rock(path.sample(s))) return null;
  let s0 = s, s1 = s;
  while (s - s0 < 320 && !rock(path.sample(s0 - 1))) s0--;
  while (s1 - s < 320 && !rock(path.sample(s1 + 1))) s1++;
  const line = [];
  for (let q = s0 - 12; q <= s1 + 12; q += 3) { const p = path.sample(q); line.push([p.x, p.z]); }
  const gap = (x, z) => line.reduce((d, [a, b]) => Math.min(d, Math.hypot(a - x, b - z)), 1e9);
  let turn = 0, best = 0;
  for (let i = 0; i < 60; i++) {
    let d = 1e9;
    for (let k = 0; k < 6; k++) { const a = Math.atan2(WEDGE[1], WEDGE[0]) + (i / 60 + k) * Math.PI / 3; d = Math.min(d, gap(X + Math.cos(a) * 11.4, Z + Math.sin(a) * 11.4)); }
    if (d > best + .01) { best = d; turn = i / 60 * Math.PI / 3; }
  }
  return found.hit = { X, Y, Z, path, s, s0, s1, off: dist, y: path.sample(s).y - Y, gap, turn };
}

const BELOW_V = `
  attribute vec4 aLook; uniform vec3 uAt, uRope[2]; uniform vec2 uHall; uniform float uTime; varying vec4 vLook; varying vec3 vWP, vN, vC;
  void main() {
    vec4 p = modelMatrix * vec4(position, 1.); vec3 m = normal; float kind = floor(aLook.w + .5);
    if (kind == 9.) { float b = uTime * 5.2 + aLook.x * 40.; p.y += 1.3 * abs(sin(b)); p.x += .6 * sin(b * .5); p.z += .6 * cos(b * .5 + aLook.z * 6.); }
    if (kind == 10.) { float a = uTime * aLook.x, c = cos(a), s = sin(a); vec2 q = p.xz - uAt.xz; p.xz = uAt.xz + vec2(q.x * c - q.y * s, q.x * s + q.y * c); m.xz = vec2(m.x * c - m.z * s, m.x * s + m.z * c); }
    if (kind == 13.) p.xz += vec2(cos(aLook.x), sin(aLook.x)) * 18. * fract(uTime * .055 + aLook.z);
    if (kind == 15.) { float k = fract(uTime * aLook.x + aLook.z); p.xyz += (uRope[1] - uRope[0]) * k - vec3(0., 18. * k * (1. - k), 0.); }
    if (kind == 14.) { vec2 q = p.xz - uAt.xz; float a = .56 + 5.163 * fract(uTime * aLook.x + aLook.z), c = cos(a), s = sin(a); p.xz = uAt.xz + vec2(q.x * c - q.y * s, q.x * s + q.y * c); m.xz = vec2(m.x * c - m.z * s, m.x * s + m.z * c); }
    if (kind == 12.) {
      p.y += aLook.x * smoothstep(.1, .9, abs(fract(uTime * .035 + aLook.z) * 2. - 1.));

      // The lifts swing out round the loop's tube.

      p.xz += normalize(p.xz - uAt.xz) * uHall.y * (1. - smoothstep(8., 13., abs(p.y - uHall.x)));
    }
    vWP = p.xyz; vN = mat3(modelMatrix) * m; vC = color; vLook = aLook;
    gl_Position = projectionMatrix * viewMatrix * p;
  }`;

// aLook is (a, b, c, kind), with b the glow. Kinds: 0 plain, 1 walls with windows (a brightness, c 1 on curved walls),
// 2 planted or stocked tank, 3 rock, 4 projections on the subdome's skin, 5 the spindle, 6 neon, 7 a floor with people, 8 a dance floor or a wall of light
// bars (a 1), 9 a dancer (a and c the beat), 10 runs round the spindle (a the speed), 11 rays that run outward (c the
// place), 12 a lift car (a the climb, c the phase), 13 walks 18 m and starts over (a the heading, c the phase), 14 runs
// round the back of the shaft, built on the wedge's axis (a the rate, c the phase), 15 a cabin on the ropeway (a the
// rate, c the phase), 16 the roof over the cut, which shows only from inside the shaft.

const f1 = n => n.toFixed(1), v3 = c => `vec3(${c.map(n => n.toFixed(3)).join(',')})`;
const BELOW_F = `
  uniform vec3 uAt, uMouthDir[2]; uniform vec4 uMouth[2]; uniform vec2 uAxis, uClub; uniform float uTime, uHaze;
  varying vec4 vLook; varying vec3 vWP, vN, vC;
  float cell(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float wave(float x) { return sin(x) * .5 + sin(x * 2.3 + 1.7) * .3 + sin(x * 5.1 + .4) * .2; }
  float vnoise(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(cell(i), cell(i + vec2(1., 0.)), f.x), mix(cell(i + vec2(0., 1.)), cell(i + 1.), f.x), f.y); }
  vec3 spill(float y, float r, float up) {
    vec3 c = vec3(0.); float d, k;
    ${LEVELS.map(([y, R, , c]) => `d = y - ${f1(y + 7)}; k = exp(-d * d / 330.) * (.75 - .35 * up * sign(d)); c += ${v3(c)} * k * exp(-max(r - ${f1(R)}, 0.) / 24.);`).join('\n    ')}
    return c + mix(vec3(1., .16, .55), vec3(.45, .2, 1.), .5 + .5 * sin(uTime * .7)) * (1.1 + .7 * exp(-4. * fract(uTime * .83))) * exp(-pow(length(vec3(vWP.xz - uAt.xz, y) - vec3(uClub.x, uClub.y, -244.)) / 34., 2.));
  }
  float seg(vec2 p, vec2 a, vec2 b) { vec2 d = b - a, q = p - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)); }
  void main() {
    vec3 n = normalize(vN + 1e-6) * (gl_FrontFacing ? 1. : -1.), V = normalize(cameraPosition - vWP);
    vec2 q = vWP.xz - uAt.xz;
    float r = length(q), y = vWP.y - uAt.y, ang = atan(dot(q, vec2(-uAxis.y, uAxis.x)), dot(q, uAxis)), kind = floor(vLook.w + .5);
    float px = max(length(fwidth(vWP)), .01);

    // The loop's two mouths in the rock.

    if (kind > 2.5 && kind < 3.5) for (int i = 0; i < 2; i++) { vec3 d = vWP - uMouth[i].xyz; float l = dot(d, uMouthDir[i]); if (abs(l) < 26. && length(d - uMouthDir[i] * l) < uMouth[i].w) discard; }
    vec3 L = spill(y, r, n.y), key = vec3(.10, .13, .19) * (.35 + .65 * max(dot(n, normalize(vec3(uAxis.x, 1.1, uAxis.y))), 0.)), c;
    vec3 lightOn = L * (.35 + .4 * max(n.y, 0.) + .25 * abs(dot(n, V))) * .62 + key;
    if (kind > 15.5 && uHaze < .02) discard;
    if (kind < .5) c = vC * (lightOn + vLook.y);
    else if (kind < 1.5) {
      vec2 t = normalize(vec2(-n.z, n.x) + 1e-4);
      float u = vLook.z > .5 ? ang * floor(r / 4. + .5) * 4. : dot(q, t);
      vec2 g = vec2(u / 2.1, y / 3.1), id = floor(g), f = fract(g);
      float side = step(abs(n.y), .5), aa = clamp(px / 2.1, 0., .5), fade = smoothstep(1.6, .5, px);
      float pane = smoothstep(.18 - aa, .18 + aa, f.x) * smoothstep(.86 + aa, .86 - aa, f.x) * smoothstep(.26 - aa, .26 + aa, f.y) * smoothstep(.8 + aa, .8 - aa, f.y);
      float h = cell(id + 7.), on = step(.38, h) * (.4 + cell(id + 19.));
      // Rent drops with depth: below the rings windows go dimmer, and some flicker.

      float low = smoothstep(-214., -230., y); on *= 1. - .35 * low;
      on *= 1. - low * step(.86, cell(id + 41.)) * step(.5, cell(vec2(floor(uTime * 9.), id.x + id.y * 7.)));
      float slab = smoothstep(.07 + aa, .07, f.y) * side * fade, curtain = step(.6, cell(id + 53.)) * step(f.x, .5) * .6;
      vec3 lamp = mix(vec3(1., .5, .17), mix(vec3(1., .78, .48), vec3(.45, .75, 1.), step(.86, cell(id + 23.))), cell(id + 29.));
      float roof = step(.9, abs(n.y));
      vec2 rg = abs(fract(q / 3.4) - .5);
      c = vC * lightOn * (1. - .6 * pane * side) * (1. - .25 * roof * step(.45, max(rg.x, rg.y)) * fade);
      c *= 1. - .55 * slab;
      c += side * lamp * vLook.x * mix(.22, pane * on * (1. - curtain), fade) + vC * vLook.y;
    } else if (kind < 2.5) {

      // Fronds or fish behind acrylic, with bubbles rising past them.

      vec2 t = normalize(vec2(-n.z, n.x) + 1e-4);
      float u = abs(n.y) > .7 ? r * 1.0 : dot(q, t), v = abs(n.y) > .7 ? ang * r : y;
      float frond = vnoise(vec2(u * 1.7, v * .7 - uTime * .05) + vLook.z * 31.), leaf = smoothstep(.35, .7, frond) * (.6 + .4 * vnoise(vec2(u, v) * 3.));
      vec2 bg = vec2(u * .9, v * .55 - uTime * .5), bi = floor(bg);
      float bub = step(.72, cell(bi + 3.)) * smoothstep(.22, .1, length((fract(bg) - .5) * vec2(1., 1.6))) * smoothstep(.6, .2, px);
      float rim = pow(clamp(1. - abs(dot(n, V)), 0., 1.), 2.);
      c = vC * vLook.y * (.42 + .85 * leaf + 1.1 * bub + .7 * rim) + vC * key;
    } else if (kind < 3.5) {

      // Rock in soft layers, with drill grooves in the cavern and dark tunnels in the faces of the cut.

      float cutFace = vLook.x, line = y + wave(r * .03 + ang) * 3. + wave(r * .11) * .8, flow = floor(line / 15.), e = abs(fract(line / 15.) - .5) * 15.;
      float tone = .75 + .6 * cell(vec2(flow, 4.)), fine = smoothstep(1.1, .25, px);
      tone *= .78 + .44 * vnoise(vec2(r * cutFace + ang * 60. * (1. - cutFace), line) * vec2(.13, .3));
      tone *= 1. - .35 * fine * smoothstep(.62, .8, vnoise(vec2(r * cutFace + ang * 60. * (1. - cutFace), line * .4) * .9));
      tone *= mix(1. - .3 * step(.82, fract(y / 4.4)) * smoothstep(1.4, .4, px), 1., cutFace);
      vec3 rock = mix(vec3(.048, .056, .076), vec3(.082, .082, .09), cell(vec2(flow, 9.))) * tone + vec3(.02, .024, .034) * smoothstep(6.4, 7.4, e);
      vec2 bq = vec2(r * cutFace + ang * 60. * (1. - cutFace), line) / vec2(17., 13.), bi = floor(bq), bf = fract(bq) - .3 - .4 * vec2(cell(bi), cell(bi + 7.));
      float stone = smoothstep(.02, -.02 - px * .06, length(bf * vec2(.8 + .5 * cell(bi + 1.), 1.3)) + .05 * wave(atan(bf.y, bf.x) * 2. + bi.x) - .34 * pow(cell(bi + 3.), 3.));
      rock = mix(rock, vec3(.12, .122, .13) * (.6 + .6 * cell(bi + 5.)) * (.85 + .3 * vnoise(vec2(r, y) * .9)), stone * cutFace * .8);
      rock = mix(rock, vec3(.13, .125, .118) * (.7 + .5 * vnoise(vec2(r, y) * .5)), smoothstep(-15., -9., line) * .8);
      vec3 cool = vec3(.62, .75, 1.) * (.5 + .5 * max(n.y, 0.));
      c = rock * (cool * mix(1., .55, smoothstep(105., 170., r) * (1. - cutFace)) + L * 2.1);

      // From inside the shaft, floodlights pick out the slopes.

      c += rock * vec3(2.4, 2.4, 2.5) * uHaze * (1. - cutFace) * smoothstep(80., 130., r) * (.5 + 3.2 * pow(vnoise(q * .035 + 3.), 3.));
      if (cutFace > .5 && vLook.z != 0.) {
        vec2 p = vec2(r, y);
        float s = vLook.z, d = s > 0.
          ? min(min(min(seg(p, vec2(96., -243.), vec2(118., -236.)), seg(p, vec2(118., -236.), vec2(126., -218.))), min(seg(p, vec2(126., -218.), vec2(152., -234.)), seg(p, vec2(118., -236.), vec2(111., -234.)))), min(seg(p, vec2(152., -234.), vec2(158., -192.)), seg(p, vec2(126., -218.), vec2(121., -194.))))
          : min(min(seg(p, vec2(92., -190.), vec2(124., -196.1)), seg(p, vec2(124., -196.1), vec2(140., -180.))), min(seg(p, vec2(124., -196.1), vec2(128., -218.)), seg(p, vec2(96., -234.), vec2(128., -218.))));
        d += .7 * (vnoise(p * .45) - .5);
        float room = min(min(length((p - (s > 0. ? vec2(158., -190.) : vec2(142., -178.))) * vec2(.7, 1.)), length((p - (s > 0. ? vec2(121., -192.) : vec2(128., -221.))) * vec2(.65, 1.))), length((p - (s > 0. ? vec2(111., -210.) : vec2(400., 0.))) * vec2(.7, 1.))) - 3.6;
        d = min(d - 1.9, room);
        vec2 li = floor(p / 9.);
        vec3 inside = vec3(.014, .012, .016) + mix(vec3(.7, .3, .1), vec3(.75, .12, .45), step(room, 0.)) * .55 * step(.35, cell(li + s)) * exp(-dot((fract(p / 9.) - .5) * 9., (fract(p / 9.) - .5) * 9.) / 5.);
        c = mix(c, inside, smoothstep(px * .5, -px * .5, d));
        c += vec3(.05, .055, .07) * smoothstep(.9, .2, abs(d - .6)) * step(0., d);

        // Two maglev tubes in section: a bright ring round a lit bore.

        float wire = min(seg(p, vec2(40., -52.), vec2(74., -56.)), min(seg(p, vec2(74., -56.), vec2(112., -30.)), min(seg(p, vec2(112., -30.), vec2(128., -8.)), min(seg(p, vec2(58., -118.), vec2(100., -132.)), seg(p, vec2(100., -132.), vec2(s > 0. ? 132. : 118., s > 0. ? -100. : -126.))))));
        c = mix(c, vec3(.95, .72, .2) * .7, smoothstep(px, 0., wire - .45));
        vec2 m = p - (s > 0. ? vec2(132., -92.) : vec2(118., -118.));
        float md = length(m);
        if (md < 8.5) c = md > 7. ? vec3(.2, .2, .21) * (.5 + .5 * step(.2, fract(atan(m.y, m.x) * 2.55))) : m.y < -3.6 ? vec3(.06) : mix(vec3(.05, .055, .06), vec3(1., .75, .4) * .9, exp(-pow(length(m - vec2(0., 4.6)), 2.) / 8.));
      }
    } else if (kind < 4.5) {

      // The subdome's skin: NBN's screens for half a minute, then a sky.

      vec2 g = vec2(ang * 5.1, y / 4.6), id = floor(g), f = fract(g);
      float turn = smoothstep(.45, .55, abs(fract(uTime / 60. + .15 * wave(ang)) - .5) * 2.), tick = floor(uTime * .4 + cell(id) * 9.);
      float edge = step(.05, f.x) * step(f.x, .95) * step(.06, f.y) * step(f.y, .94), k = cell(id + tick * 3.1);
      vec3 ad = k < .45 ? vec3(1.1, .72, .1) : k < .62 ? vec3(.95, .9, .75) : k < .8 ? vec3(.12, .4, .95) : vec3(.95, .2, .35);
      float bars = step(.3, cell(vec2(floor(f.y * 7.), id.x + tick))) * step(f.x, .25 + .7 * cell(vec2(floor(f.y * 7.), id.y + tick + 5.)));
      vec3 screen = ad * (.3 + .9 * bars) * edge;
      vec3 sky = mix(vec3(.16, .42, .95), vec3(.95, .95, 1.), smoothstep(.45, .8, vnoise(vec2(ang * 4. + uTime * .04, y * .16)) * .7 + .3 * vnoise(vec2(ang * 11. + uTime * .07, y * .4)))) * .8;
      c = mix(screen, sky, turn) * vLook.y;
    } else if (kind < 5.5) {

      // The spindle: lit wells between ribs, with cars that climb the corners.

      float a6 = fract(ang / 6.28319 * 6. + .5), slot = floor(ang / 6.28319 * 6. + .5), rib = smoothstep(.42, .46, abs(a6 - .5));
      float band = step(.12, fract(y / 6.5)), speed = mix(9., 17., cell(vec2(slot, 2.))) * (mod(slot, 2.) < .5 ? 1. : -1.);
      float car = smoothstep(4., 2.6, abs(fract((y - uTime * speed) / 62. + cell(vec2(slot, 5.))) * 62. - 31.)) * step(abs(a6 - .5), .3);
      c = vC * vLook.y * (.3 + .7 * band) * (1. - .7 * rib) * (.55 + .45 * abs(dot(n, V))) + vC * lightOn * .3 + vec3(1., .96, .85) * car * 1.5;
    } else if (kind < 6.5) {
      float hum = .86 + .14 * sin(uTime * 7. + vLook.z * 40.), dip = step(.04, fract(sin(floor(uTime * 5.) * 12.9 + vLook.z * 78.) * 437.5));
      c = vC * vLook.y * hum * mix(.35, 1., dip);
    } else if (kind > 7.5 && kind < 8.5) {
      vec2 g = vLook.x > .5 ? vec2(dot(q, vec2(-uAxis.y, uAxis.x)) / 1.6, y / 1.3) : vec2(dot(q, vec2(-uAxis.y, uAxis.x)), dot(q, uAxis)) / 5.4, id = floor(g), f = abs(fract(g) - .5);
      float beat = uTime * 1.66, h = cell(id + floor(beat) * 3.7), k = vLook.x > .5 ? step(fract(y / 13. + 20.), .25 + .75 * cell(vec2(id.x, floor(beat * 3.)))) : .25 + 1.3 * step(.55, h) * exp(-1.8 * fract(beat)) + .8 * exp(-3. * abs(length(g) * .2 - fract(beat * .25) * 6.));
      vec3 hue = .5 + .5 * cos(6.2832 * (h * .5 + uTime * .05 + vec3(.95, .55, .75)));
      c = mix(vec3(.02), mix(vec3(1., .15, .65), hue, .5) * k * vLook.y, smoothstep(.48, .43, max(f.x, f.y)));
    } else if (kind > 8.5 && kind < 10.5 || kind > 11.5) c = vC * (lightOn * 1.3 + vLook.y);
    else if (kind > 10.5) c = vC * vLook.y * (.3 + 1.6 * exp(-5. * fract(uTime * .55 - vLook.z)));
    else {

      // Paving with people on it: one walker to a cell, each on a short path.

      vec2 g = q / 3.2, id = floor(g), w = vec2(cell(id), cell(id + 9.)), at = .5 + .3 * vec2(sin(uTime * (.3 + w.x * .5) + w.y * 40.), cos(uTime * (.25 + w.y * .5) + w.x * 40.));
      float man = step(.45, cell(id + 21.)) * smoothstep(.17, .1, length(fract(g) - at)), tile = 1. - .22 * step(.46, max(abs(fract(q.x / 2.) - .5), abs(fract(q.y / 2.) - .5))) * smoothstep(.9, .3, px);
      float glowy = .5 + .5 * vnoise(q * .12 + 5.);
      c = vC * (lightOn * 1.2 + vLook.y * glowy) * tile;
      c = mix(c, mix(vec3(.9, .35, .2), vec3(.25, .5, .8), w.x) * .8, man * smoothstep(1.2, .4, px) * .9);
    }

    // Dusty air, seen only from inside the shaft.

    c += vC * vec3(.09, .11, .14) * uHaze * (.6 + .4 * abs(dot(n, V)));
    c = mix(c, vec3(.03, .034, .05) + L * .16, uHaze * (1. - exp(-pow(distance(cameraPosition, vWP) / 340., 1.7))));
    gl_FragColor = vec4(c, 1.);
  }`;

// The shaft's own material. The loop's bridge uses it too, so both take the levels' light.

const mats = new WeakMap();
export function belowMat(light, at) {
  if (mats.has(light)) return mats.get(light);
  const { x: X, z: Z } = SITES.harriman, hit = crossing(at), phi = Math.atan2(WEDGE[1], WEDGE[0]);
  let Y = -1e9;
  for (let i = 0; i < 24; i++) Y = Math.max(Y, at(X + Math.cos(i / 24 * 2 * Math.PI) * 46, Z + Math.sin(i / 24 * 2 * Math.PI) * 46));
  const mouth = [hit?.s0, hit?.s1].map(s => hit ? hit.path.sample(s) : { x: 0, y: 0, z: 0, dir: [1, 0, 0] });
  const mat = new THREE.ShaderMaterial({
    vertexColors: true, side: THREE.DoubleSide, vertexShader: BELOW_V, fragmentShader: BELOW_F,
    uniforms: {
      uAt: { value: new THREE.Vector3(X, Y, Z) }, uAxis: { value: new THREE.Vector2(WEDGE[0], WEDGE[1]) }, uClub: { value: new THREE.Vector2(Math.cos(phi), Math.sin(phi)).multiplyScalar(80) }, uTime: light.uTime, uHaze: { value: 0 },
      uHall: { value: new THREE.Vector2(hit ? Y + hit.y : 0, hit && hit.off < 20 ? 2.8 : 0) },
      uRope: { value: [new THREE.Vector3(), new THREE.Vector3()] },
      uMouth: { value: mouth.map(p => new THREE.Vector4(p.x, p.y, p.z, hit ? LOOP_R + 2.4 : 0)) }, uMouthDir: { value: mouth.map(p => new THREE.Vector3(...p.dir)) },
    },
  });
  mats.set(light, mat);
  return mat;
}

export default async function build(K) {
  const { THREE, V, HUE, P, at, rnd, lerp, ring, TAU, face } = K, [X, Z] = K.center, F = live(K), Air = air(K), U = K.deep(), D2 = air(Object.assign(Object.create(K), { light: deepOf(K.light) })), hit = crossing(at);
  let Y = -1e9;
  ring(24, a => { Y = Math.max(Y, at(X + Math.cos(a) * 46, Z + Math.sin(a) * 46)); });
  const cut = K.cut ?? { a: new THREE.Vector4(), b: new THREE.Vector4() };
  cut.a.set(X, Z, 0, 0);
  cut.b.set(...WEDGE);

  // pol gives a point at angle a from the wedge's axis, radius r and height y over the ground; w the same by the
  // compass (0 east, turning south).

  const PHI = Math.atan2(WEDGE[1], WEDGE[0]), dir = a => new V(Math.cos(PHI + a), 0, Math.sin(PHI + a));
  const pol = (a, r, y) => new V(X + Math.cos(PHI + a) * r, Y + y, Z + Math.sin(PHI + a) * r);
  const w = (deg, r) => [X + Math.cos(deg * Math.PI / 180) * r, Z + Math.sin(deg * Math.PI / 180) * r];
  const front = face(WEDGE[0], WEDGE[1]);

  const HX = X - 79, HZ = Z - 127, [RX, RZ] = w(-47, 104);
  K.place({
    name: 'Harriman Dome', kicker: 'Subcolony', district: site.district, at: pol(0, 30, -112), view: { dist: 470, az: 45, pol: 43 }, pri: 1,
    text: [
      'Harriman Dome is a subcolony beside Lunacent, and nearly all of it is underground. The faceted white dome on the surface is 75 meters across and covers the top of an elevator shaft. A reactor in heavy plate stands next to it behind two fences. Below, seven levels hang on the shaft like wheels on an axle.',
      'The machinery is at the top, where a meteor would hit first, with glowing tanks of greens and fish below it. The fifth level is the subdome, with shops and hotels around a plaza and a projected sky that NBN fills with clouds and ads. The homes are at the bottom, plain boxes stacked at right angles under a great deal of rock.',
      'Startups moved here first because the space was cheap, and many of the people they later let go have stayed. Rent drops with each stop of the elevator. Below the last stop on the public map, unregistered tunnels run on into the rock.',
    ],
  });
  K.place({
    name: 'Earthrise Hotel', kicker: 'Hotel and club', district: site.district, pri: 2, at: P(HX, 34, HZ), view: { dist: 235, az: 62, pol: 66 },
    text: [
      'The Earthrise Hotel gives tourists a safe version of Harriman, a short walk from the real one. Six terraces of balconied rooms climb inside a glass dome full of amber light, with palms and dinner tables along the edges. A tower rises from the middle and carries Club Earthrise in a wide saucer on top.',
      'The club has a glass roof and one long window to the north, where Earth stands over the horizon. Once an hour the staff dim the lights so that guests can photograph it. Local bands can earn a month\'s rent here in one night, though few of them mention the booking downstairs. For guests who do not want to queue, there is a small garden under glass on the same side of the hotel.',
    ],
  });
  K.place({
    name: 'Wyldside', kicker: 'G-mod club', district: site.district, pri: 2, at: pol(0, 84, -240), view: { dist: 300, az: 45, pol: 33 },
    text: [
      'Wyldside is a nightclub for g-mods, people with altered genes, down among the cheapest homes in Harriman. A cat\'s face in neon looks over the dance floor, and beams of pink, green and violet sweep the crowd. Many of the dancers have fur, feathers or a working tail.',
      'They call themselves wylders, and some save for years to visit a place where nobody stares at them. Gene engineers drink at the same bar, and plenty of clinic appointments are arranged on the dance floor. A lit corridor leads from the elevators to the club\'s door. It has a bad reputation, so newcomers wait at the elevators until someone from Wyldside comes to walk them in.',
    ],
  });

  // ---------- helpers ----------

  const quads = (S, list, o) => {
    const pos = [];
    for (const [a, b, c, d] of list) for (const p of [a, b, c, a, c, d]) pos.push(p.x, p.y, p.z);
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return S.add(g, o);
  };

  // A curved block between two radii, heights and angles.

  const arc = (S, r0, r1, y0, y1, a0, a1, n, o = {}) => {
    const q = [], full = Math.abs(a1 - a0) > TAU - .01;
    for (let i = 0; i < n; i++) {
      const a = lerp(a0, a1, i / n), b = lerp(a0, a1, (i + 1) / n);
      q.push([pol(a, r1, y0), pol(a, r1, y1), pol(b, r1, y1), pol(b, r1, y0)], [pol(a, r0, y1), pol(b, r0, y1), pol(b, r1, y1), pol(a, r1, y1)], [pol(b, r0, y0), pol(b, r0, y1), pol(a, r0, y1), pol(a, r0, y0)]);
      if (o.under) q.push([pol(a, r0, y0), pol(a, r1, y0), pol(b, r1, y0), pol(b, r0, y0)]);
    }
    if (!full) q.push([pol(a0, r0, y0), pol(a0, r0, y1), pol(a0, r1, y1), pol(a0, r1, y0)], [pol(a1, r1, y0), pol(a1, r1, y1), pol(a1, r0, y1), pol(a1, r0, y0)]);
    return quads(S, q, o);
  };

  // The struts of a geodesic dome, on the same net as the kit's dome with this yaw.

  const net = (x, z, y, r, H, detail, yaw, wd, o, cap = 0) => {
    const g = new THREE.IcosahedronGeometry(1, detail).rotateY(yaw), p = g.attributes.position, seen = new Set(), nodes = new Map();
    const pt = i => new V(x + p.getX(i) * r * 1.004, y + Math.max(p.getY(i), 0) * H * 1.006, z + p.getZ(i) * r * 1.004), key = v => `${v.x.toFixed(1)},${v.y.toFixed(1)},${v.z.toFixed(1)}`;
    for (let i = 0; i < p.count; i += 3) for (let k = 0; k < 3; k++) {
      const i0 = i + k, i1 = i + (k + 1) % 3;
      if (Math.max(p.getY(i0), p.getY(i1)) < .02) continue;
      const a = pt(i0), b = pt(i1), ka = key(a), kb = key(b), id = ka < kb ? ka + kb : kb + ka;
      nodes.set(ka, a); nodes.set(kb, b);
      if (seen.has(id)) continue;
      seen.add(id);
      K.beam(a, b, wd, wd, o);
    }
    if (cap) for (const v of nodes.values()) if (v.y > y + H * .15) K.drum(v.x, v.y - cap * .4, v.z, cap, cap * .8, cap * .8, { seg: 6, color: HUE.iron, gloss: .4 });
    return [...nodes.values()];
  };

  const crowd = K.near(900);

  // A dome's skin: a point at azimuth a and height angle b, e meters off the plates. d is the kit's dome, hex sided
  // where hex is true, turned by yaw.

  const skin = (d, { hex = false, yaw = 0 } = {}) => (a, b, e = .12) => {
    const side = hex ? Math.cos(TAU / 12) / Math.cos((((a - yaw) % (TAU / 6)) + TAU / 6) % (TAU / 6) - TAU / 12) : 1, r = (d.r * side + e) * Math.cos(b);
    return new V(d.x + Math.sin(a) * r, d.top - .3 + (d.H + e) * Math.sin(b), d.z + Math.cos(a) * r);
  };

  // Wear on a plascrete dome: welded seams, bolted patches, rust under the seams, a stenciled number, a ladder with
  // rails up to a hatch, and vents round the top. The number faces a0.

  const BARS = ['1110111', '0010010', '1011101', '1011011', '0111010', '1101011', '1101111', '1010010', '1111111', '1111011'];
  const wear = (d, a0, num, o = {}) => {
    const q = skin(d, o), S = K, m = 1 / d.r, dark = { color: 0x6f6a60, gloss: .25 }, line = (a, b, a1, b1, w, look) => S.beam(q(a, b), q(a1, b1), w, .16, look);
    for (const b of [.42, .86]) for (let i = 0; i < 18; i++) line(i / 18 * TAU, b, (i + 1) / 18 * TAU, b, .2, dark);
    for (let k = 0; k < 6; k++) for (let j = 0; j < 4; j++) line(a0 + .5 + k / 6 * TAU, .04 + j * .27, a0 + .5 + k / 6 * TAU, .31 + j * .27, .24, dark);
    for (let i = 0; i < 11; i++) {
      const a = rnd() * TAU, b = [.42, .86][i % 2] - .02, len = .12 + rnd() * .26;
      line(a, b, a, Math.max(b - len, .02), .3 + rnd() * .7, { color: [0x7d6248, 0x8d8272, 0x9a7a58][i % 3], gloss: .05 });
    }
    for (let i = 0; i < 8; i++) { const a = rnd() * TAU, b = .1 + rnd() * .7, w = 1.6 + rnd() * 2; line(a, b, a, b + w * .8 * m, w, { color: [0x9aa0a2, 0x6f8288, 0xa8764a, 0xc9c4b6][i % 4], gloss: .4, kind: 2 }); }
    [...String(num)].forEach((c, i, all) => {
      const h = 2.5 * m, w = 2.1 * m, a = a0 + (i - (all.length - 1) / 2) * w * 1.75 - w / 2, b = .3, look = { color: o.paint ?? 0x20333c, gloss: .1 }, P2 = [[0, 2, 1, 2], [0, 1, 0, 2], [1, 1, 1, 2], [0, 1, 1, 1], [0, 0, 0, 1], [1, 0, 1, 1], [0, 0, 1, 0]];
      P2.forEach(([x0, y0, x1, y1], k) => { if (BARS[c][k] === '1') S.beam(q(a + x0 * w, b + y0 * h, .22), q(a + x1 * w, b + y1 * h, .22), .75, .16, look); });
    });
    const al = a0 + 1.05, up = 9;
    for (const s of [-1, 1]) for (let j = 0; j < up; j++) { const e = s * .7 * m; crowd.bar(q(al + e, .02 + j * .12, .8), q(al + e, .14 + j * .12, .8), .06, { px: .8, color: HUE.hazard }); crowd.bar(q(al + e, .02 + j * .12, 0), q(al + e, .02 + j * .12, .8), .05, { color: HUE.hazard }); }
    for (let j = 0; j < up * 3; j++) crowd.beam(q(al - .6 * m, .04 + j * .04, .2), q(al + .6 * m, .04 + j * .04, .2), .12, .12, { color: HUE.iron });
    const hatch = q(al, 1.18, 0); S.drum(hatch.x, hatch.y - .5, hatch.z, 1.5, 1.3, 1.1, { seg: 12, color: HUE.hazard, kind: 7 }); S.drum(hatch.x, hatch.y + .6, hatch.z, .9, .9, .15, { seg: 12, color: HUE.amber, glow: 1.4 });
    for (let i = 0; i < 4; i++) { const v = q(a0 + 2.4 + i * .8, .98, 0); S.drum(v.x, v.y - .6, v.z, .7, .7, 2, { seg: 8, color: HUE.iron, gloss: .4 }); S.drum(v.x, v.y + 1.4, v.z, 1.1, .8, .5, { seg: 8, color: 0x8c8880 }); }
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; S.box(d.x + Math.sin(a) * (d.r + .5), d.y + 1, d.z + Math.cos(a) * (d.r + .5), 1.1, .7, .3, { color: i % 5 ? HUE.amber : 0x9fd4ff, glow: i % 4 ? 1.2 : .1, yaw: Math.atan2(-Math.sin(a), Math.cos(a)) }); }
  };

  // ---------- topdome ----------

  // The lid: one faceted dome 75 m across with lower domes grown round its foot.

  const D = K.dome(X, Z, 37.5, { type: 'geo', h: .62, yaw: .3, collar: 5, y: Y - .4, ring: 1.8, win: 1.2, color: 0xb4b0a6 });
  net(X, Z, D.top - .3, 37.5, D.H, 4, .3, .34, { color: 0x7c8084, kind: 6, glow: .5, gloss: .3 });
  for (const [a, r, R] of [[.5, 34, 13], [1.75, 35, 15], [2.95, 33, 12], [-2.1, 35, 14], [-.85, 34, 15]]) {
    await K.rest();
    const p = pol(a, r, 0), d = K.dome(p.x, p.z, R, { type: 'geo', h: .8, yaw: a, collar: 4, y: Y - .4, ring: 1.4, win: 1, color: 0xaca89f });
    net(p.x, p.z, d.top - .3, R, d.H, 2, a, .26, { color: 0x7c8084, kind: 6, glow: .4, gloss: .3 });
  }

  // The crown: a lit lantern over the spindle, with a mast.

  K.drum(X, D.apex - 2.2, Z, 11, 9.6, 3, { seg: 12, color: HUE.iron, kind: 2, gloss: .4 });
  K.drum(X, D.apex + .8, Z, 9.8, 9.8, .3, { seg: 12, color: HUE.hazard, kind: 7 });
  K.drum(X, D.apex + 1, Z, 3.2, 3.2, 5.4, { seg: 12, color: 0xffd9a0, glow: 1.5 });
  ring(12, a => { const q = (r, h) => new V(X + Math.cos(a) * r, D.apex + h, Z + Math.sin(a) * r); K.beam(q(8.2, .8), q(6.8, 6.6), .5, .5, { color: 0x4c4e52, kind: 2 }); K.bar(q(9.6, 1), q(9.6, 2.3), .06, { px: .7, gone: 1200 }); K.beam(q(6.9, 6.5), q(3, 8), .4, .4, { color: 0x4c4e52 }); });
  for (const h of [2.6, 4.6]) ring(12, a => { const q = b => new V(X + Math.cos(b) * 7.6, D.apex + h, Z + Math.sin(b) * 7.6); K.beam(q(a), q(a + TAU / 12), .25, .25, { color: 0xffb561, glow: .8 }); });
  K.drum(X, D.apex + 6.4, Z, 7.6, 4, 1.8, { seg: 12, color: HUE.crete, kind: 4 });
  for (const k of [0, 1]) Air.beam(new V(X, D.apex + 3.6, Z), new V(X + (k ? -58 : 58), D.apex + 1, Z), 1, 7, 0xffd9a0, { k: .5, move: 'spin', to: new V(X, 0, Z), mrate: .05 });

  // Projector ports throw NBN's program on the lid's plates. Riggers hang from the crown on ropes, and lamp trolleys
  // run round a rail.

  [[.15, 0xffd23a], [2.2, 0xffd23a], [4.3, 0x3ad0ff]].forEach(([a, c], i) => {
    Air.add(new THREE.SphereGeometry(38.6, 14, 8, a, 1.25, .55, .62).scale(1, D.H / 37.5, 1).translate(X, D.top, Z), 'screen', c, { amp: 1.9, k: .75, rate: .2, phase: i * .31 });
    const q = skin(D), m = Math.PI * 1.5 + a + .62;
    for (const e of [-.35, .35]) { const p = q(m + e, .22, 0), n = q(m + e, .22, 3.2), f = q(m + e * .5, .7, .6); K.bar(p, n, .9, { r1: 1.2, color: HUE.basalt, seg: 10, open: false }); K.add(new THREE.SphereGeometry(.8, 10, 6), { color: c, glow: 2.6, at: n }); Air.beam(n, f, .7, 5, c, { k: .55 }); }
  });
  { const q = skin(D);
    for (let i = 0; i < 30; i++) K.beam(q(i / 30 * TAU, 1.0, .8), q((i + 1) / 30 * TAU, 1.0, .8), .3, .3, { color: HUE.hazard });
    for (let i = 0; i < 5; i++) F.put({ move: 'spin', to: new V(X, 0, Z), mrate: i % 2 ? .012 : -.009, mphase: 0 }, S => { const p = q(i * 1.3, 1.0, 1.5); S.box(p.x, p.y - .5, p.z, 1.8, 1, 1.8, { color: HUE.hazard, kind: 7 }); S.box(p.x, p.y + .5, p.z, .9, .6, .9, { color: 0xfff2d8, glow: 4 }); });
    for (let i = 0; i < 9; i++) {
      const a = i * .7 + .2, b = .35 + (i * .37 % 1) * .45, top = q(a, 1.3, .3), p = q(a, b, 1.1), e = q(a, b + .16, 1.1);
      K.bar(top, e, .07, { px: 1, color: 0xe8d9a8, gone: 1500 });
      F.put({ move: 'shuttle', to: e.clone().sub(p), mrate: .03, mphase: i * .23 }, S => { figure(S, K, p.x, p.y, p.z, face(-Math.sin(a), -Math.cos(a)), { s: 1.25, color: [0xffa040, 0xe8e4d8][i % 2], trim: 0xffe0a0, arms: 1 }); if (i % 3 === 0) S.box(p.x, p.y + 1, p.z, .5, .5, .5, { color: 0xbfe0ff, glow: 6 }); });
      if (i % 3 === 0) K.beacon(q(a, b + .08, .5), 0xbfe0ff, { size: 1.6, mode: 'flicker' });
    }
  }
  K.bar(new V(X, D.apex + 8, Z), new V(X, D.apex + 21, Z), .3, { px: 1.2 });
  K.beacon(new V(X, D.apex + 21.5, Z), HUE.ruby, { size: 1.1, mode: 'pulse', rate: .5 });
  K.crew(X, Z, D, { n: 20 });
  for (const a of [.2, 1.3, 2.3, -1.5, -2.6]) { const p = pol(a, 62, 0); K.pool(p.x, p.z, 38, .16, [1, .84, .62]); }
  K.pool(X, Z, 110, .12, [1, .84, .62]);

  // ---------- Earthrise Hotel ----------

  const HR = 48, gy = at(HX, HZ), hy = h => new V(HX, gy + h, HZ), N = face(.12, -1);
  const HG = K.glass(HX, HZ, HR, { h: .62, ribs: 20, rings: 2, tint: 0xffb04a, glow: .55, collar: 6, ribGlow: .7, ribColor: 0xffc878, win: 1.1, pierce: [[HX, HZ, 8]] });

  // Six floors of rooms step up to the tower. Each room sits back behind a balcony, between dark walls. Lamps burn in
  // several tones, some rooms are dark, and planters, palms and tables stand along the terraces.

  const LAMPS = [[0xffb566, .95], [0xffd9a0, .75], [0xff9a4a, .8], [0xffc27a, .55], [0x9fc8ff, .6], [0xff7a8c, .6], [0xe8c890, .35], [0x2a2320, 0]];
  for (let i = 0; i < 6; i++) {
    const r = 39 - i * 5.2, y = gy + .3 + i * 4.3, n = Math.round(r * TAU / 4.4), q = (a, d, h) => new V(HX + Math.cos(a) * d, y + h, HZ + Math.sin(a) * d);
    K.drum(HX, y - .3, HZ, r - 1.9, r - 1.9, 4, { seg: 48, color: 0x2b221d });
    K.drum(HX, y + 3.55, HZ, r - .1, r - .1, .5, { seg: 48, color: 0x6b5a4a, gloss: .3 });
    K.drum(HX, y + 3.4, HZ, r + .1, r + .1, .16, { seg: 48, open: true, color: 0xffb765, glow: .85 });
    ring(n, (a, k) => {
      const w = TAU / n, m = a + w / 2, yaw = m - Math.PI / 2, [c, g] = LAMPS[Math.floor(rnd() * LAMPS.length)], pane = q(m, r - 1.75, 0);
      K.box(pane.x, y + .2, pane.z, r * w * .74, 2.9, .3, { color: c, glow: g, gloss: g ? .2 : .8, yaw });
      const wall = q(a, r - .9, 0); K.box(wall.x, y, wall.z, .34, 3.6, 2.2, { color: 0x4a3c32, yaw: a - Math.PI / 2 });
      for (const e of [-.17, .17]) { const p = q(m + e * w, r - 1.56, 0); crowd.box(p.x, y + .2, p.z, .12, 2.9, .12, { color: 0x1d1815, yaw }); }
      { const p = q(m, r - 1.56, 0); crowd.box(p.x, y + 2.3, p.z, r * w * .74, .12, .12, { color: 0x1d1815, yaw }); }
      crowd.beam(q(a, r + .3, 1.05), q(a + w, r + .3, 1.05), .1, .12, { color: 0xc9a878, gloss: .6 }); crowd.bar(q(a, r + .3, .1), q(a, r + .3, 1.05), .06, { color: 0xc9a878 });
      if (g && rnd() < .3) figure(crowd, K, q(m + .2 * w, r - .5, 0).x, y + .1, q(m + .2 * w, r - .5, 0).z, yaw + rnd() - .5, { color: [0x2f3b55, 0xd8c8a8, 0x9a2f4a, 0x3a5a48][k % 4], trim: 0xffe0a0 });
    });

    // The terrace on this floor's roof: a pale walk, planters of uneven length, parasols and lamps on some tables.

    const top = y + 4.05, deck = r - 2.2, P2 = (a, d) => [HX + Math.cos(a) * d, HZ + Math.sin(a) * d];
    if (i < 5) K.drum(HX, top - .02, HZ, r - .9, r - .9, .06, { seg: 48, color: 0xa58a6a, kind: 0, glow: .1 });
    for (let a = rnd(); a < TAU + .3; ) {
      const w = (2.4 + rnd() * 4.5) / deck, m = a + w / 2, [px, pz] = P2(m, r - .75), what = rnd();
      if (what < .62) {
        K.box(px, top, pz, deck * w, .75, 1.1, { color: 0x3f342c, yaw: m - Math.PI / 2 });
        await K.rest();
        for (let k = 0, c = Math.ceil(deck * w / 1.1); k < c; k++) { const [x, z] = P2(a + w * (k + .5) / c, r - .75 + (rnd() - .5) * .5), h = .55 + rnd() * .7; K.add(new THREE.IcosahedronGeometry(1, 0).scale(.75, h, .7).rotateY(rnd() * 6), { color: [0x2f6a35, 0x4a8a3c, 0x6d9a3a, 0x2a5a48, 0xb04a72, 0xd8894a][Math.floor(rnd() * 6)], glow: .1, at: [x, top + .7 + h * .6, z] }); }
      } else if (what < .8 && i < 4) {
        const [x, z] = P2(m, r - 2.6), h = 3.2 + rnd() * 1.6; K.bar(new V(x, top, z), new V(x + .3, top + h, z), .16, { color: 0x6a5238, seg: 5 }); for (let k = 0; k < 6; k++) { const b = k / 6 * TAU + a; K.add(new THREE.ConeGeometry(.42, 2.3, 3).rotateX(1.95).rotateY(b).translate(Math.sin(b) * 1, 0, Math.cos(b) * 1), { color: 0x4a8a44, glow: .1, at: [x + .3, top + h, z] }); }
      } else {
        await K.rest();
        const [x, z] = P2(m, r - 2.7), c = [0xb8483a, 0xe0c890, 0x3d6a7c][Math.floor(rnd() * 3)]; crowd.drum(x, top, z, .6, .6, .75, { seg: 8, color: 0x8a6a4a }); crowd.bar(new V(x, top, z), new V(x, top + 2.4, z), .06, { color: 0xc9a878 }); K.add(new THREE.ConeGeometry(1.5, .6, 8), { color: c, glow: .12, at: [x, top + 2.5, z] }); crowd.box(x, top + .8, z, .25, .3, .25, { color: 0xffc070, glow: 1.6 });
        for (const e of [-1, 1]) { const [fx, fz] = P2(m + e * 1.3 / deck, r - 2.7); figure(crowd, K, fx, top, fz, m + e, { color: [0xd8c8a8, 0x2f3b55, 0x9a2f4a][Math.floor(rnd() * 3)], trim: 0xffe0a0 }); }
      }
      a += w + (.5 + rnd() * 2.6) / deck;
    }
  }

  // The tower and Club Earthrise: a saucer with a glass roof and one long window toward Earth.

  const T0 = HG.apex + 9;
  K.drum(HX, gy, HZ, 7, 7, T0 - gy + 1, { seg: 24, color: 0x8d8070, win: 1.2 });
  ring(8, a => K.beam(new V(HX + Math.cos(a) * 7.4, HG.apex + 2, HZ + Math.sin(a) * 7.4), new V(HX + Math.cos(a) * 18, T0 + 1.6, HZ + Math.sin(a) * 18), .7, 1.1, { color: 0xffc878, kind: 6, glow: .9, gloss: .5 }));
  K.drum(HX, T0, HZ, 9, 22, 3.4, { seg: 48, color: 0x8f867a, kind: 2, gloss: .5 });
  K.drum(HX, T0 + 3.4, HZ, 22.4, 22.4, .7, { seg: 48, color: 0xffb040, glow: 1.2 });
  K.drum(HX, T0 + 4.1, HZ, 21, 21.6, 3.4, { seg: 48, color: 0x5a4a3c, win: 1.2 });
  K.drum(HX, T0 + 7.5, HZ, 22.8, 22.2, .8, { seg: 48, color: 0x6f675e, gloss: .5 });
  K.glass(HX, HZ, 19.5, { y: T0 + 7.8, h: .36, ribs: 12, rings: 1, collar: 1, tint: 0x86b8ff, glow: .7, ribGlow: .7, ribColor: 0xffe0b0 });
  K.drum(HX, T0 + 8.4, HZ, 8, 5, 2, { seg: 20, color: 0xff8a5a, glow: 1.1 });
  ring(14, a => K.drum(HX + Math.cos(a) * 14, T0 + 8.4, HZ + Math.sin(a) * 14, 1.1, 1.1, .8, { seg: 8, color: 0xffd9a0, glow: .8 }));
  const fN = new V(-Math.sin(N), 0, Math.cos(N));
  K.box(HX + fN.x * 20.4, T0 + 3.9, HZ + fN.z * 20.4, 17, 4.6, 5, { color: 0x20242c, gloss: .9, yaw: N });
  K.box(HX + fN.x * 23, T0 + 4.7, HZ + fN.z * 23, 15, 3, .3, { color: 0x7ab4ff, glow: 1.1, yaw: N });
  ring(20, (a, i) => K.beacon(new V(HX + Math.cos(a) * 23, T0 + 8.8, HZ + Math.sin(a) * 23), i % 2 ? HUE.amber : HUE.white, { size: .45, mode: 'chase', phase: i / 20, rate: .5 }));

  // Dark ribs cross the saucer's belly, so it does not read as one white plate.

  ring(24, a => K.beam(new V(HX + Math.cos(a) * 9.4, T0 - .1, HZ + Math.sin(a) * 9.4), new V(HX + Math.cos(a) * 22.2, T0 + 3.1, HZ + Math.sin(a) * 22.2), .5, .6, { color: 0x3a322b, gloss: .4 }));

  // The name over the club on both show sides, and the marquee at the door toward the topdome.

  for (const [yaw, txt] of [[face(.88, .47), 'EARTHRISE'], [face(-.75, .66), 'EARTHRISE']]) {
    const f = new V(-Math.sin(yaw), 0, Math.cos(yaw));
    K.letters(txt, { at: new V(HX, T0 + 19.5, HZ).addScaledVector(f, 3), yaw, size: 8.5, color: 0xffb648, mode: 'lit', glow: 1.3 });
    for (const k of [-1, 1]) K.bar(new V(HX + Math.cos(yaw) * 14 * k, T0 + 9, HZ + Math.sin(yaw) * 14 * k), new V(HX + f.x * 2.4 + Math.cos(yaw) * 20 * k, T0 + 24, HZ + f.z * 2.4 + Math.sin(yaw) * 20 * k), .22, { px: 1 });
  }
  const mq = face(79, 127), mf = new V(-Math.sin(mq), 0, Math.cos(mq)), M = r => new V(HX, 0, HZ).addScaledVector(mf, r);
  { const p = M(HR + 5); K.box(p.x, gy - .5, p.z, 26, 8, 12, { color: HUE.crete, kind: 4, yaw: mq }); const c = M(HR + 13); K.box(c.x, gy + 6.2, c.z, 30, 1.2, 10, { color: 0x3a2c22, yaw: mq }); const e = M(HR + 18.2);
    K.box(e.x, gy + 6.4, e.z, 30, .7, .4, { color: 0xffb040, glow: 2.4, yaw: mq }); K.letters('CLUB EARTHRISE', { at: new V(e.x, gy + 8.8, e.z), yaw: mq, size: 2.3, color: 0xffe6b8, mode: 'lit' });
    const d = M(HR + 11.2); K.box(d.x, gy, d.z, 16, 4.6, .4, { color: 0xffc070, glow: 1.2, yaw: mq }); K.pool(e.x, e.z, 36, .6); }
  ring(10, a => K.pool(HX + Math.cos(a) * 62, HZ + Math.sin(a) * 62, 36, .3, [1, .7, .34]));
  K.tube([[M(HR + 17).x, M(HR + 17).z], [X + -.53 * 46, Z - .85 * 46]], 2.8, { windows: true });
  for (const [dx, dz, l] of [[-78, 6, 'emerald'], [-70, -44, 'emerald']]) { K.pad(HX + dx, HZ + dz, 15, { mark: 'h', light: l }); K.pool(HX + dx, HZ + dz, 32, .6); }
  K.tube([[HX - 63, HZ + 5], [HX - 47, HZ + 4]], 2.2);

  // A garden terrace under small glass on the Earth side, for the guests who will not queue for the club.

  K.glass(HX + 22, HZ - 62, 14, { h: .5, tint: 0xa8ff9a, glow: .7, ribs: 10, rings: 1, ribGlow: .7 });
  ring(9, a => K.add(new THREE.ConeGeometry(1.4, 4 + rnd() * 3, 5), { color: 0x4a8a3c, glow: .2, at: [HX + 22 + Math.cos(a) * 8, at(HX + 22, HZ - 62) + 3, HZ - 62 + Math.sin(a) * 8] }));
  K.pool(HX + 22, HZ - 62, 34, .5, [.6, 1, .55]);

  // ---------- the power dome ----------

  // A sealed polyhedron in heavy plate. Red lamps sit on its joints and two fences stand round it.

  const ry = at(RX, RZ), shell = new THREE.IcosahedronGeometry(23, 1).rotateY(.4);
  { const p = shell.attributes.position, out = [];
    for (let i = 0; i < p.count; i += 3) if (Math.max(p.getY(i), p.getY(i + 1), p.getY(i + 2)) > -7) for (let k = i; k < i + 3; k++) out.push(p.getX(k), Math.max(p.getY(k), -8), p.getZ(k));
    const plate = out.filter((_, i) => { const j = Math.floor(i / 9) * 9, y = (out[j + 1] + out[j + 4] + out[j + 7]) / 3; return y < 1 || y > 20 || (j / 9) % 7 === 3; });
    K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(plate, 3)), { color: 0x8f9296, kind: 2, gloss: .45, at: [RX, ry + 9, RZ] });
    const seen = new Set(), key = v => v.toArray().map(n => n.toFixed(1)).join();
    for (let i = 0; i < out.length; i += 9) for (let k = 0; k < 3; k++) {
      const a = new V(...out.slice(i + k * 3, i + k * 3 + 3)), e = (k + 1) % 3, b = new V(...out.slice(i + e * 3, i + e * 3 + 3)), ka = key(a), kb = key(b);
      if (a.y < -7.5 && b.y < -7.5) continue;
      for (const [kk, v] of [[ka, a], [kb, b]]) if (!seen.has(kk) && v.y > -2) { seen.add(kk); K.beacon(new V(RX, ry + 9, RZ).addScaledVector(v, 1.05), HUE.ruby, { size: .75, mode: 'pulse', rate: .35, phase: rnd() * .2 }); }
      const id = ka < kb ? ka + kb : kb + ka;
      if (seen.has(id)) continue;
      seen.add(id);
      const o = new V(RX, ry + 9, RZ);
      K.beam(o.clone().addScaledVector(a, 1.012), o.clone().addScaledVector(b, 1.012), 1.5, 1.5, { color: 0x4c4e52, gloss: .4, kind: 2 }).beam(o.clone().addScaledVector(a, 1.055), o.clone().addScaledVector(b, 1.055), .28, .28, { color: 0xff3322, glow: 1.5, kind: 6 });
    }
  }
  K.drum(RX, ry - 1, RZ, 26, 24.5, 4, { seg: 10, color: HUE.block, kind: 4 });
  K.drum(RX, ry + 3, RZ, 24.6, 24.6, .5, { seg: 10, color: HUE.red, glow: 1.6 });

  // The core burns behind the open facets: a pulsing ball in turning rings, on a stem between magnets.

  const core = new V(RX, ry + 15, RZ);
  F.put({ fx: 'breathe', rate: .3, amp: 1.1 }, S => { S.add(new THREE.IcosahedronGeometry(6, 3), { color: 0xff5a26, glow: 1.5, at: core }); S.drum(RX, ry + 3.4, RZ, 21, 21, .3, { seg: 20, color: 0xff3a1a, glow: .3 }); });
  F.put({ fx: 'run', rate: .3, amp: 2.4 }, S => S.drum(RX, ry + 4, RZ, 2.4, 1.6, 6, { seg: 10, color: 0xffa060, glow: 1.3 }));
  [[9, .05, 0], [11.4, -.035, .9], [13.6, .024, -.8]].forEach(([r, mrate, tilt], i) => F.put({ move: 'spin', to: core, mrate }, S => { S.add(new THREE.TorusGeometry(r, .5, 6, 36).rotateX(Math.PI / 2 + tilt), { color: 0x8a8f98, gloss: .7, at: core }); for (let k = 0; k < 4; k++) { const a = k / 4 * TAU, p = new V(Math.cos(a) * r, 0, Math.sin(a) * r).applyAxisAngle(new V(1, 0, 0), tilt).add(core); S.box(p.x, p.y - .8, p.z, 1.8, 1.6, 1.8, { color: i ? 0xffb060 : 0xff5030, glow: 1.6 }); } }));
  ring(8, a => { const p = new V(RX + Math.cos(a) * 17, ry + 3, RZ + Math.sin(a) * 17); K.beam(p, p.clone().add(new V(-Math.cos(a) * 5, 9, -Math.sin(a) * 5)), 1.6, 1.6, { color: 0x3a3c42, kind: 2 }); K.beam(p.clone().setY(p.y + 1), p.clone().add(new V(-Math.cos(a) * 4.4, 8, -Math.sin(a) * 4.4)), .4, 1.9, { color: 0xff4a22, glow: 1.2 }); });
  Air.glow(core, 19, 0xff5a2a, { k: .55, rate: .3 });

  for (const R of [31, 36]) ring(18, (a, i) => {
    const b = a + TAU / 18, p = P(RX + Math.cos(a) * R, -1, RZ + Math.sin(a) * R), q = P(RX + Math.cos(b) * R, -1, RZ + Math.sin(b) * R), u = h => v => v.clone().setY(v.y + h);
    K.bar(p, u(6)(p), .2, { px: 1 });
    for (const h of [2.4, 4.2, 5.8]) K.bar(u(h)(p), u(h)(q), .07, { px: .7, gone: 1500 });
    if (R > 33 && i % 3 === 0) { K.box(p.x, p.y, p.z, 3.4, 11, 3.4, { color: HUE.basalt, win: .8, yaw: -a }); K.box(p.x, p.y + 11, p.z, 4.4, .8, 4.4, { color: HUE.red, glow: 1.3, yaw: -a }); }
  });
  K.pool(RX, RZ, 66, .8, [1, .2, .13]);
  K.letters('POWER', { at: new V(RX, ry + 1.2, RZ).add(dir(-.45).multiplyScalar(26.2)), yaw: face(dir(-.45).x, dir(-.45).z), size: 2.6, color: HUE.red, mode: 'lit' });

  // Coolant runs to a radiator bank on legs. Its fins glow dull red at the root and the dust shimmers over them. Beside
  // it stands the switchyard. Striped barriers close the site off.

  { const bx = RX + 46, bz = RZ - 26, by = at(bx, bz), hot = { color: 0xff3a18 };
    for (const k of [-1, 1]) {
      const pts = [[RX + 22, RZ - 12 + k * 2], [RX + 32, RZ - 15 + k * 2], [bx - 17, bz + k * 5], [bx + 17, bz + k * 5]].map(([x, z], i) => new V(x, i > 1 ? by + 3.4 : at(x, z) + 2.4, z));
      for (let i = 0; i < 3; i++) K.bar(pts[i], pts[i + 1], 1, { color: k > 0 ? 0xb8bcc0 : 0x9a4a34, seg: 10, open: false, gloss: .5 });
      for (let i = 0; i < 9; i++) { const u = i / 3, p = pts[Math.floor(u)].clone().lerp(pts[Math.min(3, Math.floor(u) + 1)], u % 1); K.drum(p.x, p.y - 1.4, p.z, 1.3, 1.3, .5, { seg: 10, color: HUE.iron }); K.bar(p.clone().setY(p.y - 4), p, .3, { color: HUE.iron }); }
      for (const e of [-15, 0, 15]) { K.bar(new V(bx + e, by - 1, bz + k * 6.4), new V(bx + e, by + 14.4, bz + k * 6.4), .35, { color: 0x54565c, px: 1 }); K.beam(new V(bx + e, by + 1, bz + k * 6.4), new V(bx + e, by + 13, bz - k * 6.4), .25, .25, { color: 0x54565c }); }
      K.beam(new V(bx - 17, by + 14.2, bz + k * 6.4), new V(bx + 17, by + 14.2, bz + k * 6.4), .6, .6, { color: HUE.hazard, kind: 7 });
      K.beam(new V(bx - 17, by + 4.6, bz + k * 6.4), new V(bx + 17, by + 4.6, bz + k * 6.4), .6, .6, { color: 0x54565c });
    }
    for (let i = 0; i < 13; i++) {
      const x = bx - 15.6 + i * 2.6;
      K.box(x, by + 4.8, bz, .3, 9.2, 12, { color: 0xc8c4ba, gloss: .1 });
      F.put({ fx: 'breathe', rate: .3, phase: -i * .05, amp: .9 }, S => { S.box(x, by + 4.8, bz, .5, 2.2, 12.1, { ...hot, glow: 1.1 }); S.box(x, by + 7, bz, .42, 2, 12.1, { ...hot, glow: .4 }); S.box(x, by + 9, bz, .36, 1.6, 12.1, { ...hot, glow: .12 }); });
    }
    for (let i = 0; i < 9; i++) Air.glow(new V(bx - 14 + i * 3.6, by + 13, bz + (i % 3 - 1) * 3), 5.5, 0xff5a30, { k: .2, amp: 13, rate: .16, phase: i * .37 });
    K.pool(bx, bz, 34, .5, [1, .3, .16]);
    const sx = RX + 44, sz = RZ + 8, sy = at(sx, sz);
    K.box(sx, sy - .6, sz, 26, 1, 17, { color: HUE.block, kind: 4 });
    for (let i = 0; i < 6; i++) {
      const x = sx - 9 + (i % 3) * 9, z = sz - 4 + Math.floor(i / 3) * 8;
      K.box(x, sy + .4, z, 4.6, 3.8, 3.4, { color: 0x5b6a66, kind: 2, gloss: .3 }).box(x, sy + 1, z, 5.6, 2.6, 2.2, { color: 0x3c4644 }).box(x + 1.4, sy + 1.6, z + 1.75, .8, .8, .1, { color: 0xff4a2a, glow: 2 });
      for (const e of [-1.4, 0, 1.4]) { for (let j = 0; j < 4; j++) K.drum(x + e, sy + 4.2 + j * .55, z, .42, .3, .4, { seg: 8, color: 0x8a5a3c }); K.sag(new V(x + e, sy + 6.6, z), new V(x + e, sy + 11, sz + (i < 3 ? -9 : 9)), .05, .06, 3, { px: .7, gone: 1200 }); }
    }
    for (const k of [-9, 9]) { for (const e of [-12, 12]) K.bar(new V(sx + e, sy - 1, sz + k), new V(sx + e, sy + 11.6, sz + k), .3, { px: 1 }); K.beam(new V(sx - 13, sy + 11.4, sz + k), new V(sx + 13, sy + 11.4, sz + k), .5, .5, { color: 0x54565c }); }
    K.beacon(new V(sx, sy + 11.6, sz - 9), 0x8fc8ff, { size: 1.4, mode: 'flicker' });
    K.pool(sx, sz, 28, .45, [.75, .87, 1]);
    for (let i = 0; i < 26; i++) { const a = -2 + i / 26 * 4.6, r = i < 10 ? 41 : 74, p = P(RX + Math.cos(a) * r * (Math.cos(a) > 0 ? 1 : .56), -.2, RZ + Math.sin(a) * 41), l = Math.hypot(p.x - X, p.z - Z), g = Math.atan2(p.z - Z, p.x - X) * 180 / Math.PI; if (l < 60 || g > -25) continue; K.box(p.x, p.y, p.z, 6, 1.5, .5, { color: HUE.hazard, kind: 7, yaw: a + Math.PI / 2 }); if (i % 3 === 0) K.box(p.x, p.y + 1.5, p.z, .5, .5, .5, { color: HUE.red, glow: 3 }); }
    for (const [x, z, a] of [[RX + 26, RZ + 30, 2], [bx - 4, bz + 16, .4], [bx + 6, bz + 15, -.5], [sx - 16, sz - 3, 1.7]]) figure(crowd, K, x, at(x, z), z, a, { s: 1.15, color: 0xffa040, trim: 0xffe0a0, arms: 1 });
    { const x = bx + 27, z = bz - 2; rover(K, K, x, at(x, z), z, 2.2, { s: 1.4, load: 0xb23a28 }); }
  }
  { const g = w(-47, 66), h = w(-47, 48); K.tube([g, h], 3, { bandColor: HUE.red, band: 1.6 }); }

  // Life on the surface: patches and hatches on the lid, screens at its foot, crews, rovers and taxis, and the club's
  // lights, which sweep and pulse over the hotel.

  for (let i = 0; i < 46; i++) { const a = rnd() * TAU, b = .12 + rnd() * .95, v = (k, e) => new V(X + Math.cos(a + k) * Math.cos(b + e) * 37.8, D.top - .3 + Math.sin(b + e) * (D.H + .3), Z + Math.sin(a + k) * Math.cos(b + e) * 37.8), w = 1.4 + rnd() * 2.6; K.beam(v(0, 0), v(0, w / 26), w, .35, { color: [0x8a8378, 0x6f7a80, 0x9a6a4a, 0xc4beb0][i % 4], kind: 2 }); if (i % 5 === 0) { const p = v(0, 0); K.drum(p.x, p.y - .4, p.z, 1.1, .8, 1.5, { seg: 8, color: HUE.iron }); K.box(p.x, p.y + 1.1, p.z, .6, .5, .6, { color: i % 2 ? 0x9fe4ff : HUE.amber, glow: 3 }); } }
  for (const [a, c, k] of [[.05, 0xffd23a, 0], [-1.35, 0x3ad0ff, 1], [2.1, 0xffd23a, 2], [1.12, 0xff5a8a, 3]]) { const p = pol(a, 58, 0), f = dir(a), yw = face(f.x, f.z), y = at(p.x, p.z); K.box(p.x, y + 5, p.z, 16.6, 9.6, .8, { color: 0x15161a, yaw: yw }); for (const e of [-6, 6]) K.bar(new V(p.x - f.z * e, y - 1, p.z + f.x * e), new V(p.x - f.z * e, y + 5, p.z + f.x * e), .35, { color: HUE.iron }); Air.screen(new V(p.x + f.x * .8, y + 9.8, p.z + f.z * .8), yw, 15.6, 8.6, c, { k: 1.4, rate: .24, phase: k * .3 }); }
  for (let i = 0; i < 30; i++) { const a = rnd() * TAU, p = pol(a, 50 + rnd() * 22, 0); p.y = at(p.x, p.z); if (i < 18) figure(crowd, K, p.x, p.y, p.z, rnd() * TAU, { s: 1.05, color: [0xe8e4d8, 0xd89a4a, 0x8ab0c8][i % 3], trim: 0xffe0b0, arms: i % 2 }); else { const e = pol(a + .3, 56 + rnd() * 24, 0); e.y = at(e.x, e.z); F.put({ move: 'shuttle', to: e.sub(p), mphase: rnd(), mrate: .015 }, S => figure(S, K, p.x, p.y, p.z, a, { s: 1.05, color: [0xe8e4d8, 0xd89a4a, 0x8ab0c8][i % 3], trim: 0xffe0b0 })); } }
  for (const [a0, a1, r, c] of [[1.6, 2.5, 84, 0xd8a83a], [2.3, 3.1, 100, 0x8a3a2e], [-2.4, -1.75, 70, 0x3f5a70]]) { const p = pol(a0, r, 0), e = pol(a1, r, 0); p.y = at(p.x, p.z) + .1; e.y = at(e.x, e.z) + .1; F.put({ move: 'shuttle', to: e.clone().sub(p), mphase: rnd(), mrate: .016 }, S => rover(S, K, p.x, p.y, p.z, face(e.x - p.x, e.z - p.z), { s: 1.3, color: 0xd8d4c8, load: c })); }
  [[.02, 60, 30], [-.03, 44, 22], [.025, 74, 38]].forEach(([mrate, r, h], i) => F.put({ move: 'spin', to: new V(HX, 0, HZ), mrate, mphase: i * .3 }, S => { const x = HX + r, y = gy + h + 20, k = Math.sign(mrate); S.box(x, y, HZ, 2.2, 1.6, 5, { color: [0xffc23a, 0xe8e4d8, 0xffc23a][i], glow: .3 }); S.box(x, y + 1.2, HZ + k, 1.9, .9, 2.4, { color: 0xbfe4ff, glow: 1 }); S.box(x, y + .4, HZ + k * 2.6, 1.8, .4, .3, { color: 0xffffff, glow: 6 }); S.box(x, y + .4, HZ - k * 2.6, 1.8, .4, .3, { color: HUE.red, glow: 5 }); }));
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .5, b = new V(HX + Math.cos(a) * 21, T0 + 8, HZ + Math.sin(a) * 21); Air.beam(b, b.clone().add(new V(Math.cos(a) * 30, 90, Math.sin(a) * 30)), .8, 7, i % 2 ? 0xffb648 : 0xff7a5a, { k: .8, move: 'rock', to: b, mphase: a, mrate: .06 + i * .013, mamp: .35 }); }
  Air.glow(new V(HX, T0 + 5, HZ), 26, 0xffa040, { k: .1, rate: .3 }); Air.glow(new V(HX, T0 + 9, HZ), 14, 0xff6a8a, { k: .28, rate: .9 });
  ring(40, (a, i) => { for (const [r, h, k] of [[22.9, 3.9, 1], [23.2, 7.9, -1]]) F.put({ fx: 'run', phase: (i % 5) / 5, rate: k * .9, amp: 2.2 }, S => S.box(HX + Math.cos(a) * r, T0 + h, HZ + Math.sin(a) * r, .6, .6, .6, { color: i % 2 ? 0xffd080 : 0xff9a5a, glow: 1.2 })); });
  ring(24, (a, i) => F.put({ fx: 'rack', phase: i / 24, rate: 1.7 }, S => S.box(HX + Math.cos(a) * 11.5, T0 + 8.6, HZ + Math.sin(a) * 11.5, 2.4, .2, 2.4, { color: [0xff4aa8, 0xffb648, 0x7ab4ff][i % 3], glow: 1.8 })));
  ring(18, (a, i) => figure(crowd, K, HX + Math.cos(a) * (13 + i % 3 * 2), T0 + 8.5, HZ + Math.sin(a) * (13 + i % 3 * 2), a, { color: [0x2f3b55, 0xd8c8a8, 0x9a2f4a][i % 3], trim: 0xffe0a0 }));
  { const a = new V(HX + 8.4, gy + 8, HZ + 4.4), h = T0 - gy - 12; K.bar(a.clone(), a.clone().setY(a.y + h), .3, { color: 0xffe0a0, glow: .8 }); F.put({ move: 'shuttle', to: new V(0, h, 0), mrate: .05 }, S => S.box(a.x, a.y, a.z, 2.6, 3.4, 2.6, { color: 0xfff0cc, glow: 1.1 })); }

  // ---------- service domes, old works and the way to the neighbors ----------

  let num = 11;
  for (const [deg, r, R, t, poor] of [[222, 74, 10, 'geo', 0], [168, 78, 12, 'geo', 1], [192, 138, 12, 'geo', 1], [146, 92, 11, 'hex', 1], [212, 124, 9, 'rib', 0], [118, 118, 13, 'geo', 0], [-72, 112, 9, 'hex', 1], [-88, 86, 11, 'geo', 0]]) {
    const [x, z] = w(deg, r), yaw = rnd() * 6, d = K.dome(x, z, R, { type: t, poor: !!poor, locks: 1, yaw, ring: rnd() < .6 ? 1.3 : 0, ringColor: [HUE.amber, 0x9fd4ff, HUE.amber][Math.floor(rnd() * 3)], win: .7 });
    await K.rest();
    wear(d, deg > 200 || deg < 0 ? 2.6 : .2, num++, { hex: t === 'hex', yaw, paint: poor ? 0x8a2f20 : 0x20333c });
    K.pool(x, z, R * 2.5, .28, rnd() < .3 ? [.6, .8, 1] : [1, .72, .42]);
  }

  // Four clear domes show what they hold. floor is the deck inside, i counts places on it.

  const clear = (deg, r, R, tint, glow, floor) => {
    const [x, z] = w(deg, r), d = K.glass(x, z, R, { h: .66, ribs: 12, rings: 2, tint, glow, collar: 2.4, ribGlow: .08, ribColor: 0x9aa4aa, win: 1 }), y = d.top - .2;
    K.drum(x, y - 1.4, z, R * .97, R * .97, 1.4, { seg: 28, ...floor });
    K.lock(x + Math.sin(2.7) * (R + 3), z + Math.cos(2.7) * (R + 3), face(Math.sin(2.7), Math.cos(2.7)), { s: .8 });
    return { x, z, y, R, q: (a, k, h = 0) => new V(x + Math.sin(a) * R * k, y + h, z + Math.cos(a) * R * k) };
  };

  // Hydroponics: racks of green in pink light, a picker's cart and mist.

  { const { x, z, y, q } = clear(160, 118, 18, 0xff8ad0, .3, { color: 0x3a3038, glow: .05 });
    for (let i = -3; i <= 3; i++) {
      const L = Math.sqrt(15.5 ** 2 - (i * 4.1) ** 2) * 2, bx = x + i * 4.1, tall = 7.6 - Math.abs(i) * 1.1;
      for (let h = 0; h < tall; h += 1.9) {
        K.box(bx, y + .5 + h, z, 1.9, .25, L, { color: 0xd8dce0, gloss: .4 }).box(bx, y + 2.1 + h, z, .35, .12, L, { color: 0xff5ac0, glow: 2 });
        for (let u = -L / 2 + .8; u < L / 2; u += 1.5) K.add(new THREE.IcosahedronGeometry(.75, 0).scale(1, .75 + rnd() * .5, 1), { color: [0x4fc84a, 0x8ad83a, 0x2f9a58, 0xd84a5a][Math.floor(rnd() * 3.3)], glow: .34, at: [bx, y + 1.1 + h, z + u] });
      }
      for (const e of [-1, 1]) K.bar(new V(bx, y, z + e * (L / 2 - .3)), new V(bx, y + tall + 1, z + e * (L / 2 - .3)), .14, { color: 0xb8bcc0 });
    }
    for (const i of [-2.5, -.5, 1.5]) F.put({ move: 'shuttle', to: new V(0, 0, 17), mrate: .03, mphase: i * .3 }, S => { S.box(x + i * 4.1, y + .2, z - 8, 1.3, .8, 2, { color: HUE.hazard }); figure(S, K, x + i * 4.1, y + 1, z - 8, 0, { color: 0xf0f0ea, trim: 0xffb0e0, arms: 1 }); });
    for (let i = 0; i < 7; i++) Air.glow(q(i * .9, .45, 2), 6, 0xff8ad8, { k: .12, amp: 6, rate: .07, phase: i * .29 });
    K.pool(x, z, 48, .7, [1, .34, .75]);
  }

  // The pool hall: blue water with lanes, swimmers, a diving tower and palms.

  { const { x, z, y, q, R } = clear(203, 92, 15, 0x8ae0ff, .22, { color: 0xc8c0ae, glow: .03 });
    K.box(x, y - .1, z, 19, .25, 12.4, { color: 0xf4f6f4, glow: .2 }).box(x, y + .1, z, 17.6, .12, 11, { color: 0x189ac8, glow: .75, gloss: .9 });
    for (const k of [-3.6, -1.2, 1.2, 3.6]) K.box(x, y + .24, z + k, 17.4, .1, .18, { color: k > 0 ? 0xffe0a0 : 0xffffff, glow: .7 });
    Air.water(new V(x, y + .4, z), 6.4, 0x9ff0ff, { k: .5 });
    for (let i = 0; i < 6; i++) F.put({ move: 'shuttle', to: new V(14, 0, 0), mrate: .04 + i * .006, mphase: i * .37 }, S => S.box(x - 7, y + .2, z - 4.8 + i * 1.9, 1.7, .35, .6, { color: [0xc89878, 0xa06a48, 0xe0b898][i % 3], glow: .2 }).box(x - 5.9, y + .3, z - 4.8 + i * 1.9, .45, .45, .45, { color: [0xff4a5a, 0xffd23a, 0xffffff][i % 3], glow: .8 }));
    const t = q(-1.57, .72); K.box(t.x, t.y, t.z, 1.2, 6.4, 1.8, { color: 0xf2f0ea }).box(t.x + 1.8, t.y + 6.2, t.z, 4.6, .2, 1.4, { color: 0x3ad0ff, glow: .9 });
    F.put({ move: 'loop', to: new V(3.4, -6, 0), mrate: .22 }, S => figure(S, K, t.x + 3, t.y + 6.4, t.z, -1.57, { color: 0xc89878, trim: 0xffd23a }));
    for (let i = 0; i < 9; i++) { const p = q(i / 9 * TAU + .35, .83); if (i % 2) { K.bar(p, p.clone().setY(p.y + 3.4), .16, { color: 0x7a5a3a }); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; K.beam(p.clone().setY(p.y + 3.4), p.clone().add(new V(Math.cos(a) * 1.7, 2.8, Math.sin(a) * 1.7)), .55, .1, { color: 0x3fae58, glow: .16 }); } } else { figure(crowd, K, p.x, p.y, p.z, i, { color: [0xff8a5a, 0x3ad0ff, 0xffffff][i % 3] }); K.box(p.x + 1.4, p.y, p.z, .9, .5, 2, { color: 0xffd23a, glow: .2 }); } }
    K.pool(x, z, R * 2.8, .6, [.4, .85, 1]);
  }

  // The workshop: a rover on a lift, benches, a robot arm that swings, and welding sparks.

  { const { x, z, y, q } = clear(150, 168, 13, 0xffc27a, .16, { color: 0x4a4c50, kind: 2 });
    for (const [a, b] of [[-1.7, -2.2], [1.7, -2.2], [-1.7, 2.2], [1.7, 2.2]]) K.bar(new V(x + a, y, z + b), new V(x + a, y + 3.2, z + b), .22, { color: HUE.hazard });
    K.box(x, y + 3, z, 4.4, .4, 6.4, { color: HUE.hazard, kind: 7 }); rover(K, K, x, y + 3.4, z, .1, { s: 1.05, color: 0xe06a34, load: 0x5a7a84 });
    for (let i = 0; i < 7; i++) { const p = q(i * .8 + 1.2, .74), yw = face(p.x - x, p.z - z); K.box(p.x, p.y, p.z, 4.2, 1.1, 1.4, { color: [0x2a6f78, 0x8a3a2c, 0x5a5c5e][i % 3], yaw: yw }); K.box(p.x, p.y + 2.8, p.z, 3.6, .14, .4, { color: 0xfff0d0, glow: 2.2, yaw: yw }); if (i % 2) figure(crowd, K, x + (p.x - x) * .8, y, z + (p.z - z) * .8, yw, { color: 0xffa040, trim: 0xffe0a0, arms: 1 }); else K.box(p.x, p.y + 1.1, p.z, 1.1, .9, .8, { color: 0xc8a03a, yaw: yw }); }
    const b = q(2.2, .45); F.put({ move: 'rock', to: b, mphase: 0, mrate: .09, mamp: .3 }, S => { const e = b.clone().add(new V(-1.4, 4.4, -.6)), g = b.clone().add(new V(-3.2, 2.9, -1)); S.drum(b.x, b.y, b.z, .8, .6, .9, { color: 0xff8a2a, seg: 10 }).beam(b, e, .5, .5, { color: 0xff8a2a }).beam(e, g, .4, .4, { color: 0xff8a2a }); S.box(g.x, g.y - .5, g.z, .4, .5, .4, { color: 0xcfe6ff, glow: 7 }); });
    for (const [a, h] of [[2.6, 3.4], [-.6, 4.4]]) { const p = q(a, .2, h); K.beacon(p, 0xcfe6ff, { size: 2, mode: 'flicker' }); Air.glow(p, 4.5, 0x9fc8ff, { k: .5, rate: 3.1 }); for (let i = 0; i < 6; i++) F.put({ move: 'loop', to: new V(Math.cos(i * 1.7) * 2.2, -2.6, Math.sin(i * 1.7) * 2.2), mrate: 1.1 + i * .13, mphase: i * .21 }, S => S.box(p.x, p.y, p.z, .14, .14, .14, { color: 0xffc060, glow: 6 })); }
    K.pool(x, z, 36, .7, [1, .74, .42]);
  }

  // The school garden: a lawn with beds, a fruit tree, a slide and children who run in a ring.

  { const { x, z, y, q } = clear(172, 176, 15, 0xfff0c0, .18, { color: 0x4a7a40, glow: .05 });
    K.add(new THREE.RingGeometry(8.3, 9.9, 40).rotateX(-Math.PI / 2), { color: 0xe0c898, glow: .14, at: [x, y + .08, z] });
    K.bar(q(0, 0), q(0, 0, 4.4), .5, { r1: .3, color: 0x6a4a30 });
    for (let i = 0; i < 12; i++) { const a = i * 2.4, r = .06 + (i % 4) * .06; K.add(new THREE.IcosahedronGeometry(1.7 - (i % 3) * .3, 1), { color: [0x3f9a48, 0x58b84a, 0x2f7f48][i % 3], glow: .14, at: q(a, r * 1.2, 4.6 + (i % 5) * .7) }); if (i % 2) K.add(new THREE.SphereGeometry(.24, 6, 5), { color: 0xff5a3a, glow: 1, at: q(a, r * 1.2 + .13, 4.2 + (i % 5) * .7) }); }
    await K.rest();
    for (let i = 0; i < 9; i++) { const p = q(i / 9 * TAU + .2, .82), yw = i / 9 * TAU + .2; K.box(p.x, p.y, p.z, 5, .7, 1.7, { color: 0xa8743e, yaw: -yw }); for (let k = -2; k <= 2; k++) K.add(new THREE.IcosahedronGeometry(.55, 0), { color: [0xff6a8a, 0xffd23a, 0x6ad04a, 0xb07aff][(i + k + 2) % 4], glow: .4, at: [p.x + Math.cos(yw) * k, p.y + 1, p.z - Math.sin(yw) * k] }); }
    for (let i = 0; i < 9; i++) F.put({ move: 'spin', to: new V(x, 0, z), mrate: .055, mamp: .5 }, S => { const p = q(i * .38, .61); figure(S, K, p.x, p.y, p.z, face(Math.cos(i * .38), -Math.sin(i * .38)), { s: .72, color: [0xffc23a, 0xe0503a, 0x3a9ae0, 0xf4f0e4][i % 4], trim: 0xffffff }); });
    { const a = q(1.2, .4, 3), b = q(1.75, .56, .3); K.beam(a, b, 1.2, .2, { color: 0xff4a3a, glow: .4 }); K.bar(a.clone().setY(y), a, .2, { color: 0xffd23a }); }
    for (const a of [2.6, 3.3]) { const p = q(a, .42); figure(crowd, K, p.x, p.y, p.z, a, { color: 0x5a7390, trim: 0xffffff }); }
    K.pool(x, z, 42, .6, [1, .93, .66]);
  }

  // Traffic between the domes: freight rovers, walkers with hand lamps, parked carts, crates and lamp posts.

  [[[136, 112], [139, 205], 0xd8a83a], [[159, 152], [163, 208], 0x3f5a70], [[210, 196], [194, 196], 0x8a3a2e], [[180, 205], [178, 158], 0x6f8a62], [[216, 196], [206, 148], 0xb23a28]].forEach(([a, b, c], i) => { const p = P(...[w(...a)[0], .1, w(...a)[1]]), e = P(...[w(...b)[0], .1, w(...b)[1]]); F.put({ move: 'shuttle', to: e.clone().sub(p), mphase: i * .31, mrate: .012 }, S => rover(S, K, p.x, p.y, p.z, face(e.x - p.x, e.z - p.z), { s: 1.35, load: c })); });
  const solid = [[222, 74, 10], [168, 78, 12], [192, 138, 12], [146, 92, 11], [212, 124, 9], [203, 92, 15], [160, 118, 18], [150, 168, 13], [172, 176, 15]].map(([g, r, R]) => [...w(g, r), ...w(g, r), R + 4]);
  for (const [p, q] of [[[182, 46], [186, 76]], [[186, 76], [203, 92]], [[203, 92], [212, 124]], [[186, 76], [160, 118]], [[160, 118], [150, 168]], [[222, 46], [222, 74]], [[160, 118], [172, 176]]]) solid.push([...w(...p), ...w(...q), 5]);
  for (const [tx, tz] of [[SITES.lunacent.x, SITES.lunacent.z], [SITES.arena.x, SITES.arena.z]]) { const L = Math.hypot(tx - X, tz - Z), e = r => [X + (tx - X) / L * r, Z + (tz - Z) / L * r]; solid.push([...e(40), ...e(200), 7], [...e(206), ...e(240), 14]); }
  const free = (x, z) => solid.every(([a, b, c, d, r]) => { const u = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1))); return Math.hypot(x - lerp(a, c, u), z - lerp(b, d, u)) > r; });
  for (let i = 0, tries = 0; i < 40 && tries < 900; i++, tries++) {
    const [x, z] = w(138 + rnd() * 84, 58 + rnd() * 128), y = at(x, z), a = rnd() * TAU, way = [0, .25, .5, .75, 1].map(k => [x - Math.sin(a) * 22 * k, z + Math.cos(a) * 22 * k]);
    if (!(i < 18 ? way.every(p => free(...p)) : free(x, z) && free(x + Math.cos(a) * 6, z + Math.sin(a) * 6))) { i--; continue; }
    const suit = { s: 1.15, color: [0xe8e4d8, 0xffa040, 0x8ab0c8, 0xc85a4a][i % 4], trim: 0xffe0b0 };
    if (i < 18) { const e = P(x + Math.sin(a) * -22, 0, z + Math.cos(a) * 22); F.put({ move: 'shuttle', to: new V(e.x - x, e.y - y, e.z - z), mphase: rnd(), mrate: .02 }, S => { figure(S, K, x, y, z, a, suit); S.box(x + Math.cos(a) * .6, y + .8, z + Math.sin(a) * .6, .3, .3, .3, { color: 0xffe8b0, glow: 6 }); }); }
    else if (i < 28) { K.bar(new V(x, y - .5, z), new V(x, y + 6.4, z), .14, { px: 1 }); K.box(x, y + 6.3, z, 1.5, .3, .6, { color: 0xffe2b0, glow: 4, yaw: a }); K.pool(x, z, 17, .5, [1, .8, .55]); }
    else for (let k = 0; k < 3; k++) K.box(x + Math.cos(a) * k * 3, y - .2, z + Math.sin(a) * k * 3, 2.6, 2.4 + (k % 2) * 1.6, 2.6, { color: [0x8a5a34, HUE.foil, 0x3f5a70, 0x7a3428][(i + k) % 4], kind: 2, yaw: a });
  }
// Tubes stop at the collar of a clear dome.

  const RIM = { '203,92': 15, '160,118': 18, '150,168': 13, '172,176': 15 };
  for (const list of [[[182, 46], [186, 76], [203, 92]], [[203, 92], [212, 124]], [[186, 76], [160, 118]], [[160, 118], [150, 168]], [[222, 46], [222, 74]], [[160, 118], [172, 176]], [[-88, 46], [-88, 86], [-72, 112]]]) {
    const pts = list.map(p => w(...p)), n = pts.length - 1;
    for (const [e, f] of [[0, 1], [n, n - 1]]) { const r = RIM[list[e]]; if (r) { const a = pts[e], b = w(...list[f]), l = Math.hypot(b[0] - a[0], b[1] - a[1]); pts[e] = [a[0] + (b[0] - a[0]) / l * r, a[1] + (b[1] - a[1]) / l * r]; } }
    K.tube(pts, 1.8, { windows: true });
  }

  // The two stations at the edge: southwest to Lunacent, west to the arena. Each has a platform under a barrel of glass
  // lamps and a lock that faces the next site.

  for (const [tx, tz, r0, name] of [[SITES.lunacent.x, SITES.lunacent.z, 47, 'LUNACENT'], [SITES.arena.x, SITES.arena.z, 47, 'ANGEL ARENA']]) {
    const L = Math.hypot(tx - X, tz - Z), ux = (tx - X) / L, uz = (tz - Z) / L, q = r => [X + ux * r, Z + uz * r], yaw = face(ux, uz), sx = Math.cos(yaw), sz = Math.sin(yaw);
    K.tube([q(r0), q(110), q(172), q(206)], 3.6, { windows: true, bandColor: 0x9fd4ff });
    const [x, z] = q(221), y = at(x, z);
    K.box(x, y - .6, z, 22, 3, 32, { color: HUE.block, yaw, kind: 4 });
    K.box(x, y + 2.4, z, 12, 7, 30, { color: 0x39424e, yaw, win: 1.6 });
    for (let i = -3; i <= 3; i++) { const o = new V(x + ux * i * 4.6, y + 2, z + uz * i * 4.6), pt = b => o.clone().add(new V(sx * Math.cos(b) * 9.4, Math.sin(b) * 11, sz * Math.cos(b) * 9.4)); for (let j = 0; j < 8; j++) K.beam(pt(j / 8 * Math.PI), pt((j + 1) / 8 * Math.PI), .6, .6, { color: 0xbfd8ff, kind: 6, glow: 1.3 }); }
    const [lx, lz] = q(240); K.lock(lx, lz, yaw, { s: 1.5 });
    for (const k of [-1, 1]) K.letters(name, { at: new V(x + sx * 11.3 * k, y + 1, z + sz * 11.3 * k), yaw: yaw - k * Math.PI / 2, size: 1.9, color: 0xdceaff, mode: 'lit' });
    K.pool(x, z, 48, .5, [.7, .85, 1]);
  }

  // The footings of the helium refinery that stood here first, left because the plascrete would not come up.

  for (let i = 0; i < 26; i++) {
    const [x, z] = w(114 + rnd() * 16, 152 + rnd() * 62), y = at(x, z), s = 5 + rnd() * 10;
    K.box(x, y - 1, z, s, 1.4 + rnd() * 2, s * (.4 + rnd()), { color: HUE.patch, kind: 5, yaw: .35 });
    if (i % 4 === 0) K.bar(new V(x, y, z), new V(x + rnd() * 2, y + 5 + rnd() * 5, z), .2, { px: 1, color: 0x6b4a34 });
  }

  // ---------- the yard over the wedge ----------

  // It dissolves with the ground. Freight pads, a road, container rows, sheds and vents.

  const topMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
  topMat.userData.uniforms = { uGate: { value: cut.a }, uGateDir: { value: cut.b } };
  const top = K.lit(topMat, { look: true, key: 'harriman-yard', head: 'uniform vec4 uGate, uGateDir;', emit: 'if (uGate.w > 0.) { vec2 q = vWP.xz - uGate.xy; float l = length(q); if (l < uGateDir.w * uGate.w && dot(q, uGateDir.xy) > uGateDir.z * l) discard; }' });
  const spots = [];
  const yard = K.part(S => {
    const g = (a, r, h = 0) => { const p = pol(a, r, 0); p.y = at(p.x, p.z) + h; return p; };
    for (const [a, r, R] of [[-.5, 128, 20], [.08, 168, 24], [.62, 122, 17]]) {
      const p = g(a, r, -.25);
      S.drum(p.x, p.y, p.z, R * 1.03, R, .8, { seg: 40, color: HUE.pad, kind: 2 });
      S.add(new THREE.RingGeometry(R * .7, R * .76, 40).rotateX(-Math.PI / 2), { color: HUE.paint, at: [p.x, p.y + .95, p.z] });
      ring(18, b => S.box(p.x + Math.cos(b) * R * .96, p.y + .8, p.z + Math.sin(b) * R * .96, .7, .5, .7, { color: r < 125 ? HUE.ruby : HUE.emerald, glow: 2.4 }));
      spots.push([p.x, p.z, R * 2, .7]);
    }
    for (let u = 54; u < 232; u += 9) { const a = g(-.18, u, .1), b = g(-.18, u + 8.8, .1); S.beam(a, b, 7, .5, { color: 0x2f3033, gloss: .5 }); if (u % 27 === 0) { const c = g(-.18 + 6 / u, u, 0); S.bar(c.clone().setY(c.y - 1), c.clone().setY(c.y + 6), .16); S.lampBulb(c.clone().setY(c.y + 6), .5); spots.push([c.x, c.z, 22, .6]); } }
    for (let i = 0; i < 46; i++) {
      const row = i % 2 ? [.32, 88] : [-.82, 92], p = g(row[0] + (i % 6) * .035, row[1] + Math.floor(i / 6) * 8.5, -.2);
      S.box(p.x, p.y, p.z, 2.6, 2.7 * (1 + Math.floor(rnd() * 3)), 6.6, { color: [0x8a5a34, HUE.foil, 0x3f5a70, 0x7a3428, 0x54605a][Math.floor(rnd() * 5)], yaw: front + row[0], kind: 2 });
    }
    for (const [a, r, R] of [[.95, 84, 12], [-.12, 104, 9], [.9, 178, 14], [-.86, 186, 13], [.36, 206, 10]]) { const p = g(a, r, 0); S.dome(p.x, p.z, R, { type: R > 12 ? 'hex' : 'geo', yaw: a, win: .8, ring: 1.3, locks: 1 }); spots.push([p.x, p.z, R * 2.6, .5]); }
    for (let i = 0; i < 9; i++) { const p = g(lerp(-1, 1, rnd()), 64 + rnd() * 20, -.2); S.drum(p.x, p.y, p.z, 2.2, 1.8, 3, { seg: 10 }); S.drum(p.x, p.y + 3, p.z, 1.2, 1.2, .5, { seg: 10, color: HUE.amber, glow: 1.3 }); }
  });
  yard.traverse(o => { if (o.isMesh) { o.material = top; o.userData.noShadow = false; } });
  for (const s of spots) K.pool(...s);

  // ---------- below ground ----------

  // A box by polar place: w across, d along the radius.

  const mod = (S, a, r, y, wd, h, d, o) => { const p = pol(a, r, y), u = dir(a); return S.box(p.x, p.y, p.z, wd, h, d, { yaw: face(u.x, u.z), ...o }); };
  const STEEL = 0x5c6878, PALE = 0x9fb0c4, SAND = 0xe0b48a, CLAY = 0xc98e68;

  // off is the angle's distance from the wedge's axis. Levels 1 to 4 leave a gap there, so the spindle shows.

  const off = a => Math.abs(((a + 3 * Math.PI) % TAU + TAU) % TAU - Math.PI), GAP = .5;

  // One wheel: a hexagonal hub, a rim corridor and spokes, with a railed deck between hub and inner ring.

  const wheel = (S, y, R, n, o = {}) => {
    const { color = STEEL, glow = [1, .8, .4], wide = 3.6, from = 0, gap = 0 } = o, c = new THREE.Color(...glow);
    const h = pol(0, 0, y - 2);
    S.drum(h.x, h.y, h.z, 13, 13, 8, { seg: 6, color, win: .7, kind: 1 });
    S.drum(h.x, h.y + 8, h.z, 13.6, 11, 1.4, { seg: 6, color: PALE });
    arc(S, 12, 18, y - 1.2, y - .4, gap, TAU - gap, 36, { color, under: true });
    arc(S, R - wide, R, y - 1.6, y + 1.8, gap, TAU - gap, 60, { color, kind: 1, win: .9, gloss: 1, under: true });
    arc(S, R + .02, R + .35, y - .9, y - .35, gap, TAU - gap, 60, { color: c, glow: 1.1 });
    for (let i = 0; i < n; i++) { const a = from + i / n * TAU; if (off(a) < gap) continue; const p = pol(a, 11, y), q = pol(a, R - wide + .5, y); S.beam(p, q, 2.6, 2.6, { color, kind: 1, win: .8 }); S.beam(p.clone().setY(p.y + 1.5), q.clone().setY(q.y + 1.5), .4, .3, { color: c, glow: 1.4 }); }
  };

  const CLUB = [], deep = await K.part(async S => {
    // The cavern, the two faces of the cut and the ramp in front.

    const END = WEDGE[3] + .6, cavern = [], faces = [[], []], floor = [];
    const ys = [ROOF]; for (let y = ROOF - 4; y > FLOOR; y -= 5.7) ys.push(y); ys.push(FLOOR);
    const rim = (a, r) => { const p = pol(a, r, 0); return at(p.x, p.z) - Y - .08; }, NW = 16;

    const rough = (a, y) => 1.6 * Math.sin(a * 9 + y * .21) + 1.1 * Math.sin(a * 17 - y * .37);
    for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < 48; i++) {
      const a = lerp(HALF, TAU - HALF, i / 48), b = lerp(HALF, TAU - HALF, (i + 1) / 48), k = (q, y) => (q === HALF || q > TAU - HALF - .001 ? 0 : rough(q, y));
      const ra = cave(ys[j] - .1), rb = cave(ys[j + 1] + .1);
      cavern.push([pol(a, ra + k(a, ys[j]), ys[j]), pol(b, ra + k(b, ys[j]), ys[j]), pol(b, rb + k(b, ys[j + 1]), ys[j + 1]), pol(a, rb + k(a, ys[j + 1]), ys[j + 1])]);
    }
    for (let i = 0; i < 48; i++) { const a = lerp(HALF, TAU - HALF, i / 48), b = lerp(HALF, TAU - HALF, (i + 1) / 48); cavern.push([pol(a, 0, ROOF), pol(b, 0, ROOF), pol(b, 50, ROOF), pol(a, 50, ROOF)]); }
    [-1, 1].forEach((s, f) => {
      const a = s * HALF, list = faces[f];
      list.push([pol(a, 0, ROOF), pol(a, 50, ROOF), pol(a, 50, rim(a, 50)), pol(a, 0, rim(a, 4))]);
      for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < NW; i++) {
        const y0 = ys[j + 1], y1 = ys[j], r0 = cave((y0 + y1) / 2), x0 = lerp(r0, END, i / NW), x1 = lerp(r0, END, (i + 1) / NW), clip = (x, y) => Math.max(y, ramp(x) - 18), hi = x => j ? y1 : rim(a, x);
        if (clip(x0, y0) > hi(x0) && clip(x1, y0) > hi(x1)) continue;
        list.push([pol(a, x0, Math.min(clip(x0, y0), hi(x0))), pol(a, x1, Math.min(clip(x1, y0), hi(x1))), pol(a, x1, hi(x1)), pol(a, x0, hi(x0))]);
      }
    });
    for (let j = 0; j < 22; j++) for (let i = 0; i < 20; i++) {
      const r0 = lerp(0, END, j / 22), r1 = lerp(0, END, (j + 1) / 22), a = lerp(-HALF, HALF, i / 20), b = lerp(-HALF, HALF, (i + 1) / 20), h = (q, r) => ramp(r) + (r > 124 && r < LIP - 2 && Math.abs(q) < HALF - .01 ? rough(q * 2, r) * 1.6 : 0);
      floor.push([pol(a, r0, h(a, r0)), pol(b, r0, h(b, r0)), pol(b, r1, h(b, r1)), pol(a, r1, h(a, r1))]);
    }
    quads(S, cavern, { kind: 3 }); quads(S, floor, { kind: 3 });
    quads(S, faces[0], { kind: 3, win: 1, gloss: -1 }); quads(S, faces[1], { kind: 3, win: 1, gloss: 1 });
    arc(S, 0, 97, FLOOR - .5, FLOOR + .1, HALF, TAU - HALF, 40, { kind: 3 });

    // The haul road climbs the ramp in long bends to the surface. Lamps stand along it, and trucks and drill rigs work on it.

    { const N = 132, turns = 7, on = u => { const r = lerp(118, LIP - 3, u), w = Math.abs((u * turns) % 2 - 1) * 2 - 1, a = Math.max(-.86, Math.min(.86, w)) * .92; return pol(a, r, Math.max(ramp(r), FLOOR) + 2.4); };
      for (let i = 0; i < N; i++) { const a = on(i / N), b = on((i + 1) / N); S.beam(a, b, 7, 1.2, { color: 0x4a4c56 }); const n = b.clone().sub(a).setY(0).normalize(), e = new V(-n.z * 3.6, .9, n.x * 3.6); for (const k of [-1, 1]) S.beam(a.clone().addScaledVector(e, k).setY(a.y + .9), b.clone().addScaledVector(e, k).setY(b.y + .9), .4, .7, { color: k > 0 ? 0xffb050 : PALE, glow: k > 0 ? 1.1 : 0 });
        if (i % 3 === 0) { const p = a.clone().add(e); S.beam(p, p.clone().setY(p.y + 7), .35, .35, { color: PALE }); S.box(p.x, p.y + 7, p.z, 1.5, .8, 1.5, { color: 0xffd9a0, glow: 2.6 }); }
        if (i % 11 === 5) { const y3 = Math.atan2(-n.x, n.z), p = a; S.box(p.x, p.y + 1, p.z, 3.6, 3.4, 8, { yaw: y3, color: [0xd8a83a, 0x9a4a3a, 0x5a7a8a][i % 3] }); S.box(p.x + n.x * 5.2, p.y + 1, p.z + n.z * 5.2, 3.4, 3.2, 2.6, { yaw: y3, color: 0xd8dce4 }); S.box(p.x + n.x * 6.7, p.y + 1.6, p.z + n.z * 6.7, 2.8, .7, .4, { yaw: y3, color: 0xffffff, glow: 4 }); } }
      for (const [a, r] of [[.5, 152], [-.45, 170], [.2, 206], [-.62, 226], [.66, 236]]) { const p = pol(a, r, ramp(r)); S.box(p.x, p.y - 1, p.z, 8, 5, 10, { yaw: front + a, color: 0xc88a3a }); S.beam(p.clone().setY(p.y + 4), p.clone().add(new V(0, 24, 0)), 1.6, 1.6, { color: PALE }); S.bar(p.clone().add(dir(a + 3).multiplyScalar(7)).setY(p.y - 4), p.clone().setY(p.y + 22), .7, { color: STEEL }); S.box(p.x, p.y + 23, p.z, 3, 1.6, 3, { color: 0xffe0b0, glow: 3 }); S.box(p.x, p.y + 25, p.z, .8, .8, .8, { color: 0xff3a3a, glow: 4, kind: 6 }); } }

    // The lid's base plate, its girders, and a lip of cut regolith that the opening leaves round it.

    S.drum(X, Y - 9, Z, 41, 49, 8.6, { seg: 60, color: STEEL, kind: 1, win: .8, gloss: 1 });
    arc(S, 48.6, 49.3, -3.2, -2.2, 0, TAU, 72, { color: 0xffb561, glow: 1.6 });
    S.drum(X, Y - 10, Z, 41, 41, 1, { seg: 48, color: 0x39424f });
    ring(12, a => S.beam(pol(a, 8, -10.6), pol(a, 40, -10.6), 1.2, 1.6, { color: PALE }));

    // The spindle with its collars, and the risers beside it.

    // Where the loop runs through the spindle, a hall 17 m high takes the spindle's place (under/harriman.js builds it).

    const hall = hit && hit.off < 15 ? hit.y : null, runs = hall === null ? [[-10, FLOOR]] : [[-10, hall + 8.5], [hall - 8.5, FLOOR]];
    for (const [y1, y0] of runs) {
      S.drum(X, Y + y0, Z, 8.4, 8.4, y1 - y0, { seg: 12, open: true, color: 0xffd98a, glow: .95, kind: 5 });
      ring(6, a => S.bar(pol(a, 9.3, y1), pol(a, 9.3, y0), .55, { color: PALE, seg: 5 }), TAU / 12 + (hit?.turn ?? 0));
    }
    for (let y = -20; y > FLOOR + 8; y -= 13) if (hall === null || Math.abs(y + .8 - hall) > 10) S.drum(X, Y + y, Z, 9.6, 9.6, 1.6, { seg: 6, color: PALE });

    // What would stand in the loop's tube moves round the shaft or stops below it.

    const HW = LOOP_R + 3.6, clear = (a, r, y0, y1) => { if (!hit || y0 < hit.y - 8 || y1 > hit.y + 8) return a; for (let k = 0; k < 60; k++) for (const s of [1, -1]) { const p = pol(a + s * k * .05, r, 0); if (hit.gap(p.x, p.z) > HW) return a + s * k * .05; } return a; };
    const under = (p, y, h, rr) => hit && y < hit.y && hit.gap(p.x, p.z) < rr + HW ? Math.min(h, Math.max(1, hit.y - 7.4 - y)) : h;
    [[.62, 21, -10, -124], [-.62, 21, -10, -124], [1.5, 20, -26, -124], [-1.6, 23, -10, -124], [2.6, 22, -10, -148]].forEach(([a0, r, y0, y1], i) => {
      const a = clear(a0, r, y0, y1);
      S.bar(pol(a, r, y0), pol(a, r, y1), 1.1, { color: i % 2 ? 0xffd23a : PALE, glow: i % 2 ? .5 : 0, seg: 8 });
      for (let y = y0 - 5; y > y1; y -= 9) S.bar(pol(a, r, y), pol(a, r, y - 1), 1.6, { color: STEEL, seg: 8, open: false });
    });

    await K.rest();

    // 1 Air. Scrubber drums with lit intakes, and banks of fins.

    let [y, R] = LEVELS[0];
    wheel(S, y, R, 6, { glow: [.4, .7, .9], gap: GAP });
    ring(6, a => {
      if (off(a) < GAP) return;
      const p = pol(a, 25, y);
      S.drum(p.x, p.y - 3, p.z, 5.4, 5.4, 13, { seg: 16, color: PALE });
      for (const h of [0, 3, 6]) S.drum(p.x, p.y + h, p.z, 5.65, 5.65, 1, { seg: 16, color: 0x9fe4ff, glow: .9, open: true });
      S.drum(p.x, p.y + 10, p.z, 5.4, 2.4, 3, { seg: 16, color: STEEL }); S.bar(new V(p.x, p.y + 12, p.z), new V(p.x, Y - 10, p.z), 1.3, { color: PALE, seg: 8 });
    }, TAU / 12);
    ring(12, a => { if (off(a) > GAP) for (let k = 0; k < 4; k++) mod(S, a + (k - 1.5) * .035, R + 2.6, y - 2, .35, 7, 4.4, { color: 0xb8c4d0 }); });

    // 2 Water. Pressure spheres, turbine cases and long settling tanks.

    [y, R] = LEVELS[1];
    wheel(S, y, R, 8, { glow: [.3, .55, 1], gap: GAP });
    ring(12, (a, i) => {
      if (off(a) < GAP + .1) return;
      const p = pol(a, 28.5, y + 4.2);
      if (i % 2) { S.add(new THREE.SphereGeometry(5.8, 16, 10), { color: 0x8fa8c8, at: p }); S.add(new THREE.CylinderGeometry(5.95, 5.95, 1.2, 20, 1, true), { color: 0x4a9aff, glow: 1.5, at: p }); }
      else { S.bar(pol(a - .16, 32, y + 4), pol(a + .16, 25, y + 4), 3.6, { color: PALE, seg: 14, open: false }); S.bar(pol(a - .06, 29.8, y + 4), pol(a + .06, 27.2, y + 4), 3.8, { color: 0x4a9aff, glow: 1, seg: 14, open: false }); }
      mod(S, a, R + 5, y - 3, 8, 6, 10, { color: 0x3f78c8, glow: .5, kind: 2, gloss: .3 }); mod(S, a, R + 5, y + 3, 8.8, .8, 10.6, { color: STEEL }); mod(S, a, R + 5, y - 4, 8.8, 1, 10.6, { color: STEEL });
    }, TAU / 24);

    // 3 Grow. Petals of planted acrylic round the hub in two tiers.

    [y, R] = LEVELS[2];
    wheel(S, y, 22, 6, { glow: [.5, 1, .4], wide: 3, gap: GAP });
    const petal = (a, r0, r1, y, rr) => {
      const p = pol(a, r0, y), q = pol(a, r1, y);
      S.bar(p, q, rr, { color: [0x49e04a, 0x7af05a, 0x35c86a][Math.floor(rnd() * 3)], glow: .75, kind: 2, gloss: rnd(), seg: 12, open: false });
      for (const k of [0, .33, .66, 1]) { const c = p.clone().lerp(q, k), u = dir(a); S.bar(c.clone().addScaledVector(u, -.35), c.clone().addScaledVector(u, .35), rr * 1.13, { color: PALE, seg: 12, open: false }); }
      S.beam(p.clone().setY(p.y + rr * 1.1), q.clone().setY(q.y + rr * 1.1), .5, .4, { color: 0xeaffd0, glow: 1.2 });
    };
    ring(18, a => { if (off(a) > GAP) petal(a, 22, R, y, 2.7); }); ring(12, a => { if (off(a) > GAP) petal(a, 14, 30, y + 9, 2.1); }, .1);
    arc(S, R + 1, R + 3, y - 1, y + .6, GAP - .06, TAU - GAP + .06, 60, { color: STEEL, under: true }); arc(S, R + 3, R + 3.3, y - .5, y, GAP - .06, TAU - GAP + .06, 60, { color: 0x9aff7a, glow: 1.2 });

    await K.rest();

    // 4 Harvest. Fish tanks stand round the rim, and halls sort and press what the tanks give.

    [y, R] = LEVELS[3];
    wheel(S, y, R, 8, { glow: [.35, .9, .8], gap: GAP });
    ring(30, (a, i) => {
      if (off(a) < GAP + .06) return;
      if (i % 5 === 4) { const h = under(pol(a, R - 7, y), y + 1.6, 9, 9); mod(S, a, R - 7, y + 1.6, 10, h, 13, { color: PALE, kind: 1, win: 1.1 }); if (h > 8) mod(S, a, R - 7, y + 10.6, 7, 2, 9, { color: STEEL }); return; }
      const p = pol(a, R - 4.5, y + 1.8), tall = under(p, y + 1.8, 10 + 4 * rnd(), 3.8);
      S.drum(p.x, p.y, p.z, 3.4, 3.4, tall, { seg: 14, open: true, color: [0x2ad0c0, 0x35b8e8, 0x40e09a][i % 3], glow: .72, kind: 2, gloss: rnd() });
      S.drum(p.x, p.y + tall, p.z, 3.8, 3, 1.4, { seg: 14, color: PALE }); S.drum(p.x, p.y - .6, p.z, 4, 4, 1, { seg: 14, color: STEEL });
    });
    ring(8, a => { if (off(a) > GAP) S.box(pol(a, 27, y).x, Y + y - 1, pol(a, 27, y).z, 7, 6, 7, { color: STEEL, kind: 1, win: 1, yaw: a }); }, .2);
    for (const k of [22, 38]) arc(S, k, k + 1.6, y + 3.4, y + 4, GAP, TAU - GAP, 48, { color: 0xc8a050, glow: .15, under: true });

    // 5 The subdome: a skin open toward the cut, a plaza inside, shops and hotels round it.

    [y, R] = LEVELS[4];
    const SR = 25, SH = 24, skin = [], ribs = 24, rows = 9, sp = (a, j) => { const b = j / rows * Math.PI / 2; return pol(a, 9 + (SR - 9) * Math.cos(b), y + 2 + SH * Math.sin(b)); };
    for (let i = 0; i < ribs; i++) {
      const a = i / ribs * TAU - Math.PI, b = a + TAU / ribs, m = (a + b) / 2, open = Math.abs(m) < 1.25;
      for (let j = open ? 6 : 0; j < rows; j++) skin.push([sp(a, j), sp(b, j), sp(b, j + 1), sp(a, j + 1)]);
      for (let j = 0; j < rows; j++) S.beam(sp(a, j), sp(a, j + 1), .55, .8, { color: 0xffe2b0, glow: .35 });
    }
    quads(S, skin, { kind: 4, glow: 1.25, color: 0xffffff });
    arc(S, 0, R, y - 2.4, y, 0, TAU, 72, { color: 0x7a6450, glow: .1, kind: 7, under: true });
    arc(S, R + .1, R + .6, y - 1.6, y - .8, 0, TAU, 72, { color: 0xffb561, glow: 1.8 });
    arc(S, R - .4, R, y, y + 1.3, 0, TAU, 72, { color: PALE });
    ring(16, a => { const p = pol(a, 18.5, y); S.drum(p.x, p.y, p.z, .5, .4, 5, { seg: 5, color: 0x6a4a34 }); S.add(new THREE.IcosahedronGeometry(2.3, 1), { color: 0x5aa84a, glow: .25, at: [p.x, p.y + 6, p.z] }); });
    arc(S, 11, 14, y, y + .8, 0, TAU, 40, { color: 0x4ac0e0, glow: .7 });
    for (let i = 0; i < 30; i++) {
      const a = i / 30 * TAU + .02, t = Math.abs(((a + Math.PI) % TAU) - Math.PI), h = t < .5 ? 3.4 : 5 + Math.floor(rnd() * 3) * 3.1;
      arc(S, 31, 39, y, y + h, a, a + .165, 3, { color: [SAND, CLAY, 0xd9c2a0, 0xb87860][i % 4], kind: 1, win: 1.5, gloss: 1 });
      arc(S, 29.4, 31, y + 3, y + 3.4, a, a + .165, 2, { color: [0xff5a4a, 0xffc040, 0x3ad0c0, 0xff70b0][i % 4], glow: 1, under: true });
      if (i % 2) arc(S, 31.4, 38.6, y + h, y + h + .5, a + .01, a + .155, 2, { color: [0xa8705a, 0x7a949c, 0xc09868][i % 3] }), arc(S, 33, 37, y + h + .5, y + h + 2, a + .03, a + .13, 2, { color: 0x8a6a50 });
      const b = a + .1, H = 6.2 + Math.floor(rnd() * (t > .7 ? 6 : 2)) * 3.1;
      if (i % 5 !== 3) arc(S, 50, 60, y, y + H, b, b + .13, 3, { color: [0xe8c8a0, CLAY, SAND][i % 3], kind: 1, win: 1.6, gloss: 1 });
      if (i % 5 !== 3) arc(S, 49.6, 60.4, y + H, y + H + .8, b - .004, b + .134, 3, { color: [0x9a8068, 0xa86048, 0x6a9090][i % 3] });
    }

    // Club Starburst: a faceted ball on the plaza's rim with rays of light on it, for visitors.

    const sb = pol(-.62, 66, y + 9), star = 0xff4aa8;
    S.add(new THREE.IcosahedronGeometry(10, 2), { color: 0xd890b8, kind: 1, win: 1.2, at: sb });
    ring(12, (a, i) => { const f = dir(-.62), s = new V(-f.z, 0, f.x), e = r => sb.clone().addScaledVector(f, Math.sqrt(Math.max(0, 108 - r * r))).addScaledVector(s, Math.cos(a) * r).add(new V(0, Math.sin(a) * r, 0)); for (let k = 0; k < 4; k++) S.beam(e(2 + k * 1.9), e(3.9 + k * 1.9), .45, .45, { color: i % 2 ? star : 0xffd060, glow: 2.2, kind: 11, gloss: k / 4 }); });
    S.drum(sb.x, Y + y - 6, sb.z, 4, 6, 7, { seg: 12, color: CLAY }); S.drum(sb.x, Y + y, sb.z, 11.4, 11.4, .8, { seg: 24, color: star, glow: 1.3, kind: 6 });

    await K.rest();

    // A garden bubble opposite the club, and the rings that carry the maglev round the plaza.

    const gb = pol(.66, 66, y + 6);
    S.add(new THREE.IcosahedronGeometry(8.5, 2), { color: 0x7ae08a, glow: .55, kind: 2, at: gb }); S.drum(gb.x, Y + y - 6, gb.z, 3, 6, 7, { seg: 12, color: CLAY });
    for (const [r, h, c] of [[44.5, 5, 0xffc060], [47, 9, 0x7ae0a0]]) { S.add(new THREE.TorusGeometry(r, .7, 6, 72).rotateX(Math.PI / 2), { color: c, glow: .8, at: [X, Y + y + h, Z] }); ring(12, a => S.bar(pol(a, r, y), pol(a, r, y + h), .35, { color: PALE, seg: 5 })); }

    for (const [r, h, sp, c] of [[44.5, 6.3, .09, 0xffe2a0], [47, 10.3, -.07, 0xa8ffc8], [44.5, 6.3, .09, 0xffe2a0]]) for (let i = 0; i < 4; i++) { const a = i * .085 + h, p = pol(a, r, y + h); S.box(p.x, p.y, p.z, 1.7, 1.9, 3.4, { color: 0xd8dce4, kind: 10, win: sp, yaw: PHI + a }); S.box(p.x, p.y + .8, p.z, 1.85, .7, 3, { color: c, glow: 1.6, kind: 10, win: sp, yaw: PHI + a }); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + (hit?.turn ?? 0), c = pol(a, 11.4, -240); S.box(c.x, c.y, c.z, 2.8, 4, 2.8, { color: 0x4a5462, kind: 12, win: 205, gloss: i * .29 % 1, yaw: PHI + a }); S.box(c.x, c.y + .7, c.z, 3, 2.4, 3, { color: 0xfff0cc, glow: 1.7, kind: 12, win: 205, gloss: i * .29 % 1, yaw: PHI + a }); }

    // 6 The rings: curved terraces of middling homes that step out from the hub, in five wedges with gaps between.

    [y, R] = LEVELS[5];
    wheel(S, y, 50, 10, { color: 0x7a6a62, glow: [1, .6, .3] });
    // Two wedges stop short in front, so the club below shows. A lit rail runs round the rim with two trains on it.

    S.add(new THREE.TorusGeometry(85, .6, 6, 96).rotateX(Math.PI / 2), { color: STEEL, at: [X, Y + y - 7, Z] }); S.add(new THREE.TorusGeometry(85, .3, 5, 96).rotateX(Math.PI / 2), { color: 0x7ac8ff, glow: 1.6, at: [X, Y + y - 6.2, Z] });
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + .31; S.beam(pol(a, 79, y - 5), pol(a, 85, y - 7), .8, .8, { color: PALE }); }
    for (const from of [0, 3.1]) for (let i = 0; i < 5; i++) { const a = from + i * .062, p = pol(a, 85, y - 5.8); S.box(p.x, p.y, p.z, 2.4, 2.8, 4.8, { color: 0xc8d0dc, kind: 10, win: .1, yaw: PHI + a }); S.box(p.x, p.y + 1.1, p.z, 2.6, 1, 4.2, { color: 0xffe0a0, glow: 1.7, kind: 10, win: .1, yaw: PHI + a }); }
    for (let i = 0; i < 10; i++) for (let k = 0; k < (i % 9 ? 4 : 1); k++) {
      const a = i / 10 * TAU + .08, r0 = 50 + k * 7.6, h = 13 - k * 2.6;
      arc(S, r0, r0 + 6.9, y - 4 - k * 1.2, y - 4 - k * 1.2 + h, a + k * .012, a + .46 - k * .012, 7, { color: [0xd8a47c, 0xc88a66, 0xe0b894, 0xb87a5c][(i + k) % 4], kind: 1, win: 1.35, gloss: 1, under: true });
      arc(S, r0 + 6.95, r0 + 7.3, y - 4 - k * 1.2 + h * .5, y - 3.5 - k * 1.2 + h * .5, a + k * .012, a + .46 - k * .012, 5, { color: 0xffa050, glow: .9 });

      // Roof gardens, hatches, balconies and lines of washing.

      const top = y - 4 - k * 1.2 + h;
      for (let n = 0; n < 5; n++) { const b = a + .05 + n * .085, q = pol(b, r0 + 2 + (n % 3) * 1.6, top); if (n % 3 === 0) { S.box(q.x, q.y, q.z, 1.8, .9, 1.8, { color: 0x5c5048, yaw: b }); S.box(q.x, q.y + .9, q.z, .7, .3, .7, { color: 0xffc070, glow: 1.6 }); } else if (n % 3 === 1) { S.box(q.x, q.y, q.z, 2.6, .8, 1.4, { color: 0x7a5238, yaw: PHI + b }); S.add(new THREE.IcosahedronGeometry(1.1, 0).scale(1.2, .8, 1), { color: [0x5aa84a, 0x86b84a, 0xc87a9a][(n + i + k) % 3], glow: .2, at: [q.x, q.y + 1.2, q.z] }); } else { arc(S, r0 + 6.9, r0 + 8.3, top - 3.4, top - 3.1, b - .02, b + .03, 2, { color: PALE, under: true }); arc(S, r0 + 8.2, r0 + 8.35, top - 3.1, top - 2, b - .02, b + .03, 2, { color: [0xd86a4a, 0x4a9a9a, 0xe8c060][(i + k) % 3], glow: .15 }); } }

    }

    // 7 Homes. Plain boxes at right angles, stacked where there was room.

    [y, R] = LEVELS[6];
    const c0 = Math.cos(PHI + .35), s0 = Math.sin(PHI + .35), yaw7 = PHI + .35, box = (u, v, h, wd, H, d, o) => S.box(X + c0 * u - s0 * v, Y + h, Z + s0 * u + c0 * v, wd, H, d, { yaw: yaw7, ...o });
    const HUBS = [[1.66, 62, 0xffb060], [-1.62, 62, 0x7ac8ff], [2.7, 56, 0x9affb0], [-2.6, 58, 0xff8ab0]].map(([a, r, c]) => ({ o: pol(a, r, y), c }));
    for (const [u, v, wd, d] of [[-32, 0, 106, 7], [0, 0, 7, 170], [44, 36, 6, 40], [-44, 0, 6, 110], [0, 44, 110, 6], [-20, -44, 70, 6]]) box(u, v, y - 2, wd, 5, d, { color: 0x4e525e, kind: 1, win: .6 });
    for (let u = -84; u <= 84; u += 14) for (let v = -84; v <= 84; v += 14) {
      const l = Math.hypot(u, v), a = Math.atan2(s0 * u + c0 * v, c0 * u - s0 * v) - PHI, W = Math.abs(((a + 3 * Math.PI) % TAU) - Math.PI);
      if (l < 17 || l > 86 || rnd() < .12 || l * Math.cos(a) > 18 && l * Math.abs(Math.sin(a)) < 70) continue;
      { const q = new V(X + c0 * u - s0 * v, Y + y, Z + s0 * u + c0 * v); if (HUBS.some(b => b.o.distanceTo(q) < 24)) continue; }
      const H = 6.2 + 3.1 * Math.floor(rnd() * (l > 60 ? 4 : 6)), wd = 9 + rnd() * 3.6, d = 9 + rnd() * 3.6, tint = [0x7c8494, 0x9a7f6a, 0x6a7282, 0xa8907a, 0x6f8a86, 0x8a6a62][Math.floor(rnd() * 6)];
      box(u, v, y - 4, wd, H, d, { color: tint, kind: 1, win: .85 });
      if (rnd() < .5) box(u + 2, v - 1, y - 4 + H, wd * .5, 3.1, d * .6, { color: 0x5a6070, kind: 1, win: .8 });

      // Every block gets corner posts, a roof edge, a hatch or a tank, balconies on two sides and washing on a line.

      const T = y - 4 + H; box(u, v, T, wd + .7, .45, d + .7, { color: 0x3e434e });
      for (const e of [-1, 1]) for (const g of [-1, 1]) box(u + e * wd / 2, v + g * d / 2, y - 4, .5, H, .5, { color: 0x474c58 });
      for (let n = 0, m = Math.round(H / 3.1); n < m; n++) { if (rnd() < .5) { box(u + wd / 2 + .7, v + (rnd() - .5) * d * .5, y - 4 + n * 3.1 + .1, 1.4, .25, 3, { color: PALE }); box(u + wd / 2 + 1.4, v, y - 4 + n * 3.1 + .3, .15, .9, 3, { color: [0xc8643a, 0x3a8a8a, 0xd8b04a][n % 3], glow: .15 }); } if (rnd() < .4) box(u + (rnd() - .5) * wd * .5, v + d / 2 + .6, y - 4 + n * 3.1 + .1, 3, 1.1, 1.2, { color: [0x5a6070, 0x8a5a44, 0x4a7a70][n % 3] }); }
      const z = rnd(); if (z < .3) { box(u - wd * .25, v, T + .4, 1.6, 1.2, 1.6, { color: 0x4a505c }); box(u - wd * .25, v, T + 1.6, .8, .35, .8, { color: 0xffa050, glow: 1.8 }); }
      else if (z < .55) { for (const e of [-1, 1]) box(u + e * wd * .32, v, T + .4, .2, 2.4, .2, { color: PALE }); for (let n = 0; n < 4; n++) box(u + (n - 1.5) * wd * .16, v, T + 1.2, wd * .12, 1.4, .1, { color: [0xe8e0d0, 0xd86a5a, 0x5a9ad8, 0xe8c050][(n + Math.floor(z * 40)) % 4], glow: .22 }); }
      else if (z < .75) { const q = X + c0 * u - s0 * v, k = Z + s0 * u + c0 * v; S.drum(q, Y + T + .4, k, 1.7, 1.7, 2.2, { seg: 8, color: 0x7a8494 }); S.drum(q, Y + T + 2.6, k, 1.8, .3, .8, { seg: 8, color: 0x4a505c }); }
      else { box(u, v + d * .2, T + .4, wd * .7, .6, 1.6, { color: 0x6a4a34 }); box(u, v + d * .2, T + 1, wd * .64, .9, 1.2, { color: 0x5a9a4a, glow: .3 }); }
    }

    await K.rest();

    // Round hubs with a fan of ribbed modules, as in the cutaway: a workshop, a school, a clinic and a market.

    for (const { o: b, c } of HUBS) {
      S.drum(b.x, b.y - 5, b.z, 8, 8, 15, { seg: 20, color: 0x9a8a78, kind: 1, win: 1.3 }); S.drum(b.x, b.y + 10, b.z, 8.8, 7.6, 1.2, { seg: 20, color: 0x4a505c }); S.add(new THREE.TorusGeometry(8.4, .3, 5, 32).rotateX(Math.PI / 2), { color: c, glow: 2, at: [b.x, b.y + 10, b.z] }); S.add(new THREE.SphereGeometry(5, 16, 6, 0, TAU, 0, Math.PI / 2).scale(1, .6, 1), { color: c, glow: .5, kind: 2, at: [b.x, b.y + 11, b.z] });
      ring(10, (a, i) => { const h = i % 2 ? 2 : -1.6, e = (d, up = 0) => new V(b.x + Math.cos(a) * d, b.y + h + up, b.z + Math.sin(a) * d), L = i % 2 ? 17 : 21; S.bar(e(7), e(L), 2.5, { color: [0xc8906a, 0x8a94a4, 0xb0a088][i % 3], seg: 10, open: false }); for (let d = 9; d < L; d += 2.6) S.bar(e(d), e(d + .5), 2.8, { color: 0x4a505c, seg: 10, open: false }); S.bar(e(L), e(L + .3), 1.7, { color: i % 3 ? 0xffc070 : c, glow: 1.3, seg: 10, open: false }); S.beam(e(9, 2.6), e(L - 1, 2.6), .4, .3, { color: c, glow: 1.2 }); });
    }

    // Wyldside: a cavern set open to the front. A cat's face in neon looks over the dance floor, with the bar on one side
    // and the corridor from the elevators on the other. q is (across, up from the club's floor, out from the spindle).

    const F0 = y - 3.6, Fd = dir(0), Sd = new V(Fd.z, 0, -Fd.x), CS = 1.7, q = (x, h, f) => new V(X, Y + F0 + h * CS, Z).addScaledVector(Sd, x * CS).addScaledVector(Fd, f < 48 ? f * 1.146 : 55 + (f - 48) * CS), cb = (x, h, f, wd, H, d, o) => { const p = q(x, h, f); return S.box(p.x, p.y, p.z, wd * CS, H * CS, d * CS, { yaw: front, ...o }); }, neon = (a, b, c, wd = .7, g = 2.3, o = {}) => S.beam(q(...a), q(...b), wd * CS, wd * CS, { color: c, glow: g, kind: 6, gloss: rnd(), ...o });
    const PINK = 0xff2a9a, MINT = 0x3affa0, LIME = 0xb8ff3a, PLUM = 0x4a3068;
    cb(0, -1, 64, 74, 1, 44, { color: 0x3a2a48 }); cb(4, 0, 70, 38, .35, 26, { glow: .8, kind: 8 }); for (const [x, wd, f, d] of [[4, 39.4, 56.6, .7], [4, 39.4, 83.4, .7], [-15.4, .7, 70, 26], [23.4, .7, 70, 26]]) cb(x, 0, f, wd, .7, d, { color: PINK, glow: 1.7, kind: 6 });

    // The back wall: stacked patched modules, the DJ's booth under a wall of light bars, and the face over it.

    for (const [x, h, wd, H, d, c, wn] of [[4, 0, 46, 15, 9, PLUM, .15], [-22, 0, 12, 19, 10, 0x6a4030, .9], [30, 0, 12, 12, 11, 0x3a5a4a, .9], [4, 15, 38, 13, 7, 0x3a2454, .1], [-13, 28, 12, 6, 6, 0x584070, .7], [21, 28, 12, 6, 6, 0x584070, .7], [-31, 0, 9, 9, 9, 0x5a5a6a, .9]]) { cb(x, h, 49, wd, H, d, { color: c, kind: 1, win: wn }); cb(x, h + H, 49, wd + 1, .6, d + 1, { color: 0x2a2234 }); }
    cb(4, 3.4, 53.8, 34, 9.6, .5, { glow: 1.1, kind: 8, win: 1 }); cb(4, 0, 55.4, 12, 3, 3, { color: 0x1c1626 }); cb(4, 2.4, 57, 12.4, .5, .5, { color: MINT, glow: 2, kind: 6 }); for (const x of [-6, 14]) for (const h of [0, 3, 6]) { cb(x, h, 55, 4, 2.8, 2.6, { color: 0x14101c }); S.bar(q(x, h + 1.4, 56.3), q(x, h + 1.4, 56.6), 1, { color: 0x5a4a80, glow: .8, seg: 12, open: false }); }
    const arch = [[-15, 14.5], [-15, 26], [-11, 36.5], [-5, 28.5], [13, 28.5], [19, 36.5], [23, 26], [23, 14.5]]; for (let i = 0; i < 7; i++) neon([...arch[i], 53.2], [...arch[i + 1], 53.2], PINK, .9);
    for (let i = 0; i < 5; i++) neon([lerp(-14, -11, i / 5), lerp(26, 33.5, i / 5), 53.3], [lerp(-14, -11, (i + 1) / 5), lerp(26, 33.5, (i + 1) / 5), 53.3], MINT, .4, 1.6);
    for (const k of [-1, 1]) {
      const eye = [[-5.6, 0], [-2.6, 2.7], [2, 3], [5.6, 1.4], [2.2, -2.2], [-2.6, -2.4], [-5.6, 0]];
      for (let i = 0; i < 6; i++) neon([4 + k * (8.6 + eye[i][0]), 21.6 + eye[i][1], 53.4], [4 + k * (8.6 + eye[i + 1][0]), 21.6 + eye[i + 1][1], 53.4], LIME, .7, 2.6);
      neon([4 + k * 8.6, 19.6, 53.5], [4 + k * 8.6, 24.2, 53.5], 0xffd23a, 1.3, 2.8);
      for (let i = 0; i < 3; i++) neon([4 + k * 4, 17.6 - i * .9, 53.5], [4 + k * 17.5, 18.6 - i * 2.2, 53.5], 0xff7a2a, .35, 2);
    }
    neon([2.6, 18.4, 53.5], [5.4, 18.4, 53.5], PINK, .9); neon([2.6, 18.4, 53.5], [4, 16.8, 53.5], PINK, .7); neon([5.4, 18.4, 53.5], [4, 16.8, 53.5], PINK, .7);

    await K.rest();

    // A patron: clothes in odd colors, ears or a crest, often a tail. beat 0 stands still.

    const patron = (x, h, f, i, beat = 0, yaw_ = rnd() * TAU) => {
      const c = [0xff6a4a, 0x4ad0c0, 0xe8c040, 0xb06aff, 0xe8e0d8, 0x5a9aff][i % 6], skin = [0xe0b090, 0x8a5a3c, 0xd89050, 0xb8b0a8][i % 4], a = Math.cos(yaw_), b = Math.sin(yaw_), L = beat ? { kind: 9, win: beat, gloss: (i * .37) % 1 } : { kind: 0 };
      const pt = (u, v, t) => q(x + a * u - b * t, h + v, f + b * u + a * t), bx = (u, v, t, wd, H, d, o) => { const p = pt(u, v, t); S.box(p.x, p.y, p.z, wd * CS, H * CS, d * CS, { yaw: front + yaw_, ...L, ...o }); };
      for (const k of [-.35, .35]) bx(k, 0, 0, .5, 1.8, .55, { color: 0x3a3048, glow: .1 }); bx(0, 1.8, 0, 1.3, 1.5, .8, { color: c, glow: .5 }); bx(0, 3.45, 0, .75, .85, .75, { color: skin, glow: .45 });
      for (const k of [-1, 1]) S.beam(pt(k * .7, 3.1, 0), pt(k * (beat ? 1.3 : .9), beat ? 4.4 : 1.9, .3), .32, .32, { ...L, color: skin, glow: .4 });
      if (i % 3 < 2) for (const k of [-.26, .26]) S.beam(pt(k, 4.2, 0), pt(k * 1.5, i % 3 ? 5.3 : 4.95, 0), .26, .2, { ...L, color: i % 3 ? 0xf0e8e0 : skin, glow: .5 }); else bx(0, 4.3, -.1, .16, .7, .8, { color: MINT, glow: 1.4 });
      if (i % 2) { S.beam(pt(0, 1.7, -.4), pt(.4, 1.2, -1.5), .26, .26, { ...L, color: skin, glow: .4 }); S.beam(pt(.4, 1.2, -1.5), pt(.9, 2.3, -2.1), .22, .22, { ...L, color: i % 4 === 1 ? 0xffb04a : 0xf0e8e0, glow: .8 }); }
    };
    for (let i = 0; i < 34; i++) patron(-12 + (i % 7) * 5.4 + rnd() * 2, .4, 59 + Math.floor(i / 7) * 4.8 + rnd() * 2, i, .02 + rnd()); patron(4, 2.6, 54.6, 3, .5, 0);

    // The bar on the left: a lit counter, shelves of bottles, stools, two keepers and a line of drinkers.

    cb(-32, 0, 69, 1.4, 11, 26, { color: 0x2c2038 }); cb(-25.4, 0, 69, 2.4, 3, 24, { color: 0x5a3040 }); cb(-24, .6, 69, .3, 1.8, 24, { color: 0xffa03a, glow: 1.5 }); cb(-25.4, 3, 69, 3, .35, 24.6, { color: 0xffe0b0, glow: .8 });
    for (let l = 0; l < 3; l++) { cb(-30.6, 3 + l * 2.4, 69, 1.6, .25, 25, { color: MINT, glow: 1.2, kind: 6 }); for (let i = 0; i < 20; i++) cb(-30.6, 3.3 + l * 2.4, 57.5 + i * 1.2, .5, 1 + rnd() * .6, .5, { color: [0xff5a4a, 0x4ad0ff, 0xffd04a, 0x8aff6a, 0xd06aff][(i + l * 2) % 5], glow: 1.1 }); }
    for (const f of [63, 74]) patron(-28, 0, f, f, 0, -Math.PI / 2); for (let i = 0; i < 9; i++) { const f = 58.6 + i * 2.6; const p = q(-22.4, 0, f); S.drum(p.x, p.y, p.z, .3, .8, 1.6, { seg: 8, color: PALE }); if (i % 4 !== 2) patron(-21.8, .5, f, i + 7, 0, Math.PI / 2 + rnd() - .5); }

    // The way in, on the right: a lit corridor from the elevators, a neon door and a guard. An escort leads four newcomers.

    for (let k = 0; k < 9; k++) { const f = 15 + k * 5.2; cb(30, 0, f, 8, .3, 5, { color: 0x4a4058 }); for (const e of [-1, 1]) { cb(30 + e * 4.2, 0, f, .5, 2.6, 5, { color: STEEL }); cb(30 + e * 3.8, .4, f, .25, .4, 4.4, { color: 0xff8ad0, glow: 1.8, kind: 11, gloss: k / 9 }); } cb(30, 6, f, 8.8, .4, .6, { color: PALE }); for (const e of [-1, 1]) cb(30 + e * 4.2, 0, f, .5, 6, .6, { color: PALE }); cb(30, 5.7, f, 3, .3, .5, { color: 0xffe0f0, glow: 2 }); }
    cb(20, 0, 15, 14, .3, 5, { color: 0x4a4058 }); cb(30, -.6, 66, 11, .6, 24, { color: 0x4a4058 });
    for (const [a, b] of [[[25.4, 0], [25.4, 9]], [[25.4, 9], [30, 12]], [[30, 12], [34.6, 9]], [[34.6, 9], [34.6, 0]]]) { neon([...a, 61], [...b, 61], PINK, .9, 2.6); neon([a[0] * .94 + 1.8, a[1] * .94, 61.4], [b[0] * .94 + 1.8, b[1] * .94, 61.4], LIME, .4, 2); }
    patron(24, 0, 63, 5, 0, .4); patron(30, 0, 65, 11, 0, 0); for (let i = 0; i < 4; i++) patron(28.6 + (i % 2) * 2.8, 0, 58 - i * 3.2, 8 + i * 3, 0, 0);

    await K.rest();

    // Booths, a lounge pit and boulders at the front edge.

    for (let i = 0; i < 6; i++) { const x = -20 + i * 9; if (i === 5) continue; const p = q(x, 0, 88 - (i % 2) * 1.6); S.drum(p.x, p.y - .6, p.z, 3.4, 3.4, 1.4, { seg: 12, color: 0x7a2a5a, open: true }); S.drum(p.x, p.y - .2, p.z, 1.2, 1.2, 1.4, { seg: 10, color: 0xffb0e0, glow: 1.3 }); for (let k = 0; k < 3; k++) patron(x + Math.cos(k * 2.1) * 2.3, .1, 88 - (i % 2) * 1.6 + Math.sin(k * 2.1) * 2.3, i * 3 + k, 0); }
    for (let i = 0; i < 14; i++) { const e = i % 2 ? 1 : -1, p = q(e * (40 + rnd() * 5), -1, 50 + i * 2.6); S.add(new THREE.IcosahedronGeometry(3 + rnd() * 4, 1).scale(1, .8, 1), { kind: 3, at: p }); }
    CLUB.push(...[-10, 0, 10, 18].map(x => q(x, 30, 58)), ...[-8, 2, 12, 17].map(x => q(x, .5, 70)), q(4, 21, 54), q(-28, 5, 69), q(30, 8, 60));
    arc(S, 0, 90, y - 5, y - 4.4, 0, TAU, 48, { color: 0x3c4048, glow: .05, kind: 7 });

    // Smaller wheels that budded off the main ones: a second garden, a hotel annex and a cross of homes.

    const bud = (a, r, y, r0, c, fill) => {
      const o = pol(a, r, y);
      S.beam(pol(a, r0, y), pol(a, r - 4, y), 3.4, 3.4, { color: STEEL, kind: 1, win: .9 }); S.beam(pol(a, r0, y + 1.9), pol(a, r - 4, y + 1.9), .5, .4, { color: c, glow: 1.1 });
      for (let k = r0 + 4; k < r - 6; k += 6) S.beam(pol(a, k, y), pol(a, k + 1, y), 4.2, 4.2, { color: PALE });
      S.drum(o.x, o.y - 7, o.z, 5, 6, 16, { seg: 6, color: PALE, kind: 1, win: .8 }); S.drum(o.x, o.y + 9, o.z, 6.6, 3, 2, { seg: 6, color: STEEL }); S.drum(o.x, o.y - 26, o.z, .6, 5, 19, { seg: 6, color: STEEL });
      const mast = under(o, y + 11, 8, 1); S.beam(o.clone().setY(o.y + 11), o.clone().setY(o.y + 11 + mast), .4, .4, { color: PALE }); S.add(new THREE.OctahedronGeometry(.8), { color: c, glow: 2.2, at: [o.x, o.y + 11.5 + mast, o.z] });
      const e = (b, d, h) => new V(o.x + Math.cos(b) * d, o.y + h, o.z + Math.sin(b) * d);
      fill(e, o);
      S.add(new THREE.TorusGeometry(16.5, .9, 6, 48).rotateX(Math.PI / 2), { color: STEEL, at: [o.x, o.y - 2.6, o.z] }); S.add(new THREE.TorusGeometry(17.5, .22, 5, 48).rotateX(Math.PI / 2), { color: c, glow: 1.3, at: [o.x, o.y - 2.6, o.z] });
    };
    const flower = (n, r1, h, rr) => e => ring(n, b => { S.bar(e(b, 5, h), e(b, r1, h), rr, { color: [0x49e04a, 0x7af05a, 0x35c86a][Math.floor(rnd() * 3)], glow: .75, kind: 2, gloss: rnd(), seg: 10, open: false }); S.bar(e(b, r1 - .5, h), e(b, r1 + .7, h), rr * 1.15, { color: PALE, seg: 10, open: false }); });
    bud(-.86, 108, -94, 50, new THREE.Color(.5, 1, .4), e => { flower(10, 19, 0, 2.3)(e); flower(8, 12, 6, 1.7)(e); });
    bud(.9, 104, -124, 54, new THREE.Color(.35, .9, .8), e => ring(9, (b, i) => { const p = e(b, 12.5, -2); S.drum(p.x, p.y, p.z, 2.8, 2.8, 9, { seg: 12, open: true, color: i % 2 ? 0x2ad0c0 : 0x35b8e8, glow: .7, kind: 2, gloss: rnd() }); S.drum(p.x, p.y + 9, p.z, 3.2, 2.4, 1.2, { seg: 12, color: PALE }); }));
    bud(-.9, 104, -174, 70, new THREE.Color(1, .7, .35), e => ring(6, (b, i) => { const p = e(b, 12, -3), h = 6.2 + 3.1 * (i % 3); S.box(p.x, p.y, p.z, 8, h, 9, { yaw: b - Math.PI / 2, color: [SAND, CLAY, 0xd9c2a0][i % 3], kind: 1, win: 1.5 }); S.box(p.x, p.y + h, p.z, 8.6, .6, 9.6, { yaw: b - Math.PI / 2, color: [0xa86048, 0xb89870, 0x6a9090][i % 3], glow: .12 }); }));

    // The big tubes that leave the cavern through its walls.

    for (const [a, y0] of [[HALF + .5, -104], [-HALF - .6, -138], [2.4, -186], [-2.5, -74]]) { const r0 = 30, r1 = cave(y0) + 6; S.bar(pol(a, r0, y0), pol(a, r1, y0), 4, { color: STEEL, seg: 14 }); for (let r = r0; r < r1; r += 5) S.bar(pol(a, r, y0), pol(a, r + .8, y0), 4.4, { color: PALE, seg: 14, open: false }); }
  });
  await K.rest();
  const below = belowMat(K.light, at);
  deep.traverse(o => { if (o.isMesh) { o.material = below; o.userData.noShadow = true; o.frustumCulled = false; } });
  U.group.add(deep);
  U.group.visible = false;

  // Signs below ground: each level's number and name on an arm that reaches out from its rim, on both sides of the cut.
  // The closed ground hides them.

  const across = new V(Math.cos(front), 0, Math.sin(front));
  for (const s of [-1, 1]) LEVELS.forEach(([y, R, name, c], i) => {
    const color = new THREE.Color(...c.map(v => Math.min(1, v * .8 + .3))).getHex(), rim = pol(0, 0, y + [6, 6, 6, 6, 10, 12, 40][i]).add(dir(0).multiplyScalar((R + 8) * .7)).addScaledVector(across, s * (R + 8) * .72), size = i > 3 ? 7 : 5.6;

    // A sign that would stand in the loop's tube is left out; its twin across the cut stays.

    if (hit && Math.abs(y + 6 - hit.y) < 14 && [0, 10, 22].some(k => hit.gap(rim.x + across.x * s * k, rim.z + across.z * s * k) < 9)) return;
    const long = U.letters(name, { at: rim.clone().addScaledVector(across, s < 0 ? 0 : size * 1.7), yaw: front, size, align: s < 0 ? 'right' : 'left', color, mode: 'lit', glow: 1.25 });
    const n = rim.clone().addScaledVector(across, s < 0 ? -(long + size) : size * .5);
    U.letters(String(i + 1), { at: n.setY(n.y + size * .4), yaw: front, size: size * 1.9, color, mode: 'lit', glow: 1.1 });
  });
  U.letters('HARRIMAN DOME', { at: pol(0, 49.4, -6), yaw: front, size: 3.6, around: 49.4, color: 0xffe2b0, mode: 'lit' });
  U.letters('WYLDSIDE', { at: CLUB[8].clone().add(new V(0, 34, 0)), yaw: front, size: 14, color: 0xff4ab0, mode: 'holo', glow: 1.8 });

  // Light in the club's air and haze over its floor. The spindle, the tanks and the plaza get a soft glow.

  CLUB.slice(0, 4).forEach((c, i) => { D2.beam(c, CLUB[4 + i].clone().addScaledVector(dir(0), i % 2 * 8), .4, 5, [0xff3aa8, 0x5affc0, 0x8a5aff, 0xffd23a][i], { k: 1.1, move: 'rock', to: c, mphase: front + i, mrate: .21 + i * .05, mamp: .3 }); });
  for (const [i, k, size, c] of [[5, .3, 26, 0xff2a9a], [6, .3, 24, 0xa04aff], [8, .22, 26, 0xb8ff3a], [9, .3, 13, 0xffa03a], [10, .4, 12, 0xff4ab0]]) D2.glow(CLUB[i].clone().add(new V(0, 4, 0)), size, c, { k, rate: .83, phase: i * .2 });
  LEVELS.forEach(([y, R, , c], i) => { if (i < 5) D2.glow(pol(0, 16, y + 6), R * .8, new THREE.Color(...c), { k: .13, rate: .07, phase: i * .2 }); });
  D2.glow(pol(-.62, 72, LEVELS[4][0] + 9), 20, 0xff4aa8, { k: .4, rate: .55 });
  U.group.add(D2.done());
  { const f = dir(-.62); U.letters('STARBURST', { at: pol(-.62, 68, LEVELS[4][0] + 23), yaw: face(f.x, f.z), size: 3.6, color: 0xff7ac8, mode: 'holo', glow: 1.3 }); }


  // Moving parts stay inside this ball, so the renderer may skip them when it is out of view.

  for (const m of [F.done(5000), Air.done(9000)]) { m.geometry.boundingSphere = new THREE.Sphere(new V(X, Y - 60, Z), 520); m.frustumCulled = true; }
  let open = 0, want = 0, sunk = false;
  const smooth = k => k * k * (3 - 2 * k);
  return {
    update(t, dt, cam, d) {
      if (d < 1300) want = 1; else if (d > 1500) want = 0;
      open = want > open ? Math.min(1, open + dt / 2) : Math.max(0, open - dt / 2);
      cut.a.w = smooth(open);
      U.group.visible = sunk || open > 0; F.show(d); Air.show(d);
      const s = (a, b, v) => smooth(Math.max(0, Math.min(1, (v - a) / (b - a))));
      below.uniforms.uHaze.value = s(-14, -50, cam.position.y - Y) * s(330, 270, Math.hypot(cam.position.x - X, cam.position.z - Z));
    },

    // Hides all but the shaft while a rider is underground.

    under(on) { sunk = on; for (const c of K.group.children) if (c !== U.group) c.visible = !on; U.group.visible = on || open > 0; },
  };
}
