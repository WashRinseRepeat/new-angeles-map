// Checks the Moon's kit shapes (beanstalk/moon/shape.js, solid.js and the workers). Run it after a change to one of
// those files, to kit.js or to three.js.
//
//   node gen/shape-check.mjs                    the arithmetic against three.js, without a browser
//   node gen/shape-check.mjs --save=<file>      builds the whole colony and saves a hash of every geometry
//   node gen/shape-check.mjs --against=<file>   the same, and lists what differs from a saved file
//     --firefox        in Firefox. Its geometry differs from Chromium's in the last bits, so save a file per browser.
//     --workers=0|1    with no worker, or with one (two by default)
//     --break=<how>    breaks both workers: missing (the file is gone), throw (in the first job), fail (work() throws in
//                      the 30th job), silent (they never answer), end (they stop in the middle of their 30th job) or
//                      free (endWorkers() runs after a few places, so later jobs start new workers)
//     --map=<folder>   builds another checkout's spikes/map, to save the state before a change

import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { LAUNCH, MAP, playwright, serve } from './harness.mjs';

const arg = k => process.argv.find(a => a.startsWith(`--${k}=`))?.split('=').slice(1).join('='), FF = process.argv.includes('--firefox');

// ---------- against three.js ----------

const THREE = await import(pathToFileURL(resolve(MAP, 'vendor/three/build/three.module.js'))), S = await import(pathToFileURL(resolve(MAP, 'settings/new-angeles/beanstalk/moon/shape.js')));
let seed = 7, wrong = 0, cases = 0;
const rnd = () => { seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return (seed >>> 0) / 2 ** 32; }, r = (a, b) => a + (b - a) * rnd();
// 0 and -0 count as equal.

const same = (name, a, b) => { cases++; if (a.length !== b.length || a.some((v, i) => v !== b[i])) { wrong++; if (wrong < 9) { const i = a.findIndex((v, i) => v !== b[i]); console.log(`differs: ${name}, value ${i}: ${a[i]} against three's ${b[i]}`); } } };
const loose = g => { const n = g.index ? g.toNonIndexed() : g; return [n.attributes.position.array, n.attributes.normal.array]; };
const compare = (name, made, g) => { const [p, q] = loose(g); same(`${name} positions`, made.p, p); same(`${name} normals`, made.q, q); };
for (let i = 0; i < 400; i++) {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r(-3, 3), r(-3, 3), r(-3, 3))), at = [r(-9e3, 9e3), r(-900, 900), r(-9e3, 9e3)], up = i % 3 ? r(-9, 9) : 0, spin = i % 2 ? [1, ...m.elements] : [0];
  const place = g => { if (up) g.translate(0, up, 0); if (i % 2) g.applyMatrix4(m); return g.translate(...at); };
  const w = r(-60, 60), h = r(.1, 60), d = r(.1, 60), top = i % 5 ? r(.1, 40) : 0, foot = r(.1, 40), seg = 3 + Math.floor(r(0, 30)), open = i % 4 === 0;
  compare(`box ${i}`, S.make([S.BOX, w, h, d, up, ...at, ...spin]), place(new THREE.BoxGeometry(w, h, d)));
  compare(`drum ${i}`, S.make([S.DRUM, top, foot, h, seg, +open, up, ...at, ...spin]), place(new THREE.CylinderGeometry(top, foot, h, seg, 1, open)));
  if (S.size([S.DRUM, top, foot, h, seg, +open, 0, 0, 0, 0, 0]) !== S.make([S.DRUM, top, foot, h, seg, +open, 0, 0, 0, 0, 0]).p.length / 3) { wrong++; console.log(`wrong size: drum ${i}`); }
  const ball = S.make([S.BALL, i % 2, i % 4, foot]), scale = new THREE.Matrix4().makeScale(r(.2, 3), r(.2, 3), r(.2, 3)).multiply(m);
  S.carry(ball.p, ball.q, [1, ...scale.elements, 0, ...at], 0, 2);
  compare(`ball ${i}`, ball, new THREE[i % 2 ? 'OctahedronGeometry' : 'IcosahedronGeometry'](foot, i % 4).applyMatrix4(scale).translate(...at));
}
for (let i = 0; i < 2e5; i++) { const v = Math.fround(r(-1, 1) * 10 ** r(-9, 4.8)); if (S.half(v) !== THREE.DataUtils.toHalfFloat(v)) { wrong++; console.log(`half float of ${v}`); break; } }
console.log(wrong ? `${wrong} of ${cases} arrays differ from three.js` : `shape.js matches three.js in ${cases} arrays`);

// ---------- the colony ----------

const save = arg('save'), against = arg('against');
if (save || against) {
  const { server, url } = await serve(resolve(arg('map') ?? MAP)), kind = FF ? (await import('playwright')).firefox : (await playwright()).chromium;
  const browser = await kind.launch(FF ? { headless: true } : LAUNCH), limit = setTimeout(async () => { console.log('no result after 240 s'); await browser.close(); process.exit(1); }, 240e3);
  const page = await browser.newPage({ viewport: { width: 411, height: 747 } });
  page.on('pageerror', e => { wrong++; console.log('error', String(e).slice(0, 300)); });
  page.on('console', m => { if (m.type() === 'error' || /shape worker/i.test(m.text())) console.log(m.type(), m.text().slice(0, 300)); });
  await page.route('**/shape-check.html', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><script type="importmap">{"imports":{"three":"./vendor/three/build/three.module.js","three/addons/":"./vendor/three/examples/jsm/"}}</script><canvas></canvas>' }));
  await page.addInitScript(([most, how]) => {
    const Real = Worker, code = s => URL.createObjectURL(new Blob([s], { type: 'text/javascript' }));
    let shapes = 0;
    window.Worker = class {
      constructor(url, o) {
        if (!/shape\.worker/.test(url)) return new Real(url, o);
        if (shapes++ >= most && how !== 'free') throw new Error('no more workers in this check');
        const w = new Real(how === 'missing' ? new URL('missing.js', url) : how === 'throw' ? code('onmessage = () => { throw new Error("broken"); }') : how === 'silent' ? code('onmessage = () => {}') : url, o), post = w.postMessage.bind(w);
        let jobs = 0;
        if (how === 'fail') w.postMessage = (m, t) => post(++jobs === 30 ? { ...m, n: null } : m, t);
        if (how === 'end') w.postMessage = (m, t) => { post(m, t); if (++jobs === 30) setTimeout(() => w.terminate(), 1); };
        return w;
      }
    };
  }, [+(arg('workers') ?? 2), arg('break')]);
  await page.goto(url + 'shape-check.html');
  const got = await page.evaluate(async free => {
    const THREE = await import('three'), { moon } = await import('./settings/new-angeles/beanstalk/moon/moon.js'), out = {};
    const R = new THREE.WebGLRenderer({ canvas: document.querySelector('canvas') }), pause = () => new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = ok; c.port2.postMessage(0); });
    let since = performance.now();
    const rest = () => (performance.now() - since < 20 ? undefined : pause().then(() => { since = performance.now(); }));
    const hash = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let x = 2166136261; for (let i = 0; i < u.length; i++) x = Math.imul(x ^ u[i], 16777619); return (x >>> 0).toString(36); };
    const note = (name, top) => {
      const list = out[name] = [];
      top.traverse(o => {
        const g = o.geometry, s = g?.boundingSphere;
        if (!g) return;
        const arrays = Object.keys(g.attributes).sort().map(k => { const a = g.attributes[k], z = a.array ?? a.data?.array; return `${k} ${z?.constructor.name} ${a.itemSize} ${a.normalized} ${z ? z.length + hash(z) : 'gone'}`; });
        list.push([o.type, o.name, ...arrays, g.index?.array ? hash(g.index.array) : '', o.instanceMatrix ? hash(o.instanceMatrix.array) : '', s ? [s.center.x, s.center.y, s.center.z, s.radius] : '', o.matrix.elements.join()].join('|'));
      });
    };
    const t0 = performance.now(), body = await moon(R, { rest, quality: 'high' });
    note('first', body.group);
    let n = 0;
    await body.finish(rest, async g => { note(`${n++} ${g?.name ?? 'all'}`, g ?? body.group); if (free && n === 8) (await import('./settings/new-angeles/beanstalk/moon/solid.js')).endWorkers(); });
    await body.halls(rest, async g => note(`late ${n++} ${g.name}`, g));
    return { out, s: (performance.now() - t0) / 1000 };
  }, arg('break') === 'free');
  clearTimeout(limit);
  await browser.close();
  server.close();
  const count = Object.values(got.out).flat().length;
  console.log(`${count} geometries in ${got.s.toFixed(1)} s`);
  if (save) writeFileSync(save, JSON.stringify(got.out));
  if (against) {
    const was = JSON.parse(readFileSync(against));
    let bad = 0;
    for (const k of new Set([...Object.keys(was), ...Object.keys(got.out)])) {
      const a = was[k] ?? [], b = got.out[k] ?? [];
      for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i] && ++bad < 9) console.log(`${k} #${i}\n  was ${String(a[i]).slice(0, 300)}\n  now ${String(b[i]).slice(0, 300)}`);
    }
    console.log(bad ? `${bad} of ${count} geometries differ` : `all ${count} geometries are the same`);
    wrong += bad;
  }
}
process.exit(wrong ? 1 : 0);
