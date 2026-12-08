// Laguna Velasco, the Government District: civic glass on wide lawns, villas and mansions by the lake, a brick campus.
// Kit signature: (x, z, s, st, b, r) in the lot frame. Kits read H.frame() and fall back to an s × s square.
// On the city map every lot kit reroutes by sub-area and lot size. Most lots are 8-16 m wide, so small lots get
// compact models: modern villas in Lakeside, terraced homes and slim towers Downtown, brick halls at Levy.
// A low-frequency noise field turns clusters of lots into gardens, so parks read as parks, not gaps.

import { trees } from './nature.js';
import { sights as lakeside } from './lv-lakeside.js';
import { MAP } from '../map.js';
import { RELIEF, lakeLevel } from '../../../engine/relief.js';

let LIB = null;

function lib(H) {
  if (LIB) return LIB;
  const { GLOWS, PROPS, SKINS, bld, glow, prop, put, pool, beam, textSign, stringLights, helipad, beacon, grammarTowerBody, flickerGlow } = H;

  const pick = (r, a) => a[Math.floor(r() * a.length)];
  const dim = (c, k) => c.map(v => v * k);

  // Palette: pale stone, white glass, terracotta, dark lawns and water. Few signs, one warm orange for lamps.

  const LAWN = [.022, .055, .028], VINE = [.02, .06, .025], HEDGE = [.012, .034, .016], WATER = [.008, .02, .034], DECK = [.08, .08, .085];
  const STONE = [.2, .19, .17], WOOD = [.12, .075, .045], TILE = [.2, .07, .035], CREAM = [.21, .19, .15];
  const BRICK = [.19, .08, .05], GRANITE = [.07, .07, .075], SILVER = [.3, .32, .35], WHITE = [.24, .25, .27];
  const WARM = [1, .78, .5], ORANGE = [1.25, .72, .36], TEAL = [.3, 1.2, 1.4], GOLD = [1.3, 1.1, .7], ROSE = [1.2, .5, .9];
  const COLD = [1.3, 1.45, 1.6], POLICE = [.5, .8, 1.8];
  const GARDEN = [.03, .075, .035], PLANT = [.03, .09, .04], PATH = [.11, .1, .09], RENDER = [.27, .27, .26], POOLW = [.08, .5, .6];
  const IVORY = [.28, .26, .22], ESTLAWN = [.035, .09, .04], GRAVEL = [.15, .14, .12], ROOF = [.3, .12, .06];
  const OCHRE = [.25, .17, .1], BLUSH = [.27, .2, .19], MINT = [.2, .25, .23], WASH = [.3, .3, .29], CONC = [.13, .125, .115];
  const SLATE = [.07, .075, .085], BLOOM = [.3, .05, .13], DARKWOOD = [.1, .065, .04];

  const dims = (s, cap = 120) => { const f = H.frame(); return f?.w ? [Math.min(f.w - 2, cap), Math.min(f.d - 2, cap)] : [s, s]; };
  const front = () => { const f = H.frame()?.front; return f ? [f.x, f.z] : [0, 1]; };

  // Street-relative axes: u runs along the street, v points toward it. at() and sz() map back to the lot frame.
  // ry turns a shape whose long axis is local x so that axis runs along u.

  const axesOf = (x, z, W, D, [fx, fz]) => fz
    ? { L: W, S: D, ry: 0, at: (u, v) => [x + u, z + v * fz], sz: (a, c) => [a, c] }
    : { L: D, S: W, ry: Math.PI / 2, at: (u, v) => [x + v * fx, z + u], sz: (a, c) => [c, a] };
  const boxIn = A => (kind, u, v, lu, lv, y, h, rgb) => { const [px, pz] = A.at(u, v), [w, d] = A.sz(lu, lv); return prop(kind, px, y + h / 2, pz, w, h, d, rgb); };
  const glowIn = A => (u, v, lu, lv, y, h, rgb) => { const [px, pz] = A.at(u, v), [w, d] = A.sz(lu, lv); return glow(px, y + h / 2, pz, w, h, d, rgb); };
  const p3 = (A, u, y, v) => { const [px, pz] = A.at(u, v); return [px, y, pz]; };

  // Sub-area under a point. Outside the canon circles: Levy to the north-west, Downtown south-west of the lake, Lakeside elsewhere.

  const area = (x, z) => {
    const a = H.subareaAt(x, z);
    if (a) return a;
    const u = x / MAP.scale + 680, v = z / MAP.scale + 390;
    return u < 545 ? 'Levy University' : v > 895 && u < 702 ? 'Downtown' : 'Lakeside';
  };

  const lawn = (x, z, w, d, y = 0, rgb = LAWN) => prop('box', x, y + .17, z, w, .2, d, rgb);

  // Smooth value noise in [0, 1). Lots above PARK_T on the park field become gardens.

  const vnoise = (x, z) => {
    const xi = Math.floor(x), zi = Math.floor(z), u = H.smooth(0, 1, x - xi), v = H.smooth(0, 1, z - zi), h = (a, b) => H.hash(a, b) / 4294967296;
    return H.lerp(H.lerp(h(xi, zi), h(xi + 1, zi), u), H.lerp(h(xi, zi + 1), h(xi + 1, zi + 1), u), v);
  };
  const PARK_T = .74;
  const parkField = (x, z) => vnoise(x / 170 + 31, z / 170 + 17);

  // Nearest shore point in the lot frame, or null when no water lies within R metres (default 40).

  const WATERS = (H.CITY.water ?? []).map(w => w.poly);
  const shore = (x, z, R = 40) => {
    if (!H.frame()) return null;
    const [wx, wz] = H.worldOf(x, z);
    let best = null, bd = R;
    for (const P of WATERS) for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const [ax, az] = P[j], ex = P[i][0] - ax, ez = P[i][1] - az;
      const t = Math.max(0, Math.min(1, ((wx - ax) * ex + (wz - az) * ez) / (ex * ex + ez * ez)));
      const px = ax + ex * t, pz = az + ez * t, dd = Math.hypot(wx - px, wz - pz);
      if (dd < bd) { bd = dd; best = [px, pz]; }
    }
    return best && H.toLocal(...best);
  };
  const lamp = (x, z, h = 4.5, y = 0) => {
    prop('cyl', x, y + h / 2, z, .18, h, .18, [.05, .05, .05]);
    glow(x, y + h + .1, z, .5, .3, .5, ORANGE);
    if (!y) pool(x, z, 5, [.1, .06, .03]);
  };
  const tree = (x, y, z, h, r, kind) => {
    const T = trees(), k = kind ?? pick(r, ['broad', 'broad', 'palm', 'cypress']);
    if (!T) { prop('cone', x, y + h * .6, z, h * .5, h * .8, h * .5, HEDGE); return; }
    const m = T[k], v = 1.3 + r();
    put(m, x, y, z, h * .85, h, h * .85, r() * 6.3, 0, [.02 * v, .06 * v, .04 * v]);
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  };

  // A moored sailboat: hull, cabin light, mast and a masthead lamp.

  const boat = (x, z, alongX, len, r) => {
    const [w, d] = alongX ? [len, len * .32] : [len * .32, len];
    prop('box', x, .55, z, w, .9, d, [.24, .24, .26]);
    glow(x, 1.2, z, w * .4, .4, d * .4, dim(WARM, .45));
    prop('cyl', x, 1 + len * .6, z, .15, len * 1.2, .15, [.15, .15, .16]);
    glow(x, 1.2 + len * 1.2, z, .3, .3, .3, r() < .5 ? [1.6, .25, .15] : [1.4, 1.4, 1.3]);
  };

  // Private dock: a lot whose edge lies within 9 m of the water gets a jetty, an end lamp and a moored boat.

  const dock = (x, z, W, D, r) => {
    const p = shore(x, z);
    if (!p) return;
    const X = p[0] - x, Z = p[1] - z, ax = Math.abs(X) / W > Math.abs(Z) / D;
    const half = (ax ? W : D) / 2, gap = Math.abs(ax ? X : Z) - half, sg = Math.sign(ax ? X : Z) || 1;
    if (gap > 9) return;
    const len = Math.max(0, gap) + 7, o = (r() - .5) * (ax ? D : W) * .4, at = t => ax ? [x + sg * t, z + o] : [x + o, z + sg * t];
    const [jx, jz] = at(half + len / 2 - 1), [ex, ez] = at(half + len - 1.5);
    prop('box', jx, .45, jz, ax ? len : 2.2, .25, ax ? 2.2 : len, WOOD);
    glow(ex, 1.6, ez, .3, .3, .3, ORANGE);
    boat(ax ? ex - sg * 2 : ex + 3, ax ? ez + 3 : ez - sg * 2, ax, 7 + r() * 3, r);
  };

  // A lit swimming pool: a turquoise water box and its glow on the ground. The water stands just clear of the lawn top.

  const swim = (x, y, z, w, d) => {
    glow(x, y + .2, z, w, .2, d, POOLW);
    if (!y) pool(x, z, Math.max(w, d) * .7, [.02, .09, .11]);
  };

  // Hip roof in terracotta tiles over a wing.

  const hip = (x, z, w, d, y, st, r, c = TILE) => bld(x, z, w + 1, d + 1, Math.min(w, d) * .3, { ...st, base: dim(c, .8 + .4 * r()) }, r, { y0: y, shape: 'pyr', skin: SKINS.tile, lit: 0, roof: false });

  // Gable roof in tiles over a wing, its ridge along u.

  const gableIn = (A, u, v, lu, lv, y, h, st, r, c = TILE) => {
    const [px, pz] = A.at(u, v);
    bld(px, pz, lu, lv, h, { ...st, base: dim(c, .8 + .4 * r()) }, r, { y0: y, shape: 'gable', ry: A.ry, skin: SKINS.tile, lit: 0, roof: false });
  };

  // ---------- reusable builders: mansion, villa, campus ----------

  // Spanish Colonial mansion: a U of hip-roofed wings round a fountain court, a pool, hedges, and by the water a jetty and a boat.
  // Walls, wall finish and roof colour vary. Half the mansions raise a mirador tower on one arm of the U.

  const mansionAt = (x, z, W, D, st, r, fv) => {
    const A = axesOf(x, z, W, D, fv), { L, S } = A, box = boxIn(A), gl = glowIn(A);
    const ms = { ...st, base: dim(pick(r, [CREAM, CREAM, IVORY, OCHRE, WASH]), .95 + .3 * r()), win: WARM, lit: .6 + .25 * r(), grime: 0 };
    const skin = pick(r, [SKINS.plaster, SKINS.plaster, SKINS.grid, SKINS.stone]), rc = pick(r, [TILE, TILE, ROOF, SLATE]);
    lawn(x, z, W, D, 0, GARDEN);
    const hl = Math.min(L * .62, 36), hs = Math.min(S * .5, 26), hv = -S * .06, t = Math.min(8, hs * .38), h = 7 + 2.5 * r();
    const wings = [[0, hv - hs / 2 + t / 2, hl, t, h + 3], [-(hl / 2 - t / 2), hv, t, hs, h], [hl / 2 - t / 2, hv, t, hs, h]];
    for (const [u, v, lu, lv, wh] of wings) {
      const [px, pz] = A.at(u, v), [w, d] = A.sz(lu, lv);
      bld(px, pz, w, d, wh, ms, r, { roof: false, kibble: false, skin, glow: .2 });
      hip(px, pz, w, d, wh, st, r, rc);
    }
    if (r() < .5) {
      const tu = (r() < .5 ? -1 : 1) * (hl / 2 - t / 2), tv = hv + hs / 2 - t / 2, th = h + 5 + 2 * r(), [px, pz] = A.at(tu, tv);
      bld(px, pz, t, t, th, ms, r, { roof: false, kibble: false, skin, glow: .25 });
      hip(px, pz, t, t, th, st, r, rc);
      for (const s of [-1, 1]) gl(tu + s * t * .2, tv + t / 2 + .1, .8, .2, th - 2.8, 1.6, dim(WARM, .8));
    }

    // Lit arcade on the court face, a fountain, a pool beside the house.

    gl(0, hv - hs / 2 + t + .2, hl - 2 * t, .2, 1, 1.6, dim(WARM, .35));
    for (let k = 0, n = Math.max(2, Math.floor((hl - 2 * t) / 3.5)); k <= n; k++) {
      const [cx, cz] = A.at(-(hl / 2 - t) + .5 + k * (hl - 2 * t - 1) / n, hv - hs / 2 + t + 1.6);
      prop('cyl', cx, 1.6, cz, .55, 3.2, .55, ms.base);
    }
    box('box', 0, hv - hs / 2 + t + 1, hl - 2 * t, 2.2, 3.2, .35, dim(ms.base, .9));
    const [cx, cz] = A.at(0, hv + t / 2);
    put(GLOWS.sphere, cx, .9, cz, 1.4, .6, 1.4, 0, 0, dim(TEAL, .4));
    pool(cx, cz, 6, [.08, .07, .05]);
    const room = L / 2 - hl / 2;
    if (room > 9) {
      const side = r() < .5 ? -1 : 1, pu = side * (hl / 2 + room / 2), pl = Math.min(room - 4, 14);
      const [sx, sz] = A.at(pu, hv), [sw, sd] = A.sz(pl, Math.min(hs * .6, 9));
      swim(sx, 0, sz, sw, sd);
    }

    // Front hedges with a gate, drive lamps and garden trees.

    const gate = Math.min(8, L * .2), hw = (L - gate) / 2 - 1;
    for (const sd of [-1, 1]) {
      box('box', sd * (gate / 2 + hw / 2), S / 2 - 1, hw, 1.2, 0, 1.4, HEDGE);
      lamp(...A.at(sd * (gate / 2 + .5), S / 2 - 2.5), 3);
    }
    for (let k = 2 + Math.floor(r() * 4); k > 0; k--) {
      const u = (r() < .5 ? -1 : 1) * (hl / 2 + 2 + r() * Math.max(1, room - 4)), v = (r() - .5) * (S - 6);
      const [px, pz] = A.at(u, v);
      tree(px, .3, pz, 6 + r() * 5, r);
    }

    dock(x, z, W, D, r);
  };

  // Wood-and-stone villa set back among trees: a long timber hall, a stone wing, a lit deck and a pergola.
  // The timber tone and the stone wing's side vary. Half the halls carry a steep gable roof instead of a flat overhang.

  const villaAt = (x, z, W, D, st, r, fv) => {
    const A = axesOf(x, z, W, D, fv), { L, S } = A, box = boxIn(A), gl = glowIn(A);
    lawn(x, z, W, D, 0, GARDEN);
    const hl = Math.min(L * .5, 26), hs = Math.min(S * .25, 10), v0 = -S * .15, h = 5 + 2 * r(), side = r() < .5 ? -1 : 1, gabled = r() < .5;
    const ws = { ...st, base: dim(pick(r, [[.17, .11, .07], [.12, .08, .05], [.2, .15, .1]]), .8 + .4 * r()), win: WARM, lit: .65 + .2 * r(), grime: 0 };
    const ss = { ...ws, base: dim(STONE, .8 + .3 * r()) };
    const parts = [[0, v0, hl, hs, h, ws, SKINS.timber], [side * hl / 2, v0 - hs / 2, Math.min(10, hl * .4), hs * 1.6, h + 2, ss, SKINS.stone]];
    for (const [u, v, lu, lv, vh, vs, skin] of parts) {
      const [px, pz] = A.at(u, v), [w, d] = A.sz(lu, lv);
      bld(px, pz, w, d, vh, vs, r, { roof: false, kibble: false, skin, glow: .2 });
      if (gabled && vs === ws) gableIn(A, u, v, lu + 1.6, lv + 1.6, vh, lv * .6, st, r, DARKWOOD);
      else prop('box', px, vh + .2, pz, w + 2.4, .35, d + 2.4, [.05, .04, .03]);
    }
    box('box', 0, v0 + hs / 2 + 2.5, hl * .8, 5, 0, .6, WOOD);
    gl(0, v0 + hs / 2 + .2, hl * .7, .2, 2.5, .2, dim(WARM, .8));
    const a = p3(A, -hl * .35, 3.2, v0 + hs / 2 + 5), c = p3(A, hl * .35, 3.2, v0 + hs / 2 + 5);
    stringLights(a, c, .5, 8, dim(WARM, 1.1));
    for (let k = 6 + Math.floor(r() * 6); k > 0; k--) {
      const u = (r() - .5) * (L - 4), v = (r() - .5) * (S - 4);
      if (Math.abs(u) < hl / 2 + 3 && Math.abs(v - v0) < hs / 2 + 6) continue;
      const [px, pz] = A.at(u, v);
      tree(px, .3, pz, 6 + r() * 7, r, pick(r, ['broad', 'palm', 'palm', 'fern']));
    }
    lamp(...A.at(0, S / 2 - 2), 3);
    dock(x, z, W, D, r);
  };

  // Levy campus: brick halls round a quad, vine patches, a white lab box, a glass reading pavilion and sometimes a student high-rise.

  const campusAt = (x, z, W, D, st, r, fv, tower) => {
    const A = axesOf(x, z, W, D, fv), { L, S } = A, box = boxIn(A), gl = glowIn(A);
    const bs = { ...st, base: dim(BRICK, .8 + .4 * r()), win: WARM, lit: .5 + .2 * r(), grime: 0 };
    const ls = { ...st, base: WHITE, win: [.78, .9, 1], lit: .55 };
    lawn(x, z, W, D);
    const t = Math.min(12, S * .24), side = Math.min(12, L * .22), hall = (u, v, lu, lv, h, s, lab) => {
      const [px, pz] = A.at(u, v), [w, d] = A.sz(lu, lv);
      bld(px, pz, w, d, h, s, r, { roof: false, skin: lab ? SKINS.curtain : SKINS.grid });
      if (lab) { roofKit(px, pz, w, d, h, r); return; }
      bld(px, pz, w + .6, d + .6, 3, { ...st, base: [.07, .07, .08] }, r, { y0: h, shape: 'pyr', lit: 0, roof: false });

      // Vine patches climb the lower facade on the quad side.

      for (let k = 1 + Math.floor(r() * 3); k > 0; k--) {
        const vh = h * (.3 + .5 * r()), along = (r() - .5) * (Math.max(lu, lv) - 6), vw = 3 + r() * 5;
        if (lu > lv) box('box', u + along, v + lv / 2 + .15, vw, .3, 0, vh, VINE);
        else box('box', u - Math.sign(u) * (lu / 2 + .15), v + along, .3, vw, 0, vh, VINE);
      }
    };
    hall(0, -S / 2 + t / 2 + 1, L * .84, t, 11 + r() * 7, bs);
    const lab = r() < .5 ? -1 : 1;
    for (const sd of [-1, 1]) hall(sd * (L / 2 - side / 2 - 1), 0, side, S * .56, sd === lab ? 14 + r() * 8 : 9 + r() * 6, sd === lab ? ls : bs, sd === lab);

    // Quad paths, lamps and trees.

    gl(0, t / 2, L - 2 * side - 6, 1.6, .25, .05, [.1, .07, .04]);
    gl(0, t / 2, 1.6, S - t - 8, .25, .05, [.1, .07, .04]);
    for (const [su, sv] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) lamp(...A.at(su * (L / 2 - side - 4), t / 2 + sv * (S * .28)), 3.5);
    for (let k = 4 + Math.floor(r() * 4); k > 0; k--) {
      const [px, pz] = A.at((r() - .5) * (L - 2 * side - 8), t / 2 + (r() - .5) * (S - t - 10));
      tree(px, .3, pz, 7 + r() * 6, r, 'broad');
    }

    // A lit glass reading pavilion under a white roof slab on the open side of the quad.

    if (L - 2 * side > 24) {
      const [px, pz] = A.at(-lab * (L / 2 - side - 9), S / 2 - 6), [w, d] = A.sz(10, 5);
      bld(px, pz, w, d, 3.6, { ...st, base: [.06, .07, .08], win: WARM, lit: 1, grime: 0 }, r, { roof: false, kibble: false, skin: SKINS.curtain, glow: .5 });
      prop('box', px, 3.8, pz, w + 2, .4, d + 2, dim(WHITE, 1.4));
      pool(px, pz, 7, [.1, .065, .03]);
    }
    if (tower) {
      const [px, pz] = A.at(lab * (L / 2 - side / 2 - 1), S / 2 - 8), th = st.h1 * (1 + .6 * r());
      bld(px, pz, 12, 12, th, { ...st, base: dim(CREAM, .9), win: WARM, lit: .4 }, r, { skin: SKINS.grid });
    }
  };

  // A tidy civic roof: one plant box and a lit edge.

  const roofKit = (x, z, w, d, y, r) => {
    prop('box', x + (r() - .5) * w * .3, y + 1.2, z + (r() - .5) * d * .3, Math.min(6, w * .4), 2.4, Math.min(6, d * .4), [.1, .1, .11]);
  };

  // Glass tower style: white glass, cool even windows, faint glow.

  const glassOf = (st, r, lit = .45) => ({ ...st, base: dim([.2, .22, .25], .85 + .3 * r()), win: [.78, .9, 1], lit, neon: .08 });

  // A reflecting pool with teal edge strips. The water stands just clear of the lawn top.

  const reflect = (A, u, v, lu, lv) => {
    boxIn(A)('box', u, v, lu, lv, .2, .1, WATER);
    for (const s of [-1, 1]) glowIn(A)(u, v + s * lv / 2, lu, .18, .22, .1, dim(TEAL, .35));
  };

  // ---------- small-lot builders: modern villa, terraced residence, sky residence, garden, brick hall ----------

  // Homes use white render, warm interior light and no grime.

  const homeOf = (st, r, lit = .8) => ({ ...st, base: dim(RENDER, .85 + .3 * r()), win: WARM, lit, grime: 0, neon: 0 });
  const homeBld = (A, u, v, lu, lv, y0, h, s, r, skin, gl = 0, shape = 'box') => {
    const [px, pz] = A.at(u, v), [w, d] = A.sz(lu, lv);
    bld(px, pz, w, d, h, s, r, { y0, roof: false, kibble: false, skin, glow: gl, shape });
  };

  // A planted terrace edge: a planter on the step, and warm balcony light under its lip.

  const terraceEdge = (A, u, v, lu, y) => {
    boxIn(A)('box', u, v - .7, lu, 1.4, y, .7, PLANT);
    glowIn(A)(u, v + .1, lu * .94, .15, y - .7, .25, dim(WARM, .6));
  };

  // Modern villa: a glass ground floor and upper floors that step back from the street and slide sideways.
  // The upper floors take white render, ivory plaster, dark cedar or stone. Each step carries a planter.
  // The top holds a roof garden, a timber pergola under string lights, or a glass penthouse under a floating roof.
  // The front garden has a lit pool and a tree.

  const modernVillaAt = (x, z, W, D, st, r, fv) => {
    const A = axesOf(x, z, W, D, fv), { L, S } = A, box = boxIn(A), gl = glowIn(A);
    const [wall, skin] = pick(r, [[RENDER, SKINS.bands], [RENDER, SKINS.bands], [IVORY, SKINS.plaster], [dim(DARKWOOD, 1.5), SKINS.plaster], [STONE, SKINS.stone]]);
    const vs = { ...homeOf(st, r), base: dim(wall, .85 + .3 * r()) }, gs = { ...vs, base: [.1, .11, .12], lit: .95 }, n = Math.min(L, S) > 22 ? 3 : 2, side = r() < .5 ? -1 : 1;
    lawn(x, z, W, D, 0, GARDEN);
    let lu = L * .72, lv = S * .5, u = side * L * .06, v = -S * .1, y = 0;
    for (let k = 0; k < n; k++) {
      homeBld(A, u, v, lu, lv, y, 3.5, k ? vs : gs, r, k ? skin : SKINS.curtain, k ? 0 : .3);
      y += 3.5;
      if (k === n - 1) break;
      terraceEdge(A, u, v + lv / 2, lu, y);
      const step = Math.max(1.6, lv * .3);
      lv -= step; v -= step / 2; lu *= .85; u -= side * L * .05;
    }
    const top = pick(r, ['garden', 'pergola', 'penthouse']);
    if (top === 'garden') {
      box('box', u, v, lu * .7, lv * .6, y, .35, PLANT);
      tree(...p3(A, u + lu * .2, y + .35, v), 2 + r() * 1.5, r, 'shrub');
    } else if (top === 'pergola') {
      box('box', u, v, lu * .8, lv * .7, y + 2.6, .25, WOOD);
      for (const su of [-1, 1]) box('cyl', u + su * lu * .38, v + lv * .32, .25, .25, y, 2.6, WOOD);
      stringLights(p3(A, u - lu * .38, y + 2.4, v + lv * .34), p3(A, u + lu * .38, y + 2.4, v + lv * .34), .3, 6, dim(WARM, 1.1));
    } else {
      homeBld(A, u - side * lu * .15, v, lu * .5, lv * .7, y, 3, gs, r, SKINS.curtain, .6);
      box('box', u - side * lu * .1, v, lu * .8, lv * .95, y + 3, .3, dim(wall, 1.1));
      gl(u - side * lu * .1, v + lv * .475, lu * .8, .1, y + 2.95, .1, dim(GOLD, .6));
    }
    const [sx, sz] = A.at(-side * L * .2, S * .32), [sw, sd] = A.sz(L * .38, Math.min(S * .16, 6));
    swim(sx, 0, sz, sw, sd);
    const [px, pz] = A.at(side * L * .33, S * .3);
    tree(px, .3, pz, 7 + r() * 3, r, pick(r, ['palm', 'palm', 'cypress', 'broad']));
    pool(px, pz, 3, [.09, .06, .03]);
    box('box', 0, S / 2 - .6, L - 2, 1, 0, 1, HEDGE);
    dock(x, z, W, D, r);
  };

  // Terraced residence: stacked two-floor steps that recede from the street, each front edge planted and lit.
  // The top step carries a roof garden with a pool and a palm.

  const terraceAt = (x, z, W, D, st, r, fv, n) => {
    const A = axesOf(x, z, W, D, fv), { L, S } = A, box = boxIn(A), ts = { ...homeOf(st, r, .72), base: dim(CREAM, 1 + .25 * r()) };
    lawn(x, z, W, D, 0, GARDEN);
    let lu = L * .86, lv = S * .8, v = -S * .06, y = 0;
    const step = Math.max(2.2, lv * .55 / n);
    for (let k = 0; k < n; k++) {
      homeBld(A, 0, v, lu, lv, y, 6.6, ts, r, SKINS.bands, k ? 0 : .25);
      y += 6.6;
      if (k === n - 1) break;
      terraceEdge(A, 0, v + lv / 2, lu, y);
      lv -= step; v -= step / 2; lu *= .95;
    }
    box('box', 0, v, lu * .8, lv * .7, y, .35, PLANT);
    const [px, pz] = A.at(-lu * .2, v), [pw, pd] = A.sz(lu * .3, lv * .3);
    swim(px, y + .35, pz, pw, pd);
    tree(...p3(A, lu * .3, y + .35, v), 4 + r() * 2, r, 'palm');
    box('box', 0, S / 2 - .6, L - 2, 1, 0, 1, HEDGE);
  };

  // Sky residence: a slim warm-glass tower with an open sky garden every 26-36 m and a lit lantern crown with halos.

  const skyresAt = (x, z, W, D, st, r, fv, b) => {
    const A = axesOf(x, z, W, D, fv), { L, S } = A, box = boxIn(A);
    const fw = Math.min(L * .74, 26), fd = Math.min(S * .64, 22), v0 = -S * .08;
    const h = Math.min(Math.max(fw, fd) * 11, Math.max(32, st.h1 * (.8 + .9 * r()) * Math.min(b, 1.5)));
    const gs = { ...st, base: dim([.09, .1, .12], .9 + .25 * r()), win: r() < .6 ? [.8, .58, .34] : [.78, .7, .56], lit: .42, grime: 0, neon: .05 }, bright = { ...gs, lit: .8 };
    lawn(x, z, W, D, 0, GARDEN);
    homeBld(A, 0, v0, fw + 2, fd + 2, 0, 6, bright, r, SKINS.curtain, .4);
    let y = 6;
    const band = 26 + 10 * r();
    while (true) {
      const seg = Math.min(band, h - y);
      homeBld(A, 0, v0, fw, fd, y, seg, gs, r, SKINS.curtain, .12);
      y += seg;
      if (y > h - 12) break;

      // Sky garden: an open floor with a lit core, a planted rim and a tree.

      homeBld(A, 0, v0, fw * .55, fd * .55, y, 3.4, bright, r, SKINS.curtain, .5);
      box('box', 0, v0, fw + 1.2, fd + 1.2, y, .5, PLANT);
      tree(...p3(A, fw * .3, y + .5, v0 + fd * .25), 3 + r() * 1.5, r, 'shrub');
      y += 3.4;
    }
    const cc = pick(r, [GOLD, GOLD, GOLD, TEAL]), [cx, cz] = A.at(0, v0), [cw, cd] = A.sz(fw * 1.2, fd * 1.2);
    homeBld(A, 0, v0, fw * .8, fd * .8, y, 6, bright, r, SKINS.curtain, .7);
    put(GLOWS.ring, cx, y + .3, cz, cw, 1, cd, 0, 0, dim(cc, .8));
    put(GLOWS.ring, cx, y + 6.2, cz, cw * .75, 1, cd * .75, 0, 0, dim(cc, .6));
    if (y > 50) { prop('cyl', cx, y + 13, cz, .3, 14, .3, [.2, .2, .22]); beacon(cx, y + 20.4, cz, r); }
    if (S > 14) { const [px, pz] = A.at(fw * .2, S / 2 - 3), [pw, pd] = A.sz(Math.min(L * .4, 12), 2.6); swim(px, 0, pz, pw, pd); }
    if (L > 12) for (const sd of [-1, 1]) { const [px, pz] = A.at(sd * (L / 2 - 1.5), S / 2 - 1.5); tree(px, .3, pz, 8 + r() * 3, r, 'palm'); }
  };

  // Garden: a lamp-lit promenade along the street, a cross path on deep plots, a fountain and tree groves.
  // keep = [u, v, hu, hv] marks a rectangle that stays free of trees.

  const gardenAt = (x, z, W, D, r, fv, keep) => {
    const A = axesOf(x, z, W, D, fv), { L, S } = A, box = boxIn(A), m = Math.min(L, S), cross = S > 26;
    lawn(x, z, W, D, 0, GARDEN);
    box('box', 0, 0, L, 2.4, .2, .08, PATH);
    if (cross) box('box', 0, 0, 2.4, S, .2, .08, PATH);
    const R = m >= 14 ? Math.min(m * .14, 6) : 0;
    if (R) {
      const [fx, fz] = A.at(0, 0);
      prop('cyl', fx, .45, fz, R * 2, .7, R * 2, dim(STONE, .8));
      put(GLOWS.sphere, fx, .85, fz, R * 1.75, .12, R * 1.75, 0, 0, dim(POOLW, .9));
      put(GLOWS.sphere, fx, 2.2, fz, .5, 3, .5, 0, 0, [.6, .9, 1]);
      pool(fx, fz, R * 2.2, [.03, .09, .11]);
      if (m >= 40) put(GLOWS.ring, fx, .9, fz, R * 2.8, 1, R * 2.8, 0, 0, dim(GOLD, .5));
    }

    // Lamps line the promenade, alternating sides every 16 m.

    for (let u = -L / 2 + 5, k = 0; u < L / 2 - 3; u += 16, k++) lamp(...A.at(u, k % 2 ? 2.4 : -2.4), 4);
    for (let k = Math.min(56, Math.max(2, Math.round(L * S / 45))); k > 0; k--) {
      const u = (r() - .5) * (L - 3), v = (r() - .5) * (S - 3);
      if (Math.abs(v) < 2.6 || (cross && Math.abs(u) < 2.6) || Math.hypot(u, v) < R + 3) continue;
      if (keep && Math.abs(u - keep[0]) < keep[2] && Math.abs(v - keep[1]) < keep[3]) continue;
      const [px, pz] = A.at(u, v);
      tree(px, .3, pz, 5 + r() * 5, r, pick(r, ['broad', 'broad', 'palm', 'cypress', 'shrub']));
    }
  };

  // Whether a world point lies inside polygon P, at least m > 0 metres from its edges. Each polygon's edges keep a
  // flat copy. An edge whose box lies farther than m off skips the distance.

  const EDGES = new WeakMap();
  const edgesOf = P => {
    let E = EDGES.get(P);
    if (!E) {
      E = [];
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][0] !== P[j][0] || P[i][1] !== P[j][1]) E.push(P[j][0], P[j][1], P[i][0], P[i][1]);
      EDGES.set(P, E = Float64Array.from(E));
    }
    return E;
  };
  const inside = (P, px, pz, m) => {
    const E = edgesOf(P), far = m + 1e-6;
    let c = false;
    for (let k = 0; k < E.length; k += 4) {
      const ax = E[k], az = E[k + 1], bx = E[k + 2], bz = E[k + 3], ex = bx - ax, ez = bz - az;
      if ((az > pz) !== (bz > pz) && px < ex * (pz - az) / ez + ax) c = !c;
      if (Math.min(ax, bx) - px > far || px - Math.max(ax, bx) > far || Math.min(az, bz) - pz > far || pz - Math.max(az, bz) > far) continue;
      const t = Math.max(0, Math.min(1, ((px - ax) * ex + (pz - az) * ez) / (ex * ex + ez * ez)));
      if (Math.hypot(px - ax - ex * t, pz - az - ez * t) < m) return false;
    }
    return c;
  };
  // Largest frame-aligned rectangle inside the frame's own polygon, m metres in from its edges, as [x, z, w, d].
  // Block frames are bounding boxes of irregular blocks, so builders get this rectangle to keep walls off streets.
  // The search tries centre offsets and aspect ratios, then grows each candidate by bisection.

  const fitRect = (x, z, W, D, m = 3) => {
    const P = H.frame()?.poly;
    if (!P) return [x, z, W, D];
    const ok = (cx, cz, w, d) => [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0], [-.5, -1], [.5, -1], [-.5, 1], [.5, 1], [-1, -.5], [-1, .5], [1, -.5], [1, .5]]
      .every(([a, b]) => inside(P, ...H.worldOf(cx + a * w / 2, cz + b * d / 2), m));
    if (ok(x, z, W, D)) return [x, z, W, D];
    let best = [x, z, 0, 0];
    for (const ou of [-.2, -.1, 0, .1, .2]) for (const ov of [-.2, -.1, 0, .1, .2]) for (const [aw, ad] of [[1, 1], [1, .75], [.75, 1], [1, .55], [.55, 1]]) {
      const cx = x + ou * W, cz = z + ov * D;
      let lo = 0, hi = 1;
      for (let i = 0; i < 7; i++) { const k = (lo + hi) / 2; if (ok(cx, cz, k * aw * W, k * ad * D)) lo = k; else hi = k; }
      if (lo * lo * aw * ad > best[2] * best[3] / (W * D)) best = [cx, cz, lo * aw * W, lo * ad * D];
    }
    return best;
  };

  // Trees on the polygon ground that the fitted rectangle leaves over, more where more ground is left.

  const fringe = (x, z, W, D, R, r) => {
    const P = H.frame()?.poly;
    if (!P) return;
    const want = Math.min(48, Math.max(14, Math.round((W * D - R[2] * R[3]) / 55)));
    for (let k = 0, n = 0; k < want * 3 && n < want; k++) {
      const px = x + (r() - .5) * W, pz = z + (r() - .5) * D;
      if (Math.abs(px - R[0]) < R[2] / 2 + 2 && Math.abs(pz - R[1]) < R[3] / 2 + 2) continue;
      if (!inside(P, ...H.worldOf(px, pz), 3)) continue;
      tree(px, .3, pz, 7 + r() * 6, r, pick(r, ['broad', 'broad', 'palm', 'cypress']));
      n++;
    }
  };

  // Trees scattered over a rectangle in (u, v), clear of the keep-out rectangles [u, v, hu, hv].

  const scatter = (A, n, u0, v0, lu, lv, keep, r, kinds, hmin = 6, hvar = 6) => {
    for (let k = n; k > 0; k--) {
      const u = u0 + (r() - .5) * lu, v = v0 + (r() - .5) * lv;
      if (keep.some(([ku, kv, hu, hv]) => Math.abs(u - ku) < hu && Math.abs(v - kv) < hv)) continue;
      tree(...p3(A, u, .3, v), hmin + r() * hvar, r, pick(r, kinds));
    }
  };

  // Estate: a private lawn behind a hedge or a low stone wall. One in four walls carries a gold-lit top.
  // The house takes one of five plans (bar with wings, L, courtyard, pavilions, stacked modern slabs), and its walls,
  // wall finish and roof colour vary.
  // The pool varies in shape and place. The grounds are open lawn, dense private woods, a formal forecourt or a canal.

  const estateAt = (x, z, W, D, st, r, fv) => {
    const A = axesOf(x, z, W, D, fv), { L, S } = A, box = boxIn(A), gl = glowIn(A);
    const hs = { ...st, base: dim(pick(r, [IVORY, IVORY, CREAM, WASH, OCHRE]), .9 + .2 * r()), win: WARM, lit: .65 + .25 * r(), grime: 0, neon: 0 };
    const wallSkin = pick(r, [SKINS.grid, SKINS.plaster, SKINS.plaster, SKINS.stone]), rc = pick(r, [ROOF, ROOF, TILE, SLATE]);
    const glass = { ...hs, base: [.1, .11, .12], lit: 1 };
    lawn(x, z, W, D, 0, ESTLAWN);

    // Boundary: a hedge, a stone wall, or a stone wall with a lit top. The gate gap faces the street.

    const wr = r(), stone = wr < .55, gate = 7, wc = stone ? dim(IVORY, .7) : HEDGE, wh = stone ? 1.6 : 2.4;
    for (const [u, v, lu, lv] of [[0, -S / 2 + .5, L, 1], [-L / 2 + .5, 0, 1, S], [L / 2 - .5, 0, 1, S],
      [-(L + gate) / 4, S / 2 - .5, (L - gate) / 2, 1], [(L + gate) / 4, S / 2 - .5, (L - gate) / 2, 1]]) {
      box('box', u, v, lu, lv, 0, wh, wc);
      if (wr < .25) gl(u, v, lu, lv, wh, .12, dim(GOLD, .3));
    }

    // House. Plans set footprints in (u, v); keep collects them so trees stay clear.

    const plan = pick(r, ['bar', 'bar', 'L', 'court', 'court', 'pav', 'modern']), keep = [];
    const part = (u, v, lu, lv, y0, ph, s, skin, g = .2) => { homeBld(A, u, v, lu, lv, y0, ph, s, r, skin, g); if (!y0) keep.push([u, v, lu / 2 + 3, lv / 2 + 3]); };
    const roofed = (u, v, lu, lv, ph) => { part(u, v, lu, lv, 0, ph, hs, wallSkin); hip(...A.at(u, v), ...A.sz(lu, lv), ph, st, r, rc); };
    const flat = (u, v, lu, lv, y0, ph, s = hs) => { part(u, v, lu, lv, y0, ph, s, s === glass ? SKINS.curtain : SKINS.bands, s === glass ? .4 : .15); box('box', u, v, lu * .8, lv * .8, y0 + ph, .35, PLANT); };
    const side = r() < .5 ? -1 : 1, deep = r() < .4;
    const Lm = Math.min(L * (.38 + .14 * r()), 40), Sm = Math.min(S * .24, 15), h = 9 + 4 * r();
    const vH = deep ? -S / 2 + Math.max(9, S * .2) + Sm / 2 : -S * .05 + (r() - .5) * S * .1, uH = (r() - .5) * (L - Lm) * .5;
    let hf = vH + Sm / 2, poolAt = null;
    if (plan === 'bar') {
      roofed(uH, vH, Lm, Sm, h);
      const wl = Math.min(L * .13, 10);
      for (const sd of [-1, 1]) roofed(uH + sd * (Lm / 2 + wl / 2), vH + Sm * .3, wl, Sm * 1.5, h - 3.5);
      box('box', uH, hf + 1.5, Lm * .35, 3, 0, 5, dim(IVORY, 1.1));
      gl(uH, hf + 3.1, Lm * .3, .15, .4, 4, dim(WARM, .8));
    } else if (plan === 'L') {
      roofed(uH, vH, Lm, Sm, h);
      const wv = Math.min(S * .4, 26), wl = Math.min(12, Sm * .8);
      roofed(uH + side * (Lm / 2 - wl / 2), vH + Sm / 2 + wv / 2, wl, wv, h - 2);
      poolAt = [uH - side * Lm * .1, vH + Sm / 2 + wv * .5, Math.min(Lm * .45, 18), Math.min(wv * .35, 8)];
      hf += wv;
    } else if (plan === 'court') {
      const cl = Math.min(Lm * 1.05, L * .55), cs = Math.min(S * .45, cl * .9), t = Math.min(9, cs * .28);
      const cv = vH + (cs - Sm) / 2 - (deep ? 0 : cs * .2);
      for (const [u, v, lu, lv] of [[0, -cs / 2 + t / 2, cl, t], [0, cs / 2 - t / 2, cl, t], [-cl / 2 + t / 2, 0, t, cs - 2 * t], [cl / 2 - t / 2, 0, t, cs - 2 * t]])
        roofed(uH + u, cv + v, lu, lv, v > 0 ? h - 3 : h);
      poolAt = [uH, cv, cl - 2 * t - 5, Math.min(cs - 2 * t - 5, 6)];
      keep.push([uH, cv, cl / 2 + 3, cs / 2 + 3]);
      hf = cv + cs / 2;
    } else if (plan === 'pav') {
      const n = 3, pw = Math.min(L * .2, 14), ps = Math.min(S * .2, 12);
      for (let k = 0; k < n; k++) {
        const u = uH + (k - 1) * (pw + 5), v = vH + (k % 2 ? ps * .5 : 0);
        flat(u, v, pw, ps, 0, 4.2, glass);
        box('box', u, v, pw + 3, ps + 3, 4.2, .4, dim(IVORY, .9));
      }
      gl(uH, vH + ps * .25, (pw + 5) * 2, 1.4, 1, 2.4, dim(WARM, .6));
      hf = vH + ps;
    } else {
      flat(uH, vH, Lm, Sm, 0, 4, glass);
      part(uH - side * Lm * .08, vH - 1, Lm * 1.15, Sm * .9, 4, 4, hs, SKINS.bands);
      flat(uH + side * Lm * .14, vH - 2, Lm * .55, Sm * .6, 8, 3.5);
      gl(uH - side * Lm * .08, vH - 1 + Sm * .45, Lm * 1.1, .15, 7.8, .2, dim(WARM, .7));
    }

    // Pool: a court pool, or a long lap pool, a wide rectangle, an L, or a round pool, behind, beside or in front.

    if (!poolAt) {
      const where = pick(r, ['back', 'back', 'side', 'front']);
      const pl = Math.min(L * (.2 + .2 * r()), 24), pd = Math.min(4 + r() * 5, S * .12);
      poolAt = where === 'back' && deep ? [uH + (r() - .5) * Lm * .4, -S / 2 + (vH - Sm / 2 + S / 2) / 2, pl, Math.min(pd, vH - Sm / 2 + S / 2 - 4)]
        : where === 'side' ? [side * (L / 2 - pl / 2 - 4) || 0, vH, Math.min(pl, Math.max(4, L / 2 - Lm / 2 - 6)), pd * 1.4]
        : [uH + side * Lm * .2, Math.min(hf + 8, S / 2 - 8), pl, pd];
    }
    const [pu, pv, pl, pd] = poolAt;
    if (pl > 3 && pd > 2) {
      const shape = r();
      keep.push([pu, pv, pl / 2 + 3, pd / 2 + 3]);
      box('box', pu, pv, pl + 3, pd + 3, 0, .3, GRAVEL);
      if (shape < .2) {
        const [sx, sz] = A.at(pu, pv), rr = Math.min(pl, pd * 1.8);
        put(GLOWS.sphere, sx, .35, sz, rr, .1, rr, 0, 0, POOLW);
        pool(sx, sz, rr * .7, [.02, .09, .11]);
      } else {
        const [sx, sz] = A.at(pu, pv), [sw, sd] = A.sz(pl, pd);
        swim(sx, .3, sz, sw, sd);
        if (shape > .75) { const [qx, qz] = A.at(pu + pl / 2 - pd / 2, pv + pd), [qw, qd] = A.sz(pd, pd); swim(qx, .3, qz, qw, qd); }
      }
    }

    // Grounds.

    const fl = S / 2 - hf - 3, fc = hf + 3 + fl / 2, ground = pick(r, ['lawn', 'woods', 'woods', 'formal', 'canal']);
    const drive = () => {
      box('box', 0, (hf + S / 2) / 2, 3.6, Math.max(1, S / 2 - hf), 0, .26, GRAVEL);
      keep.push([0, (hf + S / 2) / 2, 3, (S / 2 - hf) / 2]);
      for (const sd of [-1, 1]) lamp(...A.at(sd * 3, S / 2 - 3), 3);
    };
    if (ground === 'canal' && fl > 14) {
      const cl = fl * .8;
      for (const sd of [-1, 1]) box('box', sd * 4, fc, 2.4, fl + 2, 0, .26, GRAVEL);
      const [cx, cz] = A.at(0, fc), [cw, cd] = A.sz(3.6, cl);
      prop('box', cx, .2, cz, cw + 1.2, .3, cd + 1.2, dim(IVORY, .7));
      swim(cx, .3, cz, cw, cd);
      for (const sd of [-1, 1]) for (let v = fc - cl / 2 + 3; v < fc + cl / 2; v += 8) tree(...p3(A, sd * 7.5, .3, v), 7 + r() * 3, r, 'cypress');
      for (const sd of [-1, 1]) lamp(...A.at(sd * 5.8, S / 2 - 3), 3);
      scatter(A, 4, 0, -S * .25, L - 6, S * .45, keep, r, ['broad', 'palm']);
    } else if (ground === 'formal' && fl > 14) {
      drive();
      const pw = Math.min((L - 14) / 2 - 3, 18);
      for (const sd of [-1, 1]) {
        const cu = sd * (5 + pw / 2);
        box('box', cu, fc, pw, fl * .8, 0, .24, GRAVEL);
        for (const sv of [-1, 1]) box('box', cu, fc + sv * fl * .2, pw - 3, fl * .3, 0, .9, HEDGE);
        for (const sv of [-1, 1]) tree(...p3(A, cu + sd * pw / 2, .3, fc + sv * fl * .4), 7 + r() * 2, r, 'cypress');
      }
      const R = Math.min(4.5, fl * .2), [fx, fz] = A.at(0, fc);
      prop('cyl', fx, .45, fz, R * 2, .7, R * 2, dim(IVORY, .9));
      put(GLOWS.sphere, fx, .85, fz, R * 1.75, .12, R * 1.75, 0, 0, dim(POOLW, .9));
      if (r() < .3) put(GLOWS.ring, fx, .9, fz, (R + 3) * 2, 1, (R + 3) * 2, 0, 0, dim(GOLD, .3));
      scatter(A, 4, 0, -S * .25, L - 6, S * .45, keep, r, ['broad', 'palm']);
    } else if (ground === 'woods') {
      drive();
      scatter(A, Math.min(26, Math.round(L * S / 110)), 0, 0, L - 4, S - 4, keep, r, ['broad', 'broad', 'broad', 'cypress'], 8, 7);
    } else {
      drive();
      scatter(A, 4 + Math.floor(r() * 3), 0, 0, L - 8, S - 8, keep, r, ['broad', 'palm', 'palm']);
    }
    dock(x, z, W, D, r);
  };

  // Luxury apartments: six to fourteen floors of cream render, warm balcony strips every second floor on the outer faces,
  // green roofs, and one of three plans (a court ring, a stepped bar falling to the street, or a comb of parallel bars).

  const apartmentsAt = (x, z, W, D, st, r, fv, plan) => {
    const A = axesOf(x, z, W, D, fv), { L, S } = A, box = boxIn(A), gl = glowIn(A);
    const as = { ...st, base: dim(r() < .5 ? IVORY : RENDER, .9 + .2 * r()), win: WARM, lit: .55 + .2 * r(), grime: 0, neon: 0 };
    const floors = 6 + Math.floor(r() * 9), H0 = floors * 3.3, t = Math.min(15, Math.max(9, S * .26));
    lawn(x, z, W, D, 0, ESTLAWN);
    plan ??= pick(r, ['court', 'court', 'stepped', 'comb']);

    // A wing: the block, balcony strips on its outward face (n = [nu, nv]), a planted roof.

    const wing = (u, v, lu, lv, h, n, y0 = 0) => {
      homeBld(A, u, v, lu, lv, y0, h, as, r, SKINS.bands, .15);
      const along = n[0] ? lv : lu;
      for (let y = y0 + 6.6; y < y0 + h - 1; y += 6.6)
        gl(u + n[0] * (lu / 2 + .3), v + n[1] * (lv / 2 + .3), n[0] ? .3 : along * .9, n[0] ? along * .9 : .3, y - .2, .3, dim(WARM, .5));
      box('box', u, v, lu * .85, lv * .8, y0 + h, .4, PLANT);
    };
    if (plan === 'court') {
      const cl = L * .86, cs = S * .8, v0 = -S * .04;
      wing(0, v0 - cs / 2 + t / 2, cl, t, H0, [0, -1]);
      wing(0, v0 + cs / 2 - t / 2, cl, t, H0 * .6, [0, 1]);
      for (const sd of [-1, 1]) wing(sd * (cl / 2 - t / 2), v0, t, cs - 2 * t, H0 * .8, [sd, 0]);
      const [gx, gz] = A.at(0, v0), [gw, gd] = A.sz(cl - 2 * t - 4, cs - 2 * t - 4);
      swim(gx, .3, gz, gw * .4, Math.min(gd * .3, 6));
      scatter(A, 5, 0, v0, cl - 2 * t - 6, cs - 2 * t - 6, [[0, v0, gw * .2 + 2, 5]], r, ['broad', 'palm']);
    } else if (plan === 'stepped') {
      const n = 3, lu = L * .82;
      let y = 0, lv = S * .62, v = -S * .1;
      for (let k = 0; k < n; k++) {
        const sh = H0 / n * (k ? 1 : 1.2);
        wing(0, v, lu, lv, sh, [0, 1], y);
        y += sh;
        if (k < n - 1) terraceEdge(A, 0, v + lv / 2, lu, y);
        const step = lv * .28;
        lv -= step; v -= step / 2;
      }
      scatter(A, 4, 0, S * .38, L - 6, S * .16, [[0, S * .38, 3, 6]], r, ['palm', 'broad']);
    } else {
      const n = L > 70 ? 3 : 2, gap = (L - n * t) / (n + 1);
      for (let k = 0; k < n; k++) {
        const u = -L / 2 + gap + t / 2 + k * (t + gap);
        wing(u, -S * .05, t, S * .75, H0 * (k % 2 ? .75 : 1), [k % 2 ? 1 : -1, 0]);
      }
      for (let k = 0; k < n - 1; k++) scatter(A, 3, -L / 2 + gap + t + gap / 2 + k * (t + gap), 0, gap - 4, S * .7, [], r, ['broad', 'palm']);
    }
    for (const sd of [-1, 1]) lamp(...A.at(sd * (L / 2 - 3), S / 2 - 2), 3.5);
  };

  // Icon tower: a rare modernist high-rise, 90-220 m, on a lawn with a reflecting pool.
  // Each of the four forms has its own light: gold floor plates (twist), teal undersides (cantilever),
  // rose overhangs (stack), teal edges and a gold bridge (sail).

  const iconAt = (x, z, W, D, st, r, fv, form) => {
    const A = axesOf(x, z, W, D, fv), { L, S } = A, box = boxIn(A);
    const H0 = 90 + 130 * r(), cool = { ...st, base: dim([.12, .14, .17], .9 + .2 * r()), win: [.78, .9, 1], lit: .5, grime: 0, neon: 0 };
    const warm = { ...cool, base: dim(IVORY, .7), win: [.8, .58, .34], lit: .5 };
    const [cx, cz] = A.at(0, -S * .1);
    lawn(x, z, W, D, 0, ESTLAWN);
    reflect(A, 0, S * .32, L * .5, Math.min(8, S * .14));
    for (const sd of [-1, 1]) lamp(...A.at(sd * L * .3, S / 2 - 3));
    const top = (y, rgb, k = 1) => { put(GLOWS.ring, cx, y, cz, 22 * k, 1, 22 * k, 0, 0, rgb); prop('cyl', cx, y + 8, cz, .3, 16, .3, [.2, .2, .22]); beacon(cx, y + 16.4, cz, r); };
    const solid = { roof: false, kibble: false };
    if (form === 'twist') {

      // Twist: eighteen rotated slabs round a dark core, a gold light plate in every floor gap.

      const n = 18, sh = H0 / n, sw = Math.min(L * .55, 34), sd = Math.min(S * .32, 15), turn = (r() < .5 ? -1 : 1) * (1.4 + .5 * r()) / n;
      bld(cx, cz, sd * .7, sd * .7, H0, { ...cool, base: [.04, .04, .05], lit: .15 }, r, { ...solid, shape: 'oct', skin: SKINS.sparse });
      for (let k = 0; k < n; k++) {
        bld(cx, cz, sw, sd, sh - 1.8, warm, r, { ...solid, y0: k * sh + .9, ry: k * turn, skin: SKINS.curtain, glow: .4 });
        glow(cx, k * sh + .45, cz, sw + 1, .35, sd + 1, dim(GOLD, .55), k * turn);
      }
      top(H0, dim(GOLD, .9), 1.1);
    } else if (form === 'cantilever') {

      // Cantilever: a slim dark core with four big boxes thrown out in different directions, lit teal underneath, roof gardens on top.

      const cw = Math.min(L * .18, 11);
      bld(cx, cz, cw, cw, H0, { ...cool, base: [.05, .055, .06], lit: .2 }, r, { ...solid, skin: SKINS.sparse });
      for (let k = 0; k < 4; k++) {
        const y = H0 * (.22 + .2 * k), bw = 32 + 10 * r(), bd = 15 + 4 * r(), bh = 11 + 5 * r(), a = k * 1.9 + r() * .6;
        const ox = Math.cos(a) * bw * .38, oz = -Math.sin(a) * bw * .38;
        bld(cx + ox, cz + oz, bw, bd, bh, cool, r, { ...solid, y0: y, ry: a, skin: SKINS.curtain, glow: .3 });
        glow(cx + ox, y - .2, cz + oz, bw - 1, .3, bd - 1, dim(TEAL, 1.1), a);
        prop('box', cx + ox, y + bh + .2, cz + oz, bw + .4, .4, bd + .4, [.05, .055, .06], a);
        prop('box', cx + ox, y + bh + .55, cz + oz, bw * .8, .4, bd * .7, PLANT, a);
      }
      top(H0, dim(TEAL, .8), .6);
    } else if (form === 'stack') {

      // Stack: six volumes of different sizes, each shoved off the one below, rose light under each overhang, green tops.

      let y = 0, ox = 0, oz = 0;
      const n = 6, sh = H0 / n;
      for (let k = 0; k < n; k++) {
        const bw = 16 + 18 * r(), bd = 14 + 12 * r();
        if (k) { ox = Math.max(-L * .25, Math.min(L * .25, ox + (r() < .5 ? -1 : 1) * (6 + 8 * r()))); oz = Math.max(-S * .2, Math.min(S * .2, oz + (r() - .5) * 16)); }
        bld(cx + ox, cz + oz, bw, bd, sh - .6, k % 2 ? warm : cool, r, { ...solid, y0: y, skin: k % 2 ? SKINS.bands : SKINS.curtain, glow: .25 });
        if (k) glow(cx + ox, y - .1, cz + oz, bw - 1, .3, bd - 1, dim(ROSE, .8));
        prop('box', cx + ox, y + sh - .4, cz + oz, bw * .8, .4, bd * .8, PLANT);
        y += sh;
      }
      glow(cx + ox, y + .6, cz + oz, 6, 1, 6, dim(ROSE, .9));
    } else {

      // Sail: two dark-glass blades that taper and curve toward each other, teal leading edges, a gold sky bridge.

      const n = 10, sh = H0 / n, gap = Math.min(L * .16, 10), bl = Math.min(L * .26, 20), bd = Math.min(S * .18, 9);
      const glassD = { ...cool, base: [.06, .07, .09], lit: .35 };
      for (const sd of [-1, 1]) {
        const hh = H0 * (sd > 0 ? 1 : .8);
        for (let k = 0; k * sh < hh; k++) {
          const t = k / n, lu = bl * (1 - .6 * t), off = gap / 2 + lu / 2 + 14 * (1 - t) * t;
          bld(cx + sd * off, cz, lu, bd, Math.min(sh, hh - k * sh), glassD, r, { ...solid, y0: k * sh, skin: SKINS.curtain, glow: .4 });
        }
        beam([cx + sd * (gap / 2 + bl), .5, cz + bd / 2 + .2], [cx + sd * (gap / 2 + bl * .2 + 3), hh, cz + bd / 2 + .2], .45, dim(TEAL, 1), 'glow');
      }
      const by = H0 * .62, bw = gap + 2 * 14 * .62 * .38 + bl * .6;
      bld(cx, cz, bw, bd * .8, 6, warm, r, { ...solid, y0: by, skin: SKINS.curtain, glow: .9 });
      glow(cx, by - .25, cz, bw, .3, bd * .7, dim(GOLD, 1.2));
      top(H0 + 2, dim([.9, 1.1, 1.3], .7), .5);
    }
  };

  // Levy brick hall for a small lot: one gabled hall, a vine patch, a tree and a lamp.

  const hallAt = (x, z, W, D, st, r, fv) => {
    const A = axesOf(x, z, W, D, fv), { L, S } = A, bs = { ...st, base: dim(BRICK, .85 + .4 * r()), win: WARM, lit: .55 + .2 * r(), grime: 0 };
    const lu = L * .8, lv = S * .6, v = -S * .08, h = 9 + 6 * r(), [px, pz] = A.at(0, v), [w, d] = A.sz(lu, lv);
    lawn(x, z, W, D, 0, GARDEN);
    homeBld(A, 0, v, lu, lv, 0, h, bs, r, SKINS.grid, .15);
    bld(px, pz, w + .6, d + .6, 3, { ...st, base: [.07, .07, .08] }, r, { y0: h, shape: 'pyr', lit: 0, roof: false });
    boxIn(A)('box', (r() - .5) * lu * .5, v + lv / 2 + .15, 3 + r() * 4, .3, 0, h * (.4 + .4 * r()), VINE);
    const [tx, tz] = A.at(L * .35 * (r() < .5 ? -1 : 1), S * .36);
    tree(tx, .3, tz, 6 + r() * 4, r, 'broad');
    lamp(...A.at(0, S / 2 - 1.5), 3.5);
  };

  // ---------- house builders: colonial townhouse, streamline villa, glass pavilion, concrete villa, hillside cascade, tower house ----------

  // Spanish Colonial townhouse: two plaster floors under a terracotta hip or gable roof, an arcade along the front
  // with a timber balcony on top, a mirador tower with its own roof, and a walled front court with a fountain and bougainvillea.

  const colonialAt = (x, z, W, D, st, r, fv) => {
    const A = axesOf(x, z, W, D, fv), { L, S } = A, box = boxIn(A), gl = glowIn(A);
    const cs = { ...homeOf(st, r, .7), base: dim(pick(r, [CREAM, IVORY, OCHRE, BLUSH, WASH]), .9 + .2 * r()) };
    const lu = Math.min(L * .8, 30), lv = Math.min(S * .4, 14), v0 = -S * .15, h = 7.6, fr = v0 + lv / 2, side = r() < .5 ? -1 : 1;
    lawn(x, z, W, D, 0, GARDEN);
    homeBld(A, 0, v0, lu, lv, 0, h, cs, r, SKINS.plaster, .15);
    const gabled = r() < .45;
    if (gabled) gableIn(A, 0, v0, lu + 1, lv + 1.2, h, lv * .42, st, r);
    else hip(...A.at(0, v0), ...A.sz(lu, lv), h, st, r);

    // Arcade: columns under a gallery slab, a lit back wall and soffit, a timber balcony rail on the slab.

    const n = Math.max(3, Math.round(lu / 3.2));
    for (let k = 0; k <= n; k++) { const [cx, cz] = A.at(-lu / 2 + .5 + k * (lu - 1) / n, fr + 2.6); prop('cyl', cx, 1.8, cz, .5, 3.6, .5, cs.base); }
    box('box', 0, fr + 1.5, lu, 3.1, 3.6, .4, dim(cs.base, 1.3));
    gl(0, fr + .12, lu * .92, .2, .6, 2.6, dim(WARM, .55));
    gl(0, fr + 1.5, lu * .9, 2.6, 3.48, .1, dim(WARM, .25));
    box('box', 0, fr + 2.95, lu, .15, 4, 1, DARKWOOD);

    // Mirador tower over one end, taller than any ridge.

    const tw = Math.min(5.5, lu * .26), tu = side * (lu / 2 - tw / 2), th = h + 3 + lv * .45;
    homeBld(A, tu, v0 - .5, tw, tw, 0, th, cs, r, SKINS.plaster, .2);
    hip(...A.at(tu, v0 - .5), tw, tw, th, st, r);
    for (const s of [-1, 1]) gl(tu + s * tw * .2, v0 - .5 + tw / 2 + .1, .8, .2, th - 2.6, 1.6, dim(WARM, .8));

    // Front court: a white wall with a lamp-lit gate, bougainvillea on the wall, a fountain and palms.

    const gate = 3.4, ww = (L - gate) / 2 - .5, cv = (fr + 3.1 + S / 2) / 2;
    for (const sd of [-1, 1]) {
      box('box', sd * (gate / 2 + ww / 2), S / 2 - .5, ww, .5, 0, 1.6, dim(cs.base, .85));
      box('box', sd * (gate / 2 + ww * (.3 + .4 * r())), S / 2 - .5, ww * .4, .9, 1.4, .6, BLOOM);
      lamp(...A.at(sd * (gate / 2 + .3), S / 2 - .5), 2.6);
    }
    if (S / 2 - fr - 3.1 > 3.5) {
      const [fx, fz] = A.at(0, cv);
      prop('cyl', fx, .35, fz, 2.4, .5, 2.4, dim(STONE, .9));
      put(GLOWS.sphere, fx, .65, fz, 2, .1, 2, 0, 0, dim(POOLW, .9));
      put(GLOWS.sphere, fx, 1.2, fz, .3, 1.4, .3, 0, 0, [.6, .9, 1]);
    }
    if (L > 13) for (const sd of [-1, 1]) tree(...p3(A, sd * (L / 2 - 2), .3, cv), 7 + r() * 3, r, 'palm');

    // A pool behind on deep lots.

    const back = v0 - lv / 2 + S / 2;
    if (back > 6) { const [sx, sz] = A.at(-side * lu * .15, -S / 2 + back / 2), [sw, sd] = A.sz(lu * .5, back - 3); swim(sx, 0, sz, sw, sd); }
    dock(x, z, W, D, r);
  };

  // Streamline Moderne villa: pastel decks with round ends, ribbon windows, speed lines in one accent colour, a round
  // glass stair tower with a lit crown ring, and a kidney pool on a terrazzo deck.

  const decoAt = (x, z, W, D, st, r, fv) => {
    const A = axesOf(x, z, W, D, fv), { L, S } = A, box = boxIn(A), gl = glowIn(A);
    const ds = { ...homeOf(st, r, .75), base: dim(pick(r, [WASH, MINT, BLUSH, IVORY]), .9 + .15 * r()) }, ac = pick(r, [TEAL, TEAL, ROSE, GOLD]);
    const side = r() < .5 ? -1 : 1, lv = Math.min(S * .38, 12, L * .3), lu = Math.min(L * .72, 30) - lv, v0 = -S * .12, u0 = -side * lv / 4;

    // A deck: a box with a half-round end, a speed line round both, an eyebrow slab on top.

    const deck = (u, v, l, d, y, h) => {
      homeBld(A, u, v, l, d, y, h, ds, r, SKINS.bands, .2);
      const [cx, cz] = A.at(u + side * l / 2, v);
      bld(cx, cz, d, d, h, ds, r, { y0: y, shape: 'cyl', roof: false, kibble: false, skin: SKINS.bands, glow: .2 });
      put(GLOWS.ring, cx, y + h * .5, cz, d + .3, 1, d + .3, 0, 0, dim(ac, .9));
      gl(u, v + d / 2 + .05, l, .1, y + h * .5 - .06, .12, dim(ac, .9));
      put(GLOWS.ring, cx, y + h + .2, cz, d + .5, 1, d + .5, 0, 0, dim(WARM, .35));
      box('box', u, v, l, d + .8, y + h, .25, dim(ds.base, 1.15));
    };
    lawn(x, z, W, D, 0, GARDEN);
    deck(u0, v0, lu, lv, 0, 3.6);
    const l2 = lu * .62, d2 = lv * .74, u2 = u0 - side * lu * .12, v2 = v0 - lv * .12;
    deck(u2, v2, l2, d2, 3.85, 3.2);

    // Glass stair tower at the flat end, a lit ring and a mast on top.

    const td = Math.min(4, lv * .4), [tx, tz] = A.at(u0 - side * lu / 2, v0 - lv * .1), th = 10 + 2 * r();
    bld(tx, tz, td, td, th, { ...ds, base: [.08, .09, .1], lit: 1 }, r, { shape: 'cyl', roof: false, kibble: false, skin: SKINS.curtain, glow: .6 });
    put(GLOWS.ring, tx, th + .1, tz, td + .4, 1, td + .4, 0, 0, dim(ac, 1.1));
    prop('cyl', tx, th + 2.5, tz, .12, 5, .12, [.25, .25, .27]);
    glow(tx, th + 5.1, tz, .3, .3, .3, dim(ac, 1.2));

    // Kidney pool: two overlapping ovals on a terrazzo deck in the front garden, palms beside.

    const fd = S / 2 - (v0 + lv / 2), pv = v0 + lv / 2 + fd * .5, pl = Math.min(L * .32, 11), pd = Math.min(fd * .45, 5);
    if (pd > 1.8) {
      box('box', side * L * .1, pv, pl + 3.5, pd + 2.6, 0, .28, dim(IVORY, .95));
      for (const [ou, ov, k] of [[0, 0, 1], [side * pl * .38, pd * .22, .65]]) {
        const [px, pz] = A.at(side * L * .1 + ou, pv + ov), [pw, pdd] = A.sz(pl * k, pd * k);
        put(GLOWS.sphere, px, .33, pz, pw, .1, pdd, 0, 0, POOLW);
      }
      pool(...A.at(side * L * .1, pv), pl * .7, [.02, .09, .11]);
    }
    for (const sd of [-1, 1]) if (L > 12) tree(...p3(A, sd * (L / 2 - 1.8), .3, pv + sd * 1.5), 7 + r() * 4, r, 'palm');
    for (const sd of [-1, 1]) box('box', sd * (L / 4 + 1), S / 2 - .6, L / 2 - 3, 1, 0, 1, HEDGE);
    for (const sd of [-1, 1]) { const [lx, lz] = A.at(sd * 2, S / 2 - .6); prop('cyl', lx, 1, lz, .3, 2, .3, dim(ds.base, .9)); put(GLOWS.sphere, lx, 2.2, lz, .6, .6, .6, 0, 0, dim(WARM, 1.1)); }
    dock(x, z, W, D, r);
  };

  // Glass pavilion: a glowing glass room between two thin white slabs on steel posts. The floor floats over the lawn,
  // and its far end cantilevers over a reflecting pool. A travertine terrace with a floating step, one great tree.

  const pavilionAt = (x, z, W, D, st, r, fv) => {
    const A = axesOf(x, z, W, D, fv), { L, S } = A, box = boxIn(A), gl = glowIn(A);
    const ps = { ...st, base: [.06, .07, .08], win: WARM, lit: 1, grime: 0, neon: 0 }, slab = dim(WHITE, 1.9);
    const side = r() < .5 ? -1 : 1, lu = Math.min(L * .7, 30), lv = Math.min(S * .36, 12), v0 = -S * .1, fl = 1.3, gh = 3.4;
    lawn(x, z, W, D, 0, GARDEN);
    reflect(A, side * lu * .3, v0, lu * .48, lv + 3);
    box('box', 0, v0, lu, lv, fl - .3, .3, slab);
    homeBld(A, -side * lu * .06, v0, lu * .72, lv - 2, fl, gh, ps, r, SKINS.curtain, .7);
    box('box', 0, v0, lu + 1.2, lv + 1.2, fl + gh, .32, slab);
    gl(0, v0, lu * .9, lv * .8, fl - .36, .05, dim(WARM, .22));
    gl(side * lu * .3, v0, lu * .44, lv + 2.6, .3, .02, dim(POOLW, .14));
    gl(0, v0 + lv / 2 + .62, lu + 1.2, .08, fl + gh - .05, .1, dim(WARM, .5));
    pool(...A.at(side * lu * .3, v0), lu * .35, [.12, .08, .04]);

    // Steel posts carry only the near end, so the far end hangs free over the water.

    for (const sv of [-1, 1]) for (let k = 0; k < 3; k++) box('cyl', -side * (lu / 2 - .5 - k * lu * .27), v0 + sv * (lv / 2 - .3), .22, .22, 0, fl + gh, slab);

    // Terrace, step and path to the street.

    const tv = v0 + lv / 2 + 2;
    box('box', -side * lu * .12, tv, lu * .55, 4, 0, .5, dim(IVORY, .95));
    box('box', -side * lu * .12, v0 + lv / 2 + .4, 3, .8, .5, .4, dim(IVORY, .95));
    box('box', -side * lu * .12, (tv + 2 + S / 2) / 2, 1.8, Math.max(.5, S / 2 - tv - 2), 0, .26, PATH);
    for (let k = 0, v = tv + 3; v < S / 2 - 1 && k < 3; v += 3, k++) for (const sd of [-1, 1]) gl(-side * lu * .12 + sd * 1.4, v, .25, .25, 0, .6, dim(WARM, .9));

    // One great tree, a second glass cube on wide lots, a few trees behind.

    tree(...p3(A, -side * (L / 2 - 3), .3, v0 - lv / 2 - 1), 11 + r() * 4, r, 'broad');
    const guest = L > 24 && v0 - lv / 2 + S / 2 > 9;
    if (guest) {
      homeBld(A, side * (L / 2 - 4.5), -S / 2 + 4, 6, 5, 0, 3.2, ps, r, SKINS.curtain, .6);
      box('box', side * (L / 2 - 4.5), -S / 2 + 4, 7.4, 6.4, 3.2, .3, slab);
    }
    scatter(A, 4, 0, -S / 2 + 3, L - 4, 4, guest ? [[side * (L / 2 - 4.5), -S / 2 + 4, 5, 5]] : [], r, ['broad', 'cypress']);
    box('box', 0, S / 2 - .5, L - 1, .4, 0, .6, dim(IVORY, .8));
    dock(x, z, W, D, r);
  };

  // Brutalist concrete villa: a heavy board-marked upper box thrown forward over a set-back glass ground floor, a deep
  // roof slab, a slit window, blade walls into the garden, a chimney stack, and a long lap pool beside a row of cypresses.

  const brutalAt = (x, z, W, D, st, r, fv) => {
    const A = axesOf(x, z, W, D, fv), { L, S } = A, box = boxIn(A), gl = glowIn(A);
    const cs = { ...st, base: dim(CONC, .9 + .25 * r()), win: WARM, lit: .55, grime: .05, neon: 0 }, gs = { ...cs, base: [.06, .06, .065], lit: .95 };
    const side = r() < .5 ? -1 : 1, lu = Math.min(L * .74, 32), lv = Math.min(S * .34, 12), v0 = -S * .16, uf = v0 + 1.2 + lv / 2;
    lawn(x, z, W, D, 0, GARDEN);
    homeBld(A, side * lu * .14, v0 - 1, lu * .62, lv - 2, 0, 3.2, gs, r, SKINS.curtain, .55);
    homeBld(A, -side * lu * .32, v0 - .5, lu * .34, lv - 1, 0, 3.2, cs, r, SKINS.stone);
    homeBld(A, 0, v0 + 1.2, lu, lv, 3.2, 4.4, cs, r, pick(r, [SKINS.stone, SKINS.fins, SKINS.sparse]), .1);
    box('box', 0, v0 + 1.4, lu + 2, lv + 2, 7.6, .7, dim(cs.base, .8));
    gl(0, uf - 1.6, lu * .9, 2.8, 3.1, .08, dim(WARM, .35));
    gl(0, uf + .06, lu * .7, .12, 5, .7, dim(WARM, .7));
    box('box', -side * (lu / 2 - 1.4), v0 - lv / 2 + 2, 2, 2, 0, 10.5 + 2 * r(), dim(cs.base, .9));

    // Blade walls run from the house into the garden.

    const fd = S / 2 - uf, bl = Math.min(3.5, fd - 1);
    for (const bu of [side * (lu / 2 - .3), -side * lu * .1]) box('box', bu, uf + bl / 2, .6, bl, 0, 2.8, dim(cs.base, .95));

    // Lap pool on a concrete deck past the blades, cypresses up one side with uplights, a low wall with a slot gate.

    if (fd - bl > 4.5) {
      const pl = Math.min(L * .6, 24), pv = uf + bl + 2.4, pu = side * (L / 2 - pl / 2 - 2.5);
      box('box', pu, pv, pl + 2, 4.2, 0, .3, dim(cs.base, 1.05));
      const [sx, sz] = A.at(pu, pv), [sw, sd] = A.sz(pl, 2.2);
      swim(sx, .3, sz, sw, sd);
    }
    for (let k = 0, n = Math.max(2, Math.round(S / 7)); k < n; k++) {
      const [tx, tz] = A.at(-side * (L / 2 - 1.5), -S / 2 + 3 + k * (S - 6) / Math.max(1, n - 1));
      tree(tx, .3, tz, 8 + r() * 3, r, 'cypress');
      pool(tx, tz, 2.4, [.1, .07, .04]);
    }
    for (const sd of [-1, 1]) box('box', sd * (L / 4 + .8), S / 2 - .6, L / 2 - 2.6, .8, 0, 1.3, dim(cs.base, .9));
    lamp(...A.at(-side * 2.2, S / 2 - 1.4), 3);
    dock(x, z, W, D, r);
  };

  // Mediterranean hillside cascade: whitewashed cubes climb stone terraces away from the street. Each roof is a terrace
  // under a tile pergola or planters. A pool on a middle step, a stair up one side, cypresses, string lights on top.

  const cascadeAt = (x, z, W, D, st, r, fv) => {
    const A = axesOf(x, z, W, D, fv), { L, S } = A, box = boxIn(A), gl = glowIn(A);
    const ws = { ...homeOf(st, r, .7), base: dim(WASH, 1.1 + .15 * r()) }, ss = { ...st, base: dim(STONE, .75 + .25 * r()), lit: 0, grime: 0 };
    const n = Math.min(L, S) < 16 ? 3 : 4, step = (S - 3) / n, rise = 2.2, side = r() < .5 ? -1 : 1, pk = n > 3 ? 2 : 1;
    lawn(x, z, W, D, 0, GARDEN);
    const stairU = side * (L / 2 - 1.3);
    let last = null;
    for (let k = 0; k < n; k++) {
      const vf = S / 2 - 1.5 - k * step, y = k * rise, vb = -S / 2 + .5;

      // Stone podium from this terrace's front edge to the back of the lot, its edge planted and lit.

      if (k) {
        homeBld(A, -side * .6, (vf + vb) / 2, L - 2.6, vf - vb, 0, y, ss, r, SKINS.stone);
        gl(-side * .6, vf + .05, L - 3, .1, y - .5, .2, dim(WARM, .45));
        box('box', -side * L * (.1 + .25 * r()), vf - .5, L * .25, .8, y, .5, BLOOM);
      }

      // A white cube at the back of the terrace, shifted sideways. The top cube takes two floors.

      const cl = L * (.38 + .2 * r()), cd = step * .62, cu = (r() - .5) * (L - cl - 4), cv = vf - step + cd / 2 + (k ? 0 : .3), ch = k === n - 1 ? 6.2 : 3.2;
      homeBld(A, cu, cv, cl, cd, y, ch, ws, r, SKINS.plaster, .15);
      if (k === n - 1) last = [cu, cv, cl, cd, y + ch];
      else if (r() < .55) {
        box('box', cu + cl * .2, cv, cl * .5, cd * .9, y + ch + 2.3, .18, TILE);
        box('cyl', cu + cl * .42, cv + cd * .4, .2, .2, y + ch, 2.3, DARKWOOD);
        gl(cu + cl * .2, cv, cl * .4, cd * .7, y + ch + 2.12, .06, dim(WARM, .3));
      } else box('box', cu, cv, cl * .7, cd * .6, y + ch, .35, PLANT);

      // Pool on the terrace in front of a middle cube.

      if (k === pk) {
        const pl = Math.min(L - 6, 14), pv = vf - step * .22;
        const [sx, sz] = A.at(-side * 1, pv), [sw, sd] = A.sz(pl, Math.max(1.4, step * .3));
        swim(sx, y + .1, sz, sw, sd);
        gl(-side, vf + .1, pl, .12, y - .08, .14, dim(POOLW, .8));
      }
      tree(...p3(A, -side * (L / 2 - 2), y + .3, vf - step * .6), 6 + r() * 3, r, 'cypress');
    }

    // Stair up the open side with a lit rail, and string lights over the top terrace.

    const topY = (n - 1) * rise, topV = S / 2 - 1.5 - (n - 1) * step;
    beam(p3(A, stairU, .2, S / 2 - 1), p3(A, stairU, topY, topV), 1.6, dim(STONE, .9));
    beam(p3(A, stairU - side * .8, 1.1, S / 2 - 1), p3(A, stairU - side * .8, topY + .9, topV), .1, dim(WARM, .35), 'glow');
    if (last) {
      const [cu, cv, cl, cd, ty] = last;
      box('box', cu, cv, cl + .4, cd + .4, ty, .6, dim(WASH, 1.05));
      stringLights(p3(A, cu - cl * .45, ty + 2.6, cv + cd * .4), p3(A, cu + cl * .45, ty + 2.6, cv - cd * .4), .4, 7, dim(WARM, 1.1));
      tree(...p3(A, cu + cl * .35, ty + .6, cv), 3 + r() * 1.5, r, 'shrub');
    }
    lamp(...A.at(stairU - side * 2, S / 2 - 1.2), 2.8);
    dock(x, z, W, D, r);
  };

  // Tower house: a slim stone, ochre or brick tower of five to seven floors beside a low wing, a cornice every two floors,
  // a lit stair slot, and on top a roof terrace under a pergola or a glass belvedere, behind a gold-lit parapet.

  const towerAt = (x, z, W, D, st, r, fv) => {
    const A = axesOf(x, z, W, D, fv), { L, S } = A, box = boxIn(A), gl = glowIn(A);
    const [mat, skin] = pick(r, [[STONE, SKINS.stone], [OCHRE, SKINS.plaster], [CREAM, SKINS.plaster], [BRICK, SKINS.grid]]);
    const ts = { ...homeOf(st, r, .7), base: dim(mat, .9 + .2 * r()) }, side = r() < .5 ? -1 : 1;
    const tw = Math.min(L * .4, 10), td = Math.min(S * .42, 10), th = (5 + Math.floor(r() * 3)) * 3.3, tu = side * (L / 2 - tw / 2 - 1.2), tv = -S * .14;
    lawn(x, z, W, D, 0, GARDEN);
    homeBld(A, tu, tv, tw, td, 0, th, ts, r, skin, .15);
    for (let y = 6.6; y < th - 2; y += 6.6) box('box', tu, tv, tw + .5, td + .5, y - .15, .3, dim(ts.base, .8));
    box('box', tu, tv, tw + 1, td + 1, th, .5, dim(ts.base, .8));
    gl(tu, tv + td / 2 + .05, .9, .1, 2, th - 4, dim(WARM, .7));
    for (const s of [-1, 1]) {
      gl(tu, tv + s * (td / 2 + .45), tw + .9, .1, th + .5, .08, dim(GOLD, .7));
      gl(tu + s * (tw / 2 + .45), tv, .1, td + .9, th + .5, .08, dim(GOLD, .7));
    }

    // Roof terrace: a pergola with string lights and potted trees, or a glass belvedere.

    const ty = th + .5;
    if (r() < .55) {
      for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box('cyl', tu + a * (tw / 2 - .6), tv + c * (td / 2 - .6), .2, .2, ty, 2.6, DARKWOOD);
      for (let k = 0; k < 4; k++) box('box', tu, tv + (k - 1.5) * td * .26, tw - .6, .4, ty + 2.6, .2, WOOD);
      stringLights(p3(A, tu - tw * .4, ty + 2, tv - td * .4), p3(A, tu + tw * .4, ty + 2, tv + td * .4), .3, 6, dim(WARM, 1.1));
      for (const s of [-1, 1]) tree(...p3(A, tu + s * tw * .28, ty, tv - s * td * .25), 2.4 + r(), r, 'shrub');
    } else {
      homeBld(A, tu - side * tw * .15, tv - td * .15, tw * .5, td * .5, ty, 2.8, { ...ts, base: [.08, .09, .1], lit: 1 }, r, SKINS.curtain, .55);
      box('box', tu - side * tw * .15, tv - td * .15, tw * .62, td * .62, ty + 2.8, .25, dim(ts.base, .8));
      tree(...p3(A, tu + side * tw * .25, ty, tv + td * .25), 2.6 + r(), r, 'shrub');
    }

    // Low wing with a roof garden, a pool before it, palms and a lit gate.

    const wl = L - tw - 4, wv = tv - td * .15, wd = Math.min(S * .28, 8), wu = -side * (L / 2 - wl / 2 - 1), wh = r() < .7 ? 3.6 : 6.6;
    if (wl > 4) {
      homeBld(A, wu, wv, wl, wd, 0, wh, { ...ts, base: dim(CREAM, .95) }, r, SKINS.plaster, .2);
      box('box', wu, wv, wl * .8, wd * .7, wh, .35, PLANT);
      tree(...p3(A, wu, wh + .35, wv), 2 + r(), r, 'shrub');
      const pv = wv + wd / 2 + 1 + Math.min(4, (S / 2 - wv - wd / 2 - 3) / 2);
      if (S / 2 - wv - wd / 2 > 5) { const [sx, sz] = A.at(wu, pv), [sw, sd] = A.sz(wl * .75, Math.min(4, (S / 2 - wv - wd / 2 - 3) * .6)); swim(sx, 0, sz, sw, sd); }
    }
    tree(...p3(A, -side * (L / 2 - 1.5), .3, S / 2 - 2), 7 + r() * 3, r, pick(r, ['palm', 'cypress']));
    box('box', 0, S / 2 - .6, L - 1, 1, 0, 1, HEDGE);
    lamp(...A.at(tu, S / 2 - 1.5), 3);
    dock(x, z, W, D, r);
  };

  // ---------- luxury mid-rises: stacked boxes, twist, ribbon, sliced prism, sky garden, infinity pool ----------

  // Mid-rise base: a garden lot behind a hedge with a lit gate, palms on wide lots, and a tower footprint fw × fd at v0.
  // Dark glass with warm rooms, white render, five to ten floors of 3.4 m, and one accent colour for edge lines.

  const luxeBase = (x, z, W, D, st, r, fv) => {
    const A = axesOf(x, z, W, D, fv), { L, S } = A, box = boxIn(A);
    lawn(x, z, W, D, 0, GARDEN);
    for (const sd of [-1, 1]) {
      box('box', sd * (L / 4 + 1.2), S / 2 - .6, L / 2 - 3.4, 1, 0, 1, HEDGE);
      const [lx, lz] = A.at(sd * 2.2, S / 2 - .6);
      prop('cyl', lx, 1, lz, .3, 2, .3, dim(IVORY, .8));
      put(GLOWS.sphere, lx, 2.2, lz, .6, .6, .6, 0, 0, dim(WARM, 1.1));
      if (L > 15) tree(...p3(A, sd * (L / 2 - 1.8), .3, S / 2 - 2.4), 7 + r() * 3, r, 'palm');
    }
    return { A, L, S, box, gl: glowIn(A), fw: Math.min(L * .7, 24), fd: Math.min(S * .52, 18), v0: -S * .1, n: 5 + Math.floor(r() * 6), FH: 3.4,
      gs: { ...st, base: dim([.05, .06, .075], .9 + .3 * r()), win: WARM, lit: .62, grime: 0, neon: 0 },
      ws: { ...homeOf(st, r, .75), base: dim(pick(r, [WHITE, IVORY, RENDER]), 1.1 + .2 * r()) },
      ac: pick(r, [GOLD, GOLD, TEAL, ROSE]) };
  };
  const SOLID = { roof: false, kibble: false };

  // Thin glow lines round a rectangle at height y.

  const rim = (gl, u, v, lu, lv, y, rgb) => {
    for (const s of [-1, 1]) { gl(u, v + s * lv / 2, lu + .2, .14, y, .12, rgb); gl(u + s * lu / 2, v, .14, lv + .2, y, .12, rgb); }
  };

  // Stacked boxes: two-floor volumes that turn ninety degrees and slide off the one below. Each overhang glows
  // in the accent colour underneath. A roof terrace under string lights tops the stack.

  const stackAt = (x, z, W, D, st, r, fv) => {
    const { A, L, S, box, gl, fw, fd, v0, n, FH, gs, ws, ac } = luxeBase(x, z, W, D, st, r, fv);
    let y = 0, u = 0, v = v0, lu = fw, lv = fd;
    for (let k = 0, m = Math.ceil(n / 2); k < m; k++) {
      const turn = k % 2, h = FH * 2;
      lu = Math.min(turn ? fd * 1.2 : fw, L - 2); lv = Math.min(turn ? fw * .6 : fd * .75, S * .6);
      const cu = Math.max(0, (L - lu) / 2 - 1), v1 = -S / 2 + 1 + lv / 2, v2 = Math.max(v1, S * .22 - lv / 2);
      if (k) { u = Math.max(-cu, Math.min(cu, u + (r() < .5 ? -1 : 1) * (2 + fw * .2 * r()))); v = Math.max(v1, Math.min(v2, v + (r() - .5) * 4)); }
      homeBld(A, u, v, lu, lv, y, h - .3, turn ? ws : gs, r, turn ? SKINS.bands : SKINS.curtain, .3);
      if (k) gl(u, v, lu - .4, lv - .4, y - .14, .12, dim(ac, .8));
      box('box', u, v, lu + .3, lv + .3, y + h - .3, .3, dim(WHITE, 1.3));
      y += h;
    }
    box('box', u, v, lu * .7, lv * .6, y, .35, PLANT);
    rim(gl, u, v, lu + .3, lv + .3, y - .05, dim(ac, .6));
    for (const s of [-1, 1]) box('cyl', u + s * lu * .4, v - s * lv * .3, .15, .15, y, 2.6, DARKWOOD);
    stringLights(p3(A, u - lu * .4, y + 2.5, v + lv * .3), p3(A, u + lu * .4, y + 2.5, v - lv * .3), .3, 6, dim(WARM, 1.1));
    tree(...p3(A, u + lu * .25, y + .35, v + lv * .1), 2 + r(), r, 'shrub');
  };

  // Twisted tower: floor plates turn a little more each floor round a dark core. Each white slab has a gold line
  // under its edge. A glass penthouse under a floating roof and an accent ring crown the twist.

  const twistAt = (x, z, W, D, st, r, fv) => {
    const { A, L, S, fw, fd, v0, n, FH, gs, ac } = luxeBase(x, z, W, D, st, r, fv);
    const e = Math.min(L / 2, S * .4) - 1, lu = Math.min(e * 1.7, fw), lv = Math.min(e * 1.05, fd), turn = (r() < .5 ? -1 : 1) * (.8 + .5 * r()) / n;
    const [cx, cz] = A.at(0, v0), slab = dim(WHITE, 1.5);
    bld(cx, cz, lv * .45, lv * .45, n * FH + 3, { ...gs, base: [.03, .03, .035], lit: .2 }, r, { ...SOLID, shape: 'oct', skin: SKINS.sparse });
    for (let k = 0; k <= n; k++) {
      const a = A.ry + k * turn, y = k * FH;
      prop('box', cx, y + .2, cz, lu + 1.2, .4, lv + 1.2, slab, a);
      if (k) glow(cx, y - .03, cz, lu + 1.1, .1, lv + 1.1, dim(GOLD, .6), a);
      if (k < n) bld(cx, cz, lu, lv, FH - .4, gs, r, { ...SOLID, y0: y + .4, ry: a, skin: SKINS.curtain, glow: .35 });
    }
    const a = A.ry + n * turn, y = n * FH + .4;
    bld(cx, cz, lu * .55, lv * .7, 3, { ...gs, lit: 1 }, r, { ...SOLID, y0: y, ry: a, skin: SKINS.curtain, glow: .6 });
    prop('box', cx, y + 3.2, cz, lu * .75, .3, lv * .9, slab, a);
    put(GLOWS.ring, cx, y + .1, cz, lu * 1.15, 1, lv * 1.4, a, 0, dim(ac, .7));
  };

  // Ribbon tower: oval glass floors between white curved slabs. The stack sways sideways, swells and pinches,
  // and every slab carries a soft accent ring. An oval roof garden with a glass lantern on top.

  const ribbonAt = (x, z, W, D, st, r, fv) => {
    const { A, L, S, fw, fd, v0, n, FH, gs, ws, ac } = luxeBase(x, z, W, D, st, r, fv);
    const lu = Math.min(fw, L - 6), lv = Math.min(fd, S * .5), amp = Math.max(0, Math.min(3, (L - lu * 1.12 - 1.6) / 2 - .5)), ph = r() * 6.3;
    const oval = { ...SOLID, shape: r() < .35 ? 'oct' : 'cyl' }, every = pick(r, [1, 1, 2, 3]);
    const at = k => { const t = k / n, sc = 1 + .12 * Math.sin(ph + t * 4.4); return [...A.at(amp * Math.sin(ph + t * 3.1), v0), ...A.sz(lu * sc, lv * sc)]; };
    for (let k = 0; k <= n; k++) {
      const [px, pz, w, d] = at(k), y = k * FH;
      bld(px, pz, w + 1.6, d + 1.6, .5, { ...ws, lit: 0 }, r, { ...oval, y0: y, skin: SKINS.plaster });
      if (k % every === 0 || k === n) put(GLOWS.ring, px, y + .02, pz, w + 1.7, 1, d + 1.7, 0, 0, dim(ac, .55));
      if (k < n) bld(px, pz, w, d, FH - .5, gs, r, { ...oval, y0: y + .5, skin: SKINS.curtain, glow: .35 });
    }
    const [px, pz, w, d] = at(n), y = n * FH + .5;
    bld(px, pz, w * .85, d * .85, .3, { ...st, base: PLANT, lit: 0 }, r, { ...oval, y0: y });
    bld(px, pz, w * .4, d * .4, 2.8, { ...gs, lit: 1 }, r, { ...oval, y0: y, skin: SKINS.curtain, glow: .7 });
    put(GLOWS.ring, px, y + 3, pz, w * .45, 1, d * .45, 0, 0, dim(WARM, .8));
  };

  // Sliced prism: two dark glass halves split by a lit crack. Each half cuts down toward its outer side in steps,
  // an accent line on every step edge, like a crystal sheared across the top. A reflecting pool lies in front.

  const prismAt = (x, z, W, D, st, r, fv) => {
    const { A, S, gl, fw, fd, v0, n, FH, gs, ac } = luxeBase(x, z, W, D, st, r, fv);
    const gap = 1, half = (fw - gap) / 2, cut = Math.max(2, Math.floor(n * (.35 + .2 * r()))), hs = { ...gs, base: dim(gs.base, 1.4) };
    for (const sd of [-1, 1]) {
      const m = sd > 0 ? n : Math.max(cut + 1, n - 2), s = sd > 0 ? gs : hs;
      homeBld(A, sd * (gap + half) / 2, v0, half, fd, 0, cut * FH, s, r, SKINS.curtain, .3);
      gl(sd * (gap / 2 + half), v0, .14, fd + .1, cut * FH - .06, .12, dim(ac, .7));
      for (let k = cut; k < m; k++) {
        const l = half * (1 - .75 * (k - cut + 1) / (m - cut + 1));
        homeBld(A, sd * (gap + l) / 2, v0, l, fd, k * FH, FH, s, r, SKINS.curtain, .3);
        gl(sd * (gap / 2 + l), v0, .14, fd + .1, (k + 1) * FH - .06, .12, dim(ac, .7));
      }
    }
    gl(0, v0, gap * .6, fd * .9, .5, n * FH - 1, dim(ac, 1.1));
    const fv0 = v0 + fd / 2, room = S / 2 - fv0 - 2;
    if (room > 4) reflect(A, 0, fv0 + room / 2, fw * .8, Math.min(4, room * .45));
  };

  // Sky garden tower: white slabs carry deep planted balconies that swap corners each floor, with shrubs and small
  // trees on them and warm light under every lip. A roof garden with a tree and a glass lantern on top.

  const skygardenAt = (x, z, W, D, st, r, fv) => {
    const { A, box, gl, fw, fd, v0, n, FH, gs, ac } = luxeBase(x, z, W, D, st, r, fv);
    const cu = fw * .72, cv = fd * .72, slab = dim(WHITE, 1.4);
    for (let k = 0; k < n; k++) {
      const y = k * FH, sd = k % 2 ? 1 : -1;
      box('box', 0, v0, fw, fd, y, .4, slab);
      if (k) gl(0, v0, fw - .3, fd - .3, y - .1, .1, dim(WARM, .7));
      homeBld(A, sd * (fw - cu) / 2, v0 + sd * (fd - cv) / 2, cu, cv, y + .4, FH - .4, gs, r, SKINS.curtain, .35);
      for (const s of [-1, 1]) {
        box('box', 0, v0 + s * (fd / 2 - .35), fw, .7, y + .4, .7, PLANT);
        box('box', s * (fw / 2 - .35), v0, .7, fd - 1.4, y + .4, .7, PLANT);
      }
      tree(...p3(A, -sd * fw * .33, y + .4, v0 - sd * fd * .3), k % 2 ? 3 + r() * 1.5 : 1.8 + r(), r, k % 2 ? 'broad' : 'shrub');
    }
    const y = n * FH;
    box('box', 0, v0, fw, fd, y, .4, slab);
    box('box', 0, v0, fw * .85, fd * .85, y + .4, .3, PLANT);
    rim(gl, 0, v0, fw, fd, y + .35, dim(ac, .5));
    tree(...p3(A, fw * .2, y + .7, v0), 4 + r() * 2, r, 'broad');
    homeBld(A, -fw * .2, v0, fw * .3, fd * .4, y + .7, 2.8, { ...gs, lit: 1 }, r, SKINS.curtain, .7);
  };

  // Infinity penthouse: a white bar with ribbon balconies, warm light under each. The roof deck juts toward the street,
  // its pool runs to the open edge and spills a teal glow down the face. A glass penthouse sits under a floating roof.

  const infinityAt = (x, z, W, D, st, r, fv) => {
    const { A, S, box, gl, fw, fd, v0, n, FH, gs, ws } = luxeBase(x, z, W, D, st, r, fv);
    const lu = fw, lv = fd * .8, H0 = n * FH, ov = Math.min(4, S * .12), dv = v0 + ov / 2, dl = lv + ov, slab = dim(WHITE, 1.5);
    homeBld(A, 0, v0, lu, lv, 0, H0, ws, r, SKINS.bands, .2);
    for (let k = 1; k < n; k++) {
      box('box', 0, v0 + lv / 2 + .6, lu + .4, 1.2, k * FH, .25, slab);
      gl(0, v0 + lv / 2 + 1.1, lu, .1, k * FH - .1, .1, dim(WARM, .6));
    }
    box('box', 0, dv, lu + 1, dl, H0, .6, slab);
    gl(0, dv, lu + .8, dl - .2, H0 - .1, .1, dim(TEAL, .4));
    const pl = lu * .8, pd = Math.min(3.2, dl * .35), [sx, sz] = A.at(0, dv + dl / 2 - pd / 2 - .3), [sw, sd] = A.sz(pl, pd);
    swim(sx, H0 + .6, sz, sw, sd);
    gl(0, dv + dl / 2 + .06, pl, .1, H0 - .5, 1.1, dim(POOLW, 1.2));
    homeBld(A, -lu * .15, dv - dl * .2, lu * .5, dl * .45, H0 + .6, 3, { ...gs, lit: 1 }, r, SKINS.curtain, .6);
    box('box', -lu * .05, dv - dl * .15, lu * .8, dl * .6, H0 + 3.8, .3, slab);
    gl(-lu * .05, dv - dl * .15 + dl * .3, lu * .8, .1, H0 + 3.72, .1, dim(GOLD, .7));
    tree(...p3(A, lu * .38, H0 + .6, dv - dl * .3), 2 + r(), r, 'shrub');
  };

  // ---------- luxury arcologies: hanging gardens, linked towers, vertical village ----------
  // Self-contained towers for the rich, 100-240 m. Each stands on a garden lot behind a lit gate, breaks its height
  // with lit sky lobbies under accent lines, and ends in a lit crown or a hopper pad, so it reads from 2 km at night.

  const arcBase = (x, z, W, D, st, r, fv, b) => {
    const A = axesOf(x, z, W, D, fv), { L, S } = A, box = boxIn(A);
    lawn(x, z, W, D, 0, ESTLAWN);
    for (const sd of [-1, 1]) {
      box('box', sd * (L / 4 + 2), S / 2 - .6, Math.max(1, L / 2 - 4), 1, 0, 1, HEDGE);
      lamp(...A.at(sd * 3, S / 2 - 1.2), 3.5);
      if (L > 15) tree(...p3(A, sd * (L / 2 - 1.8), .3, S / 2 - 2.6), 8 + r() * 3, r, 'palm');
    }
    const gs = { ...st, base: dim(pick(r, [[.05, .06, .075], [.07, .075, .08], [.04, .055, .06]]), .9 + .3 * r()), win: r() < .7 ? WARM : [.8, .74, .62], lit: .42, grime: 0, neon: 0 };
    return { A, L, S, box, gl: glowIn(A), gs, bright: { ...gs, lit: 1 },
      ws: { ...homeOf(st, r, .7), base: dim(pick(r, [WHITE, IVORY, RENDER, BLUSH, MINT]), 1.05 + .25 * r()) },
      ac: pick(r, [GOLD, GOLD, TEAL, TEAL, ROSE, COLD]), slab: dim(WHITE, 1.5),
      h: Math.min(240, Math.max(100, st.h1 * (1.7 + 1.2 * r()) * Math.min(b, 1.5))) };
  };

  // A lit pool in the forecourt between the tower front at v and the gate.

  const forecourt = (A, v, lu, r) => {
    const room = A.S / 2 - 1.5 - v;
    if (room < 6) return;
    const [px, pz] = A.at((r() - .5) * lu * .2, v + room / 2), [pw, pd] = A.sz(Math.min(lu * .7, 22), Math.min(room * .45, 6));
    swim(px, 0, pz, pw, pd);
  };

  // Hanging gardens: a slab of three-floor tiers. Every two or three tiers the street face, or both ends, steps back,
  // and each step is a planted terrace with trees and warm light under its lip. A lit sky lobby breaks the slab every
  // five or six tiers. The top holds a hopper pad, a glass lantern under a floating roof, or a mast.

  const hangingAt = (x, z, W, D, st, r, fv, b = 1) => {
    const { A, L, S, box, gl, gs, bright, ws, ac, slab, h } = arcBase(x, z, W, D, st, r, fv, b);
    const fw = Math.min(L - 4, 34), fd = Math.min(S * .66, 30), vb = -S / 2 + 2, T = 10.8;
    const n = Math.max(6, Math.round(Math.min(h, Math.max(fw, fd) * 9) / T)), g = 2 + Math.floor(r() * 2), nG = Math.ceil(n / g);
    const ends = fw > 18 && r() < .4, p = .5 + .9 * r(), keep = .24 + .14 * r(), every = 5 + Math.floor(r() * 2);
    const white = r() < .45, body = white ? ws : gs, skin = white ? SKINS.bands : SKINS.curtain, warm = dim(WARM, 1.1);
    const tier = k => {
      const q = 1 - (1 - keep) * (Math.floor(k / g) / (nG - 1)) ** p;
      return ends ? [fw * q, fd] : [fw, fd * q];
    };
    const kinds = ['broad', 'broad', 'shrub', 'palm'];
    let y = 0;
    for (let k = 0; k < n; k++) {
      const [lu, lv] = tier(k), v = vb + lv / 2;
      if (k && k % every === 0) {
        homeBld(A, 0, v, lu * .72, lv * .72, y, 4.6, bright, r, SKINS.curtain, .55);
        box('box', 0, v, lu, lv, y, .5, PLANT);
        rim(gl, 0, v, lu + .5, lv + .5, y - .25, dim(ac, 1.5));
        tree(...p3(A, lu * .3, y + .5, v + lv * .28), 3 + r() * 2, r, 'broad');
        y += 4.6;
      }
      homeBld(A, 0, v, lu, lv, y, T - .4, body, r, skin, .12);
      box('box', 0, v, lu + .3, lv + .3, y + T - .4, .4, slab);
      y += T;
      if (k === n - 1) break;
      const [nu, nv] = tier(k + 1);
      if (nu === lu && nv === lv) continue;

      // Terrace on the step: a planter set back from the lip, warm light under the lip, trees on a deep step.

      if (ends) for (const sd of [-1, 1]) {
        const e = sd * (lu / 2 + .15), dep = (lu - nu) / 2, c = Math.max(1, Math.floor(lv / 9));
        box('box', e - sd * .9, v, 1.4, lv, y, .7, PLANT);
        gl(e + sd * .1, v, .15, lv * .96, y - .75, .25, warm);
        if (dep > 2.4) for (let t = 0; t < c; t++) tree(...p3(A, e - sd * dep / 2, y, v + ((t + .5) / c - .5) * lv * .8), 3.5 + r() * 3, r, pick(r, kinds));
      } else {
        const e = vb + lv + .15, dep = lv - nv, c = Math.max(1, Math.floor(lu / 9));
        box('box', 0, e - .9, lu, 1.4, y, .7, PLANT);
        gl(0, e + .1, lu * .96, .15, y - .75, .25, warm);
        if (dep > 2.4) for (let t = 0; t < c; t++) tree(...p3(A, ((t + .5) / c - .5) * lu * .8, y, e - dep / 2), 3.5 + r() * 3, r, pick(r, kinds));
      }
    }

    // Accent lines up the back corners, the face that never steps.

    if (!ends) for (const sd of [-1, 1]) gl(sd * (fw / 2 + .3), vb - .3, .14, .14, 2, y - 2, dim(ac, .6));

    // Crown on the top tier.

    const [lu, lv] = tier(n - 1), v = vb + lv / 2, [cx, cz] = A.at(0, v), crown = pick(r, ['pad', 'lantern', 'lantern', 'mast']);
    if (crown === 'pad' && Math.min(lu, lv) >= 12) {
      helipad(cx, cz, Math.min(lu, lv) * .75, y, r);
      rim(gl, 0, v, lu + .5, lv + .5, y - .25, dim(ac, 1.1));
    } else {
      box('box', 0, v, lu * .92, lv * .92, y, .4, PLANT);
      homeBld(A, 0, v, lu * .55, lv * .6, y, 6, bright, r, SKINS.curtain, .9);
      box('box', 0, v, lu * .8, lv * .85, y + 6.3, .4, slab);
      rim(gl, 0, v, lu * .8 + .2, lv * .85 + .2, y + 6.1, dim(ac, 1.6));
      for (const sd of [-1, 1]) tree(...p3(A, sd * lu * .36, y + .4, v), 2.5 + r() * 1.5, r, 'shrub');
      if (crown === 'mast') { prop('cyl', cx, y + 18, cz, .35, 24, .35, [.2, .2, .22]); beacon(cx, y + 30.4, cz, r); }
    }
    forecourt(A, vb + fd, fw, r);
  };

  // Linked towers: two or three slim towers on a shared podium with a planted roof, joined by glazed skybridges.
  // The top bridge may be a pool that glows teal from below. Each tower rises in segments split by lit sky lobbies
  // with a halo line. The tallest holds a hopper pad or a mast, the others glass lanterns. Narrow lots stand the
  // towers one behind the other.

  const twinAt = (x, z, W, D, st, r, fv, b = 1) => {
    const { A, L, S, box, gl, gs, bright, ws, ac, slab, h } = arcBase(x, z, W, D, st, r, fv, b);
    const along = L >= S * .9, M = along ? L - 4 : S - 8, N = along ? S - 8 : L - 4;
    const c = M >= 44 && r() < .5 ? 3 : 2, gap = 5 + 3 * r(), tw = Math.min((M - gap * (c - 1)) / c, 18), td = Math.min(N * .6, 18);
    if (tw < 7 || td < 7) { hangingAt(x, z, W, D, st, r, fv, b); return; }
    const P = (a, q) => along ? [a, -S * .08 + q] : [q, -S * .06 + a], Z = (la, lq) => along ? [la, lq] : [lq, la];
    const shape = pick(r, ['box', 'box', 'oct', 'cyl']), white = r() < .4, body = white ? ws : gs, skin = white ? pick(r, [SKINS.bands, SKINS.fins]) : SKINS.curtain;
    const seg = 30 + 10 * r(), H1 = Math.min(h, Math.max(tw, td) * 13), sh = () => H1 * (.74 + .1 * r());
    const hs = c === 3 ? [sh(), H1, sh()] : r() < .5 ? [H1, sh()] : [sh(), H1];
    const halo = (a, y, w, d, rgb) => {
      if (shape === 'box') { rim(gl, ...P(a, 0), ...Z(w, d), y, rgb); return; }
      const [px, pz] = A.at(...P(a, 0)), [sw, sdd] = A.sz(...Z(w, d));
      put(GLOWS.ring, px, y, pz, sw, 1, sdd, 0, 0, rgb);
    };
    const span = c * tw + gap * (c - 1), at = i => (i - (c - 1) / 2) * (tw + gap);

    // Podium: a lit lobby floor, a planted roof with trees between and beside the towers, an accent canopy line.

    const [pu, pv] = P(0, 0), [pl, pd] = Z(Math.min(M, span + 6), Math.min(N, td + 6));
    homeBld(A, pu, pv, pl, pd, 0, 8, { ...bright, lit: .85 }, r, SKINS.curtain, .4);
    box('box', pu, pv, pl - .6, pd - .6, 8, .4, PLANT);
    gl(pu, pv + pd / 2 + .1, pl * .7, .15, 3.6, .25, dim(ac, .7));
    for (let i = 0; i <= c; i++) {
      const [u, v] = P(i === c ? -span / 2 - 1.6 : i ? (at(i - 1) + at(i)) / 2 : span / 2 + 1.6, (r() - .5) * td * .5);
      tree(...p3(A, u, 8.4, v), 3 + r() * 2, r, 'broad');
    }

    // Towers in segments with recessed lit lobbies between.

    const tops = hs.map((hi, i) => {
      const a = at(i);
      let y = 0;
      for (;;) {
        const s = Math.min(seg, hi - y);
        homeBld(A, ...P(a, 0), ...Z(tw, td), y, s, body, r, skin, .12, shape);
        y += s;
        if (y > hi - 10) break;
        homeBld(A, ...P(a, 0), ...Z(tw * .8, td * .8), y, 3.4, bright, r, SKINS.curtain, .55, shape);
        halo(a, y + 1.6, tw + .4, td + .4, dim(ac, 1.5));
        y += 3.4;
      }
      return y;
    });

    // Skybridges, offset from the lobby lines. The top one may be a glass-bottomed pool.

    const fr = pick(r, [[.45], [.36, .7], [.3, .55, .8]]), skyPool = r() < .65;
    for (let i = 0; i < c - 1; i++) {
      const am = (at(i) + at(i + 1)) / 2, low = Math.min(tops[i], tops[i + 1]);
      fr.forEach((f, j) => {
        const yb = Math.round(low * f) + .7, [bu, bv] = P(am, 0);
        if (skyPool && j === fr.length - 1) {
          box('box', bu, bv, ...Z(gap + tw * .5, td * .45), yb, 1.4, [.05, .2, .24]);
          const [px, pz] = A.at(bu, bv), [pw, pdd] = A.sz(...Z(gap + tw * .4, td * .35));
          swim(px, yb + 1.4, pz, pw, pdd);
          gl(bu, bv, ...Z(gap - .4, td * .4), yb - .35, .25, dim(POOLW, 2));
        } else {
          homeBld(A, bu, bv, ...Z(gap + tw * .5, td * .42), yb, 5, bright, r, SKINS.curtain, .7);
          gl(bu, bv, ...Z(gap - .4, td * .38), yb - .35, .25, dim(ac, .8));
        }
      });
    }

    // Crowns.

    const iT = hs.indexOf(H1), crown = pick(r, ['pad', 'mast', 'lantern']);
    tops.forEach((y, i) => {
      const a = at(i), [cx, cz] = A.at(...P(a, 0));
      if (i === iT && crown === 'pad' && Math.min(tw, td) >= 12) {
        helipad(cx, cz, Math.min(tw, td) * .8, y, r);
        halo(a, y - .3, tw + .5, td + .5, dim(ac, 1.1));
        return;
      }
      homeBld(A, ...P(a, 0), ...Z(tw * .7, td * .7), y, 5, bright, r, SKINS.curtain, .9, shape);
      halo(a, y + .3, tw + .4, td + .4, dim(ac, 1.6));
      halo(a, y + 5.4, tw * .8, td * .8, dim(ac, 1.2));
      if (i === iT && crown !== 'lantern') { prop('cyl', cx, y + 17, cz, .35, 24, .35, [.2, .2, .22]); beacon(cx, y + 29.4, cz, r); }
    });
    forecourt(A, pv + pd / 2, pl, r);
  };

  // Vertical village: a white mega-frame of corner piers and deep transfer decks, each deck edged with an accent
  // line. Between the decks stand two or three glass or white villa blocks of their own sizes, with sky gardens and
  // trees in the gaps and warm light under every deck. Some frames carry zigzag bracing on the street and back faces.
  // One bay throws a pool deck out of the frame. The top deck holds a hopper pad or a roof garden with a lantern.

  const villageAt = (x, z, W, D, st, r, fv, b = 1) => {
    const { A, L, S, box, gl, gs, bright, ws, ac, h } = arcBase(x, z, W, D, st, r, fv, b);
    const fw = Math.min(L - 5, 32), fd = Math.min(S * .62, 28), v0 = -S * .12;
    if (Math.min(fw, fd) < 15) { hangingAt(x, z, W, D, st, r, fv, b); return; }
    const H0 = Math.min(h, Math.max(fw, fd) * 9), bays = Math.max(3, Math.round(H0 / (28 + 10 * r()))), bh = H0 / bays;
    const white = dim(WHITE, 1.7), brace = r() < .55, soffit = dim(WARM, .35), cant = 1 + Math.floor(r() * (bays - 2)), cs = r() < .5 ? -1 : 1;
    const Q = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

    // Corner piers that stand 1.2 m over the top deck, with an accent line on the outer edge.

    for (const [su, sv] of Q) {
      box('box', su * fw / 2, v0 + sv * fd / 2, 1.8, 1.8, 0, H0 + 1.2, white);
      gl(su * (fw / 2 + 1), v0 + sv * (fd / 2 + 1), .14, .14, 1, H0 - 1, dim(ac, .5));
    }

    // Ground bay: a lit atrium lobby and two trees.

    homeBld(A, 0, v0, fw * .55, fd * .55, 0, Math.min(bh - 3, 9), bright, r, SKINS.curtain, .8);
    for (const sd of [-1, 1]) tree(...p3(A, sd * fw * .36, .3, v0 + sd * fd * .3), 5 + r() * 3, r, 'broad');

    for (let k = 1; k <= bays; k++) {
      const y = k * bh;

      // Deck: a white slab, an accent line round its edge, warm light on its underside.

      box('box', 0, v0, fw + .6, fd + .6, y - 1.2, 1.2, white);
      rim(gl, 0, v0, fw + .8, fd + .8, y - .65, dim(ac, 1.3));
      gl(0, v0, fw - 1, fd - 1, y - 1.36, .12, soffit);
      if (k === bays) break;

      // Bay: villa blocks in three or two of the four quarters, a sky garden in the rest.

      const q0 = Math.floor(r() * 4), two = r() < .35, ceil = bh - 1.2;
      Q.forEach(([su, sv], qi) => {
        const u = su * (fw / 4 - .3), v = v0 + sv * (fd / 4 - .3), j = (qi - q0 + 4) % 4;
        if (j === 0 || (two && j === 2)) {
          box('box', u, v, fw / 2 - 2.4, fd / 2 - 2.4, y, .45, PLANT);
          tree(...p3(A, u, y + .45, v), 3 + r() * 3, r, pick(r, ['broad', 'broad', 'palm']));
          return;
        }
        const bu = fw / 2 - 1.6 - 3 * r(), bv = fd / 2 - 1.6 - 3 * r(), hb = ceil * (.45 + .4 * r()), odd = (k + qi) % 2;
        homeBld(A, u, v, bu, bv, y, hb, odd ? ws : gs, r, odd ? SKINS.bands : SKINS.curtain, .15);
        box('box', u, v, bu * .7, bv * .7, y + hb, .35, PLANT);
      });

      // Pool deck thrown out of the frame, glowing teal underneath.

      if (k === cant) {
        homeBld(A, cs * (fw / 2 + 2.5), v0, 9, fd * .45, y, 3.2, ws, r, SKINS.bands, .3);
        const [px, pz] = A.at(cs * (fw / 2 + 3.2), v0), [pw, pd] = A.sz(6, fd * .32);
        swim(px, y + 3.2, pz, pw, pd);
        gl(cs * (fw / 2 + 3.5), v0, 6, fd * .3, y - .35, .2, dim(POOLW, 1.6));
      }
    }

    // Zigzag bracing on the street and back faces, a white member with an accent line outside it.

    if (brace) for (let k = 0; k < bays; k++) for (const sv of [-1, 1]) {
      const d = k % 2 ? 1 : -1, y0 = k ? k * bh - .6 : 0, y1 = (k + 1) * bh - .6, vF = v0 + sv * (fd / 2 + 1.3);
      beam(p3(A, -d * fw / 2, y0, vF), p3(A, d * fw / 2, y1, vF), .7, white);
      beam(p3(A, -d * fw / 2, y0, vF + sv * .5), p3(A, d * fw / 2, y1, vF + sv * .5), .16, dim(ac, .6), 'glow');
    }

    // Top deck: a hopper pad beside a glass pavilion, or a roof garden with a lantern under a floating roof.

    if (r() < .5) {
      const [hx, hz] = A.at(fw * .18, v0);
      helipad(hx, hz, Math.min(fw * .55, fd * .8), H0, r);
      homeBld(A, -fw * .3, v0, fw * .28, fd * .4, H0, 4, bright, r, SKINS.curtain, .9);
    } else {
      box('box', 0, v0, fw * .9, fd * .9, H0, .4, PLANT);
      homeBld(A, 0, v0, fw * .35, fd * .35, H0, 5, bright, r, SKINS.curtain, .9);
      box('box', 0, v0, fw * .5, fd * .5, H0 + 5.4, .35, white);
      rim(gl, 0, v0, fw * .5 + .2, fd * .5 + .2, H0 + 5.2, dim(ac, 1.6));
      for (const [su, sv] of Q) tree(...p3(A, su * fw * .33, H0 + .4, v0 + sv * fd * .3), 3 + r() * 2, r, 'broad');
    }
    const [mx, mz] = A.at(fw / 2, v0 + fd / 2);
    prop('cyl', mx, H0 + 9.2, mz, .3, 16, .3, [.2, .2, .22]);
    beacon(mx, H0 + 17.6, mz, r);
    forecourt(A, v0 + fd / 2 + 1, fw, r);
  };

  // A house kit on any lot. A lot narrower than the house needs (minL along the street, minS deep) gets a modern villa.
  // Past 40 m a lot becomes grounds: the house takes a plot at the back, a lamp-lit gravel drive runs to it
  // between stone gate piers, and woods fill the rest.

  const homeKit = (at, minL, minS) => function (x, z, s, st, b, r) {
    const [W, D] = dims(s), fv = front(), A = axesOf(x, z, W, D, fv), { L, S } = A;
    if (L < minL || S < minS) { modernVillaAt(x, z, W, D, st, r, fv); return; }
    if (Math.min(W, D) < 40) { at(x, z, W, D, st, r, fv); return; }
    const box = boxIn(A), pl = Math.min(L - 8, 36), ps = Math.min(S * .5, 34);
    const pu = (r() - .5) * (L - pl - 8), pv = -S / 2 + ps / 2 + 3, dv = (pv + ps / 2 + S / 2) / 2, dl = S / 2 - pv - ps / 2;
    lawn(x, z, W, D, -.08, ESTLAWN);
    at(...A.at(pu, pv), ...A.sz(pl, ps), st, r, fv);
    box('box', pu, dv, 3.6, dl, 0, .26, GRAVEL);
    for (let v = pv + ps / 2 + 6, k = 0; v < S / 2 - 3; v += 12, k++) lamp(...A.at(pu + (k % 2 ? 2.6 : -2.6), v), 3);
    for (const sd of [-1, 1]) { box('box', pu + sd * 3, S / 2 - 1, 1.2, 1.2, 0, 2.4, dim(IVORY, .8)); glow(...p3(A, pu + sd * 3, 2.6, S / 2 - 1), .5, .3, .5, ORANGE); }
    scatter(A, Math.min(30, Math.round(L * S / 160)), 0, 0, L - 4, S - 4, [[pu, pv, pl / 2 + 2, ps / 2 + 2], [pu, dv, 4, dl / 2 + 1]], r, ['broad', 'broad', 'palm', 'cypress'], 8, 7);
  };

  // ---------- civic builders: rib spire, pinnacle, ministry slabs, Corazón arcade, culture hall, petition bureau ----------
  // Cues: the ribbed white shells and needle towers of the SotB district art, Brasília's ministry slabs and Congress
  // bowl, the arcaded streets of a romanticised Spanish city, Calatrava and Niemeyer culture halls.

  const ACCENTS = [TEAL, TEAL, COLD, ROSE, GOLD];

  // A horizontal cylinder centred at (u, v, y), its axis along u or along v.

  const hcyl = (A, u, v, y, len, dia, rgb, alongV = false) => {
    const [px, pz] = A.at(u, v);
    prop('cyl', px, y, pz, dia, len, dia, rgb, A.ry + (alongV ? 0 : Math.PI / 2), Math.PI / 2);
  };

  // Rib spire: a tapering glass drum inside a cage of white ribs. The ribs splay out at the foot, climb the drum and
  // either close over the top round a lit lantern (cage) or open out like petals (tulip). Some ribs twist.
  // A thin accent line runs up the outer edge of every rib, so the cage reads at night.

  const ribspireAt = (x, z, W, D, st, r, fv, b = 1) => {
    const A = axesOf(x, z, W, D, fv), { L, S } = A, m = Math.min(L, S);
    const R = Math.min(m * .28, 13), v0 = -S * .04, [cx, cz] = A.at(0, v0);
    const h = Math.max(80, st.h1 * (1.5 + 1.1 * r()) * Math.min(b, 1.5)), sp = h * (.2 + .1 * r()), top = h + sp;
    const gs = glassOf(st, r, .5), shape = r() < .6 ? 'cyl' : 'oct', ac = pick(r, ACCENTS), rib = dim(WHITE, 1.6 + .3 * r());
    const n = pick(r, [6, 8, 8, 10, 12]), twist = r() < .4 ? (r() < .5 ? -1 : 1) * (.5 + .6 * r()) : 0, cage = r() < .6;
    const splay = Math.max(0, Math.min(.4 + .9 * r(), (m / 2 - 3 - R) / R)), seg = 10;
    lawn(x, z, W, D, 0, ESTLAWN);

    // The drum: six courses that taper by a third, an accent seam at every joint.

    const core = y => R * (1 - .32 * Math.min(y, h) / h);
    for (let k = 0; k < 6; k++) {
      const y0 = k * h / 6, rr = core(y0 + h / 12);
      bld(cx, cz, rr * 2, rr * 2, h / 6, gs, r, { ...SOLID, y0, shape, skin: SKINS.curtain, glow: .3 });
      if (k) put(GLOWS.ring, cx, y0 + .2, cz, rr * 2 + .5, 1, rr * 2 + .5, 0, 0, dim(ac, .6));
    }
    prop('cyl', cx, h + .3, cz, core(h) * 2 + .6, .6, core(h) * 2 + .6, rib);

    // Ribs, each a chain of beams. Above the drum they close to the apex or flare open.

    const rho = y => {
      if (y <= h) return core(y) + 1.4 + splay * R * (1 - y / h) ** 2;
      const t = (y - h) / sp, base = core(h) + 1.4;
      return cage ? base * (1 - t) : base * (1 + .9 * t);
    };
    const yEnd = cage ? top : h + sp * .55;
    for (let i = 0; i < n; i++) {
      const a0 = i / n * Math.PI * 2;
      let prev = null, prevG = null;
      for (let k = 0; k <= seg; k++) {
        const y = k / seg * yEnd, a = a0 + twist * y / top, q = rho(y);
        const p = p3(A, q * Math.cos(a), y, v0 + q * Math.sin(a)), g = p3(A, (q + .7) * Math.cos(a), y, v0 + (q + .7) * Math.sin(a));
        if (prev) { beam(prev, p, 1.1, rib); beam(prevG, g, .22, dim(ac, .5), 'glow'); }
        else box3(p, 2.4, 1.2, rib);
        prev = p; prevG = g;
      }
    }

    // Crown: a lantern in the cage under a mast, or a ring over the open petals.

    if (cage) {
      put(GLOWS.sphere, cx, h + sp * .35, cz, core(h) * 1.3, sp * .55, core(h) * 1.3, 0, 0, dim(ac, .45));
      prop('cyl', cx, top + h * .06, cz, .5, h * .12, .5, rib);
      beacon(cx, top + h * .12 + .4, cz, r);
    } else {
      const q = rho(yEnd) + .7;
      put(GLOWS.ring, cx, yEnd + .3, cz, q * 2, 1, q * 2, 0, 0, dim(ac, 1.1));
      put(GLOWS.sphere, cx, h + 3, cz, core(h) * 1.6, 5, core(h) * 1.6, 0, 0, dim(ac, .35));
      beacon(cx, h + 1.2, cz, r);
    }

    // A reflecting pool and lamps on the street side when the foot of the cage leaves room.

    const foot = v0 + rho(0) + 2;
    if (S / 2 - foot > 7) reflect(A, 0, (foot + S / 2) / 2, Math.min(L * .6, 30), Math.min(5, (S / 2 - foot) * .4));
    for (const sd of [-1, 1]) lamp(...A.at(sd * (L / 2 - 2), S / 2 - 2));
  };

  // A small plinth box centred on a point at ground level.

  const box3 = (p, w, h, rgb) => prop('box', p[0], h / 2, p[2], w, h, w, rgb);

  // Pinnacle: a slim fin-faced shaft with white corner piers, two to four setbacks with accent ledge lines, and a
  // pointed crown: a cone ringed with light, a pyramid with lit hips, or a glass lantern. A podium with a roof garden.

  const pinnacleAt = (x, z, W, D, st, r, fv, b = 1) => {
    const A = axesOf(x, z, W, D, fv), { L, S } = A, box = boxIn(A), gl = glowIn(A), m = Math.min(L, S);
    const w = Math.min(m * .5, 20), v0 = -S * .06, [cx, cz] = A.at(0, v0);
    const h = Math.max(85, st.h1 * (1.8 + 1.3 * r()) * Math.min(b, 1.5)), y1 = h * (.6 + .1 * r());
    const wall = pick(r, [WHITE, SILVER, BLUSH, IVORY, MINT]), ts = { ...glassOf(st, r, .5), base: dim(wall, .8 + .2 * r()) };
    const ac = pick(r, [ROSE, ROSE, GOLD, TEAL, COLD]), steps = 2 + Math.floor(r() * 3), crown = pick(r, ['cone', 'cone', 'pyr', 'lantern']), oct = r() < .3;
    const pier = dim(WHITE, 1.8);
    lawn(x, z, W, D, 0, ESTLAWN);

    // Podium: two floors, a lit lobby band and a planted roof.

    const pw = Math.min(L - 3, w + 8), pd = Math.min(S - 4, w + 6);
    homeBld(A, 0, v0, pw, pd, 0, 7, { ...ts, lit: .9 }, r, SKINS.curtain, .35);
    box('box', 0, v0, pw * .9, pd * .9, 7, .4, PLANT);
    gl(0, v0 + pd / 2 + .08, pw * .8, .12, 3.6, .2, dim(ac, .6));

    // Shaft and corner piers. The piers stand 2 m over the shaft so no top is shared.

    bld(cx, cz, w, w, y1 - 7, ts, r, { ...SOLID, y0: 7, ry: A.ry, shape: oct ? 'oct' : 'box', skin: SKINS.fins, glow: .2 });
    const strip = r() < .5;
    if (!oct) for (const su of [-1, 1]) for (const sv of [-1, 1]) {
      box('box', su * w / 2, v0 + sv * w / 2, 1.4, 1.4, 7.4, y1 - 5.4, pier);
      if (strip) gl(su * (w / 2 + .75), v0 + sv * (w / 2 + .75), .14, .14, 9, y1 - 9, dim(ac, .7));
    }

    // Setbacks with accent lines on each ledge.

    let y = y1, ww = w;
    const sh = (h - y1) / steps;
    for (let k = 0; k < steps; k++) {
      const nw = ww * (.8 - .04 * k);
      rim(gl, 0, v0, ww - .4, ww - .4, y + .15, dim(ac, .85));
      bld(cx, cz, nw, nw, sh, ts, r, { ...SOLID, y0: y, ry: A.ry, shape: oct ? 'oct' : 'box', skin: SKINS.fins, glow: .25 });
      y += sh; ww = nw;
    }

    // Crown.

    const ch = h * (.16 + .1 * r());
    if (crown === 'cone') {
      prop('cone', cx, y + ch / 2, cz, ww * 1.05, ch, ww * 1.05, dim(wall, 1.3));
      for (let q = 1; q <= 5; q++) { const t = q / 6; put(GLOWS.ring, cx, y + ch * t, cz, ww * 1.05 * (1 - t) + .6, 1, ww * 1.05 * (1 - t) + .6, 0, 0, dim(ac, 1.2 - t * .4)); }
    } else if (crown === 'pyr') {
      bld(cx, cz, ww, ww, ch, { ...ts, base: dim(wall, 1.2), lit: 0 }, r, { ...SOLID, y0: y, ry: A.ry, shape: 'pyr' });
      for (const su of [-1, 1]) for (const sv of [-1, 1]) beam(p3(A, su * (ww / 2 + .3), y + .2, v0 + sv * (ww / 2 + .3)), p3(A, 0, y + ch + .3, v0), .3, dim(ac, 1.1), 'glow');
    } else {
      bld(cx, cz, ww * .7, ww * .7, ch * .45, { ...ts, base: [.05, .06, .07], win: WARM, lit: 1 }, r, { ...SOLID, y0: y, ry: A.ry, skin: SKINS.curtain, glow: .9 });
      for (const k of [0, 1]) put(GLOWS.ring, cx, y + .3 + k * (ch * .45 - .2), cz, ww * .95, 1, ww * .95, 0, 0, dim(ac, 1));
      prop('box', cx, y + ch * .45 + .3, cz, ww * .9, .6, ww * .9, pier, A.ry);
    }
    const mt = crown === 'lantern' ? y + ch * .45 + .6 : y + ch;
    prop('cyl', cx, mt + h * .05, cz, .35, h * .1, .35, pier);
    beacon(cx, mt + h * .1 + .4, cz, r);
    for (const sd of [-1, 1]) { lamp(...A.at(sd * (L / 2 - 2), S / 2 - 2)); if (L > 20) tree(...p3(A, sd * (L / 2 - 4), .3, S / 2 - 5), 8 + r() * 3, r, 'palm'); }
  };

  // Ministry: one or two thin slabs behind a low white palace on V-shaped piloti, like Brasília's Esplanade.
  // The twin slabs join by lit skybridges. On the palace roof sit a bowl, a dome, both, or nothing. A row of flags,
  // floodlit slab ends and a reflecting pool before the palace.

  const ministryAt = (x, z, W, D, st, r, fv, b = 1) => {
    const A = axesOf(x, z, W, D, fv), { L, S } = A, box = boxIn(A), gl = glowIn(A);
    if (Math.min(L, S) < 22) { pinnacleAt(x, z, W, D, st, r, fv, b); return; }
    const twin = r() < .65, sd = Math.min(S * .16, 10), sl = Math.min(L * .7, 46), gap = 4 + 3 * r();
    const h = Math.max(50, st.h1 * (1.1 + 1.0 * r()) * Math.min(b, 1.5));
    const dark = r() < .5, cs = { ...st, base: dark ? dim([.06, .075, .09], 1 + .3 * r()) : dim(pick(r, [WHITE, CONC, IVORY]), 1.05 + .3 * r()), win: [.78, .9, 1], lit: .55, grime: .03, neon: 0 };
    const skin = pick(r, [SKINS.fins, SKINS.fins, SKINS.grid, SKINS.bands]), white = dim(WHITE, 1.8), ac = pick(r, [GOLD, GOLD, COLD, TEAL]);
    const vB = -S / 2 + 3 + (twin ? sd + gap / 2 : sd / 2);
    lawn(x, z, W, D, 0, ESTLAWN);

    // Slabs: the back one stands taller. Floodlit ends, a lit crown line, and bridges across the gap.

    const slabs = twin ? [[vB - gap / 2 - sd / 2, h], [vB + gap / 2 + sd / 2, h * (.85 + .1 * r())]] : [[vB, h]];
    for (const [v, sh] of slabs) {
      homeBld(A, 0, v, sl, sd, 0, sh, cs, r, dark ? SKINS.curtain : skin, .2);
      box('box', 0, v, sl + .8, sd + .8, sh, .8, white);
      for (const s of [-1, 1]) {
        box('box', s * (sl / 2 + .3), v, 1.2, sd + .6, 0, sh + .5, white);
        gl(s * (sl / 2 + 1.02), v, .12, sd * .4, 2, sh - 4, dim(ac, .45));
      }
      rim(gl, 0, v, sl + .9, sd + .9, sh + .9, dim(COLD, .5));
      for (const s of [-1, 1]) { const [bx, bz] = A.at(s * sl * .4, v); prop('cyl', bx, sh + 4.8, bz, .3, 8, .3, [.2, .2, .22]); beacon(bx, sh + 9.2, bz, r); }
    }
    if (twin) for (let y = h * .3; y < h * .8; y += h * .25) {
      box('box', 0, vB, sl * .22, gap + .4, y, 4, dim(cs.base, .95));
      gl(0, vB, sl * .2, gap + .5, y - .2, .1, dim(WARM, .8));
    }

    // Palace: a glass hall under a deep white roof slab, held by V piloti along the street face.

    const pl = Math.min(L * .82, 64), pd = Math.min(S * .22, 18), pv = vB + (twin ? gap / 2 + sd : sd / 2) + 2.5 + pd / 2, ph = 7;
    if (pv + pd / 2 < S / 2 - 1.5) {
      homeBld(A, 0, pv - 1, pl - 4, pd - 3, 0, ph - .4, { ...cs, base: [.06, .07, .08], win: WARM, lit: .9 }, r, SKINS.curtain, .5);
      box('box', 0, pv, pl, pd, ph - .4, 1.2, white);
      const nc = Math.max(3, Math.round(pl / 7));
      for (let k = 0; k <= nc; k++) {
        const u = -pl / 2 + 1 + k * (pl - 2) / nc, f = p3(A, u, .3, pv + pd / 2 - .6);
        for (const s of [-1, 1]) beam(f, p3(A, u + s * Math.min(1.6, pl / nc * .3), ph - .4, pv + pd / 2 - .6), .45, white);
      }
      gl(0, pv + pd / 2 - 1.5, pl * .9, .1, ph - .6, .12, dim(ac, .7));

      // Roof: a bowl, a dome, both, or bare.

      const roofKind = pick(r, ['bowl', 'dome', 'both', 'both', 'none']), bd = Math.min(pd, 18), [rx, rz] = A.at(0, pv);
      const bowlAt = (u, sgn) => {
        const [qx, qz] = A.at(u, pv);
        if (sgn > 0) { prop('cyl', qx, ph + 1.8, qz, bd * .25, 2.4, bd * .25, white); put(PROPS.dish, qx, ph + 2.9, qz, bd * 1.1, bd * .9, bd * 1.1, 0, 0, white); }
        else put(PROPS.dish, qx, ph + .8 + bd * .2, qz, bd, bd * 1.1, bd, 0, Math.PI, white);
      };
      if (roofKind === 'bowl') bowlAt(0, 1);
      else if (roofKind === 'dome') bowlAt(0, -1);
      else if (roofKind === 'both') { bowlAt(-pl * .22, 1); bowlAt(pl * .22, -1); }
      else put(GLOWS.ring, rx, ph + 1, rz, bd, 1, bd, 0, 0, dim(ac, .6));
    }

    // Flags along the street, a reflecting pool before the palace.

    const fvv = S / 2 - 2.5, nf = Math.max(3, Math.min(9, Math.floor(L / 7)));
    for (let k = 0; k < nf; k++) {
      const u = (k - (nf - 1) / 2) * Math.min(6, (L - 6) / nf), [fx, fz] = A.at(u, fvv);
      prop('cyl', fx, 5, fz, .16, 10, .16, [.3, .3, .32]);
      box('box', u + .9, fvv, 1.8, .06, 8.6, 1.2, pick(r, [[.3, .27, .2], [.05, .2, .25], [.28, .08, .12], [.3, .3, .3]]));
      pool(fx, fz, 2.4, [.08, .08, .1]);
    }
    if (S / 2 - (pv + pd / 2) > 10) reflect(A, 0, (pv + pd / 2 + fvv) / 2, pl * .7, Math.min(6, (fvv - pv - pd / 2) * .35));
  };

  // Corazón y Alma arcade house: shops behind a street arcade, three to six colour-washed floors over it with iron
  // balconies or glazed miradores, a tile roof, a roof terrace or a belfry. Café tables and string lights under the arcade.

  const SHOPS = ['CAFE', 'LIBROS', 'VINOS', 'PANADERIA', 'FARMACIA', 'BAR', 'FLORES', 'HELADOS'];
  const corazonAt = (x, z, W, D, st, r, fv) => {
    const A = axesOf(x, z, W, D, fv), { L, S } = A, box = boxIn(A), gl = glowIn(A);
    const wash = pick(r, [OCHRE, BLUSH, CREAM, IVORY, MINT, WASH, OCHRE]), cs = { ...homeOf(st, r, .72), base: dim(wash, .95 + .2 * r()) };
    const n = 3 + Math.floor(r() * 4), FH = 3.3, G = 4.6, lu = L - 1.6, lv = Math.min(S * .72, 20), ad = 3, ff = S / 2 - 1, vm = ff - lv / 2, top = G + n * FH;
    const nb = Math.max(2, Math.round(lu / 3.8)), bw = lu / nb, trim = dim(wash, .7), iron = [.03, .03, .035];
    lawn(x, z, W, D, 0, GARDEN);

    // Shops, then the floors over the arcade.

    homeBld(A, 0, vm - ad / 2, lu, lv - ad, 0, G, { ...cs, base: dim(cs.base, .8), lit: .9 }, r, SKINS.plaster, .3);
    homeBld(A, 0, vm, lu, lv, G, n * FH, cs, r, SKINS.plaster, .15);
    box('box', 0, ff + .15, lu + .2, .3, G - .8, .8, trim);
    gl(0, ff - ad / 2, lu * .96, ad - .4, G - .3, .1, dim(WARM, .3));
    for (let k = 0; k <= nb; k++) { const [px, pz] = A.at(-lu / 2 + .4 + k * (lu - .8) / nb, ff - .45); prop('cyl', px, G / 2, pz, .6, G, .6, trim); }

    // Shopfronts glow in each bay. One or two shops hang a sign under the lintel.

    const tint = [WARM, WARM, GOLD, dim(ROSE, .8), dim(TEAL, .7)];
    for (let k = 0; k < nb; k++) gl(-lu / 2 + (k + .5) * bw, ff - ad + .1, bw * .6, .1, .5, 2.4, dim(pick(r, tint), .3 + .2 * r()));
    for (let k = 1 + Math.floor(r() * 2); k > 0; k--) {
      const u = -lu / 2 + (Math.floor(r() * nb) + .5) * bw;
      textSign(pick(r, SHOPS), ...p3(A, u, G - .4, ff + .42), Math.min(bw * .8, 3.4), .55, fvRy(fv), dim(pick(r, [GOLD, WARM, TEAL]), 1.1));
    }
    for (let k = 0; k < Math.min(4, nb); k++) {
      const [tx, tz] = A.at(-lu / 2 + (k + .5) * lu / Math.min(4, nb), ff - 1.6);
      prop('cyl', tx, .4, tz, .9, .8, .9, [.05, .05, .05]);
    }
    stringLights(p3(A, -lu / 2 + .5, G - 1.1, ff - .5), p3(A, lu / 2 - .5, G - 1.1, ff - .5), .25, Math.max(4, nb * 2), dim(WARM, 1));

    // Upper facade: balconies per bay or one long iron gallery per floor, and glazed miradores at one or both ends.

    const gallery = r() < .35, mir = pick(r, [0, 1, 1, 2]), mirAt = mir === 2 ? [0, nb - 1] : mir ? [r() < .5 ? 0 : nb - 1] : [];
    for (let f = 0; f < n; f++) {
      const y = G + f * FH;
      if (f) box('box', 0, ff + .12, lu + .1, .24, y - .12, .24, trim);
      if (gallery && f < n - 1) {
        box('box', 0, ff + .55, lu - .4, 1.1, y + .1, .2, trim);
        box('box', 0, ff + 1.05, lu - .4, .08, y + .3, .9, iron);
      }
      for (let k = 0; k < nb; k++) {
        if (mirAt.includes(k)) continue;
        const u = -lu / 2 + (k + .5) * bw;
        if (!gallery && r() < .6) {
          box('box', u, ff + .45, bw * .6, .9, y + .1, .2, trim);
          box('box', u, ff + .86, bw * .6, .08, y + .3, .85, iron);
          if (r() < .4) box('box', u, ff + .7, bw * .5, .3, y + 1.15, .35, r() < .6 ? BLOOM : PLANT);
        }
        if (r() < .5) gl(u, ff + .08, Math.min(1.2, bw * .35), .1, y + .4, 2.1, dim(WARM, .45 + .35 * r()));
      }
    }
    for (const k of mirAt) {
      const u = -lu / 2 + (k + .5) * bw;
      homeBld(A, u, ff + .55, bw * .8, 1.1, G + .3, n * FH - 1, { ...cs, base: dim(WHITE, 1.3), lit: .85 }, r, SKINS.curtain, .5);
      box('box', u, ff + .55, bw * .8 + .3, 1.4, G + n * FH - .7, .3, trim);
    }
    box('box', 0, vm, lu + .5, lv + .5, top - .3, .55, trim);

    // Roof.

    const roofKind = pick(r, ['tile', 'tile', 'terrace', 'belfry']);
    if (roofKind === 'terrace') {
      box('box', 0, vm, lu * .8, lv * .6, top, .35, PLANT);
      for (const s of [-1, 1]) box('cyl', s * lu * .3, vm + lv * .25, .2, .2, top, 2.6, DARKWOOD);
      box('box', 0, vm + lv * .1, lu * .66, lv * .5, top + 2.6, .2, WOOD);
      stringLights(p3(A, -lu * .3, top + 2.3, vm + lv * .25), p3(A, lu * .3, top + 2.3, vm - lv * .1), .3, 7, dim(WARM, 1.1));
      tree(...p3(A, lu * .2, top + .35, vm - lv * .15), 2.5 + r(), r, 'shrub');
    } else {
      hip(...A.at(0, vm), ...A.sz(lu, lv), top, st, r);
      if (roofKind === 'belfry') {
        const tu = (r() < .5 ? -1 : 1) * (lu / 2 - 2.2), tv = ff - 2.2, bh = 5 + 2 * r();
        homeBld(A, tu, tv, 4, 4, top, bh, cs, r, SKINS.plaster, .2);
        gl(tu, tv + 2.08, 1.4, .12, top + bh - 2.8, 1.8, dim(GOLD, .8));
        hip(...A.at(tu, tv), 4, 4, top + bh, st, r);
      }
    }
    const back = vm - lv / 2 + S / 2;
    if (back > 6) tree(...p3(A, (r() - .5) * L * .5, .3, -S / 2 + back / 2), 6 + r() * 4, r, 'broad');
  };

  // Culture hall: a museum, gallery or concert hall on a paved forecourt. Three forms: a glass hall under a fan of
  // white ribs and a raked mast (fan), a row of white barrel vaults (vault), a saucer on a stem over a pool with a red
  // ramp (disc). Banners, a sculpture, a name sign over the entrance.

  const VENUES = ['MUSEO', 'GALERIA', 'TEATRO', 'SALA SINFONICA', 'MUSEO DE ARTE', 'CONSERVATORIO', 'FILARMONICA'];
  const cultureAt = (x, z, W, D, st, r, fv) => {
    const A = axesOf(x, z, W, D, fv), { L, S } = A, box = boxIn(A), gl = glowIn(A);
    if (Math.min(L, S) < 16) { corazonAt(x, z, W, D, st, r, fv); return; }
    const form = pick(r, ['fan', 'fan', 'vault', 'vault', 'disc']), ac = pick(r, [TEAL, ROSE, GOLD]), white = dim(WHITE, 1.8);
    const lu = Math.min(L * .8, 48), lv = Math.min(S * .42, 24), v0 = -S * .12, hs = { ...st, base: [.06, .07, .08], win: WARM, lit: .95, grime: 0, neon: 0 };
    const fr = v0 + lv / 2;
    lawn(x, z, W, D, 0, ESTLAWN);
    if (form !== 'disc') box('box', 0, (fr + S / 2 - 1) / 2, lu * .85, S / 2 - 1 - fr, 0, .42, dim(IVORY, .75));
    let signY = 5.2;
    if (form === 'fan') {
      homeBld(A, 0, v0, lu, lv, 0, 7, hs, r, SKINS.curtain, .6);
      box('box', 0, v0, lu + 1, lv + 1, 7, .5, white);
      box('box', 0, v0, lu * .9, 1.4, 7.5, 1, white);
      const nr = Math.max(6, Math.round(lu / 2)), rise = 3 + 4 * r();
      for (let k = 0; k < nr; k++) {
        const u = -lu * .45 + k * lu * .9 / (nr - 1), sw = Math.cos(Math.PI * u / lu * .9);
        for (const s of [-1, 1]) {
          const a = p3(A, u, 8.2, v0), c = p3(A, u, 8.2 + rise * sw, v0 + s * lv * (.35 + .25 * sw));
          beam(a, c, .35, white);
          beam([a[0], a[1] + .35, a[2]], [c[0], c[1] + .35, c[2]], .12, dim(ac, .55), 'glow');
        }
      }
      const side = r() < .5 ? -1 : 1, mh = 22 + 16 * r(), foot = p3(A, side * lu * .55, .4, v0), tip = p3(A, side * lu * .25, mh, v0);
      beam(foot, tip, 1.2, white);
      for (let k = 1; k <= 4; k++) beam(tip, p3(A, side * lu * (.25 - k * .1), 8.4, v0), .1, dim(ac, .6), 'glow');
    } else if (form === 'vault') {
      const nv = Math.max(3, Math.min(6, Math.round(lu / 9))), vw = lu / nv;
      homeBld(A, 0, v0, lu, lv, 0, 5.6, hs, r, SKINS.curtain, .6);
      for (let k = 0; k < nv; k++) {
        const u = -lu / 2 + (k + .5) * vw;
        hcyl(A, u, v0, 5.6, lv - .6, vw - .3, white, true);
        gl(u, fr - .18, vw * .55, .12, 5.8, vw * .3, dim(WARM, .7));
      }
      for (let k = 0; k <= nv; k++) box('box', -lu / 2 + k * vw, fr + .35, .5, .5, 0, 5.6, white);
      signY = 4.6;
    } else {
      const dd = Math.min(lu, lv * 1.6, 34), [cx, cz] = A.at(0, v0);
      reflect(A, 0, v0, Math.min(L - 4, dd + 8), Math.min(S * .6, dd + 4));
      prop('cyl', cx, 3.3, cz, dd * .28, 6, dd * .28, white);
      bld(cx, cz, dd, dd, 4.6, { ...hs, base: dim(WHITE, 1.4), lit: .9 }, r, { ...SOLID, y0: 6.2, shape: 'cyl', skin: SKINS.bands, glow: .5 });
      put(GLOWS.ring, cx, 8.5, cz, dd + .4, 1, dd + .4, 0, 0, dim(ac, .9));
      prop('cyl', cx, 11, cz, dd * .9, .4, dd * .9, white);
      const red = [.32, .05, .05], mid = p3(A, -dd * .55, 3.4, v0 + dd * .5 + 4);
      beam(p3(A, -dd * .2, .5, S / 2 - 3), mid, 2.2, red);
      beam(mid, p3(A, -dd * .3, 6.4, v0 + dd * .38), 2.2, red);
      signY = 0;
    }

    // Name: over the entrance, or on a low wall in the forecourt for the disc.

    const name = pick(r, VENUES);
    if (signY) textSign(name, ...p3(A, 0, signY, fr + .45), Math.min(lu * .4, name.length * 1.1), 1, fvRy(fv), dim(ac, 1.1));
    else { box('box', lu * .25, S / 2 - 3, 8, .6, .4, 1.4, dim(IVORY, .9)); textSign(name, ...p3(A, lu * .25, 1.1, S / 2 - 2.65), 7, .7, fvRy(fv), dim(ac, 1.1)); }

    // Banners on poles, a sculpture, lamps.

    for (const s of [-1, 1]) {
      const u = s * Math.min(lu * .42, L / 2 - 3), v = S / 2 - 3;
      for (const o of [-1.4, 1.4]) {
        const [bx, bz] = A.at(u + o, v);
        prop('cyl', bx, 4.5, bz, .14, 9, .14, [.2, .2, .22]);
      }
      gl(u, v, 2.4, .1, 3, 5.4, dim(pick(r, [ac, ac, GOLD, ROSE]), .5));
      lamp(...A.at(s * (L / 2 - 2), S / 2 - 1.5), 4);
    }
    const sk = p3(A, -lu * .25 * (r() < .5 ? 1 : -1), 0, (fr + S / 2) / 2);
    prop('box', sk[0], .9, sk[2], 2, 1, 2, dim(GRANITE, 1.5));
    prop(pick(r, ['cone', 'cyl', 'box']), sk[0], 2.8, sk[2], 1.2, 2.8, 1.2, pick(r, [[.25, .16, .07], [.3, .3, .32], white]), r() * 3);
    pool(sk[0], sk[2], 3, [.08, .07, .05]);
  };

  // Petition bureau: a civic office on piloti over a glass lobby. Deep sunshades or fins on the street face, a council
  // drum under a dome on some, and a crown: a floating eyebrow roof, a mast farm, or a roof garden. In front, a lit queue
  // canopy, autokiosks, flags and blue-white security posts.

  const BUREAUS = ['REGISTRO CIVIL', 'PETICIONES', 'MINISTERIO', 'OFICINA MUNICIPAL', 'TRIBUNAL', 'CATASTRO', 'ARCHIVO'];
  const bureauAt = (x, z, W, D, st, r, fv) => {
    const A = axesOf(x, z, W, D, fv), { L, S } = A, box = boxIn(A), gl = glowIn(A);
    const lu = Math.min(L * .84, 54), lv = Math.min(S * .46, 22), v0 = -S * .12, n = 5 + Math.floor(r() * 8), FH = 3.6, G = 5, H0 = G + n * FH;
    const cs = { ...st, base: dim(pick(r, [CONC, WHITE, IVORY, STONE]), 1.05 + .25 * r()), win: [.8, .9, 1], lit: .5 + .25 * r(), grime: .05, neon: 0 };
    const skin = pick(r, [SKINS.fins, SKINS.grid, SKINS.sparse, SKINS.bands]), shade = pick(r, ['louvre', 'fins', 'none']), ff = v0 + lv / 2;
    lawn(x, z, W, D, 0, ESTLAWN);
    box('box', 0, (ff + S / 2) / 2, lu, S / 2 - ff, 0, .42, dim(GRAVEL, .9));

    // Lobby on piloti, the office floors over it, a cool soffit light under the overhang.

    homeBld(A, 0, v0 - 1, lu * .62, lv - 4, 0, G - .3, { ...cs, base: [.05, .06, .07], win: [.85, .95, 1], lit: 1 }, r, SKINS.curtain, .5);
    for (let u = -lu / 2 + 1.5; u <= lu / 2 - 1.4; u += Math.max(5, lu / 8)) for (const s of [-1, 1]) box('cyl', u, v0 + s * (lv / 2 - 1.5), 1, 1, 0, G, dim(cs.base, .9));
    homeBld(A, 0, v0, lu, lv, G, n * FH, cs, r, skin, .15);
    gl(0, v0 + lv * .2, lu - 2, lv * .5, G - .25, .1, dim(COLD, .3));
    if (shade === 'louvre') for (let f = 1; f <= n; f++) box('box', 0, ff + .7, lu + .4, 1.4, G + f * FH - .5, .22, dim(cs.base, 1.15));
    else if (shade === 'fins') for (let u = -lu / 2 + 1; u <= lu / 2 - .9; u += 2.6) box('box', u, ff + .6, .25, 1.2, G + .2, n * FH - .4, dim(cs.base, 1.15));

    // Council drum at one end on half the bureaus.

    const side = r() < .5 ? -1 : 1;
    if (r() < .5 && L - lu > 2 || r() < .3) {
      const dd = Math.min(lv * .8, 16), [dx, dz] = A.at(side * (lu / 2 - dd * .3), ff + dd * .2), dh = G + FH * 2;
      bld(dx, dz, dd, dd, dh, { ...cs, base: [.06, .06, .07], win: GOLD.map(c => c * .7), lit: .9 }, r, { ...SOLID, shape: 'cyl', skin: SKINS.curtain, glow: .45 });
      put(PROPS.dish, dx, dh - .2 + dd * .16, dz, dd * 1.2, dd * .8, dd * 1.2, 0, Math.PI, dim(SILVER, 1.4));
    }

    // Crown.

    const crown = pick(r, ['eyebrow', 'eyebrow', 'masts', 'garden']);
    box('box', 0, v0, lu + .6, lv + .6, H0, .6, dim(cs.base, .85));
    if (crown === 'eyebrow') {
      for (const su of [-1, 1]) for (const sv of [-1, 1]) box('box', su * (lu / 2 - 2), v0 + sv * (lv / 2 - 2), .5, .5, H0 + .6, 3.4, dim(cs.base, .9));
      box('box', 0, v0 + 1, lu + 3, lv + 4, H0 + 4, .5, dim(WHITE, 1.6));
      rim(gl, 0, v0 + 1, lu + 3.1, lv + 4.1, H0 + 3.8, dim(GOLD, .7));
    } else if (crown === 'masts') {
      for (let k = 0; k < 3; k++) {
        const [mx, mz] = A.at((k - 1) * lu * .3, v0 - lv * .2), mh = 10 + 10 * r();
        prop('lattice', mx, H0 + .6 + mh / 2, mz, 2, mh, 2);
        beacon(mx, H0 + .6 + mh + .4, mz, r);
      }
      const [qx, qz] = A.at(lu * .35, v0 + lv * .2);
      prop('dish', qx, H0 + .7, qz, 5, 3, 5, dim(SILVER, 1.3));
    } else {
      box('box', 0, v0, lu * .8, lv * .7, H0 + .6, .35, PLANT);
      for (let k = 0; k < 3; k++) tree(...p3(A, (k - 1) * lu * .28, H0 + .95, v0), 3 + r() * 2, r, 'broad');
    }

    // Forecourt: queue canopy with a name, autokiosks, flags, security posts.

    const cv = ff + 3.2, cl = Math.min(lu * .6, 26);
    if (S / 2 - cv > 3) {
      for (const s of [-1, 1]) box('cyl', s * cl / 2, cv, .3, .3, 0, 3, [.2, .2, .22]);
      box('box', 0, cv, cl + 1, 2.4, 3, .25, dim(WHITE, 1.4));
      gl(0, cv, cl, 2.1, 2.84, .08, dim(ORANGE, .5));
      textSign(pick(r, BUREAUS), ...p3(A, 0, 3.6, cv + 1.25), Math.min(cl * .7, 10), .7, fvRy(fv), dim(GOLD, 1));
      for (let k = 0, nk = 2 + Math.floor(r() * 3); k < nk; k++) {
        const u = (k - (nk - 1) / 2) * 2.4;
        box('box', u, cv - 2.4, .9, .6, 0, 1.9, [.06, .06, .07]);
        gl(u, cv - 2.04, .7, .1, .9, .8, dim(TEAL, .9));
      }
    }
    for (const s of [-1, 1]) {
      const [px, pz] = A.at(s * (L / 2 - 1.6), S / 2 - 1.6);
      prop('cyl', px, 2, pz, .25, 4, .25, [.1, .1, .12]);
      glow(px, 4.2, pz, .5, .3, .5, dim(COLD, 1));
      pool(px, pz, 4, [.05, .07, .1]);
      for (let k = 0; k < 2 && cl / 2 + 4 + k * 2.4 < L / 2 - 1; k++) {
        const [fx, fz] = A.at(s * (cl / 2 + 3 + k * 2.4), S / 2 - 2.6);
        prop('cyl', fx, 4.5, fz, .14, 9, .14, [.3, .3, .32]);
        box('box', s * (cl / 2 + 3 + k * 2.4) + .8, S / 2 - 2.6, 1.6, .06, 7.6, 1.1, pick(r, [[.3, .27, .2], [.05, .2, .25], [.28, .08, .12]]));
      }
    }
  };

  // ---------- lot kits ----------

  const K = {
    // Government arcology: a white glass tower on a lawn plate, a reflecting pool and an allée in front.

    lv_govarc(x, z, s, st, b, r) {
      const [W, D] = dims(s), A = axesOf(x, z, W, D, front()), { L, S } = A;
      lawn(x, z, W, D);
      const tw = Math.min(L * .5, 40), ts = Math.min(S * .45, 34), h = st.h1 * (1.4 + r()) * Math.min(b, 1.5);
      const [tx, tz] = A.at(0, -S * .18), [w, d] = A.sz(tw, ts);
      grammarTowerBody(tx, tz, w, d, h, glassOf(st, r), r, { plan: pick(r, ['rect', 'oct', 'slab', 'round']), skirt: 'podium', skin: SKINS.curtain, flank: 'none', crown: pick(r, ['ring', 'spire', 'helipad', 'flat']) });
      const pv = -S * .18 + ts / 2 + (S / 2 - (-S * .18 + ts / 2)) / 2, pl = Math.max(4, S / 2 - (-S * .18 + ts / 2) - 6);
      reflect(A, 0, pv, tw * .7, Math.min(pl, 14));
      for (const sd of [-1, 1]) {
        for (let k = 0; k < 3; k++) { const [px, pz] = A.at(sd * (tw * .45 + 3), pv + (k - 1) * 6); tree(px, .3, pz, 7 + r() * 3, r, 'cypress'); }
        lamp(...A.at(sd * (L / 2 - 2), S / 2 - 2));
      }
    },

    // Sail tower: stacked glass slices that thin, curve and lean back, with a lit leading edge.

    lv_sailtower(x, z, s, st, b, r) {
      const [W, D] = dims(s), A = axesOf(x, z, W, D, front()), { L, S } = A;
      lawn(x, z, W, D);
      const n = 10, h = st.h1 * (1.2 + .8 * r()) * Math.min(b, 1.5), seg = h / n, tl = Math.min(L * .62, 46), td = Math.min(S * .36, 20);
      const gs = glassOf(st, r, .5), edge = pick(r, [TEAL, TEAL, ROSE, GOLD]), dir = r() < .5 ? -1 : 1;
      let prev = null;
      for (let k = 0; k < n; k++) {
        const t = k / n, lu = tl * (1 - .5 * t * t), lv = td * (1 - .55 * t), cu = dir * tl * .28 * t * t, cv = -S * .1 - td * .3 * t;
        const [px, pz] = A.at(cu, cv), [w, d] = A.sz(lu, lv);
        bld(px, pz, w, d, seg, gs, r, { y0: k * seg, roof: false, skin: SKINS.curtain, glow: .35 });
        const e = p3(A, cu - dir * lu / 2, k * seg + seg, cv + lv / 2);
        if (prev) beam(prev, e, .35, dim(edge, .7), 'glow');
        prev = e;
      }
      const top = p3(A, dir * tl * .28 * .81, h, -S * .1 - td * .27);
      prop('cyl', top[0], h + 9, top[2], .4, 18, .4, [.2, .2, .22]);
      beacon(top[0], h + 18.4, top[2], r);
      const [lx, lz] = A.at(0, -S * .1 + td / 2 + 3), [lw, ld] = A.sz(tl * .6, 6);
      bld(lx, lz, lw, ld, 6, glassOf(st, r, .9), r, { roof: false, skin: SKINS.curtain });
      reflect(A, 0, S / 2 - 6, tl * .5, 5);
      for (const sd of [-1, 1]) lamp(...A.at(sd * (L / 2 - 2), S / 2 - 2));
    },

    // Garden-ring tower: a slim octagon banded with planted terraces every few floors.

    lv_gardenring(x, z, s, st, b, r) {
      const [W, D] = dims(s);
      lawn(x, z, W, D);
      const rad = Math.min(W, D, 46) * .3, h = st.h1 * (1 + .7 * r()) * Math.min(b, 1.5), band = 24 + 10 * r();
      const gs = glassOf(st, r, .42), skin = r() < .5 ? SKINS.curtain : SKINS.bands;
      let y = 0;
      while (y < h - 6) {
        const sh = Math.min(band, h - y);
        bld(x, z, rad * 2, rad * 2, sh - 2, gs, r, { y0: y, shape: 'oct', skin, roof: false, glow: .2 });
        y += sh - 2;
        prop('cyl', x, y + 1, z, rad * 2.35, 2, rad * 2.35, dim(LAWN, 1.4));
        put(GLOWS.ring, x, y - .1, z, rad * 2.4, 1, rad * 2.4, 0, 0, dim(GOLD, .45));
        if (y < h - 8) for (let k = 0; k < 5; k++) {
          const a = k * 1.2566 + r() * .4;
          tree(x + Math.cos(a) * rad * 1.02, y + 2, z + Math.sin(a) * rad * 1.02, 4 + r() * 3, r);
        }
        y += 2;
      }
      if (r() < .35) {
        prop('cone', x, y + 14, z, rad * .5, 28, rad * .5, [.14, .1, .13]);
        beam([x, y + 2, z + rad * .2], [x, y + 26, z + .2], .3, dim(ROSE, .9), 'glow');
      } else for (let k = 0; k < 4; k++) tree(x + (r() - .5) * rad, y + .2, z + (r() - .5) * rad, 5 + r() * 3, r);
      prop('cyl', x + rad * 1.6, .2, z, rad * 1.2, .16, rad * 1.2, WATER);
      pool(x, z, rad * 2, [.08, .07, .05]);
      for (let k = 0; k < 4; k++) { const a = k * 1.571 + .8; tree(x + Math.cos(a) * rad * 1.9, .3, z + Math.sin(a) * rad * 1.9, 7 + r() * 4, r); }
    },

    // Civic ziggurat: a squat stepped hall in pale stone, gold terrace lines, a portico and a grand stair.

    lv_ziggurat(x, z, s, st, b, r) {
      const [W, D] = dims(s), A = axesOf(x, z, W, D, front()), { L, S } = A, gl = glowIn(A);
      lawn(x, z, W, D);
      const zs = { ...st, base: dim(STONE, .8 + .3 * r()), win: GOLD.map(c => c * .6), lit: .15 };
      const n = 4 + Math.floor(r() * 3);
      let lu = L * .8, lv = S * .7, y = 0;
      const v0 = -S * .06;
      for (let k = 0; k < n; k++) {
        const sh = 5 + 3 * r(), [px, pz] = A.at(0, v0), [w, d] = A.sz(lu, lv);
        bld(px, pz, w, d, sh, zs, r, { y0: y, roof: false, skin: SKINS.bands });
        y += sh;
        gl(0, v0 + lv / 2 + .1, lu * .96, .2, y - .5, .25, dim(GOLD, .35));
        if (k && k < n - 1) for (const sd of [-1, 1]) { const [px, pz] = A.at(sd * lu * .38, v0 + lv * .4); tree(px, y, pz, 3 + r() * 2, r, 'shrub'); }
        lu *= .8; lv *= .78;
      }
      beam(p3(A, 0, 1, v0 + S * .35 + 5), p3(A, 0, y - 2, v0 + lv / .78 / 2), 5, dim(STONE, .7));
      beam(p3(A, 0, 1.8, v0 + S * .35 + 5), p3(A, 0, y - 1.2, v0 + lv / .78 / 2), .3, dim(GOLD, .5), 'glow');
      for (let k = -2; k <= 2; k++) {
        const [px, pz] = A.at(k * Math.min(6, L * .12), v0 + S * .35 + 1);
        prop('cyl', px, 4, pz, 1.3, 8, 1.3, dim(STONE, 1.1));
      }
      for (let k = -1; k <= 1; k++) {
        const [px, pz] = A.at(k * lu * .35, v0);
        prop('cyl', px, y + 6, pz, .2, 12, .2, [.2, .2, .2]);
        glow(px + .9, y + 11, pz, 1.6, 1, .1, dim(k ? GOLD : TEAL, .5));
      }
      for (const sd of [-1, 1]) lamp(...A.at(sd * (L / 2 - 2), S / 2 - 2));
    },

    // Spanish Colonial mansion on its lawn. By the water it gets a jetty.

    lv_mansion(x, z, s, st, b, r) {
      const [W, D] = dims(s);
      mansionAt(x, z, W, D, st, r, front());
    },

    // Wood-and-stone lodge set back from the road in a garden.

    lv_lodge(x, z, s, st, b, r) {
      const [W, D] = dims(s);
      villaAt(x, z, W, D, st, r, front());
    },

    // Modern terraced villa with a pool, a roof garden and a palm.

    lv_villa(x, z, s, st, b, r) {
      const [W, D] = dims(s);
      modernVillaAt(x, z, W, D, st, r, front());
    },

    // Spanish Colonial townhouse with an arcade, a balcony, a mirador tower and a walled fountain court.

    lv_colonial: homeKit(colonialAt, 12, 12),

    // Streamline Moderne villa with round ends, speed lines, a glass stair tower and a kidney pool.

    lv_deco: homeKit(decoAt, 14, 10),

    // Glass pavilion on steel posts, cantilevered over a reflecting pool.

    lv_pavilion: homeKit(pavilionAt, 14, 12),

    // Brutalist concrete villa with a deep overhang, blade walls and a lap pool.

    lv_brutal: homeKit(brutalAt, 14, 10),

    // Whitewashed cubes climbing stone terraces, a pool on a middle step.

    lv_cascade: homeKit(cascadeAt, 12, 14),

    // Slim tower house with a roof terrace beside a low wing.

    lv_towerhouse: homeKit(towerAt, 10, 10),

    // Two-floor boxes stacked crosswise, each shoved off the one below, accent light under every overhang.

    lv_stackbox: homeKit(stackAt, 12, 12),

    // Floor plates that turn round a dark core, gold lines under white slabs, a ringed glass penthouse.

    lv_twist: homeKit(twistAt, 12, 12),

    // Oval floors between curved white slabs that sway and swell, accent rings on every slab.

    lv_ribbon: homeKit(ribbonAt, 14, 12),

    // Dark glass prism split by a lit crack, both halves sheared down in steps.

    lv_prism: homeKit(prismAt, 12, 12),

    // Planted balconies that swap corners each floor, trees on the terraces, warm light under the lips.

    lv_skygarden: homeKit(skygardenAt, 12, 12),

    // White bar with ribbon balconies and a cantilevered roof deck with an infinity pool and a glass penthouse.

    lv_infinity: homeKit(infinityAt, 12, 14),

    // Stepped green-terraced residence, three to six steps.

    lv_terrace(x, z, s, st, b, r) {
      const [W, D] = dims(s);
      terraceAt(x, z, W, D, st, r, front(), Math.min(6, 3 + Math.floor(r() * (Math.min(W, D) < 16 ? 2 : 4))));
    },

    // Slim luxury tower with sky gardens and a lit crown.

    lv_skyres(x, z, s, st, b, r) {
      const [W, D] = dims(s);
      skyresAt(x, z, W, D, st, r, front(), b);
    },

    // Walled estate with a lit drive, a fountain court, a house and a pool.

    lv_estate(x, z, s, st, b, r) {
      const [W, D] = dims(s);
      estateAt(x, z, W, D, st, r, front());
    },

    // Luxury apartments on a lot: a stepped bar.

    lv_apartments(x, z, s, st, b, r) {
      const [W, D] = dims(s);
      apartmentsAt(x, z, W, D, st, r, front(), 'stepped');
    },

    // Garden: lawn, promenade lamps, fountain and tree groves.

    lv_garden(x, z, s, st, b, r) {
      const [W, D] = dims(s);
      gardenAt(x, z, W, D, r, front());
    },

    // Fill: a 10 m cell of leftover ground. Smooth noise groups the cells into groves, hedged lawns and
    // open lawn with the odd lamp, so slivers between blocks read as planted ground.

    lv_fill(x, z, s, st, b, r) {
      const [wx, wz] = H.worldOf(x, z), n = vnoise(wx / 90 + 7, wz / 90 + 23);
      H.soil(x, z, s + .5, s + .5, n < .45 ? GARDEN : HEDGE);
      if (n >= .45) {
        for (let k = 2 + Math.floor(r() * 2); k > 0; k--) tree(x + (r() - .5) * s * .8, .3, z + (r() - .5) * s * .8, 6 + r() * 7, r, pick(r, ['broad', 'broad', 'palm', 'fern']));
        if (r() < .5) tree(x + (r() - .5) * s, .3, z + (r() - .5) * s, 2 + r() * 2, r, 'shrub');
      } else if (n >= .3) {
        prop('box', x, .6, z + s * .35, s * .9, 1.2, 1.2, HEDGE);
        tree(x + (r() - .5) * s * .5, .3, z - s * .1, 4 + r() * 3, r, pick(r, ['cypress', 'palm']));
      } else if (r() < .35) tree(x + (r() - .5) * s * .6, .3, z + (r() - .5) * s * .6, 5 + r() * 4, r, 'broad');
      if (r() < .06) lamp(x + s / 2 - 1, z + s / 2 - 1, 4);
    },

    // Marina: a cove with finger piers and moored sailboats, a lamp-lit boardwalk and a yacht club.

    lv_marina(x, z, s, st, b, r) {
      const [W, D] = dims(s), A = axesOf(x, z, W, D, front()), { L, S } = A, box = boxIn(A), gl = glowIn(A);
      const wv = S * .15, wd = S * .65, wc = wv - wd / 2;
      lawn(x, z, W, D);
      box('box', 0, wc, L + 1, wd, .1, .16, WATER);
      box('box', 0, wv + 1.5, L, 3, .1, .5, WOOD);
      for (let u = -L / 2 + 4; u < L / 2 - 2; u += 9) {
        const [px, pz] = A.at(u, wv + 2.6);
        lamp(px, pz, 3.6);
        gl(u, wv - 4, .5, 6, .27, .02, [.25, .14, .06]);
      }
      const n = Math.max(2, Math.floor(L / 10));
      for (let k = 0; k < n; k++) {
        const u = (k + .5) * L / n - L / 2, pl = wd * .55;
        box('box', u, wv - pl / 2, 1.4, pl, .2, .4, WOOD);
        if (r() < .8) { const [bx, bz] = A.at(u + 3, wv - pl * (.3 + .5 * r())); boat(bx, bz, !front()[1], 6 + r() * 4, r); }
      }
      const cl = Math.min(18, L * .35), [cx, cz] = A.at(L / 2 - cl / 2 - 1, S / 2 - S * .1 - 1), [cw, cd] = A.sz(cl, S * .2 - 2);
      bld(cx, cz, cw, cd, 5.5, { ...st, base: dim(CREAM, .9), win: WARM, lit: .7 }, r, { roof: false, skin: SKINS.bands });
      prop('box', cx, 5.8, cz, cw + 2, .3, cd + 2, [.06, .05, .04]);
      if (r() < .6) textSign('YACHT CLUB', ...p3(A, L / 2 - cl / 2 - 1, 4.6, S / 2 - 1), cl * .6, cl * .15, fvRy(front()), dim(GOLD, .8));
    },

    // L-square deck on columns: a raised garden with a holopark, a jogging loop and lit undersides.

    lv_lawnplaza(x, z, s, st, b, r) {
      const [W, D] = dims(s), dy = 10 + 12 * r(), w = W * .92, d = D * .88;
      prop('box', x, .12, z, W, .24, D, [.04, .04, .045]);
      prop('box', x, dy - .6, z, w, 1.2, d, DECK);
      lawn(x, z, w - 2, d - 2, dy);
      for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) {
        if (!i && !j) continue;
        prop('cyl', x + i * w * .35, dy / 2 - .6, z + j * d * .35, 1.6, dy - 1.2, 1.6, [.1, .1, .11]);
        if (r() < .5) pool(x + i * w * .35, z + j * d * .35, 5, [.08, .06, .04]);
      }
      glow(x, dy - 1.25, z, w * .6, .1, .3, dim(WARM, .35));
      for (const sd of [-1, 1]) {
        glow(x, dy + .4, z + sd * (d / 2 - .4), w - 1, .12, .5, dim(ORANGE, .45));
        glow(x + sd * (w / 2 - .4), dy + .4, z, .5, .12, d - 1, dim(ORANGE, .45));
      }
      put(GLOWS.ring, x, dy + .5, z, 14, 1, 14, 0, 0, dim(TEAL, .7));
      put(GLOWS.sphere, x, dy + 4, z, 5, 5, 5, 0, 0, dim(TEAL, .18));
      for (let k = 3 + Math.floor(r() * 3); k > 0; k--) prop('box', x + (r() - .5) * (w - 10), dy + .6, z + (r() - .5) * (d - 10), 3 + r() * 4, .8, 2 + r() * 3, HEDGE);
      for (let k = 5 + Math.floor(r() * 4); k > 0; k--) {
        const px = x + (r() - .5) * (w - 6), pz = z + (r() - .5) * (d - 6);
        if (Math.hypot(px - x, pz - z) > 9) tree(px, dy + .3, pz, 5 + r() * 4, r);
      }
      bld(x + w / 2 - 3, z - d / 2 + 3, 5, 5, dy + 4, glassOf(st, r, .8), r, { roof: false, skin: SKINS.curtain });
    },

    // Levy University block: brick quad, lab box, prefabs, sometimes a student tower.

    lv_campus(x, z, s, st, b, r) {
      const [W, D] = dims(s);
      (Math.min(W, D) < 22 ? hallAt : campusAt)(x, z, W, D, st, r, front(), r() < .3 * b);
    },

    // White rib cage round a tapering glass drum, closed over a lantern or opened like petals.

    lv_ribspire(x, z, s, st, b, r) { const [W, D] = dims(s); ribspireAt(x, z, W, D, st, r, front(), b); },

    // Fin-faced needle with corner piers, lit setbacks and a cone, pyramid or lantern crown.

    lv_pinnacle(x, z, s, st, b, r) { const [W, D] = dims(s); pinnacleAt(x, z, W, D, st, r, front(), b); },

    // One or two ministry slabs behind a white palace on V piloti, a bowl and a dome on its roof.

    lv_ministry(x, z, s, st, b, r) { const [W, D] = dims(s); ministryAt(x, z, W, D, st, r, front(), b); },

    // Corazón y Alma: colour-washed flats over a shop arcade, balconies, miradores, a tile roof or a terrace.

    lv_corazon(x, z, s, st, b, r) { const [W, D] = dims(s); corazonAt(x, z, W, D, st, r, front()); },

    // Museum, gallery or concert hall: a rib fan, barrel vaults or a saucer, on a forecourt with banners.

    lv_culture(x, z, s, st, b, r) { const [W, D] = dims(s); cultureAt(x, z, W, D, st, r, front()); },

    // Petition bureau on piloti with sunshades, a council drum, a queue canopy and autokiosks.

    lv_bureau(x, z, s, st, b, r) { const [W, D] = dims(s); bureauAt(x, z, W, D, st, r, front()); },

    // Luxury arcologies: hanging-garden terraces, linked towers with skybridges, a mega-frame vertical village.

    lv_hanging(x, z, s, st, b, r) { const [W, D] = dims(s); hangingAt(x, z, W, D, st, r, front(), b); },
    lv_twinarc(x, z, s, st, b, r) { const [W, D] = dims(s); twinAt(x, z, W, D, st, r, front(), b); },
    lv_village(x, z, s, st, b, r) { const [W, D] = dims(s); villageAt(x, z, W, D, st, r, front(), b); },
  };

  // Text facing the front vector.

  function fvRy([fx, fz]) { return Math.atan2(fx, fz); }

  // On the city map each sub-area picks from its own list by lot size: under 16 m, 16-30 m, over 30 m.
  // Lots on the park field become gardens. The showcase has no frame and builds every kit as named.

  const SIZE = s => s < 16 ? 0 : s < 30 ? 1 : 2;
  const LUXE = ['lv_stackbox', 'lv_twist', 'lv_ribbon', 'lv_prism', 'lv_skygarden', 'lv_infinity'];
  const ARCO = ['lv_hanging', 'lv_twinarc', 'lv_village'];
  const ALLOW = {
    Downtown: [
      ['lv_terrace', 'lv_terrace', 'lv_villa', 'lv_towerhouse', 'lv_deco', 'lv_colonial', 'lv_garden', 'lv_skyres', 'lv_corazon'],
      [...LUXE, 'lv_skyres', 'lv_apartments', 'lv_terrace', 'lv_garden', 'lv_corazon', 'lv_bureau', 'lv_pinnacle', 'lv_hanging', 'lv_twinarc'],
      [...LUXE, 'lv_govarc', 'lv_sailtower', 'lv_gardenring', 'lv_ziggurat', 'lv_skyres', 'lv_ribspire', 'lv_pinnacle', 'lv_ministry', 'lv_culture', ...ARCO],
    ],
    Lakeside: [
      ['lv_villa', 'lv_villa', 'lv_colonial', 'lv_colonial', 'lv_deco', 'lv_cascade', 'lv_towerhouse', 'lv_pavilion', 'lv_terrace'],
      ['lv_villa', 'lv_colonial', 'lv_deco', 'lv_pavilion', 'lv_brutal', 'lv_cascade', 'lv_towerhouse', 'lv_lodge', 'lv_terrace', 'lv_hanging'],
      ['lv_estate', 'lv_estate', 'lv_mansion', 'lv_mansion', 'lv_lodge', 'lv_marina', 'lv_colonial', 'lv_pavilion', 'lv_brutal', 'lv_culture', ...ARCO],
    ],
    'Levy University': [
      [...LUXE, 'lv_villa', 'lv_towerhouse', 'lv_campus', 'lv_campus', 'lv_corazon'],
      [...LUXE, 'lv_terrace', 'lv_skyres', 'lv_campus', 'lv_campus', 'lv_culture', 'lv_corazon'],
      [...LUXE, 'lv_lawnplaza', 'lv_skyres', 'lv_campus', 'lv_campus', 'lv_culture', 'lv_ribspire'],
    ],
  };
  const route = (name, x, z, s, r) => {
    if (!H.frame() || name === 'lv_garden' || name === 'lv_fill') return K[name];
    if (parkField(x, z) > PARK_T) return K.lv_garden;
    const ok = ALLOW[area(x, z)]?.[SIZE(s)];
    return ok ? K[pick(r, ok)] : K[name];
  };
  const kits = {};
  for (const name of Object.keys(K)) kits[name] = (x, z, s, st, b, r) => route(name, x, z, s, r)(x, z, s, st, b, r);

  LIB = { kits, area, axesOf, boxIn, glowIn, p3, lawn, lamp, tree, boat, reflect, glassOf, mansionAt, villaAt, campusAt, roofKit, front, pick, dim, fvRy,
    colonialAt, decoAt, towerAt, cascadeAt, luxe: [stackAt, twistAt, ribbonAt, prismAt, skygardenAt, infinityAt], civic: [corazonAt, corazonAt, bureauAt, cultureAt],
    corazonAt, cultureAt,
    terraceAt, skyresAt, gardenAt, estateAt, apartmentsAt, iconAt, fitRect, fringe, shore,
    C: { GARDEN, LAWN, HEDGE, WATER, DECK, STONE, WOOD, TILE, CREAM, BRICK, GRANITE, SILVER, WHITE, WARM, ORANGE, TEAL, GOLD, ROSE, COLD, POLICE } };
  return LIB;
}

export function kits(H) { return lib(H).kits; }

export const tiers = {
  'laguna-velasco': {
    0: ['lv_villa', 'lv_villa', 'lv_terrace', 'lv_skyres', 'lv_campus', 'lv_corazon', 'lv_corazon', 'lv_pinnacle'],
    1: ['lv_mansion', 'lv_villa', 'lv_terrace', 'lv_skyres', 'lv_marina', 'lv_ziggurat', 'lv_lawnplaza', 'lv_campus', 'lv_gardenring', 'lv_corazon', 'lv_culture', 'lv_bureau'],
    2: ['lv_govarc', 'lv_sailtower', 'lv_gardenring', 'lv_ziggurat', 'lv_lawnplaza', 'lv_campus', 'lv_mansion', 'lv_ribspire', 'lv_ministry', 'lv_culture', 'lv_bureau'],
    3: ['lv_govarc', 'lv_govarc', 'lv_sailtower', 'lv_sailtower', 'lv_gardenring', 'lv_ribspire', 'lv_ribspire', 'lv_pinnacle', 'lv_ministry'],
  },
};

// ---------- block kits ----------

export function blocks(H) {
  const { SKINS, bld, glow, prop, pool, beam, grammarTowerBody } = H;
  const L = lib(H), { C, axesOf, boxIn, glowIn, p3, lawn, lamp, tree, boat, reflect, glassOf, mansionAt, villaAt, campusAt, terraceAt, skyresAt, gardenAt, estateAt, apartmentsAt, iconAt, fitRect, fringe, shore, front, dim, pick,
    colonialAt, decoAt, towerAt, cascadeAt, luxe, civic, corazonAt, cultureAt } = L;

  const B = {
    // Civic arcology campus: twin white towers joined by skybridges, a long reflecting pool, allées and a raised jogging loop.

    lv_civic(x, z, w, d, st, r) {
      const A = axesOf(x, z, w, d, front()), { L: Lu, S } = A, gl = glowIn(A);
      lawn(x, z, w, d);
      const h = st.h1 * (3 + 1.5 * r()), t1 = [-Lu * .18, -S * .18, Math.min(38, Lu * .3), Math.min(30, S * .3)], t2 = [Lu * .24, -S * .2, Math.min(26, Lu * .22), Math.min(26, S * .26)];
      for (const [u, v, lu, lv, th, plan] of [[...t1, h, 'rect'], [...t2, h * (.55 + .2 * r()), 'oct']]) {
        const [px, pz] = A.at(u, v), [bw, bd] = A.sz(lu, lv);
        grammarTowerBody(px, pz, bw, bd, th, glassOf(st, r, .5), r, { plan, skirt: 'podium', skin: SKINS.curtain, flank: 'none', profile: 'setback', crown: plan === 'rect' ? 'ring' : 'helipad' });
      }
      for (const k of [.22, .4]) {
        const [px, pz] = A.at((t1[0] + t2[0]) / 2, -S * .19), [bw, bd] = A.sz(t2[0] - t1[0] - 10, 5);
        bld(px, pz, bw, bd, 5, glassOf(st, r, .9), r, { y0: h * k, roof: false, skin: SKINS.curtain, glow: .3 });
      }
      reflect(A, 0, S * .22, Lu * .55, S * .14);
      for (const sd of [-1, 1]) for (let k = 0; k < 6; k++) {
        const [px, pz] = A.at((k - 2.5) * Lu * .1, S * .22 + sd * (S * .07 + 4));
        tree(px, .3, pz, 8 + r() * 3, r, 'cypress');
      }

      // Raised jogging loop of reflexive concrete: an orange-lit ribbon on posts round the lawn.

      const ru = Lu / 2 - 4, rv = S / 2 - 4, ring = [[-ru, -rv], [ru, -rv], [ru, rv], [-ru, rv]];
      for (let k = 0; k < 4; k++) {
        const a = ring[k], c = ring[(k + 1) % 4];
        beam(p3(A, a[0], 5, a[1]), p3(A, c[0], 5, c[1]), 1.2, [.12, .12, .12]);
        beam(p3(A, a[0], 5.7, a[1]), p3(A, c[0], 5.7, c[1]), .2, dim(C.ORANGE, .5), 'glow');
        for (let q = 0; q < 1; q += 16 / Math.hypot(c[0] - a[0], c[1] - a[1])) {
          const [px, pz] = A.at(a[0] + (c[0] - a[0]) * q, a[1] + (c[1] - a[1]) * q);
          prop('cyl', px, 2.5, pz, .6, 5, .6, [.1, .1, .1]);
        }
      }
      for (const sd of [-1, 1]) { lamp(...A.at(sd * Lu * .3, S * .42)); lamp(...A.at(sd * Lu * .3, -S * .42)); }
      gl(0, S / 2 - 1, 16, .3, .2, 1.2, dim(C.GOLD, .3));
    },

    // Channel estate: two channels cut the block into islands of mansions, villas and mid-rises, with bridges, jetties and boats.

    lv_channels(x, z, w, d, st, r) {
      const fv = front(), A = axesOf(x, z, w, d, fv), { L: Lu, S } = A, box = boxIn(A), gl = glowIn(A);
      const cw = 10 + 4 * r(), cu = (r() - .5) * Lu * .3, cv = (r() - .5) * S * .2;
      box('box', 0, cv, Lu + 4, cw, .1, .16, C.WATER);
      box('box', cu, 0, cw, S + 4, .1, .16, C.WATER);
      for (let k = 0; k < 8; k++) gl((r() - .5) * Lu * .9, cv + (r() - .5) * cw * .6, 4 + r() * 6, .25, .26, .02, [.22, .13, .06]);
      const isl = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
      for (const [su, sv] of isl) {
        const u0 = su < 0 ? -Lu / 2 : cu + cw / 2, u1 = su < 0 ? cu - cw / 2 : Lu / 2, v0 = sv < 0 ? -S / 2 : cv + cw / 2, v1 = sv < 0 ? cv - cw / 2 : S / 2;
        const lu = u1 - u0 - 2, lv = v1 - v0 - 2;
        const [px, pz] = A.at((u0 + u1) / 2, (v0 + v1) / 2), [iw, id] = A.sz(Math.max(lu, 2), Math.max(lv, 2)), ifv = [fv[0] * sv, fv[1] * sv];

        // Islands too small for a mansion take a luxury mid-rise. Slivers stay lawn.

        if (Math.min(lu, lv) < 10) { lawn(px, pz, iw, id); continue; }
        pick(r, lu < 16 || lv < 16 ? luxe : [mansionAt, mansionAt, mansionAt, villaAt, colonialAt])(px, pz, iw, id, st, r, ifv);

        // A jetty and a boat on the main channel.

        const ju = (u0 + u1) / 2 + (r() - .5) * lu * .4, jv = sv < 0 ? cv - cw / 2 : cv + cw / 2;
        box('box', ju, jv - sv * cw * .3, 2.2, cw * .6, .2, .5, C.WOOD);
        const [bx, bz] = A.at(ju + 3.5, cv);
        boat(bx, bz, !!fv[1], 7 + r() * 3, r);
      }

      // Bridges: stone decks with lit rails over both channels.

      for (const [u, v, lu, lv] of [[(cu - Lu / 2) / 2, cv, 6, cw + 4], [(cu + Lu / 2) / 2, cv, 6, cw + 4], [cu, (cv + S / 2) / 2, cw + 4, 6]]) {
        box('box', u, v, lu, lv, 1.2, .6, dim(C.STONE, .8));
        for (const s of [-1, 1]) gl(u + (lu < lv ? s * lu / 2 : 0), v + (lu < lv ? 0 : s * lv / 2), lu < lv ? .2 : lu, lu < lv ? lv : .2, 2.2, .15, dim(C.WARM, .5));
      }
    },

    // Levy quad: a block-scale campus with a student tower and a clock tower in the quad.

    lv_quad(x, z, w, d, st, r) {
      const fv = front(), A = axesOf(x, z, w, d, fv);
      campusAt(x, z, w, d, st, r, fv, true);
      const [px, pz] = A.at(0, -A.S * .05);
      bld(px, pz, 6, 6, 32, { ...st, base: dim(C.BRICK, 1.1), win: C.WARM, lit: .2 }, r, { roof: false, skin: SKINS.sparse });
      bld(px, pz, 6.6, 6.6, 5, { ...st, base: [.07, .07, .08] }, r, { y0: 32, shape: 'pyr', lit: 0, roof: false });
      for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) glow(px + nx * 3.1, 28, pz + nz * 3.1, nx ? .1 : 3, 3, nz ? .1 : 3, dim(C.GOLD, .6));
    },

    // Residence court: two terraced wings step down to the street, a sky residence rises behind, a garden court lies between.

    lv_residence(x, z, w, d, st, r) {
      const fv = front(), A = axesOf(x, z, w, d, fv), { L: Lu, S } = A;
      lawn(x, z, w, d, 0, C.GARDEN);
      for (const sd of [-1, 1]) {
        const [px, pz] = A.at(sd * Lu * .3, S * .14), [bw, bd] = A.sz(Lu * .36, S * .62);
        terraceAt(px, pz, bw, bd, st, r, fv, 5 + Math.floor(r() * 2));
      }
      const [tx, tz] = A.at(0, -S * .3), [tw, td] = A.sz(Lu * .3, S * .34);
      skyresAt(tx, tz, tw, td, st, r, fv, 1.5);
      const [gx, gz] = A.at(0, S * .2), [gw, gd] = A.sz(Lu * .2, S * .55);
      gardenAt(gx, gz, gw, gd, r, fv);
    },

    // Estate block: one estate fills the block, or a long block splits into two estates side by side.

    lv_estate(x, z, w, d, st, r) {
      const fv = front(), A = axesOf(x, z, w, d, fv);
      if (A.L < 64 || r() < .6) { estateAt(x, z, w, d, st, r, fv); return; }
      const split = .38 + .24 * r();
      for (const [u, lu] of [[-A.L / 2 + A.L * split / 2, A.L * split], [A.L * split / 2, A.L * (1 - split)]]) {
        const [px, pz] = A.at(u, 0), [bw, bd] = A.sz(lu - 2, A.S);
        estateAt(px, pz, bw, bd, st, r, fv);
      }
    },

    // Luxury apartment block.

    lv_apartments(x, z, w, d, st, r) {
      apartmentsAt(x, z, w, d, st, r, front());
    },

    // Luxury row: the block splits into one to three parcels along the street, and deep blocks into a front and a back row.
    // Each parcel takes a luxury mid-rise or a kit of its sub-area: civic kits Downtown, villas and a culture hall in Lakeside,
    // arcade flats and a culture hall at Levy. Back parcels face the far street.

    lv_luxe(x, z, w, d, st, r) {
      const fv = front(), A = axesOf(x, z, w, d, fv), { L: Lu, S } = A, nu = Math.max(1, Math.min(3, Math.floor(Lu / 20))), nv = S > 44 ? 2 : 1;
      const sub = H.frame() && L.area(x, z), mix = sub === 'Downtown' ? [...luxe, ...civic]
        : sub === 'Lakeside' ? [...luxe, colonialAt, decoAt, towerAt, cultureAt]
        : sub ? [...luxe, corazonAt, cultureAt] : luxe;
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
        const sv = nv > 1 && !j ? -1 : 1, [px, pz] = A.at((i + .5) * Lu / nu - Lu / 2, (j + .5) * S / nv - S / 2), [pw, pd] = A.sz(Lu / nu - .5, S / nv - .5);
        pick(r, mix)(px, pz, pw, pd, st, r, [fv[0] * sv, fv[1] * sv]);
      }
    },

    // Rare modernist tower. The router hands it out; named directly it picks a random form.

    lv_icon(x, z, w, d, st, r, form) {
      iconAt(x, z, w, d, st, r, front(), form ?? pick(r, ['twist', 'cantilever', 'stack', 'sail']));
    },

    // Park block: groves, a fountain plaza, promenades with lamps and a lit glass pavilion cafe.

    lv_park(x, z, w, d, st, r) {
      const fv = front(), A = axesOf(x, z, w, d, fv), { L: Lu, S } = A, pu = Lu * .3, pv = -S * .3;
      gardenAt(x, z, w, d, r, fv, [pu, pv, 11, 8]);
      const [px, pz] = A.at(pu, pv), [bw, bd] = A.sz(14, 9);
      bld(px, pz, bw, bd, 4.5, { ...st, base: [.1, .11, .12], win: C.WARM, lit: 1, grime: 0 }, r, { roof: false, kibble: false, skin: SKINS.curtain, glow: .4 });
      prop('box', px, 4.7, pz, bw + 3, .4, bd + 3, dim(C.STONE, .9));
      pool(px, pz, 10, [.1, .065, .03]);
    },
  };

  // Blocks follow the sub-area. Estates dominate Lakeside, apartments and civic courts Downtown, the quad and luxury rows at Levy.
  // Every builder gets the largest rectangle that fits inside the block polygon, so nothing spills onto streets.
  // Up to seven icon towers, at least 320 m apart, one form each in turn. Downtown and reservoir-edge blocks are likely picks; other Lakeside blocks are rare ones.

  const ROUTE = {
    Downtown: ['lv_civic', 'lv_residence', 'lv_apartments', 'lv_apartments', 'lv_apartments', 'lv_estate', 'lv_estate', 'lv_park', 'lv_luxe'],
    Lakeside: ['lv_estate', 'lv_estate', 'lv_estate', 'lv_estate', 'lv_estate', 'lv_apartments', 'lv_apartments', 'lv_channels', 'lv_luxe', 'lv_park'],
    'Levy University': ['lv_quad', 'lv_luxe', 'lv_luxe', 'lv_apartments', 'lv_estate', 'lv_park'],
  };

  // Icon picks keep to the build order of the blocks, so each city build starts them afresh.
  // ponytail: the picks depend on build order. Streamed tiles need them chosen in the city-wide plan.

  // Count, spacing and shore reach are 1× values scaled with the map, so icons stay as dense as at 1×.

  const ICONS = [], FORMS = ['twist', 'sail', 'cantilever', 'stack'], KM = MAP.scale / 3.6;
  let built = null;
  const icon = (x, z, w, d, r) => {
    if (built !== H.build()) { built = H.build(); ICONS.length = 0; }
    const [wx, wz] = H.worldOf(x, z);
    const prime = L.area(x, z) === 'Downtown' || shore(x, z, Math.max(w, d) / 2 + 110 * KM);
    const ok = ICONS.length < 7 * KM * KM && Math.min(w, d) >= 34 && L.area(x, z) !== 'Levy University'
      && ICONS.every(p => Math.hypot(p[0] - wx, p[1] - wz) > 320 * KM) && r() < (prime ? .7 : .1);
    if (!ok) return null;
    const form = FORMS[ICONS.length % FORMS.length];
    ICONS.push([wx, wz, form]);
    return form;
  };
  return Object.fromEntries(Object.entries(B).map(([name, fn]) => [name, { zone: 'laguna-velasco', build(x, z, w, d, st, r) {
    if (!H.frame()) { B[name](x, z, w, d, st, r); return; }
    const R = fitRect(x, z, w, d, 2), [fx, fz, fw, fd] = R;
    fringe(x, z, w, d, R, r);
    if (Math.min(fw, fd) < 24) {
      const m = Math.min(fw, fd), k = r();
      if (m >= 14 && k < .4) pick(r, [villaAt, colonialAt, decoAt, towerAt, cascadeAt, ...luxe])(fx, fz, fw, fd, st, r, front());
      else if (m >= 14 && k < .6) terraceAt(fx, fz, fw, fd, st, r, front(), 3);
      else if (m > 8) gardenAt(fx, fz, fw, fd, r, front());
      return;
    }
    const form = icon(fx, fz, fw, fd, r);
    if (form) { B.lv_icon(fx, fz, fw, fd, st, r, form); return; }

    // Channels need a block of 70 m, or the islands come out too small to build on.

    const list = ROUTE[L.area(x, z)], k = list ? pick(r, list) : name;
    B[k === 'lv_channels' && Math.min(fw, fd) < 70 ? 'lv_luxe' : k](fx, fz, fw, fd, st, r);
  } }]));
}

// ---------- landmarks ----------

export function landmarks(H) {
  const { GLOWS, PROPS, SKINS, bld, glow, prop, put, pool, beam, textSign, helipad, beacon, flickerGlow } = H;
  const HOPPERS = [], HOP = {}, HOP_O = new H.THREE.Object3D(), HOP_C = new H.THREE.Color();
  const L = lib(H), { C, axesOf, boxIn, glowIn, p3, lawn, lamp, tree, reflect, front, dim, fvRy } = L;

  // A block point toward a map-px target, in the landmark's local frame.

  const localOf = ([mu, mv]) => {
    const f = H.frame(), X = (mu - 680) * MAP.scale - f.tx, Z = (mv - 390) * MAP.scale - f.tz;
    return [X * f.c - Z * f.s, X * f.s + Z * f.c];
  };

  // Cold security light on a pole.

  const secLight = (x, z, h = 7) => {
    prop('cyl', x, h / 2, z, .25, h, .25, [.06, .06, .07]);
    glow(x, h + .2, z, .7, .35, .7, dim(C.COLD, .9));
    pool(x, z, 7, [.07, .08, .1]);
  };

  return {
    // City Hall: a silver octagonal tower in a ring of office blocks, skywalks, hopper garages and security lights.

    lv_cityhall: { at: [690, 918], label: 'City Hall', minSide: 60, labelY: 270, build(x, z, w, d, st, r) {
      const A = axesOf(x, z, w, d, front()), { L: Lu, S } = A, gl = glowIn(A);
      const silver = { ...st, base: C.SILVER, win: [.8, .9, 1], lit: .5 }, office = { ...st, base: dim(C.WHITE, .9), win: [.78, .9, 1], lit: .4 };
      lawn(x, z, w, d);
      prop('box', x, .3, z, w * .5, .4, d * .5, [.09, .09, .1]);
      let y = 0, rad = Math.min(Lu, S) * .17;
      for (const [sh, k] of [[90, 1], [70, .82], [50, .64], [30, .46]]) {
        bld(x, z, rad * 2 * k, rad * 2 * k, sh, silver, r, { y0: y, shape: 'oct', roof: false, skin: SKINS.fins, glow: .45 });
        y += sh;
        put(GLOWS.ring, x, y + .3, z, rad * 2.2 * k, 1, rad * 2.2 * k, 0, 0, dim(C.COLD, .7));
      }
      prop('cone', x, y + 20, z, 3, 40, 3, [.3, .32, .35]);
      beacon(x, y + 40.5, z, r);

      // Ring of offices and the skywalks that tie them to the tower.

      for (let k = 0; k < 6; k++) {
        const a = k * Math.PI / 3 + Math.PI / 6, ox = Math.cos(a) * Math.min(Lu, S) * .36, oz = Math.sin(a) * Math.min(Lu, S) * .36, oh = 26 + 22 * r();
        bld(x + ox, z + oz, 16, 16, oh, office, r, { roof: false, skin: SKINS.grid });
        prop('box', x + ox, oh + 1, z + oz, 6, 2, 6, [.1, .1, .11]);
        for (const sy of [14, oh - 6]) {
          beam([x + ox * .78, sy, z + oz * .78], [x + ox * .3, sy, z + oz * .3], 3, [.14, .15, .17]);
          beam([x + ox * .78, sy - 1.6, z + oz * .78], [x + ox * .3, sy - 1.6, z + oz * .3], .2, dim(C.COLD, .6), 'glow');
        }
      }

      // Municipal hopper garage with pads, at the back.

      const [gx, gz] = A.at(0, -S / 2 + 9), [gw, gd] = A.sz(Lu * .6, 14);
      bld(gx, gz, gw, gd, 10, office, r, { roof: false, skin: SKINS.bands, lit: .55 });
      for (const k of [-1, 0, 1]) { const [hx, hz] = A.at(k * Lu * .18, -S / 2 + 9); helipad(hx, hz, 10, 10, r); }

      // Front steps, name, flags and the security perimeter.

      textSign('CIUDAD DE NUEVO ANGELES', ...p3(A, 0, 7, S / 2 - 6), 30, 3.4, fvRy(front()), dim(C.GOLD, .9));
      for (let k = -2; k <= 2; k++) { const [px, pz] = A.at(k * 5, S / 2 - 3); prop('cyl', px, 7, pz, .2, 14, .2, [.2, .2, .2]); glow(px + .9, 13, pz, 1.6, 1, .1, dim(k % 2 ? C.TEAL : C.GOLD, .5)); }
      for (let k = 0; k < 8; k++) { const [px, pz] = A.at((k % 4 - 1.5) * Lu * .3, (k < 4 ? 1 : -1) * (S / 2 - 1.5)); secLight(px, pz); }
      for (const s of [-1, 1]) { gl(0, s * (S / 2 - .5), Lu - 2, .2, .4, .3, dim(C.COLD, .3)); gl(s * (Lu / 2 - .5), 0, .2, S - 2, .4, .3, dim(C.COLD, .3)); }
      for (let k = 0; k < 6; k++) { const a = k * 1.05; tree(x + Math.cos(a) * rad * 1.9, .3, z + Math.sin(a) * rad * 1.9, 6 + r() * 3, r, 'cypress'); }
      return { face: front() };
    } },

    // NAPD headquarters: a granite monolith on a pier out in the reservoir, hopper launch tubes at mid height.
    // The pier runs straight out along the block axis that points most toward the lake, 100 m at 1× and scaled with the map.

    lv_napd: { at: [699, 953], label: 'NAPD Headquarters', minSide: 46, labelY: 240, build(x, z, w, d, st, r) {
      const [lx, lz] = localOf([719, 953]), ax = Math.abs(lx) > Math.abs(lz);
      const ux = ax ? Math.sign(lx) : 0, uz = ax ? 0 : Math.sign(lz), edge = (ax ? w : d) / 2;
      const MW = 40, MD = 40, P = 64, H1 = 70, H2 = 34, H3 = 78, want = edge + 100 * MAP.scale / 3.6 + P / 2;
      const mx = ux * want, mz = uz * want, top = 4 + H1 + H2 + H3;
      const gran = { ...st, base: C.GRANITE, win: [.7, .82, 1], lit: .12, grime: .3 }, deck = { ...st, base: dim(C.GRANITE, .8), win: dim(C.POLICE, .7), lit: .7 };

      // Pier platform with lit edges, then the body in three bands: granite, the recessed launch deck, granite.

      prop('box', mx, 2, mz, P, 4, P, [.06, .06, .065]);
      for (const s of [-1, 1]) { glow(mx + s * (P / 2 + .1), 4.1, mz, .2, .3, P, dim(C.COLD, .5)); glow(mx, 4.1, mz + s * (P / 2 + .1), P, .3, .2, dim(C.COLD, .5)); }
      for (const [cx, cz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) secLight(mx + cx * (P / 2 - 3), mz + cz * (P / 2 - 3), 6);
      pool(mx, mz, 45, dim(C.POLICE, .05));
      bld(mx, mz, MW + 6, MD + 6, 6, gran, r, { y0: 4, roof: false, lit: 0 });
      bld(mx, mz, MW, MD, H1, gran, r, { y0: 4, roof: false, skin: SKINS.sparse });
      bld(mx, mz, MW - 8, MD - 8, H2, deck, r, { y0: 4 + H1, roof: false, skin: SKINS.bands, glow: .3 });
      bld(mx, mz, MW, MD, H3, gran, r, { y0: 4 + H1 + H2, roof: false, skin: SKINS.sparse });
      for (const y of [4 + H1, 4 + H1 + H2]) prop('box', mx, y, mz, MW + 1, 1.2, MD + 1, [.05, .05, .055]);
      bld(mx, mz, MW * .6, MD * .6, 12, gran, r, { y0: top, roof: false, skin: SKINS.fins });
      prop('cyl', mx, top + 12 + 15, mz, .8, 30, .8, [.12, .12, .13]);
      beacon(mx, top + 42, mz, r);
      for (const s of [-1, 1]) helipad(mx + s * 6, mz - s * 6, 9, top + 12, r);

      // Vertical plascrete ribs on the granite bands, and the name high on every face.

      for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const out = MW / 2 + .4, ry = Math.atan2(nx, nz);
        for (const k of [-1.5, -.5, .5, 1.5]) for (const [y0, h] of [[4, H1], [4 + H1 + H2, H3]]) {
          prop('box', mx + nx * out - nz * k * MW * .25, y0 + h / 2, mz + nz * out + nx * k * MW * .25, nx ? .8 : 1.4, h, nx ? 1.4 : .8, [.05, .05, .055]);
        }
        textSign('NAPD', mx + nx * (out + .5), top - 14, mz + nz * (out + .5), MW * .55, MW * .14, ry, dim(C.POLICE, .7));
      }

      // Launch tubes: three ports per face in the deck band. Hoppers launch from them and climb away over the lake.

      for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const out = (MW - 8) / 2, ry = Math.atan2(nx, nz), len = 6;
        for (let k = -1; k <= 1; k++) {
          const ty = 4 + H1 + H2 / 2, al = k * MW * .28;
          const bx = mx + nx * (out + len / 2) - nz * al, bz = mz + nz * (out + len / 2) + nx * al;
          prop('cyl', bx, ty, bz, 6, len, 6, [.09, .09, .1], ry, Math.PI / 2);
          put(GLOWS.ring, bx + nx * len / 2, ty, bz + nz * len / 2, 6.2, 1, 6.2, ry, Math.PI / 2, dim(C.COLD, 1.1));
          glow(bx + nx * (len / 2 - .3), ty, bz + nz * (len / 2 - .3), nx ? .2 : 4.4, 4.4, nz ? .2 : 4.4, dim(C.POLICE, .6));
          for (let j = 0; j < 2; j++) HOPPERS.push({ x: bx + nx * len / 2, z: bz + nz * len / 2, y: ty, nx, nz, k: k || (j ? 1 : -1), ph: r() * .5 + j * .5, sp: .05 + r() * .02 });
        }
      }

      // Hoppers get their own meshes in the landmark group, because shared instances are frozen into tiles after the build.
      // On a relief the group stands at the shore block's ground, and the meshes move to the lake's level under the pier.

      const n = HOPPERS.length, T = H.THREE, wet = RELIEF ? lakeLevel(...H.worldOf(mx, mz)) - .12 - H.decor.position.y : 0;
      HOP.body = new T.InstancedMesh(PROPS.box.geometry, PROPS.box.material, n);
      HOP.light = new T.InstancedMesh(GLOWS.sphere.geometry, GLOWS.sphere.material, n * 2);
      for (let i = 0; i < n; i++) {
        HOP.body.setColorAt(i, HOP_C.setRGB(.08, .09, .11));
        HOP.light.setColorAt(i * 2, HOP_C.setRGB(...dim(C.POLICE, 1.4)));
        HOP.light.setColorAt(i * 2 + 1, HOP_C.setRGB(1.8, .15, .15));
      }
      for (const m of [HOP.body, HOP.light]) { m.userData.noTile = true; m.frustumCulled = false; m.position.y = wet; H.decor.add(m); }

      // Causeway from the shore annex to the pier, square to both, with lit rails and pylons.

      const sx0 = ux * (edge - 4), sz0 = uz * (edge - 4), ex = mx - ux * P / 2, ez = mz - uz * P / 2;
      beam([sx0, 3, sz0], [ex, 3, ez], 9, [.08, .08, .09]);
      for (const s of [-1, 1]) beam([sx0 + uz * s * 4.2, 4.2, sz0 + ux * s * 4.2], [ex + uz * s * 4.2, 4.2, ez + ux * s * 4.2], .2, dim(C.COLD, .6), 'glow');
      for (let t = .1; t < 1; t += .15) prop('box', sx0 + (ex - sx0) * t, 1, sz0 + (ez - sz0) * t, ax ? 2 : 8, 2, ax ? 8 : 2, [.05, .05, .055]);
      prop('box', x, .3, z, w, .4, d, [.06, .06, .065]);
      bld(x - ux * w * .15, z - uz * d * .15, ax ? w * .45 : w * .6, ax ? d * .6 : d * .45, 16, gran, r, { roof: false, skin: SKINS.bands, lit: .3 });
      glow(sx0 * .95, 2, sz0 * .95, 3, 3, 3, dim(C.POLICE, .6));
      for (const [px, pz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) secLight(x + px * (w / 2 - 2), z + pz * (d / 2 - 2), 9);
      helipad(x - uz * w * .28 + ux * w * .2, z + ux * d * .28 + uz * d * .2, 12, 0, r);
      return [mx, mz];
    }, update(t) {

      // Each hopper leaves its port, swings out to one side and climbs; it shrinks away near the end of the loop.

      HOPPERS.forEach((q, i) => {
        const f = (t * q.sp + q.ph) % 1, o = f * f * 520, lat = q.k * f * f * f * 220, y = q.y + f * f * 160;
        const hx = q.nx * 1040 * f - q.nz * 660 * q.k * f * f, hz = q.nz * 1040 * f + q.nx * 660 * q.k * f * f;
        const lx = q.x + q.nx * o - q.nz * lat, lz = q.z + q.nz * o + q.nx * lat, s = f > .85 ? (1 - f) / .15 : Math.min(1, f * 30);
        const ry = Math.atan2(hx, hz), fx = Math.sin(ry), fz = Math.cos(ry);
        HOP_O.rotation.set(0, ry, 0);
        HOP_O.position.set(lx, y, lz); HOP_O.scale.set(2.2 * s, 1 * s, 4.4 * s); HOP_O.updateMatrix(); HOP.body.setMatrixAt(i, HOP_O.matrix);
        HOP_O.position.set(lx + fx * 2.3 * s, y + .3 * s, lz + fz * 2.3 * s); HOP_O.scale.setScalar(1.1 * s); HOP_O.updateMatrix(); HOP.light.setMatrixAt(i * 2, HOP_O.matrix);
        HOP_O.position.set(lx - fx * 2.3 * s, y, lz - fz * 2.3 * s); HOP_O.scale.setScalar(.8 * s); HOP_O.updateMatrix(); HOP.light.setMatrixAt(i * 2 + 1, HOP_O.matrix);
      });
      if (HOP.body) HOP.body.instanceMatrix.needsUpdate = HOP.light.instanceMatrix.needsUpdate = true;
    } },

    // Nuevo Angeles Opera House: an Incan step pyramid with gold terraces, a glowing stair and a glass crown hall.

    lv_opera: { at: [668, 900], label: 'Opera House', minSide: 50, labelY: 110, build(x, z, w, d, st, r) {
      const A = axesOf(x, z, w, d, front()), { L: Lu, S } = A, gl = glowIn(A);
      const os = { ...st, base: dim([.22, .18, .14], 1), win: C.GOLD.map(c => c * .7), lit: .12 };
      lawn(x, z, w, d);
      prop('box', x, .3, z, w * .9, .4, d * .9, [.1, .09, .08]);
      let lu = Lu * .78, lv = S * .7, y = 0;
      const n = 8, v0 = -S * .04;
      for (let k = 0; k < n; k++) {
        const sh = 6, [px, pz] = A.at(0, v0), [bw, bd] = A.sz(lu, lv);
        bld(px, pz, bw, bd, sh, os, r, { y0: y, roof: false, skin: SKINS.bands });
        y += sh;
        for (const s of [-1, 1]) {
          gl(0, v0 + s * (lv / 2 + .1), lu * .98, .2, y - .3, .3, dim(C.GOLD, .55));
          gl(s * (lu / 2 + .1), v0, .2, lv * .98, y - .3, .3, dim(C.GOLD, .4));
        }
        lu -= Lu * .07; lv -= S * .065;
      }

      // Grand stair up the front face, trapezoid portals at the foot.

      const fv0 = v0 + S * .35 + 2, ftop = v0 + (lv + S * .065) / 2;
      beam(p3(A, 0, .5, fv0 + 6), p3(A, 0, y - 1, ftop), 9, [.16, .13, .1]);
      for (const s of [-1, 1]) beam(p3(A, s * 4.8, 1.6, fv0 + 6), p3(A, s * 4.8, y, ftop), .3, dim(C.GOLD, .8), 'glow');
      for (const s of [-2, -1, 1, 2]) {
        const [px, pz] = A.at(s * Lu * .14, fv0 + .3), [pw, pd] = A.sz(4, .3);
        glow(px, 3, pz, pw, 6, pd, dim(C.WARM, .8));
        glow(px, 6.4, pz, pw * .6, .8, pd, dim(C.WARM, .8));
      }

      // Glass crown hall with a rose halo.

      const [px, pz] = A.at(0, v0), [cw, cd] = A.sz(lu * .9, lv * .9);
      bld(px, pz, cw, cd, 12, { ...st, base: [.2, .17, .2], win: C.ROSE, lit: .7 }, r, { y0: y, roof: false, skin: SKINS.curtain, glow: .4 });
      put(GLOWS.ring, px, y + 13, pz, Math.max(cw, cd) * 1.3, 1, Math.max(cw, cd) * 1.3, 0, 0, dim(C.ROSE, .8));
      bld(px, pz, cw * 1.05, cd * 1.05, 6, { ...st, base: [.1, .09, .08] }, r, { y0: y + 12, shape: 'pyr', lit: 0, roof: false });

      // Plaza: fountain, lamps, trees, name.

      const [fx, fz] = A.at(0, S / 2 - 7);
      prop('cyl', fx, .3, fz, 12, .4, 12, C.WATER);
      put(GLOWS.ring, fx, .6, fz, 12, 1, 12, 0, 0, dim(C.TEAL, .6));
      put(GLOWS.sphere, fx, 1.5, fz, 1.6, 2.4, 1.6, 0, 0, dim(C.TEAL, .5));
      textSign('OPERA NUEVO ANGELES', ...p3(A, 0, 3.5, fv0 + 1.5), 22, 2.8, fvRy(front()), dim(C.GOLD, 1));
      for (let k = -3; k <= 3; k++) if (k) lamp(...A.at(k * Lu * .14, S / 2 - 2));
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const [tx, tz] = A.at(s * (Lu / 2 - 4), (k - 1) * S * .3); tree(tx, .3, tz, 8 + r() * 3, r, 'palm'); }
      return { face: front() };
    } },

    // Federal Courthouse: a squat, heavy granite ziggurat with slit windows, a colonnade and cold uplights.

    lv_courthouse: { at: [640, 945], label: 'Federal Courthouse', minSide: 50, labelY: 90, build(x, z, w, d, st, r) {
      const A = axesOf(x, z, w, d, front()), { L: Lu, S } = A, gl = glowIn(A);
      const cs = { ...st, base: dim([.11, .1, .09], 1), win: [.85, .9, 1], lit: .18, grime: .2 };
      lawn(x, z, w, d);
      let lu = Lu * .82, lv = S * .72, y = 0;
      const v0 = -S * .05;
      for (const [sh, k] of [[16, .86], [13, .84], [11, .8], [9, .78]]) {
        const [px, pz] = A.at(0, v0), [bw, bd] = A.sz(lu, lv);
        bld(px, pz, bw, bd, sh, cs, r, { y0: y, roof: false, skin: SKINS.fins });
        y += sh;
        prop('box', px, y + .3, pz, bw + 1, .6, bd + 1, [.09, .085, .08]);
        lu *= k; lv *= k;
      }
      const [px, pz] = A.at(0, v0), [tw, td] = A.sz(lu, lv);
      bld(px, pz, tw * .6, td * .6, 8, cs, r, { y0: y, roof: false, skin: SKINS.sparse, lit: .4 });
      for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) beam([px + cx * tw * .42, y, pz + cz * td * .42], [px + cx * tw * .42, y + 60, pz + cz * td * .42], .5, dim(C.COLD, .12), 'glow');

      // Colonnade and steps along the front.

      const fvv = v0 + S * .36;
      for (let k = -5; k <= 5; k++) { const [cx, cz] = A.at(k * Lu * .072, fvv + 1.5); prop('cyl', cx, 7, cz, 1.8, 14, 1.8, [.15, .14, .13]); }
      const [ex, ez] = A.at(0, fvv + 1.5), [ew, ed] = A.sz(Lu * .82, 3);
      prop('box', ex, 14.5, ez, ew, 1.4, ed, [.12, .11, .1]);
      for (let k = 0; k < 4; k++) { const [sx, sz] = A.at(0, fvv + 3.5 + k * 1.2), [sw, sd] = A.sz(Lu * .5, 1.2); prop('box', sx, (4 - k) * .3, sz, sw, (4 - k) * .6, sd, [.13, .12, .11]); }
      gl(0, fvv + .6, Lu * .7, .2, 1, 10, dim(C.COLD, .35));
      textSign('FEDERAL COURTHOUSE', ...p3(A, 0, 16.5, fvv + 3.3), 26, 2.6, fvRy(front()), dim(C.COLD, .7));
      for (let k = -2; k <= 2; k++) if (k) { const [lx, lz] = A.at(k * Lu * .2, S / 2 - 2); secLight(lx, lz, 6); }
      reflect(A, 0, S / 2 - 6, Lu * .4, 3);
      return { face: front() };
    } },
    ...lakeside(H, L),
  };
}
