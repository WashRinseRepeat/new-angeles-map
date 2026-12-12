// The core: a round bore along the y axis from Nearside to Farside, cut through bare rock. The beanpod launch line
// (SotB:7360) and the tube-car line (NAD06:3072, 3088) run side by side in it, and the He-3 conveyor (SotB:7436)
// runs along its wall. The bore, its stations, the mid-bore gallery, sizes and all timing are INVENTED.
//
// The bore stands inside the rock and shows only while the core's place has the rock cut open. The cut is a box that
// fits snugly round the bore. It marks the bore as air for the camera, and the bore's own rock wall hides its faces.
// The card's camera sits inside the bore and looks up it toward the gallery.
//
// Movers: four tube-cars on a loop (up one track, across at the station, down the other, 90 s per trip), He-3
// canisters creeping down the conveyor, and slingshot pods up the launch line, two in the core at a time.
//
// The steel is one painted mesh (kit.js), and the wall is one mesh in the rock's section shader. Both carry their
// lamps' light baked in, since the rock shades them from the sun.
//
//   core(ctx, glow, kit, mat) -> Promise of { box, at, normal, view, update(t, cam) }, yielding through ctx.idle

// Y0 sits 70 m over the terminal's floor (y -2556), Y1 under the foot of the launch bowl's bore (farside.js). Pods
// leave the bore at EXIT every LAUNCH seconds, at phase SYNC, as farside/life.js launches them, and cross the core
// at SPEED, the speed both ends use.

import { painter } from './kit.js';
import { sectionVertex, sectionFragment } from '../rock.glsl.js';

export const Y0 = -2480, Y1 = 2150;
const LAUNCH = 6.25, SYNC = 6.3, EXIT = 2250, SPEED = 120, PODS = Math.ceil((EXIT - Y0 + 60) / (SPEED * LAUNCH));

const TRIP = 90, DWELL = 20, CROSS = 6, CYCLE = 2 * (TRIP + DWELL + CROSS), C0 = Y0 + 4, C1 = Y1 - 4;

// The cross-section in (x, z): the launch line on the axis, the tube-car tracks beside it at (TX, ±TZ), the He-3
// conveyor at HE. The bore's center sits off the axis at (BX, 0), so both lines fit. The wall's relief stays
// within ROUGH of R.

const BX = 10, R = 38, ROUGH = 3.1, TX = 30, TZ = 7.5, HE = [4, -30], GALLERY = 760;

export async function core(ctx, G, kit, mat) {
  const { THREE, parts, rock } = ctx, { box, arc, rod, TAU } = parts, D = Math.PI / 180;
  const xz = (a, r) => [r * Math.cos(a * D), r * Math.sin(a * D)];
  const bc = (a, r) => [BX + r * Math.cos(a * D), r * Math.sin(a * D)];
  const ease = x => x * x * (3 - 2 * x);

  // Distance from (x, z) along the unit (dx, dz) to the bore's mean wall.

  const toWall = (x, z, dx, dz) => { const px = x - BX, b = px * dx + z * dz, c = px * px + z * z - R * R; return -b + Math.sqrt(b * b - c); };

  // Kit shapes built round the y axis, moved to (x, z).

  const into = (m, x, z, make) => {
    const s = { bins: {}, rand: m.rand, put(k, g) { (this.bins[k] ??= []).push(g); } };
    make(s);
    for (const [k, list] of Object.entries(s.bins)) for (const g of list) m.put(k, g.translate(x, 0, z));
  };

  // ---------- steel: one painted mesh, hidden unless the cut is open ----------

  // Long parts go in 50 m lengths, so the baked lamp light has vertices to land on.

  const m = painter(THREE, ctx.rng), len = Y1 - Y0;
  const lengths = (y0, y1, make) => { for (let y = y0; y < y1 - 1; y += 50) make(y, Math.min(y + 50, y1)); };

  // Launch line: coil rings round four rails. Every fourth ring is copper and is strutted to the far wall.

  for (let y = Y0 + 40, k = 0; y < Y1 - 10; y += 26, k++) {
    arc(m, 10.5, 12.6, y, y + 1.6, 0, TAU, k % 4 ? 'dark' : 'copper', k % 4 ? 'dark' : 'copper');
    if (k % 4 === 0) for (const a of [150, 210]) {
      const c = Math.cos(a * D), s = Math.sin(a * D), t = toWall(0, 0, c, s) + 2;
      rod(m, [12.6 * c, y + .8, 12.6 * s], [t * c, y + .8, t * s], .8, 'dark');
    }
  }
  for (const a of [45, 135, 225, 315]) { const [x, z] = xz(a, 11.8); lengths(Y0 - 10, Y1, (y, b) => box(m, 1, b - y, 1, x, (y + b) / 2, z, 'dark')); }

  // Tube-car tracks: a guideway beam on the wall side of each, hoops round the car's path, and brackets from the beam
  // into the rock.

  for (const z of [TZ, -TZ]) {
    const wx = BX + Math.sqrt(R * R - z * z) + 2;
    lengths(Y0 - 10, Y1, (y, b) => box(m, 1.8, b - y, 1.8, TX + 4.2, (y + b) / 2, z, 'dark'));
    for (let y = Y0 + 60; y < Y1 - 50; y += 50) {
      m.put('plain', new THREE.TorusGeometry(5, .45, 6, 24).rotateX(Math.PI / 2).translate(TX, y + .8, z));
      box(m, wx - TX - 5.1, 1.6, 1.4, (TX + 5.1 + wx) / 2, y + .8, z, 'dark');
    }
  }

  // He-3 conveyor: a back plate against the wall and two rails the canisters ride.

  const ha = Math.atan2(HE[1], HE[0] - BX), hc = Math.cos(ha), hs = Math.sin(ha);
  lengths(Y0 - 10, Y1, (y, b) => {
    const h = b - y, ym = (y + b) / 2;
    box(m, 1.4, h, 11, HE[0] + 4.4 * hc, ym, HE[1] + 4.4 * hs, 'plain', -ha);
    for (const k of [-1, 1]) box(m, 1, h, 1, HE[0] + 2.8 * hc - hs * 2.6 * k, ym, HE[1] + 2.8 * hs + hc * 2.6 * k, 'dark');
  });

  // Stations at both ends: 60 m of lined bore with lit galleries, and a deck beside the tracks whose walking face
  // looks toward -y, residents' up. Cars stop at C0 and C1 with their doors at the deck. Linings leave a gap for the
  // conveyor.

  const g0 = (ha / D + 14) * D, g1 = (ha / D + 346) * D;
  for (const [c, y0, y1] of [[C0, Y0 - 10, Y0 + 50], [C1, Y1 - 60, Y1]]) into(m, BX, 0, q => {
    arc(q, R - 3, R + 3, y0, y1, g0, g1, 'band', 'plain');
    arc(q, 26, R - 3, c + 2, c + 3.8, -40 * D, 40 * D, 'plain', 'plain');
    arc(q, 26, 27.2, c + 1.85, c + 2, -40 * D, 40 * D, 'hazard', 'hazard');
  });

  // Mid-bore gallery: a lined ring with a catwalk at its +y edge, posts and a rail toward -y.

  into(m, BX, 0, q => {
    arc(q, R - 3, R + 3, GALLERY - 8, GALLERY + 8, g0, g1, 'band', 'plain');
    arc(q, R - 7, R - 3, GALLERY + 6, GALLERY + 7.6, g0, g1, 'plain', 'plain');
    arc(q, R - 7, R - 5.8, GALLERY + 5.85, GALLERY + 6, g0, g1, 'hazard', 'hazard');
    arc(q, R - 6.8, R - 6.2, GALLERY - 3.6, GALLERY - 2.8, g0, g1, 'dark', 'dark');
  });
  for (let a = ha / D + 22; a < ha / D + 340; a += 18) { const [x, z] = bc(a, R - 6.5); rod(m, [x, GALLERY + 6, z], [x, GALLERY - 3.6, z], .35, 'dark'); }

  // The launch line's mouths in the end caps.

  for (const [y0, y1] of [[Y0 - 10, Y0 - 9.4], [Y1 - .6, Y1]]) {
    arc(m, 0, 15, y0, y1, 0, TAU, 'dark', 'dark');
    arc(m, 15, 18, y0 - 1.5, y1 + 1.5, 0, TAU, 'hazard', 'dark');
  }

  // ---------- lamps ----------

  // [x, z, y, color, power]. Wall lamps alternate sides every 45 m and stand 4 m off the rock on a bracket.

  const lamps = [], WARM = [1.6, 1.3, .9];
  for (let y = Y0 + 70, k = 0; y < Y1 - 80; y += 45, k++) {
    const a = k % 2 ? 315 : 135, [x, z] = bc(a, R - 4), [wx, wz] = bc(a, R + 1);
    lamps.push([x, z, y, WARM, 5]);
    rod(m, [x, y, z], [wx, y, wz], .3, 'dark');
    box(m, 1.1, 1.1, 1.1, x, y, z, 'warm');
  }
  for (let y = Y0 + 40.8; y < Y1 - 10; y += 104) lamps.push([0, 13.4, y, [.5, .9, 2], .8]);
  for (const y of [Y0 + 30, Y1 - 30]) for (let a = ha / D + 30; a < ha / D + 340; a += 22) lamps.push([...bc(a, R - 3.6), y, [2.2, 1.8, 1.2], 1.5]);
  for (let a = ha / D + 30; a < ha / D + 340; a += 20) lamps.push([...bc(a, R - 3.6), GALLERY - 4, [2.4, 2.1, 1.6], 1.5]);
  const L0 = G.slot(lamps.length), _v = new THREE.Vector3();
  const lampsOn = on => lamps.forEach(([x, z, y, c], i) => on ? G.set(L0 + i, _v.set(x, y, z), c[0], c[1], c[2], 2, 1.2, .3) : G.off(L0 + i));
  lampsOn(false);

  // Lamp light at a point with unit normal n: each lamp within 150 m in y adds power · color · cos / (1 + (d / fall)²),
  // faded to nothing at 5 · fall.

  // A lamp past 5 · fall adds nothing, so the loop skips it before the square root.

  const byY = lamps.map(([x, z, y, c, p]) => [y, x, z, c, p]).sort((a, b) => a[0] - b[0]), lit = [0, 0, 0];
  function light(px, py, pz, nx, ny, nz, fall) {
    lit[0] = lit[1] = lit[2] = 0;
    let lo = 0, hi = byY.length;
    while (lo < hi) { const md = (lo + hi) >> 1; if (byY[md][0] < py - 150) lo = md + 1; else hi = md; }
    const reach = (5 * fall) ** 2;
    for (let k = lo; k < byY.length && byY[k][0] < py + 150; k++) {
      const L = byY[k], dx = L[1] - px, dy = L[0] - py, dz = L[2] - pz;
      if (dx * dx + dy * dy + dz * dz >= reach) continue;
      const c = L[3], d = Math.hypot(dx, dy, dz) || 1;
      const f = L[4] * Math.max(0, (dx * nx + dy * ny + dz * nz) / d) / (1 + (d / fall) ** 2) * Math.max(0, 1 - d / (5 * fall)) ** 2;
      lit[0] += c[0] * f; lit[1] += c[1] * f; lit[2] += c[2] * f;
    }
    return lit;
  }

  // The steel's glow: its paint's color times the light, capped.

  const geo = m.bake(), pos = geo.attributes.position.array, nor = geo.attributes.normal.array, col = geo.attributes.color, glo = geo.attributes.aGlow, win = geo.attributes.aWin;
  const G3 = glo.array, W1 = win.array;
  for (let i = 0; i < glo.count; i++) {
    if (i % 40000 === 0) await ctx.idle?.();
    if (G3[i * 3] + G3[i * 3 + 1] + G3[i * 3 + 2] > 0 || W1[i] > 0) continue;
    const [r, g, b] = light(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2], 30), f = Math.min((r + g + b) * .04, .5);
    glo.setXYZ(i, col.getX(i) * f, col.getY(i) * f * .95, col.getZ(i) * f * .88);
  }
  const shaftMesh = new THREE.Mesh(geo, mat);
  shaftMesh.name = 'core steel';

  // ---------- the wall: rough rock in the rock's section shader ----------

  // Smooth value noise, wrapped every `wrap` cells in u. The wall's radius takes two octaves of it.

  const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (u, v, wrap) => {
    const i = Math.floor(u), j = Math.floor(v), su = ease(u - i), sv = ease(v - j), h = (a, b) => hash(a % wrap, b);
    return (h(i, j) * (1 - su) + h(i + 1, j) * su) * (1 - sv) + (h(i, j + 1) * (1 - su) + h(i + 1, j + 1) * su) * sv;
  };
  const radius = (a, y) => R + 2 * (2 * noise(a / TAU * 16, y / 13, 16) - 1) + (2 * noise(a / TAU * 44, y / 4.6, 44) - 1);

  // A tube facing in, rings every 4 m and NA columns round, plus flat caps at both ends that face in. aUv runs round
  // and along the bore, so the section shader's texture has no seams but one, behind the tracks. The caps are square
  // and span the cut, so the bore closes the cut on every side.

  const NA = 56, ys = [], P = [], UV = [], idx = [];
  for (let y = Y0 - 10; y < Y1; y += 4) ys.push(y);
  ys.push(Y1);
  ys.forEach((y, j) => {
    for (let i = 0; i <= NA; i++) {
      const a = i / NA * TAU, r = radius(a, y), k = j * (NA + 1) + i;
      P.push(BX + r * Math.cos(a), y, r * Math.sin(a));
      UV.push(a * R, y);
      if (j && i < NA) { const b = k - NA - 1; idx.push(b, b + 1, k, b + 1, k + 1, k); }
    }
  });
  const tube = P.length / 3, E = R + ROUGH + 1;
  for (const [y, up] of [[Y0 - 10, true], [Y1, false]]) {
    const n0 = P.length / 3, cells = Math.ceil(2 * E / 4);
    for (let j = 0; j <= cells; j++) for (let i = 0; i <= cells; i++) { const x = BX - E + i * 4, z = -E + j * 4; P.push(x, y, z); UV.push(x, z); }
    for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
      const a = n0 + j * (cells + 1) + i, b = a + 1, c = a + cells + 1, d = c + 1;
      idx.push(...(up ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
    }
  }
  const wall = new THREE.BufferGeometry();
  wall.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  wall.setAttribute('aUv', new THREE.Float32BufferAttribute(UV, 2));
  wall.setIndex(idx);
  wall.computeVertexNormals();

  // The seam's two columns share one normal. Depth stays deep, so the shader adds no surface dust.

  const wn = wall.attributes.normal, n = new THREE.Vector3(), q = new THREE.Vector3();
  for (let j = 0; j < ys.length; j++) {
    const a = j * (NA + 1), b = a + NA;
    n.fromBufferAttribute(wn, a).add(q.fromBufferAttribute(wn, b)).normalize();
    wn.setXYZ(a, n.x, n.y, n.z); wn.setXYZ(b, n.x, n.y, n.z);
  }
  const count = P.length / 3, glow = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    if (i % 40000 === 0) await ctx.idle?.();
    glow.set(light(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], wn.getX(i), wn.getY(i), wn.getZ(i), 12), i * 3);
  }
  wall.setAttribute('aLight', new THREE.BufferAttribute(glow, 3));
  wall.setAttribute('aDepth', new THREE.BufferAttribute(new Float32Array(count).fill(400), 1));

  // The section shader, given the baked light and the bore's own texture coordinates. The eye's light stays dim and
  // falls off at a glancing angle, so the lamps carry the bore and the relief shows. Ice veins stay faint.

  const swap = (src, pairs) => pairs.reduce((s, [a, b]) => { if (!s.includes(a)) throw new Error(`core: section shader lacks ${a}`); return s.replace(a, b); }, src);
  const wallMat = new THREE.ShaderMaterial({
    name: 'core wall', uniforms: { uDetail: rock.section().uniforms.uDetail }, side: THREE.DoubleSide,
    vertexShader: swap(sectionVertex, [['void main() {', 'attribute vec3 aLight;\nattribute vec2 aUv;\nvarying vec3 vLight;\nvarying vec2 vUv;\nvoid main() {\n  vLight = aLight;\n  vUv = aUv;']]),
    fragmentShader: swap(sectionFragment, [
      ['void main() {', 'varying vec3 vLight;\nvarying vec2 vUv;\nvoid main() {'],
      ['vec2 uv = a.x > .5 ? vPos.zy : a.y > .5 ? vPos.xz : vPos.xy;', 'vec2 uv = vUv;'],
      ['vec3(.3, .36, .4)', 'vec3(.09, .1, .11)'],
      ['float lit = .55 + .45 *', 'float lit = .2 + .8 *'],
      ['col *= lit *', 'col *= min(vLight, vec3(6.)) + .35 * lit *'],
    ]),
  });
  const wallMesh = new THREE.Mesh(wall, wallMat);
  wallMesh.name = 'core wall';
  for (const o of [shaftMesh, wallMesh]) { o.userData.casts = false; o.frustumCulled = false; ctx.group.add(o); }

  // ---------- the cut and the card ----------

  // The cut fits round the bore with room for its relief, from behind one cap to behind the other. The card's pivot
  // sits in the bore past the launch line. Its camera stands beside the line, 290 m short of the gallery, and looks
  // up the bore.

  const cut = new THREE.Box3(new THREE.Vector3(BX - R - 4, Y0 - 14, -R - 4), new THREE.Vector3(BX + R + 4, Y1 + 2, R + 4));

  // The bore's wall and caps enclose the cut, so the rock builds no section walls for it.

  cut.walls = false;
  const view = { dist: 170, pol: Math.PI - .2, az: Math.PI / 2 };
  const at = new THREE.Vector3(BX, 640, -6);
  const normal = new THREE.Vector3(Math.sin(view.pol) * Math.cos(view.az), Math.cos(view.pol), Math.sin(view.pol) * Math.sin(view.az));

  // The bore shows only while the rock is cut open at this box. The explorer opens cuts through rock.cut, so this
  // wraps it; castle.js has no hook for open cuts.

  let open = false, shown = false;
  const cutRock = rock.cut;
  rock.cut = boxes => { open = boxes.includes(cut); return cutRock(boxes); };

  // ---------- movers: tube-cars, canisters and the pod, shown with the bore ----------

  const cars = new THREE.InstancedMesh(kit.car, mat, 4), cans = new THREE.InstancedMesh(kit.can, mat, 20), pod = new THREE.InstancedMesh(kit.pod, mat, PODS);
  const movers = new THREE.Group();
  movers.name = 'core movers';
  for (const o of [cars, cans, pod]) { o.frustumCulled = false; o.userData.moves = true; o.userData.casts = false; movers.add(o); }
  ctx.group.add(movers);
  movers.visible = shaftMesh.visible = wallMesh.visible = false;

  // The Beanstalk's warm step draws these once while hidden, so the first open does not upload them.

  for (const o of [movers, shaftMesh, wallMesh]) o.userData.warm = true;
  const carLamp = G.slot(4), podLamp = G.slot(3 * PODS);

  // Nose up or down, roof toward the launch line, so the skid faces the guideway beam both ways.

  const UP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
  const DN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, -1, 0).normalize(), Math.PI);
  const M = new THREE.Matrix4(), V = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), S0 = new THREE.Vector3(0, 0, 0);
  const ux = TX, uz = TZ, dx = TX, dz = -TZ, [hx, hz] = HE;

  function update(t) {
    const on = open;
    if (on !== shown) {
      shown = on;
      movers.visible = shaftMesh.visible = wallMesh.visible = on;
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
      cars.setMatrixAt(k, M.compose(V.set(x, y, z), q, S1));
      G.set(carLamp + k, V, 2.2, 1.6, .9, 3, 1.4, .3);
    }
    cars.instanceMatrix.needsUpdate = true;

    const span = len - 40;
    for (let k = 0; k < 20; k++) {
      const y = Y1 - 20 - ((t * 9 + k * span / 20) % span);
      cans.setMatrixAt(k, M.compose(V.set(hx, y, hz), DN, S1));
    }
    cans.instanceMatrix.needsUpdate = true;

    // Slingshot pods: switched in from the terminal's heavy track at speed, they coast up the line and leave the
    // bore as the bowl's rings fire.

    const next = (((SYNC - t) % LAUNCH) + LAUNCH) % LAUNCH;
    for (let k = 0; k < PODS; k++) {
      const y = EXIT - SPEED * (next + k * LAUNCH);
      if (y > Y0 - 60) {
        pod.setMatrixAt(k, M.compose(V.set(0, y, 0), UP, S1));
        for (let i = 0; i < 3; i++) G.set(podLamp + k * 3 + i, _v.set(0, y - 12 - i * 9, 0), .5, .9, 2.2, 4 - i, 1.6, .4);
      } else {
        pod.setMatrixAt(k, M.compose(V.set(0, Y0, 0), UP, S0));
        for (let i = 0; i < 3; i++) G.off(podLamp + k * 3 + i);
      }
    }
    pod.instanceMatrix.needsUpdate = true;
  }

  return { box: cut, at, normal, view, update };
}
