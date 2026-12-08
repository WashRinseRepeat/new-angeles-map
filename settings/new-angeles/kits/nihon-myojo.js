// Nihongai Tourist Quarter landmarks: the Myōjō starscraper with the Akiherou club at its tip, and the Supā-Sen
// bathhouse. Parts come from the district kit (H.nihParts). Style sheet: design/districts/nihongai.md.

const dim = (rgb, k) => rgb.map(c => c * k);

const GOLD = [1.7, 1.2, .4], RED = [1.8, .18, .22], PAPER = [1.25, .95, .6], LANTERN = [1.5, .45, .16];
const TILE = [.04, .045, .05], WOOD = [.08, .045, .03], STONE = [.12, .12, .11], DARK = [.04, .04, .045];
const DECK = [.11, .07, .045], BAMBOO = [.07, .08, .04], BRICK = [.1, .055, .04];

// Bath water tones: hot amber, mineral teal, milky white, sakura pink.

const BATHS = [[.3, .15, .05], [.04, .15, .18], [.14, .13, .12], [.3, .15, .05], [.04, .15, .18], [.22, .06, .11]];

export const kits = () => ({});

export function landmarks(H) {
  const { GLOWS, SKINS, THREE, beacon, bld, glow, prop, put, textSign } = H;
  const P = () => H.nihParts;
  const pool = (x, z, rad, rgb) => H.pool?.(x, z, rad, rgb);

  // Street-facing axes. a runs along the facade, b points to the street. W is the facade width, D the depth.

  const ax = (x, z, w, d) => {
    const f = H.frame()?.front ?? { x: 0, z: 1 }, fx = f.x, fz = f.z;
    return {
      W: fx ? d : w, D: fx ? w : d, ry: Math.atan2(fx, fz), n: [fx, fz],
      p: (a, b) => [x + fz * a + fx * b, z - fx * a + fz * b],
      s: (L, Dd) => fx ? [Dd, L] : [L, Dd],
    };
  };
  const B = (A, a, b, L, Dd, h, st, r, o) => { const [x, z] = A.p(a, b), [sx, sz] = A.s(L, Dd); bld(x, z, sx, sz, h, st, r, o); };
  const Pr = (A, kind, a, b, y, L, Dd, h, rgb) => { const [x, z] = A.p(a, b), [sx, sz] = A.s(L, Dd); prop(kind, x, y, z, sx, h, sz, rgb); };
  const G = (A, a, b, y, L, Dd, h, rgb) => { const [x, z] = A.p(a, b), [sx, sz] = A.s(L, Dd); glow(x, y, z, sx, h, sz, rgb); };
  const T = (A, text, a, b, y, h, rgb) => { const [x, z] = A.p(a, b); textSign(text, x, y, z, h * 4, h, A.ry, rgb); };

  // Tile roof: eave at the wall top, so the wall's roof face hides inside it, then a hip just above.

  const roofOn = (A, a, b, L, Dd, h, o, st, r, k = .5, rgb = GOLD) => {
    const p = P(), [x, z] = A.p(a, b), [sx, sz] = A.s(L, Dd);
    p.eave(x, h, z, sx, sz, o, k, rgb);
    bld(x, z, sx + o, sz + o, Math.min(sx, sz) * .3, { ...st, base: [.08, .09, .105], grime: 0 }, r, { y0: h + .05, shape: 'pyr', roof: false, lit: 0, skin: SKINS.tiles });
  };

  // Steam lives in its own additive mesh, because shared instances freeze into tiles after the build.

  const STEAM = { mesh: null, src: [], o: new THREE.Object3D(), c: new THREE.Color() };

  return {
    // Myōjō: a slim three-stage tower with gold-lit tile eaves at each setback. Akiherou fills a gold glass band
    // two floors high near the top, under a pagoda crown and a gold needle that ends in a four-point star.

    nm_myojo: { at: [436, 676], label: 'Myōjō Starscraper', minSide: 40, reach: 400, labelY: 380, build(x, z, w, d, st, r) {
      const p = P(), A = ax(x, z, w, d), n = A.n, W = Math.min(A.W, 60), D = Math.min(A.D, 60);
      const ts = { ...st, base: [.035, .04, .044], win: [1, .72, .4], lit: .3, grime: 0 };
      prop('box', x, .1, z, w, .2, d, [.07, .07, .065]);

      // Podium: three storeys of shops and the lobby, a tile eave with gold light beneath, a roof garden.

      const PW = Math.min(W - 10, 40), PD = Math.min(D - 14, 32), PB = -3, PH = 14, pf = PB + PD / 2;
      const [px, pz] = A.p(0, PB), [psx, psz] = A.s(PW, PD);
      B(A, 0, PB, PW, PD, PH, { ...ts, lit: .55, win: [1, .7, .4] }, r, { skin: SKINS.bands, roof: false, kibble: false });
      p.eave(px, PH, pz, psx, psz, 1.6, .6);
      for (const e of [-1, 1]) for (const f of [-1, 1]) {
        const [gx, gz] = A.p(e * PW * .36, PB + f * PD * .32);
        r() < .5 ? p.sakura(gx, gz, 4 + r() * 2, r, PH + .18) : p.niwaki(gx, gz, 3.5 + r() * 2, r, PH + .18);
      }

      // Shopfronts: lit bands under the eave, boards and blade signs on the side faces.

      G(A, 0, pf + .25, 4.6, PW - 2, .2, .3, dim(PAPER, .5));
      for (const e of [-1, 1]) {
        const sn = [-n[1] * e, n[0] * e];
        p.vsign(e < 0 ? '寿司' : '酒場', px, pz, psx, psz, sn, (r() - .5) * PD * .3, 3, 1.6, e < 0 ? dim(RED, .9) : dim(GOLD, .9));
      }
      p.lanterns(px, pz, psx, psz, n, 3.4, 9, LANTERN);
      p.board('MYŌJŌ', px, pz, psx, psz, n, 0, 10.5, 16, dim(GOLD, 1.1));

      // Porte-cochère: four dark posts, a tile canopy and a gold lobby glow.

      const cb = pf + 4.5;
      for (const e of [-1, 1]) for (const f of [-1, 1]) Pr(A, 'cyl', e * 7, cb + f * 3.5, 3, .6, .6, 6, WOOD);
      roofOn(A, 0, cb, 15, 8, 6, 1.2, ts, r, .7);
      G(A, 0, pf + .3, 2.6, 8, .3, 4.4, dim(GOLD, .55));
      T(A, '明星', 0, pf + .45, 7.6, 1.8, dim(PAPER, 1.1));
      Pr(A, 'box', 0, cb + 1, .3, 9, 6, .2, [.09, .085, .08]);

      // Forecourt: stone lanterns, pines, a string of paper lights to the street.

      const fb = D / 2 - 2;
      for (const e of [-1, 1]) {
        for (const k of [0, 1]) { const [lx, lz] = A.p(e * (11 + k * 8), fb - 2); p.toro(lx, lz, .2); }
        const [tx, tz] = A.p(e * (PW / 2 + 1.5), fb - 3);
        p.niwaki(tx, tz, 4 + r() * 2, r, .2);
        const [ax0, az0] = A.p(e * 7.6, cb + 3.5), [ax1, az1] = A.p(e * 16, fb);
        H.stringLights([ax0, 5.6, az0], [ax1, 4, az1], .8, 8, dim(PAPER, .7));
      }
      const [qx, qz] = A.p(0, pf + 6);
      pool(qx, qz, 16, [.12, .08, .03]);

      // Shaft: three square stages, each narrower, fin skin, faint corner lines and a gold eave at each setback.

      const [cx, cz] = A.p(0, PB);
      const STAGES = [[26, PH, 128], [22, 128, 226], [18.5, 226, 294]];
      for (const [i, [s, y0, y1]] of STAGES.entries()) {
        bld(cx, cz, s, s, y1 - y0, ts, r, { y0, roof: false, skin: SKINS.fins, kibble: false });
        for (const [e, f] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) glow(cx + e * s / 2, (y0 + y1) / 2, cz + f * s / 2, .8, y1 - y0 - 1, .8, dim(GOLD, .25 + i * .18));
        for (const [e, f] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const u of [-.18, .18]) {
          const ox = e * (s / 2 + .2) + f * u * s, oz = f * (s / 2 + .2) + e * u * s;
          glow(cx + ox, (y0 + y1) / 2, cz + oz, e ? .2 : .35, y1 - y0 - 2, f ? .2 : .35, dim(GOLD, .2));
        }
        p.eave(cx, y1, cz, s, s, 1.2 + s * .03, .75);
      }
      p.vsign('明星', cx, cz, 26, 26, n, 0, 40, 5.5, RED);

      // Akiherou: a gold glass band two floors high, wider than the stage below, with floor lines and its name.

      const AK = 21, ay = 294, AH = 10;
      bld(cx, cz, AK, AK, AH, { ...ts, win: [1.8, 1, .25], lit: 1 }, r, { y0: ay, roof: false, skin: SKINS.curtain, glow: .7, kibble: false });
      for (const yy of [ay + .6, ay + AH - .6]) put(GLOWS.ring, cx, yy, cz, AK * 1.12, 1, AK * 1.12, 0, 0, dim(GOLD, 1.2));
      for (const [e, f] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ox = e * (AK / 2 + .25), oz = f * (AK / 2 + .25);
        glow(cx + ox, ay + AH / 2, cz + oz, e ? .2 : AK, .25, f ? .2 : AK, dim(GOLD, 1.1));
      }
      for (const s of [1, -1]) {
        const [tx, tz] = A.p(0, PB + s * (AK / 2 + .5));
        textSign('AKIHEROU', tx, ay + AH * .72, tz, 10, 2.5, A.ry + (s < 0 ? Math.PI : 0), dim(GOLD, 1.3));
      }

      // Crown: a three-tier pagoda over the club, then the gold needle with rings and the morning star.

      let y = p.pagoda(cx, ay + AH, cz, AK, AK, 3, ts, r, GOLD);
      const NH = 30;
      for (const [f0, f1, k] of [[0, .4, 1.8], [.4, .75, 1.2], [.75, 1, .7]]) glow(cx, y + NH * (f0 + f1) / 2, cz, k, NH * (f1 - f0), k, dim(GOLD, .7 + f0 * .5));
      for (let k = 0; k < 6; k++) put(GLOWS.ring, cx, y + 2 + k * 4.4, cz, 4.4 - k * .6, 1, 4.4 - k * .6, 0, 0, dim(GOLD, 1.4 - k * .08));
      y += NH + 1.5;
      put(GLOWS.sphere, cx, y, cz, 4, 4, 4, 0, 0, [2.6, 1.9, .7]);
      glow(cx, y, cz, .5, 16, .5, [2, 1.5, .55]);
      glow(cx, y, cz, 11, .5, .5, [2, 1.5, .55]);
      glow(cx, y, cz, .5, .5, 11, [2, 1.5, .55]);
      beacon(cx, y + 9, cz, r);
      return { face: n };
    } },

    // Supā-Sen: an onsen resort. A two-storey main hall faces the street behind a karamon gate. Galleries frame a
    // pool garden that steps up in three terraces to a rear hall, and a five-tier tower rises over the rear hall.

    nm_supasen: { at: [446, 690], label: 'Supā-Sen Bathhouse', minSide: 60, reach: 500, labelY: 70, build(x, z, w, d, st, r) {
      const p = P(), A = ax(x, z, w, d), n = A.n, W = Math.min(A.W, 90), D = Math.min(A.D, 90);
      const bs = { ...st, base: [.11, .07, .045], win: [1, .74, .45], lit: .6, grime: 0 };
      const rs = { ...st, base: [.1, .11, .13], grime: 0 };
      prop('box', x, .1, z, w, .2, d, [.07, .065, .058]);

      // Irimoya roof: a gold-lit eave, a low hip skirt, a steep gable ridge and stepped kicks at the corners.
      // cross turns the ridge toward the street. gable: false leaves the skirt only, for a lower storey.

      const iri = (a, b, L, Dd, h, o, { k = .8, gable = true, cross = false } = {}) => {
        const [px, pz] = A.p(a, b), [sx, sz] = A.s(L, Dd), m = Math.min(L, Dd);
        p.eave(px, h, pz, sx, sz, o, k);
        bld(px, pz, sx + o * 1.6, sz + o * 1.6, m * .24, rs, r, { y0: h + .12, shape: 'pyr', roof: false, lit: 0, skin: SKINS.tiles });
        if (gable) bld(px, pz, cross ? Dd * .8 : L * .8, cross ? L * .55 : Dd * .55, m * .5, rs, r,
          { y0: h + m * .08, shape: 'gable', roof: false, lit: 0, ry: A.ry + (cross ? Math.PI / 2 : 0), skin: SKINS.tiles });
        for (const [e, f] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          Pr(A, 'box', a + e * (L / 2 + o - .7), b + f * (Dd / 2 + o - .7), h + .4, 1.5, 1.5, .3, TILE);
          Pr(A, 'box', a + e * (L / 2 + o - .1), b + f * (Dd / 2 + o - .1), h + .7, .9, .9, .3, TILE);
        }
      };

      // Shōji wall: a paper-lit panel on a face, with timber posts 20 cm in front of it. along: 'a' or 'b'.

      const shoji = (a, b, L, along, y, h, out, k = .26) => {
        const ga = along === 'a';
        G(A, a, b, y, ga ? L : .1, ga ? .1 : L, h, dim(PAPER, k));
        for (let q = -L / 2; q <= L / 2 + .01; q += 2.2) {
          Pr(A, 'box', ga ? a + q : a + out * .3, ga ? b + out * .3 : b + q, y, ga ? .25 : .2, ga ? .2 : .25, h + .3, WOOD);
        }
        Pr(A, 'box', ga ? a : a + out * .3, ga ? b + out * .3 : b, y + h / 2 + .1, ga ? L : .2, ga ? .2 : L, .25, WOOD);
      };

      // Halls: a two-storey main hall on the street, a rear hall and two galleries, all lit timber.

      const FC = 13, fb = D / 2 - FC, FD = 13, hb = fb - FD / 2, rb = -D / 2 + 2, RD = 10, WW = 7, ea = W / 2 - 3;
      B(A, 0, hb, W - 6, FD, 6.5, bs, r, { skin: SKINS.timber, roof: false, kibble: false });
      iri(0, hb, W - 6, FD, 6.5, 2.4, { gable: false });
      B(A, 0, hb - 1, (W - 6) * .62, FD - 5, 4.6, bs, r, { y0: 6.6, skin: SKINS.timber, roof: false, kibble: false });
      iri(0, hb - 1, (W - 6) * .62, FD - 5, 11.2, 3, { k: 1 });
      iri(0, hb + (FD - 5) / 2 - 1.5, 9, 3, 11.25, 1.2, { cross: true, k: .4 });
      shoji(-W / 4 - 2, fb + .25, W / 2 - 10, 'a', 3.2, 4, 1, .28);
      shoji(W / 4 + 2, fb + .25, W / 2 - 10, 'a', 3.2, 4, 1, .28);
      B(A, 0, rb + RD / 2, W - 6, RD, 6.5, bs, r, { skin: SKINS.timber, roof: false, kibble: false });
      iri(0, rb + RD / 2, W - 6, RD, 6.5, 2);
      const w0 = rb + RD + .5, w1 = fb - FD - .5;
      for (const e of [-1, 1]) {
        B(A, e * (ea - WW / 2), (w0 + w1) / 2, WW, w1 - w0, 5, { ...bs, lit: .5 }, r, { skin: SKINS.timber, roof: false, kibble: false });
        iri(e * (ea - WW / 2), (w0 + w1) / 2, WW, w1 - w0, 5, 1.5);
        shoji(e * (ea - WW - .25), (w0 + w1) / 2, w1 - w0 - 3, 'b', 2.4, 2.6, -e);
        shoji(e * (ea + .25), (w0 + w1) / 2, w1 - w0 - 3, 'b', 2.6, 1.6, e, .28);
        const [ox, oz] = A.p(e * (ea - WW / 2), (w0 + w1) / 2), [osx, osz] = A.s(WW, w1 - w0);
        p.lanterns(ox, oz, osx, osz, [n[1] * e, -n[0] * e], 4.2, 6, PAPER);
      }
      shoji(0, rb - .25, W - 10, 'a', 2.8, 1.8, -1, .28);
      const [rx0, rz0] = A.p(0, rb + RD / 2), [rsx, rsz] = A.s(W - 6, RD);
      p.lanterns(rx0, rz0, rsx, rsz, [-n[0], -n[1]], 5.4, 10, PAPER);

      // Tower: a lit base over the rear hall and a five-tier pagoda with gold eaves.

      const [tx, tz] = A.p(0, rb + RD / 2), [tsx, tsz] = A.s(15, 15);
      bld(tx, tz, tsx, tsz, 15, { ...bs, lit: .7 }, r, { roof: false, skin: SKINS.timber, kibble: false });
      p.eave(tx, 7.5, tz, tsx, tsz, 1.3, .8);
      p.pagoda(tx, 15.3, tz, tsx, tsz, 5, { ...bs, lit: .6 }, r, dim(GOLD, 1.7));
      p.vsign('湯', tx, tz, tsx, tsz, n, 0, 4.5, 1.8, dim(RED, .8));

      // Pool garden: three terraces, each a lit step up toward the tower.

      const ca = ea - WW - .6, c0 = rb + RD + .6, c1 = fb - FD - .6, bd = (c1 - c0) / 3, TY = [.45, 1.35, 2.25];
      const TEAL = [.05, .36, .4], BLUE = [.06, .2, .42], AMBER = [.3, .17, .08], MILK = [.15, .17, .18], ROSE = [.34, .1, .18];
      STEAM.src = [];
      const wisp = (a, b, y, rad, rgb) => {
        const [sx, sz] = A.p(a, b);
        STEAM.src.push({ x: sx, z: sz, y0: y + .5, rise: 11 + r() * 5, rad: rad * .55, rgb: [.12, .125, .13].map((c, k) => c + rgb[k] * .3), n: 9, rate: .06 + r() * .03, ph: r() });
      };

      // A square pool: stone kerbs sunk into the deck round a lit water slab 15 cm under their tops.

      const sq = (a, b, ty, L, Dd, rgb) => {
        for (const s of [-1, 1]) {
          Pr(A, 'box', a + s * (L / 2 + .4), b, ty + .15, .8, Dd + 1.6, .6, STONE);
          Pr(A, 'box', a, b + s * (Dd / 2 + .4), ty + .15, L, .8, .6, STONE);
        }
        G(A, a, b, ty + .25, L, Dd, .1, rgb);
        pool(...A.p(a, b), Math.max(L, Dd) * 1.1, dim(rgb, .35));
        wisp(a, b, ty, Math.min(L, Dd) * .35 + .8, rgb);
      };
      for (let j = 0; j < 3; j++) {
        const ty = TY[j], bf = c1 - j * bd, bm = bf - bd / 2;
        Pr(A, 'box', 0, bm, ty / 2, ca * 2, bd, ty, j ? STONE : DECK);
        if (j) Pr(A, 'box', 0, bm, ty - .05, ca * 2 - 1, bd - 1, .2, DECK);
        G(A, 0, bf + .1, ty - .2, ca * 2 - 1, .1, .12, dim(PAPER, .5));
        p.toro(...A.p(-ca + 1.2, bf - 1.2), ty, .8);
        p.toro(...A.p(ca - 1.2, bf - 1.2), ty, .8);
      }

      // Front terrace: a blue bath and a mineral bath either side of the walk.

      const pw = ca * .72, pd = bd * .62, b0 = c1 - bd / 2;
      sq(-ca * .5, b0, TY[0], pw, pd, BLUE);
      sq(ca * .5, b0, TY[0], pw, pd, TEAL);

      // Middle terrace: the great outdoor bath, round and turquoise, ringed with rocks and pines.

      const b1 = c1 - bd * 1.5, R = Math.min(ca * .55, bd * .42), [gx, gz] = A.p(0, b1);
      prop('cyl', gx, TY[1] + .1, gz, R * 2 + 1.6, .6, R * 2 + 1.6, STONE);
      put(GLOWS.sphere, gx, TY[1] + .52, gz, R * 2, .14, R * 2, 0, 0, TEAL);
      pool(gx, gz, R * 2.6, dim(TEAL, .4));
      for (let k = 0; k < 3; k++) wisp(Math.cos(k * 2.1) * R * .4, b1 + Math.sin(k * 2.1) * R * .4, TY[1], R * .4 + .8, TEAL);
      for (let k = 0; k < 9; k++) {
        const th = k / 9 * 6.28 + r() * .4, rr = R + 1.1 + r() * .5, s = .7 + r() * .7;
        const [kx, kz] = A.p(Math.cos(th) * rr, b1 + Math.sin(th) * rr);
        prop('cone', kx, TY[1] + .2 + s * .4, kz, s * 1.5, s, s * 1.2, [.07, .07, .065], r() * 6.3);
      }
      sq(-ca * .78, b1, TY[1], ca * .3, bd * .45, MILK);
      sq(ca * .78, b1, TY[1], ca * .3, bd * .45, BLUE);
      for (const e of [-1, 1]) p.niwaki(...A.p(e * (R + 3.4), b1 + bd * .3), 3.5 + r() * 1.5, r, TY[1]);

      // Back terrace: private baths in a row, bamboo screens between them, each under a small lit pavilion.

      const b2 = c1 - bd * 2.5, PB = [ROSE, AMBER, BLUE, TEAL], np = 4, cw = ca * 2 / np;
      for (let i = 0; i < np; i++) {
        const a = -ca + (i + .5) * cw;
        sq(a, b2, TY[2], cw * .62, bd * .5, PB[i]);
        if (i) Pr(A, 'box', a - cw / 2, b2, TY[2] + 1.1, .2, bd * .7, 2.2, BAMBOO);
        put(GLOWS.sphere, ...A.p(a, b2 - bd * .38).flatMap((v, j) => j ? [TY[2] + 2.2, v] : [v]), .5, .75, .5, 0, 0, LANTERN);
      }

      // Street front: karamon gate, a stone walk, lanterns, noren entrance and yatai stalls in the forecourt.

      const gb = D / 2 - 2;
      for (const e of [-1, 1]) for (const f of [-1, 1]) Pr(A, 'cyl', e * 3.6, gb + f * 1.4, 3, .6, .6, 6, [.22, .04, .03]);
      iri(0, gb, 9, 3.6, 6, 1.4, { cross: true, k: .8 });
      Pr(A, 'box', 0, gb + 1.4, 5.2, 7.4, .4, .5, [.22, .04, .03]);
      for (const e of [-1, 1]) put(GLOWS.sphere, ...A.p(e * 2.2, gb + 1.9).flatMap((v, i) => i ? [4.2, v] : [v]), 1.1, 1.6, 1.1, 0, 0, dim(PAPER, 1.1));
      const wc = (4.4 + W / 2 - 1) / 2, wl = W / 2 - 5.4;
      for (const e of [-1, 1]) {
        Pr(A, 'box', e * wc, gb, .8, wl, .8, 1.4, STONE);
        Pr(A, 'box', e * wc, gb, 2.25, wl, .5, 1.7, [.12, .1, .08]);
        Pr(A, 'box', e * wc, gb, 3.2, wl + .8, 1.2, .3, TILE);
        G(A, e * wc, gb + .7, 2.9, wl - .4, .1, .1, dim(GOLD, .45));
      }
      Pr(A, 'box', 0, (gb + fb) / 2 + .5, .25, 4, gb - fb + 3, .1, [.12, .11, .1]);
      for (const k of [0, 1, 2]) for (const e of [-1, 1]) p.toro(...A.p(e * 3.4, fb + 2.5 + k * 3.2), .2, .7);
      const [hx, hz] = A.p(0, hb), [hsx, hsz] = A.s(W - 6, FD);
      p.lanterns(hx, hz, hsx, hsz, n, 5.3, 13, PAPER);
      const [ux, uz] = A.p(0, hb - 1), [usx, usz] = A.s((W - 6) * .62, FD - 5);
      p.board('SUPĀ-SEN', ux, uz, usx, usz, n, 0, 9, 12, dim(GOLD, 1.1));
      for (const e of [-1, 0, 1]) {
        G(A, e * 2.4, fb + .35, 2.3, 2.2, .1, 2.6, [.04, .06, .26]);
        T(A, 'ゆ', e * 2.4, fb + .5, 2.6, .9, dim(PAPER, .9));
      }
      for (const e of [-1, 1]) for (const f of [0, 1]) Pr(A, 'cyl', e * 5, fb + .6 + f * 3, 2.3, .45, .45, 4.6, WOOD);
      iri(0, fb + 2, 12, 4.5, 4.6, 1, { cross: true, k: .8 });
      for (const e of [-1, 1]) {
        const a = e * (W / 2 - 10), sb = fb + 6, [sx, sz] = A.p(a, sb);
        Pr(A, 'box', a, sb, .6, 3, 1.6, 1.2, WOOD);
        Pr(A, 'box', a, sb + .2, 2.5, 3.6, 2.4, .12, [.25, .04, .03]);
        G(A, a, sb + .5, 1.6, 2.6, .1, .7, dim(PAPER, .5));
        pool(sx, sz, 5, [.1, .06, .03]);
        p.sakura(...A.p(e * (W / 2 - 4), fb + 4), 5 + r() * 2, r, .2);
        p.niwaki(...A.p(e * (W / 2 - 16), fb + 3), 3.5 + r(), r, .2);
      }
      pool(...A.p(0, fb + 4), 16, [.14, .09, .04]);

      // Steam mesh: N puffs, placed by update.

      const N = STEAM.src.reduce((s, q) => s + q.n, 0);
      STEAM.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.5, 1),
        H.soften(new THREE.MeshBasicMaterial({ transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending })), N);
      for (let i = 0; i < N; i++) STEAM.mesh.setColorAt(i, STEAM.c.setRGB(0, 0, 0));
      STEAM.mesh.userData.noTile = true; STEAM.mesh.frustumCulled = false;
      H.decor.add(STEAM.mesh);
      return { face: n };
    }, update(t) {

      // Each plume's puffs rise, swell and fade on a loop, staggered along it.

      const { mesh, src, o, c } = STEAM;
      if (!mesh) return;
      let i = 0;
      for (const q of src) for (let k = 0; k < q.n; k++, i++) {
        const f = (t * q.rate + q.ph + k / q.n) % 1, s = q.rad * (1 + 2.6 * f), fade = Math.sin(Math.PI * f) * (1.1 - .5 * f);
        o.position.set(q.x + Math.sin(t * .4 + i) * f * 2.5 + f * f * 4, q.y0 + f * q.rise, q.z + Math.cos(t * .3 + i) * f * 1.5);
        o.scale.set(s * 2, s * 1.6, s * 2); o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
        mesh.setColorAt(i, c.setRGB(q.rgb[0] * fade, q.rgb[1] * fade, q.rgb[2] * fade));
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    } },
  };
}
