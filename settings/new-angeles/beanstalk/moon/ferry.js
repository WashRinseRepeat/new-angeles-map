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

// number is the two digits on the belly. Ships of every number have the same parts in the same order.

const DIGITS = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];
const SEGMENTS = { a: [0, 18.4, 4.4, 1.2], b: [1.6, 17.2, 1.2, 2.8], c: [1.6, 14.4, 1.2, 3], d: [0, 11.4, 4.4, 1.2], e: [-1.6, 13.8, 1.2, 2.4], f: [-1.6, 17.2, 1.2, 2.2], g: [-.6, 15, 3.2, 1.2] };

export function ferryShip(THREE, number = 27) {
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
  for (const [cx, n] of [[-3.2, Math.floor(number / 10)], [3.2, number % 10]]) for (const [k, [dx, z, w, h]] of Object.entries(SEGMENTS)) { const on = DIGITS[n].includes(k); under(z, z - h, cx + dx - w / 2, cx + dx + w / 2, 1, 1, on ? .12 : .05, on ? CHALK : BELLY); }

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

  // The drive: a wide slot between two lips, with vanes across it and a hot lining. The lips are
  // cut into small faces, so the burn's light runs smoothly over them.

  const { w, h } = DRIVE;
  for (const s of [1, -1]) { b.add(new THREE.BoxGeometry(w + 4, 1.6, 9, 8, 1, 3).translate(0, s * (h / 2 + .6), -51), SLATE); b.add(new THREE.BoxGeometry(1.8, h + 2.6, 9, 1, 2, 3).translate(s * (w / 2 + 1), 0, -51), SLATE); b.add(box(w + 4.4, .5, 1, 0, s * (h / 2 + 1.5), -54.6), ORANGE); }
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

// ---------- the burn ----------

// The drive's fire and the attitude thrusters, in two draws. The plume is a volume marched inside a box. It has two looks,
// and uBrake blends them. Speeding up it is a clean jet: a white core, a blue cone that frays to violet and shock diamonds
// in a hard burn. Braking, the ship flies into its own exhaust. The flow stops the jet a short way out and turns it back,
// so a cloud in the jet's own blue and violet stands BEHIND meters off the tail and spills forward along the hull. Both
// keep a nearly still outline. Their life is in the light: a flicker, pulses that run down the core, and sparks. The
// other draw holds the flare on the nozzle, SPARKS sparks and a puff for each thruster. Colors and shapes are INVENTED.

const JETS = [[27, 13.9, 3.4], [-40, 18.4, 3]], LONG = 250, WIDE = 34, TALL = 26, BEHIND = 20, SPARKS = 20;

export function burn(THREE) {
  const uniforms = { uK: { value: 0 }, uForm: { value: 0 }, uHeat: { value: 0 }, uSpark: { value: 0 }, uT: { value: 0 }, uEye: { value: new THREE.Vector3() }, uTurn: { value: new THREE.Vector3() }, uBrake: { value: 0 }, uMid: { value: new THREE.Vector3(0, 0, DRIVE.z - 2 - LONG / 2) }, uHalf: { value: new THREE.Vector3(WIDE, TALL, LONG / 2) }, uFloor: { value: 1e6 }, uPx: { value: 0 } };
  const opts = { uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const zone = new THREE.BoxGeometry(2, 2, 2);
  const plume = new THREE.Mesh(zone, new THREE.ShaderMaterial({
    ...opts, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec3 vP; uniform vec3 uMid, uHalf; void main() { vP = uMid + position * uHalf; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.); }',
    fragmentShader: `varying vec3 vP; uniform float uK, uForm, uT, uFloor, uBrake; uniform vec3 uEye, uMid, uHalf;
      const float Z0 = ${(DRIVE.z - 2).toFixed(1)};

      // How far a ray from o runs before it enters the box from lo to hi.

      float block(vec3 o, vec3 inv, vec3 lo, vec3 hi) {
        vec3 a = (lo - o) * inv, b = (hi - o) * inv, n = min(a, b), f = max(a, b);
        float t = max(max(max(n.x, n.y), n.z), 0.);
        return min(min(f.x, f.y), f.z) > t ? t : 1e5;
      }

      // Cuts the stretch t of a ray to the side of a plane where dot(n, p) < c.

      void cut(vec3 o, vec3 d, vec3 n, float c, inout vec2 t) {
        float a = dot(n, d), b = c - dot(n, o);
        if (a < 0.) t.x = max(t.x, b / a); else t.y = min(t.y, b / max(a, 1e-5));
      }

      // How far a ray runs before it meets the hull aft of z = 8, as a rounded beam that thins toward the tail.

      float body(vec3 o, vec3 d) {
        vec2 t = vec2(0., 1e5);
        cut(o, d, vec3(0., 0., 1.), 8., t); cut(o, d, vec3(0., 0., -1.), 48., t);
        cut(o, d, vec3(0., 1., 0.), 9.4, t); cut(o, d, vec3(0., -1., 0.), 8.2, t);
        cut(o, d, vec3(0., 1., -.125), 10.9, t); cut(o, d, vec3(0., -1., -.1), 9.7, t);
        for (float s = -1.; s < 2.; s += 2.) {
          cut(o, d, vec3(s, 0., 0.), 16.2, t);
          cut(o, d, vec3(s * .06, .115, -.012), 1.83, t); cut(o, d, vec3(s * .06, -.115, -.012), 1.77, t);
        }
        return t.y > t.x ? t.x : 1e5;
      }

      // How far a ray runs before it meets the wing or the fin on side s, both as thick as ferryShip draws them.

      float wing(vec3 o, vec3 d, float s) {
        o.x *= s; d.x *= s;
        vec2 t = vec2(0., 1e5), f = t;
        cut(o, d, vec3(-1., 0., 0.), -10., t); cut(o, d, vec3(1., 0., 0.), 36.4, t);
        cut(o, d, vec3(-.038, 1., 0.), -.34, t); cut(o, d, vec3(.116, -1., 0.), 4.36, t);
        cut(o, d, vec3(2.09, 0., 1.), 49., t); cut(o, d, vec3(2.183, 0., 1.), 51.06, t); cut(o, d, vec3(.13, 0., -1.), 47.7, t);
        cut(o, d, vec3(.943, -.333, 0.), 34.3, f); cut(o, d, vec3(-.943, .333, 0.), -33.3, f);
        cut(o, d, vec3(0., 1., 0.), 13.95, f); cut(o, d, vec3(0., -1., 0.), .2, f);
        cut(o, d, vec3(0., .618, 1.), -29.1, f); cut(o, d, vec3(0., -.159, -1.), 42., f);
        return min(t.y > t.x ? t.x : 1e5, f.y > f.x ? f.x : 1e5);
      }
      float churn(vec3 p) { return dot(sin(p), cos(p.yzx * 1.27)) * .5; }

      // The braking fire at p, s meters behind the point where it starts: its light, and how thick it is. The
      // flow stops the jet in a bowl reach meters out, then drags it forward past the wings in thin streamers. grow is the
      // fire's size, 1 at full thrust. The folds drift slowly and light runs outward through them.

      vec4 cloud(vec3 p, float s, float reach, float grow) {
        float r = length(p.xy * vec2(.82, 1.05)) + .01, out_ = max(s, 0.) / reach, wide = 38. * grow;
        if (r > 62. * grow || out_ > 1.5 || s < 14. - 92. * grow) return vec4(0.);
        vec3 n = vec3(p.xy * .115, s * .07 + uT * .12);
        float f = churn(n + churn(n * .6) * .9), g = churn(n * 2.6 + vec3(f * 1.4, -f, uT * .18));
        float w = sqrt(out_ * out_ + r * r / (wide * wide)) + f * .26 + g * .15, lump = smoothstep(-.3, .75, f * .75 + g * .6);
        float body = smoothstep(1.06, .6, w) * smoothstep(-16., 6., s) * (.06 + lump), hot = exp(-r * r / (150. * grow)) * smoothstep(1., .1, out_);

        vec3 light = (mix(vec3(.24, .2, 1.), vec3(.13, .37, 1.), clamp(hot + g * .5 + .3, 0., 1.)) * 1.25 + vec3(.94, .94, 1.) * hot * 2.4) * body;
        light *= 1. + .28 * sin(w * 8. - uT * 15. + f * 2.) * smoothstep(1., .5, w);

        // The streamers thin out and turn violet toward the bow.

        if (s < 34.) {
          float ahead = clamp((14. - s) / (92. * grow), 0., 1.);
          vec2 a = p.xy / r;
          float h = churn(vec3(a * 4.2, s * .022 + uT * .1)), k = churn(vec3(a * 15. + h * 2.2 + f * 1.3, s * .06 + uT * .2 + f));
          float off = (r - (30. - 7. * ahead + 7. * h + 6. * g) * grow) / (8. * grow), streak = smoothstep(.02, .62, h * .4 + k * .8 + f * .5 - ahead * .16) * exp(-off * off) * smoothstep(34., 4., s) * (1. - ahead) * (1. - ahead);
          light += mix(vec3(.13, .36, 1.), vec3(.42, .16, .95), ahead) * streak * (1.7 + .5 * sin(s * .12 + uT * 13. + k * 2.)); body += streak * .4;
        }
        return vec4(light, body) * smoothstep(1., .8, length(p.xy / uHalf.xy));
      }
      void main() {
        vec3 d = normalize(vP - uEye), inv = 1. / (d + vec3(1e-5)), far_ = max((uMid + uHalf - vP) * inv, (uMid - uHalf - vP) * inv);
        float run = max(min(min(far_.x, far_.y), far_.z), 0.);

        // The cloud wraps the tail, so each ray ends where it meets the hull, the spine, the nozzle, a wing or a fin.

        if (uBrake > 0.) {
          run = min(run, min(body(vP, d), min(wing(vP, d, 1.), wing(vP, d, -1.))));
          run = min(run, min(block(vP, inv, vec3(-4.5, 6., -32.), vec3(4.5, 11.1, 12.)), block(vP, inv, vec3(-15.4, -4.6, -55.), vec3(15.4, 4.6, -46.5))));
        }
        float dl = run / 24., jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + step(.001, uBrake) * uT * 37.);
        float len = 34. + 96. * uForm, hard = smoothstep(.62, .95, uForm), beat = 15. + 9. * uForm;
        vec3 sum = vec3(0.), fire = vec3(0.);
        float grow = mix(.25, 1., min(1., uForm / .66)), clear = 1., behind = ${BEHIND.toFixed(1)} * grow, back = Z0 - uMid.z + uHalf.z;
        float reach = mix(88., 50., uBrake) * grow * (1. + .012 * sin(uT * 2.3));
        for (int i = 0; i < 24; i++) {
          vec3 p = vP + d * dl * (float(i) + jit);

          // A short flat jet joins the nozzle to the cloud.

          if (uBrake > 0. && clear > .015) {
            float s = Z0 - p.z;
            vec4 puff = cloud(p, s - behind, reach, grow);
            puff.rgb += vec3(.62, .74, 1.) * exp(-dot(p.xy, p.xy * vec2(.012, .11))) * smoothstep(-1., 3., s) * smoothstep(behind + 16., behind, s) * 1.6;
            puff *= smoothstep(uFloor + 2., uFloor - 12., s);
            fire += puff.rgb * clear; clear *= exp(-puff.a * dl * .055);
          }
          if (uBrake >= 1. || p.z > Z0) continue;
          float s = Z0 - p.z, fray = s / len;

          // The slot's flat jet grows round as it goes. Every shock cell pinches it.

          float cell = fract(s / beat), pinch = 1. - .1 * hard * exp(-s / 80.) * cos(6.2832 * cell);
          vec2 q = p.xy / (vec2(${(DRIVE.w * .47).toFixed(2)} + s * .035, ${(DRIVE.h * .46).toFixed(2)} + s * .062) * pinch);
          float r = dot(q, q), pulse = 1. + .22 * sin(s * .11 - uT * 27.) * exp(-r * 2.), end = smoothstep(uFloor + 2., uFloor - 12., s) * smoothstep(back * .98, back * .3, s);
          float core = exp(-r * 7. - s / (len * .4)), cone = exp(-r * 1.5 - fray) * .6, edge = exp(-r * .55 - fray * .8) * .42;
          float gem = hard * exp(-(cell - .5) * (cell - .5) * 21.2 - r * 5. - s / 85.) * smoothstep(2., 9., s);
          sum += (vec3(1., .96, .9) * (core * .8 + gem * .45) + vec3(.12, .36, 1.) * cone * .26 + vec3(.42, .16, .95) * edge * .06) * end * pulse;
        }
        fire *= dl * uBrake * uK * (1.9 - .9 * uK);
        vec3 c = sum * dl * .13 * uK * (1. - uBrake) + fire * .06;

        // The clean jet only adds light. The cloud is thick, so its near folds hide the far ones and the port.

        gl_FragColor = vec4(2.4 * (1. - exp(-c / 2.4)), .8 * (1. - clear) * min(1., uBrake * uK * 2.));
      }`,
  }));

  // One quad for the flare, SPARKS sparks, then a puff for each side and direction of the four thruster blocks. position
  // is the nozzle, aWay the jet's direction and aTwist the turn that jet gives the ship. A spark has a longer aWay, and
  // its aTwist holds its phase, its runs per second and its number.

  const at = [], way = [], twist = [], uv = [], index = [], quad = (p, w, t) => {
    const k = at.length / 3;
    for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { at.push(...p); way.push(...w); twist.push(...t); uv.push(x, y); }
    index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  quad([0, 0, DRIVE.z - 5], [0, 0, 0], [0, 0, 0]);
  const coin = n => Math.abs(Math.sin(n * 91.3) * 437.585) % 1;
  for (let i = 0; i < SPARKS; i++) quad([0, 0, DRIVE.z - 2], [0, 0, -2], [coin(i + 1), .7 + coin(i + 51) * .8, i]);
  for (const [z, x, y] of JETS) for (const s of [-1, 1]) for (const w of [[s, 0, 0], [0, 1, 0], [0, -1, 0]]) {
    const p = new THREE.Vector3(s * x, y, z), t = p.clone().cross(new THREE.Vector3(...w).negate()).divideScalar(40);
    quad([s * x, y + w[1] * 1.4, z], w, t.toArray());
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list, n] of [['position', at, 3], ['aWay', way, 3], ['aTwist', twist, 3], ['aUv', uv, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
  g.setIndex(index);
  const puffs = new THREE.Mesh(g, new THREE.ShaderMaterial({
    ...opts, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aWay, aTwist; attribute vec2 aUv; varying vec3 vF; uniform vec3 uTurn; uniform float uK, uForm, uBrake, uFloor, uSpark, uT, uPx;
      float coin(float n) { return fract(sin(n * 91.3) * 43758.5453); }
      void main() {
        vec4 v = modelViewMatrix * vec4(position, 1.);
        if (dot(aWay, aWay) < .5) {
          vec2 q = vec2(aUv.x, aUv.y * 2. - 1.);

          // The flare stands clear of the lips, so they never cut it: before them if the slot shows, else behind them.

          vec3 eye = normalize(-v.xyz), from = eye * mat3(modelViewMatrix);
          v.xyz += eye * (1. + dot(abs(from.xy), vec2(15.7, 5.2))) * mix(1., -1., smoothstep(-.1, .1, from.z));
          v.xy += q * (16. + 30. * uForm + 8. * uSpark); v.z += 24. * uSpark;
          vF = vec3(q, -1.);
        } else if (dot(aWay, aWay) > 2.) {

          // A spark runs straight down the fire and fades. Each run takes a new place across the slot.

          float run = uT * aTwist.y + aTwist.x, age = fract(run), id = aTwist.z + 31. * mod(floor(run), 97.), turn = 6.2832 * coin(id), far = 6. + age * (40. + 110. * uForm) * (1. - .55 * uBrake);
          vec3 way = normalize(vec3(cos(turn) * .06, sin(turn) * .05, -1.) + vec3(cos(turn), sin(turn), 0.) * uBrake * .45);
          v = modelViewMatrix * vec4(position + vec3(cos(turn) * 9., sin(turn) * 2.2, 0.) * coin(id + 5.) + way * far, 1.);
          vec3 w = (modelViewMatrix * vec4(way, 0.)).xyz, side = normalize(cross(w, v.xyz) + vec3(1e-4));
          v.xyz += w * aUv.y * 4. + side * aUv.x * max(.3, -v.z * uPx);
          vF = vec3(aUv, 1. + step(.35, coin(id + 9.)) * smoothstep(0., .12, age) * (1. - age) * uK * step(far + 6., uFloor));
          if (vF.z <= 1.) vF.z = 0.;
        } else {
          float seed = dot(position, vec3(1.3, 3.1, .7)) + dot(aWay, vec3(2., 5., 1.)), push = clamp(dot(aTwist, uTurn) * 3.4 - .1, 0., 1.) * step(.3, fract(uT * 7. + seed));
          vec3 w = (modelViewMatrix * vec4(aWay, 0.)).xyz, side = normalize(cross(w, v.xyz) + vec3(1e-4));
          float long_ = 9. + 15. * push;
          v.xyz += w * aUv.y * long_ + side * aUv.x * max(1.1 + aUv.y * 4., -v.z * uPx);
          vF = vec3(aUv, push);
        }
        gl_Position = projectionMatrix * v;
        if (vF.z == 0.) gl_Position = vec4(0., 0., 2., 1.);
      }`,
    fragmentShader: `varying vec3 vF; uniform float uK, uHeat, uSpark, uT, uBrake;
      float coin(float n) { return fract(sin(n * 91.3) * 43758.5453); }
      void main() {
        vec3 c;
        if (vF.z < 0.) { float r = length(vF.xy), rim = max(0., 1. - r); c = (vec3(.42, .62, 1.) * (exp(-r * r * 26.) * .6 + rim * rim * .09) + vec3(.7, .85, 1.) * (1. - .6 * uBrake) * exp(-abs(vF.y) * 46.) * rim * rim * .35) * uK + vec3(1., .3, .07) * exp(-r * r * 22.) * .3 * uHeat * (1. - uK);

          // The igniters throw short orange sparks, a new set 24 times a second.

          if (uSpark > 0.) {
            float a = atan(vF.y, vF.x) * 7., id = floor(a) + 50. * floor(uT * 24.), at_ = .1 + .6 * coin(id + 7.), on = step(.45, coin(id));
            c += uSpark * vec3(7., 3.4, 1.1) * (on * smoothstep(.5, .1, abs(fract(a) - .5)) * smoothstep(.16, 0., abs(r - at_)) + 1.4 * exp(-r * r * 60.) * step(.35, coin(floor(uT * 24.)))) * rim;
          } }
        else if (vF.z > 1.) c = vec3(1., .93, .84) * (vF.z - 1.) * 2.2 * (1. - vF.x * vF.x) * sin(3.1416 * vF.y);
        else c = vec3(.8, .9, 1.) * vF.z * pow(max(1. - vF.y, 0.), 1.6) * pow(max(0., 1. - vF.x * vF.x), 1.5) * 1.5;
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  plume.name = 'burn'; puffs.name = 'puffs';
  for (const m of [plume, puffs]) { m.frustumCulled = false; m.renderOrder = 4; }
  plume.onBeforeRender = (r, s, cam) => { plume.worldToLocal(uniforms.uEye.value.setFromMatrixPosition(cam.matrixWorld)); };
  return {
    meshes: [plume, puffs], uniforms,

    // k is the throttle. uForm holds it for the fire's shape, and uK flickers for its light. heat is the nozzle's, t the
    // clock in seconds, turn the ship's angular push about its own axes and clear the height of the ship's middle over
    // the ground. spark is the igniters' share and brake the braking look's. The box reaches round the tail for the cloud.

    set(k, heat, spark, brake, t, turn, clear) {
      const wrap = Math.min(1, brake * 1.8), back = LONG + (92 + BEHIND - LONG) * brake, front = (80 - BEHIND) * wrap;
      uniforms.uBrake.value = brake;
      uniforms.uHalf.value.set(WIDE + 25 * wrap, TALL + 21 * wrap, (back + front) / 2);
      uniforms.uMid.value.set(0, 0, DRIVE.z - 2 + (front - back) / 2);
      const live = k * (1 + .035 * Math.sin(t * 5.3) + .03 * Math.sin(t * 13.1 + 1) + .025 * Math.sin(t * 47));
      uniforms.uK.value = live; uniforms.uForm.value = k; uniforms.uHeat.value = heat; uniforms.uSpark.value = spark; uniforms.uT.value = t % 1000;
      uniforms.uTurn.value.copy(turn);
      uniforms.uFloor.value = clear + DRIVE.z;
      uniforms.uPx.value = .0012;
      plume.visible = k > .004;
    },
  };
}

// Throws the burn's light on the hull, and heats the lips of the nozzle from dull red to orange. Runs inside the hull
// material's onBeforeCompile.

export function burnLight(s, { uniforms }) {
  s.uniforms.uK = uniforms.uK; s.uniforms.uHeat = uniforms.uHeat;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uK, uHeat;\nvarying vec3 vBurn;').replace('#include <begin_vertex>', `#include <begin_vertex>
    vec3 toFire = vec3(clamp(position.x, -11., 11.), 0., ${(DRIVE.z - 20).toFixed(1)}) - position; float fireD = length(toFire);
    vBurn = vec3(.5, .7, 1.) * uK * 2.2 * max(0., .12 + .88 * dot(objectNormal, toFire / fireD)) / (1. + fireD * fireD / 420.);
    vBurn += vec3(1., .24, .05) * uHeat * uHeat * 1.5 * smoothstep(-44., -55., position.z) * step(abs(position.x), 17.) * step(abs(position.y), 6.);`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBurn;').replace('#include <opaque_fragment>', 'outgoingLight += vBurn;\n#include <opaque_fragment>');
}
