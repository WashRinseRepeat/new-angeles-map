// Serenity Beachhead: a battlefield of the War, left as it was. Landing craft came down in the south, and the line held
// round three small domes in the north. Trenches, wrecks and signal towers stand in between. All shapes, and
// the flare that still goes up, are INVENTED.

import { SITES } from '../layout.js';
import { war, WAR } from './xiangong.js';
import { haze } from './tycho.js';

export const site = { ...SITES.beachhead, accent: 0x9fb0a0 };

export default async function build(K) {
  const { THREE, V, HUE, P, at, rnd, lerp, TAU } = K, [X, Z] = K.center, W = war(K, { mid: 1300, close: 640 }), { span, pick, wrap, local, noise, near, fine, frame } = W;
  const OLIVE = 0x5d6153, GRAY = 0x5c5d58, BURNT = 0x2b2a29, DARK = 0x121315, STEEL = 0x6d6a66, on = (x, z, o) => local(X + x, at(X + x, Z + z), Z + z, o);

  K.place({
    name: 'Serenity Beachhead', kicker: 'Ruins of the War', district: site.district, at: P(X, 40, Z), look: P(X - 26, 8, Z - 70),
    view: { get dist() { return innerWidth < innerHeight ? 640 : 400; }, az: 24, pol: 74 },
    text: [
      'Serenity Beachhead is a battlefield of the War, left as it was when the fighting stopped. Four landing craft sit in the south with their ramps down. Three cracked domes stand on the rise to the north, and trenches and burnt-out carriers fill the ground between them. An old flare still goes up over the lines now and then and drifts down red. The landing itself took nineteen minutes. The fight for the domes lasted eleven weeks, and it ran on past its end because the signal towers were down and nobody could call off the guns.',
      'The dead were sent home under the treaty. An air bottle stands in front of the landing craft for each of them, and soldiers from Armstrong Base drive out to set the fallen ones upright. With no wind, the bootprints have kept their edges. One trail leads down a ramp, past a carrier and over the first trench, then turns around.',
    ],
  });

  // ---------- the domes ----------

  // Three hardened domes on the rise the fight was about. Each cracked in its own way.

  const DOMES = [[-30, -236, 76, 1.5, 1.5, .62], [-196, -198, 50, .9, 2.1, .7], [136, -214, 56, 2.2, .9, .74]];
  DOMES.forEach(([x, z, r, hit, bad, h], i) => {
    W.wreck(X + x, Z + z, r, { fate: ['torn', 'split', 'punched'][i], hit, bad: i === 2 ? 1.9 : bad, h, use: ['command', 'bunks', 'clinic'][i], lit: [.5, 0, 0][i], NA: 32, NV: 8, thick: 3, rw: 1.5, out: [0x9c988d, 0x8d8a82, 0xa39d90][i], rib: 0x4a4744, tint: [0x6d6a63, 0x565c5c, 0x7a7467], chips: 40 });

    // Hull shards that flew off, and a belt of sandbags and firing slits round the foot.

    for (let k = 0; k < 7; k++) { const a = hit + span(-1, 1), q = r + span(10, 60), s = span(8, 17); on(x + Math.cos(a) * q, z + Math.sin(a) * q, { ry: rnd() * 6, rx: span(-.5, .5), rz: span(-.4, .4), S: near }).add(W.curl(s, s * 1.3, 1.6, -s * .14), { color: 0x9c988d, kind: 5 }); }
    for (let k = 0; k < 40; k++) { const a = k / 40 * TAU, q = r + 9; if (Math.abs(wrap(a - hit)) < .5 || rnd() < .3) continue; for (let m = 0; m < 5; m++) on(x + Math.cos(a) * q, z + Math.sin(a) * q, { ry: a - Math.PI / 2, S: near }).box(-2.6 + (m % 3) * 2 + (m > 2 ? 1 : 0), m > 2 ? 1 : -.1, 0, 1.9, 1.1, 1.3, { color: pick([0x8a8272, 0x7d7667, 0x918977]) }); }
  });
  await K.rest();
  for (const l of [[[-104, -222], [-150, -206]], [[46, -232], [62, -226]], [[72, -222], [82, -220]]]) K.tube(l.map(([x, z]) => [X + x, Z + z]), 4, { band: 0, nodes: false, color: 0x85827a, kind: 5 });

  // ---------- trenches ----------

  // The defenders' two lines bend round the domes, joined by crooked runs. The attackers dug one line on the plain and
  // drove two saps toward the enemy.

  const zig = (a, b, n, amp, bow = 0) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), o = (i % 2 ? amp : -amp) * span(.6, 1.2) + bow * Math.sin(Math.PI * t), q = t + (i && i < n ? span(-.18, .18) / n : 0); return [X + a[0] + dx * q - dz / L * o, Z + a[1] + dz * q + dx / L * o]; });
  const hits = l => i => l.includes(i);
  const LINES = [
    { line: zig([-395, -120], [350, -100], 27, 11, 86), w: 3.2, h: 3.4, cut: hits([6, 17]) },
    { line: zig([-290, -138], [262, -132], 19, 9, 40), w: 2.8, h: 2.9, cut: hits([12]) },
    ...[[[-190, -96], [-178, -58], 3], [[-20, -88], [-8, -36], 4], [[120, -94], [126, -46], 3]].map(([a, c, n]) => ({ line: zig(a, c, n, 5), w: 2.4, h: 2.4 })),
    { line: zig([-350, 196], [330, 178], 23, 11, -26), w: 3, h: 3.1, cut: hits([4, 15]) },
    { line: zig([-120, 166], [-84, 52], 8, 8), w: 2.4, h: 2.4 }, { line: zig([150, 148], [196, 40], 8, 8), w: 2.4, h: 2.4, cut: hits([5]) },
  ];
  await W.trenches(LINES, { kit: true });

  await K.rest();

  // Boards and foil along the crest of each bank catch the Earthlight, so the zigzags read at night.

  for (const { line, w, h, cut = () => false } of LINES) {
    let p = [];
    line.slice(1).forEach((b, i) => { const a = line[i], m = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3)); for (let k = 0; k < m; k++) p.push([lerp(a[0], b[0], k / m), lerp(a[1], b[1], k / m), cut(i)]); });
    for (let k = 0; k < 3; k++) p = p.map((c, i) => i && i < p.length - 1 ? [(p[i - 1][0] + 2 * c[0] + p[i + 1][0]) / 4, (p[i - 1][1] + 2 * c[1] + p[i + 1][1]) / 4, c[2]] : c);
    for (const s of [-1, 1]) for (let i = 1; i < p.length - 2; i++) {
      if (p[i][2] || noise(i * .37 + s, w * 9) < -.3) continue;
      const q = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return P(a[0] - (b[1] - a[1]) / L * s * w * 1.58, h + .25, a[1] + (b[0] - a[0]) / L * s * w * 1.58); }, a = q(p[i], p[i + 1]), b = q(p[i + 1], p[i + 2]);
      if (a.distanceTo(b) < 5) K.beam(a, b, .5, .3, { color: 0x8f9cae, kind: 6, glow: 1 });
    }
  }

  // Dugouts and gun pits along the first line. The long guns point at the landing.

  const pit = (x, z, yaw, dead) => {
    const y = at(X + x, Z + z), f = on(x, z, { ry: yaw });
    f.add(new THREE.TorusGeometry(14, 4.4, 8, 30, TAU - 1).rotateZ(Math.PI / 2 + .5).rotateX(Math.PI / 2).scale(1, .62, 1).translate(0, .4, 0), { color: HUE.soil, kind: 10, gloss: 0 });
    { const n = f.to(near); for (let c = 0; c < 3; c++) for (let k = 0; k < 34; k++) { const a = (k + c * .5) / 34 * TAU, q = 11.2 + c * .5; if (Math.abs(wrap(a - Math.PI / 2)) < .55 || rnd() < .06 * c) continue; const g = n.sub(Math.cos(a) * q, .2 + c * 1.05, Math.sin(a) * q, { ry: a - Math.PI / 2 }); g.box(0, 0, 0, 2, 1, 1.3, { color: pick([0x8a8272, 0x7d7667, 0x918977]) }); } n.drum(0, 0, 0, 10.6, 10.6, .3, { color: 0x55524b, kind: 5, seg: 20 }); }
    f.drum(0, -.4, 0, 6, 5, 2.4, { color: 0x3b3e3a, kind: 2 });
    const g = dead ? on(x + 2, z, { ry: yaw + .5, rz: .5, rx: .12 }) : f; g.box(0, 2, -1, 8, 6, 8, { color: OLIVE, kind: 2 });
    for (const s of [-1, 1]) { g.bar([s * 1.8, 5.6, 2], [s * 1.8, dead ? 5 : 13, 27], .8, { color: BURNT, seg: 7, open: false }); g.bar([s * 1.8, dead ? 5 : 13, 26], [s * 1.8, dead ? 5 : 13.6, 28.6], 1.2, { color: BURNT, seg: 7, open: false }); }
    { const n = g.to(near); n.box(0, 3, 3.4, 8.6, 5, .5, { color: 0x4f5347, kind: 2 }); for (const s of [-1, 1]) { n.bar([s * 1.8, 5.6, 1], [s * 1.8, dead ? 5.4 : 8, 9], 1.15, { color: 0x3a3d38, seg: 8, open: false }); n.wheel(s * 4.4, 4, -1, 1.5, .4, { color: 0x4a4c42 }); n.box(s * 3, 8, -3, 1.2, 1, 2, { color: 0x4a4c42 }); } n.box(0, 1.6, -6, 3, .4, 3, { color: STEEL }); n.box(0, 2, -7, 1.4, 1.6, .3, { color: 0x3a3d38 }); }
    for (let k = 0; k < 16; k++) { const a = span(-8, 8), c = span(-9, -5), e = rnd() * 6; f.to(near).bar([a, .55, c], [a + Math.cos(e) * 1.6, .55, c + Math.sin(e) * 1.6], .24, { color: 0xa8823c, gloss: .7, seg: 6 }); }
    for (let k = 0; k < 8; k++) f.box(span(-9, 9), 0, span(-9, -5), 2.2, 1.2, 1.2, { color: pick([0x7a6a4a, OLIVE]), kind: 2 });
  };
  pit(-250, -72, -.3); pit(-104, -8, .1, true); pit(74, -2, -.1); pit(232, -52, .4, true);
  for (const [x, z, ry] of [[-318, -84, .2], [-40, -14, 0], [160, -28, -.2], [30, -108, .1]]) { const f = on(x, z, { ry }); f.box(0, -.5, -9, 19, 5.6, 11, { color: 0x6f6b64, kind: 5 }); f.box(0, 2, -3.7, 14, 1.4, .8, { color: DARK }); f.box(0, 5, -9, 22, 1.8, 14, { color: 0x6b6760, kind: 3 }); const n = f.to(near); n.box(0, 1.6, -3.3, 15, .4, 1, { color: 0x8a857b }); n.box(0, 3.4, -3.3, 15, .5, 1.6, { color: 0x57534c }); for (const s of [-1, 1]) n.box(s * 3.4, 2, -3.4, .6, 1.4, .6, { color: 0x57534c }); for (let k = 0; k < 16; k++) n.box(-9.6 + (k % 8) * 2.7 + (k > 7 ? 1.2 : 0), 6.7 + (k > 7 ? .9 : 0), -4 + (k > 7 ? -.6 : 0), 2.5, 1, 1.6, { color: pick([0x8a8272, 0x7d7667, 0x918977]) }); n.bar([6, 6, -11], [6.6, 14, -11], .1, { color: STEEL }); n.box(-9.7, -.4, -9, .3, 4, 3, { color: DARK }); }

  // ---------- signal towers ----------

  // Three towers carried the calls. One leans, one lost its head, and one lies across the second line.

  const tower = (f, h, { top = 1, w = 9 } = {}) => {
    const n = Math.round(h / 12), q = k => w * lerp(1, .36, k / n * (top < 1 ? .6 : 1)), c = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let k = 0; k < n; k++) for (let i = 0; i < 4; i++) {
      const [a, b] = c[i], [d, e] = c[(i + 1) % 4], y0 = h * k / n, y1 = h * (k + 1) / n, gone = top < 1 && k > n - 3 && i < 2;
      if (!gone) f.bar([a * q(k), y0, b * q(k)], [a * q(k + 1), y1, b * q(k + 1)], .9, { color: STEEL, px: 1.3, seg: 4 });
      if (rnd() < .9 && !gone) f.bar([a * q(k), y0, b * q(k)], [d * q(k + 1), y1, e * q(k + 1)], .36, { color: k % 3 ? STEEL : WAR.rust, px: .9 });
      f.bar([a * q(k + 1), y1, b * q(k + 1)], [d * q(k + 1), y1, e * q(k + 1)], .4, { color: STEEL, px: .9 });
    }
    if (top < 1) return;
    f.box(0, h, 0, 9, 1.2, 9, { color: 0x4a4744, kind: 2 }); f.bar([0, h, 0], [0, h + 22, 0], .5, { color: STEEL, px: 1 });
    for (const [s, y, r] of [[1, -9, 8], [-1, -24, 6.4]]) { f.add(new THREE.SphereGeometry(r, 16, 5, 0, TAU, 0, .95).rotateX(-1.9 * s).translate(s * 5, h + y, s * 10), { color: 0x9a968c, kind: 5 }); f.bar([0, h + y, 0], [s * 5, h + y, s * 8], .8, { color: STEEL }); }
    for (const y of [-14, -34]) f.bar([-10, h + y, 0], [10, h + y, 0], .5, { color: STEEL, px: 1 });
  };
  await K.rest();
  const S1 = on(-286, -206, { rz: -.12, rx: .05, ry: .3 }); tower(S1, 132, { w: 11 }); K.beacon(S1.pt(0, 156, 0), 0xff3a2a, { size: 1.6, mode: 'flicker' });
  tower(on(50, -330, { ry: .5 }), 82, { top: .5, w: 11 }); on(66, -300, { ry: .7, rx: 1.36 }).bar([0, 0, 0], [3, 44, 0], .8, { color: STEEL, px: 1.2 });
  { const f = on(238, -196, { ry: -.9, rx: 1.5 }); f.M.setPosition(X + 238, at(X + 238, Z - 196) + 9, Z - 196); tower(f, 120, { w: 10 }); W.scorch(X + 238, Z - 196, 30); }
  for (const [x, z] of [[-340, -168], [-250, -272]]) K.sag(S1.pt(0, 96, 0), P(X + x, 0, Z + z), .22, .1, 7, { px: .9 });

  // ---------- landing craft ----------

  const sign = W.signs();

  // Four wedge-hulled craft on four legs, bow ramps down toward the enemy. One tipped, one burned out.

  const outline = p => new THREE.Shape(p.map(q => new THREE.Vector2(...q))), cast = (s, w, x) => new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).translate(0, 0, x - w / 2).rotateY(Math.PI / 2);
  const RIM = { color: 0x8f9cae, kind: 6, glow: 1.05, seg: 4 }; // the edge light that hulls take from Earth
  const HULL = [[-27, 6], [-24, 19], [8, 21], [19, 17], [27, 5], [18, 2], [-22, 2]], BAY = [[-27, 6], [-24, 19], [8, 21], [19, 17], [18.4, 15.6], [0, 15.6], [0, 4.4], [26.4, 4.4], [18, 2], [-22, 2]], fit = [];
  const craft = (x, z, ry, num, { rx = 0, rz = 0, burnt = 0, y = 0 } = {}) => {
    const f = on(x, z, { ry, rx, rz }); f.M.setPosition(X + x, at(X + x, Z + z) + y, Z + z);
    const c = { color: burnt ? BURNT : GRAY, kind: 2, gloss: .3 }, n = f.to(near);

    // Two side walls round an open bay, with a seat of steps for the wheelhouse on top.

    for (const s of [-1, 1]) f.add(cast(outline(HULL), 4.6, s * 10.7), c); f.add(cast(outline(BAY), 16.8, 0), c);
    f.box(0, 20, 14, 13, 5, 16, { color: burnt ? 0x222120 : 0x4c5357, kind: 2 }); f.box(0, 22, 5.6, 10, 2, .8, { color: DARK, gloss: .8 });

    // The open ramp with its treads, the engine pods and the legs.

    for (const s of [-1, 1]) f.bar([s * 8, 12, -20], [s * 8, -y + .4, -43], .22, { color: STEEL, seg: 4 });
    const a = f.pt(0, 4.6, -25), b = f.pt(0, -y + .5, -44), u = f.pt(1, 0, 0).sub(f.pt(0, 0, 0)); K.beam(a, b, 16, .8, { color: 0x545b5e, kind: 2 }); for (let k = 1; k < 14; k++) { const p = a.clone().lerp(b, k / 14).add(new V(0, .5, 0)); near.beam(p.clone().addScaledVector(u, -7.4), p.clone().addScaledVector(u, 7.4), .4, .3, { color: DARK }); } for (const s of [-1, 1]) near.beam(a.clone().addScaledVector(u, s * 7.8), b.clone().addScaledVector(u, s * 7.8), .4, 1.6, { color: 0xc8962a, kind: 7 });
    for (const s of [-1, 1]) for (const e of [-13, 17]) {
      f.drum(s * 17, 6, e, 3.4, 4.6, 11, { color: burnt ? 0x232221 : 0x747a7c, kind: 2, seg: 14 }); f.drum(s * 17, 2.6, e, 4.6, 2.6, 3.6, { color: DARK, open: true, seg: 14 });
      f.box(s * 14, 10, e, 4, 3, 5, { color: STEEL, kind: 2 });
      f.bar([s * 13, 6, e], [s * 22, -y - .6, e + Math.sign(e) * 5], .9, { color: STEEL }); f.drum(s * 22, -y - .4, e + Math.sign(e) * 5, 3.4, 2.4, 1.2, { color: STEEL, seg: 10 }); n.bar([s * 14, 12, e], [s * 19, 2 - y * .5, e + Math.sign(e) * 3], .5, { color: 0xa7aca8, gloss: .8 });
    }
    if (burnt) { f.add(new THREE.CircleGeometry(8, 9).rotateX(-Math.PI / 2).translate(1, 21.3, -2), { color: 0x080808 }); for (let k = 0; k < 15; k++) { const q = k / 15 * TAU; f.bar([1 + Math.cos(q) * 9, 20.6, -2 + Math.sin(q) * 8], [1 + Math.cos(q) * 11, span(24, 30), -2 + Math.sin(q) * 10], .5, { r1: .15, color: 0x3a3734, seg: 4 }); } for (let k = 0; k < 5; k++) f.bar([-8, 17, -15 + k * 5], [8, 17.6, -15 + k * 5], .5, { color: 0x141414, seg: 4 }); W.scorch(X + x, Z + z, 78, .8); }
    else fit.push(f.M.clone());
    for (const s of [-1, 1]) sign.add(num, { M: f.M.clone().multiply(new THREE.Matrix4().makeRotationY(s * Math.PI / 2).setPosition(s * 13.12, 9, 8)), size: 6.4, color: burnt ? '#55524c' : '#c9c6b8' });
    for (const s of [-1, 1]) n.box(s * 13.1, 16.4, 0, .4, 1.3, 30, { color: burnt ? 0x3a3835 : 0x9a7a35 });

    // Shell holes with torn rims, different on every hull.

    for (let k = 0; k < 5; k++) { const s = rnd() < .5 ? -1 : 1, h = n.sub(s * 13.08, span(6, 15), span(-14, 20), { ry: -s * Math.PI / 2 }), q = span(.5, 1.5); h.add(new THREE.CircleGeometry(q, 8), { color: 0x070707 }); for (let m = 0; m < 9; m++) { const t = m / 9 * TAU; h.bar([Math.cos(t) * q, Math.sin(t) * q, 0], [Math.cos(t) * q * 1.4, Math.sin(t) * q * 1.4, span(.2, .8)], .14, { r1: .03, color: WAR.torn, seg: 3 }); } }
    return f;
  };
  const L1 = craft(-226, 304, .12, '07', { y: 3 }); craft(-92, 286, -.05, '11', { y: 3 }); craft(56, 330, .1, '04', { burnt: 1, rx: .05, rz: .14, y: 1 }); craft(212, 300, -.2, '16', { y: 5, rz: -.36, rx: -.04 });
  craft(356, 420, .5, '09', { y: 3 });

  // One craft's cabin still has power. Its lamp blinks over the ramp.

  // What every whole craft has: plating strips, hatches, thrusters, rails, masts, and a bay with benches, straps, racks
  // and a dim red lamp.

  K.copies(S => {
    const f = local(0, 0, 0, { S });
    for (const s of [-1, 1]) {
      for (const e of [-19, -8, 4, 13, 21]) f.box(s * 13.06, 4, e, .25, 13.6 - Math.max(0, -e - 16) * 1.6, .5, { color: 0x4b4d4a }); for (const h of [4.6, 12.6]) f.box(s * 13.06, h, 2, .25, .4, 42 - h, { color: 0x4b4d4a });
      f.box(s * 13.1, 5.6, -4, .4, 5.4, 3.4, { color: 0x6d716c, kind: 2 }); f.box(s * 13.3, 8, -5.2, .3, .3, 1, { color: 0xc8962a }); for (let k = 0; k < 5; k++) f.box(s * 13.5, 5 + k * 2.6, 11, .5, .16, 1.4, { color: 0x9a9f98 });
      for (const e of [-13, 17]) { for (const h of [7, 10, 13, 15.6]) f.drum(s * 17, h, e, 4.1, 4.1, .35, { color: 0x4c5052, seg: 14 }); f.box(s * 17, 16.8, e, 2.6, 1.2, 2.6, { color: 0x3a3d3f }); for (let k = 0; k < 3; k++) f.bar([s * 13, 7 + k * 1.6, e - 1 + k], [s * 15, 6.6 + k * 1.4, e - 1 + k], .16, { color: 0x232323 }); }
      f.box(s * 11, 19.6, 24, 2, 2.6, 2.6, { color: 0x3a3d3f }); for (const [a, h, d] of [[s * 12.4, 20.6, 24], [s * 11, 22.6, 24], [s * 11, 20.6, 25.6]]) f.add(new THREE.ConeGeometry(.6, 1.2, 8).translate(a, h, d), { color: DARK });
      for (let e = -4; e < 24; e += 4) f.bar([s * 11.8, 20, e], [s * 11.8, 22.2, e], .08, { color: 0x9a9f98, seg: 3 }); f.bar([s * 11.8, 22.2, -4], [s * 11.8, 22.2, 20], .08, { color: 0x9a9f98, seg: 3 });

      // The bay's side: a bench, straps, helmets on hooks and racks.

      f.box(s * 6.9, 6, -12, 2.2, .3, 20, { color: 0x5d6153 }); f.box(s * 8, 6.3, -12, .3, 3, 20, { color: 0x4f5347 }); for (let k = 0; k < 8; k++) { const e = -21 + k * 2.6; f.box(s * 6.9, 4.4, e + 1.2, 1.8, 1.6, .16, { color: 0x3a3d3f }); f.bar([s * 7.8, 12.6, e], [s * 7.1, 6.4, e + .4], .07, { color: 0xb08a3c, seg: 3 }); f.bar([s * 7.8, 12.6, e + .9], [s * 7.1, 6.4, e + .5], .07, { color: 0xb08a3c, seg: 3 }); if (k % 3 !== 1) f.ball(s * 7.7, 13.4, e + .4, .42, { color: 0xb6b4a8, seg: 7 }); } for (const e of [-18, -10, -3]) { f.box(s * 8.1, 4.4, e, .5, 11, .7, { color: 0x3d403d }); f.box(s * 4.2, 15, e, 8.4, .5, .7, { color: 0x3d403d }); }
    }
    for (const s of [-1, 1]) { f.bar([s * 13.1, 19.1, -24], [s * 13.1, 21.1, 8], .18, RIM); f.bar([s * 13.1, 21.1, 8], [s * 13.1, 17.1, 19], .18, RIM); f.bar([s * 13.1, 17.1, 19], [s * 13.1, 5.1, 27], .18, RIM); f.bar([s * 6.8, 25.4, 5.8], [s * 6.8, 25.4, 22.2], .18, RIM); }
    f.bar([-6.8, 25.4, 5.8], [6.8, 25.4, 5.8], .18, RIM); f.bar([-13, 19.1, -24.1], [13, 19.1, -24.1], .18, RIM);
    f.box(0, 4.5, -.2, 8, 8, .3, { color: 0x4c5357, kind: 2 }); f.box(0, 4.5, -.5, 4.4, 6.6, .3, { color: 0x363b3d }); f.box(0, 13.6, -.8, 2.4, .7, .6, { color: 0xff2a1c, glow: 1.8 }); f.box(0, 4.42, -12, 5, .08, 22, { color: 0x2a2c2c }); for (const s of [-1, 1]) f.box(s * 2.7, 4.44, -12, .2, .08, 23, { color: 0xc8962a });
    f.ball(1.6, 4.9, -14, .46, { color: 0xc8c6ba, gloss: .5, seg: 9 }); f.box(-2, 4.5, -8, 1.4, 1, 2, { color: OLIVE, kind: 2 }); f.box(-3.4, 4.5, -17, .3, .3, 2.6, { color: 0x232323 });
    f.box(0, 25, 14, 13.6, .5, 16.6, { color: 0x3a3d3f }); for (const s of [-1, 1]) { f.box(s * 6.55, 21.6, 11, .2, 2, 5, { color: DARK, gloss: .8 }); f.box(s * 3, 25.5, 18, 2, 1.4, 3, { color: 0x4c5357, kind: 2 }); } for (let k = -2; k <= 2; k++) f.box(k * 2, 22, 5.1, .3, 2.2, .3, { color: 0x4c5357 }); f.bar([-5, 25, 19], [-5.6, 37, 20], .1, { color: STEEL }); f.bar([-4, 25, 20], [-4.2, 33, 21], .08, { color: STEEL }); f.add(new THREE.SphereGeometry(1.6, 10, 4, 0, TAU, 0, 1).rotateX(.8).translate(4, 27.6, 9), { color: 0x9a968c }); f.bar([4, 25, 9], [4, 27, 9], .2, { color: STEEL });
    f.drum(0, 20.4, 0, 2, 2, .5, { color: 0x6d716c, seg: 10 }); f.box(0, 20.6, -6, 5, .4, 4, { color: 0x4c5357, kind: 2 }); for (const s of [-1, 1]) f.drum(s * 5, 7, 27.2, .1, .1, .1, { color: DARK }).sub(s * 5, 10, 26, { rx: -Math.PI / 2 }).drum(0, -3.6, 0, 3, 1.6, 3.6, { color: 0x2a2a2c, open: true, seg: 14 });
  }, fit, { dist: 1000 });
  { const p = L1.pt(0, 8, -30); K.pool(p.x, p.z, 30, .5, [1, .16, .1]); }

  K.box(L1.pt(0, 22, 5).x, L1.pt(0, 22.2, 5).y, L1.pt(0, 22, 5).z, 8, 1.4, .8, { color: 0xbfe0d0, glow: .8, yaw: .12 }); K.beacon(L1.pt(0, 27, 14), 0xffa040, { size: 1.4, mode: 'pulse', rate: .12 }); K.pool(X - 222, Z + 262, 84, .34, [1, .62, .3]);

  // ---------- wrecks ----------

  // Six-wheeled carriers and tracked guns stopped where they were hit, in loose ranks between the lines.

  const wheels = [], tracks = [];
  const carrier = (x, z, ry, { c = OLIVE, tip = 0, gun = 0 } = {}) => {
    const f = on(x, z, { ry, rz: tip }); if (tip) f.M.setPosition(X + x, at(X + x, Z + z) + 4.6 * Math.min(1, Math.abs(tip)), Z + z);
    const n = f.to(near), b = c === BURNT;
    f.box(0, 2, 0, 9, 3.4, 18, { color: c, kind: 2 }); f.add(new THREE.CylinderGeometry(4.2, 6.4, 3, 4).rotateY(Math.PI / 4).scale(1, 1, 1.7).translate(0, 6.6, 1), { color: c, kind: 2 }); f.add(new THREE.BoxGeometry(8.6, .8, 6).rotateX(-.7).translate(0, 4, -9.6), { color: 0x4a4c45, kind: 2 });
    (gun ? tracks : wheels).push(f.M.clone());
    if (gun) {
      const blown = gun > 1, t = blown ? f.sub(-7.5, 1.2, 5, { ry: .8, rz: 1.1 }) : f.sub(0, 8, 1, { ry: span(-.5, .5) }), m = t.to(near); if (blown) { f.drum(0, 7.9, 1, 3, 3, .5, { color: 0x080808, seg: 12 }); for (let k = 0; k < 11; k++) { const a = k / 11 * TAU; n.bar([Math.cos(a) * 3, 8, 1 + Math.sin(a) * 3], [Math.cos(a) * 4, span(8.6, 10.6), 1 + Math.sin(a) * 4], .22, { r1: .05, color: WAR.torn, seg: 3 }); } }
      t.drum(0, 0, 0, 3.8, 2.9, 2.6, { color: b ? BURNT : 0x4f5347, seg: 8 }); t.bar([0, 1.3, -2], [0, blown ? 1.6 : 3.4, -17], .6, { color: BURNT, seg: 8, open: false }); m.bar([0, blown ? 1.55 : 3.1, -14.6], [0, blown ? 1.6 : 3.45, -17.4], .95, { color: BURNT, seg: 8, open: false }); m.box(0, .5, -3.4, 2.6, 1.8, 1.6, { color: 0x3a3d38 }); m.drum(1.1, 2.6, .6, .9, .9, .5, { color: 0x3a3d38 }); m.box(0, .3, 3.3, 4.4, 1.8, 1.6, { color: OLIVE, kind: 2 }); m.bar([-1.6, 2.6, 1], [-1.8, 7, 1.4], .06, { color: STEEL });
      for (const s of [-1, 1]) f.box(s * 5.6, .2, 0, 2.8, 4, 19, { color: 0x222221, kind: 2 });
      if (blown) { let a = f.pt(7, .3, -9); for (let k = 0; k < 9; k++) { const e = f.pt(7 + 2.2 * Math.sin(k * .7), 0, -11 - k * 2.1); e.y = at(e.x, e.z) + .25; near.beam(a, e, 2.4, .35, { color: 0x1d1d1d, kind: 2 }); a = e; } }
    } else for (const s of [-1, 1]) for (const e of [-6.4, 0, 6.4]) { if (b && s > 0 && e === 0) { const q = f.pt(9, 0, 3); near.add(new THREE.CylinderGeometry(2.5, 2.5, 2.1, 14), { color: 0x1c1c1c, at: [q.x, at(q.x, q.z) + .9, q.z] }); continue; } f.wheel(s * 5, 2, e, 2.5, 2.1, { color: 0x222221 }); }
    if (b) { W.scorch(X + x, Z + z, 21, .75); for (let k = 0; k < 4; k++) { const s = pick([-1, 1]), h = n.sub(s * 4.55, span(2.6, 4.8), span(-7, 7), { ry: -s * Math.PI / 2 }); h.add(new THREE.CircleGeometry(.6, 7), { color: 0x050505 }); for (let m = 0; m < 6; m++) { const q = m / 6 * TAU; h.bar([Math.cos(q) * .6, Math.sin(q) * .6, 0], [Math.cos(q), Math.sin(q), .4], .08, { color: WAR.torn, seg: 3 }); } } W.rubble(X + x, Z + z, 15, 7, { s0: .4, s1: 1.5, colors: [BURNT, WAR.rust] }); }
  };
  for (const [x, z, ry, o] of [[-268, 116, .2, { gun: 1 }], [-214, 74, -.1, { c: BURNT, gun: 2 }], [-160, 122, .1, {}], [-134, 28, .3, { c: BURNT }], [-46, 104, -.1, { gun: 1 }], [-30, 44, .5, { c: BURNT, tip: 1.5 }], [22, 124, 0, {}], [48, 62, -.25, { gun: 2, c: BURNT }], [104, 98, .15, { gun: 1 }], [118, 30, .9, { c: BURNT }], [232, 110, -.2, {}], [246, 44, .1, { gun: 1, c: BURNT }], [300, 86, -.5, { tip: 1.6 }], [-330, 60, .5, { c: BURNT }], [-6, 16, 2, { c: BURNT, gun: 2 }], [180, -70, 1.2, { c: 0x6c5a48, gun: 1 }], [-60, -150, 2.4, { c: 0x6c5a48 }], [90, 232, 0, {}], [-160, 236, .06, {}]]) carrier(x, z, ry, o);

  await K.rest();

  // Fittings that all carriers share, on wheels and on tracks: hatches, stowage, lamps, tow hooks, hubs, road wheels.

  const both = f => { for (const s of [-1, 1]) { f.bar([s * 4.55, 5.5, -9], [s * 4.55, 5.5, 9], .13, RIM); f.bar([s * 3, 8.15, -4], [s * 3, 8.15, 6], .13, RIM); f.bar([-4.5, 5.5, s * 9], [4.5, 5.5, s * 9], .13, RIM); f.box(s * 4.6, 3, 2, .3, 1.8, 3, { color: 0x4a4c42 }); f.box(s * 4.9, 4.3, -4.4, 1, 1.2, 3.4, { color: 0x6b6a52, kind: 2 }); f.box(s * 3.2, 3.8, -9.6, 1, .8, .5, { color: 0x23262a, gloss: .8 }); f.box(s * 3.4, 2.4, 9.1, .8, .8, .3, { color: 0x5a1c16 }); f.box(s * 2, 2.2, -9.6, .5, .7, 1, { color: STEEL }); f.bar([s * 3.8, 5.6, 6], [s * 3.8, 5.6, 8.8], .5, { color: 0x6b4a38, seg: 8, open: false }); f.box(s * 4.4, 5.35, 0, .5, .3, 17, { color: 0x4a4c42 }); } f.box(0, 8.1, 4.4, 2.4, .3, 2, { color: 0x4a4c42 }); f.box(0, 5.4, 7.4, 5, 1.1, 2.4, { color: 0x6f6448 }); for (let k = 0; k < 5; k++) f.box(-2 + k, 3, 9.05, .4, 1.6, .2, { color: DARK }); f.bar([3, 7, 5], [3.6, 14, 6], .06, { color: STEEL }); };
  K.copies(S => { const f = local(0, 0, 0, { S }); both(f); for (const s of [-1, 1]) for (const e of [-6.4, 0, 6.4]) { f.wheel(s * 6.1, 2, e, 1.2, .3, { color: 0x6d7060 }); f.box(s * 5, 4.6, e, 2.3, .3, 5.2, { color: 0x4a4c42 }); f.box(s * 4, 1.6, e, 2, .7, .7, { color: STEEL }); } f.box(0, 7.4, -1.9, 4.6, 1, .3, { color: 0x14171a, gloss: .8 }); f.drum(-1.4, 8, .6, .9, .9, .3, { color: 0x4a4c42 }); }, wheels, { dist: 640 });
  K.copies(S => { const f = local(0, 0, 0, { S }); both(f); for (const s of [-1, 1]) { for (let k = 0; k < 5; k++) f.wheel(s * 7.05, 1.5, -7 + k * 3.5, 1.3, .3, { color: 0x4f5347 }); f.box(s * 5.8, 4.2, 0, 3.4, .25, 19.6, { color: 0x4a4c42 }); for (let k = 0; k < 16; k++) f.box(s * 5.6, 4.15, -9 + k * 1.2, 3, .18, .5, { color: 0x141414 }); } }, tracks, { dist: 640 });

  // Two combat hoppers. One dug a furrow and broke its back, and one stands on its nose.

  const c12 = { color: 0x666b62, kind: 2, seg: 14, open: false };
  const nose = (f, z) => { const n = f.to(near); f.ball(0, .4, z, 5.7, { color: 0x15181b, gloss: .9, seg: 16 }, 1, .92, 1.15); for (const a of [-.9, -.45, 0, .45, .9]) for (let k = 0; k < 5; k++) { const p = t => [Math.sin(a) * 5.85 * Math.cos(t), .4 + 5.4 * Math.sin(t), z - 6.7 * Math.cos(a) * Math.cos(t)]; n.bar(p(-.3 + k * .34), p(.04 + k * .34), .2, { color: 0x4d5149, seg: 4 }); } n.bar([-1, -4, z - 4], [-1, -4.6, z - 11], .3, { color: BURNT }); n.bar([1, -4, z - 4], [1, -4.6, z - 11], .3, { color: BURNT }); };
  const pods = (f, y, z, bent = 0) => { for (const s of [-1, 1]) { f.box(s * 11, y - .3, z, 16, 1, 5, { color: 0x5a5f57, kind: 2 }); const p = f.sub(s * 19, y, z, { rx: bent * s, rz: 0 }), n = p.to(near); p.drum(0, -4.5, 0, 3.2, 2.6, 9, { color: 0x666b62, kind: 2, seg: 14 }); p.drum(0, -7, 0, 3.4, 1.8, 2.8, { color: DARK, open: true, seg: 14 }); for (const h of [-3, 0, 3]) n.drum(0, h, 0, 3.4, 3.2, .4, { color: 0x4d5149, seg: 14 }); n.drum(0, 4.4, 0, 2.3, 2.3, .5, { color: 0x15181b, seg: 12 }); for (let k = 0; k < 3; k++) n.bar([-s * 2, -2 + k * 1.4, 0], [-s * 6, .6 + k * .2, 0], .16, { color: 0x232323 }); } };
  const torn = (f, z, r, dir) => { const n = f.to(near); for (let k = 0; k < 4; k++) n.add(new THREE.TorusGeometry(r * (1 - k * .02), .3, 4, 14, k ? 4.6 : TAU).rotateZ(rnd() * 6).translate(0, 0, z + dir * k * 1.5), { color: 0x4d5149 }); for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; n.bar([Math.cos(a) * r, Math.sin(a) * r, z], [Math.cos(a) * r * span(.8, 1.2), Math.sin(a) * r * span(.8, 1.2), z + dir * span(1, 5)], .16, { r1: .04, color: k % 3 ? WAR.torn : 0xb0703a, seg: 3 }); } n.add(new THREE.CircleGeometry(r * .94, 14).rotateY(dir > 0 ? 0 : Math.PI).translate(0, 0, z + dir * .1), { color: 0x0a0a0a }); };
  { const f = on(-330, 10, { ry: 1.1, rx: .06 }).sub(0, 6, 0), g = on(-352, 30, { ry: 1.6, rz: .3 }).sub(0, 5, 0), n = f.to(near);
    f.bar([0, 0, -14], [0, 0, 12], 6, c12); nose(f, -14.5); pods(f, 1, 3, .25); torn(f, 12, 5.8, 1); torn(g, -9, 5.3, -1); g.bar([0, 0, -9], [0, 0, 12], 5.4, { ...c12, color: BURNT }); g.bar([0, 0, 12], [0, 1, 19], 3, { r1: 4.4, color: DARK, seg: 14, open: true }); g.add(new THREE.BoxGeometry(.8, 9, 6).rotateX(-.4).translate(0, 8, 9), { color: BURNT, kind: 2 });
    for (const s of [-1, 1]) { n.box(s * 5.9, -1.4, -3, .4, 5, 4.4, { color: s > 0 ? 0x0c0d0e : 0x565b52 }); f.bar([s * 5, -5.6, -9], [s * 5, -5.6, 9], .4, { color: STEEL }); for (const e of [-6, 5]) n.bar([s * 5, -5.6, e], [s * 3.6, -3.4, e], .3, { color: STEEL }); } n.box(0, 5.7, 0, 2.6, .6, 16, { color: 0x4d5149 }); n.bar([0, 6, 4], [0, 9, 4], .2, { color: STEEL }); n.box(-.2, 9, -4, 18, .2, .9, { color: 0x3a3d38 });
    for (let k = 0; k < 9; k++) W.scorch(X - 362 - k * 11, Z + 38 + k * 5, 17 - k, .6); W.rubble(X - 380, Z + 44, 44, 44, { s0: .5, s1: 2.6, a: 2.7, w: .8, colors: [0x666b62, BURNT, WAR.torn, 0xb0703a] }); }
  { const f = on(330, -14, { ry: -.5, rx: -1 }), n = f.to(near); f.M.setPosition(X + 330, at(X + 330, Z - 14) + 9, Z - 14); f.bar([0, 0, -10], [0, 0, 24], 6, c12); f.bar([0, 0, 24], [0, 0, 32], 3.4, { r1: 4.6, color: DARK, seg: 14, open: true }); nose(f, -10); pods(f, 0, 8, .5); for (const s of [-1, 1]) { f.bar([s * 5, -5.6, -5], [s * 5, -5.6, 14], .4, { color: STEEL }); n.box(s * 5.9, -1.4, 2, .4, 5, 4.4, { color: 0x0c0d0e }); f.box(s * 5, 0, 26, 8, .7, 4, { color: 0x5a5f57, kind: 2 }); } for (const e of [-3, 4, 11, 18]) n.bar([0, 0, e], [0, 0, e + .5], 6.15, { color: 0x4d5149, seg: 14, open: false }); W.scorch(X + 330, Z - 14, 38, .75); W.rubble(X + 330, Z - 14, 26, 26, { s0: .5, s1: 2.2, colors: [0x666b62, BURNT] }); }

  // Steel hedgehogs in a staggered belt before the first line, with wire strung between some of them.

  let last = null;
  for (let i = 0; i < 54; i++) { const t = i / 53, x = lerp(-330, 300, t) + span(-3, 3), z = 18 + 46 * Math.sin(Math.PI * t) - 34 + (i % 2) * 15 + span(-3, 3); if (rnd() < .16) { last = null; continue; } const c = P(X + x, 2.4, Z + z), q = rnd() * 3; for (let k = 0; k < 3; k++) { const a = q + k * TAU / 3, d = new V(Math.cos(a) * 3.4, 3.2, Math.sin(a) * 3.4); K.beam(c.clone().sub(d), c.clone().add(d), .75, .75, { color: WAR.rust }); } if (last && i % 5) K.sag(last, c, .12, .06, 3, { px: .5, gone: 900, color: 0x3a3937 }); last = c; }

  // ---------- the bottles ----------

  // Air bottles stand upright in ranks before the landing craft, one for each of the dead.

  { const m = []; for (let i = 0; i < 26; i++) for (let j = 0; j < 9; j++) { const x = X - 58 + i * 4.4, z = Z + 214 + j * 5; m.push(new THREE.Matrix4().makeRotationY(rnd() * 6).setPosition(x, at(x, z) - .1, z)); }
    K.copies(s => { s.add(new THREE.CylinderGeometry(.55, .55, 2.6, 7).translate(0, 1.3, 0), { color: 0xd8d4c6, gloss: .4 }); s.add(new THREE.CylinderGeometry(.2, .5, .5, 7).translate(0, 2.85, 0), { color: 0xc9882e }); }, m, { dist: 1000 });
    K.pool(X - 2, Z + 234, 72, .15, [.8, .92, 1]); const f = on(-2, 262); f.bar([0, 0, 0], [0, 12, 0], .3, { color: STEEL, px: 1 }); f.box(0, 12, -1, 3, .8, 2, { color: HUE.napd, glow: 1.6 }); }

  // Someone kneels at the bottles and sets one straight. A small rover waits, its lamp on.

  { const w = W.person(X + 14, Z + 212, 0, { pose: 'kneel', n: 0 }); K.beacon(w.pt(0, 1, .7), 0xbfd8ff, { size: .5, mode: 'steady' }); K.pool(X + 14, Z + 214, 12, .5, [.9, .95, 1]); W.crawler(on(74, 226, { ry: 2.2, S: near }), { c: 0x7b8a9a }); K.pool(X + 66, Z + 216, 26, .3, [1, .95, .86]); W.walk([[X + 68, Z + 218], [X + 58, Z + 204], [X + 10, Z + 206], [X - 40, Z + 205], [X - 62, Z + 222]], { speed: .6, rest: 14, phase: 20 }); }

  // One man's bootprints: down craft eleven's ramp, past the burnt-out carrier, over the trench, a scuffed turn, no
  // more. Every print is twice its real size, so the trail shows from the air.

  { const line = new THREE.CatmullRomCurve3([[-89, 240], [-84, 214], [-92, 186], [-104, 150], [-116, 104], [-120, 60], [-118, 26], [-104, 4], [-96, -30], [-86, -66], [-72, -92], [-66, -100]].map(([a, c]) => new V(X + a, 0, Z + c))), L = line.getLength(), n = Math.round(L / 1.55), p = new V(), q = new V(), pts = [];
    for (let i = 0; i < n; i++) { line.getPointAt(i / n, p); line.getTangentAt(i / n, q); const s = i % 2 ? 1 : -1; W.print(p.x - q.z * s * .5, p.z + q.x * s * .5, Math.atan2(q.z, q.x) + s * .1, 1.15, .8); if (i % 4 === 0) pts.push([p.x, p.z]); }
    W.strip(pts, 3, .22); line.getPointAt(1, p); for (let k = 0; k < 9; k++) W.print(p.x + Math.cos(k * .7) * 1.3, p.z + Math.sin(k * .7) * 1.3, k * .7 + 1.7, 1.15, .8); W.scorch(p.x, p.z, 4.6, .5); }

  await K.rest();

  // Every minute and a half an old flare goes up over the trenches. It burns red, hangs, and drifts down in front of the
  // domes, and the banks throw its light back.

  { const F = [X - 40, Z - 20], y = at(...F), l = W.lamp(new V(F[0], y, F[1]), 0xff6a48, 5, 0), glow = W.wash(...F, 420, [.2, .084, .048], { rings: 28, n: 72, fall: u => { const q = (u * 420) ** 2 + 1e4; return 9e5 / Math.sqrt(q) / (q + 4e3) * (1 - u * u); } }), pos = l.p, u4 = W.FLARE.uFlare.value; on(-40, -20, { rx: .3, S: near }).drum(0, -.4, 0, .5, .4, 3, { color: 0x5d6153, seg: 8 });
    W.ticks.push(t => { const u = t % 90 - 60, on = u > 0 && u < 27, k = !on ? 0 : u < 3 ? .3 : Math.min(1, (u - 3) * 2.5) * Math.min(1, (27 - u) / 4) * (.86 + .14 * Math.sin(t * 23) * Math.sin(t * 9)); if (on) { const h = u < 3 ? 150 * (1 - (1 - u / 3) ** 2) : 150 - (u - 3) * 4.6; pos.set(F[0] + Math.max(0, u - 3) * 1.6, y + h, F[1] - Math.max(0, u - 3) * .8); } l.k = k * 2.2; l.size = u < 3 ? 2 : 7; glow(u > 3 ? k * 1.1 : 0); u4.set(pos.x, pos.y, pos.z, u > 3 ? k * 1.1 : 0); }); }

  // A survey drone from Heinlein works its way along the lines, night after night. Its lamp slides over the wrecks.

  const cone = haze(K), spot = haze(K);
  cone.grid(28, 6, (u, v) => new V(Math.cos(u * TAU) * lerp(.03, 1, v), -v, Math.sin(u * TAU) * lerp(.03, 1, v)), 0xcfe6ff, (u, v) => .22 * (1 - v) ** 2, { soft: 1 });
  spot.grid(32, 6, (u, v) => new V(Math.cos(u * TAU) * v, 0, Math.sin(u * TAU) * v), 0xcfe6ff, (u, v) => .5 * (1 - v * v) ** 1.5);
  const drone = K.part(S => { S.box(0, 0, 0, 3, 1.3, 4.4, { color: 0x8a8f94, kind: 2 }); for (const a of [-1, 1]) for (const b of [-1, 1]) S.drum(a * 3, .4, b * 2.8, 1.4, 1.4, .5, { seg: 10, color: DARK }); S.box(0, -.6, 1, 1.6, .6, 1.6, { color: 0xe4efff, glow: 5 }); S.box(0, 1.4, -1.6, .8, .5, .8, { color: 0x3affa0, glow: 4 }); });
  const shaft = cone.mesh(K.group), round = spot.mesh(K.group), D0 = new V(0, -1, 0), U0 = new V(0, 1, 0), dv = new V();
  round.material.polygonOffset = true; round.material.polygonOffsetFactor = -4; round.material.polygonOffsetUnits = -60;
  W.ticks.push(t => {
    const u = t * .021, x = X + 230 * Math.sin(u), z = Z - 30 + 105 * Math.sin(u * 2.7 + .6), y = at(x, z) + 46, sx = x + 20 * Math.sin(t * .4), sz = z + 14 * Math.sin(t * .27 + 1), sy = at(sx, sz), R = 21;
    drone.position.set(x, y, z); drone.rotation.y = Math.atan2(Math.cos(u) * 230, 283 * Math.cos(u * 2.7 + .6));
    dv.set(sx - x, sy - y, sz - z); const L = dv.length(); shaft.position.set(x, y - .6, z); shaft.quaternion.setFromUnitVectors(D0, dv.divideScalar(L)); shaft.scale.set(R, L, R);
    dv.set(at(sx - 10, sz) - at(sx + 10, sz), 20, at(sx, sz - 10) - at(sx, sz + 10)).normalize(); round.position.set(sx, sy + 1, sz); round.quaternion.setFromUnitVectors(U0, dv); round.scale.set(R, 1, R);
  });

  // Memorial lamps stand along the first line, one for each platoon. A slow swell runs down the row.

  { const l = LINES[0].line; for (let i = 0; i < l.length - 1; i++) for (const k of [.2, .7]) { const x = lerp(l[i][0], l[i + 1][0], k), z = lerp(l[i][1], l[i + 1][1], k) + 9, y = at(x, z); K.bar(new V(x, y, z), new V(x, y + 2.6, z), .14, { color: STEEL, px: .8, gone: 1500 }); K.beacon(new V(x, y + 3, z), 0xffb765, { size: 1.1, mode: 'pulse', rate: .14, phase: (i + k) / 14, gone: 3500 }); if (k < .5) K.pool(x, z, 30, .42, [1, .62, .3]); } }

  // A patrol of two from Armstrong Base walks the first line and looks into the big dome.

  W.walk([[X - 60, Z + 6], [X - 50, Z - 40], [X - 44, Z - 128], [X - 34, Z - 150], [X - 10, Z - 166]], { speed: 1, phase: 0 }); W.walk([[X - 54, Z + 10], [X - 45, Z - 36], [X - 39, Z - 124], [X - 28, Z - 148], [X - 4, Z - 164]], { speed: 1, phase: 3 });

  // ---------- ground ----------

  // Shell craters, thickest between the lines and round the domes.

  const CR = [[-84, -120, 15], [10, -168, 13], [-250, -140, 17], [92, -152, 12], [196, -120, 18], [-130, -270, 20], [40, -290, 16], [-300, 24, 14], [-240, 28, 19], [-186, 48, 11], [-172, 90, 13], [-66, 78, 16], [-14, 78, 9], [30, 28, 13], [78, 92, 9], [84, 40, 17], [160, 78, 15], [146, 122, 9], [206, 84, 11], [270, 12, 20], [290, 134, 13], [-116, 92, 8], [-300, 156, 12], [-22, 158, 14], [66, 170, 10], [212, 200, 15], [-280, 236, 13], [134, 262, 12], [-20, 350, 18], [140, 400, 22], [-330, 330, 19], [-160, 400, 12], [410, 60, 22], [-440, -30, 24], [440, -170, 17], [-420, 170, 16], [330, 260, 18], [10, -400, 24], [-230, -350, 18], [270, -330, 21], [560, 180, 26], [-580, 100, 28], [-520, -230, 20]];
  CR.forEach(([x, z, r], i) => { if (i % 2) W.scorch(X + x, Z + z, r * 2.7); W.crater(X + x, Z + z, r); });
  await K.rest();
  W.rubble(X, Z + 40, 340, 130, { s0: .5, s1: 2.6, colors: [0x4d4a46, OLIVE, 0x625e57, BURNT] });

  // Wheel tracks from the ramps to where the wrecks stand.

  for (const [a, b] of [[[-226, 256], [-214, 84]], [[-94, 238], [-46, 114]], [[-90, 238], [-134, 40]], [[54, 280], [48, 74]], [[208, 254], [232, 120]], [[212, 254], [104, 108]]]) for (const s of [-1, 1]) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ox = -(b[1] - a[1]) / L * 4.8 * s, oz = (b[0] - a[0]) / L * 4.8 * s; W.strip(Array.from({ length: 40 }, (_, i) => { const t = i / 39, w = 7 * Math.sin(t * 5 + a[0]) * t * (1 - t) * 4; return [X + lerp(a[0], b[0], t) + ox + w, Z + lerp(a[1], b[1], t) + oz]; }), 2.6, .5); }
  W.frost(X + 186, Z - 164, .9, 34, 34, 9);
  K.pool(X - 20, Z - 150, 150, .12, [.5, .7, 1]);
  sign.done(); W.ground();
  const tick = W.live();
  return { update(t, dt, cam, d) { tick(t, d); } };
}
