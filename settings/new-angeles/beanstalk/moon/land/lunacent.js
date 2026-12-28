// Lunacent, Heinlein's hub: a ribbed glass dome 1.4 km across over a small city. The place and its landmarks are canon.
// Every shape, the street plan and the sign texts are INVENTED.
//
// Local coordinates: x east and z south of the site's center. The city stands on a level floor at F, a little over the
// land. Its walls share one mesh and one material that draws windows from each wall's own coordinates. The floor takes
// its streets and their light from two painted canvases. The rest uses the kit.
//
// The Tube-lev Loop (loop.js) comes up out of its tunnel on the avenue south of the Columbiad Arcology, stops between
// the park and New Angeles Plaza, and goes under again beside the arcology. The city is laid out round it.

import { PLAN, SITES } from '../layout.js';
import { ARC, DOME, floorOf, PLAZA, SUBS } from '../floor.js';
import { rampOf, ridePath } from '../ride-path.js';
import { SPAN, WIDE } from '../station.js';
import { ico, oct } from '../solid.js';

export const site = { ...SITES.lunacent, accent: 0x9fd4ff };

const [CX, CZ] = [site.x, site.z], R = DOME, COLLAR = 16, SHARE = .5, EDGE = 622, LOOP = 655, TAU = Math.PI * 2;

// The park's center line with its half width.

const PARK = [[-650, -170], [-430, -50], [-210, 48], [10, 92], [210, 62], [420, 66], [650, 150]], GREEN = 50;

// Avenues as lines: a point, a bearing in degrees from east toward south, and the half width. The first one carries the
// Tube-lev Loop between its lanes.

const AVENUES = [[151, 520, 78.2, 17], [20, -110, 28, 11], [20, -110, 148, 11], [0, 330, 8, 9], [-300, 0, 66, 8], [0, -340, -9, 9], [340, 0, 108, 8]];

// Styles of a wall: what the wall shader draws on it. PLAIN is trim, LAMP glows in its own color.

const ROOF = 0, TENEMENT = 1, OFFICE = 2, FLATS = 3, VILLA = 4, CIVIC = 5, SLAB = 6, SCREEN = 7, WATER = 8, PLAIN = 9, LAMP = 10, TICKER = 11;

// A wall whose seed is FLOOD or more has lamps at its foot that wash up over it.

const FLOOD = 200;

// Lines out of the dome, by the bearing of the place they lead to.

const GATES = [['HARRIMAN', SITES.harriman], ['KAGUYA', SITES.kaguya], ['DOCKLANDS', SITES.framauro], ['MELANGE', SITES.hbrd], ['SUNWOODS', SITES.sunwoods], ['ANGEL ARENA', SITES.arena]];

const NOISE = 'float soft(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3. - 2. * f); return mix(mix(cell(i), cell(i + vec2(1, 0)), f.x), mix(cell(i + vec2(0, 1)), cell(i + 1.), f.x), f.y); }';
const STREET = `
  ${NOISE}
  vec3 streetLight(vec2 q) {
    float show = exp(-dot(q - vec2(-300., -330.), q - vec2(-300., -330.)) / 38000.), cool = exp(-dot(q - vec2(230., 200.), q - vec2(230., 200.)) / 60000.);
    vec3 c = mix(vec3(1., .62, .3), vec3(.5, .76, 1.), smoothstep(.25, .75, cool));
    return mix(c, mix(vec3(1., .26, .62), vec3(1., .74, .16), smoothstep(.4, .6, soft(q / 60.))), smoothstep(.12, .5, show));
  }`;

export default async function build(K) {
  const { THREE, V, HUE, at, rnd, lerp, ring, face } = K;
  const F = floorOf(at.land, site);
  const W = (x, h, z) => new V(CX + x, F + h, CZ + z), pick = a => a[Math.floor(rnd() * a.length)];
  const vault = r => COLLAR + R * SHARE * Math.sqrt(Math.max(0, 1 - (r / R) ** 2));

  // ---------- the plan: convex lots between avenues ----------

  // The Loop's way through the city, a point every 6 m: x, z, the level unit vector r to its right, its height h over
  // the floor, and the room it needs to each side. ramp marks a trench or a hood, shut a
  // hood alone, hall a station.

  const HOOD = 20, loop = ridePath(PLAN, at), rail = [], ramps = loop.portals.filter(p => Math.hypot(p.x - CX, p.z - CZ) < EDGE).map(p => { const { into, open, hood, shut } = rampOf(loop, p), a = p.s + into * open, b = p.s + into * (shut + 6), c = p.s + into * hood; return [Math.min(a, b), Math.max(a, b), Math.min(b, c), Math.max(b, c)]; });
  const railAt = s => { const p = loop.sample(s), l = Math.hypot(p.dir[0], p.dir[2]); return { x: p.x - CX, z: p.z - CZ, r: [-p.dir[2] / l, p.dir[0] / l], h: p.y - F, s }; };
  for (let s = 0; s < loop.len; s += 6) {
    const p = railAt(s);
    if (Math.hypot(p.x, p.z) > EDGE + 20) continue;
    const ramp = ramps.some(([a, b]) => s >= a - 3 && s <= b + 3), shut = ramps.some(([, , a, b]) => s >= a && s <= b), hall = loop.stops.some(o => !o.under && Math.abs(o.s - s) < SPAN / 2 + 3);
    if (ramp || p.h > 0) rail.push({ ...p, ramp, shut, hall, room: hall ? WIDE : ramp ? HOOD : 9 });
  }

  // Whether a point lies within m meters of the room that the points of the way with f(o) take.

  const onRail = (x, z, m = 0, f = () => true) => rail.some(o => f(o) && Math.hypot(x - o.x, z - o.z) < o.room + m), broad = o => o.ramp || o.hall, sunk = o => o.ramp;

  // The part of a polygon where n . (p - c) >= gap.

  const clip = (poly, cx, cz, nx, nz, gap = 0) => {
    const out = [], d = poly.map(([x, z]) => (x - cx) * nx + (z - cz) * nz - gap);
    poly.forEach((a, i) => {
      const j = (i + 1) % poly.length, b = poly[j];
      if (d[i] >= 0) out.push(a);
      if (d[i] >= 0 !== d[j] >= 0) { const k = d[i] / (d[i] - d[j]); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); }
    });
    return out.filter((p, i) => { const q = out[(i + 1) % out.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > .6; });
  };
  const area = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
  const mid = p => { let x = 0, z = 0, s = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length], c = a[0] * b[1] - b[0] * a[1]; x += (a[0] + b[0]) * c; z += (a[1] + b[1]) * c; s += c; }); return [x / s / 3, z / s / 3]; };
  const inset = (poly, g) => { let p = poly; for (let i = 0; i < poly.length && p.length > 2; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); p = clip(p, a[0], a[1], -(b[1] - a[1]) / L, (b[0] - a[0]) / L, g); } return p; };
  const inner = poly => { const [x, z] = mid(poly); return Math.min(...poly.map((a, i) => { const b = poly[(i + 1) % poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return Math.abs((x - a[0]) * (b[1] - a[1]) - (z - a[1]) * (b[0] - a[0])) / L; })); };
  const axis = poly => { let best = 0, d = [1, 0]; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > best) { best = L; d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; } }); return d; };
  const nearPark = (x, z) => {
    let best = [1e9, 0, 0];
    for (let i = 0; i < PARK.length - 1; i++) { const [ax, az] = PARK[i], [bx, bz] = PARK[i + 1], k = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2))), px = ax + (bx - ax) * k, pz = az + (bz - az) * k, d = Math.hypot(x - px, z - pz); if (d < best[0]) best = [d, px, pz]; }
    return best;
  };

  // Ground kept free: circles, the park and the plaza. free() trims a lot to what stands outside, or drops it.

  const rounds = [[...ARC, 146], [-92, -232, 27], [140, -246, 25], ...SUBS.map(([x, z, r]) => [x, z, r + 9])];
  const kept = (x, z, m = 0) => onRail(x, z, m, broad) || rounds.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + m) || nearPark(x, z)[0] < GREEN + m || Math.abs(x - PLAZA[0]) < PLAZA[2] + m && Math.abs(z - PLAZA[1]) < PLAZA[3] + m;
  const free = poly => {
    for (const [a, b, r] of rounds) { if (poly.length < 3) return poly; const [x, z] = mid(poly), d = Math.hypot(x - a, z - b); if (d < r * .9) return []; if (d < r + 70) poly = clip(poly, a, b, (x - a) / d, (z - b) / d, r); }
    if (poly.length < 3) return poly;
    let [x, z] = mid(poly);
    const [d, px, pz] = nearPark(x, z);
    if (d < GREEN * .8) return [];
    if (d < GREEN + 70) poly = clip(poly, px, pz, (x - px) / d, (z - pz) / d, GREEN + 5);
    if (poly.length < 3) return poly;
    [x, z] = mid(poly);
    const u = (x - PLAZA[0]) / PLAZA[2], w = (z - PLAZA[1]) / PLAZA[3];
    if (Math.max(Math.abs(u), Math.abs(w)) < 1) return [];
    if (Math.max(Math.abs(u) * PLAZA[2] - PLAZA[2], Math.abs(w) * PLAZA[3] - PLAZA[3]) < 60) poly = Math.abs(u) * PLAZA[2] - PLAZA[2] > Math.abs(w) * PLAZA[3] - PLAZA[3] ? clip(poly, PLAZA[0], PLAZA[1], Math.sign(u), 0, PLAZA[2] + 8) : clip(poly, PLAZA[0], PLAZA[1], 0, Math.sign(w), PLAZA[3] + 8);
    return poly;
  };

  // A lot's parts to the left and right of the Loop.

  const gap = (poly, x, z) => { let d = 1e9, side = 1; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], u = b[0] - a[0], w = b[1] - a[1], k = Math.min(1, Math.max(0, ((x - a[0]) * u + (z - a[1]) * w) / (u * u + w * w))); d = Math.min(d, Math.hypot(a[0] + u * k - x, a[1] + w * k - z)); if ((x - a[0]) * w - (z - a[1]) * u > 0) side = -1; }); return side > 0 ? 0 : d; };
  const beside = poly => {
    if (poly.length < 3) return [];
    const hit = rail.filter(o => gap(poly, o.x, o.z) < o.room + 3);
    return hit.length ? [-1, 1].map(s => hit.reduce((p, o) => p.length > 2 ? clip(p, o.x, o.z, s * o.r[0], s * o.r[1], o.room + 3) : p, poly)) : [poly];
  };

  let blocks = [Array.from({ length: 72 }, (_, i) => [Math.cos(i / 72 * TAU) * EDGE, Math.sin(i / 72 * TAU) * EDGE])];
  for (const [x, z, deg, w] of AVENUES) { const a = deg / 360 * TAU, n = [-Math.sin(a), Math.cos(a)]; blocks = blocks.flatMap(b => [clip(b, x, z, ...n, w), clip(b, x, z, -n[0], -n[1], w)]).filter(b => b.length > 2); }
  const lots = [];
  const split = (poly, depth) => {
    if (poly.length < 3) return;
    const A = area(poly);
    if (A < 420) return;
    if (depth > 9 || A < 1500 + 1900 * rnd()) { for (const p of beside(free(inset(poly, .6)))) if (p.length > 2 && area(p) > 330 && inner(p) > 7) lots.push(p); return; }
    const [dx, dz] = axis(poly), t = poly.map(([x, z]) => x * dx + z * dz), s = poly.map(([x, z]) => -x * dz + z * dx), lt = Math.max(...t) - Math.min(...t), ls = Math.max(...s) - Math.min(...s);
    const [nx, nz, v] = lt > ls ? [dx, dz, t] : [-dz, dx, s], c = lerp(Math.min(...v), Math.max(...v), .38 + .24 * rnd()), w = A > 26000 ? 7 : A > 8000 ? 5 : 2.2;
    split(clip(poly, nx * c, nz * c, nx, nz, w), depth + 1);
    split(clip(poly, nx * c, nz * c, -nx, -nz, w), depth + 1);
  };
  for (const b of blocks) split(b, 0);

  await K.rest();

  // ---------- walls ----------

  // Every wall carries its place along the wall and up it, its width and height, and its style, seed, storey and lit
  // share. A roof carries its plan coordinates and the distance to its edge. Polygons run from east toward south.

  // base shows at any distance. fine holds the relief that only shows close by; detail() builds into it.

  const store = () => ({ pos: [], nor: [], col: [], fce: [], mod: [] }), base = store(), fine = store(), _c = new THREE.Color(), _n = new V();
  let to = base;
  const detail = f => { to = fine; f(); to = base; };

  const vert = (x, y, z, n, f, m) => { to.pos.push(CX + x, F + y, CZ + z); to.nor.push(n.x, n.y, n.z); to.col.push(_c.r, _c.g, _c.b); to.fce.push(...f); to.mod.push(...m); };
  const wall = (a, b, c, d, y0, y1, m) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), lean = Math.hypot((c[0] + d[0] - a[0] - b[0]) / 2, (c[1] + d[1] - a[1] - b[1]) / 2), H = Math.hypot(y1 - y0, lean);
    _n.set((b[1] - a[1]) / L, 0, -(b[0] - a[0]) / L);
    const tilt = ((a[0] + b[0] - c[0] - d[0]) * _n.x + (a[1] + b[1] - c[1] - d[1]) * _n.z) / 2;
    const n = _n.clone().multiplyScalar(y1 - y0).add(new V(0, tilt, 0)).normalize(), v = [[...b, y0, L, 0], [...a, y0, 0, 0], [...d, y1, 0, H], [...c, y1, L, H]];
    for (const i of [0, 1, 2, 0, 2, 3]) vert(v[i][0], v[i][2], v[i][1], n, [v[i][3], v[i][4], L, H], m);
  };
  const UP = new V(0, 1, 0);
  const roof = (p, y, kind, seed, style = ROOF, lit = 0) => {
    const [x, z] = mid(p), e = inner(p);
    p.forEach((a, i) => { const b = p[(i + 1) % p.length]; vert(x, y, z, UP, [x, z, e, 0], [style, seed, kind, lit]); vert(b[0], y, b[1], UP, [...b, 0, 0], [style, seed, kind, lit]); vert(a[0], y, a[1], UP, [...a, 0, 0], [style, seed, kind, lit]); });
  };

  // A block on polygon p from y0 to y1, its top polygon q if it leans. top is the roof's kind: 0 plain, 1 garden, 2 none.

  const block = (p, y0, y1, { style = FLATS, color = 0xd0cdc6, storey = 3.7, lit = .5, top = 0, q = p, cap = null, seed = rnd() * 90 } = {}) => {
    _c.set(color);
    p.forEach((a, i) => { const j = (i + 1) % p.length; wall(a, p[j], q[j], q[i], y0, y1, [style, seed + i * 1.7, storey, lit]); });
    _c.set(cap ?? (top === 1 ? 0x44602f : pick([0x7c7a77, 0x6a6a6c, 0x8a8278, 0x5c6066])));
    if (top < 2) roof(q, y1, top, seed, style > WATER ? style : ROOF, lit);
  };
  const disc = (x, z, r, n = 16, turn = 0) => Array.from({ length: n }, (_, i) => [x + Math.cos(turn + i / n * TAU) * r, z + Math.sin(turn + i / n * TAU) * r]);
  const rect = (x, z, w, d, yaw = 0) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * w / 2 * Math.cos(yaw) - b * d / 2 * Math.sin(yaw), z + a * w / 2 * Math.sin(yaw) + b * d / 2 * Math.cos(yaw)]);


  // Trim, lamp strips, people, and a relief of ribs and floor bands round a rectangle. A lamp's storey is its mode:
  // 0 steady, 1 pulses run up it, 2 police blink.

  const trim = (p, y0, y1, color, o = {}) => block(p, y0, y1, { style: PLAIN, color, cap: color, lit: 0, storey: 0, ...o });
  const lamp = (p, y0, y1, color, glow = 1, o = {}) => block(p, y0, y1, { style: LAMP, color, cap: color, lit: glow, storey: 0, ...o });
  const COATS = [0xe6e2d8, 0xb06a3c, 0x4a7fa3, 0xd9b25c, 0x9a4a6a, 0x5c6470, 0x3a7472];
  const person = (x, y, z, c = pick(COATS)) => { const a = rnd() * TAU; trim(rect(x, z, .5, .32, a), y, y + 1.45, c); trim(rect(x, z, .26, .26, a), y + 1.5, y + 1.8, 0xb98a68); };
  const round4 = (x, z, w, d, step, f) => { for (const [nx, nz, L, D] of [[1, 0, d, w], [-1, 0, d, w], [0, 1, w, d], [0, -1, w, d]]) for (let i = 0, n = Math.round(L / step); i <= n; i++) { const o = (i / n - .5) * L; f(x + nx * D / 2 + nz * o, z + nz * D / 2 + nx * o, nx, nz); } };

  // More detail near the plaza and the park. It draws its numbers from own, so the city's plan stays as it is.

  let draw = 7;
  const own = () => { draw = draw * 48271 % 2147483647; return draw / 2147483647; };
  const some = a => a[Math.floor(own() * a.length)], bit = (p, y0, y1, color, o = {}) => trim(p, y0, y1, color, { seed: own() * 90, ...o }), glim = (p, y0, y1, color, glow, o = {}) => lamp(p, y0, y1, color, glow, { seed: 0, ...o });
  const front_ = (x, z) => Math.abs(x - PLAZA[0]) < PLAZA[2] + 130 && Math.abs(z - PLAZA[1]) < PLAZA[3] + 130 || nearPark(x, z)[0] < GREEN + 55 && Math.abs(x) < 400;

  // The NAPD's armor: deep fins, a heavy band every third floor, raised plates and lit slots of different lengths.

  const armor = (x, z, w, d, y0, y1, color) => {
    round4(x, z, w, d, 6.6, (a, b, nx) => trim(rect(a, b, nx ? 3 : 1, nx ? 1 : 3), y0, y1 + 1.6, color, { seed: FLOOD }));
    for (let y = y0 + 11.6; y < y1 - 2; y += 13.5) trim(rect(x, z, w + 2, d + 2), y, y + 1.7, color, { seed: FLOOD, cap: 0x2c3136 });
    for (const [nx, nz, L, D] of [[1, 0, d, w], [-1, 0, d, w], [0, 1, w, d], [0, -1, w, d]]) for (let i = 0, n = Math.round(L / 6.6); i < n; i++) for (let y = y0 + 1.2, f = 0; y < y1 - 3; y += 4.5, f++) {
      const o = ((i + .5) / n - .5) * L, k = own(), at_ = (out, len, thick) => rect(x + nx * (D / 2 + out) + nz * o, z + nz * (D / 2 + out) + nx * o, nx ? thick : len, nx ? len : thick);
      if (k < .3) trim(at_(.5, 5.2, 1), y, y + 3.4, k < .12 ? 0x7e8790 : 0x3c444c, { seed: FLOOD });
      else if (k < .5) lamp(at_(.35, k < .4 ? 5 : 2.4, .3), y + 1.8, y + 2.35, k < .33 ? 0xffd9a0 : 0xb4d8ff, .45 + own() * .6, { seed: 0 });
    }
  };

  // ---------- the blocks ----------

  const spills = [], PALE = [0x9c9890, 0x8b9096, 0x857e72, 0x747b84, 0x978e7e, 0x666b72], BRIGHT = [0x8c4030, 0x9a6632, 0x3c5a7c, 0x5c4a78, 0x346664, 0x8c7a48];
  const trees = [], yard = K.near(3600);
  const plant = (x, y, z, s = 1) => trees.push([x, y, z, s * (.8 + .45 * rnd()), rnd() * TAU]);

  // Roof plant, a parapet and floor bands for the blocks round the plaza and the park.

  const dress_ = (p, y) => {
    const [x, z] = mid(p), e = inner(p), [dx, dz] = axis(p), yaw = Math.atan2(dz, dx), hue = some([0xffb060, 0x9fd0ff, 0xffc98a, 0xff7ab8]), rim = own() < .45;
    const spot = (u, v) => [x + dx * u * e - dz * v * e, z + dz * u * e + dx * v * e], put_ = (u, v, w, d, y1, c, o) => bit(rect(...spot(u, v), w, d, yaw), y, y + y1, c, o);
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.atan2(b[1] - a[1], b[0] - a[0]), u = (a[0] + b[0]) / 2, w = (a[1] + b[1]) / 2;
      bit(rect(u, w, L + .8, .9, t), y - .7, y + 1.1, 0x4a4c50);
      if (rim) glim(rect(u, w, L + .5, 1.1, t), y + .1, y + .35, hue, .9, { top: 2 });
      for (const k of [1, 2, 3]) if (y - k * 11 > 12) bit(rect(u, w, L + .5, .9, t), y - k * 11 - .5, y - k * 11, 0x54575c);
    });
    for (let i = 0; i < 4 + e * .25; i++) {
      const u = (own() - .5) * 1.5, v = (own() < .5 ? -1 : 1) * (.42 + own() * .34), k = own();
      if (k < .26) { put_(u, v, 3.4, 2.2, 1.7, some([0x8d9196, 0x74706a, 0x9a9384])); glim(rect(...spot(u, v), 2.4, 1.4, yaw), y + 1.7, y + 1.8, 0x9fc4e0, .16); }
      else if (k < .42) { put_(u, v, 2.6, 2.6, .8, 0x3c3f44); bit(disc(...spot(u, v), 1.5, 9), y + .8, y + 4, some([0xa8a092, 0x8a5a3c, 0x7f8f96])); }
      else if (k < .6) { put_(u, v, 5.2, 2.8, .5, 0x34373c); glim(rect(...spot(u, v), 4.6, 2.2, yaw), y + .5, y + .7, own() < .6 ? 0xffc27a : 0xa8d4ff, .5); }
      else if (k < .76) for (const q of [-.12, .12]) bit(rect(...spot(u, v + q), 5, 1.5, yaw), y + .3, y + 1.3, 0x16233c, { cap: 0x1d3050 });
      else if (k < .88) put_(u, v, Math.min(e * .8, 9), .8, 1, 0x7f8388);
      else { put_(u, v, .3, .3, 7 + own() * 6, 0x5a5d62); put_(u, v, 2.4, .2, 5, 0x5a5d62); }
    }
  };
  const kitOn = (p, y) => {
    const [x, z] = mid(p), e = inner(p);
    if (e < 5) return;
    if (front_(x, z)) detail(() => dress_(p, y));
    const [dx, dz] = axis(p), yaw = Math.atan2(dz, dx), o = { color: pick(PALE), kind: 2, yaw };
    K.box(CX + x + dx * e * .3, F + y - .2, CZ + z + dz * e * .3, e * .7, 2.4 + rnd() * 2.6, e * .5, o);
    if (rnd() < .5) yard.drum(CX + x - dx * e * .4, F + y - .2, CZ + z - dz * e * .4, 1.9, 1.9, 3.4, { seg: 10, color: 0xb9b2a4, kind: 2 });
    if (rnd() < .3) { const h = 9 + rnd() * 14, b = W(x - dx * e * .2, y, z - dz * e * .2); K.bar(b, b.clone().add(new V(0, h, 0)), .22, { px: 1.1, gone: 5000, color: HUE.foil }); if (rnd() < .5) K.beacon(b.clone().add(new V(0, h + .5, 0)), HUE.ruby, { size: .8, mode: 'blink', rate: .4, phase: rnd() }); }
  };
  const board = (u, w, nx, nz, bw, y0, h = 99) => {
    const bh = Math.min(bw * .625, h - y0 - 2), yaw = Math.atan2(-nx, nz), wd = bh / .625;
    if (bh < 7) return;
    trim(rect(u + nx * .9, w + nz * .9, wd + 1.6, 1.2, yaw), y0 - .8, y0 + bh + .8, 0x17181b);
    block(rect(u + nx * 1.6, w + nz * 1.6, wd, .3, yaw), y0, y0 + bh, { style: SCREEN, color: 0x111111, top: 2, seed: rnd() * 90 });
    spills.push([u + nx * 11, w + nz * 11, wd * 1.1]);
  };

  // A shop front on an avenue: awnings and door lamps close by, a neon name or an upright sign over the door.

  const NAMES = ['NOODLES', 'CLINIC', 'AIR & WATER', 'SUIT REPAIR', 'HOTEL', 'TEA', 'DUMPLINGS', 'LOANS', 'KARAOKE', 'ZERO BAR', 'TAILOR', 'PAWN', 'GYM', 'SEALS', 'OPTICS', 'BAKERY'], NEON = [0xff5a8a, 0xffb040, 0x5ad8ff, 0x7affb0, 0xff6a3a, 0xfff0d0];
  const front = (a, b, L, nx, nz, h) => {
    const yaw = Math.atan2(-nx, nz), p = (s, o) => [a[0] + (b[0] - a[0]) * s / L + nx * o, a[1] + (b[1] - a[1]) * s / L + nz * o], c = pick(NEON), s0 = L * (.3 + .4 * rnd());
    if (rnd() < .5) K.letters(pick(NAMES), { at: W(p(s0, .5)[0], 6.6, p(s0, .5)[1]), yaw: face(nx, nz), size: 1.3 + rnd() * .5, mode: 'lit', color: c, back: 0x15161a, glow: 1.5 });
    if (h > 20 && rnd() < .6) {
      const q = p(L * (rnd() < .5 ? .12 : .88), 1.5), y = 9 + rnd() * 5, k = Math.min(h - y - 1, 8 + rnd() * 8);
      trim(rect(...q, .5, 2.2, yaw), y, y + k, 0x15161a);
      for (let j = 0; j < Math.floor(k / 2); j++) lamp(rect(...q, .62, rnd() < .5 ? 1.6 : 1, yaw), y + .4 + j * 2, y + 1.7 + j * 2, c, 1.05);
      lamp(rect(...q, .56, 2.4, yaw), y - .25, y, c, 1.3);
    }
    detail(() => {
      for (let s = 3; s < L - 2; s += 5.4) if (rnd() < .75) {
        const w = 3.6 + rnd(), hue = pick([0x7a3a2c, 0x35566a, 0x6a5a34, 0x3f5f46, 0x5a3c5e, 0x4a4c50]);
        trim(rect(...p(s, .95), w, 1.9, yaw), 3.5, 3.95, hue, { q: rect(...p(s, .3), w, .5, yaw) });
        lamp(rect(...p(s, 1.7), w, .08, yaw), 3.36, 3.5, pick(NEON), .9);
        if (rnd() < .4) trim(rect(...p(s + 2.4, 1), 1.1, .9, yaw), 0, .9, 0x4a3c30);
      }
    });
  };

  // Glazed footbridges cross the avenues.

  const bridges = [];
  for (const lot of lots) {
    const [x, z] = mid(lot), r = Math.hypot(x, z), e = inner(lot), core = 1 - r / 640, luck = rnd(), rich = nearPark(x, z)[0] < 115 || r < 260;
    let h = Math.min(104, (27 + 50 * Math.max(core, 0) ** .9) * (.62 + .85 * rnd()));
    if (luck > .955 && r < 480) h *= 1.5;
    h = Math.min(h, vault(r + 30) - 40);
    if (Math.abs(x - PLAZA[0]) < 120 && z > PLAZA[1] && z < 430) h = Math.min(h, 16 + (z - PLAZA[1]) * .08);
    if (Math.hypot(x - SUBS[2][0], z - SUBS[2][1]) < SUBS[2][2] + 52) h = Math.min(h, 12 + rnd() * 7);
    const style = rich ? pick([OFFICE, FLATS, VILLA, OFFICE]) : pick([TENEMENT, TENEMENT, FLATS, FLATS, OFFICE]), color = rnd() < .1 ? pick(BRIGHT) : pick(PALE), foot = 6 + Math.floor(rnd() * 3) * 3.7;
    const o = { style, color, lit: style === OFFICE ? .46 : .5, storey: style === OFFICE ? 4.1 : 3.6 }, garden = rnd() < (rich ? .55 : .2) ? 1 : 0, form = rnd();

    // A podium with a slab on it, a stair of terraces, a pile of shifted modules, or a round tower.

    if (front_(x, z)) detail(() => { bit(inset(lot, -.7), 5.3, 5.9, 0x2c2e33); glim(inset(lot, -.75), 5.1, 5.3, some([0xffb060, 0xffd9a0, 0x7ad0ff, 0xff7ab8]), .9, { top: 2 }); });
    if (h < 30 && e > 9 && front_(x, z)) {
      const low = foot + 3.7, p = inset(lot, 3.2 + own() * 2);
      block(lot, -1, low, { ...o, top: garden });
      block(p, low, h + 3, { ...o, style: some([FLATS, OFFICE, VILLA]), color: some(PALE), seed: own() * 90, cap: 0x5c6066 });
      kitOn(p, h + 3);
    }
    else if (e < 10 || h < 30) { block(lot, -1, h, { ...o, top: garden }); kitOn(lot, h); }
    else if (form < .36) {
      block(lot, -1, foot, { ...o, top: garden });
      const [dx, dz] = axis(lot), side = rnd() < .5 ? 1 : -1, p = clip(inset(lot, 2.4), x, z, -dz * side, dx * side, -e * .25);
      if (p.length > 2) { block(p, foot, h, { ...o, color: rnd() < .7 ? color : pick(PALE) }); kitOn(p, h); }
      if (garden) for (let i = 0; i < 3; i++) plant(x + dz * side * e * .6 + dx * (i - 1) * 7, foot, z - dx * side * e * .6 + dz * (i - 1) * 7, .5);
    } else if (form < .62) {
      const n = 3 + Math.floor(rnd() * 3); let p = lot, y = -1;
      await K.rest();
      for (let i = 0; i < n && p.length > 2 && inner(p) > 4.5; i++) { const y1 = h * (i + 1) / n; block(p, y, y1, { ...o, top: garden }); y = y1; const q = inset(p, 2.2 + rnd() * 2.6); if (i === n - 1 || q.length < 3 || inner(q) <= 4.5) { kitOn(p, y1); break; } p = q; }
    } else if (form < .87) {
      let y = -1; const n = 3 + Math.floor(h / 24), foot0 = inset(lot, 2.5);
      for (let i = 0; i < n && foot0.length > 2; i++) {
        const y1 = h * (i + 1) / n, a = rnd() * TAU, p = clip(i % 2 ? inset(foot0, .35) : foot0, x, z, Math.cos(a), Math.sin(a), -e * (.45 + .5 * rnd()));
        await K.rest();
        if (p.length < 3) continue;
        if (i) { _c.set(0x2a2b2e); roof(p, y + .05, 0, 0, PLAIN); }
        block(p, y, y1, { ...o, color: rnd() < .18 ? pick(BRIGHT) : pick(PALE), top: rnd() < .3 ? 1 : 0 });
        if (i === n - 1) kitOn(p, y1);
        y = y1;
      }
    } else {
      block(lot, -1, foot, { ...o, top: garden });
      const q = Math.min(e * .8, 15);
      block(disc(x, z, q, 14), foot, h, { ...o, top: 0 });
      block(disc(x, z, q * .7, 14), h, h + 6, { ...o, style: VILLA, lit: .9, top: 0 });
    }

    await K.rest();

    // One wide screen on some fronts along the avenues, in a dark frame. Its light spills on the street.

    lot.forEach((a, i) => {
      const b = lot[(i + 1) % lot.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = (a[0] + b[0]) / 2, w = (a[1] + b[1]) / 2;
      if (L < 12) return;
      const wide = AVENUES.some(([ax, az, deg, hw]) => { const t = deg / 360 * TAU; return Math.abs((u - ax) * -Math.sin(t) + (w - az) * Math.cos(t)) < hw + 5; });
      if (!wide) return;
      front(a, b, L, (b[1] - a[1]) / L, -(b[0] - a[0]) / L, h);
      if (L < 15 || h < 22 || rnd() > .34 || lot.screen) return;
      lot.screen = true;
      board(u, w, (b[1] - a[1]) / L, -(b[0] - a[0]) / L, Math.min(L * .8, 26), 9 + rnd() * 3, h);
    });

    await K.rest();

    // Lamps along the parapet of some podiums.

    if ((form < .36 || form > .87) && h >= 30 && e >= 10 && rnd() < .5) { const c = r < 330 && x > 60 ? 0x9fd0ff : pick([0xffb060, 0xffb060, 0xff7ab8]); lamp(inset(lot, -.2), foot - .3, foot + .15, c, .6, { top: 2 }); }
    }

  for (const [x, z, deg, w] of AVENUES) for (let s = -560; s <= 560; s += 88 + rnd() * 50) {
    const a = deg / 360 * TAU, u = x + Math.cos(a) * s, v = z + Math.sin(a) * s, over = onRail(u, v, 4), y = (over ? 15 : 13) + rnd() * (over ? 5 : 9);
    if (Math.hypot(u, v) > EDGE - 40 || kept(u, v, 26) || bridges.some(([p, q]) => Math.hypot(p - u, q - v) < 60)) continue;
    bridges.push([u, v]);
    const span = 2 * w + 7;
    block(rect(u, v, 4.4, span, a), y, y + 3.4, { style: VILLA, storey: 3.4, lit: .97, color: 0x4c5058, cap: 0x34373c });
    trim(rect(u, v, 5.2, span, a), y - .7, y, 0x34373c); lamp(rect(u, v, 5.4, span, a), y - .5, y - .3, pick([0xffb060, 0x7ad0ff, 0xff7ab8]), 1.1, { top: 2 });
  }

  // ---------- the Columbiad Arcology ----------

  // A pointed shell on a skirt of tenements, held by six blades that run up to the peak. It leaves the dome through a
  // collar at the crown's side. Each tier up is richer: more glass, terraces, then penthouses with hopper pads.

  const [AX, AZ] = ARC, HOLE = 55, through = vault(Math.hypot(AX, AZ));
  const TIERS = [[-1, 68, 80, 75, TENEMENT, 3.3, .62], [77, 120, 72, 67, TENEMENT, 3.3, .6], [130, 190, 63, 58, FLATS, 3.7, .6], [200, 262, 54, 49, FLATS, 3.7, .6], [272, through - 6, 45, 41, OFFICE, 4.2, .66],
    [through - 6, through + 14, 41, 40, SLAB, 4, .3], [through + 16, through + 46, 37, 34, VILLA, 5, .85], [through + 50, through + 78, 31, 26, VILLA, 5, .85], [through + 82, through + 104, 22, 15, VILLA, 5.5, .9], [through + 106, through + 128, 11, 2, SLAB, 5, .2]];
  const spoke = (a, r0, r1, w, x = AX, z = AZ) => [[r0, -w], [r1, -w], [r1, w], [r0, w]].map(([r, o]) => [x + Math.cos(a) * r - Math.sin(a) * o, z + Math.sin(a) * r + Math.cos(a) * o]);
  const hull = y => { for (const [y0, y1, r0, r1] of TIERS) if (y < y1) return y < y0 ? r0 : lerp(r0, r1, (y - y0) / (y1 - y0)); return 2; };
  const liftAt = a => a < 0 ? liftAt(a + TAU) : Math.abs((a - TAU / 72) % (TAU / 6)) < .06;
  for (const [i, [y0, y1, r0, r1, style, storey, lit]] of TIERS.entries()) {
    await K.rest();
    const n = i > 7 ? 24 : 48, top = i === 5 || i > 8, pale = i < 2 ? 0x7f786c : 0x8f8b84, warm = i < 5 ? 0xffb061 : 0xffe0b4;
    block(disc(AX, AZ, r0, n), y0, y1, { style, storey, lit, seed: FLOOD + i * 3, q: disc(AX, AZ, r1, n), color: i < 2 ? 0x8d867a : i < 5 ? 0xa39f96 : 0xa8a49c, top: i > 1 && i < 4 ? 1 : 0, cap: i > 1 && i < 4 ? null : 0x85827c });
    if (i && i < 9) block(disc(AX, AZ, r0 + 4.5, 48), y0 - 3, y0 - .2, { style: SLAB, storey: 3, lit: .2, color: 0x99958c, cap: i > 1 && i < 5 ? 0x4c6b36 : 0x85827c, top: i > 1 && i < 5 ? 1 : 0 });
    if (i && i !== 5 && i < 9) lamp(disc(AX, AZ, r0 + 4.8, 48), y0 - 1.5, y0 - .9, i > 5 ? 0xffd9a0 : 0xffb561, i > 5 ? 1.5 : 1.1, { top: 2 });
    if (top) continue;

    // Pilasters stand proud of the shell between the bays, every second one with a thin lit fin. A cornice marks
    // every fifth floor.

    for (let k = 0; k < n; k++) {
      const a = k / n * TAU, s = i < 5 ? 1 : .6;
      trim(spoke(a, r0 - .6, r0 + 1.2 * s, .6 * s), y0, y1, pale, { q: spoke(a, r1 - .6, r1 + 1.2 * s, .5 * s), top: 2, seed: FLOOD + 30 });
      if (k % 2 === 0 && !liftAt(a)) lamp(spoke(a, r0 + 1.2 * s, r0 + 1.65 * s, .17), y0 + 1, y1, warm, i < 2 ? .35 : .4 + i * .09, { q: spoke(a, r1 + 1.2 * s, r1 + 1.65 * s, .17), top: 2 });
    }
    const gap = storey * (i < 2 ? 5 : i < 5 ? 4 : 2);
    for (let y = y0 + gap; y < y1 - storey; y += gap) {
      const r = lerp(r0, r1, (y - y0) / (y1 - y0)) + (i < 5 ? 1.7 : 1);
      trim(disc(AX, AZ, r, n), y, y + 1, pale);
      if (i > 1) lamp(disc(AX, AZ, r + .15, n), y + .3, y + .6, warm, .3 + i * .05, { top: 2 });
    }

    // A sky lobby two floors high is set back under each garden deck.

    if (i < 4) {
      const next = TIERS[i + 1], r = next[2] - 6;
      block(disc(AX, AZ, r, 48), y1 - .2, next[0] - 2.9, { style: VILLA, storey: 4.2, lit: .97, color: 0x7f786c, seed: 40 + i, top: 2 });
      ring(24, a => trim(spoke(a, next[2] + 1.4, next[2] + 2.6, .5), y1 - .2, next[0] - 2.9, 0x99958c, { top: 2 }));
      detail(() => {
        ring(34, a => { const q = r + 2 + rnd() * 4, b = a + rnd() * .15; person(AX + Math.cos(b) * q, y1, AZ + Math.sin(b) * q); });
        ring(24, a => trim(spoke(a, r + 1, r + 3, 1.6), y1, y1 + .9, 0x3f6a30), .13);
      });
    }

    // Rails round every deck. Balconies, washing and patched rooms on the poor tiers, bays of glass on the rich ones.

    detail(() => {
      if (i) { lamp(disc(AX, AZ, r0 + 4.4, 48), y0 + .85, y0 + .95, warm, .8, { top: 2 }); ring(96, a => trim(spoke(a, r0 + 4.3, r0 + 4.5, .06), y0 - .2, y0 + .9, 0x55524c, { top: 2 })); }
      const cells = Math.floor((y1 - y0) / storey);
      for (let k = 0; k < 48 && i < 5; k++) for (let f = 1; f < cells; f++) {
        const a = (k + .5) / 48 * TAU, y = y0 + f * storey, r = lerp(r0, r1, (y - y0) / (y1 - y0)) - .1, luck = rnd();
        if (liftAt(a) || luck > (i < 2 ? .42 : .2)) continue;
        if (i < 2 && luck < .07) { block(spoke(a, r, r + 2.6 + rnd(), 1.6 + rnd()), y + .1, y + storey * (luck < .03 ? 1.9 : .95), { style: TENEMENT, storey: 3, lit: .8, color: pick(BRIGHT) }); continue; }
        const o = (rnd() - .5) * 4, b = a + o / r;
        trim(spoke(b, r, r + 1.7, 1.7), y, y + .22, 0x5e5a53);
        trim(spoke(b, r + 1.6, r + 1.7, 1.7), y, y + 1.05, i < 2 ? pick([0x4c4a46, 0x6a5038, 0x3e5560, 0x6b6257]) : 0x9ab0bc);
        if (i < 2) for (let w = 0; w < 3; w++) { if (rnd() < .55) trim(spoke(b + (w - 1) * 1.05 / r, r + 1.75, r + 1.8, .4), y + .25, y + 1.2, pick([0xd8d2c4, 0xb04a3a, 0x3f6f9a, 0xd0a23c, 0x7a4a7a, 0xd8d2c4])); }
        else trim(spoke(b, r + .9, r + 1.5, 1.4), y + .2, y + .9, 0x457034);
      }
      if (i > 5) for (let k = 0; k < 12; k++) {
        const a = (k * 2 + 1.5) / 24 * TAU, y = y0 + storey * (1 + k % 3 * 2), r = lerp(r0, r1, (y - y0) / (y1 - y0));
        if (y + storey * 2 > y1) continue;
        block(spoke(a, r - 1, r + 2.4, 2.4), y, y + storey * 1.6, { style: VILLA, storey, lit: .95, color: 0x99958c });
        trim(spoke(a, r - 1, r + 2.8, 2.8), y - .4, y, 0x6c6962);
      }
    });
  }
  for (const [y, r, n] of [[199.8, 56, 26], [271.8, 47, 22], [129.8, 65, 30]]) ring(n, a => plant(AX + Math.cos(a) * r, y - .3, AZ + Math.sin(a) * r, .42));

  const shaft = h => lerp(84, 52, (h - 8) / 260) + 1.7, LIFTS = 6, liftA = k => k / LIFTS * TAU + TAU / 72;
  // Guide rails for the lifts, with a lit landing at every tier.

  for (let k = 0; k < LIFTS; k++) {
    const a = liftA(k), side = (h, o, w) => [[-.25, -w], [.25, -w], [.25, w], [-.25, w]].map(([u, v]) => { const r = shaft(h) - 1.5 + u; return [AX + Math.cos(a) * r - Math.sin(a) * (o + v), AZ + Math.sin(a) * r + Math.cos(a) * (o + v)]; });
    for (const o of [-3, 0, 3]) trim(side(0, o, .2), 0, 276, 0x4a4d52, { q: side(276, o, .2) });
    await K.rest();
    for (const y of [2, 74, 127, 197, 268]) { const r = shaft(y); trim(spoke(a, r - 6, r + 2.4, 4.4), y - .9, y - .3, 0x5a5d62); lamp(spoke(a, r - 5.8, r + 2.6, 4.6), y - .75, y - .5, 0x9fe0ff, 1.8, { top: 2 }); }
  }

  // The skirt: homes piled in three rings, cut by six ways in.

  for (const [r0, r1, lo, hi] of [[79, 97, 44, 88], [98, 116, 24, 58], [117, 135, 10, 34]]) for (let i = 0; i < 36; i++) {
    if (i % 6 === 0) continue;
    const a0 = (i + .04) / 36 * TAU, a1 = (i + .96) / 36 * TAU, h = lerp(lo, hi, rnd()), c = (r, a) => [AX + Math.cos(a) * r, AZ + Math.sin(a) * r];
    const p = [c(r0, a0), c(r1, a0), c(r1, a1), c(r0, a1)];
    block(p, -1, h, { style: TENEMENT, storey: 3.2, lit: .66, color: rnd() < .22 ? pick(BRIGHT) : pick([0x857d70, 0x746d62, 0x8f887b, 0x686460]) });
    const m = c((r0 + r1) / 2 + (rnd() - .5) * 5, (a0 + a1) / 2);
    block(rect(m[0], m[1], 6 + rnd() * 4, 5 + rnd() * 3, a0), h - .2, h + 3 + rnd() * 4, { style: TENEMENT, storey: 3, lit: .7, color: pick([0x8a8074, 0xa8683c, 0x5f7a86]) });
  }

  // The blades are open trusses: a slotted outer chord, struts back to the shell and a brace in every panel. Over the
  // glass they close to solid fins. A lit strip runs up the outside of each chord.

  const BLADE = [[-1, 122], [40, 104], [110, 90], [200, 72], [290, 58], [through, 51], [through + 50, 45], [through + 88, 33], [through + 118, 16], [through + 134, 5]];
  const rim = y => { for (let i = 1; i < BLADE.length; i++) if (y <= BLADE[i][0] + 1e-6) { const [a, r] = BLADE[i - 1], [b, q] = BLADE[i]; return lerp(r, q, (y - a) / (b - a)); } return 5; };
  const steps = [-1]; while (steps[steps.length - 1] < through + 24) steps.push(Math.min(steps[steps.length - 1] + 21, through + 26)); steps.push(...[50, 70, 88, 104, 118, 134].map(y => through + y));
  ring(6, a => {
    for (let i = 0; i < steps.length - 1; i++) {
      const y0 = steps[i], y1 = steps[i + 1], r0 = rim(y0), r1 = rim(y1), t = lerp(3, .9, i / steps.length), open = y0 < through + 20, c = open ? 7 - i * .15 : 0, cool = y0 >= through, h0 = hull(y0 + .1), h1 = hull(y1 - .1);
      if (open) {
        block(spoke(a, r0 - c, r0, t), y0, y1, { style: SLAB, seed: FLOOD + i * 7, storey: 5.2, lit: .4, color: 0xa8a298, q: spoke(a, r1 - c, r1, t), top: 2 });
        if (r1 - c - h1 > 2) {
          trim(spoke(a, h1 - 2, r1 - c + .5, t * .8), y1 - 2.2, y1, 0x8f8a80, { seed: FLOOD });
          const p = (r, y) => W(AX + Math.cos(a) * r, y, AZ + Math.sin(a) * r);
          K.beam(i % 2 ? p(h0 - 1, y0) : p(r0 - c, y0), i % 2 ? p(r1 - c, y1 - 1) : p(h1 - 1, y1 - 1), t * .9, 1.5, { color: 0x7c776d, kind: 2 });
          lamp(spoke(a, h1 + 1.8, r1 - c, t * .3), y1 - 2.5, y1 - 2.2, 0xffb868, .7, { top: 2 });
        }
      } else block(spoke(a, Math.max(0, h0 - 3), r0, t), y0, y1, { style: SLAB, seed: FLOOD + i * 7, storey: 6, lit: .5, color: 0xa8a298, q: spoke(a, Math.max(0, h1 - 3), r1, t), top: 2 });
      lamp(spoke(a, r0, r0 + .8, t * .3), y0, y1, cool ? 0xcfe6ff : 0xffbe78, cool ? 1.5 : 1.3, { storey: 1, q: spoke(a, r1, r1 + .8, t * .3), top: 2 });
    }
  }, TAU / 12);
  const tip = through + 126;
  K.bar(W(AX, tip, AZ), W(AX, tip + 44, AZ), 1.3, { r1: .3, px: 1.6, color: HUE.chalk });
  for (const [dx, dz, h] of [[4, 2, 24], [-3, 4, 30], [-2, -5, 18]]) K.bar(W(AX + dx, tip - 8, AZ + dz), W(AX + dx, tip + h, AZ + dz), .4, { px: 1.3, color: HUE.foil });
  K.beacon(W(AX, tip + 45, AZ), HUE.ruby, { size: 3, mode: 'blink', rate: .5 });

  // Hopper pads on brackets above the glass.

  const pads = [[.52, through + 30, 62], [2.65, through + 52, 58], [4.4, through + 22, 63]].map(([a, h, r]) => {
    const x = AX + Math.cos(a) * r, z = AZ + Math.sin(a) * r, T = K.pad(CX + x, CZ + z, 15, { y: F + h, h: 1.4, light: 'white', mark: 'h', color: 0x5c5f63, n: 14 });
    for (const s of [-.16, .16]) K.beam(W(AX + Math.cos(a + s) * 32, h - 14, AZ + Math.sin(a + s) * 32), W(x + Math.cos(a + s * 5) * 5, h, z + Math.sin(a + s * 5) * 5), 1.6, 2, { color: 0xd8d5ce, kind: 2 });
    K.beam(W(AX + Math.cos(a) * 30, h + .3, AZ + Math.sin(a) * 30), W(AX + Math.cos(a) * (r - 13), h + .3, AZ + Math.sin(a) * (r - 13)), 6, 1.2, { color: 0xd8d5ce, kind: 2 });
    return new V(CX + x, T, CZ + z);
  });
  for (const yaw of [0, TAU / 2]) K.letters('COLUMBIAD', { at: W(AX - Math.sin(yaw) * 58, through + 15, AZ + Math.cos(yaw) * 58), yaw, size: 9, mode: 'lit', color: 0xbfe0ff, around: 58, glow: 1.7 });

  // Two slim companions, split shells of glass and white plate.

  for (const [x, z, r, H] of [[-92, -232, 18, 226], [140, -246, 16, 196]]) {
    const P0 = [[-1, 1], [.3, 1.06], [.62, .94], [.84, .68], [1, .16]];
    for (let i = 0; i < 4; i++) for (const s of [0, 1]) {
      const [k0, w0] = P0[i], [k1, w1] = P0[i + 1], half = (w, d) => Array.from({ length: 7 }, (_, j) => { const a = s * Math.PI + j / 6 * Math.PI + .5; return [x + Math.cos(a) * r * w + (s ? -1 : 1) * -d * Math.sin(.5), z + Math.sin(a) * r * w + (s ? -1 : 1) * d * Math.cos(.5)]; });
      const lift = s ? .93 : 1;
      block(half(w0, 1.4), Math.max(-1, k0 * H * lift), k1 * H * lift, { style: s ? VILLA : OFFICE, storey: 4.4, lit: .7, q: half(w1, 1.4), seed: FLOOD + i, color: 0xa09c94, top: i === 3 ? 0 : 2 });
    }
    K.bar(W(x, H * .9, z), W(x, H + 22, z), .5, { px: 1.4, color: HUE.chalk });
    K.beacon(W(x, H + 22.6, z), HUE.ruby, { size: 1.4, mode: 'pulse', rate: .3 });
  }

  // ---------- New Angeles Plaza ----------

  // The district government on the west side: a drum under a low dome behind a hall of tall fins. The NAPD office faces
  // it from the east, three slabs with slits for windows. Both stand on a striped shutter line and can seal themselves.

  const [PX, PZ, PW] = PLAZA, GX = PX - PW + 26, NX = PX + PW - 27;
  block(rect(GX, PZ, 44, 104), -1, 5, { style: SLAB, lit: .1, color: 0x8f897c, storey: 5 });
  block(rect(GX - 2, PZ, 34, 92), 5, 34, { style: CIVIC, storey: 7, lit: .9, color: 0xa39c8e });
  block(rect(GX - 2, PZ, 40, 98), 34, 38, { style: SLAB, storey: 4, lit: 0, color: 0x9a9486 });
  for (let i = 0; i < 13; i++) K.box(CX + GX + 17.4, F + 5, CZ + PZ - 45 + i * 7.5, 2.6, 29.2, 1.5, { color: 0xb0a999, gloss: .15 });
  block(disc(GX - 2, PZ, 20, 20), 38, 52, { style: CIVIC, storey: 7, lit: .95, color: 0xa39c8e });
  K.add(new THREE.SphereGeometry(20.6, 28, 8, 0, TAU, 0, Math.PI / 2).scale(1, .62, 1), { color: 0x8fb5a8, gloss: .4, kind: 6, glow: .14, at: W(GX - 2, 52.8, PZ) });
  block(disc(GX - 2, PZ, 23, 24), 50.2, 53, { style: SLAB, lit: 0, color: 0xb0a999 });
  lamp(disc(GX - 2, PZ, 23.3, 40), 51.1, 51.7, 0xffe2b0, 1.5, { top: 2 });
  for (let i = 0; i < 12; i++) lamp(rect(GX + 17.4, PZ - 41.2 + i * 7.5, 1.4, 1.4), 5, 5.5, 0xffc98a, 1.6);
  for (const s of [-1, 1]) for (const k of [0, 1]) {
    trim(rect(GX + 25 + k * 2, PZ + s * (37 + k * 7), 4, 4), 0, 4.5, 0x6a665c);
    trim(rect(GX + 25 + k * 2, PZ + s * (37 + k * 7), 1.6, 1.6), 4.5, 9, 0x5a7a70); trim(rect(GX + 25 + k * 2, PZ + s * (37 + k * 7) + 1.1, .6, .6), 7, 11, 0x5a7a70);
    lamp(rect(GX + 25 + k * 2, PZ + s * (37 + k * 7), 4.3, 4.3), .1, .4, 0xffc98a, 1.2, { top: 2 });
  }
  K.bar(W(GX - 2, 63, PZ), W(GX - 2, 86, PZ), .5, { px: 1.4, color: HUE.chalk });
  for (let i = 0; i < 4; i++) K.box(CX + GX + 23 + i * 2.2, F - .5, CZ + PZ, 2.4, 4.6 - i * 1.1, 56 + i * 5, { color: 0xc9c4b6 });
  K.letters('NEW ANGELES PLAZA', { at: W(GX + 18.1, 36, PZ), yaw: face(1, 0), size: 3, mode: 'lit', color: 0xffe9c4, glow: 1.5 });

  block(rect(NX, PZ, 46, 106), -1, 9, { style: SLAB, storey: 4.5, lit: .3, color: 0x68707a });
  const STEEL = 0x4e565f, SLOT = [43, 55], NW = NX - 23;
  for (const [dz, w, d, h, c] of [[-28, 34, 36, 74, 0x6d757d], [10, 38, 34, 96, 0x5f6870], [40, 30, 22, 52, 0x757d85]]) {
    const o = { style: SLAB, storey: 4.5, lit: .55, color: c }, x = NX + 2, z = PZ + dz, front = x - w / 2;
    if (dz === -28) { block(rect(x, z, w, d), 9, SLOT[0], o); block(rect(x + 6, z, w - 12, d), ...SLOT, { ...o, top: 2 }); block(rect(x, z, w, d), SLOT[1], h, o); armor(x, z, w, d, 9, SLOT[0] - 2, STEEL); armor(x, z, w, d, SLOT[1], h, STEEL); }
    else { block(rect(x, z, w, d), 9, h, o); armor(x, z, w, d, 9, h, STEEL); }
    lamp(rect(front - 1.6, z - d / 2 + 1.2, .5, .5), 10, h + 1.4, HUE.napd, 1.1, { storey: 1 });
    lamp(rect(front - 1.6, z + d / 2 - 1.2, .5, .5), 10, h + 1.4, HUE.napd, .7, { storey: 1 });
    if (h < 90) kitOn(rect(x, z, w, d), h);
  }

  // A hangar slot cut through the north slab, with a patrol hopper on its lip.

  const slotAt = [NX - 14, PZ - 28];
  trim(rect(NX - 15, PZ - 28, 20, 30), SLOT[0] - .9, SLOT[0] + .1, 0x3a4047);
  for (const s of [-1, 1]) { trim(rect(NX - 14, PZ - 28 + s * 16.6, 5, 2.4), ...SLOT, STEEL, { top: 2 }); lamp(rect(NX - 25, PZ - 28 + s * 13, .5, 3), SLOT[0] + .1, SLOT[0] + .5, HUE.hazard, 1.2); }
  for (let i = -2; i <= 2; i++) { lamp(rect(NX - 7, PZ - 28 + i * 6, 14, .4), SLOT[1] - .5, SLOT[1] - .1, 0xdcecff, 1.1); K.beacon(W(NX - 24.6, SLOT[0] + .6, PZ - 28 + i * 6), 0x5aa0ff, { size: .7, mode: 'chase', rate: 1, phase: i / 5 }); }

  const copPad = new V(CX + NX + 2, K.pad(CX + NX + 2, CZ + PZ + 10, 11, { y: F + 96.4, light: 'blue', mark: 'cross', n: 10 }), CZ + PZ + 10);
  {
    const [x, z] = slotAt, y = SLOT[0] + .1;
    trim(rect(x - 2, z, 8, 3.2), y + 1, y + 3, 0x8f979f, { q: rect(x - 1.6, z, 6, 2.4) }); trim(rect(x - 6.4, z, 2.2, 2.4), y + 1.2, y + 2.5, 0x10151b); trim(rect(x - 1, z, 3, 8), y + 1.5, y + 1.9, 0x5a626a);
    for (const s of [-1, 1]) { trim(disc(x - 1, z + s * 3.4, .9, 8), y + .4, y + 2.1, 0x3a4047); trim(rect(x - 2, z + s * 1.3, 6, .3), y, y + 1, 0x3a4047); }
    lamp(rect(x - 1, z, .6, 1.8), y + 3, y + 3.3, 0x3a78ff, 2, { storey: 2 });
  }

  // The badge, the name on a dark plate, the masts.

  const BF = NX - 18.4, plate = (r, w, seg, color, glow, x) => K.add(new THREE.CylinderGeometry(r, r, w, seg).rotateZ(Math.PI / 2), { color, glow, at: W(x, 57, PZ + 10) });
  trim(rect(BF + .2, PZ + 10, 1.6, 29), 48, 78, 0x1f2429);
  plate(7.4, .5, 32, HUE.napd, .8, BF - .7); plate(6.9, .7, 32, 0x20303f, 0, BF - .7); plate(4.6, .9, 5, HUE.napd, .9, BF - .7); plate(2.1, 1.1, 24, 0x20303f, 0, BF - .7);
  K.letters('NAPD', { at: W(BF - .9, 71, PZ + 10), yaw: face(-1, 0), size: 8, mode: 'lit', color: HUE.napd, glow: 1.5 });
  trim(rect(NX + 2, PZ + 28.2, 34, 1.6), 78, 91, 0x1f2429);
  K.letters('NAPD', { at: W(NX + 2, 84.5, PZ + 29.2), yaw: face(0, 1), size: 9, mode: 'lit', color: HUE.napd, glow: 1.5 });
  for (const [dx, dz, h] of [[14, 0, 26], [16, 4, 19], [12, -3, 14]]) { K.bar(W(NX + dx, 96, PZ + dz), W(NX + dx, 96 + h, PZ + dz), .3, { px: 1.2, color: HUE.foil }); K.beacon(W(NX + dx, 96.6 + h, PZ + dz), HUE.ruby, { size: .8, mode: 'blink', rate: .5, phase: dx / 5 }); }

  // The way in: a glass hall two floors high under a canopy, between blast shutters that hang half lowered.

  block(rect(NW - .5, PZ, 1.2, 22), -.5, 8, { style: VILLA, storey: 4, lit: .97, color: STEEL, seed: 12 });
  trim(rect(NW - 4.5, PZ, 10, 27), 8.3, 9.4, 0x2c3136);
  lamp(rect(NW - 4.5, PZ, 10.4, 27.4), 8.6, 8.9, HUE.napd, 1.3, { top: 2 });
  lamp(rect(NW - 4.5, PZ, 6, 20), 8.1, 8.3, 0xeaf3ff, .8);
  for (const s of [-1, 1]) {
    trim(rect(NW - 8.6, PZ + s * 12.4, 1.2, 1.2), 0, 8.4, STEEL);
    for (const k of [22, 38]) {
      block(rect(NW - .3, PZ + s * k, .9, 11), -.5, 4.4, { style: VILLA, storey: 4.4, lit: .8, color: 0x3a4047, seed: k });
      trim(rect(NW - .9, PZ + s * k, 1, 11.4), 3.6, 8.7, 0x565e67);
      for (let y = 4.6; y < 8.5; y += .9) trim(rect(NW - 1.3, PZ + s * k, .5, 11), y, y + .3, 0x3f464e);
      K.box(CX + NW - 1.2, F + 3.1, CZ + PZ + s * k, .9, .7, 11.8, { color: HUE.hazard, kind: 7 });
      for (const e of [-6.2, 6.2]) K.box(CX + NW - 1, F - .3, CZ + PZ + s * k + e, 1.1, 9.4, .8, { color: HUE.hazard, kind: 7 });
      K.beacon(W(NW - 1.8, 9.4, PZ + s * k), 0xffa030, { size: .7, mode: 'pulse', rate: .6, phase: k / 9 });
    }
  }
  K.letters('HEINLEIN DISTRICT OFFICE', { at: W(NW - 9.7, 10.6, PZ), yaw: face(-1, 0), size: 1.9, mode: 'lit', color: 0xe8f2ff, glow: 1.4 });

  // Two wide screens on masts close the square to the north, and one stands over the hall.

  for (const [u, w, bw, y0, seed] of [[PX - 27, PZ - 57, 34, 13, 11.3], [PX + 13, PZ - 57, 34, 13, 47.6], [GX - 2, PZ + 46, 26, 40, 73.1]]) {
    const bh = bw * .625;
    for (const e of [-.42, .42]) bit(rect(u + bw * e, w - 1.4, 1.6, 1.6), y0 > 30 ? 38 : 0, y0 + bh, 0x2c3036);
    bit(rect(u, w - .4, bw + 1.8, 1.4), y0 - .9, y0 + bh + .9, 0x17181b);
    block(rect(u, w + .5, bw, .3), y0, y0 + bh, { style: SCREEN, color: 0x111111, top: 2, seed });
    glim(rect(u, w - .4, bw + 2.2, 1.7), y0 - 1.3, y0 - .9, 0x7ad0ff, 1.2);
    if (y0 < 30) spills.push([u, w + 13, bw * 1.2]);
  }

  // A landing deck stands out from the NAPD's south slab, with a patrol hopper on it and a lit hangar door behind.

  {
    const x = NX + 2, z = PZ + 58.5, y = 34;
    bit(rect(x, z, 27, 16), y - 1.4, y, 0x39414a); glim(rect(x, z, 27.6, 16.6), y - .9, y - .5, HUE.napd, 1.3, { top: 2 });
    for (const e of [-1, 1]) { bit(rect(x + e * 11.5, z - 3, 1.6, 9), y - 9, y - 1.4, STEEL, { q: rect(x + e * 11.5, z, 1.6, 15) }); bit(rect(x + e * 13.4, z, .3, 16), y, y + 1.2, 0x8f979f); }
    glim(rect(x, z - 7.6, 15, .4), y + .4, y + 6.4, 0xcfe4ff, .5); for (const e of [-1, 0, 1]) bit(rect(x + e * 5, z - 7.4, .5, .5), y, y + 7, STEEL); bit(rect(x, z - 7, 18, 2), y + 6.6, y + 8, STEEL);
    for (let i = -3; i <= 3; i++) K.beacon(W(x + i * 4.2, y + .5, z + 7.8), 0x5aa0ff, { size: .7, mode: 'chase', rate: 1, phase: i / 7 });
    bit(rect(x, z + 1, 4, 9), y + 1, y + 3.2, 0x8f979f, { q: rect(x, z + .6, 3, 7) }); bit(rect(x, z + 5.6, 2.6, 2.4), y + 1.2, y + 2.6, 0x10151b); bit(rect(x, z, 11, 3), y + 1.6, y + 2, 0x5a626a);
    for (const e of [-1, 1]) bit(disc(x + e * 4.8, z, 1.2, 9), y + .3, y + 2.4, 0x3a4047);
    glim(rect(x, z, 2.4, .6), y + 3.2, y + 3.6, 0x3a78ff, 2.2, { storey: 2 });
    for (const [a, b, h] of [[NX - 13.6, PZ + 30, 53.6], [NX - 13.6, PZ + 50, 53.6], [NX - 17, PZ - 6, 97.6], [NX - 17, PZ + 26, 97.6]]) glim(rect(a, b, 1.4, 1.4), h, h + 1.6, 0x3a78ff, 2.2, { storey: 2, seed: b * .13 });
  }

  // Cruisers stand nose out along the front behind barriers.

  const cruiser = (x, z, yaw) => {
    trim(rect(x, z, 5.2, 2.2, yaw), .5, 1.25, 0x2c3a4c); trim(rect(x, z, 5.4, 1.9, yaw), .35, .8, 0xc8ccd0);
    trim(rect(x, z, 2.7, 1.8, yaw), 1.25, 1.9, 0x10151b, { q: rect(x, z, 1.9, 1.5, yaw) });
    lamp(rect(x + .1, z, .5, 1.5, yaw), 1.9, 2.15, 0x3a78ff, 2.2, { storey: 2, seed: rnd() * 9 });
    lamp(rect(x - Math.cos(yaw) * 2.7, z - Math.sin(yaw) * 2.7, .15, 1.7, yaw), .7, .95, 0xf4f8ff, 1.6);
  };
  for (const k of [-46, -40, -34, -28, -22, 22, 28, 34, 40]) cruiser(NW - 9.5, PZ + k, .12);
  detail(() => {
    for (let k = -9; k <= 9; k++) if (Math.abs(k) > 2) { trim(rect(NW - 17, PZ + k * 5.4, .6, 3.6), 0, .9, 0xb8b2a4, { q: rect(NW - 17, PZ + k * 5.4, .3, 3.6) }); lamp(rect(NW - 17, PZ + k * 5.4, .2, 3), .9, 1, k % 2 ? 0xff5030 : 0x4a8cff, .9, { storey: 2, seed: k }); }
    for (const [x, z] of [[-11, -6], [-11, 5], [-14, 9], [-6, -3], [-13, -26], [-13, 31], [-7, 3]]) person(NW + x, 0, PZ + z, 0x2f4766);
    for (let k = 0; k < 26; k++) person(GX + 32 + rnd() * 8, 0, PZ + (rnd() - .5) * 70);
  });
  for (const [x, w] of [[GX, 45], [NX, 47]]) for (const s of [-1, 1]) K.box(CX + x, F, CZ + PZ + s * (x === GX ? 52.6 : 53.6), w, 1.6, .5, { color: HUE.hazard, kind: 7 });

  // ---------- subdomes ----------

  let news;
  for (const [x, z, r, kind] of SUBS) {
    if (kind === 'glass') {
      K.glass(CX + x, CZ + z, r, { y: F - .3, h: .6, collar: 5, tint: 0xa8ffb0, glow: 1.1, ribs: 16, clouds: .8, birds: 1, win: .8 });
      block(disc(x, z, r * .55, 12), 0, 7, { style: VILLA, storey: 7, lit: .9, top: 1 });
      block(disc(x, z, r * .3, 12), 7, 15, { style: VILLA, storey: 7, lit: .9, top: 1 });
      for (let i = 0; i < 46; i++) { const q = r * (.62 + .28 * rnd()), a = rnd() * TAU; plant(x + Math.cos(a) * q, 0, z + Math.sin(a) * q, .85); }
      ring(9, a => plant(x + Math.cos(a) * r * .44, 7, z + Math.sin(a) * r * .44, .7));
      plant(x, 15, z, 1.3);
      K.pool(CX + x, CZ + z, r * 1.5, .5, [.8, 1, .6]);
      continue;
    }
    const d = K.dome(CX + x, CZ + z, r, { type: kind === 'rib' ? 'rib' : 'geo', y: F - .3, h: kind === 'show' ? .72 : .6, collar: r * .14, locks: 4, ring: 1.6, ringColor: kind === 'show' ? HUE.nbn : HUE.amber, win: 1, color: kind === 'show' ? 0x4a4650 : r > 90 ? 0xbab6ac : 0xa8a49a });
    await K.rest();
    K.crew(CX + x, CZ + z, d, { n: Math.round(r / 16) });
    if (kind === 'show') {
      news = [x, z, d.top - F + d.H];
      const q = r + 3.4, n = 72, around = 3;
      ring(n, (a, i) => { const b = a + TAU / n, c = t => [x + Math.cos(t) * q, z + Math.sin(t) * q]; const from = to.fce.length; _c.set(0x111111); wall(c(a), c(b), c(b), c(a), 10.5, 18.5, [TICKER, 0, 0, 1]); for (let j = 0; j < 6; j++) { to.fce[from + j * 4] = (i + (to.fce[from + j * 4] > 1 ? 1 : 0)) / n * around; } });
      for (const y of [9.4, 18.5]) trim(disc(x, z, q + .5, 48), y, y + 1.1, 0x17181b);
      lamp(disc(x, z, q + .7, 48), 19, 19.3, HUE.nbn, 1.6, { top: 2 });
      ring(18, a => { trim(rect(x + Math.cos(a) * (q + .4), z + Math.sin(a) * (q + .4), 1.6, 1, a), -1, 20.5, 0x2a2730); K.beam(new V(d.x + Math.cos(a) * r * .985, d.top + d.H * .2, d.z + Math.sin(a) * r * .985), new V(d.x + Math.cos(a) * r * .3, d.top + d.H * .965, d.z + Math.sin(a) * r * .3), 1.3, 1, { color: 0x2a2730, kind: 2 }); });
      ring(7, a => board(x + Math.cos(a) * (r + 5.6), z + Math.sin(a) * (r + 5.6), Math.cos(a), Math.sin(a), 24, 21), .25);
      for (const yaw of [0, TAU / 2]) K.letters('NBN', { at: W(x, news[2] + 11, z + (yaw ? -.8 : .8)), yaw, size: 11, mode: 'lit', color: HUE.nbn, back: 0x17141c, glow: 1.6 });
      for (const k of [.3, .55]) K.add(new THREE.CylinderGeometry(r * Math.cos(k) + .8, r * Math.cos(k) + .8, 1.1, 48, 1, true), { color: k > .4 ? 0xff5ac0 : HUE.nbn, glow: 1.5, at: [d.x, d.top + d.H * Math.sin(k), d.z] });
    }

    // Bold struts cut the largest one into big triangles, as in the art. Some panels are newer and darker. Three vents
    // stand near the crown and a gantry with work lamps rides one meridian.

    if (r > 90) {
      const g = new THREE.IcosahedronGeometry(1, 3), P = g.attributes.position, seen = new Set(), on1 = (v, m) => new V(d.x + v.x * r * m, d.top + v.y * d.H * m, d.z + v.z * r * m), key = (a, b) => [a, b].map(v => v.toArray().map(n => n.toFixed(2)).join()).sort().join('|');
      for (let i = 0; i < P.count; i += 3) {
        const t = [0, 1, 2].map(k => new V().fromBufferAttribute(P, i + k));
        if (Math.min(...t.map(v => v.y)) < -.02) continue;
        for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const k = key(t[a], t[b]); if (!seen.has(k)) { seen.add(k); K.beam(on1(t[a], 1.012), on1(t[b], 1.012), 1.5, 1.5, { color: 0x55565a, kind: 2, gloss: .3 }); K.box(...on1(t[a], 1.013).toArray(), 2.6, 1.2, 2.6, { color: 0x6a6b6e }); } }
        if (rnd() < .22) { const c = t[0].clone().add(t[1]).add(t[2]).divideScalar(3); _c.set(pick([0x4d4a45, 0x6b5a44, 0x3f454c])); for (const v of t) { const p = on1(v.clone().lerp(c, .05), 1.007); vert(p.x - CX, p.y - F, p.z - CZ, c.clone().normalize(), [p.x - CX, p.z - CZ, 9, 0], [PLAIN, 0, 0, 0]); } }
      }
      for (const [a, k] of [[.6, .62], [1.5, .74], [2.5, .66]]) { const p = [x + Math.cos(a) * r * k, z + Math.sin(a) * r * k], y = d.top - F + d.H * Math.sqrt(1 - k * k); trim(disc(...p, 5.4, 16), y - 6, y + 3.4, 0x6c6962, { top: 1 }); lamp(disc(...p, 4.4, 16), y + 3.45, y + 3.6, 0xffa850, .8); ring(8, t => trim(rect(p[0] + Math.cos(t) * 2.3, p[1] + Math.sin(t) * 2.3, 4.4, .5, t), y + 3.4, y + 4.1, 0x2c2d30)); }
      for (const s of [-.03, .03]) for (let i = 0; i < 10; i++) { const p = b => new V(d.x + Math.cos(2.9 + s) * Math.cos(b) * r * 1.035, d.top + Math.sin(b) * d.H * 1.035, d.z + Math.sin(2.9 + s) * Math.cos(b) * r * 1.035); K.beam(p(i * .14), p((i + 1) * .14), .7, .9, { color: HUE.hazard, kind: 2 }); }
      for (const b of [.35, .8]) { const p = [x + Math.cos(2.9) * Math.cos(b) * r * 1.05, z + Math.sin(2.9) * Math.cos(b) * r * 1.05], y = d.top - F + Math.sin(b) * d.H * 1.05; trim(rect(...p, 5, 9, 2.9), y, y + 2.4, 0x9a7a30); lamp(rect(...p, 5.3, 4, 2.9), y + 1, y + 1.7, 0xfff0d0, 1.8); }
    }

    // The largest one has a lit band of gallery windows on its south side, like a visor.

    if (r > 90) {
      const a0 = .35, n = 14, q = (a, b) => { const c = Math.cos(b) * (r + 1.4); return [x + Math.cos(a) * c, z + Math.sin(a) * c]; };
      for (let i = 0; i < n; i++) { const a = a0 + i / n * 1.9, b = a0 + (i + 1) / n * 1.9; _c.set(0xd8c8a4); wall(q(a, .12), q(b, .12), q(b, .42), q(a, .42), r * .14 + d.H * Math.sin(.12), r * .14 + d.H * Math.sin(.42), [VILLA, 5, 6, .95]); }
    }
  }

  // ---------- the tube-lev loop ----------

  // Cars run in a clear tube on posts. The sky mesh below draws the tube, its rings and the trains' long lights.

  const LIFT = 15, SEG = 96, STOPS = [18, 112, -132, -45];
  ring(SEG, (a, i) => {
    const b = a + TAU / SEG, p = (r, h, q) => W(Math.cos(q) * r, h, Math.sin(q) * r);
    for (const s of [-3, 3]) K.beam(p(LOOP + s, LIFT, a), p(LOOP + s, LIFT, b), 1.4, 1, { color: 0x6d7076, kind: 2 });
    K.beam(p(LOOP, LIFT - .9, a), p(LOOP, LIFT - .9, b), 1.1, .7, { color: 0x8fd0ff, glow: 1.5, kind: 6 });
    if (i % 2) return;
    K.bar(p(LOOP, -.5, a), p(LOOP, LIFT - .6, a), 1, { r1: .7, color: 0x7d7a73, seg: 6 });
    yard.beam(p(LOOP - 5, LIFT - 1, a), p(LOOP + 5, LIFT - 1, a), 1.2, 1.2, { color: HUE.iron });
  });

  // Four platforms on the inside of the loop, each with a roof, a stair tower and people.

  for (const deg of STOPS) {
    const a = deg / 360 * TAU, c = (r, o) => [Math.cos(a) * r - Math.sin(a) * o, Math.sin(a) * r + Math.cos(a) * o];
    trim(rect(...c(644, 0), 9, 54, a), LIFT - 1.8, LIFT - .6, 0x8a867d);
    lamp(rect(...c(644, 0), 9.4, 54.4, a), LIFT - 1.4, LIFT - 1.1, 0xffc070, 1.3, { top: 2 });
    trim(rect(...c(643, 0), 9, 46, a), LIFT + 4.4, LIFT + 5, 0x4a4d52);
    lamp(rect(...c(643, 0), 1.2, 44, a), LIFT + 4.2, LIFT + 4.4, 0xeaf3ff, 1.4);
    for (let o = -20; o <= 20; o += 8) { trim(rect(...c(641, o), .5, .5, a), LIFT - .6, LIFT + 4.4, 0x3a3c40); trim(rect(...c(644, o), 1, 1.2, a), -1, LIFT - 1.8, 0x7d7a73); }
    block(rect(...c(638, 24), 6, 8, a), -1, LIFT + 5.6, { style: VILLA, storey: 4, lit: .95, color: 0x5a5d62 });
  }

  // ---------- the rim: gates, stations and small domes ----------

  // Each gate has a tube through the collar, a station hall and a portal at the site's edge, where a line can start.

  const gates = GATES.map(([name, s]) => [name, Math.atan2(s.z - CZ, s.x - CX)]), out = (r, a) => [CX + Math.cos(a) * r, CZ + Math.sin(a) * r];
  for (const [name, a] of gates) {
    const big = name === 'KAGUYA' || name === 'DOCKLANDS' || name === 'MELANGE', yaw = face(Math.cos(a), Math.sin(a)), [hx, hz] = out(752, a), y = at(hx, hz) - .6;
    K.tube([out(712, a), out(738, a)], big ? 7 : 4.6, { windows: true, nodes: false });
    K.tube([out(768, a), out(800, a)], big ? 5.5 : 3.6, { windows: true, nodes: false, rib: 6 });
    K.bar(new V(out(796, a)[0], at(...out(796, a)) + (big ? 4.5 : 2.95), out(796, a)[1]), new V(out(797, a)[0], at(...out(797, a)) + (big ? 4.5 : 2.95), out(797, a)[1]), big ? 5.3 : 3.4, { color: HUE.basalt, seg: 14, open: false });
    const w = big ? 44 : 28, h = big ? 15 : 10;
    K.box(hx, y, hz, w, h * .55, 32, { color: HUE.crete, kind: 4, yaw, win: .9 });
    K.add(new THREE.CylinderGeometry(w / 2, w / 2, 30, 20, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).scale(1, h * .8 / (w / 2), 1).rotateY(-yaw), { color: 0xd3d0c8, kind: 2, gloss: .35, at: [hx, y + h * .55 - .1, hz] });
    await K.rest();
    for (let i = -2; i <= 2; i++) { const g = new THREE.TorusGeometry(w / 2 + .5, .5, 4, 20, Math.PI).scale(1, h * .8 / (w / 2), 1).translate(0, 0, i * 7).rotateY(-yaw); K.add(g, { color: 0x9fdcff, glow: 1.6, kind: 6, at: [hx, y + h * .55, hz] }); }
    const [sx, sz] = out(768.3, a);
    K.letters(name, { at: new V(sx, y + h * .72, sz), yaw, size: big ? 3.4 : 2.3, mode: 'lit', color: 0xfff0d0, back: 0x23262a });
    for (const s of [-1, 1]) { const [lx, lz] = [hx - Math.sin(a) * s * (w / 2 + 6), hz + Math.cos(a) * s * (w / 2 + 6)]; K.lock(lx, lz, yaw, { s: 1.3 }); K.beacon(new V(lx, at(lx, lz) + 8, lz), s > 0 ? HUE.ruby : HUE.emerald, { size: 1, mode: 'pulse', rate: .4 }); }
    K.pool(...out(790, a), 70, .9);
  }
  const RING = [18, 45, 70, 112, 132, 174, -132, -88, -20].map(d => d / 360 * TAU);
  RING.forEach((a, i) => {
    const r = [38, 30, 42, 34, 44, 40, 34, 40, 36][i], [x, z] = out(738 + r, a), form = i % 4, y0 = at(x, z), at0 = (t, q) => [x - CX + Math.cos(t) * q, z - CZ + Math.sin(t) * q];
    let d;

    // Four kinds: a greenhouse, a patched old shell, one with a cutaway band of lit windows, and a dish farm.

    if (form === 0) {
      d = K.glass(x, z, r, { h: .66, collar: 5, collarColor: 0x8f8b82, tint: 0xa8ffb0, glow: 1, ribs: 16, win: .8 });
      const y = d.top - F - 5;
      for (let k = -3; k <= 3; k++) { const L = Math.sqrt(r * r * .8 - (k * r / 4) ** 2) * 2; trim(rect(x - CX, z - CZ + k * r / 4, L, r / 7), y, y + 1.6, 0x3f6a30); lamp(rect(x - CX, z - CZ + k * r / 4, L, .5), y + 5, y + 5.2, k % 2 ? 0xff7ad8 : 0xfff0d0, 1.4); }
      ring(10, t => plant(...(([u, w]) => [u, y, w])(at0(t, r * .86)), .4));
    } else {
      d = K.dome(x, z, r, { type: form === 3 ? 'rib' : 'geo', ring: 1.3, locks: [a], win: .7, h: .66, poor: form === 1, color: form === 1 ? 0x8a8478 : 0xa8a49a });
      const top = d.top - F, shell = (t, b, m) => { const c = Math.cos(b) * m; return [x - CX + Math.cos(t) * r * c, z - CZ + Math.sin(t) * r * c]; };
      if (form === 2) for (let k = 0; k < 16; k++) { const t0 = k / 16 * TAU, t1 = (k + .92) / 16 * TAU; _c.set(0x6a665c); wall(shell(t0, .3, 1.025), shell(t1, .3, 1.025), shell(t1, .62, 1.025), shell(t0, .62, 1.025), top + d.H * Math.sin(.3) * 1.02, top + d.H * Math.sin(.62) * 1.02, [VILLA, 7 + k, 4, .95]); }
      if (form === 1) for (let k = 0; k < 9; k++) { const t0 = rnd() * TAU, t1 = t0 + .2 + rnd() * .2, b = rnd() * .7, e = b + .22; _c.set(pick([0x5c4a38, 0x4d555c, 0x6f5a3a, 0x3f4246])); wall(shell(t0, b, 1.03), shell(t1, b, 1.03), shell(t1, e, 1.03), shell(t0, e, 1.03), top + d.H * Math.sin(b) * 1.02, top + d.H * Math.sin(e) * 1.02, [PLAIN, 0, 0, 0]); }
      if (form === 3) ring(6, t => { const [u, w] = at0(t, r * .55), y = d.top + d.H * .83, b = new V(CX + u, y + 5, CZ + w); K.bar(new V(CX + u, y - 3, CZ + w), b, .5, { color: HUE.iron }); K.add(new THREE.SphereGeometry(5, 14, 5, 0, TAU, 0, 1).rotateX(-.9).rotateY(1), { color: 0xa8a49a, kind: 2, at: [b.x, b.y - 2, b.z] }); K.beacon(b.clone().add(new V(0, 4, 0)), HUE.ruby, { size: .6, mode: 'blink', rate: .4, phase: t }); });
    }
    K.tube([out(706, a), out(742, a)], 4, { windows: true, nodes: false });
    K.crew(x, z, d, { n: 3 });
    K.beacon(new V(x, d.apex + 3, z), HUE.white, { size: 1.2, mode: 'pulse', rate: .25, phase: i / 9 });
    K.pool(x, z, r * 2.2, .55);
  });

  // The collar stands on a buttress at every rib. Between them, plant: fins, tanks and stores.

  const busy = (a, m) => [...RING, ...gates.map(g => g[1])].some(b => Math.abs(((a - b + Math.PI) % TAU + TAU) % TAU - Math.PI) * 750 < m);
  ring(32, a0 => { const a = Math.PI / 2 - a0, [x, z] = out(724, a), [u, w] = out(707, a); K.beam(new V(x, at(x, z) - 1, z), new V(u, F + COLLAR - 1, w), 4.4, 3.2, { color: HUE.crete, kind: 4 }); K.box(x, at(x, z) - .8, z, 8, 4, 10, { color: HUE.block, kind: 3, yaw: face(Math.cos(a), Math.sin(a)) }); });
  ring(64, (a0, i) => {
    const a = a0 + .03;
    if (busy(a, 52)) return;
    const [x, z] = out(738 + rnd() * 14, a), y = at(x, z) - .5, yaw = face(Math.cos(a), Math.sin(a)), t = i % 4;
    if (t === 0) for (let k = 0; k < 6; k++) { const [u, w] = out(730 + k * 6, a); K.box(u, at(u, w), w, 24, 9, .5, { color: HUE.chalk, gloss: .1, yaw }); }
    else if (t === 1) for (const s of [-10, 0, 10]) K.drum(x - Math.sin(a) * s, y, z + Math.cos(a) * s, 4.2, 4.2, 9 + rnd() * 4, { seg: 14, color: HUE.crete, kind: 4 });
    else if (t === 2) { K.box(x, y, z, 30, 7, 16, { color: HUE.crete, kind: 4, yaw, win: .8 }); K.box(x + Math.cos(a) * 14, y, z + Math.sin(a) * 14, 16, 5, 10, { color: 0xb8b0a0, kind: 5, yaw, win: .5 }); }
    else for (let k = 0; k < 8; k++) yard.box(x - Math.sin(a) * (k % 4 * 7 - 10), y + (k > 3 ? 2.9 : 0), z + Math.cos(a) * (k % 4 * 7 - 10), 6, 2.8, 2.6, { color: pick(BRIGHT), kind: 2, yaw });
    if (i % 2) K.pool(x, z, 46, .5);
  });
  for (const [d, r, light] of [[58, 768, 'emerald'], [-68, 770, 'ruby'], [160, 770, 'emerald']]) { const [x, z] = out(r, d / 360 * TAU); K.pad(x, z, 17, { light, mark: 'h' }); K.pool(x, z, 44, .5); }

  // ---------- the glass ----------

  const STRUT = 0x868d94, glass = K.glass(CX, CZ, R, { h: SHARE, y: F - .5, collar: COLLAR, ribs: 32, rings: 4, tint: 0xffc48c, collarColor: 0x8f8b83, glow: .7, ribGlow: .24, ribColor: STRUT, win: 1.3, pierce: [[CX + AX, CZ + AZ, HOLE]] });

  await K.rest();

  // Honeycomb struts brace the lower glass between the ribs, as the art shows.

  const on = (k, b, m = 1.002) => { const a = k / 32 * TAU; return new V(CX + Math.sin(a) * R * m * Math.cos(b), glass.top - .2 + glass.H * m * Math.sin(b), CZ + Math.cos(a) * R * m * Math.cos(b)); };
  const hoop = j => j / 5 * Math.PI / 2 * .92;
  for (let k = 0; k < 32; k++) for (const j of [0, 1, 2]) { const b0 = j ? hoop(j) : .012, b1 = hoop(j + 1), up = (k + j) % 2; K.beam(on(k + (up ? 0 : 1), b0), on(k + .5, (b0 + b1) / 2), 2, 2, { color: STRUT, kind: 6, glow: .3, gloss: .4 }); K.beam(on(k + .5, (b0 + b1) / 2), on(k + (up ? 1 : 0), b1), 2, 2, { color: STRUT, kind: 6, glow: .3, gloss: .4 }); }
  K.crew(CX, CZ, { r: R, x: CX, z: CZ, y: F, top: glass.top, H: glass.H, apex: glass.apex }, { n: 26 });

  // ---------- light on the land and the kit's walls ----------

  K.pool(CX, CZ, 980, 1.3, [1, .8, .58]);
  ring(20, (a, i) => K.pool(...out(716, a), 90, .55, i % 3 ? [1, .74, .44] : [.7, .85, 1]));

  // ---------- the floor ----------

  // Two canvases over the whole floor: color, and light. Canvas x runs east and y south.

  const N = K.quality === 'high' ? 2048 : 1024, HALF = 712, M = N / HALF / 2, sheet = () => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.scale(M, M); g.translate(HALF, HALF); return g; };
  const paint = sheet(), glow = sheet(), trace = (g, p) => { g.beginPath(); p.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); };
  const fill = (g, p, c) => { trace(g, p); g.closePath(); g.fillStyle = c; g.fill(); };
  const line = (g, p, c, w) => { trace(g, p); g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(); };
  const spot = (x, z, r, rgb, k) => { const s = glow.createRadialGradient(x, z, 0, x, z, r); s.addColorStop(0, `rgba(${rgb},${k})`); s.addColorStop(.35, `rgba(${rgb},${k * .4})`); s.addColorStop(1, `rgba(${rgb},0)`); glow.fillStyle = s; glow.fillRect(x - r, z - r, 2 * r, 2 * r); };
  paint.fillStyle = '#55524e'; paint.fillRect(-HALF, -HALF, 2 * HALF, 2 * HALF);
  glow.fillStyle = '#000'; glow.fillRect(-HALF, -HALF, 2 * HALF, 2 * HALF);
  glow.globalCompositeOperation = 'lighter';
  const chords = AVENUES.map(([x, z, deg, w]) => { const a = deg / 360 * TAU, dx = Math.cos(a), dz = Math.sin(a), b = x * dx + z * dz, c = Math.sqrt(EDGE ** 2 - (x * x + z * z - b * b)); return { a: [x + dx * (-b - c), z + dz * (-b - c)], b: [x + dx * (-b + c), z + dz * (-b + c)], w, dx, dz }; });
  for (const p of lots) { fill(paint, inset(p, -3), '#7d7a73'); line(paint, [...inset(p, -3), inset(p, -3)[0]], '#a39f95', .9); }
  for (const c of chords) { line(paint, [c.a, c.b], '#8a867c', c.w * 2 + 5); line(paint, [c.a, c.b], '#34343a', c.w * 2 - 4); paint.setLineDash([5, 8]); line(paint, [c.a, c.b], '#b9b4a4', .8); paint.setLineDash([]); }
  paint.beginPath(); paint.arc(0, 0, LOOP, 0, TAU); paint.strokeStyle = '#3b3b41'; paint.lineWidth = 26; paint.stroke(); paint.strokeStyle = '#8a867c'; paint.lineWidth = 2; for (const r of [LOOP - 15, LOOP + 15]) { paint.beginPath(); paint.arc(0, 0, r, 0, TAU); paint.stroke(); }

  // The rim's garden belt under the collar.

  paint.beginPath(); paint.arc(0, 0, 687, 0, TAU); paint.strokeStyle = '#3f5c2d'; paint.lineWidth = 27; paint.stroke();
  ring(96, (a, i) => { paint.beginPath(); paint.arc(0, 0, 687, a, a + TAU / 96 * .7); paint.strokeStyle = ['#557a38', '#6b7f3c', '#4a6b34', '#8a7a4a'][i % 4]; paint.lineWidth = 12 + i % 3 * 5; paint.stroke(); });
  paint.beginPath(); paint.arc(0, 0, 673, 0, TAU); paint.strokeStyle = '#b8ae98'; paint.lineWidth = 4; paint.stroke();

  // Park: lawns with a lighter meadow, a stream that widens to ponds, paths. Then the arcology's court and the plaza.

  const bend = off => { const pts = []; for (let i = 0; i < PARK.length - 1; i++) for (let k = 0; k < 14; k++) { const u = k / 14, q = j => PARK[Math.min(PARK.length - 1, Math.max(0, j))], c = d => .5 * (2 * q(i)[d] + (q(i + 1)[d] - q(i - 1)[d]) * u + (2 * q(i - 1)[d] - 5 * q(i)[d] + 4 * q(i + 1)[d] - q(i + 2)[d]) * u * u + (3 * q(i)[d] - q(i - 1)[d] - 3 * q(i + 1)[d] + q(i + 2)[d]) * u ** 3); pts.push([c(0), c(1)]); } pts.push(PARK[PARK.length - 1]); return pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]), o = off(i / (pts.length - 1)); return [p[0] - (b[1] - a[1]) / L * o, p[1] + (b[0] - a[0]) / L * o]; }); };
  const spine = bend(() => 0), paths = [bend(u => 30 * Math.sin(u * 21)), bend(u => -34 * Math.sin(u * 17 + 1))], stream = bend(u => 13 * Math.sin(u * 13 + 2));
  line(paint, spine, '#8f8a7c', GREEN * 2 + 6); line(paint, spine, '#3f5f2c', GREEN * 2); line(paint, spine, '#527a35', GREEN * 1.25);
  for (let i = 0; i < 260; i++) { const p = pick(spine), a = rnd() * TAU, r = rnd() * 38; paint.beginPath(); paint.ellipse(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, 3 + rnd() * 9, 2 + rnd() * 5, a, 0, TAU); paint.fillStyle = pick(['#3a5a28', '#6d9340', '#4b7431', '#86a04a', '#a85a74', '#c9a24a']) + 'aa'; paint.fill(); }
  for (const p of paths) { line(paint, p, '#c9bfa6', 4.6); line(glow, p, 'rgba(255,196,120,.16)', 16); line(glow, p, 'rgba(255,200,130,.3)', 6); }
  paint.beginPath(); paint.arc(AX, AZ, 145, 0, TAU); paint.fillStyle = '#a49c8c'; paint.fill();
  ring(24, a => line(paint, [[AX + Math.cos(a) * 90, AZ + Math.sin(a) * 90], [AX + Math.cos(a) * 144, AZ + Math.sin(a) * 144]], '#7c7569', 2));
  fill(paint, rect(PX, PZ, PLAZA[2] * 2 + 10, PLAZA[3] * 2 + 10), '#a9a293');
  for (let i = -6; i <= 6; i++) for (let j = -7; j <= 7; j++) if ((i + j) % 2 === 0) fill(paint, rect(PX + i * 8, PZ + j * 8, 7.6, 7.6), '#c9c1ae');
  for (const r of [22, 15]) { paint.beginPath(); paint.arc(PX, PZ, r, 0, TAU); paint.strokeStyle = '#4d6a78'; paint.lineWidth = 3; paint.stroke(); }
  for (const [x, z, r] of SUBS) { paint.beginPath(); paint.arc(x, z, r + 9, 0, TAU); paint.fillStyle = '#99948a'; paint.fill(); }

  // The Loop's track bed: a planted strip between pale curbs, with striped paving round the station and the ramps.
  // It ends at the hoods.

  const bed = rail.filter(o => !o.shut).reduce((l, o) => { const c = l.at(-1); if (c && o.s - c.at(-1).s < 7) c.push(o); else l.push([o]); return l; }, []).map(l => l.map(o => [o.x, o.z])), court = f => rail.filter(f).map(o => [o.x, o.z]);
  for (const p of bed) { line(paint, p, '#b8ae98', 13); line(paint, p, '#3c4a34', 11.4); line(paint, p, '#4a4640', 4.4); }
  for (const o of rail) if (broad(o)) { const w = o.hall ? 27 : 16, a = Math.atan2(o.r[1], o.r[0]); fill(paint, rect(o.x, o.z, w * 2, 6.6, a), '#a9a293'); if (Math.round(o.s / 6) % 2) for (const s of [-1, 1]) fill(paint, rect(o.x + o.r[0] * s * (w + 7) / 2, o.z + o.r[1] * s * (w + 7) / 2, w - 9, 5.4, a), '#c9c1ae'); }

  // Light: a wash along every street, then lamps. The hue changes by quarter, as streetLight() does on the walls.

  const tone = (x, z) => Math.hypot(x + 300, z + 330) < 215 ? pick(['255,80,170', '255,196,60']) : Math.hypot(x - 230, z - 200) < 185 ? '130,190,255' : pick(['255,170,88', '255,184,104', '255,150,80']);
  for (const c of chords) { line(glow, [c.a, c.b], 'rgba(255,170,90,.2)', c.w * 3.4); line(glow, [c.a, c.b], 'rgba(255,184,110,.5)', c.w * 1.7); }
  for (const [x, z, r] of spills) spot(x, z, r, '150,190,255', .55);
  for (const p of bed) { line(glow, p, 'rgba(110,235,190,.14)', 15); line(glow, p, 'rgba(120,240,200,.3)', 3); }
  for (const o of rail) if (o.hall && Math.round(o.s / 6) % 2) for (const s of [-1, 1]) spot(o.x + o.r[0] * s * 20, o.z + o.r[1] * s * 20, 24, '255,206,140', .6);
  await K.rest();
  glow.beginPath(); glow.arc(0, 0, LOOP, 0, TAU); glow.strokeStyle = 'rgba(120,190,255,.2)'; glow.lineWidth = 30; glow.stroke();
  await K.rest();
  for (const p of lots) { const [x, z] = mid(p), c = tone(x, z), q = inset(p, -4); line(glow, [...q, q[0]], `rgba(${c},.16)`, 11); q.forEach(([a, b], i) => { if (i % 2 === 0) spot(a, b, 17, c, .5); }); }
  const lamps = [], along = (a, b, step, f) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = step / 2; s < L; s += step) f(lerp(a[0], b[0], s / L), lerp(a[1], b[1], s / L)); };
  for (const c of chords) for (const s of [-1, 1]) along([c.a[0] - c.dz * c.w * s, c.a[1] + c.dx * c.w * s], [c.b[0] - c.dz * c.w * s, c.b[1] + c.dx * c.w * s], 30, (x, z) => { if (kept(x, z) || Math.hypot(x, z) > EDGE - 4) return; spot(x, z, 20, '255,196,120', .75); lamps.push([x, z]); });
  await K.rest();
  for (const p of paths) p.forEach(([x, z], i) => { if (i % 2 || onRail(x, z, -3)) return; spot(x, z, 15, '255,206,140', .7); lamps.push([x, z]); });
  await K.rest();
  ring(28, a => spot(AX + Math.cos(a) * 139, AZ + Math.sin(a) * 139, 22, '255,186,110', .7));
  for (const s of [-1, 1]) along([PX - 50, PZ + s * 56], [PX + 50, PZ + s * 56], 14, (x, z) => { spot(x, z, 20, '255,226,180', .7); lamps.push([x, z]); });
  await K.rest();
  ring(150, a => { const x = Math.cos(a) * 673, z = Math.sin(a) * 673; spot(x, z, 19, '255,190,120', .7); lamps.push([x, z]); });
  await K.rest();
  spot(PX, PZ, 60, '190,220,255', .6);

  const tex = (g, srgb) => { const t = new THREE.CanvasTexture(g.canvas); t.flipY = false; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const floorMat = new THREE.MeshLambertMaterial({ color: 0x3a3a3a, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 4 });
  floorMat.userData.uniforms = { uPaint: { value: tex(paint, true) }, uGlow: { value: tex(glow, true) } };
  K.lit(floorMat, {
    key: 'lunacent floor', pools: .25, head: `uniform sampler2D uPaint, uGlow; ${STREET}`,
    emit: `
      vec2 q = vWP.xz - vec2(${CX}., ${CZ}.), uv = q / ${2 * HALF}. + .5;
      float px = max(length(fwidth(vWP)), 1e-3), fine = 1. - smoothstep(.15, .7, px);
      vec3 al = texture2D(uPaint, uv).rgb, g = texture2D(uGlow, uv).rgb * mix(.7, 1., smoothstep(.2, 1.2, px));
      al *= 1. + fine * (.24 * cell(floor(q / 1.4)) + .2 * soft(q * 1.7) - .22);
      float dirt = soft(q / 26.) * .3 + .82;
      diffuseColor.rgb = al * dirt;
      totalEmissiveRadiance += diffuseColor.rgb * (vec3(.10, .115, .15) * mix(1., .5, uNight) + g * mix(1.4, mix(1.05, 2.3, smoothstep(.6, 2.6, px)), uNight)) + g * g * mix(.012, .016, uNight) * (1. + mix(30., 58., uNight) * smoothstep(1.2, 3.5, px));
      diffuseColor.rgb *= mix(.6, .2, uNight);`,
  });

  // The floor is open over the Loop's trenches, a little past their walls (RIM in loop.js).

  const ground = new THREE.Shape().absarc(0, 0, R + 4, 0, TAU);
  for (const [a, b] of ramps) { const n = Math.ceil((b - a - 6) / 6), cut = Array.from({ length: n + 1 }, (_, i) => railAt(a + (b - a - 6) * i / n)), side = s => cut.map(o => new THREE.Vector2(o.x + o.r[0] * s, -o.z - o.r[1] * s)); ground.holes.push(new THREE.Path([...side(-9.4), ...side(9.4).reverse()])); }
  const floor = new THREE.Mesh(new THREE.ShapeGeometry(ground, 48).rotateX(-Math.PI / 2).translate(CX, F, CZ), floorMat);
  floor.userData.noShadow = floor.userData.far = true;
  K.group.add(floor);

  // ---------- water ----------

  _c.set(0x1d4a58);
  const pond = (x, z, r, sq = .7) => roof(disc(x, z, r, 26).map(([a, b]) => [a, z + (b - z) * sq]), .65, 0, 1, WATER);
  for (let i = 0; i < stream.length - 1; i++) { const [a, b] = [stream[i], stream[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / L * 3.4, (b[0] - a[0]) / L * 3.4]; if (Math.hypot(...a) < 610 && !onRail(...a, -4, broad)) roof([[a[0] - n[0], a[1] - n[1]], [b[0] - n[0], b[1] - n[1]], [b[0] + n[0], b[1] + n[1]], [a[0] + n[0], a[1] + n[1]]], .45, 0, 0, WATER); }

  // A stone wall stands where the stream runs under the station's court.

  for (let i = 1; i < stream.length; i++) { const [a, b] = [stream[i - 1], stream[i]]; if (onRail(...a, -4, broad) !== onRail(...b, -4, broad)) trim(rect(...b, 1.6, 10, Math.atan2(b[1] - a[1], b[0] - a[0])), -.2, 1.3, 0xb8ae98, { seed: 0 }); }
  const ponds = [[-10, 92, 30], [-420, -46, 25], [420, 70, 24], [-215, 44, 15]];
  for (const p of ponds) pond(...p);
  pond(PX, PZ, 13, 1);
  detail(() => {
    for (const [x, z, r] of ponds) ring(r, a => {
      const q = r + .2 + rnd() * 1.6, u = x + Math.cos(a) * q, w = z + Math.sin(a) * q * .7, b = .4 + rnd() * .9;
      if (rnd() < .7) trim(disc(u, w, b, 6, rnd()), -.1, .6 + b * .6, pick([0x5d5a54, 0x6f6a60, 0x45443f]), { q: disc(u, w, b * .5, 6) });
      else for (let k = 0; k < 7; k++) trim(rect(u + rnd() * 1.6, w + rnd() * 1.6, .09, .09, rnd()), 0, 1.4 + rnd() * 1.6, pick([0x5c7a3a, 0x748a44, 0x8a7a44]), { top: 2 });
    });
    for (const [a, b] of stream) if (Math.hypot(a, b) < 600 && !onRail(a, b, 0, broad)) for (const s of [-1, 1]) if (rnd() < .6) { const q = .4 + rnd() * .6; trim(disc(a + s * rnd(), b + s * 3.7, q, 6), 0, .5 + q * .5, pick([0x5d5a54, 0x6f6a60]), { q: disc(a + s * .3, b + s * 3.7, q * .5, 6) }); }
  });

  // The miners' memorial on the great pond: a black ring of name walls round a tall thin light. INVENTED shape.

  ring(18, (a, i) => { if (i % 6 < 5) for (const k of [0, 1, 2]) K.box(CX - 10 + Math.cos(a) * 36.3, F + (k ? 1.6 + k * .8 : .15), CZ + 92 + Math.sin(a) * 26.3, k ? 5 : 6.6, k ? .16 : .3, .12, { color: 0xffd9a0, glow: k ? 1 : 2.4, yaw: a + Math.PI / 2 }); });
  ring(18, (a, i) => { if (i % 6 < 5) K.box(CX - 10 + Math.cos(a) * 37, F, CZ + 92 + Math.sin(a) * 27, 7, 4.2, .9, { color: 0x24262a, gloss: .7, yaw: a + Math.PI / 2, win: 0 }); });
  lamp(disc(-10, 92, .8, 8), .2, 34, 0xfff0d2, 2.4, { q: disc(-10, 92, .25, 8) });
  trim(disc(-10, 92, 3, 12), 0, 1, 0x24262a);

  // ---------- trees, lamps and people ----------

  for (let i = 0, n = 0; i < 4000 && n < 430; i++) {
    const p = spine[Math.floor(rnd() * spine.length)], a = rnd() * TAU, r = GREEN * .95 * Math.sqrt(rnd()), x = p[0] + Math.cos(a) * r, z = p[1] + Math.sin(a) * r;
    if (Math.hypot(x, z) > EDGE || onRail(x, z, 1) || Math.hypot(x + 10, z - 92) < 46 || nearPark(x, z)[0] > GREEN - 2 || Math.hypot(x - AX, z - AZ) < 148) continue;
    if ([...paths, stream].some(q => q.some(([u, w]) => Math.hypot(x - u, z - w) < 6)) || ponds.some(([u, w, s]) => Math.hypot(x - u, z - w) < s + 9)) continue;
    plant(x, 0, z, .8 + .5 * rnd()); n++;
  }
  for (const c of chords) for (const s of [-1, 1]) along([c.a[0] - c.dz * (c.w - 1) * s, c.a[1] + c.dx * (c.w - 1) * s], [c.b[0] - c.dz * (c.w - 1) * s, c.b[1] + c.dx * (c.w - 1) * s], 27, (x, z) => { if (!kept(x, z) && !onRail(x, z) && Math.hypot(x, z) < EDGE - 8 && rnd() < .6) plant(x, 0, z, .42); });
  ring(190, a => { if (rnd() < .8) plant(Math.cos(a) * (680 + rnd() * 12), 0, Math.sin(a) * (680 + rnd() * 12), .36); });
  ring(64, (a, i) => { if (i % 4 === 3) return; const c = (q, u) => [Math.cos(u) * q, Math.sin(u) * q]; block([c(625, a), c(637, a), c(637, a + .075), c(625, a + .075)], -.5, 6 + rnd() * 9, { style: pick([TENEMENT, FLATS, VILLA]), lit: .75, color: pick(PALE), top: rnd() < .5 ? 1 : 0 }); });
  for (const s of [-1, 1]) for (let i = -3; i <= 3; i++) plant(PX + i * 15, 0, PZ + s * 50, .55);

  // Things that live in the dome's light share this material. LEAF is a crown of leaves, a kind
  // the kit does not draw on. Close by, its outline frays.

  const LEAF = -1, tame = K.lit(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
    look: true, key: 'lunacent life', head: STREET,
    emit: `
      vec3 al = diffuseColor.rgb, n = normalize(vWN);
      vec2 q = vWP.xz - vec2(${CX}., ${CZ}.);
      if (vLook.w < -.5) {
        float px = max(length(fwidth(vWP)), 1e-3), a = soft(vWP.xz * 1.1 + vWP.y * .9), b = soft(vec2(vWP.x + vWP.z, vWP.y - vWP.x) * 3.1), c = soft(vec2(vWP.z - vWP.y, vWP.x + vWP.y) * 7.);
        if (px < .16 && abs(dot(n, normalize(cameraPosition - vWP))) < .85 * b * c + .12 * c) discard;
        al *= mix(.5 + .8 * a, .2 + .7 * a + .55 * b + .5 * c, 1. - smoothstep(.12, .5, px)); diffuseColor.rgb = al;
      }
      float h = max(vWP.y - ${F.toFixed(2)}, 0.);
      totalEmissiveRadiance += al * (vec3(.12, .14, .17) * (.5 + .5 * n.y) + streetLight(q) * (.9 * exp(-h / 9.) + .1) * (.75 - .25 * n.y));
      diffuseColor.rgb = al * mix(.8, .5, uNight);`,
  });

  // A tree of the low gravity: a thin trunk and narrow crowns, about 26 m high.

  const grove = K.copies(S => {
    S.add(new THREE.CylinderGeometry(.16, .4, 20, 4, 1, true), { color: 0x7a624a, at: [0, 10, 0] });
    for (const [x, y, z, w, h, c] of [[.2, 23, 0, 2.5, 5.4, 0x5a7c42], [1.5, 16.6, .7, 2.2, 3.8, 0x476a36], [-1.2, 13, -1, 1.9, 3, 0x3c5c30]]) {
      const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, n = g.attributes.normal;
      for (let i = 0; i < p.count; i++) n.setXYZ(i, p.getX(i), p.getY(i), p.getZ(i));
      S.add(g.scale(w, h, w), { color: c, kind: LEAF, at: [x, y, z] });
    }
  }, trees.map(([x, y, z, s, a]) => new THREE.Matrix4().makeRotationY(a).scale(new V(s, s, s)).setPosition(W(x, y, z))));
  await K.rest();
  grove.material = tame;
  grove.userData.noShadow = true;
  grove.frustumCulled = false;

  // Close by, the same trees have bent trunks, branches and sprays of leaves that sway. settle() swaps them in.

  const leafy = () => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#5a4c40'; g.fillRect(0, 0, 16, 16);
    for (let k = 0; k < 230; k++) { const u = rnd() * 2 - 1, h = rnd(), w = 104 * Math.sin(Math.PI * Math.min(1, h * .8 + .16)) * Math.sqrt(rnd()) * Math.sign(u), v = 175 + Math.floor(rnd() * 80); g.save(); g.translate(132 + w, 30 + h * 200); g.rotate(w / 90 + (rnd() - .5) * .9); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(0, 0, 3.4 + rnd() * 2.4, 12 + rnd() * 9, 0, 0, TAU); g.fill(); g.restore(); }
    const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 4; return t;
  };
  const tp = [], tn = [], tu = [], tc = [], leafV = (p, n, u, c) => { tp.push(...p); tn.push(...n); tu.push(...u); tc.push(c.r, c.g, c.b); };
  const limb = (pts, w0, w1, c) => { for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 5; k++) { const v = (j, m) => { const a = m / 5 * TAU, w = lerp(w0, w1, j / (pts.length - 1)); return [[pts[j][0] + Math.cos(a) * w, pts[j][1], pts[j][2] + Math.sin(a) * w], [Math.cos(a), 0, Math.sin(a)], [.02, .02], c]; }; for (const [j, m] of [[i, k], [i, k + 1], [i + 1, k + 1], [i, k], [i + 1, k + 1], [i + 1, k]]) leafV(...v(j, m)); } };
  const BARK = new THREE.Color(0x6a5844), trunk = [[0, 0, 0], [.35, 6, .1], [.1, 12, .4], [-.3, 18, .2], [.1, 24, 0]];
  limb(trunk, .42, .1, BARK);
  const sprays = [[.1, 25.4, 0, 1.9, 5.4], [-.5, 21.5, .6, 2.1, 4.6]];
  for (const [a, y, L, h] of [[.4, 10.5, 3.4, 5], [2.4, 13, 3.6, 6], [4.4, 15.5, 3, 5], [5.5, 18.5, 2.4, 4]]) { const e = [Math.cos(a) * L, y + h, Math.sin(a) * L]; limb([[0, y, .2], [e[0] * .55, y + h * .4, e[2] * .55], e], .17, .05, BARK); sprays.push([e[0], e[1] + 1.2, e[2], 1.7, 3.7], [e[0] * .6, e[1] - 1.6, e[2] * .6, 1.4, 2.7]); }
  for (const [x, y, z, w, h] of sprays) for (let k = 0; k < 4; k++) {
    const a = k / 4 * Math.PI + x, tilt = (k - 1.5) * .22, ux = Math.cos(a), uz = Math.sin(a), shade = new THREE.Color().setScalar(.62 + .11 * k);
    for (const [s, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const o = v * tilt; leafV([x + ux * s * w - uz * o, y + v * h * .62, z + uz * s * w + ux * o], [ux * s * .8, .5 + v * .4, uz * s * .8], [.52 + s * .43, .5 - v * .44], shade); }
  }
  const tg = new THREE.BufferGeometry();
  for (const [k, a, n] of [['position', tp, 3], ['normal', tn, 3], ['uv', tu, 2], ['color', tc, 3]]) tg.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
  const clock = { value: 0 }, wood = K.lit(new THREE.MeshLambertMaterial({ vertexColors: true, map: leafy(), alphaTest: .4, side: THREE.DoubleSide }), {
    key: 'lunacent trees', head: STREET,
    emit: `
      if (vMapUv.x < .05) diffuseColor.rgb = vec3(.15, .105, .07);
      vec3 al = diffuseColor.rgb; float h = max(vWP.y - ${F.toFixed(2)}, 0.);
      totalEmissiveRadiance += al * (vec3(.13, .15, .18) + streetLight(vWP.xz - vec2(${CX}., ${CZ}.)) * (1.2 * exp(-h / 9.) + .16)) * (.75 + .5 * cell(floor(vWP.xz * 2. + vWP.y)));
      diffuseColor.rgb = al * mix(.16, .4, uNight);`,
  });
  const NEAR_TREES = 420, copse = new THREE.InstancedMesh(tg, wood, NEAR_TREES), woodDress = wood.onBeforeCompile;
  wood.onBeforeCompile = s => { woodDress(s); s.uniforms.uSway = clock; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uSway;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float ph = instanceMatrix[3].x * .13 + instanceMatrix[3].z * .17, k = pow(max(position.y, 0.) / 26., 2.); transformed.x += k * (.55 * sin(uSway * .55 + ph) + .12 * sin(uSway * 1.9 + position.y + ph)); transformed.z += k * .4 * cos(uSway * .43 + ph); }'); };
  copse.userData.noShadow = true; copse.frustumCulled = false; copse.visible = false;
  const LEAVES = [0x5c8a42, 0x4d7a3c, 0x7f9c72, 0x6b9440, 0x8fa88a, 0x57803a, 0xc98a9c].map(c => new THREE.Color(c));
  trees.forEach(p => { p.m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((rnd() - .5) * .12, p[4], (rnd() - .5) * .12)).scale(new V(p[3] * (.85 + rnd() * .3), p[3] * (.85 + rnd() * .35), p[3] * (.85 + rnd() * .3))).setPosition(W(p[0], p[1], p[2])); p.far = new THREE.Matrix4(); p.leaf = rnd() < .07 ? LEAVES[6] : pick(LEAVES.slice(0, 6)); });
  trees.forEach((p, i) => { grove.getMatrixAt(i, p.far); });
  for (let i = 0; i < NEAR_TREES; i++) copse.setColorAt(i, LEAVES[0]);
  K.group.add(copse);

  const posts = K.copies(S => { S.box(0, 0, 0, .2, 6, .2, { color: HUE.basalt }); S.box(0, 6, 0, .9, .35, .9, { color: 0xffd9a0, glow: 1.9 }); }, lamps.map(([x, z]) => new THREE.Matrix4().setPosition(W(x, 0, z))), { moving: true, dist: 2600 });
  posts.material = tame;

  // The life of a street: ten meters of pavement with people, a stall, a bench and planters. The copies stand at
  // the spots nearest the camera.

  const spots = [];
  const stand = (a, b, off) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L; along(a, b, 13, (x, z) => { const u = x - dz * off, w = z + dx * off; if (Math.hypot(u, w) < EDGE - 6) spots.push([u, w, Math.atan2(dz, dx) + (off < 0 ? Math.PI : 0)]); }); };
  for (const c of chords) for (const s of [-1, 1]) stand(c.a, c.b, (c.w - 1) * s);
  for (const p of paths) for (let i = 0; i < p.length - 3; i += 3) stand(p[i], p[i + 3], 0);
  const wet = (x, z) => ponds.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + 5) || stream.some(([a, b]) => Math.hypot(x - a, z - b) < 9), streets = spots.filter(([x, z]) => !wet(x, z) && !onRail(x, z, 2, sunk) && !onRail(x, z, -2, o => !broad(o)) && !rounds.some(([a, b, r]) => Math.hypot(x - a, z - b) < r - 3));
  for (let i = 0; i < 64; i++) { const a = own() * TAU, r = 17 + own() * 36; const s = [PX + Math.cos(a) * r, PZ + Math.sin(a) * r, own() * TAU]; s.square = true; streets.push(s); }
  ring(56, a => streets.push([AX + Math.cos(a) * 141, AZ + Math.sin(a) * 141, a + Math.PI / 2]));
  // A walker is marked by the spot it starts from. The vertex shader slides it along the pavement in slow low hops.
  // walks holds three groups in one shape: passers-by, a tour behind a guide's lamp, and two officers with a bench of
  // idlers. Each copy shows the one its place picks.

  const figure = (S, x, z, c, guide = 0) => {
    S.box(x - .1, 0, z, .15, .8, .2, { color: 0x2c2e34, glow: .06 }).box(x + .12, 0, z + .08, .15, .8, .2, { color: 0x2c2e34, glow: .06 });
    S.box(x, .78, z, .5, .68, .3, { color: c, glow: .1 }).box(x, .82, z - .2, .36, .5, .16, { color: 0x4a4640, glow: .05 });
    S.add(oct(.2), { color: 0xc99a78, glow: .1, at: [x, 1.66, z] });
    if (guide) S.box(x, 1.9, z, .06, .9, .06, { color: HUE.iron }).box(x, 2.7, z, .34, .34, .34, { color: 0xffe08a, glow: 4 });
  };
  const GROUPS = [
    [[-5, .5, 1], [-3.6, -.6, -1], [-1.6, .9, 1.2], [.4, -1, -.9], [2.2, .2, .8], [3.8, 1.2, -1.1], [5.2, -.4, 1]],
    [[4, .2, .6, 1], [2.6, .6, .6], [2, -.4, .6], [1.2, .8, .6], [.4, 0, .6], [-.4, .9, .6], [-1.2, -.3, .6]],
    [[1, .3, .7, 2], [.2, .9, .7, 2], [-4, -1, -1], [4.6, 1.4, 0], [5.4, 1.5, 0]],
  ], STALLS = 34, WALKS = 110, stalls = K.copies(S => {
    [[-.6, 1.5], [-1.5, 1.4], [-2.4, 1.6], [-3.2, 1.3], [-4.1, 1.5], [1.2, 1.5], [2.3, 1.4]].forEach(([x, z], i) => figure(S, x, z, COATS[i]));
    figure(S, 1.8, 3.9, 0xe6e2d8);
    S.box(1.5, 0, 3, 3.6, 1, 1.1, { color: 0x5a4030 }).box(1.5, 1, 3, 3.3, .12, .9, { color: 0xb98a4a, glow: .3 }).box(1.5, 2.8, 2.8, 4, .14, 2.6, { color: 0x9a3a28, glow: .25 });
    S.box(1.5, 2.3, 1.5, 3.8, .5, .08, { color: 0xffb050, glow: 1.2 }).box(1.5, 2.66, 3, 3, .08, .2, { color: 0xffe6b8, glow: 2 });
    for (const x of [.4, 1.5, 2.6]) S.drum(x, 1.1, 3.1, .3, .26, .35, { seg: 8, color: 0x9a9da2, gloss: .7 }).box(x, 2.1, 1.7, .3, .4, .3, { color: 0xff4a3a, glow: 1.6 });
    for (const x of [-.3, 3.3]) S.box(x, 0, 1.7, .1, 2.8, .1, { color: HUE.basalt }).box(x, 0, 4, .1, 2.8, .1, { color: HUE.basalt });
    S.box(-2.4, .4, 3, 2.4, .12, .6, { color: 0x8a6a44 }).box(-5, 0, 2.9, 1.6, .7, 1, { color: 0x6b6a66 });
    S.add(ico(.9, 0), { color: 0x4a7a38, kind: LEAF, at: [-5, 1.1, 2.9] });
  }, Array.from({ length: STALLS }, () => new THREE.Matrix4()), { moving: true }), walks = K.copies(S => {
    GROUPS.forEach((list, k) => list.forEach(([x, z, , guide], i) => figure(S, x + k * 100, z, guide === 2 ? 0x2f4766 : COATS[(i + k * 3) % 7], guide === 1)));
    S.box(205, .4, 1.9, 2.4, .12, .6, { color: 0x8a6a44 }).box(205, .5, 2.2, 2.4, .6, .1, { color: 0x8a6a44 });
  }, Array.from({ length: WALKS }, () => new THREE.Matrix4()), { moving: true });
  const stride = tame.clone();
  {
    const P = walks.geometry.attributes.position, data = [];
    for (let i = 0; i < P.count; i++) {
      const k = Math.round(P.getX(i) / 100), x = P.getX(i) - k * 100, z = P.getZ(i);
      const f = GROUPS[k].reduce((b, f) => { const q = Math.hypot(f[0] - x, f[1] - z); return q < b[0] ? [q, f] : b; }, [9, null]), walker = f[0] < .65 && f[1][2] !== 0;
      await K.rest();
      P.setX(i, x); data.push(k, walker ? f[1][0] : 0, walker ? f[1][2] : 0);
    }
    walks.geometry.setAttribute('aWalk', new THREE.Float32BufferAttribute(data, 3));
    stride.onBeforeCompile = s => {
      tame.onBeforeCompile(s); s.uniforms.uSway = clock;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aWalk; uniform float uSway;').replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          float ph = fract(sin(dot(instanceMatrix[3].xz, vec2(12.99, 78.23))) * 437.5), mine = 1. - step(.5, abs(floor(ph * 3.) - aWalk.x));
          if (aWalk.z != 0.) {
            float run = mod(aWalk.y + aWalk.z * uSway * 1.3 + ph * 13. + 6.5, 13.) - 6.5, near = smoothstep(0., .6, 6.5 - abs(run));
            transformed.x = run + (position.x - aWalk.y) * near * sign(aWalk.z);
            transformed.z = position.z;
            transformed.y = position.y * near + .28 * abs(sin(uSway * 2.2 + aWalk.y * 3. + ph * 6.));
          }
          transformed *= mine;
        }`);
    };
    stride.customProgramCacheKey = () => 'lunacent stride';
  }
  stalls.material = tame; walks.material = stride; stalls.visible = walks.visible = false;

  // One spot in five has a stall, none in the park.

  streets.forEach((s, i) => { s.stall = i % 5 === 0 && nearPark(s[0], s[1])[0] > GREEN; });

  // ---------- screens ----------

  // Eight frames of NBN's day, 512 x 320 each, over a strip of ticker text. All of it is INVENTED.

  const reel = () => {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 736;
    const g = c.getContext('2d'), font = n => `700 ${n}px "Arial Narrow", "Helvetica Neue", Arial, sans-serif`;
    const put = (t, x, y, n, col, al = 'left') => { g.font = font(n); g.fillStyle = col; g.textAlign = al; g.fillText(t, x, y); };
    const back = (a, b) => { const q = g.createLinearGradient(0, 0, 0, 320); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, 512, 320); };
    const circle = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
    const bust = (x, y, k, skin, coat, hair) => { g.fillStyle = coat; g.beginPath(); g.ellipse(x, y + 150 * k, 105 * k, 90 * k, 0, 0, TAU); g.fill(); g.fillStyle = skin; g.fillRect(x - 17 * k, y + 32 * k, 34 * k, 40 * k); g.beginPath(); g.ellipse(x, y, 38 * k, 50 * k, 0, 0, TAU); g.fill(); g.fillStyle = hair; g.beginPath(); g.ellipse(x, y - 20 * k, 45 * k, 40 * k, 0, Math.PI, TAU); g.fill(); g.fillRect(x - 45 * k, y - 22 * k, 13 * k, 52 * k); };
    const bar = (t, col) => { g.fillStyle = col; g.fillRect(0, 250, 512, 44); put(t, 16, 283, 32, '#fff'); };
    const art = [
      () => { back('#0a2b52', '#05101e'); for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(90,170,255,${.08 + .05 * (i % 3)})`; g.fillRect(i * 62, 30 + i % 4 * 18, 40, 200); } bust(350, 120, 1, '#c98d68', '#8a1f38', '#1b1216'); bar('SHUTTLES ON TIME', '#b0182c'); put('NBN', 20, 62, 50, '#ffd23a'); },
      () => { back('#1c0d2c', '#4a1038'); circle(370, 150, 96, '#ff5ab0'); circle(370, 150, 80, '#2a0d30'); g.fillStyle = '#8ff0ff'; g.fillRect(345, 70, 50, 150); g.fillStyle = '#e8ffff'; g.fillRect(355, 52, 30, 22); put('FIZZ', 24, 130, 96, '#fff'); put('AT ONE-SIXTH G', 26, 178, 34, '#ffb0dc'); },
      () => { back('#07301e', '#03150e'); put('G-BALL', 24, 62, 44, '#9dffb8'); put('ARENA', 40, 150, 58, '#fff'); put('41', 470, 150, 78, '#ffd23a', 'right'); put('KAGUYA', 40, 232, 58, '#fff'); put('38', 470, 232, 78, '#ffd23a', 'right'); g.fillStyle = '#2cff8a'; g.fillRect(24, 170, 464, 4); },
      () => { back('#ffc81e', '#e07a10'); put('NBN', 256, 210, 190, '#1a1206', 'center'); put('ALWAYS ON', 256, 272, 44, '#1a1206', 'center'); },
      () => { back('#02060f', '#041a30'); circle(140, 160, 108, '#1d5fa8'); g.fillStyle = '#d8ecff'; for (let i = 0; i < 26; i++) { g.beginPath(); g.ellipse(70 + i * 37 % 140, 80 + i * 53 % 160, 24, 5, i * .5, 0, TAU); g.fill(); } put('EARTH', 285, 90, 50, '#9fd0ff'); put('STORMS', 285, 150, 46, '#fff'); put('31 C', 285, 220, 66, '#ffd23a'); },
      () => { back('#200707', '#5a1712'); bust(140, 130, 1.15, '#8d5b41', '#d8b04a', '#0e0a0a'); put('TONIGHT', 270, 110, 56, '#ffd23a'); put('RED DUST', 270, 170, 50, '#fff'); put('EPISODE 9', 270, 220, 32, '#ff9a7a'); },
      () => { back('#e4eef4', '#8fb4c8'); g.fillStyle = '#22303c'; g.beginPath(); g.ellipse(340, 190, 130, 44, 0, 0, TAU); g.fill(); g.fillStyle = '#6fd0ff'; g.beginPath(); g.ellipse(320, 160, 70, 34, 0, Math.PI, TAU); g.fill(); put('HOPPERS', 24, 84, 60, '#1c2a36'); put('FROM 900 A WEEK', 26, 130, 30, '#1c2a36'); },
      () => { back('#081830', '#0a3c4c'); for (let i = 0; i < 15; i++) { g.fillStyle = i % 4 ? '#2ad0c0' : '#ff6a5a'; const h = 40 + 130 * Math.abs(Math.sin(i * 1.7)); g.fillRect(24 + i * 32, 240 - h, 20, h); } put('HELIUM-3', 24, 60, 52, '#fff'); put('+1.2', 488, 60, 52, '#2cff8a', 'right'); },
    ];
    g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 736);
    art.forEach((f, i) => { g.save(); g.translate(i % 4 * 512, i > 3 ? 320 : 0); g.beginPath(); g.rect(0, 0, 512, 320); g.clip(); f(); g.restore(); });
    const news = [['NBN LUNACENT', '#ffd23a'], ['KAGUYA: ALL BERTHS OPEN', '#fff'], ['WATER 61.40', '#7fe0ff'], ['ARENA 41  KAGUYA 38', '#9dffb8'], ['AIR QUALITY GOOD', '#fff'], ['SHIFT CHANGE 22:00', '#ff8ac8']];
    g.font = font(70); const w = news.reduce((t, [a]) => t + g.measureText(a).width + 70, 0); let x = 0;
    g.save(); g.translate(0, 640); g.scale(2048 / w, 1); for (const [t, col] of news) { put(t, x + 35, 73, 70, col); x += g.measureText(t).width + 70; } g.restore();
    const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
    return t;
  };

  // ---------- the walls' material ----------

  const shapeOf = b => { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', b.pos, 3], ['normal', b.nor, 3], ['color', b.col, 3], ['aFace', b.fce, 4], ['aMode', b.mod, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); return g; };
  const mat = K.lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, side: THREE.DoubleSide }), {
    key: 'lunacent walls', pools: .35, head: `varying vec4 vFace, vMode; uniform sampler2D uReel; ${STREET}`,
    emit: `
      vec3 al = diffuseColor.rgb, add = vec3(0.), N = normalize(vWN), D = normalize(vWP - cameraPosition);
      vec2 pq = vWP.xz - vec2(${CX}., ${CZ}.);
      vec3 street = streetLight(pq);
      float st = vMode.x, seed = vMode.y, px = max(length(fwidth(vWP)), 1e-3), high = max(vWP.y - ${F.toFixed(2)}, 0.), gl = 0., dimmed = mix(.42, 1., uNight);
      vec2 su = vec2(1. - vFace.x / max(vFace.z, .01), 1. - vFace.y / max(vFace.w, .01)), sx = dFdx(su), sy = dFdy(su), tu = vec2(-vFace.x - uTime * .012, .87 + .13 * su.y), tx = dFdx(tu), ty = dFdy(tu);
      if (st < .5) {

        // Roofs: plates, a parapet, skylights and vents. Gardens get beds and paths.

        vec2 q = vFace.xy; float e = vFace.z, fine = 1. - smoothstep(.5, 2.2, px);
        if (vMode.z > .5) { al *= .6 + .8 * soft(q / 3. + seed); al = mix(al, vec3(.34, .29, .2), fine * step(.82, soft(q / 5. + seed * 3.))); add += street * .05; }
        else {
          vec2 c = q / vec2(6., 4.5), id = floor(c), f = fract(c);
          al *= mix(1., .74 + .4 * cell(id + seed), fine);
          float sky = step(.86, cell(id + seed + 5.)) * step(.2, f.x) * step(f.x, .8) * step(.22, f.y) * step(f.y, .78) * step(2.5, e);
          add += mix(vec3(1., .75, .45), vec3(.6, .85, 1.), step(.5, cell(id + 9.))) * sky * fine * .8;
          al *= 1. - .6 * fine * step(.9, cell(floor(q / 2.2) + seed + 2.));
        }
        float edge = 1. - smoothstep(.5, .5 + max(px, .3), e);
        al = mix(al, vec3(.75), edge * .5);
        add += street * edge * step(.55, fract(seed * 3.7)) * .4;
        al *= mix(1., .55, smoothstep(1.2, 3., px));
      } else if (st > 10.5) {

        // The ticker that runs round the NBN dome, in rows of lamps close by.

        vec3 t = textureGrad(uReel, tu, tx, ty).rgb;
        vec2 dots = abs(fract(vec2(vFace.x * 700., vFace.y * 3.2)) - .5);
        add = (t * 1.5 + vec3(.05, .03, .01)) * mix(1., .55 + .9 * step(max(dots.x, dots.y), .36), 1. - smoothstep(.04, .14, px)) * mix(.7, 1., uNight); al = vec3(.02);
      } else if (st > 9.5) {
        float beat = vMode.z > 1.5 ? step(.5, fract(uTime * 1.6 + seed)) * (.4 + .6 * step(.3, fract(uTime * 9.))) : vMode.z > .5 ? (.62 + .7 * pow(fract(high / 90. - uTime * .22), 12.)) * mix(.8, step(.14, fract(high / 2.6)), 1. - smoothstep(.3, .9, px)) : 1.;
        add = al * vMode.w * beat * dimmed * 1.3; al *= .3;
      } else if (st > 8.5) {
        float pf = 1. - smoothstep(.3, 1.2, px);
        al *= mix(1., (.86 + .24 * cell(floor(vec2(vFace.x + pq.x * .5, vFace.y) / vec2(2.6, 3.1)) + seed)) * (.8 + .3 * soft(vec2((pq.x + pq.y) * 1.4, vWP.y * .22))), pf);
      } else if (st > 7.5) {

        // Dark water. Lit windows stand in it as long streaks toward the eye, and so does the memorial's light.

        vec2 to = normalize(D.xz + 1e-4), side = vec2(-to.y, to.x);
        float wob = soft(pq / 1.7 + uTime * .3) - .5, ac = dot(pq, side) + wob * 1.3, lo = dot(pq, to);
        float graze = pow(max(1. - max(-D.y, 0.), 0.), 1.5), streak = smoothstep(.62, .95, soft(vec2(ac / 1.5, lo / 26.))) * (.55 + .7 * soft(vec2(ac * 2., lo * 1.6 - uTime * .5)));
        vec2 lamp = vec2(-10., 92.) - pq; float beam = exp(-pow(dot(lamp, side) + wob * 1.6, 2.) / 1.4) * step(0., dot(lamp, to)) * exp(-length(lamp) / 34.);
        al = vec3(.01, .028, .026);
        add += vec3(.006, .02, .021) + street * streak * graze * .75 + vec3(1., .92, .78) * beam * (.6 + .8 * soft(vec2(ac, lo * 2.))) * 1.2 * dimmed;
        if (vMode.z > .5) { float ed = vFace.z, foam = 1. - smoothstep(.15, .5 + px, ed + wob * .5); add += street * foam * .32; al += .1 * foam; }
      } else if (st > 6.5) {

        // Screens: a picture that fades to the next, scan lines, a rare flicker, and a ticker along the foot.

        al = vec3(.015);
        if (abs(N.y) < .5 && vFace.z > 2.) {
          float tt = uTime / 5.5 + seed, i0 = floor(tt), a0 = floor(cell(vec2(i0, floor(seed))) * 8.), a1 = floor(cell(vec2(i0 + 1., floor(seed))) * 8.);
          vec2 k = vec2(.25, 320. / 736.);
          vec2 inn = clamp(su, .006, .994);
          vec3 p0 = textureGrad(uReel, (inn + vec2(mod(a0, 4.), floor(a0 / 4.))) * k, sx * k, sy * k).rgb, p1 = textureGrad(uReel, (inn + vec2(mod(a1, 4.), floor(a1 / 4.))) * k, sx * k, sy * k).rgb;
          vec3 pic = mix(p0, p1, smoothstep(.86, 1., fract(tt)));
          float lines = mix(1., .72 + .28 * step(.3, fract(vFace.y * 3.)), 1. - smoothstep(.08, .25, px));
          float bad = step(.985, cell(vec2(floor(uTime * 9.), floor(seed)))), roll = 1. + .18 * smoothstep(.93, 1., sin(vFace.y * .5 - uTime * 1.3));
          add = pic * pic * 1.15 * lines * roll * (1. - .6 * bad) * mix(.75, 1., uNight);
        }
      } else {
        float s = vFace.x, h = vFace.y, W = vFace.z, H = vFace.w, fh = H / max(1., floor(H / vMode.z + .5));
        float kin = fract(floor(seed) * .377), wide = st < 1.5 ? 2.5 : st < 2.5 ? 3.9 : st < 3.5 ? 3.1 : st < 4.5 ? 3.6 : st < 5.5 ? 5.5 : 6.5;
        if (st < 3.5) wide *= .75 + .6 * kin;
        float bw = W / max(1., floor(W / wide + .5));
        vec2 q = vec2(s / bw, h / fh), id = floor(q), f = fract(q), sd = vec2(seed, seed * 1.7);
        float shop = step(vWP.y - ${F.toFixed(2)}, 5.2) * step(st, 4.5), near = 1. - smoothstep(.9, 2.4, px), mids = 1. - smoothstep(5., 12., px);
        float one = cell(id + sd), two = cell(id + sd + 31.);
        vec4 box = st < 1.5 ? vec4(.22, .78, .3, .74) : st < 2.5 ? vec4(.03, .97, .3, .82) : st < 3.5 ? vec4(.14, .86, .16, .8) : st < 4.5 ? vec4(.03, .97, .07, .9) : st < 5.5 ? vec4(.24, .76, .08, .92) : vec4(.06, .94, .58, .74);
        if (st < 3.5) { box.z += .16 * step(.55, fract(kin * 7.)); box.xy = mix(box.xy, vec2(.2, .8), step(.6, fract(kin * 3.))); }
        box = mix(box, vec4(.06, .94, .05, .84), shop);
        float pane = step(box.x, f.x) * step(f.x, box.y) * step(box.z, f.y) * step(f.y, box.w), share = (box.y - box.x) * (box.w - box.z);
        float hot = mix(vMode.w, .9, shop), lit_ = step(1. - hot, one) * (st < 4.5 && shop < .5 ? .22 + .95 * two * two : .4 + .8 * two);
        vec3 tint = mix(vec3(1., .6, .28), vec3(1., .82, .58), two);
        if (st > 1.5 && st < 2.5) tint = mix(tint, vec3(.62, .8, 1.), step(.45, cell(vec2(id.y, seed)))) * .8;
        if (st > 5.5) tint = vec3(.7, .85, 1.);
        if (st < 1.5) tint = two < .1 ? vec3(1., .3, .55) : two > .92 ? vec3(.3, .9, .8) : tint;
        tint = mix(tint, tint * street * 1.7, .3 + .45 * smoothstep(1.5, 4., px));
        tint = mix(tint, street * 1.25, shop * .6);

        // Close by, each window is a small room: walls, a floor, a ceiling lamp and a back wall.

        vec3 room = tint;
        float deep = 1. - smoothstep(.12, .35, px);
        if (deep > 0. && pane > .5) {
          vec3 T = normalize(vec3(-N.z, 0., N.x)); float dn = max(-dot(D, N), .08), dt = dot(D, T), dy = D.y, x0 = f.x * bw, y0 = f.y * fh;
          float tx = (dt > 0. ? bw - x0 : x0) / max(abs(dt), .001), ty = (dy > 0. ? fh - y0 : y0) / max(abs(dy), .001), tz = 5. / dn, t = min(tx, min(ty, tz)), k = t * dn / 5.;
          vec2 at_ = vec2(x0 + dt * t, y0 + dy * t);
          vec3 c = t == tz ? vec3(.7) * (.75 + .5 * cell(floor(at_ / vec2(.9, 1.1)) + id)) * (1. - .6 * step(abs(at_.x - bw * (.3 + .4 * one)), .5) * step(at_.y, 2.1)) : t == ty ? (dy > 0. ? vec3(.5 + 1.8 * step(abs(at_.x - bw * .5), .5) * step(.3, k) * step(k, .7)) : vec3(.34, .24, .17)) : vec3(.55, .5, .45) * (1.2 - .5 * k);
          room = mix(room, tint * c * 1.35, deep);
        }
        float mull = (1. - smoothstep(.2, .6, px)) * max(step(abs(fract(q.x * (st > 1.5 && st < 2.5 ? 3. : 2.)) - .5), .03), step(abs(f.y - box.z - .1), .012));
        vec3 seen = room * lit_ * pane * (1. - .8 * mull);

        // Farther off, runs of four windows on one floor go together with a few bright points, then the wall keeps their mean.

        mids = 1. - smoothstep(3.6, 8., px);
        vec2 far = floor(q / vec2(4., 1.)); float grp = cell(far + sd + 3.), point = step(.9, cell(floor(q / vec2(2., 1.)) + sd + 17.));
        vec3 mean = tint * share * hot * .3, clump = tint * share * (.2 + .5 * smoothstep(1. - hot * .7, 1., grp) + 2.2 * point * step(shop, .5));
        if (st > 1.5 && st < 2.5) clump = mix(clump, clump * vec3(.75, 1., 1.35), step(.4, fract(seed * 5.3)));
        add += mix(mix(mean, clump, mids), seen, near) * (st > 4.5 && st < 5.5 ? .7 : 1.) * mix(.62, 1., uWin * .5 + .5 * uNight) * (1. - .35 * shop);
        al *= mix(1. - .5 * share, 1. - .82 * pane, near) * mix(1., .55, smoothstep(1.2, 3., px));
        gl = pane * near;

        // Wall between the windows: plates, floor lines, balconies, stains on the poor ones.

        float fine = 1. - smoothstep(.15, .7, px);
        al *= 1. - .3 * fine * step(.965, f.y);
        if (st < 1.5) { al *= .78 + .3 * cell(id + sd + 60.); al *= 1. - .35 * fine * soft(vec2(s * 1.3, h * .13 + seed)); }
        if (st < 3.5 && st != 2. && shop < .5) {
          float bal = step(fract(id.x * .5 + floor(seed)), .25) * step(f.y, .3) * step(.05, f.y) * (1. - smoothstep(.3, 1., px));
          al = mix(al, vec3(.13, .13, .14) + .5 * al * step(.24, f.y), bal * .8); add *= 1. - .85 * bal * step(fract(f.x * 9.), .35);
          al = mix(al, vec3(.1, .28, .07), bal * step(.7, two) * step(.2, f.y));
        }
        if (st > 5.5 && st < 6.5) al *= 1. - .35 * fine * max(step(.98, f.x), step(.97, f.y));

        // Signs over the shops.

        if (shop > .5) { float sign = step(.86, f.y) * step(f.y, .98) * step(.1, f.x) * step(f.x, .9) * step(.3, one) * near; al = mix(al, vec3(.03), sign); add += (two < .35 ? vec3(1., .35, .3) : two < .65 ? vec3(.3, .9, .75) : vec3(1., .85, .5)) * sign * step(.4, cell(vec2(floor(s * 3.2), id.x + seed))) * 1.3; }
      }

      // The dome's own light: a faint sky, and the street that climbs the lower floors.

      vec3 L = vec3(.10, .115, .15) * mix(1., .5, uNight) * (.55 + .45 * N.y) + street * (.5 * exp(-high / 9.) * mix(1., .6, smoothstep(1.2, 3.5, px)) + .05 * exp(-high / 60.)) * (1. - .5 * max(N.y, 0.));
      if (seed > 199. && st > .5 && st < 9.5 && N.y < .7) L += vec3(1., .8, .56) * (.75 * exp(-vFace.y / 16.) + .2) * mix(.16, .8, uNight);
      diffuseColor.rgb = al * mix(.36, .4, uNight);
      float F1 = pow(clamp(1. + dot(D, N), 0., 1.), 4.);
      totalEmissiveRadiance += al * L + add + gl * vec3(.05, .07, .1) * F1 * 3.;`,
  });
  mat.userData.uniforms = { uReel: { value: reel() } };
  const dress = mat.onBeforeCompile;
  mat.onBeforeCompile = s => { dress(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFace, aMode; varying vec4 vFace, vMode;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace = aFace; vMode = aMode;'); };
  const close = new THREE.Mesh(shapeOf(fine), mat);
  await K.rest();
  close.userData.noShadow = true;
  const town = new THREE.Mesh(shapeOf(base), mat);
  town.userData.far = true;
  K.group.add(town, close);

  // ---------- projected sky and mist ----------

  // Four sectors of the glass carry a projected sky with clouds and birds. The park's misters breathe over the water.
  // One additive mesh holds both: aSky is the place on the panel or puff, its kind and a seed.

  // It also draws the tube-lev's clear tube with the trains' lights, the glass of the lift shafts, NBN's turning head
  // and the plaza's fountain.

  const sp = [], sq = [], tri = (p, q) => { sp.push(p.x, p.y, p.z); sq.push(...q); }, quads = (n, m, p, uv) => { for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) tri(p(i + a, j + b), uv(i + a, j + b)); };
  const panel = (k0, k1, j0, j1) => { const n = (k1 - k0) * 3, m = (j1 - j0) * 4; quads(n, m, (i, j) => on(k0 + i / 3, hoop(j0 + j / 4), .985), (i, j) => [i / n, j / m, 0, k0]); };
  for (const a of [[2, 8, 1, 3], [11, 17, 1, 4], [20, 26, 2, 4], [27, 31, 1, 3]]) panel(...a);
  const puff = (x, z, w, h) => { for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI, c = Math.cos(a) * w, s = Math.sin(a) * w, id = rnd(); for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) tri(W(x + c * u, .5 + h * v, z + s * u), [u * .5 + .5, v, 1, id]); } };
  for (const [x, z, r] of ponds) for (let k = 0; k < 4; k++) puff(x + (k - 1.5) * r * .55, z, 11, 7);
  for (let i = 4; i < stream.length - 4; i += 3) puff(...stream[i], 10, 4.5);
  puff(PX, PZ, 7, 6);
  for (const s of streets) if (s.stall) puff(s[0] - Math.sin(s[2]) * 3 + Math.cos(s[2]) * 1.5, s[1] + Math.cos(s[2]) * 3 + Math.sin(s[2]) * 1.5, 1.1, 5);
  quads(192, 8, (i, j) => { const a = i / 192 * TAU, b = (j / 8 - .06) * TAU, r = LOOP + Math.cos(b) * 7; return W(Math.cos(a) * r, LIFT + 1.8 + Math.sin(b) * 4.6, Math.sin(a) * r); }, (i, j) => [i / 192, j / 8, 2, 0]);
  await K.rest();
  for (let k = 0; k < LIFTS; k++) quads(8, 13, (i, j) => { const a = liftA(k), b = i / 8 * TAU, h = j / 13 * 276, r = shaft(h) + Math.cos(b) * 1.9, o = Math.sin(b) * 3.4; return W(AX + Math.cos(a) * r - Math.sin(a) * o, h, AZ + Math.sin(a) * r + Math.cos(a) * o); }, (i, j) => [i / 8, j / 13 * 276 / 17.25, 3, k]);
  const HEAD = [news[0], news[2] + 48, news[1]];
  for (const [x, y, z, a, b, c, n] of [[0, 3, 0, 12, 16, 13.5, 3], [0, -9, 4, 8, 8, 8, 2], [0, 1, 13.5, 1.8, 4.2, 2.6, 1], [-12, 1, -1, 1.6, 4, 2.6, 1], [12, 1, -1, 1.6, 4, 2.6, 1], [0, -17, -2, 5.5, 9, 5.5, 1], [0, -9, 10, 3.6, 1.1, 1.8, 1], [-5, 5.5, 11.2, 2.6, 1.2, 1.6, 1], [5, 5.5, 11.2, 2.6, 1.2, 1.6, 1], [0, -25, -3, 17, 5, 8, 2]]) {
    const P = new THREE.IcosahedronGeometry(1, n).attributes.position;
    for (let i = 0; i < P.count; i++) tri(W(HEAD[0] + x + P.getX(i) * a, HEAD[1] + y + P.getY(i) * b, HEAD[2] + z + P.getZ(i) * c), [P.getX(i), P.getY(i), 4, n === 1 && Math.abs(x) < 6 && z > 9 ? 1 : 0]);
  }
  for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, R1 = k % 2 ? 10.5 : 6, H = k % 2 ? 13 : 19; quads(10, 1, (i, j) => { const u = i / 10, r = u * R1, o = (j - .5) * .7; return W(PX + Math.cos(a) * r - Math.sin(a) * o, .7 + 4 * H * u * (1 - u), PZ + Math.sin(a) * r + Math.cos(a) * o); }, (i, j) => [i / 10, j, 5, k / 12]); }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  sg.setAttribute('aSky', new THREE.Float32BufferAttribute(sq, 4));
  const sky = new THREE.Mesh(sg, new THREE.ShaderMaterial({
    uniforms: { uTime: K.light.uTime, uNight: K.light.uNight, uRide: clock }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec4 aSky; uniform float uRide; varying vec4 vS; varying vec3 vP;
      void main() {
        vS = aSky; vP = position;
        if (aSky.z > 3.5 && aSky.z < 4.5) { float a = .75 * sin(uRide * .22) + .3; vec2 c = vec2(${(CX + HEAD[0]).toFixed(1)}, ${(CZ + HEAD[2]).toFixed(1)}), q = vP.xz - c; vP.xz = c + vec2(q.x * cos(a) + q.y * sin(a), q.y * cos(a) - q.x * sin(a)); }
        if (aSky.z > .5 && aSky.z < 1.5 && aSky.w < 2.) vP.x += 5. * sin(uRide * .11 + aSky.w * 30.) * step(position.y, 1e6);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.);
      }`,
    fragmentShader: `
      uniform float uTime, uNight, uRide; varying vec4 vS; varying vec3 vP;
      float cell(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      ${NOISE}
      vec4 hex(vec2 p) { const vec2 s = vec2(1., 1.7320508); vec4 c = floor(vec4(p, p - vec2(.5, 1.)) / s.xyxy) + .5, h = vec4(p - c.xy * s, p - (c.zw + .5) * s); return dot(h.xy, h.xy) < dot(h.zw, h.zw) ? vec4(h.xy, c.xy) : vec4(h.zw, c.zw + .5); }
      void main() {
        float d = distance(cameraPosition, vP); vec3 c = vec3(0.);
        vec2 q = vP.xz - vec2(${CX}., ${CZ}.); float th = atan(q.y, q.x);
        vec3 N = normalize(cross(dFdx(vP), dFdy(vP))), D = normalize(vP - cameraPosition);
        float graze = 1. - abs(dot(N, D));
        if (vS.z < .5) {

          // Each glass cell of a panel is lit or not, so the picture ends in a ragged edge of cells. A few are dead or flicker.

          vec2 m = vec2(th * ${R}., vP.y * 1.25);
          vec4 hx = hex(m / 21.); float id = cell(hx.zw + 7.), e = min(min(vS.x, 1. - vS.x) * 5., min(vS.y, 1. - vS.y) * 3.);
          float on = smoothstep(id * .75, id * .75 + .25, e) * step(.05, cell(hx.zw + 31.)) * (id > .93 ? .45 + .55 * step(.4, cell(vec2(floor(uTime * 7.), id * 90.))) : 1.) * (.86 + .28 * cell(hx.zw + 3.));
          float seam = smoothstep(.5, .46, max(abs(hx.x), dot(abs(hx.xy), vec2(.5, .8660254))));
          vec2 w = m / 85. + vec2(uRide * .014, 0.);
          float cl = smoothstep(.42, .74, .58 * soft(w) + .28 * soft(w * 2.3 + 5.) + .14 * soft(w * 5.1)), lit_ = smoothstep(.3, .9, soft(w + vec2(.12, -.18)));
          c = mix(vec3(.02, .07, .16), mix(vec3(.62, .55, .6), vec3(1., .95, .88), lit_), cl);
          for (int k = 0; k < 3; k++) {
            float f = float(k), fa = mod(uRide * (.016 + .004 * f) + f * 2.1 + 3.14159, 6.28318) - 3.14159, da = mod(th - fa + 3.14159, 6.28318) - 3.14159;
            vec2 b = vec2(da * ${R}., vP.y - ${(F + 130).toFixed(1)} - 45. * f - 22. * sin(uRide * .13 + f * 2.)); float in_ = 1. - smoothstep(50., 85., length(b * vec2(1., 1.5)));
            vec2 g = b / 15., gi = floor(g), gf = fract(g) - .5; float h = cell(gi + f * 17.), v = abs(gf.y + .12 - abs(gf.x) * (.5 + .45 * sin(uTime * 5. + h * 50.)));
            c = mix(c, vec3(.95, .97, 1.) * 1.3, in_ * step(.5, h) * step(abs(gf.x), .36) * (1. - smoothstep(.05, .11, v)));
          }
          c *= on * (.55 + .45 * seam) * mix(.3, .34, uNight) * smoothstep(300., 1000., d);
        } else if (vS.z < 1.5) {
          float x = vS.x * 2. - 1., n = soft(vec2(x * 3. + vS.w * 9. + uTime * .1, vS.y * 3. - uTime * .3));
          c = mix(vec3(.75, .8, .85), vec3(1., .82, .58), 1. - vS.y) * exp(-x * x * 4.) * smoothstep(0., .1, vS.y) * pow(max(1. - vS.y, 0.), 1.4) * (.15 + 1.1 * n * n) * .3 * smoothstep(.05, .7, 1. - graze);
        } else if (vS.z < 2.5) {

          // The trains run at the pace update() gives their cars: a white head, a long wake, a red tail.

          float r = length(q) - ${LOOP}., far = clamp(d / 500., .6, 3.), px = d / 900.;
          for (int k = 0; k < 2; k++) {
            float dir = k == 0 ? 1. : -1., gap = 6.2831853 / 5., ahead = mod(dir * th - uRide * 26. / ${LOOP}., gap) * ${LOOP}., back = gap * ${LOOP}. - ahead, side = smoothstep(-2.5, 2.5, r * dir);
            c += side * (vec3(.75, .9, 1.) * 1.5 * exp(-ahead / 5.) + vec3(.55, .82, 1.) * exp(-back / 85.) * .8 + vec3(1., .1, .05) * 2.2 * exp(-pow((back - 66.) / 5., 2.))) * far * .5;
          }
          float s = th * ${LOOP}. / 13.5, hoop = 1. - smoothstep(.05, .05 + px * .12, abs(fract(s) - .5));
          c += vec3(.3, .62, 1.) * (.05 + .3 * graze * graze + hoop * .4 * (1. - smoothstep(2., 5., px)) + .5 * pow(fract(th * 6. / 6.2831853 * 2. - uRide * .35), 14.)) * mix(.6, .9, uNight);
        } else if (vS.z < 3.5) {
          float f = abs(fract(vS.y) - .5);
          c = vec3(.55, .8, 1.) * (.04 + .22 * graze * graze) + vec3(1., .78, .45) * smoothstep(.47, .49, f) * .9;
        } else if (vS.z < 4.5) {
          float line = .55 + .45 * sin(vP.y * 5. - uTime * 6.), glitch = step(.975, cell(vec2(floor(vP.y / 3.), floor(uTime * 8.)))), blink = .75 + .25 * step(.06, cell(vec2(floor(uTime * 11.), 3.)));
          line = mix(line, .6, smoothstep(400., 1100., d));
          vec3 hue = mix(vec3(1., .3, .68), vec3(1., .78, .25), smoothstep(${(F + HEAD[1] - 22).toFixed(1)}, ${(F + HEAD[1] + 16).toFixed(1)}, vP.y));
          c = mix(hue, vec3(1., .95, .8), vS.w * .7) * (.1 + .55 * graze + .3 * vS.w) * line * blink * (1. + 1.4 * glitch) * smoothstep(${(F + HEAD[1] - 31).toFixed(1)}, ${(F + HEAD[1] - 20).toFixed(1)}, vP.y) * mix(.8, 1., uNight);
        } else {
          float x = 1. - abs(vS.y * 2. - 1.), drop = soft(vec2(vS.x * 16. - uTime * 1.1, vS.y * 3. + vS.w * 30.));
          c = vec3(.7, .88, 1.) * x * (.12 + .95 * smoothstep(.45, .8, drop)) * .6;
        }
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sky.userData.noShadow = true;
  sky.renderOrder = 1;
  K.group.add(sky);

  // ---------- motion ----------

  // Four instanced shapes: tube-lev cars, which also run as small trams on the avenues, street cars, hoppers, and cabins
  // for the lifts and for the rigs that crawl over the glass.

  const runs = chords.flatMap(c => { const L = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1]), list = []; let from = -1; for (let s = 12; s <= L - 6; s += 6) { const ok = s < L - 12 && !kept(c.a[0] + c.dx * s, c.a[1] + c.dz * s, 6); if (ok && from < 0) from = s; if (!ok && from >= 0) { if (s - from > 110) list.push({ c, from, len: s - 6 - from }); from = -1; } } return list; });
  const total = runs.reduce((s, r) => s + r.len, 0), traffic = runs.flatMap(r => Array.from({ length: Math.max(1, Math.round(r.len / total * 260)) }, (_, i) => ({ r, dir: i % 2 ? 1 : -1, off: rnd() * r.len, v: 9 + rnd() * 6 })));
  const TRAINS = 10, CARS = 5, CABS = LIFTS * 2, RIGS = 5, HOP = 4, trams = traffic.filter((_, i) => i % 15 === 7), autos = traffic.filter((_, i) => i % 15 !== 7);
  const fleet = (n, f) => K.copies(f, Array.from({ length: n }, () => new THREE.Matrix4()), { moving: true });
  const prow = (S, w, h, z0, z1, y, k, o) => S.add(new THREE.CylinderGeometry(w * k / Math.SQRT2, w / Math.SQRT2, Math.abs(z1 - z0), 4, 1).rotateY(Math.PI / 4).rotateX(z1 > z0 ? Math.PI / 2 : -Math.PI / 2).scale(1, h / w, 1), { ...o, at: [0, y, (z0 + z1) / 2] });
  const trains = fleet(TRAINS * CARS + trams.length, S => {
    S.box(0, 0, 0, 3, 3, 10, { color: 0xb9bdc2, gloss: .5 });
    for (const s of [-1, 1]) { prow(S, 3, 3, s * 5, s * 6.8, 1.5, .55, { color: 0xb9bdc2, gloss: .5 }); S.box(0, 1.5, s * 6.75, 1.4, .7, .2, { color: 0x10151b }); }
    S.box(0, 1.35, 0, 3.12, .95, 9.4, { color: 0xffe0ae, glow: 1.5 }).box(0, .35, 0, 3.1, .22, 10, { color: 0x4aa8ff, glow: 1.2 }).box(0, 3, 0, 1.6, .3, 7, { color: 0x5a5d62 });
    for (let i = -4; i <= 4; i++) S.box(0, 1.3, i * 1.05, 3.2, 1.05, i % 4 === 2 || i % 4 === -2 ? .7 : .14, { color: 0x2c3036 });
    S.box(0, .5, 6.75, 2, .45, .25, { color: 0xffffff, glow: 4 }).box(0, .5, -6.75, 2, .45, .25, { color: 0xff3a2a, glow: 3 });
  }), cars = fleet(autos.length, S => {
    S.box(0, .3, 0, 2.1, .75, 4.9, { color: 0xffffff, gloss: .5 }); prow(S, 2.1, .75, 2.4, 3.1, .67, .7, { color: 0xffffff, gloss: .5 });
    S.box(0, 1.05, -.3, 1.8, .62, 2.7, { color: 0x10151b, gloss: .8 }).box(0, 1.66, -.4, 1.6, .08, 2, { color: 0xffffff }).box(0, .1, 0, 1.7, .2, 4.4, { color: 0x3a80c0, glow: .8 });
    for (const x of [-.75, .75]) S.box(x, .6, 3, .45, .2, .3, { color: 0xffffff, glow: 4 }).box(x, .65, -2.45, .5, .2, .12, { color: 0xff3a2a, glow: 3 });
  }), hoppers = fleet(HOP, S => {
    S.box(0, 1.2, 0, 3, 2.1, 6, { color: 0xa9adb2, gloss: .4 }); prow(S, 3, 2.1, 3, 5.4, 2.25, .5, { color: 0x1a2028, gloss: .8 }); prow(S, 3, 2.1, -3, -5.4, 2.25, .6, { color: 0x6a6e74 });
    S.box(0, 2, .6, 3.1, .5, 3.6, { color: 0xffe0ae, glow: 1.2 });
    for (const x of [-2.6, 2.6]) { S.box(x, 1.5, -.4, 2.4, .3, 2.6, { color: 0x6a6e74 }); for (const z of [-1.9, 1.3]) S.drum(x * 1.25, .5, z, .75, .55, 1.4, { seg: 8, color: 0x4a4d52 }).drum(x * 1.25, .25, z, .5, .7, .3, { seg: 8, color: 0x8fc8ff, glow: 3 }); S.box(x * .75, 0, 0, .25, .5, 4.6, { color: HUE.iron }); }
    S.box(0, 3.3, -1, .4, .3, .4, { color: 0xff3a2a, glow: 4 });
  }), cabs = fleet(CABS + RIGS, S => {
    S.box(0, -1.7, 0, 2.6, .5, 2.2, { color: 0x4a4d52 }).box(0, 1.5, 0, 2.6, .5, 2.2, { color: 0x4a4d52 }).box(0, -1.2, 0, 2.3, 2.7, 1.9, { color: 0xffe2b0, glow: 1 });
    for (const x of [-1.2, 0, 1.2]) for (const z of [-1, 1]) S.box(x, -1.3, z, .16, 2.9, .16, { color: 0x2c3036 });
    S.box(0, 2, 0, 1.2, .3, 1.2, { color: 0xffffff, glow: 3 });
  });
  // Skiffs fly over the avenues at two heights and along the park. Four NAPD skiffs circle the plaza and patrol the park.

  const lane = PARK.slice(1, -1).map(([x, z], i, a) => ({ x, z, s: a.slice(0, i).reduce((s, q, j) => s + Math.hypot(a[j + 1][0] - q[0], a[j + 1][1] - q[1]), 0) })), LANE = lane.at(-1).s, COPS = 4;
  const lanes = runs.flatMap(r => Array.from({ length: Math.max(2, Math.round(r.len / total * 150)) }, (_, i) => ({ r, dir: i % 2 ? 1 : -1, off: own() * r.len, v: 17 + own() * 9 }))), glide = Array.from({ length: 34 }, (_, i) => ({ dir: i % 2 ? 1 : -1, off: own() * LANE, v: 15 + own() * 6 }));
  const skiffs = fleet(lanes.length + glide.length + COPS, S => {
    S.box(0, 0, 0, 2.5, 1, 5.6, { color: 0xffffff, gloss: .5 }); prow(S, 2.5, 1, 2.8, 4.2, .5, .5, { color: 0xffffff, gloss: .5 });
    S.box(0, 1, -.2, 2, .8, 3.2, { color: 0x10151b, gloss: .8 }).box(0, -.25, 0, 2.7, .25, 5.4, { color: 0x4ac0ff, glow: 2.2 });
    for (const x of [-1, 1]) S.box(x * 1.7, .1, -1.8, .9, .8, 2.6, { color: 0x5a5d62 }).box(x * .9, .4, 3.4, .6, .35, .5, { color: 0xffffff, glow: 5 }).box(x * 1.7, .25, -3.2, .7, .5, .25, { color: 0xff3a2a, glow: 4.5 });
  }), strobes = fleet(COPS * 2, S => S.box(0, 1.8, 0, 1.3, .6, .8, { color: 0xffffff, glow: 6 }));
  for (let i = 0; i < COPS * 2; i++) strobes.setColorAt(i, new THREE.Color(i % 2 ? 0xff2a20 : 0x2a6aff));
  const alongPark = s => { let i = 0; while (i < lane.length - 2 && lane[i + 1].s < s) i++; const a = lane[i], b = lane[i + 1], k = (s - a.s) / (b.s - a.s), e = k * k * (3 - 2 * k); return [lerp(a.x, b.x, k), lerp(a.z, b.z, k), Math.atan2(b.x - a.x, b.z - a.z), e]; };
  const riders = [trains, cars, hoppers, cabs, skiffs, strobes], PAINT = [0xc9ccd0, 0x8a8f96, 0xa04434, 0x3f6f9a, 0xc09a3c, 0x30343a, 0x4a7a6c, 0xd8d2c4].map(c => new THREE.Color(c));
  autos.forEach((_, i) => cars.setColorAt(i, pick(PAINT)));
  for (let i = 0; i < skiffs.count; i++) skiffs.setColorAt(i, i < skiffs.count - COPS ? some(PAINT) : PAINT[0]);
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(0, 0, 0, 'YXZ'), p4 = new V(), s4 = new V(), smooth = THREE.MathUtils.smoothstep;
  const put = (mesh, i, yaw, k = 1, pitch = 0) => mesh.setMatrixAt(i, m4.compose(p4, q4.setFromEuler(e4.set(pitch, yaw, 0)), s4.set(k, k, k)));

  let seat = [1e9, 0];
  const shy = new THREE.Matrix4().makeScale(0, 0, 0);
  let grown = false;

  // Trees, stalls and walkers behind the camera or beside its view are left out of the draw. The margin covers a fast
  // turn between two frames.

  const flocks = new Map([[copse, 20], [stalls, 12], [walks, 12]].map(([m, r]) => [m, { r, n: 0, at: m.instanceMatrix.array.slice(), tint: m === copse ? m.instanceColor.array.slice() : null }]));
  const view = new THREE.Frustum(), eye = new THREE.Matrix4();
  function cull(cam) {
    cam.updateMatrixWorld();
    view.setFromProjectionMatrix(eye.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const [m, f] of flocks) {
      if (!m.visible) continue;
      const to = m.instanceMatrix.array, tint = m.instanceColor?.array;
      let k = 0;
      for (let i = 0; i < f.n; i++) {
        const o = i * 16;
        p4.set(f.at[o + 12], f.at[o + 13], f.at[o + 14]);
        const room = -(f.r + .06 * p4.distanceTo(cam.position));
        if (view.planes[0].distanceToPoint(p4) < room || view.planes[1].distanceToPoint(p4) < room || view.planes[2].distanceToPoint(p4) < room || view.planes[3].distanceToPoint(p4) < room) continue;
        for (let j = 0; j < 16; j++) to[k * 16 + j] = f.at[o + j];
        if (f.tint) for (let j = 0; j < 3; j++) tint[k * 3 + j] = f.tint[i * 3 + j];
        k++;
      }
      m.count = k; m.instanceMatrix.needsUpdate = true; if (f.tint) m.instanceColor.needsUpdate = true;
    }
  }
  function forest(cam, x, z, on) {
    copse.visible = on;
    if (!on) { if (grown) { trees.forEach((p, i) => grove.setMatrixAt(i, p.far)); grove.instanceMatrix.needsUpdate = true; grown = false; } return; }
    grown = true;
    const order = trees.map((p, i) => [Math.hypot(p[0] - x, p[2] - z, F + p[1] - cam.position.y), i]).sort((a, b) => a[0] - b[0]);
    const crop = flocks.get(copse);
    let n = 0;
    for (const [d, i] of order) { const p = trees[i], near = n < NEAR_TREES && d < 460; grove.setMatrixAt(i, near ? shy : p.far); if (near) { p.m.toArray(crop.at, n * 16); p.leaf.toArray(crop.tint, n++ * 3); } }
    crop.n = n; grove.instanceMatrix.needsUpdate = true;
  }
  function settle(cam) {
    const x = cam.position.x - CX, z = cam.position.z - CZ, h = cam.position.y - F;
    stalls.visible = walks.visible = Math.hypot(x, z) < 760 && h < 270 && h > -5;
    const wood = Math.hypot(x, z) < 1050 && h < 480;
    if (!wood) { if (grown) forest(cam, x, z, false); seat = [1e9, 0]; return; }
    if (Math.hypot(x - seat[0], z - seat[1]) < 14) return;
    seat = [x, z];
    forest(cam, x, z, true);
    if (!walks.visible && h > 260) return;

    // The plaza's crowd fills before the streets do, so the square is never empty from its card.

    const best = streets.map(s => [((s[0] - x) ** 2 + (s[1] - z) ** 2) * (s.square ? .2 : 1), s]).sort((a, b) => a[0] - b[0]);
    for (const [m, list] of [[stalls, best.filter(b => b[1].stall)], [walks, best.filter(b => !b[1].stall)]]) {
      const f = flocks.get(m), n = f.at.length / 16;
      for (let i = 0; i < n; i++) { const [, [u, w, yaw]] = list[i]; m4.makeRotationY(-yaw).setPosition(W(u, .06, w)).toArray(f.at, i * 16); }
      f.n = n;
    }
  }

  // The Columbiad's crown light holds a few pixels from any distance, so the peak marks the middle of the colony.

  K.beacon(W(AX, 352, AZ), 0xfff0d2, { mode: 'steady', size: 5, px: 8, far: 1 });

  // ---------- cards ----------

  K.place({
    name: 'Lunacent', kicker: 'The hub dome', district: site.district, pri: 1, at: W(0, 210, 0), view: { dist: 1780, az: 16, pol: 66 },
    text: [
      'Lunacent is the central dome of Heinlein and the largest on the Moon. A small city stands inside it, with office slabs along the avenues, tenements behind them and smaller domes set among the streets. The District Council calls the place Luna Central, but only in official papers.',
      'The roof is ribbed transplas. Some of its panels show projected clouds, and now and then a flock of birds. Dark cells in the picture are waiting for repair, and rigs crawl over the outside of the glass to reach them. The Columbiad Arcology rises through a collar near the crown, and a strip of parkland crosses the city from rim to rim.',
      'A tube-lev laps the rim every few minutes in a clear tube, and visitors often ride it once around to get their bearings. The Tube-lev Loop comes up from its tunnel on the south avenue, stops between the park and New Angeles Plaza, and goes under again beside the arcology. Other lines leave from the gates for Kaguya, Harriman and the Docklands. Much of Lunacent is underground. Tunnels lead down from every block and are crowded at all hours, and new ones fill as fast as the drills can open them.',
    ],
  });
  K.place({
    name: 'Columbiad Arcology', kicker: 'Weyland arcology', district: site.district, pri: 2, at: W(AX, 370, AZ), view: { dist: 830, az: 24, pol: 78 },
    text: [
      'The Columbiad Arcology is Weyland\'s tower in Lunacent, half a kilometer tall and planned as a whole society in one building. Six open steel blades brace its pointed shell, with a lit strip running up each one. The tower leaves the dome through a sealed collar, so the top floors stand in vacuum.',
      'Rent rises with the floors. Families on long contracts share rooms in the tenements packed around the foot. Small flats come next, then two-story suites and garden terraces with real soil. The penthouses are above the collar, with Earth in the windows and hopper pads on brackets outside.',
      'Lifts climb the outside of the shell and stop at a lit landing on each tier, where guards check passes. Children from the tenements know which guards will let them ride up to the first garden and back.',
    ],
  });
  K.place({
    name: 'New Angeles Plaza', kicker: 'District government and NAPD', district: site.district, pri: 2, at: W(PX, 48, PZ), view: { dist: 330, az: -14, pol: 60 },
    text: [
      'New Angeles Plaza holds Heinlein\'s government and its police, on opposite sides of a square of striped paving. District Manager Cline Hubbard has his office on the west side, in a low-domed drum behind a hall of tall fins. The three gray slabs on the east side are the NAPD Heinlein District Office. They have slits for windows, a lit blue badge and a row of cruisers parked behind barriers.',
      'A striped line at the foot of both buildings marks the emergency shutters. If the dome fails, each building can seal itself and live on its own air for weeks. They drill it once a month at noon, and everyone in the square has to run for the doors.',
      'On other days, clerks and officers eat noodles by the fountain under two wide news screens. Most of the officers are on rotation from Earth and still walk too hard for the gravity.',
    ],
  });
  K.place({
    name: 'Prosperity Memorial Park', kicker: 'Miners\' memorial', district: site.district, pri: 2, at: W(-10, 24, 92), view: { dist: 290, az: 93, pol: 69 },
    text: [
      'Prosperity Memorial Park is a long strip of lawn, trees and water that crosses Lunacent from rim to rim. It is dedicated to the miners who died before the War. Their names are on a ring of black walls in the great pond, around a single tall, thin light.',
      'A stream winds down the length of the park and widens into ponds. In a sixth of Earth\'s gravity the trees grow tall and thin, and the spray from the misters hangs in the air long enough to walk through. Some visitors take off their shoes to feel the grass. There are speeches at the memorial once a year. Families leave flowers there in every season, and sometimes an old air-tank valve.',
    ],
  });

  return {
    update(t, dt, cam, d) {
      clock.value = t;
      close.visible = d < 1250;
      const on = d < 6500;
      for (const m of riders) m.visible = on;
      cars.visible = d < 3000; skiffs.visible = strobes.visible = d < 2600;
      if (!on) return;
      settle(cam);
      cull(cam);
      let i = 0;
      for (let k = 0; k < TRAINS; k++) for (let c = 0; c < CARS; c++) {
        const dir = k % 2 ? 1 : -1, a = dir * (t * 26 / LOOP + (k >> 1) * TAU / 5 - c * 14 / LOOP), r = LOOP + dir * 3;
        p4.set(CX + Math.cos(a) * r, F + LIFT + .7, CZ + Math.sin(a) * r);
        put(trains, i++, -a + (dir > 0 ? 0 : Math.PI));
      }
      const drive = (list, mesh, i, size, y) => {
        for (const { r, dir, off, v } of list) {
          const s = (((dir * t * v + off) % r.len) + r.len) % r.len, fade = Math.min(1, s / 10, (r.len - s) / 10), u = r.from + s, { a, dx, dz, w } = r.c;
          p4.set(CX + a[0] + dx * u - dz * dir * w * .42, F + y, CZ + a[1] + dz * u + dx * dir * w * .42);
          put(mesh, i++, Math.atan2(dx * dir, dz * dir), size * fade);
        }
      };
      drive(trams, trains, i, .8, .3);
      if (cars.visible) drive(autos, cars, 0, .95, .25);

      if (skiffs.visible) {
        let n = 0;
        for (const { r, dir, off, v } of lanes) {
          const s = (((dir * t * v + off) % r.len) + r.len) % r.len, fade = Math.min(1, s / 24, (r.len - s) / 24), u = r.from + s, { a, dx, dz, w } = r.c;
          p4.set(CX + a[0] + dx * u - dz * dir * w * .3, F + (dir > 0 ? 31 : 43) + 1.5 * Math.sin(t * .5 + off), CZ + a[1] + dz * u + dx * dir * w * .3);
          put(skiffs, n++, Math.atan2(dx * dir, dz * dir), fade);
        }
        const drift = (s0, dir, h, e) => { const s = ((s0 % LANE) + LANE) % LANE, [x, z, yaw] = alongPark(s); p4.set(CX + x - Math.cos(yaw) * e * dir, F + h, CZ + z + Math.sin(yaw) * e * dir); return [dir > 0 ? yaw : yaw + Math.PI, Math.min(1, s / 24, (LANE - s) / 24)]; };
        for (const { dir, off, v } of glide) put(skiffs, n++, ...drift(dir * t * v + off, dir, dir > 0 ? 46 : 58, 9));
        for (let k = 0; k < COPS; k++) {
          let yaw, size = 1.15;
          if (k < 2) { const a = t * .3 + k * Math.PI; p4.set(CX + PX + Math.cos(a) * 42, F + 27 + 3 * Math.sin(t * .4 + k), CZ + PZ + Math.sin(a) * 40); yaw = -a; }
          else { [yaw, size] = drift(t * 11 + k * LANE / 2, 1, 38, 0); }
          put(skiffs, n++, yaw, size);
          const beat = (t * 2.4 + k * .3) % 1;
          put(strobes, k * 2, yaw, beat < .5 ? size : 0); put(strobes, k * 2 + 1, yaw, beat < .5 ? 0 : size);
        }
      }

      // Two cabins a shaft, one up and one down, with a stop at each end.

      for (let k = 0; k < CABS; k++) {
        const j = k >> 1, a = liftA(j), w = (t / (34 + j * 5) + j * .37 + k % 2) % 2, h = lerp(5, 266, smooth(w < 1 ? w : 2 - w, .08, .92)), r = shaft(h), o = k % 2 ? 1.5 : -1.5;
        p4.set(CX + AX + Math.cos(a) * r - Math.sin(a) * o, F + h, CZ + AZ + Math.sin(a) * r + Math.cos(a) * o);
        put(cabs, k, Math.PI / 2 - a, .95);
      }
      for (let k = 0; k < RIGS; k++) {
        const b = .55 + .35 * Math.sin(t * .012 + k * 2.3), a = k * 1.31 + t * .0022 * (k % 2 ? 1 : -1), m = 1.012;
        p4.set(CX + Math.sin(a) * R * m * Math.cos(b), glass.top + glass.H * m * Math.sin(b), CZ + Math.cos(a) * R * m * Math.cos(b));
        put(cabs, CABS + k, a, 2.2, 1.1 - b);
      }

      // Three hoppers serve the arcology's pads. The fourth is the NAPD's: it lifts off its roof, leaves through the
      // collar's lock and comes back.

      for (let k = 0; k < HOP; k++) {
        const cop = k === 3, w = (t / 46 + k / 3) % 1, away = w < .3 ? 1 - smooth(w, 0, .3) : w > .62 ? smooth(w, .62, 1) : 0, a = k * 2.1 + (w > .5 ? 1.2 : 0), p = cop ? copPad : pads[k], turn = cop ? away * 4 : a;
        if (cop) p4.set(p.x + (Math.cos(turn) - 1) * 90 * away, p.y + .4 + 34 * Math.sin(Math.min(away * 5, 1) * Math.PI / 2) + away * 30, p.z + Math.sin(turn) * 120 * away);
        else p4.set(p.x + Math.cos(a) * away * 900, p.y + .4 + away * 260 + 26 * Math.sin(Math.min(away * 6, 1) * Math.PI / 2), p.z + Math.sin(a) * away * 900);
        put(hoppers, k, Math.PI / 2 - a + (w > .5 ? 0 : Math.PI) + (cop ? away * 5 : 0), away > .97 ? 0 : cop ? 1 : 1.35);
      }
      for (const m of riders) m.instanceMatrix.needsUpdate = true;
    },
  };
}
