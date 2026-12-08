// Landmarks of the Ecuadorian agriplexes north of Esmeraldas: the ring on the canon map (SotB p.151) as the band's
// produce hub, and one agricorp's fortified tower. Both stay dull so the band recedes at night.

const MAG = [.03, .025, .022], PANEL = [.16, .16, .17], STEEL = [.09, .09, .1], DARK = [.04, .04, .045];
const CYAN = [.5, .45, .35], FLOOD = [.5, .55, .6], GREEN = [.15, .45, .2], WARM = [.8, .62, .4];
const CROPS = [[.07, .14, .04], [.11, .13, .04], [.06, .11, .06], [.09, .12, .05]];
const dim = (rgb, k) => rgb.map(c => c * k);

export const kits = () => ({});

export function landmarks(H) {
  const { GLOWS, SKINS, beacon, bld, glow, pool, prop, put, textSign } = H;

  // A floodlight mast aimed inward, with its pool of light on the ground.

  const flood = (x, z, h, tx, tz) => {
    prop('cyl', x, h / 2, z, .3, h, .3, DARK);
    glow(x, h, z, 1.2, .5, 1.2, FLOOD);
    pool(x + (tx - x) * .25, z + (tz - z) * .25, 16, [.07, .09, .1]);
  };

  return {

    // The ring: twenty glass houses round a sorting hub. Conveyor spokes carry crates in from the ring,
    // and a fence of floodlight masts guards it.

    ag_ring: {
      at: [415, 150], free: [230, 230], label: 'Central de Abastos', area: 'Ecuadorian Agriplexes', labelY: 90,
      build(x0, z0, w, d, st, r) {
        const R = 85, n = 20, seg = 2 * Math.PI * R / n - 3;
        prop('cyl', 0, .1, 0, 2 * R + 30, .2, 2 * R + 30, [.045, .05, .04]);
        for (let k = 0; k < n; k++) {
          const a = k / n * Math.PI * 2, x = Math.cos(a) * R, z = Math.sin(a) * R, ry = -a - Math.PI / 2, h = 6 + r() * 2;
          prop('box', x, .3, z, seg + .4, .6, 16.4, [.06, .06, .06], ry);
          glow(x, .6 + h / 2, z, seg, h, 16, MAG.map(c => c * (.8 + .4 * r())), ry);
          glow(x, .6 + h + .2, z, seg, .12, .25, dim(MAG, 3), ry);
        }
        for (let k = 0; k < 6; k++) {
          const a = (k + .5) / 6 * Math.PI * 2, m = (24 + R - 9) / 2, len = R - 9 - 24;
          prop('box', Math.cos(a) * m, 4, Math.sin(a) * m, len, 2, 2.2, STEEL, -a);
          glow(Math.cos(a) * m, 5.1, Math.sin(a) * m, len, .15, .4, dim(CYAN, .5), -a);
        }

        // Curved test beds between the spokes, crate stacks round the hub.

        for (let k = 0; k < 6; k++) for (let rr = 34; rr < R - 14; rr += 5.5) {
          const a = k / 6 * Math.PI * 2, x = Math.cos(a) * rr, z = Math.sin(a) * rr, c = CROPS[(k + Math.round(rr)) % CROPS.length];
          prop('box', x, .4, z, rr * .75, .6, 3.4, c, -a - Math.PI / 2);
        }
        for (let k = 0; k < 14; k++) {
          const a = r() * Math.PI * 2, rr = 26 + r() * 5;
          prop('box', Math.cos(a) * rr, .7, Math.sin(a) * rr, 2.4, 1.4, 1.6, [.2, .16, .08], r() * 3);
        }
        const hub = { ...st, base: PANEL, win: WARM, grime: .1 };
        bld(0, 0, 44, 44, 8, { ...hub, win: CYAN }, r, { lit: .25, roof: false, skin: SKINS.bands, shape: 'cyl' });
        bld(0, 0, 30, 30, 46, hub, r, { y0: 8, lit: .12, roof: false, shape: 'cyl', skin: SKINS.fins });
        for (let y = 18; y < 54; y += 9) put(GLOWS.ring, 0, y, 0, 31, 1, 31, 0, 0, dim(MAG, .7));
        glow(0, 56, 0, 22, 3, 22, dim(MAG, .6));
        prop('box', 0, 62, 0, .6, 12, .6, DARK);
        beacon(0, 68.5, 0, r);
        for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2])
          textSign('CENTRAL DE ABASTOS', Math.sin(ry) * 22.4, 6, Math.cos(ry) * 22.4, 26, 3.2, ry, dim(GREEN, .9));
        for (let k = 0; k < 16; k++) {
          const a = k / 16 * Math.PI * 2, fr = R + 22;
          flood(Math.cos(a) * fr, Math.sin(a) * fr, 14, 0, 0);
        }
      },
    },

    // Nutri-Vista's agroplex: a 230 m grey tower banded in dim grow light, inside a walled yard with gun towers.

    ag_nutrivista: {
      at: [330, 290], free: [100, 100], label: 'Nutri-Vista Agroplex', area: 'Ecuadorian Agriplexes', labelY: 260,
      build(x0, z0, w, d, st, r) {
        const W = 34, D = 26, Ht = 220 + r() * 20, py = 10, ps = { ...st, base: PANEL, win: WARM, grime: .1 };
        prop('box', 0, .1, 0, 96, .2, 96, [.05, .05, .048]);
        bld(0, 0, 60, 46, py, { ...ps, win: FLOOD }, r, { lit: .2, roof: false, skin: SKINS.bands });
        bld(0, 0, W, D, Ht, ps, r, { y0: py, lit: .05, roof: false, skin: SKINS.fins });
        for (let y = py + 6, k = 0; y < py + Ht - 4; y += 3.2, k++) {
          const c = dim(MAG, k % 6 ? 1 : 2.5);
          glow(0, y, D / 2 + .15, W * .95, .35, .1, c);
          glow(0, y, -D / 2 - .15, W * .95, .35, .1, c);
          glow(W / 2 + .15, y, 0, .1, .35, D * .95, c);
          glow(-W / 2 - .15, y, 0, .1, .35, D * .95, c);
        }
        const top = py + Ht;
        prop('box', 0, top + 1, 0, W + 1, 2, D + 1, [.2, .2, .21]);
        glow(0, top + 3, 0, W * .8, 2, D * .8, dim(GREEN, .25));
        beacon(0, top + 6, 0, r);
        for (const ry of [0, Math.PI]) textSign('NUTRI-VISTA', 0, py + 14, Math.cos(ry) * (D / 2 + .3), 24, 5, ry, dim(GREEN, 1.1));

        // Yard wall and four gun towers with searchlights at the corners.

        for (const [sx, sz, len, rot] of [[0, 45, 90, 0], [0, -45, 90, 0], [45, 0, 90, Math.PI / 2], [-45, 0, 90, Math.PI / 2]])
          prop('box', sx, 1.6, sz, len, 3.2, .5, [.14, .14, .13], rot);
        for (const [sx, sz] of [[-45, -45], [45, -45], [-45, 45], [45, 45]]) {
          prop('box', sx, 5, sz, 3, 10, 3, STEEL);
          prop('box', sx, 10.6, sz, 4.4, 1.2, 4.4, DARK);
          glow(sx, 11.6, sz, .8, .5, .8, FLOOD);
          pool(sx * .7, sz * .7, 18, [.07, .09, .1]);
        }
      },
    },
  };
}
