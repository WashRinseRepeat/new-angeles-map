// Easing, blending and seeded randomness. Nothing here touches the page, so a worker can import it (core.js
// re-exports it for the rest of the engine).

export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// smoother eases like smooth, and its curvature also starts and ends at zero.

export const smoother = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * t * (t * (6 * t - 15) + 10); };
export const lerp = (a, b, t) => a + (b - a) * t;

// Each lot gets its own seed from its position, so one lot never shifts another.

export function hash(a, b) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return (h ^ (h >>> 13)) >>> 0;
}

// skip draws n numbers and drops them, so taking a part out of a build leaves the parts after it unchanged.

export const skip = (r, n) => { while (n-- > 0) r(); };

export function rng(seed) {
  let s = seed || 1;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
