// A sealed side branch of the loop's bore. Old rails cross a cut in the rock and end at a bulkhead in its far corner.
// Branch 7, the cut, its closing and its signs are INVENTED. The file's first half holds workings(), which
// foundations.js, seam.js and lavatube.js use, and STRATA, which land/loop.js uses.

import * as THREE from 'three';
import { PLAN } from '../layout.js';
import { ridePath } from '../ride-path.js';
import { atOnce, face, HUE, joined, paced, stand } from '../kit.js';
import { ico } from '../solid.js';

const V = THREE.Vector3, { sin, cos, sqrt, max, min, abs, floor, PI, hypot } = Math, TAU = PI * 2;
export const BORE = 6.4;

// ---------- old workings: local space, light and rock ----------

// Local meters: x along the ride from the anchor, y up from the tube's center, z out to the hint's side. place() bends
// local shapes along the loop's curve. o.lift raises all of them.
//
// Look kinds on top of the kit's: 20 raw rock, 21 bored rock with drill grooves, 22 cut concrete, 23 rusted steel,
// 24 dust, 25 a porthole with a light that passes behind it, 26 a lamp that flickers.

// The rock itself, shared with the bore (land/loop.js). It needs cell() from the kit.

export const STRATA = `
  float vn(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(cell(i), cell(i + vec2(1., 0.)), f.x), mix(cell(i + vec2(0., 1.)), cell(i + 1.), f.x), f.y); }
  float stones(vec2 p, float px) {
    vec2 i = floor(p), f = p - i - .3 - .4 * vec2(cell(i), cell(i + 7.));
    float a = atan(f.y, f.x) * 2. + i.x * 3., r = length(f * vec2(.8 + .5 * cell(i + 1.), 1.2)) + .03 * sin(a) + .02 * sin(a * 2.3 + 1.);
    return smoothstep(.03 + px, -.01, r - .06 - .28 * pow(cell(i + 3.), 3.)) * (1. - smoothstep(.3, 1., px));
  }

  // Layers of gray dust, tan breccia and dark basalt. a runs along the wall, y up it.

  vec3 strata(float a, float y, vec2 w, float px) {
    float l = y + a * .05 + 2.6 * vn(vec2(a * .045, y * .08)) + .5 * vn(vec2(a * .4, y * .9)) + .12 * vn(vec2(a * 2.6, y * 3.));
    float h = l / 1.35, id = floor(h), f = h - id, r = cell(vec2(id, 5.)), t = .72 + .5 * cell(vec2(id, 11.));
    float tan_ = step(.34, r) * step(r, .68), dark = step(r, .34), fine = 1. - smoothstep(.1, .6, px);
    vec3 c = mix(vec3(.23, .225, .22), vec3(.31, .222, .14), tan_) * t;
    c = mix(c, vec3(.05, .052, .06) * (.7 + .8 * t), dark);
    c *= 1. - .35 * fine * step(.5, vn(vec2(a * .22, l * 5.5))) * (1. - tan_);
    vec2 q = w + vec2(0., .6 * vn(w * .4));
    c = mix(c, mix(vec3(.4, .37, .33), vec3(.09, .085, .085), step(.5, cell(floor(q * 1.7) + 4.))) * (.7 + .5 * vn(q * 6.)), stones(q * 1.7, px * 1.7) * (tan_ * .9 + dark * .25));
    c = mix(c, vec3(.36, .34, .31), stones(q * 5.3, px * 5.3) * .5 * tan_);
    c *= 1. - .55 * smoothstep(.1, .0, f) * fine;
    return c * (.72 + .56 * vn(q * 1.3)) * (1. + fine * (.3 * vn(vec2(q.x + q.y * .6, q.y - q.x * .6) * 9.) + .3 * vn(vec2(q.x - q.y * .4, q.y + q.x * .4) * 21.) - .3));
  }`;

const GLSL = `
  varying vec3 vP; uniform vec3 uCam; uniform mat3 uF;
  float stutter() { return step(.18, cell(vec2(floor(uTime * 9.), 3.))) * step(.3, fract(uTime * .23)) * .8 + .2; }
${STRATA}`;

const v3 = p => `vec3(${p.map(n => (+n).toFixed(3)).join(',')})`;

// lamps: { p, c, r, on, dir, cone }, c linear color times strength, r its reach, on a GLSL factor. hoops is the light the
// bore itself gives. Past the reach of its lamps a wall fades to fog.

function shade({ lamps, hoops, fog, haze, peep, glsl = '', lift = 0 }) {
  return `
    vec3 n = normalize(uF * vWN + vec3(0., 1e-5, 0.)) * (gl_FrontFacing ? 1. : -1.), eye = uCam - vP, own_ = own * vLook.y * (vLook.w > 25.5 ? stutter() : step(vLook.w, 24.5)), L = vec3(0.), H = vec3(0.);
    float far = length(eye), up = n.y, px = max(length(fwidth(vP)), 1e-4), k = floor(vLook.w + .5), gl = vLook.z;
    eye /= far;
    vec3 alb = diffuseColor.rgb;
    vec2 wall = abs(n.y) > .75 ? vP.xz : vec2(abs(n.x) > abs(n.z) ? vP.z + 31. : vP.x, vP.y);
    if (k > 19.5 && k < 21.5) {
      alb = strata(abs(n.y) > .75 ? vP.x : wall.x, vP.y + (abs(n.y) > .75 ? vP.z * .15 : 0.), wall, px) * own * 1.35;
      if (k > 20.5) {
        float arc = atan(vP.y, vP.z), g = fract(vP.x / .62 + arc * .32), fade = 1. - smoothstep(.1, .5, px);
        n.x += (g - .5) * .9 * fade; n = normalize(n);
        alb *= 1. - .4 * fade * smoothstep(.12, .0, min(g, 1. - g));
      } else { n = normalize(n + (1. - smoothstep(.05, .4, px)) * .8 * (vec3(vn(wall * 2.1), vn(wall * 2.1 + 9.), vn(wall * 2.1 + 19.)) - .5)); }
      gl = .15 + .6 * step(.985, cell(floor(wall * 9.))) * (1. - smoothstep(.03, .12, px));
    } else if (k > 21.5 && k < 22.5) {
      vec2 q = wall * 3.1;
      alb = own * (.75 + .5 * vn(wall * .7)) * (.85 + .3 * vn(wall * 9.));
      alb = mix(alb, mix(vec3(.12, .115, .11), vec3(.46, .42, .37), cell(floor(q) + 2.)), .75 * stones(q, px * 3.1));
      alb *= mix(vec3(1.), vec3(.62, .4, .26), smoothstep(.55, .8, vn(vec2(wall.x * 2.4, wall.y * .22))) * .7);
    } else if (k > 22.5 && k < 23.5) {
      float r = vn(wall * 1.7) * .6 + vn(wall * 6.3) * .4;
      alb = mix(own, mix(vec3(.2, .075, .03), vec3(.36, .15, .06), vn(wall * 14.)), smoothstep(.34, .62, r));
      gl *= 1. - smoothstep(.34, .6, r);
    } else if (k > 23.5 && k < 24.5) alb = own * (.8 + .3 * vn(vP.xz * .9)) * (.9 + .2 * vn(vP.xz * 7.));
    if (k < 19.5 || k > 21.5 && k < 23.5) {
      alb *= .62 + .55 * vn(wall * .8 + 3.) * (.7 + .6 * vn(vec2(wall.x * 4., wall.y * .5)));
      alb = mix(alb, vec3(.25, .24, .23), .75 * smoothstep(.55, .95, up) * (.4 + .6 * vn(vP.xz * 2.)));
    }
    { float d = length(vP.yz), nd = -dot(n.yz, vP.yz) / max(d, .1), e = max(d - 4., 0.); L += ${v3(hoops)} * (.3 + .7 * max(nd, 0.)) / (1. + e * e * .05) * (.72 + .28 * cos((vP.x + uHoop) * .5236)); }
    { vec3 d = uCam - vP; float r = length(d); L += vec3(1., .93, .82) * .75 * max(dot(n, d) / r, 0.) * smoothstep(-.1, .5, -d.x / r) / (1. + r * r * .006) * smoothstep(95., 25., r); }
    ${lamps.map(({ p: [lx, ly, lz], c, r, on = '1.', dir, cone = .5 }) => `{
      vec3 d = ${v3([lx, ly + lift, lz])} - vP; float r = length(d); d /= max(r, .01);
      float a = ${on} * smoothstep(${(r * 1.8).toFixed(1)}, 0., r) / (1. + r * r * ${(9 / r / r).toFixed(5)})${dir ? ` * smoothstep(${(cone - .22).toFixed(3)}, ${(cone + .12).toFixed(3)}, dot(-d, normalize(${v3(dir)})))` : ''};
      L += ${v3(c)} * a * (.12 + .88 * max(dot(n, d), 0.));
      H += ${v3(c)} * a * gl * pow(max(dot(n, normalize(d + eye)), 0.), 24.);
    }`).join('\n    ')}
    vec3 c = own_ + alb * (L + ${v3(fog)} * 2.2) + H * 1.6;
    if (k > 24.5 && k < 25.5) {
      float s = fract(uTime / 11.) * 11., x = vP.x * .45 + vP.z - (${(peep ?? 0).toFixed(2)} + .75 * s);
      c = vec3(.012, .014, .018) + vec3(1., .8, .5) * 1.7 * exp(-x * x * 2.) * smoothstep(0., .5, s) * smoothstep(4., 3., s) + H;
    }
    ${glsl}
    if (!(c.r + c.g + c.b < 50.)) c = vec3(0.);
    totalEmissiveRadiance = mix(${v3(fog)}, c, exp(-far * ${haze.toFixed(4)}));`;
}

function* surface(nu, nv, f, cut = null) {
  const g = new THREE.BufferGeometry(), pos = [], idx = [];
  for (let i = 0; i <= nu; i++) { for (let j = 0; j <= nv; j++) pos.push(...f(i / nu, j / nv)); if (i % 4 === 3) yield; }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const p = i * (nv + 1) + j, q = p + nv + 1;
    if (!cut?.([0, 1, 2].map(k => (pos[p * 3 + k] + pos[(q + 1) * 3 + k]) / 2))) idx.push(p, q, p + 1, p + 1, q, q + 1);
  }
  yield;
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  yield;
  return g;
}

// workings() makes the frame and the materials alone. open(K) then starts the hall in a kit. stands are its stand-ins
// (kit.js).

export function workings(K, a, o) {
  const path = a.path ?? ridePath(PLAN, K.at), B = a.bore ?? BORE, { lift = 0 } = o, S0 = -90, N = 100, F = [];
  let D = null;
  for (let i = 0; i < N; i++) {
    const p = path.sample(a.s + S0 + i * 2), d = new V(...p.dir), r = new V(-d.z, 0, d.x).normalize(), u = r.clone().cross(d);
    F.push([new V(p.x, p.y, p.z), d, u, r.multiplyScalar(a.side)]);
  }
  const spot = (x, y, z, w = 1) => {
    const k = max(0, min(N - 1.001, (x - S0) / 2)), i = floor(k), f = k - i, A = F[i], C = F[i + 1], q = new V();
    if (w) q.copy(A[0]).lerp(C[0], f).addScaledVector(A[1], x - S0 - k * 2); else q.addScaledVector(A[1], x);
    return q.addScaledVector(A[2], y + lift).addScaledVector(A[3], z * (1 - f)).addScaledVector(C[3], z * f);
  };
  const at = i => max(0, min(N - 1, Math.round((i - S0) / 2)));
  const turn = (x, dx, dy, dz) => { const [, d, u, r] = F[at(x)]; return new V().addScaledVector(d, dx).addScaledVector(u, dy).addScaledVector(r, dz); };

  // Bends a merged geometry. On the left side the frame is mirrored, so its triangles turn round.

  function* place(g) {
    const p = g.attributes.position, n = g.attributes.normal, local = p.array.slice(), q = p.array, m = n.array;
    for (let i = 0; i < p.count; i++) {
      const j = i * 3;
      if (i % 600 === 599) yield;
      if (!(m[j] * m[j] + m[j + 1] * m[j + 1] + m[j + 2] * m[j + 2] > .01)) { m[j] = m[j + 2] = 0; m[j + 1] = 1; }
      const w = spot(local[j], local[j + 1], local[j + 2]), t = turn(local[j], m[j], m[j + 1], m[j + 2]);
      q[j] = w.x - a.x; q[j + 1] = w.y - a.y; q[j + 2] = w.z - a.z; m[j] = t.x; m[j + 1] = t.y; m[j + 2] = t.z;
    }
    yield;
    if (lift) for (let i = 1; i < local.length; i += 3) local[i] += lift;
    g.setAttribute('aP', new THREE.BufferAttribute(local, 3));
    if (a.side < 0) for (const t of Object.values(g.attributes)) { const e = t.array, z = t.itemSize; for (let i = 0; i < t.count; i += 3) for (let k = 0; k < z; k++) { const b = (i + 1) * z + k, c = (i + 2) * z + k, h = e[b]; e[b] = e[c]; e[c] = h; } }
    return g;
  }

  const [, d0, u0, r0] = F[at(0)], uniforms = { uCam: { value: new V(-60, 0, 0) }, uF: { value: new THREE.Matrix3().set(d0.x, d0.y, d0.z, u0.x, u0.y, u0.z, r0.x, r0.y, r0.z) }, uHoop: { value: a.s } };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.userData.uniforms = uniforms;
  K.deepLit(mat, { look: true, key: `old ${o.key}`, head: `uniform float uHoop; ${GLSL}`, emit: shade(o) });
  const was = mat.onBeforeCompile;
  mat.onBeforeCompile = s => { was(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aP; varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = aP;'); };

  // Light in the dusty air: cones and halos (aK 0, 1) and drifting motes (2). They add to the picture.

  const air = { pos: [], uv: [], col: [], k: [] };
  const airMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute vec2 aUv; attribute vec3 aCol; attribute vec2 aK; uniform float uTime; varying vec2 vUv; varying vec3 vCol; varying float vK;
      void main() {
        vUv = aUv; vK = aK.x; vec3 p = position; float t = uTime * .12 + aK.y * 40.;
        if (aK.x > 1.5) p += vec3(sin(t), .6 * sin(t * .7 + 2.), cos(t * .9)) * .9;
        vec4 v = modelViewMatrix * vec4(p, 1.);
        if (aK.x > .5) v.xy += aUv * (aK.x > 1.5 ? .022 + .02 * aK.y : aK.y);
        vCol = aCol * (aK.x > 1.5 ? smoothstep(1., 5., -v.z) * smoothstep(60., 20., -v.z) * (.6 + .4 * sin(t * 5.)) : 1.);
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv; varying vec3 vCol; varying float vK;
      void main() {
        float a = vK > .5 ? pow(max(1. - length(vUv), 0.), 2.) : pow(max(1. - abs(vUv.x), 0.), 1.4) * pow(max(1. - vUv.y, 0.), 1.6) * smoothstep(0., .06, vUv.y);
        gl_FragColor = vec4(vCol * a, 1.);
      }`,
  });
  const sprite = (p, c, k, w) => { const q = spot(...p); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { air.pos.push(q.x - a.x, q.y - a.y, q.z - a.z); air.uv.push(x, y); air.col.push(...c); air.k.push(k, w); } };

  const W = {
    B, spot, turn, uniforms, mat,
    stands: [stand(mat, { position: 3, normal: 3, color: 3, aLook: 4, aP: 3 }), stand(airMat, { position: 3, aUv: 2, aCol: 3, aK: 2 })],
    open(kit) { K = kit; D = W.D = K.deep(); return W; },
    halo: (p, c, r) => sprite(p, c, 1, r),
    mote: (p, c) => sprite(p, c, 2, K.rnd()),

    // A cone of light from p along d: planes through its axis.

    cone(p, d, L, r, c, n = 5) {
      const e = new V(...d).normalize(), s = new V(e.y, -e.x, 0); if (s.lengthSq() < .01) s.set(0, e.z, -e.y); s.normalize();
      const t = new V().crossVectors(e, s), o0 = new V(...p);
      for (let i = 0; i < n; i++) {
        const f = i / n * PI, g = s.clone().multiplyScalar(cos(f)).addScaledVector(t, sin(f)), q = (x, y) => o0.clone().addScaledVector(e, L * y).addScaledVector(g, x * (.12 + (r - .12) * y));
        for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { const w = spot(...q(x, y).toArray()); air.pos.push(w.x - a.x, w.y - a.y, w.z - a.z); air.uv.push(x, y); air.col.push(...c.map(v => v / n * 2)); air.k.push(0, 0); }
      }
    },

    // A bent sheet of nu by nv cells through f(u, v) = [x, y, z], u and v from 0 to 1, with smooth normals.

    sheet: (S, nu, nv, f, o) => S.add(atOnce(surface(nu, nv, f)), o),

    // The same for a large sheet, in short steps. cut([x, y, z]) leaves out the cells with their middle there.

    async wide(S, nu, nv, f, o, cut) { S.add(await paced(surface(nu, nv, f, cut), K.rest), o); await K.rest(); },

    // An arch round the x axis at x, w wide, between the radii r0 and r1 and the angles t0 and t1. at(t, r) = [y, z].

    arch(S, x, w, r0, r1, t0, t1, n, at, o) {
      const f = (a, b, c, d) => W.sheet(S, 1, n, (u, v) => { const [y, z] = at(t0 + (t1 - t0) * v, b + (d - b) * u); return [x + (a + (c - a) * u) * w / 2, y, z]; }, o);
      f(-1, r0, 1, r0); f(-1, r0, -1, r1); f(1, r0, 1, r1);
    },

    // Turns shapes into one mesh of the old workings. pivot is the local point the mesh moves about. flush() does the
    // same in short steps.

    mesh: (S, pivot) => atOnce(W.steps(S, pivot)),
    flush: S => paced(W.steps(S), K.rest),
    * steps(S, pivot = null) {
      const parts = S.parts.splice(0);
      yield;
      const g = yield* joined(parts);
      yield;
      yield* place(g);
      const m = new THREE.Mesh(g, mat);
      m.position.set(a.x, a.y, a.z);
      if (pivot) { const p = spot(...pivot); g.translate(a.x - p.x, a.y - p.y, a.z - p.z); m.position.copy(p); }
      D.group.add(m);
      return m;
    },

    // A sign on the local point p, facing the local direction (dx, dz).

    sign(text, p, [dx, dz], { back = null, ...o }) {
      const f = turn(p[0], dx, 0, dz), w = D.letters(text, { at: spot(...p), yaw: face(f.x, f.z), ...o });
      if (back !== null) D.box(p[0] + dx * .06, p[1] - o.size * .9, p[2] + dz * .06, w + o.size * .8, o.size * 1.8, .06, { yaw: face(dx, dz), color: back, gloss: .3 });
    },
    lamp(p, c, o) { D.beacon(spot(...p), c, o); },

    // A person in a pressure suit, 1.9 m tall. bend leans the trunk, arm lifts the right arm (radians).

    person(S, x, y, z, yaw, { suit = 0xd8d2c4, trim = 0xd9702c, bend = 0, arm = .3, glow = 1.6 } = {}) {
      const c = cos(yaw), s = sin(yaw), q = (r, h, f) => new V(x + c * r - s * f, y + h, z + s * r + c * f), o = { color: suit, gloss: .2 }, t = (r, h, f) => q(r, .95 + (h - .95) * cos(bend) - f * sin(bend), f * cos(bend) + (h - .95) * sin(bend));
      for (const e of [-1, 1]) {
        S.bar(q(e * .14, .08, 0), q(e * .13, .52, .05), .1, { ...o, seg: 7, open: false }).bar(q(e * .13, .5, .05), q(e * .11, .98, 0), .125, { ...o, seg: 7, open: false });
        S.box(q(e * .14, 0, .05).x, y, q(e * .14, 0, .05).z, .19, .13, .34, { yaw, color: 0x3c3a38 });
        const w = e > 0 ? arm : .25, el = t(e * .36, 1.2 + .1 * w, .1 + .1 * w), ha = t(e * .3, 1.0 + .5 * w, .2 + .35 * min(w, 1));
        S.bar(t(e * .27, 1.46, 0), el, .085, { ...o, seg: 6, open: false }).bar(el, ha, .075, { ...o, seg: 6, open: false }).add(ico(.085, 1), { color: 0x3c3a38, at: ha });
      }
      S.bar(t(0, .92, 0), t(0, 1.52, 0), .2, { ...o, r1: .25, seg: 10, open: false }).bar(t(0, 1.0, 0), t(0, 1.07, 0), .225, { color: trim, seg: 10, open: false });
      S.beam(t(0, 1.05, -.26), t(0, 1.62, -.26), .42, .24, { color: 0x8d8f8e, gloss: .4 }).beam(t(.12, 1.3, .24), t(-.12, 1.3, .24), .12, .08, { color: trim });
      S.add(ico(.19, 2), { ...o, at: t(0, 1.74, 0) }).add(ico(.155, 2), { color: 0xffc27a, glow: glow * .35, gloss: 1, at: t(0, 1.74, .07) });
      for (const e of [-1, 1]) S.box(t(e * .17, 1.8, .08).x, t(0, 1.76, 0).y, t(e * .17, 1.8, .08).z, .04, .05, .06, { yaw, color: HUE.white, glow: glow * 1.6 });
      return t(0, 1.8, .2);
    },

    // Finishes the air and follows the camera.

    done(tick) {
      if (air.pos.length) {
        const g = new THREE.BufferGeometry();
        for (const [n, k, z] of [['position', 'pos', 3], ['aUv', 'uv', 2], ['aCol', 'col', 3], ['aK', 'k', 2]]) g.setAttribute(n, new THREE.Float32BufferAttribute(air[k], z));
        const m = new THREE.Mesh(g, airMat);
        m.position.set(a.x, a.y, a.z); m.renderOrder = 3; m.frustumCulled = false;
        D.group.add(m);
      }
      D.group.traverse(m => { m.userData.noShadow = true; });
      const O = new V(a.x, a.y, a.z), c = new V();
      return { update(t, dt, cam) {
        const near = cam ? cam.position.distanceTo(O) < 400 : true;
        D.group.visible = near;
        if (!near) return;
        airMat.uniforms.uTime.value = t;
        if (cam) {
          c.copy(cam.position).sub(O);
          const x = c.dot(d0);
          let i = at(x); for (let k = 0; k < 3; k++) i = max(0, min(N - 1, i + Math.round(c.copy(cam.position).sub(F[i][0]).dot(F[i][1]) / 2)));
          c.copy(cam.position).sub(F[i][0]);
          uniforms.uCam.value.set(S0 + i * 2 + c.dot(F[i][1]), c.dot(F[i][2]), c.dot(F[i][3]));
        }
        tick?.(t, dt);
      } };
    },
  };
  return W;
}

// ---------- the sealed branch ----------

export const OPEN = { len: 120, sides: 'right', lo: -2.3, hi: 5.8 };

// The branch lies LIFT above the loop's bore, so its floor meets the walkway. Heights below count from its own center.
// It leaves the loop at XJ and runs at SLANT across a cut in the rock to the bulkhead at END.

const LIFT = 1.1, TOP = OPEN.hi - LIFT, FLOOR = OPEN.lo - LIFT, R = 5, SLANT = .3, E = 1 / hypot(1, SLANT);
const HALF = OPEN.len / 2, XJ = 2 - HALF, END = 92, axis = x => SLANT * (x - XJ);

// The cut runs from C0 to C1 along the ride. Its floor reaches BACK(x) from the bore and its vault HIGH(x) over the
// floor. Both shrink to nothing at the ends. workings() follows the track from -90 to 108.

const C0 = -90, C1 = 107;
const ramp = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const BACK = x => 44 + 15 * ramp(-30, 85, x) + 2.5 * sin(x * .045 + 1), HIGH = x => 17 + 3 * ramp(20, 85, x) + 1.5 * sin(x * .06 + 2);
const ends = x => sqrt(max(0, 1 - (max(0, C0 + 20 - x) / 20) ** 2 - (max(0, x - C1 + 11) / 11) ** 2));

// A point in front of the bulkhead: b across the branch, y up, f back toward the loop.

const P = (b, y, f) => { const x = END - 1.2 - f * E; return new V(x - b * SLANT * E, y, axis(x) + b * E); };

// The board by the back wall and the lamp on its pole, which faces it.

const SIGN = { x: 52, z: BACK(52) - 5, dx: -.42, dz: -.907 }, SIGN_LAMP = [SIGN.x + SIGN.dx * 5, 4.1, SIGN.z + SIGN.dz * 5], POLE = [15, 28.5], SHELTER = [7, 34];

// Two high-bay lamps under the vault still burn: [x, z, drop below the rock].

const BAYS = [[-12, 22, 3.2], [46, 30, 3.4]];

const bore = y => sqrt(max(BORE * BORE - (y + LIFT) ** 2, 0));

// The cut's cross-section at x: an ellipse from the lintel over the top and down to the floor at the back.

const zN = bore(TOP) + .1, hN = TOP - FLOOR;
const section = x => {
  const k = ends(x), back = zN + (BACK(x) - zN) * k, hy = hN + .3 + (HIGH(x) - hN - .3) * k, q = sqrt(1 - (hN / hy) ** 2), A = max((back - zN) / (1 + q), .05);
  return { A, hy, zc: back - A, t0: PI - Math.asin(hN / hy), back };
};
const roof = (x, z) => { const { A, hy, zc } = section(x); return FLOOR + hy * sqrt(max(0, 1 - ((z - zc) / A) ** 2)); };
const wallAt = (x, y) => { const { A, hy, zc } = section(x); return zc + A * sqrt(max(0, 1 - ((y - FLOOR) / hy) ** 2)); };
const bays = BAYS.map(([x, z, d]) => [x, roof(x, z) - d, z]);
export const prep = (K, a) => workings(K, a, {
  key: 'sealed', lift: LIFT, hoops: [.5, .62, .75], fog: [.0055, .0075, .0105], haze: .005, peep: .45 * (END - 1) + axis(END - 1) - 1.6,
  lamps: [
    { p: P(0, 3.6, .9).toArray(), c: [3.6, .52, .36], r: 22, on: '(.62 + .38 * sin(uTime * 1.5))' },
    { p: P(0, 9.4, 4).toArray(), c: [2.1, 1.85, 1.5], r: 20, dir: P(0, -1.5, -.5).sub(P(0, 9.4, 4)).toArray(), cone: .6 },
    { p: [0, 7, axis(0) + .6], c: [1.1, 1.25, 1.2], r: 18, on: 'stutter()' },
    { p: [POLE[0], FLOOR + 6.4, POLE[1]], c: [2.2, 1.25, .5], r: 22 },
    { p: SIGN_LAMP, c: [1.25, 1.42, 1.5], r: 15, dir: [SIGN.x - SIGN_LAMP[0], FLOOR + 3 - SIGN_LAMP[1], SIGN.z - SIGN_LAMP[2]], cone: .55 },
    ...bays.map((p, i) => ({ p, c: i ? [.5, .5, .47] : [.56, .5, .42], r: 42 })),
  ],
});

export default async function build(K, a, W = prep(K, a)) {
  const { rnd } = K, B = BORE;
  W.open(K);
  const { D: S } = W, concrete = { color: 0x9a948a, kind: 22 }, rust = { color: 0x6a6866, kind: 23, gloss: .5 };
  const steel = { color: 0x565d60, kind: 23, gloss: .5 }, pale = { color: 0x7d8078, kind: 2, gloss: .4 }, hazard = { color: HUE.hazard, kind: 7 };
  const bump = (x, y, z) => .22 * sin(x * .9 + y * 1.3) + .16 * sin(x * 2.1 - z * 1.7 + 2) + .1 * sin(y * 3.7 + x * 3.1);

  const vault = (x, v) => {
    const { A, hy, zc, t0 } = section(x), t = t0 - (t0 + .1) * v, c = cos(t), s = sin(t), n = hypot(hy * c, A * s) || 1, y = FLOOR + hy * s, z = zc + A * c;
    const k = ramp(0, .08, v) * min(1, A / 6) * (1.7 * sin(x * .071 + t * 4.1) * sin(x * .023 - t * 2.3 + 1) + .8 * sin(x * .19 + t * 9 + 2) + 1.4 * bump(x, y, z));
    return [x, y + k * A * s / n, max(z + k * hy * c / n, bore(min(y, TOP)) + .1)];
  };

  // Dust on the floor: low rolls, drifts at the back wall, against the headwall and over the turnout.

  const across = (x, z) => (z - axis(x)) * E, before = (x, z) => (END - 1.2 - x + SLANT * (axis(END - 1.2) - z)) * E;
  const dust = (x, z) => {
    const b = across(x, z), f = before(x, z), back = section(x).back;
    return FLOOR + .06 + .05 * sin(x * .8 + z) + .13 * (1 + sin(x * .09 + z * .05) * sin(z * .11 - x * .04)) * ramp(1.6, 4, abs(b)) * ramp(7, 11, z)
      + min(2.2, .9 * max(0, (z - back + 7) / 4) ** 2) * (.6 + .4 * sin(x * .35))
      + .75 * Math.exp(-(((f - 1.4) / 2.8) ** 2)) * (.6 + .4 * sin(z * .9 + 1)) * ramp(10, 7, abs(b))
      + .35 * ramp(XJ + 62, XJ + 36, x) * ramp(4.5, 1.5, abs(b));
  };

  // A sheet like W.sheet, cut along u into pieces that each bend in their own step. They share normals, so the cuts
  // do not show.

  const grid = async (nu, nv, f, cuts) => {
    const g = await paced(surface(nu, nv, f), K.rest), idx = g.index.array;
    return cuts.map(([a, b]) => { const h = new THREE.BufferGeometry(); h.setAttribute('position', g.attributes.position).setAttribute('normal', g.attributes.normal).setIndex(new THREE.BufferAttribute(idx.slice(a * nv * 6, b * nv * 6), 1)); return h; });
  };
  const flush = () => W.flush(S);

  // The cut: vault, floor, and the rock against the bore past both ends of the window.

  const rock = { color: 0xffffff, kind: 20 }, halves = await grid(88, 44, (u, v) => vault(C0 + (C1 - C0) * u, v), [[0, 44], [44, 88]]);
  S.add(halves[0], rock); await flush();
  S.add(halves[1], rock); await flush();
  await W.wide(S, 80, 24, (u, v) => {
    const x = C0 + (C1 - C0) * u, lo = abs(x) < HALF - .6 ? bore(FLOOR) - .1 : bore(FLOOR) + .3, z = lo + (max(section(x).back + 1, lo + .05) - lo) * v ** 1.4;
    return [x, dust(x, z), z];
  }, { color: 0x8f8a82, kind: 24 });
  for (const [x0, x1] of [[C0, .2 - HALF], [HALF - .2, C1]]) W.sheet(S, 10, 8, (u, v) => { const x = x0 + (x1 - x0) * u, y = FLOOR - .5 + (hN + .5) * v; return [x, y, bore(y) + .35 + .3 * bump(x, y, 0) * ramp(0, .2, v)]; }, { color: 0xffffff, kind: 20 });

  // The trim round the hole in the bore: a curb, a lintel and an arch at each end.

  const run = (y, z, w, h, o) => { for (let x = -HALF; x < HALF - .1; x += 6) S.box(x + 3, y, z, 5.94, h, w, o); };
  run(FLOOR - .3, bore(FLOOR) - .05, .5, .42, hazard);
  run(TOP - .25, zN, .7, .6, concrete);
  const rimT = [Math.asin(OPEN.lo / B), Math.asin(OPEN.hi / B)];
  for (const x of [-HALF, HALF]) W.arch(S, x, 1.2, B - .2, B + .5, ...rimT, 18, (t, r) => [r * sin(t) - LIFT, r * cos(t)], concrete);
  await flush();

  // Rails on ties. They rise out of the dust over the turnout and stop at a buffer before the door.

  const rail = (b, x) => { const z = axis(x) + b / E; return new V(x, max(FLOOR + .3, dust(x, z) - .16), z); };
  const stop = END - 1.2 - 6.2 * E;
  for (let x = XJ + 22; x < stop + 1; x += .85 + rnd() * .3) { const c = axis(x), p = q => new V(x - q * SLANT * E, FLOOR + .12, c + q * E); if (rnd() < .88) S.beam(p(-1.15 + rnd() * .1), p(1.15), .3, .2, { color: 0x4a4138, kind: 22 }); }
  for (const b of [-.75, .75]) for (let x = XJ + 21; x < stop - .1; x += 2) S.beam(rail(b, x), rail(b, min(x + 2, stop)), .08, .16, { ...rust, gloss: .8 });
  const yaw = Math.atan2(E, -SLANT * E), bx = (b, y, f, w, h, d, o = {}) => { const p = P(b, y, f); S.box(p.x, p.y, p.z, w, h, d, { yaw, ...o }); };
  const rod = (b, y, f, b1, y1, f1, r, o) => S.bar(P(b, y, f), P(b1, y1, f1), r, { seg: 8, open: false, ...o });
  const front = [-E, -SLANT * E], sign = (t, b, y, f, o) => W.sign(t, P(b, y, f).toArray(), front, o);

  // The buffer stop, with a helmet someone left on it.

  for (const e of [-1, 1]) { rod(e * .75, FLOOR, 5.2, e * .75, FLOOR + 1.25, 6, .09, rust); rod(e * .75, FLOOR, 4.2, e * .75, FLOOR + 1.2, 5.9, .07, rust); }
  bx(0, FLOOR + 1.05, 6.1, 2.3, .42, .28, { color: 0x9a2a22, kind: 7 });
  { const p = P(.45, FLOOR + 1.66, 6.1); S.add(ico(.2, 3), { color: 0xd8d2c4, gloss: .4, at: p }); S.add(ico(.165, 3), { color: 0x181410, gloss: 1, at: P(.42, FLOOR + 1.66, 6.18) }); bx(.45, FLOOR + 1.46, 6.1, .3, .07, .3, { color: 0xd9702c }); }

  // A tipped ore cart beside the rails.

  { const c = P(-2.35, FLOOR + .55, 13), g = new THREE.CylinderGeometry(1.25, .8, 1.15, 4, 1, true).rotateY(PI / 4).scale(1.35, 1, .8).rotateX(1.15).rotateY(.5); S.add(g, { color: 0xa8702c, kind: 23, gloss: .4, at: c });
    for (const e of [-1, 1]) for (const k of [-1, 1]) S.add(new THREE.CylinderGeometry(.3, .3, .12, 14).rotateX(.4), { ...rust, at: [c.x + e * .75, c.y + .5 + k * .3, c.z - 1 - k * .2] });
    for (let i = 0; i < 22; i++) S.add(ico(.1 + rnd() * .22, 0), { color: 0xffffff, kind: 20, at: [c.x + rnd() * 2.6 - 1.3, FLOOR + .2, c.z + .6 + rnd() * 1.6] }); }

  // The junction board, a 7 on a post where the rails leave the loop, and a signal that still shows red.

  { const x = XJ + 9, z = 9.6; S.bar(new V(x, FLOOR, z), new V(x, FLOOR + 3.9, z), .08, { ...rust, seg: 6 }); S.box(x + .06, FLOOR + 2.2, z, .08, 1.9, 1.5, { color: 0x2c3438, gloss: .3 }); W.sign('7', [x - .08, FLOOR + 3.15, z], [-1, 0], { size: 1.25, color: 0xe8e2d2, glow: .25 }); }
  { const x = XJ + 30, z = axis(x) + 4.4, y = FLOOR + 6.2;
    S.bar(new V(x, FLOOR - .1, z), new V(x, y + .9, z), .11, { ...steel, seg: 8 }).box(x - .05, y - 1, z, .4, 1.9, .62, { color: 0x24272a, gloss: .4 });
    for (const [k, c, g] of [[.5, 0xff2a1a, 1.4], [-.3, 0x303438, 0]]) S.drum(x - .27, y + k - .18, z, .2, .2, .36, { seg: 12, color: c, glow: g }).box(x - .3, y + k + .2, z, .3, .06, .52, { color: 0x24272a });
    W.lamp([x - .32, y + .5, z], 0xff3a22, { size: .2, mode: 'steady' });
    S.box(x - 1.4, dust(x - 1.4, z - 1.6) - .1, z - 1.6, .5, .5, .4, steel).bar(new V(x - 1.4, FLOOR + .3, z - 1.6), new V(x - 1.75, FLOOR + 1.25, z - 1.6), .04, { color: HUE.hazard, seg: 5 }); }

  await K.rest();

  // ---------- the bulkhead ----------

  S.add(new THREE.CylinderGeometry(R + .3, R + .3, .5, 40).rotateZ(PI / 2).rotateY(-Math.atan(SLANT)), { ...steel, at: P(0, 0, -.6) });
  const ringBox = (n, r, w, h, d, f, o, skip = () => false) => { for (let i = 0; i < n; i++) { const t = i / n * TAU, y = r * sin(t); if (y < FLOOR + .1 || skip(t)) continue; const t1 = (i + 1) / n * TAU; S.beam(P(r * cos(t), y, f), P(r * cos(t1), r * sin(t1), f), d, h, o); } };
  ringBox(36, 4.65, 1, .75, .8, .1, concrete);
  ringBox(36, 4.15, 1, .28, .36, .45, hazard);
  for (let i = 0; i < 40; i++) { const t = i / 40 * TAU, y = 4.62 * sin(t); if (y > FLOOR + .2) rod(4.62 * cos(t), y, .45, 4.62 * cos(t), y, .66, .1, { color: 0x3c3e40, gloss: .6, seg: 6 }); }

  // Girders on the wall, then the door: a leaf with a striped border, dogs, a wheel and two portholes.

  for (const b of [-3.3, -2.62, 2.62, 3.3]) { bx(b, FLOOR, -.12, .1, 6.9 - (abs(b) > 3 ? 1.2 : 0), .5, steel); bx(b, FLOOR, .16, .36, 6.9 - (abs(b) > 3 ? 1.2 : 0), .08, steel); }
  for (const y of [-2.2, -.6, 1, 2.5]) for (const e of [-1, 1]) bx(e * 3.2, y, -.05, 1.5, .24, .34, steel);
  bx(0, 2.62, -.1, 5.4, .5, .7, steel); bx(0, 3.12, .1, 5.6, .1, .9, steel);
  bx(0, FLOOR, -.2, 4.7, 5.95, .6, hazard);
  bx(0, FLOOR + .3, .06, 4.0, 5.35, .36, { color: 0x8b8a7e, kind: 23, gloss: .4 });
  for (const y of [-1.75, 1.05]) bx(0, y, .3, 3.9, .2, .16, pale);
  for (const e of [-1, 1]) {
    for (const y of [-2.7, -1.2, .3, 1.8]) { bx(e * 2.18, y, .28, .75, .34, .26, { color: 0x34383a, gloss: .6 }); rod(e * 2.45, y + .17, .3, e * 2.45, y + .17, .62, .1, { color: 0x9a9a96, gloss: .8 }); }
    rod(e * .95, 1.72, .2, e * .95, 1.72, .52, .46, { color: 0x34383a, gloss: .6, seg: 24 });
    rod(e * .95, 1.72, .5, e * .95, 1.72, .545, .34, { color: 0x202428, kind: 25, gloss: 1, seg: 24 });
    for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; rod(e * .95 + .4 * cos(t), 1.72 + .4 * sin(t), .5, e * .95 + .4 * cos(t), 1.72 + .4 * sin(t), .58, .035, { color: 0x9a9a96, gloss: .8, seg: 6 }); }
  }
  { const h = -.3; rod(0, h, .2, 0, h, .75, .2, { color: 0x34383a, gloss: .6, seg: 14 });
    for (let i = 0; i < 20; i++) { const t = i / 20 * TAU, u = (i + 1) / 20 * TAU; rod(.78 * cos(t), h + .78 * sin(t), .72, .78 * cos(u), h + .78 * sin(u), .72, .055, { color: 0xb8412c, kind: 23, gloss: .6, seg: 7 }); }
    for (let i = 0; i < 5; i++) { const t = i / 5 * TAU + .3; rod(0, h, .72, .78 * cos(t), h + .78 * sin(t), .72, .045, { color: 0xb8412c, kind: 23, gloss: .6 }); } }

  // Two straps are welded over the leaf, and a chain holds the wheel.

  for (const [y0, y1] of [[-2.9, -1.95], [-1.95, -2.9]]) S.beam(P(-2.55, y0, .5), P(2.55, y1, .5), .1, .34, { color: 0x4a3226, kind: 23, gloss: .3 });
  for (let i = 0; i < 16; i++) { const t = i / 15, p = P(.5 + 1.8 * t, -.75 - .6 * sin(t * PI) + .9 * t, .8 - .2 * t); S.add(new THREE.TorusGeometry(.075, .022, 5, 8).rotateX(i % 2 ? 0 : PI / 2).rotateY(1), { color: 0x8a8a86, gloss: .7, at: p }); }

  // Pipes with valves through the wall, a dead cable tray, and the panel whose one light still blinks.

  for (const [b, y, r] of [[-3.05, 1.9, .2], [-3.45, 1.45, .13], [3.15, 2.05, .16]]) { rod(b, y, 0, b, y, 5.4, r, rust); for (const f of [.7, 3, 5.2]) rod(b, y, f, b, y, f + .14, r * 1.6, rust); }
  rod(-3.05, 1.9, 5.4, -3.05, 1.35, 5.75, .2, rust);
  rod(-3.05, 1.9, 2.6, -2.55, 1.9, 2.6, .05, rust); for (let i = 0; i < 12; i++) { const t = i / 12 * TAU, u = (i + 1) / 12 * TAU; rod(-2.55, 1.9 + .3 * sin(t), 2.6 + .3 * cos(t), -2.55, 1.9 + .3 * sin(u), 2.6 + .3 * cos(u), .03, { color: 0xb8412c, seg: 5 }); }
  bx(2.98, -1.35, .4, .62, .95, .2, { color: 0x4c5250, gloss: .4 }); bx(2.98, -1.0, .52, .44, .34, .04, { color: 0x0c1410, glow: .4 }); bx(2.98, -1.24, .52, .4, .12, .04, { color: 0x1c1e1e });
  rod(2.98, -.4, .38, 2.98, 2.6, .38, .045, { color: 0x26282a });
  W.lamp(P(2.8, -.52, .62).toArray(), 0x7dff9a, { size: .16, mode: 'blink', rate: .55 });

  // The red lamp in its cage over the door.

  bx(0, 3.24, .3, .7, .14, .5, { color: 0x2c2e30 }); { const p = P(0, 3.6, .3); S.drum(p.x, p.y - .22, p.z, .17, .13, .4, { seg: 12, color: 0xff3020, glow: 1.6 }); for (let i = 0; i < 6; i++) { const t = i / 6 * TAU; S.bar(new V(p.x + .24 * cos(t), p.y - .24, p.z + .24 * sin(t)), new V(p.x + .1 * cos(t), p.y + .34, p.z + .1 * sin(t)), .018, { color: 0x3c3e40, seg: 4 }); } }
  W.halo(P(0, 3.6, .6).toArray(), [.34, .025, .015], 2.6);
  W.halo(P(0, 3.6, 1.2).toArray(), [.09, .008, .004], 9);

  // The headwall round it: concrete with pilasters and a cornice, the branch's name, and two floodlights on top.

  const HW = 13;
  bx(0, FLOOR - .3, -1.6, 18, HW, 1.2, concrete);
  for (const e of [-1, 1]) { bx(e * 7.6, FLOOR - .3, -.7, 1.5, HW + .2, .7, concrete); bx(e * 7.6, FLOOR - .3, -.28, 1.1, 2.8, .12, hazard); }
  bx(0, FLOOR - .4 + HW, -1.1, 19.2, .9, 2.2, concrete);
  for (const e of [-1, 1]) {
    const h = P(e * 6, 9.5, 1);
    bx(e * 6, 9.7, .9, .9, .45, .7, { color: 0x2c2e30, gloss: .4 }); bx(e * 6, 9.56, .9, .74, .1, .55, { color: 0xfff0d8, glow: 2.4 });
    W.cone(h.toArray(), P(e * 1.5, -1.5, -.6).sub(h).toArray(), 11.5, 4.4, [.045, .04, .032], 4);
    W.halo(P(e * 6, 9.5, 1.1).toArray(), [.32, .27, .2], 1.5);
  }

  // A ladder up to the left floodlight over a safety locker, and conduits down the right side.

  for (const b of [-5.95, -6.65]) rod(b, FLOOR + 2.6, -.8, b, FLOOR + HW - .4, -.8, .045, { ...steel, seg: 6 });
  for (let y = FLOOR + 2.9; y < FLOOR + HW - .5; y += .42) rod(-5.95, y, -.8, -6.65, y, -.8, .025, { ...steel, seg: 4 });
  bx(-6.3, FLOOR, -.5, 1.1, 2.1, .7, { color: 0xc8402c, kind: 2, gloss: .4 }); bx(-6.3, FLOOR + 1.3, -.08, .5, .5, .06, { color: 0xf0e8d4, glow: .25 });
  W.lamp(P(-6.3, FLOOR + 2.3, -.4).toArray(), 0xfff0d0, { size: .12, mode: 'steady' });
  for (const [b, r] of [[5.85, .09], [6.15, .07], [6.42, .11]]) rod(b, FLOOR + .2, -.82, b, FLOOR + HW - .5, -.82, r, { color: 0x4c5250, gloss: .5, seg: 8 });
  bx(6.15, FLOOR + 1.6, -.7, .9, .7, .3, { color: 0x3c4246, kind: 2, gloss: .4 });

  // Signs. All wording is INVENTED.

  sign('BRANCH 7', 0, 7.3, -.85, { size: 1.5, color: 0xe8e2d0, glow: .35 });
  sign('BRANCH 7', 0, .78, .12, { size: .46, color: 0xe8e2d0, glow: .22 });
  sign('SEALED. NO AIR BEHIND THIS DOOR', 0, 2.87, .14, { size: .22, color: 0xf0e8d4, glow: .3 });
  sign('DO NOT OPEN', 0, -1.42, .12, { size: .4, color: 0xf0c84a, glow: .2 });

  await flush();

  // The crew shelter: a plascrete module on skids with an airlock at its end. One window still glows. INVENTED.

  { const [x, z] = SHELTER, body = { color: 0xc9c3b5, kind: 4 };
    for (const e of [-1, 1]) S.box(x, FLOOR - .1, z + e * 1.5, 12.4, .5, .5, rust);
    S.box(x, FLOOR + .4, z, 11, 3.2, 4.2, body).box(x, FLOOR + 3.6, z, 10.4, .45, 3.4, body);
    for (const k of [-4.5, -1.5, 1.5, 4.5]) S.box(x + k, FLOOR + .35, z, .32, 3.4, 4.4, { color: 0x8a8c88, kind: 2, gloss: .4 });
    S.box(x - 6.4, FLOOR + .4, z, 1.8, 2.9, 3, { color: 0xb8b2a4, kind: 4 }).box(x - 7.36, FLOOR + .5, z, .12, 2.4, 1.7, hazard).box(x - 7.48, FLOOR + .65, z, .1, 2, 1.2, { color: 0x5a5f62, kind: 2, gloss: .4 });
    for (const [k, g] of [[-3, 0], [0, .35], [3, 0]]) S.box(x + k, FLOOR + 2, z - 2.17, 1.3, .75, .14, g ? { color: 0xffb468, glow: g } : { color: 0x0c1014, gloss: 1 });
    S.drum(x + 3.5, FLOOR + 4.05, z + .6, .3, .3, .9, { seg: 10, color: 0x6a6c6a, gloss: .4 });
    W.lamp([x - 2, FLOOR + 4.3, z], 0xff3a2a, { size: .22, mode: 'blink', rate: .7 });
    W.sign('CREW 7', [x, FLOOR + 3.15, z - 2.3], [0, -1], { size: .42, color: 0x3a3a38 }); }

  // Lining segments for the branch, stacked by the back wall and never used.

  const seg = (() => { const s = new THREE.Shape(), o = 3.2, t = .6; s.absarc(0, -o, o, PI / 2 + t, PI / 2 - t, true); s.absarc(0, -o, 2.85, PI / 2 - t, PI / 2 + t, false); return new THREE.ExtrudeGeometry(s, { depth: 1.5, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -.75).rotateY(PI / 2); })();
  {
    for (const [x, n] of [[25, 4], [27.4, 3], [29.8, 4], [35.5, 2], [37.9, 4]]) { const z = section(x).back - 10 - rnd(); for (let j = 0; j < n; j++) S.add(seg.clone().rotateY((rnd() - .5) * .08), { ...concrete, at: [x, FLOOR + .9 + j * .37, z] }); } }

  // A gantry crane over the stacks, with a segment on its hook. INVENTED.

  { const x = 31.5, z0 = section(x).back - 14.5, z1 = z0 + 8.5, h = 7.2, col = { color: 0xb89a3a, kind: 2, gloss: .3 }, zt = z0 + 3.2;
    for (const z of [z0, z1]) {
      for (const e of [-1, 1]) S.beam(new V(x + e * 2.7, FLOOR + .6, z), new V(x + e * .45, FLOOR + h, z), .42, .42, col);
      S.box(x, FLOOR + .1, z, 6.6, .55, .75, col).beam(new V(x - 1.7, FLOOR + 3.4, z), new V(x + 1.7, FLOOR + 3.4, z), .22, .22, col);
      for (const e of [-1, 1]) S.drum(x + e * 2.6, FLOOR - .25, z, .34, .34, .3, { seg: 12, ...rust });
      S.beam(new V(x - 10, FLOOR + .12, z), new V(x + 10, FLOOR + .12, z), .14, .16, { ...rust, gloss: .8 });
    }
    S.box(x, FLOOR + h, (z0 + z1) / 2, 1.4, 1.05, z1 - z0 + 1.6, col);
    for (const z of [z0 - .82, z1 + .82]) S.box(x, FLOOR + h + .1, z, 1.2, .85, .1, hazard);
    S.box(x, FLOOR + h - .75, zt, 1.9, .7, 1.5, { color: 0x3c4246, kind: 2, gloss: .4 });
    for (const e of [-1, 1]) S.bar(new V(x + e * .25, FLOOR + h - .75, zt), new V(x + e * .25, FLOOR + 4.1, zt), .025, { color: 0x1c1c1c, seg: 4 });
    S.box(x, FLOOR + 3.6, zt, .6, .55, .5, { color: HUE.hazard, kind: 7 });
    S.add(seg.clone().rotateY(.25), { ...concrete, at: [x, FLOOR + 3.4, zt] });
  }

  // A duct along the back wall on brackets, flanged every 6 m.

  { const y = FLOOR + 5.2, dz = x => wallAt(x, y) - 1.5, duct = { color: 0x7d8078, kind: 2, gloss: .4 };
    for (let x = -36; x < 78; x += 6) {
      S.bar(new V(x, y, dz(x)), new V(x + 6, y, dz(x + 6)), .55, { seg: 10, ...duct }).bar(new V(x - .12, y, dz(x)), new V(x + .12, y, dz(x)), .68, { seg: 10, open: false, ...steel });
      if (x % 12 === 0) S.beam(new V(x + .5, y - .62, dz(x + .5)), new V(x + .5, y - .62, dz(x + .5) + 2), .14, .14, steel);
    }
    S.bar(new V(78, y, dz(78)), new V(78, roof(78, dz(78)) + 1, dz(78)), .55, { seg: 10, ...duct }).bar(new V(-36, y, dz(-36)), new V(-36, y, dz(-36) + 3), .55, { seg: 10, ...duct }); }

  // The board by the back wall, on two posts.

  { const { x, z, dx, dz } = SIGN, yw = face(dx, dz), sx = dz, sz = -dx, y0 = FLOOR + 1.3;
    S.box(x, y0, z, 15.6, 3.6, .25, { yaw: yw, color: 0x3c4246, kind: 2, gloss: .3 });
    for (const e of [-1, 1]) S.box(x + sx * e * 6.9 - dx * .3, FLOOR - .2, z + sz * e * 6.9 - dz * .3, .3, 5.2, .3, { yaw: yw, ...steel });
    S.box(x + dx * .2, y0 - .02, z + dz * .2, 15.6, .32, .12, { yaw: yw, ...hazard });
    W.sign('BRANCH 7 CLOSED', [x + dx * .3, y0 + 2.45, z + dz * .3], [dx, dz], { size: 1.05, color: 0xf0c84a, glow: .3 });
    W.sign('NO AIR PAST THE DOOR. KEEP CLEAR', [x + dx * .3, y0 + 1.05, z + dz * .3], [dx, dz], { size: .48, color: 0xf0e8d4, glow: .22 }); }

  // Lamps on poles: amber by the shelter, white on the board.

  const pole = ([x, y, z], to, c) => {
    S.bar(new V(x, FLOOR - .1, z), new V(x, y + .3, z), .09, { ...rust, seg: 6 });
    S.box(x, y + .1, z, .7, .32, .5, { color: 0x2c2e30, gloss: .4 }).box(x, y - .02, z, .56, .08, .38, { color: c, glow: 2.2 });
    W.cone([x, y, z], to.map((v, i) => v - [x, y, z][i]), 9, 3.6, [.04, .034, .022], 4);
    W.halo([x, y - .1, z], [.3, .22, .1], 1.3);
  };
  pole([POLE[0], FLOOR + 6.4, POLE[1]], [SHELTER[0] + 2, FLOOR, SHELTER[1] - 3], 0xffc070);
  pole(SIGN_LAMP, [SIGN.x, FLOOR + 2.5, SIGN.z], 0xe8f4ff);

  // A cable hangs over the rails with old work lamps. One still flickers and swings; the rest are dead.

  const LAMPS = [-22, 0, 22, 44, 66], hang = x => new V(x, 8.4, axis(x) + .6);
  for (let i = 0; i + 1 < LAMPS.length; i++) { const a0 = hang(LAMPS[i]), a1 = hang(LAMPS[i + 1]), p = t => a0.clone().lerp(a1, t).add(new V(0, -3.2 * t * (1 - t), 0)); for (let k = 0; k < 8; k++) S.bar(p(k / 8), p((k + 1) / 8), .03, { color: 0x1c1c1c, seg: 4 }); }
  for (const x of LAMPS) {
    const h = hang(x); S.bar(h, new V(h.x, roof(h.x, h.z) + .6, h.z), .03, { color: 0x1c1c1c, seg: 4 });
    if (x) S.box(x, 7.85, h.z, 1.5, .12, .34, { color: 0x3a3c3c, gloss: .4 }).box(x, 7.77, h.z, 1.3, .09, .2, { color: 0x5a5c58, gloss: .8 }).bar(new V(x - .5, 7.95, h.z), new V(x - .5, 8.4, h.z), .03, rust);
  }
  W.cone([0, 6.9, axis(0) + .6], [0, -1, 0], 10.2, 4.6, [.03, .036, .036]);

  // The high-bay lamps: a reflector on a chain from the rock.

  for (const [x, y, z] of bays) {
    S.bar(new V(x, y + .55, z), new V(x, roof(x, z) + .5, z), .03, { color: 0x1c1c1c, seg: 4 });
    S.add(new THREE.CylinderGeometry(.18, .85, .62, 12, 1, true), { color: 0x4a4c4a, gloss: .6, at: [x, y + .3, z] }).drum(x, y - .02, z, .72, .72, .06, { seg: 12, color: 0xfff2dc, glow: 2.2 });
    W.halo([x, y - .3, z], [.22, .2, .16], 3.2);
    W.cone([x, y - .1, z], [0, -1, 0], y - FLOOR, 9, [.022, .02, .016], 5);
  }

  // Drums, a barrier knocked half over at the turnout, and fallen rock along the back wall.

  for (const [x, z] of [[15.5, 31.4], [16.4, 32.3], [14.6, 32.6], [-1.6, 36.6], [-18, 38.5], [60, 41], [61, 41.9], [70.5, 36.2], [74, 45.5]]) {
    const y = dust(x, z) - .2; S.drum(x, y, z, .36, .36, 1.05, { seg: 16, color: [0x3f5a70, 0x8a5a34, 0x54605a][floor(rnd() * 3)], kind: 23, gloss: .4 });
    for (const k of [.3, .62]) S.drum(x, y + k, z, .385, .385, .06, { seg: 16, ...rust });
  }
  { const q = (b, x) => [x, dust(x, axis(x) + b), axis(x) + b];
    for (const [b, x, lean] of [[-1.5, XJ + 30, 0], [1.5, XJ + 31.4, .5]]) { const [u, y, z] = q(b, x), top = new V(u + lean, y + 1.25 - lean * .4, z); for (const e of [-.9, .9]) S.beam(new V(u - .3, y, z + e), top.clone().add(new V(0, 0, e)), .07, .07, rust).beam(new V(u + .35, y, z + e), top.clone().add(new V(0, 0, e)), .07, .07, rust); for (const h of [0, .42]) S.beam(top.clone().add(new V(-.08 - h * .3, -h, -1.2)), top.clone().add(new V(-.08 - h * .3, -h - lean * .3, 1.2)), .05, .3, hazard); } }
  for (let i = 0; i < 150; i++) { const x = C0 + 22 + rnd() * (C1 - C0 - 36), z = section(x).back - .8 - rnd() ** 1.5 * 6, r = .1 + rnd() ** 3 * .9; S.add(ico(r, 0).scale(1, .7, 1.2).rotateY(rnd() * 6), { color: [0x77736b, 0x8f7d66, 0x4a4a4e][i % 3], kind: 22, at: [x, dust(x, z) + r * .2, z] }); }
  for (const [x, r] of [[-52, 2.2], [-12, 1.6], [8, 2.6], [41, 1.9], [57, 2.4]]) { const z = section(x).back - r * .6; S.add(ico(r, 1).scale(1.3, .75, 1).rotateY(x), { color: 0xffffff, kind: 20, at: [x, dust(x, z) + r * .15, z] }); }

  // A rockfall against the back wall, crates by the shelter, and small stones over the floor.

  for (let i = 0; i < 46; i++) { const u = rnd(), x = -6 + (rnd() - .5) * 15 * (1 - u * .6), z = section(x).back - 1 - u * 9 - rnd(), r = .3 + (1 - u) * rnd() * 1.4; S.add(ico(r, i % 3 ? 0 : 1).scale(1.2, .8, 1).rotateY(rnd() * 6), { color: [0x77736b, 0x8f7d66, 0x5a5856][i % 3], kind: 22, at: [x, dust(x, z) + r * .3 + (1 - u) * 1.3, z] }); }
  for (const [x, z, w, h, c] of [[11, 38.6, 1.6, 1.2, 0x4a5a50], [12.9, 38.9, 1.2, 1, 0x6a5a40], [11.6, 40.4, 1.4, 1.3, 0x4a5a50], [2.8, 31.2, 1.3, 1.1, 0x5a5c58], [41, 39, 1.8, 1.4, 0x6a5a40], [43, 38.4, 1.2, .9, 0x4a5a50]]) S.box(x, dust(x, z) - .1, z, w, h, w * .8, { yaw: x * .37, color: c, kind: 2, gloss: .3 });
  for (let i = 0; i < 70; i++) { const x = -40 + rnd() * 125, z = 9 + rnd() * (section(x).back - 18), r = .07 + rnd() ** 2 * .25; S.add(ico(r, 0).scale(1, .6, 1.2).rotateY(rnd() * 6), { color: [0x77736b, 0x8f7d66, 0x4a4a4e][i % 3], kind: 22, at: [x, dust(x, z) + r * .1, z] }); }

  // One track of footprints goes to the door.

  for (let i = 0; i < 42; i++) { const f = 40 - i * .92, b = .15 + .5 * sin(i * .17) + (i % 2 ? .17 : -.17) + (f < 13 ? 1.5 : 0), p = P(b, 0, f); if (f > 1.6) S.box(p.x, dust(p.x, p.z) - .02, p.z, .3, .03, .13, { yaw: Math.atan(SLANT), color: 0x5c5850, kind: 24 }); }

  await W.flush(S);

  for (let i = 0; i < 220; i++) { const x = -60 + rnd() * 150; W.mote([x, FLOOR + .3 + rnd() * 9, 8 + rnd() * (section(x).back - 12)], [.10, .11, .12]); }

  // The lamp that still tries hangs by one wire and swings a little.

  const L = K.deep(), at0 = [0, 8.4, axis(0) + .6], [lx, , lz] = at0;
  L.bar(new V(lx - .5, 8.4, lz), new V(lx - .55, 7.22, lz), .02, { color: 0x1c1c1c }).bar(new V(lx + .5, 8.1, lz), new V(lx + .62, 7.5, lz), .02, { color: 0x1c1c1c });
  L.beam(new V(lx - .8, 7.26, lz), new V(lx + .8, 6.96, lz), .34, .12, { color: 0x3a3c3c, gloss: .4 }).beam(new V(lx - .7, 7.16, lz), new V(lx + .7, 6.9, lz), .2, .09, { color: 0xd8f0ea, kind: 26, glow: 2.4 });
  const swing = W.mesh(L, at0), axle = W.turn(0, 1, 0, 0);
  return W.done(t => swing.setRotationFromAxisAngle(axle, .07 * sin(t * .8) + .02 * sin(t * 1.9)));
}
