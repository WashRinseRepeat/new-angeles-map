// The map's one music player. In Auto the map picks the track: the pack's theme (the first track it lists) on the
// map, each line's track on its trains, and whatever a module asks for through tune(), such as the Beanstalk's
// climb and stations. Choose track plays one picked track everywhere, and the track list shows only then. The ♪
// button beside Settings opens the player, and its bars move while music plays. The choices persist.
// Web Audio loops a track without the gap an <audio> element leaves, and a new track crossfades over the old one.

import { SETTING } from './setting.js';
import { RIDE_AUDIO } from './ridesound.js';

const TRACKS = SETTING.music ?? [], BASE = TRACKS[0]?.file ?? null, FADE = 1.8, KEY = `${SETTING.storage}-music`;
const state = { auto: true, pick: BASE, on: true, vol: .7 };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };

// A first visit starts with the music off and keeps that choice, so the welcome tour's taps stay quiet. The ♪
// button turns it on.

try {
  const saved = localStorage.getItem(KEY);
  if (saved) Object.assign(state, JSON.parse(saved));
  else if (localStorage.getItem('rideMusic') === 'off') state.on = false;
  else if (!localStorage.getItem(`${SETTING.storage}-map-welcomed`)) { state.on = false; save(); }
} catch {}

// The track the map asks for right now. null means the theme.

let asked = null;
const names = {};

// name is shown for a track that SETTING.music does not list.

export function tune(key, name) {
  asked = key ?? null;
  if (key && name) names[key] = name;
  update();
}
const wanted = () => (state.on ? (state.auto ? asked ?? BASE : state.pick ?? BASE) : null);
const nameOf = key => TRACKS.find(t => t.file === key)?.name ?? names[key] ?? key?.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) ?? '';

// ---------- playback ----------

// The context starts on the visitor's first tap or key, since browsers block sound before one. A hidden page
// suspends it. On iOS the playback session keeps the music on with the silent switch set.

let actx = null, master = null, now = null;
const decoded = new Map();
function buffer(key) {
  const got = decoded.get(key) ?? fetch(`${RIDE_AUDIO}${key}.mp3`).then(r => (r.ok ? r.arrayBuffer() : null)).then(b => b && actx.decodeAudioData(b)).catch(() => null);
  decoded.delete(key);
  decoded.set(key, got);
  if (decoded.size > 3) decoded.delete(decoded.keys().next().value);
  return got;
}
function wake() {
  if (!actx) {
    actx = new AudioContext();
    master = actx.createGain();
    master.gain.value = state.vol ** 2;
    master.connect(actx.destination);
    try { navigator.audioSession.type = 'playback'; } catch {}
    actx.onstatechange = paint;
  }
  if (wanted() && !document.hidden) actx.resume().catch(() => {});
  update();
}
addEventListener('pointerdown', () => { if (wanted() && actx?.state !== 'running') wake(); }, { capture: true });
addEventListener('keydown', () => { if (wanted() && !actx) wake(); }, { capture: true });
document.addEventListener('visibilitychange', () => { if (!actx) return; if (document.hidden) actx.suspend().catch(() => {}); else if (wanted()) actx.resume().catch(() => {}); });

function update() {
  paint();
  if (!actx) return;
  const key = wanted();
  if ((now?.key ?? null) === key) return;
  const old = now;
  now = null;
  if (old?.src) { old.out.gain.setTargetAtTime(0, actx.currentTime, FADE / 4); old.src.stop(actx.currentTime + FADE * 2); }
  if (!key) return paint();
  if (actx.state !== 'running' && !document.hidden) actx.resume().catch(() => {});
  const mine = now = { key, src: null, out: null };
  buffer(key).then(buf => {
    if (now !== mine) return;
    if (!buf) { now = null; return paint(); }
    const src = actx.createBufferSource(), out = actx.createGain();
    src.buffer = buf;
    src.loop = true;
    out.gain.value = 0;
    src.connect(out).connect(master);
    src.start();
    out.gain.setTargetAtTime(1, actx.currentTime, FADE / 4);
    Object.assign(mine, { src, out });
    paint();
  });
}
const playing = () => !!(now?.src && actx?.state === 'running');

// The trains' own sounds (ridesound.js) share the context, which they start if the music is on, and fall silent
// while the music is paused.

export const audio = () => { if (!actx && state.on) wake(); return actx; };
export const musicOn = () => state.on;

// ---------- the player ----------

// mountMusic puts the ♪ button and its panel after the given element. onOpen closes the map's other panels.

let ui = null;
export function mountMusic(after, onOpen) {
  if (!TRACKS.length) return null;
  const btn = Object.assign(document.createElement('button'), { id: 'music', title: 'Music' });
  btn.innerHTML = '<svg class="note" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>'
    + '<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>';
  Object.entries({ 'aria-label': 'Music', 'aria-expanded': false, 'aria-controls': 'musicPanel' }).forEach(([k, v]) => btn.setAttribute(k, v));
  const panel = Object.assign(document.createElement('div'), { id: 'musicPanel', className: 'panel', hidden: true });
  let group = null;
  const list = TRACKS.map(t => {
    const head = t.group && t.group !== group ? `<li class="grp">${(group = t.group)}</li>` : '';
    return `${head}<li><button data-file="${t.file}"><span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>${t.name}</button></li>`;
  }).join('');
  panel.innerHTML = `<button id="musicClose" aria-label="Close music">×</button><h2>Music</h2>
    <div class="now"><button id="mPlay"></button><div><small id="mState"></small><b id="mNow"></b></div></div>
    <div class="seg" role="radiogroup" aria-label="How tracks are picked"><button role="radio" data-auto="1">Auto</button><button role="radio" data-auto="0">Choose track</button></div>
    <p class="hint" id="mHint"></p>
    <ol class="tracks">${list}</ol>
    <label class="vol">Volume <input type="range" id="mVol" min="0" max="100" aria-label="Music volume"></label>`;
  after.after(btn, panel);
  const $ = id => panel.querySelector(`#${id}`);
  $('mVol').value = Math.round(state.vol * 100);

  const show = on => {
    panel.hidden = !on;
    btn.setAttribute('aria-expanded', on);
    if (on) onOpen?.();
  };
  btn.onclick = () => show(panel.hidden);
  $('musicClose').onclick = () => show(false);
  addEventListener('keydown', e => { if (e.key === 'Escape') show(false); });
  $('mPlay').onclick = () => { state.on = !state.on; save(); wake(); };
  for (const b of panel.querySelectorAll('.seg button')) b.onclick = () => { state.auto = b.dataset.auto === '1'; if (!state.auto) state.pick = now?.key ?? state.pick; state.on = true; save(); wake(); };
  for (const b of panel.querySelectorAll('.tracks button')) b.onclick = () => { Object.assign(state, { auto: false, pick: b.dataset.file, on: true }); save(); wake(); };
  $('mVol').oninput = e => {
    state.vol = e.target.value / 100;
    master?.gain.setTargetAtTime(state.vol ** 2, actx.currentTime, .05);
    save();
  };
  ui = { btn, panel, $, show };
  paint();
  return ui;
}

function paint() {
  if (!ui) return;
  const { btn, panel, $ } = ui, key = wanted() ?? (state.auto ? asked ?? BASE : state.pick), on = playing();
  btn.classList.toggle('playing', on);
  $('mPlay').textContent = state.on ? '❚❚' : '▶';
  $('mPlay').setAttribute('aria-label', state.on ? 'Pause music' : 'Play music');
  $('mState').textContent = !state.on ? 'Paused' : on ? 'Now playing' : actx ? 'Loading' : 'Starts on your next tap';
  $('mNow').textContent = nameOf(key);
  for (const b of panel.querySelectorAll('.seg button')) b.setAttribute('aria-checked', (b.dataset.auto === '1') === state.auto);
  panel.querySelector('.tracks').hidden = state.auto;
  $('mHint').textContent = state.auto ? 'Auto plays the city theme, and changes tracks for train rides and the Beanstalk.' : 'Your track plays everywhere, on repeat.';
  for (const b of panel.querySelectorAll('.tracks button')) {
    b.classList.toggle('on', b.dataset.file === key);
    b.classList.toggle('playing', on && b.dataset.file === now?.key);
  }
}
