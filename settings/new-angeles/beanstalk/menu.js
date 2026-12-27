// The Beanstalk tab's body in the map's menu: the stops, and in their place a stop's own controls while there. nav.js
// fills the tab with it when the map starts, so the first tap shows the list at once. The rides behind it
// (beanstalk.js) load and build after that tap, and wake the buttons.
//
// RIDE holds the seconds of each ride up from the Root. The real times come from the built hall and legs (rideTimes in
// beanstalk.js), and gen/beanstalk-smoke.mjs fails when the two differ.

export const RIDE = { midway: 50, castle: 104, moon: 182 };

const go = (id, cls = '') => `<button id="${id}"${cls && ` class="${cls}"`} disabled aria-busy="true">Loading…</button>`;
export const esc = t => String(t ?? '').replace(/[&<>"]/g, c => `&${{ '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot' }[c]};`);

// The rides at the end of the Moon's atlas, one row each in the plan's order. A ride with stops opens to them, as New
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

export const menu = `
<div class="bsStops">
  <ol>
    <li><span class="dot"></span><div><b>The Moon</b><small>Heinlein · 376,000 km · ${RIDE.moon} s</small></div>${go('bsGoMoon', 'go')}</li>
    <li><span class="dot"></span><div><b>The Castle</b><small>70,000 km · counterweight · ${RIDE.castle} s</small></div>${go('bsGoCastle', 'go')}</li>
    <li><span class="dot"></span><div><b>Midway Station</b><small>35,786 km · geostationary · ${RIDE.midway} s</small></div>${go('bsGo', 'go')}</li>
    <li class="here"><span class="dot"></span><div><b>The Root</b><small>New Angeles</small></div><span class="tag">You are here</span></li>
  </ol>
  <p class="beyond">Ferries to the Moon leave from the Castle.</p>
  <p class="beyond credit">Earth maps by Solar System Scope, CC BY 4.0.</p>
</div>
<div class="bsMid">
  <div class="hd">Midway Station · 35,786 km</div>
  <div class="row"><button id="bsHome">Home</button>${go('bsUp')}<button id="bsDown">Ride down</button></div>
  <small><span class="desk">Drag to turn. Right-drag or two fingers slide along the tether.</span><span class="touch">Drag to turn. Slide two fingers to move along the tether.</span> Atlas lists the station's places.</small>
</div>
<div class="bsCastle">
  <div class="hd">The Castle · 70,000 km</div>
  <div class="row"><button id="bsCHome">Home</button>${go('bsToMoon')}<button id="bsCDown">Ride down</button><button id="bsCEarth">Down to Earth</button></div>
  <small><span class="desk">Drag to turn. Right-drag or two fingers slide along the tether.</span><span class="touch">Drag to turn. Slide two fingers to move along the tether.</span> Atlas lists the Castle's places.</small>
</div>
<div class="bsMoon">
  <div class="hd">Heinlein · the Moon</div>
  <div class="row"><button id="bsMHome">Home</button><button id="bsMCastle">Fly to the Castle</button><button id="bsMEarth">Home to Earth</button></div>
  <small><span class="desk">Drag to move over the ground. Right-drag turns and tilts.</span><span class="touch">Drag to move. Turn two fingers to turn, slide them to tilt.</span> Atlas lists the colony's places and the tube-lev rides.</small>
</div>`;
