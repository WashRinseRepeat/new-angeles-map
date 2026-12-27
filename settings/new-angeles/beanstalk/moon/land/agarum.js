// Promontorium Agarum. A black block without a window, split by one slot of white light, stands among blind halls and
// radomes. A nine-sided rampart with sensor posts, light wires and gun turrets rings the tract, and drones sweep the
// ground inside it with searchlights. Nothing carries a name. All shapes are INVENTED.

import { SITES } from '../layout.js';
import { figure, hopper } from './arena.js';
import { flood } from './monswolff.js';
import { haze, strollers } from './tycho.js';
import { ico } from '../solid.js';

export const site = { ...SITES.agarum, accent: 0xdfe8f2 };

const BLACK = 0x26282d, DARK = 0x3b3e44, GRAY = 0x6a6d73, COLD = 0xe4efff, RED = 0xff2d22, ICE = [.72, .86, 1.05], ALARM = [1, .22, .16];

export default async function build(K) {
  const { THREE, V, HUE, P, at, lerp, TAU, face, rnd } = K, [X, Z] = K.center, near = K.near(2000), fog = haze(K);
  const cold = (glow = 2) => ({ color: COLD, glow }), iron = { color: DARK, kind: 2, gloss: .4 };
  K.place({
    name: 'Promontorium Agarum', kicker: 'No name on the gate', district: site.district, at: P(X, 90, Z), look: P(X - 90, 34, Z + 40), view: { get dist() { return innerWidth < innerHeight ? 900 : 640; }, az: -62, pol: 71 },
    text: [
      'One of the megacorps runs a secret facility at Promontorium Agarum, a low headland far from the city. The land registry in Heinlein lists only a law firm as the owner. The main building is a black block 150 meters high with no windows. A narrow slot splits it from top to bottom, and cold white light comes out through the gap. Long blind halls, radomes and a tank farm stand around it.',
      'A rampart encloses the tract, and the lit sign at its gate is blank. Gun turrets at the corners turn to follow anyone who comes within about four kilometers, and drones with searchlights fly fixed rounds inside the wall. Staff come in on a private tube-lev line that is missing from the public timetable. A black hopper is usually parked on the pads, near something large under a tarpaulin.',
    ],
  });

  // A block with walls that lean in. inset is how far each top edge stands back: left, right, back, front.

  const slab = (S, x, y, z, w, h, d, yaw, inset, o) => {
    const [l, r, b, f] = Array.isArray(inset) ? inset : [inset, inset, inset, inset], g = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 1) { p.setX(i, p.getX(i) + (p.getX(i) < 0 ? l : -r)); p.setZ(i, p.getZ(i) + (p.getZ(i) < 0 ? b : -f)); }
    const n = g.toNonIndexed(); n.deleteAttribute('normal');
    return S.add(n.rotateY(-yaw), { ...o, at: [x, y, z] });
  };
  const local = (x, z, yaw) => { const f = [-Math.sin(yaw), Math.cos(yaw)], s = [Math.cos(yaw), Math.sin(yaw)]; return (a, b) => [X + x + s[0] * a + f[0] * b, Z + z + s[1] * a + f[1] * b]; };
  const low = (q, w, d) => Math.min(...[[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map(([a, b]) => at(...q(a * w / 2, b * d / 2))));

  const TOWER = {}, ROAD = [];

  // ---------- the block ----------

  // Two halves 150 m high with a gap of 7 m between them. The gap is the only light on it.

  {
    const yaw = face(-.95, .3), q = local(0, 0, yaw), y = low(q, 150, 120) - 2, H = 152;
    slab(K, X, y, Z, 176, 12, 146, yaw, 5, { color: GRAY, kind: 2, gloss: .3 }); flood(K, y, 10, .3);
    for (const s of [-1, 1]) {
      slab(K, ...[q(s * 36.5, 0)].flatMap(p => [p[0], y + 11.8, p[1]]), 66, H, 108, yaw, s < 0 ? [17, 0, 15, 15] : [0, 17, 15, 15], { color: BLACK, kind: 2, gloss: .55 }); flood(K, y + 12, 34, .5);

      // Relief: deep ribs up the long face and ledges that catch the light.

      for (let i = 0; i < 7; i++) { const b = -42 + i * 14, k = b / 54, A = q(s * 71, b), B = q(s * 54, k * 39); K.beam(new V(A[0], y + 10, A[1]), new V(B[0], y + 12 + H - 1, B[1]), 4, 5, { color: DARK, kind: 2, gloss: .4 }); flood(K, y + 12, 30, .7); }
      for (const [h, t] of [[.36, 3], [.68, 2.4]]) { const a = lerp(66, 49, h) + 2.4, b = lerp(108, 78, h) + 4.8, p = q(s * (3.5 + a / 2), 0); K.box(p[0], y + 12 + H * h, p[1], a, t, b, { ...iron, yaw }); }
      const e = q(s * 28, 0); slab(K, e[0], y + 11.6 + H, e[1], 34, 9, 58, yaw, 3, iron);
    }
    TOWER.x = X; TOWER.y = y + 12; TOWER.z = Z; TOWER.yaw = yaw; TOWER.H = H;
    const c = q(0, 0); slab(K, c[0], y + 12, c[1], 6.8, H - 8, 84, yaw, [0, 0, 13.6, 13.6], cold(3));

    // Armor plates lie in layers on the two show faces, the lower ones farther out. A thin cold line leaks from under
    // some of them.

    for (const e of [-1, 1]) for (const s of [-1, 1]) for (let j = 0; j < 6; j++) for (const [a0, a1, g] of [[9, 25, 0], [26, 43, 1], [44, 58, 2]]) {
      const h0 = 4 + j * 23 + g * 5 + (s > 0 ? 7 : 0), h1 = h0 + 17 - (j + g) % 3 * 4, cap = h => lerp(66, 49, h / H) - 3, f = (a, h, o) => { const p = q(s * a, e * (lerp(54, 39, h / H) + o)); return new V(p[0], y + 12 + h, p[1]); };
      if (h1 > H - 3 || a0 + 5 > cap(h1)) continue;
      const w1 = Math.min(a1, cap(h1)), o = 1.6 + (5 - j) * .35 + (j + g) % 2 * 1.4, mid = (a0 + w1) / 2;
      K.beam(f(mid, h0, o - 1), f(mid, h1, o - 1), w1 - a0, 2.6, { color: [0x5c6068, 0x70757d, 0x4a4e55, 0x858a92][(j * 2 + g + (s > 0 ? 1 : 0)) % 4], kind: 2, gloss: .5 });
      near.beam(f(a0 + .8, h1 - 1.2, o + .5), f(w1 - .8, h1 - 1.2, o + .5), .5, .5, { color: GRAY });
      if ((j + g + (s > 0 ? 1 : 0)) % 3 === 0) K.beam(f(a0 + 1, h0 - .7, o - .3), f(w1 - 1, h0 - .7, o - .3), .7, .5, cold(1.5));
    }

    // Bridges, fins and lamps cross the slot, so its light comes out broken.

    const v = (a, b, h) => { const p = q(a, b); return new V(p[0], y + 12 + h, p[1]); }, long = (s, b, h, g = 0) => v(s * (lerp(71, 54, h / H) - 1.5 + g), b * lerp(54, 39, h / H), h), ends = (a, e, h, g = 0) => v(a, e * (lerp(54, 39, h / H) + g), h);
    for (const e of [-1, 1]) {
      for (const s of [-1, 1]) for (const [g0, g1, glow] of [[-16, -8, 2.2], [-8, -3, 1.4], [-3, .4, .7]]) { const a = ends(s * 3.35, e, 0, g0), b = ends(s * 3.35, e, 0, g1), c = ends(s * 3.35, e, H - 8, g1), d = ends(s * 3.35, e, H - 8, g0); K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, a, c, d].flatMap(p => p.toArray()), 3)), cold(glow)); }
      for (let i = 0; i < 6; i++) { const h = 14 + i * 23; K.beam(ends(-3.4, e, h, -5), ends(3.4, e, h, -5), 5, i % 2 ? 1.2 : 2.6, iron); if (i % 2 === 0) K.beam(ends(-3.2, e, h + 2.6, -2.6), ends(3.2, e, h + 2.6, -2.6), .3, .5, { color: RED, glow: 2 }); }
      for (const s of [-1, 1]) { for (let i = 0; i < 12; i++) K.beam(ends(s * 5, e, i * 12.4, 1), ends(s * 5, e, i * 12.4 + 11.6, 1), 1.6, 3, { color: GRAY, kind: 2, gloss: .4 }); for (let i = 0; i < 14; i++) for (const a of [18, 34, 49]) if (a < lerp(66, 49, i / 14) - 6 && (i + a) % 5) { const w = a === 34 ? 10 : 6; K.beam(ends(s * a - w / 2, e, 6 + i * 10, .5), ends(s * a + w / 2, e, 6 + i * 10, .5), 1.2, i % 4 === 2 ? 5 : .7, iron); if ((i * 3 + a) % 7 === 0) near.beam(ends(s * a - 1, e, 11 + i * 10, .6), ends(s * a + 1, e, 11 + i * 10, .6), .3, .4, cold(2.4)); } }
    }

    // Each bay of the long faces has its own plant: louvered intakes, pipes in pairs, galleries with a caged lamp.

    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
      const b = (-35 + i * 14) / 54, w = 4.3 / 54;
      for (let j = 0; j < 9; j++) {
        const h = 8 + j * 15.5, use = (i * 5 + j * 3 + (s > 0 ? 2 : 0)) % 7;
        K.beam(long(s, b - w, h - 3, .5), long(s, b + w, h - 3, .5), .8, .6, iron);
        await K.rest();
        if (use < 3) { for (let k = 0; k < 6; k++) K.beam(long(s, b - w * .85, h + k * 1.7, 1), long(s, b + w * .85, h + k * 1.7, 1), 1.8, .35, { color: GRAY, kind: 2, gloss: .4 }); for (const e of [-1, 1]) K.beam(long(s, b + e * w * .9, h - 1, .9), long(s, b + e * w * .9, h + 10, .9), 1.6, .6, iron); }
        else if (use < 5) for (const e of [-.4, .4]) K.bar(long(s, b + e * w, h - 3, 1), long(s, b + e * w, h + 12.5, 1), .7, { color: GRAY, gloss: .5, seg: 7 });
        else { K.beam(long(s, b - w, h, 1.6), long(s, b + w, h, 1.6), 3.4, .4, iron); near.bar(long(s, b - w, h + 1.5, 3), long(s, b + w, h + 1.5, 3), .1, { color: GRAY, seg: 4, px: .7 }); near.beam(long(s, b - .01, h + 4, .8), long(s, b + .01, h + 4, .8), .6, .9, cold(3)); near.beam(long(s, b - w * .3, h + .2, .5), long(s, b + w * .3, h + .2, .5), .4, 3.4, { color: BLACK }); }
      }
    }

    // The roof: cooling fins, masts, a crane that never lowers its hook by day.

    const T = H + 9;
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) K.beam(v(s * 20, -24 + i * 4, T), v(s * 38, -24 + i * 4, T), .8, 8, { color: GRAY, kind: 2, gloss: .4 });
    for (const [a, b, h] of [[-30, 20, 46], [-22, 25, 30], [33, 22, 38], [27, 14, 20], [36, 9, 14]]) { K.lattice(v(a, b, T - 1), v(a, b, T + h), { w: 2.2, r: .16, color: GRAY }); const p = v(a, b, T + h + 1); K.beacon(p, HUE.ruby, { size: 1.5, mode: 'blink', rate: .4, phase: a / 60 }); K.bar(v(a - 4, b, T + h * .7), v(a + 4, b, T + h * .7), .3, iron); K.bar(v(a, b - 3, T + h * .85), v(a, b + 3, T + h * .85), .3, iron); }
    K.beam(v(24, 0, T), v(24, 0, T + 22), 3, 3, iron); K.lattice(v(14, 0, T + 22), v(74, 0, T + 24), { w: 2.6, r: .2, color: HUE.hazard }); K.bar(v(70, 0, T + 23), v(70, 0, T - 28), .15, { color: GRAY, px: .9 }); { const p = v(70, 0, T - 32); K.box(p.x, p.y, p.z, 5, 4, 5, { color: HUE.hazard, kind: 7, yaw }); }
    for (const [a, b, r] of [[-26, -30, 5], [30, -30, 4]]) { const p = v(a, b, T - 1); K.drum(p.x, p.y, p.z, r, r * .9, 6, { seg: 14, ...iron }); K.drum(p.x, p.y + 6, p.z, r * .8, r * .8, .3, { seg: 14, ...cold(1.2) }); }
    for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const a = q(s * 97, -63 + i * 18), b = q(s * 84, -60 + i * 17); K.beam(new V(a[0], at(...a) - 1, a[1]), new V(b[0], y + 13, b[1]), 3, 5, { color: GRAY, kind: 2 }); flood(K, y, 9, .4); }

    for (const s of [-1, 1]) { const p = q(0, s * 92), f = q(0, s * 74); K.pool(...p, 130, 1.5, ICE); K.box(f[0], y + 10, f[1], 30, 2.6, 18, { ...iron, yaw }); for (const e of [-1, 1]) { const b = q(e * 15.6, s * 76); K.box(b[0], y - 1, b[1], 1.4, 15, 24, { color: HUE.hazard, kind: 7, yaw }); } }
  }

  // ---------- the halls ----------

  // Long blind sheds with leaning ribs and vent stacks. One door stands open by the height of a man, and white light
  // comes out under it.

  const hall = (x, z, w, d, h, yaw, { open = 0, stacks = 3 } = {}) => {
    const q = local(x, z, yaw), y = low(q, w, d) - 2, n = Math.round(d / 17), put = (a, b, e, W, T, D, o) => { const p = q(a, b); K.box(p[0], y + e, p[1], W, T, D, { yaw, ...o }); };
    slab(K, X + x, y, Z + z, w, h, d, yaw, [w * .14, w * .14, 5, 5], { color: DARK, kind: 2, gloss: .35 }); flood(K, y, 11, .85);
    for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { const b = lerp(-d / 2 + 6, d / 2 - 6, i / n), A = q(s * (w / 2 + 3), b), B = q(s * (w * .36 - .4), b); K.beam(new V(A[0], y - 1, A[1]), new V(B[0], y + h + 1.4, B[1]), 2.2, 3, { color: GRAY, kind: 2, gloss: .3 }); flood(K, y, 12, .7); }
    put(0, 0, h - .3, w * .56, 2.6, d - 26, iron); put(0, 0, h + 2.4, w * .2, 4, d - 44, { color: GRAY, kind: 2 });
    for (let i = 0; i < stacks; i++) { const p = q(w * .2 * (i % 2 ? 1 : -1), lerp(-d * .34, d * .34, i / Math.max(1, stacks - 1))); K.drum(p[0], y + h, p[1], 3.4, 2.6, 17, { seg: 10, ...iron }); K.drum(p[0], y + h + 17.1, p[1], 3.6, 3.6, 1.2, { seg: 10, color: GRAY }); }

    // Between the ribs sit pale panels: louvered vents, blind plates and pipe risers, and a hooded side door in one bay.

    for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
      const b = lerp(-d / 2 + 6, d / 2 - 6, (i + .5) / n), W2 = (d - 12) / n - 4.4, use = (i * 3 + (s > 0 ? 1 : 0) + Math.round(w)) % 5, f = (e, g, o = 0) => { const p = q(s * (w * lerp(.5, .36, g) + o), b + e); return new V(p[0], y + 2 + h * g, p[1]); };
      if (use < 2) { K.beam(f(0, .34, .3), f(0, .84, .3), 1, W2, { color: 0x24262b, kind: 2 }); for (let k = 0; k < 6; k++) K.beam(f(-W2 / 2, .38 + k * .08, .9), f(W2 / 2, .38 + k * .08, .9), 1.5, .5, { color: 0xa0a4ab, gloss: .4 }); }
      else if (use < 4) { K.beam(f(0, .2, .2), f(0, .56, .2), 1.3, W2, { color: 0x7b8089, kind: 2, gloss: .4 }); K.beam(f(0, .6, .2), f(0, .88, .2), 1.3, W2 * .8, { color: 0x969ba3, kind: 2, gloss: .4 }); K.beam(f(-W2 * .3, .58, .6), f(W2 * .3, .58, .6), .4, .5, cold(.9)); }
      else { for (const e of [-.3, 0, .3]) K.bar(f(e * W2, .05, 1), f(e * W2, .92, 1), .7, { color: 0x7b7f86, gloss: .5, seg: 7 }); K.beam(f(-W2 / 2, .7, 1.6), f(W2 / 2, .7, 1.6), .5, 1, iron); }
      if (i === Math.floor(n / 3)) { const p = f(0, .02, 2.2), o = f(0, .3, 4); K.box(p.x, y + 2, p.z, 1.4, 7, 5, { color: 0x15171a, yaw }); K.box(o.x, y + 10, o.z, 5, .6, 8, { color: GRAY, yaw }); K.box(o.x, y + 9.5, o.z, 3, .5, 5, { ...cold(2.4), yaw }); K.pool(o.x, o.z, 26, .7, ICE); }
    }

    // Roof plant: fan boxes, tanks and a pipe run beside the ridge, and red lamps at the corners.

    for (let i = 0; i < Math.round(d / 30); i++) { const b = -d / 2 + 26 + i * 30, a = w * .25 * (i % 2 ? -1 : 1), p = q(a, b); if (i % 3 === 2) K.bar(v3(q, a, b - 6, 0).setY(y + h + 3.4), v3(q, a, b + 6, 0).setY(y + h + 3.4), 2.6, { color: 0x7e8188, gloss: .4, seg: 12, open: false }); else { K.box(p[0], y + h - 1, p[1], 9, 5, 12, { yaw, color: 0x5c6067, kind: 2 }); K.drum(p[0], y + h + 4, p[1], 3.6, 3.6, .9, { seg: 14, color: BLACK }); near.drum(p[0], y + h + 4.9, p[1], 3.2, 3.2, .1, { seg: 14, ...cold(.5) }); } }
    for (const e of [-1, 1]) K.bar(v3(q, e * w * .13, -d / 2 + 16, 0).setY(y + h + 2.6), v3(q, e * w * .13, d / 2 - 16, 0).setY(y + h + 2.6), .8, { color: 0x7b7f86, gloss: .5, seg: 6 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) { const p = q(a * w * .34, b * (d / 2 - 6)); K.beacon(new V(p[0], y + h + 2, p[1]), HUE.ruby, { size: .9, mode: 'pulse', rate: .25, phase: b * .25 }); }

    // The end door in a striped frame.

    const D = w * .56, T = h * .64;
    put(0, d / 2 + .2, 0, D + 7, T + 5, 4, { color: GRAY, kind: 2 }); put(0, d / 2 + 2.4, 1, D + 3, T + 1.8, .5, { color: HUE.hazard, kind: 7 }); put(0, d / 2 + 2.8, 1 + open, D, T - open, .6, { color: BLACK, kind: 2, gloss: .5 });
    if (open) { put(0, d / 2 + 2.9, 1.2, D, open, .3, cold(3)); const p = q(0, d / 2 + 44); K.pool(...p, 100, 1.9, ICE); }
    else put(0, d / 2 + 3.2, T + 3.4, 2.4, .7, .5, { color: RED, glow: 2.6 });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) K.pool(...q(s * (w / 2 + 12), lerp(-d * .36, d * .36, i / 2)), 54, .75, ICE);
    return q;
  };
  const clamp01 = k => Math.min(1, Math.max(0, k)), v3 = (q, a, b, h) => { const p = q(a, b); return new V(p[0], at(...p) + h, p[1]); };

  // A crawler on six wheels with a flat bed. lit puts lamps on its nose.

  const crawler = (S, x, y, z, yaw, { load = 1, color = GRAY, lit = 1 } = {}) => {
    const q = (f, s) => [x - Math.sin(yaw) * f + Math.cos(yaw) * s, z + Math.cos(yaw) * f + Math.sin(yaw) * s], put = (f, s, h, w, t, d, o) => S.box(q(f, s)[0], y + h, q(f, s)[1], w, t, d, { yaw, ...o });
    put(0, 0, 1.6, 5, 1.2, 14, iron); put(5, 0, 2.8, 4.8, 3.2, 4, { color, kind: 2 }); put(7.05, 0, 4.2, 4, 1, .2, { color: 0x9fc4ff, glow: .7 }); if (load) put(-2.4, 0, 2.8, 4.6, 4, 8.4, { color: [0x4b4e54, 0x5a4b3a, 0x3a4a44][load % 3], kind: 2 });
    for (const f of [-5, 0, 5]) for (const s of [-1, 1]) S.bar(new V(q(f, s * 2.3)[0], y + 1.4, q(f, s * 2.3)[1]), new V(q(f, s * 3.3)[0], y + 1.4, q(f, s * 3.3)[1]), 1.4, { color: BLACK, seg: 10, open: false });
    if (lit) for (const s of [-1.7, 1.7]) put(7.2, s, 2.9, .8, .6, .3, cold(5)); put(-7.1, 0, 2, 3.6, .3, .2, { color: RED, glow: 2.4 });
  };

  // The loading dock: bays along one side, each with its lamp, some with a crawler backed up to it.

  {
    const q = hall(-240, -170, 72, 250, 38, face(.5, .85)), yaw = face(.5, .85);
    for (let i = 0; i < 8; i++) {
      const b = -98 + i * 28, p = v3(q, 43, b, 0), put = (a, h, w, t, d, o) => { const c = q(a, b); K.box(c[0], p.y + h, c[1], w, t, d, { yaw, ...o }); };
      put(38, -1, 12, 4, 20, { color: GRAY, kind: 2 }); put(38, 14.5, 16, 1.2, 21, iron); put(45.8, 14.2, .4, .5, 19, i % 3 ? cold(2.2) : { color: RED, glow: 2 }); put(35.5, 3, 3, 11, 14, { color: BLACK, kind: 2 }); if (i % 3 === 1) put(37.1, 3, .3, 6, 13, cold(1.3));
      for (const e of [-1, 1]) { const c = q(44.6, b + e * 9.6); K.box(c[0], p.y, c[1], 1.6, 3, 1.6, { color: HUE.hazard, kind: 7, yaw }); }
      if (i % 3 !== 2) { const c = q(54, b); crawler(near, c[0], at(...c), c[1], face(-Math.cos(yaw), -Math.sin(yaw)) + Math.PI, { load: i % 2 * (i + 1), lit: i % 2 }); }
    }
  }

  // The tank farm: spheres on legs and lying tanks, joined to the hall by a pipe rack on portals.

  {
    const yaw = face(.95, .25), q = hall(-20, -320, 64, 300, 30, yaw, { stacks: 5 });
    for (let i = 0; i < 6; i++) { const c = v3(q, 62 + i % 2 * 5, -118 + i * 25, 0), r = i % 3 ? 9 : 11; K.add(new THREE.SphereGeometry(r, 20, 14), { color: 0x7e8188, gloss: .4, at: [c.x, c.y + r + 5, c.z] }); flood(K, c.y + 5, r, .4); K.drum(c.x, c.y + r + 4.7, c.z, r + .25, r + .25, .6, { seg: 24, open: true, ...cold(1.1) }); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; K.bar(new V(c.x + Math.sin(a) * r * .8, c.y - 1, c.z + Math.cos(a) * r * .8), new V(c.x + Math.sin(a) * r * .75, c.y + r + 2, c.z + Math.cos(a) * r * .75), .5, iron); } near.bar(new V(c.x, c.y + 2 * r + 5, c.z), new V(c.x, c.y + 2 * r + 9, c.z), .3, iron); K.beacon(new V(c.x, c.y + 2 * r + 9.4, c.z), HUE.ruby, { size: .7, mode: 'pulse', rate: .3, phase: i / 6 }); }
    for (let i = 0; i < 5; i++) { const a = v3(q, 58, 40 + i * 13, 5), b = v3(q, 86, 40 + i * 13, 5); b.y = a.y; K.bar(a, b, 4.2, { color: 0x6f7278, kind: 2, gloss: .5, seg: 16, open: false }); for (const k of [.2, .8]) { const c = a.clone().lerp(b, k); K.box(c.x, a.y - 7, c.z, 3, 5, 6, { ...iron, yaw }); } }
    for (let i = 0; i < 11; i++) { const b = -125 + i * 24, l = v3(q, 42, b, 0), r = v3(q, 50, b, 0); for (const p of [l, r]) K.beam(p, p.clone().setY(l.y + 12), .8, .8, iron); K.beam(l.clone().setY(l.y + 12), r.clone().setY(l.y + 12), .9, .9, iron); if (i < 10) for (let k = 0; k < 4; k++) K.bar(v3(q, 43 + k * 2, b, 0).setY(l.y + 13), v3(q, 43 + k * 2, b + 24, 0).setY(v3(q, 42, b + 24, 0).y + 13), .55 + k % 2 * .3, { color: [0x8d9097, 0x7a5a2c, 0x5c6066, 0x6a3a34][k], gloss: .4, seg: 7 }); if (i % 2) near.beam(l.clone().setY(l.y + 11.2), r.clone().setY(l.y + 11.2), .4, .3, cold(2.6)); }
  }

  // The reactor shed: two flared vents that breathe pale light, and radiators down its flank.

  {
    const yaw = face(.35, .92), q = hall(250, -210, 84, 230, 46, yaw, { stacks: 4 });
    for (const b of [-52, 44]) {
      const c = v3(q, 78, b, 0), prof = [[24, 0], [18, 14], [14.5, 30], [14, 42], [16.5, 54]].map(p => new THREE.Vector2(...p)), g = new THREE.LatheGeometry(prof, 32).toNonIndexed(); g.deleteAttribute('normal');
      K.add(g, { color: 0x5c5f66, kind: 2, gloss: .3, at: [c.x, c.y - 1, c.z] }); flood(K, c.y, 14, .5); K.drum(c.x, c.y + 44, c.z, 13.4, 13.4, .6, { seg: 24, ...cold(1.4) }); K.drum(c.x, c.y + 52.6, c.z, 16.9, 16.9, .9, { seg: 32, open: true, color: RED, glow: 1.6 });
      for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, w = r => new V(c.x + Math.sin(a) * r, 0, c.z + Math.cos(a) * r); K.beam(w(25).setY(c.y - 1), w(18.4).setY(c.y + 14), 1.4, 2, iron); }
      for (let k = 0; k < 3; k++) fog.grid(24, 6, (u, v) => new V(c.x + Math.cos(u * TAU) * (13 + v * (16 + k * 5)), c.y + 46 + v * (46 + k * 16), c.z + Math.sin(u * TAU) * (13 + v * (16 + k * 5))), 0xa9c8ff, (u, v) => .34 * (1 - v) ** 1.6, { soft: 1, beat: [k / 3, .16, .7] });
      await K.rest();
      K.tube([q(48, b), q(58, b)], 3.4, { color: GRAY, kind: 2, band: 0, nodes: false });
    }
    for (let i = 0; i < 14; i++) { const p = v3(q, -56, -90 + i * 14, 0); K.box(p.x, p.y - 1, p.z, 22, 17, .8, { color: 0x85888f, kind: 2, yaw }); K.box(p.x, p.y + 16, p.z, 23, .8, 1.6, { ...iron, yaw }); if (i % 3 === 0) K.box(p.x, p.y + 17, p.z, 18, .35, .4, { color: 0xff7a4a, glow: 1.2, yaw }); }
  }

  // The bunker: a hall sunk to its shoulders in raked dust, with periscopes and one deep door.

  {
    const yaw = face(.8, .6), q = local(-290, 160, yaw), y = low(q, 80, 200), g = new THREE.SphereGeometry(1, 40, 10, 0, TAU, 0, Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getZ(i), f = Math.max(Math.abs(a), Math.abs(b)) || 1, l = Math.hypot(a, b) || 1; p.setXYZ(i, a * (1 + .22 * (l / f - 1)) * 58, Math.min(.8, p.getY(i)) * 24, b * (1 + .22 * (l / f - 1)) * 116); }
    g.computeVertexNormals(); K.add(g.rotateY(-yaw), { color: HUE.soil, kind: 10, at: [X - 290, y - 4, Z + 160] });
    const put = (S, a, b, h, w, t, d, o) => { const c = q(a, b); S.box(c[0], y + h, c[1], w, t, d, { yaw, ...o }); };
    for (let i = 0; i < 5; i++) { const b = -70 + i * 32; put(K, 0, b, 13, 52, 4.4, 12, { color: DARK, kind: 2 }); put(K, 0, b + 6.2, 14.4, 46, .5, .4, cold(.9)); for (const a of [-14, 9]) { put(K, a, b, 17, 2, 5 + i % 2 * 3, 2, iron); put(K, a, b + 1.1, 20.4 + i % 2 * 3, 1.3, .8, .3, { color: RED, glow: 3 }); } }
    for (const s of [-1, 1]) { const c = q(s * 20, 112); slab(K, c[0], y - 2, c[1], 5, 24, 44, yaw, [0, 0, 0, 18], { color: GRAY, kind: 2 }); flood(K, y, 10, .5); }
    put(K, 0, 96, -2, 38, 21, 8, iron); put(K, 0, 100.4, -1, 30, 17, .8, { color: HUE.hazard, kind: 7 }); put(K, 0, 101, -1, 25, 14.6, .8, { color: BLACK, kind: 2, gloss: .6 }); put(K, 0, 101.6, 15.2, 20, .6, .4, cold(3)); for (let k = -2; k <= 2; k++) put(K, k * 5, 101.6, -1, .5, 14.4, .4, iron); K.pool(...q(0, 124), 70, 1.1, ICE);
  }

  // The assembly hall: its door is up, and a travelling crane stands over what came out of it.

  {
    const yaw = face(.5, .86), q = hall(-60, 270, 80, 180, 36, yaw, { open: 9 });
    for (const b of [112, 150]) { for (const s of [-1, 1]) K.beam(v3(q, s * 30, b, -1), v3(q, s * 26, b, 0).setY(v3(q, 0, 112, 30).y), 2, 2.6, { color: HUE.hazard, kind: 2 }); K.beam(v3(q, -28, b, 0).setY(v3(q, 0, 112, 30).y), v3(q, 28, b, 0).setY(v3(q, 0, 112, 30).y), 2.6, 3.4, { color: HUE.hazard, kind: 2 }); }
    for (const s of [-1, 1]) { K.beam(v3(q, s * 30, 92, .2), v3(q, s * 30, 168, .2), 1, .6, { color: 0x9a9da3, gloss: .8 }); K.beam(v3(q, s * 24, 112, 0).setY(v3(q, 0, 112, 31).y), v3(q, s * 24, 150, 0).setY(v3(q, 0, 112, 31).y), 2, 2, iron); }
    const c = v3(q, 0, 131, 0); K.box(c.x, c.y + 2, c.z, 26, 10, 34, { color: 0x3c4038, gloss: .1, yaw }); K.box(c.x, c.y + .4, c.z, 30, 1.6, 38, { ...iron, yaw }); for (const f of [-10, 0, 10]) { const p = q(0, 131 + f); K.box(p[0], c.y + 1.8, p[1], 26.6, 10.6, .7, { color: 0xc9a23a, yaw }); } for (const e of [-1, 1]) K.bar(v3(q, e * 8, 131, 12), v3(q, e * 8, 131, 29), .2, { color: GRAY, px: .9 });
    for (const [a, b] of [[-20, 104], [-22, 128], [22, 122], [20, 156], [4, 158]]) { const p = v3(q, a, b, 0); figure(near, K, p.x, p.y, p.z, yaw + a, { s: 1.8, color: 0x2b2d33, trim: RED, arms: 1, glow: .3 }); }
  }

  // Between the halls: cable trenches under grates, light masts, crates, parked crawlers and an inner fence.

  const trench = (...p) => { for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 7), f = k => P(X + lerp(a[0], b[0], k / n), .1, Z + lerp(a[1], b[1], k / n)); for (let k = 0; k < n; k++) { near.beam(f(k), f(k + 1), 4.4, .35, { color: k % 2 ? 0x3e4146 : 0x494c52, kind: 2 }); if (k % 4 === 0) near.beam(f(k), f(k + .5), .5, .8, cold(1.2)); } } };
  trench([-100, -60], [-130, 40], [-210, 130]); trench([60, -100], [90, -190], [190, -190]); trench([30, 110], [150, 120], [320, 70]); trench([-120, -200], [-90, -270]); trench([90, 60], [180, 230], [230, 300]);
  for (const [x, z] of [[-140, -20], [-110, 90], [120, -70], [150, 60], [60, 210], [-160, 230], [-330, -60], [-120, -230], [110, -290], [330, -100], [300, 200], [-380, 60], [-200, 330], [70, 330]]) {
    const p = P(X + x, 0, Z + z); K.lattice(p, p.clone().add(new V(0, 34, 0)), { w: 1.8, r: .16, color: GRAY }); K.drum(p.x, p.y - .6, p.z, 3, 2.2, 2, { seg: 8, ...iron }); K.box(p.x, p.y + 34, p.z, 7, .8, 7, iron); for (const e of [-1, 1]) { K.box(p.x + e * 2.6, p.y + 33, p.z, 1.6, 1, 5.4, cold(3)); } K.pool(p.x, p.z, 70, .8, ICE);
  }
  for (let i = 0; i < 130; i++) { const [cx, cz, w] = [[-150, -70, 26], [170, -20, 30], [-170, 180, 24], [30, -220, 26], [330, -40, 34], [150, 300, 26], [-370, -80, 24]][i % 7], x = X + cx + (rnd() - .5) * 2 * w, z = Z + cz + (rnd() - .5) * 2 * w, k = 2 + rnd() * 2.4, y = at(x, z) - .2; near.box(x, y, z, k * 1.6, k, k, { color: [0x4b4e54, 0x5a4b3a, 0x3a4a44, 0x707379][i % 4], kind: 2, yaw: i % 7 }); if (i % 3 === 0) near.box(x, y + k, z, k * 1.2, k * .8, k * .9, { color: 0x595c62, kind: 2, yaw: i % 7 + .1 }); }
  for (let i = 0; i < 9; i++) { const x = X + 178 + i * 12, z = Z + 10 + i * 3; if (i !== 5) crawler(near, x, at(x, z), z, .2, { load: i % 4, lit: 0, color: i % 3 ? GRAY : 0x7a3a30 }); }
  await K.rest();
  for (let k = 0; k < 96; k++) { const a = k / 96 * TAU, f = (b, h) => P(X + Math.sin(b) * 432, h, Z + Math.cos(b) * 432), b = (k + 1) / 96 * TAU; if (Math.abs(Math.atan2(Math.sin(a - Math.atan2(-760, -104)), Math.cos(a - Math.atan2(-760, -104)))) < .1) continue; K.beam(f(a, -.5), f(a, 6), .5, .5, iron); near.bar(f(a, 6), new V(f(a, 0).x + Math.sin(a) * 1.4, f(a, 7).y, f(a, 0).z + Math.cos(a) * 1.4), .2, iron); for (const h of [1.2, 2.6, 4, 5.6]) near.bar(f(a, h), f(b, h), .08, { color: GRAY, px: .7, seg: 3 }); if (k % 4 === 0) K.beacon(f(a, 6.5), HUE.ruby, { size: .6, mode: 'chase', rate: .2, phase: k / 24, gone: 4000 }); }

  const duct = (...p) => K.tube(p.map(([a, b]) => [X + a, Z + b]), 4.4, { color: GRAY, kind: 2, band: .5, bandColor: COLD, rib: 14 });
  duct([-70, -40], [-150, -90], [-205, -110]); duct([20, -80], [10, -200], [-10, -285]); duct([82, -50], [170, -120], [212, -150]); duct([-80, 30], [-170, 90], [-230, 120]); duct([-20, 95], [-50, 180]);

  // ---------- radomes ----------

  for (const [x, z, r] of [[350, 70, 40], [440, 0, 27], [430, 110, 21], [368, 160, 14]]) {
    const y = at(X + x, Z + z) - .5, g = new THREE.IcosahedronGeometry(r, r > 30 ? 5 : 4).rotateY(x);
    K.drum(X + x, y - 1, Z + z, r * .82, r * .74, r * .34 + 1, { seg: 24, ...iron }); flood(K, y, 8, .5);
    g.deleteAttribute('normal'); const n = g.toNonIndexed ? (g.index ? g.toNonIndexed() : g) : g; n.computeVertexNormals();
    K.add(n, { color: 0xc9ccd2, kind: 4, gloss: .2, at: [X + x, y + r * 1.12, Z + z] }); flood(K, y + r * .3, r * .7, .42);
    K.drum(X + x, y + r * .34, Z + z, r * .76, r * .76, .8, { seg: 24, open: true, ...cold(1.4) });

    await K.rest();

    // Ribs over the panel joints, a hatch and a ring walk, and a pulsing lamp on top.

    { const e = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(r * 1, 2).rotateY(x), .5).attributes.position, o = new V(X + x, y + r * 1.12, Z + z), s = new V(), u = new V(); for (let i = 0; i < e.count; i += 2) { s.fromBufferAttribute(e, i); u.fromBufferAttribute(e, i + 1); if (Math.max(s.y, u.y) < -r * .72) continue; const m = s.clone().add(u).setLength(r * 1.006).add(o); s.setLength(r * 1.006).add(o); u.setLength(r * 1.006).add(o); K.bar(s, m, r * .008, { color: 0x50545b, seg: 3, px: .7 }); K.bar(m, u, r * .008, { color: 0x50545b, seg: 3, px: .7 }); } }
    K.drum(X + x, y + r * .5, Z + z, r * .99, r * .99, .5, { seg: 32, ...iron }); K.beacon(new V(X + x, y + r * 2.14, Z + z), HUE.ruby, { size: 1.6, mode: 'pulse', rate: .3, phase: x });
    { const a = face(-1, .2), p = [X + x - r * .95, Z + z + r * .19]; K.box(p[0], y + r * .5, p[1], 5, 6, 3, { color: 0x3b3e44, kind: 2, yaw: a }); K.box(p[0] - 1.7, y + r * .5 + 6.4, p[1], 3, .5, .5, { ...cold(2), yaw: a }); }
    K.pool(X + x, Z + z, r * 2.6, .9, ICE);
  }

  // ---------- the rampart ----------

  // Nine straight walls. The gate is in the middle of the first one, toward the private tube-lev stop.

  const GA = Math.atan2(-760, -104), N = 9, RAD = [765, 742, 720, 760, 738, 770, 726, 752, 765], C = Array.from({ length: N }, (_, k) => { const a = GA + (k + .5) / N * TAU; return [X + Math.sin(a) * RAD[k], Z + Math.cos(a) * RAD[k]]; });
  const guns = [], eyes = [];
  let posts = 0;
  for (let k = 0; k < N; k++) {
    const A = C[(k + N - 1) % N], B = C[k], L = Math.hypot(B[0] - A[0], B[1] - A[1]), n = Math.round(L / 66), u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], out = [-u[1], u[0]], sg = Math.sign((A[0] - X) * out[0] + (A[1] - Z) * out[1]), o = [out[0] * sg, out[1] * sg], yaw = face(...o), Q = (t, d = 0) => [A[0] + u[0] * t + o[0] * d, A[1] + u[1] * t + o[1] * d];
    for (let i = 0; i < n; i++) {
      const t0 = i / n * L, t1 = (i + 1) / n * L, gate = k === 0 && Math.abs((i + .5) / n - .5) < .5 / n + .01, m = Q((t0 + t1) / 2), y = Math.min(at(...Q(t0)), at(...Q(t1))) - 2;
      if (!gate) {
        slab(K, m[0], y, m[1], t1 - t0 + 1, 8.5, 17, yaw, [0, 0, 5, 5], { color: DARK, kind: 2, gloss: .2 }); flood(K, y, 7, .45);
        const s = Q((t0 + t1) / 2, 3.9); K.box(s[0], y + 8.6, s[1], t1 - t0 - 7, .5, .5, { yaw, ...cold(.9) });
        for (const h of [13, 16.5, 20]) K.bar(new V(...[Q(t0, 0)].flatMap(p => [p[0], at(...p) + h - 3, p[1]])), new V(...[Q(t1, 0)].flatMap(p => [p[0], at(...p) + h - 3, p[1]])), .1, { color: RED, glow: 1.5, px: .9, gone: 3200, seg: 3 });
      }
      if (i) {
        const p = Q(t0), g = at(...p); posts++; eyes.push([p[0], g + 21.4, p[1], Math.atan2(o[0], o[1])]);
        slab(K, p[0], g + 5, p[1], 3, 15, 5, yaw, [.8, .8, 1.6, 1.6], { color: GRAY, kind: 2, gloss: .4 }); K.box(p[0], g + 19.8, p[1], 2.4, 3.2, 5.4, { ...iron, yaw });
        const e = Q(t0, 2.8); K.box(e[0], g + 20.9, e[1], 1.5, 1, .4, { yaw, color: RED, glow: 3 });
        K.beacon(new V(p[0], g + 24, p[1]), HUE.ruby, { size: 1.1, mode: 'chase', rate: .12, phase: posts / 30, gone: posts % 6 === 1 ? 0 : 4500 });
      }
      K.pool(...Q((t0 + t1) / 2, 34), 96, .3, ICE);
    }

    // A turret at each corner: a six-sided bunker, and the ring its cupola turns on.

    const a = Math.atan2(B[0] - X, B[1] - Z), g = at(...B) - 2;
    K.drum(B[0], g, B[1], 24, 17, 14, { seg: 6, color: DARK, kind: 2 }); flood(K, g, 9, .6); K.drum(B[0], g + 14, B[1], 13, 13, 1.6, { seg: 24, color: GRAY, kind: 2 }); K.drum(B[0], g + 13.8, B[1], 13.4, 13.4, .5, { seg: 24, open: true, color: RED, glow: 1.6 });
    guns.push(new V(B[0], g + 15.6, B[1])); K.pool(B[0], B[1], 80, .9, ALARM);
  }

  // ---------- the gate ----------

  // Two gatehouses, a striped barrier and the blank sign. A corridor runs from the tube-lev stop to a search hall.

  {
    const q = local(0, 0, face(Math.sin(GA), Math.cos(GA))), G = 718, yaw = face(Math.sin(GA), Math.cos(GA)), y = at(...q(0, G)), put = (S, a, b, h, w, t, d, o) => { const p = q(a, b); S.box(p[0], at(...p) + h, p[1], w, t, d, { yaw, ...o }); };
    for (const s of [-1, 1]) { const p = q(s * 27, G); slab(K, p[0], y - 2, p[1], 22, 24, 34, yaw, 3, { color: DARK, kind: 2 }); flood(K, y, 10, .6); put(K, s * 27, G, 22.2, 13, 3, 25, { color: GRAY, kind: 2 }); put(K, s * 27, G + 15.6, 13, 10, 1.4, .5, { ...cold(1.6) }); put(K, s * 9.5, G + 13, -.4, 10, 6, 1.2, { color: HUE.hazard, kind: 7 }); }
    put(K, 0, G, 19, 34, 3, 12, iron); put(K, 0, G + 6.4, 19.6, 30, .8, .4, { color: RED, glow: 2 });
    const c = q(52, G + 46), cy = at(...c); for (const e of [-1, 1]) { const f = q(52 + e * 15, G + 46); K.box(f[0], cy - 1, f[1], 1.4, 11, 1.4, { ...iron, yaw }); }
    K.box(c[0], cy + 8, c[1], 37, 11.6, 1, { ...iron, yaw }); const f = q(52, G + 46.8); K.box(f[0], cy + 8.8, f[1], 35.4, 10, .3, { color: 0xf2f5ff, glow: .55, yaw }); K.pool(...q(52, G + 62), 60, .6, [1, 1, 1]);
    K.tube([[X - 819, Z - 112], q(-44, G + 28), q(-44, G - 50)], 3.4, { color: GRAY, kind: 2, band: .7, bandColor: COLD }); const h = q(-44, G - 74); slab(K, h[0], y - 2, h[1], 44, 15, 52, yaw, 3, { color: DARK, kind: 2 }); flood(K, y, 8, .6);
    await K.rest();
    for (const [a, b] of [[-8, 6], [9, 24], [16, 2], [-15, 22]]) { const p = q(a, G + b); figure(near, K, p[0], at(...p), p[1], yaw, { s: 1.8, color: 0x2b2d33, trim: RED, arms: 1, glow: .3 }); }
    K.pool(...q(0, G + 10), 90, 1.2, ICE);

    // The road: dark plates with a pale edge, staggered barriers, and a lamp at every bend.

    const road = [q(0, G + 30), q(0, G - 90), [X - 470, Z - 20], [X - 330, Z + 20], [X - 150, Z + 150], [X + 60, Z + 130], [X + 190, Z + 190], [X + 250, Z + 300]];
    ROAD.push(...road.map(([x, z]) => new V(x, 0, z)));
    for (let i = 0; i < road.length - 1; i++) {
      const [a, b] = [road[i], road[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 24), r = (k, s, h) => { const x = lerp(a[0], b[0], k / n) - (b[1] - a[1]) / L * s, z = lerp(a[1], b[1], k / n) + (b[0] - a[0]) / L * s; return new V(x, at(x, z) + h, z); };
      for (let k = 0; k < n; k++) { K.beam(r(k, 0, -.1), r(k + 1.04, 0, -.1), 15, .8, { color: 0x45474c, kind: 2 }); for (const s of [-8, 8]) K.beam(r(k + .1, s, .35), r(k + .6, s, .35), .5, .5, cold(1)); if (k % 3 === 1) K.pool(r(k, 0, 0).x, r(k, 0, 0).z, 44, .5, ICE); }
    }
    for (let i = 0; i < 6; i++) put(K, i % 2 ? 5 : -5, G - 24 - i * 13, -.2, 9, 2.6, 1.6, { color: HUE.hazard, kind: 7 });
  }

  // ---------- the pads ----------

  // One black hopper, one empty pad, and one thing under a tarpaulin with guards round it.

  const pads = [[262, 330, 40], [140, 400, 30], [352, 262, 26]].map(([x, z, r]) => { K.pool(X + x, Z + z, r * 2, .6, ICE); return [X + x, K.pad(X + x, Z + z, r, { mark: 'cross', light: 'white', color: 0x2f3136, rate: .15 }), Z + z]; });
  hopper(K, K, ...pads[0], .7, { s: 3, color: BLACK, trim: 0x8fa0b4 });
  {
    const [x, y, z] = pads[1], g = new THREE.SphereGeometry(1, 26, 12, 0, TAU, 0, Math.PI / 2).toNonIndexed(), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = p.getX(i), h = p.getY(i), b = p.getZ(i), f = 1 + .05 * Math.sin(Math.atan2(b, a) * 9) * (1 - h); p.setXYZ(i, a * 21 * f * (1 - .25 * h * Math.sign(b + .2)), (h ** .7 * 11 + 3.5 * Math.max(0, Math.sin(a * 5 + 1)) * h), b * 11 * f); }
    g.deleteAttribute('normal'); K.add(g.rotateY(.6), { color: 0x4a5346, gloss: .1, at: [x, y + .2, z] });
    const rot = (a, h, b) => new V(x + a * Math.cos(.6) + b * Math.sin(.6), y + h, z - a * Math.sin(.6) + b * Math.cos(.6));
    for (let i = -2; i <= 2; i++) for (let k = 0; k < 8; k++) { const o = j => { const u = j / 8 * Math.PI, c = Math.sqrt(1 - (i * .38) ** 2); return rot(i * 8, Math.max(.4, Math.sin(u) * 13.4 * c + 1.6), -Math.cos(u) * 13 * c); }; K.bar(o(k), o(k + 1), .22, { color: 0xc9a23a, px: .9, seg: 4 }); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; figure(near, K, x + Math.sin(a) * 25, y, z + Math.cos(a) * 25, face(Math.sin(a), Math.cos(a)), { s: 1.8, color: 0x2b2d33, trim: RED, arms: 1, glow: .3 }); }
  }
  for (let i = 0; i < 26; i++) { const x = X + 30 + (i % 9) * 9, z = Z + 330 + (i / 9 | 0) * 17, h = 1 + (i * 5 % 3); if (rnd() < .15) continue; K.box(x, at(x, z) - .3, z, 7, 6 * h, 14, { color: [0x4b4e54, 0x5a5c60, 0x3a3c42][i % 3], kind: 2 }); }

  // Radiators of whatever runs below.

  for (let i = 0; i < 9; i++) { const x = X + 60 + i * 16, z = Z - 430 + i * 5; K.box(x, at(x, z) - 1, z, 1.2, 24, 46, { color: 0x8d9097, kind: 2, gloss: .3, yaw: .3 }); flood(K, at(x, z), 9, .4); K.box(x, at(x, z) + 23.2, z, 2.2, .8, 47, { ...iron, yaw: .3 }); }
  K.pool(X + 124, Z - 410, 120, .8, ICE);

  // Empty ground is the first defense. Rows of ground sensors stand on it, a raked patrol track runs inside the wall,
  // and three earth mounds hide a door each.

  for (let i = -8; i <= 8; i++) for (let j = -9; j <= 9; j++) {
    const x = (i + j % 2 / 2) * 84, z = j * 73, l = Math.hypot(x, z), g = at(X + x, Z + z);
    if (l > 640 || l < 470 || Math.hypot(x + 700, z + 95) < 150) continue;
    near.bar(new V(X + x, g - .3, Z + z), new V(X + x, g + 3.4, Z + z), .22, { ...iron, px: .7, gone: 1400, seg: 4 }); K.beacon(new V(X + x, g + 3.8, Z + z), HUE.ruby, { size: .5, mode: 'pulse', rate: .2, phase: (i + j) / 12, gone: 3200 });
  }
  for (const [w, s] of [[4, 0], [.5, 7], [.5, -7]]) for (let k = 0; k < 120; k++) { const p = i => { const a = i / 120 * TAU, l = 652 + s; return P(X + Math.sin(a) * l, .12, Z + Math.cos(a) * l); }; K.beam(p(k), p(k + 1.02), w, .5, { color: s ? 0xa9a8a4 : 0x55565a }); }
  for (const [x, z, t] of [[-420, 330, .9], [470, -330, -1], [130, -540, .2]]) {
    const q = local(x, z, t), y = at(X + x, Z + z), g = new THREE.SphereGeometry(1, 20, 7, 0, TAU, 0, Math.PI / 2).scale(44, 17, 36).rotateY(-t);
    K.add(g, { color: HUE.dust, kind: 3, gloss: 0, at: [X + x, y - 1.5, Z + z] });
    for (const e of [-1, 1]) { const p = q(e * 10, 34); slab(K, p[0], y - 1, p[1], 3, 13, 26, t, 0, { color: GRAY, kind: 2 }); }
    const d = q(0, 30), l = q(0, 41); K.box(d[0], y - 1, d[1], 18, 11, 16, { ...iron, yaw: t }); const f = q(0, 38.3); K.box(f[0], y, f[1], 12, 8, .5, { color: HUE.hazard, kind: 7, yaw: t }); const c = q(0, 38.7); K.box(c[0], y, c[1], 9, 7, .5, { color: BLACK, kind: 2, yaw: t }); K.box(c[0], y + 8.6, c[1], 3, .5, .5, { color: RED, glow: 2.4, yaw: t }); K.pool(...l, 60, 1, ICE);
  }

  // ---------- the drones ----------

  // Six fly fixed rounds inside the wall. Each drags a searchlight's spot over the ground below it.

  // The turrets watch whoever comes within four kilometers. They turn smoothly and never hurry.

  const gun = K.copies(S => {
    slab(S, 0, 0, 0, 17, 9, 21, 0, [3, 3, 3, 6], { color: GRAY, gloss: .4 }); S.box(0, 9, -1, 8, 2, 9, { color: DARK, gloss: .4 }); for (const e of [-1, 1]) { S.box(e * 9, 1.4, -2, 2.4, 5, 10, { color: DARK }); S.box(e * 7.4, 7.6, -7, .5, .5, 4, { color: RED, glow: 2 }); }
    for (const e of [-1, 1]) { const a = new V(e * 5, 4.4, 5), f = k => a.clone().add(new V(0, k * .1, k)); S.bar(a, f(25), 1, { ...iron, kind: 0, r1: .75, seg: 10, open: false }); S.bar(f(21), f(26), 1.35, { color: GRAY, seg: 10, open: false }); for (const k of [4, 8, 12]) S.bar(f(k), f(k + 1), 1.3, { color: GRAY, seg: 10, open: false }); S.bar(f(26), f(26.2), .6, { color: RED, glow: 2, seg: 8, open: false }); }
    S.add(new THREE.SphereGeometry(2.2, 14, 8), { color: BLACK, gloss: .9, at: [0, 11.6, 1] }); S.add(ico(1.2, 2), { color: RED, glow: 5, at: [0, 12, 2.7] });
  }, guns.map(() => new THREE.Matrix4()), { moving: true }), aim = guns.map((p, i) => Math.atan2(p.x - X, p.z - Z) + Math.sin(i * 2.1) * .5);
  const thread = haze(K); thread.grid(4, 10, (u, v) => new V((u - .5) * 1.1, 12 + v * 2, 4 + v * 150), 0xff2d22, (u, v) => (1 - Math.abs(u - .5) * 2) * (1 - v) * .9); const sights = thread.mesh(K.group, guns.length);

  // Three thin red fans go round the rampart and read the ground in front of one post after another.

  const FANS = 3, sheetOf = haze(K); sheetOf.grid(2, 12, (u, v) => new V((u - .5) * 1.6 * (1 + v * 5), -22 * v, v * 130), 0xff3a2a, (u, v) => .5 * (1 - v) + .1); sheetOf.grid(2, 1, (u, v) => new V((u - .5) * 9, -21.6, 100 + v * 34), 0xff3a2a, u => u === .5 ? .9 : 0); const fans = sheetOf.mesh(K.group, FANS);

  // Two patrol crawlers follow the raked track, and guards walk their beats.

  const patrol = K.copies(S => crawler(S, 0, 0, 0, 0, { load: 0, color: DARK }), [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()], { moving: true }), lampsOf = haze(K);
  lampsOf.grid(12, 6, (u, v) => new V((u - .5) * (4 + v * 26), 3 - v * 2.6 + .4 * Math.sin(u * Math.PI), 7 + v * 46), 0xd8e6ff, (u, v) => .5 * Math.sin(u * Math.PI) * (1 - v) ** 1.5); const beams = lampsOf.mesh(K.group, 3);
  const beat = (...p) => p.map(([x, z]) => P(X + x, 0, Z + z)), guards = strollers(K, [
    { at: beat([-690, -60], [-600, -40], [-520, -40]), phase: 0 }, { at: beat([-140, -20], [-110, 90], [-20, 140]), phase: .5 }, { at: beat([120, -70], [150, 60], [180, 170]), phase: 1.1 }, { at: beat([240, 270], [310, 300], [320, 360]), phase: .3 },
    { at: beat([-160, 230], [-200, 330], [-120, 380]), phase: 1.5 }, { at: beat([-330, -60], [-300, 20]), phase: .8 }, { at: beat([60, 210], [70, 330], [120, 370]), phase: 1.7 }, { at: beat([-120, -230], [-60, -260], [40, -240]), phase: .2 },
  ].map(w => ({ v: 1.5, color: 0x55585f, ...w })), { s: 1.8, trim: RED, arms: 1, glow: .3, dist: 1700 });
  const gm = new THREE.Matrix4(), gq = new THREE.Quaternion(), ge = new THREE.Euler(0, 0, 0, 'YXZ'), gp = new V(), one = new V(1, 1, 1);
  const act = (t, dt, cam, d) => {
    const see = cam && d < 4000;
    guns.forEach((p, i) => {
      const home = Math.atan2(p.x - X, p.z - Z), want = see ? Math.atan2(cam.position.x - p.x, cam.position.z - p.z) : home + .7 * Math.sin(t * .11 + i), off = Math.atan2(Math.sin(want - aim[i]), Math.cos(want - aim[i]));
      aim[i] += Math.max(-.45, Math.min(.45, off * 1.4)) * Math.min(dt || 0, .1);
      gm.compose(p, gq.setFromEuler(ge.set(0, aim[i], 0)), one); gun.setMatrixAt(i, gm); sights.setMatrixAt(i, gm);
    });
    for (let i = 0; i < FANS; i++) { const k = t / 3.2 + i * eyes.length / FANS, n = Math.floor(k), [x, y, z, a] = eyes[n % eyes.length]; fans.setMatrixAt(i, gm.compose(gp.set(x, y, z), gq.setFromEuler(ge.set(0, a + .75 * Math.cos((k - n) * Math.PI) * (n % 2 ? 1 : -1), 0)), one)); }
    for (let i = 0; i < 3; i++) { const a = t * 9 / 652 + i / 3 * TAU, x = X + Math.sin(a) * 652, z = Z + Math.cos(a) * 652, y = at(x, z), x1 = X + Math.sin(a + .02) * 652, z1 = Z + Math.cos(a + .02) * 652; gm.compose(gp.set(x, y + .4, z), gq.setFromEuler(ge.set(-Math.atan2(at(x1, z1) - y, 13), a + Math.PI / 2, 0)), one); patrol.setMatrixAt(i, gm); beams.setMatrixAt(i, gm); }
    for (const o of [gun, sights, fans, patrol, beams]) o.instanceMatrix.needsUpdate = true;
    sights.visible = fans.visible = beams.visible = d < 5000; guards(t, d);
  };

  // The scanner: a frame of cold light climbs the block and sinks again, once in forty seconds.

  const scan = K.part(S => { for (const s of [-1, 1]) { S.box(0, 0, s * .5, 1, .9, .012, cold(1.5)); S.box(s * .5, 0, 0, .009, .9, 1, cold(1.5)); } });
  scan.position.set(TOWER.x, TOWER.y, TOWER.z); scan.rotation.y = -TOWER.yaw;

  // Four loaded crawlers and an escort drive in convoy from the gate to the pads and back.

  const HAUL = 5, haul = K.copies(S => crawler(S, 0, 0, 0, 0, { load: 1, color: 0x7b7f86 }), Array.from({ length: HAUL }, () => new THREE.Matrix4()), { moving: true }), haulLamps = lampsOf.mesh(K.group, HAUL), way = new THREE.CatmullRomCurve3(ROAD, false, 'centripetal'), wayL = way.getLength(), wp = new V(), wd = new V();
  const convoy = t => {
    for (let i = 0; i < HAUL; i++) {
      const s = ((t * 9 - i * 30) % (2 * wayL) + 2 * wayL) % (2 * wayL), back = s > wayL, u = clamp01((back ? 2 * wayL - s : s) / wayL); way.getPointAt(u, wp); way.getTangentAt(u, wd); if (back) wd.negate();
      const x = wp.x - wd.z * 3.4, z = wp.z + wd.x * 3.4; gm.compose(gp.set(x, at(x, z) + .8, z), gq.setFromEuler(ge.set(0, Math.atan2(wd.x, wd.z), 0)), one); haul.setMatrixAt(i, gm); haulLamps.setMatrixAt(i, gm);
    }
    haul.instanceMatrix.needsUpdate = haulLamps.instanceMatrix.needsUpdate = true;
    const h = (TOWER.H - 6) * (.5 - .5 * Math.cos(t / 40 * TAU)), k = h / TOWER.H; scan.position.y = TOWER.y + h; scan.scale.set(2 * lerp(74, 57, k) + 9, 1, 2 * lerp(54, 39, k) + 11);
  };

  const D = 8, drones = K.copies(S => {
    S.box(0, 0, 0, 3.4, 1.6, 5.2, iron); for (const x of [-1, 1]) for (const z of [-1, 1]) S.drum(x * 3.6, .4, z * 3.2, 1.7, 1.7, .6, { seg: 10, ...iron });
    S.box(0, -.7, 1.4, 1.8, .7, 1.8, cold(5)); S.box(0, 1.7, -2, .8, .5, .8, { color: RED, glow: 4 });
  }, Array.from({ length: D }, () => new THREE.Matrix4()), { moving: true });
  const beam = new THREE.MeshBasicMaterial({ color: 0xcfe2ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40 });
  beam.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvU = position.xz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vU;').replace('#include <opaque_fragment>', 'float q = length(vU); diffuseColor.a = pow(1. - smoothstep(0., 1., q), 1.4) * .45;\n#include <opaque_fragment>'); };
  const spots = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), beam, D);
  spots.frustumCulled = false; spots.userData.noShadow = true; K.group.add(spots);
  const cone = haze(K), DOWN = new V(0, -1, 0); cone.grid(28, 5, (u, v) => new V(Math.cos(u * TAU) * lerp(.03, 1, v), -v, Math.sin(u * TAU) * lerp(.03, 1, v)), 0xcfe2ff, (u, v) => .15 * (1 - v) ** 2.4, { soft: 1 });
  const cones = cone.mesh(K.group, D);
  const m = new THREE.Matrix4(), qt = new THREE.Quaternion(), up = new V(0, 1, 0), nor = new V(), size = new V(), pos = new V();
  const update = (t, dt = 0, cam = null, d = 1e9) => {
    for (let i = 0; i < D; i++) {
      const a = (i / D + t * .0065 * (i % 2 ? 1 : -1)) * TAU, r = i % 2 ? 585 + 40 * Math.sin(a * 5) : 470 + 60 * Math.sin(a * 3 + i), x = X + Math.sin(a) * r, z = Z + Math.cos(a) * r, w = 17 * Math.sin(t * .5 + i * 2), sx = x + Math.cos(a) * w + Math.sin(a) * 20, sz = z - Math.sin(a) * w + Math.cos(a) * 20, y = at(sx, sz);
      drones.setMatrixAt(i, m.makeRotationY(a + (i % 2 ? 1 : -1) * Math.PI / 2).scale(size.setScalar(1.7)).setPosition(x, at(x, z) + 74, z));
      nor.set(at(sx - 12, sz) - at(sx + 12, sz), 24, at(sx, sz - 12) - at(sx, sz + 12)).normalize();
      spots.setMatrixAt(i, m.compose(pos.set(sx, y + .7, sz), qt.setFromUnitVectors(up, nor), size.setScalar(40)));
      nor.set(sx - x, y - at(x, z) - 73, sz - z); const L = nor.length(); cones.setMatrixAt(i, m.compose(pos.set(x, at(x, z) + 73, z), qt.setFromUnitVectors(DOWN, nor.divideScalar(L)), size.set(36, L, 36)));
    }
    cones.instanceMatrix.needsUpdate = true; cones.material.color.setScalar(lerp(1, .4, K.light.uNight.value));
    act(t, dt, cam, d); convoy(t);
    drones.instanceMatrix.needsUpdate = spots.instanceMatrix.needsUpdate = true;
  };
  fog.mesh();
  update(0);
  return { update };
}
