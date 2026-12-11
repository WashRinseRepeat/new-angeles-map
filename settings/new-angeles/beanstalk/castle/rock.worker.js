// The rock's worker. It builds the shape (rock.gen.js) and then serves mesh chunks and the floodlight bake. Helper
// copies of this worker compute the base faces side by side.
//
//   in  { type: 'ping' }                               out { type: 'ping' }
//   in  { type: 'base', f, n }                         out { type: 'base', f, h, weather }
//   in  { type: 'build', n, stamps, base }             out { type: 'ready', ... }
//   in  { type: 'chunk', id, f, level, cx, cy }        out { type: 'chunk', id, pos, nor, a, b, sphere }
//   in  { type: 'bake', lamps }                        out { type: 'baked', ms, tiles }
//   in  { type: 'light', id, f, level, cx, cy }        out { type: 'light', id, b }
// The handler lives in rock.gen.js (server), so the main thread can run it where workers are not allowed.

import { server } from './rock.gen.js';

const handle = server((msg, move) => self.postMessage(msg, move));
self.onmessage = e => handle(e.data);
