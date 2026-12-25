// The Moon's ground round the colony, in meters: x east, y up, z south, with the origin at the colony's center.
// p = (x, z) is the distance along the ground, so the land curves away from the origin as the real Moon does.
//
// The heights bake on the graphics card into nested squares (LEVELS), each about six times finer than the one round
// it. The sun never moves here, so its shadows bake too: S is the height the shadow reaches over each point. Ground
// under S is dark, and a tower is lit from S up. sunlit() in SUNLIT gives that share for any point, with the shadows
// the buildings cast (shadowMap). Land and buildings both use it.
//
// Terrain, craters and every shape are INVENTED.

import * as THREE from 'three';

export const RM = 1737400;
const D = Math.PI / 180;

// A direction from its azimuth (degrees clockwise from north) and its altitude.

export const bearing = (az, alt) => new THREE.Vector3(Math.sin(az * D) * Math.cos(alt * D), Math.sin(alt * D), -Math.cos(az * D) * Math.cos(alt * D));

// Sunrise, a little north of east. Earth hangs low in the north, half lit, so it stands in the home view. The real
// Earth stands about 65° high over this site.

export const SUN = bearing(82, 4.6), EARTH = bearing(7, 11.5);

// The colony's sky draws Earth wider than true, so it holds its own over the mountains.

export const EARTH_WIDE = 2.4;

const LEVELS = [1.9e6, 3.2e5, 5.2e4, 9e3];

// Craters placed by hand: x, z, radius, depth, share of the radius that is flat floor. The first is the city's.

export const CRATERS = [
  [0, 0, 760, 330, .5],
  [-2350, 2500, 420, 120, .3], [-2950, 1850, 300, 90, .3], [-1750, 3150, 260, 80, .2], [-3150, 2850, 210, 60, .2],
  [4600, -3300, 620, 170, .4], [-5200, -2600, 900, 240, .45], [2900, 4700, 520, 150, .3],
  [-14e3, 9e3, 5200, 900, .5], [17e3, 13e3, 4200, 800, .4], [-23e3, -15e3, 7600, 1300, .5], [31e3, -24e3, 9000, 1400, .5],
  [-52e3, 47e3, 17e3, 2100, .6], [36e3, 78e3, 21e3, 2300, .6], [-110e3, 150e3, 34e3, 3000, .7], [60e3, 205e3, 26e3, 2600, .65],
  [-215e3, 260e3, 48e3, 3400, .7], [-60e3, 330e3, 30e3, 2700, .6],
];

const NOISE = `
  float h1(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  vec3 h3(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
  float vn(vec2 p) {
    vec2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6. - 15.) + 10.);
    return mix(mix(h1(i), h1(i + vec2(1, 0)), u.x), mix(h1(i + vec2(0, 1)), h1(i + 1.), u.x), u.y);
  }

  // A crater's height at r radii from its center: a bowl with a flat floor, a raised rim and a thin apron.

  float bowl(float r, float depth, float flat_) {
    float rim = depth * .2;
    if (r < 1.) { float k = clamp((r - flat_) / (1. - flat_), 0., 1.); return mix(-depth, rim, k * k * (1.6 - .6 * k)); }
    float a = clamp((2.3 - r) / 1.3, 0., 1.);
    return rim * a * a * a;
  }

  // One random crater per cell of size c. share is how many cells hold one, deep the depth over the radius.

  float cells(vec2 p, float c, float share, float deep, float seed) {
    vec2 g = p / c, i = floor(g);
    float h = 0.;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 k = i + vec2(x, y);
      vec3 a = h3(k + seed), b = h3(k + seed + 71.7);
      if (a.z > share) continue;
      float R = c * mix(.07, .42, b.x * b.x * b.x), worn = b.y * b.y;
      vec2 o = p - (k + .5 + (a.xy - .5) * .5) * c;
      float w = atan(o.y, o.x), r = length(o) / (R * (1. + .07 * sin(w * 3. + b.z * 40.) + .045 * sin(w * 5. + a.x * 40.)));
      h += bowl(r, R * deep * mix(.12, 1., worn), mix(.05, .5, b.z) * (1.4 - worn));
    }
    return h;
  }`;

// The land's height. fine is the baked texel's size in meters, and features under about four texels stay out. calm
// keeps the plain round the colony level, so its districts stand on even ground. A mountain wall runs along the
// north under Earth.

const HEIGHT = `
  uniform vec4 uCraters[${CRATERS.length}];
  uniform float uFlat[${CRATERS.length}];
  float height(vec2 p, float fine) {
    float d = length(p), calm = smoothstep(5.5e3, 1.6e4, d), wide = smoothstep(4e4, 2.2e5, d), h = 0.;
    h += (vn(p / 9e4 + 3.) - .5) * 1800. * wide + (vn(p / 2.6e4 + 9.) - .5) * 420. * calm;
    h += (vn(p / 7e3) - .5) * mix(26., 130., calm) + (vn(p / 2.1e3) - .5) * mix(9., 40., calm);
    float n = -p.y, wall = smoothstep(1.5e4, 2.7e4, n + 3e3 * (vn(p / 9e3 + 40.) - .5)) * (1. - smoothstep(4.4e4, 6.5e4, n)) * (1. - smoothstep(4.5e4, 9e4, abs(p.x + 6e3)));
    if (wall > 0.) {
      float a = 1., s = 0., w = 0.;
      vec2 q = p / 1.1e4 + 17.;
      for (int i = 0; i < 6; i++) { float r = 1. - abs(2. * vn(q) - 1.); s += a * r * r; w += a; a *= .48; q = mat2(1.6, 1.2, -1.2, 1.6) * q; }
      h += wall * 4300. * pow(s / w, 1.5);
    }
    float big = mix(.1, .7, wide);
    if (fine < 6e4) h += cells(p, 3.1e5, .8, .07, 1.) * wide;
    if (fine < 3e4) h += cells(p, 1.3e5, .7, .11, 5.) * wide;
    if (fine < 1.2e4) h += cells(p, 5.2e4, big, .17, 11.) * calm;
    if (fine < 5e3) h += cells(p, 2.1e4, big, .28, 23.) * calm;
    if (fine < 2.2e3) h += cells(p, 8.6e3, mix(.2, .7, wide), .34, 37.) * calm;
    if (fine < 9e2) h += cells(p, 3.5e3, mix(.3, .7, wide), .36, 53.) * mix(.25, 1., calm);
    if (fine < 3.6e2) h += cells(p, 1.4e3, .5, .34, 71.) * mix(.22, 1., calm);
    if (fine < 1.5e2) h += cells(p, 5.6e2, .55, .34, 97.) * mix(.3, 1., calm);
    if (fine < 60.) h += cells(p, 2.3e2, .7, .32, 113.) * .55;
    if (fine < 24.) h += cells(p, 92., .7, .3, 131.) * .6;
    for (int i = 0; i < ${CRATERS.length}; i++) {
      vec4 c = uCraters[i];
      float r = length(p - c.xy) / c.z;
      if (r > 2.4 || c.z < fine * 3.) continue;
      if (r < 1.) h *= 1. - .85 * smoothstep(1., .6, r);
      h += bowl(r + .035 * (vn(p / c.z * 5.) - .5) * smoothstep(.4, .9, r), c.w, uFlat[i]);
    }
    vec2 t = p - vec2(-5450., -5100.), along = vec2(.98481, .17365);
    float s = dot(t, along), off = abs(dot(t, vec2(-along.y, along.x)));
    float bed = (1. - smoothstep(24., 90., off)) * smoothstep(-300., -100., s) * (1. - smoothstep(9560., 9640., s)) + (1. - smoothstep(30., 110., off)) * smoothstep(10700., 10800., s) * (1. - smoothstep(11800., 12200., s));
    h = mix(h, min(h, 6.), bed);
    return h;
  }`;

// The land curves, so far from the colony the sun stands at another height. local() turns a direction into the axes of
// the ground at p: x and z along the ground, y straight up.

const LOCAL = `
  vec3 local(vec3 d, vec2 p) {
    float r = length(p), a = r / ${RM.toFixed(1)};
    if (r < 1.) return d;
    vec2 o = p / r;
    float out_ = dot(d.xz, o), s = sin(a), c = cos(a);
    return vec3(d.xz + o * (out_ * c - d.y * s - out_), d.y * c + out_ * s).xzy;
  }`;

const QUAD = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

// Bakes the levels. wait() returns a promise for the next idle moment, and the bake rests between levels. Returns
// the textures, and at(x, z), the ground's height, read back from the two finest levels.

export async function bake(renderer, { size = 2048, wait = async () => {} } = {}) {
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  scene.add(quad);
  const run = (mat, target) => { const was = renderer.getRenderTarget(); quad.material = mat; renderer.setRenderTarget(target); renderer.render(scene, cam); renderer.setRenderTarget(was); };
  const heights = n => new THREE.WebGLRenderTarget(n, n, { type: THREE.FloatType, format: THREE.RGFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  
  const mH = new THREE.ShaderMaterial({
    uniforms: { uHalf: { value: 1 }, uN: { value: size }, uCraters: { value: CRATERS.map(([x, z, r, d]) => new THREE.Vector4(x, z, r, d)) }, uFlat: { value: CRATERS.map(c => c[4]) } },
    vertexShader: QUAD,
    fragmentShader: `varying vec2 vUv; uniform float uHalf, uN; ${NOISE} ${HEIGHT}
      void main() { float h = height((vUv * 2. - 1.) * uHalf, 2. * uHalf / uN); gl_FragColor = vec4(h, h, 0., 1.); }`,
  });

  // Each pass doubles the reach of the shadows: S(p) = max(S(p), S(p + step) - what the sunbeam drops over step).
  // A step past the level's edge reads the level round it. The land's curve lowers far ground.

  const mS = new THREE.ShaderMaterial({
    uniforms: { uT: { value: null }, uUp: { value: null }, uHalf: { value: 1 }, uRatio: { value: 0 }, uStep: { value: 0 }, uSun: { value: SUN } },
    vertexShader: QUAD,
    fragmentShader: `varying vec2 vUv; uniform sampler2D uT, uUp; uniform float uHalf, uRatio, uStep; uniform vec3 uSun; ${LOCAL}
      void main() {
        vec3 l = local(uSun, (vUv * 2. - 1.) * uHalf);
        float flat_ = max(length(l.xz), 1e-3), tan_ = l.y / flat_;
        vec2 a = texture2D(uT, vUv).rg, q = vUv + l.xz / flat_ * uStep / (2. * uHalf);
        bool inside = all(greaterThan(q, vec2(0.))) && all(lessThan(q, vec2(1.)));
        float far = inside ? texture2D(uT, q).g : uRatio > 0. ? texture2D(uUp, (q - .5) * uRatio + .5).g : -1e6;
        gl_FragColor = vec4(a.r, max(a.g, far - uStep * tan_ - uStep * uStep / ${(2 * RM).toFixed(1)}), 0., 1.);
      }`,
  });

  // The shade map: the sun's height over the slope (square root, for fine steps in the dark), the slope east and
  // south, and how much sky the ground sees.

  const mN = new THREE.ShaderMaterial({
    uniforms: { uT: { value: null }, uHalf: { value: 1 }, uN: { value: size }, uSun: { value: SUN } },
    vertexShader: QUAD,
    fragmentShader: `varying vec2 vUv; uniform sampler2D uT; uniform float uHalf, uN; uniform vec3 uSun; ${LOCAL}
      float H(vec2 o) { return texture2D(uT, vUv + o / uN).r; }
      void main() {
        float t = 2. * uHalf / uN, h = H(vec2(0.));
        vec2 g = vec2(H(vec2(1, 0)) - H(vec2(-1, 0)), H(vec2(0, 1)) - H(vec2(0, -1))) / (2. * t);
        float ao = 0.;
        for (int i = 0; i < 12; i++) { float a = float(i) * .5236, r = mod(float(i), 3.) * 5. + 3.; ao += clamp((H(r * vec2(cos(a), sin(a))) - h) / (r * t), 0., 1.); }
        vec3 n = normalize(vec3(-g.x, 1., -g.y));
        float S = texture2D(uT, vUv).g, lit = 1. - smoothstep(.02, .02 + .16 * t, S - h);
        gl_FragColor = vec4(sqrt(max(dot(n, local(uSun, (vUv * 2. - 1.) * uHalf)), 0.)) * lit, clamp(g * .5 + .5, 0., 1.), 1. - clamp(ao / 6., 0., .8));
      }`,
  });

  const levels = [];
  for (const [i, half] of LEVELS.entries()) {
    await wait();
    let a = heights(size), b = heights(size);
    mH.uniforms.uHalf.value = half;
    run(mH, a);
    const S = mS.uniforms, up = levels[i - 1];
    S.uHalf.value = half; S.uUp.value = up?.height.texture ?? null; S.uRatio.value = up ? half / up.half : 0;
    for (let step = 2 * half / size, n = 0; step < half * 1.2 && n < 14; step *= 2, n++) {
      S.uT.value = a.texture; S.uStep.value = step;
      run(mS, b);
      [a, b] = [b, a];
    }
    b.dispose();
    await wait();
    const shade = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    shade.texture.anisotropy = 8;
    mN.uniforms.uT.value = a.texture; mN.uniforms.uHalf.value = half;
    run(mN, shade);
    levels.push({ half, height: a, shade });
  }

  // The two finest levels come back to the page, so buildings can stand on the ground.

  await wait();
  const back = levels.slice(2).map(({ half, height }) => {
    const px = new Float32Array(size * size * 4);
    renderer.readRenderTargetPixels(height, 0, 0, size, size, px);
    const wide = px[2] === 0 && px[3] === 1 ? 4 : 2, h = new Float32Array(size * size);
    for (let k = 0; k < h.length; k++) h[k] = px[k * wide];
    return { half, h };
  }).reverse();
  function at(x, z) {
    const l = back.find(b => Math.abs(x) < b.half * .98 && Math.abs(z) < b.half * .98);
    if (!l) return 0;
    const u = (x / l.half * .5 + .5) * size - .5, v = (z / l.half * .5 + .5) * size - .5, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j;
    const H = (a, b) => l.h[Math.min(size - 1, Math.max(0, b)) * size + Math.min(size - 1, Math.max(0, a))];
    return (H(i, j) * (1 - f) + H(i + 1, j) * f) * (1 - g) + (H(i, j + 1) * (1 - f) + H(i + 1, j + 1) * f) * g - (x * x + z * z) / (2 * RM);
  }
  for (const m of [mH, mS, mN]) m.dispose();
  quad.geometry.dispose();
  return { levels, at, size };
}

// ---------- light shared by the land and the buildings ----------

// The buildings' shadow on everything, drawn once from the sun. Call render() after the colony changes.

export function shadowMap({ half = 7600, size = 4096, top = 1500 } = {}) {
  const target = new THREE.WebGLRenderTarget(size, size, { depthTexture: new THREE.DepthTexture(size, size, THREE.UnsignedIntType) });
  target.depthTexture.compareFunction = THREE.LessEqualCompare;
  target.depthTexture.minFilter = target.depthTexture.magFilter = THREE.LinearFilter;
  const cam = new THREE.OrthographicCamera(-half, half, top, -900, 0, half * 5);
  cam.position.copy(SUN).multiplyScalar(half * 2.5);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  const matrix = new THREE.Matrix4().makeTranslation(.5, .5, .5).scale(new THREE.Vector3(.5, .5, .5)).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  const depth = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  return {
    texture: target.depthTexture, matrix,
    render(renderer, group) {
      const scene = new THREE.Scene(), parent = group.parent, was = renderer.getRenderTarget(), hid = [];
      group.traverse(o => { if (o.visible && (o.userData.noShadow || o.isPoints || o.isSprite || o.isLine)) { o.visible = false; hid.push(o); } });
      scene.add(group);
      scene.overrideMaterial = depth;
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, cam);
      renderer.setRenderTarget(was);
      hid.forEach(o => { o.visible = true; });
      if (parent) parent.add(group); else group.removeFromParent();
    },
  };
}

// Uniforms and code for sunlit(p, n): the share of sunlight at world point p, from the land's shadow height and the
// buildings' shadow map. pools is the light the lamps throw on the ground (colony.js), over ±POOL meters.

export const POOL = 8000;
export function lightUniforms(land, shadow, pools = null) {
  const [, , c, d] = land.levels;
  return {
    uHC: { value: c.height.texture }, uHD: { value: d.height.texture }, uHalfC: { value: c.half }, uHalfD: { value: d.half },
    uSM: { value: shadow.texture }, uSMat: { value: shadow.matrix }, uSun: { value: SUN }, uEarth: { value: EARTH }, uPools: { value: pools }, uTime: { value: 0 },
  };
}
export const SUNLIT = `
  uniform sampler2D uHC, uHD, uPools;
  uniform highp sampler2DShadow uSM;
  uniform mat4 uSMat;
  uniform float uHalfC, uHalfD;
  float casters(vec3 p) {
    vec3 q = (uSMat * vec4(p, 1.)).xyz;
    if (any(lessThan(q, vec3(0.))) || any(greaterThan(q, vec3(1.)))) return 1.;
    float s = 0.;
    for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) s += texture(uSM, vec3(q.xy + (vec2(x, y) - .5) * 1.4 / 4096., q.z - .00012));
    return s * .25;
  }
  float sunlit(vec3 p) {
    vec2 a = abs(p.xz);
    float m = max(a.x, a.y), drop = dot(p.xz, p.xz) / ${(2 * RM).toFixed(1)};
    float S = m < uHalfD * .98 ? texture2D(uHD, p.xz / uHalfD * .5 + .5).g : m < uHalfC * .98 ? texture2D(uHC, p.xz / uHalfC * .5 + .5).g : -1e5;
    return smoothstep(-2.5, 2.5, p.y + drop - S) * casters(p);
  }`;

// ---------- the land ----------

// The mesh: an even grid over the colony, then square rings that widen out to 1,700 km. The vertex shader lifts it to
// the baked heights and bends it round the Moon. The fragment shader takes its light from the finest shade map that
// covers the point, and adds craters too small for the map up close.

// holes are gaps for pits and trenches, as [x, z, radius] or [x, z, half width, half depth]. cut is one round shaft with
// a wedge beside it that opens for a view below ground: a is x, z, the shaft's radius and how far it is open (0 to 1),
// b the wedge's direction (x, z), the cosine of half its angle and its length.

const HOLES = 16;
export const cutaway = () => ({ a: new THREE.Vector4(0, 0, 0, 0), b: new THREE.Vector4(0, 1, 1, 0) });

// The mesh's grid over the colony, and the ground's height as the mesh draws it between its points.

const IN = 8000, cells = detail => Math.round(400 * detail);
export function meshHeight(at, detail = 1) {
  const n = cells(detail), g = 2 * IN / n, H = (i, j) => at(i * g - IN, j * g - IN);
  return (x, z) => {
    if (Math.abs(x) >= IN || Math.abs(z) >= IN) return at(x, z);
    const u = (x + IN) / g, v = (z + IN) / g, i = Math.floor(u), j = Math.floor(v), f = u - i, k = v - j, b = H(i + 1, j), c = H(i, j + 1);
    if (f + k <= 1) { const a = H(i, j); return a + f * (b - a) + k * (c - a); }
    const d = H(i + 1, j + 1);
    return d + (1 - f) * (c - d) + (1 - k) * (b - d);
  };
}
export function land(baked, light, { detail = 1, holes = [], cut = cutaway() } = {}) {
  const n = cells(detail), pos = [], idx = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) pos.push((i / n * 2 - 1) * IN, 0, (j / n * 2 - 1) * IN);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const side = Math.round(200 * detail), ring = side * 4, grow = 1 + .034 / detail, base = pos.length / 3;
  let rings = 0;
  for (let s = IN * .99; ; s = Math.min(s * grow, 1.7e6), rings++) {
    for (let k = 0; k < ring; k++) {
      const f = Math.floor(k / side), u = (k % side) / side * 2 - 1;
      const [x, z] = [[u, -1], [1, u], [-u, 1], [-1, -u]][f];
      pos.push(x * s, rings ? 0 : -4, z * s);
    }
    if (s >= 1.7e6) break;
  }
  for (let r = 0; r < rings; r++) for (let k = 0; k < ring; k++) {
    const a = base + r * ring + k, b = base + r * ring + (k + 1) % ring, c = a + ring, d = b + ring;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));

  const [A, B, C, E] = baked.levels;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      ...light,
      uHA: { value: A.height.texture }, uHB: { value: B.height.texture }, uHalfA: { value: A.half }, uHalfB: { value: B.half },
      uA: { value: A.shade.texture }, uB: { value: B.shade.texture }, uC: { value: C.shade.texture }, uD: { value: E.shade.texture },
      uTone: { value: 1 }, uFill: { value: 1 },
      uHoles: { value: Array.from({ length: HOLES }, (_, i) => new THREE.Vector4(...(holes[i] ?? [0, 0, -1, 0]))) }, uHoleN: { value: Math.min(HOLES, holes.length) },
      uCut: { value: cut.a }, uCutDir: { value: cut.b },
    },
    vertexShader: `
      uniform sampler2D uHA, uHB, uHC, uHD;
      uniform float uHalfA, uHalfB, uHalfC, uHalfD;
      varying vec2 vP;
      varying vec3 vW;
      float at(sampler2D t, float half_, vec2 p) { return texture2D(t, p / half_ * .5 + .5).r; }
      void main() {
        vec2 p = position.xz;
        float m = max(abs(p.x), abs(p.y));
        float h = m < uHalfC * .9 ? mix(at(uHD, uHalfD, p), at(uHC, uHalfC, p), smoothstep(uHalfD * .86, uHalfD * .96, m))
          : m < uHalfB * .9 ? mix(at(uHC, uHalfC, p), at(uHB, uHalfB, p), smoothstep(uHalfC * .9, uHalfC * .97, m))
          : mix(at(uHB, uHalfB, p), at(uHA, uHalfA, p), smoothstep(uHalfB * .9, uHalfB * .97, m));
        h += position.y;
        float r = length(p), a = r / ${RM.toFixed(1)}, s = sin(a * .5);
        vP = p;
        vW = vec3(p.x, h * cos(a) - ${(2 * RM).toFixed(1)} * s * s, p.y);
        if (r > 1.) vW.xz = p / r * (${RM.toFixed(1)} + h) * sin(a);
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D uA, uB, uC, uD;
      uniform float uHalfA, uHalfB, uTone, uFill;
      uniform vec3 uSun, uEarth;
      uniform vec4 uHoles[${HOLES}], uCut, uCutDir;
      uniform int uHoleN;
      varying vec2 vP;
      varying vec3 vW;
      ${NOISE}
      ${LOCAL}
      ${SUNLIT}
      vec4 shadeAt(sampler2D t, float half_) { return texture2D(t, vP / half_ * .5 + .5); }

      // Small craters as a slope, one octave of cells of size c, faded out before a crater falls under a few pixels.

      vec2 pits(vec2 p, float c, float share, float px, float seed) {
        float k = 1. - smoothstep(.05, .14, px / c);
        if (k <= 0.) return vec2(0.);
        vec2 g = p / c, i = floor(g), s = vec2(0.);
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 q = i + vec2(x, y);
          vec3 a = h3(q + seed);
          if (a.z > share) continue;
          float big = fract(a.z * 47.3), R = mix(.07, .42, big * big * big), worn = fract(a.x * 31.7);
          vec2 o = g - (q + .5 + (a.xy - .5) * .5);
          float r = length(o) / R;
          if (r > 1.7) continue;
          r += (vn(p / c * 9. + seed) - .5) * .22 * step(.2, r);
          float w = r < 1. ? .62 * r * r : -.35 * (1.7 - r) / .7;
          s += o / max(length(o), 1e-4) * w * mix(.12, 1., worn * worn);
        }
        return s * k;
      }
      void main() {
        if (abs(vP.x) < 7900. && abs(vP.y) < 7900.) {
          for (int i = 0; i < uHoleN; i++) {
            vec2 q = vP - uHoles[i].xy;
            if (uHoles[i].w > 0. ? abs(q.x) < uHoles[i].z && abs(q.y) < uHoles[i].w : dot(q, q) < uHoles[i].z * uHoles[i].z) discard;
          }
          if (uCut.w > 0.) {
            vec2 q = vP - uCut.xy;
            float l = length(q);
            if (l < uCut.z || l < uCutDir.w * uCut.w && dot(q, uCutDir.xy) > uCutDir.z * l) discard;
          }
        }
        float m = max(abs(vP.x), abs(vP.y)), px = max(length(dFdx(vP)), length(dFdy(vP)));
        vec4 s = shadeAt(uA, uHalfA);
        float texel = uHalfA / 1024.;
        if (m < uHalfB) { float k = smoothstep(uHalfB, uHalfB * .92, m); s = mix(s, shadeAt(uB, uHalfB), k); texel = mix(texel, uHalfB / 1024., k); }
        if (m < uHalfC) { float k = smoothstep(uHalfC, uHalfC * .92, m); s = mix(s, shadeAt(uC, uHalfC), k); texel = mix(texel, uHalfC / 1024., k); }
        if (m < uHalfD) { float k = smoothstep(uHalfD, uHalfD * .92, m); s = mix(s, shadeAt(uD, uHalfD), k); texel = mix(texel, uHalfD / 1024., k); }
        vec2 slope = (s.gb * 2. - 1.), add = vec2(0.);
        float c = texel * 5.;
        for (int i = 0; i < 5; i++) { if (c < 1.2) break; add += pits(vP, c, .55, px, float(i) * 19. + 7.) * .55; c *= .36; }

        // The square root in s.r spreads the dark steps, so it averages a little bright far off.

        vec3 sun = local(uSun, vP);
        float shadowed = step(.004, s.r), mu0 = s.r * s.r;
        vec3 n = normalize(vec3(-slope.x - add.x, 1., -slope.y - add.y));
        mu0 = shadowed * max(mu0 - dot(add, sun.xz), 0.);
        vec3 v = local(normalize(cameraPosition - vW), vP);
        float mu = max(dot(n, v), .04);
        if (m < 7800.) mu0 *= casters(vW);

        // The Moon's dust sends light back evenly at any angle, and brightest straight back to the sun.

        float g = dot(v, sun), ls = mu0 / (mu0 + mu) * 1.25 + mu0 * .55;
        ls *= 1. + .55 * exp(-acos(clamp(g, -1., 1.)) / .16);
        float tone = .8 + .28 * vn(vP / 5.2e4 + 5.) + .16 * (vn(vP / 3.1e3) - .5) + .1 * (vn(vP / 210.) - .5) + .1 * (h1(floor(vP * 3.)) - .5) * (1. - smoothstep(.05, .3, px));
        vec3 alb = mix(vec3(.205, .197, .188), vec3(.235, .222, .205), vn(vP / 1.4e4 + 60.)) * tone * uTone;
        vec3 col = alb * vec3(2.75, 2.58, 2.32) * ls;

        // Earth's blue light fills the shadows a little, and lit ground nearby warms them.

        col += alb * uFill * s.a * (vec3(.055, .085, .14) * max(dot(n, local(uEarth, vP)), 0.) * 1.9 + vec3(.03, .029, .03));
        if (m < ${POOL.toFixed(1)}) col += alb * texture2D(uPools, vP / ${(2 * POOL).toFixed(1)} + .5).rgb * 2.2;
        gl_FragColor = vec4(col, 1.);
      }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'land';
  mesh.frustumCulled = false;
  return mesh;
}
