// Fast builders for the kit's shapes (kit.js). The colony has 24 million vertices, so a shape here is only a recipe: its
// numbers, its paint and its later moves. Two workers make the arrays and merge them (shape.js). Code that reads a
// shape's attributes gets the same arrays from the page, so it stays correct but costs the page time.

import * as THREE from 'three';
import * as shape from './shape.js';

const _c = new THREE.Color(), attr = (a, size) => new THREE.BufferAttribute(a, size);

class Shape extends THREE.BufferGeometry {
  constructor(recipe = null) { super(); this.recipe = recipe; this.paint = null; this.moves = []; this.steps = 0; }
  get attributes() { if (this.recipe) this.make(); return this.made; }
  set attributes(a) { this.made = a; }
  make() {
    const { p, q } = shape.make(this.recipe), c = this.paint && Float32Array.from(this.paint), n = p.length / 3;
    shape.carry(p, q, this.moves, 0, this.steps);
    this.recipe = null;
    this.made.position = attr(p, 3);
    this.made.normal = attr(q, 3);
    if (c) { this.made.aLook = attr(shape.look(n, c), 4); this.made.color = attr(shape.dye(n, c), 3); }
  }
  move(...step) { this.moves.push(...step); this.steps++; }
  applyMatrix4(m) {
    if (!this.recipe || this.boundingSphere || this.boundingBox) return super.applyMatrix4(m);
    this.move(1, ...m.elements);
    return this;
  }
}

// A box: up lifts it before the matrix m turns it, and x, y, z moves it last.

const turned = m => (m ? [1, ...m.elements] : [0]);
export const box = (w, h, d, up, m, x, y, z) => new Shape([shape.BOX, w, h, d, up, x, y, z, ...turned(m)]);

// A drum round the y axis, top radius first, with its caps unless open. up, m, x, y and z as in box().

export const drum = (top, foot, h, seg, open, up, m, x, y, z) => new Shape([shape.DRUM, top, foot, h, seg, +!!open, up, x, y, z, ...turned(m)]);

// Balls of triangles, without uv.

export const ico = (r = 1, detail = 0) => new Shape([shape.BALL, 0, detail, r]), oct = (r = 1, detail = 0) => new Shape([shape.BALL, 1, detail, r]);

// Flat normals for loose triangles.

export function facet(g) {
  g.attributes.normal = attr(shape.facets(g.attributes.position.array), 3);
  return g;
}

// Any geometry as loose triangles, with only the attributes the kit reads.

const READ = ['position', 'normal', 'color', 'aLook'];
export function flat(g) {
  const out = new THREE.BufferGeometry(), idx = g.index.array, n = idx.length;
  for (const name of READ) {
    const from = g.attributes[name];
    if (!from) continue;
    const s = from.itemSize, a = from.array, b = a instanceof Float32Array ? shape.floats(n * s) : new a.constructor(n * s);
    for (let i = 0, j = 0; i < n; i++) for (let k = 0, q = idx[i] * s; k < s; k++) b[j++] = a[q + k];
    out.attributes[name] = new THREE.BufferAttribute(b, s, from.normalized);
  }
  return out;
}

export function shift(g, x, y, z) {
  if (g.recipe) g.move(0, x, y, z);
  else shape.shift(g.attributes.position.array, g.attributes.normal.array, x, y, z);
  g.boundingBox = g.boundingSphere = null;
}

// A shape's bounding sphere, round the middle of its box.

const bound = (g, { min, max, center: c, radius }) => {
  g.boundingBox = new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max));
  return g.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.x, c.y, c.z), radius);
};
export const sphere = g => bound(g, shape.bounds(g.attributes.position.array));

// Paints a shape in one color and one look. A color it already has stays.

const HEX = new Map();
export function paint(g, color, win, glow, gloss, kind) {
  let rgb = HEX.get(color);
  if (!rgb) { _c.set(color); rgb = [_c.r, _c.g, _c.b]; if (typeof color === 'number') HEX.set(color, rgb); }
  if (g.recipe) { g.paint = [...g.paint?.slice(0, 3) ?? rgb, win, glow, gloss, kind]; return; }
  const n = g.attributes.position.count, c = [...rgb, win, glow, gloss, kind];
  g.attributes.aLook = attr(shape.look(n, c), 4);
  if (!g.attributes.color) g.attributes.color = attr(shape.dye(n, c), 3);
}

// ---------- jobs ----------

// Sends painted shapes away to be merged, as one job. out holds one geometry for the plain shapes and one for the thin
// ones (px in kit.js), or 0 for none. They stay empty until done resolves. The page drops its copy once the graphics card
// holds it, so nothing may read these shapes back. For far and loose see work() in shape.js. With whole set, thin shapes
// count as plain ones.
//
// rest() lets the page draw between shapes. The shapes must not change until done resolves, because a job that a worker
// loses builds again from them.

export async function send(parts, rest, { far = null, loose = false, whole = false } = {}) {
  const n = [0, 0];
  for (const g of parts) n[g.slim && !whole ? 1 : 0] += count(g);
  const job = { parts, rest, far, loose, whole, n }, out = n.map(k => k && !loose && new THREE.BufferGeometry());
  wake();
  if (!crew.length) return { out, done: Promise.resolve(fill(out, await build(job))) };
  const coded = await encode(job), done = new Promise((ok, no) => { job.ok = ok; job.no = no; }).then(r => fill(out, r));

  // A failure shows where done is awaited, which may be much later.

  done.catch(() => {});
  post(job, coded);
  return { out, done };
}

// Merges shapes into one geometry for the graphics card.

export async function pack(parts, rest) {
  const { out, done } = await send(parts, rest, { whole: true });
  await done;
  return out[0];
}

// Several shapes as one geometry that keeps its arrays, for a moving part. join() merges on the page, if something reads
// the geometry before its job (sendMerged) is done.

export class Merged extends THREE.BufferGeometry {
  constructor(parts = null, join = null) { super(); this.parts = parts; this.join = join; }
  get attributes() { if (this.parts) { const { join } = this; this.parts = this.join = null; this.made = join().attributes; } return this.made; }
  set attributes(a) { this.made = a; }
}
export async function sendMerged(g, rest) {
  if (!g.parts) return;
  const { done } = await send(g.parts, rest, { loose: true });
  return { done: done.then(({ loose }) => {
    if (!g.parts) return;
    g.parts = g.join = null;
    for (const [k, a] of Object.entries(loose)) g.setAttribute(k, attr(a, k === 'aLook' ? 4 : 3));
  }) };
}

const count = g => (g.recipe ? shape.size(g.recipe) : g.attributes.position.count);
const drop = function () { this.array = null; };

// Puts an answer into the job's geometries. What it returns lives as long as the job's promise, so it leaves out the arrays
// that only the graphics card needs.

function fill(out, { sets, far, loose }) {
  sets?.forEach((s, i) => {
    if (!s) return;
    const g = out[i], both = Object.assign(new THREE.InterleavedBuffer(s.both, 8), { isFloat16BufferAttribute: true });
    g.setAttribute('position', attr(s.position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(s.normal, 4, true));
    g.setAttribute('color', new THREE.InterleavedBufferAttribute(both, 3, 0));
    g.setAttribute('aLook', new THREE.InterleavedBufferAttribute(both, 4, 4));
    if (s.slim) g.setAttribute('aSlim', attr(s.slim, 3));
    bound(g, s.ball);
    for (const a of [g.attributes.position, g.attributes.normal, g.attributes.aSlim, both]) a?.onUpload(drop);
  });
  return { far, loose };
}

// Writes a job's shapes as numbers. list holds each shape's recipe, paint and moves, or RAW and its vertex count, then
// its thin look and its bounding sphere if it has them. Both arrays belong to this job alone.

async function encode({ parts, rest, far, loose, whole, n }) {
  let size = 0, arrays = 0;
  for (const g of parts) {
    size += (g.recipe ? g.recipe.length + 8 + g.moves.length : 2) + (g.slim && !whole ? 4 : 1) + (g.boundingSphere ? 5 : 1);
    if (!g.recipe) arrays += count(g) * 13;
  }
  await rest();
  const list = new Float64Array(size), raw = lend(arrays);
  let k = 0, at = 0;
  await rest();
  const write = a => { for (let i = 0; i < a.length; i++) list[k++] = a[i]; };
  for (const g of parts) {
    const wait = rest();
    if (wait) await wait;
    if (g.recipe) { write(g.recipe); write(g.paint); list[k++] = g.steps; write(g.moves); } else {
      const { position, normal, color, aLook } = g.attributes;
      list[k++] = shape.RAW; list[k++] = position.count;
      for (const { array } of [position, normal, color, aLook]) { raw.set(array, at); at += array.length; }
    }
    if (g.slim && !whole) { list[k++] = 1; write(g.slim); } else list[k++] = 0;
    const s = g.boundingSphere;
    if (s) { list[k++] = 1; list[k++] = s.center.x; list[k++] = s.center.y; list[k++] = s.center.z; list[k++] = s.radius; } else list[k++] = 0;
  }
  if (k !== size || at !== arrays) throw new Error('A shape changed while its job was written.');
  return { list, raw, n, far, loose };
}

// Buffers for raw arrays come back with each answer, and the four largest wait for another job.

const pool = [];
function lend(n) {
  const i = pool.findIndex(b => b.byteLength >= n * 4);
  return new Float32Array(i >= 0 ? pool.splice(i, 1)[0] : new ArrayBuffer(Math.max(n, 1 << 16) * 4), 0, n);
}
function keep(b) {
  pool.push(b);
  if (pool.length > 4) pool.splice(pool.indexOf(pool.reduce((a, b) => (a.byteLength < b.byteLength ? a : b))), 1);
}

// ---------- the workers ----------

// crew holds the workers that still answer. A worker that fails to load or throws leaves it, and its open jobs build on
// the page. With no worker left every job does. A job goes to the worker with the fewest vertices waiting.
//
// A worker has LOAD seconds for its first answer and PATIENCE for each later one. If one stays silent, all leave, so the
// next job does not wait for another silent worker. After IDLE seconds without a job the workers end.

const CREW = 2, LOAD = 6, PATIENCE = 3, IDLE = 10, due = new Map();
let crew = null, clock = 0, idle = 0, next = 0, line = Promise.resolve();

export function wake() {
  if (crew) return;
  crew = [];
  try { for (let i = 0; i < CREW; i++) crew.push(hire()); } catch (e) { console.warn('shape worker', e); }

  // The clock counts its own ticks, so neither a sleeping tab nor a long step of the page counts as silence.

  idle = 0;
  clock = setInterval(() => {
    for (const w of crew) if (w.jobs) w.silent++;
    if (crew.some(w => w.silent > (w.known ? PATIENCE : LOAD))) for (const w of [...crew]) lose(w, 'no answer');
    if (crew.length && !due.size && ++idle > IDLE) endWorkers();
  }, 1000);
}

// Ends the workers. A job still open builds on the page, and a later job starts new workers.

export function endWorkers() {
  if (!crew) return;
  clearInterval(clock);
  for (const w of [...crew]) lose(w);
  crew = null;
  pool.length = 0;
}

function hire() {
  const w = Object.assign(new Worker(new URL('./shape.worker.js', import.meta.url), { type: 'module' }), { jobs: 0, load: 0, silent: 0 });
  w.onerror = e => { e.preventDefault(); lose(w, e.message || 'did not load'); };
  w.onmessageerror = () => lose(w, 'unreadable answer');
  w.onmessage = ({ data: { id, out, raw, fail } }) => {
    const job = due.get(id);
    if (!job) return;
    if (fail) return lose(w, fail);
    due.delete(id);
    w.jobs--; w.load -= job.n[0] + job.n[1]; w.silent = 0; w.known = true;
    keep(raw);
    job.ok(out);
  };
  return w;
}

function post(job, coded) {
  wake();
  idle = 0;
  const w = crew.reduce((a, b) => (b.load < a.load ? b : a), crew[0]), id = next++;
  if (!w) return again(job);
  if (!w.jobs++) w.silent = 0;
  w.load += job.n[0] + job.n[1];
  job.worker = w;
  due.set(id, job);
  try { w.postMessage({ id, ...coded }, [coded.list.buffer, coded.raw.buffer]); } catch (e) { lose(w, e); }
}

function lose(w, why) {
  const i = crew?.indexOf(w) ?? -1;
  if (i < 0) return;
  crew.splice(i, 1);
  w.terminate();
  if (why) console.warn('A shape worker ended, so its shapes build on the page.', why);
  for (const [id, job] of due) if (job.worker === w) { due.delete(id); again(job); }
}

// Builds a job on the page. Lost jobs go one after another.

const build = async job => shape.work(await encode(job), job.rest);
function again(job) { line = line.then(() => build(job)).then(job.ok, job.no); }
