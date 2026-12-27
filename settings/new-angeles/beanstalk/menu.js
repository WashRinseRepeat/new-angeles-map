// The Beanstalk tab's body in the map's menu: the cable with its four stops, and a panel for the chosen stop with one
// button that starts the ride. nav.js fills the tab with it when the map starts, so the first tap shows it at once.
// The stops are radio buttons and CSS shows the chosen panel, so they work before beanstalk.js loads. The rides
// (beanstalk.js) load and build after that first tap, and draw() wakes the buttons.
//
// RIDE holds the seconds of each ride, by where it starts and ends. A pair without an entry has no ride of its own and
// changes at the Castle. The real times from the Root come from the built hall and legs (rideTimes in beanstalk.js), and
// gen/beanstalk-smoke.mjs fails when the two differ.

export const RIDE = {
  root: { midway: 50, castle: 104, moon: 182 }, midway: { root: 54, castle: 65 },
  castle: { root: 104, midway: 46, moon: 90 }, moon: { root: 210, castle: 103 },
};

export const esc = t => String(t ?? '').replace(/[&<>"]/g, c => `&${{ '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot' }[c]};`);

// The rides in the Moon's Tube-lev tab, one row each in the plan's order. A ride with stops opens to them, as New
// Angeles' lines do. Where trains leave both ways, a stop opens to them, each by its next stop, as on New Angeles' train
// board. data-way is 1 along the ride and -1 against it. A ride without stops starts from its row. Tube-lev is the
// Moon's maglev. The rides are INVENTED.

const about = ({ path, clock }) => { const min = Math.max(1, Math.round(clock.total / 60)); return `${path.closed ? 'Loop' : 'Line'}, ${(path.len / 1000).toFixed(1)} km, about ${min} minute${min > 1 ? 's' : ''}${path.closed ? '' : ' each way'}.`; };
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
  <p class="rides">${about(r)} Choose a station to board.</p>
  <div class="stns">${r.path.stops.map((o, i) => station(r, o, i)).join('')}</div></details>` : `
<button class="leaf ride" data-ride="${esc(r.id)}"><i style="background:${esc(r.color)}"></i><span>${esc(r.name)}<small>${about(r)}</small></span></button>`)).join('')}` : '');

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
  'midway>moon': 'No ride goes straight there. Ride up to the Castle first, then take the ferry to the Moon.',
  'moon>midway': 'No ride goes straight there. Fly to the Castle first, then ride down to Midway Station.',
};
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

// What stop k shows to a visitor at stop at. state gives 'ready', 'loading' or 'failed' for the ride to a stop. to is
// where the button goes: the stop itself, or the Castle where the way there changes.

function view(k, at, state) {
  if (k === at) return { under: 'You are here', way: 'You are here. Choose another stop to go there.' };
  const direct = !!RIDE[at][k], to = direct ? k : 'castle', st = state(to), { the } = STOPS[to], up = ix(to) > ix(at);
  const verb = at === 'moon' || to === 'moon' && at === 'castle' ? 'Fly' : up ? 'Ride up' : 'Ride down';
  return {
    to, st,
    under: { loading: 'Loading', failed: 'Unavailable' }[st] ?? (direct ? STOPS[k].under : 'via Castle'),
    way: st === 'failed' ? `${STOPS[to].name} did not load, so you cannot ride there now. Check your connection, then reload the page.`
      : [WAY[`${at}>${k}`], direct && `The ride takes ${secs(RIDE[at][k])}.`].filter(Boolean).join(' '),
    cta: st === 'failed' ? 'Reload the page' : st === 'loading' ? `<i class="spin"></i>Loading the ride to ${the}` : `${arrow(up)}${verb} to ${the}${direct ? '' : ' first'}`,
  };
}

const stop = (k, v) => `<label class="opt${k === 'root' ? ' here' : ''}" data-k="${k}"><input type="radio" name="bsStop" value="${k}" autocomplete="off"${k === NEXT.root ? ' checked' : ''}>
    <svg class="glyph" viewBox="-26 -17 52 34" aria-hidden="true">${GLYPH[k]}</svg><i class="dot"></i><b>${STOPS[k].tab}</b><small>${v.under}</small></label>`;
const plan = (k, v) => `<div class="plan" data-k="${k}"><div><h3>${STOPS[k].name} <small>${STOPS[k].where}</small></h3><p>${STOPS[k].what}</p><p class="way">${v.way}</p></div>
    <button class="cta" id="bsGo-${k}" data-to="${v.to ?? ''}" data-st="${v.st ?? ''}" aria-disabled="true" aria-busy="${!!v.cta}"${v.cta ? '' : ' hidden'}>${v.cta ?? ''}</button></div>`;
const first = ORDER.map(k => [k, view(k, 'root', () => 'loading')]);

export const menu = `
<div class="bsPlan" data-at="root">
  <p class="intro">The Beanstalk is a cable from Earth into space. Cabins called pods ride up and down it.</p>
  <div class="strip" role="radiogroup" aria-label="Stops on the Beanstalk">${first.map(a => stop(...a)).join('')}</div>
  <div class="plans" aria-live="polite">${first.map(a => plan(...a)).join('')}</div>
  <div class="cam" hidden>
    <p data-at="midway castle"><span class="desk">Drag to turn. Right-drag or slide two fingers to move along the cable.</span><span class="touch">Drag to turn. Slide two fingers to move along the cable.</span></p>
    <p data-at="moon"><span class="desk">Drag to move over the ground. Right-drag to turn and tilt.</span><span class="touch">Drag to move. Turn two fingers to turn, slide them to tilt.</span></p>
    <button id="bsHome" aria-label="Home view: move the camera back to where it started here">Home view</button>
  </div>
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
  el.querySelector('.cam').hidden = at === 'root';
  for (const p of el.querySelectorAll('.cam p')) p.hidden = !p.dataset.at.includes(at);
}

// Chooses the stop to show on arrival: the one the visitor still wants to reach, or the next one along.

export const choose = (el, at, goal) => { el.querySelector(`input[value=${goal && goal !== at ? goal : NEXT[at]}]`).checked = true; };
