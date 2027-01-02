# Building a world kit: lessons learned

This guide is for an AI that builds or extends a setting pack for this engine: a city like New Angeles, a town like Emberford, or a real place like Nuremberg around 1500. It collects what the first four days of commits (2026-11-01 to 2026-11-04, about 160 commits) taught, mostly through mistakes that had to be fixed. Each lesson ends with the commits that show it, so `git show <sha>` gives the full story.

Sections 12 and 13 add what building Gareth from a book (2026-11-10 to 2026-11-11) taught. Most of its reworks came from building before the setting's style was understood (section 12).

Read `MODULES.md` (files and tools) and `SETTINGS.md` (every pack field) alongside this. The design notes in `design/` hold the longer write-ups: `performance-2026-11-01.md`, `infill-2026-11-02.md`, `districts-plan.md` and the build briefs.

## 1. Work in a loop you can trust

**Prove the old setting is unchanged before you change the engine.** `gen/regress.mjs` captures nine fixed views of New Angeles from the working tree and from a git ref, and compares draw calls, pixels, labels, build stats, ride tours and console errors. It freezes the clock, seeds `Math.random`, gives three.js UUIDs their own random stream and pumps animation frames itself, so two captures of one tree match pixel for pixel. Run it before every merge that touches `engine/`. [71e1ccb]

- One or two differing pixels at the far horizon in the default or high view are a known depth tie between two surfaces 2.5 km away. Anything else is a real change.
- Pick the right baseline. Compare against the `main` you will merge into, not an older commit, or other people's work shows up as your regression. Re-check when `main` moves.
- A run takes about 25 minutes in SwiftShader. Don't edit the working tree while it runs, because the "work" side reads the files as they are.
- Don't stop helper servers with `pgrep -f <pattern>`: the pattern also matches the shell running your own background job and kills it.

**Make every new capability a pack switch that is off by default.** Then the old setting's shaders don't even carry the new code, and the regression check proves it. Every engine feature since the pack split follows this: shadows, the clock, the ground map, relief, people, boats, materials, decor switches. [1c6542f, 7c57bbe, 92e82a1, 09f9ae1, b1bc623]

**Build the smallest possible test pack first.** The sandbox, a 480 m town, had to fake a water body, a green, a crop field and a maglev station before it would even load. Each fake was a hidden assumption in the engine, and each became optional. [a4db466, 63690a7]

**Put alternatives behind URL flags and compare them before choosing a default.** `?look=day|night`, `?time=`, `?cycle=`; `?streets` and `?infill=0` did this before they were settled. Once the default is settled, remove the flag: flags that change the city's inputs complicate the bakes and the land worker, and nobody visits them. [e0f7b36, c46216d, 51ccdd1, 2431c99, de7675d]

**Measure performance at fixed views, and compare only within one session.** `?probe=gpu` times seven fixed views with GPU timer queries. `?probe=live` shows CPU per state, upload sizes and an animation toggle. CPU timing in the browser pane varies by about ±30% between runs. [bb76e22, ff09ab7, 02b37c3, 7f89645]

**Write a performance or design pass up as a document.** Include a before/after table, which commit gained what, the visual checks, the ideas you rejected and why, and the next options. Rejected ideas save the next agent from retrying them. [7f89645, design/performance-2026-11-01.md, design/infill-2026-11-02.md]

**Look at the result yourself, from several distances and times of day.** Most of the fixes below were found by rendering, not by reading code: from the start view, a street view, close to the ground, and at night. Renders here run in SwiftShader, so they say nothing about frame rate on a phone. Say so when you report. On Linux headless Chromium falls back to SwiftShader without a word unless it gets `--use-gl=angle --use-angle=gl-egl`; `gen/harness.mjs` passes them, so a Linux box with a GPU renders on it. Print the renderer's name before you trust a timing. [performance-2026-12-23]

- A render that comes back as plain sky or fog usually means the test camera is inside a hill. Raise it before suspecting the code.
- Wait for the city to settle before capturing. Props merge after the first frames.
- A test camera aimed high in the air sinks back to the ground, because the map moves the orbit target onto the ground each frame (engine/ui.js). Set `(await import('./engine/ui.js')).STEER.tour = true` before you place it.

**Render from the command line with `gen/shot.mjs`.** Each run opens its own headless browser, so parallel builders never fight over one browser pane. It prints draw calls and triangles per view and the page's console errors. Run it in the foreground and wait for it. A background run of a large city once hung for seven hours and left the session showing nine running tasks. [4b61170]

**Check every stage from the same set of views.** One view hides most faults.

| View | Finds |
|---|---|
| The opening view | Skyline, the first impression |
| Eye height in a street | House fronts, how buildings meet the ground, props |
| Low angle from 1–2 km, camera moving | Z-fighting, trees and parts that drop out with distance |
| High and far over the whole place | Empty space, hard ground edges, scale between landmarks |
| 22:00, for a pack with a clock | Night lights, glows, too-bright walls |
| Top-down overlay on the source map | Places off their site, missing country, wrong outlines |

**Overlay the build on the source map.** `gen/topdown.mjs` renders a straight top-down image of a world rectangle at a given metres per pixel. Render the rectangle the source map covers, at the map's own metres per pixel, and blend both images in a page with a fade slider and a split view. `settings/gareth/compare.html` is the example. Make one after the grey town and after each landmark batch. In Gareth the overlay showed in one look what screenshots had hidden for a day: a palace 500 m off its site, and bare grass where the map draws fields and woods. Open the page through the local server, because a browser opening the file directly does not load the images next to it. [ede2d03, 4e51d17, 9ff851e]

**Other checks.**
- `gen/check-pages.mjs`: every setting's page is a copy of the page skeleton, and this lists any element the engine reads that a page lacks. [4b6c1d9]
- A full build after a refactor catches dropped exports. Splitting Emberford's house helpers into `parts()` silently dropped `footing()`. [266a3cc]
- `gen/network-check.mjs` also after a change to the frame loop or to what gets hidden, not only after track changes. It reads which objects draw. [d0e9a6c: left out, and a check failed unseen]
- A sweep of many camera poses for NaN pixels after changing a ray-marched shader. [15f637b: 1,200 poses]
- Syntax-check a browser module with `node --input-type=module --check < file.js`. Plain `node --check file.js` passes these files without parsing them as modules, so it missed a name declared twice that stopped the Moon from loading. [d1239dd]

## 2. Architecture

- **Pull every setting-specific value into a pack before starting a second setting, as a pure refactor that changes nothing on screen.** New Angeles' centre, scale, camera, fog, lights, bloom, styles, kits, transport, audio and cards moved to `settings/new-angeles/`, imported in one place, `engine/setting.js`. [fa1456e]
- **Move shared systems into the engine, with the first setting's values as defaults:** clouds, hills, the interface theme (`ui.css` variables, a `theme.css` per pack). [deb06c0]
- **When a new setting is a different kind of place, give it its own generator instead of bending the old one.** `gen/town.py` builds walled towns from `town.json`. Real-plan features (explicit wall, traced streets, river arms, cut wards, infill lanes) were added as opt-in options, so Emberford's city file regenerated unchanged. [03e0f68, 13cf60d]
- **One URL shows one map.** Each page names its pack in `<meta name="setting">`. Nothing switches settings at run time, so a pack can assume it owns the page.
- **Keep private and test material out of what you publish.** `deploy.sh` and `scripts/export-public-map.py` include packs explicitly. When stripping private content, check what the public features depend on: the audio guide filmed two campaign places, which had to stay. [7515f13, a159479, 93268c3]
- **Keep invented material apart from canon.** When a story needs a new place, give it its own name and site instead of moving a canon one. [311175a]

## 3. Performance

The budget is a phone at 30 fps or more. A desktop is held back by pixels, draw calls and per-frame JavaScript. A phone is held back by triangles: on a Pixel 10 Pro the frame took as long with almost no pixels. About 3 M triangles a frame fit 60 fps there, and one draw call costs about as much as 8,000 triangles. Count both after the city grows. [performance-2026-12-24]

### Draw calls
- **Instance everything repeated and merge everything static.** Static meshes merge in world space per material signature and 800 m chunk, with colours baked into vertex colours. Animated, nested, custom-shader, mirrored, transparent or `userData`-tagged meshes stay separate. Wide view went from 690 to 477 calls and 13.1 to 6.9 ms. [d232466, d1d3938, 27de8f9]
- **Atlas canvas textures so signs can merge too.** Use 2048 px pages with an 8 px border of stretched edge pixels, so far mip levels don't bleed. [98e98cb]
- **Give a special pass its own scene**, so it doesn't walk the whole scene graph. The cloud pass's CPU time went from 1.6 to 0.15 ms. [d1d3938]
- **Split instanced meshes into spatial tiles** so frustum culling works. Show the detail layer (props, kibble, small signs) only within about 1.5 km. [districts-plan.md §4.3]

### Fill rate
- **Ray-marched volumes are the first suspect.** March clouds at half resolution, stop each ray at the scene's depth, and upsample depth-aware in the existing output pass. Size steps by ray length, test the coarse octave first, and draw a masked deck only on cells where its mask can be above 0. Wide view −5 ms, Andes −3 to −8 ms. [15f637b]
- **Fold full-screen blends into one output pass.** Bloom's own blend is off, and the output pass adds it. [0b1b2a4]
- **A `discard` anywhere in a shader costs early-Z, even if it never runs.** Enable clip planes only while a cutaway is on. Swap to precompiled "twin" materials only while a fade effect is active. [d232466: 0.4–0.9 ms; 7f4eb6d]
- **Draw large, discard-heavy surfaces after the opaque scene**, so covered pixels fail the depth test first. The sea saved 1–3 ms. [d97f04f]
- **Exit early from screen-space effects beyond their reach.** AO faded to nothing past 500 m but still ran 16 samples and a blur on every pixel. [59484b7]
- **Compute procedural detail only where it shows and is bigger than a pixel:** cobbles only on paving, grass blades only up close. [a589a05]
- **Lay fine ground grids only near content.** [44885f8]
- **Run the sun's terms once, outside the light loop.** The Castle rock's shader held them inside `if (is the sun)` in the loop, so they compiled once per light. Gathering the sun's color first, skipping all of it where the sun shadow leaves nothing, and skipping crater heights that cannot matter in the bump shadow together saved 2 to 3 ms at 18 MP. [castle fill rate, 2026-12-26]
- **Bound a shadow march before you sample.** A step whose sun line passes over the highest bump cannot cast, so skip it. The picture stays the same in Chrome (within run noise); Firefox shows isolated changed pixels. [castle fill rate, 2026-12-26]

- **Look up a shadow only where direct light falls.** A face turned from the sun has none to lose. [performance-2026-12-23]
- **Size a soft shadow's search to its caster.** No penumbra is wider than the highest caster near by allows. Two small maps of the least and greatest shadow depth round each point tell that height, and settle most points without a tap. The old search always looked 4 m round, so it missed lamp posts and people and speckled their shadows. [performance-2026-12-23]
- **No constant arrays in a hot shader.** A table of 48 tap places cost 10 ms of a 50 ms frame on an Intel GPU, which reads it from slow memory. Stepping round by the golden angle costs almost nothing. [performance-2026-12-23]
- **Give a hot shader loop a fixed count and a whole-number counter.** With a count worked out per pixel, or a `float` counter, Apple's GPU runs it far slower, most likely because the compiler cannot unroll it. The soft shadows' taps took a close view of Emberford on an M3 from 5 to 9 ms. A few fixed sizes picked by `if` cost no more than one, and keep the taps few. [performance-2026-12-23]
- **Time a GPU change on Intel and on Apple.** The pass above was tuned on Intel alone, and it slowed most views of the daylight maps on the Mac. Take wall-clock time over many frames there, because Chrome's timer queries on Metal can report more than the frame took. [performance-2026-12-23]
- **Keep what stands still in a shadow map of its own.** `live` shadows drew every caster every frame so that carts could cast. Now the still map redraws when the view leaves its margin, and each frame copies it and adds the movers: 5.6 ms became .6. Anything that moves needs `userData.moves`; a mesh that moves without it is found within half a second. Fade the shadows round the view's target, not the map's center. [performance-2026-12-23]
- **Draw the ground last of the opaque scene.** three sorts by material, and the ground's comes first, so its shader ran under every house. `GROUND_LAST` saves 3 to 13%. Set it on meshes only: on a group it moves all the group holds. [performance-2026-12-23]
- **Time each pass before you optimize one.** Wrap `renderer.render` in timer queries. Three guesses about where the shadows cost time were wrong; the table of passes was right at once. [performance-2026-12-23]
- **Cut large static meshes into chunks.** The land, woods and country props were single meshes with culling off or bounds as wide as the map, so every street view and every shadow map drew all of them. `engine/chunks.js` cuts them and the picture stays the same. [performance-2026-12-23]
- **Draw a chunked mesh whole when most of it is in view.** From high over the city the chunks only add draw calls. `showTiles` weighs both for each mesh in `SPLITS`. Check a change like this on the ride up the Beanstalk, not only at street level. [performance-2026-12-24]
- **Leave out what a cover hides and what spans under a pixel.** The Beanstalk's climb drew the whole city, 13.8 M triangles and 1,475 calls, behind a closed cloud deck. `specks` in `engine/instances.js` now cuts that to about 0.5 M and 170 calls, and 15% of the calls at 14 km. [root rebuild, 2026-12-28]
- **Skip what the haze hides.** Measure by depth into the picture, as the haze does, not by distance. A material with its own shader joins only with `userData.hazes` or `userData.hook`. [performance-2026-12-24]
- **Draw a small light as the side the camera sees.** Light balls and rings were 140 to 168 triangles each. A dome and a flat band turned to the camera look the same with 30 and 56. [performance-2026-12-24]

### CPU and uploads
- **Compile shaders for the target they will draw into.** three keys a program on the output color space and tone mapping of the current render target. `compileAsync` with no target set builds the canvas variant, and the first frame through the composer compiles every material again. Set the composer's target first. [performance-2026-12-23]
- **Start compiling as soon as the first lit materials exist**, not after the build. The driver then works while the main thread builds. Compile what the first frame does not need, such as fade twins, after first paint. [performance-2026-12-23]
- **A canvas that is read back needs `willReadFrequently`, or belongs in a worker.** The ground plan paints in `engine/groundplan.worker.js` with several masks merged into the color channels of one canvas, so it reads back once. [performance-2026-12-23]
- **Move whole calculations into a worker with the engine's own modules.** `engine/landjob.js` starts workers that import `core.js`, `relief.js` and the rest, so no code exists twice. A module a worker loads names three by its path, since a worker has no import map, and asks `WORKER` (`setting.js`) before it touches the page. The page keeps stand-in meshes with the final materials, so their shaders compile meanwhile. The ground and the hills left the main thread this way, and the biggest daylight map loads in about half the time. [performance-2026-12-23]
- **Draw once on a canvas as a worker starts.** Chrome sets up a worker's first canvas on the page's thread. While the page was building, the first draw waited 1 s for it. `engine/wakecanvas.js` does that draw before the page gets busy. [performance-2026-12-23]
- **Look for an all-pairs distance before blaming the renderer.** In Nuremberg `wallDist` measured every ground vertex against every wall segment for 7 s. A 32 m grid of nearby segments gives the same numbers. [performance-2026-12-23]
- **Never sample the terrain per agent per frame.** `groundAt` costs about 36 µs. With 2,700 walkers calling it every frame, `movePeople` took most of the frame. Sample both ends of each 4 m step and blend. Follow exact ground only where it leaves that line by more than 30 cm, such as onto a bridge. [f38d8ea, ad280a2]
- **Update far or decorative things less often.** Highway cars past the fog move one frame in eight. Broken-neon flicker updates half its lights per frame. [d1d3938, 98e98cb]
- **Upload only the buffer ranges in use.** In WebGL2 a zero-length update range uploads the whole buffer, so an empty traffic mesh sent 367 KB a frame. [d97f04f, 02b37c3]
- **Avoid forced layouts from DOM labels.** Read label widths once, and redraw CSS labels only when the camera moves. [d97f04f]
- **No allocation in `update` functions.**
- **Slice long builds at idle moments, and keep each slice under about 80 ms.** Midway's build (station.js) and the Castle's traffic district yield between steps. A build that draws from a shared seeded stream wraps each yield in `pause()` (parts.js), so another build running meanwhile never shifts its numbers. Prove the result unchanged with a hash of every geometry, before and after. [beanstalk stutters, 2026-12-11]
- **Load a build's modules side by side.** Each `await import()` in a loop waits behind the main thread's current step. The Castle imported its districts one by one, so its rock worker started 0.3 s late in Chrome and 0.9 s late in Firefox. [beanstalk build profile, 2026-12-12]
- **Spread a worker's independent passes over helper workers.** The rock's occlusion scans (530 ms) run one face per helper over `MessageChannel` ports, while the worker seats the boulders. Prove the result byte-identical against the one-thread path in node. [beanstalk build profile, 2026-12-12]
- **Keep a costly generated asset in the browser, keyed on its source.** The rock's shape and lamp bake keep in IndexedDB (`beanstalk-rock`), keyed on a hash of rock.gen.js, rock.cube.js, the stamps and the lamps. A repeat visit loads the rock in 0.4 s instead of 2 s, and any code change rebuilds it. Clear the store in the browser's dev tools to force a build. [beanstalk build profile, 2026-12-12]
- **Many small parts cost more in three's geometry classes than in their vertex math.** The Beanstalk kit (parts.js) now writes typed arrays directly in the same order and rounding three uses, which cut Midway's build by a quarter. Prove such a rewrite byte-identical by hashing every module's geometry before and after. [beanstalk build profile, 2026-12-12]
- **Give the first view the main thread.** Once the rock loaded early, the Castle's districts competed with Midway's build and delayed Midway's ride by 0.8 s. The districts now wait for Midway; only worker steps start early. [beanstalk build profile, 2026-12-12]
- **Firefox compiles shaders one at a time.** It has no `KHR_parallel_shader_compile`, so each new program blocks for 3–7 ms. The Beanstalk adds 192 programs. three r160 keys every program on the scene's light counts, even unlit ones. A local patch (vendor/three/PATCHES.md) cut the Beanstalk's new programs from 192 to 139. [beanstalk build profile, 2026-12-12]
- **Profile a first-open stall before blaming a shader.** `compileAsync` already compiles hidden meshes. The core's stall was `rock.cut`, which builds section walls on the main thread at each open. Its 4.6 km box took 116 ms. A cut that its own geometry encloses takes `walls: false`. [castle slices, 2026-12-12]
- **Decode large images off the main thread.** A 4096 × 2048 JPEG from an `<img>` re-decodes on every WebGL upload (80–110 ms). `createImageBitmap(blob)` decodes in the background, and the upload then takes about 9 ms. A bitmap keeps its rows top first, so flip v in the shader rather than trusting `imageOrientation`. [space.js earthTex]
- **A scene that has not drawn for a few seconds goes cold.** On this Mac, under memory pressure, the first city frame after half a minute in space waited 100–250 ms on the GPU. On the ride down, a sweep draws a slice of the city per frame into the map's own scene target, so each part draws every two seconds and stays warm (beanstalk.js wake). A 64 × 64 target warmed less, since it touches only coarse texture levels. A new shader's first draw to the screen also builds its pipeline, so draw it once early, fully clear.
- **Time GPU work by reading back from the target that was drawn.** A one-pixel read from the canvas does not wait for draws into other targets, so per-pass timings read near 0.
- **Profile on the phone itself.** Chrome on Android serves its debugger over adb (`adb forward tcp:9333 localabstract:chrome_devtools_remote`), and Playwright's `connectOverCDP` records a CPU profile of the real page. On Nic's Pixel it named the Heinlein build's long frames, which a throttled desktop did not. [phone feedback, 2026-12-27]
- **Blur a canvas once, never per shape.** The Wolff Slide drew 800 rock shadows each through `filter = 'blur()'`. Chrome on the phone spent 3.4 s on it, in frames of up to 1.9 s. The shadows now draw unblurred on a canvas of their own, which blurs once onto the light. [phone feedback, 2026-12-27]
- **Every `readPixels` waits for all queued GPU work, the map's own frames included.** Many small reads cost more than one large one. Read into a `PIXEL_PACK_BUFFER`, wait on a fence, then `getBufferSubData` (moon/ground.js bake). [phone feedback, 2026-12-27]
- **Send heavy GPU passes in pieces.** One 2048² pass of the Moon's height shader keeps the phone's GPU busy for up to 200 ms, and the map's frames wait behind it. The bake draws bands of rows under a scissor and waits on a fence after each piece; fast cards get more pieces per wait. [phone feedback, 2026-12-27]
- **Phones may lack `KHR_parallel_shader_compile` in Chrome too.** Nic's Pixel 10 Pro has it in neither browser, so each new program links at its first draw, 100–400 ms there. Fewer programs is the only lever. [phone feedback, 2026-12-27]
- **Give scenes that share materials the same lights.** three keys each lit program on the scene's light counts, so one extra light in one scene compiles every lit material again. Heinlein's flight and explorer share one sun and one sky.
- **Keep a kit's meshes on one program variant.** An instanced mesh with colors and one without need two programs, so give the plain one white colors. A two-sided additive glow draws in two passes with two programs unless `forceSinglePass` is set.
- **Send lists in a few fixed sizes.** A shader compiled for the exact number of lamps makes a program per hall. Uniform arrays in two sizes serve all tunnel halls.
- **Ask for shaders early and draw them later.** `compile()` when a part is built, and its first draw two parts later, let the browser link beside the build.
- **Load a build twice on the phone, and compare first runs with first runs.** On Nic's Pixel the first Heinlein build of a new version or a new address took 2 to 18 s longer than its repeat, most likely because the browser had no cached shaders.

### Rejected, with reasons [7f89645]
- **Bloom at quarter resolution:** thin neon lines shimmer in motion.
- **Lower DPR while the camera moves:** it reallocates about 15 render targets per switch, which shows as a hitch.
- **Freezing static matrices:** saves about 0.2 ms, but any missed mover freezes.
- Splitting dense tiles into quarters: fewer triangles, but the added draw calls cost a phone more, most of all from high up. [performance-2026-12-24]
- Hiding unlit decor under half a pixel: nearly every group holds one part big enough to see. [performance-2026-12-24]
- Painting the river mask with `willReadFrequently`: it frees the graphics thread for 40 ms, but the blur comes out a little different and moves pixels in every view of Nuremberg.
- Storing the built city after the reveal instead of under the animation: Firefox then stops for about 0.2 s right after the reveal.

### Give users the switch
- Put a toggle next to each expensive effect: "Smooth edges" (1.5× supersampling plus SMAA) and "Corner shade" (AO). Remember the choice. [25a3961, 59484b7]
- Turn heavy effects off at low quality.

## 4. Graphic errors: symptom, cause, fix

| Symptom | Cause | Fix |
|---|---|---|
| Flicker between two surfaces at distance (z-fighting) | Coplanar or nearly coplanar faces. With a 1 m near plane a 24-bit depth buffer resolves only about 6 cm at 1 km, so even 4 cm gaps flicker | Follow the stacking rule below. For roofs and caps, make the lesser piece 3–4% smaller or lower instead of matching planes [8deabb5, 812f9e1, 6f9153d, Gareth] |
| Flat roofs and courts flicker in white wedges while the camera moves, only from far up | A fixed near plane of 1–3 m. At 2.5 km a 24-bit depth buffer then steps about 13 cm, so a roof deck 20 cm above its wall top fights it. Looks like shadow stepping, but turning shadows off changes nothing | Move the near plane out each frame to most of the gap to the nearest scene or cloud bounding box, scaled by the frustum's corner angle (engine/render.js, NEAR). A ride lowers NEAR.floor instead of setting camera.near [Gareth] |
| A small round ring in a Beanstalk kit comes out as an 11-sided polygon, and flat ribs cover its lamps | parts.js arc() picks its segment count from the outer radius (one per 12 m of arc), so a 19 m ring gets 11 | Build small rings from several arcs, or pass a shorter arc per call [Midway core shaft, 2026-12-12] |
| A black box spreading from one spot | A NaN or Inf pixel blurred by bloom | Clamp NaN and Inf in the bright pass. Clean generated polygons of repeated vertices, which also make NaN heights [8deabb5, fcf384a] |
| A NaN that a zero factor should hide | NaN times 0 stays NaN, for example a spacing divided by zero cars | Guard the number where it is made. Clamp the base of every `pow` at 0 |
| One instance is black | `setColorAt` on one instance creates the color buffer, and the others stay 0 | Fill all instance colors with white first |
| Water, lawns or courts blink or vanish behind their rims in one view and not in another | Something stands close to the camera, so the near plane cannot move out and the 24-bit depth steps stay coarse. The slope part of `polygonOffset` also lifts a flat layer by about a pixel's height a step, which at a low angle is metres | `look.depth: 'float'` draws the scene with a reversed float depth and lays flat layers in order (engine/depth.js) [performance-2026-12-23] |
| Trees and other props pop in and out, a whole tile at a time, while the camera moves back and forth | One prop range for everything: a 12 m tree went at the same 700 m as a crate, when it still stood 15 pixels tall | `scale.propFade` gives each prop a range by its size and shrinks it to nothing before it goes (render.js, shrinkProps) [performance-2026-12-23] |
| Clouds drawn over nearby buildings during rides | A depth-reading pass decoded depth with the start-up near plane, but rides pull it to 0.4 m | Take near and far from the live camera every frame [00cf112] |
| Shadow edges crawl while panning | The shadow camera moves smoothly | Snap the ortho shadow camera to whole texels, and resize its square in 50 m steps [09f9ae1] |
| Speckled self-shadowing (acne) | Depth compared on the surface itself | Offset the lookup about 1.5 texels along the normal [09f9ae1] |
| Rings in soft shadows | A fixed sample pattern | Turn the tap disc by a per-pixel angle, so the pattern becomes fine grain [ce7e6e7] |
| Stretched roof slopes lit wrongly | Normals of non-uniformly scaled instances | Transform normals by the inverse scale [43aa855] |
| Some props cast no shadow | They merged after the shadow casters were picked | Re-pick casters every frame while the city settles [75b0336] |
| Only the custom shader receives shadows | The test lived in one shader | Inject the test into three.js's shared light chunks, so every lit material receives it [75b0336] |
| Stripes in contact shadows on flat ground | Half-resolution pixels sampled between depth texels | Sample at full-resolution texel centres. Take facing from the nearer neighbour. Blur depth-aware [9f0eb7b] |
| Laser beams vanish or flicker at distance | Fixed-width additive geometry thinner than a pixel | Widen beams with distance so they stay at least a pixel wide [6479101] |
| Lights at Midway and the Castle blink while the camera moves, though the city is steady | The stops render with their own bloom (`tripBloom`) and kit glows, so the city's steady bloom and wide light strips never reached them. At a pixel ratio of 2 one bright-pass texel covers 4 × 4 device pixels | Take 3 × 3 thresholded taps per bright-pass texel. Hold kit glows (`parts.js` `WIDE`) at least 1.5 device pixels wide. Measure with a heat map of on-off-on blinks on a frozen clock [Castle] |
| A far station looks like a ball of lamps, with no rock to see | Every lamp holds a pixel floor, so from 30 km and beyond the lamps cover the dark rock | Past the explorer's range, dim lamps with the square of the distance (Castle `light.js` `far`) [Castle] |
| Dark bands across sloped streets at night | Flat light-pool discs sank into the slope | Paint lamp light into a light map on the ground. Draping the discs failed twice [587ee1e → 4ca3703] |
| Coarse hills showing through the town | The hills grid interpolates over the levelled ground | Sink it at least 2.5 m below the relief and 3.5 m below levelled platforms, and deepest along a moat [0dd0c68, 59e2f79] |
| An earth bank in front of retaining walls | The ground grid leans across a lot edge for one cell | Batter the walls: 0.5 m thick at the top, 1.8 m at the foot [0690b20] |
| Step stripes on moat banks | The steep-street step pattern ran on all steep ground | Restrict it to streets in the town [0dd0c68] |
| A wing of a building floating 7 m up | Every part took the height under the building's centre | Give each part its own ground height [7ba8a0c] |
| Writing instance matrices in `update` does nothing | Shared instanced meshes are copied into hidden tiles after the build | Anything that moves needs its own small `InstancedMesh` with `userData.noTile` and `frustumCulled = false` [design/FEEDBACK-BRIEF.md] |
| A visibly square soil patch | Hard-edged ground patches | Composite them into one blurred texture with a noisy rim [dc2a635] |
| Roofs missing in one part of a large city, dormers and chimneys floating over flat tops | The gable instance mesh was full, and `put` drops what comes after | Count `SHAPES` and `PROPS` after the build. Raise `scale.capacity` [Gareth] |
| Trees and small parts vanish past about 700 m, and landmark grounds look bare from far | Instanced props under 20 m belong to the detail layer, which hides them past `scale.detail` | Build anything that must read from far as merged parts, for example Gareth's `bigTree` in `kits/parts.js` [ed622f3] |
| Black asphalt pads with sheds and cars in an old town | A ward style without `yardKit` gets the engine's New Angeles yard | Give every ward style of an old-town pack a yard kit [4d0e8b9] |
| Lamps and walkers stand in a river | A traced street lies inside the water outline | After tracing, check every street against the water on a top-down view. Move the points onto land [4e51d17] |
| People walk on landmark water, and the water is a matte plane | The water is a plain mesh | Lay it with `H.water`, which uses the lake shader and keeps people off [064846f] |
| The view wobbles while a card is open | Two controls steer the camera's aim point | Only the card steers while it is open [ede2d03] |
| The ground map fails with "Too many properties to enumerate" | The draped ground grid of a 15 km² town has too many vertices for `mergeVertices` | Coarser `look.groundMap.mesh` (4 m) and `px` (2 m) for a large city [Gareth] |
| Space reads dark navy, not black, on the ride down from Midway | The city's warm-up render (`wake`) has a colour background, which leaves the GL clear colour at the fog. The next `RenderPass` clears with whatever is set | Give a composer's first `RenderPass` its own clear colour (beanstalk.js) |
| The tether vanishes or breaks into pieces high on the ride | The city's tether fades out between 12 and 25 km, and the ride's near plane moved out past the ribbon beside the pod. Clamping depth inside the near plane does not help: a long segment that passes the camera is cut at its first corner in front, so the cut jumps a segment at a time | `tether.lift` moves the fade above the rider and makes the fading copy write depth. `reach` caps the near plane at 20 m, closer than any tether in view (beanstalk.js) |
| The city's ground cuts across the hall or a tunnel | The city draws while the camera is under ground | Draw the interior in place of the city below ground, and swap back only near a tunnel's mouth (`near` in New Angeles's `landmarks/root/tunnels.js`) |

### Stacking rule against z-fighting

Every kit and landmark follows it. It is the most common graphic error in this engine.

- Never set two faces level with each other: two flat layers, a box top flush with another, or a decal on a wall.
- Stack flat layers at least 10 cm apart: ground (+0.03), lawn or pad, patches, paving, paths, water.
- Pull each overlay forward with `H.layer(material, n)`, n = 1, 2, 3… from the bottom layer up. Builds merge per material, offset included. Instanced props share one material and cannot take a layer, so space them by height instead.
- A part that must cover another, such as a path across a square, sits one layer and at least 10 cm higher.
- Keep `camera.near` as high as the closest zoom allows (`minDistance` 12 m allows 3 m). Precision grows with the near plane. With `look.depth: 'float'` the near plane no longer matters.
- A float depth does not excuse two faces on one plane. They tie at any precision, and the winner changes with the camera. Rough stone, plinths, wall joints and instanced boxes that meet end to end are the usual ones.
- Check from 1–2 km away, at a low angle, with the camera moving. Flicker hides in still close-ups.

Landmark details break the rule most often. Check each of these when you build one:

- A window, panel or emblem on a gable sits at least 15 cm in front of the roof's gable face. A roof overhangs its wall, so a window set on the wall line ends up behind the gable.
- A glow, fire or cap on a chimney or tower top starts at least 15 cm above the top face, or ends 15 cm below it. Two glows on one top never share a bottom face.
- A frame, pane, mullion and glow in one window step at least 10 cm apart in depth.
- Water in a landmark is a flat layer like any other. Lay it with `H.water`. Keep it 10 cm clear of its rim and of the ground round it. On a slope, set the basin at the highest ground on its rim, or the ground rises through it.
- Work out each part's top and bottom (centre ± half height) before you place the next part on it. Most faults are a centre placed so the edges meet exactly.

## 5. Lighting and art direction

### General
- **Every landmark needs one signature that reads from 500 m:** a silhouette, a coloured light band, a sign, a beacon. Use real-world sizes. Keep the skyline's top for the few buildings that own it. [design/pdf-finds/BUILD-BRIEF.md]
- **Give each district its own building type and land use.** Density, height, neon, lit windows, grime, colours, sign kinds and street light colour are the dials. [districts-plan.md §5, 9b03b2c, b3fd258]
- **Add variety with many small kits, and rebalance the router so no kit dominates.** One villa kit had been taking most of a district's lots. Check that a new kit actually builds; two didn't, because the router never picked them. [e883e69, f047693]
- **Blend styles across district borders by weight, not with a hard seam.** Each lot draws its kit mix from one of the bordering wards, weighted by distance. [54e68a0]
- **Low land must read as land at night.** Near-black lowland looked like sea. Make it dark olive, with a pale sand and mud band at the shore. [fef0b44]

### Night city
- **Light carries the image.** Use dark massing, lit windows from the building shader, and emissive accents above 1 so they bloom. Thin neon shimmers at low resolution, so keep bloom at full resolution. [7f89645]
- **Shape clouds with a coarse weather map and let 3D noise only erode the edges.** That gives distinct clusters with clear sky between, not haze. A thin layer at tower-top height makes tall towers read as tall. Thin the layers when the camera is in or above them. [bc73c4b, b3fd258, 9b03b2c]
- **Show a living, growing city:** construction sites with cranes and welding sparks, harvesters with work lights, traffic in layers. [9b49fe2, 9b03b2c]

### Day and a medieval town
- **In a shadowed day scene, most light must come from the sun, not ambient,** or walls facing away look brighter than the cast shadows. [43aa855: sun 0.8, base 0.35]
- **The ground must never be darker than the streets,** or lots read as shadows pointing every way. [43aa855]
- **Every lit material receives shadows.** Trees then shade the grass and each other, and the town grounds itself. [75b0336]
- **Turn the modern decoration off:** rooftop clutter, neon, signs, helipads, beacons, road markings. Lanterns hang on 4 m posts and flicker to a dim share instead of going out. Windows are small and shuttered. [7c57bbe, 92e82a1]
- **Build time of day as keyframes blended by the hour:** sky, fog, sun colour and height, sky light, building light, street brightness, water, shadow darkness, windows, lanterns, bloom.
  - The sun and moon give the light its direction, so shadows turn through the day.
  - Light fades over the lowest 8° of the sun or moon, so the switch at dusk can't be seen.
  - Keep a visible time control that relights without a rebuild.
  [de7675d, 1743bb1, 714c7d4, 587ee1e]
- **In a low town the ground is the main surface,** so it needs a material hierarchy by street rank:
  - large flat setts on main streets, round cobbles on major streets, rough cobbles with gaps on lanes
  - worn, paler middles; gutters at the paving's edge; wheel ruts on earth
  - mud and puddles at gates and wells; weeds at the edges; grass where the town ends
  - paint it all as one lit surface from a plan texture, not as separate flat slabs
  [2d90330, 0dd0c68, ac2370f]
- **Buildings need to meet the ground:** stone plinths, door steps, fenced yards with contents by ward. Build each boundary between neighbours once, for example a yard fenced on its left side and back only. [83cb0e1, 0dd0c68]
- **Churches and walls want blind masonry skins,** because a windowed skin reads as plain wall. Cap roof heights. Turn wide houses' eaves to the street. [d61702c, e061d50]
- **Density is what makes a town read as medieval:** houses wall to wall, narrow streets, deep back plots, back houses across small courts. Spacing them apart looks like a suburb. [bf169cb, 02c05d9]

## 6. Terrain

- **Never sample a 32-bit float texture with linear filtering.** Many phone GPUs lack `OES_texture_float_linear` (Nic's Pixel 10 Pro, in Firefox and Chrome), and the texture then reads as 0, so Heinlein's ground came out flat. Keep float textures on nearest filtering and filter by hand (`lin()` in moon/ground.js), or hand the shaders a half-float copy, which every WebGL2 GPU filters. [phone feedback, 2026-12-27]

**When a place gets relief, every system needs its own way of meeting the ground.** Plan for all of these at once. [b1bc623, 0690b20, 59e2f79, 0dd0c68]

- **One height field.** `town.py` writes the relief into `city.json`, and `engine/relief.js` evaluates the same formula, so generator and engine agree exactly.
- **Two height queries.** `terrainAt` is the land itself. `groundAt` is where things stand, which is a bridge deck where there is one. People, carts and lamps use `groundAt`; the ground mesh uses `terrainAt`.
- **Level the lots.** Each lot is a flat platform. Round platform levels to terrace bands (1.5 m), so neighbours share levels and terraces follow the contours. Battered retaining walls hold them, and raised or sunk lots get steps through an opening in the wall.
- **Streets follow the land.** Steep street stretches are drawn as steps. Cross lanes bend along the contours.
- **Everything is placed on the ground:**
  - every instanced part
  - kit and landmark groups, and each part of a compound building separately
  - labels, cards, carts, people and light
  - the camera's orbit target, which rides on the ground; dragging grabs at the target's height
- **Coarse terrain sits clearly below fine levelled ground.**
- **Water lies flat.** A moat holds water only in its low stretches. A river through a hill town runs in a sunk channel behind quay walls. [59e2f79, 13cf60d, cd681ed]
- **Let the generator choose high ground for important sites:** keep and church on their rises. [c61454a]
- **Steep hills want their own street logic:** contour lanes joined by stair lanes, switchbacks, a road spiralling round the summit, and walls stepping down the slope. [44885f8]

## 7. Infrastructure

- **Junctions need a general rule, not patches.** Maglev joins took six commits in 80 minutes before one rule covered every case: fit tangent arcs of about 220 m radius at every line end, bring both decks to one level along the ramp, re-run until no earlier joint moves, and keep stops 30 m clear of merges. Lines that meet end to end run on with no arc. Remove stubs that end in mid-air. [adbffc0 … 588a435, 6bdd365, 6f08468]
- **Clean highways after generation:**
  - join pieces that meet head-on
  - drop doubles and short stubs
  - keep crossing decks at least 10 m apart
  - ease ends to the deck they join
  [51ccdd1]
- **Bent street fields need wider spacing to keep block sizes,** because bent streets meet sooner. Blend layouts per district with a fade, not a cut. [87e5742, c46216d, 51ccdd1]
- **Size station geometry around the ride camera's path.** [b574da6]
- **Tours chain several lines, clear other trains off the tracks, and together reach every station.** [f2bc046, 39c1faa]
- **Roads have to leave town.**
  - Gate roads run past the wall and on to the horizon as dirt with a grass strip.
  - Hedges line them near the town.
  - Suburbs string along them.
  - Paving stops at the town's edge.
  [83cb0e1, bf169cb, 0dd0c68, ac2370f]
- **Bridges come from the data.** Wherever a street crosses water, build a humped deck with parapets and piers. Every gate gets a deck across the moat. [59e2f79]
- **Feed widths and paths from the generator to the moving agents.** With street widths in the city file, walkers keep 0.6 m inside each street's edge instead of walking through house fronts. Guards walk the wall-walk path. [bf169cb]
- **Space waterside props so they never overlap.** Each ship patch or fish farm claims its own disc of water, picked by length along the shore. Ships keep 40 m off maglev lines. [bb23030, 6bdd365]

## 8. Making the place interesting

- **Story places deserve bespoke models, not a reused one.** Demote the old model to a generic building elsewhere. [f047693 → a7c53a7]
- **Model what the card says, and point the card's camera at the front.** Set `face` on landmarks whose logo or entrance isn't on the street side. [design/FEEDBACK-BRIEF.md]
- **Let landmarks stand free of blocks** when they are parks, open sites or showpieces off the grid. Seat them in their home district first. [0cc2dc8, 981235c]
- **Fill empty cells and bare edges on purpose.**
  - Fray the city's outer edge with a noisy mask so it doesn't end on a traced line. A fray narrower than the outline's straight runs still reads as a straight line from above, so broad bays (look.bays) bend those runs. Keep the bays shallow in dense districts, or they cut towers.
  - Every placer checks the mask (edgeAt), outskirt plots and grove bands too, or it draws the old outline back.
  - Fade districts into the jungle with groves.
  - Place bespoke buildings in leftover cells, square to the local streets.
  [8d1e81d, 1ebaf9b, 02d7728]
- **But keep hand-made organic fill when a procedural pass makes it worse.** Packing open ground into rectangular lots turned four districts into grids of square boxes, and infill was made opt-in 18 minutes later. [2431c99 → b042aea]
- **Huge lots need subdividing or they read as empty yards.** [6c7e852, 6d41dd9]
- **Raise generic landmarks for every site of a kind,** then give each its own card. A medieval town wants:
  - chapels in walled churchyards, inns with signs
  - a market cross and pillory, a quay with a crane
  - a windmill, a tannery, a water mill
  - a castle bailey, barbicans
  [c61454a, 59e2f79]
- **Add life:** people by day and fewer at night, carts with lanterns, barges, guards on the wall walk, turning wheels and sails, easter eggs. [714c7d4, bf169cb, 54596b3, 51b0dbe]
- **A landmark must look part of the city it stands in.** Gareth's first compounds were bright walled rectangles on bare ground, and the author rejected them although their size was canon. Three rounds fixed it. Do all of this in the first build. [ed622f3, cd8808a, 4d0e8b9]
  - Trace compound walls from the source map's corners. They follow the roads and are rarely square.
  - Fill the inside as the map shows it: paths, gardens, outbuildings, dense trees. Empty ground inside a wall reads as unfinished.
  - Build plain houses against the inner walls in the town's own plaster and roof colours, so the edge matches the street outside.
  - Use weathered stone, not bright white, and ground tones close to the town's ground.
  - Let the ground change gradually round the compound. `look.groundMap.edge` softens the town edge and `look.groundMap.gardens` turns a ward's open ground to lawn (`SETTINGS.md`, ground).
  - Shrink a wall that encloses nothing rather than leave empty ground inside it.
- **Open a tour on the whole place and its key landmark before going into detail.** Cut between several shots rather than holding one view for 80 seconds. [13e9920]

## 9. Kits and landmarks

- A kit builds in its lot's local frame, with `+z` toward the street. A free landmark builds in its site's frame, turned by the site's `rot`. A waterside site faces the water along `+v`, so its `rot` is 90° less than its bearing.
- Shared instanced meshes (`PROPS`, `GLOWS`, `glows`) are copied into hidden tiles after the build. Animate only your own meshes.
- Keep kit files to their own prefix and their own content file. Agents working in parallel must not rewrite shared JSON. [design/FEEDBACK-BRIEF.md]
- Recursive splitting needs a depth cap. The lot splitter overflowed the stack on bent blocks; it now keeps a block whole after 1,000 failed cuts. [87e5742]
- A cut line must start outside the region it cuts, or both halves take everything. [cd1a8e8]

### Before you build a landmark

Gareth's landmarks went through a detail round, a fitting round and a defect round after their first build. Each line below would have saved one of them.

1. Find its site on a labelled map by its code or name, not by a shape that looks right (section 12).
2. Read what the source says about its history. A ruin or a missing wing on the map may mean the map shows it after the pack's moment.
3. Collect the source's lines on its shape, size and front. Take the size from the map's scale and compare it with its neighbours.
4. Plan how it meets the city: walls, inner fill, edge houses, ground (section 8).
5. Plan its signature from 1–2 km (section 5) and the light it shows at night.
6. Read the stacking rule and the landmark details in section 4 before placing the first part.

### Quality bar for a monumental landmark

The author called Gareth's first skyline landmarks plain, and the second pass had to add the detail. Build to this bar the first time.

- **Silhouette:** a shape people know from 1–2 km away. Use towers, spires, domes, lanterns or stepped roofs. A plain box is never enough.
- **Facades:** depth and rhythm close up. Use cornices, pilasters or buttresses, framed arched windows with some lit at night, portals with steps, statues, reliefs, finials and banners.
- **Surroundings:** paving, fountains, trees and outbuildings, so it sits in its square the way the map shows.
- **Rounds:** at least three. After each, render near, mid and far, by day and at 22:00, name what still looks plain, and fix it.
- **Cost:** put the detail into merged parts. Measure draw calls and triangles at one fixed view before and after. Gareth's detail pass cost 20 draw calls for five landmarks. [16581fe]

## 10. Motion, people and the interface

- **Tune motion quickly by eye, but give it a physical curve.** Climber acceleration went 6 → 12 → 24 → 48 → 96 m/s² before a cubic jerk curve gave the wanted "creep off the dock, then shoot up". Change the curve's shape, not just its scale. [e4b41a7 → 2b6557f]
- **Give a camera key that holds a shot a zero slope.** A cubic key takes its slope from its neighbors. After a fast move, the camera overshoots the hold and swings back. A desktop's wide view hides the swing, and a phone's narrow view shows it. Check held shots at 375×812. Route a camera that follows a moving object round it, not through it. (board.js, the hall's clamp shot)
- **Input heuristics need real logs from every browser.** Wheel and trackpad detection took three fixes in 40 minutes:
  - Chrome on macOS sends notches as multiples of 4.000244140625 px
  - a scroll reverser sends 120 px steps
  - Firefox sends 48 px steps
  [a6319b2, eec8915, bf01e2c]
- **When a card is open, hold the camera on its subject and dither away what stands in front.** Use the subject's box, not a cone. Keep 15 m round the camera solid. Don't fade during moving shots. [7f4eb6d, 9e4a26b, 064bebc, 41b8bbc]
- **On phones, frame the subject with a camera view offset, not by moving the target.** Pivot on the building's middle. Give buttons at least 46 px height. [ff09ab7, b3a3683, e542e88]
- **Scrub a stateful sequence by replaying it, not by setting its clock.** The Beanstalk trip changes scenes, dissolves and steps the hall's view as it goes, so no single clock describes a frame. With `?review=1` its frames run on their own clock, and a seek starts the route again and runs its frames without drawing until the clock reaches the spot (beanstalk.js RV). A seek to 50 s takes about 40 ms, and the same second always gives the same pose. [review mode, 2026-12-18]
- **Give touch users a way into hidden tools:** four taps on "?" open the tuning panel. [4bd9176]
- **Slider defaults come from the pack.** Store only changed values. Make the panel searchable. [524b96e, d75863d]
- **A style for the interface belongs to the pack.** A neon interface over a medieval town looks wrong. [deb06c0]
- **Test touch gestures with the first 15 px held back.** A phone reports them at once, one finger after the other. The two-finger tilt read that as one moving finger and never started, while a test with smooth moves passed.
- **Read a depth texture with `highp`.** A plain `sampler2D` is low precision by default, and some cards then put a clicked point up to 160 m off at 1 km. `engine/pick.js` reads one pixel this way for each click.
- **Test a tour camera's whole way, with the ease into the shot.** Six clear sight lines still let a turned shot fly through a tower between them. `reframe()` in `engine/audiotour.js` steps along the path.

## 11. Checklist for a new pack

1. Copy a page skeleton, set `<meta name="setting">`, and run `gen/check-pages.mjs`.
2. Start from the sandbox. Add sections one at a time and look after each.
3. Write or reuse a generator. Make new generator features opt-in, and confirm existing packs regenerate unchanged.
4. Decide the light model first: night city or day with a clock. Set sun share, ground tones and modes.
5. Ground: a ground map with a material per street rank, then plinths, yards and edges.
6. Relief, if any: platforms, walls, steps, water levels. Check every system stands on the ground.
7. Infrastructure: streets and their widths, transit, bridges, roads out of town.
8. Kits: many small ones, balanced router, real sizes, one signature per landmark, a card for each.
9. Life: people, traffic, boats, animation in own meshes.
10. Performance: `?probe=gpu` at fixed views, draw calls, CPU per agent, upload sizes; record the numbers.
11. Before merging: the regression check against current `main` for New Angeles, the page check, and renders of the new pack at several distances and hours.
12. Publishing: add the pack explicitly to the export or the deploy, and check what it depends on.
13. From a source: write the style sheet and ask the questions it raises before the first kit, then overlay the build on the source map after every stage (section 12).

## 12. Understand the setting before you build

Most of Gareth's reworks share one cause. The build started before anyone understood the setting's style, so models came from habit and from other packs. The poor quarters looked like the rich ones, houses rose six storeys, compounds were clean rectangles, and a palace stood on the wrong site. Each fix was a second build. The cure is a study step before the first kit, and smart questions that come out of it.

### Study the source first

- **Read for style, not only for facts.** Note how the source describes wealth and poverty, materials, storeys, roofs, colours, density, dirt, light and mood, district by district. Note what it draws on its maps: wall shapes, garden layouts, field patterns, woods.
- **Write a style sheet into the brief before the first kit.** For each district give its character in a sentence, the house lines of its poorest and richest homes (material, storeys, roof, colour, condition), its signature details and its ground. Give the page of each source line.
- **Learn the setting's story.** History explains the map. Gareth's map draws the Neue Residenz as a ruin because a later battle destroyed it. A builder who knew that would have looked for the palace's walled park. One who did not placed it from the ruin's shape, 500 m off.
- **Trace every model choice to the style sheet.** A kit borrowed from another pack brings that pack's era, wealth and taste. Check each kit's storeys, materials, roof forms, colours and condition against the style sheet before the first render. Gareth's first houses came from Nuremberg and looked like a tidy modern old town. It took three rounds to reach loam huts, board shacks and fewer, taller storeys. [1614455, 3c61077, 153e609]

### Ask smart questions

- **Ask questions that come from the reading, not from a generic list.** "The source calls the river quarter poor but names no building material. Loam huts like the shanty edge, or timber on a stone footing?" helps. "What style do you want?" does not.
- **Ask where the source is silent or contradicts itself,** and say what you would choose and why.
- **Ask what the visitor should feel in each district and at each landmark.** That answer sets the detail budget and the skyline. Gareth's first landmarks all stood outside the walled core where the group arrives, so the core had no skyline until a second wave of agents built one.
- **Answer the author's canon questions with quotes and pages.** The author asked whether canon Gareth really had so many pitched roofs. A quote settles that. A guess starts another round.

### Check that the build feels like the source

- **Review each stage against the style sheet, not against "looks fine".** Ask whether a reader of the source would recognise the district: its wealth, its density, its materials, its mood.
- **Compare with the source map at every stage.** Overlay the top-down render on the map (section 1, the overlay workflow). Misplacement, missing country and wrong ground show at once. Plain grass round a city whose map draws fields and woods breaks every wide view; `look.country` paints them from pack data (`SETTINGS.md`, country).
- **Place landmarks by their code labels.** A book often has labelled district maps that are crops of the city map. Fit each crop once as a scale and an offset, keep the table in the brief, and keep one transform from map pixels to world metres. Then a code such as VV-22 gives a world point, and no agent guesses from shapes.
- **Keep book text and official art out of the guides and the public copy.** Write cards in your own words. The compare page and its images stay local, because the source map is under copyright.

## 13. Briefing builder agents

Parallel agents built most of Gareth's landmarks. These rules came from what went wrong.

- **Give each agent its own kit file, its own card file and the shared parts module.** Agents must not edit the same file. Merge cards and register families yourself.
- **Point every brief to the checks by section:** the stacking rule and the landmark details (section 4), "Before you build a landmark" and the quality bar (section 9), the fitting rules (section 8) and the style sheet in the brief (section 12). Agents that were not pointed there still left z-fighting in gable windows, chimney glows and pond water.
- **Give the site by code label and world point,** with the map-to-world transform, so the agent does not guess from shapes.
- **Name the views and the hours the agent must render,** with `gen/shot.mjs` in the foreground. Ask for draw calls before and after.
- **Ask the agent to close every headless browser and server it started** and to report which are still running. Check the task list after each wave.
- **Review each agent's renders and cost yourself before you commit.** One agent's stadium came back as a modern pitch, and another family added 59 draw calls until it was cut to 26. [c20e870]


## 14. Keep the gate and the deep link apart

- **A gate parameter must not also choose the deep-link stop.** Deep links broke when the gate was removed. `offworld.gate` now only hides the tab, and `offworld.link` carries the deep-link value.

## 15. The growing city on the loading screen

`engine/rise.js` starts it and `engine/rise.worker.js` draws it, one layer of the city (`LAYERS`) after another. Only New Angeles has it so far.

- **Draw it in a worker, on its own canvas.** The page's thread is busy for seconds at a time while the map loads. The worker holds 120 fps through that.
- **Let the canvas reach the screen before the heavy work starts.** `core.js` waits for the worker's first frame, at most 0.7 s. Without that wait the page showed nothing for almost 3 s.
- **Hold the map still while the animation covers it** (`RISE.still`). When both drew, Firefox finished frames in bursts about 100 ms late.
- **Time the finished pictures, not the animation's code.** Firefox runs all WebGL work of a page on one thread. The worker's code kept 120 fps on the phone while its pictures stopped for a quarter of a second. `gl.fenceSync` after each frame shows when a picture was done, and `loadprobe.js` reports that.
- **Hand over small pieces, a few at a time.** `inTurn()` in `render.js` lets only a few pieces wait on the graphics side, so the pace fits any device. `send()` in `ui.js` sends geometry in lots of 4 MB and large textures in strips of 2 MB. A fixed pause between pieces was too short on one device and too long on another.
- **Compile shaders one at a time where the browser compiles on that thread** (`oneByOne()`, `warm()`). Batches of 62 and 52 programs were the longest stops, 250 and 150 ms on a Mac. Chrome compiles aside, and there a batch is faster. What the reveal needs, such as the land, goes to the front of the queue.
- **Keep 2D canvases off that thread too.** On Android, Firefox paints them there, so sign texts and the ground picture stopped the animation for 0.1 to 1.2 s. While the city grows, `rise.js` makes `getContext('2d')` ask for `willReadFrequently`, and Firefox then paints on the page's own thread. Not in Chrome, where it changes pixels.
- **Test Firefox on the Mac with the phone's painting mode.** Headless Firefox paints canvases in software and hides these stops. Start it with the prefs `gfx.canvas.accelerated`, `gfx.canvas.accelerated.force-enabled`, `gfx.canvas.remote` and `gfx.canvas.remote.allow-in-parent` set to true.
- **Copy each strip of a canvas into a small canvas first.** Firefox copies the whole canvas for every partial upload. Clear a new texture through a framebuffer before its first strip, or Firefox fills it with zeros on the processor.
- **Upload nothing that gets replaced.** The first soil and the first sign texts stay hidden until the final build. With the sign texts in one color channel, that saves about 130 MB.
- **Draw only what moves or shows in the animation.** The parts lie in order of their distance from the Beanstalk, so the ones that have not started cost nothing. Once the camera stands still, only parts in view draw.
- **Move the animation's clock by at most 100 ms a frame,** so a stall does not skip ahead. A hidden tab gets no frames, so `rise.js` tells the worker how long it was away.
- **Test a hidden tab and a turned phone during the reveal.** The map under the canvas does not draw by itself then. `S.owed` asks for the one missing picture.
- **Start the reveal when nothing is left to do.** Buildings, land and spare shaders come first. A reveal that waited halfway for the far districts looked broken.
- **Take no input until the end.** A click during the animation closed the welcome box unseen.
- **Bake the shapes and the layers again after the city changes** with `node gen/bake-rise.mjs`. It writes `rise.bin` and `rise-layers.json` from the finished map. `deploy.sh` and the export do it for their own copy.
- **Test browsers skip it,** because `index.html` checks `navigator.webdriver`. Add `?rise` to see it there.
- **Tune the spacing in the tuning panel's Loading tab** (`?` key, `engine/risetune.js`). It plays the animation over the finished map from any checkpoint. The defaults are `TIMES` in `rise.js`.
- **Test the loading on a real phone with `?rise&probe=load`** (`engine/loadprobe.js`). It loads the page three times and reports the animation's frame gaps with what the page did in each. Its button sends the report as a feedback note. All graphics calls of a browser share one thread, so a long call by the map holds up the animation in its worker too.
- **Keep one steady beat.** Pulses start every `beat` seconds whatever the load does. A layer that is due waits for the next pulse, and so does the reveal.
- **Follow the seconds left, not the count of steps.** On a slow line the files take most of the time, and all of them come before the first building step. `follow()` in `rise.js` guesses the rest from the bytes so far and then from the marks. If too few pulses are left, one brings several layers.
- **Hold the reveal for a layer that is still in the air.** The guess is off by a second or two, and the first version lost the last layer in most fast loads. Count the layers that landed in real loads, because a picture strip does not show what is missing.
- **A pulse brings only what has arrived.** Otherwise a ring runs out on a slow line and nothing follows it.
- **Put the opening into one script.** A second script waited behind the map's own files, and at 1.6 Mbit/s the first picture came after 6.8 s.
- **Stand the picture on the real ground.** The Root's foot is at 234.9 m. A flat city at 0 m jumps at the reveal.
- **Keep `exp()` inside its range, also where a `step()` makes it 0.** Zero times infinity is not a number, and the sky went black for 0.15 s at each landing.
- **Take `fwidth()` before any `discard`.** Firefox drew a stray line along the cut otherwise.
- **Cut a layer to what every camera of its time sees.** The land comes during the flight, so the opening view alone left holes.
- **Take colors from the finished map.** Its window colors go through the map's tone curve, so a warm window shows as pale cream, not as the orange of its raw value. `bake-rise.mjs` bakes each building's color as it shows. Lit windows cover the wall, because added light turned them white.
- **Change the opening view in `settings/new-angeles/map.js`** (`WIDE`, and `TALL` for upright screens; `START` picks one), then bake. The bake covers the wide view only. The map, the animation and the plots in the bake read it there, and so do the Beanstalk's place and height (`ROOT`, `FOOT`). The bake warns when those two do not match the city. The animation's land ends about 9 by 13 km round the city and its slopes stand 40 percent higher, so check a view that looks into the Andes.
- **Cancel the worker's error event.** Otherwise it reaches the page's own error notice, and a refused shader stops the whole map.
- **Put a `modulepreload` after the import map.** Firefox ignores an import map that comes later, and the map never starts.
