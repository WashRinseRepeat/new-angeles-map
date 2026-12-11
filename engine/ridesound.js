// Ride sound: a hum that follows the train's speed, and an announcement on arrival at a station ANNOUNCE lists.
// ride.js calls rideSound once per frame while riding.

import { STANDALONE } from './core.js';

export const RIDE_AUDIO = STANDALONE ? 'audio/ride/' : location.pathname.includes('/spikes/') ? '/static/podcasts/ride/' : '../podcasts/ride/';

// VMAX is the trains' top speed in ride.js. ANNOUNCE maps a station to its arrival clip in the ride audio folder.
// It is empty for now. The Beanstalk's clip, beanstalk-announce.mp3, stays in that folder.

const ANNOUNCE = {}, VMAX = 41.6;

// SOUND holds the current target gains, the last announcement, whether it plays and the live nodes, so the checks
// can read them.

export const SOUND = { hum: 0, announced: null, speaking: false, nodes: null };

// Clips decode once per page. The ride's nodes build on its first frame and stop when it ends.

const clips = new Map();
const clip = (actx, file) => {
  if (!clips.has(file)) clips.set(file, fetch(RIDE_AUDIO + file).then(r => r.arrayBuffer()).then(b => actx.decodeAudioData(b)).then(b => clips.set(file, b)).catch(() => null));
  const c = clips.get(file);
  return c instanceof AudioBuffer ? c : null;
};

let nodes = null;
function build(actx, out) {
  for (const file of Object.values(ANNOUNCE)) clip(actx, file);
  const noise = actx.createBuffer(1, actx.sampleRate * 2, actx.sampleRate), d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = actx.createBufferSource();
  src.buffer = noise; src.loop = true;
  const hum = actx.createGain(), low = actx.createBiquadFilter();
  hum.gain.value = 0;
  low.type = 'lowpass';
  const osc = [1, 2, 3].map(k => {
    const o = actx.createOscillator();
    o.type = 'sine'; o.k = k;
    o.connect(low);
    o.start();
    return o;
  });
  src.connect(low).connect(hum);
  src.start();
  hum.connect(out);
  nodes = SOUND.nodes = { out, hum, low, osc, src, voice: null };
}

function hush() {
  if (!nodes?.voice) return;
  nodes.voice.onended = null;
  nodes.voice.stop();
  nodes.voice = null;
  SOUND.speaking = false;
}

// The hum is a deep sine, 27 Hz at a crawl and 46 Hz at top speed, with two overtones that small speakers can
// play, and noise, all through a dark low-pass. Its pitch, filter and gain rise with speed, and it is silent while
// the train stands. Muting fades it out in .1 s and stops the announcement, and unmuting does not restart it.

export function rideSound({ actx, out, speed, arrive, muted }) {
  if (!nodes) build(actx, out);
  const v = Math.min(1, speed / VMAX), t = actx.currentTime;
  SOUND.hum = muted ? 0 : .055 * v;
  nodes.hum.gain.setTargetAtTime(SOUND.hum, t, muted ? .03 : .15);
  for (const o of nodes.osc) o.frequency.setTargetAtTime((27 + 19 * v) * o.k, t, .2);
  nodes.low.frequency.setTargetAtTime(100 + 160 * v, t, .2);
  if (muted) hush();
  if (arrive && ANNOUNCE[arrive]) {
    SOUND.announced = arrive;
    const buf = clip(actx, ANNOUNCE[arrive]);
    if (!muted && buf) {
      hush();
      const src = actx.createBufferSource();
      src.buffer = buf;
      src.connect(nodes.out);
      src.onended = () => { if (nodes?.voice === src) { nodes.voice = null; SOUND.speaking = false; } };
      src.start();
      nodes.voice = src;
      SOUND.speaking = true;
    }
  }
}

// Leaving the train stops every sound and frees the nodes. The next ride builds new ones.

export function stopSound() {
  if (!nodes) return;
  hush();
  for (const n of [...nodes.osc, nodes.src]) n.stop();
  nodes.hum.disconnect();
  nodes = SOUND.nodes = null;
  SOUND.hum = 0;
}
