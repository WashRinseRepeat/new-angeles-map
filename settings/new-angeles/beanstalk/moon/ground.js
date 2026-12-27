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
import { FIELDS, RELIEF, SITES, TRACK } from './layout.js';

export const RM = 1737400;
const D = Math.PI / 180;

// A direction from its azimuth (degrees clockwise from north) and its altitude.

export const bearing = (az, alt) => new THREE.Vector3(Math.sin(az * D) * Math.cos(alt * D), Math.sin(alt * D), -Math.cos(az * D) * Math.cos(alt * D));

// Sunrise, a little north of east. Earth hangs low in the north, half lit, so it stands in the home view. The real
// Earth stands about 65° high over this site.

export const SUN = bearing(82, 4.6), EARTH = bearing(7, 8.5);

// Lunar night: the key light is Earthlight from the drawn Earth's azimuth, higher than drawn. The sky's sun stands
// below the horizon opposite Earth, so the drawn Earth shows nearly full.

export const earthKey = alt => bearing(7, alt), NIGHT_SUN = bearing(187, -29.5);

// Half spans in meters. SPAN is the ground the explorer visits, outskirts included: the fine mesh and holes. The
// buildings' shadows reach CORE. Places beyond it cast none.

export const SPAN = 14000, CORE = 12500;

// The colony's sky draws Earth wider than true, so it holds its own over the mountains.

export const EARTH_WIDE = 2.4;

// The finest level has a quarter more texels a side than the rest, so a texel there is 11 m.

const LEVELS = [1.9e6, 3.2e5, 5.2e4, 1.44e4], FINE = 1.25;

// Craters placed by hand: x, z, radius, depth, share of the radius that is flat floor. The first two hold Starport
// Kaguya (Hypatia-C) and the Docklands. The Cinch fills a crater whose center lies on its site.

const filled = ([x, z]) => SITES.cinch && Math.hypot(x - SITES.cinch.x, z - SITES.cinch.z) < SITES.cinch.r;
export const CRATERS = [
  [SITES.kaguya.x, SITES.kaguya.z, 2000, 120, .72], [SITES.docklands.x, SITES.docklands.z, 1400, 160, .55],
  [-1000, 2750, 420, 120, .3], [-3350, 800, 300, 90, .3], [-3050, 4150, 180, 60, .2], [2150, -3350, 480, 140, .4],
  [8300, -5000, 600, 170, .4], [-8700, -5200, 900, 220, .45], [-2600, 7600, 650, 160, .35], [10300, -2500, 500, 140, .3], [-9700, 2600, 420, 110, .3],
  [-17e3, 14.5e3, 5200, 900, .5], [17e3, 13e3, 4200, 800, .4], [-23e3, -15e3, 7600, 1300, .5], [31e3, -24e3, 9000, 1400, .5],
  [-52e3, 47e3, 17e3, 2100, .6], [36e3, 78e3, 21e3, 2300, .6], [-110e3, 150e3, 34e3, 3000, .7], [60e3, 205e3, 26e3, 2600, .65],
  [-215e3, 260e3, 48e3, 3400, .7], [-60e3, 330e3, 30e3, 2700, .6],
  ...RELIEF.craters.map(c => [c.x, c.z, c.r, c.depth, .45]),
].filter(c => !filled(c));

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
  }

  // A massive crater at p from its center: wall terraces between a level floor and a wavy rim, an apron of ejecta rays that
  // ends at 1.5 radii, and a peak. x is the height, y how far it replaces the plain.

  vec2 basin(vec2 p, float R, float depth, float crest, float peak, float seed) {
    float l = length(p);
    if (l > R * 1.6) return vec2(0.);
    vec2 u = p / max(l, 1.);
    float wave = vn(u * 2.3 + seed) - .5, bite = vn(u * 7. + seed + 9.) - .5, r = l / (R * (1. + .09 * wave + .05 * bite));
    float rim = crest * (1. + .7 * wave + .6 * bite);
    if (r >= 1.) { float a = clamp((1.5 - r) / .5, 0., 1.); return vec2(rim * a * a * (1. + (1. - a) * (vn(u * 26. + seed) - .5)), 0.); }
    float k = clamp((r - .54) / .46, 0., 1.), t = k * 4. + (1.6 * (vn(u * 4. + seed + 3.) - .5) + 1.3 * (vn(p / (R * .17) + seed) - .5)) * smoothstep(0., .15, k) * smoothstep(1., .82, k);
    float step_ = (floor(t) + smoothstep(.2, 1., fract(t))) / 4.;
    float y = mix(-depth, rim, clamp(mix(k * k * (3. - 2. * k), step_, .24 * smoothstep(1., .8, k)), 0., 1.));
    vec2 w = p / (R * .24) + .5 * (vec2(vn(p / (R * .11) + seed), vn(p / (R * .11) + seed + 40.)) - .5);
    float c = max(0., 1. - length(w * vec2(.85, 1.15)));
    y += peak * c * (.55 + .45 * c) * (1.15 - .5 * abs(2. * vn(p / (R * .07) + seed) - 1.));
    y += depth * .05 * (vn(p / (R * .09) + seed + 21.) - .5) * (1. - k);
    return vec2(y, smoothstep(1., .85, r));
  }

  // A massif at p from its center with half widths w: a soft hill of a few worn summits. 0 to about 1.

  float massif(vec2 p, vec2 w, float worn, float seed) {
    vec2 q = p / w + .3 * (vec2(vn(p / 900. + seed), vn(p / 900. + seed + 40.)) - .5);
    p += 260. * (vec2(vn(p / 410. + seed + 5.), vn(p / 410. + seed + 55.)) - .5) * step(1.01, worn);
    float k = max(0., 1. - dot(q, q)), run = 1. - abs(2. * vn(p / max(length(p), 1.) * 3.6 + seed) - 1.), ridge = 1. - abs(2. * vn(p / 760. + seed + 11.) - 1.), fold = 1. - abs(2. * vn(p / 330. + seed + 23.) - 1.);
    return mix(k * k * (2. - k), k * k * k * (2.2 - 1.2 * k), min(worn - 1., 1.)) * (.66 + .4 * worn * (ridge - .5) + .2 + .3 * (fold - .5) * (1.1 - k) + .35 * (worn - 1.) * (run - .5) * (1. - k));
  }`;

// Ground the places claim, as x, z, radius: the sites (not the launch track) and Melange's north fields. The land
// flattens there. A site with pad: false follows the relief.

const PADS = Object.entries(SITES).filter(([k, s]) => k !== 'track' && s.pad !== false).map(([k, s]) => [s.x, s.z, k === 'melange' ? 3400 : s.r]);
const f1 = n => n.toFixed(1);

// Hills with a flat top: they fall away from the top to the plain, with ridges and gullies down the slope. A site on a
// crater's rim gets a level terrace that breaks off toward the crater.

const HILLS = RELIEF.hills.map(({ x, z, h, r, top, stretch }) => `{
      vec2 q = p - vec2(${f1(x)}, ${f1(z)});
      float l = length(q), R = ${f1(r)} * l / max(length(q / vec2(${f1(stretch)}, 1.)), 1.), k = clamp((l - ${f1(top)}) / max(R - ${f1(top)}, 1.), 0., 1.);
      if (k < 1.) {
        vec2 w = q / max(l, 1.) + (vn(q / ${f1(r * .3)} + 13.) - .5) * .5;
        float g = 1. - abs(2. * vn(w * 3.4 + 7.) - 1.), g2 = 1. - abs(2. * vn(w * 9. + q / ${f1(r * .5)} + 31.) - 1.);
        float s = 1. - smoothstep(0., 1., k), up = mix(s, pow(1. - k, 1.7), .55), cut_ = smoothstep(0., .25, k) * (1. - k);
        h = mix(h, 0., smoothstep(1., .75, k)) + ${f1(h)} * up * (1. + cut_ * (1.1 * (g - .55) + .45 * (g2 - .55)));
      }
    }`).join('\n    ');
const BASINS = RELIEF.basins.map(({ x, z, r, depth, rim, peak }, i) => `b = basin(p - vec2(${f1(x)}, ${f1(z)}), ${f1(r)}, ${f1(depth)}, ${f1(rim)}, ${f1(peak)}, ${f1(i * 17 + 5)}); h = mix(h, h * .12, b.y) + b.x * (1. - pad);`).join('\n    ');
const MASSIFS = RELIEF.massifs.map(({ x, z, h, rx, rz, worn = 1 }, i) => `m = massif(p - vec2(${f1(x)}, ${f1(z)}), vec2(${f1(rx)}, ${f1(rz)}), ${f1(worn)}, ${f1(i * 29 + 3)}) * (1. - pad); h = h * (1. - .95 * smoothstep(0., .2, m)) + ${f1(h)} * m;`).join('\n    ');
const BOUNCE = RELIEF.basins.map(({ x, z, r }) => `pit = max(pit, smoothstep(${f1(r)}, ${f1(r * .8)}, length(vP - vec2(${f1(x)}, ${f1(z)}))));`).join('\n          ');
const TERRACES = RELIEF.craters.flatMap(c => Object.values(SITES).filter(s => s.district === 'outskirts' && Math.hypot(s.x - c.x, s.z - c.z) < c.r + s.r)
  .map(s => `h = mix(h, ${f1(c.depth * .18)}, smoothstep(${f1(s.r * 1.6)}, ${f1(s.r * .8)}, length(p - vec2(${f1(s.x)}, ${f1(s.z)}))));`)).join('\n    ');
const TL = Math.hypot(TRACK.to[0] - TRACK.from[0], TRACK.to[1] - TRACK.from[1]);

// The land's height. fine is the baked texel's size in meters, and features under about four texels stay out. calm
// keeps the plain round the colony level, so its districts stand on even ground. A mountain wall runs along the
// north under Earth.

const HEIGHT = `
  uniform vec4 uCraters[${CRATERS.length}];
  uniform float uFlat[${CRATERS.length}];
  float height(vec2 p, float fine) {
    float d = length(p), calm = smoothstep(1.7e4, 2.5e4, d), wide = smoothstep(4e4, 2.2e5, d), h = 0.;
    h += (vn(p / 9e4 + 3.) - .5) * 1800. * wide + (vn(p / 2.6e4 + 9.) - .5) * 420. * calm;
    h += (vn(p / 7e3) - .5) * mix(26., 130., calm) + (vn(p / 2.1e3) - .5) * mix(9., 40., calm);
    float n = -p.y, wall = smoothstep(1.75e4, 2.8e4, n + 3e3 * (vn(p / 9e3 + 40.) - .5)) * (1. - smoothstep(4.4e4, 6.5e4, n)) * (1. - smoothstep(4.5e4, 9e4, abs(p.x + 6e3)));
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
    float pad = 0.;
    ${PADS.map(([x, z, r]) => `pad = max(pad, smoothstep(${f1(r * 1.3)}, ${f1(r * .85)}, length(p - vec2(${f1(x)}, ${f1(z)}))));`).join('\n    ')}
    h *= 1. - .8 * pad;
    vec2 b; float m;
    ${BASINS}
    ${MASSIFS}
    ${HILLS}
    for (int i = 0; i < ${CRATERS.length}; i++) {
      vec4 c = uCraters[i];
      float r = length(p - c.xy) / c.z;
      if (r > 2.4 || c.z < fine * 3.) continue;
      if (r < 1.) h *= 1. - .85 * smoothstep(1., .6, r);
      h += bowl(r + .035 * (vn(p / c.z * 5.) - .5) * smoothstep(.4, .9, r), c.w, uFlat[i]);
    }
    ${TERRACES}
    vec2 t = p - vec2(${f1(TRACK.from[0])}, ${f1(TRACK.from[1])}), along = vec2(${((TRACK.to[0] - TRACK.from[0]) / TL).toFixed(5)}, ${((TRACK.to[1] - TRACK.from[1]) / TL).toFixed(5)});
    float s = dot(t, along), off = abs(dot(t, vec2(-along.y, along.x)));
    float bed = (1. - smoothstep(30., 110., off)) * smoothstep(-400., -150., s) * (1. - smoothstep(${f1(TL + 150)}, ${f1(TL + 400)}, s));
    h = mix(h, clamp(h, -2., 3.), bed);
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

// Many phone GPUs cannot filter 32-bit float textures and read them as 0. The bake keeps its heights in 32-bit floats
// and filters them itself (lin). The land and the buildings read a 16-bit copy, which every GPU filters.

const LIN = `
  vec2 lin(highp sampler2D t, vec2 uv) {
    ivec2 n = textureSize(t, 0), m = n - 1, a = ivec2(floor(uv * vec2(n) - .5));
    vec2 w = fract(uv * vec2(n) - .5);
    vec2 p = texelFetch(t, clamp(a, ivec2(0), m), 0).rg, q = texelFetch(t, clamp(a + ivec2(1, 0), ivec2(0), m), 0).rg;
    vec2 r = texelFetch(t, clamp(a + ivec2(0, 1), ivec2(0), m), 0).rg, s = texelFetch(t, clamp(a + 1, ivec2(0), m), 0).rg;
    return mix(mix(p, q, w.x), mix(r, s, w.x), w.y);
  }`;

// Bakes the levels. wait() returns a promise for the next idle moment, and the bake rests between levels. It resolves
// once at(x, z), the ground's height, is read back from the two finest levels. The textures fill after that, until done.
//
// One full pass at 2048² keeps a phone's graphics card busy for up to 200 ms, so the map's frames would wait. The bake
// sends one piece a frame, a band of rows for the heavy passes, so each frame carries a few milliseconds of it.

export async function bake(renderer, { size = 2048, key = SUN, back: readBack = true, wait = async () => {} } = {}) {
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  scene.add(quad);
  const gl = renderer.getContext(), draw = (mat, target) => { const was = renderer.getRenderTarget(); quad.material = mat; renderer.setRenderTarget(target); renderer.render(scene, cam); renderer.setRenderTarget(was); };

  // frame() resolves after the map's next frame, or after 100 ms in a hidden tab. settle() waits for the card to finish
  // all it was sent. Firefox answers a fence through its graphics process, so it is asked once a frame.

  const frame = () => new Promise(done => {
    const late = setTimeout(done, 100);
    requestAnimationFrame(() => { clearTimeout(late); const c = new MessageChannel(); c.port1.onmessage = () => done(); c.port2.postMessage(0); });
  });
  const settle = async () => {
    const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    do await frame(); while (gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED);
    gl.deleteSync(f);
  };
  const run = async (mat, target, bands = 1) => {
    const n = target.height, rows = Math.ceil(n / bands);
    for (let y = 0; y < n; y += rows) {
      target.scissor.set(0, y, target.width, Math.min(rows, n - y));
      target.scissorTest = bands > 1;
      draw(mat, target);
      await frame();
    }
    target.scissorTest = false;
  };
  const heights = n => new THREE.WebGLRenderTarget(n, n, { type: THREE.FloatType, format: THREE.RGFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  const shown = n => new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, format: THREE.RGFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  const mC = new THREE.ShaderMaterial({
    uniforms: { uT: { value: null } },
    vertexShader: QUAD,
    fragmentShader: 'uniform highp sampler2D uT; void main() { gl_FragColor = vec4(texelFetch(uT, ivec2(gl_FragCoord.xy), 0).rg, 0., 1.); }',
  });

  const mH = new THREE.ShaderMaterial({
    uniforms: { uHalf: { value: 1 }, uN: { value: size }, uCraters: { value: CRATERS.map(([x, z, r, d]) => new THREE.Vector4(x, z, r, d)) }, uFlat: { value: CRATERS.map(c => c[4]) } },
    vertexShader: QUAD,
    fragmentShader: `varying vec2 vUv; uniform float uHalf, uN; ${NOISE} ${HEIGHT}
      void main() { float h = height((vUv * 2. - 1.) * uHalf, 2. * uHalf / uN); gl_FragColor = vec4(h, h, 0., 1.); }`,
  });

  // Each pass doubles the reach of the shadows: S(p) = max(S(p), S(p + step) - what the sunbeam drops over step).
  // A step past the level's edge reads the level round it. The land's curve lowers far ground.

  const mS = new THREE.ShaderMaterial({
    uniforms: { uT: { value: null }, uUp: { value: null }, uHalf: { value: 1 }, uRatio: { value: 0 }, uStep: { value: 0 }, uSun: { value: key } },
    vertexShader: QUAD,
    fragmentShader: `varying vec2 vUv; uniform highp sampler2D uT, uUp; uniform float uHalf, uRatio, uStep; uniform vec3 uSun; ${LOCAL} ${LIN}
      void main() {
        vec3 l = local(uSun, (vUv * 2. - 1.) * uHalf);
        float flat_ = max(length(l.xz), 1e-3), tan_ = l.y / flat_;
        vec2 a = texture2D(uT, vUv).rg, q = vUv + l.xz / flat_ * uStep / (2. * uHalf);
        bool inside = all(greaterThan(q, vec2(0.))) && all(lessThan(q, vec2(1.)));
        float far = inside ? lin(uT, q).g : uRatio > 0. ? lin(uUp, (q - .5) * uRatio + .5).g : -1e6;
        gl_FragColor = vec4(a.r, max(a.g, far - uStep * tan_ - uStep * uStep / ${(2 * RM).toFixed(1)}), 0., 1.);
      }`,
  });

  // The shade map: the sun's height over the slope (square root, for fine steps in the dark), the slope east and
  // south, and how much sky the ground sees. Earthlight stands high and flattens the land, so it falls on slopes drawn
  // steeper than they are, and uWrap lets it reach round them, so no slope goes black. Level ground keeps its light. A
  // shadow's edge blurs over about a texel, wider than the sun's disk makes it, so the texels do not show as teeth.

  const mN = new THREE.ShaderMaterial({
    uniforms: { uT: { value: null }, uHalf: { value: 1 }, uN: { value: size }, uSun: { value: key }, uSteep: { value: key.y > .2 ? 1.7 : 1 }, uWrap: { value: key.y > .2 ? .4 : 0 } },
    vertexShader: QUAD,
    fragmentShader: `varying vec2 vUv; uniform highp sampler2D uT; uniform float uHalf, uN, uSteep, uWrap; uniform vec3 uSun; ${LOCAL} ${LIN}
      float H(vec2 o) { return lin(uT, vUv + o / uN).r; }
      void main() {
        float t = 2. * uHalf / uN, h = H(vec2(0.));
        vec2 g = vec2(H(vec2(1, 0)) - H(vec2(-1, 0)), H(vec2(0, 1)) - H(vec2(0, -1))) / (2. * t);
        float ao = 0.;
        for (int i = 0; i < 12; i++) { float a = float(i) * .5236, r = mod(float(i), 3.) * 5. + 3.; ao += clamp((H(r * vec2(cos(a), sin(a))) - h) / (r * t), 0., 1.); }
        vec3 n = normalize(vec3(-g.x, 1. / uSteep, -g.y));
        float lit = 0.;
        for (int i = 0; i < 9; i++) {
          float a = float(i) * .7854;
          vec2 hs = lin(uT, vUv + (i < 8 ? 1.2 * vec2(cos(a), sin(a)) : vec2(0.)) / uN);
          lit += (1. - smoothstep(.02, .02 + .24 * t, hs.g - hs.r)) / 9.;
        }
        vec3 sun = local(uSun, (vUv * 2. - 1.) * uHalf);
        float mu = max(dot(n, sun) + uWrap, uWrap * .45) * sun.y / (sun.y + uWrap);
        if (uWrap == 0.) mu = max(dot(n, sun), 0.);
        gl_FragColor = vec4(sqrt(mu) * lit, clamp(g * .5 + .5, 0., 1.), 1. - clamp(ao / 6., 0., .8));
      }`,
  });

  // The two finest levels come back to the page, so buildings can stand on the ground. The pixels go to a buffer on the
  // card and come back once the card is done, so the page never waits on the frames queued before them.

  const read = async (t, half, n) => {
    const was = renderer.getRenderTarget(), buf = gl.createBuffer();
    renderer.setRenderTarget(t);
    const rg = gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_FORMAT) === gl.RG && gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE) === gl.FLOAT, wide = rg ? 2 : 4;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, n * n * wide * 4, gl.STREAM_READ);
    gl.readPixels(0, 0, n, n, rg ? gl.RG : gl.RGBA, gl.FLOAT, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    renderer.setRenderTarget(was);
    await settle();
    const px = new Float32Array(n * n * wide), h = new Float32Array(n * n);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    gl.deleteBuffer(buf);
    await wait();
    for (let k = 0; k < h.length; k++) h[k] = px[k * wide];
    return { half, n, h };
  };
  const levels = LEVELS.map((half, i) => {
    const n = i === LEVELS.length - 1 ? Math.round(size * FINE) : size;
    const shade = new THREE.WebGLRenderTarget(n, n, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    shade.texture.anisotropy = 8;
    return { half, n, height: shown(n), shade };
  });
  const back = [], raw = [];
  const raise = async i => {
    const { n, half } = levels[i], t = heights(n);
    mH.uniforms.uN.value = n;
    mH.uniforms.uHalf.value = half;
    await run(mH, t, 16);
    return t;
  };

  // The two finest heights bake and come back first. The shadow passes keep them as they are, and need their targets.

  if (readBack) for (const i of [3, 2]) {
    await wait();
    raw[i] = await raise(i);
    back.push(await read(raw[i], levels[i].half, levels[i].n));
  }

  async function finish() {
    let up = null;
    for (const [i, { half, n, height, shade }] of levels.entries()) {
      await wait();
      let a = raw[i] ?? await raise(i), b = heights(n);
      mN.uniforms.uN.value = n;
      const S = mS.uniforms;
      S.uHalf.value = half; S.uUp.value = up?.texture ?? null; S.uRatio.value = up ? half / LEVELS[i - 1] : 0;
      for (let step = 2 * half / n, k = 0; step < half * 1.2 && k < 14; step *= 2, k++) {
        S.uT.value = a.texture; S.uStep.value = step;
        await run(mS, b);
        [a, b] = [b, a];
      }
      b.dispose();
      await wait();
      mN.uniforms.uT.value = a.texture; mN.uniforms.uHalf.value = half;
      await run(mN, shade, 4);
      mC.uniforms.uT.value = a.texture;
      await run(mC, height, 2);
      up?.dispose();
      up = a;
    }
    up.dispose();
    for (const m of [mH, mS, mN, mC]) m.dispose();
    quad.geometry.dispose();
  }

  function at(x, z) {
    const l = back.find(b => Math.abs(x) < b.half * .98 && Math.abs(z) < b.half * .98);
    if (!l) return 0;
    const n = l.n, u = (x / l.half * .5 + .5) * n - .5, v = (z / l.half * .5 + .5) * n - .5, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j;
    const H = (a, b) => l.h[Math.min(n - 1, Math.max(0, b)) * n + Math.min(n - 1, Math.max(0, a))];
    return (H(i, j) * (1 - f) + H(i + 1, j) * f) * (1 - g) + (H(i, j + 1) * (1 - f) + H(i + 1, j + 1) * f) * g - (x * x + z * z) / (2 * RM);
  }
  const dispose = () => { for (const l of levels) { l.height.dispose(); l.shade.dispose(); } }, done = finish();
  done.catch(() => {});
  return { levels, at, size, dispose, done };
}


// ---------- light shared by the land and the buildings ----------

// The buildings' shadow on everything, drawn once from the key light. Call render() after the colony or aim() changes.
// The frustum holds the ground out to half and buildings up to 600 m tall.

export function shadowMap({ half = CORE, size = 4096, key = SUN } = {}) {
  const target = new THREE.WebGLRenderTarget(size, size, { format: THREE.RedFormat, depthTexture: new THREE.DepthTexture(size, size, THREE.UnsignedIntType) });
  target.depthTexture.compareFunction = THREE.LessEqualCompare;
  target.depthTexture.minFilter = target.depthTexture.magFilter = THREE.LinearFilter;
  const cam = new THREE.OrthographicCamera(-half, half, 1, -1, 0, half * 5), matrix = new THREE.Matrix4();
  const depth = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  function aim(dir) {
    const s = Math.max(dir.y, .02), c = Math.sqrt(1 - s * s);
    cam.top = half * s + 600 * c + 150; cam.bottom = -half * s - 150;
    cam.position.copy(dir).multiplyScalar(half * 2.5);
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    matrix.makeTranslation(.5, .5, .5).scale(new THREE.Vector3(.5, .5, .5)).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  }
  aim(key);
  return {
    texture: target.depthTexture, matrix, half, aim,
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

// Uniforms and code for sunlit(p, n): the share of key light at world point p, from the land's shadow height and the
// buildings' shadow map. pools is the light the lamps throw on the ground (colony.js), over ±POOL meters. poolLight(p)
// reads it at a ground point (x, z). At night it holds the brightest pools down, so dust under a lamp stays warm gray.
//
// uSun is the key light's direction: the sun, or Earthlight in lunar night. SUNLIT declares these floats for every
// material that includes it, so a shader uses them without declaring them again:
//   uNight  0 in sunlight, 1 in lunar night
//   uWin    window brightness, 1 is the kit's own
//   uGlass  glow of transplas glass, 1 is the kit's own
//   uPoolK  strength of the lamp pools, already in poolLight()
// The land alone reads uKeyCol (the key's color on the dust), uFillCol (Earth's fill), uFillAmb (flat fill) and
// uBounce (light the sunlit west wall of a massive crater throws on its floor).

export const POOL = 14000;
export function lightUniforms(land, shadow, pools = null) {
  const [, , c, d] = land.levels;
  return {
    uHC: { value: c.height.texture }, uHD: { value: d.height.texture }, uHalfC: { value: c.half }, uHalfD: { value: d.half },
    uSM: { value: shadow.texture }, uSMat: { value: shadow.matrix }, uSun: { value: SUN.clone() }, uEarth: { value: EARTH }, uPools: { value: pools }, uTime: { value: 0 },
    uNight: { value: 0 }, uWin: { value: 1 }, uGlass: { value: 1 }, uPoolK: { value: 1 },
    uKeyCol: { value: new THREE.Vector3(2.75, 2.58, 2.32) }, uFillCol: { value: new THREE.Vector3(.1045, .1615, .266) }, uFillAmb: { value: new THREE.Vector3(.03, .029, .03) },
    uBounce: { value: new THREE.Vector3() },
  };
}
export const SUNLIT = `
  uniform sampler2D uHC, uHD, uPools;
  uniform highp sampler2DShadow uSM;
  uniform mat4 uSMat;
  uniform float uHalfC, uHalfD, uNight, uWin, uGlass, uPoolK;
  float casters(vec3 p) {
    vec3 q = (uSMat * vec4(p, 1.)).xyz;
    if (any(lessThan(q, vec3(0.))) || any(greaterThan(q, vec3(1.)))) return 1.;
    float s = 0.;
    for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) s += texture(uSM, vec3(q.xy + (vec2(x, y) - .5) * 1.4 / 4096., q.z - .00012));

    // The map's sides fade out, so no shadow breaks off along a line.

    return mix(s * .25, 1., smoothstep(.485, .5, abs(q.x - .5)));
  }
  vec3 poolLight(vec2 p) {
    vec2 a = abs(p);
    vec3 l = texture2D(uPools, p / ${(2 * POOL).toFixed(1)} + .5).rgb * uPoolK * step(max(a.x, a.y), ${POOL.toFixed(1)});
    return l / (1. + uNight * 1.5 * max(l.r, max(l.g, l.b)));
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

// holes are gaps for pits and trenches, as [x, z, radius] or [x, z, half width, half depth, yaw]. cut is one round shaft with
// a wedge beside it that opens for a view below ground: a is x, z, the shaft's radius and how far it is open (0 to 1),
// b the wedge's direction (x, z), the cosine of half its angle and its length.

const HOLES = 48;
export const cutaway = () => ({ a: new THREE.Vector4(0, 0, 0, 0), b: new THREE.Vector4(0, 1, 1, 0) });

// The mesh: a fine grid over the core (IN), a band of cells twice as wide out to SPAN, then rings. meshHeight
// gives the ground's height as the mesh draws it between its points.

// The dust's slow changes of tone, over 52, 3.1 and 14 km. The mesh inside SPAN is fine enough to carry them from its
// points; the rings work them out per pixel.

const TONES = `
  ${NOISE}
  #ifndef RINGS
    varying vec3 vT;
  #endif
  vec3 tones(vec2 p) { return vec3(vn(p / 5.2e4 + 5.), vn(p / 3.1e3), vn(p / 1.4e4 + 60.)); }`;

// Small craters as a slope, one octave of cells of size c, faded out before a crater falls under a few pixels. Inside
// SPAN the finest uPitBake octaves can come from a tile (pitTile) instead, which costs less but repeats every PIT_CELLS cells.

const PIT_CELLS = 24, PITS = `
  float pitFade(float px, float c) { return 1. - smoothstep(.05, .14, px / c); }
  vec2 pitSlope(vec2 g, float share, float seed, float wrap) {

    // A crater's center stays within .25 of its cell's center and its apron within .714, so only the two nearest cells
    // on each axis can touch a point.

    vec2 i = floor(g + .5) - 1., s = vec2(0.);
    for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) {
      vec2 q = i + vec2(x, y), o = g - (q + .5);
      if (wrap > 0.) { q = mod(q, wrap); }
      vec3 a = h3(q + seed);
      if (a.z > share) continue;
      float big = fract(a.z * 47.3), R = mix(.07, .42, big * big * big), worn = fract(a.x * 31.7);
      o -= (a.xy - .5) * .5;
      float r = length(o) / R;
      if (r > 1.7) continue;
      r += (vn((wrap > 0. ? o + q : g) * 9. + seed) - .5) * .22 * step(.2, r);
      float w = r < 1. ? .62 * r * r : -.35 * (1.7 - r) / .7;
      s += o / max(length(o), 1e-4) * w * mix(.12, 1., worn * worn);
    }
    return s;
  }
  vec2 pits(vec2 p, float c, float share, float px, float seed) {
    float k = pitFade(px, c);
    return k > 0. ? pitSlope(p / c, share, seed, 0.) * k : vec2(0.);
  }`;

// The tile: PIT_CELLS cells a side of pitSlope, as a slope east and south.

export function pitTile(renderer, size = 2048) {
  const rt = new THREE.WebGLRenderTarget(size, size, { format: THREE.RGFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 });
  const mat = new THREE.ShaderMaterial({ vertexShader: QUAD, fragmentShader: `varying vec2 vUv; ${NOISE} ${PITS} void main() { gl_FragColor = vec4(pitSlope(vUv * ${f1(PIT_CELLS)}, .55, 7., ${f1(PIT_CELLS)}) * .5 + .5, 0., 1.); }` });
  const scene = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat), was = renderer.getRenderTarget();
  quad.frustumCulled = false;
  scene.add(quad);
  renderer.setRenderTarget(rt);
  renderer.render(scene, new THREE.OrthographicCamera());
  renderer.setRenderTarget(was);
  mat.dispose(); quad.geometry.dispose();
  return rt.texture;
}

const IN = 8000, cells = detail => Math.round(400 * detail);
export function meshHeight(at, detail = 1) {
  const n = cells(detail), g = 2 * IN / n, G = 2 * g;
  const tri = (x, z, o, w) => {
    const H = (i, j) => at(i * w - o, j * w - o);
    const u = (x + o) / w, v = (z + o) / w, i = Math.floor(u), j = Math.floor(v), f = u - i, k = v - j, b = H(i + 1, j), c = H(i, j + 1);
    if (f + k <= 1) { const a = H(i, j); return a + f * (b - a) + k * (c - a); }
    const d = H(i + 1, j + 1);
    return d + (1 - f) * (c - d) + (1 - k) * (b - d);
  };
  return (x, z) => {
    const m = Math.max(Math.abs(x), Math.abs(z));
    return m < IN ? tri(x, z, IN, g) : m < SPAN ? tri(x, z, SPAN, G) : at(x, z);
  };
}
export async function land(baked, light, { detail = 1, holes = [], cut = cutaway(), rest = () => {} } = {}) {
  const n = cells(detail), N = Math.round(SPAN / IN * n / 2), side = N / 2, ring = side * 4, grow = 1 + .034 / detail, spans = [];
  for (let s = SPAN; ; s = Math.min(s * grow, 1.7e6)) { spans.push(s); if (s >= 1.7e6) break; }
  const rings = spans.length - 1, count = (n + 1) ** 2 + (N + 1) ** 2 + spans.length * ring;
  const pos = new Float32Array(count * 3), idx = new Uint32Array((n * n + N * N + rings * ring) * 6), of = new Uint8Array(idx.length / 3);
  let v = 0, e = 0;

  // The triangles draw in four parts, so each pixel pays only for what its ground holds: plain ground, Melange's
  // fields, the ground round a hole or the cutaway, and the rings beyond SPAN. of holds each triangle's part.

  if (holes.length > HOLES) console.warn(`The Moon's ground has room for ${HOLES} holes, but the places ask for ${holes.length}. The last ones stay covered. Raise HOLES in ground.js.`);
  const boxes = [...holes.slice(0, HOLES).map(([x, z, a, b, turn = 0]) => { const c = Math.abs(Math.cos(turn)), s = Math.abs(Math.sin(turn)); return b ? [x, z, a * c + b * s, a * s + b * c] : [x, z, a, a]; }), ...(cut.b.w ? [[cut.a.x, cut.a.y, cut.b.w, cut.b.w]] : [])];
  const fans = [...new Map(FIELDS.map(f => [`${f.x} ${f.z}`, [f.x, f.z, f.r1 + 60]])).values()];
  const partOf = (x0, x1, z0, z1) => {
    const near = (x, z) => Math.hypot(Math.max(x0 - x, x - x1, 0), Math.max(z0 - z, z - z1, 0));
    return boxes.some(([x, z, w, d]) => x1 > x - w && x0 < x + w && z1 > z - d && z0 < z + d) ? 2 : fans.some(([x, z, r]) => near(x, z) < r) ? 1 : 0;
  };

  // An even grid of N cells a side over ±half, without the cells inside ±gap. Its rim drops every other point, so it
  // meets the coarser ground outside with no crack. Only the cells near a box or a fan test their triangles.

  const grid = async (N, half, gap = 0) => {
    const base = v / 3, w = 2 * half / N, line = Float64Array.from({ length: N + 1 }, (_, i) => (i / N * 2 - 1) * half), near = new Uint8Array(N * N);
    const cell = x => THREE.MathUtils.clamp(Math.floor((x + half) / w), 0, N - 1);
    for (const [x, z, a, b = a] of [...boxes, ...fans]) for (let j = cell(z - b - 2 * w); j <= cell(z + b + 2 * w); j++) near.fill(1, j * N + cell(x - a - 2 * w), j * N + cell(x + a + 2 * w) + 1);
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++, v += 3) { pos[v] = line[i]; pos[v + 2] = line[j]; }
    const tri = (ai, aj, bi, bj, ci, cj, close) => {
      if (close) of[e / 3] = partOf(line[Math.min(ai, bi, ci)], line[Math.max(ai, bi, ci)], line[Math.min(aj, bj, cj)], line[Math.max(aj, bj, cj)]);
      idx[e++] = base + aj * (N + 1) + ai; idx[e++] = base + bj * (N + 1) + bi; idx[e++] = base + cj * (N + 1) + ci;
    };
    for (let j = 0; j < N; j++) {
      if (j % 16 === 0) await rest();
      for (let i = 0; i < N; i++) {
        if (Math.max(Math.abs((i + .5) * w - half), Math.abs((j + .5) * w - half)) < gap) continue;
        const I = i + 1, J = j + 1, close = near[j * N + i];
        const west = i === 0 ? j - j % 2 : j, west1 = i === 0 ? J - J % 2 : J, east = I === N ? j - j % 2 : j, east1 = I === N ? J - J % 2 : J;
        const north = j === 0 ? i - i % 2 : i, north1 = j === 0 ? I - I % 2 : I, south = J === N ? i - i % 2 : i, south1 = J === N ? I - I % 2 : I;

        // Corners a and b lie north, c and d south. A corner that falls on its neighbor leaves no triangle.

        const ab = north === north1 && west === east, ac = north === south && west === west1, db = south1 === north1 && east1 === east, dc = south1 === south && east1 === west1;
        if (!ab && !ac) tri(north, west, south, west1, north1, east, close);
        if (!db && !dc) tri(north1, east, south, west1, south1, east1, close);
      }
    }
  };
  await grid(n, IN);
  await grid(N, SPAN, IN);
  await rest();
  const inner = e, base = v / 3, rim = Array.from({ length: ring }, (_, k) => { const f = Math.floor(k / side), u = (k % side) / side * 2 - 1; return [[u, -1], [1, u], [-u, 1], [-1, -u]][f]; });
  for (const s of spans) for (const [x, z] of rim) { pos[v] = x * s; pos[v + 2] = z * s; v += 3; }
  for (let r = 0; r < rings; r++) for (let k = 0; k < ring; k++) {
    const a = base + r * ring + k, b = base + r * ring + (k + 1) % ring, c = a + ring, d = b + ring;
    idx[e++] = a; idx[e++] = b; idx[e++] = c; idx[e++] = b; idx[e++] = d; idx[e++] = c;
  }
  await rest();
  of.fill(3, inner / 3, e / 3);

  // The index goes part by part, each in the grid's own order.

  const g = new THREE.BufferGeometry(), order = new Uint32Array(e), sizes = [0, 0, 0, 0], at = [];
  for (let t = 0; t < e / 3; t++) sizes[of[t]] += 3;
  sizes.reduce((from, size, i) => { at[i] = from; if (size) g.addGroup(from, size, i); return from + size; }, 0);
  for (let t = 0; t < e; t += 3) { const k = of[t / 3], o = at[k]; order[o] = idx[t]; order[o + 1] = idx[t + 1]; order[o + 2] = idx[t + 2]; at[k] = o + 3; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(order, 1));

  const [A, B, C, E] = baked.levels, D2 = Math.PI / 180;
  const uniforms = {
    ...light,
    uHA: { value: A.height.texture }, uHB: { value: B.height.texture }, uHalfA: { value: A.half }, uHalfB: { value: B.half },
    uA: { value: A.shade.texture }, uB: { value: B.shade.texture }, uC: { value: C.shade.texture }, uD: { value: E.shade.texture },
    uTone: { value: 1 }, uFill: { value: 1 }, uPitBake: { value: 0 }, uPitTile: { value: null },
    uField: { value: FIELDS.map(f => new THREE.Vector4(f.x, f.z, f.r0, f.r1)) }, uFieldA: { value: FIELDS.map(f => new THREE.Vector2(f.a0 * D2, f.a1 * D2)) },
    uHoles: { value: Array.from({ length: HOLES }, (_, i) => new THREE.Vector4(...(holes[i] ?? [0, 0, -1, 0]))) }, uHoleN: { value: Math.min(HOLES, holes.length) },
    uHoleTurn: { value: Array.from({ length: HOLES }, (_, i) => new THREE.Vector2(Math.cos(holes[i]?.[4] ?? 0), Math.sin(holes[i]?.[4] ?? 0))) },
    uCut: { value: cut.a }, uCutDir: { value: cut.b },
  };
  const make = defines => new THREE.ShaderMaterial({
    uniforms, defines,
    vertexShader: `
      uniform sampler2D uHA, uHB, uHC, uHD;
      uniform float uHalfA, uHalfB, uHalfC, uHalfD;
      varying vec2 vP;
      varying vec3 vW;
      ${TONES}
      float at(sampler2D t, float half_, vec2 p) { return texture2D(t, p / half_ * .5 + .5).r; }
      void main() {
        vec2 p = position.xz;
        float m = max(abs(p.x), abs(p.y));
        float h = m < uHalfC * .9 ? mix(at(uHD, uHalfD, p), at(uHC, uHalfC, p), smoothstep(uHalfD * .94, uHalfD * .98, m))
          : m < uHalfB * .9 ? mix(at(uHC, uHalfC, p), at(uHB, uHalfB, p), smoothstep(uHalfC * .9, uHalfC * .97, m))
          : mix(at(uHB, uHalfB, p), at(uHA, uHalfA, p), smoothstep(uHalfB * .9, uHalfB * .97, m));
        h += position.y;
        float r = length(p), a = r / ${RM.toFixed(1)}, s = sin(a * .5);
        vP = p;
        #ifndef RINGS
          vT = tones(p);
        #endif
        vW = vec3(p.x, h * cos(a) - ${(2 * RM).toFixed(1)} * s * s, p.y);
        if (r > 1.) vW.xz = p / r * (${RM.toFixed(1)} + h) * sin(a);
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D uA, uB, uC, uD;
      uniform float uHalfA, uHalfB, uTone, uFill;
      uniform vec3 uSun, uEarth, uKeyCol, uFillCol, uFillAmb, uBounce;
      uniform vec4 uHoles[${HOLES}], uCut, uCutDir, uField[${FIELDS.length}];
      uniform vec2 uFieldA[${FIELDS.length}];
      uniform vec2 uHoleTurn[${HOLES}];
      uniform int uHoleN, uPitBake;
      uniform sampler2D uPitTile;
      varying vec2 vP;
      varying vec3 vW;
      ${TONES}
      ${LOCAL}
      ${SUNLIT}
      vec4 shadeAt(sampler2D t, float half_) { return texture2D(t, vP / half_ * .5 + .5); }

      ${PITS}

      // Melange's fields: x is the share inside a field, y a berm of pushed dust round its edge, z the tone of the
      // harvesters' concentric strokes. Edges stay one pixel crisp.

      vec3 fields(vec2 p, float px) {
        vec3 o = vec3(0., 0., 1.);
        for (int i = 0; i < ${FIELDS.length}; i++) {
          vec4 f = uField[i];
          vec2 q = p - f.xy;
          float r = length(q);
          if (r < f.z - 60. || r > f.w + 60.) continue;
          float span = uFieldA[i].y - uFieldA[i].x, a = mod(atan(q.x, -q.y) - uFieldA[i].x, 6.2831853);
          float side = a < span ? min(a, span - a) * r : -min(a - span, 6.2831853 - a) * r;
          float sd = min(min(r - f.z, f.w - r), side), k = smoothstep(-px, px, sd);
          o.y = max(o.y, (1. - smoothstep(4., 22. + 2. * px, abs(sd + 12.))) * (1. - k));
          if (k > o.x) {
            float pass = h1(vec2(floor(r / 17.), float(i))), groove = .5 + .5 * sin(r * 2.0944);
            o.x = k;
            o.z = mix(1., .78 + .4 * pass, 1. - smoothstep(6., 30., px)) * mix(1., .82 + .3 * groove, 1. - smoothstep(.8, 2.6, px));
          }
        }
        return o;
      }
      void main() {
        #ifdef HOLED
          for (int i = 0; i < uHoleN; i++) {
            vec2 q = vP - uHoles[i].xy, w = uHoleTurn[i];
            q = vec2(dot(q, w), dot(q, vec2(-w.y, w.x)));
            if (uHoles[i].w > 0. ? abs(q.x) < uHoles[i].z && abs(q.y) < uHoles[i].w : dot(q, q) < uHoles[i].z * uHoles[i].z) discard;
          }
          if (uCut.w > 0.) {
            vec2 q = vP - uCut.xy;
            float l = length(q);
            if (l < uCut.z || l < uCutDir.w * uCut.w && dot(q, uCutDir.xy) > uCutDir.z * l) discard;
          }
        #endif
        vec2 dx = dFdx(vP), dy = dFdy(vP);
        float m = max(abs(vP.x), abs(vP.y)), px = max(length(dx), length(dy));
        #ifdef RINGS
          vec4 s = shadeAt(uA, uHalfA);
          float texel = uHalfA / 1024.;
          if (m < uHalfB) { float k = smoothstep(uHalfB, uHalfB * .92, m); s = mix(s, shadeAt(uB, uHalfB), k); texel = mix(texel, uHalfB / 1024., k); }
          if (m < uHalfC) { float k = smoothstep(uHalfC, uHalfC * .92, m); s = mix(s, shadeAt(uC, uHalfC), k); texel = mix(texel, uHalfC / 1024., k); }
          if (m < uHalfD) { float k = smoothstep(uHalfD, uHalfD * .92, m); s = mix(s, shadeAt(uD, uHalfD), k); texel = mix(texel, uHalfD / ${f1(1024 * FINE)}, k); }
          vec3 T = tones(vP);
        #else

          // The finest map covers all of this ground and gives way to the next only near its edge.

          vec4 s = shadeAt(uD, uHalfD);
          float texel = uHalfD / ${f1(1024 * FINE)};
          if (m > uHalfD * .92) { float k = smoothstep(uHalfD, uHalfD * .92, m); s = mix(textureGrad(uC, vP / uHalfC * .5 + .5, dx / uHalfC * .5, dy / uHalfC * .5), s, k); texel = mix(uHalfC / 1024., texel, k); }
          vec3 T = vT;
        #endif
        vec2 slope = (s.gb * 2. - 1.), add = vec2(0.);
        float c = texel * 5.;
        for (int i = 0; i < 5; i++) {
          if (c < 1.2) break;
          #ifndef RINGS
            if (i > 3 - uPitBake) {
              float k = pitFade(px, c), turn = float(i) * 1.1;
              if (k > 0.) {
                mat2 R = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
                float w = 1. / (c * ${f1(PIT_CELLS)});
                add += ((textureGrad(uPitTile, R * vP * w + turn, R * dx * w, R * dy * w).rg * 2. - 1.) * R) * k * .55;
              }
              c *= .36;
              continue;
            }
          #endif
          add += pits(vP, c, .55, px, float(i) * 19. + 7.) * .55;
          c *= .36;
        }

        // The harvesters scrape the small craters out of Melange's fields.

        #ifdef FIELDED
          vec3 fl = fields(vP, px);
          add *= 1. - .85 * fl.x;
        #endif

        // The square root in s.r spreads the dark steps, so it averages a little bright far off.

        vec3 sun = local(uSun, vP);
        float shadowed = step(.004, s.r), mu0 = s.r * s.r;
        vec3 n = normalize(vec3(-slope.x - add.x, 1., -slope.y - add.y));
        mu0 = shadowed * max(mu0 - dot(add, sun.xz), 0.);
        vec3 v = local(normalize(cameraPosition - vW), vP);
        float mu = max(dot(n, v), .04);
        if (mu0 > 0.) mu0 *= casters(vW);

        // The Moon's dust sends light back evenly at any angle, and brightest straight back to the sun.

        float g = dot(v, sun), ls = mu0 / (mu0 + mu) * 1.25 + mu0 * .55;
        ls *= 1. + .55 * exp(-acos(clamp(g, -1., 1.)) / .16);
        float tone = .8 + .28 * T.x + .16 * (T.y - .5) + .1 * (vn(vP / 210.) - .5) + .1 * (h1(floor(vP * 3.)) - .5) * (1. - smoothstep(.05, .3, px));
        vec3 alb = mix(vec3(.205, .197, .188), vec3(.235, .222, .205), T.z) * tone * uTone;
        #ifdef FIELDED
          alb *= mix(1. + .32 * fl.y, .36 * fl.z, fl.x);
        #endif
        vec3 col = alb * uKeyCol * ls;

        // Earth's blue light fills the shadows a little, and lit ground nearby warms them.

        col += alb * uFill * s.a * (uFillCol * max(dot(n, local(uEarth, vP)), 0.) + uFillAmb);
        #ifndef RINGS
          float pit = 0.;
          ${BOUNCE}
          if (pit > 0.) col += alb * s.a * uBounce * pit * (.08 + .92 * pow(max(dot(n, vec3(-.894, .447, 0.)), 0.), 1.5));
        #endif
        col += alb * poolLight(vP) * 2.2;
        gl_FragColor = vec4(col, 1.);
      }`,
  });
  const mesh = new THREE.Mesh(g, [{}, { FIELDED: 1 }, { FIELDED: 1, HOLED: 1 }, { RINGS: 1 }].map(make));
  mesh.name = 'land';
  mesh.frustumCulled = false;

  // Takes n octaves of small craters from the tile, 0 to 4.

  mesh.userData.pitBake = (renderer, n) => {
    if (n) uniforms.uPitTile.value ??= pitTile(renderer);
    uniforms.uPitBake.value = Math.round(n);
  };

  // Takes a new bake of the same land under another key light.

  mesh.userData.rebake = ({ levels: [a, b, c, d] }) => {
    const U = uniforms;
    U.uHA.value = a.height.texture; U.uHB.value = b.height.texture; U.uA.value = a.shade.texture; U.uB.value = b.shade.texture; U.uC.value = c.shade.texture; U.uD.value = d.shade.texture;
  };
  return mesh;
}
