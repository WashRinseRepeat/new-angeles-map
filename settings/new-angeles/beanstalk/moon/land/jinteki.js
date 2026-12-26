// The Jinteki Development Complex. A garden under glass stands in a lotus of white petals. The gate and the garden face
// south, toward the visitors. The sterile labs and the clone dormitories stand behind, to the north. Shapes INVENTED.

import { SITES } from '../layout.js';
import { station, person, folk } from './tranquility.js';

export const site = { ...SITES.jinteki, accent: 0xff5a64 };

const RED = 0xe0303a, WHITE = 0xc9c6be, ROSE = 0xffb3c4;

// Gives each face of a crown its own shade, so it reads as leaves and blossom.

export function leafy({ THREE, rnd }, g, color) {
  const n = g.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color(), b = new THREE.Color(color);
  for (let i = 0; i < n; i += 3) { c.copy(b).multiplyScalar(.62 + rnd() * .6); for (let k = 0; k < 3; k++) a.set([c.r, c.g, c.b], (i + k) * 3); }
  return g.setAttribute('color', new THREE.BufferAttribute(a, 3));
}

// Draws a picture on a canvas of w x h pixels and returns it as a color texture.

const paint = (THREE, w, h, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

// Cherry trees, tall and thin in the low gravity. tree() plants one and returns the middles of its boughs. The wood and
// a soft core of each bough go to the kit; the blossom is one mesh of cut-out sprays, added by done(). Tsuki-no-Miyako
// has a few as well. dist is how far the blossom shows.

export function grove(K, dist = 1100) {
  const { THREE, V, rnd, TAU } = K, near = K.near(dist), pos = [], nor = [], uv = [], col = [], c = new THREE.Color(), n = new V(), a = new V(), b = new V(), UP = new V(0, 1, 0), TONES = [0xf6a9c3, 0xffd3e0, 0xe987ab, 0xfff0f3];
  const spray = (p, out, s, tone, flat = false) => {
    n.copy(out).normalize(); a.set(rnd() - .5, flat ? 0 : rnd() - .5, rnd() - .5).normalize(); if (!flat) a.addScaledVector(n, -.6 * a.dot(n)).normalize(); b.crossVectors(flat ? UP : n, a).normalize();
    c.set(tone).multiplyScalar(.8 + rnd() * .3);
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { pos.push(p.x + (a.x * u + b.x * v) * s, p.y + (a.y * u + b.y * v) * s, p.z + (a.z * u + b.z * v) * s); nor.push(n.x, n.y + .35, n.z); uv.push(u * .5 + .5, v * .5 + .5); col.push(c.r, c.g, c.b); }
  };
  return {
    tree(x, y, z, h) {
      const t = rnd() * TAU, bend = h * .12, bark = { color: 0x4a3630, gloss: 0, seg: 5 }, P = [new V(x, y - .3, z), new V(x + Math.cos(t) * bend * .7, y + h * .24, z + Math.sin(t) * bend * .7), new V(x + Math.cos(t) * bend, y + h * .42, z + Math.sin(t) * bend), new V(x + Math.cos(t) * bend * .4, y + h * .64, z + Math.sin(t) * bend * .4)], boughs = [];
      for (let i = 0; i < 3; i++) K.bar(P[i], P[i + 1], h * (.036 - i * .008), { ...bark, r1: h * (.028 - i * .008) });
      for (let i = 0; i < 7; i++) {
        const e = t + i * TAU / 6 + rnd() * .7, r = i ? h * (.2 + rnd() * .16) : 0, s = h * (.13 + rnd() * .06), q = new V(x + Math.cos(e) * r, y + h * (i ? .54 + rnd() * .24 : .86), z + Math.sin(e) * r), from = P[2 + i % 2], mid = from.clone().lerp(q, .55).add(new V(0, -h * .03, 0));
        if (i) { K.bar(from, mid, h * .013, { ...bark, seg: 4 }); near.bar(mid, q, h * .009, { ...bark, seg: 4 }); }
        const g = new THREE.IcosahedronGeometry(1, 0), v = g.attributes.position;
        for (let k = 0; k < v.count; k++) { const m = 1 + .2 * Math.sin(v.getX(k) * 9 + v.getY(k) * 7 + v.getZ(k) * 11 + i); v.setXYZ(k, v.getX(k) * s * m * .5, v.getY(k) * s * m * .28, v.getZ(k) * s * m * .5); }
        K.add(g, { color: [0xf0a3b8, 0xe596ad, 0xf4b1c2][i % 3], gloss: 0, glow: .1, at: [q.x, q.y, q.z] });
        for (let k = 0; k < 46; k++) { const u = rnd() * 2 - 1, w = rnd() * TAU, m = Math.sqrt(1 - u * u), o = new V(Math.cos(w) * m, u, Math.sin(w) * m), f = .6 + rnd() * .65; spray(new V(q.x + o.x * s * 1.25 * f, q.y + o.y * s * .72 * f - (u < -.2 ? rnd() * s * .5 : 0), q.z + o.z * s * 1.25 * f), o, s * (.26 + rnd() * .16), TONES[rnd() * 4 | 0]); }
        for (let k = 0; k < 3; k++) { const w = rnd() * TAU, o = new V(Math.cos(w) * s * 1.5, s * (rnd() - .2), Math.sin(w) * s * 1.5).add(q); near.bar(q, o, h * .004, { ...bark, r1: .02, seg: 3 }); spray(o, UP, s * .22, TONES[1]); }
        boughs.push(q);
      }
      for (let k = 0; k < 9; k++) { const w = rnd() * TAU, r = Math.sqrt(rnd()) * h * .42; spray(new V(x + Math.cos(w) * r, y + .12 + k * .004, z + Math.sin(w) * r), UP, .5 + rnd() * .7, TONES[k % 2], true); }
      return boughs;
    },
    done() {
      const map = paint(THREE, 128, 128, g => { for (let i = 0; i < 80; i++) { const e = rnd() * TAU, d = Math.sqrt(rnd()) * 54, x = 64 + Math.cos(e) * d, y = 64 + Math.sin(e) * d, r = 4 + rnd() * 3.5, t = rnd() * 7; for (let k = 0; k < 5; k++) { const e = t + k / 5 * TAU; g.fillStyle = ['#ffffff', '#ffeef3', '#fbd9e4'][i % 3]; g.beginPath(); g.ellipse(x + Math.cos(e) * r * .62, y + Math.sin(e) * r * .62, r * .55, r * .4, e, 0, 7); g.fill(); } g.fillStyle = '#c8406c'; g.beginPath(); g.arc(x, y, r * .2, 0, 7); g.fill(); } });
      const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const mesh = new THREE.Mesh(geo, K.lit(new THREE.MeshStandardMaterial({ map, vertexColors: true, alphaTest: .35, side: THREE.DoubleSide, roughness: 1 }), { key: 'blossom', emit: 'totalEmissiveRadiance += diffuseColor.rgb * mix(.16, .24, uNight);' }));
      mesh.userData.noShadow = true; K.group.add(mesh);
      return mesh;
    },
  };
}

// Petals that let go of the boughs in gusts, drift on the fans' wind and settle on the floor. Moved in the shader.

export function petalfall(K, boughs, count, floor) {
  const { THREE, rnd } = K, pos = [], o = [], sd = [], idx = [];
  for (let i = 0; i < count; i++) {
    const g = rnd() * boughs.length | 0, b = boughs[g], s = [rnd(), rnd(), rnd(), rnd()];
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(u, v, 0); o.push(b.x, b.y, b.z, (g / 7 | 0) * .37 % 1); sd.push(...s); }
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('aO', new THREE.Float32BufferAttribute(o, 4)).setAttribute('aS', new THREE.Float32BufferAttribute(sd, 4)).setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: { uTime: K.light.uTime, uFloor: { value: floor } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aO, aS; uniform float uTime, uFloor; varying vec2 vU; varying float vA;
      void main() {
        float k = fract(uTime / (11. + 5. * aS.y) + aO.w + aS.x * .4), gust = .6 + .4 * sin(uTime * .31 + aO.w * 6.28), a = uTime * (.8 + 1.6 * aS.z) + aS.w * 6.28;
        vec3 p = aO.xyz + (vec3(aS.y, .5, aS.z) - .5) * 5.;
        p.xz += vec2(.8, .55) * k * k * 17. * gust + vec2(sin(uTime * 1.1 + aS.w * 20.), cos(uTime * .9 + aS.x * 20.)) * 1.1 * k;
        p.y = mix(p.y, uFloor, smoothstep(0., .9, k)) + sin(uTime * 1.7 + aS.x * 30.) * .35 * k * (1. - k);
        float d = distance(cameraPosition, p), s = max(.17, d * .0011);
        p += (vec3(cos(a), .5 * sin(a), sin(a)) * position.x + vec3(-sin(a) * .5, cos(a * 1.3), cos(a) * .5) * position.y) * s;
        vU = position.xy; vA = smoothstep(3., 8., d) * smoothstep(0., .05, k) * (1. - smoothstep(.94, 1., k));
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `varying vec2 vU; varying float vA;
      void main() {
        float r = length(vec2(vU.x * (1.35 - .35 * vU.y), vU.y));
        if (r > .95 || vU.y > .5 + abs(vU.x) * 1.4) discard;
        gl_FragColor = vec4(mix(vec3(.85, .32, .48), vec3(1., .74, .82), vU.y * .5 + .5), vA);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false; mesh.userData.noShadow = true; K.group.add(mesh);
  return mesh;
}

// The surface of the ponds in one mesh: rings run out from where a carp has risen, and the lanterns glint in them.
// Each pond is { x, y, z, r, turn, k }, k its length over its width.

export function water(K, ponds, glow = [1, .66, .42]) {
  const { THREE } = K, pos = [], q = [];
  for (const { x, y, z, r, turn = 0, k = 1.3 } of ponds) { const g = new THREE.CircleGeometry(r, 48).rotateX(-Math.PI / 2).scale(k, 1, 1).rotateY(turn).translate(x, y, z).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); q.push(x, z, r); } }
  const mesh = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('aQ', new THREE.Float32BufferAttribute(q, 3)), new THREE.ShaderMaterial({
    uniforms: { uTime: K.light.uTime, uGlow: { value: new THREE.Vector3(...glow) } },
    vertexShader: 'attribute vec3 aQ; varying vec3 vP, vQ; void main() { vP = position; vQ = aQ; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uTime; uniform vec3 uGlow; varying vec3 vP, vQ;
      float h(float x) { return fract(sin(x * 91.7) * 43758.5); }
      void main() {
        vec2 p = vP.xz - vQ.xy, g = vec2(0.); float px = max(length(fwidth(p)), 1e-3), fine = 1. - smoothstep(.25, 1.4, px), rim = 0.;
        for (int i = 0; i < 5; i++) {
          float t = uTime / 6. + float(i) * .2 + h(vQ.x), n = floor(t), f = fract(t), s = n * 7.3 + float(i) * 3.1 + vQ.z, a = h(s) * 6.28;
          vec2 d = p - vec2(cos(a), sin(a)) * vQ.z * .8 * sqrt(h(s + 5.)); float l = length(d), w = (l - f * 9.) * 3.;
          float e = exp(-w * w * .35) * (1. - f); g += d / max(l, .1) * sin(w * 2.) * e; rim += e;
        }
        g += .25 * vec2(sin(p.x * 1.3 + p.y * .7 + uTime * .8), cos(p.y * 1.5 - p.x * .6 + uTime * .7));
        vec3 N = normalize(vec3(-g.x * .3 * fine, 1., -g.y * .3 * fine)), E = normalize(cameraPosition - vP), R = reflect(-E, N);
        float f = .05 + .95 * pow(1. - max(dot(N, E), 0.), 4.), edge = smoothstep(.75, 1., length(p) / vQ.z);
        vec3 c = mix(vec3(.012, .06, .075), vec3(.05, .13, .12), edge);
        c += uGlow * f * (.04 + .14 * smoothstep(.0, .5, 1. - R.y)) + uGlow * fine * (.5 * pow(max(sin(R.x * 34. + p.x * .7 + sin(p.y * .9) * 2.) * sin(R.z * 31. + p.y * .6 + sin(p.x * 1.1) * 2.), 0.), 14.) + .05 * rim);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.userData.noShadow = true; K.group.add(mesh);
  return mesh;
}

// Rainbow carp that circle the ponds just under the surface, in one draw. Returns their update.

export function koi(K, ponds, count, dist = 700) {
  const { THREE, V, rnd, TAU } = K, M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V(0, 1, 0), one = new V(1, 1, 1), sp = new V();
  const fish = Array.from({ length: count }, (_, i) => ({ p: ponds[i % ponds.length], r: .25 + rnd() * .6, a: rnd() * TAU, w: (.05 + rnd() * .09) * (rnd() < .5 ? -1 : 1), k: rnd() * 9 }));
  const carp = K.copies(S => { const w = { color: 0xffffff, gloss: .9, glow: .5 }; S.add(new THREE.SphereGeometry(1, 8, 5).scale(.4, .2, 1.2), w); S.add(new THREE.SphereGeometry(1, 6, 4).scale(.26, .12, .4), { ...w, color: 0xd8382a, at: [.05, .13, .2] }); for (const k of [-1, 1]) { S.beam(new V(0, .02, -1), new V(k * .45, .02, -1.9), .4, .05, w); S.beam(new V(k * .3, 0, .4), new V(k * .75, 0, .05), .3, .04, w); } }, fish.map(() => M4), { moving: true, dist });
  fish.forEach((_, i) => carp.setColorAt(i, new THREE.Color([0xff6a2a, 0xffffff, 0xffc23a, 0x5ad0ff, 0xff4a78, 0x9dff9a][i % 6])));
  return t => {
    fish.forEach((f, i) => {
      const { x, y, z, r, turn = 0, k = 1.3 } = f.p, a = f.a + t * f.w, rr = r * f.r * (1 + .12 * Math.sin(t * .4 + f.k)), u = Math.cos(a) * rr * k, v = Math.sin(a) * rr, c = Math.cos(turn), s = Math.sin(turn), du = -Math.sin(a) * k * Math.sign(f.w), dv = Math.cos(a) * Math.sign(f.w);
      sp.set(x + u * c + v * s, y + .04, z - u * s + v * c); q.setFromAxisAngle(up, Math.atan2(du * c + dv * s, -du * s + dv * c) + .2 * Math.sin(t * 5 + f.k));
      carp.setMatrixAt(i, M4.compose(sp, q, one));
    });
    carp.instanceMatrix.needsUpdate = true;
  };
}

export default function build(K) {
  const { THREE, V, HUE, at, rnd, lerp, TAU } = K, [X, Z] = K.center, R = 132, CZ = Z + 60, Y = at(X, CZ), near = K.near(1100);
  const white = { color: WHITE, kind: 4, gloss: .4 }, P = (x, h, z) => new V(x, at(x, z) + h, z);

  K.place({
    name: 'Jinteki Development Complex', kicker: 'Clone design and offices', district: site.district, at: new V(X, Y + 28, CZ), view: { dist: 430, az: -24, pol: 64 },
    text: ['Clients smell the cherry trees before they see them. That is the first thing Jinteki sells here.',
      'The trees are gene-crafted, and so is every rainbow carp in the ponds. Jinteki holds the patent on each fish. The garden tells a visitor that home can be packed and carried to another world. Behind it stand the clean rooms, where airlessness outside the wall does half the work of the filters and keeps the curious at a distance.',
      'Most of the clones who mine for Melange are Henrys, and the Henry line is looked after here. New models go out among the workers now and then without an announcement. Somebody watches how long it takes the others to notice.'],
  });

  // ---------- the lotus: two rows of petals round the glass ----------

  // A petal starts on the circle r0 at angle a, rises along a curve that leans outward, and ends in a point.

  // The outside carries fine veins. A red pulse runs along the edge from the root to the tip, petal after petal.

  const pulse = { pos: [], uv: [] };
  const petal = (a, r0, w, prof, y0, color, edge) => {
    const n = 12, m = 6, pos = [], c = [Math.cos(a), Math.sin(a)], s = [-c[1], c[0]];
    const curve = new THREE.CatmullRomCurve3(prof.map(([r, h]) => new V(r, h, 0)));
    const pt = (i, j, off = 0) => {
      const u = i / n, v = j / m * 2 - 1, q = curve.getPoint(u), t = curve.getTangent(u), half = w * (.5 + .5 * Math.sin(Math.min(1, u * 1.7) * Math.PI / 2)) * Math.pow(1 - u ** 2.6, .62), o = v * half;
      const cup = v * v * half * .3, r = r0 + q.x - t.y * (cup + off), h = y0 + q.y + t.x * (cup + off);
      return new V(X + c[0] * r + s[0] * o, h, CZ + c[1] * r + s[1] * o);
    };
    for (const [off, col, glow, flip] of [[-.6, color, .04, 0], [.6, ROSE, .1, 1]]) {
      const p = [];
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const A = pt(i, j, off), B = pt(i + 1, j, off), C = pt(i + 1, j + 1, off), D = pt(i, j + 1, off); for (const q of flip ? [A, B, C, A, C, D] : [A, C, B, A, D, C]) p.push(q.x, q.y, q.z); }
      K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), { color: col, glow, gloss: .35, kind: 4 });
    }
    for (const j of [0, m]) for (let i = 0; i < n; i++) K.beam(pt(i, j), pt(i + 1, j), .7, 1.6, { color: edge, glow: 1.5, kind: 6 });
    for (let i = 1; i < n - 1; i++) K.beam(pt(i, m / 2, -.9), pt(i + 1, m / 2, -.9), .8, .5, { color: 0x9a968d, gloss: .4 });
    for (const j of [1, 2, 4, 5]) for (let i = 0; i < n - 2; i++) near.beam(pt(i, j, -.72), pt(i + 1, j, -.72), .34, .3, { color: 0xd98a92, glow: .22 });
    for (let i = 2; i < n - 1; i++) for (const k of [-1, 1]) for (let q = 0; q < 2; q++) near.beam(pt(i + q * .3, m / 2 + k * q, -.8), pt(i + q * .3 + .3, m / 2 + k * (q + 1), -.8), .22, .24, { color: 0xc99a98, glow: .16 });
    for (let i = 1; i < 5; i++) for (let q = 0; q < m; q++) near.beam(pt(i * 2, q, -.66), pt(i * 2, q + 1, -.66), .16, .14, { color: 0x7a766f });
    const ph = ((a / TAU * 12) % 12 + 12) % 12 / 12;
    for (const j of [0, m]) for (let i = 0; i < n; i++) {
      const A = pt(i, j), B = pt(i + 1, j), x = new V(-s[0], 0, -s[1]).multiplyScalar(.62), u = new V(0, 1, 0).multiplyScalar(1.05), q = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
      for (let k = 0; k < 4; k++) { const g = (P, e) => P.clone().addScaledVector(x, e[0]).addScaledVector(u, e[1]), a1 = g(A, q[k]), b1 = g(A, q[(k + 1) % 4]), c1 = g(B, q[(k + 1) % 4]), d1 = g(B, q[k]); for (const [v, w1] of [[a1, i], [b1, i], [c1, i + 1], [a1, i], [c1, i + 1], [d1, i + 1]]) { pulse.pos.push(v.x, v.y, v.z); pulse.uv.push(w1 / n, ph); } }
    }
  };
  const gate = a => Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2)));
  for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * TAU + Math.PI / 2; const o = Math.max(0, 1 - gate(a) / 1.5); petal(a, R + 4, 33, [[0, 0], [16 + 6 * o, 14 - 7 * o], [25 + 13 * o, 36 - 22 * o], [22 + 34 * o, 62 - 36 * o]], Y - 1, WHITE, RED); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + Math.PI / 2; if (gate(a) < .1) continue; petal(a, R + 14, 36, [[0, 0], [24, 8], [50, 15], [74, 32]], Y - 1.5, 0xb5b1a8, RED); K.pool(X + Math.cos(a) * (R + 52), CZ + Math.sin(a) * (R + 52), 62, .55, [1, .4, .42]); }
  {
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pulse.pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(pulse.uv, 2));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uTime: K.light.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform float uTime; varying vec2 vU; void main() { float w = fract(uTime / 7. - vU.y) * 1.8 - vU.x, k = exp(-w * w * (w > 0. ? 14. : 120.)); gl_FragColor = vec4(vec3(2.6, .42, .4) * k, 1.); }' }));
    m.userData.noShadow = true; K.group.add(m);
  }
  K.glass(X, CZ, R, { h: .5, collar: 4, win: 0, ribs: 24, rings: 3, tint: 0xffd6c8, glow: .9, ribColor: 0xd8d5cd, ribGlow: .3, clouds: .35 });

  // ---------- the garden ----------

  const F = Y + .8, disc = (x, z, r, h, o, k = 1.3) => K.add(new THREE.CylinderGeometry(r, r * 1.02, .5, 40).scale(k, 1, 1).rotateY(o.turn ?? 0), { ...o, at: [x, h - .25, z] });
  K.drum(X, Y - .5, CZ, R - 1, R - 1, 1.3, { seg: 72, color: 0x5f8a4c, glow: .09, gloss: 0 });
  const ponds = [[-46, 22, 27, .4], [38, 40, 24, -.5], [22, -38, 31, .2], [-52, -44, 18, -.3]], beds = [], ponds3 = [], trees = grove(K, 1100), boughs = [];
  const inPond = (x, z, m) => ponds.some(([px, pz, r, t]) => { const dx = x - px, dz = z - pz, c = Math.cos(t), s = Math.sin(t); return Math.hypot((dx * c - dz * s) / 1.3, dx * s + dz * c) < r + m; });
  for (const [px, pz, r, turn] of ponds) {
    disc(X + px, CZ + pz, r + 2.4, F + .2, { color: 0xb9b2a2, gloss: .1, turn }); disc(X + px, CZ + pz, r, F + .3, { color: 0x12363f, glow: .1, gloss: .4, turn });
    for (let i = 0; i < 16; i++) { const a = rnd() * TAU, q = r * (.45 + rnd() * .45), x = X + px + Math.cos(a) * q, z = CZ + pz + Math.sin(a) * q; K.drum(x, F + .55, z, 1.5, 1.6, .12, { seg: 9, color: 0x3f8a4c, glow: .05 }); if (i % 3 == 0) for (let k = 0; k < 6; k++) { const b = k / 6 * TAU; near.bar(new V(x, F + .7, z), new V(x + Math.cos(b) * 1, F + 1.7, z + Math.sin(b) * 1), .3, { r1: .05, color: ROSE, glow: .35, seg: 4 }); } }
    for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, x = X + px, z = CZ + pz, c = Math.cos(turn), s = Math.sin(turn), u = Math.cos(a) * (r + 2) * 1.3, v = Math.sin(a) * (r + 2); if (rnd() < .6) K.add(new THREE.IcosahedronGeometry(.8 + rnd() * 1.5, 0).scale(1.2, .7, 1), { color: 0x77736b, gloss: .1, at: [x + u * c + v * s, F + .5, z - u * s + v * c] }); }
    beds.push(new V(X + px, F, CZ + pz)); ponds3.push({ x: X + px, y: F + .47, z: CZ + pz, r, turn });
  }

  // Raked white gravel, stepping paths, and a red bridge over each of the two front ponds.

  const path = [[0, 128], [-6, 88], [4, 58], [-4, 14], [-16, -12], [-22, -70], [0, -100]].map(([x, z]) => new V(X + x, F + .16, CZ + z)), line = new THREE.CatmullRomCurve3(path).getPoints(44);
  for (let i = 0; i < 44; i++) K.beam(line[i], line[i + 1].clone().lerp(line[i], -.12), 7, .3, { color: 0xd8d0c0, gloss: 0, glow: .04 });
  for (const [x, z, r] of [[78, -8, 21], [-88, -6, 19]]) { disc(X + x, CZ + z, r, F + .3, { color: 0xcfc8b8, gloss: 0 }, 1.1); for (let k = 1; k < 5; k++) near.add(new THREE.TorusGeometry(r * k / 5.4, .16, 4, 40).rotateX(Math.PI / 2), { color: 0x9e978a, at: [X + x, F + .34, CZ + z] }); for (let k = 0; k < 3; k++) K.add(new THREE.IcosahedronGeometry(2 + rnd() * 2.4, 1).scale(1, 1.5, .8), { color: 0x55534f, at: [X + x + (rnd() - .5) * 14, F + 1, CZ + z + (rnd() - .5) * 12] }); }
  for (const [px, pz, len] of [[-46, 22, 78], [38, 40, 70]]) {
    const b = k => new V(X + px + (k - .5) * len, F + .4 + Math.sin(k * Math.PI) * 6.4, CZ + pz);
    for (let i = 0; i < 14; i++) { K.beam(b(i / 14), b((i + 1.05) / 14), 4.2, .5, { color: 0xa82a2c, gloss: .5 }); for (const o of [-2, 2]) { const d = new V(0, 1.7, o); K.beam(b(i / 14).add(d), b((i + 1) / 14).add(d), .28, .28, { color: RED, gloss: .5, glow: .25 }); K.bar(b(i / 14).add(new V(0, 0, o)), b(i / 14).add(new V(0, 2.1, o)), .14, { color: RED }); } }
  }
  for (let i = 0, n = 0; i < 900 && n < 84; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * (R - 12), x = Math.cos(a) * r, z = Math.sin(a) * r; if (inPond(x, z, 6) || line.some(p => Math.hypot(p.x - X - x, p.z - CZ - z) < 7) || Math.hypot(x, z + 96) < 30 || Math.hypot(x - 78, z + 8) < 25 || Math.hypot(x + 88, z + 6) < 23) continue; n++; const b = trees.tree(X + x, F, CZ + z, 9 + rnd() * 12 * (1.15 - r / R)); if (n % 2) boughs.push(...b); }
  for (let i = 0; i < 30; i++) { const p = line[i * 1.45 | 0], o = i % 2 ? 5 : -5, x = p.x + o, z = p.z; near.box(x, F, z, .7, 1.7, .7, { color: 0x8b877d }); near.box(x, F + 1.7, z, 1.1, .8, 1.1, { color: 0xffc98a, glow: 2.4 }); near.box(x, F + 2.55, z, 1.7, .35, 1.7, { color: 0x6d6a62 }); if (i % 3 == 0) K.pool(x, z, 26, .6, [1, .75, .55]); }
  for (const p of beds) K.pool(p.x, p.z, 52, .75, [1, .8, .74]);

  // Benches and red parasols beside the path, flower beds, and visitors who sit or stand.

  for (let i = 0; i < 22; i++) {
    const p = line[3 + i * 1.8 | 0], s = i % 2 ? 1 : -1, x = p.x + s * (6.6 + rnd() * 2), z = p.z + rnd() * 2; if (inPond(x - X, z - CZ, 2.5)) continue;
    const turn = s > 0 ? -TAU / 4 : TAU / 4;
    near.box(x, F + .45, z, .6, .12, 2.6, { color: 0x9a7452 }); for (const o of [-1, 1]) near.box(x, F, z + o, .5, .45, .14, { color: 0x3a3032 });
    if (i % 3 === 0) { near.bar(new V(x + s, F, z), new V(x + s, F + 3, z), .06, { color: 0x3a2a24 }); near.drum(x + s, F + 2.7, z, 1.9, .05, .8, { seg: 12, color: RED, glow: .35 }); }
    if (i % 4) person(K, near, x, F + .1, z + .6, turn, [0x3a4a6a, 0x8a3a42, 0xe0d8c8][i % 3], { sit: true }); if (i % 3) person(K, near, x - s * 1.5, F + .3, z - 1.6, turn + Math.PI, [0x26262c, 0xd0c4b0, 0x6b1f26][i % 3]);
  }
  for (let i = 0; i < 330; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * (R - 9), x = Math.cos(a) * r, z = Math.sin(a) * r; if (inPond(x, z, 3) || line.some(p => Math.hypot(p.x - X - x, p.z - CZ - z) < 4.5) || Math.hypot(x - 78, z + 8) < 25 || Math.hypot(x + 88, z + 6) < 23 || Math.hypot(x, z + 96) < 30) continue; const c = [0xc2465e, 0x7a62c0, 0xf4e2a0, 0x3f7a42, 0x4e8c4a, 0xf08a5a][i % 6]; for (let k = 0; k < 2; k++) near.add(new THREE.IcosahedronGeometry(.6 + rnd() * .6, 0).scale(1, .7, 1), { color: c, gloss: 0, glow: .1, at: [X + x + rnd() * 2, F + .35, CZ + z + rnd() * 2] }); }
  const GUEST = 40, STAFF = 26, crowd = folk(K, GUEST + STAFF, { dist: 1000 }), gait = Array.from({ length: GUEST }, () => [rnd(), (rnd() < .5 ? -1 : 1) * (.7 + rnd() * .5), (rnd() - .5) * 4.6]);

  // The client hall at the back of the garden: three stepped white decks under red eaves, open to the pond.

  for (let k = 0; k < 3; k++) {
    const w = 54 - k * 13, d = 24 - k * 5, y = F + k * 9.4, z = CZ - 98;
    K.box(X, y, z, w, 7.4, d, { color: 0xe2dccd, win: 0, gloss: .3 });
    K.box(X, y + .8, z + d / 2 - .1, w - 3, 5.4, .6, { color: 0xffd9a6, glow: .85 }); for (let i = 0; i <= 12; i++) K.box(X + (i / 12 - .5) * (w - 3), y + .5, z + d / 2 + .3, .45, 6.6, .5, { color: 0x3a1c1c });
    K.box(X, y + 7.5, z, w + 7, .7, d + 7, { color: 0x33343a, gloss: .4 }); K.box(X, y + 8.3, z, w + 2, .8, d + 2, { color: 0x26272c, gloss: .4 }); K.box(X, y + 7.1, z, w + 7.6, .3, d + 7.6, { color: RED, glow: .9 });
  }
  K.letters('JINTEKI', { at: new V(X, F + 33, CZ - 90), yaw: 0, size: 5, color: 0xff4a52, mode: 'lit', glow: 1.5 });
  K.box(X, F + 27.5, CZ - 90.6, 30, .6, .6, { color: HUE.iron });

  // ---------- the gate on the south side ----------

  const S0 = CZ + R + 6;
  K.tube([[X, S0 - 8], [X, S0 + 76]], 5.5, { nodes: false, color: 0xd2cfc7, bandColor: RED, band: 1.8, windows: true });
  for (let i = 0; i < 6; i++) for (const o of [-13, 13]) { const z = S0 + 6 + i * 13, y = at(X + o, z); K.box(X + o, y - .3, z, .9, 6, .9, { color: 0x2a2a2e }); K.box(X + o, y + 5.7, z, 2.4, 3.6, 2.4, { color: 0xff5a48, glow: 1.6 }); K.box(X + o, y + 9.4, z, 3.2, .5, 3.2, { color: 0x2a2a2e }); if (i % 2 == 0) K.pool(X + o, z, 26, .7, [1, .42, .36]); }
  const padY = K.pad(X, S0 + 104, 27, { mark: 'ring', paint: RED, light: 'ruby', color: 0x5a5a5c });
  K.box(X, padY, S0 + 100, 12, 2.6, 5, { color: 0xb9b6b0, gloss: .8 }); K.box(X, padY + 1.6, S0 + 103, 6, 1.6, 6, { color: 0x15161a, gloss: 1 }); K.box(X, padY + 2.65, S0 + 97, 13, .3, .5, { color: RED, glow: 2 });

  // ---------- the labs: white halls that branch like a stem from the garden's back, and one sterile dome ----------

  // A glazed clean-room bay on a wall, its front facing yaw: white light, and a row of red-lit tanks with a body in each.

  const bay = (x, y, z, yaw, h, vats) => {
    const f = [-Math.sin(yaw), Math.cos(yaw)], s = [Math.cos(yaw), Math.sin(yaw)], b = (S, o, d, u, w, H, D, c) => S.box(x + s[0] * o + f[0] * d, y + u, z + s[1] * o + f[1] * d, w, H, D, { yaw, ...c });
    b(K, 0, .4, 0, 10.4, .5, 4.4, { color: 0xb9b6ae }); b(K, 0, .4, h, 10.8, .6, 4.8, { color: 0xc9c6be, kind: 2 }); b(K, 0, .2, .5, 10, h - .5, .3, { color: vats ? 0xffd8d4 : 0xe8f0ff, glow: vats ? .5 : 1.1 });
    for (const o of [-5.1, 5.1]) b(K, o, .4, 0, .4, h, 4.4, { color: 0xb9b6ae }); b(K, 0, 2.6, h - .2, 10, .25, .3, { color: vats ? RED : 0xffffff, glow: 1.8 });
    for (const o of [-2.5, 0, 2.5]) b(near, o, 2.5, .5, .14, h - .5, .14, { color: 0x4a4c52, gloss: .6 }); b(near, 0, 2.5, h * .5, 10, .12, .12, { color: 0x4a4c52, gloss: .6 });
    if (vats) for (let i = 0; i < 6; i++) { const o = -4.2 + i * 1.68, X1 = x + s[0] * o + f[0] * 1.3, Z1 = z + s[1] * o + f[1] * 1.3; near.drum(X1, y + .5, Z1, .72, .72, .5, { seg: 9, color: 0x3a3a40, gloss: .6 }).drum(X1, y + 1, Z1, .6, .6, h - 2.2, { seg: 9, color: 0xff3a3a, glow: 1.1, open: true }).drum(X1, y + h - 1.2, Z1, .72, .5, .5, { seg: 9, color: 0x3a3a40, gloss: .6 }); near.box(X1 + f[0] * .58, y + 1.4, Z1 + f[1] * .58, .34, 1.7, .1, { yaw, color: 0x5a1010, glow: .5 }); }
    else { for (const o of [-3, 0, 3]) { b(near, o, 1.2, .5, 2, 1, 1, { color: 0xd8dade, gloss: .5 }); b(near, o, 1.2, 1.6, 1, .7, .1, { color: 0x7fd8ff, glow: 1.4 }); } person(K, near, x + f[0] * 1.8 + s[0] * 1.5, y + .5, z + f[1] * 1.8 + s[1] * 1.5, rnd() * 6, 0xf0f0f0); }
  };

  const hall = (x, z, len, w, h, yaw) => {
    const y = at(x, z) - .6, f = [-Math.sin(yaw), Math.cos(yaw)], s = [Math.cos(yaw), Math.sin(yaw)], pf = [], n = 8, p = [];
    for (let i = 0; i <= n; i++) { const a = i / n * Math.PI; pf.push([Math.cos(a) * w / 2 * (1 + .1 * Math.sin(a)), Math.pow(Math.sin(a), .6) * h]); }
    const v = (i, e) => new V(x + s[0] * pf[i][0] + f[0] * e, y + pf[i][1], z + s[1] * pf[i][0] + f[1] * e);
    for (let i = 0; i < n; i++) { const a = v(i, -len / 2), b = v(i + 1, -len / 2), c = v(i + 1, len / 2), d = v(i, len / 2); for (const q of [a, b, c, a, c, d]) p.push(q.x, q.y, q.z); }
    for (const e of [-1, 1]) for (let i = 0; i < n; i++) for (const q of [new V(x + f[0] * e * len / 2, y, z + f[1] * e * len / 2), v(i, e * len / 2), v(i + 1, e * len / 2)]) p.push(q.x, q.y, q.z);
    K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), white);
    for (const o of [-1, 1]) for (let k = 0, m = len / 13 | 0; k < m; k++) bay(x + s[0] * o * w * .52 + f[0] * ((k + .5) / m * len - len / 2), y + .8, z + s[1] * o * w * .52 + f[1] * ((k + .5) / m * len - len / 2), K.face(s[0] * o, s[1] * o), h * .52, k % 3 !== 1);
    for (let k = 0; k < 4; k++) { const e = (k / 3 - .5) * len * .7, q = v(n / 2 + (k % 2 ? 1 : -1), e); K.drum(q.x, q.y - 1, q.z, 1.9, 1.9, 4.6, { seg: 12, color: 0x7d7b75, kind: 2, gloss: .3 }).drum(q.x, q.y + 3.6, q.z, 2.3, 1.2, .9, { seg: 12, color: 0x77757a, gloss: .5 }).drum(q.x, q.y + 2.7, q.z, 2, 2, .4, { seg: 12, color: RED, glow: .9, open: true }); near.sag(new V(q.x, q.y + 1, q.z), v(n / 2 + (k % 2 ? 2 : -2), e + 6), .35, .1, 5, { color: 0x8a8780, seg: 6 }); }
    for (let k = 0, m = len / 20 | 0; k <= m; k++) { const e = (k / m - .5) * (len - 2); for (let i = 0; i < n; i++) { const g = q => v(q, e).add(new V(0, .25, 0)); K.beam(g(i), g(i + 1), .9, .7, { color: 0x8f8c86, gloss: .5 }); } }
    K.beam(new V(x - f[0] * len * .47, y + h + .3, z - f[1] * len * .47), new V(x + f[0] * len * .47, y + h + .3, z + f[1] * len * .47), .7, .5, { color: RED, glow: 1.4, kind: 6 });
    K.pool(x + s[0] * w * .8, z + s[1] * w * .8, 46, .4, [.85, .92, 1]); K.pool(x - s[0] * w * .8, z - s[1] * w * .8, 46, .4, [.85, .92, 1]);
  };
  const N = CZ - R;
  K.tube([[X, N - 22], [X, N - 112]], 5, { nodes: false, color: WHITE, bandColor: HUE.white, windows: true });
  for (const [x, z, len, w, h, yaw] of [[-64, -42, 92, 22, 12, Math.PI / 2 + .18], [64, -42, 92, 22, 12, Math.PI / 2 - .18], [-72, -84, 104, 24, 15, Math.PI / 2 + .1], [72, -84, 104, 24, 15, Math.PI / 2 - .1]]) hall(X + x, N + z, len, w, h, yaw);
  const lab = K.dome(X, N - 142, 46, { type: 'rib', h: .55, color: 0x827f78, collar: 9, win: 0, ring: 1.1, ringColor: 0xe8f0ff, ribs: 18, ribColor: RED, locks: 0 });
  K.drum(X, lab.apex - 1.5, N - 142, 9, 8, 4, { seg: 24, color: 0xe8f0ff, glow: 1.6 }); K.drum(X, lab.apex + 2.7, N - 142, 10.5, 4, 2, { seg: 24, color: 0xb0ada6, kind: 2 });
  const LZ = N - 142;
  for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * TAU; if (Math.abs(a - TAU * .75) < .2 || Math.abs(a - TAU * .25) < .2) continue; bay(X + Math.cos(a) * 47.4, lab.y + .4, LZ + Math.sin(a) * 47.4, K.face(Math.cos(a), Math.sin(a)), 6.6, i % 4 !== 1); }

  // Tiers of skylights on the dome, filter stacks and ducts round it, and the loading lock at its back.

  const on = (a, b, o = 0) => new V(X + Math.cos(a) * (46 + o) * Math.cos(b), lab.top - .3 + (lab.H + o) * Math.sin(b), LZ + Math.sin(a) * (46 + o) * Math.cos(b));
  for (const [b, n, w] of [[.38, 18, .1], [.72, 18, .1], [1.02, 9, .16]]) for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU + TAU / 36 * (n === 18 ? 1 : 0); K.beam(on(a - w, b, .5), on(a + w, b, .5), 1, 1.5, { color: 0xe8f0ff, glow: i % 5 === 2 ? .2 : 1.2 }); near.beam(on(a - w * 1.15, b - .035, .6), on(a + w * 1.15, b - .035, .6), .5, .4, { color: 0x77757a }); near.beam(on(a - w * 1.15, b + .04, .6), on(a + w * 1.15, b + .04, .6), .5, .4, { color: 0x77757a }); }
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) {
    const a = -Math.PI / 2 + k * (.45 + i * .22), q = P(X + Math.cos(a) * 64, 0, LZ + Math.sin(a) * 64), hi = 9 + (i % 2) * 4;
    K.drum(q.x, q.y - 1, q.z, 3, 3, hi, { seg: 14, color: 0x7d7b75, kind: 2, gloss: .3 }).drum(q.x, q.y + hi - 1, q.z, 3.6, 1.6, 1.5, { seg: 14, color: 0x77757a, gloss: .5 }).drum(q.x, q.y + hi - 3, q.z, 3.12, 3.12, .5, { seg: 14, color: RED, glow: .9, open: true });
    K.bar(new V(q.x, q.y + hi * .5, q.z), on(a, .12), 1, { color: 0x9a978f, kind: 2, seg: 9, gloss: .4 }); K.beacon(new V(q.x, q.y + hi + 1, q.z), HUE.ruby, { size: .7, mode: 'pulse', rate: .3, phase: i / 4 });
    if (i < 3) near.lattice(new V(q.x, q.y + 3, q.z), P(X + Math.cos(a + k * .22) * 64, 3, LZ + Math.sin(a + k * .22) * 64), { w: 1, r: .08 });
  }
  K.lock(X, LZ - 50, Math.PI, { s: 1.9, color: WHITE });
  const roadY = (x, z) => at(x, z) + .25, ROAD = [[128, -20], [138, -92], [104, -178], [40, -212], [-40, -212], [-104, -178], [-138, -92], [-128, -20]].map(([x, z]) => new V(X + x, 0, N + z)), road = new THREE.CatmullRomCurve3(ROAD).getSpacedPoints(60);
  for (let i = 0; i < 60; i++) { const a = road[i], b = road[i + 1], q = (v, h) => new V(v.x, roadY(v.x, v.z) + h, v.z); K.beam(q(a, 0), q(b, 0).lerp(q(a, 0), -.1), 7, .5, { color: 0x6d6a66, gloss: .1 }); if (i % 2) near.beam(q(a, .3), q(b, .3), .25, .06, { color: 0xe0dcd0, glow: .2 }); if (i % 5 === 2) { const s = b.clone().sub(a).normalize(), x = a.x - s.z * 5, z = a.z + s.x * 5, y = at(x, z); K.bar(new V(x, y, z), new V(x, y + 7, z), .14, { color: 0x3a3b3e, px: .8, gone: 1500 }).box(x, y + 7, z, 1.8, .25, 1.8, { color: 0xe8f0ff, glow: 2.6 }); K.pool(x, z, 24, .55, [.9, .94, 1]); } }
  for (const [x, z, yaw] of [[-15, -204, .3], [12, -205, -.2], [98, -66, 1.2], [-100, -64, -1.1], [118, -140, .7]]) { const q = P(X + x, 0, N + z), b = (u, h, w, H, D, c) => K.box(q.x - Math.sin(yaw) * u, q.y + h, q.z + Math.cos(yaw) * u, w, H, D, { yaw, ...c }); b(0, .7, 3.4, .5, 10, { color: 0x3a3a40 }); b(-1.2, 1.2, 3.3, 3.2, 6.8, { color: WHITE, kind: 2 }); b(-1.2, 2.6, 3.4, .4, 6.9, { color: RED, glow: .8 }); b(3.8, 1.2, 3, 2.3, 2.2, { color: 0xd2cfc7, gloss: .5 }); b(4.95, 2, 2.6, .9, .1, { color: 0x10141c, gloss: 1 }); for (const u of [-3.6, -1.4, 3.6]) b(u, 0, 3.8, 1.3, 1.3, { color: 0x1c1c20 }); }
  for (let i = 0; i < 60; i++) { const k = i % 2 ? 1 : -1, x = X + k * (20 + rnd() * 70), z = N - (i < 40 ? 62 : 196) + (rnd() - .5) * 7, y = at(x, z) - .1, w = 1.4 + rnd() * 1.4; near.box(x, y, z, w, w * .8, w, { yaw: rnd() < .8 ? 0 : .5, color: [0xc9c6be, 0x8a8780, 0xa83238][rnd() * 3 | 0], kind: 2, gloss: .4 }); if (i % 3 === 0) near.box(x, y + w * .8, z, w * .8, w * .6, w * .8, { color: 0xc9c6be, kind: 2 }); }
  K.crew(X, N - 142, lab, { n: 5 }); K.pool(X, N - 142, 105, .45, [.85, .92, 1]);
  K.beacon(new V(X, lab.apex + 6, N - 142), HUE.ruby, { size: 1.2, mode: 'pulse', rate: .3 });

  // The dormitories: identical gray slabs in two curved rows, cut into the same small windows, behind a wire and posts.

  for (const g of [-1, 1]) for (let row = 0; row < 2; row++) for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + g * (.86 + i * .145), r = 232 + row * 42, x = X + Math.cos(a) * r, z = CZ + Math.sin(a) * r, y = at(x, z) - .5, yaw = K.face(-Math.cos(a), -Math.sin(a));
    K.box(x, y, z, 26, 19, 13, { yaw, color: 0x86857f, kind: 2, win: .75, gloss: .2 }); K.box(x, y + 18.9, z, 27, 1, 14, { yaw, color: 0x6a6964, kind: 2 });
    for (const o of [-9, 0, 9]) K.box(x + Math.cos(yaw) * o, y + 19.9, z + Math.sin(yaw) * o, 4, 2, 4, { yaw, color: 0x5c5b57 });
    K.box(x - Math.sin(yaw) * -6.8, y + 1, z + Math.cos(yaw) * -6.8, 3, 17, .6, { yaw, color: RED, glow: .5 });
    if (row === 0 && i < 5) { const b = a + g * .0725, p = new V(X + Math.cos(b) * r, 0, CZ + Math.sin(b) * r); K.pool(p.x, p.z, 34, .8, [1, .85, .7]); }
  }
  for (const g of [-1, 1]) { const pts = []; for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + g * (.8 + i * .17); pts.push([X + Math.cos(a) * 253, CZ + Math.sin(a) * 253]); } K.tube(pts, 2.4, { nodes: false, color: 0x9a978f, bandColor: HUE.white }); }
  const wire = []; for (let i = 0; i <= 26; i++) { const a = -Math.PI / 2 + (i / 26 - .5) * 3.5, x = X + Math.cos(a) * 306, z = CZ + Math.sin(a) * 306; wire.push(new V(x, at(x, z), z)); }
  wire.forEach((p, i) => { K.box(p.x, p.y - .3, p.z, .7, 6, .7, { color: 0x3a3b3e }); if (i) for (const h of [2, 3.6, 5.2]) K.bar(wire[i - 1].clone().setY(wire[i - 1].y + h), p.clone().setY(p.y + h), .05, { color: HUE.foil, px: .7, gone: 1500 }); if (i % 2 == 0) K.beacon(p.clone().add(new V(0, 6.2, 0)), HUE.ruby, { size: .6 }); });

  // ---------- tube-lev stops: east to the Blue Sun plant, south to Tranquility Home, west to Tsuki-no-Miyako ----------

  for (const [to, r] of [['bluesun', 345], ['tranquility', 370], ['tsuki', 345]]) {
    const dx = SITES[to].x - X, dz = SITES[to].z - Z, L = Math.hypot(dx, dz), x = X + dx / L * r, z = Z + dz / L * r, st = station(K, x, z, dx, dz, { color: WHITE, glow: 0xff7a70 }), a = Math.atan2(z - CZ, x - X);
    K.tube([[st.back.x, st.back.z], [X + Math.cos(a) * (R + 3), CZ + Math.sin(a) * (R + 3)]], 3.2, { windows: true, nodes: false, color: 0xd2cfc7, bandColor: RED });
  }

  // ---------- water, carp, petals and people ----------

  water(K, ponds3, [1, .7, .6]);
  const swim = koi(K, ponds3, 60), blossom = trees.done(), petals = petalfall(K, boughs, 700, F + .3);
  return {
    update(t, dt, cam, d) {
      blossom.visible = d < 1100; petals.visible = d < 900;
      if (d > 1000) return;
      swim(t);
      for (let i = 0; i < GUEST; i++) { const [k0, v, o] = gait[i], u = (((k0 + t * v / 260) % 2) + 2) % 2, back = u > 1, k = (back ? 2 - u : u) * 43.9, j = Math.floor(k), a = line[j], b = line[j + 1], s = back === v > 0 ? -1 : 1; crowd.set(i, lerp(a.x, b.x, k - j) + o, F + .32 + .05 * Math.abs(Math.sin(t * 5 + i)), lerp(a.z, b.z, k - j), Math.atan2((b.x - a.x) * s, (b.z - a.z) * s)); }

      // Staff in pressure suits walk the service road behind the garden.

      for (let i = 0; i < STAFF; i++) { const u = ((i / STAFF * 2 + t / 420) % 2), back = u > 1, k = (back ? 2 - u : u) * 59.9, j = Math.floor(k), a = road[j], b = road[j + 1], s = back ? -1 : 1, x = lerp(a.x, b.x, k - j) + s * 2, z = lerp(a.z, b.z, k - j); crowd.set(GUEST + i, x, roadY(x, z) + .3, z, Math.atan2((b.x - a.x) * s, (b.z - a.z) * s)); }
      crowd.done();
    },
  };
}
