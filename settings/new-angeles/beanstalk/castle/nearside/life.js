// Nearside's life: light points, beacons, switching windows, airlock puffs and the movers (camera heads, the HHI
// Orbital Construction Vehicle, the crane, the ambulance, boom crawlers, High Frontier's outside lifts). Each kind is
// one draw call. Nothing allocates per frame. Every motion and timing here is INVENTED.
//
//   life(ctx, group) -> {
//     dot(p, color, far)          a fixed-size light point; far > 0 shows it only past that distance (window speckle)
//     lamp(p, color, power, range, dot)   floodlight baked onto the rock, with a dot at the lamp
//     beacon(p, color, period)    a strobe
//     window(F, x, y, z, a, w, h) a window pane that switches on and off now and then
//     puff(p, n)                  an airlock that vents now and then along n
//     box(color)                  a mover part: a unit box, placed by matrix in an updater
//     each(f)                     runs f(t, dt) every frame
//     update(t, dt)
//   }

import * as THREE from 'three';
import { selfLit } from './kit.js';

const V = THREE.Vector3;

// Fixed-size round light points with an optional far fade-in, additive, so they read as lamps from far off.

const DOT_VS = /* glsl */`
attribute vec3 color;
attribute float far;
attribute float size;
uniform float uScale;
varying vec3 vColor;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  gl_Position = projectionMatrix * mv;
  float a = far > 0. ? smoothstep(far * .55, far, -mv.z) : 1.;
  vColor = color * a;
  gl_PointSize = a > .01 ? size * uScale : 0.;
}`;
const DOT_FS = /* glsl */`
varying vec3 vColor;
void main() {
  float r = length(gl_PointCoord - .5);
  if (r > .5) discard;
  gl_FragColor = vec4(vColor * smoothstep(.5, .15, r), 1.);
}`;

export function life(ctx, group) {
  const { THREE: T } = ctx, R = ctx.rng, jobs = [];

  // ---------- light points ----------

  const MAX = 2600, pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3), far = new Float32Array(MAX), size = new Float32Array(MAX);
  const pg = new T.BufferGeometry();
  pg.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage));
  pg.setAttribute('color', new T.BufferAttribute(col, 3).setUsage(T.DynamicDrawUsage));
  pg.setAttribute('far', new T.BufferAttribute(far, 1));
  pg.setAttribute('size', new T.BufferAttribute(size, 1));
  const uScale = { value: 1 };
  const pts = new T.Points(pg, new T.ShaderMaterial({
    uniforms: { uScale }, vertexShader: DOT_VS, fragmentShader: DOT_FS,
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  }));
  pts.name = 'nearside:lights';
  pts.frustumCulled = false;
  pts.renderOrder = 3;
  pts.onBeforeRender = r => { uScale.value = r.getPixelRatio(); };
  group.add(pts);
  let n = 0, colDirty = false, posDirty = false;
  pg.setDrawRange(0, 0);
  const dot = (p, c, f = 0, s = 2.6) => {
    if (n >= MAX) return -1;
    pos.set([p.x, p.y, p.z], n * 3); col.set(c, n * 3); far[n] = f; size[n] = s;
    pg.setDrawRange(0, ++n);
    return n - 1;
  };
  const tint = (i, r, g, b) => { if (i >= 0) { col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b; colDirty = true; } };
  const move = (i, p) => { if (i >= 0) { pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; posDirty = true; } };

  const lamp = (p, color, power = .3, range = 120, d = 2.4) => {
    ctx.lamp({ p: p.clone(), color, power, range });
    return d ? dot(p, color.map(c => c * d)) : -1;
  };

  // Strobes at drifting periods (brief §4, 25): a short flash each period.

  const beacons = [];
  const beacon = (p, color = [4, .35, .25], period = [1, 1.3, 1.7][R() * 3 | 0], s = 3.2) => {
    const i = dot(p, color, 0, s);
    beacons.push({ i, color, period, phase: R() * period });
    return i;
  };

  // ---------- switching windows ----------

  const WMAX = 1000, wins = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: 0xffffff }), WMAX);
  wins.name = 'nearside:windows';
  wins.count = 0;
  wins.userData.casts = false;
  wins.frustumCulled = false;
  group.add(wins);
  const ON = [new T.Color(2.4, 2.6, 2.9), new T.Color(2.8, 2.6, 2.2), new T.Color(2.0, 2.4, 3.0)], OFF = new T.Color(.012, .014, .02);
  const wstate = [], _m = new T.Matrix4(), _q = new T.Quaternion(), _s = new V(), _p = new V(), _e = new T.Euler();
  const window_ = (F, x, y, z, a, w = 3, h = 1.8) => {
    if (wins.count >= WMAX) return;
    const i = wins.count++;
    _q.setFromEuler(_e.set(0, Math.PI / 2 - a, 0));
    _m.compose(_p.set(x, y, z), _q, _s.set(w, h, 1)).premultiply(F.M);
    wins.setMatrixAt(i, _m);
    const on = R() < .55;
    wstate.push({ on, c: ON[R() * 3 | 0] });
    wins.setColorAt(i, on ? wstate[i].c : OFF);
  };

  // ---------- airlock puffs ----------

  const PER = 7, puffs = [];
  const puff = (p, nrm) => puffs.push({ p: p.clone(), n: nrm.clone().normalize(), next: 4 + R() * 30, t0: -99, dirs: Array.from({ length: PER }, () => new V(R() - .5, R() - .5, R() - .5).multiplyScalar(.9)) });

  // ---------- movers ----------

  // Movers take a share of their own color as light (selfLit), and the sun's shadow through ctx.patch.

  const BMAX = 260, bm = ctx.patch(selfLit(new T.MeshStandardMaterial({ roughness: .6, metalness: .35 }), .32, 'nearsideMover'));
  const boxes = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), bm, BMAX);
  boxes.name = 'nearside:movers';
  boxes.count = 0;
  boxes.frustumCulled = false;
  boxes.userData.moves = true;
  group.add(boxes);
  const _c = new T.Color();
  const box = c => {
    const i = boxes.count++;
    boxes.setColorAt(i, _c.set(c));
    boxes.setMatrixAt(i, _m.makeScale(0, 0, 0));
    return i;
  };
  const place = (i, m) => boxes.setMatrixAt(i, m);

  return {
    dot, tint, move, lamp, beacon, window: window_, puff, box, place, boxes, R,
    each: f => jobs.push(f),
    finish() {
      if (puffs.length) {
        const m = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial({
          color: 0xffffff, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
        }), puffs.length * PER);
        m.name = 'nearside:puffs'; m.frustumCulled = false; m.userData.casts = false; m.userData.moves = true;
        for (let i = 0; i < puffs.length * PER; i++) { m.setMatrixAt(i, _m.makeScale(0, 0, 0)); m.setColorAt(i, OFF); }
        group.add(m);
        puffs.mesh = m;
      }
      if (wins.instanceColor) wins.instanceColor.needsUpdate = true;
      wins.instanceMatrix.needsUpdate = true;
    },
    update(t, dt) {
      for (const b of beacons) {
        const u = ((t + b.phase) % b.period) / b.period, k = u < .07 ? 1 : u < .14 ? .25 : .03;
        tint(b.i, b.color[0] * k, b.color[1] * k, b.color[2] * k);
      }

      // A few windows switch every second or so.

      if (wstate.length && R() < dt * 1.6) {
        const i = R() * wstate.length | 0, w = wstate[i];
        w.on = !w.on;
        wins.setColorAt(i, w.on ? w.c : OFF);
        wins.instanceColor.needsUpdate = true;
      }

      // Puffs: seven gas balls that swell and fade within a second.

      const P = puffs.mesh;
      if (P) {
        for (let k = 0; k < puffs.length; k++) {
          const f = puffs[k], age = t - f.t0;
          if (t > f.next) { f.t0 = t; f.next = t + 14 + R() * 30; }
          for (let j = 0; j < PER; j++) {
            const i = k * PER + j;
            if (age < 0 || age > 1.2) { P.setMatrixAt(i, _m.makeScale(0, 0, 0)); continue; }
            const s = 1 + age * 7, a = Math.max(0, 1 - age / 1.2) ** 2 * .9;
            _p.copy(f.p).addScaledVector(f.n, age * 9 + 1).addScaledVector(f.dirs[j], age * 8);
            P.setMatrixAt(i, _m.makeScale(s, s, s).setPosition(_p));
            P.setColorAt(i, _c.setRGB(a * .9, a * .95, a));
          }
        }
        P.instanceMatrix.needsUpdate = true;
        P.instanceColor.needsUpdate = true;
      }
      for (const f of jobs) f(t, dt);
      boxes.instanceMatrix.needsUpdate = true;
      if (colDirty) pg.attributes.color.needsUpdate = true;
      if (posDirty) pg.attributes.position.needsUpdate = true;
      colDirty = posDirty = false;
    },
  };
}
