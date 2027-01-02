// The canon map trace and the world share one transform. A map pixel [u, v] lands at
// ((u - cx) * scale, (v - cy) * scale) world metres. gen/gen.ts reads it too, so city.json and the engine agree.

export const MAP = { cx: 680, cy: 390, scale: 7.2 };

// The Beanstalk's foot stands at the map pixel ROOT, FOOT metres up. START is the opening view. The city, the map and the
// loading screen (engine/rise.js) read them here. After a change run gen/bake-rise.mjs, which also checks ROOT and FOOT.

export const ROOT = [860, 115], FOOT = 234.9;
const WIDE = { fov: 45, position: [1786.1, 1323.5, -3137.9], target: [478.4, 250.9, -1369.8] };

// An upright screen is too narrow for the Beanstalk in the wide view, so it opens on the Beanstalk itself. The bake has the
// wide view only. It also holds what this one shows, because it looks over the same part of the city.

const TALL = { fov: 45, position: [2681.6, 850, -2780], target: [55.9, 255.2, -1264] };
export const START = globalThis.innerWidth < globalThis.innerHeight * .8 ? TALL : WIDE;
