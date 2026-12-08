// GM edit mode: ?edit=1 on localhost. Move, size and rotate campaign places, move and turn landmarks, check a moved
// landmark, and mark change requests.
// ui.js imports this module only in edit mode. It injects its own HTML and CSS and draws on an SVG overlay.
// Writes go to the dev server (gen/serve.mjs): POST /api/places, POST /api/requests and POST /api/check.
// Without the server it offers Copy patch and Download.

import * as THREE from 'three';
import { H } from './state.js';
import { SETTING, atRoot } from './setting.js';
import { CITY, PLACES, mapToWorld, sdPoly } from './core.js';
import { camera, composer, controls, renderer } from './render.js';
import { insidePoly } from './grammar.js';
import { ALL_BLOCK_FRAMES, BLOCK_MAX, FRAMES, LANDMARKS_KITS, SC, SITES } from './generator.js';
import { LANDMARK_SITES } from './api.js';
import { BUNDLES, FOOTPRINTS, PILLARS, PORTALS, corridorIn } from './transport.js';
import { ray as pickRay, releaseView } from './ui.js';
import { RELIEF, groundAt as landAt, softAt, terrainAt } from './relief.js';

const KEY = `${SETTING.storage}-map-edit`;
const DEG = 180 / Math.PI;
const { cx: MX, cy: MY, scale: MS } = SETTING.map;
const toMap = ([x, z]) => [+(x / MS + MX).toFixed(1), +(z / MS + MY).toFixed(1)];
const r1 = v => Math.round(v * 10) / 10;
const clone = o => JSON.parse(JSON.stringify(o));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ---------- data ----------

// ORIG is the seat each place was built with. DATA is the edited copy that places.json receives.
// Landmarks join as `lm:<name>` with { at, rot }. A block landmark takes the block it lands on, with its size and
// turn, and its rot stays null. A free landmark keeps its own footprint and turns by rot. CANON is a landmark's
// kit spot; a save leaves out every landmark that stands there. built is the footprint the page built.

const SAVED = await fetch(atRoot(SETTING.data.seats), { cache: 'no-store' }).then(r => r.json()).catch(() => ({}));
const KIT = Object.fromEntries(LANDMARKS_KITS.map(l => [l.name, l])), FOOT = Object.fromEntries(FOOTPRINTS.map(f => [f.name, f]));
const LMS = LANDMARK_SITES.map(s => {
  const k = KIT[s.key], f = FOOT[s.key], free = !!k.free, canon = mapToWorld(k.at ?? [0, 0]).map(r1), rot = free ? k.free[2] ?? 0 : null;
  return { slug: `lm:${s.key}`, key: s.key, title: s.name, lm: true, free, minSide: s.minSide, block: s.block,
    home: CITY.districts.find(d => sdPoly(...canon, d.poly) > 0) ?? null, canon: { at: canon, rot },
    built: { x: f.cx, z: f.cz, a: Math.atan2(f.s, f.c), w: f.w, d: f.d, block: s.block },
    seat: { at: s.at.map(r1), rot: free ? SAVED[`lm:${s.key}`]?.rot ?? rot : null } };
});
const EDITABLE = [...PLACES.filter(p => p.seat), ...LMS];
const ORIG = Object.fromEntries(EDITABLE.map(p => [p.slug, p.lm ? clone(p.seat) : { at: p.seat.at.map(r1), size: p.seat.size, rot: p.seat.rot, snap: p.seat.snap }]));
let DATA = clone(ORIG);
const history = [];
const bySlug = Object.fromEntries(EDITABLE.map(p => [p.slug, p]));
const API = await fetch('/api/requests', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null);
let REQS = API ?? [];

// The block a place would snap to: the nearest large block within 260 m that is free or already its own.
// ponytail: ignores other edited places claiming blocks first; the reload after Apply seats them in order.

function snapBlock(p, [x, z]) {
  let best = SC.seatReach, out = null;
  for (const b of ALL_BLOCK_FRAMES) {
    if (b.seat || (b.used && b !== p.seat.block) || Math.min(b.w, b.d) < (p.minSide ?? SC.siteMin)) continue;
    const d = Math.hypot(b.cx - x, b.cz - z);
    if (d < best) { best = d; out = b; }
  }
  return out;
}

// The block a landmark lands on: the one under its point, else the nearest within reach. Seats of places are not
// blocks. Size and owner do not count here; the rules below name them.

const inFrame = (f, x, z, pad = 0) => { const X = x - f.cx, Z = z - f.cz; return Math.abs(X * f.c - Z * f.s) < f.w / 2 + pad && Math.abs(X * f.s + Z * f.c) < f.d / 2 + pad; };
function blockAt([x, z]) {
  let best = SC.seatReach, out = null;
  for (const b of ALL_BLOCK_FRAMES) {
    if (b.seat) continue;
    if (inFrame(b, x, z)) return b;
    const d = Math.hypot(b.cx - x, b.cz - z);
    if (d < best) { best = d; out = b; }
  }
  return out;
}

// Where the engine would seat a place or landmark from its edited data. An unchanged landmark stands where it was built.

let SEATS = null;
function seatOf(slug) {
  if (SEATS?.[slug]) return SEATS[slug];
  const p = bySlug[slug], q = DATA[slug];
  if (p.lm) {
    if (!changed(slug)) return p.built;
    if (p.free) return { x: q.at[0], z: q.at[1], a: q.rot, w: p.built.w, d: p.built.d, block: null };
    const b = blockAt(q.at);
    return b ? { x: b.cx, z: b.cz, a: b.a, w: Math.min(b.w, BLOCK_MAX), d: Math.min(b.d, BLOCK_MAX), block: b } : { x: q.at[0], z: q.at[1], a: 0, w: p.minSide, d: p.minSide, block: null };
  }
  const b = q.snap ? snapBlock(p, q.at) : null;
  return { x: b?.cx ?? q.at[0], z: b?.cz ?? q.at[1], a: q.rot ?? b?.a ?? 0, w: q.size[0], d: q.size[1], block: b };
}
const changed = slug => JSON.stringify(DATA[slug]) !== JSON.stringify(ORIG[slug]);
const offKit = slug => JSON.stringify(DATA[slug]) !== JSON.stringify(bySlug[slug].canon);
const local = (s, x, z) => [s.x + x * Math.cos(s.a) + z * Math.sin(s.a), s.z - x * Math.sin(s.a) + z * Math.cos(s.a)];
const corners = s => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => local(s, i * s.w / 2, j * s.d / 2));

// ---------- landmark rules ----------

// Two footprints overlap when no side of either separates them by half a metre or more.

function overlaps(A, B) {
  const ca = corners(A), cb = corners(B);
  for (const r of [A, B]) for (const [ax, az] of [[Math.cos(r.a), -Math.sin(r.a)], [Math.sin(r.a), Math.cos(r.a)]]) {
    const pa = ca.map(([x, z]) => x * ax + z * az), pb = cb.map(([x, z]) => x * ax + z * az);
    if (Math.max(...pa) <= Math.min(...pb) + .5 || Math.max(...pb) <= Math.min(...pa) + .5) return false;
  }
  return true;
}

// Each broken rule as { k, text } for a landmark standing at seat s: its home district, the block's size and owner,
// the clear bands round tracks, highways and stations, tunnel hoods and portals, pylons and piers, the footprints
// of the other landmarks and places, water or sea under it, and for a free landmark that does not claim its ground,
// the lots and block buildings under it.

const WATER = (CITY.water ?? []).map(w => ({ poly: w.poly, box: [Math.min(...w.poly.map(q => q[0])), Math.min(...w.poly.map(q => q[1])), Math.max(...w.poly.map(q => q[0])), Math.max(...w.poly.map(q => q[1]))] }));
const GRID = [-.5, -.25, 0, .25, .5].flatMap(u => [-.5, -.25, 0, .25, .5].map(v => [u, v]));
const wetAt = (x, z) => terrainAt(x, z) < -.5 || WATER.some(({ poly, box }) => x > box[0] && z > box[1] && x < box[2] && z < box[3] && insidePoly(x, z, poly));

const PILLAR_TEXT = { pylon: 'on a maglev pylon', cap: 'on a maglev pylon', sea: 'on a maglev pylon', stilt: 'on a station stilt', pier: 'on a highway pier' };
function rules(slug, s = seatOf(slug)) {
  const p = bySlug[slug], f = { cx: s.x, cz: s.z, c: Math.cos(s.a), s: Math.sin(s.a), w: s.w, d: s.d }, out = [];
  const say = (k, text) => { if (!out.some(r => r.k === k)) out.push({ k, text }); };
  if (p.home && sdPoly(s.x, s.z, p.home.poly) <= 0) say('district', `outside its district, ${p.home.id}`);
  if (!p.free && !s.block) say('block', 'no block within reach');
  else if (!p.free && Math.min(s.block.w, s.block.d) < p.minSide) say('small', `block ${Math.round(s.block.w)} × ${Math.round(s.block.d)} m, needs ${p.minSide} m a side`);
  for (const { q } of corridorIn(f, 4)) say(q.line.kind, { maglev: 'on or by a maglev line', highway: 'on or by a highway', station: 'on a station' }[q.line.kind] ?? `on a ${q.line.kind}`);
  if (BUNDLES.some(b => b.line.some(q => inFrame(f, q.x, q.z, b.hw + 4)))) say('hood', 'over a tunnel hood');
  if (PORTALS.some(q => inFrame(f, q.x, q.z, 12))) say('portal', 'at a tunnel portal');
  for (const q of PILLARS) if (inFrame(f, q.x, q.z, q.r + 2)) say(PILLAR_TEXT[q.kind] ?? q.kind, PILLAR_TEXT[q.kind] ?? `on a ${q.kind}`);
  if (GRID.some(([u, v]) => wetAt(...local(s, u * s.w, v * s.d)))) say('water', 'over water');
  const R = Math.hypot(s.w, s.d) / 2;
  for (const o of EDITABLE) {
    if (o === p) continue;
    const t = seatOf(o.slug);
    if (Math.hypot(t.x - s.x, t.z - s.z) < R + Math.hypot(t.w, t.d) / 2 && overlaps(s, t)) say(`on:${o.slug}`, `overlaps ${o.title}`);
  }
  if (!p.free && s.block?.used && s.block !== p.block && !out.some(r => r.k.startsWith('on:'))) say('taken', 'block already taken');
  if (p.free && !KIT[p.key].claim) {
    if (FRAMES.some(l => !l.taken && Math.abs(l.cx - s.x) < R && Math.abs(l.cz - s.z) < R && inFrame(f, l.cx, l.cz))) say('lots', 'on built lots: it does not claim its ground');
    const R2 = R + BLOCK_MAX * .71;
    if (SITES.some(({ f: b }) => Math.hypot(b.cx - s.x, b.cz - s.z) < R2 && overlaps(s, { x: b.cx, z: b.cz, a: b.a, w: Math.min(b.w, BLOCK_MAX), d: Math.min(b.d, BLOCK_MAX) }))) say('site', 'on a block building');
  }
  return out;
}

// A rule that also breaks where the landmark was built stays a note; only new ones turn its footprint red.
// Verdicts cover the selected landmark and every changed one, and refresh with the panel.

const BUILT_RULES = {}, VERDICT = {};
function judge() {
  for (const k of Object.keys(VERDICT)) delete VERDICT[k];
  for (const p of LMS) {
    if (p.slug !== sel && !changed(p.slug)) continue;
    const was = BUILT_RULES[p.slug] ??= new Set(rules(p.slug, p.built).map(r => r.k)), now = rules(p.slug);
    VERDICT[p.slug] = { bad: now.filter(r => !was.has(r.k)), old: now.filter(r => was.has(r.k)) };
  }
}
// The spots a dragged landmark may land on: every block, or for a free landmark every 24 m grid point at its turn,
// where it breaks no rule its built spot did not. The sweep runs nearest first, about 8 ms a frame, so the drag
// starts at once and the green fills in. Seats of the others stay cached while it runs.

const STEP = 24;
function candidates(p, s0) {
  const out = [];
  if (!p.free) {
    for (const b of ALL_BLOCK_FRAMES) {
      if (b.seat || (b.used && b !== p.block) || Math.min(b.w, b.d) < p.minSide) continue;
      if (p.home && sdPoly(b.cx, b.cz, p.home.poly) <= 0) continue;
      out.push({ seat: { x: b.cx, z: b.cz, a: b.a, w: Math.min(b.w, BLOCK_MAX), d: Math.min(b.d, BLOCK_MAX), block: b }, show: { x: b.cx, z: b.cz, a: b.a, w: b.w, d: b.d } });
    }
  } else {
    const xs = (p.home?.poly ?? []).map(q => q[0]), zs = (p.home?.poly ?? []).map(q => q[1]);
    const [x0, x1, z0, z1] = xs.length ? [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] : [s0.x - 800, s0.x + 800, s0.z - 800, s0.z + 800];
    for (let x = Math.ceil(x0 / STEP) * STEP; x <= x1; x += STEP) for (let z = Math.ceil(z0 / STEP) * STEP; z <= z1; z += STEP) {
      if (p.home && sdPoly(x, z, p.home.poly) <= 0) continue;
      out.push({ seat: { ...s0, x, z, block: null }, show: { x, z, a: 0, w: STEP + 1, d: STEP + 1, cell: true } });
    }
  }
  return out.sort((A, B) => Math.hypot(A.seat.x - s0.x, A.seat.z - s0.z) - Math.hypot(B.seat.x - s0.x, B.seat.z - s0.z));
}
let SPOTS = [], sweep = 0;
function startSweep(slug) {
  const p = bySlug[slug], was = BUILT_RULES[slug], todo = candidates(p, seatOf(slug)), id = ++sweep;
  SEATS = Object.fromEntries(EDITABLE.filter(o => o !== p).map(o => [o.slug, seatOf(o.slug)]));
  SPOTS = [];
  let i = 0;
  const step = () => {
    if (id !== sweep) return;
    const t = performance.now();
    while (i < todo.length && performance.now() - t < 8) { const c = todo[i++]; if (rules(slug, c.seat).every(r => was.has(r.k))) SPOTS.push(c.show); }
    if (i < todo.length) requestAnimationFrame(step);
  };
  step();
}
const stopSweep = () => { sweep++; SPOTS = []; SEATS = null; };

// Every spot at once, for checks in the console.

function freeSpots(slug) {
  const p = bySlug[slug], was = BUILT_RULES[slug], s0 = seatOf(slug);
  SEATS = Object.fromEntries(EDITABLE.filter(o => o !== p).map(o => [o.slug, seatOf(o.slug)]));
  const out = candidates(p, s0).filter(c => rules(slug, c.seat).every(r => was.has(r.k))).map(c => c.show);
  SEATS = null;
  return out;
}

const blocked = () => LMS.filter(p => changed(p.slug) && offKit(p.slug) && VERDICT[p.slug]?.bad.length);

// ---------- page ----------

document.head.insertAdjacentHTML('beforeend', `<style>
  body.editing #hud, body.editing #card { display: none !important; }
  body.editing .place { pointer-events: none !important; }
  #eside [hidden] { display: none !important; }
  #eov { position: fixed; inset: 0; z-index: 4; pointer-events: none; width: 100%; height: 100%; }
  #eov .fp { fill: rgba(127, 243, 255, .06); stroke: #7ff3ff; stroke-width: 1.5; stroke-dasharray: 5 4; pointer-events: all; cursor: grab; }
  #eov .fp.lm { stroke: #d59cff; fill: rgba(213, 156, 255, .05); }
  #eov .fp.chg { stroke: #ffd9a0; }
  #eov .fp.sel { fill: rgba(127, 243, 255, .16); stroke-dasharray: none; }
  #eov .fp.ok { stroke: #6fe08a; fill: rgba(111, 224, 138, .12); }
  #eov .fp.bad { stroke: #ff5a5a; fill: rgba(255, 90, 90, .2); stroke-dasharray: none; }
  #eov .spot { fill: rgba(111, 224, 138, .16); stroke: rgba(111, 224, 138, .45); stroke-width: 1; pointer-events: none; }
  #eov .spot.cell { stroke: none; fill: rgba(111, 224, 138, .13); }
  #eov .ghost { fill: none; stroke: #8fa; stroke-width: 1.2; stroke-dasharray: 2 3; opacity: .8; }
  #eov .at { fill: #ffd9a0; }
  #eov .h { fill: #07131c; stroke: #7ff3ff; stroke-width: 2; pointer-events: all; cursor: nwse-resize; }
  #eov .rot { fill: #ffd9a0; stroke: #1a0f00; pointer-events: all; cursor: grab; }
  #eov .rl { stroke: #ffd9a0; stroke-width: 1; }
  #eov .req polygon { fill: rgba(255, 170, 60, .12); stroke: #ffb35f; stroke-width: 2; stroke-dasharray: 8 5; }
  #eov .req.done polygon { stroke: #7d93a3; fill: none; }
  #eov .req circle { fill: #ffb35f; }
  #eov .req text { fill: #1a0f00; font: 700 12px system-ui; text-anchor: middle; dominant-baseline: central; }
  #eov .draft polyline { fill: rgba(255, 170, 60, .1); stroke: #ffd9a0; stroke-width: 2; }
  #eov .draft circle { fill: #ffd9a0; }
  body.req-tool canvas { cursor: crosshair; }
  body.req-tool #eov * { pointer-events: none !important; }
  #ebar { left: 50%; bottom: 16px; transform: translateX(-50%); padding: 6px; display: flex; gap: 4px; align-items: center; z-index: 8; }
  #ebar .badge { color: #1a0f00; background: #ffd9a0; border-radius: 4px; padding: 2px 6px; font-size: 11px; font-weight: 700; letter-spacing: .1em; margin-right: 4px; }
  #eside { right: 12px; top: 12px; width: 320px; max-height: calc(100vh - 90px); padding: 12px; display: flex; flex-direction: column; gap: 10px; overflow: auto; font-size: 13px; z-index: 8; }
  #eside h1 { margin: 0; font-size: 14px; letter-spacing: .12em; text-transform: uppercase; color: #7ff3ff; }
  #eside .mute { color: #7d93a3; font-size: 12px; }
  #eside .sec { border-top: 1px solid #1d3546; padding-top: 8px; }
  #eside .kv { display: grid; grid-template-columns: 70px 1fr; gap: 4px 8px; font-size: 12px; margin-top: 6px; align-items: center; }
  #eside .kv > span:nth-child(odd) { color: #7d93a3; }
  #eside input[type=number] { width: 60px; background: #08101a; color: #d8e6ef; border: 1px solid #23435a; border-radius: 4px; padding: 2px 4px; font: inherit; }
  #eside textarea { width: 100%; box-sizing: border-box; background: #08101a; color: #d8e6ef; border: 1px solid #23435a; border-radius: 6px; padding: 6px; font: 13px system-ui; resize: vertical; }
  #eside .chg { font-size: 12px; padding: 4px 0; display: flex; justify-content: space-between; gap: 6px; border-bottom: 1px solid #12222e; cursor: pointer; }
  #eside .chg code { color: #ffd9a0; }
  #eside .row { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 8px; }
  #eside .rules div { font-size: 12px; margin-top: 2px; }
  #eside .rules .ok { color: #6fe08a; }
  #eside .rules .bad { color: #ff7a7a; }
  #eside .note { color: #ffd9a0; font-size: 12px; margin-top: 6px; }
  #echkOut { margin: 6px 0 0; max-height: 220px; overflow: auto; font: 11px ui-monospace, monospace; white-space: pre-wrap; color: #b8c8d4; }
  #echkOut .pass { color: #6fe08a; }
  #echkOut .fail { color: #ff7a7a; }
  #echkOut .head { color: #7ff3ff; }
  #etoast { left: 50%; top: 60px; transform: translateX(-50%); padding: 6px 14px; border-radius: 20px; color: #7ff3ff; font-size: 13px; z-index: 9; display: none; }
</style>`);

document.body.insertAdjacentHTML('beforeend', `
<svg id="eov"><g id="ereqs"></g><g id="efps"></g><g id="edraft" class="draft"></g></svg>
<div id="ebar" class="panel">
  <span class="badge">EDIT</span>
  <button data-tool="move" class="on">✥ Move / size</button>
  <button data-tool="req">✎ Change request</button>
  <button id="etop">Top-down</button>
  <button id="eapply" title="Save places.json and rebuild the city">Apply · rebuild</button>
</div>
<div id="etoast" class="panel"></div>
<div id="eside" class="panel">
  <h1>GM edit mode</h1>
  <div class="mute">${API ? 'Dev server found. Saves write <code>spikes/map/places.json</code> and <code>spikes/map/requests/</code>.'
    : 'No dev server: changes stay in this tab. Use Copy patch or Download. Run <code>node spikes/map/gen/serve.mjs</code> to save.'}</div>
  <div class="sec">
    <div class="kicker">Selected</div>
    <div id="esel" class="mute" style="margin-top:4px">Click a footprint. Drag it to move, a corner to resize, the amber knob to rotate.</div>
    <div id="erules" class="rules" hidden></div>
    <div class="row" id="elmRow" hidden><button id="elmRevert" title="Remove its places.json entry: it goes back to its kit spot">Revert to kit spot</button></div>
    <div class="kv" id="ekv" hidden>
      <span>world m</span><span id="kWorld"></span>
      <span>map px</span><span id="kMap"></span>
      <span>size m</span><span><input id="kW" type="number" min="8" max="600"> × <input id="kD" type="number" min="8" max="600"></span>
      <span>rotate °</span><span><input id="kR" type="number" step="1" placeholder="block"> <button id="kRnull" title="Take the block's rotation">block</button></span>
      <span>snap</span><span><label><input id="kSnap" type="checkbox"> to the nearest free block</label></span>
    </div>
  </div>
  <div class="sec">
    <div class="kicker">Changes</div>
    <div id="echgs" class="mute">None yet.</div>
    <div class="row">
      <button id="esave" class="on" ${API ? '' : 'disabled'}>Save to repo</button><button id="ecopy">Copy patch</button><button id="edl">Download</button><button id="eundo">Undo</button>
    </div>
    <div id="eeffects" class="note" hidden></div>
  </div>
  <div class="sec" id="echk" ${API ? '' : 'hidden'}>
    <div class="kicker">Check a landmark</div>
    <div class="mute" id="echkWhat" style="margin-top:4px">Select a landmark after Apply. Check runs protect, the network checks near landmarks and the audio tours that visit it, in 3–5 minutes.</div>
    <div class="row"><button id="echeck" disabled>Check</button></div>
    <pre id="echkOut"></pre>
  </div>
  <div class="sec" id="ereqForm" hidden>
    <div class="kicker">New change request</div>
    <div class="mute" id="ereqCtx" style="margin:4px 0"></div>
    <textarea id="ereqText" rows="3" placeholder="What should change here?"></textarea>
    <div class="row"><button id="ereqSave" class="on">${API ? 'Save request' : 'Download request'}</button><button id="ereqCancel">Cancel</button></div>
  </div>
  <div class="sec">
    <div class="kicker">Change requests</div>
    <div id="ereqList" class="mute">${API ? 'None open.' : 'The list needs the dev server.'}</div>
    <label class="mute" style="display:flex;gap:6px;margin-top:6px"><input id="eshowDone" type="checkbox"> Show done</label>
  </div>
</div>`);
document.body.classList.add('editing');

// Clicks in edit mode edit; they do not open the place card. Layer 31 holds nothing, so the card's raycast misses.

pickRay.layers.set(31);

const $ = id => document.getElementById(id);
const svg = $('eov');
const toast = msg => { const t = $('etoast'); t.textContent = msg; t.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => { t.style.display = 'none'; }, 2600); };

// ---------- camera and picking ----------

const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), ray = new THREE.Raycaster(), _v = new THREE.Vector3();
// On a relief the ray meets the plane at the land's height under its last hit, four times, so it settles on the land.

function groundAt(e) {
  ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1), camera);
  ground.constant = 0;
  if (!ray.ray.intersectPlane(ground, _v)) return null;
  for (let k = 0; RELIEF && k < 4; k++) { ground.constant = -landAt(_v.x, _v.z); if (!ray.ray.intersectPlane(ground, _v)) return null; }
  return [_v.x, _v.z];
}
const screen = ([x, z]) => {
  _v.set(x, RELIEF ? landAt(x, z) : 0, z).project(camera);
  return _v.z < 1 ? [(_v.x + 1) / 2 * innerWidth, (1 - _v.y) / 2 * innerHeight] : null;
};

// Top-down puts the target on the ground and the camera 300 to 1400 m over it. On a relief the ground stands up to
// 400 m high, so a camera at that height over sea level would sit under the hills.

let top = null;
function topDown(on) {
  releaseView();
  if (on && !top) {
    top = { pos: camera.position.clone(), target: controls.target.clone() };
    const t = controls.target.setY(RELIEF ? softAt(controls.target.x, controls.target.z) : 0), h = THREE.MathUtils.clamp(camera.position.distanceTo(t), 300, 1400);
    camera.position.set(t.x, t.y + h, t.z + .01);
  } else if (!on && top) {
    camera.position.copy(top.pos); controls.target.copy(top.target); top = null;
  }
  $('etop').classList.toggle('on', !!top);
}
$('etop').onclick = () => topDown(!top);

// ---------- state ----------

let sel = null, tool = 'move', drag = null, draft = [];
const push = () => { history.push(clone(DATA)); if (history.length > 100) history.shift(); };
const HINT = { place: '', block: ' · landmark: drag it onto another block', free: ' · free landmark: drag to move, the amber knob turns it' };
function select(slug) {
  sel = slug;
  const p = slug && bySlug[slug];
  $('ekv').hidden = !slug;
  $('esel').textContent = p ? p.title + HINT[p.lm ? p.free ? 'free' : 'block' : 'place'] : 'Click a footprint. Drag it to move, a corner to resize, the amber knob to rotate.';
  panel();
}
function panel() {
  judge();
  const p = sel && bySlug[sel];
  if (p) {
    const q = DATA[sel], s = seatOf(sel);
    $('kWorld').textContent = `${r1(s.x)}, ${r1(s.z)}`;
    $('kMap').textContent = toMap([s.x, s.z]).join(', ');
    if (document.activeElement !== $('kW')) $('kW').value = p.lm ? Math.round(s.w) : q.size[0];
    if (document.activeElement !== $('kD')) $('kD').value = p.lm ? Math.round(s.d) : q.size[1];
    if (document.activeElement !== $('kR')) $('kR').value = q.rot === null ? '' : Math.round(q.rot * DEG);
    $('kSnap').checked = !!q.snap;
    for (const id of ['kW', 'kD', 'kRnull', 'kSnap']) $(id).disabled = p.lm;
    $('kR').disabled = p.lm && !p.free;
  }

  // A landmark's rules: green when its spot is clear, red with each new reason, notes for those it had before.

  const v = p?.lm && VERDICT[sel];
  $('erules').hidden = $('elmRow').hidden = !p?.lm;
  if (v) $('erules').innerHTML = (v.bad.length ? v.bad.map(r => `<div class="bad">✕ ${esc(r.text)}</div>`).join('') : `<div class="ok">✓ Clear here</div>`)
    + v.old.map(r => `<div class="mute">· ${esc(r.text)} (as where it was built)</div>`).join('')
    + (p.lm && !offKit(sel) && changed(sel) ? '<div class="mute">Back at its kit spot: the rebuild picks its block.</div>' : '');
  if (p?.lm) $('elmRevert').disabled = !offKit(sel);
  checkState();
  const rows = EDITABLE.filter(p => changed(p.slug)).map(p => {
    const a = ORIG[p.slug], b = DATA[p.slug], d = [];
    if (p.lm && !offKit(p.slug)) d.push('back to its kit spot');
    else if (`${a.at}` !== `${b.at}`) d.push(`at <code>${b.at.map(Math.round).join(', ')}</code>`);
    if (!p.lm && `${a.size}` !== `${b.size}`) d.push(`size <code>${b.size.join(' × ')}</code>`);
    if (a.rot !== b.rot) d.push(`rot <code>${b.rot === null ? 'block' : Math.round(b.rot * DEG) + '°'}</code>`);
    if (!p.lm && a.snap !== b.snap) d.push(`snap <code>${b.snap ? 'on' : 'off'}</code>`);
    if (VERDICT[p.slug]?.bad.length) d.push(`<span style="color:#ff7a7a">${VERDICT[p.slug].bad.map(r => esc(r.text)).join(', ')}</span>`);
    return `<div class="chg" data-s="${p.slug}"><span><b>${esc(p.title)}</b><br>${d.join(' · ')}</span><button data-revert="${p.slug}" title="Undo this session's change">↺</button></div>`;
  });
  $('echgs').innerHTML = rows.join('') || 'None yet.';
}
$('echgs').onclick = e => {
  const r = e.target.closest('[data-revert]'), row = e.target.closest('[data-s]');
  if (r) { push(); DATA[r.dataset.revert] = clone(ORIG[r.dataset.revert]); panel(); }
  else if (row) select(row.dataset.s);
};
const edit = f => { if (!sel) return; push(); f(DATA[sel]); panel(); };
$('kW').onchange = () => edit(q => { q.size[0] = THREE.MathUtils.clamp(Math.round(+$('kW').value), 8, 600); });
$('kD').onchange = () => edit(q => { q.size[1] = THREE.MathUtils.clamp(Math.round(+$('kD').value), 8, 600); });
$('kR').onchange = () => edit(q => { q.rot = $('kR').value === '' ? bySlug[sel].lm ? bySlug[sel].canon.rot : null : +(+$('kR').value / DEG).toFixed(4); });
$('kRnull').onclick = () => edit(q => { q.rot = null; });
$('kSnap').onchange = () => edit(q => {

  // Turning snap off keeps the place where it stands now.

  if (!$('kSnap').checked) { const s = seatOf(sel); q.at = [r1(s.x), r1(s.z)]; q.rot = +s.a.toFixed(4); }
  q.snap = $('kSnap').checked;
});
$('eundo').onclick = () => { if (history.length) { DATA = history.pop(); panel(); } };

// Revert sends a landmark back to its kit spot. Its places.json entry goes on the next save.

$('elmRevert').onclick = () => edit(q => Object.assign(q, clone(bySlug[sel].canon)));

// ---------- drawing ----------

const pts = list => list.map(screen).filter(Boolean).map(p => p.map(Math.round).join(',')).join(' ');
function draw() {
  let fp = SPOTS.map(s => `<polygon class="spot${s.cell ? ' cell' : ''}" points="${pts(corners(s))}"/>`).join('');
  for (const p of EDITABLE) {
    const s = seatOf(p.slug), on = p.slug === sel, v = VERDICT[p.slug];
    fp += `<polygon class="fp${p.lm ? ' lm' : ''}${on ? ' sel' : ''}${changed(p.slug) ? ' chg' : ''}${v ? v.bad.length ? ' bad' : ' ok' : ''}" data-s="${p.slug}" data-h="move" points="${pts(corners(s))}"/>`;
    if (!on) continue;
    if (s.block) fp += `<polygon class="ghost" points="${pts(corners({ x: s.block.cx, z: s.block.cz, a: s.block.a, w: s.block.w, d: s.block.d }))}"/>`;
    const at = screen(DATA[p.slug].at);
    if (at) fp += `<circle class="at" cx="${at[0]}" cy="${at[1]}" r="3"/>`;
    if (p.lm && !p.free) continue;
    if (!p.lm) corners(s).forEach(c => { const q = screen(c); if (q) fp += `<rect class="h" data-h="size" x="${q[0] - 5}" y="${q[1] - 5}" width="10" height="10"/>`; });
    const k0 = screen(local(s, 0, s.d / 2)), k = screen(local(s, 0, s.d / 2 + Math.max(14, s.d * .25)));
    if (k0 && k) fp += `<line class="rl" x1="${k0[0]}" y1="${k0[1]}" x2="${k[0]}" y2="${k[1]}"/><circle class="rot" data-h="rot" cx="${k[0]}" cy="${k[1]}" r="7"/>`;
  }
  $('efps').innerHTML = fp;
  const show = $('eshowDone').checked;
  $('ereqs').innerHTML = REQS.map((r, i) => {
    if (r.status !== 'open' && !show) return '';
    const c = screen(r.poly_world.reduce((a, q) => [a[0] + q[0] / r.poly_world.length, a[1] + q[1] / r.poly_world.length], [0, 0]));
    return `<g class="req ${r.status}"><polygon points="${pts(r.poly_world)}"/>${c ? `<circle cx="${c[0]}" cy="${c[1]}" r="11"/><text x="${c[0]}" y="${c[1]}">${i + 1}</text>` : ''}</g>`;
  }).join('');
  $('edraft').innerHTML = draft.length ? `<polyline points="${pts(draft)}${draftClosed ? ' ' + pts([draft[0]]) : ''}"/>${draft.map(screen).filter(Boolean).map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="4"/>`).join('')}` : '';
  requestAnimationFrame(draw);
}

// ---------- dragging: move, size, rotate ----------

svg.addEventListener('pointerdown', e => {
  const h = e.target.dataset.h;
  if (!h || tool !== 'move') return;
  const slug = e.target.dataset.s ?? sel, g = groundAt(e);
  if (!g) return;
  if (slug !== sel) select(slug);
  push();
  const q = DATA[sel], s = seatOf(sel);
  drag = { h, off: [q.at[0] - g[0], q.at[1] - g[1]], s };
  if (h === 'move' && bySlug[sel].lm) startSweep(sel);
  controls.enabled = false;
  e.preventDefault();
});
addEventListener('pointermove', e => {
  if (!drag) return;
  const g = groundAt(e);
  if (!g) return;
  const q = DATA[sel], s = drag.s;
  if (drag.h === 'move') q.at = [r1(g[0] + drag.off[0]), r1(g[1] + drag.off[1])];

  // Corners resize about the centre; the knob sets rot so the place front faces it. Shift snaps to 15°.

  if (drag.h === 'size') {
    const dx = g[0] - s.x, dz = g[1] - s.z, c = Math.cos(s.a), n = Math.sin(s.a);
    q.size = [Math.abs(dx * c - dz * n) * 2, Math.abs(dx * n + dz * c) * 2].map(v => THREE.MathUtils.clamp(Math.round(v), 8, 600));
  }
  if (drag.h === 'rot') {
    let a = Math.atan2(g[0] - s.x, g[1] - s.z);
    const step = e.shiftKey ? Math.PI / 12 : Math.PI / 180;
    q.rot = +(Math.round(a / step) * step).toFixed(4);
  }
  panel();
});
addEventListener('pointerup', () => {
  if (!drag) return;

  // A block landmark's seat pins to its block's centre, so the rebuild finds that block first. Its own block undoes the move.

  const p = bySlug[sel];
  if (p.lm && !p.free && changed(sel)) {
    const b = seatOf(sel).block;
    if (b === p.block) DATA[sel] = clone(ORIG[sel]);
    else if (b) DATA[sel].at = [r1(b.cx), r1(b.cz)];
  }
  if (JSON.stringify(history.at(-1)) === JSON.stringify(DATA)) history.pop();
  drag = null; stopSweep(); controls.enabled = true; panel();
});

// ---------- save, copy, download ----------

// A landmark entry holds its world point, and a free landmark's also its turn. Only landmarks off their kit spot are
// written. A patch shows a landmark sent back to its kit spot as null: delete that key.

const entry = k => !k.startsWith('lm:') ? DATA[k] : !offKit(k) ? null : bySlug[k].free ? { at: DATA[k].at, rot: DATA[k].rot } : { at: DATA[k].at };
const patch = () => JSON.stringify(Object.fromEntries(EDITABLE.filter(p => changed(p.slug)).map(p => [p.slug, entry(p.slug)])), null, 2);
const full = () => Object.fromEntries(Object.keys(DATA).filter(k => !k.startsWith('lm:') || offKit(k)).map(k => [k, entry(k)]));
const download = (name, href) => { const a = document.createElement('a'); a.href = href; a.download = name; a.click(); };
const post = (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  .then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.error); return j; });

// The view, and where every landmark stood, survive the reload, so the rebuilt page can name landmarks that moved
// without an edit: a freed block can draw another landmark to it.

const remember = () => sessionStorage.setItem(KEY, JSON.stringify({ pos: camera.position.toArray(), target: controls.target.toArray(), top, sel, tool,
  stood: Object.fromEntries(LMS.map(p => [p.slug, [r1(p.built.x), r1(p.built.z)]])), edited: LMS.filter(p => changed(p.slug)).map(p => p.slug) }));

$('ecopy').onclick = () => navigator.clipboard.writeText(patch()).then(() => toast('Patch copied: the changed places.json entries'));
$('edl').onclick = () => download('places.json', URL.createObjectURL(new Blob([JSON.stringify(full(), null, 2) + '\n'], { type: 'application/json' })));

// A landmark that breaks a rule blocks the save until it moves, or Undo or ↺ takes it back.

async function save() {
  if (!API) return toast('No dev server: use Copy patch or Download');
  const bad = blocked();
  if (bad.length) return toast(`Not saved: ${bad.map(p => `${p.title}: ${VERDICT[p.slug].bad[0].text}`).join('; ')}`);
  try { await post('/api/places', full()); toast('Saved spikes/map/places.json'); return true; } catch (e) { toast(`Save failed: ${e.message}`); }
}
$('esave').onclick = save;

// Apply saves, then reloads, because places build into shared instanced meshes and cannot be rebuilt one by one.

$('eapply').onclick = async () => {
  if (!API) return toast('Apply needs the dev server. Use Copy patch or Download.');
  if (await save()) { remember(); location.reload(); }
};

// ---------- change requests ----------

let draftClosed = false;
for (const b of document.querySelectorAll('#ebar [data-tool]')) b.onclick = () => setTool(b.dataset.tool);
function setTool(t) {
  tool = t; draft = []; draftClosed = false; $('ereqForm').hidden = true;
  for (const b of document.querySelectorAll('#ebar [data-tool]')) b.classList.toggle('on', b.dataset.tool === t);
  document.body.classList.toggle('req-tool', t === 'req');
  if (t === 'req') toast('Click 3 or more points on the ground. Click the first point or press Enter to close.');
}

// A click (not a drag) on the canvas adds a point; clicking near the first point closes the polygon.

let downAt = null;
renderer.domElement.addEventListener('pointerdown', e => { downAt = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', e => {
  if (tool !== 'req' || draftClosed || !downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) return;
  const g = groundAt(e), first = draft[0] && screen(draft[0]);
  if (!g) return;
  if (draft.length >= 3 && first && Math.hypot(first[0] - e.clientX, first[1] - e.clientY) < 12) return closeDraft();
  draft.push([r1(g[0]), r1(g[1])]);
});
addEventListener('keydown', e => {
  if (tool !== 'req' || /^(TEXTAREA|INPUT)$/.test(e.target.tagName)) return;
  if (e.key === 'Enter' && draft.length >= 3) closeDraft();
  if (e.key === 'Escape') setTool('req');
  if (e.key === 'Backspace' && !draftClosed) draft.pop();
});

// District, sub-area and the nearest places and landmarks tell a later session which files to open.

function context(poly) {
  const [cx, cz] = poly.reduce((a, q) => [a[0] + q[0] / poly.length, a[1] + q[1] / poly.length], [0, 0]);
  const r = Math.max(250, ...poly.map(([x, z]) => Math.hypot(x - cx, z - cz))) + 150;
  const near = [...EDITABLE.map(p => ({ id: p.slug, x: p.x, z: p.z })), ...LANDMARK_SITES.map(l => ({ id: l.place?.slug ?? l.name, x: l.x, z: l.z }))]
    .map(o => ({ ...o, d: Math.hypot(o.x - cx, o.z - cz) })).filter(o => o.d < r).sort((a, b) => a.d - b.d).slice(0, 8).map(o => o.id);
  return { district: CITY.districts.find(d => insidePoly(cx, cz, d.poly))?.id ?? null, subarea: H.subareaAt(cx, cz, 1.5), near, cx, cz };
}
function closeDraft() {
  draftClosed = true;
  const c = context(draft);
  $('ereqCtx').textContent = [c.district, c.subarea, c.near.length && `near ${c.near.slice(0, 4).join(', ')}`].filter(Boolean).join(' · ');
  $('ereqForm').hidden = false;
  $('ereqText').focus();
}
$('ereqCancel').onclick = () => setTool('req');

// The screenshot is the canvas right after a render, with the polygon drawn on top.

function screenshot(poly) {
  composer.render();
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = renderer.domElement.width; c.height = renderer.domElement.height;
  g.drawImage(renderer.domElement, 0, 0);
  const k = c.width / innerWidth;
  g.beginPath();
  poly.map(screen).filter(Boolean).forEach(([x, y], i) => i ? g.lineTo(x * k, y * k) : g.moveTo(x * k, y * k));
  g.closePath();
  g.fillStyle = 'rgba(255, 170, 60, .15)'; g.fill();
  g.setLineDash([8 * k, 5 * k]); g.lineWidth = 2 * k; g.strokeStyle = '#ffb35f'; g.stroke();
  return c.toDataURL('image/png');
}
$('ereqSave').onclick = async () => {
  const text = $('ereqText').value.trim();
  if (!text) return toast('Type the request first');
  const c = context(draft), now = new Date(), off = -now.getTimezoneOffset();
  const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const stamp = new Date(now - now.getTimezoneOffset() * 6e4).toISOString().slice(0, 19)
    + `${off < 0 ? '-' : '+'}${String(Math.floor(Math.abs(off) / 60)).padStart(2, '0')}:${String(Math.abs(off) % 60).padStart(2, '0')}`;
  const slug = text.toLowerCase().replace(/[^a-z0-9]+/g, '-').split('-').filter(Boolean).slice(0, 5).join('-') || 'request';
  const request = {
    id: `${day}-${slug}`, status: 'open', created: stamp, text,
    district: c.district, subarea: c.subarea, near: c.near,
    poly_world: draft, poly_map: draft.map(toMap),
    camera: { pos: camera.position.toArray().map(r1), target: controls.target.toArray().map(r1) },
    screenshot: null, resolved: null,
  };
  const png = screenshot(draft);
  if (!API) {
    request.screenshot = `${request.id}.png`;
    download(`${request.id}.json`, URL.createObjectURL(new Blob([JSON.stringify(request, null, 2) + '\n'], { type: 'application/json' })));
    download(`${request.id}.png`, png);
    toast('Downloaded. Put both files in spikes/map/requests/.');
  } else {
    try {
      const r = await post('/api/requests', { request, png });
      request.id = r.id; request.screenshot = `${r.id}.png`;
      REQS.push(request);
      listRequests();
      toast(`Saved ${r.file}`);
    } catch (e) { return toast(`Save failed: ${e.message}`); }
  }
  $('ereqText').value = '';
  setTool('move');
};

function listRequests() {
  if (!API) return;
  const show = $('eshowDone').checked;
  const rows = REQS.map((r, i) => (r.status === 'open' || show) ? `<div class="chg" data-r="${i}"><span><b style="color:#ffb35f">#${i + 1}</b> ${esc(r.text)}</span><span class="mute">${esc(r.status)}</span></div>` : '').join('');
  $('ereqList').innerHTML = rows || 'None open.';
}
$('eshowDone').onchange = listRequests;
$('ereqList').onclick = e => {
  const r = REQS[e.target.closest('[data-r]')?.dataset.r];
  if (r) { camera.position.fromArray(r.camera.pos); controls.target.fromArray(r.camera.target); top = null; $('etop').classList.remove('on'); }
};

// ---------- landmark check ----------
// The dev server runs the checks on the saved files, so Check needs a landmark with no unsaved change. Its report
// outlives a reload: the page asks for it on start and polls while it runs.

let RUN = null;
function checkState() {
  const p = sel && bySlug[sel], busy = RUN?.running;
  $('echeck').disabled = !API || busy || !p?.lm || changed(sel);
  $('echeck').textContent = busy ? `Checking ${RUN.label}…` : p?.lm ? `Check ${p.title}` : 'Check';
}
function showRun() {
  const cls = l => /^(PASS|DONE: all)/.test(l) ? 'pass' : /^(FAIL|DONE: failed)/.test(l) ? 'fail' : /^==/.test(l) ? 'head' : '';
  const secs = RUN?.started && Math.round(((RUN.ended ?? Date.now()) - RUN.started) / 1000);
  $('echkOut').innerHTML = !RUN?.lines?.length ? '' : `<span class="head">${esc(RUN.label)} · ${secs} s${RUN.running ? ' so far' : ''}</span>\n`
    + RUN.lines.slice(-200).map(l => `<span class="${cls(l)}">${esc(l)}</span>`).join('\n');
  $('echkOut').scrollTop = 1e6;
  checkState();
}
async function poll() {
  RUN = await fetch('/api/check', { cache: 'no-store' }).then(r => r.json()).catch(() => null);
  showRun();
  if (RUN?.running) setTimeout(poll, 2000);
}
$('echeck').onclick = async () => {
  const p = bySlug[sel];
  try { await post('/api/check', { key: p.key, label: p.title }); toast(`Checking ${p.title}: 3–5 minutes`); poll(); }
  catch (e) { toast(`Check refused: ${e.message}`); }
};

// ---------- start: restore the view after Apply, else go top-down ----------

let back = null;
try { back = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); } catch {}
if (back) {
  camera.position.fromArray(back.pos); controls.target.fromArray(back.target);
  top = back.top && { pos: new THREE.Vector3().fromArray([back.top.pos.x, back.top.pos.y, back.top.pos.z]), target: new THREE.Vector3(back.top.target.x, back.top.target.y, back.top.target.z) };
  $('etop').classList.toggle('on', !!top);
  if (back.sel && DATA[back.sel]) select(back.sel);
  toast('Rebuilt from places.json');
  const drift = LMS.filter(p => back.stood?.[p.slug] && !back.edited.includes(p.slug) && Math.hypot(p.built.x - back.stood[p.slug][0], p.built.z - back.stood[p.slug][1]) > 1);
  $('eeffects').hidden = !drift.length;
  $('eeffects').textContent = `The rebuild also moved ${drift.map(p => p.title).join(', ')}.`;
} else {

  // First entry looks straight down from the pack's edit view.

  controls.target.set(...SETTING.camera.edit.target);
  camera.position.set(...SETTING.camera.edit.position);
  topDown(true);
}
for (const p of LMS) BUILT_RULES[p.slug] = new Set(rules(p.slug, p.built).map(r => r.k));
listRequests();
panel();
draw();
if (API) poll();
window.spike.edit = { DATA: () => DATA, seatOf, freeSpots, select, setTool, save, screen, rules, VERDICT, LMS };
