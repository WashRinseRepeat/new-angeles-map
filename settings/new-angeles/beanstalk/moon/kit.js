// The parts every building of the colony is made of, and the one material they share. A landmark file in land/ gets a
// kit K and adds shapes to it. The kit merges them into one mesh, so a landmark costs one draw call plus one per near
// layer, instanced set and moving part, and one each for its thin wires, glass, signs, holo signs and point lights if it
// has any. Meters, world axes: x east, y up, z south. yaw turns a shape clockwise from above; a shape's front faces
// (-sin yaw, 0, cos yaw), so yaw 0 faces south. face(dx, dz) gives the yaw that faces a direction.
//
// Look options of every shape:
//   color  hex, sRGB          win   brightness of a grid of lit windows on the walls, 0 to 2
//   glow   brightness of the shape's own color, 0 to 6     gloss  0 matte dust to 1 polished metal
//   kind   0 plain, 1 load lamp (the shared wave), 2 metal panels with seams, 3 rough soil block,
//          4 plascrete (off-white panels, grime streaks under the seams, dirt at the skirt), 5 patched poor plascrete,
//          6 night light (glow mostly in earth light), 7 hazard stripes (color and black),
//          8 plascrete and 9 patched plascrete whose glow counts in earth light only and keeps their texture,
//          10 turned soil, as bright as the ground around it in both lights (color HUE.soil)
//   px     keeps a bar at least px device pixels wide at any distance (bar, sag, lattice, frame); gone: distance in m
//          past which it shrinks away, 0 never. Thin shapes draw as one extra mesh.
//
// Light: every lit() material takes lamp light from the ground's light pools (K.pool) on walls near the ground, and in
// earth light (light.uNight 1) more lit windows and a faint Earthlit rim. light.uWin scales windows, light.uGlass glass.
//
// Shapes (on K and on every near layer):
//   box drum bar beam spindle sag anchor lampBulb tie winch can hall trestle fin   the basics, see each below
//   dome(x, z, r, { type: 'geo'|'rib'|'hex', h, color, poor, collar, locks, ring, ringColor, win, y, yaw, ribs, seg })
//     an opaque plascrete dome on a collar wall. seg is its sides, fewer on small domes. Returns { x, z, y, top, apex, r, H }.
//   tube(points, r, { color, kind, rib, band, bandColor, windows, nodes, lift, plain })   a pressurized corridor on the
//     ground through [x, z] points, ribbed, with a lit band and hex junction nodes. rib 0 leaves the ribs out. plain does
//     too and has fewer sides, about a fifth of the triangles, for long corridors.
//   lock(x, z, yaw, { s, color, y })   an airlock module with hazard-striped doors, its door facing yaw.
//   pad(x, z, r, { color, h, mark: 'ring'|'cross'|'h'|'', paint, light: 'ruby'|'emerald'|'white'|hex, n, rate, y })
//     a landing pad with a painted mark and guide lights that chase round the rim. Returns the pad's top y.
//   frame(x, z, r, { h, ribs, rings, done, color, w, px, lamps })   an unfinished dome framework, done 0 to 1.
//   lattice(a, b, { w, r, color, px, sides })   a truss between two points.
//
// Layers (on K only, one mesh each per landmark):
//   glass(x, z, r, { h, ribs, rings, tint, glow, clouds, birds, pierce, collar, collarColor, collarKind, collarGlow, ribGlow,
//     win, y, long, bow, yaw })   a clear transplas
//     dome with ribs, collar, inner glow and a fade where it hides the inside from a close camera. pierce is a list of
//     [x, z, r] holes for towers. long stretches the footprint to a stadium: half the length of its straight axis,
//     which yaw turns from east and bow bends sideways. Returns { x, z, y, top, apex, r, H, axis }; axis(s, t) is the
//     [x, z] point s along the axis and t across it.
//   letters(text, { at, yaw, size, color, mode: 'plain'|'lit'|'holo', glow, flat, align, back, track, around })
//     a sign from the shared glyph atlas. Returns its width in m.
//   beacon(p, color, { size, mode: 'steady'|'blink'|'pulse'|'chase'|'flicker', rate, phase, gone, far, px })   a guide light
//     (gone, far and px in lights.js).
//   crew(x, z, r, { n, H, y, color })   work lights crawling over a dome (pass a dome()'s result as r for its shape).
//   slim(mat), slimOf(parts)   the thin-wire vertex code for a material of a landmark's own.
//
// Underground (on K only): deep parts take no sun, Earthlight, sky light or lamp pools and look the same in both light
// modes. A steady lamp shade from above shows their color, and glow and win work as above ground at night (kinds 6, 8
// and 9 always glow). Bake lamp light into the colors, or add it with emit.
//   deep()   a second set of shapes, one mesh plus one for its px bars, with letters() and beacon() of its own. Its
//     .group holds them, so a build can hide it or move it.
//   part(fill, { deep: true }), copies(fill, places, { deep: true })   a moving part and an instanced set down there.
//   again(seed, rest)   a second kit with a group of its own, for a part that builds after the colony.
//   deepLit(mat, o)   lit() for a material of a landmark's own. In emit, uNight is always 1.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SUNLIT, RM } from './ground.js';
import * as solid from './solid.js';
import { more, face } from './parts.js';
import { glassSet } from './glass.js';
import { signSet } from './letters.js';
import { lightSet } from './lights.js';

export { face };

const V = THREE.Vector3, TAU = Math.PI * 2, UP = new V(0, 1, 0), lerp = THREE.MathUtils.lerp;

export const HUE = {
  iron: 0x5a5c5e, basalt: 0x1d1e21, block: 0x77736b, tie: 0x4a4a32, foil: 0x9a9a96, chalk: 0xe6e2d8,
  amber: 0xffb561, lamp: 0xffa726, white: 0xfff4e0, red: 0xe5342b, dust: 0x8c8880, soil: 0x857f76,
  crete: 0xe2ddd1, patch: 0xa9a397, hazard: 0xf0b92a, rib: 0xc9ced2, paint: 0xd9d3c3, pad: 0x47484a,
  ruby: 0xff2a44, emerald: 0x2cff8a, violet: 0x9a5cff, nbn: 0xffd23a, napd: 0xbfd8ff, jinteki: 0xe0303a, bluesun: 0x3a8cff,
};

// The launch track fires every SHOT seconds. shot(t) is the time since the last one.

export const SHOT = 40, shot = t => ((t % SHOT) + SHOT) % SHOT;

// ---------- material ----------

const CELL = 'float cell(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }';

// Light uniforms (ground.js lightUniforms declares most of them in SUNLIT): uNight 0 in sunlight, 1 in earth light; uWin
// and uGlass scale windows and glass; uPoolK the lamp pools. The kit adds uTall, the drawing buffer's height in pixels,
// for thin wires and point lights, uDome (Lunacent's center x and z, the radius and height of its floor), and defaults
// for the rest.

export function guard(light) {
  light.uNight ??= { value: 0 };
  light.uWin ??= { value: 1 };
  light.uGlass ??= { value: 1 };
  light.uPoolK ??= { value: 1 };
  light.uTall ??= { value: 900 };
  light.uDome ??= { value: new THREE.Vector4(0, 0, 0, 0) };
  light.uEarth ??= { value: new V(.12, .2, -1).normalize() };
  light.uTime ??= { value: 0 };
  return light;
}

// Holds sunlit surfaces just under the bloom's threshold, so white walls stay white and keep their detail. knee is
// where the curve starts, room how far it climbs.

export const capped = (s, knee = .46, room = .25) => s.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        {
          float top = max(max(reflectedLight.directDiffuse.r, reflectedLight.directDiffuse.g), reflectedLight.directDiffuse.b);
          if (top > ${knee}) reflectedLight.directDiffuse *= (${knee} + ${room} * (1. - exp((${knee} - top) / ${room}))) / top;
        }`);

// The ground's height under p and the lamp light on the ground there.

const GROUND = `
  uniform vec3 uEarth;
  float aboveGround(vec3 p) {
    vec2 a = abs(p.xz);
    float m = max(a.x, a.y), drop = dot(p.xz, p.xz) / ${(2 * RM).toFixed(1)};
    float h = m < uHalfD * .98 ? texture2D(uHD, p.xz / uHalfD * .5 + .5).r : m < uHalfC * .98 ? texture2D(uHC, p.xz / uHalfC * .5 + .5).r : p.y + drop;
    return p.y + drop - h;
  }
`;

// Plascrete: panels 4.5 x 3 m with faint seams, grime streaks that run down from each seam, darker for the poor kind.
// q is (along the wall, height), px the size of a pixel in meters.

const CRETE = `
  float crete(vec2 q, float poor, float px) {
    vec2 g = q / vec2(4.5, 3.), id = floor(g), f = abs(fract(g) - .5);
    float near = 1. - smoothstep(.08, .5, px), mid = 1. - smoothstep(.4, 2.5, px);
    float tone = .93 + .1 * cell(id) - poor * (.2 + .14 * step(.78, cell(id + 7.)));
    tone *= 1. - (.3 + .1 * poor) * near * max(step(.494, f.x), step(.488, f.y));
    float col = floor(q.x / .8), below = 3. * (1. - fract(g.y)), s = cell(vec2(col, id.y) + 3.);
    float streak = step(.45 - .2 * poor, s) * exp(-below / (.6 + 2.2 * cell(vec2(col, id.y) + 11.))) * (1. - abs(fract(q.x / .8) - .5) * 1.6);
    return tone * (1. - (.3 + .25 * poor) * streak * mid);
  }`;

// Low things in Lunacent's streets take little Earthlight, as the city's own walls and streets do. The dome's frame and
// what rises over the roofs keep it.

const GLASSED = `
  uniform vec4 uDome;
  float underGlass(vec3 p) {
    float city = (1. - smoothstep(uDome.z - 60., uDome.z - 30., distance(p.xz, uDome.xy))) * (1. - smoothstep(24., 60., p.y - uDome.w));
    return 1. - .85 * uNight * city;
  }`;

// The light underground: the time and the screen's height are shared with light, the rest stands still, so nothing down
// there changes with the light mode. lit() leaves out every light from the surface when light.deep is set.

const deeps = new WeakMap();
export function deepOf(light) {
  if (!deeps.has(light)) deeps.set(light, Object.defineProperty({ ...guard(light), uNight: { value: 1 }, uWin: { value: 1 }, uGlass: { value: 1 }, uPoolK: { value: 0 } }, 'deep', { value: true }));
  return deeps.get(light);
}

// Lamps overhead: faces turned up are brightest, faces turned down keep a quarter.

const LAMPS = `
        {
          vec3 n = normalize(vWN) * (gl_FrontFacing ? 1. : -1.);
          totalEmissiveRadiance += diffuseColor.rgb * mix(.09, .34, .5 + .5 * n.y);
        }`;

// Gives any lit three.js material the colony's light: the land's and the buildings' shadows, the lamp pools on walls
// near the ground, and a faint Earthlit rim at night. look adds the kit's vertex attributes. emit is GLSL that may add to
// totalEmissiveRadiance, with vWP (world point), vWN (world normal) and uTime in reach. pools scales the lamp light, 0
// leaves it out. deck is the share of the ground's lamp light that flat tops near the ground take; a material that sets
// its own pools gets none unless it asks. slim adds the thin-wire vertex code (attribute aSlim, see slimOf). With look it
// is always there, so plain shapes and wires share one program. A mesh without aSlim reads 0 and keeps its shape.

export function lit(mat, light, { look = false, emit = '', head = '', key = '', pools = 1, deck = pools === 1 ? 1 : 0, slim = look } = {}) {
  guard(light);
  const { deep = false } = light;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, light, mat.userData.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        ${look ? 'attribute vec4 aLook; varying vec4 vLook;' : ''} varying vec3 vWP, vWN;
        ${slim ? 'attribute vec3 aSlim; uniform float uTall;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${look ? 'vLook = aLook;' : ''}
        vec4 wp0 = vec4(position, 1.); vec3 wn0 = normal;
        #ifdef USE_INSTANCING
          wp0 = instanceMatrix * wp0; wn0 = mat3(instanceMatrix) * wn0;
        #endif
        vWP = (modelMatrix * wp0).xyz; vWN = mat3(modelMatrix) * wn0;`);
    if (slim) s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `
        if (aSlim.x > 0.) {
          float away = -(modelViewMatrix * vec4(position, 1.)).z, wide = max(aSlim.x, aSlim.y * max(away, 0.) / (projectionMatrix[1][1] * uTall));
          if (aSlim.z > 0.) wide *= 1. - smoothstep(aSlim.z, aSlim.z * 1.25, away);
          transformed += normalize(normal) * (wide - aSlim.x);
          ${look ? 'vLook.y *= clamp(aSlim.x / max(wide, .01), .55, 1.);' : ''}
        }
        #include <project_vertex>`);
    s.fragmentShader = capped(s.fragmentShader).replace('#include <common>', `#include <common>
        ${look ? 'varying vec4 vLook;' : ''} varying vec3 vWP, vWN; uniform float uTime;
        ${SUNLIT} ${CELL} ${GROUND} ${look ? CRETE + GLASSED : ''} ${head}`)
      .replace('#include <lights_fragment_begin>', deep ? '' : THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= sunlit(vWP)${look ? ' * underGlass(vWP)' : ''};`))
      .replace('#include <emissivemap_fragment>', deep ? `#include <emissivemap_fragment> ${LAMPS} { ${emit} }` : `#include <emissivemap_fragment>
        {
          vec3 n = normalize(vWN), eye = normalize(cameraPosition - vWP);
          float hg = max(aboveGround(vWP), 0.), side = 1. - abs(n.y);
          vec3 pool = poolLight(vWP.xz), lamp = pool / (1. + .4 * pool) * (.22 * side + .1 * max(n.y, 0.) + .04) * mix(1., 1.5, uNight) * exp(-hg / mix(8., 14., uNight));

          // Flat tops near the ground take nearly the ground's share. Pale ones are held back, so they do not burn out.

          vec3 deck = min(diffuseColor.rgb, .3) * pool * 1.8 * smoothstep(.9, .99, n.y) * exp(-hg / 5.);
          totalEmissiveRadiance += max(diffuseColor.rgb * lamp * ${(+pools).toFixed(3)}, deck * ${(+deck).toFixed(3)});
          float rim = pow(max(1. - abs(dot(n, eye)), 0.), 3.);
          totalEmissiveRadiance += diffuseColor.rgb * vec3(.3, .4, .6) * rim * uNight * (.25 + .75 * max(dot(n, normalize(uEarth)), 0.)) * 1.1;
        }
        { ${emit} }`);
    if (look && !deep) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nirradiance *= underGlass(vWP);');
    if (look) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `
        vec3 own = vColor;
        float kind = vLook.w > 7.5 && vLook.w < 9.5 ? vLook.w - 4. : vLook.w;
        {
          vec3 wn = normalize(vWN);
          vec2 uv = abs(wn.y) > .7 ? vWP.xz : vec2(abs(wn.x) > abs(wn.z) ? vWP.z : vWP.x, vWP.y);
          float px = max(length(fwidth(uv)), 1e-4), tone = 1.;
          if (kind > 1.5 && kind < 2.5) {
            vec2 g = uv / vec2(6., 3.), f = abs(fract(g) - .5);
            float near = 1. - smoothstep(.12, .5, px);
            tone = mix(1., .86 + .24 * cell(floor(g)), 1. - smoothstep(1.5, 4., px)) * (1. - .45 * near * max(step(.492, f.x), step(.484, f.y)));
          }
          if (kind > 2.5 && kind < 3.5) tone = mix(1., .78 + .4 * cell(floor(uv / vec2(2.4, 1.2))), 1. - smoothstep(.4, 1.6, px));

          // Plascrete blends the two wall projections by the normal, so round domes show no seam. Dirt gathers at the skirt.

          if (kind > 3.5 && kind < 5.5) {
            float poor = step(4.5, kind), wx = abs(wn.x) / (abs(wn.x) + abs(wn.z) + 1e-4), pxw = max(length(fwidth(vWP)), 1e-4);
            tone = abs(wn.y) > .97 ? crete(vWP.xz, poor, pxw) : mix(crete(vec2(vWP.x, vWP.y), poor, pxw), crete(vec2(vWP.z, vWP.y), poor, pxw), wx);
            ${deep ? '' : 'tone *= 1. - (.3 + .2 * poor) * exp(-max(aboveGround(vWP), 0.) / 2.2);'}
            own = mix(own, own * vec3(.95, .9, .8), poor * .6);
          }
          if (kind > 6.5 && kind < 7.5) {
            float tri = abs(fract((uv.x + uv.y) / 1.4) - .5) * 2., aa = min(px / 1.4, .5);
            tone = mix(.12, 1., mix(smoothstep(.5 - aa, .5 + aa, tri), .56, smoothstep(.3, .9, px / 1.4)));
          }

          // Soil keeps the ground's tone: the ground returns more sunlight than a matte wall, and less Earthlight.

          if (kind > 9.5) tone = mix(1.2, .5, uNight) * mix(1., .9 + .2 * cell(floor(vWP.xz * 3.)), 1. - smoothstep(.05, .3, px));

          // Dust lies on what faces up and gathers at the foot of walls.

          tone *= mix(1., .9 + .2 * cell(floor(vWP.xz / 1.3)), (1. - smoothstep(.3, 1.3, px)) * step(.5, wn.y));
          diffuseColor.rgb *= own * tone;
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = kind > 9.5 ? .95 : mix(.95, .28, vLook.z);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = kind > 9.5 ? 0. : .55 * vLook.z;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vLook.w > .5 && vLook.w < 1.5) {
          float w = fract(uTime / 75. + vWP.x / 11000.), band = smoothstep(0., .02, w) * (1. - smoothstep(.05, .09, w));
          totalEmissiveRadiance += mix(vec3(1., .39, .02), vec3(1.3, 1.2, 1.), band) * vLook.y * (1. + 1.4 * band);
        } else if (vLook.w > 5.5 && vLook.w < 6.5) totalEmissiveRadiance += own * vLook.y * mix(.12, 1., uNight);
        else if (vLook.w > 7.5 && vLook.w < 9.5) totalEmissiveRadiance += diffuseColor.rgb * vLook.y * uNight;
        else totalEmissiveRadiance += own * vLook.y;

        // White plascrete catches the light bounced off the dust, so it reads white in shade too.

        if (kind > 3.5 && kind < 5.5) totalEmissiveRadiance += diffuseColor.rgb * mix(.07, .12, uNight) * (.55 + .45 * max(normalize(vWN).y, 0.))${deep ? '' : ' * underGlass(vWP)'};

        // Far off, many small lamps share one pixel, so bright ones dim with distance.

        if (vLook.y > 1.2) totalEmissiveRadiance *= mix(1., .3, smoothstep(6000., 36000., distance(cameraPosition, vWP)));

        // Windows: more of them lit at night.

        if (vLook.x > .001) {
          vec3 wn = normalize(vWN);
          vec2 uv = vec2(abs(wn.x) > abs(wn.z) ? vWP.z : vWP.x, vWP.y) / vec2(5., 4.2), id = floor(uv), f = fract(uv);
          float px = max(length(fwidth(uv)), 1e-4), near = 1. - smoothstep(.35, 1.1, px);
          float pane = step(.2, f.x) * step(f.x, .8) * step(.28, f.y) * step(f.y, .76), on = step(mix(.5, .3, uNight), cell(id)) * (.35 + cell(id + 9.));
          float glow = mix(mix(.1, .15, uNight), pane * on, near) * vLook.x * step(abs(wn.y), .6);
          totalEmissiveRadiance += mix(vec3(1., .62, .3), vec3(.8, .88, 1.), step(.88, cell(id + 31.))) * glow * 1.6 * uWin * mix(1., 1.2, uNight);
        }`);
  };
  if (deep) {
    const surface = mat.onBeforeCompile;
    mat.onBeforeCompile = s => { surface(s); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', '').replace(/#include <lights_fragment_end>[\s\S]*?\n        }/, ''); };
  }
  mat.customProgramCacheKey = () => `moon ${deep ? 'deep' : ''} ${look} ${slim} ${key} ${pools} ${deck}`;
  return mat;
}

// The shared thin-wire material, one per light set.

const slims = new WeakMap(), _sz = new THREE.Vector2();
export function slimMat(light) {
  if (!slims.has(light)) slims.set(light, lit(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), light, { look: true, slim: true, key: 'kit' }));
  return slims.get(light);
}

// The kit's material underground, one per light set.

const deepMats = new WeakMap();
function deepMat(light) {
  if (!deepMats.has(light)) deepMats.set(light, lit(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), light, { look: true, key: 'kit' }));
  return deepMats.get(light);
}

// Keeps a landmark's own material's thin bars at least a few pixels wide: aSlim holds each bar's radius, its least
// width in device pixels and the distance past which it shrinks away (0 never). slimOf builds the attribute from shapes
// whose .slim is set, as the kit's px option does. Pass the material through lit() with slim: true instead where you can.

export const slimOf = parts => { const a = new Float32Array(parts.reduce((n, g) => n + g.attributes.position.count, 0) * 3); let i = 0; for (const g of parts) for (let k = g.attributes.position.count; k--; i += 3) if (g.slim) a.set(g.slim, i); return a; };
export function slim(mat, light) {
  const was = mat.onBeforeCompile;
  mat.onBeforeCompile = s => {
    was?.(s);
    s.uniforms.uTall = guard(light).uTall;
    if (!s.vertexShader.includes('aSlim')) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aSlim; uniform float uTall;').replace('#include <project_vertex>', `
      if (aSlim.x > 0.) {
        float away = -(modelViewMatrix * vec4(position, 1.)).z, wide = max(aSlim.x, aSlim.y * max(away, 0.) / (projectionMatrix[1][1] * uTall));
        if (aSlim.z > 0.) wide *= 1. - smoothstep(aSlim.z, aSlim.z * 1.25, away);
        transformed += normalize(normal) * (wide - aSlim.x);
      }
      #include <project_vertex>`);
  };
  return mat;
}
export const tallOf = light => r => { guard(light).uTall.value = r.getDrawingBufferSize(_sz).y; };

// Gives every copy a white color of its own, so colored and plain copies share one program.

export const whiten = m => { m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m.count * 3).fill(1), 3); return m; };

// Standing copies as plain numbers, for the far copy (work() in shape.js).

const distant = ({ g, places }) => {
  const { center: { x, y, z }, radius } = g.boundingSphere ?? solid.sphere(g);
  return { g: { index: g.index?.array, center: { x, y, z }, attributes: Object.fromEntries(['position', 'normal', 'color', 'aLook'].map(k => [k, { array: g.attributes[k].array, itemSize: g.attributes[k].itemSize }])) }, radius, places: places.map(p => p.elements) };
};

// One triangle without size that stands in for a mesh to come: same material, and attributes of the same sizes. Drawn
// once, it links the program that the mesh will need. many stands in for an instanced mesh.

export function stand(mat, sizes, many = false) {
  const g = new THREE.BufferGeometry(), m = many ? new THREE.InstancedMesh(g, mat, 1) : new THREE.Mesh(g, mat);
  for (const [name, size] of Object.entries(sizes)) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(size * 3), size));
  m.userData.noShadow = true;
  m.frustumCulled = m.visible = false;
  return m;
}

// Loose triangles as one geometry, in steps. The shapes may be spent after it.

export function* joined(parts) {
  const out = new THREE.BufferGeometry();
  let count = 0;
  for (const [i, g] of parts.entries()) { count += g.attributes.position.count; if (i % 20 === 19) yield; }
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['aLook', 4]]) {
    const a = new Float32Array(count * size);
    let at = 0;
    for (const [i, g] of parts.entries()) { const from = g.attributes[name].array; a.set(from, at); at += from.length; if (i % 200 === 199) yield; }
    out.setAttribute(name, new THREE.BufferAttribute(a, size));
    yield;
  }
  return out;
}

// Runs a generator to its end, at once or with a pause wherever rest() asks for one.

export function atOnce(steps) { for (;;) { const { done, value } = steps.next(); if (done) return value; } }
export async function paced(steps, rest) { for (;;) { const { done, value } = steps.next(); if (done) return value; const wait = rest(); if (wait) await wait; } }

// ---------- the kit ----------

const _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _a = new V(), _b = new V();

// ctx: at(x, z) ground height, light, mat (the shared material), lamps, places, holes. center is the landmark's x, z.

export function kit(ctx, { x: cx = 0, z: cz = 0, seed = 1, accent = 0xffffff } = {}) {
  const group = new THREE.Group(), layers = [], standing = [], below = [], movers = [], waits = [], { at } = ctx;
  let s = seed * 7919 | 0;
  const rnd = () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const P = (x, h, z) => new V(x, at(x, z) + h, z);
  guard(ctx.light);
  const L = ctx.points ?? lightSet(ctx.light, at), G = glassSet(ctx.light), T = signSet(ctx.light);

  // Lets the page draw when a build has used up its share of the frame. Long builds await it between steps.

  const rest = ctx.rest ?? (() => {});
  // A set of shapes that ends up as one geometry, for the surface or, with the light of deepOf(), for underground.

  function shapes(light = ctx.light, lights = L) {
    const parts = [], mat = light.deep ? deepMat(light) : ctx.mat, wires = g => Object.assign(new THREE.Mesh(g, slimMat(light)), { onBeforeRender: tallOf(light) });
    const S = {
      parts,

      // Adds a geometry. o.at moves it. A geometry's own color attribute wins over o.color.

      add(g, o = {}) {
        const { color = HUE.iron, win = 0, glow = 0, gloss = .25, kind = 0, at: p, px = 0 } = o;
        if (g.index) g = solid.flat(g);
        if (!g.recipe && !g.attributes.normal) solid.facet(g);
        if (p) solid.shift(g, p.x ?? p[0], p.y ?? p[1], p.z ?? p[2]);
        solid.paint(g, color, win, glow, gloss, kind);
        if (!g.recipe) for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'aLook'].includes(k)) g.deleteAttribute(k);
        if (px) g.slim = [o.sr ?? .3, px, o.gone ?? 0];
        parts.push(g);
        return S;
      },

      // Adds a shape from solid.js, already in its place.

      put(g, o) {
        solid.paint(g, o.color ?? HUE.iron, o.win ?? 0, o.glow ?? 0, o.gloss ?? .25, o.kind ?? 0);
        if (o.px) g.slim = [o.sr ?? .3, o.px, o.gone ?? 0];
        parts.push(g);
        return S;
      },

      // A box standing on y at x, z. yaw turns it, clockwise from above in radians.

      box(x, y, z, w, h, d, o = {}) { return S.put(solid.box(w, h, d, h / 2, o.yaw ? _m.makeRotationY(-o.yaw) : null, x, y, z), o); },

      // A drum standing on y: r0 at the foot, r1 at the top.

      drum(x, y, z, r0, r1, h, o = {}) { return S.put(solid.drum(r1, r0, h, o.seg ?? 24, !!o.open, h / 2, null, x, y, z), o); },

      // A round bar from a to b.

      bar(a, b, r, o = {}) {
        const d = _a.copy(b).sub(a), L = d.length();
        _m.makeRotationFromQuaternion(_q.setFromUnitVectors(UP, d.normalize()));
        const g = solid.drum(o.r1 ?? r, r, L, o.seg ?? 6, o.open ?? r < 1, 0, _m, (a.x + b.x) * .5, (a.y + b.y) * .5, (a.z + b.z) * .5);
        S.put(g, o);
        if (o.px) g.slim[0] = r;
        return S;
      },

      // A square beam from a to b, w wide and h high.

      beam(a, b, w, h = w, o = {}) {
        const d = _a.copy(b).sub(a), L = d.length(), z = d.normalize(), x = _b.crossVectors(Math.abs(z.y) > .98 ? new V(1, 0, 0) : UP, z).normalize();
        return S.put(solid.box(w, h, L, 0, _m.makeBasis(x, new V().crossVectors(z, x), z), (a.x + b.x) * .5, (a.y + b.y) * .5, (a.z + b.z) * .5), o);
      },

      // A spindle strut: thick in the middle, a pin at both ends. r is the middle's radius, by default 1/60 of its length.

      spindle(a, b, r = 0, o = {}) {
        const d = b.clone().sub(a), L = d.length(), R = r || L / 60, pts = [];
        for (let i = 0; i <= 8; i++) { const u = i / 8; pts.push(new THREE.Vector2(R * lerp(.22, 1, Math.sin(Math.PI * u) ** .8), (u - .5) * L)); }
        const g = new THREE.LatheGeometry(pts, o.seg ?? 10);
        g.applyQuaternion(_q.setFromUnitVectors(UP, d.normalize()));
        return S.add(g, { ...o, at: a.clone().add(b).multiplyScalar(.5) });
      },

      // A sagging cable from a to b in n pieces. sag is its drop as a share of its length.

      sag(a, b, r, sag = .12, n = 8, o = {}) {
        const L = a.distanceTo(b), q = k => a.clone().lerp(b, k).add(new V(0, -L * sag * 4 * k * (1 - k), 0));
        for (let k = 0; k < n; k++) S.bar(q(k / n), q((k + 1) / n), r, { color: HUE.tie, gloss: .1, seg: 4, ...o });
        return q;
      },

      // An anchor block on the ground, its slope toward the point it holds, with its load lamp. size 1 is 18 x 12 x 9 m,
      // .33 is the small one. Returns the cable's socket.

      anchor(x, z, to, size = .33, o = {}) {
        const w = 12 * size, l = 18 * size, h = 9 * size, yaw = Math.atan2(to.x - x, to.z - z), y = at(x, z) - .25 * h;
        const g = new THREE.BoxGeometry(w, h, l), p = g.attributes.position;
        for (let i = 0; i < p.count; i++) if (p.getY(i) > 0 && p.getZ(i) > 0) p.setZ(i, -l * .05);
        g.computeVertexNormals();
        S.add(g.translate(0, h / 2, 0).rotateY(yaw), { color: HUE.basalt, gloss: .3, ...o, at: [x, y, z] });
        const top = new V(x, y + h, z), f = new V(Math.sin(yaw), 0, Math.cos(yaw));
        S.lampBulb(top.clone().addScaledVector(f, -l * .3), Math.max(.5, 1.1 * size));
        return top.addScaledVector(f, l * .06).add(new V(0, -h * .12, 0));
      },

      // A load lamp in its cage. All of them share the wave that runs from east to west.

      lampBulb(p, r = .5) { return S.add(solid.oct(r, 1), { kind: 1, glow: 2.6, at: [p.x, p.y + r, p.z] }); },

      // A straight tie from a down to an anchor block at x, z. r .1, .3 or 1.

      tie(a, x, z, r = .3, size = r > .8 ? 1 : r > .2 ? .55 : .33) { return S.bar(S.anchor(x, z, a, size), a, r, { color: HUE.tie, gloss: .1 }); },

      // A winch drum 6 m across on its stand, with a small lit cabin.

      winch(x, z, yaw = 0, o = {}) {
        const y = at(x, z);
        S.add(new THREE.CylinderGeometry(3, 3, 5, 18).rotateZ(Math.PI / 2).rotateY(-yaw), { color: HUE.iron, gloss: .7, at: [x, y + 4.4, z] });
        for (const k of [-1, 1]) S.box(x + Math.cos(yaw) * 3.1 * k, y - .5, z + Math.sin(yaw) * 3.1 * k, .6, 6, 4, { color: HUE.basalt, yaw, ...o });
        return S.box(x - Math.sin(yaw) * 5.5, y - .3, z + Math.cos(yaw) * 5.5, 3, 3.2, 3, { color: HUE.foil, win: 1.2, yaw });
      },

      // A pressure can: a tube 9 m across from a to b with ring flanges and one band of windows on each side.

      can(a, b, o = {}) {
        const { r = 4.5, color = HUE.foil, ring = HUE.iron, light = 1.4 } = o, d = b.clone().sub(a), L = d.length(), u = d.normalize(), side = new V().crossVectors(UP, u).normalize();
        S.bar(a, b, r, { color, kind: 2, gloss: .35, seg: 18, open: false });
        for (let k = 0, n = Math.max(1, Math.round(L / 6)); k <= n; k++) { const c = a.clone().addScaledVector(u, L * k / n); S.bar(c.clone().addScaledVector(u, -.25), c.clone().addScaledVector(u, .25), r * 1.07, { color: ring, seg: 18, open: false }); }
        if (light) for (let k = 0, n = Math.max(1, Math.round(L / 6)); k < n; k++) for (const w of [-1, 1]) {
          const c = a.clone().addScaledVector(u, L * (k + .5) / n).addScaledVector(side, w * r * .985).add(new V(0, r * .14, 0));
          S.beam(c.clone().addScaledVector(u, -L / n * .33), c.clone().addScaledVector(u, L / n * .33), r * .12, r * .26, { color: HUE.amber, glow: light * (.5 + .7 * rnd()) });
        }
        return S;
      },

      // A bolster hall: a barrel roof 24 m wide under soil, pinched every 6 m, with a lit round end.

      hall(x, z, len = 60, yaw = 0, o = {}) {
        const y = at(x, z), n = Math.round(len / 6), W = 12, H = 10, pos = [], arc = 8;
        const pt = (i, j) => { const u = i / (n * 2), a = Math.PI * j / arc, k = i % 2 ? 1 : .9; return [Math.cos(a) * W * k, Math.sin(a) * H * k - 1.5, (u - .5) * len]; };
        for (let i = 0; i < n * 2; i++) for (let j = 0; j < arc; j++) { const a = pt(i, j), b = pt(i + 1, j), c = pt(i, j + 1), d = pt(i + 1, j + 1); pos.push(...a, ...c, ...b, ...b, ...c, ...d); }
        for (const e of [0, n * 2]) for (let j = 0; j < arc; j++) { const a = pt(e, j), b = pt(e, j + 1), c = [0, -1.5, a[2]]; pos.push(...(e ? [...a, ...b, ...c] : [...b, ...a, ...c])); }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.computeVertexNormals();
        S.add(g.rotateY(-yaw), { color: HUE.block, gloss: 0, kind: 3, ...o, at: [x, y, z] });
        const f = new V(-Math.sin(yaw), 0, Math.cos(yaw)), e = new V(x, y + 3, z).addScaledVector(f, len / 2);
        S.bar(e, e.clone().addScaledVector(f, .5), 2.4, { color: HUE.amber, glow: 1.2 + rnd(), seg: 14, open: false });
        return S.bar(e.clone().addScaledVector(f, -.4), e.clone().addScaledVector(f, 1.6), 3, { color: HUE.basalt, seg: 14, open: true });
      },

      // A row of trestle frames from a to b (points on the ground), h high, with a deck on top. Returns the deck's line.

      trestle(a, b, h = 16, o = {}) {
        const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round(L / 24)), sx = -(b.z - a.z) / L * 4, sz = (b.x - a.x) / L * 4, tops = [];
        for (let i = 0; i <= n; i++) { const x = lerp(a.x, b.x, i / n), z = lerp(a.z, b.z, i / n), t = P(x, h, z); tops.push(t); for (const k of [-1, 1]) S.bar(P(x + sx * k, -2, z + sz * k), t.clone().add(new V(sx * k * .3, -.6, sz * k * .3)), .45, { seg: 5, ...o }); }
        for (let i = 0; i < n; i++) S.beam(tops[i], tops[i + 1], o.w ?? 3.4, o.t ?? 1.1, { ...o });
        return tops;
      },

      // One chalk white radiator fin, 20 x 4 m, in an east-west plane.

      fin(x, y, z, w = 20, h = 4) { return S.box(x, y, z, w, h, .3, { color: HUE.chalk, gloss: .1 }); },
      geometry: () => { const g = mergeGeometries(parts); parts.length = 0; return g; },

      // Splits the shapes into the plain ones and the thin ones (px), as meshes. Empties the set. finish() sends them to
      // the workers, unless something reads them before.

      meshes() {
        const out = [], thin = parts.filter(g => g.slim), thick = parts.filter(g => !g.slim), join = (gs, slim) => { const g = mergeGeometries(gs); if (slim) g.setAttribute('aSlim', new THREE.BufferAttribute(slimOf(gs), 3)); return g; };
        const merged = (gs, slim) => { const g = new solid.Merged(gs, () => join(gs, slim)); movers.push(g); return g; };
        if (thick.length) out.push(new THREE.Mesh(merged(thick, false), mat));
        if (thin.length) out.push(wires(merged(thin, true)));
        parts.length = 0;
        return out;
      },

      // The same meshes for the graphics card only (send() in solid.js). They stay empty until the jobs in waits are done.
      // far asks for the far copy too, which comes with job.

      async packed(far = null) {
        const all = parts.splice(0);
        if (!all.length && !far) return [];
        const { out: [plain, thin], done } = await solid.send(all, rest, { far });
        waits.push(done);
        return Object.assign([...plain ? [new THREE.Mesh(plain, mat)] : [], ...thin ? [wires(thin)] : []], { job: done });
      },
    };
    Object.assign(S, more(S, { at, rnd, P, HUE, lights }));
    return S;
  }
  const K = Object.assign(shapes(), {
    THREE, V, TAU, HUE, P, at, rnd, rest, lerp, group, light: ctx.light, mat: ctx.mat, center: [cx, cz], accent, shot, SHOT,
    ring(n, f, from = 0) { for (let i = 0; i < n; i++) f(from + i / n * TAU, i); },

    // Registers the landmark: its label's point, its card and the view it opens with (dist, az and pol in degrees). look is the point
    // the card view turns round, if not the label's point (at); min is the closest the camera may come to it in m.

    // pri 1 is a landmark. 2 and up is a detail inside one: its label hides past 7 km and its atlas row comes later.

    place(p) { ctx.places.push(Object.defineProperties({ pri: 1 }, Object.getOwnPropertyDescriptors(p))); },

    // A pool of light on the ground: radius r, strength k, color as three shares.

    pool(x, z, r, k = 1, rgb = [1, .72, .42]) { ctx.lamps.push({ x, z, r, k, rgb }); },

    // Leaves a hole in the ground: round with radius rx, or a rectangle of half sizes rx, rz turned by yaw. The kit adds no
    // walls.

    hole(x, z, rx, rz = 0, yaw = 0) { ctx.holes.push([x, z, rx, rz, yaw]); },

    // Shapes that show only within dist meters of the landmark. Returns a second set of shapes.

    near(dist) { const n = shapes(); layers.push({ shapes: n, dist }); return n; },

    // Shapes underground (see the header).

    deep() {
      const light = deepOf(ctx.light), lights = lightSet(light, at), signs = signSet(light), n = shapes(light, lights);
      Object.assign(n, { group: new THREE.Group(), lights, signs, letters: (text, o = {}) => signs.add(n, text, o), beacon(p, color, o = {}) { lights.beacon(p, color, o); return n; } });
      group.add(n.group);
      below.push(n);
      return n;
    },

    // One moving part: fill(shapes) builds it round its own origin. It casts no shadow on the map. With an async fill it
    // returns a promise.

    part(fill, { deep = false } = {}) {
      const n = deep ? shapes(deepOf(ctx.light)) : shapes(), done = fill(n);
      return done?.then ? done.then(() => K.moving(n)) : K.moving(n);
    },
    moving(n) {
      const ms = n.meshes(), m = ms.length > 1 ? new THREE.Group().add(...ms) : ms[0];
      for (const o of ms) o.userData.noShadow = true;
      group.add(m);
      return m;
    },

    // The same shape many times. fill builds one, places is a list of Matrix4. moving leaves it out of the shadows.

    copies(fill, places, { moving = false, dist = 0, deep = false } = {}) {
      const n = deep ? shapes(deepOf(ctx.light)) : shapes(); fill(n);
      const m = new THREE.InstancedMesh(n.geometry(), deep ? deepMat(deepOf(ctx.light)) : ctx.mat, places.length);
      if (deep) m.userData.noShadow = true;
      if (!moving && !dist && !deep) standing.push({ g: m.geometry, places: places.map(p => p.clone()) });
      places.forEach((p, i) => m.setMatrixAt(i, p));
      whiten(m);
      m.computeBoundingSphere();
      if (moving) { m.userData.noShadow = true; m.frustumCulled = false; }
      if (dist) layers.push({ mesh: m, dist });
      group.add(m);
      return m;
    },

    // A second kit at the same place with its own group, for a part that builds later. Labels, lamp pools and holes are
    // done by then, so it keeps none.

    again(seed, rest) { const n = kit({ ...ctx, rest, points: null, places: [], lamps: [], holes: [] }, { x: cx, z: cz, seed, accent }); return Object.assign(n, { quality: K.quality, cut: K.cut }); },

    // A material of the landmark's own that takes the same sunlight (see lit above).

    lit: (mat, o) => lit(mat, ctx.light, o),
    deepLit: (mat, o) => lit(mat, deepOf(ctx.light), o),
    slim: mat => slim(mat, ctx.light), slimOf, whiten, face,

    // Glass, signs and point lights: one mesh each for the whole landmark (see the header).

    glass(x, z, r, o = {}) { return G.add(K, x, z, r, o); },
    letters(text, o = {}) { return T.add(K, text, o); },
    beacon(p, color, o = {}) { L.beacon(p, color, o); return K; },
    crew(x, z, r, o = {}) { L.crew(x, z, r, o); return K; },

    // Merges everything. Called once by colony.js, which shows the group once the jobs in waits are done. far: false
    // keeps the landmark out of the far batches (far.js), glow scales its light there. A mesh with userData.far shows at
    // any distance and comes back in stay.

    async finish({ far = true, glow = 1 } = {}) {
      const lod = far && ctx.far ? ctx.slot : -1, stay = [], main = await K.packed(lod >= 0 ? { glow, copies: standing.map(distant) } : null);
      if (lod >= 0) waits.push(ctx.far.add(ctx.slot, main.job, G.geos, glow));
      if (main.length) group.add(...main);
      for (const g of movers) waits.push((await solid.sendMerged(g, rest))?.done);
      for (const l of layers) if (l.shapes?.parts.length) {
        const ms = await l.shapes.packed();
        l.mesh = ms.length > 1 ? new THREE.Group().add(...ms) : ms[0];
        group.add(l.mesh);
      }
      for (const n of below) for (const m of [...await n.packed(), ...n.signs.meshes(), n.lights.mesh()]) if (m) { m.userData.noShadow = true; n.group.add(m); }
      for (const m of [G.mesh(), ...T.meshes(), ctx.points ? null : L.mesh()]) if (m) group.add(m);
      if (lod >= 0) group.traverse(o => { if (o.userData.far) stay.push(o); });
      return { group, stay, center: new V(cx, at(cx, cz), cz), layers: layers.filter(l => l.mesh), lod, waits };
    },
  });
  return K;
}
