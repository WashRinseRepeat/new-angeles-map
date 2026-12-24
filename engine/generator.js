// City build: lot frames, zones, block sites, filler, generate() and the showcase.

import * as THREE from 'three';
import { SOIL, buildSoil } from './soil.js';
import { S, H } from './state.js';
import { AREAS, AXIS_LO, BLOCK, CENTRE, CENTRE_R, CITY, STYLES, density, hash, lerp, mapToWorld, mixStyle, pickStyle, quarterAt, rng, sdPoly, smooth, styleAt, vnoise } from './core.js';
import { SETTING, atRoot, inPack } from './setting.js';
import { decode, encode, snap } from './fillbake.js';
import { chamferSteps, edgeAt, finish } from './edge.js';
import { camera, controls, label } from './render.js';
import { DECOR, INSTANCED, PROPS, SHAPES, SKINS, beacon, bld, glow, glows, holo, neon, pool, pools, prop, puffs, put, restoreTiles, roof, sign, signs, texts, tileState, tiling, untile, FRAME } from './instances.js';
import { KITS, M, buildTall, flushMerged, merged, pick, prism, resetMerged, scalePoly, yard } from './grammar.js';
import { saveCity } from './citycache.js';
import { CORRIDORS, HIGHWAYS, PILLARS, STREETS, corridorIn, traffic } from './transport.js';
import { RELIEF, surfaceAt } from './relief.js';

// ---------- preview modes: ?showcase=<family> lays out one kit family, ?focus=<slug> flies to a place ----------

export const QUERY = new URLSearchParams(location.search);
export const SHOWCASE = QUERY.get('showcase');
export async function showcase(fam) {
  const mod = await import(inPack(`kits/${fam}.js`)), names = Object.keys(mod.kits(H));

  // A district family shows in its own style. Other families show at both ends of the style axis and halfway.

  const showStyle = w => STYLES[fam] ? { ...STYLES[fam], id: fam, mix: [[fam, 1]] } : mixStyle(w);
  names.forEach((k, i) => [0, .5, 1].forEach((w, j) => {
    const x = (i - (names.length - 1) / 2) * 60, z = (j - 1) * 60;
    KITS[k](x, z, 28, showStyle(w), 1, rng(hash(i, j)));
    label(k, 'district', new THREE.Vector3(x, 45, z));
  }));

  // Block kits get a row of 110 × 80 m blocks behind the lot kits.

  Object.entries(mod.blocks?.(H) ?? {}).forEach(([k, { build }], i, all) => {
    const x = (i - (all.length - 1) / 2) * 160;
    build(x, -260, 110, 80, showStyle(0), rng(hash(i, 77)));
    label(k, 'district', new THREE.Vector3(x, 60, -260));
  });
  for (const m of INSTANCED) {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    for (const a of ['aBase', 'aWin', 'aP', 'aSkin', 'aSeed', 'aSlot', 'aMouth0', 'aMouth1']) if (m.geometry.attributes[a]) m.geometry.attributes[a].needsUpdate = true;
  }
  controls.target.set(0, 10, 0);
  camera.position.set(0, 140, 240);
}

// ---------- generator ----------

// Minimum-area rectangle of a lot: kits build in that frame.

export function lotFrame(poly) {
  let best = null;
  for (let i = 0; i < poly.length; i++) {
    const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % poly.length];
    const phi = Math.atan2(bz - az, bx - ax), c = Math.cos(phi), s = Math.sin(phi);
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const [x, z] of poly) {
      const u = x * c + z * s, v = -x * s + z * c;
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    const area = (u1 - u0) * (v1 - v0);
    if (!best || area < best.area) {
      const um = (u0 + u1) / 2, vm = (v0 + v1) / 2;
      best = { area, cx: um * c - vm * s, cz: um * s + vm * c, w: u1 - u0, d: v1 - v0, a: -phi };
    }
  }
  best.c = Math.cos(best.a); best.s = Math.sin(best.a); best.poly = poly;
  return best;
}
export const FRAMES = CITY.lots.map(lotFrame);

// A point inside a frame's full rectangle, grown by pad.

const within = (f, x, z, pad = 0) => {
  const X = x - f.cx, Z = z - f.cz;
  return Math.abs(X * f.c - Z * f.s) < f.w / 2 + pad && Math.abs(X * f.s + Z * f.c) < f.d / 2 + pad;
};

// A style with lotMax cuts any lot wider than that into a grid of pieces, so kits sized for normal lots fill a
// lot that covers a whole block. lotCut cuts any side longer than that, so long lots become house plots too.
// A piece builds only if all its corners sit inside the lot.

const lotPieces = (f, { lotMax: max, lotCut: cut } = {}) => {
  if (cut && Math.max(f.w, f.d) > cut) max = cut;
  else if (!max || Math.min(f.w, f.d) <= max) return [f];
  const nu = Math.ceil(f.w / max), nv = Math.ceil(f.d / max), w = f.w / nu, d = f.d / nv, out = [];
  const at = (u, v) => [f.cx + u * f.c + v * f.s, f.cz - u * f.s + v * f.c];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const u = (i - (nu - 1) / 2) * w, v = (j - (nv - 1) / 2) * d;
    const poly = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => at(u + a * w / 2, v + b * d / 2));
    if (poly.some(([x, z]) => sdPoly(x, z, f.poly) < -1)) continue;
    const [cx, cz] = at(u, v);
    out.push({ ...f, cx, cz, w, d, poly: [...poly, poly[0]] });
  }
  return out;
};

// Blocks with no lot centre inside them. Lot centres sit in 50 m buckets, so each block checks only its neighbours.

let YARDS = null;
function lotlessBlocks() {
  const B = 50, cells = new Map();
  for (const f of FRAMES) {
    const k = `${Math.floor(f.cx / B)},${Math.floor(f.cz / B)}`;
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(f);
  }
  return ALL_BLOCK_FRAMES.filter(b => {
    const R = Math.ceil(Math.hypot(b.w, b.d) / 2 / B);
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++)
      for (const f of cells.get(`${Math.floor(b.cx / B) + i},${Math.floor(b.cz / B) + j}`) ?? []) if (within(b, f.cx, f.cz)) return false;
    return true;
  });
}

// City dials scale heights, built lots, street lights and each block zone's cap. The first build uses the defaults of
// the pack's cityTune rows. skew bends small-lot heights toward low, so tall ones grow rarer. small scales each
// style's smallShare.

export const CITYTUNE = { skew: 1.4, small: 1, needles: 0, needleTop: 350, shapes: 1, ...SETTING.kits.tune, ...Object.fromEntries(SETTING.kits.cityTune.map(([k, , , , , def]) => [k, def])) };

// Mega-housing fills a whole city block. A pack's block zones can use it as a builder.
// A ring stacks four slabs round a courtyard with sky bridges. A stepped block climbs in setbacks.

export function megaHousing(x, z, w, d, st, r) {
  w = Math.min(w, 120); d = Math.min(d, 120);
  const H = (130 + 130 * r()) * CITYTUNE.height, ms = { ...st, grime: .85, neon: 1.2 };
  const o = { skin: SKINS.grid, lit: .3, roof: false };
  bld(x, z, w, d, 14, ms, r, { ...o, skin: SKINS.bands, lit: .45 });

  // Floor decks every 20 m: a dark perimeter frame with warm strip lights, and lit lift shafts on two faces.

  const decks = (ww, dd, y0, th) => {
    for (let y = y0 + 20; y < y0 + th - 4; y += 20) for (const s of [-1, 1]) {
      prop('box', x, y, z + s * (dd / 2 + 1), ww + 4, 1.6, 2, [.05, .045, .045]);
      prop('box', x + s * (ww / 2 + 1), y, z, 2, 1.6, dd, [.05, .045, .045]);
      glow(x, y - 1, z + s * (dd / 2 + 2), ww * .9, .15, .15, [.5, .32, .12]);
    }
    for (const s of [-1, 1]) if (r() < .7) {
      const along = (r() - .5) * ww * .6, rgb = r() < .5 ? [.2, .7, .9] : [.9, .55, .2];
      glow(x + along, y0 + th / 2, z + s * (dd / 2 + .3), 1.2, th - 2, .3, rgb);
    }
  };
  let y = 14, ww = w - 2, dd = d - 2;
  if (r() < .5) {
    const t = Math.min(16, Math.max(10, Math.min(w, d) * .18));
    while (y < H && ww > 2 * t + 14 && dd > 2 * t + 14) {
      const th = Math.min(H - y, 40 + r() * 30);
      for (const s of [-1, 1]) {
        bld(x, z + s * (dd - t) / 2, ww, t, th, ms, r, { ...o, y0: y });
        bld(x + s * (ww - t) / 2, z, t, dd - 2 * t, th, ms, r, { ...o, y0: y });
      }
      for (let k = 0; k < 2; k++) {
        const by = y + th * (.3 + .4 * k), along = r() < .5;
        bld(x, z, along ? ww - 2 * t + 2 : 5, along ? 5 : dd - 2 * t + 2, 4, ms, r, { ...o, y0: by, lit: .6, skin: SKINS.curtain });
      }
      decks(ww, dd, y, th);
      y += th; ww *= .92; dd *= .92;
    }
    glow(x, .4, z, ww * .5, .2, dd * .5, [.45, .3, .12]);
  } else {
    while (y < H && ww > 24) {
      const th = Math.min(H - y, 35 + r() * 25);
      bld(x, z, ww, dd, th, ms, r, { ...o, y0: y, skin: r() < .3 ? SKINS.bands : SKINS.grid });
      for (const s of [-1, 1]) bld(x + s * ww * .55, z, ww * .12, dd * .5, th * .8, ms, r, { ...o, y0: y, lit: .2 });
      decks(ww, dd, y, th);
      y += th; ww *= .8; dd *= .8;
    }
  }

  // Crown: roof plant, corner beacons, masts, a tall sign and an ad screen.

  roof(x, z, ww, dd, y, ms, r);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) beacon(x + sx * ww / 2, y + 1, z + sz * dd / 2, r);
  for (let k = 1 + Math.floor(r() * 3); k > 0; k--) prop('lattice', x + (r() - .5) * ww * .6, y + 15, z + (r() - .5) * dd * .6, 2, 30, 2, [.2, .2, .22]);
  const pal = AXIS_LO.signs;
  sign(x, z, w, d, y, ms, r, pal[Math.floor(r() * pal.length)], { blade: true, sh: Math.min(40, y * .3), y: 40 + r() * 30 });
  holo(x, z, ww, dd, y - 12, r, undefined, 24);
}

// Block kits take a whole city block. Each zone picks its blocks, then a random builder of that zone fills each one.
// Kit modules add builders through blocks(H), which returns { name: { zone, build(x, z, w, d, st, r) } }.
// The pack lists the zones. Every district is a zone too.

export const SC = SETTING.scale.city, BLOCK_MAX = SC.blockMax;
export const CENTRE_POLY = CITY.districts.find(d => d.id === SETTING.centre.district)?.poly ?? [];
export const toCentre = b => Math.hypot(b.cx - CENTRE.x, b.cz - CENTRE.y);

// Centre blocks rank nearest-first within each of eight sectors round the centre, so the ring closes on every side.

export const sectorOf = b => Math.floor((Math.atan2(b.cz - CENTRE.y, b.cx - CENTRE.x) + Math.PI) / (Math.PI / 4)) % 8;
// RINGS holds each sector's sorted centre distances. It rebuilds when ALL_BLOCK_FRAMES grows.

let RINGS = null, RINGS_N = -1;
const nearer = (a, d) => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < d) lo = m + 1; else hi = m; } return lo; };
export const ringRank = b => {
  if (b.ring != null) return b.ring;
  if (RINGS_N !== ALL_BLOCK_FRAMES.length) {
    RINGS = Array.from({ length: 8 }, () => []); RINGS_N = ALL_BLOCK_FRAMES.length;
    for (const o of ALL_BLOCK_FRAMES) if (Math.min(o.w, o.d) >= SC.blockMin && sdPoly(o.cx, o.cz, CENTRE_POLY) > 0) RINGS[sectorOf(o)].push(toCentre(o));
    for (const r of RINGS) r.sort((a, c) => a - c);
  }
  return b.ring = -1000 * nearer(RINGS[sectorOf(b)], toCentre(b)) - toCentre(b);
};
export const allows = (b, zone, blend) => STYLES[styleAt(b.cx, b.cz, blend).id].zones.includes(zone);
// Each district zone takes up to 16 of its own blocks, 140 m apart, for that district's block kits.
// A style can change these with blockCap, blockGap and blockMin.

export const districtZone = d => ({ zone: d.id, cap: () => STYLES[d.id]?.blockCap ?? SC.district.cap, gap: STYLES[d.id]?.blockGap ?? SC.district.gap,
  minSide: STYLES[d.id]?.blockMin ?? SC.district.minSide,
  test: b => sdPoly(b.cx, b.cz, d.poly) > 20, rank: b => vnoise(b.cx / 300 + 5, b.cz / 300 + 9) });

// The pack's zones get the helpers they need to pick blocks: the district zone, the centre ring rank, the style test
// allows, noise, the city dials and the built-in mega-housing builder.

export const BLOCK_ZONES = SETTING.kits.blockZones({ districts: CITY.districts, districtZone, ringRank, allows, vnoise, megaHousing,
  tune: CITYTUNE, inCentre: b => sdPoly(b.cx, b.cz, CENTRE_POLY) > 0 });
export const BLOCK_KITS = Object.fromEntries(CITY.districts.map(d => [d.id, []]));
for (const z of BLOCK_ZONES) BLOCK_KITS[z.zone] = [...BLOCK_KITS[z.zone] ?? [], ...z.builders ?? []];
export let SITES = [];

// Free landmarks that claim their ground (api.js) add their footprint here, so no block kit builds into them.

export const CLAIMS = [];
export function blockSites(blend, place = () => true) {
  const out = [];

  // Blocks under a place's footprint stay free, because large places reach past their own block.

  const placed = [...ALL_BLOCK_FRAMES.filter(b => b.used && b.size), ...CLAIMS];
  const underPlace = b => placed.some(p => {
    const X = b.cx - p.cx, Z = b.cz - p.cz, pad = Math.min(b.w, b.d) / 2;
    return Math.abs(X * p.c - Z * p.s) < p.size[0] / 2 + pad && Math.abs(X * p.s + Z * p.c) < p.size[1] / 2 + pad;
  });

  // A block a corridor crosses stays free of kits, except that a zone with tunnel: true may take one that only
  // a maglev crosses. Its kit then tunnels.

  const free = ALL_BLOCK_FRAMES.filter(b => Math.min(b.w, b.d) >= SC.blockMin && !b.used && !quarterAt(b.cx, b.cz) && (!CENTRE_R || toCentre(b) > CENTRE_R + 40)
    && !underPlace(b));
  for (const b of free) b.cross = corridorIn(b, 4, Math.min(b.w, BLOCK_MAX), Math.min(b.d, BLOCK_MAX)).map(h => h.q.line.kind);
  const open = (b, z) => !b.cross.length || z.tunnel && b.cross.every(k => k === 'maglev');
  for (const z of BLOCK_ZONES) {
    if (!BLOCK_KITS[z.zone].length) continue;
    const cap = Math.round(z.cap()), mine = [];
    for (const b of free.filter(b => open(b, z) && Math.min(b.w, b.d) >= (z.minSide ?? SC.siteMin) && z.test(b, blend)).sort((p, q) => z.rank(q) - z.rank(p))) {
      if (mine.length >= cap) break;
      if (out.some(s => s.f === b) || mine.some(m => Math.hypot(m.f.cx - b.cx, m.f.cz - b.cz) < z.gap)) continue;

      // place(s, min) builds site s and says whether it stands. min is the zone's smallest block side. A failed site
      // keeps its slot and carries lost: true. A zone with tunnel: true tries its next block instead.

      const s = { f: b, zone: z.zone };
      const n0 = SHAPES.box.count;
      if (!place(s, z.minSide ?? SC.siteMin)) s.lost = true;
      own(n0);
      if (!s.lost || !z.tunnel) mine.push(s);
    }
    out.push(...mine);
  }
  return out;
}
// max caps the rectangle's sides. A free landmark passes Infinity, so it claims its whole footprint.

export const inRect = (f, x, z, pad = 0, max = BLOCK_MAX) => {
  const X = x - f.cx, Z = z - f.cz;
  return Math.abs(X * f.c - Z * f.s) < Math.min(f.w, max) / 2 + pad && Math.abs(X * f.s + Z * f.c) < Math.min(f.d, max) / 2 + pad;
};
// SITE_GRID buckets SITES in 100 m cells, with room for a pad up to 8 m. It rebuilds when SITES changes.

let SITE_GRID = null, SITE_OF = null;
export const inSite = (x, z, pad) => {
  if (SITE_OF !== SITES) {
    SITE_GRID = new Map(); SITE_OF = SITES;
    for (const s of SITES) {
      const r = Math.hypot(Math.min(s.f.w, BLOCK_MAX), Math.min(s.f.d, BLOCK_MAX)) / 2 + 8;
      for (let u = Math.floor((s.f.cx - r) / 100); u <= Math.floor((s.f.cx + r) / 100); u++)
        for (let v = Math.floor((s.f.cz - r) / 100); v <= Math.floor((s.f.cz + r) / 100); v++) {
          const c = `${u},${v}`;
          if (!SITE_GRID.has(c)) SITE_GRID.set(c, []);
          SITE_GRID.get(c).push(s);
        }
    }
  }
  return (SITE_GRID.get(`${Math.floor(x / 100)},${Math.floor(z / 100)}`) ?? []).some(s => inRect(s.f, x, z, pad));
};

// Land-use zones from the pack group each kit family into patches instead of scattering it.

export const ZONES = SETTING.kits.landUse?.({ vnoise }) ?? [];

// City ground that no lot covers gets small filler buildings, turned to the nearest street, or the style's fillKit.
// A 2 m raster marks city land red, then paints lots, streets, highways, place sites and the centre plaza black.

// Street samples in 50 m buckets. nearestStreet returns [x, z, heading] of the closest sample.

export let BUCKETS = null;
export function nearestStreet(x, z) {
  const B = 50;
  if (!BUCKETS) {
    BUCKETS = new Map();
    for (const st of STREETS) for (let k = 0; k < st.path.length - 1; k += 2) {
      const p = st.path[k], key = `${Math.floor(p.x / B)},${Math.floor(p.z / B)}`;
      if (!BUCKETS.has(key)) BUCKETS.set(key, []);
      BUCKETS.get(key).push([p.x, p.z, Math.atan2(st.path[k + 1].x - p.x, st.path[k + 1].z - p.z)]);
    }
  }
  let best = Infinity, out = [x, z, 0];
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++)
    for (const q of BUCKETS.get(`${Math.floor(x / B) + a},${Math.floor(z / B) + b}`) ?? []) {
      const d = (q[0] - x) ** 2 + (q[1] - z) ** 2;
      if (d < best) { best = d; out = q; }
    }
  return out;
}

// A lot's front is the side of its rectangle that faces the nearest street, as a local unit vector { x, z }.
// Lots come from splitting blocks, and the split keeps no record of which edge touches a street.

export function frontOf(f) {
  const [sx, sz] = nearestStreet(f.cx, f.cz), X = sx - f.cx, Z = sz - f.cz;
  const u = X * f.c - Z * f.s, v = X * f.s + Z * f.c;
  return Math.abs(u) / f.w > Math.abs(v) / f.d ? { x: Math.sign(u), z: 0 } : { x: 0, z: Math.sign(v) || 1 };
}

// Image rows come back in bands, so a sliced build can pause between them.

function* readPx(g, W, D) {
  const out = new Uint8ClampedArray(W * D * 4), B = 128;
  for (let y = 0; y < D; y += B, yield) out.set(g.getImageData(0, y, W, Math.min(B, D - y)).data, y * W * 4);
  return out;
}
const PAUSE = 0x7ffff;

export function* fillCells() {
  const S = 2, [ox, oz] = CITY.origin, W = Math.ceil(CITY.dims[0] / S), D = Math.ceil(CITY.dims[1] / S);
  const g = new OffscreenCanvas(W, D).getContext('2d', { willReadFrequently: true });
  g.setTransform(1 / S, 0, 0, 1 / S, -ox / S, -oz / S);
  const path = poly => { g.beginPath(); poly.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); };

  // The canvas draws its queued paths at the next read. Reading one pixel before each pause draws them in parts.

  const drawn = () => g.getImageData(0, 0, 1, 1);
  g.fillStyle = '#f00';
  for (const d of AREAS) { path(d.poly); g.fill(); }
  const land = yield* readPx(g, W, D);
  g.fillStyle = g.strokeStyle = '#000';
  for (const x of [...(CITY.water ?? []), ...(CITY.parks ?? [])]) { path(x.poly); g.fill(); }
  drawn();
  yield;
  g.lineWidth = 3;
  for (const [i, l] of CITY.lots.entries()) { path(l); g.closePath(); g.fill(); g.stroke(); if (i % 200 === 199) { drawn(); yield; } }
  g.lineWidth = 26;
  for (const h of HIGHWAYS) { path(h.path.map(p => [p.x, p.z])); g.stroke(); }
  drawn();
  yield;
  for (const b of ALL_BLOCK_FRAMES) if (b.used) {
    const [w, d] = b.size ?? [BLOCK, BLOCK];
    g.save(); g.translate(b.cx, b.cz); g.rotate(-b.a); g.fillRect(-w / 2 - 4, -d / 2 - 4, w + 8, d + 8); g.restore();
  }

  // Free landmark sites keep fill off, unless a site such as an oval park wants fill round its edge (fillUnder).

  for (const lm of LANDMARKS_KITS) if (lm.free && !lm.fillUnder) {
    const [w, d, a = 0] = lm.free;
    g.save(); g.translate(...mapToWorld(lm.at)); g.rotate(-a); g.fillRect(-w / 2 - 2, -d / 2 - 2, w + 4, d + 4); g.restore();
  }
  if (CENTRE_R) { g.beginPath(); g.arc(CENTRE.x, CENTRE.y, CENTRE_R + 10, 0, 7); g.fill(); }

  // Infill sites keep off a 4 m street band and grow in 1 m steps, so their front sits 2–3 m from the centreline,
  // as lots do. Fill cells keep off a wider band per street kind.

  const streets = function* (widths) {
    for (const [kind, lw] of widths) {
      g.lineWidth = lw;
      for (const [i, l] of CITY.streets[kind].entries()) { path(l); g.stroke(); if (i % 200 === 199) { drawn(); yield; } }
      drawn();
      yield;
    }
  };
  yield* streets([['main', 4], ['major', 4], ['minor', 4]]);

  // The maglev band keeps lots and fill off. Infill sites may stand under the deck later, clear of each pylon.

  for (const p of PILLARS) if (p.kind === 'pylon') { g.beginPath(); g.arc(p.x, p.z, 4, 0, 7); g.fill(); }
  const underPx = yield* readPx(g, W, D);
  g.lineWidth = 18;
  for (const L of CORRIDORS) if (L.kind === 'maglev') { path(L.p.map(p => [p.x, p.z])); g.stroke(); }
  drawn();
  yield;
  const sitePx = yield* readPx(g, W, D);
  yield* streets([['main', 12], ['major', 9], ['minor', 7]]);
  const px = yield* readPx(g, W, D), open = new Uint8Array(W * D), siteOpen = new Uint8Array(W * D), city = new Uint8Array(W * D);
  for (let i = 0; i < W * D; i++) { open[i] = px[i * 4] > 128; siteOpen[i] = sitePx[i * 4] > 128; city[i] = land[i * 4] > 128; if (!(i & PAUSE)) yield; }
  const at = (x, z) => {
    const i = Math.floor((x - ox) / S), j = Math.floor((z - oz) / S);
    return i >= 0 && j >= 0 && i < W && j < D ? j * W + i : -1;
  };
  const free = (x, z) => { const k = at(x, z); return k >= 0 && open[k] === 1; };
  const siteFree = (x, z) => { const k = at(x, z); return k >= 0 && siteOpen[k] === 1; };
  INFILL = [];
  if (Object.values(STYLES).some(st => st.infill)) {
    const edge = yield* chamferSteps(city, W, D);

    // Outskirts take lane plots, and infill sites keep out of them.

    for (const o of CITY.outskirts ?? []) {
      for (const [i, grain] of [o.grain ?? 1, ...(o.refill ?? [])].entries())
        INFILL.push(...yield* lanePlots(i ? { ...o, grain, tallShare: 0 } : o, siteOpen, at, k => edge[k] * S / 3));
      const [x0, z0, x1, z1] = o.poly.reduce((b, [x, z]) => [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)], [Infinity, Infinity, -Infinity, -Infinity]);
      for (let z = z0; z <= z1; z += S, yield) for (let x = x0; x <= x1; x += S) {
        const k = at(x, z);
        if (k >= 0 && sdPoly(x, z, o.poly, .01) > 0) siteOpen[k] = 0;
      }
    }
    INFILL.push(...yield* infillSites(siteOpen, edge, W, D, S, at, siteFree));

    // Then the ground under the maglev deck opens, and sites there build low enough to clear it.

    for (let i = 0; i < W * D; i++) { if (underPx[i * 4] > 128 && sitePx[i * 4] <= 128) siteOpen[i] = 1; if (!(i & PAUSE)) yield; }
    INFILL.push(...yield* infillSites(siteOpen, edge, W, D, S, at, siteFree, [4]));
  }
  for (let i = 0; i < W * D; i++) { open[i] &= siteOpen[i]; if (!(i & PAUSE)) yield; }

  // Band: open land up to 40 m outside the districts, where the ground is still flat, gets grove cells that
  // thicken outward, so the city fades into the jungle. Pixels painted for roads or water stay bare.

  BAND = [];
  if (KITS.grove) {
    const out = new Uint8Array(W * D);
    for (let i = 0; i < W * D; i++) { out[i] = city[i] ? 0 : 1; if (!(i & PAUSE)) yield; }
    const od = yield* chamferSteps(out, W, D), bare = (x, z) => { const k = at(x, z); return k >= 0 && !city[k] && !px[k * 4 + 3]; };
    for (let z = oz; z < oz + CITY.dims[1]; z += 10, yield) for (let x = ox; x < ox + CITY.dims[0]; x += 10) {
      const k = at(x, z), d = k < 0 ? Infinity : od[k] * S / 3;
      if (d > 40 || ![[-4, -4], [4, -4], [-4, 4], [4, 4]].every(([a, b]) => bare(x + a, z + b))) continue;
      if (rng(hash(x, z + 5))() > .3 + .65 * d / 40 || shore(x, z) < 60) continue;
      BAND.push({ x, z });
    }
  }

  const cells = [], STEP = SC.fillStep;
  for (let z = oz; z < oz + CITY.dims[1]; z += STEP, yield) for (let x = ox; x < ox + CITY.dims[0]; x += STEP) {
    let ok = true;
    for (let a = -STEP / 2; a <= STEP / 2 && ok; a += STEP / 4) for (let b = -STEP / 2; b <= STEP / 2 && ok; b += STEP / 4) ok = free(x + a, z + b);
    if (!ok) continue;
    cells.push({ x, z, a: nearestStreet(x, z)[2] });
  }
  snap({ cells, infill: INFILL, band: BAND });
  return cells;
}

// The baked analysis (fillbake.js) loads with the page when the deploy made one. ?bake=0 computes it anyway.

const BAKE = { buf: undefined };
if (SETTING.data.fill && new URLSearchParams(location.search).get('bake') !== '0')
  fetch(atRoot(SETTING.data.fill)).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null).then(b => { BAKE.buf = b; });
else BAKE.buf = null;

function* bakedOrComputed() {
  const baked = BAKE.buf && decode(BAKE.buf);
  if (baked) { INFILL = baked.infill; BAND = baked.band; console.info(`fill: baked, ${INFILL.length} sites`); return baked.cells; }
  return yield* fillCells();
}

// The packed analysis of the last build, for gen/bake-fill.mjs.

export const fillBytes = () => FILL && encode({ cells: FILL, infill: INFILL, band: BAND });

// Infill: open ground wider than 8 m becomes synthetic lots that build like real ones. Seeds go widest
// first. Each grows a rectangle square to the nearest street, or to a park edge when that is nearer. Each side
// grows until it touches a lot, a street or another site, then the site paints itself and a 1 m margin closed.
// Later passes seed the ground still open, down to 4 m, so the gaps beside the first sites and the wedges along
// slanted streets and plot edges fill too. A style's tinyKit builds the sites under 6 m wide. A site carries its
// distance to the district edge, so sites by the jungle can grow forest instead. Only styles with infill: true
// take sites; the rest keep the scattered 10 m fill, which reads more organic.

const SIDES = [8, 8, 6, 6, 6, 4, 4], MAX_HALF = 60, GAP = 1;

// Distance to the coast or open water. The district edge there meets the sea, not the jungle.

const SHORES = [...(CITY.coast ?? []), ...(CITY.water ?? []).map(w => [...w.poly, w.poly[0]])];
function shore(x, z) {
  let best = Infinity;
  for (const L of SHORES) for (let i = 1; i < L.length; i++) {
    const [ax, az] = L[i - 1], [bx, bz] = L[i], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return best;
}
// The nearest park edge: its distance and its direction, as nearestStreet gives it.

const PARK_EDGES = (CITY.parks ?? []).flatMap(({ poly }) => poly.map((a, i) => [a, poly[(i + 1) % poly.length]]));
function nearestParkEdge(x, z) {
  let best = [Infinity, 0];
  for (const [[ax, az], [bx, bz]] of PARK_EDGES) {
    const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const d = Math.hypot(x - ax - t * dx, z - az - t * dz);
    if (d < best[0]) best = [d, Math.atan2(dx, dz)];
  }
  return best;
}

function* infillSites(open, edge, W, D, S, at, free, sides = SIDES) {
  const t0 = performance.now(), [ox, oz] = CITY.origin, out = [];
  for (let pass = 0, n = -1; pass < sides.length; pass++) {

    // A pass at the same size as one that found nothing would find nothing too.

    if (n === out.length && sides[pass] === sides[pass - 1]) continue;
    n = out.length;
    const min = sides[pass];
    const dist = yield* chamferSteps(open, W, D), seeds = [];
    for (let j = 1; j < D - 1; j++, yield) for (let i = 1; i < W - 1; i++) {
      const k = j * W + i, v = dist[k];
      if (v * S / 3 < min / 2) continue;
      if (v < dist[k - 1] || v < dist[k + 1] || v < dist[k - W] || v < dist[k + W]) continue;
      seeds.push(k);
    }
    seeds.sort((a, b) => dist[b] - dist[a]);
    yield;
    for (const [n, k] of seeds.entries()) {
      if (n % 256 === 255) yield;
      if (!open[k]) continue;
      const x = ox + (k % W + .5) * S, z = oz + (Math.floor(k / W) + .5) * S;
      if (!STYLES[styleAt(x, z, 0).id].infill) continue;
      const [sx, sz, sa] = nearestStreet(x, z), [pd, pa] = nearestParkEdge(x, z);
      const a = (pd < Math.hypot(sx - x, sz - z) ? pa : sa) - Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
      const fits = (u0, u1, v0, v1) => {
        for (let u = u0; u <= u1; u += S) for (let v = v0; v <= v1; v += S) if (!free(x + u * c + v * s, z - u * s + v * c)) return false;
        return true;
      };

      // Each side grows on its own until it touches, so a site runs up to the street on every side.

      const e = [-min / 2, min / 2, -min / 2, min / 2], grow = [true, true, true, true];
      if (!fits(...e)) continue;
      while (grow.some(Boolean)) for (let i = 0; i < 4; i++) {
        if (!grow[i]) continue;
        const t = [...e], sgn = i % 2 ? 1 : -1;
        t[i] += sgn * S / 2;
        if (t[i | 1] - t[i & 2] <= 2 * MAX_HALF && fits(...t)) e[i] = t[i]; else grow[i] = false;
      }
      for (let u = e[0] - GAP; u <= e[1] + GAP; u += S / 2) for (let v = e[2] - GAP; v <= e[3] + GAP; v += S / 2) {
        const q = at(x + u * c + v * s, z - u * s + v * c);
        if (q >= 0) open[q] = 0;
      }
      const hw = (e[1] - e[0]) / 2, hd = (e[3] - e[2]) / 2, mu = (e[0] + e[1]) / 2, mv = (e[2] + e[3]) / 2;
      const cx = x + mu * c + mv * s, cz = z - mu * s + mv * c;
      const poly = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => [cx + p * hw * c + q * hd * s, cz - p * hw * s + q * hd * c]);
      const f = { cx, cz, w: hw * 2, d: hd * 2, a, c, s, poly, area: hw * hd * 4, edge: shore(cx, cz) < 80 ? Infinity : edge[k] * S / 3 };
      f.front = frontOf(f);
      out.push(f);
    }
  }
  console.info(`infill: ${out.length} sites in ${Math.round(performance.now() - t0)} ms`);
  return out;
}
// Outskirts build in strips along their angle a: a lane of 2.5–4 m, then two rows of plots back to back. Cross
// lanes cut each strip into blocks of 20–60 m. Each block shifts and turns a little, so lanes kink and narrow.
// Plots take 4.5–9 m of frontage, face their lane (front) and tilt a little more. Some stay empty, and some
// blocks hold an old walk-up (kit ec_flats) over the strip's full depth. Near the outskirt's posh district
// (posh 1 at its edge, 0 at reach) plots widen and walk-ups grow more common. Near its urban district (urban 1
// at its edge, 0 at reach) walk-ups grow more common and the kits build higher. An outskirt with fade treats every
// district as urban within fade metres, and its tall blocks there turn to walk-ups. A plot builds only where all its
// ground is open. Each block then closes its ground and a 0.5 m margin, so later blocks keep off it.
// An outskirt's grain scales every size but the lanes, plot backs and block shifts, which grow at most 1.5x, or by its
// lane. Turns shrink with the grain, so big blocks stay square to their neighbours. Its tall kit replaces ec_flats, and
// tallShare sets how many blocks get one. Each refill grain runs again, with no tall buildings, over the ground
// left open. With refills each plot closes only its own ground and a margin, so edge blocks that
// build in part leave the rest for the finer passes.

function* lanePlots(o, open, at, edgeOf) {
  const r = rng(hash(Math.round(o.poly[0][0]), Math.round(o.poly[0][1]) + 1301)), c0 = Math.cos(o.a), s0 = Math.sin(o.a);
  const [x0, z0] = o.poly[0], local = ([x, z]) => [(x - x0) * c0 - (z - z0) * s0, (x - x0) * s0 + (z - z0) * c0];
  const us = o.poly.map(p => local(p)[0]), vs = o.poly.map(p => local(p)[1]), out = [];
  const free = (x, z) => { const k = at(x, z); return k >= 0 && open[k] === 1; };
  const shut = (x, z) => { const k = at(x, z); if (k >= 0) open[k] = 0; };
  const g = o.grain ?? 1, gl = o.lane ?? Math.min(g, 1.5), step = Math.min(g, 2), tall = o.tall ?? 'ec_flats';
  const rich = o.posh && CITY.districts.find(d => d.id === o.posh.id)?.poly;
  const poshAt = (x, z) => rich ? 1 - smooth(0, o.posh.reach, -sdPoly(x, z, rich, o.posh.reach)) : 0;
  const town = o.urban && CITY.districts.find(d => d.id === o.urban.id)?.poly;
  const towns = o.fade ? CITY.districts.map(d => d.poly) : [];
  const urbanAt = (x, z) => town ? 1 - smooth(0, o.urban.reach, -sdPoly(x, z, town, o.urban.reach))
    : towns.reduce((m, p) => Math.max(m, 1 - smooth(0, o.fade, -sdPoly(x, z, p, o.fade))), 0);

  // A rectangle of half sides hw, hd round (cx, cz) at angle a: test or close its cells on a 1 m grid.

  const cells = (cx, cz, hw, hd, a, fn) => {
    const c = Math.cos(a), s = Math.sin(a);
    for (let u = -hw; u <= hw; u += step) for (let v = -hd; v <= hd; v += step) if (fn(cx + u * c + v * s, cz - u * s + v * c) === false) return false;
    return true;
  };
  const place = (cx, cz, w, d, a, front, posh, kit, urban = 0) => {
    if (!cells(cx, cz, w / 2 - .5 * g, d / 2 - .5 * g, a, free)) return;
    const c = Math.cos(a), s = Math.sin(a), hw = w / 2, hd = d / 2;
    const poly = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => [cx + p * hw * c + q * hd * s, cz - p * hw * s + q * hd * c]);
    out.push({ cx, cz, w, d, a, c, s, poly, area: w * d, edge: edgeOf(at(cx, cz)), front: { x: 0, z: front }, posh, urban, kit });
    if (o.refill) cells(cx, cz, w / 2 + Math.max(0, .5 * g - 1), d / 2 + Math.max(0, .5 * g - 1), a, shut);
  };
  for (let v = Math.min(...vs); v < Math.max(...vs); ) {
    const deep = (9 + r() * 4) * g, v0 = v + (2.5 + r() * 1.5) * gl, v1 = v0 + 2 * deep;
    for (let u = Math.min(...us) - r() * 60 * g; u < Math.max(...us); ) {
      const len = (20 + r() * 40) * g, bu = u + len / 2, bv = (v0 + v1) / 2 + (r() - .5) * 3 * gl, ba = o.a + (r() - .5) * .1 / g;
      const c = Math.cos(ba), s = Math.sin(ba), bx = x0 + bu * c0 + bv * s0, bz = z0 - bu * s0 + bv * c0;
      const at2 = (p, q) => [bx + p * c + q * s, bz - p * s + q * c], posh = poshAt(bx, bz), urban = urbanAt(bx, bz);
      let flats = null;
      if (len > 26 * g && r() < (o.tallShare ?? .1) + .3 * posh + (o.fade ? .9 : .55) * urban) {
        const L = (18 + r() * 8) * g, p0 = -len / 2 + r() * (len - L);
        flats = [p0, p0 + L];
        place(...at2(p0 + L / 2, 0), L, 2 * deep, ba, -1, posh, o.fade && r() < urban ? 'ec_flats' : tall, urban);
      }
      for (const [q0, front] of [[-deep, -1], [0, 1]]) for (let p = -len / 2; p < len / 2 - 4 * g; ) {
        const q = len / 2 - p < (12 + 4 * posh) * g ? len / 2 : p + (4.5 + r() * 4.5 + 4 * posh) * g;
        if (flats && q > flats[0] && p < flats[1]) { p = Math.max(q, flats[1]); continue; }
        const back = r() * 1.2 * gl, d = deep - back, mq = front < 0 ? q0 + d / 2 : q0 + back + d / 2;
        if (r() > .03) place(...at2((p + q) / 2, mq), q - p, d, ba + (r() - .5) * .06 / g, front, posh, undefined, urban);
        p = q;
      }
      if (!o.refill) cells(bx, bz, len / 2 + .5 * g, deep + .5 * g, ba, shut);
      u += len + (2.5 + r() * 1.5) * gl;
    }
    v = v1;
    yield;
  }
  return out;
}

export let INFILL = null, BAND = null;
export let FILL = null;

// One lot. f seeds the draws, g is the frame it builds in: the lot itself, or a part trimmed off a corridor.
// k scales the heights, bare builds only the yard, and slab builds one tower of that height over the whole frame.

// A landmark with hush r keeps the lots round it low: 35% height at the landmark, full height at r metres.

export const HUSH = [];
const hushAt = (x, z) => HUSH.reduce((m, h) => m * lerp(.35, 1, smooth(h.r * .3, h.r, Math.hypot(x - h.x, z - h.z))), 1);

// An outskirt with urban fades its district into it: that district's lots within urban.inner metres of the outskirt
// build lower, from 45 % of their height at the edge to full height at inner. An outskirt with fade does the same
// for every district it touches, within fade metres.

const FRINGES = (CITY.outskirts ?? []).filter(o => o.urban?.inner || o.fade)
  .map(o => ({ poly: o.poly, id: o.fade ? null : o.urban.id, inner: o.fade ?? o.urban.inner }));
const fringeAt = (x, z, id) => FRINGES.reduce((m, o) => o.id && o.id !== id ? m : m * lerp(.45, 1, smooth(0, o.inner, -sdPoly(x, z, o.poly, o.inner))), 1);

// Near an outskirt with fade the district's lots also thin out: half of them stay at its edge, all of them at fade.
// A lot that drops grows a field instead (the agriplex plot kit), so the fields reach into the city.

const FADES = FRINGES.filter(o => !o.id);
const thinAt = (x, z) => FADES.reduce((m, o) => Math.min(m, lerp(.5, 1, smooth(0, o.inner, -sdPoly(x, z, o.poly, o.inner)))), 1);

const BOOST = SETTING.centre.boost;
function buildLot(f, g, blend, k = 1, bare = false, slab = 0) {
  k *= hushAt(f.cx, f.cz);
  const size = Math.min(g.w, g.d) - 2;
  const r = rng(hash(Math.round(f.cx * 10), Math.round(f.cz * 10)));
  const dS = Math.hypot(f.cx - CENTRE.x, f.cz - CENTRE.y);
  const st = styleAt(f.cx, f.cz, blend);
  if (FRINGES.length) k *= fringeAt(f.cx, f.cz, st.id);
  const roll = r(), kitRoll = r(), kitPick = r(), Q = quarterAt(f.cx, f.cz);
  S.FRAME = g;
  if (slab) {
    bld(g.cx, g.cz, g.w - 2, g.d - 2, slab, st, r, { skin: SKINS[pick('skin', st.w, r)] });
    neon(g.cx, g.cz, g.w - 2, g.d - 2, slab, st, r);
    S.FRAME = null;
    return;
  }
  // A lot rolls bare as a yard by chance. A lot as big as a block site always builds, or it would stand as an empty block.

  if (bare || (roll > st.density * CITYTUNE.fill && !Q && size < SC.siteMin)) {
    const yk = KITS[STYLES[st.id].yardKit];
    if (yk) yk(g.cx, g.cz, size, st, 1, r);
    else yard(g.cx, g.cz, g.w - 2, g.d - 2, st, r);
    S.FRAME = null;
    return;
  }
  const d = density(f.cx, f.cz) + (r() - .5) * .15;

  // Kits interleave across a border by blend weight. A style with keepKits builds only its own kits where it leads,
  // and its lots skip the land-use zones.

  const D = STYLES[st.id].keepKits ? STYLES[st.id] : pickStyle(st, kitRoll);
  const kits = D.tiers[Math.min(D.tiers.length - 1, Math.floor(smooth(.1, 1.2, d) * D.tiers.length))];
  const boost = lerp(.6, 1.15, smooth(.15, 1.1, d)) * (1 + BOOST.k * Math.exp(-dS / BOOST.r)) * CITYTUNE.height * k;

  // A quarter lot builds from the quarter's family in its style. Its tiers follow density like a district's.

  if (Q) {
    const qs = { ...st, ...Q.style, h0: Q.style.h0 * k, h1: Q.style.h1 * k };
    const ks = Q.tiers?.[Math.min(Q.tiers.length - 1, Math.floor(smooth(.1, 1.2, d) * Q.tiers.length))] ?? FAMILY_KITS[Q.fam];
    KITS[ks[Math.floor(kitPick * ks.length)]](g.cx, g.cz, size, qs, 1, r);
    S.FRAME = null;
    return;
  }
  const zone = !STYLES[st.id].keepKits && size >= SC.zoneLot && ZONES.find(zn => FAMILY_KITS[zn.fam]?.length && zn.test(f.cx, f.cz, st.w));
  if (zone) {
    const ks = FAMILY_KITS[zone.fam];
    KITS[ks[Math.floor(kitPick * ks.length)]](g.cx, g.cz, size, st, boost, r);
    S.FRAME = null;
    return;
  }

  // A needle is a slim tower on any lot, whatever the district's heights. It stands 35% to 100% of needleTop metres,
  // and only the needle dials set its height. Its own seed keeps every other lot's draws the same.

  const nr = rng(hash(Math.round(f.cx * 10) + 7, Math.round(f.cz * 10) + 3));
  if (size >= 10 && nr() < CITYTUNE.needles) {
    buildTall(g.cx, g.cz, Math.min(g.w - 2, 16 + 10 * nr()), Math.min(g.d - 2, 16 + 10 * nr()), CITYTUNE.needleTop * (.35 + .65 * nr() ** 2), st, nr, false);
    S.FRAME = null;
    return;
  }

  // Small lots get one infill building that fills the lot. Big lots get a kit.

  // Small lots mostly get small district kits: the pack's small-lot kits in their style, tier 0 in a district family.
  // A family's tier 0 comes from the style picked by blend weight (D), as a big lot's tiers do, so styles interleave
  // across a border.

  const own = STYLES[st.id], smallKits = own === SETTING.kits.smallLots?.style ? SMALL_LOTS : OWN_TIERS.has(st.id) ? D.tiers[0] : null;
  const small = smallKits?.length && r() < (own.smallShare ?? .8) * CITYTUNE.small;
  if (size < SC.smallLot && small) KITS[smallKits[Math.floor(kitPick * smallKits.length)]]?.(g.cx, g.cz, size, st, boost, r);
  else if (size < SC.smallLot) {
    const h = lerp(st.h0, st.h1, r() ** CITYTUNE.skew) * boost * (.5 + .6 * r());
    if (h > SC.tallInfill) buildTall(g.cx, g.cz, g.w - 2, g.d - 2, h, st, r, false);
    else if (r() < .5) {
      prism(scalePoly(g.poly, .92), 0, h, st, r, { skin: SKINS[pick('skin', st.w, r)] });
      roof(g.cx, g.cz, (g.w - 2) * .6, (g.d - 2) * .6, h, st, r);
    } else {
      bld(g.cx, g.cz, g.w - 2, g.d - 2, h, st, r, { skin: SKINS[pick('skin', st.w, r)] });
      neon(g.cx, g.cz, g.w - 2, g.d - 2, h, st, r);
    }
  } else KITS[kits[Math.floor(kitPick * kits.length)]]?.(g.cx, g.cz, size, st, boost, r);
  S.FRAME = null;
}

// ---------- corridor clearance ----------
// A build near a corridor runs, then every instance it added is checked against the corridor band.
// mark() and undo() wrap a build, so a failed try leaves nothing behind.

const mark = () => ({ n: INSTANCED.map(m => m.count), v: M.skin.length, fl: S.flicker.length, dc: S.DECOR.children.length, sl: SOIL.length });
function undo(k) {
  const n0 = (k.n[INSTANCED.indexOf(SHAPES.box)] ?? 0) * 4, n1 = SHAPES.box.count * 4;
  INSTANCED.forEach((m, j) => { m.count = k.n[j] ?? 0; });
  for (const [a, n] of [['pos', 3], ['nrm', 3], ['base', 3], ['win', 3], ['p', 4], ['skin', 1], ['u', 1], ['len', 1]]) M[a].length = k.v * n;
  S.flicker.length = k.fl;
  for (const a of ['aMouth0', 'aMouth1']) SHAPES.box.geometry.attributes[a]?.array.fill(0, n0, n1);
  SOIL.length = k.sl;
  while (S.DECOR.children.length > k.dc) S.DECOR.remove(S.DECOR.children[S.DECOR.children.length - 1]);
}
const _m = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _n = new THREE.Matrix3(), _p = new THREE.Vector3(), _in = new THREE.Vector3(), _q = new THREE.Vector3(), _bb = new THREE.Box3();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0), SEETHROUGH = new Set([pools, puffs]);
const inBand = (q, y0, y1) => y1 > q.y - q.line.lo && y0 < q.y + q.line.hi;

// Everything added since k that reaches into the band of a sample in qs, as { m, i, q }.
// An instance comes back once for each line it reaches. Lot prisms and decor meshes come back with m null.

function clash(k, qs) {
  const out = [];
  if (!qs.length) return out;
  INSTANCED.forEach((m, j) => {
    if (SEETHROUGH.has(m)) return;
    const g = m.geometry, bb = g.boundingBox ?? (g.computeBoundingBox(), g.boundingBox);
    const hx = (bb.max.x - bb.min.x) / 2, hy = (bb.max.y - bb.min.y) / 2, hz = (bb.max.z - bb.min.z) / 2;
    for (let i = k.n[j] ?? 0; i < m.count; i++) {
      _m.fromArray(m.instanceMatrix.array, i * 16);
      if (Math.abs(_m.determinant()) < 1e-9) continue;
      const e = _m.elements, cy = bb.getCenter(_p).applyMatrix4(_m).y;
      const ey = Math.abs(e[1]) * hx + Math.abs(e[5]) * hy + Math.abs(e[9]) * hz;
      _inv.copy(_m).invert(); _n.setFromMatrix4(_m);
      const seen = new Set();
      for (const q of qs) {
        if (seen.has(q.line) || !inBand(q, cy - ey, cy + ey)) continue;
        _p.set(q.x, cy, q.z).applyMatrix4(_inv);
        _q.copy(_p).clamp(bb.min, bb.max);
        if (_p.sub(_q).applyMatrix3(_n).length() < q.line.r) { out.push({ m, i, q }); seen.add(q.line); }
      }
    }
  });

  // Prism triangles: walls test as a segment with a height range, roofs as a flat triangle.

  const P = M.pos, N = M.nrm;
  for (let t = k.v * 3; t + 9 <= P.length; t += 9) {
    const ys = [P[t + 1], P[t + 4], P[t + 7]], y0 = Math.min(...ys), y1 = Math.max(...ys);
    for (const q of qs) {
      if (!inBand(q, y0, y1 + .01)) continue;
      let hit;
      if (Math.abs(N[t + 1]) > .5) {
        const s = [0, 3, 6].map(o => (P[t + (o + 3) % 9] - P[t + o]) * (q.z - P[t + o + 2]) - (P[t + (o + 5) % 9] - P[t + o + 2]) * (q.x - P[t + o]));
        hit = s.every(v => v >= 0) || s.every(v => v <= 0);
      } else {
        let a = 0, b = 3;
        if (Math.hypot(P[t + 3] - P[t], P[t + 5] - P[t + 2]) < .01) b = 6;
        const ax = P[t + a], az = P[t + a + 2], dx = P[t + b] - ax, dz = P[t + b + 2] - az, L2 = dx * dx + dz * dz || 1;
        const u = Math.max(0, Math.min(1, ((q.x - ax) * dx + (q.z - az) * dz) / L2));
        hit = Math.hypot(q.x - ax - u * dx, q.z - az - u * dz) < q.line.r;
      }
      if (hit) { out.push({ m: null, q }); break; }
    }
  }
  for (const c of S.DECOR.children.slice(k.dc)) {
    _bb.setFromObject(c);
    if (_bb.isEmpty()) continue;
    const q = qs.find(q => inBand(q, _bb.min.y, _bb.max.y)
      && Math.hypot(Math.max(_bb.min.x - q.x, 0, q.x - _bb.max.x), Math.max(_bb.min.z - q.z, 0, q.z - _bb.max.z)) < q.line.r);
    if (q) out.push({ m: null, q });
  }
  return out;
}

// The top of the tallest building part added since k.

function topSince(k) {
  let top = 0;
  INSTANCED.forEach((m, j) => {
    if (!Object.values(SHAPES).includes(m)) return;
    const a = m.instanceMatrix.array;
    for (let i = k.n[j] ?? 0; i < m.count; i++) top = Math.max(top, a[i * 16 + 13] + Math.abs(a[i * 16 + 5]) / 2);
  });
  for (let t = k.v * 3 + 1; t < M.pos.length; t += 3) top = Math.max(top, M.pos[t]);
  return top;
}

// The largest part of frame f that one straight cut keeps clear of the samples in near, as a new frame, or null.

function trim(f, near) {
  let best = null;
  for (const ax of ['u', 'v']) for (const sg of [1, -1]) {
    const L = ax === 'u' ? f.w : f.d, O = ax === 'u' ? f.d : f.w;
    let cut = L / 2;
    for (const { q, u, v } of near) {
      const t = sg * (ax === 'u' ? u : v), R = q.line.r + 2;
      if (t + R > -L / 2) cut = Math.min(cut, t - R);
    }
    const keep = cut + L / 2;
    if (keep < 10 || keep >= L || (best && keep * O <= best.area)) continue;
    const m = sg * (cut - L / 2) / 2, du = ax === 'u' ? m : 0, dv = ax === 'v' ? m : 0;
    const w = ax === 'u' ? keep : f.w, d = ax === 'v' ? keep : f.d;
    const at = (u, v) => [f.cx + u * f.c + v * f.s, f.cz - u * f.s + v * f.c];
    const [cx, cz] = at(du, dv);
    best = { area: keep * O, g: { ...f, cx, cz, w, d, poly: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => at(du + a * w / 2, dv + b * d / 2)) } };
  }
  return best?.g ?? null;
}

// A tall tower may keep a maglev passing through it, or a highway when the tower is very wide.
// Its crossed boxes stay. Lights, signs and props in the band go, and a portal frames each point
// where the line enters or leaves a box, in the look of the building's style st. Lines that enter one face
// side by side share one wide portal. Returns false when the lot does not qualify. A block site (site true)
// needs no tall tower. Each crossed box only has to rise 12 m above the deck. A line must meet each facade
// with cos minCos or more. A line that passes beside a box must clear it by graze metres past the deck edge.
// A graze of null drops that test. A standing tower (stand true) tunnels at any height and width, takes lines
// down to cos .4, and a tier above may roof the line where a lower tier ends inside the band.

export const TUNNELS = [];
function tunnel(k, hits, st, { site = false, stand = false, minCos = stand ? .4 : .7, graze = 1 } = {}) {
  if (hits.some(h => h.q.line.kind === 'station')) return false;
  if (hits.some(h => !h.m || (h.m !== SHAPES.box && Object.values(SHAPES).includes(h.m)))) return false;
  const boxes = [...new Set(hits.filter(h => h.m === SHAPES.box).map(h => h.i))];
  if (!boxes.length) return false;
  const top = topSince(k), a = SHAPES.box.instanceMatrix.array, j0 = k.n[INSTANCED.indexOf(SHAPES.box)];
  const box = i => {
    const e = a.slice(i * 16, i * 16 + 16);
    return { i, e, y0: e[13] - Math.abs(e[5]) / 2, y1: e[13] + Math.abs(e[5]) / 2, sx: Math.hypot(e[0], e[2]), sz: Math.hypot(e[8], e[10]), inv: new THREE.Matrix4().fromArray(e).invert() };
  };
  const inside = (b, x, y, z) => {
    if (y < b.y0 || y > b.y1) return false;
    _in.set(x, b.e[13], z).applyMatrix4(b.inv);
    return Math.abs(_in.x) <= .5 && Math.abs(_in.z) <= .5;
  };
  const all = [];
  for (let i = j0; i < SHAPES.box.count; i++) all.push(box(i));

  // Small low boxes in the band (fins, add-on rooms) go with the props. Every other crossed box must be
  // tall and wide enough to hold the line, or the line must run there inside another box that holds it,
  // or the box must stand inside the plan of such a box.

  const holds = (b, q) => b.y1 >= q.y + q.line.hi + (site ? 12 : 0) && (stand || Math.min(b.sx, b.sz) >= (q.line.kind === 'maglev' ? 11 : 36));
  const roofs = (o, q) => stand && o.y0 <= q.y + q.line.hi && inside(o, q.x, o.y0, q.z);
  const within = (b, o) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([u, v]) => {
    _p.set(b.e[12] + (u * b.e[0] + v * b.e[8]) / 2, o.e[13], b.e[14] + (u * b.e[2] + v * b.e[10]) / 2).applyMatrix4(o.inv);
    return Math.abs(_p.x) <= .501 && Math.abs(_p.z) <= .501;
  });
  const thin = new Set();
  for (const i of boxes) {
    const b = all.find(o => o.i === i), mine = hits.filter(h => h.m === SHAPES.box && h.i === i);
    for (const { q } of mine) {
      if (!site && !stand && top < Math.max(2 * q.y, q.y + 40)) return false;
      if (Math.min(b.sx, b.sz) < 10 && b.y1 - b.y0 < 15) { thin.add(i); continue; }
      if (!holds(b, q) && !all.some(o => o !== b && holds(o, q) && (inside(o, q.x, q.y, q.z) || roofs(o, q) || o.y0 <= b.y0 && within(b, o)))) return false;
    }
  }
  const portals = [], inner = [], attr = SHAPES.box.geometry.attributes, look = STYLES[st.id].portal ?? null;
  const lit = look && (look.light === 'win' ? st.win : look.light), bar = Math.max(.8, look?.bar ?? 0);
  for (const i of boxes) {
    if (thin.has(i)) continue;
    const b = all.find(o => o.i === i), mine = hits.filter(h => h.m === SHAPES.box && h.i === i), ends = [];
    const frame = look && [attr.aBase.getX(i), attr.aBase.getY(i), attr.aBase.getZ(i)].map(v => v * look.shade);

    // Walk each crossed line past the box and mark where it goes in or out.

    for (const L of new Set(mine.map(h => h.q.line))) {
      const n = L.s.length, idx = mine.filter(h => h.q.line === L).map(h => h.q.i), span = Math.ceil((b.sx + b.sz) / 3) + 4;
      const at = i => L.s[L.closed ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i))];
      let last = null;

      // A line that passes beside the box without entering it must clear it by graze, unless it runs inside
      // another box there.

      const win = Array.from({ length: Math.max(...idx) - Math.min(...idx) + 2 * span }, (_, j) => at(Math.min(...idx) - span + j));
      if (graze != null && !win.some(p => inside(b, p.x, p.y, p.z)) && win.some(p => {
        if (p.y + L.hi < b.y0 || p.y - L.lo > b.y1 || all.some(o => o !== b && !thin.has(o.i) && inside(o, p.x, p.y, p.z))) return false;
        _p.set(p.x, b.e[13], p.z).applyMatrix4(b.inv);
        return Math.hypot(Math.max(Math.abs(_p.x) - .5, 0) * b.sx, Math.max(Math.abs(_p.z) - .5, 0) * b.sz) < (L.kind === 'maglev' ? 3.4 : 8) + graze;
      })) return false;
      for (let s = Math.min(...idx) - span; s < Math.max(...idx) + span; s++) {
        let p0 = at(s), p1 = at(s + 1);
        if (inside(b, p0.x, p0.y, p0.z) === inside(b, p1.x, p1.y, p1.z)) continue;
        const into = !inside(b, p0.x, p0.y, p0.z);
        let t0 = 0, t1 = 1;
        for (let it = 0; it < 10; it++) {
          const t = (t0 + t1) / 2, x = lerp(p0.x, p1.x, t), z = lerp(p0.z, p1.z, t);
          if (inside(b, x, lerp(p0.y, p1.y, t), z) === into) t1 = t; else t0 = t;
        }
        const t = (t0 + t1) / 2, x = lerp(p0.x, p1.x, t), y = lerp(p0.y, p1.y, t), z = lerp(p0.z, p1.z, t);
        _p.set(x, b.e[13], z).applyMatrix4(b.inv);
        const lx = Math.abs(_p.x) > Math.abs(_p.z) ? Math.sign(_p.x) : 0, lz = lx ? 0 : Math.sign(_p.z);
        const nx = b.e[0] * lx + b.e[8] * lz, nz = b.e[2] * lx + b.e[10] * lz, nl = Math.hypot(nx, nz);
        const tx = p1.x - p0.x, tz = p1.z - p0.z, tl = Math.hypot(tx, tz) || 1, cos = Math.abs(tx * nx + tz * nz) / tl / nl;
        const a = lx ? _p.z * b.sz : _p.x * b.sx, w = portalWidth(cos, L.kind);

        // A crossing inside another box gets no portal, but its face still opens for a maglev, so the tunnel shows through.

        if (all.some(o => o !== b && !thin.has(o.i) && inside(o, x, y, z))) {
          if (L.kind === 'maglev') ends.push({ x, y, z, lx, lz, a0: a - w / 2, a1: a + w / 2, cos, kind: L.kind, buried: true });
          continue;
        }
        if (cos < minCos) return false;

        // On a block site, a line that goes in and out through two neighbouring faces within 15 m cuts the
        // corner off, so the site does not tunnel there.

        if (site && last && !!last.lx !== !!lx && Math.hypot(x - last.x, z - last.z) < 15) return false;
        last = { x, z, lx };
        ends.push({ x, y, z, lx, lz, a0: a - w / 2, a1: a + w / 2, nx: nx / nl, nz: nz / nl, cos, kind: L.kind });
      }
    }

    // Openings on one face at one deck height that overlap or stand within 6 m of each other merge into one.

    ends.sort((p, q) => p.a0 - q.a0);
    const groups = [];
    for (const e of ends) {
      const g = groups.find(g => g[0].lx === e.lx && g[0].lz === e.lz && g[0].kind === e.kind && g[0].buried === e.buried && Math.abs(g[0].y - e.y) < 2
        && e.a0 < Math.max(...g.map(o => o.a1)) + 6);
      if (g) g.push(e); else groups.push([e]);
    }
    for (const g of groups) {
      const { lx, lz, nx, nz, kind, buried } = g[0], a0 = Math.min(...g.map(e => e.a0)), a1 = Math.max(...g.map(e => e.a1)), am = (a0 + a1) / 2;
      const y = g.reduce((s, e) => s + e.y, 0) / g.length;

      // A maglev mouth opens the facade inside the lining, 3.4 m each side of the track and from 3.4 m under the
      // deck to 6 m over it, in the box's own units.

      const span = lx ? b.sz : b.sx, cosMin = Math.min(...g.map(e => e.cos)), ly = h => (h - b.e[13]) / b.e[5];

      // A group opens only where its ends overlap, so every part of the mouth has a lining behind it.

      const lined = g.every((e, k) => !k || e.a0 < g[k - 1].a1 + .4);
      const mouth = kind === 'maglev' && lined && [i, (lx || 2 * lz) * 4 + am / span, ((a1 - a0) / 2 - .2 / cosMin) / span, ...[ly(y - 3.35), ly(y + 5.95)].sort((p, q) => p - q)];
      if (buried) { inner.push({ mouth }); continue; }

      // A portal that would overhang the facade's corner means the line clips the corner, so the lot does not tunnel.

      const half = (lx ? b.sz : b.sx) / 2;
      if (Math.max(-a0, a1) + bar > half) return false;
      const u = lx ? lx / 2 : am / b.sx, v = lx ? am / b.sz : lz / 2;
      portals.push({ mouth, x: b.e[12] + u * b.e[0] + v * b.e[8], y, z: b.e[14] + u * b.e[2] + v * b.e[10], nx, nz, w: a1 - a0, half: half - Math.abs(am),
        cos: Math.min(...g.map(e => e.cos)), at: g.map(({ x, y, z }) => ({ x, y, z })), kind, style: st.id, look, frame, lit, stand });
    }
  }
  if (!portals.length) return false;
  for (const h of hits) if (h.m !== SHAPES.box || thin.has(h.i)) h.m.setMatrixAt(h.i, ZERO);

  // Each box keeps up to two maglev mouths. A portal's mouth past those keeps its dark inset.

  const mouths = attr.aMouth0 && [attr.aMouth0, attr.aMouth1], used = new Map();
  for (const p of [...portals, ...inner]) if (p.mouth && mouths) {
    const [i, ...m] = p.mouth, k = used.get(i) ?? 0;
    if (k > 1) continue;
    mouths[k].setXYZW(i, ...m);
    used.set(i, k + 1);
    p.open = true;
  }
  for (const p of portals) portal(p);
  TUNNELS.push(portals);
  return true;
}

// A lit frame w wide round the line's section on the facade. A highway's frame holds a dark inset that hides the windows
// behind it. A maglev opening cuts the facade, and a lining from ride.js fills it, so the tunnel shows through.
// A style with a portal key dresses the opening in its building's look instead, see SETTINGS.md, Styles.
// It adds a lintel and two jambs that stand out of the facade in the pierced box's colour (frame), with strips lit in lit.

const portalWidth = (cos, kind) => (kind === 'maglev' ? 7.2 : 18) / Math.max(cos, .25);

// y is the deck's world height, so the frame builds at world heights, not on the ground.

function portal(p) {
  const abs = S.ABS;
  S.ABS = true;
  try { framePortal(p); } finally { S.ABS = abs; }
}
function framePortal({ x, y, z, nx, nz, w: W, kind, look, frame, lit }) {
  const mag = kind === 'maglev';
  const y0 = y - (mag ? 3.6 : 2.4), y1 = y + (mag ? 6.2 : 3.4), H = y1 - y0, yc = (y0 + y1) / 2, ry = Math.atan2(nx, nz);
  const rgb = mag ? [.4, 1.3, 1.8] : [1.6, .9, .35], ex = nz, ez = -nx;
  if (!mag) prop('box', x + nx * .12, yc, z + nz * .12, W, H, .24, [.012, .014, .02], ry);
  if (look) {
    const { depth: D, bar: B } = look, c = frame;
    const at = (o, s) => [x + nx * o + ex * s, z + nz * o + ez * s], [mx, mz] = at(D / 2, 0), [fx, fz] = at(D + .06, 0);
    prop('box', mx, y1 + B / 2, mz, W + 2 * B, B, D, c, ry);
    for (const s of [-1, 1]) {
      const [jx, jz] = at(D / 2, s * (W + B) / 2);
      prop('box', jx, (y0 + y1 + B) / 2, jz, B, H + B, D, c, ry);
    }

    // A lintel strip lights the opening. A frame strip also runs up both jambs and along the lintel's top.

    glow(fx, y1 + .2, fz, W, .3, .1, lit, ry);
    if (look.strip === 'frame') {
      glow(fx, y1 + B - .2, fz, W + 2 * B, .2, .1, lit, ry);
      for (const s of [-1, 1]) {
        const [gx, gz] = at(D + .06, s * (W / 2 + .2));
        glow(gx, yc, gz, .3, H, .1, lit, ry);
      }
    }
    return;
  }
  for (const s of [-1, 1]) {
    glow(x + nx * .35, yc + s * (H / 2 + .3), z + nz * .35, W + 1.2, .6, .3, rgb, ry);
    glow(x + nx * .35 + ex * s * (W / 2 + .3), yc, z + nz * .35 + ez * s * (W / 2 + .3), .6, H, .3, rgb, ry);
  }
}

// A tall tower that a maglev only passes beside keeps its place when the deck edge clears each of its boxes
// by 1 m. Props in the band go. Returns false when the line enters a box or something else stands in the way.

function beside(k, hits) {
  const top = topSince(k), a = SHAPES.box.instanceMatrix.array, m = new THREE.Matrix4();
  for (const { m: mesh, i, q } of hits) {
    if (q.line.kind !== 'maglev' || top < Math.max(2 * q.y, q.y + 40)) return false;
    if (mesh === SHAPES.box) {
      m.fromArray(a, i * 16).invert();
      const sx = Math.hypot(a[i * 16], a[i * 16 + 2]), sz = Math.hypot(a[i * 16 + 8], a[i * 16 + 10]), L = q.line, n = L.s.length;
      const at = j => L.s[L.closed ? ((j % n) + n) % n : Math.max(0, Math.min(n - 1, j))];
      for (let j = q.i - 4; j < q.i + 4; j++) for (const t of [0, .5]) {
        const p0 = at(j), p1 = at(j + 1);
        _p.set(lerp(p0.x, p1.x, t), a[i * 16 + 13], lerp(p0.z, p1.z, t)).applyMatrix4(m);
        if (Math.hypot(Math.max(Math.abs(_p.x) - .5, 0) * sx, Math.max(Math.abs(_p.z) - .5, 0) * sz) < 4.4) return false;
      }
    } else if (!mesh || Object.values(SHAPES).includes(mesh)) return false;
  }
  for (const h of hits) if (h.m !== SHAPES.box) h.m.setMatrixAt(h.i, ZERO);
  return true;
}

// One major block in style st takes the line through block site f where the kit's own boxes cannot hold it.
// The block covers the crossed boxes and the line's path across them, 6 m round, inside the kit's footprint.
// It rises from the ground to 12 m above the deck. Crossed boxes stay and rise out of it. Boxes it swallows go.
// Returns false when no box was crossed.

function major(k, f, hits, st, r) {
  const a = SHAPES.box.instanceMatrix.array, j0 = k.n[INSTANCED.indexOf(SHAPES.box)], hw = Math.min(f.w, BLOCK_MAX) / 2 - 2, hd = Math.min(f.d, BLOCK_MAX) / 2 - 2;
  const loc = (x, z) => [(x - f.cx) * f.c - (z - f.cz) * f.s, (x - f.cx) * f.s + (z - f.cz) * f.c];
  const corners = i => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([p, q]) => loc(a[i * 16 + 12] + (p * a[i * 16] + q * a[i * 16 + 8]) / 2, a[i * 16 + 14] + (p * a[i * 16 + 2] + q * a[i * 16 + 10]) / 2));
  const crossed = [...new Set(hits.filter(h => h.m === SHAPES.box).map(h => h.i))];
  if (!crossed.length) return false;
  const pts = [...crossed.flatMap(corners), ...hits.map(h => loc(h.q.x, h.q.z))];
  const u0 = Math.max(-hw, Math.min(...pts.map(p => p[0])) - 6), u1 = Math.min(hw, Math.max(...pts.map(p => p[0])) + 6);
  const v0 = Math.max(-hd, Math.min(...pts.map(p => p[1])) - 6), v1 = Math.min(hd, Math.max(...pts.map(p => p[1])) + 6);
  const H = Math.max(...hits.map(h => h.q.y + h.q.line.hi + 12));
  for (let i = j0; i < SHAPES.box.count; i++) {
    const top = a[i * 16 + 13] + Math.abs(a[i * 16 + 5]) / 2;
    if (top <= H && corners(i).every(([u, v]) => u >= u0 - .5 && u <= u1 + .5 && v >= v0 - .5 && v <= v1 + .5)) SHAPES.box.setMatrixAt(i, ZERO);
  }
  // H is a world height, and bld stands on the ground, so the ground comes off.

  S.FRAME = f;
  const bx = f.cx + (u0 + u1) / 2, bz = f.cz + (v0 + v1) / 2;
  bld(bx, bz, u1 - u0, v1 - v0, H - (RELIEF && !S.ABS ? surfaceAt(bx, bz) : 0), st, r, { skin: SKINS.grid, lit: .3 });
  S.FRAME = null;
  return true;
}

// Builds on frame f in style st so nothing it adds reaches into a corridor. build(g, k, bare, slab) builds in frame g.
// The tries run in order: the full frame (a tall tower may tunnel, or stand beside a maglev), a tall lot rebuilt
// as one tower over the whole lot so the line can tunnel through its middle, the frame trimmed off the corridor,
// the full frame kept under the deck, then a bare yard. A lot that fits none of them stays empty.

// A lot that crowds a tunnelled building's tall boxes, and does not tunnel itself, is built again under 30 m.

function clearOf(f, build, st) {
  const k = mark(), t0 = TUNNELS.length;
  place(f, build, st, k);
  if (TUNNELS.length > t0 || !nearBore(k)) return;
  const top = topSince(k);
  undo(k);
  build(f, Math.min(1, 29 / top), false);
}

// Tall boxes of tunnelled buildings, by box index. bore() tunnels only a building clear of its built neighbours
// and records its tall boxes. nearBore(k) is true when a box above 30 m added since k comes within 1 m of one.

const BORED = [];
const tallOf = i => SHAPES.box.instanceMatrix.array[i * 16 + 13] + Math.abs(SHAPES.box.instanceMatrix.array[i * 16 + 5]) / 2 > 30;
function bore(k, hits, st, opts) {
  if (crowds(k) || !tunnel(k, hits, st, opts)) return false;
  for (let i = k.n[INSTANCED.indexOf(SHAPES.box)]; i < SHAPES.box.count; i++) if (tallOf(i)) BORED.push(i);
  return true;
}
function nearBore(k) {
  if (!BORED.length) return false;
  const a = SHAPES.box.instanceMatrix.array;
  for (let i = k.n[INSTANCED.indexOf(SHAPES.box)]; i < SHAPES.box.count; i++) if (tallOf(i))
    for (const j of BORED) if (Math.hypot(a[i * 16 + 12] - a[j * 16 + 12], a[i * 16 + 14] - a[j * 16 + 14]) < 200 && near1(i, j)) return true;
  return false;
}

function place(f, build, st, k) {
  const qs = corridorIn(f, 30).map(h => h.q);
  if (!qs.length) return build(f, 1, false);
  build(f, 1, false);
  let hit = clash(k, qs);
  if (!hit.length || bore(k, hit, st) || STYLES[st.id].tunnel && bore(k, hit, st, { stand: true }) || beside(k, hit)) return;
  const near = corridorIn(f, 2), top = topSince(k), g = near.length ? trim(f, near) : null;
  const yMax = Math.max(...hit.map(h => h.q.y)), wide = hit.every(h => h.q.line.kind === 'maglev') ? 16 : 40;
  if (top >= Math.max(2 * yMax, yMax + 40) && Math.min(f.w, f.d) >= wide) {
    undo(k);
    build(f, 1, false, top);
    hit = clash(k, qs);
    if (!hit.length || bore(k, hit, st)) return;
  }
  const low = Math.min(...[...hit.map(h => h.q), ...near.map(h => h.q)].map(q => q.y - q.line.lo)) - 1;
  const tries = [];
  if (g) tries.push([g, 1, false]);
  if (low > 8 && top > low) tries.push([f, low / top * .9, false], [f, low / top * .6, false]);
  tries.push([f, 1, true]);
  if (g) tries.push([g, 1, true]);
  for (const [frame, s, bare] of tries) {
    undo(k);
    build(frame, s, bare);
    if (!clash(k, qs).length) return;
  }
  undo(k);
}

// OWNER holds a building id for each box, so the checks can tell two buildings apart. own(n0) gives the
// boxes added since box count n0 a fresh id.

export let OWNER = new Int32Array(SHAPES.box.instanceMatrix.count);
let owners = 0;
export const own = n0 => { owners++; if (SHAPES.box.count > OWNER.length) { const o = OWNER; OWNER = new Int32Array(SHAPES.box.instanceMatrix.count); OWNER.set(o); } for (let i = n0; i < SHAPES.box.count; i++) OWNER[i] = owners; };

// The clear space between boxes i and j, in metres. It is negative where they overlap.

export function boxGap(i, j) {
  const a = SHAPES.box.instanceMatrix.array, B = [i, j].map(k => {
    const e = a.subarray(k * 16, k * 16 + 16), sx = Math.hypot(e[0], e[2]), sz = Math.hypot(e[8], e[10]), hy = Math.abs(e[5]) / 2;
    return { x: e[12], z: e[14], y0: e[13] - hy, y1: e[13] + hy, u: [e[0] / sx, e[2] / sx], v: [e[8] / sz, e[10] / sz], hx: sx / 2, hz: sz / 2 };
  });
  const [p, q] = B, reach = (b, n) => b.hx * Math.abs(b.u[0] * n[0] + b.u[1] * n[1]) + b.hz * Math.abs(b.v[0] * n[0] + b.v[1] * n[1]);
  const plan = Math.max(...[p.u, p.v, q.u, q.v].map(n => Math.abs((q.x - p.x) * n[0] + (q.z - p.z) * n[1]) - reach(p, n) - reach(q, n)));
  return Math.max(plan, Math.max(p.y0, q.y0) - Math.min(p.y1, q.y1));
}

// near1(i, j) is boxGap(i, j) < 1, but most pairs settle without boxGap. A height gap of 1 m or more keeps them
// apart. So do plan centres more than √2 × (1 m + both half widths and depths) apart: box i's two plan axes are
// square, so one of them sees at least 1 / √2 of the distance. A sheared box takes the full test.

function near1(i, j) {
  const a = SHAPES.box.instanceMatrix.array, p = i * 16, q = j * 16, hp = Math.abs(a[p + 5]) / 2, hq = Math.abs(a[q + 5]) / 2;
  if (Math.max(a[p + 13] - hp, a[q + 13] - hq) - Math.min(a[p + 13] + hp, a[q + 13] + hq) >= 1) return false;
  const sx = Math.hypot(a[p], a[p + 2]), sz = Math.hypot(a[p + 8], a[p + 10]);
  if (Math.abs(a[p] * a[p + 8] + a[p + 2] * a[p + 10]) < 1e-9 * sx * sz) {
    const r = (sx + sz + Math.hypot(a[q], a[q + 2]) + Math.hypot(a[q + 8], a[q + 10])) / 2;
    if (Math.hypot(a[q + 12] - a[p + 12], a[q + 14] - a[p + 14]) / Math.SQRT2 - r >= 1.001) return false;
  }
  return boxGap(i, j) < 1;
}

// True when a box above 30 m added since k comes within 1 m of a box above 30 m that stood before k.

// TALL grids the tall boxes below index TALL_N in 200 m cells. It rebuilds when the box count falls below TALL_N.

const TALL = new Map();
let TALL_N = 0;
const cell = (x, z) => `${Math.floor(x / 200)},${Math.floor(z / 200)}`;
function crowds(k) {
  const a = SHAPES.box.instanceMatrix.array, j0 = k.n[INSTANCED.indexOf(SHAPES.box)];
  const tall = i => a[i * 16 + 13] + Math.abs(a[i * 16 + 5]) / 2 > 30;
  if (j0 < TALL_N) { TALL.clear(); TALL_N = 0; }
  for (; TALL_N < j0; TALL_N++) if (tall(TALL_N)) {
    const c = cell(a[TALL_N * 16 + 12], a[TALL_N * 16 + 14]);
    if (!TALL.has(c)) TALL.set(c, []);
    TALL.get(c).push(TALL_N);
  }
  for (let i = j0; i < SHAPES.box.count; i++) if (tall(i)) {
    const cx = Math.floor(a[i * 16 + 12] / 200), cz = Math.floor(a[i * 16 + 14] / 200);
    for (let u = cx - 1; u <= cx + 1; u++) for (let v = cz - 1; v <= cz + 1; v++) for (const j of TALL.get(`${u},${v}`) ?? [])
      if (tall(j) && Math.hypot(a[i * 16 + 12] - a[j * 16 + 12], a[i * 16 + 14] - a[j * 16 + 14]) < 200 && near1(i, j)) return true;
  }
  return false;
}

S.BASE = new Map();

// generate(blend) builds the city in one go. building(blend, near) does the same work in steps that yield between
// units. Given near(x, z), it builds the block sites, then the lots and street lights near the view, and yields
// PAINT. The rest follows: far lots, fill and infill, far lights, then the final tiling.
// startBuild runs those steps up to PAINT at once and the rest through slices(). A new build stops it.

export const PAINT = Symbol('paint');
// The first load takes LOAD_SLICE ms a task until the city is built, so it finishes sooner at a lower frame rate.

const SLICE = 8, LOAD_SLICE = 24, BUILD = { token: 0 };
let slice = LOAD_SLICE;

// slices(it, stop) runs a step iterator in tasks of about SLICE ms (LOAD_SLICE on the first load), so frames keep drawing between them. A step that
// yields FRAME ends its task, and the next task waits a frame. It resolves true when the steps end, false when
// stop() turns true first.

export function slices(it, stop = () => false) {
  const ch = new MessageChannel();
  return new Promise(done => {
    ch.port1.onmessage = () => {
      if (stop()) return done(false);
      for (const t = Date.now(); Date.now() - t < slice;) {
        const r = it.next();
        if (r.done) return done(true);
        if (r.value === FRAME) return setTimeout(() => ch.port2.postMessage(0), 16);
      }
      ch.port2.postMessage(0);
    };
    ch.port2.postMessage(0);
  });
}
export function generate(blend) {
  BUILD.token++;
  finish(building(blend));
}
// startBuild(blend, near, cache) restores cache.state when the browser kept this city (citycache.js), and else builds
// and, once the build is whole, stores it with its start view cache.view under cache.key.

export function startBuild(blend, near, cache = {}) {
  const token = ++BUILD.token, stop = () => BUILD.token !== token;
  if (cache.state?.tiles.sources.length === INSTANCED.length) {
    performance.mark('na:sliced');
    console.info('city: restored from the browser cache');
    return slices(restoring(cache.state), stop);
  }
  const it = building(blend, near);
  performance.mark('na:sliced');
  for (let r = it.next(); !r.done && r.value !== PAINT; r = it.next());
  settle(false);
  return slices(it, stop).then(done => { if (done && cache.key) saveCity(cache.key, { ...buildState(), view: cache.view }); return done; });
}

// settle uploads the build, merges the prisms, lays the soil and tiles the instances. A final settle releases the
// pool buffers; one before PAINT keeps them, because the build goes on into them.

function* settling(final) {
  for (const m of INSTANCED) {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    for (const a of ['aBase', 'aWin', 'aP', 'aSkin', 'aSeed', 'aSlot', 'aMouth0', 'aMouth1']) if (m.geometry.attributes[a]) m.geometry.attributes[a].needsUpdate = true;
  }
  flushMerged(final);

  // The final build replaces the first soil and fills the text atlas. Under the growing city nobody sees the first ones.

  const hidden = !final && !!globalThis.RISE?.still;
  buildSoil(hidden);
  texts.material.visible = !hidden;
  yield* tiling(final);
  const nb = Object.values(SHAPES).reduce((s, m) => s + m.count, 0);
  const np = Object.values(PROPS).reduce((s, m) => s + m.count, 0);
  document.getElementById('stats').textContent = `${nb} building parts · ${np} props · ${signs.count} signs · ${traffic.length} vehicles`;
  if (final) { performance.mark('na:built'); slice = SLICE; }
}
const settle = final => finish(settling(final));

// buildState gives everything a finished build leaves, as arrays and plain values: the instances and tiles
// (instances.js tileState), the merged prisms, the soil, the owners of the boxes, the tunnels and the bored boxes,
// the block sites with their block frames by index, and the open-ground analysis as fillbake packs it.
// restoring puts it all back in the order settling does, so a restored city is the city that was stored.

export function buildState() {
  const A = merged.geometry.attributes, frame = new Map(ALL_BLOCK_FRAMES.map((f, i) => [f, i]));
  return {
    tiles: tileState(),
    merged: { pos: A.position.array, nrm: A.normal.array, base: A.aBase.array, win: A.aWin.array, p: A.aP.array, skin: A.aSkin.array, u: A.aU.array, len: A.aLen.array },
    soil: SOIL.slice(), owner: OWNER.slice(0, SHAPES.box.count), owners, tunnels: TUNNELS, bored: BORED.slice(),
    sites: SITES.map(st => ({ ...st, f: frame.get(st.f) })), fill: new Uint8Array(fillBytes()), build: S.build,
  };
}
function* restoring(state) {
  S.build = state.build;
  if (!FRAMES[0]?.front) for (const f of [...FRAMES, ...ALL_BLOCK_FRAMES]) f.front = frontOf(f);
  resetMerged();
  Object.assign(M, state.merged);
  flushMerged(true);
  SOIL.length = 0;
  SOIL.push(...state.soil);
  buildSoil();
  OWNER = new Int32Array(Math.max(SHAPES.box.instanceMatrix.count, state.owner.length));
  OWNER.set(state.owner);
  owners = state.owners;
  TUNNELS.length = 0; TUNNELS.push(...state.tunnels);
  BORED.length = 0; BORED.push(...state.bored);
  SITES = state.sites.map(st => ({ ...st, f: ALL_BLOCK_FRAMES[st.f] }));
  ({ cells: FILL, infill: INFILL, band: BAND } = decode(state.fill.buffer.slice(state.fill.byteOffset, state.fill.byteOffset + state.fill.byteLength)));
  yield* restoreTiles(state.tiles);
  const nb = Object.values(SHAPES).reduce((s, m) => s + m.count, 0);
  const np = Object.values(PROPS).reduce((s, m) => s + m.count, 0);
  document.getElementById('stats').textContent = `${nb} building parts · ${np} props · ${signs.count} signs · ${traffic.length} vehicles`;
  performance.mark('na:built');
  slice = SLICE;
}

export function* building(blend, near = null) {
  untile();
  S.build = (S.build ?? 0) + 1;
  for (const m of INSTANCED) m.count = S.BASE.get(m) ?? 0;
  SOIL.length = S.BASE.get(SOIL) ?? 0;
  resetMerged();
  S.flicker = S.flicker.filter(f => f[1] < (S.BASE.get(f[0]) ?? 0));
  if (!FRAMES[0]?.front) for (const f of [...FRAMES, ...ALL_BLOCK_FRAMES]) f.front = frontOf(f);
  TUNNELS.length = 0;
  BORED.length = 0;
  for (const k of [0, 1]) SHAPES.box.geometry.attributes[`aMouth${k}`]?.array.fill(0, (S.BASE.get(SHAPES.box) ?? 0) * 4);

  // A block kit that spills into a corridor gives its block back to the lots. A maglev may tunnel through the
  // kit instead, or through one major block that takes the place of the boxes it crosses. s.tunnel says which.
  // Failing both, the kit moves into the part of the block one straight cut keeps clear of the maglev, and
  // s.trim holds that frame.

  SITES = blockSites(blend, (s, min) => {
    const { f, zone } = s;
    if (edgeAt(f.cx, f.cz) < .15) return false;
    const r = rng(hash(Math.round(f.cx), Math.round(f.cz) + 99)), kits = BLOCK_KITS[zone], k = mark(), st = styleAt(f.cx, f.cz, blend);
    const qs = corridorIn(f, 40).map(h => h.q), w = Math.min(f.w, BLOCK_MAX), d = Math.min(f.d, BLOCK_MAX);
    const kit = g => {
      S.FRAME = g;
      kits[Math.floor(r() * kits.length)](g.cx, g.cz, Math.min(g.w, BLOCK_MAX) - 4, Math.min(g.d, BLOCK_MAX) - 4, st, r);
      S.FRAME = null;
      return clash(k, qs);
    };
    const hit = kit(f);
    if (!hit.length) return true;
    if (hit.every(h => h.q.line.kind === 'maglev')) {
      if (bore(k, hit, st, { site: true })) return s.tunnel = 'kit';
      if (major(k, f, hit, st, r) && bore(k, clash(k, qs), st, { site: true })) return s.tunnel = 'block';
      undo(k);
      const g = trim({ ...f, w, d }, corridorIn(f, 2, w, d));
      if (g && Math.min(g.w, g.d) >= min && !kit(g).length) return s.trim = g;
    }
    undo(k);
    return false;
  }).filter(s => !s.lost);
  const lots = f => {
    if (Math.min(f.w, f.d) - 2 < 4 || Math.hypot(f.cx - CENTRE.x, f.cz - CENTRE.y) < CENTRE_R) return;
    if (f.taken || inSite(f.cx, f.cz, 2)) return;

    // Lots thin out toward the frayed edge, so the city ends in scattered buildings.

    if (edgeAt(f.cx, f.cz) < .08 + .3 * rng(hash(Math.round(f.cx), Math.round(f.cz) + 41))()) return;
    if (FADES.length && rng(hash(Math.round(f.cx), Math.round(f.cz) + 57))() > thinAt(f.cx, f.cz)) {
      S.FRAME = f;
      KITS[STYLES['ec-agriplex']?.plotKit ?? 'grove'](f.cx, f.cz, Math.min(f.w, f.d), styleAt(f.cx, f.cz, blend), 1, rng(hash(Math.round(f.cx * 10), Math.round(f.cz * 10) + 7)));
      S.FRAME = null;
      return;
    }
    for (const p of lotPieces(f, STYLES[styleAt(f.cx, f.cz, blend).id])) {
      const n0 = SHAPES.box.count;
      clearOf(p, (g, k, bare, slab) => buildLot(p, g, blend, k, bare, slab), styleAt(p.cx, p.cz, blend));
      own(n0);
    }
  };
  const far = near ? (x, z) => !near(x, z) : () => true;
  if (near) {
    for (const f of FRAMES) if (near(f.cx, f.cz)) lots(f);
    finish(lights(blend, near));
    yield PAINT;
  }
  for (const f of FRAMES) if (far(f.cx, f.cz)) { lots(f); yield; }
  if (!FILL) FILL = yield* bakedOrComputed();

  // Infill sites build as lots, cut to the style's lotMax or lotCut like real lots, and thin out toward the frayed
  // edge the same way. Sites within 30 m of the district edge grow the style's edge kit, by default a grove. A style's plotKit builds each of its sites whole.

  for (const f of INFILL) {
    if (inSite(f.cx, f.cz, 2)) continue;
    if (edgeAt(f.cx, f.cz) < .08 + .3 * rng(hash(Math.round(f.cx), Math.round(f.cz) + 41))()) continue;
    const n0 = SHAPES.box.count, st = styleAt(f.cx, f.cz, blend);
    if (f.edge < 30) {
      const r = rng(hash(Math.round(f.cx * 10), Math.round(f.cz * 10) + 3));
      S.FRAME = f;
      KITS[STYLES[st.id].edgeKit ?? 'grove'](f.cx, f.cz, Math.min(f.w, f.d), st, 1, r);
      S.FRAME = null;
    } else if (STYLES[st.id].plotKit) {
      S.FRAME = f;
      KITS[f.kit ?? STYLES[st.id].plotKit](f.cx, f.cz, Math.min(f.w, f.d), st, 1, rng(hash(Math.round(f.cx * 10), Math.round(f.cz * 10) + 7)));
      S.FRAME = null;
    } else if (Math.min(f.w, f.d) < 6 && STYLES[st.id].tinyKit) {
      S.FRAME = f;
      KITS[STYLES[st.id].tinyKit](f.cx, f.cz, Math.min(f.w, f.d), st, 1, rng(hash(Math.round(f.cx * 10), Math.round(f.cz * 10) + 5)));
      S.FRAME = null;
    } else for (const p of lotPieces(f, STYLES[st.id])) clearOf(p, (g, k, bare, slab) => buildLot(p, g, blend, k, bare, slab), styleAt(p.cx, p.cz, blend));
    own(n0);
    yield;
  }
  // A band cell stays only where the city still reaches within 80 m. Where a bay cuts the city back, it goes too.

  const RING = Array.from({ length: 8 }, (_, i) => [80 * Math.cos(i * Math.PI / 4), 80 * Math.sin(i * Math.PI / 4)]);
  for (const c of BAND) {
    if (!RING.some(([dx, dz]) => edgeAt(c.x + dx, c.z + dz) >= 0)) continue;
    const st = styleAt(c.x, c.z, blend);
    S.FRAME = { cx: 0, cz: 0, tx: c.x, tz: c.z, a: 0, c: 1, s: 0, w: 10, d: 10 };
    const n0 = SHAPES.box.count;
    KITS[STYLES[st.id].edgeKit ?? 'grove'](0, 0, 10, st, 1, rng(hash(c.x, c.z + 11)));
    own(n0);
    S.FRAME = null;
    yield;
  }

  // A style with yardBlocks builds its yard kit on every block that holds no lots, in pieces up to 40 m long, so no
  // block of that style stands empty. Fill cells keep off those blocks.

  YARDS ??= lotlessBlocks();
  const yarded = [];
  for (const b of YARDS) {
    if (b.used || Math.min(b.w, b.d) < 8 || inSite(b.cx, b.cz, 2) || edgeAt(b.cx, b.cz) < .08) continue;
    const st = styleAt(b.cx, b.cz, blend), SB = STYLES[st.id], yk = SB.yardBlocks && KITS[SB.yardKit];
    if (!yk) continue;
    yarded.push(b);
    const along = b.w >= b.d, L = along ? b.w : b.d, n = Math.ceil(L / 40);
    for (let k = 0; k < n; k++) {
      const o = (k - (n - 1) / 2) * L / n;
      const g = { ...b, cx: b.cx + (along ? o * b.c : o * b.s), cz: b.cz + (along ? -o * b.s : o * b.c), w: along ? L / n : b.w, d: along ? b.d : L / n };
      S.FRAME = g;
      const n0 = SHAPES.box.count;
      yk(g.cx, g.cz, Math.min(g.w, g.d) - 2, st, 1, rng(hash(Math.round(g.cx * 10), Math.round(g.cz * 10) + 5)));
      own(n0);
      S.FRAME = null;
    }
  }
  for (const c of FILL) {
    if (inSite(c.x, c.z, 4) || edgeAt(c.x, c.z) < .05 || yarded.some(b => within(b, c.x, c.z, 2))) continue;
    const r = rng(hash(Math.round(c.x * 10), Math.round(c.z * 10) + 7));
    const Q = quarterAt(c.x, c.z), st = { ...styleAt(c.x, c.z, blend), ...(Q?.fill && Q.style) };
    const fk = KITS[STYLES[st.id].fillKit];
    if (STYLES[st.id].noFill && !fk) continue;
    S.FRAME = { cx: 0, cz: 0, tx: c.x, tz: c.z, a: c.a, c: Math.cos(c.a), s: Math.sin(c.a) };
    const n0 = SHAPES.box.count;
    if (fk) fk(0, 0, 10, st, 1, r);
    else bld(0, 0, SC.fill + r() * SC.fill / 2, SC.fill + r() * SC.fill / 2, lerp(st.h0 * .5, st.h1 * .6, r() ** 2), st, r, { skin: SKINS[pick('skin', st.w, r)] });
    own(n0);
    S.FRAME = null;
    yield;
  }
  yield* lights(blend, far);
  yield* settling(true);
}

// Street lights along main and major streets, one pair every 24 m. A quarter's street colour beats its district's.
// The pack's look.lamps sets the lamp heights on main and minor streets, and a post colour to stand each lamp
// on a post, such as a lantern post. flicker makes each lamp waver like a flame, down to that share of its light.
// townOnly keeps lamps inside the wards, so roads out across the country stay dark. lights builds those for which
// at(x, z) holds. It yields after each kind of light.

function* lights(blend, at) {
  const LAMP = { main: 7, minor: 5, townOnly: false, ...SETTING.look.lamps };
  const dark = (x, z) => LAMP.townOnly && !CITY.districts.some(d => sdPoly(x, z, d.poly) > 0);
  const post = (x, z, y) => { if (LAMP.post) prop('cyl', x, y / 2, z, .18, y, .18, LAMP.post); };
  const lamp = (x, y, z, s, sy, rgb) => {
    const i = glow(x, y, z, s, sy, s, rgb);
    if (LAMP.flicker) S.flicker.push([glows, i, rgb, hash(Math.round(x * 10), Math.round(z * 10)) % 1000 / 100, false, LAMP.flicker]);
  };
  const streetAt = (x, z) => quarterAt(x, z)?.style.street ?? styleAt(x, z, blend).street;
  for (const st of STREETS) if (st.kind !== 'minor') for (let k = 0; k < st.path.length; k += Math.max(2, Math.round(SC.lampStep.main / 4 / CITYTUNE.lights))) {
    if (st.block?.[k] || !at(st.path[k].x, st.path[k].z) || dark(st.path[k].x, st.path[k].z)) continue;
    const p = st.path[k], sd = st.side[k], sc = streetAt(p.x, p.z);
    for (const o of [-SC.lampOffset.main, SC.lampOffset.main]) {
      lamp(p.x + sd.x * o, LAMP.main, p.z + sd.z * o, .5, .3, sc);
      post(p.x + sd.x * o, p.z + sd.z * o, LAMP.main - .2);
      pool(p.x + sd.x * o * .7, p.z + sd.z * o * .7, 16, sc.map(v => v * .07));
    }
  }
  yield;

  // Faded centre dashes on main and major streets, one every 8 m, unless the pack's look.decor turns markings off.

  if (DECOR.markings) for (const st of STREETS) if (st.kind !== 'minor') for (let k = 0; k < st.path.length - 1; k += 2) {
    if (st.block?.[k] || !at(st.path[k].x, st.path[k].z)) continue;
    const a = st.path[k], b = st.path[k + 1];
    put(glows, (a.x + b.x) / 2, .12, (a.z + b.z) / 2, .25, .05, 2.6, Math.atan2(b.x - a.x, b.z - a.z), 0, [.16, .13, .06]);
  }
  yield;

  // Minor streets get one dimmer light every 28 m, alternating sides.

  for (const st of STREETS) if (st.kind === 'minor') for (let k = 3, n = 0, step = Math.max(2, Math.round(SC.lampStep.minor / 4 / CITYTUNE.lights)); k < st.path.length; k += step, n++) {
    if (st.block?.[k] || !at(st.path[k].x, st.path[k].z) || dark(st.path[k].x, st.path[k].z)) continue;
    const p = st.path[k], sd = st.side[k], o = n % 2 ? SC.lampOffset.minor : -SC.lampOffset.minor;
    const sc = streetAt(p.x, p.z).map(v => v * .6);
    lamp(p.x + sd.x * o, LAMP.minor, p.z + sd.z * o, .4, .25, sc);
    post(p.x + sd.x * o, p.z + sd.z * o, LAMP.minor - .2);
    pool(p.x + sd.x * o * .6, p.z + sd.z * o * .6, 13, sc.map(v => v * .08));
  }
}


export const SMALL_LOTS = [];
export const FAMILY_KITS = {}, LANDMARKS_KITS = [], OWN_TIERS = new Set();

export const ALL_BLOCK_FRAMES = CITY.blocks.map(lotFrame);

export const BLOCK_FRAMES = ALL_BLOCK_FRAMES.filter(f => Math.min(f.w, f.d) >= SC.siteMin);
