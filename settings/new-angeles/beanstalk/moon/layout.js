// Heinlein's plan: where each place stands, which district it belongs to, and how the districts are framed. Each
// place keeps its direction from its neighbors on the colony map in Shadow of the Beanstalk (p. 208), page up as north,
// with the ground between them cut to about half. Meters, x east, z south. Sizes, distances, the launch track and the
// Haas-Bioroid site are INVENTED. See HEINLEIN.md.

// Each site: center x and z, the radius of ground it claims, and its district. glow scales a site's light from far off
// (1 as built), so Lunacent leads the colony. near keeps a site whole that many times farther than the others
// (FAR in colony.js), so the home view shows Lunacent and the arena in full, and the launch track's
// breech stays whole 4 km from its site's center. cast: false keeps a site's own long shadows off its ground.

export const SITES = {
  lunacent: { x: 2100, z: -1300, r: 800, glow: 2.2, near: 1.6, district: 'lunacent' },
  harriman: { x: 2725, z: -2100, r: 250, district: 'lunacent' },
  arena: { x: 900, z: -1925, r: 250, near: 1.85, district: 'lunacent' },
  hbrd: { x: 725, z: -4275, r: 450, district: 'lunacent' },
  kaguya: { x: 2125, z: 2475, r: 2000, glow: .6, district: 'kaguya' },
  bluesun: { x: -475, z: 1375, r: 500, district: 'kaguya' },
  melange: { x: 4025, z: -5975, r: 700, district: 'melange' },
  'melange-se': { x: 6800, z: 5550, r: 3000, district: 'melange', station: [5125, 7925] },
  track: { x: -1600, z: -7300, r: 600, near: 1.6, district: 'melange' },
  docklands: { x: -2550, z: -2900, r: 1400, glow: .3, district: 'docklands' },
  sprawl: { x: -3700, z: -1075, r: 500, district: 'docklands', starshield: [-4425, 0] },
  tsuki: { x: -3900, z: 2450, r: 300, district: 'tranquility' },
  jinteki: { x: -2000, z: 1875, r: 400, district: 'tranquility' },
  armstrong: { x: -2575, z: 3350, r: 600, district: 'tranquility' },
  tranquility: { x: -2175, z: 4875, r: 600, district: 'tranquility' },
  ruins: { x: -4525, z: 5525, r: 400, district: 'tranquility' },
  sunwoods: { x: 680, z: -620, r: 450, district: 'lunacent' },
  framauro: { x: -400, z: -2225, r: 300, district: 'lunacent' },
  depot: { x: 3050, z: -3925, r: 350, district: 'melange' },

  // Beyond Heinlein: the books put these far away; here they stand on the outskirts. Placement INVENTED.

  lovell: { x: 7850, z: -2150, r: 400, district: 'outskirts' },
  monswolff: { x: -1500, z: -10600, r: 300, district: 'outskirts' },
  agarum: { x: 9800, z: 900, r: 800, district: 'outskirts' },
  tycho: { x: 700, z: 8900, r: 350, district: 'outskirts' },
  clubluna: { x: 9200, z: 8650, r: 450, district: 'outskirts' },
  clarke: { x: -8300, z: -2800, r: 300, district: 'outskirts' },
  xiangong: { x: -7700, z: 4000, r: 900, district: 'outskirts' },
  leonovsk: { x: -6400, z: -6900, r: 600, district: 'outskirts' },
  beachhead: { x: 4000, z: -10900, r: 1200, cast: false, district: 'outskirts' },
};

// Relief: hills with a flat top (x, z, height, radius, flat top radius, east-west stretch) and
// craters (x, z, radius, depth). Mons Wolff stands on a peak, Lovell on a rise, Agarum on a low headland, and
// L'Hotel Tycho on the north rim of its crater. basins are massive craters with a raised rim and terraced walls (x, z,
// radius, depth, rim height, height of the central peak over the floor). Lovell's hill stands on the rim of the largest. massifs are soft
// hills with no site on them (x, z, height, half width east-west and north-south, worn above 1 for deeper gullies and a softer foot). A low sun throws a shadow 12 times a
// height to the west, so each stands where that shadow misses the places. INVENTED.

export const RELIEF = {
  hills: [
    { x: -1500, z: -10600, h: 900, r: 3000, top: 220, stretch: 1.35 },
    { x: 7850, z: -2150, h: 250, r: 1300, top: 320, stretch: 1 },
    { x: 9800, z: 900, h: 150, r: 2200, top: 900, stretch: .6 },
  ],
  craters: [{ x: 700, z: 10500, r: 1500, depth: 320 }],
  basins: [
    { x: 6150, z: -400, r: 2300, depth: 200, rim: 90, peak: 380 },
    { x: -1750, z: -150, r: 1150, depth: 115, rim: 55, peak: 0 },
    { x: -100, z: 6400, r: 1300, depth: 135, rim: 65, peak: 200 },
  ],
  massifs: [
    { x: -2300, z: -5700, h: 480, rx: 2000, rz: 1200 },
    { x: -6950, z: 1350, h: 360, rx: 1300, rz: 1400, worn: 2.4 },
  ],
};

// The atlas' districts in menu order, each with the view its row flies to: target x, z, distance, and the camera's
// azimuth (0 looks north from the south) and polar angle, in degrees. tall is the distance on an upright phone, where the usual rule
// falls short. head names the district's main place, whose label
// wins over all others.

export const DISTRICTS = {
  lunacent: { title: 'Lunacent', head: 'Lunacent', view: { tx: 1800, tz: -1700, dist: 4000, az: -3, pol: 70 } },
  kaguya: { title: 'Starport Kaguya', head: 'Starport Kaguya', view: { tx: 1500, tz: 2200, dist: 5800, az: 15, pol: 68 } },
  tranquility: { title: 'Tranquility Home', head: 'Tranquility Home', view: { tx: -2800, tz: 3700, dist: 5200, az: -20, pol: 68 } },
  docklands: { title: 'The Docklands', head: 'The Docklands', view: { tx: -3400, tz: -1500, dist: 5400, az: -30, pol: 66 } },
  melange: { title: 'Melange Fields', head: 'Melange Mining', view: { tx: 3500, tz: -5500, dist: 6000, az: 0, pol: 64 } },
  outskirts: { title: 'Beyond Heinlein', view: { tx: 750, tz: 700, dist: 22000, tall: 56000, az: 0, pol: 48 } },
};

// The light modes. sun: the low sunrise. earth: lunar night under a nearly full Earth.

export const LIGHTS = ['sun', 'earth'];

// Melange's scraped fields as fan sectors: center x, z, inner and outer radius, start and end bearing in degrees
// clockwise from north. The ground paints them dark with the harvesters' concentric strokes. Shapes INVENTED after
// the art in Worlds of Android.

const fan = (x, z, r0, r1, arcs) => arcs.map(([a0, a1]) => ({ x, z, r0, r1, a0, a1 }));
export const FIELDS = [
  ...fan(4025, -5975, 800, 3400, [[-40, 20], [25, 75], [80, 130]]),
  ...fan(6800, 5550, 600, 3000, [[100, 140], [146, 186], [192, 232], [262, 300], [306, 344]]),
];

// The launch track's line, breech to muzzle. The ground grades a flat bed along it. INVENTED.

export const TRACK = { from: [2500, -6750], to: [-5700, -7850] };
