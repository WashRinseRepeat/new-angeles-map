// The New Angeles setting pack. It holds the city of Android: Netrunner at night, round the Beanstalk space elevator.
// The engine reads every value that belongs to the setting from this object. SETTINGS.md describes the fields.
// Paths under data are relative to the map root. Every other path is relative to this folder.

import { MAP, ROOT, START } from './map.js';
import { BDC, CORES, QUARTER_STYLES, RUT, STYLES } from './styles.js';
import { stationKits } from './stations.js';
import { LABELS, moves } from './moves.js';
import { joinIsle } from './isle.js';
import { addOutskirts } from './outskirts.js';
import { cityGround } from './ground.js';

// K turns sizes tuned at 3.6 m per map px into the current scale.

const K = MAP.scale / 3.6;
const ROOT_AT = [(ROOT[0] - MAP.cx) * MAP.scale, (ROOT[1] - MAP.cy) * MAP.scale];

export default {
  id: 'new-angeles',
  name: 'New Angeles',

  // Saved choices (tuning, quality, the welcome card, audio positions) use this prefix in localStorage.

  storage: 'na',
  data: { city: 'city.json', streets: 'blend', seats: 'places.json', summaries: 'districts.json', fill: 'fill.bin', net: 'net.json', build: 'build.json' },

  // A Nihongai main street runs on into the tunnel under Jinteki's island. The suburbs past La Costa join as outskirts.

  editCity: async city => { joinIsle(city); addOutskirts(city); await cityGround(city); },

  // The music player lists these loops from the ride audio folder, in groups. The first is the theme, which Auto
  // plays on the map.

  music: [
    ['New Angeles', [['theme', 'New Angeles Theme']]],
    ['Maglev lines', [['city-loop', 'City Loop'], ['guayaquil-loop', 'Guayaquil Loop'], ['guayaquil-line', 'Guayaquil Line'],
      ['esmeraldas-line', 'Esmeraldas'], ['la-costa-line', 'La Costa'], ['beanstalk-line', 'Beanstalk Line']]],
    ['The Beanstalk', [['beanstalk-ride', 'The Climb'], ['midway-station', 'Midway Station'], ['castle-station', 'The Castle'], ['moon-flight', 'The Crossing'], ['moon-colony', 'Heinlein'], ['moon-tubelev', 'Tube-lev Loop'], ['moon-ride-2', 'Melange Loop'], ['moon-ride-3', 'Starport Line']]],
  ].flatMap(([group, tracks]) => tracks.map(([file, name]) => ({ file, name, group }))),
  map: MAP,

  // ---------- the central landmark, the Beanstalk, rising from the Root in Chakana ----------
  // city.json's root gives its position. radius keeps the plaza clear of lots. top is the pin height until the
  // landmark module returns its own. boost lifts towers near it by 1 + k * exp(-d / r). Highway ends within
  // highwayReach stay up, because they meet the road terminals. fade is the box an audio-tour gaze thins out.

  centre: {
    district: 'chakana', radius: 150, top: 190, pinLift: 30, boost: { k: .6, r: 450 }, highwayReach: 260,
    glow: [.2, .8, 1.2], module: 'landmarks/beanstalk.js', lore: 'The Beanstalk',
    fade: { y: 200, edge: 30, half: [90, 200, 90] },
    place: { slug: 'new-angeles', title: 'The Beanstalk', district: 'Chakana', type: 'Landmark · space elevator',
      summary: 'The space elevator at the heart of New Angeles. It rises from the Root and the Plaza del Cielo in Chakana.', color: [.6, 1.8, 2.6] },
  },

  // The terrain module replaces the flat ground, the slab and the sea. Its cloud decks sit at 720–1080 m.

  terrain: 'landmarks/terrain.js',

  // ---------- scale ----------
  // The start view looks south-west over Chakana from about 1.3 km up, and on an upright screen at the Beanstalk (map.js).
  // The audio tours' wide shot uses it too.
  // maxPolar is a share of pi. tourDistance is the zoom limit while an audio-tour move plays. edit is the first
  // top-down view in GM edit mode, over the crew's haunts in Base de Cayambe. The start target sits on the smoothed
  // ground, where the map's orbit keeps it.

  camera: {
    ...START, near: 3, far: 24000,
    maxPolar: .46, minDistance: 20, maxDistance: 8400, tourDistance: 32000, groundReach: 16000,
    edit: { position: [-400, 1000, -20], target: [-400, 0, -120] },
  },

  // detail is the prop range in metres per quality level. tile is the culling tile side. labels gives the ranges
  // past which place, landmark and quarter labels fade, tuned at 3.6 m per px, and the label heights. layerTop
  // is where the all layer clips, above the tallest tower. Fog grows by near and far metres per metre the camera
  // pulls back past from. reach widens landmark reaches, which were tuned at 3.6 m per map px.

  scale: {
    detail: { ultra: 1400, high: 1400, medium: 1000, low: 650 }, tile: 1600, layerTop: 600,
    labels: { place: 2200 * K, landmark: 1600 * K, quarter: 3000 * K, districtY: 160, quarterY: 70, landmarkY: 80, pinLift: 14 },
    // Haze stays thicker as the camera pulls back, so the high Andes (landmarks/land.js) read as mountains beside the 2x city.
    fogZoom: { from: 800, near: .6, far: 1.2 },
    traffic: { ground: 1300, sky: 1900, highwayNear: 700 }, reach: K,
  },

  // ---------- look ----------
  // fog is the fog and sky colour. fogStart is the fog before the first frame and fogBase the close-view fog the
  // tuning panel starts from. hemi is [sky, ground, intensity] and moon [colour, intensity, position]. bloom is
  // [strength, radius, threshold]. flicker sets the beacon beat (Hz), the share of each beat a beacon is on,
  // the dim level of an off light, and the threshold of the broken-neon stutter. searchlight is the default
  // searchlight colour. tune holds the tuning panel's defaults, which apply before the first frame.

  look: {
    fog: 0x142036, fogStart: [400, 3800], fogBase: { near: 850, far: 3900 }, mist: .32,
    hemi: [0x7f9cc8, 0x1a1410, 1.5], moon: [0x8899cc, .7, [300, 800, 200]], bloom: [.45, .35, 1.0],
    // bays: how deep broad bays bend the outer edge, in edge widths, and each district's share. The fringes get the
    // full depth; the dense districts by the mountains keep most of their ground (rest).
    bays: { depth: 3.2, rest: .2, chakana: 1, 'ec-agriplex': 1, 'ec-suburbs': 1, guayaquil: 1 },
    edge: 140, flicker: { beat: .8, on: .15, dim: .06, stutter: -1.2 }, searchlight: [1, .92, .72], cardColor: [.6, 1.8, 2.6],
    ground: { outer: 0x0c140f, streets: [.048, .05, .058], plaza: [.03, .035, .045], blocks: [0x24262d, 0x121317],
      parks: [0x18261a, 0x0a140b], slab: 0x0d1118, sea: 0x06101e },
    tune: { exposure: 1, sky: 1.6, moon: 1.1, windows: 1.45, edges: .6, neon: 1.25, glows: 1.5, pools: .7,
      bloomStrength: .65, bloomThreshold: .65, bloomRadius: .2, fogNear: 500, fogFar: 3400, mist: .7, mistBase: 16 },
  },

  // ---------- district styles ----------
  // axis holds the two ends of the style axis, Base de Cayambe (st.w 0) and Rutherford (st.w 1). tierAlias
  // maps the short tier keys kit files use to district ids. blend is the default border blend in metres.
  // helpers adds names to H for the pack's own kits.

  styles: {
    axis: [BDC, RUT], styles: STYLES, quarters: QUARTER_STYLES, cores: CORES, blend: 230,
    tierAlias: { bdc: 'base-de-cayambe', rut: 'rutherford' }, helpers: { BDC, RUT },
  },

  // ---------- kit families ----------
  // families load in order, then the districts, then the finds. A district family's tiers replace the
  // district's placeholder tiers. Each find family has a card file at content/<family>.json. private families
  // hold campaign places, so the public copy leaves them out. smallLots go to lots under 16 m in a style that
  // is the given object. greenEdge names the kit that dresses each green's outline.

  kits: {
    families: ['industry', 'nature', 'heavy', 'chakana', 'favela', 'rutherford', 'mercado', 'akeidito'],
    districts: ['esmeraldas', 'nihongai', 'manta', 'laguna-velasco', 'rabotgorod', 'la-costa', 'quinde', 'guayaquil'],
    finds: ['finds-broadcast', 'finds-downtown', 'finds-base', 'finds-spread', 'finds-east', 'finds-south', 'golden-spire', 'fusion', 'cruise', 'agriplex', 'eggs', 'finds-story',
      'lv-bomboli', 'rut-citadel', 'nihon-myojo', 'bdc-saintmary', 'chakana-asylum', 'gye-old', 'esm-apogee', 'rab-stalingrad', 'qui-east', 'gye-west'],
    private: ['finds-story'],
    greenEdge: 'lc_plotedge',
    smallLots: { style: BDC, kits: ['shacks', 'shacks', 'shophouse', 'shophouse', 'bodega', 'bodega', 'walkup', 'walkup', 'boxhomes', 'boxhomes', 'noodles', 'taller', 'chapel'] },

    // Land-use zones group a kit family into patches of smooth noise instead of scattering it.

    landUse: ({ vnoise }) => [
      { fam: 'industry', test: (x, z, w) => w < .6 && vnoise(x / 420 / K + 11, z / 420 / K + 5) > .64 },
      { fam: 'nature', test: (x, z) => vnoise(x / 260 / K + 3, z / 260 / K + 9) > .74 },
    ],

    // Block zones, in the order they pick blocks. Each district zone takes up to 16 K² of its own blocks. Chakana
    // kits reach every corner of the district, and the ring rank fills the Root side first when the slider is
    // low. Industry spreads over Base de Cayambe and the border, and a 120 m gap keeps one patch from taking
    // every site. Mega-housing fills whole blocks in Base de Cayambe and Chakana, and a maglev may tunnel through one,
    // but not southwest of the Root within 500 m, where the tower would hide the Root from the Southwest Line.
    // Caps were set at 3.6 m per map px and grow with the area (K²). Zone noise follows the map (K), so patches keep
    // their canon spots.

    blockZones: Z => [
      ...Z.districts.filter(d => d.id !== 'chakana').map(d => { const z = Z.districtZone(d); return { ...z, cap: () => z.cap() * K * K }; }),
      { zone: 'chakana', cap: () => 160 * K * K * Z.tune.chakana, gap: 0, minSide: 30, test: Z.inCentre, rank: Z.ringRank },
      { zone: 'industry', cap: () => 30 * K * K * Z.tune.industry, gap: 120,
        test: (b, blend) => Z.allows(b, 'industry', blend) && Z.vnoise(b.cx / 420 / K + 11, b.cz / 420 / K + 5) > .45,
        rank: b => Z.vnoise(b.cx / 420 / K + 11, b.cz / 420 / K + 5) + .3 * Z.vnoise(b.cx / 90 + 3, b.cz / 90 + 8) },
      { zone: 'housing', cap: () => 10 * K * K * Z.tune.mega, gap: 240, builders: [Z.megaHousing], tunnel: true,
        test: (b, blend) => Z.allows(b, 'housing', blend) && !(b.cross.length && b.cx < ROOT_AT[0] && b.cz > ROOT_AT[1] + 100 && Math.hypot(b.cx - ROOT_AT[0], b.cz - ROOT_AT[1]) < 500),
        rank: b => Z.vnoise(b.cx / 350 / K + 41, b.cz / 350 / K + 17) },
    ],

    // Starting values for the engine's city dials in the tuning panel. small 1.25 lifts the default 0.8 small-kit
    // share to 1, so every small lot in a district with its own tiers builds a district kit.

    tune: { cores: 1.1, skew: 1, needles: .02, needleTop: 300, shapes: 4.3, small: 1.25 },

    // City dials. The first build uses each row's default. A row is [key, name, min, max, step, default, info, group],
    // and group is a tuning panel tab, Lots unless named.

    cityTune: [
      ['height', 'Building height', .4, 2, .05, 1.5, 'Scales every building height. It lifts the whole city evenly and adds no contrast.', 'Skyline'],
      ['fill', 'Built lots', .3, 1.15, .01, 1.15, 'Share of lots that get a building. The rest become yards.'],
      ['mega', 'Mega-housing blocks', 0, 3, .1, 3, 'How many whole-block mega-housing complexes Base de Cayambe and Chakana get.', 'Skyline'],
      ['industry', 'Industry blocks', 0, 3, .1, 1, 'How many whole blocks the industry zone takes.'],
      ['chakana', 'Chakana Root blocks', 0, 3, .1, 1, 'How many Chakana Root block kits ring the centre.'],
      ['lights', 'Street light density', .3, 3, .05, .9, 'How close the street lamps stand. Higher puts them closer together.'],
    ],
  },

  // ---------- transport ----------
  // Highways carry one car per every metres at speed plus up to spread m/s, in the colours of the two directions.
  // cars and hover give each vehicle's boxes as [w, h, l, x, y, z, rgb]. Hover cars take share of the main and
  // major street slots and fly in lanes at y metres, the second direction climb metres higher.

  transport: {
    highway: { every: 6, speed: 30, spread: 15, colours: [[1.6, .45, .08], [1.3, 1.1, .8]] },

    // Street cars are dim bodies with small head and tail lights.

    cars: {
      parts: [[1.8, .7, 4.2, 0, .55, 0, [.07, .07, .08]], [1.5, .5, 2.2, 0, 1.15, -.3, [.05, .05, .06]],
        [.38, .2, .08, -.6, .65, 2.12, [1.5, 1.4, 1.2]], [.38, .2, .08, .6, .65, 2.12, [1.5, 1.4, 1.2]],
        [.4, .16, .08, -.65, .7, -2.12, [1.3, .05, .03]], [.4, .16, .08, .65, .7, -2.12, [1.3, .05, .03]]],
    },

    // Hovercars: a flat wide body, a cyan underglow and red and green wingtip lights.

    hover: {
      share: .25, y: { main: 120, major: 80 }, climb: 20,
      parts: [[3, .6, 5, 0, 0, 0, [.06, .07, .09]], [1.6, .5, 2.2, 0, .5, -.4, [.04, .05, .07]],
        [2.4, .08, 4, 0, -.34, 0, [.3, 1.4, 1.8]], [.3, .2, .3, -1.6, 0, 0, [1.6, .1, .08]],
        [.3, .2, .3, 1.6, 0, 0, [.1, 1.6, .3]], [1.2, .15, .08, 0, .05, 2.5, [1.4, 1.4, 1.5]]],
    },

    // The maglev loop's deck runs from height[0] at style weight 0 to height[1] at 1. Spurs run from the centre at
    // spur[0] down to spur[1]. Lines and rings run at 26 m. A spur is a Beanstalk line. It starts at the centre
    // station, in metres from its end, and plays centreMusic. house marks a station that its landmark houses. stops
    // are hand-placed stations in map px. Each snaps to a route within 150 m, and double track gets one on each
    // guideway. A spur takes only the stops spurStops lists for it. A district without stops gets one station where a
    // route runs deepest inside it, dressed by its kit in stations.js. A stop's dwell, in seconds, holds trains there
    // longer. hall is the Beanstalk station below the Root. Its at is the Root centre in map px, y the platform deck
    // in world metres and r the plan radius of the level deck. The loops ramp down to it, and a loop stop inside it
    // stands on the deck. wall is the radius of the hall's own wall, where the tunnels end.

    maglev: {
      height: [16, 64], spur: [40, 22], line: 26, ring: 26, loopName: 'City Loop',
      spurNames: ['Beanstalk Southwest Line'], spurStops: [['Oldtown', 'Levy University', 'Haas Central', 'Oak Lane']],
      centreStation: { id: 'chakana', name: 'The Beanstalk', in: 38, house: true }, centreMusic: 'beanstalk-line', defaultStation: 'chakana',
      stations: stationKits,
      hall: { at: ROOT, y: -14, r: 260, wall: 100 },
      stops: [
        { id: 'chakana', name: 'The Beanstalk', at: [852.9, 122.1], dwell: 8 },
        { id: 'base-de-cayambe', name: 'Base de Cayambe', at: [759.4, 311.1] },
        { id: 'laguna-velasco', name: 'Laguna Velasco', at: [644.7, 859.2] },
        { id: 'guayaquil', name: 'Nuevo Guayaquil', at: [965.3, 1512.8] },
        { id: 'guayaquil', name: 'Florine Ojeda Bank', at: [1205.8, 1519.2] },
        { id: 'guayaquil', name: 'Antiguo Guayaquil', at: [958.4, 1222] },
        { id: 'esmeraldas', name: 'The Malecón', at: [187.3, 414.9] },
        { id: 'la-costa', name: 'Machalilla Park', at: [667.1, 1257.8] },
        { id: 'manta', name: 'Haas Central', at: [499, 1091.9] },
        { id: 'manta', name: 'Manta', at: [419.8, 864.7] },
        { id: 'rutherford', name: 'Rutherford', at: [530.9, 657.7] },
        { id: 'rabotgorod', name: 'Rabotgorod', at: [656.6, 1035.2], auto: true },
        { id: 'la-costa', name: 'La Costa', at: [721.8, 1156.5], auto: true },
        { id: 'quinde', name: 'Quinde', at: [773.2, 1354.4] },
        { id: 'chakana', name: 'Chakana', at: [725.6, 147.6] },
        { id: 'nihongai', name: 'Nihongai', at: [401.2, 620.4] },
        { id: 'laguna-velasco', name: 'Oak Lane', at: [780.2, 858.7] },
        { id: 'base-de-cayambe', name: 'Centro Mercado', at: [530.2, 343.7] },
        { id: 'chakana', name: 'Hopper Park', at: [496.5, 39.2] },
        { id: 'guayaquil', name: 'Parque Industríal', at: [1234.7, 1155.1] },
        { id: 'esmeraldas', name: 'Esmeraldas', at: [408.8, 389], auto: true },
        { id: 'nihongai', name: 'Jinteki Central', at: [302, 685.3] },
        { id: 'rutherford', name: 'Rutherford North', at: [578.5, 559.6] },
        { id: 'agriplex', name: 'Agriplex de Borbon', at: [339, 210.1] },
        { id: 'rutherford', name: 'Rutherford East', at: [657, 642.6] },
        { id: 'base-de-cayambe', name: 'Barrio Nueve', at: [717.5, 418.2] },
        { id: 'base-de-cayambe', name: 'Oldtown', at: [629.1, 319.2] },
        { id: 'laguna-velasco', name: 'Levy University', at: [521, 811.1] },
      ],

      // Ride tours name the stations they pass, each optionally on a given route. music is the track key. The
      // Southwest Line tour rides the line out its stem, round its balloon and home.

      tours: [
        { name: 'Beanstalk Southwest Line', music: 'beanstalk-line', via: [['The Beanstalk', 'Beanstalk Southwest Line'],
          ['Haas Central', 'Beanstalk Southwest Line'], ['Oak Lane', 'Beanstalk Southwest Line'], ['The Beanstalk', 'Beanstalk Southwest Line']] },
      ],

      // The train map is a schematic on a grid. x runs east and y runs south. A station is [x, y, label side]. A bend
      // is a named grid point that no train stops at. A path entry with a leading | runs straight first, then diagonal.
      // side is the side of its direction of travel that a line takes on shared track, so each shared run keeps one
      // order. Landmarks stand on the side of the track they stand on in the city.

      schematic: {
        stations: {
          'Hopper Park': [2, 0, 'n'], 'The Beanstalk': [10, 2, 'e'], 'Chakana': [6, 2, 'n'],
          'The Malecón': [-3, 7, 'w'], 'Esmeraldas': [1, 5, 'n'], 'Centro Mercado': [2, 5, 'se'], 'Base de Cayambe': [12, 5, 'e'],
          'Nihongai': [0, 9, 'w'], 'Rutherford': [4, 9, 's'], 'Manta': [0, 12, 'e'], 'Laguna Velasco': [6, 13, 'e'],
          'Oak Lane': [10, 14, 'e'], 'Rabotgorod': [6, 15, 'e'], 'Haas Central': [0, 17, 'w'], 'La Costa': [8, 19, 's'],
          'Antiguo Guayaquil': [12, 19, 'n'], 'Parque Industríal': [15, 20, 'e'], 'Machalilla Park': [3, 20, 'sw'],
          'Quinde': [8, 23, 's'], 'Nuevo Guayaquil': [12, 23, 'se'], 'Florine Ojeda Bank': [15, 23, 'e'],
          'Agriplex de Borbon': [-3, 3, 'w'], 'Jinteki Central': [-3, 11, 'w'], 'Rutherford North': [8, 7, 'e'],
          'Rutherford East': [12, 9, 'e'], 'Barrio Nueve': [6, 6, 'w'], 'Oldtown': [8, 5, 'w'], 'Levy University': [3, 14, 'w'],
        },
        bends: { J: [8, 9], R: [6, 9], H: [-3, 0], E: [0, 5], C: [6, 19], P: [15, 19] },
        lines: {
          'Grand Loop': { color: '#f2b632', side: 1, path: ['The Beanstalk', 'Base de Cayambe', '|Rutherford North', 'Laguna Velasco',
            'Rabotgorod', 'C', 'La Costa', 'Antiguo Guayaquil', 'Florine Ojeda Bank', 'Nuevo Guayaquil', 'Quinde', '|Machalilla Park',
            'Haas Central', 'Jinteki Central', 'The Malecón', 'Agriplex de Borbon', 'H', 'Hopper Park', '|The Beanstalk'] },
          'City Loop': { color: '#4fc3f7', side: 1, path: ['Chakana', 'Barrio Nueve', 'R', 'Rutherford', 'Nihongai', 'E', 'Esmeraldas', 'Centro Mercado', 'Chakana'] },
          'Center Loop': { color: '#ef6b6b', side: 1, path: ['The Beanstalk', 'Chakana', '|Centro Mercado', '|Nihongai', 'Manta',
            'Haas Central', '|Oak Lane', 'Rutherford East', 'Base de Cayambe', 'The Beanstalk'] },
          'Beanstalk Southwest Line': { color: '#7bd389', side: -1, path: ['The Beanstalk', 'Oldtown', 'J', 'Levy University', 'Haas Central', '|Oak Lane', '|J'] },
          'Guayaquil Loop': { color: '#c17be0', side: 1, path: ['Nuevo Guayaquil', 'Florine Ojeda Bank', 'Parque Industríal', 'P',
            'Antiguo Guayaquil', 'Nuevo Guayaquil'] },
        },
        landmarks: [
          { name: 'The Beanstalk', shape: 'beanstalk', at: [11.6, 1.3] },
          { name: 'NBN Headquarters', shape: 'nbn', at: [4.5, 8] },
          { name: 'Jinteki HQ', shape: 'jinteki', at: [-1.4, 8] },
          { name: 'Haas-Bioroid HQ', shape: 'haas', at: [-1, 19.3] },
          { name: 'Weyland HQ', shape: 'weyland', at: [10.8, 22.1] },
        ],
      },
    },
  },

  // ---------- audio guide ----------
  // Episodes are MP3s with cue files. Session podcasts live with their recap and show on the session's tour
  // card, not in the audio guide. moves and labels add the pack's camera moves. centreGaze lists the moves that
  // thin out what stands in front of the centre.

  audio: {
    episodes: [
      { id: 'e01-the-thread-to-the-sky', n: 1, title: 'The Thread to the Sky', route: 'The Root and Base de Cayambe', min: 8.7 },
      { id: 'e02-the-face-of-the-city', n: 2, title: 'The Face of the City', route: 'Rutherford and Akeidito', min: 8.5 },
    ],
    moves, labels: LABELS, centreGaze: ['gaze'],
  },

  // Card texts for districts and landmarks. Each find family adds content/<family>.json. site says the places have
  // pages and images on the archive site.

  cards: { districts: 'content/districts.json', landmarks: 'content/landmarks.json', site: true },

  // Optional layers below the city. The engine loads the module on first use and slides the clip plane to clip.

  layers: { undercity: { module: 'undercity.js', clip: -.5, mistBase: -30 } },

  // The Beanstalk tab: the ride up the tether to Midway Station and the Castle. See engine/offworld.js.

  offworld: { tab: 'Beanstalk', menu: 'beanstalk/menu.js', module: 'beanstalk/beanstalk.js', link: 'beanstalk' },
};
