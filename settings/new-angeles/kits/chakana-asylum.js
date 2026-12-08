// Chakana Day Asylum: a rebuilt colonial cathedral in El Centro Histórico, now an upmarket asylum (SotB 154).
// Twin stone towers face the street over a paved atrium. Clean modern annexes and gardens fill the precinct, and
// plastered colonial houses close its edges, so it reads as part of the old quarter.

export const kits = () => ({});

export function landmarks(H) {
  const { THREE, GLOWS, SKINS, bld, glow, pool, prop, put, soil, textSign } = H;
  const dim = (rgb, k) => rgb.map(c => c * k);
  const pick = (r, a) => a[Math.floor(r() * a.length)];

  const STONE = [.13, .118, .1], TRIM = [.24, .22, .19], SPIRE = [.3, .28, .25], TILE = [.2, .075, .045], DOME = [.07, .2, .26];
  const PAVE = [.075, .07, .065], IRON = [.03, .03, .035], LEAF = [.05, .09, .04];
  const BLUE = [.16, .32, .75], WARM = [1.1, .75, .42], CANDLE = [1.3, .8, .4];
  const PLASTER = [[.2, .19, .16], [.19, .15, .11], [.17, .17, .16], [.2, .16, .1], [.14, .15, .16]];

  // Lit meshes for the dome and fine curved parts, merged per material by the engine.

  const MATS = new Map();
  const mat = rgb => {
    if (!MATS.has(`${rgb}`)) MATS.set(`${rgb}`, new THREE.MeshStandardMaterial({ color: new THREE.Color(...rgb), roughness: .6, metalness: .1 }));
    return MATS.get(`${rgb}`);
  };
  const lathe = (pts, rgb, x, y, z) => {
    const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 16), mat(rgb));
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    H.decor.add(m);
  };

  // A box by its centre; a stone volume with soft blue windows; a pitched roof with its ridge along z.

  const box = (x, y, z, sx, sy, sz, rgb) => prop('box', x, y, z, sx, sy, sz, rgb);
  // Stone trim draws from the current build's stream, set when the build starts.

  let R = null;
  const trim = (x, y, z, sx, sy, sz) => bld(x, z, sx, sz, sy, { base: TRIM, win: BLUE, lit: 0, grime: .5, w: .5 }, R,
    { y0: y - sy / 2, roof: false, skin: SKINS.blindAshlar, kibble: false });
  const STONE_ST = st => ({ ...st, base: STONE, win: BLUE, lit: .35, grime: .45 });
  const pitch = (x, z, len, span, h, y0, st, r, rgb = TILE) =>
    bld(x, z, len, span, h, { ...st, base: rgb }, r, { y0, shape: 'gable', roof: false, skin: SKINS.tiles, ry: Math.PI / 2, lit: 0 });

  // A round-headed window on a wall facing nx or nz. The stone frame, the blue pane and the mullion step 10 cm apart.

  const lancet = (x, y, z, nx, nz, w, h, rgb = BLUE) => {
    const at = k => [x + nx * k, z + nz * k], S = (a, b) => nx ? [a, b] : [b, a];
    const [fx, fz] = at(.15), [gx, gz] = at(.45), [mx, mz] = at(.65);
    const [fa, fb] = S(.3, w + .7), [ga, gb] = S(.1, w), [ma, mb] = S(.1, .18);
    trim(fx, y + .2, fz, fa, h + 1.4, fb);
    glow(gx, y - w * .25, gz, ga, h - w * .5, gb, rgb);
    put(GLOWS.sphere, gx, y + h / 2 - w * .5, gz, ga, w * 1.3, gb, 0, 0, rgb);
    box(mx, y, mz, ma, h, mb, TRIM);
  };

  // A tree of trunk and crown, and a lamp with its pool.

  const tree = (x, z, h, r) => {
    prop('cyl', x, h * .3, z, .5, h * .6, .5, [.07, .05, .03]);
    prop('cyl', x, h * .72, z, h * .6, h * .5, h * .6, dim(LEAF, .8 + r() * .5));
  };
  const lamp = (x, z, h = 5) => {
    prop('cyl', x, h / 2, z, .25, h, .25, IRON);
    glow(x, h + .25, z, .6, .6, .6, WARM);
    pool(x, z, h * 1.4, dim(WARM, .07));
  };

  // A colonial house: plastered walls, a tile roof, framed warm windows, a balcony and a chimney.
  // It stands at (x, z) with its front on side nz (+1 or -1) along x, or nx along z.

  const house = (x, z, w, d, floors, st, r, nx = 0, nz = 1) => {
    const h = floors * 3.4, alongX = !nx, col = pick(r, PLASTER);
    bld(x, z, w, d, h, { ...st, base: col, win: [1, .72, .42], lit: .3, grime: .5 }, r, { roof: false, skin: SKINS.plaster, kibble: false });
    box(x, h + .25, z, w + .5, .5, d + .5, dim(col, .8));
    bld(x, z, alongX ? w + .6 : d + .6, alongX ? d + .6 : w + .6, 2.6, { ...st, base: TILE }, r,
      { y0: h + .5, shape: 'gable', roof: false, skin: SKINS.tiles, ry: alongX ? 0 : Math.PI / 2, lit: 0 });
    const cx = x + (alongX ? (r() - .5) * w * .6 : 0), cz = z + (alongX ? 0 : (r() - .5) * w * .6);
    box(cx, h + 2.6, cz, 1.1, 2.4, 1.1, dim(col, .9));
    box(cx, h + 3.95, cz, 1.5, .3, 1.5, dim(col, .7));
    const fx = x + nx * (w / 2 + .5), fz = z + nz * (d / 2 + .5);
    if (floors > 1) box(fx, 3.6, fz, alongX ? w * .6 : 1, .2, alongX ? 1 : d * .6, IRON);
    glow(fx + nx * .2, 1.3, fz + nz * .2, alongX ? 1.4 : .1, 2.4, alongX ? .1 : 1.4, dim(WARM, .7));
  };

  return {

    ca_asylum: {
      at: [808, 235], label: 'Chakana Day Asylum', minSide: 76, reach: 200, labelY: 110, hush: 260, face: [0, 1],
      build(x, z, w, d, st, r) {
        R = r;
        const S = STONE_ST(st);
        const P = Math.min(26, Math.max(15, d * .2)), zf = z + d / 2 - P, L = Math.min(95, d - P - 9), zb = zf - L;
        const NW = 14, AW = 6, NH = 24, AH = 13, T = 11, tx = NW / 2 + T / 2;

        // Ground: a paved atrium in front, dark paving round the church, garden soil at the sides.

        box(x, .08, z, w, .16, d, PAVE);
        soil(x - w * .33, z - d * .1, w * .3, d * .55, [.07, .09, .05]);
        soil(x + w * .33, z - d * .1, w * .3, d * .55, [.07, .09, .05]);

        // The nave and its aisles, buttressed, with a clerestory of blue lancets.

        const nz = (zf + zb) / 2;
        bld(x, nz, NW, L, NH, S, r, { roof: false, skin: SKINS.blindAshlar, kibble: false });
        pitch(x, nz, L + .6, NW + 1.2, 9, NH, S, r);
        for (const s of [-1, 1]) {
          const ax = x + s * (NW / 2 + AW / 2);
          bld(ax, nz, AW, L, AH, S, r, { roof: false, skin: SKINS.blindAshlar, kibble: false });
          box(ax, AH + .7, nz, AW * .96, 1.4, L * .98, TILE);
          for (let k = 0; k < Math.floor(L / 8); k++) {
            const bz = zb + 6 + k * 8;
            trim(x + s * (NW / 2 + AW + .8), AH / 2, bz, 1.6, AH, 1.6);
            lancet(x + s * (NW / 2 + AW), 6, bz + 4, s, 0, 1.8, 6);
            lancet(x + s * NW / 2, AH + 5.5, bz + 4, s, 0, 1.6, 7);
          }
        }

        // The transept and the crossing: a drum and a glazed-tile dome with a lantern.

        const zt = zb + L * .28;
        bld(x, zt, 44, 14, NH - 2, S, r, { roof: false, skin: SKINS.blindAshlar, kibble: false });
        bld(x, zt, 44.6, 15, 8, { ...S, base: TILE }, r, { y0: NH - 2, shape: 'gable', roof: false, skin: SKINS.tiles, lit: 0 });
        for (const s of [-1, 1]) {
          trim(x + s * 22.15, NH - 8, zt, .3, 7.4, 7.4);
          put(GLOWS.sphere, x + s * 22.45, NH - 8, zt, .1, 6, 6, 0, 0, dim(BLUE, .8));
        }
        bld(x, zt, 15, 15, 9, S, r, { y0: NH + 3, shape: 'oct', roof: false, skin: SKINS.ashlar });
        lathe(Array.from({ length: 9 }, (_, k) => [Math.cos(k / 8 * Math.PI / 2) * 7.6, Math.sin(k / 8 * Math.PI / 2) * 9]), DOME, x, NH + 12, zt);
        prop('cyl', x, NH + 22.5, zt, 2.6, 3, 2.6, STONE);
        glow(x, NH + 22.5, zt, 2.3, 2.2, 2.3, dim(CANDLE, .6));
        prop('cone', x, NH + 25.5, zt, 2.4, 3, 2.4, DOME);
        box(x, NH + 28.5, zt, .3, 3, .3, [.5, .4, .15]);
        box(x, NH + 29.2, zt, 1.6, .3, .3, [.5, .4, .15]);

        // The apse closes the nave at the back.

        bld(x, zb, NW + 2, NW + 2, NH - 3, S, r, { shape: 'cyl', roof: false, skin: SKINS.blindAshlar });
        prop('cone', x, NH - 3 + 4, zb, NW + 3, 8, NW + 3, TILE);

        // The street front: two towers with blue belfries and stone spires, the gable between them, a rose and the portal.

        for (const s of [-1, 1]) {
          const X = x + s * tx, Z = zf - T / 2, SH = 58, BH = 13, SP = 40, yb = SH + 1, ys = yb + BH + .6;
          bld(X, Z, T, T, SH, S, r, { roof: false, skin: SKINS.blindAshlar, kibble: false });

          // Corner buttresses and string courses give the shaft its rhythm.

          for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) trim(X + px * (T / 2 + .3), SH / 2 - 1, Z + pz * (T / 2 + .3), 1.6, SH - 2, 1.6);
          for (const y of [18, 38]) trim(X, y, Z, T + .8, .8, T + .8);
          trim(X, SH + .5, Z, T + 1.6, 1, T + 1.6);

          // Pinnacles round the belfry, the blue-lit belfry, then the spire with a blue light at its tip.

          for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            box(X + px * (T / 2 - .4), SH + 3.5, Z + pz * (T / 2 - .4), 1.4, 5, 1.4, STONE);
            prop('cone', X + px * (T / 2 - .4), SH + 8, Z + pz * (T / 2 - .4), 1.4, 4, 1.4, TRIM);
          }
          bld(X, Z, 8, 8, BH, S, r, { y0: yb, shape: 'oct', roof: false, skin: SKINS.blindAshlar });
          for (const [ox, oz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) lancet(X + ox * 3.75, yb + BH / 2, Z + oz * 3.75, ox, oz, 2.6, 9, dim(BLUE, 2.2));
          trim(X, ys - .3, Z, 9, .6, 9);
          put(GLOWS.ring, X, ys + .6, Z, 10.5, 1, 10.5, 0, 0, dim(BLUE, 2));
          prop('cone', X, ys + SP / 2, Z, 8.2, SP, 8.2, SPIRE);
          for (const k of [.25, .5]) prop('cone', X, ys + SP * k + .5, Z, 8.2 * (1 - k) + .6, 1, 8.2 * (1 - k) + .6, STONE);
          put(GLOWS.sphere, X, ys + SP + 1.1, Z, 1.8, 1.8, 1.8, 0, 0, dim(BLUE, 2.6));

          // The street face: lancets, a lit clock, and a warm wash at the foot.

          lancet(X, 8, Z + T / 2, 0, 1, 1.8, 7, dim(BLUE, .6));
          lancet(X, 28, Z + T / 2, 0, 1, 1.6, 6, dim(BLUE, .6));
          for (const y of [10, 28, 46]) lancet(X + s * (T / 2), y, Z, s, 0, 1.6, 6, dim(BLUE, .6));
          lancet(X, 46, Z - T / 2, 0, -1, 1.6, 6, dim(BLUE, .6));
          put(GLOWS.ring, X, 48, Z + T / 2 + .5, 4, 1, 4, 0, Math.PI / 2, dim(WARM, 1.1));
          put(GLOWS.sphere, X, 48, Z + T / 2 + .2, 3.4, 3.4, .1, 0, 0, dim(WARM, .35));
          pool(X, Z + T / 2 + 3, 12, dim(WARM, .12));
        }

        // The gable front between the towers.

        bld(x, zf - 3, NW, 6, NH + 2, S, r, { roof: false, skin: SKINS.blindAshlar, kibble: false });
        bld(x, zf - 3, NW, 6.2, 9, { ...S, base: STONE }, r, { y0: NH + 2, shape: 'gable', roof: false, skin: SKINS.blindAshlar, ry: Math.PI / 2, lit: 0 });
        put(GLOWS.ring, x, NH - 4, zf + .3, 8, 1, 8, 0, Math.PI / 2, dim(BLUE, 1.4));
        put(GLOWS.sphere, x, NH - 4, zf + .15, 7, 7, .1, 0, 0, dim(BLUE, .8));
        box(x, NH - 4, zf + .45, 7, .3, .2, TRIM);
        box(x, NH - 4, zf + .45, .3, 7, .2, TRIM);
        put(GLOWS.ring, x, NH - 4, zf + .7, 3.2, 1, 3.2, 0, Math.PI / 2, dim(BLUE, 1.2));
        trim(x, 5, zf + .4, 7, 10, .8);
        glow(x, 3.6, zf + .9, 4, 7, .1, dim(CANDLE, .55));
        for (let k = 0; k < 3; k++) trim(x, .2 + k * .2, zf + 1.6 + (2 - k) * 1.1, 12, .4 + k * .4, 1.1 * (3 - k));
        textSign('CHAKANA DAY ASYLUM', x, 12, zf + .6, 10, 2.5, 0, [.5, .75, 1.2]);

        // The atrium: paving inlay, a fountain, rows of trees and lamps.

        const az = zf + P / 2;
        box(x, .26, az, 10, .2, P - 4, [.12, .11, .1]);
        prop('cyl', x, .6, az, 7, 1.2, 7, STONE);
        H.water([[x - 3, az - 3], [x + 3, az - 3], [x + 3, az + 3], [x - 3, az + 3]], 1.3);
        put(GLOWS.sphere, x, 2, az, .5, 1.6, .5, 0, 0, dim(BLUE, .8));
        for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
          const tz = zf + 4 + k * (P - 6) / 3;
          tree(x + s * 16, tz, 7 + r() * 2, r);
          if (k % 2) lamp(x + s * 9, tz);
        }

        // Modern annexes: a clean two-storey glass wing in each side court, glazed links to the aisles, a roof garden,
        // and a walled garden behind the transept.

        const glass = { ...st, base: [.2, .21, .22], win: [.55, .75, 1.05], lit: .6, grime: .05 };
        const cx0 = NW / 2 + AW + 1.6, cx1 = w / 2 - 11, cw = cx1 - cx0, gz0 = zt + 8, gz1 = zf - T - 2;
        for (const s of [-1, 1]) if (cw > 7 && gz1 - gz0 > 8) {
          const gx = x + s * (cx0 + cw / 2), gz = (gz0 + gz1) / 2, gl = gz1 - gz0;
          bld(gx, gz, cw - 1, gl, 8, glass, r, { roof: false, skin: SKINS.curtain, kibble: false });
          box(gx, 8.2, gz, cw - .6, .4, gl + .4, [.2, .21, .22]);
          box(gx, 8.65, gz, cw - 2.4, .5, gl - 2, [.05, .09, .04]);
          for (let k = 0; k < 3; k++) prop('cyl', gx, 9.6, gz + (k - 1) * gl / 3, 2.2, 1.6, 2.2, dim(LEAF, 1.2));
          glow(gx + s * ((cw - 1) / 2 + .15), 1.4, gz, .1, 2.6, gl * .5, dim(BLUE, .7));
          bld(x + s * (cx0 - .3), gz, 1.2, 4, 4, glass, r, { roof: false, skin: SKINS.curtain, kibble: false });
          const bz = (zb + zt - 7) / 2;
          for (let k = 0; k < 3; k++) tree(x + s * (cx0 + 2 + r() * (cw - 4)), bz + (r() - .5) * 6, 6 + r() * 2, r);
          lamp(x + s * (cx0 + cw / 2), gz1 + 1, 4);
        }

        // Colonial houses close the side and back edges, fronts to the street.

        for (const s of [-1, 1]) {
          for (let zz = z - d / 2 + 8; zz < zf - 6; zz += 13) {
            const fl = 2 + Math.floor(r() * 3);
            house(x + s * (w / 2 - 5.5), zz, 10, 12, fl, st, r, s, 0);
          }
        }
        for (let xx = x - w / 2 + 18; xx < x + w / 2 - 16; xx += 13) {
          if (Math.abs(xx - x) < 16) continue;
          house(xx, z - d / 2 + 5.5, 12, 10, 2 + Math.floor(r() * 3), st, r, 0, -1);
        }

        pool(x, zf + 6, 26, dim(WARM, .08));
        return { focus: [0, (zb + zf) / 2 - z + 10], span: 150, face: [0, 1] };
      },
    },
  };
}
