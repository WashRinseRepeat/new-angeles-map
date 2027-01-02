// The Beanstalk tab: the tether's stops in the map's menu, the rides between them, and the explorers at Midway
// Station and the Castle. A trip runs through these phases:
//   city: the map draws the frame. board.js runs the train, the hall and the gate, then this module rides the pod.
//   space: the map rests, and this module draws the far scene and a leg's near scene round the climber.
//   transfer: a chained ride rides on through Midway's core in the same pod (the passage).
//   midway, castle: the map rests, and this module draws the stop with its own orbit, labels and card.
// A leg is one ride between two stops: lower from the Root to Midway (climb.js), upper from Midway to the Castle
// (castle/upper.js once it exists, else a placeholder here). A route chains legs, such as the Root to the Castle.
// From the Root the ride comes in on the Southwest Line, boards at the visitor gate in the Root's hall (board.js) and rises
// out of the crown into the climb. Without the hall, boarding the pod dissolves: the last frame outside is copied and fades
// out over the first frames inside.
// The step between city and space happens inside a cloud deck that hides it. The city stays in memory for the trip.
// The ride down ends at the same gate and leaves with a train to the map's start view, where the map takes over; without
// the hall the camera leaves the pod for that view.
// At a stop the map's menu shows two tabs: Atlas lists the stop's places by district, and Beanstalk holds the rides
// and the way home. Help and settings stay, with help for the stop.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OFFWORLD } from '../../../engine/offworld.js';
import { PATHS, REVIEW } from '../../../engine/paths.js';
import { EXTRAS, NEAR, QUALITY, camera, composer as cityComposer, controls, labels, renderer, scene } from '../../../engine/render.js';
import { TILES, specks } from '../../../engine/instances.js';
import { audio, musicOn, tune } from '../../../engine/music.js';
import { rideSound, stopSound } from '../../../engine/ridesound.js';
import { CENTRE } from '../../../engine/core.js';
import { CENTRE_API } from '../../../engine/api.js';
import { FADE, compileDissolve, dissolver, flatCam } from '../../../engine/dissolve.js';
import { groundAt } from '../../../engine/relief.js';
import { SETTING } from '../../../engine/setting.js';
import { flyTo, tuneGroup } from '../../../engine/ui.js';
import { closeTrainMap, openTrainMap } from '../../../engine/trainmap.js';
import { DISTRICTS as PLAN } from './moon/layout.js';
import { EARTH, space } from './space.js';
import { midway } from './station.js';
import { AIM, BEATS, DEPART, DOCKED, END, ENTER, GLIDE, HANDOVER, HC, HS, IN, RIDE_BLOOM, SIGHT, climb } from './climb.js';
import { explore, homeView, tripBloom, tripOutput } from './midway.js';
import { LAUNCH, TAIL, board } from './board.js';
import { CROWN } from '../landmarks/root-shape.js';
import { choose, draw, esc, menu, rideGroup } from './menu.js';
import { boardRides, fits, schematicOf } from './moon/schematic.js';

const smooth = THREE.MathUtils.smoothstep, smoother = THREE.MathUtils.smootherstep, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const $ = id => document.getElementById(id);
const FLY = 2.4;

// The flight's last moment before the colony may show (SWITCH in moon/flight.js).

const DARK = 64.9;

// Bloom on the ride, in the dock bay, where bright walls fill the view, and at the stops. The glide from the bay
// blends into Midway's, so the orbit takes over with no step.

const BLOOM = {
  ride: RIDE_BLOOM,
  bay: { strength: .3, radius: .25, threshold: .8 },
  midway: { strength: .7, radius: .5, threshold: .68 },
  castle: { strength: .7, radius: .5, threshold: .68 },
};


// ---------- page ----------
// index.html links this tab's CSS (beanstalk.css), so the menu is styled on its first open. A page that a browser
// kept from before that link adds it here.

if (!document.querySelector('link[href$="beanstalk/beanstalk.css"]')) {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('beanstalk.css', import.meta.url).href }));
}

document.body.insertAdjacentHTML('beforeend', `
<div id="bsHud" class="panel bs" hidden><div id="bsAlt"></div><div id="bsTo"></div></div>
<div id="bsCap" class="bs" hidden><h2></h2><p></p></div>
<div id="bsBar" class="panel bs" hidden><button id="bsRate" hidden>Speed 1×</button><button id="bsSkip">Skip the ride</button><button id="bsStop">Cancel ride</button></div>
<div id="bsCard" class="card bs" hidden><button class="close" aria-label="Close">×</button><button class="cmin" aria-label="Minimize card">–</button>
  <div class="body"><div class="kicker"></div><h2></h2><div class="type"></div><div class="sum"></div></div></div>`);

// Help for each stop. At a stop it takes the place of the map's help, above the tour's replay button and the way back.

const MOVE = `<p class="desk"><b>Mouse:</b> drag to turn, right-drag or Shift-drag to move along the cable, scroll to zoom. The arrow keys turn and move too.</p>
  <p class="touch"><b>Touch:</b> drag to turn, pinch to zoom, slide two fingers up or down to move along the cable.</p>
  <p>Click or tap a label to fly to the place and open its card. Closing the card flies back. Landmarks worth seeing inside open as you come close.</p>`;
const HELP = `
<div class="bsHelp" data-stop="midway"><h2>Midway Station</h2>${MOVE}
  <p><b>Atlas</b> lists the station's places by district. Opening a district flies to it.</p>
  <p><b>Beanstalk</b> holds the rides up to the Castle and down to the Root in New Angeles. <b>Home view</b> there moves the camera back to where it started.</p></div>
<div class="bsHelp" data-stop="castle"><h2>The Castle</h2>${MOVE}
  <p><b>Atlas</b> lists the Castle's places by district. Opening a district flies to it.</p>
  <p><b>Beanstalk</b> holds the flight to the Moon and the rides down to Midway Station and the Root in New Angeles. <b>Home view</b> there moves the camera back to where it started.</p></div>
<div class="bsHelp" data-stop="moon"><h2>Heinlein</h2>
  <p class="desk"><b>Mouse:</b> drag to move over the ground, right-drag to turn and tilt, scroll to zoom.<br>
    <b>Trackpad:</b> two fingers to move, pinch to zoom, <kbd>⌥</kbd> and two fingers to turn and tilt.</p>
  <p class="touch"><b>Touch:</b> drag to move, pinch to zoom, turn two fingers to turn, slide them up or down to tilt.</p>
  <p>Click or tap a label to fly to the place and open its card. Closing the card flies back.</p>
  <p><b>Atlas</b> lists Heinlein's places by district. Opening a district flies to it.</p>
  <p><b>Tube-lev</b> opens a map of the rides in the front of a tube-lev: a magnetic train that runs in a glass tube. Pick a station, then a train by its next stop. Drag to look around. Where two rides meet, a button on the panel changes to the other one. Tap a place name to open its card. The panel also has pause, speed, turn back and labels, and <b>×</b> or Escape brings you back to your view.</p>
  <p><b>Beanstalk</b> holds the flights to the Castle and to the Root in New Angeles. <b>Home view</b> there moves the camera back to where it started. <b>Settings</b> switches the light between sunrise and earthlight.</p></div>`;
const helpEnd = $('obReplay') ?? $('back');
if (helpEnd) helpEnd.insertAdjacentHTML('beforebegin', HELP);
else $('helpPanel')?.insertAdjacentHTML('beforeend', HELP);

// The stops' Atlas, a body of its own in the map's menu beside the city's Atlas, which it stands in for at a stop.

const ATLAS = '<div class="bsAtlas" data-stop="midway"></div><div class="bsAtlas" data-stop="castle"></div><div class="bsAtlas" data-stop="moon"></div>';

// At the Moon the map's Maglev tab reads Tube-lev and opens the train map of the tube-lev rides (moon/schematic.js). A
// plan with a ride the map cannot draw gets the list of rides (#bsRides), a body of its own in the menu.

const rideTab = document.querySelector('#nav [data-tab=ride]'), MAGLEV = rideTab?.textContent;

// ---------- legs ----------

// A leg is one ride between two stops. Each leg gives:
//   name, bottom, top     its name and the stops at its ends ('root', 'midway', 'castle')
//   scene, cam            the near scene and its camera, drawn over the far scene
//   END, TOP              seconds: the ride's length, and when the pod sits docked at the top
//   BEATS, DOWN           captions [t, head, line]: on the way up from t on, on the way down while t is at or under
//   glide                 true when TOP to END glides out of the pod to the top explorer: then arrival() hands over
//                         the camera, and a ride down starts at END from glideTo(explorer camera). Otherwise both
//                         ends at the top dissolve, and the explorer starts at home
//   heightAt(t)           the eye's height over the Root, in meters
//   pose(t, h)            puts cam at time t
//   glideTo(pos, quat)    the far end of the glide, in the top stop's meters; with none, the stop's home
//   update(t, now, h, dt) moves the near and far scenes; returns the exposure
//   arrival()             { pos, quat, pod } in the top stop's meters, or null for home
//   stage()               puts the leg's bodies back into its scene before it runs
//   hold(on, now)         holds or frees the pod's lane at the stops
//   bloom(t, out)         sets the bloom's strength, radius and threshold for time t
//   soft()                optional: how far the bloom's threshold widens, 0 to 1
//   hud(t, dir, h)        the HUD's second line

function lowerLeg(up, mw) {
  return {
    name: 'lower', bottom: 'root', top: 'midway', scene: up.scene, cam: up.cam, END, TOP: GLIDE, BEATS, glide: true,
    DOWN: [],
    heightAt: up.heightAt, pose: up.pose, glideTo: up.glideTo, update: up.update, tether: up.tether,
    arrival() {
      const h = up.heightAt(END);
      up.pose(END, h);
      return { pos: up.cam.position.clone().setY(up.cam.position.y - (HS - h)), quat: up.cam.quaternion, pod: up.pod };
    },
    stage() {
      up.scene.add(mw.group, up.pod);
      up.pod.position.set(0, 0, 0);
      up.pod.visible = true;
    },
    hold: (on, now) => mw.hold(on, now),
    soft: up.soft,
    bloom(t, out) {
      const g = up.glare(), m = smooth(t, GLIDE, END);
      for (const k in BLOOM.ride) out[k] = lerp(lerp(BLOOM.ride[k], BLOOM.bay[k], g), BLOOM.midway[k], m);
    },
    hud: (t, dir, h) => (dir > 0
      ? (t >= DOCKED ? 'Docked at Midway Station Down' : t > 17 ? `Midway in ${fmt(up.HD - h)}` : '')
      : (t > 14 ? `New Angeles in ${fmt(h)}` : '')),
  };
}

// The upper leg until castle/upper.js exists: from Station Up's berth a short rush up the ribbon toward the
// Castle, a glint at the end of the thread, looking up the tether. Both ends dissolve. stub keeps the passage
// through Midway out of its scene, which holds no Midway.

function upperStub(far, mw, fov) {
  const END = 7, H0 = HS + mw.berths.up.berth, H1 = HC - 400;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(fov, innerWidth / innerHeight, .5, 1e8);
  const ribbon = new THREE.Mesh(new THREE.BoxGeometry(10.5, 1, 2.6), new THREE.MeshBasicMaterial({ color: 0x0a0d12 }));
  const edgeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, .95, 1).multiplyScalar(.35) });
  const edges = [-5.88, 5.88].map(x => new THREE.Mesh(new THREE.BoxGeometry(.3, 1, .3).translate(x, 0, 0), edgeMat));
  const threadGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(6), 3));
  const thread = new THREE.LineSegments(threadGeo, new THREE.LineBasicMaterial({ color: new THREE.Color(.35, .75, 1).multiplyScalar(1.6), transparent: true, opacity: .55 }));
  thread.frustumCulled = false;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  rg.addColorStop(0, '#fff'); rg.addColorStop(.2, 'rgba(255,255,255,.6)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
  const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: new THREE.Color(1, .9, .75).multiplyScalar(4), sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(ribbon, ...edges, thread, glint);

  // The height runs on a logistic curve, so the pod creeps off at both ends and rushes between.

  const s = t => 1 / (1 + Math.exp(-(t / END * 2 - 1) * 7)), s0 = s(0), s1 = s(END);
  const heightAt = t => H0 + (H1 - H0) * (s(t) - s0) / (s1 - s0);
  const euler = new THREE.Euler(0, 0, 0, 'YXZ'), EYE = new THREE.Vector3(2, 0, 16);
  return {
    name: 'upper', bottom: 'midway', top: 'castle', scene, cam, END, TOP: END, glide: false, stub: true,
    BEATS: [], DOWN: [],
    heightAt,
    pose(t) {
      cam.position.copy(EYE);
      cam.quaternion.setFromEuler(euler.set(1.22, .06 + t * .01, 0));
      return cam;
    },
    glideTo() {},
    update(t, now, h) {
      const view = far.update(cam, h + cam.position.y, cam.position.x, cam.position.z);
      const y0 = Math.max(-2e4, -h), y1 = Math.min(2e4, HC - h);
      for (const m of [ribbon, ...edges]) { m.position.y = (y0 + y1) / 2; m.scale.y = y1 - y0; }
      threadGeo.attributes.position.array.set([0, y1, 0, 0, HC - h, 0]);
      threadGeo.attributes.position.needsUpdate = true;
      const d = HC + 2550 - h;
      glint.position.set(0, d, 0);
      glint.scale.setScalar(.012 + .02 * smooth(-d, -2e6, -5e4));
      glint.material.opacity = .4 + .6 * smooth(t, 1, END);
      cam.far = clamp(d * 2, 4e4, 1e8);
      cam.updateProjectionMatrix();
      return lerp(1.45, .95, view.sun);
    },
    arrival: () => null,
    stage() {},
    hold() {},
    bloom(t, out) { Object.assign(out, BLOOM.ride); },
    hud: (t, dir, h) => (dir > 0 ? (t >= END ? 'Docked at the Castle' : `Castle in ${fmt(H1 - h)}`) : (t > 0 ? `Midway in ${fmt(h - H0)}` : 'Docked at Midway Station Up')),
  };
}

// ---------- scenes, built when the tab first opens ----------

// S.ex holds the explorers by stop, S.legs the legs by name. Both stops build before the rides wake, so no ride
// frame ever waits for a build step. castle() starts first, so the rock's worker runs while Midway builds. Once the
// worker is done, castle() seats its districts step by step. The steps share the page with the map (idle), so the map
// keeps drawing between them. castle() takes the same wait as its idle option.

// bs:* performance marks time each build step, as the city's na:* marks do.

const mark = n => performance.mark('bs:' + n);

// Goes straight on until SLICE ms are used up since the last pause, then lets the page draw a frame. During a ride a
// slice is short. It is long while a link such as ?beanstalk=moon waits for its stop, because the city builds at the same
// time. A hidden tab draws no frames, so there a timer runs the longest slices. The same timer takes over when a tab hides
// while it waits for a frame.
//
// While the full-screen panel covers the map, the map draws nothing, so a slice is longer and pauses only to let input
// in. It waits for a frame every 90 ms, so the panel keeps moving. veiled says the same of a dissolve that holds the old
// picture (share).

const SLICE = { free: 20, slow: 40, link: 60, ride: 6, hidden: 400 };
let since = 0, framed = 0, veiled = false;
const frameDone = () => new Promise(done => {
  const go = () => { since = performance.now(); done(); };
  const soon = () => { const c = new MessageChannel(); c.port1.onmessage = go; c.port2.postMessage(0); };
  if (document.hidden) return setTimeout(go);
  if ((OFFWORLD.covered || veiled) && performance.now() - framed < 90) return soon();
  setTimeout(go, 300);
  requestAnimationFrame(() => { framed = performance.now(); soon(); });
});
const idle = () => (performance.now() - since < SLICE[document.hidden ? 'hidden' : riding() ? 'ride' : DEV && !trip ? 'link' : OFFWORLD.covered ? 'slow' : 'free'] ? undefined : frameDone());

// The Castle builds while the visitor may already ride to Midway. Its build waits out each ride, so the ride keeps
// its frame rate. The rest of the Moon builds on during a trip to the Moon (still), in short slices.

const calm = async () => { while (riding()) await new Promise(done => setTimeout(done, 250)); await idle(); };
const still = async () => { while (riding() && (trip.route?.final !== 'moon' || trip.phase === 'city')) await new Promise(done => setTimeout(done, 250)); await idle(); };

// Frames draw into a composer's targets, and three keeps a separate shader for drawing to a target, so a compile
// binds one first. The dissolve and the cloud deck draw to the screen and compile without it.

function compile(sc, cam, into) {
  const was = renderer.getRenderTarget();
  renderer.setRenderTarget(S.composer.renderTarget1);
  const done = renderer.compileAsync(sc, cam, into);
  renderer.setRenderTarget(was);
  return done;
}

// The Castle's detail follows the map's quality level.

const castleQuality = () => ({ ultra: 'high', high: 'high', medium: 'medium', low: 'low' })[QUALITY.level] ?? 'high';

let S = null, ctx = null, building = null, tuned = false;

// The stops' landmark cards, condensed from Shadow of the Beanstalk: a hook and two paragraphs per place name, as
// the city's content/landmarks.json. A place without one keeps its one-line text. area is the
// atlas's name for its district, for the card's kicker.

const LORE = fetch(new URL('../content/beanstalk-stops.json', import.meta.url)).then(r => (r.ok ? r.json() : {})).catch(() => ({}));
const lend = async (places, stop) => {
  const lore = await LORE;
  for (const p of places) Object.assign(p, { lore: lore[p.name] ?? null, area: DISTRICTS[stop][p.district] ?? null });
};

// The tuning panel's Castle tab: the rock's shine, the bloom round a far stop's lamps and the range where the
// Castle's lamps start to fade. It opens once, the first time the Castle is built, and a rebuilt rock starts from
// its values.

async function castleTune() {
  if (tuned) return;
  tuned = true;
  const [{ LOOK }, { HALO }, { FAR }] = await Promise.all([import('./castle/rock.js'), import('./castle/upper.js'), import('./castle/light.js')]);
  const look = k => v => { LOOK[k] = v; S.castle?.rock.setLook(); };
  tuneGroup('Castle', [
    ['castleLunar', 'Rock flat shading', 0, 1, .01, LOOK.lunar, 'Share of Moon-like regolith shading. High lights each face evenly with a bright rim, which reads smooth from afar. Low shades every bump and crater, which reads rough.', look('lunar')],
    ['castleRange', 'Rock detail at range', 0, 1, .01, LOOK.range, 'Keeps the bumps and 41 m craters from farther out. 0 fades them from about 1 km; 1 holds them to about 11 km.', look('range')],
    ['castleLoss', 'Rock far roughening', 0, 2, .05, LOOK.loss, 'Turns detail that fades with distance into roughness, so far rock goes matte instead of glossy.', look('loss')],
    ['castleShadow', 'Rock bump shadows', 0, 1, .05, LOOK.shadow, 'Shadows the bumps and small craters cast on each other in sunlight. They show most when the sun is low across the ground.', look('shadow')],
    ['castleDepth', 'Rock shadow depth', .5, 8, .1, LOOK.depth, 'How deep the bumps are for their shadows. Deeper casts longer shadows at a higher sun; past about 5 they turn into busy hatching.', look('depth')],
    ['castleCavity', 'Rock ridge contrast', 0, 3, .05, LOOK.cavity, 'How much lighter ridges are and darker creases are.', look('cavity')],
    ['castleGrain', 'Rock grain contrast', .3, 3, .05, LOOK.grain, 'Contrast of the speckled grain in the rock\'s color.', look('grain')],
    ['castleWarm', 'Rock warm and cool', 0, 1, .01, LOOK.warm, 'Tan on raised ground and blue in creases, as in painted asteroids. 0 keeps the rock gray-blue.', look('warm')],
    ['castleFill', 'Rock shadow fill', 0, 8, .1, LOOK.fill, 'Light on the rock\'s shadowed side from Earth and the sky.', look('fill')],
    ['castleSpec', 'Rock sun highlight', 0, .4, .005, LOOK.spec, 'Strength of the sun\'s highlight on the rock. Lower reads as dull dust, higher as wet or polished stone.', look('spec')],
    ['castleRough', 'Rock roughness', .2, 1, .01, LOOK.rough, 'Spread of the sun\'s highlight. Low makes small sharp glints, as on polished stone. High spreads it into a soft sheen.', look('rough')],
    ['castleGrazing', 'Rock grazing shine', 1, 6, .1, LOOK.grazing, 'How much brighter the highlight gets where the rock is seen at a low angle to the sun. 1 turns the boost off.', look('grazing')],
    ['castleBump', 'Rock bump depth', 0, 3, .05, LOOK.bump, 'Depth of the fine bumps and small craters. Deeper bumps break the highlight into grit. 0 leaves smooth facets.', look('bump')],
    ['castleCrest', 'Rock crest glints', 0, .4, .005, LOOK.crest, 'Bright fine lines where sharp crests catch the sun, from 400 m out.', look('crest')],
    ['castleRim', 'Rock sunlit rim', 0, .3, .005, LOOK.rim, 'A sheen on sunlit faces seen edge-on.', look('rim')],
    ['castleOutline', 'Rock outline rim', 0, 2, .02, LOOK.outline, 'Cool flecks along the rock\'s outline, from a few km out.', look('outline')],
    ['castleAlbedo', 'Rock brightness', .01, .08, .001, LOOK.albedo, 'How much light the rock sends back overall, sun and lamps alike.', look('albedo')],
    ['castleLampFar', 'Lamp fade range', 4, 40, .5, FAR.value / 1000, 'Distance in km from which the Castle\'s lamps dim with the square of the distance, as real lamps do. Lower lets the bare rock show from closer in; higher keeps the lamps bright farther out.', v => { FAR.value = v * 1000; }],
    ['castleHalo', 'Far station halo', .1, 1, .05, HALO.far, 'Bloom strength on the Midway to Castle ride while both stations are small on screen. 1 is the ride\'s full bloom.', v => { HALO.far = v; }],
  ]);
}

// The tuning panel's Ride tab: the bloom in open space and Earth's night side on both rides.

function rideTune() {
  const bloom = k => v => { RIDE_BLOOM[k] = v; }, earth = k => v => { EARTH[k] = v; };
  tuneGroup('Ride', [
    ['slowStart', 'Slow start', 0, 1, 1, LAUNCH.slow, 'How the pod leaves the Root\'s gate. 1 starts slowly, speeds up past the sky lobby and is out of the tower after about 12 seconds. 0 is the quicker start, about 10 seconds.', v => { LAUNCH.slow = v; }],
    ['rideBloom', 'Space bloom', 0, 1.5, .05, RIDE_BLOOM.strength, 'Glow round bright things in open space on both rides. Higher grays the black of space round Earth, the sun and the stations.', bloom('strength')],
    ['rideBloomRadius', 'Space bloom spread', 0, 1, .05, RIDE_BLOOM.radius, 'How far the glow spreads. Low keeps it tight round each light.', bloom('radius')],
    ['earthMoonlight', 'Earth moonlight', 0, 1.5, .05, EARTH.moonlight, 'Moonlight on Earth\'s night side, which shows land against sea. Low down it dims to two thirds of this.', earth('moonlight')],
    ['earthDetail', 'Earth detail up close', 0, 1, .05, EARTH.detail, 'Fine mottling on Earth\'s moonlit land below about 2,500 km, where Earth\'s map is coarse.', earth('detail')],
  ]);
}

// The tuning panel's Cloud deck tab: the cirrus wisps round the handover.

function cloudTune() {
  const set = k => v => { WISP[k] = v; cloudMat.uniforms['u' + k[0].toUpperCase() + k.slice(1)].value = v; };
  tuneGroup('Cloud deck', [
    ['wispStretch', 'Wisp length', 1, 12, .5, WISP.stretch, 'Length of the cirrus streaks round the cloud deck against their width. 1 draws round puffs.', set('stretch')],
    ['wispFiber', 'Wisp fibers', 0, 1, .05, WISP.fiber, 'How strongly fine strands comb each streak along its length. 0 draws it smooth.', set('fiber')],
    ['wispOpacity', 'Wisp opacity', .1, 1, .05, WISP.opacity, 'Cover where the wisps are thickest.', set('opacity')],
  ]);
}

// The tuning panel's Midway tab: the station's own lights against the sun on its hull, and the bloom while you
// look round. Windows are the lit maps on the hull, keel and bands; lamps are the bright unlit parts: strips,
// signs, beacons and lift cars. Each slider scales the values the materials were built with.

function midwayTune(mw, ex) {
  const wins = [], lamps = [], sky = [];
  mw.group.traverse(o => {
    for (const m of [o.material].flat()) {
      if (!m || m.userData.tune) continue;
      m.userData.tune = true;
      if (m.emissiveMap) wins.push([m, 'emissiveIntensity', m.emissiveIntensity]);
      else if (m.isMeshBasicMaterial && m.map && !m.vertexColors) wins.push([m, 'color', m.color.clone()]);
      else if (m.isMeshBasicMaterial && Math.max(m.color.r, m.color.g, m.color.b) > 1) lamps.push([m, 'color', m.color.clone()]);
    }
  });
  ex.scene.traverse(o => { if (o.isDirectionalLight || o.isHemisphereLight) sky.push([o, 'intensity', o.intensity]); });
  const scale = list => v => { for (const [o, k, b] of list) if (k === 'color') o.color.copy(b).multiplyScalar(v); else o[k] = b * v; };
  tuneGroup('Midway', [
    ['midwayWindows', 'Window glow', 0, 2, .05, .25, 'Brightness of Midway\'s lit windows and ribbon bands. Lower lets the hull plating and its shapes show between them.', scale(wins)],
    ['midwayLamps', 'Lamps and strips', 0, 2, .05, 1, 'Brightness of Midway\'s lamps, light strips, signs, beacons and lift cars.', scale(lamps)],
    ['midwaySun', 'Sunlight on the hull', 0, 3, .05, 1, 'How strongly the sun and the sky light Midway\'s hull. Higher shows the architecture against its own lights.', scale(sky)],
    ['midwayBloom', 'Bloom at Midway', 0, 1.5, .05, BLOOM.midway.strength, 'Glow round bright things while you look round Midway. Lower keeps the lights crisp, so the details between them show.', v => { BLOOM.midway.strength = v; }],
  ]);
}

async function build() {
  mark('open');
  let shown;
  const made = makeCastle(new Promise(done => { shown = done; }));
  cloudTune();
  rideTune();

  // The rock takes the longest, so its worker starts before Midway fills the page.

  await Promise.race([rockStarts, new Promise(r => setTimeout(r, 400))]);
  const far = space();
  mark('space');
  const mw = await midway(idle);
  mark('midway');
  await idle();
  const up = climb(mw, far, CENTRE_API.dock ?? 400, camera.fov);
  mark('climb');
  await idle();
  const ex = explore(mw, far, renderer.domElement, camera.fov);
  mark('explore');
  const composer = new EffectComposer(renderer), near = new RenderPass(up.scene, up.cam), bloom = tripBloom(renderer, .85, .55, .62);
  near.clear = false; near.clearDepth = true;

  // Space clears to black itself. The city's render on the ride down (wake) leaves the clear colour at the city's fog.

  composer.addPass(new RenderPass(far.scene, far.camera, null, new THREE.Color(0), 1));
  composer.addPass(near);
  composer.addPass(bloom);
  composer.addPass(tripOutput(bloom));

  // Without the hall, the ride down reaches the start view as the pod's eye passes its height, so the camera never
  // sinks below it.

  let a = DEPART, b = HANDOVER;
  for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (up.heightAt(m) + IN.y < landing().C.y - G()) a = m; else b = m; }
  S = { far, mw, up, composer, near, bloom, landT: (a + b) / 2, ex: { midway: ex }, legs: { lower: lowerLeg(up, mw) }, castle: null, castleEpoch: 0, now: 0, board: board(up) };
  midwayTune(mw, ex);
  await lend(mw.places, 'midway');
  atlas('midway', mw, ex);

  // Every shader a ride or a stop meets compiles now, for each set of lights it meets. Three compiles a shader per
  // count of lights in view. The Midway explorer lights the station and the docked pod its own way. On the ride,
  // the station's lamp counts only while the station shows, and the pod's shell fades in as the glide leaves it.
  // One draw of the trip's passes off screen compiles the bloom and the output, and one copy of the canvas sets up
  // the dissolve's texture.

  const home = mw.group.parent, podHome = up.pod.parent, shows = mw.group.visible;
  ex.scene.add(mw.group, up.pod);
  const stop = compile(ex.scene, ex.cam);
  home?.add(mw.group); podHome?.add(up.pod);
  const fading = fadeIn(up.pod, up.cam, up.scene);
  const rides = [false, true].map(on => { mw.group.visible = on; return compile(up.scene, up.cam); });
  mw.group.visible = shows;
  await Promise.all([far.ready, stop, fading, ...rides, compile(scene, camera), compile(far.scene, far.camera),
    compileDissolve(), renderer.compileAsync(cloudScene, flatCam)]);
  mark('compile');
  const at = mw.group.position.clone();
  ex.scene.add(mw.group);
  mw.group.position.set(0, 0, 0);
  await warm(ex, mw, [...ex.scene.children, ...mw.group.children].filter(o => o !== mw.group && !lit(o)));
  mw.group.position.copy(at);
  home?.add(mw.group);
  mark('warm');
  await upload(far.scene);
  mark('upload');
  await idle();
  offscreen(up.scene, up.cam);
  grab();
  S.midwayReady = true;
  ready();
  mark('midway-ready');
  shown();
  S.castleReady = made.then(body => body && buildCastle(body));
  const port = moonPort();
  port.catch(() => {});
  await S.castleReady;
  await buildMoon(port);
}

// Each texture of a scene uploads in its own idle moment, so the first frame that draws the scene does not upload
// them all in one task.

async function upload(sc) {
  const all = new Set();
  sc.traverse(o => {
    for (const m of [o.material ?? []].flat()) {
      for (const v of [...Object.values(m), ...Object.values(m.uniforms ?? {}).map(u => u.value)]) if (v?.isTexture) all.add(v);
    }
  });
  for (const t of all) {
    await idle();
    renderer.initTexture(t);
  }
}

// Draws one trip frame of a near scene into the composer's targets, never to the screen, so its passes and shaders
// are built before a ride needs them.

function offscreen(sc, cam) {
  const { composer, near } = S, keep = [near.scene, near.camera];
  near.scene = sc; near.camera = cam;
  composer.renderToScreen = false;
  composer.render(0);
  composer.renderToScreen = true;
  renderer.setRenderTarget(null);
  [near.scene, near.camera] = keep;
}

// A pod's shell fades in as the glide leaves it, so its materials compile see-through too, with the lights of the
// scene it fades in.

function fadeIn(pod, cam, into) {
  const solid = [];
  pod.traverse(o => { if (o.material && !o.material.transparent) solid.push(o.material); });
  for (const m of solid) m.transparent = true;
  const done = compile(pod, cam, into);
  for (const m of solid) m.transparent = false;
  return done;
}

// castle() as far as its long task, started first, so the rock's worker runs while Midway builds. Its districts wait
// for midway, the promise that Midway is ready, so Midway's ride comes first. Returns null if the Castle fails, which
// leaves its rides off.

let rockOn;
const rockStarts = new Promise(done => { rockOn = done; });
let castleT0 = 0, seating = false, castleFailed = false, midwayFailed = false, moonFailed = false;
async function makeCastle(midway) {
  try {
    castleT0 = performance.now();
    const { castle } = await import('./castle/castle.js');
    mark('castle-import');
    const body = castle({ quality: castleQuality(), idle: () => { seating = true; return midway.then(calm); } });
    rockOn();
    return await body;
  } catch (e) {
    unavailable(e);
    return null;
  }
}
function unavailable(e) {
  console.error('castle', e);
  castleFailed = true;
  ready();
}

async function buildCastle(body) {
  try {
    await calm();
    await body.prepare?.(renderer);
    mark('castle-prepare');
    const ex = explore(body, S.far, renderer.domElement, camera.fov, {
      id: 'castle', since: () => S.castleEpoch,
    });
    ex.scene.add(body.group);
    await calm();
    await compile(ex.scene, ex.cam);
    mark('castle-compile');
    await warm(ex, body);
    mark('castle-warm');
    await calm();
    const upper = await import('./castle/upper.js').then(m => m.upper?.(S.mw, body, S.far, camera.fov), () => null);

    // The upper leg builds its shaders on its first frame, so one frame of it draws off screen now. Its pod fades
    // in within the Castle's layer, under the Castle's lights. three reads the scene when a compile starts, so the
    // stops' groups go back to their places before any frame draws. A visitor at Midway never sees the station move.

    if (upper) {
      await calm();
      const back = [body.group, S.mw.group].map(o => [o, o.parent, o.position.clone(), o.visible]), h = upper.heightAt(0);
      upper.stage();
      upper.pose(0, h);
      upper.update(0, S.now, h, 0);
      offscreen(upper.scene, upper.cam);
      const fading = upper.glide && fadeIn(upper.arrival().pod, upper.cam, body.group.parent);
      for (const [o, p, at, shown] of back) { if (p) p.add(o); else o.removeFromParent(); o.position.copy(at); o.visible = shown; }
      await fading;
    }
    mark('castle-upper');
    Object.assign(S, { castle: body, castleMs: performance.now() - castleT0 });
    bumps.set();
    await castleTune();
    S.legs.upper = upper ?? upperStub(S.far, S.mw, camera.fov);
    S.ex.castle = ex;
    await lend(body.places, 'castle');
    atlas('castle', body, ex);
    ready();
    mark('castle-ready');
  } catch (e) { unavailable(e); }
}

// The Moon's light: the sunrise, or lunar night under the Earth. ?moonlight= wins over the saved choice.

const MOONLIGHT = { sun: 'Sunrise', earth: 'Earthlight' };
// The light a visitor picked last. Sunrise is the default; the key's version starts everyone there once more.

const LIGHT_KEY = 'moonlight-2';
function moonlight() {
  let saved = null;
  try { saved = localStorage.getItem(LIGHT_KEY); } catch {}
  return [new URLSearchParams(location.search).get('moonlight'), saved].find(m => m && Object.hasOwn(MOONLIGHT, m)) ?? 'sun';
}

// The settings panel's Light row, shown at the Moon stop. A body without relight loads the page again at the Moon.

function lightSwitch() {
  const quality = $('quality')?.closest('#gfxPanel label');
  if (!quality || $('bsLight')) return;
  const label = Object.assign(document.createElement('label'), { className: 'bsLight' }), sel = Object.assign(document.createElement('select'), { id: 'bsLight' });
  for (const [value, name] of Object.entries(MOONLIGHT)) sel.add(new Option(name, value));
  sel.value = moonlight();
  label.append('Light', sel);
  quality.after(label);
  let turn = Promise.resolve();
  sel.onchange = () => {
    const mode = sel.value, url = new URL(location.href);
    try { localStorage.setItem(LIGHT_KEY, mode); } catch {}
    if (url.searchParams.has('moonlight')) { url.searchParams.set('moonlight', mode); history.replaceState(history.state, '', url); }
    if (S?.moon?.relight) { turn = turn.then(() => S.moon.relight(mode)).then(() => moonTab()).catch(e => console.error('moonlight', e)); return; }
    for (const k of ['trip', 'at', 'stop']) url.searchParams.delete(k);
    url.searchParams.set('moonlight', mode);
    url.searchParams.set('beanstalk', 'moon');
    location.assign(url);
  };
}

// The tuning panel's Moon tab. Each light mode has its own sliders, and the tab holds the current mode's. moonTab()
// swaps them after a light switch.

let moonTab = () => {};
function moonTune(body) {
  if (!body.tunes) return;
  const cap = s => s[0].toUpperCase() + s.slice(1), sliders = $('sliders'), tabs = $('ttabs');
  const sets = Object.entries(body.tunes).map(([mode, tune]) => {
    const box = tuneGroup('Moon', Object.entries(tune).map(([k, t]) => [`moon${cap(mode)}${cap(k)}`, t.label ?? k, t.min, t.max, t.step, t.value, t.info ?? `${t.label ?? k}, in ${MOONLIGHT[mode]}.`, v => body.setTune(k, v, mode)]));
    return { mode, box, tab: [...tabs.children].find(t => t.box === box) };
  });
  moonTab = () => {
    const now = sets.find(s => s.mode === body.light), old = sets.find(s => s !== now && s.tab.isConnected);
    if (!old) return;
    const open = old.tab.classList.contains('on');
    if (!now.tab.isConnected) { old.tab.before(now.tab); old.box.before(now.box); }
    old.tab.remove(); old.box.remove();
    if ($('tfind').value) $('tfind').oninput();
    else if (open) now.tab.click();
  };
  moonTab();
}

// The Moon builds in three parts. Its ground and Starport Kaguya build while the Castle waits for its rock, and give way
// once the Castle seats its districts. Then come the ferry and the globe, which are all the flight shows before it goes
// dark behind the Moon, so the trip opens. buildColony() builds the rest, and the flight stays in the dark until the
// colony stands (DARK). buildHalls() adds the rides' underground after that.

async function moonPort() {
  const code = await Promise.all(['moon', 'flight', 'explorer', 'colony'].map(f => import(`./moon/${f}.js`)));
  code[3].lands();
  const rest = async () => { if (seating) await S.castleReady; await still(); };
  await rest();
  const body = await code[0].moon(renderer, { quality: castleQuality(), light: moonlight(), rest });
  const warmUp = warmer(body.group);
  await warmUp(body.ground, rest);
  mark('moon-port');
  return { body, warmUp, flight: code[1].flight, roam: code[2].explore };
}

async function buildMoon(port) {
  if (!S.castle) return port.then(freeWorkers, freeWorkers);
  try {
    const { body, warmUp, flight, roam } = await port, leg = flight(S.castle, body, S.far, camera.fov);
    await leg.globe.bake(renderer, calm);

    // The flight and the colony each light with one sun and one sky, so one compile covers both.

    await compile(leg.scene, leg.cam);
    await calm();
    await draws(leg.scene, leg.cam, leg.scene.children.filter(o => !o.isLight && !lit(o)), true);
    leg.leave();
    S.legs.moon = leg;
    ready();
    mark('moon-ready');
    S.moonReady = buildColony(body, warmUp, roam);
  } catch (e) { noMoon(e); }
}

// Ends the workers that make the colony's shapes (moon/solid.js). A shape sent later starts new ones.

const freeWorkers = () => import('./moon/solid.js').then(m => m.endWorkers(), () => {});

function noMoon(e) {
  console.error('moon', e);
  freeWorkers();
  moonFailed = true;
  delete S.legs.moon;
  ready();
}

// The rest of the Moon, its explorer and its atlas.

async function buildColony(body, warmUp, roam) {
  try {
    await body.finish(still, (o, later) => warmUp(o, still, later));
    mark('moon-built');
    await warmUp(body.group);
    const ex = roam(body, S.far, renderer.domElement, camera.fov);
    await compile(ex.scene, ex.cam);
    await still();
    S.moon = body;
    body.sight(castleQuality());
    const tube = await ex.board(TUBE_RIDE).catch(e => console.error('tube-lev rides', e));
    await tube?.warm(sc => compile(sc, ex.cam, ex.scene));
    body.views = Object.entries(PLAN).map(([district, d]) => ({ district, ...d.view }));
    await lend(body.places, 'moon');
    atlas('moon', body, ex);
    moonTune(body);
    S.ex.moon = ex;
    ready();
    mark('moon-done');
  } catch (e) { return noMoon(e); }
  buildHalls(body, warmUp);
}

// ---------- the underground of Heinlein's rides, after bs:moon-done ----------

// The pieces that land/loop.js leaves for later. The Moon is open by now, so an error here must not close it. All their
// shaders have linked before.

async function buildHalls(body, warmUp) {
  try {
    await body.halls(quiet, async g => { await breath(); await warmUp(g, breath); await breath(); }, p => S.ex.moon.ride?.rank(p) ?? 0);
  } catch (e) { console.error('halls', e); }
  veiled = false;
  mark('halls-done');
  freeWorkers();
}

// How long the page may build before the next frame, in ms, or 0 for not now. covered: behind the full-screen panel, or
// behind a dissolve that holds the old picture. ride: beside a moving train. calm: in the explorer, after STILL seconds
// without a touch. wait: while a train waits for its tunnel, and look while its rider looks round. Where the
// explorer's own frames take over SLOW ms, nothing builds in the open view but a train's wait. Everywhere else the build rests.

const HALLS = { covered: 40, calm: 6, ride: 6, wait: 40, look: 6 }, STILL = .4, SLOW = 35;
function share() {
  const ex = S.ex.moon, { ride } = ex;
  veiled = trip?.phase === 'moon' && !!ride?.blind;
  if (document.hidden) return SLICE.hidden;
  if (OFFWORLD.covered || veiled) return HALLS.covered;
  if (trip?.phase !== 'moon') return 0;
  if (ride?.held) return ride.looking ? HALLS.look : HALLS.wait;
  if (own.slow !== false) return 0;
  return ride?.on ? (ride.looking ? 0 : HALLS.ride) : ex.still > STILL ? HALLS.calm : 0;
}

// Waits for a frame in which the page may build. quiet() goes on without a wait while the frame's share lasts.

let slice = 0, begun = 0;
async function breath() {
  own.spent += begun ? Math.min(performance.now() - begun, 2 * slice) : 0;
  begun = 0;
  await frameDone();
  while (!(slice = share())) await (trip?.phase === 'moon' ? frameDone() : new Promise(done => setTimeout(done, 200)));
  begun = performance.now();
}
const quiet = () => (begun && performance.now() - begun < slice ? undefined : breath());

// The explorer's own frame time: the middle of its last 15 frames without the time that the build took. A wait for a worker
// counts as at most two shares. slow is null
// until 8 frames are in.

const own = {
  times: [], last: 0, spent: 0, slow: null,
  frame() {
    const now = performance.now();
    if (this.last && now - this.last < 1000) this.times.push(now - this.last - this.spent);
    if (this.times.length > 15) this.times.shift();
    this.last = now; this.spent = 0;
    if (this.times.length >= 8) this.slow = [...this.times].sort((a, b) => a - b)[this.times.length >> 1] > SLOW;
  },
};

// Compiles and uploads parts of the Moon before they show, under the Moon's own lights, which the flight and the
// explorer share. Every mesh draws once by itself, which uploads it. During a ride a frame passes between two new
// materials. The scene holds only the lights and the mesh, so a draw never walks the whole Moon.
//
// With later set, the shaders compile at once and the draws wait until LATER more parts have come, so the browser links
// the shaders while the page builds on. A call without it draws all that waits.

const LATER = 2;
function warmer(group) {
  const cam = new THREE.PerspectiveCamera(), scn = new THREE.Scene(), done = new Set(), lamps = [], waiting = [];
  scn.matrixWorldAutoUpdate = false;
  group.traverse(o => { if (o.isLight) lamps.push(o); });
  scn.children = lamps;
  return async (top, rest = still, later = false) => {
    const list = [], ready = [];
    top?.traverse(o => { if (o.geometry && !done.has(o)) { list.push(o); done.add(o); } });
    for (const o of list) {
      const keys = [o.material].flat().map(m => `${m.uuid} ${!!o.isInstancedMesh} ${!!o.instanceColor}`);
      if (keys.every(k => done.has(k))) continue;
      keys.forEach(k => done.add(k));
      ready.push(compile(o, cam, scn));
      await (riding() ? frameDone() : rest());
    }
    waiting.push({ list, ready });
    while (waiting.length > (later ? LATER : 0)) {
      const next = waiting.shift();
      await Promise.all(next.ready);
      for (const o of next.list) { await rest(); alone(scn, cam, o); }
    }
  };
}

// Draws one mesh of the Moon by itself, without its children, into a small target of the trip's own format, wherever the camera looks.

let tiny = null;
function alone(scn, cam, mesh) {
  if (!tiny) { tiny = S.composer.renderTarget1.clone(); tiny.setSize(16, 16); }
  const lamps = scn.children, was = renderer.getRenderTarget(), { children, frustumCulled, visible } = mesh;
  mesh.updateWorldMatrix(true, false);
  scn.children = [...lamps, mesh];
  Object.assign(mesh, { children: [], frustumCulled: false, visible: true });
  renderer.setRenderTarget(tiny);
  renderer.render(scn, cam);
  renderer.setRenderTarget(was);
  Object.assign(mesh, { children, frustumCulled, visible });
  scn.children = lamps;
}

// Small draws from a stop's home upload its buffers and textures, so the first frame that shows it does not wait
// for them. Each part (the Castle's rock and districts by default) draws alone in its own idle moment. The lights
// stay, so the shaders match the ones the ride and the explorer use. Midway warms module by module, and a module
// that holds a light draws with every part. A hidden object with userData.warm, such as the core's bore, shows
// for its part's draw.

const lit = o => { let on = false; o.traverse(q => { on ||= q.isLight; }); return on; };

async function warm(ex, body, parts = body.group.children.filter(o => !o.isLight && o.children.length)) {
  const h = homeView(body, innerWidth / innerHeight), c = ex.cam;
  c.aspect = innerWidth / innerHeight;
  c.updateProjectionMatrix();
  c.position.set(Math.sin(h.pol) * Math.cos(h.az), Math.cos(h.pol), Math.sin(h.pol) * Math.sin(h.az)).multiplyScalar(h.dist).add(_v.set(h.px, h.py, h.pz));
  c.lookAt(h.px, h.py, h.pz);
  await draws(ex.scene, c, parts);
}

// Draws each part alone into a small target of the trip's own format. Firefox finishes a shader only when something
// draws with it. all draws the parts outside the view too.

async function draws(scn, c, parts, all = false) {
  const rt = S.composer.renderTarget1.clone(), shown = parts.map(o => o.visible);
  rt.setSize(64, 64);
  try {
    for (const o of parts) {
      await idle();
      parts.forEach((q, i) => { q.visible = q === o && shown[i]; });
      const hid = [], culled = [];
      o.traverse(q => { if (q.userData.warm && !q.visible) hid.push(q); if (all && q.frustumCulled) culled.push(q); });
      culled.forEach(q => { q.frustumCulled = false; });
      hid.forEach(q => { q.visible = true; });
      const was = renderer.getRenderTarget();
      renderer.setRenderTarget(rt);
      renderer.render(scn, c);
      renderer.setRenderTarget(was);
      hid.forEach(q => { q.visible = false; });
      culled.forEach(q => { q.frustumCulled = true; });
    }
  } finally {
    parts.forEach((q, i) => { q.visible = shown[i]; });
    rt.dispose();
  }
}

// A stop's Atlas: its places by district, as the map's Atlas lists the city's. Opening a district closes the
// others and flies to its first view, or frames its places.
// Places without a district go to Other, last. DISTRICTS names each stop's districts in order; other names show as
// they are. While no place at a stop has a district, its places list flat, landmarks first.

// Each stop's search rows, its name and the search box's hint there.

const ROWS = {}, STOPS = { midway: 'Midway Station', castle: 'The Castle', moon: 'Heinlein' }, HINTS = { midway: 'Search Midway', castle: 'Search the Castle', moon: 'Search Heinlein' };
const DISTRICTS = {
  midway: { Docks: 'Docks', Core: 'Core', 'Upper deck': 'Upper deck', Underside: 'Underside', Satellites: 'Satellites' },
  castle: { terminal: 'Terminal', club: 'Castle Club', nearside: 'Nearside', farside: 'Farside', mines: 'Mines', mcnair: 'Port McNair', port: 'Shuttle Port', traffic: 'Around the rock' },
  moon: Object.fromEntries(Object.entries(PLAN).map(([k, d]) => [k, d.title])),
};

function atlas(stop, body, ex) {
  const el = document.querySelector(`.bsAtlas[data-stop=${stop}]`), names = DISTRICTS[stop], views = body.views ?? [];
  const sub = p => (names[p.district] === p.name ? null : names[p.district]) ?? STOPS[stop], go = f => () => { f(); if (phone()) ctx?.hide(); };
  ROWS[stop] = [
    ...body.places.map(p => ({ kind: 'Place', name: p.name, alt: p.label, sub: sub(p), go: go(() => ex.select(p)) })),
    ...(ex.ride?.rides ?? []).map(r => ({ kind: 'Ride', name: r.name, sub: 'Heinlein', go: go(() => ex.depart({ ride: r.id })) })),
  ];
  if (!el) return;
  const sorted = [...body.places].sort((a, b) => a.pri - b.pri);
  const leaf = p => `<button class="leaf" data-p="${body.places.indexOf(p)}"><i style="background:#bfefff"></i>${esc(p.name)}</button>`;
  if (stop === 'moon') rides($('bsRides'), ex);
  el.onclick = e => {
    const b = e.target.closest('.leaf');
    if (!b) return;
    ex.select(body.places[+b.dataset.p]);
    if (phone()) ctx?.hide();
  };
  if (!sorted.some(p => p.district)) { el.innerHTML = sorted.map(leaf).join(''); return; }

  const groups = new Map(Object.keys(names).map(k => [k, { name: names[k], places: [], views: [] }]));
  const group = k => { const key = k ?? '\0other'; if (!groups.has(key)) groups.set(key, { name: k ?? 'Other', places: [], views: [] }); return groups.get(key); };
  for (const p of sorted) group(p.district).places.push(p);
  for (const w of views) group(w.district).views.push(w);
  const other = groups.get('\0other');
  if (other) { groups.delete('\0other'); groups.set('\0other', other); }
  const list = [...groups.values()].filter(g => g.places.length);
  el.innerHTML = list.map((g, i) => `<details class="d" data-g="${i}"><summary><span>${esc(g.name)}</span><b>${g.places.length}</b></summary>
      <div class="hd">Places</div>${g.places.map(leaf).join('')}</details>`).join('');

  // A district without a view frames its places from where the camera looks now.

  const fly = g => {
    if (g.views.length) return ex.view(g.views[0]);
    const c = new THREE.Vector3(), b = new THREE.Box3();
    for (const p of g.places) { c.add(p.at); b.expandByPoint(p.at); }
    c.divideScalar(g.places.length);
    const r = Math.max(b.getSize(new THREE.Vector3()).length() / 2, 150), now = ex.save();
    ex.view({ az: now.az, pol: now.pol, px: c.x, py: c.y, pz: c.z, dist: r / Math.sin(camera.fov * Math.PI / 360) * 1.15 });
  };
  el.addEventListener('toggle', e => {
    if (!e.target.open) return;
    for (const o of el.querySelectorAll('details.d[open]')) if (!o.contains(e.target)) o.open = false;
    if (e.target.dataset.g) fly(list[+e.target.dataset.g]);
  }, true);
}

// The list of tube-lev rides, in place of the train map when the map cannot draw them. A ride opens to its stations, and
// a station to its trains (rideGroup in menu.js).

function rides(el, ex) {
  el.innerHTML = rideGroup(ex.ride?.rides ?? []);
  el.onclick = e => {
    const b = e.target.closest('[data-ride]');
    if (b) ex.depart({ ride: b.dataset.ride, stop: b.dataset.stop, way: +b.dataset.way || 0 });
  };
  el.addEventListener('toggle', e => {
    if (!e.target.open) return;
    for (const o of el.querySelectorAll('details.d[open]')) if (!o.contains(e.target)) o.open = false;
    if (e.target.matches('.stn')) e.target.scrollIntoView({ block: 'nearest' });
  }, true);
}

// The train map of the tube-lev rides, made once. A ride the map cannot draw, such as one without two stops, leaves
// the list in its place.

let tubeMapOf = null;
function tubeMap(ex) {
  const rides = ex.ride?.rides ?? [];
  if (tubeMapOf?.rides !== rides) {
    const schematic = schematicOf(rides), ok = fits(schematic, rides);
    if (!ok) console.warn('tube-lev: a ride the train map cannot draw, so the tab lists the rides');
    tubeMapOf = { rides, map: ok && { schematic, rides: boardRides(rides, schematic) } };
  }
  return tubeMapOf.map;
}

// The Beanstalk tab follows the visitor's stop, and its buttons wake as their scenes come ready. Every stop below the
// visitor is built, since the ride up went through it or the build made it first.

const UP = ['root', 'midway', 'castle', 'moon'], here = () => (UP.includes(trip?.phase) ? trip.phase : 'root');
function rideState(to) {
  if (UP.indexOf(to) < UP.indexOf(here())) return 'ready';
  const on = { midway: S?.midwayReady, castle: S?.ex.castle && !castleFailed, moon: S?.legs.moon }[to];
  return on ? 'ready' : { midway: midwayFailed, castle: castleFailed, moon: castleFailed || moonFailed }[to] ? 'failed' : 'loading';
}
function ready() {
  const el = document.querySelector('#offworld .bsPlan');
  if (el) draw(el, here(), rideState);
  if (DEV && rideState(DEV) === 'failed') document.querySelector('.bsWait')?.remove();
}

// The stop a visitor set out for. After a cancelled ride the tab keeps it chosen; on arrival it moves to the next stop.

let goal = null, left = false;
function arrived() {
  left ||= here() !== 'root';
  const el = document.querySelector('#offworld .bsPlan');
  if (!el) return;
  ready();
  choose(el, here(), goal);
  goal = null;
}

// One button for every ride. A ride that did not load gets a fresh start of the page at the stop the visitor is at. A
// link whose own stop did not load is kept, so the page tries that stop again. left is true once a visitor was at a stop.

function ride(b) {
  const { to, st } = b.dataset, at = here();
  if (st === 'failed') {
    const u = new URL(location.href);
    if (left || !DEV) {
      for (const k of ['trip', 'ride', 'stop', 'at', 'pause']) u.searchParams.delete(k);
      u.searchParams.set('beanstalk', at);
    }
    return location.assign(u);
  }
  if (st !== 'ready' || trip?.sw || (trip && at === 'root')) return;
  goal = b.closest('.plan').dataset.k;
  if (at === 'root') start(to); else depart(to);
}

// The seconds of each ride up from the Root, once both legs are built. The Castle's ride is the lower leg to the crawl,
// the passage through Midway and the upper leg. A trip to the Moon leaves the upper leg at its TOP. The menu shows these times from the start (RIDE in menu.js).

function rideTimes() {
  const up = S.legs.upper, run = layered(up) ? handover(up, true) : { t: 0, T: RUN }, hall = S.board ? S.board.U.J - S.board.tJ : 0;
  const castle = (layered(up) ? crawl().t : GLIDE + WAIT) + run.T + up.END - run.t + hall;
  return { midway: Math.round(END + hall), castle: Math.round(castle), ...(S.legs.moon && { moon: Math.round(castle - up.END + up.TOP + S.legs.moon.END) }) };
}

// nav.js calls open each time the tab opens, with the tab's body and the menu's hooks: stop ends the map's own
// tours and cards, show opens the tab and hide shuts the menu. ?beanstalk=castle or ?beanstalk=midway (or &stop=)
// opens that stop as soon as it is built. Until then the stop is chosen and a line in the tab says so. While the welcome
// card is up, the line stands there. The tab opens when the card shuts, unless the card started a guide or the view is
// at the stop by then. A stop that did not load stays chosen, so its message shows.

const DEV = (q => ['castle', 'midway', 'moon'].find(s => q.get('beanstalk') === s || q.get('stop') === s))(new URLSearchParams(location.search));

// ?beanstalk=moon&ride= starts the tube-lev ride with that id, such as loop. &stop= starts it at the station of that name,
// &at= that many meters along, and &pause=1 holds it.

const RIDE_LINK = (q => (q.get('ride') ? { ride: q.get('ride'), stop: q.get('stop') ?? undefined, at: q.has('at') ? +q.get('at') || 0 : null, paused: q.get('pause') === '1', cut: true } : null))(new URLSearchParams(location.search));
export function open(body, hooks) {
  ctx = hooks;
  if ($('bsAtlas')) return;
  if (!body.querySelector('.bsPlan')) body.innerHTML = menu;
  body.after(Object.assign(document.createElement('div'), { className: 'body', id: 'bsAtlas', innerHTML: ATLAS }));
  $('bsAtlas').after(Object.assign(document.createElement('div'), { className: 'body', id: 'bsRides' }));
  rideTab?.parentElement.addEventListener('click', e => {
    if (!document.body.classList.contains('moon') || !e.target.closest('[data-tab=ride]')) return;
    e.stopPropagation();
    const ex = S?.ex.moon, map = ex && tubeMap(ex);
    if (!map) return ctx.tab('ride');
    ctx.stop();
    ex.select(null);
    ctx.hide();
    openTrainMap({
      ...map, title: 'Tube-lev', home: 'Lunacent',
      hint: 'A tube-lev is a magnetic train in a glass tube, over Heinlein and under it. Pick any station to start there.',
      onRide: (st, dir) => { closeTrainMap(); ex.depart({ ride: st.id, stop: st.stop, way: dir }); },
      onClose: () => { closeTrainMap(); ctx.hide(); rideTab.focus(); },
    });
  }, true);
  body.addEventListener('click', e => { const b = e.target.closest('.cta'); if (b) ride(b); });
  $('bsHome').onclick = () => { S.ex[trip.phase].home(); ctx?.hide(); };
  ready();
  lightSwitch();
  const wait = DEV && !building && Object.assign(document.createElement('p'), { className: 'bsWait', role: 'status', textContent: `Preparing ${{ castle: 'the Castle', midway: 'Midway Station', moon: 'the Moon' }[DEV]}… The view goes there when it is ready.` });
  const hello = $('welcome'), stops = body.querySelector('.bsPlan');
  if (wait) choose(stops, 'root', DEV);
  if (wait && hello && !hello.hidden) {
    hello.querySelector('.row').before(wait);
    new MutationObserver((_, seen) => {
      if (!hello.hidden) return;
      seen.disconnect();
      if (wait.isConnected) stops.prepend(wait);
      else if (rideState(DEV) !== 'failed') return;
      ctx.show();
    }).observe(hello, { attributeFilter: ['hidden'] });
  } else if (wait) stops.prepend(wait);
  if (!building) OFFWORLD.building = true;
  building ??= build().then(async () => {
    const rest = () => { OFFWORLD.building = false; };
    (S.moonReady ?? Promise.resolve()).then(rest, rest);
    ready();
    if (!DEV) return;
    if (DEV === 'castle') await S.castleReady;
    if (DEV === 'moon') await S.moonReady;
    if (S.ex[DEV] && !trip) { begin(); trip.phase = 'arrive'; dissolve(() => { enterStop(DEV); if (DEV === 'moon' && S.ex.moon.ride?.rides.some(r => r.id === RIDE_LINK?.ride)) S.ex.moon.depart(RIDE_LINK); }); }
  }).finally(() => wait?.remove());

  // Without Midway's scene there is no ride at all.

  building.catch(e => {
    console.error('beanstalk', e);
    midwayFailed = castleFailed = true;
    OFFWORLD.building = false;
    ready();
  });
}

// ---------- the dissolve: a copy of the last frame fades over the next ----------

// A dry run draws nothing, so it copies and lays nothing.

const { snap, lay } = dissolver(), grab = () => { if (!RV.dry) snap(); }, laySnapshot = a => { if (!RV.dry) lay(a); };

// A switch runs right after the next frame is drawn, while the canvas still holds it: the frame is copied, the
// switch runs, and the copy fades out over the frames after it.

const dissolve = fn => { if (!trip || trip.sw) return false; trip.sw = fn; return true; };
function settle() {
  if (!trip?.sw) return;
  const fn = trip.sw;
  trip.sw = null;
  grab();
  fn();
  if (trip) trip.fade = 0;
}

// ---------- the cloud deck over the step between city and space ----------

// Around HANDOVER the view passes through a cloud deck, lit from below by the city. Cirrus wisps stream past for a
// second, then haze thickens to a full cover for about a second, which hides the swap, and it all thins out the
// same way, a second slower. The clouds shrink toward the point straight below as the pod rises, and grow out of it on the way down.
// WISP sets the wisps' look, and the tuning panel's Cloud deck tab changes it. stretch is a streak's length over
// its width, fiber how strongly fine strands comb it, and opacity its cover where it is thickest.
// The tether runs a few meters from the eye, so the deck lies mostly behind it. It draws again over the deck, and
// its shader fades it into the cloud with distance (landmarks/tether.js HAZE), so it is gone within a few hundred
// meters. The deck's own draw is as thick as VEILS more layers at VEIL of its cover each. Those layers
// fade in and out by v, and the second tether by w with the wisps, so neither starts or ends in one frame.

const WISP = { stretch: 4, fiber: .2, opacity: .6 }, VEIL = .45, VEILS = 6, TETHER_LAYER = 8;
const cloudMat = new THREE.ShaderMaterial({
  uniforms: {
    uK: { value: 0 }, uW: { value: 0 }, uZ: { value: 0 }, uAspect: { value: 1 }, uC: { value: new THREE.Vector2() },
    uStretch: { value: WISP.stretch }, uFiber: { value: WISP.fiber }, uOpacity: { value: WISP.opacity },
    uVeil: { value: VEIL }, uN: { value: 0 },
  },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `
    uniform float uK, uW, uZ, uAspect, uStretch, uFiber, uOpacity, uVeil, uN;
    uniform vec2 uC;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
    }
    float fbm(vec2 p) {
      float v = 0., a = .5;
      for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= .5; }
      return v;
    }

    // Cirrus round q: a faint veil in long patches, drawn out along x and bent by a slow warp across it, with fine
    // bright filaments along its length. The filaments are the ridges of stretched noise, where it crosses .5.

    float ridge(float n) { return 1. - abs(2. * n - 1.); }
    float cirrus(vec2 q, float seed) {
      q.y += 2.2 * (noise(vec2(q.x * .2, seed)) - .5) + .5 * (noise(vec2(q.x * .45, seed + 5.)) - .5);
      vec2 s = vec2(q.x / uStretch, q.y);
      float veil = smoothstep(.52, .76, fbm(s * .8 + seed)) * smoothstep(.35, .6, noise(q * vec2(.3 / uStretch, .3) + seed * 1.7));
      float r1 = ridge(noise(vec2(s.x * 2.5, q.y * 5.) + seed * 2.3)), r2 = ridge(noise(vec2(s.x * 5., q.y * 11.) + seed * 3.1));
      float fil = r1 * r1 * r1 * (.55 + .45 * r2 * r2);
      return veil * mix(1., .25 + 1.5 * fil, uFiber);
    }

    void main() {
      vec2 p = (vUv - .5) * vec2(uAspect, 1.) - uC;

      // The deck's haze stretches along the wisps' wind too, a quarter as much.

      vec2 h = mat2(.94, .34, -.34, .94) * p;
      h.x /= 1. + (uStretch - 1.) * .25;
      float a = fbm(h * exp(uZ * .8) * 1.6 + 3.1), b = fbm(h * exp(uZ * 1.5) * 3.2 + 9.4);
      float d = mix(a, b, .4);
      float wisp = smoothstep(.6 - .5 * uK, .85 - .35 * uK, d);
      float alpha = mix(uK * (.2 + .8 * wisp), 1., smoothstep(.75, 1., uK));
      float below = exp(-dot(p, p) * 1.2);
      vec3 col = mix(vec3(.04, .04, .08), vec3(.44, .34, .48), smoothstep(.22, .82, d)) + vec3(.2, .12, .1) * below * d;

      // Cirrus wisps at three depths in an endless zoom: each grows fourfold and fades, and a new one takes its place.
      // Each layer streams along its own wind, within a few degrees of the others.

      float puff = 0.;
      for (int i = 0; i < 3; i++) {
        float ph = uZ * 1.2 + float(i) / 3., f = fract(ph), cyc = floor(ph), seed = cyc * 7.3 + float(i) * 11.;
        float w = .35 + .15 * (hash(vec2(cyc, float(i))) - .5), cw = cos(w), sw = sin(w);
        vec2 q = mat2(cw, sw, -sw, cw) * p * 5. * exp2(2. * f);
        puff += cirrus(q, seed) * sin(3.14159 * f);
      }
      puff = clamp(puff, 0., 1.) * uOpacity * uW;
      float A = puff + alpha * (1. - puff);
      vec3 C = (vec3(.46, .37, .5) * puff + col * alpha * (1. - puff)) / max(A, 1e-4);
      gl_FragColor = vec4(C, 1. - (1. - A) * pow(1. - uVeil * A, uN));
    }`,
  transparent: true, depthTest: false, depthWrite: false,
});
const cloudScene = new THREE.Scene(), _n = new THREE.Vector3(), _cq = new THREE.Quaternion();
cloudScene.add(Object.assign(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), cloudMat), { frustumCulled: false }));

// The deck's first draw on the screen builds its pipeline, which took up to 130 ms, so the first frame of the lower leg
// draws it once fully clear.

let cloudBuilt = false;

// The deck's cover k at time t: 0 is clear and 1 hides all but the tether. Past the swap, in the direction of travel,
// the deck thins out a second slower than it closed in.

function deckAt(t) {
  const dt = Math.abs(t - HANDOVER), past = (t - HANDOVER) * trip.dir > 0 ? 1 : 0;
  return { k: 1 - smooth(dt, .45, 1.45 + past), dt, past };
}
function cloud(cam, scn) {
  if (trip.leg !== S.legs.lower || RV.dry) return;
  const { k, dt, past } = deckAt(trip.t), w = cloudBuilt ? 1 - smooth(dt, 1.6 + past, 2.45 + past) : 0;
  if (w <= 0 && cloudBuilt) return;
  cloudBuilt = true;
  _n.set(0, -1, 0).applyQuaternion(_cq.copy(cam.quaternion).invert());
  const f = Math.tan(cam.fov * Math.PI / 360) / .5, z = Math.max(-_n.z, .05);
  const u = cloudMat.uniforms;
  u.uC.value.set(_n.x / z / f, _n.y / z / f).clampLength(0, 3);
  u.uK.value = k; u.uW.value = w; u.uZ.value = trip.t - HANDOVER; u.uAspect.value = innerWidth / innerHeight;
  const auto = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate;
  renderer.autoClear = false;
  renderer.setRenderTarget(null);
  const tether = scn === scene ? CENTRE_API.tether?.meshes : trip.leg.tether, v = 1 - smooth(dt, 1.1 + past, 1.6 + past);
  u.uN.value = tether ? VEILS * v : 0;
  renderer.render(cloudScene, flatCam);
  if (tether && w > 0) {
    const mats = new Set();
    for (const t of tether) t.traverse(o => { o.layers.enable(TETHER_LAYER); if (o.material) mats.add(o.material); });
    for (const m of mats) { m.uniforms.uHaze.value = w; m.blending = THREE.CustomBlending; }
    const bg = scn.background, layers = cam.layers.mask;
    scn.background = null; cam.layers.set(TETHER_LAYER); renderer.shadowMap.autoUpdate = false;
    renderer.clear(false, true, false);
    renderer.render(scn, cam);
    scn.background = bg; cam.layers.mask = layers; renderer.shadowMap.autoUpdate = shadows;
    for (const m of mats) { m.uniforms.uHaze.value = 0; m.blending = THREE.NormalBlending; }
  }
  renderer.autoClear = auto;
}

// ---------- the city stays warm on the ride down ----------

// While the city does not draw, its buffers and textures go cold within seconds, and the first city frame after
// half a minute in space waited 100–250 ms on the GPU while they came back. On the lower leg down, each
// space frame draws a slice of the city into a small target from the camera the handover will use, so every part
// draws once every SWEEP seconds and stays in memory. The slices are the shown parts of the city and every tile
// but the detail ones, which show only within 1.5 km. Each slice also fills the near plane's box cache.
// The slices draw into the map's own scene target at full size, so they use the city frame's pipelines and texture
// detail. The city's next frame draws over it. The first slices hold up a few frames, so a ride through Midway starts
// them WARM seconds before the crawl (passage), where the pod is slow and the view holds still.

const SWEEP = 2, WARM = 1.2;
function wake(leg, h, dt) {
  if (leg.name !== 'lower' || trip.dir > 0 || RV.dry) return;
  let w = trip.wake;
  if (!w) {
    const tiles = new Set(TILES.map(tl => tl.mesh)), far = new Set(TILES.filter(tl => !tl.detail).map(tl => tl.mesh)), hH = leg.heightAt(HANDOVER);
    leg.pose(HANDOVER, hH);
    w = trip.wake = {
      parts: scene.children.filter(o => !o.isLight && (tiles.has(o) ? far.has(o) : o.visible)),
      at: 0, h: hH, pos: leg.cam.position.clone().add(_v.set(CENTRE.x, G() + hH, CENTRE.y)), quat: leg.cam.quaternion.clone(),
    };
    leg.pose(trip.t, h);
  }
  const { parts } = w, n = Math.max(1, Math.ceil(parts.length * dt / SWEEP)), slice = new Set();
  for (let i = 0; i < n; i++) slice.add(parts[(w.at + i) % parts.length]);
  w.at = (w.at + n) % parts.length;
  const kids = scene.children, shown = kids.map(o => o.visible);
  for (const o of kids) o.visible = o.isLight || slice.has(o);
  camera.position.copy(w.pos);
  camera.quaternion.copy(w.quat);
  reach(w.h);
  specks(0);
  camera.near = Math.max(camera.near, NEAR.floor);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  for (const o of slice) NEAR.prime(o);
  renderer.setRenderTarget(cityComposer.renderTarget1);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  kids.forEach((o, i) => { o.visible = shown[i]; });
}

// High over the city the map's camera sees past its usual far plane, and its near plane moves out with the height,
// so the depth buffer keeps its precision. It stops at 20 m: the tether in view lies 25 m or more from the eye, and
// a near plane farther out would cut it. The composer's near hook (render.js) starts from NEAR.floor. The tether stays
// solid past the rider, its marks fade with the speed v (m/s), and from LOOK_T seconds before HANDOVER it takes on the
// look of climb.js's ribbon, which follows there. Above SPECK_H, parts under a pixel stay out. As the cloud deck closes the limit
// rises, and behind the closed deck the city does not draw.

const SPECK_H = 3000, LOOK_T = 3;
function reach(h, v = 0) {
  const far = trip.keep.far + Math.max(0, h) * 1.5;
  NEAR.floor = THREE.MathUtils.clamp((h - 2000) * .003, .4, 20);
  if (camera.far !== far) { camera.far = far; camera.updateProjectionMatrix(); }
  const { k } = deckAt(trip.t);
  specks(h > SPECK_H ? (k < 1 ? 1 + 8 * k ** 4 : 1e9) : 0);
  CENTRE_API.tether?.lift(h, v, 1 - smooth(Math.abs(trip.t - HANDOVER), .3, LOOK_T));
}

// ---------- trips ----------

// trip lasts from leaving the map to coming back. It keeps the map's state (from, keep), the phase, the running
// leg (leg, dir, t), and while riding the route: its legs as [name, dir], the leg it is on (i), where it began
// (origin), where it ends (final) and, from a stop, the explorer's view to return to on cancel (saved).

let trip = null;

// The trip's state, for test scripts.

export const debug = () => ({ S, trip, rideTimes });
const W = new THREE.Vector3(), _v = new THREE.Vector3(), _o = new THREE.Object3D();
const G = () => groundAt(CENTRE.x, CENTRE.y);
const fmt = h => h < 1e4 ? `${Math.round(h).toLocaleString('en-US')} m` : h < 1e6 ? `${(h / 1000).toFixed(1)} km` : `${Math.round(h / 1000).toLocaleString('en-US')} km`;
const ROUTES = {
  'root>midway': [['lower', 1]], 'root>castle': [['lower', 1], ['upper', 1]],
  'midway>castle': [['lower', -1], ['upper', 1]], 'midway>root': [['lower', -1]],
  'castle>midway': [['upper', -1]], 'castle>root': [['upper', -1], ['lower', -1]],
  'root>moon': [['lower', 1], ['upper', 1], ['moon', 1]], 'castle>moon': [['moon', 1]],
  'moon>castle': [['moon', -1]], 'moon>root': [['moon', -1], ['upper', -1], ['lower', -1]],
  'midway>moon': [['lower', -1], ['upper', 1], ['moon', 1]], 'moon>midway': [['moon', -1], ['upper', -1]],
};

// What the guided tour says at each stop (guideAt in engine/onboard.js), and the welcome card's title and text there.

const ORBIT = { turns: true, drag: 'Drag to turn.', mouse: 'Scroll to zoom, right-click-drag to slide along the cable.', touch: 'Pinch to zoom, slide two fingers to move along the cable.' };
const GUIDE = {
  midway: { ...ORBIT, title: 'Welcome to Midway Station', text: 'The station halfway up the Beanstalk. It circles Earth once a day, so it stays above New Angeles. Pick a place or look around.', rides: 'Beanstalk has the rides up to the Castle and the Moon, and down to the Root in New Angeles.' },
  castle: { ...ORBIT, title: 'Welcome to the Castle', text: 'The asteroid at the top of the Beanstalk. Pick a place or look around.', rides: 'Beanstalk has the flight to the Moon and the rides down to Midway Station and the Root in New Angeles.' },
  moon: { title: 'Welcome to Heinlein', text: 'The Moon\'s city, on the Sea of Tranquility. Pick a place or look around.', drag: 'Drag to move.', mouse: 'Scroll to zoom, right-click-drag to turn.', touch: 'Pinch to zoom, twist to turn.', ride: 'Tube-lev takes you on a train ride over the colony and under it.', rides: 'Beanstalk has the trips to the Castle, Midway Station and the Root in New Angeles.' },
};

// A hidden caption turns transparent, so a stale one never fades out over the next trip's first frames.

const show = (ids, on) => { for (const id of ids) { $(id).hidden = !on; if (!on && id === 'bsCap') $(id).style.opacity = 0; } };
const mode = m => {
  document.body.classList.toggle('focus', m === 'ride');
  document.body.classList.toggle('offworld', m === 'ride');
  document.body.classList.toggle('midway', m === 'midway');
  document.body.classList.toggle('castle', m === 'castle');
  document.body.classList.toggle('moon', m === 'moon');
  if (rideTab) rideTab.textContent = m === 'moon' ? 'Tube-lev' : MAGLEV;
  ctx?.search?.(ROWS[m] ?? null, HINTS[m]);
  if (m !== 'ride') arrived();
  ctx?.guide?.(GUIDE[m] ? { ...GUIDE[m], look: S.ex[m].look } : null);
};
const riding = () => trip && (['city', 'space', 'transfer'].includes(trip.phase) || !!S?.ex[trip.phase]?.ride?.on);

// The music the map's player picks in Auto: one theme for every ride on the tether, and each stop's own track. A
// tube-lev ride brings its own (music.key in the Moon's plan.json), and one without a track is silent.

const TUNE = { ride: 'beanstalk-ride', midway: 'midway-station', castle: 'castle-station', moon: 'moon-colony', flight: 'moon-flight' };

// The tube-lev rides at the Moon. The menu and help step aside, as on New Angeles' rides. In review mode the ride takes
// the scrubber, so a paused Beanstalk trip lets the clock run again.

const TUBE_RIDE = {
  cut: f => dissolve(f),
  slow: () => own.slow === true,
  depart: o => S.ex.moon?.depart(o),

  // The hum's top speed is New Angeles' 41.6 m/s.

  sound(v) { const actx = audio(); if (actx) rideSound({ actx, out: actx.destination, speed: v * 41.6, muted: !musicOn() }); },
  hush: stopSound,
  start({ id, name, music }) { if (REVIEW.on) RV.paused = false; document.body.classList.add('focus', 'tubelev'); tune(music?.key ?? `moon-${id}`, name); ctx?.hide(); if ($('helpPanel')) $('helpPanel').hidden = true; $('help')?.setAttribute('aria-expanded', false); },
  stop() { document.body.classList.remove('focus', 'tubelev'); if (trip?.phase === 'moon') tune(TUNE.moon); },
};

function resize() {
  if (!S) return;
  S.composer.setPixelRatio(renderer.getPixelRatio());
  S.composer.setSize(innerWidth, innerHeight);
  for (const leg of Object.values(S.legs)) { leg.cam.aspect = innerWidth / innerHeight; leg.cam.updateProjectionMatrix(); }
  for (const ex of Object.values(S.ex)) ex.resize();
}
addEventListener('resize', resize);
addEventListener('map-quality', resize);

// The Moon's ranges of detail follow the level, also when auto quality steps it down.

addEventListener('map-quality', () => S?.moon?.sight(castleQuality()));

// The rock's bump shadows run at medium quality and up. They are an extra (EXTRAS in render.js): when the Castle
// runs slow, auto quality turns them off before anything else. They count as live from 3 s after the stop opens, so
// the arrival's own hitches do not shed them.

const bumps = {
  shed: false, live: () => trip?.phase === 'castle' && S.now - S.stopAt > 3,
  set: () => S?.castle?.rock.setShadow(QUALITY.level !== 'low' && !bumps.shed),
};
EXTRAS.push(bumps);
addEventListener('map-quality', bumps.set);

// The settings panel's glow scales the trip's bloom, and its Off turns bloom off, as on the map. A leg's soft(), from
// 0 to 1, widens the step at the bloom's threshold.

const glow = bloom => {
  bloom.strength *= QUALITY.glow ?? 1; bloom.enabled = QUALITY.bloom !== false;
  bloom.highPassUniforms.smoothWidth.value = .01 + .8 * (trip?.phase === 'space' && trip.leg.soft?.() || 0);
};

// Leaves the map: the trip takes over its frames and camera, and the full-screen tab shuts.

function begin(prev = null) {
  ctx?.stop();
  ctx?.hide();
  resize();
  trip = {
    dir: 1, t: 0, phase: null, leg: null, route: null, entered: false, fade: Infinity, beat: null,
    from: prev?.from ?? { C: camera.position.clone(), T: controls.target.clone(), Q: camera.quaternion.clone() },
    keep: prev?.keep ?? { near: NEAR.floor, far: camera.far, exposure: renderer.toneMappingExposure, local: renderer.localClippingEnabled },
  };
  OFFWORLD.active = true;
  Object.assign(OFFWORLD, { frame, tick, after });
  controls.enabled = false;
  NEAR.floor = .4;
  labels.domElement.style.display = 'none';
}

// From the Root: the map's camera takes the train into the hall and boards a pod (board.js). prev
// carries the first start's camera and settings when review mode starts the route again.

function start(final, prev = null) {
  begin(prev);
  const lower = S.legs.lower;
  trip.route = { legs: ROUTES[`root>${final}`], i: 0, origin: 'root', final };
  lower.stage();
  lower.glideTo();
  S.near.scene = lower.scene; S.near.camera = lower.cam;
  Object.assign(trip, { leg: lower, dir: 1, t: 0, phase: 'city' });
  lower.hold(true);
  if (S.board) trip.board = S.board.start(1, camera, trip.from);
  mode('ride');
  show(['bsHud', 'bsCap', 'bsBar'], true);
  tune(TUNE.ride);
  started('root', final);
}

// Runs a leg from time t in direction dir, in space.

function startLeg(leg, dir, t) {
  if (leg.name !== 'moon') S.legs.moon?.leave();
  $('bsRate').hidden = leg.name !== 'moon';
  if (!RV.dry) setRate(1);
  Object.assign(trip, { leg, dir, t, phase: 'space', entered: true, beat: null, landed: false, land: null, cut: false, toSpace: false, say: null, status: null, wake: null });
  renderer.localClippingEnabled = trip.keep.local;
  leg.stage(S.now - S.castleEpoch, dir);
  leg.hold(true);
  if (leg.name === 'upper' && dir > 0) S.castleEpoch = S.now;
  S.near.scene = leg.scene; S.near.camera = leg.cam;
  mode('ride');
  show(['bsHud', 'bsCap', 'bsBar'], true);
  tune(TUNE.ride);
}

// From a stop. A ride down a leg with a glide glides from the explorer's camera into the pod; any other start
// dissolves from the explorer into the pod. From Midway toward the Castle the pod boards at Station Down and runs
// up through the core (the passage), as a ride from the Root does.

function depart(final) {
  const origin = trip?.phase, ex = S?.ex[origin];
  if (!ex || trip.sw || origin === final) return;
  const legs = ROUTES[`${origin}>${final}`], [name, dir] = legs[0], leg = S.legs[name];
  if (!leg) return;
  ctx?.hide();
  trip.route = { legs, i: 0, origin, final, saved: ex.save() };
  const t = dir > 0 ? 0 : leg.END;

  // A glide from the visitor's view may span less than the leg's full glide (glideEnd), so the ride starts there.

  // On a phone an open card shifts the view up, and the ride's camera has no shift, so that glide starts with a dissolve.

  if (dir < 0 && leg.glide) {
    const glide = () => { leg.glideTo(ex.cam.position, ex.cam.quaternion); ex.exit(); startLeg(leg, dir, leg.glideEnd?.() ?? t); };
    if (ex.cam.view?.enabled) dissolve(glide); else glide();
  } else dissolve(() => { ex.exit(); startLeg(leg, dir, t); });
  started(origin, final, trip.route.saved);
}

// At a stop. With a pose the explorer takes the camera from the ride; without one it starts at home. saved
// restores a view the visitor left.

function enterStop(stop, pose = null, saved = null) {
  const ex = S.ex[stop];
  unpass(S.now);
  S.legs.moon?.[stop === 'moon' ? 'landed' : 'leave']();
  if (stop === 'castle' && !(trip.leg?.name === 'upper' && trip.dir > 0)) S.castleEpoch = S.now;
  Object.assign(trip, { phase: stop, route: null, leg: null, say: null, status: null, skipWhenReady: false });
  S.stopAt = S.now;
  if (!RV.dry) setRate(1);
  ex.enter(pose?.pos, pose?.quat, pose?.pod);
  if (saved) ex.restore(saved);
  S.near.scene = ex.scene; S.near.camera = ex.cam;
  renderer.localClippingEnabled = true;
  show(['bsHud', 'bsCap', 'bsBar'], false);
  mode(stop);
  tune(TUNE[stop]);
  ctx?.hide();
}

// Off the city phase: the map's pod and frame go.

function leaveCity() {
  if (trip.phase !== 'city') return;
  trip.board?.stop();
  trip.board = null;
  CENTRE_API.pod?.(null);
}

// Back in the city. A ride down that ran to the end is already where the map takes over ('here'). Skipping the
// ride down flies to the start view ('land'). Any other end flies back to where the trip began. Every way
// back shuts the menu and the stop's help, as the map opens.

function finish(how = 'back') {
  const { from, keep } = trip, p = camera.position;
  const inHall = !!trip.board?.low || p.y < G() || p.y < G() + CROWN + 54 && Math.hypot(p.x - CENTRE.x, p.z - CENTRE.y) < 260;
  trip.board?.stop();
  trip.leg?.hold?.(false, S.now);
  unpass(S.now);
  S.legs.moon?.leave();
  S.ex[trip.phase]?.exit();
  trip = null;
  if (!RV.busy) RV.route = null;
  Object.assign(OFFWORLD, { active: false, frame: null, tick: null, after: null });
  CENTRE_API.pod?.(null);
  controls.enabled = true;
  NEAR.floor = keep.near;
  camera.far = keep.far;
  camera.updateProjectionMatrix();
  CENTRE_API.tether?.lift(null);
  specks(0);
  renderer.toneMappingExposure = keep.exposure;
  renderer.localClippingEnabled = keep.local;
  labels.domElement.style.display = '';
  camera.up.set(0, 1, 0);
  mode('');
  tune(null);
  show(['bsHud', 'bsCap', 'bsBar'], false);
  ctx?.hide();
  if ($('helpPanel')) { $('helpPanel').hidden = true; $('help')?.setAttribute('aria-expanded', false); }
  if (how === 'here') return;
  const { C, T } = how === 'land' ? landing() : from;

  // From the Root's hall, or low beside it where a cancelled run leaves the camera, a flight would cross the Root, so the
  // view cuts.

  if (inHall) {
    camera.position.copy(C);
    if (how === 'land') camera.lookAt(T); else camera.quaternion.copy(from.Q);
    controls.target.copy(T);
    return;
  }
  controls.target.copy(camera.position).add(camera.getWorldDirection(_v).multiplyScalar(300));
  flyTo(T, C.distanceTo(T), C.clone().sub(T).normalize(), 1.8);
}

// Ends a ride early. The last picture fades over the map, so no light goes out in one frame.

function toMap(how) {
  dissolve(() => {
    finish(how);
    let t = 0;
    OFFWORLD.tick = dt => { t += dt; };
    OFFWORLD.after = () => { laySnapshot(1 - t / FADE); if (t >= FADE) OFFWORLD.tick = OFFWORLD.after = null; };
  });
}

// Where a ride down ends and a skip lands: the map's start view (setting.js camera). Its target already sits on the
// smooth ground, where the map keeps its orbit target.

const landing = () => ({ C: new THREE.Vector3(...SETTING.camera.position), T: new THREE.Vector3(...SETTING.camera.target) });

// The menu opens shut at every stop. On a phone, upright or sideways, it would cover the stop, so it shuts again when the visitor picks
// a place or a view, as the map's own menu does.

const phone = () => matchMedia('(max-width: 600px), (max-height: 500px)').matches;

// Skip jumps to the route's final stop. The plain ride up to Midway runs to its end, where the glide hands over.
// A skip to the Castle before it is built waits for it.

function skip() {
  const r = trip?.route;
  if (!r || trip.sw) return;
  RV.route = null;
  if (r.final === 'root') return toMap('land');
  if (r.final === 'moon' && !S.ex.moon) { trip.skipWhenReady = true; trip.status = 'Preparing the Moon…'; return; }
  if (r.final === 'castle' && !S.ex.castle) { trip.skipWhenReady = true; trip.status = 'Preparing the Castle…'; return; }
  const leg = trip.leg;
  if (r.final === 'midway' && leg.name === 'lower' && trip.dir > 0) {
    dissolve(() => { leaveCity(); Object.assign(trip, { phase: 'space', entered: true, cut: false, toSpace: false, t: END }); });
    return;
  }
  dissolve(() => { trip.leg?.hold?.(false, S.now); leaveCity(); enterStop(r.final); });
}

// Cancel goes back to where the route began: the map, or the stop's explorer as the visitor left it.

function cancel() {
  const r = trip?.route;
  if (!r || trip.sw) return;
  RV.route = null;
  if (r.origin === 'root') return toMap();
  dissolve(() => { trip.leg?.hold?.(false, S.now); leaveCity(); enterStop(r.origin, null, r.saved); });
}

// The flight to the Moon can run faster.

let rate = 1;
function setRate(k) { rate = k; $('bsRate').textContent = `Speed ${k}×`; }
$('bsRate').onclick = () => setRate(rate >= 4 ? 1 : rate * 2);
$('bsSkip').onclick = skip;
$('bsStop').onclick = cancel;
addEventListener('keydown', e => { if (e.key === 'Escape' && riding()) cancel(); });

// Captions follow the leg's beats, BEATS up and DOWN down. The passage says its own, which holds as its scene
// changes. A new caption waits .3 s of trip time while the old one fades.

function caption(dt) {
  const { t, leg, dir } = trip, list = dir > 0 ? leg.BEATS : leg.DOWN, cap = $('bsCap');
  const i = trip.say ? -2 : dir > 0 ? list.findLastIndex(([bt]) => t >= bt) : list.findLastIndex(([bt]) => t <= bt), key = trip.say ? 'say' : `${leg.name}${dir}:${i}`;
  if (key !== trip.beat) { trip.beat = key; trip.capWait = .3; cap.style.opacity = 0; }
  if (!(trip.capWait > 0) || (trip.capWait -= dt) > 0 || i === -1) return;
  const [, h, p] = trip.say ? [0, ...trip.say] : list[i];
  cap.querySelector('h2').textContent = h; cap.querySelector('p').textContent = p; cap.style.opacity = 1;
}
function hud(h) {
  const said = trip.leg.hud(trip.t, trip.dir, h), { big, small } = typeof said === 'string' ? { big: fmt(h), small: said } : said;
  $('bsAlt').textContent = big;
  $('bsTo').textContent = trip.status ?? small;
}

// ---------- frames ----------

// Every frame starts here. Time moves on while riding, and every phase but the city draws the frame itself.

function frame(dt, now) {
  // In review mode Speed runs the route's own clock faster, so a seek lands on the same frame at any speed.

  if (REVIEW.on) {
    dt = RV.paused ? 0 : RV.dry ? dt : dt * rate;
    RV.t += dt; RV.dt = dt;
    RV.base ??= now - RV.t;
    now = RV.base + RV.t;
  }
  S.now = now;
  if (trip.phase === 'city' && trip.board) { trip.board.s += dt; trip.t = trip.board.t(); }
  else if (trip.phase === 'city' || trip.phase === 'space') {
    trip.t = clamp(trip.t + dt * trip.dir * (REVIEW.on ? 1 : rate), 0, trip.leg.END);

    // The flight waits in the dark for the colony.

    if (trip.leg.name === 'moon') {
      const held = !S.ex.moon && trip.t >= DARK;
      if (held) { trip.t = DARK; trip.status = 'Preparing the Moon…'; }
      else if (!trip.skipWhenReady) trip.status = null;
    }
  }
  trip.fade += dt;
  if (trip.skipWhenReady && S.ex[trip.route?.final]) { trip.skipWhenReady = false; trip.status = null; skip(); }

  // If the Moon fails to build, a ride on its way up ends at the Castle and a flight turns back.

  if (moonFailed && trip.route?.final === 'moon' && !trip.sw) {
    if (trip.leg?.name === 'moon') cancel();
    else Object.assign(trip.route, { final: 'castle', legs: trip.route.legs.slice(0, -1) });
  }
  if (trip.phase === 'arrive') return false;
  if (trip.phase === 'city') {
    const b = trip.board;
    if (b && b.s >= b.END) {
      if (trip.dir < 0) finish('here');
      else { b.stop(); trip.board = null; trip.entered = true; }
    } else if (!b && trip.dir < 0 && (trip.landed || trip.t <= 0)) finish('here');
    return false;
  }
  const { composer, bloom } = S, ex = S.ex[trip.phase];
  if (ex) {
    // The old picture stays until the tunnel round the rider stands, or until another switch, such as an exit. Such a frame
    // says nothing about the explorer's own.

    if (ex.ride?.blind && !RV.dry) { own.last = 0; trip.fade = 0; laySnapshot(1); settle(); return true; }
    if (trip.phase === 'moon') own.frame();
    const view = ex.frame(dt, now);
    renderer.toneMappingExposure = ex.exposure(view);
    glow(ex.bloom?.(bloom) ?? Object.assign(bloom, BLOOM[trip.phase]));
    if (!RV.dry) composer.render(dt);
    laySnapshot(1 - trip.fade / FADE);
    settle();
    return true;
  }
  const r = trip.route, last = r.i === r.legs.length - 1;
  if (trip.phase === 'space' && !trip.sw) {
    const leg = trip.leg, next = r.legs[r.i + 1];

    // The ride up and the flight meet at the Castle, where the visitor changes from the pod to the ferry in a dissolve.

    const change = next && (next[0] === 'moon' ? trip.t >= leg.TOP : leg.name === 'moon' && trip.t <= 0);
    if (leg.name === 'moon') tune(TUNE.flight);
    if (change) {
      if (next[0] === 'moon' && !S.legs.moon) trip.status = 'Preparing the Moon…';
      else dissolve(() => { leg.hold(false, S.now); const to = S.legs[next[0]]; if (!to) return enterStop('castle'); r.i++; to.glideTo(); trip.status = null; startLeg(to, next[1], next[1] > 0 ? 0 : to.TOP); });
    } else if (trip.dir > 0 && !last && leg.name === 'lower' && arrives()) transfer(!trip.docks);
    else if (trip.dir < 0 && !last && leg.name === 'lower' && trip.t <= leg.TOP) { trip.dir = 1; transfer(); }
    else if (trip.dir > 0 && trip.t >= leg.END) {
      const pose = leg.arrival();
      if (pose) { enterStop(leg.top, pose); return frame(0, now); }
      dissolve(() => enterStop(leg.top));
    } else if (trip.dir < 0 && leg.name !== 'lower' && trip.t <= (!last && layered(leg) ? handover(leg, true).t : 0)) {
      if (last) dissolve(() => enterStop(leg.bottom)); else transfer(layered(leg));
    }
  }
  if (trip.phase === 'transfer' && !trip.sw) onward(dt);
  let h;
  if (trip.phase === 'transfer') h = passage(dt, now);
  else {
    h = trip.leg.heightAt(trip.t);
    trip.leg.pose(trip.t, h);
    renderer.toneMappingExposure = trip.leg.update(trip.t, now, h, dt);
    trip.leg.bloom(trip.t, bloom);
  }
  const leg = trip.leg;
  glow(bloom);
  if (!RV.dry) composer.render(dt);
  laySnapshot(1 - trip.fade / FADE);
  cloud(leg.cam, leg.scene);
  caption(dt); hud(h);
  if (trip.phase === 'space' || trip.pass?.warms) wake(leg, h, dt);

  // On the way down, the city takes over below HANDOVER, inside the cloud deck.

  if (leg.name === 'lower' && trip.dir < 0 && trip.t <= HANDOVER && trip.phase === 'space') Object.assign(trip, { phase: 'city', exposure: renderer.toneMappingExposure });
  settle();
  return true;
}

// ---------- the passage through Midway ----------

// A chained route rides on through Midway in the same pod, through the core shaft (station.js), without a stop. Toward
// the Castle the passage takes the pod from the lower leg in Station Down's mouth, at VIN, and brakes it to VMIN at the
// berth. The pod crawls up into the shaft, gathers speed and passes Station Up's berth. At the handover it meets the
// upper leg's climb at the same height and speed, and the upper leg's own acceleration takes over. Toward Earth the
// same runs backwards. The handover is the upper leg's time where the run from the berth takes RUN seconds.
// A ride that boards at Midway starts from rest instead: the pod waits WAIT seconds in Station Down's berth, then runs
// the shaft at a steady acceleration. A ride from the Root does the same when it finds the upper leg unbuilt. It docks
// and waits until that leg is ready. Without the real upper leg the pod eases into Station Up's berth, and
// the stand-in comes in under a dissolve.
// The view keeps the lower leg's turn to the berth and tilts TILT along the shaft while the pod runs fast. For FOLLOW
// seconds round the handover it follows the upper leg's own view, shifted in time, so the view carries on without a step.
// The half above the shaft's middle draws in the upper leg's layers and the half below in the lower leg's scene.
// They swap at the middle, where only the shaft's unlit walls are in view, and the exposure eases between the legs'
// values. While the pod runs, both berths' lanes on its face stay held (lanes 0 and 2, station.js). In Worlds of
// Android the lines end at Midway and passengers change pods there. The passage in one pod, its speeds in m/s, its
// timing and its tilt are INVENTED.

const RUN = 13, WAIT = 2, TILT = 40 * Math.PI / 180, FOLLOW = 3, VIN = 100, VMIN = 14, SURGE = 1.5;
const _pe = new THREE.Euler(0, 0, 0, 'YXZ'), _bl = {}, layered = leg => !!leg && !leg.stub;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// A leg's height and view at time t.

function docked(leg, t) {
  const h = leg.heightAt(t);
  leg.pose(t, h);
  _pe.setFromQuaternion(leg.cam.quaternion, 'YXZ');
  return { h, pitch: _pe.x, yaw: _pe.y };
}

const speedAt = (leg, t) => (leg.heightAt(t + .01) - leg.heightAt(t - .01)) / .02;

// The way into the crawl: the lower leg's time t where it has slowed to VIN, its height h there, the B seconds the
// passage brakes to VMIN from the leg's own deceleration, and the height hB where the crawl begins.

let slow = null;
function crawl() {
  if (slow) return slow;
  const { lower } = S.legs;
  let a = SIGHT, b = DOCKED;
  for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (speedAt(lower, m) > VIN) a = m; else b = m; }
  const h = lower.heightAt(b), v = speedAt(lower, b), B = 3 * (v - VMIN) / ((speedAt(lower, b - .01) - speedAt(lower, b + .01)) / .02);
  return (slow = { t: b, h, v, B, hB: h + (VMIN + (v - VMIN) / 4) * B });
}

// The upper leg's time t where a run up the shaft reaches its height h1 and speed v1 in about RUN seconds, that run's
// length R, and the passage's length T. The run starts at height h0 and speed v0, and its speed grows with the time to
// the power k: from the crawl when the pod rolls through, else from rest in Station Down's berth.

const hand = {};
function handover(up, roll) {
  if (hand[roll]?.up === up) return hand[roll];
  const { lower } = S.legs, c = crawl(), [h0, v0, k, B] = roll ? [c.hB, VMIN, SURGE, c.B] : [lower.heightAt(lower.TOP), 0, 1, 0];
  const run = t => (up.heightAt(t) - h0) / Math.max(1e-9, v0 + (speedAt(up, t) - v0) / (k + 1));
  let a = 0, b = 12;
  for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (run(m) > RUN) a = m; else b = m; }
  const R = run(b);
  return (hand[roll] = { up, t: b, h0, v0, v1: speedAt(up, b), k, B, R, T: B + R });
}

// The pod's height u seconds into the way up: the brake to the crawl, then the run.

function climbed({ h0, v0, v1, k, B, R }, u) {
  if (u < B) { const c = slow; return c.h + VMIN * u + (c.v - VMIN) * B / 4 * (1 - (1 - u / B) ** 4); }
  const w = u - B;
  return h0 + v0 * w + (v1 - v0) * R / (k + 1) * (w / R) ** (k + 1);
}

// Whether a ride up that goes on past Midway is due to leave the lower leg: at the crawl, or once docked if the upper
// leg was not ready there.

function arrives() {
  if (trip.t < crawl().t) return false;
  if (!layered(S.legs.upper)) trip.docks = true;
  return !trip.docks || trip.t >= S.legs.lower.TOP;
}

// roll is true when the pod goes through without a stop. It then starts the frame's overshoot into the passage.

function transfer(roll = false) {
  const r = trip.route, [name, dir] = r.legs[r.i + 1], { lower } = S.legs;
  const h0 = lower.heightAt(lower.TOP), berthUp = HS + S.mw.berths.up.berth;
  if (dir > 0 && !roll) trip.t = lower.TOP;
  trip.pass = { name, dir, roll, s: roll && dir > 0 ? trip.t - crawl().t : 0, fresh: true, h0, berthUp, mid: (h0 + berthUp) / 2, pre: dir > 0 && !roll ? WAIT : 0, law: null, h: trip.leg.heightAt(trip.t), e: renderer.toneMappingExposure };
  setLaw(trip.pass);
  Object.assign(trip, { phase: 'transfer', say: ['Midway Station', dir > 0 ? 'Through the core and on to the Castle.' : 'Through the core and on to the Root.'] });
}

// Sets the passage's height law once the upper leg is known: up to the handover or down from it, or an eased
// run to Station Up's berth for the stand-in. Returns false while the upper leg is still being built.

function setLaw(p) {
  const up = S.legs.upper;
  if (!up) return false;
  if (layered(up)) {
    const run = handover(up, p.roll), { t, T, B } = run;
    Object.assign(p, { T, B, tU: t, law: u => climbed(run, p.dir > 0 ? u : T - u) });
    if (p.dir < 0) p.s = Math.max(0, t - trip.t);
  } else {
    const [from, to] = p.dir > 0 ? [p.h0, p.berthUp] : [p.berthUp, p.h0];
    Object.assign(p, { T: RUN, B: 0, tU: null, law: u => lerp(from, to, smoother(u, 0, RUN)) });
  }
  return true;
}

// Steps the passage and sets up its frame: the leg whose scene draws, the pose, the exposure and the bloom. Returns
// the height. Its first frame keeps the time transfer() gave it, which already counts this frame.

function passage(dt, now) {
  const p = trip.pass, lower = S.legs.lower, upper = S.legs.upper;
  if (p.fresh) p.fresh = false;
  else if (p.law || setLaw(p)) p.s += dt;
  const T = p.T ?? RUN, u = clamp(p.s - p.pre, 0, T), h = p.law ? p.law(u) : p.h0;
  const want = h > p.mid && layered(upper) ? upper : lower;
  if (want !== trip.leg && !trip.sw) {
    const go = () => { want.stage(); want.hold(true, now); S.near.scene = want.scene; S.near.camera = want.cam; trip.leg = want; trip.t = want === lower ? lower.TOP : p.tU ?? 0; };
    if (layered(trip.leg)) go(); else dissolve(go);
  }

  // d is the run's seconds from the handover, and R its length from the crawl or the berth. The view blends from the lower
  // leg's, which turns to the berth as the pod slows, to the upper leg's view at the same distance from the
  // handover, with the tilt along the shaft in between.

  const d = p.dir > 0 ? T - u : u, R = T - (p.B ?? 0), tShift = p.tU == null ? 0 : clamp(p.tU - d, 0, p.tU);
  const w = p.tU == null ? 0 : 1 - smoother(d, FOLLOW, R - 1), along = smooth(d, FOLLOW, FOLLOW + 3) * smooth(R - d, 1, 4);
  const L = docked(lower, p.roll ? Math.min(lower.TOP, crawl().t + T - d) : lower.TOP), U = w > 0 ? docked(upper, tShift) : L;
  const pitch = lerp(lerp(L.pitch, U.pitch, w), p.dir * TILT, along), yaw = L.yaw + wrap(U.yaw - L.yaw) * w;
  const leg = trip.leg;
  p.warms = p.dir < 0 && d > R - WARM;
  leg.pose(trip.t, h);
  leg.cam.quaternion.setFromEuler(_pe.set(pitch, yaw, 0));
  const e = leg.update(trip.t, now, h, dt);
  p.e += (e - p.e) * (1 - Math.exp(-dt / .5));
  renderer.toneMappingExposure = p.e;

  // The shaft draws with the bay's bloom. Near the handover it blends into the upper leg's own.

  Object.assign(S.bloom, BLOOM.bay);
  if (leg === upper && w > 0) {
    upper.bloom(tShift, _bl);
    const k = 1 - smooth(d, 0, FOLLOW);
    for (const key in BLOOM.bay) S.bloom[key] = lerp(BLOOM.bay[key], _bl[key], k);
  }
  S.mw.hold(true, now, 0); S.mw.hold(true, now, 2);
  S.mw.speed(dt > 0 ? (h - p.h) / dt : 0);
  p.h = h;
  const left = p.dir > 0 ? p.berthUp - h : h - p.h0;
  if (!trip.skipWhenReady) {
    trip.status = !p.law ? 'Preparing the Castle…'
      : p.dir < 0 ? (left >= 1 ? `Station Down in ${fmt(left)}` : p.roll ? lower.hud(lower.TOP, -1, h) : 'Docked at Midway Station Down')
      : u <= 0 && !p.roll ? 'Docked at Midway Station Down' : left > 1 ? `Station Up in ${fmt(left)}` : upper.hud(p.tU ?? 0, 1, h);
  }
  return h;
}

// Once the run and any wait are done, the next leg rides on, a frame on as the run would have: going up from the
// handover and going down from the crawl, both at the run's speed. A pod that docked at Station Down leaves its berth from rest.

function onward(dt) {
  const p = trip.pass, r = trip.route, next = S.legs[p.name];
  if (!p.law || !next || p.s + dt < p.T + (p.roll ? 0 : WAIT)) return;
  const over = p.s + dt - p.pre - p.T, t = p.dir < 0 ? (p.roll ? crawl().t - over : next.TOP) : p.tU != null ? p.tU + over : 0;
  const go = () => { unpass(S.now); r.i++; startLeg(next, p.dir, t); };
  if (trip.leg === next) go(); else dissolve(() => { trip.leg.hold(false, S.now); go(); });
}

// Lets go of the passage's lanes and stills the shaft.

function unpass(now) {
  if (!trip?.pass) return;
  S.mw.hold(false, now, 0); S.mw.hold(false, now, 2);
  S.mw.speed(0);
  trip.pass = null;
}

// The city phase: the map has done its own camera work, and the trip sets the camera. In the hall board.js
// gives the pose, and in the pod outside it the climb does. The orbit target lies on what the camera looks at, so
// the map's fog fits the view, and on the way down it moves onto the start view's target as the camera leaves the Root.

function tick(dt) {
  if (trip?.phase !== 'city') return;
  if (REVIEW.on) dt = RV.dt;
  const { up } = S, t = trip.t, h = up.heightAt(t);
  reach(h, (up.heightAt(t + .01) - up.heightAt(t - .01)) * 50);

  // On the way down the exposure eases from space's to the map's inside the cloud deck.

  const { exposure } = trip.keep;
  renderer.toneMappingExposure = lerp(exposure, trip.exposure ?? exposure, 1 - smooth(HANDOVER - t, 0, 1.4));

  // Through the hall the run owns the camera. Going down it starts TAIL seconds above the join.

  if (S.board && trip.dir < 0 && !trip.board && t <= S.board.tJ + TAIL) {
    trip.board = S.board.start(-1, camera, landing());
    trip.board.s = S.board.tJ + TAIL - t;
  }
  if (trip.board) {
    const b = trip.board, p = b.pose(camera);
    if (trip.dir > 0) controls.target.lerpVectors(trip.from.T, aimGround(), smooth(b.s, 0, 1.6));
    else if (b.s < b.D.TERM) controls.target.copy(aimGround());

    // Out on the train the target is near, so the map draws its street-level range. It moves out as the camera rises.

    else controls.target.copy(camera.position).add(camera.getWorldDirection(_v).multiplyScalar(300)).lerp(b.land.T, smooth(b.s, b.D.CITY + .8, b.END));
    CENTRE_API.pod?.(p.h, 1e-4);
    caption(dt); hud(p.eye);
    return;
  }
  W.set(CENTRE.x, G() + h, CENTRE.y);
  let inPod = trip.entered;
  if (trip.dir < 0 && !S.board) inPod = land(t, h);
  else if (trip.entered || trip.dir < 0) {
    up.pose(Math.max(t, ENTER), h);
    camera.position.copy(up.cam.position).add(W);
    camera.quaternion.copy(up.cam.quaternion);
    controls.target.copy(aimGround());
  } else {
    const fly = smooth(t, 0, FLY), hop = Math.sin(fly * Math.PI) * Math.min(300, trip.from.C.distanceTo(W) * .2);
    up.outside(smooth(t, FLY, ENTER), _o);
    _o.position.add(W);
    camera.position.lerpVectors(trip.from.C, _o.position, fly).y += hop;
    camera.quaternion.slerpQuaternions(trip.from.Q, _o.quaternion, smooth(t, 0, FLY * .8));
    controls.target.copy(W).add(_v.set(0, -18, 10));
  }
  // Inside, the map's pod shrinks to nothing. It keeps its place, so the other climbers stay off the ribbon.

  CENTRE_API.pod?.(h, inPod ? 1e-4 : 1);
  caption(dt); hud(trip.dir < 0 ? camera.position.y - G() : h);
  if (trip.dir > 0 && !trip.entered && t >= ENTER) trip.cut = true;
  if (trip.dir > 0 && t >= HANDOVER) trip.toSpace = true;
}

// Without the hall, the camera eases on the way down from the pod's eye onto the start view over the stretch from
// HANDOVER to S.landT, and turns from the pod's heading onto the view's. The pod goes on to the dock alone. Returns
// whether the eye is still in the pod.

const _e = new THREE.Euler(0, 0, 0, 'YXZ');
function land(t, h) {
  const { up } = S, w = smoother(HANDOVER - t, 0, HANDOVER - S.landT), L = trip.land ??= landing();
  up.pose(t, h);
  _v.copy(up.cam.position).add(W);
  camera.position.lerpVectors(_v, L.C, w);
  _e.setFromQuaternion(up.cam.quaternion, 'YXZ');
  const d = L.T.clone().sub(L.C), yaw = Math.atan2(-d.x, -d.z), pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
  const dy = Math.atan2(Math.sin(yaw - _e.y), Math.cos(yaw - _e.y));
  camera.quaternion.setFromEuler(_e.set(THREE.MathUtils.lerp(_e.x, pitch, w), _e.y + dy * w, 0, 'YXZ'));
  controls.target.lerpVectors(aimGround(), L.T, w);
  if (w >= 1) trip.landed = true;
  return camera.position.distanceTo(_v) < 4;
}
const _a = new THREE.Vector3(), aimGround = () => _a.set(CENTRE.x + AIM.x, groundAt(CENTRE.x + AIM.x, CENTRE.y + AIM.z), CENTRE.y + AIM.z);

// After the map has drawn a city frame. A fading snapshot and the cloud deck lie over it, and a pending switch copies
// the picture with both. Boarding swaps outside for inside under a dissolve. On the way up past HANDOVER space takes
// over, inside the deck.

function after() {
  if (trip?.phase !== 'city') return settle();
  if (trip.cut && !trip.sw) {
    trip.cut = false;
    grab();
    trip.entered = !trip.entered; trip.fade = 0;
    return;
  }
  if (trip.toSpace && !trip.sw) {
    trip.toSpace = false;
    leaveCity();
    trip.phase = 'space';
  }
  laySnapshot(1 - trip.fade / FADE);
  cloud(camera, scene);
  settle();
}

// ---------- review scrubbing ----------
// In review mode (REVIEW.on, paths.js) the trip runs on its own clock RV.t, the seconds since the route started, and every frame's now
// is RV.base + RV.t. Pause holds the clock, so the frame stands still. A seek runs the trip's own frames without
// drawing (dry) until the clock reaches the spot, so the hall, the climbs, the Midway passage, the dissolves and
// the docking glides land exactly where a live ride would be. A seek back starts the route again from its first
// frame, with the camera and settings it started with. Outside review mode nothing here runs.

const RV = { route: null, t: 0, base: null, dt: 0, paused: false, dry: false, busy: false, len: 0, ticks: [] };
const PLACE = { root: 'the Root', midway: 'Midway', castle: 'the Castle', moon: 'the Moon' }, STEP = 1 / 30;
const atStop = () => !trip.route && !trip.sw && !!S.ex[trip.phase];
const segment = () => trip.board ? 'The Root' : trip.phase === 'transfer' ? 'Midway passage' : trip.phase === 'city' ? 'Over the city'
  : trip.phase === 'space' ? ({ lower: 'Lower climb', upper: 'Upper climb' })[trip.leg.name] ?? trip.leg.chapter(trip.t, trip.dir) : STOPS[trip.phase] ?? '';

// A route starts: keep what restarts it, then measure its length and stops in one dry run.

function started(origin, final, saved = null) {
  if (!REVIEW.on || RV.busy) return;
  RV.route = { origin, final, saved, from: trip.from, keep: trip.keep, base: S.now ?? 0, hangar: S.legs.moon?.hangar() };
  S.legs.moon?.pin(RV.route.hangar);
  Object.assign(RV, { t: 0, base: RV.route.base, paused: false });
  measure();
}

function step(dt) {
  const paused = RV.paused;
  RV.paused = false;
  if (!frame(dt, 0) && trip) { tick(dt); after(); }
  RV.paused = paused;
}

// Runs dry to time T, or to the route's end: a stop, the map, or a Castle still being built.

function run(T, seen) {
  for (let n = 0; trip && RV.t < T - 1e-6 && n < 60000; n++) {
    if (atStop() || trip.status?.startsWith('Preparing')) break;
    step(Math.min(STEP, T - RV.t));
    seen?.();
  }
}

function restart(r) {
  if (trip) {
    trip.board?.stop();
    trip.board = null;
    trip.leg?.hold?.(false, S.now);
    unpass(S.now);
    S.ex[trip.phase]?.exit();
    CENTRE_API.pod?.(null);
    trip.sw = null;
  }
  RV.t = 0; RV.base = r.base;
  if (r.origin === 'root') start(r.final, r);
  else {
    if (!trip) begin(r);
    enterStop(r.origin, null, r.saved);
    S.legs.moon?.pin(r.hangar);
    depart(r.final);
  }
}

function dry(fn) {
  const r = RV.route;
  Object.assign(RV, { busy: true, dry: true });
  try { fn(r); } finally { Object.assign(RV, { busy: false, dry: false, route: r }); }
}

function measure() {
  dry(r => {
    const ticks = [], cap = $('bsCap').querySelector('h2');
    let seg = '', said = cap.textContent;
    run(Infinity, () => {
      if (!trip) return;
      const g = segment(), c = cap.textContent;
      if (g !== seg) { seg = g; ticks.push({ t: RV.t, name: g }); }
      if (c && c !== said) { said = c; ticks.push({ t: RV.t, name: c, minor: true }); }
    });
    RV.len = RV.t;
    RV.ticks = ticks;
    restart(r);
  });
}

PATHS.trip = {
  kind: 'trip',
  live: () => REVIEW.on && !!RV.route && !!trip && !PATHS.tubelev?.live(),
  name: () => `${PLACE[RV.route.origin]} → ${PLACE[RV.route.final]}`,
  sub: () => trip.route ? $('bsTo').textContent : STOPS[trip.phase] ?? '',
  len: () => RV.len,
  at: () => Math.min(RV.t, RV.len),
  paused: () => RV.paused,
  pause(on) { RV.paused = on; },
  seek(T) {
    dry(r => {
      if (T < RV.t - 1e-6 || !trip) restart(r);
      run(Math.min(T, RV.len));
    });
    if (trip?.leg?.name !== 'moon') setRate(1);
    RV.paused = true;
  },
  ticks: () => RV.ticks,
  stop: () => (trip?.route ? cancel() : finish()),
  link: () => ({ trip: `${RV.route.origin}>${RV.route.final}`, at: +PATHS.trip.at().toFixed(2) }),
  async start(q) {
    const [origin, final] = (q.get('trip') ?? '').split('>');
    if (!ROUTES[`${origin}>${final}`]) throw new Error(`no Beanstalk route ${q.get('trip')}`);
    while (!building) await new Promise(done => setTimeout(done, 100));
    await building;
    if (origin === 'castle' || final === 'castle') await S.castleReady;
    if (origin === 'moon' || final === 'moon') await S.moonReady;

    // A visitor who set off while the stations loaded keeps that trip. Only review mode's clock can set a trip to a second,
    // so a link with &at= turns that clock on.

    const held = REVIEW.on;
    if (trip && !held) return;
    REVIEW.on ||= q.has('at');
    if (origin === 'root') start(final);
    else { if (!trip) begin(); enterStop(origin); depart(final); }
    if (REVIEW.on) { PATHS.trip.seek(+q.get('at') || 0); RV.paused = held; }
  },
};
