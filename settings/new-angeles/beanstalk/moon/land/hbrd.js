// Haas-Bioroid R&D Laboratories. White petals open round a clear dome, and under it a shaft of processor vaults glows
// violet. A curved showroom, a blade-shaped tower, production halls and two test yards lie inside a round guarded
// fence. The shapes are INVENTED.

import { SITES } from '../layout.js';
import { figure, hopper, rover, live, air } from './arena.js';
import { SHAFT, cutAt, pass, vaultKit } from '../under/vault.js';

export const site = { ...SITES.hbrd, accent: 0x9a5cff };

const WHITE = 0xc2bfcc, PALE = 0x83818d, DARK = 0x2a2834, VIO = 0x9a5cff, LILAC = 0xcdb4ff, ICE = 0xe6e0ff;

export default async function build(K) {
  const { THREE, V, HUE, P, at, rnd, ring, TAU, lerp, face } = K, [X, Z0] = K.center, Z = Z0 - 60, Y = at(X, Z) + 1.4, near = K.near(1000), F = live(K), A = air(K), sm = { color: WHITE, gloss: .45 }, soft = [.72, .56, 1], cool = [.86, .84, 1];
  K.place({
    name: 'Haas-Bioroid R&D Laboratories', kicker: 'The future, on display', district: site.district, at: P(X, 30, Z + 20), view: { dist: 800, az: 18, pol: 64 },
    text: [
      'Haas-Bioroid develops its most advanced androids at these laboratories in the far north of Heinlein, where the ground is quiet and vacuum costs nothing. Eight white petals open around a clear main dome, and violet light shines up through the glass from below. A leaning office tower and long white production halls stand around it, inside a fence of violet beams.',
      'Visitors see the showroom, a curved glass gallery on the south side with soft chimes and white rooms. Bioroid greeters hold the doors and know every guest by name and shoe size. Outside, two androids made of light turn above black pools. In the test yards, bioroids work without suits. One crew puts up a steel tower, takes it down and starts again, while engineers time it from behind a glass screen.',
      'The violet light comes from the processor vaults under the main dome. Several dozen locks separate them from the public corridor, and no guest gets past the first. The vaults are among the most powerful machines the company owns, and new minds are trained in them.',
    ],
  });

  // Y is the campus floor, a little over the highest ground. Plinths reach down to the dust.

  // a is a bearing round the main dome: 0 south, a quarter turn east.

  const o = (a, r, h = 0, cz = Z) => new V(X + Math.sin(a) * r, Y + h, cz + Math.cos(a) * r);

  // A curved block between radii r0 and r1 and bearings a0 and a1. lean moves the outer top edge outward.

  function arc(S, r0, r1, y, h, a0, a1, opt = {}, lean = 0) {
    const n = Math.max(2, Math.ceil((a1 - a0) * r1 / 9)), p = [], q = (i, r, t) => o(lerp(a0, a1, i / n), r + (t && r === r1 ? lean : 0), y + (t ? h : 0)), quad = (a, b, c, d) => p.push(...a, ...b, ...c, ...c, ...b, ...d);
    const v = (i, r, t) => q(i, r, t).toArray();
    for (let i = 0; i < n; i++) {
      quad(v(i, r1, 0), v(i + 1, r1, 0), v(i, r1, 1), v(i + 1, r1, 1)); quad(v(i + 1, r0, 0), v(i, r0, 0), v(i + 1, r0, 1), v(i, r0, 1)); quad(v(i, r1, 1), v(i + 1, r1, 1), v(i, r0, 1), v(i + 1, r0, 1));
    }
    if (a1 - a0 < TAU - .01) { quad(v(0, r0, 0), v(0, r1, 0), v(0, r0, 1), v(0, r1, 1)); quad(v(n, r1, 0), v(n, r0, 0), v(n, r1, 1), v(n, r0, 1)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    return S.add(g, opt);
  }

  // ---------- the vaults and the main dome ----------

  // The shaft: a white floor ring, violet landings on the way down, and blades of processors round a bright core. It is
  // an underground part (D, and DF for the lights that change). Where the tube-lev loop passes, its wall, a landing and
  // the racks on it leave an opening W to the hall in under/vault.js.

  const R = 130, PIT = SHAFT.r, DEEP = SHAFT.deep, PULSE = 1 / 7, D0 = K.deep(), DF = live(vaultKit(K, D0.group, Y)), W = pass(at);
  const gap = W ? [W.a0 + W.beta, W.a0 - W.beta + TAU] : [0, TAU], shut = a => !W || ((a - gap[0]) % TAU + TAU) % TAU < gap[1] - gap[0], dug = fill => DF.put({}, fill);
  K.hole(X, Z, PIT);
  arc(K, PIT - .6, R, .2, .4, 0, TAU, { color: 0x8d8a98, gloss: .6, glow: .1 });
  dug(S => {
    const wall = (y0, y1, a0, a1) => arc(S, PIT + .4, PIT + 1.2, y0 - Y, y1 - y0, a0, a1, { color: 0x30303c, kind: 2, gloss: .5, glow: .05 });
    if (W) {
      wall(Y - DEEP, W.lo - .3, 0, TAU); wall(W.hi + .3, Y + .5, 0, TAU); wall(W.lo - .3, W.hi + .3, ...gap);

      // A white frame with a violet edge runs round the opening.

      const [a, b] = [gap[1] - TAU, gap[0]];
      for (const [y, h] of [[W.lo - 1.3, 1.3], [W.hi, 1.3]]) { arc(S, PIT - .5, PIT + 1.3, y - Y, h, a - .03, b + .03, sm); arc(S, PIT - .62, PIT - .5, y - Y + (h > 0 && y < W.c ? .95 : .15), .2, a, b, { color: VIO, glow: 2.6 }); }
      for (const [k, w] of [[a, -1], [b, 1]]) { arc(S, PIT - .5, PIT + 1.3, W.lo - 1.3 - Y, W.hi - W.lo + 2.6, Math.min(k, k + w * .035), Math.max(k, k + w * .035), sm); arc(S, PIT - .62, PIT - .5, W.lo - Y, W.hi - W.lo, Math.min(k + w * .012, k + w * .017), Math.max(k + w * .012, k + w * .017), { color: VIO, glow: 2.6 }); }
    } else wall(Y - DEEP, Y + .5, 0, TAU);
    S.drum(X, Y - DEEP - 1, Z, PIT, PIT, 1, { seg: 64, color: 0x1a1626, glow: .4 });
  });
  SHAFT.landings.forEach((y, l) => {
    const cut = W && cutAt(W, y), [from, to] = cut ? [gap[0] + .06, gap[1] - .06] : [0, TAU];
    dug(S => {
      arc(S, PIT - 9, PIT - .2, y, .7, from, to, { color: WHITE, gloss: .4, glow: .1 });
      if (cut) for (const a of [from, to]) { const m = Math.sign(a - from - .1) * .008; arc(S, PIT - 9.4, PIT - .2, y - .15, 1, Math.min(a, a + m), Math.max(a, a + m), sm); arc(S, PIT - 9.4, PIT - .2, y + .2, .3, Math.min(a + m, a + m * 1.3), Math.max(a + m, a + m * 1.3), { color: VIO, glow: 2.6 }); }
    });
    DF.put({ fx: 'run', phase: .1 - l * .02, rate: PULSE, amp: 1.8 }, S => arc(S, PIT - 9.4, PIT - 9, y + .1, .5, from, to, { color: VIO, glow: 3.4 }));
    ring(30, (a, i) => {
      if (cut && !(shut(a - .13) && shut(a + .13))) return;
      const p = o(a, PIT - 4.4, y + .7), yaw = -a, lit = (i * 7 + l * 3) % 5;
      dug(S => S.box(p.x, p.y, p.z, 5.2, 9.6, 2.2, { color: 0x24222e, gloss: .7, yaw }));
      const f = o(a, PIT - 5.7, y + 1.3);
      for (const k of [-1.7, 0, 1.7]) for (let c = 0; c < 4; c++) DF.put({ fx: 'rack', phase: ((i * 5 + c * 3 + l * 11 + (k > 0 ? 7 : k < 0 ? 2 : 0)) % 41) / 41, rate: 1.6 }, S => S.box(f.x + Math.cos(a) * k, f.y + c * 2.1, f.z - Math.sin(a) * k, .6, 1.7, .3, { color: lit ? 0xa870ff : 0xf0e8ff, glow: lit ? 2 + lit * .35 : 2.8, yaw }));
    });
  });

  // The core stands in the shaft and carries on over the floor.

  const thick = h => 6 - 2.6 * h / (DEEP + 20), CUT = DEEP - 1.5;
  dug(S => S.drum(X, Y - DEEP, Z, 6, thick(CUT), CUT, { seg: 20, open: true, color: 0xd8c8ff, glow: 1.3 }));
  K.drum(X, Y - DEEP + CUT, Z, thick(CUT), 3.4, DEEP + 20 - CUT, { seg: 20, color: 0xd8c8ff, glow: 1.3 });

  // The core throws violet light up the shaft and onto the inside of the glass.

  A.beam(new V(X, Y - 60, Z), new V(X, Y + 74, Z), 20, 62, VIO, { k: 1.5 }); A.glow(new V(X, Y - 6, Z), 74, VIO, { k: .5, rate: PULSE, phase: .25 }); A.glow(new V(X, Y + 28, Z), 40, 0xc8a8ff, { k: .3, rate: PULSE });
  A.wave(new V(X, Y + 1.1, Z), R - 2, VIO, { k: 1.1, rate: PULSE });
  for (let i = 0; i < 9; i++) { const S = i < 7 ? dug : f => f(K); S(n => n.drum(X, Y - DEEP + 6 + i * 10, Z, 7.4 - i * .26, 7.4 - i * .26, 1.4, { seg: 24, ...sm })); }
  ring(4, a => { K.beam(o(a, PIT, 1), o(a, 6, 1), 3.4, .7, sm); for (const k of [-1, 1]) { const d = new V(Math.cos(a) * k * 1.6, 1, -Math.sin(a) * k * 1.6); K.beam(o(a, PIT, 1).add(d), o(a, 6, 1).add(d), .15, .9, { color: LILAC, glow: 1 }); } }, .4);
  await K.rest();
  const halo = K.part(S => { for (const [r, y, t] of [[16, 0, .25], [22, 5, -.18], [28, 11, .1]]) S.add(new THREE.TorusGeometry(r, .55, 6, 56).rotateX(Math.PI / 2 + t).translate(0, y, 0), { color: t < 0 ? 0xffffff : VIO, glow: 2.2 }); });
  halo.position.set(X, Y + 22, Z);

  // Cradles on the floor ring hold new bioroids, twice life size so the display reads through the glass.

  ring(16, (a, i) => {
    const p = o(a, 76, .6); arc(K, 71, 81, .7, 1, a - .055, a + .055, { ...sm }); arc(K, 80.2, 81, 1.8, 11, a - .05, a + .05, { color: VIO, glow: .8 });
    figure(K, K, p.x, p.y + 1.1, p.z, face(Math.sin(a), Math.cos(a)), { s: 3.6, color: 0xf4f2fa, glow: .3, arms: i % 4 === 0 ? 1 : 0 });
  }, .1);
  ring(8, a => { arc(K, 94, 112, .7, 5, a - .15, a + .15, { ...sm, win: .5 }); arc(K, 93.4, 112.6, 5.9, .5, a - .155, a + .155, { color: LILAC, glow: .8 }); }, .2);

  for (const r of [60, 88, 118]) F.put({ fx: 'run', phase: .1 + (r - 50) / 80 * .25, rate: PULSE, amp: 1.8 }, S => arc(S, r, r + .9, .55, .22, 0, TAU, { color: LILAC, glow: 2 }));
  ring(24, a => { for (let k = 0; k < 6; k++) F.put({ fx: 'run', phase: .1 + k / 6 * .25, rate: PULSE, amp: 2 }, S => S.beam(o(a, 52 + k * 12.6, .72), o(a, 62 + k * 12.6, .72), .7, .16, { color: VIO, glow: 2.4 })); }, .06);

  // Technicians walk the floor in two loops.

  for (let i = 0; i < 22; i++) { const a = rnd() * TAU, r = i % 2 ? 67 : 88 + rnd() * 3, q = o(a, r, .65); F.put({ move: 'spin', to: new V(X, 0, Z), mphase: 0, mrate: (i % 4 < 2 ? 1 : -1) * (.0016 + .0006 * (i % 3)) }, S => figure(S, K, q.x, q.y, q.z, face(Math.cos(a), -Math.sin(a)), { s: 1.3, color: i % 3 ? 0xe4dff0 : 0x4a4560, glow: .15 })); }
  ring(8, a => { const p = o(a, 103, 7.2); K.drum(p.x, p.y - .8, p.z, 4, 3.4, 2.6, { seg: 18, color: 0xe0d4ff, glow: 1 }); });

  const D = K.glass(X, Z, R, { h: .5, tint: 0xa06cff, glow: 1.7, ribs: 16, rings: 3, ribColor: 0xffffff, ribGlow: .5, collar: 6, win: .9, y: Y - .4 });
  await K.rest();
  K.drum(X, Y - 4.4, Z, R * 1.03, R * 1.025, 4.6, { seg: 64, open: true, color: PALE, kind: 2 });

  // Eight petals stand off the glass. Each is a curved shell with lit edges that opens toward the crown.

  // Those toward the forecourt open wider, so the vault's light shows from the gate.

  const shell = (a0, u, v, out = 0) => {
    const op = Math.max(0, Math.cos(a0) - .15), b = lerp(-.02, 1.02 - .3 * op, v), w = .3 * (1 - v ** 2.2) * (1 - .25 * v) + .004, r = Math.cos(b) * (R + 5) + v * v * (13 + 40 * op), q = o(a0 + u * w / Math.max(Math.cos(b), .3) * .9, r + out);
    q.y = D.top + Math.sin(b) * (D.H + 5) * (1 - .22 * op * v) + v ** 3 * 13 - 3 + out * .5 * v; return q;
  };
  ring(8, (a, n) => {
    const NU = 8, NV = 14, sheet = (S, u0, u1, v0, v1, out, look, nu = NU, nv = NV) => {
      const p = [], ix = [];
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { p.push(...shell(a, lerp(u0, u1, i / nu), lerp(v0, v1, j / nv), out).toArray()); if (i < nu && j < nv) { const c = j * (nu + 1) + i; ix.push(c, c + 1, c + nu + 1, c + 1, c + nu + 2, c + nu + 1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); S.add(g, look);
    };

    // A dark lining carries the shadow. The pale outer skin stands 4 m in front of it, so its own shadow does not
    // streak it.

    sheet(K, -1, 1, 0, 1, -4, { color: 0x4a4560, gloss: .4, glow: .05 });
    F.put({}, S => {
      for (let j = 0; j < 7; j++) sheet(S, -1, 1, j / 7 + .004, (j + 1) / 7 - .004, 0, { color: [0x918e9e, 0x9b98a8, 0x868394][(j + n) % 3], gloss: .04, kind: 8, glow: .62 }, NU, 2);
      for (const u of [-.84, -.56, -.28, 0, .28, .56, .84]) for (let j = 0; j < 9; j++) S.beam(shell(a, u, j / 9, .5), shell(a, u, (j + 1) / 9, .5), .9, 1.3, { color: 0x8a8698, gloss: .5 });
      for (let j = 1; j < 7; j++) for (let i = 0; i < 6; i++) S.beam(shell(a, i / 3 - 1, j / 7, .1), shell(a, (i + 1) / 3 - 1, j / 7, .1), .5, .6, { color: DARK });
    });
    for (const j of [2, 4, 6]) for (let i = 0; i < 8; i++) F.put({ fx: 'run', phase: .38 + j / 7 * .3, rate: PULSE, amp: 2 }, S => S.beam(shell(a, i / 4 - 1, j / 7 + .012, .6), shell(a, (i + 1) / 4 - 1, j / 7 + .012, .6), .3, .3, { color: VIO, glow: 1.9, px: .8 }));

    // Window slots near the foot, and a service hatch with a lamp and a ladder.

    for (const [v, m] of [[.035, 14], [.075, 14], [.115, 12]]) for (let i = 0; i < m; i++) { const u = (i + .5) / m * 1.8 - .9; if (rnd() < .22) continue; const p = shell(a, u, v, .5), q = shell(a, u + .05, v, .5); K.beam(p, q, .5, 1.2, { color: rnd() < .7 ? 0xffe0b8 : LILAC, glow: .9 + rnd() * .8 }); }
    { const p = shell(a, .42, .2, .7), yaw = -a; K.box(p.x, p.y - 2.4, p.z, 5, 5.4, .9, { color: DARK, kind: 2, yaw }); K.box(p.x, p.y - 1.8, p.z, 3.6, 4, 1.3, { color: HUE.hazard, kind: 7, yaw }); K.beacon(p.clone().add(new V(0, 4, 0)), HUE.amber, { size: .7, mode: 'steady' }); for (let k = 0; k < 8; k++) near.beam(shell(a, .38, k / 40, .8), shell(a, .46, k / 40, .8), .15, .15, { color: DARK }); }
    for (const e of [-1, 1]) { for (let j = 0; j < NV; j++) { F.put({ fx: 'run', phase: .35 + j / NV * .35, rate: PULSE, amp: 2 }, S => S.bar(shell(a, e, j / NV, .4), shell(a, e, (j + 1) / NV, .4), .5, { color: VIO, glow: 3, px: 1.3 })); K.beam(shell(a, e, j / NV, -2), shell(a, e, (j + 1) / NV, -2), .8, 4, { color: 0x5a5570, gloss: .4 }); } }
    arc(K, R + 4, R + 9, -.2, 6.6, a - .1, a + .1, sm); arc(K, R + 8.9, R + 9.3, 2.4, .5, a - .1, a + .1, { color: VIO, glow: 2.2 }); arc(K, R + 3.6, R + 9.6, 6.4, .6, a - .105, a + .105, { color: DARK, gloss: .4 });
    K.crew(...[X + Math.sin(a) * (R + 14), Z + Math.cos(a) * (R + 14)], 8, { n: 1, H: 26, y: Y + 8, color: 0xfff0d2 });
    K.beacon(shell(a, 0, 1).add(new V(0, 1.4, 0)), VIO, { size: 1.2, mode: 'pulse', rate: PULSE, phase: .75 });
  }, TAU / 16);

  // ---------- showroom ----------

  // A curved gallery on the south side, glass in front, with greeters on lit plinths and one large hall in the middle.

  const A0 = -.95, A1 = .95, S0 = 206, S1 = 236, S2 = 212;
  arc(K, S0 - 4, S1 + 9, -4, 4.8, A0 - .03, A1 + .03, { color: 0x7a7886, gloss: .5 });
  arc(K, S0, S2, .8, 13, A0, A1, { ...sm, win: .5 });
  arc(K, S2 + .1, S2 + .5, 1.2, 10.8, A0 + .01, A1 - .01, { color: 0x5b4a8c, glow: .5 });
  for (let i = 0; i < 36; i++) { const a = lerp(A0, A1, (i + .5) / 36), w = .017; arc(K, S2 + .6, S2 + 1, i % 2 ? 2 : 4.5, i % 2 ? 9 : 5, a - w, a + w, { color: i % 2 ? 0xe4dcff : VIO, glow: i % 2 ? .55 : .7 }); }
  arc(K, S0 - 2, S1 + 6, 13.9, 1.5, A0 - .02, A1 + .02, { color: 0x9d99aa, gloss: .4 }, 3);
  for (let i = 0; i <= 26; i++) { const a = lerp(A0, A1, i / 26); K.beam(o(a, S0 - 2, 15.6), o(a, S1 + 7, 15.6), i % 2 ? .4 : 1, .5, { color: i % 2 ? DARK : 0x7d798a }); if (i < 26 && i % 2 === 0 && Math.abs(a) > .1) { const b = lerp(A0, A1, (i + .5) / 26); arc(K, S0 + 17, S0 + 28, 15.5, .35, b - .025, b + .025, { color: 0xffe6c4, glow: .8 }); arc(K, S0 + 16.4, S0 + 28.6, 15.4, .35, b - .029, b + .029, { color: DARK }); } }
  arc(K, S1 + 5.6, S1 + 9.4, 13.4, .5, A0 - .02, A1 + .02, { color: DARK });
  for (let i = 0; i < 10; i++) { const a = lerp(A0, A1, (i + .5) / 10); if (Math.abs(a) > .14) A.screen(o(a, S2 + 1.6, 7.4), -a, 15, 7.4, i % 2 ? VIO : 0x7ab0ff, { k: .75, rate: .16, phase: i * .21 }); }
  arc(K, S0 + 6, S0 + 14, 15.6, .5, A0 + .04, A1 - .04, { color: LILAC, glow: 1 });
  for (let i = 0; i < 40; i++) F.put({ fx: 'run', phase: Math.abs(i - 19.5) / 20 * .9, rate: PULSE, amp: 2 }, S => arc(S, S1 + 9.3, S1 + 9.8, 14.2, .6, lerp(A0, A1, i / 40), lerp(A0, A1, (i + 1) / 40), { color: VIO, glow: 3 }));
  arc(K, S2 + 4, S1 - 3, 13.4, .3, A0 + .01, A1 - .01, { color: 0xffffff, glow: 1.5 });
  const fins = 54;
  for (let i = 0; i <= fins; i++) { const a = lerp(A0, A1, i / fins); K.beam(o(a, S1, .8), o(a, S1 + 1, 13.9), .35, 1.4, sm); }
  for (let i = 0; i < 18; i++) {
    const a = lerp(A0, A1, (i + .5) / 18); if (Math.abs(a) < .12) continue;
    const p = o(a, S1 - 9, .8); K.drum(p.x, p.y, p.z, 3, 2.7, .9, { seg: 18, ...sm }); K.drum(p.x, p.y + .25, p.z, 3.05, 3, .3, { seg: 18, open: true, color: VIO, glow: 2.4 });
    figure(K, K, p.x, p.y + .9, p.z, face(Math.sin(a), Math.cos(a)), { s: 2.4, color: [0xf6f4fc, 0xd9d3ea, 0x3a3648][i % 3], glow: i % 3 < 2 ? .25 : 0, arms: i % 3 === 1 ? 1 : 0 });
    await K.rest();
    K.pool(o(a, S1 + 16).x, o(a, S1 + 16).z, 26, .22, cool);
  }
  const pane = new THREE.MeshStandardMaterial({ color: 0x14101c, roughness: .1, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  K.lit(pane, { key: 'hbrd pane', pools: 0, emit: 'float fr = pow(1. - abs(dot(normalize(vWN), normalize(cameraPosition - vWP))), 3.); totalEmissiveRadiance = vec3(.5, .4, .9) * (.05 + .5 * fr); diffuseColor.a = .08 + .4 * fr;' });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(S1 + .5, S1 + .1, 13, 60, 1, true, A0, A1 - A0).translate(X, Y + 7.3, Z), pane);
  wall.renderOrder = 3; wall.userData.noShadow = true;
  K.group.add(wall);

  // The hall: a tall white shell over the doors, open to the south, with the company's name.

  for (let i = 0; i < 7; i++) { const w = 30 - i * 1.6, h = 27 - i * 2.1, d = S0 - 12 + i * 7.5, pts = []; for (let k = 0; k <= 14; k++) { const b = k / 14 * Math.PI; pts.push(new V(X + Math.cos(b) * w, Y + .8 + Math.sin(b) ** .8 * h, Z + d)); } for (let k = 0; k < 14; k++) { K.beam(pts[k], pts[k + 1], 7, .9, sm); if (i < 6) K.beam(pts[k].clone().add(new V(0, -.7, 3.9)), pts[k + 1].clone().add(new V(0, -.7, 3.9)), .5, .35, { color: VIO, glow: 2.2 }); } }
  K.box(X, Y + .8, Z + S1 - 1, 32, 11, 1, { color: 0xd9c8ff, glow: .6 });
  for (const k of [-16, -9.6, -3.2, 3.2, 9.6, 16]) K.box(X + k, Y + .8, Z + S1 - .3, .5, 11.4, 1.2, sm);
  K.letters('HAAS-BIOROID', { at: new V(X, Y + 21, Z + S1 + 10), size: 6.4, mode: 'lit', color: 0xe2d2ff, glow: 2.8 });
  for (const k of [-20, 20]) K.bar(new V(X + k, Y + 14, Z + S1 + 7), new V(X + k, Y + 24.5, Z + S1 + 9.6), .3, { ...sm, px: 1 });

  // The forecourt: pale paving, two long light strips, still pools of black glass and guests with their greeters.

  K.box(X, Y - 3.6, Z + 296, 64, 4.05, 100, { color: 0x6c6a75, gloss: .1, kind: 2 });
  for (const s of [-1, 1]) {
    for (let k = 0; k < 16; k++) F.put({ fx: 'run', phase: k / 16, rate: PULSE * 2, amp: 2 }, S => S.box(X + s * 11, Y + .55, Z + 251 + k * 6, .8, .2, 5.6, { color: VIO, glow: 3 }));
    K.box(X + s * 23, Y + .55, Z + 292, 13, .3, 74, { color: 0x0c0a16, gloss: .3, glow: .05 });
    for (const e of [-6.8, 6.8]) K.box(X + s * 23 + e, Y + .55, Z + 292, .3, .6, 74.4, { color: LILAC, glow: .9 });
    for (let i = 0; i < 4; i++) { const p = new V(X + s * 23, Y + .8, Z + 264 + i * 19); K.drum(p.x, p.y, p.z, 1.6, 1.4, 2, { seg: 12, ...sm }); figure(K, K, p.x, p.y + 2, p.z, s * Math.PI / 2, { s: 3, color: 0xe9e6f4, glow: .22, arms: i % 2 }); K.pool(p.x, p.z, 20, .3, cool); }
  }
  for (let i = 0; i < 30; i++) figure(near, K, X + (rnd() - .5) * 20, Y + .46, Z + 250 + rnd() * 90, rnd() * TAU, { color: [0xf2f0f8, 0x55596a, 0xc9b49a, 0x7d4f5a][i % 4], trim: i % 4 ? 0xffe2b0 : VIO });
  K.pool(X, Z + 270, 74, .16, cool); K.pool(X, Z + 330, 50, .2, cool);

  // Two androids of light turn over the black pools, the newest models twenty times a day.

  for (const s of [-1, 1]) { const b = new V(X + s * 23, Y + 4, Z + 334); A.leaper(b, 0, 22, s < 0 ? VIO : 0x9ac0ff, { k: 1.3, phase: s * .3, move: 'spin', to: new V(b.x, 0, b.z), mrate: .05 }); A.beam(b, b.clone().add(new V(0, 26, 0)), 3, 9, VIO, { k: .6 }); K.drum(b.x, Y + .4, b.z, 6, 5, 2.4, { seg: 20, color: DARK, gloss: .6 }); K.drum(b.x, Y + 2.8, b.z, 4.4, 4.4, .3, { seg: 20, color: VIO, glow: 3 }); }
  for (let i = 0; i < 14; i++) { const x = X + (rnd() - .5) * 18, z = Z + 252 + rnd() * 20; F.put({ move: 'shuttle', to: new V((rnd() - .5) * 6, 0, 40 + rnd() * 20), mrate: .012 + rnd() * .01, mphase: rnd() }, S => figure(S, K, x, Y + .46, z, i % 2 * Math.PI, { color: [0xd6d2e0, 0x55596a, 0xc9b49a, 0x7d4f5a][i % 4], trim: i % 4 ? 0xffe2b0 : VIO })); }

  // ---------- tower ----------

  // A blade of offices: a lens in plan that narrows and leans as it climbs, with lit edges.

  // The lobby at its foot: a glass drum, a canopy and lamps along the edge.

  function arc_(x, z) { K.drum(x, Y, z, 38, 38, 1, { seg: 48, color: 0x6a6776, kind: 2 }); K.drum(x, Y + 1, z, 34, 33, 6, { seg: 40, color: DARK, win: 1.7 }); K.drum(x, Y + 7, z, 37, 36, .9, { seg: 48, ...sm }); K.add(new THREE.CylinderGeometry(37.2, 37.2, .4, 48, 1, true), { color: VIO, glow: 2.2, at: [x, Y + 7.3, z] }); ring(20, a => { K.bar(new V(x + Math.cos(a) * 36, Y + 1, z + Math.sin(a) * 36), new V(x + Math.cos(a) * 36, Y + 7, z + Math.sin(a) * 36), .3, sm); }); }
  const tx = X - 232, tz = Z - 116, TH = 176, tl = u => { const l = lerp(30, 6, u ** 1.7), w = l * .3; return [l, w, 26 * u * u]; }, tp = (k, u) => { const [l, w, dx] = tl(u), b = k / 24 * TAU, c = Math.cos(b), s = Math.sin(b); return new V(tx + dx + c * l, Y - 1 + u * TH, tz + Math.sign(s) * w * (1 - c * c) ** .85 - c * l * .25); };
  for (let j = 0; j < 22; j++) {
    const p = [], u0 = j / 22, u1 = (j + .86) / 22, u2 = (j + 1) / 22;
    for (let k = 0; k < 24; k++) { const a = tp(k, u0), b = tp(k + 1, u0), c = tp(k, u1), d = tp(k + 1, u1); p.push(...a, ...c, ...b, ...b, ...c, ...d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); K.add(g, { ...sm, win: .75, kind: 6, glow: .07 });
    await K.rest();
    const s = []; for (let k = 0; k < 24; k++) { const q = (n, u) => tp(n, u).lerp(new V(tx + tl(u)[2], tp(0, u).y, tz), .03), a = q(k, u1), b = q(k + 1, u1), c = q(k, u2), d = q(k + 1, u2); s.push(...a, ...c, ...b, ...b, ...c, ...d); }
    const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(s, 3)); K.add(h, { color: j % 4 === 3 ? VIO : 0xbca8f0, glow: j % 4 === 3 ? 1.8 : .45 });
    for (const k of [0, 12]) K.bar(tp(k, u0), tp(k, u2), .55, { color: VIO, glow: 2.6, px: 1.3 });
  }
  // Fins climb the broad faces, two dark sky lobbies cut across, and a lift car runs up the south face.

  for (const k of [3, 6, 9, 15, 18, 21]) for (let j = 0; j < 11; j++) { const out = u => { const q = tp(k, u); q.z += k < 12 ? .5 : -.5; return q; }; K.beam(out(j / 11), out((j + 1) / 11), .5, 1.1, { color: 0x6e6a7c, gloss: .5 }); }
  for (const u of [.32, .64]) { const [l, w, dx] = tl(u); K.add(new THREE.CylinderGeometry(1, 1, 3.4, 24, 1, true).scale(l * 1.02, 1, w * 1.05), { color: DARK, win: 1.5, at: [tx + dx, Y - 1 + u * TH, tz] }); }
  { const a = tp(6, .04), b = tp(6, .9); a.z += 1.2; b.z += 1.2; K.bar(a, b, .25, { color: LILAC, glow: .7, px: .8 }); F.put({ move: 'shuttle', to: b.clone().sub(a), mrate: .035 }, S => S.box(a.x, a.y, a.z, 2.4, 3.4, 1.6, { color: 0xffffff, glow: 3 })); }
  arc_(tx, tz);
  { const p = []; for (let k = 0; k < 24; k++) p.push(...tp(k, .9999), ...new V(tx + 26, Y + TH + 1, tz), ...tp(k + 1, .9999)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); K.add(g, sm); }
  K.bar(new V(tx + 26, Y + TH, tz), new V(tx + 32, Y + TH + 26, tz), .5, { r1: .15, ...sm, px: 1.2 });
  K.beacon(new V(tx + 32, Y + TH + 27, tz), HUE.ruby, { size: 1.3, mode: 'blink', rate: .45 });
  K.letters('HB', { at: new V(tx + 12, Y + 128, tz + 11), size: 13, mode: 'lit', color: 0xe6d8ff, glow: 2.6 });
  K.drum(tx, Y - 3.6, tz, 47, 45, 4.2, { seg: 48, color: PALE, gloss: .5, kind: 2 });
  ring(10, a => K.pool(tx + Math.sin(a) * 40, tz + Math.cos(a) * 34, 26, .3, soft));

  // ---------- halls and tunnels ----------

  // Production halls: long half-buried capsules, white and seamless, with a violet slit along the crown.

  for (let i = 0; i < 4; i++) {
    const x0 = X + 206 + i * 8, x1 = x0 + 128 - i * 14, z = Z - 176 + i * 42, a = P(x0, 1, z), b = P(x1, 1, z);
    K.bar(a, b, 15, { ...sm, seg: 36, open: true });
    for (const e of [a, b]) K.add(new THREE.SphereGeometry(15, 24, 16), { ...sm, at: e });
    K.beam(a.clone().add(new V(0, 14.9, 0)), b.clone().add(new V(0, 14.9, 0)), 2.2, .7, { color: VIO, glow: 2 });
    for (const s of [-1, 1]) K.beam(a.clone().add(new V(0, 6, s * 14.1)), b.clone().add(new V(0, 6, s * 14.1)), .5, 1.4, { color: ICE, glow: 1.1 });
    for (let k = 1; k < 6; k++) { const c = a.clone().lerp(b, k / 6); K.bar(c, c.clone().add(new V(.9, 0, 0)), 15.35, { color: PALE, gloss: .6, seg: 36, open: true }); }
    K.pool((x0 + x1) / 2, z + 20, 50, .5, soft);
  }

  // Gleaming tunnels tie everything to the dome.

  const T = { color: WHITE, kind: 0, bandColor: VIO, band: 2, windows: 1.6, nodes: false }, line = (pts, r = 3.4) => K.tube(pts.map(p => [p.x, p.z]), r, T);
  line([o(0, R + 3), o(0, S0 - 8)], 5);
  for (const s of [-1, 1]) line([o(s * .62, R + 3), o(s * .62, S0 - 3)]);
  line([o(-1.95, R + 3), new V(tx + 34, 0, tz + 8)], 4);
  line([o(1.75, R + 3), P(X + 200, 0, Z - 26)]); line([P(X + 186, 0, Z - 26), P(X + 186, 0, Z - 176), P(X + 206, 0, Z - 176)]);
  line([o(A0 - .02, S0 + 14), P(X - 262, 0, Z + 98)]); line([o(A1 + .02, S0 + 14), P(X + 262, 0, Z + 98)]);

  // ---------- test yards ----------

  // West: crews raise a mast from numbered beams. East: a crew builds a 25 m tower and strips it again against the clock.

  const yard = (x, z, r, name) => {
    const y = at(x, z);
    K.drum(x, y - .3, z, r + 1, r, .8, { seg: 56, color: 0x4c4d56, gloss: .2, kind: 2 });
    K.add(new THREE.CylinderGeometry(r + .5, r + .5, .35, 56, 1, true), { color: VIO, glow: 2.2, at: [x, y + .1, z] });
    for (const q of [.5, .76]) K.add(new THREE.RingGeometry(r * q, r * q + .5, 56).rotateX(-Math.PI / 2), { color: LILAC, glow: .7, at: [x, y + .62, z] });
    ring(6, a => { const p = new V(x + Math.cos(a) * r, y, z + Math.sin(a) * r); K.bar(p, p.clone().add(new V(0, 17, 0)), .35, { ...sm, px: 1 }); K.box(p.x - Math.cos(a) * 1.4, p.y + 16.6, p.z - Math.sin(a) * 1.4, 3.6, .8, 2, { color: 0xffffff, glow: 2, yaw: face(-Math.cos(a), -Math.sin(a)) }); K.pool(p.x - Math.cos(a) * 12, p.z - Math.sin(a) * 12, 34, .3, cool); }, .3);
    K.letters(name, { at: new V(x, y + .66, z + r * .87), size: 4, flat: true, mode: 'lit', color: ICE, glow: 1.2 });
    return y + .55;
  };
  const wx = X - 292, wz = Z + 128, wy = yard(wx, wz, 50, 'YARD 1'), ex = X + 292, ez = Z + 128, ey = yard(ex, ez, 50, 'YARD 2');
  // The frame goes up beam by beam and comes down again, over and over. A crane swings above it.

  const LV = 7; for (let l = 0; l < LV; l++) for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]].entries()) {
    const n = [[1, -1], [1, 1], [-1, 1], [-1, -1]][i], w = 13 - l * .9, w1 = 13 - (l + 1) * .9, a = new V(wx + k[0] * w, wy + l * 9, wz + k[1] * w), b = new V(wx + k[0] * w1, wy + (l + 1) * 9, wz + k[1] * w1), c = new V(wx + n[0] * w1, wy + (l + 1) * 9, wz + n[1] * w1), ph = (l + i * .22) / LV;
    F.put({ move: 'build', to: a, mphase: ph, mrate: 1 / 90 }, S => { S.beam(a, b, 1.3, 1.3, sm); S.beam(b, c, .9, .9, { color: 0xa8a4b6, gloss: .5 }); S.bar(a, c, .3, { color: VIO, glow: 1.8, px: 1 }); });
    F.put({ move: 'build', to: b, mphase: ph + .03, mrate: 1 / 90 }, S => { figure(S, K, b.x + k[0] * .4, b.y + .5, b.z + k[1] * .4, face(-k[0], -k[1]), { s: 1.9, arms: 1, glow: .3 }); S.box(b.x, b.y + 4.8, b.z, .8, .8, .8, { color: 0xfff0d8, glow: 6 }); });
  }
  { const c = new V(wx + 26, wy, wz - 20), hgt = 78; K.lattice(c, c.clone().setY(wy + hgt), { w: 3, r: .2, color: 0xb0adba, px: 1 }); K.box(c.x, wy, c.z, 7, 2, 7, { color: DARK });
    F.put({ move: 'spin', to: c, mrate: .009 }, S => { const h = wy + hgt, q = (x, y) => new V(c.x + x, h + y, c.z); S.lattice(q(-16, 1), q(44, 1), { w: 2.4, r: .16, color: 0xb0adba, px: 1 }); S.box(c.x - 14, h - 3, c.z, 5, 4, 4, { color: DARK }); S.box(c.x + 1, h - 3.4, c.z + 2.4, 3, 3, 3, { color: 0xffe2b0, glow: .9 }); S.bar(q(0, 9), q(40, 1.6), .1, { px: .8 }); S.bar(q(0, 9), q(-14, 1.6), .1, { px: .8 }); S.bar(q(0, 0), q(0, 9), .3); S.bar(q(32, 0), q(32, -26), .09, { px: .8 }); S.beam(q(27, -26.5), q(37, -26.5), 1.1, 1.1, sm); S.box(c.x + 43, h + 2, c.z, 1, 1, 1, { color: HUE.ruby, glow: 5 }); S.box(c.x + 32, h - 1.4, c.z, 1.6, 1, 1.6, { color: 0xffffff, glow: 4 }); });
    A.beam(new V(c.x, wy + hgt - 6, c.z), new V(wx, wy, wz), 1, 14, 0xe8dcff, { k: .5 }); }
  for (let i = 0; i < 9; i++) { const a = i * .5 + 2.2; for (let k = 0; k < 3 - i % 3; k++) K.box(wx + Math.cos(a) * 34, wy + k * 1.2, wz + Math.sin(a) * 34, 10, 1, 1.2, { ...sm, yaw: a + k * .06 }); }

  // Yard 2's tower takes 20 s to go up and 20 s to come down. Beams of light show where each piece belongs, two cranes
  // feed the joints, and engineers time the crew from behind a glass screen.

  const LAP = 40, TV = 5, STEP = 5, corner = (l, i) => { const w = 7.4 - l * .55, [a, b] = [[-1, -1], [1, -1], [1, 1], [-1, 1]][(i + 4) % 4]; return new V(ex + a * w, ey + .4 + l * STEP, ez + b * w); };
  K.box(ex, ey - .1, ez, 21, .5, 21, { color: 0x2c2a38, kind: 2 }); for (const k of [-1, 1]) K.box(ex + k * 10.7, ey, ez, .7, .6, 22, { color: HUE.hazard, kind: 7 }).box(ex, ey, ez + k * 10.7, 22, .6, .7, { color: HUE.hazard, kind: 7 });
  for (let l = 0; l < TV; l++) for (let i = 0; i < 4; i++) {
    const a = corner(l, i), b = corner(l + 1, i), c = corner(l + 1, i + 1), d = corner(l, i + 1), ph = (l + i * .2) / TV, out = new V(a.x - ex, 0, a.z - ez).normalize(), side = b.clone().add(c).multiplyScalar(.5), fy = face(side.x - ex, side.z - ez);
    F.put({ move: 'build', to: a, mphase: ph, mrate: 1 / LAP }, S => { S.beam(a, b, 1, 1, { color: 0xd2ceDE, gloss: .5, glow: .08 }); S.beam(b, c, .75, .75, { color: 0x8f8a9e, gloss: .5 }); S.bar(a, c, .16, { color: LILAC, px: 1 }); S.bar(d, b, .16, { color: LILAC, px: 1 }); });
    F.put({ move: 'build', to: side, mphase: Math.min(ph + .05, 1), mrate: 1 / LAP }, S => { S.box(side.x, side.y - .2, side.z, i % 2 ? 1.5 : 7, .25, i % 2 ? 7 : 1.5, { color: 0x5b5670, kind: 2 }); S.box((ex + side.x) / 2, side.y - 2.4, (ez + side.z) / 2, .5, 1.8, .5, { color: VIO, glow: 2 }); });
    F.put({ move: 'build', to: b, mphase: Math.min(ph + .03, 1), mrate: 1 / LAP }, S => { figure(S, K, b.x + out.x * .5, b.y + .5, b.z + out.z * .5, face(-out.x, -out.z), { s: 1.5, arms: 1, glow: .08 }); S.box(b.x, b.y + 3.6, b.z, .35, .35, .35, { color: 0xffd9a0, glow: 2.2 }); });
    for (const [q, w] of [[a, b], [b, c]]) A.beam(q, w, .5, .5, i % 2 ? VIO : 0x7ab0ff, { k: .55 });
    if ((l + i) % 3 === 0) {
      K.beacon(b.clone().add(out), 0x9fc4ff, { size: .8, mode: 'flicker' });
      F.put({ fx: 'rack', phase: ph, rate: 3 }, S => S.add(new THREE.OctahedronGeometry(.4), { color: 0x9fc4ff, glow: 3, at: b.clone().addScaledVector(out, 1.1) }));
      for (let k = 0; k < 4; k++) F.put({ move: 'loop', to: new V(Math.cos(k * 1.6 + i) * 2.4, -4.6, Math.sin(k * 1.6 + i) * 2.4), mrate: .7 + k * .11, mphase: k * .27 + l * .1 }, S => S.box(b.x, b.y, b.z, .16, .16, .16, { color: 0xffc070, glow: 6 }));
    }
  }
  for (const k of [-1, 1]) {
    const c = new V(ex + k * 19, ey, ez - 13 * k), hgt = 33 + k * 3; K.box(c.x, ey, c.z, 5, 1.6, 5, { color: HUE.hazard, kind: 7 }); K.lattice(c, c.clone().setY(ey + hgt), { w: 1.8, r: .14, color: 0xb0adba, px: 1 });
    F.put({ move: 'rock', to: c, mphase: 0, mrate: .025, mamp: .02 }, S => S.box(c.x, ey + hgt, c.z, 2.6, 2.4, 2.6, { color: DARK, win: 1 }));
    F.put({ move: 'spin', to: c, mrate: k * .025, mphase: k > 0 ? .5 : 0 }, S => { const h = ey + hgt + 2, q = (x, y) => new V(c.x + x, h + y, c.z); S.lattice(q(-8, 0), q(24, 0), { w: 1.5, r: .1, color: 0xb0adba, px: 1 }); S.box(c.x - 7, h - 2, c.z, 3, 2.6, 2.6, { color: DARK }); S.bar(q(0, 5), q(22, .8), .07, { px: .8 }); S.bar(q(0, 5), q(-7, .8), .07, { px: .8 }); S.bar(q(0, 0), q(0, 5), .2); S.bar(q(18, 0), q(18, -13), .06, { px: .8 }); S.beam(q(15, -13.4), q(21, -13.4), .9, .9, sm); S.box(c.x + 24, h + .8, c.z, .8, .8, .8, { color: HUE.ruby, glow: 5 }); S.box(c.x + 18, h - 1, c.z, 1, .5, 1, { color: 0xffffff, glow: 3 }); });
  }
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + .2, r = 17 + i % 3 * 2.4, x = ex + Math.cos(a) * r, z = ez + Math.sin(a) * r; if (i % 3) for (let k = 0; k < 3; k++) K.box(x, ey + k * .9, z, 6, .7, .8, { ...sm, yaw: a + k * .05 }); else K.box(x, ey, z, 3, 2, 2, { color: 0x5b5670, kind: 2, yaw: a }).box(x, ey + 2, z, 2.4, .15, 1.4, { color: VIO, glow: 1.8, yaw: a }); }

  // The engineers' screen stands on the south rim. digits holds one set of bars per numeral: tens, then ones.

  const SEG = ['1110111', '0010010', '1011101', '1011011', '0111010', '1101011', '1101111', '1010010', '1111111', '1111011'], bz = ez + 31, digits = [];
  K.box(ex, ey, bz, 30, .5, 7, { color: PALE, kind: 2 }).box(ex, ey + .5, bz - 3, 30, 1.1, .4, sm).box(ex, ey + 8.6, bz - 3, 30.4, .5, .7, { color: VIO, glow: 1.8 });
  for (let i = 0; i <= 6; i++) K.box(ex - 15 + i * 5, ey + .5, bz - 3, .3, 8.4, .5, sm);
  A.add(new THREE.PlaneGeometry(30, 7).translate(ex, ey + 5, bz - 3), 'holo', VIO, { k: .12 });
  K.box(ex, ey + 9.4, bz - 3, 11, 7, .7, { color: 0x14121c });
  for (let i = 0; i < 9; i++) { const x = ex - 13 + i * 3.2; figure(near, K, x, ey + .5, bz + 1 + (i % 3) * .5, Math.PI + (i % 2) * .4 - .2, { s: 1.35, color: i % 3 ? 0xf2eefa : 0x3a3450, trim: 0xffd9a0, arms: i % 2 }); if (i % 2) near.box(x, ey + .5, bz - 1.2, 2.2, 1.3, .9, { color: DARK }).box(x, ey + 1.8, bz - 1.2, 1.9, .12, .7, { color: 0x7ab0ff, glow: 1.8 }); }
  for (const place of [0, 1]) digits.push(SEG.slice(0, place ? 10 : 4).map(bits => K.part(S => [[0, 2, 1, 2], [0, 1, 0, 2], [1, 1, 1, 2], [0, 1, 1, 1], [0, 0, 0, 1], [1, 0, 1, 1], [0, 0, 1, 0]].forEach(([x0, y0, x1, y1], k) => { if (bits[k] === '1') for (const z of [-.45, .45]) { const q = (x, y) => new V(ex + (place ? .9 : -3.9) + x * 3 * 1, ey + 10.4 + y * 2.5, bz - 3 + z); S.beam(q(x0, y0), q(x1, y1), .55, .2, { color: 0xffb454, glow: 2.4 }); } }))));

  await K.rest();

  // Two lanes of pulses carry the vaults' orders to the crew.

  for (const m of [-5, 0, 5]) { const q0 = o(1.16, R + 27), q1 = new V(ex - 47, 0, ez - 20), n = 16, q = u => P(lerp(q0.x, q1.x, u), .5, lerp(q0.z, q1.z, u) + m * (1 - u * .4)); for (let i = 0; i < n; i++) F.put({ fx: 'run', phase: i / n, rate: .45, amp: 3 }, S => S.beam(q(i / n), q((i + 1) / n), m ? .5 : 1.1, .3, { color: m ? LILAC : VIO, glow: 1.8 })); }
  for (let i = 0; i < 12; i++) F.put({ fx: 'run', phase: i / 12, rate: .45, amp: 3 }, S => S.beam(new V(ex - 47 + i * 3, ey + .15, ez - 20 + i * 1.2), new V(ex - 44 + i * 3, ey + .15, ez - 18.8 + i * 1.2), 1.1, .2, { color: VIO, glow: 1.8 }));

  // Stepped white terraces fill the ground on both sides of the forecourt: pale trees, violet hedges, still water and
  // staff on their break.

  for (const [t0, t1] of [[.5, .9], [-.88, -.42]]) {
    for (let j = 0; j < 4; j++) { const r = 251 + j * 11, h = 3.2 - j * .9; arc(K, r, r + 11.6, -5, 5 + h, t0, t1, { color: j % 2 ? 0x77747f : 0x86838f, kind: 2, gloss: .15 }); arc(K, r + 11.2, r + 11.8, h - .5, .4, t0, t1, { color: VIO, glow: 1.2 }); }
    for (let i = 0; i < 15; i++) {
      const a = lerp(t0 + .025, t1 - .025, i / 14), j = i % 4, h = 3.2 - j * .9, p = o(a, 256 + j * 11, h);
      if (i % 5 === 2) { arc(K, 251 + j * 11 + 2.5, 251 + j * 11 + 8.5, h, .5, a - .034, a + .034, { color: PALE }); const q = o(a, 256.5 + j * 11, h + .55); K.drum(q.x, q.y - .4, q.z, 2.8, 2.8, .5, { seg: 18, color: 0x4a3a8a, gloss: .9, glow: .4 }); A.water(q.clone().setY(q.y + .15), 2.7, LILAC, { k: .7 }); }
      else if (i % 5 === 4) { K.box(p.x, p.y, p.z, 4, .6, 1.2, { ...sm, yaw: -a }); for (const e of [-1, 1]) figure(near, K, p.x + e * 1.4 * Math.cos(a), p.y, p.z - e * 1.4 * Math.sin(a), rnd() * 6, { s: 1.2, color: e > 0 ? 0xe4dff0 : 0x5a4a88, trim: LILAC }); }
      else { K.drum(p.x, p.y, p.z, 1.8, 1.9, .9, { seg: 12, ...sm }); K.bar(p, p.clone().setY(p.y + 4.6), .22, { color: 0xb8b2c4 }); for (let k = 0; k < 6; k++) K.add(new THREE.IcosahedronGeometry(1.5 - k * .14, 1), { color: [0xb28ae8, 0xd8c8f0, 0x8a62d0][k % 3], glow: .2, at: [p.x + Math.cos(k * 2.4) * 1.1, p.y + 4.2 + k * .55, p.z + Math.sin(k * 2.4) * 1.1] }); }
      if (i % 3 === 0) for (let k = 0; k < 4; k++) { const q = o(a + .02 + k * .006, 252.4 + j * 11, h); K.add(new THREE.IcosahedronGeometry(.8, 0), { color: 0x7a52c8, glow: .25, at: [q.x, q.y + .5, q.z] }); }
    }
    for (let i = 0; i < 6; i++) { const a = lerp(t0 + .04, t1 - .1, i / 5), j = i % 4, p = o(a, 259 + j * 11, 3.25 - j * .9); F.put({ move: 'spin', to: new V(X, 0, Z), mrate: 0, mphase: 0 }, S => figure(S, K, p.x, p.y, p.z, -a + Math.PI / 2, { s: 1.25, color: 0xe4dff0 })); }
    const c = o((t0 + t1) / 2, 272); K.pool(c.x, c.z, 60, .22, soft);
  }

  // Prototypes sprint round the test track, and delivery drones carry crates low over the campus.

  for (let i = 0; i < 10; i++) { const a = i * .34, r = i % 2 ? 38.4 : 33.6, tx = X - 196, tz = Z + 292; F.put({ move: 'spin', to: new V(tx, 0, tz), mrate: i % 2 ? .034 : .03, mamp: .55 }, S => figure(S, K, tx + Math.cos(a) * r, at(tx, tz) + .9, tz + Math.sin(a) * r, a, { s: 1.9, arms: i % 3 ? 1 : 0, glow: .3, color: i % 4 ? 0xe9e6f4 : 0x4a4560 })); }
  [[[292, 16, 128], [262, 14, 250]], [[-292, 20, 128], [-90, 24, 268]], [[70, 26, 262], [250, 18, 236]], [[180, 22, 196], [292, 34, 116]], [[-40, 24, 330], [-196, 20, 292]], [[220, 30, 30], [284, 22, 170]], [[140, 26, 230], [40, 20, 300]]].forEach(([a, b], i) => {
    const q = new V(X + a[0], Y + a[1], Z + a[2]), e = new V(X + b[0], Y + b[1], Z + b[2]);
    F.put({ move: 'shuttle', to: e.sub(q), mrate: .024 + i * .003, mphase: i * .29 }, S => { S.box(q.x, q.y, q.z, 2.4, .5, 1.4, { color: 0xe9e6f4, gloss: .5 }); S.box(q.x, q.y - 1.7, q.z, 1.7, 1.6, 1.5, { color: i % 2 ? 0x5b4a8c : 0xb8b2c4, kind: 2 }); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) S.drum(q.x + u * 1.9, q.y + .2, q.z + v * 1.3, .8, .8, .15, { seg: 8, color: u > 0 ? VIO : ICE, glow: 2.6 }); S.box(q.x, q.y - .1, q.z + .8, .6, .3, .1, { color: HUE.ruby, glow: 5 }); });
  });

  // A thin ring of light climbs the glass, one pass every 18 s.

  const scan = new THREE.Mesh(new THREE.TorusGeometry(1, .0045, 5, 120).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(VIO).multiplyScalar(1.8), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  scan.userData.noShadow = true; K.group.add(scan);

  // ---------- fence, gates and pads ----------

  // White posts follow the ground's shape with two violet beams between them. The line opens at the station, the two gates
  // and the pads. Light runs round it.

  const FR = 398, N = 72, cz0 = Z0, gates = [.4, 2.03, 0], turn = (a, g) => Math.abs(((a - g + Math.PI * 3) % TAU) - Math.PI), bulge = a => FR + 34 * Math.sin(a * 3 + .7) * Math.min(1, ...gates.map(g => Math.max(0, turn(a, g) - .1) * 3)), fp = (a, h = 0) => { const q = bulge(a), x = X + Math.sin(a) * q, z = cz0 + Math.cos(a) * q; return P(x, h, z); }, open = a => turn(a, 3.5) < .24 || gates.some(g => Math.abs(((a - g + Math.PI * 3) % TAU) - Math.PI) < .062);
  for (let i = 0; i < N; i++) {
    const a = i / N * TAU, b = (i + 1) / N * TAU;
    if (open(a) && turn(a, 3.5) < .24) continue;
    K.beam(fp(a, -1), fp(a, 6), 1.3, .8, sm); K.box(fp(a).x, fp(a, 6).y, fp(a).z, 1.4, .5, 1.4, { color: VIO, glow: 3 });
    if (!open((a + b) / 2)) for (const h of [2.2, 4.8]) F.put({ fx: 'run', phase: (i / N * 3) % 1, rate: h < 3 ? PULSE : -PULSE, amp: 2 }, S => S.bar(fp(a, h), fp(b, h), .09, { color: VIO, glow: 2.6, px: 1.1, gone: 4500 }));
    if (i % 4 === 0) K.pool(fp(a).x, fp(a).z, 24, .28, soft);
  }
  ring(6, a => { const p = fp(a), y = p.y; K.drum(p.x, y - 1, p.z, 5, 4, 10, { seg: 8, ...sm, kind: 2 }); K.drum(p.x, y + 9.2, p.z, 5.4, 5.4, 1.5, { seg: 8, color: 0x2a2638, win: 1.2 }); K.drum(p.x, y + 10.9, p.z, 5.8, 4, 1.6, { seg: 8, ...sm }); K.bar(new V(p.x, y + 13, p.z), new V(p.x + Math.sin(a) * 6, y + 13, p.z + Math.cos(a) * 6), .4, { color: HUE.basalt }); K.beacon(new V(p.x, y + 14.4, p.z), HUE.ruby, { size: .8, mode: 'pulse', rate: .3 }); }, .9);
  await K.rest();
  for (const g of gates) for (const s of [-1, 1]) { const p = fp(g + s * .055); K.box(p.x, p.y - 1, p.z, 5, 9, 8, { ...sm, win: .8, yaw: -g }); K.box(p.x, p.y + 8.1, p.z, 5.6, .5, 8.6, { color: VIO, glow: 1.6, yaw: -g }); for (let k = 0; k < 2; k++) { const q = fp(g + s * (.025 + k * .012)); figure(near, K, q.x, q.y, q.z, face(Math.sin(g), Math.cos(g)), { s: 1.3, color: 0x2c2838 }); } }

  [[-150, -250, 22, 1.5], [-96, -286, 17, 1]].forEach(([dx, dz, r, s], i) => { const x = X + dx, z = Z + dz, t = K.pad(x, z, r, { light: 'violet', mark: i ? 'cross' : 'h', color: 0x80828c }); if (i < 2) hopper(K, K, x, t + .25, z, 2 + i, { s, color: WHITE, trim: VIO }); K.pool(x, z, r * 1.8, .8, cool); });

  // Radiators for the vaults: ranks of white fins on the shadow side.

  for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const x = X - 20 + i * 26, z = Z - 190 - j * 24, y = at(x, z); K.fin(x, y + 4, z, 22, 10); K.box(x, y + 2.6, z, 23, 1.2, 1.4, { color: HUE.iron }); for (const k of [-8, 8]) K.bar(P(x + k, -1, z), P(x + k, 3, z), .35); if (j === 0) K.box(x, y + 14.2, z, 21, .3, .5, { color: LILAC, glow: 1.4 }); }
  K.pool(X + 45, Z - 214, 90, .5, soft);

  // Pale paths and the wide ring round the dome.

  arc(K, R + 12, R + 26, -4, 4.3, .2, TAU - .2, { color: PALE, gloss: .4 });
  arc(K, R + 26.2, R + 26.8, -.6, 1.2, .2, TAU - .2, { color: VIO, glow: 1.4 });
  ring(16, a => { const p = o(a, R + 16); K.pool(p.x, p.z, 48, .2, soft); });

  // ---------- the ground inside the fence ----------

  // Graded lanes with wheel tracks and curb lamps. Trenches carry the vault's light out to the yards and the towers.

  const lane = (pts, w = 9) => { for (let i = 0; i < pts.length - 1; i++) { const L = pts[i].distanceTo(pts[i + 1]), n = Math.ceil(L / 14); for (let k = 0; k < n; k++) { const a = pts[i].clone().lerp(pts[i + 1], k / n), b = pts[i].clone().lerp(pts[i + 1], (k + 1.02) / n), u = b.clone().sub(a).setY(0).normalize(), g = (p, m, h) => { const q = new V(p.x - u.z * m, 0, p.z + u.x * m); q.y = at(q.x, q.z) + h; return q; }; K.beam(g(a, 0, .1), g(b, 0, .1), w, .5, { color: HUE.soil, kind: 10 }); for (const m of [-2.4, -1.2, 1.2, 2.4]) near.beam(g(a, m, .38), g(b, m, .38), .5, .06, { color: 0x5f5a53, kind: 10 }); if (k % 3 === 0) for (const m of [-1, 1]) K.box(g(a, m * w * .55, 0).x, g(a, m * w * .55, 0).y, g(a, m * w * .55, 0).z, .5, 1.1, .5, { color: ICE, glow: 2.4 }); } } };
  const po = (a, r0) => { const q = new V(X + Math.sin(a) * r0, 0, cz0 + Math.cos(a) * r0); return q; }, ringLane = (a0, a1, r0, n) => lane(Array.from({ length: n + 1 }, (_, i) => po(lerp(a0, a1, i / n), r0)));
  ringLane(.55, 1.9, 352, 10); ringLane(-.12, -1.2, 352, 8); ringLane(-1.75, -2.55, 366, 6);
  lane([po(-.62, 352), po(-.62, 392)], 8); lane([new V(X - 330, 0, Z + 60), new V(X - 300, 0, Z - 40), new V(X - 262, 0, Z - 78)]); lane([new V(X + 330, 0, Z + 70), new V(X + 346, 0, Z - 30)]);
  const trench = (a, b) => { const L = a.distanceTo(b), n = Math.ceil(L / 12); for (let k = 0; k < n; k++) { const q = (u, h, m = 0) => { const p = a.clone().lerp(b, u), d = b.clone().sub(a).normalize(); p.x -= d.z * m; p.z += d.x * m; p.y = at(p.x, p.z) + h; return p; }; for (const m of [-1.3, 1.3]) K.beam(q(k / n, .25, m), q((k + 1) / n, .25, m), .5, 1, { color: 0x4a4654, kind: 2 }); F.put({ fx: 'run', phase: .6 + k / n * .39, rate: PULSE, amp: 2.4 }, S => S.beam(q(k / n, .3), q((k + 1) / n, .3), 1, .4, { color: VIO, glow: 2.6 })); } };
  for (const [a, r0, r1] of [[-1.25, R + 30, 250], [1.22, R + 30, 246], [-2.75, R + 28, 330], [2.55, R + 28, 200], [-1.72, R + 30, 340], [1.55, R + 30, 330]]) trench(o(a, r0), o(a, r1));

  // The test track, southwest: a banked oval that two prototypes run round.

  { const cx = X - 196, cz = Z + 292, cy = at(cx, cz) + .2; for (const [r0, c, h] of [[43, 0x7b7884, .5], [35, 0x7b7884, .5]]) K.add(new THREE.RingGeometry(r0 - 6, r0, 48).rotateX(-Math.PI / 2), { color: c, kind: 2, at: [cx, cy + h, cz] });
    K.drum(cx, cy - 3, cz, 46, 44, 3.2, { seg: 48, open: true, color: 0x6a6776, kind: 2 }); for (const r0 of [28.6, 36, 43.6]) K.add(new THREE.TorusGeometry(r0, .25, 5, 56).rotateX(Math.PI / 2), { color: r0 === 36 ? ICE : VIO, glow: 1.6, at: [cx, cy + .7, cz] });
    K.drum(cx, cy, cz, 26, 26, .4, { seg: 40, color: 0x3a3842, kind: 2 }); K.drum(cx, cy, cz, 6, 5, 9, { seg: 12, ...sm, win: 1.2 }); K.drum(cx, cy + 9, cz, 7.4, 7, 3, { seg: 12, color: LILAC, glow: .8 }); K.drum(cx, cy + 12, cz, 7.8, 6.4, .8, { seg: 12, ...sm }); K.letters('TRACK 3', { at: new V(cx, cy + .6, cz + 18), size: 4, flat: true, mode: 'lit', color: ICE, glow: 1.2 });
    [[40, .045, 0], [32, -.052, .3], [40, .045, .46]].forEach(([r0, mrate, mphase], i) => F.put({ move: 'spin', to: new V(cx, 0, cz), mrate, mphase }, S => rover(S, K, cx + r0, cy + .6, cz, mrate > 0 ? 0 : Math.PI, { s: 1.2, color: i ? 0xd8d4e4 : 0x3a3450, lamp: 0xe8dcff })));
    ring(6, a => K.pool(cx + Math.cos(a) * 40, cz + Math.sin(a) * 40, 24, .3, soft)); }

  // The parts yard, southeast: racked beams, limb crates and cable drums under lamps, with a gantry that crosses it.

  { const cx = X + 268, cz = Z + 252, cy = at(cx, cz); for (let i = 0; i < 60; i++) { const gx = cx - 42 + (i % 10) * 9.4, gz = cz - 24 + Math.floor(i / 10) * 9.6, y = at(gx, gz) - .2, t = (i * 7 + Math.floor(i / 10)) % 5; if (Math.floor(i / 10) === 3) continue; if (t < 2) for (let k = 0; k < 2 + i % 3; k++) K.box(gx, y + k * 1.7, gz, 7.4, 1.5, 3, { color: [0x8a8698, 0x5b5670, 0xaaa6b6][(i + k) % 3], kind: 2 }); else if (t === 2) for (let k = 0; k < 3; k++) K.beam(new V(gx - 3.6, y + .8 + k, gz + k * .2), new V(gx + 3.6, y + .8 + k, gz + k * .2), .8, .8, sm); else if (t === 3) K.bar(new V(gx, y + 2.2, gz - 1.6), new V(gx, y + 2.2, gz + 1.6), 2.4, { color: 0x4a4458, seg: 14, open: false }).bar(new V(gx, y + 2.2, gz - .9), new V(gx, y + 2.2, gz + .9), 2.5, { color: VIO, glow: .8, seg: 14 }); else figure(near, K, gx, y + .2, gz, rnd() * 6, { s: 1.4, arms: 1, color: 0xd8d4e4 }); }
    for (const z of [cz - 31, cz + 34]) K.beam(new V(cx - 48, cy + .3, z), new V(cx + 50, cy + .3, z), 1, .8, { color: HUE.iron }); F.put({ move: 'shuttle', to: new V(80, 0, 0), mrate: .02 }, S => { for (const z of [cz - 31, cz + 34]) { S.beam(new V(cx - 44, cy, z), new V(cx - 40, cy + 17, z), 1, 1, sm); S.beam(new V(cx - 36, cy, z), new V(cx - 40, cy + 17, z), 1, 1, sm); } S.lattice(new V(cx - 40, cy + 18, cz - 34), new V(cx - 40, cy + 18, cz + 37), { w: 3, r: .2, color: 0xb0adba, px: 1 }); S.box(cx - 40, cy + 14.5, cz + 6, 4, 3, 5, { color: DARK, win: 1 }); S.box(cx - 40, cy + 13.8, cz + 6, 3, .4, 4, { color: 0xffffff, glow: 4 }); S.bar(new V(cx - 40, cy + 14, cz + 6), new V(cx - 40, cy + 6, cz + 6), .12, { px: .8 }); S.box(cx - 40, cy + 4, cz + 6, 7, 2, 3, { color: 0x8a8698, kind: 2 }); });
    K.pool(cx, cz, 62, .24, cool); }

  // Coolant fins for the vaults on the west side, with pumps, and rovers on the ring lane.

  for (let i = 0; i < 7; i++) { const q = o(-1.72, 262 + i * 9), y = at(q.x, q.z); for (const m of [-14, 14]) { K.box(q.x, y - .3, q.z + m, .5, 9 + (i % 3) * 1.4, 18, { color: 0x9a96a8, gloss: .5 }); K.box(q.x, y + 8.8 + (i % 3) * 1.4, q.z + m, .7, .3, 18, { color: LILAC, glow: 1.6 }); } }
  for (const [a, da] of [[.6, 1.2], [-.2, -.9]]) { const c = po(a, 352), d = po(a + da * .12, 352); F.put({ move: 'shuttle', to: d.clone().sub(c).setY(at(d.x, d.z) - at(c.x, c.z)), mrate: .02 }, S => rover(S, K, c.x, at(c.x, c.z) + .4, c.z, face(d.x - c.x, d.z - c.z), { s: 1.4, color: 0xd8d4e4, load: 0x5b5670 })); }

  // Courier drones cross between the tower, the halls and the pads.

  for (const [a, b, mrate] of [[[-226, 150, -110], [250, 60, -150], .016], [[-140, 70, -240], [220, 90, 120], .012], [[-280, 90, 110], [0, 110, -40], .018], [[270, 60, 250], [120, 80, -200], .014]]) { const q = new V(X + a[0], Y + a[1], Z + a[2]), e = new V(X + b[0], Y + b[1], Z + b[2]); F.put({ move: 'shuttle', to: e.sub(q), mrate, mphase: a[0] * .01 }, S => { S.box(q.x, q.y, q.z, 3, 1, 3, { color: DARK }); for (const k of [-1, 1]) { S.box(q.x + k * 2.4, q.y + .4, q.z, 1.2, .5, 1.2, { color: VIO, glow: 5 }); S.box(q.x, q.y + .4, q.z + k * 2.4, 1.2, .5, 1.2, { color: ICE, glow: 4 }); } }); }

  // The tube-lev stop toward Lunacent (south-southeast) and the one toward Melange (east-northeast).

  for (const [g, r, from] of [[.4, FR + 26, o(.34, S1 + 8)], [2.03, FR + 26, P(X + 340, 0, Z - 113)]]) {
    const c = new V(X + Math.sin(g) * r, 0, cz0 + Math.cos(g) * r), u = new V(Math.sin(g), 0, Math.cos(g)), w = new V(u.z, 0, -u.x);
    K.box(c.x, at(c.x, c.z) - .6, c.z, 16, 2.6, 46, { color: PALE, kind: 2, yaw: face(u.x, u.z) });
    const q = (k, m, h) => { const p = c.clone().addScaledVector(u, k).addScaledVector(w, m); return new V(p.x, at(c.x, c.z) + h, p.z); };
    K.bar(q(-20, 0, 4), q(20, 0, 4), 6.4, { ...sm, seg: 26, open: true });
    for (const m of [-3.6, 0, 3.6]) K.bar(q(-19, m, 4 + Math.sqrt(6.4 * 6.4 - m * m) + .2), q(19, m, 4 + Math.sqrt(6.4 * 6.4 - m * m) + .2), .4, { color: VIO, glow: 2.2 });
    const e = q(-20, 0, 0); line([from, e], 3.2); K.pool(c.x, c.z, 46, .5, cool);
  }

  // ---------- crews ----------

  // Bioroids walk: a squad laps the east yard in step, and pairs carry beams across the west yard.

  const M = 34, one = new THREE.Matrix4(), man = K.copies(S => { figure(S, K, 0, 0, 0, Math.PI, { s: 1.8, glow: .06, arms: 1, color: 0x9c98ac }); S.box(0, 3.9, -.3, .4, .3, .4, { color: 0xffe0b0, glow: 2.4 }); }, Array.from({ length: M }, () => one), { moving: true });
  const q4 = new THREE.Quaternion(), p = new V(), sc = new V(1, 1, 1), UP = new V(0, 1, 0), put = (i, x, y, z, dx, dz) => man.setMatrixAt(i, one.compose(p.set(x, y, z), q4.setFromAxisAngle(UP, Math.atan2(-dx, -dz)), sc));

  await K.rest();

  let buried = false;

  // Moving parts stay inside this ball, so the renderer may skip them when it is out of view.

  for (const m of [F.done(9000), A.done(6000), DF.done(9000)]) { m.geometry.boundingSphere = new THREE.Sphere(new V(X, Y, Z), 900); m.frustumCulled = true; }
  return {

    // While the ride is underground only the shaft draws.

    under(on) { buried = on; for (const m of K.group.children) m.visible = !on || m === D0.group; },
    update(t, dt, cam, d) {
      DF.show(d);
      if (buried) { for (const m of K.group.children) m.visible = m === D0.group; return; }
      F.show(d); A.show(d);
      man.visible = d < 2200; halo.visible = d < 6000; halo.rotation.y = t * .12;
      { const u = t / 18 % 1, b = u * 1.45, r = Math.cos(b) * (R + 1.2); scan.visible = d < 4000; scan.position.set(X, D.top + Math.sin(b) * (D.H + 1.2), Z); scan.scale.set(r, R, r); scan.material.opacity = Math.min(1, u * 8, (1 - u) * 5); }
      { const n = Math.floor(t % LAP); digits.forEach((set, k) => set.forEach((m, i) => { m.visible = d < 1500 && i === (k ? n % 10 : Math.floor(n / 10)); })); }
      if (d > 2200) return;
      for (let i = 0; i < 24; i++) { const a = t * .045 + Math.floor(i / 3) * .13, r = 28 + (i % 3) * 3; put(i, ex + Math.cos(a) * r, ey + .35 * Math.abs(Math.sin(t * 1.5)), ez + Math.sin(a) * r, -Math.sin(a), Math.cos(a)); }
      for (let i = 24; i < M; i++) { const n = i - 24, k = n >> 1, a = 2.4 + k * .75, u = (t / 40 + k * .21) % 1, s = u < .5 ? 1 : -1, w = 1 - Math.abs(u * 2 - 1), r = lerp(32, 13, w) + (n % 2) * 5; put(i, wx + Math.cos(a) * r, wy + .3 * Math.abs(Math.sin(t * 1.5 + k)), wz + Math.sin(a) * r, -s * Math.cos(a), -s * Math.sin(a)); }
      man.instanceMatrix.needsUpdate = true;
    },
  };
}
