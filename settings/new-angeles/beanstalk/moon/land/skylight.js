// Skylight: a camp on the floor of a collapsed lava tube. The pit is a ragged hole in the plain with the old tube
// running off on two sides. A bridge crane spans it, a lift climbs a lattice tower to the rim, and the camp's light rises
// out of the ground. Place, shapes, names and text are INVENTED.
//
// Everything below the rim uses the kit's deep light, so it looks the same in both light modes. The rock is a set of its own
// that shows at any distance, or the hole in the ground would show the stars from far off.

import { SITES } from '../layout.js';
import { rover } from './arena.js';
import { GRIME, OCHRE, figure, haze, train } from './melange.js';
import { haze as shine } from './tycho.js';

export const site = { ...SITES.skylight, accent: 0xffa64a };

const R = 58, HOLE = 64, DEPTH = 45, WARM = 0xffc27a, PATCH = 0xa1917a, RUST = 0x7a4a30, TEAL = 0x4f8f8c;

// The old tube's bearing, where it opens in the wall (half angle and height), and the crane's bearing.

const TUBE = 2.35, OPEN = .52, ARCH = 29, CRANE = .42;

export default async function build(K) {
  const { THREE, V, HUE, P, at, rnd, ring, lerp, TAU, rest } = K, [X, Z] = K.center, smooth = THREE.MathUtils.smoothstep, clamp = THREE.MathUtils.clamp;
  let Y = 0; ring(24, a => { Y += at(X + Math.cos(a) * 105, Z + Math.sin(a) * 105) / 24; });
  const F = Y - DEPTH, noise = (a, k) => Math.sin(a * 3 + k) * .5 + Math.sin(a * 7 + k * 2.3) * .3 + Math.sin(a * 13 + k * 4.1) * .2, polar = (r, a, y) => new V(X + Math.cos(a) * r, y, Z + Math.sin(a) * r);
  const rim = a => R * (1 + .07 * noise(a, 1.3)), rock = K.deep(), camp = K.deep(), small = K.deep(), deepK = Object.assign(Object.create(K), { copies: (f, p, o) => K.copies(f, p, { ...o, deep: true }) });
  rock.group.userData.far = true;

  K.place({
    name: 'Skylight', kicker: 'Camp in a lava tube', district: site.district, at: new V(X, Y + 44, Z), look: new V(X, Y - 14, Z),
    view: { get dist() { return innerWidth < innerHeight ? 420 : 270; }, az: 28, pol: 44 },
    text: [
      'Skylight is a camp at the bottom of a collapsed lava tube. The roof fell in long before anyone lived on the Moon and left a pit 45 meters deep with a ready-made tunnel on both sides. About ninety people live here in patched cabins and pressure tents. They came with little money, and the tube gave them walls and shelter from radiation for nothing.',
      'A bridge crane lowers water, air and scrap to the floor, and a lift takes people up to the rim. The old salvage crane came without a manual, so its drivers learned by lowering empty crates. Growers raise beans and mushrooms in a long lit tent and sell what the camp does not eat to the crews at Leonovsk. Sunlight never reaches the floor, so the camp keeps its lamps on all day and night. A green lamp on the lift tower warns people below when the crane is working.',
    ],
  });
  K.hole(X, Z, HOLE);

  // ---------- the rim ----------

  // Loose ground banked round the hole. It hides the hole's round edge and fades into the plain.

  {
    const n = 96, rows = [[-2, -.6, 1], [0, 1, 1], [4, 2.3, 1], [10, 2.7, 1], [18, 1.9, 1], [30, .9, .8], [44, .5, .35], [60, .4, 0]], pos = [], col = [], c = new THREE.Color(HUE.soil);
    const v = (i, j) => { const a = i / n * TAU, [o, h] = rows[j], r = rim(a) + o * (1 + .2 * noise(a, 5)), x = X + Math.cos(a) * r, z = Z + Math.sin(a) * r, k = smooth(o, 12, 44); return new V(x, Math.max(lerp(Y, at(x, z), k), o > 9 ? at(x, z) : -1e9) + h * (1 + .35 * noise(a, 8 + j)), z); };
    const idx = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < rows.length; j++) { const p = v(i, j), k = j < 1 ? .5 : .9 + .12 * noise(i / n * TAU, j * 3); pos.push(p.x, p.y, p.z); col.push(c.r * k, c.g * k, c.b * k, rows[j][2]); if (j) { const a = i * rows.length + j - 1, b = ((i + 1) % n) * rows.length + j - 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); g.computeVertexNormals();
    const N = g.attributes.normal; let flip = 0; for (let i = 0; i < N.count; i++) flip += N.getY(i); if (flip < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }

    // The bank keeps the ground's tone in both lights and takes the lamps' light as the ground does.

    const tone = { uTone: { value: 1 } }, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, transparent: true, alphaTest: .02 }); mat.userData.uniforms = tone;
    const m = new THREE.Mesh(g, K.lit(mat, { key: 'skylight rim', pools: 0, head: 'uniform float uTone;', emit: 'totalEmissiveRadiance += diffuseColor.rgb / uTone * poolLight(vWP.xz) * 2.2 * clamp(normalize(vWN).y, 0., 1.);' }));
    m.onBeforeRender = () => { tone.uTone.value = lerp(1.2, .5, K.light.uNight.value); m.material.color.setScalar(tone.uTone.value); };
    m.userData.noShadow = true; m.userData.far = true; K.group.add(m);
  }

  // ---------- the pit ----------

  // Rock faces take their light from the vertex colors: warm near the lamps on the floor, dark toward the rim. lamp()
  // is that light at a height over the floor.

  const lamps = [[-20, 14, 26], [16, 22, 24], [26, -12, 24], [-8, -26, 24], [2, 0, 30], [38, 8, 16], [-38, -4, 18]], sheet = { p: [], c: [] };
  const lit = (x, y, z) => { let k = .1; for (const [lx, lz, r] of lamps) k += .8 * Math.exp(-((x - X - lx) ** 2 + (z - Z - lz) ** 2 + (y - F - 3) ** 2 * .8) / (r * r * .5)); return Math.min(k, 1.5); };
  const face = (pts, hue) => { for (const i of [0, 1, 2, 0, 2, 3]) { const p = pts[i], k = lit(p.x, p.y, p.z), s = hue * (.8 + .4 * (Math.abs(Math.sin(p.x * 12.9 + p.y * 7.3 + p.z * 4.1) * 437.5) % 1)); sheet.p.push(p.x, p.y, p.z); sheet.c.push(.5 * s * k * 1.25, .44 * s * k, .38 * s * k * .8); } };
  const away = a => Math.min(Math.abs(Math.atan2(Math.sin(a - TUBE), Math.cos(a - TUBE))), Math.abs(Math.atan2(Math.sin(a - TUBE - Math.PI), Math.cos(a - TUBE - Math.PI))));
  const arch = a => { const d = away(a) / OPEN; return d < 1 ? ARCH * Math.sqrt(1 - d * d) : 0; };

  // Layers of old lava: ledges, set back below, with an overhang near the top.

  const n = 168, steps = [[.2, 1.4], [-3, .5], [-7, -1.5], [-8, 2.5], [-14, 1], [-15, 4.5], [-23, 3], [-24, 7], [-33, 5.5], [-34, 8], [-DEPTH - 1, 9.5]];
  const wall = (i, j) => { const a = (i % n) / n * TAU, [h, o] = steps[j]; return polar(rim(a) + o + 1.8 * noise(a * 2, 3 + Math.floor(j / 2) * 1.7) + (j ? .9 * Math.sin(a * 41 + j) : 0), a, Y + h); };
  for (let i = 0; i < n; i++) {
    const tops = [i, i + 1, i + 1, i].map(e => F + arch(e / n * TAU));
    for (let j = 1; j < steps.length; j++) {
      const q = [wall(i, j - 1), wall(i + 1, j - 1), wall(i + 1, j), wall(i, j)];
      if (q[0].y <= tops[0] && q[1].y <= tops[1]) continue;
      q.forEach((p, e) => { p.y = Math.max(p.y, tops[e]); });
      face(q, j % 2 ? .5 : .8);
    }
  }

  // The tube runs on under the plain on both sides, its vault fading into the dark.

  for (const b of [TUBE, TUBE + Math.PI]) {
    const d = new V(Math.cos(b), 0, Math.sin(b)), s = new V(-d.z, 0, d.x), W = (R + 9) * Math.sin(OPEN), q = (i, j) => { const u = 48 + i * 11, t = j / 12 * Math.PI, w = 1 + .05 * noise(u * .09 + j, b); return new V(X, F - .5, Z).addScaledVector(d, u).addScaledVector(s, Math.cos(t) * W * w + 4 * Math.sin(u * .03)).add(new V(0, Math.sin(t) * (ARCH + 2) * w, 0)); };
    for (let i = 1; i < 11; i += 2) { const p = q(i, 9.5).addScaledVector(s, 5); lamps.push([p.x - X, p.z - Z, 22 - i]); }
    for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) face([q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)], .8 * (1 - i / 14));
    for (let i = 0; i < 12; i++) face([q(i, 0), q(i + 1, 0), q(i + 1, 12), q(i, 12)], .8 * (1 - i / 14));
    face([q(12, 0), q(12, 4), q(12, 8), q(12, 12)], .1);
    for (let i = 1; i < 11; i += 2) { const p = q(i, 9.5); camp.box(p.x, p.y - 1.4, p.z, 1.6, .5, 1.6, { color: WARM, glow: 4 - i * .25 }); }
  }

  // The floor, with a cone of fallen roof in the middle.

  const FLOOR = 60, hump = (x, z) => 7.5 * Math.exp(-((x - X + 2) ** 2 + (z - Z - 3) ** 2) / 190) + .7 * Math.sin(x * .31) * Math.sin(z * .27), low = (x, z) => F + hump(x, z), spot = (r, a) => { const p = polar(r, a, 0); p.y = low(p.x, p.z); return p; };
  for (let i = 0; i < FLOOR; i++) for (let j = 0; j < 14; j++) { const q = (e, f) => spot((f / 14) * (R + 16), e / FLOOR * TAU); face([q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)], .52); }
  rock.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(sheet.p, 3)).setAttribute('color', new THREE.Float32BufferAttribute(sheet.c, 3)), { glow: .42, gloss: .04 });
  await rest();
  for (let i = 0; i < 120; i++) {
    const heap = i < 60, a = rnd() * TAU, r = heap ? 4 + rnd() ** .7 * 17 : rim(a) + 6 - rnd() * 9, s = heap ? 1 + rnd() ** 3 * 5 : .8 + rnd() ** 2 * 3.4, c = heap ? spot(r, a).add(new V(-2, 0, 3)) : spot(r, a);
    if (!heap && away(a) < OPEN) continue;
    const k = lit(c.x, c.y, c.z) * (.75 + rnd() * .4), g = new THREE.IcosahedronGeometry(s, 0).scale(1, .5 + rnd() * .4, .8 + rnd() * .5).rotateY(rnd() * 6).rotateZ(rnd() * .7);
    camp.add(g, { color: new THREE.Color(.27 * k, .215 * k, .165 * k).getHex(), glow: .3, kind: 3, gloss: 0, at: [c.x, c.y + s * .15, c.z] });
  }

  // ---------- the camp ----------

  const box = (S, p, h, w, H, d, o) => S.box(p.x, p.y + h, p.z, w, H, d, o), base = (dx, dz) => new V(X + dx, low(X + dx, Z + dz), Z + dz);

  // Patched cabins, some stacked, in two rows along the walls.

  const cabin = (dx, dz, yaw, L, color, up = 0) => {
    const c = base(dx, dz).add(new V(0, 3.2 + up * 5.6, 0)), d = new V(Math.cos(yaw), 0, Math.sin(yaw)), a = c.clone().addScaledVector(d, -L / 2), b = c.clone().addScaledVector(d, L / 2);
    camp.can(a, b, { r: 2.6, color, ring: GRIME, light: 1.8 });
    for (const p of [a, b]) camp.bar(p, p.clone().addScaledVector(d, p === a ? -.6 : .6), 2.1, { color: GRIME, seg: 10, open: false });
    if (up) for (const p of [a, b]) box(camp, p, -6, .5, 5, 5.4, { color: GRIME, yaw });
    const p = b.clone().addScaledVector(d, .7); small.box(p.x, p.y - 1.8, p.z, .25, 3, 1.8, { color: HUE.hazard, kind: 7, yaw }).box(p.x, p.y + 1.4, p.z, .4, .3, 1.2, { color: WARM, glow: 3, yaw });
  };
  const paint = [PATCH, OCHRE, 0x7f9a98, RUST, 0xb5aa94, TEAL];
  [[-33, 25, .7, 15, 0], [-33, 25, .7, 13, 1], [-22, 37, .35, 15, 0], [-22, 37, .35, 12, 1], [-6, 43, 0, 14, 0], [33, -28, .8, 15, 0], [33, -28, .8, 13, 1], [21, -38, .45, 14, 0], [4, -45, .1, 15, 0], [4, -45, .1, 12, 1], [46, 12, 1.7, 13, 0], [-46, -6, 1.7, 14, 0], [-46, -6, 1.7, 12, 1]].forEach(([x, z, t, L, u], i) => cabin(x, z, t, L, paint[i % 6], u));

  // Pressure tents: ridged cloth that glows with the light inside.

  const tent = (dx, dz, yaw, w, L, h, color, glow = .75) => {
    const p = base(dx, dz), c = Math.cos(yaw), s = Math.sin(yaw), q = (a, b, y) => [p.x + c * a - s * b, p.y + y, p.z + s * a + c * b], pos = [], m = 4, bow = [[-1, 0], [-.86, .52], [-.45, .88], [0, 1], [.45, .88], [.86, .52], [1, 0]];
    for (let i = 0; i < m; i++) for (let j = 0; j < 6; j++) { const v = (e, f) => q((e / m - .5) * L, bow[f][0] * w / 2 * (e % 2 ? 1 : .94), bow[f][1] * h * (e % 2 ? 1 : .95) - .3); pos.push(...v(i, j), ...v(i + 1, j), ...v(i + 1, j + 1), ...v(i, j), ...v(i + 1, j + 1), ...v(i, j + 1)); }
    for (const e of [0, m]) for (let j = 0; j < 6; j++) { const v = f => q((e / m - .5) * L, bow[f][0] * w / 2 * .94, bow[f][1] * h * .95 - .3); pos.push(...v(j), ...v(j + 1), ...q((e / m - .5) * L, 0, 0)); }
    camp.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), { color, glow, gloss: .1 });
    for (let e = 0; e <= m; e++) for (let j = 0; j < 6; j++) small.bar(new V(...q((e / m - .5) * L, bow[j][0] * w / 2 * 1.02, bow[j][1] * h * 1.03 - .2)), new V(...q((e / m - .5) * L, bow[j + 1][0] * w / 2 * 1.02, bow[j + 1][1] * h * 1.03 - .2)), .1, { color: GRIME, seg: 4 });
    const d = q(L / 2 + .15, 0, 0); camp.box(d[0], d[1], d[2], .3, h * .66, w * .3, { color: 0xffe2b0, glow: 1.8, yaw });
  };
  [[-24, 8, .5, 8, 11, 5, 0xd98a3c], [-27, -9, -.2, 7, 10, 4.6, 0xc65a34], [-17, -21, .9, 8, 12, 5, 0xd9a860], [16, 13, -.5, 8, 11, 5, 0x5a9a94], [25, 2, .2, 7, 10, 4.6, 0xd98a3c], [18, -17, .7, 7, 9, 4.4, 0xb8503a], [8, 28, .1, 7, 10, 4.6, 0xd9a860], [-10, 27, -.3, 6, 8, 4, 0x5a9a94], [34, -8, 1.2, 6, 8, 4, 0xd9a860], [-37, 11, 1.1, 6, 8, 4, 0xc65a34]].forEach(a => tent(...a));

  // The growers' long tent, lit violet and green.

  tent(27, 31, -.75, 10, 32, 6, 0xb45ad0, .85); { const c = base(27, 31); for (let i = 0; i < 9; i++) small.box(c.x + Math.cos(-.75) * (i - 4) * 3.3, c.y + 6, c.z + Math.sin(-.75) * (i - 4) * 3.3, .5, .3, 7, { color: 0x8aff9a, glow: 1.6, yaw: -.75 }); }

  // Water tanks, an air plant, crates and strings of bulbs from the mast.

  for (const [dx, dz, r] of [[-1, -31, 3.6], [-9, -35, 3], [43, -4, 3.2]]) { const p = base(dx, dz); camp.drum(p.x, p.y - .5, p.z, r, r, 7.5, { seg: 18, color: 0x8fa3ad, gloss: .4, kind: 2, glow: .15 }).drum(p.x, p.y + 6.2, p.z, r * 1.03, r * 1.03, .6, { seg: 18, open: true, color: OCHRE, glow: .5 }); }
  { const p = base(-40, -21); box(camp, p, -.5, 9, 6, 7, { color: PATCH, kind: 5, win: 1.2, yaw: .5 }); for (const k of [-2, 1.5]) camp.drum(p.x + k, p.y + 5.5, p.z, .8, .8, 5, { seg: 8, color: GRIME, glow: .1 }); }
  for (let i = 0; i < 46; i++) { const a = rnd() * TAU, p = spot(24 + rnd() * 26, a), s = .7 + rnd() * 1.1; if (away(a) > OPEN) box(small, p, 0, s * 1.5, s, s, { color: paint[i % 6], glow: .16, yaw: rnd() * 3 }); }
  const foot = base(-6, -5), top = new V(foot.x, Y + 16, foot.z);
  K.lattice(new V(foot.x, Y - 8, foot.z), top, { w: 1.8, r: .16, color: OCHRE, px: 1.2 }); camp.lattice(foot.clone(), new V(foot.x, Y - 7.4, foot.z), { w: 1.8, r: .16, color: OCHRE, px: 1 });
  K.beacon(top.clone().add(new V(0, 1.4, 0)), HUE.ruby, { size: 1.5, mode: 'blink', rate: .45 });
  ring(9, (a, i) => { const p = spot(36 + 5 * (i % 2), a + .2).add(new V(0, 7, 0)), q = new V(foot.x, F + 25, foot.z), f = camp.sag(q, p, .06, .1, 6, { color: 0x3a342c, seg: 3, px: .7 }); for (let k = 1; k < 13; k++) { const b = f(k / 13); camp.box(b.x, b.y - .3, b.z, .42, .42, .42, { color: [WARM, WARM, 0xff8a4a][k % 3], glow: 4.5 }); } camp.bar(new V(p.x, p.y - 8, p.z), p, .12, { color: GRIME, seg: 4 }); });
  await rest();

  // ---------- the crane and the lift ----------

  // The bridge spans the pit on two tall frames. The crab runs along it and lowers a crate to the floor.

  const u = new V(Math.cos(CRANE), 0, Math.sin(CRANE)), w = new V(-u.z, 0, u.x), H = 27, SPAN = 82, on = (s, t = 0, h = 0) => new V(X, Y + h, Z).addScaledVector(u, s).addScaledVector(w, t);
  const steel = { color: OCHRE, gloss: .3, glow: .1 }, iron = { color: HUE.iron, gloss: .4, glow: .06 };
  for (const e of [-1, 1]) {
    for (const t of [-1, 1]) { const f = on(e * SPAN, t * 13), g = at(f.x, f.z); K.beam(new V(f.x, g - 1, f.z), on(e * SPAN, t * 4, H), 1.6, 1.6, steel); K.box(f.x, g - 1.4, f.z, 6, 3.4, 6, { color: HUE.block, kind: 5, yaw: CRANE }); K.pool(f.x, f.z, 30, .4); }
    for (const h of [8, 17]) K.beam(on(e * SPAN, -13 + 9 * h / H, h), on(e * SPAN, 13 - 9 * h / H, h), .9, .9, iron);
    K.beam(on(e * SPAN, -10.5, 8), on(e * SPAN, 7, 17), .5, .5, iron).beam(on(e * SPAN, 10.5, 8), on(e * SPAN, -7, 17), .5, .5, iron);
    K.beacon(on(e * (SPAN + 3), 0, H + 7), HUE.ruby, { size: 1.6, mode: 'blink', rate: .45, phase: e > 0 ? .5 : 0 });
  }
  const BAYS = 26;
  for (const t of [-3.4, 3.4]) {
    K.beam(on(-SPAN - 5, t, H), on(SPAN + 5, t, H), .9, 1.1, steel).beam(on(-SPAN - 1, t, H + 5), on(SPAN + 1, t, H + 5), .7, .7, steel);
    for (let i = 0; i < BAYS; i++) { const a = lerp(-SPAN, SPAN, i / BAYS), b = lerp(-SPAN, SPAN, (i + 1) / BAYS); K.beam(on(a, t, i % 2 ? H : H + 5), on(b, t, i % 2 ? H + 5 : H), .4, .4, steel); }
    for (let i = 0; i <= 13; i++) { const p = on(lerp(-SPAN, SPAN, i / 13), t * 1.25, H - .8); K.box(p.x, p.y, p.z, 1, .5, 1, { color: WARM, glow: 4.5, yaw: CRANE }); K.beacon(p, WARM, { size: .9 }); }
  }
  for (let i = 0; i <= BAYS; i += 2) K.beam(on(lerp(-SPAN, SPAN, i / BAYS), -3.4, H + 5), on(lerp(-SPAN, SPAN, i / BAYS), 3.4, H + 5), .4, .4, iron);

  // The sign hangs under the bridge on the side of the ride and on the far side.

  for (const [t, yaw] of [[4.4, CRANE], [-4.4, CRANE + Math.PI]]) K.letters('SKYLIGHT', { at: on(-34, t, H + 2.6), yaw, size: 5.4, color: 0xffb04a, mode: 'lit', glow: 2, track: .16, back: 0x1b1814 });
  const crab = K.part(S => { S.box(0, 0, 0, 9, 2.6, 6.4, { color: OCHRE, kind: 2, glow: .25 }).box(3, -3.4, 0, 3, 3.2, 3, { color: PATCH, kind: 5 }).box(3, -2.5, 1.6, 2.6, 1.5, .3, { color: WARM, glow: 2.6 }).box(3, -2.5, -1.6, 2.6, 1.5, .3, { color: WARM, glow: 2.6 }).box(-2, -.5, 0, 2, .5, 2, { color: 0xfff0d8, glow: 5 }); });
  const ropes = K.part(S => { for (const e of [-1, 1]) for (const f of [-1, 1]) S.bar(new V(e * 1.6, 0, f), new V(e * 1.6, -1, f), .09, { color: 0xb8b4aa, glow: .3, seg: 4 }); }), load = K.part(S => S.box(0, 0, 0, 4, 1, 2.4, { color: HUE.hazard, kind: 7, glow: .3 }).box(0, -4.6, 0, 8, 4.2, 4, { color: TEAL, kind: 2, glow: .35 }).box(0, -2.9, 2.1, 6, .3, .2, { color: WARM, glow: 3 }).box(0, -2.9, -2.1, 6, .3, .2, { color: WARM, glow: 3 }));
  crab.rotation.y = load.rotation.y = ropes.rotation.y = -CRANE;

  // The lift: a lattice tower against the east wall, a bridge to the rim and a cab with lit panes.

  const la = 5.6, lf = spot(rim(la) - 9, la), lt = new V(lf.x, Y + 13, lf.z), out = polar(rim(la) + 7, la, Y + 2.6), LY = -la - Math.PI / 2;
  camp.lattice(lf, new V(lf.x, Y - 2, lf.z), { w: 5, r: .22, color: OCHRE, px: 1.1, sides: 4 }); K.lattice(new V(lf.x, Y - 2, lf.z), lt, { w: 5, r: .22, color: OCHRE, px: 1.4, sides: 4 });
  K.box(lt.x, lt.y, lt.z, 7, 2, 7, { color: GRIME, kind: 2, yaw: la }).beam(new V(lf.x, Y + 2.4, lf.z), out, 4, .5, { color: GRIME, kind: 2 }); K.beacon(lt.clone().add(new V(0, 3, 0)), HUE.emerald, { size: 1.2, mode: 'pulse', rate: .3 });
  for (let h = 4; h < DEPTH; h += 7) camp.box(lf.x, F + h, lf.z, .5, .5, 4.4, { color: WARM, glow: 3 });
  const cage = K.part(S => S.box(0, 0, 0, 3.4, 4, 3.4, { color: 0xffd9a0, glow: 1.5 }).box(0, -.3, 0, 3.8, .5, 3.8, { color: GRIME }).box(0, 3.9, 0, 3.8, .6, 3.8, { color: OCHRE, glow: .3 }));

  // ---------- on the rim ----------

  const hut = polar(rim(la) + 19, la, 0); hut.y = Math.max(at(hut.x, hut.z), Y) + 1.2;
  K.box(hut.x, hut.y, hut.z, 13, 6.4, 9, { color: PATCH, kind: 5, win: 1.3, yaw: la }).box(hut.x, hut.y + 6.4, hut.z, 14, .9, 10, { color: RUST, kind: 2, yaw: la }); K.lock(polar(rim(la) + 29, la, 0).x, polar(rim(la) + 29, la, 0).z, K.face(Math.cos(la), Math.sin(la)), { s: .9, color: PATCH });
  for (const [a, r, c, up] of [[1.1, 24, RUST, 0], [1.24, 25, TEAL, 0], [1.17, 24.5, OCHRE, 1], [3.9, 26, 0x7f9a98, 0], [4.05, 25, RUST, 0], [.55, 34, OCHRE, 0]]) { const p = polar(rim(a) + r, a, 0), g = Math.max(at(p.x, p.z), Y - 3) + .5; K.box(p.x, g + up * 4.6, p.z, 11, 4.4, 4.6, { color: c, kind: 2, yaw: a + 1.4 }).box(p.x, g + up * 4.6 + 3, p.z, 11.2, .5, 4.8, { color: GRIME, yaw: a + 1.4 }); }
  for (const [a, r, t, c] of [[5.1, 38, 1, OCHRE], [5.9, 42, 2.6, 0xb5aa94], [1.5, 42, .4, 0xb5aa94]]) { const p = polar(rim(a) + r, a, 0); rover(K, K, p.x, at(p.x, p.z) + .4, p.z, t, { s: 1.25, color: c, load: GRIME }); K.pool(p.x, p.z, 26, .45, [1, .8, .56]); }

  // Lamp posts round the rim, and a lit path toward the tube-lev.

  ring(20, (a, i) => { const p = polar(rim(a) + 8, a, Y + 2.2); K.bar(p, p.clone().add(new V(0, 4.6, 0)), .16, { ...iron, seg: 5 }).box(p.x, p.y + 4.6, p.z, .9, .7, .9, { color: WARM, glow: 4.4 }); K.beacon(p.clone().add(new V(0, 5, 0)), WARM, { size: 1.1, mode: i % 7 === 3 ? 'flicker' : 'steady' }); if (i % 2 === 0) { const q = polar(rim(a) + 16, a, 0); K.pool(q.x, q.z, 48, .42, [1, .66, .36]); } });
  for (let i = 0; i < 6; i++) { const p = P(X + 78 + i * 11, 0, Z - 40 - i * 3); K.bar(p, p.clone().add(new V(0, 3.4, 0)), .14, { ...iron, seg: 5 }).box(p.x, p.y + 3.4, p.z, .7, .5, .7, { color: WARM, glow: 4 }); K.pool(p.x, p.z, 20, .4); }

  // ---------- light and life ----------

  // The camp's light rises out of the pit and thins over the crane.

  const air = shine(K);
  for (const [k, r0, r1, h, s] of [[0, .9, 1.25, 62, .2], [1, .55, .8, 84, .16]]) air.grid(32, 6, (a, b) => { const e = a * TAU + k; return polar(lerp(rim(e) * r0, R * r1, b), e, Y - 6 + b * h); }, 0xff9a48, (_, b) => s * (1 - b) ** 1.7, { soft: 1, beat: [k * .4, .07, .15] });
  const shaft = air.mesh(), dust = haze(K, [[X - 12, Z + 6, 3 + Y - at(X - 12, Z + 6), 40, .22, 1], [X + 16, Z - 10, 8 + Y - at(X + 16, Z - 10), 44, .18, 1], [X, Z, 20 + Y - at(X, Z), 40, .1, .8]]);
  const walk = (a, b, n = 1) => ({ pts: [0, .25, .5, .75, 1].map(k => base(lerp(a[0], b[0], k), lerp(a[1], b[1], k))), n, v: .9 + rnd() * .4, hop: .3, gap: 13, phase: rnd() * 40 });
  const folk = train(deepK, S => figure(S, { suit: 0xb8a888, trim: 0x9a5a34, lamp: 3 }), [walk([-30, 17], [-12, 34], 2), walk([-20, -12], [-36, 2], 2), walk([12, 21], [30, 12], 2), walk([22, -8], [12, -32], 2), walk([-14, -30], [16, -30], 2), walk([-40, 18], [-24, 0], 1), walk([38, 2], [30, -18], 2), walk([-2, 34], [18, 38], 2)]);
  const lift = new V(lf.x, 0, lf.z), hook = new V();

  return {
    update(t, dt, cam, d) {
      // A round of the crane: lower the crate, wait, raise it, carry it over the west rim and come back.

      const c = (t / 64) % 1, down = smooth(c, .04, .3) - smooth(c, .4, .62), run = smooth(c, .62, .78) - smooth(c, .84, 1), s = lerp(20, -72, run), long = lerp(9, H + DEPTH - 8, down) + (run > .95 ? 9 * smooth(c, .78, .81) * (1 - smooth(c, .82, .84)) : 0);
      hook.copy(on(s, 0, H - .4)); crab.position.copy(hook); hook.y -= 1; ropes.position.copy(hook); ropes.scale.y = long; load.position.set(hook.x, hook.y - long - .8, hook.z);
      const e = (t / 38 + .3) % 1; cage.position.set(lift.x, lerp(F + 1.5, Y + 3, smooth(e, .08, .42) - smooth(e, .55, .9)), lift.z);
      const close = d < 1100; small.group.visible = close; folk(t, d < 800); shaft.visible = dust.visible = d < 2600;
    },
  };
}
