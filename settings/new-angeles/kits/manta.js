// Manta: the resort coast. Three bands run parallel to the shore, the party Strip, a wall of office towers, then warehouses.
// Lot kits read H.frame() and fall back to an s × s square. In the city a kit swaps itself for the kit of the same rank in its shore band.

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAP } from '../map.js';
import { K } from '../ground.js';
import { talon } from '../landmarks/haas.js';

const MAN_SIGNS = [[1.8, .2, 1.3], [.2, 1.6, 1.5], [.4, .9, 1.8], [1.8, .6, .6]];
const HOTELS = ['PACIFICA', 'SOLARA', 'MAR AZUL', 'THE PEARL', 'OCEANO', 'LA PERLA', 'HALCYON', 'SPONDYLUS', 'MANTARAYA', 'CORAL BAY'];
const CLUBS = ['SYNESTHESIA', 'NOX', 'SUNSET', 'AQUA', 'DEEP END', 'TIDE', 'CLUB 9', 'REEF', 'LUMEN', 'VELVET', 'SALT'];
let M = null;

// ?haas=pearl brings back the old Haas tower.

const PEARL = !!globalThis.location && new URLSearchParams(location.search).get('haas') === 'pearl';
const CORPS = ['HEUREKA', 'I/O SECURE DATA', 'PELE', 'THE BROADSHEET', 'HAAS-BIOROID', 'GENEBRIDGE', 'OCEANUS LABS', 'PACIFIC GENOMICS'];

export function kits(H) {
  const { GLOWS, SKINS, beacon, beam, bld, glow, helipad, holo, lerp, pool, prop, put, puff, sign, stringLights, textSign } = H;
  const pick = (r, a) => a[Math.floor(r() * a.length)];
  const dims = (s, cap = 70) => { const f = H.frame(); return f?.w ? [Math.min(f.w - 2, cap), Math.min(f.d - 2, cap)] : [s, s]; };
  const pal = st => st.signs ?? MAN_SIGNS;
  const dim = (rgb, k) => rgb.map(c => c * k);

  const PEARL = [.3, .31, .34], SAND = [.42, .4, .35], WHITE = [1.3, 1.35, 1.4], WARM = [1.4, .9, .5], POOLC = [.08, .9, 1.1];
  const look = (st, o) => ({ ...st, ...o });

  // A palm: leaning trunk, flat crown and an uplight.

  const palm = (x, z, h, r) => {
    const lean = (r() - .5) * .25, ry = r() * 6.3;
    prop('cyl', x, h / 2, z, .45, h, .45, [.12, .09, .06], ry, lean);
    prop('cone', x + Math.sin(ry) * lean * h * .5, h, z + Math.cos(ry) * lean * h * .5, 6 + r() * 2, 1.4, 6 + r() * 2, [.03, .1, .05], r() * 6);
    glow(x, .3, z, .4, .4, .4, [.9, 1, .7]);
  };

  // Lot frame position in world space, distance to the shore, and the local unit vector toward the sea.

  const toW = (x, z) => {
    const F = H.frame();
    if (!F) return [x, z];
    const dx = x - F.cx, dz = z - F.cz;
    return [(F.tx ?? F.cx) + dx * F.c + dz * F.s, (F.tz ?? F.cz) - dx * F.s + dz * F.c];
  };
  const toL = (wx, wz) => {
    const F = H.frame();
    if (!F) return [wx, wz];
    const dx = wx - (F.tx ?? F.cx), dz = wz - (F.tz ?? F.cz);
    return [F.cx + dx * F.c - dz * F.s, F.cz + dx * F.s + dz * F.c];
  };
  const COAST = H.CITY.coast ?? [];
  const shore = (wx, wz) => {
    let best = { d: Infinity, x: wx, z: wz + 1 };
    for (const line of COAST) for (let i = 0; i + 1 < line.length; i++) {
      const [ax, az] = line[i], [bx, bz] = line[i + 1], ex = bx - ax, ez = bz - az;
      const t = Math.max(0, Math.min(1, ((wx - ax) * ex + (wz - az) * ez) / (ex * ex + ez * ez)));
      const px = ax + ex * t, pz = az + ez * t, d = Math.hypot(wx - px, wz - pz);
      if (d < best.d) best = { d, x: px, z: pz };
    }
    return best;
  };
  const sea = (x, z) => {
    if (!H.frame()) return { d: 30, u: 0, v: 1 };
    const [wx, wz] = toW(x, z), c = shore(wx, wz), [lx, lz] = toL(c.x, c.z), L = Math.hypot(lx - x, lz - z) || 1;
    return { d: c.d, u: (lx - x) / L, v: (lz - z) / L };
  };
  const snap = s => Math.abs(s.u) > Math.abs(s.v) ? { x: Math.sign(s.u), z: 0 } : { x: 0, z: Math.sign(s.v) || 1 };
  const faceIdx = f => f.x > 0 ? 0 : f.x < 0 ? 1 : f.z > 0 ? 2 : 3;
  const ryOf = f => Math.atan2(f.x, f.z);

  // Shore band of a world point: named sub-areas first, then distance from the coast. Docks hold both ends.
  // Band depths are 1× metres times K.

  const band = (wx, wz) => {
    const d = shore(wx, wz).d, py = wz / MAP.scale + 390;
    if ((py < 860 || py > 1268) && d < 110 * K) return 'docks';
    const sub = H.subareaAt(wx, wz);
    if (sub === 'The Strip' || sub === 'Sunken City') return 'strip';
    if (sub === 'Business Subdistrict') return d < 120 * K ? 'wall' : 'business';
    if (sub === 'Warehouse Subdistrict') return 'warehouse';
    return d < 75 * K ? 'strip' : d < 120 * K ? 'wall' : d < 200 * K ? 'business' : 'warehouse';
  };

  // Shop fronts: lit glass with a small neon sign, on face f of a w × d box.

  const shopfront = (x, z, w, d, f, st, r, n = 2) => {
    const span = f.x ? d : w, out = (f.x ? w : d) / 2 + .15;
    for (let k = 0; k < n; k++) {
      const along = ((k + .5) / n - .5) * span * .9, sw = span / n * .8;
      const px = x + f.x * out - f.z * along, pz = z + f.z * out + f.x * along;
      glow(px, 1.8, pz, f.x ? .2 : sw, 3, f.x ? sw : .2, r() < .6 ? [.9, .95, 1] : WARM);
      if (r() < .5) textSign(pick(r, CLUBS), px + f.x * .2, 4.4, pz + f.z * .2, sw * .8, sw * .2, ryOf(f), dim(pick(r, pal(st)), .8));
    }
  };

  // Sculpture-hotel body: twisted slabs, cantilevered blocks or a pearl egg, lit edges, a halo crown.

  const sculpture = (x, z, W, D, h, st, r, mode = r()) => {
    const S = look(st, { base: PEARL.map(c => c * (.9 + .3 * r())), win: [.9, .96, 1], lit: .32 });
    const P = pal(st), accent = pick(r, P);
    let top = h, tw = Math.min(W, D) * .7;
    if (mode < .4) {
      const n = 7 + Math.floor(r() * 6), twist = (r() < .5 ? 1 : -1) * (.08 + r() * .1), sh = h / n;
      for (let k = 0; k < n; k++) {
        const sc = 1 - .25 * Math.abs(k / n - .5);
        bld(x, z, W * .8 * sc, D * .45 * sc, sh - .6, S, r, { y0: k * sh, ry: k * twist, glow: .35, skin: SKINS.bands, roof: false });
        if (k % 2) glow(x, (k + 1) * sh - .3, z, Math.min(W, D) * .3, .2, Math.min(W, D) * .3, dim(accent, .25));
      }
      tw = Math.min(W, D) * .4;
    } else if (mode < .7) {
      const cw = Math.min(W, D) * .45;
      bld(x, z, cw, cw, h, S, r, { glow: .25, skin: SKINS.curtain, roof: false });
      for (let k = 0, n = 3 + Math.floor(r() * 2); k < n; k++) {
        const y = h * (.25 + .6 * k / n), f = H.FACES[Math.floor(r() * 4)], bw = cw * (1.1 + r() * .6), bh = 6 + r() * 8, o = cw * .5;
        const bx = x + f[0] * o, bz = z + f[1] * o;
        bld(bx, bz, f[0] ? bw : cw * .9, f[0] ? cw * .9 : bw, bh, S, r, { y0: y, glow: .5, skin: SKINS.curtain, roof: false });
        glow(bx, y - .2, bz, (f[0] ? bw : cw) * .8, .15, (f[0] ? cw : bw) * .8, dim(accent, .45));
      }
      tw = cw;
    } else {
      const n = 9, R = Math.min(W, D) * .5;
      for (let k = 0; k < n; k++) {
        const t = (k + .5) / n, rad = R * (.45 + .55 * Math.sin(Math.PI * Math.min(1, t * 1.1)));
        bld(x, z, rad * 2, rad * 2 * (D > W ? 1.2 : .85), h / n, S, r, { y0: k * h / n, shape: 'cyl', glow: .3, skin: SKINS.bands, roof: false });
      }
      tw = R * .6;
    }
    put(GLOWS.ring, x, top + 1, z, tw * 1.4, tw * 1.4, tw * 1.4, 0, 0, dim(accent, .9));
    if (r() < .5) beacon(x, top + 2, z, r); else helipad(x, z, Math.min(14, tw), top, r);
    return { top, accent };
  };

  // Lasers from a roof fanning up and out toward the sea. Each one sweeps slowly on its own beat.
  // A position hash drops about a third of them (LASER_SHARE keeps the rest). Every beam still draws its numbers, so the rest of the kit keeps its layout.

  const LASER_SHARE = .68;
  const lasers = (x, y, z, s, n, st, r) => {
    for (let k = 0; k < n; k++) {
      const a = Math.atan2(s.u, s.v) + (r() - .5) * 1.6, L = 140 + r() * 140, e = .25 + r() * .5;
      const h = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453;
      if (h - Math.floor(h) > LASER_SHARE) { pick(r, pal(st)); for (let i = 0; i < 4; i++) r(); continue; }
      H.laser([x, y, z], [x + Math.sin(a) * L * Math.cos(e), y + L * Math.sin(e), z + Math.cos(a) * L * Math.cos(e)], .1, pick(r, pal(st)),
        { sweep: [.3 + r() * .35, .1 + r() * .15, .25 + r() * .5, r() * 6.3] });
    }
  };

  // A yacht moored with lit cabins.

  const yacht = (x, z, len, ry, r) => {
    const w = len * .28, y = -2;
    prop('box', x, y + .6, z, w, 1.4, len, [.55, .56, .58], ry);
    prop('box', x, y + 1.9, z - Math.cos(ry) * len * .05, w * .75, 1.2, len * .5, [.6, .62, .64], ry);
    glow(x, y + 1.9, z, w * .78, .35, len * .3, r() < .7 ? [1.2, 1.15, 1] : [.4, .9, 1.4]);
    if (r() < .4) { prop('cyl', x, y + 8, z, .15, 12, .15, [.4, .4, .4]); glow(x, y + 14, z, .3, .3, .3, [1.6, .2, .2]); }
    if (r() < .35) put(GLOWS.sphere, x, y + .2, z, w * 3, .2, len * 1.2, ry, 0, [.02, .1, .14]);
  };

  // Lot axes facing f: at(u, v) puts a point u across and v toward f. wh(across, forward[, h]) gives a box's w, (h,) d.

  const axes = (x, z, f) => (u, v) => [x + f.x * v - f.z * u, z + f.z * v + f.x * u];
  const whOf = f => (du, dv, h) => { const [w, d] = f.x ? [dv, du] : [du, dv]; return h === undefined ? [w, d] : [w, h, d]; };
  const PASTEL = [[.42, .4, .34], [.3, .4, .36], [.44, .3, .27], [.3, .36, .44], [.44, .32, .36], [.4, .4, .41], [.42, .36, .26]];
  const BONE = [.42, .43, .46];

  // Sail hotel body from y0: a thin white sail on a mast, its curved front edge lit along the sea face. One sail,
  // a convex wing, or twin sails joined by sky decks. Crowned by a spire, a sky pool or a cantilevered pad.

  const sail = (x, z, W, D, h, f, st, r, y0 = 6) => {
    const at = axes(x, z, f), wh = whOf(f), accent = pick(r, pal(st)), n = 16, sh = h / n;
    const fwd = (f.x ? W : D) * .86, wide = f.x ? D : W, mode = r(), twin = mode > .72, th = wide * (twin ? .24 : .4), back = -fwd / 2;
    const curve = t => mode < .4 ? Math.sqrt(1 - t * t) : mode < .72 ? 1 - t ** 1.7 : Math.cos(t * 1.35);
    const S = look(st, { base: BONE.map(c => c * (.9 + .2 * r())), win: [.92, .97, 1], lit: .3 });
    const edge = r() < .5 ? dim(accent, 1.1) : [1.1, 1.15, 1.2];
    for (const side of twin ? [-1, 1] : [0]) {
      const u0 = side * wide * .24;
      let prev = null;
      for (let k = 0; k < n; k++) {
        const dep = Math.max(fwd * curve((k + .5) / n), fwd * .14), [px, pz] = at(u0, back + dep / 2), [bw, bd] = wh(th, dep);
        bld(px, pz, bw, bd, sh, S, r, { y0: y0 + k * sh, skin: SKINS.bands, roof: false, glow: .06 });
        const tip = at(u0, back + dep + .6), p = [tip[0], y0 + (k + .5) * sh, tip[1]];
        if (prev) beam(prev, p, .5, edge, 'glow');
        prev = p;
      }
      const mh = h * (1.12 + .12 * r()), [mx, mz] = at(u0, back - 1.6), [sw, sd] = wh(th * .35, 3);
      prop('box', mx, y0 + mh / 2, mz, sw, mh, sd, [.4, .41, .44]);
      prop('cone', mx, y0 + mh + 7, mz, 1.6, 14, 1.6, [.4, .41, .44]);
      beacon(mx, y0 + mh + 14.5, mz, r);
      const sy = y0 + h * .62, sdep = fwd * curve(.62), sgn = side || 1, [tx, tz] = at(u0 + sgn * (th / 2 + .4), back + sdep * .45);
      if (!twin || side > 0) textSign(pick(r, HOTELS), tx, sy, tz, Math.min(sdep * .7, 30), Math.min(sdep * .7, 30) * .2, ryOf({ x: -f.z * sgn, z: f.x * sgn }), dim(accent, 1.1));
    }
    if (twin) for (let k = 1; k < 4; k++) {
      const y = y0 + h * k / 4.2, dep = fwd * curve(k / 4.2) * .5, [px, pz] = at(0, back + dep / 2), [bw, bd] = wh(wide * .24, dep);
      prop('box', px, y, pz, bw, 1.2, bd, [.36, .37, .4]);
      glow(px, y + 1.6, pz, bw * .96, 2, bd * .9, [.55, .7, .8]);
    }
    const crown = r(), ty = y0 + h;
    if (crown < .35) {
      const [ox, oz] = at(0, back + fwd * .3), [bw, bd] = wh(th * 1.6 + (twin ? wide * .5 : 0), fwd * .55);
      prop('box', ox, ty - 4, oz, bw, 3, bd, [.38, .39, .42]);
      glow(ox, ty - 2.35, oz, bw * .9, .2, bd * .85, dim(POOLC, .8));
    } else if (crown < .7) {
      const u = (twin ? wide * .24 : 0) + th / 2 + 9, [hx, hz] = at(u, back + fwd * .12), [ax, az] = at(u / 2, back + fwd * .12), [aw, ad] = wh(u, 2.4);
      prop('box', ax, ty - 9, az, aw, 1.6, ad, [.36, .37, .4]);
      helipad(hx, hz, 16, ty - 9, r);
    }
    return { top: ty, accent };
  };

  // Balcony tower body from y0: a white elliptical condo tower of the Manta seafront, a curved balcony on every
  // floor that juts further on the sea side. It steps back at the top under a visor fin, a pool deck, a spire or a sky lounge.

  const balconies = (x, z, W, D, h, f, st, r, y0 = 7) => {
    const P = pal(st), accent = pick(r, P), ry = ryOf(f) + (r() - .5) * .6;
    const A = Math.min(W, D) * (.72 + .14 * r()), C = A * (.48 + .22 * r()), step = r() < .6 ? 3.4 : 6.8;
    const S = look(st, { base: r() < .55 ? BONE : pick(r, PASTEL), win: r() < .5 ? [1, .9, .75] : [.88, .96, 1], lit: .42 });
    const rail = r() < .6 ? [.5, .51, .53] : pick(r, PASTEL).map(c => c * 1.2), ox = f.x * .9, oz = f.z * .9;
    const tiers = [[1, h * (.72 + .1 * r())], [.78, h * .9], [.56, h]];
    let y = y0;
    for (const [k, top] of tiers) {
      const a = A * k, c = C * k;
      bld(x, z, a, c, top - y, S, r, { y0: y, shape: 'cyl', ry, skin: SKINS.bands, roof: false, glow: .2 });
      for (let by = y + step; by < top - 1; by += step) prop('cyl', x + ox, by, z + oz, a + 2.6, .35, c + 2.6, rail, ry);
      put(GLOWS.ring, x, top + .4, z, a + 1.2, 6, c + 1.2, ry, 0, dim(accent, .9));
      prop('cyl', x, top + .25, z, a * .96, .5, c * .96, [.3, .3, .32], ry);
      y = top;
    }
    const crown = r(), a = A * .56, c = C * .56;
    if (crown < .3) {
      for (let k = 0; k < 7; k++) {
        const t = (k / 6 - .5) * 2.4, lx = Math.sin(t) * a * .46, lz = -Math.cos(t) * c * .46, fh = 10 + 10 * Math.cos(t * .9);
        const px = x + lx * Math.cos(ry) + lz * Math.sin(ry), pz = z - lx * Math.sin(ry) + lz * Math.cos(ry);
        prop('box', px, h + fh / 2, pz, a * .2, fh, .8, [.45, .46, .48], ry + t * .3);
        glow(px, h + fh + .3, pz, a * .2, .3, .5, dim(accent, 1.2), ry + t * .3);
      }
    } else if (crown < .6) {
      glow(x, h + .75, z, a * .45, .15, c * .45, dim(POOLC, .9), ry);
      for (let k = 0; k < 4; k++) prop('cone', x + (r() - .5) * a * .6, h + 2.6, z + (r() - .5) * c * .6, 2.6, .6, 2.6, dim(pick(r, P), .3));
      stringLights([x - a * .4, h + 3, z], [x + a * .4, h + 3, z], .6, 8, WARM);
    } else if (crown < .8) {
      prop('cone', x, h + 14, z, 2, 28, 2, [.42, .43, .46]);
      beacon(x, h + 28.5, z, r);
    } else {
      bld(x, z, a * .5, a * .5, 6, look(S, { lit: .8 }), r, { y0: h + .5, shape: 'cyl', skin: SKINS.curtain, roof: false, glow: 1 });
      put(GLOWS.ring, x, h + 6.8, z, a * .58, 4, a * .58, 0, 0, dim(accent, 1.2));
    }
    return { top: h, accent, A, C, ry };
  };

  const raw = {
    // Sculpture resort: a beachfront hotel shaped like an art piece, with a pool deck and palms on the sand.

    man_sculpt(x, z, s, st, b, r) {
      const [W, D] = dims(s), sv = sea(x, z), f = snap(sv), h = lerp(40, 130, r() ** 1.3) * Math.min(b, 1.3);
      const { top, accent } = sculpture(x, z, W, D, h, st, r);
      const px = x + f.x * (W / 2 - 3), pz = z + f.z * (D / 2 - 3);
      glow(px, .2, pz, f.x ? 4 : W * .6, .15, f.x ? D * .6 : 4, dim(POOLC, .35));
      for (let k = 0; k < 3; k++) palm(px + f.z * (k - 1) * W * .3, pz + f.x * (k - 1) * D * .3, 9 + r() * 5, r);
      textSign(pick(r, HOTELS), x + f.x * (W * .42), top * .82, z + f.z * (D * .42), Math.min(W, D) * .7, Math.min(W, D) * .17, ryOf(f), dim(accent, 1.1));
      pool(x, z, Math.max(W, D) * .6, dim(accent, .08));
    },

    // Beach club: a low pavilion on the sand, a lit floor, lasers and string lights out to the surf.

    man_beachclub(x, z, s, st, b, r) {
      const [W, D] = dims(s), sv = sea(x, z), f = snap(sv), P = pal(st), c1 = pick(r, P), c2 = pick(r, P);
      prop('box', x, .08, z, W, .16, D, SAND);
      const pw = W * (.45 + .2 * r()), pd = D * (.4 + .2 * r()), ph = 5 + r() * 6, bx = x - f.x * W * .2, bz = z - f.z * D * .2;
      bld(bx, bz, pw, pd, ph, look(st, { base: [.22, .22, .24], lit: .6 }), r, { glow: 1, skin: SKINS.curtain, roof: false });
      prop('box', bx, ph + .3, bz, pw + 6, .4, pd + 6, [.16, .16, .18]);
      glow(bx, ph + .05, bz, pw + 5.6, .2, pd + 5.6, dim(c1, .35));
      const fx = x + f.x * W * .18, fz = z + f.z * D * .18, fw = W * .4, fd = D * .4;
      glow(fx, .2, fz, fw, .1, fd, dim(c2, .3));
      for (let k = 0; k < 4; k++) put(GLOWS.sphere, fx + (r() - .5) * fw, .3, fz + (r() - .5) * fd, 4, .2, 4, 0, 0, dim(pick(r, P), .5));
      lasers(bx, ph + 1, bz, sv, 3 + Math.floor(r() * 4), st, r);
      const reach = Math.min(70, sv.d + 12);
      for (let k = -1; k <= 1; k++) {
        const ox = -f.z * k * W * .3, oz = f.x * k * D * .3, a = [bx + ox, ph, bz + oz], e = [bx + ox + f.x * reach, 4, bz + oz + f.z * reach];
        prop('cyl', e[0], 2, e[2], .2, 4, .2, [.2, .2, .2]);
        stringLights(a, e, 1, Math.max(6, Math.floor(reach / 5)), k ? WARM : dim(c1, .8));
      }
      for (let k = 2 + Math.floor(r() * 3); k > 0; k--) {
        const ux = x + (r() - .5) * W * .8, uz = z + (r() - .5) * D * .8;
        prop('cone', ux, 2.6, uz, 3.2, .7, 3.2, dim(pick(r, P), .25));
        prop('cyl', ux, 1.2, uz, .1, 2.4, .1, [.3, .3, .3]);
      }
      textSign(pick(r, CLUBS), bx + f.x * (pw / 2 + 3.2), ph + 2.2, bz + f.z * (pd / 2 + 3.2), Math.min(pw, 16), Math.min(pw, 16) * .25, ryOf(f), dim(c1, 1.2));
      pool(x, z, Math.max(W, D) * .7, dim(c1, .1));
    },

    // Holopark: palms and a fountain plaza by night, or a projected jungle of teal and green light.

    man_holopark(x, z, s, st, b, r) {
      const [W, D] = dims(s);
      prop('box', x, .08, z, W, .16, D, [.2, .2, .2]);
      if (r() < .55) {
        const JUNGLE = [[.05, .4, .2], [.03, .3, .3], [.1, .5, .12], [.02, .25, .35], [.2, .45, .1]];
        for (let k = 10 + Math.floor(r() * 8); k > 0; k--) {
          const rad = 3 + r() * 5, rgb = pick(r, JUNGLE).map(c => c * (.4 + .4 * r())), px = x + (r() - .5) * (W - rad), pz = z + (r() - .5) * (D - rad);
          puff(px, rad * (.6 + r()), pz, rad, rgb);
          put(GLOWS.sphere, px, rad * .5, pz, .5, .5, .5, 0, 0, dim(rgb, 4));
        }
        for (let k = 0; k < 4; k++) {
          const px = x + (k % 2 - .5) * W * .85, pz = z + (Math.floor(k / 2) - .5) * D * .85;
          prop('cyl', px, 3, pz, .5, 6, .5, [.2, .22, .25]);
          glow(px, 6.3, pz, .7, .6, .7, [.5, 1.6, 1.2]);
        }
        for (let k = 3 + Math.floor(r() * 3); k > 0; k--) palm(x + (r() - .5) * W * .8, z + (r() - .5) * D * .8, 12 + r() * 8, r);
        if (r() < .5) holo(x, z, W * .6, D * .6, 10, r, undefined, 12);
        pool(x, z, Math.max(W, D) * .7, [.02, .12, .08]);
      } else {
        prop('cyl', x, .5, z, 10, 1, 10, [.25, .25, .27]);
        glow(x, 1.05, z, 8, .1, 8, dim(POOLC, .35));
        for (let k = 0; k < 5; k++) glow(x + (k - 2) * 1.6, 2 + r() * 3, z, .25, 3 + r() * 3, .25, [.5, 1.1, 1.3]);
        const n = 6 + Math.floor(r() * 4);
        for (let k = 0; k < n; k++) {
          const a = k / n * 6.28;
          palm(x + Math.cos(a) * W * .38, z + Math.sin(a) * D * .38, 11 + r() * 6, r);
        }
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) pool(x + sx * W * .3, z + sz * D * .3, 8, [.12, .12, .11]);
      }
    },

    // Indoor ski hall: a long glazed shed that climbs along the lot, a white lit run under its sloped roof.

    man_skidome(x, z, s, st, b, r) {
      const [W, D] = dims(s, 90), along = W >= D, L = (along ? W : D) - 2, S = Math.min(along ? D : W, 30) - 2;
      const h0 = 14, h1 = (55 + r() * 45) * Math.min(b, 1.2), n = 6, seg = L / n, ang = Math.atan2(h1 - h0, L);
      const at = u => along ? [x + u, z] : [x, z + u];
      const S2 = look(st, { base: [.22, .23, .26], win: [.9, .97, 1], lit: .26 });
      for (let k = 0; k < n; k++) {
        const u = -L / 2 + (k + .5) * seg, hh = lerp(h0, h1, (k + 1) / n), [px, pz] = at(u);
        bld(px, pz, along ? seg - .3 : S, along ? S : seg - .3, hh, S2, r, { skin: SKINS.curtain, roof: false });
      }
      const [cx, cz] = at(0), roofY = (h0 + h1) / 2 + 1, len = Math.hypot(L, h1 - h0);
      prop('box', cx, roofY, cz, along ? len : S + 2, .8, along ? S + 2 : len, [.24, .25, .28], along ? Math.PI / 2 : 0, -ang);
      const a = at(-L / 2), e = at(L / 2);
      for (const o of [-S * .25, 0, S * .25]) beam([a[0] + (along ? 0 : o), h0 + 1.4, a[1] + (along ? o : 0)], [e[0] + (along ? 0 : o), h1 + 1.4, e[1] + (along ? o : 0)], 1.4, [1.5, 1.6, 1.7], 'glow');
      glow(a[0], 3, a[1], along ? .3 : S * .7, 4, along ? S * .7 : .3, [1, 1.1, 1.2]);
      textSign('SNOWDOME', e[0], h1 + 6, e[1], 22, 5.5, along ? Math.PI / 2 : 0, dim(pick(r, pal(st)), 1.1));
      beacon(e[0], h1 + 1, e[1], r);
    },

    // Office wall tower: a modest glass tower with lit sea-facing top floors and a corporate logo.

    man_officewall(x, z, s, st, b, r) {
      const [W, D] = dims(s), sv = sea(x, z), f = snap(sv), h = lerp(60, 140, r() ** 1.2) * Math.min(b, 1.3);
      const w = W * (.7 + .2 * r()), d = D * (.7 + .2 * r()), skin = r() < .6 ? SKINS.curtain : SKINS.fins;
      const S = look(st, { base: [.12, .14, .17], win: [.85, .95, 1], lit: .3 });
      bld(x, z, w, d, h * .78, S, r, { skin, roof: false, glow: .3 });
      const out = (f.x ? w : d) / 2 + .2, acc = pick(r, pal(st));

      // Crown: a lit glass top with a pad or ring, or terraces that step back from the sea for the view.

      if (r() < .45) {
        const at = axes(x, z, f), wh = whOf(f), dw = f.x ? d : w, dd = f.x ? w : d, n = 5, sh = h * .22 / n;
        for (let k = 0; k < n; k++) {
          const dep = dd * (1 - k * .17), [px, pz] = at(0, -dd / 2 + dep / 2), [ex, ez] = at(0, -dd / 2 + dep + .15);
          bld(px, pz, ...wh(dw, dep), sh, look(S, { lit: .5 }), r, { y0: h * .78 + k * sh, skin: SKINS.curtain, roof: false, glow: .3 });
          glow(ex, h * .78 + (k + 1) * sh - .4, ez, ...wh(dw * .96, .15, .25), dim(acc, .9));
        }
        textSign(pick(r, CORPS), x + f.x * (out + .3), h * .74, z + f.z * (out + .3), Math.min(w, d) * .75, Math.min(w, d) * .19, ryOf(f), dim(acc, 1));
        const [bx, bz] = at(0, -dd / 2 + dd * .16);
        beacon(bx, h + 1, bz, r);
      } else {
        bld(x, z, w * .82, d * .82, h * .22, look(S, { lit: .45 }), r, { y0: h * .78, skin: SKINS.curtain, glow: .3 });
        glow(x + f.x * out * .82, h * .89, z + f.z * out * .82, f.x ? .2 : w * .78, h * .2, f.x ? d * .78 : .2, [.2, .23, .26]);
        textSign(pick(r, CORPS), x + f.x * (out * .82 + .3), h * .97 - 3, z + f.z * (out * .82 + .3), Math.min(w, d) * .75, Math.min(w, d) * .19, ryOf(f), dim(acc, 1));
        if (r() < .5) helipad(x, z, Math.min(w, d) * .5, h, r); else { put(GLOWS.ring, x, h + .5, z, w * .7, w * .7, w * .7, 0, 0, [.5, .8, 1]); beacon(x, h + 1, z, r); }
      }
      const fr = H.frame()?.front ?? f;
      shopfront(x, z, w, d, fr, st, r, 2);
      for (let k = -1; k <= 1; k += 2) palm(x + fr.x * (W / 2 - 1) - fr.z * k * W * .35, z + fr.z * (D / 2 - 1) + fr.x * k * D * .35, 10 + r() * 4, r);
    },

    // Mid-rise maze: plain office and flat blocks with tiny alleys, roof gardens and many lit windows.

    man_midmaze(x, z, s, st, b, r) {
      const [W, D] = dims(s), nx = W > 34 ? 2 : 1, nz = D > 34 ? 2 : 1, cw = W / nx, cd = D / nz;
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const cx = x + (i + .5) * cw - W / 2, cz = z + (j + .5) * cd - D / 2, h = (24 + r() * 40) * Math.min(b, 1.3);
        const S = look(st, { base: PEARL.map(c => c * (.6 + .4 * r())), lit: .38 + .2 * r(), win: r() < .4 ? [1, .85, .6] : [.85, .95, 1] });
        bld(cx, cz, cw - 3, cd - 3, h, S, r, { skin: r() < .5 ? SKINS.bands : SKINS.grid, roof: false });
        if (r() < .5) { prop('box', cx, h + .3, cz, (cw - 5) * .7, .6, (cd - 5) * .7, [.03, .1, .05]); glow(cx, h + .7, cz, .3, .3, .3, [.8, 1, .6]); }
        else bld(cx, cz, (cw - 3) * .5, (cd - 3) * .5, 4 + r() * 6, S, r, { y0: h });
        if (r() < .45) sign(cx, cz, cw - 3, cd - 3, h, st, r, dim(pick(r, pal(st)), .7));
      }
      const fr = H.frame()?.front ?? { x: 0, z: 1 };
      shopfront(x, z, W - 3, D - 3, fr, st, r, 3);
      for (let k = -1; k <= 1; k++) palm(x + fr.x * (W / 2 + 1) - fr.z * k * W * .4, z + fr.z * (D / 2 + 1) + fr.x * k * D * .4, 9 + r() * 4, r);
      for (let k = 0; k < 2; k++) {
        const y = 6 + r() * 6, a = [x - W / 2 + 1, y, z + (r() - .5) * D * .5], e = [x + W / 2 - 1, y - 1, z + (r() - .5) * D * .5];
        if (nx > 1) stringLights(a, e, .8, 8, WARM);
      }
    },

    // Worker slab: a plain low-income block for resort staff, galleries on the long faces and a lit kiosk below.

    man_worker(x, z, s, st, b, r) {
      const [W, D] = dims(s), along = W >= D, w = along ? W - 2 : Math.min(W - 2, 14), d = along ? Math.min(D - 2, 14) : D - 2, h = (30 + r() * 30) * Math.min(b, 1.2);
      const S = look(st, { base: [.12, .12, .12], win: [1, .82, .55], lit: .32, grime: .4 });
      bld(x, z, w, d, h, S, r, { skin: SKINS.grid, roof: false });
      for (const side of [-1, 1]) {
        const gx = along ? x : x + side * (w / 2 + .7), gz = along ? z + side * (d / 2 + .7) : z;
        for (let y = 3.6; y < h - 1; y += 7.2) glow(gx, y, gz, along ? w * .9 : .1, .12, along ? .1 : d * .9, [.5, .4, .25]);
        bld(gx, gz, along ? w * .3 : 1.4, along ? 1.4 : d * .3, h - 3, look(S, { lit: .5 }), r, { y0: 3, skin: SKINS.bands, roof: false });
      }
      for (let k = 2 + Math.floor(r() * 3); k > 0; k--) {
        const px = x + (r() - .5) * (w - 4), pz = z + (r() - .5) * (d - 4);
        prop('cyl', px, h + 1.5, pz, 2.4, 3, 2.4, [.1, .1, .12]);
      }
      if (r() < .5) { prop('cyl', x, h + 6, z, .3, 12, .3, [.2, .2, .2]); beacon(x, h + 12.3, z, r); }
      const fr = H.frame()?.front ?? { x: 0, z: 1 };
      shopfront(x, z, w, d, fr, st, r, 1);
    },

    // Secure warehouse lot: a clean shed with roof-edge light, lit loading bays and floodlit yard.

    man_shed(x, z, s, st, b, r) {
      const [W, D] = dims(s), w = W - 4, d = D - 6, h = 10 + r() * 10;
      const S = look(st, { base: [.16, .17, .18], lit: .08, grime: .3 });
      bld(x, z, w, d, h, S, r, { skin: SKINS.sparse, roof: false });
      for (const [sx, sz, lw, ld] of [[0, 1, w, 0], [0, -1, w, 0], [1, 0, 0, d], [-1, 0, 0, d]])
        glow(x + sx * (w / 2 + .1), h - .4, z + sz * (d / 2 + .1), lw ? lw : .15, .25, ld ? ld : .15, [.35, .55, .7]);
      const fr = H.frame()?.front ?? { x: 0, z: 1 }, span = fr.x ? d : w, out = (fr.x ? w : d) / 2 + .2;
      for (let k = 0, n = Math.max(2, Math.floor(span / 8)); k < n; k++) {
        const along = ((k + .5) / n - .5) * span * .85;
        glow(x + fr.x * out - fr.z * along, 2.4, z + fr.z * out + fr.x * along, fr.x ? .2 : 3.6, 4, fr.x ? 3.6 : .2, k % 2 ? [.9, .9, .8] : [.3, .3, .3]);
      }
      for (const sx of [-1, 1]) {
        const px = x + sx * (W / 2 - 1), pz = z + (D / 2 - 1) * (fr.z || 1);
        prop('cyl', px, 6, pz, .3, 12, .3, [.2, .2, .2]);
        glow(px, 12.2, pz, 1.2, .4, 1.2, [1.2, 1.2, 1.1]);
        pool(px, pz, 10, [.1, .1, .1]);
      }
      if (r() < .6) prop('box', x + fr.x * (out + 4), 1.6, z + fr.z * (out + 4), fr.x ? 3 : 10, 3, fr.x ? 10 : 3, [.25, .25, .27]);
      textSign(pick(r, ['MANTA FREIGHT', 'PORT SECURE', 'PACIFIC LOGISTICS', 'TIDELINE', 'BLUE HARBOR']), x + fr.x * (out + .1), h - 2.5, z + fr.z * (out + .1), Math.min(span * .5, 16), 3.2, ryOf(fr), [.5, .9, 1.2]);
    },

    // Dock: a quay with a container crane over the water, boxes stacked on the apron and work lights.

    man_dock(x, z, s, st, b, r) {
      const [W, D] = dims(s, 80), sv = sea(x, z), f = snap(sv), e = f.x ? W / 2 : D / 2;
      prop('box', x, .1, z, W, .2, D, [.08, .08, .09]);
      const qx = x + f.x * (e - 2), qz = z + f.z * (e - 2), span = (f.x ? D : W) * .8;
      prop('box', qx + f.x * Math.min(20, sv.d) / 2, .4, qz + f.z * Math.min(20, sv.d) / 2, f.x ? Math.min(20, sv.d) + 4 : span, .8, f.x ? span : Math.min(20, sv.d) + 4, [.12, .12, .12]);
      const C = [[.5, .15, .08], [.08, .2, .4], [.4, .35, .08], [.1, .3, .2], [.3, .3, .32]];
      for (let k = 6 + Math.floor(r() * 8); k > 0; k--) {
        const u = (r() - .5) * span, v = -(r() * (e - 6)), ht = 1 + Math.floor(r() * 3);
        const px = x + f.x * v - f.z * u, pz = z + f.z * v + f.x * u;
        for (let q = 0; q < ht; q++) prop('box', px, 1.3 + q * 2.6, pz, f.x ? 2.4 : 6, 2.5, f.x ? 6 : 2.4, pick(r, C));
      }
      const cu = (r() - .5) * span * .5, ch = 30 + r() * 15, reach = Math.min(40, sv.d + 25);
      for (const lu of [-6, 6]) for (const lv of [-4, 4]) {
        const px = qx + f.x * lv - f.z * (cu + lu), pz = qz + f.z * lv + f.x * (cu + lu);
        beam([px, 0, pz], [px, ch, pz], 1, [.45, .25, .08]);
      }
      for (const lu of [-6, 6]) {
        const a = [qx - f.x * 10 - f.z * (cu + lu), ch, qz - f.z * 10 + f.x * (cu + lu)], c = [qx + f.x * reach - f.z * (cu + lu), ch, qz + f.z * reach + f.x * (cu + lu)];
        beam(a, c, 1.2, [.45, .25, .08]);
        glow(c[0], ch - 1, c[2], .8, .8, .8, [1.8, .2, .1]);
      }
      glow(qx + f.x * reach * .5 - f.z * cu, ch - 3, qz + f.z * reach * .5 + f.x * cu, 2, 1.5, 2, [1.2, 1.1, .8]);
      pool(qx + f.x * 8, qz + f.z * 8, 22, [.12, .1, .07]);
      for (let k = 0; k < 2; k++) {
        const u = (k - .5) * span * .7, px = qx - f.z * u, pz = qz + f.x * u;
        prop('cyl', px, 8, pz, .4, 16, .4, [.2, .2, .2]);
        glow(px, 16.3, pz, 1.6, .5, 1.6, [1.3, 1.1, .8]);
      }
      if (r() < .6) yacht(qx + f.x * 18 - f.z * span * .3, qz + f.z * 18 + f.x * span * .3, 14 + r() * 10, ryOf(f) + Math.PI / 2, r);
    },

    // Party Row marina: a pier runs out over the surf with finger piers, moored yachts and string lights.

    man_yacht(x, z, s, st, b, r) {
      const sv = sea(x, z);
      if (sv.d > 70) return raw.man_beachclub(x, z, s, st, b, r);
      const [W, D] = dims(s), f = snap(sv), e = f.x ? W / 2 : D / 2, L = Math.min(90, sv.d + 50), P = pal(st);
      prop('box', x, .1, z, W, .2, D, [.2, .2, .21]);
      const along = (u, v) => [x + f.x * v - f.z * u, z + f.z * v + f.x * u];
      const [mx, mz] = along(0, e - 2 + L / 2);
      prop('box', mx, .3, mz, f.x ? L : 4, .5, f.x ? 4 : L, [.18, .15, .12]);
      const [ax, az] = along(0, e - 2), [bx, bz] = along(0, e - 2 + L);
      stringLights([ax, 4, az], [bx, 4, bz], .5, Math.floor(L / 4), WARM);
      for (let v = e + 14; v < e + L - 4; v += 14) for (const side of [-1, 1]) {
        const [fx, fz] = along(side * 9, v);
        prop('box', fx, .3, fz, f.x ? 2 : 16, .4, f.x ? 16 : 2, [.18, .15, .12]);
        if (r() < .85) { const [yx, yz] = along(side * 9, v + 6); yacht(yx, yz, 12 + r() * 14, ryOf({ x: f.z, z: f.x }) + Math.PI / 2, r); }
        glow(fx, 1.4, fz, .3, .3, .3, dim(pick(r, P), .9));
      }
      const [kx, kz] = along(0, e - 8);
      bld(kx, kz, 10, 8, 4.5, look(st, { lit: .7, base: [.25, .25, .26] }), r, { glow: 1, skin: SKINS.curtain, roof: false });
      textSign('PARTY ROW', kx, 6.4, kz, 12, 3, ryOf(f), dim(pick(r, P), 1.2));
      pool(mx, mz, L * .45, [.05, .06, .08]);
    },

    // Sail hotel: a sail tower on a lit podium, a pool deck and palms on the sea side.

    man_sail(x, z, s, st, b, r) {
      const [W, D] = dims(s), f = snap(sea(x, z)), at = axes(x, z, f), wh = whOf(f), wide = f.x ? D : W, fwd = (f.x ? W : D) * .86;
      const [pw, pd] = wh(wide - 2, fwd + 4), [cx, cz] = at(0, 0);
      bld(cx, cz, pw, pd, 6, look(st, { base: [.26, .26, .28], lit: .55 }), r, { skin: SKINS.curtain, roof: false, glow: .5 });
      const { accent } = sail(x, z, W, D, lerp(85, 175, r() ** 1.2) * Math.min(b, 1.3), f, st, r);
      const [qx, qz] = at(0, fwd / 2 - 1);
      glow(qx, 6.2, qz, f.x ? 3 : wide * .6, .15, f.x ? wide * .6 : 3, dim(POOLC, .4));
      for (let k = -1; k <= 1; k++) { const [px, pz] = at(k * wide * .32, fwd / 2 + 1); palm(px, pz, 10 + r() * 5, r); }
      pool(cx, cz, Math.max(W, D) * .7, dim(accent, .08));
    },

    // Balcony tower: a Manta seafront condo tower on a round glass podium with its name, palms on the sea side.

    man_terrace(x, z, s, st, b, r) {
      const [W, D] = dims(s), f = snap(sea(x, z));
      const { accent, A, C, ry } = balconies(x, z, W, D, lerp(55, 140, r() ** 1.1) * Math.min(b, 1.3), f, st, r);
      bld(x, z, A + 6, C + 6, 7, look(st, { base: [.25, .25, .27], lit: .55 }), r, { shape: 'cyl', ry, skin: SKINS.curtain, roof: false, glow: .4 });
      const fr = H.frame()?.front ?? f;
      textSign(pick(r, HOTELS), x + fr.x * ((fr.x ? A : C) / 2 + 3.4), 4.5, z + fr.z * ((fr.x ? A : C) / 2 + 3.4), Math.min(A, 18), Math.min(A, 18) * .2, ryOf(fr), dim(accent, 1));
      for (let k = -1; k <= 1; k += 2) palm(x + f.x * (W / 2 - 2) - f.z * k * W * .36, z + f.z * (D / 2 - 2) + f.x * k * D * .36, 11 + r() * 4, r);
      pool(x, z, Math.max(W, D) * .6, dim(accent, .07));
    },

    // Biotech towers: twin lab towers round a dark glass core with a lit DNA helix climbing it. Sky bridges join
    // them. Each tower ends in a sloped cut, lit fins or a rooftop greenhouse.

    man_helix(x, z, s, st, b, r) {
      const [W, D] = dims(s), P = pal(st), long = W >= D, L = long ? W : D, T = long ? D : W;
      const fr = H.frame()?.front ?? { x: 0, z: 1 }, ax = u => long ? [x + u, z] : [x, z + u];
      const h = lerp(75, 155, r() ** 1.2) * Math.min(b, 1.3), tw = Math.min(L * .3, T * .9), gap = Math.max(10, L - 2 * tw - 4);
      const td = T * (.6 + .25 * r()), rc = Math.min(gap * .45, 7), c1 = pick(r, P), c2 = r() < .5 ? [.3, 1.6, .8] : pick(r, P);
      const S = look(st, { base: [.07, .09, .12].map(c => c * (.9 + .4 * r())), win: [.75, .95, 1], lit: .22 });
      bld(x, z, long ? L - 2 : T - 2, long ? T - 2 : L - 2, 7, look(S, { lit: .6 }), r, { skin: SKINS.curtain, roof: false, glow: .5 });
      const tops = [];
      for (const side of [-1, 1]) {
        const th = side < 0 ? h : h * (.68 + .22 * r()), [px, pz] = ax(side * (gap / 2 + tw / 2)), skin = r() < .5 ? SKINS.fins : SKINS.curtain;
        const [bw, bd] = long ? [tw, td] : [td, tw];
        bld(px, pz, bw, bd, th - 7, S, r, { y0: 7, skin, roof: false, glow: .3 });
        tops.push(th);
        const crown = r();
        if (crown < .4) {
          for (let k = 0; k < 4; k++) {
            const sh = 3.4, cut = 1 - (k + 1) * .2, [qx, qz] = ax(side * (gap / 2 + tw * (1 - cut / 2)));
            bld(qx, qz, long ? tw * cut : bd, long ? bd : tw * cut, sh, look(S, { lit: .5 }), r, { y0: th + k * sh, skin: SKINS.curtain, roof: false, glow: .4 });
          }
        } else if (crown < .75) {
          for (let k = -2; k <= 2; k++) {
            const o = k * td * .2, [qx, qz] = long ? [px, pz + o] : [px + o, pz], fh = 8 + 6 * r();
            prop('box', qx, th + fh / 2, qz, long ? tw * .8 : .6, fh, long ? .6 : tw * .8, [.2, .22, .25]);
            glow(qx, th + fh + .3, qz, long ? tw * .8 : .5, .3, long ? .5 : tw * .8, dim(c1, 1));
          }
        } else {
          bld(px, pz, bw * .7, bd * .7, 5, look(S, { lit: .9, win: [.5, 1.2, .6] }), r, { y0: th, skin: SKINS.curtain, roof: false, glow: 1 });
          glow(px, th + 5.3, pz, bw * .72, .2, bd * .72, [.2, .6, .25]);
        }
        if (side > 0 && r() < .6) helipad(px, pz, Math.min(bw, bd) * .7, th, r);
      }
      const ch = h * 1.08;
      bld(x, z, rc * 2, rc * 2, ch - 7, look(S, { base: [.06, .07, .09], lit: .15 }), r, { y0: 7, shape: 'cyl', skin: SKINS.curtain, roof: false, glow: .2 });
      prop('cone', x, ch + 6, z, 1.4, 12, 1.4, [.3, .3, .33]);
      beacon(x, ch + 12.5, z, r);
      const R = rc + .7, spin = (r() < .5 ? 1 : -1) * .42;
      let prev = [null, null];
      for (let k = 0, y = 9; y < ch - 1; k++, y += 2.4) {
        const pts = [0, 1].map(q => { const a = k * spin + q * Math.PI; return [x + Math.cos(a) * R, y, z + Math.sin(a) * R]; });
        pts.forEach((p, q) => { if (prev[q]) beam(prev[q], p, .45, dim(q ? c2 : c1, 1.2), 'glow'); });
        if (k % 3 === 0) beam(pts[0], pts[1], .22, [.9, .95, 1], 'glow');
        prev = pts;
      }
      const lo = Math.min(...tops);
      for (let k = 1, n = 2 + Math.floor(r() * 2); k <= n; k++) {
        const y = 7 + (lo - 7) * k / (n + 1), bw = gap + 1, [bx, bz] = ax(0);
        prop('box', bx, y - .3, bz, long ? bw : td * .45, .6, long ? td * .45 : bw, [.2, .22, .25]);
        glow(bx, y + 1.6, bz, long ? bw - .2 : td * .42, 3, long ? td * .42 : bw - .2, [.45, .65, .75]);
      }
      const nf = long ? { x: 0, z: Math.sign(fr.z) || 1 } : { x: Math.sign(fr.x) || 1, z: 0 }, ly = 7 + (lo - 7) * .78;
      textSign(pick(r, CORPS), x + nf.x * (td * .25 + .6), ly + 6, z + nf.z * (td * .25 + .6), Math.min(gap + 8, 24), Math.min(gap + 8, 24) * .2, ryOf(nf), dim(c1, 1.1));
      shopfront(x, z, long ? L - 2 : T - 2, long ? T - 2 : L - 2, fr, st, r, 3);
      for (let k = -1; k <= 1; k += 2) palm(x + fr.x * (W / 2 + .5) - fr.z * k * W * .4, z + fr.z * (D / 2 + .5) + fr.x * k * D * .4, 10 + r() * 4, r);
    },

    // Malecón row: three to five pastel hotel and flat fronts on the seafront promenade, with arcades or awnings,
    // eyebrow balconies, café umbrellas, blade signs and roof bars. A corner unit may carry a round deco tower.

    man_malecon(x, z, s, st, b, r) {
      const [W, D] = dims(s), fr = H.frame()?.front ?? { x: 0, z: 1 }, at = axes(x, z, fr), wh = whOf(fr), P = pal(st), ry = ryOf(fr);
      const span = (fr.x ? D : W) - 2, depth = (fr.x ? W : D), vF = depth / 2 - 4, deep = Math.min(depth - 6, 22);
      const n = Math.max(2, Math.min(5, Math.round(span / (9 + r() * 7)))), uw = span / n, arcade = r() < .45;
      for (let k = 0; k < n; k++) {
        const u = -span / 2 + (k + .5) * uw, hh = (9 + r() * 15) * Math.min(b, 1.2), col = pick(r, PASTEL), acc = pick(r, P);
        const S = look(st, { base: col, win: r() < .6 ? [1, .88, .7] : [.88, .95, 1], lit: .4 + .2 * r(), grime: .1 });
        const [bx, bz] = at(u, vF - deep / 2), [bw, bd] = wh(uw - .5, deep);
        bld(bx, bz, bw, bd, hh, S, r, { skin: r() < .5 ? SKINS.bands : SKINS.grid, roof: false, kibble: false });
        const eyebrow = col.map(c => Math.min(.6, c * 1.25));
        for (let y = 7.2; y < hh - 1; y += r() < .3 ? 6.8 : 3.4) {
          const [ex, ez] = at(u, vF + .8);
          prop('box', ex, y, ez, ...wh(uw - 1.2, 1.6, .25), eyebrow);
        }
        const [gx, gz] = at(u, vF + .2);
        glow(gx, 1.8, gz, ...wh(uw * .8, .2, 3), r() < .6 ? WARM : [.95, .95, 1]);
        if (!arcade) {
          const [ax2, az2] = at(u, vF + 1.6);
          prop('box', ax2, 3.9, az2, uw * .86, .15, 3, dim(acc, .3), ry, -.32);
        }
        if (r() < .55) { const [sx, sz] = at(u + uw * .36, vF + 1.4); textSign(pick(r, [...CLUBS, ...HOTELS]), sx, 6.5, sz, 4.5, 1.2, ry + Math.PI / 2, dim(acc, 1.1)); }
        const roofMode = r();
        if (roofMode < .35) {
          for (let q = 0; q < 3; q++) { const [cx, cz] = at(u + (q - 1) * uw * .28, vF - deep * .3); prop('cone', cx, hh + 2.4, cz, 2.6, .5, 2.6, dim(pick(r, P), .3)); prop('cyl', cx, hh + 1.2, cz, .1, 2.4, .1, [.3, .3, .3]); }
          const a = at(u - uw * .42, vF - .5), e = at(u + uw * .42, vF - .5);
          stringLights([a[0], hh + 2.8, a[1]], [e[0], hh + 2.8, e[1]], .5, 6, WARM);
        } else if (roofMode < .6) {
          const [tx, tz] = at(u, vF - .3);
          textSign(pick(r, HOTELS), tx, hh + 1.6, tz, Math.min(uw * .8, 12), Math.min(uw * .8, 12) * .22, ry, dim(acc, 1.1));
        } else if (roofMode < .8) {
          const [px, pz] = at(u, vF - deep * .4), [pw, pd] = wh(uw * .6, deep * .4);
          for (let q = -1; q <= 1; q++) { const [lx, lz] = at(u + q * uw * .25, vF - deep * .4); prop('box', lx, hh + 2.4, lz, ...wh(.3, deep * .4, .3), [.4, .38, .34]); }
          prop('box', px, hh + 1.2, pz, pw * .9, 2.4, pd * .9, [.12, .1, .08]);
        }
      }
      if (arcade) {
        const [ax2, az2] = at(0, vF + 1.6), [aw, ad] = wh(span, 3.4);
        prop('box', ax2, 4.2, az2, aw, .5, ad, [.4, .39, .36]);
        for (let u = -span / 2 + 1; u <= span / 2 - 1; u += 3.2) { const [cx, cz] = at(u, vF + 3); prop('cyl', cx, 2, cz, .5, 4, .5, [.42, .41, .38]); }
        const [lx, lz] = at(0, vF + 2.7);
        glow(lx, 3.85, lz, ...wh(span * .96, .3, .12), [1.1, .85, .55]);
      }
      if (r() < .45) {
        const end = r() < .5 ? -1 : 1, u = end * (span / 2 - 3.5), [tx, tz] = at(u, vF - 2.5), th = 16 + r() * 14;
        bld(tx, tz, 7, 7, th, look(st, { base: pick(r, PASTEL), lit: .55 }), r, { shape: 'cyl', skin: SKINS.bands, roof: false });
        prop('cone', tx, th + 2.5, tz, 7.6, 5, 7.6, [.32, .33, .36]);
        put(GLOWS.ring, tx, th + .3, tz, 7.8, 4, 7.8, 0, 0, dim(pick(r, P), .9));
      }
      for (let k = 0; k < 2 + Math.floor(r() * 3); k++) {
        const [cx, cz] = at((r() - .5) * span * .8, vF + 6.5);
        prop('cone', cx, 2.5, cz, 2.8, .5, 2.8, dim(pick(r, P), .3));
        prop('cyl', cx, 1.2, cz, .1, 2.4, .1, [.3, .3, .3]);
        prop('cyl', cx, .4, cz, 1.4, .8, 1.4, [.35, .35, .36]);
      }
      for (let k = -1; k <= 1; k += 2) { const [px, pz] = at(k * span * .42, vF + 8.5); palm(px, pz, 9 + r() * 4, r); }
    },

    // Tuna cannery: Manta's fish plant, a hall under a sawtooth or barrel roof, a tall white cold store with its
    // brand, steaming stacks, reefer trucks at lit bays.

    man_cannery(x, z, s, st, b, r) {
      const [W, D] = dims(s, 80), fr = H.frame()?.front ?? { x: 0, z: 1 }, long = W >= D, L = (long ? W : D) - 4, T = (long ? D : W) - 8;
      const ax = (u, v = 0) => long ? [x + u, z + v] : [x + v, z + u], sz = (du, dv) => long ? [du, dv] : [dv, du];
      const S = look(st, { base: [.3, .31, .33], lit: .1, grime: .35, win: [.75, .9, 1] }), P = pal(st), band = r() < .5 ? [.2, .6, 1.2] : dim(pick(r, P), .8);
      const csW = Math.min(L * .32, 22), hallL = L - csW - 1, hh = 9 + r() * 4, hu = -L / 2 + hallL / 2;
      const [hx, hz] = ax(hu), [hw, hd] = sz(hallL, T);
      bld(hx, hz, hw, hd, hh, S, r, { skin: SKINS.sparse, roof: false });
      const ryT = long ? Math.PI / 2 : 0;
      if (r() < .55) {
        const m = Math.max(3, Math.floor(hallL / 7)), tl = hallL / m;
        for (let k = 0; k < m; k++) {
          const u = hu - hallL / 2 + (k + .5) * tl, [px, pz] = ax(u), rise = 3.2, sl = Math.hypot(tl, rise), tilt = Math.atan2(rise, tl);
          prop('box', px, hh + rise / 2, pz, T * .98, .3, sl, [.22, .23, .25], ryT, tilt);
          const [gx, gz] = ax(u - tl / 2 + .25), [gw, gd] = sz(.15, T * .94);
          glow(gx, hh + rise / 2, gz, gw, rise * .8, gd, [.5, .75, .85]);
        }
      } else {
        const [vx, vz] = ax(hu);
        prop('cyl', vx, hh, vz, T * .98, hallL, 7, [.24, .25, .27], long ? Math.PI / 2 : 0, Math.PI / 2);
        const [gx, gz] = ax(hu - hallL / 2 - .2), [gw, gd] = sz(.15, T * .5);
        glow(gx, hh + 1.2, gz, gw, 2, gd, [.5, .75, .85]);
      }
      const ch = 18 + r() * 12, [cx, cz] = ax(L / 2 - csW / 2), [cw, cd] = sz(csW, T * .9);
      bld(cx, cz, cw, cd, ch, look(S, { base: [.42, .43, .45], lit: .02, grime: .2 }), r, { skin: SKINS.sparse, roof: false });
      for (const q of [-1, 1]) {
        const [ex, ez] = long ? [cx, cz + q * (cd / 2 + .15)] : [cx + q * (cw / 2 + .15), cz];
        glow(ex, ch - 1.2, ez, long ? cw : .15, .6, long ? .15 : cd, band);
      }
      const nf = long ? { x: 0, z: Math.sign(fr.z) || 1 } : { x: Math.sign(fr.x) || 1, z: 0 };
      textSign(pick(r, ['ATUN MANTA', 'PACIFIC TUNA', 'SPONDYLUS SEAFOOD', 'TIDELINE COLD STORE', 'MARBELLA FOODS', 'AZUL CANNING']),
        cx + nf.x * ((long ? cd : cw) / 2 + .35), ch * .62, cz + nf.z * ((long ? cd : cw) / 2 + .35), csW * .85, csW * .2, ryOf(nf), dim(band, 1.1));
      for (let k = 0; k < 4; k++) { const [px, pz] = ax(L / 2 - csW / 2 + (k - 1.5) * csW * .2, (r() - .5) * T * .4); prop('box', px, ch + 1.1, pz, 2.6, 2.2, 2.6, [.25, .26, .28]); }
      for (let k = 0, nS = 1 + Math.floor(r() * 3); k < nS; k++) {
        const [px, pz] = ax(hu + (k - (nS - 1) / 2) * 8, -T * .3), sh = hh + 10 + r() * 10;
        prop('cyl', px, sh / 2, pz, 1.6, sh, 1.6, [.32, .3, .28]);
        glow(px, sh - 1.5, pz, 1.75, .4, 1.75, [1.4, .3, .2]);
        for (let q = 0; q < 3; q++) puff(px + (r() - .5) * 2, sh + 2 + q * 3, pz + (r() - .5) * 2, 1.6 + q * 1.1, [.3, .31, .33]);
      }
      if (r() < .6) { const [tx, tz] = ax(-L / 2 + 6, T * .25); prop('cyl', tx, hh + 2, tz, 3, 9, 3, [.4, .4, .42], long ? 0 : Math.PI / 2, Math.PI / 2); }
      const fside = long ? fr.z || 1 : fr.x || 1, bays = Math.max(2, Math.floor(hallL / 9));
      for (let k = 0; k < bays; k++) {
        const u = hu - hallL / 2 + (k + .5) * hallL / bays, [bx, bz] = ax(u, fside * (T / 2 + .2)), [gw, gd] = sz(3.6, .2);
        glow(bx, 2.4, bz, gw, 4, gd, k % 2 ? [.9, .95, 1] : [.35, .6, .8]);
        if (r() < .6) {
          const [tx, tz] = ax(u, fside * (T / 2 + 7.5)), [tw2, td2] = sz(2.6, 12);
          prop('box', tx, 2.1, tz, tw2, 3, td2, [.45, .46, .48]);
          glow(tx, 3.7, tz, ...(long ? [2.7, .2, 11.5] : [11.5, .2, 2.7]), band.map(c => c * .25));
        }
      }
      for (const q of [-1, 1]) { const [px, pz] = ax(q * (L / 2), fside * (T / 2 + 3)); prop('cyl', px, 7, pz, .3, 14, .3, [.2, .2, .2]); glow(px, 14.2, pz, 1.2, .4, 1.2, [1.2, 1.2, 1.1]); pool(px, pz, 12, [.1, .11, .12]); }
    },

    // Little Bollywood studio: faded soundstages wrapped in giant lit film posters ringed with marquee bulbs,
    // a gate arch, a rooftop water tower or film billboard, and painted street flats on the backlot.

    man_studio(x, z, s, st, b, r) {
      const [W, D] = dims(s), fr = H.frame()?.front ?? { x: 0, z: 1 }, at = axes(x, z, fr), wh = whOf(fr), ry = ryOf(fr), P = pal(st);
      const span = (fr.x ? D : W) - 4, depth = (fr.x ? W : D) - 4, n = span > 40 && r() < .6 ? 2 : 1, FADE = [[.3, .22, .18], [.22, .26, .3], [.3, .28, .2], [.26, .2, .26]];
      const FILMS = ['MANTA MASALA', 'TIDE OF HEARTS', 'KISMET', 'PITAL NIGHTS', 'DIL DE MAR', 'STAGE 4', 'GOLDEN SURF', 'SAMUDRA'];
      const POST = [[1.8, .5, .15], [1.6, .2, .9], [.2, 1.2, 1.6], [1.7, 1.1, .2], [1, .2, 1.7]];
      let roofAt = [x, 15, z];
      for (let k = 0; k < n; k++) {
        const u = -span / 2 + (k + .5) * span / n, sw = span / n - 3, sd = depth * (.55 + .15 * r()), hh = 13 + r() * 9;
        const [bx, bz] = at(u, depth / 2 - sd / 2 - 6), [bw, bd] = wh(sw, sd);
        bld(bx, bz, bw, bd, hh, look(st, { base: pick(r, FADE), lit: .05, grime: .55 }), r, { skin: SKINS.sparse, roof: false });
        const pc = pick(r, POST), pw = sw * .7, ph = hh * .62, [px, pz] = at(u, depth / 2 - 6 + .2), py = hh * .52;
        glow(px, py, pz, ...wh(pw, .15, ph), dim(pc, .28));
        const [tx, tz] = at(u, depth / 2 - 6 + .45);
        textSign(pick(r, FILMS), tx, py + ph * .18, tz, pw * .9, pw * .18, ry, dim(pc, 1.3));
        // A poster under 1.6 m wide (a stage squeezed onto a small lot) has no room for bulbs; q * pw / m would be NaN.

        for (let q = 0, m = Math.floor(pw / 1.6); m > 0 && q <= m; q++) for (const yy of [py - ph / 2 - .4, py + ph / 2 + .4]) {
          const [qx, qz] = at(u - pw / 2 + q * pw / m, depth / 2 - 6 + .4);
          glow(qx, yy, qz, .35, .35, .35, [1.8, 1.4, .8]);
        }
        bld(bx, bz, sw * .98, sd * .98, 4, look(st, { base: [.14, .13, .12] }), r, { y0: hh, shape: 'gable', ry: fr.x ? Math.PI / 2 : 0, lit: 0, roof: false });
        const side = r() < .5 ? -1 : 1, [dx, dz] = at(u + side * (sw / 2 + .2), depth / 2 - 6 - sd * .5);
        prop('box', dx, 4.5, dz, ...wh(.3, sd * .35, 9), [.1, .1, .11]);
        glow(dx + (fr.x ? 0 : side * .3), 9.4, dz + (fr.x ? side * .3 : 0), ...wh(.15, sd * .35, .3), [1.4, .6, .2]);
        roofAt = [bx, hh + 4, bz];
      }
      if (r() < .55) {
        const [gx, gz] = at(span / 2 - 6, depth / 2 - 1);
        for (const q of [-1, 1]) { const [px, pz] = at(span / 2 - 6 + q * 5, depth / 2 - 1); prop('box', px, 4, pz, 1.2, 8, 1.2, [.35, .3, .25], ry); }
        prop('box', gx, 8.6, gz, 12, 1.4, 1.2, [.35, .3, .25], ry);
        textSign(pick(r, ['PITAL STUDIOS', 'LITTLE BOLLYWOOD', 'KISMET PICTURES']), gx, 10.4, gz + 0, 11, 2.2, ry, dim(pick(r, P), 1.2));
      }
      const [wx, wy, wz] = roofAt;
      if (r() < .85) {
        const tx = wx + (fr.x ? 0 : 6), tz = wz + (fr.x ? 6 : 0), y0 = wy - 2;
        for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) prop('cyl', tx + dx * 2, y0 + 4, tz + dz * 2, .3, 8, .3, [.25, .22, .2]);
        prop('cyl', tx, y0 + 11, tz, 6.5, 6, 6.5, [.32, .26, .2]);
        prop('cone', tx, y0 + 15.2, tz, 7, 2.4, 7, [.25, .2, .16]);
        textSign('PITAL', tx + fr.x * 3.4, y0 + 11, tz + fr.z * 3.4, 5, 1.4, ry, [1.6, 1.2, .5]);
      } else {
        const pc = pick(r, POST), y0 = wy - 2;
        for (const q of [-1, 1]) prop('box', wx - fr.z * q * 6, y0 + 4, wz + fr.x * q * 6, .5, 8, .5, [.25, .22, .2]);
        glow(wx, y0 + 11, wz, ...wh(16, .2, 6), dim(pc, .3));
        textSign(pick(r, FILMS), wx + fr.x * .3, y0 + 11, wz + fr.z * .3, 14, 2.8, ry, dim(pc, 1.4));
      }
      for (let q = 0; q < 3 + Math.floor(r() * 3); q++) {
        const u = (r() - .5) * span * .7, v = -depth / 2 + 3 + r() * 5, [fx, fz] = at(u, v), fh = 6 + r() * 5, fw = 5 + r() * 6;
        prop('box', fx, fh / 2, fz, fw, fh, .3, pick(r, PASTEL), ry);
        beam([fx - fr.x * 2.5, 0, fz - fr.z * 2.5], [fx - fr.x * .2, fh * .7, fz - fr.z * .2], .2, [.25, .2, .15]);
      }
    },
  };

  // In the city each lot kit gives way to the kit of the same rank in its shore band.

  const RANK = { man_beachclub: 0, man_holopark: 0, man_yacht: 0, man_shed: 0, man_cannery: 0, man_midmaze: 1, man_skidome: 1, man_worker: 1, man_dock: 1,
    man_malecon: 1, man_studio: 1, man_sculpt: 2, man_officewall: 2, man_sail: 2, man_terrace: 2, man_helix: 2 };
  const BANDS = {
    strip: [['man_beachclub', 'man_beachclub', 'man_holopark', 'man_yacht', 'man_malecon', 'man_malecon', 'man_holopark'],
      ['man_beachclub', 'man_skidome', 'man_sculpt', 'man_holopark', 'man_malecon', 'man_sail', 'man_terrace'],
      ['man_sculpt', 'man_sculpt', 'man_sail', 'man_sail', 'man_terrace', 'man_terrace', 'man_skidome']],
    wall: [['man_holopark', 'man_midmaze', 'man_malecon'], ['man_officewall', 'man_midmaze', 'man_malecon', 'man_terrace'],
      ['man_officewall', 'man_officewall', 'man_helix', 'man_helix', 'man_terrace', 'man_terrace', 'man_sail']],
    business: [['man_midmaze', 'man_malecon', 'man_holopark'], ['man_midmaze', 'man_midmaze', 'man_malecon', 'man_officewall', 'man_helix', 'man_terrace'],
      ['man_officewall', 'man_helix', 'man_midmaze', 'man_terrace']],
    warehouse: [['man_shed', 'man_shed', 'man_cannery', 'man_cannery', 'man_worker', 'man_studio'], ['man_worker', 'man_shed', 'man_studio', 'man_cannery'],
      ['man_worker', 'man_worker', 'man_studio', 'man_studio', 'man_shed', 'man_cannery']],
    docks: [['man_dock', 'man_yacht', 'man_cannery'], ['man_dock', 'man_shed', 'man_cannery'], ['man_dock', 'man_worker', 'man_cannery']],
  };
  const out = {};
  for (const [name, kit] of Object.entries(raw)) out[name] = (x, z, s, st, b, r) => {
    if (!H.frame()) return kit(x, z, s, st, b, r);
    const [wx, wz] = toW(x, z), k = pick(r, BANDS[band(wx, wz)][RANK[name]]);
    return raw[k](x, z, s, st, b, r);
  };
  M = { raw, sculpture, sail, balconies, palm, yacht, lasers, sea, snap, shore, toW, toL, band, pal, dim, look, pick, ryOf, shopfront, PEARL, SAND, WARM, WHITE, POOLC };
  return out;
}

export const tiers = {
  manta: {
    0: ['man_beachclub', 'man_holopark', 'man_yacht', 'man_shed', 'man_cannery'],
    1: ['man_beachclub', 'man_holopark', 'man_cannery', 'man_midmaze', 'man_skidome', 'man_worker', 'man_dock', 'man_malecon', 'man_studio'],
    2: ['man_midmaze', 'man_skidome', 'man_worker', 'man_malecon', 'man_studio', 'man_sculpt', 'man_officewall', 'man_sail', 'man_helix', 'man_terrace'],
    3: ['man_sculpt', 'man_officewall', 'man_sail', 'man_helix', 'man_terrace'],
  },
};

export function blocks(H) {
  const { GLOWS, SKINS, beacon, beam, bld, glow, helipad, lerp, pool, prop, put, stringLights, textSign } = H;
  const { sculpture, sail, balconies, palm, sea, snap, toW, band, pal, dim, look, pick, ryOf, lasers, raw, SAND, WARM, POOLC } = M;

  // Strip resort: two or three hotels on a pool podium (sculptures, sails or balcony towers), cabanas, and a beach
  // plaza strung with lights.

  function resort(x, z, w, d, st, r) {
    const sv = sea(x, z), f = snap(sv), P = pal(st);
    prop('box', x, .1, z, w, .2, d, SAND);
    bld(x - f.x * w * .1, z - f.z * d * .1, w * .8, d * .7, 6, look(st, { base: [.24, .24, .26], lit: .5 }), r, { skin: SKINS.bands, roof: false, glow: .6 });
    const n = 2 + Math.floor(r() * 2), along = f.x ? d : w;
    for (let k = 0; k < n; k++) {
      const u = ((k + .5) / n - .5) * along * .8, v = -.25 * (f.x ? w : d), tx = x + f.x * v - f.z * u, tz = z + f.z * v + f.x * u;
      const tw = along / n * .75, th = lerp(60, 150, r()) * (k === 1 ? 1.2 : 1), kind = r();
      if (kind < .3) sail(tx, tz, tw, tw * 1.2, th, f, st, r);
      else if (kind < .55) balconies(tx, tz, tw, tw, th, f, st, r, 6);
      else {
        const { top, accent } = sculpture(tx, tz, tw, tw, th, st, r);
        textSign(pick(r, HOTELS), tx + f.x * along / n * .4, top * .85, tz + f.z * along / n * .4, along / n * .6, along / n * .15, ryOf(f), dim(accent, 1.1));
      }
    }
    for (let k = 0; k < 3; k++) {
      const u = (k - 1) * along * .28, px = x + f.x * (f.x ? w : d) * .12 - f.z * u, pz = z + f.z * (f.x ? w : d) * .12 + f.x * u;
      glow(px, 6.2, pz, f.x ? 8 : 14, .12, f.x ? 14 : 8, dim(POOLC, .4));
    }
    const ex = x + f.x * w * .42, ez = z + f.z * d * .42;
    for (let k = -3; k <= 3; k++) {
      const px = ex - f.z * k * along * .13, pz = ez + f.x * k * along * .13;
      palm(px, pz, 10 + r() * 6, r);
      prop('cone', px + f.x * 6, 2.5, pz + f.z * 6, 3, .6, 3, dim(pick(r, P), .25));
    }
    for (let k = -1; k <= 1; k++) {
      const a = [ex - f.z * k * along * .3, 7, ez + f.x * k * along * .3], reach = Math.min(60, sv.d + 15);
      stringLights(a, [a[0] + f.x * reach, 3, a[2] + f.z * reach], 1.2, 10, k ? WARM : dim(pick(r, P), .8));
    }
    lasers(x, 8, z, sv, 4, st, r);
    pool(ex, ez, along * .5, [.12, .12, .11]);
  }

  // Secure warehouse: big clean sheds on a deck several storeys up, a lit fence line, gatehouse and roof pads.

  function secure(x, z, w, d, st, r) {
    const dk = 9 + r() * 4, S = look(st, { base: [.14, .15, .16], lit: .1, grime: .35, win: [.8, .9, 1] });
    bld(x, z, w, d, dk, look(S, { lit: .25 }), r, { skin: SKINS.bands, roof: false });
    for (const [sx, sz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      glow(x + sx * (w / 2 + .1), dk + 1.2, z + sz * (d / 2 + .1), sz ? w : .15, .15, sx ? d : .15, [.4, .7, .9]);
      prop('box', x + sx * (w / 2 - .2), dk + 1.2, z + sz * (d / 2 - .2), sz ? w : .2, 2.4, sx ? d : .2, [.2, .21, .23]);
    }
    const n = 1 + Math.floor(r() * 3), along = w >= d, L = (along ? w : d) - 8, S2 = (along ? d : w) - 14;
    for (let k = 0; k < n; k++) {
      const u = ((k + .5) / n - .5) * L, sl = L / n - 6, h = 12 + r() * 16, [px, pz] = along ? [x + u, z] : [x, z + u];
      bld(px, pz, along ? sl : S2, along ? S2 : sl, h, S, r, { y0: dk, skin: SKINS.sparse, roof: false });
      glow(px, dk + h + .1, pz, (along ? sl : S2) * .96, .15, (along ? S2 : sl) * .96, [.06, .08, .1]);
      if (r() < .6) helipad(px, pz, Math.min(sl, S2) * .4, dk + h, r);
      for (let q = 0; q < 3; q++) prop('box', px + (r() - .5) * (along ? sl : S2) * .8, dk + h + 1, pz + (r() - .5) * (along ? S2 : sl) * .8, 3, 2, 3, [.2, .2, .22]);
      for (const side of [-1, 1]) for (let q = 0; q < 3; q++) {
        const o = ((q + .5) / 3 - .5) * sl, bx = along ? px + o : px + side * (S2 / 2 + .1), bz = along ? pz + side * (S2 / 2 + .1) : pz + o;
        glow(bx, dk + 2.4, bz, along ? 3.5 : .2, 4, along ? .2 : 3.5, q % 2 ? [.8, .85, .85] : [.25, .25, .25]);
      }
    }
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const px = x + sx * (w / 2 - 2), pz = z + sz * (d / 2 - 2);
      prop('cyl', px, dk + 9, pz, .4, 18, .4, [.2, .2, .2]);
      glow(px, dk + 18.3, pz, 2, .6, 2, [1.3, 1.3, 1.2]);
      pool(px - sx * 10, pz - sz * 10, 18, [.1, .11, .12]);
    }
    const fr = H.frame()?.front ?? { x: 0, z: 1 }, gx = x + fr.x * (w / 2 + 3), gz = z + fr.z * (d / 2 + 3);
    bld(gx, gz, 5, 5, 3.5, look(S, { lit: .8 }), r, { skin: SKINS.curtain, roof: false, glow: 1 });
    beam([gx - fr.z * 4, 2.4, gz + fr.x * 4], [gx - fr.z * 14, 2.4, gz + fr.x * 14], .3, [1.6, .4, .1], 'glow');
    textSign(pick(r, ['I/O SECURE DATA', 'MANTA PORT 2', 'HB LOGISTICS', 'PELE', 'SECURE STORAGE']), x + fr.x * (w / 2 + .3), dk - 3, z + fr.z * (d / 2 + .3), Math.min(w, d) * .4, 4, ryOf(fr), [.6, 1, 1.3]);
    for (let k = 0; k < 4; k++) prop('box', x + (r() - .5) * w * .7, dk + 1.6, z + fr.z * (d / 2 - 6) + fr.x * (r() - .5) * d * .6, fr.x ? 2.6 : 9, 3, fr.x ? 9 : 2.6, [.3, .3, .32]);
  }

  // The Racetracks: a junkyard turned into a floodlit race and obstacle course with ramps and scrap stands.

  function racetrack(x, z, w, d, st, r) {
    const P = pal(st), ax = w * .42, az = d * .38, n = 28;
    prop('box', x, .1, z, w, .2, d, [.07, .065, .06]);
    for (let k = 0; k < n; k++) {
      const a0 = k / n * 6.283, a1 = (k + 1) / n * 6.283;
      for (const s of [1, .72]) beam([x + Math.cos(a0) * ax * s, .5, z + Math.sin(a0) * az * s], [x + Math.cos(a1) * ax * s, .5, z + Math.sin(a1) * az * s], .35, k % 4 < 2 ? dim(P[0], .7) : [1, 1, 1], 'glow');
    }
    for (let k = 0; k < 5; k++) {
      const a = r() * 6.283, s = .86, px = x + Math.cos(a) * ax * s, pz = z + Math.sin(a) * az * s, ry = -a;
      prop('box', px, 1.8, pz, 6, .5, 9, [.25, .2, .15], ry, -.35);
    }
    const JUNK = [[.3, .1, .06], [.15, .15, .17], [.25, .2, .1], [.08, .15, .25]];
    for (let k = 0; k < 40; k++) {
      const a = r() * 6.283, s = r() < .5 ? .3 + r() * .25 : 1.08 + r() * .1, px = x + Math.cos(a) * ax * s, pz = z + Math.sin(a) * az * s;
      for (let q = Math.floor(r() * 3); q >= 0; q--) prop('box', px, .8 + q * 1.4, pz, 2, 1.3, 4.2, pick(r, JUNK), r() * 6.3, (r() - .5) * .3);
    }
    for (const sx of [-1, 1]) {
      const px = x + sx * w * .47;
      for (let q = 0; q < 4; q++) prop('box', px, 1 + q * 2, z, 3 + q * 2.5, .5, d * .5, [.18, .16, .14]);
      put(H.PROPS.lattice, px, 8, z, 6, 16, d * .5);
    }
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1]]) {
      const px = x + sx * w * .45, pz = z + sz * d * .45;
      prop('cyl', px, 11, pz, .5, 22, .5, [.2, .2, .2]);
      glow(px, 22.4, pz, 2.6, .8, 1, [1.4, 1.3, 1.1]);
      pool(x + sx * w * .3, z + sz * d * .3, 20, [.11, .1, .09]);
    }
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1, cx = x + Math.cos(a) * ax * .86, cz = z + Math.sin(a) * az * .86;
      glow(cx, .9, cz, 1.8, .8, 3.6, dim(pick(r, P), .8));
      glow(cx, .9, cz + 1.9, .4, .3, .2, [1.8, .3, .2]);
    }
    textSign('THE RACETRACKS', x, 14, z - d * .47, Math.min(w * .5, 40), 8, 0, dim(P[1], 1.1));
    beacon(x, 23, z, r);
  }

  // Each block builds the kit of its shore band. The showcase shows each kit as it is.

  const pickBand = (me, x, z, r) => {
    if (!H.frame()) return me;
    const [wx, wz] = toW(x, z), bd = band(wx, wz);
    if (bd === 'strip' || bd === 'wall') return resort;
    if (bd === 'docks') return secure;
    return bd === 'warehouse' && r() < .3 ? racetrack : r() < .6 ? secure : resort;
  };
  const wrap = fn => (x, z, w, d, st, r) => pickBand(fn, x, z, r)(x, z, w, d, st, r);
  return {
    man_resort: { zone: 'manta', build: wrap(resort) },
    man_secure: { zone: 'manta', build: wrap(secure) },
    man_racetrack: { zone: 'manta', build: wrap(racetrack) },
  };
}

export function landmarks(H) {
  const { THREE, GLOWS, SKINS, beacon, beam, bld, glow, helipad, lerp, pool, prop, put, puff, stringLights, textSign } = H;
  const { palm, shore, toW, toL, pal, dim, look, pick, ryOf, yacht, lasers, sea, snap, raw } = M;
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); H.decor.add(m); return m; };
  const now = () => performance.now() / 1000;
  const SURF = {};

  // Additive text plane for decor signs that stay visible from the overview. A newline starts a second line; h is per line.

  const logo = (text, color, w, h) => {
    const lines = text.split('\n'), n = lines.length;
    const tex = H.canvasTexture(1024, 192 * n, (g, W) => {
      g.font = 'bold 120px "Avenir Next Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      lines.forEach((t, i) => {
        g.shadowColor = color; g.shadowBlur = 24; g.fillStyle = color; g.fillText(t, W / 2, 96 + i * 192);
        g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,.7)'; g.fillText(t, W / 2, 96 + i * 192);
      });
    });
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h * n), new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  };

  // Local point at the shore nearest a world point, pushed seaward by out metres, plus the local seaward unit vector.

  const seaward = (wx, wz, out) => {
    const c = shore(wx, wz), [sx, sz] = toL(c.x, c.z), [px, pz] = toL(wx, wz), L = Math.hypot(sx - px, sz - pz) || 1;
    const u = (sx - px) / L, v = (sz - pz) / L;
    return { x: sx + u * out, z: sz + v * out, u, v };
  };

  // Haas Arcology, the pearl spire: a kilometre-tall spire on Punta San Lorenzo, its podium walls standing in the surf.
  // Housing fills the low terraces, labs and the Haas Academy the shaft, the executives the glass apex. ?haas=pearl shows it.

  function buildPearl(x, z, w, d, st, r) {
    const [wx, wz] = toW(0, 0), C = seaward(wx, wz, 45), cx = C.x, cz = C.z;
    const pearl = new THREE.MeshStandardMaterial({ color: new THREE.Color(.42, .43, .46), emissive: new THREE.Color(.035, .038, .045), metalness: .35, roughness: .3 });
    const lip = [[0, -9], [178, -9], [172, 2], [154, 14], [134, 24], [0, 24]].map(([a, b]) => new THREE.Vector2(a, b));
    add(new THREE.LatheGeometry(lip, 64), pearl, cx, 0, cz);

    // Housing terraces with garden rims.

    const HOUSE = look(st, { base: [.3, .31, .34], win: [1, .86, .62], lit: .3, grime: .05 });
    let y = 24;
    for (const [dia, th] of [[250, 20], [212, 20], [176, 20], [146, 18]]) {
      bld(cx, cz, dia, dia, th, HOUSE, r, { y0: y, shape: 'oct', skin: SKINS.bands, roof: false, glow: .15 });
      put(GLOWS.ring, cx, y + th + .3, cz, dia * 1.01, dia * 1.01, dia * 1.01, 0, 0, [.25, .45, .3]);
      y += th;
    }

    // The shaft: a core and three lobes taper through fourteen tiers; joints carry halo rings, lobes carry light strips.

    const LAB = look(st, { base: [.34, .35, .38], win: [.8, .93, 1], lit: .55, grime: .03 }), n = 14, th = 56, y0 = y, a0 = r() * 6.28;
    const env = [];
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1), yy = y0 + k * th, lr = lerp(48, 11, t ** .85), off = lerp(46, 9, t), cr = lerp(42, 10, t);
      const S = look(LAB, { lit: k > 9 ? .42 : k > 4 ? .3 : .22 });
      bld(cx, cz, cr * 2, cr * 2, th - 2, S, r, { y0: yy, shape: 'cyl', skin: k > 9 ? SKINS.curtain : SKINS.grid, roof: false, glow: .12 });
      for (let q = 0; q < 3; q++) {
        const a = a0 + q * 2.094, lx = cx + Math.cos(a) * off, lz = cz + Math.sin(a) * off;
        bld(lx, lz, lr * 2, lr * 2, th - 2, S, r, { y0: yy, shape: 'cyl', skin: k % 3 === 2 ? SKINS.curtain : SKINS.fins, roof: false, glow: .18 });
        if (k % 2 === 0) glow(cx + Math.cos(a) * (off + lr + .2), yy + th / 2, cz + Math.sin(a) * (off + lr + .2), 1, th - 8, 1, [.35, .5, .7]);
      }
      const R = off + lr + 2;
      if (k % 2) put(GLOWS.ring, cx, yy, cz, R * 2, R * 2, R * 2, 0, 0, k % 4 === 3 ? [.4, .9, 1.2] : [.18, .22, .27]);
      env.push([yy, R]);
    }
    const yTop = y0 + n * th;

    // Three buttress fins between the lobes, edged in light.

    for (let q = 0; q < 3; q++) {
      const a = a0 + q * 2.094 + 1.047, shp = new THREE.Shape();
      shp.moveTo(0, 0); shp.lineTo(200, -9);
      for (const [yy, R] of [[24, 175], ...env.map(([yy, R]) => [yy, R * .92 + 6])]) shp.lineTo(R, yy);
      shp.lineTo(0, yTop);
      const geo = new THREE.ExtrudeGeometry(shp, { depth: 3, bevelEnabled: false }).translate(0, 0, -1.5);
      const m = add(geo, pearl, cx, 0, cz);
      m.rotation.y = -a;
      let prev = [cx + Math.cos(a) * 175, 24, cz + Math.sin(a) * 175];
      for (const [yy, R] of env) {
        const p = [cx + Math.cos(a) * (R * .92 + 6.3), yy, cz + Math.sin(a) * (R * .92 + 6.3)];
        beam(prev, p, .7, [.7, .9, 1.2], 'glow');
        prev = p;
      }
    }

    // Exec apex: a glass crown, a spire and halo rings.

    const glass = new THREE.MeshBasicMaterial({ color: new THREE.Color(.28, .5, .66) });
    add(new THREE.CylinderGeometry(5, 22, 70, 24, 1).translate(0, 35, 0), glass, cx, yTop, cz);
    add(new THREE.CylinderGeometry(.4, 4, 110, 8).translate(0, 55, 0), pearl, cx, yTop + 70, cz);
    for (const [yy, R] of [[yTop + 10, 30], [yTop + 40, 20], [yTop + 70, 12]]) put(GLOWS.ring, cx, yy, cz, R * 2, R * 2, R * 2, 0, 0, [.8, 1.3, 1.6]);
    put(GLOWS.sphere, cx, yTop + 182, cz, 5, 5, 5, 0, 0, [2, 2.1, 2.3]);
    beacon(cx, yTop + 140, cz, r);
    for (let q = 0; q < 3; q++) {
      const a = a0 + q * 2.094, R = env[11][1] + 4;
      beam([cx + Math.cos(a) * R * .3, yTop - 120, cz + Math.sin(a) * R * .3], [cx + Math.cos(a) * (R + 30), yTop - 120, cz + Math.sin(a) * (R + 30)], 3, [.3, .31, .34]);
      helipad(cx + Math.cos(a) * (R + 30), cz + Math.sin(a) * (R + 30), 18, yTop - 121, r);
    }

    // Logos on the lobes at the Academy level, facing out, in two lines so they fit the lobe.
    // The camera looks at the lobe that faces the land.

    let face = null, best = -2;
    for (let q = 0; q < 3; q++) {
      const a = a0 + q * 2.094, k = 7, [yy, R] = env[k], m = logo('HAAS\nBIOROID', '#bfe6ff', 140, 26);
      m.position.set(cx + Math.cos(a) * (R + 1), yy + th / 2, cz + Math.sin(a) * (R + 1));
      m.rotation.y = Math.atan2(Math.cos(a), Math.sin(a));
      H.decor.add(m);
      const dot = -Math.cos(a) * C.u - Math.sin(a) * C.v;
      if (dot > best) { best = dot; face = [Math.cos(a), Math.sin(a)]; }
    }

    // Surf at the walls, landing pads on the podium and a lit quay on the land side.
    // The surf sits just above the undercity cut at y −0.5, so the undercity view hides it.

    for (const [R, c] of [[182, .28], [196, .14], [214, .07]]) put(GLOWS.ring, cx, -.3, cz, R * 2, 6, R * 2, 0, 0, [c, c * 1.1, c * 1.2]);
    for (let q = 0; q < 3; q++) {
      const a = a0 + q * 2.094 + 1.047;
      helipad(cx + Math.cos(a) * 60, cz + Math.sin(a) * 60, 16, y0, r);
    }
    for (let k = 0; k < 10; k++) {
      const a = Math.atan2(-C.v, -C.u) + (k - 4.5) * .12;
      glow(cx + Math.cos(a) * 180, 1.5, cz + Math.sin(a) * 180, 1.2, 3, 1.2, [1.2, 1.25, 1.3]);
    }
    for (let k = 0; k < 4; k++) yacht(cx + C.u * 230 + C.v * (k - 1.5) * 40, cz + C.v * 230 - C.u * (k - 1.5) * 40, 20 + r() * 12, Math.atan2(C.u, C.v), r);
    pool(cx - C.u * 150, cz - C.v * 150, 80, [.08, .09, .1]);
    return { face };
  }

  return {
    // Haas Arcology: a dark pearl bell on Punta San Lorenzo, its foot in the surf, crowned by eighteen claws round a
    // hopper pad (landmarks/haas.js).

    haas: {
      at: [449, 1160], reach: 600, minSide: 40, label: 'Haas Arcology · Haas-Bioroid HQ',
      ...(PEARL ? { labelY: 1080, scaleY: .6, build: buildPearl } : { labelY: 690, scaleY: 1, ...talon(H, { seaward, toW, yacht }) }),
    },

    // Al-Ghym: a sky-blue hotel with white trim. Its floors turn slowly, and lit rooms slide up and down the core.

    alghym: {
      at: [345, 880], reach: 400, minSide: 40, label: 'Al-Ghym', labelY: 190,
      build(x, z, w, d, st, r) {
        const S = look(st, { base: [.15, .3, .42], win: [.85, .95, 1], lit: .6 });
        bld(0, 0, Math.min(w, 56), Math.min(d, 44), 9, S, r, { skin: SKINS.curtain, glow: 1, roof: false });
        const FL = 3.8, N = 40, G = 10, base = 12, top = base + N * FL;
        bld(0, 0, 11, 11, top + 6.4, look(S, { base: [.4, .42, .45], lit: .3 }), r, { shape: 'cyl', skin: SKINS.bands, roof: false });
        const facade = H.canvasTexture(256, 64, (g, W, Hh) => {
          g.fillStyle = '#3d8fd0'; g.fillRect(0, 0, W, Hh);
          for (let i = 0; i < 16; i++) { g.fillStyle = (i * 7) % 5 ? '#e8f4ff' : '#ffd9a0'; g.fillRect(i * 16 + 3, 16, 10, 34); }
        });
        facade.wrapS = facade.wrapT = THREE.RepeatWrapping; facade.repeat.set(1 / 16, 1 / 3.4);
        const blue = new THREE.MeshBasicMaterial({ map: facade, color: new THREE.Color(.36, .38, .42) });
        const trim = new THREE.MeshBasicMaterial({ color: new THREE.Color(.55, .58, .62) });
        const rounded = (W, D, rad) => {
          const s = new THREE.Shape(), x0 = -W / 2, z0 = -D / 2;
          s.moveTo(x0 + rad, z0); s.lineTo(-x0 - rad, z0); s.quadraticCurveTo(-x0, z0, -x0, z0 + rad);
          s.lineTo(-x0, -z0 - rad); s.quadraticCurveTo(-x0, -z0, -x0 - rad, -z0); s.lineTo(x0 + rad, -z0);
          s.quadraticCurveTo(x0, -z0, x0, -z0 - rad); s.lineTo(x0, z0 + rad); s.quadraticCurveTo(x0, z0, x0 + rad, z0);
          return s;
        };
        for (let g = 0; g < G; g++) {
          const fl = [], tr = [];
          for (let k = g * N / G; k < (g + 1) * N / G; k++) {
            const sc = 1 - .3 * Math.abs(k / N - .55), a = k * .11, yy = base + k * FL;
            fl.push(new THREE.ExtrudeGeometry(rounded(32 * sc, 19 * sc, 6 * sc), { depth: FL - .5, bevelEnabled: false, curveSegments: 4 }).rotateX(-Math.PI / 2).rotateY(a).translate(0, yy, 0));
            tr.push(new THREE.ExtrudeGeometry(rounded(33.4 * sc, 20.4 * sc, 6.6 * sc), { depth: .45, bevelEnabled: false, curveSegments: 4 }).rotateX(-Math.PI / 2).rotateY(a).translate(0, yy + FL - .5, 0));
          }
          const grp = new THREE.Group(), speed = (g % 2 ? 1 : -1) * (.015 + .006 * g), ph = r() * 6;
          grp.add(new THREE.Mesh(mergeGeometries(fl), blue), new THREE.Mesh(mergeGeometries(tr), trim));
          grp.children[0].onBeforeRender = () => { grp.rotation.y = ph + now() * speed; grp.updateMatrixWorld(true); };
          H.decor.add(grp);
        }
        const roomMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 1.15, .85) });
        for (let k = 0; k < 4; k++) {
          const a = k * 1.571 + .4, m = add(new THREE.BoxGeometry(4, 3.4, 4), roomMat, Math.cos(a) * 7.6, 0, Math.sin(a) * 7.6), ph = k * 1.7;
          m.onBeforeRender = () => { m.position.y = base + 4 + (Math.sin(now() * .08 + ph) * .5 + .5) * (N * FL - 8); m.updateMatrixWorld(); };
        }
        const sky = [.4, .9, 1.8];
        put(GLOWS.ring, 0, top + 1, 0, 30, 30, 30, 0, 0, sky);
        put(GLOWS.ring, 0, 9.4, 0, 60, 60, 60, 0, 0, dim(sky, .5));
        beacon(0, top + 7.4, 0, r);
        for (const f of [{ x: 0, z: 1 }, { x: 0, z: -1 }]) {
          const m = logo('AL-GHYM', '#7fd0ff', 26, 5.5);
          m.position.set(0, top + 6, f.z * 2); m.rotation.y = ryOf(f);
          H.decor.add(m);
        }
        const sv = sea(0, 0), f = snap(sv);
        glow(f.x * w * .35, .25, f.z * d * .35, f.x ? 8 : w * .5, .1, f.x ? d * .5 : 8, [.06, .5, .65]);
        for (let k = -2; k <= 2; k++) palm(f.x * w * .45 - f.z * k * w * .18, f.z * d * .45 + f.x * k * d * .18, 12 + r() * 5, r);
        pool(0, 0, 50, [.04, .1, .16]);

        // The camera looks from the sea side, over the palms.

        return { face: [f.x, f.z] };
      },
    },

    // Anon: a featureless black cube on the Strip, wrapped every night in a different projected holo-set.

    anon: {
      at: [350, 902], reach: 400, minSide: 36, label: 'Anon', labelY: 70, face: [0, 1],
      build(x, z, w, d, st, r) {
        const E = 38, P = pal(st), c1 = pick(r, P), c2 = pick(r, P.length > 1 ? P.filter(c => c !== c1) : P);
        add(new THREE.BoxGeometry(E, E, E), new THREE.MeshStandardMaterial({ color: 0x050506, metalness: .8, roughness: .25 }), 0, E / 2, 0);

        // The holo-set is an op-art field worked out in 3D round the cube's centre, so it runs unbroken over every
        // edge and the roof. Two spirals turn against each other, their interference throws moiré that crawls,
        // and a pulse runs through the rings so the cube seems to breathe in. Each night picks the arm counts,
        // the turn and the colours, scaled to one brightness so they keep their hue under bloom. The angle never
        // meets atan(0, 0), whose NaN would bloom into a black box.

        const arms = [3, 5, 7][Math.floor(r() * 3)], spin = r() < .5 ? -1 : 1;
        const hue = c => new THREE.Color(...c.map(v => 1.6 * v / Math.max(...c, 1e-3)));
        const proj = new THREE.ShaderMaterial({
          uniforms: { uTime: H.U.uTime, uFogNear: H.U.uFogNear, uFogFar: H.U.uFogFar,
            uC1: { value: hue(c1) }, uC2: { value: hue(c2) }, uArms: { value: arms }, uSpin: { value: spin } },
          vertexShader: `
            varying vec3 vP, vW;
            void main() {
              vP = position / ${E.toFixed(1)};
              vec4 w = modelMatrix * vec4(position, 1.);
              vW = w.xyz;
              gl_Position = projectionMatrix * viewMatrix * w;
            }`,
          fragmentShader: `
            uniform float uTime, uFogNear, uFogFar, uArms, uSpin; uniform vec3 uC1, uC2;
            varying vec3 vP, vW;
            // A neon line along each zero of sin(v), antialiased so the far cube fades to a soft haze, not to noise.
            float line(float v, float k) { float w = fwidth(v) * .8 + 1e-4; return 1. - smoothstep(k - w, k + w, abs(sin(v))); }
            void main() {
              float t = uTime;
              vec3 p = vP;
              float a = atan(p.z, abs(p.x) < 1e-3 ? 1e-3 : p.x), d = length(p);
              float s1 = 96. * d - uSpin * t * 2.6 + uArms * a + 14. * p.y * sin(t * .23);
              vec3 q = p - vec3(.14 * sin(t * .31), .1 * cos(t * .17), .14 * cos(t * .27));
              float s2 = 92. * length(q) + uSpin * t * 2.1 - (uArms + 2.) * atan(q.z, abs(q.x) < 1e-3 ? 1e-3 : q.x);
              float l1 = line(s1, .42), l2 = line(s2, .42);
              float pulse = pow(.5 + .5 * sin(d * 14. - t * 2.4), 12.);
              float tw = .5 + .5 * sin(t * .4 + d * 5.);
              vec3 col = mix(uC1, uC2, tw) * l1 + mix(uC2, uC1, tw) * l2 + vec3(1.1, 1., 1.2) * l1 * l2 * .3 + uC1 * pulse * (l1 + l2) * .6;
              float fog = 1. - smoothstep(uFogNear, uFogFar * 1.4, distance(cameraPosition, vW));
              gl_FragColor = vec4(clamp(col, 0., 4.) * .4 * fog, 1.);
            }`,
          transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
        });
        add(new THREE.BoxGeometry(E + .4, E + .4, E + .4), proj, 0, E / 2, 0);
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          prop('box', sx * (E / 2 + 10), .6, sz * (E / 2 + 10), 1.4, 1.2, 1.4, [.1, .1, .1]);
          beam([sx * (E / 2 + 10), 1.4, sz * (E / 2 + 10)], [sx * E * .2, E * .6, sz * E * .2], .25, dim(sx * sz > 0 ? c1 : c2, .9), 'glow');
        }
        lasers(0, E + 1, 0, { u: 0, v: 1 }, 5, st, r);
        const fr = { x: 0, z: 1 };
        for (let k = 0; k < 14; k++) glow((r() - .5) * 20, .9, E / 2 + 4 + r() * 8, .5, 1.8, .5, k % 3 ? [.2, .2, .25] : dim(c1, .4));
        stringLights([-12, 3, E / 2 + 3], [12, 3, E / 2 + 3], .2, 10, dim(c2, .7));
        pool(0, 0, 45, dim(c1, .1));
        pool(fr.x, E / 2 + 8, 16, [.12, .12, .14]);
      },
    },

    // Sunken City: an old town sunk below the new ground. The ground opens over it, and terraces of old buildings
    // step down the pit to black seawater 28 m below the street, where drowned blocks stand linked by rope bridges.
    // Stairs, lifts, stalls and pipes line the terraces, and lights hang over the pit.

    sunken: {
      at: [324, 1020], reach: 500, minSide: 56, label: 'Sunken City', labelY: 24,
      build(x, z, w, d, st, r) {
        const RUIN = look(st, { base: [.11, .1, .09], win: [1, .6, .25], lit: .18, grime: .9, w: .2 });
        const P = pal(st), WARM = [1.5, .75, .3], ROPE = [.14, .1, .07], PIPE = [.2, .21, .2];
        const CRETE = [[.1, .1, .09], [.16, .15, .13], [.14, .13, .12], [.12, .11, .1]];
        const s = Math.min(w, d) * .085, RIM = 15, TOP = [0, -7, -14, -21], WET = -28, FLOOR = -32, pw = w - 8 * s, pd = d - 8 * s;

        // Band k runs round the pit from inset k·s to (k + 1)·s. Each side has a centre, a length, an axis and an inward normal.
        // along(q, t, o) is the point t metres along side q, o metres inward from the band centre.
        // The ground hole covers bands 1 to 3, so the inner face of band 0 is the pit wall below the street.

        const sides = k => {
          const ix = w / 2 - (k + .5) * s, iz = d / 2 - (k + .5) * s, Lx = w - 2 * k * s, Lz = d - 2 * (k + 1) * s;
          return [
            { x: 0, z: iz, L: Lx, Li: Lx - 2 * s, ax: 1, nx: 0, nz: -1 },
            { x: 0, z: -iz, L: Lx, Li: Lx - 2 * s, ax: 1, nx: 0, nz: 1 },
            { x: ix, z: 0, L: Lz, Li: Lz, ax: 0, nx: -1, nz: 0 },
            { x: -ix, z: 0, L: Lz, Li: Lz, ax: 0, nx: 1, nz: 0 },
          ];
        };
        const along = (q, t, o = 0) => [q.x + (q.ax ? t : 0) + q.nx * o, q.z + (q.ax ? 0 : t) + q.nz * o];

        // The rim: a ring of old buildings at street level on the lip of the pit.

        for (const q of sides(0)) for (let n = Math.max(1, Math.round(q.L / 14)), i = 0; i < n; i++) {
          const seg = q.L / n, [px, pz] = along(q, (i + .5) * seg - q.L / 2), h = RIM - 1.5 + r() * 4;
          bld(px, pz, q.ax ? seg - .4 : s, q.ax ? s : seg - .4, h, look(RUIN, { lit: .1 + .25 * r() }), r, { skin: SKINS.sparse, roof: false });
        }

        // Each band is solid fill down to the pit floor. Its top is a terrace with a lit lip, and its inner face
        // is the wall down to the next terrace, with old windows and a pipe run. Market stalls stand on the terraces.

        for (let k = 0; k < 4; k++) for (const q of sides(k)) {
          const y = TOP[k], lo = TOP[k + 1] ?? WET, Li = q.Li;
          prop('box', q.x, (y + FLOOR) / 2, q.z, q.ax ? q.L : s, y - FLOOR, q.ax ? s : q.L, CRETE[k]);
          const [lx, lz] = along(q, 0, s / 2);
          glow(lx, y + .05, lz, q.ax ? Li : .25, .1, q.ax ? .25 : Li, [.7, .4, .18]);
          for (const wy of [y - 2.4, y - 5.2]) for (let t = -Li / 2 + 2; t < Li / 2 - 1; t += 3) if (wy > lo + 1 && r() < .45) {
            const [wx, wz] = along(q, t, s / 2 + .06);
            glow(wx, wy, wz, q.ax ? 1.2 : .1, 1.6, q.ax ? .1 : 1.2, r() < .8 ? dim(WARM, .4 + .4 * r()) : [.3, 1, 1.2]);
          }
          const [ax, az] = along(q, -Li / 2, s / 2 + .35), [bx, bz] = along(q, Li / 2, s / 2 + .35);
          beam([ax, y - .7, az], [bx, y - .7, bz], .45, PIPE);
          if (k === 1) beam([ax, y - 1.5, az], [bx, y - 1.5, bz], .3, [.15, .5, .55], 'glow');
          if (!k) continue;
          if (r() < .4) puff(ax, y, az, 1.2 + r(), [.12, .12, .13]);
          for (let t = -Li / 2 + 3; t < Li / 2 - 3; t += 5) if (r() < .45) {
            const [px, pz] = along(q, t, -s * .2);
            prop('box', px, y + .8, pz, 2, 1.6, 2, [.16, .12, .09]);
            glow(px + q.nx * .4, y + 1.75, pz + q.nz * .4, q.ax ? 2.6 : 2.2, .12, q.ax ? 2.2 : 2.6, dim(pick(r, P), .6));
          }
        }

        // A flight of stairs down each wall, from the street to the lowest terrace, with a lamp at the foot.

        for (let k = 1; k < 4; k++) {
          const q = sides(k)[(k * 3) % 4], t0 = (k - 2) * 6 - 3;
          for (let i = 0; i < 8; i++) {
            const [px, pz] = along(q, t0 + i, -s / 2 + 1), h = lerp(TOP[k - 1], TOP[k], (i + .5) / 8);
            prop('box', px, (TOP[k] + h) / 2, pz, q.ax ? 1 : 1.6, h - TOP[k], q.ax ? 1.6 : 1, [.2, .18, .16]);
          }
          const [fx, fz] = along(q, t0 + 9, -s / 2 + 1);
          glow(fx, TOP[k] + 2.4, fz, .4, .4, .4, WARM);
        }

        // Home-built lifts in two corners run from the water up past the street, with a gantry into the rim.

        for (const [ex, ez] of [[1, 1], [-1, -1]]) {
          const lx = ex * (pw / 2 - 1.2), lz = ez * (pd / 2 - 1.2), Ht = 5;
          for (const o of [-1, 1]) prop('cyl', lx + o * .9, (WET + Ht) / 2, lz, .35, Ht - WET, .35, [.25, .24, .22]);
          glow(lx, WET + 2 + r() * (Ht - WET - 6), lz, 1.5, 2.2, 1.5, [1.4, 1.1, .6]);
          beam([lx, Ht, lz], [ex * (w / 2 - s / 2), Ht - 1, ez * (d / 2 - s / 2)], .4, [.2, .19, .17]);
          glow(lx, Ht + .3, lz, .6, .6, .6, [1.8, .3, .2]);
        }

        // Seawater floods the floor.

        add(new THREE.PlaneGeometry(pw + 1, pd + 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x061820, emissive: 0x020a0e, roughness: .15, metalness: .6 }), 0, WET, 0);

        // Drowned blocks stand in the water, with fires on the roofs and jetties out of second-floor windows.

        const ruins = [];
        for (const [fx, fz] of [[-.25, -.28], [.26, -.22], [.24, .27], [-.22, .25]]) {
          const rw = (.18 + .1 * r()) * pw, rd = (.14 + .08 * r()) * pd, px = fx * pw, pz = fz * pd, h = 5 + r() * 6;
          bld(px, pz, rw, rd, h + 3, look(RUIN, { lit: .1 + .3 * r() }), r, { y0: WET - 3, skin: SKINS.sparse, roof: false, ry: (r() - .5) * .3 });
          ruins.push([px, pz, h]);
          if (r() < .7) { glow(px, WET + h + .5, pz, .9, .7, .9, [1.7, .65, .15]); puff(px, WET + h + 4, pz, 1.6 + r(), [.1, .09, .09]); }
          const f = H.FACES[Math.floor(r() * 4)], jx = px + f[0] * (rw / 2 + 1.5), jz = pz + f[1] * (rd / 2 + 1.5);
          prop('box', jx, WET + 3.4, jz, f[0] ? 3 : 1.2, .25, f[0] ? 1.2 : 3, ROPE);
          prop('cyl', jx + f[0] * 1.3, WET + 1.7, jz + f[1] * 1.3, .25, 3.4, .25, ROPE);
        }

        // Rope bridges link the ruins in a loop and run up to the lowest terrace.

        ruins.forEach(([px, pz, h], i) => {
          const [qx, qz, qh] = ruins[(i + 1) % ruins.length], y = WET + Math.min(h, qh) - .5;
          beam([px, y, pz], [qx, y, qz], .2, ROPE);
          stringLights([px, y + 1.4, pz], [qx, y + 1.4, qz], .8, 5, WARM);
          const [bx, bz] = Math.abs(px) / pw > Math.abs(pz) / pd ? [Math.sign(px) * (pw / 2 - .3), pz] : [px, Math.sign(pz) * (pd / 2 - .3)];
          beam([px, WET + Math.min(h - .5, 6), pz], [bx, TOP[3] + .2, bz], .25, ROPE);
        });

        // Pole barges drift between them, and the ferry ties up at a jetty under the stairs.

        for (let k = 0; k < 3; k++) {
          const px = (r() - .5) * pw * .6, pz = (r() - .5) * pd * .15, ry = r() * 6.3;
          prop('box', px, WET + .25, pz, 1.6, .5, 4, ROPE, ry);
          prop('cyl', px, WET + 2, pz, .15, 3.5, .15, ROPE, ry, .3);
          glow(px, WET + .9, pz, .4, .4, .4, [1.5, .7, .25]);
        }
        const fq = sides(3)[1], [jx, jz] = along(fq, 0, s / 2 + 3);
        prop('box', jx, WET + .5, jz, 1.6, .3, 6, ROPE);
        prop('box', jx + 2.2, WET + .4, jz, 2.4, .9, 6, [.2, .2, .22]);
        glow(jx + 2.2, WET + 1.3, jz + 2.4, .5, .5, .5, [1.6, .9, .4]);

        // Strings of lights hang across the pit, one layer from rim to rim and one lower between the middle terraces.

        const across = w < d;
        for (const [y, inset, n] of [[TOP[0] + 1, s / 2, 5], [TOP[2] + 3, 2.5 * s, 3]]) {
          const span = (across ? d : w) - 2 * inset - 3 * s;
          for (let i = 0; i < n; i++) {
            const t = (i / (n - 1) - .5) * span, c = i % 2 ? WARM : dim(pick(r, P), .8);
            const a = across ? [-w / 2 + inset, y, t] : [t, y, -d / 2 + inset], b = across ? [w / 2 - inset, y, t] : [t, y, d / 2 - inset];
            stringLights(a, b, 3, 14, c);
          }
        }

        // The name over the street front.

        const F = H.frame()?.front ?? { x: 0, z: 1 };
        textSign('SUNKEN CITY', F.x * (w / 2 + .4), RIM - 1, F.z * (d / 2 + .4), 18, 3.6, ryOf(F), WARM);
        return { hole: [w - 2 * s, d - 2 * s] };
      },
    },

    // White Beach: two kilometres of artificial silica sand that glows at night. A filter ring of lit floats curves 200 m offshore,
    // tidal harness bars calm the surf inside it, and security lights walk the waterline.

    whitebeach: {
      at: [432, 1056], reach: 400, minSide: 30, label: 'White Beach', labelY: 30,
      build(x, z, w, d, st, r) {
        const [cx, cz] = toW(0, 0), pts = [], P = pal(st), RING = 200, shore = [];
        const SHADE = [[.55, .12, .1], [.1, .25, .5], [.6, .48, .1], [.5, .5, .48], [.1, .42, .32]];
        for (const line of H.CITY.coast ?? []) for (let i = 0; i + 1 < line.length; i++) {
          const [ax, az] = line[i], [bx, bz] = line[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 14);
          for (let k = 0; k < n; k++) {
            const px = lerp(ax, bx, k / n), pz = lerp(az, bz, k / n);
            if (Math.hypot(px - cx, pz - cz) < 330) pts.push([px, pz, bz - az, -(bx - ax)]);
          }
        }
        // The drawn ground is the district outline, and the coast road runs out past it over the water.
        // The beach starts where both end.

        const ground = (wx, wz) => H.CITY.districts.some(({ poly: P }) => {
          let c = false;
          for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > wz) !== (P[j][1] > wz) && wx < (P[j][0] - P[i][0]) * (wz - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c;
          return c;
        });
        const segs = Object.values(H.CITY.streets).flat().flatMap(l => l.slice(1).map((q, k) => [l[k], q]))
          .filter(([[ax, az]]) => Math.hypot(ax - cx, az - cz) < 600);
        const road = (wx, wz) => segs.some(([[ax, az], [bx, bz]]) => {
          const ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((wx - ax) * ex + (wz - az) * ez) / (ex * ex + ez * ez || 1)));
          return Math.hypot(wx - ax - ex * t, wz - az - ez * t) < 13;
        });
        const SAND = 26;
        pts.forEach(([px, pz, nx, nz], i) => {
          const L = Math.hypot(nx, nz) || 1, [lx, lz] = toL(px, pz), [ox, oz] = toL(px + nx / L, pz + nz / L), u = ox - lx, v = oz - lz;
          // The sea lies on the side of the coast normal with no district ground 120 m out.

          const s = ground(px + nx / L * 120, pz + nz / L * 120) ? -1 : 1, su = u * s, sv = v * s, ry = Math.atan2(su, sv);

          // The beach starts where the ground and the road end. The edges are smoothed after this loop.

          const [w0x, w0z] = toW(lx, lz), [w1x, w1z] = toW(lx + su, lz + sv);
          let edge = 0;
          while (edge < 150 && (ground(px + (w1x - w0x) * edge, pz + (w1z - w0z) * edge) || road(px + (w1x - w0x) * edge, pz + (w1z - w0z) * edge))) edge += 2;
          shore.push([lx, lz, su, sv, ry, edge]);

          // Tidal harness bars halfway out, and the filter ring floats at 200 m.

          if (i % 4 === 2) {
            glow(lx + su * 110, -1.5, lz + sv * 110, 12, .25, .8, [.2, .6, .7], ry);
            prop('cyl', lx + su * 110, -1, lz + sv * 110, .3, 2, .3, [.3, .3, .3]);
          }
          glow(lx + su * RING, -1.2, lz + sv * RING, 2.2, .4, 2.2, [.6, 1.3, 1.5]);
          if (i % 3 === 0) {
            put(GLOWS.ring, lx + su * RING, -1.1, lz + sv * RING, 9, 9, 9, 0, 0, [1.4, 1.6, 1.8]);
            put(GLOWS.sphere, lx + su * RING, -1, lz + sv * RING, 1.4, 1.4, 1.4, 0, 0, [1.6, 1.7, 1.8]);
          }
        });

        // A matte sand ribbon runs out over the water from the smoothed edge, with the crowd on it.
        // Each edge takes the widest of its neighbours, then their average, so the ribbon runs straight.

        // Seaward directions are averaged over close neighbours too, so the ribbons bend round corners instead of folding.

        const near = (i, j) => j >= 0 && j < shore.length && Math.hypot(shore[j][0] - shore[i][0], shore[j][1] - shore[i][1]) < 45;
        const dirs = shore.map((_, i) => {
          let u = 0, v = 0;
          for (let j = i - 2; j <= i + 2; j++) if (near(i, j)) { u += shore[j][2]; v += shore[j][3]; }
          const L = Math.hypot(u, v) || 1;
          return [u / L, v / L];
        });
        shore.forEach((q, i) => { [q[2], q[3]] = dirs[i]; q[4] = Math.atan2(q[2], q[3]); });
        const wide = shore.map((_, i) => Math.max(...shore.slice(Math.max(0, i - 1), i + 2).map(q => q[5])));
        shore.forEach((q, i) => { const n = wide.slice(Math.max(0, i - 2), i + 3); q[5] = n.reduce((a, b) => a + b) / n.length; });
        shore.forEach(([lx, lz, su, sv, , edge], i) => {
          if (r() < .5) for (let k = 0; k < 3; k++) {
            const a = (r() - .5) * 14, b = edge + 3 + r() * (SAND - 6);
            glow(lx + su * b - sv * a, .95, lz + sv * b + su * a, .35, 1.7, .35, dim(pick(r, P), .5));
          }
          if (i % 5 === 0) glow(lx + su * (edge + 2), .95, lz + sv * (edge + 2), .3, 1.8, .3, [.6, .8, 1.7]);

          // Beach umbrellas in loose rows, each with a lounger or two beside it.

          for (let k = 0; k < 2; k++) {
            if (r() < .35) continue;
            const a = (r() - .5) * 12, b = edge + 5 + r() * (SAND - 10), ux = lx + su * b - sv * a, uz = lz + sv * b + su * a;
            prop('cyl', ux, 1.25, uz, .12, 2.5, .12, [.3, .3, .3]);
            prop('cone', ux, 2.6, uz, 3.4, .8, 3.4, pick(r, SHADE));
            for (let j = r() < .5 ? 1 : 2; j > 0; j--) {
              const o = j === 1 ? 1.2 : -1.2;
              prop('box', ux - sv * o + su * .8, .3, uz + su * o + sv * .8, .7, .25, 1.9, [.45, .44, .4], Math.atan2(su, sv));
            }
          }
        });

        // Ribbons join neighbouring shore points into quads. They break where the coast leaves the beach
        // or turns too sharply.

        const joined = i => i >= 0 && i + 1 < shore.length && Math.hypot(shore[i + 1][0] - shore[i][0], shore[i + 1][1] - shore[i][1]) <= 30
          && shore[i][2] * shore[i + 1][2] + shore[i][3] * shore[i + 1][3] >= .85;
        const ribbon = rows => {
          const idx = [];
          for (let i = 0; i + 1 < shore.length; i++) {
            if (!joined(i)) continue;
            for (let k = 0; k + 1 < rows; k++) {
              const a = i * rows + k, b = a + rows;
              idx.push(a, b, a + 1, a + 1, b, b + 1);
            }
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(shore.length * rows * 3), 3));
          g.setIndex(idx);
          return g;
        };

        // Sand: the top from the edge outward, then a front face down to the water.

        // On a relief the group stands at the block's ground. The beach, the surf and the surfer keep the sea's level.

        const sea = SURF.sea = -H.decor.position.y;
        const sand = ribbon(3), sp = sand.attributes.position.array;
        shore.forEach(([lx, lz, su, sv, , edge], i) => {
          [[edge, .05], [edge + SAND, .05], [edge + SAND, -2.2]].forEach(([o, y], k) => sp.set([lx + su * o, y, lz + sv * o], (i * 3 + k) * 3));
        });
        sand.computeVertexNormals();
        add(sand, new THREE.MeshStandardMaterial({ color: new THREE.Color(.55, .4, .22), roughness: 1, side: THREE.DoubleSide }), 0, sea);
        shore.forEach(q => { q[5] += SAND; });

        // Surf: three foam ribbons a third of a cycle apart, just above the sea. update() rolls each one in from
        // 22 m beyond the sand, widens it as it breaks and fades it as it runs up under the sand's edge.

        SURF.shore = shore;
        // Foam fades out over the last three points before each ribbon end or break.

        const reach = (i, d) => { let n = 0; while (n < 3 && joined(d > 0 ? i + n : i - n - 1)) n++; return n; };
        const fade = shore.flatMap((_, i) => { const f = Math.min(reach(i, 1), reach(i, -1)) / 3; return [f, f, f, f, f, f]; });
        SURF.waves = [0, 1, 2].map(() => {
          const g = ribbon(2);
          g.setAttribute('color', new THREE.Float32BufferAttribute(fade, 3));
          const m = add(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), 0, sea);
          m.frustumCulled = false;
          return m;
        });

        // A lone night surfer rides the first wave in on a board edged in neon. update() moves them with it.

        const surfer = new THREE.Group(), body = new THREE.MeshStandardMaterial({ color: new THREE.Color(.05, .05, .06), roughness: .6 });
        const board = new THREE.Mesh(new THREE.BoxGeometry(.6, .1, 2.3), new THREE.MeshStandardMaterial({ color: new THREE.Color(.8, .8, .78), roughness: .4 }));
        const rim = new THREE.Mesh(new THREE.BoxGeometry(.7, .04, 2.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, 1.8, 1.9) }));
        const legs = new THREE.Mesh(new THREE.BoxGeometry(.25, .8, .7).translate(0, .45, 0), body);
        const torso = new THREE.Mesh(new THREE.BoxGeometry(.3, .7, .4).translate(0, 1.15, .1), body);
        const head = new THREE.Mesh(new THREE.BoxGeometry(.22, .24, .22).translate(0, 1.65, .15), body);
        rim.position.y = -.04;
        surfer.add(board, rim, legs, torso, head);
        surfer.traverse(o => { o.userData.noTile = true; o.frustumCulled = false; });
        H.decor.add(surfer);
        SURF.surfer = { g: surfer, i: Math.floor(shore.length * .45) };

        // The name stands at the shore nearest the block and reads from the land. The camera looks from the land side.

        const S = seaward(cx, cz, 0), sx = S.x - S.u * 5, sz = S.z - S.v * 5;
        textSign('WHITE BEACH', sx, 9, sz, 40, 10, Math.atan2(-S.u, -S.v), [2.2, 2.3, 2.4]);
        for (const o of [-1, 1]) prop('cyl', sx - S.v * o * 16, 2.5, sz + S.u * o * 16, .5, 5, .5, [.35, .35, .35]);
        return { face: [-S.u, -S.v] };
      },
      update(t) {
        SURF.waves?.forEach((m, k) => {
          const ph = (t * .11 + k / 3) % 1, out = 22 - ph * 24, th = .4 + 2.2 * ph * ph, p = m.geometry.attributes.position;
          m.material.color.setRGB(.55, .65, .7).multiplyScalar(H.smooth(0, .35, ph) * (1 - H.smooth(.85, 1, ph)));
          SURF.shore.forEach(([lx, lz, su, sv, , edge], i) => {
            const o0 = edge + out - th / 2, o1 = edge + out + th / 2;
            p.setXYZ(i * 2, lx + su * o0, -1.75, lz + sv * o0);
            p.setXYZ(i * 2 + 1, lx + su * o1, -1.75, lz + sv * o1);
          });
          p.needsUpdate = true;
        });
        if (SURF.surfer) {
          const { g, i } = SURF.surfer, ph = (t * .11) % 1, out = 22 - ph * 24 - 1.2, [lx, lz, su, sv, , edge] = SURF.shore[i], al = (ph - .5) * 40;
          g.position.set(lx + su * (edge + out) - sv * al, SURF.sea - 1.6 + Math.sin(t * 1.9) * .12, lz + sv * (edge + out) + su * al);
          g.rotation.set(Math.sin(t * 1.3) * .08, Math.atan2(-sv, su), Math.sin(t * 1.9) * .1);
          g.visible = ph > .05 && ph < .8;
        }
      },
    },
  };
}
