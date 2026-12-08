// Apogee Arcology: a stepped 350 m condo arcology at the inland head of Eat Row in the Streets and the landmark of
// Esmeraldas. It spans its block and the streets round it. Its terraces step back toward the coast, each with a garden,
// string lights and umbrellas, and two deep sky gardens break the climb. A sky gate on the roof carries its name.
// A lit gate in its base opens onto a forecourt of food stalls, and Eat Row runs on from there to the beach.

export const kits = () => ({});

const ESM = { base: [.13, .11, .1], win: [1, .76, .45], street: [1, .58, .25],
  signs: [[.3, .8, 1.8], [1.6, .55, .15], [.4, 1.5, .5], [1.5, .3, .9]] };
const WARM = [1.3, .72, .32], FOOD = [1.5, .6, .18], DARK = [.04, .04, .045], CONC = [.08, .072, .065], RUST = [.13, .055, .03];
const LEAF = [.03, .1, .035], SOIL = [.08, .06, .03], GREEN = [.1, .34, .12];
const AWN = [[.24, .05, .04], [.04, .1, .22], [.22, .16, .03], [.04, .15, .08], [.18, .05, .13]];
const PAINT = [[.2, .12, .09], [.19, .16, .07], [.18, .09, .07], [.16, .15, .13]];
const STALLS = ['CEVICHE', 'ENCEBOLLADO', 'BOLONES', 'EMPANADAS', 'JUGOS', 'TACOS 24H', 'PAN DE YUCA', 'NOODLES', 'MARISCOS', 'CERVEZA'];

const pick = (r, a) => a[Math.floor(r() * a.length)];
const dim = (rgb, k) => rgb.map(c => c * k);

export function landmarks(H) {
  const { SKINS, GLOWS, beacon, bld, flickerGlow, glow, prop, put, stringLights, textSign } = H;
  const pool = (x, z, rad, rgb) => H.pool?.(x, z, rad, rgb);
  const puff = (x, y, z, rad, rgb) => H.puff?.(x, y, z, rad, rgb);

  return {
    ea_apogee: {
      at: [297.1, 533.2], free: [120, 90, -1], claim: true, label: 'Apogee Arcology', labelY: 425, hush: 450,
      build(x, z, w, d, st0, r) {
        const st = st0.signs ? st0 : { ...st0, ...ESM };

        // The front faces the coast, down Eat Row. u runs along the front, v back from the site's front edge.

        const F = H.frame(), lx = -(F?.c ?? 0), lz = -(F?.s ?? -1);
        const nx = Math.abs(lx) > Math.abs(lz) ? Math.sign(lx) : 0, nz = nx ? 0 : Math.sign(lz);
        const L = nx ? d : w, S = nx ? w : d, ry = Math.atan2(nx, nz);
        const at = (u, v) => nx ? [x + nx * (S / 2 - v), z + u] : [x + u, z + nz * (S / 2 - v)];
        const box = (len, dep) => nx ? [dep, len] : [len, dep];
        const bar = (len, dep, h) => nx ? [dep, h, len] : [len, h, dep];
        const p3 = (u, v, y) => { const [px, pz] = at(u, v); return [px, y, pz]; };

        // Volumes as [u, v, length, depth, y0, height] in the front frame.

        const vol = (u, v, l, dp, y0, h, style, opt = {}) => {
          const [cx, cz] = at(u, v), [sx, sz] = box(l, dp);
          bld(cx, cz, sx, sz, h, style, r, { y0, roof: false, ...opt });
        };
        const paint = k => ({ ...st, base: PAINT[k % PAINT.length].map((c, i) => c * .6 + st.base[i] * .5), lit: .42 + .08 * r() });

        // Forecourt paving and the podium. The podium leaves a 24 m gate in its middle, under a lintel.

        const fc = 12, pv = S - fc, ph = 16, gw = 24, gd = 16;
        const [qx, qz] = at(0, fc / 2), [qsx, qsz] = box(L, fc);
        prop('box', qx, .1, qz, qsx, .2, qsz, CONC);
        const wing = (L - gw) / 2;
        for (const su of [-1, 1]) vol(su * (gw / 2 + wing / 2), fc + pv / 2, wing - 1, pv - 1, 0, ph, { ...st, lit: .5 }, { skin: SKINS.bands, kibble: false });
        vol(0, fc + gd + .5 + (pv - gd - 2) / 2, gw + 2, pv - gd - 2, 0, ph, { ...st, lit: .5 }, { skin: SKINS.bands, kibble: false });
        const [lix, liz] = at(0, fc + gd / 2);
        prop('box', lix, ph - 1.85, liz, ...bar(gw + 2, gd, 4.3), [.1, .085, .075]);

        // The gate's back wall: a row of lit food halls, each with its painted name, under a dim upper wall.

        for (let k = 0; k < 4; k++) {
          const u = -gw / 2 + 1 + (k + .5) * (gw - 2) / 4, [bx, bz] = at(u, fc + gd + .3), [tx, tz] = at(u, fc + gd + .05);
          glow(bx, 2.2, bz, ...bar((gw - 2) / 4 - 1.2, .2, 3.6), dim(k % 2 ? FOOD : WARM, .35 + .2 * r()));
          textSign(pick(r, STALLS), tx, 5, tz, 4.4, 1.1, ry, dim(pick(r, st.signs), .8));
        }
        const [bwx, bwz] = at(0, fc + gd + .4);
        glow(bwx, 8.5, bwz, ...bar(gw - 2, .1, 3), dim(WARM, .12));
        glow(lix, ph - 4.15, liz, ...bar(gw - 1, gd - 1, .1), dim(WARM, .3));
        stringLights(p3(-gw / 2 + 1, fc + 1, 11), p3(gw / 2 - 1, fc + gd - 2, 11), 1.2, 12, WARM);
        stringLights(p3(gw / 2 - 1, fc + 1, 11), p3(-gw / 2 + 1, fc + gd - 2, 11), 1.2, 12, dim(FOOD, .8));

        // The gate sign names the street it opens onto.

        const [gsx, gsz] = at(0, fc - .35);
        textSign('EAT ROW', gsx, ph - 2, gsz, 18, 3.6, ry, dim(FOOD, 1.1));
        flickerGlow(gsx, ph - 4.2, gsz, ...bar(18, .15, .15), dim(FOOD, .9), r);

        // Shop fronts with awnings on the podium wings and the sides.

        const shopRow = (u0, u1, v, face) => {
          for (let u = u0; u < u1 - 3;) {
            const uw = Math.min(u1 - u, 4 + r() * 4), c = u + uw / 2;
            if (r() < .85) {
              const [gx, gz] = at(c, v + .35 * face), [sx, sz] = box(uw * .85, .25);
              glow(gx, 1.5, gz, sx, 2.6, sz, dim(r() < .7 ? WARM : pick(r, st.signs), .3 + .45 * r()));
              const [ax, az] = at(c, v - .5 * face), [bx, bz] = box(uw * .95, 2);
              prop('box', ax, 3.2, az, bx, .12, bz, pick(r, AWN));
            }
            u += uw;
          }
        };
        shopRow(-L / 2 + 1.5, -gw / 2 - .5, fc, 1);
        shopRow(gw / 2 + .5, L / 2 - 1.5, fc, 1);

        // Food stalls in the forecourt and inside the gate: canopies, counters, steam and painted names.

        for (const row of [3.5, 8]) for (let u = -L / 2 + 3; u < L / 2 - 3; u += 4.2 + r() * .8) {
          if (Math.abs(u) < 4 && row > 5) continue;
          const [sx, sz] = at(u, row), [cx, cz] = box(3.2, 2.6);
          prop('box', sx, .75, sz, ...(nx ? [2.4, 1.1, 2.8] : [2.8, 1.1, 2.4]), [.12, .09, .06]);
          prop('box', sx, 2.9, sz, cx, .15, cz, pick(r, AWN));
          const [fx, fz] = at(u, row - 1.32);
          glow(fx, 1, fz, ...bar(2.4, .1, .45), dim(r() < .6 ? FOOD : WARM, .4 + .25 * r()));
          glow(sx, 2.7, sz, ...bar(2.6, 2, .08), dim(WARM, .22));
          if (r() < .5) { const [tx, tz] = at(u, row - 1.4); textSign(pick(r, STALLS), tx, 3.5, tz, 3, .75, ry, dim(pick(r, st.signs), .8)); }
          if (r() < .45) puff(sx, 4.5 + r() * 2, sz, 1.4 + r(), [.16, .14, .12]);
        }
        for (const v of [fc + 4, fc + 9, fc + 13]) for (const su of [-1, 1]) {
          const [sx, sz] = at(su * (gw / 2 - 3), v);
          prop('box', sx, .75, sz, 2.6, 1.1, 2.6, [.12, .09, .06]);
          flickerGlow(sx, 1.5, sz, 1.6, .3, 1.6, FOOD, r, .7);
        }
        for (let k = 0; k < 5; k++) {
          const u0 = -L / 2 + L * k / 5, u1 = u0 + L / 5;
          stringLights(p3(u0 + 1, fc - .5, 6), p3(u1 - 1, -6, 5.5), 1, 7, r() < .6 ? WARM : dim(pick(r, st.signs), .7));
        }
        const [px, pz] = at(0, fc / 2);
        pool(px, pz, L * .5, [.13, .07, .03]);
        pool(...at(0, -8), L * .35, [.09, .05, .02]);

        // Stepped tiers. The front steps back hardest, toward the coast, and every third step is a deep sky garden.
        // The sides step evenly and the back rises sheer, so from the side the arcology reads as a sawtooth.

        const TH = [38, 36, 36, 34, 34, 34, 32, 32, 30, 30], SKY = [3, 6], du = L * .029, dv = S * .047;
        const tops = [];
        let y = ph, vf = fc + 4, si = 2;
        for (let k = 0; k < TH.length; k++) {
          const sky = SKY.includes(k);
          if (k) { vf += sky ? dv * 2.3 : dv; si += sky ? du * 1.6 : du; }
          const vb = S - 2, len = L - 2 * si, dep = vb - vf, vc = (vf + vb) / 2;
          vol(0, vc, len, dep, y, TH[k], paint(k), { skin: SKINS.bands, kibble: false });
          const yt = y + TH[k];
          tops.push({ vf, vb, len, dep, vc, y0: y, yt });

          // Balcony ledges across the front face, and a warm lit edge under each terrace lip.

          for (let yy = y + 3.2; yy < yt - 1; yy += 6.4) { const [bx, bz] = at(0, vf - .55); prop('box', bx, yy, bz, ...bar(len + .4, 1.2, .25), [.14, .13, .12]); }
          const [ex, ez] = at(0, vf - .35);
          glow(ex, yt - .8, ez, ...bar(len, .2, .9), dim(WARM, .95));
          for (const su of [-1, 1]) { const [sx, sz] = at(su * (len / 2 + .35), vc); glow(sx, yt - .8, sz, ...bar(.2, dep, .9), dim(WARM, .8)); }

          // Above a sky garden the tier opens in a lit lobby storey across its whole front.

          if (sky) {
            const [lx2, lz2] = at(0, vf - .3);
            glow(lx2, y + 2.6, lz2, ...bar(len - 2, .2, 4.2), dim(WARM, .7));
            for (const su of [-1, 1]) { const [sx, sz] = at(su * (len / 2 + .3), vc); glow(sx, y + 2.6, sz, ...bar(.2, dep - 2, 4.2), dim(WARM, .55)); }
          }
          y = yt;
        }

        // Terrace gardens on each exposed step: a planter lip, beds, small trees, lit doors along the wall behind,
        // string lights and umbrellas. The sky gardens get twice the trees and a pool of light.

        for (let k = 0; k + 1 < tops.length; k++) {
          const t = tops[k], n = tops[k + 1], yt = t.yt, sd = n.vf - t.vf, mid = t.vf + sd / 2, sky = SKY.includes(k + 1);
          const [dx, dz] = at(0, mid), [dsx, dsz] = box(t.len - 1, sd - 1);
          prop('box', dx, yt + .1, dz, dsx, .1, dsz, [.17, .08, .05].map(c => c * (.8 + .4 * r())));
          const [px, pz] = at(0, t.vf + .8), [bx, bz] = box(t.len * .95, 1.1), bare = !sky && r() < .25;
          prop('box', px, yt + .5, pz, bx, .9, bz, bare ? SOIL : LEAF.map(c => c * (.8 + .5 * r())));
          if (!bare) glow(px, yt + 1.07, pz, bx * .97, .08, bz * .97, GREEN);
          for (const su of [-1, 1]) {
            const [sx, sz] = at(su * (t.len / 2 - .8), (t.vf + t.vb) / 2 + 1), [sbx, sbz] = box(1.1, t.vb - t.vf - 4);
            prop('box', sx, yt + .45, sz, sbx, .8, sbz, LEAF.map(c => c * (.7 + .5 * r())));
            if (r() < .7) glow(sx, yt + .92, sz, sbx * .9, .08, sbz * .97, GREEN);
          }
          for (let u = -n.len / 2 + 2; u < n.len / 2 - 3; u += 3.5 + r() * 3) {
            if (r() < .35) continue;
            const [gx, gz] = at(u + 1, n.vf - .3);
            glow(gx, yt + 1.4, gz, ...bar(1.6 + r() * 1.5, .15, 2.4), dim(r() < .8 ? WARM : pick(r, st.signs), .35 + .35 * r()));
          }
          for (let q = sky ? 12 : 6; q > 0; q--) {
            const [gx, gz] = at((r() - .5) * (t.len - 8), mid + (r() - .5) * (sd - 3)), [gsx, gsz] = box(3 + r() * 4, 2 + r() * 1.5);
            const bh = .6 + .4 * r();
            prop('box', gx, yt + .05 + bh / 2, gz, gsx, bh, gsz, r() < .2 ? SOIL : LEAF.map(c => c * (.7 + .6 * r())));
          }
          for (let q = (sky ? 9 : 3) + Math.floor(r() * 3); q > 0; q--) {
            const [tx, tz] = at((r() - .5) * (t.len - 6), t.vf + 1.5 + r() * Math.max(sd - 3.5, .5)), th = 3 + r() * (sky ? 4 : 2);
            prop('cyl', tx, yt + th / 2, tz, .25, th, .25, [.06, .04, .03]);
            prop('cone', tx, yt + th + 1, tz, 2.8, 3, 2.8, LEAF.map(c => c * (.8 + .5 * r())));
          }
          stringLights(p3(-t.len / 2 + 1, mid, yt + 3), p3(t.len / 2 - 1, mid, yt + 3), .5, Math.round(t.len / 2.5), r() < .7 ? WARM : dim(pick(r, st.signs), .7));

          // The side steps are narrow walks with a light string down their length.

          for (const su of [-1, 1]) {
            const uo = su * (n.len / 2 + (t.len - n.len) / 4);
            stringLights(p3(uo, n.vf + 1, yt + 2.6), p3(uo, n.vb - 1, yt + 2.6), .4, Math.round(n.dep / 3), dim(WARM, .8));
          }
          if (sky) pool(...at(0, mid), t.len * .35, [.1, .06, .03]);
          if (sky || r() < .5) for (let q = Math.floor(t.len / 9); q > 0; q--) {
            const [ux, uz] = at((r() - .5) * (t.len - 4), mid + .5);
            prop('cyl', ux, yt + 1.1, uz, .1, 2.2, .1, DARK);
            prop('cone', ux, yt + 2.45, uz, 2.8, .6, 2.8, pick(r, AWN));
          }
        }

        // A lit atrium seam up the middle of the front, from the gate to the top tier.

        for (const t of tops) { const [sx, sz] = at(0, t.vf - .3); glow(sx, (t.y0 + t.yt) / 2, sz, ...bar(1.6, .2, t.yt - t.y0 - 4), dim(WARM, .55)); }

        // Crown: a sky gate. Two lift shafts rise from the top tier's sides and carry a lintel with the name, an echo
        // of the Eat Row gate at the foot. A glasshouse and a pergola of lights stand on the roof between them.

        const top = tops[tops.length - 1], yc = top.yt, cw = 5, cd = Math.min(10, top.dep - 4), gh = 44;
        const cuA = top.len / 2 - cw / 2 - .5, yl = yc + gh - 7;
        for (const su of [-1, 1]) {
          vol(su * cuA, top.vc, cw, cd, yc - 60, gh + 60, { ...st, base: [.2, .1, .07], lit: .05 }, { skin: SKINS.sparse, kibble: false });
          for (const fv of [1, -1]) {
            const [kx, kz] = at(su * cuA, top.vc - fv * (cd / 2 + .25));
            glow(kx, yc + (gh - 8) / 2, kz, ...bar(.8, .2, gh - 10), dim(FOOD, .6));
          }
        }
        const [lx3, lz3] = at(0, top.vc);
        prop('box', lx3, yl + 3.5, lz3, ...bar(top.len - 2 * cw - .6, cd - .8, 7), [.1, .085, .075]);
        glow(lx3, yl - .1, lz3, ...bar(top.len - 2 * cw - 1.5, cd - 1.6, .1), dim(WARM, .45));
        for (const fv of [1, -1]) for (const yy of [yl + .6, yl + 6.4]) {
          const [gx, gz] = at(0, top.vc - fv * ((cd - .8) / 2 + .15));
          glow(gx, yy, gz, ...bar(top.len - 2 * cw - 1.5, .2, .4), dim(WARM, 1.1));
        }
        const sw = Math.min(top.len - 2 * cw - 4, 26), sh = Math.min(sw / 4.5, 5.6);
        for (const fv of [1, -1]) {
          const [sx, sz] = at(0, top.vc - fv * ((cd - .8) / 2 + .2));
          textSign('APOGEE', sx, yl + 3.5, sz, sw, sh, ry + (fv > 0 ? 0 : Math.PI), dim(FOOD, 1.15));
        }
        const [ptx, ptz] = box(top.len - 4, top.dep - 4), [cx, cz] = at(0, top.vc);
        prop('box', cx, yc + .15, cz, ptx, .2, ptz, [.07, .06, .05]);
        for (let q = 0; q < 4; q++) {
          const v = top.vf + 3 + q * (top.dep - 6) / 3;
          stringLights(p3(-cuA + cw / 2 + 1, v, yc + 5), p3(cuA - cw / 2 - 1, v, yc + 5), .4, 9, WARM);
        }
        const gl = Math.min(top.len - 2 * cw - 6, top.dep - 6) * .7;
        bld(cx, cz, gl, gl, gl * .6, { ...st, base: [.05, .08, .06], win: [.6, 1.1, .5], lit: .75 }, r, { y0: yc + .3, shape: 'pyr', skin: SKINS.curtain, roof: false });
        put(GLOWS.sphere, cx, yc + gl * .2, cz, gl * .35, gl * .2, gl * .35, 0, 0, dim(GREEN, 1.4));
        put(GLOWS.ring, cx, yl + 9, cz, top.len * .8, 1, top.len * .8, 0, 0, dim(WARM, .9));
        prop('cyl', cx, yl + 7 + 9, cz, .5, 18, .5, [.15, .15, .15]);
        beacon(cx, yl + 25.5, cz, r);

        return { face: [nx, nz], span: 220 };
      },
    },
  };
}
