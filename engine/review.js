// Review mode, from the tuning panel's Feedback button or ?review=1. A drawer on the right keeps feedback notes, each saved with what
// the map shows at that moment: the camera, layer, open card, hour, graphics settings and, on a ride, an audio tour
// or the Beanstalk trip, the path and the second along it. A scrubber pauses and moves any such path (paths.js).
// The notes API (gen/feedback-store.mjs) saves one JSON per entry with its pictures: on the dev server (serve.mjs)
// into spikes/map/feedback/, on the live site into the VPS's map-feedback service behind Nic's login. A Claude
// session reads both (feedback/README.md). Every entry keeps a link that opens the map at the same spot, paused.

import { PATHS, activePath } from './paths.js';
import { SHOTS, TUNE_KEY, setLayer, layer, viewText } from './ui.js';
import { OPT, QUALITY, camera, controls, renderer } from './render.js';
import { DAY } from './daylight.js';

document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('review.css', import.meta.url).href }));
document.body.insertAdjacentHTML('beforeend', `
<aside id="fb" class="panel">
  <div class="hd"><h1>Feedback</h1><span id="fbCount"></span><button id="fbShowDone"></button><button id="fbHide" aria-label="Hide the feedback drawer">–</button></div>
  <div id="fbLog"></div>
  <div id="fbComp">
    <div id="fbLive"></div>
    <div id="fbAtt"></div>
    <textarea id="fbText" placeholder="Type a note. Paste tuning JSON or a screenshot here." aria-label="Feedback note"></textarea>
    <div class="row"><label><input type="checkbox" id="fbSnap" checked> Add a picture of the view</label><button id="fbSend" class="on">Add ⏎</button></div>
  </div>
</aside>
<button id="fbOpen" class="panel" hidden>Feedback</button>
<div id="scrub" class="panel" hidden>
  <div class="top"><span class="kicker" id="scKind"></span><h2 id="scName"></h2><span id="scSub"></span><button id="scNote" class="on">✎ Note at this spot</button></div>
  <div id="scTrack"><div class="rail"></div><div class="fill"></div><div class="knob"></div></div>
  <div class="row">
    <button id="scPlay" aria-label="Play or pause the path">▶</button>
    <button data-step="-1">−1 s</button><button data-step="-0.1">−0.1</button>
    <span id="scT"></span>
    <button data-step="0.1">+0.1</button><button data-step="1">+1 s</button>
    <span class="sp"></span><span class="keys"><kbd>space</kbd> pause · <kbd>,</kbd> <kbd>.</kbd> step · drag to scrub</span>
  </div>
</div>
<div id="fbZoom" hidden><img alt=""></div>
<div id="fbToast" hidden></div>`);

const $ = id => document.getElementById(id);
const KIND = { ride: 'Maglev ride', tour: 'Audio tour', trip: 'Beanstalk', tubelev: 'Tube-lev ride' };
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => `&${{ '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot' }[c]};`);
const fmt = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const pad = n => String(n).padStart(2, '0');
const hhmm = h => `${pad(Math.floor(h) % 24)}:${pad(Math.floor(h % 1 * 60))}`;
let entries = [], showDone = false, atts = [], apiOk = true, marks = null, marksLen = 0;

// The dev server answers at /api/; the live site at /beanstalkarchive/api/, next to the map's folder.

const DEV = location.pathname.includes('/spikes/'), API = DEV ? '/api/' : new URL('../api/', location.href).pathname;

const toast = (html, ms = 3500) => { const t = $('fbToast'); t.innerHTML = html; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => { t.hidden = true; }, ms); };
const api = async (path, body) => {
  const r = await fetch(`${API}${path}`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  if (!r.ok) throw Object.assign(new Error((await r.json().catch(() => ({}))).error ?? r.status), { status: r.status });
  return r.json();
};

// ---------- drawer ----------

const setOpen = on => { $('fb').hidden = !on; $('fbOpen').hidden = on; document.body.classList.toggle('fbOpen', on); };
export const showReview = () => setOpen(true);
$('fbHide').onclick = () => setOpen(false);
$('fbOpen').onclick = () => setOpen(true);
setOpen(true);
$('fbShowDone').onclick = () => { showDone = !showDone; render(); };

// The context of the moment: everything a later session needs to see the same frame.

function cardShown() {
  const c = [...document.querySelectorAll('#card, .card')].find(el => el.getClientRects().length && getComputedStyle(el).display !== 'none');
  return c ? { title: c.querySelector('h2')?.textContent.trim() ?? '', kicker: c.querySelector('.kicker')?.textContent.trim() ?? '' } : null;
}
function context() {
  const p = activePath();
  let tuning = {};
  try { tuning = JSON.parse(localStorage.getItem(TUNE_KEY)) ?? {}; } catch {}
  return {
    page: location.pathname.split('/').pop() || 'index.html',
    view: viewText(),
    layer,
    hour: DAY ? +DAY.hour.toFixed(2) : null,
    card: cardShown(),
    path: p && { kind: p.kind, name: p.name(), at: +p.at().toFixed(2), len: +p.len().toFixed(2), where: p.sub(), link: p.link() },
    graphics: { ...Object.fromEntries(Object.entries(QUALITY).filter(([, v]) => typeof v !== 'object')), cap4k: OPT.budget, dpr: renderer.getPixelRatio() },
    tuning,
    window: [innerWidth, innerHeight],
  };
}
function replayUrl(c) {
  const u = new URL(location.origin + location.pathname);
  u.searchParams.set('review', '1');
  if (!c.path) u.searchParams.set('view', c.view);
  if (c.layer !== 'all') u.searchParams.set('layer', c.layer);
  if (c.hour != null) u.searchParams.set('time', hhmm(c.hour));
  for (const [k, v] of Object.entries(c.path?.link ?? {})) u.searchParams.set(k, v);
  return u.href;
}
const chips = c => [
  c.path && `<span class="path">${KIND[c.path.kind]}: ${esc(c.path.name)} @ ${fmt(c.path.at)}</span>`,
  c.card && `<span>card: ${esc(c.card.title)}</span>`,
  c.hour != null && `<span>${hhmm(c.hour)}</span>`,
  c.layer !== 'all' && `<span>layer ${esc(c.layer)}</span>`,
  `<span>${c.graphics.level}${c.graphics.mode === 'auto' ? ' (auto)' : ''}</span>`,
  Object.keys(c.tuning).length && `<span>${Object.keys(c.tuning).length} tuned</span>`,
  `<span title="${c.view}">View ${c.view.split(',').slice(0, 3).join(',')}…</span>`,
].filter(Boolean).join('');

function render() {
  const open = entries.filter(e => e.status === 'open').length, done = entries.length - open;
  $('fbCount').textContent = apiOk === true ? `${open} open` : '';
  $('fbShowDone').textContent = showDone ? 'Hide done' : `Show done (${done})`;
  $('fbShowDone').hidden = !done;
  const shown = entries.filter(e => showDone || e.status === 'open');
  $('fbLog').innerHTML = apiOk === 'login' ? '<p class="warn">Notes save only with Nic\'s login. <button id="fbLogin">Sign in</button></p>'
    : !apiOk ? `<p class="warn">${DEV ? 'Saving needs the map\'s dev server. Run <code>node spikes/map/gen/serve.mjs</code> and open the map from it.' : 'The notes service does not answer.'}</p>`
    : !shown.length ? '<p class="empty">No open notes. Type one below. It saves with the view, the hour and the graphics settings.</p>'
    : shown.map(e => `
    <div class="msg ${e.status}" data-id="${e.id}">
      ${e.text ? `<div class="txt">${esc(e.text)}</div>` : ''}
      ${(e.json ?? []).map(j => `<details><summary>Pasted values · ${Object.keys(j).length}</summary><pre>${esc(JSON.stringify(j, null, 1))}</pre></details>`).join('')}
      ${e.pictures?.length ? `<div class="shots">${e.pictures.map(p => `<img src="${API}feedback/files/${p}" alt="">`).join('')}</div>` : ''}
      <div class="ctx">${chips(e.context)}</div>
      ${e.resolved?.note ? `<div class="reply">Claude: ${esc(e.resolved.note)}</div>` : ''}
      <div class="acts"><span class="id">${e.id}</span><button data-act="go">↺ Go there</button>
        <button data-act="done">${e.status === 'done' ? 'Reopen' : '✓ Done'}</button><button data-act="del">Delete</button></div>
    </div>`).join('');
  $('fbLog').scrollTop = 1e6;
  marks = null;
}

// The list reloads every 10 s while the page shows, so entries a Claude session marks done turn up with its note.
// It stops while signed out, so a declined login does not ask again on its own.

let loaded = '';
async function load() {
  let list = entries;
  try { list = await api('feedback'); apiOk = true; } catch (err) { apiOk = err.status === 401 ? 'login' : false; }
  const key = JSON.stringify([apiOk, list]);
  if (key === loaded) return;
  loaded = key;
  entries = list;
  render();
}
load();
setInterval(() => { if (!document.hidden && apiOk === true) load(); }, 10000);

$('fbLog').onclick = async e => {
  if (e.target.id === 'fbLogin') return load();
  if (e.target.tagName === 'IMG') { $('fbZoom').querySelector('img').src = e.target.src; $('fbZoom').hidden = false; return; }
  const act = e.target.dataset.act, id = e.target.closest('.msg')?.dataset.id, ent = entries.find(x => x.id === id);
  if (!act || !ent) return;
  try {
    if (act === 'go') return goTo(ent);
    if (act === 'done') Object.assign(ent, (await api('feedback/status', { id, status: ent.status === 'done' ? 'open' : 'done' })).entry);
    if (act === 'del') {
      if (!confirm('Delete this note? Its files move to the notes folder\'s .trash/.')) return;
      await api('feedback/delete', { id });
      entries.splice(entries.indexOf(ent), 1);
    }
    render();
  } catch (err) { toast(`Failed: ${esc(err.message)}`); }
};
$('fbZoom').onclick = () => { $('fbZoom').hidden = true; };

// ---------- composer ----------
// A pasted or dropped image becomes a picture. Pasted text that parses as a JSON object becomes a values block,
// such as the tuning panel's Copy values. Other text stays in the note.

const addImage = file => { const r = new FileReader(); r.onload = () => { atts.push({ img: r.result }); drawAtt(); }; r.readAsDataURL(file); };
$('fbText').addEventListener('paste', e => {
  const img = [...e.clipboardData.items].find(i => i.type.startsWith('image/'));
  if (img) { e.preventDefault(); return addImage(img.getAsFile()); }
  try {
    const j = JSON.parse(e.clipboardData.getData('text'));
    if (j && typeof j === 'object') { e.preventDefault(); atts.push({ json: j }); drawAtt(); }
  } catch {}
});
$('fbText').addEventListener('dragover', e => e.preventDefault());
$('fbText').addEventListener('drop', e => {
  const files = [...e.dataTransfer.files].filter(f => f.type.startsWith('image/'));
  if (files.length) { e.preventDefault(); files.forEach(addImage); }
});
function drawAtt() {
  $('fbAtt').innerHTML = atts.map((a, i) => `<span class="a">${a.img ? `<img src="${a.img}" alt="">` : `Pasted values · ${Object.keys(a.json).length}`}<i data-rm="${i}" title="Remove">×</i></span>`).join('');
}
$('fbAtt').onclick = e => { if (e.target.dataset.rm) { atts.splice(+e.target.dataset.rm, 1); drawAtt(); } };

// The picture of the view is the canvas right after the next drawn frame, scaled to at most 1600 px wide as JPEG.
// Labels and panels are HTML over the canvas, so the picture leaves them out.

const snapView = () => new Promise(done => SHOTS.push(c => {
  const k = Math.min(1, 1600 / c.width), out = document.createElement('canvas');
  out.width = Math.round(c.width * k); out.height = Math.round(c.height * k);
  out.getContext('2d').drawImage(c, 0, 0, out.width, out.height);
  done(out.toDataURL('image/jpeg', .9));
}));

async function send() {
  const text = $('fbText').value.trim();
  if (!text && !atts.length) return toast('Type a note or paste something first');
  if (apiOk !== true) return toast(apiOk === 'login' ? 'Sign in first' : DEV ? 'Saving needs <code>node spikes/map/gen/serve.mjs</code>' : 'The notes service does not answer');
  const now = new Date(), c = context();
  const id = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const pictures = [...$('fbSnap').checked ? [await snapView()] : [], ...atts.filter(a => a.img).map(a => a.img)];
  const entry = { id, status: 'open', created: now.toISOString(), text, json: atts.filter(a => a.json).map(a => a.json), context: c, replay: replayUrl(c), resolved: null };
  $('fbSend').disabled = true;
  try {
    const r = await api('feedback', { entry, pictures });
    entries.push(r.entry);
    $('fbText').value = ''; atts = []; drawAtt();
    render();
    toast(`Saved <code>${r.file}</code>`);
  } catch (err) { toast(`Save failed: ${esc(err.message)}`); }
  $('fbSend').disabled = false;
}
$('fbSend').onclick = send;
$('fbText').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });

// ---------- going back to a spot ----------
// A path entry starts or seeks its path. A free-camera entry puts the camera back on its View. Both set the layer
// and the hour.

const hourSlider = () => document.querySelector('#sliders input[aria-label="Time of day"]');
function setHour(h) {
  const el = hourSlider();
  if (!DAY || !el || h == null) return;
  el.value = h;
  el.dispatchEvent(new Event('input'));
  el.dispatchEvent(new Event('change'));
}
function setView(v) {
  const [x, y, z, tx, ty, tz] = v.split(',').map(Number);
  camera.position.set(x, y, z);
  controls.target.set(tx, ty, tz);
  camera.lookAt(controls.target);
  controls.update();
}
const tripTab = () => document.querySelector('#nav [data-tab=offworld]');
// A ride link with beanstalk=moon is a tube-lev ride. Its path exists once the Moon has built, which can take minutes,
// and it runs at the Moon's stop, so the Beanstalk trip that brought the visitor there keeps going.

const kindOf = q => q.has('ride') ? (q.get('beanstalk') === 'moon' ? 'tubelev' : 'ride') : q.has('listen') ? 'tour' : q.has('trip') ? 'trip' : null;
async function startPath(q) {
  const kind = kindOf(q);
  if (!kind) return;
  if (kind === 'trip' && !PATHS.trip) {
    tripTab()?.click();
    for (let i = 0; i < 300 && !PATHS.trip; i++) await new Promise(done => setTimeout(done, 100));
  }
  for (let i = 0; i < 3000 && kind === 'tubelev' && !PATHS.tubelev; i++) await new Promise(done => setTimeout(done, 100));
  if (!PATHS[kind]) throw new Error(`${KIND[kind]} is not available on this page`);
  for (const p of Object.values(PATHS)) if (p !== PATHS[kind] && p.live() && !(kind === 'tubelev' && p === PATHS.trip)) p.stop();
  await PATHS[kind].start(q);
}
async function goTo(ent) {
  const c = ent.context;
  if (c.layer !== layer) setLayer(c.layer);
  setHour(c.hour);
  if (!c.path) return setView(c.view);
  const p = activePath();
  if (p?.kind === c.path.kind && p.name() === c.path.name) return p.seek(c.path.at);
  if (c.path.kind === 'tubelev' && !document.body.classList.contains('moon')) return location.assign(replayUrl(c));
  p?.pause(true);
  toast(`Starting ${esc(c.path.name)}…`);
  await startPath(new URLSearchParams(c.path.link));
}

// A replay link (?review=1&ride=…&at=…, &trip=…, or ?listen=…&at=…, which audiotour.js opens itself) starts its
// path once the map runs. Only review links replay, because a public ride link boards its ride itself.

const Q = new URLSearchParams(location.search);
if (!$('welcome')?.hidden) $('wSkip')?.click();
if (Q.get('review') === '1' && (Q.has('ride') || Q.has('trip'))) setTimeout(() => startPath(Q).catch(err => toast(`Replay failed: ${esc(err.message)}`, 8000)), 500);

// ---------- scrubber ----------

const track = $('scTrack');
let shownPath = null, drag = null, seekAt = 0, pending = null;

function seek(p, s) {
  p.seek(Math.max(0, Math.min(p.len(), s)));
  draw(p);
}

// A Beanstalk seek replays the trip without drawing, so while dragging it runs at most every 150 ms; the last
// position always lands on release.

function seekDrag(p, s) {
  if (p.kind !== 'trip' || performance.now() - seekAt > 150) { seekAt = performance.now(); pending = null; seek(p, s); }
  else pending = s;
}
const posAt = e => { const r = track.getBoundingClientRect(); return (e.clientX - r.left) / r.width * shownPath.len(); };
track.onpointerdown = e => {
  const p = shownPath;
  if (!p) return;
  if (e.target.classList.contains('mark')) return seek(p, +e.target.dataset.t);
  p.pause(true);
  drag = true;
  track.setPointerCapture(e.pointerId);
  seekDrag(p, posAt(e));
};
track.onpointermove = e => { if (drag && shownPath) seekDrag(shownPath, posAt(e)); };
track.onpointerup = () => { drag = false; if (pending != null && shownPath) seek(shownPath, pending); pending = null; };
const stepBy = d => { const p = shownPath; if (p) seek(p, p.at() + d); };
for (const b of document.querySelectorAll('#scrub [data-step]')) b.onclick = () => stepBy(+b.dataset.step);
$('scPlay').onclick = () => { const p = shownPath; if (p) { p.pause(!p.paused()); draw(p); } };
$('scNote').onclick = () => { shownPath?.pause(true); setOpen(true); $('fbText').focus(); };

// Space, comma and period act on the path unless a text field has the keys. The capture listener runs before
// the audio tour's own space key.

addEventListener('keydown', e => {
  const p = shownPath;
  if (!p || e.target.matches?.('input, textarea, select') || e.metaKey || e.ctrlKey) return;
  if (e.key === ' ') { e.preventDefault(); e.stopPropagation(); $('scPlay').click(); }
  if (e.key === ',' || e.key === '.' || e.key === '<' || e.key === '>') {
    e.preventDefault();
    stepBy((e.key === ',' || e.key === '<' ? -1 : 1) * (e.shiftKey ? 1 : .1));
  }
}, true);

function build(p) {
  const len = p.len() || 1, w = track.clientWidth || 600;
  track.querySelectorAll('.st, .mark').forEach(n => n.remove());

  // A stop's name shows only where the name before it has ended.

  let free = -1e9;
  for (const { t, name, minor } of p.ticks()) {
    const x = t / len * 100, px = x / 100 * w, label = !minor && px >= free;
    if (label) free = px + 10 + name.length * 6.2;
    track.insertAdjacentHTML('beforeend', `<div class="st${minor ? ' minor' : ''}" style="left:${x}%" title="${esc(name)} · ${fmt(t)}">${label ? `<b>${esc(name)}</b>` : ''}</div>`);
  }
  for (const e of entries) {
    const c = e.context.path;
    if (c?.kind !== p.kind || c.name !== p.name() || (e.status === 'done' && !showDone)) continue;
    track.insertAdjacentHTML('beforeend', `<div class="mark ${e.status}" style="left:${c.at / len * 100}%" data-t="${c.at}" title="${esc(e.text)}"></div>`);
  }
  marks = p;
  marksLen = p.len();
}
function draw(p) {
  const len = p.len() || 1, k = Math.min(100, p.at() / len * 100);
  track.querySelector('.fill').style.width = track.querySelector('.knob').style.left = `${k}%`;
  $('scT').textContent = `${fmt(p.at())} / ${fmt(len)}`;
  $('scPlay').textContent = p.paused() ? '▶' : '❚❚';
  $('scSub').textContent = p.sub();
}

// Each frame the scrubber follows whichever path runs, and the composer shows what an entry would save.

let liveAt = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const p = activePath();
  if (p !== shownPath) {
    shownPath = p;
    $('scrub').hidden = !p;
    document.body.classList.toggle('scrubbing', !!p);
    if (p) { $('scKind').textContent = KIND[p.kind]; marks = null; }
  }
  if (p) {
    if (marks !== p || marksLen !== p.len() || $('scName').textContent !== p.name()) { $('scName').textContent = p.name(); build(p); }
    draw(p);
  }
  if (now - liveAt > 250) {
    liveAt = now;
    const c = context();
    $('fbLive').innerHTML = `Saves with: ${c.path ? `<b>${esc(c.path.name)} @ ${fmt(c.path.at)}</b> · ` : ''}${c.card ? `card ${esc(c.card.title)} · ` : ''}`
      + `View ${c.view.split(',').slice(0, 3).join(',')}…${c.hour != null ? ` · ${hhmm(c.hour)}` : ''} · ${c.graphics.level}`;
  }
}
addEventListener('resize', () => { marks = null; });
requestAnimationFrame(loop);
