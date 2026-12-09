// The laid maglev network (transport.js, from the loop's heights to the balloons' switches) comes out the same on
// every load, so a deploy bakes it into net.json (gen/bake-fill.mjs) and the map restores it instead of laying it.
// Like fill.bin, only deploy.sh and the public export bake, each into the tree it just built, so a file never
// outlives the code and data it came from. Without the file the map lays the network.
//
// encode(root, outside) writes the object graph under root as JSON: plain objects, arrays, Vector3s and curves, each
// once, with shared and cyclic references kept. Objects in outside (the highway paths and their samples) already
// exist on load. They are written by name with their own fields, and decode writes those fields back onto them.
// decode returns null, and writes nothing, when a name has no object on this page.
// Numbers JSON cannot hold (infinities, NaN, -0) are tagged, so every number comes back bit for bit.

import * as THREE from 'three';

const NUM = v => Number.isFinite(v) && !Object.is(v, -0) ? v : { '#': Object.is(v, -0) ? '-0' : String(v) };
const CLASSES = { V: THREE.Vector3, C: THREE.CatmullRomCurve3 };

export function encode(root, outside = new Map()) {
  const ids = new Map(), table = [];
  const ref = o => {
    if (ids.has(o)) return { $: ids.get(o) };
    const id = table.length;
    ids.set(o, id);
    table.push(null);
    const name = outside.get(o), own = Array.isArray(o) ? Object.keys(o).filter(k => !/^\d+$/.test(k)) : Object.keys(o);
    const props = Object.fromEntries(own.map(k => [k, val(o[k])]));
    if (name) table[id] = ['X', name, props];
    else if (Array.isArray(o)) table[id] = ['A', o.map(val), props];
    else if (o instanceof THREE.Vector3) table[id] = ['V', props];
    else if (o instanceof THREE.CatmullRomCurve3) table[id] = ['C', props];
    else if (Object.getPrototypeOf(o) === Object.prototype) table[id] = ['O', props];
    else throw new Error(`netbake: cannot bake a ${o.constructor?.name}`);
    return { $: id };
  };
  const val = v => {
    if (v === undefined) return { u: 1 };
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
    if (typeof v === 'number') return NUM(v);
    if (typeof v === 'object') return ref(v);
    throw new Error(`netbake: cannot bake a ${typeof v}`);
  };
  const top = val(root);
  return JSON.stringify({ top, table });
}

export function decode(text, outside = new Map()) {
  const { top, table } = JSON.parse(text), byName = new Map([...outside].map(([o, name]) => [name, o]));
  const objs = table.map(([kind, a]) => kind === 'X' ? byName.get(a) : kind === 'A' ? [] : kind === 'O' ? {} : new CLASSES[kind]());

  // A bake that names an object this page lacks came from other data. It changes nothing, and the map lays the network.

  if (objs.some(o => !o)) return null;
  const val = v => v === null || typeof v !== 'object' ? v : '$' in v ? objs[v.$] : 'u' in v ? undefined : Number(v['#']);
  table.forEach(([kind, a, b], i) => {
    const o = objs[i];
    if (kind === 'A') { a.forEach(v => o.push(val(v))); Object.assign(o, Object.fromEntries(Object.entries(b).map(([k, v]) => [k, val(v)]))); }
    else Object.assign(o, Object.fromEntries(Object.entries(kind === 'X' ? b : a).map(([k, v]) => [k, val(v)])));
  });
  return val(top);
}
