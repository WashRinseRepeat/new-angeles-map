// Heinlein's plan: where each place stands, which district it belongs to, and how the districts are framed. Each
// place keeps its direction from its neighbors on the colony map in Shadow of the Beanstalk (p. 208), page up as north,
// with the ground between them cut to about half. Meters, x east, z south. Sizes, distances, the launch track and the
// Haas-Bioroid site are INVENTED. See HEINLEIN.md.
//
// The placement data is in plan.json, which the planner (tools/heinlein) edits. This file loads it. The rest of the code
// imports PLAN, SITES, RELIEF and TRACK from here.

const load = () => fetch(new URL('./plan.json', import.meta.url), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`status ${r.status}`); return r.json(); });

// A browser keeps a module that failed, so a dropped request gets a second try.

export const PLAN = await load().catch(() => new Promise(ok => setTimeout(ok, 800)).then(load)).catch(e => { throw new Error(`plan.json: ${e.message}`); });

// Each site: center x and z, the radius of ground it claims, and its district. glow scales a site's light from far off
// (1 as built), so Lunacent leads the colony. near keeps a site whole that many times farther than the others
// (SIGHT in colony.js), so the home view shows Lunacent and the arena in full, and the launch track's
// breech stays whole 4 km from its site's center. cast: false keeps a site's own long shadows off its ground.
// pad: false leaves the relief under a site as it is.
// The sites beyond Heinlein (district outskirts) are far away in the books; here they stand on the outskirts.
// Placement INVENTED.

export const SITES = PLAN.sites;

// Relief: hills with a flat top (x, z, height, radius, flat top radius, east-west stretch) and
// craters (x, z, radius, depth). Mons Wolff stands on a peak, Lovell on a rise, Agarum on a low headland, and
// L'Hotel Tycho on the north rim of its crater. basins are massive craters with a raised rim and terraced walls (x, z,
// radius, depth, rim height, height of the central peak over the floor). Lovell's hill stands on the rim of the largest. massifs are soft
// hills with no site on them (x, z, height, half width east-west and north-south, worn above 1 for deeper gullies and a softer foot). A low sun throws a shadow 12 times a
// height to the west, so each stands where that shadow misses the places. INVENTED.

export const RELIEF = PLAN.relief;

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

// Melange's scraped fields as fan sectors round their sites: center x, z, inner and outer radius, start and end bearing in degrees
// clockwise from north. The ground paints them dark with the harvesters' concentric strokes. Shapes INVENTED after
// the art in Worlds of Android.

const fan = ({ x, z }, r0, r1, arcs) => arcs.map(([a0, a1]) => ({ x, z, r0, r1, a0, a1 }));
export const FIELDS = [
  ...fan(SITES.melange, 800, 3400, [[-40, 20], [25, 75], [80, 130]]),
  ...fan(SITES['melange-se'], 600, 3000, [[100, 140], [146, 186], [192, 232], [262, 300], [306, 344]]),
];

// The launch track's line, breech to muzzle. The ground grades a flat bed along it. INVENTED.

export const TRACK = PLAN.track;
