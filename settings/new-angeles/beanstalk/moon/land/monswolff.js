// Mons Wolff Observatory. White slit domes, a steerable radio dish and a field of small mirrors stand on a leveled
// summit. The lamps up here burn red to spare the instruments. Rocket dust would spoil the mirrors, so the tube-lev and
// the freight pads stay at the foot and a cable car climbs the slope. A small crew habitat hangs over the brink. The shapes, sizes and the cable car are INVENTED.

import { SITES } from '../layout.js';
import { figure, hopper } from './arena.js';
import { station } from './tranquility.js';
import { embers, glows, heap } from './melange.js';
import { haze, strollers } from './tycho.js';

export const site = { ...SITES.monswolff, accent: 0x9fd4ff };

const RED = 0xff3a1e, WHITE = 0xa19e97, STEEL = 0x8d9298, WARM = 0xffb768, GLOW = [.3, .06, .03];

// Lights the shape added last from below: strength k at height y0, fading over span meters.

export const flood = (S, y0, span, k) => {
  const g = S.parts.at(-1), p = g.attributes.position, a = g.attributes.aLook;
  for (let i = 0; i < p.count; i++) a.setY(i, k * Math.exp(-Math.max(p.getY(i) - y0, 0) / span));
};

// A telescope dome of radius r on a round wall h high, its slit open toward yaw. The telescope points elev up through
// it. ribs adds bright arches over the shell. part 'head' builds only what turns, 'base' only what stands, 'shutter' the
// door that slides inside the shell to close the slit. Returns the dome's center and its top.

export function scope(K, S, x, y, z, r, { h = r * .6, yaw = 0, elev = .9, slit = .27, color = WHITE, wall = color, kind = 4, inner = 0x8a2413, lamp = RED, ribs = 0, ribColor = 0xd8a552, wash = .22, win = 0, gloss = .2, part = 'both' } = {}) {
  const { THREE, V, TAU, lerp } = K, cut = .25, c = new V(x, y + h + cut * r, z), f = new V(-Math.sin(yaw), 0, Math.cos(yaw)), s = new V(Math.cos(yaw), 0, Math.sin(yaw)), up = new V(0, 1, 0);
  const q = (u, t, k = 1) => { const R = r * k, ux = u * R, m = Math.sqrt(Math.max(R * R - ux * ux, 0)); return c.clone().addScaledVector(s, ux).addScaledVector(f, Math.cos(t) * m).addScaledVector(up, Math.sin(t) * m); };
  const low = u => -Math.asin(Math.min(1, cut / Math.sqrt(Math.max(1 - u * u, 1e-6))));

  // A strip of the shell between two cuts parallel to the slit, from angle t0 over the crown to t1.

  const patch = (u0, u1, t0, t1, k, nu, nt, o) => {
    const p = [], a0 = Math.asin(u0), a1 = Math.asin(u1);
    const v = (i, j) => { const u = Math.sin(lerp(a0, a1, i / nu)), b = low(u), A = t0 ?? b, B = t1 ?? Math.PI - b; return q(u, lerp(A, B, j / nt), k).toArray(); };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nt; j++) p.push(...v(i, j), ...v(i + 1, j), ...v(i, j + 1), ...v(i, j + 1), ...v(i + 1, j), ...v(i + 1, j + 1));
    S.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), o);
  };
  const w = slit, back = Math.PI * .74, base = y + h, shell = { color, kind, gloss }, inside = { color: inner, glow: .42 };
  if (part === 'shutter') { patch(-w * 1.05, w * 1.05, null, back, .984, 3, 18, { color: STEEL, gloss: .5 }); flood(S, base, r * .8, wash); for (let j = 1; j < 9; j++) { const t = lerp(0, back, j / 9); S.beam(q(-w, t, .993), q(w, t, .993), r * .02, r * .03, { color: STEEL, gloss: .4 }); } return { c, top: c.y + r }; }
  if (part !== 'base') {
  for (const e of [-1, 1]) {
    const [a, b] = e < 0 ? [-1, -w] : [w, 1];
    patch(a, b, null, null, 1, 8, 20, shell); flood(S, base, r * .8, wash);
    patch(a, b, null, null, .965, 6, 14, inside);
    patch(...(e < 0 ? [-w * 2.5, -w * 1.06] : [w * 1.06, w * 2.5]), .06, Math.PI * .7, 1.035, 3, 14, { color: STEEL, kind: 2, gloss: .5 }); flood(S, base, r * .8, wash * .7);
    for (let j = 0; j < 14; j++) {
      const t = i => lerp(low(w), back, i / 14);
      S.beam(q(e * w, t(j), 1.01), q(e * w, t(j + 1), 1.01), r * .035, r * .06, { color: STEEL, gloss: .5, kind: 2 });
      S.beam(q(e * w * .93, t(j), 1), q(e * w * .93, t(j + 1), 1), r * .012, r * .02, { color: lamp, glow: 1.6 });
    }
    for (let k = 0; k < ribs; k++) {
      const u = e * Math.sin(lerp(Math.asin(w * 2.6), 1.35, k / Math.max(1, ribs - 1))), b = low(u), t = j => lerp(b, Math.PI - b, j / 16);
      for (let j = 0; j < 16; j++) S.beam(q(u, t(j), 1.012), q(u, t(j + 1), 1.012), r * .025, r * .025, { color: ribColor, gloss: .8, glow: .12 });
    }
  }
  patch(-w, w, back, null, 1, 3, 8, shell); flood(S, base, r * .8, wash);
  S.beam(q(-w, back, 1.02), q(w, back, 1.02), r * .06, r * .06, { color: STEEL, gloss: .5 });

  // The telescope: a truss tube on a fork, a mirror at its foot and a small one at its mouth.

  const d = f.clone().multiplyScalar(Math.cos(elev)).addScaledVector(up, Math.sin(elev)), t = k => c.clone().addScaledVector(d, r * k);
  S.lattice(t(-.32), t(.78), { w: r * .36, r: r * .012, color: 0xd6d2c8, px: .8, sides: 6 });
  S.bar(t(-.42), t(-.26), r * .25, { color: STEEL, gloss: .6, seg: 20, open: false });
  S.bar(t(-.255), t(-.24), r * .22, { color: 0xbfe2ff, glow: .7, gloss: 1, seg: 20, open: false });
  for (const k of [.2, .78]) S.bar(t(k - .02), t(k + .02), r * .235, { color: WHITE, glow: .12, seg: 20, open: true });
  S.bar(t(.7), t(.8), r * .06, { color: STEEL, seg: 10, open: false });
  for (const e of [-1, 1]) { const o = c.clone().addScaledVector(s, e * r * .3); S.beam(o.clone().add(new V(0, -r * .45, 0)), o.clone().add(new V(0, r * .06, 0)), r * .1, r * .16, { color: STEEL, kind: 2, glow: .08 }); }

  }
  if (part === 'head') return { c, top: c.y + r };

  // The wall, its catwalk and the track the dome turns on.

  S.drum(x, y - 2, z, r * .985, r * .985, h + 2, { seg: 40, open: true, color: wall, kind: 4, win }); flood(S, y, Math.max(6, h * .6), wash);
  S.drum(x, base - r * .035, z, r * 1.05, r * 1.05, r * .05, { seg: 40, color: STEEL, kind: 2, gloss: .5 });
  S.drum(x, base - r * .055, z, r, r, r * .02, { seg: 40, open: true, color: lamp, glow: 2, kind: 6 });
  if (r > 12) for (let k = 0; k < 40; k++) { const p = i => { const a = i / 40 * TAU; return new V(x + Math.sin(a) * r * 1.045, base + r * .015 + 1.3, z + Math.cos(a) * r * 1.045); }; S.bar(p(k), p(k + 1), .09, { color: STEEL, px: .8, gone: 900, seg: 4 }); }
  for (let k = 0; k < 10; k++) { const a = (k + .5) / 10 * TAU, g = (R, e) => new V(x + Math.sin(a) * R, y + e, z + Math.cos(a) * R); S.beam(g(r * 1.05, -2), g(r, h * .92), r * .05, r * .09, { color: wall, kind: 4 }); flood(S, y, 8, wash); }
  return { c, top: c.y + r };
}

// Several domes at work: each turns to a new bearing, waits, and shuts its slit now and then. list holds scope()'s base
// results with r, yaw and phase; turn is how far they swing. All heads are one draw call, all shutters another.

export function observatories(K, list, { period = 52, turn = 1.1, shutters = true, nod = 0, drift = 0, trim = null, ...look } = {}) {
  const { THREE } = K, R0 = 30, blank = () => list.map(() => new THREE.Matrix4()), o = { ...look, h: 0 }, y = -.25 * R0;
  const heads = K.copies(S => { scope(K, S, 0, y, 0, R0, { ...o, part: 'head' }); trim?.(S, R0); }, blank()), doors = shutters && K.copies(S => scope(K, S, 0, y, 0, R0, { ...o, part: 'shutter' }), blank());
  for (const m of [heads, doors]) if (m) m.frustumCulled = false;
  const spin = new THREE.Quaternion(), tip = new THREE.Quaternion(), e = new THREE.Euler(), at = new THREE.Matrix4(), size = new K.V(), smooth = THREE.MathUtils.smootherstep;
  const aim = (i, n) => list[i].yaw + turn * Math.sin(n * 2.4 + i * 1.7), yaw = (i, t) => { const k = t / period + (list[i].phase ?? i * .37), n = Math.floor(k); return K.lerp(aim(i, n), aim(i, n + 1), smooth(k - n, 0, .34)) + drift * t; };
  const update = t => {
    for (let i = 0; i < list.length; i++) {
      const { c, r } = list[i], k = t / period + (list[i].phase ?? i * .37), n = Math.floor(k), f = k - n;
      spin.setFromEuler(e.set(nod * Math.sin(Math.PI * smooth(f, 0, .34)), -yaw(i, t), 0, 'YXZ')); size.setScalar(r / R0);
      heads.setMatrixAt(i, at.compose(c, spin, size));
      if (doors) { const shut = (n + i) % 3 === 0 ? smooth(f, .34, .5) * (1 - smooth(f, .86, 1)) : 0; doors.setMatrixAt(i, at.compose(c, spin.multiply(tip.setFromEuler(e.set(-2.3 * (1 - shut), 0, 0))), size)); }
    }
    heads.instanceMatrix.needsUpdate = true; if (doors) doors.instanceMatrix.needsUpdate = true;
  };
  update(0);
  return { update, yaw };
}

// A steerable radio dish of radius r whose elevation axis is at height h. part builds one of 'rail', 'mount' and 'face'.

export function dish(K, S, x, z, r, { h = r * 1.05, yaw = 0, elev = .8, color = WHITE, lamp = RED, wash = .1, part = 'both', y = K.at(x, z) } = {}) {
  const { THREE, V, TAU } = K, c = new V(x, y + h, z), f = new V(-Math.sin(yaw), 0, Math.cos(yaw)), s = new V(Math.cos(yaw), 0, Math.sin(yaw)), d = f.clone().multiplyScalar(Math.cos(elev)).add(new V(0, Math.sin(elev), 0));
  const e2 = new V().crossVectors(d, s), F = r * .72, o = c.clone().addScaledVector(d, r * .16), q = (a, k, l = 0) => o.clone().addScaledVector(s, Math.cos(a) * r * k).addScaledVector(e2, Math.sin(a) * r * k).addScaledVector(d, k * k * r * r / (4 * F) + l);
  if (part === 'both' || part === 'face') {
  const N = 36, M = 6, face = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i / N * TAU, b = (i + 1) / N * TAU, k0 = j / M + .012, k1 = (j + 1) / M; face.push(...[q(a, k0), q(b, k0), q(a, k1), q(a, k1), q(b, k0), q(b, k1)].flatMap(v => v.toArray())); }
  S.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(face, 3)), { color, gloss: .3, kind: part === 'face' ? 0 : 2, glow: wash });
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * TAU, hub = o.clone().addScaledVector(d, -r * .14).addScaledVector(s, Math.cos(a) * r * .16).addScaledVector(e2, Math.sin(a) * r * .16);
    S.beam(hub, q(a, .95, -.6), r * .016, r * .03, { color: STEEL, gloss: .4 }); S.beam(hub, q(a, .5, -.6), r * .014, r * .014, { color: STEEL });
    S.beam(q(a, .97, -.5), q(a + TAU / 18, .97, -.5), r * .02, r * .04, { color: STEEL, gloss: .5 });
  }
  S.bar(o.clone().addScaledVector(d, -r * .26), o.clone().addScaledVector(d, -.4), r * .17, { color: STEEL, kind: 2, seg: 16, open: false });
  const feed = o.clone().addScaledVector(d, F);
  for (let i = 0; i < 4; i++) S.bar(q(i / 4 * TAU + .78, .62), feed, r * .012, { color: STEEL, px: 1.1, seg: 5 });
  S.bar(feed.clone().addScaledVector(d, -r * .05), feed.clone().addScaledVector(d, r * .07), r * .055, { color, seg: 12, open: false, glow: .15 });
  if (part === 'face') S.add(new THREE.IcosahedronGeometry(r * .035, 1), { color: lamp, glow: 5, at: feed.clone().addScaledVector(d, r * .1) });
  else K.beacon(feed.clone().addScaledVector(d, r * .1), lamp, { size: 1.2, mode: 'pulse', rate: .3 });
  }

  // The mount turns on a round rail.

  if (part === 'both' || part === 'mount') {
  for (const e of [-1, 1]) {
    const top = c.clone().addScaledVector(s, e * r * .3), leg = (a, b) => new V(x, y + 2.6, z).addScaledVector(s, e * r * a).addScaledVector(f, r * b);
    for (const b of [-.42, .42]) { S.beam(leg(.42, b), top, r * .05, r * .05, { color, kind: 2, gloss: .3 }); flood(S, y, 18, .2); S.box(leg(.42, b).x, y + .6, leg(.42, b).z, 5, 2.6, 5, { color: STEEL, kind: 2, yaw }); }
    S.beam(leg(.42, -.42), leg(.42, .42), r * .045, r * .045, { color, kind: 2 });
    S.beam(leg(.4, -.2).setY(y + h * .5), leg(.4, .2).setY(y + h * .5), r * .03, r * .03, { color, kind: 2 });
    S.bar(top.clone().addScaledVector(s, -e * 3), top.clone().addScaledVector(s, e * 3), r * .08, { color: STEEL, gloss: .5, seg: 14, open: false });
  }
  S.beam(c.clone().addScaledVector(s, -r * .3), c.clone().addScaledVector(s, r * .3), r * .07, r * .07, { color: STEEL, kind: 2 });
  }
  if (part === 'both' || part === 'rail') {
  S.drum(x, y - 1, z, r * .66, r * .64, 1.7, { seg: 48, color: K.HUE.pad, kind: 2 });
  S.add(new THREE.TorusGeometry(r * .59, .35, 4, 64).rotateX(Math.PI / 2), { color: STEEL, gloss: .8, at: [x, y + 1.1, z] });
  S.drum(x, y, z, r * .1, r * .08, h * .5, { seg: 16, color, kind: 4 });
  for (let k = 0; k < 3; k++) S.drum(x, y + h * (.12 + .13 * k), z, r * .101 - k, r * .1 - k, .7, { seg: 16, open: true, color: lamp, glow: 1.2 });
  }
  return c;
}

export default async function build(K) {
  const { THREE, V, HUE, at, lerp, TAU, face, rnd } = K, [X, Z] = K.center, Y = at(X, Z), near = K.near(1100);
  const rail = { color: STEEL, gloss: .5 }, red = (g = 1.6) => ({ color: RED, glow: g, kind: 6 });
  K.place({
    name: 'Mons Wolff Observatory', kicker: 'The dark at the end of the line', district: site.district, at: new V(X, Y + 40, Z + 20), view: { dist: 640, az: 24, pol: 76 },
    text: [
      'Mons Wolff is Heinlein\'s main observatory, built on a leveled summit in the northern peaks for its dark sky and clear horizon. The colony is only a smudge of light in the south. Its white domes turn slowly from one target to the next, a large radio dish tracks across the sky, and nine small mirrors on rails work together as one big eye. Every lamp on the plateau is red, because white light would spoil the observations.',
      'Rocket exhaust raises dust, and dust ruins mirrors, so the tube-lev and the freight pads stop at the foot of the mountain and a cable car covers the rest. A few scientists live on long rotations in a habitat of three round decks that hangs over the brink. Bioroids do most of the upkeep. They walk out without suits to brush the mirrors and the bearings. On slow shifts some of them ride the empty cabins down to the pads and back.',
    ],
  });

  // ---------- domes ----------

  // The great dome stands on a round block of workshops, two smaller ones step down to the east.

  const G = [X - 14, Z - 72], g = (a, R, h = 0) => new V(G[0] + Math.sin(a) * R, Y + h, G[1] + Math.cos(a) * R);
  K.drum(G[0], Y - 3, G[1], 86, 82, 15, { seg: 48, color: WHITE, kind: 4 }); flood(K, Y, 9, .35);
  for (let k = 0; k < 96; k++) if (k * 7 % 11 > 3) for (const h of [3.4, 7.6]) { const a = (k + .5) / 96 * TAU, p = g(a, 85.6 - h * .27); K.box(p.x, Y + h, p.z, 2.6, 1.5, .5, { color: 0xff5a2c, glow: (k * 5 + h | 0) % 4 ? .8 : 1.6, yaw: face(Math.sin(a), Math.cos(a)) }); }
  K.drum(G[0], Y + 12, G[1], 83.4, 83.4, 1.4, { seg: 48, color: STEEL, kind: 2, gloss: .4 });
  K.drum(G[0], Y + 11.2, G[1], 83, 83, .6, { seg: 48, open: true, ...red(2.2) });
  const big = scope(K, K, G[0], Y + 13.4, G[1], 58, { h: 26, part: 'base', wash: .26 });
  for (let k = 0; k < 24; k++) { const a = (k + .5) / 24 * TAU; K.beam(g(a, 88.5, -3), g(a, 84, 11), 2.2, 3.4, { color: WHITE, kind: 4 }); flood(K, Y, 9, .3); }
  const mid = scope(K, K, X + 112, Y + 1, Z - 84, 31, { h: 24, part: 'base', wash: .25 });
  const small = scope(K, K, X + 172, Y, Z - 18, 20, { h: 17, part: 'base', wash: .25 });
  // Plate seams, a caged ladder and rail lamps on each shell. A dim red fill keeps the shaded half in sight.

  const trim = (S, r) => {
    const on = (a, b, off = 0) => new V(Math.sin(a) * (r + off) * Math.cos(b), Math.sin(b) * (r + off), Math.cos(a) * (r + off) * Math.cos(b));
    for (const g of S.parts) { const l = g.attributes.aLook, v = g.attributes.position, c = g.attributes.color; if (l.getY(0) > .4) continue; for (let i = 0; i < l.count; i++) if (l.getY(i) < .3) { const f = Math.max(0, -v.getZ(i) / r); l.setY(i, l.getY(i) + .1 + .05 * f); c.setXYZ(i, c.getX(i), c.getY(i) * .9, c.getZ(i) * .84); } }
    for (let k = 0; k < 18; k++) { const a = Math.PI * .34 + k / 17 * Math.PI * 1.32; for (let j = 0; j < 7; j++) { const b = -.2 + j * .2; S.beam(on(a, b, .06), on(a, b + .2, .06), .14, .16, { color: 0x5d5f62 }); } }
    for (const b of [.12, .42, .72]) for (let k = 0; k < 40; k++) { const a = Math.PI * .34 + k / 40 * Math.PI * 1.32, c = a + Math.PI * 1.32 / 40; S.beam(on(a, b, .06), on(c, b, .06), .14, .16, { color: 0x5d5f62 }); if (b < .2 && k % 2) S.add(new THREE.OctahedronGeometry(.28), { color: RED, glow: 3, at: on(a, b, .5) }); }
    for (const s of [-.018, .018]) for (let j = 0; j < 12; j++) S.bar(on(Math.PI * .62 + s, -.2 + j * .12, .5), on(Math.PI * .62 + s, -.08 + j * .12, .5), .07, { color: STEEL, seg: 4 });
    for (let j = 0; j < 26; j++) S.bar(on(Math.PI * .62 - .018, -.2 + j * .055, .5), on(Math.PI * .62 + .018, -.2 + j * .055, .5), .05, { color: STEEL, seg: 3 });
    for (let j = 1; j < 11; j += 2) { const b = -.2 + j * .12, p = [-.03, -.022, .022, .03].map((e, i) => on(Math.PI * .62 + e, b, i % 3 ? 1.6 : .4)); for (let i = 0; i < 3; i++) S.bar(p[i], p[i + 1], .06, { color: 0xc98a2c, seg: 3 }); S.add(new THREE.OctahedronGeometry(.2), { color: RED, glow: 3, at: on(Math.PI * .62 + .03, b, 1) }); }
    for (let k = 0; k < 9; k++) { const a = Math.PI * (.4 + .13 * k), b = .2 + (k * 5 % 4) * .17; S.beam(on(a, b, .05), on(a, b + .12, .05), 2.6, .3, { color: k % 3 ? 0x8a867c : 0x6f5a4a, glow: .12 }); }
  };
  const eyes = observatories(K, [{ ...big, r: 58, yaw: face(.55, .85) }, { ...mid, r: 31, yaw: face(.9, .3) }, { ...small, r: 20, yaw: face(.2, .9) }], { elev: .85, wash: .25, ribs: 3, ribColor: 0x7c7d80, kind: 0, period: 22, turn: 1.5, drift: .012, trim });
  for (const s of [big, mid, small]) K.beacon(new V(s.c.x, s.top + 2, s.c.z), RED, { size: 1.4, mode: 'pulse', rate: .2 });

  const ear = [X - 150, Z + 18];
  dish(K, K, ...ear, 54, { part: 'rail' });
  const EAR = 54 * 1.05, mount = K.part(S => dish(K, S, 0, 0, 54, { part: 'mount', y: 0 })), pan = K.part(S => dish(K, S, 0, 0, 54, { part: 'face', y: -EAR, elev: 0 }));
  mount.position.set(ear[0], at(...ear), ear[1]); pan.position.set(ear[0], at(...ear) + EAR, ear[1]); pan.rotation.order = 'YXZ';

  // ---------- the field of small mirrors ----------

  // Nine little domes ride three rails. Pipes carry their light to one hut, where it adds up to a single great eye.

  const H0 = [X + 8, Z + 100], buds = [];
  K.drum(H0[0], Y - 1, H0[1], 11, 10, 7, { seg: 8, color: WHITE, kind: 4 }); flood(K, Y, 7, .3); K.drum(H0[0], Y + 3, H0[1], 10.7, 10.6, 1.2, { seg: 8, open: true, ...red(1.2) });
  K.dome(H0[0], H0[1], 8, { type: 'rib', y: Y + 5.4, ribs: 8 });
  for (const [dx, dz] of [[-86, 72], [96, 56], [10, -66]]) {
    const e = [H0[0] + dx, H0[1] + dz], L = Math.hypot(dx, dz), n = [-dz / L, dx / L];
    const side = (k, h) => [H0, e].map(([x, z]) => new V(x + n[0] * k, at(x, z) + h, z + n[1] * k));
    K.tube([H0, e], 1.1, { nodes: false, band: 0, rib: 6 });
    for (const k of [-4.5, 4.5]) { K.beam(...side(k, .35), .6, .7, rail); K.beam(...side(k * 1.5, .3), .3, .3, red(1.3)); }
    for (const t of [.34, .66, .98]) {
      const x = H0[0] + dx * t, z = H0[1] + dz * t, y = at(x, z);
      K.box(x, y + .9, z, 11, 1.2, 9, { color: STEEL, kind: 2, yaw: face(dx, dz) });
      K.drum(x, y + 2, z, 4.4, 4.4, 5, { seg: 14, color: WHITE, kind: 4 });
      buds.push({ ...scope(K, near, x, y + 2.2, z, 4.6, { h: 4, part: 'base', wash: .4 }), r: 4.6, yaw: face(.4, .8), phase: buds.length * .05 });
      K.pool(x, z, 24, .5, GLOW);
    }
  }

  const field = observatories(K, buds, { period: 16, turn: 1.1, shutters: false, nod: .5, elev: .9, wash: .4, kind: 0 });

  // ---------- the summit's edge ----------

  // A wall holds the leveled ground on the side that faces Heinlein, with red lamps under its coping.

  const W0 = -1.25, W1 = 1.5, NW = 36, rim = a => 207 + 5 * Math.sin(a * 5), edge = (a, d = 0) => [X + Math.sin(a) * (rim(a) + d), Z + Math.cos(a) * (rim(a) + d)], STONE = { color: 0xb4aea2, kind: 4 };
  for (let i = 0; i < NW; i++) {
    const a = lerp(W0, W1, i / NW), b = lerp(W0, W1, (i + 1) / NW), A = edge(a), B = edge(b), foot = Math.min(at(...edge(a, 8)), at(...edge(b, 8))) - 3, top = Y + 1.6, h = top - foot, mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2, L = Math.hypot(B[0] - A[0], B[1] - A[1]), yaw = face(mx - X, mz - Z);
    K.box(mx, foot, mz, L + 1.2, h, 4, { ...STONE, yaw }); flood(K, foot, h, .1);
    K.box(mx, top + .1, mz, L + 1.6, .7, 5.6, { color: STEEL, kind: 2, yaw });
    const o = edge((a + b) / 2, 2.35), p = edge(a, 4);
    K.box(o[0], top - 1.2, o[1], L * .8, .4, .5, { ...red(2), yaw });
    K.beam(new V(p[0], foot - 1, p[1]), new V(A[0], top - 1.6, A[1]), 1.6, 3.6, STONE);
    if (i % 3 === 1) K.pool(...edge(a, 18), 44, .4, GLOW);
    await K.rest();
    near.bar(new V(A[0], top + 2.4, A[1]), new V(B[0], top + 2.4, B[1]), .08, { ...rail, px: .8, seg: 4 }); near.bar(new V(A[0], top + .7, A[1]), new V(A[0], top + 2.4, A[1]), .08, { ...rail, px: .8, seg: 4 });
  }

  // ---------- crew habitat ----------

  // Three round decks hang over the brink on struts. Red blinds cover their windows.

  const HA = -.42, hx = X + Math.sin(HA) * 212, hz = Z + Math.cos(HA) * 212;
  for (const [r, y, f] of [[24, -7, 0], [29, 0, 5], [21, 7, -3]]) {
    const x = hx + Math.sin(HA) * f, z = hz + Math.cos(HA) * f, b = Y + 3 + y;
    K.drum(x, b, z, r * .9, r, 1.8, { seg: 40, color: WHITE, kind: 4 });
    K.drum(x, b + 1.6, z, r - 1.6, r - 1.6, 4, { seg: 40, open: true, color: 0xff4a24, glow: .7 });
    K.drum(x, b + 5.4, z, r + .8, r * .93, 1.5, { seg: 40, color: WHITE, kind: 4 });
    for (let k = 0; k < 30; k++) { const a = k / 30 * TAU; K.box(x + Math.sin(a) * (r - .9), b + 1.6, z + Math.cos(a) * (r - .9), .5, 4, 1.2, { color: WHITE, kind: 4, yaw: face(Math.sin(a), Math.cos(a)) }); }
  }
  K.dome(hx - Math.sin(HA) * 3, hz - Math.cos(HA) * 3, 13, { y: Y + 16.6, type: 'rib', ribs: 10 });
  for (let k = -2; k <= 2; k++) { const a = HA + k * .055, f = [X + Math.sin(a) * 214, Z + Math.cos(a) * 214]; K.beam(new V(f[0], at(...f) - 4, f[1]), new V(X + Math.sin(a) * 226, Y - 3, Z + Math.cos(a) * 226), 1.6, 1.6, rail); }
  K.lattice(new V(hx - 20, Y + 1, hz - 22), new V(hx - 20, Y + 44, hz - 22), { w: 2.4, r: .16, color: 0xd6d2c8 }); K.beacon(new V(hx - 20, Y + 45, hz - 22), RED, { size: 1.2, mode: 'blink', rate: .5 });
  K.pool(hx + Math.sin(HA) * 46, hz + Math.cos(HA) * 46, 100, .45, GLOW);
  const walk = (r, ...p) => K.tube(p.map(([a, b]) => [X + a, Z + b]), r, { bandColor: RED, band: .9, nodes: p.length > 2 });
  walk(2.4, [hx + 16 - X, hz - 26 - Z], [-64, 96], [-40, 18]); walk(2.4, [62, -80], [84, -83]); walk(2.4, [132, -62], [160, -34]); walk(2, [-118, 6], [-86, -20]);

  // Between shifts the bioroids stand in lit alcoves along the workshop wall. Three are out on the plateau.

  for (let k = 0; k < 12; k++) {
    const a = .02 + k * .075, yaw = face(Math.sin(a), Math.cos(a)), o = g(a, 90), b = g(a, 88.4), l = g(a, 89.4);
    K.box(b.x, Y + .2, b.z, 5, 8.4, 1.4, { color: STEEL, kind: 2, yaw }); K.box(l.x, Y + 1, l.z, 3.6, 6.6, .4, { color: RED, glow: .9, yaw });
    if (k % 5 !== 3) figure(near, K, o.x, Y + .5, o.z, yaw, { s: 2.2, glow: .2 });
  }
  for (const [x, z, a] of [[ear[0] + 40, ear[1] + 26, 2.2], [H0[0] + 40, H0[1] + 14, .6], [X + 60, Z + 30, 1.4]]) figure(near, K, x, at(x, z), z, a, { s: 2, arms: 1, glow: .2 });

  // The mirror shop: a spare eye of 37 hexagons lies on its cradle to be cleaned, under a rail crane.

  const MS = [X + 118, Z + 42], seat = at(...MS);
  K.drum(MS[0], seat - 1, MS[1], 30, 29, 1.8, { seg: 40, color: HUE.pad, kind: 2 }); K.drum(MS[0], seat + .8, MS[1], 9, 21, 3.6, { seg: 12, color: STEEL, kind: 2 });
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
    if (Math.abs(i + j) > 3) continue;
    const dx = (i + j / 2) * 6.3, dz = j * 5.46, r2 = dx * dx + dz * dz; K.drum(MS[0] + dx, seat + 4.6 + r2 * .008, MS[1] + dz, 3.45, 3.45, .5, { seg: 6, color: 0xc9b06a, gloss: 1, glow: (i * 5 + j * 3 + 40) % 7 ? .16 : .4 });
  }
  for (const e of [-1, 1]) for (const f of [-1, 1]) K.beam(new V(MS[0] + e * 26, seat, MS[1] + f * 9), new V(MS[0] + e * 25, seat + 20, MS[1]), 1.2, 1.2, { color: STEEL, kind: 2 });
  K.beam(new V(MS[0] - 27, seat + 20.6, MS[1]), new V(MS[0] + 27, seat + 20.6, MS[1]), 2.4, 2.4, { color: 0xc98a2c, kind: 2 }); K.box(MS[0] + 6, seat + 16, MS[1], 4, 4, 4, { color: STEEL, kind: 2 }); K.box(MS[0], seat + 18.6, MS[1], 40, .5, 1, { color: RED, glow: 2 });
  for (const a of [.5, 2.4, 4.4]) figure(near, K, MS[0] + Math.sin(a) * 24.5, seat + .8, MS[1] + Math.cos(a) * 24.5, face(-Math.sin(a), -Math.cos(a)), { s: 2, arms: 1, glow: .25 });
  K.pool(...MS, 70, .6, GLOW);

  // Plant between the domes: cold tanks for the detectors, cable trays, crates and a rover with its bed full of brushes.

  for (let k = 0; k < 5; k++) { const x = X + 66 + k * 9, z = Z - 128 + k * 2.5, y = at(x, z); K.drum(x, y - 1, z, 3.4, 3.4, 13, { seg: 16, color: k % 2 ? WHITE : 0x8d8a83, kind: 4 }); K.add(new THREE.SphereGeometry(3.4, 16, 6, 0, TAU, 0, Math.PI / 2), { color: STEEL, gloss: .6, at: [x, y + 12, z] }); K.drum(x, y + 8, z, 3.5, 3.5, .5, { seg: 16, open: true, ...red(1.4) }); near.bar(new V(x, y + 4, z + 3), new V(x + 9, y + 4, z + 5.5), .3, rail); }
  const tray = (...p) => { for (let i = 0; i < p.length - 1; i++) { const [a, b] = [p[i], p[i + 1]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9), f = k => { const x = X + lerp(a[0], b[0], k / n), z = Z + lerp(a[1], b[1], k / n); return new V(x, at(x, z) + 1.1, z); }; for (let k = 0; k < n; k++) { near.beam(f(k), f(k + 1), 1.7, .25, rail); for (const e of [-.5, 0, .5]) near.bar(f(k).add(new V(e, .3, 0)), f(k + 1).add(new V(e, .3, 0)), .16, { color: [0x7a2c22, 0x25272b, 0x8a6a2a][e * 2 + 1], seg: 4 }); const q = f(k); near.box(q.x, q.y - 1.6, q.z, .4, 1.6, .4, { color: STEEL }); if (k % 3 === 0) near.box(q.x + 1.1, q.y - .1, q.z, .3, .3, .3, { color: RED, glow: 3 }); } } };
  tray([-122, 26], [-96, 10], [-84, -34]); tray([18, 90], [30, 40], [28, 4]); tray([110, 30], [96, -10], [78, -36]); tray([98, -100], [82, -108]);
  for (let i = 0; i < 22; i++) { const a = rnd() * TAU, r = 6 + rnd() * 12, [cx, cz] = [[74, 26], [-60, 60], [150, -60]][i % 3], x = X + cx + Math.sin(a) * r, z = Z + cz + Math.cos(a) * r, w = 1.4 + rnd() * 2; near.box(x, at(x, z) - .1, z, w, w * .8, w * 1.4, { color: [0x8a4a32, 0xa9a59c, 0x5d6f7c][i % 3], kind: 2, yaw: rnd() * 3 }); }
  for (const [dx, dz, a] of [[-104, 70, .6], [84, 6, 2.4]]) { const x = X + dx, z = Z + dz, y = at(x, z), q = (f, s) => [x - Math.sin(a) * f + Math.cos(a) * s, z + Math.cos(a) * f + Math.sin(a) * s], bx = (f, s, h, w, t, d, o) => near.box(q(f, s)[0], y + h, q(f, s)[1], w, t, d, { yaw: a, ...o }); bx(0, 0, 1.5, 4, 1, 9, { color: STEEL, kind: 2 }); bx(2.6, 0, 2.5, 3.8, 2.8, 3.6, { color: WHITE, gloss: .4 }); bx(4.45, 0, 3.5, 3.2, 1.3, .2, { color: RED, glow: 1 }); for (const f of [-3.2, 0, 3.2]) for (const s of [-1, 1]) near.bar(new V(q(f, s * 1.9)[0], y + 1.2, q(f, s * 1.9)[1]), new V(q(f, s * 2.6)[0], y + 1.2, q(f, s * 2.6)[1]), 1.2, { color: 0x25272b, seg: 12, open: false }); }

  // Red lamp pools: the domes' feet, the paths and the dish.

  for (const [x, z, r, k] of [[16, 26, 95, 1.5], [76, -32, 80, 1.3], [126, -44, 70, 1.4], [178, 10, 56, 1.4], [-142, 48, 95, 1.4], [-94, -16, 80, 1.2], [8, 100, 60, 1]]) K.pool(X + x, Z + z, r * 1.25, k * .36, GLOW);

  // ---------- the cable car ----------

  const CA = .39, along = r => [X + Math.sin(CA) * r, Z + Math.cos(CA) * r], cs = new V(Math.cos(CA), 0, -Math.sin(CA)), cy = face(Math.sin(CA), Math.cos(CA)), TOP = 222, END = 2350, LOW = END - 18, HALF = 7, foot = along(END), floor = at(...along(LOW - 30));
  const stops = [[TOP, Y + 15.2], ...[440, 760, 1120, 1520, 1960].map(r => [r, at(...along(r)) + 42]), [LOW, floor + 15.2]];

  // Each tower grows until the rope clears the slope by 14 m.

  const rope = r => { let i = 0; while (i < stops.length - 2 && r > stops[i + 1][0]) i++; const [r0, y0] = stops[i], [r1, y1] = stops[i + 1], k = (r - r0) / (r1 - r0); return lerp(y0, y1, k) - (r1 - r0) * .16 * k * (1 - k); };
  for (let n = 0; n < 60; n++) for (let i = 0; i < stops.length - 1; i++) for (let k = .1; k < 1; k += .1) {
    const r = lerp(stops[i][0], stops[i + 1][0], k);
    if (r > 270 && r < END - 60 && rope(r) < at(...along(r)) + 14) { if (i > 0) stops[i][1] += 2; if (i < stops.length - 2) stops[i + 1][1] += 2; }
  }
  const line = (r, e) => { const [x, z] = along(r); return new V(x, rope(r), z).addScaledVector(cs, e * HALF); };
  for (const e of [-1, 1]) for (let i = 0; i < stops.length - 1; i++) for (let k = 0; k < 9; k++) K.bar(line(lerp(stops[i][0], stops[i + 1][0], k / 9), e), line(lerp(stops[i][0], stops[i + 1][0], (k + 1) / 9), e), .16, { color: 0xb8bcc0, glow: .25, gloss: .6, px: 1.1, seg: 4 });
  const LEGS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  stops.slice(1, -1).forEach(([r, h], i) => {
    const [x, z] = along(r), y0 = at(x, z), hh = h - y0, wide = 7 + hh * .03, q = ([sx, sz], y, w) => new V(x + Math.sin(CA) * sz * w, y, z + Math.cos(CA) * sz * w).addScaledVector(cs, sx * w), lv = Math.max(3, Math.round(hh / 12));
    for (const l of LEGS) { K.beam(q(l, y0 - 8, wide), q(l, h + 1, 1.8), 1.3, 1.3, { color: WHITE, kind: 2 }); flood(K, y0, 20, .3); }
    for (let j = 1; j < lv; j++) { const w = lerp(wide, 1.8, j / lv), y = lerp(y0, h, j / lv); LEGS.forEach((l, n) => K.beam(q(l, y, w), q(LEGS[(n + 1) % 4], y, w), .6, .6, rail)); }
    K.beam(new V(x, h + 2, z).addScaledVector(cs, -10), new V(x, h + 2, z).addScaledVector(cs, 10), 2, 2.4, { color: WHITE, kind: 2 });
    for (const e of [-1, 1]) { K.box(x + cs.x * HALF * e, h - .9, z + cs.z * HALF * e, 1.2, 1.8, 9, { color: STEEL, kind: 2, yaw: cy }); K.beacon(new V(x + cs.x * 10 * e, h + 4.4, z + cs.z * 10 * e), HUE.ruby, { size: 1.6, mode: 'chase', rate: .3, phase: i / 5 }); }
    K.pool(x, z, 90, .4, GLOW);
  });

  // Both stations: a vaulted hall the ropes run into, with their great wheel inside. dir is the side the ropes leave.

  const end = (r, dir, y) => {
    const lamp = dir > 0 ? RED : WARM, [x, z] = along(r), q = (f, s, h) => new V(x + Math.sin(CA) * f * dir, y + h, z + Math.cos(CA) * f * dir).addScaledVector(cs, s), bx = (f, s, h, w, t, d, o) => { const p = q(f, s, h); K.box(p.x, p.y, p.z, w, t, d, { yaw: cy, ...o }); };
    bx(-14, 0, -20, 30, 22, 38, STONE);
    for (const s of [-1, 1]) { bx(-14, s * 13.6, 2.1, 2.4, 17, 34, { color: WHITE, kind: 4 }); for (let i = 0; i < 6; i++) bx(-28 + i * 5.6, s * 14.9, 8, .3, 3.2, 3.4, { color: lamp, glow: i % 3 ? .9 : .4 }); bx(-14, s * 3.4, 2.2, .3, .3, 32, { color: lamp, glow: 2 }); }
    for (let i = 0; i < 7; i++) { const p = k => q(-31 + i * 5.8, Math.cos(k / 8 * Math.PI) * 15, 18.6 + Math.sin(k / 8 * Math.PI) * 6); for (let k = 0; k < 8; k++) K.beam(p(k), p(k + 1), 5.9, .8, { color: i % 2 ? WHITE : 0xc9c6bd, kind: 2, gloss: .3 }); }
    bx(-31.4, 0, 2.1, 26, 19, 1, { color: 0x5a3a20, glow: .5 });
    const c = q(-16, 0, 14.6); K.add(new THREE.CylinderGeometry(HALF, HALF, 1, 32), { ...rail, at: c }); K.bar(c, c.clone().add(new V(0, 9, 0)), 1.2, rail);
    for (const f of [-26, -14, -2]) bx(f, 0, 18, 16, .4, 1.2, { color: lamp, glow: 2 });
    K.pool(q(26, 0, 0).x, q(26, 0, 0).z, 80, .7, dir > 0 ? GLOW : undefined);
  };
  end(TOP, 1, Y + .6); end(LOW, -1, floor + .6);

  // The foot: the stop of the line from Heinlein (city.js ends it at foot(-4, 2416)), freight pads, stacked containers and a store dome.

  const beside = (d, r = END) => { const [x, z] = along(r); return [x + cs.x * d, z + cs.z * d]; }, dome = beside(58);
  station(K, ...beside(26, END + 65), -cs.x, -cs.z);
  K.tube([along(END + 18), along(END + 54)], 3, { nodes: false, windows: true });
  const flat = ([x, z], r) => Math.max(...Array.from({ length: 12 }, (_, i) => at(x + Math.cos(i / 12 * TAU) * r, z + Math.sin(i / 12 * TAU) * r)));
  K.drum(dome[0], flat(dome, 20) - 26, dome[1], 27, 24, 26, { seg: 40, ...STONE }); K.dome(...dome, 22, { ring: 1.4, win: .8, locks: 2, yaw: .4, y: flat(dome, 20) - .2 }); K.tube([beside(18), dome], 2.2, { nodes: false });
  for (const [p, r, s] of [[beside(-116, END - 6), 30, 2.2], [beside(4, END + 150), 34, 2.6], [beside(112, END + 62), 22, 0]]) {
    const h = flat(p, r); K.drum(p[0], h - 34, p[1], r * 1.3, r * 1.05, 34, { seg: 40, ...STONE }); flood(K, h - 20, 20, .12);
    const y = K.pad(...p, r, { mark: 'cross', light: 'emerald', y: h - .2 });
    if (s) hopper(K, K, p[0], y, p[1], cy + .5, { s, trim: RED });
    K.pool(...p, r * 2.2, .8);
  }
  const yard = beside(-46, END + 6), yh = flat(yard, 18); K.box(yard[0], yh - 24, yard[1], 42, 24.4, 40, { ...STONE, yaw: cy });
  for (let i = 0; i < 12; i++) { const p = beside(-59 + (i % 4) * 8.4, END - 8 + (i / 4 | 0) * 13.6); K.box(p[0], yh + .3, p[1], 5.6, 5.6 + (i * 7 % 3) * 5.6, 12.4, { color: [0xc9c4b8, 0x8a4a32, 0x5d6f7c][i % 3], kind: 2, yaw: cy }); }
  K.pool(...foot, 140, .7); K.pool(...dome, 60, 1);

  // Cabins circulate, up on one rope and down on the other.

  const N = 14, cars = K.copies(S => {
    S.box(0, -11, 0, 5.2, 5.4, 9.4, { color: WHITE, kind: 2, gloss: .4 });
    S.box(0, -9, 0, 5.5, 2, 8, { color: WARM, glow: 1.6 }); S.box(0, -8.9, 0, 4.2, 1.8, 9.8, { color: WARM, glow: 1.6 });
    for (const x of [-1, 1]) for (const z of [-2.6, 0, 2.6]) S.box(x * 2.72, -9.1, z, .3, 2.2, .5, { color: WHITE });
    S.box(0, -5.4, 0, 5.8, .5, 10, { color: STEEL }); S.box(0, -4.8, 0, .7, 5, .9, rail); S.box(0, -.4, 0, .9, 1, 5, rail);
    S.box(0, -11.5, 0, 1.6, .4, 5, { color: RED, glow: 2.4 });
  }, Array.from({ length: N }, () => new THREE.Matrix4()), { moving: true });
  // Bioroids go out with a brush and a red lamp to the dish, the mirrors and the domes.

  const go = (...p) => p.map(([x, z]) => new V(X + x, at(X + x, Z + z), Z + z)), dust = strollers(K, [
    { at: go([-6, 14], [-60, 34], [-106, 32], [-112, 6]), v: 1.7 }, { at: go([4, 16], [-40, 52], [-112, 58]), v: 1.5, phase: .8 }, { at: go([20, 14], [40, 60], [56, 118]), v: 1.6, phase: .4 },
    { at: go([60, -16], [104, -36], [150, -42], [168, 8]), v: 1.8, phase: 1.3 }, { at: go([10, 88], [-24, 92], [-60, 160]), v: 1.4, phase: .2 }, { at: go([146, 60], [120, 84], [40, 80]), v: 1.6, phase: 1.6 },
  ], { s: 2, trim: RED, arms: 1, dist: 1500, extra: S => { S.box(.5, 2.2, 1.1, .4, .6, .4, { color: RED, glow: 6 }); S.bar(new V(-.5, 1, .8), new V(-.5, 4.6, 1.2), .07, { color: STEEL }); S.box(-.5, 4.5, 1.2, 1.2, .5, .3, { color: 0xd8c9a0 }); } });

  await K.rest();

  // The great dome steadies its mirror on a guide star, a thin beam it lights itself. INVENTED.

  const guide = haze(K); guide.grid(8, 24, (u, v) => new V(Math.cos(u * TAU) * 1.1, Math.sin(u * TAU) * 1.1, 30 + v * v * 1500), 0xff7a3a, (u, v) => .8 * (1 - v) ** 1.6, { soft: 1, beat: [0, .55, .6] }); guide.grid(14, 16, (u, v) => new V(Math.cos(u * TAU) * (3 + v * 5), Math.sin(u * TAU) * (3 + v * 5), 30 + v * 700), 0xff6a2a, (u, v) => .13 * (1 - v) ** 1.4, { soft: 1, beat: [.2, .55, .5] });
  const ray = guide.mesh(); ray.position.copy(big.c); ray.rotation.order = 'YXZ'; ray.frustumCulled = false;

  // Each cabin drops a lamp's light on the slope below it.

  const drop = haze(K); drop.grid(20, 4, (u, v) => new V(Math.cos(u * TAU) * v * 15, 0, Math.sin(u * TAU) * v * 19), 0xffb070, (u, v) => .42 * (1 - v) ** 1.5); drop.grid(12, 6, (u, v) => new V(Math.cos(u * TAU) * (1 + v * 9), 26 - v * 24, Math.sin(u * TAU) * (1.6 + v * 11)), 0xffb070, (u, v) => .05 * (1 - v), { soft: 1 });
  const pool = drop.mesh(K.group, N);

  const P0 = (x, z) => new V(x, at(x, z) + 1.6, z);

  // Dust shines where it drifts through the guide beam, and light from the nine small mirrors runs down the pipes to the hut.

  const ends = [[-86, 72], [96, 56], [10, -66]], flash = ends.map(([dx, dz]) => ({ p0: P0(H0[0] + dx * .98, H0[1] + dz * .98), p1: P0(H0[0] + dx * .1, H0[1] + dz * .1) }));
  const PULSE = 5, pulseM = K.copies(S => { S.add(new THREE.SphereGeometry(1.7, 10, 6).scale(1, .8, 2.6), { color: 0xffc27a, glow: 3.4 }); }, Array.from({ length: flash.length * PULSE }, () => new THREE.Matrix4()), { moving: true });
  const specks = []; for (let i = 0; i < 46; i++) specks.push({ s: rnd(), a: rnd() * TAU, r: .5 + rnd() * 5, v: .012 + rnd() * .02 });
  const speckM = K.copies(S => S.add(new THREE.OctahedronGeometry(.62), { color: 0xffb27a, glow: 3.2 }), specks.map(() => new THREE.Matrix4()), { moving: true });

  // The rim lamps blink one after another, so a red point runs round the plateau. The paths' lamps run toward the domes.

  for (let i = 0; i < 40; i++) { const a = lerp(W0, W1, i / 39), p = edge(a, .4); K.beacon(new V(p[0], Y + 4.4, p[1]), RED, { size: 1.5, mode: 'chase', rate: .22, phase: i / 40 * 2 }); }
  const lane = (n, ...p) => { for (let j = 0; j < p.length - 1; j++) for (let i = 0; i < n; i++) for (const e of [-1, 1]) { const u = i / n, dx = p[j + 1][0] - p[j][0], dz = p[j + 1][1] - p[j][1], L = Math.hypot(dx, dz), x = X + p[j][0] + dx * u - dz / L * 2.6 * e, z = Z + p[j][1] + dz * u + dx / L * 2.6 * e; near.bar(new V(x, at(x, z) - .4, z), new V(x, at(x, z) + 1, z), .1, { color: STEEL, seg: 4 }); K.beacon(new V(x, at(x, z) + 1.2, z), RED, { size: .8, mode: 'chase', rate: .5, phase: (i + j * n) / (n * (p.length - 1)) * 1.5, gone: 2200 }); } };
  const paths = [[[60, 178], [24, 118], [10, 40], [-6, 20]], [[-6, 20], [-60, 36], [-104, 34]], [[10, 40], [62, 6], [104, -30]], [[-60, 36], [-74, 110], [-72, 168]]];
  paths.forEach((p, i) => lane(i === 0 ? 7 : 6, ...p));

  // Boots and sleds have worn the paths pale. Trenches hold the cables, their covers off where a crew works.

  for (const p of paths) for (let j = 0; j < p.length - 1; j++) { const [a, b] = [p[j], p[j + 1]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6), q = (k, h) => { const x = X + lerp(a[0], b[0], k / n), z = Z + lerp(a[1], b[1], k / n); return new V(x, at(x, z) + h, z); }; for (let k = 0; k < n; k++) K.beam(q(k, -.02), q(k + 1, -.02), 3.6 + (k * 7 % 5) * .22, .3, { color: 0xa39c90, kind: 10 }); }
  for (const [a, b] of [[[-30, -2], [-34, 74]], [[34, 34], [92, 48]], [[-96, 56], [-40, 92]]]) { const n = 12, q = (k, s, h) => { const x = X + lerp(a[0], b[0], k / n), z = Z + lerp(a[1], b[1], k / n), L = Math.hypot(b[0] - a[0], b[1] - a[1]); return new V(x - (b[1] - a[1]) / L * s, at(x, z) + h, z + (b[0] - a[0]) / L * s); }; for (let k = 0; k < n; k++) { for (const s of [-1.5, 1.5]) K.beam(q(k, s, .2), q(k + 1, s, .2), .5, .7, { color: 0x8d8a83, kind: 4 }); K.beam(q(k, 0, .05), q(k + 1, 0, .05), 2.4, .2, { color: 0x17181b }); if (k > 3 && k < 7) for (const s of [-.6, 0, .6]) near.bar(q(k, s, .4), q(k + 1, s, .4), .2, { color: [0x9a3a2a, 0x3a3d42, 0xa8822e][Math.round(s / .6) + 1], seg: 5 }); else near.beam(q(k + .08, 0, .5), q(k + .92, 0, .5), 3, .25, { color: 0x6f7376, kind: 2 }); } }

  // Antenna masts with guy wires, a sled of crates, cable drums and swept heaps.

  for (const [dx, dz, h] of [[-176, -40, 46], [-60, -150, 58], [196, 40, 40], [40, 168, 28]]) { const x = X + dx, z = Z + dz, y = at(x, z); K.lattice(new V(x, y - 1, z), new V(x, y + h, z), { w: 1.8, r: .14, px: .8, color: 0xb0aca2 }); for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + dx, gx = x + Math.sin(a) * h * .45, gz = z + Math.cos(a) * h * .45; K.bar(new V(x, y + h * .85, z), new V(gx, at(gx, gz), gz), .06, { color: 0xb8bcc0, px: .7, seg: 3 }); K.box(gx, at(gx, gz) - .4, gz, 1.6, 1.4, 1.6, { color: 0x8d8a83, kind: 4 }); } for (const f of [.4, .62, .84]) K.box(x, y + h * f, z, 5, .3, .3, { color: STEEL, yaw: f * 7 }); K.beacon(new V(x, y + h + .6, z), RED, { size: 1.3, mode: 'blink', rate: .45, phase: h / 60 }); }
  { const x = X - 26, z = Z + 66, y = at(x, z); K.box(x, y + .5, z, 4, .5, 9, { color: STEEL, kind: 2, yaw: .5 }); for (const s of [-1, 1]) K.box(x + s * 1.8 * Math.cos(.5), y - .1, z + s * 1.8 * Math.sin(.5), .4, .7, 10, { color: 0xc98a2c, yaw: .5 }); for (let k = 0; k < 4; k++) K.box(x + (k % 2 - .5) * 1.7, y + 1, z + (k > 1 ? 2 : -2), 1.6, 1.5 + k % 3 * .4, 2.6, { color: [0x8a4a32, 0xa9a59c, 0x5d6f7c, 0xc9a24a][k], kind: 2, yaw: .5 }); }
  for (const [dx, dz] of [[-44, 80], [70, 60], [-120, 74], [30, 26]]) { const x = X + dx, z = Z + dz, y = at(x, z); for (const s of [-1, 1]) K.add(new THREE.CylinderGeometry(2.4, 2.4, .3, 16).rotateZ(Math.PI / 2), { color: 0x8a5a32, kind: 2, at: [x + s * 1.2, y + 2.3, z] }); K.add(new THREE.CylinderGeometry(1.7, 1.7, 2.2, 12).rotateZ(Math.PI / 2), { color: 0x23252a, at: [x, y + 2.3, z] }); }
  for (const [dx, dz, r] of [[-150, 88, 9], [116, 96, 7], [186, -76, 8]]) heap(K, X + dx, Z + dz, r, r * .34, 0x8a857b);
  const crews = [[-32, 34, .4], [-35, 40, 2.6], [58, 41, 1.2], [62, 45, 4], [-70, 72, .8], [-66, 78, 3.4], [-22, 62, 5]];
  for (const [dx, dz, a] of crews) { const x = X + dx, z = Z + dz; figure(near, K, x, at(x, z), z, a, { s: 2, arms: dx % 2 ? 1 : 0, glow: .25, trim: RED }); K.beacon(new V(x + .6, at(x, z) + 3.2, z), RED, { size: .9, mode: 'steady', gone: 1800 }); }

  // Work light: a red lamp by each trench, and a cutter's sparks at the dish's foot.

  const cut = new V(ear[0] + 30, at(ear[0] + 30, ear[1] + 12) + 5, ear[1] + 12);
  const sparks = [glows(K, [{ p: cut, r: 6, rgb: [3, 1.5, .7], mode: 'spark', period: 2.4 }, ...crews.map(([dx, dz], i) => ({ p: new V(X + dx, Y + 2, Z + dz), r: 9, rgb: [.75, .13, .06], flat: true, mode: 'breathe', period: 5, phase: i * .7 }))]), embers(K, Array.from({ length: 16 }, () => { const a = rnd() * TAU, v = .6 + rnd() * 2.4; return { p: cut, v: [Math.cos(a) * v, rnd() * 2, Math.sin(a) * v], period: 2.4, phase: -rnd() * .9, life: 1.2 + rnd(), size: .22, rgb: [3.4, 1.5, .5] }; }))];

  const m = new THREE.Matrix4(), RUN = LOW - TOP, spot = new V(), axis = new V(), way = new V(), side = new V(), size = new V(), turnQ = new THREE.Quaternion(), fwd = new V(0, 0, 1);
  const update = (t, dt, cam, d = 0) => {
    eyes.update(t); field.update(t); dust(t, d);
    const close = d < 2600;
    pulseM.visible = speckM.visible = close; for (const s of sparks) s.visible = close;
    if (close) {
      flash.forEach((f, i) => { way.subVectors(f.p1, f.p0).normalize(); turnQ.setFromUnitVectors(fwd, way); for (let k = 0; k < PULSE; k++) { const u = ((t * .16 + k / PULSE + i * .07) % 1 + 1) % 1; pulseM.setMatrixAt(i * PULSE + k, m.compose(spot.lerpVectors(f.p0, f.p1, u), turnQ, size.setScalar(Math.min(1, 6 * u, 12 * (1 - u))))); } });
      pulseM.instanceMatrix.needsUpdate = true;
      const b = -eyes.yaw(0, t); axis.set(Math.sin(b) * -Math.sin(-.85) , Math.cos(-.85), Math.cos(b) * -Math.sin(-.85)).multiply(size.set(-1, 1, -1)); side.set(Math.cos(b), 0, -Math.sin(b));
      specks.forEach((s, i) => { const u = (s.s + t * s.v) % 1, h = 50 + u * 560; spot.copy(big.c).addScaledVector(axis, h).addScaledVector(side, Math.cos(s.a + t * .3) * s.r); spot.y += Math.sin(s.a + t * .2) * s.r; speckM.setMatrixAt(i, m.makeScale(1, 1, 1).scale(size.setScalar(Math.sin(u * Math.PI) * (.5 + .5 * Math.sin(t * 2 + s.a * 9)) + .15)).setPosition(spot)); });
      speckM.instanceMatrix.needsUpdate = true;
    }
    ray.rotation.set(-.85, -eyes.yaw(0, t), 0);

    // The dish slews to a source, then tracks it slowly.

    const k = t / 24, n = Math.floor(k), f = THREE.MathUtils.smootherstep(k - n, 0, .62), aim = (i, a, b) => a + b * Math.sin(i * 2.4 + a), yaw = lerp(aim(n, .6, .9), aim(n + 1, .6, .9), f) + .04 * (k - n), up = lerp(aim(n, .8, .45), aim(n + 1, .8, .45), f);
    mount.rotation.y = pan.rotation.y = -yaw - face(.5, .75); pan.rotation.x = -up;
    for (let i = 0; i < N; i++) { const u = (i / N * 2 + t * 15 / RUN) % 2, up = u > 1; const r = TOP + RUN * (up ? 2 - u : u), q = line(r, up ? 1 : -1); cars.setMatrixAt(i, m.makeRotationY(-cy).setPosition(q)); pool.setMatrixAt(i, m.makeRotationY(-cy).setPosition(q.x, Math.max(at(q.x, q.z) + .5, r < TOP + 24 ? Y - 40 : -1e4), q.z)); }
    pool.instanceMatrix.needsUpdate = true;
    cars.instanceMatrix.needsUpdate = true;
  };
  update(0);
  return { update };
}
