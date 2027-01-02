// Player navigation: search, atlas, session tours, minimap and filter chips.

import * as THREE from 'three';
import { CENTRE_PLACE, CITY, PLACES, SITE, centroidOf, slugOf } from './core.js';
import { SETTING, atRoot, inPack } from './setting.js';
import { camera, controls, scene } from './render.js';
import { insidePoly } from './grammar.js';
import { groundAt } from './relief.js';
import { FIND_FAMILIES, FOCUS, LANDMARK_SITES } from './api.js';
import { DISTRICT_LABELS, LOCAL, card, flyTo, hideCard, loadLayer, pins, refreshPicture, select, viewPlace } from './ui.js';
import { fireworks } from './fireworks.js';
import { EPISODES, initAudioTour, resumeAt, startAudioTour, stopAudioTour } from './audiotour.js';
import { LINES, startRide, stopRide } from './ride.js';
import { closeTrainMap, openTrainMap } from './trainmap.js';
import { OFFWORLD } from './offworld.js';
import { REVIEW, kindOf, startPath } from './paths.js';
import { endOnboard, guideAt, initOnboard, onboarding, startOnboard } from './onboard.js';

const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => `&${{ '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot' }[c]};`);
// ui.js imports this module, so its bindings are read only after it loads.

const site = () => LOCAL ? 'http://localhost:1313/' : '../';
const phone = () => matchMedia('(max-width: 600px), (max-height: 500px)').matches;
const V = (x, z, y = 0) => new THREE.Vector3(x, y, z);

// District outlines and tour routes take the theme's accent colour from ui.css.

const ACCENT = new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#7ff3ff');

// Places with a card: campaign pins, the centre landmark and landmarks with a slug.

const CARDS = [...PLACES, CENTRE_PLACE, ...LANDMARK_SITES.map(l => l.place).filter(Boolean)].filter(p => p?.top);
const bySlug = new Map(CARDS.map(p => [p.slug, p]));

const DISTRICTS = CITY.districts.map(d => {
  const xs = d.poly.map(p => p[0]), zs = d.poly.map(p => p[1]);
  const [cx, cz] = centroidOf(d.poly);
  return { ...d, cx, cz, size: Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)), places: [], marks: [] };
});
const districtAt = (x, z) => DISTRICTS.find(d => insidePoly(x, z, d.poly));

// District names show without the trailing "District".

export const nameOf = d => d.name.replace(/\s+District$/i, '');

// Offshore builds sit outside every outline. They belong to the district with the closest outline point, unless
// the landmark names its own area.

const districtNear = (x, z) => districtAt(x, z) ?? DISTRICTS.reduce((a, d) => {
  const g = Math.min(...d.poly.map(([px, pz]) => Math.hypot(px - x, pz - z)));
  return g < a.g ? { d, g } : a;
}, { d: null, g: Infinity }).d;
for (const p of CARDS) if (p !== CENTRE_PLACE) districtAt(p.x ?? p.top.x, p.z ?? p.top.z)?.places.push(p);
// A landmark without a label, such as a second block of a larger site, stays out of the lists.

for (const l of LANDMARK_SITES) if (l.el) districtNear(l.x, l.z)?.marks.push(l);

// Category chips. Campaign places fall into a group by their free-text type; landmarks carry one from their card.

const TYPES = { food: /bar|caf|noodle|food|restaurant/i, shop: /shop|market|outfit/i, corp: /corp|industr|facility|lab/i };
const typeOf = p => Object.keys(TYPES).find(k => TYPES[k].test(p.type ?? ''));

// ---------- district and landmark cards ----------

let LORE = { districts: {}, landmarks: {} };

// A card's text runs on into its crew paragraphs, the campaign's history at that spot. The public copy has none.

const loreText = lore => lore && [lore.text, lore.crew ?? []].flat();
const districtCard = d => {
  const lore = LORE.districts[d.id], page = pageOf(d);
  return { title: nameOf(d), district: 'District', type: lore?.kicker, summary: loreText(lore) ?? SUMMARY[d.id] ?? '',
    link: page && `${site()}locations/${page.slug}/`, view: () => showDistrict(d) };
};
const markCard = l => {
  const lore = LORE.landmarks[l.name], base = l.place ?? { title: l.name, top: V(l.x, l.z, l.y), ground: groundAt(l.x, l.z), frame: l.frame };
  return Object.assign(base, { district: l.area ?? (districtNear(l.x, l.z) ? nameOf(districtNear(l.x, l.z)) : ''), type: lore?.kicker ?? base.type, summary: loreText(lore) ?? base.summary ?? '' });
};
const openMark = l => select(markCard(l));

// ---------- dungeon cards ----------

// A pack layer's cards file holds the cards for its module's labels. Layers that share a module share one file.
// A label whose card key has a card opens it on the label's level: the layer of that module whose label band
// holds the label. The card's camera looks down into the place from a little above its label.

const LAYER_DEFS = Object.entries(SETTING.layers ?? {});
const UNDER = new Map(LAYER_DEFS.filter(([, L]) => L.cards).map(([k, L]) => [L.module, { module: L.module, file: L.cards, first: k, lore: null, mod: null }]));
const levelOf = (module, y) => LAYER_DEFS.find(([, L]) => L.module === module && (!L.labels || (y > L.labels[0] && y < L.labels[1])))?.[0];
const levelName = k => document.querySelector(`[data-layer="${k}"]`)?.textContent ?? k;
export function layerCards(name, mod) {
  const u = UNDER.get(SETTING.layers[name].module);
  if (u) { u.mod = mod; wireCards(u); }
}
function wireCards(u) {
  if (!u.mod || !u.lore) return;
  for (const el of u.mod.labels) {
    const lore = u.lore[el.card];
    if (!lore || el.place) continue;
    const level = levelOf(u.module, el.depth), at = el.obj.position.clone(), dist = el.sub ? 70 : 130;
    at.y -= 5;
    el.classList.add('link');
    el.place = { title: el.textContent, district: levelName(level), type: lore.kicker, summary: loreText(lore), layer: level, view: () => {
      const dir = camera.position.clone().sub(controls.target).setY(0).normalize().setY(1.4).normalize();
      flyTo(at, dist, dir);
    } };
  }
}

// A search hit builds the module first. A card key that several labels share opens the label of that name.

async function openUnder(u, key) {
  const els = (await loadLayer(u.first)).labels.filter(e => e.card === key && e.place);
  const el = els.find(e => e.textContent === key) ?? els[0];
  if (el) select(el.place);
}

// ---------- camera moves ----------

let outline = null, current = null;
function showDistrict(d) {
  current = d;
  if (outline) { scene.remove(outline); outline.geometry.dispose(); }
  outline = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(d.poly.map(([x, z]) => V(x, z, 4))),
    new THREE.LineBasicMaterial({ color: ACCENT, fog: false, transparent: true, opacity: .9 }));
  scene.add(outline);
  flyTo(V(d.cx, d.cz), Math.min(2600, d.size * .9));
  drawMinimap();
}

// A location slug opens its card, or flies to its district when it is a district page.

let INDEX = { locations: [], recaps: [] };
const locOf = slug => INDEX.locations.find(l => l.slug === slug);
const norm = t => String(t ?? '').toLowerCase().replace(/ district$/, '');
function districtOfSlug(slug) {
  const loc = locOf(slug);
  return DISTRICTS.find(d => slug === d.id || slug === `${d.id}-district`) ?? DISTRICTS.find(d => loc && norm(loc.district) === norm(d.name));
}
const pageOf = d => INDEX.locations.find(l => l.slug === d.id || l.slug === `${d.id}-district`);

// ---------- search ----------

const q = $('q'), results = $('results');
const KIND = ['Location', 'Landmark', 'District', 'Underground', 'Place', 'View', 'Neighborhood', 'Off-world'], HINT = q.placeholder;
let ROWS = [], HOODS = [], FAR = [], own = null, hits = [], sel = 0;
function buildRows() {
  ROWS = [
    ...CARDS.filter(p => !LANDMARK_SITES.some(l => l.place === p)).map(p => ({ kind: 'Location', name: p.title, alt: locOf(p.slug)?.title, sub: p.district || districtAt(p.top.x, p.top.z)?.name, go: () => select(p) })),
    ...DISTRICTS.flatMap(d => [
      ...d.marks.map(l => ({ kind: 'Landmark', name: l.name, sub: nameOf(d), go: () => openMark(l) })),
      { kind: 'District', name: nameOf(d), sub: `${d.places.length + d.marks.length} places`, go: () => { openDistrict(d); select(districtCard(d)); } },
    ]),
    ...[...UNDER.values()].flatMap(u => Object.entries(u.lore ?? {}).map(([key, lore]) => ({ kind: 'Underground', name: key, sub: lore.kicker, go: () => openUnder(u, key) }))),
  ];
  HOODS = hoodRows();
}

// A neighborhood of several circles flies to its largest.

function hoodRows() {
  const largest = new Map();
  for (const a of CITY.subareas ?? []) if (!(largest.get(a.name)?.r >= a.r)) largest.set(a.name, a);
  return [...largest.values()].map(({ name, district, at: [x, z], r }) => {
    const d = DISTRICTS.find(d => d.id === district);
    return { kind: 'Neighborhood', name, sub: d ? nameOf(d) : 'New Angeles', go: () => { hideCard(); if (phone()) tab(''); flyTo(V(x, z, groundAt(x, z)), Math.max(600, r * 3.5)); } };
  });
}

// Places up the Beanstalk load on the first use of the search box, from a list beside the tab's menu. A hit opens the
// tab with its stop chosen. sought holds the place until the ride there arrives and brings the stop's own rows.

const STOPS = { midway: ['Midway Station', 'Up the Beanstalk'], castle: ['The Castle', 'Top of the Beanstalk'], moon: ['Heinlein', 'The Moon'] };
let far = null, sought = null;
function toStop(stop, name) {
  const b = rail.querySelector('[data-tab=offworld]');
  hideCard();
  if (rail.dataset.tab !== 'offworld') b.click();
  const radio = rail.querySelector(`input[name=bsStop][value=${stop}]`);
  if (radio) { radio.checked = true; radio.dispatchEvent(new Event('change', { bubbles: true })); }
  sought = name ? { stop, name } : null;
}
function loadFar() {
  const menu = SETTING.offworld?.menu;
  if (far || !menu || !rail.querySelector('[data-tab=offworld]')) return;
  far = fetch(inPack(menu.replace(/[^/]+$/, 'places.json'))).then(r => (r.ok ? r.json() : Promise.reject())).then(list => {
    FAR = Object.entries(STOPS).flatMap(([stop, [title, where]]) => [
      { kind: 'Off-world', name: title, sub: where, go: () => toStop(stop) },
      ...Object.entries(list[stop] ?? {}).flatMap(([part, names]) => names.map(name => ({ kind: 'Off-world', name, sub: `${title} · ${part}`, go: () => toStop(stop, name) }))),
    ]);
    if (q.value) search();
  }).catch(() => { far = null; });
}

// Search ignores case and accents, and takes a straight apostrophe for a curly one.

const plain = t => t.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019]/g, "'");

// The name as HTML with the match marked. at[i] is the place in the name of the plain text's character i.

function marked(name, t) {
  let s = '', k = 0;
  const at = [];
  for (const c of name) { const p = plain(c); for (let j = 0; j < p.length; j++) at.push(k); s += p; k += c.length; }
  at.push(k);
  const i = t ? s.indexOf(t) : -1;
  return i < 0 ? esc(name) : `${esc(name.slice(0, at[i]))}<mark>${esc(name.slice(at[i], at[i + t.length]))}</mark>${esc(name.slice(at[i + t.length]))}`;
}

// Lower is better: exact name, prefix, word start, substring, then letters in order.

function score(name, t) {
  const n = plain(name), i = n.indexOf(t);
  if (i === 0) return n.length === t.length ? 0 : .5;
  if (i > 0) return /\W/.test(n[i - 1]) ? 1 : 2;
  let k = 0, gap = 0;
  for (const c of n) { if (c === t[k]) k++; else if (k) gap++; if (k === t.length) return gap <= t.length ? 3 + gap / 20 : -1; }
  return -1;
}
function search() {
  const t = plain(q.value.trim());
  const rank = (rows, max, n) => rows.map(r => ({ r, s: Math.min(...[r.name, r.alt].filter(Boolean).map(x => score(x, t)).map(s => s < 0 ? 99 : s)) }))
    .filter(h => h.s < max).sort((a, b) => a.s - b.s).slice(0, n);

  // Neighborhoods and off-world places rank apart, so they take no room from the city's rows. They skip loose matches.

  hits = !t ? [] : [...rank(own ?? ROWS, 99, 10), ...(own ? [] : rank([...HOODS, ...FAR], 3, 6))];

  // Groups follow their best hit, so an exact district name leads over a location that merely contains it. Off-world
  // places lead only with an exact name or where the city has a looser match.

  const best = {};
  for (const h of hits) best[h.r.kind] = Math.min(best[h.r.kind] ?? 99, h.s + (h.s && h.r.kind === 'Off-world' ? .6 : 0));
  hits = hits.sort((a, b) => best[a.r.kind] - best[b.r.kind] || KIND.indexOf(a.r.kind) - KIND.indexOf(b.r.kind) || a.s - b.s).map(h => h.r);
  sel = 0;
  let last = '';
  results.innerHTML = hits.map((r, i) => `${r.kind !== last ? `<div class="grp">${(last = r.kind)}</div>` : ''}<button class="r${i ? '' : ' sel'}" data-i="${i}"><span>${marked(r.name, t)}</span><small>${esc(r.sub)}</small></button>`).join('')
    || (t ? '<div class="none">No match</div>' : '');
}
function pick(r) { sought = null; r.go(); q.value = ''; search(); q.blur(); }

// An offworld stop searches its own rows under its own hint. null gives the city's back.

function searchIn(rows, hint) {
  own = rows; q.placeholder = rows ? hint : HINT; q.value = ''; search();
  const hit = sought && rows?.find(r => r.name === sought.name);
  if (hit) { sought = null; setTimeout(hit.go); }
}
q.onfocus = loadFar;
q.oninput = () => { loadFar(); search(); };

// A touch on the city outside a ride drops the place a search was heading for. So does another tab.

addEventListener('pointerdown', e => { if (e.target.tagName === 'CANVAS' && !document.body.classList.contains('focus')) sought = null; }, true);
q.onkeydown = e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    sel = (sel + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % Math.max(hits.length, 1);
    results.querySelectorAll('.r').forEach((el, i) => el.classList.toggle('sel', i === sel));
    e.preventDefault();
  }
  if (e.key === 'Enter' && hits[sel]) pick(hits[sel]);
  if (e.key === 'Escape') { q.value = ''; search(); q.blur(); }
};
results.onclick = e => { const b = e.target.closest('.r'); if (b) pick(hits[+b.dataset.i]); };

// ---------- atlas ----------

const atlas = $('atlas');
const leaf = (name, kind, i, color) => `<button class="leaf" data-k="${kind}" data-i="${i}"><i style="background:${color}"></i>${esc(name)}</button>`;
const rgb = c => `rgb(${c.map(v => Math.min(255, v * 95)).join(',')})`;
function buildAtlas() {
  atlas.innerHTML = DISTRICTS.map((d, di) => {
    const page = pageOf(d);
    return `<details class="d" data-d="${di}"><summary><span>${esc(nameOf(d))}</span><b>${d.places.length + d.marks.length}</b></summary>
      <p class="sum">${esc(SUMMARY[d.id] ?? '')}${page ? ` <a href="${site()}locations/${page.slug}/" target="_blank">District page →</a>` : ''}</p>
      ${d.places.length ? `<div class="hd">${SITE ? 'Crew places' : 'Places'}</div>${d.places.map((p, i) => leaf(p.title, 'p', i, rgb(p.color ?? [1, 1, 1]))).join('')}` : ''}
      ${d.marks.length ? `<div class="hd">Landmarks</div>${d.marks.map((l, i) => leaf(l.name, 'm', i, '#bfefff')).join('')}` : ''}
    </details>`;
  }).join('');
}
// Opening a district closes the others, so one list reads at a time.

atlas.addEventListener('toggle', e => {
  if (!e.target.open) return;
  for (const o of atlas.querySelectorAll('details.d[open]')) if (o !== e.target) o.open = false;
  showDistrict(DISTRICTS[+e.target.dataset.d]);
}, true);
atlas.onclick = e => {
  const b = e.target.closest('.leaf');
  if (!b) return;
  const d = DISTRICTS[+b.closest('.d').dataset.d], i = +b.dataset.i;
  ({ p: () => select(d.places[i]), m: () => openMark(d.marks[i]) })[b.dataset.k]();
};
function openDistrict(d) {
  tab('atlas', true);
  const el = atlas.querySelector(`[data-d="${DISTRICTS.indexOf(d)}"]`);
  if (el.open) showDistrict(d); else el.open = true;
  el.scrollIntoView({ block: 'nearest' });
}

// ---------- tabs: atlas and sessions share the rail ----------

const rail = $('nav');
function tab(name, force) {
  const open = force || (name && rail.dataset.tab !== name);
  if (open && name !== 'offworld') sought = null;
  rail.dataset.tab = open ? name : '';
  for (const b of rail.querySelectorAll('[data-tab]')) b.classList.toggle('on', open && b.dataset.tab === name);
}
for (const b of rail.querySelectorAll('[data-tab]')) b.onclick = () => tab(b.dataset.tab);

// ---------- session tours ----------

const tourEl = $('tour'), sessions = $('sessions');
let tour = null, route = null;

// A stop is a place card, a map landmark (by its label, slugged like the importer slugs file names) or a district.
// Repeated links to the same stop in a row merge.

function stopsOf(recap) {
  const out = [];
  for (const s of recap.stops) {
    if (out.at(-1)?.slug === s.slug) continue;
    const place = bySlug.get(s.slug), mark = !place && LANDMARK_SITES.find(l => slugOf(l.name) === s.slug), d = !place && !mark && districtOfSlug(s.slug);
    if (place) out.push({ ...s, name: place.title, at: V(place.top.x, place.top.z, Math.min(place.top.y, 30)), place });
    else if (mark) out.push({ ...s, name: mark.name, at: V(mark.x, mark.z, Math.min(mark.y, 30)), place: markCard(mark) });
    else if (d) out.push({ ...s, name: nameOf(d), at: V(d.cx, d.cz), d });
  }
  return out;
}
// The audio guide comes first: narrated flights through the city. The pack's walking tours follow, then the newest
// session's tour. A walk is { title, summary, stops: [{ slug, h, text }] }, and a stop's slug names a place card,
// a landmark (its label, slugged) or a district id.

let RECAPS = [];
const WALKS = (SETTING.walks ?? []).map(w => ({ ...w, walk: true }));
function buildSessions() {
  const recaps = [...INDEX.recaps].sort((a, b) => b.session - a.session);
  RECAPS = recaps.slice(0, 1);
  const guide = EPISODES.filter(e => !e.session);
  const audioTours = guide.map(e => `<div class="ses audio"><div class="kicker">Episode ${e.n} · ${Math.round(e.min)} min</div><b>${esc(e.title)}</b>
    <p>${esc(e.route)}</p><div class="listen" data-ep="${EPISODES.indexOf(e)}"></div></div>`).join('');
  const sessionTours = RECAPS.map((r, i) => {
    const n = stopsOf(r).length, k = EPISODES.findIndex(e => e.session === +r.session), e = EPISODES[k];

    // A session with a podcast offers it as a narrated tour above the stop-by-stop one.

    const pod = e ? `<div class="pod"><div class="kicker">${esc(e.show)} · Episode ${e.n} · ${Math.round(e.min)} min</div><div class="listen" data-ep="${k}"></div></div>` : '';
    return `<div class="ses"><div class="kicker">S-${String(r.session).padStart(2, '0')}</div><b>${esc(r.title.replace(/^S-\d+\s*/, '').replace(/ Recap$/, ''))}</b>
      <p>${esc(r.summary)}</p>${pod}<button data-r="${i}" ${n ? '' : 'disabled'}>▶ Play tour · ${n} stop${n === 1 ? '' : 's'}</button></div>`;
  }).join('');
  // An older session with a podcast keeps it here, without the stop-by-stop tour.

  const past = recaps.slice(1).flatMap(r => {
    const k = EPISODES.findIndex(e => e.session === +r.session), e = EPISODES[k];
    return e ? [`<div class="ses audio"><div class="kicker">${esc(e.show)} · Episode ${e.n} · ${Math.round(e.min)} min</div><b>${esc(e.title)}</b>
      <div class="listen" data-ep="${k}"></div></div>`] : [];
  });
  const walkTours = WALKS.map((w, i) => {
    const n = stopsOf(w).length;
    return `<div class="ses"><div class="kicker">Walking tour</div><b>${esc(w.title)}</b><p>${esc(w.summary ?? '')}</p>
      <button data-w="${i}" ${n ? '' : 'disabled'}>▶ Start walk · ${n} stop${n === 1 ? '' : 's'}</button></div>`;
  }).join('');
  sessions.innerHTML = (guide.length ? `<details class="d" open><summary><span>Audio guide</span><b>${guide.length}</b></summary>${audioTours}</details>` : '')
    + (WALKS.length ? `<details class="d"${guide.length ? '' : ' open'}><summary><span>Walking tours</span><b>${WALKS.length}</b></summary>${walkTours}</details>` : '')
    + (RECAPS.length ? `<details class="d"><summary><span>Session tours</span><b>${RECAPS.length + past.length}</b></summary>${sessionTours}${past.join('')}</details>` : '');
  listenButtons();
}

// Like the atlas, opening one section closes the other.

sessions.addEventListener('toggle', e => {
  if (e.target.open) for (const o of sessions.querySelectorAll('details.d[open]')) if (o !== e.target) o.open = false;
}, true);
// A started episode offers to resume where the listener left it, or to start over.

const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function listenButtons() {
  for (const el of sessions.querySelectorAll('.listen')) {
    const i = el.dataset.ep, t = resumeAt(EPISODES[i]);
    el.innerHTML = t ? `<button data-a="${i}" data-resume="1">▶ Resume at ${clock(t)}</button> <button data-a="${i}">↺ From the start</button>`
      : `<button data-a="${i}">▶ ${EPISODES[i].session ? 'Start listening tour' : 'Listen'}</button>`;
  }
}
sessions.onclick = e => {
  const b = e.target.closest('[data-r], [data-a], [data-w]');
  if (b?.dataset.a) startAudioTour(EPISODES[+b.dataset.a], !!b.dataset.resume);
  else if (b?.dataset.w) startTour(WALKS[+b.dataset.w]);
  else if (b) startTour(RECAPS[+b.dataset.r]);
};

function startTour(recap) {
  const stops = stopsOf(recap);
  if (!stops.length) return;
  stopAudioTour();
  stopRide();
  endTour();
  tour = { recap, stops, i: 0 };
  focus(true);
  if (stops.length > 1) {
    const curve = new THREE.CatmullRomCurve3(stops.map(s => s.at.clone().setY(90)), false, 'centripetal');
    route = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(stops.length * 24)), new THREE.LineBasicMaterial({ color: ACCENT, fog: false }));
    scene.add(route);
  }
  if (phone()) tab('');
  drawMinimap();
  showStop();
}
function showStop() {
  const { recap, stops, i } = tour, s = stops[i];
  hideCard();
  $('tKick').textContent = `${recap.walk ? recap.title : `S-${String(recap.session).padStart(2, '0')}`} · Stop ${i + 1} / ${stops.length}`;
  $('tName').textContent = s.name;
  $('tHead').textContent = s.h;
  $('tText').textContent = s.text || [s.place?.summary ?? ''].flat()[0];
  $('tRecap').href = `${site()}${recap.url}`;
  $('tLoc').href = `${site()}locations/${s.slug}/`;
  $('tRecap').hidden = $('tLoc').hidden = !!recap.walk;
  $('tPrev').disabled = i === 0;
  $('tNext').textContent = i === stops.length - 1 ? 'Finish' : 'Next →';
  tourEl.hidden = false;

  // Stops with a footprint get the same view as a click on the building.

  if (s.d) showDistrict(s.d); else if (s.place?.frame) viewPlace(s.place); else flyTo(s.at, 220);
}
function step(k) {
  if (!tour) return;
  if (tour.i + k >= tour.stops.length) {
    const top = tour.stops.at(-1).place?.top?.y ?? 0;
    endTour();
    return fireworks(top);
  }
  tour.i = Math.max(0, tour.i + k);
  showStop();
}
// Tours, the audio guide and the maglev ride (ride.js) hide the search rail and the help button. The compass stays.

const focus = on => { if (on) endOnboard(); document.body.classList.toggle('focus', on); };
function endTour() {
  focus(false);
  tour = null;
  tourEl.hidden = true;
  if (route) { scene.remove(route); route.geometry.dispose(); route = null; }
  drawMinimap();
}
// ---------- maglev ride: pick a station, then ride the train from there ----------

const ridePick = $('ridePick');
// The picker offers every line. The Grand Loop leads the list.

const RIDES = [...LINES].sort((a, b) => (b.name === 'Grand Loop') - (a.name === 'Grand Loop'));
rail.querySelector('[data-tab=ride]').hidden = !RIDES.length;
ridePick.innerHTML = RIDES.map((R, i) => `<details class="d"${i ? '' : ' open'}><summary><span>${esc(R.name)}</span><b>${R.stops.length}</b></summary>
  <div class="stns">${R.stops.map(st => `<button data-r="${i}" data-s="${R.stops.indexOf(st)}">${esc(st.name)}</button>`).join('')}</div></details>`).join('');
ridePick.addEventListener('toggle', e => {
  if (e.target.open) for (const o of ridePick.querySelectorAll('details.d[open]')) if (o !== e.target) o.open = false;
}, true);
ridePick.onclick = e => {
  const b = e.target.closest('[data-s]');
  if (!b) return;
  stopAudioTour(); endTour(); endOnboard(); hideCard(); tab('');
  startRide(RIDES[+b.dataset.r].stops[+b.dataset.s]);
};

// A setting with a schematic replaces the picker by the train map.

const SCH = SETTING.transport?.maglev?.schematic;

// A pack with an offworld module gets its own tab. Each time the tab opens, the module's open() gets the tab's
// body and these hooks: stop ends the map's tours and cards before a trip, show opens the tab unless a guide runs, hide
// shuts the menu, tab(name) opens or shuts another tab, cover(on) hears whether the module's panel covers the whole map,
// and search(rows, hint) gives the search box a stop's own rows, or the city's back with null. See offworld.js.
// With a gate the tab shows only when the URL sets that parameter to anything but 0. link names the parameter
// that opens the tab on load, such as ?beanstalk=castle, and the module reads its value too. link defaults to gate.
// menu names a small module whose menu fills the body when the map starts, so the first tap shows it while the large
// module still loads. Its wire(rail, body, hooks) makes that menu work.

const OFF = SETTING.offworld, Q = new URLSearchParams(location.search);
const GATE = OFF?.gate && Q.get(OFF.gate), LINK = OFF && Q.get(OFF.link ?? OFF.gate);
if (OFF && (!OFF.gate || (GATE && GATE !== '0'))) {
  const b = Object.assign(document.createElement('button'), { textContent: OFF.tab });
  const body = Object.assign(document.createElement('div'), { className: 'body', id: 'offworld' });

  const hooks = { stop: () => { stopAudioTour(); endTour(); endOnboard(); hideCard(); }, show: () => { if (!onboarding() && !document.body.classList.contains('focus')) tab('offworld', true); }, hide: () => tab(''), tab: name => tab(name), cover: on => { OFFWORLD.covered = on; }, search: searchIn, guide: at => { guideAt(at); welcomeAt(at); } };
  b.dataset.tab = 'offworld';
  rail.querySelector('.tabs').append(b);
  rail.append(body);
  let menu = '';
  if (OFF.menu) import(inPack(OFF.menu)).then(m => { menu = m.menu; body.innerHTML ||= menu; m.wire?.(rail, body, hooks); }, () => {});

  // A module that does not arrive leaves a note and a button that loads it again.

  const load = async () => {
    let m;
    try { m = await import(inPack(OFF.module)); } catch {
      body.innerHTML = '<p class="sum">This part of the map did not load. Check your connection.</p><button>Try again</button>';
      body.querySelector('button').onclick = () => { body.innerHTML = menu; load(); };
      return;
    }
    m.open(body, hooks);
  };
  b.onclick = () => {
    endOnboard();
    tab('offworld');
    if (rail.dataset.tab === 'offworld') load();
  };

  // A named gate value, such as ?beanstalk=castle, opens the tab at once. Under the welcome card the tab stays shut and
  // only the module loads.

  if (LINK && LINK !== '0' && LINK !== '1') setTimeout(() => (welcome.hidden ? b.click() : load()));
}
if (SCH) rail.querySelector('[data-tab=ride]').onclick = () => {
  stopAudioTour(); endTour(); endOnboard(); hideCard(); tab('');
  openTrainMap({
    schematic: SCH, rides: RIDES,
    onRide: (st, dir) => { closeTrainMap(); startRide(st, dir); },
    onClose: () => { closeTrainMap(); tab(''); rail.querySelector('[data-tab=ride]').focus(); },
  });
};

// Audio tour cues name places, landmarks and districts by their card titles.

initAudioTour({
  find: name => { const l = LANDMARK_SITES.find(x => x.name === name); return l ? markCard(l) : CARDS.find(p => p.title === name) ?? null; },
  district: name => { const d = DISTRICTS.find(d => nameOf(d) === name || d.name === name); return d && { target: V(d.cx, d.cz, groundAt(d.cx, d.cz)), dist: Math.min(2600, d.size * .9) }; },
  onStart: () => { stopRide(); endTour(); hideCard(); tab(''); focus(true); },
  onStop: () => { listenButtons(); focus(false); },
});

// The first visit opens a welcome card. "Show me around" starts the guided tour (onboard.js), and a card with a
// tour button can start the audio guide instead. A link to a place, a ride, a trip or a Beanstalk stop skips the card, and
// ?new=1 shows it again.

const WELCOME_KEY = `${SETTING.storage}-map-welcomed`, welcome = $('welcome');
const closeWelcome = () => { welcome.hidden = true; try { localStorage.setItem(WELCOME_KEY, '1'); } catch {} };
let welcomed = true;
try { welcomed = !!localStorage.getItem(WELCOME_KEY); } catch {}
const params = new URLSearchParams(location.search);
welcome.hidden = params.get('new') !== '1' && (welcomed || ['focus', 'listen', 'ride', 'trip', 'beanstalk', 'stop'].some(k => params.has(k)));

// A setting without an audio guide offers only the way in on foot.

if ($('wTour')) {
  $('wTour').hidden = !EPISODES.length;
  $('wTour').onclick = () => { closeWelcome(); startAudioTour(EPISODES[0]); };
}

// A stop's guide may bring its own title and text for the card. null brings the city's back.

const wText = [welcome.querySelector('h2'), welcome.querySelector('p')], CITY_TEXT = wText.map(e => e?.textContent);
function welcomeAt(at) { [at?.title, at?.text].forEach((t, i) => { if (wText[i]) wText[i].textContent = t ?? CITY_TEXT[i]; }); }

if ($('wShow')) $('wShow').onclick = () => { closeWelcome(); startOnboard(); };
$('wSkip').onclick = closeWelcome;
// The tour's Tours step names only what the Tours tab holds.

initOnboard({ toursText: () => [
  EPISODES.length && 'Tours has informative audio guides that show new arrivals around the city.',
  WALKS.length && 'Walking tours lead past the town\'s landmarks.',
  RECAPS.length && 'Session tours replay the crew\'s sessions.',
].filter(Boolean).join(' ') });
addEventListener('keydown', e => { if (e.key === 'Escape' && !welcome.hidden) closeWelcome(); });
addEventListener('pointerdown', e => { if (e.target.tagName === 'CANVAS' && !welcome.hidden) closeWelcome(); }, true);
$('tPrev').onclick = () => step(-1);
$('tNext').onclick = () => step(1);
$('tExit').onclick = endTour;

// ---------- chips ----------

// A page with category chips, such as Gareth's Filter tab, hides the places and landmarks of each kind turned off.
// Labels have their own switch in Settings (ui.js).

const chips = $('chips'), off = new Set();
function applyChips() {
  for (const pin of pins) {
    const t = typeOf(pin.userData.place), on = !(t && off.has(t));
    pin.visible = on;
    pin.userData.label.classList.toggle('off', !on);
  }
  for (const l of LANDMARK_SITES) l.el?.classList.toggle('off', off.has(LORE.landmarks[l.name]?.category ?? 'civic'));
}
if (chips) chips.onclick = e => {
  const b = e.target.closest('[data-f]');
  if (!b) return;
  if (off.has(b.dataset.f)) off.delete(b.dataset.f); else off.add(b.dataset.f);
  b.classList.toggle('on', !off.has(b.dataset.f));
  applyChips();
};

// ---------- minimap ----------

const mm = $('minimap'), svg = $('mmSvg');
const all = DISTRICTS.flatMap(d => d.poly), pad = 120;
const X0 = Math.min(...all.map(p => p[0])) - pad, Z0 = Math.min(...all.map(p => p[1])) - pad;
const W = Math.max(...all.map(p => p[0])) + pad - X0, D = Math.max(...all.map(p => p[1])) + pad - Z0;
svg.setAttribute('viewBox', `${X0} ${Z0} ${W} ${D}`);
const pts = poly => poly.map(p => p.join(',')).join(' ');
const edgeDist = (x, z, poly) => Math.min(...poly.map(([ax, az], i) => {
  const [bx, bz] = poly[(i + 1) % poly.length], dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
}));

// Names take places in turn, largest ward first. Each tries the roomiest points inside its ward, then rings round it,
// and takes the first spot whose box clears every name placed so far. Small wards get smaller names. A name with no
// free spot is left out.

const area = P => Math.abs(P.reduce((s, [x, z], i) => { const [u, v] = P[(i + 1) % P.length]; return s + x * v - u * z; }, 0) / 2);
function placeNames() {
  const placed = [], big = W / 26;
  for (const d of [...DISTRICTS].sort((a, b) => area(b.poly) - area(a.poly))) {
    const f = area(d.poly) < W * D * .012 ? big * .72 : big, w = nameOf(d).length * f * .58 + f * .4, h = f * 1.25;
    const xs = d.poly.map(p => p[0]), zs = d.poly.map(p => p[1]), [cx, cz] = centroidOf(d.poly), spots = [];
    for (let i = 0; i <= 16; i++) for (let j = 0; j <= 16; j++) {
      const x = Math.min(...xs) + (Math.max(...xs) - Math.min(...xs)) * i / 16, z = Math.min(...zs) + (Math.max(...zs) - Math.min(...zs)) * j / 16;
      if (insidePoly(x, z, d.poly)) spots.push([x, z, edgeDist(x, z, d.poly) + 1e4]);
    }
    for (let r = h; r < h * 5; r += h * .8) for (let k = 0; k < 12; k++) spots.push([cx + Math.cos(k * Math.PI / 6) * r * 1.6, cz + Math.sin(k * Math.PI / 6) * r, -r]);
    spots.sort((a, b) => b[2] - a[2]);
    d.mm = null;
    for (const [sx, sz] of spots) {
      const x = Math.min(Math.max(sx, X0 + w / 2), X0 + W - w / 2), z = Math.min(Math.max(sz, Z0 + h / 2), Z0 + D - h / 2);
      if (placed.some(o => Math.abs(o.x - x) < (o.w + w) / 2 && Math.abs(o.z - z) < (o.h + h) / 2)) continue;
      placed.push(d.mm = { x, z, w, h, f });
      break;
    }
  }
}
function drawMinimap() {
  if (DISTRICTS.some(d => d.mm === undefined)) placeNames();
  svg.innerHTML = (CITY.coast ?? []).map(c => `<polyline class="coast" points="${pts(c)}"/>`).join('')
    + DISTRICTS.map(d => `<polygon class="${d === current ? 'on' : ''}" points="${pts(d.poly)}"><title>${esc(nameOf(d))}</title></polygon>`).join('')
    + DISTRICTS.filter(d => d.mm).map(d => `<text x="${d.mm.x}" y="${d.mm.z}" font-size="${d.mm.f}">${esc(nameOf(d))}</text>`).join('')
    + CARDS.map(p => `<circle cx="${p.top.x}" cy="${p.top.z}" r="${W / 160}" fill="${rgb(p.color ?? [2, 2, 2])}"/>`).join('')
    + (tour ? `<polyline class="route" points="${tour.stops.map(s => `${s.at.x},${s.at.z}`).join(' ')}"/>` : '')
    + '<polygon id="mmCone" class="cone"/>';
  lastCam = '';
}
let lastCam = '';
function cone() {
  requestAnimationFrame(cone);
  if (mm.classList.contains('shut')) return;
  const c = camera.position, t = controls.target, key = `${c.x | 0},${c.z | 0},${t.x | 0},${t.z | 0},${c.y | 0}`;
  if (key === lastCam) return;
  lastCam = key;

  // The cone runs from the camera to the target, as wide as the view there. Close views grow to stay visible.

  const half = c.distanceTo(t) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
  const dx = t.x - c.x, dz = t.z - c.z, L = Math.hypot(dx, dz) || 1, k = Math.max(1, W / 14 / Math.max(L, half));
  const nx = -dz / L * half * k, nz = dx / L * half * k;
  $('mmCone')?.setAttribute('points', `${t.x - dx * k},${t.z - dz * k} ${t.x + nx},${t.z + nz} ${t.x - nx},${t.z - nz}`);
}
function toWorld(e) {
  const m = svg.getScreenCTM().inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
  return V(p.x, p.y);
}
let dragging = false;

// A drag on the minimap leaves the open card's subject, so the card closes without the flight back.

svg.onpointerdown = e => { dragging = true; if (card.style.display === 'block') hideCard(); svg.setPointerCapture(e.pointerId); flyTo(toWorld(e), camera.position.distanceTo(controls.target)); };
svg.onpointermove = e => { if (dragging) flyTo(toWorld(e), camera.position.distanceTo(controls.target)); };
svg.onpointerup = svg.onpointercancel = () => { dragging = false; };
$('mmToggle').onclick = () => { mm.classList.toggle('shut'); lastCam = ''; };

// ---------- keys ----------

addEventListener('keydown', e => {
  const typing = e.target.matches?.('input, textarea');
  if (document.getElementById('trainmap')?.hidden === false) return;
  if ((e.key === '/' && !typing) || (e.key === 'k' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); q.focus(); q.select(); return; }
  if (typing) return;
  if (e.key === 'Escape' && !tour && card.style.display === 'block') { $('close').click(); return; }
  if (!tour) return;
  if (e.key === 'Escape') endTour();
  if (e.key === 'ArrowRight') step(1);
  if (e.key === 'ArrowLeft') step(-1);
});

// ---------- start ----------

let SUMMARY = {};

export async function initNav() {
  // The map opens clear. Search stays up; filters, atlas, minimap and the info panel open on demand.

  $('hud').open = false;
  mm.classList.add('shut');

  // Landmark and district labels open their cards on a tap.

  for (const l of LANDMARK_SITES) if (l.el) { l.el.classList.add('link'); Object.defineProperty(l.el, 'place', { get: () => markCard(l) }); }
  for (const d of DISTRICTS) {
    const el = DISTRICT_LABELS.get(d.id);
    if (el) { el.classList.add('link'); Object.defineProperty(el, 'place', { get: () => districtCard(d) }); }
  }
  drawMinimap();
  cone();
  applyChips();
  buildRows();
  const get = url => fetch(url).then(r => r.ok ? r.json() : null).catch(() => null);
  // Card texts come from the pack. Each find family brings its own file.

  const C = SETTING.cards;
  const [index, summary, districts, landmarks] = await Promise.all([!SITE ? null : get(LOCAL ? '/public/map-index.json' : '../map-index.json'),
    get(atRoot(SETTING.data.summaries)), get(inPack(C.districts)), get(inPack(C.landmarks))]);
  for (const more of await Promise.all(FIND_FAMILIES.map(f => get(inPack(`content/${f}.json`))))) Object.assign(landmarks ?? {}, more);
  SUMMARY = summary ?? {};
  LORE = { districts: districts ?? {}, landmarks: landmarks ?? {} };
  await Promise.all([...UNDER.values()].map(async u => { u.lore = await get(inPack(u.file)); wireCards(u); }));
  const centreLore = LORE.landmarks[SETTING.centre.lore];
  if (centreLore && CENTRE_PLACE) Object.assign(CENTRE_PLACE, { type: centreLore.kicker, summary: centreLore.text });
  applyChips();

  // The site index fills place cards and adds the session tours. The audio guide shows with or without it.

  if (index) {
    INDEX = index;
    for (const p of CARDS) {
      const loc = locOf(p.slug);
      if (loc && !p.summary) Object.assign(p, { summary: loc.summary, type: loc.type ?? p.type, district: loc.district ?? '' });
      if (loc?.img) p.img = loc.img;
    }
    refreshPicture();
  }
  buildSessions();
  rail.querySelector('[data-tab=sessions]').hidden = !EPISODES.length && !RECAPS.length && !WALKS.length;
  buildRows();
  buildAtlas();
  openLink();
}

// A link opens its card, or starts its maglev ride or Beanstalk trip. review.js starts the path of a review link, and
// beanstalk.js a ride on the Moon. A link whose ride or trip does not exist gives the start view with its welcome card.

function openLink() {
  if (FOCUS) select(FOCUS.place ?? (FOCUS.mark ? markCard(FOCUS.mark) : districtCard(DISTRICTS.find(d => d.id === FOCUS.district.id))));
  if (!REVIEW.on && ['ride', 'trip'].includes(kindOf(params))) startPath(params).catch(() => { tab(''); welcome.hidden = welcomed; });
}
