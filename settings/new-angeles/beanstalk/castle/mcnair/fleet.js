// Port McNair's flying life, all INVENTED in path and timing:
//   Strikers   two pairs fly slow loops 3.6-5.8 km from the rock's center; every 40 s one flips end over end on its
//              gyros. Eight more sit in their cradles under the shell
//   Thunderbolt every 3 min one makes a fast pass over the shell and pulls up in a hard loop
//   drill      every 10 min a dummy slow-launch round drops off the shell's lip, drifts 2 km, flares and is gone
// Drives show a dim blue ion glow and white RCS puffs; only the missile flares bright (PLAN §2).
//
//   fleet(ctx, glow, slot, { site, docked, berthed, lip, material }) -> { strikers, update(t) }
//   site: the site's Matrix4 (site frame to castle). docked: Striker cradle matrices in the site frame. berthed:
//   Thunderbolt matrices in the site frame. lip: the launch cradle under the shell's lip, { p, dir } in the site
//   frame. slot(n) hands out n glow points. material: craft.js's craftMaterial, shared with the banks.

import { craft, craftMaterial } from './craft.js';

const TAU = Math.PI * 2;
const smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

// Thunderbolt pass in the site frame: in on a straight line, a pull-up loop of radius R, out on a straight line.

const TB = { period: 180, start: 25, x: -420, y: 950, z0: -9500, z1: -100, R: 650, turn: 150 * Math.PI / 180, v: 600, out: [600, 1050], tOut: 10 };

// The drill: a release push, the 0.04 G pull, then a short burn along the round's axis.

const DRILL = { period: 600, start: 70, drift: 48, push: 30, burn: 3, accel: 200, fade: 2.5, reload: 120 };

export function fleet(ctx, glow, slot, { site, docked, berthed, lip, material }) {
  const { THREE } = ctx, kit = craft(THREE);

  // One lit material for every craft, with floodlight from the berths in instanceColor (craft.js).

  const mat = material ?? craftMaterial(ctx);

  const inst = (geo, count, name) => {
    const m = new THREE.InstancedMesh(geo, mat, count);
    m.name = name;
    m.frustumCulled = false;
    m.userData.moves = true;
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
    ctx.group.add(m);
    return m;
  };

  // ---------- Strikers: four flying, the rest docked ----------

  const FLY = 4, strikers = inst(kit.striker, FLY + docked.length, 'McNair strikers');
  const M = new THREE.Matrix4(), R = new THREE.Matrix4(), _p = new THREE.Vector3(), _v = new THREE.Vector3(), _q = new THREE.Vector3();
  const fl = new THREE.Color(.3, .32, .36);
  docked.forEach((d, i) => { strikers.setMatrixAt(FLY + i, M.multiplyMatrices(site, d)); strikers.setColorAt(FLY + i, fl); });

  const dM = new THREE.Vector3().setFromMatrixPosition(site).normalize(), Y = new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3().crossVectors(dM, Y).normalize(), lift = new THREE.Vector3().crossVectors(side, dM).normalize();
  const loop = (u, v, a, b, period, dir) => ({ u, v, a, b, period, dir, n: new THREE.Vector3().crossVectors(u, v).multiplyScalar(dir) });

  // Both loops pass over McNair. The second tilts 35° from the first, and neither comes within 2.5 km of the
  // tether's axis, where the tether and the slingshot pods run.

  const LOOPS = [
    loop(dM.clone(), side.clone(), 5600, 3900, 250, 1),
    loop(dM.clone(), side.clone().multiplyScalar(Math.cos(.61)).addScaledVector(lift, Math.sin(.61)).normalize(), 5800, 3600, 290, -1),
  ];
  const fs = Array.from({ length: FLY }, (_, i) => ({
    loop: LOOPS[i >> 1], lag: (i & 1) * .013, off: (i & 1) * 45, s0: (i >> 1) * 2.2,
    drive: slot(1), puff: slot(1), nav: slot(1),
  }));
  const basis = (pos, fwd, up, out) => {
    _q.crossVectors(fwd, up).normalize();
    _v.crossVectors(_q, fwd);
    return out.makeBasis(fwd, _v, _q).setPosition(pos);
  };
  const _f = new THREE.Vector3(), _o = new THREE.Vector3();

  function strikersAt(t) {
    const flipper = Math.floor((t - 10) / 40) % FLY, ft = ((t - 10) % 40 + 40) % 40;
    for (let i = 0; i < FLY; i++) {
      const f = fs[i], L = f.loop, s = f.s0 + L.dir * (t / L.period * TAU - f.lag);
      _p.copy(L.u).multiplyScalar(L.a * Math.cos(s)).addScaledVector(L.v, L.b * Math.sin(s)).addScaledVector(L.n, f.off);
      _f.copy(L.u).multiplyScalar(-L.a * Math.sin(s)).addScaledVector(L.v, L.b * Math.cos(s)).multiplyScalar(L.dir).normalize();
      basis(_p, _f, L.n, M);

      // The flip: a full turn round the craft's own side axis over five seconds, the drive throttled back.

      const flip = t >= 10 && i === flipper && ft < 5;
      if (flip) M.multiply(R.makeRotationZ(TAU * smooth(ft / 5)));
      strikers.setMatrixAt(i, M);

      const k = flip ? .25 : 1, flick = .85 + .15 * Math.sin(t * 23 + i * 5);
      glow.set(f.drive, _o.set(-23, 0, 0).applyMatrix4(M), .22 * k * flick, .42 * k * flick, 1.15 * k * flick, 10, 3.5);
      const pu = ((t + i * 1.7) % 6.5) / .8;
      if (pu < 1) glow.set(f.puff, _o.set(3, 0, (i & 1 ? 1 : -1) * 13).applyMatrix4(M), 1.5 * (1 - pu) ** 2, 1.5 * (1 - pu) ** 2, 1.6 * (1 - pu) ** 2, 3 + 16 * pu, 1.2);
      else glow.off(f.puff);
      const nv = (t / 1.3 + i * .37) % 1 < .12 ? 2.6 : 0;
      glow.set(f.nav, _o.set(0, 13.5, 0).applyMatrix4(M), nv, nv, nv, 3, nv ? 2.5 : 0);
    }
    strikers.instanceMatrix.needsUpdate = true;
  }

  // ---------- Thunderbolts: one flying, the rest berthed ----------

  const bolts = inst(kit.thunderbolt, 1 + berthed.length, 'McNair thunderbolts');
  berthed.forEach((b, i) => { bolts.setMatrixAt(1 + i, M.multiplyMatrices(site, b)); bolts.setColorAt(1 + i, fl); });
  const tbDrive = slot(2), tbPuff = slot(3), tbNav = slot(1);
  const L1 = TB.z1 - TB.z0, t1 = L1 / TB.v, arc = TB.R * TB.turn, t2 = t1 + arc / TB.v, t3 = t2 + TB.tOut;
  const C = new THREE.Vector3(TB.x, TB.y + TB.R, TB.z1), Ys = new THREE.Vector3(0, 1, 0), Zs = new THREE.Vector3(0, 0, 1);
  const _up = new THREE.Vector3(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

  // Pose at pass time u, in the site frame: position, heading, up and phase (0 in, 1 turning, 2 out).

  function pass(u) {
    if (u < t1) {
      _p.set(TB.x, TB.y, TB.z0 + TB.v * u); _f.copy(Zs); _up.copy(Ys);
      return 0;
    }
    const a = Math.min(TB.turn, (u - t1) / (t2 - t1) * TB.turn);
    _p.copy(C).addScaledVector(Ys, -TB.R * Math.cos(a)).addScaledVector(Zs, TB.R * Math.sin(a));
    _f.set(0, Math.sin(a), Math.cos(a));
    _up.set(0, Math.cos(a), -Math.sin(a));
    if (u < t2) return 1;
    const w = u - t2, v0 = TB.out[0], v1 = TB.out[1], s = v0 * w + (v1 - v0) * w * w / (2 * TB.tOut);
    _p.addScaledVector(_f, s);
    return 2;
  }

  function boltAt(t) {
    const u = ((t - TB.start) % TB.period + TB.period) % TB.period, on = t >= TB.start && u < t3;
    if (!on) {
      bolts.setMatrixAt(0, ZERO);
      for (let i = 0; i < 2; i++) glow.off(tbDrive + i);
      for (let i = 0; i < 3; i++) glow.off(tbPuff + i);
      glow.off(tbNav);
    } else {
      const ph = pass(u);
      basis(_p, _f, _up, M);
      M.premultiply(site);
      bolts.setMatrixAt(0, M);
      const fade = 1 - smooth((u - t3 + 2) / 2), burn = (ph === 2 ? 1.7 : ph === 1 ? .6 : 1) * fade;
      for (let i = 0; i < 2; i++) glow.set(tbDrive + i, _o.set(-25, 0, i ? 7 : -7).applyMatrix4(M), .4 * burn, .7 * burn, 1.9 * burn, 9, 3.2);
      for (let i = 0; i < 3; i++) {
        const q = ((u * 4 + i / 3) % 1);
        if (ph === 1 && q < .6) glow.set(tbPuff + i, _o.set(i === 2 ? 20 : -6, i === 1 ? -6 : 6, (i & 1 ? -1 : 1) * 9).applyMatrix4(M), 2 * (1 - q / .6), 2 * (1 - q / .6), 2.1 * (1 - q / .6), 10 + 20 * q, 3);
        else glow.off(tbPuff + i);
      }
      const nv = (u / 1.0) % 1 < .1 ? 3 * fade : 0;
      glow.set(tbNav, _o.set(4, 4, 0).applyMatrix4(M), nv, nv * .3, nv * .25, 3, nv ? 2.5 : 0);
    }
    bolts.instanceMatrix.needsUpdate = true;
  }

  // ---------- the slow-launch drill ----------

  const round = new THREE.Mesh(kit.missile, mat);
  round.name = 'McNair drill round';
  round.matrixAutoUpdate = false;
  round.userData.moves = true;
  round.frustumCulled = false;
  ctx.group.add(round);
  // The plume: fifteen points 13.5 m apart, each at least twice that across, so they blend into one flame that
  // tapers and cools toward its tail.

  const PLUME = Array.from({ length: 15 }, (_, i) => 6 + i * 13.5), flare = slot(PLUME.length);
  const pull = new THREE.Vector3(0, 1, 0).transformDirection(site.clone().invert()).multiplyScalar(.04 * 9.81);
  const aim = lip.dir.clone().normalize(), aimUp = Ys.clone().cross(aim).lengthSq() > 1e-3 ? Ys : Zs, cradle = new THREE.Matrix4();
  basis(lip.p, aim, aimUp, cradle);
  cradle.premultiply(site);

  function drillAt(t) {
    const u = ((t - DRILL.start) % DRILL.period + DRILL.period) % DRILL.period, fired = t >= DRILL.start;
    const fly = fired && u < DRILL.drift + DRILL.burn, gone = fired && u >= DRILL.drift + DRILL.burn && u < DRILL.reload;
    round.visible = !gone;
    for (let i = 0; i < PLUME.length; i++) glow.off(flare + i);
    if (!fly && !gone) { round.matrix.copy(cradle); return; }

    // Drift: a push along the aim plus the pull. Then the burn, which carries on past the hide as a fading flare.

    const w = Math.min(u, DRILL.drift), b = Math.max(0, u - DRILL.drift);
    _p.copy(lip.p).addScaledVector(aim, DRILL.push * w).addScaledVector(pull, .5 * w * w).addScaledVector(aim, .5 * DRILL.accel * b * b);
    basis(_p, aim, aimUp, M);
    M.premultiply(site);
    if (fly) round.matrix.copy(M);
    if (b > 0 && b < DRILL.burn + DRILL.fade) {
      const k = b < .25 ? b / .25 : b < DRILL.burn ? 1 : 1 - smooth((b - DRILL.burn) / DRILL.fade);
      for (let i = 0; i < PLUME.length; i++) {
        const back = PLUME[i], u = i / (PLUME.length - 1);
        if (b * 260 < back) continue;
        const kk = k * (i === 0 ? .75 : .3 * (1 - u) ** 1.3 + .03), w = Math.min(1, b / .4 + .1 * i);
        glow.set(flare + i, _o.set(-back, 0, 0).applyMatrix4(M), 3.4 * kk, 2.4 * kk * (1 - .45 * u), 1.3 * kk * (1 - .8 * u), i === 0 ? 55 : (46 - 18 * u) * w, i === 0 ? 12 : 3);
      }
    }
  }

  return {
    strikers, bolts, round, material: mat, kit,
    update(t) { strikersAt(t); boltAt(t); drillAt(t); },
    timing: { tb: { ...TB, t1, t2, t3 }, drill: DRILL },
  };
}
