// Angel Arena, Heinlein's low-gravity sports venue. A clear dome covers a sunk seating bowl, and two steel wings rise
// beside it. The wings, the g-ball court, the scoreboard and the score are INVENTED. The helpers at the top also
// serve the landmarks that import them.

import { SITES } from '../layout.js';
import { atOnce, paced } from '../kit.js';
import { embers } from './melange.js';
import { ico } from '../solid.js';

export const site = { ...SITES.arena, accent: 0xffc23a };

// ---------- shared helpers ----------

// A standing figure s times 2 m high, its front toward yaw. arms 0 hang, 1 reach forward.

export function figure(S, K, x, y, z, yaw = 0, { s = 1, color = 0xe9ecf2, trim = K.HUE.violet, glow = 0, arms = 0 } = {}) {
  const f = [-Math.sin(yaw), Math.cos(yaw)], r = [Math.cos(yaw), Math.sin(yaw)], put = (fw, sd, h, w, t, d, o) => S.box(x + (f[0] * fw + r[0] * sd) * s, y + h * s, z + (f[1] * fw + r[1] * sd) * s, w * s, t * s, d * s, { color, gloss: .4, glow, yaw, ...o });

  // Display figures, larger than life, get rounded limbs. The rest are blocks a few pixels high.

  if (s >= 2) {
    const { V, THREE } = K, q = (fw, sd, h) => new V(x + (f[0] * fw + r[0] * sd) * s, y + h * s, z + (f[1] * fw + r[1] * sd) * s), look = { color, gloss: .5, glow, seg: 8, open: false }, limb = (a, b, r0, r1) => S.bar(q(...a), q(...b), r0 * s, { ...look, r1: r1 * s }), ball = (c, w, k = 1) => S.add(new THREE.SphereGeometry(w * s, 10, 7).scale(1, k, 1), { ...look, at: q(...c) });
    for (const k of [-1, 1]) {
      limb([.03, k * .13, 0], [0, k * .12, .5], .055, .08); limb([0, k * .12, .5], [0, k * .1, .98], .075, .11);
      const e = [arms ? .12 : -.03, k * .34, 1.16], h = arms ? [.45, k * .22, 1.3] : [.05, k * .36, .84];
      ball([0, k * .25, 1.47], .085); limb([0, k * .25, 1.47], e, .06, .05); limb(e, h, .05, .04); ball(h, .055);
    }
    limb([0, 0, .95], [0, 0, 1.15], .16, .12); limb([0, 0, 1.15], [0, 0, 1.46], .12, .22); limb([0, 0, 1.46], [0, 0, 1.54], .22, .07); limb([0, 0, 1.5], [0, 0, 1.68], .05, .05);
    ball([.02, 0, 1.79], .125, 1.25);
    put(.135, 0, 1.79, .17, .035, .04, { color: trim, glow: 2.2 }); put(.19, 0, 1.36, .09, .09, .05, { color: trim, glow: 2 });
    return;
  }
  for (const k of [-1, 1]) { put(0, k * .15, 0, .2, .92, .24); if (arms) put(.3, k * .36, 1.2, .14, .16, .72); else put(0, k * .36, .75, .14, .72, .18); }
  put(0, 0, .9, .52, .68, .3);
  put(.02, 0, 1.64, .26, .34, .28);
  put(.17, 0, 1.76, .22, .08, .05, { color: trim, glow: 2 });
  put(.17, 0, 1.25, .1, .22, .04, { color: trim, glow: 1.6 });
}

// A parked hopper: a cabin on four legs with tanks and an engine bell. s 1 is 11 m long. INVENTED.

export function hopper(S, K, x, y, z, yaw = 0, { s = 1, color = 0xe6e2d8, trim = K.HUE.amber } = {}) {
  const { V, HUE } = K, f = new V(-Math.sin(yaw), 0, Math.cos(yaw)), r = new V(Math.cos(yaw), 0, Math.sin(yaw)), q = (a, b, c) => new V(x, y, z).addScaledVector(f, a * s).addScaledVector(r, b * s).add(new V(0, c * s, 0));
  S.bar(q(-3.4, 0, 3.6), q(2.4, 0, 3.6), 1.7 * s, { color, gloss: .5, seg: 14, open: false, kind: 2 });
  S.bar(q(2.4, 0, 3.6), q(5, 0, 3.1), 1.7 * s, { r1: .5 * s, color, gloss: .5, seg: 14, open: false });
  S.beam(q(2.9, 0, 4.75), q(4.3, 0, 4.05), 1.5 * s, .5 * s, { color: 0xbfe4ff, glow: 1.3 });
  for (const k of [-1, 1]) {
    S.bar(q(-3.2, k * 2.3, 3), q(.8, k * 2.3, 3), .85 * s, { color: HUE.foil, gloss: .7, seg: 10, open: false });
    S.beam(q(-3, k * 1.74, 3.9), q(2.2, k * 1.74, 3.9), .12 * s, .3 * s, { color: trim, glow: 1.8 });
    for (const e of [-3.4, 2.2]) { S.bar(q(e * .7, k * 1.2, 2.6), q(e, k * 3.4, .15), .16 * s, { color: HUE.iron }); S.box(q(e, k * 3.4, 0).x, y, q(e, k * 3.4, 0).z, .9 * s, .2 * s, .9 * s, { color: HUE.iron }); }
  }
  S.bar(q(-3.4, 0, 3.6), q(-4.7, 0, 3.6), .6 * s, { r1: 1.2 * s, color: HUE.basalt, gloss: .6, seg: 12 });
}

// Glowing ribbons behind n moving points. put(i, path, width) redraws ribbon i; path(k) returns its point k steps back.

export function trails(K, colors, steps = 14) {
  const { THREE, V } = K, n = colors.length, pos = new Float32Array(n * steps * 6), col = new Float32Array(n * steps * 6), idx = [], c = new THREE.Color();
  colors.forEach((hex, i) => {
    c.set(hex);
    for (let j = 0; j < steps; j++) {
      const f = (1 - j / (steps - 1)) ** 1.6, b = (i * steps + j) * 2;
      for (const k of [0, 1]) col.set([c.r * f, c.g * f, c.b * f], (b + k) * 3);
      if (j < steps - 1) idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
    }
  });
  const g = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(pos, 3);
  g.setAttribute('position', at); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));
  mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.userData.noShadow = true;
  K.group.add(mesh);
  const p = new V(), q = new V(), d = new V(), e = new V();
  return {
    mesh,
    put(i, path, cam, width) {
      for (let j = 0; j < steps; j++) {
        path(j, p); path(j + 1, q);
        d.subVectors(p, q); e.subVectors(cam.position, p).cross(d);
        if (e.lengthSq() < 1e-6) e.set(0, 1, 0); else e.normalize();
        const w = width * (1 - .7 * j / steps), b = (i * steps + j) * 6;
        pos[b] = p.x + e.x * w; pos[b + 1] = p.y + e.y * w; pos[b + 2] = p.z + e.z * w; pos[b + 3] = p.x - e.x * w; pos[b + 4] = p.y - e.y * w; pos[b + 5] = p.z - e.z * w;
      }
      at.needsUpdate = true;
    },
  };
}

// A rover on six wheels with head and tail lamps, its nose toward yaw. s 1 is 7 m long. INVENTED.

export function rover(S, K, x, y, z, yaw = 0, { s = 1, color = 0xd8d4c8, lamp = 0xfff0c8, load = null } = {}) {
  const { V, HUE } = K, q = (a, b, c) => new V(x + (-Math.sin(yaw) * a + Math.cos(yaw) * b) * s, y + c * s, z + (Math.cos(yaw) * a + Math.sin(yaw) * b) * s), box = (a, b, c, w, h, d, o) => { const p = q(a, b, c); S.box(p.x, p.y, p.z, w * s, h * s, d * s, { yaw, ...o }); };
  box(0, 0, .9, 2.6, .6, 6.6, { color: HUE.iron }); box(1.9, 0, 1.5, 2.4, 1.7, 2.4, { color, gloss: .4 }); box(2.6, 0, 2.2, 2.1, .7, 1.3, { color: 0xffe2b0, glow: .9 });
  box(-1.5, 0, 1.5, 2.6, load ? 1.6 : .5, 3.4, { color: load ?? HUE.foil });
  for (const b of [-1, 1]) { for (const a of [-2.3, 0, 2.3]) S.bar(q(a, b * 1.2, .8), q(a, b * 1.8, .8), .8 * s, { color: 0x1c1d20, seg: 8, open: false }); box(3.2, b * .8, 1.6, .5, .4, .2, { color: lamp, glow: 5 }); box(-3.35, b * .9, 1.3, .4, .3, .2, { color: HUE.red, glow: 3 }); }
}

// ---------- parts that move and pulse ----------

// Motion in the vertex shader. aMove is (mode, phase, rate, amount), aTo a pivot or a way. Modes: 1 turns round the
// pivot's vertical axis and bobs by the amount, 2 turns like a clock hand in the plane that faces yaw = amount, 3 runs
// along aTo and back with stops, 4 runs along aTo and starts over, 5 hops, 6 rocks round the pivot in the plane that
// faces yaw = phase, 7 blinks like an eyelid, 8 goes up piece by piece and comes down again, 9 glances along aTo, 10 turns over at the end of
// each period in the plane that faces yaw = amount, 11 shrinks to the pivot over each period (amount 0) or grows (1).

const MOVES = { spin: 1, hand: 2, shuttle: 3, loop: 4, hop: 5, rock: 6, blink: 7, build: 8, glance: 9, flip: 10, drain: 11 };
const MOVE = `
  attribute vec4 aMove; attribute vec3 aTo;
  float mh(float x) { return fract(sin(x * 91.7) * 43758.5); }
  vec3 inPlane(vec3 q, float yaw, float a) { vec3 r = vec3(cos(yaw), 0., sin(yaw)), f = vec3(-sin(yaw), 0., cos(yaw)); float x = dot(q, r), c = cos(a), s = sin(a); return r * (x * c - q.y * s) + vec3(0., x * s + q.y * c, 0.) + f * dot(q, f); }
  vec3 moved(vec3 p, float t, float way) {
    float m = aMove.x, u = t * aMove.z + aMove.y; vec3 to = aTo * way;
    if (m < .5) return p;
    if (m < 1.5) { float a = 6.28319 * fract(u), c = cos(a), s = sin(a); vec3 q = p - to; return to + vec3(q.x * c - q.z * s, q.y + way * aMove.w * abs(sin(t * 4. + aMove.y * 90.)), q.x * s + q.z * c); }
    if (m < 2.5) return to + inPlane(p - to, aMove.w, -6.28319 * fract(u));
    if (m > 9.5 && m < 10.5) return to + inPlane(p - to, aMove.w, 3.14159 * (floor(u) + smoothstep(.94, 1., fract(u))));
    if (way < .5) return p;
    if (m > 10.5) return to + (p - to) * max(aMove.w > .5 ? fract(u) : 1. - fract(u), .03);
    if (m < 3.5) return p + to * smoothstep(.08, .92, abs(fract(u) * 2. - 1.));
    if (m < 4.5) return p + to * fract(u);
    if (m < 5.5) return p + vec3(0., aMove.w * abs(sin(3.14159 * u)), 0.);
    if (m < 6.5) return to + inPlane(p - to, aMove.y, aMove.w * sin(6.28319 * t * aMove.z));
    if (m < 7.5) { float f = fract(u); return vec3(p.x, to.y + (p.y - to.y) * (1. - .96 * smoothstep(0., .02, f) * (1. - smoothstep(.03, .06, f))), p.z); }
    if (m < 8.5) return to + (p - to) * smoothstep(aMove.y, aMove.y + .05, 1.15 * smoothstep(.04, .96, abs(fract(t * aMove.z) * 2. - 1.)));
    float i = floor(u), f = smoothstep(.85, 1., fract(u)); return p + to * (mix(mh(i), mh(i + 1.), f) * 2. - 1.);
  }`;

// Light that changes. aFx is (mode, phase, rate, amount): 1 a pulse that runs from phase 0 to 1, 2 breathes, 3 a tube
// that fails now and then, 4 switches at random, 5 on for a share of each turn, 6 flashes when kick() is called, phase
// seconds late.

const FX = { run: 1, breathe: 2, fail: 3, rack: 4, turn: 5, kick: 6 };

// A set of kit shapes in one draw. put({ fx, phase, rate, amp, move, way, mphase, mrate, mamp }, fill) builds shapes that
// share one effect and one motion. done(dist) makes the mesh; show(d) hides it past dist.

export function live(K) {
  const S = K.near(1), { THREE } = K, parts = [], uKick = { value: new THREE.Vector2(-99, -99) };
  let mesh = null, reach = 1e9;
  return {
    put({ fx = 0, phase = 0, rate = .2, amp = 1, move = 0, to = null, mphase = 0, mrate = .1, mamp = 0 } = {}, fill) {
      fill(S);
      for (const g of S.parts) { g.fx = [FX[fx] ?? 0, phase, rate, amp]; g.mv = [MOVES[move] ?? 0, mphase, mrate, mamp]; g.to = to ? [to.x, to.y, to.z] : [0, 0, 0]; parts.push(g); }
      S.parts.length = 0;
    },
    kick(i, t) { uKick.value.setComponent(i, t); },
    done: dist => atOnce(steps(dist)),
    later: (rest, dist) => paced(steps(dist), rest),
    show(d) { mesh.visible = d < reach; },
  };
  function* steps(dist = 1e9) {
    reach = dist;
    let n = 0;
    for (const [i, g] of parts.entries()) { n += g.attributes.position.count; if (i % 20 === 19) yield; }
    const out = {}, fill = function* (name, size, get) { const a = new Float32Array(n * size); let i = 0; for (const [q, g] of parts.entries()) { if (q % 100 === 99) yield; const src = get(g), m = g.attributes.position.count; if (src.array) a.set(src.array, i); else for (let k = 0; k < m; k++) a.set(src, i + k * size); i += m * size; } out[name] = new THREE.BufferAttribute(a, size); };
    for (const [k, s] of [['position', 3], ['normal', 3], ['color', 3], ['aLook', 4]]) { yield; yield* fill(k, s, g => g.attributes[k]); }
    for (const [k, s, get] of [['aFx', 4, g => g.fx], ['aMove', 4, g => g.mv], ['aTo', 3, g => g.to], ['aSlim', 3, g => g.slim ?? [0, 0, 0]]]) { yield; yield* fill(k, s, get); }
    const g = new THREE.BufferGeometry(); for (const k in out) g.setAttribute(k, out[k]);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
    mat.userData.uniforms = { uKick };
    K.lit(mat, {
      look: true, slim: true, key: 'live', head: 'uniform vec2 uKick; varying vec4 vFx;', emit: `
        float m = vFx.x, u = uTime * vFx.z, k = 1.;
        if (m > 5.5) { float age = uTime - (vFx.z < .5 ? uKick.x : uKick.y) - vFx.y; k = .12 + vFx.w * step(0., age) * exp(-1.6 * max(age, 0.)); }
        else if (m > 4.5) k = step(fract(u + vFx.y), vFx.w);
        else if (m > 3.5) k = .3 + 1.1 * step(.5, cell(vec2(floor(u + vFx.y * 7.), vFx.y * 97.)));
        else if (m > 2.5) k = cell(vec2(floor(uTime * .9), vFx.y * 31.)) < vFx.w ? .06 + .8 * step(.55, cell(vec2(floor(uTime * 17.), vFx.y * 53.))) : 1.;
        else if (m > 1.5) k = 1. + vFx.w * .5 * sin(6.2832 * (u + vFx.y));
        else if (m > .5) k = .3 + vFx.w * exp(-9. * fract(u - vFx.y));
        totalEmissiveRadiance = max(totalEmissiveRadiance + own * vLook.y * (k - 1.), vec3(0.));`,
    });
    const was = mat.onBeforeCompile;
    mat.onBeforeCompile = s => {
      was(s);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aFx; varying vec4 vFx; uniform float uTime; ${MOVE}`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = moved(normal, uTime, 0.);').replace('#include <begin_vertex>', 'vec3 transformed = moved(position, uTime, 1.); vFx = aFx;')
        .replace('vec4 wp0 = vec4(position, 1.); vec3 wn0 = normal;', 'vec4 wp0 = vec4(transformed, 1.); vec3 wn0 = objectNormal;').replace('transformed += normalize(normal)', 'transformed += normalize(objectNormal)');
    };
    mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false; mesh.userData.noShadow = true;
    K.group.add(mesh);
    parts.length = 0;
    return mesh;
  }
}

// Light in the air, one additive draw. Kinds: beam (a cone that fades toward its end), holo (a projected solid with scan
// lines), glow (a round haze that faces the camera; float lets it rise), wave (a flat disc with rings that run outward),
// water (a flat shimmer), screen (a wall of changing pictures), puff (dust that blows out from p when puff(t) is called).

const AIR = { beam: 0, holo: 1, glow: 2, wave: 3, water: 4, screen: 5, puff: 6 };

export function air(K) {
  const { THREE, V } = K, parts = [], c = new THREE.Color(), UP = new V(0, 1, 0), uPuff = { value: -99 };
  let mesh = null, reach = 1e9;
  const add = (g, kind, color, { k = 1, phase = 0, rate = .1, amp = 0, size = 0, uv = null, move = 0, to = null, mphase = 0, mrate = .1, mamp = 0 } = {}) => {
    if (g.index) g = g.toNonIndexed();
    if (!g.attributes.normal) g.computeVertexNormals();
    parts.push({ g, uv: uv ?? (g.attributes.uv ? Array.from(g.attributes.uv.array) : null), a: [AIR[kind], phase, rate, amp], b: [size, k], col: c.set(color).toArray(), mv: [MOVES[move] ?? 0, mphase, mrate, mamp], to: to ? [to.x, to.y, to.z] : [0, 0, 0] });
  };
  return {
    add,
    beam(a, b, r0, r1, color, o = {}) { const d = b.clone().sub(a), L = d.length(); add(new THREE.CylinderGeometry(r1, r0, L, 14, 1, true).translate(0, L / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())).translate(a.x, a.y, a.z), 'beam', color, o); },
    puff(t) { uPuff.value = t; },
    glow(p, size, color, o = {}) { const q = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q.flatMap(() => [p.x, p.y, p.z]), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q.flatMap(() => [0, 1, 0]), 3)); add(g, o.kind ?? 'glow', color, { ...o, size, uv: q.flat() }); },
    wave(p, r, color, o = {}) { add(new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2).translate(p.x, p.y, p.z), 'wave', color, o); },
    water(p, r, color, o = {}) { add(new THREE.CircleGeometry(r, 28).rotateX(-Math.PI / 2).translate(p.x, p.y, p.z), 'water', color, o); },
    screen(p, yaw, w, h, color, o = {}) { add(new THREE.PlaneGeometry(w, h).rotateY(-yaw).translate(p.x, p.y, p.z), 'screen', color, { amp: w / h, ...o }); },

    // A person of light in mid-leap, h meters high, its front toward yaw.

    leaper(p, yaw, h, color, o = {}) {
      const s = h / 2, f = new V(-Math.sin(yaw), 0, Math.cos(yaw)), r = new V(Math.cos(yaw), 0, Math.sin(yaw)), q = (x, y, z) => p.clone().addScaledVector(r, x * s).addScaledVector(f, z * s).add(new V(0, y * s, 0));
      const limb = (a, b, r0, r1) => { const A = q(...a), B = q(...b), d = B.clone().sub(A), L = d.length(); add(new THREE.CapsuleGeometry(1, L / (r0 * s), 3, 8).scale(r0 * s, r0 * s, r0 * s).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())).translate(...A.add(B).multiplyScalar(.5)), 'holo', color, o); };
      limb([0, .95, 0], [.04, 1.42, .06], .17); limb([-.14, 1.42, .04], [.2, 1.44, .06], .11); add(new THREE.SphereGeometry(.13 * s, 12, 9).scale(1, 1.2, 1).translate(...q(.06, 1.76, .1)), 'holo', color, o);
      limb([.22, 1.44, .06], [.5, 1.68, .1], .065); limb([.5, 1.68, .1], [.62, 2.05, .16], .05); limb([-.18, 1.42, .04], [-.46, 1.24, -.1], .065); limb([-.46, 1.24, -.1], [-.74, 1.36, -.02], .05);
      limb([.09, .92, 0], [.34, .62, .3], .1); limb([.34, .62, .3], [.24, .2, .02], .07); limb([-.09, .92, 0], [-.3, .5, -.14], .1); limb([-.3, .5, -.14], [-.62, .22, -.42], .07);
      add(new THREE.SphereGeometry(.13 * s, 12, 8).translate(...q(.66, 2.24, .2)), 'holo', 0xfff0b0, { ...o, k: (o.k ?? 1) * 1.6 });
    },
    done: dist => atOnce(steps(dist)),
    later: (rest, dist) => paced(steps(dist), rest),
    show(d) { mesh.visible = d < reach; },
  };
  function* steps(dist = 1e9) {
    reach = dist;
    const pos = [], nor = [], uv = [], a = [], b = [], col = [], mv = [], to = [];
    for (const p of parts) { const P = p.g.attributes.position, N = p.g.attributes.normal; yield; for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); uv.push(p.uv?.[i * 2] ?? 0, p.uv?.[i * 2 + 1] ?? 0); a.push(...p.a); b.push(...p.b); col.push(...p.col); mv.push(...p.mv); to.push(...p.to); } }
    const g = new THREE.BufferGeometry();
    for (const [k, v, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['aA', a, 4], ['aB', b, 2], ['aCol', col, 3], ['aMove', mv, 4], ['aTo', to, 3]]) yield g.setAttribute(k, new THREE.Float32BufferAttribute(v, n));
    mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uTime: K.light.uTime, uNight: K.light.uNight, uPuff }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 aA; attribute vec2 aB; attribute vec3 aCol; uniform float uTime, uPuff; varying vec4 vA; varying vec3 vC, vP, vN; varying vec2 vUv; ${MOVE}
        void main() {
          vec3 p = moved(position, uTime, 1.); float k = aB.y; vA = aA; vUv = uv; vN = moved(normal, uTime, 0.);
          if (aA.x > 1.5 && aA.x < 2.5 && aA.w > 0.) { float f = fract(uTime * aA.z + aA.y); p.y += aA.w * f; k *= sin(3.14159 * f); }
          vec4 wp = modelMatrix * vec4(p, 1.), mv = viewMatrix * wp;
          if (aA.x > 5.5) { float age = max(uTime - uPuff, 0.); mv = viewMatrix * modelMatrix * vec4(p + aTo * (1. - exp(-age * .9)), 1.); mv.xy += uv * aB.x * (.4 + age * .4); k *= step(uPuff, uTime) * smoothstep(0., .4, age) * exp(-age * .6); }
          if (aA.x > 1.5 && aA.x < 2.5) mv.xy += uv * aB.x;
          vP = wp.xyz; vC = aCol * k * smoothstep(4., 30., -mv.z); gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform float uTime, uNight; varying vec4 vA; varying vec3 vC, vP, vN; varying vec2 vUv;
        float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        void main() {
          float m = vA.x, t = uTime, a = 0., nv = abs(dot(normalize(vN), normalize(cameraPosition - vP))); vec3 c = vC;
          if (m < .5) a = pow(clamp(1. - vUv.y, 0., 1.), 1.6) * nv * nv * .6;
          else if (m < 1.5) a = (.16 + 1.1 * pow(max(1. - nv, 0.), 1.6)) * mix(.55 + .45 * sin(vP.y * 5. - t * 5.), .8, smoothstep(.15, .5, fwidth(vP.y) * 1.2)) * (.85 + .15 * step(.08, h(vec2(floor(t * 13.), vA.y * 9.)))) * (1. + .8 * smoothstep(.95, 1., fract(vP.y * .045 - t * .22)));
          else if (m < 2.5 || m > 5.5) { float r = max(1. - length(vUv), 0.); a = r * r * (vA.w > 0. ? 1. : 1. + .35 * sin(6.2832 * (t * vA.z + vA.y))); }
          else if (m < 3.5) { float r = length(vUv - .5) * 2., f = fract(r * max(vA.w, 1.) - t * vA.z - vA.y); a = exp(-7. * (1. - f)) * (1. - r) * 1.4; }
          else if (m < 4.5) { vec2 q = vP.xz; float w = sin(q.x * .9 + t * .8 + sin(q.y * .7)) + sin(q.y * 1.3 - t * .6 + q.x * .3); a = (.35 + .5 * smoothstep(.6, 1.9, w)) * (1. - pow(length(vUv - .5) * 2., 6.)); }
          else {
            float tick = floor(t * vA.z + vA.y * 5.), f = fract(t * vA.z + vA.y * 5.), k = h(vec2(tick, vA.y * 40.)); vec2 g = vUv * vec2(6. * vA.w, 6.), id = floor(g);
            vec3 alt = k < .33 ? c : k < .66 ? c.gbr * .8 + c * .3 : c.brg * .8 + c * .3;
            float bars = step(h(vec2(id.y, tick)) * .85, vUv.x) * step(.25, fract(g.y)), blob = smoothstep(.34, .3, length((vUv - vec2(.7, .5)) * vec2(vA.w, 1.)));
            a = (.22 + .5 * bars * step(vUv.x, .55) + .8 * blob) * (.8 + .2 * sin(vP.y * 6. - t * 5.)) * smoothstep(0., .04, f); c = alt;
            a *= step(.02, vUv.x) * step(vUv.x, .98) * step(.04, vUv.y) * step(vUv.y, .96);
          }
          gl_FragColor = vec4(c * a * mix(.85, 1.1, uNight), 1.);
        }`,
    }));
    mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.userData.noShadow = true;
    K.group.add(mesh);
    parts.length = 0;
    return mesh;
  }
}

// ---------- the arena ----------

const R = 120, DEEP = 14, FIELD = 58, ROWS = 22, TEAM = 12, N = TEAM * 2, G = 1.62;
const HB = 0xa06cff, JIN = 0xff3b45, GOLD = 0xffc23a, WHITE = 0xf1efe8;

export default async function build(K) {
  const { THREE, V, HUE, P, at, rnd, ring, TAU, lerp, face } = K, [X, Z] = K.center, Y = at(X, Z), near = K.near(900), F = live(K), A = air(K);
  K.place({
    name: 'Angel Arena', kicker: 'Low-gravity sports', district: site.district, at: P(X, 34, Z), // A narrow screen stands farther back, so both wings fit.

    view: { get dist() { return innerWidth < innerHeight ? 820 : 500; }, az: 14, get pol() { return innerWidth < innerHeight ? 68 : 65; } },
    text: [
      'Angel Arena is Heinlein\'s stadium for low-gravity sports, just outside Lunacent. A clear transplas dome covers a sunken bowl of seats, with a steel wing on either side and a halo of light above. Fans come in from the south, past food stalls with striped awnings and through a gate shaped like an open fan.',
      'The main game is g-ball. Players cross the court in jumps that can last ten seconds, and they cannot change course in the air, so a defender may see a shot coming and still be unable to reach it. Visiting teams train for months to stop overshooting the hoops. The home side is the Lunar Leopards, whose gold disc marks the center of the court. They spend the off-season on Earth to put on muscle in full gravity.',
      'Tonight is an exhibition game, with bioroids in violet against clones in red. The clear dome is poor cover in a solar storm, so a game can be called off at short notice, without refunds. Haas-Bioroid and Jinteki pay for the evening as advertising, and a giant player of light from each side leaps over the back stands.',
    ],
  });

  // ---------- bowl and court ----------

  // One mesh holds the field, the stands and the crowd. Its shader draws the lines, the seats and the players' shadows.

  const spots = Array.from({ length: N + 1 }, () => new THREE.Vector4(0, 0, 9, 1)), prof = [[.01, -DEEP], [FIELD, -DEEP], [FIELD + .2, -DEEP + 3], [FIELD + 3, -DEEP + 3]];
  for (let i = 0; i < ROWS; i++) { const r = FIELD + 3 + i * 2, y = -DEEP + 3 + i * 1.12; prof.push([r + .1, y + 1.12], [r + 2, y + 1.12]); }
  const last = prof.at(-1), rim = last[0], crest = last[1];
  const bowl = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(...p)), 96).toNonIndexed();
  bowl.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .7, side: THREE.DoubleSide });
  mat.userData.uniforms = { uC: { value: new V(X, Y, Z) }, uSpots: { value: spots }, uGoal: { value: new THREE.Vector4(-99, 0, 0, 0) } };
  K.lit(mat, {
    key: 'arena bowl', head: `uniform vec3 uC; uniform vec4 uSpots[${N + 1}]; uniform vec4 uGoal;
      float line(float d, float w, float px) { return 1. - smoothstep(w, w + px, abs(d)); }`,
    emit: `
      vec3 q = vWP - uC; float rho = length(q.xz), a = atan(q.z, q.x), px = max(length(fwidth(q)), 1e-3);
      vec3 c; float lum;
      if (rho < ${FIELD}.1) {
        float side = smoothstep(-6., 6., q.x);
        c = mix(vec3(.035, .024, .11), vec3(.12, .018, .03), side) * (.85 + .25 * step(.5, fract(rho / 11.6)));
        float w = max(.28, px * .5), l = line(q.x, w, px) + line(rho - 11.6, w, px) + line(rho - ${FIELD - 2}., w * 1.4, px);
        l += line(length(vec2(abs(q.x) - 52., q.z)) - 16., w, px) + line(abs(q.z) - 20., w, px) * step(abs(q.x), 38.);

        // The home side's gold disc with leopard rosettes marks the middle.

        if (rho < 10.6) {
          vec2 g = q.xz / 3.1; g.x += .5 * mod(floor(g.y), 2.); vec2 id = floor(g), f = fract(g) - .5 + (vec2(cell(id), cell(id + 5.)) - .5) * .3;
          float d = length(f), ro = line(d - .27, .08, px / 3.) * step(.22, fract(atan(f.y, f.x) * .48 + cell(id + 2.)));
          c = mix(vec3(.95, .55, .08), vec3(.06, .035, .02), ro * (1. - smoothstep(.6, 2., px)));
        }
        c = mix(c, vec3(.62, .66, .74), clamp(l, 0., 1.));
        float dark = 0.;
        for (int i = 0; i < ${N + 1}; i++) { vec4 s = uSpots[i]; float d = distance(q.xz, s.xy), b = 1.1 + s.z * .09; dark = max(dark, (1. - smoothstep(b * .5, b * 1.5, d)) * .85 / (1. + s.z * .05)); }
        c *= 1. - dark; lum = 1.25;
      } else if (rho < ${FIELD + 3}.05) {
        c = vec3(.75, .8, .9); lum = .55;
        if (q.y < ${-DEEP + 2.9} && q.y > ${-DEEP + .3}) { c = abs(fract(a * 5.7) - .5) > .46 ? vec3(.05) : mix(vec3(.5, .25, 1.), vec3(1., .16, .2), step(0., q.x)); lum = 1.5; }
      } else {
        float row = floor((rho - ${FIELD + 3}.) / 2.), sect = a * ${(24 / TAU).toFixed(4)}, aisle = step(abs(fract(sect) - .5) * rho * ${(TAU / 24).toFixed(4)}, .9);
        vec2 id = vec2(floor(a * rho / .85), row); float h = cell(id), k = 1. - smoothstep(.5, 1.6, px), block = floor(sect);
        vec3 seat = mod(block, 2.) < .5 ? vec3(.5, .3, .04) : vec3(.05, .05, .06);
        vec3 who = mix(vec3(.75, .5, .22), mix(vec3(.4, .3, .75), vec3(.75, .18, .16), step(0., q.x)), step(.45, cell(id + 3.))) * (.45 + .9 * cell(id + 8.));
        c = mix(mix(seat, who, .55), mix(seat, who, step(.24, h)), k);
        c = mix(c, vec3(1., .85, .6), aisle * .8);
        c *= 1. - .5 * step(.5, abs(normalize(vWN).y) < .5 ? 1. : 0.);
        lum = .62 * mix(1.15, .5, clamp((rho - ${FIELD}.) / 50., 0., 1.));

        // After a goal a wave of raised lights runs round the stands from the scoring end, in the scorer's color.

        float age = uTime - uGoal.x, from = abs(atan(sin(a - uGoal.z), cos(a - uGoal.z)));
        c += mix(vec3(.55, .32, 1.), vec3(1., .22, .2), uGoal.y) * exp(-5. * abs(from - age * .8)) * step(age, 6.) * step(.35, h) * 1.6;

        // Fans sway in their seats. A color wave runs round every 24 seconds, and scarves go up block by block after a goal.

        c *= 1. + .3 * k * step(.24, h) * sin(uTime * (2. + 3. * h) + h * 40.);
        float lap = mod(a / 6.2832 - uTime / 9., 1.) * 6.2832, tour = step(mod(uTime, 24.), 18.);
        c += mix(vec3(1., .72, .2), vec3(.3, .85, 1.), step(.5, fract(uTime / 48.))) * exp(-7. * lap) * tour * step(.3, h) * (.5 + .5 * h);
        float scarf = step(mod(id.y, 3.), .5) * step(.3, fract(sect * 6.)) * step(age, 14.) * smoothstep(1., 2.5, age) * (1. - smoothstep(10., 14., age)) * k;
        c = mix(c, mix(vec3(.6, .3, 1.), vec3(1., .18, .16), uGoal.y) * (.8 + .35 * sin(uTime * 4. + id.x * .3)), scarf * .8);
        lum += 9. * step(.9975 - .02 * step(age, 5.), cell(id + floor(uTime * 2.5) * 1.7)) * step(.3, h);
      }
      diffuseColor.rgb = c * .6;
      totalEmissiveRadiance += c * lum * mix(.8, .62, uNight);`,
  });
  const court = new THREE.Mesh(bowl.translate(X, Y, Z), mat);
  court.userData.noShadow = true;
  K.group.add(court);
  K.hole(X, Z, rim + .5);

  // The concourse behind the last row: a lit gallery wall, an inner walk and floodlights on masts.

  K.drum(X, Y - 2, Z, rim + 2, rim + 1.4, crest + 3.2, { seg: 72, open: true, color: 0x6e6b66, kind: 2, win: 1.3 });
  for (const [h, r] of [[4.4, 3.1], [8.8, 2.9], [crest + .9, 3]]) K.add(new THREE.CylinderGeometry(rim + r, rim + r, .8, 72, 1, true), { color: 0x33312f, gloss: .4, at: [X, Y + h, Z] });
  F.put({ fx: 'breathe', rate: .2, amp: .5 }, S => S.add(new THREE.CylinderGeometry(rim + 3.2, rim + 3.2, .35, 72, 1, true), { color: GOLD, glow: 1.6, at: [X, Y + 9.4, Z] }));
  ring(72, a => K.beam(new V(X + Math.sin(a) * (rim + 2.6), Y, Z + Math.cos(a) * (rim + 2.6)), new V(X + Math.sin(a) * (rim + 2.2), Y + crest + .6, Z + Math.cos(a) * (rim + 2.2)), .8, 1.1, { color: 0x3b3936, gloss: .4 }));
  K.add(new THREE.RingGeometry(rim - .4, rim + 2.4, 72).rotateX(-Math.PI / 2), { color: 0xd8d4ca, at: [X, Y + crest + 1.35, Z] });
  K.add(new THREE.RingGeometry(rim, R, 72).rotateX(-Math.PI / 2), { color: 0x57544f, at: [X, Y + .35, Z] });
  ring(12, a => {
    const q = (r, h) => new V(X + Math.sin(a) * r, Y + h, Z + Math.cos(a) * r), top = q(rim - 3, crest + 9);
    K.bar(q(rim + .6, crest), top, .3, { color: HUE.iron, px: 1 });
    K.box(top.x, top.y - .6, top.z, 6.5, 2.4, .7, { color: 0xfff6e6, glow: 3.4, yaw: face(-Math.sin(a), -Math.cos(a)) });
  }, .13);

  const G0 = K.glass(X, Z, R, { h: .5, tint: 0xffd9a0, glow: 1.15, ribs: 24, rings: 3, ribGlow: .7, collar: 5, win: 1.3, collarColor: 0x625f5a });

  // The outer wall: dark pilasters between the window bays, a cornice and a foot.

  ring(120, a => { const q = h => new V(X + Math.sin(a) * (R * 1.015 + .5), Y + h, Z + Math.cos(a) * (R * 1.015 + .5)); K.beam(q(-.6), q(4.5), .7, 1, { color: 0x34322f, gloss: .4 }); });
  for (const [h, w, c] of [[4.7, .9, 0x34322f], [-.4, 1.1, 0x4a4844]]) K.add(new THREE.CylinderGeometry(R * 1.015 + w, R * 1.015 + w + .2, .8, 96, 1, true), { color: c, gloss: .4, at: [X, Y + h, Z] });

  // A halo floats over the crown on three thin masts, so the place reads as wings and a halo from far off.

  const crown = new V(X, G0.apex + 24, Z);
  K.add(new THREE.TorusGeometry(25, 1.1, 8, 72).rotateX(Math.PI / 2), { color: 0xb98a2a, gloss: .8, glow: .4, at: crown });
  ring(48, (a, i) => { const q = b => new V(X + Math.cos(b) * 26.2, crown.y, Z + Math.sin(b) * 26.2); F.put({ fx: 'run', phase: i % 24 / 24, rate: .2, amp: 2 }, S => S.bar(q(a), q(a + TAU / 48), .32, { color: 0xffd47a, glow: 2, px: 1.6 })); });
  ring(3, a => { K.bar(new V(X + Math.cos(a) * 11, G0.apex - 1.2, Z + Math.sin(a) * 11), new V(X + Math.cos(a) * 25, crown.y, Z + Math.sin(a) * 25), .32, { color: HUE.chalk, px: 1.1 }); }, .5);
  A.glow(crown, 46, 0xffb648, { k: .16, rate: .1 });

  // Four searchlights sweep the sky from the foot of the wall.

  [[.95, .05], [-.95, .07], [2.2, .06], [-2.2, .045]].forEach(([a, mrate], i) => {
    const b = new V(X + Math.sin(a) * 136, Y + 5, Z + Math.cos(a) * 136), e = b.clone().add(new V(Math.sin(a) * 40, 230, Math.cos(a) * 40));
    A.beam(b, e, 1.2, 13, i % 2 ? 0xffe0a0 : 0xbcd2ff, { k: .75, move: 'rock', to: b, mphase: i * 1.1, mrate, mamp: .3 });
    K.drum(b.x, Y - 1, b.z, 3, 2.2, 4, { seg: 12, color: HUE.basalt, kind: 2 }); K.drum(b.x, Y + 3, b.z, 1.6, 2, 2.4, { seg: 14, color: 0xeaf0ff, glow: 2.6 });
  });

  // ---------- scoreboard and holos ----------

  const sy = Y + 36;
  K.drum(X, sy - 4.2, Z, 15, 15, 8.4, { seg: 40, open: true, color: 0x0c0d12, gloss: .5 });
  for (const h of [-4.6, 4.3]) K.add(new THREE.TorusGeometry(15.2, .3, 6, 40).rotateX(Math.PI / 2), { color: GOLD, glow: 2, at: [X, sy + h, Z] });
  ring(6, a => K.bar(new V(X + Math.cos(a) * 15, sy + 4.4, Z + Math.sin(a) * 15), new V(X + Math.cos(a) * 9, G0.apex - 1.5, Z + Math.sin(a) * 9), .16, { color: HUE.tie, px: 1 }));

  // The board turns: the upper band shows both scores and the clock, the lower band runs the news.

  const bc = document.createElement('canvas'), bx = bc.getContext('2d'); bc.width = 1024; bc.height = 256;
  const bt = new THREE.CanvasTexture(bc); bt.colorSpace = THREE.SRGBColorSpace; bt.wrapS = THREE.RepeatWrapping; bt.anisotropy = 4;
  const text = (t, x, y, px, c, align = 'left') => { bx.font = `700 ${px}px "Arial Narrow", "Helvetica Neue", Arial, sans-serif`; bx.fillStyle = c; bx.textAlign = align; bx.fillText(t, x, y); };
  const board = (hb, jnt, clock, goal) => {
    bx.fillStyle = '#05060a'; bx.fillRect(0, 0, 1024, 256);
    if (goal) { bx.fillStyle = goal; bx.fillRect(0, 0, 1024, 168); text('GOAL!', 512, 136, 140, '#fff6e0', 'center'); }
    else {
      bx.fillStyle = '#2a1660'; bx.fillRect(0, 0, 330, 168); bx.fillStyle = '#5a1016'; bx.fillRect(694, 0, 330, 168);
      text('HB', 22, 122, 92, '#b79bff'); text(hb, 310, 138, 134, '#ffffff', 'right'); text(jnt, 714, 138, 134, '#ffffff'); text('JNT', 1004, 122, 84, '#ff8078', 'right');
      text(clock, 512, 116, 92, '#ffd27a', 'center'); text('3RD QUARTER', 512, 154, 32, '#c9a860', 'center');
    }
    text('LEOPARDS AT HOME SATURDAY  +  SOLAR WATCH: CLEAR  +  NBN SPORTS  +  ', 0, 232, 44, '#ffc23a');
    bt.needsUpdate = true;
  };
  board('14', '11', '07:42');
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(15.3, 15.3, 8.6, 48, 1, true).translate(X, sy, Z), new THREE.ShaderMaterial({
    uniforms: { uMap: { value: bt }, uTime: K.light.uTime }, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform sampler2D uMap; uniform float uTime; varying vec2 vU; void main() { vec2 u = vec2(vU.x * 2. + uTime * (vU.y < .33 ? .05 : -.012), vU.y); if (!gl_FrontFacing) u.x = -u.x; vec2 g = abs(fract(vU * vec2(420., 44.)) - .5); gl_FragColor = vec4(texture2D(uMap, u).rgb * 1.7 * (1. - .4 * smoothstep(.3, .5, max(g.x, g.y)) * smoothstep(.6, .2, fwidth(vU.y * 44.))) + vec3(.01), 1.); }',
  }));
  drum.userData.noShadow = true; K.group.add(drum);

  // The sponsors' stars leap over the back stands: a violet bioroid and a red clone, 24 m tall, made of light.

  for (const [c, s] of [[HB, -1], [JIN, 1]]) {
    const b = new V(X + s * 62, Y + 14, Z - 46), yaw = face(-s * .5, 1);
    A.leaper(b, yaw, 24, c, { k: 1.5, phase: s, move: 'hop', mrate: .09, mamp: 7 }); A.beam(b.clone().add(new V(0, -4, 0)), b.clone().add(new V(0, 30, 0)), 3, 12, c, { k: .5 });
    K.drum(b.x, b.y - 6, b.z, 4.4, 3.4, 2, { seg: 16, color: HUE.basalt }); K.drum(b.x, b.y - 4.2, b.z, 3, 3, .3, { seg: 16, color: c, glow: 3 });
    await K.rest();
    for (let i = 0; i < 2; i++) A.screen(new V(b.x + s * (i ? 15 : -17), b.y + 9, b.z + (i ? 18 : 0)), yaw, 15, 8, c, { k: .9, rate: .22, phase: i * .4 + s * .1 });
  }

  // Goals: a lit hoop on a mast at each end of the field.

  for (const s of [-1, 1]) {
    const c = s < 0 ? HB : JIN, gx = X + s * 50;
    K.add(new THREE.TorusGeometry(3.6, .28, 6, 28).rotateY(Math.PI / 2), { color: c, glow: 2.2, at: [gx, Y - DEEP + 15, Z] });
    for (let i = 0; i < 4; i++) F.put({ fx: 'kick', phase: i * .12, rate: s < 0 ? 1 : 0, amp: 4 }, S => S.add(new THREE.TorusGeometry(4.6 + i * 1.5, .22, 5, 32).rotateY(Math.PI / 2), { color: c, glow: 1.6, at: [gx + s * i * .5, Y - DEEP + 15, Z] }));
    K.bar(new V(gx + s * 4, Y - DEEP, Z), new V(gx, Y - DEEP + 11.4, Z), .35, { color: HUE.chalk, px: 1 });
  }

  // ---------- wings ----------

  // Each wing is a bent arm with twelve feathers. A feather lies 1.2 m behind the one before it, so none share a plane.

  const feather = (L, w) => {
    const s = new THREE.Shape();
    s.moveTo(0, -w * .3); s.bezierCurveTo(L * .3, -w * .75, L * .75, -w * .5, L, w * .35); s.bezierCurveTo(L * .7, w * .5, L * .3, w * .55, 0, w * .3);
    return new THREE.ExtrudeGeometry(s, { depth: .7, bevelEnabled: false, curveSegments: 7 });
  };
  for (const s of [-1, 1]) {
    const Q = (x, h, back = 0) => new V(X + s * x, Y + h, Z - 16 - back), arm = u => { const a = [131, 0], b = [134, 74], c = [182, 88], k = 1 - u; return Q(k * k * a[0] + 2 * k * u * b[0] + u * u * c[0], k * k * a[1] + 2 * k * u * b[1] + u * u * c[1]); };
    for (let i = 0; i < 12; i++) K.bar(arm(i / 12), arm((i + 1) / 12), lerp(3.4, 1.5, i / 12), { r1: lerp(3.4, 1.5, (i + 1) / 12), color: 0xa9a59c, gloss: .5, kind: 2, seg: 12 });
    for (let j = 0; j < 12; j++) {
      const u = lerp(.3, 1, j / 11), a = lerp(-.62, 1.02, (j / 11) ** .9), L = lerp(30, 62, Math.sin(j / 11 * 1.9 + .15)), w = lerp(8, 11, j / 11), p = arm(u), back = 2 + (11 - j) * 1.2;
      const g = feather(L, w).rotateZ(a);
      if (s < 0) g.rotateY(Math.PI);
      K.add(g, { color: 0xb9b5ac, gloss: .3, kind: 8, glow: .3, at: [p.x, p.y, p.z - back] });

      // on() gives a point on the feather's south face: u along it, v across. A dark spine, dark seams and a jointed root
      // break the panel up. Light runs along its trailing edge.

      const zf = p.z - back + (s > 0 ? .75 : .05), on = (u, v, o = .15) => new V(p.x + s * (Math.cos(a) * u * L - Math.sin(a) * v * w), p.y + Math.sin(a) * u * L + Math.cos(a) * v * w, zf + o);
      const bez = (q, c0, c1, c2, c3) => { const k = 1 - q; return k * k * k * c0 + 3 * k * k * q * c1 + 3 * k * q * q * c2 + q * q * q * c3; }, low = q => on(bez(q, 0, .3, .75, 1), bez(q, -.3, -.75, -.5, .35)), high = q => on(bez(q, 0, .3, .7, 1), bez(q, .3, .55, .5, .35));
      const dark = { color: 0x35332f, gloss: .5 };
      for (let k = 0; k < 6; k++) K.beam(on(k / 6 * .96, .04 + .3 * (k / 6) ** 3, .3), on((k + 1) / 6 * .96, .04 + .3 * ((k + 1) / 6) ** 3, .3), lerp(1.1, .4, k / 6), .5, dark);
      for (const q of [.2, .38, .56, .74]) K.beam(low(q), high(q), .28, .3, dark);
      K.drum(p.x, p.y - 1.4, p.z - back - .2, 2, 2, 2.8, { seg: 10, color: 0x4a4844, kind: 2, gloss: .5 });
      for (let k = 0; k < 6; k++) F.put({ fx: 'run', phase: (j / 11 * .7 + k / 6 * .3) * .98, rate: .14, amp: 2 }, S => S.bar(low(k / 6), low((k + 1) / 6), .24, { color: j % 3 ? 0xffd9a0 : GOLD, glow: 1.9, px: 1.3 }));
    }

    // The leading edge: a truss outside the arm, dark collars where the pieces join, and a maintenance deck with a crew.

    for (let i = 0; i < 9; i++) K.lattice(arm(i / 9).add(new V(-s * lerp(5.6, 2.4, i / 9), 2.4 * (i / 9), 0)), arm((i + 1) / 9).add(new V(-s * lerp(5.6, 2.4, (i + 1) / 9), 2.4 * ((i + 1) / 9), 0)), { w: 2.2, r: .16, color: 0x77746e, px: .9 });
    for (let i = 1; i < 12; i++) K.bar(arm(i / 12 - .008), arm(i / 12 + .008), lerp(4.1, 2, i / 12), { color: 0x3b3936, gloss: .5, seg: 14, open: false });
    { const c = arm(.33), y = c.y - 3; K.box(c.x + s * 4, y, c.z + 4, 11, .5, 6, { color: HUE.iron, kind: 2 }); for (const e of [-5, 0, 5]) K.bar(new V(c.x + s * 4 + e, y, c.z + 6.8), new V(c.x + s * 4 + e, y + 1.6, c.z + 6.8), .1); K.box(c.x + s * 4, y + 1.6, c.z + 6.8, 11, .14, .14, { color: HUE.hazard, glow: .6 }); for (const e of [-3, 1.6]) figure(near, K, c.x + s * 4 + e, y + .5, c.z + 5, e, { color: 0xe07a2a, arms: 1, trim: 0xfff0c0 }); K.beacon(new V(c.x + s * 8, y + 4, c.z + 6), HUE.amber, { size: .9, mode: 'steady' }); }
    K.beacon(arm(1).add(new V(0, 3, 0)), HUE.ruby, { size: 1.2, mode: 'blink', rate: .5 });

    // A pier and raked legs carry the arm. Lamps at the foot light the feathers.

    K.drum(X + s * 131, Y - 2, Z - 16, 9, 5.4, 9, { seg: 10, color: HUE.crete, kind: 4 });
    for (const [u, dx, dz] of [[.55, 26, -34], [.85, 34, -30]]) K.spindle(P(X + s * (131 + dx), 0, Z - 16 + dz), arm(u).add(new V(0, 0, -1)), .9, { color: 0xb8bcc0, gloss: .5 });
    for (let i = 0; i < 4; i++) { const x = X + s * (146 + i * 16), z = Z + 6; K.box(x, at(x, z) - .3, z, 4, 1.4, 1.6, { color: 0xfff0d0, glow: 2.4 }); }
    K.pool(X + s * 165, Z - 6, 75, .32, [1, .86, .62]);
  }

  // ---------- the ring of gates ----------

  // Six gate houses stand off the collar, each a small dome on a short corridor.

  const sector = [.62, -.62, 2.35, -2.35, 2.95, -2.95];
  for (const a of sector) {
    const x = X + Math.sin(a) * 156, z = Z + Math.cos(a) * 156;
    K.dome(x, z, 13, { type: 'rib', color: 0x8d8982, ring: 1.6, ringColor: GOLD, win: .8, ribs: 12, locks: [Math.PI / 2 - a] });
    await K.rest();
    K.tube([[X + Math.sin(a) * 121, Z + Math.cos(a) * 121], [x, z]], 3.4, { nodes: false, windows: true });
    K.pool(x + Math.sin(a) * 18, z + Math.cos(a) * 18, 26, .42);
  }

  // The south gate: a hall that opens like a fan, a sign over it and a lit walk.

  const gz = Z + R;
  for (const k of [-2, -1, 0, 1, 2]) {
    const a = k * .15, big = 2 - Math.abs(k), r = 9 + big * 2.2, len = 30 + big * 4, dir = new V(Math.sin(a), 0, Math.cos(a)), q = (d, h = 0, m = 0) => new V(X + dir.x * d + dir.z * m, Y + 1 + h, Z + dir.z * d - dir.x * m);
    K.bar(q(R - 1), q(R + len), r, { color: 0x6b6862, kind: 2, gloss: .35, seg: 28, open: true });
    for (let i = 0; i < 4; i++) K.bar(q(R + 4 + i * (len - 6) / 3), q(R + 5.4 + i * (len - 6) / 3), r + .5, { color: i === 3 ? GOLD : HUE.iron, glow: i === 3 ? .9 : 0, gloss: .4, seg: 28, open: true });
    K.beam(q(R + 6, r + .3), q(R + len - 4, r + .3), 1.6, .7, { color: 0xffe2ae, glow: 1.05 });
    K.bar(q(R + len - 3), q(R + len - 2.6), r - .1, { color: 0xffd48a, glow: 0.558, seg: 28, open: false });
    for (let m = -2; m <= 2; m++) { const w = m * r * .36, h = Math.sqrt(r * r - w * w) - .4; K.beam(q(R + len - 2, -1.2, w), q(R + len - 2, h, w), .4, .5, { color: HUE.iron }); }
    for (const h of [4.2, 8]) if (h < r - 1) K.beam(q(R + len - 1.9, h, -Math.sqrt(r * r - h * h) + .5), q(R + len - 1.9, h, Math.sqrt(r * r - h * h) - .5), .35, .45, { color: HUE.iron });
  }
  // The name on a dark fascia over the fan, with two rows of chasing bulbs round it.

  const sgn = new V(X, Y + 29, gz + 36);
  K.box(X, sgn.y - 7, sgn.z - 1.2, 66, 14, 1.4, { color: 0x15130f, gloss: .4 }); K.box(X, sgn.y + 7, sgn.z - 1.2, 69, .8, 2.4, { color: 0x4a4844, gloss: .5 }); K.box(X, sgn.y - 7.8, sgn.z - 1.2, 69, .8, 2.4, { color: 0x4a4844, gloss: .5 });
  K.letters('ANGEL ARENA', { at: new V(X, sgn.y, sgn.z - .4), size: 6.7, mode: 'lit', color: 0xffe2b0, glow: 1.05 });
  for (const e of [0, 1]) for (let i = 0; i < 72; i++) { const u = i / 72 * 160 + e, w = 32.2 - e * 1.3, h = 6.2 - e * 1.3, k = u % 160, q = k < 66 ? [k - 33, 1] : k < 80 ? [33, 1 - (k - 66) / 7] : k < 146 ? [33 - (k - 80), -1] : [-33, (k - 146) / 7 - 1]; F.put({ fx: 'run', phase: (i % 6) / 6, rate: e ? -1.1 : 1.1, amp: 2.4 }, S => S.box(X + q[0] / 33 * w, sgn.y + q[1] * h - .3, sgn.z - .3, .6, .6, .5, { color: e ? GOLD : 0xffe6b0, glow: 1.05 })); }
  for (const m of [-30, -10, 10, 30]) { const lo = new V(X + m, Y + (Math.abs(m) > 11 ? 3 : 12), gz + 27); K.lattice(lo, new V(X + m, sgn.y - 4, sgn.z - 2.4), { w: 1.6, r: .14, color: 0x77746e, px: .9 }); }
  for (const s of [-1, 1]) { const b = new V(X + s * 38, Y + 26, sgn.z - 2); A.screen(b, s * -.25, 9, 14, s < 0 ? HB : JIN, { k: 1.1, rate: .3, phase: .3 + s * .2 }); K.box(b.x, b.y - 7.4, b.z - .6, 9.6, 14.8, .5, { color: 0x100f12, yaw: s * -.25 }); K.bar(new V(b.x, Y, b.z - 1), new V(b.x, b.y, b.z - 1), .5, { color: HUE.iron }); }
  K.box(X, Y - .4, gz + 66, 40, .75, 64, { color: 0x5d5a55, kind: 2 });
  for (let i = 0; i < 9; i++) K.box(X, Y + .36, gz + 40 + i * 6.6, 39, .06, .35, { color: 0x3f3d3a });

  // Stalls with striped awnings line the walk. Fans stroll between them and the gate.

  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const x = X + s * 29, z = gz + 44 + i * 11.5, c = [0xffb23a, 0xff5a4a, 0x9a6cff, 0x4ad0c0, 0xffd98a][(i + (s > 0 ? 2 : 0)) % 5], y = at(x, z);
    K.box(x, y - .3, z, 5, 4, 7, { color: 0x6b655c, kind: 2 }); K.box(x - s * 2.6, y + 1.2, z, .2, 1.8, 5.8, { color: 0xffe0a8, glow: 0.93 }); K.box(x - s * 2.8, y + .9, z, .9, .25, 6.2, { color: 0x33302c });
    for (let k = 0; k < 6; k++) K.beam(new V(x - s * 2.3, y + 3.9, z - 2.9 + k * 1.16), new V(x - s * 4.6, y + 3.2, z - 2.9 + k * 1.16), 1.16, .15, { color: k % 2 ? 0xf3ead8 : c, glow: 0.217 });
    F.put({ fx: i === 3 ? 'fail' : 'breathe', phase: i * .23 + s, rate: .7, amp: .35 }, S => { S.box(x, y + 4.1, z, .5, 2, 5.6, { color: c, glow: 1.05 }); });
    K.box(x - s * .1, y + 3.9, z, .4, 2.4, 6.2, { color: 0x1a1714 });
  }
  for (let i = 0; i < 26; i++) { const x = X + (rnd() - .5) * 34, z = gz + 38 + rnd() * 20; F.put({ move: 'shuttle', to: new V((rnd() - .5) * 12, 0, 30 + rnd() * 10), mrate: .012 + rnd() * .014, mphase: rnd() }, S => figure(S, K, x, Y + .35, z, rnd() < .5 ? 0 : Math.PI, { color: [0xe0aa3a, 0xb9bcc2, 0x7d5a96, 0xa33a3a, 0x54606c][i % 5], trim: 0xffe0a0 })); }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const x = X + s * 21.5, z = gz + 40 + i * 11;
    K.bar(new V(x, Y - 1, z), new V(x, Y + 7, z), .22, { color: HUE.iron, px: 1 });
    K.box(x, Y + 7, z, .9, 1.2, .9, { color: GOLD, glow: 1.86 });
    if (i % 2) K.pool(x - s * 5, z, 20, .24, [1, .8, .45]);

    // Leopard banners: gold cloth with dark spots.

    if (i % 2 === 0) { K.box(x + s * 1.5, Y + 1.6, z, 2.4, 5, .16, { color: GOLD, glow: 0.31 }); for (let j = 0; j < 7; j++) near.box(x + s * (1.5 + (j % 2 ? .6 : -.5)), Y + 2 + j * .6, z, .55, .4, .4, { color: 0x1a1208 }); }
  }
  for (let i = 0; i < 48; i++) figure(near, K, X + (rnd() - .5) * 34, Y + .35, gz + 38 + rnd() * 58, rnd() * TAU, { color: [0xe0aa3a, 0xc9ccd2, 0x7d5a96, 0xa33a3a, 0x54606c][i % 5], trim: 0xffe0a0 });

  // ---------- grounds ----------

  // The Leopards' practice dome, gold ring and a spotted crown.

  const lx = X - 92, lz = Z + 186, D = K.dome(lx, lz, 30, { type: 'rib', ring: 2, ringColor: GOLD, win: .9, ribs: 18, ribColor: 0xc98f1e, locks: [.4, 2.4] });
  for (let i = 0; i < 40; i++) { const a = i * 2.4, b = lerp(.95, 1.35, (i % 7) / 6), n = new V(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)), c = new V(lx + n.x * 30.2, D.top - .3 + n.y * (D.H + .2), lz + n.z * 30.2); K.add(new THREE.CylinderGeometry(1.3, 1.3, .3, 7).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), new V(n.x, n.y * 2, n.z).normalize())), { color: 0x241a0c, at: c }); }
  K.letters('LEOPARDS', { at: new V(lx, at(lx, lz) + 1.6, lz + 31.2), around: 31.2, size: 2.3, mode: 'lit', color: GOLD, yaw: 0, lift: .6 });
  K.tube([[X - 66, Z + 101], [lx + 14, lz - 27]], 2.4, { nodes: false });
  K.pool(lx + 6, lz + 40, 38, .5, [1, .75, .35]);

  // Team buses and stewards' rovers wait by the pads, and one rover drives the ring road round the wall.

  for (const [dx, dz, yw, c] of [[40, 176, .3, 0x5a3a96], [30, 190, .2, 0x9a2a30], [92, 214, 1.5, 0xd8a83a]]) rover(K, K, X + dx, at(X + dx, Z + dz), Z + dz, yw, { s: 1.5, color: c, load: c });
  F.put({ move: 'spin', to: new V(X, 0, Z), mrate: .008 }, S => { rover(S, K, X + 143, Y + .4, Z, 0, { s: 1.3, color: GOLD }); rover(S, K, X - 143, Y + .4, Z + 8, Math.PI, { s: 1.2 }); });

  // Pads for team shuttles, with two hoppers on them.

  [[70, 186, 17, 'emerald', 1], [116, 158, 13, 'ruby', 0], [112, 200, 13, 'white', 1]].forEach(([dx, dz, r, light, busy], i) => {
    const t = K.pad(X + dx, Z + dz, r, { light, mark: i ? 'cross' : 'h' });
    if (busy) hopper(K, K, X + dx, t + .25, Z + dz, .7 + i, { s: i ? 1 : 1.35, trim: GOLD });
    K.pool(X + dx, Z + dz, r * 1.7, .8, [.8, .88, 1]);
  });

  // Behind the dome: air tanks, radiator fins and the plant house.

  for (let i = 0; i < 6; i++) { const x = X - 40 + i * 16, z = Z - 176; K.can(new V(x, at(x, z) + 4, z - 12), new V(x, at(x, z) + 4, z + 12), { r: 5, light: 0 }); }
  for (let i = 0; i < 5; i++) { const x = X - 48 + i * 24, z = Z - 204; K.fin(x, at(x, z) + 3, z, 20, 7); for (const k of [-7, 7]) K.bar(P(x + k, -1, z), P(x + k, 3, z), .3); }
  K.dome(X + 66, Z - 182, 15, { type: 'hex', ring: .8, locks: 1 });
  K.tube([[X, Z - 121], [X, Z - 160]], 3, { nodes: false, windows: true });
  K.pool(X, Z - 158, 60, .7);

  // The tube-lev stop toward Lunacent, and the corridor port toward Harriman Dome.

  const sx = X + 194, sz = Z + 104;
  K.box(sx, at(sx, sz) - .6, sz, 40, 2.6, 15, { color: HUE.crete, kind: 2, yaw: Math.atan2(875, 1500) });
  K.bar(P(sx - 16, 5, sz - 9.3), P(sx + 16, 5, sz + 9.3), 5.2, { color: WHITE, gloss: .4, kind: 2, seg: 18, open: true });
  for (const h of [-3.4, 3.4]) K.bar(P(sx - 14.7 - h * .5, 7.6, sz - 8.6 + h * .9), P(sx + 14.7 - h * .5, 7.6, sz + 8.6 + h * .9), .5, { color: GOLD, glow: 1.8, open: false });
  K.tube([[X + 105, Z + 60], [sx - 20, sz - 11.6]], 3, { windows: true, nodes: false });
  K.pool(sx, sz, 40, .6);
  K.tube([[X + 121, Z + 30], [X + 160, Z + 30], [X + 238, Z + 8]], 2.6, { windows: true });
  K.lock(X + 243, Z + 8, face(1, 0), { s: 1.1 });
  K.pool(X, Z + 150, 60, .2, [1, .82, .52]);
  ring(14, a => K.pool(X + Math.cos(a) * 128, Z + Math.sin(a) * 128, 34, .18, [1, .84, .58]));

  // ---------- the game ----------

  // Every player hops from mark to mark in long ballistic arcs under lunar gravity. The ball flies from the hand of
  // one player to the place where the next one will be. Every fourth pass goes through a hoop. All of it is a function of the clock.

  const h1 = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const mark = (i, k, o) => { const a = h1(i * 7.3 + k * 1.9) * TAU, r = 48 * Math.sqrt(h1(i * 3.1 + k * 5.7)); return o.set(Math.cos(a) * r, 0, Math.sin(a) * r); };
  const m0 = new V(), m1 = new V(), T = i => 6.6 + 3.6 * h1(i + 50);
  const player = (i, t, o) => {
    const s = t / T(i) + h1(i + 9) * 40, k = Math.floor(s), u = Math.min(1, (s - k) / .9), fl = T(i) * .9;
    mark(i, k, m0); mark(i, k + 1, m1);
    return o.lerpVectors(m0, m1, u).set(o.x, G * fl * fl / 2 * u * (1 - u) + 1.1, o.z);
  };
  const PASS = 5, b0 = new V(), b1 = new V(), who = k => Math.floor(h1(k * 2.7) * N);
  const end = k => h1(Math.floor(k / 4) * 5.1 + .7) < .53 ? 1 : -1, stop = (k, o) => ((k % 4) + 4) % 4 === 3 ? o.set(end(k) * 50, 15, 0) : player(who(k), k * PASS, o);
  const ball = (t, o) => { const k = Math.floor(t / PASS), u = t / PASS - k; stop(k, b0); stop(k + 1, b1); return o.lerpVectors(b0, b1, u).set(o.x, o.y + G * PASS * PASS / 2 * u * (1 - u), o.z); };

  const one = new THREE.Matrix4(), squad = K.copies(S => {
    const c = 0xffffff;
    S.box(0, -.4, 0, .75, 1, .5, { color: c, glow: .9 }); S.box(0, .65, 0, .4, .42, .42, { color: 0xffffff, glow: 1.2 });
    for (const k of [-1, 1]) { S.beam(new V(k * .3, .5, 0), new V(k * 1.15, .9, .35), .22, .22, { color: 0xffffff, glow: .8 }); S.beam(new V(k * .2, -.3, 0), new V(k * .35, -.9, -1), .28, .28, { color: c, glow: .9 }); }
  }, Array.from({ length: N }, () => one), { moving: true });
  for (let i = 0; i < N; i++) squad.setColorAt(i, new THREE.Color(i < TEAM ? HB : JIN));
  const orb = K.part(S => S.add(ico(1, 2), { color: 0xfff2c0, glow: 4 }));
  const tails = trails(K, [...Array.from({ length: N }, (_, i) => i < TEAM ? 0xa58cff : 0xff8a78), 0xfff0b8], 24), O = new V(X, Y - DEEP, Z);

  // A goal lets confetti fall under the crown for ten seconds and sends a ring of light down the glass. Goals fall 15 seconds into every 20.

  const paper = embers(K, Array.from({ length: 340 }, (_, i) => { const a = rnd() * TAU, r = 58 * Math.sqrt(rnd()), v = rnd() * 1.6; return { p: new V(X + Math.cos(a) * r, Y + 30 + rnd() * 12, Z + Math.sin(a) * r), v: [Math.cos(a * 3) * v, .5 + rnd() * 2.6, Math.sin(a * 3) * v], period: 20, phase: 5 - rnd() * 2.2, life: 7 + rnd() * 3.5, size: .9, rgb: [[1.5, .8, .1], [.8, .4, 2], [2, .3, .3], [1.6, 1.5, 1.3]][i % 4] }; }));
  const shock = new THREE.Mesh(new THREE.TorusGeometry(1, .012, 5, 96).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); shock.userData.noShadow = true; K.group.add(shock);
  const TONE = [new THREE.Color(1.1, .7, 2), new THREE.Color(2, .5, .45)];
  const p = new V(), p2 = new V(), q4 = new THREE.Quaternion(), sc = new V(), AX = new V(0, 1, 0);
  let last_ = -1, shown = -1, hb = 0, jnt = 0;
  await K.rest();
  F.done(9000); A.done(9000);
  return {
    update(t, dt, cam, d, off) {
      const on = d < 2600;
      F.show(d); A.show(d); drum.visible = d < 4000;
      for (const m of [squad, orb, tails.mesh, paper]) m.visible = on;
      shock.visible = false;
      if (!on) return;
      const grow = 1.6 + 1.7 * THREE.MathUtils.smoothstep(off, 160, 700);
      for (let i = 0; i <= N; i++) {
        const f = i < N ? s => player(i, s, p) : s => ball(s, p);
        f(t + .1); p2.copy(p); f(t);
        spots[i].set(p.x, p.z, p.y, 1);
        if (i < N) { q4.setFromAxisAngle(AX, Math.atan2(p2.x - p.x, p2.z - p.z)); squad.setMatrixAt(i, one.compose(p.add(O), q4, sc.setScalar(grow))); } else { orb.position.copy(p).add(O); orb.scale.setScalar(.75 * grow); }
        tails.put(i, (j, o) => (i < N ? player(i, t - j * .22, o) : ball(t - j * .13, o)).add(O), cam, (i < N ? .26 : .42) * grow);
      }
      squad.instanceMatrix.needsUpdate = true;

      // The goals so far this game, thirty to a game. A goal flashes its hoop, the board and the stands.

      const n = Math.floor((t / PASS + 1) / 4), hit = (n * 4 - 1) * PASS, side = end(n * 4 - 1), sec = Math.floor(t);
      if (n !== last_) { last_ = n; hb = 2; jnt = 1; for (let i = 0; i < n % 30; i++) end(Math.floor(n / 30) * 120 + i * 4 + 3) > 0 ? hb++ : jnt++; if (n > 0) { mat.userData.uniforms.uGoal.value.set(hit, side > 0 ? 0 : 1, side > 0 ? 0 : Math.PI, 0); F.kick(side > 0 ? 0 : 1, hit); } }
      const goal = n > 0 && t - hit < 4, w = (t - hit) / 2.4;
      if (n > 0 && w < 1) { const b = Math.PI / 2 * (1 - w) + .02; shock.visible = true; shock.position.set(X, G0.top + G0.H * Math.sin(b) + .6, Z); shock.scale.set((R + .8) * Math.cos(b), 60, (R + .8) * Math.cos(b)); shock.material.color.copy(TONE[side > 0 ? 0 : 1]).multiplyScalar((1 - w) * 1.6); }
      if (sec !== shown) { shown = sec; const c = 900 - sec % 900; board(String(hb), String(jnt), `${String(Math.floor(c / 60)).padStart(2, '0')}:${String(c % 60).padStart(2, '0')}`, goal && (sec % 2 ? '#7a4af0' : '#ffb020')); }
    },
  };
}
