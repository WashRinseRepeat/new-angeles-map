// A sealed side branch of the loop's bore: old rails run into the dark and end at a bulkhead. Branch 7, its closing and
// its signs are INVENTED. The first half of the file holds the parts it shares with foundations.js.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PLAN } from '../layout.js';
import { ridePath } from '../ride-path.js';
import { face, HUE } from '../kit.js';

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

export function workings(K, a, o) {
  const path = a.path ?? ridePath(PLAN, K.at), B = a.bore ?? BORE, D = K.deep(), { lift = 0 } = o, S0 = -90, N = 100, F = [];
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

  function place(g) {
    const p = g.attributes.position, n = g.attributes.normal, local = p.array.slice(), q = p.array, m = n.array;
    for (let i = 0; i < p.count; i++) {
      const j = i * 3;
      if (!(m[j] * m[j] + m[j + 1] * m[j + 1] + m[j + 2] * m[j + 2] > .01)) { m[j] = m[j + 2] = 0; m[j + 1] = 1; }
      const w = spot(local[j], local[j + 1], local[j + 2]), t = turn(local[j], m[j], m[j + 1], m[j + 2]);
      q[j] = w.x - a.x; q[j + 1] = w.y - a.y; q[j + 2] = w.z - a.z; m[j] = t.x; m[j + 1] = t.y; m[j + 2] = t.z;
    }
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
    D, B, spot, turn, uniforms, mat,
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

    sheet(S, nu, nv, f, o = {}) {
      const g = new THREE.BufferGeometry(), pos = [], idx = [];
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) pos.push(...f(i / nu, j / nv));
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const p = i * (nv + 1) + j, q = p + nv + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      return S.add(g, o);
    },

    // An arch round the x axis at x, w wide, between the radii r0 and r1 and the angles t0 and t1. at(t, r) = [y, z].

    arch(S, x, w, r0, r1, t0, t1, n, at, o) {
      const f = (a, b, c, d) => W.sheet(S, 1, n, (u, v) => { const [y, z] = at(t0 + (t1 - t0) * v, b + (d - b) * u); return [x + (a + (c - a) * u) * w / 2, y, z]; }, o);
      f(-1, r0, 1, r0); f(-1, r0, -1, r1); f(1, r0, 1, r1);
    },

    // Turns shapes into one mesh of the old workings. pivot is the local point the mesh moves about.

    mesh(S, pivot = null) {
      const g = place(S.parts.length > 1 ? mergeGeometries(S.parts) : S.parts[0]);
      S.parts.length = 0;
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
        S.bar(t(e * .27, 1.46, 0), el, .085, { ...o, seg: 6, open: false }).bar(el, ha, .075, { ...o, seg: 6, open: false }).add(new THREE.IcosahedronGeometry(.085, 1), { color: 0x3c3a38, at: ha });
      }
      S.bar(t(0, .92, 0), t(0, 1.52, 0), .2, { ...o, r1: .25, seg: 10, open: false }).bar(t(0, 1.0, 0), t(0, 1.07, 0), .225, { color: trim, seg: 10, open: false });
      S.beam(t(0, 1.05, -.26), t(0, 1.62, -.26), .42, .24, { color: 0x8d8f8e, gloss: .4 }).beam(t(.12, 1.3, .24), t(-.12, 1.3, .24), .12, .08, { color: trim });
      S.add(new THREE.IcosahedronGeometry(.19, 2), { ...o, at: t(0, 1.74, 0) }).add(new THREE.IcosahedronGeometry(.155, 2), { color: 0xffc27a, glow: glow * .35, gloss: 1, at: t(0, 1.74, .07) });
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

export const OPEN = { len: 40, sides: 'right', lo: -2.3, hi: 5.2 };

// The branch lies LIFT above the loop's bore, so its floor meets the walkway. Heights below count from its own center.

const LIFT = 1.1, TOP = OPEN.hi - LIFT, FLOOR = OPEN.lo - LIFT, R = 5, SLANT = .3, axis = x => SLANT * (x + 20), E = 1 / hypot(1, SLANT), END = 35;

export default async function build(K, a) {
  const { rnd } = K, W = workings(K, a, {
    key: 'sealed', lift: LIFT, hoops: [.5, .62, .75], fog: [.0055, .0075, .0105], haze: .008, peep: .45 * (END - 1) + axis(END - 1) - 1.6,
    lamps: [
      { p: [END - 3, 3.3, axis(END - 3) - .3], c: [3.4, .5, .34], r: 16, on: '(.62 + .38 * sin(uTime * 1.5))' },
      { p: [13, 3.4, axis(13) + .6], c: [1.1, 1.25, 1.2], r: 11, on: 'stutter()' },
    ],
  });
  const { D: S, B } = W, bore = y => sqrt(max(B * B - (y + LIFT) ** 2, 0)), concrete = { color: 0x9a948a, kind: 22 }, rust = { color: 0x6a6866, kind: 23, gloss: .5 };
  const bump = (x, y, z) => .22 * sin(x * .9 + y * 1.3) + .16 * sin(x * 2.1 - z * 1.7 + 2) + .1 * sin(y * 3.7 + x * 3.1);

  // Dust on the floor, piled along the far wall and against the bulkhead.

  const across = (x, z) => (z - axis(x)) * E;
  const dust = (x, z) => { const b = across(x, z); return FLOOR + .06 + .05 * sin(x * .8 + z) + .9 * max(0, (b - 2.2) / 2.4) ** 2 * (.6 + .4 * sin(x * .35)) + .75 * Math.exp(-(((x - END + 2) / 2.8) ** 2)) * (.6 + .4 * sin(z * .9 + 1)) + (x > 20 ? .7 * max(0, (-b - 2.4) / 2) ** 2 : 0); };

  // The mouth: far wall and roof run from the loop's bore into the branch. The floor lies in front.

  const wide = R / E;
  W.sheet(S, 72, 26, (u, v) => {
    const x = -20 + 40 * u, th = PI / 2 - v * 2.4, y0 = R * sin(th), c = axis(x);
    if (v < .12) { const k = v / .12, y = TOP + (R - TOP) * k; return [x, y + (k > .1 ? .1 * bump(x, y, 0) : 0), bore(TOP) + (max(c, bore(TOP)) - bore(TOP)) * k]; }
    const w = (v - .12) / .88, t = PI / 2 - w * 2.42, y = R * sin(t), z = c + wide * cos(t), b = bore(min(y, TOP)) + .1;
    return [x, max(y, FLOOR - .4), max(z + bump(x, y, z) * .8, b)];
  }, { color: 0xffffff, kind: 20 });
  W.sheet(S, 24, 30, (u, v) => {
    const x = 20 + (END + 2 - 20) * u, t = v * TAU + PI / 2, y = R * sin(t), z = axis(x) + wide * cos(t);
    return [x, max(y + .5 * bump(x, y, z) * min(1, u * 5), FLOOR - .3), z + .6 * bump(z, x, y) * min(1, u * 5)];
  }, { color: 0xffffff, kind: 20 });
  W.sheet(S, 100, 26, (u, v) => {
    const x = -20 + (END + 20) * u, w = R * cos(Math.asin(FLOOR / R)) / E + .5, lo = x < 20 ? bore(FLOOR) : axis(x) - w, hi = max(axis(x) + w, lo + .02), z = lo + (hi - lo) * v;
    return [x, dust(x, z), z];
  }, { color: 0x8f8a82, kind: 24 });

  // The trim round the hole in the bore: a curb, a lintel and an end arch, and the pier where the two bores part.

  const run = (y, z, w, h, o) => { for (let x = -20; x < 20; x += 4) S.box(x + 2, y, z, 3.94, h, w, o); };
  run(FLOOR - .3, bore(FLOOR) - .05, .5, .42, { color: HUE.hazard, kind: 7 });
  run(TOP - .25, bore(TOP) + .1, .7, .6, concrete);
  const rimT = [Math.asin(OPEN.lo / B), Math.asin(OPEN.hi / B)];
  for (const x of [-20, 20]) W.arch(S, x, 1.2, B - .2, B + .5, ...rimT, 18, (t, r) => [r * sin(t) - LIFT, r * cos(t)], concrete);
  W.sheet(S, 3, 24, (u, v) => { const y = FLOOR - .1 + (5.05 - FLOOR) * v, z0 = bore(min(y, TOP)) - .1, z1 = axis(20) - wide * sqrt(max(0, 1 - (y / R) ** 2)); return [20 + .12 * sin(u * PI), y, z0 + (max(z1, z0 + .5) - z0) * u]; }, concrete);
  S.box(19.3, FLOOR + .35, 6.72, .1, 3.9, .94, { color: 0x3a3c3c, gloss: .4 }).box(19.22, FLOOR + .45, 6.72, .08, 3.7, .8, { color: HUE.hazard, kind: 7 });
  for (const y of [-2.6, -1.1]) S.add(new THREE.CylinderGeometry(.13, .13, .08, 12).rotateZ(PI / 2), { color: 0xff4a2a, glow: .9, at: [19.14, y, 6.72] });
  S.box(19.3, 1.55, 6.95, .1, 1.7, 1.5, { color: 0x2c3438, gloss: .3 });

  W.arch(S, 20.3, .7, R * .93, R * 1.1, -.72, PI + .72, 40, (t, r) => [r * sin(t), axis(20.3) + r / E * cos(t)], concrete);

  // Old steel ribs, some of them bent, and the roof beams over the wide mouth.

  for (const x of [-10, -2, 6, 14]) {
    const c = axis(x), arcP = t => new V(x, R * sin(t) * .96, max(c + wide * .96 * cos(t), bore(min(TOP, R * sin(t))) + .02));
    for (let i = 0; i < 9; i++) { const t0 = 1.45 - i * .25, t1 = t0 - .25; if (c + wide * cos(t0) > B + .4) S.beam(arcP(t0), arcP(t1), .3, .22, rust); }
    if (c > 4) S.beam(new V(x, TOP + .1, bore(TOP)), new V(x, 4.72, c + .7), .34, .42, rust);
  }
  for (const x of [22.5, 26.5, 30.5]) for (let i = 0; i < 15; i++) { const q = i => { const t = -.72 + i / 15 * (PI + 1.44); return new V(x, R * .95 * sin(t), axis(x) + wide * .95 * cos(t)); }; S.beam(q(i), q(i + 1), .28, .2, rust); if (i % 3 === 1) S.box(x - .2, q(i).y - .1, q(i).z, .1, .2, .3, { color: 0x3a3836 }); }

  await K.rest();

  // Rails on ties. They leave the loop's floor, run under a drift and stop at a buffer.

  const rail = (b, x) => { const z = axis(x) + b / E; return new V(x, max(FLOOR + .3, dust(x, z) - (x > 8 && x < 14 ? .02 : .16)), z); };
  for (let x = -3; x < 25; x += .95) { const c = axis(x), p = q => new V(x - q * SLANT * E, FLOOR + .12, c + q * E); if (rnd() < .92) S.beam(p(-1.15 + rnd() * .1), p(1.15), .3, .2, { color: 0x4a4138, kind: 22 }); }
  for (const b of [-.75, .75]) for (let x = -4.5; x < 25; x += 1.5) if (!(b > 0 && x > 1 && x < 4)) { const p = rail(b, x), q = rail(b, x + 1.5); S.beam(p, q, .08, .16, { ...rust, gloss: .8 }); }
  const P = (b, y, f) => { const x = END - 1.2 - f * E + 0, u = x - b * SLANT * E, z = axis(x) + b * E - 0; return new V(u, y, z); };
  const yaw = Math.atan2(E, -SLANT * E), bx = (b, y, f, w, h, d, o = {}) => { const p = P(b, y, f); S.box(p.x, p.y, p.z, w, h, d, { yaw, ...o }); };
  const rod = (b, y, f, b1, y1, f1, r, o) => S.bar(P(b, y, f), P(b1, y1, f1), r, { seg: 8, open: false, ...o });

  // The buffer stop, with a helmet someone left on it.

  for (const e of [-1, 1]) { rod(e * .75, FLOOR, 5.2, e * .75, FLOOR + 1.25, 6, .09, rust); rod(e * .75, FLOOR, 4.2, e * .75, FLOOR + 1.2, 5.9, .07, rust); }
  bx(0, FLOOR + 1.05, 6.1, 2.3, .42, .28, { color: 0x9a2a22, kind: 7 });
  { const p = P(.45, FLOOR + 1.66, 6.1); S.add(new THREE.IcosahedronGeometry(.2, 3), { color: 0xd8d2c4, gloss: .4, at: p }); S.add(new THREE.IcosahedronGeometry(.165, 3), { color: 0x181410, gloss: 1, at: P(.42, FLOOR + 1.66, 6.18) }); bx(.45, FLOOR + 1.46, 6.1, .3, .07, .3, { color: 0xd9702c }); }

  // A tipped ore cart beside the rails.

  { const c = P(-2.35, FLOOR + .55, 13), g = new THREE.CylinderGeometry(1.25, .8, 1.15, 4, 1, true).rotateY(PI / 4).scale(1.35, 1, .8).rotateX(1.15).rotateY(.5); S.add(g, { color: 0xa8702c, kind: 23, gloss: .4, at: c });
    for (const e of [-1, 1]) for (const k of [-1, 1]) S.add(new THREE.CylinderGeometry(.3, .3, .12, 14).rotateX(.4), { ...rust, at: [c.x + e * .75, c.y + .5 + k * .3, c.z - 1 - k * .2] });
    for (let i = 0; i < 22; i++) S.add(new THREE.IcosahedronGeometry(.1 + rnd() * .22, 0), { color: 0xffffff, kind: 20, at: [c.x + rnd() * 2.6 - 1.3, FLOOR + .2, c.z + .6 + rnd() * 1.6] }); }

  // ---------- the bulkhead ----------

  const steel = { color: 0x565d60, kind: 23, gloss: .5 }, pale = { color: 0x7d8078, kind: 2, gloss: .4 };
  S.add(new THREE.CylinderGeometry(R + .3, R + .3, .5, 40).rotateZ(PI / 2).rotateY(-Math.atan(SLANT)), { ...steel, at: P(0, 0, -.6) });
  const ringBox = (n, r, w, h, d, f, o, skip = () => false) => { for (let i = 0; i < n; i++) { const t = i / n * TAU, y = r * sin(t); if (y < FLOOR + .1 || skip(t)) continue; const t1 = (i + 1) / n * TAU; S.beam(P(r * cos(t), y, f), P(r * cos(t1), r * sin(t1), f), d, h, o); } };
  ringBox(36, 4.65, 1, .75, .8, .1, concrete);
  ringBox(36, 4.15, 1, .28, .36, .45, { color: HUE.hazard, kind: 7 });
  for (let i = 0; i < 40; i++) { const t = i / 40 * TAU, y = 4.62 * sin(t); if (y > FLOOR + .2) rod(4.62 * cos(t), y, .45, 4.62 * cos(t), y, .66, .1, { color: 0x3c3e40, gloss: .6, seg: 6 }); }

  // Girders on the wall, then the door: a leaf with a striped border, dogs, a wheel and two portholes.

  for (const b of [-3.3, -2.62, 2.62, 3.3]) { bx(b, FLOOR, -.12, .1, 6.9 - (abs(b) > 3 ? 1.2 : 0), .5, steel); bx(b, FLOOR, .16, .36, 6.9 - (abs(b) > 3 ? 1.2 : 0), .08, steel); }
  for (const y of [-2.2, -.6, 1, 2.5]) for (const e of [-1, 1]) bx(e * 3.2, y, -.05, 1.5, .24, .34, steel);
  bx(0, 2.62, -.1, 5.4, .5, .7, steel); bx(0, 3.12, .1, 5.6, .1, .9, steel);
  bx(0, FLOOR, -.2, 4.7, 5.95, .6, { color: HUE.hazard, kind: 7 });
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

  // Signs. All wording is INVENTED.

  const front = [-E, -SLANT * E], sign = (t, b, y, f, o) => W.sign(t, P(b, y, f).toArray(), front, o);
  sign('BRANCH 7', 0, .78, .12, { size: .46, color: 0xe8e2d0, glow: .22 });
  sign('SEALED. NO AIR BEHIND THIS DOOR', 0, 2.87, .14, { size: .22, color: 0xf0e8d4, glow: .3 });
  sign('DO NOT OPEN', 0, -1.42, .12, { size: .4, color: 0xf0c84a, glow: .2 });
  W.sign('7', [19.24, 2.42, 6.95], [-1, 0], { size: 1.1, color: 0xe8e2d2 });

  // Dead lamps along the roof, and one that still tries.

  for (const [x, on] of [[-5, 0], [4, 0], [21, 0], [28, 0]]) { const z = axis(x) + .6; S.box(x, 4.35, z, 1.5, .12, .34, { color: 0x3a3c3c, gloss: .4 }).box(x, 4.27, z, 1.3, .09, .2, on ? { color: 0xd8f0ea, glow: .9 } : { color: 0x5a5c58, gloss: .8 }); S.bar(new V(x - .5, 4.4, z), new V(x - .5, 4.95, z), .03, rust); }
  W.cone([13, 3.3, axis(13) + .6], [0, -1, 0], 6.4, 3.4, [.03, .036, .036]);

  // A barrier across the mouth, knocked half over, and drums.

  { const q = (b, x) => [x, dust(x, axis(x) + b), axis(x) + b];
    for (const [b, x, lean] of [[-1.5, 2, 0], [1.5, 3.4, .5]]) { const [u, y, z] = q(b, x), top = new V(u + lean, y + 1.25 - lean * .4, z); for (const e of [-.9, .9]) S.beam(new V(u - .3, y, z + e), top.clone().add(new V(0, 0, e)), .07, .07, rust).beam(new V(u + .35, y, z + e), top.clone().add(new V(0, 0, e)), .07, .07, rust); for (const h of [0, .42]) S.beam(top.clone().add(new V(-.08 - h * .3, -h, -1.2)), top.clone().add(new V(-.08 - h * .3, -h - lean * .3, 1.2)), .05, .3, { color: HUE.hazard, kind: 7 }); }
    for (const [b, x, h] of [[3.5, 13, 1], [4.1, 14.1, 1], [3.3, 14.4, 1], [-2.9, 26, 1]]) { const [u, y, z] = q(b, x); S.drum(u, y - .2, z, .36, .36, 1.05 * h, { seg: 16, color: [0x3f5a70, 0x8a5a34, 0x54605a][floor(rnd() * 3)], kind: 23, gloss: .4 }); for (const k of [.3, .62]) S.drum(u, y + k - .2, z, .385, .385, .06, { seg: 16, ...rust }); } }

  // One track of footprints goes to the door.

  for (let i = 0; i < 46; i++) { const x = -11 + i * .92, b = .15 + .5 * sin(i * .17) + (i % 2 ? .17 : -.17) + (x > 21 ? 1.5 : 0), z = axis(x) + b / E; if (x < END - 1.6) S.box(x, dust(x, z) - .02, z, .3, .03, .13, { yaw: Math.atan(SLANT), color: 0x5c5850, kind: 24 }); }

  // Fallen rock along the wall.

  for (let i = 0; i < 90; i++) { const x = -12 + rnd() * 45, b = 2.6 + rnd() * 1.6, z = axis(x) + b / E, r = .06 + rnd() ** 3 * .5; if (z > B) S.add(new THREE.IcosahedronGeometry(r, 0).scale(1, .7, 1.2).rotateY(rnd() * 6), { color: [0x77736b, 0x8f7d66, 0x4a4a4e][i % 3], kind: 22, at: [x, dust(x, z) + r * .2, z] }); }

  await K.rest();
  W.mesh(S);

  for (let i = 0; i < 90; i++) { const x = -18 + rnd() * 50; W.mote([x, FLOOR + .3 + rnd() * 6.5, axis(x) + (rnd() - .4) * 7], [.10, .11, .12]); }

  // The lamp that still tries hangs by one wire and swings a little.

  const L = K.deep(), at0 = [13, 4.8, axis(13) + .6], [lx, , lz] = at0;
  L.bar(new V(lx - .5, 4.8, lz), new V(lx - .55, 3.62, lz), .02, { color: 0x1c1c1c }).bar(new V(lx + .5, 4.5, lz), new V(lx + .62, 3.9, lz), .02, { color: 0x1c1c1c });
  L.beam(new V(lx - .8, 3.66, lz), new V(lx + .8, 3.36, lz), .34, .12, { color: 0x3a3c3c, gloss: .4 }).beam(new V(lx - .7, 3.56, lz), new V(lx + .7, 3.3, lz), .2, .09, { color: 0xd8f0ea, kind: 26, glow: 2.4 });
  const swing = W.mesh(L, at0), axle = W.turn(13, 1, 0, 0);
  return W.done(t => swing.setRotationFromAxisAngle(axle, .07 * sin(t * .8) + .02 * sin(t * 1.9)));
}
