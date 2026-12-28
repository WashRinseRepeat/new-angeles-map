// Starport Kaguya, the gateway, on the floor of the crater Hypatia-C. The books give the place, the landing domes like
// flower buds, the hexagonal domes, the ring of hotels, StarScape, the Treaty's tomb and the names. All shapes and
// positions are INVENTED, after the art in Worlds of Android and Shadow of the Beanstalk.
//
// The plan is a flower. The terminal dome is its heart, the landing domes open round it, and strings of hexagonal domes
// run out to the hotels on the rim. G(b, r) is the point at bearing b (degrees clockwise from north), r meters out.
//
// Berth frame: u to the right, h up, v toward the arriving ferry. Heights in a berth count from the ground at its center.

import { PLAN, SITES } from '../layout.js';
import { CONCOURSE } from '../floor.js';
import { ridePaths } from '../ride-path.js';
import { ferryShip } from '../ferry.js';
import { ico, oct } from '../solid.js';

export const site = { ...SITES.kaguya, accent: 0xf26a1b };

// The ferry's berth, x and z, and the bearing it comes in from. The flight reads both.

const D = Math.PI / 180, OUT = 600;
export const approach = 214;
export const port = [site.x + Math.sin(approach * D) * OUT, site.z - Math.cos(approach * D) * OUT];

// The turn of the berths, the height of a cradle's deck when it is up and when it is down, the ferry's middle over the
// deck, and what each berth holds: u up, d down, m moving, s a ship.

// The landing berth stands over a shaft. DEEP is the deck's height down in the hangar, SHAFT the half width and half depth
// of the opening and of the two doors that shut it.

const YAW = (approach - 180) * D, HIGH = 52.4, LOW = 22.4, DEEP = -112, RIDE = 55.6, SHAFT = [41, 27];
const STATE = ['ms', 'ms', 'ds'], LANDING = 1, WORKING = 0, PITCH = 216;

export default async function build(K) {
  const { THREE, V, HUE, P, at, rnd, lerp, ring, TAU, face } = K, [X, Z] = K.center, ORANGE = K.accent;
  const CHALK = 0xaeaaa0, FOIL = 0x84847f, WARM = 0xffc27a, COOL = 0xcfe4ff, GLASS = 0x20262e, PINK = 0xff6fae, SHEET = 0xa8a59d, CRETE = 0x9a958b;
  const c = Math.cos(YAW), s = Math.sin(YAW), v3 = (x, y, z) => new V(x, y, z), UP = v3(0, 1, 0);
  const G = (b, r) => [X + Math.sin(b * D) * r, Z - Math.cos(b * D) * r];
  const near = K.near(2300), locals = [];

  // Shapes that show only within dist meters of a point of the port.

  function local([x, z], dist) {
    const S = K.near(6000), make = S.packed, item = { x, z, dist, ms: [] };
    S.packed = async () => (item.ms = await make());
    locals.push(item);
    return S;
  }
  const pipe = (pts, r, o = {}) => K.tube(pts, r, { color: CRETE, ...o });
  const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

  // ---------- helpers ----------

  // Floodlight baked into a shape's own glow. Each lamp is x, y, z, strength and reach. own is the glow that marks a
  // part as a lamp, where the look already holds other light.

  function flood(g, lamps, dy = 0, own = null) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, L = g.attributes.aLook.array, count = P.length / 3;
    for (let i = 0, j = 0, l = 0; i < count; i++, j += 3, l += 4) {
      const kind = L[l + 3];
      if (kind === 1 || kind === 6 || (own ? own[i] : L[l + 1]) > .3) continue;
      const px = P[j], py = P[j + 1], pz = P[j + 2], nx = N[j], ny = N[j + 1], nz = N[j + 2];
      let e = L[l + 1];
      for (let q = 0; q < lamps.length; q++) {
        const [x, y, z, k, r] = lamps[q], a = x - px, b = y - py - dy, c = z - pz, d = Math.sqrt(a * a + b * b + c * c) || 1, f = d / r;
        e += k * Math.max(0, .12 + .88 * (a * nx + b * ny + c * nz) / d) / (1 + f * f);
      }
      L[l + 1] = e * (kind === 4 || kind === 5 ? 2.6 : 1);
    }

    // The lamps count in earth light only, so sunlit walls keep their seams.

    if (!own && lamps.length) { const to = { 0: 6, 4: 8, 5: 9 }[L[3]]; if (to && L[1] <= 1.2) for (let i = 3; i < L.length; i += 4) L[i] = to; }
    return g;
  }

  // Runs fill on a shape set and lights what it added with lamps.

  const lighted = (S, lamps, fill) => { const n = S.parts.length; fill(S); for (let j = n; j < S.parts.length; j++) flood(S.parts[j], lamps); };

  // Runs fill in a frame of its own, at a point on the ground, turned so that +z faces yaw.

  const frame = (S, x, z, yaw, fill, y = at(x, z)) => {
    const m = new THREE.Matrix4().makeRotationY(-yaw).setPosition(x, y, z), n = S.parts.length;
    const done = fill(S), turn = () => { for (let j = n; j < S.parts.length; j++) S.parts[j].applyMatrix4(m); return p => p.clone().applyMatrix4(m); };
    return done?.then ? done.then(turn) : turn();
  };
  const lathe = (S, pts, seg, o) => S.add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg), o);
  const lamp = (S, x, y, z, r, color, glow) => S.add(oct(r, 0), { color, glow, at: [x, y, z] });

  // People who walk between a and b, or turn on the spot (spin). walks are dressed for indoors, hikes wear suits.

  const walks = [], hikes = [];

  // Lamps and window strips that fail, for the private docks: BADLAMPS [x, y, z, radius, number], BADSTRIPS [geometry, number].

  const BADLAMPS = [], BADSTRIPS = [];

  // A person 1.8 m tall. In the open they wear a suit with a lit visor, under glass plain clothes.

  function figure(S, x, y, z, hue = rnd() < .4 ? ORANGE : 0xc9c5bb, o = {}) {
    const { yaw = rnd() * TAU, k = 1, suit = true, stride = rnd() * .3, up = 0 } = o, n = S.parts.length, b = { color: hue, glow: suit ? .04 : .16 }, dark = suit ? b : { color: 0x2c2a30, glow: .1 }, w = suit ? 1.25 : 1;
    for (const e of [-1, 1]) {
      S.beam(v3(e * .13, 0, e * stride), v3(e * .1, .84, 0), .17 * w, .2 * w, dark);
      S.beam(v3(e * .27 * w, 1.36, 0), up ? v3(e * .5, 1.9, .1) : v3(e * .33 * w, .8, -e * stride * .8 + .06), .12 * w, .14 * w, b);
    }
    S.box(0, .8, 0, .42 * w, .62, .26 * w, b);
    if (suit) S.add(ico(.23, 0), { color: 0xd9d6cd, gloss: .5, at: [0, 1.62, 0] }).box(0, 1.52, .15, .27, .2, .12, { color: HUE.amber, glow: 1.3 }).box(0, .92, -.27, .42, .56, .24, { color: 0x8a8780 });
    else S.add(ico(.15, 0), { color: [0xc99a78, 0x8a5a3e, 0xe0b898][Math.floor(rnd() * 3)], glow: .2, at: [0, 1.6, 0] }).box(0, 1.62, -.04, .27, .16, .25, { color: 0x1c1614 });
    const m = new THREE.Matrix4().makeRotationY(-yaw).scale(v3(k, k, k)).setPosition(x, y, z);
    for (let j = n; j < S.parts.length; j++) S.parts[j].applyMatrix4(m);
  }

  // A turned shell whose panels differ a little in tone. per is a panel's width in segments.

  function shell(S, pts, seg, o, per = 2, amp = .13, from = 0, arc = TAU) {
    const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg, from, arc).toNonIndexed(), n = g.attributes.position.count, col = new Float32Array(n * 3), q = pts.length - 1, base = new THREE.Color(o.color), tone = new Map();
    for (let v = 0; v < n; v++) { const c6 = Math.floor(v / 6), id = Math.floor(Math.floor(c6 / q) / per) * 64 + c6 % q; if (!tone.has(id)) tone.set(id, 1 - amp + amp * 1.2 * rnd()); const t = tone.get(id); col.set([base.r * t, base.g * t, base.b * t], v * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return S.add(g, o);
  }

  // A solid slab bent round the frame's axis: radii r0 to r1, angles a0 to a1 clockwise from -z, heights y0 to y1.

  function bent(S, r0, r1, a0, a1, y0, y1, n, o = {}) {
    const pos = [], q = (r, a, y) => [Math.sin(a) * r, y, -Math.cos(a) * r], quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    const [cx, cz] = o.off ?? [0, 0];
    for (let i = 0; i < n; i++) {
      const a = lerp(a0, a1, i / n), b = lerp(a0, a1, (i + 1) / n);
      quad(q(r1, b, y0), q(r1, a, y0), q(r1, a, y1), q(r1, b, y1));
      quad(q(r0, a, y0), q(r0, b, y0), q(r0, b, y1), q(r0, a, y1));
      quad(q(r0, a, y1), q(r0, b, y1), q(r1, b, y1), q(r1, a, y1));
      quad(q(r0, b, y0), q(r0, a, y0), q(r1, a, y0), q(r1, b, y0));
    }
    if (a1 - a0 < TAU - .01) { quad(q(r0, a0, y0), q(r0, a0, y1), q(r1, a0, y1), q(r1, a0, y0)); quad(q(r1, a1, y0), q(r1, a1, y1), q(r0, a1, y1), q(r0, a1, y0)); }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return S.add(g, { ...o, at: [cx, 0, cz] });
  }

  // A graded road on the dust with edge lights, through [x, z] points.

  function road(pts, w, light = 0xffd9a0) {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 45), q = k => P(lerp(ax, bx, k), .08, lerp(az, bz, k)), sx = -(bz - az) / L, sz = (bx - ax) / L;
      for (let j = 0; j < n; j++) K.beam(q(j / n), q((j + 1) / n), w, .5, { color: 0x55534f, gloss: .15 });
      for (let j = 0; j <= n; j++) for (const e of [-1, 1]) { const p = q(j / n); p.x += sx * e * (w / 2 + 1); p.z += sz * e * (w / 2 + 1); K.beacon(p.setY(p.y + 1), light, { size: .5, mode: 'steady' }); if (j % 2 === 0 && e > 0) K.pool(p.x, p.z, 26, .3, [1, .78, .5]); }
    }
  }

  // Transparent panes and screens: aPane is what it is (0 clear glass, 1 lit glass, 2 screen, 3 light shaft, 4 a page of
  // the Treaty, 5 shop, 6 departures hall, 7 paper screen, 8 engraved names, 9 hologram), then two coordinates and a
  // number of its own. Shops, halls and paper screens count in meters and draw the room behind the glass.

  const panes = [];
  function pane(g, kind, id = 0, fn = null, m = null) {
    if (g.index) g = g.toNonIndexed();
    const n = g.attributes.position.count, uv = g.attributes.uv, p = g.attributes.position, a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) a.set([kind, ...(fn ? fn(p.getX(i), p.getY(i), p.getZ(i)) : [uv.getX(i), uv.getY(i)]), id], i * 4);
    g.setAttribute('aPane', new THREE.BufferAttribute(a, 4));
    if (m) g.applyMatrix4(m);
    panes.push(g);
  }
  const turned = (x, y, z, yaw) => new THREE.Matrix4().makeRotationY(-yaw).setPosition(x, y, z);

  // A video wall w by h on a dark frame, its middle at p.

  let screens = 0;
  function screen(p, w, h, yaw) {
    const f = v3(-Math.sin(yaw), 0, Math.cos(yaw)), b = p.clone().addScaledVector(f, -.9);
    K.box(b.x, b.y - h / 2 - .8, b.z, w + 1.6, h + 1.6, 1.2, { yaw, color: HUE.basalt, gloss: .4 });
    pane(new THREE.PlaneGeometry(w, h), 2, ++screens + Math.min(.9, h / w / 4), null, turned(p.x, p.y, p.z, yaw));
    pane(new THREE.PlaneGeometry(w, h), 2, screens + Math.min(.9, h / w / 4), null, turned(p.x - f.x * 1.8, p.y, p.z - f.z * 1.8, yaw + Math.PI));
  }

  // A window w by h with a room behind it, its foot's middle at x, y, z in world axes.

  const roomy = (kind, x, y, z, w, h, yaw, id = Math.floor(rnd() * 900)) => pane(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), kind, id + w / 100, (px, py) => [px + w / 2, py], turned(x, y, z, yaw));

  // ---------- shuttles ----------

  // A stubby lander 27 m long on four legs, nose toward +z, its feet at height 0. INVENTED.

  function shuttle(S, hue = ORANGE) {
    const g = new THREE.LatheGeometry([[0, 15], [1.6, 13.6], [3.4, 9], [4.2, 3], [4.3, -8], [3.6, -11.5], [0, -11.6]].map(p => new THREE.Vector2(...p)), 14).rotateX(Math.PI / 2).scale(1.15, .86, 1);
    S.add(g, { color: SHEET, kind: 2, gloss: .3, at: [0, 6, 0] });
    S.box(0, 7.3, 9.6, 4.4, 1.5, 3.2, { color: GLASS, glow: .1, gloss: .9 }).box(0, 7.7, 10.1, 3.6, .5, 2.9, { color: WARM, glow: 1.6 });
    for (const a of [-1, 1]) {
      S.beam(v3(a * 3, 6.2, 1), v3(a * 9.4, 5, -7), 6, .7, { color: SHEET, gloss: .3 }).beam(v3(a * 9.4, 3.6, -11.4), v3(a * 9.4, 3.8, -3), 2.2, 2.4, { color: hue, gloss: .3 });
      S.box(a * 4.86, 6.4, -1, .3, .8, 11, { color: WARM, glow: 1.3 }).beam(v3(a * 2.2, 9.4, -5), v3(a * 4.6, 14, -11), 3.6, .5, { color: hue });
      for (const b of [-1, 1]) S.bar(v3(a * 3, 3.4, b * 6 - 1), v3(a * 5, .2, b * 7 - 1), .3, { seg: 4 }).box(a * 5, 0, b * 7 - 1, 1.6, .3, 1.6, { color: HUE.iron });
      S.bar(v3(a * 9.4, 3.8, -11.2), v3(a * 9.4, 3.8, -12.8), 1, { r1: 1.5, seg: 8, open: true, color: HUE.iron });
      lamp(S, a * 9.6, 5.6, -3, .5, a > 0 ? HUE.emerald : HUE.ruby, 3);
    }
    S.box(0, 9.4, -7, .5, 1.6, 5, { color: hue });
  }
  const parked = [], stand = (x, y, z, yaw) => parked.push(turned(x, y, z, yaw));

  // ---------- the terminal ----------

  // The tube-lev rides that cross the terminal, as points of their tubes every 3 m.

  const tubes = ridePaths(PLAN, at).map(p => { const { s, dist } = p.near(X, Z), l = []; if (dist < 200) for (let q = s - 270; q <= s + 270; q += 3) { const o = p.sample(q); if (!o.under && Math.hypot(o.x - X, o.z - Z) < 250) l.push(o); } return l; }).filter(l => l.length);

  // Cuts a round way for each tube through the dome's wall, the galleries and what hangs in between: triangles near a tube
  // are split small, and those within WAY meters of its center go. A lined collar covers the cut in the wall.

  async function pierce() {
    const WAY = 8.3, line = tubes.flat(), hit = (x, y, z, far) => line.some(o => (o.x - x) ** 2 + (o.y - y) ** 2 + (o.z - z) ** 2 < far * far);
    if (!line.length) return;
    const lo = Math.min(...line.map(o => o.y)) - WAY, hi = Math.max(...line.map(o => o.y)) + WAY, names = g => Object.keys(g.attributes);
    const cut = g => {
      const P = g.attributes.position.array, all = names(g).map(k => ({ k, n: g.attributes[k].itemSize, a: g.attributes[k].array })), size = all.reduce((n, o) => n + o.n, 0), at0 = all.findIndex(o => o.k === 'position'), p0 = all.slice(0, at0).reduce((n, o) => n + o.n, 0), out = [];
      let changed = false;
      const read = i => { const v = new Float32Array(size); let o = 0; for (const { n, a } of all) for (let k = 0; k < n; k++) v[o++] = a[i * n + k]; return v; }, half = (a, b) => a.map((v, i) => (v + b[i]) / 2), gone = (a, b) => Math.hypot(a[p0] - b[p0], a[p0 + 1] - b[p0 + 1], a[p0 + 2] - b[p0 + 2]);
      const split = (a, b, c) => {
        const e = [gone(a, b), gone(b, c), gone(c, a)], m = Math.max(...e), x = (a[p0] + b[p0] + c[p0]) / 3, y = (a[p0 + 1] + b[p0 + 1] + c[p0 + 1]) / 3, z = (a[p0 + 2] + b[p0 + 2] + c[p0 + 2]) / 3;
        if (!hit(x, y, z, WAY + m * .6)) return void out.push(a, b, c);
        if (m < 1.6) { if (hit(x, y, z, WAY)) changed = true; else out.push(a, b, c); return; }
        if (e[0] === m) { const q = half(a, b); split(a, q, c); split(q, b, c); } else if (e[1] === m) { const q = half(b, c); split(a, b, q); split(a, q, c); } else { const q = half(c, a); split(a, b, q); split(q, b, c); }
      };
      for (let i = 0; i < P.length / 3; i += 3) {
        const y = [P[i * 3 + 1], P[i * 3 + 4], P[i * 3 + 7]], [a, b, c] = [0, 1, 2].map(k => read(i + k));
        if (Math.max(...y) < lo || Math.min(...y) > hi) out.push(a, b, c); else split(a, b, c);
      }
      if (!changed) return;
      let o = 0;
      for (const { k, n } of all) { const v = new Float32Array(out.length * n); out.forEach((p, i) => { for (let j = 0; j < n; j++) v[i * n + j] = p[o + j]; }); g.setAttribute(k, new THREE.BufferAttribute(v, n)); o += n; }
    };
    let k = 0;
    for (const [list, from] of [[K.parts, solid0], [near.parts, near0], [panes, panes0]]) for (const g of list.slice(from)) {
      g.computeBoundingBox();
      const b = g.boundingBox;
      if (!g.index && b.min.y < hi && b.max.y > lo && line.some(o => o.x > b.min.x - WAY && o.x < b.max.x + WAY && o.z > b.min.z - WAY && o.z < b.max.z + WAY)) { cut(g); if (++k % 8 === 0) await K.rest(); }
      g.boundingBox = null;
    }
    const m = new THREE.Matrix4();
    for (const list of tubes) for (const way of [-1, 1]) {
      const near = r => list.filter(o => way * ((o.x - X) * o.dir[0] + (o.z - Z) * o.dir[2]) > 0).reduce((a, b) => (Math.abs(Math.hypot(a.x - X, a.z - Z) - r) < Math.abs(Math.hypot(b.x - X, b.z - Z) - r) ? a : b)), a = near(172), b = near(214);
      const p = v3(a.x, a.y, a.z), q = v3(b.x, b.y, b.z), t = q.clone().sub(p), l = t.length(); t.normalize();
      const x = v3(0, 1, 0).cross(t).normalize(), put = (g, o, k) => K.add(g.applyMatrix4(m.makeBasis(x, t.clone().cross(x), t).setPosition(p.clone().addScaledVector(t, k))), o);
      for (const [r, look] of [[7.3, { color: 0x3a3532, glow: .12 }], [8.6, { color: CRETE, kind: 4 }]]) { const g = new THREE.CylinderGeometry(r, r, l, 40, 1, true).rotateX(Math.PI / 2); put(r < 8 ? g.toNonIndexed().scale(1, 1, 1) : g, look, l / 2); }
      for (const k of [0, l]) put(new THREE.RingGeometry(7.2, 9.6, 40), { color: 0x6b665e, kind: 2, gloss: .3 }, k).add(new THREE.TorusGeometry(9.6, .7, 6, 40).applyMatrix4(m), { color: 0x6b665e, kind: 2, gloss: .3 }), K.add(new THREE.TorusGeometry(8.4, .22, 5, 40).applyMatrix4(m), { color: ORANGE, glow: 1.5 });
      for (let k = 4; k < l; k += 6) put(new THREE.TorusGeometry(7.15, .14, 5, 40), { color: WARM, glow: 1.3 }, k);
    }
  }

  const Y0 = at(X, Z), DR = 206, DH = 128, DY = Y0 + 24, solid0 = K.parts.length, near0 = near.parts.length, panes0 = panes.length;
  {
    // The apron, the flared skirt with its lit gates, two terraces and the dome.

    K.drum(X, Y0 - 3, Z, 345, 340, 3.7, { seg: 72, color: 0x5d5b57, gloss: .15 });
    // Six tall windows of clear transplas, each 30 degrees wide, alternate with plascrete. GORES are the windows' bearings.

    const GORES = [20, 80, 140, 200, 260, 320], glazed = a => { const q = ((a / D - 5) % 60 + 60) % 60; return q < 30; };
    const skin = (i0, i1) => { const n = Math.max(1, Math.round(i1 - i0)); return Array.from({ length: n + 1 }, (_, i) => { const a = lerp(i0, i1, i / n) / 16 * Math.PI / 2; return [Math.max(DR * Math.cos(a) ** .96, .01), 38 + DH * Math.sin(a)]; }); };
    const ups = Array.from({ length: 24 }, (_, i) => [X + Math.sin(i / 24 * TAU) * 262, Y0 + 26, Z - Math.cos(i / 24 * TAU) * 262, .36, 64]), low = Array.from({ length: 24 }, (_, i) => [X + Math.sin((i + .5) / 24 * TAU) * 322, Y0 + 3, Z - Math.cos((i + .5) / 24 * TAU) * 322, .24, 44]);
    lighted(K, [...ups, ...low], () => {
      const look = { color: 0xa39e93, kind: 4, gloss: .15, at: [X, Y0, Z] };
      lathe(K, [[287, -2], [287, 5.2]], 72, look);
      shell(K, [[291, 12.4], [297, 13.6], [298, 15], [290, 17.4], [274, 19], [258, 20.6], [236, 21.4]], 96, look);
      shell(K, [[238, 21], [236, 29], [226, 31], [214, 31.4]], 96, look);
      shell(K, skin(0, 2), 96, look);
      shell(K, skin(13, 16), 96, look);
      for (const b of GORES) shell(K, skin(2, 13), 8, look, 2, .13, Math.PI - (b + 45) * D, 30 * D);
    });

    await K.rest();

    // Raised plates on the plascrete between the windows.

    lighted(K, ups, () => { for (const b of GORES) for (let j = 2; j < 12; j++) for (let i = 0; i < 4; i++) if (rnd() < .42) {
      const n = j < 10 && rnd() < .4 ? 2 : 1, k = 1.006 + rnd() * .006;
      shell(K, skin(j + .12, j + n - .12).map(([x, y]) => [x * k, 38 + (y - 38) * k]), 3, { color: rnd() < .3 ? 0x7b766d : 0xb4aea2, kind: 4, gloss: .15, at: [X, Y0, Z] }, 1, .1, Math.PI - (b + 44.2 - i * 7.2) * D, 6.4 * D);
    } });
    K.glass(X, Z, DR - 1.5, { y: Y0 + 38.2, h: (DH - 1) / DR, ribs: 24, rings: 3, collar: 0, tint: 0xffc890, glow: .5, ribGlow: .1, ribColor: 0x4a4540, win: 0, fade: [1.3, 2.2] });

    // The gallery behind the skirt's overhang, and the panorama ring at the dome's foot.

    K.add(new THREE.CylinderGeometry(287.3, 287.3, 7.4, 96, 1, true), { color: 0x2a2118, glow: .2, at: [X, Y0 + 8.8, Z] });
    pane(new THREE.CylinderGeometry(287.8, 287.8, 7.4, 144, 1, true), 6, 7, (() => { let i = 0; const uv = new THREE.CylinderGeometry(1, 1, 1, 144, 1, true).toNonIndexed().attributes.uv; return (x, y) => [uv.getX(i++) * 1800, y + 3.7]; })(), turned(X, Y0 + 8.8, Z, 0));
    K.add(new THREE.CylinderGeometry(209, 212, 7, 96, 1, true), { color: 0x2a2118, glow: .2, at: [X, Y0 + 34.8, Z] });
    pane(new THREE.CylinderGeometry(209.8, 212.8, 7, 144, 1, true), 6, 23, (() => { let i = 0; const uv = new THREE.CylinderGeometry(1, 1, 1, 144, 1, true).toNonIndexed().attributes.uv; return (x, y) => [uv.getX(i++) * 1320, y + 3.5]; })(), turned(X, Y0 + 34.8, Z, 0));
    ring(72, a => K.box(X + Math.sin(a) * 288, Y0 + 4.6, Z - Math.cos(a) * 288, 1.3, 9, 2.6, { yaw: a, color: CRETE, kind: 4 }));
    ring(48, a => K.box(X + Math.sin(a) * 211.4, Y0 + 31, Z - Math.cos(a) * 211.4, 1.4, 7.6, 2.4, { yaw: a, color: CRETE, kind: 4 }));

    // The ring of red lights.

    K.add(new THREE.CylinderGeometry(238.4, 238.4, 1.6, 96, 1, true), { color: HUE.red, glow: 2.2, at: [X, Y0 + 27.4, Z] });
    ring(24, (a, i) => { const p = v3(X + Math.sin(a) * 233, Y0 + 32, Z - Math.cos(a) * 233); lamp(K, p.x, p.y, p.z, 3, HUE.ruby, 4); K.beacon(p.setY(p.y + 3), HUE.ruby, { size: 5, mode: 'chase', phase: i / 24, rate: .16 }); });

    // Panel seams, a crown and the crews that wash the dust off.

    const on = (a, b, k = 1) => v3(X + Math.sin(a) * DR * Math.cos(b) ** .96 * k, Y0 + 38 + DH * Math.sin(b) * k, Z - Math.cos(a) * DR * Math.cos(b) ** .96 * k);
    ring(24, (a, i) => { for (let j = 0; j < (i % 2 ? 9 : 14); j++) K.beam(on(a, j / 16 * Math.PI / 2, 1.003), on(a, (j + 1) / 16 * Math.PI / 2, 1.003), 1.6, 1.2, { color: 0x9d9a92, gloss: .3, glow: .05 }); });
    for (const b of [.42, .88]) K.add(new THREE.TorusGeometry(DR * Math.cos(b) ** .96 + .5, .9, 4, 96).rotateX(Math.PI / 2), { color: 0x9d9a92, glow: .05, at: [X, Y0 + 38 + DH * Math.sin(b), Z] });
    K.drum(X, Y0 + 38 + DH - 4.5, Z, 32, 26, 7, { seg: 32, color: CRETE, kind: 4 }).drum(X, Y0 + 38 + DH + 2.3, Z, 24, 8, 4, { seg: 32, color: COOL, glow: .7, gloss: .6 });
    K.crew(X, Z, DR, { n: 14, H: DH, y: Y0 + 38, size: 1.1 });
    for (const b of [186, 20, 100, 280]) K.letters('KAGUYA', { at: v3(X + Math.sin(b * D) * 299, Y0 + 24.5, Z - Math.cos(b * D) * 299), yaw: face(Math.sin(b * D), -Math.cos(b * D)), size: 11, color: 0xffffff, mode: 'lit', glow: 1.7, around: 299, track: .24 });

    // Close up: mullions, a finer panel grid, hatches, a band of portholes and three gantries that crawl up the dome.

    ring(360, a => near.box(X + Math.sin(a) * 288.2, Y0 + 5, Z - Math.cos(a) * 288.2, .3, 7.8, .5, { yaw: a, color: 0x4a4844 }));
    ring(240, a => near.box(X + Math.sin(a) * 212.4, Y0 + 31.2, Z - Math.cos(a) * 212.4, .3, 7.2, .5, { yaw: a, color: 0x4a4844 }));
    for (const [r, h] of [[288.4, 8.2], [288.4, 5]]) near.add(new THREE.CylinderGeometry(r, r, .35, 96, 1, true), { color: 0x4a4844, at: [X, Y0 + h, Z] });
    ring(48, (a, i) => { if (i % 2) for (let j = 0; j < 10; j++) near.beam(on(a, j / 16 * Math.PI / 2, 1.002), on(a, (j + 1) / 16 * Math.PI / 2, 1.002), .6, .8, { color: 0x6d6a64, gloss: .3 }); });
    for (const b of [.1, .2, .3, .54, .66, .78]) near.add(new THREE.TorusGeometry(DR * Math.cos(b) ** .96 + .3, .45, 3, 96).rotateX(Math.PI / 2), { color: 0x6d6a64, at: [X, Y0 + 38 + DH * Math.sin(b), Z] });
    ring(144, (a, i) => { if (i % 6 && !glazed(a) && rnd() < .86) for (const b of [.245, .6]) if (b < .5 || i % 2) { const p = on(a, b, 1.004); near.box(p.x, p.y, p.z, 4, 1.5, 1.6, { yaw: a, color: rnd() < .85 ? WARM : COOL, glow: .8 + rnd() }); } });
    for (let i = 0; i < 44; i++) { const a = Math.floor(rnd() * 48) / 48 * TAU + .065, b = glazed(a) ? .15 : [.15, .37, .48, .72][i % 4], p = on(a, b, 1.004), n = v3(p.x - X, (p.y - Y0 - 38) * 1.6, p.z - Z).normalize(), q = p.clone().addScaledVector(n, 1.2); near.beam(p, q, 5, 4, { color: i % 3 ? 0x7c7971 : 0x5d5a55, kind: 2 }); if (i % 4 === 0) near.beam(q, q.clone().addScaledVector(n, .3), 1, 1, { color: HUE.ruby, glow: 2 }); }
    for (const deg of [8, 171, 262]) {
      const a = deg * D, w = .016;
      for (let j = 0; j < 13; j++) { const p = j / 16 * Math.PI / 2, q = (j + 1) / 16 * Math.PI / 2; for (const e of [-1, 1]) near.beam(on(a + e * w / Math.cos(p), p, 1.012), on(a + e * w / Math.cos(q), q, 1.012), .5, .7, { color: ORANGE }); near.beam(on(a - w / Math.cos(p), p, 1.01), on(a + w / Math.cos(p), p, 1.01), .4, .4, { color: HUE.iron }); }
      const p = on(a, .33 + deg * .001, 1.02); near.box(p.x, p.y, p.z, 11, 3.4, 5, { yaw: a, color: SHEET, kind: 2 }).box(p.x, p.y + 3.4, p.z, 11.4, .4, 5.4, { yaw: a, color: 0xfff0d2, glow: 1.6 });
      for (const e of [-1, 1]) { const f = v3(p.x + Math.cos(a) * e * 3 + Math.sin(a) * 3.4, p.y, p.z + Math.sin(a) * e * 3 - Math.cos(a) * 3.4); near.box(f.x, f.y - .3, f.z, 3, .3, 2, { yaw: a, color: HUE.iron }); figure(near, f.x, f.y, f.z, ORANGE, { yaw: a, k: 1.3 }); }
    }

    // The skirt's roof: skylights, vents, a catwalk with rails and lamp posts.

    const roof = r => Y0 + (r > 290 ? 15 : r > 274 ? lerp(19, 17.4, (r - 274) / 16) : r > 258 ? lerp(20.6, 19, (r - 258) / 16) : lerp(21.4, 20.6, (r - 236) / 22));
    ring(36, (a, i) => {
      const at_ = (r, da = 0) => [X + Math.sin(a + da) * r, roof(r), Z - Math.cos(a + da) * r], [lx, ly, lz] = at_(274), [vx, vy, vz] = at_(252, .05), [px, py, pz] = at_(264, .087);
      near.box(lx, ly - .6, lz, 17, 1.7, 9, { yaw: a, color: 0x55524d }).box(lx, ly + 1, lz, 15.4, .4, 7.4, { yaw: a, color: i % 5 ? 0xffd9a0 : COOL, glow: .75 });
      for (const e of [-5, 0, 5]) near.box(lx + Math.cos(a) * e, ly + 1.2, lz + Math.sin(a) * e, .4, .5, 7.8, { yaw: a, color: 0x55524d });
      if (i % 3) near.box(vx, vy - .4, vz, 8, 3.2, 5.6, { yaw: a, color: 0x7c7971, kind: 2 }).drum(vx, vy + 2.7, vz, 2, 1.8, .8, { seg: 10, color: HUE.iron }); else near.drum(vx, vy - .4, vz, 3.2, 3.2, 5, { seg: 12, color: 0x8a8780, kind: 2 }).drum(vx, vy + 4.6, vz, 3.2, 1, 1.4, { seg: 12, color: ORANGE });
      near.box(px, py, pz, .25, 4.4, .25, { color: HUE.iron }); lamp(near, px, py + 4.8, pz, .5, 0xfff0d2, 3);
    });
    ring(144, (a, i) => { const b = a + TAU / 144; for (const r of [292.5, 242]) { const p = (t, h) => v3(X + Math.sin(t) * r, roof(r > 290 ? 289 : r) + h - (r > 290 ? .8 : 0), Z - Math.cos(t) * r); near.beam(p(a, 1.3), p(b, 1.3), .12, .12, { color: ORANGE }); if (i % 2) near.beam(p(a, 0), p(a, 1.3), .12, .12, { color: ORANGE }); } });
    await K.rest();
    for (let i = 0; i < 22; i++) { const a = rnd() * TAU, r = 244 + rnd() * 3; figure(near, X + Math.sin(a) * r, roof(r), Z - Math.cos(a) * r); }

    // Twelve numbered gates: a canopy with a lit ceiling, a bright doorway, a queue with its bags and a waiting bus.

    [14, 41, 66, 77, 98, 136, 164, 202, 226, 246, 317, 341].forEach((b, i) => {
      const [x, z] = G(b, 288), yaw = face(Math.sin(b * D), -Math.cos(b * D)), n = frame(near, x, z, yaw, S => {
        S.box(0, 0, 2.4, 13, 7.4, 4.6, { color: 0x3a3733 }).box(0, .7, 4.8, 9, 4.6, .3, { color: 0xffe2b4, glow: 1 });
        for (const e of [-3, 0, 3]) S.box(e, .7, 5, .3, 4.6, .3, { color: 0x3a3733 });
        S.box(0, 8, 11, 21, 1, 19, { color: CRETE, kind: 4 }).box(0, 7.7, 11, 17, .3, 15, { color: 0xfff0d2, glow: .9 }).box(0, 9, 20.4, 21.4, 1, .5, { color: ORANGE, glow: 1.1 });
        for (const e of [-1, 1]) { S.beam(v3(e * 9, .6, 18), v3(e * 9, 8.2, 18), .9, .9, { color: ORANGE }).beam(v3(e * 5.4, .85, 5), v3(e * 5.4, .85, 26), .4, .2, { color: HUE.amber, glow: 1.8 }); }
        for (let j = 0; j < 7; j++) { const q = 7 + j * 2.1, u = (j % 2 ? 1 : -1) * (.6 + rnd()); figure(S, u, .75, q, undefined, { yaw: Math.PI + (rnd() - .5) }); if (j % 2) S.box(u + 1, .75, q, .5, .8, .8, { color: [0x8a3a2c, 0x35506e, 0xb08a3a][j % 3] }); }
        S.box(14.6, 1.5, 20, 4, 3.4, 11, { color: i % 2 ? SHEET : ORANGE, kind: 2 }).box(14.6, 3, 20, 4.2, 1.2, 9.6, { color: WARM, glow: 1.2 }).box(14.6, 4.9, 20, 3.4, .5, 8, { color: 0x8a8780 });
        for (const e of [-1, 1]) for (const f of [16.4, 23.6]) S.bar(v3(14.6 + e * 1.8, 1.5, f), v3(14.6 + e * 2.4, 1.5, f), 1, { seg: 10, color: 0x1c1c1e });
      }, Y0);
      K.letters(`GATE ${i + 1}`, { at: n(v3(0, 11.6, 20.6)), yaw, size: 3, color: 0xffffff, mode: 'lit', glow: 2.2, back: 0x1d1e21 });
      K.pool(...G(b, 306), 26, .8, [1, .86, .62]);
    });

    // The two masts of the art, red lamps all the way up.

    for (const b of [322, 38]) {
      const [x, z] = G(b, 268), y = Y0 + 20;
      K.drum(x, y, z, 11, 7, 26, { seg: 12, color: CRETE, kind: 4, win: .5 }).drum(x, y + 26, z, 3.4, 2.4, 60, { seg: 10, color: SHEET, kind: 2 });
      K.lattice(v3(x, y + 84, z), v3(x, y + 236, z), { w: 5, r: .4, color: 0xb7483c, px: 1.3 });
      for (let j = 0; j < 9; j++) K.beacon(v3(x, y + 60 + j * 22.4, z), HUE.ruby, { size: 1.7, mode: j === 8 ? 'pulse' : 'steady', phase: b / 360 });
      for (const h of [100, 150]) K.drum(x, y + h, z, 4.6, 4.6, 1.4, { seg: 12, color: SHEET });
    }

    for (let i = 0; i < 34; i++) { const a = rnd() * TAU, b = a + (rnd() - .5) * .3, r = 302 + rnd() * 30; hikes.push({ a: v3(X + Math.sin(a) * r, Y0 + .7, Z - Math.cos(a) * r), b: v3(X + Math.sin(b) * r, Y0 + .7, Z - Math.cos(b) * r), sp: 1.2, ph: rnd() * 2 }); }

    // Each window has a deep frame with a line of light, and lamps run up the plascrete beside it.

    for (const b of GORES) for (const e of [-15, 15]) for (let j = 2; j < 13; j++) {
      const a = (b + e) * D, p = j / 16 * Math.PI / 2, q = (j + 1) / 16 * Math.PI / 2;
      await K.rest();
      K.beam(on(a, p, 1.008), on(a, q, 1.008), 5, 4.4, { color: 0x6b665e, kind: 2, gloss: .3 }).beam(on(a, p, 1.021), on(a, q, 1.021), 1.1, .7, { color: ORANGE, glow: 1.5 });
    }
    for (const b of GORES) for (let j = 0; j < 9; j++) K.beacon(on((b + 30) * D, .24 + j * .12, 1.014), 0xfff0dc, { size: 2.2, mode: 'chase', phase: -j / 9, rate: .5 });

    // The name runs round the dome's foot on a dark band.

    K.add(new THREE.CylinderGeometry(DR + 1.6, DR + 3.4, 17, 96, 1, true), { color: 0x24221f, gloss: .4, at: [X, Y0 + 47.5, Z] });
    for (const [y, r] of [[38.6, 4], [56.2, 2.2]]) K.add(new THREE.CylinderGeometry(DR + r, DR + r, 1.1, 96, 1, true), { color: ORANGE, glow: 2, at: [X, Y0 + y, Z] });
    for (const b of [80, 200, 320]) K.letters('STARPORT KAGUYA', { at: v3(X + Math.sin(b * D) * (DR + 4), Y0 + 47.4, Z - Math.cos(b * D) * (DR + 4)), yaw: face(Math.sin(b * D), -Math.cos(b * D)), size: 11, color: 0xffe9c8, mode: 'lit', glow: 2, around: DR + 4, track: .3 });

    // ---------- the concourse under the dome ----------

    // A round floor with a garden in the middle, three galleries of shops, moving walkways and the first ferry that
    // flew the route, hung from the crown. INVENTED.

    const F = Y0 + CONCOURSE.up, warm = g => ({ color: WARM, glow: g }), spoke = (b, r, h = 0) => v3(X + Math.sin(b * D) * r, F + h, Z - Math.cos(b * D) * r);
    [[0, 0x5a4a34, .1], [46, 0x8d8170, .13], [92, 0x3a3532, .12], [104, 0x9a8d7a, .13], [156, 0x3a3532, .12], [166, 0x6f6455, .12], [208, 0, 0]].forEach(([r0, color, glow], i, all) => { if (i < 6) K.add(new THREE.RingGeometry(Math.max(r0, .1), all[i + 1][0], 72).rotateX(-Math.PI / 2), { color, glow, gloss: .5, at: [X, F, Z] }); });
    for (const r of [46, 92, 104, 156]) K.add(new THREE.RingGeometry(r - .7, r + .7, 72).rotateX(-Math.PI / 2), { ...warm(.7), at: [X, F + .15, Z] });
    for (const [h, r0, r1] of [[13, 164, 204], [26, 174, 199], [39, 182, 194]]) {
      bent(K, r0, r1, 0, TAU, F + h - 1.4, F + h, 72, { color: 0x8d8170, glow: .1, off: [X, Z] });
      K.add(new THREE.CylinderGeometry(r0 - .2, r0 - .2, 1.1, 72, 1, true), { color: h === 26 ? ORANGE : WARM, glow: 1.7, at: [X, F + h - .6, Z] });
      K.add(new THREE.CylinderGeometry(r0 + 1, r0 + 1, 1.1, 72, 1, true), { color: COOL, glow: .25, at: [X, F + h + .6, Z] });
    }
    for (const [h, r] of [[0, 196], [13, 192], [26, 190]]) for (let i = 0; i < 90; i++) {
      const a = (i + .5) / 90 * TAU, x = X + Math.sin(a) * r, z = Z - Math.cos(a) * r, hue = [WARM, WARM, 0xffe2b4, COOL, PINK, ORANGE, 0x7fe0c8][Math.floor(rnd() * 7)];
      K.box(x, F + h, z, 11.6, 8.6, 1, { yaw: a, color: hue, glow: .14 + rnd() * .3 });
      roomy(5, x - Math.sin(a) * .7, F + h + .3, z + Math.cos(a) * .7, 10.4, 7.6, a);
      if (i % 3 === h / 13) K.box(x - Math.sin(a) * 1.8, F + h + 8.8, z + Math.cos(a) * 1.8, 7, 1.3, .6, { yaw: a, color: hue, glow: 1.6 });
      near.box(x - Math.sin(a) * .9, F + h + 8.4, z + Math.cos(a) * .9, 12, 2, 2, { yaw: a, color: 0x2c2926 }).box(x - Math.sin(a) * .7 + Math.cos(a) * 6, F + h, z + Math.cos(a) * .7 + Math.sin(a) * 6, 1.4, 10, 2, { yaw: a, color: 0x4a443c });
    }
    for (let i = 0; i < 24; i++) { const p = spoke(i * 15, 168); K.beam(p, p.clone().setY(F + 39), 2, 2, { color: 0xb8ad9c, glow: .15 }); }

    // Eight walkways run out from the garden. Each ends at a departure board over its gate.

    for (let i = 0; i < 8; i++) {
      const b = i * 45 + 20, yaw = face(-Math.sin(b * D), Math.cos(b * D)), side = [Math.cos(b * D), Math.sin(b * D)], q = (r, e, h) => spoke(b, r, h).add(v3(side[0] * e, 0, side[1] * e));
      for (const e of [-5, 5]) K.beam(q(50, e, .5), q(150, e, .5), 4, .5, { color: 0x2f2d2c, gloss: .5 }).beam(q(50, e - 2.4, 1.3), q(150, e - 2.4, 1.3), .5, 1.2, { color: ORANGE, glow: .8 }).beam(q(50, e + 2.4, 1.3), q(150, e + 2.4, 1.3), .5, 1.2, warm(.7));
      for (const e of [-13, 13]) K.beam(q(152, e, 0), q(152, e, 17), 1.8, 1.8, { color: ORANGE, glow: .5 });
      screen(q(152, 0, 14).setY(F + 14), 25, 7.5, yaw);
      K.letters(`GATES ${i * 3 + 1}-${i * 3 + 3}`, { at: q(150.6, 0, 20.5), yaw, size: 3.4, color: 0xffffff, mode: 'lit', glow: 1.3 });
      for (let j = 0; j < 9; j++) { const e = (j % 2 ? 1 : -1) * 5; walks.push({ a: q(52, e, .8), b: q(148, e, .8), sp: 2.4 + rnd(), ph: rnd() * 2, k: 1.3 }); }
      for (let j = 0; j < 7; j++) { const w = 72 + j * 13, e = 17 + (j % 3) * 7, k = q(w, e, 0); K.box(k.x, F, k.z, 5, 3.4, 4, { yaw: b * D, color: [0x4a3a30, 0x35506e, 0x6e3a30][j % 3], glow: .1 }).box(k.x, F + 3.4, k.z, 6, .6, 5, { yaw: b * D, color: [0x8a3a5a, 0x9a6a2c, 0x2f7a70, 0x5a6a8a][(i + j) % 4], glow: .35 }).box(k.x, F + 2.4, k.z, 5.3, .7, 4.3, { yaw: b * D, ...warm(1.3) }); }
    }
    for (let i = 0; i < 120; i++) {
      const tier = i % 4, a = rnd() * 360, r = tier ? [0, 172, 180, 186][tier] : 56 + rnd() * 100, d = 12 + rnd() * 20;
      walks.push({ a: spoke(a, r, tier * 13), b: spoke(a + d * (tier ? .5 : 1), r, tier * 13), sp: .9 + rnd() * .8, ph: rnd() * 2, k: 1.3 });
    }

    // The garden under the ship, and the ring of holo letters that turns nobody away.

    K.add(new THREE.CylinderGeometry(44, 46, 2.4, 48, 1, true), { color: 0xb8ad9c, glow: .2, at: [X, F + 1.2, Z] });
    K.add(new THREE.CircleGeometry(44, 48).rotateX(-Math.PI / 2), { color: 0x2f4a2a, glow: .16, at: [X, F + 2.3, Z] });
    for (let i = 0; i < 26; i++) {
      await K.rest();
      const a = i * 2.4, r = 9 + Math.sqrt(i / 26) * 31, h = 9 + rnd() * 9, x = X + Math.sin(a) * r, z = Z + Math.cos(a) * r;
      K.beam(v3(x, F + 2, z), v3(x, F + 2 + h, z), .7, .7, { color: 0x5a4030 });
      for (let j = 0; j < 6; j++) K.add(ico(1.8 + rnd() * 1.5, 0), { color: i % 3 ? 0xf0a0b8 : 0x5f9a4a, glow: .32, at: [x + (rnd() - .5) * 6, F + 1 + h + j * .9, z + (rnd() - .5) * 6] });
    }
    for (const b of [88, 268]) K.letters('DEPARTURES', { at: spoke(b, 58, 28), yaw: face(Math.sin(b * D), -Math.cos(b * D)), size: 7, color: 0xffc27a, mode: 'holo', glow: .8, around: 58, track: .16 });
    for (const h of [22.6, 33.4]) K.add(new THREE.TorusGeometry(57.4, .4, 4, 72).rotateX(Math.PI / 2), { color: ORANGE, glow: 1.8, at: [X, F + h, Z] });
    const ship = new THREE.Matrix4().makeRotationY(-.6).multiply(new THREE.Matrix4().makeRotationX(-.22)).scale(v3(3, 3, 3)).setPosition(X, F + 52, Z), from = K.parts.length;
    shuttle(K);
    for (const e of [-1, 1]) K.box(e * 5.4, 7.6, 1.5, .5, .5, 16, { color: ORANGE, glow: 1.8 });
    for (const g of K.parts.slice(from)) { flood(g, [[0, 30, 14, .5, 30], [18, -14, 0, .5, 24], [-18, -14, 0, .5, 24]]); g.applyMatrix4(ship); }
    for (const [x, z] of [[-6, 9], [6, 9], [-6, -8], [6, -8]]) { const p = v3(x, 8, z).applyMatrix4(ship); K.beam(p, v3(lerp(X, p.x, .5), Y0 + 38 + DH - 5, lerp(Z, p.z, .5)), .5, .5, { color: 0xb8ad9c, glow: .5 }); }

    await pierce();

    // Lamp light on the apron and the dust round it.

    ring(18, a => K.pool(X + Math.sin(a) * 316, Z - Math.cos(a) * 316, 74, .5, [1, .84, .62]));
    ring(12, a => K.pool(X + Math.sin(a) * 420, Z - Math.cos(a) * 420, 150, .16, [1, .82, .62]));

    // Carts and people on the apron.

    for (let i = 0; i < 46; i++) { const a = rnd() * TAU, r = 300 + rnd() * 34, x = X + Math.sin(a) * r, z = Z - Math.cos(a) * r; if (i % 3) figure(near, x, Y0 + .7, z); else near.box(x, Y0 + 1.2, z, 2.4, 1.7, 5, { yaw: a + 1.5, color: i % 2 ? ORANGE : SHEET }).box(x, Y0 + 2.9, z, 2, .5, 2, { yaw: a + 1.5, color: WARM, glow: 1.4 }); }
  }

  // ---------- the landing domes ----------

  // A bud: seven petals on a collar round a pad. open 0 is shut, 1 wide open. Petals hinge at the collar.

  const PETALS = 7, BR = 62, hinge = new THREE.Matrix4(), _t = new THREE.Matrix4();
  function petal(S) {
    const nu = 9, nv = 13, half = Math.PI / PETALS * 1.03, bow = b => b * .55 + .45 * Math.sin(b * Math.PI / 2), wide = b => Math.cos(b * Math.PI / 2) ** .72;
    const on = (e, b, k) => { const r = BR * k * wide(b); return v3(Math.sin(e * half) * r, BR * 1.12 * k * bow(b), Math.cos(e * half) * r - BR); };
    const face = (k, flip, look) => {
      const pos = [], q = (i, j) => on(i / nu * 2 - 1, j / nv, k).toArray();
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = q(i, j), b = q(i + 1, j), c = q(i + 1, j + 1), d = q(i, j + 1); pos.push(...(flip ? [...a, ...c, ...b, ...a, ...d, ...c] : [...a, ...b, ...c, ...a, ...c, ...d])); }
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      S.add(g, look);

      // Each plate keeps its own tone, so the shell reads as panels.

      const p = g.attributes.position, l = g.attributes.aLook, n = g.attributes.color;
      for (let v = 0; v < p.count; v++) { const c6 = Math.floor(v / 6), t = .84 + .22 * Math.abs(Math.sin(c6 * 12.9898 + (flip ? 4 : 0)) * 43758.5453 % 1); n.setXYZ(v, n.getX(v) * t, n.getY(v) * t, n.getZ(v) * t); if (flip) l.setY(v, .12 + .8 * Math.exp(-p.getY(v) / 15)); }
    };
    face(1, false, { color: 0x8f8b82, kind: 8, gloss: .25, glow: .2 });
    face(.945, true, { color: 0xc99a68, kind: 6, glow: .3 });

    // Inside: ribs and hoops. Outside: a dark seal down each edge, hinge pistons, a hazard band and a hatch near the tip.

    for (const e of [-.62, 0, .62]) for (let j = 0; j < nv - 1; j += 2) S.beam(on(e, j / nv, .925), on(e, (j + 2) / nv, .925), e ? .9 : 1.5, 1.8, { color: 0x8a7a66, gloss: .4, glow: .05 });
    for (const b of [.16, .34, .54, .74]) for (let i = 0; i < 4; i++) S.beam(on(-.94 + i * .47, b, .93), on(-.47 + i * .47, b, .93), .7, 1.2, { color: 0x8a7a66, gloss: .4, glow: .05 });
    for (const b of [.16, .54]) for (const e of [-.31, .31]) { const p = on(e, b + .08, .925); S.box(p.x, p.y, p.z, 3.2, .7, .5, { color: 0xfff0d2, glow: 1.7 }); }
    for (const e of [-1, 1]) {
      for (let j = 0; j < nv - 1; j += 2) S.beam(on(e * .995, j / nv, .972), on(e * .995, (j + 2) / nv, .972), 1, 1.7, { color: 0x24221f, gloss: .5 });
      const a = on(e * .5, 0, 1.06), b = on(e * .5, .3, 1.03);
      S.bar(a, a.clone().lerp(b, .55), 1.3, { seg: 8, color: ORANGE, gloss: .4 }).bar(a.clone().lerp(b, .5), b, .7, { seg: 8, color: 0xc8c6c0, gloss: 1 }).add(ico(1.7, 0), { color: HUE.iron, gloss: .6, at: a.toArray() }).add(ico(1.3, 0), { color: HUE.iron, gloss: .6, at: b.toArray() });
    }
    for (let i = 0; i < 6; i++) S.beam(on(-.84 + i * .28, .42, 1.006), on(-.56 + i * .28, .42, 1.006), .5, 3, { color: HUE.hazard, kind: 7 });

    // The lit edge that draws the petal at night, and the spine.

    for (const e of [-1, 1]) for (let j = 0; j < nv; j++) {
      const q = b => { const r = BR * .98 * Math.cos(b * Math.PI / 2) ** .72; return v3(Math.sin(e * half * .97) * r, BR * 1.1 * (b * .55 + .45 * Math.sin(b * Math.PI / 2)), Math.cos(half) * r - BR); };
      S.beam(q(j / nv), q((j + 1) / nv), .8, .8, { color: 0xffe2b8, glow: .9 });
    }
    for (let j = 0; j < nv - 1; j++) { const q = b => v3(0, BR * 1.12 * (b * .55 + .45 * Math.sin(b * Math.PI / 2)), BR * 1.01 * Math.cos(b * Math.PI / 2) ** .72 - BR); S.beam(q(j / nv), q((j + 1) / nv), 2.2, 1.4, { color: 0xa9a69e, kind: 2 }); }
  }
  const petalAt = (b, k, open) => hinge.makeRotationY(k / PETALS * TAU + b.turn).setPosition(b.x, b.y + 9.4, b.z).multiply(_t.makeTranslation(0, 0, BR)).multiply(_t.makeRotationX(open * 1.12));

  // Each bud: bearing, distance, how far open, whether it moves.

  const BUDS = [[254, 470, .85], [283, 480, 0, 1], [328, 478, .42, 4], [27, 478, .7, 2], [54, 486, .12, 5], [121, 482, 1]].map(([b, r, open, move], i) => { const [x, z] = G(b, r); return { b, r, x, z, y: at(x, z), open, move, turn: i * .5 }; });
  const fixed = [], moving = BUDS.filter(b => b.move);
  for (const b of BUDS) {
    const { x, y, z } = b;
    K.drum(x, y - 1, z, 76, 70, 4, { seg: 42, color: CRETE, kind: 4 }).drum(x, y + 2.6, z, 66, 64, 7, { seg: 42, open: true, color: CRETE, kind: 4, win: .9 });
    K.add(new THREE.CylinderGeometry(66.6, 66.6, .8, 42, 1, true), { color: WARM, glow: 1.3, at: [x, y + 4, z] });
    K.drum(x, y + 5.4, z, 61, 61, 1, { seg: 42, color: HUE.iron, gloss: .3 });
    K.pad(x, z, 44, { y: y + 6.2, light: b.move ? 'ruby' : 'emerald', color: 0x63605b, paint: 0xf0b92a, mark: 'ring' });
    ring(PETALS, a => { K.box(x + Math.sin(a + b.turn) * 63, y + 6, z + Math.cos(a + b.turn) * 63, 5, 5, 5, { yaw: -a - b.turn, color: HUE.iron, gloss: .5 }); lamp(K, x + Math.sin(a + b.turn + .45) * 54, y + 8.6, z + Math.cos(a + b.turn + .45) * 54, 1.2, 0xfff0d2, 3); });
    if (!b.move) { for (let k = 0; k < PETALS; k++) fixed.push(petalAt(b, k, b.open).clone()); if (b.open > .3) stand(x, y + 7, z, b.turn * 3); }
    K.pool(x, z, 130, .42, [1, .8, .55]);
    K.letters(`L${BUDS.indexOf(b) + 1}`, { at: v3(x, y + 6, z + 71.5), yaw: 0, size: 6, color: 0xffffff, mode: 'lit', glow: 2, back: 0x1d1e21 });

    // On the pad: two gantries with fuel arms, tanks, hoses, carts and the ground crew.

    for (const e of [0, 1]) {
      const a = b.turn + 1.2 + e * 2.6, p = (r, da, h) => v3(x + Math.sin(a + da) * r, y + 6.4 + h, z + Math.cos(a + da) * r), top = p(43, 0, 19);
      near.lattice(p(43, 0, 0), top, { w: 3, r: .24, color: ORANGE, px: 0, sides: 4 }); near.beam(p(44, 0, 18), p(20, .1, 15), 1.6, 1.1, { color: SHEET, kind: 2 }).bar(p(41, .05, 14), p(17, .16, 8), .4, { seg: 5, color: 0x1c1c1e });
      lamp(near, top.x, top.y + 1, top.z, .7, 0xfff0d2, 3.4);
      for (const da of [.16, .27]) near.drum(...p(47, da, 0).toArray(), 2.2, 2.2, 7, { seg: 10, color: da > .2 ? 0xc9c4b8 : 0x3f7fc4, kind: 2 }).add(new THREE.SphereGeometry(2.2, 10, 4, 0, TAU, 0, Math.PI / 2), { color: 0xc9c4b8, at: p(47, da, 7) });
      const q = p(33, -.35, 0); near.box(q.x, q.y + .5, q.z, 2.6, 1.8, 5.2, { yaw: -a, color: HUE.hazard, kind: 7 }).box(q.x, q.y + 2.3, q.z, 2, .9, 1.6, { yaw: -a, color: WARM, glow: 1.2 });
      for (let i = 0; i < 5; i++) { const w = p(24 + rnd() * 16, -.8 + rnd() * 1.1, 0); figure(near, w.x, w.y, w.z, i % 2 ? HUE.hazard : ORANGE); }
    }
    const near_ = G(b.b, 286), far_ = G(b.b, b.r - 64);
    pipe([near_, far_], 7, { rib: 24, band: 1, windows: 1.4, nodes: false });
  }
  K.copies(petal, fixed);
  const swing = K.copies(petal, moving.flatMap(b => Array.from({ length: PETALS }, (_, k) => petalAt(b, k, b.open).clone())), { moving: true });

  await K.rest();

  // The ribbed glass dome beside the terminal, with its red crown.

  {
    const [x, z] = G(300, 700), g = K.glass(x, z, 92, { h: .46, ribs: 14, rings: 1, tint: 0xff9a70, glow: .9, ribColor: 0x3a3032, ribGlow: .1, win: .8 });
    K.drum(x, g.apex - 5, z, 20, 12, 8, { seg: 14, color: 0x8e2f28, gloss: .4 });
    ring(14, a => { for (const b of [.55, .8, 1.02]) K.beacon(v3(x + Math.sin(a) * 93 * Math.cos(b), g.top + g.H * Math.sin(b) + 1.6, z + Math.cos(a) * 93 * Math.cos(b)), HUE.ruby, { size: 1, mode: 'steady' }); });
    garden(x, z, 78, g.y);
    K.pool(x, z, 160, .4, [1, .7, .5]);
    pipe([G(300, 288), G(300, 612)], 6, { rib: 24, windows: 1.2, nodes: false });
  }

  // A park under glass: a lawn, a pond, a path and tall low-gravity trees.

  function garden(x, z, r, y, n = 26) {
    K.drum(x, y, z, r, r, 1.4, { seg: 30, color: 0x46602f, gloss: 0, glow: .06 });
    K.add(new THREE.CircleGeometry(r * .3, 20).rotateX(-Math.PI / 2), { color: 0x2b5a66, gloss: 1, glow: .1, at: [x + r * .3, y + 1.6, z + r * .1] });
    K.add(new THREE.RingGeometry(r * .62, r * .7, 30).rotateX(-Math.PI / 2), { color: 0xc9b48c, glow: .12, at: [x, y + 1.7, z] });
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU, q = r * (.72 + rnd() * .2) * (i % 4 ? 1 : .4), h = 9 + rnd() * 14, px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q;
      K.bar(v3(px, y + 1, pz), v3(px, y + h, pz), .4, { seg: 4, color: 0x5a4634 });
      K.add(ico(1, 0).scale(3.6, 5.4, 3.6), { color: [0x5d8a3c, 0x46742f, 0x7a9c48][i % 3], glow: .16, gloss: 0, at: [px, y + h, pz] });
      if (i % 3 === 0) lamp(K, px + 2, y + 4, pz, .7, WARM, 3);
    }
  }

  // ---------- the ferry's cradles ----------

  // Winch-down cradles from Stillwater. INVENTED.

  const dock = local(port, 480), berths = STATE.map((state, i) => { const u = (i - LANDING) * PITCH, x = port[0] + c * u, z = port[1] + s * u, y = at(x, z); return { i, x, y, z, state, m: new THREE.Matrix4().makeRotationY(-YAW).setPosition(x, y, z) }; });
  const FLOODS = [[-34, 4, 40, .8, 62], [34, 4, 40, .8, 62], [-46, 6, -30, .6, 55], [46, 6, -30, .6, 55], [0, -2, 0, .35, 30]];
  const inBerth = (S, b, fill, lamps = FLOODS) => { const n = S.parts.length; fill(S); for (let j = n; j < S.parts.length; j++) flood(S.parts[j], lamps).applyMatrix4(b.m); };
  const world = (b, u, h, v) => v3(u, h, v).applyMatrix4(b.m);

  // The cradle's deck is at height 0, where the ferry's tail rests. Eight sockets take the ties.

  const SOCKETS = [], HEADS = [];
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    SOCKETS.push(v3(a * 22, .4, b * 22), v3(a * 35, -2.4, b * 23));
    HEADS.push(v3(a * 84.4, 129, b * 10), v3(a * 86.6, 127.6, b * 13));
  }
  function cradle(S, laden) {
    const W = 22, chalk = { color: CHALK, gloss: .1 }, iron = { color: HUE.iron, gloss: .5 };
    for (const a of [-1, 1]) for (const turn of [0, 1]) {
      const q = (k, h) => (turn ? v3(a * W, h, k) : v3(k, h, a * W));
      S.beam(q(-W - .9, -1.1), q(W + .9, -1.1 - turn * .02), 1.8, 1.8 - turn * .3, chalk).beam(q(-W - .7, -6.5), q(W + .7, -6.5), 1.4, 1.4 - turn * .3, chalk);
      for (let i = 0; i <= 6; i++) {
        const k = lerp(-W, W, i / 6);
        if (i && i < 6 || !turn) S.bar(q(k, -6), q(k, -1.6), .5, { ...chalk, seg: 4 });
        if (i < 6) S.bar(q(k, i % 2 ? -1.8 : -6), q(lerp(-W, W, (i + 1) / 6), i % 2 ? -6 : -1.8), .36, { ...iron, seg: 4 });
      }

      // The two girders that carry the ship, and the hand rail round the deck.

      S.beam(turn ? v3(a * 19, -1.9, -W) : v3(-W, -2.1, a * 10), turn ? v3(a * 19, -1.9, W) : v3(W, -2.1, a * 10), 2.2, 3.2 - turn * .5, iron);
      for (const h of [.9, 1.7]) S.bar(q(-W, h - .5), q(W, h - .5), .09, { color: ORANGE, seg: 3 });

      // A saddle pad worn to bright metal, and the horns that guide the tail in.

      const b = turn ? 1 : -1;
      S.beam(v3(a * 13, -1.2, b * 9), v3(a * 13, -1.2, b * 3.4), 2.4, 1.6, iron).box(a * 13, -.32, b * 4.4, 4.6, .3, 1.7, { color: 0xc8c6c0, gloss: 1 });
      S.beam(v3(a * 19, -.8, b * 7.4), v3(a * 19.4, 6, b * 7.4), 1.6, 1.6, chalk).beam(v3(a * 19.4, 5.6, b * 7.4), v3(a * 22.6, 11.5, b * 7.4), 1.3, 1.3, { color: ORANGE });

      // The outrigger with its tie socket and the shoe that stands on a dock post.

      S.beam(v3(a * W, -2.2, b * 22.6), v3(a * 35.6, -3.4, b * 23), 2.2, 2, chalk).beam(v3(a * W, -6.4, b * 22.6), v3(a * 33, -4, b * 23), 1, 1, iron);
      S.drum(a * 35, -5.2, b * 23, 2.2, 1.6, 1.4, { color: ORANGE, seg: 7 }).add(oct(.8, 0), { kind: 1, glow: 2.6, at: [a * 35, -1.2, b * 23] });
      S.drum(a * W, -.3, b * W, 1.5, 1.1, 1.6, { color: ORANGE, seg: 6 });
      lamp(S, a * 20, -7.8, b * 20, .7, 0xfff0d8, 3);
    }

    // The dial that shows the ship's weight, on the side the ferry comes from.

    const z = 23.6, y = -7.5;
    S.bar(v3(0, y, z - .6), v3(0, y, z + .1), 4.7, { color: HUE.iron, seg: 22, open: false, gloss: .6 }).bar(v3(0, y, z + .1), v3(0, y, z + .3), 4.1, { color: 0xfff0d6, glow: .55, seg: 22, open: false });
    const n = laden ? 1.2 : -2.1;
    S.beam(v3(-Math.sin(n) * .9, y - Math.cos(n) * .9, z + .65), v3(Math.sin(n) * 3.2, y + Math.cos(n) * 3.2, z + .65), .4, .2, { color: ORANGE, glow: .5 });
  }

  // The hangar under the landing berth: a shaft with lit landings and guide rails, a square of deck plates round its
  // mouth, and the tracks the two doors run on. INVENTED.

  function hangar(b) {
    const [W, Q] = SHAFT, BOTTOM = DEEP - 12, dark = { color: 0x2b2a2c, gloss: .25 };
    inBerth(K, b, S => {
      const plate = new THREE.Shape(), mouth = new THREE.Path();
      plate.absarc(0, 0, 51.5, 0, TAU);
      mouth.moveTo(-W, -Q).lineTo(-W, Q).lineTo(W, Q).lineTo(W, -Q).closePath();
      plate.holes.push(mouth);
      S.add(new THREE.ExtrudeGeometry(plate, { depth: 5.8, bevelEnabled: false, curveSegments: 40 }).rotateX(-Math.PI / 2).translate(0, -5, 0), { color: 0x5a5751, kind: 4 });
      for (const a of [-1, 1]) {
        S.box(0, .8, a * (Q + .7), 2 * W + 3, .5, 1.1, { color: ORANGE, glow: .25 });
        for (const w of [-1, 1]) S.beam(v3(a * (W + 1), .9, w * (Q - 4)), v3(a * (2 * W + 3), .9, w * (Q - 4)), 1.4, .7, { color: HUE.iron, gloss: .7 }).box(a * (1.55 * W + 6), -4, w * (Q - 4), W + 1, 4.6, 4, { color: HUE.basalt });
        for (let j = 0; j < 7; j++) lamp(S, (j - 3) * 13, 1.7, a * (Q + 2.6), .5, 0xfff0d8, 3);
      }
    });
    inBerth(near, b, S => {
      for (const a of [-1, 1]) {
        S.box(a * (W + .8), BOTTOM, 0, 1.4, -BOTTOM - 1, 2 * Q + 3, dark).box(0, BOTTOM, a * (Q + .8), 2 * W, -BOTTOM - 1, 1.4, dark);
        for (const w of [-1, 1]) S.box(a * 35, BOTTOM, w * (Q - .6), 3, -BOTTOM - 2, 1.2, { color: HUE.iron, gloss: .8 });
        for (let h = -10; h > BOTTOM; h -= 14) {
          S.box(a * (W - .2), h, 0, .8, .9, 2 * Q - 4, { color: h % 28 ? WARM : COOL, glow: 1.5 }).box(0, h, a * (Q - .2), 58, .9, .8, { color: WARM, glow: 1.3 });
          S.box(a * (W - 1.2), h - 3, 0, 2.6, .5, 2 * Q - 2, { color: HUE.block }).box(a * (W - 2.4), h - 1.6, 0, .2, .2, 2 * Q - 2, { color: ORANGE });
        }
      }
      S.box(0, BOTTOM - 1, 0, 2 * W, 1, 2 * Q, dark);
    }, []);
  }

  const TIE = { color: HUE.tie, gloss: .1, seg: 6 };
  for (const b of berths) {
    await K.rest();
    const { i, state } = b, down = state[0] === 'd';

    // The pit: a curb, an orange line, glazed basalt walls and a wedge that splits the jet. The landing berth has the
    // hangar shaft in its place.

    K.hole(b.x, b.z, i === LANDING ? 50 : 35);
    if (i === LANDING) hangar(b);
    else inBerth(K, b, S => {
      lathe(S, [[41.5, -4], [39.6, 1.6], [38.4, 2.4], [34.2, 2.4], [33.9, -2]], 32, { color: HUE.basalt, gloss: .3 });
      lathe(S, [[37.4, 2.6], [36.2, 2.6]], 32, { color: ORANGE, glow: .3 });
      lathe(S, [[33.9, -2], [34, -12]], 32, { color: 0x191b20, gloss: .95 });
      lathe(S, [[34, -12], [33.2, -13], [33.2, -17], [34, -18]], 32, { color: 0x3a332d, gloss: 0 });
      lathe(S, [[34, -18], [33.6, -30]], 32, { color: 0x15171c, gloss: .95 });
      lathe(S, [[33.6, -30], [31, -45], [14, -45], [0, -27]], 32, { color: 0x2e2925, gloss: .1 });
      ring(20, a => lamp(S, Math.cos(a) * 33.2, -4.4, Math.sin(a) * 33.2, .55, 0xfff6e8, 3.4));
      ring(10, a => lamp(S, Math.cos(a) * 18, -43.6, Math.sin(a) * 18, .6, 0xff7a24, 2.6));
    }, []);
    inBerth(K, b, S => {
      for (const a of [-.55, 0, .55]) {
        const f = v3(Math.sin(a), 0, Math.cos(a)), q = (r, h) => f.clone().multiplyScalar(r).setY(h);

        // The jet tunnel's hood where it comes out in front.

        S.bar(q(52, -5), q(76, 1.2), 7.4, { color: HUE.basalt, seg: 11, open: true, gloss: .3 }).bar(q(75, .94), q(77.4, 1.56), 8.2, { color: HUE.block, seg: 11, open: true });
        S.bar(q(52.4, -4.9), q(53, -4.8), 7.2, { color: 0x100c0a, seg: 11, open: false });
        for (const w of [-1, 1]) { const e = v3(f.z, 0, -f.x).multiplyScalar(w); S.beam(q(75, 0).addScaledVector(e, 9.4), q(95, -1.4).addScaledVector(e, 15), 1.6, 5, { color: HUE.basalt }); lamp(S, ...q(76.5, 4.6).addScaledVector(e, 8.6).toArray(), .5, 0xfff0d8, 3); }
      }
    });

    // Two spindle masts lean apart and forward over the pit.

    inBerth(K, b, S => {
      for (const a of [-1, 1]) {
        const foot = v3(a * 20, 3.2, -44), head = v3(a * 85, 129, 0), on = k => foot.clone().lerp(head, k);
        S.spindle(foot, head, 3.9, { seg: 12, color: SHEET, gloss: .4, glow: .08 });
        S.bar(on(.9), on(.985), 2.2, { r1: 1.75, color: ORANGE, seg: 12, open: true }).bar(on(.49), on(.51), 4.1, { color: ORANGE, seg: 12, open: true });
        S.box(a * 20, -3, -44, 11, 4, 11, { color: HUE.basalt, gloss: .3 }).drum(a * 20, .9, -44, 3.4, 2.3, 1.3, { color: HUE.iron, gloss: .8, seg: 16 });

        // The head: a yard with sheaves, a lit cab, and the lamp that is green when the berth is open.

        S.beam(v3(a * 85, 129.6, -14), v3(a * 85, 129.6, 14), 2.4, 2.8, { color: ORANGE }).box(a * 85, 130.9, 0, 5.4, 3.4, 6.4, { color: FOIL, kind: 2 }).box(a * 85, 131.8, 0, 5.8, 1.2, 6.8, { color: HUE.amber, glow: 1.3 }).box(a * 85, 134.4, 0, 6.2, .5, 7.2, { color: HUE.iron });
        S.bar(v3(a * 85, 134.6, 0), v3(a * 85, 144, 0), .35, { r1: .12, seg: 5 });
        S.add(oct(1.6, 1), { color: i === LANDING ? 0x36ff7a : 0xff8a1e, glow: 2.4, at: [a * 85, 145, 0] });

        // The hoist lines run down the mast to its winch.

        for (const w of [-1, 1]) S.bar(v3(a * 84, 128, w * 4), v3(a * 13 + w * 1.4, 5.4, -56), .16, { ...TIE, seg: 4, px: .7 });
        S.bar(v3(a * 13 - 3.6, 4.6, -56), v3(a * 13 + 3.6, 4.6, -56), 3.3, { gloss: .8, seg: 12, open: false }).box(a * 21.4, -2, -56, 5, 6.4, 5, { color: FOIL, kind: 2 }).box(a * 21.4, 2, -53.3, 4, 1.2, .3, { color: HUE.amber, glow: 1.5 });
      }

      // Four dock posts take the cradle's outriggers when it is down.

      if (i !== LANDING) for (const a of [-1, 1]) for (const w of [-1, 1]) {
        S.box(a * 35, -3, w * 23, 7, 5, 7, { color: HUE.basalt }).drum(a * 35, 1.8, w * 23, 2, 1.5, LOW - 8.2, { color: HUE.iron, seg: 7, gloss: .5 }).drum(a * 35, LOW - 6.6, w * 23, 1.4, 2.6, 1.2, { color: ORANGE, seg: 7 });
      }

      // The blast wall keeps the jet off the terminus.

      for (let j = -3; j <= 3; j++) {
        const x = j * 11.4, z = -66 + j * j * .5, t = -j * .09;
        S.box(x, -3, z, 11.8, 16.5 + (j ? 0 : 2), 2.2, { color: CRETE, kind: 4, yaw: t }).box(x, 13.4 + (j ? 0 : 2), z, 12, .9, 3, { color: HUE.basalt, yaw: t }).box(x, 9.6, z + 1.05, 11.5, 1.5, .5, { color: ORANGE, yaw: t });
        if (j) lamp(S, x, 15.1, z + 1.4, .5, 0xfff0d8, 3.4);
      }

      // The boarding tower with its lift, and the tube that slides out to the ship.

      const TV = -84, far = down ? -11.8 : -46, H = 58;
      S.box(0, -3, TV, 15, 5.5, 13, { color: HUE.basalt }).drum(0, 2, TV, 4.6, 4.4, 52, { color: CRETE, kind: 4, seg: 16, gloss: .3 });
      for (let h = 8; h < 52; h += 7) S.drum(0, h, TV, 5, 5, .7, { color: HUE.iron, seg: 12, open: true });
      for (const a of [-1, 1]) S.box(a * 4.6, 5, TV, .5, 47, 1.3, { color: HUE.amber, glow: .9 });
      S.drum(0, H - 5, TV, 5, 7, 2, { color: HUE.iron, seg: 14 }).drum(0, H - 3, TV, 7, 7, 7.4, { color: CRETE, kind: 4, seg: 14 }).drum(0, H - .8, TV, 7.25, 7.25, 2, { color: HUE.amber, glow: .9, seg: 14, open: true }).drum(0, H + 4.4, TV, 7.6, 3, 2.2, { color: ORANGE, seg: 14 });
      S.bar(v3(0, H + 6, TV), v3(0, H + 20, TV), .6, { r1: .25, seg: 6 }); lamp(S, 0, H + 20.6, TV, .8, 0xff3a24, 3.4);
      const tube = (z0, z1, r, hue) => { S.bar(v3(0, H, z0), v3(0, H, z1), r, { color: hue, kind: 2, seg: 14, open: false }); for (const a of [-1, 1]) S.box(a * (r + .05), H + .2, (z0 + z1) / 2, .24, .9, Math.abs(z1 - z0) * .92, { color: HUE.amber, glow: .9 }); };
      tube(TV + 6, -58, 3.4, CRETE);
      if (down) { tube(-58.5, -36, 2.9, HUE.chalk); tube(-36.5, far - 1.5, 2.4, FOIL); } else tube(-58.5, far - 1.5, 2.9, HUE.chalk);
      S.bar(v3(0, H, far - 2.4), v3(0, H, far), 3.4, { color: ORANGE, seg: 14, open: false });
    });

    // The cradle and its eight ties, where they hold still.

    if (state[0] !== 'm') {
      const H = down ? LOW : HIGH;
      inBerth(K, b, S => {
        const n = S.parts.length;
        cradle(S, down);
        for (let j = n; j < S.parts.length; j++) S.parts[j].translate(0, H, 0);
        SOCKETS.forEach((p, j) => S.bar(p.clone().setY(p.y + H), HEADS[j], .32, { ...TIE, px: .9 }));
      });
    }

    // Two backstays hold each head from behind.

    for (const a of [-1, 1]) for (const u of [70, 104]) {
      const from = world(b, a * 86, 129, -12), to = world(b, a * u, 0, -142);
      K.tie(from, to.x, to.z, .8, .8);
    }
    if (i) K.bar(world(berths[i - 1], 85, 131, 0), world(b, -85, 131, 0), .25, { ...TIE, px: .8 });
    K.pool(b.x, b.z, 96, .5, [1, .9, .74]);
    for (const a of [-.55, 0, .55]) { const p = world(b, Math.sin(a) * 92, 0, Math.cos(a) * 92); K.pool(p.x, p.z, 34, .42, [1, .74, .46]); }
    { const p = world(b, 0, 0, -100); K.pool(p.x, p.z, 60, .4, [1, .84, .62]); }

    // Numbers on the boarding tower's foot wall and on the ground in front, and the crews.

    { const f = v3(-s, 0, c), p = world(b, 0, 7, -64.6), q = world(b, 0, .3, 112); K.letters(`C${i + 1}`, { at: p, yaw: YAW, size: 5, color: HUE.chalk, mode: 'lit', glow: 1 }); K.letters(`C${i + 1}`, { at: q, yaw: face(f.x, f.z), size: 16, color: 0xf0b92a, flat: true }); }
    inBerth(dock, b, S => { for (let j = 0; j < 9; j++) figure(S, -16 + j * 4 + rnd() * 2, 0, -60 + rnd() * 5); for (let j = 0; j < 4; j++) figure(S, -8 + j * 5, b.i === LANDING ? .9 : 2.5, 36.4); });
  }

  await K.rest();

  // Lamps on posts mark the way in, and strobes run toward the pit.

  {
    const b = berths[LANDING];
    for (const a of [-1, 1]) for (let k = 0; k < 9; k++) {
      const p = world(b, a * (34 + k * 7), 0, 130 + k * 62), y = at(p.x, p.z);
      K.bar(v3(p.x, y, p.z), v3(p.x, y + 6, p.z), .25, { seg: 4 });
      lamp(K, p.x, y + 6.4, p.z, 1, k % 2 ? ORANGE : 0xfff6e8, 3.2);
      K.pool(p.x, p.z, 30, .6, k % 2 ? [1, .5, .2] : [1, .92, .8]);
    }
    for (let k = 0; k < 14; k++) { const p = world(b, 0, 0, 130 + k * 46); K.beacon(v3(p.x, at(p.x, p.z) + 1.5, p.z), 0xfff6e8, { size: 1.6, mode: 'chase', phase: k / 14, rate: .5 }); }
  }

  // The shuttle terminus: a bent, vaulted hall between the terminal and the cradles, glazed toward the ships.

  {
    const C = [X, Z], a0 = (approach - 36) * D, a1 = (approach + 36) * D, R0 = 372, R1 = 412, n = 30, y = at(...G(approach, 392)) - .5, pos = [], win = [];
    const q = (a, k) => { const r = lerp(R1, R0, k), h = 7 + 21 * Math.sin(Math.PI * Math.min(1, k * .86 + .14)) ** .8; return [X + Math.sin(a) * r, y + h, Z - Math.cos(a) * r]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < 8; j++) { const a = lerp(a0, a1, i / n), b = lerp(a0, a1, (i + 1) / n), A = q(a, j / 8), B = q(b, j / 8), CC = q(b, (j + 1) / 8), E = q(a, (j + 1) / 8); (j < 3 && i % 3 !== 2 ? win : pos).push(...A, ...CC, ...B, ...A, ...E, ...CC); }
    for (const [list, look] of [[pos, { color: CRETE, kind: 4, gloss: .2, glow: .06 }], [win, { color: 0xffcb8c, glow: .5, gloss: .8 }]]) { const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); g.computeVertexNormals(); K.add(g, look); }
    const wall = (r, o) => bent(K, r - 1, r, a0, a1, y - 2, y + 7.4, n, { ...o, off: C });
    wall(R1, { color: CRETE, kind: 4, win: 1.3 }); wall(R0 + 1, { color: CRETE, kind: 4, win: 1 });
    for (let i = 0; i <= n; i += 3) for (let j = 0; j < 8; j++) K.beam(v3(...q(lerp(a0, a1, i / n), j / 8)), v3(...q(lerp(a0, a1, i / n), (j + 1) / 8)), 1.6, 1.6, { color: HUE.chalk, gloss: .3 });
    for (let i = 0; i < n; i++) if (i % 3 !== 2) { for (const j of [1, 2]) K.beam(v3(...q(lerp(a0, a1, i / n), j / 8)), v3(...q(lerp(a0, a1, (i + 1) / n), j / 8)), .8, .8, { color: HUE.chalk, gloss: .3 }); for (const e of [0, .5]) for (let j = 0; j < 3; j++) K.beam(v3(...q(lerp(a0, a1, (i + e) / n), j / 8)), v3(...q(lerp(a0, a1, (i + e) / n), (j + 1) / 8)), .7, .7, { color: HUE.chalk, gloss: .3 }); }
    for (const a of [a0, a1]) K.box(X + Math.sin(a) * 392, y - 2, Z - Math.cos(a) * 392, 5, 33, 46, { yaw: a, color: CRETE, kind: 4, win: .8 });
    for (const k of [-24, 0, 24]) pipe([G(approach + k, 288), G(approach + k, 374)], 6, { rib: 20, windows: 1.5, nodes: false });
    for (const b of berths) { const p = world(b, 0, 0, -92), a = Math.atan2(p.x - X, -(p.z - Z)) / D; pipe([[p.x, p.z], G(a, 410)], 5, { rib: 20, windows: 1.5, nodes: false }); }
    for (const b of [approach - 10, approach + 10]) {
      bent(K, R1 + .5, R1 + 1.1, (b - 8) * D, (b + 8) * D, y + 1.6, y + 8.2, 10, { off: C, color: 0x23262c, gloss: .5 });
      K.letters('CHALLENGER MEMORIAL TERMINUS', { at: v3(X + Math.sin(b * D) * 413.4, y + 5, Z - Math.cos(b * D) * 413.4), yaw: face(Math.sin(b * D), -Math.cos(b * D)), size: 3.4, color: 0xffffff, mode: 'lit', glow: 2, around: 413.4, track: .2 });
    }
    for (let i = 0; i < 7; i++) K.pool(...G(approach - 34 + i * 11.4, 424), 50, .5, [1, .82, .56]);
  }

  // ---------- the Heinlein Authority ----------

  // Traffic control on a tall flared stem, with two squat drums of offices at its foot, as in the art.

  const TW = G(151, 372), TY = at(...TW), CAB = 214, tower = near;

  // The cab: a console ring with glowing screens, controllers on their feet, a map table and a gallery with a rail.

  function S_cab(x, z) {
    const y = TY + CAB - 2.6, g = (a, r, h = 0) => v3(x + Math.cos(a) * r, y + h, z + Math.sin(a) * r), out = a => face(Math.cos(a), Math.sin(a));
    pane(new THREE.CylinderGeometry(25, 28, 15, 28, 1, true), 0, 0, null, turned(x, TY + CAB + 4.5, z, 0));
    K.drum(x, y - .6, z, 27.6, 27.6, .6, { seg: 28, color: 0x3a4450, glow: .7 }).drum(x, y, z, 7, 6, 14, { seg: 14, color: 0x232a33, glow: .3 });
    K.add(new THREE.CylinderGeometry(7.3, 7.3, 3.4, 14, 1, true), { color: 0x59c8ff, glow: 1.3, at: [x, y + 4.6, z] }).add(new THREE.CylinderGeometry(24.4, 24.4, .8, 28, 1, true), { color: COOL, glow: 1.8, at: [x, y + 13.2, z] }).add(new THREE.RingGeometry(9, 24, 28).rotateX(Math.PI / 2), { color: COOL, glow: .5, at: [x, y + 13.8, z] });
    ring(20, (a, i) => { const p = g(a, 23.4), q = g(a, 22.4, 2.3); K.box(p.x, p.y, p.z, 5.6, 2, 2.4, { yaw: out(a), color: 0x3a4049, glow: .15 }).box(q.x, q.y, q.z, 4.6, 1.5, .25, { yaw: out(a), color: [0x59c8ff, 0x7dffb0, 0x59c8ff, 0xffb561][i % 4], glow: 1.7 }); const f = g(a + .06, 19.6); figure(tower, f.x, f.y, f.z, i % 3 ? 0x5a7fb0 : 0xd8d3c4, { suit: false, yaw: out(a), k: 2.1 }); });
    ring(56, a => tower.beam(g(a, 28.3, -.4), g(a, 25.3, 14.6), .3, .3, { color: HUE.basalt }));
    tower.drum(x, y - 2.4, z, 33, 34, 1, { seg: 36, color: 0x6d6a64, kind: 2 });
    ring(48, a => { const b = a + TAU / 48; tower.beam(g(a, 33.6, -1.4), g(a, 33.6, .4), .14, .14, { color: ORANGE }); for (const h of [-.5, .4]) tower.beam(g(a, 33.6, h), g(b, 33.6, h), .14, .14, { color: ORANGE }); });
    for (const a of [.4, 2.2, 3.9]) { const f = g(a, 31.4, -1.4); figure(tower, f.x, f.y, f.z); }

    // The name stands on a dark band and repeats, so one whole word faces every side.

    lathe(K, [[29.4, CAB + 11.8], [31, CAB + 12.6], [31, CAB + 19.6], [28, CAB + 20.4]], 48, { color: 0x14171b, gloss: .5, at: [x, TY, z] });
    for (const lip of [12.4, 19.7]) K.add(new THREE.CylinderGeometry(31.2, 31.2, .5, 48, 1, true), { color: 0x59c8ff, glow: 1.8, at: [x, TY + CAB + lip, z] });
    for (let i = 0; i < 4; i++) { const w = -24 * D + i * Math.PI / 2, f = v3(-Math.sin(w), 0, Math.cos(w)); K.letters('AUTHORITY', { at: v3(x + f.x * 31.2, TY + CAB + 16.1, z + f.z * 31.2), yaw: w, size: 5, color: COOL, mode: 'lit', glow: 2.6, around: 31.2, track: .12 }); }

    // The lift's rails up the stem. Two cars run on them (see the haze).

    for (const e of [0, 1]) { const a = Math.PI / 2 - .42 + e * Math.PI; for (const w of [-1.5, 1.5]) K.beam(v3(x + Math.cos(a) * 12.4 - Math.sin(a) * w, TY + 30, z + Math.sin(a) * 12.4 + Math.cos(a) * w), v3(x + Math.cos(a) * 12.4 - Math.sin(a) * w, TY + 186, z + Math.sin(a) * 12.4 + Math.cos(a) * w), .5, .7, { color: HUE.iron, gloss: .5 }); for (let h = 40; h < 186; h += 12) tower.beam(v3(x + Math.cos(a) * 8, TY + h, z + Math.sin(a) * 8), v3(x + Math.cos(a) * 12.4, TY + h, z + Math.sin(a) * 12.4), 3.4, .5, { color: HUE.iron }); }
    ring(3, a => { for (let h = 34; h < 196; h += 5.4) tower.box(x + Math.cos(a) * (h < 60 ? 13 : 9.4), TY + h, z + Math.sin(a) * (h < 60 ? 13 : 9.4), 2.2, 1.1, 2.2, { color: h % 3 < 1.2 ? COOL : WARM, glow: 1.1 }); });
  }

  {
    const [x, z] = TW, ups = [0, 1, 2, 3].map(i => [x + Math.cos(i * 1.57) * 34, TY + 6, z + Math.sin(i * 1.57) * 34, .5, 60]).concat([0, 1, 2, 3].map(i => [x + Math.cos(i * 1.57) * 24, TY + 168, z + Math.sin(i * 1.57) * 24, .3, 34]));
    lighted(K, ups, () => {
      shell(K, [[30, -2], [26, 8], [14, 26], [9.6, 60], [8.4, 130], [9.6, 176], [15, 196], [27, 208], [29, 211]], 28, { color: 0x98938a, kind: 4, at: [x, TY, z] });
      lathe(K, [[27, CAB + 12], [30, CAB + 14], [28, CAB + 17], [12, CAB + 21], [9, CAB + 30], [.01, CAB + 32]], 28, { color: CRETE, kind: 4, at: [x, TY, z] });
      ring(3, a => { for (const [r0, h0, r1, h1] of [[42, -1, 15, 60], [15, 60, 11, 150], [11, 150, 27, 205]]) K.beam(v3(x + Math.cos(a) * r0, TY + h0, z + Math.sin(a) * r0), v3(x + Math.cos(a) * r1, TY + h1, z + Math.sin(a) * r1), 4, 3, { color: SHEET, kind: 2, gloss: .3 }); });
    });
    S_cab(x, z);
    ring(14, a => K.beam(v3(x + Math.cos(a) * 28.4, TY + CAB - 3, z + Math.sin(a) * 28.4), v3(x + Math.cos(a) * 25.4, TY + CAB + 12, z + Math.sin(a) * 25.4), .8, .8, { color: HUE.basalt }));
    ring(3, a => { for (let h = 30; h < 200; h += 22) K.box(x + Math.cos(a + 1) * (h < 60 ? 15 : 9.6), TY + h, z + Math.sin(a + 1) * (h < 60 ? 15 : 9.6), 1.2, 13, 1.2, { color: COOL, glow: 1.2 }); });
    K.bar(v3(x, TY + CAB + 30, z), v3(x, TY + CAB + 74, z), .8, { r1: .25, px: 1.2 });
    K.beacon(v3(x, TY + CAB + 75, z), HUE.ruby, { size: 2.2, mode: 'pulse' });
    ring(10, (a, i) => K.beacon(v3(x + Math.cos(a) * 30, TY + CAB + 15, z + Math.sin(a) * 30), COOL, { size: 1.1, mode: 'steady', phase: i }));
    for (const [b, r, k] of [[139, 392, 1], [161, 400, .82]]) {
      const [ox, oz] = G(b, r), oy = at(ox, oz);
      lighted(K, [[ox + 30, oy + 2, oz + 30, .4, 40], [ox - 30, oy + 2, oz + 30, .4, 40]], () => {
        K.drum(ox, oy - 1, oz, 27 * k, 24 * k, 38 * k, { seg: 30, color: CRETE, kind: 4 }).drum(ox, oy + 37 * k, oz, 24 * k, 17 * k, 6 * k, { seg: 30, color: CRETE, kind: 4 });
        K.drum(ox, oy + 42.6 * k, oz, 14 * k, 13 * k, 2.4, { seg: 24, color: GLASS, gloss: .9 });
      });
      ring(24, a => { const q = (r, h) => v3(ox + Math.sin(a) * r * k, oy + h * k, oz + Math.cos(a) * r * k); K.beam(q(27.6, 0), q(24.8, 36.6), 1.1, 1.4, { color: 0x6d6a64, kind: 2 }); });
      for (const h of [14, 19.5]) K.add(new THREE.CylinderGeometry(27.1 * k - h * .09 * k, 27.2 * k - h * .09 * k, 2.2 * k, 30, 1, true), { color: h > 15 ? COOL : WARM, glow: .55, at: [ox, oy + h * k, oz] });
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + k; tower.box(ox + Math.sin(a) * 9 * k, oy + 44.6 * k, oz + Math.cos(a) * 9 * k, 4, 2 + i % 3, 3, { yaw: a, color: 0x7c7971, kind: 2 }); }
      tower.bar(v3(ox, oy + 44 * k, oz), v3(ox, oy + 62 * k, oz), .3, { r1: .1, seg: 5 }).add(new THREE.SphereGeometry(4, 12, 4, 0, TAU, 0, 1.2).rotateX(1), { color: SHEET, at: [ox + 5, oy + 49 * k, oz] });
      K.add(new THREE.CylinderGeometry(24.9 * k, 25.5 * k, 8 * k, 30, 1, true), { color: 0xa8d2ff, glow: .55, at: [ox, oy + 27 * k, oz] });
      K.add(new THREE.CylinderGeometry(26.5 * k, 27 * k, 3 * k, 30, 1, true), { color: WARM, glow: .8, at: [ox, oy + 7 * k, oz] });
    }
    const f = G(151, 402);
    K.pool(x, z, 90, .5, [.75, .88, 1]); K.pool(f[0], f[1], 60, .5, [1, .85, .62]);
  }
  const radar = K.part(S => {
    for (let i = -4; i < 4; i++) S.beam(v3(i * 6, 0, i * i * .32), v3((i + 1) * 6, 0, (i + 1) ** 2 * .32), .5, 9, { color: 0xc4573a, gloss: .3 });
    for (const h of [-4.7, 4.7]) S.beam(v3(-24, h, 5.4), v3(-24 + 48, h, 5.4), .3, .3, { color: 0xffb090, glow: 1 });
    for (const e of [-24, 24]) S.beam(v3(e, -4.6, 5.2), v3(e, 4.6, 5.2), .6, .6, { color: HUE.ruby, glow: 2.4 });
    S.beam(v3(0, 0, -1), v3(0, -1, 12), .7, .7, { color: HUE.iron }).box(0, -2.2, 11.6, 3, 2.4, 2, { color: 0xfff0d2, glow: 1.4 }).drum(0, -9, 0, 2.4, 1.6, 6, { color: HUE.iron, seg: 10 });
  });
  radar.position.set(TW[0], TY + CAB + 40, TW[1]);

  // ---------- the Treaty of Heinlein ----------

  // The document under its own glass: a black stepped plinth, one lit case, and a ring of slim flagstaffs. INVENTED form.

  const [TX, TZ] = G(174, 474), TGY = at(TX, TZ);
  {
    K.drum(TX, TGY - 2, TZ, 74, 73, 2.6, { seg: 6, color: 0x6a6762, gloss: .3 });
    for (const [r, h] of [[40, 1.6], [34, 3], [28, 4.4]]) K.drum(TX, TGY - 1, TZ, r, r - .8, h + 1, { seg: 48, color: HUE.basalt, gloss: .75 });
    for (const [r, h] of [[39.4, 1.9], [33.4, 3.3]]) K.add(new THREE.RingGeometry(r - 1.2, r - .4, 48).rotateX(-Math.PI / 2), { color: 0xffe6bc, glow: 1.5, at: [TX, TGY + h - .1, TZ] });

    // The tomb: twelve glass blades that lean together to a crown.

    const w = 2 * Math.sin(Math.PI / 12);
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU, b = (i + 1) / 12 * TAU, q = (r, h, t) => v3(Math.sin(t) * r, h, Math.cos(t) * r), g = new THREE.BufferGeometry(), rows = [[24, 4.6], [23, 20], [14, 36], [4, 44]], pos = [], uv = [];
      for (let j = 0; j < 3; j++) { const [r0, h0] = rows[j], [r1, h1] = rows[j + 1], A = q(r0, h0, a), B = q(r0, h0, b), C = q(r1, h1, b), E = q(r1, h1, a); for (const [p, u, v] of [[A, 0, j / 3], [B, 1, j / 3], [C, 1, (j + 1) / 3], [A, 0, j / 3], [C, 1, (j + 1) / 3], [E, 0, (j + 1) / 3]]) { pos.push(p.x, p.y, p.z); uv.push(u, v); } K.bar(A.clone().add(v3(TX, TGY, TZ)), E.clone().add(v3(TX, TGY, TZ)), .35, { color: 0xb8ac96, kind: 6, glow: .7, seg: 5, px: 1.1 }); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
      pane(g, 1, w, null, turned(TX, TGY, TZ, 0));
    }
    K.drum(TX, TGY + 43.6, TZ, 4.4, 1, 5, { seg: 12, color: 0xf4ead6, glow: .8 });
    for (const [r, h] of [[23.1, 20], [14.1, 36]]) K.add(new THREE.TorusGeometry(r, .32, 5, 12).rotateX(Math.PI / 2).rotateY(Math.PI / 12), { color: 0xb8ac96, kind: 6, glow: .7, at: [TX, TGY + h, TZ] });

    // Five pages lean on a lectern, the signatures' page in the middle, under a warm spotlight.

    const doc = local([TX, TZ], 420), PT = turned(TX, TGY, TZ, 0);
    K.drum(TX, TGY + 3.4, TZ, 15, 13.6, 1.6, { seg: 40, color: 0x3a2c1e, gloss: .6 }).add(new THREE.CylinderGeometry(14.8, 14.8, .4, 40, 1, true), { color: 0xffd9a0, glow: 1.6, at: [TX, TGY + 5.1, TZ] });
    for (let i = -2; i <= 2; i++) {
      const h = i ? 12 - Math.abs(i) : 15, w = h * .68, a = [-1.62, -.92, 0, .92, 1.62][i + 2], m = new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(0, 5.8, i ? 9 : 10.6)).multiply(new THREE.Matrix4().makeRotationX(-.2)).premultiply(PT), n = K.parts.length;
      K.box(0, 0, -.5, w + .9, h + .9, .5, { color: 0x4a3420, gloss: .6 }).box(0, .4, -.24, w, h, .1, { color: 0x1a140c }).box(0, -.7, .6, w + 1.6, .8, 2.6, { color: 0x4a3420, gloss: .6 }).box(0, .1, 1.7, w, .16, .2, { color: 0xffe0ae, glow: 2 });
      for (let j = n; j < K.parts.length; j++) K.parts[j].applyMatrix4(m);
      pane(new THREE.PlaneGeometry(w, h).translate(0, h / 2 + .4, 0), 4, i + 3, null, m);
    }
    pane(new THREE.CylinderGeometry(1.6, 13, 37, 28, 1, true), 3, 0, null, turned(TX, TGY + 24, TZ, 0));
    pane(new THREE.CircleGeometry(13.4, 32).rotateX(-Math.PI / 2), 1, .4, () => [.5, .5], turned(TX, TGY + 5.2, TZ, 0));

    await K.rest();

    // Names run round the floor in inlaid light, behind a low rail.

    for (const [r, id] of [[37.1, 0], [48, 1], [51.4, 2], [54.8, 3]]) { const g = new THREE.RingGeometry(r - 1.1, r + 1.1, 96).rotateX(-Math.PI / 2); pane(g, 8, id, (px, py, pz) => [Math.atan2(px, pz) * r, Math.hypot(px, pz) - r + 1.1], turned(TX, TGY + (id ? .72 : 1.72), TZ, 0)); }
    ring(48, a => { const q = (t, h) => v3(TX + Math.sin(t) * 43.6, TGY + .6 + h, TZ + Math.cos(t) * 43.6), b = a + TAU / 48; doc.beam(q(a, 0), q(a, 1.3), .22, .22, { color: 0xd9a441, gloss: .9, glow: .15 }); if (Math.abs(a - Math.PI) > .2) doc.beam(q(a, 1.05), q(b, 1.05), .1, .16, { color: 0x7a1f28, glow: .3 }); });
    ring(12, a => { const x = TX + Math.sin(a + .26) * 64, z = TZ + Math.cos(a + .26) * 64; K.drum(x, TGY, z, .7, .5, 3.4, { seg: 8, color: HUE.basalt }).drum(x, TGY + 3.4, z, .6, .6, 1, { seg: 8, color: 0xffe0ae, glow: 2 }); if (Math.round(a * 1.91) % 2) doc.box(TX + Math.sin(a) * 63, TGY + .6, TZ + Math.cos(a) * 63, 7, .9, 1.8, { yaw: -a, color: HUE.basalt, gloss: .6 }); });
    ring(6, a => { for (const r of [18, 36, 54]) doc.beam(v3(TX + Math.sin(a) * (r + 40 - r * .5), TGY + .64, TZ + Math.cos(a) * (r + 40 - r * .5)), v3(TX + Math.sin(a + .5) * (r + 40 - r * .5), TGY + .64, TZ + Math.cos(a + .5) * (r + 40 - r * .5)), .3, .1, { color: 0x4c4a45 }); });

    // A school class with its guide, a few couples, and one old Loonie on the far side.

    for (let i = 0; i < 14; i++) figure(doc, TX - 12 + (i % 7) * 2.2 + rnd() * .6, TGY + .6, TZ + 45.6 + Math.floor(i / 7) * 2.4, [0xe0a52c, 0xd9582c, 0x4f9ad9][i % 3], { k: .8, yaw: Math.PI + (rnd() - .5) * .8, stride: 0 });
    figure(doc, TX + 6, TGY + .6, TZ + 44.8, 0xd8d3c4, { yaw: -1.2, up: 1, stride: 0 }); lamp(doc, TX + 5.4, TGY + 2.9, TZ + 44.9, .22, 0xffe0ae, 4);
    figure(doc, TX + 24, TGY + .6, TZ - 38.6, 0x77736b, { yaw: .56, stride: 0 });
    ring(14, (a, i) => {
      const x = TX + Math.sin(a) * 58, z = TZ + Math.cos(a) * 58;
      K.bar(v3(x, TGY, z), v3(x, TGY + 26, z), .22, { color: HUE.chalk, seg: 5, px: .9 }).box(x + 3.2, TGY + 21, z, 6, 4, .2, { color: [0x2f5fb0, 0xc23a34, 0xd8d3c4, 0x2f8a5a, 0xe0a52c][i % 5], glow: .3 }).box(x + 3.2, TGY + 22.4, z, 6.04, 1, .26, { color: [0xd8d3c4, 0xe0a52c, 0x2f5fb0, 0xd8d3c4, 0x2f5fb0][i % 5], glow: .3 });
      lamp(K, x, TGY + 26.2, z, .5, WARM, 3);
      if (i % 2) for (const e of [0, 1.3]) { const t = a + .2, r = 46.4 + i % 3; figure(doc, TX + Math.sin(t) * r + e, TGY + .6, TZ + Math.cos(t) * r + e * .4, undefined, { yaw: Math.PI - t, stride: .05 }); }
    });
    K.letters('TREATY OF HEINLEIN', { at: v3(TX, TGY + 2.1, TZ + 40.2), yaw: 0, size: 2.2, color: 0xfff0d2, mode: 'lit', glow: 2.4, around: 40.4 });
    K.pool(TX, TZ, 82, .8, [1, .9, .72]);
    pipe([G(178, 398), G(178, 428)], 4, { rib: 14, windows: 1.4, nodes: false });
  }

  // ---------- StarScape Shopping ----------

  // Eight glazed decks wound like a shell round a glass atrium, with NBN screens on the shoulders.

  const [SX, SZ] = G(84, 660), SY = at(SX, SZ), mall = local([SX, SZ], 610), HOLO = v3(0, 0, 0);
  {
    const SHOPS = [WARM, 0xff8ac2, 0x7fe0ff, 0xffe08a, 0xb79aff, 0x9affc8, 0xff9a5a], C = k => [SX + Math.cos(k * .7) * k * 3.4, SZ + Math.sin(k * .7) * k * 3.4];
    K.drum(SX, SY - 2, SZ, 196, 192, 2.7, { seg: 60, color: 0x65625c, gloss: .3 });
    for (let k = 0; k < 8; k++) {
      const [x, z] = C(k), r = 156 - k * 13.5, y = SY + .6 + k * 11, n = Math.round(r / 1.55), W = r * TAU / n;
      const p = (a, q, h) => v3(x + Math.sin(a) * q, y + h, z - Math.cos(a) * q);
      K.drum(x, y, z, r - .3, r - .3, 8.4, { seg: 56, open: true, color: 0x1a1512, glow: .1 });

      // Two floors of shops to a deck. The windows stand back under the slab, each with its sign and awning.

      K.add(new THREE.RingGeometry(r - .4, r + 3.4, 64).rotateX(-Math.PI / 2), { color: 0x4a4640, glow: .1, at: [x, y + 4.2, z] }).add(new THREE.CylinderGeometry(r + 3.4, r + 3.4, .4, 64, 1, true), { color: k % 2 ? 0xffb46a : 0xff8ac2, glow: .9, at: [x, y + 4.1, z] });
      for (let f = 0; f < 2; f++) for (let i = 0; i < n; i++) {
        await K.rest();
        const a = (i + f * .5) / n * TAU, hue = SHOPS[Math.floor(rnd() * SHOPS.length)], q = p(a, r + .1, f * 4.25 + .25), shut = rnd() < .07;
        if (shut) { mall.box(q.x, q.y, q.z, W * .9, 3.4, .3, { yaw: a, color: 0x4a4844, kind: 2 }); continue; }
        roomy(5, q.x, q.y, q.z, W * .94, 3.7, a + Math.PI);
        if (rnd() < .8) { const t = p(a, r + .8, f * 4.25 + 3.1); K.box(t.x, t.y, t.z, W * (.35 + rnd() * .4), .7, .3, { yaw: a, color: hue, glow: 1.7 }); }
        const m = p(a + TAU / n / 2, r + .3, f * 4.25); mall.box(m.x, m.y, m.z, .5, 4, .9, { yaw: a, color: 0x5a544a, gloss: .5 });
        if (rnd() < .4) mall.beam(p(a, r + .5, f * 4.25 + 2.9), p(a, r + 2.3, f * 4.25 + 2.4), W * .8, .12, { color: hue, glow: .35 });
        await K.rest();
        if (rnd() < (f ? .12 : .3)) { const s_ = p(a, r + 1.7, f * 4.25 + 1.2); mall.beam(s_, s_.clone().add(v3(0, 1.8, 0)), .16, 1.4, { color: hue, glow: 1.4 }); }
        if (rnd() < .28) { const w = p(a + rnd() * .04, r + 1.4 + rnd() * (f ? 1.4 : 3.6), f * 4.25 + (f ? .04 : .05)); figure(mall, w.x, w.y, w.z, [0xd94f8a, 0x4f9ad9, 0xd8d3c4, 0xe0a52c, 0x5a3f8a][i % 5], { suit: false, yaw: a + (rnd() < .5 ? 0 : 1.6) }); }
        if (!f && i % 9 === 4) mall.drum(...p(a, r + 4.4, 0).toArray(), .9, 1, .8, { seg: 8, color: 0x3a3733 }).add(ico(1.2, 0), { color: 0x5f8f42, glow: .3, at: p(a, r + 4.4, 1.7).toArray() });
      }

      // A pressure glass closes the promenade, with a rail and mullions.

      pane(new THREE.CylinderGeometry(r + 6.6, r + 6.6, 8.2, 56, 1, true), 0, 0, null, turned(x, y + 4.1, z, 0));
      ring(56, a => { const b = a + TAU / 56; mall.beam(p(a, r + 6.6, 0), p(a, r + 6.6, 8.2), .22, .3, { color: 0x8a8780 }).beam(p(a, r + 6.2, 1.1), p(b, r + 6.2, 1.1), .12, .12, { color: 0xffe0ae, glow: 1 }); });
      shell(K, [[r - 9, 8.2], [r + 6, 8.2], [r + 7.4, 9.4], [r + 6, 10.9], [r - 16, 11]], 64, { color: CRETE, kind: 4, gloss: .3, glow: .1, at: [x, y, z] });
      K.add(new THREE.CylinderGeometry(r + 7.2, r + 7.2, .7, 64, 1, true), { color: k % 2 ? HUE.nbn : 0xff9ad0, glow: 1.3, at: [x, y + 9.4, z] });
      if (k < 7 && k % 2 === 0) for (let i = 0; i < 9; i++) { const a = i * .7 + k, R = r - 2; K.bar(v3(x + Math.sin(a) * R, y + 11, z - Math.cos(a) * R), v3(x + Math.sin(a) * R, y + 14.4, z - Math.cos(a) * R), .3, { seg: 4, color: 0x5a4634 }).add(ico(2.6, 0), { color: 0x5f8f42, glow: .2, at: [x + Math.sin(a) * R, y + 16, z - Math.cos(a) * R] }); }
    }

    // The atrium: glass over an inner spiral of light.

    const [ax, az] = C(8), top = SY + 88, g = K.glass(ax, az, 46, { y: top, h: 1.05, ribs: 12, rings: 3, tint: 0xffc8a0, glow: 1.3, collar: 3, ribGlow: .8 });
    for (let i = 0; i < 44; i++) { const a = i * .42, h = i * .86, r = 30 - i * .5; K.box(ax + Math.sin(a) * r, top + 2 + h, az - Math.cos(a) * r, 8, 1.1, 3, { yaw: a, color: SHOPS[i % 7], glow: 1.1 }); }
    K.drum(ax, top, az, 5, 2, 44, { seg: 12, color: HUE.chalk, glow: .5 });

    // A dancer of light turns on the roof and holds the star up. Her shapes go to the pane shader. INVENTED.

    {
      const y = g.apex + 1, put = (geo, x, h, z = 0) => pane(geo.translate(x, h, z), 9, 0, (px, py, pz) => [px, py], turned(ax, y, az, 0));
      HOLO.set(ax, y, az);
      const limb = (a, b, r0, r1) => { const d = b.clone().sub(a), q = new THREE.CylinderGeometry(r1, r0, d.length(), 10, 4, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize())); put(q, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); };
      put(new THREE.LatheGeometry([[13, 13], [11, 14], [7, 18], [3.4, 23], [2.7, 25], [3.3, 28], [3.9, 31], [3.4, 33.4], [1.2, 34.6], [1, 36]].map(p => new THREE.Vector2(...p)), 28), 0, 0);
      put(new THREE.SphereGeometry(2.5, 16, 12).scale(1, 1.22, 1), 0, 38.4); put(new THREE.SphereGeometry(1.4, 10, 8), 0, 41.6, -1);
      limb(v3(0, 18, 0), v3(1.4, 1, 0), 1.9, .7); limb(v3(1, 18, 0), v3(9, 13, 4), 1.9, 1.3); limb(v3(9, 13, 4), v3(3.4, 6, 1), 1.3, .5);
      limb(v3(3.4, 32.6, 0), v3(7, 39, 0), 1, .7); limb(v3(7, 39, 0), v3(3, 47, 0), .7, .4); limb(v3(-3.4, 32.6, 0), v3(-10, 31, 3), 1, .7); limb(v3(-10, 31, 3), v3(-15, 36, 5), .7, .4);
      K.drum(ax, g.apex - 1, az, 9, 7, 2.4, { seg: 20, color: 0x3a3733 }).add(new THREE.CylinderGeometry(7.6, 7.6, .6, 20, 1, true), { color: 0x6fe6ff, glow: 2.2, at: [ax, g.apex + 1, az] });
    }

    for (let i = 0; i < 4; i++) K.add(oct(1, 0).scale(1.2, 9, 1.2).rotateZ(i * Math.PI / 4), { color: 0xfff0c0, glow: 2.2, at: [ax, g.apex + 54, az] });

    // Shop names along the lowest promenades.

    ['GEMS', 'WATCHES', 'LIQUID BAR', 'INK', 'LUGGAGE', 'SILK', 'NOODLES', 'CAMERAS', 'GIFTS', 'OXYGEN BAR', 'SHOES', 'TOYS', 'PERFUME', 'BOOKS'].forEach((t, i) => { const k = i % 2, r = 156 - k * 13.5 + 8.2, a = (118 + i * 11) * D, [x, z] = C(k), n = v3(Math.sin(a), 0, -Math.cos(a)); if (Math.abs(a - 174 * D) > .42 || k) K.letters(t, { at: v3(x + n.x * r, SY + 7.2 + k * 11, z + n.z * r), yaw: face(n.x, n.z), size: 2, color: SHOPS[i % 7], mode: 'lit', glow: 2.4, back: 0x1a1218 }); });

    // The names over the ways in.

    for (const [b, k] of [[262, 0], [174, 0], [350, 0]]) {
      const n = v3(Math.sin(b * D), 0, -Math.cos(b * D));
      bent(K, 164.4, 165.6, b * D - .37, b * D + .37, SY + 12, SY + 36, 16, { off: [SX, SZ], color: 0x2a1a30, gloss: .5 });
      K.letters('STARSCAPE', { at: v3(SX + n.x * 166, SY + 24, SZ + n.z * 166), yaw: face(n.x, n.z), size: 15, color: 0xfff2d0, mode: 'lit', glow: 2.4, around: 166, track: .16 });
      K.letters('DUTY FREE', { at: v3(SX + n.x * 158, SY + 4, SZ + n.z * 158).add(v3(n.x * 12, 0, n.z * 12)), yaw: face(n.x, n.z), size: 3, color: PINK, mode: 'lit' });
    }

    // NBN's walls: four on pylons at the plaza's edge, two bent ones higher up.

    for (const [b, w, h, y, r] of [[222, 62, 35, 32, 208], [300, 62, 35, 32, 208], [150, 62, 35, 32, 208], [345, 54, 32, 30, 212], [262, 44, 25, 78, 118], [196, 48, 27, 80, 108], [150, 40, 23, 80, 104]]) {
      const n = v3(Math.sin(b * D), 0, -Math.cos(b * D)), p = v3(SX + n.x * r, SY + y, SZ + n.z * r), yaw = face(n.x, n.z), t = v3(n.z, 0, -n.x);
      screen(p, w, h, yaw);
      for (const e of [-1, 1]) K.beam(p.clone().addScaledVector(t, e * w * .4).addScaledVector(n, -2.6).setY(SY - 1), p.clone().addScaledVector(t, e * w * .4).addScaledVector(n, -2.6).setY(p.y + h / 2), 1.6, 1.6, { color: HUE.iron });
      K.letters('NBN', { at: p.clone().addScaledVector(t, -w * .38).add(v3(0, h * .5 + 4.6, 0)), yaw, size: 5, color: HUE.nbn, mode: 'lit', glow: 2.6 });
      K.pool(p.x + n.x * 24, p.z + n.z * 24, 60, .55, [1, .82, .3]);
    }
    ring(10, a => K.pool(SX + Math.sin(a) * 180, SZ - Math.cos(a) * 180, 60, .7, [1, .72, .6]));
    for (let i = 0; i < 70; i++) { const a = rnd() * TAU, r = 168 + rnd() * 22; figure(mall, SX + Math.sin(a) * r, SY + .7, SZ - Math.cos(a) * r, [0xd94f8a, 0x4f9ad9, HUE.chalk, 0xe0a52c][i % 4]); }
    ring(28, a => { const x = SX + Math.sin(a) * 187, z = SZ - Math.cos(a) * 187; mall.box(x, SY, z, .3, 6, .3, { color: HUE.iron }).box(x, SY + 6, z, 2.4, .4, .8, { yaw: a, color: 0xffe0ae, glow: 2 }).box(SX + Math.sin(a + .1) * 178, SY + .6, SZ - Math.cos(a + .1) * 178, 5, .7, 1.6, { yaw: a, color: 0x4a4844 }); });
    await K.rest();
    for (let i = 0; i < 26; i++) { const a = rnd() * TAU, b = a + (rnd() - .5) * .9, r = 172 + rnd() * 14; hikes.push({ a: v3(SX + Math.sin(a) * r, SY + .7, SZ - Math.cos(a) * r), b: v3(SX + Math.sin(b) * r, SY + .7, SZ - Math.cos(b) * r), sp: 1.1, ph: rnd() * 2 }); }
    pipe([G(88, 286), G(86, 500)], 8, { rib: 24, windows: 1.6, nodes: false });
  }

  // ---------- the clone hanamachi ----------

  // A lane of tea houses under a long glass vault, hung with lanterns.

  const HA = G(139, 700), HYAW = 62 * D, HL = 190, lane = local(HA, 520);

  // The two locks stand beside the gate, one on each side of the forecourt.

  const beside = e => [HA[0] + Math.cos(HYAW) * e * 40 - Math.sin(HYAW) * (HL / 2 + 6), HA[1] + Math.sin(HYAW) * e * 40 + Math.cos(HYAW) * (HL / 2 + 6)], GATE = beside(1);
  {
    const LANTERNS = Array.from({ length: 14 }, (_, i) => [0, 11, -HL / 2 + 7 + i * 13.5, .5, 15]).concat(Array.from({ length: 20 }, (_, i) => [i % 2 ? 24 : -24, 27, -HL / 2 + 4 + i * 9.5, .3, 16]));
    const RED = 0xff4a34, CREAM = 0xffd49a, WOOD = 0x4c2c1e, TILE = 0x4d5262, R = 40;
    const panel = [], lace = [];
    const m = frame(K, HA[0], HA[1], HYAW, S => {
      const n0 = S.parts.length;
      S.box(0, -1.4, 0, 78, 2.2, HL + 8, { color: 0x4c4842 }).box(0, -1.4, HL / 2 + 17, 60, 2.2, 26, { color: 0x4c4842 }).box(0, .9, 0, 11, .25, HL, { color: 0x6a5e52, gloss: .5, glow: .07 });
      for (const e of [-1, 1]) for (let i = 0; i < 11; i++) {
        const z = -HL / 2 + 13 + i * 16.4, w = 14.4, x = e * 15.5, tall = i % 4 === 1, h = tall ? 12.6 : 9, open = rnd() < .8;
        S.box(x, .9, z, 13, h, w, { color: i % 3 ? WOOD : 0x6a4632 });
        for (let f = 0; f < (tall ? 3 : 2); f++) {
          panel.push([x - e * 6.55, 1.5 + f * 4.1, z, w * .88, 3.3, -e, open || f]);
          for (let j = -6; j <= 6; j++) lace.push([x - e * 6.85, 1.5 + f * 4.1, z + j * w * .07, .16, 3.4, .16]);
          for (const h of [1.5, 2.6, 3.7, 4.7]) lace.push([x - e * 6.85, h + f * 4.1, z, .16, .14, w * .9]);
          S.box(x - e * 8.2, 5.1 + f * 4.1, z, 3.6, .4, w + .8, { color: TILE, gloss: .4 });
        }

        // A tiled gable roof with turned-up eaves, along the lane.

        for (const k of [-1, 1]) S.beam(v3(x + k * 9, h + .8, z), v3(x, h + 5.6, z), w + 1.4, .7, { color: TILE, gloss: .45 }), S.beam(v3(x + k * 11.2, h + 1, z), v3(x + k * 8.6, h + .9, z), w + 1.6, .6, { color: TILE, gloss: .45 });
        S.box(x, h + 5.2, z, 1.2, 1, w + 2, { color: 0x24252b });
        for (const j of [-.34, 0, .34]) S.add(oct(1, 1).scale(.85, 1.15, .85), { color: j ? RED : CREAM, glow: 1.7, at: [x - e * 9.6, 4.2, z + j * w] });
      }

      for (let j = n0; j < S.parts.length; j++) flood(S.parts[j], LANTERNS);

      // Lantern strings cross the lane.

      for (let i = 0; i < 24; i++) { const z = -HL / 2 + 6 + i * 7.8; for (let j = -3; j <= 3; j++) S.add(new THREE.CylinderGeometry(.62, .62, 1.7, 7), { color: (i + j) % 3 ? RED : CREAM, glow: 2, at: [j * 2.9, 12.8 + j * j * .32, z] }); S.bar(v3(-9, 16.4, z), v3(9, 16.4, z), .08, { seg: 3, color: WOOD }); }

      // The theater at the far end: three roofs over a lit stage.

      const tz = -HL / 2 - 24;
      S.drum(0, -1.4, tz, 40, 39, 2.4, { seg: 8, color: CRETE, kind: 4 });
      for (let k = 0; k < 3; k++) {
        const w = 40 - k * 10, y = 1 + k * 11;
        S.box(0, y, tz, w, 8, w * .8, { color: k ? WOOD : 0x7a2a20 }).box(0, y + 1.4, tz + w * .4 + .15, w * .86, 5.4, .3, { color: 0x2a1812, glow: .2 });
        panel.push([0, y + 1.5, tz + w * .4 + .4, w * .84, 5.2, 0, 2]);
        S.box(-w / 2 - .25, y + 1.4, tz, .5, 5, w * .6, { color: CREAM, glow: .7 }).box(w / 2 + .25, y + 1.4, tz, .5, 5, w * .6, { color: CREAM, glow: .7 });
        S.add(new THREE.CylinderGeometry(w * .3, w * .86, 5.4, 4, 1).rotateY(Math.PI / 4).scale(1, 1, .84), { color: TILE, gloss: .5, at: [0, y + 10.4, tz] });
        S.add(new THREE.CylinderGeometry(w * .875, w * .875, .5, 4, 1, true).rotateY(Math.PI / 4).scale(1, 1, .84), { color: RED, glow: 1.5, at: [0, y + 7.7, tz] });
        for (const a of [-1, 1]) for (const b of [-1, 1]) S.add(oct(1.3, 0), { color: RED, glow: 2.2, at: [a * w * .6, y + 6, tz + b * w * .5] });
      }
      S.bar(v3(0, 38, tz), v3(0, 52, tz), .5, { r1: .1, color: 0xd9a441, glow: .5 });

      // The gate on the public side.

      const gz = HL / 2 + 8;
      for (const e of [-1, 1]) S.bar(v3(e * 11, 0, gz), v3(e * 10.4, 17, gz), 1.1, { color: 0xb5301f, glow: .25, seg: 10 });
      S.box(0, 16.6, gz, 32, 1.7, 2.4, { color: 0xb5301f, glow: .25 }).box(0, 18.5, gz, 36, 1.2, 3.4, { color: TILE });
      for (let i = 0; i < 9; i++) S.add(oct(1.3, 1).scale(.8, 1.2, .8), { color: i % 2 ? RED : CREAM, glow: 2, at: [-13 + i * 3.25, 14.4, gz + .6] });

      // The vault's ribs.

      for (let i = 0; i <= 14; i++) { const z = -HL / 2 + i / 14 * HL; for (let j = 0; j < 12; j++) { const a = j / 12 * Math.PI, b = (j + 1) / 12 * Math.PI; S.beam(v3(Math.cos(a) * R, Math.sin(a) * R * .8, z), v3(Math.cos(b) * R, Math.sin(b) * R * .8, z), .6, .6, { color: HUE.rib, kind: 6, glow: .35 }); } }
      for (const j of [2, 4, 6, 8, 10]) { const a = j / 12 * Math.PI; S.beam(v3(Math.cos(a) * R, Math.sin(a) * R * .8, -HL / 2), v3(Math.cos(a) * R, Math.sin(a) * R * .8, HL / 2), .45, .45, { color: HUE.rib, kind: 6, glow: .35 }); }
    });
    await K.rest();
    pane(new THREE.CylinderGeometry(R, R, HL, 24, 6, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).scale(1, .8, 1), 0, 1, null, new THREE.Matrix4().makeRotationY(-HYAW).setPosition(HA[0], at(...HA), HA[1]));
    for (const [x, y, z, w, h, e, on] of panel) { if (!on) continue; const p = m(v3(x, y, z)); roomy(7, p.x, p.y, p.z, w, h, HYAW - e * Math.PI / 2, on === 2 ? 500 : Math.floor(rnd() * 400)); }
    await frame(lane, HA[0], HA[1], HYAW, async S => {
      const n0 = S.parts.length;
      for (const [x, y, z, w, h, d] of lace) S.box(x, y, z, w, h, d, { color: WOOD });

      // At each door: a split curtain, a step, a bench, a sign on a post, sake casks or a potted pine.

      for (const e of [-1, 1]) for (let i = 0; i < 11; i++) {
        await K.rest();
        const z = -HL / 2 + 13 + i * 16.4, x = e * 8.2, hue = [0x8a2430, 0x274a78, 0x3a6a4a, 0x8a5a24][(i + (e > 0 ? 2 : 0)) % 4];
        S.box(e * 8.2, .9, z + 3.6, 1.6, .5, 4.4, { color: 0x6d6a64 }).box(e * 8.35, 1.3, z + 3.6, .3, 3.2, 3.8, { color: 0xffcf90, glow: .9 });
        for (const k of [-1.35, 0, 1.35]) S.box(x - e * .25, 2.7, z + 3.6 + k, .1, 1.9, 1.2, { color: hue, glow: .35 }).box(x - e * .34, 3.4, z + 3.6 + k, .1, .6, .6, { color: 0xf0e6d0, glow: .5 });
        S.box(e * 7.6, 1, z - 3.4, .9, .5, 4.2, { color: 0x7a2a20 });
        S.box(e * 7, .9, z + 7.4, .25, 3.6, .25, { color: WOOD }).box(e * 6.6, 2.6, z + 7.4, .9, 2.4, .5, { color: i % 2 ? 0xffd49a : 0xff8a6a, glow: 1.1 });
        for (let j = 0; j < 3; j++) i % 2 ? S.drum(e * 7.9, .9 + (j === 2 ? 1 : 0), z - 6.2 + (j === 2 ? .5 : j), .5, .5, 1, { seg: 8, color: 0xc9b48c }) : S.add(ico(.8 - j * .15, 0).scale(1, .5, 1), { color: 0x3f6a34, glow: .12, at: [e * 7.9 + j * .3, 1.9 + j * .7, z - 6 + j * .2] });
        for (let j = 0; j < 9; j++) S.beam(v3(e * 15.5 + (e * -1) * (1 + j), 0, 0).setY(13.05 - j * .53 + (i % 4 === 1 ? 3.6 : 0)).add(v3(0, 1.4 - .1, z - 7.6)), v3(e * 15.5 + (e * -1) * (1 + j), 13.05 - j * .53 + (i % 4 === 1 ? 3.6 : 0) + 1.3, z + 7.6), .16, .2, { color: 0x3a3f4c });
      }

      // The end walls by the gate have round windows, casks and tall banners.

      for (const e of [-1, 1]) {
        const z = -HL / 2 + 13 + 10 * 16.4 + 7.3;
        S.bar(v3(e * 16, 5.8, z), v3(e * 16, 5.8, z + .2), 2.6, { seg: 24, open: false, color: 0xffcf90, glow: .9 }).add(new THREE.TorusGeometry(2.6, .28, 5, 24), { color: WOOD, at: [e * 16, 5.8, z + .3] });
        for (const k of [-1.3, 0, 1.3]) S.box(e * 16 + k, 3.4, z + .2, .16, 4.8, .2, { color: WOOD }).box(e * 16, 5.7 + k, z + .2, 5, .16, .2, { color: WOOD });
        for (const k of [-5, 5]) S.box(e * 16 + k, 2, z + 1, 1.3, 6.4, .12, { color: k > 0 ? 0x8a2430 : 0x274a78, glow: .7 }).box(e * 16 + k, 8.4, z + 1, 1.8, .16, .16, { color: WOOD });
        for (let j = 0; j < 6; j++) S.drum(e * 16 - 2.4 + (j % 3) * 1.6, .9 + (j > 2 ? 1.3 : 0), z + 1.6, .75, .75, 1.25, { seg: 9, color: 0xc9b48c, glow: .1 });
      }

      // The lanterns get rims, ribs and tassels.

      await K.rest();
      for (let i = 0; i < 24; i++) for (let j = -3; j <= 3; j++) { const x = j * 2.9, y = 12.8 + j * j * .32, z = -HL / 2 + 6 + i * 7.8; for (const h of [-.95, .85]) S.drum(x, y + h, z, .46, .46, .14, { seg: 7, color: 0x1c1210 }); for (const h of [-.45, 0, .42]) S.add(new THREE.CylinderGeometry(.68, .68, .07, 7, 1, true), { color: 0x7a1c14, glow: .4, at: [x, y + h, z] }); S.box(x, y - 1.7, z, .08, .75, .08, { color: 0xd9a441, glow: .5 }).box(x, y + .9, z, .06, 16.4 - y - .9, .06, { color: WOOD }); }

      // Cherry trees in tubs: forked branches under a cloud of small blossoms, and petals on the paving.

      for (let i = 0; i < 9; i++) {
        await K.rest();
        const z = -HL / 2 + 22 + i * 18.4, x = i % 2 ? 4.4 : -4.4, top = v3(x * .92, 5, z);
        S.drum(x, 1, z, 1.2, 1.4, 1, { seg: 8, color: HUE.basalt }).add(new THREE.CylinderGeometry(1.42, 1.42, .16, 8, 1, true), { color: 0xffd49a, glow: 1.2, at: [x, 1.2, z] }).bar(v3(x, 1.6, z), top, .3, { r1: .2, seg: 6, color: 0x3a2a24 });
        for (let b = 0; b < 6; b++) {
          const a = b * 1.05 + i, tip = v3(top.x + Math.cos(a) * (1.8 + rnd()), 7.2 + rnd() * 1.6, z + Math.sin(a) * (2.2 + rnd()));
          S.bar(top, tip, .16, { r1: .05, seg: 4, color: 0x3a2a24 });
          for (let c_ = 0; c_ < 14; c_++) S.add(oct(.24 + rnd() * .26, 0).rotateX(rnd() * 3).rotateY(rnd() * 3), { color: [0xffb7cf, 0xff9dbd, 0xffd6e2][c_ % 3], glow: .5, at: [tip.x + (rnd() - .5) * 2.4, tip.y + (rnd() - .4) * 1.5, tip.z + (rnd() - .5) * 2.4] });
        }
        for (let j = 0; j < 26; j++) S.box(x + (rnd() - .5) * 6, 1.16, z + (rnd() - .5) * 7, .2, .03, .26, { yaw: rnd() * 3, color: 0xffb7cf, glow: .5 });
      }

      // Gardens behind the houses: raked gravel, moss, stones, stone lamps, a pond and its bridge.

      for (const e of [-1, 1]) {
        S.box(e * 30.6, .8, 0, 14, .2, HL - 4, { color: 0x8a8578, glow: .1 });
        for (let j = -5; j <= 5; j++) S.box(e * 30.6 + j * 1.2, 1, 0, .22, .07, HL - 6, { color: 0x5f5b52 });
        for (let i = 0; i < 9; i++) {
          const z = -HL / 2 + 12 + i * 20.4, x = e * (29 + (i % 3) * 2);
          S.add(new THREE.CylinderGeometry(4.6, 5, .5, 14).scale(1, 1, 1.5), { color: 0x3f5a2c, glow: .14, at: [x, 1.2, z] });
          for (let j = 0; j < 3; j++) S.add(ico(1.1 - j * .25, 0).scale(1, .8, 1.2), { color: 0x6d6a64, at: [x - 2 + j * 1.9, 1.7, z + 3 - j * 2.2] });
          if (i % 3 === 1) S.add(new THREE.CylinderGeometry(3.4, 3.4, .1, 18).scale(1, 1, 1.7), { color: 0x1f4f5e, gloss: 1, glow: .3, at: [x, 1.52, z] }).beam(v3(x - 4.6, 1.7, z), v3(x, 2.7, z), 2, .25, { color: 0xb5301f, glow: .3 }).beam(v3(x, 2.7, z), v3(x + 4.6, 1.7, z), 2, .25, { color: 0xb5301f, glow: .3 });
          else { S.bar(v3(x, 1.2, z), v3(x + .8, 4.4, z), .22, { seg: 5, color: 0x3a2a24 }); for (let j = 0; j < 8; j++) S.add(oct(.8 + rnd() * .5, 0).scale(1.4, .6, 1.4), { color: i % 3 ? 0xc8482c : 0x46742f, glow: .22, at: [x + .8 + (rnd() - .5) * 3.6, 4.4 + rnd() * 1.6, z + (rnd() - .5) * 3.6] }); }
          S.box(x - e * 4.6, 1, z + 8, .8, 1.5, .8, { color: 0x77736b }).box(x - e * 4.6, 2.5, z + 8, .9, .8, .9, { color: 0xffd49a, glow: 1.7 }).add(new THREE.ConeGeometry(1.1, .7, 4), { color: 0x77736b, at: [x - e * 4.6, 3.7, z + 8] });
        }
      }

      // The stage in front of the theater, with its footlights and musicians.

      const tz = -HL / 2 - 24;
      S.box(0, .9, tz + 20.6, 26, 1.3, 8, { color: 0x7a4a2c, gloss: .5, glow: .15 }).box(0, 1.6, tz + 24.7, 26, .3, .2, { color: 0xffe0ae, glow: 2 });
      for (const e of [-1, 1]) { S.box(e * 11.6, 2.2, tz + 20, 1, 6.4, 5, { color: 0x8a2430, glow: .3 }); for (let j = 0; j < 2; j++) figure(S, e * (8.6 - j * 1.6), 2.2, tz + 18, 0x3a3f5c, { suit: false, yaw: 0, stride: 0 }); }

      // The forecourt: lamps, rickshaws and people who have not made up their minds.

      for (const e of [-1, 1]) for (let j = 0; j < 3; j++) { const z = HL / 2 + 8 + j * 8; S.box(e * 17, .8, z, .9, 3.4, .9, { color: 0x77736b }).box(e * 17, 4.2, z, 1.3, 1.6, 1.3, { color: 0xffb070, glow: 1.6 }).add(new THREE.ConeGeometry(1.6, .9, 4), { color: TILE, at: [e * 17, 6.2, z] }); }
      for (let j = 0; j < 3; j++) { const x = 21 + j * 2.2, z = HL / 2 + 14 + j * 2; for (const e of [-.7, .7]) S.add(new THREE.TorusGeometry(.8, .09, 4, 12).rotateY(Math.PI / 2), { color: 0x1c1c1e, at: [x + e, 1.7, z] }); S.box(x, 1.7, z, 1.1, .8, 1.2, { color: 0x8a2430, glow: .2 }).beam(v3(x, 2.4, z - .6), v3(x, 3.4, z + .3), 1.3, .12, { color: 0x1c1210 }); }
      for (let i = 0; i < 40; i++) figure(S, (rnd() - .5) * 11, i % 5 ? 1.15 : .82, i % 5 ? (rnd() - .5) * HL * .95 : HL / 2 + 6 + rnd() * 20, [0xd94f6a, 0x4a5fa8, 0xd8d3c4, 0x3a3a44, 0xe0a52c][i % 5], { suit: false });
      for (let j = n0; j < S.parts.length; j++, j % 16 || await K.rest()) flood(S.parts[j], LANTERNS.map(([x, y, z, k, r]) => [x, y, z, k * .7, r]));
    });
    await K.rest();
    const g = m(v3(0, 22.4, HL / 2 + 10)), stroll = (a, b, z0, z1, sp) => walks.push({ a: m(v3(a, 1.15, z0)), b: m(v3(b, 1.15, z1)), sp, ph: rnd() * 2 });
    for (let i = 0; i < 46; i++) stroll((rnd() - .5) * 9, (rnd() - .5) * 9, (rnd() - .5) * HL * .95, (rnd() - .5) * HL * .95, .8 + rnd() * .5);
    for (let i = 0; i < 5; i++) walks.push({ a: m(v3(-7 + i * 3.5, 2.2, -HL / 2 - 2.6 - (i % 2) * 1.6)), ph: i * .4, spin: 1.1, k: 1.15 });
    K.letters('茶店', { at: g, yaw: HYAW, size: 3.6, color: 0xffb04a, mode: 'lit', glow: 2.4, back: 0x1c1210 });
    for (let i = 0; i < 6; i++) { const p = m(v3(0, 0, -HL / 2 + i * HL / 5)); K.pool(p.x, p.z, 62, .4, [1, .36, .2]); }
    { const p = m(v3(0, 0, -HL / 2 - 24)); K.pool(p.x, p.z, 80, .8, [1, .4, .22]); K.pool(...beside(0), 50, .35, [1, .5, .3]);
      pipe([beside(-1), G(121, 552)], 5, { rib: 24, windows: 1.4, nodes: false });
      for (const e of [-1, 1]) { const [bx, bz] = beside(e), [cx, cz] = beside(e * .52); K.dome(bx, bz, 9, { type: 'hex', h: .5, color: CRETE, collar: 5, ring: 1.4, ringColor: 0xff8a5a, win: .8, yaw: HYAW }); pipe([[bx, bz], [cx, cz]], 3.4, { rib: 6, windows: 1.4, nodes: false }); } }
  }

  // ---------- the Flying Saucer Diner ----------

  const [FX, FZ] = G(117, 930), FY = at(FX, FZ);
  const tilt = new THREE.Matrix4().makeRotationZ(-.07).setPosition(FX, FY + 15, FZ);
  {
    const n = K.parts.length;
    lighted(K, [[0, -14, 22, .8, 26], [19, -14, -11, .8, 26], [-19, -14, -11, .8, 26], [34, 26, 26, .7, 34], [-34, 26, 26, .7, 34], [0, 26, -40, .6, 34]], S => {
      lathe(S, [[4, -5.4], [12, -4.6], [30, -.9], [33, .4], [30, 1.8], [17, 5], [13, 5.6]], 48, { color: 0xc9cdd2, gloss: .8, kind: 2 });
      lathe(S, [[13, 5.4], [12.8, 9.4]], 32, { color: 0x9affd0, glow: .8, gloss: .6 });
      lathe(S, [[13.8, 9.4], [12, 12.4], [6, 15.2], [.01, 16]], 32, { color: 0xc9cdd2, gloss: .8, kind: 2 });
      lathe(S, [[26.6, .4], [21, 3.2]].map(([r, h]) => [r, h + .75]), 48, { color: WARM, glow: .9 });
      ring(24, a => S.beam(v3(Math.sin(a) * 26.8, 1.3, Math.cos(a) * 26.8), v3(Math.sin(a) * 20.8, 4.2, Math.cos(a) * 20.8), .5, .5, { color: 0xc9cdd2, gloss: .8 }));
      S.bar(v3(0, 15.6, 0), v3(0, 24, 0), .3, { r1: .15, seg: 5 }).add(ico(1.3, 1), { color: 0x7dff9a, glow: 2.4, at: [0, 24.6, 0] });
      lathe(S, [[3.6, -5.8], [6.4, -14.6]], 20, { color: 0x9affd0, glow: .7 });
    });
    for (let j = n; j < K.parts.length; j++) K.parts[j].applyMatrix4(tilt);
    ring(3, a => { const x = Math.sin(a + .5), z = Math.cos(a + .5); K.bar(v3(FX + x * 17, FY + 12, FZ + z * 17), v3(FX + x * 27, FY + .4, FZ + z * 27), .9, { r1: .6, color: 0xc9cdd2, gloss: .8, seg: 8 }).drum(FX + x * 27, FY - .6, FZ + z * 27, 3.6, 2.6, 1.4, { seg: 12, color: HUE.red, gloss: .5 }); });
    K.drum(FX, FY - 1.4, FZ, 62, 61, 1.9, { seg: 40, color: 0x57544f, gloss: .2 });

    // The sign: a boomerang pylon, an arrow of bulbs and a small green visitor on top.

    const sx = FX - 46, sz = FZ + 26, up = h => v3(sx, FY + h, sz);
    K.beam(up(-1).add(v3(-4, 0, -2.6)), up(30).add(v3(7, 0, -2.6)), 3, 2.6, { color: HUE.red, gloss: .6 }).beam(up(-1).add(v3(9, 0, -2.6)), up(17).add(v3(1, 0, -2.6)), 2.2, 2, { color: HUE.chalk, gloss: .5 });
    K.box(sx + 4, FY + 20, sz, 46, 9.4, 1.6, { color: 0x14322e, gloss: .5 }).box(sx + 2, FY + 11.4, sz, 27, 7, 1.6, { color: 0x3b1420, gloss: .5 });
    for (let i = 0; i < 32; i++) { const k = i / 32 * 111, q = k < 46 ? [k - 23, 29.8] : k < 55.5 ? [23.4, 29.8 - (k - 46)] : k < 101.5 ? [23 - (k - 55.5), 19.6] : [-23.4, 19.6 + k - 101.5]; K.beacon(v3(sx + 4 + q[0], FY + q[1], sz + 1), i % 2 ? HUE.nbn : 0xff5a7a, { size: .6, mode: 'chase', phase: i / 8, rate: .9 }); }
    for (const [t, y, size, hue, yaw] of [['FLYING SAUCER', 24.7, 4, 0x7dffb0, 0], ['DINER', 14.9, 4.4, 0xff6a8a, 0], ['FLYING SAUCER', 24.7, 4, 0x7dffb0, Math.PI], ['DINER', 14.9, 4.4, 0xff6a8a, Math.PI]]) K.letters(t, { at: v3(sx + (size > 4.1 ? 2 : 4), FY + y, sz + (yaw ? -.85 : .85)), yaw, size, color: hue, mode: 'lit', glow: 2.6 });
    K.add(ico(2.6, 1).scale(1, 1.25, .9), { color: 0x6cf08a, glow: .8, at: [sx + 7.5, FY + 38, sz] }).drum(sx + 7.5, FY + 30, sz, .6, 1.6, 5.6, { seg: 8, color: 0x6cf08a, glow: .6 });
    for (const e of [-1, 1]) K.add(new THREE.SphereGeometry(.8, 8, 6).scale(1, 1.5, .6), { color: 0x0a0c0c, gloss: 1, at: [sx + 7.5 + e * 1.05, FY + 38.3, sz + 2.1] });

    // Hoppers drawn up like cars, and the crowd.

    for (let i = 0; i < 7; i++) { const a = 1.1 + i * .36, x = FX + Math.sin(a) * 49, z = FZ + Math.cos(a) * 49; near.add(new THREE.SphereGeometry(3, 10, 6).scale(1, .7, 1.5).rotateY(a), { color: [ORANGE, 0x4f9ad9, HUE.chalk, 0xd94f8a][i % 4], gloss: .6, at: [x, FY + 2.8, z] }).box(x, FY + 3.6, z, 3.6, 1, 3.6, { yaw: -a, color: WARM, glow: .8 }); }
    for (let i = 0; i < 16; i++) { const a = rnd() * TAU, r = 10 + rnd() * 34; figure(near, FX + Math.sin(a) * r, FY + .5, FZ + Math.cos(a) * r); }
    const dine = local([FX, FZ], 420);
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU + .13, p = v3(Math.sin(a) * 23.6, 3.1, Math.cos(a) * 23.6).applyMatrix4(tilt); if (i % 3) figure(dine, p.x, p.y - .6, p.z, [0xd94f6a, 0x4f9ad9, 0xd8d3c4][i % 3], { suit: false, yaw: Math.PI - a, k: 1.15 }); }
    ring(12, (a, i) => { const x = FX + Math.sin(a) * 57, z = FZ + Math.cos(a) * 57; dine.box(x, FY, z, .4, 5, .4, { color: 0xc9cdd2 }).add(ico(.9, 0), { color: [0xff5a7a, 0x7dffb0, 0xffd23a][i % 3], glow: 2.2, at: [x, FY + 5.6, z] }); if (i % 3 === 0) { const u = x * .85 + FX * .15, w = z * .85 + FZ * .15; dine.drum(u, FY + .5, w, 1.6, 1.6, .3, { seg: 12, color: 0xd94f6a, glow: .3 }).drum(u, FY + .5, w, .2, .2, 2.6, { seg: 5 }).drum(u, FY + 3, w, 2.4, .2, .9, { seg: 10, color: 0x7dffb0, glow: .5 }); for (const e of [-1, 1]) figure(dine, u + e * 2.3, FY + .5, w, undefined, { yaw: e * 1.57, stride: 0 }); } });
    K.pool(FX, FZ, 96, .6, [.7, 1, .8]); K.pool(sx, sz + 14, 46, .35, [1, .6, .5]);
    pipe([G(110, 768), G(116, 866)], 4, { rib: 20, windows: 1.4 });
  }

  // The rim of colored lamps that runs round the saucer.

  const wheel = K.part(S => ring(24, (a, i) => S.add(oct(1.15, 0), { color: [0xff5a7a, 0x7dffb0, HUE.nbn, 0x6ab8ff][i % 4], glow: 2.6, at: [Math.sin(a) * 33.2, .4, Math.cos(a) * 33.2] })));
  wheel.matrixAutoUpdate = false;

  // ---------- public pads and the freight raft ----------

  const PADS = [[181, 630, 46, 'emerald'], [158, 760, 40, 'white'], [186, 780, 40, 'white'], [24, 702, 46, 'emerald'], [354, 760, 38, 'white'], [342, 640, 44, 'white'], [40, 660, 42, 'white'], [64, 760, 36, 'emerald']];
  PADS.forEach(([b, r, q, light], i) => {
    const [x, z] = G(b, r), y = K.pad(x, z, q, { light, h: 1.6, mark: i % 3 ? 'ring' : 'cross', color: 0x6b6862, paint: 0xf0b92a });
    K.letters(`0${i + 1}`, { at: v3(x, y + .16, z), yaw: 0, size: q * .34, color: 0xf0b92a, flat: true });
    K.pool(x, z, q * 1.9, .5, [1, .88, .68]);
    if (![0, 1, 3, 4, 6].includes(i)) stand(x, y, z, i * 1.3);
    const [ex, ez] = G(b, r - q - 14), e = v3(ex, 0, ez);
    K.box(e.x, at(e.x, e.z) - .5, e.z, 13, 8, 9, { yaw: b * D, color: CRETE, kind: 4, win: 1.2 }).box(e.x, at(e.x, e.z) + 7.4, e.z, 14, .7, 10, { yaw: b * D, color: ORANGE });
    if (r < 700) road([G(b, r - q - 22), G(b, 350)], 14);
  });

  {
    const [x, z] = G(268, 700), yaw = 22 * D, HUES = [0xe0a52c, 0x3f7fc4, 0xd8502c, 0x3f9a5a, 0xc9c4b8, 0xc9c4b8, 0x8a8f94], y = at(x, z);
    lighted(K, [[x + 30, y + 26, z + 40, .5, 60], [x - 40, y + 26, z - 30, .5, 60]], () => frame(K, x, z, yaw, S => {
      S.box(0, -2, 0, 150, 6, 96, { color: CRETE, kind: 4 }).box(0, 3.9, 0, 146, .5, 92, { color: 0x8d8a83 });
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const px = -60 + i * 24, pz = -34 + j * 22; if (rnd() < .15) continue; const n = 1 + Math.floor(rnd() * 3); for (let k = 0; k < n; k++) S.box(px, 4.5 + k * 4.6, pz, 18, 4.4, 7, { color: HUES[Math.floor(rnd() * 7)], kind: 2, gloss: .3 }); }
      for (const e of [-1, 1]) { for (const w of [-52, 52]) S.beam(v3(e * 44, 4, w), v3(e * 44, 34, w), 2, 2, { color: ORANGE }); S.beam(v3(e * 44, 34, -56), v3(e * 44, 34, 56), 2.4, 3, { color: ORANGE }).box(e * 44, 28, e * 18, 6, 5, 6, { color: SHEET, win: 1 }); }

      // Eight domed holds in two rows, as in the art.

      S.box(0, -2, 78, 110, 9, 44, { color: CRETE, kind: 4, win: .5 });
      for (let i = 0; i < 4; i++) for (const w of [-1, 1]) S.add(new THREE.SphereGeometry(9, 14, 5, 0, TAU, 0, Math.PI / 2).scale(1, .7, 1), { color: CRETE, kind: 4, at: [-39 + i * 26, 6.8, 78 + w * 10] });
    }));
    K.pool(x, z, 130, .6, [1, .84, .6]);
    pipe([G(268, 286), G(268, 620)], 5, { rib: 28, windows: false });
  }

  // ---------- strings of hexagonal domes, out to the rim ----------

  // Each string: the hotel's bearing at its end. Domes sit along it, some with a smaller one beside them. No dome stands
  // under the ferry's way in or on a site above.

  const HOTELS = [[346, 'hilton'], [17, 'madre'], [48, 'saucer'], [77, 'fan'], [101, 'dome'], [146, 'fan'], [172, 'saucer'], [257, 'dome'], [277, 'fan'], [318, 'saucer']];
  const [QX, QZ] = G(266, 1110);
  const KEEP = [[...G(346, 1800), 130], [...G(16, 1800), 130], [SX, SZ, 215], [HA[0], HA[1], 165], [FX, FZ, 85], [TX, TZ, 90], [QX, QZ, 300], [...G(300, 700), 115], [...G(268, 700), 120], ...PADS.map(([b, r, q]) => [...G(b, r), q + 20]), ...BUDS.map(b => [b.x, b.z, 90])], domes = [];
  const freeAt = (x, z, r) => { const du = (x - port[0]) * c + (z - port[1]) * s, dv = -(x - port[0]) * s + (z - port[1]) * c; return !(dv > -170 && dv < 1500 && Math.abs(du) < 330 + r) && Math.hypot(x - X, z - Z) > 560 + r && KEEP.every(([a, b, q]) => Math.hypot(x - a, z - b) > q + r) && domes.every(d => Math.hypot(x - d.x, z - d.z) > r + d.r + 14); };
  // plush: -1 poor, 0 plain, 2 park under glass, 3 clinic, 4 warehouse, 5 club, 6 not finished, 7 the team's stadium.

  const TINTS = [WARM, 0xffd9a0, 0xffb0c8, COOL, 0xffa860, 0xb8f0d8, 0xffc27a, 0xff9a50, 0xff9a50, 0xd8c8ff], CLUBS = ['CLUB 1/6', 'ECLIPSE', 'LOW G', 'APOGEE'];
  let tint = WARM, club = 0;
  function hexDome(x, z, r, plush = 0) {
    if (!freeAt(x, z, r)) return null;
    const e = [0, 1, 2, 3, 4, 5].map(i => at(x + Math.cos(i * 1.047) * r, z + Math.sin(i * 1.047) * r)), y = Math.max(...e) - .4, low = Math.min(...e), yaw = rnd() * 1.05;
    if (y - low > 2) K.drum(x, low - 3, z, r * 1.2, r * 1.1, y - low + 3.4, { seg: 6, color: CRETE, kind: 4, win: y - low > 8 ? .8 : 0 });
    const d = { x, z, r };
    domes.push(d);
    if (plush === 2) { const g = K.glass(x, z, r, { y, h: .5, ribs: 12, rings: 1, tint: 0xffd09a, glow: .9 }); garden(x, z, r * .86, g.y, 14); K.pool(x, z, r * 2, .5, [1, .8, .55]); return d; }
    yard(x, z, r, plush);
    if (plush === 6) {
      K.frame(x, z, r, { y, ribs: 12, rings: 5, done: .62, color: 0xb08a4a, px: 0, w: .5 });
      K.drum(x, y, z, r * .96, r * .96, 1.6, { seg: 6, color: 0x5d5b57 }).drum(x, y + 1.6, z, r * .4, r * .4, r * .3, { seg: 6, color: 0x6d6a64, win: .8 });
      K.lattice(v3(x + r * .5, y, z), v3(x + r * .5, y + r * 1.3, z), { w: 2.4, r: .22, color: ORANGE, px: 0 }); K.lattice(v3(x + r * .8, y + r * 1.25, z + 4), v3(x - r * .6, y + r * 1.3, z - 12), { w: 2, r: .18, color: ORANGE, px: 0 });
      K.pool(x, z, r * 1.8, .6, [1, .9, .7]);
      return d;
    }
    if (plush === 7) {
      // An open bowl with a lit pitch, four light masts and the crowd's colors. INVENTED shape.

      shell(K, [[r * 1.08, 0], [r * 1.14, r * .3], [r * 1.02, r * .36], [r * .98, r * .3], [r * .62, r * .06], [r * .6, 1]], 36, { color: CRETE, kind: 4, at: [x, y, z] });
      K.add(new THREE.CircleGeometry(r * .6, 36).rotateX(-Math.PI / 2), { color: 0x35722f, glow: .28, at: [x, y + 1.2, z] }).add(new THREE.RingGeometry(r * .16, r * .18, 30).rotateX(-Math.PI / 2), { color: 0xf0f0e0, glow: .8, at: [x, y + 1.4, z] }).box(x, y + 1.3, z, r * 1.1, .1, .8, { color: 0xf0f0e0, glow: .8 });
      for (let j = 0; j < 5; j++) ring(40, a => { if (rnd() < .88) { const q = r * (.68 + j * .065); K.box(x + Math.sin(a) * q, y + r * (.09 + j * .044), z - Math.cos(a) * q, q * .13, 1.5, 1.6, { yaw: a, color: rnd() < .6 ? ORANGE : [0xf0f0e0, 0x3a8cff, 0xffd23a][Math.floor(rnd() * 3)], glow: .2 + rnd() * .5 }); } });
      K.add(new THREE.CylinderGeometry(r * 1.145, r * 1.145, 1, 36, 1, true), { color: ORANGE, glow: 1.8, at: [x, y + r * .31, z] });
      for (const a of [.8, 2.36, 3.93, 5.5]) { const p = v3(x + Math.sin(a) * r * 1.2, y, z + Math.cos(a) * r * 1.2); K.bar(p, p.clone().setY(y + r * .9), .7, { r1: .4, seg: 6 }).box(p.x, y + r * .9, p.z, 9, 4, 1, { yaw: -a, color: 0xf4f8ff, glow: 3 }); }
      screen(v3(x, y + r * .56, z - r * 1.12), 34, 16, 0);
      K.letters('KAGUYA STADIUM', { at: v3(x, y + r * .17, z + r * 1.13), yaw: 0, size: 5, color: 0xffffff, mode: 'lit', glow: 2.2, around: r * 1.13 });
      K.pool(x, z, r * 2.4, .7, [.9, 1, .85]);
      return d;
    }
    const poor = plush < 0, rim = poor ? 0xff8a3a : plush === 5 ? [0xff3aa0, 0x9a5cff, 0x2ce0ff, 0x2cff8a][club % 4] : plush === 3 ? 0x7dffc0 : tint;
    const k = K.dome(x, z, r, { type: 'hex', y, yaw, poor, color: poor ? undefined : plush === 5 ? 0x4a4250 : plush === 4 ? 0x86827a : 0xaaa59b, kind: poor ? 9 : 8, collar: r * (plush === 4 ? .32 : .2), win: plush === 4 ? .3 : 1.1, ring: plush === 5 ? 2.6 : 1.3, ringColor: rim });
    const side = yaw + TAU / 12, fx_ = Math.sin(side), fz_ = Math.cos(side), front = (o, h) => v3(x + fx_ * (r * .92 + o), y + h, z + fz_ * (r * .92 + o)), fyaw = face(fx_, fz_);
    if (plush === 3) { K.box(...front(4, 0).toArray(), 12, 6, 9, { yaw: fyaw, color: CRETE, kind: 8, win: 1 }).box(...front(8.6, 6).toArray(), 13, .7, 4, { yaw: fyaw, color: 0x7dffc0, glow: .9 }).box(...front(8.8, 8.6).toArray(), 1.3, 5, .6, { yaw: fyaw, color: 0x2cff8a, glow: 2.4 }).box(...front(8.8, 10.4).toArray(), 5, 1.3, .6, { yaw: fyaw, color: 0x2cff8a, glow: 2.4 }); K.letters('CLINIC', { at: front(9, 4.6), yaw: fyaw, size: 2, color: 0xffffff, mode: 'lit' }); }
    if (plush === 4) { K.box(...front(1.4, 0).toArray(), 18, 9.4, 4, { yaw: fyaw, color: HUE.hazard, kind: 7 }).box(...front(2.6, .3).toArray(), 14, 8, 2.4, { yaw: fyaw, color: 0x6d6a64, kind: 2 }).box(...front(3.9, .3).toArray(), 13, 3.4, .3, { yaw: fyaw, color: 0xffd9a0, glow: 1.1 }).box(...front(16, -.4).toArray(), 24, 1, 26, { yaw: fyaw, color: 0x55524d }); for (let j = 0; j < 7; j++) { const p = front(9 + (j % 3) * 6, .6 + (j > 4 ? 4 : 0)); K.box(p.x + fz_ * (j % 2 ? 8 : -8), p.y, p.z - fx_ * (j % 2 ? 8 : -8), 5, 4, 5, { yaw: fyaw, color: [0xb06a34, 0x3f7fc4, 0x8f8a7c][j % 3], kind: 2 }); } K.letters(`W${++club}`, { at: front(3.8, 11.8), yaw: fyaw, size: 3.4, color: 0xf0b92a, mode: 'lit' }); }
    if (plush === 5) { K.letters(CLUBS[club++ % 4], { at: front(5, k.top - y + 4), yaw: fyaw, size: 5, color: rim, mode: 'lit', glow: 3, back: 0x18121c }); K.box(...front(3, 0).toArray(), 12, 5, 6, { yaw: fyaw, color: 0x2a242e }).box(...front(6.2, .6).toArray(), 6, 4, .4, { yaw: fyaw, color: rim, glow: 1.4 }); K.add(new THREE.CylinderGeometry(r * .13, r * .1, r * .4, 6, 1, true), { color: rim, glow: 1.1, at: [x, k.apex + r * .3, z] }); }

    // Lit arrises, a lantern on top and a lower terrace make the hexagon read at night.

    const v = (a, b) => v3(x + Math.sin(a) * r * Math.cos(b), k.top - .1 + k.H * Math.sin(b), z + Math.cos(a) * r * Math.cos(b));
    for (let i = 0; i < 6; i++) { const a = yaw + i / 6 * TAU; for (let j = 0; j < 3; j++) K.beam(v(a, j / 4 * Math.PI / 2), v(a, (j + 1) / 4 * Math.PI / 2), r * .035, r * .03, { color: poor ? 0x8a6a4a : plush === 5 ? rim : 0xffe0b4, kind: 6, glow: poor ? .35 : plush === 5 ? 1.6 : .7 }); }
    K.drum(x, k.apex - r * .06, z, r * .3, r * .24, r * .12, { seg: 6, color: HUE.iron, gloss: .4 }).drum(x, k.apex + r * .055, z, r * .22, r * .1, r * .07, { seg: 6, color: poor ? 0xffa050 : rim, glow: .9 });
    K.pool(x, z, r * 2.1, poor ? .3 : .55, poor ? [1, .6, .3] : [1, .78, .5]);
    if (rnd() < .3) K.beacon(v3(x, k.apex + r * .2, z), HUE.ruby, { size: 1, mode: 'pulse' });
    return d;
  }

  // What stands round a dome: tanks, a rover, a dish on a mast, crates and lamp posts.

  function yard(x, z, r, plush) {
    const a0 = rnd() * TAU, q = (a, o) => { const p = P(x + Math.sin(a) * (r * 1.1 + o), 0, z + Math.cos(a) * (r * 1.1 + o)); return p; }, poor = plush < 0;
    for (let j = 0; j < 4; j++) { const p = q(a0 + j * 1.6, 5); near.box(p.x, p.y - .3, p.z, .35, 6, .35, { color: HUE.iron }).box(p.x, p.y + 5.6, p.z, 1.6, .5, 1.6, { color: poor ? 0xffa050 : 0xfff0d2, glow: poor && j % 2 ? .1 : 2.2 }); }
    for (let j = 0; j < 2 + (rnd() * 2 | 0); j++) { const p = q(a0 + .5 + j * .16, 5.5); near.drum(p.x, p.y - .3, p.z, 2, 2, 6 + rnd() * 3, { seg: 9, color: [0xc9c4b8, 0x3f7fc4, 0xb06a34][j], kind: 2 }); }
    { const a = a0 + 2.1 + rnd(), p = q(a, 9); near.box(p.x, p.y + .8, p.z, 2.8, 1.7, 5.4, { yaw: -a + 1.3, color: rnd() < .5 ? ORANGE : 0xc9c4b8, kind: 2 }).box(p.x, p.y + 2.5, p.z, 2.4, 1, 2.6, { yaw: -a + 1.3, color: WARM, glow: 1.1 }); for (const e of [-1, 1]) near.box(p.x + e * 1.5, p.y, p.z, 1.2, 1.4, 4.6, { yaw: -a + 1.3, color: 0x1c1c1e }); if (rnd() < .3) { const w = q(a - .1, 7); figure(near, w.x, w.y, w.z); } }
    { const p = q(a0 + 4.2, 6); near.bar(p, p.clone().add(v3(0, 11, 0)), .25, { seg: 4 }).add(new THREE.SphereGeometry(2.4, 9, 3, 0, TAU, 0, 1.1).rotateX(-1), { color: 0xc9c4b8, at: [p.x, p.y + 11, p.z] }); }
    for (let j = 0; j < 4; j++) { const p = q(a0 + 5.1 + j * .1, 4 + (j % 2) * 3); near.box(p.x, p.y - .2, p.z, 2.4, 1.6 + rnd() * 1.4, 2.4, { yaw: a0, color: [0x8a5a3c, 0x5c6a6c, 0x8f8a7c][j % 3], kind: 2 }); }
  }
  const link = (a, b, r = 4, o = {}) => { const L = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / L, uz = (b.z - a.z) / L; if (L > a.r + b.r + 4) pipe([[a.x + ux * a.r * .9, a.z + uz * a.r * .9], [b.x - ux * b.r * .9, b.z - uz * b.r * .9]], r, { rib: 52, band: 1.2, nodes: false, ...o }); };
  const arena = [[62, 1160], [88, 1330], [32, 1200], [133, 1250], [158, 1200]].map(([b, r]) => G(b, r)).find(([x, z]) => freeAt(x, z, 66)), bowl = arena && hexDome(...arena, 66, 7);
  for (const [h, [b, kind]] of HOTELS.entries()) {
    await K.rest();
    const poor = b === 257 || b === 277;
    tint = TINTS[h];
    let last = null, bend = (rnd() - .5) * 14;
    for (let j = 0; j < 7; j++) {
      await K.rest();
      const r = 800 + j * 178, k = j / 6, [x, z] = G(b + bend * Math.sin(k * Math.PI) + (rnd() - .5) * 5, r), size = 30 + rnd() * 24 + (j === 2 ? 14 : 0), what = poor ? (j === 4 ? 6 : -1) : [0, 5, 0, 2, 0, 3, 4][(j + h * 2) % 7], d = hexDome(x, z, size, what);
      if (!d) continue;
      if (last) link(last, d); else { const hub = b === 146 ? { x: GATE[0], z: GATE[1], r: 8 } : b === 257 ? { x: QX - 120, z: QZ + 200, r: 32 } : b === 277 ? { x: QX + 40, z: QZ - 170, r: 34 } : [...BUDS.map(b => ({ x: b.x, z: b.z, r: 72 })), { x: SX, z: SZ, r: 180 }].sort((p, q) => Math.hypot(p.x - d.x, p.z - d.z) - Math.hypot(q.x - d.x, q.z - d.z))[0]; link(hub, d, 5); }
      last = d;
      for (const e of [-1, 1]) if (rnd() < .62 && r < 1600) {
        const n = hexDome(x + Math.cos(b * D) * e * (100 + rnd() * 50), z + Math.sin(b * D) * e * (100 + rnd() * 50), 18 + rnd() * 22, poor ? -1 : [0, 4, 0, 3, 5, 2, 0, 6][Math.floor(rnd() * 8)]);
        await K.rest();
        if (n) { link(d, n, 3); if (rnd() < .55) { const m = hexDome(n.x + Math.cos(b * D + e * .6) * e * 82, n.z + Math.sin(b * D + e * .6) * e * 82, 16 + rnd() * 12, poor ? -1 : 0); if (m) link(n, m, 2.6); } }
      }
    }
    const [hx, hz] = G(b, 2012);
    if (last) link(last, { x: hx, z: hz, r: 20 });
  }
  if (bowl) link(domes.filter(d => d !== bowl).sort((p, q) => Math.hypot(p.x - bowl.x, p.z - bowl.z) - Math.hypot(q.x - bowl.x, q.z - bowl.z))[0], bowl, 4);

  // ---------- the hotels on the rim ----------

  // The drive in front of a hotel: a paved apron, lamps, cars and guests with their bags. v is its middle in the frame.

  function arrivals(b, spot, yaw, v) {
    const S = local(G(b, 2020), 900), g = (u, w) => { const p = spot(u, 0, w); p.y = at(p.x, p.z); return p; };
    for (let j = -6; j < 6; j++) K.beam(g(j * 9, v - Math.abs(j + .5) ** 1.6).add(v3(0, .1, 0)), g((j + 1) * 9, v - Math.abs(j + .5) ** 1.6).add(v3(0, .1, 0)), 15, .6, { color: 0x55534f, gloss: .2 });
    for (let j = 0; j < 9; j++) { const p = g(-52 + j * 13, v - 11 - Math.abs(j - 4) ** 1.6); S.box(p.x, p.y, p.z, .4, 6, .4, { color: HUE.iron }).box(p.x, p.y + 6, p.z, 1.6, .5, 1.6, { color: 0xffe0ae, glow: 2.4 }); }
    for (let j = 0; j < 4; j++) { const p = g(-26 + j * 15, v - 2); S.box(p.x, p.y + 1, p.z, 7, 2.2, 3.2, { yaw, color: [0xc9c4b8, ORANGE, 0x4f9ad9, 0x3a3a44][j], kind: 2, gloss: .5 }).box(p.x, p.y + 3, p.z, 4.6, 1.3, 2.8, { yaw, color: WARM, glow: 1 }).box(p.x, p.y + .3, p.z, 6, 1, 3.6, { yaw, color: 0x1c1c1e }); }
    for (let j = 0; j < 16; j++) { const p = g(-24 + rnd() * 48, v + 5 + rnd() * 4); figure(S, p.x, p.y + .2, p.z); if (j % 2) S.box(p.x + 1, p.y + .2, p.z, .5, .9, .8, { color: [0x8a3a2c, 0x35506e][j % 4 >> 1] }); }
    { const p = g(0, v); K.pool(p.x, p.z, 60, .7, [1, .85, .6]); }
  }

  // Each stands on the crest and faces out, over the plain. The frame's +z points outward.

  function deck(S, r, y, z, hue = WARM) { S.drum(0, y, z, r * .92, r, 2, { seg: 32, color: CRETE, kind: 4 }).add(new THREE.CylinderGeometry(r * .8, r * .8, 5, 32, 1, true), { color: hue, glow: .8, at: [0, y + 4.6, z] }).drum(0, y + 7, z, r * .9, r * .5, 2.4, { seg: 32, color: CRETE, kind: 4 }); S.add(new THREE.CylinderGeometry(r * 1.004, r * 1.004, .6, 32, 1, true), { color: hue, glow: 1.6, at: [0, y + 1.3, z] }); }
  for (const [b, kind] of HOTELS) {
    const [x, z] = G(b, 2020), y = Math.min(at(...G(b, 2020)), at(...G(b, 2060))), yaw = face(Math.sin(b * D), -Math.cos(b * D)), poor = b === 257 || b === 277;
    const ups = [[0, 4, 90, .4, 50], [70, 4, 50, .3, 50], [-70, 4, 50, .3, 50], [70, 4, -70, .3, 50], [-70, 4, -70, .3, 50]], C = { color: poor ? HUE.patch : CRETE, kind: poor ? 5 : 4, gloss: .15 }, L = { color: poor ? 0xffa35a : WARM };
    const put = fill => { const n = K.parts.length; fill(K); for (let j = n; j < K.parts.length; j++) { flood(K.parts[j], ups); K.parts[j].applyMatrix4(turned(x, y, z, yaw)); } };
    const spot = (px, py, pz) => v3(px, py, pz).applyMatrix4(turned(x, y, z, yaw));
    for (const [u, v, r, k] of [[0, 60, 110, .6], [-60, -20, 90, .4], [60, -20, 90, .4]]) { const p = spot(u, 0, v); K.pool(p.x, p.z, r, k, [1, .78, .5]); }

    if (kind === 'hilton') {
      // Three curved blades like sails, the middle one tallest, with a glass deck held out over the plain.

      put(S => {
        for (const [q, h, z] of [[96, 5, 0], [84, 10, -4], [70, 15, -10]]) S.drum(0, -14, z, q + 2, q, h + 14 - 1, { seg: 40, ...C, win: 1.1 }).add(new THREE.CylinderGeometry(q + .5, q + .5, .7, 40, 1, true), { ...L, glow: 1.5, at: [0, h - 1.6, z] });
        ring(22, (a, i) => { const q = i % 2 ? 90 : 77, h = i % 2 ? 4 : 9; S.bar(v3(Math.sin(a) * q, h, Math.cos(a) * q - (i % 2 ? 0 : 4)), v3(Math.sin(a) * q, h + 6, Math.cos(a) * q - (i % 2 ? 0 : 4)), .3, { seg: 4, color: 0x5a4634 }).add(ico(3.4, 0), { color: 0x5f8f42, glow: .18, at: [Math.sin(a) * q, h + 7.5, Math.cos(a) * q - (i % 2 ? 0 : 4)] }); });
        // Each sail leans on a straight mast and bellies out. White ribs run up its face, rooms glow behind the slits.

        for (const [u, zz, H, W, turn, flip] of [[-26, -40, 128, 72, .5, -1], [0, -14, 182, 80, 0, 1], [40, -44, 150, 70, -.5, 1]]) {
          const n = S.parts.length, nu = 10, nv = 18, q = (i, j, o = 0) => { const h = j / nv, a = i / nu, w = W * (1 - h ** 2.1) ** .8 + 2; return v3(flip * (a * w - W * .22 + h * h * 16), h * H, -(20 * Math.sin(Math.PI * Math.min(1, h * .82 + .1)) * Math.sin(Math.PI * (a * .8 + .1))) - o); };
          const skin = (o, dir, look) => { const pos = []; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const A = q(i, j, o), B = q(i + 1, j, o), C_ = q(i + 1, j + 1, o), E = q(i, j + 1, o); for (const p of dir * flip > 0 ? [A, B, C_, A, C_, E] : [A, C_, B, A, E, C_]) pos.push(p.x, p.y, p.z); } const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); S.add(g, look); };
          skin(5, -1, { color: 0xc4bfb4, kind: 8, gloss: .3, glow: .3 });
          skin(-5, 1, { color: 0x3a332c, win: 1, gloss: .4 });
          for (let i = 0; i <= nu; i++) for (let j = 0; j < nv; j++) { const edge = i === 0 || i === nu; S.beam(q(i, j, edge ? 0 : 5.6), q(i, j + 1, edge ? 0 : 5.6), edge ? 1.8 : .9, edge ? 11.4 : 1.6, { color: edge ? CRETE : 0x8a857b, kind: edge ? 4 : 2, gloss: .3 }); if (edge) S.beam(q(i, j, 6.4), q(i, j + 1, 6.4), 1, 1, { color: 0xffe2b0, glow: 1.9 }); }
          for (let j = 1; j < nv; j++) for (let i = 0; i < nu; i++) { for (const f of [.3]) if (rnd() < .34) { const a = q(i + .16, j + f, 5.3), b_ = q(i + .84, j + f, 5.3); S.beam(a, b_, .5, 1.1, { color: rnd() < .85 ? 0xffcf90 : COOL, glow: .7 + rnd() * .8 }); } S.beam(q(i, j, -6), q(i + 1, j, -6), 2, .8, { ...C }); }
          for (let j = n; j < S.parts.length; j++) S.parts[j].applyMatrix4(new THREE.Matrix4().makeRotationY(turn).setPosition(u, 6, zz));
        }

        // The bar's deck hangs out over the plain on three struts, with a glass floor.

        S.drum(0, 13, 96, 52, 58, 2, { seg: 48, open: true, ...C }).add(new THREE.RingGeometry(44, 58, 48).rotateX(-Math.PI / 2), { color: 0x6d6a64, glow: .1, at: [0, 15, 96] }).add(new THREE.CylinderGeometry(58.3, 58.3, .7, 48, 1, true), { ...L, glow: 1.9, at: [0, 14.4, 96] });
        ring(12, a => S.beam(v3(0, 14, 96), v3(Math.sin(a) * 52, 14, 96 + Math.cos(a) * 52), .9, 1.6, { color: CRETE }));
        for (const e of [-.5, 0, .5]) S.beam(v3(Math.sin(e) * 60, -8, Math.cos(e) * 60), v3(Math.sin(e) * 44, 13, 96 + Math.cos(e) * 30), 3, 4, C);
        S.drum(0, 15, 74, 15, 15, 1.6, { seg: 30, open: true, color: 0x4a2c1c }).add(new THREE.CylinderGeometry(15.4, 15.4, .4, 30, 1, true), { color: 0xffb060, glow: 2.2, at: [0, 16.8, 74] }).drum(0, 15, 74, 5, 4, 7, { seg: 14, color: 0xffd9a0, glow: .9 }).drum(0, 22, 74, 17, 15, 1, { seg: 30, ...C });
        ring(18, a => { const x_ = Math.sin(a) * 50, z_ = 96 + Math.cos(a) * 50; S.drum(x_, 15, z_, .5, .5, 1, { seg: 6, color: 0x4a2c1c }).drum(x_, 16, z_, 1.4, 1.4, .25, { seg: 10, color: 0xf0e6d0, glow: .5 }).box(x_, 16.3, z_, .35, .5, .35, { color: 0xffb060, glow: 3 }); });

        // The way in: a lobby front, a canopy and a drive with waiting cars.

        S.box(0, -4, -90, 40, 13, 16, { color: 0x3a332c }).box(0, -3, -98.2, 34, 9, .6, { color: 0xffd9a0, glow: .9 }).box(0, 8.4, -104, 52, 1.4, 26, C).box(0, 8, -104, 44, .4, 20, { color: 0xfff0d2, glow: .8 }).box(0, 9.8, -117, 52.4, 1, .6, { ...L, glow: 1.8 });
        for (let j = -6; j <= 6; j++) S.box(j * 2.7, -3, -98.8, .4, 9, .5, { color: 0x3a332c });
        for (const e of [-1, 1]) S.bar(v3(e * 22, -6, -114), v3(e * 22, 8.6, -114), 1, { seg: 8, color: CRETE });
      });
      await K.rest();
      pane(new THREE.CircleGeometry(44, 40).rotateX(-Math.PI / 2), 1, .7, () => [.5, .5], turned(...spot(0, 14.6, 96).toArray(), yaw));
      pane(new THREE.CylinderGeometry(57, 57, 6, 48, 1, true), 0, 0, null, turned(...spot(0, 18, 96).toArray(), yaw));
      for (let i = 0; i < 20; i++) { const a = i * 1.7, r = 22 + (i * 7) % 24, p = spot(Math.sin(a) * r, 15.1, 96 + Math.cos(a) * r); walks.push(i % 3 ? { a: p, ph: i * .4, spin: .12, k: 1.3 } : { a: p, b: spot(Math.sin(a + .7) * r, 15.1, 96 + Math.cos(a + .7) * r), sp: .8, ph: i * .3, k: 1.3 }); }
      arrivals(b, spot, yaw, -128);
      const f = v3(Math.sin(b * D), 0, -Math.cos(b * D));
      K.letters('TYCHO HILTON', { at: spot(0, 30, 150), yaw, size: 7, color: 0xfff0d2, mode: 'lit', glow: 1.7 });
      K.letters('TYCHO HILTON', { at: spot(0, 13.4, -118), yaw: yaw + Math.PI, size: 6.4, color: 0xfff0d2, mode: 'lit', glow: 2.8, back: 0x1d1a18 });
      for (const e of [-1, 1]) K.beam(spot(e * 38, 14, 138), spot(e * 38, 26, 150), .9, .9, { color: HUE.iron }); K.beam(spot(-44, 24.4, 149.4), spot(44, 24.4, 149.4), 1.2, 1.2, { color: HUE.iron });
      { const p = spot(0, 0, 110); K.pool(p.x, p.z, 80, .5, [1, .85, .6]); K.beacon(spot(28, 186, -18), HUE.ruby, { size: 1.6, mode: 'pulse' }); }
    } else if (kind === 'madre') {
      // A standing crescent moon that cradles a glass ballroom.

      put(S => {
        S.drum(0, -14, 0, 70, 66, 19, { seg: 36, ...C, win: 1.2 }).drum(0, 4.4, 0, 48, 34, 8, { seg: 36, ...C, win: 1.2 });
        const R = 78, q = (r, a, o = 0) => [Math.cos(a) * r + o, Math.sin(a) * r + 88], N = 34, from = 2.02, to = TAU - .52;
        for (let i = 0; i < N; i++) {
          const a = lerp(from, to, i / N), b_ = lerp(from, to, (i + 1) / N), w = k => 3 + 34 * Math.sin(Math.PI * k) ** .9, wa = w(i / N), wb = w((i + 1) / N), d = 8 + 9 * Math.sin(Math.PI * (i + .5) / N);
          const A = q(R, a), B = q(R, b_), CC = q(R - wb, b_), E = q(R - wa, a), pos = [], quad = (...p) => { for (const j of [0, 1, 2, 0, 2, 3]) pos.push(...p[j]); };
          for (const e of [-1, 1]) quad(...(e > 0 ? [E, A, B, CC] : [CC, B, A, E]).map(p => [p[0], p[1], e * d]));
          const rim = []; const qr = (...p) => { for (const j of [0, 1, 2, 0, 2, 3]) rim.push(...p[j]); };
          qr([...A, d], [...A, -d], [...B, -d], [...B, d]); qr([...E, -d], [...E, d], [...CC, d], [...CC, -d]);
          const mk = l => { const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); g.computeVertexNormals(); return g; };
          S.add(mk(pos), { color: 0xd8cfbf, win: 1.6, gloss: .3, glow: .06 }).add(mk(rim), { ...C, glow: .1 });
          for (const e of [-1, 1]) S.beam(v3(A[0], A[1], e * (d + .3)), v3(B[0], B[1], e * (d + .3)), 1.2, 1.2, { color: 0xffd9e4, glow: 1.6 });
        }
        // Inside the ball: a lit dance floor, a chandelier of lamps and the band on its stand.

        S.drum(24, 95.4, 0, 24, 24, .5, { seg: 32, color: 0x8a5a34, glow: .45, gloss: .7 }).add(new THREE.RingGeometry(17, 18, 32).rotateX(-Math.PI / 2), { color: PINK, glow: 1.2, at: [24, 96, 0] });
        for (let j = 0; j < 4; j++) ring(6 + j * 5, a => S.add(oct(.8, 0).scale(.6, 1.4, .6), { color: 0xffe6b0, glow: 2.4, at: [24 + Math.sin(a) * (1.4 + j * 2.4), 110 + j * 1.8, Math.cos(a) * (1.4 + j * 2.4)] }));
        S.bar(v3(24, 116, 0), v3(24, 122, 0), .3, { seg: 5, color: 0xd9a441, glow: .5 }).box(24, 95.9, 17, 12, 1.6, 6, { color: 0x7a1f38, glow: .5 });
        for (let j = 0; j < 5; j++) figure(S, 19.6 + j * 2.2, 97.5, 17, 0xf0ead8, { suit: false, k: 1.4, yaw: Math.PI, stride: 0 });
        ring(12, a => { for (let j = 0; j < 8; j++) { const p = t => v3(24 + Math.sin(a) * 25.6 * Math.sin(t), 98 + 25.6 * Math.cos(t), Math.cos(a) * 25.6 * Math.sin(t)); S.beam(p(j / 8 * Math.PI), p((j + 1) / 8 * Math.PI), .6, .6, { color: CRETE, gloss: .4 }); } });
        S.drum(24, 94, 0, 34, 34, 1.6, { seg: 32, ...C }).add(new THREE.CylinderGeometry(34.2, 34.2, .7, 32, 1, true), { color: PINK, glow: 1.6, at: [24, 95, 0] }).drum(24, 12, 0, 6, 4.4, 62, { seg: 14, ...C, win: .6 });
        deck(S, 40, 10, 66, 0xffc8d8);
        S.box(0, -4, -62, 34, 12, 14, { color: 0x4a2a34 }).box(0, -3, -69.2, 28, 8.4, .6, { color: 0xffc8d8, glow: .9 }).box(0, 7.4, -76, 42, 1.2, 22, C).box(0, 7.1, -76, 36, .3, 17, { color: 0xffe0e8, glow: .8 }).box(0, 8.4, -87, 42.4, 1, .6, { color: PINK, glow: 2 });
        for (let j = -5; j <= 5; j++) S.box(j * 2.7, -3, -69.8, .4, 8.4, .5, { color: 0x4a2a34 });
        for (const e of [-1, 1]) S.bar(v3(e * 18, -8, -84), v3(e * 18, 7.6, -84), .9, { seg: 8, color: CRETE });
      });
      pane(new THREE.SphereGeometry(25, 28, 18), 1, .75, () => [.5, .5], turned(...spot(24, 98, 0).toArray(), yaw));
      for (let i = 0; i < 9; i++) { const a = i * .7, r = 4 + (i % 3) * 5.6, p = spot(24 + Math.sin(a) * r, 95.95, Math.cos(a) * r - 3), side_ = spot(24 + Math.sin(a) * r + .9, 95.95, Math.cos(a) * r - 3); walks.push({ a: p, ph: i, spin: .9, orbit: 1.6, k: 1.5 }, { a: side_, ph: i, spin: .9, orbit: 1.6, k: 1.5 }); }
      arrivals(b, spot, yaw, -98);
      K.letters('LUNAR MADRE', { at: spot(0, 27, 106), yaw, size: 9, color: 0xff9ac0, mode: 'lit', glow: 2.6 });
      for (const e of [-1, 1]) { const q = spot(e * 34, 0, 105); K.bar(v3(q.x, at(q.x, q.z) - 1, q.z), v3(q.x, y + 22, q.z), .7, { seg: 6 }); }
      K.letters('LUNAR MADRE', { at: spot(0, 12.4, -88), yaw: yaw + Math.PI, size: 6, color: 0xff9ac0, mode: 'lit', glow: 2.8, back: 0x24141c });
      { const p = spot(0, 0, 0); K.pool(p.x, p.z, 120, .5, [1, .55, .62]); K.beacon(spot(-34, 160, 0), HUE.ruby, { size: 1.6, mode: 'pulse' }); }
    } else if (kind === 'saucer') {
      // A stem with two viewing decks, the upper one wide.

      const H = 74 + (b % 3) * 14;
      put(S => {
        S.drum(0, -14, 0, 56, 46, 19, { seg: 6, ...C, win: 1 });
        lathe(S, [[24, 4], [12, 20], [9, 50], [14, H]], 20, { ...C, win: .9 });
        deck(S, 40, H, 8); deck(S, 25, H * .55, 5);
        S.drum(0, H + 9, 8, 9, 6, 7, { seg: 16, ...C }).bar(v3(0, H + 15, 8), v3(0, H + 34, 8), .6, { r1: .2, seg: 5 });
        for (const e of [-1, 1]) S.beam(v3(e * 36, 2, 30), v3(e * 10, H * .5, 4), 3, 3, C);
      });
      K.beacon(spot(0, H + 35, 8), HUE.ruby, { size: 1.4, mode: 'pulse' });
    } else if (kind === 'fan') {
      // Stepped crescents of rooms, terraces to the view.

      put(S => {
        S.drum(0, -14, -6, 66, 58, 17, { seg: 30, ...C, win: .7 });
        for (let f = 0; f < 9; f++) {
          const a = .95 - f * .07, n = S.parts.length;
          bent(S, 34, 58 - f * 2.4, -a, a, 3 + f * 5.4, 7.2 + f * 5.4, 9, { color: poor ? 0x4a4038 : 0x3a332c, win: 1.5, gloss: .5 });
          bent(S, 33.4, 62 - f * 2.4, -a - .03, a + .03, 7.2 + f * 5.4, 8.4 + f * 5.4, 9, { ...C, glow: .1 });
          for (let j = n; j < S.parts.length; j++) S.parts[j].applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI).setPosition(0, 0, -26));
        }
        deck(S, 26, 54, -4, L.color); deck(S, 30, 8, 54, L.color);
      });
      await K.rest();
      K.beacon(spot(0, 66, -4), HUE.ruby, { size: 1.4, mode: 'pulse' });
    } else {
      // A tall hexagonal dome with a balcony of decks.

      put(S => {
        S.drum(0, -14, 0, 70, 60, 20, { seg: 6, ...C, win: 1 });
        for (let f = 0; f < 5; f++) S.drum(0, 5.4 + f * 8, 0, 54 - f * 6, 54 - f * 6, 6.6, { seg: 6, ...C, win: 1.4 }).drum(0, 12 + f * 8, 0, 58 - f * 6, 57 - f * 6, 1.4, { seg: 6, ...C, glow: .1 }).add(new THREE.CylinderGeometry(58.2 - f * 6, 58.2 - f * 6, .6, 6, 1, true), { ...L, glow: 1.2, at: [0, 12.8 + f * 8, 0] });
        lathe(S, [[28, 45], [24, 55], [12, 63], [.01, 65]], 6, { ...L, glow: .55, gloss: .7 });
        deck(S, 32, 12, 60, L.color);
      });
    }
  }

  // ---------- the private docks ----------

  // Patched modules in a crooked yard, dim lamps, flickering guide lights. The IFT Estelar stands on the far pad.

  const EST = G(272, 1330), EY = at(...EST);
  {
    const DIM = [1, .52, .24], g = (u, v) => [QX + u, QZ + v];
    for (const [u, v, r] of [[40, -170, 34], [-50, -205, 26], [120, 40, 30], [150, -90, 24], [70, 170, 28], [-120, 200, 32], [-215, 110, 22]]) { const [x, z] = g(u, v); K.dome(x, z, r, { type: 'geo', poor: true, locks: 2, ring: .6, ringColor: 0xff8a3a, win: .5 }); K.pool(x, z, r * 1.8, .22, DIM); }
    for (const l of [[[40, -170], [150, -90], [120, 40], [70, 170], [-120, 200], [-215, 110]], [[40, -170], [-50, -205]]]) pipe(l.map(p => g(...p)), 3, { kind: 5, color: HUE.patch, band: .4, bandColor: 0xff7a30, rib: 16, nodes: false });

    pipe([G(268, 780), g(120, 40)], 3, { kind: 5, color: HUE.patch, band: .4, bandColor: 0xff7a30, rib: 16, nodes: false });

    // Storage bays: barrel modules in a row, their doors lit or dead.

    for (let i = 0; i < 9; i++) {
      const [x, z] = g(20 - i * 27, 112 + (i % 3) * 5), y = at(x, z), dead = rnd() < .4, yaw = Math.PI + (rnd() - .5) * .12;
      frame(K, x, z, yaw, S => {
        S.add(new THREE.CylinderGeometry(10.5, 10.5, 40, 12, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), { color: i % 2 ? HUE.patch : 0x8d8579, kind: 5, at: [0, 0, 0] });
        for (const e of [-14, 0, 14]) S.bar(v3(-10.9, 0, e), v3(-10.9, .1, e), .3, { seg: 3 }).add(new THREE.TorusGeometry(10.8, .5, 4, 12, Math.PI), { color: HUE.iron, at: [0, 0, e] });
        S.box(0, 0, 20.2, 13, 7.6, .6, { color: HUE.hazard, kind: 7 }).box(0, .2, 20.6, 10, 6.4, .6, { color: dead ? 0x2a2826 : 0x5a5248, kind: 2 }).box(0, 7.9, 20.7, 4, .7, .5, { color: dead ? 0x402018 : HUE.amber, glow: dead ? .1 : 1.6 });
      });
      if (!dead) K.beacon(v3(x, y + 9.4, z - 21.4), rnd() < .5 ? HUE.ruby : HUE.amber, { size: .9, mode: 'flicker', rate: .7 });
      if (i % 2) K.pool(x, z - 30, 34, dead ? .12 : .34, DIM);
      K.letters(`B${i + 1}`, { at: v3(x - 3, y + 5, z - 21), yaw: Math.PI, size: 1.8, color: HUE.chalk });
    }

    // Pads with ruby lights, some of them bad. Scrap, tanks and a crane between.

    for (const [u, v, r] of [[-30, -50, 40], [110, -215, 32]]) { const [x, z] = g(u, v), y = K.pad(x, z, r, { light: 'ruby', color: 0x3f3d3b, mark: 'cross', paint: 0x8a7a5a, n: 9 }); K.pool(x, z, r * 1.5, .22, [1, .4, .26]); if (r > 35) stand(x, y, z, 2.2); }
    for (let i = 0; i < 40; i++) { const row = i % 4, [x, z] = row < 3 ? g(-190 + i * 5.4 + rnd() * 5, 150 + row * 13) : g(-60 + rnd() * 90, -125 + rnd() * 22); if (Math.hypot(x - EST[0], z - EST[1]) < 95 || Math.hypot(x - QX + 30, z - QZ + 50) < 52 || Math.hypot(x - QX - 110, z - QZ + 215) < 44) continue; const y = at(x, z), yaw = (rnd() - .5) * .3 + (rnd() < .15 ? 1 : 0); for (let k = 0, n = 1 + (rnd() * 2.4 | 0); k < n; k++) K.box(x + rnd(), y - .3 + k * 3.7, z + rnd(), 11, 3.5, 4.4, { yaw: yaw + (k ? .1 : 0), color: [0x6b4a34, 0x4a5a5c, 0x6d6a62, 0x5c3a30, 0x55584a][i % 5], kind: 2, gloss: .15 }); }
    { const [x, z] = g(-95, 45), y = at(x, z); K.lattice(v3(x, y, z), v3(x, y + 58, z), { w: 3.4, r: .22, color: 0xd99a34 }); K.lattice(v3(x + 14, y + 56, z + 6), v3(x - 52, y + 60, z - 22), { w: 2.6, r: .18, color: 0xd99a34 }); K.box(x, y + 50, z, 4.6, 4.4, 4.6, { color: 0x8d8579, win: 1 }).bar(v3(x - 44, y + 59, z - 18.6), v3(x - 44, y + 24, z - 18.6), .14, { px: .8 }).box(x - 44, y + 20, z - 18.6, 10, 4, 4.4, { color: 0x5c3a30, kind: 2 }); K.beacon(v3(x, y + 60, z), HUE.ruby, { size: 1.2, mode: 'flicker', rate: .5 }); }
    for (let i = 0; i < 26; i++) { const [x, z] = g(-260 + rnd() * 440, -240 + rnd() * 460); K.bar(P(x, -.5, z), P(x, 5, z), .16, { seg: 4 }); K.beacon(P(x, 5.4, z), rnd() < .3 ? HUE.ruby : 0xffa050, { size: .7, mode: rnd() < .5 ? 'flicker' : 'steady', rate: .4 + rnd() }); if (i % 2) K.pool(x, z, 24, .3, DIM); }
    K.letters('PRIVATE DOCKS', { at: P(QX + 176, 9, QZ + 4), yaw: face(1, .1), size: 4, color: 0xff7a44, mode: 'lit', glow: 1.4, back: 0x24201c });
    for (const v of [-14, 20]) K.bar(P(QX + 174.6, -1, QZ + v), P(QX + 174.6, 8, QZ + v), .4);

    // The IFT Estelar: a crew module, a spine of clamped cargo pods, tanks and three bells. INVENTED shape.

    K.pad(EST[0], EST[1], 74, { light: 'ruby', color: 0x45423f, mark: 'ring', paint: 0xa08a5a, n: 22 });
    const HULL = 0x9c968a, RUST = 0x8a5a3c, yaw = 30 * D, ups = [[30, 2, 24, 1.3, 40], [-30, 2, 24, 1.3, 40], [30, 2, -30, 1.2, 40], [-30, 2, -30, 1.2, 40], [0, 60, 0, .5, 60]];
    const n0 = K.parts.length;
    {
      const S = K, ax = 15;
      lathe(S, [[.01, 24], [3, 23.4], [6.6, 20], [8, 14], [8, 2], [6.4, -.5]], 18, { color: HULL, kind: 2, gloss: .3 });
      const nose = S.parts.at(-1); nose.rotateX(Math.PI / 2).translate(0, ax, 34);
      S.box(0, ax + 4.8, 50, 8, 2.2, 5.4, { color: GLASS, gloss: .9 }).box(0, ax + 5.4, 50.6, 7, .8, 5, { color: WARM, glow: 1.7 });
      for (const e of [-1, 1]) { S.box(e * 8, ax - .4, 41, .4, 1, 11, { color: WARM, glow: 1.3 }).box(e * 7.9, ax + 3, 41, .4, .7, 8, { color: WARM, glow: .8 }); }
      S.lattice(v3(0, ax, 34), v3(0, ax, -34), { w: 7, r: .5, color: 0x6d6a64, sides: 4, px: 0 });
      for (let i = 0; i < 4; i++) for (const e of [-1, 1]) for (const h of [0, 1]) if (!(i === 2 && e > 0 && h)) S.box(e * 9, ax - 7.4 + h * 7.6, 24 - i * 15, 9, 7, 13.4, { color: [0x5c6a6c, RUST, 0x8f8a7c, 0x6a5a48][(i * 3 + h + (e > 0 ? 1 : 0)) % 4], kind: 2, gloss: .2 }).box(e * 9, ax - 7.7 + h * 7.6, 24 - i * 15 + 6.9, 9.4, 7.5, .6, { color: HUE.iron });
      for (const [px, py] of [[-7, -3], [7, -3], [0, 8]]) { S.add(new THREE.SphereGeometry(6.4, 14, 10).scale(1, 1, 1.5), { color: HULL, kind: 2, gloss: .4, at: [px, ax + py, -41] }); S.bar(v3(px, ax + py, -52), v3(px, ax + py, -62), 2, { r1: 5.4, seg: 14, open: true, color: HUE.iron, gloss: .6 }).bar(v3(px, ax + py, -55), v3(px, ax + py, -55.4), 3, { seg: 12, open: false, color: 0xff7a3a, glow: .5 }); }
      S.box(0, ax - 6, -52, 20, 18, 3, { color: 0x6d6a64, kind: 2 });
      for (const e of [-1, 1]) { S.beam(v3(e * 4, ax + 8, -26), v3(e * 24, ax + 21, -26), 22, .5, { color: 0xb9b3a4, gloss: .2 }); for (const f of [30, -8, -44]) S.bar(v3(e * 6, ax - 5, f), v3(e * 17, .6, f + 2), 1, { seg: 7, color: 0x7a766c }).drum(e * 17, 0, f + 2, 3, 2.2, 1, { seg: 10, color: HUE.iron }); }
      S.bar(v3(0, ax + 7, 38), v3(0, ax + 17, 36), .25, { seg: 4 }).add(new THREE.SphereGeometry(3.4, 12, 4, 0, TAU, 0, 1.2).rotateX(-2.2), { color: 0xc9c4b8, at: [0, ax + 17, 36] });
      S.beam(v3(-9, ax - 6, 43), v3(-19, 1, 50), 4, .6, { color: HUE.hazard, kind: 7 });
    }
    const M = turned(EST[0], EY + .5, EST[1], yaw), world_ = (a, b, c_) => v3(a, b, c_).applyMatrix4(M);
    for (let j = n0; j < K.parts.length; j++) { flood(K.parts[j], ups); K.parts[j].applyMatrix4(M); }
    for (const e of [-1, 1]) K.letters('ESTELAR', { at: world_(e * 13.7, 19.4, 16.5), yaw: yaw - e * Math.PI / 2, size: 3.4, color: 0xf2ead8, mode: 'lit', glow: .8 });
    for (const [a, b, h, hue] of [[-24, 21, -26, HUE.ruby], [24, 21, -26, HUE.emerald]]) K.beacon(world_(a, 15 + b, h), hue, { size: 1, mode: 'steady' });
    K.beacon(world_(0, 33.5, 36), HUE.white, { size: 1, mode: 'blink', rate: .4 });
    for (const [a, h] of [[26, 20], [-26, 20], [26, -26], [-26, -26]]) { const p = world_(a, 0, h); K.pool(p.x, p.z, 44, .5, [1, .74, .46]); lamp(K, p.x, EY + 1.6, p.z, .8, 0xfff0d2, 3); }
    for (let i = 0; i < 9; i++) { const p = world_(-14 - rnd() * 14, 0, 50 - rnd() * 30); figure(near, p.x, EY + .5, p.z); }

    // Round the ship: pod frames and clamps, pipes, a stained pad, a ramp with cargo and crew, a hose cart and a loader.

    {
      const S = local(EST, 750), n1 = S.parts.length, ax = 15;
      for (let i = 0; i < 4; i++) for (const e of [-1, 1]) for (const h of [0, 1]) {
        if (i === 2 && e > 0 && h) continue;
        const z = 24 - i * 15, y = ax - 7.4 + h * 7.6;
        for (const f of [-5.6, -1.9, 1.9, 5.6]) S.box(e * 13.6, y + .2, z + f, .4, 6.6, .5, { color: 0x4a4640 });
        for (const f of [.5, 6.2]) S.box(e * 13.7, y + f, z, .5, .4, 13, { color: 0x4a4640 });
        for (const f of [-5.2, 5.2]) S.box(e * 9, y + 6.9, z + f, 2.4, .9, 1.6, { color: HUE.hazard, kind: 7 });
        S.box(e * 13.9, y + 2.6, z - 3.8, .1, 1.6, 2.4, { color: 0xc9c4b8 }).box(e * 13.9, y + 4.6, z + 3.8, .1, .5, .9, { color: i % 2 ? HUE.emerald : HUE.amber, glow: 2.6 });
      }
      for (const e of [-1, 1]) { for (const h of [4.4, 5.6]) S.bar(v3(e * 4.6, ax + h - 1, 33), v3(e * 4.6, ax + h - 1, -34), .3, { seg: 6, color: h > 5 ? 0x8a5a3c : 0x9c968a }); for (let j = 0; j < 9; j++) S.box(e * 4.6, ax + 3, 30 - j * 7.4, 1.2, 2, .6, { color: 0x4a4640 }); }
      for (const [px, py] of [[-7, -3], [7, -3], [0, 8]]) for (const o of [-46, -41, -36]) S.add(new THREE.TorusGeometry(6.2, .28, 5, 18).scale(1, 1, 1), { color: 0x5a564e, at: [px, ax + py, o] });
      for (let j = 0; j < 14; j++) { const a = rnd() * TAU, r = rnd() * 52; S.add(new THREE.CircleGeometry(3 + rnd() * 7, 9).rotateX(-Math.PI / 2).scale(1, 1, .5 + rnd()), { color: 0x24221f, gloss: .5, at: [Math.sin(a) * r, .16 + j * .012, Math.cos(a) * r] }); }

      // The ramp comes down on the camera's side with a lit hold behind it.

      S.beam(v3(-9, ax - 8, 14), v3(-27, .5, 14), 9, .7, { color: 0x6d6a64, kind: 2 }).box(-8.4, ax - 7.6, 14, .6, 7, 9, { color: 0xffd9a0, glow: 1.5 });
      for (const e of [-1, 1]) S.beam(v3(-9, ax - 7.4, 14 + e * 4.4), v3(-27, 1.1, 14 + e * 4.4), .5, .5, { color: HUE.hazard, kind: 7 });
      for (let j = 0; j < 6; j++) S.box(-31 - (j % 3) * 4.4, .2 + (j > 2 ? 2.6 : 0), 8 + (j % 3) * 1.4, 3.6, 2.5, 3.6, { yaw: j * .2, color: [RUST, 0x5c6a6c, 0x8f8a7c][j % 3], kind: 2 });
      S.box(-34, 1.2, 22, 3.4, 2.4, 6, { color: HUE.hazard, kind: 7 }).box(-34, 3.6, 23.4, 2.8, 2.6, 2.6, { color: 0x3a3733 }).box(-34, 4.6, 23.6, 3, 1.1, 2.4, { color: WARM, glow: .9 }).box(-34, 2, 17, 3.2, .4, 4, { color: HUE.iron }).box(-34, 2.4, 16.8, 3, 2.6, 3, { color: RUST, kind: 2 });
      for (const e of [-1, 1]) for (const f of [20, 24]) S.bar(v3(-34 + e * 1.6, 1, f), v3(-34 + e * 2.2, 1, f), 1, { seg: 9, color: 0x1c1c1e });
      S.box(-28, .8, -30, 4, 2.4, 7, { color: 0x3f7fc4, kind: 2 }).bar(v3(-28, 4.6, -33), v3(-28, 4.6, -27), 1.5, { seg: 10, open: false, color: 0xc9c4b8 });
      { let a = v3(-26, 3, -31); for (const b of [v3(-22, .6, -33), v3(-16, .5, -30), v3(-13, 2, -36), v3(-8, ax - 4, -40)]) { S.bar(a, b, .35, { seg: 5, color: 0x1c1c1e }); a = b; } }
      await K.rest();
      for (let i = 0; i < 12; i++) { const [px, pz] = [[-22, 14], [-29, 17], [-31, 3], [-24, -28], [-20, -34], [-30, 28], [-12, 34], [-36, 12], [-18, 9], [-40, 20], [-27, -24], [-15, 40]][i]; figure(S, px, px > -26 && i < 1 ? 2.6 : .2, pz, i % 3 ? ORANGE : 0xc9c5bb, { up: i % 4 === 1 }); }

      // A gantry leans over the hull, its lamps on.

      S.lattice(v3(24, 0, -10), v3(24, 38, -10), { w: 3.4, r: .24, color: 0xa8803a, px: 0, sides: 4 }); S.lattice(v3(24, 36, -10), v3(-4, 36, -10), { w: 2.4, r: .2, color: 0xa8803a, px: 0 });
      for (const o of [16, 6, -3]) lamp(S, o, 34.4, -10, .7, 0xfff0d2, 3);
      S.bar(v3(-2, 35, -10), v3(-2, 28, -10), .12, { seg: 4 }).box(-2, 25.4, -10, 4, 2.6, 4, { color: 0x5c6a6c, kind: 2 });
      for (let j = n1; j < S.parts.length; j++) { flood(S.parts[j], ups.map(([x, y, z, k, r]) => [x, y, z, k * .6, r])); S.parts[j].applyMatrix4(M); }

      // Two floodlights on masts fail together with their pools.

      for (const [a, h, id] of [[-26, 62, 3], [-22, -66, 11]]) { const p = world_(a, 0, h); K.bar(p, p.clone().setY(EY + 22), .5, { seg: 6 }).box(p.x, EY + 22, p.z, 5, 2.2, 1.6, { yaw: yaw + 1.57, color: 0x4a4640 }); BADLAMPS.push([p.x + 10, EY + 1.2, p.z + 6, 40, id], [p.x, EY + 24.6, p.z, 5, id]); }

      // Scrap, dead tanks and a stripped hull north of the pad, and a patched corridor whose window strips fail.

      for (let i = 0; i < 46; i++) { const [x, z] = G(276 + rnd() * 17, 1230 + rnd() * 210), y = at(x, z); if (Math.hypot(x - EST[0], z - EST[1]) < 88) continue; i % 4 === 0 ? K.bar(v3(x, y + 3, z), v3(x + 9 * Math.cos(i), y + 3, z + 9 * Math.sin(i)), 3, { seg: 9, open: false, color: i % 8 ? HUE.patch : RUST, kind: 2 }) : K.box(x, y - .3, z, 5 + rnd() * 5, 2 + rnd() * 5, 4, { yaw: rnd() * 3, color: [RUST, 0x5c6a6c, 0x8f8a7c, 0x6a5a48][i % 4], kind: 2, gloss: .2 }); }
      { const [x, z] = G(287, 1300), y = at(x, z); for (let j = 0; j < 7; j++) K.add(new THREE.TorusGeometry(9 - Math.abs(j - 3) * .8, .5, 5, 14, Math.PI * (j % 3 ? 1.25 : 1)), { color: 0x7a766c, at: [x, y + 3, z - 18 + j * 6] }); K.beam(v3(x, y + 11, z - 18), v3(x, y + 11, z + 18), 1, 1, { color: 0x7a766c }); BADLAMPS.push([x, y + 1.2, z, 26, 21]); }
      const from = G(276.5, 1190), to = G(284.5, 1235), dx = to[0] - from[0], dz = to[1] - from[1], len = Math.hypot(dx, dz);
      pipe([from, to], 4.4, { kind: 5, color: HUE.patch, band: 0, rib: 12, nodes: true });
      for (let j = 0; j < 9; j++) { const k = (j + .7) / 10, x = from[0] + dx * k, z = from[1] + dz * k; for (const e of [-1, 1]) BADSTRIPS.push([new THREE.PlaneGeometry(len * .07, 1.3).rotateY(-Math.atan2(dz, dx)).translate(x - dz / len * e * 4.7, at(x, z) + 4.4, z + dx / len * e * 4.7), j + 2]); }
    }
    road([G(268, 1040), G(271, 1252)], 9, 0xff8a3a);
  }

  // ---------- the tube-lev inside the crater ----------

  // Trunk tubes run from the terminal to a station at the site's edge toward Lunacent, Blue Sun and Melange southeast.

  const GATES = [[.8, [[.8, 288], [.8, 1500], [.8, 1700], [.8, 1850], [.8, 1976]]], [289.9, [[306, 288], [306, 560], [296, 830], [289.9, 1400], [289.9, 1700], [289.9, 1976]]], [123.3, [[109, 288], [106, 560], [107, 840], [123.3, 1450], [123.3, 1700], [123.3, 1976]]]];
  for (const [b, pts] of GATES) {
    pipe(pts.map(p => G(...p)), 6.4, { rib: 40, band: 1.2, windows: 1.6, nodes: false });
    const [x, z] = G(b, 1985), yaw = face(Math.sin(b * D), -Math.cos(b * D)), y = at(x, z);
    lighted(K, [[x + 20, y + 2, z + 20, .5, 40], [x - 20, y + 2, z - 20, .5, 40]], () => frame(K, x, z, yaw, S => {
      S.box(0, -5, 0, 44, 6, 62, { color: CRETE, kind: 4 });
      S.add(new THREE.CylinderGeometry(17, 17, 54, 16, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), { color: CRETE, kind: 4, at: [0, .6, 0] });
      for (const e of [-1, 1]) { S.box(e * 17.4, 3, 0, .8, 5.4, 46, { color: WARM, glow: .8 }); for (let j = -3; j <= 3; j++) S.beam(v3(e * 21, 0, j * 7.6), v3(e * 10, 14, j * 7.6), 1.2, 1.2, { color: HUE.chalk }); }
      for (const e of [-1, 1]) S.bar(v3(0, 7, e * 27.3), v3(0, 7, e * 27.8), 7, { seg: 18, open: false, color: HUE.iron, kind: 2 }).add(new THREE.TorusGeometry(7.4, .7, 6, 20), { color: ORANGE, glow: .8, at: [0, 7, e * 27.9] });
    }));
    K.letters('KAGUYA', { at: v3(x, y + 21.5, z), yaw: 0, size: 6, color: 0xffffff, mode: 'lit' });
    K.pool(x, z, 70, .6, [1, .84, .6]);
  }

  // ---------- light on the crater floor ----------

  K.pool(X, Z, 1500, .1, [1, .85, .7]);
  K.pool(X, Z, 760, .1, [1, .82, .62]);

  // ---------- fleets ----------

  K.copies(S => shuttle(S), parked);

  // Shuttles that come and go. Each lifts off a pad, leans away and climbs, then returns the same way later.

  const FLIGHTS = [[0, 62, 200], [4, 70, 330], [6, 56, 60]].map(([p, T, head], i) => { const [b, r] = PADS[p], [x, z] = G(b, r); return { x, z, y: at(x, z) + 1.4, T, go: head * D, off: i * 23, wide: 62 }; });
  FLIGHTS.push(...moving.map((b, i) => ({ x: b.x, z: b.z, y: b.y + 7, T: 74 + i * 6, go: (b.b + 11) * D, off: 9 + i * 21, bud: i, wide: 48 })));

  // The shuttles on pads 2 and 4 greet the trains in the terminal. The one ahead of a train lifts off lead seconds before the
  // train stands. The galleries hide the pads from the stop, so lead brings it into the rider's window by then: over the
  // galleries from pad 4, over the control tower's shoulder from pad 2. out is how far it goes while it climbs 1500 m, and
  // size its scale against the other shuttles.

  const SHOWS = [[1, 330, 920, 7], [3, 216, 1050, 4.4]].map(([p, head, out, lead]) => { const [b, r] = PADS[p], [x, z] = G(b, r); return { x, z, y: at(x, z) + 1.4, go: head * D, out, lead, size: 1.6, wide: 58, ago: 1e6, to: 1e6, u: 0, want: 0 }; });
  const ahead = (x, z, dx, dz) => SHOWS.reduce((a, f) => { const k = ((f.x - x) * dx + (f.z - z) * dz) / Math.hypot(f.x - x, f.z - z); return k > a.k ? { f, k } : a; }, { f: null, k: .3 }).f;
  FLIGHTS.push(...SHOWS);
  const fly = FLIGHTS.map(() => new THREE.Vector4()), ground = new Float32Array(FLIGHTS.length), buds = BUDS.map(b => new THREE.Vector4(b.x, b.y + 9.4, b.z, b.open));
  const fliers = K.copies(S => shuttle(S, HUE.bluesun), FLIGHTS.map(() => new THREE.Matrix4()), { moving: true });

  const ship = ferryShip(THREE), lampOf = ship.userData.lamp, glow = ship.attributes.glow, look = new Float32Array(glow.count * 4);
  await K.rest();
  for (let i = 0; i < glow.count; i++) look.set([0, glow.getX(i), .3, 0], i * 4);
  ship.setAttribute('aLook', new THREE.BufferAttribute(look, 4));
  if (lampOf) flood(ship, [[-58, -40, -66, .7, 48], [52, -46, -74, .4, 46], [-40, 40, -66, .4, 46], [44, 36, -66, .4, 46]], 0, lampOf);
  ship.deleteAttribute('glow');
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = v3(0, 0, 0), _a = v3(0, 0, 0), _b = v3(0, 0, 0), _s = v3(1, 1, 1), _one = v3(1, 1, 1), _e = new THREE.Euler();
  const RIGHT = v3(c, 0, s), BACK = v3(s, 0, -c), shipAt = (b, h, m) => m.makeBasis(RIGHT, BACK, UP).setPosition(b.x, b.y + h + RIDE, b.z);

  // The flight's ferry is number 27. The other two wear numbers of their own. INVENTED.

  function numbered(n) {
    const g = ship.clone(), o = ferryShip(THREE, n);
    for (const k of ['position', 'color']) g.setAttribute(k, o.attributes[k]);
    return g;
  }
  const fleet = (list, geo) => { const m = K.whiten(new THREE.InstancedMesh(geo, K.mat, list.length)); m.frustumCulled = false; list.forEach((b, i) => m.setMatrixAt(i, shipAt(b, b.state[0] === 'd' ? LOW : HIGH, _m))); K.group.add(m); return m; };
  fleet(berths.filter(b => b.state === 'ds'), numbered(31));
  await K.rest();

  // Two cradles move with their ferries: the one at work, and the one where the flight lands.

  const movers = [berths[WORKING], berths[LANDING]], ferries = movers.map((b, i) => fleet([b], i ? ship : numbered(14)));
  for (const f of ferries) f.userData.noShadow = true;
  const cradles = K.copies(S => { cradle(S, true); for (const g of S.parts) flood(g, FLOODS, HIGH); }, movers.map(b => b.m.clone()), { moving: true });
  await K.rest();
  const ties = K.copies(S => S.bar(v3(0, 0, 0), v3(0, 1, 0), 1, { ...TIE, open: true }), Array.from({ length: 16 }, () => new THREE.Matrix4()), { moving: true });
  const sway = new THREE.Matrix4();

  // The hangar's two doors, and the four posts that carry the cradle down its rails.

  const pit = berths[LANDING], doors = K.copies(S => {
    const [W, Q] = SHAFT;
    S.box(W / 2, 1.7, 0, W, 1.5, 2 * Q + 1, { color: 0x55534e, kind: 4, gloss: .15 });
    for (let j = 0; j < 5; j++) S.box(4.6 + j * 8, 3.2, 0, 1.1, .8, 2 * Q - 2, { color: HUE.iron });
    for (let j = 0; j < 9; j++) S.box(1.3, 3.2, (j - 4) * 6, 2.6, .35, 3.4, { color: j % 2 ? 0x1c1a18 : ORANGE, glow: j % 2 ? 0 : .5 });
    for (const w of [-1, 1]) { S.box(W / 2, 3.2, w * (Q - .4), W - 2, .3, 1, { color: ORANGE }); for (let j = 0; j < 4; j++) lamp(S, 5 + j * 11, 3.7, w * (Q - 2), .45, 0xffc27a, 3); }
    for (const g of S.parts) flood(g, FLOODS);
  }, [0, 1].map(() => new THREE.Matrix4()), { moving: true });
  const posts = K.copies(S => {
    for (const a of [-1, 1]) for (const w of [-1, 1]) S.drum(a * 35, -34, w * 23, 2, 1.7, 26, { color: HUE.iron, seg: 7, gloss: .5 }).drum(a * 35, -8, w * 23, 1.6, 2.6, 1.4, { color: ORANGE, seg: 7 });
    for (const g of S.parts) flood(g, FLOODS, LOW);
  }, [new THREE.Matrix4()], { moving: true });
  const slide = [-1, 1].map(() => new THREE.Matrix4());
  function shut(open, h) {
    for (const i of [0, 1]) doors.setMatrixAt(i, _m.multiplyMatrices(pit.m, slide[i].makeRotationY(i * Math.PI).setPosition((i ? -1 : 1) * open * (SHAFT[0] + .6), 0, 0)));
    posts.setMatrixAt(0, _m.makeTranslation(0, Math.min(h, LOW), 0).premultiply(pit.m));
    doors.instanceMatrix.needsUpdate = posts.instanceMatrix.needsUpdate = true;
  }

  // Hangs mover k with its deck at height h, swung by du and dv meters. free is how far its ties are cast off and reeled in.

  function hang(k, h, du, dv, free = 0) {
    const b = movers[k];
    _e.set(dv * .008, 0, -du * .008);
    sway.compose(_p.set(du, h, dv), _q.setFromEuler(_e), _one);
    cradles.setMatrixAt(k, _m.multiplyMatrices(b.m, sway));
    for (let j = 0; j < 8; j++) {
      _a.copy(SOCKETS[j]).applyMatrix4(sway).applyMatrix4(b.m);
      _b.copy(HEADS[j]).applyMatrix4(b.m);
      if (free) _a.lerp(_b, free * .94);
      _b.sub(_a);
      const L = _b.length();
      ties.setMatrixAt(k * 8 + j, _m.compose(_a, _q.setFromUnitVectors(UP, _b.divideScalar(L)), _s.set(.32, L, .32)));
    }
    ferries[k].setMatrixAt(0, shipAt(b, h, _m).setPosition(b.x + du * c - dv * s, b.y + h + RIDE, b.z + du * s + dv * c));
  }

  // ---------- crowds ----------

  const crowd = (list, suit, hues) => {
    const m = K.copies(S => figure(S, 0, 0, 0, 0xffffff, { suit, yaw: 0, stride: .24 }), list.map(w => new THREE.Matrix4().setPosition(w.a)), { moving: true });
    list.forEach((w, i) => { m.setColorAt(i, new THREE.Color(hues[i % hues.length])); w.len = w.b ? w.a.distanceTo(w.b) : 0; });
    return m;
  };
  const indoors = [v3(X, Y0 + 60, Z), v3(HA[0], Y0, HA[1]), ...HOTELS.slice(0, 2).map(([b]) => v3(G(b, 2020)[0], Y0 + 150, G(b, 2020)[1]))];
  const strollers = crowd(walks, false, [0xd94f6a, 0x6a86d8, 0xd8d3c4, 0x8a6ab0, 0xe0a52c]), hikers = crowd(hikes, true, [ORANGE, 0xc9c5bb, 0xc9c5bb, 0x4f9ad9]);

  // Low gravity turns a walk into a lope.

  function march(list, mesh, t) {
    for (let i = 0; i < list.length; i++) {
      const w = list[i], k = w.k ?? 1;
      let yaw = 0;
      if (w.spin) { yaw = t * w.spin + w.ph * 5; _p.copy(w.a); if (w.orbit) _p.x += Math.sin(t * .22 + w.ph) * w.orbit, _p.z += Math.cos(t * .22 + w.ph) * w.orbit; _p.y += Math.abs(Math.sin(t * 1.4 + w.ph * 7)) * .3 * k; }
      else { const u = (t * w.sp / Math.max(w.len, 1) + w.ph) % 2, back = u > 1; _p.copy(w.a).lerp(w.b, back ? 2 - u : u); _p.y += Math.abs(Math.sin(t * 2.6 + w.ph * 9)) * .22; yaw = Math.atan2(w.b.x - w.a.x, w.b.z - w.a.z) + (back ? Math.PI : 0); }
      mesh.setMatrixAt(i, _m.compose(_p, _q.setFromAxisAngle(UP, yaw), _s.set(k, k, k)));
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  // ---------- glass, screens and the pits' heat ----------

  const heat = { value: 0 }, jet = { value: 0 }, dust = { value: 0 }, warn = { value: 0 }, inHall = { value: 1 };
  {
    const count = panes.reduce((n, g) => n + g.attributes.position.count, 0), g = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['aPane', 4]]) { const all = new Float32Array(count * size); let o = 0; for (const p of panes) { all.set(p.attributes[name].array, o); o += p.attributes[name].array.length; } g.setAttribute(name, new THREE.BufferAttribute(all, size)); }
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uTime: K.light.uTime, uNight: K.light.uNight, uHolo: { value: HOLO }, uIn: inHall }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec4 aPane; varying vec4 vF; varying vec3 vN, vP; uniform vec3 uHolo; uniform float uTime; void main() { vF = aPane; vN = mat3(modelMatrix) * normal; vP = (modelMatrix * vec4(position, 1.)).xyz; if (aPane.x > 8.5) { float a = uTime * .35, c = cos(a), s = sin(a); mat2 r = mat2(c, -s, s, c); vP.xz = uHolo.xz + r * (vP.xz - uHolo.xz); vP.y += 1.2 * sin(uTime * .9); vN.xz = r * vN.xz; } gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }',
      fragmentShader: `varying vec4 vF; varying vec3 vN, vP; uniform float uTime, uNight, uIn;
        float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }

        // NBN's programs, a new one every few seconds: the logo bars, the Moon over a skyline, a drink, a dancer.

        vec3 show(vec2 u, float id) {
          float asp = 1.75, t = uTime / 7. + id * .37, n = floor(t), f = fract(t), pick = mod(n + floor(id), 4.);
          vec2 p = (u - .5) * vec2(asp, 1.);
          vec3 c;
          if (pick < .5) {
            float b = step(.5, fract((p.x + p.y) * 2.2 - uTime * .12)), o = length(p * vec2(1., 1.15));
            c = mix(vec3(1., .78, .12), vec3(1., .56, .05), b);
            c = mix(c, vec3(.05, .04, .02), smoothstep(.3, .29, o)); c = mix(c, vec3(1., .85, .3), smoothstep(.24, .23, o) * step(.35, fract(atan(p.y, p.x) * 1.273 + uTime * .1)));
          } else if (pick < 1.5) {
            float sky = step(u.y, .16 + .3 * hash(vec2(floor(u.x * 18. + uTime * .3), 3.)));
            c = mix(vec3(.05, .1, .3), vec3(.9, .3, .45), 1. - u.y);
            c = mix(c, vec3(1., .95, .85), smoothstep(.2, .19, length(p - vec2(.34, .16))));
            c = mix(c, vec3(.03, .03, .08) + vec3(1., .7, .3) * step(.7, hash(floor(u * vec2(72., 40.)))), sky);
          } else if (pick < 2.5) {
            float cup = step(abs(p.x), max(0., (p.y + .1) * .7)) * step(p.y, .22), stem = step(abs(p.x), .015) * step(-.3, p.y) * step(p.y, 0.) + step(abs(p.x), .13) * step(abs(p.y + .3), .015);
            c = mix(vec3(.75, .08, .4), vec3(.25, .04, .4), length(p)); c += vec3(.2, .9, 1.) * cup * (.6 + .4 * step(p.y, .12 + .02 * sin(p.x * 30. + uTime * 3.))) + vec3(1., .8, .9) * stem;
          } else {
            float s = sin(uTime * 2.2) * .08, body = smoothstep(.07, .05, length(p - vec2(s, .24))) + smoothstep(.02, 0., abs(p.x - s * (1. + p.y * 3.)) - .05 - .07 * smoothstep(.1, -.4, p.y)) * step(p.y, .17);
            c = vec3(.05, .3, .35) + .25 * vec3(.2, 1., .8) * step(.5, fract(length(p - vec2(s, .1)) * 5. - uTime * .5)); c = mix(c, vec3(1., .5, .2), clamp(body, 0., 1.));
          }
          c = mix(c, vec3(1., .82, .2), step(u.y, .09)); c = mix(c, vec3(.05), step(u.y, .075) * step(.02, u.y) * step(.42, hash(vec2(floor(u.x * 60. + uTime * 6.), 7.))));
          return c * smoothstep(0., .04, f) * (.94 + .06 * sin(uTime * 23. + id));
        }

        // A standing person: p in meters from the feet.

        float man(vec2 p) { return max(smoothstep(.17, .12, length(p - vec2(0., 1.62))), smoothstep(.03, -.03, abs(p.x) - mix(.15, .25, smoothstep(.6, 1.4, p.y))) * step(p.y, 1.46) * step(0., p.y)); }
        vec3 pick(float h) { return .55 + .45 * cos(6.2832 * (h + vec3(0., .35, .62))); }

        // The room behind a window: p on the glass and e the line of sight, in meters, x along the wall and z inward.
        // Returns where the sight line meets the room, w is 0 back wall, 1 side, 2 floor, 3 ceiling.

        vec4 meet(vec2 p, vec3 e, float W, float H, float Z) {
          float tx = W > 0. ? ((e.x > 0. ? W - p.x : -p.x) / (abs(e.x) < 1e-4 ? 1e-4 : e.x)) : 1e4, ty = (e.y > 0. ? H - p.y : -p.y) / (abs(e.y) < 1e-4 ? 1e-4 : e.y), tz = Z / max(e.z, 1e-3), t = max(min(tx, min(ty, tz)), 0.);
          return vec4(vec3(p, 0.) + e * t, t == tz ? 0. : t == tx ? 1. : e.y > 0. ? 3. : 2.);
        }
        const float FLOOR = 3.8;
        vec3 shop(vec2 p, vec3 e, float W, float id) {
          float h = hash(vec2(id, 3.1)); vec3 hue = mix(vec3(1., .74, .44), pick(h), .55 * step(.35, h)), c;

          // A tall pane shows one shop above another, FLOOR meters each.

          id += .5 * floor(p.y / FLOOR); p.y = mod(p.y, FLOOR);
          vec4 r = meet(p, e, W, FLOOR, 4.5);
          vec2 q = r.w < .5 ? r.xy : r.w < 1.5 ? r.zy : r.xz, g = q / vec2(.62, .78), k = floor(g), f = fract(g);
          float goods = step(.16, f.x) * step(f.x, .84) * step(.1, f.y) * step(f.y, .3 + .6 * hash(k + id)) * step(.22, hash(k * 1.7 + id));
          if (r.w < 1.5) c = hue * .22 + mix(vec3(0.), pick(hash(k + id * .7)) * .8, goods) + hue * .7 * smoothstep(.12, 0., abs(f.y - .97)) + hue * step(3.1, q.y) * .5;
          else if (r.w < 2.5) c = hue * (.16 + .1 * step(.5, fract((floor(q.x) + floor(q.y)) * .5)));
          else c = hue * .3 + vec3(1., .95, .85) * 1.6 * step(abs(fract(q.x / 1.6) - .5), .12) * step(abs(fract(q.y / 1.5) - .5), .34);
          c *= 1.15 - .1 * r.z;

          // The display in the window, then customers a step further in.

          vec2 a = p + e.xy / max(e.z, .05) * 2.4; float slot = floor(a.x / 1.5), x = (fract(a.x / 1.5) - .5) * 1.5 + .3 * sin(uTime * .4 + slot * 2. + id);
          c = mix(c, hue * .06, man(vec2(x, a.y)) * step(.5, hash(vec2(slot, id))) * step(0., a.x) * step(a.x, W));
          vec2 b = p + e.xy / max(e.z, .05) * .6, m = vec2(floor(b.x / .7), 0.); float bx = fract(b.x / .7) - .5, tall = .5 + .8 * hash(m + id * 1.3);
          if (b.x > 0. && b.x < W && b.y < tall && abs(bx) < .34) c = (b.y < .42 ? hue * .25 : pick(hash(m + id * 2.9)) * (.55 + .7 * smoothstep(.34, .0, abs(bx))));
          return c;
        }
        vec3 hall(vec2 p, vec3 e, float id) {
          vec4 r = meet(p, e, 0., 7.2, 15.); vec3 warm = vec3(1., .78, .5), c;
          if (r.w < .5) {
            float n = floor(r.x / 13.), x = fract(r.x / 13.) * 13., h = hash(vec2(n, id));
            c = warm * (.24 + .12 * h);
            if (r.y > 3.7 && r.y < 5.9 && x > 1.5 && x < 11.5) { vec2 g = vec2(x * 3.2, r.y * 3.4); c = vec3(.02, .025, .04) + mix(vec3(1., .62, .15), vec3(.4, .9, 1.), step(.75, h)) * step(.25, fract(g.y)) * step(.45, hash(floor(vec2(g.x, g.y)) + floor(uTime / 6. + h * 6.) * .1)) * 1.1; }
            else if (r.y < 3.3) c = x > 3. && x < 10. ? mix(warm, pick(h), .4) * (.8 + .3 * step(.5, fract(x))) : warm * .2;
            else if (r.y > 6.3) c = warm * .9;
          } else if (r.w < 2.5) c = warm * (.2 + .12 * step(.94, fract(r.x / 2.)) + .1 * step(.94, fract(r.z / 2.)));
          else c = warm * .22 + vec3(1., .93, .8) * 1.5 * step(abs(fract(r.x / 4.) - .5), .07) * step(.12, fract(r.z / 5.));
          for (int i = 0; i < 3; i++) {
            float z = 11. - float(i) * 4., way = i == 1 ? -1. : 1.; vec2 a = p + e.xy / max(e.z, .05) * z; a.x += way * uTime * (.7 + .2 * float(i));
            float slot = floor(a.x / 1.7), k = hash(vec2(slot, id + float(i) * 7.)); a.x = (fract(a.x / 1.7) - .5) * 1.7;
            c = mix(c, pick(k * 3.) * .16, man(a / (.92 + .16 * k)) * step(.42, k));
          }
          return c;
        }

        // Lamplit paper with somebody behind it: a person who sways, plays or pours.

        vec3 paper(vec2 p, float id) {
          float big = step(450., id), s = sin(uTime * (.5 + .4 * hash(vec2(id, 1.))) + id), on = max(big, step(.4, hash(vec2(id, 5.)))), W = big > .5 ? 7. : 5.; vec2 q = vec2(mod(p.x, W) - W * .5 + s * .5, p.y - .15) / (big > .5 ? 1.9 : 1.25);
          float d = max(man(q), smoothstep(.06, .02, abs(q.y - 1.25 - (q.x - .2) * (.3 + .7 * s)) ) * step(.1, q.x) * step(q.x, .75)); d = max(d, smoothstep(.0, -.08, abs(q.x) - .5 * (1. - q.y)) * step(q.y, .75) * step(0., q.y));
          return mix(vec3(1., .74, .42), vec3(1., .6, .34), hash(vec2(id, 2.))) * (.62 + .3 * exp(-pow((p.y - 1.4) / 1.6, 2.))) * (1. - .78 * d * on) * (.96 + .04 * sin(uTime * 9. + id));
        }

        // A page of the Treaty: a title, lines of text, and on the third page the names and a seal.

        vec3 page(vec2 u, float id) {
          vec3 c = vec3(.92, .74, .46) * (.42 + .14 * u.y); float last = step(2.5, id) * step(id, 3.5), ink = 0., row = u.y * 44., k = floor(row), wide = .4 + .48 * hash(vec2(k, id));
          if (u.x > .1 && u.x < .9) {
            if (u.y > .86 && u.y < .93) ink = step(.2, u.x) * step(u.x, .8) * step(.28, hash(vec2(floor(u.x * 38.), id)));
            else if (u.y < .82 && u.y > mix(.1, .52, last)) ink = step(.36, fract(row)) * step(fract(row), .72) * step(.24, hash(vec2(floor(u.x * 74.), k + id * 9.))) * step(u.x, mod(k, 7.) < 1. ? wide : .9) * step(.5, mod(k, 9.));
            else if (last > .5 && u.y < .5 && u.y > .07) {
              vec2 g = vec2((u.x - .1) / .4, u.y / .085), w = floor(g), f = fract(g); float y = .5 + .24 * sin(f.x * 31. + hash(w) * 40.) * sin(f.x * 13. + hash(w + 3.) * 9.);
              ink = max(smoothstep(.09, .03, abs(f.y - y)) * step(.08, f.x) * step(f.x, .5 + .4 * hash(w)), step(f.y, .1) * step(.05, f.x) * step(f.x, .92) * .6);
            }
          }
          c *= 1. - .86 * ink;
          float s = length((u - vec2(.8, .13)) * vec2(.68, 1.)); if (last > .5) c = mix(c, vec3(.85, .1, .06) * (.6 + .4 * step(.045, s)), smoothstep(.066, .06, s));
          return c * step(.012, min(u.x, 1. - u.x));
        }
        void main() {
          vec3 eye = normalize(cameraPosition - vP), n = normalize(vN), c = vec3(0.);
          float fres = pow(max(1. - abs(dot(n, eye)), 0.), 3.), d = distance(cameraPosition, vP);
          if (vF.x < .5) c = mix(vec3(.5, .6, .7), vec3(1., .42, .26), uNight * .7 * vF.w) * (.015 + .3 * fres);
          else if (vF.x < 1.5) {
            float edge = smoothstep(.08, 0., min(vF.y, 1. - vF.y));
            float sheen = pow(max(0., sin(vP.y * .13 + (vP.x - vP.z) * .05 - uTime * .45)), 26.);
            c = vec3(1., .9, .74) * ((.035 + .03 * uNight + .55 * fres + .34 * edge) * (1.2 - .6 * vF.z) + .16 * sheen) * mix(.55, 1., uNight);
          } else if (vF.x > 8.5) {
            float line = .55 + .45 * sin(vP.y * 5.5 - uTime * 7.), band = smoothstep(.06, 0., abs(fract(vP.y / 58. - uTime * .13) - .5));
            c = mix(vec3(.15, .85, 1.), vec3(1., .3, .75), smoothstep(-6., 30., vF.z - 8.)) * (.1 + 1.1 * pow(max(1. - abs(dot(n, eye)), 0.), 1.6)) * mix(line, .6, smoothstep(300., 900., d)) * (.85 + .15 * sin(uTime * 17.) * sin(uTime * 5.3)) + vec3(.5, .9, 1.) * band * .3;
          } else if (vF.x > 7.5) {
            vec2 g = vec2(vF.y / .62, vF.z / 2.2); float word = step(.18, hash(vec2(floor(g.x / 7.), vF.w)) ) * step(.8, mod(g.x, 7.)), f = fract(g.x);
            float ink = word * step(.2, g.y) * step(g.y, .8) * step(.16, f) * step(f, .8) * step(.3, hash(vec2(floor(g.x * 3.), floor(g.y * 5.) + vF.w * 11.)));
            c = vec3(1., .74, .36) * (mix(ink, .34 * word, smoothstep(60., 260., d)) * (.7 + .5 * pow(max(0., sin(vF.y * .05 - uTime * .4)), 8.)) + .5 * smoothstep(.06, .0, min(g.y, 1. - g.y)));
          } else if (vF.x > 3.5 && vF.x < 4.5) c = page(vF.yz, vF.w) * step(0., dot(n, eye));
          else if (vF.x > 4.5) {
            vec3 v = -eye, T = normalize(vec3(n.z, 0., -n.x)), e = vec3(dot(v, T), v.y, -dot(v, n)); float far = smoothstep(350., 1100., d), id = floor(vF.w), W = fract(vF.w) * 100.;
            if (e.z < .02) discard;
            if (vF.x < 5.5) { float h = hash(vec2(id, 3.1)); c = mix(shop(vF.yz, e, W, id), mix(vec3(1., .74, .44), pick(h), .5 * step(.35, h)) * .5, far); }
            else if (vF.x < 6.5) c = mix(hall(vF.yz, e, id), vec3(1., .76, .46) * (.42 + .16 * hash(vec2(floor(vF.y / 13.), id))), far);
            else c = paper(vF.yz, id);
            c *= mix(.8, 1., uNight);
          } else if (vF.x > 2.5) {
            c = vec3(1., .82, .55) * .22 * vF.z * pow(abs(dot(n, eye)), 1.5) * (.8 + .2 * uNight);
          } else {
            vec2 g = fract(vF.yz * vec2(190., 108.)) - .5;
            float led = mix(1. - 1.5 * dot(g, g), .8, smoothstep(150., 500., d));
            c = show(vF.yz, vF.w) * led * mix(.95, .8, uNight) * smoothstep(0., .35, dot(n, eye));
          }
          gl_FragColor = vec4(c * uIn, 1.);
        }`,
    }));
    m.userData.noShadow = true;
    m.renderOrder = 3;
    K.group.add(m);
  }

  // aFx: what it is (0 pit wall, 1 dust sheet, 2 wall wash, 3 pit floor, 4 to 11 in the shader below), two coordinates, and
  // its share of the landing's heat or the number of its shuttle, bud or lamp.

  {
    const fx = [], glowPart = (g, b, kind, fn) => {
      const p = g.attributes.position, a = new Float32Array(p.count * 4);
      for (let i = 0; i < p.count; i++) a.set([kind, ...fn(p.getX(i), p.getY(i), p.getZ(i), g.attributes.uv.getX(i)), b.i === LANDING ? 1 : 0], i * 4);
      g.setAttribute('aFx', new THREE.BufferAttribute(a, 4));
      fx.push(kind === 1 ? g.toNonIndexed() : g.toNonIndexed().applyMatrix4(b.m));
    };
    for (const b of berths) {
      if (b.i !== LANDING) glowPart(new THREE.CylinderGeometry(33, 30.4, 42, 36, 3, true).translate(0, -23, 0), b, 0, (x, y, z, u) => [u * 20 - 5, y]);
      else for (let j = 0; j < 4; j++) { const [w, q] = j % 2 ? [SHAFT[1], SHAFT[0]] : SHAFT; glowPart(new THREE.PlaneGeometry(2 * w, 108, 1, 6).translate(0, -56, -q + .3).rotateY(j * Math.PI / 2), b, 0, (x, y, z, u) => [u * w / 5, y]); }
      glowPart(new THREE.PlaneGeometry(70, 11, 6, 1).translate(0, 6.4, -61.3), b, 2, (x, y) => [x, y]);
      if (b.i !== LANDING) continue;
      glowPart(new THREE.RingGeometry(3, 26, 28, 4).rotateX(-Math.PI / 2).translate(0, DEEP - 11, 0), b, 3, (x, y, z) => [x, z]);

      // The jet's light and the dust it drives off the pad, and the lamps that flash while the doors move.

      glowPart(new THREE.RingGeometry(.12, 1, 48, 8).rotateX(-Math.PI / 2).scale(210, 1, 210).translate(0, 2.2, 0), b, 12, (x, y, z) => [x / 210, z / 210]);
      { const n = K.quality === 'low' ? 18 : 36, a = new Float32Array(n * 6 * 4), g = new THREE.BufferGeometry(), p = world(b, 0, 2, 0); for (let i = 0; i < n * 6; i++) a.set([14 + i % 6 / 10, Math.floor(i / 6) / n * TAU, rnd(), 1], i * 4); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 18).map((_, i) => p.getComponent(i % 3)), 3)); g.setAttribute('aFx', new THREE.BufferAttribute(a, 4)); fx.push(g); }
      for (const a of [-1, 1]) for (const w of [-1, 1]) glowPart(new THREE.PlaneGeometry(1, 1), b, 13, (x, y) => [x * 2, y * 2]), fx.at(-1).attributes.position.array.set(Array.from({ length: 6 }, () => world(b, a * 44, 4.4, w * 31).toArray()).flat());


      // The dust sheets lie as fans in front of the hoods.

      for (const a of [-.55, 0, .55]) {
        const g = new THREE.PlaneGeometry(1, 1, 8, 10), p = g.attributes.position, keep = [];
        for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, k = p.getY(i) + .5, q = v3(u * (7 + 20 * k), 1.6, 78 + 120 * k).applyAxisAngle(UP, a).applyMatrix4(b.m); keep.push([u, k]); p.setXYZ(i, q.x, Math.max(q.y, at(q.x, q.z) + 1.2), q.z); }
        let i = 0;
        glowPart(g, b, 1, () => keep[i++]);
      }
    }
    // Extra parts name their own numbers.

    const add = (g, fn) => { const p = g.attributes.position, uv = g.attributes.uv, a = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) a.set(fn(p.getX(i), p.getY(i), p.getZ(i), uv.getX(i), uv.getY(i)), i * 4); g.setAttribute('aFx', new THREE.BufferAttribute(a, 4)); fx.push(g.index ? g.toNonIndexed() : g); return g; };
    FLIGHTS.forEach((f, i) => {
      const k = f.size ?? 1;
      for (const a of [-1, 1]) for (const q of [0, 1]) add(new THREE.PlaneGeometry(4.4 * k, 34 * k, 4, 6).translate(0, -17 * k, 0).rotateY(q * Math.PI / 2).translate(a * 6 * k, 0, 0).rotateY(Math.PI - f.go), (x, y, z, u, v) => [4, 1 - v, u * 2 - 1, i]);
      add(new THREE.PlaneGeometry(1, 1), (x, y) => [5, x * 2, y * 2, i]);
      add(new THREE.CircleGeometry(f.wide, 40).rotateX(-Math.PI / 2), (x, y, z) => [6, x / f.wide, z / f.wide, i]);
      fx.at(-1).translate(f.x, f.y + .5, f.z);
    });
    for (const [x, y, z, r, id] of BADLAMPS) { add(new THREE.CircleGeometry(r, 24).rotateX(-Math.PI / 2), (a, b, c_) => [7, a / r, c_ / r, id]); fx.at(-1).translate(x, y, z); }
    for (const [g, id] of BADSTRIPS) add(g, () => [11, 0, 0, id]);
    for (const q of [0, 1]) add(new THREE.PlaneGeometry(1, 1, 12, 4), (x, y, z, u, v) => [8, u, v * 2 - 1, 0]);
    fx.slice(-2).forEach((g, q) => { const p = g.attributes.position, a = g.attributes.aFx; for (let i = 0; i < p.count; i++) { const l = a.getY(i) * 520, w = a.getZ(i) * (3 + l * .05); p.setXYZ(i, q ? w : 0, q ? 0 : w, l); } });
    add(new THREE.RingGeometry(4, 420, 24, 6, Math.PI / 2, .7).rotateX(Math.PI / 2), (x, y, z) => [8, Math.hypot(x, z) / 420, 1 - Math.abs(Math.atan2(x, z)) / .7, 1]);
    BUDS.forEach((b, i) => { for (let k = 0; k < PETALS; k++) for (const e of [-1, 1]) add(new THREE.PlaneGeometry(1, 1, 1, 13), (x, y, z, u, v) => [9, v, k / PETALS * TAU + b.turn, i]); });
    fx.slice(-BUDS.length * PETALS * 2).forEach((g, j) => { const e = j % 2 ? 1 : -1, p = g.attributes.position, a = g.attributes.aFx; for (let i = 0; i < p.count; i++) { const b = Math.min(a.getY(i), .985), q = (e * .93 + p.getX(i) * .045) * Math.PI / PETALS, r = BR * .93 * Math.cos(b * Math.PI / 2) ** .72; p.setXYZ(i, Math.sin(q) * r, BR * 1.12 * .93 * (b * .55 + .45 * Math.sin(b * Math.PI / 2)), Math.cos(q) * r - BR); } });
    for (const e of [0, 1]) { const a = Math.PI / 2 - .42 + e * Math.PI; add(new THREE.BoxGeometry(3.4, 5.4, 3).rotateY(-a + Math.PI / 2), (x, y, z, u, v) => [10, u, v, e]); fx.at(-1).translate(TW[0] + Math.cos(a) * 13.6, TY + 42, TW[1] + Math.sin(a) * 13.6); }
    const total = fx.reduce((n, g) => n + g.attributes.position.count, 0), merged = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['aFx', 4]]) { const all = new Float32Array(total * size); let o = 0; for (const g of fx) { all.set(g.attributes[name].array, o); o += g.attributes[name].array.length; } merged.setAttribute(name, new THREE.BufferAttribute(all, size)); }
    const haze = new THREE.Mesh(merged, new THREE.ShaderMaterial({
      uniforms: { uHeat: heat, uJet: jet, uDust: dust, uWarn: warn, uTime: K.light.uTime, uFly: { value: fly }, uGround: { value: ground }, uBud: { value: buds }, uTower: { value: v3(TW[0], TY + CAB + 40, TW[1]) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 aFx; varying vec4 vF; varying float vK;
        uniform vec4 uFly[${FLIGHTS.length}], uBud[${BUDS.length}]; uniform float uGround[${FLIGHTS.length}], uTime, uWarn, uDust; uniform vec3 uTower;
        vec2 turn(vec2 xz, float a) { float c = cos(a), s = sin(a); return vec2(xz.x * c + xz.y * s, xz.y * c - xz.x * s); }
        void main() {
          vF = aFx; vK = 0.;
          vec3 p = position; vec2 flat_ = vec2(0.); int i = int(aFx.w + .5);
          if (aFx.x > 13.5) {

            // A sheet of soft puffs fans out from the pad and stays low. Each lives about a second.

            float c = floor(fract(aFx.x) * 10. + .5), k = fract(uTime * (.8 + .4 * aFx.z) + aFx.z * 7.), a = aFx.y + aFx.z * .3;
            vec2 q = vec2(c == 1. || c == 2. || c == 4. ? 1. : -1., c > 1.5 && c < 4.5 && c != 3. || c == 5. ? 1. : -1.);
            float r = 34. + 190. * (1. - (1. - k) * (1. - k));
            p += vec3(cos(a) * r, 2. + 9. * k * (.4 + aFx.z), sin(a) * r);
            flat_ = q * vec2(1.5, .55) * (9. + 26. * k);
            vF.yz = q; vK = uDust * smoothstep(0., .12, k) * (1. - k) * (1. - k);
          } else if (aFx.x > 12.5) flat_ = aFx.yz * 9. * uWarn;
          else if (aFx.x > 3.5) {
            if (aFx.x < 4.5) { vK = uFly[i].w; p.y = 2.6 + p.y * (.25 + vK); p += uFly[i].xyz; }
            else if (aFx.x < 5.5) { vK = uFly[i].w; p = uFly[i].xyz; flat_ = aFx.yz * 46. * sqrt(vK); }
            else if (aFx.x < 6.5) vK = uGround[i];
            else if (aFx.x > 7.5 && aFx.x < 8.5) { p.xz = turn(p.xz, -uTime * .8); p += uTower; }
            else if (aFx.x > 8.5 && aFx.x < 9.5) { float a = uBud[i].w * 1.12, c = cos(a), s = sin(a); p.yz = vec2(p.y * c - p.z * s, p.y * s + p.z * c); p.z += ${BR.toFixed(1)}; p.xz = turn(p.xz, aFx.z); p += uBud[i].xyz; }
            else if (aFx.x > 9.5 && aFx.x < 10.5) p.y += 66. * (1. - cos(uTime * .22 + aFx.w * 2.4));
          }
          vec4 v = modelViewMatrix * vec4(p, 1.); v.xy += flat_; v.z += length(flat_) > 0. ? 6. : 0.;
          gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: `varying vec4 vF; varying float vK; uniform float uHeat, uJet, uDust, uWarn, uTime;
        float coin(float n) { return fract(sin(n * 91.3) * 43758.5453); }
        float mesh2(vec2 i) { return fract(sin(dot(i, vec2(12.99, 78.23))) * 43758.5453); }

        // Streaks: noise long along the radius. x counts around the pad and wraps at n.

        float streak(float x, float y, float n) { float i = floor(x), j = floor(y), f = x - i, g = y - j; f *= f * (3. - 2. * f); g *= g * (3. - 2. * g); return mix(mix(mesh2(vec2(mod(i, n), j)), mesh2(vec2(mod(i + 1., n), j)), f), mix(mesh2(vec2(mod(i, n), j + 1.)), mesh2(vec2(mod(i + 1., n), j + 1.)), f), g); }
        void main() {
          vec3 col = vec3(0.);
          if (vF.x > 13.5) { float k = max(0., 1. - dot(vF.yz, vF.yz)); col = vec3(.82, .78, .7) * .3 * vK * k * k; }
          else if (vF.x > 12.5) { float r = length(vF.yz); col = vec3(1., .5, .1) * uWarn * exp(-r * r * 9.) * max(0., 1. - r) * 3. * pow(.5 + .5 * sin(uTime * 7.), 3.); }
          else if (vF.x > 11.5) {
            float r = length(vF.yz), a = atan(vF.z, vF.y) / 6.28319 + .5, run = streak(a * 70., r * 2.6 - uTime * 4.2, 70.) * .65 + streak(a * 160. + 9., r * 4. - uTime * 6.5, 160.) * .35;
            col = (vec3(.55, .74, 1.) * .55 * uJet * exp(-r * r * 22.) + vec3(.9, .84, .74) * .42 * uDust * (.12 + smoothstep(.35, .85, run)) * smoothstep(.16, .34, r) * pow(max(0., 1. - r), 1.5)) * step(r, 1.);
          } else if (vF.x < .5) {
            float d = max(-4.4 - vF.z, 0.), cone = .55 + .45 * cos(vF.y * 6.2832);
            col = vec3(1., .86, .66) * (.3 * exp(-d / 3.2) * cone + .035 * exp(-d / 14.)) * step(vF.z, -3.);
            col += vec3(1., .34, .07) * uHeat * vF.w * (.05 + .5 * smoothstep(-12., -44., vF.z));
          } else if (vF.x < 1.5) {
            float f = (1. - vF.y * vF.y) * (1. - vF.z), run = .6 + .4 * sin(vF.y * 23. + sin(vF.z * 9. - uTime * 5.) * 1.6);
            col = vec3(1., .82, .62) * f * f * run * max(uJet, uHeat * .25) * vF.w * .8;
          } else if (vF.x > 3.5) {
            float r = length(vF.yz);

            // 4 drive plume, 5 its halo, 6 the light and dust on the pad, 7 a lamp that fails, 8 the radar's sweep, 9 petal
            // lamps, 10 lift cars, 11 a window strip that fails.

            if (vF.x < 4.5) { float core = 1. - vF.z * vF.z; col = mix(vec3(.25, .5, 1.), vec3(.95, .97, 1.), core * (1. - vF.y)) * core * core * pow(max(1. - vF.y, 0.), 1.5) * vK * 2.6 * (.9 + .1 * sin(uTime * 41. + vF.y * 30.)); }
            else if (vF.x < 5.5) col = vec3(.45, .66, 1.) * vK * (.5 * exp(-r * r * 22.) + .16 * pow(max(0., 1. - r), 3.));
            else if (vF.x < 6.5) { float a = atan(vF.z, vF.y), run = .5 + .5 * sin(a * 19. + 2. * sin(r * 8. - uTime * 6.)); col = vK * (vec3(.6, .76, 1.) * .8 * exp(-r * r * 9.) + vec3(.9, .86, .78) * .5 * run * smoothstep(.12, .4, r) * pow(max(0., 1. - r), 1.4) * (.6 + .4 * sin(r * 26. - uTime * 15.))); }
            else if (vF.x < 7.5) col = vec3(1., .68, .36) * .8 * exp(-r * r * 5.) * max(0., 1. - r) * step(.3, coin(floor(uTime * 9.) + vF.w)) * step(.2, coin(floor(uTime * .6) + vF.w));
            else if (vF.x < 8.5) col = vF.w < .5 ? vec3(.5, .8, 1.) * .5 * pow(max(1. - vF.z * vF.z, 0.), 2.) * pow(max(1. - vF.y, 0.), 1.3) * smoothstep(0., .03, vF.y) : vec3(.35, .75, 1.) * .1 * vF.z * vF.z * (1. - vF.y);
            else if (vF.x < 9.5) { float x = fract(vF.y * 15.) - .5; col = vec3(1., .72, .36) * exp(-x * x * 26.) * (.3 + 1.9 * pow(max(0., cos(6.2832 * (vF.y * 1.2 - uTime * .45))), 8.)); }
            else if (vF.x < 10.5) col = vec3(.8, .92, 1.) * (.5 + .7 * step(.2, vF.z) * step(vF.z, .8));
            else col = vec3(1., .6, .26) * 1.1 * step(.4, coin(floor(uTime * (3. + 6. * coin(vF.w))) + vF.w)) * step(.35, coin(vF.w * 3.));
          } else if (vF.x > 2.5) {
            float r = length(vF.yz);
            col = vec3(1., .3, .05) * uHeat * vF.w * (.25 + .75 * exp(-pow((r - 16.) / 5., 2.))) * (.8 + .2 * sin(r * 2.4));
          } else col = vec3(1., .84, .6) * .17 * smoothstep(1., 11., vF.z) * (.5 + .5 * pow(.5 + .5 * cos(vF.y / 11.4 * 6.2832), 2.)) * (1. - smoothstep(28., 35., abs(vF.y)));
          gl_FragColor = vec4(col, 1.);
        }`,
    }));
    haze.userData.noShadow = true;
    haze.frustumCulled = false;
    K.group.add(haze);
  }

  // ---------- cards ----------

  const card = (name, kicker, at_, view, text, pri = 2) => K.place({ name, kicker, district: site.district, at: at_, view, text, pri }), over = ([x, z], h) => P(x, h, z);
  card('Starport Kaguya', 'Spaceport', v3(X, Y0 + 60, Z), { dist: 1380, az: -20, pol: 67 }, [
    'Starport Kaguya is the main port of Heinlein, and most visitors to the Moon arrive here. It fills the floor of a crater about four kilometers across. The white terminal dome stands in the middle with a ring of red lights and six tall windows, and strings of hexagonal domes run from it to the hotels on the rim. Inside, moving walkways lead from a garden to the gates.',
    'Six landing domes stand round the terminal like flower buds. Each has seven petals that fold back for a shuttle and close behind it. The Challenger ferry uses the three open pits to the southwest, where pairs of leaning masts hold a cradle on cables. The ship settles into the cradle in midair, and winches lower it to the dock.',
    'The old port was wrecked in the Battle of Kaguya, and this one was built bigger on the same ground. Guides give the date of the reopening and tend to skip the battle. Passengers with a long layover usually go to StarScape, a short walk from the terminal.',
  ], 1);
  card('The First Ferry', 'Museum ship', v3(X, Y0 + CONCOURSE.up + 66, Z), { dist: 330, az: -20, pol: 60 }, [
    'The first shuttle that flew between Kaguya and the Challenger Planetoid hangs from the crown of the terminal dome. It is a stubby lander on four legs, three times the size of the ones on the pads outside. The tube-lev stops under its nose, so it is the first ship most arrivals see, and it has not flown in decades.',
  ]);
  for (const [i, text] of [[3, 'Shuttles to the outlying domes load here, a short walk from the terminal. The tube-lev from Lunacent passes less than a hundred meters from the pad, close enough to read the numbers on the landing legs.'], [1, 'This pad takes the overflow from the landing domes. A shuttle usually waits here with its lamps on while the crew argues with traffic control about a slot.']]) {
    const [b, r] = PADS[i], [x, z] = G(b, r);
    card(`Shuttle Pad ${i + 1}`, 'Landing pad', v3(x, at(x, z) + 14, z), { dist: 260, az: -20, pol: 72 }, [text], 3);
  }
  card('StarScape Shopping', 'Retail levels', v3(SX, SY + 50, SZ), { dist: 540, az: -4, pol: 79 }, [
    'StarScape is the duty-free mall of Starport Kaguya, with dozens of retail levels wound round a glass atrium like the turns of a shell. Lit shopfronts and awnings line the promenades behind the pressure glass. On the roof a dancer made of light turns slowly and holds up a star.',
    'The lower levels sell regolith gems, perfume, luggage and watches adjusted for lunar gravity, and showrooms display the season\'s clones and bioroids. Farther up are liquid bars, where drinks are served as floating drops, and studios that tattoo in low gravity. NBN owns a large share of the Moon\'s tourist trade, and its screens cover the shoulders of the building and the pylons on the plaza. Travelers bound for Lunacent catch the tube-lev on the lowest level. The sign is easy to miss, so ask at the luggage store.',
  ]);
  card('Treaty of Heinlein', 'Memorial', v3(TX, TGY + 18, TZ), { dist: 170, az: -14, pol: 74 }, [
    'This memorial holds the treaty that ended the Worlds War. Five pages lean on a lectern inside a tomb of twelve glass blades, set on a black stepped plinth outside the shuttle terminus. A warm spotlight falls on the signatures. Names run round the floor in rings of inlaid light, and a circle of flagstaffs marks the edge.',
    'The treaty replaced the United Nations with the Universal Nations and returned Heinlein to New Angeles, which has governed it as a city district ever since. The case is kept airless so the ink will not fade. School classes come through all day with a guide. Older Loonies tend to visit late, when the floor is empty, and look for a name on the last page.',
  ]);
  card('Heinlein Authority', 'Space traffic control', v3(TW[0], TY + 130, TW[1]), { dist: 520, az: 24, pol: 78 }, [
    'The Heinlein Authority directs all space traffic around the colony from this tower. A glass cab sits on top of a tall flared stem, with the word AUTHORITY repeated on a dark band so it can be read from any side. Two lift cars run up the outside of the stem from the squat office drums at its foot.',
    'Inside the cab, controllers work at a ring of glowing consoles round a map table. They assign flight paths, log every arrival and keep open lines to the NAPD and Armstrong Base. A ship that flies without a transponder is reported to both. The radar reaches well beyond the space the Authority is allowed to police. The night shift brews real coffee, and pilots on late approaches ask about it over the radio.',
  ]);
  card('Clone Hanamachi', 'Entertainment lane', v3(HA[0] - Math.sin(HYAW) * 34, at(...HA) + 8, HA[1] + Math.cos(HYAW) * 34), { dist: 116, az: -61, pol: 87.4 }, [
    'Clone Hanamachi is an entertainment lane modeled on the old geisha quarters of Kyoto, and its performers are clones grown for the work. Two rows of tea houses with tiled roofs face each other under a long glass vault. Strings of red lanterns cross the paving between them, cherry trees stand in tubs by the doors, and shadows move behind the paper screens.',
    'A theater with three stacked roofs closes the far end, and musicians play on the stage in front of it. The clones train for years in song, dance and the serving of tea. Many share a face, so regulars learn to know them by their hands and voices. Rickshaws wait on the forecourt for guests from the port hotels. Behind the houses are raked gravel gardens and a pond with a small bridge, where the staff take their breaks.',
  ]);
  card('Flying Saucer Diner', 'Diner', v3(FX - 14, FY + 17, FZ + 8), { dist: 150, az: -10, pol: 76 }, [
    'A tilted chrome saucer on three legs houses this tourist diner on the southeast side of the port. Colored lamps chase each other round its rim, and a small green alien sits on top of the sign by the road. Hoppers park in an arc outside, the way cars once did at drive-ins.',
    'The waiters wear antennae on springs, and the menu is written in Loonie slang that no Loonie uses. Martin Cho, the manager, finds the whole place tacky and says so to customers. The menu describes a family business, but a company called DineCo owns the place, and a larger corporation owns DineCo. Tourists take the booths at the windows, while dock crews coming off shift sit at the counter and order the noodles.',
  ]);
  card('Tycho Hilton', 'Hotel', over(G(346, 2024), 80), { dist: 480, az: -9, pol: 82 }, [
    'The Tycho Hilton is a luxury hotel on the rim of the port crater. Its three towers curve like white sails, the tallest in the middle, with lit rooms showing through slits between the ribs. Cars pull up under a canopy on the port side.',
    'The best rooms face north across the plain to Lunacent, where the spires rise under their dome. The Earth stays at the same place in the sky, so the hotel can promise it to every guest on that side for the whole stay. A bar deck with a glass floor sticks out over the slope on three struts. Guests change into slippers before they walk on it, and first-timers mostly keep to the edge near the door.',
  ]);
  card('Lunar Madre', 'Hotel', over(G(17, 2020), 85), { dist: 440, az: 6, pol: 82 }, [
    'Next along the rim from the Hilton stands the Lunar Madre, a cheaper hotel built as an upright crescent moon. Pink light traces both edges of the crescent, and the rooms fill the curve between them. A glass ball rests in its lap and holds the ballroom, where couples dance under a chandelier to a five-piece band.',
    'The band plays its waltzes slowly, because dancers take longer to come down in lunar gravity. Newcomers can book a lesson in the afternoon. The hotel gets a lot of wedding parties and families, and it is noisy until late. Families usually ask for the lower end of the crescent, where the rooms have bunk beds. The view over the plain to Lunacent is as good as the Hilton\'s.',
  ]);
  card('IFT Estelar', 'Free trader', v3(EST[0], EY + 18, EST[1]), { dist: 210, az: -92, pol: 74 }, [
    'The IFT Estelar is a free trader that hauls cargo between Luna and Mars. She stands on the far pad of the private docks with her ramp down, a crew module at one end, three engine bells at the other and a spine of clamped cargo pods between them. A gantry leans over the hull, and the floodlights beside it keep cutting out.',
    'Captain Tahmina Hashmi flies her with a crew of four. Most freight for Mars goes in unmanned pods, which cost less, so the Estelar carries the urgent loads and the ones that need a person to sign for them. TransTec Interstellar holds the title to the ship, and Hashmi reports her earnings to them after each run. Between runs the crew sleep aboard to save the price of a hotel.',
  ]);

  // ---------- each frame ----------

  // since is the time from touchdown while a flight runs, which calls landing() every frame, and null otherwise. landed is
  // the clock at the last touchdown. With no landing the ferry rests in its hangar.

  let landed = -1e3, since = null, now = 0, cold = false;
  const RESTING = 60, scorch = new THREE.Color(), spin = new THREE.Matrix4();

  // How far the landing cradle hangs from its rest, a seconds after touchdown: du, height, dv.

  const dip = (a, out) => { const calm = Math.exp(-a / 26); return out.set(1.6 * calm * Math.sin(a * TAU / 44), -2.4 * Math.exp(-a / 8) * Math.sin(a * 1.1), .9 * calm * Math.sin(a * TAU / 44)); };
  const CYCLE = 260;

  // The landing berth a seconds after touchdown. The cradle takes the weight, comes down on its ties to the posts, casts
  // the ties off and rides the rails into the hangar, and the doors shut over it. A flight home runs this backwards.

  function lower(a) {
    const o = dip(Math.min(Math.max(a, 0), RESTING), _s), calm = 1 - smooth(1.4, 5, a), ease = x => x * x * x * (x * (x * 6 - 15) + 10);
    const down = smooth(1.4, 5.4, a), sink = ease(Math.min(1, Math.max(0, (a - 6.2) / 8.8))), h = lerp(lerp(HIGH, LOW, down), DEEP, sink) + o.y * calm, close = smooth(14, 19, a);
    hang(1, h, o.x * calm, o.z * calm, smooth(5.2, 6.8, a));
    shut(1 - close, h);
    warn.value = smooth(5, 6, a) * (1 - smooth(19, 20.5, a));
  }

  // A flight's share of its way up, 0 on the pad: it leaves in the first part of its period and is back near the end.

  // A greeting shuttle at u of its way, 0 on the pad and 1 at the top. It climbs at 45 m/s past the terminal and
  // speeds up again from 14 s on. It is at the top after FLY seconds, stays away until AWAY seconds after its start, and is
  // back on the pad 6 s or more before the next one.

  const FLY = 21.5, AWAY = 85, rise = a => (a < 4 ? 5.625 * a * a : 45 * a - 90 + 11 * Math.max(0, a - 14) ** 2);
  function greet(f, dt = 0) {
    const gap = f.ago + f.to, a = (f.ago + f.lead + dt) % gap, back = Math.min(AWAY, gap - FLY - 6);
    return Math.max(0, Math.min(1, a / FLY, 1 - (a - back) / FLY));
  }
  const placed = (f, u, out) => { const [h, d] = f.out ? [rise(u * FLY), f.out * rise(u * FLY) / 1500] : [1500 * u ** 1.6, 3800 * u ** 2.6]; return out.set(f.x + Math.sin(f.go) * d, f.y + h, f.z - Math.cos(f.go) * d); }, _w = new THREE.Vector3();
  let calls = [], cuts = null, shown = -1e9;

  const climb = (f, t) => { if (f.out) return greet(f, t - now); const w = ((t + f.off) % f.T + f.T) % f.T / f.T; return w < .4 ? smooth(.12, .4, w) * (w > .12 ? 1 : 0) : w < .62 ? 1 : 1 - smooth(.62, .9, w); };

  return {
    // t seconds, dt since the last frame, cam the camera, d its distance from the center.

    update(t, dt, cam, d) {
      now = t;

      // The shops ring a rider in the terminal, so they shine less there than they do through the dome from outside.

      { const c = cam.position, r = Math.hypot(c.x - X, c.z - Z); inHall.value = c.y < Y0 + 38 + DH ? lerp(.2 + .24 * K.light.uNight.value, 1, smooth(DR - 10, DR + 20, r)) : 1; }
      let a = Math.min(RESTING, t - landed);
      if (since !== null) { a = since; landed = a < 0 ? -1e3 : t - a; since = null; } else { jet.value = 0; ferries[1].visible = true; }

      // The dust follows the jet, and settles about a second after it.

      dust.value += (jet.value - dust.value) * (1 - Math.exp(-dt / (jet.value > dust.value ? .15 : .5)));
      heat.value = a < 0 ? smooth(-3, 0, a) : cold ? 0 : Math.exp(-a / 4.5);
      lower(a);
      cradles.setColorAt(1, scorch.setRGB(1 + .5 * jet.value, 1 + .9 * jet.value, 1 + 1.5 * jet.value));
      cradles.instanceColor.needsUpdate = true;

      // The working berth lowers its ferry to the dock, unloads it and hauls it up again.

      const w = t % CYCLE, up = 1 - smooth(20, 60, w) + smooth(190, 230, w), h = lerp(LOW, HIGH, up), k = up * up;
      hang(0, h, 1.3 * k * Math.sin(t * TAU / 44), .6 * k * Math.sin(t * TAU / 44 + 1));
      cradles.instanceMatrix.needsUpdate = ties.instanceMatrix.needsUpdate = ferries[0].instanceMatrix.needsUpdate = ferries[1].instanceMatrix.needsUpdate = true;
      for (const l of locals) { const on = Math.hypot(cam.position.x - l.x, cam.position.z - l.z, cam.position.y - Y0) < l.dist; for (const m of l.ms) m.visible = on; }
      if (strollers.visible = indoors.some(p => p.distanceToSquared(cam.position) < 9e5)) march(walks, strollers, t);
      if (hikers.visible = d < 1300) march(hikes, hikers, t);
      if (d > 9000) return;

      // Shuttles rise on their own jets, then lean and run for the rim. A landing dome opens while its
      // shuttle is close and shuts behind it.

      // Another clock takes over when a visitor boards or leaves a train. A shuttle then flies on to its new place.

      for (const f of SHOWS) {
        const list = calls.filter(c => c.f === f), jump = t - shown > 1 || cuts !== list[0]?.cuts && list[0]?.cuts > 0;
        f.ago = Math.min(5e5, ...list.map(c => c.ago)); f.to = Math.min(1e6, ...list.map(c => c.to));
        const u = greet(f), most = Math.max(.12 * dt, Math.min(.6 * dt, 1.5 * Math.abs(u - f.want)));
        f.u = jump ? u : f.u + Math.max(-most, Math.min(most, u - f.u));
        f.want = u;
      }
      shown = t;
      cuts = calls[0]?.cuts;

      for (let i = 0; i < FLIGHTS.length; i++) {
        const f = FLIGHTS[i], u = f.out ? f.u : climb(f, t), rise = placed(f, u, _p).y - f.y, size = u > .97 ? 0 : f.size ?? 1;
        _e.set(.35 * Math.sin(Math.PI * u), Math.PI - f.go, 0, 'YXZ');
        fliers.setMatrixAt(i, _m.compose(_p, _q.setFromEuler(_e), _s.set(size, size, size)));
        const push = size && u > 0 ? Math.min(1, u * 400) * (.4 + .6 * Math.max(Math.exp(-rise / 260), climb(f, t + .3) > u ? .8 : 0)) : 0;
        fly[i].set(_p.x, _p.y, _p.z, push);
        ground[i] = push * Math.max(0, 1 - rise / 95);
        if (f.bud !== undefined) {
          let open = 0;
          for (let k = -9; k < 10; k += 9) { const q = climb(f, t + k); if (q > 0 && q < .6) open = 1; }
          const b = moving[f.bud];
          b.now = lerp(b.now ?? open, open, Math.min(1, dt / 2.2));
          buds[BUDS.indexOf(b)].w = b.now;
          for (let j = 0; j < PETALS; j++) swing.setMatrixAt(f.bud * PETALS + j, petalAt(b, j, b.now));
        }
      }
      fliers.instanceMatrix.needsUpdate = swing.instanceMatrix.needsUpdate = true;

      radar.rotation.y = -t * .8;
      wheel.matrix.copy(tilt).multiply(spin.makeRotationY(t * .5));
      wheel.matrixWorldNeedsUpdate = true;
    },

    // The trains' arrivals in the terminal, each frame before update() (calls() in loop.js).

    arrivals(list) { calls = list.map(c => ({ ...c, f: ahead(c.x, c.z, ...c.dir) })); },

    // Where the shuttle ahead of a train at (x, z) is, which heads (dx, dz), or null.

    watch(x, z, dx, dz) { const f = ahead(x, z, dx, dz); return f && placed(f, f.u, _w).setY(_w.y + 7); },

    // Empties the landing cradle before a flight's first frame here.

    berth(on) { ferries[1].visible = !on; },

    // The height of a landed ferry's middle over the ground, and the seconds since the last touchdown.

    rest: HIGH + RIDE,
    since: () => Math.min(RESTING, now - landed),

    // The flight calls this each frame before update() with the seconds since touchdown, negative before it, its throttle
    // k and the ferry's height over the cradle. home marks a flight home, whose pit is still cold. The port's own ferry shows from touchdown on.

    landing(a, k = 0, high = 0, home = false) {
      since = a; cold = home;
      ferries[1].visible = a >= 0;
      jet.value = k * Math.max(0, 1 - Math.max(0, high) / 260) ** 2;
    },
  };
}
