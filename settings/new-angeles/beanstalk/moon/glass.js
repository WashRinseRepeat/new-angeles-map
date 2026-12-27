// Clear transplas domes. All glass of a landmark shares one transparent mesh and draws after the opaque scene without
// writing depth. Ribs, hoops and the collar merge into the kit's mesh. The glass shows a Fresnel rim, faint stars and
// the Earth in reflection, the sun's glint, a warm glow from the lit city inside (strong at night), and optional clouds
// and birds projected on the inside, as some Heinlein domes do. Where the glass faces a close camera it dissolves in a
// dither, so the camera sees in; the rim stays. A long dome stands on a stadium footprint whose axis may bend. pierce cuts round holes for towers that stand through the glass.

import * as THREE from 'three';

const VERT = `
  attribute vec4 aDome, aShape, aAxis; attribute vec3 aTint;
  varying vec3 vWP, vN, vTint; varying vec4 vDome, vShape, vAxis;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.);
    vWP = wp.xyz; vN = mat3(modelMatrix) * normal; vDome = aDome; vShape = aShape; vAxis = aAxis; vTint = aTint;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;

const FRAG = `
  uniform float uTime, uNight, uGlass; uniform vec3 uEarth, uSun; uniform vec4 uHoles[4]; uniform vec2 uFade;
  varying vec3 vWP, vN, vTint; varying vec4 vDome, vShape, vAxis;
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }

  // The axis point nearest to p, and in w how far along the axis it lies. A round dome's axis is its center. vAxis
  // holds the axis's direction, half its length and its bow.

  vec4 foot(vec3 p) {
    if (vAxis.z < .01) return vec4(vDome.xyz, 0.);
    vec2 d = vAxis.xy, e = vec2(-d.y, d.x), q = p.xz - vDome.xz;
    float L = vAxis.z, u = dot(q, d), v = dot(q, e), s = clamp(u, -L, L);
    for (int i = 0; i < 3; i++) s = clamp(u - (v - vAxis.w * (.5 - s * s / (L * L))) * 2. * vAxis.w * s / (L * L), -L, L);
    vec2 a = vDome.xz + d * s + e * vAxis.w * (.5 - s * s / (L * L));
    return vec4(a.x, vDome.y, a.y, s);
  }
  void main() {
    for (int i = 0; i < 4; i++) if (uHoles[i].z > 0. && distance(vWP.xz, uHoles[i].xy) < uHoles[i].z) discard;
    vec4 ft = foot(vWP);
    vec3 c = ft.xyz, rel = cameraPosition - foot(cameraPosition).xyz, eye = normalize(cameraPosition - vWP);
    float R = vDome.w, H = vShape.x, F = R + .5 * vAxis.z;
    vec3 n = normalize(vN); n *= sign(dot(n, (vWP - c) / vec3(R * R, H * H, R * R)) + 1e-6);
    float ndv = dot(n, eye), fres = pow(max(1. - abs(ndv), 0.), 3.);
    bool inside = rel.y > 0. && dot(rel.xz, rel.xz) / (R * R) + rel.y * rel.y / (H * H) < 1.;

    // The glass between a close camera and the inside dissolves. Grazing glass at the rim stays.

    float close = 1. - smoothstep(uFade.x * F, uFade.y * F, length(rel - vec3(0., H * .35, 0.)));
    float fade = close * smoothstep(.06, .28, ndv);
    if (fade > .01 + .98 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard;

    // Reflections of the black sky, its stars, the Earth and the sun.

    vec3 rf = reflect(-eye, n);
    vec2 sd = vec2(atan(rf.z, rf.x), asin(clamp(rf.y, -1., 1.))) * 120.;
    float star = step(.992, hash(floor(sd))) * (1. - smoothstep(.1, .3, length(fract(sd) - .5))) * step(0., rf.y);
    float earth = smoothstep(.99935, .9997, dot(rf, normalize(uEarth)));
    float glint = pow(max(dot(rf, normalize(uSun)), 0.), 600.) * (1. - uNight);
    vec3 refl = vec3(.012, .016, .024) + vec3(.6, .72, 1.) * earth * .7 + vec3(star) * .5 + vec3(1., .95, .85) * glint * 6.;

    // The city inside lights the glass from below.

    float up = clamp((vWP.y - c.y) / H, 0., 1.), k = vShape.y * mix(.12, .5, uNight) * uGlass * (inside ? .2 : 1.);
    vec3 glow = vTint * k * (.12 + .88 * pow(1. - up, 3.)) * (.25 + .75 * fres);

    // Clouds and birds on the inside, seen best from inside.

    vec3 dir = (vWP - c) / vec3(R, H, R);
    vec2 sky = dir.xz / (.6 + dir.y) * 2.2 + vAxis.xy * ft.w / R * 2.2;
    float seen = inside ? 1. : .25, cl = 0., bird = 0.;
    if (vShape.z > 0.) {
      vec2 q = sky * 1.6 + uTime * vec2(.012, .005);
      cl = smoothstep(.55, .85, .55 * noise(q) + .3 * noise(q * 2.3 + 7.) + .15 * noise(q * 5.1)) * vShape.z * smoothstep(.05, .3, up);
    }
    if (vShape.w > 0.) {
      vec2 q = sky * 9. + vec2(uTime * .08, sin(uTime * .05) * .3), id = floor(q), f = fract(q) - .5;
      float h = hash(id + 17.);
      if (h > .93) {
        f += vec2(hash(id + 3.), hash(id + 5.)) * .5 - .25;
        float vee = abs(f.y - abs(f.x) * (.3 + .25 * sin(uTime * 7. + h * 40.)));
        bird = (1. - smoothstep(0., .03, vee)) * step(abs(f.x), .14) * vShape.w;
      }
    }
    vec3 col = refl * (.2 + .8 * fres) + glow + (vec3(.82, .86, .9) * cl * mix(.35, .9, uNight) * .5) * seen;
    float a = clamp(.05 + .5 * fres + (cl * .25 + bird * .6) * seen, 0., .85), keep = 1. - fade;
    gl_FragColor = vec4(col * (1. - bird * seen * .8) * keep, a * keep);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const _c = new THREE.Color(), { lerp } = THREE.MathUtils;

// The glass material. holes are up to four [x, z, r] towers that pierce it, fade the dissolve's distances.

export const glassMat = (light, holes = [0, 0, 0, 0].map(() => new THREE.Vector4()), fade = new THREE.Vector2(1.35, 2.5)) => new THREE.ShaderMaterial({
  uniforms: { uTime: light.uTime, uNight: light.uNight, uGlass: light.uGlass, uEarth: light.uEarth, uSun: light.uSun ?? { value: new THREE.Vector3(1, .1, 0) }, uHoles: { value: holes }, uFade: { value: fade } },
  vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true,
});

export function glassSet(light) {
  const geos = [], holes = [], fade = new THREE.Vector2(1.35, 2.5);
  return {

    // A dome of radius r and height h * r on a collar wall at x, z. tint and glow color the light inside, clouds and
    // birds (0 to 1) turn the projections on. long, half the length of a straight axis, stretches the footprint to a
    // stadium of half width r; yaw turns the axis from east, bow bends it sideways by that many meters. The dissolve's
    // distances (fade) count in r + long / 2. Returns { x, z, y, top, apex, r, H, axis }; axis(s, t) is the [x, z] point s
    // along the axis and t across it.

    add(K, x, z, r, o = {}) {
      const { HUE } = K, { h = .42, ribs = r > 300 ? 32 : r > 80 ? 20 : 12, rings = r > 300 ? 4 : 2, tint = 0xffb060, glow = 1, clouds = 0, birds = 0, pierce = [],
        collar = Math.max(2, r * .03), ribGlow = .35, ribColor = HUE.rib, win = .5, y = K.at(x, z) - .4,
        long = 0, bow = 0, yaw = 0, collarColor = HUE.crete, collarKind = 4, collarGlow = 1.4 } = o;
      if (o.fade) fade.set(...o.fade);
      const H = r * h, top = y + collar, base = top - .2, segs = Math.ceil(Math.min(128, Math.max(32, r / 5)) / ribs) * ribs, n = Math.round(Math.min(28, Math.max(10, r / 20)));
      if (long) return vault();
      const pt = (a, b) => new THREE.Vector3(x + Math.sin(a) * r * Math.cos(b), base + H * Math.sin(b), z + Math.cos(a) * r * Math.cos(b));
      const prof = Array.from({ length: n + 1 }, (_, i) => new THREE.Vector2(Math.max(r * Math.cos(i / n * Math.PI / 2), .01), H * Math.sin(i / n * Math.PI / 2)));
      const g = new THREE.LatheGeometry(prof, segs).translate(x, base, z), m = g.attributes.position.count;
      _c.set(tint);
      const dome = new Float32Array(m * 4), shape = new Float32Array(m * 4), col = new Float32Array(m * 3);
      for (let i = 0; i < m; i++) { dome.set([x, base, z, r], i * 4); shape.set([H, glow, clouds, birds], i * 4); col.set([_c.r, _c.g, _c.b], i * 3); }
      g.setAttribute('aDome', new THREE.BufferAttribute(dome, 4));
      g.setAttribute('aShape', new THREE.BufferAttribute(shape, 4));
      g.setAttribute('aTint', new THREE.BufferAttribute(col, 3));
      g.setAttribute('aAxis', new THREE.BufferAttribute(new Float32Array(m * 4), 4));
      g.deleteAttribute('uv');
      geos.push(g);

      // Ribs straddle the glass, so it never shows in front of them. They stop short of the crown ring.

      const w = Math.max(.35, r * .005), rib = { color: ribColor, kind: 6, glow: ribGlow, gloss: .5 }, last = n - Math.max(1, Math.round(n * .08));
      for (let k = 0; k < ribs; k++) for (let i = 0; i < last; i++) K.beam(pt(k / ribs * Math.PI * 2, i / n * Math.PI / 2), pt(k / ribs * Math.PI * 2, (i + 1) / n * Math.PI / 2), w, w, rib);
      const crown = r * Math.cos(last / n * Math.PI / 2);
      K.add(new THREE.CylinderGeometry(crown + w * .6, crown + w * .6, w * 1.6, segs, 1, true), { ...rib, at: [x, base + H * Math.sin(last / n * Math.PI / 2), z] });
      for (let j = 1; j <= rings; j++) {
        const b = j / (rings + 1) * Math.PI / 2 * .92, rr = r * Math.cos(b);
        K.add(new THREE.CylinderGeometry(rr + w * .3, rr + w * .3, w * .9, segs, 1, true), { ...rib, at: [x, base + H * Math.sin(b), z] });
      }
      K.drum(x, y, z, r * 1.015, r * 1.015, collar + .2, { seg: segs, open: true, color: collarColor, kind: collarKind, win });
      K.add(new THREE.CylinderGeometry(r * 1.015 + .2, r * 1.015 + .2, .5, segs, 1, true), { color: tint, kind: 6, glow: collarGlow, at: [x, top - .9, z] });

      // A collar where a tower stands through the glass.

      for (const [px, pz, pr] of pierce) {
        const rho = Math.hypot(px - x, pz - z), ys = [rho - pr, rho + pr].map(q => base + H * Math.sqrt(Math.max(0, 1 - (Math.min(Math.abs(q), r) / r) ** 2)));
        const lo = Math.min(...ys), hi = Math.max(...ys);
        K.drum(px, lo - 1.5, pz, pr + .6, pr + .6, hi - lo + 3, { seg: 24, open: true, color: HUE.iron, kind: 2, gloss: .5 });
        K.add(new THREE.CylinderGeometry(pr + .75, pr + .75, .5, 24, 1, true), { color: tint, kind: 6, glow: 1.6, at: [px, hi + 1.2, pz] });
        if (holes.length < 4) holes.push(new THREE.Vector4(px, pz, pr, 0));
      }
      return { x, z, y, top, apex: base + H, r, H, axis: (s, t) => [x + s, z + t] };

      // The stadium: rays that lean from the axis outward, each a foot on the axis and a direction. Sides, ribs, hoops
      // and collar all follow them.

      function vault() {
        const d = [Math.cos(yaw), Math.sin(yaw)], e = [-d[1], d[0]], put = (u, v) => [x + d[0] * u + e[0] * v, z + d[1] * u + e[1] * v];
        const off = s => bow * (.5 - (s / long) ** 2), slope = s => -2 * bow * s / long ** 2, side = s => { const q = Math.hypot(1, slope(s)); return [-slope(s) / q, 1 / q]; };
        const axis = (s, t = 0) => { const c = Math.max(-long, Math.min(long, s)), m = side(c); return put(c + m[0] * t + m[1] * (s - c), off(c) + m[1] * t - m[0] * (s - c)); };
        const step = Math.max(3, Math.min(12, r / 8)), ns = Math.max(4, Math.ceil(2 * long / step)), nc = Math.max(12, Math.ceil(Math.PI * r / step)), rays = [];
        const ray = (s, a) => { const m = side(s), u = m[0] * Math.cos(a) + m[1] * Math.sin(a), v = m[1] * Math.cos(a) - m[0] * Math.sin(a); rays.push({ f: put(s, off(s)), n: [d[0] * u + e[0] * v, d[1] * u + e[1] * v] }); };
        for (let i = 0; i < ns; i++) ray(lerp(-long, long, i / ns), 0);
        for (let i = 0; i < nc; i++) ray(long, i / nc * Math.PI);
        for (let i = 0; i < ns; i++) ray(lerp(long, -long, i / ns), Math.PI);
        for (let i = 0; i < nc; i++) ray(-long, Math.PI + i / nc * Math.PI);
        const N = rays.length, spot = (q, rr, h) => new THREE.Vector3(q.f[0] + q.n[0] * rr, h, q.f[1] + q.n[1] * rr);

        // A strip of wall along the outline at distance rr from the axis, from height h0 to h1.

        const strip = (rr, h0, h1, look) => {
          const pos = [], nor = [];
          rays.forEach((a, i) => { const b = rays[(i + 1) % N]; for (const [q, h] of [[a, h0], [b, h0], [b, h1], [a, h0], [b, h1], [a, h1]]) { pos.push(...spot(q, rr, h)); nor.push(q.n[0], 0, q.n[1]); } });
          K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)), look);
        };
        const pos = [], nor = [], idx = [], w = Math.max(.35, r * .005), rib = { color: ribColor, kind: 6, glow: ribGlow, gloss: .5 }, last = n - Math.max(1, Math.round(n * .08));
        const at = (q, i) => spot(q, r * Math.cos(i / n * Math.PI / 2), base + H * Math.sin(i / n * Math.PI / 2));
        rays.forEach((q, j) => {
          for (let i = 0; i <= n; i++) {
            const c = Math.cos(i / n * Math.PI / 2) / r, s = Math.sin(i / n * Math.PI / 2) / H, l = Math.hypot(c, s);
            pos.push(...at(q, i)); nor.push(q.n[0] * c / l, s / l, q.n[1] * c / l);
            if (i < n) { const a = j * (n + 1) + i, b = (j + 1) % N * (n + 1) + i; idx.push(a, b, a + 1, b, b + 1, a + 1); }
          }
        });
        const m = pos.length / 3, fill = v => { const a = new Float32Array(m * v.length); for (let i = 0; i < m; i++) a.set(v, i * v.length); return new THREE.BufferAttribute(a, v.length); };
        _c.set(tint);
        const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
          .setAttribute('aDome', fill([x, base, z, r])).setAttribute('aShape', fill([H, glow, clouds, birds])).setAttribute('aTint', fill([_c.r, _c.g, _c.b])).setAttribute('aAxis', fill([...d, long, bow]));
        g.setIndex(idx);
        geos.push(g);

        // Ribs stand as far apart as a round dome's of this radius.

        const round = 2 * Math.PI * r, count = Math.round(ribs * (round + 4 * long) / round);
        for (let k = 0; k < count; k++) { const q = rays[Math.round(k / count * N) % N]; for (let i = 0; i < last; i++) K.beam(at(q, i), at(q, i + 1), w, w, rib); }
        for (const b of [last / n * Math.PI / 2, ...Array.from({ length: rings }, (_, j) => (j + 1) / (rings + 1) * Math.PI / 2 * .92)]) { const h = base + H * Math.sin(b); strip(r * Math.cos(b) + w * .4, h - w * .5, h + w * .5, rib); }
        strip(r * 1.015, y, top + .2, { color: collarColor, kind: collarKind, win });
        strip(r * 1.015 + .2, top - 1.15, top - .65, { color: tint, kind: 6, glow: collarGlow });
        for (const [px, pz, pr] of pierce) if (holes.length < 4) holes.push(new THREE.Vector4(px, pz, pr, 0));
        return { x, z, y, top, apex: base + H, r, H, axis };
      }
    },

    geos,
    mesh() {
      if (!geos.length) return null;
      const g = geos.length > 1 ? mergeAll(geos) : geos[0];
      while (holes.length < 4) holes.push(new THREE.Vector4());
      const mesh = new THREE.Mesh(g, glassMat(light, holes, fade));
      mesh.userData.noShadow = true;
      mesh.renderOrder = 2;
      return mesh;
    },
  };
}

function mergeAll(gs) {
  const out = new THREE.BufferGeometry(), names = ['position', 'normal', 'aDome', 'aShape', 'aAxis', 'aTint'];
  for (const k of names) {
    const size = gs[0].attributes[k].itemSize, arr = new Float32Array(gs.reduce((s, g) => s + g.attributes[k].count * size, 0));
    let o = 0;
    for (const g of gs) { arr.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }
    out.setAttribute(k, new THREE.BufferAttribute(arr, size));
  }
  const idx = [];
  let base = 0;
  for (const g of gs) { for (const i of g.index.array) idx.push(i + base); base += g.attributes.position.count; }
  out.setIndex(idx);
  return out;
}
