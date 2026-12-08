// North Antiguo Guayaquil, between Ximena and road C: the Arcología del Mañana and, 570 m east of it, the
// Cementerio General. The cemetery is a pale walled town of tombs, niche walls and family vaults, lit by candles and
// the cooking fires of the people who live in it. The arcology is a rotted boom-era hulk with a broken top.

export const kits = () => ({});

const STONE = [.9, .67, .42], PALE = [1, .75, .46], GREY = [.62, .48, .33], MOSS = [.4, .36, .22], BODY = [.5, .38, .27], DARK = [.02, .02, .022];
const CANDLE = [1.5, .78, .3], FIRE = [1.7, .62, .14], TUNG = [1, .6, .3], SMOG = [.07, .06, .055], RUST = [.2, .085, .04];
const RAW = [.06, .056, .05], SLAB = [.075, .07, .064], SOOT = [.025, .024, .022], STEEL = [.08, .075, .07], WOOD = [.09, .06, .035];
const TARP = [[.05, .09, .2], [.2, .07, .04], [.05, .14, .1], [.2, .16, .05], [.1, .1, .1], [.18, .06, .12]];
const JUNK = [[.1, .06, .04], [.07, .07, .08], [.12, .09, .05], [.05, .06, .05], [.14, .05, .04]];
const FLOWER = [[1.2, .45, .05], [1.1, .8, .1], [.9, .15, .1], [.85, .8, .75]];

const pick = (r, a) => a[Math.floor(r() * a.length)];
const dim = (rgb, f) => rgb.map(c => c * f);
const tone = (rgb, r, k = .18) => { const v = 1 - k + 2 * k * r(); return rgb.map(c => c * v); };

export function landmarks(H) {
  const { GLOWS, SKINS } = H;

  // Builds draw in a front frame: u runs along the street front, v points to the street. F() reads the site's
  // front, and every helper below turns its part into the site frame.

  let Q = { yaw: 0, odd: false, T: [1, 0], N: [0, 1] };
  const F = () => {
    const f = H.frame()?.front ?? { x: 0, z: 1 };
    Q = { yaw: Math.atan2(f.x, f.z), odd: Math.abs(f.x) > .5, T: [f.z, -f.x], N: [f.x, f.z] };
    return [Math.round(f.x), Math.round(f.z)];
  };
  const P = (u, v) => [u * Q.T[0] + v * Q.N[0], u * Q.T[1] + v * Q.N[1]];
  const P3 = ([u, y, v]) => { const [x, z] = P(u, v); return [x, y, z]; };
  const pr = (k, u, y, v, su, sy, sv, rgb, ry = 0, rx = 0) => { const [x, z] = P(u, v); H.prop(k, x, y, z, su, sy, sv, rgb, Q.yaw + ry, rx); };
  const box = (...a) => pr('box', ...a);
  const gl = (u, y, v, su, sy, sv, rgb, ry = 0) => { const [x, z] = P(u, v); H.glow(x, y, z, su, sy, sv, rgb, Q.yaw + ry); };
  const fl = (u, y, v, su, sy, sv, rgb, r, k) => { const [x, z] = P(u, v); H.flickerGlow(x, y, z, Q.odd ? sv : su, sy, Q.odd ? su : sv, rgb, r, k); };
  const bl = (u, v, su, sv, h, st, r, o) => { const [x, z] = P(u, v); H.bld(x, z, Q.odd ? sv : su, Q.odd ? su : sv, h, st, r, o); };
  const sph = (u, y, v, s, rgb) => { const [x, z] = P(u, v); H.put(GLOWS.sphere, x, y, z, s, s, s, 0, 0, rgb); };
  const pool = (u, v, rad, rgb) => H.pool(...P(u, v), rad, rgb);
  const puff = (u, y, v, rad, rgb) => { const [x, z] = P(u, v); H.puff(x, y, z, rad, rgb); };
  const beam = (a, b, t, rgb, kind) => H.beam(P3(a), P3(b), t, rgb, kind);
  const lights = (a, b, sag, n, rgb) => H.stringLights(P3(a), P3(b), sag, n, rgb);
  const sign = (txt, u, y, v, w, h, rgb, ry = 0) => { const [x, z] = P(u, v); H.textSign(txt, x, y, z, w, h, Q.yaw + ry, rgb); };
  const span = (w, d) => Q.odd ? [d, w] : [w, d];

  // Small shared pieces: a fire with its smoke and ground light, a knot of people, laundry, a squatter's tarp.

  const fire = (u, y, v, r, s = 1) => {
    fl(u, y, v, .9 * s, 1.1 * s, .9 * s, dim(FIRE, .7 + .4 * r()), r, .7);
    if (y < 2) pool(u, v, 6 * s, [.13, .055, .012]);
    if (r() < .5) puff(u, y + 3 * s, v, 2 + 2 * s, SMOG);
  };
  const people = (u, v, n, sp, r, y = 0) => {
    for (let k = 0; k < n; k++) pr('cyl', u + (r() - .5) * sp, y + 1.05, v + (r() - .5) * sp * .6, .5, 1.7, .5, [.06 + .1 * r(), .06, .055]);
  };
  const laundry = (a, b, r) => {
    beam(a, b, .05, [.06, .06, .06]);
    for (let k = 1 + Math.floor(r() * 3); k > 0; k--) {
      const t = .15 + r() * .7;
      box(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - .5, a[2] + (b[2] - a[2]) * t, 1.2, .9, .06, pick(r, TARP), Math.atan2(b[2] - a[2], b[0] - a[0]) * -1);
    }
  };
  // A bank of candles: a soft flickering glow that reads from afar, and single flames on top of it.

  const candles = (u, y, v, r) => {
    fl(u, y + .1, v, 1.3, .2, .6, dim(CANDLE, .22 + .12 * r()), r, .5);
    for (let k = 0; k < 6; k++) gl(u + (r() - .5) * 1.1, y + .32, v + (r() - .5) * .4, .07, .16, .07, dim(CANDLE, .9 + .5 * r()));
  };
  const tarp = (u, y, v, su, sv, r, tilt = .12) => box(u, y, v, su, .08, sv, pick(r, TARP), 0, (r() - .5) * 2 * tilt);

  // ---------- Cementerio General ----------
  // A walled town of the dead about 200 × 150 m. Niche walls four tiers high ring it, with candles in some niches.
  // Two avenues cross at a domed chapel. Rows of family vaults, steles and angels stand on long pale plinths, and
  // tall niche blocks fill the back. Squatters live among the tombs under tarps, with fires, laundry and shacks
  // on the vault roofs. A pale gate on the street carries the name, with candle and flower sellers outside.

  function cemetery(x, z, w0, d0, st0, r) {
    const face = F(), [L, S] = span(196, 146), hl = L / 2, hs = S / 2;
    const st = { ...st0, base: STONE, win: CANDLE, lit: .07, grime: .55 };

    // Ground: worn pale paving, the two avenues a shade lighter, the cross avenue one layer higher.

    box(0, .1, 0, L, .2, S, [.34, .26, .18]);
    const AV = 10;
    box(0, .32, 0, AV, .2, S - 6, [.48, .37, .25]);
    box(0, .45, 0, L - 6, .2, AV, [.48, .37, .25]);

    // Niche walls: tiers of burial niches behind pale marble plates. A few plates are gone, and candles or
    // flowers stand at some. faces lists the sides that carry niches, as outward normals [u, v].

    const WT = 4, WH = 7.2, GW = 18;
    const niche = (u, v, su, sv, h, faces) => {
      box(u, h / 2, v, su, h, sv, tone(BODY, r, .1));
      for (const [nu, nv] of faces) {
        const len = nu ? sv : su, ry = nu ? Math.PI / 2 : 0, cols = Math.floor((len - .6) / .95), rows = Math.floor((h - 1.2) / .9);
        const fu = u + nu * (su / 2 + .04), fv = v + nv * (sv / 2 + .04);
        for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
          const t = -len / 2 + .3 + (i + .5) * (len - .6) / cols, y = .75 + j * .9, pu = nu ? fu : u + t, pv = nu ? v + t : fv, q = r();
          box(pu, y, pv, .8, .72, .1, q < .07 ? DARK : tone(PALE, r, .1), ry);
          if (q > .94) gl(pu + nu * .16, y - .24, pv + nv * .16, .1, .16, .1, dim(CANDLE, .6 + .5 * r()));
          else if (q > .89) box(pu + nu * .14, y - .28, pv + nv * .14, .3, .2, .14, pick(r, FLOWER), ry);
        }
      }
    };
    for (const s of [-1, 1]) niche(s * (hl - WT / 2), 0, WT, S, WH, [[-s, 0]]);
    niche(0, -hs + WT / 2, L - 2 * WT, WT, WH, [[0, 1]]);
    for (const s of [-1, 1]) niche(s * (GW / 2 + (hl - WT - GW / 2) / 2), hs - WT / 2, hl - WT - GW / 2, WT, WH, [[0, -1]]);
    for (const su of [-1, 1]) for (const sv of [-1, 1]) {
      box(su * (hl - WT / 2), (WH + 1.2) / 2, sv * (hs - WT / 2), WT + 1, WH + 1.2, WT + 1, PALE);
      box(su * (hl - WT / 2), WH + 1.75, sv * (hs - WT / 2), 1.6, 1.1, 1.6, GREY);
    }
    box(0, WH + .3, -hs + WT / 2, L - 2 * WT - 2, .6, WT + .5, PALE);
    for (const s of [-1, 1]) box(s * (hl - WT / 2), WH + .3, 0, WT + .5, .6, S - 2 * WT - 2, PALE);

    // A breach in the left wall, where the squatters come and go over the rubble.

    {
      const bv = -S * .18;
      box(-hl + WT / 2, WH / 2 + .1, bv, WT + .4, WH - 1, 6, [.05, .05, .05]);
      for (let k = 0; k < 9; k++) box(-hl + WT / 2 + (r() - .5) * 8, .5 + r() * .8, bv + (r() - .5) * 7, 1 + r() * 2, .8 + r(), 1 + r() * 1.6, tone(GREY, r), r() * 3, (r() - .5) * .5);
      fire(-hl + WT + 4, .9, bv + 3, r);
    }

    // The gate: two tall pale piers, an arch, a pediment with a cross, the name on the lintel and iron leaves
    // standing open. Lamps hang in the arch.

    const gv = hs - WT / 2, PH = 13;
    for (const s of [-1, 1]) {
      box(s * (GW / 2 - 1.8), PH / 2, gv, 3.6, PH, WT + 1.4, PALE);
      box(s * (GW / 2 - 1.8), PH + .35, gv, 4.2, .7, WT + 2, GREY);
      box(s * (GW / 2 - 1.8), PH + 1.6, gv, 1.4, 1.8, 1.4, PALE);
      pr('cone', s * (GW / 2 - 1.8), PH + 3.3, gv, 1.2, 1.6, 1.2, PALE);
    }
    box(0, PH - 1.5, gv, GW - 7.2, 3, WT, PALE);
    for (let k = 0; k < 4; k++) box(0, PH + .4 + k * .9, gv, GW - 8 - k * 3.2, .9, WT - .6, PALE);
    box(0, PH + 5.6, gv, .5, 3.4, .5, PALE);
    box(0, PH + 6.2, gv, 2, .5, .5, PALE);
    sign('CEMENTERIO GENERAL', 0, PH - 1.5, gv + WT / 2 + .2, 10.5, 1.3, [.85, .72, .5]);
    box(0, PH - 3.4, gv, GW - 7.2, .5, WT + .4, GREY);
    // Iron gate leaves stand swung back inside the piers, and two lamps hang in the arch.

    const IRON = [.035, .04, .045], lv0 = gv - WT / 2 - 2.8;
    for (const s of [-1, 1]) {
      const lu = s * (GW / 2 - 3.8);
      for (const y of [.3, 3.6, 6.9]) box(lu, y, lv0, .12, .14, 5.4, IRON);
      for (let k = 0; k < 9; k++) box(lu, 3.6, lv0 - 2.6 + k * .65, .07, 7, .07, IRON);
      sph(s * 2.5, PH - 4.6, gv, .55, dim(CANDLE, 1.1));
      pool(s * 2.5, gv + 3, 9, [.14, .085, .035]);
    }

    // Outside the gate: a paved forecourt, candle and flower sellers under tarps, a Virgin in a lit niche, mourners.

    box(0, .1, hs + 7, 64, .2, 14, [.14, .135, .125]);
    for (let k = 0; k < 4; k++) {
      const s = k % 2 ? 1 : -1, u = s * (GW / 2 + 4 + Math.floor(k / 2) * 6), v = hs + 3.2;
      box(u, .55, v, 3.6, 1.1, 1.6, WOOD);
      tarp(u, 2.6, v, 4.4, 2.6, r, .08);
      for (const c of [-1.3, -.4, .5, 1.3]) gl(u + c, 1.25, v + .3, .14, .3, .14, dim(CANDLE, .8 + .4 * r()));
      for (const c of [-1.1, 0, 1.1]) box(u + c, 1.3, v - .4, .8, .4, .5, pick(r, FLOWER));
      pool(u, v + 1, 5, [.11, .07, .03]);
      people(u, v + 2.2, 3, 4, r);
    }
    box(GW / 2 + 1.4, 3.2, gv + WT / 2 + .25, 2, 2.8, .35, GREY);
    gl(GW / 2 + 1.4, 3.2, gv + WT / 2 + .5, 1.2, 1.9, .1, [.28, .38, .7]);
    for (let k = 0; k < 7; k++) gl(GW / 2 - .2 + k * .55, .9, gv + WT / 2 + .9, .12, .25, .12, CANDLE);
    pool(GW / 2 + 1.4, gv + WT / 2 + 3, 6, [.08, .09, .14]);
    people(0, gv + WT / 2 + 6, 6, 10, r);

    // The chapel at the crossing: a round drum on a stepped plinth, a ring of columns, a pale dome, a lantern
    // with a cross. Candlelight shows in its windows, and banks of candles burn on its steps.

    box(0, .9, 0, 22, .8, 22, GREY);
    pr('cyl', 0, 1.6, 0, 20, .8, 20, STONE);
    H.bld(...P(0, 0), 13, 13, 10, { ...st, base: PALE, lit: .5, win: dim(CANDLE, .8) }, r, { y0: 2, shape: 'cyl', roof: false, kibble: false, skin: SKINS.stone });
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * Math.PI * 2;
      pr('cyl', Math.cos(a) * 8.6, 6.5, Math.sin(a) * 8.6, .9, 9, .9, PALE);
    }
    pr('cyl', 0, 11.4, 0, 19, .8, 19, GREY);
    pr('dish', 0, 18.2, 0, 12.4, 30, 12.4, PALE, 0, Math.PI);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(a * .9, 18.6, b * .9, .35, 2.4, .35, PALE);
    gl(0, 18.6, 0, 1.4, 1.6, 1.4, dim(CANDLE, .7));
    pr('cone', 0, 20.6, 0, 2.8, 1.6, 2.8, GREY);
    box(0, 23.2, 0, .45, 3.6, .45, PALE);
    box(0, 24, 0, 1.8, .45, .45, PALE);
    for (let k = 0; k < 8; k++) {
      const a = (k + .5) / 8 * Math.PI * 2, cu = Math.cos(a) * 10.6, cv = Math.sin(a) * 10.6;
      candles(cu, 1.4, cv, r);
      pool(cu, cv, 6, [.12, .075, .03]);
    }

    // Cypresses along the main avenue.

    for (let v = -hs + 14; v < hs - 12; v += 12) {
      if (Math.abs(v) < 16) continue;
      for (const s of [-1, 1]) {
        pr('cyl', s * (AV / 2 + 1), 1.4, v, .4, 2.8, .4, [.05, .035, .02]);
        pr('cone', s * (AV / 2 + 1), 7, v, 2.4, 10 + 2 * r(), 2.4, [.02, .055, .03]);
      }
    }

    // The quarters between the avenues. The back two hold tall niche blocks with lanes between them; the front two
    // hold rows of vaults on long plinths. Each row picks its tombs from a small set: family vaults, steles,
    // angels on pedestals and, now and then, a grand mausoleum that takes two places.

    const IN = 4, qu0 = AV / 2 + 3, qu1 = hl - WT - IN, qv0 = AV / 2 + 3, qv1 = hs - WT - IN;
    const camps = [];
    for (const su of [-1, 1]) {
      const ua = su * qu0, ub = su * qu1, um = (ua + ub) / 2, qw = Math.abs(ub - ua);

      // Back quarter: niche blocks, three tiers high, in rows along v. Lanes between them hold candles and tarps.

      {
        const n = Math.max(2, Math.floor(qw / 13)), pitch = qw / n, vb = (-qv0 - qv1) / 2, len = qv1 - qv0 - 4;
        for (let k = 0; k < n; k++) {
          const u = Math.min(ua, ub) + pitch * (k + .5), h = 6 + Math.floor(r() * 3) * 1.6;
          niche(u, vb, 5.2, len, h, [[1, 0], [-1, 0]]);
          box(u, h + .25, vb, 5.8, .5, len + .6, PALE);
          if (k < n - 1) {
            const lu = u + pitch / 2;
            for (let j = 0; j < 3; j++) {
              const lv = vb + (r() - .5) * (len - 6);
              candles(lu, .4, lv, r);
              pool(lu, lv, 5, [.1, .06, .024]);
            }
            if (r() < .55) camps.push([lu, vb + (r() - .5) * (len - 10), 'lane', pitch - 5.4]);
          }
        }
      }

      // Front quarter: rows along u, each on a pale plinth, tombs facing the street.

      for (let v = qv0 + 2; v < qv1 - 2; v += 8) {
        box(um, .55, v, qw, .7, 3.6, tone(GREY, r, .1));
        let u = Math.min(ua, ub) + 1.5;
        while (u < Math.max(ua, ub) - 2) {
          const q = r(), c = tone(r() < .15 ? MOSS : r() < .5 ? PALE : STONE, r, .12);
          if (q < .1 && u + 8 < Math.max(ua, ub)) {

            // Grand mausoleum: a portico of two columns, a cornice, a stepped top and a small dome.

            const mu = u + 3.5, mh = 4.6 + r() * 1.6;
            box(mu, .9 + mh / 2, v - .4, 6.6, mh, 3.6, c);
            box(mu, .9 + mh + .25, v - .3, 7.2, .5, 4.4, GREY);
            box(mu, .9 + mh + .9, v - .4, 4.8, .8, 3, c);
            pr('dish', mu, .9 + mh + 2.6, v - .4, 2.6, 6.5, 2.6, c, 0, Math.PI);
            for (const s of [-1, 1]) pr('cyl', mu + s * 2.2, .9 + mh / 2, v + 1.7, .55, mh, .55, PALE);
            if (r() < .55) {
              gl(mu, .9 + 1.2, v + 1.46, 1.6, 2.4, .1, dim(TUNG, .3 + .3 * r()));
              camps.push([mu, v + 3.4, 'roof', mu, .9 + mh + 1.15, v - .4]);
            } else box(mu, .9 + 1.2, v + 1.46, 1.6, 2.4, .12, DARK);
            u += 8;
          } else if (q < .62) {

            // Family vault: a box with a cornice, a pediment, a dark door and often a cross.

            const vh = 2.4 + r() * 1.2, vw = 2.8 + r() * .6;
            box(u + vw / 2, .9 + vh / 2, v - .2, vw, vh, 2.8, c);
            box(u + vw / 2, .9 + vh + .18, v - .2, vw + .4, .36, 3.2, GREY);
            box(u + vw / 2, .9 + vh + .7, v + .9, vw * .7, .7, .5, c);
            box(u + vw / 2, .9 + 1, v + 1.26, .9, 1.6, .1, DARK);
            if (r() < .45) { box(u + vw / 2, .9 + vh + 1.4, v - .2, .2, 1.4, .2, PALE); box(u + vw / 2, .9 + vh + 1.6, v - .2, .8, .2, .2, PALE); }
            if (r() < .45) gl(u + vw / 2 + .7, 1.05, v + 1.5, .12, .22, .12, dim(CANDLE, .6 + .5 * r()));
            u += vw + .9;
          } else if (q < .82) {

            // Stele or obelisk on a small base.

            box(u + .8, 1.3, v, 1.6, .8, 1.6, c);
            pr('cone', u + .8, 1.7 + 1.8, v, .9, 3.6 + r() * 1.4, .9, c);
            u += 2.6;
          } else {

            // Angel or cross on a pedestal, with flowers at its foot.

            box(u + .7, 1.6, v, 1.2, 1.4, 1.2, c);
            if (r() < .5) { pr('cyl', u + .7, 3.2, v, .55, 1.8, .55, PALE); box(u + .7, 3.6, v - .2, 1.6, .5, .12, PALE, 0, .3); }
            else { box(u + .7, 3.4, v, .25, 2.2, .25, PALE); box(u + .7, 3.9, v, 1.1, .25, .25, PALE); }
            box(u + .7, 1, v + .9, .9, .2, .4, pick(r, FLOWER));
            u += 2.4;
          }
        }

        // Candle banks along the aisle, bright enough to read from afar, and their light on the paving.

        for (let k = 0; k < 3; k++) {
          const eu = Math.min(ua, ub) + qw * (k + .2 + .6 * r()) / 3;
          candles(eu, 1.05, v + 2.1, r);
          pool(eu, v + 3.4, 6, [.1, .06, .024]);
        }
        if (r() < .7) camps.push([um + (r() - .5) * qw * .7, v + 4, 'aisle', 6]);
      }
    }

    // Squatter camps: tarps strung between tombs, bedrolls, a cooking fire, laundry and people. Some live on the
    // vault roofs in plank shacks, and their lamps show from the avenues.

    for (const c of camps) {
      const [u, v, kind] = c;
      if (kind === 'roof') {
        const [, , , ru, ry, rv] = c;
        box(ru, ry + .9, rv, 3.6, 1.8, 2.4, pick(r, JUNK));
        tarp(ru, ry + 1.95, rv, 4.2, 3, r, .1);
        gl(ru, ry + 1, rv + 1.22, .9, .7, .08, dim(TUNG, .6 + .4 * r()));
        laundry([ru - 2, ry + 2.4, rv + 1.6], [ru + 2.6, ry + 2.2, rv + 2.6], r);
        continue;
      }
      const wid = c[3];
      tarp(u, 2.3, v, wid, 3 + r() * 2, r);
      for (let k = 0; k < 2; k++) box(u + (r() - .5) * wid * .6, .5, v + (r() - .5) * 2, 1.8, .2, .8, pick(r, TARP));
      fire(u + (r() - .5) * 2, .85, v + (kind === 'lane' ? 3 : 1.2), r, .8);
      people(u, v + 1.5, 2 + Math.floor(r() * 3), 3, r);
      if (r() < .6) laundry([u - wid / 2 + .3, 2.1, v - 1.4], [u + wid / 2 - .3, 2, v - 1.6], r);
      if (r() < .4) box(u + wid / 2 - 1, .6, v + 1, 1.2, 1.2, 1.2, pick(r, JUNK));
    }

    // Night watch fires at the crossing and on the avenues, and haze over the whole field.

    for (const [u, v] of [[AV / 2 + 6, AV / 2 + 6], [-AV / 2 - 7, -AV / 2 - 5], [hl * .55, AV / 2 + 1.5], [-hl * .6, -AV / 2 - 1.5], [AV / 2 + 1.5, hs * .62]]) fire(u, .9, v, r, 1.1);
    for (let k = 0; k < 5; k++) puff((r() - .5) * L * .7, 6 + r() * 6, (r() - .5) * S * .7, 18 + r() * 10, [.06, .055, .05]);

    // Candlelight on the paving across the whole field, so it glows warm from high above.

    for (let u = -hl + 8; u < hl - 6; u += 9) for (let v = -hs + 8; v < hs - 6; v += 9) {
      if (r() < .3) continue;
      pool(u + (r() - .5) * 5, v + (r() - .5) * 5, 5 + 3 * r(), dim([.1, .06, .024], .6 + .5 * r()));
    }

    return { face, span: 230 };
  }

  // ---------- Arcología del Mañana ----------
  // A boom-years proto-arcology about 310 m tall. It steps back in three tiers over a sealed podium. A sky lobby
  // halfway up has lost its walls, so fires show through it from across the city. One upper corner has fallen away
  // and its floors stand open, and the top is a broken frame round the core with a bent crown mast. Squatters live
  // on the terraces in shacks with barrel fires. Barricades, trash and sewage pools ring the foot.

  function arcology(x, z, w0, d0, st0, r) {
    const face = F(), [L, S] = span(136, 108), hl = L / 2, hs = S / 2;
    const st = { ...st0, base: [.075, .07, .066], win: TUNG, grime: 1 };
    const DEAD = { ...st, lit: .012 }, HOLD = { ...st, lit: .035, win: [1, .66, .36] };
    const FL = 4.2, fires = [];

    // Face windows: single lit rooms on a volume's faces. vol = [u, v, su, sv, y0, y1].

    const rooms = (vol, n, rgb, k = .5) => {
      const [u, v, su, sv, y0, y1] = vol;
      for (let i = 0; i < n; i++) {
        const side = Math.floor(r() * 4), y = y0 + 3 + Math.floor(r() * (y1 - y0 - 6) / FL) * FL, t = r() - .5;
        const [fu, fv, ry] = side === 0 ? [u + t * (su - 4), v + sv / 2 + .12, 0] : side === 1 ? [u + t * (su - 4), v - sv / 2 - .12, 0]
          : [u + (side === 2 ? 1 : -1) * (su / 2 + .12), v + t * (sv - 4), Math.PI / 2];
        gl(fu, y, fv, 2 + r() * 2.5, 1.7, .1, dim(rgb, k * (.6 + .6 * r())), ry);
      }
    };

    // Soot and rust running down a volume's faces.

    const streaks = (vol, n) => {
      const [u, v, su, sv, y0, y1] = vol;
      for (let i = 0; i < n; i++) {
        const side = Math.floor(r() * 4), len = 10 + r() * 30, y = y1 - len / 2 - r() * (y1 - y0 - len) * .6, t = r() - .5;
        const c = r() < .5 ? dim(RUST, .5) : SOOT;
        if (side < 2) box(u + t * (su - 3), y, v + (side ? -1 : 1) * (sv / 2 + .14), 1 + r() * 2, len, .1, c);
        else box(u + (side === 2 ? 1 : -1) * (su / 2 + .14), y, v + t * (sv - 3), .1, len, 1 + r() * 2, c);
      }
    };

    // Shacks on a terrace edge: plank and tarp boxes, a lamp in each door, a barrel fire, laundry.

    const ledge = (u0, u1, v, y, out, r, n, room = 12) => {
      for (let i = 0; i < n; i++) {
        const u = u0 + (u1 - u0) * (i + .3 + .4 * r()) / n, sw = 2.6 + r() * 2.4, sd = 2.4 + r() * 1.6, sh = 2.2 + r() * 1.2;
        const sv = v + out * (sd / 2 + .3);
        box(u, y + sh / 2, sv, sw, sh, sd, pick(r, r() < .5 ? JUNK : TARP));
        tarp(u, y + sh + .1, sv, sw + .6, sd + .6, r, .12);
        if (r() < .7) gl(u, y + 1.1, sv + out * (sd / 2 + .06), .9, 1.4, .08, dim(TUNG, .5 + .5 * r()));
        if (r() < .25) box(u, y + sh + 1.3, sv, sw * .8, 2, sd * .8, pick(r, JUNK));
      }
      for (let i = 0; i < Math.max(1, n / 3); i++) fires.push([u0 + (u1 - u0) * r(), y + .9, v + out * Math.min(room - 1.5, 5 + r() * 2)]);
      const lv = v + out * Math.min(room - 1, 6.5);
      if (r() < .8) laundry([u0 + 2, y + 2.6, lv], [u1 - 2, y + 2.4, lv], r);
    };

    // Ground: cracked paving, trash heaps, sewage pools with a sick sheen, and a junk barricade round the foot.

    box(0, .1, 0, L + 10, .2, S + 10, [.045, .043, .04]);
    for (let k = 0; k < 6; k++) {
      const u = (r() - .5) * (L + 4), v = r() < .5 ? hs + 2 + r() * 2 : -hs - 2 - r() * 2;
      pr('cone', u, 1.1, v, 6 + r() * 5, 2.2, 4 + r() * 3, pick(r, JUNK));
    }
    for (const [u, v, a, b] of [[-hl * .55, hs + 2.6, 9, 3.4], [hl * .4, -hs - 3, 12, 3], [hl + 2.8, -S * .1, 3, 10]]) {
      box(u, .36, v, a, .12, b, [.022, .026, .016]);
      gl(u, .44, v, a * .7, .02, b * .6, [.03, .06, .02]);
      pool(u, v, Math.max(a, b) * .6, [.02, .05, .012]);
    }
    for (const [s, n] of [[1, 'f'], [-1, 'b']]) for (let u = -hl - 3; u < hl + 3;) {
      const seg = 2 + r() * 4;
      if (!(n === 'f' && Math.abs(u + seg / 2) < 6) && r() > .12) box(u + seg / 2, 1.2, s * (hs + 4.5), seg, 1.8 + r() * 1.4, 1 + r(), pick(r, JUNK), (r() - .5) * .2);
      u += seg;
    }
    for (const s of [-1, 1]) for (let v = -hs - 3; v < hs + 3;) {
      const seg = 2 + r() * 4;
      if (r() > .12) box(s * (hl + 4.5), 1.2, v + seg / 2, 1 + r(), 1.8 + r() * 1.4, seg, pick(r, JUNK), (r() - .5) * .2);
      v += seg;
    }
    fire(-4.5, .9, hs + 6.5, r, 1.2);
    fire(4.5, .9, hs + 6.5, r, 1.2);
    people(0, hs + 8, 5, 8, r);

    // Podium: sealed and black. Boarded bays, one breach into a lit hall, graffiti in fading paint.

    const PH = 34, pod = [0, -2, L - 4, S - 8, 0, PH];
    bl(0, -2, L - 4, S - 8, PH, DEAD, r, { roof: false, kibble: false, skin: SKINS.sparse });
    const pf = -2 + (S - 8) / 2;
    for (let k = 0; k < 10; k++) box((r() - .5) * (L - 12), 4 + Math.floor(r() * 5) * 5, pf + .14, 4 + r() * 6, 3, .12, pick(r, JUNK));
    box(0, 3.2, pf + .14, 10, 6, .1, [.03, .02, .015]);
    gl(0, 3, pf + .08, 8, 5, .06, dim(FIRE, .25));
    for (let k = 0; k < 5; k++) gl((r() - .5) * (L - 16), 2.2 + r() * 2, pf + .2, 3 + r() * 4, .6 + r(), .06, dim(pick(r, [[1.3, .2, .5], [.2, .9, 1.3], [1.2, 1, .2]]), .22));
    streaks(pod, 10);
    rooms(pod, 8, FIRE, .45);

    // Tier one: the broad lower slab, mostly dark, with squatter fires in a few rooms.

    const A = [0, -6, L - 22, S - 26, PH, 136];
    bl(A[0], A[1], A[2], A[3], A[5] - A[4], DEAD, r, { y0: A[4], roof: false, kibble: false, skin: SKINS.sparse });
    rooms(A, 20, FIRE, .5);
    rooms(A, 6, TUNG, .45);
    streaks(A, 18);
    box(A[0], A[5] + .3, A[1], A[2] + .8, .6, A[3] + .8, SLAB);

    // Shacks bolted onto tier one's faces on steel brackets, each with a lamp in its window.

    for (let k = 0; k < 14; k++) {
      const side = Math.floor(r() * 4), y = PH + 8 + r() * (A[5] - PH - 20), t = (r() - .5) * .8, sw = 3 + r() * 3, sh = 2.4 + r() * 1.2;
      const [nu, nv] = [[0, 1], [0, -1], [1, 0], [-1, 0]][side], dep = 2.4 + r();
      const u = A[0] + (nu ? nu * (A[2] / 2 + dep / 2) : t * A[2]), v = A[1] + (nv ? nv * (A[3] / 2 + dep / 2) : t * A[3]);
      box(u, y, v, nu ? dep : sw, sh, nu ? sw : dep, pick(r, r() < .5 ? JUNK : TARP));
      box(u, y + sh / 2 + .1, v, nu ? dep + .5 : sw + .5, .12, nu ? sw + .5 : dep + .5, pick(r, TARP));
      beam([u - nu * dep / 2, y - sh / 2 - 2.5, v - nv * dep / 2], [u + nu * dep * .4, y - sh / 2, v + nv * dep * .4], .12, RUST);
      if (r() < .75) gl(u + nu * (dep / 2 + .06), y, v + nv * (dep / 2 + .06), nu ? .08 : 1, .9, nu ? 1 : .08, dim(TUNG, .6 + .5 * r()));
    }

    // Podium roof terrace: a shanty along the front and the sides.

    ledge(-hl + 5, hl - 5, A[1] + A[3] / 2, PH, 1, r, 9, 12);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const v = -hs + 10 + i * (S - 20) / 4, sw = 3 + r() * 2;
      box(s * (A[2] / 2 + 2.4), PH + 1.3, v, 3.6, 2.6, sw, pick(r, JUNK));
      tarp(s * (A[2] / 2 + 2.4), PH + 2.7, v, 4.2, sw + .6, r);
      if (r() < .7) gl(s * (A[2] / 2 + 4.3), PH + 1.2, v, .08, 1.3, .9, dim(TUNG, .6 + .4 * r()));
      if (i % 2) fires.push([s * (A[2] / 2 + 6), PH + .9, v + 2]);
    }

    // The dead sky bridge: a stub off tier one's side, snapped mid-span, its rooms taken by squatters.

    {
      const s = 1, by = 84, u0 = A[2] / 2, u1 = u0 + 28;
      box((u0 + u1) / 2, by, -4, u1 - u0, 6, 10, [.07, .066, .06]);
      for (let k = 0; k < 6; k++) box(u1 + .5 + r() * 3, by - 2 + r() * 4, -4 + (r() - .5) * 8, 1 + r() * 2, .4 + r(), .6 + r(), RAW, 0, (r() - .5) * .6);
      for (let k = 0; k < 8; k++) beam([u1, by + (r() - .5) * 5, -4 + (r() - .5) * 9], [u1 + 2 + r() * 3, by - 1 - r() * 4, -4 + (r() - .5) * 9], .08, RUST);
      for (let k = 0; k < 5; k++) gl(u0 + 3 + k * 4.8, by - .5, 1.06, 2.6, 1.6, .1, dim(r() < .5 ? TUNG : FIRE, .4 + .4 * r()));
      lights([u0, by + 3.4, 1.2], [u1 - 1, by + 3.2, 1.2], .8, 8, [1.4, .8, .35]);
      for (let k = 0; k < 3; k++) { box(u0 + 5 + k * 8, by + 4.1, -4, 4, 2.2, 3.4, pick(r, JUNK)); tarp(u0 + 5 + k * 8, by + 5.3, -4, 4.6, 4, r); }
      beam([u1 - 6, by - 3, -4], [u1 - 6, 2, -4 + s * 0], .06, STEEL);
    }

    // Tier two and the gutted sky lobby. The lobby's walls are gone: columns, a soot-black ceiling and fires.

    const B = [0, -8, L - 36, S - 38, 136, 172], VY = 172, VH = 20;
    bl(B[0], B[1], B[2], B[3], B[5] - B[4], DEAD, r, { y0: B[4], roof: false, kibble: false, skin: SKINS.sparse });
    rooms(B, 10, FIRE, .5);
    streaks(B, 8);
    ledge(-B[2] / 2 + 2, B[2] / 2 - 2, B[1] + B[3] / 2, 136.6, 1, r, 6, 8);
    for (const s of [-1, 1]) fires.push([s * (B[2] / 2 + 4), 137.5, B[1]]);
    box(B[0], VY + .3, B[1], B[2] + .6, .6, B[3] + .6, SLAB);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
      if (r() < .12) continue;
      box(B[0] + (i - 2) * (B[2] - 4) / 4, VY + VH / 2, B[1] + (j - 1) * (B[3] - 4) / 2, 1.5, VH - .4, 1.5, RAW);
    }
    box(B[0], VY + VH - .3, B[1], B[2] + .6, .6, B[3] + .6, SLAB);
    gl(B[0], VY + VH - .9, B[1], B[2] - 6, .08, B[3] - 6, dim(FIRE, .22));
    for (const [nu, nv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const len = nu ? B[3] : B[2];
      for (let t = -len / 2 + 4; t < len / 2 - 4; t += 5 + 5 * r()) {
        if (r() < .3) continue;
        const u = B[0] + (nu ? nu * (B[2] / 2 - 3) : t), v = B[1] + (nv ? nv * (B[3] / 2 - 3) : t);
        fl(u, VY + 2 + r() * 3, v, nu ? .2 : 2.4, 1.6 + r() * 2, nu ? 2.4 : .2, dim(FIRE, .25 + .25 * r()), r, .7);
      }
    }
    for (let k = 0; k < 8; k++) {
      const u = B[0] + (r() - .5) * (B[2] - 6), v = B[1] + (r() - .5) * (B[3] - 6);
      fire(u, VY + 1.5, v, r, 1.3);
      if (k < 5) { box(u + 3, VY + 1.9, v + 1, 3.4, 2.4, 2.6, pick(r, JUNK)); tarp(u + 3, VY + 3.3, v + 1, 4, 3.2, r); }
    }
    people(B[0], B[1] + B[3] / 2 - 2, 4, 14, r, VY + .6);
    puff(B[0], VY + VH + 6, B[1], 16, SMOG);

    // Tier three: the holdouts' slab. Its right corner has fallen away above 228 m and its floors stand open.

    const C0 = VY + VH, CT = 262, CY = 228, cw = L - 48, cd = S - 46, cu = -6, cv = -10, cutW = cw * .38;
    const C1 = [cu - cutW / 2, cv, cw - cutW, cd, C0, CT], C2 = [cu + (cw - cutW) / 2, cv, cutW, cd, C0, CY];
    bl(C1[0], C1[1], C1[2], C1[3], CT - C0, HOLD, r, { y0: C0, roof: false, kibble: false, skin: SKINS.sparse });
    bl(C2[0], C2[1], C2[2], C2[3], CY - C0, DEAD, r, { y0: C0, roof: false, kibble: false, skin: SKINS.sparse });
    rooms(C1, 16, TUNG, .6);
    streaks(C1, 8);
    streaks(C2, 4);
    {
      const u0 = C2[0] - cutW / 2, top = [];
      for (let y = CY + FL; y < CT + 4; y += FL) {
        const keep = 1 - (y - CY) / (CT + 8 - CY) * (.4 + .5 * r()), pw = cutW * keep, pd = cd * (.55 + .45 * r());
        if (r() < .15) continue;
        box(u0 + pw / 2, y - .2, cv + (cd - pd) / 2 * (r() < .5 ? 1 : -1), pw, .4, pd, SLAB);
        top.push([pw, y]);
        if (r() < .7) fire(u0 + pw * r(), y + .9, cv + (r() - .5) * pd * .7, r);
      }
      for (const [i, j] of [[0, -1], [0, 1], [.5, -1], [.5, 1], [1, -1], [1, 1], [.75, 0]]) {
        const h = CT + 6 - i * (CT - CY) * (.5 + .5 * r()) - CY;
        if (h > 2) box(u0 + i * (cutW - 1) + .5, CY + h / 2, cv + j * (cd / 2 - .5), .9, h, .9, RAW);
      }
      for (let k = 0; k < 10; k++) box(u0 + r() * cutW, CY + r() * (CT - CY), cv + (r() - .5) * cd, .08, 2 + r() * 4, .08, RUST, 0, (r() - .5) * .8);
    }
    ledge(cu - cw / 2 + 2, cu + cw / 2 - 2, cv + cd / 2, C0, 1, r, 5, 6);

    // The name, half dark: a sign on tier three's front with letters missing and one more failing.

    sign('ARCOLOGIA DEL MA ANA', C1[0], 244, cv + cd / 2 + .25, C1[2] * .9, 3.4, [.55, .12, .07]);
    fl(C1[0] + C1[2] * .2, 244, cv + cd / 2 + .3, 1.6, 2.2, .1, [.7, .14, .08], r);

    // The top: the core runs on as a ragged shaft, a broken frame of floors and columns stands round it,
    // and the crown mast leans over. One red light still burns.

    const KU = C1[0] + 2, KV = cv, KT = 300;
    box(KU, (CT + KT) / 2, KV, 16, KT - CT, 13, RAW);
    for (let k = 0; k < 7; k++) box(KU + (r() - .5) * 14, KT + 1 + r() * 3, KV + (r() - .5) * 11, 1 + r() * 4, 2 + r() * 6, 1 + r() * 3, RAW);
    for (let k = 0; k < 12; k++) box(KU + (r() - .5) * 15, KT + 3 + r() * 3, KV + (r() - .5) * 12, .1, 3 + r() * 5, .1, RUST, 0, (r() - .5) * .6);
    {
      const fw = C1[2], fd = cd;
      for (let y = CT + FL; y < KT - 2; y += FL) {
        if (r() < .25) continue;
        const k = 1 - (y - CT) / (KT - CT), pw = fw * (.45 + .55 * k * r()), pd = fd * (.5 + .5 * r());
        box(C1[0] + (fw - pw) / 2 * (r() < .5 ? 1 : -1), y - .2, KV + (fd - pd) / 2 * (r() < .5 ? 1 : -1), pw, .4, pd, SLAB);
        if (r() < .6) fire(C1[0] + (r() - .5) * pw * .7, y + .9, KV + (r() - .5) * pd * .6, r);
      }
      for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0], [-.5, 1], [.5, -1]]) {
        const h = (KT - CT) * (.35 + .75 * r());
        box(C1[0] + i * (fw / 2 - .5), CT + h / 2, KV + j * (fd / 2 - .5), 1, h, 1, RAW);
      }
      for (let k = 0; k < 5; k++) {
        const y = CT + 8 + k * 7, s = r() < .5 ? 1 : -1;
        box(C1[0], y, KV + s * (fd / 2 - .5), fw * (.5 + .5 * r()), .7, .7, RAW);
      }
    }
    pr('lattice', KU + 3, KT + 17, KV, 3.2, 36, 3.2, RUST, 0, .32);
    beam([KU + 3, KT + 2, KV], [KU + 3, KT + 30, KV + 11], .5, RUST);
    beam([KU + 3, KT + 30, KV + 11], [KU + 10, KT + 22, KV + 16], .4, RUST);
    sph(KU + 3, KT + 33.8, KV + 11.6, 1.1, [1.6, .12, .06]);

    // A ring of crown girders, three sides of it still standing.

    for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[-1, 1], [-.2, 1]]]) {
      const hw = C1[2] / 2 + 1.5, hd = cd / 2 + 1.5, y = KT - 6;
      beam([C1[0] + a[0] * hw, y, KV + a[1] * hd], [C1[0] + b[0] * hw, y + (r() - .5) * 2, KV + b[1] * hd], 1.1, RUST);
    }

    // Barrel fires everywhere people live, and smog over the whole hulk.

    for (const [u, y, v] of fires) fire(u, y, v, r, 1.1);

    // Fires along each terrace edge trace the steps of the hulk from across the city.

    const rim = (u0, v0, su, sv, y, inset) => {
      for (const [nu, nv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const len = nu ? sv : su;
        for (let t = -len / 2 + 3; t < len / 2 - 3; t += 6 + 6 * r()) {
          if (r() < .35) continue;
          const u = u0 + (nu ? nu * (su / 2 - inset * (.6 + .8 * r())) : t), v = v0 + (nv ? nv * (sv / 2 - inset * (.6 + .8 * r())) : t);
          fl(u, y + .9, v, 1.2, 1.5, 1.2, dim(FIRE, .6 + .4 * r()), r, .7);
        }
      }
    };
    rim(pod[0], pod[1], pod[2], pod[3], PH, 3);
    rim(A[0], A[1], A[2], A[3], A[5] + .6, 3);
    rim(B[0], B[1], B[2], B[3], C0, 3);
    rim(C1[0], cv, C1[2], cd, CT + .2, 2.5);

    // The crown still burns: fires on the open frame floors, a few working warning lamps on the girders, and the
    // smoke over the top lit from below.

    for (let k = 0; k < 14; k++) fl(C1[0] + (r() - .5) * C1[2] * .8, CT + 4 + Math.floor(r() * 8) * FL + .9, KV + (r() - .5) * cd * .7, 1.4, 1.8, 1.4, dim(FIRE, .7 + .4 * r()), r, .7);
    for (let k = 0; k < 6; k++) sph(C1[0] + (k % 2 ? 1 : -1) * (C1[2] / 2 + 1.5), KT - 5 + r() * 2, KV + (k / 5 - .5) * cd, 1, [1.6, .12, .06]);
    for (let k = 0; k < 3; k++) puff(C1[0] + (r() - .5) * 20, KT + 8 + k * 9, KV + (r() - .5) * 20, 18 + k * 6, [.13, .07, .035]);
    for (let k = 0; k < 5; k++) puff((r() - .5) * 40, 60 + r() * 190, (r() - .5) * 30, 22 + r() * 16, SMOG);
    puff(KU, KT + 12, KV, 20, SMOG);

    return { face, span: 170, focus: [0, 0] };
  }

  return {
    ga_cementerio: { at: [1103.6, 1181.7], free: [200, 150, .05], claim: true, label: 'Cementerio General', labelY: 45, hush: 220, build: cemetery },
    ga_manana: { at: [1024.4, 1185.8], free: [140, 112, .05], claim: true, label: 'Arcología del Mañana', labelY: 345, hush: 300, build: arcology },
  };
}
