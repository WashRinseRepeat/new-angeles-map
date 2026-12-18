// The upper ride, from Midway's Station Up to the Castle's terminal, and back. The rider sits in a pod at Station
// Up's berth, watches Midway drop away, turns slowly past the Moon to look up the tether, and rises into the
// terminal's dock bay. Then the camera backs out of the pod, drops out of the dock mouth below the terminal and
// swings round to the Castle's home view. The ride down runs the same path backwards from wherever the visitor left
// the Castle. beanstalk.js runs it as a leg (see its leg table). Timing, the drives and the passing pods are INVENTED.
//
// Three layers draw over space.js's far scene, each in its own meters, with its own depth range and one sun: the
// Castle (origin at the rock's center), Midway (origin at the station's center) and the pod with the tether round it
// (origin on the climber, as in climb.js). The farther stop draws first, and the depth clears after each stop. While
// the rider is in the pod nothing of a stop stands between the eye and the pod, so the pod's layer draws last. On the
// glide out the pod joins the Castle's layer, so the terminal can hide it. A stop far off draws through a target of
// its own, so it fades in and out and its massed lights stay under a cap.

import * as THREE from 'three';
import { beanpod, climber } from '../../landmarks/hall.js';
import * as SPACE from '../space.js';
import { AIM, HS, IN, RIDE_BLOOM, marks, ribbon } from '../climb.js';
import * as MW from '../midway.js';
import { ANCHOR } from './castle.js';
import * as HULL from './terminal/hull.js';

const smooth = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp, D = Math.PI / 180;

// The pod leaves Station Up at DEPART. From TURN0 the view turns for TURN seconds, off Midway and up the tether.
// The pod passes the halfway point at MID and docks at DOCKED. From GLIDE the camera backs out of the pod, and the
// Castle's explorer takes over at END.

export const DEPART = 1.6, TURN0 = 9.6, TURN = 17, MID = 12, DOCKED = 36.6, GLIDE = 37.4, END = 49;

// The ride shows no captions. beanstalk.js captions the passage through Midway itself.

export const BEATS = [], DOWN = [];

// While both stops are under 40 px wide on screen, the bloom runs at HALO.far of its strength, so a far stop's lamps
// glow softly. It is full again once either stop is 160 px wide. The tuning panel's Castle tab sets far.

export const HALO = { far: .2 };

// beanstalk.js's bloom for the ride, the dock bays and the Castle, so the glide hands over with no step.

const BLOOM = {
  ride: RIDE_BLOOM,
  bay: { strength: .3, radius: .25, threshold: .8 },
  castle: { strength: .7, radius: .5, threshold: .68 },
};

// The rider takes the same seat as on the climb: eye IN in the climber's frame, facing AIM. At Station Up the view
// looks across the bay toward the mouth. Leaving, it looks down past the floor at Midway, which stays in view as it
// shrinks to a lit coin on the thread, with Earth's dark disc and the sun's glare behind it. The turn lifts the view
// in one sweep to ZENITH and BACK, up the tether, and the Moon crosses the view on the way. In the terminal's bay
// it comes down to DOCK and turns DOCK_SIDE, up to the lit window bands, the ceiling doors and the gallery.

const RGB = { WARM: [1.7, 1.25, .8], WHITE: [2.4, 2.4, 2.6], CYAN: [.35, 1.4, 2.2], GREEN: [.3, 2.2, .7] };
const POD = climber(THREE, RGB), PODC = new THREE.Vector3(...POD.pod);
const YAW = Math.atan2(-(AIM.x - IN.x), -(AIM.z - IN.z)), BACK = YAW - Math.PI;
const SIDE = -50 * D, ZENITH = 80 * D, BAY = 14 * D, LOW = -76 * D, YD = YAW + 50 * D - 2 * Math.PI;
const DOCK = 52 * D, DOCK_SIDE = -125 * D;

// Pods on the heavy track, the terminal's two rails beside the ribbon's +x edge (terminal/hull.js F.RAIL). As in the
// terminal, slingshot pods climb the up rail and Helium-3 cargo pods, 1.3 times larger, run down the other, each at
// castle (x, z). Every pod runs the rider's way, slower than the rider, so the rider passes it and none overtakes
// the rider: on the ride up it is a slingshot, on the ride down a cargo pod. t is when it passes the eye and v its
// speed past the rider in m/s. lamp is the width in meters of the white lamp on its nose; the red one on its tail
// is 0.7 of that. The lamps shrink with distance, so a pod that falls behind fades to a point. Cargo pods run
// dark, with no lamps or trail and dim bands, so they never glare beside Midway. Speeds are INVENTED for the picture.

const RAIL = HULL.F?.RAIL ?? { x: 10, w: 2.4, z: [6, -8] };
const LOOK = {
  up: { at: [20.5, -10.5], s: 1, tint: [1.5, 1.6, 1.8], lamps: true },
  down: { at: [24.5, 8], s: 1.3, tint: [.2, .17, .13], lamps: false },
};
const PASS = [
  { t: 6.6, v: 420, lamp: 4 },
  { t: 28.8, v: 900, lamp: 3 },
];

// A stop far off draws into a target, then joins the frame at k with its highlights squeezed toward 1/q. Bad
// pixels drop out, so they cannot spread through the bloom.

const MIX = {
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `
    uniform sampler2D tMap;
    uniform float uK, uQ;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tMap, vUv);
      if (any(isnan(c)) || any(isinf(c))) c = vec4(0.);
      c = clamp(c, 0., 6e4);
      c.rgb /= 1. + uQ * max(max(max(c.r, c.g), c.b) - 1., 0.);
      gl_FragColor = vec4(c.rgb, min(c.a, 1.)) * uK;
    }`,
};

const ease = u => { u = clamp(u, 0, 1); return u * u * u * (u * (u * 6 - 15) + 10); };

// The turn's timing: its speed ramps up smoothly over the first 30% of the time, holds, and ramps down over the last
// 30%, so the view never stops on the way.

const sweep = u => {
  const A = .3, r = x => A * (x * x * x - x * x * x * x / 2);
  u = clamp(u, 0, 1);
  return (u < A ? r(u / A) : u > 1 - A ? 1 - A - r((1 - u) / A) : A / 2 + u - A) / (1 - A);
};

// The yaw's share of the turn when the pitch has done s of it. The yaw runs ahead, so the Moon crosses near the middle
// of the view, then holds while the view rises clear of the ribbon beside the pod, and swings to BACK near the top.

const lead = monotone([0, .5, .85, 1], [0, .78, .8, 1], [2.6, 1.5]);

// A cubic through the keys that never overshoots (Fritsch–Carlson). ends sets both end slopes; by default the first
// is a third of its secant and the last equals its secant, as climb.js's height curve.

function monotone(xs, ys, ends = null) {
  const n = xs.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d[i] = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]);
  m[0] = ends ? ends[0] : d[0] * .3; m[n - 1] = ends ? ends[1] : d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (!d[i]) { m[i] = m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; }
  }
  return x => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

const dot = () => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, '#fff'); r.addColorStop(.2, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
};

// A soft trail: bright at its head (the texture's top), fading to nothing along its length and across its width.

const trail = () => {
  const c = document.createElement('canvas'); c.width = 16; c.height = 64;
  const g = c.getContext('2d'), img = g.createImageData(16, 64);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 16; x++) {
    const u = (x + .5) / 8 - 1, a = Math.exp(-u * u * 5) * (1 - (y + .5) / 64) ** 2;
    img.data.set([255, 255, 255, Math.round(255 * a)], (y * 16 + x) * 4);
  }
  g.putImageData(img, 0, 0);
  return new THREE.CanvasTexture(c);
};

// Debris that streams past the pod between the stops: dust specks, shards of ice and metal that glint as they
// tumble, and now and then a dead piece of hardware with a blinking lamp. Each group lives in a box of edge B
// meters round the eye and wraps through it, and each piece takes a new place each time round. The boxes scroll
// down the tether far slower than the pod climbs, at a pace that follows the ride's speed on a log scale, so the
// pieces read as fast and still stay on screen for a few frames. kind is 0 for a speck, 1 for a shard and 2 for
// hardware; size is in meters, b the brightness. Pieces, counts and speeds are INVENTED for the picture.

const DUST = [1, .9, .78], ICE = [.78, .9, 1.1], METAL = [1.1, 1, .84];
const DEBRIS = [
  { B: 100, n: 140, kind: 0, size: [.02, .05], b: [.8, 1.6], rgb: [DUST] },
  { B: 400, n: 220, kind: 0, size: [.06, .2], b: [.8, 1.8], rgb: [DUST, METAL] },
  { B: 400, n: 80, kind: 1, size: [.1, .3], b: [1, 2], rgb: [ICE, METAL] },
  { B: 1600, n: 160, kind: 1, size: [.4, 1.2], b: [1, 2], rgb: [ICE, METAL, DUST] },
  { B: 1600, n: 8, kind: 2, size: [.8, 1.5], b: [1, 1], rgb: [METAL] },
];

// SHUTTER is the seconds of motion each streak shows. DRIFT is the steepest sideways slope of a piece's path.

const SHUTTER = 1 / 120, DRIFT = .08;

// Each instance is a quad laid in screen space from the piece's head to where it was SHUTTER ago, at least uPx
// wide. A piece narrower than that dims with the widening: a speck in proportion, a light by the square root, so
// it still blooms. Pieces fade out at the edge of their box, near the eye and in the pod.

const DEBRIS_VS = `
  uniform float uOff, uVel, uTime, uPx, uK, uLit, uPodH;
  uniform vec2 uRes;
  uniform vec3 uSun;
  uniform vec4 uPod;
  attribute vec3 aBase, aMove, aRgb;
  attribute vec4 aLook;
  varying vec3 vRgb, vQ;
  varying float vLen;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    float B = aMove.z, s = aLook.z;
    vec3 drift = vec3(aMove.x, -1., aMove.y), q = aBase + drift * uOff - cameraPosition + .5 * B;
    float k = floor(q.y / B);
    q.xz += B * vec2(hash(vec2(k, s * 61.)), hash(vec2(s * 47., k)));
    vec3 p = cameraPosition + mod(q, B) - .5 * B, c = p - uPod.xyz;
    float d = distance(p, cameraPosition);
    c.y -= clamp(c.y, -uPodH, uPodH);
    float a = uK * (1. - smoothstep(.3 * B, .45 * B, d)) * smoothstep(8., 16., d) * smoothstep(uPod.w + 1., uPod.w + 4., length(c));
    vec4 hv = viewMatrix * vec4(p, 1.), tv = viewMatrix * vec4(p - drift * uVel * ${SHUTTER.toFixed(6)}, 1.);
    float n = -.6;
    if (a < .002 || (hv.z > n && tv.z > n)) { gl_Position = vec4(0., 0., 2., 1.); return; }
    if (hv.z > n) hv = mix(hv, tv, (hv.z - n) / (hv.z - tv.z));
    if (tv.z > n) tv = mix(tv, hv, (tv.z - n) / (tv.z - hv.z));

    // Sunlit pieces shine brighter toward the sun. Shards flash as they tumble; hardware blinks a red or white lamp.

    float lit = uLit * (1. + 2. * pow(max(dot((p - cameraPosition) / d, uSun), 0.), 6.)), b = lit;
    vec3 rgb = aRgb;
    if (aLook.w > 1.5) {
      float on = step(.6, sin(uTime * 4. + 30. * s));
      rgb = mix(aRgb * .3 * lit, s < .6 ? vec3(2.6, .4, .3) : vec3(2.4, 2.4, 2.6), on);
      b = 1.;
    } else if (aLook.w > .5) b *= .25 + 4. * pow(max(sin(uTime * (3. + 4. * s) + 40. * s), 0.), 16.);

    vec4 hc = projectionMatrix * hv, tc = projectionMatrix * tv;
    vec2 h2 = hc.xy / hc.w * .5 * uRes, seg = tc.xy / tc.w * .5 * uRes - h2;
    float len = length(seg), cap = .25 * uRes.y;
    if (len > cap) { seg *= cap / len; len = cap; }
    vec2 dir = len > 1e-3 ? seg / len : vec2(1., 0.), nrm = vec2(dir.y, -dir.x);
    float wp = aLook.x * projectionMatrix[1][1] * .5 * uRes.y / -hv.z, w = max(wp, uPx);
    float dim = aLook.w < .5 ? wp / w : sqrt(wp / w), hw = .5 * w, e = hw + 1.;
    float along = position.y * len + (2. * position.y - 1.) * e, across = position.x * e;
    float z = mix(hc.z / hc.w, tc.z / tc.w, clamp(along / max(len, 1e-3), 0., 1.));
    gl_Position = vec4((h2 + dir * along + nrm * across) / (.5 * uRes), z, 1.);
    vRgb = rgb * b * a * aLook.y * dim * pow(w / (w + len), .45);
    vQ = vec3(across, along, hw);
    vLen = len;
  }`;

// A streak is brightest at its head and fades toward its tail.

const DEBRIS_FS = `
  varying vec3 vRgb, vQ;
  varying float vLen;
  void main() {
    float s = clamp(vQ.y, 0., vLen), d = length(vec2(vQ.x, vQ.y - s)) / vQ.z;
    gl_FragColor = vec4(vRgb, exp(-d * d) * (1. - .85 * s / max(vLen, 1e-3)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

function debris() {
  let seed = 11;
  const rand = () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const N = DEBRIS.reduce((n, g) => n + g.n, 0), base = [], move = [], rgb = [], look = [];
  for (const g of DEBRIS) for (let i = 0; i < g.n; i++) {
    base.push(rand() * g.B, rand() * g.B, rand() * g.B);
    move.push((rand() * 2 - 1) * DRIFT, (rand() * 2 - 1) * DRIFT, g.B);
    rgb.push(...g.rgb[Math.floor(rand() * g.rgb.length)]);
    look.push(lerp(...g.size, rand()), lerp(...g.b, rand()), rand(), g.kind);
  }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3));
  geo.setIndex([0, 1, 2, 2, 1, 3]);
  for (const [k, a, n] of [['aBase', base, 3], ['aMove', move, 3], ['aRgb', rgb, 3], ['aLook', look, 4]]) geo.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(a), n));
  geo.instanceCount = N;
  const uniforms = { uOff: { value: 0 }, uVel: { value: 0 }, uTime: { value: 0 }, uPx: { value: 1.5 }, uK: { value: 0 }, uLit: { value: 1 },
    uPodH: { value: 0 }, uRes: { value: new THREE.Vector2(800, 500) }, uSun: { value: SPACE.SUN.clone().normalize() }, uPod: { value: new THREE.Vector4() } };
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: DEBRIS_VS, fragmentShader: DEBRIS_FS, uniforms,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  mesh.frustumCulled = false;
  return { mesh, u: uniforms };
}

const fmt = h => h < 1e4 ? `${Math.round(h).toLocaleString('en-US')} m` : h < 1e6 ? `${(h / 1000).toFixed(1)} km` : `${Math.round(h / 1000).toLocaleString('en-US')} km`;

// ---------- the leg ----------

// mw is Midway (station.js), body the Castle (castle.js), far the far scene and fov the map camera's.

export function upper(mw, body, far, fov) {
  const ALT = body.alt, H0 = HS + mw.berths.up.berth, H1 = ALT + body.dockY, L = H1 - H0;

  // Station Up's mouth, 30 m above its berth (station.js: UP_V 92, MOUTH at 122).

  const MW_MOUTH = mw.berths.up.berth + 30;

  // Height runs on a logit curve of the distance s climbed from Station Up's berth, ln((s + 1) / (L + 1 - s)), through
  // keyed times: a creep off the berth, a fast run to the halfway point at MID, so Earth shrinks from 17° to 12° while
  // the view still looks down, then a steady factor per second to the Castle, and a creep into the terminal's berth.

  const KEYS = [[DEPART, 0], [2.8, 6], [3.9, 60], [5, 320], [6.3, 1800], [7.8, 9e3], [8.9, 6e4], [10, 1e6], [11, 6e6], [MID, L / 2],
    [15, L - 9e6], [18.5, L - 3.5e6], [22, L - 1.15e6], [25.2, L - 4e5], [27, L - 1e5], [28.6, L - 3e4], [30.2, L - 9e3], [31.8, L - 2600], [33.4, L - 500],
    [34.9, L - 60], [36, L - 5], [DOCKED, L]];
  const logit = s => Math.log(s + 1) - Math.log(L + 1 - s);
  const f = monotone(KEYS.map(k => k[0]), KEYS.map(k => logit(k[1])));
  const heightAt = t => H0 + clamp((L + 2) / (1 + Math.exp(-f(t))) - 1, 0, L);

  // ---------- layers ----------

  // A stop's layer: body holds the stop itself and line its stretch of tether. k fades the body out as it shrinks
  // below a few pixels and q squeezes its highlights; at k 1 and q 0 the body draws straight into the frame, depth
  // and all.

  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(fov, innerWidth / innerHeight, .5, 4.5e4);
  const layer = () => ({ body: new THREE.Scene(), line: new THREE.Scene(), cam: new THREE.PerspectiveCamera(fov, 1, 1, 1e5), on: false, d: 0, k: 1, q: 0 });
  const C = layer(), M = layer();

  // The pod's layer and Midway's each get a sun as Midway's explorer has it. The Castle brings its own rig.

  for (const [s, sky] of [[scene, .3], [M.body, .45]]) {
    const sun = new THREE.DirectionalLight(0xfff0dc, 2.2);
    sun.position.copy(SPACE.SUN).multiplyScalar(1000);
    s.add(sun, new THREE.HemisphereLight(0x33476e, 0x1a1208, sky));
  }

  // The stops draw inside the pod layer's render, before its own meshes: the farther first. A stop far off draws
  // into rt, which mix lays over the frame.

  const flat = new THREE.Scene(), flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mix = new THREE.ShaderMaterial({ ...MIX, uniforms: { tMap: { value: null }, uK: { value: 1 }, uQ: { value: 0 } }, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mix);
  quad.frustumCulled = false;
  flat.add(quad);
  const _s = new THREE.Vector2(), _cc = new THREE.Color();
  let rt = null, warm = true;

  // Sizes rt to the frame's target, clears it and leaves it bound. Returns the target to go back to.

  function target(r) {
    const to = r.getRenderTarget();
    if (to) _s.set(to.width, to.height); else r.getDrawingBufferSize(_s);
    if (!rt) rt = new THREE.WebGLRenderTarget(_s.x, _s.y, { type: THREE.HalfFloatType });
    else if (rt.width !== _s.x || rt.height !== _s.y) rt.setSize(_s.x, _s.y);
    r.getClearColor(_cc);
    const a = r.getClearAlpha();
    r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.clear(); r.setClearColor(_cc, a);
    return to;
  }
  function blend(r, l) {
    const to = target(r);
    r.render(l.body, l.cam);
    r.setRenderTarget(to);
    mix.uniforms.tMap.value = rt.texture; mix.uniforms.uK.value = l.k; mix.uniforms.uQ.value = l.q;
    r.render(flat, flatCam);
  }
  function draw(r, l) {
    if (!l.on) return;
    const whole = l.k >= 1 && l.q <= 0;
    if (whole) r.render(l.body, l.cam);
    r.render(l.line, l.cam);
    if (!whole && l.k > 0) blend(r, l);
    r.clearDepth();
  }

  // On a leg's first frame every shader and the target the ride needs are built, so none stalls it later. The
  // stops show for it, so their lights count.

  function prime(r) {
    const vis = [body.group.visible, mw.group.visible, deb.mesh.visible];
    body.group.visible = mw.group.visible = deb.mesh.visible = true;
    for (const l of [C, M]) for (const s of [l.body, l.line]) r.compile(s, l.cam);
    r.compile(scene, cam);
    r.compile(pod, C.cam, C.body);
    r.compile(flat, flatCam);
    if (far.scene) r.compile(far.scene, far.camera ?? cam);
    [body.group.visible, mw.group.visible, deb.mesh.visible] = vis;
    r.setRenderTarget(target(r));
  }

  scene.onBeforeRender = r => {
    const ac = r.autoClear;
    r.autoClear = false;
    const to = r.getRenderTarget();
    if (to) _r.set(to.width, to.height); else r.getDrawingBufferSize(_r);
    r.getDrawingBufferSize(_b);
    deb.u.uRes.value.copy(_r);
    deb.u.uPx.value = Math.max(1.5 * _r.y / _b.y, 1.25 * _r.y / innerHeight);
    if (warm) { warm = false; prime(r); }
    if (C.d >= M.d) { draw(r, C); draw(r, M); } else { draw(r, M); draw(r, C); }
    r.autoClear = ac;
  };

  // ---------- the tether ----------

  // Round the pod, through Midway and up into the terminal, the climb's ribbon. On the glide out the explorer's own
  // tether takes over in the Castle's layer, so the explorer starts on the same picture. The swap happens while the
  // camera sits in the pod facing across the bay, with the tether out of view.

  const nRib = ribbon(), mRib = ribbon(), cRib = ribbon(), runMarks = marks(H0, H1);
  scene.add(nRib.group); M.line.add(mRib.group); C.line.add(cRib.group);
  const cLine = typeof MW.tether === 'function' ? MW.tether(-ALT, Math.min(body.tether?.to ?? ANCHOR, 70000e3 - ALT), ALT) : null;
  if (cLine) { cLine.mesh.visible = false; C.line.add(cLine.mesh); }

  // ---------- the pod ----------

  // The climb's climber. While the rider is inside, the shell hides. Its lights burn
  // brighter once the camera is off, so the pod still reads in the bay from a few hundred meters.

  const pod = new THREE.Group(), shell = new THREE.Group();
  const podBody = new THREE.MeshStandardMaterial({ color: 0x2a313e, metalness: .7, roughness: .42, flatShading: true });
  const podLit = new THREE.MeshBasicMaterial({ vertexColors: true });
  shell.add(new THREE.Mesh(POD.body, podBody), new THREE.Mesh(POD.lit, podLit));
  pod.add(shell);
  scene.add(pod);

  // ---------- size on screen ----------

  // A stop's width on screen in pixels: radius R seen from distance d. A stop fades out between 3 px and 1 px, as a
  // real station shrinks out of sight, so it never sparkles below a pixel. Under 40 px its highlights squeeze
  // harder (squeeze), so its lamps stay specks and never bloom into a glow bigger than the stop.

  const px = (R, d) => R / d / Math.tan(cam.fov * D / 2) * innerHeight;
  const MW_R = new THREE.Box3().setFromObject(mw.group).getBoundingSphere(new THREE.Sphere()).radius;
  const squeeze = (q, w) => Math.max(q, 1.5 * (1 - smooth(w, 10, 40)));

  // ---------- pods on the heavy track ----------

  // The terminal's beanpod, clamps toward the rails, its lit bands tinted for its rail, with lamps on its nose and
  // tail a few meters wide. A soft trail follows it past the rider, as long as 1/60 s of that run and
  // never under 40 m from the eye. The two rails run from Station Up's mouth to the terminal's: slim, pale metal, so
  // they read as track.

  const dotTex = dot(), BP = beanpod(THREE, RGB, 7.8, 13.65), passBody = new THREE.MeshStandardMaterial({ color: 0xaeb6c0, metalness: .5, roughness: .45 });
  const trailTex = trail(), TRAIL_GEO = new THREE.PlaneGeometry(1, 1);
  const passers = PASS.map(p => {
    const g = new THREE.Group(), lit = new THREE.MeshBasicMaterial({ vertexColors: true });
    const lamp = (c, w) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      s.scale.setScalar(w);
      return s;
    };
    const nose = lamp(new THREE.Color(), p.lamp), tail = lamp(new THREE.Color(2.6, .35, .25), .7 * p.lamp);
    g.add(new THREE.Mesh(BP.body, passBody), new THREE.Mesh(BP.lit, lit), nose, tail);
    const streak = new THREE.Mesh(TRAIL_GEO, new THREE.MeshBasicMaterial({ map: trailTex, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    g.visible = streak.visible = false;
    scene.add(g, streak);
    return { ...p, g, lit, nose, tail, streak, rail: null, len: 0 };
  });

  // Puts a pod on a rail and dresses it for it: 'up' for a slingshot, 'down' for a cargo pod.

  function dress(p, rail) {
    const k = LOOK[rail], up = rail === 'up' ? 1 : -1;
    p.rail = rail; p.len = 2 * BP.h * k.s;
    p.g.scale.setScalar(k.s);
    p.g.rotation.y = -Math.atan2(k.at[1], k.at[0]);
    for (const o of [p.g, p.streak]) o.position.set(k.at[0], 0, k.at[1]);
    p.lit.color.setRGB(...k.tint);
    p.nose.material.color.setRGB(...k.tint).multiplyScalar(2.5);
    p.nose.visible = p.tail.visible = k.lamps;
    p.nose.position.y = up * (BP.h + 1.5); p.tail.position.y = -up * (BP.h + 1.5);
    p.streak.material.color.setRGB(...k.tint).multiplyScalar(.6);
    p.streak.scale.x = 1.6 * BP.r * k.s;
  }
  // The rails glow enough that a shaded face reads as dark steel, not as a black line beside the other rail.

  const rails = new THREE.Group(), railMat = new THREE.MeshStandardMaterial({ color: 0x8a939e, roughness: .45, metalness: .5, emissive: 0x4a5560 });
  for (const z of RAIL.z) { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), railMat); m.position.set(RAIL.x, 0, z); m.scale.set(.7, 1, .7); rails.add(m); }
  scene.add(rails);

  // ---------- debris ----------

  // The pieces stream past from a little above Midway's mouth to a little below the terminal's. dOff is how far the
  // boxes have scrolled, and dT the ride time it was last stepped at.

  const deb = debris();
  deb.u.uPod.value.set(PODC.x, PODC.y, PODC.z, POD.r); deb.u.uPodH.value = POD.h - POD.r;
  scene.add(deb.mesh);
  const _r = new THREE.Vector2(), _b = new THREE.Vector2();
  let dOff = 0, dT = null;

  // ---------- camera ----------

  // During the ride the rider's view is a function of time alone, so the ride down runs the same views backwards. It
  // never rolls, so the explorer's orbit can take over from it.

  const euler = new THREE.Euler(0, 0, 0, 'YXZ'), view = { pitch: 0, yaw: 0 };
  function look(t) {
    let pitch = lerp(BAY, LOW, ease((t - DEPART - .3) / 4.4)), yaw = lerp(BACK + SIDE, YD, ease((t - DEPART - .3) / 3.2));
    if (t > TURN0) {
      const s = sweep((t - TURN0) / TURN);
      pitch = lerp(pitch, ZENITH, s);
      yaw = lerp(yaw, BACK, lead(s));
    }
    const dock = ease((t - DOCKED + 1.8) / 2.4);
    view.pitch = lerp(pitch, DOCK, dock); view.yaw = yaw + DOCK_SIDE * dock;
    return view;
  }
  function pose(t, h) {
    if (t > GLIDE) return glide(t);
    look(t);
    cam.position.copy(IN);
    shell.visible = false;
    cam.quaternion.setFromEuler(euler.set(view.pitch, view.yaw, 0));
    return cam;
  }

  // ---------- the glide ----------

  // After docking the view backs out of the pod through its glass, drops out of the dock mouth to about 400 m below
  // the terminal, looking up at the rock overhead, and swings out and round to the Castle's home view. On the way down
  // the same path runs backwards from wherever the visitor left the orbit. Both curves run in castle meters through
  // the same number of points, so each aim belongs to the point it is seen from. The camera moves along the path by
  // arc length on a timing curve with no jumps in speed. glideTo(pos, quat) sets the far end; with no pose it is home.

  const path = new THREE.CatmullRomCurve3([], false, 'centripetal'), aims = new THREE.CatmullRomCurve3([], false, 'centripetal');
  const _p = new THREE.Vector3(), _a = new THREE.Vector3(), _f = new THREE.Vector3(), _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  let goal = null, goalNew = false, built = 0, roll = 0, timing = null, span = END - GLIDE;
  function glideTo(pos = null, quat = null) {
    goal = pos && { pos: pos.clone(), quat: quat.clone() };
    goalNew = !!pos;
    built = 0;
    if (goal) build();
  }

  // A point is clear when it stands well off the rock and outside the terminal's hanging bulk (INVENTED bounds:
  // 700 m round the tether, from the dock mouth up).

  const rockR = p => body.rock.radius(_f.copy(p).normalize());
  const clearOf = p => p.length() > rockR(p) * 1.12 + 120 && !(Math.hypot(p.x, p.z) < 700 && p.y > body.mouth - 60);

  // From a, under the terminal, to b, the far end: a straight swing when the line keeps clear of the rock, else an arc
  // round the center in the plane of both ends, at least SAFE out.

  const SAFE = 4200;
  function route(a, b, la, lb, pts, tgt) {
    let ok = true;
    for (let i = 1; i < 32 && ok; i++) ok = clearOf(_v.lerpVectors(a, b, i / 32));
    if (ok) {
      const via = a.clone().lerp(b, .4);
      via.y -= 120;
      pts.push(via); tgt.push(la.clone().lerp(lb, .45));
      return;
    }
    const n = new THREE.Vector3().crossVectors(a, b);
    if (n.lengthSq() < 1e-3) n.set(1, 0, 0).cross(a);
    n.normalize();
    const ang = a.angleTo(b), steps = Math.max(2, Math.ceil(ang / (20 * D)));
    for (let k = 1; k <= steps; k++) {
      const u = k / steps, p = a.clone().normalize().applyAxisAngle(n, ang * u).multiplyScalar(Math.max(lerp(a.length(), b.length(), u), SAFE));
      for (let i = 0; i < 20 && !clearOf(p); i++) p.multiplyScalar(1.1);
      if (k === steps && p.distanceTo(b) < 1) break;
      pts.push(p); tgt.push(la.clone().lerp(lb, u));
    }
  }

  // The path backs out of the pod on the berth's old line (BACK + SIDE), clear of the tether and the bay's walls,
  // while the first aim matches the docked view.

  function build() {
    let pos, lookAt;
    if (goal) {
      pos = goal.pos;
      _f.set(0, 0, -1).applyQuaternion(goal.quat);
      const flat = _f.x * _f.x + _f.z * _f.z, s = flat > 1e-4 ? clamp(-(pos.x * _f.x + pos.z * _f.z) / flat, 60, 12000) : 900;
      lookAt = pos.clone().addScaledVector(_f, s);
      roll = new THREE.Euler().setFromQuaternion(goal.quat, 'YXZ').z;
    } else {
      const v = MW.homeView(body, cam.aspect);
      lookAt = new THREE.Vector3(v.px, v.py, v.pz);
      pos = new THREE.Vector3(Math.sin(v.pol) * Math.cos(v.az), Math.cos(v.pol), Math.sin(v.pol) * Math.sin(v.az)).multiplyScalar(v.dist).add(lookAt);
      roll = 0;
    }
    built = cam.aspect;
    const dock = body.dockY, mouth = body.mouth, at = (v, y) => v.clone().setY(v.y + y);
    const eye = at(IN, dock), podc = at(PODC, dock);
    const ahead = new THREE.Vector3(0, 0, -1).applyEuler(euler.set(DOCK, BACK + DOCK_SIDE, 0));
    const back = new THREE.Vector3(0, 0, 1).applyEuler(euler.set(0, BACK + SIDE, 0)), out = (r, y) => back.clone().multiplyScalar(r).setY(y);
    const below = out(260, mouth - 400), overhead = new THREE.Vector3(0, mouth + 1200, 0);
    const pts = [eye, at(podc, -8).addScaledVector(back, 28), out(36, mouth - 36), below];
    const tgt = [eye.clone().addScaledVector(ahead, 20), podc.clone(), podc.clone(), overhead];
    route(below, pos, overhead, lookAt, pts, tgt);
    pts.push(pos.clone()); tgt.push(lookAt);
    path.points = pts; aims.points = tgt;

    // Timing: the first three stretches by hand, the rest by the log of their lengths, and a cubic between with
    // the camera at rest at both ends. From a visitor's view the far stretch takes 1.5 s close by and at most 4 s
    // from deep space, so the glide spans less than GLIDE to END and the ride down starts later (start()).

    const n = pts.length, per = 60, full = END - GLIDE, near = .38 * full;
    let far = .62 * full;
    if (goal) {
      let farLen = 0;
      for (let i = 4; i < n; i++) farLen += pts[i].distanceTo(pts[i - 1]);
      far = clamp(1.25 * Math.log2(1 + farLen / 1500), 1.5, 4);
    }
    span = near + far;
    path.arcLengthDivisions = per * (n - 1);
    path.updateArcLengths();
    const ls = path.getLengths(), sig = pts.map((_, i) => ls[i * per] / ls[ls.length - 1]), tau = [0, .1, .2, .38].map(v => v * full / span);
    const w = [];
    for (let i = 4; i < n; i++) w.push(Math.log2(1 + pts[i].distanceTo(pts[i - 1]) / 12));
    const wSum = w.reduce((a, b) => a + b, 0);
    for (let i = 4, acc = 0; i < n; i++) { acc += w[i - 4]; tau.push((near + far * acc / wSum) / span); }
    timing = monotone(tau, sig, [0, 0]);
  }

  // The glass shell clears as the camera nears it, so it never fills the view as a solid wall. A goal in the
  // residents' view rolls in over the end of the glide.

  function glide(t) {
    if (!built || (!goal && built !== cam.aspect)) build();
    const tau = clamp((t - GLIDE) / span, 0, 1), u = path.getUtoTmapping(clamp(timing(tau), 0, 1));
    path.getPoint(u, _p); aims.getPoint(u, _a);
    cam.position.copy(_p).setY(_p.y - body.dockY);
    cam.quaternion.setFromRotationMatrix(_m.lookAt(_p, _a, UP));
    if (roll) cam.quaternion.multiply(_q.setFromAxisAngle(Z, roll * smooth(tau, .55, 1)));
    const off = Math.hypot(Math.hypot(cam.position.x - PODC.x, cam.position.z - PODC.z), Math.max(0, Math.abs(cam.position.y - PODC.y) - (POD.h - POD.r)));
    const k = smooth(off, POD.r + 26, POD.r + 40);
    shell.visible = k > 0;
    for (const m of [podBody, podLit]) { m.transparent = k < 1; m.opacity = k; m.depthWrite = k === 1; }
    return cam;
  }

  // ---------- holds ----------

  // While the leg runs, Station Up's outbound lane (2) keeps the rider's berth clear at Midway, and the terminal's
  // lanes keep it clear at the Castle. Each lets go once the pod is well away. Midway's lane lets go two seconds late
  // at the end of a ride down, so no climber rises into the berth while the rider's pod leaves it. The terminal's lanes
  // run on the Castle's clock, Midway's on now. On arrival the Castle's explorer takes over the terminal's hold. A
  // leg left early (cancel, skip) lets go of a stop when that stop's explorer next steps it, on the explorer's clock.

  let midHeld = false, castleHeld = false, lastNow = 0, lastT = null, dir = 1;
  function hold(on, now = lastNow) {
    if (on) { mw.hold(true, now, 2); body.hold?.(true, castleT); midHeld = castleHeld = true; return; }
    if (midHeld) mw.hold(false, now, 2);
    if (castleHeld) body.hold?.(false, castleT);
    midHeld = castleHeld = false;
  }
  function release(t, now) {
    if (dir > 0 && midHeld && t > DEPART + 3) { mw.hold(false, now, 2); midHeld = false; }
    if (dir < 0 && castleHeld && t < DOCKED - 6) { body.hold?.(false, castleT); castleHeld = false; }
    if (dir < 0 && midHeld && t <= 0) { mw.hold(false, now + 2, 2); midHeld = false; }
  }

  // ---------- the Castle's clock ----------

  // The Castle's movers run on the explorer's time, seconds since the visitor set off for the Castle. A ride up
  // starts it at 0; a ride down carries on from the explorer's last frame, which the wrapper below records. The
  // ride steps both stops through the originals, so any call to the wrappers comes from elsewhere.

  const tick = body.update, mwTick = mw.update;
  let seen = 0, castleT = 0, epoch = null, fresh = true;
  body.update = (t, dt, c) => {
    seen = t;
    if (castleHeld) { body.hold?.(false, t); castleHeld = false; }
    return tick(t, dt, c);
  };
  mw.update = (t, ...rest) => {
    if (midHeld) { mw.hold(false, t, 2); midHeld = false; }
    return mwTick(t, ...rest);
  };

  // ---------- each frame ----------

  // Moves the three layers to height h, fits each depth range to what it holds and steps the movers. Returns the
  // exposure: the Castle's eye adaptation, which at Midway gives Midway's own value.

  let glare = 0;
  const box = p => Math.max(0, Math.hypot(p.x, p.z) - 600, body.mouth - 20 - p.y);
  function update(t, now, h, dt) {
    if (fresh) {
      fresh = false; dir = t < END / 2 ? 1 : -1;
      if (dir > 0) epoch = now - t; else { epoch = null; castleT = seen; }
    } else if (t !== lastT) dir = t > lastT ? 1 : -1;
    lastT = t; lastNow = now;
    castleT = epoch !== null ? now - epoch : castleT + dt;
    const v = far.update(cam, h + cam.position.y, cam.position.x, cam.position.z), out = t > GLIDE;

    // The Castle, in castle meters, while its rock is more than a pixel wide (px); until 20 km its lights stay
    // squeezed. The depth range follows the nearest surface, as the explorer's does. Within
    // 9 km of the mouth it starts at 3% of that distance, so the heavy track's pods only clip in the last moment
    // before they pass, and the terminal keeps centimeter depth precision. It never starts past the Castle's stretch
    // of tether, 20 km ahead.

    const cc = C.cam;
    cc.position.copy(cam.position).setY(cam.position.y + h - ALT);
    cc.quaternion.copy(cam.quaternion);
    cc.fov = cam.fov; cc.aspect = cam.aspect;
    const cp = cc.position, dC = cp.length(), fit = Math.min(body.nearest(cp), box(cp));
    C.d = dC; C.on = dC < 4e7;
    const wC = C.w = px(dC - body.nearest(cp), dC);
    C.k = smooth(wC, 1, 3); C.q = squeeze(.5 * smooth(dC, 2e4, 1.5e5), wC);
    body.group.visible = C.k > 0;
    cc.near = out
      ? clamp(Math.min(fit, Math.max(0, cam.position.distanceTo(PODC) - POD.h)) * .3, .5, 400)
      : clamp(fit * (body.mouth - cp.y < 9000 ? .03 : .3), .5, 1.5e4);
    cc.far = Math.max(4e5, dC + 1e5);
    cc.updateProjectionMatrix(); cc.updateMatrixWorld();

    // The Castle's tether: while riding, from the top of the pod's ribbon (or the dock mouth) to the anchor; on the
    // glide, the explorer's.

    if (cLine) { cLine.mesh.visible = out; cLine.update(now); }
    const cBottom = out ? ANCHOR - 2e5 : Math.max(ANCHOR - 2e5, Math.min(body.mouth, h - ALT + 2e4));
    cRib.set(cBottom, out && cLine ? cBottom : ANCHOR, ALT, 0);
    if (body.group.visible) tick(castleT, dt, cc);

    // Midway, in station meters, while it is more than a pixel wide (px), squeezed from 15 km on. The same rule keeps the depth range at 0.5 m along Station Up's lanes.

    const mc = M.cam;
    mc.position.copy(cam.position).setY(cam.position.y + h - HS);
    mc.quaternion.copy(cam.quaternion);
    mc.fov = cam.fov; mc.aspect = cam.aspect;
    const mp = mc.position, dM = mp.length();
    M.d = dM; M.on = !out && dM < 1.2e7;
    const wM = M.w = px(MW_R, dM);
    M.k = smooth(wM, 1, 3); M.q = squeeze(.5 * smooth(dM, 1.5e4, 9e4), wM);
    mw.group.visible = M.on && M.k > 0;
    mc.near = clamp(.3 * (dM - 8500), .5, 1.5e4);
    mc.far = dM + 4e4;
    mc.updateProjectionMatrix();
    mRib.set(-2e4, clamp(h - HS - 2e4, MW_MOUTH, MW_MOUTH + 2e5), HS, 0);
    if (mw.group.visible) mwTick(now);

    // The pod and the ribbon and rails round it, from Station Up's mouth to the terminal's. On the glide the Castle's
    // layer draws the tether, so the terminal hides it where it should.

    const y0 = Math.max(-2e4, HS - h + MW_MOUTH), y1 = out ? y0 : Math.min(2e4, ALT - h + body.mouth);
    nRib.set(y0, y1, ...runMarks(h, dt));
    rails.visible = y1 > y0 + 1;
    for (const m of rails.children) { m.position.y = (y0 + y1) / 2; m.scale.y = Math.max(1, y1 - y0); }
    if (out) { if (pod.parent !== C.body) C.body.add(pod); pod.position.set(0, body.dockY, 0); } else if (pod.parent !== scene) { scene.add(pod); pod.position.set(0, 0, 0); }
    podLit.color.setScalar(1 + 1.6 * smooth(cam.position.distanceTo(PODC), 30, 200));

    // Each passing pod on the rail that runs the rider's way, at its height, and its trail behind it, head on the pod,
    // turned to face the eye. Pods show only along the rails and fade into either mouth.

    const rail = dir > 0 ? 'up' : 'down', yb = HS - h + MW_MOUTH, yt = ALT - h + body.mouth;
    for (const p of passers) {
      if (p.rail !== rail) dress(p, rail);
      const y = IN.y - p.v * (t - p.t);
      const fade = (1 - smooth(Math.abs(y), 2500, 4000)) * smooth(y - yb, 60, 300) * (1 - smooth(y, yt - 400, yt - 120));
      const on = fade > .01 && !out;
      p.g.visible = on; p.streak.visible = on && LOOK[rail].lamps;
      if (!on) continue;
      p.g.position.y = y;
      p.nose.material.opacity = p.tail.material.opacity = fade;
      const len = Math.min(p.v / 60, 2 * p.len), at = LOOK[rail].at, dx = cam.position.x - at[0], dz = cam.position.z - at[1];
      p.streak.position.y = y + dir * len / 2;
      p.streak.scale.y = -dir * len;
      p.streak.rotation.y = Math.atan2(dx, dz);
      p.streak.material.opacity = .5 * fade * smooth(Math.hypot(dx, dz, cam.position.y - y), 40, 90);
    }

    // The debris scrolls by its pace times the ride time stepped, so the ride down runs it backwards. The pace
    // follows the log of the ride's speed: 80 m/s at a crawl, 600 m/s from 100 km/s up.

    const rate = (heightAt(t + .05) - heightAt(t - .05)) / .1, pace = lerp(80, 600, smooth(Math.log10(rate + 1), 2.5, 5));
    if (dT !== null) dOff += pace * (t - dT);
    dT = t;
    const du = deb.u;
    du.uOff.value = dOff; du.uVel.value = dir * pace; du.uTime.value = now; du.uLit.value = .3 + .7 * v.sun;
    du.uK.value = out ? 0 : smooth(-yb, 1500, 6000) * smooth(yt, 1500, 6000);
    deb.mesh.visible = du.uK.value > .002;

    // How deep the camera is in a dock bay, from 0 outside to 1 inside, where the bloom must calm down.

    glare = Math.max(
      1 - smooth(Math.hypot(mp.x, mp.z, mp.y - (mw.berths.up.berth - 10)), 50, 220),
      1 - smooth(Math.hypot(cp.x, cp.z, cp.y - (body.dockY - 10)), 50, 220));
    release(t, now);
    return body.exposure(cc, v.sun);
  }

  return {
    name: 'upper', bottom: 'midway', top: 'castle', scene, cam, END, TOP: GLIDE, BEATS, DOWN, glide: true,
    heightAt, pose, glideTo, glideEnd: () => GLIDE + span, update, hold,

    // The explorer takes the camera, the pod and the terminal's hold.

    arrival() {
      pose(END, heightAt(END));
      castleHeld = false;
      return { pos: cam.position.clone().setY(cam.position.y + body.dockY), quat: cam.quaternion.clone(), pod };
    },

    // Puts the stops and the pod back into the layers, since the explorers take them. A ride up glides to home and
    // starts the Castle's clock at 0; a ride down starts from the pose glideTo was given just before and carries on
    // the explorer's clock.

    stage() {
      C.body.add(body.group); body.group.position.set(0, 0, 0); body.group.visible = true;
      M.body.add(mw.group); mw.group.position.set(0, 0, 0); mw.group.visible = true;
      scene.add(pod); pod.position.set(0, 0, 0); pod.visible = true;
      if (!goalNew) { goal = null; built = 0; }
      castleT = goalNew ? seen : 0;
      goalNew = false; fresh = true; lastT = null; warm = true; dOff = 0; dT = null;
    },
    bloom(t, o) {
      const m = smooth(t, GLIDE, END);
      for (const k in BLOOM.ride) o[k] = lerp(lerp(BLOOM.ride[k], BLOOM.bay[k], glare), BLOOM.castle[k], m);
      o.strength *= lerp(HALO.far, 1, smooth(Math.max(C.w ?? 1e9, M.w ?? 0), 40, 160));
    },
    hud: (t, d, h) => (d > 0
      ? (t >= DOCKED ? 'Docked at the Castle' : t > DEPART ? `Castle in ${fmt(H1 - h)}` : 'Docked at Midway Station Up')
      : (t <= DEPART ? 'Docked at Midway Station Up' : t < DOCKED ? `Midway in ${fmt(h - H0)}` : 'Docked at the Castle')),
  };
}
