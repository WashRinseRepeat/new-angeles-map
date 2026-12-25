// Catchwater. The port. Shapes, names and text are INVENTED.
//
// Berth frame: u to the right, h up, v toward the arriving ferry. All berths are turned the same way, so the row
// stands in echelon. Heights in a berth count from the ground at its center.

import { ferryShip } from '../ferry.js';

export const site = { x: 0, z: 4400, accent: 0xf26a1b };

// The turn of the berths, the height of a cradle's deck when it is up and when it is down, and the ferry's middle
// over the deck.

const YAW = 34 * Math.PI / 180, HIGH = 52.4, LOW = 22.4, RIDE = 55.6;

// What each berth holds: u up, d down, m moving, s a ship.

const STATE = ['ds', 'u', 'ms', 'u', 'd', 'ms'], LANDING = 2, WORKING = 5;

// Strokes of the stenciled numbers, on a grid 2 wide and 4 high: x, y, w, h.

const T = [0, 1.75, 2, .5], M = [0, 0, 2, .5], B = [0, -1.75, 2, .5], TL = [-.8, .87, .46, 1.05], TR = [.8, .87, .46, 1.05], BL = [-.8, -.87, .46, 1.05], BR = [.8, -.87, .46, 1.05];
const DIGIT = [[[0, .3, .5, 3.4], [-.55, 1.5, .5, .5], B], [T, TR, M, BL, B], [T, TR, M, BR, B], [TL, TR, M, BR, [.8, -1.75, .46, .5]], [T, TL, M, BR, B], [T, TL, M, BL, BR, B]];

export default function build(K) {
  const { THREE, V, HUE, P, at, rnd, lerp, ring, TAU } = K, [X, Z] = K.center, ORANGE = K.accent;
  // Chalk white and foil in full sun, a little under the point where they burn out.

  const CHALK = 0xaeaaa0, FOIL = 0x84847f;
  const c = Math.cos(YAW), s = Math.sin(YAW), v3 = (x, y, z) => new V(x, y, z);
  const berths = STATE.map((state, i) => { const x = -500 + 200 * i; return { i, x, y: at(x, Z), state, m: new THREE.Matrix4().makeRotationY(-YAW).setPosition(x, at(x, Z), Z) }; });
  const near = K.near(1000), close = K.near(620);

  // Floodlight baked into a shape's own glow. Each lamp is x, y, z, strength and reach. own is the glow that marks a
  // part as a lamp, where the look already holds other light.

  function flood(g, lamps, dy = 0, own = null) {
    const p = g.attributes.position, n = g.attributes.normal, l = g.attributes.aLook;
    for (let i = 0; i < p.count; i++) {
      if (l.getW(i) === 1 || (own ? own[i] : l.getY(i)) > .3) continue;
      let e = l.getY(i);
      for (const [x, y, z, k, r] of lamps) {
        const a = x - p.getX(i), b = y - p.getY(i) - dy, c = z - p.getZ(i), d = Math.hypot(a, b, c) || 1;
        e += k * Math.max(0, .12 + .88 * (a * n.getX(i) + b * n.getY(i) + c * n.getZ(i)) / d) / (1 + (d / r) ** 2);
      }
      l.setY(i, e);
    }
    return g;
  }

  // A berth's floodlights: two on the curb toward the ferry's way in, two behind the masts, one over the pit.

  const FLOODS = [[-34, 4, 40, .8, 62], [34, 4, 40, .8, 62], [-46, 6, -30, .6, 55], [46, 6, -30, .6, 55], [0, -2, 0, .35, 30]];

  // Builds in a berth's frame.

  const inBerth = (S, b, fill, lamps = FLOODS) => { const n = S.parts.length; fill(S); for (let j = n; j < S.parts.length; j++) flood(S.parts[j], lamps).applyMatrix4(b.m); };
  const world = (b, u, h, v) => v3(u, h, v).applyMatrix4(b.m);
  const quad = (S, x, y, z, w, h, o, turn = 0) => S.add(new THREE.PlaneGeometry(w, h).rotateY(turn), { gloss: 0, ...o, at: [x, y, z] });
  const digit = (S, n, x, y, z, k, o) => { for (const [a, b, w, h] of DIGIT[n - 1]) S.box(x + a * k, y + (b - h / 2) * k, z, w * k, h * k, .5, o); };
  const lathe = (S, pts, seg, o) => S.add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg), o);
  const lamp = (S, x, y, z, r, color, glow) => S.add(new THREE.OctahedronGeometry(r, 0), { color, glow, at: [x, y, z] });
  const figure = (S, x, y, z) => { S.box(x, y, z, .7, 1.3, .5, { color: rnd() < .4 ? ORANGE : HUE.chalk }); S.box(x, y + 1.36, z, .5, .5, .5, { color: HUE.amber, glow: .9 }); };

  // ---------- the cradle ----------

  // Its deck is at height 0, where the ferry's tail rests. Eight sockets take the ties.

  const SOCKETS = [], HEADS = [];
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    SOCKETS.push(v3(a * 22, .4, b * 22), v3(a * 35, -2.4, b * 23));
    HEADS.push(v3(a * 84.4, 129, b * 10), v3(a * 86.6, 127.6, b * 13));
  }
  function cradle(S, laden) {
    const W = 22, chalk = { color: CHALK, gloss: .1 }, iron = { color: HUE.iron, gloss: .5 };
    for (const a of [-1, 1]) for (const turn of [0, 1]) {
      const q = (k, h) => (turn ? v3(a * W, h, k) : v3(k, h, a * W));
      S.beam(q(-W - .9, -1.1), q(W + .9, -1.1 - turn * .02), 1.8, 1.8 - turn * .3, chalk).beam(q(-W - .7, -6.5), q(W + .7, -6.5), 1.4, 1.4 - turn * .3, chalk);
      for (let i = 0; i <= 6; i++) {
        const k = lerp(-W, W, i / 6);
        if (i && i < 6 || !turn) S.bar(q(k, -6), q(k, -1.6), .5, { ...chalk, seg: 4 });
        if (i < 6) S.bar(q(k, i % 2 ? -1.8 : -6), q(lerp(-W, W, (i + 1) / 6), i % 2 ? -6 : -1.8), .36, { ...iron, seg: 4 });
      }

      // The two girders that carry the ship, and the hand rail round the deck.

      S.beam(turn ? v3(a * 19, -1.9, -W) : v3(-W, -2.1, a * 10), turn ? v3(a * 19, -1.9, W) : v3(W, -2.1, a * 10), 2.2, 3.2 - turn * .5, iron);
      for (const h of [.9, 1.7]) S.bar(q(-W, h - .5), q(W, h - .5), .09, { color: ORANGE, seg: 3 });
      for (let i = 0; i <= 6; i++) S.bar(q(lerp(-W, W, i / 6), -.4), q(lerp(-W, W, i / 6), 1.2), .09, { color: ORANGE, seg: 3 });

      // A saddle pad worn to bright metal, and the horns that guide the tail in.

      const b = turn ? 1 : -1;
      S.beam(v3(a * 13, -1.2, b * 9), v3(a * 13, -1.2, b * 3.4), 2.4, 1.6, iron).box(a * 13, -.32, b * 4.4, 4.6, .3, 1.7, { color: 0xc8c6c0, gloss: 1 });
      S.beam(v3(a * 19, -.8, b * 7.4), v3(a * 19.4, 6, b * 7.4), 1.6, 1.6, chalk).beam(v3(a * 19.4, 5.6, b * 7.4), v3(a * 22.6, 11.5, b * 7.4), 1.3, 1.3, { color: ORANGE });

      // The outrigger with its tie socket and the shoe that stands on a dock post.

      S.beam(v3(a * W, -2.2, b * 22.6), v3(a * 35.6, -3.4, b * 23), 2.2, 2, chalk).beam(v3(a * W, -6.4, b * 22.6), v3(a * 33, -4, b * 23), 1, 1, iron).beam(v3(a * W, -3, b * 12), v3(a * 33.4, -3.6, b * 22.4), .9, .9, iron);
      S.drum(a * 35, -5.2, b * 23, 2.2, 1.6, 1.4, { color: ORANGE, seg: 7 }).add(new THREE.OctahedronGeometry(.8, 0), { kind: 1, glow: 2.6, at: [a * 35, -1.2, b * 23] });
      S.drum(a * W, -.3, b * W, 1.5, 1.1, 1.6, { color: ORANGE, seg: 6 });
      lamp(S, a * 20, -7.8, b * 20, .7, 0xfff0d8, 3);
    }

    // The dial that shows the ship's weight, on the side the ferry comes from.

    const z = 23.6, y = -7.5;
    S.bar(v3(0, y, z - .6), v3(0, y, z + .1), 4.7, { color: HUE.iron, seg: 22, open: false, gloss: .6 }).bar(v3(0, y, z + .1), v3(0, y, z + .3), 4.1, { color: 0xfff0d6, glow: .55, seg: 22, open: false });
    for (let i = 0; i <= 12; i++) { const a = -2.3 + 4.6 * i / 12, r = i % 3 ? 3.5 : 3.2; S.bar(v3(Math.sin(a) * r, y + Math.cos(a) * r, z + .42), v3(Math.sin(a) * 3.85, y + Math.cos(a) * 3.85, z + .42), i % 3 ? .09 : .18, { color: i > 9 ? HUE.red : HUE.basalt, seg: 4 }); }
    const n = laden ? 1.2 : -2.1;
    S.beam(v3(-Math.sin(n) * .9, y - Math.cos(n) * .9, z + .65), v3(Math.sin(n) * 3.2, y + Math.cos(n) * 3.2, z + .65), .4, .2, { color: ORANGE, glow: .5 });
  }

  // The drum that hauls a backstay, with its lit cabin.

  function winch(x, z) {
    const y = at(x, z);
    K.bar(v3(x - 2.6, y + 4.4, z), v3(x + 2.6, y + 4.4, z), 3, { gloss: .8, seg: 10, open: true });
    for (const w of [-1, 1]) K.box(x + w * 3, y - 1, z, .7, 7, 4.6, { color: HUE.basalt });
    K.box(x, y - 1, z + 6, 3.4, 4.2, 3, { color: FOIL }); quad(K, x, y + 1.9, z + 7.7, 2.6, 1.1, { color: HUE.amber, glow: 1.4 });
  }

  // ---------- each berth ----------

  const TIE = { color: HUE.tie, gloss: .1, seg: 6 }, UP = v3(0, 1, 0);
  for (const b of berths) {
    const { i, state } = b, down = state[0] === 'd', open = state === 'u';

    // The pit: a curb, an orange line, glazed basalt walls with matte scorch rings, and a wedge that splits the jet.

    K.hole(b.x, Z, 35);
    inBerth(K, b, S => {
      lathe(S, [[41.5, -4], [39.6, 1.6], [38.4, 2.4], [34.2, 2.4], [33.9, -2]], 32, { color: HUE.basalt, gloss: .3 });
      lathe(S, [[37.4, 2.6], [36.2, 2.6]], 32, { color: ORANGE, glow: .12 });
      lathe(S, [[33.9, -2], [34, -12]], 32, { color: 0x191b20, gloss: .95 });
      lathe(S, [[34, -12], [33.2, -13], [33.2, -17], [34, -18]], 32, { color: 0x3a332d, gloss: 0 });
      lathe(S, [[34, -18], [33.6, -30]], 32, { color: 0x15171c, gloss: .95 });
      lathe(S, [[33.6, -30], [31, -45], [14, -45], [0, -27]], 32, { color: 0x2e2925, gloss: .1 });
      ring(20, a => lamp(S, Math.cos(a) * 33.2, -4.4, Math.sin(a) * 33.2, .55, 0xfff6e8, 3.4));
      ring(10, a => lamp(S, Math.cos(a) * 18, -43.6, Math.sin(a) * 18, .6, 0xff7a24, 2.6));
    }, []);
    inBerth(K, b, S => {
      for (const a of [-.55, 0, .55]) {
        const f = v3(Math.sin(a), 0, Math.cos(a)), q = (r, h) => f.clone().multiplyScalar(r).setY(h);

        // A tunnel's mouth in the pit's wall, and the hood where it comes out in front.

        S.bar(q(30.4, -37), q(33.6, -37), 6.4, { color: HUE.block, seg: 11, open: true }).bar(q(30.9, -37), q(31.1, -37), 5.6, { color: 0x3a1c0a, glow: .5, seg: 11, open: false });
        S.bar(q(52, -5), q(76, 1.2), 7.4, { color: HUE.basalt, seg: 11, open: true, gloss: .3 }).bar(q(75, .94), q(77.4, 1.56), 8.2, { color: HUE.block, seg: 11, open: true }).bar(q(75.4, 1.05), q(77.6, 1.6), 7, { color: 0x4a3a2e, seg: 11, open: true });
        S.bar(q(52.4, -4.9), q(53, -4.8), 7.2, { color: 0x100c0a, seg: 11, open: false });
        for (const k of [58, 66]) S.bar(q(k, -5 + (k - 52) * .258), q(k + 1.4, -5 + (k - 50.6) * .258), 7.9, { color: HUE.iron, seg: 11, open: true });
        for (const w of [-1, 1]) { const e = v3(f.z, 0, -f.x).multiplyScalar(w); S.beam(q(75, 0).addScaledVector(e, 9.4), q(95, -1.4).addScaledVector(e, 15), 1.6, 5, { color: HUE.basalt }); lamp(S, ...q(76.5, 4.6).addScaledVector(e, 8.6).toArray(), .5, 0xfff0d8, 3); }
      }
    });

    // Two spindle masts lean apart and forward over the pit. Three guys on stars keep each one straight.

    inBerth(K, b, S => {
      for (const a of [-1, 1]) {
        const foot = v3(a * 20, 3.2, -44), head = v3(a * 85, 129, 0), d = head.clone().sub(foot), L = d.length(), e1 = v3(0, 0, 1).cross(d.normalize()).normalize(), e2 = d.clone().cross(e1), on = k => foot.clone().lerp(head, k);
        S.spindle(foot, head, 3.7, { seg: 10, gloss: .55 });
        S.bar(on(.9), on(.985), 2.2, { r1: 1.75, color: ORANGE, seg: 12, open: true }).bar(on(.49), on(.51), 3.95, { color: ORANGE, seg: 12, open: true });
        for (const k of [.25, .75]) S.bar(on(k - .004), on(k + .004), 3.6, { color: HUE.chalk, seg: 10, open: true });
        ring(3, g => {
          const dir = e1.clone().multiplyScalar(Math.cos(g)).addScaledVector(e2, Math.sin(g)), pts = [[.06, .8], [.25, 6], [.5, 8.4], [.75, 6], [.93, .8]].map(([k, r]) => on(k).addScaledVector(dir, r));
          for (let j = 0; j < 4; j++) S.bar(pts[j], pts[j + 1], .17, { ...TIE, seg: 3 });
          for (let j = 1; j < 4; j++) S.bar(on([0, .25, .5, .75][j]), pts[j], .42, { r1: .2, color: HUE.iron, seg: 5 });
        });

        // The ball joint on its block, with the painted scale for the mast's lean.

        S.box(a * 20, -3, -44, 11, 4, 11, { color: HUE.basalt, gloss: .3 }).drum(a * 20, .9, -44, 3.4, 2.3, 1.3, { color: HUE.iron, gloss: .8, seg: 16 });
        S.add(new THREE.SphereGeometry(2.1, 8, 5), { color: 0xc8c6c0, gloss: .95, at: foot });

        // The head: a yard with four sheaves, a lit cab, and the lamp that is green when the berth is open.

        S.beam(v3(a * 85, 129.6, -14), v3(a * 85, 129.6, 14), 2.4, 2.8, { color: ORANGE }).box(a * 85, 130.9, 0, 5.4, 3.4, 6.4, { color: FOIL, kind: 2 }).box(a * 85, 131.8, 0, 5.8, 1.2, 6.8, { color: HUE.amber, glow: 1.3 }).box(a * 85, 134.4, 0, 6.2, .5, 7.2, { color: HUE.iron });
        for (const w of [-11.5, 11.5]) S.bar(v3(a * 85 - 1.9, 128.6, w), v3(a * 85 + 1.9, 128.6, w), 2.1, { color: HUE.iron, gloss: .9, seg: 10, open: false });
        S.bar(v3(a * 85, 134.6, 0), v3(a * 85, 144, 0), .35, { r1: .12, seg: 5 });
        S.add(new THREE.OctahedronGeometry(1.6, 1), { color: open ? 0x36ff7a : 0xff8a1e, glow: 2.4, at: [a * 85, 145, 0] });

        // The hoist lines run down the mast to its winch.

        for (const w of [-1, 1]) S.bar(v3(a * 84, 128, w * 4), v3(a * 13 + w * 1.4, 5.4, -56), .16, { ...TIE, seg: 4 });
        for (const w of [-1, 1]) S.box(a * 13 + w * 4.2, -2.6, -56, 1.1, 10.4, 5.4, { color: HUE.basalt });
        S.box(a * 13 + a * 8.4, -2, -56, 5, 6.4, 5, { color: FOIL, kind: 2 }).box(a * 21.4, 2, -53.3, 4, 1.2, .3, { color: HUE.amber, glow: 1.5 });
        if (down) for (const w of [-1, 1]) lamp(S, a * 35, LOW + 1, w * 26, .5, 0xfff0d8, 3);
      }

      // Four dock posts take the cradle's outriggers when it is down.

      for (const a of [-1, 1]) for (const w of [-1, 1]) {
        S.box(a * 35, -3, w * 23, 7, 5, 7, { color: HUE.basalt }).drum(a * 35, 1.8, w * 23, 2, 1.5, LOW - 8.2, { color: HUE.iron, seg: 7, gloss: .5 }).drum(a * 35, LOW - 6.6, w * 23, 1.4, 2.6, 1.2, { color: ORANGE, seg: 7 });
        S.beam(v3(a * 40, 1, w * 27), v3(a * 35.8, LOW - 10, w * 23.6), .7, .7);
      }

      // The blast wall keeps the jet off the terminal. Its number faces the pit.

      for (let j = -3; j <= 3; j++) {
        const x = j * 11.4, z = -66 - j * j * .5 * -1, t = -j * .09;
        S.box(x, -3, z, 11.8, 16.5 + (j ? 0 : 2), 2.2, { color: HUE.block, kind: 3, yaw: t }).box(x, 13.4 + (j ? 0 : 2), z, 12, .9, 3, { color: HUE.basalt, yaw: t }).box(x, 9.6, z + 1.05, 11.5, 1.5, .5, { color: ORANGE, yaw: t });
        if (j < 3) S.beam(v3(x + 5.7, 12, z - .6), v3(x + 5.7, -1, z - 9), 1.2, 2, { color: HUE.basalt });
        if (j) lamp(S, x, 15.1, z + 1.4, .5, 0xfff0d8, 3.4);
      }

      // The boarding tower with its lift, and the tube that slides out to the ship.

      const TV = -84, far = down ? -11.8 : -46, H = 58;
      S.box(0, -3, TV, 15, 5.5, 13, { color: HUE.basalt }).drum(0, 2, TV, 4.4, 4.2, 52, { color: FOIL, kind: 2, seg: 16, gloss: .4 });
      for (let h = 8; h < 52; h += 7) S.drum(0, h, TV, 4.8, 4.8, .7, { color: HUE.iron, seg: 12, open: true });
      for (const a of [-1, 1]) { S.box(a * 4.45, 5, TV, .5, 47, 1.3, { color: HUE.amber, glow: .6 }); S.bar(v3(a * 6.6, 0, TV - 5), v3(a * 1.5, 52, TV - 3.4), .55, { seg: 5 }); }
      S.drum(0, H - 5, TV, 5, 7, 2, { color: HUE.iron, seg: 14 }).drum(0, H - 3, TV, 7, 7, 7.4, { color: FOIL, kind: 2, seg: 14 }).drum(0, H - .8, TV, 7.25, 7.25, 2, { color: HUE.amber, glow: .6, seg: 14, open: true }).drum(0, H + 2.4, TV, 7.3, 7.3, 1.1, { color: ORANGE, seg: 14 }).drum(0, H + 4.4, TV, 7.6, 3, 2.2, { color: HUE.basalt, seg: 14 });
      S.bar(v3(0, H + 6, TV), v3(0, H + 20, TV), .6, { r1: .25, seg: 6 }); lamp(S, 0, H + 20.6, TV, .8, 0xff3a24, 3.4);
      const tube = (z0, z1, r, hue) => { S.bar(v3(0, H, z0), v3(0, H, z1), r, { color: hue, kind: 2, seg: 14, open: false }); for (let k = z0; k < z1; k += 8) S.bar(v3(0, H, k), v3(0, H, k + .5), r * 1.1, { color: HUE.iron, seg: 14, open: true }); for (const a of [-1, 1]) S.box(a * (r + .05), H + .2, (z0 + z1) / 2, .24, .9, (z1 - z0) * .92, { color: HUE.amber, glow: .7 }); };
      tube(TV + 6, -58, 3.4, FOIL);
      if (down) { tube(-58.5, -36, 2.9, HUE.chalk); tube(-36.5, far - 1.5, 2.4, FOIL); } else tube(-58.5, far - 1.5, 2.9, HUE.chalk);
      S.bar(v3(0, H, far - 2.4), v3(0, H, far), 3.4, { color: ORANGE, seg: 14, open: false });
      for (const a of [-1, 1]) S.bar(v3(0, H + 17, TV), v3(a * 2.6, H + 2.4, -60), .16, { ...TIE, seg: 4 }).bar(v3(0, H + 17, TV), v3(a * 5.6, H + 5, TV - 6), .16, { ...TIE, seg: 4 });
    });

    // The cradle and its eight ties, where they hold still.

    if (state[0] !== 'm') {
      const H = down ? LOW : HIGH;
      inBerth(K, b, S => {
        const n = S.parts.length;
        cradle(S, down);
        for (let j = n; j < S.parts.length; j++) S.parts[j].translate(0, H, 0);
        SOCKETS.forEach((p, j) => S.bar(p.clone().setY(p.y + H), HEADS[j], .32, TIE));
      });
    }

    // Backstays: a short pair from the right head, a long pair that passes over the terminal from the left one.

    for (const [a, v] of [[1, -150], [-1, -262]]) for (const u of [59, 111]) {
      const from = world(b, a * 86, 129, -12), to = world(b, a * u, 0, v);
      K.tie(from, to.x, to.z, .8, 1);
      winch(to.x + 13, to.z + 6);
    }
    if (i) K.bar(world(berths[i - 1], 85, 131, 0), world(b, -85, 131, 0), .25, TIE);
    K.pool(b.x, Z, 78, .34, [1, .9, .74]);
    for (const a of [-.55, 0, .55]) { const p = world(b, Math.sin(a) * 92, 0, Math.cos(a) * 92); K.pool(p.x, p.z, 34, .42, [1, .74, .46]); }
    { const p = world(b, 0, 0, -56), q = world(b, 0, 0, -96); K.pool(p.x, p.z, 46, .26, [1, .84, .62]); K.pool(q.x, q.z, 36, .4); }

    // Lamps on posts mark the way in.

    for (const a of [-1, 1]) for (let k = 0; k < 4; k++) {
      const p = world(b, a * (30 + k * 5), 0, 118 + k * 34), y = at(p.x, p.z);
      K.box(p.x, y - 1, p.z, 2.4, 2, 2.4, { color: HUE.basalt }).bar(v3(p.x, y, p.z), v3(p.x, y + 5, p.z), .2, { seg: 4 });
      lamp(K, p.x, y + 5.5, p.z, .8, k % 2 ? ORANGE : 0xfff6e8, 3.2);
      K.pool(p.x, p.z, 17, .7, k % 2 ? [1, .5, .2] : [1, .92, .8]);
    }

    // Small things: hop ledges up the masts, chalked bets on the wall, a big number and the crews.

    inBerth(near, b, S => {
      for (const a of [-1, 1]) for (let j = 1; j < 19; j++) {
        const p = v3(a * 20, 3.2, -44).lerp(v3(a * 85, 129, 0), j / 20), r = 3.7 * lerp(.22, 1, Math.sin(Math.PI * j / 20) ** .8) + 1;
        S.box(p.x, p.y, p.z + (j % 2 ? r : -r), 2.4, .35, 2, { color: j % 2 ? ORANGE : HUE.iron });
      }
      for (const w of [-1, 1]) for (let j = 0; j < 12; j++) S.bar(v3(-30 + j * 5.4, 2.2, w * 40.6), v3(-30 + j * 5.4, 4, w * 40.6), .1, { color: ORANGE, seg: 3 });
    });
    inBerth(close, b, S => {
      for (let j = 0; j < 70; j++) { const x = -15 + Math.floor(j / 5) * 2.2 + (j % 5) * .32 + (j > 34 ? .3 : 0), five = j % 5 === 4; quad(S, five ? x - .8 : x, 4.2 - Math.floor(rnd() * 3) * 1.1 * (j % 5 ? 0 : 1), -64.55, five ? 1.7 : .12, five ? .12 : .9, { color: HUE.chalk, glow: .35 }); }
      for (const a of [-1, 1])for (let j = 0; j < 5; j++) S.box(a * 20 - 3.2 + j * 1.6, 1.15, -39.6, .3, .3, j % 2 ? 1 : 1.9, { color: j % 2 ? HUE.chalk : ORANGE });
      for (let j = 0; j < 7; j++) figure(S, -14 + j * 4.4 + rnd() * 2, 0, -60 + rnd() * 5);
      for (let j = 0; j < 4; j++) figure(S, -8 + j * 5, 2.5, 36.4);
    });
    inBerth(K, b, S => digit(S, i + 1, 24, 5.2, -61.6, 1.7, { color: HUE.chalk, glow: .4 }));

    // The berth's number on a board in front of the pit, turned toward the visitor's way in.

    inBerth(K, b, S => {
      S.box(-60, 3.4, 34, 17, 24, .8, { color: 0x141416 }).box(-60, 27.4, 34.2, 18, .9, 2, { color: HUE.iron });
      for (const w of [-5, 5]) S.beam(v3(-60 + w, -4, 33.2), v3(-60 + w, 27, 33.2), .8, .8).beam(v3(-60 + w, -4, 24), v3(-60 + w, 17, 33), .6, .6);
      digit(S, i + 1, -60, 15.4, 34.7, 5, { color: ORANGE, glow: 1.1 });
    });
  }

  // ---------- the terminal ----------

  const ZT = Z - 118, D = 17, X0 = -650, X1 = 650, nodes = berths.map(b => b.x + 47);
  const line = (x0, x1, h, z, r, color, seg = 16) => K.bar(v3(x0, h, z), v3(x1, h, z), r, { color, kind: 2, seg, open: false, gloss: .4 });
  K.box(0, D - 1.4, ZT, X1 - X0, 1.6, 20, { color: HUE.basalt });
  for (const w of [-1, 1]) line(X0, X1, D + 5.6, ZT + w * 6.2, 5.6, FOIL);
  line(X0 + 60, X1 - 40, D + 14.6, ZT, 4.6, FOIL);
  for (let x = X0 + 12; x < X1; x += 24) {
    for (const w of [-1, 1]) { K.bar(P(x, -2, ZT + w * 11), v3(x, D - 1, ZT + w * 5), .7, { seg: 5 }); K.bar(v3(x, D + 5.6, ZT + w * 6.2), v3(x + 1, D + 5.6, ZT + w * 6.2), 5.95, { seg: 10, open: true }); }
    if (x > X0 + 60 && x < X1 - 40) K.bar(v3(x, D + 14.6, ZT), v3(x + 1, D + 14.6, ZT), 4.95, { seg: 10, open: true });
    if (nodes.every(n => Math.abs(n - x) > 20) && x > X0 + 60 && x < X1 - 50) K.box(x, D + 19, ZT, .8, 1.4, .8).fin(x, D + 20.2, ZT, 20, 4);
  }
  const clear = (x, r = 13) => nodes.every(n => Math.abs(n - x) > r);
  for (let x = X0 + 4; x < X1 - 2; x += 6) for (const w of [-1, 1]) {
    if (clear(x) && (w > 0 || Math.abs(x - 480) > 30)) quad(K, x, D + 6.9, ZT + w * 11.95, 5, 1.9, { color: HUE.amber, glow: rnd() < .08 ? .1 : .5 + .5 * rnd() });
    if (clear(x) && x > X0 + 62 && x < X1 - 42) quad(K, x, D + 15.4, ZT + w * 4.78, 4.6, 1.3, { color: rnd() < .1 ? 0xcfe2ff : HUE.amber, glow: rnd() < .15 ? .1 : .45 + .5 * rnd() });
  }
  K.box(0, D + 3.1, ZT + 11.9, X1 - X0 - 4, 1.5, .4, { color: ORANGE, glow: .06 });
  berths.forEach((b, i) => {
    const x = nodes[i], y = at(x, ZT), t = world(b, 0, 0, -84);

    // A round hall at each gate, its covered way to the tower, and the berth's number on the roof.

    K.drum(x, y - 3, ZT, 13, 12, D + 28 - y, { color: FOIL, kind: 2, seg: 18, gloss: .4 }).drum(x, D + 25, ZT, 12.6, 9, 2.4, { color: HUE.basalt, seg: 18 });
    for (const h of [D + 5.8, D + 12.4, D + 19]) {
      K.drum(x, h - .4, ZT, 12.95, 12.85, 2.8, { color: 0x1a1a1c, seg: 18, open: true });
      ring(18, a => quad(K, x + Math.cos(a) * 12.92, h + 1, ZT + Math.sin(a) * 12.92, 3.3, 1.7, { color: HUE.amber, glow: rnd() < .14 ? .08 : .4 + .3 * rnd() }, TAU / 4 - a));
    }
    K.drum(x, D + 22, ZT, 12.5, 12.45, 1.5, { color: ORANGE, seg: 18, open: true }).drum(x, y - 1, ZT, 14.4, 13.8, 5, { color: HUE.basalt, seg: 18 });
    ring(9, a => K.beam(v3(x + Math.cos(a) * 13, y + 3, ZT + Math.sin(a) * 13), v3(x + Math.cos(a) * 12.4, D + 25, ZT + Math.sin(a) * 12.4), .8, .8));
    const g0 = v3(t.x, D + 5, t.z - 3), g1 = v3(x, D + 5, ZT + 11);
    K.bar(g0, g1, 3, { color: CHALK, kind: 2, seg: 14, open: false });
    for (const w of [-1, 1]) K.beam(g0.clone().add(v3(w * 3.02, .3, 0)), g1.clone().add(v3(w * 3.02, .3, 0)), .3, 1, { color: HUE.amber, glow: .6 });
    K.bar(P((t.x + x) / 2, -2, (t.z + ZT) / 2), v3((t.x + x) / 2, D + 2, (t.z + ZT) / 2), 1, { seg: 8 });
    const sx = x - 50;
    digit(K, i + 1, sx, D + 30, ZT + 3, 3.1, { color: ORANGE, glow: .8 });
    for (const w of [-5, 5]) K.bar(v3(sx + w, D + 12, ZT - 1), v3(sx + w, D + 37, ZT + 1.6), .35, { seg: 5 }).bar(v3(sx + w, D + 34, ZT + 1.6), v3(sx + w, D + 11, ZT - 8), .3, { seg: 5 });
    for (const h of [21.5, 36.6]) K.beam(v3(sx - 6, D + h, ZT + 1.8), v3(sx + 6, D + h, ZT + 1.8), .6, .6);
    K.pool(x, ZT + 20, 44, .5); K.pool(x, ZT - 24, 50, .4);
  });

  // ---------- the front hall, where the trams come in ----------

  {
    const A = v3(-.312, 0, .95), S = v3(.95, 0, .312), O = v3(502, at(502, 4224) - 2, 4224), N = 9, M = 12, HW = 27, HH = 37, L = 86;
    const pt = (i, j, k = 1) => { const a = Math.PI * j / M; return O.clone().addScaledVector(A, (i / N - .5) * L).addScaledVector(S, Math.cos(a) * HW * k).add(v3(0, Math.sin(a) ** .8 * HH * k, 0)); };
    for (let i = 0; i <= N; i++) for (let j = 0; j < M; j++) K.beam(pt(i, j, 1.02), pt(i, j + 1, 1.02), i % N ? 1.1 : 2.6, i % N ? 1.6 : 3, { color: i % N ? HUE.iron : CHALK, gloss: .5 });

    // Swollen panels of smoky amber cloth between the ribs.

    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const q = [pt(i, j, .985), pt(i + 1, j, .985), pt(i + 1, j + 1, .985), pt(i, j + 1, .985)], m = q.reduce((a, p) => a.add(p), v3(0, 0, 0)).multiplyScalar(.25).add(pt(i + .5, j + .5, 1).sub(O).multiply(v3(1, 1, 1)).setLength(1.1)), pos = [];
      for (let k = 0; k < 4; k++) pos.push(...q[k].toArray(), ...q[(k + 1) % 4].toArray(), ...m.toArray());
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      K.add(g, { color: 0xb8712e, glow: .08 + .16 * rnd() * (j > 1 && j < M - 2 ? 1 : 1.5), gloss: .6 });
    }

    // The north face: a fan of lit panes over the two tram gates.

    for (let j = 0; j < M; j++) for (const [r0, r1] of [[.36, .66], [.69, .95]]) {
      const q = (k, u) => pt(.2, j + u, k), pos = [q(r0, .06), q(r1, .04), q(r1, .96), q(r0, .06), q(r1, .96), q(r0, .94)].flatMap(p => p.toArray());
      K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), { color: HUE.amber, glow: .34 + .34 * rnd(), gloss: 0 });
    }
    for (let j = 1; j < M; j++) K.beam(pt(0, j, .34), pt(0, j, 1), .7, 1);
    for (let j = 0; j < M; j++) K.beam(pt(0, j, .34), pt(0, j + 1, .34), 1.6, 1.4, { color: ORANGE });
    const f = O.clone().addScaledVector(A, -62);
    K.pool(f.x, f.z, 80, .32); K.pool(f.x + 14, f.z - 60, 60, .2);
    for (const w of [-1, 1]) for (let k = 0; k < 11; k++) { const p = O.clone().addScaledVector(A, -56 - k * 38).addScaledVector(S, w * 20), y = at(p.x, p.z); K.bar(v3(p.x, y - 1, p.z), v3(p.x, y + 9, p.z), .3, { seg: 5 }); lamp(K, p.x, y + 9.6, p.z, 1, 0xffd9a0, 2.8); if (k) K.pool(p.x, p.z, 26, .4); }
  }

  // ---------- the freight yard in the west, the tank farm in the east ----------

  {
    // Locks with a brush arch, racks of tanks and stacked crates.

    for (let k = 0; k < 3; k++) {
      const x = X0 - 6, z = ZT - 26 + k * 26, y = at(x, z);
      K.box(x + 14, y - 2, z, 26, 18, 22, { color: HUE.block, kind: 3 }).box(x, y - 1, z, 3, 13, 14, { color: HUE.iron, kind: 2 }).box(x - 1.7, y + .6, z, .4, 8, 8, { color: 0x6a4a28, glow: .5 }).box(x - .6, y + 12.4, z, 4.4, 1.2, 15, { color: ORANGE });
      lamp(K, x - 3, y + 12.6, z, .8, 0xfff0d8, 3); K.pool(x - 18, z, 30, 1.2);
    }
    for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) {
      const x = -690 + r * 34, z = Z - 40 + k * 14, y = at(x, z) + 4.6;
      K.bar(v3(x - 12, y, z), v3(x + 12, y, z), 4.5, { color: k % 2 ? FOIL : HUE.chalk, kind: 2, seg: 14, open: false, gloss: .4 });
      for (const w of [-9, 8.4]) K.bar(v3(x + w, y, z), v3(x + w + .6, y, z), 4.85, { seg: 14, open: true });
      for (const w of [-8, 8]) K.box(x + w, y - 6, z, 1.6, 4, 9, { color: HUE.basalt });
    }
    for (let k = 0; k < 40; k++) {
      const x = -742 + (k % 6) * 9, z = ZT - 92 + Math.floor(k / 6) * 5.4, n = 1 + Math.floor(rnd() * 3);
      if (rnd() < .2) continue;
      for (let j = 0; j < n; j++) K.box(x + rnd() * .6, at(x, z) - .3 + j * 3.3, z, 7.6, 3.1, 3.6, { color: [FOIL, 0x6b5a48, HUE.chalk, 0x7a4326, HUE.iron][Math.floor(rnd() * 5)], kind: 2 });
    }
    K.pool(-720, ZT - 74, 52, .6);
    const derrick = (x, z, turn) => {
      const y = at(x, z), top = v3(x, y + 45, z), tip = v3(x + Math.cos(turn) * 34, y + 24, z + Math.sin(turn) * 34);
      K.box(x, y - 2, z, 6, 3.4, 6, { color: HUE.basalt }).spindle(v3(x, y + 1, z), top, 1.1, { seg: 8 }).spindle(v3(x, y + 4, z), tip, .8, { seg: 8, color: ORANGE }).bar(top, tip, .14, { ...TIE, seg: 4 }).bar(tip, tip.clone().setY(y + 9), .12, { ...TIE, seg: 4 }).box(tip.x, y + 5.8, tip.z, 7.6, 3.2, 3.6, { color: FOIL, kind: 2, yaw: turn + .4 });
      ring(4, a => K.tie(top, x + Math.cos(a + .6) * 34, z + Math.sin(a + .6) * 34, .12));
      lamp(K, x, y + 46, z, .9, 0xff3a24, 3); K.pool(tip.x, tip.z, 34, 1);
    };
    derrick(-706, Z - 150, 1.9); derrick(-640, Z + 60, 2.6); derrick(690, Z - 170, 2.4);
    for (let k = 0; k < 6; k++) {
      const x = 676 + (k % 2) * 26, z = Z - 34 + Math.floor(k / 2) * 27, y = at(x, z);
      K.drum(x, y - 2, z, 10.4, 10.4, 4, { color: HUE.basalt, seg: 14 }).drum(x, y + 2, z, 9, 9, 24, { color: k % 3 ? FOIL : HUE.chalk, kind: 2, seg: 14, gloss: .5 }).drum(x, y + 26, z, 9, 3, 4, { color: HUE.iron, seg: 14 }).drum(x, y + 18, z, 9.25, 9.25, 1.5, { color: ORANGE, seg: 14, open: true });
      lamp(K, x, y + 30.8, z, .7, 0xfff0d8, 3);
    }
    K.pool(689, Z - 6, 60, .9); K.pool(-690, Z - 16, 60, .8);
    K.trestle(v3(664, 0, Z - 60), v3(655, 0, ZT + 6), 14, { w: 5, t: 2 });
  }

  // ---------- the bonded stores behind the terminal, in streets that run north ----------

  // A store: a barrel roof under heaped soil, pinched by its ties, with a lit lock at the south end.

  function store(x, z, len) {
    const y = at(x, z), n = len / 10, pos = [], pt = (i, j) => { const a = Math.PI * j / 5, k = i % 2 ? 1 : .86; return [Math.cos(a) * 11.5 * k, Math.sin(a) * 10 * k - 1.5, (i / n - .5) * len]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) { const a = pt(i, j), b = pt(i + 1, j), e = pt(i, j + 1), f = pt(i + 1, j + 1); pos.push(...a, ...e, ...b, ...b, ...e, ...f); }
    for (const i of [0, n]) for (let j = 0; j < 5; j++) pos.push(...pt(i, j), ...pt(i, j + 1), 0, -1.5, pt(i, j)[2]);
    K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), { color: HUE.block, gloss: 0, kind: 3, at: [x, y, z] });
    const e = z + len / 2;
    K.box(x, y - 1, e, 8.4, 7.6, 2.4, { color: HUE.basalt });
    quad(K, x, y + 2.6, e + 1.36, 5.6, 5, { color: HUE.amber, glow: rnd() < .2 ? .12 : .5 + .5 * rnd() });
    if (rnd() < .4) K.box(x, y + 7, e - .2, 9, .8, 3.4, { color: ORANGE });
  }
  for (const [z, len, from, to] of [[4028, 120, -610, 640], [3892, 60, -500, 540]]) {
    let n = 0;
    for (let x = from; x <= to; x += 27) {
      if (++n % 7 === 0) { K.pool(x, z + len / 2 + 6, 46, .8); K.pool(x, z, 40, .5); lamp(K, x, at(x, z + len / 2) + 9.6, z + len / 2, 1, 0xffd9a0, 2.6); K.bar(P(x, -1, z + len / 2), P(x, 9, z + len / 2), .3, { seg: 5 }); continue; }
      if (Math.abs(x - (585 + (4180 - z) * .33)) < 26) continue;
      store(x, z, len === 120 && n % 3 ? 120 : 60);
      if (n % 7 === 1) K.fin(x, at(x, z) + 9.6, z + 14, 18, 4);
    }
  }

  // ---------- what moves ----------

  // Trays of freight glide along a dark track behind the terminal. The heights along it are read once.

  const TZ = ZT - 34, STEP = 10, T0 = -720, T1 = 440, track = Array.from({ length: (T1 - T0) / STEP + 2 }, (_, i) => at(T0 + i * STEP, TZ) + .5);
  const trackAt = x => { const u = (x - T0) / STEP, k = Math.floor(u); return lerp(track[k], track[k + 1], u - k); };
  for (let i = 0; i + 2 < track.length; i += 2) K.beam(v3(T0 + i * STEP, track[i] - .5, TZ), v3(T0 + (i + 2) * STEP, track[i + 2] - .5, TZ), 4.4, 1, { color: HUE.basalt, gloss: .5 });
  for (const x of [T0, T1]) K.box(x, at(x, TZ) - 2, TZ, 14, 10, 11, { color: HUE.block, kind: 3 }).box(x, at(x, TZ) + 7.6, TZ, 15, 1.1, 12, { color: ORANGE });
  const TRAYS = 22, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = v3(0, 0, 0), _a = v3(0, 0, 0), _b = v3(0, 0, 0), _s = v3(1, 1, 1), _e = new THREE.Euler();
  const trays = K.copies(S => {
    S.box(0, 0, 0, 6, .4, 3, { color: HUE.iron, gloss: .7 }).box(-.6, .5, 0, 4, 2.4, 2.4, { color: FOIL });
    for (const a of [-1, 1]) for (const w of [-1, 1]) S.box(a * 2.8, .5, w * 1.3, .3, .3, .3, { color: a > 0 ? 0xfff0d8 : ORANGE, glow: 3 });
  }, Array.from({ length: TRAYS }, () => new THREE.Matrix4()), { moving: true });

  // Winch drums at the masts' feet.

  const drums = K.copies(S => {
    S.add(new THREE.CylinderGeometry(3.3, 3.3, 7, 12, 1, true).rotateZ(Math.PI / 2), { color: HUE.iron, gloss: .8 });
    for (const x of [-3.2, 3.2]) S.add(new THREE.CylinderGeometry(3.9, 3.9, .5, 12).rotateZ(Math.PI / 2), { color: x < 0 ? HUE.basalt : ORANGE, at: [x, 0, 0] });
    S.box(1.6, 3, 0, 2, .7, .7, { color: HUE.chalk });
  }, berths.flatMap(() => [new THREE.Matrix4(), new THREE.Matrix4()]), { moving: true });

  // Ferries, drawn with the shared material.

  const ship = ferryShip(THREE), lampOf = ship.userData.lamp, glow = ship.attributes.glow, look = new Float32Array(glow.count * 4);
  for (let i = 0; i < glow.count; i++) look.set([0, glow.getX(i), .3, 0], i * 4);
  ship.setAttribute('aLook', new THREE.BufferAttribute(look, 4));
  const paint = ship.attributes.color;

  // The back stands in full sun, so its colors are darker here than on the flying ship.

  for (let i = 0; i < paint.count; i++) if (lampOf[i] < .3) { const k = (paint.getY(i) > .5 ? .42 : 1) * (ship.attributes.normal.getY(i) > -.05 ? .55 : 1); paint.setXYZ(i, paint.getX(i) * k, paint.getY(i) * k, paint.getZ(i) * k); }
  flood(ship, [[-58, -40, -66, .7, 48], [52, -46, -74, .4, 46], [-40, 40, -66, .4, 46], [44, 36, -66, .4, 46]], 0, lampOf);
  ship.deleteAttribute('glow');
  const RIGHT = v3(c, 0, s), BACK = v3(s, 0, -c), shipAt = (b, h, m) => m.makeBasis(RIGHT, BACK, UP).setPosition(b.x, b.y + h + RIDE, Z);
  const fleet = list => { const m = new THREE.InstancedMesh(ship, K.mat, list.length); m.frustumCulled = false; list.forEach((b, i) => m.setMatrixAt(i, shipAt(b, b.state[0] === 'd' ? LOW : HIGH, _m))); K.group.add(m); return m; };
  fleet(berths.filter(b => b.state === 'ds'));

  // Two cradles move with their ferries: the one at work, and the one where the flight lands.

  const movers = [berths[WORKING], berths[LANDING]], ferries = fleet(movers);
  ferries.userData.noShadow = true;
  const cradles = K.copies(S => { cradle(S, true); for (const g of S.parts) flood(g, FLOODS, HIGH); }, movers.map(b => b.m.clone()), { moving: true });
  const ties = K.copies(S => S.bar(v3(0, 0, 0), v3(0, 1, 0), 1, { ...TIE, open: true }), Array.from({ length: 16 }, () => new THREE.Matrix4()), { moving: true });
  const swing = new THREE.Matrix4(), smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

  // Hangs mover k with its deck at height h, swung by du and dv meters.

  function hang(k, h, du, dv) {
    const b = movers[k];
    _e.set(dv * .008, 0, -du * .008);
    swing.compose(_p.set(du, h, dv), _q.setFromEuler(_e), _s.set(1, 1, 1));
    cradles.setMatrixAt(k, _m.multiplyMatrices(b.m, swing));
    for (let j = 0; j < 8; j++) {
      _a.copy(SOCKETS[j]).applyMatrix4(swing).applyMatrix4(b.m);
      _b.copy(HEADS[j]).applyMatrix4(b.m).sub(_a);
      const L = _b.length();
      ties.setMatrixAt(k * 8 + j, _m.compose(_a, _q.setFromUnitVectors(UP, _b.divideScalar(L)), _s.set(.32, L, .32)));
    }
    ferries.setMatrixAt(k, shipAt(b, h, _m).setPosition(b.x + du * c - dv * s, b.y + h + RIDE, Z + du * s + dv * c));
  }

  // ---------- light and dust ----------

  // aFx: what it is (0 pit wall, 1 dust sheet, 2 wall wash, 3 pit floor), then two coordinates, then its share of the landing's heat.

  const heat = { value: 0 }, fx = [];
  const glowPart = (g, b, kind, fn) => {
    const p = g.attributes.position, a = new Float32Array(p.count * 4), uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) a.set([kind, ...fn(p.getX(i), p.getY(i), p.getZ(i), uv.getX(i), uv.getY(i)), b.i === LANDING ? 1 : 0], i * 4);
    g.setAttribute('aFx', new THREE.BufferAttribute(a, 4));
    fx.push(g.toNonIndexed().applyMatrix4(b.m));
  };
  for (const b of berths) {
    glowPart(new THREE.CylinderGeometry(33, 30.4, 42, 36, 3, true).translate(0, -23, 0), b, 0, (x, y, z, u) => [u * 20 - 5, y]);
    if (b.i === LANDING) glowPart(new THREE.RingGeometry(3, 30, 28, 4).rotateX(-Math.PI / 2).translate(0, -44, 0), b, 3, (x, y, z) => [x, z]);
    glowPart(new THREE.PlaneGeometry(70, 11, 6, 1).translate(0, 6.4, -61.3), b, 2, (x, y) => [x, y]);
    if (b.i === LANDING) for (const a of [-.55, 0, .55]) glowPart(new THREE.PlaneGeometry(1, 1, 8, 10).applyMatrix4(new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, .5, 0, 0, 0, 1)), { ...b, m: b.m.clone().multiply(new THREE.Matrix4().makeRotationY(a)) }, 1, (x, y, z) => [x * 2, z]);
  }
  const merged = new THREE.BufferGeometry(), total = fx.reduce((n, g) => n + g.attributes.position.count, 0);
  for (const [name, size] of [['position', 3], ['aFx', 4]]) { const all = new Float32Array(total * size); let o = 0; for (const g of fx) { all.set(g.attributes[name].array, o); o += g.attributes[name].array.length; } merged.setAttribute(name, new THREE.BufferAttribute(all, size)); }
  const haze = new THREE.Mesh(merged, new THREE.ShaderMaterial({
    uniforms: { uHeat: heat, uTime: K.light.uTime }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec4 aFx; varying vec4 vF; void main() { vF = aFx; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec4 vF; uniform float uHeat, uTime;
      void main() {
        vec3 col = vec3(0.);
        if (vF.x < .5) {
          float d = max(-4.4 - vF.z, 0.), cone = .55 + .45 * cos(vF.y * 6.2832);
          col = vec3(1., .86, .66) * (.3 * exp(-d / 3.2) * cone + .035 * exp(-d / 14.)) * step(vF.z, -3.);
          col += vec3(1., .34, .07) * uHeat * vF.w * (.05 + .5 * smoothstep(-12., -44., vF.z));
        } else if (vF.x < 1.5) {
          float f = (1. - vF.y * vF.y) * (1. - vF.z), run = .6 + .4 * sin(vF.y * 23. + sin(vF.z * 9. - uTime * 5.) * 1.6);
          col = vec3(1., .82, .62) * f * f * run * uHeat * vF.w * .8;
        } else if (vF.x > 2.5) {
          float r = length(vF.yz);
          col = vec3(1., .3, .05) * uHeat * vF.w * (.25 + .75 * exp(-pow((r - 16.) / 5., 2.))) * (.8 + .2 * sin(r * 2.4));
        } else col = vec3(1., .84, .6) * .17 * smoothstep(1., 11., vF.z) * (.5 + .5 * pow(.5 + .5 * cos(vF.y / 11.4 * 6.2832), 2.)) * (1. - smoothstep(28., 35., abs(vF.y)));
        gl_FragColor = vec4(col, 1.);
      }`,
  }));
  haze.userData.noShadow = true;
  haze.frustumCulled = false;
  K.group.add(haze);

  // The dust sheets lie as fans in front of the hoods.

  {
    const p = merged.attributes.position, f = merged.attributes.aFx, b = berths[LANDING], inv = b.m.clone().invert();
    for (let i = 0, n = 0; i < p.count; i++) if (f.getX(i) === 1) {
      const a = [-.55, 0, .55][Math.floor(n++ / 480)], u = f.getY(i), r = 78 + 120 * f.getZ(i), q = v3(u * (7 + 20 * f.getZ(i)), 0, r).applyAxisAngle(UP, a);
      q.y = 1.6;
      q.applyMatrix4(b.m);
      p.setXYZ(i, q.x, Math.max(q.y, at(q.x, q.z) + 1.2), q.z);
    }
  }

  // Lamps on the ground light the terminal, the gates and the yards from below.

  {
    const row = [];
    for (let x = -700; x <= 700; x += 50) row.push([x, 3, ZT + 42, .26, 34], [x, 3, ZT - 46, .18, 34]);
    const yards = [[640, 5, Z - 30, 1, 40], [646, 5, Z + 34, 1, 40], [-742, 5, Z - 20, .8, 40], [-660, 5, Z + 40, .8, 40], [-730, 5, ZT - 40, .8, 40]];
    for (const g of K.parts) { g.computeBoundingSphere(); if (Math.abs(g.boundingSphere.center.x) > 655) { flood(g, yards); continue; } const p = g.boundingSphere; if (p.center.z > ZT - 40 && p.center.z < ZT + 34) flood(g, row.filter(l => p.radius > 300 || Math.hypot(l[0] - p.center.x, l[2] - p.center.z) < 130)); }
  }

  K.place({
    name: 'Catchwater', kicker: 'The port', at: P(X, 150, Z), view: { dist: 660, az: -32, pol: 83 },
    text: 'Ferries never touch the ground here. Each one settles into a cradle hung between two leaning masts, cuts its engines in mid-air, and is winched down to the dock. Tourists leave by the bright front hall. Freight, dust and night crews leave by the back, toward the Slack.',
  });

  // ---------- each frame ----------

  let away = false, landed = -1, fresh = false, now = 0, before = 1e3;
  const drift = v3(0, 0, 0);

  // How far the landing cradle hangs from its rest, a seconds after touchdown: du, height, dv.

  const dip = (a, out) => { const calm = Math.exp(-a / 26); return out.set(1.6 * calm * Math.sin(a * TAU / 44), -2.4 * Math.exp(-a / 8) * Math.sin(a * 1.1), .9 * calm * Math.sin(a * TAU / 44)); };
  const CYCLE = 260;

  return {
    // t seconds, dt since the last frame, cam the camera, d its distance from the center.

    update(t, dt, cam, d) {
      now = t;
      if (fresh) { landed = t; fresh = false; }

      // The landing cradle dips and sways until its dampers calm it, and the pit cools.

      const a = landed < 0 ? 1e3 : t - landed, o = dip(a, _s);
      heat.value = before < 0 ? smooth(-3, 0, before) : Math.exp(-a / 4.5);
      hang(1, HIGH + o.y, o.x, o.z);

      // The working berth lowers its ferry to the dock, unloads it and hauls it up again.

      const w = t % CYCLE, up = 1 - smooth(20, 60, w) + smooth(190, 230, w), h = lerp(LOW, HIGH, up), sway = up * up;
      hang(0, h, 1.3 * sway * Math.sin(t * TAU / 44), .6 * sway * Math.sin(t * TAU / 44 + 1));
      cradles.instanceMatrix.needsUpdate = ties.instanceMatrix.needsUpdate = ferries.instanceMatrix.needsUpdate = true;

      if (d > 3500) return;
      for (let i = 0; i < 12; i++) {
        const b = berths[i >> 1], side = i % 2 ? 1 : -1, k = t / 75 + b.x / 11000, f = k - Math.floor(k), turn = b.i === WORKING ? (HIGH - h) / 3.3 : (Math.floor(k) + smooth(0, .09, f)) * 2.4;
        _e.set(turn, 0, 0);
        drums.setMatrixAt(i, _m.compose(_p.set(side * 13, 4.6, -56), _q.setFromEuler(_e), _s.set(1, 1, 1)).premultiply(b.m));
      }
      drums.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < TRAYS; i++) {
        const u = ((t * 7 + i * 9.5 + (i > 10 ? 460 : 0)) % (T1 - T0) + (T1 - T0)) % (T1 - T0), x = T0 + u;
        trays.setMatrixAt(i, _m.makeTranslation(x, trackAt(x) + .35, TZ));
      }
      trays.instanceMatrix.needsUpdate = true;
    },

    // Empties the landing cradle while the flight runs.

    berth(on) {
      if (away && !on && landed < 0) fresh = true;
      if (on) landed = -1;
      before = 1e3;
      away = on;
      ferries.count = on ? 1 : 2;
    },

    // The flight calls this each frame of the approach with the seconds since touchdown, negative before it. The jet
    // heats the pit and the cradle takes the ship. Returns the cradle's offset in world axes for the flying ship.

    landing(since) {
      before = since;
      landed = since < 0 ? -1 : now - since;
      if (since < 0) return drift.set(0, 0, 0);
      dip(since, drift);
      return drift.set(drift.x * c - drift.z * s, drift.y, drift.x * s + drift.z * c);
    },
  };
}
