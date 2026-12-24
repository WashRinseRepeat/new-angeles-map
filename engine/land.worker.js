// Works out one job of the land for landjob.js, which names it in ?job=. The engine modules load once onmessage
// is set, because core.js waits for the city's bytes.

import './wakecanvas.js';

const mail = {}, due = name => new Promise(ok => { mail[name] = ok; });
self.cityBytes = due('city');
const input = due('input');
onmessage = ({ data: [name, v] }) => mail[name](v);

const JOBS = { ground: async () => (await import('./groundmesh.js')).groundMesh, land: async () => (await import('./land.js')).land };

// Every typed array moves to the page instead of being copied.

const buffers = (v, out = new Set()) => {
  if (ArrayBuffer.isView(v)) out.add(v.buffer);
  else if (v && typeof v === 'object') for (const o of Object.values(v)) buffers(o, out);
  return out;
};
JOBS[new URLSearchParams(location.search).get('job')]().then(run => run(input)).then(out => postMessage(out, [...buffers(out)]))
  .catch(e => setTimeout(() => { throw e; }));
