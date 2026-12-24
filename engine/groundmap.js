// The ground map, for a pack whose look.groundMap is set. The town plan is painted into a texture: paved streets
// and the square, the lots, the trodden middle of every street, and the town's extent. One lit surface reads it and
// draws each kind with procedural detail. Main streets get large flat setts, major streets round cobbles and minor
// streets small rough cobbles with stones missing. Paving stops at the town's edge, so roads outside it are dirt with
// wheel ruts and a grass strip down the middle. The trodden middle of a street is worn smooth and pale, weeds grow in
// the joints towards its edges, and a gutter runs along each side. Open ground is bare and trodden near the streets
// and turns to patchy grass and weeds further off. Mud and puddles gather round the gates and the well, and puddles
// in the hollows of the tracks catch the light. It takes the sun, sky light and shadows like any lit surface.
// Outside the town it draws nothing, so the land beneath shows.
//
// look.groundMap keys, with their defaults:
//   px .75             metres per texel of the plan
//   paved { main: 7, major: 5 }   street kinds that are paved, and their width in metres; the square is paved too
//   pavedSites []      kinds of city.json site whose whole footprint, and 2 m round it, is paved
//   track 3.5          width of the trodden middle of every street, in metres
//   cobble, earth, yard, grass   their colours as [r, g, b]; country (default grass) for the grass outside the town
//   mud []             extra mud spots as [x, z, radius]; the gates and the centre have mud already
//   cell .38           size of a cobble in metres
//   mesh 1.25          on a relief, the ground's grid in metres, over the town's wards
//   lod [[700, 2], [1600, 4]]   on a relief, [from metres, cells merged] levels: past each distance from the camera
//                      the grid merges that many cells a side, where a tile's cell count allows it
//   lodError .5        metres a merged cell may leave the full grid; tiles that leave it further keep every cell
//   edge 0             metres over which the town's ground fades into the country, with a wandering noisy edge;
//                      0 keeps the edge sharp
//   gardens []         ids of wards whose open ground and yards grow lawn and meadow instead of bare earth, for
//                      villa quarters and villages that sit in green land
//   wall               on a relief, the retaining walls' colour as [r, g, b]

import * as THREE from 'three';
import { CENTRE, CENTRE_R, CITY } from './core.js';
import { WATER_MAT, camera, scene, surface } from './render.js';
import { RELIEF, moatWater, walls } from './relief.js';
import { POOL_SINK, pools } from './instances.js';
import { COUNTRY, COUNTRY_GLSL, COUNTRY_U } from './country.js';
import { G, groundMesh } from './groundmesh.js';
import { STAND_IN, unpack } from './geodata.js';
import { READY, work } from './landjob.js';
import { paintPlan } from './groundplan.js';

// The plan and the kinds map (groundplan.js) paint in a worker while the landmarks build, and on the main thread where
// a worker or its canvas fails. The first frame waits for both.

const texture = ({ data, W, H }, mips) => {
  const t = new THREE.DataTexture(data, W, H);
  t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = mips; t.needsUpdate = true;
  return t;
};
const PLANS = G && (() => {
  const { origin, dims, streets, districts, blocks, wall, sites } = CITY, px = [G.px, G.px * 2];
  const from = { G, CITY: { origin, dims, streets, blocks, wall, relief: CITY.relief && { moat: CITY.relief.moat },
    districts: districts.map(({ id, kind, poly }) => ({ id, kind, poly })), sites: sites?.map(({ kind, at, w, d, rot }) => ({ kind, at, w, d, rot })) },
    CENTRE: { x: CENTRE.x, y: CENTRE.y }, CENTRE_R };
  const here = () => px.map(p => paintPlan(from, p));
  return new Promise(ok => {
    let w;
    const fail = e => { e?.preventDefault?.(); w?.terminate(); ok(here()); };
    try {
      w = new Worker(new URL('./groundplan.worker.js', import.meta.url), { type: 'module' });
      w.onmessage = e => { w.terminate(); ok(e.data); };
      w.onerror = w.onmessageerror = fail;
      w.postMessage({ from, px });
    } catch { fail(); }
  });
})();

// Mud spots: the gates and the centre's well, as [x, z, radius]. A pack adds its own in look.groundMap.mud.

const MUD = !G ? [] : [...(CITY.gates ?? []).map(([x, z]) => [x, z, 16]), ...CENTRE_R ? [[CENTRE.x, CENTRE.y, 8]] : [], ...G.mud ?? []];
const MUD_N = Math.max(1, MUD.length);

// The procedural ground. Masks get noise added before their threshold, so edges wander instead of following the
// texels. Cobbles are cells of a jittered grid with dark joints; cells and joints smaller than a pixel fade into
// their average. On a relief, steep lanes are drawn as steps. Puddles lie in the hollows of a slow noise on the track. Verges grow where a blurred read of the
// lot mask says a lot is within a few metres.

const GROUND_GLSL = `${COUNTRY ? COUNTRY_GLSL : ''}
  #define MUD_N ${MUD_N}
  uniform sampler2D uGroundMap, uKinds, uPoolMap; uniform vec4 uGroundBox; uniform vec3 uPoolTint; uniform vec3 uCobble, uEarth, uYard, uGrass, uCountry; uniform float uCell, uEdge; uniform vec3 uMud[MUD_N];
  varying vec3 vGW;
  float gRough = .95;
  float gHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float gNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
    return mix(mix(gHash(i), gHash(i + vec2(1, 0)), u.x), mix(gHash(i + vec2(0, 1)), gHash(i + vec2(1, 1)), u.x), u.y);
  }
  vec2 cobble(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    float d1 = 9., d2 = 9., id = 0.;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 o = vec2(x, y), c = o + .5 + (vec2(gHash(i + o), gHash(i + o + 17.)) - .5) * .7, r = c - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; id = gHash(i + o + 3.); } else if (d < d2) d2 = d;
    }
    return vec2(id, sqrt(d2) - sqrt(d1));
  }
  vec3 groundColour(vec3 p, out float inside) {
    vec2 w = p.xz;
    vec4 m = texture2D(uGroundMap, (w - uGroundBox.xy) * uGroundBox.zw);
    float n1 = gNoise(w * .07), n2 = gNoise(w * .45), n3 = gNoise(w * 2.3);

    // A soft edge wanders: slow noise shifts where the town gives way to the country.

    float a = m.a + uEdge * ((gNoise(w * .025) - .5) * .5 + (n1 - .5) * .25) * smoothstep(.15, .45, m.a) * smoothstep(1., .85, m.a);
    inside = m.a;
    float country = smoothstep(.9, .7, a), town = smoothstep(.8, .92, a);
    float paved = smoothstep(.4, .6, m.r + (n2 - .5) * .35) * town, lot = smoothstep(.45, .55, m.g + (n3 - .5) * .15);
    float track = smoothstep(.25, .75, m.b + (n2 - .5) * .5), worn = smoothstep(.55, .9, m.b + (n2 - .5) * .3);
    vec4 k = texture2D(uKinds, (w - uGroundBox.xy) * uGroundBox.zw);
    float setts = smoothstep(.3, .7, k.r), rough = smoothstep(.3, .7, k.g) * (1. - setts);

    // Grass shows fine blades only near the camera, where they are larger than a pixel.

    float bladeFar = smoothstep(.3, 1., length(fwidth(w * 7.)));
    float blade = bladeFar < 1. ? mix(gNoise(w * 7.) * gNoise(w * 13.), .25, bladeFar) : .25;
    vec3 grass = uGrass * (.7 + .45 * n2 + .2 * n3) * (.75 + .8 * blade);
    vec3 earth = uEarth * (.8 + .3 * n1 + .15 * n3) * mix(1., 1.12, track) * mix(1., 1.1, worn);
    float wet = smoothstep(.3, .22, n1) * track;
    earth = mix(earth, uEarth * .55, wet);

    // One cobble pattern serves every street. Main streets lay large flat setts, minor streets small rough stones.
    // The cells are worked out only on paving, and only where they are larger than a pixel; elsewhere the stone
    // takes its average shade.

    float cell = uCell * mix(1., 1.4, setts) * mix(1., .8, rough);
    float sharp = 1. - smoothstep(.25, .8, length(fwidth(w / cell)));
    vec3 cob = uCobble * .82 * mix(1., .9, rough * .6) * (.9 + .2 * n1);
    if (paved > .002 && sharp > .01) {
      vec2 cb = cobble(w / cell);
      float joint = smoothstep(.03, .12, cb.y);
      vec3 stone = uCobble * (.7 + .55 * cb.x);
      stone = mix(stone, uCobble * vec3(1.14, 1.08, 1.) * (.88 + .22 * cb.x), setts * .75);
      stone = mix(stone, uCobble * (.8 + .3 * cb.x) * .9, rough * .6);
      stone = mix(stone, uCobble * (1.08 + .12 * cb.x), worn * .55);
      cob = mix(cob, stone * mix(mix(.45, .72, worn), 1., joint) * (.9 + .2 * n1), sharp);

      // Weeds grow in the joints away from the trodden middle, more on the minor streets. A minor street has lost
      // stones here and there, and the earth shows through.

      float weeds = (1. - joint) * (1. - worn) * smoothstep(.5, .75, n2 * .8 + n3 * .3 + rough * .25) * sharp;
      cob = mix(cob, grass * 1.1, weeds * .85);
      float gap = rough * smoothstep(.62, .8, n1 * .6 + n3 * .45 + cb.x * .25) * (1. - worn * .6);
      cob = mix(cob, earth * .92, gap);
    }

    // Open ground is bare and trodden near the streets and patchy grass and weeds further off. Verges grow along the
    // lots, and a few tufts anywhere.

    float nearLot = textureLod(uGroundMap, (w - uGroundBox.xy) * uGroundBox.zw, 2.5).g;
    float nearStreet = textureLod(uGroundMap, (w - uGroundBox.xy) * uGroundBox.zw, 4.5).b;
    float verge = (1. - track) * smoothstep(.12, .4, nearLot) * smoothstep(.35, .65, n2 + n1 * .3)
      + (1. - track) * smoothstep(.82, .9, n3 * .6 + n1 * .5) * .6;
    float meadow = (1. - track) * smoothstep(.22, .04, nearStreet) * smoothstep(.35, .6, n1 * .7 + n2 * .4);
    vec3 lane = mix(earth, grass, clamp(verge * .85 + meadow * .65, 0., 1.));
    vec3 yard = mix(uYard * (.8 + .35 * n3 + .15 * n1), grass, smoothstep(.62, .8, n2 * .7 + n1 * .5) * .7);

    // A garden ward grows lawn and meadow on its open ground and in its yards, trodden only along the tracks.

    float garden = k.b * smoothstep(.15, .5, k.b + (n1 - .5) * .4);
    vec3 lawn = mix(grass * 1.1, uCountry * (.85 + .25 * n2), .35 + .3 * n1);
    lane = mix(lane, lawn, garden * (1. - track * .75) * .9);
    yard = mix(yard, lawn * (.92 + .16 * n3), garden * .8);
    vec3 field = uCountry * (.85 + .25 * n2 + .1 * n3);${COUNTRY ? `
    field = countryColour(w, field);` : ''}
    vec3 col = mix(mix(mix(lane, field, country * (1. - track) * .9), cob, paved), yard, lot);

    // A country road keeps a strip of grass down its middle, between the wheels.

    float median = country * (1. - paved) * (1. - lot) * smoothstep(.8, .95, m.b) * smoothstep(.3, .6, n2 + n3 * .2);
    col = mix(col, grass, median * .75);

    // Polished stone in the worn middle shines a little, and standing water more.

    gRough = mix(.95, .7, paved * worn * sharp);
    gRough = mix(gRough, .25, wet * (1. - paved) * (1. - lot) * smoothstep(.27, .2, n1));

    // A gutter runs along each edge of the paving: a dark stone channel where the paved mask fades.

    float gutter = smoothstep(.22, .34, m.r) * smoothstep(.52, .4, m.r) * (1. - lot) * town;
    col = mix(col, uCobble * .45, gutter * .8 * sharp);

    // Wheel ruts: two dark grooves where the trodden track meets the rest of an earth lane.

    float rut = smoothstep(.36, .46, m.b) * smoothstep(.62, .52, m.b) * (1. - paved) * (1. - lot);
    col *= 1. - .35 * rut * (1. - smoothstep(.4, 1.2, length(fwidth(w))));

    // Mud: churned dark earth and standing puddles round the gates and wells, where carts and feet gather.

    float mud = 0.;
    for (int i = 0; i < MUD_N; i++) mud = max(mud, 1. - smoothstep(uMud[i].z * .4, uMud[i].z, distance(w, uMud[i].xy)));
    mud *= (1. - lot) * smoothstep(.3, .6, n2 + n1 * .4);
    col = mix(col, uEarth * .45, mud);
    float puddle = mud * smoothstep(.62, .7, n1 + n3 * .2);
    col = mix(col, vec3(.08, .1, .12), puddle * .8);
    gRough = mix(gRough, .2, puddle);

    // A steep street in the town is a flight of steps: a dark riser and a pale nose every 20 cm of height, where the
    // grade passes about 1 in 5 and the steps are larger than a pixel.

    vec3 wn = normalize(cross(dFdx(p), dFdy(p)));
    float grade = length(wn.xz) / max(abs(wn.y), .05), e = fract(p.y / .2);
    float street = max(paved, smoothstep(.2, .5, m.b)) * (1. - country);
    float stairs = smoothstep(.16, .24, grade) * (1. - lot) * street * (1. - smoothstep(.3, .7, fwidth(p.y / .2)));
    return col * mix(1., mix(.55, 1.15, smoothstep(0., .15, e)), stairs);
  }
`;

// Before each render through the main camera, every chunk in view picks its level by its distance from the camera,
// and the mesh draws one group per run of chunks. A material list makes three draw the groups. A list also keeps
// the ground out of the shadow casters and the card's thinning.

function lod(geo, { chunks: list, levels }) {
  const chunks = list.map(({ box, range }) => ({ range, box: new THREE.Box3(new THREE.Vector3(...box.slice(0, 3)), new THREE.Vector3(...box.slice(3))) }));
  const frustum = new THREE.Frustum(), m = new THREE.Matrix4(), prev = scene.onBeforeRender;
  scene.onBeforeRender = (...a) => {
    prev.apply(scene, a);
    const cam = a[2];
    if (cam !== camera) return;
    frustum.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const groups = [];
    for (const c of chunks) {
      if (!frustum.intersectsBox(c.box)) continue;
      const d = c.box.distanceToPoint(cam.position);
      let l = levels.length - 1;
      while (l && d < levels[l].from) l--;
      const [start, count] = c.range[l], last = groups.at(-1);
      if (last && last.start + last.count === start) last.count += count;
      else groups.push({ start, count, materialIndex: 0 });
    }
    geo.groups = groups;
  };
}

export const ground = G && (() => {
  const [ox, oz] = CITY.origin, [dx, dz] = CITY.dims;
  const mat = new THREE.MeshStandardMaterial({ roughness: .95, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 });
  const mesh = surface(new THREE.Mesh(RELIEF ? STAND_IN : new THREE.PlaneGeometry(dx, dz).rotateX(-Math.PI / 2).translate(ox + dx / 2, .03, oz + dz / 2), mat));
  if (RELIEF) {
    const wall = new THREE.MeshStandardMaterial({ color: new THREE.Color(...G.wall), roughness: .9 }), holder = new THREE.InstancedMesh(STAND_IN, wall, 0);
    mesh.material = [mat];
    scene.add(holder);
    READY.push(work('ground', null, groundMesh).then(({ grid, walls: plan }) => {
      mesh.geometry = unpack(grid.geo);
      lod(mesh.geometry, grid);
      scene.remove(holder);
      scene.add(walls(wall, plan));
    }));
  }
  const moat = moatWater();
  if (moat) scene.add(new THREE.Mesh(moat, WATER_MAT));
  const U = { uGroundMap: { value: null }, uKinds: { value: null }, uGroundBox: { value: new THREE.Vector4(ox, oz, 1 / dx, 1 / dz) },
    uCobble: { value: new THREE.Vector3(...G.cobble) }, uEarth: { value: new THREE.Vector3(...G.earth) },
    uYard: { value: new THREE.Vector3(...G.yard) }, uGrass: { value: new THREE.Vector3(...G.grass) }, uCountry: { value: new THREE.Vector3(...G.country) },
    uMud: { value: (MUD.length ? MUD : [[1e6, 1e6, 1]]).map(v => new THREE.Vector3(...v)) }, uCell: { value: G.cell }, uEdge: { value: G.edge ? 1 : 0 },
    uPoolMap: { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) }, uPoolTint: { value: pools.material.color }, ...COUNTRY ? COUNTRY_U : {} };

  // The surface keeps the hooks surface() gave it (holes), then swaps its flat colour for the ground's.

  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => {
    prev.call(mat, s, r);
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${GROUND_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float inside;
        diffuseColor.rgb = groundColour(vGW, inside);
        if (inside < .3) discard;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += texture2D(uPoolMap, (vGW.xz - uGroundBox.xy) * uGroundBox.zw).rgb * uPoolTint;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n        roughnessFactor = gRough;');
  };
  mat.customProgramCacheKey = () => 'groundmap';
  READY.push(PLANS.then(([plan, kinds]) => { U.uGroundMap.value = texture(plan, true); U.uKinds.value = texture(kinds, false); }));
  POOL_SINK.take = src => {
    U.uPoolMap.value.dispose();
    U.uPoolMap.value = poolMap(src);
  };
  return mesh;
})();

// Lamp light pools, painted into a light map at POOL_PX metres a texel, which the ground adds to its own light. On
// the ground itself a pool follows every slope, step and terrace, where a flat disc would sink into a slope or
// float over a step. The light falls off as the pools' disc texture does, and the clock dims it through their colour.

const POOL_PX = 2;
const fall = t => t < .3 ? 1 - t / .6 : t < .65 ? .5 - (t - .3) : .15 * (1 - t) / .35;
function poolMap(src) {
  const [ox, oz] = CITY.origin, [dx, dz] = CITY.dims, W = Math.ceil(dx / POOL_PX), H = Math.ceil(dz / POOL_PX);
  const sum = new Float32Array(W * H * 3), a = src.instanceMatrix.array, rgb = src.instanceColor?.array;
  for (let i = 0; i < src.count; i++) {
    const o = i * 16, R = Math.hypot(a[o], a[o + 1], a[o + 2]) / 2 / POOL_PX;
    const cx = (a[o + 12] - ox) / POOL_PX, cz = (a[o + 14] - oz) / POOL_PX;
    for (let y = Math.max(0, Math.floor(cz - R)); y <= Math.min(H - 1, Math.ceil(cz + R)); y++)
      for (let x = Math.max(0, Math.floor(cx - R)); x <= Math.min(W - 1, Math.ceil(cx + R)); x++) {
        const t = Math.hypot(x + .5 - cx, y + .5 - cz) / R;
        if (t >= 1) continue;
        const g = fall(t), k = (y * W + x) * 3;
        for (let c = 0; c < 3; c++) sum[k + c] += (rgb ? rgb[i * 3 + c] : 1) * g;
      }
  }
  const data = new Uint16Array(W * H * 4);
  const one = THREE.DataUtils.toHalfFloat(1);

  // Most of the map lies outside every pool and stays 0.

  for (let i = 0, k = 0; i < W * H; i++, k += 3) {
    data[i * 4 + 3] = one;
    if (sum[k] || sum[k + 1] || sum[k + 2]) for (let c = 0; c < 3; c++) data[i * 4 + c] = THREE.DataUtils.toHalfFloat(sum[k + c]);
  }
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
