// The club district round the pit: the tub the wheels sit in, the ballet theater, the small Honeymoon hotel, the
// Carousel Boardrooms, corp offices, living modules and the station on the club square. The venues come from The
// Worlds of Android (pp. 35, 104); every shape, size and placement is invented.
//
// The rock keeps its own shape here. Buildings stand in residents' frames (+y is residents' up, toward Earth; +x
// points down the slope), so their floors are level and their long sides follow the contour. block() steps each
// box into the slope.

import { ST } from './wheels.js';

const D = Math.PI / 180, TAU = Math.PI * 2;

// The tub the wheels sit in: the pit's lining with the window bands of the club's buried rooms, the rim collar with
// its rings of light, and an outer wall with buttresses. The rock rises above the collar on the Earthward side and
// falls away on the far side, where the outer wall stands free with its own windows and radiators. S frame: y = 0
// is the collar, yF the pit floor, RP the pit's radius. gap: [a0, a1] leaves the inner ring of light dark under the
// tourists' rail.

export function pit(pa, { yF, RP, gY, gap }) {
  pa.lathe([[RP - 4, 1.5], [RP - 4, yF - 3]], [ST.winDark], { closed: false });
  pa.lathe([[RP - 8, 1], [RP + 22, -4], [RP + 22, 5], [RP - 8, 5]], ST.steel);
  pa.ring(RP - 6, RP - 4.8, 4.7, 5.6, ST.goldGlow, { a0: gap[1], a1: gap[0] + TAU });
  pa.ring(RP + 19, RP + 20, 4.7, 5.5, ST.warm);
  for (let k = 0; k < 36; k++) pa.rbox(k * 10 * D, RP - 9.5, RP - 3.8, yF - 2, 4.6, 3, ST.steel);

  // A parapet round the collar, against the rock on the Earthward side.

  pa.ring(RP + 21.5, RP + 24, -4, 15, ST.steel);
  pa.ring(RP + 22, RP + 23.5, 14.8, 15.5, ST.warm, { inn: null, out: null, bot: null });

  // A curtain wall holds back the rock where it stands over the collar. Its top steps with the ground behind it,
  // and the club's buried rooms look out of it over the wheels.

  const N = 90, da = TAU / N, tops = [];
  for (let k = 0; k < N; k++) {
    const a = (k + .5) * da, ca = Math.cos(a), sa = Math.sin(a);
    tops.push(Math.ceil((Math.max(gY((RP + 8) * ca, (RP + 8) * sa), gY((RP + 20) * ca, (RP + 20) * sa), gY((RP + 34) * ca, (RP + 34) * sa)) + 5) / 9) * 9);
  }
  const lvl = k => Math.max(tops[k % N], tops[(k + 1) % N], tops[(k + N - 1) % N]);
  for (let k = 0, j; k < N; k = j) {
    for (j = k + 1; j < N && lvl(j) === lvl(k); j++);
    const top = lvl(k), a0 = k * da, a1 = j * da;
    if (top < 18) continue;
    pa.ring(RP + 6, RP + 27, 4, top, ST.winDark, { a0, a1, top: null, bot: null, ends: ST.steel });
    pa.ring(RP + 5, RP + 28, top, top + 2.2, ST.white, { a0: a0 - .002, a1: a1 + .002 });
    for (let i = k; i < j; i += 2) pa.rbox((i + .5) * da, RP + 5.4, RP + 6.2, 8, top - 3, 1.4, ST.warm);
  }

  // Paving rings on the collar.

  for (const r of [RP - 1, RP + 3]) pa.ring(r, r + 1.2, 4.8, 5.25, ST.hatch, { inn: null, out: null, bot: null });

  // Outer wall: two window bands between steel belts, down past the lowest rock.

  pa.lathe([[RP + 30, yF - 110], [RP + 30, -116], [RP + 26, -110], [RP + 26, -64], [RP + 22, -58], [RP + 22, -4]],
    [ST.steel, ST.steel, ST.winDark, ST.steel, ST.winDark], { closed: false });
  for (let k = 0; k < 36; k++) pa.rbox((k * 10 + 5) * D, RP + 20, RP + 36, yF - 110, 3, 3, ST.steel);
  for (const y of [-60, -113]) pa.ring(RP + 26.5, RP + 31, y - 1, y + 1, ST.warm, { inn: null });

  // Radiators on the far side's free wall.

  for (let a = 165; a <= 245; a += 20) {
    pa.rbox(a * D, RP + 30, RP + 82, -92, -90.8, 30, ST.dark);
    pa.rbox(a * D, RP + 30, RP + 82, -91.4, -90.4, 1, { c: [.03, .01, 0], g: [.5, .12, .03] });
    pa.rbox(a * D, RP + 30, RP + 80, -96, -92, 2, ST.steel);
  }
}

// sites: { key: [angle round the pit from +x, the Earthward side (degrees), distance from the axis] }.
// frameAt(angle, r) gives a residents' frame on the rock there, its +x pointing down the slope, and the slope.
// gY(x, z) gives the rock's height in the S frame. Returns each building's label point in castle space, and the
// lamp points for the rock's baked light.

export function town(pa, { THREE, sites, frameAt, S, RP, gY }) {
  const out = {}, pools = [];
  let slope = 0;
  const ground = x => -slope * x;

  // A box w (x, down the slope) by h by d (z, along the contour) whose floor sits on the ground under its center,
  // with a plinth down into the rock under its low edge: lower floors under a windowed block. Returns its floor
  // height.

  const block = (w, h, d, x, z, s, lift = 0) => {
    const gy = ground(x) + lift, low = ground(x + w / 2) - 16;
    pa.box(w, h, d, x, gy + h / 2, z, s);
    pa.box(w - 1.2, gy - low + .6, d - 1.2, x, (gy + .6 + low) / 2, z, s === ST.win ? ST.winDark : ST.steel);
    return gy;
  };

  // A roof toward Earth, the face most visitors see: a parapet round a deck of lit roof windows at room pitch, and
  // a few plant boxes.

  const roof = (w, d, x, y, z) => {
    pa.box(w - 2.4, .5, d - 2.4, x, y + .3, z, ST.roof);
    for (const [bw, bd, ox, oz] of [[w, 1, 0, d / 2 - .5], [w, 1, 0, -d / 2 + .5], [1, d - 2.2, w / 2 - .5, 0], [1, d - 2.2, -w / 2 + .5, 0]]) pa.box(bw, 1.6, bd, x + ox, y + .85, z + oz, ST.white);
    const n = Math.max(1, Math.floor(d / 22));
    for (let i = 0; i < n; i++) pa.box(3, 2.2, 3, x + w * .28, y + 1.6, z + (i - (n - 1) / 2) * 22 + 5, ST.steel);
  };
  const site = (key, make) => {
    const [a, r] = sites[key], f = frameAt(a, r);
    slope = f.slope;
    pa.push(f.matrix);
    const label = make();
    pa.pop();
    out[key] = new THREE.Vector3(...label).applyMatrix4(f.matrix);
    return f;
  };
  const pool = (f, x, y, z, color, power = .6, range = 120) => pools.push({ p: new THREE.Vector3(x, y, z).applyMatrix4(f.matrix), color, power, range });
  const GOLD = [1, .8, .5], PINK = [1, .45, .7];

  // The club square on the Earthward shoulder, where the slidewalk from High Frontier and the tube from the
  // terminal arrive: a station hall on a paved terrace with lamp posts.

  pool(site('station', () => {
    const gy = block(46, 5, 84, 4, 0, ST.steel);
    pa.box(44, .5, 82, 4, gy + 5.1, 0, ST.hatch);
    for (const z of [-38, -19, 19, 38]) { pa.box(.6, 9, .6, 24, gy + 9.5, z, ST.dark); pa.box(1.8, 1.4, 1.8, 24, gy + 14.6, z, ST.lamp); }
    pa.box(16, 14, 34, -8, gy + 12, 0, ST.steel);
    pa.box(16.8, 3.2, 30, -8, gy + 10.5, 0, ST.warm);
    pa.box(20, 1.2, 40, -6, gy + 19.4, 0, ST.dark);
    pa.box(1, 3.4, 26, 3.2, gy + 21.4, 0, ST.goldGlow);
    return [0, gy + 30, 0];
  }), 14, 22, 0, GOLD, .7, 130);

  // Ballet theater: a glass drum under a copper roof with a gold lantern, a fly tower behind and a pink marquee.

  pool(site('theater', () => {
    const R = 34, y0 = 8, drop = slope * R + 16;
    pa.cyl(R - 1, R - 1, y0 - drop, y0 + .6, ST.steel);
    pa.lathe([[R, y0], [R, y0 + 10], [R, y0 + 30], [R, y0 + 40]], [ST.white, ST.glass, ST.white], { closed: false });
    for (let k = 0; k < 30; k++) pa.rbox(k * 12 * D, R - .4, R + .6, y0 + 10, y0 + 30, 1, ST.dark);
    for (const y of [y0 + 9, y0 + 30]) pa.ring(R - .5, R + 1.3, y, y + 1.6, ST.gold);
    pa.lathe([[R, y0 + 40], [10, y0 + 50], [0, y0 + 50]], [ST.copper, null], { closed: false });
    pa.cyl(9, 9, y0 + 49.5, y0 + 56, ST.goldGlow);
    pa.cyl(10.5, 0, y0 + 56, y0 + 63, ST.gold);
    pa.box(22, 58, 40, -28, y0 + 29, 0, ST.winDark);
    roof(22, 40, -28, y0 + 58, 0);
    pa.ring(R + .8, R + 2, y0 + 3, y0 + 5, ST.pink, { a0: -75 * D, a1: 75 * D });
    return [0, y0 + 66, 0];
  }), 44, 16, 0, PINK, .5, 110);

  // The small Honeymoon hotel: a sphere on a stem with six pods on a pink ring, after Midway's.

  pool(site('hotel', () => {
    const y = 30 + slope * 26;
    pa.cyl(7, 7, -slope * 8 - 16, y - 20, ST.steel);
    pa.ball(24, 0, y, 0, ST.win);
    pa.ring(29, 31, y - 1, y + 1, ST.pink);
    for (let k = 0; k < 6; k++) {
      const a = k * 60 * D;
      pa.ball(7, 33 * Math.cos(a), y, 33 * Math.sin(a), ST.white, 1, 12);
      pa.rod([20 * Math.cos(a), y, 20 * Math.sin(a)], [28 * Math.cos(a), y, 28 * Math.sin(a)], 1.2, ST.steel);
    }
    pa.cyl(3, 3, y + 23, y + 28, ST.pink);
    pa.ball(1.2, 0, y + 29.5, 0, ST.beacon, 1, 8);
    return [0, y + 32, 0];
  }), 20, 6, 0, PINK, .5, 110);

  // Carousel Boardrooms: a long slab with a setback floor and three glass meeting drums on its roof.

  pool(site('boardrooms', () => {
    const gy = block(24, 30, 120, 0, 0, ST.win);
    pa.box(24.8, 1.4, 120.8, 0, gy + 30.2, 0, ST.gold);
    pa.box(16, 12, 92, -2, gy + 36.5, 0, ST.winDark);
    roof(16, 92, -2, gy + 42.5, 0);
    for (const z of [-30, 0, 30]) {
      pa.cyl(9, 9, gy + 42, gy + 50, ST.dine, -2, z, 20);
      pa.cyl(10.4, 0, gy + 50, gy + 55.5, ST.gold, -2, z, 20);
    }
    return [0, gy + 60, 0];
  }), 26, 8, 0, GOLD, .5, 120);

  // Corp offices: four towers, each with its own crown of light. The colors stand for no one corp.

  pool(site('offices', () => {
    const HT = [52, 80, 64, 92], CROWN = [ST.cyan, ST.crimson, ST.violet, ST.amber];
    let top = 0;
    HT.forEach((h, i) => {
      const z = -51 + i * 34, gy = block(22, h, 22, 0, z, ST.win);
      pa.box(23.2, 3, 23.2, 0, gy + h - 5, z, CROWN[i]);
      roof(22, 22, 0, gy + h, z);
      pa.rod([0, gy + h - 1, z], [0, gy + h + 12, z], .4, ST.steel);
      pa.ball(1.2, 0, gy + h + 12.6, z, ST.beacon, 1, 8);
      top = Math.max(top, gy + h);
    });
    return [0, top + 16, 0];
  }), 24, 6, 0, GOLD, .5, 120);

  // Living modules for permanent residents: three slabs stepping down the slope, with warm door lamps.

  for (const key of Object.keys(sites).filter(k => k.startsWith('living'))) pool(site(key, () => {
    for (const x of [-24, 0, 24]) {
      const gy = block(18, 16, 70, x, 0, ST.win);
      for (const z of [-24, 0, 24]) pa.box(.7, 2.6, 3, x + 9.1, gy + 2.6, z, ST.warm);
      roof(18, 70, x, gy + 16, 0);
    }
    return [0, 24, 0];
  }), 40, -20, 0, GOLD, .45, 110);

  // Buried walks from the collar to each site: a row of skylights on the rock marks each one. The square's walk
  // ends in a lift tower on the pit's high wall.

  pa.push(S);
  for (const [key, [a, r]] of Object.entries(sites)) {
    const ca = Math.cos(a * D), sa = Math.sin(a * D);
    for (let q = RP + 42; q < r - 34; q += 13) pa.rbox(a * D, q - 3, q + 3, gY(q * ca, q * sa) - 1.6, gY(q * ca, q * sa) + 1.3, 3, ST.sky);
    if (key !== 'station') continue;
    const top = gY(r * ca, r * sa) + 9;
    pa.rbox(a * D, RP + 1, RP + 24, 2, top, 12, ST.win);
    pa.rbox(a * D, RP + .4, RP + 1.2, 6, top - 3, 3, ST.goldGlow);
    pa.rbox(a * D, RP - 1, RP + 26, top, top + 1.6, 14, ST.gold);
    pa.rbox(a * D, RP + 22, r - 20, top - 6, top - 1.5, 5, ST.steel);
    pa.rbox(a * D, RP + 26, r - 22, top - 1.6, top - 1, 1.2, ST.sky);
  }
  pa.pop();
  return { at: out, pools };
}
