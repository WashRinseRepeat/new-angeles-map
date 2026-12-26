// The rock's shaders: the ground chunks, the boulders and the section walls of a box cut. All work in castle space,
// which is the rock's object space. Light comes from the scene's lights: the directional light along uSun is the
// sun, with Lunar-Lambert and the sun shadow map; every other light is a plain fill.
//
// shadow is light.js's chunk that defines float sunVis(vec3 castlePos, vec3 n).

const COMMON = /* glsl */`
uniform vec3 uSun;
uniform sampler2D uDetail;
uniform vec4 uLook;      // rock reflectance, fill gain, specular, cap
uniform vec4 uEdge;      // crest glint, sunlit rim, outline rim, distance in meters where far shading is full
uniform vec4 uShine;     // GGX a (roughness to the fourth), cap on the grazing boost, bump depth, far roughening
uniform vec4 uMatte;     // lunar share L, detail at range, ridge and cavity contrast, warm ridges and cool hollows
uniform float uGrain;    // grain contrast
uniform vec3 uBump;      // bump shadow strength, the detail map's height per unit of its stored slope, shadow depth
uniform float uShadowLift; // meters a point rises before it asks for the sun, more than the shadow mesh's error
uniform vec3 uCutMin[4];
uniform vec3 uCutMax[4];
uniform int uCutN;
uniform mat4 modelViewMatrix;
uniform vec3 ambientLightColor;
#if NUM_DIR_LIGHTS > 0
struct DirectionalLight { vec3 direction; vec3 color; };
uniform DirectionalLight directionalLights[NUM_DIR_LIGHTS];
#endif
#if NUM_HEMI_LIGHTS > 0
struct HemisphereLight { vec3 direction; vec3 skyColor; vec3 groundColor; };
uniform HemisphereLight hemisphereLights[NUM_HEMI_LIGHTS];
#endif
#if NUM_POINT_LIGHTS > 0
struct PointLight { vec3 position; vec3 color; float distance; float decay; };
uniform PointLight pointLights[NUM_POINT_LIGHTS];
#endif

float pow2(float x) { return x * x; }
float pow4(float x) { x *= x; return x * x; }
float pow5(float x) { return pow4(x) * x; }
vec3 safe(vec3 v) { return v * inversesqrt(max(dot(v, v), 1e-12)); }

float hash3(vec3 p) {
  uvec3 q = uvec3(ivec3(floor(p)) + 32768) * uvec3(1597334673u, 3812015801u, 2798796415u);
  uint n = (q.x ^ q.y ^ q.z) * 1597334673u;
  return float(n >> 8) * (1. / 16777216.);
}

bool inCut(vec3 p) {
  for (int i = 0; i < 4; i++) if (i < uCutN && all(greaterThan(p, uCutMin[i])) && all(lessThan(p, uCutMax[i]))) return true;
  return false;
}

// The detail map from three sides. Returns its height and grit, and adds its slope to g as a gradient in space.

vec2 detail(vec3 p, vec3 w, float k, inout vec3 g) {
  vec4 x = texture2D(uDetail, p.zy), y = texture2D(uDetail, p.xz), z = texture2D(uDetail, p.xy);
  vec2 dx = x.rg * 2.008 - 1.008, dy = y.rg * 2.008 - 1.008, dz = z.rg * 2.008 - 1.008;
  g += k * (vec3(0., dx.y, dx.x) * w.x + vec3(dy.x, 0., dy.y) * w.y + vec3(dz.x, dz.y, 0.) * w.z);
  return x.ba * w.x + y.ba * w.y + z.ba * w.z;
}

// Small craters below the mesh's reach: one sphere per cell of a grid in space. Where the ground cuts a sphere, it
// dips toward the sphere's center. Returns the shade inside the bowl and adds the slope to g.

float pits(vec3 p, float cell, float k, inout vec3 g) {
  vec3 q = p / cell, id = floor(q);
  float h = hash3(id);
  if (h > .34) return 0.;
  vec3 c = id + .5 + (vec3(hash3(id + 11.), hash3(id + 23.), hash3(id + 37.)) - .5) * .4;
  float r = .07 + .23 * hash3(id + 51.) * hash3(id + 51.), t = length(q - c) / r;
  if (t > 1.4) return 0.;
  vec3 dir = (q - c) / max(length(q - c), 1e-4);
  float deep = .5 + hash3(id + 71.), slope = t < 1. ? 3.2 * t * (1. - .55 * t * t) : -3.6 * (1.4 - t) * (t - .86);
  g += k * .3 * deep * slope * dir;
  return k * deep * (t < 1. ? (1. - t * t) : 0.);
}

// A small crater's height in meters at p, below the ground inside and a low lip at the rim. It integrates the
// slope pits() lays on the normal, so the shadow march sees the same bowl the light does.

float pitH(vec3 p, float cell, float k) {
  vec3 q = p / cell, id = floor(q);
  if (k <= 0. || hash3(id) > .34) return 0.;
  vec3 c = id + .5 + (vec3(hash3(id + 11.), hash3(id + 23.), hash3(id + 37.)) - .5) * .4;
  float r = .07 + .23 * hash3(id + 51.) * hash3(id + 51.), t = length(q - c) / r;
  if (t > 1.4) return 0.;
  float t2 = t * t, rise = t < 1. ? 1.6 * t2 - .44 * t2 * t2 : 1.2 * t2 * t - 4.068 * t2 + 4.3344 * t - .3064;
  return k * .3 * (.5 + hash3(id + 71.)) * r * cell * (rise - 1.0813);
}

// The bumps' height in meters at p: the 211 m and 26 m detail on the side of the triplanar map that faces the
// ground most (axis 0 x, 1 y, 2 z), and the 41 m craters. k1, k2 and kp are their slope gains. Heights true to the
// normals' slopes are low, a few meters per 30 m bump, so they shade only a sun under about 10 degrees; uBump.z
// deepens them for the march alone. The march runs in branches that differ per pixel, so it picks its mip levels
// lod from the pixel's size instead of from derivatives. A height that cannot pass need, a height over uBump.z, comes
// back without its crater, which costs most.

float bumpH(vec3 p, int axis, float k1, float k2, float kp, vec2 lod, float need) {
  vec2 u = axis == 0 ? p.zy : axis == 1 ? p.xz : p.xy;
  float h = k1 * 211. * textureLod(uDetail, u / 211., lod.x).b;
  if (k2 > 0.) h += k2 * 26.3 * textureLod(uDetail, u / 26.3, lod.y).b;
  h *= uBump.y;
  return uBump.z * (kp > 0. && h + .436 * kp > need ? h + pitH(p, 41., kp) : h);
}

// How much sun the bumps leave P: a march from P toward the sun along the ground's plane, in steps from 2 m to about
// 100 m. Ground that rises above the sun's line casts a shadow, soft by a tenth of a meter per meter of distance.
// top is the greatest height the bumps can reach (a crater's lip is .436 kp), so a step whose sun line passes over it
// is skipped, and so are the steps after full shade. The loop keeps a fixed count, which Apple's GPUs run faster.

float bumpShadow(vec3 P, vec3 G, vec3 w, float k1, float k2, float kp, float pixel) {
  float up = dot(uSun, G);
  if (uBump.x <= 0. || up <= 0. || k1 + k2 + kp <= 0.) return 1.;
  vec3 t = uSun - G * up;
  float tl = length(t);
  if (tl < 1e-3) return 1.;
  t /= tl;
  int axis = w.x > w.y && w.x > w.z ? 0 : w.y > w.z ? 1 : 2;
  float n = float(textureSize(uDetail, 0).x);
  vec2 lod = log2(max(pixel * n / vec2(211., 26.3), 1.));
  float top = uBump.z * (uBump.y * (k1 * 211. + k2 * 26.3) + .436 * kp), rise = up / tl, s = 2., occ = 0.;
  float h0 = bumpH(P, axis, k1, k2, kp, lod, -1e9);
  for (int i = 0; i < 6; i++) {
    float need = h0 + (rise + occ * .1) * s;
    if (occ < 1. && top > need) occ = max(occ, (bumpH(P + t * s, axis, k1, k2, kp, lod, need / max(uBump.z, 1e-3)) - h0 - rise * s) / (s * .1));
    s *= 2.2;
  }
  return 1. - uBump.x * smoothstep(0., 1., occ);
}

// Sunlight follows Lunar-Lambert, (1-L)·μ0 + L·2μ0/(μ0+μ) with L from uMatte.x. L 0 is Lambert, which shades every
// bump; L 1 is Lommel-Seeliger, the flat, bright-limbed regolith of the Moon. The sum is floored, so nothing divides
// by zero.

// The light a rock surface sends to the eye. P and N in castle space, S the point that asks for the sun, G the
// unbent normal, V the view-space position, alb the albedo, ao the sky it sees, gloss the specular share, edge the
// crest mask, crinkle the rim's flecks, flood the baked lamp light. Crests catch the sun as fine bright lines and the
// outline takes a cool rim, as in the sourcebook art.
//
// The specular is GGX with Schlick's Fresnel (against its value at a right angle to the sun) and Smith's visibility.
// It fades where the eye looks along the sun, because regolith hides its own glints there: sun-facing ground seen
// from the sun's side stays charcoal.

const vec3 COOL = vec3(.72, .86, 1.);

// The slope variance of the detail that faded out with distance. The highlight widens by it, so far rock turns
// rough rather than glossy (Toksvig). Each fragment shader sets it before shade(). bumpK holds bumpShadow's k1, k2
// and kp and bumpW its side weights, for a shader that defines BUMPS. shade() asks for the bumps' shadow only where
// the sun shadow map leaves some sun.

float lostSlope = 0.;
#ifdef BUMPS
vec3 bumpK = vec3(0.), bumpW = vec3(0.);
float bumpPixel = 1.;
#endif
const vec3 AXES2 = vec3(2400. * 2400., 2700. * 2700., 2100. * 2100.);

vec3 shade(vec3 P, vec3 S, vec3 N, vec3 G, vec3 V, vec3 alb, float ao, float gloss, float edge, float crinkle, vec3 flood) {
  mat3 toView = mat3(modelViewMatrix);
  vec3 n = safe(toView * N), gv = safe(toView * G), v = safe(-V), sunV = safe(toView * uSun), e = safe(toView * (P / AXES2));
  float dist = length(V), mu = max(dot(n, v), 0.), grazing = (1. - max(dot(gv, v), 0.)) * (.55 + .45 * smoothstep(300., 3000., dist));
  vec3 direct = vec3(0.), fill = ambientLightColor, spec = vec3(0.), glow = vec3(0.);
#if NUM_DIR_LIGHTS > 0

  // The loop only gathers the sun's color, so the costly sun terms compile once, not once per light.

  vec3 c = vec3(0.);
  for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
    vec3 l = directionalLights[i].direction;
    if (dot(l, sunV) > .995) c += directionalLights[i].color;
    else fill += directionalLights[i].color * max(dot(n, l), 0.) * smoothstep(-.06, .08, dot(gv, l)) * ao;
  }
  float g0 = dot(gv, sunV), face = smoothstep(-.06, .08, g0), vis = 0.;
  if (face > 0.) vis = sunVis(S + G * uShadowLift + uSun * (uShadowLift * .5), G) * face;
#ifdef BUMPS
  if (vis > 0. && dist < 14000.) vis *= bumpShadow(P, G, bumpW, bumpK.x, bumpK.y, bumpK.z, bumpPixel);
#endif

  // The mesh normal carries the flat lunar half and the bent normal the Lambert half, so fine bumps shade softly
  // even where the sun rakes the ground.

  if (vis > 0.) {
    float mu0 = dot(n, sunV), nl = max(mu0, 0.), soft = smoothstep(-.3, .2, mu0), ls = max(g0, 0.) / max(max(g0, 0.) + max(dot(gv, v), 0.), 1e-3) * soft;
    direct += c * (((1. - uMatte.x) * nl + uMatte.x * 2. * ls) * vis * mix(1., ao, .6));
    vec3 hv = safe(sunV + v);
    float nh = max(dot(n, hv), 0.), a = min(uShine.x + uShine.w * lostSlope, 1.), q = nh * nh * (a - 1.) + 1., d = a / (3.1416 * q * q);
    float fr = min((.04 + .96 * pow5(1. - max(dot(v, hv), 0.))) / .0402, uShine.y), k = .12;
    float sm = nl / (nl * (1. - k) + k) * .25 / (mu * (1. - k) + k);
    spec += c * (d * fr * sm * smoothstep(.97, .75, dot(sunV, v)) * vis * gloss);
    glow += c * ((edge * smoothstep(-.1, .35, g0) * uEdge.x + pow4(grazing) * nl * uEdge.y) * vis);
  }
#endif
#if NUM_HEMI_LIGHTS > 0
  for (int i = 0; i < NUM_HEMI_LIGHTS; i++) fill += mix(hemisphereLights[i].groundColor, hemisphereLights[i].skyColor, .5 + .5 * dot(n, hemisphereLights[i].direction)) * ao;
#endif
#if NUM_POINT_LIGHTS > 0
  for (int i = 0; i < NUM_POINT_LIGHTS; i++) {
    vec3 d = pointLights[i].position - V;
    float len = max(length(d), 1.), cut = pointLights[i].distance > 0. ? pow2(max(1. - pow4(len / pointLights[i].distance), 0.)) : 1.;
    if (cut > 0.) direct += pointLights[i].color * cut / max(pow(len, pointLights[i].decay), .01) * max(dot(n, d / len), 0.) * ao;
  }
#endif

  // The rim: bumps seen edge-on near the outline of the base ellipsoid, lit or dark, from a few km out. crinkle
  // breaks it into flecks, so it reads as crumpled rock catching a cool light.

  glow += vec3(pow4(1. - mu) * smoothstep(.8, .97, 1. - abs(dot(e, v))) * smoothstep(3000., 8000., dist) * crinkle * uEdge.z);
  vec3 col = alb * uLook.x * (direct + fill * uLook.y + flood * ao) + (spec * uLook.z + glow) * COOL;
  col = min(col, vec3(uLook.w));
  return all(greaterThanEqual(col, vec3(0.))) ? col : vec3(0.);
}

// Albedo from the surface marks. tone: -1 weathered, 0 plain, 1 fresh. wall: the share of fresh-cut face.

vec3 rockColor(float tone, float pond, float wall) {
  vec3 c = vec3(.84, .94, 1.1) * (1. + .4 * tone);
  c = mix(c, vec3(.95, 1., 1.1) * 1.35, smoothstep(.3, 1., tone) * .7);
  c = mix(c, vec3(.7, .72, .76), pond);
  return mix(c, vec3(1.2, 1.22, 1.25), wall * .6);
}
`;

export const chunkVertex = /* glsl */`
attribute vec4 aA;
attribute vec4 aB;
attribute float aSkirt;
varying vec3 vPos;
varying vec3 vNor;
varying vec3 vView;
varying vec4 vA;
varying vec4 vB;
varying float vSkirt;
void main() {
  vPos = position; vNor = normal; vA = aA; vB = aB; vSkirt = aSkirt * 64.;
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  vView = mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

// cut adds the box cut's discard. It lives in a program of its own, because a discard keeps the GPU from skipping
// hidden ground.

export const chunkFragment = (shadow, cut) => /* glsl */`
#define BUMPS
varying vec3 vPos;
varying vec3 vNor;
varying vec3 vView;
varying vec4 vA;
varying vec4 vB;
varying float vSkirt;
${shadow}
${COMMON}
void main() {
  ${cut ? 'if (inCut(vPos)) discard;' : ''}
  vec3 G = safe(vNor), w = G * G * G * G, g = vec3(0.);
  w /= w.x + w.y + w.z;
  float dist = length(vView), ao = vA.x, cav = vA.y * 2. - 1., tone = vA.z * 2.008 - 1.008, pond = vA.w, cutK = vB.x;
  float pixel = length(fwidth(vPos)) * .7;

  // A cut's steep faces are fresh rock with all their grain. Its floors are a little smoother.

  float tilt = 1. - dot(G, safe(vPos)), wall = cutK * smoothstep(.2, .5, tilt);
  float rough = (1. - .85 * pond) * (1. - .3 * (cutK - wall)), f2 = 1. - smoothstep(700., 2200., dist), f3 = 1. - smoothstep(90., 260., dist);

  // Three scales of the detail map, then two of small craters. Far off the largest scale fades too, so the facets
  // and the big craters carry the shape.

  float f1 = 1. - .75 * (1. - uMatte.y) * smoothstep(uEdge.w * .4, uEdge.w, dist), reach = 1. + 4. * uMatte.y;
  f2 = 1. - smoothstep(700. * reach, 2200. * reach, dist);
  vec2 d1 = detail(vPos / 211., w, .65 * rough * f1, g);
  vec2 d2 = vec2(.5), d3 = vec2(.5);
  if (f2 > 0.) d2 = detail(vPos / 26.3, w, rough * f2, g);
  if (f3 > 0.) d3 = detail(vPos / 3.17, w, (.4 + .6 * rough) * f3, g);
  float pit = 0.;
  if (dist < 2600. * reach) pit += pits(vPos, 41., (1. - smoothstep(900. * reach, 2600. * reach, dist)) * (1. - .7 * cutK), g);
  if (dist < 420.) pit += pits(vPos + 7.7, 6.7, (1. - smoothstep(140., 420., dist)) * (1. - .7 * cutK), g);
  vec3 N = safe(G - uShine.z * (g - G * dot(g, G)));

  // Albedo: weathering and fresh ejecta from the mesh, grain from the detail map. Ridges catch the light, creases
  // hold shadow. Crest glints are a pixel or two wide: they need a crest sharp on screen, fade in from 400 m, break
  // into flecks on the detail map and stay off steep walls.

  float grain = pow(mix(1., .78 + .44 * d1.x, rough * f1) * mix(1., .8 + .4 * d2.x, f2 * rough) * mix(1., .75 + .5 * d3.y, f3), uGrain);
  float ridge = smoothstep(.08, .55, cav), crease = smoothstep(.06, .6, -cav);
  float edge = smoothstep(.25, .8, cav) * rough * smoothstep(.03, .12, fwidth(cav)) * smoothstep(400., 2500., dist) * mix(smoothstep(.42, .6, d1.x), smoothstep(.5, .66, d2.x), f2) * (1. - smoothstep(.3, .6, tilt));
  vec3 alb = rockColor(tone, pond, wall) * grain * (1. + .25 * uMatte.z * ridge * rough) * (1. - min(.45 * uMatte.z, .9) * crease) * (1. - .35 * pit);

  // Warm ridges and cool hollows, as in painted asteroids: raised ground on the large detail turns tan, creases blue.

  alb *= mix(vec3(1.), vec3(1.45, 1.05, .68), uMatte.w * (.35 + .65 * ridge) * smoothstep(.3, .7, d1.x));
  alb *= mix(vec3(1.), vec3(.82, .95, 1.18), uMatte.w * crease);
  float bk = uShine.z * uShine.z, kp = dist < 2600. * reach ? (1. - smoothstep(900. * reach, 2600. * reach, dist)) * (1. - .7 * cutK) : 0.;
  bumpK = vec3(.65 * rough * f1, rough * f2, kp) * uShine.z; bumpW = w; bumpPixel = pixel;
  lostSlope = .3 * bk * (pow2(.65 * rough * (1. - f1)) + pow2(rough * (1. - f2)) + pow2((.4 + .6 * rough) * (1. - f3)));
  float gloss = (.45 + .9 * ridge + .3 * max(tone, 0.)) * (1. - .7 * pond) * (.6 + .8 * d1.y);
  vec3 flood = vB.yzw * vB.yzw * 8.;

  // A skirt hangs under the ground. It asks for the sun from the edge it hangs from, or it would show as a dark
  // stitch along the seam between two levels.

  gl_FragColor = vec4(shade(vPos, vPos + safe(vPos) * vSkirt, N, G, vView, alb, ao * (1. - min(.3 * uMatte.z, .8) * crease), gloss, edge, .3 + 1.4 * smoothstep(.35, .75, d1.x), flood), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// Boulders: one low mesh per class. Each instance bends it by a smooth field of its own seed and shaves three
// slightly bent flats off it, so every boulder is a different rounded stone. Normals come from the bent shape a step
// to each side. Small ones shrink to nothing with distance. instanceColor holds [occlusion at its foot, tone, seed].

export const boulderVertex = /* glsl */`
attribute vec3 iFlood;
uniform vec2 uFade;      // distance over size where a boulder starts to shrink and where it is gone
uniform vec2 uRange;     // the same for the whole class, in meters
uniform float uFull;     // 1: shaved flats, normals from the shape; 0 (the smallest class): a lump with its own normal
uniform vec3 uCutMin[4];
uniform vec3 uCutMax[4];
uniform int uCutN;
varying vec3 vPos;
varying vec3 vView;
varying vec3 vMark;
varying vec3 vFlood;
varying vec3 vUp;
varying vec3 vNor;
varying vec3 vC;
float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec3 p) {
  vec3 i = floor(p), f = p - i;
  f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}

// The stone at a unit direction u: lumps from two scales of noise, then three planes shave flats off it. b bends the
// planes; it comes from one noise per vertex, so the flats curve gently.

vec3 stone(vec3 u, float seed, vec3 n0, vec3 n1, float b) {
  vec3 p = u * (.72 + .4 * noise(u * 1.6 + seed * 17.) + .16 * noise(u * 3.7 + seed * 5.));
  p -= n0 * max(0., dot(p, n0) - .55 - b);
  p -= n1 * max(0., dot(p, n1) - .62 + b);
  return p - n0.yzx * max(0., dot(p, n0.yzx) - .66 - b);
}
void main() {
  vec3 c = instanceMatrix[3].xyz, u = normalize(position);
  float seed = instanceColor.z, size = length(instanceMatrix[0].xyz) * 2.;
  vec3 n0 = normalize(vec3(hash(vec3(seed, 0., 1.)), hash(vec3(seed, 0., 2.)), hash(vec3(seed, 0., 3.))) - .5 + 1e-4);
  vec3 n1 = normalize(vec3(hash(vec3(seed, 1., 1.)), hash(vec3(seed, 1., 2.)), hash(vec3(seed, 1., 3.))) - .5 + 1e-4);
  vec3 p = u * (.9 + .3 * noise(u * 1.6 + seed * 17.)), nl = u;
  if (uFull > .5) {
    float b = .26 * noise(u * 3.3 + seed * 9.) - .13;
    vec3 t1 = normalize(cross(u, abs(u.y) < .9 ? vec3(0, 1, 0) : vec3(1, 0, 0))), t2 = cross(u, t1);
    p = stone(u, seed, n0, n1, b);
    nl = cross(stone(normalize(u + t1 * .04), seed, n0, n1, b) - p, stone(normalize(u + t2 * .04), seed, n0, n1, b) - p);
  }
  vNor = normalize(transpose(inverse(mat3(instanceMatrix))) * (dot(nl, u) < 0. ? -nl : nl));
  float d = length((modelViewMatrix * vec4(c, 1.)).xyz);
  float k = (1. - smoothstep(uFade.x, uFade.y, d / size)) * (1. - smoothstep(uRange.x, uRange.y, d));
  for (int i = 0; i < 4; i++) if (i < uCutN && all(greaterThan(c, uCutMin[i] - size)) && all(lessThan(c, uCutMax[i] + size))) k = 0.;
  vec4 wp = instanceMatrix * vec4(p * k, 1.);
  vPos = wp.xyz;
  vUp = vec3(dot(wp.xyz - c, normalize(c)) / max(size, .01), seed, size);
  vC = normalize(c);
  vMark = instanceColor;
  vFlood = iFlood;
  vec4 mv = modelViewMatrix * wp;
  vView = mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

export const boulderFragment = shadow => /* glsl */`
varying vec3 vPos;
varying vec3 vView;
varying vec3 vMark;
varying vec3 vFlood;
varying vec3 vUp;
varying vec3 vNor;
varying vec3 vC;
${shadow}
${COMMON}
void main() {
  vec3 G = safe(vNor), w = G * G * G * G, g = vec3(0.);
  w /= w.x + w.y + w.z;
  float dist = length(vView), size = vUp.z, near = 1. - smoothstep(90., 300., dist);
  vec3 q = vPos + vUp.y * 37.;
  vec2 d1 = detail(q / max(size * 1.7, 2.), w, .9, g);
  vec2 d2 = vec2(.5), d3 = vec2(.5);
  float pit = 0.;
  if (dist < 300.) {
    d2 = detail(q / 2.9, w, 1.1 * near, g);
    d3 = detail(q / .83, w, .5 * near, g);
    pit = pits(q, 1.9, near, g);
  }
  vec3 N = safe(G - uShine.z * (g - G * dot(g, G)));
  float foot = smoothstep(-.4, .05, vUp.x), ao = mix(vMark.x * .6, 1., foot);
  vec3 alb = rockColor(vMark.y, 0., 0.) * (.78 + .34 * d1.x) * (.85 + .3 * d2.y) * mix(1., .75 + .5 * d3.y, near) * (1. - .35 * pit);

  // A small stone asks for the sun from above itself and toward the sun, so a stone smaller than the shadow map's
  // texels takes the light of the ground it stands on instead of the shadow of its own bump. Large stones cast into
  // the map and ask from their surface.

  lostSlope = .3 * uShine.z * uShine.z * (pow2(1.1 * (1. - near)) + pow2(.5 * (1. - near)));
  vec3 S = vPos + (vC * .5 + uSun * .6) * size * (1. - smoothstep(5., 12., size));
  gl_FragColor = vec4(shade(vPos, S, N, G, vView, alb, ao, .25 + .3 * d1.y, 0., 1., vFlood), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// Section walls of a box cut: layered c-con with pale ice veins, lit from the eye so the cut reads on Farside too.
// aDepth is the depth under the surface.

export const sectionVertex = /* glsl */`
attribute float aDepth;
varying vec3 vPos;
varying vec3 vNor;
varying vec3 vView;
varying float vDepth;
void main() {
  vPos = position; vDepth = aDepth; vNor = normal;
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  vView = mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

export const sectionFragment = /* glsl */`
uniform sampler2D uDetail;
uniform mat4 modelMatrix;
varying vec3 vPos;
varying vec3 vNor;
varying vec3 vView;
varying float vDepth;
float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
void main() {
  vec3 a = abs(vNor);
  vec2 uv = a.x > .5 ? vPos.zy : a.y > .5 ? vPos.xz : vPos.xy;
  vec4 t1 = texture2D(uDetail, uv / 310.), t2 = texture2D(uDetail, uv / 37.), t3 = texture2D(uDetail, uv / 5.3);

  // Beds lie across a tilted axis and bend with the detail map. Each bed has its own shade and thickness.

  float s = dot(vPos, normalize(vec3(.22, .95, .2))) / 11. + (t1.b - .5) * 2.4 + (t2.b - .5) * .5, bed = floor(s), f = s - bed;
  float shade = .6 + .7 * mix(hash1(bed), hash1(bed + 1.), smoothstep(.8, 1., f)) + .14 * (t3.a - .5) + .1 * (t2.a - .5), seam = smoothstep(.08, 0., f);
  vec3 col = vec3(.05, .049, .051) * shade * (1. - .5 * seam);
  col = mix(col, vec3(.085, .068, .052), step(.8, hash1(bed + 7.)) * .7);
  col = mix(col, vec3(.02, .02, .022), step(.86, hash1(bed + 3.)) * .8);

  // Pale ice veins follow one level set of the detail height, in a few beds only. Dust lies in the top meters.

  float v1 = abs(t1.b - .5 + (t2.b - .5) * .15), vein = (1. - smoothstep(.003, .01, v1)) * step(.45, hash1(bed + 11.));
  float fleck = step(.985, t3.b) * step(.6, t2.a);
  col = mix(col, vec3(.3, .36, .4), clamp(vein * .85 + fleck * .5, 0., 1.));
  col = mix(col, vec3(.1, .095, .09), 1. - smoothstep(.5, 4., vDepth));
  float lit = .55 + .45 * abs(dot(normalize(mat3(viewMatrix) * mat3(modelMatrix) * vNor), normalize(vView)));
  col *= lit * (1. - .3 * smoothstep(30., 200., vDepth));
  gl_FragColor = vec4(all(greaterThanEqual(col, vec3(0.))) ? col : vec3(0.), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
