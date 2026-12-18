// Land past the districts, traced from the canon map (SotB p.151) in its pixels.
// Outskirts build as city with no streets, stations or labels: rows of plots along thin lanes.
// The forest is the dense Andes canopy beyond them.

import { MAP } from './map.js';

const world = ([u, v]) => [(u - MAP.cx) * MAP.scale, (v - MAP.cy) * MAP.scale];

// The suburbs fill the wedge between Laguna Velasco, La Costa and Guayaquil, up to the forest line.
// Its lanes run along the wedge, from the Laguna Velasco corner toward Guayaquil. Within 350 m of Laguna Velasco
// the plots grow wider and the houses better (posh), so the rich district fades into the sprawl. Toward Guayaquil the
// sprawl grows up instead (urban): within 700 m walk-ups crowd in and rise, and Guayaquil's lots within 500 m of the
// suburbs build lower.

const SUBURBS = [[732, 1006], [760, 1000], [790, 975], [845, 985], [917, 1018], [970, 1045], [1033, 1076], [1100, 1118],
  [1000, 1128], [900, 1138], [830, 1145], [820, 1110], [800, 1090], [770, 1062], [745, 1040]];

// The agriplexes fill the green band north of Esmeraldas, between the coast and Chakana. Their farm tracks run
// along the coast. Plots start at four times a suburb's size on suburb-width tracks,
// then finer passes fill the ground left over. Bare ground shows crop rows. Within 600 m of a district (fade) the
// city's lots thin out and build lower, and walk-ups mix into the fields, so the city steps down to them.

const AGRIPLEX = [[300, 8], [520, 12], [500, 60], [505, 150], [520, 240], [480, 330], [440, 336], [380, 335], [320, 340],
  [260, 336], [210, 340], [185, 345], [208, 300], [230, 250], [248, 200], [262, 150], [275, 100], [285, 60]];

export const FOREST = [[745, 780], [775, 850], [792, 920], [790, 975], [845, 985], [917, 1018], [970, 1045], [1033, 1076],
  [1100, 1118], [1180, 1113], [1262, 1108], [1262, 1000], [1170, 975], [1105, 939], [1011, 845], [1003, 760], [900, 700],
  [800, 690]].map(world);

export function addOutskirts(city) {
  const [ax, az] = world([760, 1000]), [bx, bz] = world([1100, 1118]);
  const [cx, cz] = world([300, 8]), [dx, dz] = world([185, 345]);
  city.outskirts = [
    { id: 'ec-suburbs', poly: SUBURBS.map(world), a: -Math.atan2(bz - az, bx - ax), posh: { id: 'laguna-velasco', reach: 350 },
      urban: { id: 'guayaquil', reach: 700, inner: 500 } },
    { id: 'ec-agriplex', poly: AGRIPLEX.map(world), a: -Math.atan2(dz - cz, dx - cx), fade: 600, grain: 4, refill: [2, 1, .5], lane: 1, ground: 'crops', tall: 'ec_agritower', tallShare: .07 },
  ];
}
