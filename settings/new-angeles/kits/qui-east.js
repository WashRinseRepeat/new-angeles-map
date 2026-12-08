// East Quinde along road B: Quinde General Hospital and the Yuki Matsuo Memorial Orphanage, two blocks apart.
// The hospital is a tired cross-plan tower on a worn podium. One floor has no power, so a black band crosses the
// tower, lit only by green emergency tape. The orphanage is a walled Jinteki compound of plain white dorms under
// cold white lamps, a clean bright island in sodium-lit Quinde.

export const kits = () => ({});

const WARD = [.72, .95, .82], COLD = [1.25, 1.32, 1.45], TAPE = [.2, 1.25, .38], RED = [1.6, .1, .08], WARM = [1, .62, .3];
const CONC = [.055, .055, .05], STAIN = [.03, .032, .028], WHITE = [.42, .43, .42];
const dim = (c, f) => c.map(v => v * f);

export function landmarks(H) {
  const { SKINS, GLOWS } = H;

  // Builds draw in a front frame with +z toward the street. turn() faces the side away from the nearest street,
  // which on these blocks is road B and the east, and the helpers below turn every part into the site frame.
  // It returns the front as the card's face.

  let T = { t: 0, c: 1, s: 0, odd: false };
  const turn = () => {
    const f = H.frame()?.front ?? { x: 0, z: -1 }, t = Math.atan2(-f.x, -f.z);
    T = { t, c: Math.cos(t), s: Math.sin(t), odd: Math.abs(f.x) > .5 };
    return [Math.round(T.s), Math.round(T.c)];
  };
  const at = (u, v) => [u * T.c + v * T.s, -u * T.s + v * T.c];
  const prop = (k, x, y, z, sx, sy, sz, rgb, ry = 0, rx = 0) => { const [px, pz] = at(x, z); H.prop(k, px, y, pz, sx, sy, sz, rgb, ry + T.t, rx); };
  const glow = (x, y, z, sx, sy, sz, rgb, ry = 0) => { const [px, pz] = at(x, z); H.glow(px, y, pz, sx, sy, sz, rgb, ry + T.t); };
  const put = (m, x, y, z, sx, sy, sz, ry = 0, rx = 0, rgb) => { const [px, pz] = at(x, z); H.put(m, px, y, pz, sx, sy, sz, ry + T.t, rx, rgb); };
  const textSign = (txt, x, y, z, w, h, ry, rgb) => { const [px, pz] = at(x, z); H.textSign(txt, px, y, pz, w, h, ry + T.t, rgb); };
  const bld = (x, z, w, d, h, st, r, o) => { const [px, pz] = at(x, z); H.bld(px, pz, T.odd ? d : w, T.odd ? w : d, h, st, r, o); };
  const flickerGlow = (x, y, z, sx, sy, sz, rgb, r, k) => { const [px, pz] = at(x, z); H.flickerGlow(px, y, pz, T.odd ? sz : sx, sy, T.odd ? sx : sz, rgb, r, k); };
  const pool = (x, z, rad, rgb) => H.pool(...at(x, z), rad, rgb);
  const beacon = (x, y, z, r) => { const [px, pz] = at(x, z); H.beacon(px, y, pz, r); };
  const puff = (x, y, z, rad, rgb) => { const [px, pz] = at(x, z); H.puff(px, y, pz, rad, rgb); };
  const helipad = (x, z, sz, y, r) => H.helipad(...at(x, z), sz, y, r);
  const size = (w, d) => T.odd ? [d, w] : [w, d];

  // A knot of people round a point.

  const people = (x, z, n, spread, r, rgb) => {
    for (let k = 0; k < n; k++) prop('cyl', x + (r() - .5) * spread, 1.05, z + (r() - .5) * spread * .4, .5, 1.7, .5, rgb ?? [.06 + .1 * r(), .06, .055]);
  };

  function hospital(x, z, w0, d0, st0, r) {
    const face = turn(), [w, d] = size(w0, d0), W = Math.min(w, 84), D = Math.min(d, 58);
    const st = { ...st0, base: [.095, .1, .092], win: WARD, lit: .3, grime: 1 };
    const dead = { ...st, base: [.016, .017, .016], lit: 0 };

    // Ground: a cracked concrete apron with darker patches.

    prop('box', x, .1, z, W, .2, D, CONC);
    for (let k = 0; k < 6; k++) prop('box', x + (r() - .5) * W * .8, .25, z + D / 2 - 3 - r() * 8, 3 + r() * 6, .1, 2 + r() * 3, STAIN);

    // Podium: five storeys, set back from the street to leave the ambulance bay in front.

    const PH = 19, pd = D - 15, pz = z - D / 2 + pd / 2 + 1, pf = pz + pd / 2;
    bld(x, pz, W - 4, pd, PH, { ...st, lit: .3 }, r, { skin: SKINS.bands, roof: false });
    prop('box', x, PH + .6, pz, W - 3.4, 1.2, pd + .6, [.07, .072, .068]);

    // The podium is worn: rust streaks, boarded bays and dead windows on its front.

    for (let k = 0; k < 9; k++) prop('box', x + (r() - .5) * (W - 10), PH - 3 - r() * 6, pf + .12, .5 + r() * .6, 4 + r() * 6, .1, [.07, .035, .015]);
    for (let k = 0; k < 4; k++) prop('box', x + (r() - .5) * (W - 14), 7 + Math.floor(r() * 3) * 3.8, pf + .2, 4 + r() * 4, 2.4, .1, [.05, .045, .035]);

    // Tower: two slabs crossed in plan, the long one taller. The dead floor runs through both at the same level,
    // recessed and black.

    const tz = pz - 2, A = [Math.min(44, W - 8), 16, 150], B = [16, Math.min(32, pd - 4), 128], y0 = PH + 1.2, DY = 92, DH = 6;
    for (const [sw, sd, top] of [A, B]) {
      bld(x, tz, sw, sd, DY - y0, st, r, { y0, roof: false });
      bld(x, tz, sw - .8, sd - .8, DH, dead, r, { y0: DY, roof: false, kibble: false, skin: SKINS.sparse });
      bld(x, tz, sw, sd, top - DY - DH, { ...st, lit: .3 }, r, { y0: DY + DH, roof: true });

      // Green tape along the dead floor's corridors: two lines on every face and a few faint patches of old glow.

      for (const [ax, half, len] of [[0, sd / 2, sw], [1, sw / 2, sd]]) for (const s of [-1, 1]) {
        const o = half - .15, op = half - .3, g0 = dim(TAPE, .07);
        for (const ty of [DY + .8, DY + DH - 1]) ax ? glow(x + s * o, ty, tz, .1, .6, len - 1.6, TAPE) : glow(x, ty, tz + s * o, len - 1.6, .6, .1, TAPE);
        ax ? glow(x + s * op, DY + DH / 2, tz, .05, DH - .4, len - 1.2, g0) : glow(x, DY + DH / 2, tz + s * op, len - 1.2, DH - .4, .05, g0);
        for (let k = 0; k < Math.floor(len / 6); k++) {
          if (r() < .45) continue;
          const u = (r() - .5) * (len - 4), g = dim(TAPE, .25 + .35 * r());
          ax ? glow(x + s * (half - .15), DY + 2.2 + r() * 1.5, tz + u, .1, .5, 1.2 + r() * 2, g) : glow(x + u, DY + 2.2 + r() * 1.5, tz + s * (half - .15), 1.2 + r() * 2, .5, .1, g);
        }
      }
      pool(x, tz, Math.max(sw, sd) * .7, [.01, .045, .02]);
    }

    // Boarded bays on the long slab's faces, where wards closed.

    for (let k = 0; k < 10; k++) {
      const s = k % 2 ? 1 : -1, u = (r() - .5) * (A[0] - 6), y = y0 + 4 + r() * (A[2] - y0 - 10);
      if (Math.abs(y - DY - DH / 2) > DH) prop('box', x + u, y, tz + s * (A[1] / 2 + .1), 3 + r() * 5, 3.2, .1, [.045, .042, .036]);
    }

    // Rust and soot run down the long slab's faces from the roof and from the dead floor.

    for (let k = 0; k < 12; k++) {
      const s = k % 2 ? 1 : -1, u = (r() - .5) * (A[0] - 4), top = r() < .5 ? A[2] - 1 : DY - .5, len = 8 + r() * 14;
      prop('box', x + u, top - len / 2, tz + s * (A[1] / 2 + .12), .6 + r() * .8, len, .1, r() < .5 ? [.06, .03, .012] : [.025, .025, .022]);
    }

    // Crown: a plant room on the long slab with a red cross on its front and back, and the hopper pad on the short slab.

    const ct = A[2], cy = ct + 7.5;
    bld(x - 10, tz, 16, 13, 14, { ...st, lit: .05 }, r, { y0: ct, roof: false, kibble: false });
    for (const s of [-1, 1]) {
      const fz = tz + s * 6.75, fx = x - 10 + s * 8.25;
      glow(x - 10, cy, fz + s * .15, 12, 3.4, .2, RED);
      glow(x - 10, cy, fz + s * .15, 3.4, 12, .2, RED);
      glow(x - 10, cy, fz, 13.4, 13.4, .1, [.22, .22, .22]);
      glow(fx + s * .15, cy, tz, .2, 3.2, 11, RED);
      glow(fx + s * .15, cy, tz, .2, 11, 3.2, RED);
      glow(fx, cy, tz, .1, 12, 12, [.22, .22, .22]);
    }
    prop('cyl', x + 9, ct + 3, tz, 4, 6, 4, [.07, .07, .065]);
    prop('lattice', x + 18, ct + 9, tz + 4, 1.4, 18, 1.4, [.1, .1, .1]);
    beacon(x + 18, ct + 18.4, tz + 4, r);
    helipad(x, tz + 7.5, 15, B[2], r);
    glow(x, B[2] + 1.3, tz + 7.5, 7, .1, 1.4, dim(RED, .8));
    glow(x, B[2] + 1.3, tz + 7.5, 1.4, .1, 7, dim(RED, .8));
    for (const s of [-1, 1]) beacon(x + s * 7, B[2] + .4, tz + B[1] / 2 - 1, r);

    // Ambulance bay: a canopy on posts across the podium front, the red emergency sign on its fascia.

    const cz = pf + 5.5, cw = Math.min(34, W * .6), cx = x - W / 2 + 4 + cw / 2;
    prop('box', cx, 5.4, cz, cw, .7, 11, [.09, .09, .085]);
    for (const u of [-1, -.33, .33, 1]) prop('box', cx + u * (cw / 2 - .6), 2.6, cz + 5, .5, 5, .5, [.08, .08, .075]);
    glow(cx, 5.8, cz + 5.6, cw - 1, .8, .12, dim(RED, .55));
    textSign('EMERGENCIA', cx, 7.1, cz + 5.4, 16, 1.8, 0, RED);
    for (let k = 0; k < Math.floor(cw / 6.5); k++) glow(cx - cw / 2 + 4 + k * 6.5, 4.95, cz, 3.5, .12, .5, dim(WARD, 1.3));
    pool(cx, cz, 16, [.13, .15, .14]);
    pool(cx + 6, cz + 6, 8, [.12, .02, .015]);

    // Three ambulances, one backed into the bay with its doors open, light bars turning red and blue.

    for (let k = 0; k < Math.floor(cw / 10.5); k++) {
      const ax = cx - cw / 2 + 6 + k * 10.5, az = cz + (k === 1 ? -1.5 : .5), ry = k === 2 ? .25 : 0;
      prop('box', ax, 1.6, az, 2.5, 2.6, 6.4, [.34, .34, .32], ry);
      prop('box', ax, .5, az, 2.4, .5, 6.2, [.05, .05, .05], ry);
      glow(ax, 1.5, az, 2.56, .3, 6.46, dim(RED, .7), ry);
      glow(ax - .6, 3, az + 2.6, .5, .2, .3, [.3, .4, 1.6], ry);
      glow(ax + .6, 3, az + 2.6, .5, .2, .3, RED, ry);
      glow(ax, 1.7, az + 3.22, 1.8, .5, .1, dim(WARD, .6), ry);
    }
    glow(cx - cw / 2 + 16.5, 1.7, cz - 4.8, 2, 2, .1, dim(WARD, 1.1));

    // Entrance: lit doors, a red cross over them, rex triage units and a queue on the apron.

    glow(cx, 1.7, pf + .15, 8, 3, .1, dim(WARD, 1));
    glow(x + W / 2 - 8, 1.7, pf + .15, 6, 3, .1, dim(WARD, .8));
    const rx2 = x + W / 2 - 8, rz2 = pf + .3;
    glow(rx2, 10.5, rz2, 5, 1.4, .1, RED);
    glow(rx2, 10.5, rz2, 1.4, 5, .1, RED);
    textSign('QUINDE GENERAL', x, PH - 2.2, pf + .3, 26, 3, 0, [.55, .8, .7]);
    pool(rx2, pf + 4, 9, [.1, .12, .11]);
    for (let k = 0; k < 4; k++) prop('cyl', cx - 6 + k * 3, 1.15, pf + 3.2, .55, 1.9, .55, [.3, .3, .33]);
    people(rx2, pf + 6, 12, 12, r);
    people(cx, cz + 7, 5, 10, r, [.3, .3, .33]);

    // A loading dock and a waste skip at the back corner, where the grey market trucks call.

    prop('box', x + W / 2 - 8, 1.4, z - D / 2 + 3, 7, 2.6, 3, [.08, .06, .03]);
    prop('box', x + W / 2 - 18, 1.8, z - D / 2 + 3.5, 2.5, 2.8, 6.5, [.1, .1, .1]);
    flickerGlow(x + W / 2 - 13, 4, z - D / 2 + 1.6, 1.4, .4, .2, WARM, r, .5);
    pool(x + W / 2 - 13, z - D / 2 + 4, 7, dim(WARM, .1));
    for (let k = 0; k < 3; k++) puff(x + 12 + k * 3, ct + 4 + k * 3, tz, 3 + k, [.08, .085, .09]);

    return { face, span: 130 };
  }

  function orphanage(x, z, w0, d0, st0, r, annex = false) {
    const face = turn(), [w, d] = size(w0, d0), W = Math.min(w, 88), D = Math.min(d, 60);
    const st = { ...st0, base: [.34, .35, .34], win: [.92, .97, 1.05], lit: .55, grime: .12 };

    // Ground: clean pale paving inside the wall, a lawn ring, a play court with the red logo painted on it.

    prop('box', x, .1, z, W, .2, D, [.11, .112, .11]);
    const lawn = [.035, .09, .035];
    for (const s of [-1, 1]) prop('box', x + s * (W / 4 + 2.5), .3, z + 4, W / 2 - 15, .2, 10, lawn);
    const kz = z + 4;
    prop('box', x, .3, kz, annex ? 14 : 16, .2, annex ? 10 : 11, annex ? [.05, .1, .05] : [.16, .17, .17]);
    if (annex) for (const u of [-6.6, 0, 6.6]) prop('box', x + u, .45, kz, .15, .05, 9.6, [.5, .5, .5]);
    else for (const k of [9, 8.6]) put(GLOWS.ring, x, .5, kz, k, 1, k, 0, 0, RED);

    // Wall: 3 m white plascrete with a gate in the middle of the front, lamps on posts along it.

    const WH = 3.2, wt = .5;
    for (const s of [-1, 1]) {
      prop('box', x + s * (W / 2 - wt / 2), WH / 2, z, wt, WH, D, WHITE);
      prop('box', x + s * (W / 4 + 4), WH / 2, z + D / 2 - wt / 2, W / 2 - 8, WH, wt, WHITE);
    }
    prop('box', x, WH / 2, z - D / 2 + wt / 2, W, WH, wt, WHITE);
    for (let u = -W / 2 + 4; u <= W / 2 - 4; u += 12) for (const [px, pz] of [[x + u, z + D / 2 + .8], [x + u, z - D / 2 - .8]]) {
      if (Math.abs(u) < 10) continue;
      prop('cyl', px, 3.5, pz, .2, 7, .2, [.2, .2, .2]);
      glow(px, 7.2, pz, 1.4, .35, .6, COLD);
      pool(px, pz, 7, [.1, .11, .13]);
    }

    // Gate: two white pylons, the red Jinteki ring on the left and the name across the lintel.

    const gz = z + D / 2;
    for (const s of [-1, 1]) prop('box', x + s * 5, 4, gz, 2, 8, 2, [.45, .46, .45]);
    prop('box', x, 8.4, gz, 12, 1, 2, [.45, .46, .45]);
    textSign(annex ? 'MATSUO SCHOOL' : 'YUKI MATSUO MEMORIAL', x, 8.4, gz + 1.15, 11.5, 1.1, 0, [1.2, 1.25, 1.3]);
    for (const s of [-1, 1]) {
      glow(x + s * 5, 5.4, gz + 1.1, 1.2, 1.2, .1, dim(RED, .7));
    }
    glow(x, 1.8, gz - 3, 2.4, 2.4, 2.4, dim(COLD, .5));
    prop('box', x - 9, 1.4, gz - 4, 3, 2.8, 3, [.4, .4, .39]);
    glow(x - 9, 1.6, gz - 2.45, 2, 1, .1, dim(COLD, .8));
    pool(x, gz + 3, 12, [.12, .13, .15]);

    // Dorms: two rows of plain three-storey blocks with flat roofs and a lit stair at each end.

    const DW = (W - 20) / 3, DD = 9, DH = 11;
    for (const row of [0, 1]) for (let k = 0; k < 3; k++) {
      const bx = x - W / 2 + 6 + DW / 2 + k * (DW + 4), bz = row ? z - 9 : z + D / 2 - 9 - (k === 1 ? 4 : 0);
      if (row === 0 && k === 1) continue;
      bld(bx, bz, DW, DD, DH, st, r, { skin: SKINS.plaster, roof: false, kibble: false });
      prop('box', bx, DH + .35, bz, DW + .4, .7, DD + .4, [.4, .41, .4]);
      for (const s of [-1, 1]) glow(bx + s * (DW / 2 + .12), DH / 2, bz, .1, DH - 2, 1.6, dim(COLD, .7));
      for (let f = 0; f < 3; f++) glow(bx, 1.8 + f * 3.6, bz + DD / 2 + .12, DW - 2, .15, .1, dim(COLD, .5));
      textSign(`${row ? 'B' : 'A'}${k + 1}`, bx - DW / 2 + 2, DH - 1.2, bz + DD / 2 + .2, 2, 1, 0, dim(RED, .8));
    }

    // Back range: classrooms and the dining hall, one long two-storey block with a red band and the logo on its roof.

    const bz2 = z - D / 2 + 9, BW = W - 12;
    bld(x, bz2, BW, 10, 8, { ...st, lit: .4 }, r, { skin: SKINS.grid, roof: false, kibble: false });
    prop('box', x, 8.35, bz2, BW + .4, .7, 10.4, [.4, .41, .4]);
    glow(x, 7.2, bz2 + 5.12, BW - 4, .35, .1, dim(RED, .7));
    for (const k of [7.6, 7.2]) put(GLOWS.ring, x + BW / 2 - 9, 8.9, bz2, k, 1, k, 0, 0, RED);
    if (!annex) {
      textSign('JINTEKI', x - BW / 2 + 11, 11.2, bz2 + 3, 16, 4, 0, RED);
      for (const s of [-1, 1]) prop('box', x - BW / 2 + 11 + s * 6, 9.7, bz2 + 2.8, .3, 2, .3, [.2, .2, .2]);
    }

    // Yards: rows of small clipped trees, benches, white lamps along the paths and a few children out late with a minder.

    for (let u = -W / 2 + 8; u < W / 2 - 6; u += 6) {
      if (Math.abs(u) < 9) continue;
      prop('cyl', x + u, 1, z - 2.6, .25, 2, .25, [.06, .04, .02]);
      prop('cone', x + u, 3.1, z - 2.6, 2.2, 3, 2.2, [.03, .09, .035]);
    }
    for (let u = -W / 2 + 10; u < W / 2 - 8; u += 14) {
      prop('cyl', x + u, 2.5, z + 12, .15, 5, .15, [.25, .25, .25]);
      glow(x + u, 5.2, z + 12, .9, .5, .9, COLD);
      pool(x + u, z + 12, 8, [.11, .12, .14]);
      prop('box', x + u + 3, .65, z + 10, 2, .4, .6, [.3, .3, .3]);
    }
    for (let k = 0; k < 6; k++) prop('cyl', x - 4 + (r() - .5) * 10, .75, kz + (r() - .5) * 6, .4, 1.1, .4, [.4, .38, .3]);
    prop('cyl', x + 6, 1.05, kz + 4, .5, 1.7, .5, [.4, .05, .04]);

    return { face, span: 120 };
  }

  return {
    qe_hospital: { at: [866.4, 1290.8], label: 'Quinde General Hospital', labelY: 172, minSide: 50, reach: 60, build: hospital },
    qe_orphanage: { at: [854.6, 1317.9], label: 'Yuki Matsuo Memorial Orphanage', labelY: 30, minSide: 55, reach: 60, build: orphanage },

    // The orphanage's second compound across the street: more dorms and the school's playing field.

    qe_orphanage_annex: { at: [848.9, 1330.8], minSide: 55, reach: 40, build: (x, z, w, d, st, r) => orphanage(x, z, w, d, st, r, true) },
  };
}
