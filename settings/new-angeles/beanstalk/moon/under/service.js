// The service levels behind Harriman Dome, seen through a window strip in the Tube-lev loop's bore: air scrubbers, water tanks, grow
// racks, and a crane that carries polar ice to the melt basin. The hall, its signs and its people are INVENTED. Service
// levels with scrubbers, water and hydroponic tanks under a dome are canon (Worlds of Android pp. 148-150).
//
// stage() is the room both this hint and station.js build in: a local frame at the anchor, one shader for everything
// in it, people and machines that move in the vertex shader, and one additive mesh for haze, steam and glass.
// Local axes: x out from the track, y up, z along it. y 0 is the tube's center.

import * as THREE from 'three';
import { stand } from '../kit.js';
import { pack, ico } from '../solid.js';
import { PLAN } from '../layout.js';
import { ridePath } from '../ride-path.js';

const V = THREE.Vector3, TAU = Math.PI * 2, { sin, cos, PI, max, min, abs, floor, hypot } = Math;

const NOISE = `
  float cell(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vnoise(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(cell(i), cell(i + vec2(1., 0.)), f.x), mix(cell(i + vec2(0., 1.)), cell(i + 1.), f.x), f.y); }`;

// The track's own bend and slope, as a curve over z, so a hall follows the track (uBend.x across, uBendY up).

const BEND = `
  uniform vec4 uBX, uBY; uniform float uTime, uSlope;
  vec3 bend(vec3 p) { float z = p.z; p.x += z * (uBX.x + z * (uBX.y + z * (uBX.z + z * uBX.w))); p.y += uSlope * z * (uBY.x + z * (uBY.y + z * (uBY.z + z * uBY.w))); return p; }`;

// Movers take one instance each: iA start and phase, iB end and speed in m/s, iC color and mode, iD options.
//   mode 0  a person. iD: trousers, skin, arm up (1) or folded, and 1 with a helmet or 3 in long low-gravity leaps.
//   mode 1  glides from start to end and back. iD: yaw, bob, scale.
//   mode 2  spins round its own x axis, iB.w radians a second. iB.x yaw, iD.z scale.
//   mode 3  runs from start to end and begins again. iD: yaw, unused, scale.
// A person's shapes carry the limb in win (0 body, 1 2 legs, 3 4 arms, 5 6 shins, 7 helmet, 8 hair) and the color slot in gloss.

const VERT = `
  attribute vec4 aLook; varying vec4 vLook; varying vec3 vL, vN, vC, vV; ${BEND}
  #ifdef MOVER
    attribute vec4 iA, iB, iC, iD;
    void turnX(inout vec3 p, inout vec3 n, float h, float a) { float c = cos(a), s = sin(a); p.y -= h; p.yz = vec2(p.y * c - p.z * s, p.y * s + p.z * c); p.y += h; n.yz = vec2(n.y * c - n.z * s, n.y * s + n.z * c); }
    void turnY(inout vec3 p, inout vec3 n, float a) { float c = cos(a), s = sin(a); p.xz = vec2(p.x * c + p.z * s, p.z * c - p.x * s); n.xz = vec2(n.x * c + n.z * s, n.z * c - n.x * s); }
  #endif
  void main() {
    vec3 p = position, n = normal; vC = color; vLook = aLook;
    #ifdef MOVER
      vec3 way = iB.xyz - iA.xyz; float L = max(length(way), .001), sp = iB.w, mode = iC.w, ph = iA.w;
      if (mode < .5) {
        float limb = floor(aLook.x + .5), slot = floor(aLook.z + .5), f = fract(uTime * sp / (2. * L) + ph), go = step(.001, sp), k = 0., turn = 0.;
        if (go > .5) { k = f < .46 ? f / .46 : f < .5 ? 1. : f < .96 ? 1. - (f - .5) / .46 : 0.; turn = f < .46 ? 0. : f < .5 ? (f - .46) / .04 : f < .96 ? 1. : 1. + (f - .96) / .04; }
        float moving = go * step(.002, k) * step(k, .998), step_ = k * L * 2.3 + ph * 20., swing = sin(step_) * .62 * moving, idle = uTime * (.5 + ph * .4) + ph * 40.;
        bool leap = iD.w > 2.5, hat = iD.w > .5;
        if (limb > 6.5 && limb < 7.5 && !hat || limb > 7.5 && hat) p = vec3(0., 1.6, 0.);
        if (leap) swing = moving * .7;
        if (limb == 1. || limb == 5.) turnX(p, n, .88, swing); else if (limb == 2. || limb == 6.) turnX(p, n, .88, -swing);
        if (limb == 3.) turnX(p, n, 1.4, -swing * .8 - .05 * sin(idle));
        if (limb == 4.) turnX(p, n, 1.4, iD.z > .5 ? -1.5 - .15 * sin(idle * 2.) : swing * .8 - .07 * sin(idle + 1.));
        p.x += .02 * sin(idle) * p.y * (1. - moving); p.z += .06 * moving * p.y;
        turnY(p, n, atan(way.x, way.z) + 3.14159 * turn + (1. - moving) * .25 * sin(idle * .37));
        p += mix(iA.xyz, iB.xyz, k); p.y += moving * (leap ? 4. * k * (1. - k) * 6. : .1 * abs(cos(step_)));
        vC = slot < .5 ? color : slot < 1.5 ? iC.rgb : slot < 2.5 ? mix(vec3(.018, .022, .035), vec3(.16, .13, .09), iD.x) : slot < 3.5 ? mix(vec3(.62, .36, .24), vec3(.13, .065, .04), iD.y) : mix(vec3(.02, .015, .012), vec3(.24, .12, .045), fract(ph * 7.));
        vLook = vec4(0., aLook.y, .1, 0.);
      } else if (mode < 1.5) {
        float k = .5 - .5 * cos((uTime * sp / (2. * L) + ph) * 6.28318);
        p *= iD.z; p.y += iD.y * sin(uTime * 1.3 + ph * 30.); turnY(p, n, iD.x); p += mix(iA.xyz, iB.xyz, k);
      } else if (mode < 2.5) { turnX(p, n, 0., uTime * sp + ph * 6.28318); p *= iD.z; turnY(p, n, iB.x); p += iA.xyz; }
      else { float k = fract(uTime * sp / L + ph); p *= iD.z * smoothstep(0., .02, k) * smoothstep(1., .98, k); turnY(p, n, iD.x); p += mix(iA.xyz, iB.xyz, k); }
      if (mode > .5) vC *= iC.rgb;
    #endif
    vL = p; vN = n;
    vec4 w = modelMatrix * vec4(bend(p), 1.);
    vV = transpose(mat3(modelMatrix)) * (cameraPosition - w.xyz);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

// kind: 0 plain, 1 rooms behind windows (win the brightness), 2 metal panels, 3 a tank of water behind glass (win its
// surface height), 4 leaves, 5 grating, 6 neon that hums and dips (gloss the place in its flicker), 7 hazard stripes,
// 8 concrete, 9 a display (gloss its content), 10 lamps that run along the track, 11 ice, 12 tiles, 13 projected sky,
// 14 hull plate with frost from the top. gloss is a shine from the lamps for the rest.

// uSpot holds each lamp's place and spacing along the track (0 for one lamp), uShine its color and squared reach. Halls
// share two programs, for 3 and for 8 lamps (SIZES), and a hall with more lamps gets its own. Spare lamps are black with a
// reach above 0, because 0 / 0 gives NaN.

const SIZES = [3, 8];
const FRAG = `
  uniform vec4 uSpot[LAMPS], uShine[LAMPS]; uniform vec3 uAmbient[2], uHaze; uniform float uThick, uGlow;
  uniform float uTime; varying vec4 vLook; varying vec3 vL, vN, vC, vV; ${NOISE}
  vec3 shine;
  vec3 lamps(vec3 p, vec3 n, vec3 r, float gloss) {
    vec3 s = vec3(0.), d; float q, k; shine = vec3(0.);
    for (int i = 0; i < LAMPS; i++) {
      float every = uSpot[i].w, reach = uShine[i].w; vec3 c = uShine[i].rgb;
      d = uSpot[i].xyz - p;
      if (every > 0.) d.z = mod(d.z + every * .5, every) - every * .5;
      q = dot(d, d); k = 1. / (1. + q / reach) * exp(-q / (reach * 14.)); d *= inversesqrt(q + .01);
      s += c * k * (.3 + .7 * max(dot(n, d), 0.)); shine += c * k * pow(max(dot(r, d), 0.), 22.);
    }
    shine *= gloss;
    return s;
  }
  void main() {
    vec3 V = normalize(vV), n = normalize(vN) * (gl_FrontFacing ? 1. : -1.), p = vL, a = abs(n), base = vC, add = vec3(0.);
    float far = length(vV), kind = floor(vLook.w + .5), glow = vLook.y * uGlow, gloss = vLook.z, t = uTime;
    vec2 uv = a.y > .7 ? p.xz : vec2(a.x > a.z ? p.z : p.x, p.y);
    float px = max(length(fwidth(uv)), 1e-4), fres = pow(max(1. - max(dot(n, V), 0.), 0.), 3.);
    if (kind < .5) { base *= .86 + .28 * vnoise(uv * 1.7); add = vC * glow; gloss *= .8; }
    else if (kind < 1.5) {
      vec2 g = uv / vec2(3.1, 3.4), id = floor(g), f = fract(g); float aa = min(px / 3., .5), fade = smoothstep(2., .6, px), side = step(a.y, .5);
      float pane = smoothstep(.1 - aa, .1 + aa, f.x) * smoothstep(.9 + aa, .9 - aa, f.x) * smoothstep(.2 - aa, .2 + aa, f.y) * smoothstep(.86 + aa, .86 - aa, f.y), h = cell(id + 3.), on = step(.3, h) * (.35 + .8 * cell(id + 17.));
      float walk = .5 + .28 * sin(t * (.2 + h * .5) + h * 50.), man = step(.62, cell(id + 31.)) * max(smoothstep(.055, .04, length((f - vec2(walk, .56)) * vec2(.95, 1.))), smoothstep(.09, .07, abs(f.x - walk)) * step(f.y, .5));
      vec3 lamp = mix(vec3(1., .62, .3), vec3(.6, .85, 1.), step(.6, cell(id + 23.))) * (.65 + .5 * f.y);
      base *= 1. - .5 * pane * side * fade; gloss = max(gloss, pane * .8);
      add = side * lamp * vLook.x * mix(.25, pane * on * (1. - .85 * man) * (1. - .5 * step(.93, abs(fract(f.x * 3.) - .5) * 2.)), fade) + vC * glow;
    } else if (kind < 2.5) {
      vec2 g = uv / vec2(2.4, 1.6), f = abs(fract(g) - .5); float nr = 1. - smoothstep(.05, .3, px);
      base *= (.84 + .3 * cell(floor(g))) * (1. - .55 * nr * max(step(.485, f.x), step(.478, f.y))) * (1. - .3 * smoothstep(.5, .8, vnoise(uv * vec2(1.6, .28) + 9.)));
      base += .06 * nr * smoothstep(.03, .015, length(vec2(.44, .42) - f)); add = vC * glow;
    } else if (kind < 3.5) {
      float top = vLook.x + .12 * sin(p.x * 1.4 + t * 1.3) + .1 * sin(p.z * 1.9 - t), wet = smoothstep(.12, -.12, p.y - top), th = atan(n.x, n.z) * 7.;
      vec2 b = vec2(th * 1.1, p.y * .5 - t * .55), bi = floor(b), bf = fract(b) - .5;
      float bub = step(.6, cell(bi)) * smoothstep(.2, .08, abs(length(bf * vec2(1., 1.7) + .16 * sin(t * 2. + bi.x * 9.) * vec2(1., 0.)) - .1)), web = vnoise(vec2(th * 1.6 + sin(p.y * .6 + t * .5), p.y * .9 + t * .3)), caus = pow(1. - abs(web * 2. - 1.), 6.);
      float deep = exp(-(top - p.y) * .035);
      add = wet * vC * glow * (.28 * deep + .5 * caus * deep + 1.1 * bub + .5 * fres + .35 * smoothstep(5., 0., top - p.y)) + vC * glow * 1.6 * smoothstep(.22, .05, abs(p.y - top)) + (1. - wet) * vC * .1;
      base = vC * .05; gloss = 1.;
    } else if (kind < 4.5) {
      float l = vnoise(uv * 5. + vLook.x * 9.), v = vnoise(uv * 13. + 3.), rib = smoothstep(.12, 0., abs(l - .5));
      base *= .35 + 1.3 * l * (.5 + v); add = vC * glow * (.25 + 1.2 * smoothstep(.35, .8, l) * v + .35 * rib) + vec3(1., .3, .85) * glow * .22 * max(n.y, 0.) * v;
    } else if (kind < 5.5) {
      vec2 f = abs(fract(uv / vec2(.5, .16)) - .5); float w = smoothstep(.32, .08, px);
      base *= mix(.62, .25 + .95 * max(step(.4, f.x), step(.3, f.y)), w); add = vC * glow;
    } else if (kind < 6.5) add = vC * glow * (.88 + .12 * sin(t * 9. + gloss * 40.)) * mix(.25, 1., step(.05, fract(sin(floor(t * 6.) * 12.9 + gloss * 78.) * 437.5)));
    else if (kind < 7.5) { float w = (uv.x + uv.y) / .9, e = min(px, .5); base *= mix(.1, 1., smoothstep(.5 - e, .5 + e, abs(fract(w) - .5) * 2.)); add = base * (glow + .08); }
    else if (kind < 8.5) {
      float q = vnoise(uv * vec2(.35, .6)) * .5 + vnoise(uv * 2.3) * .3 + .2 * vnoise(uv * 9.); vec2 f = abs(fract(uv / vec2(6., 4.)) - .5);
      base *= (.62 + .7 * q) * (1. - .4 * smoothstep(.2, .05, px) * max(step(.494, f.x), step(.491, f.y))) * (1. - .45 * step(.5, a.y + .3) * 0.); base *= 1. - .35 * smoothstep(.55, .8, vnoise(vec2(uv.x * 1.1, uv.y * .12))) * step(a.y, .7); add = vC * glow;
    } else if (kind < 9.5) {
      vec2 g = uv * 1.9, id = floor(g), f = fract(g); float s = gloss * 57., bar = step(f.y, .72) * step(.18, f.y) * step(f.x * .96, .2 + .8 * cell(vec2(id.y + s, floor(t * .7 + id.x)))), wave = smoothstep(.09, 0., abs(f.y - .5 - .3 * sin(g.x * 3. + t * 3. + s))), pick = cell(id + s);
      add = mix(vC, vC.gbr, step(.75, pick)) * glow * (.18 + .9 * (pick < .5 ? bar : pick < .7 ? wave : step(.4, cell(floor(uv * 11.) + floor(t * 2.) + s))) * smoothstep(.12, .04, px)); base *= .1; gloss = .6;
    } else if (kind < 10.5) add = vC * glow * (.25 + 1.9 * pow(fract(p.z / 12. - t * .9), 7.)) * step(.3, fract(p.z / .8));
    else if (kind < 11.5) {
      float c = vnoise(uv * .9 + p.x) , e = pow(1. - abs(vnoise(uv * 1.3 + 4.) * 2. - 1.), 12.) + .6 * pow(1. - abs(vnoise(uv.yx * 2.6 + 9.) * 2. - 1.), 14.);
      add = vC * glow * (.25 + .5 * c * c + .9 * e + 1.1 * fres); base = vC * .6 + .1; gloss = 1.4;
    } else if (kind < 12.5) {
      float lay = step(.7, a.y); vec2 g = uv / mix(vec2(.6, .3), vec2(1.5, .75), lay); g.x += .5 * mod(floor(g.y), 2.) * lay; vec2 f = abs(fract(g) - .5); float nr = smoothstep(.2, .03, px);
      base *= (.86 + .26 * mix(.5, cell(floor(g)), nr)) * (1. - mix(.4, .22, lay) * nr * max(step(mix(.475, .492, lay), f.x), step(mix(.45, .485, lay), f.y))); add = vC * glow; gloss *= 1. + fres * 2.;
    } else if (kind < 13.5) {
      vec2 q = vec2(p.x * .22, p.z * .075 + t * .05); float c = vnoise(q * 2.) * .55 + vnoise(q * 4.3 + 7.) * .3 + vnoise(q * 9.) * .15;
      float seam = smoothstep(.04, .015, min(abs(fract(p.z / 2. ) - .5), abs(fract(p.x / 2.) - .5) * 1.)) * smoothstep(.3, .05, px);
      add = mix(mix(vec3(.16, .4, .85), vec3(.42, .62, .9), abs(p.x) / 8.), vec3(.95, .93, .9), smoothstep(.42, .85, c) * .85) * glow * (1. - .35 * seam);
    } else { float f = smoothstep(-.2, 1.2, n.y + .9 * vnoise(uv * vec2(1.6, .5)) - .25 + vLook.x); base = mix(base, vec3(.78, .9, 1.), f * .9); add = vC * glow + vec3(.06, .1, .13) * f; gloss *= 1. - f; }
    vec3 light = lamps(p, n, reflect(-V, n), gloss), c = base * (light + mix(uAmbient[1], uAmbient[0], .5 + .5 * n.y)) + shine * (.25 + base) + add;
    vec3 air = uHaze + lamps(p, vec3(0., 1., 0.), V, 0.) * .055;
    c = mix(air, c, exp(-far * uThick));
    gl_FragColor = vec4(min(c, vec3(9.)), 1.);
  }`;

// Air quads: kind 0 a shaft of light (bright at the top), 1 steam that rises, 2 window glass, 3 a round halo, 4 cold
// vapor that sinks.

const AIR_V = `attribute vec4 aLook; attribute vec3 aCol; varying vec4 vLook; varying vec3 vC, vL; varying vec2 vUv; varying float vFar; ${BEND}
  void main() { vLook = aLook; vC = aCol; vUv = uv; vL = position; vec4 v = viewMatrix * modelMatrix * vec4(bend(position), 1.); vFar = -v.z; gl_Position = projectionMatrix * v; }`;
const AIR_F = `uniform float uTime; varying vec4 vLook; varying vec3 vC, vL; varying vec2 vUv; varying float vFar; ${NOISE}
  void main() {
    float k = 0., e = 1. - abs(vUv.x * 2. - 1.), s = vLook.y * 31.; vec2 q = vUv;
    if (vLook.x < .5) k = smoothstep(0., .7, e) * pow(max(q.y, 0.), 1.4) * (.75 + .5 * vnoise(vec2(q.x * 5. + s, q.y * 3. - uTime * .12)));
    else if (vLook.x < 1.5) { float w = vnoise(vec2(q.x * 3. + s, q.y * 3.5 - uTime * .5)) * .6 + vnoise(vec2(q.x * 7. - s, q.y * 8. - uTime * .9)) * .4; k = smoothstep(.3, .8, w) * smoothstep(0., .5, e) * smoothstep(0., .12, q.y) * smoothstep(1., .35, q.y); }
    else if (vLook.x < 2.5) { float d = q.x * 2.2 - q.y * .55; k = .35 + smoothstep(.12, 0., abs(fract(d) - .4)) + .5 * smoothstep(.03, 0., abs(fract(d) - .62)); k *= .5 + .5 * vnoise(vL.zy * .7); }
    else if (vLook.x < 3.5) { float r = length(q * 2. - 1.); k = pow(max(1. - r, 0.), 2.2); }
    else { float w = vnoise(vec2(q.x * 4. + s, q.y * 3. + uTime * .35)) * .6 + vnoise(vec2(q.x * 9., q.y * 7. + uTime * .6)) * .4; k = smoothstep(.35, .8, w) * smoothstep(0., .4, e) * smoothstep(1., .8, q.y) * smoothstep(0., .5, q.y); }
    gl_FragColor = vec4(vC * k * vLook.z * smoothstep(.5, 4., vFar), 1.);
  }`;

// A person about 1.75 m tall who faces +z. The coat takes the instance's color.

export function person(S) {
  const at = (limb, slot, o = {}) => ({ win: limb, gloss: slot, ...o }), ball = (r, x, y, z, sx, sy, sz, o) => S.add(ico(r, 1).scale(sx, sy, sz), { ...o, at: [x, y, z] });
  for (const s of [-1, 1]) {
    const l = s < 0 ? 1 : 2;
    S.drum(s * .1, .44, 0, .075, .1, .48, { seg: 6, ...at(l, 2) }).drum(s * .1, .08, 0, .055, .075, .38, { seg: 6, ...at(l + 4, 2) }).box(s * .1, 0, .04, .11, .1, .27, { color: 0x15161a, ...at(l + 4, 0) });
    S.drum(s * .25, .84, .02, .042, .062, .56, { seg: 6, ...at(l + 2, 1) }); ball(.055, s * .25, .8, .03, 1, 1.2, 1, at(l + 2, 3));
  }
  S.add(new THREE.CylinderGeometry(.21, .17, .56, 8).scale(1, 1, .62), { ...at(0, 1), at: [0, 1.15, 0] }).add(new THREE.CylinderGeometry(.175, .22, .26, 8, 1, true).scale(1, 1, .7), { ...at(0, 1), at: [0, .78, 0] });
  ball(.2, 0, 1.4, 0, 1.12, .42, .62, at(0, 1));
  S.drum(0, 1.42, 0, .055, .05, .12, { seg: 6, ...at(0, 3) }); ball(.115, 0, 1.63, .01, .88, 1.1, 1, at(0, 3)); ball(.125, 0, 1.67, -.025, .95, 1, 1, at(8, 4));
  ball(.15, 0, 1.68, 0, 1, .8, 1.08, { color: 0xf0b92a, ...at(7, 0) }).box(0, 1.66, .13, .09, .06, .06, { color: 0xffffff, glow: 3, ...at(7, 0) });
  S.box(0, 1.1, -.2, .26, .36, .13, { color: 0x2a2c30, ...at(0, 0) }).box(0, 1.24, .135, .3, .035, .02, { color: 0xbfe8ff, glow: .5, ...at(0, 0) });
}

// Cuts triangles that run more than 14 m along the track, so long shapes can follow its bend.

function slice(g) {
  const A = g.attributes, src = ['position', 'normal', 'color', 'aLook'].map(k => A[k]), P = A.position.array;
  let long = false;
  for (let i = 0; i < P.length && !long; i += 9) long = max(P[i + 2], P[i + 5], P[i + 8]) - min(P[i + 2], P[i + 5], P[i + 8]) > 14;
  if (!long) return g;
  const out = src.map(() => []), get = i => src.map(a => Array.from(a.array.subarray(i * a.itemSize, (i + 1) * a.itemSize))), mid = (p, q) => p.map((v, k) => v.map((n, i) => (n + q[k][i]) / 2));
  const cut = (p, q, r) => {
    const z = [p, q, r].map(v => v[0][2]), e = [abs(z[0] - z[1]), abs(z[1] - z[2]), abs(z[2] - z[0])], m = max(...e);
    if (m <= 14) { for (const v of [p, q, r]) v.forEach((n, k) => out[k].push(...n)); return; }
    if (e[0] === m) { const c = mid(p, q); cut(p, c, r); cut(c, q, r); } else if (e[1] === m) { const c = mid(q, r); cut(p, q, c); cut(p, c, r); } else { const c = mid(r, p); cut(p, q, c); cut(c, q, r); }
  };
  for (let i = 0; i < A.position.count; i += 3) cut(get(i), get(i + 1), get(i + 2));
  const n = new THREE.BufferGeometry();
  ['position', 'normal', 'color', 'aLook'].forEach((k, i) => n.setAttribute(k, new THREE.Float32BufferAttribute(out[i], src[i].itemSize)));
  return n;
}

// The person's shape, one per build of the colony. Every hall draws the same buffers.

const CROWDS = new WeakMap();

// room() is the frame and the materials alone. open(K) then starts the hall in a kit. stands are its stand-ins (kit.js).

export const stage = (K, a, o) => room(K, a, o).open(K);
export function room(K, a, { side = a.side, slope = 1, lights, amb, haze, thick }) {
  const path = a.path ?? ridePath(PLAN, K.at), F = new V(a.dir[0], 0, a.dir[2]).normalize(), X = new V(-F.z, 0, F.x).multiplyScalar(side), UP = new V(0, 1, 0), Z = new V().crossVectors(X, UP), way = -side;

  // The bend and the slope as curves of the fourth degree through five points of the path.

  const off = z => { const q = path.sample(a.s + z * way), d = new V(q.x - a.x, 0, q.z - a.z); return [d.dot(X), q.y - a.y]; }, H = 40;
  const fit = i => { const f = z => off(z)[i], e1 = (f(H) + f(-H)) / 2, e2 = (f(2 * H) + f(-2 * H)) / 2, o1 = (f(H) - f(-H)) / 2, o2 = (f(2 * H) - f(-2 * H)) / 2; return [(8 * o1 - o2) / 6 / H, (16 * e1 - e2) / 12 / H ** 2, (o2 - 2 * o1) / 6 / H ** 3, (e2 - 4 * e1) / 12 / H ** 4]; };
  const bx = fit(0), by = fit(1), poly = (c, z) => z * (c[0] + z * (c[1] + z * (c[2] + z * c[3])));
  let S = null, g = null;
  const quads = { pos: [], uv: [], col: [], look: [], idx: [] }, C = new THREE.Color();
  const uniforms = { uTime: K.light.uTime, uBX: { value: new THREE.Vector4(...bx) }, uBY: { value: new THREE.Vector4(...by) }, uSlope: { value: slope }, uGlow: { value: 1 } };
  const LAMPS = SIZES.find(n => n >= lights.length) ?? lights.length, slots = f => Array.from({ length: LAMPS }, (_, i) => new THREE.Vector4(...f(lights[i] ?? { at: [0, 0, 0], c: [0, 0, 0], r: 1 })));
  const lamps = { ...uniforms, uSpot: { value: slots(l => [...l.at, l.every ?? 0]) }, uShine: { value: slots(l => [...l.c, l.r * l.r]) }, uAmbient: { value: amb.map(c => new V(...c)) }, uHaze: { value: new V(...haze) }, uThick: { value: thick } };
  const mat = defines => new THREE.ShaderMaterial({ uniforms: lamps, defines: { LAMPS, ...defines }, vertexShader: VERT, fragmentShader: FRAG, vertexColors: true, side: THREE.DoubleSide });
  const still = mat({}), mover = mat({ MOVER: 1 }), airy = new THREE.ShaderMaterial({ uniforms, vertexShader: AIR_V, fragmentShader: AIR_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const PACKED = { position: 3, normal: 4, color: 3, aLook: 4 };
  const show = m => { m.frustumCulled = false; m.userData.noShadow = true; g.add(m); return m; };
  const R = {
    uniforms, show, way, still, airy,
    stands: [stand(still, PACKED), stand(mover, { ...PACKED, iA: 4, iB: 4, iC: 4, iD: 4 }), stand(airy, { position: 3, uv: 2, aCol: 3, aLook: 4 })],
    open(kit) {
      K = kit;
      S = R.S = K.deep();
      g = R.group = S.group;
      g.matrixAutoUpdate = false;
      g.matrix.makeBasis(X, UP, Z).setPosition(a.x, a.y, a.z);
      g.updateMatrixWorld(true);
      return R;
    },
    dy: z => poly(by, z),

    // Where a point of the straight hall ends up, for signs and lamps that the bend does not reach.

    on: (x, y, z) => new V(x + poly(bx, z), y + slope * poly(by, z), z),

    // The same shape many times, each moving on its own. list holds [a, b, { speed, phase, color, mode, d }].

    async movers(fill, list) {
      const make = () => { const keep = S.parts.splice(0), own = (fill(S), S.parts.splice(0)); for (const p of keep) S.parts.push(p); return pack(own, K.rest); };
      if (fill === person && !CROWDS.has(K.light)) CROWDS.set(K.light, make());
      const src = await (fill === person ? CROWDS.get(K.light) : make()), geo = new THREE.InstancedBufferGeometry(), at = { iA: [], iB: [], iC: [], iD: [] };
      for (const k in src.attributes) geo.setAttribute(k, src.attributes[k]);
      for (const [p, q, { speed = 0, phase = K.rnd(), color = 0xffffff, mode = 0, d = [0, 0, 1, 0] }] of list) { C.set(color); at.iA.push(...p, phase); at.iB.push(...q, speed); at.iC.push(C.r, C.g, C.b, mode); at.iD.push(...d); }
      for (const k in at) geo.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(at[k]), 4));
      geo.instanceCount = list.length;
      geo.boundingSphere = src.boundingSphere;
      return show(new THREE.Mesh(geo, mover));
    },

    // One quad of air: middle, half extents along two directions, color, kind, strength.

    air(p, u, v, color, kind, k = 1) {
      const n = quads.pos.length / 3, seed = K.rnd();
      C.set(color);
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { quads.pos.push(p[0] + u[0] * i + v[0] * j, p[1] + u[1] * i + v[1] * j, p[2] + u[2] * i + v[2] * j); quads.uv.push(i * .5 + .5, j * .5 + .5); quads.col.push(C.r, C.g, C.b); quads.look.push(kind, seed, k, 0); }
      quads.idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    },

    // Two crossed quads, h high, for steam, vapor and shafts.

    plume(x, y, z, w, h, color, kind, k = 1) { R.air([x, y + h / 2, z], [w / 2, 0, 0], [0, h / 2, 0], color, kind, k); R.air([x, y + h / 2, z], [0, 0, w / 2], [0, h / 2, 0], color, kind, k); },

    // Packs what stands still and the air. Returns the update, which hides the hall from far away and from above ground.

    async done(tick) {
      const parts = S.parts.splice(0);
      for (let i = 0; i < parts.length; i++) { parts[i] = slice(parts[i]); if (i % 10 === 0) await K.rest(); }
      show(new THREE.Mesh(await pack(parts, K.rest), still));
      const q = new THREE.BufferGeometry();
      for (const [k, v, n] of [['position', quads.pos, 3], ['uv', quads.uv, 2], ['aCol', quads.col, 3], ['aLook', quads.look, 4]]) q.setAttribute(k, new THREE.Float32BufferAttribute(v, n));
      q.setIndex(quads.idx);
      show(new THREE.Mesh(q, airy)).renderOrder = 3;
      return { update(t, dt, cam) {
        const c = cam?.position ?? cam;
        g.visible = !c || hypot(c.x - a.x, c.y - a.y, c.z - a.z) < 400 && c.y < K.at(c.x, c.z);
        if (g.visible) tick?.(t, dt, cam);
      } };
    },
  };
  return R;
}

// ---------- the hall ----------

const LO = -2.1, HI = 5.8, HALF = 90, NEAR = -122, END = 128, DEEP = -32, ROOF = 24, BACK = 96, JAMB = 7.5;
const MID = (NEAR + END) / 2, LONG = END - NEAR, CX = (BACK + 6) / 2, CW = BACK - 4;
export const OPEN = { len: 2 * HALF, sides: 'right', lo: LO, hi: HI, glass: false, frame: false };

const STEEL = 0x7f8a90, DARK = 0x2c3236, PALE = 0xc9c6bb, RAIL = 0xe0a020, WARM = 0xffc27a, TEAL = 0x35d8e8, COLD = 0x9fe8ff;

export const prep = (K, a) => room(K, a, {
  slope: 0, amb: [[.05, .06, .075], [.028, .034, .05]], haze: [.006, .01, .015], thick: .0052,
  lights: [
    { at: [26, -5, 0], c: [1.5, .4, 1.3], r: 10 }, { at: [14, 3, -64], c: [1.7, .95, .42], r: 13 }, { at: [48, -6, 0], c: [.22, .85, 1], r: 10, every: 35 }, { at: [30, 20, 12], c: [.95, 1, 1.05], r: 10, every: 24 },
    { at: [52, 0, END - 10], c: [2.6, 1.3, .5], r: 19 }, { at: [40, 0, 104], c: [.4, 1.5, 1.9], r: 11 }, { at: [11, 1.5, 0], c: [1.25, .9, .55], r: 6, every: 12 }, { at: [34, -28, 10], c: [1.1, .6, .22], r: 11, every: 42 },
  ],
});

export default async function build(K, a, R = prep(K, a)) {
  R.open(K);
  const { S } = R, { rnd, HUE } = K, p3 = (x, y, z) => new V(x, y, z), people = [], fans = [], drones = [], belt = [];
  const rail = (from, to, o = {}, gap = 2.2, last = true) => {
    const d = to.clone().sub(from), L = d.length(), n = max(1, Math.round(L / gap)), look = { color: RAIL, gloss: .4, seg: 5, ...o };
    for (const h of [.55, 1.05]) S.bar(from.clone().add(p3(0, h, 0)), to.clone().add(p3(0, h, 0)), .035, look);
    for (let i = 0; i < (last ? n + 1 : n); i++) { const q = from.clone().addScaledVector(d, i / n); S.bar(q, q.clone().add(p3(0, 1.05, 0)), .03, { ...look, seg: 4 }); }
  };

  // A box laid along the track in pieces under 13 m, so done() need not cut it to follow the bend.

  const long = (x, y, z, w, h, d, o) => S.add(new THREE.BoxGeometry(w, h, d, 1, 1, Math.ceil(d / 13)), { ...o, at: [x, y + h / 2, z] });

  const worker = (p, q, o = {}) => people.push([p, q, { speed: o.speed ?? 0, color: o.color ?? [0xe8622a, 0x2f6fa8, 0xd8a820, 0xcfd6d8][floor(rnd() * 4)], d: [rnd(), rnd(), o.arm ?? 0, o.act ?? 1] }]);

  // The shell: floor, roof with beams, end walls, and the back wall with seven stacked galleries.

  long(CX, DEEP - 1, MID, CW, 1, LONG + 4, { color: 0x565a5c, kind: 8, gloss: .5 }); long(CX, ROOF, MID, CW, 1, LONG + 4, { color: 0x3c4246, kind: 8 });
  for (let z = NEAR + 6; z < END; z += 12) { S.box(CX, ROOF - 1.5, z, CW, 1.5, .8, { color: 0x4c5458, kind: 2 }); if (floor((z - NEAR) / 12) % 2) for (const x of [18, 34, 80]) { S.box(x, ROOF - 2, z, 5, .35, .9, { color: 0xeaf4ff, glow: 2.4 }); R.plume(x, 2, z, 9, ROOF - 4, 0xbcd8ff, 0, .05); } }
  S.box((JAMB + BACK + 1) / 2, DEEP - .5, NEAR, BACK + 1 - JAMB, ROOF - DEEP + 1, 1, { color: 0x5a6064, kind: 8 });

  // The near wall's bulkhead faces riders who come the other way. Its name is INVENTED.

  const DX = 52, DZ = NEAR + .5;
  S.box(DX, -21, DZ + .4, 30, 27, .8, { color: 0x4a5256, kind: 2, gloss: .4 });
  for (const s of [-1, 1]) S.box(DX + s * 6.6, -20, DZ + 1.1, 13, 24, .5, { color: 0x737b7e, kind: 2, gloss: .5 });
  for (const y of [-19.6, 2.4]) S.box(DX, y, DZ + 1.45, 26.4, 1.2, .1, { color: HUE.hazard, kind: 7 });
  S.box(DX, 6.6, DZ + .9, 22, .35, .3, { color: WARM, glow: 1.6 });
  S.letters('Bulkhead C', { at: p3(DX, 8.4, DZ + .7), yaw: 0, size: 2, color: 0xffe2b0, mode: 'lit', glow: 1.4 });
  for (const s of [-1, 1]) S.beacon(R.on(DX + s * 16, 7, DZ + .6), 0xffa020, { size: .5, mode: 'pulse', rate: .7, phase: s > 0 ? .5 : 0 });
  await K.rest();
  for (let l = 0; l < 7; l++) {
    const y = DEEP + l * 8, tint = [0x5f6468, 0x64605a, 0x566266][l % 3];
    long(BACK + 2, y, MID, 2, 8, LONG + 4, { color: tint, kind: l % 2 ? 2 : 1, win: .7 });
    if (l < 6) {
      long(BACK - .7, y + 7.1, MID, 5, .7, LONG + 4, { color: 0x79807f, kind: 2 }); long(BACK - 3.2, y + 6.95, MID, .25, .16, LONG + 4, { color: l % 2 ? TEAL : WARM, glow: 1.6 });
      for (const h of [8.4, 8.85]) long(BACK - 3.1, y + h, MID, .07, .07, LONG + 4, { color: RAIL });
    }
    for (let z = NEAR + 8, k = 0; z < END - 2; z += 15.5, k++) {
      const w = rnd();
      S.box(BACK - .2, y, z, 3, 7.2, 1.3, { color: 0x4a5256, kind: 2 });
      if (w < .4) S.box(BACK - 1.6, y + 2, z + 6, 1.4, 3.4, 5, { color: [0x8a4a2a, 0x3c6472, 0x6a6a34][floor(w * 7.4)], kind: 2, gloss: .4 }); else if (w < .7) S.box(BACK - 1, y + 3.6, z + 5, .3, 2, 5, { color: [TEAL, WARM, 0x78f0a0][floor(w * 30) % 3], glow: 1, kind: 9, gloss: w });
      if (k % 2 === l % 2) worker([BACK - 1.8, y, z], [BACK - 1.8, y, z + 9], { speed: 1.1 });
    }
    await K.rest();
  }

  // The far wall carries the hall's main fan, 32 m across, in front of a lit duct.

  const FX = 52, FY = -1, FR = 16, f = FR / 13.6, wall = { color: 0x5d6569, kind: 2, gloss: .3 };
  { const sh = new THREE.Shape([[JAMB, DEEP - .5], [BACK + 2, DEEP - .5], [BACK + 2, ROOF + .5], [JAMB, ROOF + .5]].map(q => new THREE.Vector2(...q))); sh.holes.push(new THREE.Path().absarc(FX, FY, FR, 0, TAU, true)); S.add(new THREE.ExtrudeGeometry(sh, { depth: 1.4, bevelEnabled: false, curveSegments: 28 }), { ...wall, at: [0, 0, END - 1] }); }
  const lathe = (pts, o) => S.add(new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r * f, h * f)), 44).rotateX(-PI / 2), o);
  lathe([[13.4, 0], [15.6, 0], [15.6, 1.6], [14.6, 2.6], [13.4, 2.6]], { color: STEEL, kind: 2, gloss: .7, at: [FX, FY, END - .8] });
  lathe([[14.9, 2.4], [15.2, 2.9], [14.5, 2.9]], { color: 0xffa040, glow: 1.6, at: [FX, FY, END - .8] });
  lathe([[13.5, 0], [12.4, -12], [7, -24]], { color: 0x8a6a48, kind: 2, at: [FX, FY, END] });
  S.drum(FX, FY - 7 * f, END + 23 * f, f, f, .1, { color: 0 }).add(new THREE.CircleGeometry(12 * f, 32).rotateY(PI), { color: 0xffa050, glow: 1.15, at: [FX, FY, END + 20 * f] });
  for (let i = 0; i < 3; i++) { const b = i / 3 * PI + .3; S.beam(p3(FX + cos(b) * FR, FY + sin(b) * FR, END - 2.4), p3(FX - cos(b) * FR, FY - sin(b) * FR, END - 2.4), .5 * f, .7 * f, { color: DARK, gloss: .5 }); }
  for (const r of [4, 7, 10]) S.add(new THREE.TorusGeometry(r * f, .12 * f, 5, 44), { color: DARK, at: [FX, FY, END - 2.6] });
  R.air([FX, FY, END - 7], [22 * f, 0, 0], [0, 22 * f, 0], 0xffa050, 3, .3);
  S.letters('Harriman service', { at: p3(24, 13.6, END - 1.1), yaw: PI, size: 2.2, color: 0xffe2b0, mode: 'lit', glow: 1.5 });
  S.letters('Air and water 3', { at: p3(24, 10.2, END - 1.1), yaw: PI, size: 1.5, color: 0x6fe8ff, mode: 'lit', glow: 1.4 });
  for (let i = 0; i < 9; i++) S.box(12 + i * 2.6, -8 - (i % 3) * 2.2, END - 1.6, 1.8, 7 + (i % 3) * 2.2, 1.4, { color: [0x9a5a30, 0x3a6a7a, 0x7a7d78][i % 3], kind: 2, gloss: .5 });
  for (let i = 0; i < 4; i++) S.box(13 + i * 5.2, 1, END - 1.7, 3.6, 2.6, .4, { color: [TEAL, 0x7af0a0, WARM, 0xff7a5a][i], glow: 1.3, kind: 9, gloss: i * .21 });
  await K.rest();

  // Seven water tanks, 50 m tall, glazed between their hoops, with ring walks and ladders. Their axes stand over
  // 50 m back from the window, so they pass slowly at speed.

  const TX = 60, TR = 8.5, RING = [-16, -4.5, 7.6];
  for (let i = 0; i < 7; i++) {
    const z = -105 + i * 35, top = 6 + [3, -5, 5, 0, -9, 3, -2][i], c = [0x18b8d8, 0x20c8c0, 0x2890e8][i % 3];
    S.drum(TX, DEEP, z, TR + 1.2, TR + .6, 5, { seg: 28, color: STEEL, kind: 2, gloss: .7 }).drum(TX, DEEP + 5, z, TR, TR, 40, { seg: 32, open: true, color: c, glow: 1.05, win: top, kind: 3 });
    S.drum(TX, 13, z, TR + .3, TR + .3, 2.4, { seg: 28, color: STEEL, kind: 2, gloss: .7 }).drum(TX, 15.4, z, TR + .3, 3, 3, { seg: 28, color: 0x9aa4a8, kind: 14, gloss: .7 }).drum(TX, 18.4, z, 1.3, 1.3, 4, { seg: 12, color: 0x9a5a30, gloss: .6 });
    for (let h = DEEP + 9; h < 12; h += 4.6) S.drum(TX, h, z, TR + .18, TR + .18, .4, { seg: 28, open: true, color: 0x59646a, gloss: .7 });
    for (let k = 0; k < 8; k++) { const b = k / 8 * TAU + .2; S.box(TX + cos(b) * (TR + .25), DEEP + 5, z + sin(b) * (TR + .25), .35, 40, .35, { color: 0x59646a, yaw: b, gloss: .6 }); }
    for (const h of RING) {
      const r = TR + 2.3; S.add(new THREE.RingGeometry(TR + .3, r, 28).rotateX(-PI / 2), { color: 0x8a9296, kind: 5, at: [TX, h, z] }).drum(TX, h - .35, z, r, r, .3, { seg: 28, open: true, color: RAIL, gloss: .4 });
      for (const q of [.55, 1.05]) S.add(new THREE.TorusGeometry(r - .1, .035, 4, 28).rotateX(PI / 2), { color: RAIL, at: [TX, h + q, z] });
      for (let k = 0; k < 14; k++) { const b = k / 14 * TAU; S.bar(p3(TX + cos(b) * (r - .1), h, z + sin(b) * (r - .1)), p3(TX + cos(b) * (r - .1), h + 1.05, z + sin(b) * (r - .1)), .03, { color: RAIL, seg: 4 }); }
      const b = PI + (rnd() - .5) * 1.6, w = r - 1; worker([TX + cos(b) * w, h, z + sin(b) * w], [TX + cos(b + .5) * w, h, z + sin(b + .5) * w], { speed: rnd() < .6 ? .8 : 0 });
    }
    for (const s of [-.25, .25]) S.bar(p3(TX - TR - .5, DEEP, z + 3 + s), p3(TX - TR - .5, 14, z + 3 + s), .05, { color: RAIL, seg: 4 });
    for (let h = DEEP; h < 14; h += .6) S.bar(p3(TX - TR - .5, h, z + 2.75), p3(TX - TR - .5, h, z + 3.25), .03, { color: RAIL, seg: 3 });
    S.letters(`W${i + 1}`, { at: p3(TX - TR - .55, 14.2, z), yaw: PI / 2, size: 2, color: 0xffffff, mode: 'lit', glow: 1 });

    // The tank's outflow crosses under the roof to the pipes over the window. W1 and W2 step aside for a pipe
    // hanger and a scrubber exhaust column.

    const py = 21, pz = z + [-2.5, -4.5, 0, 0, 0, 0, 0][i], down = 12.9 + R.dy(pz);
    S.bar(p3(TX - 1, py, pz), p3(13, py, pz), .42, { color: 0x2f7fb0, gloss: .7, seg: 10 });
    if (abs(py - down) > .6) S.bar(p3(13, py, pz), p3(13, down, pz), .42, { color: 0x2f7fb0, gloss: .7, seg: 10 });
    if (i % 2) R.plume(TX - 6, 14, z + 4, 4, 9, 0xbfdce8, 1, .35);
    await K.rest();
  }

  // Air scrubbers: twelve fans in a saw-tooth bank, turned to face the rider who comes in, with lit filters behind.

  const TURN = .62, ca = cos(TURN), sa = sin(TURN), SX = 22, SZ = -86;
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 3; j++) {
      const z = SZ + i * 14, y = -9.5 + j * 9.6, x = SX + (j % 2) * .8, q = (f, s, h) => p3(x - f * ca - s * sa, y + h, z - f * sa + s * ca), r = 4;
      const cyl = (f0, f1, r0, r1, o) => S.bar(q(f0, 0, 0), q(f1, 0, 0), r0, { r1, seg: 28, open: true, ...o });
      cyl(-6, 0, r + .5, r + .5, { color: [0x8d9a9c, 0xa08a6a, 0x7d8d94][(i + j) % 3], kind: 2, gloss: .6 }); cyl(0, .9, r + .5, r + 1, { color: STEEL, gloss: .8 }); cyl(.9, 1.1, r + 1, r + .2, { color: j === 1 ? RAIL : 0x9aa6aa, gloss: .8 }); cyl(-3.4, .9, r + .1, r + .1, { color: 0x5a4a38, kind: 2 });
      S.bar(q(-3.6, 0, 0), q(-3.4, 0, 0), r, { seg: 24, color: 0xff8a30, glow: .3, open: false, kind: 0 });
      for (const s of [-2.4, -.8, .8, 2.4]) S.beam(q(-3.2, s, -3.2), q(-3.2, s, 3.2), .3, .3, { color: 0x2a2018 });
      for (const rr of [1.4, 2.7]) for (let k = 0; k < 20; k++) { const b = k / 20 * TAU, d = (k + 1) / 20 * TAU; S.bar(q(.8, cos(b) * rr, sin(b) * rr), q(.8, cos(d) * rr, sin(d) * rr), .05, { color: DARK, seg: 4 }); }
      for (let k = 0; k < 4; k++) { const b = k / 4 * PI; S.bar(q(.75, cos(b) * r, sin(b) * r), q(.75, -cos(b) * r, -sin(b) * r), .07, { color: DARK, seg: 4 }); }
      S.bar(q(-6, 0, 0), q(-9, 0, 0), r + .2, { r1: 2.2, seg: 20, color: STEEL, kind: 2, gloss: .6 }); S.bar(q(-8.6, 0, 0), p3(SX + 11, y + 2, z + 1), 1.9, { seg: 14, color: 0x6c7a80, kind: 2, gloss: .6 });
      S.box(x + 2, y - 5.4, z, 9, .7, 12.4, { color: 0x4f585c, kind: 2 }).box(x - 4.4, y - 5.2, z, .1, .3, 12, { color: HUE.hazard, kind: 7 });
      const o = q(-1.6, 0, 0); fans.push([[o.x, o.y, o.z], [-TURN, 0, 0], { speed: (3.2 + rnd() * 2.6) * (j % 2 ? -1 : 1), mode: 2, color: (i * 3 + j) % 7 === 3 ? 0xd86a3a : 0xc8d2d4 }]);
      const l = q(1, r + .4, r - .6); S.beacon(R.on(l.x, l.y, l.z), rnd() < .2 ? 0xff5030 : 0x40ff90, { size: .3, mode: 'pulse', rate: .5, phase: rnd() });
      if (j === 2) S.letters(`S${i + 1}`, { at: p3(x - 4.6, y - 5.05, z), yaw: PI / 2, size: 1, color: WARM, mode: 'lit', glow: 1.2 });
    }
    S.bar(p3(SX + 11, DEEP, SZ + 1 + i * 14), p3(SX + 11, ROOF, SZ + 1 + i * 14), 2.3, { seg: 16, color: 0x78858a, kind: 2, gloss: .6 });
    await K.rest();
  }

  // Grow racks: three rows that step up from the window, plants under rose-white bars.

  const crops = [0x4ad84a, 0x7ae040, 0x2fb860, 0x9ad848, 0xc04a78];
  const G0 = -24, G1 = 24, GM = (G0 + G1) / 2, GL = G1 - G0;
  for (const [r, x, tiers] of [[0, 19, 7], [1, 24, 8], [2, 29, 9]]) {
    for (let z = G0; z <= G1; z += 8) for (const s of [-1.3, 1.3]) S.box(x + s, -24.2, z, .18, tiers * 3.1 + .6, .18, { color: 0xb8c0c4, gloss: .5 });
    for (let l = 0; l < tiers; l++) {
      const y = -23.8 + l * 3.1; long(x, y, GM, 2.7, .28, GL + .4, { color: 0xd8dcda, gloss: .4 }); long(x - 1.36, y + .05, GM, .06, .12, GL, { color: 0x58e8ff, glow: .7 });
      for (const s of [-.65, .65]) long(x + s, y + 2.72, GM, .12, .1, GL - .4, { color: 0xffb0ee, glow: 1.5 });
      long(x, y + 2.85, GM, 2.2, .1, GL, { color: 0x8a9094 });

      // Only the top tiers show from the window, so only they get the rounder plants.

      for (let z = G0 + .8; z < G1; z += r ? 1.3 : .95) { const c = crops[(floor(z / 8) + l * 2 + r) % 5], w = .6 + rnd() * .4, h = floor(z / 8) % 3 === 1 ? .85 + rnd() * .35 : .35 + rnd() * .35; S.add(ico(1, l < tiers - 3 ? 0 : 1).scale(1.05 * w, h, .7 * w).rotateY(rnd() * 3), { color: c, glow: .5, win: rnd(), kind: 4, at: [x + (rnd() - .5) * .5, y + .3 + h * .6, z] }); if (!r && rnd() < .3) S.add(ico(.17, 0), { color: rnd() < .5 ? 0xff3020 : 0xffb020, glow: .35, at: [x - .9, y + .7 + rnd() * .5, z + .4] }); }
      await K.rest();
    }
  }
  for (const x of [21.5, 26.5]) { const y = x > 24 ? -8.2 : -11.5; long(x, y, GM, 2, .12, GL + 2, { color: 0x8a9296, kind: 5 }); for (let i = 0; i < 2; i++) worker([x, y + .1, G0 + 2 + i * 22], [x, y + .1, G0 + 22 + i * 22], { speed: .8, act: 0, color: 0xe8f0ea }); R.air([x, -10, GM], [0, 0, GL / 2 + 4], [0, 12, 0], 0xff70d8, 3, .1); }
  R.plume(16.4, -12, 0, 4, 6, 0xffb0f0, 1, .2);
  S.letters('Grow 12', { at: p3(24, 5.2, G0 - 1.15), yaw: PI, size: 1.6, color: 0xffa8f0, mode: 'lit', glow: 1.5 }); S.box(24, 3.9, G0 - 1, 9.4, 2.6, .3, { color: 0x2a2030 }).bar(p3(20, 6.5, G0 - 1), p3(20, ROOF, G0 - 1), .06, { color: DARK }).bar(p3(28, 6.5, G0 - 1), p3(28, ROOF, G0 - 1), .06, { color: DARK });

  // Pipes along the window's upper edge and under the walk: water, oxygen with frost, coolant. They rise and fall with
  // the tube, so they stay above the opening along its whole length.

  const pipe = (x, y, r, o, step = 8) => {
    for (let z = NEAR; z < END; z += 12.5) S.bar(p3(x, y + R.dy(z), z), p3(x, y + R.dy(z + 12.5), z + 12.5), r, { seg: 12, open: true, gloss: .8, ...o });
    for (let z = NEAR + rnd() * step; z < END; z += step) { const h = y + R.dy(z); S.bar(p3(x, h, z), p3(x, h, z + .3), r * 1.28, { seg: 12, open: false, color: STEEL, gloss: .8 }); if (rnd() < .22) { S.bar(p3(x, h, z + 2), p3(x - r - .6, h, z + 2), .1, { color: STEEL }); S.add(new THREE.TorusGeometry(.5, .07, 5, 14).rotateY(PI / 2), { color: 0xd8342a, gloss: .6, at: [x - r - .6, h, z + 2] }); } }
  };
  pipe(12, 10.7, .7, { color: 0x2f8fd0 }); pipe(13.8, 11.5, .5, { color: 0x38b070 }); pipe(15.2, 10.5, .8, { color: 0xdfe6e8, kind: 14 }); pipe(12.7, 12.9, .4, { color: 0xe0a828 }); pipe(13, -6.8, .9, { color: 0xb05a2a, kind: 2 }, 11); pipe(14.6, -7.4, .55, { color: 0x2f8fd0 });
  for (let z = NEAR + 4; z < END; z += 13) { const d = R.dy(z); S.box(13.6, 9.2 + d, z, 4.6, .25, .4, { color: DARK }).box(13.6, 9.2 + d, z, .25, ROOF + .3 - 9.2 - d, .3, { color: DARK }); if (abs(z) < 100) R.plume(15.2, 5.7 + d, z + 5, 4.6, 5.4, 0xa8cfe8, 4, .13); }
  await K.rest();

  // A walk outside the glass, which keeps to the tube's slope, with a crew at work. Its rail posts stand 6 m apart,
  // so they do not flicker past the window at speed.

  const W = -2.75, wy = z => W + R.dy(z), step = 6;
  for (let z = NEAR + 2, k = 0; z < END - 2; z += step, k++) {
    const p = (x, d = 0) => p3(x, wy(z) + d, z), q = (x, d = 0) => p3(x, wy(z + step) + d, z + step);
    S.beam(p(10.3), q(10.3), 2, .1, { color: 0x9aa2a4, kind: 5 }); for (const x of [9.3, 11.3]) S.beam(p(x, -.1), q(x, -.1), .12, .34, { color: x > 10 ? HUE.hazard : STEEL, kind: x > 10 ? 7 : 2 }); rail(p(11.25), q(11.25), {}, step, false);
    S.box(10.3, wy(z) - 1.4, z, 2.6, 1.2, .2, { color: DARK }); S.bar(p(11.2, -.5), p3(14.4, wy(z) - 4.6, z), .12, { color: DARK });
    if (k % 2 === 0) { S.bar(p(11.3, 1), p(11.3, 3.3), .05, { color: DARK }).box(11, wy(z) + 3.3, z, .7, .12, .4, { color: 0xffe0a8, glow: 3.2 }); R.air([11, wy(z) + 2.2, z], [1.6, 0, 0], [0, 1.2, 0], WARM, 0, .16); }
    if (k % 12 === 11) await K.rest();
  }
  for (const [z, l, speed, arm] of [[-69, 21, 1.2, 0], [-33, 0, 0, 1], [-30.6, 0, 0, 0], [3, 27, 1.3, 0], [39, 0, 0, 1], [50, 18, 1.1, 0], [87, 0, 0, 0]]) worker([10.4, wy(z) + .05, z], [10.4 + (l ? 0 : z < -30 ? .02 : -.05), wy(z + l) + .05, z + (l || (z === -30.6 ? -.05 : .05))], { speed, arm });
  for (const [z, c] of [[-31.8, 0xe06a34], [41.4, 0x3a7a9a]]) { S.box(10.9, wy(z), z, .7, .9, 1.3, { color: c, kind: 2, gloss: .5 }).box(10.9, wy(z) + .95, z, .1, .6, .9, { color: 0x7af0ff, glow: 1.6, kind: 9, gloss: .4 }); }
  for (const z of [-33, 72]) { const y = wy(z), x1 = TX - TR - .3, cx = (11.4 + x1) / 2; S.box(cx, y - .1, z, x1 - 11.4, .14, 2, { color: 0x9aa2a4, kind: 5 }).box(cx, y - .6, z, x1 - 11.4, .5, .16, { color: STEEL, kind: 2 }); rail(p3(11.4, y, z - 1), p3(x1, y, z - 1)); rail(p3(11.4, y, z + 1), p3(x1, y, z + 1)); worker([13, y + .05, z], [x1 - 2, y + .05, z], { speed: 1.4 }); }

  // Low gravity: one of the crew crosses from walk to tank in a single leap.

  worker([11.6, wy(30) + .1, 30], [50.7, RING[2] + .1, 32.1], { speed: 5, act: 3, color: 0xff5a20 });
  await K.rest();

  // The crane: a block of polar ice rides from the scrubbers to the melt basin. Pillars carry its far rail.

  const IX = 41, IY = 12, BZ = 104, BY = -4;
  for (const x of [IX - 5, IX + 4]) long(x, IY + 6.2, MID, .6, .9, LONG - 3, { color: RAIL, gloss: .4, kind: 2 });
  for (let z = NEAR + 12; z < END; z += 24) if (abs(z - BZ) > 10) S.box(IX + 4.9, DEEP, z, 1.2, ROOF - DEEP + .5, 1.2, { color: 0x5a6468, kind: 2, gloss: .4 });
  await R.movers(S => {
    S.box(-.5, 5.4, 0, 9, 1, 2.2, { color: RAIL, kind: 7 }).box(-.5, 6.4, 0, 3, 1.3, 2.6, { color: 0x5c666a, kind: 2 }).box(-4, 3.4, 1.8, 2, 2, 2, { color: PALE, kind: 1, win: 1.4 }).box(-.5, 5.1, 1.2, 8.6, .16, .16, { color: 0xffb040, glow: 2.4 });
    for (const [x, z] of [[-1.2, -1], [1.2, -1], [-1.2, 1], [1.2, 1]]) S.bar(p3(x * .4, 5.4, z * .4), p3(x * 1.7, 2.9, z * 1.7), .07, { color: DARK });
    for (const s of [-1, 1]) for (const z of [-1.2, 1.2]) { S.beam(p3(s * 2.1, 3, z), p3(s * 3, .6, z), .35, .3, { color: DARK, gloss: .7 }); S.beam(p3(s * 3, .6, z), p3(s * 2.2, -1.6, z), .3, .3, { color: DARK, gloss: .7 }); }
    S.box(0, 2.7, 0, 4.6, .5, 3.6, { color: DARK, gloss: .6 });
    const g = new THREE.IcosahedronGeometry(1, 2), v = g.attributes.position; for (let i = 0; i < v.count; i++) { const q = [v.getX(i), v.getY(i), v.getZ(i)].map(n => Math.sign(n) * min(abs(n) * 1.5, .86 + .12 * sin(n * 9))); v.setXYZ(i, q[0] * 2.7, q[1] * 2.5, q[2] * 3.2); } g.deleteAttribute('normal'); g.computeVertexNormals();
    S.add(g, { color: 0x58c8f0, glow: 1, kind: 11, at: [0, .2, 0] });
  }, [[[IX, IY, -82], [IX, IY, 100], { speed: 4.2, phase: .16, mode: 1, d: [0, 0, 1, 0] }]]);
  S.drum(IX - 1, DEEP, BZ, 7, 7.6, BY - DEEP, { seg: 28, color: 0x6c7a80, kind: 14, gloss: .7 }).add(new THREE.TorusGeometry(7.5, .45, 8, 36).rotateX(PI / 2), { color: HUE.hazard, kind: 7, at: [IX - 1, BY, BZ] }).add(new THREE.CircleGeometry(7.2, 32).rotateX(-PI / 2), { color: 0x58d8ff, glow: 1.2, kind: 11, at: [IX - 1, BY - .6, BZ] });
  for (let i = 0; i < 6; i++) { const b = i * 1.7, r = 2 + i % 3 * 1.6; S.add(ico(1.1 + i % 2 * .5, 0), { color: 0x9aeaff, glow: .9, kind: 11, at: [IX - 1 + cos(b) * r, BY - .4, BZ + sin(b) * r] }); }
  for (let i = 0; i < 4; i++) R.plume(IX - 4 + i * 2.2, BY - .6, BZ - 3 + (i % 2) * 5, 8, 13, COLD, 1, .5);
  R.air([IX - 1, BY + 4, BZ], [15, 0, 0], [0, 11, 0], 0x40c8ff, 3, .35);

  // Below: ducts, pumps and stores on the floor, lit by sodium lamps.

  for (let i = 0; i < 34; i++) { const x = 14 + rnd() * 26, z = NEAR + 6 + rnd() * 240; if (x > 28 && z > 94) continue; const s = 1.5 + rnd() * 3; if (i % 3) S.box(x, DEEP, z, s * 1.4, s, s * 2, { color: [0x8a5a34, 0x3f5a70, 0x7a3428, 0x54605a][i % 4], kind: 2, gloss: .4 }); else S.drum(x, DEEP, z, s, s, 4 + rnd() * 5, { seg: 16, color: 0x9aa4a6, kind: 14, gloss: .6 }); }
  for (let z = NEAR + 8; z < END - 4; z += 21) { S.box(34, DEEP + 5, z, 1.4, .3, .8, { color: 0xffb050, glow: 3 }).bar(p3(34, DEEP, z), p3(34, DEEP + 5, z), .12, { color: DARK }); }
  for (let i = 0; i < 26; i++) { const x = 36 + i % 2; belt.push([[x, DEEP + 1.6, NEAR + 2], [x, DEEP + 1.6, 96], { speed: 3, phase: i / 26, mode: 3, color: [0xd8b080, 0x7a98a8, 0xb86a50][i % 3], d: [rnd() * .3, 0, .8 + rnd() * .5, 0] }]); }
  long(36.5, DEEP + 1.1, (NEAR + 98) / 2, 3.4, .4, 96 - NEAR, { color: 0x24282a, kind: 5 });
  await K.rest();

  // The window: a deep steel frame along the bore with slim posts, a lit reveal and hazard marks. The lintel reaches
  // in to where the bore is cut.

  const SEG = 2 * HALF / 28;
  for (let i = 0; i < 28; i++) {
    const z = -HALF + i * SEG, y0 = R.dy(z), y1 = R.dy(z + SEG), l = (x, y, w, h, o) => S.beam(p3(x, y0 + y, z), p3(x, y1 + y, z + SEG), w, h, o);
    l(6.6, LO - .25, 1.6, .5, { color: STEEL, kind: 2, gloss: .6 }); l(5, HI + .25, 5.4, .6, { color: 0x5c666a, kind: 2, gloss: .4 }); l(7.3, LO + .1, .22, .22, { color: 0x1c5a68, glow: .55 }); l(6.9, HI - .12, .3, .1, { color: 0xffc890, glow: .75 });
    S.beam(p3(7.2, y0 + LO, z), p3(6.7, y0 + HI, z), .16, .3, { color: DARK, gloss: .7 });
    R.air([7, (y0 + y1) / 2 + (LO + HI) / 2, z + SEG / 2], [0, (y1 - y0) / 2, SEG / 2 - .05], [0, (HI - LO) / 2, 0], 0x9fd0e8, 2, .02);
  }

  // Each end closes the bore's cut from just outside the tube's wall out to the frame, with hazard marks toward the
  // window.

  const jamb = new THREE.Shape([new THREE.Vector2(JAMB, LO - .5), new THREE.Vector2(JAMB, HI + .6)]), t0 = Math.asin((HI + .6) / 6.5), t1 = Math.asin((LO - .5) / 6.5);
  for (let k = 0; k <= 10; k++) { const t = t0 + (t1 - t0) * k / 10; jamb.lineTo(6.5 * cos(t), 6.5 * sin(t)); }
  for (const z of [-HALF, HALF]) { const y = R.dy(z); S.add(new THREE.ExtrudeGeometry(jamb, { depth: .8, bevelEnabled: false }), { color: 0x5c666a, kind: 2, gloss: .5, at: [0, y, z - .4] }).box(6.85, y + LO, z - Math.sign(z) * .5, 1.1, HI - LO, .1, { color: HUE.hazard, kind: 7 }); }

  // Drones with a work lamp, and the fans' blades.

  for (let i = 0; i < 9; i++) { const x = 14 + rnd() * 24, y = -4 + rnd() * 14, z = -84 + i * 21; drones.push([[x, y, z], [x + (rnd() - .5) * 7, y + (rnd() - .5) * 7, z + 12 + rnd() * 8], { speed: 1.6 + rnd() * 2, mode: 1, d: [rnd() * 6, .35, 1.1, 0], color: [0xffffff, 0xffc060, 0xffffff][i % 3] }]); }
  await R.movers(S => {
    S.add(ico(.42, 1).scale(1.2, .6, 1), { color: 0xc8ccc8, gloss: .7 }).box(0, -.12, .4, .34, .16, .1, { color: 0x7af0ff, glow: 3 }).box(0, .24, 0, .12, .1, .12, { color: 0xff4030, glow: 4 });
    for (const [x, z] of [[-.75, -.6], [.75, -.6], [-.75, .6], [.75, .6]]) { S.bar(p3(0, .05, 0), p3(x, .12, z), .045, { color: DARK, seg: 4 }); S.add(new THREE.TorusGeometry(.34, .05, 4, 14).rotateX(PI / 2), { color: 0xe06a34, at: [x, .14, z] }); S.drum(x, .12, z, .3, .3, .02, { seg: 10, color: 0x8a9aa0, glow: .12 }); }
    S.bar(p3(-.2, -.2, .1), p3(-.35, -.75, .3), .035, { color: STEEL, seg: 4 }).bar(p3(.2, -.2, .1), p3(.35, -.7, .35), .035, { color: STEEL, seg: 4 });
  }, drones);
  await R.movers(S => {
    for (let k = 0; k < 7; k++) { const g = new THREE.BoxGeometry(.1, 3, 1.35, 1, 4, 1), v = g.attributes.position; for (let i = 0; i < v.count; i++) { const h = v.getY(i) / 3 + .5, tw = 1.05 - .6 * h, z = v.getZ(i) * (.7 + .5 * h), x = v.getX(i); v.setXYZ(i, x * cos(tw) + z * sin(tw), h * 3.05 + .75, z * cos(tw) - x * sin(tw)); } g.computeVertexNormals(); S.add(g.rotateX(k / 7 * TAU), { color: 0xffffff, gloss: .9 }); }
    S.bar(p3(-.8, 0, 0), p3(.5, 0, 0), .95, { seg: 16, color: 0xd8b060, gloss: .9, open: false });
  }, [...fans, [[FX, FY, END + 2], [PI / 2, 0, 0], { speed: .85, mode: 2, color: 0x6a5a48, d: [0, 0, 3.4 * f, 0] }]]);
  await R.movers(S => S.box(0, 0, 0, 1, .9, 1.4, { color: 0xffffff, kind: 2 }).box(0, .9, 0, .9, .1, 1.3, { color: 0x555555 }), belt);
  await R.movers(person, people);
  return R.done();
}
