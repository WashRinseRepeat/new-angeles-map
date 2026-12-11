// Port McNair: the SXC's military base and space docks on Farside, near the docking ports (SotB p. 205). Names and
// facts come from Shadow of the Beanstalk. The shell, the berths, the barracks, every size and the placement are
// INVENTED, after the sourcebook art, which draws a huge curved, ribbed white shell standing off the flank.
//
// Site frame: origin on the rock at θ 122°, φ 205°. x runs round the rock (φ grows), y off the rock (the radial
// direction, which the flat stamp levels), z down the meridian toward the Farside pole. The shell bends in the yz
// plane. Its root grips a ridge on the Farside end, and its lip stands 400 m off the rock at the Nearside end, where
// the flank falls away. The berths lie under it along a keel. The home view looks along +x, so the shell shows in
// profile on the limb.
//
// Farside gets no sun, so the docks read by floodlight baked onto their vertices (mcnair/kit.js) and onto the shell
// (mcnair/shell.js). Also here: the ten counter-missile banks spread over the whole rock (mcnair/banks.js), the
// Strikers, the Thunderbolt runs and the slow-launch drill (mcnair/fleet.js), all lit by one glow-point layer
// (mcnair/glow.js), and the signs on one atlas (mcnair/signs.js).

import { shell } from './mcnair/shell.js';
import { banks } from './mcnair/banks.js';
import { fleet } from './mcnair/fleet.js';
import { glow } from './mcnair/glow.js';
import { kit } from './mcnair/kit.js';
import { signs } from './mcnair/signs.js';
import { craftMaterial } from './mcnair/craft.js';

const θ0 = 122, φ0 = 205;

// The shell's section circle in the site frame (see shell.js). Angles in degrees: root in the rock, tip free.

const CZ = -40, CY = -330;
const SLABS = [
  { r: 720, root: 22, tip: 128, x0: -70, x1: 70, th: 16 },
  { r: 700, root: 25, tip: 121, x0: -215, x1: -88, th: 14 },
  { r: 700, root: 25, tip: 121, x0: 88, x1: 215, th: 14 },
];

export const STAMPS = [{ kind: 'flat', θ: θ0, φ: φ0, r: 300, depth: 15, edge: 150 }];

export async function build(ctx) {
  const { THREE, parts, rock } = ctx, D = Math.PI / 180, TAU = Math.PI * 2;
  const { box, rod, beads, tri } = parts;

  // ---------- the site frame ----------

  const Y = ctx.dirAt(θ0, φ0), X = new THREE.Vector3(-Math.sin(φ0 * D), 0, Math.cos(φ0 * D)), Z = new THREE.Vector3().crossVectors(X, Y);
  const site = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(Y.clone().multiplyScalar(rock.radius(Y)));
  const toCastle = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(site);
  const toSite = site.clone().invert();
  const dirOf = (x, y, z) => new THREE.Vector3(x, y, z).transformDirection(site);

  // Ground height in the site frame under (x, z), from a ray down the site's -y.

  const down = Y.clone().negate();
  const ground = (x, z) => { const t = rock.raycast(toCastle(x, 900, z), down, 2500); return t == null ? -300 : 900 - t; };

  // ---------- glow points ----------

  const G = glow(THREE, 256);
  let next = 0;
  const slot = k => { const i = next; next += k; if (next > 256) console.error('mcnair: out of glow points', next); return i; };
  ctx.group.add(G.points);

  // Beacons: red strobes at drifting periods.

  const beacons = [];
  const beacon = (p, period = [1, 1.3, 1.7][beacons.length % 3]) => beacons.push({ i: slot(1), p: toCastle(...p), period, phase: beacons.length * .29 });

  // ---------- the docks: static geometry in the site frame, lit by baked floodlight ----------

  const K = kit(ctx), S = signs(ctx), m = K.at(site);
  const put = (key, g, mat) => K.put(key, tri(g, key), mat ? new THREE.Matrix4().multiplyMatrices(site, mat) : site);
  const lamp = (x, y, z, power, range, o = {}) => K.lamp({ p: toCastle(x, y, z), power, range, ...o });
  const sign = (text, at, n, up, h, w, gain) => S.add(text, { at: toCastle(...at), n: dirOf(...n), up: dirOf(...up), h, w, gain });

  // Castle +y (screen up in the default view) in the site frame, for signs.

  const UP = new THREE.Vector3(0, 1, 0).transformDirection(toSite);

  // Kit shapes built round the origin, then moved: into() runs a parts call on a scratch bin set.

  const into = (mat, make) => {
    const scratch = { bins: {}, rand: ctx.rng, put(k, g) { (this.bins[k] ??= []).push(g); } };
    make(scratch);
    const M = new THREE.Matrix4().multiplyMatrices(site, mat);
    for (const [k, list] of Object.entries(scratch.bins)) for (const g of list) K.put(k, g, M);
  };

  // Keel: the dock spine under the shell. Dark plates with marker lights, a deck with two cart rails, and four
  // windowless equipment houses on its back, between the rails.

  const KY = 112, KZ0 = -470, KZ1 = 430, KM = (KZ0 + KZ1) / 2, KT = KY + 17;
  box(m, 56, 34, KZ1 - KZ0, 0, KY, KM, 'keel');
  box(m, 50, 4, KZ1 - KZ0 - 8, 0, KT + 2, KM, 'plain');
  for (const x of [-18, 18]) box(m, 2.4, 1.6, KZ1 - KZ0 - 12, x, KT + 4.8, KM, 'dark');
  for (const z of [-330, -120, 90, 300]) {
    box(m, 26, 20, 64, 0, KT + 14, z, 'plain');
    box(m, 28, 2, 66, 0, KT + 25, z, 'keel');
  }

  // The keel's end toward the lip carries the corps' letters, resident-correct.

  sign('SXC', [0, KY, KZ0 - .5], [0, 0, -1], UP.toArray(), 22, 50, 1.1);

  // Deck washes along the keel and floods on its flanks.

  for (let z = KZ0 + 40; z < KZ1; z += 150) lamp(0, KT + 45, z, .3, 170, { rock: false });
  for (const x of [-62, 62]) for (let z = KZ0 + 70; z < KZ1; z += 180) lamp(x, KY - 6, z, .28, 150, { rock: false });

  // Pylons down to the rock, each with a lamp at its foot. A tall one splays into an A-frame.

  for (const z of [-400, -190, 20, 230, 400]) {
    const g = ground(0, z), h = KY - 17 - g + 8, y = g - 8 + h / 2;
    if (h < 140) {
      box(m, 22, h, 26, 0, y, z, 'plain');
      box(m, 30, 10, 34, 0, g + 1, z, 'dark');
    } else for (const s of [-1, 1]) {
      const foot = [s * 70, ground(s * 70, z) - 6, z];
      rod(m, foot, [s * 16, KY - 17, z], 7, 'plain');
      box(m, 22, 12, 30, foot[0], foot[1] + 4, z, 'dark');
      rod(m, [s * 52, (foot[1] + KY) / 2 - 30, z], [0, (foot[1] + KY) / 2 + 10, z], 2.2, 'dark');
    }
    lamp(0, g + 50, z, .9, 260, { color: [.82, .9, 1] });
    lamp(40, (g + KY) / 2, z - 30, .25, 120, { rock: false });
  }

  // Berth arms across the keel, gantry lights along them and a crane post with a beacon at each free end. An arm
  // that meets a ship's flank stops there in a clamp. Each arm carries its berth number by the keel.

  const ARMS = [[-440, -99, 90], [-250, -99, 190], [-60, -190, 190], [120, -190, 190], [290, -190, 190]];
  ARMS.forEach(([z, xa, xb], i) => {
    box(m, xb - xa, 7, 9, (xa + xb) / 2, KY - 4, z, 'dark');
    box(m, xb - xa - 4, 2, 4, (xa + xb) / 2, KY + .6, z, 'hazard');
    beads(m, [xa + 3, KY + 3, z], [xb - 3, KY + 3, z], 14, 1.4, 'lamp');
    for (const x of [xa, xb]) if (Math.abs(x) > 180) {
      rod(m, [x, KY - 6, z], [x, KY + 56, z], 1.8, 'dark');
      box(m, 7, 4, 7, x, KY + 58, z, 'dark');
      beacon([x, KY + 61.5, z]);
      lamp(x, KY + 40, z, .45, 170, { rock: false });
    } else box(m, 6, 16, 16, x - Math.sign(x) * 2, KY - 4, z, 'plain');
    sign(String(i + 1).padStart(2, '0'), [52, KY - 4, z - 4.8], [0, 0, -1], UP.toArray(), 5.2, 14, .9);
  });

  // The converted freighter on the home side, nose out toward the lip: a crew block, cargo frames on a truss, and
  // a drive section with radiators. Floods on the keel's flank and above light its side and back.

  const FX = -125, FY = KY - 4, FZ0 = -480, FZ1 = -130;
  for (const [dy, dx] of [[-15, -15], [-15, 15], [15, -15], [15, 15]]) rod(m, [FX + dx, FY + dy, FZ0 + 50], [FX + dx, FY + dy, FZ1 - 46], 1.8, 'dark');
  for (let z = FZ0 + 62, i = 0; z < FZ1 - 56; z += 25, i++) box(m, 36, 34, 22, FX, FY, z, i % 4 === 2 ? 'plain' : 'rust');
  box(m, 48, 44, 46, FX, FY, FZ0 + 24, 'hull');
  box(m, 34, 10, 26, FX, FY + 26, FZ0 + 16, 'plain');
  box(m, 30, 30, 4, FX, FY, FZ0 - .5, 'keel');
  box(m, 56, 52, 44, FX, FY, FZ1 - 24, 'keel');
  for (const s of [-1, 1]) box(m, 3, 70, 34, FX + s * 30, FY, FZ1 - 26, 'plain');
  for (const [a, b] of [[-12, -10], [12, -10], [0, 12]]) put('dark', new THREE.CylinderGeometry(9, 6, 14, 16).rotateX(Math.PI / 2).translate(FX + a, FY + b, FZ1 + 5));
  beacon([FX, FY + 33, FZ0 + 16], 1.3);
  for (const z of [-430, -300, -180]) lamp(FX - 70, FY + 20, z, .5, 160, { rock: false });
  lamp(FX, FY + 70, -300, .5, 200, { rock: false });

  // The dropship across the keel, nose out: a blunt lifting body, delta wings and twin fins.

  const DX = 112, DY = KY - 2, DZ = -365;
  box(m, 40, 16, 124, DX, DY, DZ, 'plain');
  box(m, 26, 10, 56, DX, DY + 12, DZ - 14, 'plain');
  box(m, 14, 6, 10, DX, DY + 9, DZ - 64, 'keel');
  put('plain', new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-50, 0), new THREE.Vector2(50, 0), new THREE.Vector2(16, -46), new THREE.Vector2(-16, -46)]), { depth: 3, bevelEnabled: false }).rotateX(Math.PI / 2).translate(DX, DY - 4, DZ + 62));
  box(m, 36, 3, 118, DX, DY - 9.4, DZ, 'keel');
  for (const s of [-1, 1]) put('plain', new THREE.BoxGeometry(2.5, 22, 26).rotateZ(s * .25).translate(DX + s * 14, DY + 16, DZ + 50));
  lamp(DX, DY + 50, DZ + 10, .55, 170, { rock: false });
  lamp(DX + 70, DY + 5, DZ - 30, .4, 150, { rock: false });

  // The Striker rack on the home side: a beam with eight cradles, hung from the arms. The Strikers are instanced.

  const RX = -80, RY = KY - 34, docked = [];
  box(m, 10, 6, 440, RX, RY - 17, 175, 'dark');
  for (const s of [-1, 1]) box(m, 6, 5, 440, RX + s * 8, RY - 21, 175, 'keel');
  for (const z of [-20, 25, 70, 160, 205, 250, 330, 375]) {
    into(new THREE.Matrix4().makeTranslation(RX, 0, z), q => parts.arc(q, 10, 13.5, RY - 13.5, RY - 9, 0, TAU, 'plain', 'plain', 'dark'));
    box(m, 30, 1.2, 1.4, RX, RY - 12.6, z, 'hazard');
    docked.push(new THREE.Matrix4().makeRotationY(Math.PI).setPosition(RX, RY, z));
  }
  for (const z of [-60, 120, 290]) rod(m, [RX, RY - 14, z], [RX, KY - 8, z], 1.6, 'dark');
  for (const z of [-40, 110, 260, 400]) lamp(RX - 45, RY - 20, z, .5, 150, { rock: false });

  // The Thunderbolt test bay on the far side of the keel: two berths under a light frame.

  const berthed = [];
  for (const z of [60, 220]) {
    for (const s of [-1, 1]) {
      box(m, 70, 3, 3, 104, KY + 22, z + s * 26, 'dark');
      rod(m, [70, KY - 13, z + s * 26], [70, KY + 22, z + s * 26], 1.2, 'dark');
    }
    box(m, 60, 1.4, 50, 104, KY - 13, z, 'hazard');
    box(m, 46, 4, 6, 51, KY - 13, z, 'dark');
    berthed.push(new THREE.Matrix4().setPosition(104, KY - 2, z));
    lamp(150, KY + 30, z, .35, 140, { rock: false });
  }

  // ---------- the barracks: resident-correct, hanging from the rock on the home side ----------

  const bk0 = barracks(ctx, { THREE, site, toCastle, toSite, ground, beacon, put, lamp, S });

  // ---------- the shell ----------

  const ring = (r, a, x) => new THREE.Vector3(x, CY + r * Math.sin(a), CZ + r * Math.cos(a));
  const slabs = SLABS.map(s => ({ ...s, root: s.root * D, tip: s.tip * D }));
  const L = [];
  for (let z = KZ0 + 20; z <= KZ1; z += 100) for (const x of [-20, 20]) L.push({ p: new THREE.Vector3(x, KT + 30, z), power: .04, range: 340 });
  for (const [z, xa, xb] of ARMS) for (const x of [xa, xb]) if (Math.abs(x) > 180) L.push({ p: new THREE.Vector3(x, KY + 60, z), power: .08, range: 260 });

  // Hull floods on the shell's own edges, and a broad wash from far off its back, so the plates read as one white
  // sheet with a soft falloff toward the edges.

  const hullLamps = [];
  for (const s of slabs) for (const x of [s.x0 - 12, s.x1 + 12]) for (let k = 1; k < 6; k++) {
    const a = s.root + (s.tip - s.root) * k / 6;
    hullLamps.push(ring(s.r + s.th / 2 + 18, a, x));
  }
  for (const p of hullLamps) L.push({ p, power: .2, range: 260 });
  for (const s of slabs) for (let k = 1; k < 5; k++) L.push({ p: ring(s.r + 300, s.root + (s.tip - s.root) * k / 5, (s.x0 + s.x1) / 2), power: .5, range: 900 });
  const sh = shell(THREE, parts, { cz: CZ, cy: CY, lights: L, outer: .48, inner: .1, cap: .78, slabs });
  const shellMesh = new THREE.Mesh(sh.geometry, sh.material(ctx.patch));
  shellMesh.name = 'McNair shell';
  shellMesh.applyMatrix4(site);
  ctx.group.add(shellMesh);

  // The root: a gray abutment collars each slab where it leaves the rock, on a dark footing, under one lamp.

  for (const s of slabs) {
    const xc = (s.x0 + s.x1) / 2, r1 = s.r + s.th / 2;
    let a = s.root;
    while (a < s.root + .5 && [s.x0, xc, s.x1].some(x => { const p = ring(r1, a, x); return p.y < ground(x, p.z) + 4; })) a += .004;
    const c = ring(s.r, a, xc), w = s.x1 - s.x0 + 18;
    put('plain', new THREE.BoxGeometry(w, s.th + 26, 70).rotateX(Math.PI / 2 - a).translate(xc, c.y, c.z));
    put('dark', new THREE.BoxGeometry(w + 4, s.th + 30, 8).rotateX(Math.PI / 2 - a).translate(xc, c.y, c.z));
    const out = ring(s.r - 90, a + .06, xc);
    lamp(out.x, out.y, out.z, .6, 220);
  }

  // Lights on the shell: white dots along the lip and the edges, red beacons at the lip's corners, and the hull
  // floods' heads.

  const edge = [];
  for (const s of slabs) {
    const r = s.r + s.th / 2 + 9;
    for (let x = s.x0 + 12; x <= s.x1 - 12; x += 45) edge.push({ p: toCastle(...ring(r + 3, s.tip, x).toArray()), c: [1.1, 1.2, 1.35] });
    for (const x of [s.x0, s.x1]) for (let a = s.root + .1; a < s.tip - .08; a += .13) edge.push({ p: toCastle(...ring(r, a, x).toArray()), c: [.7, .78, .9] });
    for (const x of [s.x0, s.x1]) beacon(ring(r + 4, s.tip, x).toArray());
  }
  for (const p of hullLamps) edge.push({ p: toCastle(p.x, p.y, p.z), c: [1.6, 1.7, 1.9] });
  const edgeAt = slot(edge.length);
  edge.forEach((e, i) => G.set(edgeAt + i, e.p, ...e.c, 2.5, 1.1));
  lamp(0, ground(0, -470) + 70, -470, .6, 240, { color: [.8, .88, 1] });

  // ---------- life ----------

  const craftMat = craftMaterial(ctx);
  const bk = banks(ctx, G, slot(10), K, craftMat);

  // The launch cradle under the center slab's lip. The drill round drifts out past the lip and a little away from
  // home, so its path stays in the card's and the hero view's frames.

  const tipA = SLABS[0].tip * D - .025, lipIn = SLABS[0].r - SLABS[0].th / 2 - 9;
  const lip = { p: ring(lipIn - 17, tipA, 0), dir: new THREE.Vector3(.4, 0, -.92) };
  for (const x of [-6, 6]) rod(m, ring(lipIn + 2, tipA, x).toArray(), ring(lipIn - 12, tipA, x).toArray(), 1.2, 'dark');
  const cr = ring(lipIn - 13, tipA, 0);
  box(m, 16, 2, 4, 0, cr.y, cr.z, 'hazard');
  const fl = fleet(ctx, G, slot, { site, docked, berthed, lip, material: craftMat });

  // Comms dishes on masts at the shell's root, tracking slowly. Service carts on the keel's rails.

  const ck = fl.kit;
  const DISH = [[-300, 470, 40, .3], [270, 430, 34, 2.4], [0, 405, 0, 1.2]];
  const dishes = new THREE.InstancedMesh(ck.dish, craftMat, DISH.length), mounts = [];
  for (const [x, z, h, yaw] of DISH) {
    const g = x === 0 ? KT + 3.5 : ground(x, z), top = g + (h || 8);
    if (h) {
      rod(m, [x, g - 6, z], [x, top, z], 2.4, 'dark');
      box(m, 16, 6, 16, x, g, z, 'plain');
      lamp(x, g + 40, z, .5, 140, { color: [.85, .9, 1] });
    } else box(m, 10, 8, 10, x, top - 4, z, 'plain');
    mounts.push({ m: new THREE.Matrix4().setPosition(x, top + 2, z).premultiply(site), yaw, tilt: .5 + mounts.length * .15 });
    beacon([x + 6, top + 4, z], 1.7);
  }
  const carts = new THREE.InstancedMesh(ck.cart, craftMat, 6), cartLights = slot(12);
  const CARTS = Array.from({ length: 6 }, (_, i) => ({ x: i % 2 ? 18 : -18, z0: KZ0 + 30 + i * 40, z1: KZ1 - 30 - (5 - i) * 40, period: 150 + i * 23, phase: i * 31 }));
  for (const o of [dishes, carts]) {
    o.frustumCulled = false;
    o.userData.moves = true;
    o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(o.count * 3).fill(.3), 3);
    ctx.group.add(o);
  }

  // Airlock puffs at the equipment houses and the barracks' hatch.

  const HATCH = [[13.5, KT + 10, -330, 1, 0, 0], [-13.5, KT + 10, 90, -1, 0, 0], ...bk0.hatches];
  const puffs = slot(HATCH.length), hatchAt = HATCH.map(([x, y, z, nx, ny, nz]) => ({ p: toCastle(x, y, z), n: new THREE.Vector3(nx, ny, nz).transformDirection(site) }));

  K.finish(ctx.group);
  S.finish(ctx.group);
  places(ctx, { THREE, toCastle, Y, bk, RX, RY });

  const _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), _p = new THREE.Vector3(), ease = x => x * x * (3 - 2 * x);
  return {
    update(t, dt, cam) {
      bk.update(t, cam);
      fl.update(t);
      for (const b of beacons) {
        const on = (t / b.period + b.phase) % 1 < .12 ? 3 : 0;
        G.set(b.i, b.p, on, on * .08, on * .05, 3, on ? 2.2 : 0);
      }
      for (let i = 0; i < mounts.length; i++) {
        const d = mounts[i], yaw = d.yaw + .55 * Math.sin(t * TAU / (170 + i * 37) + i), tilt = d.tilt + .12 * Math.sin(t * TAU / (110 + i * 23) + 2 * i);
        dishes.setMatrixAt(i, _m.copy(d.m).multiply(_r.makeRotationY(yaw)).multiply(_r.makeRotationX(tilt)));
      }
      dishes.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < CARTS.length; i++) {
        const c = CARTS[i], u = ((t + c.phase) % c.period) / c.period, k = ease(Math.min(1, Math.max(0, (u < .5 ? u * 2 : 2 - u * 2) * 1.3 - .15)));
        const z = c.z0 + (c.z1 - c.z0) * k, dir = u < .5 ? 1 : -1;
        _m.makeRotationY(dir > 0 ? -Math.PI / 2 : Math.PI / 2).setPosition(c.x, KT + 5.6, z).premultiply(site);
        carts.setMatrixAt(i, _m);
        G.set(cartLights + i * 2, _p.set(6.5, 4, 0).applyMatrix4(_m), 1.6, 1.5, 1.2, 2.5, 1);
        const amber = (t * 1.6 + i * .3) % 1 < .5 ? 1.8 : .2;
        G.set(cartLights + i * 2 + 1, _p.set(0, 5.6, 0).applyMatrix4(_m), amber, amber * .55, amber * .1, 1.6, amber > 1 ? 1 : 0);
      }
      carts.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < hatchAt.length; i++) {
        const h = hatchAt[i], u = ((t + i * 7.3) % 19) / 1.1;
        if (u < 1) G.set(puffs + i, _p.copy(h.p).addScaledVector(h.n, 3 + 8 * u), 1.2 * (1 - u) ** 2, 1.25 * (1 - u) ** 2, 1.3 * (1 - u) ** 2, 4 + 16 * u, 1);
        else G.off(puffs + i);
      }
      G.flush();
    },
  };
}

// ---------- the barracks ----------

// The SXC's barracks block (INVENTED): eight hundred troopers, five hundred trainees and the staff live somewhere,
// so a window block hangs from the rock on the home side of the shell. Its floors stay level for residents, whose
// up is -y, so on this flank it leans out from the rock toward Farside. Its face toward home carries the port's
// name, upright for residents.

function barracks(ctx, { THREE, site, toCastle, toSite, ground, beacon, put, lamp, S }) {

  // The resident frame in site coordinates: up is -y (castle), x points away from the tether, z completes it.

  const up = new THREE.Vector3(0, -1, 0).transformDirection(toSite);
  const out = toCastle(0, 0, 0).setY(0).normalize().transformDirection(toSite);
  out.addScaledVector(up, -out.dot(up)).normalize();
  const zr = new THREE.Vector3().crossVectors(out, up);
  const W = 130, DEP = 56, H = 170, sx = -330, sz = 60, g = ground(sx, sz);

  // The rock here overhangs residents at a steep slant, so the roof goes in whole: its outer edge sits 6 m under
  // the ground, and the block grows out of the slope leaning toward Farside.

  const basis = new THREE.Matrix4().makeBasis(out, up, zr);
  const origin = new THREE.Vector3(sx, g - 6, sz).sub(new THREE.Vector3(DEP / 2, 0, 0).applyMatrix4(basis));
  const R = basis.clone().setPosition(origin);
  const at = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(R);

  put('hull', new THREE.BoxGeometry(DEP, H, W).translate(0, -H / 2, 0), R);
  put('plain', new THREE.BoxGeometry(DEP + 4, 6, W + 4).translate(0, -H - 3, 0), R);
  for (const y of [-70, -130]) put('dark', new THREE.BoxGeometry(DEP + 2, 3, W + 2).translate(0, y, 0), R);

  // The name on the end face toward home, top toward castle +y, on a dark plate 0.4 m proud of the wall.

  const sy = -H + 25, sc = at(0, sy, W / 2 + .7);
  put('dark', new THREE.BoxGeometry(DEP - 2, 30, .4).translate(0, sy, W / 2 + .3), R);
  S.add('SXC\nPORT McNAIR', { at: toCastle(...sc.toArray()), n: zr.clone().transformDirection(site), up: up.clone().negate().transformDirection(site), h: 25, w: DEP - 8, gain: 1.15 });

  // Floods on the long face and the sign's end.

  for (const s of [-1, 1]) lamp(...at(DEP / 2 + 50, -H * .4, s * 38).toArray(), .5, 170, { rock: false });
  lamp(...at(0, -H + 30, W / 2 + 60).toArray(), .45, 150, { rock: false });

  beacon(at(DEP / 2 - 4, -H - 8, W / 2 - 6).toArray(), 1.3);
  beacon(at(DEP / 2 - 4, -H - 8, -W / 2 + 6).toArray(), 1.7);
  lamp(...at(DEP / 2 + 60, -H * .6, 0).toArray(), .6, 200, { color: [.85, .9, 1] });
  const hatch = at(DEP / 2 + .5, -H + 14, 30);
  return { hatches: [[hatch.x, hatch.y, hatch.z, out.x, out.y, out.z]] };
}

// ---------- places ----------

function places(ctx, { THREE, toCastle, Y, bk, RX, RY }) {
  const orbit = (dir, dist) => ({ dist, pol: Math.acos(dir.y), az: Math.atan2(dir.z, dir.x) });
  const dir = (x, y, z) => toCastle(x, y, z).sub(toCastle(0, 0, 0)).normalize();
  const pivot = p => ({ px: p.x, py: p.y, pz: p.z });
  ctx.place({
    name: 'Port McNair', label: 'Port McNair', pri: 1,
    text: 'The SXC\'s base and military docks, heart of the Beanstalk\'s defenses. Strikers and dropships berth under the shell.',
    note: 'Name and facts from Shadow of the Beanstalk. The shell follows the sourcebook art. Shape, size, barracks and placement invented.',
    at: toCastle(0, 400, -40), normal: Y.clone(),
    view: orbit(dir(-.8, .4, .45), 2700),
  });
  ctx.place({
    name: 'Strikers', label: 'Strikers', pri: 2,
    text: 'The SXC\'s orbital attack fighters. Massive gyros spin them in place.',
    note: 'Name and gyros from Shadow of the Beanstalk. The ball shape follows the book\'s general description of space fighters. Size, rack and patrols invented.',
    at: toCastle(RX, RY, 180), normal: Y.clone(),
    view: orbit(dir(-.9, .3, -.3), 700),
  });
  const n = ctx.rock.surface(bk.card.θ, bk.card.φ, 60).n, side = new THREE.Vector3(0, 1, 0).cross(n).normalize(), bv = n.clone().multiplyScalar(Math.cos(1.05)).addScaledVector(side, Math.sin(1.05));
  ctx.place({
    name: 'Counter-missile bank', label: 'Missile bank', pri: 2,
    text: 'One of ten spread over the rock, each loaded with thirty Star Sparrow interceptors.',
    note: 'Name and facts from Shadow of the Beanstalk. Turret, sweep, lamp and placement invented.',
    at: bk.card.at, normal: n,
    view: orbit(bv, 150),
  });
  ctx.view({ name: 'Port McNair', ...orbit(dir(-.4, .7, .6), 2200), ...pivot(toCastle(0, 250, -100)) });
  ctx.view({ name: 'Under the McNair shell', ...orbit(dir(-.6, -.1, -.79), 1500), ...pivot(toCastle(0, 160, -100)) });
}
