// Wolff Slide: a rockfall from the foot of Mons Wolff that stopped short of the tube. A net fence holds it, and a crew
// breaks up the rock under light towers. The slide, its name and its story are
// INVENTED.
// The tube runs east along the south side, 170 m from the middle. The slope rises to the northeast.
//
// The mountain's shadow covers this ground, so the slide brings its own light. The lamps' shadows are drawn once into a
// texture, one lamp a channel. The hauler's headlights move, so the shader works out the shadows they throw.

import { SITES } from '../layout.js';
import { figure, live, rover } from './arena.js';
import { OCHRE, embers, glows, haze } from './melange.js';

export const site = { ...SITES.slide, accent: 0xffd9a0 };

const f3 = n => n.toFixed(3), v3 = p => `vec3(${f3(p.x)}, ${f3(p.y)}, ${f3(p.z)})`;

// The lit patch's size, each lamp's reach, how slowly its light falls off, and the number of boulders that take part in the moving shadows.

const WIDE = 640, DEEP = 540, REACH = [190, 200, 270, 360], SOFT = [.072, .072, .1, .3], CAST = 14;

// Lamps: offset from the site, height, strength, color. The last one is a searchlight that sweeps over the slope.

const LAMPS = [[-196, 58, 22, 1.3, [1, .82, .58]], [-78, 90, 24, 1.5, [1, .86, .64]], [70, -140, 30, 2.4, [1, .82, .58]], [196, 64, 30, 3.4, [.78, .88, 1.1]]];

// An angular rock of radius 1: a ball cut by random planes. flat cuts one broad face toward +z.

function rock(THREE, rnd, detail, flat = false) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, v = new THREE.Vector3(), cuts = Array.from({ length: 15 }, () => [new THREE.Vector3(rnd() - .5, rnd() - .5, rnd() - .5).normalize(), .6 + rnd() * .3]);
  if (flat) cuts.push([new THREE.Vector3(-.12, .1, 1).normalize(), .62]);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let r = 1; for (const [n, d] of cuts) { const k = v.dot(n); if (k > 0) r = Math.min(r, d / k); } v.multiplyScalar(r); p.setXYZ(i, v.x, v.y * .86, v.z); }
  g.computeVertexNormals();
  return g;
}

export default async function build(K) {
  const { THREE, V, HUE, P, at, rnd, TAU, lerp } = K, { x: X, z: Z } = site, near = K.near(1400), Life = live(K), base = at(X, Z), S = (dx, dz, h = 0) => P(X + dx, h, Z + dz);

  K.place({
    name: 'Wolff Slide', kicker: 'Foot of Mons Wolff', district: site.district, at: new V(X - 10, base + 34, Z), look: new V(X + 10, base + 8, Z + 6), pri: 2,
    view: { get dist() { return innerWidth < innerHeight ? 480 : 330; }, az: -24, pol: 74 },
    text: [
      'The Wolff Slide is a field of fallen rock at the foot of Mons Wolff. A shallow moonquake shook a shelf loose high on the mountain, and the pieces rolled for two kilometers. In lunar gravity a boulder the size of a house can bounce, and the long furrows on the slope show where they did. The biggest one stopped 100 meters from the tube-lev line.',
      'A steel net now guards the track while a small crew breaks the rock and hauls it away for roadbed. The mountain keeps this ground in shadow, so they work under lamps. Every boulder gets a number before it is split. Number 1 is still whole, because the crew eats lunch on top of it.',
    ],
  });

  // ---------- the rocks ----------
  // The largest rolled farthest, as they do. Each is { x, z, r, y }: y is its center.

  const big = [], mid = [], small = [], put = (list, dx, dz, r) => { const x = X + dx, z = Z + dz; list.push({ x, z, r, y: at(x, z) + r * .5, a: rnd() * TAU }); };
  const HERO = { x: X - 18, z: Z + 62, r: 9.6 }; HERO.y = at(HERO.x, HERO.z) + HERO.r * .52;
  for (const [dx, dz, r] of [[-150, 18, 7.4], [-96, -18, 6.2], [38, 8, 7.8], [84, -36, 6.8], [150, 8, 6.2], [-228, -14, 5.2], [-46, -52, 7.2], [196, -48, 5.6], [20, -98, 6.4], [122, -108, 7], [-120, -92, 5.4], [70, 44, 4.6], [-214, 24, 4.4], [-60, -118, 7.6], [-170, -70, 6.8], [30, -160, 8.2], [96, -176, 6], [-14, -28, 5.6], [160, -150, 7.4], [-90, 30, 4.2], [226, 40, 4.8], [-140, 116, 5.4], [44, 114, 6], [6, 132, 3.2], [-246, 106, 5], [128, 110, 4.4], [40, -230, 9], [130, -250, 10], [-60, -210, 7.6], [212, -200, 8.4], [92, -318, 9], [-14, -300, 7.4], [190, -310, 8]]) put(big, dx, dz, r);
  const free = (dx, dz, r) => Math.hypot(X + dx - HERO.x, Z + dz - HERO.z) > r + 10 && big.every(b => Math.hypot(X + dx - b.x, Z + dz - b.z) > (r + b.r) * .95);
  const scatter = (list, n, r0, r1, pow) => { for (let i = 0, k = 0; i < n && k < n * 9; k++) { const w = rnd() ** pow, dz = 74 - w * 410, dx = (rnd() + rnd() - 1) * lerp(300, 120, w) + w * 150, r = lerp(r0, r1, rnd() ** 2.4); if (free(dx, dz, r)) { put(list, dx, dz, r); i++; } } };
  scatter(mid, 135, 1.6, 4.2, 1.3); scatter(small, 620, .45, 1.5, 1);
  await K.rest();

  const lamps = LAMPS.map(([dx, dz, h, k, rgb]) => ({ p: S(dx, dz, h), k, rgb, h }));

  // The light of the lamps on a surface at p with normal n. uHaul is the hauler's lamp, uSweep the searchlight's bearing.

  const uni = { uHaul: { value: new V() }, uAhead: { value: new V(1, 0, 0) }, uSweep: { value: new THREE.Vector2(1, 0) }, uRock: { value: [HERO, ...big].slice(0, CAST).map(b => new THREE.Vector4(b.x, b.y, b.z, b.r * .84)) } };
  const HEAD = `
    uniform vec3 uHaul, uAhead; uniform vec2 uSweep;
    float reach(float d, float far, float soft) { float k = clamp(1. - d / far, 0., 1.); return k * k / (1. + d * d / (far * far * soft)); }
    float sweep(vec3 p) { vec2 d = normalize(p.xz - ${v3(lamps[3].p)}.xz); return .05 + 1.9 * smoothstep(.93, .985, dot(d, uSweep)); }
    float haul(vec3 p) { vec3 d = p - uHaul; float l = length(d); return smoothstep(.45, .85, dot(d / l, uAhead)) * clamp(1. - l / 120., 0., 1.) / (1. + l * l / 900.); }`;
  const EMIT = `
    vec3 sn = normalize(vWN), lit3 = vec3(0.); vec3 L; float d3;
    ${lamps.map((l, i) => `L = ${v3(l.p)} - vWP; d3 = length(L); lit3 += vec3(${l.rgb.map(f3)}) * ${f3(l.k)} * reach(d3, ${f3(REACH[i])}, ${f3(SOFT[i])}) * (.07 + max(dot(sn, L / d3), 0.))${i === 3 ? ' * sweep(vWP)' : ''};`).join('\n    ')}
    L = uHaul - vWP; lit3 += vec3(1., .9, .7) * 1.6 * haul(vWP) * max(dot(sn, normalize(L)), 0.);
    totalEmissiveRadiance += diffuseColor.rgb * (lit3 / (1. + .3 * lit3) * mix(2.3, 3.8, uNight) + vec3(.09, .11, .15) * uNight);`;
  const stone = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
  stone.userData.uniforms = uni;
  K.lit(stone, { look: true, key: 'slide', head: HEAD, emit: EMIT, pools: .6 });

  const TONE = [0x857f76, 0x7b756c, 0x8c867c], mat4 = b => new THREE.Matrix4().compose(new V(b.x, b.y, b.z), new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - .5) * .7, b.a, (rnd() - .5) * .7)), new V(b.r, b.r * (.8 + rnd() * .3), b.r * (.85 + rnd() * .3)));
  const rocks = (list, kinds, detail, o = {}) => { for (let k = 0; k < kinds; k++) { const own = list.filter((_, i) => i % kinds === k); if (own.length) K.copies(S => S.add(rock(THREE, rnd, detail), { color: TONE[k % 3], kind: 10, gloss: 0 }), own.map(mat4), o).material = stone; } };
  rocks(big, 3, 5); rocks(mid, 2, 2); rocks(small, 2, 1, { dist: 1500 });
  K.copies(S => S.add(rock(THREE, rnd, 7, true), { color: TONE[0], kind: 10, gloss: 0 }), [new THREE.Matrix4().makeRotationY(-.32).scale(new V(HERO.r, HERO.r, HERO.r)).setPosition(HERO.x, HERO.y, HERO.z)]).material = stone;
  await K.rest();

  // Painted numbers. Number 1 has its picnic bench, a ladder and a lamp on top.

  { const top = HERO.y + HERO.r * .62, f = new V(Math.sin(-.42), .1, Math.cos(-.42)).normalize();
    K.letters('1', { at: new V(HERO.x, HERO.y + 1, HERO.z).addScaledVector(f, HERO.r * .62 + .45), yaw: .42, size: 6.4, color: 0xf4efe2, mode: 'lit', glow: .75 });
    K.box(HERO.x, top, HERO.z, 5, .25, 4, { color: 0x6b5a48 }); near.box(HERO.x, top + 1, HERO.z, 2.6, .2, 1, { color: OCHRE }).box(HERO.x, top, HERO.z, .3, 1, .8, { color: HUE.iron });
    for (const k of [-1, 1]) { near.box(HERO.x, top + .25, HERO.z + k * 1.2, 2.6, .5, .4, { color: HUE.iron }); near.bar(new V(HERO.x + 9.6 + k * .4, at(HERO.x + 11, HERO.z), HERO.z), new V(HERO.x + 2.6 + k * .1, top + 1, HERO.z), .1, { color: HUE.hazard, seg: 5 }); }
    for (const [a, b] of [[-.8, 1.3], [.8, 1.3], [.4, -1.3]]) figure(near, K, HERO.x + a, top + .1, HERO.z + b, b > 0 ? Math.PI : 0, { color: 0xc9b58c, trim: HUE.amber });
    K.bar(new V(HERO.x - 2, top, HERO.z), new V(HERO.x - 2, top + 4, HERO.z), .1, { color: HUE.iron, seg: 5 }).beacon(new V(HERO.x - 2, top + 4.2, HERO.z), HUE.amber, { size: 1.1, mode: 'steady' }); }

  // ---------- lamp light on the ground ----------
  // Each lamp's shadows are wedges behind the rocks, as long as the lamp's height gives. They draw on a canvas of their
  // own (sh) and blur once, because a blur on each of the 800 wedges stalls a phone for seconds.

  const TW = 768, TH = Math.round(TW * DEEP / WIDE), x0 = X - WIDE / 2, z0 = Z - 398, px = TW / WIDE, data = new Uint8Array(TW * TH * 4), cv = Object.assign(document.createElement('canvas'), { width: TW, height: TH }), c2 = cv.getContext('2d', { willReadFrequently: true });
  const sh = Object.assign(document.createElement('canvas'), { width: TW, height: TH }), s2 = sh.getContext('2d', { willReadFrequently: true });
  for (const [i, l] of lamps.entries()) {
    const lx = (l.p.x - x0) * px, lz = (l.p.z - z0) * px, ly = l.p.y, R = REACH[i], g = c2.createRadialGradient(lx, lz, 0, lx, lz, R * px);
    for (let k = 0; k <= 16; k++) { const d = k / 16 * R, q = 1 - d / R, v = Math.min(1, q * q / (1 + d * d / (R * R * SOFT[i])) * (.3 + .7 * l.h / Math.hypot(l.h, d * .55))); g.addColorStop(k / 16, `rgba(255,255,255,${v})`); }
    c2.globalCompositeOperation = 'source-over'; c2.fillStyle = '#000'; c2.fillRect(0, 0, TW, TH); c2.fillStyle = g; c2.fillRect(0, 0, TW, TH);
    s2.clearRect(0, 0, TW, TH); s2.fillStyle = 'rgba(0,0,0,.93)';
    for (const b of [HERO, ...big, ...mid, ...small]) {
      const dx = b.x - l.p.x, dz = b.z - l.p.z, d = Math.hypot(dx, dz); if (d > R || d < b.r + 1) continue;
      const top = b.y + b.r * .75, len = ly > top + .5 ? Math.min(d * (top - at(b.x, b.z)) / (ly - top), R) : R, ux = dx / d, uz = dz / d, w = b.r * .82, e = w * (d + len) / d * .8, q = (a, s) => [(b.x + ux * a - uz * s - x0) * px, (b.z + uz * a + ux * s - z0) * px];
      s2.beginPath(); s2.moveTo(...q(0, w)); s2.lineTo(...q(len * .8, e)); s2.lineTo(...q(len + w * .6, e * .35)); s2.lineTo(...q(len + w * .6, -e * .35)); s2.lineTo(...q(len * .8, -e)); s2.lineTo(...q(0, -w)); s2.fill();
    }
    c2.filter = 'blur(.7px)'; c2.drawImage(sh, 0, 0); c2.filter = 'none';
    const src = c2.getImageData(0, 0, TW, TH).data; for (let k = 0; k < TW * TH; k++) data[k * 4 + i] = src[k * 4];
    await K.rest();
  }
  const map = new THREE.DataTexture(data, TW, TH, THREE.RGBAFormat); map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 8; map.needsUpdate = true;

  const GX = 78, GZ = 66, pos = [], uv = [], idx = [];
  for (let j = 0; j <= GZ; j++) for (let i = 0; i <= GX; i++) { const x = x0 + i / GX * WIDE, z = z0 + j / GZ * DEEP; pos.push(x, at(x, z) + .3, z); uv.push(i / GX, j / GZ); if (i < GX && j < GZ) { const a = j * (GX + 1) + i; idx.push(a, a + GX + 1, a + 1, a + 1, a + GX + 1, a + GX + 2); } }
  const pg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); pg.setIndex(idx);
  const patch = new THREE.Mesh(pg, new THREE.ShaderMaterial({
    uniforms: { ...uni, uMap: { value: map }, uNight: K.light.uNight }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; varying vec3 vP; void main() { vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z -= .0003 * gl_Position.w; }',
    fragmentShader: `varying vec2 vUv; varying vec3 vP; uniform sampler2D uMap; uniform float uNight; uniform vec4 uRock[${CAST}]; ${HEAD}
      float h2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.5); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec4 m = texture2D(uMap, vUv);
        vec3 c = ${lamps.map((l, i) => `vec3(${l.rgb.map(f3)}) * ${f3(l.k)} * m.${'rgba'[i]}${i === 3 ? ' * sweep(vP)' : ''}`).join(' + ')};
        float h = haul(vP);
        if (h > .002) {
          vec3 d = uHaul - vP; float l = length(d); d /= l;
          for (int i = 0; i < ${CAST}; i++) { vec3 q = uRock[i].xyz - vP; float s = dot(q, d); if (s > 0. && s < l) h *= smoothstep(uRock[i].w * .88, uRock[i].w * 1.08, length(q - d * s)); }
          c += vec3(1., .9, .7) * .8 * h;
        }
        float px = length(fwidth(vP.xz)), far = smoothstep(.6, 3., px), grain = mix(.62 + .5 * n2(vP.xz * .9) + .26 * n2(vP.xz * 3.1), 1., far) * (.8 + .4 * n2(vP.xz * .07));
        vec2 e = smoothstep(vec2(0.), vec2(.06, .09), vUv) * smoothstep(vec2(0.), vec2(.06, .09), 1. - vUv);
        c /= 1. + .75 * c;
        gl_FragColor = vec4(c * grain * vec3(.66, .62, .56) * mix(1., .85, uNight) * e.x * e.y, 1.);
      }`,
  }));
  patch.userData.noShadow = true; patch.renderOrder = 2; K.group.add(patch);

  // Furrows: dark beaded trails with soft edges, from the scar down to each large boulder.

  const fp = [], fc = [], fi = [], trail = (b, w) => {
    const sx = X + 330 + (b.x - X) * .45, sz = Z - 860 + rnd() * 90, n = 90, s1 = rnd() * 9, s2 = rnd() * 9; let o = fp.length / 3;
    for (let k = 0; k <= n; k++) {
      const u = k / n, x = lerp(b.x, sx, u) + Math.sin(u * 5 + s1) * 16 * u, z = lerp(b.z, sz, u) + Math.sin(u * 3 + s2) * 10 * u, bead = .55 + .45 * Math.abs(Math.sin(u * 46 + s2)), a = .4 * bead * Math.min(1, k / 3) * (1 - .55 * u), hw = w * (.8 + .4 * bead);
      for (const [q, al] of [[-1, 0], [-.45, a], [.45, a], [1, 0]]) { const xx = x + q * hw; fp.push(xx, at(xx, z) + .35, z); fc.push(.02, .019, .018, al); }
      if (k < n) for (let q = 0; q < 3; q++) { const i = o + k * 4 + q; fi.push(i, i + 1, i + 4, i + 4, i + 1, i + 5); }
    }
  };
  for (const b of [HERO, ...big.slice(0, 11)]) trail(b, b.r * .8);
  const fg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)).setAttribute('color', new THREE.Float32BufferAttribute(fc, 4)); fg.setIndex(fi);
  const furrow = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
  furrow.userData.noShadow = true; furrow.renderOrder = 1; K.group.add(furrow);
  await K.rest();

  // ---------- the net fence ----------
  // Posts lean toward the slope. Boulder 1 has pushed one bay out.

  const POSTS = 35, post = i => { const dx = -258 + i * 15.4, x = X + dx, push = Math.max(0, 1 - Math.abs(x - HERO.x) / 34); return { x, z: Z + 76 + 5 * Math.sin(i * .4) + push * 9, lean: -2.4 + push * 6 }; };
  for (let i = 0; i < POSTS; i++) {
    const a = post(i), f = P(a.x, -.6, a.z), t = P(a.x, 8.2, a.z + a.lean);
    K.beam(f, t, .5, .6, { color: i % 2 ? HUE.iron : 0x8a6a2c }).bar(t, P(a.x, 0, a.z + 8), .06, { color: HUE.tie, seg: 4, px: .5, gone: 1500 });
    if (i % 2 === 0) K.beacon(t.clone().add(new V(0, .5, 0)), i % 4 ? HUE.red : HUE.amber, { size: .7, mode: 'chase', phase: i / POSTS, rate: .4 });
    if (i === POSTS - 1) break;
    const b = post(i + 1), q = (k, h) => { const x = lerp(a.x, b.x, k), z = lerp(a.z, b.z, k); return P(x, h, z + lerp(a.lean, b.lean, k) * h / 8.2 + (k > 0 && k < 1 ? .7 : 0)); };
    for (const h of [.6, 4.2, 7.9]) for (const k of [0, .5]) near.bar(q(k, h), q(k + .5, h), .06, { color: HUE.foil, seg: 4, px: .55, gone: 1200 });
    for (let k = 0; k < 5; k++) for (const d of [0, 1]) near.bar(q((k + d) / 5, .6), q((k + 1 - d) / 5, 7.9), .035, { color: HUE.foil, seg: 4, px: .4, gone: 500 });
  }

  // ---------- light towers ----------

  for (const l of lamps) K.beacon(l.p.clone().add(new V(0, .4, 0)), new THREE.Color(...l.rgb), { size: 3.4, mode: 'steady', px: 5 });
  for (const [i, l] of lamps.entries()) {
    const { x, z } = l.p, y = at(x, z), aim = i === 3 ? new V(-.5, 0, -.8) : new V((X - x) * .002, 0, -1).normalize(), yaw = K.face(aim.x, aim.z);
    for (const k of [-1, 1]) K.box(x + k * 2.2, y - .4, z, 1.2, 1.6, 6, { color: HUE.basalt });
    K.lattice(new V(x, y, z), new V(x, y + l.h, z), { w: 1.7, r: .11, px: .8 });
    K.box(x, y + .8, z, 3.2, 2.2, 3.6, { color: OCHRE, kind: 2 });
    for (const s of [-1, 1]) K.bar(new V(x + s * 6, y - .3, z + 4), new V(x, y + 8, z), .12, { color: HUE.iron, seg: 4 });
    if (i < 3) for (const s of [-1.7, 0, 1.7]) K.box(x + s, y + l.h - .9, z, 1.5, 1.8, .7, { color: HUE.iron, yaw }).box(x + s + aim.x * .45, y + l.h - .7, z + aim.z * .45, 1.25, 1.4, .25, { color: 0xffe2b4, glow: 5.5, yaw }).box(x + s - aim.x * .45, y + l.h - .7, z - aim.z * .45, 1.25, 1.4, .25, { color: 0xffe2b4, glow: 4.5, yaw });
    K.pool(x, z, 60, .3, l.rgb);
  }
  const eye = K.part(S => S.bar(new V(0, 0, -1.6), new V(0, 0, 1.4), 1.5, { color: HUE.iron, seg: 14, open: false }).bar(new V(0, 0, 1.45), new V(0, 0, 1.6), 1.3, { color: 0xe6f0ff, glow: 6, seg: 14, open: false }));
  eye.position.copy(lamps[3].p);

  // ---------- the crew at work ----------
  // A breaker hammers a boulder, a digger loads its scoop, and a hauler drives between them with its lamps on.

  const machine = (dx, dz, yaw, tip) => {
    const o = S(dx, dz, 0), q = (a, b, h) => new V(o.x - Math.sin(yaw) * a + Math.cos(yaw) * b, o.y + h, o.z + Math.cos(yaw) * a + Math.sin(yaw) * b), bx = (L, a, b, h, w, t, d, c) => L.box(...q(a, b, h).toArray(), w, t, d, { yaw, ...c });
    for (const b of [-1, 1]) { bx(K, 0, b * 2.1, -.2, 1.2, 1.7, 7.4, { color: HUE.basalt }); bx(K, 0, b * 2.1, 1.4, 1.3, .25, 6.4, { color: HUE.iron }); }
    bx(K, 0, 0, 1.5, 4, .7, 4.6, { color: HUE.iron }); bx(K, -1.4, 0, 2.2, 4.2, 2.4, 3.6, { color: OCHRE, kind: 2 }); bx(K, 1.3, -1.1, 2.2, 1.8, 2.8, 2.2, { color: OCHRE }); bx(K, 2.45, -1.1, 3.2, 1.5, 1.3, .2, { color: 0xffe2b0, glow: 1.6 });
    for (const b of [-1.6, 1.6]) bx(K, 1.9, b, 4.9, .6, .5, .3, { color: HUE.white, glow: 5 });
    K.beacon(q(-1.4, 0, 5.2), HUE.lamp, { size: 1.3, mode: 'pulse', rate: 1.1 });
    Life.put({ move: 'rock', to: q(1.4, 1, 3), mphase: yaw + Math.PI / 2, mrate: tip ? .11 : .21, mamp: tip ? .22 : .07 }, L => {
      L.beam(q(1.4, 1, 3), q(5.4, 1, 7.4), .8, 1, { color: OCHRE }).beam(q(5.4, 1, 7.4), q(8.6, 1, 4), .6, .8, { color: OCHRE }).bar(q(2.4, 1, 3.2), q(4.8, 1, 6.2), .22, { color: HUE.foil, gloss: .7, seg: 6 });
      if (tip) bx(L, 9, 1, 2, 2.6, 2, 1.8, { color: HUE.iron }); else L.bar(q(8.6, 1, 4.2), q(9.4, 1, 1.6), .4, { r1: .18, color: HUE.iron, seg: 7, open: false });
    });
    K.pool(...[q(8, 0, 0)].flatMap(p => [p.x, p.z]), 30, .9, [1, .86, .62]);
    return q(9.6, 1, 1.4);
  };
  const hit = machine(25, 2, -1.2, false), scoop = machine(-84, 20, .5, true);
  for (const [dx, dz, a] of [[31, -8, 1], [-70, 28, 3], [-92, 34, 5], [132, 24, 2], [-148, 32, .5], [8, 66, 3]]) { const p = S(dx, dz); figure(near, K, p.x, p.y, p.z, a, { s: 1.1, arms: dz % 4 ? 0 : 1, color: 0xc9b58c, trim: HUE.amber }); K.beacon(p.clone().add(new V(0, 2.3, 0)), HUE.white, { size: .35, mode: 'steady' }); }

  // The hauler runs along the fence. Its rate and course match the shuttle in arena.js, so its lamp follows it.

  const h0 = S(-222, 58, .1), h1 = S(206, 54, .1), way = h1.clone().sub(h0), RATE = .0125, ahead = way.clone().normalize();
  Life.put({ move: 'shuttle', to: way, mrate: RATE }, L => rover(L, K, h0.x, h0.y, h0.z, K.face(way.x, way.z), { s: 1.9, color: OCHRE, load: 0x6f6a62 }));

  // The site office and a stack of net rolls behind the fence, close to the tube.

  { const p = S(172, 96), y = p.y; K.box(p.x, y - .4, p.z, 14, 5, 6, { color: HUE.patch, kind: 5, win: .8 }).box(p.x, y + 4.6, p.z, 14.6, .5, 6.6, { color: HUE.iron }).box(p.x, y + 2.4, p.z + 3.1, 9, 1.2, .3, { color: HUE.amber, glow: 1.9 }).lock(p.x - 8, p.z, Math.PI / 2, { s: .62 }); K.pool(p.x, p.z, 40, 1);
    for (let i = 0; i < 5; i++) K.bar(S(190 + (i % 3) * 2.6 + (i > 2 ? 1.3 : 0), 92, i > 2 ? 3.4 : 1.2), S(190 + (i % 3) * 2.6 + (i > 2 ? 1.3 : 0), 99, i > 2 ? 3.4 : 1.2), 1.25, { color: HUE.foil, seg: 9, open: false }); }

  // Chips fly from the hammer, and dust hangs where the machines work.

  const chips = Array.from({ length: 70 }, () => { const a = rnd() * TAU, v = 1 + rnd() * 3.4; return { p: hit, v: [Math.cos(a) * v, 1.5 + rnd() * 4, Math.sin(a) * v], period: 4.76, phase: -Math.floor(rnd() * 3) * .5, life: 3 + rnd() * 1.6, size: .25 + rnd() * .4, rgb: rnd() < .3 ? [3, 1.7, .7] : [.62, .56, .46] }; });
  const fly = embers(K, chips), spark = glows(K, [{ p: hit, r: 6, rgb: [2.2, 1.5, .8], mode: 'spark', period: 4.76 }, { p: scoop, r: 14, rgb: [.16, .13, .09], mode: 'steady' }]);
  haze(K, [[hit.x, hit.z, 6, 22, .2, .3], [scoop.x, scoop.z, 5, 20, .18, .3]]);

  Life.done(3000);
  return {
    update(t, dt, cam, d) {
      const f = ((t * RATE) % 1 + 1) % 1, k = Math.abs(f * 2 - 1), a = .5 * Math.sin(t * .23) + .16 * Math.sin(t * .61);
      uni.uHaul.value.copy(h0).addScaledVector(way, THREE.MathUtils.smoothstep(k, .08, .92)).addScaledVector(ahead, 6.6); uni.uHaul.value.y = at(uni.uHaul.value.x, uni.uHaul.value.z) + 3.4;
      uni.uAhead.value.copy(ahead).setY(-.04);
      const b = -2.2 + a; uni.uSweep.value.set(Math.cos(b), Math.sin(b)); eye.lookAt(eye.position.x + Math.cos(b) * 80, eye.position.y - 20, eye.position.z + Math.sin(b) * 80);
      Life.show(d); fly.visible = spark.visible = d < 2400;
    },
  };
}
