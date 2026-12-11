// Flight paths for the traffic district's movers, built once and read by arc length with no allocation.
//
//   hop(THREE, rock, A, B, opts)   over the rock: lift off A along its up, cruise over the ground and any tall site
//                                  on the way, set down on B. A and B: { p, n } (rest point and up, castle meters).
//                                  opts: cruise height, lift, ramp, via (castle points to pass over), keep
//                                  ([{ d: unit Vector3, ang: radians, top: meters over the ground }])
//   line(THREE, rock, pts, ups)    a free path through the castle points pts, with up vectors ups at each one
//
// Both return { length, at(s, pos, quat), clear }: at() writes the point and orientation at arc length s. clear is
// the least height over the rock along the path, after the first and last 160 m. A mover's +x is forward, +y up.

const STEP = 8;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function sampled(THREE, rock, pts, upAt, fwdHint) {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const length = curve.getLength(), n = Math.max(2, Math.ceil(length / STEP) + 1);
  const P = new Float32Array(n * 3), Q = new Float32Array(n * 4), pos = new THREE.Vector3(), tan = new THREE.Vector3();
  const up = new THREE.Vector3(), fwd = new THREE.Vector3(), side = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion();
  const d = new THREE.Vector3();
  let clear = Infinity;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), s = u * length;
    curve.getPointAt(u, pos);
    curve.getTangentAt(u, tan);
    upAt(s, length, pos, up);
    fwd.copy(tan).addScaledVector(up, -tan.dot(up));
    if (fwd.lengthSq() < .04) fwd.copy(fwdHint).addScaledVector(up, -fwdHint.dot(up));
    fwd.normalize();
    side.crossVectors(fwd, up).normalize();
    up.crossVectors(side, fwd);
    q.setFromRotationMatrix(m.makeBasis(fwd, up, side));
    if (i && Q[(i - 1) * 4] * q.x + Q[(i - 1) * 4 + 1] * q.y + Q[(i - 1) * 4 + 2] * q.z + Q[(i - 1) * 4 + 3] * q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
    P.set([pos.x, pos.y, pos.z], i * 3);
    Q.set([q.x, q.y, q.z, q.w], i * 4);
    if (s > 160 && s < length - 160) clear = Math.min(clear, pos.length() - rock.radius(d.copy(pos).normalize()));
  }
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  return {
    length, clear,
    at(s, out, quat) {
      const f = Math.min(n - 1.0001, Math.max(0, s / length * (n - 1))), i = f | 0, k = f - i;
      out.set(P[i * 3] + (P[i * 3 + 3] - P[i * 3]) * k, P[i * 3 + 1] + (P[i * 3 + 4] - P[i * 3 + 1]) * k, P[i * 3 + 2] + (P[i * 3 + 5] - P[i * 3 + 2]) * k);
      if (quat) quat.slerpQuaternions(qa.fromArray(Q, i * 4), qb.fromArray(Q, i * 4 + 4), k);
      return out;
    },
  };
}

export function hop(THREE, rock, A, B, { cruise = 360, lift = 80, ramp = 650, via = [], keep = [], near = 320 } = {}) {
  const a1 = A.p.clone().addScaledVector(A.n, lift), b1 = B.p.clone().addScaledVector(B.n, lift);
  const chain = [a1, ...via, b1].map(p => p.clone().normalize());

  // Ground directions about every 25 m of arc, with the ground radius and the tops of the sites the path crosses.

  const dirs = [];
  for (let k = 0; k < chain.length - 1; k++) {
    const a = chain[k], b = chain[k + 1], ang = a.angleTo(b), steps = Math.max(1, Math.ceil(ang * 2400 / 25));
    for (let i = k ? 1 : 0; i <= steps; i++) {
      const t = i / steps, s0 = Math.sin((1 - t) * ang), s1 = Math.sin(t * ang), sn = Math.sin(ang) || 1;
      dirs.push(ang < 1e-4 ? a.clone() : a.clone().multiplyScalar(s0 / sn).addScaledVector(b, s1 / sn).normalize());
    }
  }
  const N = dirs.length, arc = new Float32Array(N), g = new Float32Array(N), hi = new Float32Array(N), raw = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    arc[i] = i ? arc[i - 1] + dirs[i].angleTo(dirs[i - 1]) * 2400 : 0;
    raw[i] = rock.radius(dirs[i]);
  }
  const L = arc[N - 1];
  for (let i = 0; i < N; i++) {
    g[i] = raw[i];
    if (arc[i] > near && arc[i] < L - near) for (const o of keep) if (dirs[i].angleTo(o.d) < o.ang) g[i] = Math.max(g[i], rock.radius(o.d) + o.top);
  }
  for (let i = 0; i < N; i++) { let m = 0; for (let k = Math.max(0, i - 8); k <= Math.min(N - 1, i + 8); k++) m = Math.max(m, g[k]); hi[i] = m; }

  // Cruise radius: smoothed ground plus the cruise height, eased into the lift points at both ends.

  const ra = a1.length(), rb = b1.length(), r = (L > 1 ? Math.min(ramp, L / 2.2) : 1), pts = [A.p.clone()];
  for (let k = 1; k < 4; k++) pts.push(A.p.clone().addScaledVector(A.n, lift * k / 4));
  const every = Math.max(1, Math.round(N / Math.max(2, L / 160)));
  for (let i = 0; i < N - 1; i += every) {
    let s = 0, c = 0;
    for (let k = Math.max(0, i - 6); k <= Math.min(N - 1, i + 6); k++) { s += hi[k]; c++; }
    const w = smooth(0, r, arc[i]) * smooth(0, r, L - arc[i]), end = arc[i] < L / 2 ? ra : rb;
    pts.push(dirs[i].clone().multiplyScalar(Math.max(end + (s / c + cruise - end) * w, hi[i] + 90 * smooth(0, 160, Math.min(arc[i], L - arc[i])))));
  }
  pts[4] = a1.clone();
  pts.push(b1.clone());
  for (let k = 3; k > 0; k--) pts.push(B.p.clone().addScaledVector(B.n, lift * k / 4));
  pts.push(B.p.clone());

  // Up follows each pad's up near the ground and the radial direction in cruise.

  const radial = new THREE.Vector3(), hint = b1.clone().sub(a1).normalize();
  const upAt = (s, len, p, out) => {
    radial.copy(p).normalize();
    const wa = 1 - smooth(lift * .6, lift * 2.5, s), wb = 1 - smooth(lift * .6, lift * 2.5, len - s);
    return out.copy(radial).multiplyScalar(1 - wa - wb + wa * wb).addScaledVector(A.n, wa * (1 - wb)).addScaledVector(B.n, wb * (1 - wa)).normalize();
  };
  return sampled(THREE, rock, pts, upAt, hint);
}

export function line(THREE, rock, pts, ups) {
  const marks = [0];
  for (let i = 1; i < pts.length; i++) marks.push(marks[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const total = marks[marks.length - 1], hint = pts[pts.length - 1].clone().sub(pts[0]).normalize();
  const upAt = (s, len, p, out) => {
    const f = s / len * total;
    let i = 0;
    while (i < marks.length - 2 && marks[i + 1] < f) i++;
    const k = smooth(0, 1, (f - marks[i]) / Math.max(1e-6, marks[i + 1] - marks[i]));
    return out.copy(ups[i]).lerp(ups[i + 1], k).normalize();
  };
  return sampled(THREE, rock, pts, upAt, hint);
}
