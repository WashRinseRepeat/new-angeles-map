// Rutherford lot kits: the newsfeed New Angeles (SotB 160–162, WoA 3612–3676). Setback starscrapers with lit
// cornices and broadcast crowns, twin towers on sky bridges, needle towers with a sky lounge, screen-wrapped
// media blocks, and plaza decks over the undercity. Towers carry a belt of hopper pads a few storeys above
// plaza level (SotB 162). Signature: kit(x, z, s, st, b, r) in the lot frame. Kits read H.frame() for the lot
// rectangle and its street front, and fall back to an s × s square facing +z.

export function kits(H) {
  const { bld, prop, glow, put, beacon, holo, sign, neon, roof, textSign, grey, lerp, SKINS, GLOWS, PROPS, beam } = H;

  // Palette. Lights bloom above 1; structure stays dark glass or pale deco stone.

  const MAG = [1.8, .15, 1.2], CYAN = [.18, 1.4, 1.8], AQUA = [.2, 1.6, 1.3], VIO = [1.2, .2, 1.6];
  const GOLD = [1.7, 1.15, .35], WHITE = [1.5, 1.6, 1.75], AMBER = [1.5, .75, .2];
  const BANDS = [CYAN, MAG, GOLD, WHITE, AQUA, VIO];
  const GLASS = [.05, .07, .1], STEEL = [.1, .11, .13], STONE = [.17, .165, .155], NAVY = [.04, .05, .09];
  const WARM = [1, .8, .52], ICE = [.62, .9, 1];
  const DECK = [.24, .25, .27], PLANT = [.03, .09, .05];
  const WORDS = ['NBN', 'LIVE', 'BREAKING', 'SENSIES', 'THREEDEE', 'NEWS 24', 'HOLOPARK', 'STARS', 'THE WORLD IS WATCHING', 'PREMIERE'];

  const pick = (r, a) => a[Math.floor(r() * a.length)];
  const dim = (rgb, k) => rgb.map(c => c * k);

  // Lot frame with a street front. u runs along the front, v from the front face (0) to the back (S).
  // at(u, v) gives a local point, box(len, dep) a local w × d.

  const lot = (x, z, s, cap = 64, w = s, d = s) => {
    const F = H.frame(), W = F ? Math.min(F.w - 2, cap) : w, D = F ? Math.min(F.d - 2, cap) : d, fr = F?.front ?? { x: 0, z: 1 };
    const nx = Math.abs(fr.x) > Math.abs(fr.z) ? Math.sign(fr.x) : 0, nz = nx ? 0 : Math.sign(fr.z) || 1;
    return {
      W, D, nx, nz, L: nx ? D : W, S: nx ? W : D, ry: Math.atan2(nx, nz), face: nx > 0 ? 0 : nx < 0 ? 1 : nz > 0 ? 2 : 3,
      at: (u, v) => nx ? [x + nx * (W / 2 - v), z + u] : [x + u, z + nz * (D / 2 - v)],
      box: (len, dep) => nx ? [dep, len] : [len, dep],
    };
  };

  // A light band round a box, just under y. It stands 0.2 m proud of every face.

  // On a round or octagonal shaft it is a ring; the octagon's ring grows to reach past its corners.

  const band = (x, y, z, w, d, rgb, t = .45, shape) => {
    const k = shape === 'oct' ? 1.1 : 1;
    if (shape === 'cyl' || shape === 'oct') put(GLOWS.ring, x, y, z, (Math.max(w, d) + .5) * k, t / .07, (Math.max(w, d) + .5) * k, 0, 0, dim(rgb, .8));
    else glow(x, y, z, w + .4, t, d + .4, rgb);
  };

  // Hopper belt: a cantilevered pad deck round a shaft, with lit pads, parked hoppers and a lit edge.

  const hopperBelt = (x, y, z, w, d, maxW, maxD, r, rgb) => {
    const bw = Math.min(w + 8, maxW), bd = Math.min(d + 8, maxD);
    if (bw < w + 3 && bd < d + 3) return;
    prop('box', x, y, z, bw, .7, bd, grey(r, .09));
    glow(x, y - .1, z, bw + .3, .2, bd + .3, rgb);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      if (r() < .35) continue;
      const px = x + sx * (bw / 2 - 2.6), pz = z + sz * (bd / 2 - 2.6);
      prop('cyl', px, y + .45, pz, 4.2, .3, 4.2, grey(r, .06));
      put(GLOWS.ring, px, y + .72, pz, 3.8, 1, 3.8, 0, 0, dim(rgb, 1.1));
      if (r() < .6) {
        prop('box', px, y + 1.25, pz, 1.8, .9, 3.6, grey(r, .2), r() * 3);
        glow(px, y + 1.25, pz, .5, .3, .5, AMBER);
      }
    }
  };

  // Crowns for the tall kits, on a top of w × d at height y. Each returns its top height.

  const CROWNS = {

    // Deco ziggurat: three stepped blocks, each with a lit band, then a needle spire.

    zig(x, y, z, w, d, st, r, rgb, base) {
      let k = .78;
      for (let i = 0; i < 3; i++, k *= .72) {
        const h = 4 + 2 * (2 - i);
        bld(x, z, w * k, d * k, h, st, r, { y0: y, roof: false, skin: SKINS.fins, base, glow: .5, lit: .7 });
        band(x, y + h - .7, z, w * k, d * k, rgb, .35);
        y += h;
      }
      const sh = 18 + r() * 30;
      prop('cone', x, y + sh / 2, z, Math.min(w, d) * .14 + 1, sh, Math.min(w, d) * .14 + 1, grey(r, .3));
      beacon(x, y + sh + .5, z, r);
      return y + sh;
    },

    // Broadcast mast: a lattice with dish platforms and lit rings.

    mast(x, y, z, w, d, st, r, rgb) {
      const mh = 30 + r() * 40, mw = Math.min(6, Math.min(w, d) * .3);
      prop('box', x, y + 1.5, z, w * .6, 3, d * .6, grey(r, .08));
      put(PROPS.lattice, x, y + 3 + mh / 2, z, mw, mh, mw);
      for (let k = 1; k <= 3; k++) put(GLOWS.ring, x, y + 3 + mh * k * .24, z, mw * (1.9 - k * .35), 1, mw * (1.9 - k * .35), 0, 0, rgb);
      for (let k = 2 + Math.floor(r() * 3); k > 0; k--) {
        const a = r() * 6.3, s = 2.2 + r() * 2;
        prop('dish', x + Math.cos(a) * mw * .7, y + 6 + r() * mh * .5, z + Math.sin(a) * mw * .7, s, s, s, grey(r, .3), a, -.4 - r() * .5);
      }
      beacon(x, y + 3 + mh + .5, z, r);
      return y + 3 + mh;
    },

    // Screen crown: four live screens round a lit cap.

    screens(x, y, z, w, d, st, r, rgb, base) {
      bld(x, z, w * .9, d * .9, 9, st, r, { y0: y, roof: false, skin: SKINS.curtain, base, lit: .9, glow: 1 });
      for (let f = 0; f < 4; f++) holo(x, z, w * .9, d * .9, y + 6, r, f, 24);
      band(x, y + 9.4, z, w * .9, d * .9, rgb, .4);
      prop('cyl', x, y + 15, z, .6, 12, .6, grey(r, .25));
      beacon(x, y + 21.5, z, r);
      return y + 21;
    },

    // Glass lantern: a bright glass box under a pyramid, ringed in light.

    lantern(x, y, z, w, d, st, r, rgb, base) {
      const k = .72, h = 10 + r() * 6;
      bld(x, z, w * k, d * k, h, { ...st, win: WHITE.map(c => c * .6) }, r, { y0: y, roof: false, skin: SKINS.curtain, base, lit: 1, glow: 1.2 });
      bld(x, z, w * k, d * k, Math.min(w, d) * .5, st, r, { y0: y + h, shape: 'pyr', roof: false, base, lit: .3 });
      band(x, y + h - .4, z, w * k, d * k, rgb, .5);
      const top = y + h + Math.min(w, d) * .5;
      prop('cone', x, top + 6, z, .9, 12, .9, grey(r, .3));
      beacon(x, top + 12.5, z, r);
      return top + 12;
    },

    // Ring halo: stacked rings narrowing over a needle.

    halo(x, y, z, w, d, st, r, rgb) {
      const m = Math.min(w, d);
      for (let k = 0; k < 3; k++) put(GLOWS.ring, x, y + 4 + k * 6, z, m * (1.25 - k * .3), 8, m * (1.25 - k * .3), 0, 0, dim(rgb, 1.2 - k * .2));
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + .785;
        beam([x + Math.cos(a) * m * .42, y, z + Math.sin(a) * m * .42], [x + Math.cos(a) * m * .1, y + 20, z + Math.sin(a) * m * .1], .5, grey(r, .2));
      }
      const sh = 20 + r() * 25;
      prop('cone', x, y + 20 + sh / 2, z, 1.4, sh, 1.4, grey(r, .3));
      beacon(x, y + 20 + sh + .5, z, r);
      return y + 20 + sh;
    },

    // Bullet dome: a polished nose cone over a lit drum, like the District Court.

    bullet(x, y, z, w, d, st, r, rgb, base) {
      const m = Math.min(w, d);
      bld(x, z, m * .9, m * .9, 5, st, r, { y0: y, shape: 'cyl', roof: false, base, skin: SKINS.bands, lit: .9, glow: 1 });
      put(GLOWS.ring, x, y + 5.3, z, m * .95, 2, m * .95, 0, 0, rgb);
      prop('cone', x, y + 5 + m * .45, z, m * .92, m * .9, m * .92, [.32, .34, .38]);
      beacon(x, y + 5 + m * .9 + .5, z, r);
      return y + 5 + m * .9;
    },
  };

  // Corporate mass: a broad, quiet body in the lot frame L, from y0 to Ht, in one of six forms. Most are dark
  // with few lit windows and no light bands. A hot one is a signature: a lit curtain skin, a band at the top and
  // a bright crown. It returns the top as [x, z, w, d, y].

  const FORMS = ['stepped', 'split', 'cantilever', 'chamfer', 'twin', 'taper'];
  const mass = (L, y0, Ht, st, r, { base, lit = st.lit, hot = false, rgb = pick(r, BANDS), form = pick(r, FORMS) }) => {
    const skin = hot ? pick(r, [SKINS.curtain, SKINS.fins, SKINS.bands]) : pick(r, [SKINS.grid, SKINS.grid, SKINS.sparse, SKINS.fins]);
    const o = { roof: false, skin, base, lit, glow: hot ? .35 : 0 }, H0 = Ht - y0;
    const B = (u, v, len, dep, h, y, more) => {
      const [bx, bz] = L.at(u, v), [bw, bd] = L.box(len, dep);
      bld(bx, bz, bw, bd, h, st, r, { ...o, y0: y, ...more });
      return [bx, bz, bw, bd, y + h];
    };
    let top;
    if (form === 'stepped') {

      // Setbacks from the street front only, so the mass leans back.

      let dep = L.S, y = y0;
      for (const k of [.5, .3, .2]) { top = B(0, L.S - dep / 2, L.L, dep, H0 * k, y); y += H0 * k; dep *= .64; }
    } else if (form === 'split') {
      const gap = L.L * .12, hw = (L.L - gap) / 2;
      for (const sg of [-1, 1]) B(sg * (gap + hw) / 2, L.S / 2, hw, L.S, H0 * .9, y0);
      top = B(0, L.S / 2, L.L, L.S * .6, H0 * .1, y0 + H0 * .9, { skin: SKINS.bands });
      if (hot) { const [gx, gz] = L.at(0, -.1), [gw, gd] = L.box(gap * .6, .3); glow(gx, y0 + H0 * .5, gz, gw, H0 * .7, gd, dim(rgb, .7)); }
    } else if (form === 'cantilever') {

      // A narrow stem at the back and a full-width block that overhangs the street, lit underneath.

      const h0 = H0 * .55;
      B(0, L.S * .62, L.L * .6, L.S * .76, h0, y0);
      top = B(0, L.S / 2, L.L, L.S, H0 - h0, y0 + h0);
      const [sx, sz] = L.at(0, L.S * .12), [sw, sd] = L.box(L.L * .9, L.S * .2);
      glow(sx, y0 + h0 - .2, sz, sw, .2, sd, hot ? rgb : dim(WARM, .5));
    } else if (form === 'chamfer') {
      const m = Math.min(L.L, L.S), [cx, cz] = L.at(0, L.S / 2);
      bld(cx, cz, m, m, H0 * .78, st, r, { ...o, y0, shape: 'oct' });
      bld(cx, cz, m * .8, m * .8, H0 * .14, st, r, { ...o, y0: y0 + H0 * .78, shape: 'oct' });
      bld(cx, cz, m * .6, m * .6, H0 * .08, st, r, { ...o, y0: y0 + H0 * .92, shape: 'oct' });
      top = [cx, cz, m * .6, m * .6, Ht];
    } else if (form === 'twin' && L.L > L.S * 1.3) {
      const hb = H0 * .22, tw = Math.min(L.L * .4, L.S * .9);
      B(0, L.S / 2, L.L, L.S, hb, y0);
      for (const sg of [-1, 1]) {
        const h = (H0 - hb) * (sg < 0 ? 1 : .8);
        B(sg * L.L * .27, L.S / 2, tw, tw, h * .7, y0 + hb);
        const t = B(sg * L.L * .27, L.S / 2, tw * .78, tw * .78, h * .3, y0 + hb + h * .7);
        if (sg < 0) top = t;
      }
    } else {

      // Taper: a straight body, then four shrinking steps.

      const hb = H0 * .7;
      top = B(0, L.S / 2, L.L, L.S, hb, y0);
      for (let i = 1, y = y0 + hb; i <= 4; i++, y += H0 * .075) top = B(0, L.S / 2, L.L * .86 ** i, L.S * .86 ** i, H0 * .075, y);
    }
    return top;
  };

  // Top dress for a mass: a hot top gets a light band and a bright crown, a quiet one a plant room and its roof.

  const cap = (top, st, r, base, hot, rgb) => {
    const [x, z, w, d, y] = top;
    if (hot) {
      band(x, y - .8, z, w, d, rgb, .5);
      return CROWNS[pick(r, ['zig', 'lantern', 'bullet', 'mast', 'halo'])](x, y, z, w, d, st, r, rgb, base);
    }
    bld(x, z, w * .55, d * .55, 5, st, r, { y0: y, lit: 0, base, skin: SKINS.sparse });
    return y + 5;
  };

  // Screen-wrapped podium front: a lit lobby band, a broad screen and signs, and holo kiosks on the pavement.

  const kiosks = (L, y, r) => {
    for (let k = Math.floor(r() * 3); k > 0; k--) {
      const [kx, kz] = L.at((r() - .5) * L.L * .8, -3);
      prop('cyl', kx, y + 1.3, kz, .7, 2.6, .7, grey(r, .1));
      put(GLOWS.sphere, kx, y + 3, kz, .9, .9, .9, 0, 0, pick(r, BANDS));
    }
  };
  const podiumFront = (x, z, L, ph, st, r, rgb) => {
    const [fx, fz] = L.at(0, -.35), [bw, bd] = L.box(L.L * .9, .3);
    glow(fx, 3.2, fz, bw, .3, bd, dim(rgb, .7));
    if (ph > 9 && r() < .7) holo(x, z, L.W, L.D, ph * .68, r, L.face, Math.min(22, L.L * .6, ph * .9));
    else sign(x, z, L.W, L.D, ph, st, r, pick(r, BANDS), { face: L.face, blade: false, sw: L.L * .5, sh: 1.6, y: 5.2, along: (r() - .5) * L.L * .2 });
    kiosks(L, 0, r);
  };

  // Hopper dock: one pad cantilevered from the street face of a slim tower at y, with a lit door behind it.
  // The deck reaches 20% into the tower, so it stays seated on a narrower shaft.

  const hopperDock = (x, y, z, W, D, r, rgb) => {
    const fr = H.frame()?.front ?? { x: 0, z: 1 }, nx = Math.abs(fr.x) > Math.abs(fr.z) ? Math.sign(fr.x) : 0, nz = nx ? 0 : Math.sign(fr.z) || 1;
    const half = (nx ? W : D) / 2, span = nx ? D : W, out = 6, inn = half * .8 - .5, len = out + half - inn;
    const along = (r() - .5) * Math.max(0, span - 8), c = half + out - len / 2, wid = Math.min(7, span * .8);
    const at = o => [x + nx * o - nz * along, z + nz * o + nx * along];
    const [cx, cz] = at(c), [px, pz] = at(half + out / 2 + .3), [dx, dz] = at(half + .25);
    prop('box', cx, y, cz, nx ? len : wid, .7, nx ? wid : len, grey(r, .09));
    glow(cx, y - .1, cz, (nx ? len : wid) + .3, .2, (nx ? wid : len) + .3, rgb);
    prop('cyl', px, y + .45, pz, 4.4, .3, 4.4, grey(r, .06));
    put(GLOWS.ring, px, y + .72, pz, 4, 1, 4, 0, 0, dim(rgb, 1.1));
    glow(dx, y + 1.8, dz, nx ? .3 : 3, 2.8, nx ? 3 : .3, dim(WHITE, .6));
    if (r() < .55) { prop('box', px, y + 1.25, pz, 1.8, .9, 3.6, grey(r, .2), r() * 3); glow(px, y + 1.25, pz, .5, .3, .5, AMBER); }
  };

  // Rutherford dresses the engine's tall towers too, most of them on lots too small for a kit. Two in five get a
  // hopper belt a few storeys above plaza level (SotB 162) if wide, or a hopper dock over the street if slim, and
  // some a lit lobby band and a screen. Most trims stay dim, so the signature towers read. It draws from its own
  // seed, so the city's layout stays the same.

  if (H.RUT) H.RUT.tallTrim = (x, z, W, D, Ht) => {
    const q = H.rng(H.hash(Math.round(x * 3) + 17, Math.round(z * 3) + 29));
    if (Ht < 42 || Math.min(W, D) < 6 || q() > .4) return;
    const rgb = dim(pick(q, BANDS), q() < .3 ? 1 : .4), y = 17 + q() * 6;
    if (Math.min(W, D) >= 18 && q() < .7) hopperBelt(x, y, z, W * .8, D * .8, W + 1.6, D + 1.6, q, rgb);
    else hopperDock(x, y, z, W, D, q, rgb);
    if (q() < .35) glow(x, 3.4, z, W + .5, .3, D + .5, dim(rgb, .6));
    if (q() < .15) holo(x, z, W, D, 8 + q() * 4, q, undefined, Math.min(14, Math.max(W, D) * .6));
  };

  // Rutherford's neon dial sets the signs and screens on the engine's towers. It sits below the style's own .8,
  // so plain glass and stone carry most of the skyline.

  if (H.RUT) H.RUT.neon = .45;

  // Block kits share the lot frame and the corporate mass.

  H.rutParts = { lot, mass, cap, podiumFront, hopperBelt, band, kiosks };

  return {

    // Setback starscraper: 1920s New York massing in Rutherford glass or pale deco stone. A screen-wrapped
    // podium, a hopper belt, three to five setbacks with a lit cornice at each, a bright sky-lobby band, deco
    // corner piers, and one of four crowns.

    rut_deco(x, z, s, st, b, r) {
      const L = lot(x, z, s), { W, D } = L;
      const Ht = st.h1 * (1.5 + .9 * r()) * b, stone = r() < .45, base = stone ? STONE : pick(r, [GLASS, NAVY, STEEL]);
      const sx = stone || r() < .3 ? { ...st, win: WARM } : st, rgb = stone ? pick(r, [GOLD, WHITE, AMBER]) : pick(r, BANDS);
      const oct = r() < .3 ? 'oct' : 'box', hot = r() < .25, lc = hot ? rgb : dim(rgb, .3);
      const ph = 9 + r() * 6;
      bld(x, z, W, D, ph, sx, r, { roof: false, skin: SKINS.bands, lit: .85, base: dim(base, .8) });
      podiumFront(x, z, L, ph, st, r, rgb);
      let y = ph, w = W * .84, d = D * .84;
      hopperBelt(x, ph + 7 + r() * 4, z, w, d, W + 1.6, D + 1.6, r, lc);
      const n = 3 + Math.floor(r() * 3), sum = n * (n + 1) / 2 + n * .5, lobby = 1 + Math.floor(r() * (n - 1));
      for (let i = 0; i < n; i++) {
        if (i === lobby) {
          bld(x, z, w * .9, d * .9, 5, sx, r, { y0: y, roof: false, shape: oct, skin: SKINS.curtain, base, lit: hot ? 1 : .6, glow: hot ? 1.2 : .1 });
          y += 5;
        }
        const h = (Ht - ph - 5) * (n - i + .5) / sum;
        bld(x, z, w, d, h, sx, r, { y0: y, roof: false, shape: oct, skin: i ? SKINS.grid : SKINS.fins, base, glow: hot ? .3 + .4 * r() : .04 });
        if (hot || i === n - 1) band(x, y + h - .8, z, w, d, lc, .45, oct);
        if (i === 0 && oct === 'box') for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const px = x + cx * (w / 2 - .7), pz = z + cz * (d / 2 - .7), top = y + h + 4;
          prop('box', px, top / 2, pz, 2, top, 2, dim(base, 1.1));
          if (hot) glow(px, top + .5, pz, .7, .6, .7, rgb);
        }
        y += h;
        if (i < n - 1) { w *= .8; d *= .8; }
      }
      if (!hot && r() < .7) return cap([x, z, w, d, y], sx, r, base, false);
      const crown = pick(r, !hot ? ['zig', 'mast'] : stone ? ['zig', 'zig', 'lantern', 'mast'] : ['zig', 'mast', 'screens', 'lantern', 'mast']);
      CROWNS[crown](x, y, z, w, d, sx, r, lc, base);
    },

    // Twin starscrapers on a shared podium, joined by one to three lit sky bridges. Round, octagonal or square
    // shafts step in at lit rings. Both carry the same crown: needles with halos, masts, or bullet domes.

    rut_twins(x, z, s, st, b, r) {
      const L = lot(x, z, s), { W, D } = L, alongX = W >= D, A = alongX ? W : D, C = alongX ? D : W;
      const shape = pick(r, ['cyl', 'oct', 'box', 'oct']), tw = Math.min(A * .38, C * .9), Ht = st.h1 * (1.3 + .8 * r()) * b;
      const base = pick(r, [GLASS, STEEL, NAVY]), hot = r() < .25, rgb = hot ? pick(r, BANDS) : dim(pick(r, BANDS), .3), sx = r() < .3 ? { ...st, win: ICE } : st;
      const ph = 7 + r() * 5;
      bld(x, z, W, D, ph, st, r, { roof: false, skin: SKINS.bands, lit: .85, base: dim(base, .8) });
      podiumFront(x, z, L, ph, st, r, rgb);
      const off = A * .27, ctr = sg => alongX ? [x + sg * off, z] : [x, z + sg * off];
      const n = 3 + Math.floor(r() * 2), crown = pick(r, hot ? ['halo', 'halo', 'mast', 'bullet', 'zig'] : ['bullet', 'plain', 'plain']);
      for (const sg of [-1, 1]) {
        const [cx, cz] = ctr(sg), h0 = (Ht - ph) * (sg < 0 ? 1 : .94 + .06 * r());
        let y = ph, k = 1;
        for (let i = 0; i < n; i++) {
          const h = h0 / n;
          bld(cx, cz, tw * k, tw * k, h, sx, r, { y0: y, roof: false, shape, skin: !hot ? SKINS.grid : i % 2 ? SKINS.curtain : SKINS.bands, base, glow: hot ? .5 : .04 });
          if (hot || i === n - 1) band(cx, y + h - .6, cz, tw * k, tw * k, rgb, .4, shape);
          y += h; k *= .88;
        }
        hopperBelt(cx, ph + (sg < 0 ? 6 : 8.5), cz, tw, tw, tw + 6, tw + 6, r, rgb);
        if (crown === 'plain') cap([cx, cz, tw * k / .88, tw * k / .88, y], sx, r, base, false);
        else CROWNS[crown](cx, y, cz, tw * k / .88, tw * k / .88, sx, r, rgb, base);
      }

      // Sky bridges between the inner faces. The lowest is a two-storey skywalk.

      const nb = 1 + Math.floor(r() * 3), segH = (Ht - ph) * .94 / n;
      for (let i = 0; i < nb; i++) {
        const by = ph + (Ht - ph) * (.35 + .18 * i + .05 * r()), bh = i ? 3 : 7, bw = Math.min(tw * .45, 10);
        const k = .88 ** Math.min(n - 1, Math.floor((by + bh - ph) / segH)), gap = off * 2 - tw * k;
        if (gap < 2) continue;
        const [ww, dd] = alongX ? [gap + 2, bw] : [bw, gap + 2];
        bld(x, z, ww, dd, bh, sx, r, { y0: by, roof: false, skin: SKINS.curtain, base, lit: 1, glow: 1, kibble: false });
        glow(x, by - .25, z, alongX ? gap + 1.6 : bw * .6, .25, alongX ? bw * .6 : gap + 1.6, rgb);
      }
    },

    // Needle starscraper: a round or octagonal shaft tapering in eight to twelve steps, lit strips climbing
    // each step, a cantilevered sky lounge (Stellar, Orion North), and a halo, bullet or lantern crown.

    rut_needle(x, z, s, st, b, r) {
      const L = lot(x, z, s), m = Math.min(L.W, L.D) * (.72 + .18 * r()), Ht = st.h1 * (1.8 + 1.1 * r()) * b;
      const shape = r() < .55 ? 'cyl' : 'oct', base = pick(r, [GLASS, NAVY, STEEL, GLASS]), hot = r() < .3, rgb = hot ? pick(r, BANDS) : dim(pick(r, BANDS), .3);
      const sx = r() < .25 ? { ...st, win: WARM } : st;
      const ph = 6 + r() * 4, taper = .45 + .2 * r(), twist = shape === 'oct' ? (r() - .5) * .12 : 0;
      bld(x, z, L.W, L.D, ph, st, r, { roof: false, skin: SKINS.bands, lit: .85, base: dim(base, .8) });
      podiumFront(x, z, L, ph, st, r, rgb);
      hopperBelt(x, ph + 7, z, m, m, L.W + 1.6, L.D + 1.6, r, rgb);
      const n = 8 + Math.floor(r() * 5), h = (Ht - ph) / n, strips = hot ? 2 + 2 * Math.floor(r() * 2) : 0, sc = dim(rgb, .7);
      let y = ph, rad = m;
      for (let i = 0; i < n; i++) {
        rad = m * (1 - taper * i / (n - 1));
        bld(x, z, rad, rad, h, sx, r, { y0: y, roof: false, shape, skin: hot ? SKINS.curtain : SKINS.grid, base, glow: hot ? .25 : .04, ry: i * twist });
        for (let k = 0; k < strips; k++) {
          const a = k * Math.PI * 2 / strips + i * twist, o = rad / 2 + .15;
          glow(x + Math.sin(a) * o, y + h / 2, z + Math.cos(a) * o, .5, h * .86, .5, sc, a);
        }
        y += h;
      }

      // Sky lounge: a lit drum cantilevered to the street side, ringed and underlit.

      const ly = ph + (Ht - ph) * (.5 + .2 * r()), li = Math.floor((ly - ph) / h), lr = m * (1 - taper * li / (n - 1));
      const [lx, lz] = L.at(0, L.S / 2 - lr * .45);
      bld(lx, lz, lr * 1.15, lr * 1.15, 7, { ...st, win: WARM }, r, { y0: ly, shape: 'cyl', roof: false, skin: SKINS.curtain, base, lit: 1, glow: 1 });
      put(GLOWS.ring, lx, ly + 7.2, lz, lr * 1.2, 2, lr * 1.2, 0, 0, rgb);
      glow(lx, ly - .2, lz, lr * .7, .2, lr * .7, dim(rgb, .6));
      if (hot) CROWNS[pick(r, ['halo', 'halo', 'bullet', 'lantern', 'mast'])](x, y, z, rad, rad, sx, r, rgb, base);
      else if (r() < .5) CROWNS.bullet(x, y, z, rad, rad, sx, r, rgb, base);
      else cap([x, z, rad, rad, y], sx, r, base, false);
    },

    // Corporate block: a chunky, quiet mass that fills its lot, in dark stone or steel with few lit windows. One in
    // six is a signature with a lit skin and a bright crown.

    rut_corp(x, z, s, st, b, r) {
      const L = lot(x, z, s), hot = r() < .17, base = pick(r, [STONE, STEEL, NAVY, dim(STONE, .6)]);
      const sx = { ...st, win: r() < .5 ? WARM : ICE }, Ht = st.h1 * (1.1 + .8 * r()) * b * (hot ? 1.25 : 1), rgb = pick(r, BANDS);
      const top = mass(L, 0, Ht, sx, r, { base, lit: hot ? st.lit : st.lit * .55, hot, rgb });
      cap(top, sx, r, base, hot, rgb);
      const [lx, lz] = L.at(0, -.3), [lw, ld] = L.box(L.L * .5, .3);
      glow(lx, 3, lz, lw, .3, ld, dim(WARM, .5));
    },

    // Media block: a mid-rise wrapped in screens (Times Square, Shibuya). Stacked billboards and a wrap of
    // tickers on the street face, a vertical blade sign, a lit glass lobby under a canopy, billboard frames on
    // the roof, and holo kiosks on the pavement.

    rut_media(x, z, s, st, b, r) {
      const L = lot(x, z, s, 56), { W, D } = L, h = lerp(st.h0 * 1.8, st.h1 * .8, r()) * b, rgb = pick(r, BANDS);
      const base = pick(r, [GLASS, NAVY, STEEL]), lobby = 6;

      // Lobby: lit glass set 2 m back under the block, which stands on a front row of columns.

      const [gw, gd] = L.box(L.L - 2, L.S - 3), [gx, gz] = L.at(0, 2 + (L.S - 3) / 2 - .5);
      bld(gx, gz, gw, gd, lobby, { ...st, win: WHITE.map(c => c * .55) }, r, { roof: false, skin: SKINS.curtain, base, lit: 1, kibble: false });
      for (let k = 0, nc = Math.max(3, Math.round(L.L / 9)); k < nc; k++) {
        const [cx, cz] = L.at(-L.L / 2 + .8 + k * (L.L - 1.6) / (nc - 1), .8);
        prop('box', cx, lobby / 2, cz, 1, lobby, 1, grey(r, .08));
      }
      const [cw, cd] = L.box(L.L + 1, 2.2), [ccx, ccz] = L.at(0, -.6);
      prop('box', ccx, lobby - .5, ccz, cw, .35, cd, grey(r, .1));
      glow(ccx, lobby - .85, ccz, cw - .4, .12, cd * .5, dim(rgb, .8));
      bld(x, z, W, D, h - lobby, st, r, { y0: lobby, roof: true, skin: pick(r, [SKINS.bands, SKINS.grid, SKINS.curtain]), base, glow: .4 });

      // Street face: two to four billboards and a broad sign, stacked up the front.

      const rows = 2 + Math.floor(r() * 3);
      for (let i = 0; i < rows; i++) {
        const y = lobby + 4 + (h - lobby - 8) * (i + .5) / rows;
        if (i % 2 === 0) holo(x, z, W, D, y, r, L.face, Math.min(26, L.L * .85));
        else sign(x, z, W, D, h, st, r, pick(r, BANDS), { face: L.face, blade: false, sw: L.L * (.5 + .35 * r()), sh: 3 + r() * 4, y, along: (r() - .5) * L.L * .2 });
      }

      // Tickers: light bands round the block with a headline on the front.

      for (let k = 1 + Math.floor(r() * 2); k > 0; k--) {
        const ty = lobby + 2 + r() * (h - lobby - 6), c = pick(r, BANDS);
        glow(x, ty, z, W + .3, 1.1, D + .3, dim(c, .5));
        const [tx, tz] = L.at(0, -.6);
        textSign(pick(r, WORDS), tx, ty, tz, Math.min(L.L * .7, 22), 1.6, L.ry, dim(c, 1.4));
      }

      // A tall blade sign on one front corner, then signs on the sides.

      const [bx, bz] = L.at((r() < .5 ? -1 : 1) * (L.L / 2 - .5), -1.6), bh = Math.min(h * .55, 24);
      prop('box', bx, lobby + 2 + bh / 2, bz, L.nx ? 2.6 : .5, bh, L.nx ? .5 : 2.6, grey(r, .05));
      glow(bx, lobby + 2 + bh / 2, bz, L.nx ? 2.2 : .7, bh - .8, L.nx ? .7 : 2.2, pick(r, BANDS));
      neon(x, z, W, D, h, st, r);

      // LED edges up both front corners, and a screen on one side face.

      const edge = pick(r, BANDS);
      for (const e of [-1, 1]) { const [ex, ez] = L.at(e * (L.L / 2 + .1), -.1); glow(ex, lobby + (h - lobby) / 2, ez, .45, h - lobby - 1, .45, dim(edge, .8)); }
      const side = L.nx ? 2 + Math.floor(r() * 2) : Math.floor(r() * 2);
      if (r() < .7) holo(x, z, W, D, lobby + 6 + r() * (h - lobby - 14), r, side, Math.min(20, L.S * .7));

      // Roof billboards: one or two framed boards facing the street.

      const nb = 1 + Math.floor(r() * 2);
      for (let k = 0; k < nb; k++) {
        const bw = Math.min(L.L * .45, 14), u = nb === 1 ? 0 : (k ? 1 : -1) * L.L * .24, [rx, rz] = L.at(u, L.S * .35);
        const [fw, fd] = L.box(bw, .6);
        for (const e of [-1, 1]) { const [px, pz] = L.at(u + e * bw * .42, L.S * .35 + .5); prop('box', px, h + 3, pz, .5, 6, .5, grey(r, .1)); }
        prop('box', rx, h + 5 + bw * .2, rz, fw, bw * .4, fd, grey(r, .06));
        sign(rx, rz, fw, fd, h, st, r, pick(r, BANDS), { face: L.face, blade: false, sw: bw * .92, sh: bw * .36, y: h + 5 + bw * .2, along: 0 });
      }
      kiosks(L, 0, r);
    },

    // Plaza deck: the raised plaza level over the undercity. A grimy base with amber windows and a Metro
    // mouth, a pale deck with a lit edge, a slidewalk ramp or a grand stair from the street, a glass pavilion,
    // holo kiosks and planters, and an office slab with a hopper belt behind.

    rut_plaza(x, z, s, st, b, r) {
      const L = lot(x, z, s, 60), py = 5 + r() * 3, sd = Math.min(py * 1.6, L.S * .3), rgb = pick(r, BANDS);
      const under = { ...st, grime: .7, win: [1, .62, .26] }, dep = L.S - sd;

      // Undercity base and deck behind the stair strip.

      const [uw, ud] = L.box(L.L, dep), [ux, uz] = L.at(0, sd + dep / 2);
      bld(ux, uz, uw, ud, py - .1, under, r, { roof: false, skin: SKINS.sparse, lit: .5, base: [.08, .075, .07] });
      prop('box', ux, py + .25, uz, uw + 1, .8, ud + 1, DECK);
      glow(ux, py + .25, uz, uw + 1.3, .2, ud + 1.3, rgb);

      // Metro mouth in the base front.

      const [mx, mz] = L.at((r() - .5) * L.L * .4, sd - .3), [mw, md] = L.box(6, .4);
      glow(mx, 2.6, mz, mw, .3, md, AMBER);
      const [tx, tz] = L.at(L.nx ? mz - z : mx - x, sd - .65);
      textSign('METRO', tx, 3.5, tz, 4, 1, L.ry, AMBER);

      // Street access: a slidewalk ramp with lit rails, or a grand stair with lit nosings.

      const sw = Math.min(L.L * .5, 18), [sx0, sz0] = L.at(0, 0), [sx1, sz1] = L.at(0, sd);
      if (r() < .5) {
        const len = Math.hypot(sd, py), [rw] = L.box(sw, 1), ang = Math.atan2(py, sd);
        prop('box', (sx0 + sx1) / 2, py / 2 - .1, (sz0 + sz1) / 2, sw, .4, len, DECK, L.ry, ang);
        for (const e of [-1, 1]) {
          const [a0, a1] = L.at(e * (sw / 2 - .4), .1), [b0, b1] = L.at(e * (sw / 2 - .4), sd);
          beam([a0, .4, a1], [b0, py + .4, b1], .25, rgb, 'glow');
        }
      } else {
        const n = Math.max(4, Math.round(py / .9));
        for (let k = 0; k < n; k++) {
          const v0 = sd * k / n, top = py * (k + 1) / n, [cx, cz] = L.at(0, (v0 + sd) / 2), [bw, bd] = L.box(sw - k * .12, sd - v0);
          prop('box', cx, top / 2 - .05, cz, bw, top, bd, DECK);
          if (k % 2) { const [nx2, nz2] = L.at(0, v0 + .15); const [gw, gd] = L.box(sw - k * .12 - .4, .15); glow(nx2, top + .15, nz2, gw, .1, gd, dim(rgb, .6)); }
        }
      }

      // Deck life: a glass pavilion, kiosks, planters with trees.

      const top = py + .65, [pvx, pvz] = L.at((r() - .5) * L.L * .3, sd + 4 + Math.min(10, dep * .2)), pr = Math.min(10, L.L * .25);
      const round = r() < .5, ph = 4 + r() * 3;
      bld(pvx, pvz, pr, pr, ph, { ...st, win: WHITE.map(c => c * .5) }, r, { y0: top, shape: round ? 'cyl' : 'box', roof: false, skin: SKINS.curtain, lit: 1, glow: .8, kibble: false });
      if (round) put(GLOWS.ring, pvx, top + ph + .3, pvz, pr + .6, 2, pr + .6, 0, 0, rgb);
      else glow(pvx, top + ph - .3, pvz, pr + .4, .3, pr + .4, rgb);
      for (let k = 2 + Math.floor(r() * 3); k > 0; k--) {
        const [kx, kz] = L.at((r() - .5) * L.L * .85, sd + 1.5 + r() * dep * .35);
        if (r() < .5) {
          prop('cyl', kx, top + 1.3, kz, .7, 2.6, .7, grey(r, .1));
          put(GLOWS.sphere, kx, top + 3, kz, 1, 1, 1, 0, 0, pick(r, BANDS));
        } else {
          prop('cyl', kx, top + .5, kz, 2.4, 1, 2.4, grey(r, .14));
          prop('cone', kx, top + 3.6, kz, 3.4, 5.5, 3.4, PLANT);
        }
      }

      // Holo sculpture: stacked rings round a bright core, the plaza's centrepiece.

      if (r() < .65) {
        const [hx, hz] = L.at((r() < .5 ? -1 : 1) * L.L * .28, sd + 3 + r() * 4), c = pick(r, BANDS), hh = 5 + r() * 4;
        prop('cyl', hx, top + .3, hz, 3, .6, 3, grey(r, .12));
        put(GLOWS.ring, hx, top + .75, hz, 3.2, 3, 3.2, 0, 0, c);
        put(GLOWS.sphere, hx, top + hh * .6, hz, 1.4, hh * .8, 1.4, 0, 0, dim(c, .9));
        for (let k = 0; k < 3; k++) put(GLOWS.ring, hx, top + 1.6 + k * hh / 3, hz, 4 - k, 4, 4 - k, 0, (k - 1) * .5, dim(c, .8));
      }

      // Office slab at the back, with a hopper belt in taller lots. Some step back in planted terraces instead.

      const oh = lerp(st.h0, st.h1 * .7, r() ** 1.3) * b, od = Math.min(dep * .45, 20), [ow, odd] = L.box(L.L * .92, od), [ox, oz] = L.at(0, L.S - od / 2 - .5);
      const park = r() < .45, skin = pick(r, [SKINS.grid, SKINS.bands, SKINS.curtain]), obase = pick(r, [GLASS, STEEL, NAVY]);
      if (r() < .4) {
        const od2 = Math.min(dep * .7, 30);
        for (let i = 0; i < 3; i++) {
          const di = od2 * (1 - .3 * i), [tw2, td2] = L.box(L.L * (.92 - .08 * i), di), [tx2, tz2] = L.at(0, L.S - di / 2 - .5), ty = top + oh * .5 * i;
          bld(tx2, tz2, tw2, td2, oh * .5, st, r, { y0: ty, roof: i === 2, skin, base: obase, glow: .3 });
          if (i < 2) {
            const dn = od2 * (1 - .3 * (i + 1)), [px, pz] = L.at(0, L.S - .5 - di + (di - dn) / 2), [pw, pd] = L.box(L.L * (.92 - .08 * i) - .6, (di - dn) * .9);
            prop('box', px, ty + oh * .5 + .3, pz, pw, .6, pd, PLANT);
            band(tx2, ty + oh * .5 - .6, tz2, tw2, td2, dim(rgb, .7), .3);
          }
        }
        return;
      }
      bld(ox, oz, ow, odd, oh, st, r, { y0: top, roof: !park, skin, base: obase, glow: .3 });
      band(ox, top + 4.5, oz, ow, odd, dim(rgb, .7), .35);
      if (oh > 30) hopperBelt(ox, top + 8, oz, ow, odd, ow + 3, odd + 3, r, rgb);
      neon(ox, oz, ow, odd, oh, st, r);

      // Roof holopark on some slabs: lawn, a few trees, a lit rim.

      if (park) {
        const ry0 = top + oh;
        prop('box', ox, ry0 + .2, oz, ow * .9, .4, odd * .9, PLANT);
        glow(ox, ry0 + .2, oz, ow * .9 + .3, .15, odd * .9 + .3, dim(AQUA, .6));
        for (let k = 2 + Math.floor(r() * 3); k > 0; k--) prop('cone', ox + (r() - .5) * ow * .7, ry0 + 2.6, oz + (r() - .5) * odd * .7, 2.6, 4.4, 2.6, PLANT);
      }
    },
  };
}

// Names join the rut tiers by density (0 low → 3 high). Generic, industry and nature names stay.

export const tiers = {
  rut: {
    0: ['rut_plaza', 'rut_plaza', 'rut_media'],
    1: ['rut_plaza', 'rut_plaza', 'rut_media', 'rut_media', 'rut_deco', 'rut_corp'],
    2: ['rut_deco', 'rut_deco', 'rut_twins', 'rut_needle', 'rut_media', 'rut_media', 'rut_corp', 'rut_corp', 'rut_corp'],
    3: ['rut_deco', 'rut_deco', 'rut_twins', 'rut_needle', 'rut_media', 'rut_corp', 'rut_corp', 'rut_corp'],
  },
};

// Rutherford block kits: corporate headquarters that take a whole block, so the skyline gets broad masses among
// the slim lot towers. About a third are signatures with a lit skin and a bright crown. The rest stay dark.

export function blocks(H) {
  const { bld, glow, prop, SKINS } = H, pick = (r, a) => a[Math.floor(r() * a.length)];
  const { lot, mass, cap, podiumFront, hopperBelt, band, kiosks } = H.rutParts;
  const dim = (rgb, k) => rgb.map(c => c * k);
  const BANDS = [[.18, 1.4, 1.8], [1.8, .15, 1.2], [1.7, 1.15, .35], [1.5, 1.6, 1.75], [.2, 1.6, 1.3], [1.2, .2, 1.6]];
  const BASES = [[.17, .165, .155], [.1, .11, .13], [.04, .05, .09], [.1, .1, .093]], WARM = [1, .8, .52], ICE = [.62, .9, 1];
  const PLANT = [.03, .09, .05], DECK = [.24, .25, .27];
  const look = (st, r) => {
    const hot = r() < .33, base = pick(r, BASES);
    return { hot, base, rgb: pick(r, BANDS), sx: { ...st, win: r() < .5 ? WARM : ICE }, lit: hot ? st.lit : st.lit * .5 };
  };

  // Sub-frame of L: a strip len × dep centred at (u, v), facing the same street.

  const sub = (L, u, v, len, dep) => ({ ...L, L: len, S: dep, at: (a, b) => L.at(u + a, v - dep / 2 + b) });

  return {

    // Headquarters: a podium over the whole block with a roof garden, one broad tower set toward one end, and
    // sometimes a lower annex at the other.

    rut_hq: { zone: 'rutherford', build(x, z, w, d, st, r) {
      const L = lot(x, z, w, 136, w, d), { hot, base, rgb, sx, lit } = look(st, r), ph = 16 + r() * 12;
      const [px, pz] = L.at(0, L.S / 2), [pw, pd] = L.box(L.L, L.S);
      bld(px, pz, pw, pd, ph, sx, r, { roof: false, skin: SKINS.grid, base: dim(base, .8), lit: .45 });
      prop('box', px, ph + .3, pz, pw - 2, .6, pd - 2, PLANT);
      podiumFront(x, z, L, ph, st, r, hot ? rgb : dim(rgb, .4));
      const end = r() < .5 ? -1 : 1, tl = Math.min(L.L * .48, 64), td = Math.min(L.S * .7, 50);
      const T = sub(L, end * (L.L / 2 - tl / 2 - 4), L.S * .55, tl, td), Ht = (hot ? 230 : 150) + r() * 70;
      cap(mass(T, ph, Ht, sx, r, { base, lit, hot, rgb }), sx, r, base, hot, rgb);
      if (r() < .7) {
        const [hx, hz] = T.at(0, td / 2), [hw, hd] = T.box(tl, td);
        hopperBelt(hx, ph + 10, hz, hw, hd, hw + 8, hd + 8, r, hot ? rgb : dim(rgb, .4));
      }
      if (L.L > tl * 1.8 && r() < .75) {
        const al = Math.min(L.L - tl - 16, 50), A = sub(L, -end * (L.L / 2 - al / 2 - 4), L.S * .6, al, Math.min(L.S * .6, 36));
        cap(mass(A, ph, ph + 40 + r() * 50, sx, r, { base, lit: st.lit * .5, form: pick(r, ['stepped', 'taper', 'cantilever']) }), sx, r, base, false, rgb);
      }
    } },

    // Slab: one broad, thin, tall slab across the block behind a plaza, split or stepped, with low wings.

    rut_slab: { zone: 'rutherford', build(x, z, w, d, st, r) {
      const L = lot(x, z, w, 136, w, d), { hot, base, rgb, sx, lit } = look(st, r);
      const sl = Math.min(L.L * .8, 110), sd = Math.min(Math.max(L.S * .35, 18), 30), v = L.S - sd / 2 - 6;
      const T = sub(L, 0, v, sl, sd), Ht = (hot ? 210 : 140) + r() * 70;
      cap(mass(T, 0, Ht, sx, r, { base, lit, hot, rgb, form: pick(r, ['split', 'stepped', 'taper', 'cantilever']) }), sx, r, base, hot, rgb);
      for (const e of [-1, 1]) {
        const W2 = sub(L, e * (L.L / 2 - 9), v - sd / 2 - 8, 18, 16);
        cap(mass(W2, 0, 14 + r() * 14, sx, r, { base, lit: .4, form: 'taper' }), sx, r, base, false, rgb);
      }

      // Plaza in front: a pale deck, a lit edge and planters.

      const pd = Math.max(4, v - sd / 2 - 2), [qx, qz] = L.at(0, pd / 2 + 1), [qw, qd] = L.box(sl, pd);
      prop('box', qx, .3, qz, qw, .6, qd, DECK);
      glow(qx, .35, qz, qw + .3, .15, qd + .3, dim(hot ? rgb : WARM, .4));
      for (let k = 3 + Math.floor(r() * 4); k > 0; k--) {
        const [kx, kz] = L.at((r() - .5) * sl * .9, 2 + r() * (pd - 2));
        prop('cyl', kx, .9, kz, 2.4, 1, 2.4, [.14, .14, .15]);
        prop('cone', kx, 4, kz, 3.4, 5.5, 3.4, PLANT);
      }
      kiosks(L, 0, r);
    } },

    // Corporate keep: a chunky square mass over most of the block, mid-height, chamfered, tapered or cantilevered,
    // with a lit band at the plaza level.

    rut_keep: { zone: 'rutherford', build(x, z, w, d, st, r) {
      const L = lot(x, z, w, 136, w, d), { hot, base, rgb, sx, lit } = look(st, r);
      const m = Math.min(L.L, L.S) * .8, T = sub(L, 0, L.S / 2, Math.min(L.L * .85, m * 1.3, 96), Math.min(m, 80));
      const Ht = (hot ? 170 : 100) + r() * 60;
      cap(mass(T, 0, Ht, sx, r, { base, lit, hot, rgb, form: pick(r, ['chamfer', 'taper', 'cantilever', 'twin', 'stepped']) }), sx, r, base, hot, rgb);
      const [bx, bz] = T.at(0, T.S / 2), [bw, bd] = T.box(T.L, T.S);
      band(bx, 6, bz, bw, bd, hot ? rgb : dim(WARM, .45), .4);
      kiosks(L, 0, r);
    } },
  };
}
