// The Castle's light, in castle space (see castle.js): the sun, a cool Moon fill, a weak sky, two point lights, the
// static sun shadow map and eye adaptation.
//
// The sun shadow map is one orthographic depth render along SUN, made once after the build from every static mesh.
// sunVis(castlePos, n) reads it with 2×2 hardware PCF taps. patch(material) puts it into a standard material's
// directional light whose direction is the sun's, so the Moon fill and the sky stay as they are. Positions reach the
// shader in view space and turn into castle space by uCastleView, which a hook in the group sets every frame. So the
// lookup stays exact while the group sits 3.4e7 m off the origin during the ride.
//
// Casters: every visible opaque lit Mesh in the group when render() runs, except InstancedMesh, ShaderMaterial and
// meshes that move. userData.static = true makes any visible mesh cast (static instanced dressing, shader-lit rock).
// userData.casts = false or userData.moves = true keeps a mesh out. Movers still read the map, so a ship in a shadowed
// cavern goes dark.

import * as THREE from 'three';
import * as space from '../space.js';

const D = Math.PI / 180;
const SUN = space.SUN.clone().normalize();

const MOON = space.MOON.clone().normalize();

// ---------- shadow uniforms and GLSL ----------

// uCastleShadowK: x 1 while the Castle renders and the map exists, y normal offset in meters, z half a texel in map
// units, w depth bias.

export const shadowUniforms = {
  uCastleShadow: { value: null },
  uCastleShadowMat: { value: new THREE.Matrix4() },
  uCastleShadowK: { value: new THREE.Vector4(0, 0, 0, 0) },
};

// sunVis gives 1 in sunlight and 0 in the sun shadow. Points off the map read as lit. n is the geometric normal in
// castle space; it need not be unit length, and a zero normal only drops the offset.

export const shadowChunk = /* glsl */`
uniform highp sampler2DShadow uCastleShadow;
uniform mat4 uCastleShadowMat;
uniform vec4 uCastleShadowK;
float sunVis(vec3 castlePos, vec3 n) {
  if (uCastleShadowK.x < .5) return 1.;
  vec3 p = (uCastleShadowMat * vec4(castlePos + n * uCastleShadowK.y, 1.)).xyz;
  if (any(lessThan(p, vec3(0.))) || any(greaterThan(p, vec3(1.)))) return 1.;
  float z = p.z - uCastleShadowK.w, h = uCastleShadowK.z;
  return .25 * (texture(uCastleShadow, vec3(p.xy + vec2(-h, -h), z)) + texture(uCastleShadow, vec3(p.xy + vec2(h, -h), z))
    + texture(uCastleShadow, vec3(p.xy + vec2(-h, h), z)) + texture(uCastleShadow, vec3(p.xy + vec2(h, h), z)));
}
`;

// ---------- patch ----------

// uCastleView maps view space to castle space for the current camera. uCastleSun is SUN in castle space.

const viewUniforms = { uCastleView: { value: new THREE.Matrix4() }, uCastleSun: { value: SUN.clone() } };

// Lunar-Lambert for regolith: (1-L)·μ0 + L·2μ0/(μ0+μ), μ0 = N·L, μ = N·V, both clamped at 0. lunarScale is that over
// μ0, the factor on a light's color before the Lambert term. It stays finite: the sum's floor bounds it by 2L/1e-3,
// and μ0 ≤ 1e-3 then caps the light at 2L.

export const lunarChunk = /* glsl */`
float lunarScale(vec3 n, vec3 l, vec3 v, float L) {
  float mu0 = max(dot(n, l), 0.), mu = max(dot(n, v), 0.);
  return (1. - L) + L * 2. / max(mu0 + mu, 1e-3);
}
`;

const lit = lunar => THREE.ShaderChunk.lights_fragment_begin
    .replace('IncidentLight directLight;', `IncidentLight directLight;
  vec3 castleSunV = normalize(transpose(mat3(uCastleView)) * uCastleSun);
  float castleVis = dot(nonPerturbedNormal, castleSunV) > 0. ? sunVis((uCastleView * vec4(geometryPosition, 1.)).xyz, mat3(uCastleView) * nonPerturbedNormal) : 1.;`)
    .replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );
		if (dot(directLight.direction, castleSunV) > .995) directLight.color *= castleVis;${lunar == null ? '' : `
		directLight.color *= lunarScale(geometryNormal, directLight.direction, geometryViewDir, ${lunar.toFixed(3)});`}`);

const BASE_KEY = THREE.Material.prototype.customProgramCacheKey;

// Adds the sun shadow to a lit built-in material (Lambert, Phong, Standard, Physical, Toon). lunar: L turns the
// directional lights into Lunar-Lambert, for rock (L ≈ .5). Keeps any earlier onBeforeCompile. Safe to call twice.
// A clone needs its own patch, since Material.clone drops onBeforeCompile.

const patched = new WeakSet();
export function patch(m, { lunar = null } = {}) {
  if (!m || patched.has(m) || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshToonMaterial)) return m;
  patched.add(m);
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey === BASE_KEY ? () => prev.toString() : m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (shader, renderer) => {
    prev.call(m, shader, renderer);
    if (!shader.fragmentShader.includes('#include <lights_fragment_begin>')) return console.warn('light.patch: no lights_fragment_begin', m.name);
    Object.assign(shader.uniforms, shadowUniforms, viewUniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `uniform mat4 uCastleView;\nuniform vec3 uCastleSun;\n${shadowChunk}${lunar == null ? '' : lunarChunk}\nvoid main() {`)
      .replace('#include <lights_fragment_begin>', lit(lunar));
  };
  m.customProgramCacheKey = () => `${key()}|castleSun${lunar ?? ''}`;
  m.needsUpdate = true;
  return m;
}

// ---------- far lamps ----------

// Lamps keep a floor of a pixel or more, so they read from the explorer's views. Past FAR.value meters from the eye
// their light falls with the square of the distance, as a real lamp's does once it is far smaller than a pixel. So
// the ride up sees a faint rock first, and its lamps come up as it nears. FAR is the uniform itself; the tuning
// panel's Castle tab sets it.

export const FAR = { value: 12000 };
const farChunk = /* glsl */`
uniform float uCastleFar;
float castleFar() { float k = uCastleFar * gl_FragCoord.w; return min(k * k, 1.); }
`;

// Adds the fade to an additive lamp material: a ShaderMaterial whose main() closes its fragment shader, a
// MeshBasicMaterial or a PointsMaterial. Safe to call twice.

const faded = new WeakSet();
export function far(m) {
  if (!m || faded.has(m)) return m;
  faded.add(m);
  if (m.isShaderMaterial) {
    const fs = m.fragmentShader, end = fs.lastIndexOf('}');
    if (end < fs.indexOf('void main')) return console.warn('light.far: main() does not close the shader', m.name), m;
    m.fragmentShader = `${farChunk}${fs.slice(0, end)}  gl_FragColor.rgb *= castleFar();\n${fs.slice(end)}`;
    m.uniforms.uCastleFar = FAR;
  } else {
    const prev = m.onBeforeCompile, key = m.customProgramCacheKey === BASE_KEY ? () => prev.toString() : m.customProgramCacheKey.bind(m);
    m.onBeforeCompile = (shader, renderer) => {
      prev.call(m, shader, renderer);
      if (!shader.fragmentShader.includes('#include <opaque_fragment>')) return console.warn('light.far: no opaque_fragment', m.name);
      shader.uniforms.uCastleFar = FAR;
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `${farChunk}void main() {`)
        .replace('#include <opaque_fragment>', 'outgoingLight *= castleFar();\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => `${key()}|castleFar`;
  }
  m.needsUpdate = true;
  return m;
}

// ---------- rig ----------

// The point lights, at most two. Districts may move them while they build (castle space). Positions are INVENTED
// defaults: the shuttle port's amber slot (θ 104°, φ 150°) and the terminal's dock mouth under the anchor.

const dirAt = (θ, φ) => new THREE.Vector3(Math.sin(θ * D) * Math.cos(φ * D), -Math.cos(θ * D), Math.sin(θ * D) * Math.sin(φ * D));
export const points = {
  port: new THREE.PointLight(0xffbe7a, 600, 460, 1),
  dock: new THREE.PointLight(0xdfe8ff, 1.2e4, 600, 2),
};
points.port.position.copy(dirAt(104, 150)).multiplyScalar(2650);
points.dock.position.set(0, -2850, 0);
points.port.name = 'castle port light';
points.dock.name = 'castle dock light';

// shadow.on switches the map off and on, for A/B checks.

export const shadow = { on: true };
let castleGroup = null;
const _inv = new THREE.Matrix4();

export function rig(group) {
  castleGroup = group;
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.2), moon = new THREE.DirectionalLight(0x9db4ff, .15);
  sun.name = 'castle sun'; moon.name = 'castle moon';
  sun.position.copy(SUN).multiplyScalar(1e4);
  moon.position.copy(MOON).multiplyScalar(1e4);

  // A directional light aims at its target's world position, so the targets ride with the group.

  sun.target.position.set(0, 0, 0);
  moon.target.position.set(0, 0, 0);
  const sky = new THREE.HemisphereLight(0x33476e, 0x1a1208, .3);
  sky.name = 'castle sky';

  // Two hooks that draw nothing. The first renders before every opaque mesh: it sets uCastleView for the camera of
  // this render and turns the map on. The second renders after every transparent mesh and turns the map off, so a
  // patched material drawn without the Castle (a part shared with Midway) never reads a stale view matrix.

  const hook = (order, on) => {
    const h = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, transparent: !on }));
    h.geometry.setAttribute('position', new THREE.Float32BufferAttribute([], 3));
    h.name = 'castle light hook';
    h.frustumCulled = false;
    h.renderOrder = order;
    h.userData.casts = false;
    h[on ? 'onBeforeRender' : 'onAfterRender'] = on ? (r, s, camera) => {
      viewUniforms.uCastleView.value.copy(_inv.copy(group.matrixWorld).invert()).multiply(camera.matrixWorld);
      shadowUniforms.uCastleShadowK.value.x = +(shadowUniforms.uCastleShadow.value !== null && shadow.on);
    } : () => { shadowUniforms.uCastleShadowK.value.x = 0; };
    return h;
  };
  group.add(sun, sun.target, moon, moon.target, sky, points.port, points.dock, hook(-1e9, true), hook(1e9, false));
  return { sun, moon, sky, points };
}

// ---------- shadow map ----------

export const stats = {};

// Renders the sun shadow map from the group's static meshes. size defaults to group.userData.quality: 4096 on high,
// 2048 otherwise. Call once after the build, and again only if static geometry changes. With wait, the casters draw
// in batches of about BATCH vertices, each after await wait(), so no single task uploads the whole Castle.

let target = null;
const BATCH = 4e5;
export async function render(renderer, group = castleGroup, { size, wait = null } = {}) {
  if (!renderer || !group) return;
  const t0 = Date.now(), q = group.userData.quality ?? 'high';
  const N = Math.min(size ?? (q === 'high' ? 4096 : 2048), renderer.capabilities.maxTextureSize);
  group.updateMatrixWorld(true);

  // Proxies share the casters' geometry, with their matrices relative to the group, so the map is in castle space
  // wherever the group sits.

  const scene = new THREE.Scene(), local = new THREE.Matrix4();
  let tris = 0, casters = 0;
  group.traverseVisible(o => {
    if (!o.isMesh || o.userData.casts === false || o.userData.moves) return;
    const m = o.material;
    if (Array.isArray(m) ? !m.some(x => x.visible) : !m.visible || m.transparent) return;
    const lit = !m.isMeshBasicMaterial && !m.isShaderMaterial && !m.isPointsMaterial;
    if (!o.userData.static && (!lit || o.isInstancedMesh || o.isSkinnedMesh)) return;
    local.identity();
    for (let p = o; p && p !== group; p = p.parent) local.premultiply(p.matrix);
    let proxy;
    if (o.isInstancedMesh) {
      proxy = new THREE.InstancedMesh(o.geometry, m, o.count);
      proxy.instanceMatrix = o.instanceMatrix;
    } else proxy = new THREE.Mesh(o.geometry, m);
    proxy.matrixAutoUpdate = false;
    proxy.matrix.copy(local);
    proxy.frustumCulled = false;
    scene.add(proxy);
    casters++;
    const g = o.geometry, n = g.index ? g.index.count : g.attributes.position?.count ?? 0;
    tris += n / 3 * (o.isInstancedMesh ? o.count : 1);
  });
  scene.updateMatrixWorld(true);

  // The light camera looks down -SUN. The map fits the casters' bounds across the light, at most ±4.2 km, so the
  // texels stay as small as the Castle allows.

  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2);
  cam.position.copy(SUN).multiplyScalar(2e4);
  cam.up.set(0, 0, 1);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld(true);
  const box = new THREE.Box3(), b = new THREE.Box3(), toLight = cam.matrixWorldInverse;
  for (const p of scene.children) {
    if (p.isInstancedMesh) { p.computeBoundingBox(); b.copy(p.boundingBox); } else {
      if (!p.geometry.boundingBox) p.geometry.computeBoundingBox();
      b.copy(p.geometry.boundingBox);
    }
    if (!b.isEmpty()) box.union(b.applyMatrix4(p.matrixWorld).applyMatrix4(toLight));
  }
  const R = 4200, pad = 40;
  cam.left = Math.max(box.min.x - pad, -R); cam.right = Math.min(box.max.x + pad, R);
  cam.bottom = Math.max(box.min.y - pad, -R); cam.top = Math.min(box.max.y + pad, R);
  cam.near = Math.max(1, -box.max.z - pad); cam.far = -box.min.z + pad;
  cam.updateProjectionMatrix();

  // 16-bit depth suffices over a few km with these biases. The color target is the smallest the target allows.

  if (!target || target.width !== N) {
    target?.dispose();
    const depth = new THREE.DepthTexture(N, N, THREE.UnsignedShortType);
    depth.compareFunction = THREE.LessEqualCompare;
    depth.minFilter = depth.magFilter = THREE.LinearFilter;
    target = new THREE.WebGLRenderTarget(N, N, { depthTexture: depth, format: THREE.RedFormat, type: THREE.UnsignedByteType, generateMipmaps: false });
  }
  scene.overrideMaterial = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  const batches = [[]];
  let verts = 0;
  for (const p of scene.children) {
    const n = p.geometry.attributes.position?.count ?? 0;
    if (wait && verts + n > BATCH && batches.at(-1).length) { batches.push([]); verts = 0; }
    batches.at(-1).push(p);
    verts += n;
  }
  for (const [i, batch] of batches.entries()) {
    if (wait) await wait();
    for (const p of scene.children) p.visible = false;
    for (const p of batch) p.visible = true;
    const prev = renderer.getRenderTarget(), clip = renderer.localClippingEnabled, auto = renderer.autoClear;
    renderer.localClippingEnabled = false;
    renderer.autoClear = false;
    renderer.setRenderTarget(target);
    if (!i) renderer.clear();
    renderer.render(scene, cam);
    renderer.setRenderTarget(prev);
    renderer.autoClear = auto;
    renderer.localClippingEnabled = clip;
  }
  scene.overrideMaterial.dispose();

  // Shadow matrix: castle space to [0, 1]³. The normal offset is 1.5 texels; the depth bias about half a meter.

  const texel = Math.max(cam.right - cam.left, cam.top - cam.bottom) / N, depthSpan = cam.far - cam.near;
  shadowUniforms.uCastleShadow.value = target.depthTexture;
  shadowUniforms.uCastleShadowMat.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  shadowUniforms.uCastleShadowK.value.set(1, 1.5 * texel, .5 / N, .5 / depthSpan);
  Object.assign(stats, { size: N, casters, batches: batches.length, tris: Math.round(tris), texel: +texel.toFixed(2), span: [cam.right - cam.left, cam.top - cam.bottom, depthSpan].map(Math.round), ms: Date.now() - t0 });
  return stats;
}

// ---------- eye adaptation ----------

// adapt holds the last exposure, the star opacity hint and the share of rock in view that is sunlit.

export const adapt = { exposure: null, stars: .25, lit: 1, cover: 0, last: null };

// A 16×10 grid of rays meets the rock's base ellipsoid. When the rock fills the view and little of it is sunlit,
// exposure eases up toward 1.3 and the stars toward .6; with the sunlit face in view, back to the explorer's value.

const A = new THREE.Vector3(2400, 2700, 2100), GX = 16, GY = 10;
const _cm = new THREE.Matrix4(), _o = new THREE.Vector3(), _d = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3();

function survey(cam) {
  _cm.copy(cam.matrixWorld);
  if (castleGroup) _cm.premultiply(_inv.copy(castleGroup.matrixWorld).invert());
  _o.setFromMatrixPosition(_cm);
  _a.copy(_o).divide(A);
  const c = _a.dot(_a) - 1;
  let hits = 0, lit = 0;
  for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
    _d.set((i + .5) / GX * 2 - 1, (j + .5) / GY * 2 - 1, .5).applyMatrix4(cam.projectionMatrixInverse).normalize().transformDirection(_cm);
    _b.copy(_d).divide(A);
    const aa = _b.dot(_b), bb = _a.dot(_b), disc = bb * bb - aa * c;
    if (disc < 0) continue;
    const t = c > 0 ? (-bb - Math.sqrt(disc)) / aa : (-bb + Math.sqrt(disc)) / aa;
    if (t <= 0) continue;
    hits++;
    if (c <= 0) continue;
    _n.copy(_d).multiplyScalar(t).add(_o).divide(A).divide(A).normalize();
    if (_n.dot(SUN) > .06) lit++;
  }
  return { cover: hits / (GX * GY), lit: hits ? lit / hits : 1 };
}

export function exposure(cam, sun = 1) {
  const base = THREE.MathUtils.lerp(1, .95, sun);
  if (!cam) return base;
  const { cover, lit } = survey(cam);
  const k = THREE.MathUtils.smoothstep(cover, .04, .2) * (1 - THREE.MathUtils.smoothstep(lit, .08, .4));
  const goal = THREE.MathUtils.lerp(base, 1.3, k), stars = THREE.MathUtils.lerp(.25, .6, k);
  const now = performance.now() / 1000, dt = adapt.last == null ? Infinity : THREE.MathUtils.clamp(now - adapt.last, 0, .25);
  const f = 1 - Math.exp(-dt / .4);
  adapt.last = now;
  adapt.exposure = adapt.exposure == null ? goal : adapt.exposure + (goal - adapt.exposure) * f;
  adapt.stars = adapt.stars + (stars - adapt.stars) * (dt === Infinity ? 1 : f);
  adapt.cover = cover; adapt.lit = lit;
  return adapt.exposure;
}
