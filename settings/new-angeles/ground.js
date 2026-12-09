// The heightmap and the city's ground, from one source. terrain.png holds real elevation warped onto the canon map
// (gen/terrain.py). terrain.js draws the land from it, and the city stands on it too.
//
// The city ground is the real elevation blurred to district scale, so streets stay buildable, plus the Cayambe massif
// under the Root, so the Plaza del Cielo stands at its canon 4,700 m. It reaches the engine as city.relief.grid in
// world metres (engine/relief.js). Lots level on 1.5 m terraces.
//
// K turns horizontal 1x metres (3.6 m per map px) into metres at the current scale. The heightmap is warped onto
// map px, so it stretches with the map. Heights stay in metres.

import { MAP } from './map.js';

export const K = MAP.scale / 3.6;
export const CX = -158 * K, CZ = 1476 * K, EXT = 13000 * K;
export const V = .05;

// GV sets the city ground's world metres per real metre and BLUR its blur in world metres.

const GV = V, BLUR = 300 * K;

// The lowland boost makes the low ground BOOST times as steep, 8 by default, so the hills read beside full-size
// towers. It adds world metres that grow with the real height and level off past LOW, so the slopes above stay as
// they are and the mountains rise by at most (BOOST - 1) LOW V. Both the land and the city ground add it.

const BOOST = 8, LOW = 600;
export const boost = e => V * (BOOST - 1) * LOW * Math.tanh(Math.max(0, e) / LOW);

// The Root's plaza level in real metres, and the massif round it: flat to TOP metres from the Root, then down to the
// blurred land by FOOT metres. TOP stays at 1x, as the hall under the plaza keeps its real size.

const PLAZA = 4700, TOP = 220, FOOT = 1500 * K;

// The south is coastal plain in canon, though the warp lays Guayaquil's east edge on the foothills. South of
// SOUTH[0] the ground eases down to at most COAST metres by SOUTH[1].

const SOUTH = [800 * K, 1800 * K], COAST = 12, SEA_BED = -4;
const sm = t => (t = Math.min(1, Math.max(0, t))) * t * (3 - 2 * t);

// The decoded heightmap: n texels a side, e in real metres, and the bitmap for the shaders. It loads once, and
// HEIGHTMAP holds it from then on, for code that must not wait a microtask for it.

export let HEIGHTMAP = null;

// The land worker (landmarks/land.worker.js) starts with the heightmap, while the city still loads. A module worker
// loads its script through the page's main thread, so one started later waits until the landmarks have built.
// terrain.js posts it its work. failed marks a worker whose script did not load before anyone listened.

export let LAND_WORKER = null;
let hm = null;
export const heightmap = () => hm ??= (async () => {
  if (typeof Worker !== 'undefined' && new URLSearchParams(location.search).get('worker') !== '0') try {
    LAND_WORKER = new Worker(new URL('./landmarks/land.worker.js', import.meta.url), { type: 'module' });
    LAND_WORKER.onerror = e => { e.preventDefault?.(); LAND_WORKER.failed = true; };
  } catch { LAND_WORKER = null; }
  const url = new URL('./landmarks/terrain.png', import.meta.url);
  const bmp = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const cv = new OffscreenCanvas(bmp.width, bmp.height), g = cv.getContext('2d');
  g.drawImage(bmp, 0, 0);
  const px = g.getImageData(0, 0, bmp.width, bmp.height).data, n = bmp.width, e = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) e[i] = px[i * 4] * 256 + px[i * 4 + 1] - 11000;
  return HEIGHTMAP = { n, e, bmp };
})();

// Three box blurs of radius r make a near-Gaussian of sigma sqrt(r (r + 1)), in texels.

function blur(a, w, h, r) {
  const t = new Float32Array(a.length);
  for (let pass = 0; pass < 3; pass++) for (const [src, dst, along, across, step, stride] of [[a, t, w, h, 1, w], [t, a, h, w, w, 1]]) {
    for (let j = 0; j < across; j++) {
      const o = j * stride;
      let s = 0;
      for (let k = -r; k <= r; k++) s += src[o + Math.min(along - 1, Math.max(0, k)) * step];
      for (let i = 0; i < along; i++) {
        dst[o + i * step] = s / (2 * r + 1);
        s += src[o + Math.min(along - 1, i + r + 1) * step] - src[o + Math.max(0, i - r) * step];
      }
    }
  }
}

// city.relief for the engine: the blurred ground over the map frame and 1.2 km round it, at the heightmap's texel.

export async function cityGround(city) {
  const { n, e } = await heightmap(), T = 2 * EXT / n;
  const [ox, oz] = city.origin, [dx, dz] = city.dims, pad = 1200 * K;
  const i0 = Math.floor((ox - pad - CX + EXT) / T), j0 = Math.floor((oz - pad - CZ + EXT) / T);
  const w = Math.ceil((dx + 2 * pad) / T), h = Math.ceil((dz + 2 * pad) / T), g = new Float32Array(w * h);
  const sea = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const v = e[(j0 + j) * n + i0 + i];
    g[j * w + i] = Math.max(0, v);
    sea[j * w + i] = v <= 0 ? 1 : 0;
  }
  const r = Math.max(1, Math.round((Math.sqrt(1 + 4 * (BLUR / T) ** 2) - 1) / 2));
  blur(g, w, h, r);
  blur(sea, w, h, r);

  const x0 = CX - EXT + (i0 + .5) * T, z0 = CZ - EXT + (j0 + .5) * T, [rx, rz] = city.root;
  const at = (x, z) => g[Math.round((z - z0) / T) * w + Math.round((x - x0) / T)];
  const lift = PLAZA - at(rx, rz);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const d = Math.hypot(x0 + i * T - rx, z0 + j * T - rz), t = sm((d - TOP) / (FOOT - TOP));
    const y = (g[j * w + i] + lift * (1 - t)) * GV + boost(g[j * w + i]) * t, s = sm((z0 + j * T - SOUTH[0]) / (SOUTH[1] - SOUTH[0]));
    const c = y + (Math.min(y, COAST) - y) * s;

    // Sea and estuary sink to SEA_BED under the sea's surface, so the blur does not spread land over the water.

    g[j * w + i] = c + (SEA_BED - c) * sm((sea[j * w + i] - .35) / .3);
  }
  city.relief = { terrace: 1.5, platforms: 'lots', river: 2, hump: 0, hills: [], grid: { x0, z0, step: T, w, h, data: g } };
}
