// The core: the shaft along the y axis from Nearside to Farside. It carries the beanpod launch line (SotB:7360), the
// tube-car bores (NAD06:3072, 3088) and the He-3 tunnel (SotB:7436). The shaft, its stations, the mid-shaft gallery,
// sizes and all timing are INVENTED. The geometry stands inside the rock and shows only while the core's place has
// the rock cut open: a slot from the shaft out through the flank toward φ OPEN. The lining runs three quarters
// round, open on that side.
//
// Movers: four tube-cars on a loop (up one bore, across at the station, down the other, 90 s per trip), He-3
// canisters creeping down the tunnel, and slingshot pods up the launch line, two in the core at a time.
//
// The static shaft is one painted mesh with its lamps' light baked in (kit.js), since the rock shades it from the sun.
//
//   core(ctx, glow, kit, mat) -> Promise of { box, at, normal, view, update(t, cam) }, yielding through ctx.idle

// Y0 sits 70 m over the terminal's floor (y -2556), Y1 under the foot of the launch bowl's bore (farside.js). Pods
// leave the bore at EXIT every LAUNCH seconds, at phase SYNC, as farside/life.js launches them, and cross the core
// at SPEED, the speed both ends use.

import { painter } from './kit.js';

export const Y0 = -2480, Y1 = 2150;
const LAUNCH = 6.25, SYNC = 6.3, EXIT = 2250, SPEED = 120, PODS = Math.ceil((EXIT - Y0 + 60) / (SPEED * LAUNCH));

const TRIP = 90, DWELL = 20, CROSS = 6, CYCLE = 2 * (TRIP + DWELL + CROSS), C0 = Y0 + 4, C1 = Y1 - 4;

// The cut: its side, height range and half width. The shaft's radii: lining, bores, He-3 tunnel.

const OPEN = 270, CUT = [280, 1080], HALF = 220, GALLERY = 760;
const R0 = 46, R1 = 52, BORE = 26, HE = 33, A_UP = OPEN + 90, A_DN = OPEN - 90, A_HE = OPEN + 180;

export async function core(ctx, G, kit, mat) {
  const { THREE, parts, rock } = ctx, { box, arc, rod, TAU } = parts, D = Math.PI / 180;
  const xz = (a, r) => [r * Math.cos(a * D), r * Math.sin(a * D)];

  // Kit shapes built round the y axis, moved to (x, z).

  const into = (m, x, z, make) => {
    const s = { bins: {}, rand: m.rand, put(k, g) { (this.bins[k] ??= []).push(g); } };
    make(s);
    for (const [k, list] of Object.entries(s.bins)) for (const g of list) m.put(k, g.translate(x, 0, z));
  };

  // ---------- static: one painted mesh, hidden unless the camera is near ----------

  // Long parts go in 50 m lengths, so the baked lamp light has vertices to land on.

  const m = painter(THREE, ctx.rng), a0 = (OPEN + 45) * D, a1 = (OPEN + 315) * D, len = Y1 - Y0;
  const lengths = (y0, y1, make) => { for (let y = y0; y < y1 - 1; y += 50) make(y, Math.min(y + 50, y1)); };
  lengths(Y0 + 30, Y1 - 30, (y, b) => arc(m, R0, R1, y, b, a0, a1, 'plain', 'dark'));
  for (let y = Y0 + 70; y < Y1 - 60; y += 50) if (Math.abs(y - GALLERY) > 20) arc(m, R0 - 5, R1, y, y + 2.5, a0, a1, 'dark', 'dark');

  // Launch line: coil rings round four rails.

  for (let y = Y0 + 40, k = 0; y < Y1 + 60; y += 26, k++) arc(m, 10, 13.5, y, y + 2.4, 0, TAU, k % 4 ? 'dark' : 'copper', k % 4 ? 'dark' : 'copper');
  for (const a of [45, 135, 225, 315]) { const [x, z] = xz(a, 11.8); lengths(Y0, Y1 + 120, (y, b) => box(m, 1.4, b - y, 1.4, x, (y + b) / 2, z, 'dark')); }

  // Tube-car bores: a guideway beam and clamp rings each.

  for (const a of [A_UP, A_DN]) {
    const [x, z] = xz(a, BORE);
    lengths(Y0 + 20, Y1 - 20, (y, b) => box(m, 1.8, b - y, 1.8, x - 4 * Math.cos(a * D), (y + b) / 2, z - 4 * Math.sin(a * D), 'dark'));
    for (let y = Y0 + 60; y < Y1 - 50; y += 50) into(m, x, z, q => arc(q, 4.4, 5.6, y, y + 1.6, (a + 200) * D, (a + 520) * D, 'plain', 'plain'));
  }

  // He-3 tunnel: a U channel at the back of the shaft, open toward the cut, with conveyor rails.

  {
    const [x, z] = xz(A_HE, HE), r = A_HE * D, c = Math.cos(r), s = Math.sin(r);
    lengths(Y0 + 20, Y1 - 20, (y, b) => {
      const h = b - y, ym = (y + b) / 2;
      box(m, 1.4, h, 13, x + 6 * c, ym, z + 6 * s, 'plain', -r);
      for (const k of [-1, 1]) box(m, 11, h, 1.4, x - s * 6.5 * k, ym, z + c * 6.5 * k, 'plain', -r);
      for (const k of [-1, 1]) box(m, 1, h, 1, x + 4.4 * c - s * 3 * k, ym, z + 4.4 * s + c * 3 * k, 'dark');
    });
  }

  // Stations at both ends: a drum round the shaft with lit galleries on its inner face, and a deck beside the bores
  // whose walking face looks toward -y, residents' up. Cars stop at C0 and C1 with their doors at the deck. Halfway,
  // a service gallery rings the shaft where the cut shows it.

  const deck = (y, r0, r1) => {
    arc(m, r0, r1, y, y + 1.8, a0 - .3, a1 + .3, 'plain', 'plain');
    arc(m, r0, r0 + 1.2, y - .15, y, a0 - .3, a1 + .3, 'hazard', 'hazard');
  };
  for (const c of [C0, C1]) {
    arc(m, R1 + 6, 118, c - 30, c + 30, a0, a1, 'band', 'plain');
    deck(c + 4, 34, R1 + 6);
    for (let k = 0; k < 6; k++) { const [x0, z0] = xz(OPEN + 60 + k * 48, R1 + 6), [x1, z1] = xz(OPEN + 60 + k * 48, 34); rod(m, [x0, c + 28, z0], [x1, c + 5, z1], 1.4, 'dark'); }
  }
  arc(m, R1, R1 + 14, GALLERY - 14, GALLERY + 12, a0, a1, 'band', 'plain');
  deck(GALLERY, 34, R1);
  for (let k = 0; k < 8; k++) { const [x, z] = xz(OPEN + 55 + k * 36, 40); rod(m, [x, GALLERY + 1.8, z], [x, GALLERY + 12, z], .9, 'dark'); }
  arc(m, 38, 40, GALLERY + 11, GALLERY + 12.4, a0 - .3, a1 + .3, 'dark', 'dark');

  // ---------- lamps ----------

  const lamps = [];
  for (let y = Y0 + 95; y < Y1 - 60; y += 50) for (const a of [OPEN + 70, OPEN + 180, OPEN + 290]) lamps.push([...xz(a, R0 - 1.2), y, [1.4, 1.35, 1.2]]);
  for (let y = Y0 + 54; y < Y1 + 60; y += 52) lamps.push([...xz(OPEN, 14.6), y, [.5, .9, 2]]);
  for (const c of [C0, C1]) for (let a = OPEN + 50; a < OPEN + 312; a += 20) lamps.push([...xz(a, R1 + 5.4), c - 12, [2.2, 1.8, 1.2]]);
  for (let a = OPEN + 50; a < OPEN + 312; a += 16) lamps.push([...xz(a, 39), GALLERY + 10.5, [2.4, 2.1, 1.6]]);
  const L0 = G.slot(lamps.length), _v = new THREE.Vector3();

  // Lamps on the back of the launch line light the lining behind it. They light only the bake.

  const hidden = [];
  for (let y = Y0 + 80; y < Y1 - 60; y += 52) hidden.push([...xz(OPEN + 180, 15), y, [1.6, 1.5, 1.3]]);
  const lampsOn = on => lamps.forEach(([x, z, y, c], i) => on ? G.set(L0 + i, _v.set(x, y, z), c[0], c[1], c[2], 2, 1.2, .3) : G.off(L0 + i));
  lampsOn(false);

  // Their light on the shaft: each lamp within 160 m in y adds K · cos / (1 + (d / 40)²) of the paint's color.

  const geo = m.bake(), pos = geo.attributes.position, nor = geo.attributes.normal, col = geo.attributes.color, glo = geo.attributes.aGlow, win = geo.attributes.aWin;
  const byY = [...lamps, ...hidden].map(([x, z, y, c]) => [y, x, z, (c[0] + c[1] + c[2]) / 3]).sort((a, b) => a[0] - b[0]), K = 2.2;
  for (let i = 0; i < pos.count; i++) {
    if (i % 40000 === 0) await ctx.idle?.();
    if (glo.getX(i) + glo.getY(i) + glo.getZ(i) > 0 || win.getX(i) > 0) continue;
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    let f = 0, lo = 0, hi = byY.length;
    while (lo < hi) { const md = (lo + hi) >> 1; if (byY[md][0] < py - 160) lo = md + 1; else hi = md; }
    for (let k = lo; k < byY.length && byY[k][0] < py + 160; k++) {
      const [ly, lx, lz, w] = byY[k], dx = lx - px, dy = ly - py, dz = lz - pz, d = Math.hypot(dx, dy, dz) || 1;
      f += w * Math.max(0, (dx * nor.getX(i) + dy * nor.getY(i) + dz * nor.getZ(i)) / d) / (1 + (d / 40) ** 2);
    }
    f = Math.min(f * K * .2, .5);
    glo.setXYZ(i, col.getX(i) * f, col.getY(i) * f * .95, col.getZ(i) * f * .88);
  }
  const shaftMesh = new THREE.Mesh(geo, mat);
  shaftMesh.name = 'core shaft';
  shaftMesh.userData.casts = false;
  shaftMesh.frustumCulled = false;
  ctx.group.add(shaftMesh);

  // The cut: a slot 2 · HALF wide and CUT tall from the shaft out through the flank toward φ OPEN, small so its
  // section walls stay cheap. The card's pivot sits 350 m inside the flank on the slot's middle, so the explorer
  // opens the cut from just outside the rock, and the camera looks down the slot at the shaft.

  const out = new THREE.Vector3(Math.cos(OPEN * D), 0, Math.sin(OPEN * D)), ym = (CUT[0] + CUT[1]) / 2;
  const hit = rock.raycast(out.clone().multiplyScalar(4000).setY(ym), out.clone().negate(), 4000), reach = 4000 - (hit ?? 1800);
  const at = out.clone().multiplyScalar(reach - 350).setY(ym);
  const a = out.clone().multiplyScalar(-(R1 + 6)), b = out.clone().multiplyScalar(reach + 80), w = new THREE.Vector3(-out.z, 0, out.x).multiplyScalar(HALF);
  const cut = new THREE.Box3().setFromPoints([a.clone().add(w), a.clone().sub(w), b.clone().add(w), b.clone().sub(w)]);
  cut.min.y = CUT[0]; cut.max.y = CUT[1];
  const view = { dist: 420, pol: 1.4, az: OPEN * D };

  // The shaft shows only while the rock is cut open at this box. The explorer opens cuts through rock.cut, so this
  // wraps it; castle.js has no hook for open cuts.

  let open = false, shown = false;
  const cutRock = rock.cut;
  rock.cut = boxes => { open = boxes.includes(cut); return cutRock(boxes); };

  // ---------- movers: tube-cars, canisters and the pod, shown with the shaft ----------

  const cars = new THREE.InstancedMesh(kit.car, mat, 4), cans = new THREE.InstancedMesh(kit.can, mat, 20), pod = new THREE.InstancedMesh(kit.pod, mat, PODS);
  const movers = new THREE.Group();
  movers.name = 'core movers';
  for (const o of [cars, cans, pod]) { o.frustumCulled = false; o.userData.moves = true; o.userData.casts = false; movers.add(o); }
  ctx.group.add(movers);
  movers.visible = shaftMesh.visible = false;
  const carLamp = G.slot(4), podLamp = G.slot(3 * PODS);
  const UP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
  const DN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2);
  const M = new THREE.Matrix4(), P = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), S0 = new THREE.Vector3(0, 0, 0);
  const [ux, uz] = xz(A_UP, BORE), [dx, dz] = xz(A_DN, BORE), [hx, hz] = xz(A_HE, HE - 1.5);
  const ease = x => x * x * (3 - 2 * x);

  function update(t) {
    const on = open;
    if (on !== shown) {
      shown = on;
      movers.visible = shaftMesh.visible = on;
      lampsOn(on);
      if (!on) { for (let i = 0; i < 4; i++) G.off(carLamp + i); for (let i = 0; i < 3 * PODS; i++) G.off(podLamp + i); }
    }
    if (!on) return;

    for (let k = 0; k < 4; k++) {
      const u = ((t / CYCLE + k / 4) % 1 + 1) % 1 * CYCLE, cl = C1 - C0;
      let x = ux, z = uz, y, q = UP;
      if (u < TRIP) y = C0 + cl * ease(u / TRIP);
      else if (u < TRIP + DWELL) y = C1;
      else if (u < TRIP + DWELL + CROSS) { const f = ease((u - TRIP - DWELL) / CROSS); x = ux + (dx - ux) * f; z = uz + (dz - uz) * f; y = C1; if (f > .5) q = DN; }
      else if (u < 2 * TRIP + DWELL + CROSS) { q = DN; x = dx; z = dz; y = C1 - cl * ease((u - TRIP - DWELL - CROSS) / TRIP); }
      else if (u < 2 * TRIP + 2 * DWELL + CROSS) { q = DN; x = dx; z = dz; y = C0; }
      else { const f = ease((u - 2 * TRIP - 2 * DWELL - CROSS) / CROSS); x = dx + (ux - dx) * f; z = dz + (uz - dz) * f; y = C0; if (f < .5) q = DN; }
      cars.setMatrixAt(k, M.compose(P.set(x, y, z), q, S1));
      G.set(carLamp + k, P, 2.2, 1.6, .9, 3, 1.4, .3);
    }
    cars.instanceMatrix.needsUpdate = true;

    const span = len - 40;
    for (let k = 0; k < 20; k++) {
      const y = Y1 - 20 - ((t * 9 + k * span / 20) % span);
      cans.setMatrixAt(k, M.compose(P.set(hx, y, hz), DN, S1));
    }
    cans.instanceMatrix.needsUpdate = true;

    // Slingshot pods: switched in from the terminal's heavy track at speed, they coast up the line and leave the
    // bore as the bowl's rings fire.

    const next = (((SYNC - t) % LAUNCH) + LAUNCH) % LAUNCH;
    for (let k = 0; k < PODS; k++) {
      const y = EXIT - SPEED * (next + k * LAUNCH);
      if (y > Y0 - 60) {
        pod.setMatrixAt(k, M.compose(P.set(0, y, 0), UP, S1));
        for (let i = 0; i < 3; i++) G.set(podLamp + k * 3 + i, _v.set(0, y - 12 - i * 9, 0), .5, .9, 2.2, 4 - i, 1.6, .4);
      } else {
        pod.setMatrixAt(k, M.compose(P.set(0, Y0, 0), UP, S0));
        for (let i = 0; i < 3; i++) G.off(podLamp + k * 3 + i);
      }
    }
    pod.instanceMatrix.needsUpdate = true;
  }

  return { box: cut, at, normal: out, view, update };
}
