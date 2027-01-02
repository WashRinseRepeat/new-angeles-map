// Esmeraldas: even 30-storey condo rows over an old plaza deck, pastel row shops, a shabby beach strip,
// the Malecón docks and pier, and Blue Sun Stadium. Lot kits read H.frame() and fall back to an s × s square.

import { K } from '../ground.js';

const ESM = { base: [.13, .11, .1], win: [1, .76, .45], street: [1, .58, .25],
  signs: [[.3, .8, 1.8], [1.6, .55, .15], [.4, 1.5, .5], [1.5, .3, .9]] };

const pick = (r, a) => a[Math.floor(r() * a.length)];
const dim = (rgb, k) => rgb.map(c => c * k);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const PASTEL = [[.2, .12, .09], [.07, .15, .14], [.19, .16, .07], [.14, .1, .16], [.09, .14, .08], [.18, .09, .07], [.16, .15, .13], [.08, .11, .17]];
const AWN = [[.24, .05, .04], [.04, .1, .22], [.22, .16, .03], [.04, .15, .08], [.18, .05, .13], [.2, .2, .18]];
const BOX = [[.22, .06, .04], [.05, .1, .22], [.2, .15, .04], [.05, .15, .08], [.15, .15, .16], [.17, .09, .03], [.04, .13, .16]];
const WARM = [1.3, .72, .32], SODIUM = [1.25, .6, .18], BLUE = [.3, .8, 1.8], COLD = [.8, .88, 1];
const LEAF = [.03, .1, .035], GROW = [.75, .16, .6], DARK = [.04, .04, .045], CONC = [.08, .072, .065];

const FOOD = ['CEVICHE', 'ENCEBOLLADO', 'MARISCOS', 'BOLONES', 'EMPANADAS', 'JUGOS', 'TACOS 24H', 'PAN DE YUCA', 'CERVEZA', 'NOODLES'];
const SHOP = [...FOOD, 'KARAOKE', 'DISCOS', 'BINGO', 'FARMACIA', 'BARBERIA', 'LAVANDERIA', 'LOTTO', 'ARCADE', 'GOAL!'];
const CLUB = ['SALSA', 'KARAOKE', "ROXY HT'S", "SUNNY BLU'S", 'THE BARN', 'DISCOS'];
const HOTEL = ['HOTEL', 'VACANCY', 'SUITES', 'MAR AZUL', 'OCEAN VIEW'];
const CALLE = ['CALLE 9', 'CALLE 73', 'CALLE 150', 'CALLE 151', 'CALLE 212', 'CALLE 327'];

// Coastal Ecuador: saturated house paint, plastic roof tanks, rust and bare rebar. Team colours for the fan towers.

const BRIGHT = [[.3, .07, .05], [.05, .16, .3], [.32, .25, .04], [.06, .24, .12], [.26, .08, .22], [.3, .15, .05], [.07, .22, .25], [.28, .26, .22]];
const TANK = [[.03, .08, .2], [.04, .04, .045], [.03, .11, .19]], RUST = [.13, .055, .03];
const TIENDA = ['TIENDA', 'CEDRON KOLA', 'BOLONES', 'MARIMBA', 'CYBER', 'PAN', 'ENCEBOLLADO'];
const TEAMS = [
  { name: 'GIANTS', a: [.3, .8, 1.8], b: [1.2, 1.25, 1.4], paint: [.03, .08, .22] },
  { name: 'YELLOWJACKETS', a: [1.8, 1.25, .1], b: [1.3, 1, .4], paint: [.24, .18, .02] },
  { name: 'SWORDFISH', a: [.2, 1.4, 1.3], b: [1.1, 1.2, 1.3], paint: [.03, .16, .16] },
  { name: 'LA JEFA', a: [1.5, .3, .9], b: [1.6, .9, .2], paint: [.2, .04, .12] },
];

export function kits(H) {
  const { SKINS, beacon, bld, flickerGlow, glow, lerp, prop, sign, stringLights, textSign } = H;
  const pool = (x, z, rad, rgb) => H.pool?.(x, z, rad, rgb);
  const puff = (x, y, z, rad, rgb) => H.puff?.(x, y, z, rad, rgb);
  const G = geo(H);

  // Showcase styles carry no district palette, so they get the Esmeraldas one.

  const own = st => st.signs ? st : { ...st, ...ESM };
  const grimy = st => ({ ...own(st), grime: .75, neon: .3, lit: .15 });
  const look = (st, r, k = .5, lit) => ({ ...st, base: pick(r, PASTEL).map((c, i) => lerp(st.base[i], c, k) * (.8 + .4 * r())), lit: lit ?? st.lit * (.8 + .5 * r()) });

  // Lot frame with a front. u runs along the front, v from the front face (0) to the back (S).

  const lot = (x, z, s) => {
    const F = H.frame(), W = F ? Math.min(F.w - 2, 70) : s, D = F ? Math.min(F.d - 2, 70) : s, fr = F?.front ?? { x: 0, z: 1 };
    const nx = Math.abs(fr.x) > Math.abs(fr.z) ? Math.sign(fr.x) : 0, nz = nx ? 0 : Math.sign(fr.z) || 1;
    return {
      W, D, nx, nz, L: nx ? D : W, S: nx ? W : D, ry: Math.atan2(nx, nz), face: nx > 0 ? 0 : nx < 0 ? 1 : nz > 0 ? 2 : 3,
      ends: nx ? [2, 3] : [0, 1],
      at: (u, v) => nx ? [x + nx * (W / 2 - v), z + u] : [x + u, z + nz * (D / 2 - v)],
      p3: (u, v, y) => nx ? [x + nx * (W / 2 - v), y, z + u] : [x + u, y, z + nz * (D / 2 - v)],
      box: (len, dep) => nx ? [dep, len] : [len, dep],
      bar: (len, dep, h) => nx ? [dep, h, len] : [len, h, dep],
    };
  };

  // Lit shop fronts with awnings and painted names along the lot front.

  const shops = (o, st, r, names = SHOP, y = 0) => {
    for (let u = -o.L / 2 + 1; u < o.L / 2 - 3;) {
      const uw = Math.min(o.L / 2 - 1 - u, 4 + r() * 4), c = u + uw / 2;
      if (r() < .85) {
        const [gx, gz] = o.at(c, -.1), [sx, sz] = o.box(uw * .85, .25);
        glow(gx, y + 1.5, gz, sx, 2.6, sz, dim(r() < .7 ? WARM : pick(r, st.signs), .3 + .45 * r()));
        const [ax, az] = o.at(c, -1), [bx, bz] = o.box(uw * .95, 2);
        prop('box', ax, y + 3.2, az, bx, .12, bz, pick(r, AWN));
        if (r() < st.neon * 1.2) {
          const [tx, tz] = o.at(c, -.35), tw = Math.min(uw * .9, 5);
          textSign(pick(r, names), tx, y + 4.2, tz, tw, tw / 4, o.ry, dim(pick(r, st.signs), .75));
        }
      }
      u += uw;
    }
  };

  // Curb planters, patchily tended, and a sodium pool in front.

  const curb = (o, r, n = 3) => {
    for (let k = 0; k < n; k++) {
      const [px, pz] = o.at((r() - .5) * (o.L - 4), -2.6);
      prop('box', px, .35, pz, 1.4, .7, 1.4, CONC);
      prop('box', px, .95, pz, 1.1, .6, 1.1, r() < .6 ? LEAF : [.08, .06, .03]);
    }
    const [px, pz] = o.at(0, -4);
    pool(px, pz, o.L * .35, dim(SODIUM, .06));
  };

  // Roof garden boxes with a green grow light.

  const garden = (x, z, w, d, y, r, n = 3) => {
    for (let k = 0; k < n; k++) prop('box', x + (r() - .5) * w * .7, y + .4, z + (r() - .5) * d * .7, 2 + r() * 4, .8, 2 + r() * 3, LEAF.map(c => c * (.7 + .6 * r())));
    if (r() < .6) glow(x, y + .9, z, Math.min(w * .3, 6), .1, Math.min(d * .3, 4), [.12, .4, .14]);
  };

  // A plastic water tank on a steel stand.

  const tank = (px, y, pz, r) => {
    prop('box', px, y + .4, pz, 2.2, .8, 2.2, [.14, .14, .15]);
    prop('cyl', px, y + 1.9, pz, 2, 2.2, 2, pick(r, TANK));
  };

  // Rooftop of a low or mid block centred at (u, v) in the lot frame: tanks, an unfinished floor of bare columns
  // and rebar, a terraza bar, or plain clutter.

  const rooftop = (o, u, v, l, d, y, st, r) => {
    const k = r();
    if (k < .35) for (let q = 1 + Math.floor(r() * Math.min(3, l / 5)); q > 0; q--) {
      const [px, pz] = o.at(u + (r() - .5) * (l - 3), v + (r() - .5) * (d - 3));
      tank(px, y, pz, r);
    } else if (k < .6) {
      const nu = Math.max(2, Math.round(l / 5)), nv = Math.max(2, Math.round(d / 5)), up = 1 + r() * .7;
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
        const [px, pz] = o.at(u - l / 2 + .5 + i * (l - 1) / (nu - 1), v - d / 2 + .5 + j * (d - 1) / (nv - 1));
        prop('box', px, y + up / 2, pz, .45, up, .45, [.17, .16, .15]);
        prop('cyl', px, y + up + .45, pz, .08, .9, .08, RUST);
      }
    } else if (k < .8) {
      const a = o.p3(u - l / 2 + 1, v, y + 3), c = o.p3(u + l / 2 - 1, v, y + 3);
      for (const p of [a, c]) prop('cyl', p[0], y + 1.5, p[2], .15, 3, .15, DARK);
      stringLights(a, c, .5, Math.max(3, Math.round(l / 2)), r() < .6 ? WARM : [1.4, .4, .8]);
      for (let q = Math.min(3, Math.floor(l / 6)); q > 0; q--) {
        const [px, pz] = o.at(u + (r() - .5) * (l - 4), v + (r() - .5) * (d - 4));
        prop('cyl', px, y + 1.1, pz, .1, 2.2, .1, DARK);
        prop('cone', px, y + 2.45, pz, 2.8, .6, 2.8, pick(r, AWN));
      }
    } else H.roof(...o.at(u, v), ...o.box(l, d), y, st, r);
  };

  // Lot kits that change with the shore: Malecón lots turn to docks and stilt blocs, beach lots to holiday flats.

  const zoned = fn => (x, z, s, st, b, r) => {
    const zone = G.zoneAt(...G.world(x, z));
    if (zone === 'malecon') { const k = r(); return (k < .45 ? K.esm_dockShed : k < .75 ? K.esm_stiltBloc : fn)(x, z, s, grimy(st), b, r, zone); }
    if (zone === 'shore' && r() < .7) return K.esm_beachFlats(x, z, s, st, b, r, zone);
    return fn(x, z, s, st, b, r, zone);
  };

  const K = {
    // Condo row: an old plaza-deck podium carrying one or two even 30-storey slabs, balcony bands and roof gardens.

    esm_condoRow: zoned((x, z, s, st0, b, r, zone) => {
      const st = own(st0), o = lot(x, z, s), deck = 12 + r() * 6;
      bld(x, z, o.W, o.D, deck, look(st, r, .3, .4), r, { skin: SKINS.bands, roof: false });
      shops(o, st, r);
      curb(o, r);
      const rows = o.S > 36 ? 2 : 1, dep = Math.min(18, o.S / rows - 5), len = o.L - 4;
      const h = (80 + 16 * r()) * clamp(b, .85, 1.2) * (zone === 'historic' ? 1.35 : 1);
      for (let i = 0; i < rows; i++) {
        const v = o.S * (i + .5) / rows, [cx, cz] = o.at(0, v), [sx, sz] = o.box(len, dep), cs = look(st, r, .35);
        bld(cx, cz, sx, sz, h, cs, r, { y0: deck, skin: r() < .7 ? SKINS.grid : SKINS.bands });
        for (const side of [-1, 1]) for (let y = deck + 7; y < deck + h - 4; y += 12.8) {
          if (r() < .25) continue;
          const bw = len * (.35 + .55 * r()), [px, pz] = o.at((r() - .5) * (len - bw), v + side * (dep / 2 + .3)), [bx, bz] = o.box(bw, .25);
          glow(px, y, pz, bx, .16, bz, dim(WARM, .14 + .1 * r()));
        }

        // Crown: roof garden, a cluster of water tanks, the street number on a roof frame, or a low pitched cap.

        const top = deck + h, crown = r();
        if (crown < .4) garden(cx, cz, sx, sz, top, r);
        else if (crown < .65) for (let q = 2 + Math.floor(r() * 3); q > 0; q--) { const [px, pz] = o.at((r() - .5) * (len - 6), v + (r() - .5) * (dep - 5)); tank(px, top, pz, r); }
        else if (crown < .85) {
          const tw = Math.min(len * .6, 20), fv = v - dep / 2 + 1.5, [px, pz] = o.at(0, fv - .45);
          for (const su of [-1, 1]) { const [qx, qz] = o.at(su * tw * .4, fv); prop('box', qx, top + 2, qz, .4, 4, .4, DARK); }
          textSign(pick(r, CALLE), px, top + 4 + tw / 8, pz, tw, tw / 4, o.ry, dim(pick(r, st.signs), .9));
        } else bld(cx, cz, sx * .97, sz * .97, 4 + dep * .15, cs, r, { y0: top, shape: 'gable', lit: 0, roof: false });

        // Some rows paint a full-height colour band on both end walls.

        if (r() < .45) {
          const paint = pick(r, BRIGHT);
          for (const su of [-1, 1]) { const [px, pz] = o.at(su * (len / 2 + .2), v), [bx, bz] = o.box(.3, dep * (.3 + .3 * r())); prop('box', px, deck + h / 2, pz, bx, h - 1, bz, paint); }
        }
        if (r() < .7) sign(cx, cz, sx, sz, deck + h, st, r, dim(pick(r, st.signs), .7 + .4 * r()), { face: pick(r, o.ends), blade: true, y: deck + 14 + r() * (h - 34), sh: 8 + r() * 10, sw: 2.2 });
      }
      for (let k = 0; k < 3; k++) { const [px, pz] = o.at((k - 1) * len * .35, rows > 1 ? o.S / 2 : o.S * .08); H.put(H.GLOWS.sphere, px, deck + 4, pz, .7, .7, .7, 0, 0, dim(SODIUM, .8)); }
    }),

    // Row shops: narrow pastel houses of three to five floors over lit shops, rooftop terraces strung with lights.

    esm_rowShops: zoned((x, z, s, st0, b, r) => {
      const st = own(st0), o = lot(x, z, s), dep = Math.min(14, o.S * .55), tops = [];
      for (let u = -o.L / 2 + .5; u < o.L / 2 - 2;) {
        const uw = Math.min(o.L / 2 - .5 - u, 4.5 + r() * 3.5), h = (9 + r() * 8) * clamp(b, .8, 1.2), c = u + uw / 2;
        const [bx, bz] = o.at(c, dep / 2), [sx, sz] = o.box(uw - .25, dep);
        bld(bx, bz, sx, sz, h, look(st, r, .8), r, { skin: r() < .6 ? SKINS.sparse : SKINS.grid, roof: r() < .35 });
        tops.push([bx, h, bz]);
        if (r() < .35) garden(bx, bz, sx, sz, h, r, 1);
        u += uw;
      }
      shops(o, st, r);
      curb(o, r, 4);
      for (let k = 0; k + 1 < tops.length; k += 1 + Math.floor(r() * 2)) {
        const a = tops[k], c = tops[Math.min(tops.length - 1, k + 1 + Math.floor(r() * 2))];
        if (r() < .6) stringLights([a[0], a[1] + 1.8, a[2]], [c[0], c[1] + 1.8, c[2]], .6, 5, r() < .7 ? WARM : dim(pick(r, st.signs), .7));
      }

      // The back half: a second, taller walk-up row or a yard with a water tank.

      if (o.S - dep > 10) {
        const bd = Math.min(16, o.S - dep - 3), [bx, bz] = o.at(0, o.S - bd / 2), [sx, sz] = o.box(o.L - 3, bd);
        if (r() < .6) bld(bx, bz, sx, sz, (16 + r() * 12) * clamp(b, .8, 1.2), look(st, r, .6), r, { skin: SKINS.grid });
        else { prop('box', bx, .1, bz, sx, .2, sz, CONC); prop('cyl', bx, 2.5, bz, 3, 5, 3, [.06, .07, .1]); }
      }
    }),

    // Radial tower: an isolated starscraper on a podium, light lines radiating from its foot, a plain blue crown.

    esm_radialTower: zoned((x, z, s, st0, b, r, zone) => {
      const st = own(st0), o = lot(x, z, s), ph = 12 + r() * 4;
      if (Math.min(o.W, o.D) < 30 && zone !== 'historic') return K.esm_condoRow(x, z, s, st0, b, r);
      bld(x, z, o.W, o.D, ph, look(st, r, .2, .4), r, { skin: SKINS.bands, roof: false });
      shops(o, st, r);
      curb(o, r, 2);
      const tw = Math.min(o.W, o.D) * (.5 + .1 * r()), oct = r() < .4, th = (140 + 100 * r()) * clamp(b, .8, 1.2) * (zone === 'historic' ? 1.25 : 1);
      const ts = { ...st, base: dim(st.base, .8), lit: .28 };
      const h1 = th * (.62 + .1 * r()), shape = oct ? 'oct' : 'box', skin = r() < .5 ? SKINS.curtain : SKINS.fins;
      bld(x, z, tw, tw, h1, ts, r, { y0: ph, shape, skin, roof: false });
      bld(x, z, tw * .78, tw * .78, th - h1, ts, r, { y0: ph + h1, shape, skin, roof: false });
      const top = ph + th, cw = tw * .78;
      if (oct) H.put(H.GLOWS.ring, x, top - 3, z, cw * 1.04, 1, cw * 1.04, 0, 0, dim(BLUE, .55));
      else for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) glow(x + dx * (cw / 2 + .2), top - 3, z + dz * (cw / 2 + .2), dx ? .3 : cw, 1.2, dz ? .3 : cw, dim(BLUE, .55));
      glow(x, ph + h1 + .2, z, tw * 1.01, .4, tw * 1.01, dim(BLUE, .3));
      prop('box', x, top + 2, z, cw * .5, 4, cw * .5, DARK);
      prop('cyl', x, top + 14, z, .5, 20, .5, [.15, .15, .15]);
      beacon(x, top + 24.5, z, r);
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4 + .3, R = Math.min(o.W, o.D) / 2 - 1, c = Math.cos(a), sn = Math.sin(a);
        H.beam([x + c * tw * .6, ph + .1, z + sn * tw * .6], [x + c * R, ph + .1, z + sn * R], .35, dim(SODIUM, .3), 'glow');
      }
      if (r() < .5) H.holo(x, z, tw, tw, ph + h1 * .5, r, o.face, tw * .8);
      sign(x, z, tw, tw, ph + h1, st, r, dim(pick(r, st.signs), .8), { face: o.face, blade: false, y: ph + 8, sw: tw * .5, sh: 3 });
    }),

    // Beach flats: tiny candy-coloured holiday blocks with flickering signs, a boardwalk and a littered strip of sand.

    esm_beachFlats(x, z, s, st0, b, r) {
      const st = own(st0), o = lot(x, z, s), [sx0, sz0] = G.seaLocal(x, z), seaFront = sx0 * o.nx + sz0 * o.nz > .3;
      const fd = Math.min(12, o.S * .5), v0 = seaFront ? o.S - fd / 2 : fd / 2, vb = seaFront ? o.S * .3 : o.S - (o.S - fd) / 2;
      const n = clamp(Math.floor(o.L / 11), 2, 4), uw = o.L / n;
      for (let k = 0; k < n; k++) {
        const c = -o.L / 2 + uw * (k + .5), h = (12 + r() * 8) * clamp(b, .8, 1.15), [bx, bz] = o.at(c, v0), [sx, sz] = o.box(uw - 1.5, fd);
        bld(bx, bz, sx, sz, h, look({ ...st, base: [.2, .18, .16] }, r, .9, .25 + .2 * r()), r, { skin: SKINS.grid, roof: r() < .5 });
        for (let y = 4; y < h - 2; y += 3.3) { const [px, pz] = o.at(c, v0 - fd / 2 - .4), [gx, gz] = o.box(uw - 2, .3); prop('box', px, y, pz, gx, .15, gz, [.2, .2, .2]); }
        const [tx, tz] = o.at(c, v0 - fd / 2 - .3), tw = Math.min(uw * .7, 7), col = dim(pick(r, [[1.6, .3, .9], [.3, 1.2, 1.5], [1.6, .9, .2]]), .8);
        if (!seaFront) textSign(pick(r, HOTEL), tx, h - 2, tz, tw, tw / 4, o.ry, col);
        flickerGlow(tx, h - 3.3, tz, ...o.bar(tw * .9, .15, .2), col, r);
      }
      if (!seaFront) shops(o, st, r, FOOD);

      // Sand, umbrellas, loungers and litter on the other side, behind a lit boardwalk.

      const bd = o.S - fd - 1, [cx, cz] = o.at(0, vb), [sx, sz] = o.box(o.L, bd);
      prop('box', cx, .05, cz, sx, .1, sz, [.14, .12, .085]);
      const wv = seaFront ? o.S - fd - 1.5 : fd + 1.5, [wx, wz] = o.at(0, wv), [px, pz] = o.box(o.L, 2.6);
      prop('box', wx, .35, wz, px, .3, pz, [.12, .08, .05]);
      const lamps = [];
      for (let k = 0; k < 4; k++) { const [lx, lz] = o.at(-o.L / 2 + o.L * (k + .5) / 4, wv); prop('cyl', lx, 2, lz, .2, 4, .2, DARK); lamps.push([lx, 4, lz]); }
      for (let k = 0; k + 1 < lamps.length; k++) stringLights(lamps[k], lamps[k + 1], .5, 5, r() < .5 ? WARM : [1.4, .4, .8]);
      for (let k = 2 + Math.floor(r() * 3); k > 0; k--) {
        const [ux, uz] = o.at((r() - .5) * (o.L - 4), vb + (r() - .5) * bd * .6);
        prop('cyl', ux, 1.2, uz, .1, 2.4, .1, DARK);
        prop('cone', ux, 2.4, uz, 3, .7, 3, pick(r, AWN));
      }
      for (let k = 4; k > 0; k--) { const [ux, uz] = o.at((r() - .5) * o.L, vb + (r() - .5) * bd); prop('box', ux, .2, uz, .4 + r(), .3, .3 + r() * .6, pick(r, BOX)); }
    },

    // Stilt bloc: a cheap Weyland condo slab raised on bare pilings, slightly askew, with mist at its feet.

    esm_stiltBloc(x, z, s, st0, b, r) {
      const st = own(st0), o = lot(x, z, s), len = Math.min(o.L - 4, 44), dep = Math.min(o.S - 6, 15), lift = 6 + r() * 2;
      const [cx, cz] = o.at(0, o.S / 2), [sx, sz] = o.box(len, dep), tilt = (r() - .5) * .07;
      for (let i = 0; i < 5; i++) for (const j of [-1, 0, 1]) {
        const [px, pz] = o.at(-len / 2 + 2 + i * (len - 4) / 4, o.S / 2 + j * (dep / 2 - 1.5));
        prop('cyl', px, lift / 2, pz, 1.1, lift, 1.1, [.06, .06, .055]);
      }
      prop('box', cx, lift - .4, cz, sx + 1, .8, sz + 1, CONC, tilt);
      bld(cx, cz, sx, sz, 28 + r() * 14, { ...st, base: [.08, .09, .09], win: [.7, .85, .95], lit: .2, grime: .7 }, r, { y0: lift, ry: tilt, skin: SKINS.bands });
      const [tx, tz] = o.at(0, o.S / 2 - dep / 2 - .4);
      textSign('BLOC E69', tx, lift + 3, tz, 8, 2, o.ry, [.5, .65, .7]);
      for (let k = 0; k < 4; k++) { const [px, pz] = o.at((r() - .5) * len, o.S / 2 + (r() - .5) * dep); puff(px, 1.5, pz, 4 + r() * 3, [.1, .11, .12]); }
      for (let k = 0; k < 3; k++) { const [px, pz] = o.at((r() - .5) * len * .8, o.S / 2 + (r() - .5) * dep * .6); flickerGlow(px, .6, pz, .5, .5, .5, [1.4, .55, .15], r); }
      const [sx2, sz2] = o.at(len / 2 + 2, o.S / 2);
      bld(sx2, sz2, ...o.box(3, 4), lift + 30, { ...st, base: [.07, .07, .07], lit: .4 }, r, { skin: SKINS.bands, roof: false });
    },

    // School block: a worn low L of classrooms with a floodlit football court on the roof.

    esm_schoolBlock(x, z, s, st0, b, r) {
      const st = own(st0), o = lot(x, z, s), h = 15 + r() * 8, dep = Math.min(16, o.S * .55), len = o.L - 3;
      const [cx, cz] = o.at(0, dep / 2), [sx, sz] = o.box(len, dep), cs = look(st, r, .5, .3);
      bld(cx, cz, sx, sz, h, cs, r, { skin: SKINS.bands, roof: false });
      const cw = Math.min(len - 4, 30), cd = Math.min(dep - 3, 15), [cxs, czs] = o.box(cw, cd);
      prop('box', cx, h + .1, cz, cxs, .2, czs, [.03, .08, .11]);
      glow(cx, h + .25, cz, cxs * .9, .05, czs * .9, [.04, .07, .05]);
      glow(cx, h + .3, cz, ...o.bar(cw * .9, .15, .05), [.35, .35, .3]);
      glow(cx, h + .3, cz, ...o.bar(.15, cd * .9, .05), [.35, .35, .3]);
      for (const su of [-1, 1]) for (const sv of [-1, 1]) {
        const [px, pz] = o.at(su * cw / 2, dep / 2 + sv * cd / 2);
        prop('cyl', px, h + 5, pz, .3, 10, .3, DARK);
        glow(px, h + 10.2, pz, 1.4, .5, 1.4, [1.2, 1.15, 1]);
      }
      pool(cx, cz, Math.max(cw, cd) * .6, [.06, .06, .05]);
      if (o.S - dep > 10) { const gd = Math.min(18, o.S - dep - 2), [gx, gz] = o.at(0, dep + gd / 2 + .5), [g1, g2] = o.box(len * .7, gd); bld(gx, gz, g1, g2, 9, cs, r, { skin: SKINS.sparse, roof: false }); prop('cyl', gx, 9, gz, gd, len * .7, gd * .3, [.09, .09, .1], o.nx ? 0 : Math.PI / 2, Math.PI / 2); }
      const [tx, tz] = o.at(0, -.3);
      textSign(r() < .5 ? 'SAN MIGUEL' : 'ESCUELA 150', tx, 6, tz, 10, 2.5, o.ry, dim(BLUE, .6));
      curb(o, r, 2);
    },

    // Eat Row: a canopy of food stalls on the street, steam and string lights, a music club behind.

    esm_eatRow: zoned((x, z, s, st0, b, r) => {
      const st = own(st0), o = lot(x, z, s), cd = 6;
      const [kx, kz] = o.at(0, cd / 2), [ks, kd] = o.box(o.L - 1, cd);
      prop('box', kx, 4, kz, ks, .2, kd, pick(r, AWN));
      for (let u = -o.L / 2 + 2; u < o.L / 2 - 2; u += 3.5 + r()) {
        const [gx, gz] = o.at(u, 1), [gs, gd] = o.box(2.8, .6);
        glow(gx, 1, gz, gs, .8, gd, dim(r() < .6 ? [1.5, .6, .18] : WARM, .45 + .3 * r()));
        if (r() < .55) { const [tx, tz] = o.at(u, -.2); textSign(pick(r, FOOD), tx, 3.3, tz, 3, .75, o.ry, dim(pick(r, st.signs), .8)); }
        if (r() < .5) { const [px, pz] = o.at(u, 2.5); puff(px, 4.6 + r() * 2, pz, 1.5 + r(), [.16, .14, .12]); }
      }
      for (let k = 0; k < 3; k++) {
        const [ax, az] = o.at(-o.L / 2 + o.L * k / 3, 0), [cx, cz] = o.at(-o.L / 2 + o.L * (k + 1) / 3, -6);
        stringLights([ax, 5, az], [cx, 5, cz], 1, 6, r() < .6 ? WARM : dim(pick(r, st.signs), .7));
      }
      for (let k = 3; k > 0; k--) { const [px, pz] = o.at((r() - .5) * (o.L - 4), -3.5); prop('box', px, .45, pz, 1.4, .9, 1.4, [.12, .09, .06]); }
      const [px, pz] = o.at(0, -3);
      pool(px, pz, o.L * .4, [.12, .07, .03]);
      if (o.S > cd + 8) {
        const bd = o.S - cd - 1, [bx, bz] = o.at(0, cd + bd / 2 + .5), [bs, bdd] = o.box(o.L - 2, bd), h = (12 + r() * 10) * clamp(b, .8, 1.2);
        bld(bx, bz, bs, bdd, h, look(st, r, .7, .3), r, { skin: SKINS.sparse });
        const [tx, tz] = o.at(0, cd + .2), tw = Math.min(o.L * .6, 14), col = dim(pick(r, [[1.5, .3, .9], [.3, .8, 1.8]]), 1.1);
        textSign(pick(r, CLUB), tx, h - 3, tz, tw, tw / 4, o.ry, col);
        flickerGlow(tx, h - 3 - tw / 8 - .4, tz, ...o.bar(tw, .15, .15), col, r);
      }
    }),

    // Dock shed: a barrel-roofed Malecón warehouse with sodium loading bays, containers and a prisec floodlight.

    esm_dockShed(x, z, s, st0, b, r) {
      const st = grimy(st0), o = lot(x, z, s), dep = o.S * .65, len = o.L - 2, h = 10 + r() * 6;
      const [cx, cz] = o.at(0, o.S - dep / 2), [sx, sz] = o.box(len, dep);
      bld(cx, cz, sx, sz, h, { ...st, base: [.09, .085, .08] }, r, { skin: SKINS.sparse, roof: false });
      prop('cyl', cx, h, cz, dep, len, dep * .3, [.07, .075, .08], o.nx ? 0 : Math.PI / 2, Math.PI / 2);
      for (let u = -len / 2 + 4; u < len / 2 - 3; u += 7) {
        const [gx, gz] = o.at(u, o.S - dep - .1), [gs, gd] = o.box(4.5, .2);
        glow(gx, 2.3, gz, gs, 4, gd, r() < .7 ? dim(SODIUM, .45) : [.05, .04, .03]);
      }
      for (let k = 2 + Math.floor(r() * 4); k > 0; k--) {
        const [px, pz] = o.at((r() - .5) * (len - 8), (o.S - dep) * (.25 + .5 * r())), [bx, bz] = o.box(6.1, 2.4);
        for (let q = 1 + Math.floor(r() * 3); q > 0; q--) prop('box', px, q * 2.6 - 1.3, pz, bx, 2.5, bz, pick(r, BOX));
      }
      const [mx, mz] = o.at(len / 2 - 2, 1);
      prop('cyl', mx, 9, mz, .5, 18, .5, DARK);
      glow(mx, 18, mz, 2.4, .4, .8, COLD);
      pool(mx, mz, 16, [.08, .09, .1]);
      for (const y of [1, 2.2]) H.beam(o.p3(-len / 2, -.5, y), o.p3(len / 2, -.5, y), .08, [.5, .18, .06], 'glow');
      if (r() < .3) {
        const [tx, tz] = o.at(0, o.S - dep - .3);
        textSign("SALTY'S", tx, h - 2, tz, 10, 2.5, o.ry, [1.5, .3, .9]);
        stringLights(o.p3(-len / 2, o.S - dep - .5, 5), o.p3(len / 2, o.S - dep - .5, 5), .8, 8, WARM);
      }
    },

    // Needle tower: a dark Historic starscraper of offset shafts, steps or a blade fin, carrying a telescoping
    // broadcast needle with red beacons. A coloured light seam climbs one corner of each shaft.

    esm_needleTower: zoned((x, z, s, st0, b, r, zone) => {
      const st = own(st0), o = lot(x, z, s);

      // Starscrapers belong to Historic Esmeraldas. In the Streets most of them stay condo towers.

      if (Math.min(o.W, o.D) < 24 || (zone !== 'historic' && r() < .8)) return K.esm_fanTower(x, z, s, st0, b, r);
      const ph = 9 + r() * 6;
      bld(x, z, o.W, o.D, ph, look(st, r, .2, .4), r, { skin: SKINS.bands, roof: false });
      shops(o, st, r);
      curb(o, r, 2);
      const th = (170 + 110 * r()) * clamp(b, .8, 1.25) * (zone === 'historic' ? 1.2 : 1);
      const ts = { ...st, base: dim(st.base, .5 + .25 * r()), lit: .2 + .12 * r() };
      const tl = Math.min(o.L - 4, 46) * (.62 + .2 * r()), td = Math.min(o.S - 4, 34) * (.6 + .2 * r()), vc = o.S / 2;
      const skin = pick(r, [SKINS.fins, SKINS.curtain, SKINS.grid]), form = pick(r, ['pair', 'pair', 'step', 'blade']);

      // Parts as [u, v, length, depth, y0, height].

      const parts = [];
      if (form === 'pair') parts.push([-tl * .2, vc, tl * .6, td, ph, th * (.62 + .14 * r())], [tl * .27, vc + td * .05, tl * .46, td * .8, ph, th]);
      else if (form === 'step') { let y = ph; for (const [k, f] of [.5, .3, .2].entries()) { parts.push([k * tl * .06, vc + k * td * .08, tl * (1 - .2 * k), td * (1 - .22 * k), y, th * f]); y += th * f; } }
      else parts.push([0, vc, tl, td, ph, th * (.8 + .08 * r())], [tl / 2 - .9, vc, 2.4, td * .7, ph, th]);
      const seam = dim(pick(r, [BLUE, [1.5, .3, .9], COLD, [1.6, .55, .15]]), 1.1), side = r() < .5 ? -1 : 1;
      for (const [u, v, l, d, y0, h] of parts) {
        const [cx, cz] = o.at(u, v), [sx, sz] = o.box(l, d);
        bld(cx, cz, sx, sz, h, ts, r, { y0, skin, roof: false });
        if (l > 4) { const [gx, gz] = o.at(u + side * (l / 2 + .45), v - d / 2 - .45); glow(gx, y0 + h / 2, gz, .5, h, .5, seam); }
      }

      // Crown on the tallest part: a pyramid cap, a dark cap ringed with cold light, or plain roof clutter.

      const top = parts.reduce((a, p) => p[4] + p[5] > a[4] + a[5] ? p : a), [tx, tz] = o.at(top[0], top[1]), yt = top[4] + top[5];
      const [csx, csz] = o.box(top[2], top[3]), m = Math.min(top[2], top[3]), crown = form === 'blade' ? 1 : r();
      let my = yt;
      if (crown < .35) { bld(tx, tz, csx, csz, m * .9, ts, r, { y0: yt, shape: 'pyr', lit: 0 }); my = yt + m * .5; }
      else if (crown < .7) {
        prop('box', tx, yt + 2.5, tz, csx * .9, 5, csz * .9, DARK);
        for (const y of [yt - 2.5, yt - 7]) for (const [dx, dz] of FACES4) glow(tx + dx * (csx / 2 + .25), y, tz + dz * (csz / 2 + .25), dx ? .2 : csx, .5, dz ? .2 : csz, dim(COLD, .6));
        my = yt + 5;
      } else H.roof(tx, tz, csx, csz, yt, st, r);

      // Telescoping needle, and on some pairs a shorter second one.

      const needle = (nx, ny, nz, h) => {
        prop('box', nx, ny + 1.5, nz, 4, 3, 4, DARK);
        let y = ny + 3;
        for (const [f, w] of [[.42, 1.5], [.33, .8], [.25, .35]]) { prop('cyl', nx, y + h * f / 2, nz, w, h * f, w, [.16, .16, .17]); y += h * f; beacon(nx, y + .5, nz, r); }
      };
      needle(tx, my, tz, th * (.28 + .22 * r()));
      if (form === 'pair' && r() < .45) { const p = parts[0], [px, pz] = o.at(p[0], p[1]); needle(px, p[4] + p[5], pz, th * .15); }
      if (r() < .5) H.holo(x, z, o.W, o.D, ph + 18, r, o.face, Math.min(o.L * .5, 20));
      sign(x, z, o.W, o.D, ph, st, r, dim(pick(r, st.signs), .8), { face: o.face, blade: false, y: ph - 2.5, sw: Math.min(o.L * .5, 16), sh: 2.4 });
    }),

    // Fan tower: a 35-storey condo slab, or a twin pair on a skybridge, with balcony ribbons, end walls painted
    // in a home team's colours and a team crown: a scoreboard sign, a painted tank drum or a pennant mast.

    esm_fanTower: zoned((x, z, s, st0, b, r, zone) => {
      const st = own(st0), o = lot(x, z, s);
      if (Math.min(o.W, o.D) < 20) return K.esm_portales(x, z, s, st0, b, r);
      const team = pick(r, TEAMS), deck = 12 + r() * 5;
      bld(x, z, o.W, o.D, deck, look(st, r, .3, .4), r, { skin: SKINS.bands, roof: false });
      shops(o, st, r);
      curb(o, r);
      const twin = o.L > 34 && r() < .5, h = (105 + 40 * r()) * clamp(b, .85, 1.2) * (zone === 'historic' ? 1.2 : 1);
      const len = twin ? (o.L - 12) / 2 : Math.min(o.L - 6, 40), dep = Math.min(o.S - 8, 16 + r() * 4), vc = o.S / 2;
      const us = twin ? [-(len / 2 + 2.5), len / 2 + 2.5] : [0], cs = look(st, r, .3), rail = pick(r, [[.16, .16, .15], [.1, .1, .1], team.paint]);
      const ribbon = 3.2 * (1 + Math.floor(r() * 2)), crown = pick(r, ['board', 'board', 'drum', 'pennant']);
      for (const u of us) {
        const [cx, cz] = o.at(u, vc), [sx, sz] = o.box(len, dep), hk = h * (twin ? .92 + .08 * r() : 1), top = deck + hk;
        bld(cx, cz, sx, sz, hk, cs, r, { y0: deck, skin: SKINS.grid, roof: crown !== 'board' });
        for (const fv of [-1, 1]) for (let y = deck + 5; y < top - 3; y += ribbon) {
          const [px, pz] = o.at(u, vc + fv * (dep / 2 + .6)), [bx, bz] = o.box(len + .6, 1.4);
          prop('box', px, y, pz, bx, .3, bz, rail);
        }

        // Team colours: a painted band and a light seam on each end wall.

        for (const su of [-1, 1]) {
          const [px, pz] = o.at(u + su * (len / 2 + .2), vc), [bx, bz] = o.box(.3, dep * .4);
          prop('box', px, deck + hk / 2, pz, bx, hk - 2, bz, team.paint);
          const [gx, gz] = o.at(u + su * (len / 2 + .7), vc);
          glow(gx, deck + hk / 2, gz, ...o.bar(.3, .7, hk - 4), dim(team.a, .9));
        }
        if (crown === 'board') {
          const bw = len * .85, by = top + 9, [bx, bz] = o.at(u, vc);
          for (const su of [-1, 1]) { const [qx, qz] = o.at(u + su * bw * .35, vc); prop('box', qx, top + 2.5, qz, .6, 5, .6, DARK); }
          prop('box', bx, by, bz, ...o.bar(bw, 1, 8), team.paint);
          for (const fv of [-1, 1]) {
            const [tx, tz] = o.at(u, vc + fv * .7);
            textSign(team.name, tx, by, tz, bw * .9, Math.min(bw * .9 / 4, 7), o.ry + (fv > 0 ? Math.PI : 0), team.a);
          }
          for (const y of [by - 4.4, by + 4.4]) glow(bx, y, bz, ...o.bar(bw, 1.2, .4), dim(team.b, .7));
        } else if (crown === 'drum') {
          const [bx, bz] = o.at(u, vc), dr = Math.min(len, dep) * .7;
          prop('cyl', bx, top + 1.5 + 4, bz, dr, 8, dr, team.paint);
          H.put(H.GLOWS.ring, bx, top + 5.5, bz, dr * 1.04, 1, dr * 1.04, 0, 0, dim(team.a, .8));
          H.put(H.GLOWS.ring, bx, top + 1.5, bz, dr * 1.04, 1, dr * 1.04, 0, 0, dim(team.b, .4));
        } else {
          const [bx, bz] = o.at(u + len * .3, vc);
          prop('cyl', bx, top + 14, bz, .5, 28, .5, [.15, .15, .15]);
          glow(bx + 3.2, top + 24, bz, 6, 3.5, .2, dim(team.a, .7));
          beacon(bx, top + 28.5, bz, r);
        }
      }
      if (twin) {
        const by = deck + h * (.45 + .25 * r()), [bx, bz] = o.at(0, vc), [sx, sz] = o.box(5.2, dep * .4);
        bld(bx, bz, sx, sz, 5, cs, r, { y0: by, roof: false, kibble: false, skin: SKINS.curtain, lit: .6 });
        glow(bx, by - .25, bz, sx * .98, .15, sz * .98, dim(team.a, .5));
      }
    }),

    // Terrace row: a condo block stepping back from the street, or from both sides, with a roof garden, string
    // lights and umbrellas on every step and a painted stair core at one end.

    esm_terraceRow: zoned((x, z, s, st0, b, r, zone) => {
      const st = own(st0), o = lot(x, z, s);
      if (o.L < 22 || o.S < 16) return K.esm_casas(x, z, s, st0, b, r);
      const n = 3 + Math.floor(r() * 3), both = o.S > 28 && r() < .45;
      const L = o.L - 9, th = (10 + 5 * r()) * clamp(b, .85, 1.2) * (zone === 'historic' ? 1.2 : 1);
      const step = Math.min((o.S - 2) * (both ? .4 : .7) / n, 6.5), cs = look(st, r, .45), cu = (r() < .5 ? -1 : 1) * (L / 2 + 2.2);
      shops(o, st, r);
      curb(o, r);
      for (let k = 0; k < n; k++) {
        const vf = 1 + k * step, vb = o.S - 1 - (both ? k * step : 0), y0 = k * th, yt = y0 + th, [cx, cz] = o.at(0, (vf + vb) / 2), [sx, sz] = o.box(L, vb - vf);
        bld(cx, cz, sx, sz, th, k ? cs : { ...cs, lit: .45 }, r, { y0, skin: k ? SKINS.grid : SKINS.bands, roof: false });
        if (k === n - 1) { rooftop(o, 0, (vf + vb) / 2, L, vb - vf, yt, st, r); break; }

        // The exposed step: a planter along the edge with a grow light, then lights or umbrellas.

        for (const [ev, dir] of both ? [[vf, 1], [vb, -1]] : [[vf, 1]]) {
          const [px, pz] = o.at(0, ev + dir * .75), [bx, bz] = o.box(L * .94, 1.1);
          prop('box', px, yt + .45, pz, bx, .9, bz, LEAF.map(c => c * (.8 + .5 * r())));
          glow(px, yt + 1.05, pz, bx * .97, .08, bz * .97, [.1, .34, .12]);
          const vm = ev + dir * step / 2;
          if (r() < .6) stringLights(o.p3(-L / 2 + .5, vm, yt + 3), o.p3(L / 2 - .5, vm, yt + 3), .5, Math.round(L / 2.5), r() < .7 ? WARM : dim(pick(r, st.signs), .7));
          else for (let q = Math.floor(L / 9); q > 0; q--) {
            const [ux, uz] = o.at((r() - .5) * (L - 4), vm + dir * .6);
            prop('cyl', ux, yt + 1.1, uz, .1, 2.2, .1, DARK);
            prop('cone', ux, yt + 2.45, uz, 2.8, .6, 2.8, pick(r, AWN));
          }
        }
      }

      // Stair core: a painted tower with a lit slot window, standing above the top step.

      const ch = n * th + 5, [kx, kz] = o.at(cu, o.S / 2), [ksx, ksz] = o.box(4, Math.min(8, o.S - 4)), paint = pick(r, BRIGHT);
      bld(kx, kz, ksx, ksz, ch, { ...st, base: paint, lit: .1 }, r, { skin: SKINS.sparse, kibble: false });
      const [gx, gz] = o.at(cu, o.S / 2 - Math.min(8, o.S - 4) / 2 - .25), [gsx, gsz] = o.box(.7, .2);
      glow(gx, ch / 2 + 2, gz, gsx, ch - 8, gsz, dim(pick(r, st.signs), .45));
    }),

    // Portales: a Guayaquil-style arcade block. Upper floors ride over the sidewalk on columns; the shops sit
    // back in a lit gallery with hanging signs. Ledges or balconettes, a cornice, and a busy roof.

    esm_portales: zoned((x, z, s, st0, b, r) => {
      const st = own(st0), o = lot(x, z, s), floors = 2 + Math.floor(r() * 4 * clamp(b, .7, 1.3)), ah = 4.4 + r() * .8, fh = 3.3;
      const L = o.L - 1, dep = Math.min(o.S - 2, 11 + r() * 7), arc = 2.8 + r() * .6, top = ah + floors * fh;
      const cs = look(st, r, .85, .3 + .2 * r()), trim = cs.base.map(c => Math.min(.45, c * 1.7 + .06));
      const [gx, gz] = o.at(0, arc + (dep - arc) / 2), [gsx, gsz] = o.box(L, dep - arc);
      bld(gx, gz, gsx, gsz, ah, { ...st, lit: .55 }, r, { skin: SKINS.bands, roof: false, kibble: false });
      const [ux, uz] = o.at(0, dep / 2), [usx, usz] = o.box(L, dep);
      bld(ux, uz, usx, usz, top - ah, cs, r, { y0: ah, skin: r() < .6 ? SKINS.grid : SKINS.sparse, roof: false });

      // Columns and lintel, a lit soffit, and the shop fronts in the gallery.

      const nc = Math.max(3, Math.round(L / 3.8)), bay = (L - 1) / (nc - 1);
      for (let i = 0; i < nc; i++) { const [px, pz] = o.at(-L / 2 + .5 + i * bay, .5); prop('box', px, ah / 2, pz, .7, ah, .7, trim); }
      const [lx, lz] = o.at(0, .5);
      prop('box', lx, ah - .35, lz, ...o.bar(L, .8, .7), trim);
      const [sx, sz] = o.at(0, arc / 2 + .7), [ssx, ssz] = o.box(L * .94, arc * .6);
      glow(sx, ah - .3, sz, ssx, .08, ssz, dim(WARM, .35));
      for (let i = 0; i + 1 < nc; i++) {
        const c = -L / 2 + .5 + (i + .5) * bay;
        if (r() < .8) { const [px, pz] = o.at(c, arc - .25), [bx, bz] = o.box(bay * .75, .2); glow(px, 1.6, pz, bx, 2.6, bz, dim(r() < .65 ? WARM : pick(r, st.signs), .3 + .4 * r())); }
        if (r() < .45 + st.neon * .5) { const [px, pz] = o.at(c, .5), tw = Math.min(bay * .8, 3.2); textSign(pick(r, SHOP), px, ah - 1.3, pz, tw, tw / 4, o.ry, dim(pick(r, st.signs), .8)); }
      }

      // Upper facade: floor ledges or balconettes on alternate bays, a painted band, a cornice and blade signs.

      const balc = r() < .5;
      for (let f = 1; f < floors; f++) {
        const y = ah + f * fh - .1;
        if (!balc) { const [px, pz] = o.at(0, -.25); prop('box', px, y, pz, ...o.bar(L + .2, .5, .18), trim); continue; }
        for (let i = f % 2; i + 1 < nc; i += 2) {
          const c = -L / 2 + .5 + (i + .5) * bay, [px, pz] = o.at(c, -.45), [rx, rz] = o.at(c, -.85);
          prop('box', px, y, pz, ...o.bar(bay * .6, 1, .2), trim);
          prop('box', rx, y + .5, rz, ...o.bar(bay * .6, .06, .8), [.22, .22, .21]);
          if (r() < st.lit * 1.5) { const [dx, dz] = o.at(c, -.12); glow(dx, y + 1.2, dz, ...o.bar(1.1, .1, 2), dim(WARM, .3)); }
        }
      }
      const [kx, kz] = o.at(0, -.3);
      prop('box', kx, top - .2, kz, ...o.bar(L + .6, .9, .7), trim);
      if (r() < .6) sign(ux, uz, usx, usz, top, st, r, dim(pick(r, st.signs), .9), { face: o.face, blade: true, y: ah + 1.5 + (top - ah) / 2, sh: Math.max(3, top - ah - 3), sw: 1.3 });
      rooftop(o, 0, dep / 2, L, dep, top, st, r);
      curb(o, r, 2);

      // Behind: a yard, or a taller walk-up on deep lots.

      if (o.S - dep > 10) {
        const bd = Math.min(16, o.S - dep - 3), [bx, bz] = o.at(0, o.S - bd / 2), [bsx, bsz] = o.box(L - 2, bd);
        if (r() < .6) bld(bx, bz, bsx, bsz, top + 3 + r() * 9, look(st, r, .6), r, { skin: SKINS.grid });
        else prop('box', bx, .1, bz, bsx, .2, bsz, CONC);
      }
    }),

    // Casas: self-built coastal houses in loud paint, two to four floors, each different. Roll-up shutters or a
    // lit tienda below, cantilevered balconies, and roofs of tanks, rebar for the next floor, or a terraza.

    esm_casas: zoned((x, z, s, st0, b, r) => {
      const st = own(st0), o = lot(x, z, s), dep = Math.min(o.S * .6, 9 + r() * 5);
      for (let u = -o.L / 2 + .4; u < o.L / 2 - 3;) {
        const uw = Math.min(o.L / 2 - .4 - u, 5 + r() * 3.5), c = u + uw / 2, fl = 2 + Math.floor(r() * 3 * clamp(b, .8, 1.3)), h = fl * 3.1;
        const cs = { ...st, base: pick(r, BRIGHT).map(q => q * (.75 + .4 * r())), lit: st.lit * (.7 + .6 * r()) };
        const [bx, bz] = o.at(c, dep / 2), [sx, sz] = o.box(uw - .3, dep);
        bld(bx, bz, sx, sz, h, cs, r, { skin: r() < .5 ? SKINS.sparse : SKINS.grid, roof: false, kibble: false });
        const [fx, fz] = o.at(c, -.12), [fsx, fsz] = o.box(uw * .7, .2);
        if (r() < .45) {
          prop('box', fx, 1.35, fz, fsx, 2.7, fsz, [.1, .1, .11]);
          if (r() < .6) { const [lx, lz] = o.at(c, -.35); glow(lx, .4, lz, fsx * .9, .5, fsz, dim(WARM, .4)); }
        } else {
          const [gx, gz] = o.at(c, -.15);
          glow(gx, 1.4, gz, fsx, 2.4, fsz, dim(r() < .7 ? WARM : pick(r, st.signs), .35 + .3 * r()));
          if (r() < .55) { const [tx, tz] = o.at(c, -.4), tw = Math.min(uw * .8, 4.5); textSign(pick(r, TIENDA), tx, 3.1, tz, tw, tw / 4, o.ry, dim(pick(r, st.signs), .8)); }
        }
        if (fl > 1 && r() < .75) {
          const y = 3.1 * (1 + Math.floor(r() * (fl - 1))), [px, pz] = o.at(c, -.6), [rx, rz] = o.at(c, -1.2), bw = uw * .75;
          prop('box', px, y, pz, ...o.bar(bw, 1.3, .22), [.1, .095, .09]);
          prop('box', rx, y + .56, rz, ...o.bar(bw, .06, .9), pick(r, [DARK, [.2, .2, .2], RUST]));
          if (r() < .6) { const [dx, dz] = o.at(c, -.12); glow(dx, y + 1.2, dz, ...o.bar(1.2, .1, 2), dim(WARM, .3)); }
        }
        rooftop(o, c, dep / 2, uw - .3, dep, h, st, r);
        u += uw;
      }

      // A painted mural on the exposed end wall, a street cart, and a washing line in the back yard.

      if (r() < .4) { const [mx, mz] = o.at(-o.L / 2 + .2, dep / 2), [msx, msz] = o.box(.2, dep * .7); prop('box', mx, 3.5, mz, msx, 5, msz, pick(r, BRIGHT).map(q => q * 1.6)); }
      if (r() < .5) {
        const [px, pz] = o.at((r() - .5) * (o.L - 6), -2.2);
        prop('box', px, .6, pz, 1.8, 1, 1, [.14, .1, .07]);
        prop('cone', px, 2.4, pz, 2.6, .6, 2.6, pick(r, AWN));
        glow(px, 1.7, pz, .3, .3, .3, [1.8, 1.1, .5]);
      }
      curb(o, r, 2);
      if (o.S - dep > 8) {
        const lv = dep + (o.S - dep) / 2, a = o.p3(-o.L / 2 + 3, lv, 2.6), e = o.p3(o.L / 2 - 3, lv, 2.6);
        for (const p of [a, e]) prop('cyl', p[0], 1.3, p[2], .12, 2.6, .12, DARK);
        for (let k = 1; k < 8; k++) if (r() < .7) { const t = k / 8; prop('box', lerp(a[0], e[0], t), 2.1 - .3 * 4 * t * (1 - t), lerp(a[2], e[2], t), .6, .8, .6, pick(r, BRIGHT).map(q => q * 1.8)); }
      }
    }),
  };

  return K;
}

export const tiers = {
  esmeraldas: {
    0: ['esm_rowShops', 'esm_rowShops', 'esm_casas', 'esm_casas', 'esm_portales', 'esm_portales', 'esm_eatRow', 'esm_schoolBlock', 'park',
      'esm_condoRow', 'esm_condoRow', 'esm_terraceRow', 'esm_fanTower', 'esm_needleTower'],
    1: ['esm_condoRow', 'esm_condoRow', 'esm_condoRow', 'esm_terraceRow', 'esm_terraceRow', 'esm_portales', 'esm_portales', 'esm_fanTower', 'esm_rowShops', 'esm_casas', 'esm_eatRow', 'esm_schoolBlock'],
    2: ['esm_condoRow', 'esm_condoRow', 'esm_condoRow', 'esm_fanTower', 'esm_fanTower', 'esm_needleTower', 'esm_needleTower', 'esm_radialTower', 'esm_terraceRow', 'esm_terraceRow', 'esm_rowShops'],
  },
};

// Shared geometry: world and local frames, the coast and the sub-zones.

function geo(H) {
  const COAST = H.CITY.coast?.[0] ?? [];
  const coastNear = (x, z) => {
    let d = Infinity, px = x, pz = z;
    for (let i = 0; i + 1 < COAST.length; i++) {
      const [ax, az] = COAST[i], [bx, bz] = COAST[i + 1], dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      const qx = ax + t * dx, qz = az + t * dz, e = Math.hypot(x - qx, z - qz);
      if (e < d) { d = e; px = qx; pz = qz; }
    }
    return { d, x: px, z: pz };
  };
  const world = (x, z) => {
    const F = H.frame();
    if (!F) return [x, z];
    const dx = x - F.cx, dz = z - F.cz;
    return [(F.tx ?? F.cx) + dx * F.c + dz * F.s, (F.tz ?? F.cz) - dx * F.s + dz * F.c];
  };
  const local = (X, Z) => { const F = H.frame(); return F ? [X * F.c - Z * F.s, X * F.s + Z * F.c] : [X, Z]; };

  // Unit vector toward the nearest coast, in the current frame, and the distance to it.

  const sea = (x = 0, z = 0) => {
    const [X, Z] = world(x, z), c = coastNear(X, Z), [ux, uz] = local(c.x - X, c.z - Z), L = Math.hypot(ux, uz) || 1;
    return { ux: ux / L, uz: uz / L, d: c.d };
  };
  const seaLocal = (x, z) => { if (!H.frame()) return [0, 0]; const s = sea(x, z); return [s.ux, s.uz]; };

  // The north-west waterfront is the Malecón and its docks. Other coast is beach.

  const zoneAt = (X, Z) => {
    if (!H.frame()) return 'streets';
    const sub = H.subareaAt(X, Z), d = coastNear(X, Z).d;
    if (sub === 'The Malecon' || (d < 260 * K && Z < 110 * K && X < -1500 * K && X > -2150 * K)) return 'malecon';
    if (d < 140 * K) return 'shore';
    if (sub === 'Historic Esmeraldas') return 'historic';
    return 'streets';
  };
  return { coastNear, world, local, sea, seaLocal, zoneAt };
}

// Block kits: the plaza-deck superblock, Parque Soleado and the harbour container yard.

export function blocks(H) {
  const { SKINS, GLOWS, beacon, bld, glow, holo, prop, put, sign, stringLights, textSign, flickerGlow } = H;
  const pool = (x, z, rad, rgb) => H.pool?.(x, z, rad, rgb);
  const puff = (x, y, z, rad, rgb) => H.puff?.(x, y, z, rad, rgb);
  const G = geo(H);
  const own = st => st.signs ? st : { ...st, ...ESM };
  const lamp = (x, y, z, rgb = SODIUM) => put(GLOWS.sphere, x, y, z, .8, .8, .8, 0, 0, dim(rgb, .8));
  const tank = (px, y, pz, r) => { prop('box', px, y + .4, pz, 2.2, .8, 2.2, [.14, .14, .15]); prop('cyl', px, y + 1.9, pz, 2, 2.2, 2, pick(r, TANK)); };

  // Plaza deck: one old deck over the whole block, shops beneath, three or four even condo rows on top.

  function deckBlock(x, z, w, d, st0, r) {
    const st = own(st0), deck = 16 + r() * 5;
    prop('box', x, deck, z, w, 1.4, d, CONC);
    glow(x, deck - .8, z, w * .92, .1, d * .92, [.1, .06, .025]);
    for (let i = 0, nx = Math.max(2, Math.round(w / 20)); i <= nx; i++) for (let j = 0, nz = Math.max(2, Math.round(d / 20)); j <= nz; j++)
      if (i === 0 || j === 0 || i === nx || j === nz || r() < .3) prop('cyl', x - w / 2 + 1 + i * (w - 2) / nx, deck / 2, z - d / 2 + 1 + j * (d - 2) / nz, 1.4, deck, 1.4, [.07, .065, .06]);

    // Shops under the deck edge on all four sides, and a sodium rail on the deck lip.

    for (const [nx, nz] of FACES4) {
      const span = nx ? d : w, out = (nx ? w : d) / 2 - 1.5;
      for (let u = -span / 2 + 4; u < span / 2 - 4; u += 6 + r() * 3) {
        if (r() < .25) continue;
        const px = x + nx * out + (nz ? u : 0), pz = z + nz * out + (nx ? u : 0);
        glow(px, 1.6, pz, nx ? .25 : 4, 2.8, nx ? 4 : .25, dim(r() < .7 ? WARM : pick(r, st.signs), .3 + .4 * r()));
      }
      glow(x + nx * (w / 2 + .1), deck + 1.1, z + nz * (d / 2 + .1), nx ? .15 : w, .15, nx ? d : .15, dim(SODIUM, .4));
      if (r() < .7) textSign(pick(r, CALLE), x + nx * (w / 2 + .3), deck - 2.4, z + nz * (d / 2 + .3), 8, 2, Math.atan2(nx, nz), dim(BLUE, .5));
    }

    // Rows along the long side.

    const along = w >= d, L = (along ? w : d) - 12, S = along ? d : w, n = clamp(Math.floor(S / 30), 2, 4), dep = Math.min(17, S / n - 9);
    const h = (84 + 14 * r());
    for (let k = 0; k < n; k++) {
      const v = -S / 2 + S * (k + .5) / n, cx = along ? x : x + v, cz = along ? z + v : z, sx = along ? L : dep, sz = along ? dep : L;
      const cs = { ...st, base: pick(r, PASTEL).map((c, i) => lerp(st.base[i], c, .35)) };
      const hk = h * (.94 + .1 * r()), top = deck + .7 + hk, cr = r();
      bld(cx, cz, sx, sz, hk, cs, r, { y0: deck + .7, skin: SKINS.grid, roof: cr < .6 });
      for (const side of [-1, 1]) for (let y = deck + 8; y < deck + hk - 4; y += 12.8) if (r() < .7) {
        const bw = L * (.3 + .6 * r()), o = (r() - .5) * (L - bw);
        glow(along ? cx + o : cx + side * (dep / 2 + .3), y, along ? cz + side * (dep / 2 + .3) : cz + o, along ? bw : .25, .16, along ? .25 : bw, dim(WARM, .16));
      }

      // Row crown: roof garden, water tanks, a team scoreboard on posts, or a low pitched cap. Some rows carry
      // balcony ribbons on the long faces, some a painted band on the end walls.

      if (cr < .35) for (let q = 3; q > 0; q--) prop('box', cx + (r() - .5) * sx * .7, top + .4, cz + (r() - .5) * sz * .7, 3 + r() * 3, .8, 2 + r() * 2, LEAF);
      else if (cr < .6) for (let q = 2 + Math.floor(r() * 3); q > 0; q--) tank(cx + (r() - .5) * (sx - 5), top, cz + (r() - .5) * (sz - 5), r);
      else if (cr < .8) {
        const t = pick(r, TEAMS), bw = Math.min(L * .6, 30);
        for (const su of [-1, 1]) prop('box', along ? cx + su * bw * .35 : cx, top + 2.5, along ? cz : cz + su * bw * .35, .6, 5, .6, DARK);
        prop('box', cx, top + 8.5, cz, along ? bw : 1, 7, along ? 1 : bw, t.paint);
        for (const fs of [-1, 1]) textSign(t.name, along ? cx : cx + fs * .7, top + 8.5, along ? cz + fs * .7 : cz, bw * .9, Math.min(bw * .9 / 4, 6), along ? (fs > 0 ? 0 : Math.PI) : fs * Math.PI / 2, t.a);
        for (const y of [top + 4.7, top + 12.3]) glow(cx, y, cz, along ? bw : 1.2, .4, along ? 1.2 : bw, dim(t.b, .6));
      } else bld(cx, cz, along ? sx * .97 : sz * .97, along ? sz * .97 : sx * .97, 4 + dep * .15, cs, r, { y0: top, shape: 'gable', lit: 0, roof: false, ry: along ? 0 : Math.PI / 2 });
      if (r() < .3) for (const side of [-1, 1]) for (let y = deck + 6; y < top - 3; y += 6.4)
        prop('box', along ? cx : cx + side * (dep / 2 + .6), y, along ? cz + side * (dep / 2 + .6) : cz, along ? L + .6 : 1.4, .3, along ? 1.4 : L + .6, [.15, .15, .14]);
      if (r() < .4) { const paint = pick(r, BRIGHT); for (const side of [-1, 1]) prop('box', along ? cx + side * (L / 2 + .2) : cx, deck + .7 + hk / 2, along ? cz : cz + side * (L / 2 + .2), along ? .3 : dep * .45, hk - 1, along ? dep * .45 : .3, paint); }
      sign(cx, cz, sx, sz, deck + hk, st, r, dim(pick(r, st.signs), .8 + .4 * r()), { face: along ? (r() < .5 ? 0 : 1) : (r() < .5 ? 2 : 3), blade: true, y: deck + 16 + r() * (hk - 36), sh: 10 + r() * 8, sw: 2.4 });
      if (k + 1 < n) {

        // Deck plaza between rows: planters and lamps.

        const g = v + S / n / 2;
        for (let u = -L / 2 + 6; u < L / 2 - 4; u += 14) {
          const px = along ? x + u : x + g, pz = along ? z + g : z + u;
          prop('box', px, deck + 1.1, pz, 2, .8, 2, LEAF);
          lamp(px + 3, deck + 4.5, pz + 3);
        }
      }
    }
  }

  // Parque Soleado: fake grass and plascrete courts between starscrapers, lit by mall ads, fire barrels at night.

  function parque(x, z, w, d, st0, r) {
    if (H.frame() && G.zoneAt(...G.world(x, z)) !== 'historic' && r() < .8) return deckBlock(x, z, w, d, st0, r);
    const st = own(st0), tw = Math.min(w, d) * .27;
    prop('box', x, .1, z, w, .2, d, [.03, .09, .035]);
    const courts = [[-w * .18, -d * .12, [.03, .06, .12]], [w * .12, d * .14, [.13, .06, .03]], [w * .14, -d * .16, [.03, .06, .12]]];
    for (const [cx, cz, c] of courts) {
      prop('box', x + cx, .25, z + cz, w * .22, .1, d * .2, c);
      glow(x + cx, .32, z + cz, w * .2, .04, .12, [.3, .3, .28]);
      glow(x + cx, .32, z + cz, .12, .04, d * .18, [.3, .3, .28]);
    }
    pool(x, z, Math.min(w, d) * .45, [.06, .04, .09]);

    // Starscrapers on three corners, ad faces turned to the park.

    for (const [sx, sz, face] of [[-1, -1, 0], [1, -1, 1], [-1, 1, 0]]) {
      const tx = x + sx * (w / 2 - tw / 2 - 2), tz = z + sz * (d / 2 - tw / 2 - 2), th = 120 + r() * 80;
      bld(tx, tz, tw, tw, th, { ...st, base: dim(st.base, .8), lit: .26 }, r, { skin: SKINS.curtain, shape: r() < .5 ? 'oct' : 'box' });
      holo(tx, tz, tw, tw, 30 + r() * 40, r, face, tw * .85);
      sign(tx, tz, tw, tw, th, st, r, dim(pick(r, st.signs), 1.1), { face: sz > 0 ? 3 : 2, blade: false, y: 20 + r() * 30, sw: tw * .7, sh: 9 });
      put(GLOWS.ring, tx, th - 2, tz, tw * 1.1, 1, tw * 1.1, 0, 0, dim(BLUE, .4));
    }

    // The mall on the fourth corner throws ad light over the grass.

    const mx = x + w / 2 - tw - 2, mz = z + d / 2 - tw * .6 - 2;
    bld(mx, mz, tw * 2, tw * 1.2, 22, { ...st, lit: .35 }, r, { skin: SKINS.bands });
    for (const t of ['BLUE SUN', 'GOAL!']) { glow(mx - tw * .5 + (t === 'GOAL!') * tw, 14, mz - tw * .6 - .3, tw * .8, 8, .2, dim(pick(r, st.signs), .45)); }
    textSign('PARQUE SOLEADO', x, 4, z + d / 2 - 1, 14, 3.5, 0, dim([.4, 1.5, .5], .7));
    for (let k = 0; k < 5; k++) {
      const px = x + (r() - .5) * w * .6, pz = z + (r() - .5) * d * .6;
      prop('cyl', px, .5, pz, .7, 1, .7, [.1, .05, .03]);
      flickerGlow(px, 1.2, pz, .6, .6, .6, [1.6, .6, .15], r);
      puff(px, 4, pz, 2.5, [.1, .09, .09]);
    }
    for (let k = 0; k < 6; k++) put(GLOWS.sphere, x + (r() - .5) * w * .8, 6, z + (r() - .5) * d * .8, .6, .6, .6, 0, 0, dim(COLD, .6));
  }

  // Harbour yard: container stacks in bays, two rail gantries and floodlight masts. Inland blocks get a deck block.

  function harbour(x, z, w, d, st, r) {
    if (H.frame() && G.coastNear(...G.world(x, z)).d > 320 * K || G.zoneAt(...G.world(x, z)) === 'historic') return deckBlock(x, z, w, d, st, r);
    prop('box', x, .1, z, w, .2, d, [.045, .045, .05]);
    const cols = Math.floor((w - 8) / 6.8), rows = Math.floor((d - 16) / 3);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      if (r() < .35 || j % 5 === 4) continue;
      const cx = x - (cols - 1) * 3.4 + i * 6.8, cz = z - (rows - 1) * 1.5 + j * 3;
      const n = 1 + Math.floor(r() * 3);
      prop('box', cx, n * 1.3, cz, 6.1, n * 2.6, 2.4, pick(r, BOX));
    }
    for (const gx of [-w * .25, w * .25]) {
      const yel = [.12, .15, .2], span = d - 6, hh = 22;
      for (const s of [-1, 1]) for (const dx of [-3, 3]) prop('box', x + gx + dx, hh / 2, z + s * span / 2, .9, hh, .9, yel);
      for (const dx of [-3, 3]) prop('box', x + gx + dx, hh, z, 1.2, 1.4, span + 3, yel);
      prop('box', x + gx, hh - .5, z + (r() - .5) * span * .6, 7.5, 2.4, 3.5, yel);
      beacon(x + gx, hh + 1.2, z + span / 2, r);
      glow(x + gx, hh - 2, z, 1, .2, span * .8, dim([1.3, .5, .1], .4));
    }
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const mx = x + sx * (w / 2 - 2), mz = z + sz * (d / 2 - 2);
      prop('cyl', mx, 14, mz, .7, 28, .7, DARK);
      glow(mx, 28, mz, 3.2, .5, 1.2, COLD);
      pool(mx - sx * 8, mz - sz * 8, 22, [.09, .1, .11]);
    }
    const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => [x + sx * w / 2, 1.2, z + sz * d / 2]);
    for (let k = 0; k < 4; k++) H.beam(C[k], C[(k + 1) % 4], .1, [.45, .15, .05], 'glow');
  }

  return {
    esm_deckBlock: { zone: 'esmeraldas', build: deckBlock },
    esm_parque: { zone: 'esmeraldas', build: parque },
    esm_harbour: { zone: 'esmeraldas', build: harbour },
  };
}

const FACES4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const lerp = (a, b, t) => a + (b - a) * t;

// Landmarks: Blue Sun Stadium, Chinca Agroplex, Esmeraldas Prison, Puerto Maritimo with the Malecón pier, Arcology E42.

export function landmarks(H) {
  const { THREE, SKINS, GLOWS, beacon, beam, bld, glow, holo, prop, put, stringLights, textSign, flickerGlow } = H;
  const pool = (x, z, rad, rgb) => H.pool?.(x, z, rad, rgb);
  const puff = (x, y, z, rad, rgb) => H.puff?.(x, y, z, rad, rgb);
  const G = geo(H);
  const own = st => st.signs ? st : { ...st, ...ESM };
  const lamp = (x, z, h, rgb) => { prop('cyl', x, h / 2, z, .35, h, .35, DARK); put(GLOWS.sphere, x, h + .3, z, .9, .9, .9, 0, 0, dim(rgb, .9)); pool(x, z, h * .9, dim(rgb, .07)); };

  // Moving parts get their own meshes in the landmark group, because shared instances are frozen into tiles after the build.
  // They serve the offshore prison. On a relief the group stands at the shore block's ground, so they drop back to the sea's level.

  const _o = new THREE.Object3D(), _v = new THREE.Vector3(), _c = new THREE.Color(), _y = new THREE.Vector3(0, 1, 0);
  const mover = (geo, mat, n) => {
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.userData.noTile = true; m.frustumCulled = false; m.position.y = -H.decor.position.y;
    H.decor.add(m);
    return m;
  };
  const additive = (rgb, map = null) => new THREE.MeshBasicMaterial({ color: new THREE.Color(...rgb), map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const SWEEP = { lights: [] };

  // Frame along the sea: u points to the nearest coast, v runs along it. P(a, b, y) is a local point.

  const shore = () => {
    const s = G.sea(), vx = -s.uz, vz = s.ux;
    return { ...s, vx, vz, ang: Math.atan2(s.ux, s.uz), P: (a, b, y = 0) => [s.ux * a + vx * b, y, s.uz * a + vz * b] };
  };

  return {

    // Blue Sun Stadium: a glowing blue dome over a lit concourse drum, the split field showing through,
    // threedee projectors and event beams on the rim.

    esm_stadium: {
      at: [205, 452], label: 'Blue Sun Stadium', minSide: 80, reach: 500, labelY: 110, face: [.71, .71],
      build(x, z, w, d, st, r) {
        const R = clamp(Math.min(w, d) / 2 + 14, 55, 80), wall = 22, dh = R * .55;
        prop('cyl', x, .15, z, (R + 16) * 2, .3, (R + 16) * 2, [.05, .05, .055]);
        pool(x, z, R + 30, [.03, .08, .18]);
        bld(x, z, R * 2, R * 2, wall, { ...own(st), base: [.06, .07, .09], win: [.5, .75, 1.1], lit: .45 }, r, { shape: 'cyl', skin: SKINS.bands, roof: false });
        put(GLOWS.ring, x, wall + .2, z, R * 2.02, 1, R * 2.02, 0, 0, dim(BLUE, .9));
        put(GLOWS.ring, x, 1.5, z, R * 2.08, 1, R * 2.08, 0, 0, dim(BLUE, .45));

        // Shell: an additive blue cap and a wire lattice inside it.

        const cap = new THREE.SphereGeometry(1, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2);
        const shell = new THREE.Mesh(cap, new THREE.MeshBasicMaterial({ color: new THREE.Color(.05, .17, .45), transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        const grid = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(.12, .4, .9), wireframe: true, transparent: true, opacity: .5, depthWrite: false }));
        for (const m of [shell, grid]) { m.position.set(x, wall, z); m.scale.set(R, dh, R); H.decor.add(m); }

        // Ribs: sixteen meridians of light strips.

        for (let k = 0; k < 16; k++) {
          const a = k * Math.PI / 8;
          let p = null;
          for (let q = 0; q <= 6; q++) {
            const t = q / 6 * Math.PI / 2, n = [x + Math.cos(a) * Math.cos(t) * R * 1.005, wall + Math.sin(t) * dh * 1.005, z + Math.sin(a) * Math.cos(t) * R * 1.005];
            if (p) beam(p, n, .5, dim(BLUE, .55), 'glow');
            p = n;
          }
        }
        for (const t of [.35, .7]) put(GLOWS.ring, x, wall + Math.sin(t * Math.PI / 2) * dh, z, 2 * R * Math.cos(t * Math.PI / 2), 1, 2 * R * Math.cos(t * Math.PI / 2), 0, 0, dim(BLUE, .5));
        put(GLOWS.sphere, x, wall + dh, z, 8, 2, 8, 0, 0, dim(BLUE, 1.2));

        // Split field: a baseball diamond on one half, a football pitch on the other.

        prop('cyl', x, .6, z, R * 1.7, .3, R * 1.7, [.03, .1, .04]);
        glow(x, .8, z, R * 1.5, .05, R * 1.1, [.05, .16, .06]);
        const bx = x - R * .38, s = R * .28;
        for (let k = 0; k < 4; k++) {
          const a0 = k * Math.PI / 2, a1 = a0 + Math.PI / 2;
          beam([bx + Math.cos(a0) * s, .95, z + Math.sin(a0) * s], [bx + Math.cos(a1) * s, .95, z + Math.sin(a1) * s], .35, [.8, .7, .5], 'glow');
        }
        for (let k = -3; k <= 3; k++) glow(x + R * .4 + k * R * .07, .95, z, .25, .05, R * .9, [.6, .6, .6]);
        glow(x, .95, z, .4, .05, R * 1.1, [.7, .7, .7]);

        // Stands: stepped tiers inside the drum, light masts and the name on four sides.

        for (let k = 0; k < 4; k++) bld(x, z, R * (1.95 - k * .1), R * (1.95 - k * .1), 5 + k * 4, { ...own(st), base: [.07, .07, .08], lit: .05 }, r, { shape: 'cyl', y0: 0, roof: false, skin: SKINS.sparse });
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI / 2 + Math.PI / 4;
          textSign('BLUE SUN', x + Math.cos(a) * (R + .6), 12, z + Math.sin(a) * (R + .6), 34, 8.5, Math.atan2(Math.cos(a), Math.sin(a)), [.5, 1.2, 2.4]);
        }

        // Projectors on the rim with holo shows above them. Their event beams lean out and cross slowly over the dome.

        for (let k = 0; k < 6; k++) {
          const a = k * Math.PI / 3 + .2, px = x + Math.cos(a) * R * .96, pz = z + Math.sin(a) * R * .96;
          prop('box', px, wall + 2, pz, 3, 4, 3, DARK);
          H.laser([px, wall + 4, pz], [px + Math.cos(a) * 50, 420, pz + Math.sin(a) * 50], .3, dim(BLUE, .9), { sweep: [.35, .08, .09, r() * 6.3] });
        }
        for (const k of [0, 1]) holo(x, z, R * .9, R * .9, wall + dh + 20, r, k * 2, 30);
        for (let k = 0; k < 20; k++) { const a = k * Math.PI / 10; lamp(x + Math.cos(a) * (R + 12), z + Math.sin(a) * (R + 12), 8, [.6, .85, 1.3]); }
      },
    },

    // Chinca Agroplex: a windowless 340 m slab banded with hundreds of thin magenta grow-light stripes.

    esm_agroplex: {
      at: [335, 372], label: 'Chinca Agroplex', minSide: 50, reach: 500, labelY: 380, face: [0, 1],
      build(x, z, w, d, st, r) {
        const W = Math.min(w * .75, 80), D = Math.min(d * .5, 34), Ht = 330 + r() * 30, py = 18;
        bld(x, z, w - 4, d - 4, py, { ...own(st), base: [.07, .07, .065], lit: .3 }, r, { skin: SKINS.bands, roof: false });
        bld(x, z, W, D, Ht, { ...own(st), base: [.055, .06, .055], lit: .01, grime: .3 }, r, { y0: py, skin: SKINS.sparse, roof: false });
        let k = 0;
        for (let y = py + 3; y < py + Ht - 6; y += 2.2, k++) {
          if (r() < .1) continue;
          const c = k % 9 === 0 ? dim(GROW, .9) : k % 2 ? dim(GROW, .38) : dim([.45, .12, .7], .35);
          glow(x, y, z + D / 2 + .12, W * .96, .22, .1, c);
          glow(x, y, z - D / 2 - .12, W * .96, .22, .1, c);
          if (k % 2) { glow(x + W / 2 + .12, y, z, .1, .22, D * .94, c); glow(x - W / 2 - .12, y, z, .1, .22, D * .94, c); }
        }

        // Crawler bots on the faces, vents and masts on the roof.

        for (let q = 0; q < 24; q++) glow(x + (r() - .5) * W * .9, py + 10 + r() * (Ht - 20), z + (r() < .5 ? 1 : -1) * (D / 2 + .4), .8, .5, .3, [.3, 1.2, .5]);
        const top = py + Ht;
        prop('box', x, top + 2, z, W * .9, 4, D * .9, [.05, .05, .05]);
        for (let q = 0; q < 6; q++) glow(x - W * .35 + q * W * .14, top + 4.3, z, 3, .3, D * .6, [.2, .6, .7]);
        for (const s of [-1, 1]) { prop('cyl', x + s * W * .4, top + 18, z, .6, 32, .6, [.15, .15, .15]); beacon(x + s * W * .4, top + 34.5, z, r); }
        puff(x, top + 10, z, 14, [.12, .1, .12]);
        textSign('CHINCA AGROPLEX', x, py - 5, z + (d - 4) / 2 + .3, 26, 6.5, 0, dim([.4, 1.5, .5], .9));
        textSign('CHINCA AGROPLEX', x, py - 5, z - (d - 4) / 2 - .3, 26, 6.5, Math.PI, dim([.4, 1.5, .5], .9));
        for (let q = 0; q < 4; q++) prop('box', x - w * .3 + q * w * .2, 1.8, z + d / 2 - 1, 2.6, 3.2, 9, pick(r, BOX));
      },
    },

    // Esmeraldas Prison: a walled peninsula off the shore, joined by a guarded causeway. Two wings in an
    // electrified double fence, guard towers with searchlights, a floodlit ball field and sharkbot lights offshore.

    esm_prison: {
      at: [128, 528], label: 'Esmeraldas Prison', minSide: 60, reach: 450, labelY: 70,
      build(bx, bz, bw, bd, st, r) {

        // The prison covers three times the block's area and sits offshore. A causeway runs out to it.

        const S = shore(), w = bw * 1.73, d = bd * 1.73, W = w / 2, D = d / 2, reach = Math.max(W, D);
        const gap = 50, [x, , z] = S.P(S.d + gap + reach + 12, 0), ps = { ...own(st), base: [.09, .09, .085], win: COLD, lit: .2, grime: .6 };
        prop('box', x, -1.3, z, w + 44, 2.8, d + 44, [.045, .05, .04]);
        prop('box', x, .1, z, w + 10, .2, d + 10, [.05, .05, .045]);
        const neck = S.d + gap + 16, [nx, , nz] = S.P(neck / 2, 0);
        prop('box', nx, -1.3, nz, 26, 2.8, neck + 8, [.06, .06, .058], S.ang);
        for (let k = 0; k <= neck; k += 16) for (const sd of [-11, 11]) { const [lx, , lz] = S.P(k, sd); lamp(lx, lz, 7, COLD); }
        const [gx, , gz] = S.P(S.d + gap - 4, 0);
        bld(gx, gz, 18, 10, 8, ps, r, { skin: SKINS.bands, ry: S.ang });
        for (const [k, off] of [[1, 0], [.94, 1]]) {
          const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * (W + 4) * k, 0, z + b * (D + 4) * k]);
          for (let i = 0; i < 4; i++) {
            const A = C[i], B = C[(i + 1) % 4];
            for (const y of [1.2, 2.6, 4]) beam([A[0], y, A[2]], [B[0], y, B[2]], .16, dim([.3, 1, 1.5], .75 + .25 * off), 'glow');
            const L = Math.hypot(B[0] - A[0], B[2] - A[2]), n = Math.floor(L / 10);
            for (let q = 0; q < n; q++) { const t = q / n; prop('box', lerp(A[0], B[0], t), 2.2, lerp(A[2], B[2], t), .25, 4.4, .25, DARK); }
          }
        }

        // West wing holds the high-risk block, east wing the runners.

        const [wx, wz] = G.local(-1, 0), side = Math.abs(wx) > Math.abs(wz) ? [Math.sign(wx), 0] : [0, Math.sign(wz)];
        for (const s of [1, -1]) {
          const cx = x + side[0] * s * W * .45, cz = z + side[1] * s * D * .45, bw = side[0] ? W * .55 : w * .7, bd = side[0] ? d * .7 : D * .55;
          const wh = s > 0 ? 24 : 16;
          bld(cx, cz, bw, bd, wh, ps, r, { skin: SKINS.bands });
          for (let y = 4; y < wh - 1; y += 4) for (const f of [-1, 1]) glow(cx, y, cz + f * (bd / 2 + .2), bw * .85, .25, .1, dim(COLD, .35));
          pool(cx, cz, Math.max(bw, bd) * .7, [.08, .09, .1]);
        }
        bld(x, z - D * .65, w * .25, d * .18, 12, ps, r, { skin: SKINS.bands });
        textSign('ESMERALDAS PRISON', x, 9, z - D * .65 - d * .09 - .3, 20, 5, Math.PI, [.9, .95, 1]);

        // Ball field.

        prop('box', x, .25, z + D * .1, W * .7, .1, D * .7, [.03, .08, .035]);
        for (let k = 0; k < 4; k++) { const a0 = k * Math.PI / 2 + Math.PI / 4, a1 = a0 + Math.PI / 2, s = Math.min(W, D) * .2; beam([x + Math.cos(a0) * s, .4, z + D * .1 + Math.sin(a0) * s], [x + Math.cos(a1) * s, .4, z + D * .1 + Math.sin(a1) * s], .25, [.6, .55, .45], 'glow'); }
        for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) lamp(x + a * W * .4, z + D * .1 + b * D * .4, 16, [1.1, 1.1, 1]);

        // Guard towers with searchlights sweeping the yard.

        for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1]]) {
          const tx = x + a * (W + 8), tz = z + b * (D + 8);
          prop('cyl', tx, 8, tz, 1.6, 16, 1.6, [.08, .08, .08]);
          prop('box', tx, 17.5, tz, 4.5, 3, 4.5, [.08, .08, .085]);
          glow(tx, 17.5, tz, 4.6, .8, 4.6, dim(COLD, .4));
          SWEEP.lights.push([tx, tz, .1 + r() * .08, .13 + r() * .08, r() * 6.3, r() * 6.3]);
          beacon(tx, 20, tz, r);
        }

        // Each searchlight is a soft beam with a lit spot where it meets the ground. update() sweeps them.

        const spotTex = H.canvasTexture(64, 64, (g, Wc) => {
          const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
          gr.addColorStop(0, '#fff'); gr.addColorStop(.5, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = gr; g.fillRect(0, 0, Wc, Wc);
        });
        const n = SWEEP.lights.length;
        SWEEP.cone = mover(H.beamGeo, H.searchBeam([.85, .92, 1.1], 3), n);
        SWEEP.spot = mover(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), additive([.5, .52, .6], spotTex), n);
        SWEEP.x = x; SWEEP.z = z; SWEEP.W = W * .8; SWEEP.D = D * .8;

        // Sharkbot water: dim red and cyan points offshore, a buoy line.

        for (let k = 0; k < 18; k++) {
          const [px, , pz] = S.P(S.d + gap + 2 * reach + 40 + r() * 140, (r() - .5) * 360);
          glow(px, -1.7, pz, .7, .2, .7, r() < .6 ? [1.4, .1, .08] : [.2, .9, 1.2]);
        }
        for (let k = -6; k <= 6; k++) { const [px, , pz] = S.P(S.d + gap + 2 * reach + 60, k * 30); put(GLOWS.sphere, px, -1.4, pz, 1, 1, 1, 0, 0, [1.4, .5, .1]); }
        return { focus: [x, z], face: [0, -1] };
      },
      update(t) {
        if (!SWEEP.cone) return;
        SWEEP.lights.forEach(([tx, tz, sa, sb, pa, pb], i) => {
          const ex = SWEEP.x + Math.sin(t * sa + pa) * SWEEP.W, ez = SWEEP.z + Math.sin(t * sb + pb) * SWEEP.D;
          _o.position.set(tx, 18.5, tz); _v.set(ex, .4, ez).sub(_o.position);
          _o.quaternion.setFromUnitVectors(_y, _v.clone().normalize());
          _o.scale.set(6, _v.length(), 6); _o.updateMatrix(); SWEEP.cone.setMatrixAt(i, _o.matrix);
          _v.add(_o.position);
          _o.quaternion.identity(); _o.position.copy(_v); _o.scale.set(7, 1, 7); _o.updateMatrix(); SWEEP.spot.setMatrixAt(i, _o.matrix);
        });
        SWEEP.cone.instanceMatrix.needsUpdate = SWEEP.spot.instanceMatrix.needsUpdate = true;
      },
    },

    // Puerto Maritimo: warehouses and a container yard, quay cranes over the water, supertainers alongside,
    // floating jetties, and the unfinished Malecón pier with Bloc E69 on its piles.

    esm_port: {
      at: [165, 386], label: 'Puerto Maritimo & the Malecón', minSide: 50, reach: 450, labelY: 90,
      build(x, z, w, d, st, r) {
        const S = shore(), q = clamp(S.d, 15, 90), { P, ang } = S, st2 = { ...own(st), grime: .75, lit: .2 };
        const at2 = (a, b) => { const p = P(a, b); return [p[0], p[2]]; };
        const box = (a, b, y, la, lb, h, rgb, extra = 0) => { const [px, pz] = at2(a, b); prop('box', px, y, pz, lb, h, la, rgb, ang + extra); };

        // Land: two barrel-roofed sheds, the yard between them and the quay.

        for (const b of [-45, 45]) {
          const [px, pz] = at2(q - 60, b);
          bld(px, pz, 70, 36, 15, { ...st2, base: [.08, .08, .085] }, r, { ry: ang, skin: SKINS.sparse, roof: false });
          prop('cyl', px, 15, pz, 36, 70, 11, [.07, .075, .08], ang - Math.PI / 2, Math.PI / 2);
          for (let k = -3; k <= 3; k++) { const [gx, gz] = at2(q - 41.8, b + k * 9); prop('box', gx, 2.4, gz, 5, 4, .2, r() < .7 ? dim(SODIUM, .45) : [.05, .04, .03], ang); }
        }
        { const [tx, tz] = at2(q - 41.6, -45); textSign('PUERTO MARITIMO', tx, 11, tz, 30, 7.5, ang, [1.3, .7, .3]); }
        box(q - 5, 0, .4, 10, 360, .8, [.07, .07, .07]);
        { const a = P(q - .3, -180, .9), b = P(q - .3, 180, .9); beam(a, b, .25, dim(SODIUM, .6), 'glow'); }
        for (let b = -150; b <= 150; b += 12) for (let a = q - 32; a < q - 12; a += 3) {
          if (r() < .4 || Math.abs(b) < 8) continue;
          const n = 1 + Math.floor(r() * 4), [px, pz] = at2(a, b);
          prop('box', px, n * 1.3, pz, 12, n * 2.6, 2.4, pick(r, BOX), ang);
        }

        // Quay cranes: portal legs on the quay, a boom out over the water, an A-frame and stays. A crane whose
        // legs would stand in a train's path drops.

        const CR = [.16, .2, .26], CW = [.9, .45, .1];
        const onTrack = b => [-8, 8].some(da => [-7, 7].some(db => !H.clearOfTrains(...H.worldOf(...at2(q + da, b + db)), .65, 0, 46)));
        for (let k = 0; k < 5; k++) {
          const b = -120 + k * 60, top = 46;
          if (onTrack(b)) continue;
          for (const da of [-8, 8]) for (const db of [-7, 7]) beam(P(q + da, b + db, 0), P(q + da, b + db, top), 1.3, CR);
          for (const db of [-4, 4]) beam(P(q - 30, b + db, top), P(q + 58, b + db, top), 1.4, CR);
          for (const da of [-8, 8]) beam(P(q + da, b - 7, top - 14), P(q + da, b + 7, top - 14), 1, CR);
          beam(P(q - 4, b, top), P(q - 6, b, top + 22), 1.2, CR);
          beam(P(q - 6, b, top + 22), P(q + 58, b, top + .5), .35, CR);
          beam(P(q - 6, b, top + 22), P(q - 30, b, top + .5), .35, CR);
          const [cx, cz] = at2(q + 14 + r() * 30, b);
          prop('box', cx, top - 2.5, cz, 4, 3, 5, [.2, .2, .2], ang);
          glow(cx, top - 4.2, cz, 1.4, .3, 1.4, [1.2, 1.1, .9]);
          pool(cx, cz, 12, [.1, .1, .1]);
          const [ex, ez] = at2(q + 58, b);
          beacon(ex, top + 1.5, ez, r);
          const [hx, hz] = at2(q - 6, b);
          beacon(hx, top + 23, hz, r);
          for (const da of [-8, 8]) { const [lx, lz] = at2(q + da, b); glow(lx, 6, lz, 1.2, .4, 1.2, dim(CW, .8)); }
        }

        // Supertainers: one alongside the quay, one at anchor offshore.

        const ship = (a, b, L, B, full) => {
          box(a, b, 4, B, L, 14, [.08, .03, .028]);
          box(a, b, 11.2, B * .96, L * .98, .4, [.06, .06, .06]);
          box(a, b + L / 2 + 5, 6, B * .6, 10, 10, [.08, .03, .028]);
          const [hx, hz] = at2(a, b - L / 2 + 14);
          bld(hx, hz, 12, B * .8, 24, { ...st2, base: [.14, .14, .13], win: COLD, lit: .5 }, r, { y0: 11, ry: ang, skin: SKINS.bands, roof: false });
          for (let bb = b - L / 2 + 28; bb < b + L / 2 - 6; bb += 13) for (let aa = -1; aa <= 1; aa++) {
            if (!full && r() < .4) continue;
            const n = 2 + Math.floor(r() * 4), [px, pz] = at2(a + aa * B * .3, bb);
            prop('box', px, 11.4 + n * 1.3, pz, 12, n * 2.6, B * .28, pick(r, BOX), ang);
          }
          const [rx, rz] = at2(a - B / 2, b), [gx, gz] = at2(a + B / 2, b), [mx, mz] = at2(a, b - L / 2 + 14);
          glow(rx, 13, rz, .8, .8, .8, [1.6, .1, .1]);
          glow(gx, 13, gz, .8, .8, .8, [.1, 1.4, .3]);
          prop('cyl', mx, 45, mz, .4, 20, .4, [.2, .2, .2]);
          beacon(mx, 55.5, mz, r);
          for (let k = 0; k < 5; k++) { const [px, pz] = at2(a, b - L / 2 + 30 + k * L / 5.5); put(GLOWS.sphere, px, 30, pz, .8, .8, .8, 0, 0, [1.1, 1, .85]); }
        };
        ship(q + 32, 0, 300, 44, true);
        ship(q + 260, 120, 260, 40, false);

        // Floating jetties beyond the cranes.

        for (const b of [175, 200, 225]) {
          box(q + 60, b, -1.6, 120, 4, .5, [.06, .06, .06]);
          for (let a = q + 10; a < q + 120; a += 28) { const [lx, lz] = at2(a, b); put(GLOWS.sphere, lx, -.6, lz, .6, .6, .6, 0, 0, dim(SODIUM, .8)); }
        }

        // The Malecón pier: a giant deck on piles with gaps, half-built frames, shacks and Bloc E69 at its edge.

        const pb = -230, pw = 70, tops = [];
        for (let a = q; a < q + 240; a += 24) {
          for (const db of [-30, -10, 10, 30]) { const [px, pz] = at2(a + 12, pb + db); prop('cyl', px, 3.5, pz, 1.6, 11, 1.6, [.07, .065, .06]); }
          if (r() < .18) { beam(P(a, pb - pw / 2, 8.5), P(a + 24, pb - pw / 2, 8.5), .6, [.1, .1, .1]); continue; }
          box(a + 12, pb, 9, 23.6, pw, 1.2, CONC);
          const roll = r();
          if (roll < .4) {
            const fl = 2 + Math.floor(r() * 4);
            for (const da of [2, 22]) for (const db of [-20, 0, 20]) beam(P(a + da, pb + db, 9.6), P(a + da, pb + db, 9.6 + fl * 3.6), .6, [.14, .13, .12]);
            for (let f = 1; f <= fl; f++) { beam(P(a + 2, pb - 20, 9.6 + f * 3.6), P(a + 2, pb + 20, 9.6 + f * 3.6), .5, [.13, .12, .11]); if (r() < .5) beam(P(a + 22, pb - 20, 9.6 + f * 3.6), P(a + 22, pb + 20, 9.6 + f * 3.6), .5, [.13, .12, .11]); }
            if (r() < .4) { const [cx, cz] = at2(a + 12, pb); prop('box', cx, 9.6 + fl * 3.6 + .2, cz, 22, .4, 20, CONC, ang); }
          } else {
            for (let n = 2 + Math.floor(r() * 3); n > 0; n--) {
              const [sx, sz] = at2(a + 3 + r() * 18, pb + (r() - .5) * (pw - 10)), h = 3 + r() * 4;
              bld(sx, sz, 5 + r() * 4, 4 + r() * 4, h, { ...st2, base: pick(r, PASTEL), lit: .4 + .3 * r() }, r, { y0: 9.6, ry: ang + (r() - .5) * .3, skin: SKINS.sparse, roof: false });
              tops.push([sx, 9.6 + h, sz]);
              if (r() < .4) flickerGlow(sx, 11, sz, 1, 1.6, 1, dim(pick(r, own(st).signs), .6), r);
            }
          }
        }
        for (let k = 0; k + 1 < tops.length; k += 2) stringLights(tops[k], tops[k + 1], 1, 6, r() < .6 ? WARM : [1.4, .4, .8]);
        {
          const [cx, cz] = at2(q + 120, pb + 25);
          put(H.PROPS.lattice, cx, 35, cz, 3, 70, 3);
          beam(P(q + 90, pb + 25, 68), P(q + 170, pb + 25, 68), 1, [.3, .2, .04]);
          beacon(cx, 71, cz, r);
        }

        // Bloc E69: cold condo slabs on bare piles at the pier edge.

        for (const [a, b, L] of [[q + 268, pb - 12, 56], [q + 262, pb + 30, 40]]) {
          for (let i = -2; i <= 2; i++) for (const j of [-6, 6]) { const [px, pz] = at2(a + j, b + i * L / 5); prop('cyl', px, 2.5, pz, 1.1, 9, 1.1, [.06, .06, .055]); }
          const [bx, bz] = at2(a, b);
          bld(bx, bz, L, 16, 34 + r() * 10, { ...st2, base: [.08, .09, .09], win: [.7, .85, .95], lit: .22 }, r, { y0: 7, ry: ang + (r() - .5) * .06, skin: SKINS.bands });
          puff(bx, 3, bz, 10, [.1, .11, .12]);
        }
        { const [tx, tz] = at2(q + 259.5, pb - 12); textSign('BLOC E69', tx, 12, tz, 14, 3.5, ang + Math.PI, [.5, .7, .8]); }

        // The camera looks in from the sea, at the cranes, the shed sign and the pier beside them.

        return { focus: at2(q + 40, -130), span: 380, face: [S.ux, S.uz] };
      },
    },

    // Arcology E42: a shoreline arcology lit only in its lower third. Luxury floors above stand empty.

    esm_e42: {
      at: [150, 546], label: 'Arcology E42', minSide: 50, reach: 450, labelY: 300, face: [0, 1],
      build(x, z, w, d, st, r) {
        const W = Math.min(w, d) * .62, lo = 85, hi = 200 + r() * 40, as = { ...own(st), base: [.09, .085, .08] };
        bld(x, z, w - 6, d - 6, 20, { ...as, lit: .35 }, r, { skin: SKINS.bands, roof: false });
        bld(x, z, W, W, lo, { ...as, lit: .42 }, r, { y0: 20, shape: 'oct', skin: SKINS.grid, roof: false });
        bld(x, z, W * .9, W * .9, hi, { ...as, lit: .015, base: [.06, .065, .07] }, r, { y0: 20 + lo, shape: 'oct', skin: SKINS.curtain, roof: false });
        bld(x, z, W * .5, W * .5, 30, { ...as, lit: .0 }, r, { y0: 20 + lo + hi, shape: 'oct', skin: SKINS.fins, roof: false });
        put(GLOWS.ring, x, 20 + lo, z, W * 1.02, 1, W * 1.02, 0, 0, dim(WARM, .5));
        for (let k = 0; k < 14; k++) { const a = r() * Math.PI * 2; flickerGlow(x + Math.cos(a) * W * .46, 20 + lo + 6 + r() * hi * .8, z + Math.sin(a) * W * .46, 1.2, 1, 1.2, [1.2, .6, .25], r); }
        const top = 20 + lo + hi + 30;
        prop('cyl', x, top + 15, z, .6, 30, .6, [.15, .15, .15]);
        beacon(x, top + 30.5, z, r);
        textSign('E42', x, top - 12, z + W * .25 + .3, 14, 3.5, 0, [.5, .4, .3]);
        for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; glow(x + Math.cos(a) * (w / 2 - 3.2), 2, z + Math.sin(a) * (d / 2 - 3.2), Math.abs(Math.sin(a)) * 12 + .3, 3, Math.abs(Math.cos(a)) * 12 + .3, [.06, .05, .04]); }
        for (let k = 0; k < 5; k++) { const px = x + (r() - .5) * (w - 10), pz = z + (d / 2 + 4) * (r() < .5 ? 1 : -1); flickerGlow(px, .8, pz, .6, .6, .6, [1.6, .6, .15], r); puff(px, 3, pz, 2, [.1, .09, .09]); }
      },
    },
  };
}
