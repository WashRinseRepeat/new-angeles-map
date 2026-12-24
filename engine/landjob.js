// Runs the land's long calculations in workers, so the page goes on building the city meanwhile. A job starts with the
// page's first modules, before the city file is in: 'ground' lays the ground map's grid and the retaining walls
// (groundmesh.js), 'land' the hills and the country round the town (land.js). Each worker loads the engine modules it
// needs itself, for the same pack and URL, and takes the city file's bytes from the page.
//
// The first frame waits for every promise in READY.

import { PACK_ID, SETTING, WORKER } from './setting.js';

export const READY = [];
const JOBS = WORKER ? [] : [SETTING.look.groundMap && 'ground', SETTING.terrain?.endsWith('engine/hills.js') && 'land'].filter(Boolean);
const workers = Object.fromEntries(JOBS.map(job => {
  const ask = new URLSearchParams(location.search);
  ask.set('setting', PACK_ID); ask.set('job', job);
  let w;
  const done = new Promise((ok, no) => {
    try {
      w = new Worker(new URL(`./land.worker.js?${ask}`, import.meta.url), { type: 'module' });
      w.onmessage = e => ok(e.data);
      w.onerror = w.onmessageerror = e => { e.preventDefault?.(); no(new Error(e.message || 'the worker did not load')); };
    } catch (e) { no(e); }
  });
  done.catch(() => {}).finally(() => w?.terminate());
  return [job, { done, post: (name, v) => w?.postMessage([name, v]) }];
}));
export const giveCity = bytes => { for (const w of Object.values(workers)) w.post('city', bytes); };

// work(job, input, here) resolves to the job's result. Where the worker fails, here(input) does the job on the page.

export function work(job, input, here) {
  workers[job]?.post('input', input);
  return (workers[job]?.done ?? Promise.reject(new Error('no worker'))).catch(e => {
    console.warn(`${job}: worked out on the page, because ${e.message}`);
    return here(input);
  });
}
