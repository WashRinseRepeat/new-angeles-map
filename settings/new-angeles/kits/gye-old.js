// Guayaquil landmarks of wave 1: the skeleton towers beyond the Daule and the Torre Morisca on the old malecón.

import { groundAt, lakeLevel } from '../../../engine/relief.js';

const pick = (r, a) => a[Math.floor(r() * a.length)];
const dim = (rgb, f) => rgb.map(c => c * f);
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

const FIRE = [1.7, .62, .14], TUNG = [1, .6, .3], SMOG = [.07, .06, .055], RUST = [.2, .085, .04], STEEL = [.08, .075, .07];
const RAW = [.055, .052, .048], SLAB = [.07, .066, .06], WOOD = [.09, .06, .035];
const TARP = [[.05, .09, .2], [.2, .07, .04], [.05, .14, .1], [.2, .16, .05], [.1, .1, .1], [.18, .06, .12]];
const JUNK = [[.1, .06, .04], [.07, .07, .08], [.12, .09, .05], [.05, .06, .05], [.14, .05, .04]];

export const kits = () => ({});

export function landmarks(H) {
  const { GLOWS, prop, glow, put, puff, pool, beam, textSign, flickerGlow, stringLights } = H;

  // Barrel or room fire: a flickering ember and a smoke puff. On the ground it also lights a pool.

  const fire = (x, y, z, r, s = 1) => {
    flickerGlow(x, y, z, .9 * s, 1.1 * s, .9 * s, dim(FIRE, .7 + .4 * r()), r);
    if (y < 2) pool(x, z, 5 * s, [.12, .05, .01]);
    if (r() < .5) puff(x, y + 3 * s, z, 2 + 2 * s, SMOG);
  };

  // Laundry on a line between two local points.

  const laundry = (a, b, r) => {
    beam(a, b, .05, [.06, .06, .06]);
    for (let k = 1 + Math.floor(r() * 3); k > 0; k--) {
      const t = .15 + r() * .7;
      prop('box', a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - .5, a[2] + (b[2] - a[2]) * t, .06, .9, 1.2, pick(r, TARP), Math.atan2(b[0] - a[0], b[2] - a[2]));
    }
  };

  // The Waterways' west bank, smoothed the way render.js draws it. bankX(Z) is the drawn water edge on row Z.

  let SHORE;
  const bankX = Z => {
    if (SHORE === undefined) {
      let p = (H.CITY.water ?? []).find(w => w.name === 'The Waterways')?.poly ?? null;
      for (let k = 0; p && k < 3; k++) {
        const q = p;
        p = q.flatMap((a, i) => { const b = q[(i + 1) % q.length]; return [[a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]]; });
      }
      SHORE = p;
    }
    if (!SHORE) return null;
    const xs = [];
    for (let i = 0, j = SHORE.length - 1; i < SHORE.length; j = i++) {
      const [ax, az] = SHORE[j], [bx, bz] = SHORE[i];
      if ((az > Z) !== (bz > Z)) xs.push(ax + (Z - az) * (bx - ax) / (bz - az));
    }
    return xs.length >= 2 ? Math.min(...xs) : null;
  };

  return {
    // Los Esqueletos: three starscraper cores abandoned beyond the Daule when the money ran out. Bare concrete
    // floor plates stop part way up, the cores rise on alone with their formwork rusting at the top, and dead
    // tower cranes stand on two of them. Squatters live on the low floors behind tarps, fires burn on the open
    // plates, and a shanty yard fills the ground between the towers inside the old site hoarding.

    go_skeletons: {
      at: [1159, 1525], label: 'Los Esqueletos', minSide: 60, reach: 260, labelY: 250, hush: 300,
      build(x, z, w, d, st, r) {
        const W = Math.min(w, 96), D = Math.min(d, 96), fr = H.frame()?.front ?? { x: 0, z: 1 };
        const FH = 4.2, tops = [];
        const towers = [
          { ox: -W * .22, oz: -D * .2, h: 232, fp: Math.min(26, W * .32), crane: 'top' },
          { ox: W * .24, oz: -D * .12, h: 196, fp: Math.min(24, W * .3), crane: 'side' },
          { ox: -W * .02, oz: D * .24, h: 164, fp: Math.min(22, W * .28), crane: 'stump' },
        ];

        for (const T of towers) {
          const tx = x + T.ox, tz = z + T.oz, fp = T.fp, cs = fp * .34, h = T.h;
          const hp = h * (.6 + .12 * r()), nf = Math.floor(hp / FH), cage = nf + 4 + Math.floor(r() * 4);

          // The core: a dark shaft with a ragged top of wall stubs and rebar, and its climbing formwork.

          prop('box', tx, (h - 7) / 2, tz, cs, h - 7, cs, RAW);
          for (const [sx, sz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            if (r() < .3) continue;
            const sh = 2 + r() * 6;
            prop('box', tx + sx * (cs / 2 - .4), h - 7 + sh / 2, tz + sz * (cs / 2 - .4), sx ? .8 : cs * (.4 + .5 * r()), sh, sz ? .8 : cs * (.4 + .5 * r()), RAW);
          }
          for (let k = 0; k < 10; k++) prop('box', tx + (r() - .5) * cs * .9, h - 7 + 1.5 + r() * 2, tz + (r() - .5) * cs * .9, .08, 3 + r() * 4, .08, RUST, 0, (r() - .5) * .5);
          const fy = h - 14 - r() * 6;
          prop('box', tx, fy, tz, cs + 3, 4.5, cs + 3, dim(RUST, .7));
          prop('box', tx, fy - 2.6, tz, cs + 4.4, .3, cs + 4.4, STEEL);

          // Floor plates. Low ones are whole; higher up they shrink toward one corner and some are missing.
          // Above the last plate the perimeter columns run on as a bare cage tied by edge beams.

          const plates = [];
          for (let k = 1; k <= nf; k++) {
            const t = k / nf;
            if (k > 3 && r() < .08 + .25 * t) continue;
            const f = t < .6 ? 1 : 1 - .5 * r() * (t - .6) / .4, pw = fp * f, pd = fp * (t < .6 ? 1 : .5 + .5 * r());
            const sgx = r() < .5 ? -1 : 1, sgz = r() < .5 ? -1 : 1;
            const p = { x: tx + sgx * (fp - pw) / 2, z: tz + sgz * (fp - pd) / 2, w: pw, d: pd, y: k * FH };
            plates.push(p);
            prop('box', p.x, p.y - .2, p.z, pw, .4, pd, SLAB);
          }
          const roofY = plates.at(-1)?.y ?? 0, cageY = cage * FH;
          for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0], [-.5, -1], [.5, -1], [-.5, 1], [.5, 1], [-1, -.5], [-1, .5], [1, -.5], [1, .5]]) {
            const cx = tx + i * (fp / 2 - .5), cz = tz + j * (fp / 2 - .5), corner = Math.abs(i) === 1 && Math.abs(j) === 1;
            const held = Math.max(0, ...plates.filter(p => Math.abs(cx - p.x) <= p.w / 2 && Math.abs(cz - p.z) <= p.d / 2).map(p => p.y));
            const top = corner || r() < .5 ? Math.max(held, cageY - Math.floor(r() * 3) * FH) : held;
            if (top) prop('box', cx, (top - .4) / 2, cz, .9, top - .4, .9, RAW);
          }
          for (let k = nf + 2; k <= cage - 1; k += 2) for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            if (r() < .3) continue;
            prop('box', tx + nx * (fp / 2 - .5), k * FH - .3, tz + nz * (fp / 2 - .5), nx ? .7 : fp - .4, .6, nz ? .7 : fp - .4, RAW);
          }
          tops.push({ x: tx, z: tz, cs, h, fp, plates, roofY });

          // Fires on open plates throw light on the slab above. Squatters wall off rooms on the low floors with tarps.

          for (let k = 4 + Math.floor(r() * 4); k > 0; k--) {
            const i = Math.floor(r() ** 1.3 * (plates.length - 1)), p = plates[i];
            if (!p) continue;
            const ex = p.x + (r() - .5) * p.w * .7, ez = p.z + (r() - .5) * p.d * .7;
            fire(ex, p.y + 1.1, ez, r, 1.5);
            const up = plates.find(q => q.y > p.y);
            if (up) glow(ex, up.y - .65, ez, Math.min(8, up.w * .5), .08, Math.min(8, up.d * .5), dim(FIRE, .3));
          }
          for (const p of plates.slice(0, Math.min(9, plates.length))) {
            if (r() < .35) continue;
            const s = r() < .5 ? 1 : -1, ax = r() < .5;
            const rx = ax ? p.x + s * (p.w / 2 - .4) : p.x + (r() - .5) * p.w * .5, rz = ax ? p.z + (r() - .5) * p.d * .5 : p.z + s * (p.d / 2 - .4);
            const len = 4 + r() * 6;
            prop('box', rx, p.y + 1.3, rz, ax ? .1 : len, 2.6, ax ? len : .1, pick(r, TARP));
            if (r() < .7) glow(rx - (ax ? s * .5 : 0), p.y + 1.6, rz - (ax ? 0 : s * .5), ax ? .1 : len * .5, .9, ax ? len * .5 : .1, dim(TUNG, .45 + .4 * r()));
            if (r() < .4) laundry([p.x - p.w / 2 + .6, p.y + 2.4, p.z + p.d / 2 - .6], [p.x + p.w / 2 - .6, p.y + 2.2, p.z + p.d / 2 - .6], r);
          }
          for (let k = 1 + Math.floor(r() * 2); k > 0; k--) puff(tx + (r() - .5) * fp, h * (.3 + .5 * r()), tz + (r() - .5) * fp, 14 + r() * 10, SMOG);
        }

        // Dead tower cranes: one stands on the tallest core with its jib snapped short, one is tied to a tower's
        // flank with its jib hanging, and the last tower keeps only a stump of mast. A single red light still burns.

        for (let i = 0; i < towers.length; i++) {
          const T = towers[i], t = tops[i];
          if (T.crane === 'top') {
            const mh = 30, y0 = t.h - 7, my = y0 + mh;
            prop('lattice', t.x, y0 + mh / 2, t.z, 3.2, mh, 3.2, RUST);
            prop('box', t.x, my + 1.2, t.z, 3.4, 2.4, 3.4, dim(RUST, .8));
            prop('box', t.x + 2.6, my + 1.6, t.z, 2.4, 2.4, 2.2, [.12, .1, .06]);
            beam([t.x, my + 2.6, t.z], [t.x + 30, my + .5, t.z + 5], 1.6, RUST);
            beam([t.x + 30, my + .5, t.z + 5], [t.x + 35, my - 7, t.z + 6], 1.2, RUST);
            beam([t.x, my + 2.6, t.z], [t.x - 13, my + 2.4, t.z - 2], 1.5, RUST);
            prop('box', t.x - 12, my + .4, t.z - 2, 3.4, 3.4, 2.8, [.09, .085, .08]);
            prop('lattice', t.x, my + 6, t.z, 1.4, 7, 1.4, RUST);
            beam([t.x, my + 9.4, t.z], [t.x + 20, my + 2, t.z + 3.4], .12, STEEL);
            beam([t.x, my + 9.4, t.z], [t.x - 10, my + 3, t.z - 2], .1, STEEL);
            beam([t.x + 32, my - 2, t.z + 5.3], [t.x + 32.5, my - 18, t.z + 5.4], .08, STEEL);
            put(GLOWS.sphere, t.x, my + 9.9, t.z, 1.1, 1.1, 1.1, 0, 0, [1.6, .12, .06]);
          } else if (T.crane === 'side') {
            const s = t.fp / 2 + 2.2, mh = t.roofY + 18, cx = t.x + s * (fr.x || 1), cz = t.z + s * fr.z;
            prop('lattice', cx, mh / 2, cz, 2.2, mh, 2.2, RUST);
            for (let y = 30; y < t.roofY; y += 42) beam([cx, y, cz], [t.x + (t.fp / 2 - .5) * (fr.x || 1), y, t.z + (t.fp / 2 - .5) * fr.z], .5, STEEL);
            prop('box', cx, mh + 1.1, cz, 3, 2.2, 3, dim(RUST, .8));
            beam([cx, mh + 2, cz], [cx + 4, mh - 16, cz - 3], 1, RUST);
            beam([cx, mh + 2, cz], [cx - 9, mh + 2.2, cz + 2], 1, RUST);
            prop('box', cx - 8, mh + .4, cz + 2, 2.6, 2.6, 2.2, [.09, .085, .08]);
          } else {
            const y0 = t.h - 7;
            prop('lattice', t.x, y0 + 3.5, t.z, 2.2, 7, 2.2, RUST);
            beam([t.x, y0 + 7, t.z], [t.x + 3, y0 + 9, t.z + 1], .5, RUST);
          }
        }

        // Squatters' plank bridge between the two front towers, hung with lights.

        {
          const [a, b] = [tops[0], tops[2]], pa = a.plates.find(p => p.y > 24) ?? a.plates[0], y = pa?.y ?? 25;
          const A = [a.x, y + .1, a.z + a.fp / 2], B = [b.x, y + .1, b.z - b.fp / 2];
          if (b.plates.some(p => Math.abs(p.y - y) < .1)) {
            beam(A, B, 1.6, WOOD);
            stringLights([A[0], y + 2.4, A[2]], [B[0], y + 2.4, B[2]], 1.5, 8, [1.4, .8, .35]);
          }
        }

        // Ground: the old site hoarding round the block with gaps, the developer's peeling board at the front gate,
        // and a shanty yard of tarp-roofed shacks, fires and junk between the towers.

        const fx = fr.x, fz = fr.z, tx = -fz, tz = fx, gate = (a, b) => [x + fx * a + tx * b, z + fz * a + tz * b];
        for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const span = nx ? D : W, isFront = nx === fx && nz === fz;
          for (let u = -span / 2; u < span / 2 - .5;) {
            const seg = Math.min(span / 2 - u, 2.4 + r() * 3), m = u + seg / 2;
            u += seg;
            if (r() < .14 || (isFront && Math.abs(m - 14) < 6)) continue;
            const hh = 2.4 + r() * .8;
            prop('box', x + nx * W / 2 - nz * m, hh / 2, z + nz * D / 2 + nx * m, nx ? .15 : seg - .1, hh, nx ? seg - .1 : .15, r() < .6 ? [.1, .09, .07] : pick(r, JUNK), 0, (r() - .5) * .08);
          }
        }
        {
          const sa = (fx ? W : D) / 2 + .4, [px, pz] = gate(sa, 14), yaw = Math.atan2(fx, fz);
          for (const s of [-1, 1]) { const [qx, qz] = gate(sa - .4, 14 + s * 6); prop('box', qx, 4.5, qz, .4, 9, .4, STEEL); }
          prop('box', px - fx * .3, 7.2, pz - fz * .3, fx ? .25 : 13, 5, fx ? 13 : .25, [.1, .09, .08]);
          textSign('TORRES DEL DAULE', px, 8, pz, 11.5, 2, yaw, [.55, .4, .2]);
          textSign('PRÓXIMAMENTE', px, 6.1, pz, 8, 1.2, yaw, [.3, .2, .1]);
          const [lx, lz] = gate(sa + 1.5, -2);
          fire(lx, .8, lz, r, .8);
        }
        const clear = (px, pz, pad) => tops.every(t => Math.abs(px - t.x) > t.fp / 2 + pad || Math.abs(pz - t.z) > t.fp / 2 + pad);
        const shacks = [];
        for (let k = 0; k < 60 && shacks.length < 22; k++) {
          const sw = 3 + r() * 3, sd = 3 + r() * 2.5, px = x + (r() - .5) * (W - 8), pz = z + (r() - .5) * (D - 8);
          if (!clear(px, pz, 3) || shacks.some(s => Math.hypot(s[0] - px, s[1] - pz) < 5.5)) continue;
          const sh = 2.4 + r() * 1.4, col = pick(r, JUNK), ry = (r() - .5) * .3;
          prop('box', px, sh / 2, pz, sw, sh, sd, col, ry);
          prop('box', px, sh + .1, pz, sw + .6, .2, sd + .6, pick(r, TARP), ry, (r() - .5) * .1);
          if (r() < .6) glow(px + Math.cos(ry) * sw * .2, 1.3, pz + sd / 2 + .06, .9, .9, .1, dim(TUNG, .5 + .5 * r()), ry);
          shacks.push([px, pz, sh]);
        }
        for (let k = 0; k + 1 < shacks.length; k += 2) if (r() < .5) stringLights([shacks[k][0], shacks[k][2] + .6, shacks[k][1]], [shacks[k + 1][0], shacks[k + 1][2] + .6, shacks[k + 1][1]], .4, 4, pick(r, [[1.4, .3, .3], [1.4, 1, .3], [.3, 1, 1.3]]));
        for (let k = 0; k < 4; k++) {
          const px = x + (r() - .5) * W * .8, pz = z + (r() - .5) * D * .8;
          if (clear(px, pz, 1.5)) fire(px, .8, pz, r, .9);
        }
        for (let k = 0; k < 10; k++) {
          const px = x + (r() - .5) * W * .85, pz = z + (r() - .5) * D * .85;
          if (clear(px, pz, 1)) prop('box', px, .4, pz, 1.5 + r() * 3, .8 + r() * .8, 1.5 + r() * 3, r() < .5 ? SLAB : pick(r, JUNK), r() * 3, (r() - .5) * .2);
        }

        // A mixer truck left where it stopped the day the work did.

        {
          const [px, pz] = gate((fx ? W : D) / 2 - 9, -14), yaw = Math.atan2(tx, tz);
          prop('box', px, 1.4, pz, 2.5, 2.2, 9, [.14, .12, .05], yaw);
          prop('cyl', px - tx * 1.2, 3.2, pz - tz * 1.2, 2.4, 4.4, 2.4, dim(RUST, .9), yaw, 1.3);
        }
        return { face: [fr.x, fr.z] };
      },
    },

    // Torre Morisca and the old malecón: a Moorish clock tower on a stone promenade below the quay wall, at the
    // bend of the Waterways in Antiguo. The promenade is cracked and half fallen into the river, its palms are dead
    // and most of its lamps are out, but the clock face still lights. Vendors, a pier with boats and squatters'
    // tents keep the riverfront alive. Everything is placed by world position along the drawn bank.

    go_morisca: {
      at: [1044, 1333], free: [46, 120, -.39], label: 'Torre Morisca', labelY: 60,
      build(x, z, w, d, st, r) {
        const f = H.frame(), A = f?.a ?? 0, gy = H.decor.position.y;
        const L = (X, Z) => H.toLocal(X, Z);
        const yawL = wy => wy - A;
        const DECK = 2.6, Z0 = 6726, Z1 = 6838, DZ = 4, CUT = [6810, 6830];
        const STONE = [[.15, .14, .125], [.12, .115, .1], [.13, .1, .08], [.1, .095, .09]], BAL = [.2, .19, .17];
        const LAMP = [1.6, 1.15, .65];

        // Land edge on row Z: the first point west of the water where the city platform rises.

        const landX = (Z, xw) => { let X = xw - 1; while (X > xw - 120 && groundAt(X, Z) < 8) X -= .5; return X + .5; };
        const rows = [];
        for (let Z = Z0; Z < Z1; Z += DZ) {
          const xw = bankX(Z + DZ / 2);
          if (xw == null) continue;
          const xl = landX(Z + DZ / 2, xw) + 2;
          if (xw - xl > 10) rows.push({ Z, zc: Z + DZ / 2, xl, xw });
        }
        if (!rows.length) return;
        const midRow = rows[Math.floor(rows.length * .45)];
        const TX = midRow.xl + (midRow.xw - midRow.xl) * .42, TZ = midRow.zc;

        // Lamps along the balustrade every third row. Most are out. Lit ones warm the paving round them.

        const lamps = [];
        rows.forEach((q, i) => { if (i % 3 === 1) lamps.push({ X: q.xw - .2, Z: q.zc, lit: r() < .4 || Math.abs(q.zc - TZ) < 10, cut: q.zc > CUT[0] && q.zc < CUT[1] }); });
        const warm = (X, Z) => Math.max(0, ...lamps.filter(l => l.lit && !l.cut).map(l => 1 - Math.hypot(X - l.X, Z - l.Z) / 11));

        // The deck: one merged ribbon that follows the drawn bank, a stone quay 2.6 m high paved in cells with a
        // red band and a pale coping on the river edge. Toward the north end the river half has fallen in, and
        // broken slabs lean in the water.

        const edge = Zb => { const xw = bankX(Zb); return [landX(Zb, xw) + 2, xw + 1.2]; };
        const pos = [], col = [], NC = 8, BOT = .9;
        const V = (X, y, Z) => { const [lx, lz] = L(X, Z); return [lx, y, lz]; };
        const quad = (a, b, c, e, rgb) => { for (const q of [a, b, c, a, c, e]) pos.push(...q); for (let k = 0; k < 6; k++) col.push(...rgb); };
        let prevEnd = null;
        rows.forEach((q, i) => {
          const Za = q.Z, Zb = q.Z + DZ, [la, wa] = edge(Za), [lb, wb] = edge(Zb), broke = q.zc > CUT[0] && q.zc < CUT[1];
          const ra = broke ? la + (wa - la) * (.3 + .15 * r()) : wa, rb = broke ? lb + (wb - lb) * (.3 + .15 * r()) : wb;
          for (let c = 0; c < NC; c++) {
            const ta = c / NC, tb = (c + 1) / NC, base = c === NC - 1 && !broke ? [.2, .19, .17] : c % 3 === 1 ? STONE[2] : dim(pick(r, STONE), .9 + .2 * r());
            const mx = la + (ra - la) * (ta + tb) / 2;
            quad(V(la + (ra - la) * ta, DECK, Za), V(la + (ra - la) * tb, DECK, Za), V(lb + (rb - lb) * tb, DECK, Zb), V(lb + (rb - lb) * ta, DECK, Zb),
              mix(base, [.34, .23, .12], warm(mx, q.zc) * .55));
          }
          quad(V(ra, DECK, Za), V(rb, DECK, Zb), V(rb, BOT, Zb), V(ra, BOT, Za), STONE[3]);
          if (prevEnd != null && Math.abs(prevEnd - ra) > .05) quad(V(prevEnd, DECK, Za), V(ra, DECK, Za), V(ra, BOT, Za), V(prevEnd, BOT, Za), STONE[3]);
          if (i === 0) quad(V(la, DECK, Za), V(ra, DECK, Za), V(ra, 0, Za), V(la, 0, Za), STONE[3]);
          if (i === rows.length - 1) quad(V(lb, DECK, Zb), V(rb, DECK, Zb), V(rb, 0, Zb), V(lb, 0, Zb), STONE[3]);
          prevEnd = rb;
          if (broke) for (let k = 0; k < 2; k++) {
            const [lx, lz] = L(ra + 3 + r() * Math.max(1, wa - ra - 4), q.zc + (r() - .5) * 2);
            prop('box', lx, .9, lz, 3.6, .7, 3.4, dim(STONE[1], .8), yawL(r() * 3), .3 + r() * .4);
          }
        });
        {
          const geo = new H.THREE.BufferGeometry();
          geo.setAttribute('position', new H.THREE.Float32BufferAttribute(pos, 3));
          geo.setAttribute('color', new H.THREE.Float32BufferAttribute(col, 3));
          geo.computeVertexNormals();
          const m = new H.THREE.Mesh(geo, new H.THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, flatShading: true, side: H.THREE.DoubleSide }));
          m.castShadow = m.receiveShadow = true;
          H.decor.add(m);
        }

        // Balustrade: a post per row and two rails, cut where the deck has gone.

        let prev = null;
        for (const q of rows) {
          if (q.zc > CUT[0] && q.zc < CUT[1]) { prev = null; continue; }
          const [lx, lz] = L(q.xw + .8, q.zc);
          prop('box', lx, DECK + .55, lz, .35, 1.1, .35, BAL, yawL(0));
          if (prev) for (const y of [DECK + 1.1, DECK + .45]) beam([prev[0], y, prev[1]], [lx, y, lz], .14, BAL);
          prev = [lx, lz];
        }

        // Iron lamp posts with twin globes.

        for (const l of lamps) {
          if (l.cut) continue;
          const [lx, lz] = L(l.X, l.Z);
          prop('cyl', lx, DECK + 2.6, lz, .16, 5.2, .16, [.04, .04, .04]);
          prop('box', lx, DECK + 5.1, lz, .1, .1, 1.6, [.04, .04, .04], yawL(0));
          for (const s of [-.75, .75]) {
            const [gx, gz] = L(l.X, l.Z + s);
            put(GLOWS.sphere, gx, DECK + 5.4, gz, .55, .55, .55, 0, 0, l.lit ? LAMP : [.06, .06, .05]);
          }
        }

        // Palms down the middle of the promenade, about half of them dead stumps.

        rows.forEach((q, i) => {
          if (i % 4 !== 2 || Math.abs(q.zc - TZ) < 12) return;
          const X = q.xl + (q.xw - q.xl) * (q.zc > CUT[0] && q.zc < CUT[1] ? .2 : .62), [lx, lz] = L(X, q.zc);
          const dead = r() < .5, th = dead ? 3 + r() * 4 : 9 + r() * 4, lean = (r() - .5) * .2;
          prop('box', lx, DECK + .3, lz, 1.6, .6, 1.6, BAL);
          prop('cyl', lx, DECK + th / 2, lz, .45, th, .45, [.09, .07, .05], 0, lean);
          if (dead) return;
          for (let k = 0; k < 7; k++) {
            const a = k / 7 * 6.28 + r(), [ex, ez] = [lx + Math.sin(a) * 2.2, lz + Math.cos(a) * 2.2];
            prop('box', ex, DECK + th - .4, ez, .5, .12, 4.6, [.03, .06, .03], a, .45);
          }
        });

        // Street life: vendor carts under lit awnings and benches by the rail. Against the embankment, kiosks south
        // of the tower and squatters' tents north of it. Two barrel fires.

        const AWN = [[.4, .08, .06], [.08, .2, .35], [.35, .28, .06], [.1, .28, .14]];
        rows.forEach((q, i) => {
          if (q.zc > CUT[0] - 4 && q.zc < CUT[1]) return;
          const near = Math.abs(q.zc - TZ) < 9;
          if (i % 5 === 3 && !near) {
            const X = q.xl + (q.xw - q.xl) * .78, [lx, lz] = L(X, q.zc), col = pick(r, AWN);
            prop('box', lx, DECK + .6, lz, 1.4, 1.2, 2.4, [.14, .14, .15], yawL(0));
            prop('box', lx, DECK + 2.3, lz, 2.2, .12, 3.2, col, yawL(0), (r() - .5) * .2);
            for (const s of [-1, 1]) { const [px, pz] = L(X + .9 * s, q.zc + 1.4); prop('cyl', px, DECK + 1.15, pz, .06, 2.3, .06, STEEL); }
            glow(lx, DECK + 1.6, lz, 1.2, .5, 2.2, dim(TUNG, .7), yawL(0));
            put(GLOWS.sphere, lx, DECK + 2.1, lz, .35, .35, .35, 0, 0, [1.5, 1.1, .6]);
          } else if (i % 5 === 1 && !near) {
            const [lx, lz] = L(q.xw - 2.4, q.zc);
            prop('box', lx, DECK + .45, lz, .5, .1, 2.2, WOOD, yawL(0));
            prop('box', lx, DECK + .2, lz, .4, .4, 1.8, BAL, yawL(0));
          }
          if (near || i % 2) return;
          if (q.zc > TZ) {

            // A row of kiosks against the embankment, painted, under striped awnings, their shutters up and lit.

            const [lx, lz] = L(q.xl + 2, q.zc), [ax, az] = L(q.xl + 4.1, q.zc), col = pick(r, AWN);
            prop('box', lx, DECK + 1.5, lz, 3, 3, 3.4, mix(pick(r, AWN), [.2, .19, .17], .5), yawL(0));
            prop('box', ax, DECK + 2.9, az, 1.4, .1, 3.6, col, yawL(0), 0);
            { const [gx, gz] = L(q.xl + 3.62, q.zc); glow(gx, DECK + 1.4, gz, .1, 1.4, 2.6, dim(TUNG, .55 + .3 * r()), yawL(0)); }
            if (r() < .5) { const [tx, tz] = L(q.xl + 3.6, q.zc); textSign(pick(r, ['COLAS', 'ENCEBOLLADO', 'JUGOS', 'BOLÓN', 'PESCADO', 'CAÑA']), tx, DECK + 3.3, tz, 3, .7, yawL(Math.PI / 2), dim(pick(r, [[1.4, .3, .2], [1.4, 1, .3], [.3, 1.2, .6]]), .8)); }
          } else {
            const [lx, lz] = L(q.xl + 2.2, q.zc + (r() - .5)), tw = 2.4 + r();
            prop('box', lx, DECK + .9, lz, 2.4, 1.8, tw, pick(r, TARP), yawL(r() * .4), (r() - .5) * .1);
            if (r() < .5) glow(lx, DECK + 1, lz, 2.5, .6, .4, dim(TUNG, .4), yawL(0));
          }
        });

        // People: strollers along the rail, a knot at the foot of the tower, queues at the carts, kids on the pier.

        const SHIRT = [[.25, .08, .06], [.08, .12, .2], [.22, .2, .16], [.06, .06, .06], [.3, .24, .08], [.12, .18, .12]];
        const person = (X, Z, y = DECK) => {
          const [lx, lz] = L(X, Z), h = 1.5 + r() * .3;
          prop('box', lx, y + h * .35, lz, .4, h * .7, .3, [.05, .05, .06], r() * 3);
          prop('box', lx, y + h * .78, lz, .46, h * .34, .32, pick(r, SHIRT), r() * 3);
        };
        for (let k = 0; k < 46; k++) {
          const q = pick(r, rows);
          if (q.zc > CUT[0] - 2 && q.zc < CUT[1] + 2) continue;
          const t = k < 12 ? .2 + .55 * r() : r() < .6 ? .82 + .1 * r() : .35 + .5 * r();
          const X = k < 12 ? TX + (r() - .5) * 16 : q.xl + 4 + (q.xw - q.xl - 5) * t, Z = k < 12 ? TZ + (r() - .5) * 16 : q.zc + (r() - .5) * 3;
          if (Math.abs(X - TX) < 7 && Math.abs(Z - TZ) < 7) continue;
          person(X, Z);
        }
        for (const k of [.2, .85]) {
          const q = rows[Math.floor(rows.length * k)], [lx, lz] = L(q.xl + (q.xw - q.xl) * .3, q.zc);
          fire(lx, DECK + .9, lz, r, .8);
        }
        {
          const a = rows[Math.floor(rows.length * .2)], b = rows[Math.floor(rows.length * .78)];
          const pa = L(a.xw - .2, a.zc), pb = L(TX, TZ);
          stringLights([pa[0], DECK + 5.2, pa[1]], [pb[0], DECK + 9, pb[1]], 1.2, 9, [1.4, .9, .4]);
          const pc = L(b.xw - .2, b.zc);
          stringLights([pb[0], DECK + 9, pb[1]], [pc[0], DECK + 5.2, pc[1]], 1.2, 9, [1.3, .45, .3]);
        }

        // Stairs down the quay wall from the street ends at both ends of the promenade.

        for (const q of [rows[1], rows[rows.length - 2]]) {
          if (!q) continue;
          const top = groundAt(q.xl - 3, q.zc) - gy;
          for (let k = 0; k < 12; k++) {
            const t = (k + .5) / 12, sy = DECK + (top - DECK) * (1 - t), [lx, lz] = L(q.xl + .6, q.zc - 6 + t * 12);
            prop('box', lx, sy / 2, lz, 2.4, sy, 1.05, STONE[3], yawL(0));
          }
        }

        // The pier runs out into the river beside the tower, on piles, with boats tied along it.

        {
          const q = rows.find(o => o.zc > TZ + 10) ?? midRow, Zp = q.zc, X0 = q.xw + 1, PL = 30, wl = lakeLevel(X0 + PL / 2, Zp) - gy;
          for (let X = X0; X < X0 + PL; X += 3) {
            const [lx, lz] = L(X + 1.5, Zp);
            prop('box', lx, DECK - .1, lz, 2.9, .3, 5, dim(WOOD, .8 + .4 * r()), yawL(0));
            for (const s of [-2.2, 2.2]) { const [px, pz] = L(X + 1.5, Zp + s); prop('cyl', px, (DECK - .2) / 2, pz, .35, DECK - .2, .35, dim(WOOD, .7)); }
          }
          const [ex, ez] = L(X0 + PL - .5, Zp);
          prop('cyl', ex, DECK + 1.5, ez, .14, 3, .14, STEEL);
          put(GLOWS.sphere, ex, DECK + 3.1, ez, .4, .4, .4, 0, 0, [1.3, .7, .3]);
          for (const [bx, s, len] of [[8, -1, 9], [19, 1, 7], [24, -1, 11]]) {
            const [lx, lz] = L(X0 + bx, Zp + s * 5.4), col = pick(r, [[.06, .04, .03], [.04, .05, .06], [.1, .05, .03]]);
            prop('box', lx, wl + .45, lz, len, 1, 2.6, col, yawL(0));
            if (r() < .7) prop('box', lx, wl + 1.4, lz, len * .35, 1, 2, pick(r, TARP), yawL(0));
            put(GLOWS.sphere, lx, wl + 2.3, lz, .3, .3, .3, 0, 0, [1.3, .7, .3]);
          }
        }

        // The tower. A plinth with a lit arched door, a pale shaft with stacked Moorish windows and polychrome
        // bands, a balcony, the clock stage with a lit face on each side, and an open arcaded lantern with a
        // small dome and finial. Old white gone grey with soot. The site's local frame runs along the bank, so the
        // tower stands square to it with its door toward the river (+x).

        {
          const [cx, cz] = L(TX, TZ);
          const WHITE = [.4, .38, .34], TRIM = [.26, .245, .22], OCHRE = [.3, .17, .07], DARK = [.035, .03, .03];
          const S0 = 9, S1 = 6.4, Y1 = 6, Y2 = 34, Y3 = 41, Y4 = 49;
          const box = (u, v, y, sx, sy, sz, rgb) => prop('box', cx + u, y, cz + v, sx, sy, sz, rgb);
          const lit = (u, v, y, sx, sy, sz, rgb) => glow(cx + u, y, cz + v, sx, sy, sz, rgb);
          const B = DECK;

          // Stepped Moorish merlons along a parapet top at y, n per side, half the side apart from the axis.

          const merlons = (y, half, n, s) => {
            for (const [nu, nv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let k = 0; k < n; k++) {
              const t = (k + .5) / n * 2 - 1, u = nu * half + (nv ? t * half : 0), v = nv * half + (nu ? t * half : 0);
              box(u, v, y + s * .6, nu ? .2 : s, s * 1.2, nv ? .2 : s, WHITE);
              box(u, v, y + s * 1.45, nu ? .16 : s * .45, s * .5, nv ? .16 : s * .45, WHITE);
            }
          };

          // Two floodlights at the plinth wash the river face of the shaft.

          for (const s of [-1, 1]) {
            const m = new H.THREE.Mesh(H.beamGeo, H.searchBeam([1, .85, .6], .8));
            m.position.set(cx + S0 / 2 + 2.5, B + .4, cz + s * 2.2);
            m.rotation.z = .12;
            m.scale.set(2.6, 24, 2.6);
            H.decor.add(m);
            const [px, pz] = [cx + S0 / 2 + 2.5, cz + s * 2.2];
            prop('box', px, B + .3, pz, .8, .6, .8, [.05, .05, .05]);
          }

          // Plinth with steps and the door on the river side (+u).

          box(0, 0, B + .3, S0 + 3, .6, S0 + 3, TRIM);
          box(0, 0, B + .6 + Y1 / 2, S0, Y1, S0, WHITE);
          box(0, 0, B + .6 + Y1 + .3, S0 + .8, .6, S0 + .8, TRIM);
          for (const [nu, nv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const o = S0 / 2 + .12, door = nu === 1;
            lit(nu * o, nv * o, B + 2.4, nu ? .1 : (door ? 1.8 : 1), door ? 3 : 2.2, nv ? .1 : (door ? 1.8 : 1), door ? [1.2, .75, .38] : dim(TUNG, .2));
            box(nu * (o + .1), nv * (o + .1), B + 4.5, nu ? .2 : 3, .5, nv ? .2 : 3, DARK);
          }

          // Shaft with bands and paired horseshoe windows on each face.

          const sh = Y2 - Y1 - .6;
          box(0, 0, B + Y1 + .6 + sh / 2, S1, sh, S1, WHITE);
          for (const y of [12, 19, 26]) {
            box(0, 0, B + y, S1 + .3, .5, S1 + .3, OCHRE);
            for (const [nu, nv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const s of [-1, 1]) {
              const o = S1 / 2 + .15, u = nu * o + (nv ? s * 1.1 : 0), v = nv * o + (nu ? s * 1.1 : 0), wy = B + y + 2.6;
              lit(u, v, wy, nu ? .1 : .55, 2.6, nv ? .1 : .55, r() < .4 ? dim(TUNG, .4) : [.03, .025, .02]);
              box(u + nu * .2, v + nv * .2, wy + 1.62, nu ? .1 : .95, .5, nv ? .1 : .95, TRIM);
              box(u + nu * .2, v + nv * .2, wy - 1.52, nu ? .1 : 1.1, .3, nv ? .1 : 1.1, TRIM);
            }
          }

          // Balcony and clock stage. Each face carries a lit dial with dark hands set to ten past ten.

          box(0, 0, B + Y2 + .25, S1 + 2.4, .5, S1 + 2.4, TRIM);
          merlons(B + Y2 + 1.6, S1 / 2 + 1.05, 7, .7);
          for (const [nu, nv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) lit(nu * (S1 / 2 + 1.05), nv * (S1 / 2 + 1.05), B + Y2 - .2, nu ? .2 : S1 + 2.3, .2, nv ? .2 : S1 + 2.3, [.75, .55, .3]);
          for (const [nu, nv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) box(nu * (S1 / 2 + 1.05), nv * (S1 / 2 + 1.05), B + Y2 + 1.05, nu ? .2 : S1 + 2.2, 1.1, nv ? .2 : S1 + 2.2, TRIM);
          const ch = Y3 - Y2 - .5;
          box(0, 0, B + Y2 + .5 + ch / 2, S1 - .3, ch, S1 - .3, WHITE);
          const cy = B + Y2 + .5 + ch / 2;
          for (const [nu, nv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const o = (S1 - .3) / 2, fy = Math.atan2(nu, nv), ux = Math.cos(fy), uz = -Math.sin(fy);
            box(nu * (o + .05), nv * (o + .05), cy, nu ? .1 : 5.4, 5.4, nv ? .1 : 5.4, TRIM);
            put(GLOWS.sphere, cx + nu * (o + .16), cy, cz + nv * (o + .16), 4.6, 4.6, .1, fy, 0, [.95, .86, .64]);
            const hx = cx + nu * (o + .42), hz = cz + nv * (o + .42);
            for (const [ang, len, t] of [[-Math.PI / 3, 1.4, .22], [Math.PI / 3, 2.1, .16]]) {
              beam([hx, cy, hz], [hx + ux * Math.sin(ang) * len, cy + Math.cos(ang) * len, hz + uz * Math.sin(ang) * len], t, DARK);
            }
          }
          box(0, 0, B + Y3 + .2, S1 + .6, .4, S1 + .6, TRIM);

          // Lantern: four corner piers, pointed arches, a warm lamp inside, a cornice, a small dome and a finial.

          const lh = Y4 - Y3 - .4, ly = B + Y3 + .4;
          for (const su of [-1, 1]) for (const sv of [-1, 1]) box(su * (S1 / 2 - .8), sv * (S1 / 2 - .8), ly + lh / 2, 1.2, lh, 1.2, WHITE);
          for (const [nu, nv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const o = S1 / 2 - .8;
            box(nu * o, nv * o, ly + lh - 1, nu ? 1 : S1 - 1.6, 2, nv ? 1 : S1 - 1.6, WHITE);
            box(nu * o, nv * o, ly + lh - 2.3, nu ? .9 : 1.6, 1.6, nv ? .9 : 1.6, WHITE);
          }
          put(GLOWS.sphere, cx, ly + 3, cz, 2.2, 3.2, 2.2, 0, 0, [1.5, 1, .5]);
          box(0, 0, ly + lh + .3, S1 + .4, .6, S1 + .4, TRIM);
          merlons(ly + lh + .6, S1 / 2 + .05, 5, .5);
          prop('cone', cx, ly + lh + 2.6, cz, S1 - .6, 4, S1 - .6, OCHRE);
          prop('cyl', cx, ly + lh + 5.4, cz, .16, 2, .16, [.15, .12, .06]);
          put(GLOWS.sphere, cx, ly + lh + 6.6, cz, .5, .5, .5, 0, 0, [1.4, .9, .3]);
        }
        return { focus: L(TX, TZ), span: 130, face: [1, 0] };
      },
    },
  };
}
