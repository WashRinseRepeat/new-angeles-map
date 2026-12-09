// Computes the land's mesh heights and the forest's crowns off the main thread (land.js), from what terrain.js posts:
// the heightmap, the city's outlines and highways, and relief.js's data. It posts back { mesh, forest } and ends.

import { channelOf, reliefOf, wetOf } from '../../../engine/reliefcore.js';
import { forestCrowns, landField, meshHeights } from './land.js';

const run = it => { let r; while (!(r = it.next()).done); return r.value; };

onmessage = ({ data: { hm, city, relief: { relief, wet, lakes, river } } }) => {
  const { channel } = channelOf(wetOf(wet), lakes, river);
  const land = landField(hm, city, { on: !!relief, reliefAt: reliefOf(relief), channel });
  const mesh = run(meshHeights(land)), forest = run(forestCrowns(land));
  postMessage({ mesh, forest }, [mesh.pos.buffer, mesh.elev.buffer, forest.buffer]);
};
