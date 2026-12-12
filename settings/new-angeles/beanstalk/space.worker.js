// The space scene's helper worker. It computes the Moon's texels and the city's lights off the main thread, from
// space.gen.js, and answers space.js's offMain.
//
//   in  { id, type: 'moon', rays, S }   out { id, px, sea }
//   in  { id, type: 'city', url }       out { id, px, w, h }
// A message it cannot answer, such as a city render it cannot decode here, gets { id, failed }.

import { moonTexels, cityLightsData } from './space.gen.js';

self.onmessage = async ({ data: m }) => {
  try {
    if (m.type === 'moon') {
      const { px, sea } = moonTexels(m.rays, m.S);
      return self.postMessage({ id: m.id, px, sea }, [px.buffer, sea.buffer]);
    }
    if (m.type === 'city') {
      const img = await createImageBitmap(await (await fetch(m.url)).blob()), w = img.width, h = img.height;
      const g = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0);
      const px = g.getImageData(0, 0, w, h).data;
      cityLightsData(px, w, h);
      return self.postMessage({ id: m.id, px, w, h }, [px.buffer]);
    }
  } catch (e) {
    self.postMessage({ id: m.id, failed: String(e) });
  }
};
