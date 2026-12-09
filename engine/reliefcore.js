// The relief lookups that read only data, so a worker can make them from what relief.js sends it. relief.js makes
// its own from the same functions, so both give the same heights.

import { smooth } from './maths.js';

// reliefAt from the city file's relief { grid, hills }, or null for flat ground. A grid holds heights in metres at
// x0 + i * step, z0 + j * step, read bilinear and clamped at its edge. Its hills add on top.

export function reliefOf(R) {
  if (!R) return () => 0;
  const G = R.grid;
  const gridAt = (x, z) => {
    const { x0, z0, step, w, h, data } = G;
    const u = Math.min(w - 1.001, Math.max(0, (x - x0) / step)), v = Math.min(h - 1.001, Math.max(0, (z - z0) / step));
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, k = j * w + i;
    return (data[k] * (1 - fu) + data[k + 1] * fu) * (1 - fv) + (data[k + w] * (1 - fu) + data[k + w + 1] * fu) * fv;
  };
  return (x, z) => {
    let h = G ? gridAt(x, z) : 0;
    for (const k of R.hills) {
      const t = Math.hypot(x - k.at[0], z - k.at[1]) / k.r;
      if (t < 1) h += k.h * (k.shape === 'mound' ? smooth(1, k.top ?? .55, t) : (1 - t * t) ** 2);
    }
    return h;
  };
}

// The wetness at a point from the blurred water raster { x0, z0, W, H, d }, one byte a metre, or null without one.

export const wetOf = w => w && ((x, z) => {
  const i = Math.round(x - w.x0), j = Math.round(z - w.z0);
  return i < 0 || j < 0 || i >= w.W || j >= w.H ? 0 : w.d[j * w.W + i] / 255;
});

// lakeLevel and channel from the wetness, the lakes [{ box, level }] and relief.river.

export function channelOf(wet, lakes, river) {
  const lakeLevel = (x, z) => lakes.find(({ box }) => x >= box[0] && z >= box[1] && x <= box[2] && z <= box[3])?.level ?? .12;
  const channel = (x, z, h) => {
    if (!wet) return h;
    const k = smooth(0, .6, wet(x, z));
    return k ? h + (Math.min(h, lakeLevel(x, z) - river) - h) * k : h;
  };
  return { lakeLevel, channel };
}
