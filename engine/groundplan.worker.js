// Paints the ground map's two plans (groundplan.js) off the main thread.

import './wakecanvas.js';
import { paintPlan } from './groundplan.js';

onmessage = ({ data: job }) => {
  const out = job.px.map(px => paintPlan(job.from, px));
  postMessage(out, out.map(p => p.data.buffer));
};
