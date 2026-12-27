// Dandelion Crater: a small, young crater with bright rays, a boulder apron and a survey camp on its rim. The place, its
// name and its story are INVENTED.
//
// The bowl and rim are one mesh over a hole in the ground. It shades like the ground (ground.js) and carries its own
// shadows, worked out once for each light. The rays are a texture that brightens the ground under it, so they keep the
// ground's light and have no edge.

import { SUN, SUNLIT, earthKey } from '../ground.js';
import { PLAN, SITES } from '../layout.js';
import { curve, ridesOf } from '../ride-path.js';
import { figure, hopper, rover } from './arena.js';
import { effects, path, pose } from './docklands.js';

export const site = { ...SITES.raycrater, accent: 0x7dffd0 };

const R = 90, RIM = 29, DEPTH = 33, FOOT = 212, REACH = 540, ICE = 0xbfe6ff, LASER = 0x5affc0, SOILS = [0xa39d92, 0x8f897e, 0x7b766c];

export default async function build(K) {
  const { THREE, V, HUE, at, rnd, lerp, TAU, light, face } = K, [X, Z] = K.center, step = THREE.MathUtils.smoothstep, Y = at(X, Z);
  const span = (a, b) => lerp(a, b, rnd()), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

  // ---------- the shape ----------

  // up(x, z) is the crater's height over the plain at a point measured from its center. The crest wanders, the inner wall
  // steps down in slumped terraces, and the apron outside is hummocky.

  const wob = a => .5 * Math.sin(a * 3 + 1.1) + .3 * Math.sin(a * 5 + 4) + .2 * Math.sin(a * 11 + 2);
  const lump = (x, z) => .5 * Math.sin(x * .11 + 1.3 * Math.sin(z * .07)) + .5 * Math.sin(z * .13 + 1.7 * Math.sin(x * .09));
  function up(x, z) {
    const r = Math.hypot(x, z), a = Math.atan2(z, x), w = wob(a), c = R * (1 + .05 * w), q = r / c, H = RIM * (1 + .16 * wob(a * 2 + 5));
    if (q < 1) {
      const u = Math.max(0, (q - .2) / .8), s = u ** 1.75, floor = -DEPTH + 1.6 * lump(x * 2.4, z * 2.4) * (1 - u), ledge = 2.6 * Math.sin(u * 15 + w * 3) * u * (1 - u) * 2;
      return lerp(floor, H, s) + ledge + (1 - u) ** 6 * 4;
    }
    const f = (r - c) / (FOOT - c), fall = (1 / q) ** 3.1 * (1 - step(f, .55, 1));
    return H * fall + 2.2 * lump(x, z) * fall * step(f, .02, .2) + 1.4 * Math.sin(a * 23 + 3 * w) * fall * (1 - fall);
  }
  const top = (x, z, h = 0) => new V(X + x, at(X + x, Z + z) + up(x, z) + h, Z + z), polar = (a, r, h = 0) => top(Math.cos(a) * r, Math.sin(a) * r, h);
  K.hole(X, Z, 76);

  // ---------- boulders ----------

  // Thrown out with the rays: thick on the rim, thinner toward the tube, with a last scatter on both sides of it. off() is
  // a point's distance from the nearest ride.

  const track = ridesOf(PLAN).flatMap(o => curve(o.pts, 12, o.closed)).map(([x, z]) => [x - X, z - Z]).filter(q => Math.hypot(...q) < 640);
  const off = (x, z) => track.reduce((d, q) => Math.min(d, Math.hypot(q[0] - x, q[1] - z)), 1e9);

  const DIRS = Array.from({ length: 15 }, (_, i) => ({ a: i / 15 * TAU + span(-.16, .16), w: span(.05, .11), l: [1, .62, .8, .5, .92][i % 5], bend: span(-.12, .12) }));
  const rock = seed => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .2 * Math.sin(x * 3.1 + seed) + .16 * Math.sin(y * 4.3 + seed * 2.3) + .14 * Math.sin(z * 5.2 + seed * 3.7); p.setXYZ(i, x * k, y * k * .78, z * k * .86); } g.computeVertexNormals(); return g; };
  const heaps = [[], [], [], [], [], []], casts = [];
  const drop = (i, x, z, s, h = top(x, z, s * .28)) => {
    if (off(x, z) < 15 + s) return;
    heaps[(i % 3) + (s > 1.3 ? 0 : 3)].push(new THREE.Matrix4().compose(h, new THREE.Quaternion().setFromEuler(new THREE.Euler(span(-.4, .4), rnd() * TAU, span(-.4, .4))), new V(s * span(.9, 1.3), s, s)));
    if (s > 1.7 && Math.hypot(x, z) > 130) casts.push([x, z, s]);
  };
  for (let i = 0; i < 560; i++) {
    const near = rnd() ** 1.7, r = lerp(94, 340, near), d = DIRS[Math.floor(rnd() * DIRS.length)], a = rnd() < .62 ? d.a + d.bend * near + (rnd() - .5) * .3 : rnd() * TAU, big = i < 26;
    const s = (big ? span(2.6, 4.6) * (1 - .45 * near) : .45 + 1.7 * rnd() ** 3) * (r < 100 ? .8 : 1);
    drop(i, Math.cos(a) * r, Math.sin(a) * r, s);
  }
  for (let i = 0; i < 150 && track.length; i++) {
    const q = track[Math.floor(rnd() * track.length)], a = rnd() * TAU, d = span(17, 85), x = q[0] + Math.cos(a) * d, z = q[1] + Math.sin(a) * d;
    if (Math.hypot(x, z) > 130 && rnd() > Math.hypot(x, z) / 760) drop(i, x, z, .5 + 3.1 * rnd() ** 2.4);
  }
  for (let i = 0; i < 70; i++) { const s = .5 + 1.9 * rnd() ** 2, r = 64 * Math.sqrt(rnd()), a = rnd() * TAU; heaps[3 + i % 3].push(new THREE.Matrix4().compose(polar(a, r, s * .2), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rnd() * TAU, .3)), new V(s, s, s))); }
  heaps.forEach((h, i) => K.copies(S => S.add(rock(i * 2.1 + .7), { color: SOILS[i % 3], kind: 10, gloss: 0 }), h, i < 3 ? {} : { dist: 1500 }));
  await K.rest();

  // ---------- the bowl ----------

  // Shade: the share of the key light that clears the crater's own rim, for the sun and for Earth. sky is the open share
  // of the sky.

  const DIR = [SUN, earthKey(40)], clear = (x, z, h, d) => {
    let k = 1; const f = Math.hypot(d.x, d.z), t = d.y / f;
    for (let s = 5; s < 260; s += 4 + s * .05) { const over = h + s * t - up(x + d.x / f * s, z + d.z / f * s); k = Math.min(k, .5 + over / (1.6 + s * .025)); if (k <= 0) return 0; }
    return k * k * (3 - 2 * k);
  };
  const N = 176, rings = [0, 7, 14, 21, 28, 34, 40, 45, 50, 55, 60, 64, 68, 72, 75, 78, 81, 84, 87, 90, 93, 96, 100, 104, 109, 115, 122, 130, 139, 149, 160, 172, 185, 198, FOOT], pos = [], nor = [], shade = [], idx = [];
  for (let j = 0; j < rings.length; j++) {
    for (let i = 0; i <= N; i++) {
      const a = i / N * TAU, r = rings[j], x = Math.cos(a) * r, z = Math.sin(a) * r, h = up(x, z), e = 1.5, last = j === rings.length - 1;
      pos.push(X + x, at(X + x, Z + z) + h + (last ? -.3 : .06), Z + z);
      const n = new V(up(x - e, z) - up(x + e, z), 2 * e, up(x, z - e) - up(x, z + e)).normalize(); nor.push(n.x, n.y, n.z);
      shade.push(...DIR.map(d => clear(x, z, h + .3, d)), r < R ? lerp(.45, 1, (r / R) ** 2) : 1, 1 - step(r, 178, FOOT - 2));
      if (j && i < N) { const b = j * (N + 1) + i, c = b - N - 1; if (j > 1) idx.push(c, c + 1, b); idx.push(b, c + 1, b + 1); }
    }
    if (j % 6 === 0) await K.rest();
  }

  // Two survey heads on the rim sweep a laser line over the ground.

  const HEADS = [2.75, 5.75].map(a => polar(a, 91, 5.4)), turns = HEADS.map(p => new THREE.Vector3(p.x, p.z, 0));
  const g = new THREE.BufferGeometry(); g.setIndex(idx);
  for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['aShade', shade, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
  const uni = { ...light, uHeads: { value: turns }, uLaser: { value: new THREE.Color(LASER) } };
  const bowl = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    vertexShader: 'attribute vec4 aShade; varying vec4 vS; varying vec3 vN, vW; void main() { vS = aShade; vN = normal; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: `
      uniform vec3 uSun, uEarth, uKeyCol, uFillCol, uFillAmb, uLaser, uHeads[2]; varying vec4 vS; varying vec3 vN, vW;
      ${SUNLIT}
      float h1(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      float vn(vec2 p) { vec2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(h1(i), h1(i + vec2(1, 0)), u.x), mix(h1(i + vec2(0, 1)), h1(i + 1.), u.x), u.y); }
      float bump(vec2 p, float px) { return vn(p / 7.) * 1.5 * (1. - smoothstep(2., 5., px)) + vn(p / 2.3) * .5 * (1. - smoothstep(.6, 1.8, px)) + vn(p * 1.4) * .13 * (1. - smoothstep(.2, .6, px)); }
      void main() {
        vec2 p = vW.xz; float px = max(length(fwidth(p)), 1e-3), e = max(.35, px * .7), b = bump(p, px);
        vec3 n = normalize(normalize(vN) - vec3(bump(p + vec2(e, 0.), px) - b, 0., bump(p + vec2(0., e), px) - b) / e * .55);
        vec3 v = normalize(cameraPosition - vW);
        float mu = max(dot(n, v), .04), mu0 = max(dot(n, uSun), 0.) * mix(vS.x, vS.y, uNight);
        float ls = (mu0 / (mu0 + mu) * 1.25 + mu0 * .55) * (1. + .55 * exp(-acos(clamp(dot(v, uSun), -1., 1.)) / .16));
        float tone = .8 + .28 * vn(p / 5.2e4 + 5.) + .16 * (vn(p / 3.1e3) - .5) + .1 * (vn(p / 210.) - .5) + .1 * (h1(floor(p * 3.)) - .5) * (1. - smoothstep(.05, .3, px));
        vec3 alb = mix(vec3(.205, .197, .188), vec3(.235, .222, .205), vn(p / 1.4e4 + 60.)) * tone;
        vec3 col = alb * uKeyCol * ls + alb * vS.z * (uFillCol * max(dot(n, uEarth), 0.) + uFillAmb) + alb * poolLight(p) * 2.2 * (.35 + .65 * max(n.y, 0.));
        for (int i = 0; i < 2; i++) {
          vec2 q = p - uHeads[i].xy; float r = length(q), c = cos(uHeads[i].z), s = sin(uHeads[i].z), off = abs(q.x * s - q.y * c), wide = max(fwidth(off), 1e-3), w = max(.2, wide * .8);
          col += uLaser * step(0., q.x * c + q.y * s) * (1. - smoothstep(w * .5, w * 1.5, off)) * min(1., .6 / wide) * smoothstep(210., 60., r) * 1.7;
        }
        gl_FragColor = vec4(col, vS.w);
      }`,
  }));
  bowl.userData.far = true; bowl.renderOrder = -3; K.group.add(bowl);

  // ---------- the rays ----------

  // A texture over ±REACH meters: r holds the rays, g the sunrise shadows of the boulders. It multiplies what lies under it
  // by twice its color, so .5 changes nothing. The picture's buffer holds values over 1, which the sunlit rays need.
  // The rim's sunlit slope is bright by itself, so the rays gain strength past it.

  const T = 640, tex = new Uint8Array(T * T * 4), cell = 2 * REACH / T, hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, h = y - j, u = f * f * (3 - 2 * f), v = h * h * (3 - 2 * h); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
  for (let j = 0; j < T; j++) {
    for (let i = 0; i < T; i++) {
      const x = (i + .5) * cell - REACH, z = (j + .5) * cell - REACH, r = Math.hypot(x, z); if (r > REACH) continue;
      const a = Math.atan2(z, x), f = Math.max(0, (r - 70) / (REACH - 70)), clump = noise(x / 19, z / 19), fine = noise(x / 6 + 40, z / 6);
      let k = .42 * (1 - step(r, 80, 215)) * (.75 + .5 * clump);
      for (const d of DIRS) { const off = Math.abs(wrap(a - d.a - d.bend * f)) / (d.w * (1.15 + .5 * clump)), end = 1 - step(f, d.l * .45, d.l); if (off < 3 && end > 0) k += Math.exp(-off * off) * end * (.55 + .7 * clump) * (.8 + .4 * fine) * 1.6; }
      tex[(j * T + i) * 4] = Math.min(1, k * step(r, 62, 88)) * 255;
    }
    if (j % 40 === 0) await K.rest();
  }
  const sf = Math.hypot(SUN.x, SUN.z), ux = -SUN.x / sf, uz = -SUN.z / sf, reach = sf / SUN.y;
  for (const [x, z, s] of casts) for (let l = 0; l < s * reach * 1.1; l += cell * .7) {
    const w = s * .95 * (1 - .5 * l / (s * reach * 1.1)), k = 1 - .55 * l / (s * reach * 1.1);
    for (let o = -w; o <= w; o += cell * .5) { const i = Math.floor((x + ux * l - uz * o + REACH) / cell), j = Math.floor((z + uz * l + ux * o + REACH) / cell); if (i >= 0 && j >= 0 && i < T && j < T) { const q = (j * T + i) * 4 + 1; tex[q] = Math.max(tex[q], 215 * k * Math.min(1, w / cell)); } }
  }
  const map = new THREE.DataTexture(tex, T, T); map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 8; map.needsUpdate = true;
  const rp = [], ri = [], RR = [60, 72, 80, 86, 92, 99, 108, 120, 136, 156, 180, 212, 244, 276, 308, 340, 380, 420, 460, 500, REACH], M = 144;
  RR.forEach((r, j) => { for (let i = 0; i <= M; i++) { const a = i / M * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r; rp.push(X + x, at(X + x, Z + z) + (r < FOOT ? up(x, z) : 0) + .35, Z + z); if (j && i < M) { const b = j * (M + 1) + i, c = b - M - 1; ri.push(c, c + 1, b, b, c + 1, b + 1); } } });
  const rays = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)), new THREE.ShaderMaterial({
    uniforms: { uMap: { value: map }, uNight: light.uNight }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -30,
    vertexShader: `varying vec2 vU; void main() { vU = (position.xz - vec2(${X.toFixed(1)}, ${Z.toFixed(1)})) / ${(2 * REACH).toFixed(1)} + .5; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragmentShader: 'uniform sampler2D uMap; uniform float uNight; varying vec2 vU; void main() { vec4 t = texture2D(uMap, vU); gl_FragColor = vec4(vec3(.5 + t.r * mix(mix(.25, 1.3, smoothstep(.1, .24, length(vU - .5))), .55, uNight)) * mix(vec3(1.), vec3(.98, 1., 1.03), t.r) * (1. - mix(.75, .4, t.r) * t.g * (1. - uNight)), 1.); }',
  }));
  rays.geometry.setIndex(ri); rays.userData.far = rays.userData.noShadow = true; rays.renderOrder = -2; K.group.add(rays);
  await K.rest();

  // ---------- the survey ----------

  // Stakes along five rays: a flash runs out from the rim to the last one.

  const near = K.near(1300), LINES = [1, 4, 6, 7, 8, 9, 13].map(i => DIRS[i]);
  for (const d of LINES) for (let r = 104, i = 0; r < 420; r += 26, i++) {
    const a = d.a + d.bend * Math.max(0, (r - 70) / (REACH - 70)), p = polar(a, r);
    if (off(p.x - X, p.z - Z) < 16) break;
    if (i % 3 === 2) K.pool(p.x, p.z, 24, .24, [.72, .9, 1]);
    near.bar(p.clone().setY(p.y - .4), p.clone().setY(p.y + 3), .07, { color: HUE.hazard, seg: 5, px: .8, gone: 900 });
    K.beacon(p.setY(p.y + 3.2), ICE, { mode: 'chase', rate: .22, phase: i / 13 * .85, size: .9, px: 3 });
  }

  // The heads: a tripod with a lamp on top and a drum that turns.

  const spin = HEADS.map(h => {
    const o = h.clone().setY(h.y - .6);
    for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + .4, x = h.x - X + Math.cos(a) * 3, z = h.z - Z + Math.sin(a) * 3; K.bar(top(x, z, -.3), o, .14, { color: HUE.hazard, px: 1 }); }
    K.beacon(new V(h.x, h.y + 2.4, h.z), LASER, { mode: 'pulse', rate: .35, size: 1.4, px: 4 });
    const m = K.part(S => { S.drum(0, -.7, 0, .75, .75, 1.7, { color: HUE.chalk, seg: 14, gloss: .4 }).drum(0, 1, 0, .3, .1, 1.1, { color: HUE.iron, seg: 6 }).box(.6, -.25, 0, .5, .7, .5, { color: LASER, glow: 5 }); }); m.position.copy(h);
    return m;
  });

  // The camp on the west shoulder faces the tube: two shelters, a lamp mast, core boxes, a drill and a parked hopper.

  const WEST = Math.PI + .12, C = polar(WEST, 122), way = face(-1, 0), LAMP = [1, .8, .52];
  const flat = (x, z, r) => { let h = -1e9; for (let i = 0; i < 12; i++) h = Math.max(h, up(x - X + Math.cos(i * .524) * r, z - Z + Math.sin(i * .524) * r)); return at(x, z) + h; };
  for (const [dx, dz, r] of [[0, 0, 8], [3, 19, 5.4]]) {
    const x = C.x + dx, z = C.z + dz, y = flat(x, z, r * .7) - .4; K.drum(x, y - 6, z, r * 1.5, r * 1.12, 6.2, { seg: 20, color: HUE.soil, kind: 10, gloss: 0 });
    K.dome(x, z, r, { type: 'geo', h: .62, color: HUE.crete, y: y + .1, collar: 1.4, ring: 1.6, ringColor: HUE.amber, win: .6 }); K.lock(x - r - 1.2, z, way, { s: .6, y }); K.pool(x - r - 8, z, 34, .36, LAMP);
  }
  const mast = polar(WEST - .2, 112); K.lattice(mast.clone().setY(mast.y - .5), mast.clone().setY(mast.y + 17), { w: 1.1, r: .09, color: HUE.chalk, px: 1 });
  for (const k of [-1, 1]) K.box(mast.x - .5, mast.y + 16.6, mast.z + k * 1.5, .5, 1.1, 2.4, { color: HUE.white, glow: 5 }); K.pool(mast.x - 10, mast.z, 75, .3, LAMP); K.beacon(new V(mast.x, mast.y + 18.6, mast.z), HUE.ruby, { rate: .5, size: 1.3, px: 3 });
  { const x = X - 168, z = Z - 74, y = flat(x, z, 8) - .2; K.drum(x, y - 5, z, 17, 13, 5, { seg: 26, color: HUE.soil, kind: 10, gloss: 0 }); const h = K.pad(x, z, 11, { mark: 'cross', light: 'emerald', y, n: 12 }); hopper(K, K, x, h, z, 1.1, { s: 1.05, color: HUE.crete, trim: LASER }); K.pool(x, z, 32, .6, LAMP); }
  for (let i = 0; i < 9; i++) { const p = polar(WEST + .16 + (i % 3) * .022, 126 + Math.floor(i / 3) * 3); near.box(p.x, p.y - .2, p.z, 1.6, 1.1 + (i % 2) * .8, 2.4, { color: [HUE.hazard, 0xd8d4c8, 0x7f8a90][i % 3], kind: 2, yaw: .1 * i }); }
  for (const [a, r, f, arms] of [[WEST + .1, 121, .5, 1], [WEST + .13, 119, 2.4, 0], [WEST - .12, 116, 4, 0], [2.68, 96, 5, 1], [WEST - .32, 104, 1, 0]]) { const p = polar(a, r); figure(near, K, p.x, p.y, p.z, f, { s: 1.15, trim: HUE.amber, arms }); }

  // The floor holds a core drill under its own lamps, so the bowl glows from above.

  const D = polar(.8, 20), tip = D.clone().setY(D.y + 15); for (let k = 0; k < 3; k++) K.bar(top(D.x - X + Math.cos(k * 2.094) * 5, D.z - Z + Math.sin(k * 2.094) * 5, -.5), tip, .28, { color: HUE.hazard, px: 1 });
  K.box(tip.x, tip.y - .4, tip.z, 1.6, 1.2, 1.6, { color: HUE.basalt }).box(D.x + 8, D.y - .6, D.z + 5, 5, 3.2, 3.4, { color: HUE.crete, kind: 4, win: 1.6, yaw: .4 });
  const rod = K.part(S => S.bar(new V(0, -13, 0), new V(0, 1, 0), .3, { color: HUE.foil, seg: 8, open: false }).drum(0, -1, 0, 1.1, 1.1, 1.4, { color: HUE.iron, seg: 10 }));
  for (let k = 0; k < 4; k++) { const p = polar(.8 + k * 1.571, 34); K.bar(p.clone().setY(p.y - .5), p.clone().setY(p.y + 6), .12, { color: HUE.iron, px: .8 }).box(p.x, p.y + 6, p.z, 1.6, .7, 1.6, { color: HUE.white, glow: 5 }); K.pool(p.x, p.z, 40, 1.1, LAMP); }

  // Two rovers: one circles the apron, one climbs out along the western ray and back.

  const loop = path(K, Array.from({ length: 26 }, (_, i) => polar(i / 26 * TAU, 150 + 9 * wob(i / 26 * TAU))), { n: 260 }), out = path(K, Array.from({ length: 8 }, (_, i) => polar(Math.PI - .22 + .02 * i, 134 + i * 23)), { closed: false, n: 90 });
  const cars = K.copies(S => rover(S, K, 0, 0, 0, 0, { s: 1.1, color: HUE.crete, load: HUE.hazard }), [new THREE.Matrix4(), new THREE.Matrix4()], { moving: true }), fx = effects(K, { cones: 4, discs: 2, dots: 0 }), o = {};
  function drive(i, get, k, back) {
    get(k, o); if (back) { o.yaw += Math.PI; o.slope = -o.slope; } pose(cars, i, o, { s: 1, pitch: -Math.atan(o.slope), lift: .05 });
    const s = Math.sin(o.yaw), c = Math.cos(o.yaw);
    for (const e of [0, 1]) fx.cone(i * 2 + e, o.x + s * 3.6 + c * (e - .5) * 1.8, o.y + 1.8, o.z + c * 3.6 - s * (e - .5) * 1.8, s, o.slope - .07, c, 24, 3.4, .5, .44, .32);
    fx.disc(i, o.x + s * 17, o.z + c * 17, 10, .5, .44, .32, 0, o.y + o.slope * 17 + .4);
  }

  // ---------- the card ----------

  K.place({
    name: 'Dandelion Crater', kicker: 'Young impact crater', district: site.district, at: new V(X, Y + RIM + 12, Z), look: new V(X - 40, Y, Z), pri: 2, view: { dist: 640, az: -52, pol: 63 },
    text: [
      'Dandelion Crater is one of the youngest marks on the Moon near Heinlein. A rock the size of a truck struck here a few centuries ago and threw pale dust and boulders half a kilometer in every direction. The dust has not had time to darken, so the crater still shows from Agarum as a white star on gray ground.',
      'A survey crew from the university in Lunacent lives in the two shelters on the rim. Laser heads measure how the walls creep each month, and a drill on the floor brings up rock that nobody has to dig for. The lamps along the rays mark the safe paths between boulders. Tube-lev drivers say the crew waves at every train, and that the shift chief keeps count of the passengers who wave back.',
    ],
  });

  return { update(t, dt, cam, d = 0) {
    spin.forEach((m, i) => { const a = t * (i ? -.31 : .24) + i * 2; turns[i].z = ((a % TAU) + TAU) % TAU; m.rotation.y = -a; });
    const live = d < 2600; cars.visible = rod.visible = live; fx.show(live); if (!live) return;
    rod.position.set(D.x, D.y + 12.6 + 1.6 * Math.sin(t * .5), D.z); rod.rotation.y = t * 3;
    const u = (t / 74) % 1, k = u < .5 ? u * 2 : 2 - u * 2; drive(0, loop.get, t / 150, false); drive(1, out.get, THREE.MathUtils.smootherstep(k, 0, 1), u >= .5);
    cars.instanceMatrix.needsUpdate = true; fx.flush();
  } };
}
