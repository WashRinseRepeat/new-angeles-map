// Exosphere Luxury Condominiums. Name and facts from Shadow of the Beanstalk. Shape and place are invented.
//
// A tower of curved balcony floors clasped to the trunk on NBN's side, between the lift shafts at 180° and
// 240°. Each floor turns a little and reaches a little further than the one below, so the tower twists and
// flares up to a planted canopy that stays hang from the Ops hub. Trees stand on its deep balconies, two floors
// are open sky gardens, two glass-floored penthouses and a glass-bottomed pool cantilever out over Earth, and a
// planted sphere hangs under its foot like a pendant. The module sits at the station's origin, so every point
// here is in station coordinates.

import * as THREE from 'three';

const TEXT = 'Homes for the super-wealthy and NBN talent, about a third of the way up.';

// Slab k lies at Y0 + k H; floor k is the room above it, and slab N carries the canopy. Between GRIP degrees the
// floors run into the trunk; past them they keep to r 102, so the lift cars at r 91–97 pass behind them.

const B = 90, T = -1;
const Y0 = -590, H = 9, N = 29, GRIP = [B - 25, B + 25], GARDENS = [10, 18], WAVE = 2.2, DEPTH = 5.5;
const BALL = { a: B - 10 * T, r: 132, y: -626, R: 27 };
const CAN = { a: B + 4 * T, r: 228, w: 40 };

const lens = u => Math.abs(u) >= 1 ? 0 : (1 - Math.abs(u) ** 2.4) ** (1 / 2.4);
const rin = deg => deg >= GRIP[0] && deg <= GRIP[1] ? 89 : 102;
const yk = k => Y0 + k * H;

// Each floor's axis, reach and half-width in degrees.

const ax = k => B + T * (20 * k / (N - 1) - 10);
const ro = k => 150 + 55 * (k / (N - 1)) ** .9;
const wd = k => 30 + 6 * Math.sin(Math.PI * k / (N - 1));

// The outline of floor k at deg, inset meters in. wave ripples the balcony edges, shifted floor by floor.

const edge = (k, deg, inset = 0, wave = 0) => {
  const u = (deg - ax(k)) / wd(k), l = lens(u);
  return Math.max(rin(deg) + 2, 102 + (ro(k) - inset - 102) * l + wave * Math.sin(u * 8.6 + k * 1.1) * l);
};
const canopy = d => Math.max(rin(d) + 2, 102 + (CAN.r - 102) * lens((d - CAN.a) / CAN.w));

// Light behind the glass: golds and warm whites, now and then a cool white.

const GOLD = [[1, .58, .26], [1, .7, .4], [1, .8, .58], [1, .5, .2], [.75, .85, 1]];

export function exosphere(M, P, K) {
  const { D, rand, tri, box, radial, arc, fin, rod, beads, cyl, frame } = K;
  const m = M('Exosphere Luxury Condominiums');
  const p3 = (r, d, y) => [r * Math.cos(d * D), y, r * Math.sin(d * D)];
  const xz = (r, d) => [r * Math.cos(d * D), r * Math.sin(d * D)];
  const along = (rf, a0, a1, step = 5) => {
    const n = Math.max(2, Math.ceil(rf((a0 + a1) / 2) * (a1 - a0) * D / step));
    return Array.from({ length: n + 1 }, (_, i) => xz(rf(a0 + (a1 - a0) * i / n), a0 + (a1 - a0) * i / n));
  };

  // A flat plate from y0 to y1 over a closed outline of [x, z] points. Points closer than 5 cm merge, and
  // zero-area triangles drop out, because a triangle without a normal lights as NaN and bloom spreads it.

  function slab(pts, y0, y1, key) {
    pts = pts.filter((p, i) => { const q = pts[(i + 1) % pts.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > .05; });
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z))), { depth: y1 - y0, bevelEnabled: false });
    g.rotateX(Math.PI / 2).translate(0, y1, 0);
    const p = g.attributes.position, P = [], N = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
      const n = c.clone().sub(b).cross(a.clone().sub(b)), l = n.length();
      if (l < 1e-3) continue;
      n.divideScalar(l);
      for (const v of [a, b, c]) { P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); }
    }
    const s = new THREE.BufferGeometry();
    s.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    s.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    m.put(key, tri(s, key));
  }

  // The same between two radial outlines over degrees a0 to a1. The inner outline steps where the grip ends,
  // so it gets a point on each side of the step.

  function plate(out, inn, a0, a1, y0, y1, key) {
    const n = Math.max(6, Math.ceil((a1 - a0) / 1.5)), ds = Array.from({ length: n + 1 }, (_, i) => a0 + (a1 - a0) * i / n);
    const back = [...ds, ...GRIP.filter(s => s > a0 && s < a1).flatMap(s => [s - 1e-3, s + 1e-3])].sort((a, b) => b - a);
    slab([...ds.map(d => xz(out(d), d)), ...back.map(d => xz(Math.min(inn(d), out(d) - .8), d))], y0, y1, key);
  }

  // ---------- glass ----------

  // The panes are one mesh of their own with vertex colors, so each home glows in its own light, brighter under
  // its ceiling. Units marked live switch on and off over the evening. The panes stand 15 cm proud of the dark
  // wall, and a 25 cm gap at each side shows the wall as a mullion.

  const GP = [], GC = [], live = [];
  const nrm = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; };
  function pane(A, B, y0, y1, top, bot) {
    const [nx, nz] = nrm(A, B), c = [[A[0], y0, A[1], bot], [B[0], y0, B[1], bot], [B[0], y1, B[1], top], [A[0], y1, A[1], top]];
    const f = new THREE.Vector3(...c[2].slice(0, 3)).sub(new THREE.Vector3(...c[0].slice(0, 3))).cross(new THREE.Vector3(...c[3].slice(0, 3)).sub(new THREE.Vector3(...c[1].slice(0, 3))));
    const q = f.x * nx + f.z * nz >= 0 ? c : [c[0], c[3], c[2], c[1]];
    for (const v of [q[0], q[1], q[2], q[0], q[2], q[3]]) { GP.push(v[0], v[1], v[2]); GC.push(...v[3]); }
  }
  function wall(pts, y0, y1, lit) {
    let col = null, cur = null;
    for (let i = 0; i + 1 < pts.length; i++) {
      if (i === 0 || rand() < .26) {
        const c = GOLD[rand() < .07 ? 4 : rand() * 4 | 0], k = .35 + rand() ** 1.5 * 1.05;
        col = rand() < lit ? c.map(v => v * k) : rand() < .3 ? c.map(v => v * .16) : null;
        cur = col && rand() < .06 ? { i: GP.length / 3, n: 0, w: .02 + rand() * .05, ph: rand() * 9 } : null;
        if (cur) live.push(cur);
      }
      if (!col) continue;
      const [nx, nz] = nrm(pts[i], pts[i + 1]), [ax0, az0] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax0, bz - az0), s = Math.min(.25, l / 4) / l;
      const A = [ax0 + (bx - ax0) * s + nx * .15, az0 + (bz - az0) * s + nz * .15], B = [bx - (bx - ax0) * s + nx * .15, bz - (bz - az0) * s + nz * .15];
      pane(A, B, y0, y1, col, col.map(v => v * .55));
      if (cur) cur.n += 6;
    }
  }

  // Glass rails along an outline, faint cool lines that catch the station's light.

  function rail(pts, y) { for (let i = 0; i + 1 < pts.length; i++) pane(pts[i], pts[i + 1], y, y + 1.1, [.3, .38, .46], [.2, .26, .32]); }

  // A lit tree: a trunk, a crown of dark grass glow (one in five bright), an uplight at its foot.

  function tree(x, y, z, s) {
    box(m, .5 * s, 3.2 * s, .5 * s, x, y + 1.6 * s - .2, z, 'dark');
    const key = rand() < .08 ? 'green' : 'lawn';
    m.put(key, tri(new THREE.IcosahedronGeometry(2.1 * s, 1).scale(1, .8, 1).translate(x, y + 4 * s, z), key));
    box(m, .5, .3, .5, x + .9 * s, y + .05, z, 'warm');
  }

  // A lit suite, seen only when the tower opens: a box in one of the homes' golds.

  function suite(w, h, d, x, y, z, ry) {
    const g = new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z).toNonIndexed(), c = GOLD[rand() * 4 | 0], k = .45 + rand() * 1.1;
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count * 3 }, (_, i) => c[i % 3] * k), 3));
    m.put('room', g);
  }

  // A keel fin in the vertical plane at angle a, t meters to the side of the radial plane, from an [r, y] profile.

  function sideFin(pts, w, a, t) {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([r, y]) => new THREE.Vector2(r, y))), { depth: w, bevelEnabled: false });
    m.put('keel', tri(g.translate(0, 0, t - w / 2).rotateY(-a * D), 'keel'));
  }

  // ---------- the tower ----------

  m.interior = true;
  m.tips = [];
  for (let k = 0; k < N; k++) {
    const y = yk(k), top = y + 1.1, a0 = Math.max(B - 47, ax(k) - wd(k)), a1 = Math.min(B + 47, ax(k) + wd(k));
    const S = d => edge(k, d, 0, WAVE), F = d => edge(k, d, DEPTH);
    plate(S, rin, a0, a1, y, top, 'plain');
    rail(along(d => S(d) - .3, a0 + .6, a1 - .6, 4), top);

    // Downlights under each balcony edge. The foot's underside is a glass floor that looks down on Earth.

    const n = Math.ceil(ro(k) * (a1 - a0) * D / 12);
    for (let i = 1; i < n; i++) { const d = a0 + (a1 - a0) * i / n; box(m, .5, .5, .5, ...p3(S(d) - 1.2, d, y - .45), 'lamp'); }
    if (k === 0) plate(d => S(d) - .8, d => rin(d) + 1.5, a0 + .5, a1 - .5, y - .3, y - .15, 'glass');

    // A sky garden floor is open: columns, trees and a pool. Every other floor is a dark body behind its glass,
    // with rooms inside and trees on its deepest balconies.

    if (GARDENS.includes(k)) {
      for (const [x, z] of along(F, a0 + 2, a1 - 2, 14)) box(m, 1.4, H - .6, 1.4, x, top + (H - .6) / 2 - .2, z, 'plain');
      plate(d => edge(k, d, 4), d => edge(k, d, 10), ax(k) - wd(k) * .5, ax(k) + wd(k) * .5, top - .2, top + .15, 'glass');
      for (let i = 0; i < 10; i++) {
        const d = ax(k) + (rand() * 2 - 1) * wd(k) * .8, r = rin(d) + 6 + rand() * (edge(k, d, 11) - rin(d) - 6);
        if (r > rin(d) + 5) tree(...p3(r, d, top), 1 + rand() * .4);
      }
      continue;
    }
    plate(F, rin, a0, a1, y + .5, yk(k + 1) + .5, 'dark');
    wall(along(F, a0 + .8, a1 - .8), top + .1, yk(k + 1) - .1, .55);
    for (let i = 0; i < 9; i++) {
      const d = ax(k) + (rand() * 2 - 1) * wd(k) * .85, r0 = rin(d) + 4, r1 = F(d) - 4;
      if (r1 - r0 > 8) suite(8 + rand() * 7, H * .6, 6 + rand() * 4, ...p3(r0 + rand() * (r1 - r0), d, top + H * .32), -d * D);
    }
    for (let i = 0; i < 6; i++) {
      const d = ax(k) + (rand() * 2 - 1) * wd(k) * .85;
      if (S(d) - F(d) > 4.4) tree(...p3((S(d) + F(d)) / 2 - .4, d, top), .8 + rand() * .35);
    }
  }

  // ---------- the crown ----------

  // The canopy reaches past the top floor on keel brackets. A pool runs along its edge, a lawn with amber paths
  // and lit trees spreads round a glass spa pavilion, and a faint green line marks its rim.

  const yc = yk(N), cTop = yc + 1.8, c0 = CAN.a - CAN.w, c1 = CAN.a + CAN.w;
  plate(canopy, rin, c0, c1, yc, cTop, 'plain');
  plate(d => canopy(d) + .15, d => canopy(d) - .5, c0 + 2, c1 - 2, yc + .3, yc + 1.2, 'dim');
  plate(d => canopy(d) - 2, d => canopy(d) - 10, CAN.a - CAN.w * .62, CAN.a + CAN.w * .62, cTop - .2, cTop + .15, 'glass');
  rail(along(d => canopy(d) - .4, c0 + 3, c1 - 3, 4), cTop);
  for (const d of [-26, -10, 6, 22].map(o => CAN.a + T * o)) fin(m, [[edge(N - 1, d, DEPTH) - 4, yc - 18], [edge(N - 1, d, DEPTH) - 4, yc + .5], [canopy(d) - 6, yc + .5]], 2.4, d * D, 'keel');
  for (let i = 1; i < 20; i++) { const d = c0 + 2 * CAN.w * i / 20; box(m, .5, .5, .5, ...p3(canopy(d) - 1.5, d, yc - .45), 'lamp'); }
  plate(() => 118, rin, B - 13, B + 13, cTop - .3, cTop + 6, 'dark');
  wall(along(() => 118, B - 12.5, B + 12.5, 4), cTop + .3, cTop + 5.6, .95);
  plate(() => 122, rin, B - 15, B + 15, cTop + 5.8, cTop + 6.6, 'plain');
  const beds = [-.8, -.42, -.04, .34, .72].map(f => CAN.a + f * CAN.w), ring = d => Math.max(150, canopy(d) - 14);
  for (let i = 0; i + 1 < beds.length; i++) plate(d => Math.min(168, ring(d) - 4), () => 132, beds[i] + 2.5, beds[i + 1] - 2.5, cTop - .1, cTop + .2, 'lawn');
  for (const d of beds.slice(1, -1)) radial(m, d * D, 121, canopy(d) - 10.5, cTop + .18, 1.4, .36, 'street');
  plate(d => ring(d) + 1.2, ring, beds[0], beds[4], cTop + .05, cTop + .22, 'street');

  // An allée of lit trees on the paving between the beds and the pool.

  for (const f of [.3, .7]) for (let d = beds[0] + 2; d < beds[4] - 1; d += 4.5) {
    const r = 172 + (ring(d) - 176) * f;
    if (r > 174 && beds.every(b => Math.abs(d - b) > 2)) tree(...p3(r, d, cTop), 1.3 + rand() * .5);
  }

  // Four stays hang the canopy from the Ops hub's underside, strung with amber lamps like the pylons' stays.

  for (const d of [-22, -8, 8, 22].map(o => CAN.a + o)) {
    const p = p3(140, d, -176), q = p3(canopy(d) - 3, d, cTop);
    rod(m, p, q, 1.8);
    beads(m, [p[0], p[1] + 1.9, p[2]], [q[0], q[1] + 1.9, q[2]], 12, 1.6, 'warm');
    box(m, 4, 2.4, 4, q[0], q[1] + 1, q[2], 'keel');
  }

  // ---------- penthouses and the sky pool ----------

  // Each penthouse juts from the tower on a keel bracket: two storeys of lit glass on a glass floor, with a
  // terrace and a tree on its roof. Its slabs stand 0.4 m proud of the tower's, so no faces meet. The lower one
  // has a private pod dock under its tip.

  const local = a => {
    const loc = (u, t) => [u * Math.cos(a * D) - t * Math.sin(a * D), u * Math.sin(a * D) + t * Math.cos(a * D)];
    const L3 = (u, t, y) => { const [x, z] = loc(u, t); return [x, y, z]; };
    const stadium = (u0, u1, w) => {
      const c = u1 - w / 2, n = Math.max(1, Math.round((c - u0) / 5)), side = s => Array.from({ length: n }, (_, i) => loc(u0 + (c - u0) * i / n, s * w / 2));
      const tip = Array.from({ length: 13 }, (_, i) => { const t = -Math.PI / 2 + Math.PI * i / 12; return loc(c + w / 2 * Math.cos(t), w / 2 * Math.sin(t)); });
      return [...side(-1), ...tip, ...side(1).reverse()];
    };
    return { loc, L3, stadium };
  };
  for (const [k, a, len, dock] of [[7, B - 10 * T, 52, true], [21, B + 26 * T, 42, false]]) {
    const { L3, stadium } = local(a), u0 = edge(k, a, DEPTH) - 8, us = edge(k, a), u1 = us + len, w = 20, y = yk(k), top = y + 1.5, roof = y + 2 * H;
    slab(stadium(u0, u1, w), y - .4, top, 'plain');
    slab(stadium(us + 1, u1 - .8, w - 1.6), y - .7, y - .55, 'glass');
    slab(stadium(u0, u1 - 3, w - 6), y + .5, roof + .5, 'dark');
    wall(stadium(us - 1, u1 - 3, w - 6), top + .1, y + H - .4, .92);
    wall(stadium(us - 1, u1 - 3, w - 6), y + H + .4, roof - .5, .8);
    slab(stadium(u0, u1 - 2.4, w - 4.8), y + H - .4, y + H + .4, 'plain');
    slab(stadium(u0, u1, w), roof - .4, roof + 1.5, 'plain');
    rail(stadium(us, u1 - .4, w - .8).slice(1, -1), roof + 1.5);
    tree(...L3(u1 - 14, 4, roof + 1.5), 1.1);
    tree(...L3(u1 - 24, -4, roof + 1.5), .9);
    suite(14, 6, w - 9, ...L3(u1 - 16, 0, top + 3.4), -a * D);
    for (const t of [-6, 6]) sideFin([[u0 + 2, y - 26], [u0 + 2, y - .2], [u1 - 10, y - .2]], 2.4, a, t);
    for (let i = 0; i <= 8; i++) { const t = -Math.PI / 2 + Math.PI * i / 8; box(m, .5, .5, .5, ...L3(u1 - w / 2 + (w / 2 - 1) * Math.cos(t), (w / 2 - 1) * Math.sin(t), y - 1), 'lamp'); }
    m.tips.push([...L3(u1 + .6, 0, roof + .6), .9]);
    if (dock) {
      const [x, , z] = L3(u1 - 9, 0, 0);
      box(m, 2, 2.4, 2, x, y - 1.4, z, 'keel');
      m.put('plain', tri(new THREE.CapsuleGeometry(3, 8, 4, 10).rotateZ(Math.PI / 2).rotateY(-a * D).translate(x, y - 5.6, z), 'plain'));
      box(m, 6, .8, 6.4, x, y - 5.1, z, 'warm', -a * D);
    }
  }

  // ---------- the planted sphere ----------

  // A geodesic glasshouse hung under the tower's foot: panes lit green by the garden inside or dark where leaves
  // crowd them, a glass floor at its foot, a dark frame and a few bright nodes. A neck and four claws hold it,
  // and a bridge runs to it from the trunk.

  const O = new THREE.Vector3(...p3(BALL.r, BALL.a, BALL.y)), R = BALL.R;
  const ico = new THREE.IcosahedronGeometry(R, 2), ip = ico.attributes.position, bins = { green: [], lawn: [], glass: [] };
  for (let f = 0; f < ip.count; f += 3) {
    const cy = (ip.getY(f) + ip.getY(f + 1) + ip.getY(f + 2)) / 3, key = cy < -.75 * R ? 'glass' : rand() < .45 ? 'green' : 'lawn';
    for (let j = 0; j < 3; j++) bins[key].push(ip.getX(f + j) + O.x, ip.getY(f + j) + O.y, ip.getZ(f + j) + O.z);
  }
  for (const [key, list] of Object.entries(bins)) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
    g.computeVertexNormals();
    m.put(key, tri(g, key));
  }
  const seen = new Set(), V = j => new THREE.Vector3(ip.getX(j), ip.getY(j), ip.getZ(j));
  for (let f = 0; f < ip.count; f += 3) for (let j = 0; j < 3; j++) {
    const a = V(f + j), b = V(f + (j + 1) % 3), id = [a, b].map(p => p.toArray().map(c => c.toFixed(2)).join()).sort().join('|');
    if (seen.has(id)) continue;
    seen.add(id);
    rod(m, a.clone().setLength(R + .25).add(O).toArray(), b.clone().setLength(R + .25).add(O).toArray(), .4);
    if (rand() < .12) box(m, .9, .9, .9, ...a.clone().setLength(R + .4).add(O).toArray(), 'lamp');
  }
  for (const dy of [-14, -4, 6, 15]) {
    const rr = Math.sqrt(R * R - dy * dy) - 2;
    m.put('deck', new THREE.CylinderGeometry(rr, rr, .8, 32).translate(O.x, O.y + dy, O.z));
    for (let i = 0; i < 4; i++) { const t = rand() * Math.PI * 2, q = rr * (.2 + rand() * .6); tree(O.x + q * Math.cos(t), O.y + dy + .4, O.z + q * Math.sin(t), .7); }
  }
  cyl(m, 5, 5, O.y + R - 3, Y0 + .5, 'keel', O.x, O.z);
  const er = new THREE.Vector3(Math.cos(BALL.a * D), 0, Math.sin(BALL.a * D)), et = new THREE.Vector3(-Math.sin(BALL.a * D), 0, Math.cos(BALL.a * D));
  for (const phi of [45, 135, 225, 315]) {
    const dir = er.clone().multiplyScalar(Math.cos(phi * D)).addScaledVector(et, Math.sin(phi * D));
    const on = (h, lat) => O.clone().addScaledVector(dir, h * Math.cos(lat * D)).add(new THREE.Vector3(0, h * Math.sin(lat * D), 0));
    const base = O.clone().addScaledVector(dir, 11);
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(base.x, Y0 + .5, base.z), on(R + 4, 62), on(R + 2.2, 34), on(R + 1.6, 0), on(R + 1.2, -36)]);
    m.put('keel', tri(new THREE.TubeGeometry(curve, 36, 1, 6, false), 'keel'));
    m.put('keel', tri(new THREE.IcosahedronGeometry(1.5, 0).translate(...on(R + 1.2, -36).toArray()), 'keel'));
  }
  radial(m, BALL.a * D, 89, BALL.r - R + 5, BALL.y + 2, 7, 5, 'keel');
  radial(m, BALL.a * D, 92, BALL.r - R + 1, BALL.y + 2.4, 7.3, 1.2, 'warm');
  m.tips.push([O.x, O.y - R - 2.2, O.z, 1.2]);

  // The glass mesh, with its live units switching over the evening.

  const gg = new THREE.BufferGeometry();
  gg.setAttribute('position', new THREE.Float32BufferAttribute(GP, 3));
  gg.setAttribute('color', new THREE.Float32BufferAttribute(GC, 3));
  const gm = new THREE.MeshBasicMaterial({ vertexColors: true });
  m.group.add(new THREE.Mesh(gg, gm));
  m.own = [gm];
  const cols = gg.attributes.color, state = live.map(() => true), base = live.map(u => GC.slice(u.i * 3, (u.i + u.n) * 3));
  m.tick = t => {
    let dirty = false;
    live.forEach((u, j) => {
      const on = Math.sin(t * u.w + u.ph) > -.55;
      if (on === state[j]) return;
      state[j] = on;
      dirty = true;
      base[j].forEach((c, q) => { cols.array[u.i * 3 + q] = on ? c : c * .08; });
    });
    if (dirty) cols.needsUpdate = true;
  };

  // A collar round the whole trunk under the tower, slotted for the six lift shafts, with clamp shoes and an
  // amber strip. It belongs to the frame, so the condominiums open on their own.

  for (let s = 0; s < 6; s++) {
    const a0 = (s * 60 + 6) * D, a1 = (s * 60 + 54) * D;
    arc(frame, 88, 106, Y0 - 14, Y0 - 4, a0, a1, 'keel', 'keel');
    arc(frame, 105.2, 106.8, Y0 - 10, Y0 - 8.6, a0 + D, a1 - D, 'warm', 'warm');
    radial(frame, (s * 60 + 30) * D, 104, 111, Y0 - 9, 8, 14, 'keel');
  }

  P('Exosphere Luxury Condominiums', m, p3(150, B, -500), TEXT, 1, 'open', 'Underside');
}
