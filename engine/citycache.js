// The browser keeps the last finished city (IndexedDB), so a later visit restores it instead of building it. The
// build between na:gen0 and na:built only fills buffers and lists (generator.js buildState lists them), so its
// result can be stored as data. Landmarks and their decor build before it, on every visit.
//
// A city is stored under a key: the pack, the built tree's id (build.json, which only deploy.sh and the public
// export write, as with the bakes), the start view and the saved tuning. A new deploy, another start view or a
// tuned city misses the cache, builds, and stores its own. Without build.json, with ?bake=0, or where storage
// fails, the map just builds.
//
// A stored city is its state as JSON, with every typed array moved into one packed buffer kept as a Blob. That
// reads back in a fifth of a second for a whole city.

import { SETTING, atRoot } from './setting.js';

const DB = 'map-city', STORE = 'cities', KEEP = 2;
const OFF = new URLSearchParams(location.search).get('bake') === '0' || typeof indexedDB === 'undefined';
const BUILD = SETTING.data.build && !OFF
  ? fetch(atRoot(SETTING.data.build)).then(r => r.ok ? r.json() : null).then(j => j?.id ?? null).catch(() => null) : Promise.resolve(null);

const open = () => new Promise((ok, no) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(STORE);
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
const ask = (db, mode, f) => new Promise((ok, no) => {
  const t = db.transaction(STORE, mode), r = f(t.objectStore(STORE));
  t.oncomplete = () => ok(r?.result);
  t.onerror = t.onabort = () => no(t.error);
});

// The key for a start view, or null when this tree has no build id.

export async function cityKey(view) {
  const id = await BUILD;
  if (!id) return null;
  let tune = '';
  try { tune = localStorage.getItem(`${SETTING.storage}-map-tune`) ?? ''; } catch { /* no storage: no tuning */ }
  return `${SETTING.id}|${id}|${view}|${tune}`;
}

// pack moves every typed array in a value into one buffer and leaves { $t, o, n } in its place. Numbers JSON cannot
// hold (infinities, NaN, -0) are tagged { $n }, so every number comes back bit for bit.

const TYPES = { Float32Array, Float64Array, Int32Array, Uint32Array, Int16Array, Uint16Array, Int8Array, Uint8Array };
function pack(value) {
  const arrays = [];
  const walk = v => {
    if (ArrayBuffer.isView(v)) { arrays.push(v); return { $t: v.constructor.name, i: arrays.length - 1 }; }
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    if (typeof v === 'number' && (!Number.isFinite(v) || Object.is(v, -0))) return { $n: Object.is(v, -0) ? '-0' : String(v) };
    return v;
  };
  const meta = walk(value), at = [];
  let size = 0;
  for (const a of arrays) { size = Math.ceil(size / 8) * 8; at.push(size); size += a.byteLength; }
  const buf = new Uint8Array(size);
  arrays.forEach((a, i) => buf.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), at[i]));
  const fix = v => v?.$t ? { $t: v.$t, o: at[v.i], n: arrays[v.i].length } : Array.isArray(v) ? v.map(fix) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fix(x)])) : v;
  return { meta: JSON.stringify(fix(meta)), buf };
}
function unpack(meta, buf) {
  const walk = v => v?.$t ? new TYPES[v.$t](buf, v.o, v.n) : v?.$n ? Number(v.$n) : Array.isArray(v) ? v.map(walk) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)])) : v;
  return walk(JSON.parse(meta));
}

// The packed bytes of a state, so a check can tell two states apart.

export const packed = value => pack(value);

// readCity resolves with the stored state for key, or null.

export async function readCity(key) {
  if (!key) return null;
  try {
    const db = await open(), hit = await ask(db, 'readonly', s => s.get(key));
    db.close();
    if (!hit) return null;
    return unpack(hit.meta, await hit.blob.arrayBuffer());
  } catch { return null; }
}

// saveCity stores state under key, and drops all but the KEEP most recent cities. It never throws.

export async function saveCity(key, state) {
  if (!key) return;
  try {
    const { meta, buf } = pack(state), db = await open();
    await ask(db, 'readwrite', s => s.put({ meta, blob: new Blob([buf]), at: Date.now() }, key));
    const all = await ask(db, 'readonly', s => s.getAllKeys()), times = [];
    for (const k of all) times.push([k, (await ask(db, 'readonly', s => s.get(k))).at]);
    times.sort((a, b) => b[1] - a[1]);
    for (const [k] of times.slice(KEEP)) await ask(db, 'readwrite', s => s.delete(k));
    db.close();
    performance.mark('na:stored');
  } catch (e) { console.warn(`city cache: not stored (${e?.name ?? e})`); }
}
