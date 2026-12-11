// Farside's life. Every time, path and look here is INVENTED; the traffic itself is canon (SotB:7358-7360, 7436).
//
//   Launch, every 6.25 s: the bowl's five coil rings pulse from the inside out over 1.2 s, then a pod leaves the
//   bore along +y, bright for 2 s while the rings push it, then a fading point for 20 s. Older pods recede as a faint
//   stream with thruster blinks, on a shortened path so the stream stays in frame at home.
//   Helium-3, every 90 s: a canister drifts in from above Farside toward the pier's tip, a tug meets it and eases it
//   into the cradle, the cradle's lamps turn from amber to green as it closes, and it rides the pier down into its
//   shaft, then climbs back empty.
//   Freighters, one every 2 min, into caverns 2 and 4 in turn: a long braking approach on a dim blue ion glow with
//   the drive leading, a turn and a descent into the cavern's open mouth on white RCS puffs while its lane lights
//   chase, a slide back under the hood, a stay, and a departure along the same path.
//   Steady: berthed ships, welding at the one under repair, beacons, comms dishes tracking, airlock puffs.
//
//   life(ctx, K, opts) -> { attach(made), update(t) }; attach takes kit.finish()'s result for the glow gains.

import { points } from './fx.js';
import { freighter, tug, canister, collar, finger, dish, movers, NAV } from './craft.js';
import { FLOOD, softCap } from './kit.js';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp01 = x => Math.min(1, Math.max(0, x));
const hash = n => { const s = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };

export function life(ctx, K, { caves, pier, bowl, pts, armEnds, hatches, dishes }) {
  const { THREE } = ctx, V = THREE.Vector3, M4 = THREE.Matrix4, Q = THREE.Quaternion;
  const UP = new V(0, 1, 0);

  // ---------- craft ----------

  const gF = freighter(THREE, ctx.rng), gT = tug(THREE), gC = canister(THREE), gK = collar(THREE), gG = finger(THREE), gD = dish(THREE);
  const PART = { f0: 0, f1: 1, tug: 2, can: 3, collar: 4, finger: 5, dish: 9 };
  const MV = movers(THREE, [gF, gF.clone(), gT, gC, gK, gG, gG, gG, gG, gD, gD, gD, gD], ctx.patch);
  ctx.group.add(MV.mesh);

  // A frame with +z along z and +y as close to y as it can be.

  const frame = (z, y, p, out = new M4()) => {
    const zz = z.clone().normalize(), xx = new V().crossVectors(y, zz);
    if (xx.lengthSq() < 1e-8) xx.crossVectors(Math.abs(zz.x) < .9 ? new V(1, 0, 0) : new V(0, 0, 1), zz);
    xx.normalize();
    return out.makeBasis(xx, new V().crossVectors(zz, xx), zz).setPosition(p);
  };

  // Floodlight at a point, from the district's lamps, for craft that move through them.

  const lamps = K.lamps;
  const floodAt = (p, out) => {
    let r = 0, g = 0, b = 0;
    for (const l of lamps) {
      const d2 = p.distanceToSquared(l.p), r2 = l.range * l.range;
      if (d2 >= r2) continue;
      const q = 1 - d2 / r2, e = l.power * 2.2 * FLOOD * .55 * q * q / (1 + 9 * d2 / r2);
      r += e * l.color[0]; g += e * l.color[1]; b += e * l.color[2];
    }
    return softCap(r, g, b, out);
  };

  // ---------- berthed craft (static) ----------

  const berth = (cv, dx, dz) => {
    const p = cv.fp(dx, 17, dz);
    return frame(cv.xa, cv.c, p);
  };
  // C1's ship under repair sits in the open mouth, its stern under the hood; C3's ship lies under the hood.

  const C1 = caves[0], C3 = caves[2];
  const repair = berth(C1, -8, C1.zf - 4);
  K.put('vcol', gF, repair);
  K.put('vcol', gF, berth(C3, 6, C3.zf + 25));
  const H = C1.hall;
  K.put('vcol', gF, frame(C1.za, C1.c, C1.fp(0, 17, (H.z0 + H.z1) / 2)));
  const pAxis = new V(0, 1, 0).transformDirection(pier.Pm), pSide = new V(0, 0, 1).transformDirection(pier.Pm);
  for (const i of [2, 7]) K.put('vcol', gT, frame(pAxis.clone().negate(), pSide, armEnds[i].clone().addScaledVector(pSide, 36)));

  // ---------- lights ----------

  const N = 220, G = points(THREE, N);
  ctx.group.add(G.points);
  let used = 0;
  const slot = k => { const i = used; used += k; if (used > N) console.error('farside: out of light points', used); return i; };
  const beacons = pts.filter(p => p.kind === 'beacon').map((b, k) => ({ ...b, i: slot(1), phase: k * .29 }));
  const lanes = caves.map(cv => cv.lanes.map(row => row.map(p => ({ p, i: slot(1) }))));
  const ships = [0, 1].map(f => ({ f, nav: slot(NAV.freighter.length), ion: slot(3), rcs: slot(4) }));
  const tugL = { nav: slot(3), rcs: slot(2) }, canL = slot(1), cradle = slot(4);
  const LAUNCH = 6.25, FLIGHT = 22, AGE = 25, PODS = Math.ceil(FLIGHT / LAUNCH), STREAMED = 40;
  const pod = slot(PODS), trail = slot(10), stream = slot(STREAMED);
  const weld = slot(3), puffs = slot(hatches.length);
  const welds = [[13.6, 6, 9], [13.6, -2, -8], [8, 13.4, 26]].map(([x, y, z]) => new V(x, y, z).applyMatrix4(repair));

  // ---------- freighters ----------

  // Two freighters on a 240 s cycle, 120 s apart: caverns 2 and 4. The arrival runs 0-114 s: the approach, the
  // turn, the descent into the open mouth (O) and the slide under the hood to the berth (B). The stay lasts to
  // 200 s, and the departure plays the arrival backwards in 40 s.

  const PERIOD = 240, BRAKE = 66, TURN = 80, DOWN = 100, SLIDE = 114, STAY = 200;
  const runs = [caves[1], caves[3]].map((cv, f) => {
    const O = cv.fp(0, 17, (cv.zf - cv.h / 2) / 2), B = cv.fp(0, 17, cv.zf + 24), Hd = O.clone().addScaledVector(cv.c, cv.depth + 240);
    const side = new V(-Math.sin(cv.φ * Math.PI / 180), 0, Math.cos(cv.φ * Math.PI / 180));
    const din = cv.c.clone().multiplyScalar(.5).addScaledVector(UP, .75).addScaledVector(side, f ? .45 : -.45).normalize();
    const S0 = Hd.clone().addScaledVector(din, 5200);
    const qB = new Q().setFromRotationMatrix(frame(din, cv.c, new V())), qD = new Q().setFromRotationMatrix(frame(cv.xa, cv.c, new V()));
    return { cv, f, O, B, Hd, S0, din, qB, qD, k: f ? 3 : 1 };
  });
  const _p = new V(), _q = new Q(), _m = new M4(), _s = new V(1, 1, 1), _v = new V(), _fl = [0, 0, 0];

  // The arrival at time u (0-114 s): position, attitude, drive and RCS levels.

  function arrival(r, u, out) {
    if (u < BRAKE) {
      const x = u / BRAKE;
      out.p.copy(r.S0).lerp(r.Hd, 1 - (1 - x) * (1 - x));
      out.q.copy(r.qB);
      out.ion = 1 - smooth(BRAKE - 6, BRAKE, u);
      out.rcs = 0;
    } else if (u < TURN) {
      out.p.copy(r.Hd);
      out.q.copy(r.qB).slerp(r.qD, smooth(BRAKE, TURN, u));
      out.ion = 0; out.rcs = 1;
    } else if (u < DOWN) {
      out.p.copy(r.Hd).lerp(r.O, smooth(TURN, DOWN, u));
      out.q.copy(r.qD);
      out.ion = 0; out.rcs = 1;
    } else {
      out.p.copy(r.O).lerp(r.B, smooth(DOWN, SLIDE, u));
      out.q.copy(r.qD);
      out.ion = 0; out.rcs = u < SLIDE - 2 ? 1 : 0;
    }
    return out;
  }
  const state = { p: new V(), q: new Q(), ion: 0, rcs: 0 };

  // ---------- helium-3 ----------

  const Pm = pier.Pm, axis = new V(0, 1, 0).transformDirection(Pm), pz = new V(0, 0, 1).transformDirection(Pm), px = new V(1, 0, 0).transformDirection(Pm);
  const pp = pier.pp, TIP = pp(0, pier.rest, 0), CAN = 19;
  const M = TIP.clone().addScaledVector(axis, CAN + 240);
  const Sc = M.clone().addScaledVector(axis.clone().multiplyScalar(.55).addScaledVector(UP, .85).addScaledVector(px, .25).normalize(), 3200);
  const PARK = pier.bay.clone().addScaledVector(px, 34);
  const RIDE = [pp(0, pier.rest, 0), pp(0, pier.rest, pier.rail), pp(0, pier.root + 10, pier.rail), pp(0, -40, pier.rail)];
  const segs = RIDE.slice(1).map((p, i) => p.distanceTo(RIDE[i])), total = segs.reduce((a, b) => a + b, 0);
  const along = (k, out) => {
    let d = clamp01(k) * total;
    for (let i = 0; i < segs.length; i++) { if (d <= segs[i] || i === segs.length - 1) return out.copy(RIDE[i]).lerp(RIDE[i + 1], Math.min(1, d / segs[i])); d -= segs[i]; }
    return out;
  };
  const baseC = frame(axis, pz, new V()), qC = new Q().setFromRotationMatrix(baseC);
  const qTug = new Q().setFromRotationMatrix(frame(axis.clone().negate(), pz, new V()));
  const qPark = new Q().setFromRotationMatrix(frame(px.clone().negate(), axis, new V()));
  const FING = [0, 1, 2, 3].map(j => { const a = j * Math.PI / 2 + Math.PI / 4; return new M4().makeTranslation(13 * Math.cos(a), 13 * Math.sin(a), 0).multiply(new M4().makeRotationZ(a)); });
  const _ry = new M4(), _c = new M4(), _cp = new V(), _tp = new V();

  // ---------- dishes ----------

  const dishBase = dishes.map(d => frame(new V().crossVectors(d.n, Math.abs(d.n.y) < .9 ? UP : new V(1, 0, 0)), d.n, d.p));
  dishBase.forEach((b, i) => MV.set(PART.dish + i, b, floodAt(dishes[i].p, [0, 0, 0])));
  const _rx = new M4(), _ryd = new M4();

  // ---------- update ----------

  let gains = null;
  const H3 = 90, STREAM = 2400 / (1 - Math.exp(-2));

  function update(t) {

    // Launch: ring pulses, the pod and its streak, the stream of older pods.

    const u = (t + 20) % LAUNCH;
    if (gains) {
      for (let k = 0; k < 5; k++) gains[1 + k] = .12 + 3.4 * Math.exp(-(((u - .3 * k) / .17) ** 2)) + 3.4 * Math.exp(-(((u - LAUNCH - .3 * k) / .17) ** 2));
      gains[6] = .6 + 1.4 * smooth(LAUNCH - 2.5, LAUNCH, u) + 3 * Math.exp(-(((u - 1.3) / .3) ** 2)) + 2 * Math.exp(-(((u - .2) / .4) ** 2));
    }
    // The pod leaves the core at 120 m/s, as traffic's core pods arrive, and the rings push it to 420 m/s.

    const fly = a => a < 2 ? bowl.floor - 60 + 120 * a + 75 * a * a : bowl.floor + 480 + 420 * (a - 2);
    // Every pod launched in the last FLIGHT seconds flies. Only the newest trails.

    for (let i = 0; i < PODS; i++) {
      const tp = u - 1.3 + i * LAUNCH;
      if (tp < 0 || tp >= FLIGHT) { G.off(pod + i); continue; }
      const y = fly(tp), bright = tp < 2, k = bright ? 1 : Math.pow(1 - (tp - 2) / 20, 1.6);
      G.set(pod + i, _p.set(0, y, 0), bright ? 4 : 2.6 * k + .05, bright ? 4.4 : 2.8 * k + .06, bright ? 5.2 : 3.4 * k + .08, bright ? 40 : 10 + 14 * k, bright ? 8 : 2 + 2 * k);
    }
    const tp = u - 1.3, v = tp < 2 ? 120 + 150 * tp : 420, fade = tp < 0 ? 0 : 1 - smooth(1.6, 2.6, tp);
    for (let i = 0; i < 10; i++) {
      const w = (1 - i / 10) * fade * 2;
      if (w > .01 && tp > i * .02) G.set(trail + i, _p.set(0, fly(tp) - (i + 1) * v * .03, 0), w * .7, w * .85, w * 1.2, 26 - i * 1.4, 5 - i * .3); else G.off(trail + i);
    }

    // The stream: slot j holds the pod launched j launches ago, at k = its age over AGE seconds. Slots close up with
    // height, as if receding, and keep each pod's bearing, so a pod moves on smoothly as it ages.

    const T = (t + 20 - 1.3) / LAUNCH, n = Math.floor(T), w = T - n;
    for (let j = 0; j < STREAMED; j++) {
      const k = (j + w) * LAUNCH / AGE, y = bowl.floor + 700 + STREAM * (1 - Math.exp(-k / 5)), s = 40 + 30 * k, a = hash(n - j) * 6.2832;
      const blink = (t + hash(n - j + .5) * 4.3) % 4.3 < .14 ? 2.2 : 1, fade = smooth(0, 1, k) * (1 - smooth(9.2, 10, k));
      const b = (1 - k / 14) * 4 * blink * fade;
      G.set(stream + j, _p.set(Math.cos(a) * s, y, Math.sin(a) * s), b * .72, b * .88, b * 1.25, 14, 3.4 * fade);
    }

    // Freighters.

    for (const r of runs) {
      const L = ships[r.f], uu = (t + 30 + r.f * 120) % PERIOD;
      let a = uu, dep = false;
      if (uu >= STAY) { a = SLIDE - (uu - STAY) * SLIDE / (PERIOD - STAY); dep = true; }
      if (a < SLIDE) arrival(r, a, state); else { state.p.copy(r.B); state.q.copy(r.qD); state.ion = 0; state.rcs = 0; }
      _m.compose(state.p, state.q, _s);
      MV.set(PART.f0 + r.f, _m, floodAt(state.p, _fl));
      NAV.freighter.forEach(([x, y, z, cr, cg, cb, sz, blink], i) => {
        const on = blink ? ((t / blink + i * .3) % 1 < .12 ? 1 : 0) : 1;
        if (on) G.set(L.nav + i, _v.set(x, y, z).applyMatrix4(_m), cr, cg, cb, sz, 1.6); else G.off(L.nav + i);
      });
      const ion = state.ion * (dep ? 1.15 : 1);
      NAV.ion.forEach(([x, y, z], i) => {
        if (ion > .01) G.set(L.ion + i, _v.set(x, y, z - 4).applyMatrix4(_m), .22 * ion, .4 * ion, 1.25 * ion, 16, 2.2 * ion);
        else G.off(L.ion + i);
      });
      NAV.rcs.forEach(([x, y, z], i) => {
        const ph = ((t * 1.1 + i * .37) % 1.2) / .5;
        if (state.rcs && ph < 1) G.set(L.rcs + i, _v.set(x + Math.sign(x) * (2 + 6 * ph), y, z).applyMatrix4(_m), 1.6 * (1 - ph), 1.65 * (1 - ph), 1.7 * (1 - ph), 3 + 9 * ph, 1.5);
        else G.off(L.rcs + i);
      });

      // The cavern's lanes: dim at rest, full while a ship is near, a chase while it turns and comes down.

      const near = !dep && a > BRAKE - 20 && a < SLIDE + 4 || dep && a > BRAKE - 4, chase = !dep && a > BRAKE && a < SLIDE;
      lanes[r.k].forEach((row, s) => row.forEach((l, n) => {
        const base = near ? 1 : .45, run = chase ? Math.max(0, 1 - Math.abs(((t * 9) % 12) - n) / 1.2) * 3 : 0;
        const k = base + run;
        G.set(l.i, l.p, s ? 1.9 * k : .22 * k, s ? .12 * k : 1.7 * k, s ? .08 * k : .3 * k, 4.5, 2.6);
      }));
    }
    for (const k of [0, 2]) lanes[k].forEach((row, s) => row.forEach(l => G.set(l.i, l.p, s ? .85 : .1, s ? .05 : .76, s ? .04 : .14, 4.5, 2.6)));

    // Helium-3.

    const h = (t + 8) % H3;
    let open = 1, cPos = TIP;
    if (h < 42) open = 1; else if (h < 46) open = 1 - smooth(42, 46, h); else if (h < 82) open = 0; else if (h < 84) open = smooth(82, 84, h); else open = 1;
    if (h >= 50 && h < 82) cPos = along(smooth(50, 82, h), _cp);
    else if (h >= 84 || h < 12) { const v = h >= 84 ? h - 84 : h + 6; cPos = along(1 - smooth(0, 18, v), _cp); }
    _c.compose(cPos, qC, _s);
    MV.set(PART.collar, _c, floodAt(cPos, _fl));
    for (let j = 0; j < 4; j++) MV.set(PART.finger + j, _m.copy(_c).multiply(FING[j]).multiply(_ry.makeRotationY(.7 * open)), _fl);

    // The cradle's lamps: amber while it waits open, green once it holds a canister.

    for (let j = 0; j < 4; j++) {
      const a = j * Math.PI / 2, g = 1 - open;
      G.set(cradle + j, _v.set(15.5 * Math.cos(a), 15.5 * Math.sin(a), 1).applyMatrix4(_c), 2.4 - 2.1 * g, .9 + 1.3 * g, .15 + .25 * g, 3.5, 2);
    }

    // Canister: in from above, into the cradle with the tug, down the pier, gone into the shaft.

    if (h < 83) {
      if (h < 28) _p.copy(Sc).lerp(M, 1 - (1 - h / 28) ** 2);
      else if (h < 42) _p.copy(M).lerp(_tp.copy(TIP).addScaledVector(axis, CAN), smooth(28, 42, h));
      else _p.copy(cPos).addScaledVector(axis, CAN);
      _m.compose(_p, qC, _s);
      MV.set(PART.can, _m, floodAt(_p, _fl));
      if ((t * 1.25) % 1 < .1 && h < 46) G.set(canL, _v.set(0, 6.8, 0).applyMatrix4(_m), 3, 3, 3, 3, 2); else G.off(canL);
    } else { MV.hide(PART.can); G.off(canL); }

    // Tug: out of its bay to the canister's far end, pushes it home, and back.

    let tq = qPark, thrust = 0;
    if (h < 10 || h >= 60) _tp.copy(PARK);
    else if (h < 28) { _tp.copy(PARK).lerp(_v.copy(M).addScaledVector(axis, 30), smooth(10, 28, h)); tq = _q.copy(qPark).slerp(qTug, smooth(10, 16, h)); thrust = h < 13 || h > 25 ? 1 : 0; }
    else if (h < 42) { _tp.copy(_p).addScaledVector(axis, 30); tq = qTug; thrust = h > 38 ? 1 : 0; }
    else { _tp.copy(TIP).addScaledVector(axis, CAN + 30).lerp(PARK, smooth(44, 60, h)); tq = _q.copy(qTug).slerp(qPark, smooth(50, 58, h)); thrust = h < 47 || h > 56 ? 1 : 0; }
    _m.compose(_tp, tq, _s);
    MV.set(PART.tug, _m, floodAt(_tp, _fl));
    NAV.tug.forEach(([x, y, z, cr, cg, cb, sz, blink], i) => {
      const on = blink ? ((t / blink) % 1 < .15 ? 1 : 0) : 1;
      if (on) G.set(tugL.nav + i, _v.set(x, y, z).applyMatrix4(_m), cr, cg, cb, sz, 1.4); else G.off(tugL.nav + i);
    });
    for (let i = 0; i < 2; i++) {
      const ph = ((t * 1.7 + i * .5) % 1) / .4;
      if (thrust && ph < 1) G.set(tugL.rcs + i, _v.set(i ? 6 : -6, 0, -8 - 5 * ph).applyMatrix4(_m), 1.4 * (1 - ph), 1.45 * (1 - ph), 1.5 * (1 - ph), 2 + 5 * ph, 1.2);
      else G.off(tugL.rcs + i);
    }

    // Dishes track slowly.

    for (let i = 0; i < dishBase.length; i++) {
      const yaw = dishes[i].yaw + .5 * Math.sin(t * Math.PI * 2 / (160 + i * 41) + i), el = .75 + .18 * Math.sin(t * Math.PI * 2 / (113 + i * 29) + 2 * i);
      MV.set(PART.dish + i, _m.copy(dishBase[i]).multiply(_ryd.makeRotationY(yaw)).multiply(_rx.makeRotationX(-el)));
    }

    // Beacons, welding at the ship under repair, airlock puffs.

    for (const b of beacons) {
      const on = (t / b.period + b.phase) % 1 < .12 ? 3 : 0;
      if (on) G.set(b.i, b.p, on, on * .07, on * .04, 3, 2.2); else G.off(b.i);
    }
    const burst = (t % 11) < 6.5;
    welds.forEach((p, i) => {
      const f = Math.floor(t * 14 + i * 7), on = burst && hash(f + i * 31) > .55;
      if (on) { const k = 2.5 + 3 * hash(f * 3 + 1); G.set(weld + i, p, k * .8, k * .9, k * 1.2, 2.5, 1.6); } else G.off(weld + i);
    });
    hatches.forEach((hh, i) => {
      const w = ((t + i * 7.3) % 17) / 1.1;
      if (w < 1) G.set(puffs + i, _v.copy(hh.p).addScaledVector(hh.n, 3 + 9 * w), 1.3 * (1 - w) ** 2, 1.35 * (1 - w) ** 2, 1.4 * (1 - w) ** 2, 4 + 16 * w, 1);
      else G.off(puffs + i);
    });
    G.flush();
  }

  return {
    attach(made) { gains = made.gains; },
    update,
  };
}
