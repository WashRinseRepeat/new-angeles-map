// Heinlein's plan: where each place stands, which district it belongs to, and how the districts are framed. Taken
// from the colony map in Shadow of the Beanstalk (p. 208) as world = (px - (385, 600)) * 25, with page up as north.
// Meters, x east, z south. Sizes, the launch track and the Haas-Bioroid site are INVENTED. See HEINLEIN.md.

// Each site: center x and z, the radius of ground it claims, and its district. glow scales a site's light from far off
// (1 as built), so Lunacent leads the colony.

export const SITES = {
  lunacent: { x: 2625, z: -1500, r: 800, glow: 2.2, district: 'lunacent' },
  harriman: { x: 3250, z: -2300, r: 250, district: 'lunacent' },
  arena: { x: 1125, z: -2375, r: 250, district: 'lunacent' },
  hbrd: { x: 375, z: -6750, r: 450, district: 'lunacent' },
  kaguya: { x: 2550, z: 3800, r: 2000, glow: .6, district: 'kaguya' },
  bluesun: { x: -625, z: 2650, r: 500, district: 'kaguya' },
  melange: { x: 6125, z: -9625, r: 700, district: 'melange' },
  'melange-se': { x: 7800, z: 7250, r: 3000, district: 'melange', station: [6125, 9625] },
  track: { x: 700, z: -11000, r: 600, district: 'melange' },
  docklands: { x: -4325, z: -4250, r: 1400, glow: .3, district: 'docklands' },
  sprawl: { x: -6875, z: -75, r: 500, district: 'docklands', starshield: [-7925, 1425] },
  tsuki: { x: -6200, z: 4325, r: 300, district: 'tranquility' },
  jinteki: { x: -3250, z: 3450, r: 400, district: 'tranquility' },
  armstrong: { x: -4300, z: 5650, r: 600, district: 'tranquility' },
  tranquility: { x: -3825, z: 7800, r: 600, district: 'tranquility' },
  ruins: { x: -7750, z: 9375, r: 400, district: 'tranquility' },
  sunwoods: { x: 800, z: -500, r: 450, district: 'lunacent' },
  framauro: { x: -1400, z: -3200, r: 300, district: 'lunacent' },
  depot: { x: 4300, z: -6000, r: 350, district: 'melange' },

  // Beyond Heinlein: the books put these far away; here they stand on the outskirts. Placement INVENTED.

  lovell: { x: 10000, z: -4000, r: 400, district: 'outskirts' },
  monswolff: { x: -1500, z: -15500, r: 300, district: 'outskirts' },
  agarum: { x: 14000, z: 1500, r: 800, district: 'outskirts' },
  tycho: { x: 1000, z: 14300, r: 350, district: 'outskirts' },
  clubluna: { x: 10500, z: 10500, r: 450, district: 'outskirts' },
  clarke: { x: -13500, z: -4500, r: 300, district: 'outskirts' },
  xiangong: { x: -12500, z: 6500, r: 900, district: 'outskirts' },
  leonovsk: { x: -10000, z: -10500, r: 600, district: 'outskirts' },
  beachhead: { x: 4000, z: -14500, r: 1200, district: 'outskirts' },
};

// Relief the outskirts need: hills with a flat top (x, z, height, radius, flat top radius, east-west stretch) and
// craters (x, z, radius, depth). Mons Wolff stands on a peak, Lovell on a rise, Agarum on a low headland, and
// L'Hotel Tycho on the north rim of its crater. INVENTED.

export const RELIEF = {
  hills: [
    { x: -1500, z: -15500, h: 900, r: 3000, top: 220, stretch: 1.6 },
    { x: 10000, z: -4000, h: 250, r: 1500, top: 320, stretch: 1 },
    { x: 14000, z: 1500, h: 150, r: 2200, top: 900, stretch: .6 },
  ],
  craters: [{ x: 1000, z: 15900, r: 1500, depth: 320 }],
};

// The atlas' districts in menu order, each with the view its row flies to: target x, z, distance, and the camera's
// azimuth (0 looks north from the south) and polar angle, in degrees. head names the district's main place, whose label
// wins over all others.

export const DISTRICTS = {
  lunacent: { title: 'Lunacent', head: 'Lunacent', view: { tx: 2300, tz: -2000, dist: 4200, az: -3, pol: 70 } },
  kaguya: { title: 'Starport Kaguya', head: 'Starport Kaguya', view: { tx: 1800, tz: 3500, dist: 6500, az: 15, pol: 68 } },
  tranquility: { title: 'Tranquility Home', head: 'Tranquility Home', view: { tx: -4500, tz: 5600, dist: 6500, az: -20, pol: 68 } },
  docklands: { title: 'The Docklands', head: 'The Docklands', view: { tx: -5800, tz: -1500, dist: 7000, az: -30, pol: 66 } },
  melange: { title: 'Melange Fields', head: 'Melange Mining', view: { tx: 5600, tz: -9000, dist: 7000, az: 0, pol: 64 } },
  outskirts: { title: 'Beyond Heinlein', view: { tx: 0, tz: 0, dist: 40000, az: 0, pol: 50 } },
};

// The light modes. sun: the low sunrise. earth: lunar night under a nearly full Earth.

export const LIGHTS = ['sun', 'earth'];

// Melange's scraped fields as fan sectors: center x, z, inner and outer radius, start and end bearing in degrees
// clockwise from north. The ground paints them dark with the harvesters' concentric strokes. Shapes INVENTED after
// the art in Worlds of Android.

const fan = (x, z, r0, r1, arcs) => arcs.map(([a0, a1]) => ({ x, z, r0, r1, a0, a1 }));
export const FIELDS = [
  ...fan(6125, -9625, 800, 3400, [[-40, 20], [25, 75], [80, 130]]),
  ...fan(7800, 7250, 600, 3000, [[100, 140], [146, 186], [192, 232], [262, 300], [306, 344]]),
];

// The launch track's line, breech to muzzle. The ground grades a flat bed along it. INVENTED.

export const TRACK = { from: [4600, -10400], to: [-3600, -11500] };
