// The Moon's colony as a stop: the ground (ground.js), the colony on it (colony.js) and the light they share. The
// flight (flight.js) and the explorer (explorer.js) both draw this group. Meters: x east, y up, z south, origin as in
// layout.js.
//
// moon() builds what the flight needs before it sees the colony: the ground's heights and Starport Kaguya. The ground's
// shadows and shades bake on beside it and the places. finish() builds the rest and waits for them, and the Moon must not
// show before it ends.
//
// Two light modes, switchable live: 'sun' (the low sunrise) and 'earth' (lunar night under a nearly full Earth, lit by
// the colony's own lamps). relight() bakes the ground's shadows again for the new key light.

import * as THREE from 'three';
import { NIGHT_SUN, SUN, bake, cutaway, earthKey, land, lightUniforms, meshHeight, shadowMap } from './ground.js';
import { colony } from './colony.js';
import { DOME, floored } from './floor.js';
import { SITES } from './layout.js';

const D = Math.PI / 180, _c = new THREE.Color();

// Each mode's key light on the dust (land), on the buildings (directional and hemisphere lights) and its night share.
// The starting values for 'earth' are INVENTED and tuned by eye.

const LOOK = {
  sun: { land: [2.75, 2.58, 2.32], fill: [.1045, .1615, .266], amb: [.03, .029, .03], bounce: [.8, .7, .58], key: [0xfff1e2, 7.4], sky: [0x4a6694, 0x4a433c, .5], night: 0 },
  earth: { land: [.13, .165, .23], fill: [0, 0, 0], amb: [.008, .01, .015], bounce: [0, 0, 0], key: [0xc4d8ff, 2.4], sky: [0x95a8cc, 0x2a2c30, 1.3], night: 1 },
};

// What a person tunes by eye, per mode: value, min, max, step, label. setTune() applies a value. The explorer and
// the end of the flight read exposure and bloom.

const PITS = { value: 0, min: 0, max: 4, step: 1, label: 'Craters from a texture', info: 'How many of the four sizes of small craters come from a repeating texture. Higher is faster and changes the pattern of the craters.' };
const TUNE = {
  sun: {
    key: { value: 1.2, min: .3, max: 2, step: .05, label: 'Sunlight' },
    exposure: { value: .8, min: .4, max: 2.5, step: .05, label: 'Exposure' },
    pools: { value: 1, min: 0, max: 4, step: .1, label: 'Lamp pools' },
    win: { value: 1.2, min: 0, max: 3, step: .05, label: 'Windows' },
    glass: { value: 1.5, min: 0, max: 3, step: .05, label: 'Glass glow' },
    bloom: { value: .6, min: 0, max: 1.5, step: .05, label: 'Bloom' },
    pits: { ...PITS, value: 4 },
  },
  earth: {
    key: { value: 1, min: .2, max: 3, step: .05, label: 'Earthlight' },
    alt: { value: 40, min: 12, max: 80, step: 1, label: 'Earthlight altitude (°)' },
    exposure: { value: 1.15, min: .4, max: 3, step: .05, label: 'Exposure' },
    pools: { value: 1.4, min: 0, max: 5, step: .1, label: 'Lamp pools' },
    win: { value: 1.1, min: 0, max: 3, step: .05, label: 'Windows' },
    glass: { value: 1.3, min: 0, max: 3, step: .05, label: 'Glass glow' },
    bloom: { value: .35, min: 0, max: 1.5, step: .05, label: 'Bloom' },
    pits: { ...PITS },
  },
};

// The bloom's spread and threshold per mode. At night the many small lamps need a higher threshold to stay crisp.

const BLOOM = { sun: { radius: .5, threshold: .72 }, earth: { radius: .35, threshold: .95 } };

export async function moon(renderer, { quality = 'high', only = null, light: mode = 'sun', rest = () => {} } = {}) {
  const low = quality === 'low' || quality === 'medium', group = new THREE.Group(), size = low ? 1024 : 2048;
  const tunes = structuredClone(TUNE), keyOf = m => (m === 'earth' ? earthKey(tunes.earth.alt.value) : SUN);
  group.name = 'moon';
  let baked = await bake(renderer, { size, key: keyOf(mode), wait: rest });
  await rest();
  const shadow = shadowMap({ size: low ? 2048 : 4096, key: keyOf(mode) }), light = lightUniforms(baked, shadow);

  // An empty first draw gives the map its depth texture, so the warm-up draws can read it.

  shadow.render(renderer, new THREE.Group());
  const detail = low ? .6 : 1, cut = cutaway(), at = floored(meshHeight(baked.at, detail), () => SITES), hub = SITES.lunacent;
  light.uDome = { value: new THREE.Vector4(hub.x, hub.z, DOME, at(hub.x, hub.z)) };
  const town = await colony({ at, light, quality, only, cut, rest });

  // A coarse stand-in with the ground's own shaders, which take the longest to compile. The caller can warm them early.

  let ground = await land(baked, light, { detail: .05, cut, rest });
  group.add(ground, town.group);

  // The key light, scaled for the flight's dawn: on the ground, and on the buildings and the ferry.

  const dawn = { ground: 1, town: 1, held: false, shared: false };
  function keyLight() {
    const L = LOOK[mode], k = tunes[mode].key.value;
    light.uKeyCol.value.set(...L.land).multiplyScalar(k * dawn.ground);
    light.uFillCol.value.set(...L.fill).multiplyScalar(dawn.ground);
    light.uFillAmb.value.set(...L.amb).multiplyScalar(dawn.ground);
    light.uBounce.value.set(...L.bounce).multiplyScalar(dawn.ground);
    town.sun.color.setHex(L.key[0]);
    town.sun.intensity = L.key[1] * k * dawn.town;
    town.sky.color.setHex(L.sky[0]);
    town.sky.groundColor.setHex(L.sky[1]);
    town.sky.intensity = L.sky[2] * dawn.town;
    dawn.shared = false;
  }

  // Sets the uniforms and lights of the current mode from its look and tune.

  function apply() {
    const L = LOOK[mode], T = tunes[mode], key = keyOf(mode);
    light.uSun.value.copy(key);
    keyLight();
    light.uNight.value = L.night;
    light.uPoolK.value = T.pools.value;
    light.uWin.value = T.win.value;
    light.uGlass.value = T.glass.value;
    ground.userData.pitBake(renderer, T.pits.value);
    town.sun.position.copy(key).multiplyScalar(1e4);
  }
  apply();

  // Builds the other places, the ground's mesh, the lamp pools and the buildings' shadow map. each(object, true) may draw
  // a finished place early or a few places later, so its buffers reach the graphics card one by one. each() draws the rest.

  async function finish(rest = () => {}, each = () => {}) {
    await town.fill(rest, b => b && each(b.group, true));
    await rest();
    const coarse = ground;
    group.remove(coarse);
    ground = await land(baked, light, { detail, holes: town.holes, cut, rest });
    group.add(ground);
    await each(ground, true);
    coarse.geometry.dispose();
    coarse.material.forEach(m => m.dispose());
    await rest();
    light.uPools.value = town.pools(renderer);
    apply();
    await each();
    town.whole();
    shadow.render(renderer, town.group);
    await baked.done;
  }

  // Bakes the ground's shadows and the buildings' shadow map for the current key light.

  async function rebake() {
    const old = baked, key = keyOf(mode);
    baked = await bake(renderer, { size, key, back: false });
    await baked.done;
    baked.at = old.at;
    ground.userData.rebake(baked);
    light.uHC.value = baked.levels[2].height.texture;
    light.uHD.value = baked.levels[3].height.texture;
    old.dispose();
    shadow.aim(key);
    apply();
    town.whole();
    shadow.render(renderer, town.group);
  }
  let queue, done;
  const whole = new Promise(ok => { done = ok; });
  queue = whole;

  return {
    group, get ground() { return ground; }, town, at,
    finish: (...a) => finish(...a).then(done),

    // The underground of the rides, after finish(). See halls() in colony.js.

    halls: (...a) => town.halls(...a),

    // The ranges of detail for another quality level (SIGHT in colony.js).

    sight: level => town.sight(level),
    port: town.port, places: town.places, uniforms: light,

    // True while the ride is underground and the surface is hidden. The caller hides the sky then.

    get inside() { return town.inside; },

    get baked() { return baked; },

    // The explorer's bounds: how far its pivot may stray from the origin, and the camera's farthest distance.

    reach: 13500, maxDistance: 56000,

    // The current light mode, the sun the sky should draw (below the horizon at night), and the tunable values.

    get light() { return mode; },
    get sun() { return mode === 'earth' ? NIGHT_SUN : SUN; },
    get tune() { return tunes[mode]; },
    get bloom() { return { strength: tunes[mode].bloom.value, ...BLOOM[mode] }; },

    // Dims the key light, 0 to 1, for one frame, so the flight calls this before each update. An update without it
    // has the full light.

    dawn(ground, onTown) {
      dawn.held = true;
      if (ground === dawn.ground && onTown === dawn.town) return;
      dawn.ground = ground; dawn.town = onTown;
      keyLight();
    },

    // Adds another sun and sky to the colony's for one frame. The flight's lights shine the same way as the colony's, so
    // the sum looks the same as both, and every material keeps one shader for one sun and one sky. The next update()
    // takes them out again.

    share(sun, sky) {
      if (dawn.shared) keyLight();
      const add = (to, from, c) => to[c].multiplyScalar(to.intensity).add(_c.copy(from[c]).multiplyScalar(from.intensity));
      add(town.sun, sun, 'color'); add(town.sky, sky, 'color'); add(town.sky, sky, 'groundColor');
      town.sun.intensity = town.sky.intensity = 1;
      dawn.shared = true;
    },

    // Switches the light mode. Resolves once the ground and the shadows are baked again.

    relight(next) {
      queue = queue.then(async () => {
        if (next === mode) return;
        mode = next;
        await rebake();
      });
      return queue;
    },

    // The tunable values of any mode. setTune sets one, of the current mode unless on names another. The
    // Earthlight's altitude bakes the shadows again; the promise resolves when it is done.

    tunes,
    setTune(key, value, on = mode) {
      const t = tunes[on][key], v = t && THREE.MathUtils.clamp(+value, t.min, t.max);
      if (!t || v === t.value) return Promise.resolve();
      t.value = v;
      if (on !== mode) return Promise.resolve();
      if (key === 'alt') { queue = queue.then(rebake); return queue; }
      apply();
      return Promise.resolve();
    },

    // The home view: low over Starport Kaguya's crater, along the lines of light to Lunacent, with the whole
    // Earth between its peak and the menu bar. On a narrow screen it stands farther back, so the port's domes fit the width. out takes the camera's place and turn.

    homeView: aspect => (aspect < .8 ? { tx: 2100, tz: -1500, dist: 7400 * THREE.MathUtils.clamp(.46 / aspect, .85, 1.1), az: -3 * D, pol: 84.4 * D } : { tx: 2100, tz: -750, dist: 5200, az: -5 * D, pol: 82.3 * D }),
    home(aspect, out) {
      const h = this.homeView(aspect), t = new THREE.Vector3(h.tx, 60, h.tz);
      out.pos.set(Math.sin(h.pol) * Math.sin(h.az), Math.cos(h.pol), Math.sin(h.pol) * Math.cos(h.az)).multiplyScalar(h.dist).add(t);
      out.quat.setFromRotationMatrix(new THREE.Matrix4().lookAt(out.pos, t, new THREE.Vector3(0, 1, 0)));
      return out;
    },
    update(now, dt, cam) {
      if (!dawn.held) this.dawn(1, 1);
      dawn.held = false;
      if (dawn.shared) keyLight();
      town.update(now, dt, cam);
      ground.visible = !town.inside;
    },
  };
}
