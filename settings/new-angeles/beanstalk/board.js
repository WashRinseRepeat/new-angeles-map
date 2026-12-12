// Boarding the Beanstalk in the maglev hall under the Root (landmarks/hall.js), and leaving it there.
// Up: the camera drops from the map into the Center Loop's west portal, flies down its tunnel and comes out over the
// platforms into the horn. It glides across the floor to the up dock as the rider's pod rolls out on the belt, its
// door open, follows it up over the anchor, and watches its grips close on the edge cables from in front. Then it
// glides in through the pod's door and turns into the seat as the door shuts, and the pod kicks off up the horn. It
// bursts from the throat, passes the dock collars without stopping, and meets the climb (climb.js) above them at
// the same height and speed, where beanstalk.js rides on.
// Down: the same in reverse. The pod leaves the climb above the collars, drops through the throat onto the -z face
// and brakes down the horn. The camera steps out to watch the grips open, follows the pod down the belt to the
// unloading dock, and crosses to a platform as a train glides in. Then it rises up the horn and out of the throat
// to the map's view over the Root (beanstalk.js LAND), where the map takes over. The map's own orbit cannot stay
// in the hall, since on a relief it lifts its target onto the ground.
// The hall draws only while the camera is under ground, so the run sets the hall's view mode (hall.js view). The
// hall and the city swap in the throat, each step on the first frame where nothing it adds or takes away is in
// view (unseen). Going down, the pod changes faces at the step where the city stops drawing: the throat looks the
// same half a turn round. Heights are meters over the Root's ground, as in climb.js; places are in the hall's
// frame: x and z from the Root, y in world meters. Times, speeds and the camera's moves are INVENTED.

import * as THREE from 'three';
import { CENTRE_API } from '../../../engine/api.js';
import { BUNDLES, ROUTES, STATIONS, TRAFFIC, UNDER } from '../../../engine/transport.js';
import { groundAt } from '../../../engine/relief.js';
import { IN } from './climb.js';

const smooth = THREE.MathUtils.smoothstep, smoother = THREE.MathUtils.smootherstep, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const D2R = Math.PI / 180, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// RUN is the horn's seconds from the clamp to the join, at a steady acceleration. FOLLOW is the stretch round the
// join where the view blends into the climb's, TAIL the part of it past the join.

export const RUN = 6.6, FOLLOW = 2.7, TAIL = 1.5;

// A cubic through keys { t, v: [...] } at their times. Inner keys take a slope from both neighbours, weighted by
// the gaps, so uneven gaps do not overshoot. End keys rest unless a key sets its slope m.

function keyed(keys) {
  const n = keys.length, D = keys[0].v.length;
  const m = keys.map((k, i) => {
    if (k.m) return k.m;
    if (i === 0 || i === n - 1) return new Array(D).fill(0);
    const a = keys[i - 1], b = keys[i + 1], ha = k.t - a.t, hb = b.t - k.t;
    return k.v.map((v, j) => ((v - a.v[j]) / ha * hb + (b.v[j] - v) / hb * ha) / (ha + hb));
  });
  return (t, out = []) => {
    if (t <= keys[0].t || t >= keys[n - 1].t) { const k = keys[t <= keys[0].t ? 0 : n - 1]; for (let j = 0; j < D; j++) out[j] = k.v[j]; return out; }
    let i = 0;
    while (t > keys[i + 1].t) i++;
    const a = keys[i], b = keys[i + 1], h = b.t - a.t, u = (t - a.t) / h, u2 = u * u, u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = 3 * u2 - 2 * u3, h11 = u3 - u2;
    for (let j = 0; j < D; j++) out[j] = h00 * a.v[j] + h10 * h * m[i][j] + h01 * b.v[j] + h11 * h * m[i + 1][j];
    return out;
  };
}

// Yaw and pitch from one point to another, as the camera's YXZ angles.

const aim = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2]; return [Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))]; };
const key = (t, p, a, m) => ({ t, v: [...p, ...a], m });

// Keys turn their yaw the short way from the key before.

function unwrap(keys) {
  for (let i = 1; i < keys.length; i++) keys[i].v[3] = keys[i - 1].v[3] + wrap(keys[i].v[3] - keys[i - 1].v[3]);
  return keys;
}

// Points a part of the scene covers, in world meters, with the facing of their triangle: each triangle's corners,
// middle and edge middles, kept once per meter and facing. keep(x, y, z) picks the triangles by their middle. A
// two-sided material faces every way (a zero normal).

function samples(meshes, keep) {
  const out = [], seen = new Set(), v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], c = new THREE.Vector3(), q = new THREE.Vector3(), n = new THREE.Vector3();
  const put = p => {
    const k = `${Math.round(p.x)},${Math.round(p.y)},${Math.round(p.z)},${Math.round(n.x * 2)},${Math.round(n.y * 2)},${Math.round(n.z * 2)}`;
    if (!seen.has(k)) { seen.add(k); out.push(p.x, p.y, p.z, n.x, n.y, n.z); }
  };
  for (const o of meshes) {
    o.updateWorldMatrix(true, false);
    const pos = o.geometry.attributes.position, idx = o.geometry.index, count = idx ? idx.count : pos.count, both = o.material.side === THREE.DoubleSide;
    for (let i = 0; i < count; i += 3) {
      for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(pos, idx ? idx.getX(i + j) : i + j).applyMatrix4(o.matrixWorld);
      c.copy(v[0]).add(v[1]).add(v[2]).multiplyScalar(1 / 3);
      if (!keep(c.x, c.y, c.z)) continue;
      if (both) n.set(0, 0, 0); else n.subVectors(v[1], v[0]).cross(q.subVectors(v[2], v[0])).normalize();
      put(c);
      for (let j = 0; j < 3; j++) { put(v[j]); put(q.copy(v[j]).add(v[(j + 1) % 3]).multiplyScalar(.5)); }
    }
  }
  return new Float32Array(out);
}

// Whether any of the points lies in the camera's view and faces it, with a margin round the view's edges. Points
// come as x, y, z and a normal.

const _p = new THREE.Vector3();
function seen(cam, pts) {
  const ty = Math.tan(cam.fov * D2R / 2) * 1.08, tx = ty * cam.aspect, M = cam.matrixWorldInverse, c = cam.position;
  for (let i = 0; i < pts.length; i += 6) {
    const nx = pts[i + 3], ny = pts[i + 4], nz = pts[i + 5];
    if ((nx || ny || nz) && nx * (c.x - pts[i]) + ny * (c.y - pts[i + 1]) + nz * (c.z - pts[i + 2]) <= 0) continue;
    _p.set(pts[i], pts[i + 1], pts[i + 2]).applyMatrix4(M);
    if (_p.z < -cam.near && Math.abs(_p.x) < -_p.z * tx && Math.abs(_p.y) < -_p.z * ty) return true;
  }
  return false;
}

// ---------- the boarding ----------
// board(up) sets up both runs once the hall exists; up is the climb (climb.js). It returns null without a hall.
// train(wait) times a train into the hall and gives the platform a run down stands on.

export function board(up) {
  const hall = CENTRE_API.hall;
  if (!hall?.rider) return null;
  const R = hall.rig, { OX, OZ, G, TOP } = R, W = (x, y, z) => new THREE.Vector3(OX + x, y, OZ + z);
  const hC = R.YC - G, eyeY = IN.y, POD = [0, R.PY, R.PZ];

  // The join: the climb's time tJ where a steady acceleration from the clamp reaches its height and speed in RUN
  // seconds. law(u) is the pod's height u seconds into the horn.

  const runOf = t => 2 * (up.heightAt(t) - hC) / Math.max(1e-9, (up.heightAt(t + .005) - up.heightAt(t - .005)) / .01);
  let a = 4.5, b = 9;
  for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (runOf(m) > RUN) a = m; else b = m; }
  const tJ = b, T = runOf(tJ), hJ = up.heightAt(tJ), law = u => hC + (hJ - hC) * clamp(u / T, 0, 1) ** 2;

  // The Center Loop's track from its south portal through the hall and out of its west portal, by meters along it.

  const CL = ROUTES.find(r => r.name === 'Center Loop' && UNDER.get(r)?.length);
  const s0 = UNDER.get(CL)[0][0], track = s => { const p = CL.curve.getPointAt((((s0 + s) / CL.len) % 1 + 1) % 1); return [p.x - OX, p.y, p.z - OZ]; };

  // The west portal: the black plane that closes its trench while the tunnels hide (hall.js), with the way into the
  // tunnel as its normal, and the tunnel's far end at the hall's wall. Both as point grids.

  const W600 = W(...track(600)), mouth = BUNDLES.filter(b => b.line.length > 1).map(({ line, hw }) => ({ e: line.at(-1), f: line.at(-3) ?? line[0], hw }))
    .sort((a, b) => Math.hypot(a.e.x - W600.x, a.e.z - W600.z) - Math.hypot(b.e.x - W600.x, b.e.z - W600.z))[0];
  const mE = new THREE.Vector3(mouth.e.x, mouth.e.deck, mouth.e.z), mN = new THREE.Vector3(mouth.e.x - mouth.f.x, 0, mouth.e.z - mouth.f.z).normalize(), mS = new THREE.Vector3(-mN.z, 0, mN.x);
  const grid = (c, side, hw, y0, y1) => { const out = []; for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) { const l = (i / 8 * 2 - 1) * hw, y = y0 + (y1 - y0) * j / 8; out.push(c.x + side.x * l, y, c.z + side.z * l, 0, 0, 0); } return out; };
  const plane = grid(mE, mS, mouth.hw, mouth.e.deck - 3.2, groundAt(mouth.e.x, mouth.e.z) + 6.8);
  const fe = W(...track(545)), fe2 = W(...track(540)), feS = new THREE.Vector3(-(fe2.z - fe.z), 0, fe2.x - fe.x).normalize();
  const portal = new Float32Array(plane), tube = new Float32Array([...plane, ...grid(fe, feS, 4.4, fe.y - 3, fe.y + 6.2)]);

  // What each step of the swap adds or takes away. open: the throat's mouth and the air over it. root: the Root's
  // parts in the horn and round the throat, which draw with the city. horn: the horn round the throat and the
  // hall's tether in it. core: the crown and the dome.

  const open = [];
  for (const y of [TOP + .5, TOP + 6]) for (let r = 0; r <= 30; r += 3) for (let k = 0; k < 48; k++) open.push(OX + r * Math.cos(k / 48 * Math.PI * 2), y, OZ + r * Math.sin(k / 48 * Math.PI * 2), 0, 0, 0);
  const ring = (x, z) => Math.hypot(x - OX, z - OZ);
  const root = samples(hall.roots.filter(o => !o.userData.core), (x, y, z) => y > TOP - 140 && y < TOP + 80 && ring(x, z) < (y <= TOP ? R.hornR(y) : 60));
  const opening = new Float32Array([...open, ...root]);
  const hornPts = [];
  for (let y = TOP - 220; y <= TOP; y += 6) {
    for (let k = 0; k < 64; k++) { const r = R.hornR(y) - 2, a = k / 64 * Math.PI * 2; hornPts.push(OX + r * Math.cos(a), y, OZ + r * Math.sin(a), 0, 0, 0); }
    for (const [x, z] of [[0, 0], [5.9, 1.4], [-5.9, 1.4], [5.9, -1.4], [-5.9, -1.4]]) hornPts.push(OX + x, y, OZ + z, 0, 0, 0);
  }
  const hornSet = new Float32Array(hornPts), core = samples(hall.roots.filter(o => o.userData.core), () => true);

  // The rider faces out from its face, turned to where the Root's parts round the throat lie farthest from the
  // view's edges: through the gap between two fins. YAW is the turn off straight out.

  const eye = [IN.x, IN.z], ang = [];
  for (const P of [root, core]) for (let i = 0; i < P.length; i += 6) if (P[i + 1] < TOP + 30 && P[i + 1] > TOP - 120) ang.push(Math.atan2(-(P[i] - OX - eye[0]), -(P[i + 2] - OZ - eye[1])));
  let YAW = 0, best = -1;
  for (let d = -25; d <= 25; d += .5) {
    const y = Math.PI + d * D2R, gap = Math.min(...ang.map(q => Math.abs(wrap(q - y))));
    if (gap > best) { best = gap; YAW = d * D2R; }
  }

  // The pod's way up: along the up belt out of its dock to the belt's end, onto the face, then up the horn.

  const BELT = hall.belts.up, BL = BELT.slice(1).reduce((s, q, i) => s + Math.hypot(...q.map((v, k) => v - BELT[i][k])), 0);
  const walk = (path, s, out) => {
    for (let i = 1; i < path.length; i++) {
      const p = path[i - 1], q = path[i], L = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
      if (s <= L || i === path.length - 1) { const u = clamp(s / L, 0, 1); for (let k = 0; k < 3; k++) out[k] = p[k] + (q[k] - p[k]) * u; return out; }
      s -= L;
    }
    return out;
  };

  // ---------- up ----------
  // Times in seconds from the click: the camera comes out into the horn by REVEAL, the pod rolls from ROLL to
  // BELT_END, slides onto the face and its grips shut by SHUT, the camera is in the seat by KICK, and the pod
  // kicks off up the horn. The climb takes over at J.

  const U = { REVEAL: 4.6, ROLL: 5.2, BELT_END: 9.0, SHUT: 10.2, DOOR: 12.1, KICK: 12.6 };
  U.J = U.KICK + T;
  const D0 = 12;
  const podUp = (s, out = []) => {
    if (s < U.KICK) {
      walk(BELT, D0 + (BL - D0) * smooth(s, U.ROLL, U.BELT_END), out);
      out[2] = s < U.BELT_END ? out[2] : R.OPEN * (1 - smoother(s, U.BELT_END, U.BELT_END + .5));
    } else { out[0] = 0; out[1] = G + law(s - U.KICK); out[2] = 0; }
    return out;
  };
  const gripUp = s => smoother(s, U.SHUT - .7, U.SHUT), lockUp = s => s < U.SHUT ? 0 : Math.exp(-(s - U.SHUT) / .3);

  // Where the eye sits and how it looks, for a pod at origin o on face f.

  const eyeAt = (o, f) => [o[0] + f * IN.x, o[1] + eyeY, o[2] + f * IN.z];

  // The vantage for the clamp: high in front of the face and a little off to the door's side, looking down on the
  // frame, so both jaws swing round the ribbon's edges in plain view. It pulls back on narrow screens.

  const vantage = (aspect, f = 1) => {
    const k = clamp(1.6 / aspect, 1, 5);
    return [-f * 2 * k, R.YC + 26 + 4 * k, f * (14 * k + 1)];
  };

  function upKeys(from, aspect) {
    const mouth = track(600), V = vantage(aspect), clampAim = [0, R.YC, 1], pc = s => { const o = podUp(s); return [o[0] + POD[0], o[1] + POD[1], o[2] + POD[2]]; };
    const pod = s => pc(s), side = (s, dx, dy, dz) => { const p = pod(s); return [p[0] + dx, p[1] + dy, p[2] + dz]; };
    const k1 = [track(700)[0], track(700)[1] + 30, track(700)[2]], k2 = track(626).map((v, i) => v + (i === 1 ? 3.2 : 0)), k2b = track(592).map((v, i) => v + (i === 1 ? 2.6 : 0));
    const k3 = track(546).map((v, i) => v + (i === 1 ? 3.4 : 0)), plat = track(476), k4 = [plat[0] + 4, plat[1] + 9, plat[2] + 8];
    const k5 = [plat[0] + 30, plat[1] + 18, plat[2] + 12], dock = [-40, R.FLOOR + 16, 58], seat = eyeAt([0, R.YC, 0], 1);
    const door = [-R.PR - 4.5, seat[1], R.PZ], inDoor = [-R.PR + .6, seat[1], R.PZ];
    const dir = [k2[0] - k1[0], k2[1] - k1[1], k2[2] - k1[2]], L = Math.hypot(...dir), dist = Math.hypot(...k1.map((v, i) => v - from.p[i]));
    const v1 = Math.min(55, 2.5 * dist / 1.6) / L;
    return unwrap([
      key(0, from.p, from.a),
      key(1.6, k1, aim(k1, mouth), [...dir.map(v => v * v1), 0, 0]),
      key(2.3, k2, aim(k2, track(570))),
      key(2.75, k2b, [aim(k2b, track(560))[0], 30 * D2R]),
      key(3.35, k3, aim(k3, [track(500)[0], track(500)[1] + 6, track(500)[2]])),
      key(4.1, k4, [aim(k4, [0, TOP, 0])[0], 26 * D2R]),
      key(U.REVEAL, k5, [aim(k5, [0, TOP, 0])[0], 40 * D2R]),
      key(6.3, dock, aim(dock, [0, R.YD + 14, R.DOOR])),
      key(7.6, side(7.6, -34, 9, -14), aim(side(7.6, -34, 9, -14), pod(7.6))),
      key(8.7, side(8.7, -26, 13, -6), aim(side(8.7, -26, 13, -6), pod(8.7))),
      key(9.4, V, aim(V, clampAim), [0, 0, 0, 0, 0]),
      key(10.7, V.map((v, i) => v * (i === 1 ? 1 : .93) + (i === 1 ? -.6 : 0)), aim(V, clampAim), [0, 0, 0, 0, 0]),
      key(11.25, [door[0] - 9, door[1] + 4, door[2] + 3], [-Math.PI / 2 + .25, -8 * D2R]),
      key(11.65, door, [-Math.PI / 2, -3 * D2R]),
      key(12.0, inDoor, [-Math.PI / 2, 0]),
      key(U.KICK, seat, [-Math.PI + YAW, 14 * D2R]),
    ]);
  }

  // The horn's view by the eye's height e over the throat's mouth: up the wall, higher through the throat, and out
  // over the crown, where it comes down to the city as the dome falls away.

  const hornPitch = e => lerp(lerp(lerp(14, 30, smooth(e, -330, -250)), 42, smooth(e, -40, -5)), 0, smooth(e, 12, 80)) * D2R;

  // ---------- down ----------
  // Times from the run's start, TAIL seconds before the join. The pod brakes down the horn onto the clamp by
  // CLAMP, the camera steps out through the door, the grips open, the pod leaves the face and rides the down belt
  // to its dock by DOCK, the camera crosses to the platform by PLAT, and rises to the map's view by END.

  const Dn = { CLAMP: TAIL + T };
  Object.assign(Dn, { OUT: Dn.CLAMP + 1.7, OPEN: Dn.CLAMP + 2.6, OFF: Dn.CLAMP + 3.3, DOCK: Dn.CLAMP + 7.4, PLAT: Dn.CLAMP + 10.4 });
  Dn.END = Dn.PLAT + 9;
  const BELT_D = hall.belts.down, BLD = BELT_D.slice(1).reduce((s, q, i) => s + Math.hypot(...q.map((v, k) => v - BELT_D[i][k])), 0), BACK = [...BELT_D].reverse();
  const podDown = (s, out = []) => {
    if (s < Dn.CLAMP) { out[0] = 0; out[1] = G + law(Dn.CLAMP - s); out[2] = 0; }
    else if (s < Dn.OFF + .5) { out[0] = 0; out[1] = R.YC; out[2] = -R.OPEN * smoother(s, Dn.OFF, Dn.OFF + .5); }
    else walk(BACK, (BLD - D0) * smooth(s, Dn.OFF + .5, Dn.DOCK), out);
    return out;
  };
  const gripDown = s => 1 - smoother(s, Dn.OPEN - .7, Dn.OPEN), lockDown = s => s < Dn.OPEN - .7 ? 0 : Math.exp(-(s - Dn.OPEN + .7) / .3);

  // The platform: the hall's station on whichever loop a train reaches soonest, standing on its open side, and the
  // way that train comes in. The camera comes onto it from over, above the trains.

  const halls = STATIONS.filter(st => st.route.lap && st.name === 'The Beanstalk');
  function platform(st) {
    const Rt = st.route, p = Rt.curve.getPointAt(st.u), t = Rt.curve.getTangentAt(st.u).setY(0).normalize(), k = st.sides?.[1] ? 1 : -1;
    const x = new THREE.Vector3(t.z, 0, -t.x).multiplyScalar(k), g = Rt.segs?.find(g => g.D == null && g.st === st);
    const from = -(g?.dir ?? 1) * (Rt.sign ?? 1), at = (lat, y, along) => [p.x - OX + x.x * lat + t.x * along, p.y + y, p.z - OZ + x.z * lat + t.z * along];
    return { st, stand: at(6.2, 2.7, from * -14), over: at(6.2, 8, from * -32), look: at(1, 3, from * 60), from };
  }

  // Shifts the chosen loop's timetable, while the city is out of sight, so a train comes to rest at the platform
  // `wait` seconds from now. Picks the loop that needs the smaller shift.

  function timeTrain(wait) {
    const rate = TRAFFIC.speed / .3;
    let pick = null;
    for (const st of halls) {
      const Rt = st.route, i = Rt.segs?.findIndex(g => g.D == null && g.st === st);
      if (!Rt.trains?.length || i == null || i < 0 || rate <= 0) continue;
      const P = Rt.P, H = P / Rt.trains.length, sign = Rt.sign ?? 1, start = Rt.segs.slice(0, i).reduce((s, g) => s + g.T, 0), arrive = sign > 0 ? start : start + Rt.segs[i].T;
      const next = (((sign > 0 ? arrive - Rt.t : Rt.t - arrive) % H) + H) % H, shift = wrap((next - wait * rate) / H * Math.PI * 2) / (Math.PI * 2) * H;
      if (!pick || Math.abs(shift) < Math.abs(pick.shift)) pick = { st, Rt, shift: shift * sign };
    }
    if (pick) pick.Rt.t += pick.shift;
    return pick ? platform(pick.st) : platform(halls[0]);
  }

  function downKeys(aspect, plat, L) {
    const V = vantage(aspect, -1), seat = eyeAt([0, R.YC, 0], -1), door = [R.PR + 4.5, seat[1], -R.PZ], inDoor = [R.PR - .6, seat[1], -R.PZ];
    const clampAim = [0, R.YC, -1], pc = s => { const o = podDown(s); return [o[0] - POD[0], o[1] + POD[1], o[2] - POD[2]]; };
    const side = (s, dx, dy, dz) => { const p = pc(s); return [p[0] + dx, p[1] + dy, p[2] + dz]; };
    const dockFront = [-26, R.FLOOR + 14, -60], dockAim = [0, R.YD + 12, -R.DOOR - 10];
    const rise = [plat.stand[0] * .55, R.FLOOR + 120, plat.stand[2] * .55], throat = [IN.x, TOP - 80, IN.z], mouth = [IN.x, TOP + 30, IN.z];
    const lc = [L.C.x - OX, L.C.y, L.C.z - OZ], lt = [L.T.x - OX, L.T.y, L.T.z - OZ], turn = mouth.map((v, i) => lerp(v, lc[i], .3));
    return unwrap([
      key(Dn.CLAMP, seat, [YAW, 14 * D2R]),
      key(Dn.CLAMP + .6, inDoor, [-Math.PI / 2, 0]),
      key(Dn.CLAMP + 1.1, door, [-Math.PI / 2, -4 * D2R]),
      key(Dn.OUT, V, aim(V, clampAim), [0, 0, 0, 0, 0]),
      key(Dn.OFF, V.map((v, i) => v * (i === 1 ? 1 : .93) + (i === 1 ? -.6 : 0)), aim(V, clampAim), [0, 0, 0, 0, 0]),
      key(Dn.OFF + .8, side(Dn.OFF + .8, -20, 34, 2), aim(side(Dn.OFF + .8, -20, 34, 2), pc(Dn.OFF + .8))),
      key(Dn.OFF + 1.6, side(Dn.OFF + 1.6, -22, 10, 6), aim(side(Dn.OFF + 1.6, -22, 10, 6), pc(Dn.OFF + 1.6))),
      key(Dn.OFF + 3, side(Dn.OFF + 3, -24, 6, 12), aim(side(Dn.OFF + 3, -24, 6, 12), pc(Dn.OFF + 3))),
      key(Dn.DOCK, dockFront, aim(dockFront, dockAim)),
      key(Dn.PLAT - 1, plat.over, aim(plat.over, plat.look)),
      key(Dn.PLAT, plat.stand, aim(plat.stand, plat.look), [0, 0, 0, 0, 0]),
      key(Dn.PLAT + 1.4, plat.stand.map((v, i) => v + (i === 1 ? .3 : 0)), aim(plat.stand, plat.look), [0, 0, 0, 0, 0]),
      key(Dn.PLAT + 3.4, rise, [aim(rise, [0, TOP, 0])[0], 38 * D2R]),
      key(Dn.PLAT + 4.8, throat, [Math.PI + YAW, 30 * D2R]),
      key(Dn.PLAT + 5.8, mouth, [Math.PI + YAW, 42 * D2R]),
      key(Dn.PLAT + 6.8, turn, aim(lc, lt), [...lc.map((v, i) => (v - mouth[i]) / (Dn.END - Dn.PLAT - 5.8)), 0, 0]),
      key(Dn.END, lc, aim(lc, lt)),
    ]);
  }

  // ---------- runs ----------
  // A run poses the map's camera for its clock s, places the rider's pod and steps the hall's view (hall.js view).
  // Its steps go one way: up 'open', 'tunnel', 'hall', 'both', 'city', null; down null, 'city', 'both', 'hall', and
  // out again. pops counts steps forced while their parts were in view.

  const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q = new THREE.Vector3(), out = [];
  function start(dir, cam, from) {
    const run = { dir, s: 0, face: 1, mode: null, steps: dir > 0 ? UP_STEPS : DOWN_STEPS, step: 0, pops: 0, keys: null, hop: 0, plat: null, land: null, END: dir > 0 ? U.J + TAIL : Dn.END };
    if (dir > 0) {
      _e.setFromQuaternion(from.Q, 'YXZ');
      run.keys = keyed(upKeys({ p: [from.C.x - OX, from.C.y, from.C.z - OZ], a: [_e.y, _e.x] }, cam.aspect));
      run.hop = Math.min(250, from.C.distanceTo(W(...track(700))) * .15);
      hall.hold('up', true);
    } else {
      hall.hold('up', true); hall.hold('down', true);
    }
    return Object.assign(run, {
      // The climb's time while the run covers it, for the HUD and the hand back to beanstalk.js.
      t: () => (dir > 0 ? tJ + Math.max(0, run.s - U.J) : tJ + Math.max(0, TAIL - run.s)),
      pose: c => pose(run, c),
      platform: wait => { run.plat = timeTrain(wait); },
      // Seconds from now until the camera stands on the platform, for a run that starts at the climb's time t.
      until: t => t - (tJ + TAIL) + Dn.PLAT + 1.4,
      stop: () => { hall.rider(null); hall.view(null); hall.hold('up', false); hall.hold('down', false); },
    });
  }

  // The view steps, in order for each way. A step waits for its zone, by the eye's height e over the throat's
  // mouth or by when(), and for its parts to be out of view; past the zone, or the run's time by, it goes anyway.

  const UP_STEPS = [
    { mode: 'open', when: () => true, by: 0, pts: null },
    { mode: 'tunnel', when: () => true, by: 2, pts: portal },
    { mode: 'hall', when: (run, cam) => cam.position.distanceTo(mE) < 60 && _q.copy(cam.position).sub(mE).dot(mN) > 2, by: 3.2, pts: tube },
    { mode: 'both', from: -110, to: -40, pts: opening },
    { mode: 'city', from: 2, to: 26, pts: hornSet },
    { mode: null, from: 4, to: 70, pts: core },
  ];
  const DOWN_STEPS = [
    { mode: 'city', from: 300, to: 40, pts: core },
    { mode: 'both', from: 40, to: 3, pts: hornSet },
    { mode: 'hall', from: -40, to: -110, pts: opening, flip: true },
  ];
  const OUT_STEPS = UP_STEPS.slice(3);
  function viewStep(run, cam, e) {
    const st = run.steps[run.step];
    if (!st) return false;
    const up = st.to > st.from;
    const inZone = st.when ? st.when(run, cam) : up ? e >= st.from : e <= st.from, past = st.when ? run.s > st.by : up ? e > st.to : e < st.to;
    if (!inZone) return false;
    cam.updateMatrixWorld();
    const hidden = !st.pts || !seen(cam, st.pts);
    if (!hidden && !past) return false;
    if (!hidden) run.pops++;
    run.mode = st.mode;
    run.step++;
    hall.view(st.mode);
    return !!st.flip;
  }

  function pose(run, cam) {
    const s = run.s, lift = cam.position;
    let h, o = [0, 0, 0], grip = 1, door = 0, lock = 0, belt = null, f = run.face, rideOn = true;
    if (run.dir > 0) {
      o = podUp(s);
      h = o[1] - G;
      grip = gripUp(s); lock = lockUp(s);
      door = 1 - smoother(s, U.DOOR, U.DOOR + .5);
      belt = s < U.BELT_END ? 'up' : null;
      if (s < U.KICK) {
        run.keys(s, out);
        out[1] += run.hop * Math.sin(Math.PI * clamp(s / 1.6, 0, 1)) ** 2;
        lift.set(OX + out[0], out[1], OZ + out[2]);
        cam.quaternion.setFromEuler(_e.set(out[4], out[3], 0));
        viewStep(run, cam, lift.y - TOP);
      } else horn(run, cam, o, U.J - s);
    } else {
      o = podDown(s);
      h = o[1] - G;
      if (s < Dn.CLAMP) horn(run, cam, o, s - TAIL);
      else if (s < Dn.END) {
        if (!run.down) {
          run.down = keyed(downKeys(cam.aspect, run.plat ?? platform(halls[0]), run.land));
          run.face = f = -1;
        }
        run.down(s, out);
        lift.set(OX + out[0], out[1], OZ + out[2]);
        cam.quaternion.setFromEuler(_e.set(out[4], out[3], 0));
      }
      grip = gripDown(s); lock = lockDown(s);
      door = smoother(s, Dn.CLAMP + .1, Dn.CLAMP + .6);
      belt = s > Dn.OFF + .5 && s < Dn.DOCK + 1 ? 'down' : null;
      rideOn = s < Dn.DOCK + 2;

      // Past the dock the camera rises out of the hall and through the throat, stepping the view out again.

      if (s > Dn.PLAT) {
        if (run.steps !== OUT_STEPS) { run.steps = OUT_STEPS; run.step = 0; }
        viewStep(run, cam, lift.y - TOP);
      }
    }

    // The pod hides round the eye: its hull fades as the camera comes within a few meters, and the door's leaves
    // stay until they shut behind it.

    const f2 = run.face, pc = _q.set(OX + o[0] + f2 * POD[0], o[1] + POD[1], OZ + o[2] + f2 * POD[2]);
    const off = Math.hypot(Math.hypot(lift.x - pc.x, lift.z - pc.z) - R.PR, Math.max(0, Math.abs(lift.y - pc.y) - 6));
    const inside = Math.hypot(lift.x - pc.x, lift.z - pc.z) < R.PR && Math.abs(lift.y - pc.y) < 13;
    const hullK = inside ? 0 : smooth(off, 2, 6.5);
    hall.rider(rideOn ? { x: o[0], y: o[1], z: o[2], face: f2, grip, door, lock, belt, hull: hullK, leaves: inside ? smooth(door, 0, .25) : 1 } : null);
    return { h, eye: lift.y - G };
  }

  // The horn: the eye rides in the pod, looking out and up the wall. d is the seconds from the join into the hall's
  // side: negative while the pod is on the climb's curve, at the climb's time tJ - d. Within FOLLOW of the join the
  // view blends into the climb's own at the same time, and on the climb's side the camera takes the climb's eye.

  function horn(run, cam, o, d) {
    const f = run.face, e0 = o[1] + eyeY - TOP;
    let h = o[1] - G, t = tJ;
    if (d < 0) { t = tJ - d; h = up.heightAt(t); o[1] = G + h; }
    const P = eyeAt(o, f), yaw = (f > 0 ? Math.PI : 0) + YAW, pitch = hornPitch(o[1] + eyeY - TOP);
    cam.position.set(OX + P[0], P[1], OZ + P[2]);
    const w = smoother(-d, -1.2, TAIL);
    let qy = yaw, qp = pitch;
    if (w > 0) {
      up.pose(Math.max(t, 0), h);
      _e.setFromQuaternion(up.cam.quaternion, 'YXZ');
      qy = yaw + wrap(_e.y - yaw) * w; qp = lerp(pitch, _e.x, w);
      if (d < 0) { cam.position.copy(up.cam.position); cam.position.x += OX; cam.position.y += G + h; cam.position.z += OZ; }
    }
    cam.quaternion.setFromEuler(_e.set(qp, qy, 0));

    // The view steps through the throat. Going down, the step that stops the city also moves the pod to the -z
    // face: the eye and the view turn half round the tether, and the frame stays the same.

    const e = cam.position.y - TOP;
    if (viewStep(run, cam, e)) { run.face = -1; return horn(run, cam, o, d); }
    return e0;
  }

  return { tJ, T, U, Dn, YAW, start, law, hC, train: timeTrain };
}
