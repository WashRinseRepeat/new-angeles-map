// The tube-lev ride's timetable: the speed at each point of the loop. The ride (ride.js) and the planner
// (tools/heinlein) share it, so it needs neither three.js nor the page. INVENTED.

const { abs, max, min, sqrt } = Math, clamp = (v, a, b) => min(b, max(a, v)), lerp = (a, b, k) => a + (b - a) * k;

// The speed at each point of the loop, in m/s, and the clock that follows from it. OPEN and TUNNEL are the cruising
// speeds. SIDE is the pull a rider feels in a bend, which caps the speed there, and PUSH the pull of speeding up and
// braking, both in m/s². SIGHT is the speed past a sight, over SPAN meters each way. The car passes a hint's window in
// GLIMPSE seconds, within SLOW's limits.

export const OPEN = 95, TUNNEL = 80, SIDE = 14, PUSH = 7, SIGHT = 66, SPAN = 170, GLIMPSE = 5.5, SLOW = [11, 42];

// windows are the hints' openings as { s, len }. grid is the step in meters.

export function timetable(path, windows, grid = 4) {
  const n = Math.round(path.len / grid), ds = path.len / n, at = i => ((i % n) + n) % n, gap = (a, b) => { const d = abs(a - b) % path.len; return min(d, path.len - d); };
  const Q = Array.from({ length: n }, (_, i) => path.sample(i * ds)), dirs = Q.map(q => q.dir), R = max(1, Math.round(24 / ds)), W = max(1, Math.round(16 / ds));
  let v = dirs.map((_, i) => {
    const s = i * ds, a = dirs[at(i - R)], b = dirs[at(i + R)], turn = Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1));
    let c = min(Q[i].under ? TUNNEL : OPEN, sqrt(SIDE * 2 * R * ds / max(turn, 1e-6)));
    for (const q of path.sights) if (gap(q.s, s) < SPAN) c = min(c, SIGHT);
    for (const w of windows) if (gap(w.s, s) < w.len / 2 + 12) c = min(c, clamp(w.len / GLIMPSE, ...SLOW));
    return c;
  });

  // The limits hold after braking and speeding up. Two running means then round off the starts and ends of both.

  for (let i = 1; i < 2 * n; i++) v[at(i)] = min(v[at(i)], sqrt(v[at(i - 1)] ** 2 + 2 * PUSH * ds));
  for (let i = 2 * n; i > 0; i--) v[at(i)] = min(v[at(i)], sqrt(v[at(i + 1)] ** 2 + 2 * PUSH * ds));
  for (let pass = 0; pass < 2; pass++) { const u = v; v = u.map((_, i) => { let t = 0; for (let k = -W; k <= W; k++) t += u[at(i + k)]; return t / (2 * W + 1); }); }

  const T = [0];
  for (let i = 0; i < n; i++) T.push(T[i] + 2 * ds / (v[i] + v[at(i + 1)]));
  const total = T[n], wrap = (a, m) => ((a % m) + m) % m;
  return {
    total,
    speed(s) { const p = wrap(s, path.len) / ds, i = Math.floor(p); return lerp(v[at(i)], v[at(i + 1)], p - i); },
    time(s) { const p = wrap(s, path.len) / ds, i = min(n - 1, Math.floor(p)), a = v[i], b = v[at(i + 1)], d = (p - i) * ds; return T[i] + 2 * d / (a + sqrt(a * a + (b * b - a * a) * d / ds)); },

    // Within a step the car speeds up evenly, so its speed has no corners either.

    place(t) {
      t = wrap(t, total);
      let a = 0, b = n;
      while (b - a > 1) { const m = (a + b) >> 1; if (T[m] <= t) a = m; else b = m; }
      const u = t - T[a], g = (v[at(a + 1)] - v[a]) / (T[a + 1] - T[a]);
      return a * ds + v[a] * u + g * u * u / 2;
    },
  };
}
