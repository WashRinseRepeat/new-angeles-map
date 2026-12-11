// The top of Midway's deck. Three terraces step up toward the core the way the hub steps down under the deck,
// with gallery bands in their faces, keel buttresses and parapets. A service ledge with radiators, tanks and
// masts runs inside the rim. Streets, parks and a kit of station buildings fill the ground the landmarks leave
// free. All of it is invented. The deck's top face is y = 0, between radius 75 and RD.

import * as THREE from 'three';

const RD = 600, D = Math.PI / 180, N = 720, STEP = 360 / N, UP = [0, 1, 0];

// Terraces as [r0, r1, top, step]. Each face shows two gallery bands per step. The last is the service ledge
// against the rim, which has no outer face of its own.

const TIERS = [[105, 200, 48, 16], [200, 282, 32, 16], [282, 365, 16, 16], [568, RD, 12, 12, true]];

// The pylons keep an 8 m path round them, and every landmark's claim keeps a margin. Cuts run out from the core
// as [deg, half width, start radius]. Two avenues start at the core, and six alleys start at the middle terrace.

const PYLONS = [60, 180, 300];
const CUTS = [[120, 12, 0], [240, 12, 0], [30, 5, 200], [90, 5, 200], [150, 5, 200], [210, 5, 200], [270, 5, 200], [330, 5, 200]];

// Each row of lots fills a band of radius on one ground. Its height factor grows toward the core, and its share
// of industry grows toward the rim.

const ROWS = [
  { r0: 111, r1: 150, y: 48, hf: 1.15, ind: 0 }, { r0: 155, r1: 194, y: 48, hf: 1.1, ind: 0 },
  { r0: 206, r1: 241, y: 32, hf: 1.05, ind: 0 }, { r0: 245, r1: 277, y: 32, hf: 1, ind: 0 },
  { r0: 288, r1: 323, y: 16, hf: .95, ind: .05 }, { r0: 327, r1: 360, y: 16, hf: .9, ind: .05 },
  { r0: 377, r1: 427, y: 0, hf: .8, ind: .15, flat: true }, { r0: 439, r1: 489, y: 0, hf: .7, ind: .45, flat: true },
  { r0: 501, r1: 553, y: 0, hf: .6, ind: .8, flat: true },
];

const wrap = d => ((d % 360) + 540) % 360 - 180;
const clamp = x => Math.min(1, Math.max(0, x));
const xz = (r, deg) => [r * Math.cos(deg * D), r * Math.sin(deg * D)];

// Returns the intervals of radius on the ray at deg that stay clear. They cover the core, the pylons, the cuts
// and the claims widened by mc. A claim is a circle { x, z, r } or a sector { a0, a1, r0, r1 } in degrees.

function blocked(claims, deg, mc, cuts = true) {
  const out = [[0, 80]];
  for (const p of PYLONS) {
    const s = wrap(deg - p) * D;
    if (Math.abs(s) < Math.PI / 2) out.push([0, Math.min(38 / Math.abs(Math.sin(s)), 260 / Math.cos(s))]);
  }
  if (cuts) for (const [c, w, r0] of CUTS) {
    const s = wrap(deg - c) * D, r1 = w / Math.abs(Math.sin(s));
    if (Math.abs(s) < Math.PI / 2 && r1 > r0) out.push([r0, r1]);
  }
  for (const c of claims) {
    if (c.r0 == null) {
      const cr = Math.hypot(c.x, c.z), s = Math.atan2(c.z, c.x) - deg * D, R = c.r + mc, q = R * R - (cr * Math.sin(s)) ** 2;
      if (q > 0) out.push([cr * Math.cos(s) - Math.sqrt(q), cr * Math.cos(s) + Math.sqrt(q)]);
    } else {
      const a1 = c.a1 < c.a0 ? c.a1 + 360 : c.a1, off = Math.abs(wrap(deg - (c.a0 + a1) / 2)) - (a1 - c.a0) / 2;
      const reach = off <= 0 ? Infinity : off < 90 ? mc / Math.sin(off * D) : 0;
      if (reach > c.r0 - mc) out.push([c.r0 - mc, Math.min(c.r1 + mc, reach)]);
    }
  }
  return out;
}

// The free stretches of [r0, r1] on the ray at deg, at least min long.

function free(claims, deg, r0, r1, mc, min) {
  let segs = [[r0, r1]];
  for (const [a, b] of blocked(claims, deg, mc)) {
    segs = segs.flatMap(([s, e]) => b <= s || a >= e ? [[s, e]] : [[s, Math.min(a, e)], [Math.max(b, s), e]].filter(([p, q]) => q - p > .01));
  }
  return segs.filter(([s, e]) => e - s >= min);
}

// ---------- terraces ----------

// Each terrace is swept round the core in half-degree cells. A cell joins the free stretch on one ray to the one
// on the next, so cuts round a claim follow its outline. Faces carry ribbon windows scaled to two bands per
// step, and a parapet runs round every edge.

function terraces(S) {
  const { K, m, claims } = S, W = K.quads(), T = K.quads(), Pp = K.quads(), tiers = [];
  for (const [r0, r1, top, step, ledge] of TIERS) {
    const rays = [];
    for (let j = 0; j < N; j++) rays.push(free(claims, j * STEP, r0, r1, 10, 14));
    rays.push(rays[0]);
    const over = (I, J) => J[0] < I[1] && J[1] > I[0], cells = [];
    for (let j = 0; j < N; j++) {
      const A = rays[j], B = rays[j + 1], list = [];
      A.forEach((I, i) => {
        const ks = B.flatMap((J, k) => over(I, J) ? [k] : []);
        if (ks.length !== 1 || A.filter(I2 => over(I2, B[ks[0]])).length !== 1) return;
        const J = B[ks[0]];
        list.push({ i, k: ks[0], a0: I[0], b0: I[1], a1: J[0], b1: J[1] });
      });
      cells.push(list);
    }
    tiers.push({ r0, r1, top, step, ledge, rays, cells });
  }

  for (const t of tiers) {
    const { top, step, ledge, cells } = t, hi = top + 1.2, uv = (s, y) => [s, (y - top + step) * 16 / step];
    const wall = (Q, p0, p1, sgn, s0, s1, y0, y1) => {
      const dx = p1[0] - p0[0], dz = p1[1] - p0[1], l = Math.hypot(dx, dz) || 1, n = [sgn * dz / l, 0, -sgn * dx / l];
      Q.quad([[[p0[0], y0, p0[1]], n, uv(s0, y0)], [[p1[0], y0, p1[1]], n, uv(s1, y0)], [[p1[0], y1, p1[1]], n, uv(s1, y1)], [[p0[0], y1, p0[1]], n, uv(s0, y1)]]);
    };
    const flat = (Q, pts, y) => Q.quad(pts.map(([x, z]) => [[x, y, z], UP, [x, z]]));

    // An end face where a piece starts (s = 1) or stops (s = -1), with its parapet set in by 0.8 m.

    const end = (a, b, deg, s) => {
      const e = top + 1.1, o = r => deg + s * .8 / r / D;
      wall(W, xz(a, deg), xz(b, deg), s, a, b, -.5, e);
      wall(Pp, xz(a, o(a)), xz(b, o(b)), -s, 0, 1, top, e);
      flat(Pp, [xz(a, deg), xz(b, deg), xz(b, o(b)), xz(a, o(a))], e);
    };
    for (let j = 0; j < N; j++) {
      const d0 = j * STEP, d1 = d0 + STEP, prev = cells[(j + N - 1) % N], next = cells[(j + 1) % N];
      for (const c of cells[j]) {
        flat(T, [xz(c.a0, d0), xz(c.b0, d0), xz(c.b1, d1), xz(c.a1, d1)], top);
        if (!ledge) {
          wall(W, xz(c.b0, d0), xz(c.b1, d1), 1, c.b0 * d0 * D, c.b1 * d1 * D, -.5, hi);
          wall(Pp, xz(c.b0 - .8, d0), xz(c.b1 - .8, d1), -1, 0, 1, top, hi);
          flat(Pp, [xz(c.b0 - .8, d0), xz(c.b0, d0), xz(c.b1, d1), xz(c.b1 - .8, d1)], hi);
        }
        wall(W, xz(c.a0, d0), xz(c.a1, d1), -1, c.a0 * d0 * D, c.a1 * d1 * D, -.5, hi);
        wall(Pp, xz(c.a0 + .8, d0), xz(c.a1 + .8, d1), 1, 0, 1, top, hi);
        flat(Pp, [xz(c.a0, d0), xz(c.a0 + .8, d0), xz(c.a1 + .8, d1), xz(c.a1, d1)], hi);
        if (!prev.some(p => p.k === c.i)) end(c.a0, c.b0, d0, 1);
        if (!next.some(p => p.i === c.k)) end(c.a1, c.b1, d1, -1);
      }
    }
  }
  m.put('band', W.geo()); m.put('keel', T.geo()); m.put('dark', Pp.geo());
  return tiers;
}

// Keel buttresses on the terrace faces, on the underside girders' 15° rhythm, and ribs that tie the service
// ledge to the rim.

function buttresses(S) {
  const { K, m, tiers } = S;
  for (const t of tiers) for (let k = 0; k < 24; k++) {
    const deg = k * 15 + 7.5, j = Math.round(deg / STEP), a = deg * D;
    t.rays[j].forEach(([ra, rb], i) => {
      if (!t.cells[(j + N - 1) % N].some(p => p.k === i) || !t.cells[j].some(p => p.i === i)) return;
      if (t.ledge) {
        if (rb > RD - 1) K.fin(m, [[ra + 6, t.top - .3], [RD + .4, t.top - .3], [RD + .4, 25.4]], 3, a, 'keel');
        return;
      }
      const foot = S.groundAt(...xz(rb + 1, deg));
      if (foot === S.groundAt(...xz(rb + 8, deg)) && foot < t.top - 6 && !S.blockedAt(...xz(rb + 8, deg), 2)) {
        K.fin(m, [[rb - .5, foot - .3], [rb + 7, foot - .3], [rb + 1.2, t.top - 1.4], [rb - .5, t.top - 1.4]], 2.4, a, 'keel');
        K.box(m, 1.2, .8, 1.4, ...[xz(rb + 1.3, deg)].map(([x, z]) => [x, t.top - 1.9, z])[0], 'warm', -a);
      }
      if (t === tiers[0] && ra > 96) K.fin(m, [[ra + .5, -.3], [ra - 7, -.3], [ra - 1.2, t.top - 1.4], [ra + .5, t.top - 1.4]], 2.4, a, 'keel');
    });
  }
}

// Two pipes on brackets run along the foot of each terrace's outer face, where the face keeps to its full
// radius and the ground below is level.

function pipes(S) {
  const { K, m, tiers } = S;
  for (const t of tiers) if (!t.ledge) for (let j = 0; j < N; j += 4) {
    const deg = j * STEP, r = t.r1 + 1.4, full = k => t.cells[k % N].some(p => p.b0 > t.r1 - .5 && p.b1 > t.r1 - .5);
    if (![0, 1, 2, 3].every(k => full(j + k))) continue;
    const g = S.groundAt(...xz(t.r1 + 3, deg)), g2 = S.groundAt(...xz(t.r1 + 3, deg + 4 * STEP));
    if (g !== g2 || g > t.top - 6 || S.blockedAt(...xz(t.r1 + 3, deg), 1)) continue;
    for (const y of [1.4, 2.7]) {
      const [x0, z0] = xz(r, deg), [x1, z1] = xz(r, deg + 4 * STEP);
      K.rod(m, [x0, g + y, z0], [x1, g + y, z1], .45, 'plain');
    }
    if (j % 8 === 0) K.box(m, 2.4, 2.4, .5, ...[xz(t.r1 + .9, deg)].map(([x, z]) => [x, g + 1.9, z])[0], 'dark', -deg * D);
  }
}

// ---------- streets and lamps ----------

// Faint amber streets run along each terrace's outer edge, round the open deck and down every avenue and
// alley. Lamp posts line the avenues and ring the landmarks' plazas.

function streets(S) {
  const { K, m, tiers, claims } = S, Q = K.quads();
  const strip = (p, q, wd, y) => {
    const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz), nx = -dz / l * wd / 2, nz = dx / l * wd / 2;
    Q.quad([[p[0] - nx, p[1] - nz], [q[0] - nx, q[1] - nz], [q[0] + nx, q[1] + nz], [p[0] + nx, p[1] + nz]].map(([x, z]) => [[x, y, z], UP, [x, z]]));
  };
  const ring = (r, wd, y, ok) => {
    for (let j = 0; j < N; j++) {
      const d0 = j * STEP;
      if (ok(r, d0) && ok(r, d0 + STEP / 2) && ok(r, d0 + STEP)) strip(xz(r, d0), xz(r, d0 + STEP), wd, y);
    }
  };
  for (const t of tiers) if (!t.ledge) {
    ring(t.r1 - 5, 2.2, t.top + .2, (r, deg) => S.groundAt(...xz(r - 3, deg)) === t.top && S.groundAt(...xz(r + 3, deg)) === t.top);
  }
  const low = (r, deg) => {
    const [x, z] = xz(r, deg);
    return S.groundAt(x, z) === 0 && S.groundAt(...xz(r - 3, deg)) === 0 && S.groundAt(...xz(r + 3, deg)) === 0 && !S.blockedAt(x, z, 2, false);
  };
  for (const r of [92, 371, 433, 495, 557]) ring(r, 2.4, .2, low);
  for (const [c, w] of CUTS) for (let r = 84; r < 590; r += 6) if (low(r, c) && low(r + 6, c)) strip(xz(r, c), xz(r + 6, c), w > 6 ? 2.4 : 1.2, .32);
  m.put('street', Q.geo());

  const lamp = (x, z) => {
    if (S.groundAt(x, z) !== 0 || S.blockedAt(x, z, 1, false)) return;
    K.box(m, .6, 6.3, .6, x, 2.85, z, 'dark'); K.box(m, 1.4, 1.2, 1.4, x, 6.4, z, 'warm');
  };
  for (const [c, w] of CUTS) if (w > 6) for (let r = 96; r < 590; r += 24) for (const t of [-w + 2.5, w - 2.5]) {
    lamp(r * Math.cos(c * D) - t * Math.sin(c * D), r * Math.sin(c * D) + t * Math.cos(c * D));
  }
  for (let deg = 0; deg < 360; deg += 6) lamp(...xz(99, deg));
  for (const c of claims) if (c.r0 == null) for (let i = 0, n = Math.round(2 * Math.PI * (c.r + 5) / 22); i < n; i++) {
    const b = i / n * 2 * Math.PI;
    lamp(c.x + (c.r + 5) * Math.cos(b), c.z + (c.r + 5) * Math.sin(b));
  }
}

// ---------- the building kit ----------

// Builds one lot. Its u runs out from the core, v along the ring and y up from the lot's ground g. Every
// part's y is its bottom, and parts that stand on something start 0.3 m inside it. UVs are set in the lot's
// own frame before it turns, so windows keep their size on faces at any angle. Drums get UVs round their
// circumference.

function lot(S, deg, r, g) {
  const { K, m } = S, a = deg * D, c = Math.cos(a), s = Math.sin(a);
  const place = (geo, u, y, v) => geo.translate(r + u, g + y, v).rotateY(-a);
  const put = (key, geo, u = 0, y = 0, v = 0) => m.put(key, K.tri(geo.translate(r + u, g + y, v), key).rotateY(-a));
  const at = (u, y, v) => [(r + u) * c - v * s, g + y, (r + u) * s + v * c];
  return {
    zone: 'R', put, at,
    box: (key, w, h, d, u = 0, y = 0, v = 0) => put(key, new THREE.BoxGeometry(w, h, d), u, y + h / 2, v),
    cyl(key, r0, r1, h, u = 0, y = 0, v = 0, n = 16, open = false) {
      const geo = new THREE.CylinderGeometry(r1, r0, h, n, 1, open), uv = geo.attributes.uv, nm = geo.attributes.normal, p = geo.attributes.position;
      const lit = key === 'hull' || key === 'band', round = Math.PI * (r0 + r1);
      for (let i = 0; i < uv.count; i++) {
        if (Math.abs(nm.getY(i)) > .9) uv.setXY(i, lit ? .3 : p.getX(i), lit ? .25 : p.getZ(i));
        else uv.setXY(i, uv.getX(i) * round, p.getY(i) + g + y + h / 2);
      }
      m.put(key, place(geo, u, y + h / 2, v));
    },
    sign(w, h, d, u, y, v) { S.sign(this.zone, place(new THREE.BoxGeometry(w, h, d), u, y + h / 2, v)); },
    tip: (u, y, v, k = 1) => m.tips.push([...at(u, y, v), k]),
    dish: (u, y, v, k) => S.dishes.push([...at(u, y, v), k]),
  };
}

// A lit band round a w by d block at height y, t thick and t - 0.05 proud of its walls.

function band4(L, key, w, d, y, t = .35) {
  for (const s of [-1, 1]) {
    L.box(key, w + 2 * t, .5, t, 0, y, s * (d / 2 + t / 2 - .05));
    L.box(key, t, .5, d, s * (w / 2 + t / 2 - .05), y, 0);
  }
}

// Stacked pressure drums, one to three to a lot, with flanges over the joints, domed caps and glass tubes
// between the stacks. Housing.

function hab(L, w, d, h, R) {
  const n = Math.max(1, Math.min(3, Math.floor(d / w + .3))), pitch = d / n, rad = Math.min(w, pitch) * .4;
  let low = Infinity;
  for (let i = 0; i < n; i++) {
    const v = (i - (n - 1) / 2) * pitch, top = h * (.7 + R() * .45), r0 = rad * (.88 + R() * .12), drums = [];
    for (let y = 4; y < top - 6;) { const dh = 8 + R() * 4; drums.push([y, dh, R() < .3 ? r0 * .82 : r0]); y += dh; }
    if (!drums.length) drums.push([4, 10, r0]);
    L.cyl('keel', r0 + 2.5, r0 + 2.5, 4.3, 0, -.3, v, 18);
    drums.forEach(([y, dh, rr], k) => {
      L.cyl('hull', rr, rr, dh + .2, 0, y - .2, v, 18, true);
      const up = drums[k + 1]?.[2] ?? rr;
      L.cyl('dark', Math.max(rr, up) + 1, Math.max(rr, up) + 1, 1.4, 0, y + dh - .9, v, 18);
    });
    const [y, dh, rr] = drums[drums.length - 1], cap = y + dh;
    L.put('plain', new THREE.SphereGeometry(rr, 18, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .45, 1), 0, cap - .4, v);
    if (R() < .5) { L.box('dark', 1, 10, 1, 0, cap + rr * .45 - 1, v); L.tip(0, cap + rr * .45 + 9.6, v); }
    low = Math.min(low, cap);
  }
  for (let i = 0; i < n - 1; i++) for (let y = 15; y < low - 5; y += 14) {
    L.put('glass', new THREE.CylinderGeometry(1.8, 1.8, pitch - rad * 1.2, 10).rotateX(Math.PI / 2), 0, y, (i + .5 - (n - 1) / 2) * pitch);
  }
}

// Dormitory slabs on a shared keel podium, joined by glass tube bridges. Workers' housing.

function dorm(L, w, d, h, R) {
  const n = d > 46 ? 3 : 2, gap = 8, sd = (d - gap * (n - 1)) / n, sw = w * (.55 + R() * .3);
  L.box('keel', w, 6.3, d, 0, -.3, 0);
  let low = Infinity;
  for (let i = 0; i < n; i++) {
    const v = -d / 2 + sd / 2 + i * (sd + gap), hi = h * (.75 + R() * .35);
    L.box('hull', sw, hi, sd, 0, 5.7, v);
    L.box('dark', sw * .45, 3.3, sd * .4, (R() - .5) * sw * .3, 5.4 + hi, v);
    low = Math.min(low, 5.7 + hi);
  }
  for (let i = 0; i < n - 1; i++) {
    const v = -d / 2 + (i + 1) * (sd + gap) - gap / 2;
    for (let y = 16; y < low - 5; y += 12 + R() * 8) L.put('glass', new THREE.CylinderGeometry(1.6, 1.6, gap + 1.4, 8).rotateX(Math.PI / 2), (R() - .5) * sw * .4, y, v);
  }
}

// Housing that steps down toward the rim, with a garden on every step.

function stepped(L, w, d, h, R) {
  const sw = w / 3;
  for (let k = 0; k < 3; k++) {
    const hk = h * (1 - k * .28), u = -w / 2 + sw * (k + .5);
    L.box('hull', sw, hk + .3, d, u, -.3, 0);
    L.box('lawn', sw * .8, .6, d * .86, u, hk - .3, 0);
    if (R() < .5) L.sign(.5, 2.4, d * .4, u + sw / 2 + .2, hk * .7, 0);
  }
}

// Hydroponic vaults glow green from inside, with dark ribs, a green ridge and a pump house. Tall lots get a
// vertical farm instead, a green-lit tower banded by its floor slabs.

function greenhouse(L, w, d, h, R) {
  if (h > 44 && R() < .45) {
    const s = Math.min(w, d) * .55, hh = h * .8;
    L.box('keel', s + 5, 4.3, s + 5, 0, -.3, 0);
    L.box('lawn', s, hh, s, 0, 3.8, 0);
    for (let y = 9; y < hh - 2; y += 7) L.box('dark', s + .8, .8, s + .8, 0, 3.4 + y, 0);
    L.box('green', s + 1.2, 1.2, s + 1.2, 0, 3.8 + hh - 1.6, 0);
    L.box('dark', s * .6, 3.3, s * .6, 0, 3.5 + hh, 0);
    return;
  }
  L.box('keel', w, 2.3, d, 0, -.3, 0);
  const n = Math.max(1, Math.round(d / 17)), pitch = d / n, rad = Math.min(pitch / 2 - 1, 8.5), len = w - 9;
  for (let i = 0; i < n; i++) {
    const v = -d / 2 + pitch * (i + .5);
    L.put('lawn', new THREE.CylinderGeometry(rad, rad, len, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), -3.5, 1.8, v);
    for (const u of [-len / 3, 0, len / 3]) L.put('dark', new THREE.TorusGeometry(rad + .15, .3, 4, 12, Math.PI).rotateY(Math.PI / 2), -3.5 + u, 1.8, v);
    L.box('green', len - 1, .5, .7, -3.5, 1.6 + rad, v);
  }
  L.box('band', 6, 8.3, d * .5, w / 2 - 3.2, 1.7, 0);
}

// A machine hall in keel plates with clerestory strips, radiator fins down both long sides with an amber edge,
// and exhaust stacks with beacons.

function machine(L, w, d, h, R) {
  const hh = 10 + R() * 6, hd = d * .68, fd = (d - hd) / 2 - .5;
  L.box('keel', w, hh + .3, hd, 0, -.3, 0);
  for (let u = -w / 2 + 5; u < w / 2 - 3; u += 8) L.box('band', 3, 3, hd - 4, u, hh - .3, 0);
  for (const s of [-1, 1]) {
    for (let u = -w / 2 + 1.5; u <= w / 2 - 1.5; u += 2.4) L.box('dark', .45, hh * .75, fd + .3, u, 0, s * (hd / 2 + fd / 2 - .1));
    L.box('warm', w - 2, .35, .4, 0, hh * .75 - .1, s * (hd / 2 + fd - .1));
  }
  for (const v of [-hd / 4, hd / 4]) if (R() < .7) {
    const u = (R() - .5) * w * .6;
    L.cyl('plain', 2.2, 1.6, hh + 12.3, u, -.3, v, 10);
    L.tip(u, hh + 13, v);
  }
}

// A tank farm stands on a keel pad. It holds domed tanks with catwalks and pipe runs, or long tanks on saddles.

function tanks(L, w, d, h, R) {
  L.box('keel', w, 1.3, d, 0, -.3, 0);
  if (R() < .55) {
    const rad = 4.5 + R() * 2.5, p = rad * 2 + 3.5, nu = Math.max(1, Math.floor(w / p)), nv = Math.max(1, Math.floor(d / p)), th = 12 + R() * 14;
    for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) {
      const u = (i - (nu - 1) / 2) * p, v = (k - (nv - 1) / 2) * p, t = th * (.8 + R() * .3);
      L.cyl('keel', rad, rad, t, u, .8, v, 14, true);
      L.put('plain', new THREE.SphereGeometry(rad, 14, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .4, 1), u, .7 + t, v);
      L.cyl('dark', rad + .4, rad + .4, 1, u, .8 + t * .55, v, 14);
      L.box('warm', .8, .8, .8, u + rad + .1, 1.5, v);
      L.box('lamp', .9, .9, .9, u, .4 + t + rad * .4, v);
    }
    for (let k = 0; k < nv - 1; k++) L.box('dark', (nu - 1) * p + 3, .9, .9, 0, 3, (k + .5 - (nv - 1) / 2) * p);
  } else {
    const rad = 4 + R() * 2, n = Math.max(1, Math.floor(d / (rad * 2 + 3))), len = w - rad * 2 - 4;
    for (let k = 0; k < n; k++) {
      const v = (k - (n - 1) / 2) * (d / n);
      L.put('plain', new THREE.CapsuleGeometry(rad, len, 3, 12).rotateZ(Math.PI / 2), 0, 2 + rad, v);
      for (const u of [-len / 3, len / 3]) L.box('keel', 1.6, rad + .6, rad * 1.5, u, .7, v);
      L.box('warm', .8, .8, .8, len / 3, 1.2, v + rad * .75 + .2);
    }
  }
}

// A cargo warehouse with doors onto a container yard, and a gantry crane on rails over the yard.

function warehouse(L, w, d, h, R) {
  const sw = w * .48, su = -w / 2 + sw / 2, hh = 12 + R() * 5;
  L.box('plain', sw, hh + .3, d, su, -.3, 0);
  L.box('dark', sw + 1, 1, d + 1, su, hh - .4, 0);
  for (let v = -d / 2 + 6; v < d / 2 - 4; v += 11) L.box('warm', .5, 6, 6.5, su + sw / 2 + .1, -.3, v);
  const u0 = su + sw / 2 + 4, u1 = w / 2 - 1.5, uc = (u0 + u1) / 2, span = u1 - u0, vc = (R() - .5) * d * .5;
  for (const u of [u0, u1]) L.box('dark', .8, .6, d, u, -.3, 0);
  for (let v = -d / 2 + 3; v < d / 2 - 2; v += 3.2) {
    if (R() < .3 || Math.abs(v - vc) < 4) continue;
    for (let k = 0, n = 1 + (R() * 3 | 0); k < n; k++) L.box(['keel', 'plain', 'dark', 'band'][R() * 4 | 0], span * .7, 2.6, 2.6, uc, k * 2.5 - .3, v);
  }
  for (const u of [u0 + .5, u1 - .5]) for (const s of [-3, 3]) L.box('dark', 1.2, 22, 1.2, u, -.3, vc + s);
  L.box('dark', span + 3, 2.4, 2.4, uc, 21.4, vc);
  const tu = uc + (R() - .5) * span * .5;
  L.box('keel', 3.5, 2.6, 3.4, tu, 19.1, vc);
  L.box('lamp', 1.6, .5, 1.6, tu, 18.7, vc);
  for (const u of [u0, u1]) L.tip(u, 24.6, vc);
}

// A data center is a dark block banded with amber light, with cooling fins down its sides, fan rows on its roof
// and sometimes a dish.

function datacenter(L, w, d, h, R) {
  const hh = Math.max(16, h * .5);
  L.box('keel', w, hh + .3, d, 0, -.3, 0);
  for (const y of [hh * .33, hh * .66]) band4(L, 'warm', w, d, y);
  for (let v = -d / 2 + 3; v < d / 2 - 2.5; v += 4.6) L.box('dark', w * .78, 2.4, 2.3, 0, hh - .3, v);
  for (let u = -w / 2 + 2; u < w / 2 - 1.5; u += 2.6) for (const s of [-1, 1]) L.box('dark', .45, hh - 4, 1.8, u, 1.5, s * (d / 2 + .6));
  if (R() < .6) { L.box('dark', 2, 7.3, 2, w * .3, hh - .3, 0); L.dish(w * .3, hh + 7, 0, .9 + R() * .5); }
}

// An office tower rises from a podium in two or three setback blocks with ribbon windows. Corner fins light up on
// the top block, and a plant crown carries a dish or a mast.

function office(L, w, d, h, R) {
  L.box('hull', w, 8.3, d, 0, -.3, 0);
  let y = 8, bw = w * .8, bd = d * .8;
  const n = R() < .5 ? 2 : 3;
  for (let k = 0; k < n; k++) {
    const hk = (h - 8) / n * (k ? .85 : 1.3);
    L.box('band', bw, hk + .3, bd, 0, y - .3, 0);
    const fin = k < n - 1 ? 'dark' : L.zone === 'N' ? 'warm' : 'dim';
    for (const su of [-1, 1]) for (const sv of [-1, 1]) L.box(fin, .6, hk - 1, .6, su * (bw / 2 + .15), y, sv * (bd / 2 + .15));
    y += hk; bw *= .76; bd *= .76;
  }
  L.box('dark', bw, 4.3, bd, 0, y - .3, 0);
  if (L.zone === 'N' && R() < .6) { L.box('dark', 1.4, 5.3, 1.4, 0, y + 3.7, 0); L.dish(0, y + 8.8, 0, 1 + R() * .5); }
  else { L.box('dark', 1, 14, 1, 0, y + 3.7, 0); L.tip(0, y + 18.4, 0, 1.2); }
}

// A shopping arcade is a lit hall under a glass barrel roof, with colonnades, lit fascias and signs.

function arcade(L, w, d, h, R) {
  const hw = w * .58, hh = 8 + R() * 3;
  L.box('hull', hw, hh + .3, d, 0, -.3, 0);
  L.put('glass', new THREE.CylinderGeometry(hw * .34, hw * .34, d - 3, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), 0, hh - .2, 0);
  for (const s of [-1, 1]) {
    const uc = s * (hw / 2 + 2.4);
    for (let v = -d / 2 + 2; v <= d / 2 - 2; v += 6) L.box('dark', .7, 6.2, .7, uc + s * 1.6, -.3, v);
    L.box('plain', 5.2, .6, d, uc, 5.7, 0);
    L.box('warm', .3, .35, d - 1, uc + s * 2.65, 5.5, 0);
    for (let k = 0, n = 1 + (R() * 3 | 0); k < n; k++) L.sign(3, 4 + R() * 5, .7, s * (hw / 2 + 1.3), 6.2, (R() - .5) * (d - 8));
  }
}

// A capsule hotel hangs capsule rooms on all four sides of a core, with a sign on its crown.

function capsule(L, w, d, h, R) {
  const cw = Math.max(7, Math.min(w, d) - 9.5), slots = Math.max(1, Math.floor(cw / 3.1));
  L.box('dark', cw, h + .3, cw, 0, -.3, 0);
  for (let y = 4, row = 0; y < h - 5; y += 3.1, row++) for (const [nu, nv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    for (let k = 0; k < slots; k++) {
      if (R() < .3) continue;
      const t = (k - (slots - 1) / 2) * (cw / slots), out = 3.4 + (row + k) % 2 * .8;
      const u = nu ? nu * (cw / 2 + out / 2 - .3) : t, v = nv ? nv * (cw / 2 + out / 2 - .3) : t;
      L.box('hull', nu ? out : 2.7, 2.7, nu ? 2.7 : out, u, y, v);
    }
  }
  L.box('dark', cw * .7, 5, cw * .7, 0, h - .3, 0);
  L.sign(.8, 7, cw * .8, 0, h + 4.4, 0);
}

// A hotel slab stands on a podium, with a tall sign down its outer face and a sign on its banded crown.

function hotel(L, w, d, h, R) {
  const sw = w * .5, sd = d * .9;
  L.box('hull', w, 10.3, d, 0, -.3, 0);
  L.box('hull', sw, h + .3, sd, 0, 9.7, 0);
  L.box('band', sw * .8, 6.3, sd * .8, 0, 9.7 + h, 0);
  L.sign(1, h * .4, 3.2, sw / 2 + .3, 10 + h * .35, 0);
  L.sign(.8, 4, sd * .6, 0, 15.7 + h, 0);
}

// A clinic is a drum with a smaller banded drum on it, a roof pad and a white cross.

function clinic(L, w, d, h, R) {
  const rad = Math.min(w, d) / 2 - 1.5, top = rad * .68;
  L.cyl('hull', rad, rad, 9.3, 0, -.3, 0, 24);
  L.cyl('band', top, top, 9.3, 0, 8.7, 0, 20);
  L.cyl('plain', top * .7, top * .7, 1, 0, 17.7, 0, 16);
  L.box('white', .5, 5, 1.6, top + .1, 10.5, 0);
  L.box('white', .5, 1.6, 5, top + .2, 12.2, 0);
}

// A security post is a keel tower with a glass cab, floodlights and a beacon, beside a gate house.

function security(L, w, d, h, R) {
  const u = w * .22;
  L.box('band', w * .45, 4.3, d * .7, -w * .2, -.3, 0);
  L.cyl('keel', 2.8, 2.2, 16.3, u, -.3, 0, 8);
  L.cyl('glass', 4.2, 3.8, 3.4, u, 15.8, 0, 8);
  L.cyl('dark', 4.8, 4.8, .8, u, 19, 0, 8);
  for (const a of [-1, 1]) for (const b of [-1, 1]) L.box('lamp', .9, .9, .9, u + a * 3, 18.4, b * 3);
  L.tip(u, 20.6, 0, 1.2);
}

// An NBN dish yard holds dishes on posts beside a control hut.

function dishyard(L, w, d, h, R) {
  L.box('keel', w, 1.3, d, 0, -.3, 0);
  L.box('band', 8, 5.3, 10, -w / 2 + 5, .7, -d / 2 + 6);
  for (const v of d > 34 ? [-d / 4, d / 4] : [0]) {
    const u = w / 2 - 12, hh = 7 + R() * 6;
    L.box('dark', 2, hh + .3, 2, u, .7, v);
    L.dish(u, 1 + hh, v, 1.1 + R() * .6);
  }
}

// A comm mast tapers up from a keel base, with cross arms and a beacon.

function mast(L, w, d, h, R) {
  const hh = 40 + R() * 40;
  L.box('keel', w * .7, 3.3, d * .7, 0, -.3, 0);
  L.put('dark', new THREE.CylinderGeometry(.9, 2.6, hh, 4), 0, 2.7 + hh / 2, 0);
  for (const f of [.55, .8]) L.box('dark', 8 - f * 4, .6, .6, 0, 2.7 + hh * f, 0);
  L.tip(0, 3.5 + hh, 0, 1.4);
}

// A park is a lawn with crossing paths, a pond and trees.

function park(L, w, d, h, R) {
  L.box('lawn', w, .6, d, 0, -.3, 0);
  L.box('street', w - 4, .12, 1.8, 0, .36, 0);
  L.box('street', 1.8, .12, d - 4, 0, .52, 0);
  L.cyl('glass', 4.5, 4.5, .2, 0, .62, 0, 20);
  for (let i = 0, n = Math.floor(w * d / 80); i < n; i++) {
    const u = (R() - .5) * (w - 5), v = (R() - .5) * (d - 5), s = 2.2 + R() * 1.6;
    if (Math.abs(u) < 3 || Math.abs(v) < 3 || Math.hypot(u, v) < 8) continue;
    L.box('dark', .6, 3.4, .6, u, .2, v);
    L.put('green', new THREE.IcosahedronGeometry(s, 0).scale(1, 1.3, 1), u, 3.3 + s * 1.05, v);
  }
}

// Each kit type gives footprint ranges out from the core (w) and along the ring (d), a height range, its build,
// and weights for the commercial half, NBN's half, the rest and industry.

const TYPES = [
  { w: [24, 38], d: [24, 64], h: [34, 74], wt: [.3, .3, 3, 0], build: hab },
  { w: [18, 30], d: [36, 58], h: [28, 58], wt: [.4, .6, 2, .5], build: dorm },
  { w: [30, 46], d: [20, 40], h: [22, 40], wt: [.8, .2, 2, 0], build: stepped },
  { w: [30, 48], d: [22, 52], h: [30, 60], wt: [.2, .2, 1.6, .3], build: greenhouse },
  { w: [30, 46], d: [26, 42], h: [0, 0], wt: [0, .4, .5, 2], build: machine },
  { w: [22, 40], d: [22, 44], h: [0, 0], wt: [0, .2, .3, 2.4], build: tanks },
  { w: [38, 48], d: [30, 54], h: [0, 0], wt: [0, 0, 0, 2.6], build: warehouse },
  { w: [26, 42], d: [26, 46], h: [30, 60], wt: [0, 3, 0, .5], build: datacenter },
  { w: [26, 40], d: [26, 40], h: [48, 96], wt: [.4, 3, .3, 0], build: office },
  { w: [26, 40], d: [28, 46], h: [0, 0], wt: [0, 1.2, 0, .2], build: dishyard },
  { w: [24, 36], d: [36, 60], h: [0, 0], wt: [3, .2, .4, 0], build: arcade },
  { w: [18, 24], d: [18, 24], h: [30, 70], wt: [1.6, 0, .6, 0], build: capsule },
  { w: [26, 38], d: [24, 42], h: [40, 86], wt: [2.4, .3, .2, 0], build: hotel },
  { w: [22, 30], d: [22, 30], h: [0, 0], wt: [.5, .3, .6, .2], build: clinic },
  { w: [14, 20], d: [14, 20], h: [0, 0], wt: [.3, .6, .3, .4], build: security },
  { w: [10, 14], d: [10, 14], h: [0, 0], wt: [.1, .3, .1, .15], build: mast },
  { w: [28, 48], d: [28, 60], h: [0, 0], wt: [.4, .25, .7, 0], build: park },
];

// True if a w by d footprint at (deg, r), widened by 3 m all round, stands wholly on ground at height y. On the
// open deck it must also keep 6 m from every claim and out of the cuts.

function fits(S, deg, r, w, d, y, flat) {
  const a = deg * D, c = Math.cos(a), s = Math.sin(a), W = w + 6, Dd = d + 6, nu = Math.ceil(W / 4), nv = Math.ceil(Dd / 4);
  for (let i = 0; i <= nu; i++) for (let k = 0; k <= nv; k++) {
    const u = -W / 2 + W * i / nu, v = -Dd / 2 + Dd * k / nv, x = (r + u) * c - v * s, z = (r + u) * s + v * c;
    if (S.groundAt(x, z) !== y || (flat && S.blockedAt(x, z, 6))) return false;
  }
  return true;
}

// Picks a type for one lot by its zone and builds it on the first footprint that fits. A lot where nothing fits
// stays open as a small plaza.

function plot(S, row, deg, rm, depth, len) {
  const R = S.K.rand, c = clamp(Math.cos(deg * D) * 1.6), n = clamp((Math.cos((deg - 205) * D) - .45) / .4);
  const z = [c, n, Math.max(0, 1 - c - n)].map(v => v * (1 - row.ind)).concat(row.ind);
  const pool = TYPES.map(t => [t, t.wt.reduce((s, w, i) => s + w * z[i], 0)]).filter(([, w]) => w > 0);
  const total = pool.reduce((s, [, w]) => s + w, 0);
  for (let tries = 0; tries < 3; tries++) {
    let p = R() * total, t = pool[0][0];
    for (const [tt, w] of pool) if ((p -= w) < 0) { t = tt; break; }
    let w = Math.min(depth - 6, t.w[0] + R() * (t.w[1] - t.w[0])), d = Math.min(len - 8, t.d[0] + R() * (t.d[1] - t.d[0]));
    for (let s = 0; s < 3 && w >= t.w[0] * .7 && d >= t.d[0] * .7; s++, w *= .85, d *= .85) {
      const r = rm + (R() - .5) * Math.max(0, depth - 6 - w);
      if (!fits(S, deg, r, w, d, row.y, row.flat)) continue;
      const L = lot(S, deg, r, row.y);
      L.zone = c > .5 && c >= n ? 'C' : n > .5 ? 'N' : 'R';
      t.build(L, w, d, (t.h[0] + R() * (t.h[1] - t.h[0])) * row.hf, R);
      return;
    }
  }
}

// Each row splits into runs where its middle line stays on its own ground, and each run into even lots, so no
// lot straddles a cut. The build yields to the browser after each row (K.step).

async function fill(S) {
  const R = S.K.rand;
  for (const row of ROWS) {
    await S.K.step?.();
    const rm = (row.r0 + row.r1) / 2, depth = row.r1 - row.r0;
    const good = Array.from({ length: N }, (_, j) => {
      const [x, z] = xz(rm, (j + .5) * STEP);
      return S.groundAt(x, z) === row.y && !(row.flat && S.blockedAt(x, z, 6));
    });
    const s0 = good.indexOf(false), runs = [];
    if (s0 < 0) runs.push([0, N]);
    else for (let j = s0 + 1, a = -1; j <= s0 + N; j++) {
      const g = good[j % N];
      if (g && a < 0) a = j;
      if (!g && a >= 0) { runs.push([a, j]); a = -1; }
    }
    for (const [a, b] of runs) {
      const arc = (b - a) * STEP * D * rm, k = Math.max(1, Math.round(arc / (30 + R() * 16))), len = arc / k;
      for (let i = 0; i < k; i++) plot(S, row, (a + (i + .5) * (b - a) / k) * STEP, rm, depth, len);
    }
  }
}

// The service ledge holds two items in each 15° bay, as under the deck. They are radiator banks, tank pairs,
// service pods, mast clusters, and dishes on NBN's side.

function ledge(S) {
  const R = S.K.rand;
  for (let k = 0; k < 24; k++) for (const off of [-3.5, 3.5]) {
    const deg = k * 15 + off;
    if (!fits(S, deg, 584, 22, 30, 12, false)) continue;
    const L = lot(S, deg, 584, 12), p = R();
    if (clamp((Math.cos((deg - 205) * D) - .45) / .4) > .5 && p < .6) {
      L.box('keel', 20, 1.3, 26, 0, -.3, 0);
      for (const v of [-7, 7]) { const hh = 6 + R() * 5; L.box('dark', 2, hh + .3, 2, 0, .7, v); L.dish(0, 1 + hh, v, 1.1 + R() * .4); }
    } else if (p < .35) {
      for (let v = -12; v <= 12; v += 3.4) { L.box('dark', 18, 11.3, .8, 0, -.3, v); L.box('warm', 18.4, .4, 1, 0, 10.8, v); }
    } else if (p < .6) {
      for (const u of [-5.5, 5.5]) {
        L.put('plain', new THREE.CapsuleGeometry(4.2, 16, 3, 10).rotateX(Math.PI / 2), u, 6, 0);
        for (const v of [-7, 7]) L.box('keel', 6, 3, 1.6, u, -.3, v);
      }
    } else if (p < .82) {
      L.box('hull', 14, 10.3, 20, 0, -.3, 0); L.box('keel', 5, 5, 5, 0, 9.7, 0); L.box('lamp', 6, .6, 6, 0, 14.4, 0);
    } else {
      L.box('keel', 10, 3.3, 16, 0, -.3, 0);
      for (const [v, len] of [[-5, 26 + R() * 12], [0, 36 + R() * 16], [5, 22 + R() * 10]]) { L.box('dark', 1.6, len, 1.6, 0, 2.7, v); L.tip(0, 3.9 + len, v, 1.2); }
    }
  }
}

// White dishes, one instanced mesh, faced up and out. Each dish's vertex sits on its post. The deck's top is in
// shade, so the dishes glow faintly and show from both sides.

function dishes(S) {
  if (!S.dishes.length) return;
  const g = new THREE.SphereGeometry(9, 16, 5, 0, Math.PI * 2, 0, .95).rotateX(Math.PI).translate(0, 9, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0xdfe6ee, roughness: .35, metalness: .25, emissive: 0x4a525c, side: THREE.DoubleSide });
  const im = new THREE.InstancedMesh(g, mat, S.dishes.length), o = new THREE.Object3D();
  S.dishes.forEach(([x, y, z, s], i) => {
    o.position.set(x, y, z); o.lookAt(x * 1.4, y + 300, z * 1.4); o.rotateX(Math.PI / 2); o.scale.setScalar(s);
    o.updateMatrix(); im.setMatrixAt(i, o.matrix);
  });
  S.m.group.add(im);
  (S.m.own ??= []).push(mat);
}

// Fills the deck. K.frame takes everything but the commercial half's signs, which go in pink. K.claims holds the
// ground the landmarks stand on, and that ground stays at y = 0 and empty. K.step, if given, yields to the
// browser between steps.

export async function deck(K, pink) {
  const m = K.frame, claims = K.claims, S = { K, m, claims, dishes: [], pink };
  let inv = null;
  if (pink) { pink.group.updateMatrix(); inv = pink.group.matrix.clone().invert(); }
  S.sign = (zone, g) => {
    if (zone === 'C' && inv) pink.put('neon', g.applyMatrix4(inv));
    else m.put(zone === 'N' || K.rand() < .4 ? 'warm' : 'neon', g);
  };
  S.tiers = terraces(S);
  S.groundAt = (x, z) => {
    const r = Math.hypot(x, z), f = (((Math.atan2(z, x) / D) % 360 + 360) % 360) / STEP, j = Math.floor(f) % N, s = f - Math.floor(f);
    for (const t of S.tiers) for (const c of t.cells[j]) if (r >= c.a0 + (c.a1 - c.a0) * s && r <= c.b0 + (c.b1 - c.b0) * s) return t.top;
    return 0;
  };
  S.blockedAt = (x, z, mc, cuts = true) => {
    const r = Math.hypot(x, z);
    return r < 80 || r > RD - 4 || blocked(claims, Math.atan2(z, x) / D, mc, cuts).some(([a, b]) => r > a && r < b);
  };
  buttresses(S);
  pipes(S);
  streets(S);
  await K.step?.();
  ledge(S);
  await fill(S);
  dishes(S);
}
