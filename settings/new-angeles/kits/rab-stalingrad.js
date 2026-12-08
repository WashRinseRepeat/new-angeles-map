// Stalingrad container town: a lived-in pile of shipping containers at the north edge of the Stalingrad warehouses.
// Stairs, galleries and bridges join the stacks, and string lights hang over the lanes. A logistics yard with a
// gantry crane, a reach stacker and a floodlight mast fills the east side. A panel slab closes the back.

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const kits = () => ({});

const WARM = [1, .7, .35], MERC = [.62, .78, .7], RED = [1.4, .12, .1], PALE = [.82, .9, .78];
const PINK = [1.3, .35, .5], AQUA = [.35, .9, 1.2], GOLD = [1.3, 1, .35];
const BOXES = [[.22, .07, .045], [.05, .1, .17], [.18, .13, .04], [.06, .12, .07], [.13, .13, .13], [.12, .04, .05], [.04, .11, .12], [.2, .2, .19]];
const TARP = [[.3, .06, .05], [.06, .16, .1], [.28, .22, .05], [.07, .09, .2], [.2, .2, .19], [.25, .12, .04]];
const STEEL = [.07, .068, .065], YEL = [.36, .26, .03], DARK = [.015, .018, .02], RAIL = [.09, .085, .08];
const SHOPS = ['ЛАПША', 'РЕМОНТ', 'ПИВО', 'SIM 24', 'ЕДА', 'ТАБАК', 'CHIFA', 'ЗАПЧАСТИ'];
const pick = (r, a) => a[Math.floor(r() * a.length)];
const dim = (c, f) => c.map(v => v * f);

// Container width, height and the two lengths.

const CW = 2.44, CH = 2.59, LONG = 12.19, SHORT = 6.06;

export function landmarks(H) {
  const { THREE, SKINS, GLOWS, lerp, beacon, bld, glow, pool, prop, put, puff, stringLights, textSign, flickerGlow, beam } = H;

  // Ribbed steel: the lower part of the texture holds the corrugation, the top part is plain for beams and frames.

  const ribs = () => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 64; i += 2) { g.fillStyle = i % 4 ? '#c8c8c8' : '#8a8a8a'; g.fillRect(i, 32, 1, 32); }
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 4;
    return t;
  };

  // A flat box from point a to point b, wide across and thick deep. Stairs use it.

  const ramp = (a, b, wide, thick, rgb) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz);
    prop('box', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, wide, thick, L, rgb, Math.atan2(dx, dz), -Math.asin(dy / L));
  };

  function town(x, z, w, d, st, r) {
    const W = Math.min(w, 92), D = Math.min(d, 92);

    // Massing goes into one merged mesh with vertex colours, so the stacks and cranes still read past the detail range.

    const parts = [];
    const mb = (cx, cy, cz, sx, sy, sz, rgb, o = {}) => {
      const g = new THREE.BoxGeometry(sx, sy, sz), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) o.ribbed ? uv.setY(i, uv.getY(i) * .45) : uv.setXY(i, .5, .9);
      if (o.rx) g.rotateX(o.rx);
      if (o.ry) g.rotateY(o.ry);
      g.translate(cx, cy, cz);
      const c = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < c.length; i += 3) c.set(rgb, i);
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      parts.push(g);
    };
    const mbeam = (a, b, t, rgb) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz);
      mb((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, t, t, L, rgb, { rx: -Math.asin(dy / L), ry: Math.atan2(dx, dz) });
    };

    // A container standing on y. along: its length runs along x.

    const can = (cx, y, cz, along, L, rgb) => mb(cx, y + (CH - .02) / 2, cz, along ? L : CW, CH - .02, along ? CW : L, rgb, { ribbed: true });
    const tint = r => pick(r, BOXES).map(c => c * (1 + .5 * r()));

    // Ground: a dark packed pad, the yard's worn asphalt one layer up.

    prop('box', x, .1, z, W, .2, D, [.035, .032, .03]);

    // Back: a nine-storey panel slab with the STALINGRAD letters on its roof.

    const sd = 12, zb = z - D / 2 + sd / 2 + 1, sh = 29;
    bld(x, zb, W - 4, sd, sh, { ...st, base: [.09, .085, .08], win: PALE, lit: .1, grime: .85 }, r, { skin: SKINS.grid, roof: false });
    for (let k = 0; k < 3; k++) prop('cyl', x - W * .3 + k * W * .25, sh + 1.6, zb - 2 + r() * 3, 3, 3.2, 3, [.07, .06, .05]);
    const sy = sh + 5.2, sz = zb + sd / 2 - 1.2;
    for (const g of [-1, 1, -.35, .35]) mb(x + g * 13, sh + 1, sz - 1.6, .35, 2, .35, STEEL);
    mb(x, sy, sz - 1.6, 33, 6.8, 2.6, [.03, .03, .032]);
    textSign('СТАЛИНГРАД', x, sy, sz - .1, 32, 6.4, 0, RED);
    glow(x, sh + .6, sz + .2, 26, .15, .15, dim(RED, .4));

    // Settlement: rows of stacks along x on the west side, lanes between them.

    const sx0 = x - W / 2 + 3, sx1 = x + W * .08, zs0 = zb + sd / 2 + 4, zs1 = z + D / 2 - 3;
    const RD = CW * 2, LANE = 3.8, nr = Math.max(2, Math.floor((zs1 - zs0 + LANE) / (RD + LANE)));
    const z0 = (zs0 + zs1) / 2 - (nr * RD + (nr - 1) * LANE) / 2 + RD / 2;
    const scx = (sx0 + sx1) / 2, scz = (zs0 + zs1) / 2, rad = Math.max(sx1 - sx0, zs1 - zs0) * .62;
    const rows = [];
    for (let i = 0; i < nr; i++) {
      const rz = z0 + i * (RD + LANE), cols = [[], []];
      for (let px = sx0; px < sx1 - 5;) {
        const L = sx1 - px > 13 && r() < .7 ? LONG : SHORT, cx = px + L / 2;
        for (let j = 0; j < 2; j++) {
          const cz = rz + (j - .5) * CW, q = Math.hypot((cx - scx) / rad, (cz - scz) / rad);
          const n = Math.max(1, Math.min(8, Math.round(1.5 + 5.5 * (1 - q) + (r() - .5) * 3.6)));
          cols[j].push({ cx, cz, L, n, x0: px, x1: px + L, face: j ? cz + CW / 2 : cz - CW / 2, s: j ? 1 : -1 });
        }
        px += L + .3 + (r() < .15 ? 2.6 : 0);
      }
      rows.push({ rz, cols });
    }
    for (const c of rows[nr - 1].cols[1]) c.shop = true;
    for (const row of rows) for (const cols of row.cols) { (cols[0].end ??= []).push(-1); (cols.at(-1).end ??= []).push(1); }
    const all = rows.flatMap(row => row.cols.flat()), tallest = all.reduce((a, c) => c.n > a.n ? c : a);

    // Caps: a long box laid across the top of a row, overhanging the lanes where the rows beside it stay lower.

    for (let i = 0; i < nr - 1; i++) rows[i].cols[0].forEach((c0, p) => {
      const c1 = rows[i].cols[1][p], m = Math.max(c0.n, c1.n), y = .2 + m * CH;
      const nb = [rows[i - 1]?.cols[1].find(c => Math.abs(c.cx - c0.cx) < 7), rows[i + 1].cols[0].find(c => Math.abs(c.cx - c0.cx) < 7)];
      if (m < 3 || Math.min(c0.n, c1.n) < m - 1 || nb.some(c => c && c.n > m) || r() < .6) return;
      const ux = c0.cx + (r() - .5) * (c0.L - CW - 1);
      for (const c of [c0, c1]) { for (let k = c.n; k < m; k++) can(c.cx, .2 + k * CH, c.cz, true, c.L, tint(r)); c.n = m; c.cap = true; }
      can(ux, y, rows[i].rz, false, LONG, tint(r));
      for (const s of [-1, 1]) {
        glow(ux, y + 1.45, rows[i].rz + s * (LONG / 2 + .15), 1.4, 1, .1, dim(WARM, .5 + .3 * r()));
        for (const g of [-1, 1]) glow(ux + g * (CW / 2 + .15), y + 1.45, rows[i].rz + s * 4, .1, .9, 1.2, r() < .6 ? dim(WARM, .4) : DARK);
      }
    });

    // Stacks: each container gets windows on its outer face, some lit warm, some with an awning or an AC box.
    // The top box of a tall stack sometimes slides along to overhang.

    for (const c of all) {
      for (let k = 0; k < c.n; k++) {
        const y = .2 + k * CH, top = k === c.n - 1, sl = top && k >= 2 && !c.end && r() < .25 ? (r() - .5) * 4 : 0;
        can(c.cx + sl, y, c.cz, true, c.L, tint(r));
        const slots = c.L === LONG ? [-3.6, 0, 3.6] : [-1.3, 1.3];
        if (!(k === 0 && c.shop)) for (const u of slots) if (r() < .62) {
          const q = r(), wz = c.face + c.s * .15, wx = c.cx + sl + u;
          const col = q < .48 ? dim(WARM, .3 + .4 * r()) : q < .58 ? dim(PALE, .35) : q < .64 ? dim(AQUA, .3) : DARK;
          glow(wx, y + 1.45, wz, 1.2, .9, .1, col);
          if (r() < .3) prop('box', wx, y + 2.1, c.face + c.s * .45, 1.6, .08, .7, pick(r, TARP));
          else if (r() < .2) prop('box', wx + .9, y + 1.9, c.face + c.s * .3, .7, .55, .45, [.11, .11, .1]);
        }
      }

      // Row ends show their doors: locking bars, and some doors stand open on a lit room.

      for (const [ex, s] of [[c.x0, -1], [c.x1, 1]]) if (c.end?.includes(s)) for (let k = 0; k < c.n; k++) {
        const y = .2 + k * CH, fx = ex + s * .1;
        if (r() < .3) glow(fx + s * .05, y + 1.15, c.cz, .1, 2, 1.8, dim(WARM, .4 + .3 * r()));
        else for (const t of [-.75, -.3, .3, .75]) prop('box', fx, y + 1.3, c.cz + t, .06, 2.3, .06, [.08, .075, .07]);
      }

      // Roof life on the stack tops: a lean-to, a tank, a dish or pot plants.

      const ty = .2 + c.n * CH, q = c.cap ? 1 : r();
      if (c.n >= 2 && q < .32) {
        const lx = c.cx + (r() - .5) * (c.L - 4);
        prop('box', lx, ty + 1.1, c.cz, 3, 2.2, CW - .5, pick(r, BOXES).map(v => v * .8));
        prop('box', lx, ty + 2.45, c.cz, 3.6, .1, CW + .3, pick(r, TARP), 0, .12);
        if (r() < .7) glow(lx, ty + 1.2, c.cz + c.s * (CW / 2 - .1), 1.1, .8, .1, dim(WARM, .5 + .4 * r()));
      } else if (q < .5) prop('cyl', c.cx + (r() - .5) * (c.L - 3), ty + 1, c.cz, 1.8, 2, 1.8, [.08, .07, .06]);
      else if (q < .58) prop('dish', c.cx, ty + .3, c.cz, 1.6, 1.6, 1.6, [.2, .2, .2]);
      else if (q < .75) for (let k = 0; k < 3; k++) prop('box', c.cx + (r() - .5) * (c.L - 2), ty + .3, c.cz + (r() - .5), .5, .6, .5, [.04, .12, .04]);
    }
    beam([tallest.cx, .2 + tallest.n * CH, tallest.cz], [tallest.cx, .2 + tallest.n * CH + 9, tallest.cz], .15, STEEL);
    beacon(tallest.cx, .2 + tallest.n * CH + 9.4, tallest.cz, r);

    // Three slack strings run from the mast to nearby stack tops, in dim warm bulbs with some dead.
    // High strings cross the lanes between tall stacks.

    const mt = [tallest.cx, .2 + tallest.n * CH + 8.5, tallest.cz];
    for (const c of all.filter(c => c !== tallest && c.n >= 3 && Math.hypot(c.cx - mt[0], c.cz - mt[2]) < 26).sort(() => r() - .5).slice(0, 3)) {
      const e = [c.cx + (r() - .5) * c.L * .6, .2 + c.n * CH + .4, c.cz];
      for (let k = 1; k < 9; k++) {
        const t = k / 9, y = mt[1] + (e[1] - mt[1]) * t - 3 * 4 * t * (1 - t);
        glow(mt[0] + (e[0] - mt[0]) * t, y, mt[2] + (e[2] - mt[2]) * t, .3, .3, .3, r() < .3 ? DARK : dim(WARM, .5 + .2 * r()));
      }
    }
    for (let i = 0; i < nr - 1; i++) for (const a of rows[i].cols[1]) {
      const b = rows[i + 1].cols[0].find(c => Math.abs(c.cx - a.cx) < 4);
      if (!b || Math.min(a.n, b.n) < 3 || r() < .4) continue;
      const y = .2 + Math.min(a.n, b.n) * CH + .3;
      stringLights([a.cx - a.L * .3, y, a.cz], [b.cx + b.L * .3, y, b.cz], .8, 10, dim(WARM, 1.3));
    }

    // Lanes: galleries on the faces, stairs up to them, bridges across, string lights, laundry, fires and people.

    const LIGHTS = [WARM, WARM, WARM, PINK, AQUA, GOLD];
    const at = (cols, px) => cols.find(c => px >= c.x0 && px <= c.x1);
    for (let i = 0; i < nr - 1; i++) {
      const A = rows[i].cols[1], B = rows[i + 1].cols[0], za = A[0].face, zbk = B[0].face, zm = (za + zbk) / 2;

      // Galleries: a deck and a rail along the face at each level a stack has above it.

      for (const [cols, s] of [[A, 1], [B, -1]]) for (const c of cols) for (let k = 1; k < c.n; k++) {
        const y = .2 + k * CH, f = c.face + s * .55;
        prop('box', c.cx, y - .06, f, c.L, .12, 1.1, STEEL);
        prop('box', c.cx, y + 1, c.face + s * 1.05, c.L, .06, .06, RAIL);
        for (const g of [-1, 1]) prop('box', c.cx + g * (c.L / 2 - .1), y + .5, c.face + s * 1.05, .06, 1, .06, RAIL);
        if (r() < .5) glow(c.cx + (r() - .5) * c.L * .6, y + 2.1, c.face + s * .2, .5, .2, .2, dim(MERC, .7));
      }

      // Two stair flights per lane: ground to the first gallery, then on to the second.

      for (const c of A.filter((_, k) => k % 2 === 0)) {
        if (c.n < 2 || c.L < LONG) continue;
        const sz2 = c.face + 1.65, x0 = c.x0 + .5;
        ramp([x0, .2, sz2], [x0 + 5, .2 + CH, sz2], 1.1, .16, STEEL);
        beam([x0, 1.2, sz2 + .55], [x0 + 5, 1.2 + CH, sz2 + .55], .05, RAIL);
        prop('box', x0 + 5.6, .2 + CH - .06, sz2, 1.2, .12, 1.1, STEEL);
        if (c.n >= 3) ramp([x0 + 6.2, .2 + CH, sz2], [x0 + 11, .2 + 2 * CH, sz2 - .55], 1, .16, STEEL);
      }

      // Bridges at a shared level, with two rails.

      for (let px = sx0 + 4 + r() * 6; px < sx1 - 4; px += 9 + r() * 8) {
        const a = at(A, px), b = at(B, px), m = Math.min(a?.n ?? 0, b?.n ?? 0);
        if (m < 2) continue;
        const y = .2 + (1 + Math.floor(r() * (m - 1))) * CH, za2 = za + 1.1, zb2 = zbk - 1.1;
        prop('box', px, y - .06, zm, 1.3, .12, zb2 - za2 + .02, STEEL);
        for (const g of [-.6, .6]) beam([px + g, y + 1, za2], [px + g, y + 1, zb2], .05, RAIL);
      }

      // String lights zigzag across the lane, hung from the galleries and stack tops.

      let side = 0;
      for (let px = sx0 + 1; px < sx1 - 3; px += 3.2) {
        const a = at(A, px), b = at(B, px), y = .2 + Math.max(1.4, Math.min(a?.n ?? 1, b?.n ?? 1, 3)) * CH - .3;
        const p = [px, y, za + .2], q = [px + 3.2, y - .2, zbk - .2];
        stringLights(side ? [q[0] - 3.2, q[1], q[2]] : p, side ? [p[0] + 3.2, p[1], p[2]] : q, .5, 7, dim(pick(r, LIGHTS), .8));
        side ^= 1;
      }
      for (let px = sx0 + 2; px < sx1 - 2; px += 5.5) pool(px, zm, 3.6, dim(WARM, .09));

      // Laundry between the galleries.

      for (let k = 0; k < 2; k++) {
        const px = sx0 + 4 + r() * (sx1 - sx0 - 8), y = .2 + CH + 1.6 + r();
        beam([px, y, za + 1.1], [px + .5, y, zbk - 1.1], .03, [.1, .1, .1]);
        for (let t = 0; t < 4; t++) prop('box', px + t * .12, y - .35, za + 1.4 + t * (zbk - za - 2.8) / 4 + .3, .05, .6, .5, pick(r, TARP).map(v => v * 2));
      }

      // A barrel fire and people.

      const fx = sx0 + 3 + r() * (sx1 - sx0 - 6);
      prop('cyl', fx, .7, zm, .7, 1, .7, [.1, .045, .02]);
      flickerGlow(fx, 1.35, zm, .5, .35, .5, [1.5, .55, .12], r, .7);
      pool(fx, zm, 4, [.14, .05, .01]);
      for (let k = 0; k < 7; k++) prop('cyl', sx0 + 2 + r() * (sx1 - sx0 - 4), 1.05, zm + (r() - .5) * 1.6, .5, 1.7, .5, [.06 + .1 * r(), .06, .055]);
    }

    // Gangplanks from the slab's windows down to the back row's tops.

    for (const c of rows[0].cols[0].filter((_, k) => k % 2)) {
      const y = .2 + c.n * CH;
      beam([c.cx, y + .1, c.face], [c.cx, y + 2, zb + sd / 2 + .05], .9, [.06, .05, .04]);
      glow(c.cx, y + 2.2, zb + sd / 2 + .2, 1, 1.6, .1, dim(WARM, .45));
    }

    // Front: the ground boxes of the street row open as shops with lit counters and hand-lettered signs.

    for (const c of rows[nr - 1].cols[1]) {
      const fz = c.face;
      glow(c.cx, 1.35, fz + .15, c.L - 2, 1.9, .1, dim(pick(r, [WARM, WARM, PALE, PINK]), .55 + .3 * r()));
      prop('box', c.cx, 2.45, fz + .9, c.L - 1, .1, 1.8, pick(r, TARP));
      if (r() < .8) textSign(pick(r, SHOPS), c.cx, 2.85, fz + .2, Math.min(c.L - 2, 5), 1, 0, dim(pick(r, [RED, GOLD, AQUA, PALE]), .9));
      pool(c.cx, fz + 3, 4, dim(WARM, .1));
      for (let k = 0; k < 2; k++) prop('cyl', c.cx + (r() - .5) * c.L, 1.05, fz + 2 + r() * 2, .5, 1.7, .5, [.06 + .1 * r(), .06, .055]);
    }

    // Logistics yard: a bay of stacks along z under a rubber-tyred gantry, a truck lane at the front.

    const yx0 = sx1 + 5, yx1 = x + W / 2 - 2, yz0 = zs0, yz1 = z + D / 2 - 2;
    const ncol = Math.max(2, Math.min(6, Math.floor((yx1 - yx0 - 8) / (CW + .3)))), bx0 = yx0 + 4, bx1 = bx0 + ncol * (CW + .3);
    const slots = Math.max(1, Math.floor((yz1 - yz0 - 12) / (LONG + .6)));
    for (let i = 0; i < ncol; i++) for (let j = 0; j < slots; j++) {
      if (r() < .1) continue;
      const n = 1 + Math.floor(r() * 4), cx = bx0 + (i + .5) * (CW + .3), cz = yz0 + 1 + (j + .5) * (LONG + .6);
      for (let k = 0; k < n; k++) can(cx, .2 + k * CH, cz, false, LONG, tint(r));
    }
    const bz1 = yz0 + 1 + slots * (LONG + .6);
    for (let zz = yz0 + 2; zz < yz1 - 1; zz += 4) for (const mx2 of [bx0 - 3.2, bx1 + 3.2]) prop('box', mx2, .32, zz, .25, .04, 2, [.3, .28, .2]);
    prop('box', (yx0 + yx1) / 2, .32, bz1 + 1, yx1 - yx0 - 4, .04, .25, [.3, .25, .05]);

    // The gantry: two portal frames on tyres, side sills, a trolley and a spreader lifting a box.

    const GH = 21, gz = yz0 + 1 + LONG * .6 + r() * Math.max(0, (slots - 1) * LONG), lx = [bx0 - 1.6, bx1 + 1.6];
    for (const gx of lx) {
      for (const s of [-4, 4]) {
        mb(gx, GH / 2 + .6, gz + s, 1, GH, 1, YEL);
        prop('cyl', gx, .9, gz + s, 1.2, 1.2, 1.2, [.03, .03, .03], 0, Math.PI / 2);
      }
      mb(gx, 1.6, gz, 1.1, 1.1, 9.4, YEL);
      mb(gx, GH + .6, gz, 1.2, 1.4, 9.6, YEL);
      mbeam([gx, 2.2, gz - 4], [gx, GH, gz + 4], .45, YEL);
    }
    for (const s of [-4, 4]) mb((lx[0] + lx[1]) / 2, GH + 1.6, gz + s, lx[1] - lx[0] + 2.4, 1.4, 1.1, YEL);
    const tx = bx0 + (CW + .3) * (1 + Math.floor(r() * (ncol - 2)) + .5);
    mb(tx, GH + 2.9, gz, 4, 1.8, 9.2, [.3, .22, .03]);
    mb(lx[1] + .2, GH - 2, gz - 4.9, 2.4, 2.6, 2, [.3, .22, .03]);
    glow(lx[1] + .2, GH - 1.8, gz - 5.95, 1.8, 1, .1, dim(PALE, .6));
    const hy = 13;
    for (const s of [-1, 1]) for (const t of [-1, 1]) beam([tx + s * .8, GH + 2, gz + t * 3], [tx + s * .8, hy + CH + .5, gz + t * 3], .05, [.05, .05, .05]);
    mb(tx, hy + CH + .3, gz, 2.6, .45, LONG + .4, YEL);
    can(tx, hy, gz, false, LONG, dim(BOXES[0], 1.1));
    glow(tx, GH + 1.6, gz, 1.6, .2, 7.6, dim(MERC, 1.3));
    for (const gx of lx) beacon(gx, GH + 2, gz + 4, r);
    pool(tx, gz, 10, dim(MERC, .12));

    // Reach stacker in the truck lane: body, cab, counterweight, a raised boom with a box held crosswise.

    const rx = yx0 + (yx1 - yx0) * .3, rz = Math.min(yz1 - 8, bz1 + 3), ORG = [.32, .1, .03];
    mb(rx, 1.6, rz, 8.4, 2.2, 3.2, ORG);
    mb(rx - 4.4, 1.9, rz, 1.2, 2.6, 3.4, [.05, .05, .05]);
    mb(rx - 1.6, 3.9, rz, 2, 2.4, 2, [.05, .05, .055]);
    for (const s of [-1, 1]) glow(rx - 1.6, 4.1, rz + s * 1.06, 1.6, 1.4, .1, dim(WARM, .55));
    glow(rx - .55, 4.1, rz, .1, 1.4, 1.6, dim(WARM, .55));
    for (const u of [-2.8, 2.6]) for (const s of [-1, 1]) prop('cyl', rx + u, .95, rz + s * 1.6, 1.5, .8, 1.5, [.025, .025, .025], 0, Math.PI / 2);
    const tip = [rx + 6.2, 15.6, rz];
    mbeam([rx - 3, 3.4, rz], tip, .95, ORG);
    mbeam([rx - .2, 2.8, rz], [rx + 2, 7.2, rz], .6, STEEL);
    mb(tip[0] + .4, tip[1] - .3, rz, 2.4, .45, LONG - .5, YEL);
    can(tip[0] + .4, tip[1] - .55 - CH, rz, false, LONG, dim(BOXES[1], 1.2));
    glow(rx + 4.3, 2.4, rz, .1, .5, 1.6, dim(GOLD, .9));
    pool(rx + 6, rz, 6, dim(WARM, .1));

    // Floodlight masts at the yard's back corners: four-legged lattices with lamp heads. Their light falls in pale
    // shafts through the smog onto the yard, which marks the place from far off.

    const shafts = [], ac = [(yx0 + yx1) / 2, 0, (yz0 + yz1) / 2];
    const mast = (mx, mz, MH) => {
      for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) mbeam([mx + s * 1.3, .3, mz + t * 1.3], [mx + s * .45, MH, mz + t * .45], .28, STEEL);
      for (let y = 4; y < MH; y += 5) {
        const h = 1.3 - .85 * y / MH;
        mb(mx, y, mz + h, h * 2, .18, .18, STEEL);
        mb(mx, y, mz - h, h * 2, .18, .18, STEEL);
      }
      mb(mx, MH + .4, mz, 7, .5, 2.2, STEEL);
      mb(mx, MH + 1.8, mz, 7, 2.4, .3, STEEL);
      for (let k = -1; k <= 1; k++) for (const t of [-1, 1]) {
        glow(mx + k * 2.2, MH + 1.6, mz + t * .35, 1.8, 1.4, .3, [1.3, 1.6, 1.4]);
        put(GLOWS.sphere, mx + k * 2.2, MH + 1.6, mz + t * 1, 3, 2.4, 3, 0, 0, dim(MERC, .45));
      }
      beacon(mx, MH + 3.4, mz, r);
      const top = new THREE.Vector3(mx, MH + 1, mz), foot = new THREE.Vector3(lerp(mx, ac[0], .6), .3, lerp(mz, ac[2], .6));
      const axis = top.clone().sub(foot), L = axis.length(), g = new THREE.CylinderGeometry(1, 15, L, 20, 4, true), py = g.attributes.position;
      g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: py.count * 3 }, (_, i) => .2 + .8 * (py.getY(Math.floor(i / 3)) / L + .5) ** 2), 3));
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize()));
      g.translate(...top.clone().add(foot).multiplyScalar(.5).toArray());
      shafts.push(g);
      pool(foot.x, foot.z, 18, dim(MERC, .12));
    };
    mast(yx1 - 3, yz0 + 2, 48);
    mast(yx0 - 2.5, yz0 + 2, 38);

    // Gate: a guard booth, a red barrier, a fence with posts, the yard sign and a truck waiting.

    const fz = z + D / 2 - .6, gx2 = yx0 + (yx1 - yx0) * .62;
    for (let px = yx0; px <= yx1; px += 4) if (Math.abs(px - gx2) > 5) prop('box', px, 1.4, fz, .12, 2.4, .12, RAIL);
    for (const y of [.8, 2.4]) {
      prop('box', (yx0 + gx2 - 5) / 2, y, fz, gx2 - 5 - yx0, .06, .06, RAIL);
      prop('box', (gx2 + 5 + yx1) / 2, y, fz, yx1 - gx2 - 5, .06, .06, RAIL);
    }
    prop('box', gx2 - 6.4, 1.4, fz - 1.6, 2.4, 2.6, 2.4, [.12, .12, .11]);
    glow(gx2 - 6.4, 1.7, fz - .35, 1.8, .9, .1, dim(PALE, .5));
    prop('box', gx2 - 2.2, 1.1, fz, 5.6, .14, .14, [.35, .05, .04]);
    glow(gx2 + .5, 1.1, fz + .12, .3, .3, .1, dim(RED, .8));
    mb(gx2 - 6.4, 4.4, fz - .3, .25, 3.6, .25, STEEL);
    textSign('ЛОГИСТИКА 4', gx2 - 6.4, 6.6, fz - .1, 9, 2, 0, dim(MERC, 1.2));
    const tz = fz - 5, tkx = gx2 + 1;
    mb(tkx - 7.6, 1.9, tz, 2.6, 2.8, 2.6, [.15, .16, .18]);
    glow(tkx - 8.95, 2.4, tz, .1, 1, 2, dim(PALE, .4));
    mb(tkx - .2, .9, tz, 12.6, .5, 2.4, STEEL);
    can(tkx, 1.15, tz, true, LONG, dim(BOXES[4], 1.1));
    for (const u of [-7.6, -3, 3, 5]) for (const s of [-1, 1]) prop('cyl', tkx + u, .55, tz + s * 1.1, 1, .4, 1, [.025, .025, .025], 0, Math.PI / 2);
    glow(tkx - 8.95, 1.1, tz + .9, .1, .3, .4, dim(PALE, 1.3));

    // Pallets, drums and yard hands in orange vests along the fence.

    for (let k = 0; k < 8; k++) {
      const px = yx0 + 2 + r() * (yx1 - yx0 - 4), pz = fz - 1.4 - r() * 1.5;
      if (Math.abs(px - gx2) < 9) continue;
      if (r() < .5) prop('box', px, .2 + .45 * (1 + (k % 3)), pz, 1.2, .9 * (1 + (k % 3)), 1.2, [.14, .09, .05]);
      else for (let t = 0; t < 3; t++) prop('cyl', px + t * .7, .65, pz, .6, .9, .6, pick(r, [[.25, .05, .03], [.05, .1, .2], [.2, .2, .2]]));
    }
    for (let k = 0; k < 4; k++) prop('cyl', yx0 + 3 + r() * (yx1 - yx0 - 6), 1.05, bz1 + 1.5 + r() * 4, .55, 1.7, .55, [.4, .14, .02]);

    // A cargo drone hangs over the yard with a box slung under it.

    const dx = (yx0 + yx1) / 2 - 2, dz = scz - 4, DY = 58;
    mb(dx, DY, dz, 5, 1.2, 5, [.06, .06, .065]);
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      mbeam([dx, DY, dz], [dx + s * 4.6, DY + .4, dz + t * 4.6], .35, [.06, .06, .065]);
      put(GLOWS.ring, dx + s * 4.6, DY + .7, dz + t * 4.6, 4.4, 1, 4.4, 0, 0, [.18, .2, .22]);
      glow(dx + s * 4.6, DY + .1, dz + t * 4.6, 1.3, .5, 1.3, t > 0 ? [.2, 1.4, .3] : [1.4, .15, .1]);
    }
    for (const s of [-1, 1]) for (const t of [-1, 1]) beam([dx + s * .8, DY - .6, dz + t * 2], [dx + s * .8, DY - 6, dz + t * 4], .05, [.05, .05, .05]);
    can(dx, DY - 6 - CH, dz, false, LONG, dim(BOXES[2], 1.2));
    glow(dx, DY - .7, dz, 1.4, .2, 1.4, [1.5, 1.5, 1.5]);
    beacon(dx, DY + 1.2, dz, r);

    // Steam from the slab's vents and the lane fires.

    for (let k = 0; k < 3; k++) puff(x - W * .3 + r() * W * .4, sh + 3 + k * 3, zb, 3 + k, [.08, .085, .09]);

    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: ribs(), roughness: .8, metalness: .3 });
    H.decor.add(new THREE.Mesh(mergeGeometries(parts), mat));
    H.decor.add(new THREE.Mesh(mergeGeometries(shafts), new THREE.MeshBasicMaterial({
      color: new THREE.Color(...MERC), vertexColors: true, transparent: true, opacity: .07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })));
    return { face: [0, 1], span: 110 };
  }

  return {
    rs_containers: { at: [497, 915], label: 'Stalingrad Container Town', labelY: 52, minSide: 56, reach: 260, face: [0, 1], build: town },
  };
}
