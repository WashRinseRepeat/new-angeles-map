// Runs the kit's jobs (work() in shape.js) away from the page. raw goes back with the answer for another use.

import { work } from './shape.js';

const buffers = o => (ArrayBuffer.isView(o) ? [o.buffer] : o && typeof o === 'object' ? Object.values(o).flatMap(buffers) : []);
onmessage = async ({ data: { id, ...job } }) => {
  try {
    const out = await work(job);
    postMessage({ id, out, raw: job.raw.buffer }, [...buffers(out), job.raw.buffer]);
  } catch (e) { postMessage({ id, fail: String(e) }); }
};
