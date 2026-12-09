// Land and sea around the city: real elevation of coastal Ecuador and the Andes, warped onto the canon map
// by gen/terrain.py. terrain.png covers world [CX ± EXT] x [CZ ± EXT] (ground.js). R * 256 + G = elevation + 11000.
// The Pacific lies west of the traced coast. Cayambe rises east of the Root, the Andes run down the east side.

import { CLOUD_SCENE, gpuOnly } from '../../../engine/render.js';
import { cloudLayer } from '../../../engine/clouds.js';
import { edgeAt } from '../../../engine/edge.js';
import { MAP } from '../map.js';
import { FOREST } from '../outskirts.js';
import { VAST } from '../setting.js';
import { CX, CZ, EXT, K, V, boost, heightmap } from '../ground.js';
import { RELIEF, channel, groundAt, reliefAt, walls } from '../../../engine/relief.js';
import { sea } from './sea.js';
import { eggs } from './eggs.js';

const px = (x, y) => [(x - MAP.cx) * MAP.scale, (y - MAP.cy) * MAP.scale];
const SEA = -2;                 // sea surface
const FLAT = 40, BLEND = 450 * K; // flat margin round the city, then the ramp up to real terrain
const FRAME = [...px(0, 0), ...px(1272, 1600)];

// The Andes behind the suburbs stand steeper: height scales up by 1 + k near at, fading over r. The ground mesh
// keeps its 18 m grid out to x 3700 there, so the forest on those slopes sits on fine ground.

const STEEP = { at: px(1050, 900), r: 2200 * K, k: VAST ? 0 : .6 };
const MESH = [FRAME[0], FRAME[1], 3700 * K, FRAME[3]];
const steep = (x, z) => 1 + STEEP.k * Math.exp(-((x - STEEP.at[0]) ** 2 + (z - STEEP.at[1]) ** 2) / STEEP.r ** 2);

// In the vast feel (the default) ground above 800 real metres rises up to PEAK times higher by 4500 m, so the
// foothills stay low, Cayambe and Cotopaxi stand about 700 m over the city, and their peaks keep more of their
// outline in the haze.

const PEAK = VAST ? 2.5 : 1;
const lift = e => 1 + (PEAK - 1) * smooth01((e - 800) / 3700);
const smooth01 = t => (t = Math.min(1, Math.max(0, t))) * t * (3 - 2 * t);

// The forest is full below TREELINE[0] real metres and gone above TREELINE[1]. It reaches CLIMB metres past
// its traced belt, thinning with distance.

const TREELINE = [3000, 3700], CLIMB = 2500;

export function build(H, group) {
  let ships = null, hidden = null;
  // The land builds in steps after the first frame (H.slices). Once its shaders compile, its parts join the scene a
  // few per frame, so the GPU takes their buffers over several frames.

  let parts = null, clouds = null;
  load(H).then(hm => H.slices((function* () {
    const land = landField(H, hm);
    yield;
    ships = sea(H, land, SEA);
    yield;
    hidden = eggs(H, land, SEA);
    yield;

    // The lot faces come from render.js; walls adds the stairs.

    if (RELIEF) group.add(walls(new H.THREE.MeshStandardMaterial({ color: 0x15161a, roughness: .9 }), { faces: false }));
    const ground = yield* terrainMesh(H, land);
    const water = seaMesh(H, hm);
    yield;
    const lights = edgeLights(H, land, ships);
    yield;
    const trees = [...yield* jungle(H, land), ...yield* forest(H, land)];
    parts = [ground, water, ...lights, ...trees, ...ships.meshes, ...hidden.meshes];
    yield;
    clouds = [];
    for (const o of DECKS) { clouds.push(naLayer(H, hm, land, o)); yield; }
  })())).then(() => H.compile([...parts, ...clouds])).then(async () => {
    const frame = () => new Promise(r => setTimeout(r, 20));
    for (const m of clouds) { CLOUD_SCENE.add(m); m.updateMatrixWorld(); await frame(); }
    for (let i = 0; i < parts.length; i += 12) { group.add(...parts.slice(i, i + 12)); await frame(); }
    performance.mark('na:ground');
  });

  // The ships and the eggs move once the heightmap has loaded.

  return { update: t => { ships?.update(t); hidden?.update(t); } };
}

async function load(H) {
  const { n, e, bmp } = await heightmap();
  const tex = new H.THREE.Texture(bmp);
  tex.minFilter = tex.magFilter = H.THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return { n, e, tex };
}

// GLSL: bilinear real elevation from the encoded texture.

const ELEV_GLSL = `
  uniform sampler2D uElev; uniform vec4 uBox; uniform float uN;
  float texel(vec2 ij) { vec4 c = texture2D(uElev, (clamp(ij, 0., uN - 1.) + .5) / uN); return floor(c.r * 255. + .5) * 256. + floor(c.g * 255. + .5) - 11000.; }
  float elevAt(vec2 xz) {
    vec2 p = (xz - uBox.xy) / uBox.zw * uN - .5, i = floor(p), f = p - i;
    return mix(mix(texel(i), texel(i + vec2(1, 0)), f.x), mix(texel(i + vec2(0, 1)), texel(i + 1.), f.x), f.y);
  }`;
const elevUniforms = (H, hm) => ({
  uElev: { value: hm.tex }, uN: { value: hm.n },
  uBox: { value: new H.THREE.Vector4(CX - EXT, CZ - EXT, 2 * EXT, 2 * EXT) },
});

// Height field: real elevation, flat over the districts and along the highways.

function landField(H, { n, e }) {
  const polys = [...H.CITY.districts, ...(H.CITY.outskirts ?? [])].map(d => {
    const p = d.poly, xs = p.map(q => q[0]), zs = p.map(q => q[1]);
    return { p, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] };
  });
  const roads = H.CITY.highways.map(h => h.pts);
  const reach = FLAT + BLEND;
  const real = (x, z) => {
    const u = Math.min(n - 1.001, Math.max(0, (x - CX + EXT) / (2 * EXT) * n - .5));
    const v = Math.min(n - 1.001, Math.max(0, (z - CZ + EXT) / (2 * EXT) * n - .5));
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, k = j * n + i;
    return (e[k] * (1 - fu) + e[k + 1] * fu) * (1 - fv) + (e[k + n] * (1 - fu) + e[k + n + 1] * fu) * fv;
  };

  // The distance to the city: 0 inside a district, else the nearest edge of a district whose box lies within reach,
  // or the nearest highway plus FLAT / 2, whichever is less.

  const segs = [
    ...polys.flatMap(({ p }, k) => p.map((a, i) => [a, p[(i + 1) % p.length], 0, k])),
    ...roads.flatMap(l => l.slice(1).map((b, i) => [l[i], b, FLAT * .5])),
  ], sure = ([, , , k], [x0, z0, x1, z1]) => k === undefined || polys[k].box[0] - reach <= x0 && x1 <= polys[k].box[2] + reach && polys[k].box[1] - reach <= z0 && z1 <= polys[k].box[3] + reach;
  const on = polys.map(() => false), live = s => s[3] === undefined || on[s[3]];
  const distBy = near => (x, z) => {
    for (let k = 0; k < polys.length; k++) {
      const { p, box } = polys[k];
      on[k] = !(x < box[0] - reach || x > box[2] + reach || z < box[1] - reach || z > box[3] + reach);
      if (on[k] && inside(x, z, p)) return 0;
    }
    return near(x, z, live);
  };

  // cityDist(x, z, cap) gives the distance, or cap where that is less. A caller that tells distances apart only up to
  // some cap asks with it, and gets a grid of its own that drops every segment past the cap. Far from the city its
  // cells hold nothing. height tells them apart up to reach.

  const capped = new Map(), full = distBy(nearest(segs, sure));
  const cityDist = (x, z, cap) => cap === undefined ? full(x, z) : (capped.get(cap) ?? capped.set(cap, distBy(nearest(segs, sure, cap))).get(cap))(x, z);
  const reachDist = (x, z) => cityDist(x, z, reach);

  // Sea floor stays down, so the shore meets the city edge without a strip of raised ground. On a relief the city
  // ground is the relief, and the ramp runs from it up to real terrain. Under the districts' own ground it sinks 3 m,
  // so the coarse grid never shows through a terrace. Under a lake it sinks with the lake's channel.

  const height = (x, z, d = reachDist(x, z)) => {
    const r = real(x, z), base = RELIEF ? channel(x, z, reliefAt(x, z)) - (d === 0 ? 3 : .5) : -.5;
    if (r < 0) return d === 0 ? base : SEA - .5 + r * V * .3;
    const t = H.smooth(FLAT, reach, d);
    return d <= FLAT ? base : (r * V * steep(x, z) * lift(r) + boost(r)) * t + base * (1 - t);
  };
  return { real, height, cityDist };
}

function inside(x, z, p) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++)
    if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
  return c;
}

// nearest(segs, sure, cap) gives (x, z, live) => the least segDist(x, z, a, b) + add over the segments [a, b, add]
// that live passes, the same value a full scan gives, or cap where that is less. Lazy grids of 512 m and then 64 m
// cells keep, per cell, only the segments that can be nearest somewhere in it. A segment that sure(s, box) counts
// at every point of the cell bounds the answer there by its farthest corner, as does cap, and a segment whose box
// lies past that bound is dropped.

function nearest(segs, sure, cap = Infinity) {
  const keep = (from, x0, z0, S) => {
    const x1 = x0 + S, z1 = z0 + S, box = [x0, z0, x1, z1];
    let U = Infinity;
    for (const s of from) if (sure(s, box)) {
      const [a, b, add] = s;
      U = Math.min(U, add + Math.max(segDist(x0, z0, a, b), segDist(x1, z0, a, b), segDist(x0, z1, a, b), segDist(x1, z1, a, b)));
    }
    U = Math.min(U, cap) + 1e-3;
    return from.filter(([a, b, add]) => add + Math.max(0, Math.min(a[0], b[0]) - x1, x0 - Math.max(a[0], b[0]), Math.min(a[1], b[1]) - z1, z0 - Math.max(a[1], b[1])) <= U);
  };
  const grid = (S, from) => {
    const cells = new Map();
    return (x, z) => {
      const gx = Math.floor(x / S), gz = Math.floor(z / S), k = gx * 65536 + gz;
      let l = cells.get(k);
      if (!l) cells.set(k, l = keep(from(x, z), gx * S, gz * S, S));
      return l;
    };
  };
  const fine = grid(64, grid(512, () => segs));
  return (x, z, live) => {
    let d = Infinity;
    for (const s of fine(x, z)) if (live(s)) d = Math.min(d, segDist(x, z, s[0], s[1]) + s[2]);
    return Math.min(d, cap);
  };
}
function segDist(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}

// Grid lines STEP m apart over the map frame, widening by 8 % a step out to the edge.

const STEP = 18 * K;
function axis(lo, hi, min, max) {
  const a = [];
  for (let v = lo; v <= hi; v += STEP) a.push(v);
  for (let s = STEP, v = lo; v > min; ) a.unshift(v -= (s *= 1.08));
  for (let s = STEP, v = a.at(-1); v < max; ) a.push(v += (s *= 1.08));
  return a;
}

function* terrainMesh(H, land) {
  const { THREE } = H;
  const xs = axis(MESH[0], MESH[2], CX - EXT, CX + EXT), zs = axis(MESH[1], MESH[3], CZ - EXT, CZ + EXT);
  const W = xs.length, D = zs.length;
  const pos = new Float32Array(W * D * 3), elev = new Float32Array(W * D);
  for (let j = 0; j < D; j++, yield) for (let i = 0; i < W; i++) {
    const k = j * W + i, x = xs[i], z = zs[j];
    pos[k * 3] = x; pos[k * 3 + 1] = land.height(x, z); pos[k * 3 + 2] = z;
    elev[k] = land.real(x, z);
  }
  const idx = new Uint32Array((W - 1) * (D - 1) * 6);
  for (let j = 0, o = 0; j < D - 1; j++, yield) for (let i = 0; i < W - 1; i++) {
    const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
    idx.set([a, c, b, b, c, d], o); o += 6;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aElev', new THREE.BufferAttribute(elev, 1));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  yield;
  geo.computeVertexNormals();
  gpuOnly(geo);
  yield;

  const mat = new THREE.ShaderMaterial({
    uniforms: { ...H.U, uMoon: { value: new THREE.Vector3(300, 800, 200).normalize() }, uCentre: { value: new THREE.Vector2(CX, CZ) } },
    polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 4,
    vertexShader: `
      attribute float aElev; varying vec3 vW, vN; varying float vE;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.);
        vW = w.xyz; vN = normal; vE = aElev;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform vec3 uMoon; uniform vec2 uCentre; varying vec3 vW, vN; varying float vE;
      ${H.FOG_GLSL}
      void main(){
        if (vW.y > uClipTop) discard;
        vec3 n = normalize(vN);
        float slope = 1. - n.y;

        // Lowland scrub, cloud forest, paramo grass, bare rock on steep ground, glacier on the peaks. The lowland is
        // dark olive, so it never reads as night sea.
        vec3 col = mix(vec3(.02, .028, .013), vec3(.008, .012, .011), smoothstep(300., 1500., vE));
        col = mix(col, vec3(.019, .02, .016), smoothstep(2700., 3900., vE));
        col = mix(col, vec3(.022, .021, .021), smoothstep(.3, .65, slope) + smoothstep(4300., 4700., vE) * .7);
        float snow = smoothstep(4650., 4950., vE + n.y * 120.) * (1. - smoothstep(.6, .85, slope));
        col = mix(col, vec3(.2, .24, .31), snow);
        col = mix(col, vec3(.018, .025, .013), smoothstep(-.5, -.2, -abs(vW.y + .5)));

        // A pale band of sand and mud where the land meets the sea.
        col = mix(col, vec3(.08, .07, .052), smoothstep(-3., 0., vE) * (1. - smoothstep(2., 9., vE)));

        float moon = max(dot(n, uMoon), 0.);
        vec3 lit = col * (.55 + .5 * n.y) + col * moon * (1.1 + snow * 1.5);

        // Engine fog near the city. High ground keeps more of its silhouette. The rim fades into the sky.
        vec3 f = fogged(lit, vW);
        float dist = distance(cameraPosition, vW);
        vec3 thin = mix(lit, uFog * 1.2, smoothstep(uFogNear, uFogFar * ${VAST ? 3.5 : 1.7}, dist) * ${VAST ? .7 : .9});
        f = mix(f, thin, smoothstep(60., 600., vW.y));
        f = mix(f, uFog, smoothstep(${(7000 * K).toFixed(1)}, ${(12500 * K).toFixed(1)}, length(vW.xz - uCentre)));
        gl_FragColor = vec4(f, 1.);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.tris = idx.length / 3;
  return mesh;
}

// The Pacific: a dark sheet with slow moonlit swell, paler over the shelf. Land texels discard it. It draws
// after the opaque scene, so pixels under land and city fail the depth test before its shader runs.

function seaMesh(H, hm) {
  const { THREE } = H;
  const geo = new THREE.PlaneGeometry(2 * EXT, 2 * EXT).rotateX(-Math.PI / 2).translate(CX, SEA, CZ);
  const sea = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: { ...H.U, ...elevUniforms(H, hm), uMoon: { value: new THREE.Vector3(300, 800, 200).normalize() }, uCentre: { value: new THREE.Vector2(CX, CZ) } },
    polygonOffset: true, polygonOffsetFactor: 6, polygonOffsetUnits: 6,
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform float uTime; uniform vec3 uMoon; uniform vec2 uCentre; varying vec3 vW;
      ${H.FOG_GLSL}
      ${H.WATER_GLSL}
      ${ELEV_GLSL}
      void main(){
        if (vW.y > uClipTop) discard;
        float e = elevAt(vW.xz);
        if (e > 0.) discard;

        // Shelf water is paler; a foam line follows the last few metres of depth.

        vec3 col = waterColor(vW, smoothstep(-14., -1., e), .25);
        col += vec3(.004, .009, .01) * smoothstep(-300., -10., e);
        vec3 f = fogged(col, vW);
        f = mix(f, uFog, smoothstep(${(7000 * K).toFixed(1)}, ${(12500 * K).toFixed(1)}, length(vW.xz - uCentre)));
        gl_FragColor = vec4(f, 1.);
      }`,
  }));
  sea.renderOrder = 1;
  return sea;
}

// Open land: 0 over the districts and highways, 1 past the ramp up to real terrain, 50 m a texel.

function openLand(H, land) {
  const M = 512, open = new Uint8Array(M * M);
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const x = CX - EXT + (i + .5) / M * 2 * EXT, z = CZ - EXT + (j + .5) / M * 2 * EXT, r = FLAT + BLEND;
    const near = x > FRAME[0] - r && x < FRAME[2] + r && z > FRAME[1] - r && z < FRAME[3] + r;
    open[j * M + i] = near ? 255 * H.smooth(FLAT, r, land.cityDist(x, z)) : 255;
  }
  const tex = new H.THREE.DataTexture(open, M, M, H.THREE.RedFormat);
  tex.minFilter = tex.magFilter = H.THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// The Andes deck draws only on 250 m cells where its mask can be above 0, plus one cell of margin, so
// pixels over the city and the low coast never run its shader. The shader still masks each pixel.

function peakCells(H, land, y) {
  const C = 250, n = Math.ceil(2 * EXT / C), x0 = CX - EXT, z0 = CZ - EXT, r = FLAT + BLEND, hit = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1], [.5, .5]]) {
      const x = x0 + (i + u) * C, z = z0 + (j + v) * C, g = land.real(x, z);
      const near = x > FRAME[0] - r && x < FRAME[2] + r && z > FRAME[1] - r && z < FRAME[3] + r;
      if (g > 1800 && g < 3150 && (!near || land.cityDist(x, z) > FLAT)) { hit[j * n + i] = 1; break; }
    }
  }
  const pos = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let on = false;
    for (let dj = -1; dj <= 1 && !on; dj++) for (let di = -1; di <= 1 && !on; di++) on = !!hit[(j + dj) * n + i + di];
    if (!on) continue;
    const a = x0 + i * C, b = z0 + j * C;
    pos.push(a, y, b, a, y, b + C, a + C, y, b, a + C, y, b, a, y, b + C, a + C, y, b + C);
  }
  const g = new H.THREE.BufferGeometry();
  g.setAttribute('position', new H.THREE.Float32BufferAttribute(pos, 3));
  return g;
}

// The Andes deck shows only where the ground under it is high, so valleys fill and the summits stand clear.
// The city layer holds cumulus: flat bases, domed tops, the neon glow on the underside, and a clear space
// round the camera. A thin layer of stretched wisps drifts at tower-top height, so the tallest towers pierce
// it. Seen from inside or above, both city layers thin out, so they never veil the districts.

const PEAK_MASK = `
        float ground = elevAt(vW.xz);
        mask = smoothstep(1800., 2600., ground) * (1. - smoothstep(${(2900 - 150).toFixed(1)}, ${(2900 + 250).toFixed(1)}, ground));
        mask *= texture(uOpen, (vW.xz - uBox.xy) / uBox.zw).r;
        if (mask <= 0.) discard;`;

// New Angeles' decks span its heightmap and read its elevation. The Andes deck adds the peak cells and the mask.

const naLayer = (H, hm, land, { peaks = false, ...o }) => cloudLayer(H, { ...o, centre: [CX, CZ], extent: EXT, glsl: ELEV_GLSL,
  uniforms: { ...elevUniforms(H, hm), ...peaks ? { uOpen: { value: openLand(H, land) } } : {} },
  ...peaks ? { geo: peakCells(H, land, (o.y0 + o.y1) / 2), mask: PEAK_MASK } : {} });

const DECKS = [
  { y0: 2900 * V * lift(2900) + boost(2900) - 40, y1: 2900 * V * lift(2900) + boost(2900) + 90, cell: 100, tile: 9000, cover: .8, peaks: true },
  { y0: 720, y1: 1080, cell: 100, tile: 6500, cover: .5, glow: [.16, .07, .1], near: 140, reach: 9000, above: .25 },
  // With heights on, Chakana's streets stand near 250 m, so the low deck rises 120 m to stay over them.
  { y0: 230 + (RELIEF ? 120 : 0), y1: 320 + (RELIEF ? 120 : 0), cell: 90, tile: 5000, cover: .7, glow: [.22, .1, .14], dome: false, stretch: 3, erode: 1.2, near: 120, reach: 9000, above: .5 },
];

// Edge lights: Andean villages and roads, Ecuadorian suburbs E and SE, violet agriplexes NW,
// field lights on the agricultural plots, buoy grids and barges offshore.

// Jungle round the city: canopies thin out over about 900 m from the city edge, with lit shacks
// among the trees near it, so the city bleeds into green instead of ending at a line.

function* jungle(H, land) {
  const { THREE } = H;
  const r = H.rng(H.hash(5521, 803));
  const edges = H.CITY.districts.flatMap(d => d.poly.map((q, i) => [q, d.poly[(i + 1) % d.poly.length]]));

  // Clumps pick a border edge by length, so long straight borders get as much forest as jagged ones, and their
  // distance out skews toward the border, so the forest reaches the city instead of leaving a bare band.

  const sum = [];
  edges.reduce((t, [[ax, az], [bx, bz]]) => (sum.push(t + Math.hypot(bx - ax, bz - az)), sum.at(-1)), 0);
  const byLength = q => { let lo = 0, hi = sum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (sum[m] < q * sum.at(-1)) lo = m + 1; else hi = m; } return lo; };
  const OLD = new URLSearchParams(location.search).get('infill') === '0';

  // Trees keep off the city, but grow up to its edge and into the ground where the edge frays. Outside the city
  // they also keep off the ground a landmark holds, such as the power plant's clearing.

  const tooClose = (x, z, d, gap) => OLD ? d < gap : d > 0 ? d < 3 || edgeAt(x, z) > .3 : edgeAt(x, z) > -.05;

  // Inside a district the land mesh sinks under the city ground, so on a relief the trees there stand on the city ground.

  const top = (x, z, d) => RELIEF && d === 0 ? groundAt(x, z) : land.height(x, z, d);
  const crowns = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), 45000);
  const huts = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: .9 }), 1500);
  const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), 1500);
  const o = new THREE.Object3D(), c = new THREE.Color();
  let nc = 0, nh = 0;
  for (let tries = 0; tries < 120000 && nc < crowns.instanceMatrix.count; tries++) {
    if (tries % 2000 === 1999) yield;
    const q = r(), [[ax, az], [bx, bz]] = edges[OLD ? Math.floor(q * edges.length) : byLength(q)], t = r();
    const dir = r() * Math.PI * 2, u = r(), out = 20 + (OLD ? u : u * u) * 900;
    const x = ax + (bx - ax) * t + Math.cos(dir) * out, z = az + (bz - az) * t + Math.sin(dir) * out;
    const d = land.cityDist(x, z);
    if (tooClose(x, z, d, 15) || r() > Math.exp(-d / 380) || land.real(x, z) < 2) continue;
    const y = top(x, z, d);

    // A clump of four to eight crowns. On the low flats by the water they are mangroves, wide, flat and olive.

    for (let k = 4 + Math.floor(r() * 5); k > 0 && nc < crowns.instanceMatrix.count; k--) {
      const tx = x + (r() - .5) * 26, tz = z + (r() - .5) * 26, s = 4 + r() * 5, e = land.real(tx, tz), td = land.cityDist(tx, tz);
      if (tooClose(tx, tz, td, 12) || e < 2) continue;
      const m = e < 12, w = m ? 1.4 : 1, tall = m ? .4 : 1;
      o.position.set(tx, top(tx, tz, td) + s * .6 * tall, tz); o.rotation.set(0, r() * 6, 0);
      o.scale.set(s * w * (.8 + r() * .5), s * tall * (.55 + r() * .4), s * w * (.8 + r() * .5));
      o.updateMatrix(); crowns.setMatrixAt(nc, o.matrix);
      crowns.setColorAt(nc++, m ? c.setRGB(.03 + r() * .015, .04 + r() * .02, .018 + r() * .01)
        : c.setRGB(.022 + r() * .02, .045 + r() * .035, .025 + r() * .015));
    }
    if (d < 260 && nh < huts.instanceMatrix.count && r() < .12) {
      const w = 3 + r() * 4, h = 2.5 + r() * 2;
      o.position.set(x + 6, y + h / 2, z); o.rotation.set(0, r() * 6, 0); o.scale.set(w, h, w * (.6 + r() * .5)); o.updateMatrix();
      huts.setMatrixAt(nh, o.matrix); huts.setColorAt(nh, c.setRGB(.09, .075, .06));
      o.scale.set(.6, .5, .1); o.position.y = y + h * .55; o.translateZ(w * .35); o.updateMatrix();
      lamps.setMatrixAt(nh, o.matrix); lamps.setColorAt(nh++, c.setRGB(...(r() < .8 ? [1.1, .62, .25] : [.5, .8, 1])));
    }
  }
  crowns.count = nc; huts.count = lamps.count = nh;
  for (const m of [huts, lamps]) m.computeBoundingSphere();
  return [...yield* chunked(H, crowns, 500), huts, lamps];
}

// The Andes forest past the suburbs: a closed canopy over the traced belt, one crown per jittered 8 m cell. Past
// the belt it climbs the slopes and thins with distance. Toward the treeline the crowns thin, shrink and darken,
// and the line itself wanders by up to 250 m of elevation.

function* forest(H, land) {
  const { THREE } = H, r = H.rng(H.hash(7177, 233)), { smooth } = H;
  const xs = FOREST.map(p => p[0]), zs = FOREST.map(p => p[1]), at = [];
  const edges = FOREST.map((q, i) => [q, FOREST[(i + 1) % FOREST.length]]);
  const belt = nearest(edges.map(([a, b]) => [a, b, 0]), () => true), all = () => true, outside = (x, z) => belt(x, z, all);
  for (let z = Math.min(...zs) - CLIMB; z < Math.max(...zs) + CLIMB; z += 8, yield) for (let x = Math.min(...xs) - CLIMB; x < Math.max(...xs) + CLIMB; x += 8) {
    const tx = x + (r() - .5) * 6, tz = z + (r() - .5) * 6, roll = r(), e = land.real(tx, tz);
    if (e < 2) continue;
    const line = 1 - smooth(TREELINE[0], TREELINE[1], e + 250 * (Math.sin(tx * .0041 + tz * .0017) * .6 + Math.sin(tz * .0063 - tx * .0029) * .4));
    if (roll > line) continue;
    const near = inside(tx, tz, FOREST) ? 1 : Math.exp(-outside(tx, tz) / 900);
    if (roll > line * near || land.cityDist(tx, tz, 5) <= 4) continue;
    at.push([tx, tz, line]);
  }
  const crowns = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), at.length);
  const o = new THREE.Object3D(), c = new THREE.Color();
  for (const [i, [x, z, line]] of at.entries()) {
    if (i % 4000 === 3999) yield;
    const s = (4.5 + r() * 4) * (.45 + .55 * line), k = .7 + .3 * line;
    o.position.set(x, land.height(x, z) + s * .6, z); o.rotation.set(0, r() * 6, 0);
    o.scale.set(s * (.8 + r() * .5), s * (.55 + r() * .4), s * (.8 + r() * .5));
    o.updateMatrix(); crowns.setMatrixAt(i, o.matrix);
    crowns.setColorAt(i, c.setRGB((.02 + r() * .02) * k, (.04 + r() * .04) * k, (.022 + r() * .015) * k));
  }
  return yield* chunked(H, crowns, 500);
}

// The canopy rings the whole city, so one mesh would never leave the view. Grid chunks let each one be culled.

function* chunked(H, src, size) {
  const { THREE } = H, a = src.instanceMatrix.array, cells = new Map(), out = [];
  for (let i = 0; i < src.count; i++) {
    const key = `${Math.floor(a[i * 16 + 12] / size)},${Math.floor(a[i * 16 + 14] / size)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(i);
  }
  yield;
  for (const idx of cells.values()) {
    const m = new THREE.InstancedMesh(src.geometry, src.material, idx.length);
    idx.forEach((i, j) => {
      m.instanceMatrix.array.set(a.subarray(i * 16, i * 16 + 16), j * 16);
      m.instanceColor ??= new THREE.InstancedBufferAttribute(new Float32Array(idx.length * 3), 3);
      m.instanceColor.array.set(src.instanceColor.array.subarray(i * 3, i * 3 + 3), j * 3);
    });
    m.computeBoundingSphere();
    out.push(m);
    yield;
  }
  return out;
}

function edgeLights(H, land, sea) {
  const { THREE } = H;
  const r = H.rng(H.hash(1871, 4405));
  const small = { p: [], c: [] }, big = { p: [], c: [] };
  const SODIUM = [1, .55, .22], COOL = [.7, .8, 1], VIOLET = [.8, .25, 1], BUOY = [.4, .9, 1];
  const add = (set, x, z, c, k, lift = 3) => {
    const e = land.real(x, z);
    set.p.push(x, e < 0 ? SEA + .6 : land.height(x, z) + lift, z);
    set.c.push(c[0] * k, c[1] * k, c[2] * k);
  };
  const open = (x, z, d = 80) => land.cityDist(x, z) > d;
  const steep = (x, z) => Math.abs(land.real(x + 20, z) - land.real(x - 20, z)) + Math.abs(land.real(x, z + 20) - land.real(x, z - 20));
  const gauss = () => (r() + r() + r() - 1.5) * 1.15;

  // Andean villages on habitable slopes east of the coast plain.
  for (let tries = 0, towns = 0; tries < 6000 && towns < 90; tries++) {
    const x = CX + (r() - .5) * 15000 * K, z = CZ + (r() - .5) * 15000 * K, e = land.real(x, z);
    if (e < 900 || e > 3600 || steep(x, z) > 900 || !open(x, z, 150)) continue;
    towns++;
    const n = 4 + Math.floor(r() * r() * 40), s = 10 + Math.sqrt(n) * 6;
    for (let i = 0; i < n; i++) {
      const px = x + gauss() * s, pz = z + gauss() * s;
      if (open(px, pz) && land.real(px, pz) > 0) add(small, px, pz, r() < .8 ? SODIUM : COOL, .45 + r() * .5);
    }
  }

  // Suburb carpets: east of Rabotgorod and the slum ring beyond Guayaquil. They light the outskirts' lanes too,
  // but not the forest.
  const lane = (x, z) => (H.CITY.outskirts ?? []).some(o => inside(x, z, o.poly));
  for (const [cx, cz, sx, sz, n] of [[...px(945, 1072), 700 * K, 900 * K, 1500], [...px(1340, 1350), 900 * K, 1100 * K, 1300], [...px(1100, 860), 500 * K, 600 * K, 900]]) {
    for (let i = 0; i < n; i++) {
      const x = cx + gauss() * sx, z = cz + gauss() * sz;
      const l = lane(x, z);
      if ((l || open(x, z)) && !inside(x, z, FOREST) && land.real(x, z) > 0) add(small, x, z, r() < .85 ? SODIUM : COOL, (l ? .5 : .2) + r() * .35, l ? 6 : 3);
    }
  }

  // Agriplexes north-west: field grids of faint violet lamps round a few glowing towers.
  const [ax, az] = px(275, 175);
  for (let k = 0; k < 14; k++) {
    const x0 = ax + gauss() * 900 * K, z0 = az + gauss() * 700 * K, ry = r() * Math.PI;
    if (land.real(x0, z0) <= 0 || !open(x0, z0, 150)) continue;
    add(big, x0, z0, VIOLET, 1.1, 30 + r() * 40);
    const c = Math.cos(ry), s = Math.sin(ry);
    for (let i = -4; i <= 4; i++) for (let j = -3; j <= 3; j++) {
      const u = i * 22, w = j * 22, x = x0 + u * c - w * s, z = z0 + u * s + w * c;
      if (land.real(x, z) > 0 && open(x, z)) add(small, x, z, VIOLET, .2);
    }
  }

  // Agricultural plots inside the city ring: sparse security lights on a grid, where no district covers them.
  for (const [x0, z0] of [px(767, 1127), px(687, 1208)]) for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) {
    const x = x0 + i * 30, z = z0 + j * 30;
    if (r() < .5 && open(x, z, 60) && land.real(x, z) > 0) add(small, x, z, [.9, .85, .7], .25);
  }

  // Offshore aquaculture: buoy grids on the shelf, with a few lit barges and freighters.
  for (let tries = 0, farms = 0; tries < 20000 && farms < 40; tries++) {
    const x = FRAME[0] + r() * (FRAME[2] - FRAME[0]), z = FRAME[1] + r() * (FRAME[3] - FRAME[1]), e = land.real(x, z);
    if (e > -20 || e < -400) continue;
    const ry = r() * Math.PI, c = Math.cos(ry), s = Math.sin(ry), nx = 3 + Math.floor(r() * 6), nz = 3 + Math.floor(r() * 4);

    // A grid claims the disc round itself and its barge in the sea's register, or it moves on.

    const hx = (nx - 1) * 7, hz = (nz - 1) * 7, gx = x + hx * c - hz * s, gz = z + hx * s + hz * c, gr = Math.hypot(hx, hz) + 25;
    if (sea && !sea.free(gx, gz, gr)) continue;
    sea?.claim(gx, gz, gr);
    farms++;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const u = i * 14, w = j * 14, bx = x + u * c - w * s, bz = z + u * s + w * c;
      if (land.real(bx, bz) < -5) add(small, bx, bz, BUOY, .22);
    }
    if (r() < .4) add(big, x - 20 * s, z + 20 * c, SODIUM, .6);
  }
  for (let k = 0; k < 30; k++) {
    const x = CX + (r() - .5) * 16000 * K, z = CZ + (r() - .5) * 16000 * K;
    if (land.real(x, z) < -500) add(big, x, z, [1, .9, .8], .5);
  }

  const points = (set, size) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(set.p, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(set.c, 3));
    return new THREE.Points(geo, new THREE.PointsMaterial({ size, sizeAttenuation: true, vertexColors: true, fog: true }));
  };
  return [points(small, 4), points(big, 9)];
}
