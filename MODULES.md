# Map spike modules

The engine (`engine/`) is generic. Everything that belongs to New Angeles lives in the setting pack `settings/new-angeles/`. `SETTINGS.md` says how to make another pack. `LESSONS.md` collects what building New Angeles, Emberford and Nuremberg taught: performance, graphic errors, art direction, terrain, infrastructure and workflow. Read it before building or extending a pack.

## Run and preview

- Server: `http://localhost:8766` serves the repo root. Start it with `node spikes/map/gen/serve.mjs` (no-cache, binds 127.0.0.1, takes edit-mode saves; optional port argument). `python3 -m http.server 8766` from the repo root also works, without saves.
- Whole city: `http://localhost:8766/spikes/map/`
- One place, labeled landmark or district: `?focus=<slug>`, the slug of its name, such as `?focus=quinde-plaza`. A name with a ` · ` answers to each part, as in `?focus=haas-arcology`.
- A maglev ride: `?ride=<line>`, such as `?ride=grand-loop`. A Beanstalk trip: `?trip=<from>><to>` with `root`, `midway`, `castle` or `moon`, such as `?trip=root>midway`. `&at=<seconds>` starts either one further along.
- One kit family on an empty grid, at style weights 0 / 0.5 / 1: `?showcase=<family>`
- GM edit mode: `?edit=1` on localhost or 127.0.0.1. See "Edit mode" below.
- Review mode: the tuning panel's Feedback button or `?review=1` opens the feedback drawer and the path scrubber (`engine/review.js`). The dev server saves notes into `feedback/`; the live site saves them to the VPS notes service (`gen/feedback-server.mjs`). `feedback/README.md` says how a session reads and works them (`node spikes/map/gen/feedback.mjs`).
- One layer: `?layer=all|undercity`. Layers are a horizontal slice. Built-in materials clip through `renderer.clippingPlanes`, and custom shaders should discard above `uClipTop`.
- `window.spike` exposes `camera`, `controls`, `PLACES` and more for screenshots.
- Page check: `node spikes/map/gen/check-pages.mjs` lists any element id or tab the engine reads that a setting's page lacks. Run it after changing the page markup, because every page is a copy.
- Beanstalk smoke: `node spikes/map/gen/beanstalk-smoke.mjs` loads the Midway and Castle deep links, opens one atlas card in each and fails on page or shader errors, in about 40 s. Run it after every Beanstalk change, before the slow `network-check.mjs`.
- Beanstalk build time: `node spikes/map/gen/beanstalk-profile.mjs` times each build step from the tab tap to Castle ready, from the `bs:*` marks. `--firefox` times Firefox, and `--cpu` splits each step's main-thread time by file. About 20 s a run.
- Screenshots: `node spikes/map/gen/shot.mjs --page=<file> --out=<dir> --view=name:x,y,z,tx,ty,tz [--hour=22] [--layer=name] [--clear]` renders fixed views in its own headless browser and prints draw calls, triangles and console errors. `--clear` opens the page with `?clear=1`: fog 50 times further out, no clouds, no street mist. Use it for test renders, not for draw-call budgets, because tiles past the fog keep drawing. Run it in the foreground. Pass each `--view` as its own argument.
- Fill and network bake: `node spikes/map/gen/bake-fill.mjs <built folder>` writes `<folder>/fill.bin`, `<folder>/net.json` and `<folder>/build.json` (a hash of every file in the folder, which keys the browser's city cache). Only `deploy.sh` (into `public/map`) and the public export run it, so a bake never outlives its code and data. Without the files the map computes the analysis and lays the network. `?bake=0` forces both. `?loops` changes what the network lays, so it also skips the network bake. A new switch that changes the network must join it in `core.js`.
- City cache: in a built tree (one with `build.json`) a finished city is stored in the browser (IndexedDB, `engine/citycache.js`), keyed by the tree's id, the start view (`?focus`, `?view`) and the saved tuning, at most two cities. A later visit with the same key restores it instead of building it. `?bake=0` skips it. The check harness opens fresh browser contexts, so checks always build. To check a restore, load the same built tree twice in one context and compare `window.spike.cityState()`.
- Top-down: `node spikes/map/gen/topdown.mjs --page=<file> --rect=x0,z0,x1,z1 --mpp=<m> --out=<file>` renders a straight top-down image of a world rectangle. Render the rectangle a source map covers to overlay the two, as `settings/gareth/compare.html` does.
- Regression check: `node spikes/map/gen/regress.mjs [ref]` captures fixed views of the working tree and of a git ref (default `main`) and compares draw calls, pixels, labels, build stats, ride tours and console errors. Run it before merging an engine change. It needs `npm install` in `gen/` (for three.js) and Playwright with Chromium. `--views=default,ride` limits the views, `--page=<file>` checks another setting's page, `--gpu` skips SwiftShader. It loads each query's page in both trees at once, so the two captures share the machine's load.
- Map loads in the checks: `network-check.mjs`, `protect.mjs` and `trainmap-check.mjs` open the map through `openMap` in `gen/harness.mjs`, which keeps at most `MAP_PAGES` maps open at once in one run (default 3, at least 2), because each holds 1.5 GB or more. `network-check.mjs` starts all its loads at the start and waits for each when its check comes up. Its ride checks pump frames with `__pump(n, true)`, which skips the 60 Hz browser frame waits. `tour-check.mjs` plays the episodes on the same frozen clock (`INIT` with `{ clock: true }`), 5 frames of 50 ms per second of audio, so a run takes the same frames however busy the machine is.

## Files

| Path | Owns |
|---|---|
| `index.html` | page and the import map. It links `ui.css` and New Angeles' `theme.css`. `<meta name="setting">` names the setting pack. It loads `engine/ui.js` |
| `ui.css` | the interface stylesheet, its colours and font as CSS variables. A pack's `settings/<id>/theme.css` overrides them |
| `engine/clouds.js` | cloud decks for the cloud pass: `cloudLayer`, and the pack's `look.clouds` |
| `engine/hills.js` | a terrain module of rolling hills and woods, for packs without their own |
| `engine/chunks.js` | cuts large static meshes and instanced meshes into chunks (`chunkGrid`, `split`, `chunkInstances`), so the view and the shadow map skip what they do not see |
| `engine/country.js` | country on the hills from the pack's `look.country.types`: layouts (fields, blobs, outlines), painters into one ground texture, and builders (edges, plots, clusters, canopies, scatter, pack modules) in one merged mesh |
| `engine/daylight.js` | the day clock: blends the pack's `look.clock` keyframes by the hour, moves the sun and moon, and draws the sky dome with its haze and stars |
| `engine/relief.js` | the lie of the land: the city file's hills, lot and site platforms, `groundAt`, and the retaining walls |
| `engine/groundmap.js` | the ground map: the town plan painted into a texture and drawn as cobbles, earth lanes, verges and yards, from the pack's `look.groundMap` |
| `engine/groundplan.js`, `engine/groundplan.worker.js` | paint the town plan that `groundmap.js` draws from, in a worker; on the main thread where a worker cannot start |
| `engine/boats.js` | boats on the city file's rivers, from the pack's `boats`; on a river with a direction, on its reaches |
| `engine/rivers.js` | rivers with a direction, from the pack's `rivers`: lines with heights and widths, falls, the land round them (`shapeLand`) and the geometry `render.js` draws |
| `engine/people.js` | people on foot: walkers on the streets and crowds round points, from the pack's `people` |
| `engine/setting.js` | loads the active setting pack (`SETTING`) and resolves its paths. See `SETTINGS.md` |
| `engine/state.js` | `H` and the shared mutable state `S` (`FRAME`, `DECOR`, `flicker`, `BASE`, `trafficT`) |
| `engine/core.js` | city data, layout maths, district styles (`STYLES`, `styleAt`), named places |
| `engine/render.js` | renderer, scene, camera, bloom, fog, labels, ground surfaces, quality levels. `EXTRAS` lists costly touches, such as the Castle rock's bump shadows, that auto quality sheds before it steps a level down |
| `engine/depth.js` | the scene's depth buffer: 24-bit, or the reversed float depth of `look.depth`, with the order flat layers draw in |
| `engine/instances.js` | instanced meshes, building shader, placement helpers, tiles, beam / puff / textSign |
| `engine/grammar.js` | lot prisms, tower grammar, archetypes, core kits, named-location helpers |
| `engine/transport.js` | maglev, highways, street and sky traffic, default Beanstalk, ride routes and station sites |
| `engine/carshape.js` | the streamlined maglev car's geometry: profile, nose, doors and the rider's cab. New Angeles and the Moon's tube-lev share it |
| `engine/ride.js` | district station kits and the maglev ride: train, rider camera, the ride's panel (it fills the page's empty `#ride`), and tours that join several lines into one route |
| `engine/music.js` | the one music player: the ♪ button and panel, Auto or Choose track, crossfades; `tune(key)` asks for a track, `null` the theme |
| `engine/offworld.js` | `OFFWORLD`, the hooks a trip off the map sets in the frame loop (`frame`, `tick`, `after`, `active`) |
| `engine/generator.js` | lot frames, zones, block sites, filler, `generate()`, showcase |
| `engine/maths.js` | `smooth`, `smoother`, `lerp`, `hash`, `rng`, which touch no page, so a worker can import them (`core.js` re-exports them) |
| `engine/reliefcore.js` | the relief lookups that read only data (`reliefOf`, `wetOf`, `channelOf`); `relief.js` and the land worker make theirs from them |
| `engine/citycache.js` | stores a finished city in the browser and restores it (`generator.js` `buildState`, `instances.js` `tileState` / `restoreTiles`) |
| `engine/fillbake.js` | packs the open-ground analysis (`fillCells`: infill sites, band, fill cells) into `fill.bin` |
| `engine/netbake.js` | writes and restores the laid maglev network (routes, stations, raised highway samples) as `net.json` |
| `engine/api.js` | fills `H`, loads kit families and landmarks, seats places, first build |
| `engine/ui.js` | layers, labels, card, tuning panel, frame loop (entry point). `tuneGroup(name, rows)` adds a tab to the tuning panel for a part that loads later, such as the Castle's rock and halo |
| `engine/rise.js`, `rise.worker.js` | New Angeles' loading screen, the growing city. The worker draws it, `rise.js` starts it and says when the map may show. `RISE` is what the engine reads of it |
| `engine/risetune.js` | the tuning panel's Loading tab: replays the growing city from any checkpoint |
| `engine/loadprobe.js` | the loading test for a real phone, `?rise&probe=load` |
| `engine/nav.js` | search, atlas, session tours, minimap, category chips (Gareth) |
| `engine/review.js`, `review.css` | review mode: feedback drawer, path scrubber, replay links (loaded by the tuning panel's Feedback button or `?review=1`) |
| `gen/feedback-store.mjs`, `feedback-server.mjs` | the notes API, used by `serve.mjs` and by the live notes service on the VPS, which `deploy.sh` updates |
| `engine/pick.js` | what stands under a click: reads one pixel of the last frame's depth and gives the landmark, place or neighborhood there |
| `engine/paths.js` | the scripted paths review mode scrubs: rides (ride.js), audio tours (audiotour.js), the Beanstalk trip (beanstalk.js) |
| `feedback/` | dev review notes, one JSON and its pictures each, and `live/`, the mirror of the live notes. Gitignored except `README.md`. `gen/feedback.mjs` prints and closes both |
| `engine/edit.js` | GM edit mode: place footprints, change requests (loaded only with `?edit=1` on localhost) |
| `places.json` | seat of each campaign place: `at`, `size`, `rot`, `snap` |
| `requests/` | GM change requests, one JSON and PNG each. `requests/README.md` says how to work them |
| `gen/serve.mjs` | local dev server with `POST /api/places`, `POST /api/requests` `/api/feedback` and `/api/heinlein`; serves byte ranges, so tour audio can seek |
| `gen/heinlein-data.mjs`, `gen/heinlein-shape.mjs` | the Heinlein planner's heights and pictures (10 s, rerun after places on the Moon change), and the check of a plan before it is saved |
| `tools/heinlein/` | the Heinlein planner: moves places, lines and the tube-lev rides with their stops on the Moon and saves them to `moon/plan.json` |
| `districts.json` | one-line canon summaries per district, for the atlas |
| `layouts/index.mapindex.json` (site) | `map-index.json`: locations and recaps with their location links in order, for tours and search |
| `settings/new-angeles/` | the New Angeles setting pack: `setting.js`, styles, station kits, tour moves, kits, places, card texts, landmarks |
| `emberford.html`, `settings/emberford/` | Emberford, a walled medieval town. `gen/town.py` writes its `city.json` from `town.json`. It stays off the live site and out of the public copy |
| `gen/town.py` | walled-town generator: wall, gates, streets, plots, wards, landmark sites, greens and a river |
| `desert-test.html`, `settings/desert-test/` | a desert test pack for `look.country` terrain types on Emberford's town, with a pack builder module (`kits/well.js`). It stays off the live site and out of the public copy |
| `sandbox.html`, `settings/sandbox/` | the sandbox test town, a minimal pack. `make-city.py` writes its `city.json`. It stays off the live site and out of the public copy |
| `settings/new-angeles/undercity.js` | the Undercity layer for every district, a pack layer |
| `settings/new-angeles/places/<slug>.js` | one named location block |
| `settings/new-angeles/kits/<family>.js` | one kit family |
| `gen/gen.ts` → `city.json` | streets, lots, district outlines, quarters (such as Mercado Baja), places (copied from `places.json`) |

## Place module

```js
export const meta = { title, district, type, summary, color: [r, g, b] };
export function build(H, p, cx, cz) { /* ... */ return pinHeight; }
```

- Footprint: `size` in `places.json`, else `meta.size = [w, d]`, else a 68 m square (`H.BLOCK`), centred on `cx, cz` (the origin). A larger place takes every lot and block site under its footprint, past its own block's edge. `H.frame()` gives `{ w, d }`. `+z` is the main front.
- Seat: `places.json` (read at runtime by `engine/api.js`, and copied into `city.json` by `gen.ts`). `at` is a world point in metres. With `snap: true` the engine seats the place on the nearest free large block within 260 m; `rot` (radians) overrides the block's rotation, `null` keeps it. With `snap: false` it builds exactly at `at`, rotated by `rot`. `H.decor` meshes parent to the seat.
- Tag at least one mesh with `mesh.userData.place = p` so clicks open the card.
- Lore: `content/locations/<slug>.md`. Reference image: `content/images/<slug>.png`.

## Kit module

```js
export function kits(H) { return { name(x, z, s, st, b, r) { /* ... */ } }; }
export const tiers = { bdc: { 0: ['name'] }, rut: { 2: ['name'] } };
```

- Kits build in the lot's local frame. `put` rotates output onto the real lot.
- `s` is the usable square side. `H.frame()` gives the lot rectangle `{ w, d }` when the kit runs on a city lot. `H.frame().front` is the local unit vector `{ x, z }` toward the nearest street; put shop fronts there. It is null in the showcase.
- `st` is the blended district style (`st.w` on the pack's style axis; in New Angeles 0 is Base de Cayambe and 1 Rutherford). `b` is a height boost. `r()` is the lot's seeded random.
- Tiers: `bdc` has 0..2, `rut` has 0..3, low to high density.

## Block kits

```js
export function blocks(H) { return { name: { zone: 'industry', build(x, z, w, d, st, r) { /* ... */ } } }; }
```

- A block kit fills a whole city block. `w` and `d` are the block rectangle, 42 to 136 m a side (26 m and up in the `chakana` zone). It builds in the block's local frame around `x, z`, like a lot kit.
- Zones choose the blocks. The pack lists them in `kits.blockZones`. New Angeles has these:
  - `industry`: industrial patches in Base de Cayambe and the border, 120 m apart, up to 28 blocks.
  - `chakana`: blocks from 30 m a side in Chakana within 900 m of the Root, nearest first in each of eight sectors, up to 60.
  - `housing`: mega-housing in Base de Cayambe and Chakana, 240 m apart, up to 30.
- Lots under a block kit are not built. City sliders in the Tuning panel scale each zone's count.
- `?showcase=<family>` lays block kits out in a row of 110 × 80 m blocks behind the lot kits.

## District families

Each new district owns `settings/new-angeles/kits/<district>.js` (esmeraldas, nihongai, manta, laguna-velasco, rabotgorod, la-costa, quinde, guayaquil). Design: `design/districts/<district>.md`.

```js
export function kits(H) { return { name(x, z, s, st, b, r) {} }; }           // lot kits
export const tiers = { '<district>': { 0: [...], 1: [...], 2: [...] } };      // replaces the district's placeholder tiers
export function blocks(H) { return { name: { zone: '<district>', build(x, z, w, d, st, r) {} } }; }  // up to 16 blocks, 140 m apart
export function landmarks(H) { return { name: { at: [px, py], label: 'Blue Sun Stadium', minSide: 46, reach: 400, build(x, z, w, d, st, r) {} } }; }
```

- `st.id` is the dominant district, `st.mix` lists `[id, weight]`, and `st.signs` is the district palette. `st.w` places the style on the old Base de Cayambe (0) to Rutherford (1) axis.
- `H.subareaAt(x, z, scale = 1)` names the sub-area under a world point, with circles grown by `scale` (for example `'New Akiba Quarter'`), so a kit can vary by sub-area. `H.styleAt(x, z)` gives the style anywhere.
- A landmark may add `update(t, dt)`, which the engine calls every frame.
- A landmark claims the free block nearest `at` (map px on the canon map, as in `design/map-trace.json`) within `reach` metres and builds there like a place: `H.decor` is a group at the block, `H.frame()` is the block rectangle.
- `H.worldOf(x, z)` turns a local point into world coordinates (for `H.subareaAt`), and `H.toLocal(x, z)` goes back, for parts placed off the lot or block. `glow` takes an optional `ry` after `rgb`.
- Lots under 16 m wide go to the district's tier 0 kits 80% of the time, so tier 0 kits must work on lots from about 6 m.
- A style may set `yardKit` (a lot kit for lots that fail the density roll, instead of the engine's yard) and `noFill: true` (no filler buildings on bare ground). La Costa and Laguna Velasco use both.
- Kit names share one namespace across all families. Prefix new names with the district (`esm_`, `nih_`, ...).

## Families

Files in `settings/new-angeles/kits/`.

| File | Owns |
|---|---|
| `industry.js`, `nature.js` | lot-scale industry and green kits, placed by land-use zones |
| `heavy.js` | block-scale industry (`industry` zone) |
| `chakana.js` | Root-district blocks (`chakana` zone) |
| `favela.js` | lot-scale Base de Cayambe housing, added through `tiers.bdc` |
| `mercado.js` | lot kits for the Mercado Baja quarter. When it has kits, every quarter lot uses them |

Every family file exports `kits(H)`, even when it returns `{}`.

## Landmarks

```js
export function build(H, group) { /* ... */ return { top, update(t, dt) {} }; }
```

The pack names these modules in `setting.js` (`centre.module`, `terrain`). New Angeles keeps them in `settings/new-angeles/landmarks/`.

- `landmarks/beanstalk.js` gets a group at the centre (the Root). `top` sets the pin height.
- `landmarks/root-shape.js` holds the Root's column curve and leg tables. The `spire` shader in `engine/rise.worker.js` repeats them by hand, so change both.
- `landmarks/pod.js` holds the one beanpod shape (22 by 9 m, three decks; the cargo doors and the paint are invented). The hall, the outside climbers, the rides, Midway and the Castle all build from it, so change a pod there only. A cabin has a door for the hall and a port for the gangways at Midway and the Castle. `BAY_POD` in `castle/terminal/hull.js` dims the pods under the Castle's bay lamps.
- `landmarks/root-station.js` builds the Southwest Line's station house and gatehouse at the Root. The engine lays the track, platforms and name boards, from `centreStation` in `setting.js`: `in` is the stop's distance from the line's end (over 37.5 m, or a train turns at a bare end) and `house` turns off the kit, the stilts and the first 100 m of pylons.
- `landmarks/tether.js` holds the tether's shape and its look high up. The city, both rides (`climb.js`), the explorers (`midway.js`) and the cloud haze all use it, so change the look there only. `climb.js` `track()` is the heavy track.
- `landmarks/root/` holds the Root's interior, all invented. `frame.js` has the measures, the lamps and the mesh kit, `atlas.js` the one texture, `shell.js` the hall, its ribs, the plaza's underside and the throat, `shops.js` the shops and rooms, `lobby.js` the sky lobby inside the sky ring, `dome.js` the Earth Station's glass dome with the iris that opens for pods, `well.js` the logistics decks and the tether, `gate.js` the visitor gate, its scanners and bridges and the glass lifts, `loops.js` the loops' terminal below ground, `tunnels.js` the loops' tunnels up to it (they end at `HALL.wall`) and `rider.js` the pod of a Beanstalk ride. `clock.js` is the timetable of pods, lifts, gangways and hatches. It imports only `root-shape.js`, and the outside climbers read it too. `interior.js` puts them together and draws them in place of the city: in the hall, the well, both terminals and the tunnels near them. In the Southwest Line's gatehouse the view direction decides (`inside`).
- `beanstalk/board.js` is the ride through the Root, up and down. It drives the Southwest Line's train itself (`driveTrain` and `freeTrain` in `engine/ride.js`), so no other train of that line is on the track, and it hands the interior its own clock (`interior.ride`). At the crown the interior and the city draw together (`interior.view('both')`) from 64 m below it until the opening has left the view, so the rider can look down while leaving. `run.log` lists where either came in or went, and `run.pops` counts the swaps in plain view, which must stay 0. The slider **Slow start** in the tuning panel's Ride tab switches between the 12 s start, which speeds up all the way, and the quicker 10 s one.
- `landmarks/terrain.js` gets a group at the origin and replaces the flat ground, the slab and the water. The undercity view hides it.
- Landmarks build their own meshes. The instanced helpers reset on every rebuild, so landmarks should not use them.

## Train map

The Maglev tab opens a full-screen SVG map of the lines, drawn by `engine/trainmap.js`. A board beside the map names the station the ride starts at and holds one button per train that leaves it, named by the next stop. A click on any station moves the start there, and a click on a train starts the ride through `startRide(st, dir)` in `engine/ride.js`. A click on a line shows it alone.

- `engine/schematic.js` holds the pure geometry. It builds octilinear legs, offsets parallel lines and orders stations.
- `engine/trainmap.js` draws the map and the board from `SETTING.transport.maglev.schematic`, places the names and wires the clicks. On an upright phone or tablet the board is a sheet at the bottom, by the same media query as in `ui.css`.
- `transport.maglev.schematic` in `settings/new-angeles/setting.js` holds `stations` (grid points with a label side), `bends`, `lines` (colour, side and path) and `landmarks`. A pack without this key keeps the old `#ridePick` station list.
- `node spikes/map/gen/schematic-check.mjs` checks the geometry.
- `node spikes/map/gen/trainmap-check.mjs` loads the map and checks the train map and the ride start.

## Trips off the map

A pack with `offworld` in `setting.js` gets a rail tab with a body in the menu. Each time the tab opens, `engine/nav.js` calls the module's `open(body, hooks)`. `body` is the tab's body, `hooks.stop()` ends the map's tours and cards, and `hooks.show()` opens the tab. `offworld.menu` names a small module whose `menu` markup fills the body when the map starts, so the first tap shows it while the large module still loads. Its optional `wire(rail, body, hooks)` makes that markup work before the module arrives. `hooks.cover(on)` hears whether the panel covers the whole map (the page then has the class `bs-cover`). `offworld.gate` names a URL parameter that hides the tab unless it is set to something other than 0. `offworld.link` names the parameter that opens the tab on load, and the module reads its value to pick the stop (`?beanstalk=castle`). New Angeles sets only `link: 'beanstalk'`, so the tab shows for everyone. The trip sets hooks in `OFFWORLD` (`engine/offworld.js`), which the frame loop in `engine/ui.js` calls:

- `frame(dt, t)` runs first. When it returns true the trip has drawn the frame, and the city neither moves nor renders.
- `tick(dt, t)` runs after the map's own camera work, so the trip can own the map's camera.
- `after()` runs right after the city's frame is drawn, while the canvas still holds it.
- `active` makes the map ignore clicks on its places, and holds the map's automatic quality still, since the trip's own frame rate says nothing about the city's.

New Angeles' Beanstalk ride lives in `settings/new-angeles/beanstalk/`:

| File | Holds |
|---|---|
| `beanstalk.js` | the tab's stops and Midway's controls, the trip's phases (city, space, Midway), boarding, the dissolves and the return |
| `climb.js` | the timeline and height curve, the rider's view from inside the pod, the pod's frame, captions and the near scene round the climber |
| `space.js` | Earth, sun, stars and the city's top-down night render (`topdown-night.jpg`) |
| `station.js` | Midway Station and its neighbors, its places and their interiors |
| `midway/` | Midway's landmarks and the deck top, one file each, built from station.js's `KIT` |
| `probe.html` | Midway alone, for `gen/station-shot.mjs`, which renders the station in seconds without the city |
| `midway.js` | exploring Midway: orbit, labels, cards, interiors that open up close |
| `moon/HEINLEIN.md` | the Moon's brief: places, data, light modes, the tube-lev rides and how to edit them |
| `moon/plan.json` | every place, hill, line, road and belt of Heinlein, and the rides. `tools/heinlein` edits it |
| `moon/ends.js`, `moon/ride-path.js`, `moon/ride-time.js` | the stations' ends, the lines' and the rides' paths, a ride's timetable. Plain JS, shared with the planner |
| `moon/land/loop.js` | every tube-lev ride: tube, portals and doors, bore, trains, stations |
| `moon/station.js` | one stop of a ride, above ground or in a tunnel |
| `moon/land/cinch.js`, `gyre.js` | the Cinch, a crater town with an open bowl, and the Gyre, a flight ring. Both build only if the plan has their site |
| `moon/ride.js` | a ride: cab, camera, panel, stops |
| `moon/train.js` | the tube-lev cars: New Angeles' car (`engine/carshape.js`) narrowed, in the Moon's colors. One model at every distance |
| `moon/under/service.js`, `station.js` | sights beside the tunnel: Lunacent's service levels, a small station. `service.js` holds the shader and figures of both |
| `moon/under/sealed.js`, `foundations.js` | a sealed side tunnel, old mining foundations. `sealed.js` holds the rock tools of both |
| `moon/under/harriman.js`, `vault.js` | the bridge through Harriman's shaft, the window into Haas-Bioroid's vault. They work with `land/harriman.js` and `land/hbrd.js` |
| `moon/under/cinch.js` | the glass tube through the Cinch's bowl. It works with `land/cinch.js` |

The ride starts on a train into the Root, and the rider boards a pod at the gate (`beanstalk/board.js`). The climb up to about 8 km is the map itself, with its camera in the pod. Above that the module draws its own frames, and the city stays in memory. Both ways, the step between the two happens inside a cloud deck that covers the view for about a second. The whole ride stays in the pod, which rises into the dock bay inside Midway Station Down. Once it docks, the camera backs out through the glass and glides to Midway's home view, where the station's orbit takes over. The ride down starts with the same glide in reverse. It ends on a train out of the Root, and the camera rises to the map's start view. Above 3 km the climb leaves out parts under a pixel, and the city does not draw behind the closed cloud deck (`specks` in `engine/instances.js`). To redraw `topdown-night.jpg`, see the comment above `CITY` in `space.js`.

## Helper API `H`

| Helper | Use |
|---|---|
| `bld(x, z, w, d, h, st, r, { y0, lit, shape, roof, glow, ry, skin, kibble })` | windowed building volume. `kibble: false` skips facade add-ons. Shapes `box`, `cyl`, `oct`, `pyr`. Skins `H.SKINS` |
| `prop(kind, x, y, z, sx, sy, sz, rgb, ry, rx)` | lit solid. Kinds `box`, `cyl`, `cone`, `dish`, `lattice` |
| `glow(x, y, z, sx, sy, sz, rgb)` | unlit emissive box. Values above 1 bloom |
| `put(H.GLOWS.sphere \| H.GLOWS.ring, ...)` | emissive sphere or halo ring |
| `sign`, `neon`, `holo`, `helipad`, `roof`, `kibble`, `beacon`, `flickerGlow` | signage, rooftop clutter, lights. `flickerGlow(…, r, dim)` with a share such as `.7` wavers like a flame |
| `crownOf(kind, top, H, st, r, accent)`, `grammarTowerBody(x, z, W, D, H, st, r, force)` | tower grammar pieces |
| `panel(tex, x, y, z, w, h, ry, gain)`, `neonTexture(lines, color, opts)`, `canvasTexture(w, h, draw)` | textured planes, drawn signs |
| `plate(cx, cz, rgb)`, `stringLights(a, b, sag, n, rgb)` | block ground, light strings |
| `pool(x, z, radius, rgb)` | soft additive light pool on the ground. Keep rgb around .05–.15 |
| `beam(a, b, t, rgb, kind)` | box from point `a` to point `b` (`[x, y, z]`), `t` thick. `kind: 'glow'` makes an unlit light strip |
| `puff(x, y, z, radius, rgb)` | see-through smoke or steam ball. Keep rgb dim, near the fog colour |
| `textSign(text, x, y, z, w, h, ry, rgb)` | neon text plane from a shared atlas (512 slots, about 4:1). Tint above 1 blooms. Prefer this to `panel()` in kits |
| `decor` | `THREE.Group` for custom meshes. Standard and basic materials get scene fog |
| `instanced(mesh)` | register a kit's own `InstancedMesh` so `generate()` resets and uploads it |
| `THREE`, `mixStyle`, `rng`, `skip` (draws numbers and drops them), `hash`, `lerp`, `smooth`, `grey`, `FACES`, `PROPS` | basics |
| `CENTRE`, `CENTRE_R`, `AXIS`, `SETTING`, `mapToWorld([u, v])` | the centre point and plaza radius, the style axis ends, the pack, map px to world metres |
| `BDC`, `RUT` | New Angeles' style axis ends, added by the pack's `styles.helpers` |

## Rules

- Edit only your own files.
- Randomness only from `r()` or `H.rng(H.hash(a, b))`. Never `Math.random`.
- Prefer instanced helpers. Custom meshes: keep each place under about 300, and merge geometry where you can (`three/addons/utils/BufferGeometryUtils.js`).
- Light is dim by design. Keep emissive values mostly under 1 and let only signs and accents bloom.
- Comments: short, present tense, matching the existing code.

## Edit mode

`?edit=1` on localhost or 127.0.0.1 loads `engine/edit.js`. The live site never loads it.

- Start: `node spikes/map/gen/serve.mjs 8769` from the repo root (or the `map-edit` launch config), then open `http://localhost:8769/spikes/map/?edit=1`. Port 8766, the default, is taken by `map-spike`.
- The camera goes top-down over the ground. The Top-down button toggles it.
- Move / size: click a footprint to select it. Drag it to move, drag a corner to resize about the centre, drag the amber knob to rotate (Shift snaps to 15°). The green dotted outline is the block the place snaps to. The side panel has number fields and the snap checkbox. Turning snap off keeps the place where it stands.
- Landmarks show violet footprints. Drag a block landmark onto another block: it takes that block's size and turn, and its seat lands in `places.json` as `"lm:<name>": {"at": [x, z]}`, the block's centre. A free landmark (kit `free: [w, d, a]`) keeps its footprint: drag it to move it, drag the amber knob or type degrees to turn it. Its seat is `{"at": [x, z], "rot": radians}`.
- While a landmark moves, its footprint turns green where the spot is clear and red where it breaks a rule, and the panel names each reason: outside its home district, a block under its `minSide`, a block already taken, on or by a maglev line, highway or station, over a tunnel hood or at a portal, on a pylon, stilt or pier, over another landmark or a place, or, for a free landmark without `claim`, on lots or block buildings. A rule that already held where it was built shows as a grey note and does not block. Save and Apply refuse while a moved landmark is red.
- Revert to kit spot removes the landmark's `places.json` entry on the next save. ↺ in the change list undoes this session's change.
- After Apply, a note names any other landmark the rebuild moved (a freed block can draw one in).
- Check (dev server only): select a landmark with no unsaved change and press Check. The server runs `protect.mjs`, the landmark subset of `network-check.mjs` and `tour-check.mjs` for the episodes whose cues name the landmark, one run at a time, in 3–5 minutes. PASS and FAIL lines stream into the panel and survive a reload. `GET /api/check` returns the last run.
- Changes list old → new per place, with revert and Undo. Buildings move only on Apply, because places build into shared instanced meshes.
- Apply · rebuild saves `places.json` and reloads the page with the same view.
- Change request: click 3 or more ground points, close on the first point or Enter, type the request, save. The file lands in `requests/<yyyy-mm-dd>-<slug>.json` with a PNG. Open requests draw as numbered amber outlines; click one in the list to fly to its camera.
- Without `gen/serve.mjs` the page cannot write: Copy patch puts the changed `places.json` entries on the clipboard, Download saves a full `places.json`, and requests download as JSON and PNG.
- After saving places, rebuild `city.json` with `cd spikes/map/gen && npx esbuild gen.ts --bundle --platform=node --format=esm --outfile=dist/gen.mjs && node dist/gen.mjs` so `gen.ts` output and `data/map_places.json` stay current.

