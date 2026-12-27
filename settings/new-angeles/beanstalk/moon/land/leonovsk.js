// Leonovsk Station Ruins: the Russian-bloc mining station where the Voronin brothers' father ran the consortium,
// wrecked in the War. The Voronins (Grigori, and his sons Lev and Matvei) are INVENTED. Headframes, spoil
// heaps, gutted domes and an ore train that never got out. All shapes, the Cyrillic signs' wording and the red star that
// still tries are INVENTED.

import { SITES } from '../layout.js';
import { war, WAR } from './xiangong.js';
import { ico } from '../solid.js';

export const site = { ...SITES.leonovsk, accent: 0xd06a50 };

export default async function build(K) {
  const { THREE, V, HUE, P, at, rnd, lerp, TAU } = K, [X, Z] = K.center, W = war(K, { mid: 1300, close: 640 }), { span, pick, wrap, local, noise, near, fine, frame } = W;
  const sign = W.signs(), IRON = 0x6a5b50, RED = 0x8c3429, CON = 0x8d8a82, DARK = 0x131416, ORE = 0x3a3634, FILL = .11, WARM = [1, .68, .36], COLD = [.62, .85, 1.1], RIM = { color: 0xa9c8ff, kind: 6, glow: .85, px: 1 };

  K.place({
    name: 'Leonovsk Station Ruins', kicker: 'Ruins of the War', district: site.district, at: P(X + 96, 50, Z + 56),
    view: { get dist() { return innerWidth < innerHeight ? 1050 : 520; }, az: 36, pol: 73 },
    text: [
      "Leonovsk Station was a mining town of the old Russian bloc. The War wrecked it, and nobody has worked the shafts since. One headframe still stands, a second leans on its supports, and the third lies in the dust. The red star on the standing frame used to light when a shift made its quota, and it still comes on for a second now and then. Red Cyrillic neon runs along the roof of the washing plant, with one letter gone and most of the others flickering.",
      'Grigori Voronin was superintendent here and ran the mining consortium. His sons Lev and Matvei grew up in the housing blocks and moved to the Docklands after the War. The last ore train is still on its broken trestle, with two cars hanging over the gap. The brothers refuse every offer to salvage it, so the crew cutting up the cars works without permission.',
    ],
  });

  // Lamps that light the walls round them. bake() gives every wall that faces a lamp a share of its color, so ribs and
  // frames in front of a lit wall read as silhouettes.

  const lamps = [], light = (p, r, rgb, k = 1) => lamps.push({ p, r, rgb, k }), bake = async S => {
    const v = new V(), n = new V();
    for (const g of S.parts) {
      await K.rest();
      const q = g.attributes.position, m = g.attributes.normal, l = g.attributes.aLook, c = g.attributes.color, kind = l.getW(0), facing = kind === 5 ? v => v : Math.abs;
      if (kind === 3 || kind === 6 || kind === 10) continue;
      for (let i = 0; i < q.count; i++) {
        let sum = 0, r = 0, e = 0, b = 0;
        for (const { p, r: R, rgb, k } of lamps) {
          v.fromBufferAttribute(q, i).sub(p).negate(); const d = v.length(); if (d > R * 2) continue;
          const w = k * Math.exp(-2.2 * (d / R) ** 2) * Math.max(.06, facing(n.fromBufferAttribute(m, i).dot(v)) / Math.max(d, .1));
          sum += w; r += w * rgb[0]; e += w * rgb[1]; b += w * rgb[2];
        }
        const y = Math.max(l.getY(i), FILL);
        if (sum < .02) { l.setY(i, y); continue; }
        const s = Math.min(1, sum); c.setXYZ(i, c.getX(i) * lerp(1, r / sum, s), c.getY(i) * lerp(1, e / sum, s), c.getZ(i) * lerp(1, b / sum, s)); l.setY(i, y + Math.min(sum, 2));
      }
    }
  };

  // ---------- headframes ----------

  // A lattice tower over the shaft, two raking legs toward the winding house, and two sheave wheels on top.
  // f is its frame: +z points at the winding house.

  const headframe = (f, h, { star = 0, wheels = 2 } = {}) => {
    const leg = { color: IRON, kind: 2 }, thin = { color: IRON, px: 1.1 }, w = 9;
    for (const a of [-1, 1]) for (const b of [-1, 1]) f.bar([a * w, 0, b * w], [a * w * .62, h, b * w * .62], 1.15, { ...leg, seg: 4 });
    const n = Math.round(h / 13), q = k => w * lerp(1, .62, k / n);
    for (let k = 0; k < n; k++) for (const [a, b, c, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) {
      f.bar([a * q(k), h * k / n, b * q(k)], [c * q(k + 1), h * (k + 1) / n, d * q(k + 1)], .42, thin);
      f.bar([a * q(k + 1), h * (k + 1) / n, b * q(k + 1)], [c * q(k + 1), h * (k + 1) / n, d * q(k + 1)], .5, thin);
    }
    for (const a of [-1, 1]) { f.bar([a * 13, 0, h * .56], [a * 5, h - 3, 5], 1.7, { ...leg, seg: 4 }); for (const k of [.3, .6]) f.bar([a * lerp(13, 5, k), h * k, lerp(h * .56, 5, k)], [a * w * lerp(1, .62, k), h * k, w * lerp(1, .62, k)], .6, thin); }
    for (const k of [.2, .4, .6, .8]) f.bar([-lerp(13, 5, k), (h - 3) * k, lerp(h * .56, 5, k)], [lerp(13, 5, k), (h - 3) * k, lerp(h * .56, 5, k)], .6, thin);
    f.box(0, h, 0, 22, 1.6, 24, { color: 0x4d4640, kind: 2 }); f.box(0, h * .52, 0, 17, 9, 17, { color: 0x7a7268, kind: 2 });

    // Stairs in flights up one side, landings, rails on the deck, the cage guides and a cage stuck between floors.

    const g = f.to(near), v = f.to(fine), F = Math.round(h / 9);
    for (let k = 0; k < F; k++) { const y0 = k * h / F, y1 = (k + 1) * h / F, z = 9.6 * lerp(1, .62, y0 / h) + 1.4, s = k % 2 ? 1 : -1; for (const e of [-.9, .9]) g.bar([s * 5, y0, -z + e], [-s * 5, y1, -z + e], .13, { color: 0x77706a, seg: 3 }); for (let m = 1; m < 9; m++) v.box(s * lerp(5, -5, m / 9), lerp(y0, y1, m / 9), -z, .9, .1, 1.8, { color: 0x8a857b }); g.box(-s * 6, y1, -z, 2.6, .2, 2.6, { color: 0x77706a }); }
    for (const s of [-1, 1]) for (const y of [1.2, 2.3]) { g.bar([s * 10.8, h + 1.6 + y, -11.8], [s * 10.8, h + 1.6 + y, 11.8], .1, { color: RED, seg: 3 }); g.bar([-10.8, h + 1.6 + y, s * 11.8], [10.8, h + 1.6 + y, s * 11.8], .1, { color: RED, seg: 3 }); } for (let k = -2; k <= 2; k++) for (const s of [-1, 1]) { g.box(s * 10.8, h + 1.6, k * 5.8, .2, 2.4, .2, { color: RED }); g.box(k * 5.3, h + 1.6, s * 11.8, .2, 2.4, .2, { color: RED }); }
    for (const a of [-2.4, 2.4]) g.bar([a, 0, 0], [a, h, 0], .2, { color: 0x3a3634, seg: 4 }); g.box(0, h * .3, 0, 4.4, 7, 4, { color: RED, kind: 2 }); for (let k = -1; k <= 1; k++) g.box(k * 1.4, h * .3 + 1, 2.05, 1, 5, .1, { color: DARK });
    for (let k = -1; k <= 1; k++) for (const s of [-1, 1]) { g.box(k * 5, h * .52 + 3, s * 8.6, 3, 3, .3, { color: DARK, gloss: .7 }); g.box(k * 5, h * .52 + 2.6, s * 8.8, 3.6, .3, .8, { color: 0x9a9184 }); } g.box(0, h * .52 + 9, 0, 18.4, .5, 18.4, { color: 0x4d4640 });
    for (let k = 0; k < wheels; k++) g.add(new THREE.TorusGeometry(8.3, .35, 4, 26).rotateY(Math.PI / 2).translate(k ? 5.9 : -5.9, h + 10.5, 0), { color: 0x5a2019 });
    for (let k = 0; k < wheels; k++) {
      const x = k ? 5 : -5, y = h + 10.5; f.add(new THREE.TorusGeometry(8, .8, 5, 22).rotateY(Math.PI / 2).translate(x, y, 0), { color: RED, gloss: .3 });
      for (let j = 0; j < 4; j++) { const a = j / 4 * Math.PI + .3; f.bar([x, y + Math.sin(a) * 8, Math.cos(a) * 8], [x, y - Math.sin(a) * 8, -Math.cos(a) * 8], .35, { color: RED }); }
      for (const b of [-1, 1]) f.bar([x, h + 1, b * 8], [x, y, 0], .8, { color: 0x4d4640, seg: 4 });
    }
    f.bar([-8, h + 10.5, 0], [8, h + 10.5, 0], .9, { color: HUE.iron });

    // Earthlight catches the outer edges: the legs, the deck and the wheels.

    for (const a of [-1, 1]) { for (const b of [-1, 1]) f.bar([a * (w + 1), 0, b * (w + 1)], [a * (w * .62 + 1), h, b * (w * .62 + 1)], .2, RIM); f.bar([a * 14.4, 0, h * .56], [a * 6.4, h - 3, 5], .24, RIM); f.bar([a * 11.1, h + 1.7, -12.1], [a * 11.1, h + 1.7, 12.1], .22, RIM); f.bar([-11.1, h + 1.7, a * 12.1], [11.1, h + 1.7, a * 12.1], .22, RIM); }
    for (let k = 0; k < wheels; k++) f.add(new THREE.TorusGeometry(8.8, .2, 4, 26).rotateY(Math.PI / 2).translate(k ? 5 : -5, h + 10.5, 0), { color: RIM.color, kind: 6, glow: .7 });
    if (star) for (const s of [-1, 1]) f.bar([s * 9, h + 1, -6], [0, h + 27, 0], .7, { color: 0x4d4640, seg: 4 });
  };

  // Shaft one stands. Shaft two leans on its raking legs. Shaft three lies where it fell, its wheels in the dust.

  const A = [X - 50, Z - 70], A0 = local(A[0], at(...A) - 1, A[1], { ry: 1.9 });
  headframe(A0, 140, { star: 1 });
  const B = [X - 215, Z + 70], B0 = local(B[0], at(...B) - 2, B[1], { ry: -.5, rx: .16, rz: .1 });
  headframe(B0, 88);
  const C = [X + 128, Z - 176], C0 = local(C[0], at(...C) + 9, C[1], { ry: .9, rx: -1.47, rz: .05 });
  headframe(C0, 84, { wheels: 1 });
  W.scorch(C[0], C[1], 40);

  // Scavengers left a lamp at the foot of each frame.

  for (const [f, p, k] of [[A0, [3, 6, -4], 1.5], [A0, [0, 60, 0], .7], [B0, [2, 6, 3], 1.4], [C0, [16, 30, 8], 1.2]]) { const q = f.pt(...p); light(q, 44, WARM, k); if (p[1] < 40) { W.lamp(q, 0xffb870, 1.5, 1); K.pool(q.x, q.z, 48, .5, WARM); } }

  // The star: a red sheet edged with tube lamps, a third of them dead. After a long dark it stutters, holds for about a
  // second, and fades. Its lamp and the red on the ground follow.

  { const S = frame(A0.M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 172, 0))), pt = i => { const a = i / 10 * TAU, q = i % 2 ? 3.9 : 9.8; return [Math.sin(a) * q, Math.cos(a) * q]; }, l = [], tube = [];
    for (let i = 0; i < 10; i++) { const p = pt(i), e = pt(i + 1); for (const s of [-1, 1]) { const c = [0, 0, s * 1.6], a = [...p, 0], b = [...e, 0]; l.push(...c, ...(s > 0 ? b : a), ...(s > 0 ? a : b)); } const dead = [2, 5, 9].includes(i), n = [e[1] - p[1], p[0] - e[0]], L = Math.hypot(...n); S.to(near).bar([...p, .9], [...e, .9], .34, { color: dead ? 0x3a1512 : 0x8a3a30, seg: 5 }); if (!dead) for (const z of [-1.1, 1.1]) tube.push(new THREE.CylinderGeometry(.42, .42, L, 5).rotateZ(Math.atan2(-(e[0] - p[0]), e[1] - p[1])).translate((p[0] + e[0]) / 2, (p[1] + e[1]) / 2, z)); }
    S.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(l, 3)), { color: 0x7a1c16, glow: .05 });
    const pos = [...l]; for (const g of tube) pos.push(...g.toNonIndexed().attributes.position.array); const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), n = l.length / 3, col = new Float32Array(pos.length).fill(1); for (let i = 0; i < n * 3; i++) col[i] = .3; g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.applyMatrix4(S.M);
    const hot = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })), red = new THREE.Color(0xff2a1c), lamp = W.lamp(S.pt(0, 0, 0), 0xff2a1c, 9, 0), pool = W.wash(A[0] + 14, A[1] + 34, 150, 0x8a1a10);
    hot.userData.noShadow = true; K.group.add(hot);
    const CYCLE = 34, blink = u => Math.sin(u * 47) + Math.sin(u * 31 + 1) > .5 ? 1 : .05, level = t => { const u = t % CYCLE; if (u < CYCLE - 7) return 0; const v = u - CYCLE + 7; return v < .5 ? .5 * blink(v) : v < 1.6 ? 0 : v < 2.4 ? .7 * blink(v) : v < 3.2 ? 0 : v < 3.9 ? blink(v) : v < 5.2 ? 1 : Math.max(0, 1 - (v - 5.2) / 1.6) ** 2; };
    W.ticks.push(t => { const k = level(t); hot.visible = k > .003; hot.material.color.copy(red).multiplyScalar(k * 2.4); lamp.k = k * 1.1; pool(k); }); }

  // The winding houses: brick-red halls with tall slits. The cables still run to the first, and hang slack at the second.

  const house = (f, z, w, d, h, open) => {
    f.box(0, -1, z, w, h, d, { color: 0x7d4a3c, kind: 5 });
    for (let k = -2; k <= 2; k++) { f.box(k * w / 5.4, h * .2, z + d / 2 + .1, w / 11, h * .56, .7, { color: DARK, gloss: .5 }); f.box((k + .5) * w / 5.4, -1, z + d / 2 + .4, 1.5, h, 1.6, { color: 0x6b3e33 }); }
    { const n = f.to(near); for (let k = -2; k <= 2; k++) for (const e of [0, 1]) { const zz = z + (e ? -1 : 1) * (d / 2 + .5), x = k * w / 5.4; if (e) n.box(x, h * .2, zz, w / 11, h * .56, .4, { color: DARK, gloss: .5 }); for (let m = 1; m < 5; m++) if (rnd() < .8) n.box(x, h * (.2 + .112 * m), zz, w / 11, .22, .3, { color: 0x9a8f80 }); n.box(x, h * .2, zz, .22, h * .56, .3, { color: 0x9a8f80 }); n.box(x, h * .2 - .5, zz, w / 9, .5, 1, { color: 0xa39d90 }); n.box(x, h * .76, zz, w / 9, .7, .9, { color: 0xa39d90 }); }
      n.box(0, h - 1.6, z, w + 1.2, .8, d + 1.2, { color: 0x9a8f80 }); n.box(0, 0, z, w + 1, 1.6, d + 1, { color: 0x57534d, kind: 5 }); n.box(w * .5 + .5, 0, z, .6, 7, 6, { color: 0x4c5052, kind: 2 }); n.bar([-w * .4, 0, z - d / 2 - .8], [-w * .4, h + 5, z - d / 2 - .8], .5, { color: WAR.rust }); for (let k = 0; k < 6; k++) n.box(span(-.4, .4) * w, 0, z - d / 2 - span(3, 6), span(1.4, 3), span(1, 3), span(1.4, 3), { color: pick([0x59636a, RED, 0x7a5a3a]), kind: 2 }); }
    if (open) { for (let k = 0; k < 5; k++) f.bar([-w / 2, h - 1, z - d / 2 + k * d / 4], [w / 2 - 6, h + span(-4, 4), z - d / 2 + k * d / 4], .7, { color: WAR.steel }); f.box(0, h - 1.2, z, w - 3, .5, d - 3, { color: DARK }); }
    else for (const s of [-1, 1]) f.add(new THREE.BoxGeometry(w * .56, 1.2, d * 1.1).rotateZ(-s * .3).translate(s * w * .26, h + 2.4, z), { color: 0x57534d, kind: 2 });
  };
  await K.rest();
  house(A0, 100, 46, 26, 19); house(local(B[0], at(...B), B[1], { ry: -.5 }), 82, 38, 24, 16, true);
  for (const x of [-5, 5]) K.sag(A0.pt(x, 158, 4), A0.pt(x, 14, 90), .3, .015, 5, { px: 1.1, color: 0x2c2c2c });
  K.sag(B0.pt(-5, 104, 4), P(B[0] + 40, 1, B[1] + 58), .3, .16, 8, { px: 1, color: 0x2c2c2c });
  sign.add('ШАХТА 1', { M: A0.M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 86, 11.6)), size: 6, color: '#e4dac4', plate: 0x5a231c });
  sign.add('ШАХТА 2', { M: B0.M.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(10.4, 30, 0)), size: 5, color: '#e4dac4', plate: 0x5a231c });
  for (const s of [-1, 1]) { A0.to(near).bar([s * 6, 89, 6.6], [s * 6, 89, 11], .3, { color: IRON }); B0.to(near).bar([6.6, 32.5, s * 6], [10, 32.5, s * 6], .3, { color: IRON }); }

  // A skip hangs by one cable from the leaning frame. In this gravity it takes half a minute to swing over and back.

  { const p = B0.pt(9, 92, 0), L = p.y - at(p.x, p.z) - 9, m = K.part(S => { S.bar(new V(0, 0, 0), new V(0, -L, 0), .16, { color: 0x2c2c2c, px: 1 }); const g = local(0, -L, 0, { S }); g.box(0, -5, 0, 3.4, 5, 3.4, { color: RED, kind: 2 }); for (const a of [-1, 1]) for (const b of [-1, 1]) g.bar([a * 1.6, 0, b * 1.6], [0, 3, 0], .12, { color: 0x55565a }); g.box(0, -.1, 0, 3.8, .4, 3.8, { color: 0x77736b }); g.box(1.2, -2, 1.75, .8, .8, .1, { color: 0xc8962a }); });
    m.position.copy(p); W.ticks.push(t => m.rotation.set(.045 * Math.sin(t * .17 + 1), t * .02, .085 * Math.sin(t * .2))); }

  // ---------- spoil heaps ----------

  // Three gray cones, gullied by slides. A conveyor climbs the largest.

  const heap = (x, z, r, h) => {
    const g = new THREE.ConeGeometry(r, h, 44, 9, true), p = g.attributes.position, k = rnd() * 9;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), t = .5 - p.getY(i) / h, w = 1 + .1 * noise(a, k) * t + .035 * Math.sin(a * 17 + k) * t; p.setXYZ(i, p.getX(i) * w * (.82 + .24 * t), p.getY(i) - 4 * t * t, p.getZ(i) * w * (.82 + .24 * t)); }
    K.add(g, { color: 0x4c4743, gloss: 0, at: [x, at(x, z) + h / 2 - 1, z] });
    W.rubble(x, z, r * 1.3, 40, { r0: r * .95, s1: 5, colors: [0x4c4743, 0x3e3a37] });
  };
  const H1 = [X - 265, Z - 255]; heap(...H1, 150, 96); heap(X - 380, Z - 60, 110, 62); heap(X - 60, Z - 330, 104, 54);

  // Closed galleries on legs, broken open where a leg went.

  const gallery = (a, b, n, lost = []) => {
    const q = k => a.clone().lerp(b, k / n);
    for (let k = 0; k < n; k++) {
      const p = q(k), r = q(k + 1), drop = lost.includes(k);
      if (drop) { const e = r.clone(); e.y = at(e.x, e.z) + 2; K.beam(p, p.clone().lerp(e, .86), 6, 6, { color: 0x6b665f, kind: 5 }); continue; }
      K.beam(p, r, 7, 6.4, { color: CON, kind: 5 }); K.beam(p.clone().add(new V(0, 3.6, 0)), r.clone().add(new V(0, 3.6, 0)), 8, .9, { color: 0x57534d });
      const m = p.clone().lerp(r, .5); K.beam(p.clone().lerp(r, .1).add(new V(0, .8, 0)), p.clone().lerp(r, .9).add(new V(0, .8, 0)), 7.4, 1.4, { color: DARK });
      const d = r.clone().sub(p).setY(0).normalize(); for (const s of [-1, 1]) { const g = P(m.x - d.z * 7 * s, -1, m.z + d.x * 7 * s); if (m.y - g.y > 6) K.bar(g, m, .7, { color: IRON, seg: 4 }); }
    }
  };
  gallery(new V(A[0] - 14, at(...A) + 62, A[1] - 8), new V(H1[0] + 6, at(...H1) + 99, H1[1] + 4), 8);

  // ---------- the washing plant ----------

  // Concrete halls in steps above the loading track. The War opened the tallest one from the roof down.

  const PL = [X + 70, Z + 22], G = local(PL[0], at(...PL) - 1, PL[1], { ry: .34, s: 1.45 }), con = { color: CON, kind: 5, glow: .045 };
  G.box(-18, 0, -6, 34, 46, 30, con); G.box(16, 0, -6, 34, 33, 30, con); G.box(48, 14, 10, 30, 13, 42, con); G.box(-50, 0, -4, 30, 24, 26, con);
  for (const a of [35, 48, 61]) for (const b of [-8, 8, 29.5]) G.box(a, 0, b, 2.4, 14.4, 2.4, con);
  for (const a of [40, 50, 58]) G.add(new THREE.CylinderGeometry(4.4, 1.4, 7, 4).rotateY(Math.PI / 4).translate(a, 14, 22), { color: IRON, kind: 2 });
  for (const [x, w, h] of [[-18, 34, 46], [16, 34, 33], [-50, 30, 24]]) {
    for (let y = 6; y < h - 5; y += 9) for (let k = -2; k <= 2; k++) if (rnd() < .86) G.box(x + k * w / 5.6, y, 9.1, w / 8, 5, .7, { color: DARK, gloss: .5 });
    for (let k = -3; k <= 3; k += 1) if (k % 2) G.box(x + k * w / 6.3, 0, 9.6, 1.2, h, 1.6, { color: 0x7b7870, kind: 5 });
    G.box(x, h - .4, -6 + (x === -50 ? 2 : 0), w + 1.6, 1.5, x === -50 ? 28 : 32, { color: 0x6a665f, kind: 5 });
  }

  // The hole: dark insides with bent floor plates and hanging bars.

  G.add(new THREE.CircleGeometry(12, 11).scale(1.1, 1.25, 1).translate(-22, 34, 9.95), { color: DARK }); G.box(-30, 46, -2, 22, 2, 22, { color: DARK });
  for (let k = 0; k < 14; k++) { const a = k / 14 * TAU, r = span(10, 14); G.bar([-22 + Math.cos(a) * r, 34 + Math.sin(a) * r * 1.2, 10], [-22 + Math.cos(a) * r * span(.5, .8), 34 + Math.sin(a) * r * span(.5, 1), span(11, 16)], .35, { color: WAR.torn, seg: 4 }); }
  for (let k = 0; k < 3; k++) G.add(new THREE.BoxGeometry(17, .9, 8).rotateX(.5 + k * .1).rotateZ(span(-.2, .2)).translate(-22, 27 + k * 6, 11), { color: 0x77736b, kind: 2 });
  W.rubble(...(p => [p.x, p.z])(G.pt(-22, 0, 24)), 32, 46, { s1: 4.5, colors: [CON, 0x5a5650, WAR.torn] });

  // Roof letters on one long truss at one height, sheet iron with a neon tube on each face. The fifth has come down.

  const tubes = [];

  { const n = G.to(near), y = 49.5; for (const h of [y - 1, y + 11]) for (const z of [4.4, 5.8]) G.bar([-54, h, z], [58, h, z], .3, { color: WAR.steel, px: 1, seg: 4 }); for (let x = -54; x <= 58; x += 8) { n.bar([x, y - 1, 4.4], [x, y + 11, 4.4], .24, { color: WAR.steel, seg: 4 }); if (x < 58) n.bar([x, y - 1, 4.4], [x + 8, y + 11, 4.4], .16, { color: WAR.steel, seg: 3 }); n.bar([x, y + 11, 4.4], [x, y + 11, 5.8], .16, { color: WAR.steel, seg: 3 }); }
    for (const [x, h] of [[-52, 24], [-38, 24], [-28, 46], [-6, 46], [6, 33], [28, 33], [40, 27], [56, 27]]) { G.bar([x, h, 5], [x, y, 5], .5, { color: WAR.steel, seg: 4 }); n.bar([x, h, -6], [x, y + 8, 4.6], .3, { color: WAR.steel, seg: 4 }); }
    [...'ЛЕОНОВСК'].forEach((c, i) => { const x = -47 + i * 14, tilt = i === 6 ? -.2 : 0; if (i === 4) return; const M = G.M.clone().multiply(new THREE.Matrix4().makeRotationZ(tilt).setPosition(x, y - (tilt ? 1 : 0), 6.4)); sign.add(c, { M, size: 15, color: '#6e2a1e' }); tubes.push([c, i, M]); }); }
  for (const x of [-40, -8, 24, 52]) light(G.pt(x, 56, 12), 22, [1, .3, .2], .5);
  sign.add('О', { M: local(PL[0] - 4, at(PL[0] - 4, PL[1] + 40) + 1, PL[1] + 40, { ry: .2, rx: -.9 }).M, size: 15, color: '#d2402c' });

  // Close up: pipes, stairs, a catwalk, a crane rail, frozen spills under the chutes, glazing bars and a rusted silo.

  { const n = G.to(near), v = G.to(fine), rail = (a, b, y, z) => { for (const h of [1, 1.9]) v.bar([a, y + h, z], [b, y + h, z], .06, { color: 0xa07a2a, seg: 3 }); for (let x = a; x <= b + .1; x += 2.4) v.box(x, y, z, .12, 1.9, .12, { color: 0xa07a2a }); };
    for (const [y, r, c] of [[29, .8, WAR.rust], [30.8, .5, 0x8d8a82], [17, .6, 0x74706a]]) { n.bar([-34, y, 11], [y > 28 ? 32 : 14, y, 11], r, { color: c, seg: 7 }); for (let x = -33; x < 30; x += 7) n.box(x, y - 1.2, 10.4, .5, 2.4, 1.6, { color: IRON }); } for (const x of [-34.4, 32.6, -1]) n.bar([x, 0, 11], [x, 31, 11], .7, { color: WAR.rust, seg: 7 }); for (const x of [-20, 6, 24]) n.drum(x, 28.4, 11, 1.4, 1.4, 1.2, { color: RED, seg: 8 });
    n.box(6, 21.4, 12, 52, .3, 3.2, { color: 0x6a665f, kind: 2 }); rail(-20, 32, 21.7, 13.5); for (let x = -18; x < 32; x += 8) n.bar([x, 21.4, 13.2], [x, 18.4, 9.8], .2, { color: IRON, seg: 4 });
    for (let k = 0; k < 3; k++) { const y0 = k * 7.2, a = k % 2 ? 24 : 34, b = k % 2 ? 34 : 24; for (const z of [11.4, 13.4]) n.bar([a, y0, z], [b, y0 + 7.2, z], .2, { color: 0x77706a, seg: 4 }); for (let m = 1; m < 12; m++) v.box(lerp(a, b, m / 12), y0 + 7.2 * m / 12, 12.4, .8, .12, 2, { color: 0x8a857b }); n.box(b, y0 + 7.1, 12.4, 3, .2, 3, { color: 0x77706a }); }
    for (const [x, w, h] of [[-18, 34, 46], [16, 34, 33], [-50, 30, 24]]) { for (let y = 6; y < h - 5; y += 9) for (let k = -2; k <= 2; k++) { const X0 = x + k * w / 5.6, q = w / 8; if (Math.hypot((X0 + 22) / 1.1, (y + 2 - 34) / 1.25) < 13) continue; n.box(X0, y - .5, 9.7, q + 1, .5, 1.4, { color: 0xa8a498 }); n.box(X0, y + 5, 9.6, q + .8, .5, 1.1, { color: 0x77736b }); for (const m of [-.25, 0, .25]) if (rnd() < .75) n.box(X0 + m * q, y, 9.6, .16, 5, .16, { color: 0x9a9488 }); if (rnd() < .8) n.box(X0, y + 2.4, 9.6, q, .16, .16, { color: 0x9a9488 }); if (rnd() < .3) n.box(X0 + span(-.2, .2) * q, y + span(0, 2.4), 9.62, q * .3, 2.2, .05, { color: 0x9fb4b8, gloss: .9 }); } n.box(x, h * .34, 9.9, w + 1, .7, 1.4, { color: 0x9a968c, kind: 5 }); for (let k = 0; k < 5; k++) n.box(x + span(-.42, .42) * w, h + .8, span(-16, 4), span(1.6, 5), span(1.2, 3.4), span(2, 4), { color: pick([0x74706a, 0x8d8a82, IRON]), kind: 2 }); n.drum(x + w * .3, h + .8, -12, 1.2, 1, span(5, 12), { color: WAR.rust, seg: 8 }); }
    for (const z of [30.4, 32.6]) n.box(48, 26, z - 1, 32, .5, .5, { color: IRON }); G.box(48, 27, 33, 38, 1.4, 1.4, { color: 0xa07a2a, kind: 2 }); G.box(40, 24.4, 33, 4, 2.6, 3.4, { color: 0xa07a2a, kind: 2 }); n.bar([40, 24.4, 33], [40, 17, 33], .12, { color: 0x232323 }); n.box(40, 15.8, 33, 1, 1.4, .6, { color: IRON });
    for (let k = 0; k < 8; k++) n.box(33.2 + k * 4.2, 18, 31.2, 3, 4.4, .3, { color: DARK, gloss: .5 }); for (let k = 0; k < 9; k++) n.box(31.2 + k * 4.2, 17, 31.3, .7, 7, .8, { color: 0x9a968c }); n.box(48, 14, 31.4, 30.8, 1, 1, { color: 0xc8962a, kind: 7 });
    for (const x of [40, 50, 58]) { n.drum(x, 9.4, 22, 1.5, 1.5, 4, { color: 0x55504a, seg: 8, open: true }); for (let k = 0; k < 7; k++) { const a = rnd() * TAU, q = rnd() * 3.6; n.drum(x + Math.cos(a) * q, 0, 22 + Math.sin(a) * q, span(.8, 1.8), .1, span(1.4, 6) * (1 - q / 6), { color: k % 3 ? ORE : WAR.frost, seg: 6, gloss: k % 3 ? 0 : .8 }); } }
    G.drum(76, 0, 0, 7, 7, 30, { color: WAR.rust, kind: 5, seg: 16 }); G.drum(76, 30, 0, 7.4, 2, 5, { color: 0x5a4a40, kind: 2, seg: 16 }); for (const y of [6, 13, 20, 27]) n.drum(76, y, 0, 7.3, 7.3, .7, { color: 0x4d4640, seg: 16 }); for (const s of [-.5, .5]) n.bar([76 + s, 0, 7.6], [76 + s, 31, 7.6], .1, { color: 0x8a857b, seg: 3 }); for (let y = 1; y < 31; y += 1.3) v.box(76, y, 7.6, 1, .12, .12, { color: 0x8a857b }); G.bar([70, 31, 0], [60, 27, 4], 1.4, { color: IRON, seg: 6 });

    // The scavengers' floodlights wash the front. Someone walks the floors inside with a hand lamp.

    for (const [x, z] of [[-30, 24], [8, 27], [-52, 22]]) { const f = G.sub(x, .8, z), m = f.to(near); m.bar([-.8, 0, .6], [0, 2.4, 0], .08, { color: 0x55565a }); m.bar([.8, 0, .6], [0, 2.4, 0], .08, { color: 0x55565a }); f.add(new THREE.BoxGeometry(1.8, 1, .5).rotateX(-.5).translate(0, 2.9, 0), { color: 0xfff0d0, glow: 2.6 }); }
    for (const [x, z, k] of [[-30, 26, 1.3], [8, 29, 1.2], [-52, 24, 1.1]]) light(G.pt(x, 8, z), 62, [1, .84, .62], k);
    light(G.pt(48, 9, 12), 34, [1, .62, .3], 1.2); W.lamp(G.pt(48, 11, 14), 0xffa85a, 1.6, 1);
    const quads = []; for (const [x, w, h] of [[-18, 34, 46], [16, 34, 33], [-50, 30, 24]]) for (let y = 6; y < h - 5; y += 9) for (let k = -2; k <= 2; k++) { const X0 = x + k * w / 5.6, q = w / 16; W.quad(quads, G.pt(X0 - q, y, 9.56), G.pt(X0 + q, y, 9.56), G.pt(X0 + q, y + 5, 9.56), G.pt(X0 - q, y + 5, 9.56)); }
    const at0 = new V(), m = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(quads, 3)), new THREE.ShaderMaterial({ uniforms: { uL: { value: at0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 uL; varying vec3 vP; void main() { float d = distance(vP, uL); gl_FragColor = vec4(vec3(1., .66, .34) * 2.6 * exp(-d * d / 90.), 1.); }' })); m.userData.noShadow = true; K.group.add(m);
    const round = new THREE.CatmullRomCurve3([[-60, 9, 4], [-40, 8, 5], [-30, 10, 2], [-8, 9, 6], [2, 18, 4], [26, 18, 6], [30, 27, 5], [6, 27, 4], [-6, 28, 5], [-10, 18, 6], [-30, 17, 4], [-24, 9, 6], [-44, 9, 4]].map(p => G.pt(...p)), true); round.arcLengthDivisions = 100; W.ticks.push(t => round.getPointAt(t / 150 % 1, at0)); }
  gallery(new V(A[0] + 12, at(...A) + 58, A[1] + 4), G.pt(-18, 40, -6), 3, [1]);

  // ---------- the ore line ----------

  // It runs under the plant and out toward the colony on a trestle. The gap took one car down, and two hang over it.

  const path = new THREE.CatmullRomCurve3([[-135, 40], [-80, 12], [-23, 23], [125, 75], [169, 91], [262, 176], [346, 304], [402, 432]].map(([x, z]) => new V(X + x, 0, Z + z))), LEN = path.getLength(), DECK = 11;
  const on = (s, h = 0) => { const p = path.getPointAt(Math.min(1, Math.max(0, s / LEN))); return new V(p.x, at(p.x, p.z) + DECK + h, p.z); }, GAP = [LEN - 196, LEN - 132];
  for (let s = 0; s < LEN - 4; s += 15) {
    const p = on(s), q = on(Math.min(LEN, s + 15.3)), d = q.clone().sub(p).setY(0).normalize(), lost = s > GAP[0] - 8 && s < GAP[1] - 8;
    for (const k of [-1, 1]) K.bar(P(p.x - d.z * 5 * k, -1, p.z + d.x * 5 * k), new V(p.x - d.z * 2 * k, p.y - 1 - (lost ? span(2, 7) : 0), p.z + d.x * 2 * k), .55, { color: IRON, seg: 4 });
    if (lost) continue;
    K.beam(p, q, 6, 1.3, { color: 0x605a54, kind: 2 });
    for (const k of [-1, 1]) K.beam(p.clone().add(new V(-d.z * 1.9 * k, 1.1, d.x * 1.9 * k)), q.clone().add(new V(-d.z * 1.9 * k, 1.1, d.x * 1.9 * k)), .5, .8, { color: 0x87817a, gloss: .6 });
  }
  const car = (p, yaw, tilt = [0, 0], c = pick([0x7a4a38, 0x6a5a50, 0x5a5f60])) => {
    const f = local(p.x, p.y, p.z, { ry: yaw, rx: tilt[0], rz: tilt[1] });
    f.add(new THREE.CylinderGeometry(4.6, 3, 5, 4).rotateY(Math.PI / 4).scale(1.05, 1, 2.1).translate(0, 4.4, 0), { color: c, kind: 2 });
    f.box(0, 1.2, 0, 3.6, 1, 13.6, { color: DARK });
    f.add(new THREE.SphereGeometry(1, 9, 5, 0, TAU, 0, Math.PI / 2).scale(3.1, 2.5, 6.2).translate(0, 6.7, 0), { color: ORE, kind: 3 });
    f.add(new THREE.SphereGeometry(1, 7, 4, 0, TAU, 0, Math.PI / 2).scale(1.9, 1.1, 4).translate(.4, 8.5, .6), { color: 0xb4d2ee, kind: 6, glow: .3 });
    for (const a of [-1, 1]) for (const b of [-4.6, 4.6]) f.wheel(a * 1.9, .9, b, 1, .7, { color: 0x222223 });
    const n = f.to(near); for (const s of [-1, 1]) { n.box(s * 3.35, 6.5, 0, .5, .6, 13.4, { color: 0x4a3a32 }); for (let k = -2; k <= 2; k++) n.bar([s * 2.4, 2, k * 2.5], [s * 3.5, 6.6, k * 2.9], .18, { color: 0x4a3a32, seg: 4 }); n.box(0, 1.6, s * 7.4, 1, .8, 1.8, { color: 0x2a2a2c }); for (const a of [-1.3, 1.3]) n.bar([a, 1.9, s * 7], [a, 1.9, s * 8.2], .4, { color: 0x4c5052 }); } for (let k = 0; k < 5; k++) n.add(ico(span(.6, 1.2), 0).translate(span(-1.6, 1.6), 8.5 + span(0, .6), span(-4, 4)), { color: k % 2 ? ORE : 0x57504c, kind: 3 });
    return f;
  };
  const headed = s => { const a = on(s - 3), b = on(s + 3); return [on(s, 1), Math.atan2(-(b.x - a.x), b.z - a.z)]; };
  await K.rest();
  for (let i = 0; i < 9; i++) { const [p, y] = headed(i < 3 ? 176 + i * 16.4 : GAP[0] - 14 - (8 - i) * 16.4); car(p, y, i === 8 ? [.2, .05] : [0, 0]); }
  await K.rest();
  { const g = on(GAP[0] + 22), h = on(GAP[0] + 46); car(P(g.x + 3, .5, g.z), 1.9, [.1, 1.25]); car(P(h.x - 9, 1, h.z + 5), .3, [.66, .3]); W.rubble(g.x, g.z, 34, 50, { s1: 3.6, colors: [ORE, 0x4a4542, WAR.frost] }); W.scorch(g.x, g.z, 30); }

  // A salvage crew cuts at two cars behind the gap. Their lamp stands on the deck, and the sparks fall past the rails.

  for (const [s, side, period] of [[GAP[0] - 14 - 4.5 * 16.4, 1, 6.5], [GAP[0] - 14 - 1.5 * 16.4, -1, 8]]) {
    const [p, y] = headed(s), f = local(p.x, p.y - 1, p.z, { ry: y, s: 1.4, S: near }), tip = f.pt(side * 3.2, 1.7, 1.4);
    f.box(side * 3.6, -.4, 0, 3.4, .3, 6, { color: 0x77706a, kind: 2 }); for (const z of [-2.8, 2.8]) f.bar([side * 1.6, -3, z], [side * 5, -.4, z], .12, { color: IRON });
    W.suit(f.sub(side * 4.1, 0, .6, { ry: side * .9 }), { pose: 'cut' }); W.sparks(tip, new V(Math.cos(y) * side * .7, .5, Math.sin(y) * side * .7), { period, len: 3.6, n: 170, speed: 3.6, color: 0xbfe0ff, spot: 20 });
    const q = f.pt(side * 5, 3.2, -2.6); light(q, 26, COLD, 2); W.lamp(q, 0xcfe6ff, 1.8, 1); K.pool(q.x, q.z, 34, .5, [.7, .86, 1]);
  }

  // The engine made it over. It stands past the gap with its cab open and its lamps dead.

  { const [p, y] = headed(LEN - 92), f = local(p.x, p.y, p.z, { ry: y }); f.box(0, 1, 0, 6, 2, 25, { color: DARK, kind: 2 }); f.box(0, 3, -3, 5.6, 6, 17, { color: RED, kind: 2 }); f.box(0, 3, 9, 6.4, 8.4, 6, { color: 0x7a2c23, kind: 2 }); f.box(0, 7.4, 12.1, 5, 2.4, .5, { color: DARK, gloss: .7 }); f.box(0, 4.8, -3, 6, .9, 17.4, { color: 0xc9bfa8 }); f.drum(0, 9, -4, 1.5, 1.5, 3, { color: DARK }); for (const s of [-1, 1]) for (let k = -2; k <= 2; k++) f.wheel(s * 2.2, .9, k * 5, 1.3, .8, { color: 0x222223 });
    { const n = f.to(near); for (const s of [-1, 1]) { n.box(s * 3.25, 7, 9, .2, 2.6, 3, { color: DARK, gloss: .8 }); n.box(s * 3.1, 3.6, -3, .9, .3, 17, { color: 0x4a1a14 }); for (const h of [1, 1.9]) n.bar([s * 3.5, 3.8 + h, -11], [s * 3.5, 3.8 + h, 5], .08, { color: 0xc9bfa8, seg: 3 }); for (let k = 0; k < 6; k++) n.box(s * 2.86, 6.2, -10 + k * 2.6, .15, 1.8, 1.7, { color: k % 2 ? 0x4a1a14 : DARK }); n.drum(s * 2.2, 2.4, 12.4, .55, .55, .1, { color: 0xb8b4a4 }); n.ball(s * 2, 5.2, 12.2, .6, { color: 0xb8b4a4, gloss: .8, seg: 8 }); } n.add(new THREE.BoxGeometry(6, 2.4, 1).rotateX(.5).translate(0, 1.2, 13.4), { color: 0xc8962a, kind: 7 }); n.box(0, 11.6, 9, 6.8, .4, 7, { color: 0x4a1a14 }); for (let k = 0; k < 3; k++) n.drum(0, 9, -10 + k * 2.2, .9, .9, .8, { color: 0x3a3b3c }); }
    sign.add('ЛС-7', { M: f.M.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(2.95, 6, -3)), size: 3, color: '#e0d6c0' }); }

  // The line's end on the edge toward the Docklands: a platform and a bent buffer frame.

  { const e = on(LEN), f = local(e.x, at(e.x, e.z) - 1, e.z, { ry: headed(LEN - 4)[1] }); f.box(11, 0, -14, 13, 10, 44, { color: CON, kind: 5 }); for (const z of [-32, -14, 4]) f.box(14, 10, z, 1, 9, 1, { color: IRON }); f.add(new THREE.BoxGeometry(14, 1, 46).rotateZ(.16).translate(11, 19.4, -14), { color: 0x57534d, kind: 2 }); f.bar([-3, 11, 2], [-1, 19, 4], .8, { color: RED }); f.bar([3, 11, 2], [4, 17, 6], .8, { color: RED });
    sign.add('ЛЕОНОВСК', { M: f.M.clone().multiply(new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(4.3, 5, -14)), size: 4, color: '#3a2a26' }); }

  // ---------- where they lived ----------

  // Three gutted domes and two long housing slabs in the row between them. One window still has a light behind it.

  const DM = [[X + 288, Z - 118, 74, 1.9, 1.7], [X + 246, Z - 292, 58, 2.2, 1.3], [X - 150, Z + 236, 60, .9, 2.2]];
  DM.forEach(([x, z, r, hit, bad], i) => {
    W.wreck(x, z, r, { fate: ['torn', 'split', 'flat'][i], hit, bad, use: ['bunks', 'clinic', 'works'][i], lit: [.55, .3, .3][i], NA: 28, NV: 8, wall: 10, out: [0xa19a8d, 0x8f8a80, 0x9c9184][i], rib: 0x4f4a45, tint: [0x7a7268, 0x5f7075, 0x7d4a3c] });
    sign.add(['КУПОЛ А', 'КУПОЛ Б', 'КУПОЛ В'][i], { at: new V(x - Math.sin(-.3) * (r + 10), at(x, z) + 5, z + Math.cos(-.3) * (r + 10)), yaw: -.3, size: 5.2, color: '#8c2f22', plate: 0xb3a994, posts: 5 });
  });

  await K.rest();

  // Lamps burn inside the shells: warm where the scavengers sleep, cold where they work. The ribs stand black against them.

  for (const [i, x, y, z, r, rgb, k, c] of [[0, 0, 16, 0, 96, WARM, 2.8, 0xffb468], [0, 30, 7, 26, 34, WARM, 1.2, 0xffc890], [1, 0, 13, 0, 78, COLD, 2.8, 0xbfe0ff], [2, 6, 9, 4, 60, [1, .52, .24], 2.4, 0xff9a4a], [2, -22, 7, -16, 34, COLD, 1.1, 0xcfe6ff]]) {
    const [X0, Z0] = DM[i], p = new V(X0 + x, at(X0 + x, Z0 + z) + y, Z0 + z); light(p, r, rgb, k); W.lamp(p, c, 2, 1); K.pool(p.x, p.z, r * .8, .45, rgb.map(v => Math.min(v, 1)));
  }

  // Housing slabs, each of stacked flats: recessed windows, loggias, stair towers that stand proud, vents on the roofs.
  // Where a section fell, its neighbors show floor plates, wallpaper and bent bars.

  const PAPER = [0x8a6a58, 0x5f7f78, 0x8f8a5a, 0x7a6478, 0x9a5a48];
  for (const [x, z, yaw, n, gone] of [[X + 392, Z + 28, .5, 8, 2], [X + 400, Z - 206, 1.1, 7, 5]]) {
    const f = local(x, at(x, z) - 1, z, { ry: yaw }), g = f.to(near), v = f.to(fine), FH = 4.6;
    for (let i = 0; i < n; i++) {
      const a = (i - (n - 1) / 2) * 11, lv = i === gone ? 1 : i === gone + 1 ? 3 : 5, h = lv * FH + 1.4, c = i % 2 ? 0x96928a : 0x8b877e, stair = i % 3 === 1, cut = i === gone || i === gone + 1;
      f.box(a, 0, 0, 11, h, 11.6, { color: c, kind: 5 });
      for (const s of [-1, 1]) for (let e = -1; e <= 1; e++) g.box(a + e * 4.9, 0, s * 6.2, 1.2, h, .9, { color: 0xa39f95, kind: 5 });
      for (let y = 0; y <= lv; y++) for (const s of [-1, 1]) g.box(a, y * FH + .9, s * 6.2, 11, .5, .9, { color: 0xa39f95 });
      for (let y = 0; y < lv; y++) for (const s of [-1, 1]) for (const k of [-2.45, 2.45]) {
        if (stair && s > 0 && k < 0) continue;
        const Y = y * FH + 1.4, blown = rnd() < .16; g.box(a + k, Y + (blown ? .3 : 1), s * 5.86, blown ? 3.6 : 2.6, blown ? 3.4 : 2.3, .12, { color: DARK, gloss: blown ? 0 : .7 });
        if (blown) { for (let m = 0; m < 3; m++) v.bar([a + k + span(-1.7, 1.7), Y + span(0, 3), s * 5.9], [a + k + span(-1.7, 1.7), Y + span(0, 3), s * 7.2], .06, { color: WAR.rust, seg: 3 }); continue; }
        g.box(a + k, Y + .8, s * 6.2, 3, .25, 1, { color: 0xb3afa4 }); v.box(a + k, Y + 1, s * 5.95, .14, 2.3, .14, { color: 0xc9c5b8 }); if (rnd() < .4) v.box(a + k + span(-.7, .7), Y + 1.1, s * 5.94, span(.6, 1.3), span(1.2, 2.1), .05, { color: pick(PAPER) });
        await K.rest();
        if (rnd() < .4) { g.box(a + k, Y, s * 7.2, 3.8, .3, 2.6, { color: 0x7d7972 }); g.box(a + k, Y + .3, s * 8.4, 3.8, 1.3, .2, { color: pick([0x5f7f88, 0x8a5a40, 0x96928a]), kind: 2 }); if (rnd() < .5) v.box(a + k + 1, Y + .3, s * 7.4, .9, 1.1, .9, { color: pick([0x7a5a3a, 0x59636a]) }); if (rnd() < .4) v.bar([a + k - 1.8, Y + 2.8, s * 8.3], [a + k + 1.8, Y + 2.7, s * 8.3], .04, { color: 0x232323, seg: 3 }); }
      }
      if (stair) { f.box(a - 2.45, 0, 7.6, 4.2, h + 2.4, 3.6, { color: 0x7d7972, kind: 5 }); for (let y = 0; y < lv; y++) g.box(a - 2.45, y * FH + 2.8, 9.45, 1.2, 2.6, .12, { color: DARK, gloss: .8 }); g.box(a - 2.45, 0, 9.5, 2.2, 2.8, .2, { color: 0x4c3a30 }); g.box(a - 2.45, 3, 10.2, 3.2, .3, 1.8, { color: 0x5f5b55 }); }
      if (!cut) { f.box(a, h, 0, 11.6, .9, 13, { color: 0x5f5b55 }); g.box(a + span(-3, 3), h + .9, span(-3, 3), span(1.6, 3), span(1.2, 2.6), span(1.6, 3), { color: 0x7d7972, kind: 2 }); if (rnd() < .6) g.bar([a + 2, h, -3], [a + 2 + span(-1, 1), h + span(5, 9), -3], .08, { color: 0x77736b }); continue; }
      for (let k = 0; k < 9; k++) { const p = [span(-5, 5), span(-5.4, 5.4)]; g.bar([a + p[0], h - .4, p[1]], [a + p[0] + span(-1, 1), h + span(1, 3.4), p[1] + span(-1, 1)], .1, { color: WAR.rust, seg: 3 }); } g.add(new THREE.BoxGeometry(8, .5, 9).rotateZ(span(-.5, .5)).translate(a, h + 1, 0), { color: 0x77736b, kind: 5 });
    }

    // The open sides of the gap, floor by floor.

    for (const [i, s, lo] of [[gone - 1, 1, 1], [gone + 2, -1, 3], [gone + 1, -1, 1]]) { if (i < 0 || i >= n) continue; const a = (i - (n - 1) / 2) * 11 + s * 5.6, top = i === gone + 1 ? 3 : 5; for (let y = lo; y < top; y++) { const Y = y * FH + 1.4; for (const e of [-2.9, 2.9]) g.box(a, Y, e, .2, FH - .5, 5.2, { color: pick(PAPER), glow: .03 }); g.box(a + s * span(.6, 2), Y - .5, span(-1, 1), span(2, 4.4), .4, span(7, 11), { color: 0x7f7b73 }); g.box(a + s * .8, Y, span(-4, 4), 1.4, span(.8, 2), span(1, 2.4), { color: pick([0x7a5a3a, 0xb0aca0, 0x59636a]) }); v.box(a + s * .15, Y + 1.2, span(-4, 4), .1, 1, .8, { color: 0xc9bfa8 }); for (let k = 0; k < 4; k++) { const e = span(-5, 5); v.bar([a, Y - .3, e], [a + s * span(1, 3), Y - span(0, 1.6), e + span(-.6, .6)], .07, { color: WAR.rust, seg: 3 }); } } }
    if (n === 8) { const a = (5 - 3.5) * 11 + 2.45; f.box(a, 3 * FH + 2.4, 5.98, 2.6, 2.3, .1, { color: HUE.amber, glow: 1.5 }); f.to(near).box(a - .7, 3 * FH + 2.4, 6.06, .5, 1.5, .05, { color: 0x2a1c12 }); K.beacon(f.pt(a, 3 * FH + 3.5, 7), 0xffb561, { size: .8, mode: 'flicker' }); }
    const q = f.pt((gone - (n - 1) / 2) * 11, 0, 14); W.rubble(q.x, q.z, 24, 34, { s0: .6, s1: 3.6, colors: [0x96928a, 0x5a5650, ...PAPER] });
    for (let k = 0; k < 3; k++) { const p = f.to(near).sub((k - 1) * 22 + 5, 0, 19, { ry: span(-.3, .3) }); p.box(-1.6, 0, 0, .2, 4, .2, { color: 0x77736b }); p.box(1.6, 0, 0, .2, 4, .2, { color: 0x77736b }); p.box(0, 4, 0, 3.4, .2, .2, { color: 0x77736b }); if (k !== 1) for (const e of [-.4, .4]) p.bar([e, 4, 0], [e, 1.2, .3], .04, { color: 0x232323 }); p.box(0, 1, .3, 1, .12, .5, { color: RED }); }
  }
  const pipe = (a, b, c = 0x8d8b85) => K.tube([a, b], 3.6, { band: 0, nodes: false, color: c, kind: 5 });
  pipe([X + 168, Z - 6], [X + 222, Z - 74]); pipe([X + 272, Z - 194], [X + 262, Z - 236]); pipe([X + 356, Z - 74], [X + 372, Z - 16]); pipe([X - 104, Z + 190], [X - 62, Z + 150]);

  // Tanks behind the plant. One burst, and the water stands where it froze.

  for (const [x, z, r, h] of [[78, -78, 17, 32], [122, -92, 17, 32], [42, -108, 12, 42]]) { K.drum(X + x, at(X + x, Z + z) - 1, Z + z, r, r, h, { color: 0x8a8b88, kind: 5, seg: 20 }); K.add(new THREE.SphereGeometry(r, 18, 5, 0, TAU, 0, Math.PI / 2).scale(1, .34, 1), { color: 0x74756f, kind: 2, at: [X + x, at(X + x, Z + z) + h - 1.2, Z + z] }); K.drum(X + x, at(X + x, Z + z) + h * .6, Z + z, r + .3, r + .3, 1.2, { color: RED, seg: 20, open: true }); }
  W.frost(X + 176, Z + 44, .5, 52, 60, 14); W.frost(X + 80, Z - 88, 1.3, 26, 30, 9);
  sign.add('ОПАСНО', { at: new V(X + 122, at(X + 122, Z - 92) + 8, Z - 74.4), yaw: 0, size: 5, color: '#1c1a19' });

  await K.rest();

  // ---------- ground ----------

  for (const [x, z, r] of [[40, 210, 17], [190, 230, 22], [-40, 320, 14], [-330, 210, 24], [330, -20, 11], [150, -290, 19], [470, 130, 16], [120, 330, 12], [-10, 400, 20], [-430, 90, 13], [230, 330, 9]]) { W.scorch(X + x, Z + z, r * 2.8); W.crater(X + x, Z + z, r); }
  W.rubble(X + 60, Z + 70, 150, 90, { s1: 3 });

  // Ore cars left on the yard, and one scavenger's lamp at the foot of the plant.

  for (let i = 0; i < 7; i++) { const x = X - 40 + i * 19 - (i % 3) * 6, z = Z + 172 + (i % 3) * 15; car(P(x, 0, z), span(.8, 2), [0, i % 3 === 1 ? 1.4 : span(-.06, .06)]); }
  W.camp(X + 70, Z + 128, .7, { k: .42, r: 66 });
  W.walk([[X + 64, Z + 138], [X + 30, Z + 100], [X + 6, Z + 86], [X - 20, Z + 78], [X - 46, Z + 60]], { speed: 1.1 });
  W.walk([[X + 80, Z + 140], [X + 120, Z + 152], [X + 180, Z + 128], [X + 206, Z + 118]], { speed: 1.2 });
  W.walk([[X + 262, Z - 106, 2], [X + 292, Z - 128, 2], [X + 316, Z - 108, 2], [X + 300, Z - 92, 2]], { speed: .7 });
  { const p = on(GAP[0] + 8), w = W.person(p.x + 9, p.z + 9, 2.4, { pose: 'cut' }); W.sparks(w.pt(0, 1.5, 1.1), new V(-.5, .4, -.5), { period: 9, len: 2.6, n: 100, color: 0xffd9a8 }); W.person(p.x + 14, p.z + 5, 2.1, { pose: 'carry' }); }
  K.pool(X + 40, Z + 60, 150, .24, [1, .82, .6]); K.pool(X + 4, Z + 40, 70, .2, [1, .8, .56]);
  sign.done();

  // The neon. Every letter has its own fate: burning, stuttering, or half dead. Some runs of tube are gone.

  {
    const cv = document.createElement('canvas'), c = cv.getContext('2d'), CELL = 128; cv.width = CELL * tubes.length; cv.height = CELL; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.font = `700 ${CELL * .8}px "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Arial Narrow", Arial, sans-serif`; c.fillRect(0, 0, cv.width, CELL); c.globalCompositeOperation = 'lighter';
    const pos = [], uv = [], id = [];
    tubes.forEach(([ch, i, M], k) => {
      for (const [w, s] of [[16, 'rgb(0,40,0)'], [10, 'rgb(0,60,0)'], [3.4, 'rgb(255,60,0)']]) { c.lineWidth = w; c.strokeStyle = s; c.strokeText(ch, CELL * (k + .5), CELL / 2); }
      for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const p = new V((a - .5) * 15, b * 15, .3).applyMatrix4(M); pos.push(p.x, p.y, p.z); uv.push((k + a) / tubes.length, b); id.push(i); }
    });
    const map = new THREE.CanvasTexture(cv); map.anisotropy = 8;
    const neon = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setAttribute('aI', new THREE.Float32BufferAttribute(id, 1)), new THREE.ShaderMaterial({
      uniforms: { uTime: K.light.uTime, map: { value: map } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float aI; varying float vI; varying vec2 vU; void main() { vI = aI; vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D map; uniform float uTime; varying float vI; varying vec2 vU;
        float h1(float n) { return fract(sin(n * 91.7) * 4375.5); }
        void main() {
          vec2 t = texture2D(map, vU).rg; float i = floor(vI + .5), spell = h1(floor(uTime / 2.3) + i * 7.), stutter = step(.42, h1(floor(uTime * 15.) + i));
          float k = i == 3. ? .1 : i == 2. || i == 7. ? mix(.12, 1.1 * stutter, step(.45, spell)) : i == 6. ? .7 * step(vU.y, .52) + .06 : mix(1., stutter, step(.93, spell));
          float run = step(.12, h1(floor(vU.x * 21.) + floor(vU.y * 4.) * 13.)) * .9 + .1;
          gl_FragColor = vec4((vec3(1.9, .5, .3) * t.r + vec3(.75, .09, .05) * t.g) * k * run, 1.);
        }` }));
    neon.userData.noShadow = true; neon.renderOrder = 3; K.group.add(neon);
  }
  for (const S of [K, near, fine]) await bake(S);
  await K.rest();
  W.ground();
  const tick = W.live();
  return { update(t, dt, cam, d) { tick(t, d); } };
}
