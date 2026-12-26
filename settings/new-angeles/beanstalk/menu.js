// The Beanstalk tab's body in the map's menu: the stops, and in their place a stop's own controls while there. nav.js
// fills the tab with it when the map starts, so the first tap shows the list at once. The rides behind it
// (beanstalk.js) load and build after that tap, and wake the buttons.
//
// RIDE holds the seconds of each ride up from the Root. The real times come from the built hall and legs (rideTimes in
// beanstalk.js), and gen/beanstalk-smoke.mjs fails when the two differ.

export const RIDE = { midway: 50, castle: 104, moon: 182 };

const go = (id, cls = '') => `<button id="${id}"${cls && ` class="${cls}"`} disabled aria-busy="true">Loading…</button>`;
// The ride at the end of the Moon's atlas. Tube-lev is the Moon's maglev. The loop is INVENTED.

export const LOOP = { name: 'Tube-lev loop', text: 'Ride a tube-lev, a magnetic train in a glass tube, round Heinlein and under it. About MIN minutes.' };
export const loopRow = min => `
<div class="hd">Ride</div>
<button class="leaf loop" data-ride="loop"><i style="background:var(--accent)"></i><span>${LOOP.name}<small>${LOOP.text.replace('MIN', min)}</small></span></button>`;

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
  <small><span class="desk">Drag to move over the ground. Right-drag turns and tilts.</span><span class="touch">Drag to move. Turn two fingers to turn, slide them to tilt.</span> Atlas lists the colony's places and the tube-lev ride.</small>
</div>`;
