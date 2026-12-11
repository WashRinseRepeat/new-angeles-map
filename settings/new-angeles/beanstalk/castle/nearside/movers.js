// Nearside's movers, built from life.js's unit boxes and light points: camera pan heads, the HHI Orbital
// Construction Vehicle with its waldo arms and welding flashes, the tower crane, the ambulance spaxi, boom crawlers
// and High Frontier's outside lifts. Each returns nothing; it registers its updater with L.each. Motions and
// timings are INVENTED. The OCV's look follows SotB's "squid mated with a tin can" (SotB:4694).

import * as THREE from 'three';
import { selfLit } from './kit.js';

const V = THREE.Vector3, M4 = THREE.Matrix4, TAU = Math.PI * 2;
const ease = k => (k = Math.min(1, Math.max(0, k)), k * k * (3 - 2 * k));

// A part: a unit box sized s and offset o in its parent's frame.

const part = (o, s) => new M4().makeScale(...s).setPosition(...o);

// The same into a scratch matrix, for parts that move inside an updater.

const _s = new M4();
const at = (x, y, z, sx, sy, sz) => _s.makeScale(sx, sy, sz).setPosition(x, y, z);

// ---------- surface cameras ----------

// Each head pans to a new bearing every 20 to 60 s over three seconds. The red tally lamp blinks off briefly now and
// then (life 29).

export function cameras(L, list) {
  const R = L.R, body = part([0, .7, 0], [2.8, 1.3, 1.3]), lens = part([1.6, .7, 0], [.9, .9, .9]), _r = new M4(), _m = new M4(), _p = new V();
  const cams = list.map(({ F }) => {
    const base = F.M.clone().multiply(new M4().makeTranslation(0, 11.6, 0));
    const c = { base, yaw: R() * TAU, from: 0, to: 0, t0: -99, next: 5 + R() * 40, i: L.box(0xc9cdd2), j: L.box(0x15171b), dirty: true };
    c.from = c.to = c.yaw;
    c.tally = L.dot(_p.set(2.1, 1.3, 0).applyMatrix4(base), [3.6, .25, .2], 0, 3.4);
    c.blink = 6 + R() * 10;
    return c;
  });
  L.each(t => {
    for (const c of cams) {
      if (t > c.next) { c.from = c.yaw; c.to = c.yaw + (R() < .5 ? -1 : 1) * (.5 + R() * 1.8); c.t0 = t; c.next = t + 20 + R() * 40; }
      const k = (t - c.t0) / 3;
      if (k >= 0 && k <= 1.05 || c.dirty) {
        c.yaw = c.from + (c.to - c.from) * ease(k);
        _r.copy(c.base).multiply(_m.makeRotationY(c.yaw));
        L.place(c.i, _m.multiplyMatrices(_r, body));
        L.place(c.j, _m.multiplyMatrices(_r, lens));
        L.move(c.tally, _p.set(2.1, 1.3, 0).applyMatrix4(_r));
        c.dirty = false;
      }
      const off = (t % c.blink) < .18;
      L.tint(c.tally, off ? .1 : 3.6, off ? 0 : .25, off ? 0 : .2);
    }
  });
}

// ---------- the HHI Orbital Construction Vehicle ----------

// A white can 34 m long hovering off the frame's top, nose toward it, with eight waldo arms round its nose that reach
// and work. Three arm tips weld: bright blue-white flashes at random. The body is one vertex-colored mesh; the arms
// are 24 unit boxes.

export function ocv(ctx, L, group, C, pos) {
  const { THREE: T } = ctx, R = L.R;
  const paint = (g, c) => {
    g = g.toNonIndexed();
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set(c, i * 3);
    g.setAttribute('color', new T.BufferAttribute(a, 3));
    g.deleteAttribute('uv');
    return g;
  };
  const X = new M4().makeRotationZ(Math.PI / 2);
  const geos = [
    paint(new T.CylinderGeometry(9, 9, 34, 24).applyMatrix4(X), [.82, .83, .84]),
    paint(new T.CylinderGeometry(9.3, 9.3, 2, 24).applyMatrix4(X).translate(-10, 0, 0), [.3, .32, .35]),
    paint(new T.CylinderGeometry(9.3, 9.3, 2, 24).applyMatrix4(X).translate(8, 0, 0), [.55, .3, .15]),
    paint(new T.CylinderGeometry(9.6, 9.6, 1.4, 24).applyMatrix4(X).translate(-16.4, 0, 0), [.25, .27, .3]),
    paint(new T.CylinderGeometry(6, 8, 4, 16).applyMatrix4(X).translate(19, 0, 0), [.35, .36, .38]),
    paint(new T.BoxGeometry(6, 2.2, 10).translate(-12, 8.4, 0), [2.4, 1.9, 1.2]),
    ...[[0, 6], [0, -6], [6, 0], [-6, 0]].map(([y, z]) => paint(new T.CylinderGeometry(1.6, 2.6, 4, 10).applyMatrix4(X).translate(23, y, z), [.2, .21, .23])),
    paint(new T.BoxGeometry(2, 3, 30).translate(4, 0, 0), [.6, .45, .2]),
  ];
  const g = new T.BufferGeometry();
  for (const k of ['position', 'normal', 'color']) {
    const arr = []; for (const x of geos) arr.push(...x.attributes[k].array);
    g.setAttribute(k, new T.Float32BufferAttribute(arr, 3));
  }
  const mat = ctx.patch(selfLit(new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .3 }), .3, 'nearsideOcv'));
  const mesh = new T.Mesh(g, mat);
  mesh.name = 'nearside:ocv';
  mesh.userData.moves = true;
  mesh.matrixAutoUpdate = false;
  group.add(mesh);

  const arms = Array.from({ length: 8 }, (_, k) => {
    const ψ = k / 8 * TAU, r = new V(0, Math.cos(ψ), Math.sin(ψ)), n = new V(-1, 0, 0).cross(r);
    return { ψ, r, n, seg: [L.box(0xb8bcc2), L.box(0x8a8f96), L.box(0x3a3d42)], ph: R() * TAU, weld: k % 3 === 0 ? L.dot(new V(), [0, 0, 0], 0, 5) : -1 };
  });
  const lights = [L.dot(new V(), [3.4, .3, .2], 0, 2.4), L.dot(new V(), [.3, 3.4, .4], 0, 2.4), L.dot(new V(), [3, 3, 3], 0, 2.2)];
  const LEN = [13, 11, 7], TH = [1.7, 1.3, .9], f = new V(-1, 0, 0), LP = [[-4, 0, 9.4], [-4, 0, -9.4], [20, 9.4, 0]];
  const body = new M4(), _m = new M4(), _b = new M4(), _p = new V(), _d = new V(), _q = new V(), _mid = new V();
  L.each((t, dt) => {
    body.copy(C.M).multiply(_m.makeTranslation(pos.x + Math.sin(t * .13) * 3, pos.y + Math.sin(t * .37) * 2.2, pos.z + Math.sin(t * .09 + 1) * 5))
      .multiply(_m.makeRotationX(Math.sin(t * .11) * .08)).multiply(_m.makeRotationY(Math.sin(t * .07) * .06));
    mesh.matrix.copy(body);
    mesh.matrixWorldNeedsUpdate = true;
    for (let i = 0; i < 3; i++) L.move(lights[i], _p.fromArray(LP[i]).applyMatrix4(body));
    for (const a of arms) {
      let ang = .55 + Math.sin(t * .6 + a.ph) * .25;
      _p.set(-17.2, 0, 0).addScaledVector(a.r, 8);
      for (let s = 0; s < 3; s++) {
        _d.copy(f).multiplyScalar(Math.cos(ang)).addScaledVector(a.r, Math.sin(ang));
        _q.copy(f).multiplyScalar(-Math.sin(ang)).addScaledVector(a.r, Math.cos(ang));
        _mid.copy(_p).addScaledVector(_d, LEN[s] / 2);
        _b.makeBasis(_d, _q, a.n).setPosition(_mid).scale(_q.set(LEN[s], TH[s], TH[s]));
        L.place(a.seg[s], _m.multiplyMatrices(body, _b));
        _p.addScaledVector(_d, LEN[s]);
        ang -= s === 0 ? .9 + Math.sin(t * .8 + a.ph * 1.3) * .35 : .6 + Math.sin(t * 1.1 + a.ph) * .3;
      }
      if (a.weld >= 0) {
        L.move(a.weld, _q.copy(_p).addScaledVector(_d, 1.6).applyMatrix4(body));
        const k = R() < .3 ? 3 + R() * 6 : 0;
        L.tint(a.weld, k * .75, k * .9, k * 1.3);
      }
    }
  });
}

// ---------- the tower crane ----------

// Slews between the frame and the stock pile once a minute. Over the frame the hook rides high; over the pile it drops
// for a bundle of girders.

export function crane(L, C, c) {
  const Y = 0xd6a21e, parts = [
    [part([34, 0, 0], [72, 2.6, 2.6]), Y], [part([-12, 0, 0], [24, 2.6, 2.6]), Y], [part([-20, -1, 0], [6, 5, 5]), 0x5c5f64],
    [part([0, 6, 0], [1.8, 12, 1.8]), Y], [part([3, -2.4, 3], [3.4, 3, 3]), 0xd5d8dc],
  ].map(([m, col]) => ({ m, i: L.box(col) }));
  const trolley = L.box(0x5c5f64), hook = L.box(0x2a2c30), cable = L.box(0x202224), load = L.box(0x8a4a2a);
  const top = C.M.clone().multiply(new M4().makeTranslation(c.x, c.y, c.z)), _r = new M4(), _m = new M4(), _p = new V();
  const tip = L.dot(new V(), [3.4, .3, .2], 0, 2.4);
  L.each(t => {
    const k = Math.sin(t * .105) * .5 + .5, ψ = c.ψ0 + (c.ψ1 - c.ψ0) * ease(k * 1.2 - .1), run = 20 + (Math.sin(t * .19) * .5 + .5) * 44;
    const drop = 14 + ease((k - .75) / .2) * Math.max(0, c.drop - 14) + Math.sin(t * .3) * 3;
    _r.copy(top).multiply(_m.makeRotationY(-ψ));
    for (const p of parts) L.place(p.i, _m.multiplyMatrices(_r, p.m));
    L.place(trolley, _m.multiplyMatrices(_r, at(run, -1.8, 0, 3.4, 1.2, 3.4)));
    L.place(cable, _m.multiplyMatrices(_r, at(run, -2 - drop / 2, 0, .25, drop, .25)));
    L.place(hook, _m.multiplyMatrices(_r, at(run, -2.6 - drop, 0, 1.6, 2, 1.6)));
    L.place(load, _m.multiplyMatrices(_r, at(run, -5 - drop, 0, 2.4, 1.6, 14)));
    L.move(tip, _p.set(70, 1.8, 0).applyMatrix4(_r));
  });
}

// ---------- the ambulance spaxi ----------

// Rests on the medical pad, lifts off, flies out on a run and comes back, every 90 s, with red and white strobes.

export function ambulance(L, F, x, y) {
  const P0 = new V(x, y + 1.8, 0), P1 = new V(x, y + 46, 0), P2 = new V(x + 900, y + 280, 420), yaw = -Math.atan2(P2.z - P0.z, P2.x - P0.x);
  const parts = [[part([0, 0, 0], [11, 3, 5.4]), 0xe9ebee], [part([0, .2, 0], [11.2, .8, 5.6]), 0xc41e24], [part([-1, 0, 3.4], [7, 2, 1.6]), 0x6c7077], [part([-1, 0, -3.4], [7, 2, 1.6]), 0x6c7077]]
    .map(([m, col]) => ({ m, i: L.box(col) }));
  const red = L.dot(new V(), [0, 0, 0], 0, 2.6), white = L.dot(new V(), [0, 0, 0], 0, 2.6);
  const p = new V(), _r = new M4(), _m = new M4(), _p = new V(), rot = new M4().makeRotationY(yaw);
  L.each(t => {
    const u = t % 90;
    if (u < 30 || u >= 74) p.copy(P0);
    else if (u < 38) p.lerpVectors(P0, P1, ease((u - 30) / 8));
    else if (u < 52) p.lerpVectors(P1, P2, ease((u - 38) / 14));
    else if (u < 66) p.lerpVectors(P2, P1, ease((u - 52) / 14));
    else p.lerpVectors(P1, P0, ease((u - 66) / 8));
    _r.copy(F.M).multiply(_m.makeTranslation(p.x, p.y, p.z)).multiply(rot);
    for (const q of parts) L.place(q.i, _m.multiplyMatrices(_r, q.m));
    const on = Math.floor(t * 2) % 2;
    L.move(red, _p.set(0, 1.9, 1.6).applyMatrix4(_r));
    L.move(white, _p.set(0, 1.9, -1.6).applyMatrix4(_r));
    L.tint(red, on ? 4 : .1, on ? .3 : 0, on ? .2 : 0);
    L.tint(white, on ? .1 : 3.4, on ? .1 : 3.4, on ? .1 : 3.4);
  });
}

// ---------- boom crawlers ----------

// A maintenance crawler on some solar booms, creeping out and back with a work lamp.

export function crawlers(L, booms) {
  const list = booms.map((b, k) => ({ ...b, i: L.box(0xd27a2c), lamp: L.dot(new V(), [3, 2.6, 2], 0, 2.2), ph: k * 37 }));
  const _m = new M4(), _p = new V();
  L.each(t => {
    for (const c of list) {
      const u = ((t + c.ph) % 240) / 240, k = u < .5 ? ease(u * 2) : ease(2 - u * 2), y = 10 + k * (c.len - 20);
      L.place(c.i, _m.copy(c.B.M).multiply(at(0, y, 3.2, 4.6, 6, 3)));
      L.move(c.lamp, _p.set(0, y + 3.4, 5).applyMatrix4(c.B.M));
    }
  });
}

// ---------- High Frontier's outside lifts ----------

export function lifts(L, list) {
  const cars = list.map((l, k) => ({ ...l, i: L.box(0xffe8c0), dot: L.dot(new V(), [3.2, 2.7, 2], 0, 2.4), ph: k * 23 }));
  const _m = new M4(), _p = new V();
  L.each(t => {
    for (const c of cars) {
      const u = ((t + c.ph) % 70) / 70, k = u < .4 ? ease(u / .4) : u < .5 ? 1 : u < .9 ? 1 - ease((u - .5) / .4) : 0, y = c.y0 + k * (c.y1 - c.y0);
      L.place(c.i, _m.copy(c.S.M).multiply(at(c.x, y, c.z, 3.6, 6, 5)));
      L.move(c.dot, _p.set(c.x - 2, y, c.z).applyMatrix4(c.S.M));
    }
  });
}
