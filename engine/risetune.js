// The Loading tab of the tuning panel: a slider for each time of the loading animation (rise.js), and a player that runs
// the animation again over the finished map, from any checkpoint. "?" opens the panel, on a touch screen four quick taps
// on the "?" button. Copy values includes these times under rise.

import { CAN, LAYERS, TIMES, VIEW, saveKey, stage, times } from './rise.js';
import { camera, controls } from './render.js';
import { tuneGroup } from './ui.js';

const ROWS = [
  ['black', 'Black before the Root', 0, 3, .05, 'The empty screen at the start.'],
  ['root', 'Root builds for', .3, 5, .05, 'From the first letters at the ground to the finished crown.'],
  ['rest', 'Root to stalk', -1, 3, .05, 'The pause between the finished Root and the stalk. Below 0 the stalk starts before the Root is done.'],
  ['stalk', 'Stalk grows for', .2, 3, .05, 'How long the stalk takes to shoot up into the sky.'],
  ['land', 'Stalk to first ring', 0, 5, .05, 'From the finished stalk to the moment the first pulse hits the ground.'],
  ['fall', 'A pulse falls for', .4, 4, .05, 'How long a pulse takes from the sky to the ground. It starts far above the picture.'],
  ['gap', 'Time between pulses', 1, 10, .1, 'From the start of one pulse to the start of the next.'],
  ['ring', 'Ring reaches the edge in', .8, 10, .1, 'How long a ring takes from the Root to the edge of the city. The first one draws the grid, or brings the first layer.'],
  ['wait', 'Ring to first buildings', 0, 4, .05, 'The pause between the first ring and the first buildings beside the Root.'],
  ['spread', 'Building reaches the edge in', .8, 12, .1, 'How long the building work takes to spread to the edge of the city. Longer than the ring leaves the bare grid visible for longer.'],
  ['build', 'One building takes', .3, 5, .05, 'From the first letters at a site to the closed walls.'],
  ['leave', 'First ring to camera start', -3, 4, .05, 'When the camera leaves the Root. Below 0 it leaves before the first ring sets out.'],
  ['flight', 'Camera flight takes', 1, 12, .1, 'How long the camera takes to the opening view. The last pulse waits until it has arrived.'],
  ['reveal', 'Reveal takes', 1, 10, .1, 'How long the last ring takes to uncover the finished city.'],
], READY = 9;

// The checkpoints name moments of the worker's timeline.

const POINTS = [['black', 'Start'], ['root', 'Root'], ['stalk', 'Stalk'], ['first', 'First pulse'], ['ring', 'First ring'], ['build', 'Buildings'], ['stands', 'Opening view'], ['final', 'Last pulse'], ['reveal', 'Reveal']];
const page = document.documentElement, el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const frames = n => new Promise(r => { const f = () => n-- ? requestAnimationFrame(f) : r(); f(); });
let ready = READY, player = null, soon = 0;

function changed() {
  if (!player) return;
  clearTimeout(soon);
  soon = setTimeout(() => player?.run(), 350);
}

async function open(point = 'black') {
  if (player) return player.run(point);
  const stop = () => { clearTimeout(soon); set?.close(); bar.remove(); player = null; RISE.still = false; page.classList.remove('replay'); };
  const RISE = globalThis.RISE ??= {}, toggle = el('button', { ariaLabel: 'Play or pause' }), time = el('output'), line = el('input', { type: 'range', min: 0, step: .01, ariaLabel: 'Time' }), chips = el('div', { className: 'points' });
  const bar = el('div', { id: 'risePlay' }, el('div', { className: 'line' }, toggle, line, time, el('button', { textContent: '×', ariaLabel: 'Close the player', onclick: stop })), chips);
  let set = null, playing = true, at = 0, plan = '', points = [];
  player = {
    from: point,
    run(p = this.from) { this.from = p; set?.send({ times, readyAt: ready, from: p }); },
  };
  toggle.onclick = () => at >= +line.max - .02 ? player.run('black') : set.send({ play: !playing });
  line.oninput = () => set.send({ seek: +line.value });
  page.classList.add('replay');
  document.body.append(bar);

  // The map shows through at the reveal, so it takes the opening view, draws it and then stands still.

  camera.position.set(...VIEW.eye); controls.target.set(...VIEW.target); controls.update();
  RISE.still = false; RISE.front = true;
  await frames(6);
  if (!player) return;
  set = stage(m => {
    if (m.failed) { console.warn('rise:', m.failed); return stop(); }
    if (m.line) show(m);
  }, true);
  player.run();

  function show({ at: t, line: L, playing: on }) {
    at = t; playing = on; RISE.still = t < L.end;
    toggle.textContent = on ? '❚❚' : '▶';
    line.max = L.end; if (document.activeElement !== line || on) line.value = t;
    const next = JSON.stringify(L);
    if (next !== plan) {
      plan = next;
      points = POINTS.map(([key, name]) => ({ key, name, when: L[key] })).filter(p => Number.isFinite(p.when)).sort((a, b) => a.when - b.when);
      chips.replaceChildren(...points.map(p => p.chip = el('button', { onclick: () => player.run(p.key) }, p.name, el('small', { textContent: p.when.toFixed(2) }))));
    }
    const now = points.findLast(p => p.when <= t + 1e-6);
    for (const p of points) p.chip.classList.toggle('on', p === now);
    time.textContent = `${t.toFixed(2)} s · +${(t - (now?.when ?? 0)).toFixed(2)}`;
  }
}

// The browser keeps a built city (citycache.js), so a first visit drops that copy before it loads the page again.

const load = () => { location.href = location.pathname + (LAYERS.length ? `?rise=${LAYERS}` : ''); };
const fresh = () => { const r = indexedDB.deleteDatabase('map-city'); r.onsuccess = r.onerror = r.onblocked = load; };

if (CAN) {
  const box = tuneGroup('Loading', [
    ...ROWS.map(([key, name, min, max, step, info]) => [saveKey(key), `${name} (s)`, min, max, step, TIMES[key], info, v => { times[key] = v; changed(); }]),
    ['rise.ready', 'Map is ready after (s)', 1, 40, .5, READY, 'For the player only: when the map counts as loaded. The last pulse comes then, or when the camera has arrived. A real load takes the time it takes.', v => { ready = v; changed(); }],
  ]);
  box.prepend(el('div', { className: 'row' }, el('button', { textContent: '▶ Play the loading animation', onclick: () => open() })),
    el('div', { className: 'note', textContent: 'A changed slider plays again from the last checkpoint you chose. This device also uses the times when it loads the map.' }));
  box.append(el('div', { className: 'row' }, el('button', { textContent: 'Load as first visit', onclick: fresh }), el('button', { textContent: 'Load as repeat visit', onclick: load })));
}
