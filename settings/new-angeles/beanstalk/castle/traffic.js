// Traffic: the Castle's shared movers and scatter that belong to no single site. Facts come from Shadow of the
// Beanstalk and The Worlds of Android: spaxies and small shuttlecraft serve the planetoid and nearby places
// (SotB:7370), Nearside and Farside connect by tube-car through the center (NAD06:3072, 3088), beanpods run a launch
// line through the rock (SotB:7360), hundreds of escape pods, the "magic beans", and stabilizing rockets stand ready
// (NAD06:3272), and the mines feed orbital construction facilities nearby (NAD06:596). Every shape, size, placement,
// count and timing here is INVENTED.
//
//   pads        six spaxi pads between the sites and two ore pads by the quarry and the domes
//   spaxies     sixteen, each on its own route between two pads or a pad and Port McNair, with a parking spot at
//               both ends, so two never share a spot
//   ore shuttles six, from the ore pads to three construction platforms 6-7 km off the rock
//   racks       seven escape-pod racks on the equator band, up to five pod clusters each, a green lamp per pod,
//               now and then one red
//   rockets     four stabilizer clusters on the equator; every few minutes one runs a short test burn
//   the core    traffic/core.js
//
// Pads, racks and rockets are one painted mesh with their lamps' light baked in, and each part stands on its own
// ground (LESSONS §4). Movers and platforms are their own meshes (traffic/kit.js), all lit points one Points draw
// call (traffic/glow.js).

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { glow } from './traffic/glow.js';
import { craft, platform, material, painter, DOCK } from './traffic/kit.js';
import { hop, line } from './traffic/routes.js';
import { core } from './traffic/core.js';

// ---------- sites (θ from the Nearside pole, φ round it, degrees) ----------

// Spaxi pads sit between the PLAN §3.1 sites; the ore pads sit by the quarry and the domes.

const PADS = [
  { key: 't', name: 'terminal', θ: 22, φ: 222 }, { key: 'c', name: 'club', θ: 44, φ: 68 },
  { key: 's', name: 'south', θ: 58, φ: 158 }, { key: 'p', name: 'equator', θ: 84, φ: 80 },
  { key: 'u', name: 'port', θ: 120, φ: 125 }, { key: 'k', name: 'docks', θ: 150, φ: 282 },
  { key: 'q', name: 'quarry', θ: 136, φ: 38, ore: true }, { key: 'm', name: 'domes', θ: 110, φ: 104, ore: true },
];

// Spaxi routes: [from, to, via]. M is Port McNair. Each spaxi pad is an end of four routes, McNair of eight.

const ROUTES = [
  ['t', 'M'], ['c', 'M'], ['s', 'M'], ['s', 'M'], ['p', 'M'], ['u', 'M'], ['u', 'M'], ['k', 'M', [[128, 300]]],
  ['t', 'c', [[32, 145]]], ['t', 's'], ['t', 'k'], ['c', 'p'], ['c', 'k'], ['p', 'u'], ['p', 'k'], ['s', 'u'],
];

// Port McNair's site frame (mcnair.js): x round the rock (φ grows), y off it, z toward the Farside pole. The spaxi
// spots stand on the ground beside the shell, at least 80 m from the barracks (x -260 to -380, z 60-220) and the
// other blocks there.

const MC = { θ: 122, φ: 205 };
const MC_SPOTS = [[-262, -330], [-262, -190], [-262, -60], [-262, 330], [262, -330], [262, -170], [262, 0], [262, 170]];

// Racks: nominal φ on the equator, off the +z facet's cliff (φ 90-100) and the basin wall near φ 280.

const RACKS = [64, 112, 168, 196, 246, 300, 340];
const ROCKETS = [45, 135, 225, 315];

// Construction platforms: direction, distance from the center, kind (kit.js) and roll about the dock axis.

const PLATS = [
  { θ: 112, φ: 22, r: 7000, kind: 0, roll: .3 },
  { θ: 138, φ: 352, r: 7300, kind: 1, roll: -.5 },
  { θ: 92, φ: 62, r: 6700, kind: 2, roll: 1.1 },
];

// Other districts' sites: [θ, φ, radius m, top m over the ground]. Routes fly over them; racks and rockets keep
// off them. Read from PLAN §3.1 and the districts' stamps.

const KEEP = [
  [0, 0, 700, 480], [22, 60, 420, 680], [34, 105, 560, 240], [104, 150, 380, 140], [118, 168, 280, 160],
  [122, 205, 560, 520], [140, 240, 520, 1400], [132, 275, 300, 240], [150, 330, 280, 200], [129, 90, 400, 200],
  [180, 0, 520, 220], [50, 255, 280, 260], [68, 115, 560, 160], [112, 15, 700, 80], [118, 55, 200, 120],
];

const PAD_R = 32, SPOT_R = 18, TW = PAD_R + 11;

export const STAMPS = PADS.map(p => ({ kind: 'flat', θ: p.θ, φ: p.φ, r: PAD_R + 4, depth: 1, edge: 16 }));

export async function build(ctx) {
  const { THREE, parts, rock } = ctx, { box, cyl, arc, rod, TAU } = parts, D = Math.PI / 180, V = THREE.Vector3;
  const rng = ctx.rng, G = glow(THREE, 1600), kit = craft(THREE, parts), mat = material(THREE, parts, ctx.patch, rng);
  ctx.group.add(G.points);
  const sites = ctx.group.userData.sites = [];
  const banks = await import('./mcnair/banks.js').then(m => m.SITES ?? []).catch(() => []);

  // ---------- frames on the rock ----------

  // A frame at (θ, φ): +y the ground's normal averaged over span meters, +x round the rock, turned by yaw.

  const frameAt = (θ, φ, { span = 40, yaw = 0, lift = 0 } = {}) => {
    const { p, n } = rock.surface(θ, φ, span), x = new V(0, 1, 0).cross(n);
    if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
    x.normalize();
    const M = new THREE.Matrix4().makeBasis(x, n, new V().crossVectors(x, n));
    if (yaw) M.multiply(new THREE.Matrix4().makeRotationY(yaw));
    return M.setPosition(p.addScaledVector(n, lift));
  };
  const at = (M, x, y, z) => new V(x, y, z).applyMatrix4(M);
  const upOf = M => new V(0, 1, 0).transformDirection(M);
  const ground = (M, x, z) => { const t = rock.raycast(at(M, x, 90, z), upOf(M).negate(), 400); return t == null ? -310 : 90 - t; };

  // Keep-outs for racks and rockets: other sites, McNair's counter-missile banks, the pads.

  const keepOut = [...KEEP.map(([θ, φ, r]) => [θ, φ, r]), ...banks.map(([θ, φ]) => [θ, φ, 90]), ...PADS.map(p => [p.θ, p.φ, 90])]
    .map(([θ, φ, r]) => ({ d: ctx.dirAt(θ, φ), r }));
  const free = (M, r) => { const d = new V().setFromMatrixPosition(M), l = d.length(); d.normalize(); return keepOut.every(k => d.angleTo(k.d) * l > k.r + r); };

  // The flattest spot near (θ, φ) for a footprint hx by hz: shifts up to dθ, dφ degrees, nearest first, until the
  // ground under nine probes spreads less than tol meters.

  function fit(θ, φ, hx, hz, tol, { dθ = 2, dφ = 2, step = .5, yaw = 0, ok = () => true } = {}) {
    const tries = [];
    for (let a = -dθ; a <= dθ + 1e-6; a += step) for (let b = -dφ; b <= dφ + 1e-6; b += step) tries.push([a, b, a * a + b * b]);
    tries.sort((p, q) => p[2] - q[2]);
    let best = null;
    for (const [a, b] of tries) {
      const M = frameAt(θ + a, φ + b, { span: 2 * Math.max(hx, hz), yaw });
      if (!ok(M)) continue;
      let lo = Infinity, hi = -Infinity;
      for (const fx of [-1, 0, 1]) for (const fz of [-1, 0, 1]) { const h = ground(M, fx * hx, fz * hz); lo = Math.min(lo, h); hi = Math.max(hi, h); }
      if (!best || hi - lo < best.hi - best.lo) best = { M, lo, hi };
      if (hi - lo < tol) break;
    }
    return best;
  }

  // Static parts: each built in its own frame with its lamps' light baked in, then merged into one mesh.

  const statics = [];
  const piece = (M, make, flood) => { const s = painter(THREE, rng); make(s); statics.push(s.bake(flood).applyMatrix4(M)); };
  const beacons = [];
  const beacon = (p, c = [3, .3, .2], period = [1, 1.3, 1.7][beacons.length % 3]) => { beacons.push({ i: G.slot(), p, r: c[0], g: c[1], b: c[2], period, phase: beacons.length * .37 % 1 }); };

  // ---------- pads ----------

  // A deck on a plinth that reaches the lowest ground, a striped hazard ring, four marked spots, a control tower on
  // the contour, a beacon mast and, on ore pads, a hopper. Retaining walls line the cut where the ground rises
  // past the rim. Farside pads read by their own floods, Nearside ones by the sun.

  const pads = {};
  for (const pd of PADS) {
    const far = pd.θ > 95, y0 = frameAt(pd.θ, pd.φ, { span: 70, lift: -1.2 });
    let side = 0, best = Infinity;
    for (let k = 0; k < 16; k++) { const a = k * TAU / 16, h = Math.abs(ground(y0, 46 * Math.cos(a), 46 * Math.sin(a))); if (h < best) { best = h; side = a; } }
    const M = frameAt(pd.θ, pd.φ, { span: 70, lift: -1.2, yaw: Math.PI / 2 - side });
    const rim = Array.from({ length: 24 }, (_, k) => ground(M, 40 * Math.cos(k * TAU / 24), 40 * Math.sin(k * TAU / 24)));
    const bank = Array.from({ length: 24 }, (_, k) => ground(M, 45 * Math.cos(k * TAU / 24), 45 * Math.sin(k * TAU / 24)));
    const foot = (x, z, w) => Math.max(-40, Math.min(ground(M, x - w, z - w), ground(M, x + w, z - w), ground(M, x - w, z + w), ground(M, x + w, z + w)) - 2.5);
    const tf = foot(0, TW, 7), mf = foot(0, -37, 3), hf = foot(-52, 0, 6);
    const lamps = [[-7, 31, TW - 8], [7, 31, TW - 8], [0, 40, -37], [0, 14, TW - 6]];
    const SPOTS = pd.ore ? [[Math.PI / 6, 20], [Math.PI * 5 / 6, 20], [Math.PI * 1.5, 20]] : [0, 1, 2, 3].map(k => [k * TAU / 4 + TAU / 8, SPOT_R]);
    piece(M, s => {
      cyl(s, 40, 40, Math.max(-40, Math.min(...rim) - 3), 0, 'dark');
      cyl(s, PAD_R + .5, PAD_R + .5, 0, 1.6, 'deck');
      arc(s, PAD_R + .5, PAD_R + 3.5, -1, 1.2, 0, TAU, 'dark', 'plain');
      arc(s, PAD_R - 3, PAD_R - 1, 1.6, 1.7, 0, TAU, 'dark', 'dark');
      for (let k = 0; k < 18; k++) { const a = (k + .5) * TAU / 18; box(s, 5, .12, 1.8, (PAD_R - 2) * Math.cos(a), 1.76, (PAD_R - 2) * Math.sin(a), 'hazard', -a - Math.PI / 2); }
      arc(s, 4.5, 6, 1.6, 1.75, 0, TAU, 'hazard', 'hazard');
      for (const [a, r] of SPOTS) s.into(new THREE.Matrix4().makeTranslation(r * Math.cos(a), 0, r * Math.sin(a)), q => arc(q, 7.2, 8, 1.6, 1.72, 0, TAU, 'hazard', 'hazard'));

      // Retaining walls where the bank rises over the rim, clear of the tower.

      for (let k = 0; k < 24; k++) {
        const a = k * TAU / 24, h = Math.min(30, Math.max(bank[k], rim[k]) + .6);
        if (h < 1.4 || Math.abs(a - Math.PI / 2) < .22) continue;
        arc(s, 40.2, 41.4, Math.min(-1, rim[k] - 2), h, a - TAU / 48 - .01, a + TAU / 48 + .01, 'dark', 'plain');
      }

      // Control tower: foot on its own ground, a plain shaft, a dark cab with a row of lit windows.

      box(s, 14, 3 - tf, 14, 0, (3 + tf) / 2, TW, 'dark');
      box(s, 9, 20, 9, 0, 13, TW, 'plain');
      box(s, 15, 6, 13, 0, 25.5, TW, 'dark');
      for (const z of [-6.6, 6.6]) for (const x of [-5.4, -1.8, 1.8, 5.4]) box(s, 1.8, 1.4, .2, x, 26, TW + z, 'win');
      for (const x of [-7.6, 7.6]) for (const z of [-3, 3]) box(s, .2, 1.4, 1.8, x, 26, TW + z, 'win');
      box(s, 16, 1, 14, 0, 29, TW, 'plain');
      box(s, 2.6, 3.2, .2, 0, 1.8, TW - 7.1, 'win');
      rod(s, [3, 14, TW - 4.5], [3, 14, PAD_R - 12], .8, 'dark');
      rod(s, [3, 14, PAD_R - 12], [3, 3, PAD_R - 14], .5, 'dark');

      // Beacon mast across the deck, and the ore hopper on ore pads.

      box(s, 6, 8 - mf, 6, 0, (8 + mf) / 2, -37, 'dark');
      rod(s, [0, 7, -37], [0, 40, -37], .8, 'plain');
      if (pd.ore) {
        box(s, 12, 20 - hf, 12, -52, (20 + hf) / 2, 0, 'rust');
        box(s, 13, 1, 13, -52, 20.6, 0, 'dark');
        rod(s, [-52, 18, 0], [-34, 18, 0], 1, 'dark');
      }
    }, { lamps, gain: far ? .6 : .18, fall: 40, cap: .8 });
    const n0 = upOf(M);
    ctx.lamp({ p: at(M, 0, 34, 0), color: [1, .9, .76], power: far ? 2.4 : .2, range: far ? 150 : 95 });
    sites.push({ name: `pad ${pd.name}`, p: at(M, 0, 0, 0), r: 52 });

    // Rim lamps, the beacon, the tower's floods and shaft lamp, a lamp per spot and the door's airlock.

    const r0 = G.slot(8);
    for (let k = 0; k < 8; k++) { const a = (k + .5) * TAU / 8; G.set(r0 + k, at(M, (PAD_R + 2) * Math.cos(a), 1.9, (PAD_R + 2) * Math.sin(a)), ...(k % 2 ? [2.2, 1.7, 1] : [1.7, 1.8, 2.1]), 1.2, .8, .2); }
    beacon(at(M, 0, 41.6, -37));
    const fl = G.slot(3);
    for (const k of [0, 1]) G.set(fl + k, at(M, k ? 7 : -7, 30.2, TW - 7.4), 2.2, 2.1, 1.9, 1.6, 1, .3);
    G.set(fl + 2, at(M, 0, 14, TW - 4.7), 1.6, 1.5, 1.3, 1.2, .8, .2);
    const spots = [];
    for (const [a, r] of SPOTS) {
      const c = new V(Math.cos(a), 0, Math.sin(a)), out = (pd.ore ? new V(-c.z, 0, c.x) : c).transformDirection(M);
      const lamp = G.slot();
      G.set(lamp, at(M, (r + 9) * c.x, 2.4, (r + 9) * c.z), .2, .2, .2, .8, 0, .2);
      spots.push({ p: at(M, r * c.x, 1.6, r * c.z), n: n0, out, lamp });
    }
    pads[pd.key] = { ...pd, M, n: n0, spots, puff: G.slot(3), door: at(M, 0, 2, TW - 7.4), out: new V(0, 0, -1).transformDirection(M), next: 0 };
  }
  const padList = Object.values(pads);
  await ctx.idle?.();

  // ---------- Port McNair's spots ----------

  const Y = ctx.dirAt(MC.θ, MC.φ), X = new V(-Math.sin(MC.φ * D), 0, Math.cos(MC.φ * D)), Z = new V().crossVectors(X, Y);
  const site = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(Y.clone().multiplyScalar(rock.radius(Y)));
  const toC = (x, y, z) => new V(x, y, z).applyMatrix4(site), down = Y.clone().negate();
  const mcGround = (x, z) => { const t = rock.raycast(toC(x, 900, z), down, 2500); return t == null ? 0 : 900 - t; };
  const mcSpots = MC_SPOTS.map(([x, z]) => {
    const p = toC(x, mcGround(x, z) + 1, z), out = X.clone().multiplyScalar(Math.sign(x)), lamp = G.slot();
    G.set(lamp, toC(x + Math.sign(x) * 14, mcGround(x + Math.sign(x) * 14, z) + 2, z), .2, .2, .2, .8, 0, .2);
    return { p, n: Y.clone(), out, lamp, x, z };
  });

  // ---------- spaxies ----------

  const keep = KEEP.map(([θ, φ, r, top]) => ({ d: ctx.dirAt(θ, φ), ang: r / 2400, top }));
  const viaPts = v => (v ?? []).map(([θ, φ]) => { const d = ctx.dirAt(θ, φ); return d.multiplyScalar(rock.radius(d) + 420); });
  const take = key => { const p = pads[key]; return p.spots[p.next++]; };
  let mcNext = 0;
  const spaxies = ROUTES.map(([a, b, via], i) => {
    const A = take(a);
    let B, extra = [];
    if (b === 'M') {
      B = mcSpots[mcNext++];
      const side = toC(B.x + Math.sign(B.x) * 650, 0, B.z);
      extra = [side.normalize().multiplyScalar(rock.radius(side) + 380)];
    } else B = take(b);
    const path = hop(THREE, rock, A, B, { cruise: 340 + (i % 4) * 30, lift: 80, via: [...viaPts(via), ...extra], keep });
    const T = 30 + path.length / 70, dA = 40 + rng() * 40, dB = 30 + rng() * 25;
    if (path.clear < 60) console.warn(`traffic: spaxi ${a}-${b} clears the rock by ${path.clear.toFixed(0)} m`);
    return { A, B, path, T, dA, dB, cycle: 2 * T + dA + dB, t0: rng() * 400, nav: G.slot(), drive: G.slot(), puff: G.slot(2), warm: rng() < .35, ore: false };
  });

  // Parked: nose along the spot's out, belly on the deck.

  const parked = (s, q) => {
    const f = s.out.clone().addScaledVector(s.n, -s.out.dot(s.n)).normalize(), side = new V().crossVectors(f, s.n);
    return q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f, s.n, side));
  };
  const FLIP = new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), Math.PI);
  for (const s of spaxies) {
    const q = new THREE.Quaternion();
    s.qA = parked(s.A, new THREE.Quaternion()); s.qB = parked(s.B, new THREE.Quaternion());
    s.path.at(0, new V(), q); s.outA = q.clone();
    s.path.at(s.path.length, new V(), q); s.inB = q.clone(); s.outB = q.clone().multiply(FLIP); s.inA = s.outA.clone().multiply(FLIP);
  }
  const spx = new THREE.InstancedMesh(kit.spaxi, mat, spaxies.length);
  spx.name = 'traffic spaxies';

  await ctx.idle?.();

  // ---------- platforms and ore shuttles ----------

  // Lamps on each platform: two beacons first, then floods on the hull or ring, then the dock's approach light.

  const PL_LAMPS = [
    [[-150, 12, 12], [-150, -12, -12], [104, 12, 12], [104, -12, -12], [0, 84, 0], [-60, 84, 0], [60, 84, 0], [-128, 16, 40], [-128, 16, 12], [-40, 2, 64], [40, 2, -64], [122, 21, 16], [122, 21, -16], [160, 0, 0]],
    [[-40, 9, 9], [104, 9, 9], [0, 102, 0], [0, -102, 0], [0, 0, 102], [0, 0, -102], [0, 72, 72], [0, -72, -72], [-30, 11, 0], [-70, 2, 54], [-70, 2, -54], [122, 21, 16], [122, 21, -16], [160, 0, 0]],
    [[-120, 10, 10], [104, 10, 10], [26, 43, 0], [54, 43, 0], [40, 18, 18], [40, 18, -18], [-90, 16, 26], [-56, 16, -26], [0, 52, 0], [0, -52, 0], [-90, 2, 70], [122, 21, 16], [122, 21, -16], [160, 0, 0]],
  ];
  const platGeo = [], plats = PLATS.map(pl => {
    const d = ctx.dirAt(pl.θ, pl.φ), x = d.clone().negate(), y0 = new V(0, -1, 0).addScaledVector(x, x.y).normalize();
    const y = y0.applyAxisAngle(x, pl.roll), z = new V().crossVectors(x, y);
    const M = new THREE.Matrix4().makeBasis(x, y, z).scale(new V(1.4, 1.4, 1.4)).setPosition(d.clone().multiplyScalar(pl.r));
    platGeo.push(platform(THREE, parts, pl.kind, rng, PL_LAMPS[pl.kind].slice(2, 13)).applyMatrix4(M));
    const pt = (a, b, c) => new V(a, b, c).applyMatrix4(M);
    return { ...pl, M, at: pt, x, y, dock: pt(...DOCK), lights: G.slot(14), weld: G.slot(3) };
  });
  const platMesh = new THREE.Mesh(mergeGeometries(platGeo), mat);
  platMesh.name = 'traffic platforms';
  platMesh.userData.casts = false;
  ctx.group.add(platMesh);

  for (const p of plats) PL_LAMPS[p.kind].forEach((l, k) => {
    if (k < 2 || (p.kind === 1 && k < 6)) beacon(p.at(...l), k % 2 ? [3, .3, .2] : [2.6, 2.6, 2.8]);
    else if (k === 13) G.set(p.lights + k, p.at(...l), .4, 2.2, .6, 3, 1.4, .4);
    else G.set(p.lights + k, p.at(...l), 2, 1.85, 1.55, 3, 1.2, .3);
  });

  // Ore shuttles: two per platform, one from each ore pad, half a cycle apart, so the dock holds one at a time. A
  // shuttle comes in from the rock's side and rests with its cab in the hopper's funnel and its hull outside, then
  // backs out 150 m before it turns for home. On the pad it stands on its legs, 6.4 m over the deck.

  const ores = [];
  plats.forEach((pl, i) => {
    const pair = ['q', 'm'].map(key => {
      const spot = take(key), A = { ...spot, p: spot.p.clone().addScaledVector(spot.n, 6.4) }, rest = pl.dock.clone().addScaledVector(pl.x, 9);
      const out = A.p.clone().addScaledVector(A.n, 520), dirA = A.p.clone().normalize(), dirP = pl.dock.clone().normalize();
      const mid = dirA.clone().add(dirP).normalize().multiplyScalar(Math.max(3700, (pl.r + rock.radius(dirA) + 520) / 2.2));
      const pts = [A.p.clone(), A.p.clone().addScaledVector(A.n, 40), A.p.clone().addScaledVector(A.n, 150), out, mid,
        pl.dock.clone().addScaledVector(pl.x, 420), pl.dock.clone().addScaledVector(pl.x, 130), pl.dock.clone().addScaledVector(pl.x, 50), rest];
      const ups = [A.n, A.n, A.n, A.n.clone().lerp(dirA, .5).normalize(), mid.clone().normalize(), pl.y, pl.y, pl.y, pl.y];
      const path = line(THREE, rock, pts, ups);
      if (path.clear < 80) console.warn(`traffic: ore shuttle ${key}-${i} clears the rock by ${path.clear.toFixed(0)} m`);
      const q = new THREE.Quaternion(), s = { A, B: { p: rest, n: pl.y }, path, T: 40 + path.length / 75, dB: 28, nav: G.slot(), drive: G.slot(), puff: G.slot(2), warm: true, ore: true };
      s.qA = parked(A, new THREE.Quaternion());
      path.at(0, new V(), q); s.outA = q.clone(); s.inA = q.clone().multiply(FLIP);
      path.at(path.length, new V(), q); s.inB = q.clone(); s.qB = q.clone(); s.outB = q.clone();
      return s;
    });
    const cycle = Math.max(...pair.map(s => 2 * s.T + s.dB + 40));
    pair.forEach((s, j) => ores.push(Object.assign(s, { cycle, dA: cycle - 2 * s.T - s.dB, t0: i * 97 + j * cycle / 2 })));
  });
  const ore = new THREE.InstancedMesh(kit.ore, mat, ores.length);
  ore.name = 'traffic ore shuttles';
  for (const o of [spx, ore]) { o.frustumCulled = false; o.userData.moves = true; o.userData.casts = false; ctx.group.add(o); }

  await ctx.idle?.();

  // ---------- escape-pod racks ----------

  // A rack is a row of clusters along the equator, about 75 m apart. Each cluster takes the flattest spot near its
  // place and stands on a plinth down to its lowest ground: two rows of white pods in dark collars on a plain base
  // with a rust band, hazard edges and a service hut. A cluster with no fair spot is left out.

  const PODS = 4, SEG = 5, NL = SEG * PODS * 2, racks = [];
  RACKS.forEach((φ0, r) => {
    const rad = rock.radius(ctx.dirAt(90, φ0)), dφ = 75 / (rad * D), lamps = G.slot(NL), segs = [];
    for (let j = 0; j < SEG; j++) {
      const f = fit(90 + (j % 2 ? .3 : -.3), φ0 + (j - (SEG - 1) / 2) * dφ, 21, 11, 3.5, {
        dθ: 1.2, dφ: .8, step: .4, yaw: j % 2 ? .05 : -.04,
        ok: M => free(M, 30) && segs.every(s => s.p.distanceTo(new V().setFromMatrixPosition(M)) > 50),
      });
      if (!f || f.hi - f.lo > 7) continue;
      const top = f.hi + 2.6, rack = [[0, top + 12, 0]];
      piece(f.M, s => {
        box(s, 38, top - 3.2 - f.lo + 3, 18, 2, (top - 3.2 + f.lo - 3) / 2, 0, 'dark');
        box(s, 40, 3.2, 20, 2, top - 1.6, 0, 'plain');
        box(s, 40.4, .8, 20.4, 2, top - 1.9, 0, 'rust');
        for (const z of [-9.3, 9.3]) box(s, 30, .2, 1, -1, top + .1, z, 'hazard');
        for (const z of [-5, 5]) for (let k = 0; k < PODS; k++) {
          const x = -12 + k * 8;
          s.cone(3.3, 3.1, 1, [x, top, z], [0, 1, 0], 'dark', 12);
          s.put('white', s.uv(new THREE.SphereGeometry(2.8, 12, 5, 0, TAU, 0, Math.PI / 2).scale(1, .8, 1.15).translate(x, top + 1, z)));
          s.cone(1.25, 1.25, .3, [x, top + 3.05, z], [0, 1, 0], 'dark', 10);
        }
        box(s, 8, 8, 16, 18, top + 4, 0, 'plain');
        box(s, 9, .8, 17, 18, top + 8.4, 0, 'dark');
        for (const z of [-4.5, 0, 4.5]) box(s, .2, 1.2, 2, 22.1, top + 5, z, 'win');
        box(s, .2, 3, 2, 13.9, top + 1.5, 0, 'win');
      }, { lamps: rack, gain: .5, fall: 40, cap: .6 });
      for (let k = 0; k < PODS * 2; k++) G.set(lamps + j * PODS * 2 + k, at(f.M, -12 + (k % PODS) * 8, top + 3.5, k < PODS ? -5 : 5), .12, 1.15, .32, 1, 1.3, .2);
      segs.push({ M: f.M, p: new V().setFromMatrixPosition(f.M), top, j });
      sites.push({ name: `escape pods ${r}.${j}`, p: at(f.M, 0, top, 0), r: 24 });
    }
    for (const sg of segs) if (sg.j === 0 || sg.j === SEG - 1) beacon(at(sg.M, 18, sg.top + 9.6, 0), [2.6, 1.5, .4]);
    for (const sg of segs.filter(sg => sg.j % 2)) ctx.lamp({ p: at(sg.M, 0, sg.top + 26, 0), color: [.85, 1, .9], power: .7, range: 110 });
    if (segs.length) racks.push({ seg: segs[Math.floor(segs.length / 2)], φ: φ0, lamps, red: -1 });
  });

  await ctx.idle?.();

  // ---------- stabilizer rockets ----------

  // A pylon on a footing down to the lowest ground, propellant tanks, a cab, and a head with four bells on each
  // side. Floods at the footing's corners light it from below.

  const rockets = ROCKETS.map((φ, r) => {
    const f = fit(90, φ, 21, 18, 6, { dθ: 3, dφ: 3, step: .75, ok: M => free(M, 40) });
    const b = f.hi + 2, lamps = [[-24, b + 4, -20], [24, b + 4, -20], [-24, b + 4, 20], [24, b + 4, 20]];
    piece(f.M, s => {
      box(s, 42, b - f.lo + 4, 36, 0, (b + f.lo - 4) / 2, 0, 'dark');
      box(s, 14, 48, 14, 0, b + 21, 0, 'plain');
      for (const [x, z] of [[-17, -14], [17, -14], [-17, 14], [17, 14]]) rod(s, [x, b - 2, z], [x * .35, b + 38, z * .35], 1.4, 'dark');
      for (const z of [-17, 17]) s.ball(8, 0, b + 26, z, 'white', 1, 1, 1, 14, 9);
      box(s, 10, 7, 12, -12, b + 32, 0, 'dark');
      for (const z of [-3, 0, 3]) box(s, .2, 1.4, 2, -17.1, b + 33, z, 'win');
      box(s, 32, 20, 26, 0, b + 52, 0, 'plain');
      box(s, 34, 2, 28, 0, b + 63, 0, 'dark');
      for (const sx of [-1, 1]) for (const [y, z] of [[46, -7], [46, 7], [58, -7], [58, 7]]) {
        s.cone(2.4, 5.5, 14, [sx * 16, b + y, z], [sx, 0, 0], 'plain', 14, true);
        s.cone(3, 3, 1.2, [sx * 16, b + y, z], [sx, 0, 0], 'copper', 14);
      }
    }, { lamps, gain: .55, fall: 45, cap: .7 });
    beacon(at(f.M, 0, b + 65.5, 0), [3, .3, .2]);
    const fl = G.slot(4);
    lamps.forEach((q, k) => G.set(fl + k, at(f.M, ...q), 2.2, 2.1, 1.9, 1.6, 1.1, .3));
    ctx.lamp({ p: at(f.M, 0, b + 30, 0), color: [1, .95, .85], power: .6, range: 200 });
    sites.push({ name: `stabilizer ${r}`, p: at(f.M, 0, b, 0), r: 32 });
    const exits = [];
    for (const sx of [-1, 1]) for (const [y, z] of [[46, -7], [46, 7], [58, -7], [58, 7]]) exits.push({ p: at(f.M, sx * 30.2, b + y, z), dir: new V(sx, 0, 0).transformDirection(f.M), s: sx });
    return { M: f.M, b, φ, exits, at: at(f.M, 0, b + 34, 0), glow: G.slot(8), plume: G.slot(12) };
  });

  const ground0 = new THREE.Mesh(mergeGeometries(statics), mat);
  ground0.name = 'traffic ground';
  ctx.group.add(ground0);

  await ctx.idle?.();

  // ---------- the core ----------

  const shaft = await core(ctx, G, kit, mat);
  await ctx.idle?.();

  // ---------- places and views ----------

  const pad0 = pads.c, n0 = pad0.n;
  ctx.place({
    name: 'Spaxi pad', label: 'Spaxi pad', pri: 2,
    text: 'One of six spaxi pads. Small craft hop from here to the other districts and to Port McNair.',
    note: 'Spaxies and shuttlecraft that serve the planetoid are from Shadow of the Beanstalk. The pads, their number, placement and routes are invented.',
    at: at(pad0.M, 0, 6, 0), normal: n0,
    view: orbitAt(n0, 270, 1.1),
  });
  const rk = racks[2].seg, rn = upOf(rk.M), row = new V(1, 0, 0).transformDirection(rk.M);
  ctx.place({
    name: 'Escape pods', label: 'Escape pods', pri: 2,
    text: 'Racks of escape pods, the "magic beans", ring the rock. A green lamp means a pod is ready.',
    note: 'Hundreds of escape pods called magic beans are from The Worlds of Android. Racks, lamps and placement are invented.',
    at: at(rk.M, 0, rk.top + 3, 0), normal: rn,
    view: { dist: 130, ...polar(rn.clone().multiplyScalar(Math.cos(1.12)).addScaledVector(row, -Math.sin(1.12) * .96).addScaledVector(new V(0, 0, 1).transformDirection(rk.M), .28).normalize()) },
  });
  // The rockets' card looks across the cluster toward the flank's edge, so it stands against the stars.

  const rc = rockets[1], rcn = upOf(rc.M);
  ctx.place({
    name: 'Stabilizing rockets', label: 'Stabilizers', pri: 2,
    text: 'One of four rocket clusters. If the tether parted, they would keep the rock from drifting too far.',
    note: 'Stabilizing rockets are from The Worlds of Android. The clusters, their number, placement and test burns are invented.',
    at: rc.at, normal: rcn,
    view: { dist: 230, ...polar(rcn.clone().multiplyScalar(Math.cos(1)).addScaledVector(new V(-.71, 0, .71).transformDirection(rc.M), Math.sin(1)).normalize()) },
  });
  const pl = plats[0];
  ctx.place({
    name: 'Construction platform', label: 'Platform', pri: 1,
    text: 'An orbital construction yard a few kilometers off. Ore shuttles bring it rock from the Challenger Mines.',
    note: 'Orbital construction facilities fed by the mines are from The Worlds of Android. The platforms, their shapes, distance and ore shuttles are invented.',
    at: pl.at(0, 30, 0), normal: pl.x.clone().negate(),
    view: { dist: 680, ...polar(pl.x.clone().negate().addScaledVector(new V(0, -1, 0), .28).addScaledVector(pl.y.clone().cross(pl.x), .18).normalize()) },
  });
  ctx.place({
    name: 'The core', label: 'The core', pri: 2, inside: true,
    text: 'A mag-lev shaft straight through the rock. Tube-cars run Nearside to Farside beside the beanpod launch line.',
    note: 'The tunnel, its tube-cars and the launch line through the center are from Shadow of the Beanstalk and The Worlds of Android. The bore, its stations, sizes and timing are invented.',
    at: shaft.at, box: shaft.box, normal: shaft.normal,
    view: shaft.view,
  });
  ctx.view({ name: 'Ore run', ...polar(pl.x.clone().negate().applyAxisAngle(pl.y, -.5).addScaledVector(pl.y, .2).normalize()), dist: 2600, px: pl.dock.x, py: pl.dock.y, pz: pl.dock.z });
  sites.push({ name: 'core cut', box: shaft.box });

  // Farside pad: the port pad lit by its own floods in the dark, the mines' domes beyond, craft coming and going.

  {
    const u = pads.u, X0 = new V(0, 1, 0).cross(u.n).normalize(), Z0 = new V().crossVectors(X0, u.n), aim = at(u.M, 0, 20, 0);
    const d = u.n.clone().multiplyScalar(Math.cos(.9)).addScaledVector(X0, Math.sin(.9) * Math.cos(2.1)).addScaledVector(Z0, Math.sin(.9) * Math.sin(2.1));
    ctx.view({ name: 'Farside pad', ...polar(d.normalize()), dist: 380, px: aim.x, py: aim.y, pz: aim.z });
  }

  function polar(d) { return { pol: Math.acos(THREE.MathUtils.clamp(d.y, -1, 1)), az: Math.atan2(d.z, d.x) }; }

  // A card orbit: from the up n, tilted toward the side that faces home (or toward).

  function orbitAt(n, dist, tilt, toward = new V(-.49, -.22, .84)) {
    const side = toward.clone().addScaledVector(n, -toward.dot(n)).normalize();
    return { dist, ...polar(n.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(side, Math.sin(tilt)).normalize()) };
  }

  // ---------- life ----------

  const _p = new V(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _s = new V(1, 1, 1), _m = new THREE.Matrix4(), _b = new V(), _f = new V();
  const ease = x => x * x * (3 - 2 * x), clamp = x => Math.min(1, Math.max(0, x));
  const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  // Where a shuttle is at time t: on the pad A, flying A to B, at B or flying back. Writes _p, _q and returns
  // { phase, u }.

  const state = { phase: 0, u: 0 };
  function where(s, t) {
    const u = ((t + s.t0) % s.cycle + s.cycle) % s.cycle;
    if (u < s.dA) {
      state.phase = 0; state.u = u;
      _p.copy(s.A.p);
      const a = clamp(u / 6), b = clamp((u - s.dA + 6) / 6);
      _q.slerpQuaternions(s.inA, s.qA, ease(a));
      if (b > 0) _q.slerpQuaternions(s.qA, s.outA, ease(b));
    } else if (u < s.dA + s.T) {
      state.phase = 1; state.u = (u - s.dA) / s.T;
      s.path.at(s.path.length * ease(state.u), _p, _q);
    } else if (u < s.dA + s.T + s.dB) {
      state.phase = 2; state.u = u - s.dA - s.T;
      _p.copy(s.B.p);
      const a = clamp(state.u / 6), b = clamp((state.u - s.dB + 6) / 6);
      _q.slerpQuaternions(s.inB, s.qB, ease(a));
      if (b > 0) _q.slerpQuaternions(s.qB, s.outB, ease(b));
    } else {
      state.phase = 3; state.u = (u - s.dA - s.T - s.dB) / s.T;
      const back = s.path.length * ease(state.u);
      s.path.at(s.path.length - back, _p, _q);
      if (!s.ore) _q.multiply(FLIP);
      else { _r.copy(_q).multiply(FLIP); _q.slerp(_r, ease(clamp((back - 150) / 250))); }
    }
    return state;
  }

  // One shuttle's lights: a nav lamp that reads far off with a short white strobe, a dim blue ion glow at the stern
  // while it speeds up and at the nose while it brakes, and white RCS puffs at lift-off and touchdown.

  function lights(s, i, st, t, size) {
    const on = st.phase === 1 || st.phase === 3, strobe = (t * .9 + i * .37) % 1 < .07;
    _b.set(0, 6, 0).applyQuaternion(_q).add(_p);
    if (on && strobe) G.set(s.nav, _b, 3.5, 3.5, 3.7, 2.2, 2.5, 1);
    else if (on && s.warm) G.set(s.nav, _b, 2.6, 1.5, .55, 2.2, 2.4, 1);
    else if (on) G.set(s.nav, _b, 2, 2.1, 2.4, 2.2, 2.4, 1);
    else if (strobe) G.set(s.nav, _b, 2.4, 2.4, 2.6, 1.2, 1.3, .3);
    else G.set(s.nav, _b, .7, .5, .3, 1.2, 1.3, .3);
    if (on) {
      const a = 6 - 12 * st.u, k = Math.abs(a) / 6;
      _f.set(a > 0 ? -size : size, 0, 0).applyQuaternion(_q).add(_p);
      G.set(s.drive, _f, .45 * k, .9 * k, 2.4 * k, 5 + size * .2, k > .2 ? 2 : 0, .6);
    } else G.off(s.drive);
    const edge = on ? Math.min(st.u, 1 - st.u) * s.T : 99;
    for (let j = 0; j < 2; j++) {
      const f = clamp(edge / 1.6 - j * .3);
      if (edge < 2.2 && f < 1) {
        _f.set((j ? -1 : 1) * size * .4, -1 - f * 4, (j ? 1 : -1) * 3).applyQuaternion(_q).add(_p);
        G.set(s.puff + j, _f, 1.2 * (1 - f), 1.2 * (1 - f), 1.3 * (1 - f), 3 + f * 9, 0, 0);
      } else G.off(s.puff + j);
    }
  }

  // Spot lamps: green while the spot's craft is inbound, white while it sits there, dim when empty.

  function spot(sp, st, end) {
    const here = end === 0 ? st.phase === 0 : st.phase === 2, inbound = end === 0 ? st.phase === 3 && st.u > .7 : st.phase === 1 && st.u > .7;
    if (inbound) G.color(sp.lamp, .3, 2.6, .6);
    else if (here) G.color(sp.lamp, 1.6, 1.5, 1.3);
    else G.color(sp.lamp, .25, .22, .2);
    G.size(sp.lamp, inbound ? 1.6 : .9);
  }

  // Stabilizer test burns: one cluster in turn every 140 s, and the cluster the camera stands near every 30 s.
  // Four bells on one side glow blue-white, each with a short tight plume.

  function burnOf(k, t, near) {
    let b = 0;
    if (k === Math.floor(t / 140) % 4) { const c = t % 140 - 30; if (c > 0 && c < 3) b = Math.sin(c / 3 * Math.PI); }
    if (k === near) { const c = t % 30 - 12; if (c > 0 && c < 3) b = Math.max(b, Math.sin(c / 3 * Math.PI)); }
    return b;
  }

  let frame = 0;
  return {
    update(t, dt, cam) {
      frame++;
      for (let i = 0; i < spaxies.length; i++) {
        const s = spaxies[i], st = where(s, t);
        spx.setMatrixAt(i, _m.compose(_p, _q, _s));
        lights(s, i, st, t, 9);
        spot(s.A, st, 0); spot(s.B, st, 1);
      }
      spx.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < ores.length; i++) {
        const s = ores[i], st = where(s, t);
        ore.setMatrixAt(i, _m.compose(_p, _q, _s));
        lights(s, i + 20, st, t, 18);
        spot(s.A, st, 0);
      }
      ore.instanceMatrix.needsUpdate = true;

      // Airlock puffs at a pad's tower door every 47 s.

      for (let k = 0; k < padList.length; k++) {
        const p = padList[k], c = (t + p.θ * 3.1) % 47;
        for (let j = 0; j < 3; j++) {
          const f = c - 3 - j * .12;
          if (f > 0 && f < 1) G.set(p.puff + j, _b.copy(p.door).addScaledVector(p.out, -1 - f * 3 - j).addScaledVector(p.n, 1 + j * .5), 1.3 * (1 - f), 1.3 * (1 - f), 1.4 * (1 - f), 2 + f * 8, 0, 0);
          else G.off(p.puff + j);
        }
      }

      // Beacons: red and white strobes at drifting periods.

      for (let q = 0; q < beacons.length; q++) {
        const b = beacons[q], u = (t / b.period + b.phase) % 1, k = u < .08 ? 1 : u < .16 ? .25 : .06;
        G.set(b.i, b.p, b.r * k, b.g * k, b.b * k, 2.2, 1.8, 1);
      }

      // Escape pods: green, and now and then one pod blinks red for a while.

      if (frame % 4 === 1) for (let k = 0; k < racks.length; k++) {
        const r = racks[k], n = Math.floor(t / 31 + k * .43), red = hash(n * 7 + k) < .3 ? Math.floor(hash(n * 13 + k) * NL) : -1;
        if (red !== r.red) { if (r.red >= 0) G.color(r.lamps + r.red, .12, 1.15, .32); r.red = red; }
        if (red >= 0) { if (Math.sin(t * 6) > 0) G.color(r.lamps + red, 2.4, .18, .1); else G.color(r.lamps + red, .4, .04, .03); }
      }

      // Stabilizers.

      let near = -1, nd = 900;
      if (cam) for (let k = 0; k < rockets.length; k++) { const d = cam.position.distanceTo(rockets[k].at); if (d < nd) { nd = d; near = k; } }
      const side = Math.floor(t / 280) % 2 ? 1 : -1;
      for (let k = 0; k < rockets.length; k++) {
        const r = rockets[k], burn = burnOf(k, t, near);
        for (let j = 0; j < 8; j++) {
          const e = r.exits[j];
          if (burn > 0 && e.s === side) G.set(r.glow + j, e.p, 1.2 * burn, 1.6 * burn, 2.6 * burn, 4.5, 1.4, .6);
          else G.off(r.glow + j);
        }
        for (let j = 0; j < 12; j++) {
          const e = r.exits[(side > 0 ? 4 : 0) + (j & 3)], g = j >> 2, flick = .85 + .15 * Math.sin(t * 40 + j * 1.7);
          if (burn > 0) {
            const k = burn * flick * (1 - g * .3);
            G.set(r.plume + j, _b.copy(e.p).addScaledVector(e.dir, 3 + g * 12 + g * g * 4), (1.6 - g * .5) * k, (1.9 - g * .4) * k, 2.6 * k, 6 - g * 1.5, 1.2, .5);
          } else G.off(r.plume + j);
        }
      }

      // Welding flashes on the platforms.

      for (let k = 0; k < plats.length; k++) {
        const p = plats[k], W = WELD[p.kind];
        for (let j = 0; j < 3; j++) {
          const n = Math.floor(t * 7 + j * 3.3 + k * 11);
          if (hash(n) < .3) G.set(p.weld + j, _b.set(W[j][0], W[j][1], W[j][2]).applyMatrix4(p.M), 2.4, 2.6, 3.2, 3, 1.4, .5);
          else G.off(p.weld + j);
        }
      }

      shaft.update(t, cam);
      G.flush();
    },
  };
}

const WELD = [[[-30, 70, 20], [-10, 20, -24], [10, 60, -24]], [[0, 96, 30], [0, -40, 90], [0, 88, -50]], [[40, 30, 18], [-56, 14, -14], [-90, 14, 12]]];
