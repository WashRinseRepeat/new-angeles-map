// Base de Cayambe landmarks: the Church of Saint Mary in Oldtown (WoA 122) and the Watts-Watson headquarters
// over Neo-Broadway (SotB 156).

export const kits = () => ({});

export function landmarks(H) {
  const { THREE, GLOWS, SKINS, beam, beacon, bld, glow, holo, pool, prop, put, stringLights, textSign, flickerGlow } = H;
  const dim = (c, k) => c.map(v => v * k);
  const WARM = [1.4, .9, .45], GOLD = [1.9, 1.15, .3], CANDLE = [2, 1.1, .35], FLOOD = [1.6, 1.15, .6];
  const solid = { roof: false, kibble: false };

  // Ground lights aimed up a facade. Each beam is [x, y, z, lean, radius, length] in the site's frame and leans
  // back toward -z. All beams of one build share one instanced mesh.

  const upLights = (beams, rgb, gain) => {
    const m = new THREE.InstancedMesh(H.beamGeo, H.searchBeam(rgb, gain), beams.length), o = new THREE.Object3D();
    beams.forEach(([x, y, z, lean, rad, len], i) => {
      o.position.set(x, y, z); o.rotation.set(-lean, 0, 0); o.scale.set(rad, len, rad); o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.frustumCulled = false;
    H.decor.add(m);
  };

  // A palm: a leaning trunk and a crown of drooping fronds.

  const palm = (x, z, y0, h, r) => {
    const lx = (r() - .5) * 1.4, lz = (r() - .5) * 1.4;
    beam([x, y0, z], [x + lx, y0 + h, z + lz], .45, [.09, .07, .05]);
    for (let k = 0; k < 7; k++) {
      const a = k * .9 + r(), L = 3.2 + r();
      beam([x + lx, y0 + h, z + lz], [x + lx + Math.cos(a) * L, y0 + h - 1.4 - r(), z + lz + Math.sin(a) * L], .32, [.03, .07, .03]);
    }
  };

  return {

    // ---------- Church of Saint Mary the Immaculate Heart ----------
    // Old Quito in Oldtown: a 19th-century stone basilica, Gothic-Mudéjar. Twin towers with open belfries and
    // green-tiled spires, a tiled dome over the crossing, buttresses along the aisles, a rose window over the
    // portal. It stands on a raised atrium above a small plaza, as Quito's churches do, among old houses.

    bsm_church: { at: [652, 280], label: 'Church of Saint Mary the Immaculate Heart', labelY: 96, minSide: 50, reach: 160, hush: 110, build(x, z, w, d, st, r) {

      // The block's street side backs onto Old City Hall. Turn the build round so the front faces the open
      // side across the block.

      const f = H.frame();
      Object.assign(f, { a: f.a + Math.PI, c: -f.c, s: -f.s });
      H.decor.rotation.y += Math.PI;
      const STONE = [.48, .41, .31], TRIM = [.58, .5, .37], TILE = [.22, .08, .045], GREEN = [.09, .34, .26], PAVE = [.1, .09, .08];
      const cst = { ...st, base: STONE, win: WARM, lit: 0, grime: .3 }, tst = { ...st, base: TILE, lit: 0, grime: .2 };
      const blind = { ...solid, skin: SKINS.blindAshlar };
      const P0 = 1.6, nw = 13, aw = 6, nh = 23, ah = 12, tw = 8.5, th = 32;
      const L = Math.min(d - 16, 44), fz = d / 2 - 12, bz = fz - L, ext = nw / 2 + tw - .5;

      // Plaza paving and the atrium platform with steps down to it.

      prop('box', x, .12, z, w, .24, d, PAVE);
      const pz0 = bz - 9, pz1 = fz + 6;
      prop('box', x, P0 / 2, (pz0 + pz1) / 2, 2 * ext + 8, P0, pz1 - pz0, [.16, .14, .11]);
      prop('box', x, P0 + .2, (pz0 + pz1) / 2, 2 * ext + 8.6, .4, pz1 - pz0 + .6, TRIM);
      for (let i = 0; i < 4; i++) prop('box', x, .2 * (i + 1), pz1 + (4 - i) * .45, 2 * ext + 4 - i * .4, .4 * (i + 1), (4 - i) * .9, dim(TRIM, .85 + (i % 2) * .12));
      const y0 = P0 + .4;

      // Nave, aisles and the apse in pale stone. Red tile on the nave, lean-to slabs over the aisles.

      const nz = (bz + fz) / 2;
      bld(x, nz, nw, L, nh, cst, r, { ...blind, y0 });
      bld(x, nz, L + .6, nw + .9, 7, tst, r, { y0: y0 + nh - .1, shape: 'gable', ry: Math.PI / 2, skin: SKINS.tile });
      prop('box', x, y0 + nh - .4, nz, nw + .5, .8, L + .3, TRIM);
      const az0 = bz + 3, az1 = fz - tw + 1.5, azc = (az0 + az1) / 2, al = az1 - az0;
      for (const s of [-1, 1]) {
        const ax = x + s * (nw / 2 + aw / 2);
        bld(ax, azc, aw, al, ah, cst, r, { ...blind, y0 });
        prop('box', ax, y0 + ah + .3, azc, aw + .7, .6, al + .7, tst.base);
      }
      bld(x, bz, nw * .95, nw * .95, nh * .78, cst, r, { ...blind, y0, shape: 'oct' });
      prop('cone', x, y0 + nh * .78 + 2.4, bz, nw * 1.03, 5, nw * 1.03, TILE);

      // Buttresses with pinnacles between the aisle windows, flying arches up to the clerestory, lancets lit
      // in stained colours.

      const STAIN = [[1.3, .25, .2], [.35, .45, 1.5], [1.5, .9, .3], [.9, .3, 1.2]];
      const bays = Math.max(3, Math.floor(al / 6.2));
      for (let k = 0; k <= bays; k++) {
        const bzk = az0 + .6 + k * (al - 1.2) / bays;
        for (const s of [-1, 1]) {
          const ox = x + s * (nw / 2 + aw + .6);
          prop('box', ox, y0 + (ah + 2) / 2, bzk, 1.4, ah + 2, 1.3, TRIM);
          prop('cone', ox, y0 + ah + 3.6, bzk, 1, 3.2, 1, TRIM);
          beam([ox - s * .4, y0 + ah + 1.4, bzk], [x + s * (nw / 2 + .3), y0 + nh - 3.5, bzk], .6, TRIM);
        }
      }
      for (let k = 0; k < bays; k++) {
        const wz = az0 + .6 + (k + .5) * (al - 1.2) / bays, c = dim(STAIN[k % 4], .45);
        for (const s of [-1, 1]) {
          glow(x + s * (nw / 2 + aw + .12), y0 + 6, wz, .1, 5.5, 1.5, c);
          put(GLOWS.sphere, x + s * (nw / 2 + aw + .12), y0 + 8.7, wz, .1, 1.6, 1.5, 0, 0, c);
          glow(x + s * (nw / 2 + .12), y0 + ah + 5.5, wz, .1, 4.5, 1.6, dim(STAIN[(k + 1) % 4], .5));
          put(GLOWS.sphere, x + s * (nw / 2 + .12), y0 + ah + 7.7, wz, .1, 1.7, 1.6, 0, 0, dim(STAIN[(k + 1) % 4], .5));
        }
      }
      for (let k = 0; k < 5; k++) {
        const a = Math.PI + (k - 2) * Math.PI / 6.4, R = nw * .95 / 2 * .93 + .15;
        glow(x + Math.sin(a) * R, y0 + 8, bz + Math.cos(a) * R, 1.3, 6, 1.3, dim(STAIN[k % 4], .4));
      }

      // Crossing dome: an octagonal drum with lit windows, green tile with white ribs, a lantern and a cross.

      const cz = bz + L * .3, dr = nw * .44, dy = y0 + nh + 1;
      bld(x, cz, dr * 2, dr * 2, 9, cst, r, { ...blind, y0: dy, shape: 'oct' });
      prop('box', x, dy + 9.3, cz, dr * 2 + .9, .6, dr * 2 + .9, TRIM);
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4 + Math.PI / 8, R = dr * Math.cos(Math.PI / 8) + .12;
        glow(x + Math.sin(a) * R, dy + 5, cz + Math.cos(a) * R, 1.2, 3.2, 1.2, dim(CANDLE, .25));
      }
      const dt = dy + 9.6;
      prop('dish', x, dt + dr * .9, cz, dr * 2, dr * 4.5, dr * 2, GREEN, 0, Math.PI);
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4;
        beam([x + Math.sin(a) * dr * .98, dt + .2, cz + Math.cos(a) * dr * .98], [x + Math.sin(a) * dr * .5, dt + dr * .78, cz + Math.cos(a) * dr * .5], .35, TRIM);
      }
      prop('cyl', x, dt + dr * .9 + 1.4, cz, 2.2, 2.8, 2.2, TRIM);
      glow(x, dt + dr * .9 + 1.4, cz, 2.3, 1.6, 2.3, dim(GOLD, .5));
      prop('cone', x, dt + dr * .9 + 3.6, cz, 2.8, 1.6, 2.8, GREEN);
      prop('box', x, dt + dr * .9 + 5.6, cz, .25, 2.6, .25, TRIM);
      prop('box', x, dt + dr * .9 + 6.1, cz, 1.3, .25, .25, TRIM);

      // Twin towers: three stages of stone, an open belfry lit warm from inside, an octagon with a band of
      // glazed tile, and a green spire between four pinnacles.

      const tz = fz + 1.5 - tw / 2;
      for (const s of [-1, 1]) {
        const tx = x + s * (nw / 2 + tw / 2 - .5);
        bld(tx, tz, tw, tw, th, cst, r, { ...blind, y0 });
        for (const k of [1, 2]) prop('box', tx, y0 + th * k / 3, tz, tw + .6, .7, tw + .6, TRIM);
        prop('box', tx, y0 + th + .45, tz, tw + 1, 1, tw + 1, TRIM);
        for (const k of [0, 1]) {
          const ly = y0 + th * (k + .5) / 3;
          glow(tx, ly, tz + tw / 2 + .12, .9, 4, .1, dim(CANDLE, .14));
          put(GLOWS.sphere, tx, ly + 2, tz + tw / 2 + .12, .9, 1.3, .1, 0, 0, dim(CANDLE, .14));
        }
        const yb = y0 + th + .95, bh = 9;
        for (const [cx, cz2] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) prop('box', tx + cx * (tw / 2 - .9), yb + bh / 2, tz + cz2 * (tw / 2 - .9), 1.8, bh, 1.8, STONE);
        for (const [fx, fz2] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
          prop('box', tx + fx * (tw / 2 - .6), yb + bh - 1.2, tz + fz2 * (tw / 2 - .6), fz2 ? tw - 3.4 : 1.2, 2.4, fx ? tw - 3.4 : 1.2, STONE);
          prop('box', tx + fx * (tw / 2 - .6), yb + .6, tz + fz2 * (tw / 2 - .6), fz2 ? tw - 3.4 : 1.2, 1.2, fx ? tw - 3.4 : 1.2, TRIM);
        }
        glow(tx, yb + 3.2, tz, 1.6, 4, 1.6, dim(CANDLE, .5));
        prop('cone', tx, yb + 5.6, tz, 2.6, 2.6, 2.6, [.45, .3, .1]);
        prop('box', tx, yb + bh + .4, tz, tw + .8, .8, tw + .8, TRIM);
        const yo = yb + bh + .8;
        bld(tx, tz, tw * .78, tw * .78, 4.5, cst, r, { ...blind, y0: yo, shape: 'oct' });
        bld(tx, tz, tw * .82, tw * .82, 1.2, cst, r, { ...blind, y0: yo + 1.6, shape: 'oct', base: [.1, .3, .26] });
        for (const [cx, cz2] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) prop('cone', tx + cx * (tw / 2 - .2), yb + bh + 2.6, tz + cz2 * (tw / 2 - .2), .9, 3.6, .9, TRIM);
        const sh = 14;
        prop('cone', tx, yo + 4.5 + sh / 2 - .1, tz, tw * .8, sh, tw * .8, GREEN);
        prop('box', tx, yo + 4.4 + sh + 1.2, tz, .22, 2.4, .22, TRIM);
        prop('box', tx, yo + 4.4 + sh + 1.6, tz, 1.1, .22, .22, TRIM);
      }

      // Front: three portals in pointed arches under Mudéjar frames, a rose window over the main door,
      // candles and flowers on the steps.

      const ff = fz + .12;
      for (const [px, pw, ph, pf] of [[x, 3.8, 6, ff], [x - (nw / 2 + tw / 2 - .5), 2.4, 4, fz + 1.62], [x + (nw / 2 + tw / 2 - .5), 2.4, 4, fz + 1.62]]) {
        glow(px, y0 + ph / 2, pf, pw, ph, .1, dim(CANDLE, .2));
        put(GLOWS.sphere, px, y0 + ph, pf, pw, pw * 1.3, .1, 0, 0, dim(CANDLE, .2));
        for (const s of [-1, 1]) {
          prop('cyl', px + s * (pw / 2 + .45), y0 + ph / 2, pf + .3, .6, ph, .6, TRIM);
          beam([px + s * (pw / 2 + .9), y0 + ph, pf + .35], [px, y0 + ph + pw * .85, pf + .35], .45, TRIM);
          prop('box', px + s * (pw / 2 + 1.5), y0 + (ph + pw + 1) / 2, pf + .45, .4, ph + pw + 1, .3, TRIM);
        }
        prop('box', px, y0 + ph + pw + 1.2, pf + .45, pw + 3.4, .4, .3, TRIM);
      }
      const ry = y0 + nh - 6.5;
      put(GLOWS.sphere, x, ry, ff + .05, 6.4, 6.4, .12, 0, 0, dim([.5, .5, 1.5], .55));
      put(GLOWS.sphere, x, ry, ff + .1, 2, 2, .12, 0, 0, dim(GOLD, .6));
      put(GLOWS.ring, x, ry, ff + .35, 7.2, 2, 7.2, 0, Math.PI / 2, dim(GOLD, .5));
      for (let k = 0; k < 3; k++) {
        const a = k * Math.PI / 3;
        beam([x - Math.sin(a) * 3.1, ry - Math.cos(a) * 3.1, ff + .3], [x + Math.sin(a) * 3.1, ry + Math.cos(a) * 3.1, ff + .3], .16, TRIM);
      }
      // A stone gable rises in front of the roof's end, with a lit niche for the Virgin and a cross on top.

      bld(x, fz + .5, .8, nw + 1.6, 8, cst, r, { ...blind, y0: y0 + nh - .2, shape: 'gable', ry: Math.PI / 2 });
      put(GLOWS.sphere, x, y0 + nh + 2.6, fz + .95, 1.3, 2.6, .1, 0, 0, dim([.6, .75, 1.5], .5));
      prop('box', x, y0 + nh + 9.4, fz + .5, .3, 2.6, .3, TRIM);
      prop('box', x, y0 + nh + 9.9, fz + .5, 1.4, .3, .3, TRIM);
      for (let k = 0; k < 14; k++) flickerGlow(x + (r() - .5) * 6, y0 + .25, fz + 1.6 + r() * 1.2, .1, .3, .1, dim(CANDLE, .7 + .4 * r()), r, .6);

      // Floodlight: warm beams from the atrium wash both towers and the rose window.

      const lz = fz + 5;
      upLights([
        [x - ext + 3, y0, lz, .1, 7, th + 22], [x + ext - 3, y0, lz, .1, 7, th + 22], [x, y0, lz + 1, .17, 6, nh + 4],
      ], [1, .78, .5], 3);
      for (const s of [-1, 0, 1]) glow(x + s * (ext - 3), y0 + .3, lz + (s ? 0 : 1), 1.2, .5, .7, FLOOD);
      pool(x, fz + 4, 26, dim(WARM, .12));
      pool(x, d / 2 - 2, 18, dim(WARM, .08));

      // The plaza: palms and lamps, a fountain, two stalls under string lights.

      const pzf = (fz + 6 + d / 2) / 2 + 1;
      for (const s of [-1, 1]) {
        palm(x + s * (ext + 2.5), pzf - 1, .24, 9 + r() * 3, r);
        palm(x + s * (ext + 4), fz - 10, P0, 8 + r() * 3, r);
        prop('cyl', x + s * (ext - 1), 2.6, d / 2 - 2.5, .25, 5, .25, [.05, .05, .05]);
        put(GLOWS.sphere, x + s * (ext - 1), 5.4, d / 2 - 2.5, .9, .9, .9, 0, 0, WARM);
      }
      prop('cyl', x, .55, pzf + 1, 5, .7, 5, TRIM);
      prop('cyl', x, 1.4, pzf + 1, .8, 2, .8, TRIM);
      H.water(Array.from({ length: 8 }, (_, k) => [x + Math.sin(k * Math.PI / 4) * 2.1, pzf + 1 + Math.cos(k * Math.PI / 4) * 2.1]), 1.02, [], 4);
      for (const s of [-1, 1]) {
        const sx = x + s * (ext + 7);
        prop('box', sx, 2.4, pzf + 2, 3.2, .12, 2.4, s < 0 ? [.4, .1, .06] : [.06, .22, .3]);
        prop('box', sx, .55, pzf + 2, 2.4, 1.1, 1.2, [.12, .08, .05]);
        glow(sx, 2.1, pzf + 2, .4, .4, .4, dim(WARM, 1.2));
      }
      stringLights([x - ext - 9, 4.5, pzf + 2], [x - ext + 1, 3.2, fz + 3], .8, 9, [1.6, .8, .2]);
      stringLights([x + ext + 9, 4.5, pzf + 2], [x + ext - 1, 3.2, fz + 3], .8, 9, [1.6, .8, .2]);

      // Old houses round the church: two and three storeys of lime plaster under tile, shops lit below.
      // A neon ad on one flank, a holo on another: the later city crowding in.

      const LIME = [[.3, .27, .22], [.3, .21, .14], [.22, .24, .25], [.32, .26, .2], [.18, .2, .24]];
      const SHOPS = [[1.5, .9, .4], [.3, 1.2, 1.5], [1.6, .4, .6], [1.5, 1.2, .3]];
      const hw = w / 2 - ext - 5;
      for (const s of [-1, 1]) {
        let hz = -d / 2 + 2;
        while (hz < fz - 8) {
          const hd = 7 + r() * 5, hh = 6 + Math.floor(r() * 2) * 3.2, hx = x + s * (w / 2 - hw / 2 - .5), hst = { ...st, base: LIME[Math.floor(r() * 5)], win: WARM, lit: .35, grime: .5 };
          bld(hx, hz + hd / 2, hw, hd - .4, hh, hst, r, { ...solid, skin: SKINS.plaster });
          bld(hx, hz + hd / 2, hd + .2, hw + .8, 2.4, tst, r, { y0: hh - .1, shape: 'gable', ry: Math.PI / 2, skin: SKINS.tile });
          glow(hx - s * (hw / 2 + .12), 1.6, hz + hd / 2, .1, 2, hd * .5, dim(SHOPS[Math.floor(r() * 4)], .45));
          hz += hd;
        }
      }
      for (let k = 0; k < 3; k++) {
        const bx = x + (k - 1) * (w / 3), bw = w / 3 - 1, bh = 7 + r() * 4;
        bld(bx, -d / 2 + 4.5, bw, 8, bh, { ...st, base: LIME[(k + 2) % 5], win: WARM, lit: .4, grime: .5 }, r, { ...solid, skin: k === 1 ? SKINS.quoins : SKINS.plaster });
        bld(bx, -d / 2 + 4.5, bw + .4, 8.8, 2.4, tst, r, { y0: bh - .1, shape: 'gable', skin: SKINS.tile });
      }
      textSign('FARMACIA', x - w / 2 + hw + .8, 4.6, fz - 12, 6, 1.4, Math.PI / 2, [.3, 1.6, .6]);
      holo(x + w / 2 - hw / 2 - .5, fz - 14, hw, 10, 5, r, 1, 7);
      return { face: [0, -1], span: 110 };
    } },

    // ---------- Watts-Watson Industrial Solutions headquarters ----------
    // The district's one tall signature, a block-filling art nouveau starscraper of blue glass. It rises from a
    // flared podium, slims at the waist and swells again under the crown. Gold rings band it and gold ribs sway
    // up its faces like stems. At the top eight gold petals open round a lit glass bud and a gold needle.

    bsm_wwhq: { at: [546, 448], label: 'Watts-Watson Headquarters', labelY: 450, minSide: 60, reach: 90, build(x, z, w, d, st, r) {
      const BLUE = { ...st, base: [.02, .06, .32], win: [.2, .45, 1.4], lit: .1, grime: .1 }, GOLDS = [.5, .36, .12];
      const AQUA = [.4, .9, 1.6], PH = 30, TOP = 350, Rb = Math.min(w, d) * .47;

      // Podium: fills the block with rounded corners, banded in gold.

      const pw = w - 2, pd = d - 2, cr = 8;
      bld(x, z, pw - 2 * cr, pd, PH, BLUE, r, { ...solid, skin: SKINS.bands, glow: .3 });
      bld(x, z, pw, pd - 2 * cr, PH, BLUE, r, { ...solid, skin: SKINS.bands, glow: .3 });
      for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) bld(x + cx * (pw / 2 - cr), z + cz * (pd / 2 - cr), cr * 2, cr * 2, PH, BLUE, r, { ...solid, shape: 'cyl', skin: SKINS.bands });
      for (const y of [10, 20, PH]) {
        for (const s of [-1, 1]) {
          glow(x, y - .2, z + s * (pd / 2 + .12), pw - 2 * cr, .4, .1, dim(GOLD, .55));
          glow(x + s * (pw / 2 + .12), y - .2, z, .1, .4, pd - 2 * cr, dim(GOLD, .55));
        }
      }
      prop('box', x, PH + .4, z, pw - 1, .8, pd - 1, [.03, .05, .06]);

      // Shaft: 10 m drums of blue glass. The profile flares at the foot, slims at the waist and swells under
      // the crown. A gold ring sits on every third drum.

      const prof = [[0, 1], [.12, .8], [.45, .68], [.75, .78], [.9, .74], [1, .58]];
      const R = t => {
        let i = 0;
        while (i < prof.length - 2 && t > prof[i + 1][0]) i++;
        const [t0, a] = prof[i], [t1, b] = prof[i + 1], k = (1 - Math.cos(Math.PI * Math.min(1, (t - t0) / (t1 - t0)))) / 2;
        return Rb * (a + (b - a) * k);
      };
      const n = Math.round((TOP - PH) / 10);
      for (let k = 0; k < n; k++) {
        const y = PH + k * 10, rk = R((k + .5) / n);
        bld(x, z, rk * 2, rk * 2, 10, BLUE, r, { ...solid, y0: y, shape: 'cyl', skin: SKINS.curtain, glow: .5 });
        if (k % 3 === 2) put(GLOWS.ring, x, y + 10, z, rk * 2 + 1.2, 2, rk * 2 + 1.2, 0, 0, dim(GOLD, .7));
      }

      // Eight gold ribs sway up the faces like stems.

      const rib = (t, k) => {
        const a = k * Math.PI / 4 + .32 * Math.sin(t * Math.PI * 1.6 + k), rr = R(t) + .6;
        return [x + Math.sin(a) * rr, PH + t * (TOP - PH), z + Math.cos(a) * rr];
      };
      for (let k = 0; k < 8; k++) for (let j = 0; j < 30; j++) beam(rib(j / 30, k), rib((j + 1) / 30, k), .7, dim(GOLD, .55), 'glow');

      // Crown: eight petals open out and curl back round a lit bud, then a gold needle and a beacon.

      const Rt = R(1), petal = (k, t) => {
        const a = (k + .5) * Math.PI / 4, rr = Rt * (1 + .7 * Math.sin(t * Math.PI * .85)) - t * Rt * .2;
        return [x + Math.sin(a) * rr, TOP - 6 + t * 46, z + Math.cos(a) * rr];
      };
      for (let k = 0; k < 8; k++) for (let j = 0; j < 6; j++) {
        for (const o of [-.11, 0, .11]) beam(petal(k + o * 4 / Math.PI, j / 6), petal(k + o * 4 / Math.PI, (j + 1) / 6), 2.6, GOLDS);
        for (const o of [-.15, .15]) beam(petal(k + o * 4 / Math.PI, j / 6), petal(k + o * 4 / Math.PI, (j + 1) / 6), .8, dim(GOLD, .55), 'glow');
      }
      bld(x, z, Rt * 1.3, Rt * 1.3, 34, { ...BLUE, lit: .6 }, r, { ...solid, y0: TOP, shape: 'cyl', skin: SKINS.curtain, glow: 1 });
      put(GLOWS.sphere, x, TOP + 34, z, Rt * 1.3, 10, Rt * 1.3, 0, 0, dim(AQUA, .5));
      put(GLOWS.ring, x, TOP + 1, z, Rt * 2 + 2, 3, Rt * 2 + 2, 0, 0, dim(GOLD, .9));
      prop('cone', x, TOP + 39 + 18, z, 3.4, 36, 3.4, GOLDS);
      glow(x, TOP + 52, z, .9, 24, .9, dim(GOLD, .6));
      beacon(x, TOP + 76, z, r);

      // Street front: a Guimard-style canopy of green iron and amber lamps over the doors, the name in gold.

      const fz = z + pd / 2;
      glow(x, 4, fz + .15, 14, 7, .1, dim(WARM, .5));
      put(GLOWS.sphere, x, 7.5, fz + .15, 14, 7, .1, 0, 0, dim(WARM, .5));
      for (const s of [-1, 1]) {
        beam([x + s * 8, 0, fz + 4], [x + s * 7.5, 6.5, fz + 4.4], .35, [.06, .14, .1]);
        beam([x + s * 7.5, 6.5, fz + 4.4], [x + s * 6.2, 8.4, fz + 5.2], .3, [.06, .14, .1]);
        put(GLOWS.sphere, x + s * 6.2, 8.4, fz + 5.2, .9, 1.4, .9, 0, 0, dim(CANDLE, .8));
      }
      prop('box', x, 6, fz + 3, 15, .3, 5, [.06, .14, .1]);
      glow(x, 5.75, fz + 3, 14, .15, 4.6, dim(AQUA, .3));
      textSign('WATTS-WATSON', x, 16, fz + .3, 30, 4.6, 0, dim(GOLD, .9));
      textSign('WATTS-WATSON', x, TOP - 18, z + R(.94) + 1.5, 22, 4, 0, dim(GOLD, .9));
      pool(x, fz + 8, 30, dim(GOLD, .08));
      return { face: [0, 1] };
    } },
  };
}
