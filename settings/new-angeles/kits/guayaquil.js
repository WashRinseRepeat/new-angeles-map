// Guayaquil: two faces at night. Antiguo is a dark mass of dead proto-arcologies with fires and few windows.
// Nuevo is a brighter layered cluster with fat sky bridges round the Jack Weyland Arcology. The Waterways get
// quays, raft slums and boat lamps. Kits read H.subareaAt and the distance to the JWA to pick a face.

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { kits as favelaKits } from './favela.js';
import { sights as nuevoSights } from './gye-nuevo.js';
import { sights as waterSights } from './gye-water.js';
import { sights as antiguoSights } from './gye-antiguo.js';
import { MAP } from '../map.js';
import { K } from '../ground.js';

const W2 = ([u, v]) => [(u - 680) * MAP.scale, (v - 390) * MAP.scale];
const JWA_AT = [935, 1515], JWA = W2(JWA_AT), PENAS = W2([1030, 1300]), XIMENA = W2([930, 1260]);

// Antiguo and Nuevo dials from design/districts/guayaquil.md. A kit blends them by its Nuevo weight n.

const ANT = { lit: .07, grime: 1, neon: .2, w: .15, base: [.09, .08, .07], win: [1, .55, .25] };
const NUE = { lit: .3, grime: .45, neon: .65, w: .6, base: [.1, .1, .11], win: [.85, .85, .7] };
const ASIGNS = [[1.5, .3, .1], [1.4, .9, .1], [.2, 1.2, .5]];
const NSIGNS = [[1.6, .2, .3], [1.5, .8, .2], [1.2, .2, 1.4]];
const FIRE = [1.7, .62, .14], TUNG = [1, .6, .3], SODIUM = [1.3, .6, .15], LED = [.5, .58, .95], GOLD = [1.5, .95, .35];
const SMOG = [.07, .06, .055], CONC = [.08, .075, .07], FOAM = [.13, .13, .14], WATER = [.008, .01, .014], WOOD = [.09, .06, .035];
const JUNK = [[.1, .06, .04], [.07, .07, .08], [.12, .09, .05], [.05, .06, .05], [.14, .05, .04]];
const TARP = [[.05, .09, .2], [.2, .07, .04], [.05, .14, .1], [.2, .16, .05], [.1, .1, .1], [.18, .06, .12]];
const HULL = [[.06, .04, .03], [.04, .05, .06], [.1, .05, .03], [.03, .06, .05]];
const PASTEL = [[.34, .18, .2], [.17, .25, .32], [.32, .28, .14], [.18, .29, .2], [.33, .2, .11], [.26, .21, .32], [.3, .3, .27]];
const WORDS_N = ['14K', 'CASINO', 'KARAOKE', 'HOTEL', 'FARMACIA', 'DRAGÓN', 'SALÓN', 'CLUB', 'MASAJES', 'BANCO'];
const WORDS_A = ['AGUA', 'REPARO', 'COMIDA', 'BATERÍAS', 'SE VENDE'];

// A tiny ry skips the engine's facade kibble on glass and foam volumes.

const NOK = 1e-4;

const pick = (r, a) => a[Math.floor(r() * a.length)];
const dim = (rgb, f) => rgb.map(c => c * f);

function inPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[j], [bx, bz] = poly[i];
    if ((az > z) !== (bz > z) && x < ax + (z - az) * (bx - ax) / (bz - az)) inside = !inside;
  }
  return inside;
}

// Shared tools for lot kits, block kits and landmarks, built once per H.

let TOOLS = null;
function tools(H) {
  if (TOOLS?.H === H) return TOOLS;
  const { SKINS, FACES, bld, glow, prop, lerp, smooth, puff, pool, flickerGlow, textSign } = H;
  const waters = () => H.CITY.water ?? [];
  const wet = (X, Z) => waters().some(w => inPoly(X, Z, w.poly));

  // Local lot frame to world and back. Null frame (showcase) is the identity.

  const toWorld = (x, z) => {
    const f = H.frame();
    if (!f) return [x, z];
    const dx = x - f.cx, dz = z - f.cz;
    return [(f.tx ?? f.cx) + dx * f.c + dz * f.s, (f.tz ?? f.cz) - dx * f.s + dz * f.c];
  };
  const toLocal = (X, Z) => {
    const f = H.frame();
    if (!f) return [X, Z];
    const dX = X - (f.tx ?? f.cx), dZ = Z - (f.tz ?? f.cz);
    return [f.cx + dX * f.c - dZ * f.s, f.cz + dX * f.s + dZ * f.c];
  };
  const dims = (s, m) => { const f = H.frame(); return f?.w ? [Math.min(f.w - 2, m), Math.min(f.d - 2, m)] : [s, s]; };
  const front = () => H.frame()?.front ?? { x: 0, z: 1 };

  // The lot side that faces water, probed a little past each edge.

  const shore = (x, z) => {
    const f = H.frame();
    if (!f?.w) return null;
    for (const [nx, nz] of FACES) for (const o of [6, 18, 32]) {
      const [X, Z] = toWorld(x + nx * (f.w / 2 + o), z + nz * (f.d / 2 + o));
      if (wet(X, Z)) return { x: nx, z: nz };
    }
    return null;
  };

  const tone = (st, n, k) => {
    const o = { ...st };
    for (const key of ['lit', 'grime', 'neon', 'w']) o[key] = lerp(st[key], lerp(ANT[key], NUE[key], n), k);
    for (const key of ['base', 'win']) o[key] = st[key].map((v, i) => lerp(v, lerp(ANT[key][i], NUE[key][i], n), k));
    o.signs = n > .5 ? NSIGNS : ASIGNS;
    return o;
  };

  // Where a kit stands: Nuevo weight n (1 at the JWA), shore side, sub-area and its toned style.
  // In the showcase st.w stands in for n and the middle column plays the Waterways.

  const ctx = (x, z, st, nMin = 0) => {
    if (st.gye && st.gye.nMin === nMin) return st.gye;
    const f = H.frame(), k = st.mix?.find(m => m[0] === 'guayaquil')?.[1] ?? 1;
    let n = st.w, wetSide = null, sub = null, X = x, Z = z;
    if (f) {
      [X, Z] = toWorld(x, z);
      sub = H.subareaAt(X, Z);
      n = smooth(700, 200, Math.hypot(X - JWA[0], Z - JWA[1]));
      if (sub === 'Nuevo Guayaquil') n = Math.max(n, .55);
      else if (sub === 'Antiguo Guayaquil') n = Math.min(n, .3);
      wetSide = shore(x, z);
    } else if (st.w > .3 && st.w < .7) wetSide = { x: 0, z: 1 };
    n = Math.max(n, nMin);
    const c = { n, k, sub, X, Z, wet: wetSide, nMin, showcase: !f };
    c.st = { ...tone(st, n, k), gye: c };
    return c;
  };

  // Barrel or room fire: a flickering ember, a warm pool on the ground and a smoke puff.

  const fire = (x, y, z, r, s = 1) => {
    flickerGlow(x, y, z, .9 * s, 1.1 * s, .9 * s, dim(FIRE, .7 + .4 * r()), r);
    if (y < 2) pool(x, z, 5 * s, [.12, .05, .01]);
    if (r() < .6) puff(x, y + 3 * s, z, 2 + 2 * s, SMOG);
  };

  // Lit patch on a building face: face n, along offset, height y.

  const facePatch = (x, z, w, d, n, along, y, sw, sh, rgb) =>
    glow(x + n[0] * (w / 2 + .05) - n[1] * along, y, z + n[1] * (d / 2 + .05) + n[0] * along, n[0] ? .1 : sw, sh, n[0] ? sw : .1, rgb);

  // A stack of storeys from different decades. Each layer sets back, changes skin and gets a light band
  // at the joint; some joints throw out a lit annex sideways. Returns the top.

  const layered = (x, z, W, D, h, S, r, o = {}) => {
    const n = o.layers ?? 3 + Math.floor(r() * 3), shares = Array.from({ length: n }, (_, k) => (k ? .7 + .6 * r() : .5 + .3 * r()));
    const tot = shares.reduce((a, b) => a + b, 0), skins = [SKINS.grid, SKINS.bands, SKINS.curtain, SKINS.fins];
    const accent = pick(r, NSIGNS);
    let y = o.y0 ?? 0, w = W, d = D, ox = 0, oz = 0;
    for (let k = 0; k < n; k++) {
      const lh = h * shares[k] / tot, era = k / Math.max(1, n - 1);
      const L = { ...S, base: S.base.map((c, i) => c * (.8 + .4 * r()) + [0, .005, .02][i] * era), win: era > .5 ? [.72, .84, .95] : S.win, lit: S.lit * (.8 + .7 * r()) };
      bld(x + ox, z + oz, w, d, lh, L, r, { y0: y, roof: false, skin: skins[(k + Math.floor(r() * 4)) % 4], ry: NOK });
      y += lh;
      if (k < n - 1) {
        prop('box', x + ox, y + .3, z + oz, w + 1.6, .7, d + 1.6, [.04, .04, .045]);
        glow(x + ox, y - .4, z + oz, w + .25, .35, d + .25, dim(k % 2 ? accent : [1, .85, .6], .45));
        if (r() < .45) {
          const f = FACES[Math.floor(r() * 4)], aw = 6 + r() * 7, ah = 8 + r() * 6, span = (f[0] ? d : w) * .6;
          bld(x + ox + f[0] * (w / 2 + aw / 2), z + oz + f[1] * (d / 2 + aw / 2), f[0] ? aw : span, f[0] ? span : aw, ah, { ...L, lit: .6 }, r,
            { y0: y - ah - 2, roof: false, skin: SKINS.curtain, ry: NOK });
          glow(x + ox + f[0] * (w / 2 + aw / 2), y - ah - 2.2, z + oz + f[1] * (d / 2 + aw / 2), f[0] ? aw * .8 : span * .8, .15, f[0] ? span * .8 : aw * .8, dim(accent, .4));
        }
        w *= .74 + .14 * r(); d *= .74 + .14 * r();
        ox += (r() - .5) * W * .12; oz += (r() - .5) * D * .12;
      }
    }
    return { x: x + ox, z: z + oz, w, d, y, accent };
  };

  // Moored boat: hull, cabin, a lamp and its reflection. Long axis on local x when along is true.

  const boat = (x, z, len, along, r, y = .12) => {
    const bw = len * (.28 + .08 * r()), c = pick(r, HULL);
    prop('box', x, y + .5, z, along ? len : bw, 1.1, along ? bw : len, c);
    if (r() < .7) prop('box', x - (along ? len * .15 : 0), y + 1.7, z - (along ? 0 : len * .15), along ? len * .35 : bw * .8, 1.3, along ? bw * .8 : len * .35, dim(c, 1.6));
    if (r() < .75) {
      const rgb = r() < .75 ? [1.3, .7, .3] : [.9, 1, 1.1];
      glow(x, y + 2.8, z, .35, .35, .35, rgb);
      pool(x, z, 4 + len * .3, dim(rgb, .06));
    }
  };

  // Neon word on a face.

  const word = (x, z, w, d, y, face, text, rgb, size = 1) => {
    const n = FACES[face], ww = Math.min(size * 8, (n[0] ? d : w) * .8);
    textSign(text, x + n[0] * (w / 2 + .3), y, z + n[1] * (d / 2 + .3), ww, ww / 4, Math.atan2(n[0], n[1]), rgb);
  };

  // Street-facing frame round (x, z). a runs out along the front normal, b along the front face.

  const facing = (x, z) => {
    const fr = front(), tx = -fr.z, tz = fr.x;
    const at = (a, b) => [x + fr.x * a + tx * b, z + fr.z * a + tz * b];
    const sz = (fa, fb) => (fr.x ? [fa, fb] : [fb, fa]);
    return {
      fr, at, sz, yaw: Math.atan2(fr.x, fr.z),
      span: (w, d) => (fr.x ? d : w), deep: (w, d) => (fr.x ? w : d),
      box: (a, b, y, fa, h, fb, rgb, kind = 'box') => { const [px, pz] = at(a, b), [sx, sz2] = sz(fa, fb); return prop(kind, px, y, pz, sx, h, sz2, rgb); },
      lit: (a, b, y, fa, h, fb, rgb) => { const [px, pz] = at(a, b), [sx, sz2] = sz(fa, fb); return glow(px, y, pz, sx, h, sz2, rgb); },
    };
  };

  TOOLS = { H, facing, wet, toWorld, toLocal, dims, front, ctx, tone, fire, facePatch, layered, boat, word, waters };
  return TOOLS;
}

export function kits(H) {
  const { SKINS, FACES, bld, glow, prop, puff, pool, sign, neon, holo, beacon, roof, helipad, stringLights, textSign, flickerGlow, lerp } = H;
  const T = tools(H), { ctx, dims, front, facing, fire, facePatch, layered, boat, word } = T;

  // Favela kits from Base de Cayambe serve Antiguo's low housing.

  const favela = favelaKits(H);

  const cable = (a, c, rgb = [.04, .04, .04], t = .08) => H.beam(a, c, t, rgb);
  const laundry = (a, c, r) => {
    cable(a, c, [.06, .06, .06], .05);
    for (let k = 1 + Math.floor(r() * 3); k > 0; k--) {
      const t = .15 + r() * .7;
      prop('box', lerp(a[0], c[0], t), lerp(a[1], c[1], t) - .45, lerp(a[2], c[2], t), .7, .8, .7, pick(r, TARP), Math.atan2(c[0] - a[0], c[2] - a[2]));
    }
  };

  const K = {
    // Gutted skyscraper: a dark body with squatter fires, a bare frame top with missing floors, smog.

    gye_deadtower(x, z, s, st, b, r) {
      const c = ctx(x, z, st), S = c.st, [W, D] = dims(s, 40);
      const w = W * (.7 + .25 * r()), d = D * (.7 + .25 * r()), h = (55 + 145 * r() ** 1.4) * Math.min(b, 1.4), cut = h * (.55 + .3 * r());
      bld(x, z, w, d, cut, { ...S, lit: S.lit * .5 }, r, { skin: SKINS.sparse, roof: false });
      const fh = h - cut, ny = Math.max(1, Math.floor(fh / 4));

      // Frame columns stand at the corners and mid sides and survive up to floor lv. Each broken slab hangs off a
      // corner column that reaches it. A column ends at the highest slab it holds, so no slab, column or mast floats.

      const cols = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]].filter(() => r() >= .25)
        .map(([i, j]) => ({ x: i * (w / 2 - .5), z: j * (d / 2 - .5), corner: i && j, lv: 1 + Math.floor(r() * ny) }));
      const deck = { x: 0, z: 0, w, d, y: 0 }, slabs = [];
      for (let k = 1; k <= ny; k++) if (r() < .7 - .4 * k / ny) {
        const held = cols.filter(q => q.corner && q.lv >= k);
        if (!held.length) continue;
        const q = pick(r, held), sw = w * (.45 + .55 * r()), sd = d * (.45 + .55 * r());
        const l = { x: Math.sign(q.x) * (w - sw) / 2, z: Math.sign(q.z) * (d - sd) / 2, w: sw, d: sd, y: k * 4 };
        slabs.push(l);
        prop('box', x + l.x, cut + l.y, z + l.z, sw, .35, sd, CONC);
      }
      for (const q of cols) {
        const top = Math.max(0, ...slabs.filter(l => l.y <= q.lv * 4 && Math.abs(q.x - l.x) <= l.w / 2 && Math.abs(q.z - l.z) <= l.d / 2).map(l => l.y));
        if (top) prop('box', x + q.x, cut + top / 2, z + q.z, .9, top, .9, CONC);
      }
      const floor = () => slabs.length && r() < .6 ? pick(r, slabs) : deck;
      for (let k = 1 + Math.floor(r() * 3); k > 0; k--) {
        const l = floor();
        fire(x + l.x + (r() - .5) * l.w * .6, cut + l.y + .9, z + l.z + (r() - .5) * l.d * .6, r, 1.2);
      }
      for (let k = 3 + Math.floor(r() * 7); k > 0; k--) {
        const n = FACES[Math.floor(r() * 4)], along = (r() - .5) * ((n[0] ? d : w) - 3);
        facePatch(x, z, w, d, n, along, 4 + r() * (cut - 6), 1.6, 1.3, r() < .6 ? dim(FIRE, .45) : dim(TUNG, .6));
      }
      if (r() < .45) {
        const l = slabs.at(-1) ?? deck;
        prop('lattice', x + l.x + (r() - .5) * l.w * .3, cut + l.y + 9, z + l.z + (r() - .5) * l.d * .3, 2.5, 18, 2.5, [.8, .8, .8]);
      }
      for (let k = 1 + Math.floor(r() * 2); k > 0; k--) puff(x + (r() - .5) * w, h * (.4 + .5 * r()), z + (r() - .5) * d, 12 + r() * 12, SMOG);
      const f = front();
      fire(x + f.x * (w / 2 + 2.5), .8, z + f.z * (d / 2 + 2.5), r, .7);
      if (r() < .35) sign(x, z, w, d, 6, S, r, dim(pick(r, ASIGNS), .7), { blade: false, sh: 1.2, y: 4 });
    },

    // Fortified gang block: junk walls, razor wire, sentry towers, a gate sign and barrel fires.

    gye_barricade(x, z, s, st, b, r) {
      const c = ctx(x, z, st), S = c.st, [W, D] = dims(s, 50), fr = front();
      for (const [nx, nz] of FACES) {
        const span = nx ? D : W, gate = nx === fr.x && nz === fr.z;
        for (let u = -span / 2; u < span / 2 - .5;) {
          const seg = Math.min(span / 2 - u, 3 + r() * 5), m = u + seg / 2;
          if (!(gate && Math.abs(m) < 4)) {
            const hh = 2.5 + r() * 3;
            prop('box', x + nx * W / 2 - nz * m, hh / 2, z + nz * D / 2 + nx * m, nx ? .9 : seg, hh, nx ? seg : .9, pick(r, JUNK), 0, (r() - .5) * .06);
          }
          u += seg;
        }
        for (const y of [6, 6.6]) prop('box', x + nx * W / 2, y, z + nz * D / 2, nx ? .12 : W, .12, nx ? D : .12, [.18, .17, .16]);
      }
      for (const [sx, sz] of [[-1, -1], [1, 1]]) {
        const px = x + sx * (W / 2 - 1.5), pz = z + sz * (D / 2 - 1.5);
        prop('box', px, 5, pz, 1, 10, 1, CONC);
        prop('box', px, 11, pz, 3.2, 2.4, 3.2, pick(r, JUNK));
        glow(px - sx * 1.7, 11, pz - sz * 1.7, .5, .4, .5, [1.3, 1.25, 1]);
        pool(px - sx * 8, pz - sz * 8, 7, [.06, .06, .05]);
        beacon(px, 12.8, pz, r);
      }
      for (let k = 1 + Math.floor(r() * 3); k > 0; k--) {
        const bw = 6 + r() * (W * .35), bd = 6 + r() * (D * .35), h = (6 + r() * 18) * Math.min(b, 1.3);
        bld(x + (r() - .5) * (W - bw - 4), z + (r() - .5) * (D - bd - 4), bw, bd, h, { ...S, lit: .12 }, r, { skin: SKINS.sparse });
      }
      const gx = x + fr.x * (W / 2 + .5), gz = z + fr.z * (D / 2 + .5), ry = Math.atan2(fr.x, fr.z);
      textSign(r() < .5 ? 'LOS SCORPIONES' : '14K', gx, 7.6, gz, 8, 2, ry, r() < .6 ? [1.5, .22, .1] : [1.4, .85, .12]);
      for (let k = 2 + Math.floor(r() * 2); k > 0; k--) fire(x + (r() - .5) * W * .7, .8, z + (r() - .5) * D * .7, r, .8);
      prop('box', x + (r() - .5) * W * .5, .7, z + (r() - .5) * D * .5, 1.9, 1.3, 4.3, [.03, .025, .02], r() * 3);
    },

    // Barrio Las Peñas: pastel two-storey houses on hill terraces with a lit stair street up the middle.

    gye_colonial(x, z, s, st, b, r) {
      const c = ctx(x, z, st), S = c.st, [W, D] = dims(s, 52), fr = front();
      const ax = fr.z !== 0, L = ax ? W : D, Sd = ax ? D : W, sgn = -(ax ? fr.z : fr.x) || 1;
      const rows = Math.max(2, Math.min(5, Math.floor(Sd / 9))), rd = Sd / rows;
      const at = (u, v) => ax ? [x + u, z + v] : [x + v, z + u];
      const sz = (su, sv) => ax ? [su, sv] : [sv, su];
      const stairs = [];
      for (let k = 0; k < rows; k++) {
        const v = sgn * (-Sd / 2 + (k + .5) * rd), y0 = k * 2.6;
        if (k) { const [px, pz] = at(0, v), [a, e] = sz(L, rd); prop('box', px, y0 / 2, pz, a, y0, e, [.055, .045, .035]); }
        for (let u = -L / 2 + .4; u < L / 2 - 3;) {
          const hw = 4 + r() * 3, m = u + hw / 2;
          if (Math.abs(m) > 3) {
            const hh = 5.5 + r() * 2.3, [px, pz] = at(m, v), [a, e] = sz(hw - .3, rd * .7), base = pick(r, PASTEL);
            bld(px, pz, a, e, hh, { ...S, base, win: [1, .72, .42], lit: .5, grime: .35 }, r, { y0, roof: false, skin: SKINS.grid });
            bld(px, pz, a + .4, e + .4, 1.8, { ...S, base: [.16, .06, .04], lit: 0 }, r, { y0: y0 + hh, shape: 'pyr', roof: false });
            if (r() < .5) { const [bx, bz] = at(m, v - sgn * rd * .38), [ba, be] = sz(hw * .6, .9); prop('box', bx, y0 + 3.4, bz, ba, .2, be, dim(base, .6)); glow(bx, y0 + 4.1, bz, ba * .9, .06, be * .9, [.4, .25, .1]); }
          }
          u += hw;
        }
        const [px, pz] = at(0, v), [a, e] = sz(4.5, rd);
        prop('box', px, y0 + .3, pz, a, .6, e, [.09, .085, .08]);
        stairs.push([...at(2.6, v), y0 + 3.4]);
        pool(px, pz, 4, [.1, .07, .03]);
      }
      for (let k = 0; k + 1 < stairs.length; k++) stringLights([stairs[k][0], stairs[k][2], stairs[k][1]], [stairs[k + 1][0], stairs[k + 1][2], stairs[k + 1][1]], .3, 3, [1.4, .9, .45]);
      if (stairs[0]) glow(stairs[0][0], stairs[0][2], stairs[0][1], .4, .4, .4, [1.5, .95, .5]);
    },

    // Nuevo layered tower: new storeys on old, set back at each layer, a lit annex thrown sideways.

    gye_layertower(x, z, s, st, b, r) {
      const c = ctx(x, z, st, .5), S = c.st, [W, D] = dims(s, 46);
      const h = (110 + 300 * r() * (.35 + .65 * c.n)) * Math.min(b, 1.5);
      const t = layered(x, z, W * .92, D * .92, h, S, r);
      neon(x, z, W * .92, D * .92, 14, S, r);
      for (let k = 1 + Math.floor(r() * 2); k > 0; k--) word(x, z, W * .92, D * .92, 20 + r() * 50, Math.floor(r() * 4), pick(r, WORDS_N), dim(pick(r, NSIGNS), .7 + .4 * r()), 1.4);
      if (r() < S.neon * .6) holo(x, z, W * .92, D * .92, 30 + r() * 40, r, undefined, 18);
      roof(t.x, t.z, t.w, t.d, t.y, S, r);
      if (r() < .35 && Math.min(t.w, t.d) > 14) helipad(t.x, t.z, Math.min(t.w, t.d) * .7, t.y, r);
      else { const mh = 10 + r() * 30; prop('cyl', t.x, t.y + mh / 2, t.z, .5, mh, .5, [.12, .12, .13]); beacon(t.x, t.y + mh + .4, t.z, r); }
      if (h > 250) sign(t.x, t.z, t.w, t.d, t.y, S, r, t.accent, { blade: true, sh: 18, y: t.y - 14 });
    },

    // Hardfoam plinth: a blank grey podium with no doors, a sealed deck of LED walkways and a tower on top.

    gye_foamplinth(x, z, s, st, b, r) {
      const c = ctx(x, z, st, .5), S = c.st, [W, D] = dims(s, 56), ph = 10 + 26 * r();
      bld(x, z, W, D, ph, { ...S, base: FOAM, lit: 0, grime: .3 }, r, { skin: SKINS.sparse, roof: false, ry: NOK });
      for (let k = 4 + Math.floor(r() * 4); k > 0; k--) {
        const n = FACES[Math.floor(r() * 4)], along = (r() - .5) * ((n[0] ? D : W) - 4), dia = 3 + r() * 4, fh = ph * (.4 + .6 * r());
        prop('cyl', x + n[0] * W / 2 - n[1] * along, fh / 2, z + n[1] * D / 2 + n[0] * along, dia, fh, dia, dim(FOAM, .85 + .2 * r()));
      }
      const tw = W * (.4 + .2 * r()), td = D * (.4 + .2 * r()), tx = x + (r() - .5) * (W - tw) * .5, tz = z + (r() - .5) * (D - td) * .5;
      glow(x, ph + .15, tz, W * .92, .1, .6, dim(LED, .8));
      glow(tx, ph + .15, z, .6, .1, D * .92, dim(LED, .8));
      for (let k = 2 + Math.floor(r() * 3); k > 0; k--) {
        const kx = x + (r() - .5) * W * .8, kz = z + (r() - .5) * D * .8;
        if (Math.abs(kx - tx) < tw / 2 + 2 && Math.abs(kz - tz) < td / 2 + 2) continue;
        prop('box', kx, ph + 1.4, kz, 3, 2.8, 2.4, [.07, .07, .08]);
        glow(kx, ph + 1.3, kz + 1.25, 2.6, 1.8, .1, dim(pick(r, [[1.3, .8, .4], [1, .3, 1.1], [.4, 1.1, 1.2]]), .7));
        pool(kx, kz, 5, [.06, .05, .07]);
      }
      for (let k = 2 + Math.floor(r() * 3); k > 0; k--) {
        const px = x + (r() - .5) * W * .85, pz = z + (r() - .5) * D * .85;
        prop('box', px, ph + .5, pz, 2, 1, 2, [.05, .05, .05]);
        prop('cone', px, ph + 3, pz, 2.4, 4, 2.4, [.02, .06, .03]);
      }
      if (r() < .8) {
        const t = layered(tx, tz, tw, td, (30 + 110 * r()) * Math.min(b, 1.4), S, r, { y0: ph, layers: 2 + Math.floor(r() * 2) });
        neon(tx, tz, tw, td, ph + 10, S, r);
        roof(t.x, t.z, t.w, t.d, t.y, S, r);
      }
      if (r() < .5) sign(x, z, W, D, ph, S, r, dim([.2, 1.2, .5], .5), { blade: false, sh: 1.4, y: ph * .4 });
    },

    // Ximena: slim residential slabs, tiny flats stacked into the sky, all windows and no signs.

    gye_ximena(x, z, s, st, b, r) {
      const c = ctx(x, z, st), S = c.st, [W, D] = dims(s, 60), along = W >= D, L = (along ? W : D) - 2, Sd = along ? D : W;
      const t = Math.min(Sd - 2, 11 + r() * 6), twin = Sd > 2 * t + 8, h = (100 + 180 * r()) * Math.min(b, 1.4);
      const X = { ...S, lit: .4 + .15 * r(), win: [1, .74, .44], grime: Math.max(S.grime, .7) };
      const offs = twin ? [-(Sd / 2 - t / 2 - 1), Sd / 2 - t / 2 - 1] : [0];
      const tops = [];
      for (const o of offs) {
        const hh = h * (.85 + .3 * r()), px = along ? x : x + o, pz = along ? z + o : z;
        bld(px, pz, along ? L : t, along ? t : L, hh, X, r, { skin: SKINS.grid, roof: false, ry: NOK });
        roof(px, pz, along ? L : t, along ? t : L, hh, X, r);
        for (let k = 2 + Math.floor(r() * 4); k > 0; k--) {
          const u = (r() - .5) * (L - 4), y = 10 + r() * (hh - 20), side = o ? Math.sign(o) : (r() < .5 ? 1 : -1), off = t / 2 + .5;
          prop('dish', along ? px + u : px + side * off, y, along ? pz + side * off : pz + u, 1.6, 1.6, 1.6, [.3, .3, .3], along ? (side > 0 ? 0 : Math.PI) : side * Math.PI / 2, -.4);
        }
        tops.push(hh);
      }
      if (twin) for (let k = 0; k < 3; k++) {
        const y = 20 + r() * (Math.min(...tops) - 30), u = (r() - .5) * L * .7, gap = Sd - 2 * t - 2;
        bld(along ? x + u : x, along ? z : z + u, along ? 3 : gap + 1, along ? gap + 1 : 3, 3, { ...X, lit: .7 }, r, { y0: y, roof: false, skin: SKINS.bands, ry: NOK });
      }
    },

    // Waterfront quay: a concrete edge with jetties into a small harbour, moored boats, a crane and food carts.

    gye_quay(x, z, s, st, b, r) {
      const c = ctx(x, z, st), S = c.st, [W, D] = dims(s, 56), dir = c.wet ?? { x: 0, z: 1 };
      const Lu = dir.x ? D : W, Lv = dir.x ? W : D;
      const at = (u, v) => [x + dir.x * v - dir.z * u, z + dir.z * v + dir.x * u];
      const sz = (su, sv) => dir.x ? [sv, su] : [su, sv];
      const bd = Lv * (.38 + .12 * r()), bv = Lv / 2 - bd / 2, edge = Lv / 2 - bd;
      { const [px, pz] = at(0, bv), [a, e] = sz(Lu, bd); prop('box', px, .06, pz, a, .1, e, WATER); }
      { const [px, pz] = at(0, -bd / 2), [a, e] = sz(Lu, Lv - bd); prop('box', px, .4, pz, a, .8, e, CONC); }
      for (let k = 3 + Math.floor(r() * 3); k > 0; k--) {
        const [px, pz] = at((r() - .5) * Lu * .9, edge + .4), [a, e] = sz(1.5 + r() * 3, 1 + r());
        prop('box', px, .25, pz, a, .6, e, dim(CONC, .8), r() * .4, (r() - .5) * .5);
      }
      for (let u = -Lu / 2 + 3; u < Lu / 2; u += 6 + r() * 4) { const [px, pz] = at(u, edge - .6); prop('cyl', px, 1.2, pz, .5, .8, .5, [.1, .1, .1]); }
      const jets = 1 + Math.floor(r() * Math.min(3, Lu / 14));
      for (let j = 0; j < jets; j++) {
        const u = (j + .5) * Lu / jets - Lu / 2, len = bd * (.6 + .3 * r());
        const [px, pz] = at(u, edge + len / 2), [a, e] = sz(1.8, len);
        prop('box', px, .55, pz, a, .2, e, WOOD);
        const [ex, ez] = at(u, edge + len);
        prop('cyl', ex, 1.6, ez, .2, 2.4, .2, [.05, .05, .05]);
        glow(ex, 2.9, ez, .4, .4, .4, [1.3, .75, .3]);
        pool(ex, ez, 6, [.09, .05, .02]);
        for (const side of [-1, 1]) if (r() < .75) {
          const blen = 5 + r() * Math.min(9, Lu / jets - 4), [bx, bz] = at(u + side * (blen * .16 + 1.8), edge + len * (.3 + .4 * r()));
          boat(bx, bz, blen, !!dir.x, r);
        }
      }
      const shw = Lu * (.3 + .3 * r()), shd = (Lv - bd) * .45, [sx, sz2] = at((r() - .5) * (Lu - shw), -Lv / 2 + shd / 2 + 1), [a, e] = sz(shw, shd);
      bld(sx, sz2, a, e, 6 + r() * 6, { ...S, lit: .1 }, r, { skin: SKINS.sparse, y0: .8 });
      if (r() < .6) {
        const u = (r() - .5) * Lu * .6, [cx, cz] = at(u, edge - 3), [hx, hz] = at(u, edge + bd * .7);
        prop('lattice', cx, 11, cz, 2.2, 20, 2.2, [.9, .7, .4]);
        H.beam([cx, 20.5, cz], [hx, 20.5, hz], .8, [.2, .13, .05]);
        cable([hx, 20, hz], [hx, 8, hz]);
        beacon(cx, 21.5, cz, r);
      }
      const carts = [];
      for (let k = 1 + Math.floor(r() * 3); k > 0; k--) {
        const [px, pz] = at((r() - .5) * Lu * .8, edge - 2.5 - r() * 3);
        prop('box', px, 1.5, pz, 2, 1.2, 1.4, pick(r, TARP));
        glow(px, 1.4, pz, 1.6, .6, 1.5, [1.2, .65, .25]);
        pool(px, pz, 4, [.1, .05, .02]);
        carts.push([px, 3.2, pz]);
      }
      if (carts.length > 1) stringLights(carts[0], carts[1], .5, 5, [1.4, .7, .3]);
    },

    // Raft slum: chained ships and junks as floating flats in a black basin, with shacks, laundry and lamps.

    gye_raftslum(x, z, s, st, b, r) {
      const c = ctx(x, z, st), S = c.st, [W, D] = dims(s, 54), along = W >= D, L = along ? W : D, Sd = along ? D : W;
      prop('box', x, .06, z, W, .1, D, WATER);
      const rows = Sd > 22 ? 2 : 1, decks = [];
      for (let q = 0; q < rows; q++) {
        const v = rows === 1 ? 0 : (q - .5) * Sd * .5;
        let u = -L / 2 + 1;
        while (u < L / 2 - 6) {
          const hl = Math.min(L / 2 - u - 1, 9 + r() * 12), hb = Math.min(Sd / rows - 2, 4 + r() * 4), m = u + hl / 2;
          const px = along ? x + m : x + v, pz = along ? z + v : z + m, col = pick(r, HULL), hh = 2 + r() * 2;
          prop('box', px, hh / 2, pz, along ? hl : hb, hh, along ? hb : hl, col, (r() - .5) * .06);
          let y = hh;
          for (let k = r() < .4 ? 2 : 1; k > 0; k--) {
            const sw = hl * (.35 + .3 * r()), sd = hb * .8, sh = 2.4 + r(), ox = (r() - .5) * (hl - sw) * .7;
            bld(along ? px + ox : px, along ? pz : pz + ox, along ? sw : sd, along ? sd : sw, sh, { ...S, lit: .35 + .3 * r(), base: dim(pick(r, JUNK), 1.3) }, r, { y0: y, roof: false, skin: SKINS.sparse, ry: NOK });
            prop('box', along ? px + ox : px, y + sh + .1, along ? pz : pz + ox, (along ? sw : sd) + .6, .1, (along ? sd : sw) + .6, pick(r, TARP), 0, (r() - .5) * .2);
            y += sh;
          }
          decks.push([px, y, pz]);
          if (r() < .7) { const lx = px + (along ? 0 : hb / 2), lz = pz + (along ? hb / 2 : 0); glow(lx, hh + .8, lz, .35, .35, .35, [1.4, .75, .3]); pool(lx, lz, 5, [.08, .04, .015]); }
          u += hl + .8;
          if (u < L / 2 - 6) { const ex = along ? x + u - .4 : px, ez = along ? pz : z + u - .4; cable([ex - (along ? .8 : 0), 1.2, ez - (along ? 0 : .8)], [ex + (along ? .8 : 0), 1.2, ez + (along ? 0 : .8)], [.12, .1, .08], .12); }
        }
      }
      for (let k = Math.min(decks.length - 1, 2 + Math.floor(r() * 4)); k > 0; k--) {
        const a = pick(r, decks), e = pick(r, decks);
        if (a === e) continue;
        r() < .5 ? laundry([a[0], a[1] - .5, a[2]], [e[0], e[1] - .7, e[2]], r) : stringLights([a[0], a[1] - .3, a[2]], [e[0], e[1] - .3, e[2]], .8, 6, r() < .7 ? [1.3, .65, .25] : [1.2, .3, .6]);
      }
      if (r() < .5) word(x, z, W, D, 5, Math.floor(r() * 4), pick(r, WORDS_A), dim(pick(r, ASIGNS), .6), .8);
    },

    // Downtown soportal row: two to four mid-rise frontages over one shared street arcade, the city's own
    // ordinance type. Shops glow deep in the arcade, painted signs run along the fascia, chazas sit on the kerb
    // and black water tanks crowd the roofs.

    gye_portales(x, z, s, st, b, r) {
      const c = ctx(x, z, st), S = c.st, [W, D] = dims(s, 54), F = facing(x, z), { at, sz, yaw } = F;
      const nuevo = c.n > .5, L = F.span(W, D) - 1, deep = F.deep(W, D), fa = deep / 2 - 3;
      const DP = Math.min(deep - 4, deep * (.55 + .3 * r()) + 6), ah = 4 + r() * 1.3, ad = 3 + r() * .7;
      const lamp = nuevo ? dim(LED, .9) : r() < .5 ? SODIUM : TUNG, fill = nuevo ? NSIGNS : ASIGNS;
      const style = r() < .4 ? 'balc' : r() < .6 ? 'fins' : 'plain';
      let b0 = -L / 2;
      const parcels = Math.min(4, 1 + Math.floor(r() * 3) + (L > 34 ? 1 : 0));
      const shares = Array.from({ length: parcels }, () => .75 + .5 * r()), tot = shares.reduce((u, v) => u + v, 0);
      for (let p = 0; p < parcels; p++) {
        const pw = L * shares[p] / tot, bm = b0 + pw / 2;
        b0 += pw;
        const floors = 2 + Math.floor(r() * (nuevo ? 8 : 5) * Math.min(b, 1.3)), uh = floors * 3.3;
        const paint = r() < (nuevo ? .25 : .55) ? pick(r, PASTEL) : dim(pick(r, [CONC, [.13, .12, .1], [.1, .1, .11], [.15, .14, .12]]), 1 + .4 * r());
        const P = { ...S, base: paint, lit: S.lit * (.5 + 1.4 * r()), grime: Math.max(S.grime, .55) };

        // Shop floor set back behind the arcade, its shopfronts lit or shuttered.

        { const [gx, gz] = at(fa - ad - (DP - ad) / 2, bm), [ga, ge] = sz(DP - ad, pw - .2);
          bld(gx, gz, ga, ge, ah, { ...P, lit: 0 }, r, { roof: false, skin: SKINS.sparse, ry: NOK }); }
        const shops = Math.max(1, Math.round(pw / 5));
        for (let q = 0; q < shops; q++) {
          const sb = bm - pw / 2 + (q + .5) * pw / shops, sw = pw / shops - 1.2;
          if (r() < (nuevo ? .85 : .55)) {
            F.lit(fa - ad + .12, sb, ah * .42, .1, ah * .62, sw, dim(r() < .7 ? [1.3, .75, .4] : pick(r, fill), .3 + .2 * r()));
            if (r() < .5) pool(...at(fa - ad / 2, sb), 4, [.09, .06, .03]);
          } else F.box(fa - ad + .15, sb, ah * .4, .12, ah * .75, sw, [.11, .1, .09]);
        }

        // Upper storeys overhang the arcade on the street line.

        const [ux, uz] = at(fa - DP / 2, bm), [ua, ue] = sz(DP, pw - .2), top = ah + uh;
        bld(ux, uz, ua, ue, uh, P, r, { y0: ah, roof: false, skin: pick(r, [SKINS.grid, SKINS.bands, SKINS.grid, SKINS.sparse]), ry: NOK });
        if (r() < .75) F.lit(fa - ad / 2, bm, ah - .3, .4, .1, pw * .8, dim(lamp, .55));
        if (style === 'balc') for (let k = 1; k < floors; k++) {
          if (r() < .25) continue;
          const y = ah + k * 3.3, bw = pw * (.5 + .35 * r());
          F.box(fa + .6, bm, y + .12, 1.2, .25, bw, dim(paint, .7));
          F.box(fa + 1.15, bm, y + .7, .08, .9, bw, [.06, .06, .06]);
          if (r() < .3) F.lit(fa + .3, bm, y + 1.6, .1, 1.2, 1.4, dim(TUNG, .5));
        } else if (style === 'fins') for (let u = -pw / 2 + 1; u < pw / 2 - .5; u += 1.5) {
          F.box(fa + .4, bm + u, ah + uh / 2, .8, uh - .5, .16, dim(paint, 1.25));
        } else for (let k = Math.floor(r() * floors * 1.5); k > 0; k--) {
          F.box(fa + .45, bm + (r() - .5) * (pw - 2), ah + 1.5 + Math.floor(r() * floors) * 3.3, .9, .7, 1.1, [.16, .16, .15]);
        }

        // Fascia sign over the arcade.

        if (r() < .8) {
          const [sx, sz2] = at(fa + .25, bm), sw = Math.min(pw * .75, 7.5);
          textSign(pick(r, nuevo ? WORDS_N : [...WORDS_A, 'FERRETERÍA', 'PANADERÍA', 'BAZAR']), sx, ah + 1, sz2, sw, sw / 4.5, yaw, dim(pick(r, fill), nuevo ? .9 : .55));
        }

        // Roofs: black water tanks, a squatter shack or a billboard frame facing the street.

        const [rx, rz] = at(fa - DP / 2, bm);
        prop('box', rx, top + .5, rz, ua + .3, 1, ue + .3, dim(paint, .6));
        for (let k = 1 + Math.floor(r() * 3); k > 0; k--) {
          const [tx, tz] = at(fa - DP * (.2 + .6 * r()), bm + (r() - .5) * (pw - 3));
          prop('cyl', tx, top + 2.1, tz, 1.6, 2.2, 1.6, [.025, .025, .028]);
        }
        if (!nuevo && r() < .4) {
          const [hx, hz] = at(fa - DP * .7, bm), hw = Math.min(pw * .5, 5);
          bld(hx, hz, hw, hw * .8, 2.6, { ...S, lit: .4, base: dim(pick(r, JUNK), 1.4) }, r, { y0: top + 1, roof: false, skin: SKINS.sparse, ry: NOK });
          prop('box', hx, top + 3.75, hz, hw + .6, .1, hw * .8 + .6, pick(r, TARP), 0, (r() - .5) * .2);
        }
        if (r() < .3) {
          const bw = Math.min(pw * .8, 10), bh = bw * .4, [px, pz] = at(fa - 1.5, bm);
          for (const sd of [-1, 1]) { const [qx, qz] = at(fa - 1.5, bm + sd * bw * .4); prop('box', qx, top + 2.5, qz, .3, 4, .3, [.08, .08, .08]); }
          textSign(pick(r, nuevo ? WORDS_N : ['COLA', 'CLARO', 'PILSENER', 'RADIO 14', 'MOVISTAR']), px, top + 4.5 + bh / 2, pz, bw, bh, yaw, dim(pick(r, fill), .8));
          pool(px, pz, 6, [.05, .04, .03]);
        }
      }

      // Arcade columns on the street line, continuous across every frontage.

      for (let u = -L / 2 + .5; u <= L / 2 - .4; u += 3.6) F.box(fa - .45, u, ah / 2, .7, ah, .7, [.17, .16, .14]);

      // Kerb life: chazas, a barrel fire, laundry under the arcade.

      for (let k = Math.floor(r() * 4); k > 0; k--) {
        const u = (r() - .5) * (L - 4), col = pick(r, TARP);
        F.box(fa + 1.6, u, .8, 1.3, 1.6, 2, dim(col, .8));
        F.box(fa + 1.6, u, 2.3, 1.9, .08, 2.6, col);
        F.lit(fa + 2.3, u, 1.2, .1, .6, 1.6, dim([1.3, .7, .3], .4));
      }
      if (!nuevo && r() < .5) { const [px, pz] = at(fa + 1.8, (r() - .5) * L * .7); fire(px, .8, pz, r, .6); }
      if (!nuevo && r() < .6) { const u = (r() - .5) * (L - 8), a0 = at(fa - .45, u), a1 = at(fa - .45, u + 3.6); laundry([a0[0], ah - .6, a0[1]], [a1[0], ah - .6, a1[1]], r); }
    },

    // Pop-up urban farm and guerrilla solar rig on torn-up concrete or a gutted shell's roof: vertical garden racks
    // under magenta grow lights, tilted panels, a battery box and a tarp market on the street edge.

    gye_farm(x, z, s, st, b, r) {
      const c = ctx(x, z, st), S = c.st, [W, D] = dims(s, 50), F = facing(x, z), { at, sz, yaw } = F;
      const SP = F.span(W, D) - 2, DP = F.deep(W, D) - 2;
      let y = 0;
      if (r() < .4) {
        y = 6 + Math.floor(r() * 3) * 3.5;
        bld(x, z, W - 2, D - 2, y, { ...S, lit: .06 }, r, { roof: false, skin: SKINS.sparse });
        prop('box', x, y + .4, z, W - 1.6, .8, D - 1.6, [.05, .045, .04]);
        y += .8;
        for (let k = 2; k > 0; k--) facePatch(x, z, W - 2, D - 2, FACES[Math.floor(r() * 4)], (r() - .5) * 8, 2 + r() * (y - 5), 2, 1.4, dim(FIRE, .5));
      } else {
        H.soil(x, z, W - 1, D - 1, [.035, .028, .016]);
        for (let k = 3 + Math.floor(r() * 4); k > 0; k--) {
          const sw = 3 + r() * 6, sd = 3 + r() * 5;
          prop('box', x + (r() - .5) * (W - sw), .2, z + (r() - .5) * (D - sd), sw, .4, sd, dim(CONC, 1.2 + .4 * r()), r() * .5, (r() - .5) * .14);
        }
      }
      const grow = r() < .7 ? [1.4, .25, 1.2] : [.9, .5, 1.5], back = -DP / 2 + 2;

      // Vertical garden racks in rows across the lot.

      const racks = 2 + Math.floor(r() * 3), rl = SP * (.45 + .35 * r()), rh = 3.4 + r() * 3, rb = (r() - .5) * (SP - rl);
      for (let k = 0; k < racks; k++) {
        const a = back + k * 4.2;
        pool(...at(a + 1.5, rb), rl * .7, dim(grow, .12));
        if (a > DP / 2 - 7) break;
        const lv = Math.floor(rh / 1.15);
        for (const e of [-.5, 0, .5]) F.box(a, rb + e * rl, y + rh / 2, .15, rh, .15, [.1, .1, .1]);
        for (let q = 1; q <= lv; q++) {
          const yy = y + q * 1.15;
          F.box(a, rb, yy, .9, .1, rl, [.08, .08, .07]);
          F.box(a, rb, yy + .27, .7, .4, rl * .96, [.025 + .02 * r(), .07 + .05 * r(), .025]);
          if (q > 1 && r() < .85) F.lit(a, rb, yy - .22, .14, .08, rl * .9, dim(grow, .45 + .15 * r()));
        }
      }

      // Solar rig: tilted panels on trailer frames, a battery box, a fat cable to the next roof.

      const rows = 1 + Math.floor(r() * 2), pw = Math.min(SP * .4, 10), pb = rb + (rb < 0 ? 1 : -1) * (rl / 2 + pw / 2 + 1.5);
      if (Math.abs(pb) + pw / 2 < SP / 2) for (let k = 0; k < rows; k++) {
        const a = back + k * 3.6, [px, pz] = at(a, pb), [sx, sz2] = sz(2.2, pw);
        prop('box', px, y + .6, pz, sx * .8, .3, sz2 * .95, [.06, .06, .06]);
        prop('box', px, y + 1.4, pz, sx, .12, sz2, [.02, .03, .09], yaw, .45);
        for (const e of [-.4, .4]) { const [qx, qz] = at(a, pb + e * pw); prop('cyl', qx, y + .2, qz, .5, .4, .5, [.02, .02, .02]); }
      }
      { const [bx, bz] = at(DP / 2 - 6, pb); prop('box', bx, y + 1.2, bz, 2.4, 2.4, 2.4, [.07, .08, .07]);
        glow(bx, y + 1.9, bz, 2.5, .15, .3, [.2, 1.3, .4]);
        const [qx, qz] = at(DP / 2 - 1, pb + (pb < 0 ? -1 : 1) * pw * .4);
        prop('cyl', qx, y + 4.5, qz, .3, 9, .3, [.06, .06, .06]);
        glow(qx, y + 9.2, qz, .5, .4, .5, [1.4, 1.2, .9]);
        H.beam([bx, y + 2.4, bz], [qx, y + 8.6, qz], .16, [.02, .02, .02]); }

      // Raised beds fill the open side, with a black water tank on a stand.

      const ob = -Math.sign(pb || 1) * SP * .3, bw = SP * .32;
      for (let a = back + 1; a < DP / 2 - 6; a += 2.4) if (r() < .85) {
        F.box(a, ob, y + .35, 1.4, .7, bw, [.06, .045, .03]);
        F.box(a, ob, y + .8, 1.1, .3 + .4 * r(), bw * .94, [.02 + .02 * r(), .06 + .05 * r(), .02]);
      }
      { const [tx, tz] = at(back, ob + bw * .5); prop('box', tx, y + 1.5, tz, 1.8, 3, 1.8, [.06, .06, .06]); prop('cyl', tx, y + 4.2, tz, 2.2, 2.4, 2.2, [.025, .025, .028]); }

      // Market tarps on the street edge, joined by string lights.

      const stalls = [];
      for (let k = 2 + Math.floor(r() * 3); k > 0; k--) {
        const u = (k / 5 - .4 + (r() - .5) * .12) * (SP - 4), [px, pz] = at(DP / 2 - 1.8, u), col = pick(r, TARP);
        prop('box', px, 1, pz, 1.6, .9, 1.6, dim(col, .6));
        prop('box', px, 2.5, pz, 2.8, .08, 2.8, col, r() * .4, (r() - .5) * .2);
        glow(px, 1.7, pz, .3, .3, .3, [1.4, .8, .4]);
        pool(px, pz, 4, [.1, .06, .02]);
        stalls.push([px, 2.4, pz]);
      }
      stalls.sort((p, q) => p[0] - q[0] || p[2] - q[2]);
      for (let k = 0; k + 1 < stalls.length; k++) stringLights(stalls[k], stalls[k + 1], .4, 4, [1.4, .85, .4]);
      { const [px, pz] = at(DP / 2 - .4, (r() - .5) * SP * .5);
        textSign(pick(r, ['HUERTO', 'SEMILLAS', 'VERDURAS', 'MERCADO', 'SOLAR']), px, 3.6, pz, 4.5, 1.1, yaw, dim(r() < .5 ? [.3, 1.3, .5] : [1.4, .9, .15], .7)); }
    },

    // Futuro ring tower: Antiguo's "city of the future", a round shaft with saucer decks, now gutted. The lower
    // rings are dark and squatted, the top ring burns warm; the crown is a saucer, a needle or a broken frame.

    gye_saucer(x, z, s, st, b, r) {
      const c = ctx(x, z, st), S = c.st, [W, D] = dims(s, 50), m = Math.min(W, D);
      const shape = r() < .6 ? 'cyl' : 'oct', sd = m * (.36 + .1 * r()), h = (100 + 170 * r() ** 1.2) * Math.min(b, 1.4);
      const kind = r() < .25 ? 'broken' : r() < .65 ? 'saucer' : 'needle';
      const hue = pick(r, [TUNG, FIRE, [.55, 1.2, .6], [1, .95, .75]]), ph = 6 + r() * 8;
      bld(x, z, m * .9, m * .9, ph, { ...S, lit: .05 }, r, { roof: false, skin: SKINS.sparse });
      prop('box', x, ph + .2, z, m * .9 + .6, .4, m * .9 + .6, [.04, .035, .03]);
      bld(x, z, sd, sd, h - ph, { ...S, lit: S.lit * .5, win: dim(FIRE, .7) }, r, { y0: ph, shape, roof: false });
      const rimLights = (y, R, n, rgb, size = .7) => {
        for (let k = 0; k < n; k++) { const a = k / n * 6.283; glow(x + Math.cos(a) * R, y, z + Math.sin(a) * R, size, size * .6, size, rgb); }
      };

      // Saucer rings up the shaft. Only the highest one still lives.

      const rings = 1 + Math.floor(r() * 3);
      for (let k = 0; k < rings; k++) {
        const y = ph + (h - ph) * (.3 + .55 * (k + .3 * r()) / rings), rd = m * (.95 + .3 * r()), rh = 3.5 + 2.5 * r(), live = k === rings - 1 && kind !== 'broken' && r() < .75;
        bld(x, z, rd, rd, rh, { ...S, lit: live ? .55 : .03, win: live ? hue : dim(FIRE, .6), grime: .9 }, r, { y0: y, shape: 'cyl', roof: false });
        prop('cone', x, y - rd * .12, z, rd * .97, rd * .24, rd * .97, dim(CONC, .9), 0, Math.PI);
        if (live) { rimLights(y + rh / 2, rd / 2 + .3, 22, dim(hue, 1), 1.2); rimLights(y - rd * .1, rd * .3, 10, dim(hue, .9), .8); }
        else {
          for (let q = 2 + Math.floor(r() * 3); q > 0; q--) {
            const a = r() * 6.283, R = sd / 2 + (rd - sd) / 2 * (.3 + .4 * r()), px = x + Math.cos(a) * R, pz = z + Math.sin(a) * R;
            prop('box', px, y + rh + 1.3, pz, 2.4, 2.4, 2.4, dim(pick(r, JUNK), 1.4), a);
            prop('box', px, y + rh + 2.6, pz, 3, .1, 3, pick(r, TARP), a, (r() - .5) * .2);
          }
          fire(x + rd * .38, y + rh + .9, z, r, .9);
          for (let q = 3 + Math.floor(r() * 4); q > 0; q--) { const a = r() * 6.283; glow(x + Math.cos(a) * (rd / 2 + .2), y + rh / 2, z + Math.sin(a) * (rd / 2 + .2), 1, 1, 1, dim(FIRE, .5 + .3 * r())); }
        }
      }
      for (let q = 3 + Math.floor(r() * 5); q > 0; q--) {
        const a = r() * 6.283, y = ph + 4 + r() * (h - ph) * .7;
        glow(x + Math.cos(a) * (sd / 2 + .1), y, z + Math.sin(a) * (sd / 2 + .1), 1.4, 1.1, 1.4, dim(r() < .6 ? FIRE : TUNG, .5));
      }

      // Crown.

      if (kind === 'saucer') {
        const dd = m * (1.15 + .3 * r()), th = 4 + 2 * r();
        prop('cone', x, h - dd * .14, z, dd * .97, dd * .28, dd * .97, dim(CONC, 1.1), 0, Math.PI);
        bld(x, z, dd, dd, th, { ...S, lit: .7, win: hue, grime: .6 }, r, { y0: h, shape: 'cyl', roof: false });
        rimLights(h + th / 2, dd / 2 + .3, 26, dim(hue, 1.1), 1.3);
        rimLights(h - dd * .1, dd * .3, 12, dim(hue, 1), .9);
        prop('cone', x, h + th + 2, z, dd * .6, 4, dd * .6, [.07, .07, .075]);
        const mh = 20 + r() * 30;
        prop('lattice', x, h + th + 4 + mh / 2, z, 2, mh, 2, [.8, .8, .8]);
        beacon(x, h + th + 4.5 + mh, z, r);
      } else if (kind === 'needle') {
        const nh = 30 + r() * 40;
        bld(x, z, sd * .7, sd * .7, 6, { ...S, lit: .6, win: hue }, r, { y0: h, shape, roof: false });
        prop('cone', x, h + 6 + nh / 2, z, sd * .55, nh, sd * .55, [.1, .1, .1]);
        for (let k = 1; k <= 3; k++) rimLights(h + 6 + nh * k * .22, sd * .26 * (1 - k * .22), 6, dim(hue, 1.2), .5);
        beacon(x, h + 6.5 + nh, z, r);
      } else {
        for (let k = 0; k < 8; k++) if (r() < .7) {
          const a = k / 8 * 6.283, ch = 6 + r() * 20;
          prop('box', x + Math.cos(a) * sd * .45, h + ch / 2, z + Math.sin(a) * sd * .45, 1.1, ch, 1.1, CONC, a);
        }
        for (let q = 1; q < 4; q++) if (r() < .6) prop('cyl', x, h + q * 5, z, sd * (.5 + .4 * r()), .4, sd * (.5 + .4 * r()), CONC);
        fire(x, h + 1, z, r, 1.5);
        prop('lattice', x + sd * .3, h + 15, z, 2.5, 30, 2.5, [.8, .8, .8]);
      }
      for (let q = 1 + Math.floor(r() * 2); q > 0; q--) puff(x + (r() - .5) * m, h * (.3 + .5 * r()), z + (r() - .5) * m, 14 + r() * 12, SMOG);
      { const [px, pz] = facing(x, z).at(m / 2, (r() - .5) * m * .6); fire(px, .8, pz, r, .7); }
    },

    // Twisting Nuevo tower, after the city's twisted glass tower on the Guayas: floor plates turn a little each
    // storey up a hardfoam podium, and light bands at every few plates spiral round it by night.

    gye_twist(x, z, s, st, b, r) {
      const c = ctx(x, z, st, .5), S = c.st, [W, D] = dims(s, 46), M = Math.min(W, D) * .94;
      const asp = .48 + .3 * r(), w = M / Math.hypot(1, asp), d = w * asp;
      const h = (170 + 230 * r() * (.4 + .6 * c.n)) * Math.min(b, 1.5), fh = 6.6, n = Math.max(12, Math.round(h / fh));
      const turn = (r() < .5 ? -1 : 1) * (1.2 + 1.2 * r()), taper = .58 + .32 * r(), band = 2 + Math.floor(r() * 3);
      const accent = pick(r, [[.5, .8, 1.5], [1.5, .95, .35], [1.3, .25, 1.4], [.4, 1.3, 1.1], [1.6, .2, .3]]);
      const tint = pick(r, [[.04, .06, .09], [.05, .07, .07], [.07, .06, .05]]);
      const G = { ...S, base: tint, win: [.78, .86, .95], lit: .16 + .14 * r(), grime: .15 };
      const ph = 8 + r() * 8;
      bld(x, z, W * .92, D * .92, ph, { ...S, base: FOAM, lit: 0, grime: .3 }, r, { skin: SKINS.sparse, roof: false, ry: NOK });
      glow(x, ph + .15, z, W * .8, .1, .6, dim(LED, .8));
      neon(x, z, W * .92, D * .92, ph, S, r);
      let y = ph, ww = w, dd = d, ry = 0;
      for (let k = 0; k < n; k++) {
        const t = k / (n - 1);
        ww = w * lerp(1, taper, t); dd = d * lerp(1, taper, t); ry = turn * t + NOK;
        bld(x, z, ww, dd, fh, G, r, { y0: y, roof: false, skin: SKINS.curtain, ry });
        if (k && k % band === 0) glow(x, y, z, ww + .45, .5, dd + .45, dim(accent, 1.1), ry);
        else if (k) prop('box', x, y, z, ww + .5, .3, dd + .5, [.03, .032, .036], ry);
        y += fh;
      }

      // Crown: a lantern of bright plates, a spire or a pad.

      const crown = r();
      if (crown < .45) {
        for (let k = 0; k < 2; k++) {
          const lw = ww * (.86 - k * .18), ld = dd * (.86 - k * .18);
          bld(x, z, lw, ld, 5, { ...G, lit: .95, win: dim(accent, .7), base: dim(tint, 1.4) }, r, { y0: y + k * 5, roof: false, skin: SKINS.fins, ry });
          glow(x, y + k * 5 + 5.2, z, lw + .3, .3, ld + .3, dim(accent, .9), ry);
        }
        beacon(x, y + 12, z, r);
      } else if (crown < .8) {
        const sh = 25 + r() * 40;
        prop('cone', x, y + sh / 2, z, Math.min(ww, dd) * .5, sh, Math.min(ww, dd) * .5, [.09, .09, .1]);
        glow(x, y + .3, z, ww * .9, .3, dd * .9, dim(accent, .8), ry);
        beacon(x, y + sh + .3, z, r);
      } else {
        roof(x, z, ww * .8, dd * .8, y, G, r);
        if (Math.min(ww, dd) > 14) helipad(x, z, Math.min(ww, dd) * .7, y, r);
      }
      if (r() < .5) holo(x, z, W * .92, D * .92, ph + 10 + r() * 20, r, undefined, 14);
    },

    // Top-heavy escape tower: Nuevo built up and away from the squalor. A new glass crown, wider than the old
    // shaft or twin shafts it sits on, cantilevers on struts, lit underneath, with a crane still at work on top.

    gye_crowntop(x, z, s, st, b, r) {
      const c = ctx(x, z, st, .5), S = c.st, [W, D] = dims(s, 46), fr = front();
      const h = (150 + 200 * r() * (.4 + .6 * c.n)) * Math.min(b, 1.5), cut = h * (.55 + .17 * r()), ch = h - cut;
      const twin = r() < .4, accent = pick(r, NSIGNS);
      const old = { ...S, base: dim(CONC, 1.3 + .4 * r()), win: TUNG, lit: S.lit * .55, grime: .75 };
      const shafts = twin
        ? [[-1, W * .27], [1, W * .27]].map(([sg, sw]) => [x + sg * W * .24, z, sw, D * (.4 + .15 * r())])
        : [[x, z, W * (.4 + .14 * r()), D * (.4 + .14 * r())]];
      for (const [sx, sz2, sw, sd] of shafts) {
        bld(sx, sz2, sw, sd, cut, old, r, { roof: false, skin: r() < .5 ? SKINS.grid : SKINS.bands });
        for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const cx = x + i * W * .44, cz = z + j * D * .44, px = sx + i * sw * .45, pz = sz2 + j * sd * .45;
          if (twin && Math.sign(cx - x) !== Math.sign(sx - x)) continue;
          H.beam([px, cut - ch * .5, pz], [cx, cut - .2, cz], 1.1, [.05, .05, .055]);
        }
      }
      const cw = W * (.86 + .1 * r()), cd = D * (.86 + .1 * r()), oct = r() < .3;
      const NEW = { ...S, base: pick(r, [[.05, .07, .09], [.08, .07, .06], [.06, .06, .08]]), win: [.85, .9, 1], lit: .28 + .22 * r(), grime: .2 };
      bld(x, z, cw, cd, ch * .72, NEW, r, { y0: cut, roof: false, skin: SKINS.curtain, shape: oct ? 'oct' : 'box', ry: NOK });
      glow(x, cut - .35, z, cw * (oct ? .75 : 1) + .25, .25, cd * (oct ? .75 : 1) + .25, dim(accent, .7));
      for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) glow(x + i * cw * .3, cut - .6, z + j * cd * .3, .8, .2, .8, [1.2, 1.15, 1]);
      const y2 = cut + ch * .72;
      prop('box', x, y2 + .3, z, cw * .9, .6, cd * .9, [.03, .03, .035]);
      bld(x, z, cw * .72, cd * .72, ch * .28, { ...NEW, lit: .5 + .3 * r(), win: r() < .45 ? dim(accent, .6) : [1, .82, .55] }, r, { y0: y2 + .6, roof: false, skin: SKINS.bands, ry: NOK });
      const top = y2 + .6 + ch * .28;
      word(x, z, cw, cd, cut + ch * .4, FACES.findIndex(f => f[0] === fr.x && f[1] === fr.z), pick(r, WORDS_N), dim(accent, 1), 2);

      // Bridge to nowhere: a lit sky-bridge stub off the crown toward the street.

      if (r() < .6) {
        const len = 8 + r() * 6, bw = 7 + r() * 3, bh = 6 + r() * 3, by = cut + ch * (.15 + .3 * r());
        const off = (fr.x ? cw : cd) / 2 + len / 2, bx = x + fr.x * off, bz = z + fr.z * off;
        bld(bx, bz, fr.x ? len : bw, fr.x ? bw : len, bh, { ...NEW, lit: .8, win: [1, .84, .58] }, r, { y0: by, roof: false, skin: SKINS.bands, ry: NOK });
        glow(bx + fr.x * (len / 2 + .2), by + bh / 2, bz + fr.z * (len / 2 + .2), fr.x ? .1 : bw * .9, bh * .8, fr.x ? bw * .9 : .1, dim(accent, .8));
      }

      // Still building up: a tower crane on the crown, or masts.

      if (r() < .55) {
        const mh = 25 + r() * 25, jl = 25 + r() * 15, a = r() * 6.28, px = x + (r() - .5) * cw * .3, pz = z + (r() - .5) * cd * .3;
        prop('lattice', px, top + mh / 2, pz, 2.4, mh, 2.4, [.9, .7, .3]);
        H.beam([px - Math.cos(a) * jl * .3, top + mh, pz - Math.sin(a) * jl * .3], [px + Math.cos(a) * jl, top + mh, pz + Math.sin(a) * jl], 1, [.35, .25, .06]);
        H.beam([px + Math.cos(a) * jl * .8, top + mh - .5, pz + Math.sin(a) * jl * .8], [px + Math.cos(a) * jl * .8, top + mh - 12, pz + Math.sin(a) * jl * .8], .08, [.05, .05, .05]);
        glow(px, top + mh + 1.2, pz, .6, .6, .6, [1.6, 1, .3]);
        beacon(px + Math.cos(a) * jl, top + mh + .8, pz + Math.sin(a) * jl, r);
      } else {
        roof(x, z, cw * .72, cd * .72, top, NEW, r);
        const mh = 12 + r() * 20;
        prop('cyl', x, top + mh / 2, z, .6, mh, .6, [.12, .12, .13]);
        beacon(x, top + mh + .4, z, r);
      }
      neon(x, z, shafts[0][2], shafts[0][3], 14, S, r);
    },
  };

  // Routers: tiers name these. Each picks a kit by area (Antiguo, Nuevo, Waterways) and the named spots.

  const TABLE = {
    A: [['gye_portales', 'gye_portales', 'gye_portales', 'gye_portales', 'gye_barricade', 'gye_barricade', 'gye_farm', 'gye_farm', 'shacks', 'shacks',
      'warren', 'warren', 'shophouse', 'shophouse', 'gye_deadtower', 'gye_deadtower', 'gye_deadtower', 'gye_saucer'],
      ['gye_portales', 'gye_deadtower', 'gye_deadtower', 'gye_barricade', 'gye_saucer', 'gye_farm', 'warren', 'slab'],
      ['gye_deadtower', 'gye_deadtower', 'gye_saucer', 'gye_saucer', 'slab', 'gye_ximena', 'gye_portales']],
    N: [['gye_foamplinth', 'gye_foamplinth', 'gye_portales', 'gye_portales', 'gye_layertower', 'courtyard', 'gye_farm', 'gye_twist', 'gye_crowntop'],
      ['gye_layertower', 'gye_layertower', 'gye_foamplinth', 'gye_foamplinth', 'gye_ximena', 'gye_twist', 'gye_crowntop', 'gye_portales'],
      ['gye_layertower', 'gye_layertower', 'gye_twist', 'gye_twist', 'gye_crowntop', 'gye_ximena', 'gye_foamplinth']],
    W: [['gye_raftslum', 'gye_raftslum', 'gye_quay', 'gye_quay', 'gye_portales', 'gye_farm', 'shacks'],
      ['gye_quay', 'gye_quay', 'gye_raftslum', 'gye_deadtower', 'gye_portales', 'gye_saucer'],
      ['gye_quay', 'gye_quay', 'gye_deadtower', 'gye_saucer', 'gye_twist', 'gye_crowntop']],
  };
  const route = tier => (x, z, s, st, b, r) => {
    const c = ctx(x, z, st), near = p => Math.hypot(c.X - p[0], c.Z - p[1]);
    let name;
    if (c.wet && (c.showcase || r() < .75)) name = pick(r, TABLE.W[tier]);
    else if (c.n > .5) name = pick(r, TABLE.N[tier]);
    else if (!c.showcase && tier < 2 && near(PENAS) < 200 && r() < .75) name = 'gye_colonial';
    else if (!c.showcase && tier > 0 && near(XIMENA) < 230 && r() < .7) name = 'gye_ximena';
    else name = pick(r, TABLE.A[tier]);

    // Ring towers own Antiguo's skyline only while they stay rare.

    if (name === 'gye_saucer' && !c.showcase && r() < .6) name = 'gye_deadtower';
    (K[name] ?? favela[name] ?? K.gye_deadtower)(x, z, s, c.st, b, r);
  };
  return { ...K, gye_low: route(0), gye_mid: route(1), gye_high: route(2) };
}

export const tiers = { guayaquil: { 0: ['gye_low'], 1: ['gye_mid'], 2: ['gye_high'] } };

export function blocks(H) {
  const { SKINS, FACES, bld, glow, prop, puff, pool, sign, roof, beacon, textSign, holo, lerp } = H;
  const T = tools(H), { ctx, fire, facePatch, layered, word } = T;

  // Antiguo proto-arcology: a stepped slab whose lower tiers are dead and squatted, lit only near the top.

  const protoark = (x, z, w, d, st, r) => {
    const c = ctx(x, z, st), S = c.st, W = Math.min(w, 118), D = Math.min(d, 118);
    const tiers = 3 + Math.floor(r() * 3), total = 150 + 250 * r(), broken = r() < .4;
    const liveFrom = tiers - 1 - (r() < .5 ? 1 : 0);
    let y = 0, ww = W - 2, dd = D - 2;
    for (let k = 0; k < tiers; k++) {
      const th = total / tiers * (k ? .85 + .3 * r() : 1.1), live = k >= liveFrom && !(broken && k === tiers - 1);
      const L = { ...S, lit: live ? .3 + .1 * r() : .025, win: live ? [.95, .75, .45] : dim(FIRE, .5) };
      bld(x, z, ww, dd, th, L, r, { y0: y, roof: false, skin: live ? SKINS.grid : SKINS.sparse });
      if (!live) for (let q = 2 + Math.floor(r() * 4); q > 0; q--) {
        const n = FACES[Math.floor(r() * 4)], along = (r() - .5) * ((n[0] ? dd : ww) - 4), fy = y + 3 + r() * (th - 6);
        facePatch(x, z, ww, dd, n, along, fy, 1.8 + r() * 2, 1.4, dim(r() < .5 ? FIRE : TUNG, .5 + .3 * r()));
        if (r() < .4) puff(x + n[0] * (ww / 2 + 3), fy + 4, z + n[1] * (dd / 2 + 3), 4 + r() * 4, SMOG);
      }
      y += th;
      const nw = ww * (.66 + .14 * r()), nd = dd * (.66 + .14 * r());

      // Squatter shacks, fires and laundry on the setback terrace.

      if (k < tiers - 1) {
        prop('box', x, y + .15, z, ww, .3, dd, [.04, .035, .03]);
        const spots = [];
        for (let q = 3 + Math.floor(r() * 4); q > 0; q--) {
          const n = FACES[Math.floor(r() * 4)], along = (r() - .5) * ((n[0] ? dd : ww) - 6), inset = ((n[0] ? ww - nw : dd - nd) / 2) * (.3 + .4 * r());
          const px = x + n[0] * (ww / 2 - inset) - n[1] * along, pz = z + n[1] * (dd / 2 - inset) + n[0] * along;
          const sw = 3 + r() * 3, sh = 2.5 + r() * 1.5;
          bld(px, pz, sw, sw * (.7 + .5 * r()), sh, { ...S, lit: .35, base: dim(pick(r, JUNK), 1.4) }, r, { y0: y, roof: false, skin: SKINS.sparse });
          prop('box', px, y + sh + .1, pz, sw + .7, .1, sw + .7, pick(r, TARP), 0, (r() - .5) * .25);
          spots.push([px, y + sh - .5, pz]);
        }
        for (let q = 1 + Math.floor(r() * 2); q > 0; q--) { const s = pick(r, spots); fire(s[0] + 2, y + .9, s[2] + 2, r, .9); }
        if (spots.length > 1) H.beam(spots[0], spots[1], .05, [.06, .06, .06]);
      }
      ww = nw; dd = nd;
    }

    // Broken top: a bare frame of columns and slabs. Otherwise roof plant, masts and a red sign.

    if (broken) {
      for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1], [0, -1]]) if (r() < .8) {
        const ch = 8 + r() * 26;
        prop('box', x + i * (ww / 2 - 1), y + ch / 2, z + j * (dd / 2 - 1), 1.4, ch, 1.4, CONC);
      }
      for (let q = 1; q < 6; q++) if (r() < .5) prop('box', x + (r() - .5) * ww * .3, y + q * 5, z + (r() - .5) * dd * .3, ww * (.4 + .5 * r()), .5, dd * (.4 + .5 * r()), CONC);
      fire(x, y + 5.9, z, r, 1.6);
      prop('lattice', x + ww * .3, y + 22, z, 3, 44, 3, [.8, .8, .8]);
    } else {
      roof(x, z, ww, dd, y, S, r);
      for (let q = 1 + Math.floor(r() * 2); q > 0; q--) { const mh = 15 + r() * 25, px = x + (r() - .5) * ww * .6, pz = z + (r() - .5) * dd * .6; prop('lattice', px, y + mh / 2, pz, 2, mh, 2, [.8, .8, .8]); beacon(px, y + mh + .5, pz, r); }
      sign(x, z, ww, dd, y, S, r, pick(r, ASIGNS), { blade: true, sh: 14, y: y - 12 });
    }

    // Street level: trash heaps, grease pools, barrel fires and a smog shroud.

    for (let q = 4 + Math.floor(r() * 4); q > 0; q--) {
      const n = FACES[Math.floor(r() * 4)], along = (r() - .5) * (n[0] ? D : W) * .8, px = x + n[0] * (W / 2 + 2) - n[1] * along, pz = z + n[1] * (D / 2 + 2) + n[0] * along;
      if (r() < .5) prop('box', px, .6, pz, 2 + r() * 4, 1.2 + r(), 2 + r() * 3, pick(r, JUNK), r() * 3);
      else pool(px, pz, 6 + r() * 4, [.05, .035, .01]);
    }
    for (let q = 2 + Math.floor(r() * 2); q > 0; q--) fire(x + (r() - .5) * W, .8, z + (r() < .5 ? -1 : 1) * (D / 2 + 3), r, .8);
    for (let q = 4 + Math.floor(r() * 3); q > 0; q--) puff(x + (r() - .5) * W * 1.3, 30 + r() * total * .6, z + (r() - .5) * D * 1.3, 18 + r() * 20, SMOG);
  };

  // Nuevo sky-bridge neighbourhood: layered towers on a foam podium, joined by wide inhabited bridges.

  const bridgehab = (x, z, w, d, st, r) => {
    const c = ctx(x, z, st, .8), S = c.st, W = Math.min(w, 128), D = Math.min(d, 128);
    const ph = 12 + 8 * r();
    bld(x, z, W, D, ph, { ...S, base: FOAM, lit: 0, grime: .3 }, r, { skin: SKINS.sparse, roof: false, ry: NOK });
    glow(x, ph + .15, z, W * .9, .1, .7, dim(LED, .8));
    glow(x, ph + .15, z, .7, .1, D * .9, dim(LED, .8));
    const tw = Math.min(W, D) * (.26 + .06 * r()), ox = W / 2 - tw / 2 - 2, oz = D / 2 - tw / 2 - 2;
    const corners = [[-ox, -oz], [ox, -oz], [ox, oz], [-ox, oz]], tops = [];
    const skip = r() < .4 ? Math.floor(r() * 4) : -1;
    corners.forEach(([cx, cz], i) => {
      if (i === skip) { tops.push(null); return; }
      const h = 180 + 240 * r(), t = layered(x + cx, z + cz, tw, tw * (.9 + .2 * r()), h, S, r, { y0: ph, layers: 3 + Math.floor(r() * 2) });
      roof(t.x, t.z, t.w, t.d, t.y, S, r);
      beacon(t.x, t.y + 2, t.z, r);
      word(x + cx, z + cz, tw, tw, ph + 14 + r() * 30, Math.floor(r() * 4), pick(r, WORDS_N), dim(pick(r, NSIGNS), .8), 1.2);
      tops.push(h + ph);
    });
    const name = c.X < JWA[0] ? 'NIDO DE AQUILA' : 'LA MANO DEL CIELO';
    let named = false;
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      if (!tops[i] || !tops[j] || r() < .2) continue;
      const [ax, az] = corners[i], [bx, bz] = corners[j], alongX = az === bz, len = Math.abs(alongX ? bx - ax : bz - az) + tw * .3;
      for (let q = r() < .45 ? 2 : 1; q > 0; q--) {
        const bh = 18 + 10 * r(), by = Math.min(80 + r() * 170, Math.min(tops[i], tops[j]) - bh - 20), bw = tw * (.7 + .2 * r());
        if (by < ph + 30) continue;
        const mx = x + (ax + bx) / 2, mz = z + (az + bz) / 2, sx = alongX ? len : bw, sz = alongX ? bw : len;
        bld(mx, mz, sx, sz, bh, { ...S, lit: .65 + .2 * r(), win: [1, .84, .58] }, r, { y0: by, roof: false, skin: r() < .5 ? SKINS.curtain : SKINS.bands, ry: NOK });
        glow(mx, by - .3, mz, sx * .95, .25, sz * .95, dim(pick(r, NSIGNS), .5));
        prop('box', mx, by + bh + .3, mz, sx * .9, .6, sz * .9, [.02, .06, .03]);
        for (let g = 2 + Math.floor(r() * 3); g > 0; g--) prop('cone', mx + (r() - .5) * sx * .7, by + bh + 2.4, mz + (r() - .5) * sz * .7, 2.4, 3.6, 2.4, [.02, .07, .03]);
        const face = alongX ? (az < 0 ? 3 : 2) : (ax < 0 ? 1 : 0);
        word(mx, mz, sx, sz, by + bh * .7, face, named ? pick(r, WORDS_N) : name, dim(named ? pick(r, NSIGNS) : GOLD, .75), 1.8);
        named = true;
      }

      // Thin LED walkway tubes at other heights.

      const ty = ph + 30 + r() * 120;
      if (ty < Math.min(tops[i], tops[j]) - 10) H.beam([x + ax, ty, z + az], [x + bx, ty, z + bz], 1.2, dim(LED, .55), 'glow');
    }
    if (r() < .6) holo(x, z, W, D, ph + 8, r, undefined, 20);
    for (let q = 3; q > 0; q--) pool(x + (r() - .5) * W, z + (r() - .5) * D, 12, [.05, .05, .08]);
  };

  // In the city each block takes the face of its spot. The showcase shows both builders as named.

  const pickFace = (own, other, nuevo) => (x, z, w, d, st, r) => {
    const c = H.frame() ? ctx(x, z, st) : null;
    (c && (c.n > .5) !== nuevo ? other : own)(x, z, w, d, st, r);
  };
  return {
    gye_protoark: { zone: 'guayaquil', build: pickFace(protoark, bridgehab, false) },
    gye_bridgehab: { zone: 'guayaquil', build: pickFace(bridgehab, protoark, true) },
  };
}

export function landmarks(H) {
  const { THREE, SKINS, FACES, GLOWS, bld, glow, prop, put, puff, pool, sign, roof, beacon, holo, textSign, flickerGlow, stringLights, panel, canvasTexture, lerp } = H;
  const T = tools(H), { ctx, fire, toLocal, wet, waters, boat, word } = T;

  const { facing } = T;

  // Soft searchlight from a lamp at (x, y, z) down to the ground, leaning by tilt toward (dx, dz). Returns the beam.

  const searchlight = (x, y, z, dx, dz, tilt) => {
    const L = Math.hypot(dx, dz) || 1, len = y / Math.cos(tilt), m = new THREE.Mesh(H.beamGeo, H.searchBeam([1, .95, .8], 12));
    m.position.set(x, y, z);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / L * Math.sin(tilt), -Math.cos(tilt), dz / L * Math.sin(tilt)));
    m.scale.set(len * .3, len, len * .3);
    H.decor.add(m);
    pool(x + dx / L * y * Math.tan(tilt), z + dz / L * y * Math.tan(tilt), 7, [.22, .22, .18]);
    return m;
  };

  // Sky beam: an open cone from a lamp at the origin up +y, len metres long and wide at the far end, that fades
  // to nothing along its length like the Jack Weyland Arcology's lights. Brightest at the lamp, soft at the edges,
  // with drifting haze. Materials are shared per colour, gain and length.

  const SKY = {};
  const skyBeam = (rgb, len, wide, gain = 1) => new THREE.Mesh(
    SKY[`g${len}|${wide}`] ??= new THREE.CylinderGeometry(wide, 1.5, len, 32, 16, true).translate(0, len / 2, 0),
    SKY[`${rgb}|${gain}|${len}`] ??= new THREE.ShaderMaterial({
      uniforms: { uTime: H.U.uTime, uFogNear: H.U.uFogNear, uFogFar: H.U.uFogFar, uCol: { value: new THREE.Color(...rgb).multiplyScalar(gain) } },
      vertexShader: `
        varying vec3 vW, vN; varying float vT;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.);
          vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vT = position.y / ${len.toFixed(1)};
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `
        uniform float uTime, uFogNear, uFogFar; uniform vec3 uCol;
        varying vec3 vW, vN; varying float vT;
        float h(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
        float n3(vec3 p) {
          vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        void main() {
          vec3 v = normalize(cameraPosition - vW);
          float edge = pow(abs(dot(normalize(vN), v)), 2.2);
          float fall = pow(max(1. - vT, 0.), 2.4) * (.35 + 2.2 * exp(-vT * 18.));
          vec3 q = vW * .018 + vec3(uTime * .05, -uTime * .02, 0.);
          float haze = .45 + .9 * n3(q) * n3(q * 2.7 + 3.1);
          float fog = 1. - smoothstep(uFogNear, uFogFar * 1.4, distance(cameraPosition, vW));
          gl_FragColor = vec4(uCol * edge * fall * haze * fog * .16, 1.);
        }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));

  const G = { H, T, facing, searchlight, W2, JWA_AT, dim, pick, inPoly, NOK,
    PAL: { ANT, NUE, ASIGNS, NSIGNS, FIRE, TUNG, SODIUM, LED, GOLD, SMOG, CONC, FOAM, WATER, WOOD, JUNK, TARP, HULL, PASTEL, WORDS_N, WORDS_A } };

  return {
    // Jack Weyland Arcology: 1.1 km, once the tallest building on Earth. A derelict renovation zone below
    // the plaza mall, an octagonal core with four buttress towers and gold light lines, a merc guard ring
    // above level 70, the Palace at Guayaquil crown and a lit spire.

    gye_jwa: {
      at: JWA_AT, label: 'Jack Weyland Arcology', minSide: 58, reach: 360, labelY: 1160, scaleY: .6,
      build(x, z, w, d, st, r) {
        const S = { ...T.tone(st, 1, 1), lit: .26, win: [.95, .85, .66] }, B = Math.min(w, d, 70), TOP = 1100;
        const LINE = [1.1, .72, .32], RED = [1.6, .1, .06];

        // Derelict renovation zone: dark base, scaffolds, work lights and squatter fires.

        bld(x, z, B, B, 26, { ...S, lit: .02, base: [.07, .065, .06], grime: 1 }, r, { roof: false, skin: SKINS.sparse, ry: NOK });
        for (const n of FACES) for (const u of [-.35, 0, .35]) {
          const px = x + n[0] * (B / 2 + 1.5) - n[1] * u * B, pz = z + n[1] * (B / 2 + 1.5) + n[0] * u * B;
          prop('lattice', px, 13, pz, 1.6, 26, 1.6, [.9, .8, .6]);
        }
        for (const n of FACES) for (const y of [9, 18]) prop('box', x + n[0] * (B / 2 + 1.5), y, z + n[1] * (B / 2 + 1.5), n[0] ? 1 : B, .3, n[0] ? B : 1, [.12, .1, .07]);
        for (let k = 0; k < 6; k++) flickerGlow(x + (r() - .5) * B, 4 + r() * 18, z + (r() < .5 ? -1 : 1) * (B / 2 + 1), .7, .5, .7, SODIUM, r);
        for (let k = 0; k < 3; k++) fire(x + (r() - .5) * B, .8, z + (r() < .5 ? -1 : 1) * (B / 2 + 4), r, .8);

        // Plaza-level mall.

        bld(x, z, B * .97, B * .97, 28, { ...S, lit: .9, win: [1, .86, .6] }, r, { y0: 26, roof: false, skin: SKINS.curtain, ry: NOK });
        for (const y of [26.3, 54]) glow(x, y, z, B + .6, .5, B + .6, dim(GOLD, .5));
        for (let f = 0; f < 4; f++) word(x, z, B * .97, B * .97, 46, f, 'JACK WEYLAND', dim(GOLD, .9), 4);
        for (let k = 0; k < 6; k++) sign(x, z, B * .97, B * .97, 52, S, r, dim(pick(r, NSIGNS), .8), { y: 32 + r() * 8, blade: r() < .5 });
        holo(x, z, B * .97, B * .97, 40, r, 0, 24);
        holo(x, z, B * .97, B * .97, 40, r, 1, 24);

        // Shopfronts and awnings along the mall's plaza floor.

        const MW = B * .97, SHOP = [[1.4, .85, .45], [1.3, 1.1, .8], [1.5, .8, .2], [1.2, .3, .9]];
        for (const n of FACES) for (let k = 0; k < 6; k++) {
          const t = (k - 2.5) * MW / 6, px = x + n[0] * (MW / 2 + .06) - n[1] * t, pz = z + n[1] * (MW / 2 + .06) + n[0] * t;
          glow(px, 28.6, pz, n[0] ? .1 : MW / 7, 3.2, n[0] ? MW / 7 : .1, dim(pick(r, SHOP), .5 + .3 * r()));
          prop('box', px + n[0] * .8, 30.6, pz + n[1] * .8, n[0] ? 1.6 : MW / 7, .15, n[0] ? MW / 7 : 1.6, [.08, .06, .05]);
        }

        // Plaza concourse round the mall: a deck with a gold rim, people-scale lamps and lit shop kiosks.
        // The deck and kiosks stay under 30 so they clear the maglev rule at this landmark's 0.6 height scale.

        const E = Math.max(4, Math.min(12, (Math.min(w, d) - B) / 2)), CO = B / 2 + E, LONG = B + E * 2;
        for (const n of FACES) {
          prop('box', x + n[0] * (B / 2 + E / 2), 25.6, z + n[1] * (B / 2 + E / 2), n[0] ? E : LONG, .8, n[0] ? LONG : E, [.06, .06, .065]);
          glow(x + n[0] * CO, 26.1, z + n[1] * CO, n[0] ? .25 : LONG, .3, n[0] ? LONG : .25, dim(GOLD, .55));
          for (let t = -LONG / 2 + 3; t < LONG / 2; t += 7) put(GLOWS.sphere, x + n[0] * (CO - .6) - n[1] * t, 27.4, z + n[1] * (CO - .6) + n[0] * t, .45, .45, .45, 0, 0, [1.4, 1.1, .75]);
          if (E >= 6) for (const t of [-.36, -.12, .12, .36]) {
            const o = B / 2 + E * .55, px = x + n[0] * o - n[1] * t * B, pz = z + n[1] * o + n[0] * t * B;
            prop('box', px, 27.6, pz, n[0] ? 3 : 4.4, 3.2, n[0] ? 4.4 : 3, [.09, .08, .07]);
            glow(px + n[0] * 1.55, 27.4, pz + n[1] * 1.55, n[0] ? .1 : 3.6, 2, n[0] ? 3.6 : .1, dim(pick(r, SHOP), .7));
          }
        }

        // Small commercial offices on the floors over the mall.

        bld(x, z, B * .86, B * .86, 46, { ...S, lit: .45, win: [.95, .85, .62] }, r, { y0: 54, roof: false, skin: SKINS.grid, ry: NOK });
        for (const y of [54.4, 99.6]) glow(x, y, z, B * .86 + .3, .3, B * .86 + .3, dim([1, .85, .6], .5));
        prop('box', x, 100.3, z, B * .88, .6, B * .88, [.05, .05, .055]);

        // Yakuza vice strip on the mall front for the rich: a magenta line, club names, blade signs and lanterns.

        {
          const F = facing(x, z), VICE = [[1.6, .2, .9], [1.5, .35, .55], [1.1, .3, 1.5], [1.5, .9, .3]];
          F.lit(MW / 2 + .08, 0, 31.4, .1, .35, MW * .9, dim(VICE[0], .9));
          F.lit(MW / 2 + .08, 0, 37.4, .1, .25, MW * .9, dim(VICE[1], .8));
          ['CLUB SAKURA', 'KARAOKE VIP', '極楽', 'CASINO'].forEach((t, k) => {
            const b = (k - 1.5) * MW * .22, [px, pz] = F.at(MW / 2 + .3, b);
            textSign(t, px, 34.4, pz, MW * .17, MW * .17 / 4.5, F.yaw, dim(VICE[k], .95));
          });
          for (let k = 0; k < 5; k++) F.lit(MW / 2 + 1.2, (k - 2) * MW * .22, 41, 2.2, 6, .2, dim(VICE[k % 4], .8));
          const [ax, az] = F.at(CO - .4, -LONG * .4), [bx, bz] = F.at(CO - .4, LONG * .4);
          stringLights([ax, 30.5, az], [bx, 30.5, bz], 1, 16, [1.5, .2, .3]);
        }

        // Waste-disposal chute down the back of the base. The guards send bodies down it as a warning.

        {
          const F = facing(x, z), a = -(B / 2 + 1.2), b = B * .22;
          F.box(a, b, 37, 2.6, 66, 2.6, [.07, .065, .06], 'cyl');
          for (let y = 12; y < 70; y += 11) F.box(a, b, y, 3.2, .6, 3.2, [.1, .085, .07], 'cyl');
          F.box(a - 1.4, b, 3.2, 3, 3.4, 4, [.06, .055, .05]);
          F.lit(a - 2.95, b, 2.6, .1, 1.8, 2.6, [.05, .02, .015]);
          F.lit(a - 2.9, b, 5.4, .3, .3, .3, [.6, .05, .03]);
          F.box(a - 5.5, b, .9, 3, 1.8, 5, [.08, .07, .05]);
          F.box(a - 6, b + .5, .03, 7, .06, 6, [.025, .012, .01]);
          for (let k = 0; k < 3; k++) F.box(a - 4 - r() * 4, b + (r() - .5) * 6, .4, .9, .8, .9, [.03, .03, .03]);
        }

        // Octagonal core in four tapering sections and four buttress towers ending at staggered heights.

        const core = B * .5, crownY = 940;
        for (let k = 0; k < 4; k++) {
          const y0 = 54 + k * (crownY - 54) / 4, cw = core * (1 - .09 * k);
          bld(x, z, cw, cw, (crownY - 54) / 4, S, r, { y0, roof: false, shape: 'oct', skin: k % 2 ? SKINS.bands : SKINS.grid });
          prop('cyl', x, y0, z, cw * 1.12, 1.2, cw * 1.12, [.05, .05, .055]);
        }
        const bt = B * .27, bo = B * .33, ends = [430, 600, 760, 330].map(v => v + r() * 40);
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sz], i) => {
          const px = x + sx * bo, pz = z + sz * bo, top = ends[i], mid = 54 + (top - 54) * .55;
          bld(px, pz, bt, bt, mid - 54, { ...S, lit: .22 }, r, { y0: 54, roof: false, skin: SKINS.fins, ry: NOK });
          bld(px - sx * bt * .08, pz - sz * bt * .08, bt * .8, bt * .8, top - mid, { ...S, lit: .28 }, r, { y0: mid, roof: false, skin: SKINS.grid, ry: NOK });
          roof(px, pz, bt * .8, bt * .8, top, S, r);
          beacon(px, top + 1, pz, r);
          glow(px + sx * bt / 2, (54 + top) / 2, pz + sz * bt / 2, .45, top - 60, .45, LINE);
          glow(x + sx * core * .38, (54 + crownY) / 2, z + sz * core * .38, .35, crownY - 60, .35, dim(LINE, .7));
        });
        for (let y = 120; y < crownY; y += 120) put(GLOWS.ring, x, y, z, core * 1.25, 1, core * 1.25, 0, 0, dim(GOLD, .5));

        // Merc guard ring above level 70: red halo, beacons and searchlights.

        put(GLOWS.ring, x, 272, z, core * 1.5, 1, core * 1.5, 0, 0, RED);
        prop('cyl', x, 270, z, core * 1.35, 2, core * 1.35, [.05, .05, .05]);
        for (let k = 0; k < 8; k++) {
          const a = k / 8 * Math.PI * 2, rr = core * .7;
          beacon(x + Math.cos(a) * rr, 273, z + Math.sin(a) * rr, r);
          glow(x + Math.cos(a) * (rr + .6), 271, z + Math.sin(a) * (rr + .6), .6, .5, .6, [1.4, 1.35, 1.1]);
        }

        // Sky lobbies every 200 m on the core.

        for (let y = 200; y < crownY; y += 200) bld(x, z, core * 1.05, core * 1.05, 6, { ...S, lit: .85, win: [1, .9, .7] }, r, { y0: y, roof: false, shape: 'oct', skin: SKINS.curtain });

        // Weyland Consortium floors: a cool-lit band with white rings and the company name on four faces.

        const wb = core * .82 * 1.08, WEY = [1.2, 1.35, 1.6];
        bld(x, z, wb, wb, 60, { ...S, lit: .85, win: [.72, .85, 1.1] }, r, { y0: 505, roof: false, shape: 'oct', skin: SKINS.curtain });
        for (const y of [505, 565]) put(GLOWS.ring, x, y, z, wb * 1.3, 1, wb * 1.3, 0, 0, WEY);
        for (let f = 0; f < 4; f++) {
          word(x, z, wb, wb, 540, f, 'WEYLAND', WEY, 3);
          word(x, z, wb, wb, 526, f, 'CONSORTIUM', dim(WEY, .7), 1.6);
        }

        // Palace at Guayaquil: an eight-point crown of two turned blocks, terrace bands and a name.

        const cw = core * .95;
        for (const ry of [0, Math.PI / 4]) bld(x, z, cw, cw, 90, { ...S, lit: .95, win: [1.2, .9, .55] }, r, { y0: crownY, roof: false, skin: SKINS.curtain, ry });
        for (let y = crownY + 15; y < crownY + 90; y += 18) put(GLOWS.ring, x, y, z, cw * 1.5, 1, cw * 1.5, 0, 0, dim(GOLD, .7));
        for (let f = 0; f < 4; f++) word(x, z, cw, cw, crownY + 70, f, 'THE PALACE', dim(GOLD, 1.1), 3);
        prop('cone', x, crownY + 90 + 20, z, cw * 1.1, 40, cw * 1.1, [.12, .09, .05]);
        put(GLOWS.ring, x, crownY + 92, z, cw * 1.45, 1, cw * 1.45, 0, 0, dim(GOLD, 1.2));

        // Spire with a white tip.

        prop('cyl', x, crownY + 130 + (TOP - crownY - 130) / 2, z, 2.4, TOP - crownY - 130, 2.4, [.2, .19, .18]);
        prop('lattice', x, crownY + 145, z, 5, 50, 5, [1, .9, .7]);
        put(GLOWS.sphere, x, TOP, z, 3, 3, 3, 0, 0, [2.4, 2.1, 1.6]);
        beacon(x, TOP - 30, z, r);

        // Four searchlights sweep slowly from the crown. Each beam is brightest at the lamp, fades along
        // its length, has soft edges, and carries drifting haze.

        const beamMat = new THREE.ShaderMaterial({
          uniforms: { uTime: H.U.uTime, uFog: H.U.uFog, uFogNear: H.U.uFogNear, uFogFar: H.U.uFogFar, uCol: { value: new THREE.Color(1, .92, .72) } },
          vertexShader: `
            varying vec3 vW, vN; varying float vT;
            void main() {
              vec4 w = modelMatrix * vec4(position, 1.);
              vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vT = position.y / 900.;
              gl_Position = projectionMatrix * viewMatrix * w;
            }`,
          fragmentShader: `
            uniform float uTime, uFogNear, uFogFar; uniform vec3 uCol;
            varying vec3 vW, vN; varying float vT;
            float h(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
            float n3(vec3 p) {
              vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
              return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
                         mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z);
            }
            void main() {
              vec3 v = normalize(cameraPosition - vW);
              float edge = pow(abs(dot(normalize(vN), v)), 2.2);
              float fall = pow(max(1. - vT, 0.), 2.4) * (.35 + 2.2 * exp(-vT * 18.));
              vec3 q = vW * .018 + vec3(uTime * .05, -uTime * .02, 0.);
              float haze = .45 + .9 * n3(q) * n3(q * 2.7 + 3.1);
              float fog = 1. - smoothstep(uFogNear, uFogFar * 1.4, distance(cameraPosition, vW));
              gl_FragColor = vec4(uCol * edge * fall * haze * fog * .16, 1.);
            }`,
          transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        });
        const geo = new THREE.CylinderGeometry(60, 2.5, 900, 40, 24, true).translate(0, 450, 0);
        for (let k = 0; k < 4; k++) {
          const a = k / 4 * Math.PI * 2 + .4, px = x + Math.cos(a) * cw * .4, pz = z + Math.sin(a) * cw * .4;
          const pivot = new THREE.Group(), m = new THREE.Mesh(geo, beamMat);
          pivot.position.set(px, crownY + 92, pz);
          m.rotation.z = -.42;
          m.frustumCulled = false;
          m.onBeforeRender = () => { pivot.rotation.y = -a + Math.sin(H.U.uTime.value * .11 + k * 1.7) * .9; };
          pivot.add(m);
          H.decor.add(pivot);
          put(GLOWS.sphere, px, crownY + 93, pz, 4, 4, 4, 0, 0, [2.6, 2.3, 1.7]);
        }
      },
    },

    // El Puente de la Unidad Nacional: four old road bridges across the north arm of the Waterways, closed to
    // traffic and covered in tents. The site is the west bridgehead; the spans and the river's boats and
    // chained-ship squats are placed by world position.

    gye_unidad: {
      at: [1033, 1362], label: 'El Puente de la Unidad Nacional', minSide: 24, reach: 260, labelY: 45,
      build(x, z, w, d, st, r) {
        const river = waters().find(o => o.name === 'The Waterways') ?? waters()[0];
        if (!river) return;
        const DY = 13, TENT = [1.3, .7, .3];
        const flag = (px, py, pz) => {
          prop('cyl', px, py + 4, pz, .15, 8, .15, [.15, .15, .15]);
          [[1.1, .85, .1], [.1, .2, .7], [.8, .08, .06]].forEach((c, i) => prop('box', px + 1.2, py + 7.6 - i * .5 - (i ? .25 : 0), pz, 2.2, i ? .5 : 1, .05, dim(c, .5)));
        };
        const crossings = Z => {
          const xs = [];
          const p = river.poly;
          for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
            const [ax, az] = p[j], [bx, bz] = p[i];
            if ((az > Z) !== (bz > Z)) xs.push(ax + (Z - az) * (bx - ax) / (bz - az));
          }
          return xs.length >= 2 ? [Math.min(...xs), Math.max(...xs)] : null;
        };

        // Bridgehead on the claimed block: a ramp plaza of tents round fires.

        prop('box', x, .2, z, w, .4, d, [.05, .045, .04]);
        for (let k = 6 + Math.floor(r() * 6); k > 0; k--) {
          const px = x + (r() - .5) * w * .85, pz = z + (r() - .5) * d * .85;
          prop('box', px, 1.1, pz, 2.5 + r() * 2, 2.2, 2.5 + r() * 2, pick(r, TARP), r() * 3);
        }
        fire(x, .8, z, r, 1.1);
        flag(x + w * .3, 0, z - d * .3);

        const mids = [];
        ['truss', 'arch', 'hang', 'arch'].forEach((kind, bi) => {
          const Zw = (3430 + bi * 64) * K, cr = crossings(Zw);
          if (!cr) return;
          const [a, b] = [toLocal(cr[0] - 14, Zw + (r() - .5) * 24), toLocal(cr[1] + 14, Zw + (r() - .5) * 24)];
          const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, px = -uz, pz = ux, ry = Math.atan2(dx, dz);
          const P = (t, side = 0, y = DY) => [a[0] + ux * t + px * side, y, a[1] + uz * t + pz * side];
          const mid = P(L / 2);
          mids.push(mid);
          prop('box', mid[0], DY, mid[2], 15, 1.4, L, [.09, .085, .08], ry);
          for (const t of [0, L]) { const e = P(t); prop('box', e[0], DY / 2, e[2], 16, DY, 8, CONC, ry); }
          const piers = [];
          for (let t = 40; t < L - 20; t += 40 + r() * 8) { const e = P(t); prop('box', e[0], DY / 2, e[2], 13, DY, 3.5, CONC, ry); piers.push(t); }
          for (const side of [-7.2, 7.2]) { const e = P(L / 2, side, DY + 1.2); prop('box', e[0], e[1], e[2], .25, 1, L, [.14, .13, .12], ry); }

          if (kind === 'truss') for (const side of [-7, 7]) {
            const g = P(L / 2, side, DY + 7);
            prop('box', g[0], g[1], g[2], .6, .6, L - 10, [.1, .09, .08], ry);
            for (let t = 5; t < L - 15; t += 15) {
              H.beam(P(t, side, DY + .7), P(t, side, DY + 7), .45, [.1, .09, .08]);
              H.beam(P(t, side, DY + .7), P(t + 15, side, DY + 7), .4, [.1, .09, .08]);
            }
          } else if (kind === 'arch') {
            const stops = [0, ...piers, L];
            for (let q = 0; q + 1 < stops.length; q++) {
              const t0 = stops[q], t1 = stops[q + 1], seg = 6;
              for (let k = 0; k < seg; k++) {
                const ya = DY - 1 - 7 * Math.sin(Math.PI * k / seg), yb = DY - 1 - 7 * Math.sin(Math.PI * (k + 1) / seg);
                for (const side of [-5, 5]) H.beam(P(lerp(t0, t1, k / seg), side, ya), P(lerp(t0, t1, (k + 1) / seg), side, yb), .9, CONC);
              }
            }
          } else {
            const t0 = L * .28, t1 = L * .72, TH = DY + 38;
            for (const t of [t0, t1]) for (const side of [-7, 7]) { const e = P(t, side, TH / 2); prop('box', e[0], e[1], e[2], 1.8, TH, 1.8, [.12, .1, .09], ry); beacon(e[0], TH + .6, e[2], r); }
            for (const side of [-7, 7]) {
              const pts = [P(0, side, DY + 1), P(t0, side, TH), ...[.2, .4, .6, .8].map(f => P(lerp(t0, t1, f), side, TH - 22 * Math.sin(Math.PI * f) + 0)), P(t1, side, TH), P(L, side, DY + 1)];
              for (let k = 0; k + 1 < pts.length; k++) H.beam(pts[k], pts[k + 1], .35, [.16, .15, .14]);
            }
          }

          // Tents along both curbs, lit doors, cooking fires, Ecuadorian flags and strings of tent light.

          for (let t = 8; t < L - 8; t += 6 + r() * 3) for (const side of [-1, 1]) if (r() < .78) {
            const e = P(t, side * (4 + r() * 2.5), DY + .7), th = 1.6 + r() * 1.3;
            prop('box', e[0], e[1] + th / 2, e[2], 2.4 + r() * 2, th, 2.2 + r() * 2, pick(r, TARP), ry + (r() - .5) * .5);
            if (r() < .3) glow(e[0] - px * side * 1.3, e[1] + .7, e[2] - pz * side * 1.3, .9, 1, .9, dim(TENT, .5 + .4 * r()));
          }
          for (let k = 2 + Math.floor(r() * 2); k > 0; k--) { const e = P(15 + r() * (L - 30), (r() - .5) * 3, DY + 1.5); fire(e[0], e[1], e[2], r, .9); }
          for (let k = 0; k < 2; k++) { const e = P(L * (.25 + .5 * k), 7, DY + .7); flag(e[0], e[1], e[2]); }
          for (const side of [-1, 1]) stringLights(P(4, side * 6.6, DY + 3.4), P(L - 4, side * 6.6, DY + 3.4), 1.2, Math.round(L / 9), r() < .7 ? TENT : [1.2, .35, .55]);
        });

        // Boat lamps on the open water and chained-ship squats where the river narrows. Boats keep out of the
        // Estero Salado lobe on the Daule bank (gye-water.js).

        const xs = river.poly.map(p => p[0]), zs = river.poly.map(p => p[1]);
        const deep = (X, Z) => [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]].every(([ox, oz]) => wet(X + ox, Z + oz));
        for (let k = 0, n = 0; k < 400 && n < 46; k++) {
          const X = lerp(Math.min(...xs), Math.max(...xs), r()), Z = lerp(Math.min(...zs), Math.max(...zs), r());
          if (!deep(X, Z) || (Z > 3400 * K && Z < 3640 * K && r() < .7) || (X > 1470 * K && Z > 3870 * K && Z < 4115 * K)) continue;
          const [lx, lz] = toLocal(X, Z);
          boat(lx, lz, 6 + r() * 10, r() < .5, r);
          n++;
        }
        for (const [X0, Z0, dirX] of [[1290, 3740, 1], [1240, 4050, 1], [1640, 3700, -1]].map(([x, z, d]) => [x * K, z * K, d])) {
          let made = 0;
          for (let k = 0; k < 7; k++) {
            const X = X0 + dirX * 18, Z = Z0 + k * 9;
            if (!wet(X, Z)) continue;
            const [lx, lz] = toLocal(X, Z), hl = 18 + r() * 10, col = pick(r, HULL);
            prop('box', lx, 1.3, lz, hl, 2.6, 7.4, col);
            const sh = 2.6 + r() * 2.4;
            bld(lx + (r() - .5) * 4, lz, hl * .5, 5.5, sh, { ...st, lit: .45, base: dim(pick(r, JUNK), 1.3) }, r, { y0: 2.6, roof: false, skin: SKINS.sparse, ry: NOK });
            prop('box', lx, 2.7 + sh, lz, hl * .55, .12, 6.2, pick(r, TARP));
            glow(lx + hl * .45, 3.2, lz, .4, .4, .4, [1.4, .75, .3]);
            pool(lx, lz, 9, [.07, .035, .012]);
            made++;
          }
          if (made > 1) { const [ax, az] = toLocal(X0 + dirX * 18 + 6, Z0), [bx, bz] = toLocal(X0 + dirX * 18 + 6, Z0 + 9 * 6); stringLights([ax, 7, az], [bx, 7, bz], 1, 10, [1.3, .65, .28]); }
        }

        // The card looks across the river at all four bridges, from the west bank.

        const [ax, az] = toLocal(0, 0), [bx, bz] = toLocal(-1, .4), mean = k => mids.reduce((a, m) => a + m[k], 0) / mids.length;
        if (mids.length) return { focus: [mean(0), mean(2)], span: 170, face: [bx - ax, bz - az] };
      },
    },

    // San Miguel Cathedral: a few decades old and over-opulent. Twin towering spires, a lantern spire,
    // flying buttresses, a rose window and holographic ceiling light through the clerestory.

    gye_sanmiguel: {
      at: [1000, 1385], label: 'San Miguel Cathedral', minSide: 50, reach: 320, labelY: 175,
      build(x, z, w, d, st, r) {
        const fr = H.frame()?.front ?? { x: 0, z: 1 }, ax = w >= d, L = Math.min(Math.max(w, d) - 4, 104), Wn = Math.min(Math.min(w, d) - 6, 34);
        const fs = ax ? (fr.x || 1) : (fr.z || 1);
        const at = (u, v) => ax ? [x + u * fs, z + v] : [x + v, z + u * fs];
        const sz = (su, sv) => ax ? [su, sv] : [sv, su];
        const yaw = ax ? 0 : Math.PI / 2;
        const STONE = { ...st, base: [.2, .18, .15], win: [1, .75, .42], lit: .3, grime: .35, w: .3 };
        const COPPER = [.05, .09, .075], TRIM = [1.3, .9, .4];
        const box = (u, v, su, sv, y0, h, o = {}) => { const [px, pz] = at(u, v), [a, e] = sz(su, sv); bld(px, pz, a, e, h, { ...STONE, ...o.st }, r, { y0, roof: false, skin: o.skin ?? SKINS.bands, shape: o.shape, ry: NOK }); return [px, pz]; };
        const gable = (u, v, len, wid, y, along = true) => { const [px, pz] = at(u, v), s = wid / Math.SQRT2; prop('box', px, y, pz, len, s, s, COPPER, yaw + (along ? 0 : Math.PI / 2), Math.PI / 4); };

        { const [a, e] = sz(L + 4, Math.min(w, d) - 2); prop('box', x, .15, z, a, .3, e, [.07, .065, .06]); }
        const nl = L * .62, nw = Wn * .5, nu = -L * .06;
        box(nu, 0, nl, nw, 0, 34);
        gable(nu, 0, nl, nw, 34);
        for (const v of [-1, 1]) {
          box(nu, v * (nw / 2 + Wn * .12), nl, Wn * .24, 0, 17, { skin: SKINS.grid });
          for (let k = 0; k < 8; k++) {
            const u = nu - nl / 2 + (k + .5) * nl / 8;
            const [hx, hz] = at(u, v * (nw / 2 + .1));
            glow(hx, 27, hz, ax ? nl / 8 * .7 : .1, 6, ax ? .1 : nl / 8 * .7, dim([[1.2, .3, 1.1], [1.3, .85, .3], [.3, 1, 1.3]][k % 3], .55));
            const [ox, oz] = at(u, v * (Wn / 2 + 1));
            prop('box', ox, 11, oz, 1.6, 22, 1.6, [.17, .15, .12]);
            prop('cone', ox, 24, oz, 1.6, 4, 1.6, [.17, .15, .12]);
            H.beam([ox, 21, oz], [hx, 30, hz], .8, [.17, .15, .12]);
          }
        }
        const tu = nu - nl * .12;
        box(tu, 0, 13, Wn, 0, 31);
        gable(tu, 0, Wn, 13, 31, false);

        // Lantern spire over the crossing.

        { const [px, pz] = at(tu, 0); bld(px, pz, 11, 11, 26, STONE, r, { y0: 34, roof: false, shape: 'oct', skin: SKINS.fins }); prop('cone', px, 60 + 32, pz, 10, 64, 10, COPPER); put(GLOWS.sphere, px, 125, pz, 1.4, 1.4, 1.4, 0, 0, TRIM); put(GLOWS.ring, px, 60, pz, 13, 1, 13, 0, 0, dim(TRIM, .6)); }

        // Apse.

        { const [px, pz] = at(nu - nl / 2 - 6, 0); bld(px, pz, nw * 1.1, nw * 1.1, 28, STONE, r, { roof: false, shape: 'oct', skin: SKINS.bands }); prop('cone', px, 28 + 7, pz, nw * 1.15, 14, nw * 1.15, COPPER); }

        // West front: a tall screen, two towers with spires and pinnacles, a rose window and lit portals.

        const fu = nu + nl / 2 + 4;
        box(fu, 0, 8, Wn * .72, 0, 46);
        for (const v of [-1, 1]) {
          const tv = v * Wn * .36, [px, pz] = box(fu, tv, 10, 10, 0, 82, { skin: SKINS.fins });
          prop('cone', px, 82 + 39, pz, 9.5, 78, 9.5, [.19, .17, .14]);
          put(GLOWS.sphere, px, 161, pz, 1.2, 1.2, 1.2, 0, 0, TRIM);
          for (const [a, e] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            prop('cone', px + a * 4.5, 82 + 5, pz + e * 4.5, 1.4, 10, 1.4, [.19, .17, .14]);
            glow(px + a * 5.1, 41, pz + e * 5.1, .25, 80, .25, dim(TRIM, .5));
          }
          const [gx, gz] = at(fu + 6, tv);
          glow(gx, .6, gz, 1, 1, 1, dim(TRIM, 1.2));
          pool(gx, gz, 14, [.12, .09, .04]);
        }
        const [rx, rz] = at(fu + 4.1, 0);
        put(GLOWS.sphere, rx, 32, rz, ax ? .4 : 11, 11, ax ? 11 : .4, 0, 0, [1.1, .45, .95]);
        put(GLOWS.ring, rx, 32, rz, 12, 1, 12, ax ? Math.PI / 2 : 0, Math.PI / 2, TRIM);
        for (const v of [-1, 0, 1]) { const [px, pz] = at(fu + 4.15, v * 7); glow(px, 4, pz, ax ? .1 : 3.4, 8, ax ? 3.4 : .1, [1.3, .8, .4]); }
        for (let k = 0; k < 6; k++) { const [px, pz] = at(fu + 10 + r() * 6, (r() - .5) * Wn); glow(px, 3.5, pz, .4, .3, .4, [1.2, .85, .5]); pool(px, pz, 9, [.08, .06, .03]); }
        return { face: ax ? [fs, 0] : [0, fs] };
      },
    },

    // Resistance Wall: a giant mural in sun-powered holographic paint on the face of a dead arcology.

    gye_resistance: {
      at: [955, 1250], label: 'Resistance Wall', minSide: 40, reach: 320, labelY: 210,
      build(x, z, w, d, st, r) {
        const fr = H.frame()?.front ?? { x: 0, z: 1 }, F = Math.min(fr.x ? d : w, 70) - 4, Tk = Math.min(fr.x ? w : d, 40) - 6, h = 190 + 30 * r();
        const bx = x - fr.x * 2, bz = z - fr.z * 2, sw = fr.x ? Tk : F, sd = fr.x ? F : Tk;
        const S = T.tone(st, .1, 1);
        bld(bx, bz, sw, sd, h - 40, { ...S, lit: .03 }, r, { roof: false, skin: SKINS.sparse, ry: NOK });
        bld(bx, bz, sw * .9, sd * .9, 40, { ...S, lit: .35, win: [1, .7, .4] }, r, { y0: h - 40, roof: false, skin: SKINS.grid, ry: NOK });
        roof(bx, bz, sw * .9, sd * .9, h, S, r);
        for (let k = 0; k < 8; k++) prop('box', bx + (r() - .5) * sw * .7, h + 1.4, bz + (r() - .5) * sd * .7, 5, .2, 3, [.04, .06, .12], 0, -.35);

        // The mural: sun over Cayambe, the Beanstalk cut, a raised fist and the flag's bands, sprayed by hand.

        const rnd = H.rng(H.hash(7, 13));
        const tex = canvasTexture(512, 1024, (g, W, Hh) => {
          g.fillStyle = '#0b0908'; g.fillRect(0, 0, W, Hh);
          for (let k = 0; k < 5000; k++) { g.fillStyle = `rgba(${40 + rnd() * 40},${30 + rnd() * 30},${30 + rnd() * 20},.5)`; g.fillRect(rnd() * W, rnd() * Hh, 2, 2); }
          const sun = g.createRadialGradient(256, 230, 10, 256, 230, 200);
          sun.addColorStop(0, '#ffe066'); sun.addColorStop(.45, '#ff8a1f'); sun.addColorStop(1, 'rgba(255,60,20,0)');
          g.fillStyle = sun; g.fillRect(0, 0, W, 470);
          g.strokeStyle = '#ffcf3a'; g.lineWidth = 6;
          for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; g.beginPath(); g.moveTo(256 + Math.cos(a) * 120, 230 + Math.sin(a) * 120); g.lineTo(256 + Math.cos(a) * 200, 230 + Math.sin(a) * 200); g.stroke(); }
          g.fillStyle = '#16323a'; g.beginPath(); g.moveTo(0, 520); g.lineTo(120, 410); g.lineTo(200, 470); g.lineTo(300, 330); g.lineTo(400, 450); g.lineTo(512, 400); g.lineTo(512, 560); g.lineTo(0, 560); g.fill();
          g.strokeStyle = '#7fe8ff'; g.lineWidth = 10; g.beginPath(); g.moveTo(300, 0); g.lineTo(300, 150); g.moveTo(300, 190); g.lineTo(300, 330); g.stroke();
          g.strokeStyle = '#ff3355'; g.lineWidth = 8; g.beginPath(); g.moveTo(270, 175); g.lineTo(335, 160); g.stroke();
          [['#f5c400', 560, 90], ['#1f3fb0', 650, 60], ['#d01a1a', 710, 60]].forEach(([c, y, hh]) => { g.fillStyle = c; g.fillRect(0, y, W, hh); });

          // Raised fist: a tapered forearm with a red cuff, the back of the hand, four curled fingers and the thumb
          // across them. A warm rim light picks out the outline against the flag.

          // The rim colour is stroked wide first and the dark fill covers its inner half, so only the outline glows.

          const fist = () => {
            g.beginPath();
            g.moveTo(222, 868); g.lineTo(218, 712); g.lineTo(294, 712); g.lineTo(290, 868); g.closePath();
            g.roundRect(186, 604, 140, 112, 30);
            for (let k = 0; k < 4; k++) g.roundRect(188 + k * 34, 556, 34, 76, 16);
          };
          g.lineJoin = 'round';
          g.strokeStyle = 'rgba(255,165,60,.9)'; g.lineWidth = 9; fist(); g.stroke();
          g.fillStyle = '#1a1210'; fist(); g.fill();
          g.strokeStyle = '#4a3226'; g.lineWidth = 3;
          for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(188 + k * 34, 568); g.lineTo(188 + k * 34, 618); g.stroke(); }
          g.fillStyle = 'rgba(255,210,122,.85)';
          for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(205 + k * 34, 570, 10, 5, 0, Math.PI, 0); g.fill(); }
          g.save(); g.translate(250, 640); g.rotate(-.12);
          g.strokeStyle = 'rgba(255,165,60,.75)'; g.lineWidth = 6; g.beginPath(); g.roundRect(-62, -16, 116, 32, 16); g.stroke();
          g.fillStyle = '#271a14'; g.beginPath(); g.roundRect(-62, -16, 116, 32, 16); g.fill();
          g.restore();
          g.fillStyle = '#ff3355'; g.fillRect(217, 726, 78, 18);
          g.fillStyle = '#ff5a8a'; g.font = 'bold 76px "Arial Narrow", sans-serif'; g.textAlign = 'center';
          g.fillText('RESISTENCIA', 256, 930);
          g.fillStyle = '#7fe8ff'; g.font = 'bold 40px "Arial Narrow", sans-serif'; g.fillText('LA TIERRA NO SE VENDE', 256, 985);
          for (let k = 0; k < 900; k++) { g.fillStyle = ['#ffcf3a', '#ff5a8a', '#7fe8ff'][k % 3]; g.globalAlpha = .25; g.fillRect(rnd() * W, rnd() * Hh, 3, 3); }
          g.globalAlpha = 1;
        });
        const mw = F * .92, mh = Math.min(h - 70, mw * 2.6);
        panel(tex, bx + fr.x * ((fr.x ? sw : sd) / 2 + .6), h - 45 - mh / 2, bz + fr.z * ((fr.x ? sw : sd) / 2 + .6), mw, mh, Math.atan2(fr.x, fr.z), .85);

        // Uplights, fires and tags at the foot of the wall.

        for (const u of [-.35, 0, .35]) {
          const px = x + fr.x * ((fr.x ? sw : sd) / 2 + 4) - fr.z * u * F, pz = z + fr.z * ((fr.x ? sw : sd) / 2 + 4) + fr.x * u * F;
          glow(px, .5, pz, .8, .5, .8, [1.2, 1.1, .8]);
          pool(px, pz, 12, [.07, .06, .05]);
        }
        for (let k = 0; k < 3; k++) fire(x + fr.x * ((fr.x ? sw : sd) / 2 + 10) + (r() - .5) * F * .6 * Math.abs(fr.z), .8, z + fr.z * ((fr.x ? sw : sd) / 2 + 10) + (r() - .5) * F * .6 * Math.abs(fr.x), r, .9);
        puff(bx, h * .5, bz, 40, SMOG);
        return { face: [fr.x, fr.z] };
      },
    },

    // Parque Industrial Arcology: a small stepped arcology beyond the Daule. The offices at the bottom and the
    // dead mall above them are a trash dump. Residents hold the lit top behind a guarded light line, and
    // trash chutes run down the street face to burning mounds.

    gye_parque: {
      at: [1215, 1175], label: 'Parque Industrial Arcology', minSide: 50, reach: 420, labelY: 185,
      build(x, z, w, d, st, r) {
        const fr0 = T.front();
        x -= fr0.x * 5; z -= fr0.z * 5;
        const F = facing(x, z), { at, sz, yaw, fr } = F;
        const SP = Math.min(F.span(w, d), 96) - 6, DP = Math.min(F.deep(w, d), 72) - 18;
        const S = T.tone(st, .15, 1), HOME = [1.4, .9, .45], GREEN = [.35, 1, .45];
        const tier = (f, y0, h, o, skin) => { const [a, e] = sz(DP * f, SP * f); bld(x, z, a, e, h, { ...S, ...o }, r, { y0, roof: false, skin, ry: NOK }); return [a, e]; };

        // Offices and the dead mall: black floors, breaches, scavenger torches, trash spilling from the doors.

        const [bw, bd] = tier(1, 0, 58, { lit: .015, grime: 1 }, SKINS.sparse);
        tier(.94, 58, 34, { lit: .04 }, SKINS.curtain);
        F.lit(0, 0, 75, DP * .94 + .3, .3, SP * .94 + .3, dim([1.2, .2, 1.4], .12));
        for (let k = 0; k < 12; k++) {
          const n = FACES[k % 4], y = 4 + r() * 84, s = y > 58 ? .94 : 1;
          const half = (n[0] ? bw : bd) / 2 * s + .2, along = (r() - .5) * (n[0] ? bd : bw) * .8;
          const px = x + n[0] * half - n[1] * along, pz = z + n[1] * half + n[0] * along;
          if (k % 3) flickerGlow(px, y, pz, n[0] ? .12 : 1.2, .9, n[0] ? 1.2 : .12, dim(FIRE, .55), r);
          else glow(px, y, pz, n[0] ? .12 : 3.5, 2.6, n[0] ? 3.5 : .12, [.18, .07, .02]);
        }
        for (let k = 0; k < 24; k++) {
          const n = FACES[k % 4], out = (n[0] ? bw : bd) / 2 + .6 + r() * 2.2, along = (r() - .5) * (n[0] ? bd : bw) * .9, s = 1.2 + r() * 2.4;
          prop('box', x + n[0] * out - n[1] * along, s * .3, z + n[1] * out + n[0] * along, s, s * .6, s * (.6 + r()), pick(r, JUNK), r() * 3);
        }

        // Two trash chutes down the street face, each onto a burning mound.

        [[-.3, 134], [.22, 92]].forEach(([f, top]) => {
          const b = f * SP, [px, pz] = at(DP / 2 + 1.6, b), [mx, mz] = at(DP / 2 + 7, b);
          prop('cyl', px, (8 + top) / 2, pz, 2.4, top - 8, 2.4, [.1, .085, .07]);
          for (let y = 20; y < top; y += 14) prop('box', px, y, pz, 3.2, .8, 3.2, [.13, .1, .07]);
          prop('cone', mx, 2.5, mz, 12, 5, 12, pick(r, JUNK));
          for (let k = 0; k < 5; k++) prop('box', mx + (r() - .5) * 9, .8, mz + (r() - .5) * 9, 1.5 + r() * 2, 1.4, 1.5 + r() * 2, pick(r, JUNK), r() * 3);
          fire(mx, 1.2, mz, r, 1.1);
        });

        // The resident line: a lit ledge with sentry lamps at the top of the dead mall.

        F.box(0, 0, 92.4, DP * .94 + 2, .8, SP * .94 + 2, [.05, .05, .05]);
        F.lit(0, 0, 91.6, DP * .94 + .3, .6, SP * .94 + .3, dim(HOME, .9));
        for (let k = 0; k < 10; k++) {
          const n = FACES[k % 4], half = (n[0] ? bw : bd) / 2 * .94 + 1, along = ((k >> 2) - .5) * (n[0] ? bd : bw) * .6;
          put(GLOWS.sphere, x + n[0] * half - n[1] * along, 93.6, z + n[1] * half + n[0] * along, .8, .8, .8, 0, 0, [1.4, 1.35, 1.1]);
        }

        // Lived-in flats on top: warm windows, terrace gardens, laundry lights, solar panels and the old name.

        tier(.8, 92, 42, { lit: .55, win: [1, .78, .48], grime: .7 }, SKINS.grid);
        tier(.62, 134, 30, { lit: .7, win: [1, .8, .5], grime: .6 }, SKINS.grid);
        roof(x, z, ...sz(DP * .62, SP * .62), 164, S, r);
        for (let k = 0; k < 6; k++) F.lit((k < 3 ? 1 : -1) * DP * .355, (k % 3 - 1) * SP * .25, 134.4, DP * .07, .5, SP * .18, dim(GREEN, .3));
        for (const s of [-1, 1]) {
          const [ax, az] = at(DP * .36, s * SP * .38), [cx, cz] = at(DP * .36, -s * SP * .05);
          stringLights([ax, 137, az], [cx, 137, cz], .8, 9, dim(HOME, .9));
        }
        for (let k = 0; k < 6; k++) { const [px, pz] = at((k % 2 - .5) * DP * .3, (Math.floor(k / 2) - 1) * SP * .18); prop('box', px, 165.2, pz, SP * .14, .15, 3, [.03, .05, .12], yaw, -.3); }
        { const [px, pz] = at(DP * .4 + .3, 0); textSign('PARQUE INDUSTRIAL', px, 122, pz, SP * .6, SP * .15, yaw, dim(GREEN, .55)); }
        { const [px, pz] = at(0, SP * .2); beacon(px, 166, pz, r); }

        // Four corner lift shafts run the full height. They are dark below the resident line and lit above it,
        // with a lobby band every floor group and a beacon on each cap.

        for (const [sa, sb] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
          const a = sa * DP * .47, b = sb * SP * .47;
          F.box(a, b, 89, 8, 178, 8, [.07, .065, .06]);
          F.lit(sa * (DP * .47 + 4.05), sb * (SP * .47 + 4.05), 135, .4, 84, .4, dim(HOME, .7));
          for (let y = 98; y < 176; y += 9) F.lit(a, b, y, 8.2, .5, 8.2, dim(HOME, .45));
          F.box(a, b, 179, 9.5, 2, 9.5, [.05, .05, .05]);
          const [px, pz] = at(a, b);
          beacon(px, 181, pz, r);
        }

        // The dead mall's glass: broken and burnt panes, and its old sign with one letter still flickering.

        for (let k = 0; k < 22; k++) {
          const n = FACES[k % 4], half = (n[0] ? bw : bd) / 2 * .94 + .15, along = (r() - .5) * (n[0] ? bd : bw) * .85;
          const s = 3 + r() * 5, px = x + n[0] * half - n[1] * along, pz = z + n[1] * half + n[0] * along;
          prop('box', px, 61 + r() * 28, pz, n[0] ? .2 : s, 2 + r() * 4, n[0] ? s : .2, r() < .7 ? [.012, .012, .014] : [.05, .03, .02]);
        }
        {
          const [px, pz] = at(DP * .47 + .4, 0), [fx, fz] = at(DP * .47 + .5, SP * .26);
          textSign('CENTRO COMERCIAL', px, 82, pz, SP * .55, SP * .07, yaw, dim([1.2, .2, 1.4], .2));
          flickerGlow(fx, 82, fz, 1.6, 2.4, 1.6, dim([1.2, .2, 1.4], .9), r);
        }

        // Terrace gardens on the flats' setback: small trees and a lantern string along the front.

        for (let k = 0; k < 18; k++) {
          const side = k % 4, t = (r() - .5) * .7, d = .34 + r() * .04;
          const [a, b] = side < 2 ? [(side ? 1 : -1) * DP * d, t * SP] : [t * DP, (side === 2 ? 1 : -1) * SP * d];
          const [px, pz] = at(a, b), h = 3 + r() * 3;
          prop('cyl', px, 134 + h / 2, pz, .4, h, .4, [.08, .05, .03]);
          prop('cone', px, 134 + h + 1.4, pz, 3.2 + r() * 1.5, 4, 3.2 + r() * 1.5, [.03, .09 + r() * .05, .04]);
        }
        { const [ax, az] = at(DP * .39, -SP * .38), [cx, cz] = at(DP * .39, SP * .38); stringLights([ax, 137.5, az], [cx, 137.5, cz], 1.2, 14, dim(HOME, .8)); }

        // Roof: a lit greenhouse, water tanks, a radio mast and a dish.

        F.box(-DP * .1, -SP * .1, 167.5, DP * .22, 7, SP * .26, [.03, .06, .04]);
        F.lit(-DP * .1, -SP * .1, 167.5, DP * .22 + .3, 6.4, SP * .26 + .3, dim(GREEN, .22));
        for (const s of [-1, 1]) F.box(DP * .18, s * SP * .2, 168, 5, 8, 5, [.09, .08, .07], 'cyl');
        F.box(DP * .05, -SP * .26, 182, 2.4, 36, 2.4, [.2, .2, .2], 'lattice');
        { const [px, pz] = at(DP * .2, SP * .02); prop('dish', px, 165, pz, 6, 6, 6, [.35, .35, .35]); }
        puff(x, 35, z, 34, SMOG);
        return { face: [fr.x, fr.z] };
      },
    },

    // The Rusty I-Beam: a condemned NetTel hotel squatted by hackers, artists and writers. Studio windows in
    // painted colours, a guerrilla solar rig with wings over the roof edges, dishes that steal the neighbours'
    // Network, and a rusted girder the residents raised on the roof, its flanges lined in orange light.

    gye_ibeam: {
      at: [1222, 1322], label: 'The Rusty I-Beam', minSide: 32, reach: 380, labelY: 125,
      build(x, z, w, d, st, r) {
        const F = facing(x, z), { at, sz, yaw, fr } = F;
        const SP = Math.min(F.span(w, d) - 8, 38), DP = Math.min(F.deep(w, d) - 10, 18), H0 = 9, TOP = 80;
        const S = T.tone(st, .2, 1), RUST = [.22, .085, .035], STEEL = [.1, .09, .08];
        const ART = [[1.4, .2, 1.1], [.2, 1.1, 1.4], [1.5, 1, .15], [.3, 1.3, .4], [1.5, .35, .15]];

        // Boarded lobby and the hotel slab with rust streaks and painted studio windows.

        bld(x, z, ...sz(DP + 6, SP + 4), H0, { ...S, lit: .02 }, r, { roof: false, skin: SKINS.sparse, ry: NOK });
        bld(x, z, ...sz(DP, SP), TOP - H0, { ...S, lit: .14, win: TUNG, grime: 1 }, r, { y0: H0, roof: false, skin: SKINS.grid, ry: NOK });
        F.box(0, 0, TOP + .4, DP + .6, .8, SP + .6, [.06, .05, .045]);
        for (const b of [-.3, 0, .3]) F.box(DP / 2 + 3.15, b * SP, 2.6, .3, 5.2, 4, WOOD);
        { const [px, pz] = at(DP / 2 + 6, 0); pool(px, pz, 8, [.08, .05, .03]); }
        for (let k = 0; k < 18; k++) {
          const s = k % 3 ? 1 : -1, y = H0 + 3 + Math.floor(r() * 20) * 3.4;
          F.lit(s * (DP / 2 + .06), (r() - .5) * SP * .85, y, .1, 2.2, 2.6 + r() * 2, dim(pick(r, ART), .5 + .3 * r()));
        }
        for (let k = 0; k < 6; k++) F.box(DP / 2 + .08, (r() - .5) * SP * .9, TOP - 14 - r() * 20, .1, 18 + r() * 20, .6, RUST);
        { const [px, pz] = at(DP / 2 + .3, 0); textSign('RUSTY I-BEAM', px, 46, pz, SP * .7, SP * .7 / 4, yaw, dim(ART[1], .9)); }

        // The dead NetTel sign on the roof's front edge.

        F.box(DP / 2 - 1, SP * .18, TOP + 4, .4, 6, SP * .45, STEEL);
        { const [px, pz] = at(DP / 2 - .7, SP * .18); textSign('NETTEL', px, TOP + 4, pz, SP * .42, SP * .42 / 4.5, yaw, [.35, .05, .04]); }

        // Guerrilla solar rig on lattice legs, its outer panels on wings past the side walls.

        const SY = TOP + 6, PW = SP * 1.5 / 5;
        for (const a of [-.42, .05]) for (const b of [-.4, .4]) F.box(a * DP, b * SP, TOP + 3, 1.2, 6, 1.2, [.5, .45, .4], 'lattice');
        for (const a of [-.32, -.05]) {
          for (let k = 0; k < 5; k++) { const [px, pz] = at(a * DP, (k - 2) * PW); prop('box', px, SY, pz, PW - .3, .15, 3.4, [.03, .05, .12], yaw, -.32); }
          const [gx, gz] = at(a * DP - 1.6, 0);
          glow(gx, SY - .5, gz, SP * 1.5, .12, .25, dim([.3, .6, 1.2], .35), yaw);
          for (const s of [-1, 1]) { const [ex, ez] = at(a * DP, s * SP / 2), [tx, tz] = at(a * DP, s * SP * .75); H.beam([ex, TOP + .8, ez], [tx, SY - .4, tz], .35, STEEL); }
        }

        // Dishes on each roof edge, aimed at the neighbours' Network.

        const [bw, bd] = sz(DP, SP);
        for (const n of FACES) {
          const px = x + n[0] * (bw / 2 - 1.5), pz = z + n[1] * (bd / 2 - 1.5);
          prop('cyl', px, TOP + 1.5, pz, .3, 2.4, .3, STEEL);
          prop('dish', px, TOP + 2.8, pz, 3, 3, 3, [.2, .2, .22], Math.atan2(n[0], n[1]), 1.3);
          glow(px, TOP + 2.2, pz, .25, .25, .25, [.3, 1.4, .5]);
        }

        // The rusted girder, leaning out over the street. Web, two flanges, orange seams, a beacon at the tip.

        const L = 34, th = .4, ga = -DP * .05, gb = -SP * .34, ca = ga + L / 2 * Math.sin(th), cy = TOP + L / 2 * Math.cos(th);
        F.box(ga, gb, TOP + 1, 4, 2, 4, STEEL);
        { const [px, pz] = at(ca, gb); prop('box', px, cy, pz, .5, L, 2.8, RUST, yaw, th); }
        for (const s of [-1, 1]) {
          const [px, pz] = at(ca + s * 1.4 * Math.cos(th), gb), [qx, qz] = at(ca + s * 1.62 * Math.cos(th), gb);
          prop('box', px, cy - s * 1.4 * Math.sin(th), pz, 2.6, L, .35, RUST, yaw, th);
          put(GLOWS.sphere, qx, cy - s * 1.62 * Math.sin(th), qz, .35, L * .96, .35, yaw, th, [1.6, .45, .12]);
        }
        { const [px, pz] = at(ga, gb); put(GLOWS.sphere, px, TOP + 2.4, pz, 2, 2, 2, 0, 0, [1.4, .7, .3]); }
        const ta = ga + L * Math.sin(th), ty = TOP + L * Math.cos(th), [tx, tz] = at(ta, gb), [kx, kz] = at(-DP / 2, SP / 2);
        beacon(tx, ty, tz, r);
        stringLights([tx, ty - 1, tz], [kx, TOP + 1, kz], 2.5, 14, [1.3, .7, .3]);
        return { face: [fr.x, fr.z] };
      },
    },

    // Florine Ojeda Bank: a dead bank built to shrug off rockets, now a 14K hideout. A barricaded portico, a
    // walled side entrance, sentry turrets with searchlights over a razor-wire kill zone, cameras on every
    // edge and a red 14K band round the podium and the crown.

    gye_ojeda: {
      at: [1192, 1578], label: 'Florine Ojeda Bank', minSide: 44, reach: 360, labelY: 100,
      build(x, z, w, d, st, r) {
        const fr0 = T.front(), SPAN0 = fr0.x ? d : w, DEEP0 = fr0.x ? w : d;
        const SP = Math.min(SPAN0 - 14, 62), DP = Math.min(DEEP0 - 22, 42), off = Math.max(0, (DEEP0 - DP) / 2 - 4);
        x -= fr0.x * off; z -= fr0.z * off;
        const F = facing(x, z), { at, sz, yaw, fr } = F, G = (DEEP0 - DP) / 2 + off;
        const S = T.tone(st, .3, 1), STONE = { ...S, base: [.16, .145, .13], lit: .05, grime: .8, win: [1, .7, .4] };
        const COL = [.17, .155, .14], DARK = [.07, .065, .06], METAL = [.09, .09, .1], WIRE = [.34, .34, .36], RED14 = [1.7, .12, .1];
        const [bw, bd] = sz(DP, SP);

        // Podium, cornice and the red band.

        bld(x, z, bw, bd, 16, STONE, r, { roof: false, skin: SKINS.bands, ry: NOK });
        F.box(0, 0, 16.4, DP + 1, .8, SP + 1, DARK);
        F.lit(0, 0, 15.6, DP + .3, .5, SP + .3, RED14);

        // Portico: columns with steel plates bolted between them, an attic with the old name.

        const nc = 8, pitch = SP * .8 / (nc - 1);
        for (let k = 0; k < nc; k++) {
          const b = -SP * .4 + k * pitch;
          F.box(DP / 2 + 4, b, 7, 1.8, 14, 1.8, COL, 'cyl');
          if (k < nc - 1) F.box(DP / 2 + 4, b + pitch / 2, 5.5, .6, 11, pitch - 2.2, METAL);
        }
        F.box(DP / 2 + 2.5, 0, 14.8, 5.5, 2.4, SP * .9, COL);
        F.box(DP / 2 + 2.5, 0, 18.5, 5.5, 5, SP * .9, DARK);
        { const [px, pz] = at(DP / 2 + 5.3, 0), tw = Math.min(SP * .7, 26); textSign('BANCO FLORINE OJEDA', px, 18.5, pz, tw, tw / 4, yaw, dim(GOLD, .5)); }

        // Slit-windowed tower with red corner lines, a red crown band and the 14K mark.

        bld(x, z, ...sz(DP * .62, SP * .5), 66, { ...STONE, lit: .04 }, r, { y0: 16, roof: false, skin: SKINS.fins, ry: NOK });
        F.box(0, 0, 83, DP * .66, 2, SP * .54, DARK);
        F.lit(0, 0, 81, DP * .62 + .3, .6, SP * .5 + .3, RED14);
        for (const sa of [-1, 1]) for (const sb of [-1, 1]) F.lit(sa * (DP * .31 + .1), sb * (SP * .25 + .1), 49, .3, 64, .3, dim(RED14, .6));
        { const [px, pz] = at(DP * .31 + .3, 0); textSign('14K', px, 70, pz, SP * .6, SP * .15, yaw, [1.8, .15, .1]); }

        // Sentry turrets on the podium corners. The two street-side ones throw searchlights onto the kill zone.

        for (const sa of [-1, 1]) for (const sb of [-1, 1]) {
          const a = sa * (DP / 2 - 2), b = sb * (SP / 2 - 2), [px, pz] = at(a, b);
          const dx = fr.x * sa - fr.z * sb, dz = fr.z * sa + fr.x * sb, L = Math.hypot(dx, dz);
          prop('box', px, 17.8, pz, 2.4, 2, 2.4, METAL);
          prop('cyl', px + dx / L * 1.7, 18.4, pz + dz / L * 1.7, .5, 3.4, .5, [.12, .12, .13], Math.atan2(dx, dz), Math.PI / 2);
          glow(px + dx / L * 1.25, 19, pz + dz / L * 1.25, .3, .3, .3, RED14);
          if (sa > 0) searchlight(px, 18.6, pz, fr.x + dx / L * .4, fr.z + dz / L * .4, .62);
        }

        // Kill zone: two rows of razor wire, jersey barriers and burned-out cars.

        for (const f of [.4, .75]) {
          const a = DP / 2 + 6 + (G - 7) * f;
          if (a > DP / 2 + G - 1.5) continue;
          for (let k = 0; k < 3; k++) { const [px, pz] = at(a, (k - 1) * SP * .32); prop('cyl', px, .7, pz, 1.3, SP * .3, 1.3, WIRE, yaw + Math.PI / 2, Math.PI / 2); }
        }
        for (let k = 0; k < 8; k++) F.box(DP / 2 + 6 + r() * Math.max(1, G - 9), (r() - .5) * SP, .55, .8, 1.1, 3, [.15, .145, .13]);
        for (let k = 0; k < 2; k++) {
          const [px, pz] = at(DP / 2 + 7 + r() * Math.max(1, G - 10), (k ? 1 : -1) * SP * (.15 + .2 * r()));
          prop('box', px, .8, pz, 2, 1.5, 4.6, [.05, .045, .04], r() * 3);
          puff(px, 3, pz, 2.5, SMOG);
        }

        // Walled side entrance with its own wire, a turret and an amber door.

        const SB = SP / 2;
        F.box(0, SB + 7, 3, 14, 6, .8, CONC);
        for (const s of [-1, 1]) F.box(s * 7, SB + 3.5, 3, .8, 6, 7, CONC);
        { const [px, pz] = at(0, SB + 7); prop('cyl', px, 6.6, pz, .9, 14, .9, WIRE, yaw, Math.PI / 2); }
        F.lit(0, SB + .1, 2.4, 4, 4.5, .1, [1.3, .75, .3]);
        { const [px, pz] = at(6.5, SB + 6.5); prop('box', px, 7.2, pz, 1.6, 1.6, 1.6, METAL); glow(px, 7.6, pz, .3, .3, .3, RED14); }

        // Cameras on every podium and crown edge.

        for (let k = 0; k < 12; k++) {
          const n = FACES[k % 4], y = k < 8 ? 15 : 80, [cw, cd] = k < 8 ? [bw, bd] : sz(DP * .62, SP * .5);
          const half = (n[0] ? cw : cd) / 2 + .5, along = (r() - .5) * (n[0] ? cd : cw) * .8;
          const px = x + n[0] * half - n[1] * along, pz = z + n[1] * half + n[0] * along;
          prop('box', px, y, pz, .6, .4, .6, METAL);
          glow(px + n[0] * .32, y, pz + n[1] * .32, .15, .15, .15, RED14);
        }
        return { face: [fr.x, fr.z] };
      },
    },

    // Quimera Tower: the HQ of Quimera Industrias Químicas, once the chemical giant of the Andes, now outsold by
    // Weyland and Haas but still rich and still armed. It takes a whole 140 m square of its own and the blocks
    // round it stand lower. A stack of windowed drums narrows to a lit lantern with a searchlight. Ribbed barrels
    // flank the middle, domed turrets sit on the shoulders and pipes climb the upper tower. Jointed pipes leave
    // both drums at odd angles like the arms of a kraken, arch and twist across the plaza and plug into sockets in
    // the ground. Acid-green vents, steam stacks, fog and smoke rise round it, floodlights glare at its foot, and
    // silos, a reactor dome and tank farms fill the corners. One silo has gone dark and the drum plaque flickers.

    gye_quimera: {
      at: [1200, 1250], free: [140, 140, 1.6427], claim: true, hush: 420, label: 'Quimera Tower', labelY: 235,
      build(x, z, w, d, st, r) {
        const F = facing(x, z), { at, yaw, fr } = F, DP = F.deep(w, d) - 6, SP = F.span(w, d) - 6, R0 = Math.min(DP, SP, 100) / 2;
        const S = T.tone(st, .4, 1), STEEL = { ...S, base: [.08, .08, .07], grime: .7, win: [.8, .95, .85] };
        const ACID = [.55, 1.6, .3], QRED = [1.8, .14, .06], LAMP = [1.6, 1.9, 1.4], DARK = [.04, .042, .04], GATE = [1, .92, .72];
        const tx = -fr.z, tz = fr.x;
        const P = (a, b, y) => { const [px, pz] = at(a, b); return new THREE.Vector3(px, y, pz); };
        const dirAB = (a, b) => new THREE.Vector3(fr.x * a + tx * b, 0, fr.z * a + tz * b).normalize();
        const drum = (a, b, y0, h, R, o = {}) => { const [px, pz] = at(a, b); bld(px, pz, R * 2, R * 2, h, { ...STEEL, ...o }, r, { y0, shape: 'cyl', roof: false, skin: o.skin ?? SKINS.bands, ry: NOK }); };
        const halo = (a, b, y, R, rgb, t = 30) => { const [px, pz] = at(a, b); put(GLOWS.ring, px, y, pz, R * 2, t, R * 2, 0, 0, rgb); };
        const lift = (a, b, y, s, len, rgb) => { const [px, pz] = at(a, b), m = skyBeam(rgb, Math.round(len), s, 2.2); m.position.set(px, y, pz); m.frustumCulled = false; H.decor.add(m); };

        // All the curved metal goes into one merged mesh: domes, spheres, barrels, rings and pipes.

        const GEO = [], UP = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion();
        const LIT = [], keep = (g, p, dir, into = GEO) => { if (dir) g.applyQuaternion(Q.setFromUnitVectors(UP, dir.clone().normalize())); g.translate(p.x, p.y, p.z); into.push(g); };
        const dome = (p, R, dir) => keep(new THREE.SphereGeometry(R, 32, 10, 0, Math.PI * 2, 0, Math.PI / 2), p, dir);
        const ball = (p, R) => keep(new THREE.SphereGeometry(R, 28, 16), p);
        const rib = (p, R, t, dir) => keep(new THREE.TorusGeometry(R, t, 6, 40).rotateX(Math.PI / 2), p, dir);
        const can = (p, R, h, dir, n = 32) => keep(new THREE.CylinderGeometry(R, R, h, n), p, dir);
        const pipe = (pts, R, ribs = 0) => {
          const c = new THREE.CatmullRomCurve3(pts);
          keep(new THREE.TubeGeometry(c, 40, R, 14), new THREE.Vector3());
          for (let k = 1; k <= ribs; k++) { const u = k / (ribs + 1); rib(c.getPointAt(u), R * 1.14, R * .1, c.getTangentAt(u)); }
        };

        // Keep-outs [a, b, r, h] on the plaza: a circle and a height. Everything standing on it registers one, and the
        // kraken arms route round or over them.

        const KEEP = [];

        // Podium and the stack of drums. Green rings mark the seams.

        const Y1 = 36, Y2 = 92, Y3 = 166, Y4 = 206, RB = R0 * .7, RM = R0 * .52;
        can(P(0, 0, 2.5), R0, 5, null, 64);
        rib(P(0, 0, 5), R0, .8);
        drum(0, 0, 5, Y1 - 5, RB, { lit: .6 });
        rib(P(0, 0, Y1 - .4), RB + .5, 1.4);
        halo(0, 0, 5.4, RB + .6, dim(ACID, .8));
        drum(0, 0, Y1, Y2 - Y1, RM, { lit: .45 });
        rib(P(0, 0, Y2 - .5), RM + .5, 1.2);
        rib(P(0, 0, (Y1 + Y2) / 2), RM + .3, .6);
        halo(0, 0, Y1 + .4, RM + .6, dim(ACID, .7));
        F.lit(RB + .1, 0, 11, .2, 8, RB * .45, [1, 1.1, 1]);
        for (const s of [-1, 1]) F.lit(RB + .25, s * RB * .3, 20, .3, 26, .6, dim(QRED, .7));

        // The drum plaque: a red panel with the name, flickering.

        const PL = R0 * .32;
        F.box(RM - .2, 0, 62, 2.4, PL, PL, DARK);
        { const [px, pz] = at(RM + 1.05, 0); flickerGlow(px, 62, pz, ...(fr.x ? [.1, PL * .85, PL * .85] : [PL * .85, PL * .85, .1]), dim(QRED, .7), r); textSign('QUIMERA', px + fr.x * .1, 62, pz + fr.z * .1, PL * .75, PL * .17, yaw, [2, 1.4, .9]); }

        // Ribbed barrels either side of the middle drum, capped with domes, and pipes from them into the drum.

        const BR = R0 * .22, BL = Math.min(R0 * .75, SP / 2 - RM - BR - 3), BY = 72;
        for (const s of [-1, 1]) {
          const c = RM + BL / 2 - 1, dir = dirAB(0, s);
          can(P(-R0 * .05, s * c, BY), BR, BL, dir);
          for (const u of [-.38, -.13, .13, .38]) rib(P(-R0 * .05, s * (c + u * BL), BY), BR + .4, .6, dir);
          dome(P(-R0 * .05, s * (c + BL / 2), BY), BR, dir);
          halo(-R0 * .05, s * (c + BL / 2 + BR * .45), BY, BR * .78, dim(ACID, .55), 24);
          for (const o of [-1, 1]) pipe([P(o * BR * .5, s * (c + BL * .25), BY - BR * .8), P(o * BR * .6, s * (c + BL * .15), BY - BR - 8), P(o * BR * .4, s * (RB + 2), Y1 + 2), P(o * BR * .3, s * (RM + 1), Y1 + .5)], 2.2, 2);
        }

        // Upper tower: an octagonal shaft with domed turrets on its shoulders and pipes climbing its flanks.

        const UA = R0 * .5, UB = R0 * .62;
        { const [px, pz] = at(0, 0), [ww, wd] = fr.x ? [UA, UB] : [UB, UA]; bld(px, pz, ww, wd, Y3 - Y2, { ...STEEL, lit: .3 }, r, { y0: Y2, shape: 'oct', roof: false, skin: SKINS.fins, ry: NOK }); }
        // Four turrets stand on the drum roof at the diagonals, inside its rim and clear of the climbing pipes.

        const TR = R0 * .09, TC = RM - TR - 1.2;
        for (const t of [.62, -.62, Math.PI - .62, .62 - Math.PI]) {
          const a = Math.cos(t) * TC, b = Math.sin(t) * TC;
          drum(a, b, Y2, 14, TR, { lit: .5 });
          dome(P(a, b, Y2 + 14), TR);
          halo(a, b, Y2 + 14.2, TR, dim(LAMP, .45), 20);
        }
        for (const s of [-1, 1]) for (const o of [-1, 1]) pipe([P(o * UA * .25, s * (UB / 2 + 2.5), Y2), P(o * UA * .25, s * (UB / 2 + 3), Y2 + 40), P(o * UA * .25, s * (UB / 2 + 2), Y3 - 14), P(o * UA * .2, s * (UB / 2 - 1.5), Y3 - 6)], 2, 4);
        halo(0, 0, (Y2 + Y3) / 2, R0 * .33, dim(ACID, .6), 20);
        F.box(UA / 2 - .5, 0, (Y2 + Y3) / 2, 2.4, Y3 - Y2, UB * .18, DARK);
        for (const o of [-1, 1]) F.lit(UA / 2 + .75, o * UB * .09, (Y2 + Y3) / 2, .12, Y3 - Y2, .35, dim(ACID, .7));
        rib(P(0, 0, Y3), R0 * .36, 1.4);

        // The lantern: a tall windowed drum, a crown ring, a cupola and a light that throws a beam into the clouds.

        const RL = R0 * .3;
        drum(0, 0, Y3, Y4 - Y3, RL, { lit: .75, win: [1, .95, .8] });
        halo(0, 0, Y3 + .9, RL + .6, dim(ACID, .8));
        can(P(0, 0, Y4 + 3), RL * 1.12, 6, null, 40);
        rib(P(0, 0, Y4 + 6), RL * 1.12, .9);
        can(P(0, 0, Y4 + 10), RL * .45, 8, null, 20);
        dome(P(0, 0, Y4 + 14), RL * .45);
        { const [px, pz] = at(0, 0); put(GLOWS.sphere, px, Y4 + 12, pz, 5, 5, 5, 0, 0, LAMP); beacon(px, Y4 + 20, pz, r); }
        { const [px, pz] = at(0, 0), m = skyBeam([.75, 1, .8], 900, 50, 1.6); m.position.set(px, Y4 + 13, pz); m.rotation.set(.12, 0, .08); m.frustumCulled = false; H.decor.add(m); }
        F.box(RL + .2, 0, Y3 + 22, 1.6, 7, RL * 1.4, DARK);
        { const [px, pz] = at(RL + 1.1, 0); textSign('QUIMERA', px, Y3 + 22, pz, RL * 1.3, RL * 1.3 / 4.5, yaw, QRED); }

        // Green vents rise round the base drum.

        for (let k = 0; k < 6; k++) {
          const t = (k + .25) / 6 * Math.PI * 2, a = Math.cos(t) * (RB + 3.5), b = Math.sin(t) * (RB + 3.5);
          lift(a, b, 5, 7, 90 + 50 * r(), [.35, 1.2, .5]);
          const [px, pz] = at(a, b);
          put(GLOWS.sphere, px, 5.2, pz, 5, 1.2, 5, 0, 0, ACID);
          KEEP.push([a, b, 3, 6]);
        }

        // The corners: silos at the back and a reactor dome at the front. The tank farm comes after the arms.

        const CA = DP / 2 - R0 * .2, CB = SP / 2 - R0 * .2;
        for (const s of [-1, 1]) {
          const a = -CA, b = s * CB, Rs = R0 * .17;
          for (const [o, h, lit] of [[0, s > 0 ? 82 : 70, s > 0 ? .55 : .04], [R0 * .32, 50, .4]]) {
            const bb = b - s * o, aa = a + o * .4;
            drum(aa, bb, 0, h, Rs, { lit });
            KEEP.push([aa, bb, Rs, h + Rs]);
            dome(P(aa, bb, h), Rs);
            for (const y of [h * .33, h * .66]) rib(P(aa, bb, y), Rs + .3, .5);
            halo(aa, bb, h + .2, Rs + .2, lit > .1 ? dim(ACID, .6) : [.05, .08, .05], 20);
          }
        }
        { const a = CA - R0 * .05, b = CB - R0 * .05, R = R0 * .3;
          can(P(a, b, 7), R, 14, null, 48);
          KEEP.push([a, b, R, 14 + R]);
          dome(P(a, b, 14), R);
          for (const k of [0, 1, 2]) rib(P(a, b, 14), R + .2, .45, new THREE.Vector3(Math.cos(k * 1.05), 0, Math.sin(k * 1.05)).cross(UP));
          rib(P(a, b, 14), R + .3, .6);
          halo(a, b, 14.3, R + .4, dim(ACID, .7), 24);
          lift(a, b, 14 + R * .9, 4, 60, [.4, 1.3, .55]);
        }
        // Floodlights glare from the foot of the base drum: two over the gate, one on each back flank.

        for (const [t, s] of [[.16, 1], [-.16, 1], [2.3, .8], [-2.3, .8]]) {
          const q = RB + 2.2, a = Math.cos(t) * q, b = Math.sin(t) * q, dir = dirAB(Math.cos(t), Math.sin(t)), Rf = R0 * .08 * s;
          can(P(a, b, Rf + 1.5), Rf, 3, dir, 24);
          rib(P(a + Math.cos(t) * 1.5, b + Math.sin(t) * 1.5, Rf + 1.5), Rf, .4, dir);
          const [px, pz] = at(a + Math.cos(t) * 1.6, b + Math.sin(t) * 1.6);
          put(GLOWS.sphere, px, Rf + 1.5, pz, Rf * 1.8, Rf * 1.8, .5, Math.atan2(dir.x, dir.z), 0, [1.6, 1.9, 1.6]);
          KEEP.push([a, b, Rf + 1, 2 * Rf + 3]);
        }

        // Kraken arms: jointed pipes leave the drums at odd angles, arch up, twist and come down across the plaza into
        // sockets in the ground. Each is planned in plaza space (a, y, b) and checked against the drums, the barrels,
        // the gate and everything in KEEP. A plan that hits something tries again shorter or at another angle.

        KEEP.push([R0 + 8, 0, R0 * .35 + 3, 22]);
        const BAR = { a: BR + 2, b0: RM, b1: RM + BL + BR + 2, y0: Y1 - 2, y1: BY + BR + 2 };
        const edge = t => Math.min(DP / 2 - 6, SP / 2 - 6) / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t)));
        const clear = (pts, R) => pts.every(({ x: a, y, z: b }, i) => {
          const q = Math.hypot(a, b);
          if (i > 10 && y < Y1 + R && q < RB + R + 1) return false;
          if (i > 10 && y < Y2 + R && q < RM + R + 1) return false;
          if (Math.abs(a) < BAR.a + R && Math.abs(b) > BAR.b0 && Math.abs(b) < BAR.b1 && y > BAR.y0 - R && y < BAR.y1) return false;
          return KEEP.every(([ka, kb, kr, kh]) => y > kh + R + 1 || Math.hypot(a - ka, b - kb) > kr + R + 1.5);
        });
        const arm = (th, y0, q0, R, hi) => {
          for (let tries = 0; tries < 14; tries++) {
            const t1 = th + (r() - .5) * .9, t2 = t1 + (r() - .5) * 1.1;
            let t3 = t2 + (r() - .5) * .8;
            if (Math.abs(t3) < .5) t3 = Math.sign(t3 || 1) * .5;
            const up = hi ? 8 + r() * 14 : 3 + r() * 5;
            for (let qe = Math.min(edge(t3) - R * 1.8, R0 * 1.25); qe > q0 + 12; qe -= 4) {
              const pol = (t, q, y) => new THREE.Vector3(Math.cos(t) * q, y, Math.sin(t) * q);
              const q2 = Math.max(q0 + (qe - q0) * .35, RB + R + 4), q3 = Math.max(q0 + (qe - q0) * .68, q2 + 3);
              const plan = [pol(th, q0 - 2, y0), pol(th, q0 + R * 1.6, y0 + up * .5), pol(t1, q2, y0 + up),
                pol(t2, q3, Math.max(R + 3, y0 * .35 + 5 * r())), pol(t3, qe - R * 1.5, R + .4), pol(t3, qe, R + .4)];
              const pts = new THREE.CatmullRomCurve3(plan).getPoints(48);
              if (!clear(pts, R)) continue;
              const world = plan.map(v => P(v.x, v.z, v.y)), c = new THREE.CatmullRomCurve3(world);
              keep(new THREE.TubeGeometry(c, 64, R, 14), new THREE.Vector3());
              const n = Math.max(3, Math.round(c.getLength() / 12));
              for (let k = 1; k < n; k++) {
                const u = k / n, p = c.getPointAt(u), d = c.getTangentAt(u);
                rib(p, R * 1.16, R * .13, d);
                if (k % 2) keep(new THREE.TorusGeometry(R * 1.05, R * .07, 6, 32).rotateX(Math.PI / 2), p.clone().addScaledVector(d, R * .35), d, LIT);
              }
              { const u = .3 + .3 * r(); can(c.getPointAt(u), R * 1.3, R * 1.6, c.getTangentAt(u), 16); }
              const ea = Math.cos(t3) * qe, eb = Math.sin(t3) * qe;
              can(P(ea, eb, (R + .4) * .65), R * 1.6, (R + .4) * 1.3, null, 24);
              dome(P(ea, eb, (R + .4) * 1.3), R * 1.6);
              halo(ea, eb, .6, R * 1.75, dim(ACID, .55), 24);
              for (const p of pts.filter((_, i) => i > 10)) KEEP.push([p.x, p.z, R * .9, p.y + R]);
              KEEP.push([ea, eb, R * 1.6, 3 * R]);
              return true;
            }
            th += (r() - .5) * .3;
          }
          return false;
        };
        for (let k = 0; k < 11; k++) {
          const th = (k + .5) / 11 * Math.PI * 2 - Math.PI + (r() - .5) * .25;
          if (Math.abs(th) < .35) continue;
          const side = Math.abs(Math.sin(th)) > .8;
          arm(th, side ? 14 + r() * 4 : 14 + r() * 14, RB, R0 * (.07 + .05 * r()), !side);
        }
        for (const th of [.75, -.75, 2.45, -2.45]) arm(th + (r() - .5) * .2, Y1 + 12 + r() * 18, RM, R0 * .085, true);

        // The tank farm in the front corner takes whatever ground the arms left.

        { const a0 = CA - R0 * .05, b0 = -(CB - R0 * .05);
          for (const [da, db, R, h] of [[0, 0, 7, 18], [-14, 4, 6, 15], [3, 15, 5, 12], [-12, 17, 4.5, 10], [-26, 6, 5, 13]]) {
            const a = a0 + da, b = b0 + db;
            if (Math.hypot(a, b) - R < R0 + 2 || KEEP.some(([ka, kb, kr]) => Math.hypot(a - ka, b - kb) < kr + R + 1)) continue;
            can(P(a, b, h / 2), R, h);
            KEEP.push([a, b, R, h + R]);
            dome(P(a, b, h), R);
            rib(P(a, b, h * .5), R + .15, .3);
            halo(a, b, h * .75, R + .1, dim(ACID, .35), 16);
          }
          for (const [da, db] of [[10, -2], [-4, -10]]) {
            const a = a0 + da, b = b0 + db, R = 5.5;
            if (Math.hypot(a, b) - R < R0 + 2 || KEEP.some(([ka, kb, kr]) => Math.hypot(a - ka, b - kb) < kr + R + 1)) continue;
            ball(P(a, b, R + 3.5), R);
            KEEP.push([a, b, R, 2 * R + 3.5]);
            for (const [ox, oz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const [px, pz] = at(a + ox * R * .55, b + oz * R * .55); prop('cyl', px, 2.5, pz, .7, 5, .7, [.15, .15, .13]); }
            rib(P(a, b, R + 3.5), R + .1, .3);
          }
        }

        // Steam stacks round the edge of the plaza: domed vents breathing green steam, as on a reactor floor.

        for (const t of [1.2, -1.2, 1.95, -1.95, 2.75, -2.75]) {
          const q = Math.min(DP / 2 - 9, SP / 2 - 9) / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t))), a = Math.cos(t) * q, b = Math.sin(t) * q, R = R0 * .1;
          if (KEEP.some(([ka, kb, kr]) => Math.hypot(a - ka, b - kb) < kr + R + 2)) continue;
          can(P(a, b, 4), R, 8, null, 24);
          dome(P(a, b, 8), R * .92);
          for (const y of [2.5, 5.5]) rib(P(a, b, y), R + .2, .35);
          halo(a, b, 8.6, R * .5, ACID, 20);
          lift(a, b, 9, 4, 50, [.35, 1.2, .5]);
          const [px, pz] = at(a, b);
          puff(px, 14, pz, 5, [.08, .24, .12]);
          puff(px, 22, pz, 7, [.07, .2, .1]);
          KEEP.push([a, b, R, 12]);
        }


        // The forecourt: two gate pylons whose searchlights sweep the sky over the street, and a lit pool on the plaza.

        for (const s of [-1, 1]) {
          const [px, pz] = at(R0 + 6, s * R0 * .35), out = Math.atan2(fr.x - tx * s * .5, fr.z - tz * s * .5), ph = s * 1.9;
          prop('box', px, 9, pz, 3, 18, 3, DARK);
          glow(px, 18.3, pz, 3.2, .5, 3.2, QRED);
          put(GLOWS.sphere, px, 19, pz, 2.4, 2.4, 2.4, 0, 0, [2.4, 2.2, 1.7]);
          const pivot = new THREE.Group(), m = skyBeam(GATE, 700, 45);
          pivot.position.set(px, 19, pz);
          m.rotation.x = .5; m.frustumCulled = false;
          m.onBeforeRender = () => { pivot.rotation.y = out + Math.sin(H.U.uTime.value * .13 + ph) * .7; };
          pivot.add(m); H.decor.add(pivot);
        }
        { const [px, pz] = at(R0 + 8, 0); pool(px, pz, 16, [.08, .2, .1]); }

        // The steel takes a green underglow from the vents, strongest near the ground and on faces that look down.

        const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(.17, .16, .13), roughness: .4, metalness: .7 });
        mat.onBeforeCompile = sh => {
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUpY; varying float vDown;')
            .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvUpY = (modelMatrix * vec4(transformed, 1.)).y; vDown = -normalize(mat3(modelMatrix) * objectNormal).y;');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUpY; varying float vDown;')
            .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(.03, .12, .055) * (exp(-max(vUpY, 0.) / 55.) * (.45 + .55 * clamp(vDown, 0., 1.)) + .05);');
        };
        H.decor.add(new THREE.Mesh(mergeGeometries(GEO), mat));
        if (LIT.length) H.decor.add(new THREE.Mesh(mergeGeometries(LIT), new THREE.MeshBasicMaterial({ color: new THREE.Color(...dim(ACID, .75)) })));

        // Green fog: slow haze shells round the base that thin with height, and smoke drifting off the vents.

        const fog = new THREE.ShaderMaterial({
          uniforms: { uTime: H.U.uTime, uFogNear: H.U.uFogNear, uFogFar: H.U.uFogFar },
          vertexShader: `
            varying vec3 vW, vN; varying float vT;
            void main() {
              vec4 w = modelMatrix * vec4(position, 1.);
              vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vT = uv.y;
              gl_Position = projectionMatrix * viewMatrix * w;
            }`,
          fragmentShader: `
            uniform float uTime, uFogNear, uFogFar;
            varying vec3 vW, vN; varying float vT;
            float h(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
            float n3(vec3 p) {
              vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
              return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
                         mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z);
            }
            void main() {
              vec3 v = normalize(cameraPosition - vW);
              float edge = pow(clamp(abs(dot(normalize(vN), v)), 0., 1.), 1.5);
              vec3 q = vW * .03 + vec3(uTime * .04, -uTime * .07, uTime * .03);
              float haze = n3(q) * n3(q * 2.3 + 4.7) * 2.2;
              float fall = pow(clamp(1. - vT, 0., 1.), 2.2);
              float fog = 1. - smoothstep(uFogNear, uFogFar * 1.4, distance(cameraPosition, vW));
              gl_FragColor = vec4(vec3(.25, 1., .45) * edge * fall * haze * fog * .06, 1.);
            }`,
          transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        });
        // The fog stays inside the square: its widest shell keeps 15 m off the edge, so none of it washes a neighbour.

        for (const [R, Hh] of [[R0 * 1.1, 40], [R0 * .9, 70], [R0 * 1.05, 20]]) {
          const [px, pz] = at(0, 0), m = new THREE.Mesh(new THREE.CylinderGeometry(R * .8, R, Hh, 48, 1, true).translate(0, Hh / 2, 0), fog);
          m.position.set(px, 0, pz); H.decor.add(m);
        }
        for (let k = 0; k < 22; k++) {
          const t = r() * 6.3, rr = R0 * (.7 + .35 * r()), [px, pz] = at(Math.cos(t) * rr, Math.sin(t) * rr);
          puff(px, 6 + r() * 40, pz, 5 + r() * 7, [.07, .2 + .08 * r(), .1]);
        }
        return { face: [fr.x, fr.z] };
      },
    },

    // More sights live in gye-nuevo.js, gye-water.js and gye-antiguo.js. They share this file's tools.

    ...nuevoSights(G), ...waterSights(G), ...antiguoSights(G),
  };
}
