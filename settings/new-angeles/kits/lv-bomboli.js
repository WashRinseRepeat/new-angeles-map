// Cerro Bombolí: the old viewpoint hill, now the stone base of a supertall that is still climbing.
// Four corner towers hold it up with arched skyways. Each corner carries an L-square deck in its own fad.
// The pre-Beanstalk Sanctuary of Our Lady of Bombolí sits in the hill's foot, under the Baroque deck.

import { trees } from './nature.js';

export const kits = () => ({});

const dim = (c, k) => c.map(v => v * k);

const ROCK = [.12, .105, .085], MOSS = [.02, .05, .026], LAWN = [.022, .055, .028], PAVE = [.1, .095, .088];
const MARBLE = [.3, .28, .25], CREAM = [.24, .21, .16], STEEL = [.1, .1, .11], CONC = [.12, .115, .11], GLASS = [.05, .07, .09];
const WARM = [1, .78, .5], ORANGE = [1.25, .72, .36], GOLD = [1.3, 1.05, .6], TEAL = [.3, 1.2, 1.4], ROSE = [1.2, .5, .9];
const RED = [2.2, .1, .05], WHITE = [1.6, 1.6, 1.5], CANDLE = [1.5, .9, .4];

export function landmarks(H) {
  const { GLOWS, SKINS, bld, glow, prop, put, pool, beam, beacon, textSign, flickerGlow } = H;

  return {
    lvb_bomboli: { at: [664, 872], label: 'Cerro Bombolí', minSide: 84, reach: 300, labelY: 470, build(x, z, w, d, st, r) {

      // Street-relative axes: u runs along the front street, v points toward it.

      const f = H.frame()?.front, [fx, fz] = f ? [f.x, f.z] : [0, 1];
      const alongX = Math.abs(fz) >= Math.abs(fx), sg = alongX ? Math.sign(fz) || 1 : Math.sign(fx) || 1;
      const Lu = alongX ? w : d, S = alongX ? d : w;
      const at = (u, v) => alongX ? [x + u, z + v * sg] : [x + v * sg, z + u];
      const p3 = (u, y, v) => { const [px, pz] = at(u, v); return [px, y, pz]; };
      const box = (u, v, lu, lv, y, h, rgb, kind = 'box') => { const [px, pz] = at(u, v); prop(kind, px, y + h / 2, pz, alongX ? lu : lv, h, alongX ? lv : lu, rgb); };
      const gl = (u, v, lu, lv, y, h, rgb) => { const [px, pz] = at(u, v); glow(px, y + h / 2, pz, alongX ? lu : lv, h, alongX ? lv : lu, rgb); };
      const ryFront = Math.atan2(...(alongX ? [0, sg] : [sg, 0]));
      const tree = (x, y, z, h, kind) => {
        const T = trees(), m = T?.[kind];
        if (!m) return prop('cone', x, y + h * .6, z, h * .5, h * .8, h * .5, [.015, .04, .02]);
        const k = 1.3 + r();
        put(m, x, y, z, h * .85, h, h * .85, r() * 6.3, 0, [.02 * k, .06 * k, .04 * k]);
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      };
      const lamp = (u, v, h = 4.5, y = 0) => { const [px, pz] = at(u, v); prop('cyl', px, y + h / 2, pz, .18, h, .18, [.05, .05, .05]); glow(px, y + h + .1, pz, .5, .3, .5, ORANGE); if (!y) pool(px, pz, 5, [.1, .06, .03]); };

      const v0 = -8, cu = 0, TW = 58;
      const stone = { ...st, base: CREAM, win: WARM, lit: .35, grime: .05, neon: 0 };
      const glass = { ...st, base: [.16, .18, .2], win: [.85, .92, 1], lit: .5, grime: 0, neon: 0 };

      // Ground: lawn over the block, a paved ring round the hill, lamps and cypresses on the edge.

      box(0, 0, Lu, S, 0, .2, LAWN);
      const [hx, hz] = at(cu, v0);
      prop('cyl', hx, .4, hz, Math.min(Lu, S) * .98, .2, Math.min(Lu, S) * .98, PAVE);
      for (let k = 0; k < 7; k++) { const u = (k / 6 - .5) * (Lu - 8); lamp(u, S / 2 - 1.5); lamp(u, -S / 2 + 1.5); }

      // The hill: rough rock terraces that step in as they climb, each crowned with moss, trees and path lights.

      const tiers = [[.9, 8], [.8, 8], [.72, 8]];
      let hy = 0;
      tiers.forEach(([k, th], i) => {
        const D = Math.min(Lu, S) * k;
        bld(hx, hz, D, D, th, { ...st, base: dim(ROCK, .85 + .1 * (i % 2)), win: WARM, lit: .22, grime: .3, neon: 0 }, r, { y0: hy, shape: 'cyl', roof: false, kibble: false, skin: SKINS.rubble });
        prop('cyl', hx, hy + th + .15, hz, D - 1.6, .3, D - 1.6, MOSS);
        hy += th;
        put(GLOWS.ring, hx, hy + .7, hz, D - 1.4, 1, D - 1.4, 0, 0, dim(ORANGE, .3));
        const n = 16 - 2 * i;
        for (let j = 0; j < n; j++) {
          const a = (j + .5 * i) / n * Math.PI * 2, rr = D / 2 - 2.2, px = hx + Math.cos(a) * rr, pz = hz + Math.sin(a) * rr;
          if (j % 2) tree(px, hy + .3, pz, 6 + 3 * r(), i ? 'cypress' : 'broad');
          else { prop('cyl', px, hy + 1.3, pz, .15, 2.6, .15, [.05, .05, .05]); glow(px, hy + 2.7, pz, .4, .25, .4, ORANGE); }
        }
      });
      const hillTop = hy;

      // The tower: octagonal stages with setbacks, gold rings at each setback and light ribs up the faces.
      // The two low stages are dimmer gridded glass, so the base reads as windows, not a tube of light.

      const stages = [[TW, 100], [TW * .83, 85], [TW * .66, 70], [TW * .5, 50], [TW * .36, 20]];
      let ty = hillTop;
      for (const [i, [sw, sh]] of stages.entries()) {
        const low = i < 2;
        bld(hx, hz, sw, sw, sh, low ? { ...glass, lit: .22 } : glass, r, { y0: ty, shape: 'oct', roof: false, skin: low ? SKINS.grid : SKINS.fins, glow: low ? .06 : .2 });
        ty += sh;
        prop('cyl', hx, ty + .6, hz, sw * 1.12 + 2, 1.2, sw * 1.12 + 2, STEEL);
        put(GLOWS.ring, hx, ty + 1.5, hz, sw * 1.12 + 3, 1, sw * 1.12 + 3, 0, 0, dim(GOLD, 1.3));
      }
      const top = ty;
      ty = hillTop;
      for (const [i, [sw, sh]] of stages.slice(0, 4).entries()) {
        for (let k = 0; k < 4; k += i < 2 ? 2 : 1) {
          const a = k * Math.PI / 2 + Math.PI / 4, rr = sw * .462 + .7;
          beam([hx + Math.cos(a) * rr, ty + 2, hz + Math.sin(a) * rr], [hx + Math.cos(a) * rr, ty + sh - 2, hz + Math.sin(a) * rr], i < 2 ? .6 : 1, dim(GOLD, i < 2 ? .45 : .9), 'glow');
        }
        ty += sh;
      }

      // Construction crown: a bare steel frame, half-clad floors, work lights, welding sparks and three lit cranes.

      const CW = TW * .36;
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + Math.PI / 4, rr = CW * .55;
        put(H.PROPS.lattice, hx + Math.cos(a) * rr, top + 40, hz + Math.sin(a) * rr, 2.4, 80, 2.4);
        beam([hx + Math.cos(a) * (rr + 1.6), top + 2, hz + Math.sin(a) * (rr + 1.6)], [hx + Math.cos(a) * (rr + 1.6), top + 80, hz + Math.sin(a) * (rr + 1.6)], 1, dim(WARM, 1.2), 'glow');
      }
      for (let k = 1; k <= 8; k++) {
        const y = top + k * 10, s = CW * 1.15;
        prop('box', hx, y, hz, s, .6, s, STEEL);
        if (k < 5) glow(hx, y + 4.6, hz, s - 3, 1, s - 3, dim(WARM, .8));
        if (k < 5) bld(hx, hz, s - 2, s - 2, 3.4, glass, r, { y0: y + .4, roof: false, kibble: false, skin: SKINS.curtain, lit: .25 });
        for (const [ox, oz] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) glow(hx + ox * (s / 2 + .3), y + 1, hz + oz * (s / 2 + .3), 1.2, 1.2, 1.2, dim(WHITE, 1.1));
      }
      for (let k = 0; k < 5; k++) flickerGlow(hx + (r() - .5) * CW, top + 12 + r() * 40, hz + (r() - .5) * CW, 1, 1, 1, [2.4, 1.9, 1.2], r);
      const cranes = [[1, 1, 100, 0], [-1, 1, 92, 1.9], [0, -1, 112, 4.1]];
      for (const [ox, oz, ch, ang] of cranes) {
        const mx = hx + ox * CW * .3, mz = hz + oz * CW * .3, y1 = top + ch;
        put(H.PROPS.lattice, mx, top + ch / 2, mz, 2.4, ch, 2.4);
        prop('box', mx, y1 + 1.5, mz, 3, 3, 3, [.6, .45, .08]);
        glow(mx, y1 + 1.5, mz + 1.6, 1.6, 1, .2, dim(WARM, .9));
        const jx = Math.cos(ang), jz = Math.sin(ang), jib = 58, cj = 18;
        beam([mx - jx * cj, y1 + 3.5, mz - jz * cj], [mx + jx * jib, y1 + 3.5, mz + jz * jib], 1.6, [.55, .42, .08]);
        prop('box', mx - jx * (cj - 2), y1 + 1.6, mz - jz * (cj - 2), 4, 3, 4, CONC);
        beam([mx, y1 + 9, mz], [mx + jx * jib * .6, y1 + 4.3, mz + jz * jib * .6], .2, STEEL);
        beam([mx, y1 + 9, mz], [mx - jx * cj, y1 + 4.3, mz - jz * cj], .2, STEEL);
        prop('box', mx, y1 + 6.5, mz, .9, 5, .9, STEEL);
        beam([mx + jx * jib * .7, y1 + 2.6, mz + jz * jib * .7], [mx + jx * jib * .7, y1 - 30, mz + jz * jib * .7], .3, [.2, .2, .2]);
        prop('box', mx + jx * jib * .7, y1 - 31, mz + jz * jib * .7, 4, 2, 2, [.12, .1, .05]);
        beam([mx - jx * cj, y1 + 2.4, mz - jz * cj], [mx + jx * jib, y1 + 2.4, mz + jz * jib], .9, dim(WARM, 1.1), 'glow');
        for (let t = 0; t <= 1; t += .25) glow(mx + jx * jib * t, y1 + 4.6, mz + jz * jib * t, 1.2, .8, 1.2, t % .5 ? dim(WHITE, .9) : dim(RED, 1));
        put(GLOWS.sphere, mx, y1 + 11, mz, 4, 4, 4, 0, 0, RED);
        beacon(mx + jx * jib, y1 + 5, mz + jz * jib, r);
        beacon(mx, y1 + 9.6, mz, r);
        flickerGlow(mx + jx * jib, y1 + 6.2, mz + jz * jib, 3, 3, 3, dim(WHITE, 1.4), r);
      }

      // Corner towers in four fads, each with an L-square deck at its foot and arched skyways to the main tower.
      // Front-left and front-right are the faux-Baroque renovations; the back pair are a holo-glass and a garden fad.

      const cu0 = Lu / 2 - 8, cv0 = S / 2 - 8, CS = 13;
      const fads = [
        { su: -1, sv: 1, h: 120, deck: 14, base: CREAM, win: WARM, line: GOLD, floor: MARBLE, baroque: true },
        { su: 1, sv: 1, h: 150, deck: 14, base: [.22, .19, .15], win: WARM, line: dim(GOLD, .8), floor: MARBLE, baroque: true },
        { su: -1, sv: -1, h: 175, deck: 34, base: [.05, .06, .075], win: [.6, .95, 1.1], line: TEAL, floor: GLASS, holo: true },
        { su: 1, sv: -1, h: 135, deck: 24, base: [.16, .17, .15], win: [1, .82, .6], line: ROSE, floor: [.04, .08, .045], garden: true },
      ];
      for (const F of fads) {
        const pu = F.su * cu0, pv = F.sv * cv0, [px, pz] = at(pu, pv);
        const fst = { ...st, base: F.base, win: F.win, lit: .45, grime: 0, neon: 0 };
        bld(px, pz, CS, CS, F.h, fst, r, { shape: F.holo ? 'oct' : 'box', roof: false, kibble: false, skin: F.baroque ? SKINS.quoins : F.holo ? SKINS.curtain : SKINS.bands, glow: .3 });
        prop('box', px, F.h + .5, pz, CS + 1.5, 1, CS + 1.5, F.baroque ? MARBLE : STEEL);
        if (F.baroque) {

          // Carved portal on the street face: a lit arched door in a marble frame under a broken pediment.

          const fvv = pv + CS / 2;
          box(pu, fvv + .4, 5.4, .8, 0, 7.4, MARBLE);
          gl(pu, fvv + .95, 3, .2, .4, 5.2, dim(WARM, .9));
          box(pu, fvv + .7, 7, 1.4, 7.4, 1, MARBLE);
          for (const s of [-1, 1]) { box(pu + s * 3.2, fvv + .9, .9, .9, 0, 7.4, CREAM, 'cyl'); box(pu + s * 2.2, fvv + .7, 2.6, 1.2, 8.4, .9, MARBLE); }
          put(GLOWS.sphere, ...p3(pu, 9.4, fvv + 1), .9, .9, .9, 0, 0, dim(GOLD, .9));
          bld(px, pz, CS * .6, CS * .6, 14, fst, r, { y0: F.h + 1, shape: 'oct', roof: false, kibble: false, skin: SKINS.quoins });
          bld(px, pz, CS * .62, CS * .62, 10, { ...fst, base: dim(GOLD, .12) }, r, { y0: F.h + 15, shape: 'pyr', roof: false, lit: 0 });
          glow(px, F.h + 26.5, pz, .8, 2, .8, GOLD);
        } else {
          gl(pu, pv, CS + .4, CS + .4, F.h - 1.2, .4, dim(F.line, .8));
          beacon(px, F.h + 2, pz, r);
        }

        // The L-square: two deck arms along the block edges, on columns, with a lit rim and the fad's dressing.

        const y = F.deck, arm = cu0 - 10, armV = S * .42, aw = 11;
        const arms = [[pu - F.su * arm / 2, pv, arm, aw], [pu, pv - F.sv * armV / 2, aw, armV]];
        for (const [au, av, lu, lv] of arms) {
          box(au, av, lu, lv, y - 1.2, 1.2, F.floor);
          if (F.baroque) { pool(...at(au, av), Math.max(lu, lv) * .45, [.1, .06, .03]); gl(au, av, lu - 2, lv - 2, y - 1.5, .2, dim(WARM, .25)); }
          gl(au, av + F.sv * (lv / 2 + .15), lu, .2, y - .9, .3, dim(F.line, .5));
          gl(au + F.su * (lu / 2 + .15), av, .2, lv, y - .9, .3, dim(F.line, .5));
          const n = Math.max(2, Math.round(Math.max(lu, lv) / 9));
          for (let k = 0; k <= n; k++) {
            const t = k / n - .5, cu = lu > lv ? au + t * (lu - 3) : au, cv = lu > lv ? av : av + t * (lv - 3);
            const [qx, qz] = at(cu + F.su * (lu > lv ? 0 : lu / 2 - 1.5), cv + F.sv * (lu > lv ? lv / 2 - 1.5 : 0));
            prop(F.baroque ? 'cyl' : 'box', qx, (y - 1.2) / 2, qz, F.baroque ? 1.6 : 1.1, y - 1.2, F.baroque ? 1.6 : 1.1, F.baroque ? MARBLE : CONC);
            if (F.baroque) { prop('box', qx, y - 1.6, qz, 2.4, .8, 2.4, MARBLE); prop('box', qx, y + .6, qz, .5, 1.2, .5, CREAM); }
            if (F.holo) put(GLOWS.sphere, qx, y + 1.2, qz, .8, .8, .8, 0, 0, dim(TEAL, .9));
            if (F.garden) tree(qx, y, qz, 5, 'broad');
            else { prop('cyl', qx, y + 2.2, qz, .14, 4.4, .14, [.05, .05, .05]); glow(qx, y + 4.5, qz, .5, .3, .5, F.baroque ? CANDLE : dim(F.line, .7)); }
          }
        }
        if (F.holo) {
          const [ox, oz] = at(pu - F.su * arm * .55, pv);
          put(GLOWS.ring, ox, y + 6, oz, 9, 1, 9, 0, 0, dim(TEAL, 1));
          put(GLOWS.ring, ox, y + 9, oz, 6, 1, 6, 0, 0, dim(ROSE, .9));
        }
        if (F.garden) for (let k = 0; k < 4; k++) { const [ox, oz] = at(pu - F.su * (6 + k * 7), pv - F.sv * 2); glow(ox, y + .1, oz, 4, .1, 4, dim(ROSE, .12)); }

        // Arched skyways: two per corner, springing from the tower's flanks and curving down onto the corner tower.

        const dx = px - hx, dz = pz - hz, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, lx = -uz, lz = ux;
        const r0 = TW * .5 * .462 + 1, r1 = L - CS * .5;
        for (const [hp, ht, t] of [[F.h - 6, F.h + 110, 6], [F.h * .55, F.h * .55 + 70, 4.5]]) {
          const n = 14, pts = [];
          for (let k = 0; k <= n; k++) {
            const th = k / n * Math.PI / 2, rr = r0 + (r1 - r0) * Math.cos(th), yy = hp + (ht - hp) * Math.sin(th);
            pts.push([hx + ux * rr, yy, hz + uz * rr]);
          }
          pts.reverse();
          for (let k = 0; k < n; k++) {
            const a = pts[k], b = pts[k + 1];
            beam(a, b, t, dim(STEEL, 1.3));
            beam([a[0], a[1] + t / 2 + .3, a[2]], [b[0], b[1] + t / 2 + .3, b[2]], .6, dim(F.line, 1.2), 'glow');
            for (const s of [-1, 1]) beam([a[0] + lx * s * (t / 2 + .3), a[1], a[2] + lz * s * (t / 2 + .3)], [b[0] + lx * s * (t / 2 + .3), b[1], b[2] + lz * s * (t / 2 + .3)], .8, dim(F.line, .9), 'glow');
          }
        }
      }

      // The sanctuary at the hill's foot: a white chapel with a bell gable and the Virgin in a lit niche,
      // set back under the Baroque decks between heavy support piers, the Order of Sol's gold sun above the door.

      const sv = S / 2 - 14, chap = { ...st, base: [.3, .29, .27], win: CANDLE, lit: .6, grime: .1, neon: 0 }, fv = sv + 4.5;
      const [sx, sz] = at(0, sv);
      bld(sx, sz, alongX ? 13 : 9, alongX ? 9 : 13, 12, chap, r, { roof: false, kibble: false, skin: SKINS.plaster });
      bld(sx, sz, 9.6, 13.6, 4, { ...chap, base: [.2, .08, .04] }, r, { y0: 12, shape: 'gable', ry: alongX ? Math.PI / 2 : 0, roof: false, lit: 0, skin: SKINS.tile });

      // Bell gable over the front, door, the Virgin's niche and the gold sun of the Order of Sol.

      box(0, fv - .3, 6, .8, 12, 6.8, [.3, .29, .27]);
      box(0, fv - .3, 6.6, 1.2, 18.6, .6, MARBLE);
      gl(0, fv + .25, 1.8, .1, 14.6, 2.6, dim(CANDLE, .7));
      box(0, fv + .3, 3.2, .4, 4.4, .5, MARBLE);
      gl(0, fv + .15, 2.4, .1, .1, 4.3, dim(CANDLE, .9));
      box(0, fv + .5, 2.6, 1, 5.2, 3.4, MARBLE);
      const [vx, vz] = at(0, fv + 1.2);
      put(GLOWS.sphere, vx, 6.4, vz, .8, 2, .6, 0, 0, [.55, .75, 1.4]);
      put(GLOWS.sphere, vx, 7.75, vz, .5, .55, .5, 0, 0, dim(WHITE, .9));
      put(GLOWS.ring, vx, 7.8, vz, 1.4, 1, 1.4, ryFront, Math.PI / 2, dim(GOLD, 1.2));
      put(GLOWS.ring, ...p3(0, 10.3, fv + .2), 2.8, 1, 2.8, ryFront, Math.PI / 2, dim(GOLD, 1.3));
      put(GLOWS.sphere, ...p3(0, 10.3, fv + .2), 1.4, 1.4, .2, ryFront, 0, dim(GOLD, 1.1));
      for (let k = 0; k < 3; k++) box(0, fv + 1.2 + k, 7 - k, 1, 0, .9 - k * .3, PAVE);
      for (let k = 0; k < 6; k++) { const [ccx, ccz] = at(-4 + k * 1.6, fv + 4.4); flickerGlow(ccx, .55, ccz, .2, .5, .2, CANDLE, r, .7); }
      pool(...at(0, fv + 5), 9, [.12, .07, .03]);

      // Concrete piers carry the decks beside the shrine. The name stands on the left deck's front edge.

      for (const s of [-1, 1]) { box(s * 11, sv - 1, 3.4, 3.4, 0, 12.6, CONC); lamp(s * 6, fv + 6); }
      textSign('CERRO BOMBOLI', ...p3(-20, 16, cv0 + 5.6), 15, 2.2, ryFront, dim(GOLD, .9));

      return { face: alongX ? [0, sg] : [sg, 0] };
    } },
  };
}
