// The timetable of the Root's pods, lifts, gangways and hatches. Every time is in seconds of the map's clock and every
// height is a climber's clamp above the Root's ground. A pod's middle hangs 17.85 m below its clamp. The hall (interior.js)
// and the outside climbers (beanstalk.js) read the same functions, so a pod that leaves the crown is the one that left the
// gate. The times are INVENTED.
//
// Up, on the south face, one pod every PERIOD seconds. It rises from the galleries below the well at -24 s, takes on
// helium-3 and cargo at SERVICE, stands at the gate from -6 s and leaves at 0. Down, on the north face, half a period
// behind. It brakes to the gate at 0, sinks to the decks at 4 s, unloads and leaves through the floor by 15 s.

import { CROWN } from '../root-shape.js';

export const PERIOD = 15, GATE = 63, SERVICE = 27, LOW = -26;

// The slow start (choice 8A) takes SLOW seconds from the gate to JOIN meters, where the climb's speed is SPEED m/s. A pod
// gathers speed to FAST, eases to RINGS m/s before the sky ring, so the rider can see its lobby, and speeds up from LEAVE
// seconds on. Each step of the speed is [start, seconds, change]. SLOW follows from the distance. Past the join a pod gains
// 60 m/s². TOP is where the outside climbers fade into the sky.

export const JOIN = CROWN + 106, SPEED = 131.4, TOP = 9600;
const FAST = 54, RINGS = 30, LEAVE = 8.6, STEPS = [[0, 6, FAST], [6, LEAVE - 6, RINGS - FAST]];
const gain = x => x <= 0 ? 0 : x < 1 ? x ** 3 - x ** 4 / 2 : x - .5;
const eased = t => GATE + STEPS.reduce((y, [a, w, dv]) => y + dv * w * gain((t - a) / w), 0);
const RUSH = (JOIN - eased(LEAVE)) / (RINGS + (SPEED - RINGS) / 3);
export const SLOW = LEAVE + RUSH;
export const climb = t => t <= 0 ? GATE : t < SLOW ? eased(t) + (SPEED - RINGS) * RUSH / 3 * Math.max(0, (t - LEAVE) / RUSH) ** 3 : JOIN + SPEED * (t - SLOW) + 30 * (t - SLOW) ** 2;
export const TRIP = SLOW + (Math.sqrt(SPEED ** 2 + 120 * (TOP - JOIN)) - SPEED) / 60;

const mod = (a, n) => ((a % n) + n) % n;
const ease = (t, a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a, b, k) => a + (b - a) * k;

export const up = s => s < -20 ? mix(LOW, SERVICE, ease(s, -24, -20)) : s < 0 ? mix(SERVICE, GATE, ease(s, -10, -6)) : climb(s);
export const down = s => s < 0 ? climb(-s) : s < 11 ? mix(GATE, SERVICE, ease(s, 4, 8)) : mix(SERVICE, LOW, ease(s, 11, 15));

// The hall's pods as [height, face, scale], where face is 1 on the south side. A pod shrinks to nothing between 3 and 4 km.

const SLOTS = 4;
export function pods(t) {
  const out = [];
  for (let k = 0; k < SLOTS; k++) {
    const a = mod(t + 24 - k * PERIOD, SLOTS * PERIOD) - 24, b = mod(t - PERIOD / 2 + 30 - k * PERIOD, SLOTS * PERIOD) - 30;
    for (const [y, face, on] of [[up(a), 1, true], [down(b), -1, b < PERIOD]]) { const s = Math.min(1, (4000 - y) / 1000); if (on && s > 0) out.push([y, face, s]); }
  }
  return out;
}

// The outside climbers leave every OUTSIDE seconds each way, and every third one is a pod of the hall. FLEET of them take
// turns. Each is a height, or null while it waits.

export const OUTSIDE = PERIOD / 3, FLEET = Math.ceil(TRIP / OUTSIDE);
export function outside(t, k, up) {
  const s = mod(t - k * OUTSIDE - (up ? 0 : PERIOD / 2), FLEET * OUTSIDE), y = climb(up ? s : FLEET * OUTSIDE - s);
  return y < TOP ? y : null;
}

// bridge is how far a gangway reaches to its pod and hatch how far the well's floor stands open, 0 to 1.

const phase = (t, face) => mod(t - (face > 0 ? 0 : PERIOD / 2), PERIOD);
export const bridge = (t, face) => { const p = phase(t, face); return face > 0 ? ease(p, 9.1, 10.3) - ease(p, 13.6, 14.8) : ease(p, .1, 1.1) - ease(p, 2.9, 3.9); };
export const hatch = (t, face) => { const p = phase(t, face); return face > 0 ? ease(p, 5, 6.1) - ease(p, 10, 11.2) : ease(p, 10.1, 11.2) - ease(p, 14, 15); };

// A lift takes 12 s between the loops' platforms and the visitor floor and waits 6 s at each end. It is 0 below and 1 above.

export const lift = (t, k) => { const p = mod(t + k * 9, 36); return ease(p, 6, 18) - ease(p, 24, 36); };
