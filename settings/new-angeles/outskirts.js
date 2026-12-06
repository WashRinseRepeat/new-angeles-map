// Land past the districts, traced from the canon map (SotB p.151) in its pixels.
// Outskirts build as city with no streets, stations or labels: rows of small plots along thin lanes.
// The forest is the dense Andes canopy beyond them.

import { MAP } from './map.js';

const world = ([u, v]) => [(u - MAP.cx) * MAP.scale, (v - MAP.cy) * MAP.scale];

// The suburbs fill the wedge between Laguna Velasco, La Costa and Guayaquil, up to the forest line.
// Its lanes run along the wedge, from the Laguna Velasco corner toward Guayaquil. Within 350 m of Laguna Velasco
// the plots grow wider and the houses better (posh), so the rich district fades into the sprawl.

const SUBURBS = [[732, 1006], [760, 1000], [790, 975], [845, 985], [917, 1018], [970, 1045], [1033, 1076], [1100, 1118],
  [1000, 1128], [900, 1138], [830, 1145], [820, 1110], [800, 1090], [770, 1062], [745, 1040]];

export const FOREST = [[745, 780], [775, 850], [792, 920], [790, 975], [845, 985], [917, 1018], [970, 1045], [1033, 1076],
  [1100, 1118], [1180, 1113], [1262, 1108], [1262, 1000], [1170, 975], [1105, 939], [1011, 845], [1003, 760], [900, 700],
  [800, 690]].map(world);

export function addOutskirts(city) {
  const [ax, az] = world([760, 1000]), [bx, bz] = world([1100, 1118]);
  city.outskirts = [{ id: 'ec-suburbs', poly: SUBURBS.map(world), a: -Math.atan2(bz - az, bx - ax), posh: { id: 'laguna-velasco', reach: 350 } }];
}
