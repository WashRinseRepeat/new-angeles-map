// The Beanstalk tab: a full-screen panel over the map. A pod window shows the chosen stop, the cable under it holds the
// four stops, and one button starts the ride. nav.js fills the tab with it when the map starts and calls wire(), so the
// first tap shows it at once and it works before beanstalk.js loads. The rides (beanstalk.js) load and build after that
// first tap, and draw() wakes the buttons.
//
// The build blocks the main thread in slices of 20 to 40 ms. So the window is a scroll-snap strip that the browser
// scrolls by itself, and every other motion here is a CSS transform or opacity.
//
// RIDE holds the seconds of each ride, by where it starts and ends. The real times from the Root come from the built
// hall and legs (rideTimes in beanstalk.js), and gen/beanstalk-smoke.mjs fails when the two differ. A flight from the
// Moon starts with the ferry down in its shut hangar, as after a stay of 20 s or more.

export const RIDE = {
  root: { midway: 67, castle: 118, moon: 196 }, midway: { root: 62, castle: 65, moon: 143 },
  castle: { root: 108, midway: 46, moon: 90 }, moon: { root: 210, castle: 109, midway: 147 },
};

export const esc = t => String(t ?? '').replace(/[&<>"]/g, c => `&${{ '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot' }[c]};`);

// The rides in the Moon's Tube-lev tab, one row each in the plan's order. A ride with stops opens to them, as New
// Angeles' lines do. Where trains leave both ways, a stop opens to them, each by its next stop, as on New Angeles' train
// board. data-way is 1 along the ride and -1 against it. A ride without stops starts from its row. Tube-lev is the
// Moon's maglev. The rides are INVENTED.

export const about = ({ path, clock }) => { const min = Math.max(1, Math.round(clock.total / 60)); return `${path.closed ? 'Loop' : 'Line'}, ${(path.len / 1000).toFixed(1)} km, about ${min} minute${min > 1 ? 's' : ''}${path.closed ? '' : ' each way'}.`; };
function station({ id, path: { stops, closed, len } }, o, i) {
  const n = stops.length, board = (text, way) => `<button data-ride="${esc(id)}" data-stop="${esc(o.name)}"${way ? ` data-way="${way}"` : ''}>${text}</button>`;
  if (n < 2 || (!closed && (!i || i === n - 1))) return board(esc(o.name));
  const next = way => { const q = stops[(i + way + n) % n], d = (way * (q.s - o.s) + len) % len; return board(`${esc(q.name)}<small>${(d / 1000).toFixed(1)} km</small>`, way); };
  return `<details class="stn" name="stn"><summary>${esc(o.name)}</summary><div><span>Choose a train by its next stop</span>${next(1)}${next(-1)}</div></details>`;
}
export const rideGroup = rides => (rides.length ? `
<div class="hd">Tube-lev rides</div>
<p class="rides">Ride a tube-lev, a magnetic train in a glass tube, over Heinlein and under it. Turn back on the ride's panel changes direction.</p>${rides.map(r => (r.path.stops.length ? `
<details class="d ride"><summary><i style="background:${esc(r.color)}"></i><span>${esc(r.name)}</span><b>${r.path.stops.length}</b></summary>
  <p class="rides"><span data-lap="${esc(r.id)}">${about(r)}</span> Choose a station to board.</p>
  <div class="stns">${r.path.stops.map((o, i) => station(r, o, i)).join('')}</div></details>` : `
<button class="leaf ride" data-ride="${esc(r.id)}"><i style="background:${esc(r.color)}"></i><span>${esc(r.name)}<small data-lap="${esc(r.id)}">${about(r)}</small></span></button>`)).join('')}` : '');

// The stops from the ground up. The part of the cable at place i joins stop i to stop i + 1.

const ORDER = ['root', 'midway', 'castle', 'moon'];
const STOPS = {
  root: { name: 'The Root', the: 'the Root', tab: 'The Root', under: 'New Angeles', where: 'New Angeles', what: 'The foot of the Beanstalk, in the city of New Angeles on Earth.' },
  midway: { name: 'Midway Station', the: 'Midway Station', tab: 'Midway', under: 'Station', where: '35,786 km up', what: 'A space station halfway up. It circles Earth once a day, so it stays above the city.' },
  castle: { name: 'The Castle', the: 'the Castle', tab: 'The Castle', under: 'Asteroid', where: '70,000 km up', what: 'The asteroid at the top. Its weight holds the cable tight, and the ferries, the spacecraft to the Moon, leave from it.' },
  moon: { name: 'The Moon', the: 'the Moon', tab: 'The Moon', under: 'Heinlein', where: '376,000 km from Earth', what: 'Home of Heinlein, a city on the Sea of Tranquility.' },
};
const WAY = {
  'root>castle': 'Ride up through Midway Station and on to the Castle in the same pod.',
  'root>moon': 'Ride up past Midway Station to the Castle, then fly on by ferry.',
  'castle>root': 'Ride down past Midway Station to New Angeles.',
  'moon>root': 'Fly by ferry to the Castle, then ride down past Midway Station to New Angeles.',
  'midway>moon': 'Ride up to the Castle, then fly on by ferry to the Moon.',
  'moon>midway': 'Fly by ferry to the Castle, then ride down to Midway Station.',
};

// Trips between Midway and the Moon change from pod to ferry at the Castle, and their buttons say so on a second line.

const VIA = new Set(['midway>moon', 'moon>midway']);
const NEXT = { root: 'midway', midway: 'castle', castle: 'moon', moon: 'castle' };
const GLYPH = {
  root: '<path d="M-22 14C-9 13-4 6-4-4V-12H4V-4C4 6 9 13 22 14M-13 14C-6 10-2 4-2-12M13 14C6 10 2 4 2-12M-24 14H24"/>',
  midway: '<path d="M-5-14H5L3-3H-3Z M-3 5H3L5 13H-5Z"/><ellipse cy="1" rx="21" ry="5.5"/><path d="M-13 1A13 3 0 0 0 13 1"/>',
  castle: '<path d="M-17-5L-9-13L4-14L15-8L18 2L9 11L-5 14L-15 7Z"/><path d="M-9-13L-4-3L-15 7M-4-3L8 0L15-8M8 0L9 11"/>',
  moon: '<circle r="14"/><circle cx="-5" cy="-4" r="3.4"/><circle cx="5" cy="4" r="4.4"/><circle cx="5" cy="-7" r="1.8"/>',
};
const ix = k => ORDER.indexOf(k);
const secs = s => (s < 60 ? `${s} seconds` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}`);
const arrow = up => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${up ? 'M8 14V2M3 7l5-5 5 5' : 'M8 2v12M3 9l5 5 5-5'}"/></svg>`;

// What stop k shows to a visitor at stop at. state gives 'ready', 'loading' or 'failed' for the ride to a stop.

function view(k, at, state) {
  if (k === at) return { under: 'You are here', way: 'You are here. Choose another stop to go there.' };
  const to = k, st = state(to), { the } = STOPS[to], up = ix(to) > ix(at);
  const verb = at === 'moon' || to === 'moon' && at === 'castle' ? 'Fly' : up ? 'Ride up' : 'Ride down';
  return {
    to, st,
    under: { loading: 'Loading', failed: 'Unavailable' }[st] ?? STOPS[k].under,
    way: st === 'failed' ? `${STOPS[to].name} did not load, so you cannot ride there now. Check your connection, then reload the page.`
      : [WAY[`${at}>${k}`], `The ride takes ${secs(RIDE[at][k])}.`].filter(Boolean).join(' '),
    cta: st === 'failed' ? 'Reload the page' : st === 'loading' ? `<i class="spin"></i>Loading the ride to ${the}` : `${arrow(up)}${VIA.has(`${at}>${k}`) ? `<span>${verb} to ${the}<small> via the Castle</small></span>` : `${verb} to ${the}`}`,
  };
}

const stop = (k, v) => `<label class="opt${k === 'root' ? ' here' : ''}" data-k="${k}"><input type="radio" name="bsStop" value="${k}" autocomplete="off"${k === NEXT.root ? ' checked' : ''}>
    <i class="dot"></i><b>${STOPS[k].tab}</b><small>${v.under}</small></label>`;
const plan = (k, v) => `<div class="plan" data-k="${k}"><div class="text"><p class="where">${STOPS[k].where}</p><h3>${STOPS[k].name}</h3><p>${STOPS[k].what}</p><p class="way">${v.way}</p></div>
    <button class="cta" id="bsGo-${k}" data-to="${v.to ?? ''}" data-st="${v.st ?? ''}" aria-disabled="true" aria-busy="${!!v.cta}"${v.cta ? '' : ' hidden'}>${v.cta ?? ''}</button></div>`;

// The pictures are night shots of the map (1280 x 800), each with its stop 65% across. The stop's
// name stands in the dark window until its picture loads.

const pic = k => `<figure data-k="${k}"><figcaption><svg viewBox="-26 -17 52 34">${GLYPH[k]}</svg>${STOPS[k].name}</figcaption><img src="${new URL(`img/${k}.webp`, import.meta.url).href}" alt="" loading="lazy" decoding="async" draggable="false"></figure>`;
const turn = (way, name, d) => `<button class="turn" data-way="${way}" tabindex="-1" aria-label="${name}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg></button>`;
const first = ORDER.map(k => [k, view(k, 'root', () => 'loading')]);

export const menu = `
<div class="bsPlan" data-at="root" role="dialog" aria-modal="true" aria-labelledby="bsTitle">
  <div class="reel" tabindex="-1" aria-hidden="true">${ORDER.map(pic).join('')}</div>
  <header><div><h2 id="bsTitle">The Beanstalk</h2><p class="intro">A cable from Earth into space. Cabins called pods ride up and down it.</p></div>
    <button class="back">Back to map<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button></header>
  ${turn(-1, 'Previous stop', 'M10 2L4 8l6 6')}${turn(1, 'Next stop', 'M6 2l6 6-6 6')}
  <div class="strip" role="radiogroup" aria-label="Stops on the Beanstalk">${first.map(a => stop(...a)).join('')}<i class="pod"></i></div>
  <div class="plans" aria-live="polite">${first.map(a => plan(...a)).join('')}</div>
  <button id="bsHome" aria-label="Home view: move the camera back to where it started here" hidden>Home view</button>
  <p class="keys"><span class="desk">Arrow keys choose a stop. Enter starts the ride. Esc goes back to the map.</span><span class="touch">Swipe the picture or tap a stop.</span></p>
  <p class="credit">Earth maps by Solar System Scope, CC BY 4.0.</p>
</div>`;

// Brings the tab up to date for a visitor at stop at. Only what changed is written, so a screen reader reads no more.

export function draw(el, at, state) {
  el.dataset.at = at;
  for (const k of ORDER) {
    const v = view(k, at, state), opt = el.querySelector(`.opt[data-k=${k}]`), box = el.querySelector(`.plan[data-k=${k}]`), b = box.querySelector('.cta');
    const text = (e, t) => { if (e.textContent !== t) e.textContent = t; };
    opt.classList.toggle('here', k === at);
    text(opt.querySelector('small'), v.under);
    text(box.querySelector('.way'), v.way);
    b.hidden = !v.cta;
    if (v.cta && b.dataset.says !== v.cta) { b.innerHTML = v.cta; b.dataset.says = v.cta; }
    b.dataset.to = v.to ?? '';
    b.dataset.st = v.st ?? '';
    b.setAttribute('aria-disabled', v.st === 'loading');
    b.setAttribute('aria-busy', v.st === 'loading');
  }
  el.querySelector('#bsHome').hidden = at === 'root';
}

// Chooses the stop to show on arrival: the one the visitor still wants to reach, or the next one along.

export const choose = (el, at, goal) => pick(el, goal && goal !== at ? goal : NEXT[at], false);

// ---------- the window ----------

// The window's picture and the chosen radio button follow each other. A swipe chooses the stop whose picture is nearest
// the middle. A stop chosen another way scrolls the window to its picture. aim is that stop while the scroll runs, so the
// pictures it passes are not chosen. The keyboard's focus follows the chosen button, since Enter rides from there.

let aim = null, timer = 0;
const chosen = el => el.querySelector('.opt :checked').value;
const nearest = reel => ORDER[Math.min(3, Math.max(0, Math.round(reel.scrollLeft / reel.clientWidth)))];
const check = (el, k) => { const o = el.querySelector(`input[value=${k}]`); if (o.checked) return; o.checked = true; if (document.activeElement?.name === 'bsStop') o.focus({ preventScroll: true }); };

function pick(el, k, smooth = true) {
  const reel = el.querySelector('.reel');
  check(el, k);
  if (!reel.clientWidth) return;
  aim = k;
  reel.scrollTo({ left: ORDER.indexOf(k) * reel.clientWidth, behavior: smooth ? 'smooth' : 'instant' });
  rest(el, reel);
}

// 150 ms after the last scroll event the window stands still. A scroll that something cut short starts again.

function rest(el, reel) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (!reel.clientWidth) aim = null;
    else if (aim && nearest(reel) !== aim) pick(el, aim);
    else { aim = null; check(el, nearest(reel)); }
  }, 150);
}

// ---------- the full screen ----------

// nav.js calls this once, with the menu, the tab's body and its hooks. The panel covers the map while its tab is open:
// the page has the class bs-cover then, and hooks.cover hears true, and false when the panel shuts. The listeners sit on
// the tab's body, so they outlive a body that nav.js fills again.
//
// The open panel has its own history entry, so a phone's Back button shuts it and stays on the map. Shutting it another
// way takes the entry back, and so does a page that loads on it with the panel shut. leaving is true until
// the browser has done so.

export function wire(rail, body, hooks) {
  let on = false, leaving = false;
  const el = () => body.querySelector('.bsPlan'), tab = rail.querySelector('[data-tab=offworld]');
  const close = () => { hooks.hide(); tab.focus({ preventScroll: true }); };
  const focus = () => el().querySelector('.opt :checked').focus({ preventScroll: true });
  const step = way => { const k = ORDER[ORDER.indexOf(chosen(el())) + way]; if (k) pick(el(), k); focus(); };

  function sync() {
    const now = rail.dataset.tab === 'offworld' && !!el();
    if (now === on) return;
    on = now;
    document.body.classList.toggle('bs-cover', on);
    hooks.cover?.(on);
    entry();
    if (!on) return;
    for (const i of body.querySelectorAll('.reel img')) i.loading = 'eager';
    pick(el(), chosen(el()), false);
    focus();
  }
  function entry() {
    if (leaving || on === !!history.state?.bsPlan) return;
    if (on) history.pushState({ ...history.state, bsPlan: true }, '');
    else { leaving = true; history.back(); }
  }
  addEventListener('popstate', () => {
    if (leaving) { leaving = false; entry(); }
    else if (on && !history.state?.bsPlan) close();
  });
  new MutationObserver(sync).observe(rail, { attributeFilter: ['data-tab'] });
  new MutationObserver(sync).observe(body, { childList: true });
  sync();
  entry();

  body.addEventListener('change', e => { if (e.target.name === 'bsStop') pick(el(), e.target.value); });
  body.addEventListener('click', e => {
    const b = e.target.closest('.turn');
    if (b) step(+b.dataset.way);
    else if (e.target.closest('.back')) close();
  });
  body.addEventListener('scroll', e => {
    if (!on || !e.target.matches('.reel')) return;
    if (!aim) check(el(), nearest(e.target));
    rest(el(), e.target);
  }, { capture: true, passive: true });

  // A finger on the window ends a scroll that still runs, because Chromium ignores a swipe during it.

  for (const t of ['touchstart', 'pointerdown', 'wheel']) body.addEventListener(t, e => {
    if (!aim || !e.target.closest('.reel')) return;
    if (t !== 'wheel') pick(el(), aim, false);
    aim = null;
  }, { passive: true });
  addEventListener('resize', () => { if (on) pick(el(), chosen(el()), false); });

  // Keys stay in the panel. The arrows choose a stop from anywhere in it, and Enter starts its ride unless a button has
  // the focus. The map behind hears none.

  addEventListener('keydown', e => {
    if (!on || e.ctrlKey || e.metaKey || e.altKey) return;
    const inside = body.contains(e.target), way = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (e.key === 'Escape') close();
    else if (way && !e.target.matches?.('.opt input')) step(way);
    else if (e.key === 'Enter' && !e.target.closest?.('#offworld button')) { if (!e.repeat) el().querySelector(`#bsGo-${chosen(el())}:not([hidden])`)?.click(); }
    else if (e.key === 'Tab') {
      const all = [...body.querySelectorAll('button:not([tabindex]), .opt :checked')].filter(b => b.checkVisibility({ visibilityProperty: true }));
      const i = all.indexOf(document.activeElement);
      all.at((i + (e.shiftKey ? -1 : 1)) % all.length).focus();
    } else if (inside) return;
    else return e.stopImmediatePropagation();
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  body.addEventListener('keydown', e => { if (on) e.stopPropagation(); });
}
