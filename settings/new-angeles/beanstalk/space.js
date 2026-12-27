// The far scene of the climb, Midway and the Castle, in kilometers: Earth, its air, the sun, the Moon, the stars and
// the geostationary belt. The camera sits at the origin and Earth's center below it, so a climb only moves Earth down.
// World axes over New Angeles: east +x, up +y, south +z.
// The Earth maps are Solar System Scope's (CC BY 4.0), from three.js's examples. earth-clouds-2048.jpg is the clouds
// channel of their 4096 bump, roughness and clouds map, cut to 2048 and gray.

import * as THREE from 'three';
import { onDisc, moonTexels, cityLightsData } from './space.gen.js';

export const R = 6371, GEO = 35786;
const here = file => new URL(file, import.meta.url).href;
const D = Math.PI / 180;
let seed = 7;
const rand = () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// Earth's night side: moonlight sets how bright moonlit land shows against the sea, and detail how strongly fine
// mottling breaks up the coarse map below about 2,500 km. The tuning panel's Ride tab changes both.

export const EARTH = { moonlight: .8, detail: .5 };

// The sun stands 9.6° from straight down, toward the south-southwest, where the rider in the pod faces:
// mid-October, a quarter hour before local midnight. Seen from the tether, it clears Earth's southern limb
// between 30,800 and 32,900 km, just short of Midway, ahead of the rider and clear of the ribbon.

export const SUN = new THREE.Vector3(-.435 * Math.sin(9.6 * D), -Math.cos(9.6 * D), .9 * Math.sin(9.6 * D)).normalize();

// The Root stands on the equator at 78° W. toEarth turns a world direction into Earth's own frame, where
// lon 0 lies on +x, north on +y and 90° E on -z.

const LON = -77.99 * D;
const toEarth = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeBasis(
  new THREE.Vector3(-Math.sin(LON), 0, -Math.cos(LON)),
  new THREE.Vector3(Math.cos(LON), 0, -Math.sin(LON)),
  new THREE.Vector3(0, -1, 0)));

// The city's top-down night render covers this rectangle, in meters east and south of the Root:
//   node spikes/map/gen/topdown.mjs --rect=-4896,-2808,4264,8712 --mpp=10 --hour=22 --glow=off --out=...
// The rectangle is the world one less the Root at (1296, -1980).

const CITY = new THREE.Vector4(-6192, -828, 9160, 11520);

// Every texture's load joins LOADS, so a trip can wait for Earth before it sets off.

const LOADS = [];
function tex(url, srgb = true, then) {
  let done;
  LOADS.push(new Promise(r => { done = r; }));
  const t = new THREE.TextureLoader().load(url, () => { then?.(t); done(); }, undefined, done);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// The Earth maps decode off the main thread into ImageBitmaps, so a later upload is a quick copy instead of a
// decode. A bitmap keeps its rows top first, and the shader reads it with v flipped (tv).

function earthTex(url, srgb = true) {
  let done;
  LOADS.push(new Promise(r => { done = r; }));
  const t = new THREE.Texture();
  t.flipY = false;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  fetch(url).then(r => r.blob()).then(b => createImageBitmap(b)).then(img => { t.image = img; t.needsUpdate = true; })
    .catch(e => console.error('space: Earth map', url, e)).finally(done);
  return t;
}

// The city's lights (cityLightsData in space.gen.js) compute in the helper from the render's file. Where the helper
// cannot decode it, they compute here from the loaded image.

function cityLights(url) {
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
  const here = () => new Promise((done, fail) => { const img = new Image(); img.onload = () => done(img); img.onerror = fail; img.src = url; }).then(img => {
    const [, g] = canvas(img.width, img.height);
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, img.width, img.height);
    return { px: cityLightsData(d.data, img.width, img.height), w: img.width, h: img.height };
  });
  return offMain({ type: 'city', url }, here).then(({ px, w, h }) => {
    const [c, g] = canvas(w, h);
    g.putImageData(new ImageData(px, w, h), 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  });
}

// One helper worker serves both, then leaves. here() runs on the main thread if the helper cannot start or fails.

let helper = null, asked = 0, pending = 0;
function offMain(msg, here) {
  if (helper === null) try { helper = new Worker(new URL('./space.worker.js', import.meta.url), { type: 'module' }); } catch { helper = false; }
  if (!helper) return new Promise(done => setTimeout(done)).then(here);
  const w = helper, id = msg.id = ++asked;
  pending++;
  return new Promise(done => {
    const end = r => { w.removeEventListener('message', on); w.removeEventListener('error', fail); if (--pending === 0) { w.terminate(); helper = null; } done(r); };
    const on = e => { if (e.data.id === id) end(e.data.failed ? null : e.data); };
    const fail = () => end(null);
    w.addEventListener('message', on);
    w.addEventListener('error', fail);
    w.postMessage(msg);
  }).then(r => r ?? here());
}

function disc(stops) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), s = 256;
  c.width = c.height = s;
  const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  for (const [at, col] of stops) r.addColorStop(at, col);
  g.fillStyle = r; g.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- the Moon ----------

// The Moon stands 45° east of north and 3° under the Root's horizontal plane. So it hangs right of the station in
// Midway's home view and below right of the rock in the Castle's, and the upper ride's glance finds it clear of the
// heavy-track rails. The real Moon never stands this far north, so the place is INVENTED. The sun is 96° away, so a
// little over half the disc is lit, from below. The western seas lie in sunlight, and the Sea of Tranquility lies
// dark, where Heinlein's lights show.

export const MOON = new THREE.Vector3(Math.cos(3 * D) * Math.sin(45 * D), -Math.sin(3 * D), -Math.cos(3 * D) * Math.cos(45 * D));

// Like the sun, the Moon is an impostor that rides with the camera, so it stands in the same place over the city, at
// Midway and at the Castle. Its disc is 3.5° wide, seven times the true size, and 180,000 km out. That keeps it inside
// the stars' shell at 220,000 km and at most 192,000 km from Earth's center. Size and distance are INVENTED for
// readability.

const MOON_D = 1.8e5, MOON_R = MOON_D * Math.tan(1.75 * D);

// In the disc's frame z points to the camera, y to the Moon's north along Earth's axis (-z) and x to selenographic
// east. So the near side shows as it does from Earth.

const MZ = MOON.clone().negate(), MY = new THREE.Vector3(0, 0, -1).addScaledVector(MZ, MZ.z).normalize();
const MX = new THREE.Vector3().crossVectors(MY, MZ);

// The Moon's own axes and the enlarged disc's half width as an angle, for the flight there (moon/flight.js).

export const MOON_AXES = [MX, MY, MZ], MOON_WIDE = 1.75 * D;

// Ray craters: east longitude, latitude, crater radius and longest ray in degrees of arc, rays, ray width in degrees,
// brightness. Tycho, Copernicus, Kepler, Aristarchus, Proclus, Furnerius A, Anaxagoras, Menelaus, Censorinus, Glushko.

const RAYS = [
  [-11.4, -43.3, .7, 50, 26, .8, .16], [-20.1, 9.6, .9, 16, 30, 1.1, .16], [-38, 8.1, .4, 9, 14, .6, .1], [-47.4, 23.7, .45, 5, 8, .5, .14],
  [46.8, 16.1, .35, 9, 6, .5, .09], [60.4, -36.3, .3, 7, 7, .5, .07], [-10, 73.4, .4, 9, 8, .5, .07], [16, 16.3, .3, 3, 5, .4, .08],
  [32.7, -.4, .25, 2, 4, .3, .08], [-77, 8, .4, 10, 8, .6, .08],
];

// Named craters: east longitude, latitude, diameter in km. The rest are random.

const CRATERS = [
  [-14.4, -58.4, 225], [-6.2, -50, 194], [-21.7, -49.5, 157], [-54.6, -44.3, 206], [-1.9, -9.3, 153], [-2.8, -13.4, 108],
  [-1.9, -18.2, 96], [26.4, -11.4, 98], [24, -13.2, 98], [23.4, -18, 100], [61.1, -8.9, 132], [60.4, -25.1, 177],
  [40.8, -45.4, 199], [14, -41.8, 114], [1, -33.1, 134], [-1.9, -25.5, 115], [-39.9, -17.6, 110], [-4, 29.7, 81],
  [17.4, 50.2, 88], [16.3, 44.3, 67], [29.9, 31.8, 95], [39.1, 46.7, 69], [44.4, 46.7, 87], [57, 53.6, 123],
  [-20.1, 9.6, 93], [-11.4, -43.3, 85], [-11.3, 14.5, 58], [-22.2, -20.7, 61], [5.2, -5.1, 138], [4, -11.2, 114],
  [6, -41.1, 126], [60.4, -36.3, 125], [80.9, -27.2, 207], [-63, 63.5, 142], [-67.6, 2.2, 115], [-9.4, 51.6, 101],
];

// Heinlein's lights on the night side: east longitude, latitude, brightness. The colony and its satellite domes lie
// across the Sea of Tranquility and beyond (SotB:7458). The colony is a small warm patch. The domes lie 10° to 30°
// out, so each shows as its own pinpoint at home scale. The sites and the spread are INVENTED.

const HEINLEIN = [
  [24.4, 2.4, .5], [24.9, 2.9, .2], [23.8, 1.9, .18], [25.2, 1.8, .16], [24.1, 3.2, .15],
  [26.6, 4.1, .14], [22.5, 1.2, .13], [25.8, .2, .12], [22.9, 4.6, .11], [27.9, 2.2, .11],
  [38, 10, .3], [17, 26, .26], [50, -5, .28], [35, -15, .26], [58, 17, .24], [31, 18, .18],
];

// The near side in orthographic projection, x east, y north, the disc filling the square. Seas, mottle and rays go
// texel by texel at 256 px in the helper (moonTexels in space.gen.js), then scale up to 512 px here for the crater
// rims. The far scene's ready waits for them. Its own random stream leaves the stars' alone.

function moonMap() {
  let s = 2027;
  const rnd = () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rays = RAYS.map(([lon, lat, r0, len, n, w, k]) => {
    const c = onDisc(lon, lat), e = [Math.cos(lon * D), 0, -Math.sin(lon * D)];
    const nn = [c[1] * e[2] - c[2] * e[1], c[2] * e[0] - c[0] * e[2], c[0] * e[1] - c[1] * e[0]];
    const list = Array.from({ length: n }, (_, i) => [(i + rnd() * .9) / n * 2 * Math.PI, len * D * (.3 + .7 * rnd() ** .7), w * D * (.5 + rnd()), .4 + rnd() * .8]);
    return { c, e, nn, r0: r0 * D, cosL: Math.cos(len * D), k, list };
  });
  const S = 256, lo = document.createElement('canvas'), gl = lo.getContext('2d');
  lo.width = lo.height = S;
  const N = 512, c = document.createElement('canvas'), g = c.getContext('2d'), t = new THREE.CanvasTexture(c);
  c.width = c.height = N;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;

  // Each crater gets a slightly darker floor and a pale rim, squashed toward the limb. The named ones go first, then
  // random small ones, thicker in the southern highlands and faint in the seas.

  const crater = (lon, lat, rDeg, floor, rim) => {
    const [x, y, z] = onDisc(lon, lat);
    if (z < .08) return;
    const r = Math.sin(rDeg * D) * N / 2;
    g.save();
    g.translate((x + 1) * N / 2, (1 - y) * N / 2);
    g.rotate(Math.atan2(-y, x));
    g.scale(z, 1);
    g.beginPath(); g.arc(0, 0, r, 0, 2 * Math.PI);
    g.fillStyle = `rgba(40,40,44,${floor})`; g.fill();
    g.lineWidth = Math.max(.7, r * .22); g.strokeStyle = `rgba(250,248,240,${rim})`; g.stroke();
    g.restore();
  };
  const finish = ({ px, sea }) => {
    gl.putImageData(new ImageData(px, S, S), 0, 0);
    g.imageSmoothingQuality = 'high';
    g.drawImage(lo, 0, 0, N, N);
    for (const [lon, lat, km] of CRATERS) crater(lon, lat, km / 2 / 30.3, .07, .1);
    for (let k = 0; k < 320; k++) {
      const lon = (rnd() * 2 - 1) * 86, lat = Math.max(-86, Math.asin(rnd() * 2 - 1) / D - (rnd() < .4 ? 25 * rnd() : 0));
      const [x, y] = onDisc(lon, lat), f = 1 - .75 * sea[Math.min(S - 1, (1 - y) * S / 2 | 0) * S + Math.min(S - 1, (x + 1) * S / 2 | 0)];
      crater(lon, lat, .25 + rnd() ** 3 * 2.4, (.03 + rnd() * .04) * f, (.02 + rnd() * .035) * f);
    }
    t.needsUpdate = true;
  };
  LOADS.push(offMain({ type: 'moon', rays, S }, () => moonTexels(rays, S)).then(finish));
  return t;
}

const VERT = `
  varying vec3 vW;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

// The sky camera takes the near camera's view offset, as when an open card shifts the view on a phone, so the sky
// moves with the ground. It keeps its own copy.

const skyShift = (camera, near) => {
  const v = near.view;
  if (v?.enabled) camera.setViewOffset(v.fullWidth, v.fullHeight, v.offsetX, v.offsetY, v.width, v.height);
  else if (camera.view?.enabled) camera.clearViewOffset();
};

export function space(cityUrl = new URL('topdown-night.jpg', import.meta.url).href) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 1, 3e5);
  const center = new THREE.Vector3(0, -R, 0);

  // Earth: the day map in the sun, faint moonlit land at night, the night-lights map, clouds over both, and
  // New Angeles' own render where the Root stands. The UVs come from the direction, so the sphere's pole can
  // sit under the camera, where its triangles are smallest.

  const earth = new THREE.Mesh(new THREE.SphereGeometry(R, 384, 192), new THREE.ShaderMaterial({
    uniforms: {
      uDay: { value: earthTex(here('earth-day-4096.jpg')) },
      uNight: { value: earthTex(here('earth-night-4096.jpg')) },
      uCloud: { value: earthTex(here('earth-clouds-2048.jpg'), false) },
      uCity: { value: tex(cityUrl) }, uLights: { value: null },
      uCenter: { value: center }, uSun: { value: SUN }, uToEarth: { value: toEarth }, uCityRect: { value: CITY }, uAlt: { value: 0 },
      uMoonK: { value: EARTH.moonlight }, uDetail: { value: EARTH.detail },
    },
    vertexShader: VERT,
    fragmentShader: `
      uniform sampler2D uDay, uNight, uCloud, uCity, uLights;
      uniform vec3 uCenter, uSun;
      uniform mat3 uToEarth;
      uniform vec4 uCityRect;
      uniform float uAlt, uMoonK, uDetail;
      varying vec3 vW;
      const float PI = 3.14159265;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = p - i, u = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), u.x), u.y);
      }

      float noise3(vec3 p) {
        vec3 i = floor(p), f = p - i, u = f * f * (3. - 2. * f);
        float a = fract(sin(dot(i, vec3(127.1, 311.7, 74.7))) * 43758.5453), b = fract(sin(dot(i + vec3(1, 0, 0), vec3(127.1, 311.7, 74.7))) * 43758.5453);
        float c = fract(sin(dot(i + vec3(0, 1, 0), vec3(127.1, 311.7, 74.7))) * 43758.5453), d = fract(sin(dot(i + vec3(1, 1, 0), vec3(127.1, 311.7, 74.7))) * 43758.5453);
        float e = fract(sin(dot(i + vec3(0, 0, 1), vec3(127.1, 311.7, 74.7))) * 43758.5453), g = fract(sin(dot(i + vec3(1, 0, 1), vec3(127.1, 311.7, 74.7))) * 43758.5453);
        float h = fract(sin(dot(i + vec3(0, 1, 1), vec3(127.1, 311.7, 74.7))) * 43758.5453), k = fract(sin(dot(i + 1., vec3(127.1, 311.7, 74.7))) * 43758.5453);
        return mix(mix(mix(a, b, u.x), mix(c, d, u.x), u.y), mix(mix(e, g, u.x), mix(h, k, u.x), u.y), u.z);
      }

      // Mottling in octaves of 2.4 km down to 150 m, each faded out before it is under two pixels.

      float mottle(vec3 p) {
        float s = 0., w = 0., a = 1.;
        vec3 q = p * (6371000. / 2400.);
        for (int i = 0; i < 5; i++) {
          float k = a * (1. - smoothstep(.25, .5, length(fwidth(q))));
          s += k * (noise3(q) - .5); w += a;
          q *= 2.; a *= .7;
        }
        return s / w;
      }

      // A cubic B-spline lookup of the lights map in four bilinear taps.

      vec3 smoothNight(vec2 uv) {
        const vec2 N = vec2(4096., 2048.);
        vec2 st = uv * N - .5, i = floor(st), f = st - i, f2 = f * f, f3 = f2 * f;
        vec2 w0 = (1. - 3. * f + 3. * f2 - f3) / 6., w1 = (4. - 6. * f2 + 3. * f3) / 6., w2 = (1. + 3. * f + 3. * f2 - 3. * f3) / 6., w3 = f3 / 6.;
        vec2 g0 = w0 + w1, g1 = w2 + w3, h0 = (i - .5 + w1 / g0) / N, h1 = (i + 1.5 + w3 / g1) / N;
        return g0.y * (g0.x * texture2D(uNight, h0).rgb + g1.x * texture2D(uNight, vec2(h1.x, h0.y)).rgb)
             + g1.y * (g0.x * texture2D(uNight, vec2(h0.x, h1.y)).rgb + g1.x * texture2D(uNight, h1).rgb);
      }
      void main() {
        vec3 p = normalize(vW - uCenter), e = uToEarth * p;
        vec2 uv = vec2(atan(-e.z, e.x) / (2. * PI) + .5, asin(clamp(e.y, -1., 1.)) / PI + .5), tv = vec2(uv.x, 1. - uv.y);
        vec3 day = texture2D(uDay, tv).rgb;
        float cloud = texture2D(uCloud, tv).b * smoothstep(400., 2500., uAlt);
        float lit = smoothstep(-.06, .18, dot(p, uSun));
        // Moonlight on the night side, faint and cool, so land reads against the sea under the city lights.

        vec3 moon = vec3(.022, .027, .042) * uMoonK * mix(.65, 1., smoothstep(150., 3000., uAlt));
        float land = 1. - smoothstep(.02, .08, day.b - max(day.r, day.g));
        day *= 1. + 1.8 * mottle(p) * uDetail * land * (1. - smoothstep(300., 2500., uAlt));
        vec3 col = day * mix(moon, vec3(1.15), lit);
        col = mix(col, mix(moon * 1.15, vec3(1.2), lit), cloud * .85);
        // The lights map runs through a cubic filter, so its 10 km texels blur into soft shapes instead of squares.
        // Towns near the Root dim, so New Angeles outshines its neighbours.

        float n = dot(smoothNight(tv), vec3(.3, .5, .2)) * mix(.3, 1., smoothstep(15., 250., length(p.xz) * 6371.));
        // Towns as sparks: one jittered dot per 1.2 km cell breaks the blurred lights map up close. The dots fade
        // into the plain map once a cell is smaller than a pixel. Low down, where the map is coarse beside the
        // city's own render, the lights dim.

        vec2 cell = uv * vec2(32768., 16384.), id = floor(cell);
        vec2 off = fract(cell) - .5 - (vec2(hash(id), hash(id + 7.)) - .5) * .6;
        float fw = length(fwidth(cell)), size = min(.08 + .22 * hash(id + 3.), fw * 1.4);
        float dotv = smoothstep(size + fw, size - fw, length(off)) * step(hash(id + 11.), .1 + .8 * smoothstep(.08, .6, n)) * (.6 + 2. * hash(id + 5.));
        float spark = mix(1., dotv * 4.5, 1. - smoothstep(.25, .8, fw));
        col += vec3(1., .62, .3) * pow(n, 1.8) * 1.7 * spark * (1. - lit) * (1. - cloud * .5) * mix(.25, 1., smoothstep(150., 2500., uAlt));

        // The city render, by gnomonic meters east and south of the Root. Its lights (cityLights) add to Earth's
        // night and never darken the land under them; higher up they glow brighter, as Earth's towns do. Low down the
        // render's ground shows too, where the city's light is dense, so the city fades into Earth's land along its
        // own outskirts and an uneven edge. The render's sea and clouds drop out there, and suburb roofs dim.

        vec2 m = p.xz / p.y * 6371000., cu = (m - uCityRect.xy) / uCityRect.zw;
        if (p.y > .99 && cu.x > 0. && cu.x < 1. && cu.y > 0. && cu.y < 1.) {
          vec2 cuv = vec2(cu.x, 1. - cu.y);
          vec3 raw = texture2D(uCity, cuv).rgb;
          const vec3 LUM = vec3(.3, .55, .15);
          float sea = smoothstep(.02, .06, raw.b - raw.r) * (1. - smoothstep(.22, .4, dot(raw, LUM)));
          float cloud = smoothstep(.08, .2, dot(textureLod(uCity, cuv, 4.5).rgb, LUM));
          vec3 area = textureLod(uCity, cuv, 3.).rgb;
          float roof = (1. - .92 * smoothstep(.03, .12, raw.r - raw.b)) * (1. - .6 * smoothstep(.006, .03, area.r - area.b));
          float e = min(min(cu.x, 1. - cu.x), min(cu.y, 1. - cu.y)) + (noise(cu * 7.) - .5) * .1 + (noise(cu * 19.) - .5) * .04;
          float edge = smoothstep(.02, .2, e);
          float dense = smoothstep(.004, .03, dot(textureLod(uCity, cuv, 5.5).rgb, LUM));
          float low = 1. - smoothstep(12., 60., uAlt);
          vec3 lights = texture2D(uLights, cuv).rgb * 6.4 * mix(1., 10., smoothstep(40., 1500., uAlt));
          col = mix(col, raw * 1.3 * roof, low * dense * (1. - sea) * (1. - cloud) * edge) + lights * edge * (1. - low);
        }
        float rim = pow(max(1. - max(dot(p, normalize(cameraPosition - vW)), 0.), 0.), 3.);
        col += vec3(.2, .4, 1.) * rim * (.05 + .9 * lit);
        gl_FragColor = vec4(col, 1.);
      }`,
  }));

  // The air: an analytic glow along each view ray, by the height of the ray's closest pass over Earth. Blue
  // where the sun reaches, orange low down toward the sun, and the green airglow line at 95 km on the night side.
  // Near sunrise the orange layer is a thin arc on the limb, brightest beside the sun and fading along the limb.
  // From far off a layer is thinner than a pixel, so each layer widens to about a pixel and dims to keep its light.
  // The arc then stays smooth instead of breaking into dashes.

  const air = new THREE.Mesh(new THREE.SphereGeometry(R + 160, 192, 96), new THREE.ShaderMaterial({
    uniforms: { uCenter: { value: center }, uSun: { value: SUN }, uR: { value: R } },
    vertexShader: VERT,
    fragmentShader: `
      uniform vec3 uCenter, uSun;
      uniform float uR;
      varying vec3 vW;
      void main() {
        vec3 ro = cameraPosition, rd = normalize(vW - ro);
        vec3 pc = ro + rd * max(dot(uCenter - ro, rd), 0.);
        float alt = length(pc - uCenter) - uR, px = fwidth(alt);
        if (alt < -1.) discard;
        alt = max(alt, 0.);
        float sunSide = smoothstep(-.3, .25, dot(normalize(pc - uCenter), uSun));
        float th = acos(clamp(dot(rd, uSun), -1., 1.)), fwd = pow(max(dot(rd, uSun), 0.), 12.);
        float hb = max(22., px * .8), ho = max(9., px * .6);
        float arc = 24. * exp(-th / .035) + 5. * exp(-th / .15);
        vec3 col = vec3(.22, .45, 1.) * 22. / hb * exp(-alt / hb) * (.03 + 1.1 * sunSide);
        col += vec3(1., .5, .2) * 9. / ho * exp(-alt / ho) * (sunSide * (.4 + 6. * fwd) + arc);
        col += vec3(.25, 1., .45) * .012 * exp(-pow((alt - 95.) / 4., 2.)) * (1. - sunSide);
        gl_FragColor = vec4(col, 1.);
      }`,
    side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));

  // Stars, far behind Earth, so its disc hides them.

  const N = 5000, sp = new Float32Array(N * 3), sc = new Float32Array(N * 3), v = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    v.set(rand() - .5, rand() - .5, rand() - .5).normalize().multiplyScalar(2.2e5);
    sp.set([v.x, v.y, v.z], i * 3);
    const b = .12 + rand() ** 7 * 2.5, k = rand();
    sc.set([b * (k < .2 ? 1 : .85), b * .92, b * (k > .8 ? .7 : 1.05)], i * 3);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  sg.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false }));

  // The geostationary belt: stations and satellites on Midway's orbit, thickest near the station. It lies in the
  // equator's plane, which holds east and up.

  const M = 420, bp = new Float32Array(M * 3);
  for (let i = 0; i < M; i++) {
    const a = (rand() < .5 ? 1 : -1) * (.004 + rand() ** 2.2 * Math.PI);
    const r = R + GEO + (rand() - .5) * 400;
    bp.set([Math.sin(a) * r, Math.cos(a) * r, (rand() - .5) * 900], i * 3);
  }
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.BufferAttribute(bp, 3));
  const belt = new THREE.Points(bg, new THREE.PointsMaterial({ size: 1.5, sizeAttenuation: false, color: 0xa8c4e0, transparent: true, depthWrite: false }));

  // The sun: a hard disc that Earth's disc hides, so the limb cuts it sharply, and a glare round it. The glare is a
  // warm halo and many short, thin spikes in the camera's frame, as a lens draws them. Spikes keep about a pixel's
  // width at any screen size. Over Earth the glare fades within a fifth of a degree of the limb, so it spills a
  // little over the limb and leaves the night side dark. The disc stays near 3, because the trip's bloom blurs
  // anything much brighter into a square.

  const sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: disc([[0, '#fff'], [.42, '#fff'], [.5, 'rgba(255,255,255,0)']]), color: new THREE.Color(3, 2.7, 2.3), depthWrite: false }));
  sunDisc.position.copy(SUN).multiplyScalar(1.5e5);
  sunDisc.scale.setScalar(1.5e5 * .0093 * 2.4);
  const glare = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: {
      uSun: { value: SUN }, uEarth: { value: new THREE.Vector3(0, -1, 0) }, uLimb: { value: 0 }, uK: { value: 0 },
      uRight: { value: new THREE.Vector3(1, 0, 0) }, uUp: { value: new THREE.Vector3(0, 1, 0) },
    },
    vertexShader: VERT,
    fragmentShader: `
      uniform vec3 uSun, uEarth, uRight, uUp;
      uniform float uLimb, uK;
      varying vec3 vW;
      float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }

      // n spikes a turn, each jittered in angle, with its own length and strength. a and r are the angle and
      // distance from the sun, px a pixel in radians.
      float spikes(float a, float r, float px, float n, float len, float seed) {
        float c = a / 6.2831853 * n, s = 0.;
        for (int k = -1; k <= 1; k++) {
          float i = floor(c) + float(k), id = mod(i, n) + seed;
          float d = r * abs(sin(a - (i + .5 + (hash(id) - .5) * .8) / n * 6.2831853)) / px;
          s += (.2 + .8 * hash(id + 7.7)) * exp(-d * d * 1.4) * exp(-r / (len * (.3 + .7 * hash(id + 3.1))));
        }
        return s;
      }

      void main() {
        vec3 rd = normalize(vW - cameraPosition), o = rd - uSun * dot(rd, uSun);
        float r = length(o), a = atan(dot(o, uUp), dot(o, uRight)), px = length(dFdx(o)) + 1e-7;
        float over = exp(min(acos(clamp(dot(rd, uEarth), -1., 1.)) - uLimb, 0.) / .0035);
        vec3 col = vec3(1., .9, .76) * 1.2 * exp(-r / .005) + vec3(1., .7, .42) * .6 * exp(-r / .02) + vec3(1., .55, .28) * .08 * exp(-r / .06);
        float ray = spikes(a, r, px, 26., .018, 0.) + .7 * spikes(a, r, px, 90., .009, 40.);
        col += vec3(1., .86, .7) * 1.5 * ray * smoothstep(.002, .006, r);
        gl_FragColor = vec4(col * uK * over * smoothstep(.135, .09, r), 1.);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false,
  }));
  glare.position.copy(sunDisc.position);
  glare.scale.setScalar(1.5e5 * .14);
  glare.lookAt(0, 0, 0);
  glare.renderOrder = 10;

  // The Moon is a square that faces the camera and shades as a sphere. Lunar-Lambert with L = .6 keeps the lit part
  // as flat as the real Moon's. Bright highlands catch the light a little past the terminator, the low dark seas lose
  // it first, and a little noise breaks the line, so the terminator reads rough. The night side keeps a cool
  // earthshine, bright enough to show the whole disc. Heinlein's lights hold about a pixel each at any size and
  // twinkle slowly. Seen low over Earth's limb, the air dims and reddens the disc by the height of each ray's closest
  // pass. The disc writes depth, so the stars stay behind it.

  const LIGHTS = HEINLEIN.map(([lon, lat, k]) => { const [x, y] = onDisc(lon, lat); return new THREE.Vector3(x, y, k); });
  const sunM = new THREE.Vector3(SUN.dot(MX), SUN.dot(MY), SUN.dot(MZ));
  const moon = new THREE.Mesh(new THREE.PlaneGeometry(2 * MOON_R, 2 * MOON_R), new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: moonMap() }, uSun: { value: sunM }, uEarth: { value: new THREE.Vector3(0, 0, 1) }, uLights: { value: LIGHTS },
      uTime: { value: 0 }, uCenter: { value: center }, uR: { value: R },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uSun, uEarth, uCenter, uLights[${LIGHTS.length}];
      uniform float uTime, uR;
      varying vec2 vUv;
      varying vec3 vW;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
      }
      void main() {
        vec2 q = vUv * 2. - 1.;
        float r = length(q), px = max(fwidth(r), 1e-4), pq = max(length(dFdx(q)), 1e-5);
        float a = 1. - smoothstep(1. - px, 1. + px * .5, r);
        if (a <= 0.) discard;
        vec3 n = vec3(q, sqrt(max(1. - r * r, 0.)));
        vec3 alb = texture2D(uMap, vUv).rgb;
        float rough = vnoise(q * 9. + 3.) * .65 + vnoise(q * 23. + 7.) * .35 - .5;
        float s0 = dot(n, uSun), mu0 = s0 + (dot(alb, vec3(.3, .55, .15)) - .3) * .14 + rough * .1, m0 = max(mu0, 0.);
        float day = (.4 * m0 + 1.2 * m0 / max(m0 + n.z, 1e-3)) * smoothstep(-.02, .03, mu0);
        vec3 col = alb * (vec3(1.36, 1.33, 1.28) * day + vec3(.05, .062, .088) * (.6 + .4 * max(dot(n, uEarth), 0.)));
        float night = 1. - smoothstep(-.05, .02, s0), sz = max(pq * .6, .003);
        vec3 glow = vec3(0.);
        for (int i = 0; i < ${LIGHTS.length}; i++) {
          vec2 d = q - uLights[i].xy;
          float f = float(i);
          glow += vec3(1., .68, .38) * uLights[i].z * exp(-dot(d, d) / (sz * sz)) * (.75 + .25 * sin(uTime * (.9 + .23 * f) + f * 2.4));
        }

        // A grazing ray crosses about 70 vertical columns of air at its closest pass, which thin with an 8 km scale
        // height. The optical depths are Rayleigh's, with a little haze.

        vec3 rd = normalize(vW - cameraPosition), pc = cameraPosition + rd * max(dot(uCenter - cameraPosition, rd), 0.);
        float alt = max(length(pc - uCenter) - uR, 0.);
        vec3 air = exp(-vec3(.05, .1, .22) * 70. * exp(-alt / 8.));
        gl_FragColor = vec4((col + glow * night) * air, a);
      }`,
    transparent: true, depthWrite: true,
  }));
  moon.name = 'moon';
  moon.matrixAutoUpdate = false;
  moon.matrix.makeBasis(MX, MY, MZ).setPosition(MOON.x * MOON_D, MOON.y * MOON_D, MOON.z * MOON_D);
  moon.renderOrder = -1;

  const ball = new THREE.Group();
  ball.add(earth, air, belt);
  scene.add(stars, ball, sunDisc, glare, moon);

  LOADS.push(cityLights(cityUrl).then(t => { earth.material.uniforms.uLights.value = t; }));
  const toC = new THREE.Vector3(), toE = new THREE.Vector3(), sunNow = SUN.clone(), turn = new THREE.Matrix4(), toEarthNow = toEarth.clone();
  const place = (dir, scale) => {
    sunNow.copy(dir);
    sunDisc.position.copy(dir).multiplyScalar(1.5e5 * scale);
    sunDisc.scale.setScalar(1.5e5 * .0093 * 2.4 * scale);
    glare.position.copy(sunDisc.position);
    glare.scale.setScalar(1.5e5 * .14 * scale);
    glare.lookAt(0, 0, 0);
    stars.scale.setScalar(scale);
  };
  for (const m of [earth, air, glare]) m.material.uniforms.uSun.value = sunNow;
  earth.material.uniforms.uToEarth.value = toEarthNow;
  let sailing = false;
  return {
    scene, camera, stars, moon, earth: ball, ready: Promise.all(LOADS),

    // The sky for a trip far from Earth, in place of update(). The camera stays at the origin. o holds Earth's center
    // (km from the eye), the sun's direction, and block: the center (km from the eye) and radius of the body that may
    // hide the sun, such as the Moon. q turns the stars and Earth, for a scene with axes of its own, and moon is the
    // enlarged Moon's scale, 0 to hide it. belt is the satellites'
    // brightness, and wide scales Earth. Returns the share of the sun in view.

    sail(near, { earth: at, sun: dir = SUN, block = null, q = null, moon: k = 0, stars: starK = 1, belt: beltK = .3, wide = 1 }) {
      sailing = true;
      place(dir, 5);
      center.copy(at);
      ball.position.copy(at);
      stars.quaternion.identity();
      ball.quaternion.identity();
      toEarthNow.copy(toEarth);
      if (q) {
        stars.quaternion.copy(q);
        toEarthNow.multiply(new THREE.Matrix3().setFromMatrix4(turn.makeRotationFromQuaternion(q).transpose()));
      }
      camera.quaternion.copy(near.quaternion);
      camera.fov = near.fov; camera.aspect = near.aspect; skyShift(camera, near);
      camera.near = 50; camera.far = 1.3e6;
      camera.updateProjectionMatrix();
      moon.visible = k > 0;
      moon.matrix.makeBasis(MX, MY, MZ).scale(toC.setScalar(Math.max(k, 1e-3))).setPosition(MOON.x * MOON_D, MOON.y * MOON_D, MOON.z * MOON_D);
      let sun = 1, limb = -1;
      const G = glare.material.uniforms, hide = [[at, R * wide + 20], ...(block ? [[block.at, block.r]] : [])];
      for (const [c, r] of hide) {
        const a = Math.asin(Math.min(1, r / Math.max(c.length(), r))), ang = Math.acos(THREE.MathUtils.clamp(toE.copy(c).normalize().dot(dir), -1, 1));
        sun = Math.min(sun, THREE.MathUtils.clamp((ang - a + .0047) / .0094, 0, 1));
        if (limb < 0 || ang - a < limb) { limb = ang - a; G.uLimb.value = a; G.uEarth.value.copy(toE); }
      }
      G.uK.value = sun ** .6;
      G.uRight.value.set(1, 0, 0).applyQuaternion(camera.quaternion).addScaledVector(dir, -G.uRight.value.dot(dir)).normalize();
      G.uUp.value.crossVectors(G.uRight.value, dir);
      earth.material.uniforms.uAlt.value = 7e4;
      stars.material.opacity = starK * (1 - .55 * sun);
      belt.material.opacity = beltK;
      belt.visible = beltK > 0;
      ball.scale.setScalar(wide);
      air.material.uniforms.uR.value = R * wide;
      return sun;
    },

    // Moves Earth for a camera hMeters above the Root, east and south meters off the tether, and matches the near
    // camera's view. opts.stars is a floor for the stars' opacity, such as the Castle's hint while the dark rock
    // fills the view; a caller may also raise stars.material.opacity after the update. Returns the share of the
    // sun's disc in view (sun) and how close it is to the limb (limb), both 0 to 1.

    update(near, hMeters, east = 0, south = 0, opts) {
      const hk = hMeters / 1000;
      if (sailing) {
        sailing = false;
        belt.visible = true;
        ball.scale.setScalar(1);
        air.material.uniforms.uR.value = R;
        place(SUN, 1);
        stars.quaternion.identity();
        toEarthNow.copy(toEarth);
        camera.far = 3e5;
        moon.visible = true;
        moon.matrix.makeBasis(MX, MY, MZ).setPosition(MOON.x * MOON_D, MOON.y * MOON_D, MOON.z * MOON_D);
      }
      center.set(-east / 1000, -(R + hk), -south / 1000);
      ball.position.copy(center);
      camera.quaternion.copy(near.quaternion);
      camera.fov = near.fov; camera.aspect = near.aspect; skyShift(camera, near);
      camera.near = THREE.MathUtils.clamp(hk * .25, .02, 2000);
      camera.updateProjectionMatrix();

      const dist = center.length(), aE = Math.asin(Math.min(1, (R + 20) / dist));
      const ang = Math.acos(THREE.MathUtils.clamp(toC.copy(center).normalize().dot(SUN), -1, 1));
      const sun = THREE.MathUtils.clamp((ang - aE + .0047) / .0094, 0, 1);
      const limb = THREE.MathUtils.clamp((ang - aE + .04) / .04, 0, 1);
      const G = glare.material.uniforms;
      G.uK.value = sun ** .6;
      G.uLimb.value = aE;
      G.uEarth.value.copy(toC);
      G.uRight.value.set(1, 0, 0).applyQuaternion(camera.quaternion).addScaledVector(SUN, -G.uRight.value.dot(SUN)).normalize();
      G.uUp.value.crossVectors(G.uRight.value, SUN);
      earth.material.uniforms.uAlt.value = hk;
      earth.material.uniforms.uMoonK.value = EARTH.moonlight;
      earth.material.uniforms.uDetail.value = EARTH.detail;
      toE.copy(center).addScaledVector(MOON, -MOON_D).normalize();
      moon.material.uniforms.uEarth.value.set(toE.dot(MX), toE.dot(MY), toE.dot(MZ));
      moon.material.uniforms.uTime.value = performance.now() / 1000;
      stars.material.opacity = Math.max(THREE.MathUtils.smoothstep(hk, 8, 60) * (1 - .75 * sun), opts?.stars ?? 0);
      belt.material.opacity = THREE.MathUtils.smoothstep(hk, 500, 8000) * (.15 + .45 * sun);
      return { sun, limb };
    },
  };
}
