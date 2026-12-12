// The space scene's pure computations, with no DOM and no three.js, so space.worker.js can run them off the main
// thread and space.js can run them where it has no worker.

const D = Math.PI / 180;

// A point on the Moon's near side at east longitude lon and latitude lat, in the disc's frame (see space.js).

export const onDisc = (lon, lat) => [Math.cos(lat * D) * Math.sin(lon * D), Math.sin(lat * D), Math.cos(lat * D) * Math.cos(lon * D)];

// The near side's seas as caps that merge into one shape: east longitude, north latitude, radius in degrees of arc,
// sRGB albedo and a blue shift. Shapes and tones follow the real near side, simplified.

const SEAS = [
  [-16, 33, 16, .37, .02], [-28, 38, 6, .37, .02], [-31.5, 44, 4, .38, .02], // Imbrium, Sinus Iridum
  [-57, 18, 12, .36, .04], [-62, 32, 9, .36, .04], [-52, 42, 7, .37, .03], [-46, 52, 5, .38, .03], [-48, 5, 10, .36, .04],
  [-62, -2, 7, .36, .04], [-40, 18, 8, .37, .04], [-35, -6, 6, .37, .03], [-68, 12, 7, .36, .03], [-72, 25, 6, .37, .03],
  [-40, 31, 7, .37, .03], [-45, 12, 8, .36, .04], [-38, -1, 6, .37, .03], [-55, 30, 7, .36, .04], // Procellarum
  [-30, 8, 6.5, .41, .02], [-23, -10, 5, .39, .02], [-8.8, 10.9, 3.5, .4, .02], // Insularum, Cognitum, Aestuum
  [-15, -20, 8.5, .38, .02], [-22, -14, 5.5, .38, .02], [-9, -24, 5, .39, .02], [-28.2, -32, 3, .41, .01], // Nubium, Epidemiarum
  [-39.6, -24.4, 6, .36, .03], // Humorum
  [17.5, 28, 10, .4, -.02], [29, 38, 4, .43, -.01], [27, 45, 2.5, .41, 0], // Serenitatis, Somniorum, Mortis
  [31, 9, 8.5, .34, .05], [24, 4, 5.5, .34, .05], [37, 4, 6, .35, .05], [27, 14, 4.5, .35, .04], [41, 13, 4, .36, .04],
  [22, -3, 3.5, .36, .03], // Tranquillitatis, Sinus Asperitatis
  [59, 17, 8, .36, 0], [61, 16, 7, .36, 0], // Crisium
  [51, -5, 6.5, .38, .02], [50, -13, 5.5, .38, .02], [54, 2, 4, .39, .02], [46, -2, 3.5, .38, .02], // Fecunditatis
  [35, -15, 5, .38, .01], [3.6, 13.3, 4, .38, .01], [1.7, 2.4, 3, .44, 0], // Nectaris, Vaporum, Sinus Medii
  [65.1, 1.1, 2, .39, 0], [68.4, 6.8, 2.5, .39, 0], [86.5, 13.3, 3.5, .38, 0], [87.5, -1.3, 4, .38, 0], [83, -42, 4, .4, 0],
  [-68.6, -5.2, 2.6, .29, .01], [-74.6, -3.3, 2, .33, 0], [-9.4, 51.6, 1.6, .3, 0], [-92, -19, 4.5, .38, .01], // Grimaldi, Riccioli, Plato, Orientale
  ...Array.from({ length: 15 }, (_, i) => [-42 + i * 6, 55 + Math.sin(i * .5) * 1.5 + (i > 9 ? 2 : 0), i > 11 ? 3 : 3.6, .38, .01]), // Frigoris
];

// Highland islands cut back into the seas: the Aristarchus plateau, the Carpathians and the Apennines' foot.

const ISLES = [[-50, 26, 3], [-24, 15.5, 2], [-3, 19, 2.5]];

// A seeded 3D value noise on the unit sphere, for the seas' edges and the highlands' mottle.

const hash3 = (x, y, z) => {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(z, 0x9e3779b1);
  h = Math.imul(h ^ h >>> 15, 0x85ebca6b); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
};
function noise3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  let u = x - X, v = y - Y, w = z - Z;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const a = hash3(X, Y, Z), b = hash3(X + 1, Y, Z), c = hash3(X, Y + 1, Z), d = hash3(X + 1, Y + 1, Z);
  const e = hash3(X, Y, Z + 1), f = hash3(X + 1, Y, Z + 1), g = hash3(X, Y + 1, Z + 1), h = hash3(X + 1, Y + 1, Z + 1);
  const ab = a + (b - a) * u, cd = c + (d - c) * u, ef = e + (f - e) * u, gh = g + (h - g) * u;
  const lo = ab + (cd - ab) * v, hi = ef + (gh - ef) * v;
  return lo + (hi - lo) * w;
}
function fbm(x, y, z, f, n) {
  let s = 0, a = .5, t = 0;
  for (let k = 0; k < n; k++, a *= .5, f *= 2.03) { s += a * noise3(x * f + 17, y * f + 31, z * f + 5); t += a; }
  return s / t;
}

// THREE.MathUtils.smoothstep, copied so the texels come out the same.

function smoothstep(x, min, max) {
  if (x <= min) return 0;
  if (x >= max) return 1;
  x = (x - min) / (max - min);
  return x * x * (3 - 2 * x);
}

// The Moon's texels at S px: RGBA bytes and each texel's share of sea. rays comes from space.js, which draws its
// random numbers.

export function moonTexels(rays, S) {
  const seas = SEAS.map(([lon, lat, r, v, b]) => [...onDisc(lon, lat), Math.cos(r * D + .12), r * D, v, b]);
  const isles = ISLES.map(([lon, lat, r]) => [...onDisc(lon, lat), r * D]);
  const px = new Uint8ClampedArray(S * S * 4), sea = new Float32Array(S * S);
  const smin = (a, b, k) => { const h = Math.max(0, Math.min(1, .5 + .5 * (b - a) / k)); return b + (a - b) * h - k * h * (1 - h); };
  const texel = (i, j) => {
    const o = (j * S + i) * 4, x = (i + .5) / S * 2 - 1, y = 1 - (j + .5) / S * 2, rr = x * x + y * y;
    px[o + 3] = 255;
    if (rr > 1.02) { px[o] = px[o + 1] = px[o + 2] = 140; return; }
    const z = Math.sqrt(Math.max(0, 1 - rr));

    // The highlands are pale and mottled, and brighter in the cratered south.

    const n1 = fbm(x, y, z, 5, 2), n2 = fbm(x, y, z, 22, 2), n3 = noise3(x * 90, y * 90, z * 90);
    const high = .63 + (n2 - .5) * .2 + (n3 - .5) * .07 + Math.max(0, -y - .3) * .06;

    // The seas are a smooth union of the caps, and noise breaks their edges. The tone leans to the cap the texel lies
    // deepest in. A faint darker margin rings each sea.

    let sd = 1, wt = 0, tone = 0, blue = 0;
    for (const [cx, cy, cz, cosR, r, sv, sb] of seas) {
      const cd = x * cx + y * cy + z * cz;
      if (cd < cosR) continue;
      const d = Math.sqrt(Math.max(0, 2 - 2 * cd)) - r, w = Math.exp(-Math.max(d, -.15) / .04);
      sd = smin(sd, d, .05); wt += w; tone += sv * w; blue += sb * w;
    }
    for (const [cx, cy, cz, r] of isles) sd = -smin(-sd, Math.sqrt(Math.max(0, 2 - 2 * (x * cx + y * cy + z * cz))) - r, .02);
    sd += (n1 - .5) * .14 + (n2 - .5) * .04 + (n3 - .5) * .015;
    const m = 1 - smoothstep(sd, -.03, .03), edge = (1 - smoothstep(sd, 0, .07)) * .3;
    sea[j * S + i] = m;
    tone = wt > 0 ? tone / wt : .38; blue = wt > 0 ? blue / wt * m : 0;
    let v = high - .08 * edge * (1 - m);
    v += (tone + (n1 - .5) * .1 + (n2 - .5) * .06 - v) * m;

    // A ray crater is a bright spot in a dark collar, with thin streaks along great circles beyond the collar.

    let ray = 0;
    for (const q of rays) {
      const cd = x * q.c[0] + y * q.c[1] + z * q.c[2];
      if (cd < q.cosL) continue;
      const d = Math.acos(Math.min(1, cd)), u = d / q.r0;
      const th = Math.atan2(x * q.nn[0] + y * q.nn[1] + z * q.nn[2], x * q.e[0] + y * q.e[1] + z * q.e[2]);
      let sum = Math.exp(-u * u) * 2.2 - Math.exp(-((u - 2.2) ** 2)) * .25, out = smoothstep(u, 2, 4);
      for (const [a, len, w, f] of q.list) {
        if (d > len) continue;
        let da = th - a;
        da -= Math.round(da / (2 * Math.PI)) * 2 * Math.PI;
        if (Math.abs(da) > 1) continue;
        const perp = Math.sin(d) * Math.sin(da), wide = w * (.5 + d / len);
        sum += Math.exp(-(perp * perp) / (wide * wide)) * (1 - d / len) ** 1.2 * f * out * (.4 + 1.2 * n2);
      }
      ray += sum * q.k;
    }
    v = Math.max(0, v + ray * (1 - v * .5));
    px[o] = 255 * Math.min(1, v * (1.03 - blue * .6));
    px[o + 1] = 255 * Math.min(1, v);
    px[o + 2] = 255 * Math.min(1, v * (.98 + blue));
  };

  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) texel(i, j);
  return { px, sea };
}

// Box blur of radius r over a w by h image of four channels, in channels from k0 to k1 only: a running sum along
// rows, then along columns. The other channels stay 0.

function boxBlur(a, w, h, r, k0 = 0, k1 = 3) {
  const pass = (src, dst, n, m, step, line) => {
    for (let o = 0; o < m; o++) for (let k = k0; k <= k1; k++) {
      const base = o * line * 4 + k, st = step * 4;
      let s = 0, c = 0;
      for (let i = 0; i < Math.min(n, r); i++) { s += src[base + i * st]; c++; }
      for (let i = 0; i < n; i++) {
        if (i + r < n) { s += src[base + (i + r) * st]; c++; }
        if (i - r > 0) { s -= src[base + (i - r - 1) * st]; c--; }
        dst[base + i * st] = s / c;
      }
    }
  };
  const t = new Float32Array(a.length), out = new Float32Array(a.length);
  pass(a, t, w, h, 1, w);
  pass(t, out, h, w, w, 1);
  return out;
}

// The city render's lights alone: its fine detail over a 16 px blur, without the render's sea and clouds, and with
// warm and cream suburb roofs dimmed. Mipmaps then average the lights at every height, so the city keeps its glow
// from orbit while its suburbs stay faint. The values are a quarter of the light, so they fit in a byte. A black
// pixel skips the last power, which leaves it 0 anyway. px is the render's RGBA bytes, rewritten in place.

const LIN = Float64Array.from({ length: 256 }, (_, v) => (v / 255) ** 2.2);
export function cityLightsData(px, w, h) {
  const n = w * h, lin = new Float32Array(n * 4);
  for (let j = 0; j < n * 4; j += 4) {
    lin[j] = LIN[px[j]]; lin[j + 1] = LIN[px[j + 1]]; lin[j + 2] = LIN[px[j + 2]];
    lin[j + 3] = .3 * lin[j] + .55 * lin[j + 1] + .15 * lin[j + 2];
  }
  const fine = boxBlur(lin, w, h, 8, 0, 2), wide = boxBlur(lin, w, h, 12, 3, 3);
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let j = 0; j < n * 4; j += 4) {
    const r = lin[j], b = lin[j + 2];
    const h0 = Math.max(lin[j] - fine[j] * .85, 0) * 1.6, h1 = Math.max(lin[j + 1] - fine[j + 1] * .85, 0) * 1.6, h2 = Math.max(lin[j + 2] - fine[j + 2] * .85, 0) * 1.6;
    const sea = sm(.02, .06, b - r) * (1 - sm(.22, .4, lin[j + 3])), cloud = sm(.08, .2, wide[j + 3]), roof = 1 - .92 * sm(.03, .12, r - b);
    const k = sm(.02, .3, .3 * h0 + .55 * h1 + .15 * h2) * (1 - sea) * (1 - cloud) * roof / 4;
    px[j] = k ? 255 * Math.min(1, h0 * k) ** (1 / 2.2) : 0;
    px[j + 1] = k ? 255 * Math.min(1, h1 * k) ** (1 / 2.2) : 0;
    px[j + 2] = k ? 255 * Math.min(1, h2 * k) ** (1 / 2.2) : 0;
    px[j + 3] = 255;
  }
  return px;
}
