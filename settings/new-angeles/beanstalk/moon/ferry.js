// The Moon ferry: a broad, flat-bellied ship with a glazed bow, two decks of windows, swept wings that shed the drive's
// heat, and one wide slot for an engine. It flies nose first, brakes tail first and lands on its tail in a cradle.
// Its shape, colors and markings are INVENTED.
//
// Ship frame, as in castle/port/ships.js: +z is the nose, +y the back. The docking collar ends at z = NOSE.

import { NOSE, builder, tube } from '../castle/port/ships.js';

const CHALK = [.78, .77, .73], BELLY = [.13, .14, .16], SLATE = [.27, .29, .32], ORANGE = [.92, .36, .08], WARM = [1, .74, .42], COOL = [.7, .88, 1];

// The hull's cross sections from nose to tail: z, half width, half height, middle's height, squareness.

const HULL = [[45, 4.4, 3.3, -.9, 2.1], [40, 8.6, 5.2, -.8, 2.5], [32, 12, 7.1, -.2, 2.9], [18, 14.6, 8.7, .4, 3.3], [0, 16, 9, .6, 3.6], [-20, 17, 8.2, .5, 3.7], [-38, 16.8, 6.6, .2, 3.8], [-48, 15.6, 5, 0, 3.8]];

// Where the drive's light leaves the ship, and how wide and high it is.

export const DRIVE = { z: -51, w: 27, h: 6.5 };

// The work lamps under the ship: x, y, z, strength and reach.

const WORK = [[-34, -26, -44, 1.1, 30], [30, -30, -20, .5, 30], [0, -24, 34, .6, 20]];

export function ferryShip(THREE) {
  const b = builder(THREE), T = (...a) => tube(THREE, ...a), box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

  function section(z) {
    let i = 0;
    while (i < HULL.length - 2 && z < HULL[i + 1][0]) i++;
    const P = HULL[Math.max(0, i - 1)], A = HULL[i], B = HULL[i + 1], Q = HULL[Math.min(HULL.length - 1, i + 2)], u = Math.min(1, Math.max(0, (A[0] - z) / (A[0] - B[0])));
    return A.map((a, k) => a + .5 * u * (B[k] - P[k] + u * (2 * P[k] - 5 * a + 4 * B[k] - Q[k] + u * (3 * (a - B[k]) + Q[k] - P[k]))));
  }
  function skin(z, a, out = 0) {
    const [, w, h, y, n] = section(z), c = Math.cos(a), s = Math.sin(a), p = 2 / n;
    return [(w + out) * Math.sign(c) * Math.abs(c) ** p, y + (h + out) * Math.sign(s) * Math.abs(s) ** p, z];
  }

  // A patch of the hull's skin from z0 to z1 and from angle a0 to a1, lifted by out.

  function patch(z0, z1, a0, a1, nz, na, out, color, glow = 0) {
    const pos = [], nor = [], idx = [], e = .02;
    for (let i = 0; i <= nz; i++) for (let j = 0; j <= na; j++) {
      const z = z0 + (z1 - z0) * i / nz, a = a0 + (a1 - a0) * j / na, p = skin(z, a, out), q = skin(z + .2, a, out), r = skin(z, a + e, out), t = skin(z, a - e, out);
      const u = [q[0] - p[0], q[1] - p[1], .2], v = [r[0] - t[0], r[1] - t[1], 0];
      const n = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], l = Math.hypot(...n) || 1;
      pos.push(...p); nor.push(n[0] / l, n[1] / l, n[2] / l);
    }
    for (let i = 0; i < nz; i++) for (let j = 0; j < na; j++) { const k = i * (na + 1) + j; idx.push(k, k + na + 1, k + 1, k + 1, k + na + 1, k + na + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    b.add(g, color, glow);
  }
  const PI = Math.PI;

  // The skin: chalk above, a dark heat-worn belly, and orange bands. Slate strips part the plates.

  patch(45, -48, -.18, PI + .18, 46, 34, 0, CHALK);
  patch(45, -48, PI + .18, 2 * PI - .18, 40, 16, 0, BELLY);
  for (const [z, w, c] of [[21, 1.5, ORANGE], [18.8, .5, ORANGE], [-22, .3, SLATE], [6, .3, SLATE], [-8, .3, SLATE], [-36, .3, SLATE], [31, .3, SLATE]]) patch(z, z - w, -.18, PI + .18, 1, 34, .06, c);
  b.add(new THREE.SphereGeometry(1, 20, 10).scale(4.4, 3.3, 1.6).translate(0, -.9, 45), CHALK);
  b.add(T(3.4, 3.4, 44, NOSE, 0, -.9, 20), SLATE);
  b.add(T(3.7, 3.7, 46.9, 47.5, 0, -.9, 20), ORANGE);

  // The belly: seams, heat tiles, two cargo hatches, a docking hatch, thruster panels and the number of the ship's class.
  // under lays a sheet on it between two z and two x, seen from below. x may be a function of z, low is the surface.

  const keel = (x, z) => { const [, w, h, y, n] = section(z); return y - h * Math.max(0, 1 - Math.min(1, Math.abs(x) / w) ** n) ** (1 / n); };
  function under(z0, z1, x0, x1, nz, nx, out, color, glow = 0, low = keel) {
    const pos = [], nor = [], idx = [], f = (x, z) => (typeof x === 'function' ? x(z) : x);
    for (let i = 0; i <= nz; i++) for (let j = 0; j <= nx; j++) {
      const z = z0 + (z1 - z0) * i / nz, a = f(x0, z), x = a + (f(x1, z) - a) * j / nx, dx = (low(x + .1, z) - low(x - .1, z)) / .2, dz = (low(x, z + .1) - low(x, z - .1)) / .2, l = Math.hypot(dx, 1, dz);
      pos.push(x + dx / l * out, low(x, z) - out / l, z + dz / l * out); nor.push(dx / l, -1 / l, dz / l);
    }
    for (let i = 0; i < nz; i++) for (let j = 0; j < nx; j++) { const k = i * (nx + 1) + j; idx.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    b.add(g, color, glow);
  }
  patch(21, 19.5, PI + .18, 2 * PI - .18, 1, 16, .1, ORANGE);
  for (const z of [35, 8.8, -9.4, -30, -42]) patch(z, z - .35, PI + .18, 2 * PI - .18, 1, 14, .1, SLATE);
  for (const s of [-1, 1]) under(29, -47, s * 8.2 - .16, s * 8.2 + .16, 9, 1, .12, SLATE);
  const HEAT = [[.085, .09, .105], [.17, .175, .19], [.21, .2, .2]];
  for (const [z, d, x, w] of [[34, 5.6, 0, 7], [7.6, 7.6, 11.3, 5], [-1, 7.4, 11.4, 5.2], [-10.8, 8.8, 11.6, 5.4], [-20.6, 8.4, 11.6, 5.4], [-31, 4.6, 11.4, 4.8], [-31, 4.8, 3.9, 7], [-36.6, 4.8, 3.9, 7]]) for (const s of x ? [-1, 1] : [0]) under(z, z - d, s * x - w / 2, s * x + w / 2, 1, 2, .07, HEAT[Math.round(z * z + s + 9) % 3]);
  for (const [z, d] of [[7, 14.6], [-11, 17.4]]) {
    under(z, z - d, -6.6, 6.6, 2, 2, .1, ORANGE); under(z - .5, z - d + .5, -6.1, 6.1, 2, 2, .2, [.075, .08, .09]);
    for (const s of [-1, 1]) under(z - 1.1, z - d + 1.1, s * 2.9 - 2.6, s * 2.9 + 2.6, 2, 1, .3, [.2, .205, .22]);
    for (let k = 0; k < 6; k++) for (const s of [-1, 1]) { const q = z - 1.6 - k * (d - 4) / 5; under(q, q - .8, s * 7.35 - .22, s * 7.35 + .22, 1, 1, .2, WARM, 1.7); }
  }
  for (const [r, h, c] of [[3.1, .5, ORANGE], [2.7, .75, SLATE], [1.6, .95, HEAT[0]]]) b.add(new THREE.CylinderGeometry(r, r, h, 18).rotateX(-.12).translate(0, keel(0, 25) - h / 2 + .3, 25), c);
  for (const s of [-1, 1]) for (const [x, z] of [[8.6, 16.6], [12, -43]]) { under(z, z - 3.4, s * x - 1.7, s * x + 1.7, 1, 1, .12, SLATE); for (const k of [.4, 1.9]) under(z - k, z - k - 1.1, s * x - 1.1, s * x + 1.1, 1, 1, .2, [.03, .03, .035]); }
  for (const [x, z, w, h] of [[-3.2, 18.4, 4.4, 1.2], [-1.6, 17.2, 1.2, 2.2], [-3.2, 15, 4.4, 1.2], [-4.8, 13.8, 1.2, 2.4], [-3.2, 11.4, 4.4, 1.2], [3.2, 18.4, 4.4, 1.2], [4.8, 17.2, 1.2, 7]]) under(z, z - h, x - w / 2, x + w / 2, 1, 1, .12, CHALK);

  // The glazed bow: a dark band round the nose with lit bays, the flight deck over it, and two window decks aft.

  patch(41, 36.4, .12, PI - .12, 4, 26, .08, [.03, .035, .045]);
  for (let k = 0; k < 13; k++) { const a = .2 + k * (PI - .4) / 13; patch(40.4, 37, a, a + .15, 1, 2, .16, k > 4 && k < 8 ? COOL : WARM, k > 4 && k < 8 ? 1 : 1.5); }
  for (const side of [0, 1]) for (const [lo, hi, from] of [[.06, .15, 30], [.34, .44, 27]]) {
    const at = a => (side ? PI - a : a);
    patch(from + 1, -31, Math.min(at(lo - .03), at(hi + .03)), Math.max(at(lo - .03), at(hi + .03)), 26, 2, .05, [.05, .055, .065]);
    for (let z = from, i = 0; z > -30; z -= 2.5, i++) if ((i * 7 + side * 3 + (lo > .2 ? 2 : 0)) % 9) patch(z, z - 1.65, Math.min(at(lo), at(hi)), Math.max(at(lo), at(hi)), 1, 1, .12, (i * 5) % 11 ? WARM : COOL, 1.7);
  }

  // The back: a raised spine with the cargo doors, a dish and the fin's root.

  b.add(box(9, 3.4, 44, 0, 9.4, -10), SLATE);
  for (let k = 0; k < 6; k++) b.add(box(8, .5, 6, 0, 11.2, 8 - k * 7), k % 2 ? [.62, .61, .58] : CHALK);
  b.add(box(1.4, .6, 42, 5.2, 10.9, -10), ORANGE);
  for (const s of [1, -1]) b.add(box(1, .25, 30, s * 2.6, 11.6, -8), WARM, .7);

  // The wings are the radiators: swept, dark, with ribs that glow dull red toward the drive. Their tips turn up.

  const slab = (list, y0, y1, thick, color, glow = 0) => {
    const area = list.reduce((a, [x, z], i) => { const [p, q] = list[(i + 1) % list.length]; return a + x * q - p * z; }, 0), pts = area > 0 ? list.slice().reverse() : list;
    const g = new THREE.BufferGeometry(), v = [], top = pts.map(([x, z, u]) => [x, y0 + (y1 - y0) * u + thick * (1 - u * .6) / 2, z]), low = pts.map(([x, z, u]) => [x, y0 + (y1 - y0) * u - thick * (1 - u * .6) / 2, z]), n = pts.length;
    const tri = (...q) => q.forEach(p => v.push(...p));
    for (let i = 1; i < n - 1; i++) { tri(top[0], top[i], top[i + 1]); tri(low[0], low[i + 1], low[i]); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(top[i], low[i], low[j]); tri(top[i], low[j], top[j]); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    b.add(g, color, glow);
  };
  for (const s of [1, -1]) {
    const P = pts => pts.map(([x, z, u]) => [s * x, z, u]);
    slab(P([[13, 20, 0], [13, -46, 0], [36, -43, 1], [36, -29, 1], [22, 2, .35]]), -1.4, .4, 2.6, SLATE);
    slab(P([[13.4, 21, 0], [22.2, 2.6, .35], [36.4, -28.4, 1], [36.4, -30, 1], [22, .4, .35], [13.4, 18.6, 0]]), -1.35, .42, 3, CHALK);
    for (let k = 0; k < 9; k++) { const x = 18.5 + k * 1.9, z0 = 2 - (x - 22) * 2.2 - 3.4, u = (x - 13) / 23, y = -1.4 + 1.8 * u + 1.3 * (1 - .6 * u) + .06; b.add(box(.5, .5, Math.max(4, z0 + 43), s * x, y, (z0 - 43) / 2), [.5, .12, .05], .55); }
    b.add(box(3.4, 1.1, 30, s * 17.4, -.4, -26), ORANGE);

    // Below them run seams, an orange front edge and one row of lamps.

    const low = x => -2.7 + 2.58 * (Math.abs(x) - 13) / 23, front = z => (z > 2 ? 13 + (20 - z) / 2 : 22 + (2 - z) / 2.214), edge = k => z => s * (front(z) - k);
    under(6, -28, s > 0 ? edge(2.9) : edge(1.2), s > 0 ? edge(1.2) : edge(2.9), 4, 1, .24, ORANGE, 0, low);
    for (const x of [21, 27, 33]) under(2 - (x - 22) * 2.214 - 5, -42, s * x - .16, s * x + .16, 1, 1, .22, [.12, .125, .14], 0, low);
    for (const z of [-13, -34]) { const x1 = Math.min(35.6, front(z) - 3); under(z, z - .32, Math.min(s * 17, s * x1), Math.max(s * 17, s * x1), 1, 1, .22, [.12, .125, .14], 0, low); }
    for (let x = 18.6; x < 35; x += 2.4) under(-37, -37.5, s * x - .5, s * x + .5, 1, 1, .24, WARM, 1.7, low);
    const fin = new THREE.BoxGeometry(.9, 15, 13).translate(0, 7.5, 0), p = fin.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 7) p.setZ(i, p.getZ(i) * .5 - 5.5);
    fin.computeVertexNormals();
    b.add(fin.rotateZ(-s * .34).translate(s * 35.8, -.2, -35.5), CHALK);
    b.add(new THREE.BoxGeometry(1.1, 1.3, 6).translate(0, 14.6, -5.5).rotateZ(-s * .34).translate(s * 35.8, -.2, -35.5), ORANGE);
    b.add(box(1.3, 1.3, 1.3, s * 37.4, 6, -38), s < 0 ? [1, .16, .1] : [.2, 1, .35], 4);

    // Thruster blocks at the bow and stern, and the arms that rest in a cradle.

    for (const z of [27, -40]) { b.add(box(2.6, 2.6, 4, s * (z > 0 ? 12.6 : 17), z > 0 ? 3.4 : 3, z), SLATE); b.add(box(1.4, 1.4, 1.2, s * (z > 0 ? 13.8 : 18.2), z > 0 ? 3.4 : 3, z), [.05, .05, .06]); }
    for (const z of [-30, -44]) { const [, , hh, mid] = section(z); b.add(box(4.6, 2.2, 4.6, s * 11, mid - hh + .7, z), SLATE); b.add(new THREE.CylinderGeometry(1.3, 1.3, 5, 10).rotateZ(PI / 2).translate(s * 14.4, mid - hh + .7, z), [.5, .5, .5]); }
  }

  // The drive: a wide slot between two lips, with vanes across it and a hot lining.

  const { w, h } = DRIVE;
  for (const s of [1, -1]) { b.add(box(w + 4, 1.6, 9, 0, s * (h / 2 + .6), -51), SLATE); b.add(box(1.8, h + 2.6, 9, s * (w / 2 + 1), 0, -51), SLATE); b.add(box(w + 4.4, .5, 1, 0, s * (h / 2 + 1.5), -54.6), ORANGE); }
  b.add(box(w, h, .6, 0, 0, -48.4), [.45, .68, 1], .9);
  for (let k = 0; k < 8; k++) b.add(box(.5, h, 5, -w / 2 + (k + .5) * w / 8, 0, -51.4), [.18, .2, .24]);
  b.add(box(1.3, 1.3, 1.3, 0, 12.4, -30), [1, 1, 1], 3);

  // The ship's own work lamps shine on its belly. Their light is baked into the glow, so a ferry has it in flight and at
  // the port. userData.lamp keeps the glow of each part without it.

  const g = b.geo(), pos = g.attributes.position, nor = g.attributes.normal, glow = g.attributes.glow;
  g.userData.lamp = glow.array.slice();
  for (let i = 0; i < pos.count; i++) if (glow.getX(i) < .3) {
    let e = glow.getX(i);
    for (const [x, y, z, k, r] of WORK) { const p = x - pos.getX(i), q = y - pos.getY(i), t = z - pos.getZ(i), d = Math.hypot(p, q, t) || 1; e += k * Math.max(0, (p * nor.getX(i) + q * nor.getY(i) + t * nor.getZ(i)) / d) / (1 + (d / r) ** 2); }
    glow.setX(i, e);
  }
  return g;
}
