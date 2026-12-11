// The rock's height cube: one radius per direction, stored on six square grids. Each face is warped by a tangent, so
// its cells keep nearly equal size from the middle of a face to its corners. The main thread and the worker share
// this file.

export const Q = Math.PI / 4;

// Face axes as [n, e1, e2] with e1 × e2 = n, so a face's triangles wind outward.

export const FACES = [
  [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
];

// The face a direction falls on, and its warped coordinates u, v in [-1, 1], written to out as [face, u, v].

export function toFace(x, y, z, out) {
  const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
  let f, a, b;
  if (ax >= ay && ax >= az) { if (x > 0) { f = 0; a = y / x; b = z / x; } else { f = 1; a = -z / x; b = -y / x; } }
  else if (ay >= az) { if (y > 0) { f = 2; a = z / y; b = x / y; } else { f = 3; a = -x / y; b = -z / y; } }
  else if (z > 0) { f = 4; a = x / z; b = y / z; } else { f = 5; a = -y / z; b = -x / z; }
  out[0] = f; out[1] = Math.atan(a) / Q; out[2] = Math.atan(b) / Q;
  return out;
}

// The unit direction of a face point, written to out. u and v may run a little past ±1, onto the neighbor face.

export function toDir(f, u, v, out) {
  const [n, e1, e2] = FACES[f], a = Math.tan(u * Q), b = Math.tan(v * Q), k = 1 / Math.sqrt(1 + a * a + b * b);
  out[0] = (n[0] + a * e1[0] + b * e2[0]) * k;
  out[1] = (n[1] + a * e1[1] + b * e2[1]) * k;
  out[2] = (n[2] + a * e1[2] + b * e2[2]) * k;
  return out;
}

// A cube of fields over the six grids. n is cells per face side, so a face holds (n + 1)² samples and neighbors
// share their edge samples. sample() reads any field bilinearly along a direction.

export function cube(n) {
  const m = n + 1, size = m * m, t = [0, 0, 0];
  return {
    n, m, size,
    sample(data, x, y, z) {
      toFace(x, y, z, t);
      const fu = Math.min(n - 1e-6, Math.max(0, (t[1] + 1) * .5 * n)), fv = Math.min(n - 1e-6, Math.max(0, (t[2] + 1) * .5 * n));
      const i = fu | 0, j = fv | 0, a = fu - i, b = fv - j, k = t[0] * size + j * m + i;
      return (data[k] * (1 - a) + data[k + 1] * a) * (1 - b) + (data[k + m] * (1 - a) + data[k + m + 1] * a) * b;
    },
  };
}
