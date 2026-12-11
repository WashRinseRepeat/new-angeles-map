// The Castle Club's two wheels and its keep. All shapes are invented at the scale of the sourcebook
// art. Canon gives two stacked wheels with three decks each, turning opposite ways once every 28 s; the decks sit at
// r 100, 82 and 65 m. Everything outside r 108 m (web, ribs, rim, lights) is invented structure and shielding.
//
// Each builder fills a painter (the hull) and a rooms set (decks and rooms for the cut). The wheel's local y is its
// spin axis, +y toward Earth, y = 0 at its middle.

const TAU = Math.PI * 2, D = Math.PI / 180;

// Styles for the painter: plate colors, lit windows (w) and glows.

export const ST = {
  white: { c: [.92, .94, .98] }, steel: { c: [.56, .6, .66] }, dark: { c: [.03, .035, .045] }, gold: { c: [.8, .5, .1], g: [.24, .14, .025] }, copper: { c: [.5, .15, .05], g: [.13, .03, .01] },
  win: { c: [.92, .94, .98], w: 1.25 }, winDark: { c: [.2, .22, .26], w: 2 }, orange: { c: [.9, .2, .02] },
  lamp: { c: [.02, .02, .02], g: [.8, .74, .64] }, goldGlow: { c: [.05, .03, .01], g: [1.1, .7, .19] }, warm: { c: [.03, .02, .01], g: [1, .6, .27] },
  glass: { c: [.02, .025, .03], g: [.6, .8, 1.05] }, dine: { c: [.03, .02, .01], g: [1, .78, .46] }, sky: { c: [.02, .02, .02], g: [1.5, 1.1, .6] },
  roof: { c: [.2, .22, .26], w: 1.5, uv: 'plain' }, hatch: { c: [.3, .33, .38] },
  chase: { c: [.02, .02, .02], g: [1.3, .9, .3], mode: 1 }, cloud: { c: [.02, .02, .02], g: [.24, 0, 0], mode: 2 },
  beacon: { c: [.03, 0, 0], g: [5, .35, .25], mode: 3 },
  crimson: { c: [.03, 0, 0], g: [1.9, .14, .22] }, blue: { c: [0, 0, .03], g: [.2, .6, 2] }, pink: { c: [.03, 0, .02], g: [2, .27, 1.1] },
  cyan: { c: [0, .02, .03], g: [.18, 1.5, 1.8] }, violet: { c: [.02, 0, .03], g: [1.05, .28, 2] }, amber: { c: [.03, .02, 0], g: [1.8, .9, .18] },
};

// Room colors for the cut.

const DECK = [.2, .25, .31], FLOOR = { 100: [.1, .75, .95], 82: [.3, .45, 1], 65: [.75, .35, 1] }, TINT = { 100: [1, .78, .5], 82: [.55, .85, 1], 65: [.85, .68, 1] };
const ROOM = [[1, .85, .6], [1, .95, .85], [.5, .95, 1], [1, .5, .8], [.6, 1, .6], [1, .78, .3]];
const GOLD = [1, .74, .2];

// Hub hole, deck ring, web and rim radii. H is half a wheel's thickness.

export const H = 29, RI = 47, RD = 108, DECKS = [100, 82, 65];
export const CLOUD = [20 * D, 220 * D], HALL = [250 * D, 320 * D];

// Cloudtop's glazed gallery on the face: three arcs with gaps, so the turn shows.

const GALLERY = [[6, 114], [126, 234], [246, 354]];

// One wheel of radius R. cloud adds Cloudtop to its Earth-facing face. rand is the district's stream. far builds the
// plain wheel for long views: bands and rings only, with no ribs, grooves, bars or rooms to alias.

export function wheel(pa, rm, { R, cloud = false, rand, far = false }) {
  const rr = R - 36, hw = 14, near = !far;

  // Deck ring: the three canon decks. Gold window rings on both faces and on the wall over the web.

  pa.lathe([[RI, -H], [RD, -H], [RD, H], [RI, H]], [ST.win, ST.win, ST.win, ST.steel]);
  for (const s of [1, -1]) for (const [r0, r1] of [[RI - .3, RI + 3], [RD - 3, RD + .6], [76, 78]]) pa.ring(r0, r1, s > 0 ? H - .5 : -H - .9, s > 0 ? H + .9 : -H + .5, ST.gold);

  // Web and 24 ribs, with a copper pinstripe ring and lamp strips on every other rib.

  pa.lathe([[RD, -hw], [rr, -hw], [rr, hw], [RD, hw]], [ST.white, null, ST.white, null]);
  const rc = (RD + rr) / 2;
  pa.ring(rc - 2.2, rc + 2.2, -hw - .35, hw + .35, ST.copper);
  if (near) for (let k = 0; k < 24; k++) {
    const a = k * 15 * D, b = a + 7.5 * D;
    pa.rbox(a, RD - 1, rr + 1, -22, 22, 5, ST.steel);
    if (k % 2 === 0) pa.rbox(a, RD + 8, rr - 8, 21.5, 22.6, 1, ST.lamp);

    // Each bay of the Earth-facing face: a hatch with two work lamps, and a pipe run beside the rib.

    pa.rbox(b, rc + 12, rc + 20, hw - .2, hw + .7, 6, ST.hatch);
    for (const t of [-1, 1]) pa.rbox(b + t * 4.4 / (rc + 16), rc + 15.5, rc + 16.5, hw + .3, hw + 1.3, 1, ST.lamp);
    pa.rbox(a + 5 / rc, RD + 3, rr - 3, hw - .2, hw + .9, .9, ST.steel);
  }

  // Rim: three silver bands with two dark grooves, as the art's ribbed wheel, and copper pinstripes.

  const g = 5, lip = near ? ST.dark : ST.steel;
  if (near) pa.lathe([[rr, -H], [R, -H], [R, -11], [R - g, -11], [R - g, -8], [R, -8], [R, 8], [R - g, 8], [R - g, 11], [R, 11], [R, H], [rr, H]],
    [ST.white, ST.white, lip, lip, lip, ST.white, lip, lip, lip, ST.white, ST.white, ST.steel]);
  else pa.lathe([[rr, -H], [R, -H], [R, H], [rr, H]], [ST.white, ST.white, ST.white, ST.steel]);
  for (const y of far ? [-9.5, 9.5] : [-20, -4.5, 4.5, 20]) pa.ring(R - .2, R + .3, y - (far ? 1.6 : .7), y + (far ? 1.6 : .7), far ? lip : ST.copper, { inn: null });
  if (near) for (const y of [-9.5, 9.5]) pa.ring(R - g, R - g + .5, y - .5, y + .5, ST.goldGlow, { inn: null });

  // Chase lamps round the rim's Earth-facing edge and its outer wall, light bars on both silver bands, and a
  // handrail round the face's edge.

  pa.ring(R - 8.5, R - 6.5, H - .3, H + 1, ST.chase);
  pa.ring(R - .3, R + .8, H - 7, H - 5, ST.chase, { inn: null });
  if (near) {
    for (let k = 0; k < 24; k++) for (const [y0, y1] of [[13, 18], [-27, -22]]) pa.rbox((k * 15 + 7.5) * D, R - .4, R + .7, y0, y1, 1.6, ST.lamp);
    pa.ring(R - 2, R - 1.7, H + 1.1, H + 1.35, ST.steel);
    for (let k = 0; k < 72; k++) pa.rbox(k * 5 * D, R - 2.05, R - 1.65, H - .1, H + 1.2, .3, ST.steel);
  }

  if (cloud) {

    // Three gatehouses ride the rim, so the turn reads from far off. Each carries a mast with a lamp.

    for (let k = 0; k < 3; k++) {
      const a = (k * 120 + 60) * D;
      pa.rbox(a, rr + 3, R - 13, H - .5, H + 12, 34, ST.win);
      pa.rbox(a, R - 13.2, R - 12.4, H + 2, H + 9, 16, ST.goldGlow);
      if (near) {
        for (const z of [-13, 0, 13]) pa.rbox(a + z / (R - 20), rr + 4, R - 14, H + 11.5, H + 16, 7, ST.white);
        const x = (R - 24) * Math.cos(a), z = (R - 24) * Math.sin(a);
        pa.rod([x, H + 16, z], [x, H + 30, z], .35, ST.steel);
        pa.box(1.2, 1.2, 1.2, x, H + 30.5, z, ST.goldGlow);
      }
    }

    // Cloudtop: a glazed gallery over the deck ring, its light following the club's scene.

    const y0 = H + 1.2, y1 = H + 8;
    for (const [d0, d1] of GALLERY) {
      const a0 = d0 * D, a1 = d1 * D;
      pa.ring(RI + 12, RD - 5, y0, y1, ST.cloud, { a0, a1, bot: null });
      if (near) {
        for (let a = a0; a <= a1 + 1e-6; a += (a1 - a0) / 18) pa.rbox(a, RI + 11.5, RD - 4.5, y1 - .4, y1 + .7, 1.3, ST.dark);
        for (const r of [RI + 11.4, 80, RD - 5.6]) pa.ring(r, r + 1.2, y1 - .4, y1 + .7, ST.dark, { a0, a1 });
      }
      for (const a of [a0, a1]) pa.rbox(a, RI + 11, RD - 3, H - .5, y1 + 2, 2.4, ST.gold);
    }
  } else {

    // Four copper counterweights on the middle band.

    for (let k = 0; k < 4; k++) {
      pa.rbox((k * 90 + 20) * D, R - 1, R + 6, -7, 7, 28, ST.copper);
      pa.rbox((k * 90 + 20) * D, R + 5.8, R + 6.5, -1, 1, 22, ST.lamp);
    }
  }
  if (far) return;

  // ---------- inside, for the cut ----------

  // Each deck: a bright floor band in its own color, and two stories of rooms in one muted tint, in three rows
  // with corridors between and open air above.

  const inArc = (a, [a0, a1]) => a > a0 && a < a1;
  for (const r of DECKS) {
    rm.band(r - 1.8, r, -H + 2, H - 2, FLOOR[r], 1);
    const n = Math.round(TAU * r / 13);
    for (let i = 0; i < n; i++) for (const [y0, y1] of [[-25, -10], [-6.5, 6.5], [10, 25]]) {
      const a = (i + .5) / n * TAU, u = rand(), v = rand();
      if ((r === 65 && inArc(a, HALL)) || (cloud && r === 100 && y1 > 0 && inArc(a, CLOUD))) continue;
      rm.rbox(a, r - 6.2, r - 2.1, y0, y1, TAU * r / n - 1.6, TINT[r], .5 + u * .25);
      if (v > .45) rm.rbox(a, r - 10.6, r - 6.6, y0 + 1.5, y1 - 1.5, TAU * r / n - 3, TINT[r], .38 + u * .2);
    }
  }

  // The low-G sports hall on the inner deck: a bright green court with white lines and two goals.

  rm.shell(62.9, -23, 23, [.2, .95, .4], 1, HALL[0], HALL[1]);
  for (let a = HALL[0] + .08; a < HALL[1]; a += .2) rm.rbox(a, 62, 62.7, -23, 23, .8, [1, 1, 1], 1);
  for (const y of [-22, 22]) rm.rbox((HALL[0] + HALL[1]) / 2, 56, 62.6, y - .4, y + .4, 9, [1, 1, 1], 1);

  // Cloudtop's deck: white mist over the outer floor, cloud platforms, and Earth in the windows of the face.

  if (cloud) {
    rm.band(96.9, 97.9, 0, H - 2.5, [.8, .82, .9], 1.15, CLOUD[0], CLOUD[1]);
    for (let a = CLOUD[0] + .1; a < CLOUD[1]; a += .21) {
      rm.rbox(a, 91 + rand() * 2, 96.6, 4 + rand() * 10, 17 + rand() * 6, 5 + rand() * 4, [1, 1, 1], 1);
      rm.add(new pa.THREE.CircleGeometry(3, 16).rotateX(Math.PI / 2).translate(89 * Math.cos(a), H - 2.6, 89 * Math.sin(a)), [.2, .5, 1.3], 1);
    }
  }
}

// The keep on the spin axis, which does not turn. y = 0 is the pit's collar; the pit floor is at yF, the lower
// wheel spans lo and the upper wheel up ([y0, y1]). The keep's crown holds Earthview
// (placement invented). Turret crowns, pennants and banners are invented decor, after the club's name.

export const KEEP = { hall: [98, 128], crown: [138, 154], top: 224, turret: 58 };

export function keep(pa, rm, { yF, lo, up }) {
  const top = up[1], { hall, crown } = KEEP;

  // Shaft through both hubs, the bearing ring between the wheels and a cap over the upper hub.

  pa.lathe([[0, yF - 4], [43.5, yF - 4], [43.5, top + 4], [0, top + 4]], [null, ST.steel, null, null]);
  pa.ring(43, 72, lo[1] + 2, up[0] - 2, ST.dark);
  pa.ring(72, 72.6, lo[1] + 5, up[0] - 5, ST.warm, { inn: null });
  pa.lathe([[0, top + 2], [57, top + 2], [57, top + 7], [46, top + 12], [0, top + 12]], [null, ST.steel, ST.gold, ST.steel, null]);

  // Great hall: a windowed drum with eight buttresses and banner light strips between them.

  pa.lathe([[0, hall[0]], [40, hall[0]], [40, hall[1]], [0, hall[1]]], [null, ST.win, null, null]);
  for (let k = 0; k < 8; k++) {
    const a = k * 45 * D;
    pa.rbox(a, 37, k % 2 ? 60 : 47, top + 10, hall[1] - 4, 5, ST.steel);
    pa.rbox(a + 22.5 * D, 39.8, 40.7, hall[0] + 4, hall[1] - 3, 3.2, k % 2 ? ST.crimson : ST.blue);
  }

  // Corbel, then the crown: Earthview's glass band between gold rings, under a ring of merlons.

  pa.lathe([[40, hall[1] - .5], [58, crown[0]], [58, crown[1]], [0, crown[1]]], [ST.steel, ST.dine, ST.steel], { closed: false });
  for (let k = 0; k < 36; k++) pa.rbox(k * 10 * D, 57.6, 58.7, crown[0], crown[1], 1.3, ST.dark);
  for (const [y0, y1] of [[crown[0] - 1, crown[0] + 1.6], [crown[1] - 1.6, crown[1] + 1.2]]) pa.ring(57, 59.6, y0, y1, ST.gold);
  for (let k = 0; k < 24; k++) pa.rbox((k * 15 + 7.5) * D, 53, 59, crown[1] + .8, crown[1] + 8, 8, ST.white);

  // Four turrets with gold caps, masts and pennants of light.

  const PEN = [ST.crimson, ST.goldGlow, ST.blue, ST.goldGlow];
  const pennant = (x, y, z, a, len, s) => {
    const g = new pa.THREE.BufferGeometry(), tx = -Math.sin(a), tz = Math.cos(a);
    const A = [x, y + 3, z], B = [x, y - 3, z], C = [x + tx * len, y, z + tz * len];
    g.setAttribute('position', new pa.THREE.Float32BufferAttribute([...A, ...B, ...C, ...A, ...C, ...B], 3));
    g.setAttribute('normal', new pa.THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    g.setAttribute('uv', new pa.THREE.Float32BufferAttribute(new Float32Array(12), 2));
    pa.add(g, s);
  };
  for (let k = 0; k < 4; k++) {
    const a = (k * 90 + 45) * D, x = KEEP.turret * Math.cos(a), z = KEEP.turret * Math.sin(a);
    pa.cyl(9, 9, hall[1] - 8, 172, ST.win, x, z, 20);
    pa.cyl(1, 9, hall[1] - 26, hall[1] - 7.8, ST.steel, x, z, 20);
    pa.cyl(11, 11, 168, 172.6, ST.gold, x, z, 20);
    pa.cyl(11.4, 0, 172.6, 196, ST.gold, x, z, 20);
    for (const [y, r] of [[178, 9], [184, 6.1]]) pa.cyl(r, r, y, y + .5, ST.steel, x, z, 16);
    pa.rod([x, 195, z], [x, 212, z], .5, ST.steel);
    pennant(x, 207, z, a, 18, PEN[k]);
    pa.ball(1.3, x, 213, z, ST.beacon, 1, 8);

    // A string of lamps from the spire to each turret.

    pa.beads([x * .12, 218, z * .12], [x, 197, z], 5.5, 1.5, { ...ST.chase, mode: 4, phase: k / 4 });
  }

  // The inner keep and its spire.

  pa.lathe([[0, crown[1] + .5], [27, crown[1] + .5], [20, 182], [0, 182]], [null, ST.win, null], { closed: false });
  pa.ring(19.5, 22.5, 180.5, 183.5, ST.gold);
  pa.lathe([[21, 183], [0, KEEP.top]], [ST.gold], { closed: false, seg: 24 });
  pa.rod([0, KEEP.top - 2, 0], [0, KEEP.top + 20, 0], .6, ST.steel);
  pennant(0, KEEP.top + 14, 0, 0, 24, ST.goldGlow);
  pa.ball(1.6, 0, KEEP.top + 21.5, 0, ST.beacon, 1, 8);

  // ---------- inside, for the cut ----------

  // Shaft floors with rooms, the great hall with its carpet, banners and chandelier, and Earthview's two floors:
  // tables with lamps round a kitchen core.

  for (let y = yF + 6; y < top; y += 12) {
    rm.slab(42.5, y, y + 1, DECK, 1);
    for (let k = 0; k < 5; k++) rm.rbox(k * 1.3 + y, 14, 36, y + 1, y + 6, 9, ROOM[Math.abs(k + y | 0) % ROOM.length], .6);
  }
  rm.slab(39, hall[0] + .2, hall[0] + 1.6, [.55, .08, .12], 1.1);
  for (let k = 0; k < 8; k++) rm.rbox((k * 45 + 22.5) * D, 37.6, 38.6, hall[0] + 8, hall[1] - 4, 5, k % 2 ? [.75, .1, .16] : [.15, .3, .85], 1.1);
  rm.add(new pa.THREE.SphereGeometry(3, 12, 8).translate(0, hall[1] - 7, 0), GOLD, 1.8);
  rm.box(.3, 5, .3, 0, hall[1] - 2.5, 0, GOLD, 1.2);
  for (const y of [crown[0] + 1, crown[0] + 8.5]) {
    rm.slab(56.5, y - 1.2, y, [.5, .3, .16], 1);
    for (let k = 0; k < 18; k++) {
      const a = k * 20 * D + y, r = 26 + (k % 3) * 11;
      rm.box(3, 1, 3, r * Math.cos(a), y + .5, r * Math.sin(a), [1, .92, .8], 1.1, -a);
      rm.box(.5, .7, .5, r * Math.cos(a), y + 1.4, r * Math.sin(a), [1, .75, .4], 2);
    }
    rm.slab(11, y, y + 6.5, [.9, .72, .45], .8);
  }

  // Easter eggs in the great hall, both invented after the giant's castle: a golden harp and a golden goose with
  // her eggs.

  const y = hall[0] + 1.6;
  rm.box(.5, 7, .5, 20, y + 3.5, 0, GOLD, 1.7);
  rm.box(4.6, .5, .5, 22.2, y + 6.8, 0, GOLD, 1.7);
  rm.add(new pa.THREE.BoxGeometry(.5, 7.6, .5).rotateZ(.58).translate(22.4, y + 3.5, 0), GOLD, 1.7);
  for (let k = 0; k < 5; k++) rm.box(.12, 5.6 - k * 1, .12, 20.9 + k * .75, y + 3.6 + k * .5, 0, [1, .95, .7], 1.6);
  rm.add(new pa.THREE.SphereGeometry(.8, 10, 8).translate(20, y + 7.4, 0), GOLD, 1.9);
  rm.box(5, .6, 3, 21.5, y + .3, 0, [.5, .3, .16], 1.4);
  rm.add(new pa.THREE.SphereGeometry(2, 12, 8).scale(1.35, 1, 1).translate(-20, y + 2.6, 4), GOLD, 1.7);
  rm.add(new pa.THREE.CylinderGeometry(.45, .6, 3, 8).rotateZ(-.35).translate(-17.6, y + 4.8, 4), GOLD, 1.7);
  rm.add(new pa.THREE.SphereGeometry(.75, 10, 8).translate(-17, y + 6.4, 4), GOLD, 1.9);
  rm.add(new pa.THREE.ConeGeometry(.3, 1, 6).rotateZ(-Math.PI / 2).translate(-15.9, y + 6.3, 4), [1, .5, .1], 1.6);
  for (const [ex, ez] of [[-23.5, 7.5], [-21.5, 8.6], [-19.5, 8]]) rm.add(new pa.THREE.SphereGeometry(.55, 8, 6).scale(1, 1.3, 1).translate(ex, y + .7, ez), GOLD, 2);
  rm.box(7, .5, 7, -20, y + .25, 5, [.5, .3, .16], 1.4);
}
