// Draws the city growing while the page loads (rise.js), on a canvas of its own. The page's thread is busy then, so
// this runs in a worker, and in plain WebGL2 so it starts at once. rise.bin holds the shapes (gen/bake-rise.mjs).
//
// It starts black. Letters build the Beanstalk's Root from the ground up, and its stalk shoots out of the top. From then
// on one thing comes down and everything else goes up. A pulse runs down the stalk, hits the ground and spreads as a
// ring that draws the streets. Behind the ring letters climb out of the ground at each site
// and put the building together, from the ground up. Pulses keep coming, and each ring lights the streets and the walls
// it passes. When the map is ready the last pulse comes down and its ring is the front: behind it this canvas is clear
// and shows the finished map. Each block the front reaches opens from the ground up. The open part cuts a hole in the
// picture, so the real building shows in its place.

// timeline turns the pack's times (TIMES in rise.js, all in seconds) and the moment the map got ready into the moments
// of the animation. root, stalk and first are when the Root, the stalk and the first pulse start, ring is when the first
// pulse lands, build when the first buildings start and stands when the camera has arrived. The last pulse starts at
// final and its ring, the front, at reveal. A pulse still in the air when the map gets ready becomes the last one. From
// here on every frame depends on its time alone, so the animation can jump, pause and run again (risetune.js).

const EDGE = Math.log(1 + 9000 / 2200), END = Math.log(1 + 11200 / 2200);
function timeline(T, readyAt) {
  const root = T.black, stalk = root + T.root + T.rest, ring = stalk + T.stalk + T.land, first = ring - T.fall, leave = ring + T.leave, stands = leave + T.flight, gap = Math.max(T.gap, T.fall);
  const go = Math.max(readyAt, stands, first), last = first + Math.floor((go - first) / gap) * gap, final = go === Infinity ? Infinity : go - last <= T.fall ? last : go;
  return { black: 0, root, stalk, first, ring, build: ring + T.wait, leave, stands, final, reveal: final + T.fall, end: final + T.fall + T.reveal, gap, go };
}

const GLSL = `#version 300 es
precision highp float;
uniform mat4 uVP; uniform vec3 uEye, uAge; uniform vec2 uRoot, uPx; uniform float uT, uFront, uDrop, uDpr, uPxm;

// The timeline: when the Root, the stalk and the first ring start, how long the Root, the stalk and one building take,
// how long a ring and the building work take to the city's edge, and the pause between the two.

uniform float uRootAt, uStalkAt, uRingAt, uRootFor, uStalkFor, uBuildFor, uRing, uSpread, uWait;
const vec3 SKY = vec3(.008, .022, .060), HAZE = vec3(.012, .046, .092), CYAN = vec3(.34, .88, 1.), PALE = vec3(.86, .98, 1.);
float h1(float p) { p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float haze(vec3 w) { return .88 * smoothstep(1800., 9500., distance(w, uEye)); }

// reach is the time a ring takes to a distance. It speeds up as it goes, because far ground covers little of the
// picture. The first ring draws the streets, and born is when a building starts behind it.

float reach(float d) { return uRing * log(1. + d / 2200.); }
float drawn(float d) { return uT - uRingAt - reach(d); }
float born(float d) { return uRingAt + uWait + uSpread * log(1. + d / 2200.); }

// The light a ring leaves behind at distance d. On a wall it climbs, so up is the height in metres.

float lit(float d, float up) {
  vec3 k = uAge - reach(d) - up / 520.;
  return dot(step(0., k) * exp(-k * 4.2), vec3(1.)) * exp(-d / 7000.);
}

// A made-up character on a 3 by 5 grid. Rows 0, 2 and 4 hold bars, rows 1 and 3 hold uprights.

float glyph(vec2 f, float id) {
  vec2 g = floor(f * vec2(4., 6.));
  if (g.x > 2. || g.y > 4.) return 0.;
  bool bar = mod(g.y, 2.) < .5;
  return step(bar ? .40 : .46, h2(vec2(bar ? 5. : g.x, g.y) + id * 91.7));
}

// Characters that run along a wall. p is a place on it and cell a character's size, both in metres, and px is the
// metres a pixel covers. Each column climbs at its own speed, or falls where way is -1. x is the light of the tail, y
// that of its first character. Characters under about 5 pixels turn into their average.

vec2 code(vec2 p, vec2 cell, float seed, float px, float way) {
  vec2 q = p / cell, i = floor(q);
  float r = h2(vec2(i.x, seed)), n = 7. + floor(r * 10.), v = fract(uT * (.28 + .7 * fract(r * 7.)) - way * i.y / n + r * 13.);
  float id = h2(i + seed) + floor(uT * 6. * fract(r * 31.) + h2(i.yx + 3.) * 9.) * .37;
  float ink = mix(.42, glyph(fract(q), id), smoothstep(4., 6.5, cell.y / px));
  return ink * vec2(exp(-v * 3.4), step(v, 1. / n));
}
`;

// A column of climbing letters, for the letters and sprout passes. vD holds its number, the row of its head, how much
// haze lies over it and its strength.

const INK = `
in vec2 vQ; flat in vec4 vD; out vec4 o;
void main() {
  float i = floor(vQ.y), n = vD.y - i, ink = glyph(vec2(vQ.x, fract(vQ.y)), h2(vec2(i, vD.x)) + floor(uT * 9. + i * .7) * .31);
  o = vec4(mix(CYAN, PALE, step(n, .5)) * ink * exp(-n * .17) * (.42 + .75 * step(n, .5)) * vD.w * (1. - vD.z), 0.);
}`;

const PASS = {

  // The sky and the bare ground with its survey grid. A pixel clears once the front has passed the ground it shows.
  // The sky and the far ground fade over the second half of the run.

  back: [`
out vec2 vS;
void main() { vS = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(vS, .9999, 1.); }`, `
in vec2 vS; uniform mat4 uIV; out vec4 o;
void main() {
  vec4 q = uIV * vec4(vS, 1., 1.);
  vec3 r = normalize(q.xyz / q.w - uEye);
  float t = r.y < -.001 ? -uEye.y / r.y : 1e6;
  vec2 g = uEye.xz + r.xz * t;
  float d = min(distance(g, uRoot), 11000.), land = 1. - smoothstep(3000., 14000., t), on = drawn(d), lift = smoothstep(0., 2.5, uT - uRingAt);
  vec3 c = mix(SKY * .6, HAZE, (exp(-abs(r.y + .02) * 11.) * (1. - land) + land * .5 * smoothstep(3500., 9500., t)) * (.25 + .75 * lift));
  vec2 l = abs(fract(g / 240. + .5) - .5) * 240. / max(fwidth(g), vec2(.01));
  c += CYAN * land * exp(-t / 5200.) * max(1. - min(l.x, l.y), 0.) * step(0., on) * (.09 + .5 * exp(-max(on, 0.) * 3.));
  c = c * smoothstep(uRootAt, uRingAt, uT) + CYAN * land * (.10 * exp(-d / 190.) * smoothstep(uRootAt, uRootAt + uRootFor, uT) + .05 * lit(d, 0.));

  // The rings, and the flash where a pulse meets the ground.

  for (int i = 0; i < 3; i++) if (uAge[i] >= 0.) {
    float R = 2200. * (exp(uAge[i] / uRing) - 1.);
    c += CYAN * land * (exp(-abs(d - R) / (14. + R * .012)) * exp(-R / 6500.) * .95 + exp(-d / 230.) * exp(-uAge[i] * 5.) * 1.2);
  }
  float sky = 1. - smoothstep(3800., 10400., uFront);
  float a = uFront < 0. ? 1. : smoothstep(uFront - 160., uFront, d) * mix(1., sky, smoothstep(5000., 11000., d));
  vec3 ring = uFront < 0. ? vec3(0.) : CYAN * land * exp(-abs(d - uFront + 60.) / (24. + uFront * .012)) * mix(.25, 1., sky);
  o = vec4(c * a + ring, a);
}`],

  // Streets are lines a few pixels wide that add their light. The first ring draws them, and each later one lights them.
  // The whole part of kind says how big a street is.

  street: [`
layout(location = 0) in vec4 a; layout(location = 1) in float kind; out vec3 vW; flat out float vK;
void main() {
  int i = gl_VertexID % 6; vec2 c = vec2(i == 1 || i == 2 || i == 4 ? 1. : 0., i == 2 || i == 4 || i == 5 ? 1. : -1.);
  vec3 p = vec3(a.x, 1., a.y), q = vec3(a.z, 1., a.w); vec4 A = uVP * vec4(p, 1.), B = uVP * vec4(q, 1.);
  if (A.w < 1. || B.w < 1.) { gl_Position = vec4(2.); return; }
  vec2 dir = normalize((B.xy / B.w - A.xy / A.w) * uPx + 1e-5), n = vec2(-dir.y, dir.x);
  vec4 P = mix(A, B, c.x); vW = mix(p, q, c.x); vK = floor(kind);
  P.xy += n * c.y * (kind < 1. ? 1.6 : kind < 2. ? 1.05 : .6) * uDpr / uPx * P.w; gl_Position = P;
}`, `
in vec3 vW; flat in float vK; out vec4 o;
void main() {
  float d = distance(vW.xz, uRoot), on = drawn(d);
  if (on < 0. || d < uFront) discard;
  float size = vK < .5 ? 1. : vK < 1.5 ? .55 : .3;
  vec3 c = CYAN * size * .36 + mix(CYAN, PALE, .5) * ((.35 + .65 * size) * (exp(-on * 3.2) * .9 + lit(d, 0.) * .8));
  o = vec4(c * (1. - haze(vW)), 0.);
}`],

  // One block per building part. All it needs besides its box is its distance from the Beanstalk.

  block: [`
layout(location = 0) in vec4 a; layout(location = 1) in vec4 b; layout(location = 2) in float id;
out vec3 vW, vL; flat out vec3 vN, vS, vC; flat out vec4 vG; flat out float vP;
void main() {
  int f = gl_VertexID / 4, i = gl_VertexID % 4; vec2 c = vec2(i == 1 || i == 2 ? 1. : -1., i > 1 ? 1. : -1.);
  vec3 n = f == 4 ? vec3(0, 1, 0) : vec3(f == 0 ? 1. : f == 1 ? -1. : 0., 0., f == 2 ? 1. : f == 3 ? -1. : 0.);
  vec3 u = f == 4 ? vec3(1, 0, 0) : vec3(-n.z, 0., n.x), v = f == 4 ? vec3(0, 0, -1) : vec3(0, 1, 0), q = n + u * c.x + v * c.y;
  float d = distance(a.xy, uRoot), seed = h1(floor(a.x / 30.) + floor(a.y / 30.) * 57.), g = (uT - born(d) - .4 * uBuildFor * seed) / (uBuildFor * (1. + .48 * seed));
  if (g <= 0.) { gl_Position = vec4(2.); return; }

  // A part stands on the ones below it, so it waits until the rising edge of its building gets to its foot.

  float foot = b.x, H = b.y, h = clamp((foot + H) * (1. - pow(1. - min(g, 1.), 2.2)) - foot, 0., H);
  if (h < .5) { gl_Position = vec4(2.); return; }
  vec3 l = vec3(q.x * a.z, (q.y * .5 + .5) * h, q.z * a.w); float s = sin(b.z), k = cos(b.z);
  vW = vec3(a.x + l.x * k + l.z * s, foot + l.y, a.y - l.x * s + l.z * k); vL = l; vS = vec3(a.z, h, a.w);
  vN = vec3(n.x * k + n.z * s, n.y, -n.x * s + n.z * k); float t = b.w;
  vC = vec3(floor(t / 32.) / 7., mod(floor(t / 4.), 8.) / 7., mod(t, 4.) / 3.);
  vP = uPxm * distance(vec3(a.x, foot, a.y), uEye);
  vG = vec4(g, d, id, float(f)); gl_Position = uVP * vec4(vW, 1.);
}`, `
in vec3 vW, vL; flat in vec3 vN, vS, vC; flat in vec4 vG; flat in float vP; out vec4 o;
void main() {
  float open = uFront < 0. ? -1. : (uFront - vG.y) * .55, up = vW.y;
  if (up < open) { o = vec4(0.); return; }
  bool roof = vN.y > .5; float px = max(length(fwidth(vW)) * .6, .02);
  float uu = roof ? vL.x : vG.w < 1.5 ? vL.z : vL.x, hu = roof ? vS.x : vG.w < 1.5 ? vS.z : vS.x, ch = clamp(exp2(ceil(log2(8. * vP))), 8., 16.);
  vec2 cell = vec2(.7, 1.) * ch, at = vec2(uu + hu, roof ? vL.z + vS.z : up), i = floor(at / cell);
  float top = vS.y - vL.y, raw = 1. - smoothstep(.70, 1.30, vG.x), glow = lit(vG.y, up);

  // While a building goes up, its newest rows are letters alone, and the wall closes behind them.

  if (raw > 0. && (roof ? h2(i + vG.z) < raw * 1.4 : top / ch < raw * (3. + 5. * h1(i.x + vG.z)))) {
    float id = h2(i + vG.z) + floor(uT * 9. + h2(i.yx) * 7.) * .31, ink = ch / vP > 5. ? glyph(fract(at / cell), id) : step(.55, h2(i + floor(uT * 9.)));
    if (ink < .5) discard;
    o = vec4(mix(mix(CYAN * .62, PALE, .8 * exp(-top / ch)), HAZE, haze(vW)), 1.);
    return;
  }
  float side = hu - abs(uu), rim = roof ? vS.z - abs(vL.z) : vS.y - vL.y, line = min(side, rim), size = min(hu * 2., roof ? vS.z * 2. : vS.y);
  float edge = (1. - smoothstep(px * .4, px * 1.5, line)) * smoothstep(3., 14., size / px), young = exp(-max(vG.x - .8, 0.) * 1.8);

  // Dark glass, code that climbs the walls with a trace of the building's own colour, and thin bright edges.

  float seed = h1(vG.z), high = smoothstep(0., 190., up), far = smoothstep(1400., 6000., vP / uPxm);
  vec3 c = SKY * (roof ? 1.1 : .30 + 1.3 * max(dot(vN, normalize(vec3(.5, .2, -.8))), 0.)) * (.6 + 1.1 * high), ink = mix(CYAN, vC, .20);
  if (!roof) {
    vec2 s = code(at, cell, vG.z * .013 + vG.w, vP, 1.);
    float beat = (.22 + 1.25 * seed * seed) * (.30 + .85 * high) * (1. - .45 * far) + 1.5 * glow + .5 * young;
    c += ink * (s.x + .03) * beat + PALE * s.y * beat * (1. - .85 * far);
  }
  c += CYAN * edge * (.20 + .36 * high + .6 * young + .9 * glow);
  c = mix(c, HAZE, haze(vW));
  c += CYAN * exp(-(up - open) / 7.) * step(0., open) * 1.3;
  o = vec4(c, 1.);
}`],

  // Letters that climb out of the ground, four columns to a part on the walls the camera sees. They run ahead of the
  // rising building and past its top, where they fade. Later rings send up a few more.

  letters: [`
layout(location = 0) in vec4 a; layout(location = 1) in vec4 b; layout(location = 2) in float id;
out vec2 vQ; flat out vec4 vD;
void main() {
  int i = gl_VertexID % 4; vec2 c = vec2(i == 1 || i == 2 ? 1. : 0., i > 1 ? 1. : 0.);
  float j = float(gl_VertexID / 4), d = distance(a.xy, uRoot), r = h1(id * 1.7 + j * 31.7), w = h1(id + j * 57.3), t = (uT - born(d)) * 1.25 / uBuildFor + .35 - .55 * r, few = 1.;
  if (t > 1.9) {
    vec3 k = uAge - reach(d); k = mix(vec3(99.), k, step(0., k));
    t = uT > born(d) + 2.6 && w < .09 ? min(k.x, min(k.y, k.z)) - .3 * r : 99.; few = .7;
  }
  if (t < 0. || t > 1.9 || d < uFront + 120. || (few > .9 && w > mix(.62, .10, smoothstep(700., 4800., d)))) { gl_Position = vec4(2.); return; }
  float px = uPxm * distance(vec3(a.x, 0., a.y), uEye), ch = clamp(8. * px, 6., 26.), s = sin(b.z), k = cos(b.z), m = h1(id * 3.1 + j * 11.) * 2. - 1.;
  vec2 e = uEye.xz - a.xy, l = vec2(e.x * k - e.y * s, e.x * s + e.y * k);
  l = fract(w * 77.) < .5 ? vec2(sign(l.x) * (a.z + 2.), m * a.w) : vec2(m * a.z, sign(l.y) * (a.w + 2.));
  float head = (b.x + b.y + 15. + 90. * r * r * r) * (1. - pow(1. - min(t / 1.3, 1.), 2.)), y = mix(max(head - 230., 0.), head, c.y);
  vec2 side = normalize(vec2(-e.y, e.x)) * (c.x - .5) * ch * .7;
  vQ = vec2(c.x, y / ch); vD = vec4(id + j * 13., floor(head / ch), haze(vec3(a.x, 0., a.y)), few * (1. - smoothstep(1.15, 1.9, t)));
  gl_Position = uVP * vec4(a.x + l.x * k + l.y * s + side.x, y, a.y - l.x * s + l.y * k + side.y, 1.);
}`,  INK],

  // The Beanstalk's lower end in its own proportions (landmarks/beanstalk.js): the base, a concave spire with eight
  // fins, and the round crown. Rows of the shape count from the ground up.

  spire: [`
out vec3 vW, vN; out vec2 vA;
vec2 shape(float k) {
  if (k < 1.) return vec2(128., 0.);
  if (k < 2.) return vec2(128., 3.);
  if (k < 3.) return vec2(111., 4.);
  if (k < 4.) return vec2(111., 8.);
  if (k < 28.) { float y = mix(8., 324., (k - 4.) / 23.); return vec2(26. + 70. * pow(1. - y / 337.5, 1.5), y); }
  if (k < 29.) return vec2(54., 346.);
  if (k < 30.) return vec2(54., 350.);
  float a = (k - 30.) / 5. * 1.35; return vec2(44. * cos(a), 350. + 30. * sin(a));
}
void main() {
  int c = gl_VertexID / 6, i = gl_VertexID % 6; float A = float(c % 128), R = float(c / 128);
  vec2 q = vec2(A + (i == 1 || i == 2 || i == 4 ? 1. : 0.), R + (i == 2 || i == 4 || i == 5 ? 1. : 0.)), p = shape(q.y);
  float an = q.x / 128. * 6.28318, fin = pow(abs(cos(an * 4.)), 12.);
  if (q.y > 3.5 && q.y < 27.5) p.x = mix(p.x, 30. + 88. * pow(1. - p.y / 378., 1.7), fin);
  vN = normalize(vec3(cos(an), q.y > 29. ? .9 : .25, sin(an))); vA = vec2(an, R); vW = vec3(uRoot.x + cos(an) * p.x, p.y, uRoot.y + sin(an) * p.x);
  gl_Position = uVP * vec4(vW, 1.);
}`, `
in vec3 vW, vN; in vec2 vA; out vec4 o;
void main() {
  float open = uFront < 0. ? -1. : uFront * .55, y = vW.y; if (y < open) { o = vec4(0.); return; }

  // The Root goes up like the buildings: its newest rows are letters alone, and the wall closes behind them.

  float age = (uT - uRootAt) / uRootFor, top = 392. * (1. - pow(1. - clamp(age, 0., 1.), 1.7)) - y, raw = 1. - smoothstep(.85, 1.35, age);
  if (top < 0. || age <= 0.) discard;
  vec2 q = vec2(vA.x * 60. / 8., y / 12.), at = floor(q);
  if (raw > 0. && top / 12. < raw * (4. + 9. * h1(at.x + 5.))) {
    if (glyph(fract(q), h2(at) + floor(uT * 9. + h2(at.yx) * 7.) * .31) < .5) discard;
    o = vec4(mix(CYAN * .75, PALE, exp(-top / 16.)), 1.);
    return;
  }
  float fin = pow(abs(cos(vA.x * 4.)), 40.), body = step(8., y) * step(y, 326.), px = max(fwidth(y), .01), wave = exp(-abs(y - uDrop) / 38.);
  vec3 c = SKY * (.7 + 1.5 * max(dot(vN, normalize(vec3(.5, .2, -.8))), 0.));
  vec2 s = code(vec2(vA.x * 60., y), vec2(5., 7.5), 2., uPxm * distance(uEye, vW), -1.);
  c += body * (1. - fin) * (CYAN * s.x * .85 + PALE * s.y * .7) + body * fin * CYAN * .38;
  float hoop = abs(mod(y - 9., 54.) - 27.); c += body * CYAN * .5 * (1. - smoothstep(px * .5, px * 1.4 + .5, hoop));
  float dots = step(.45, fract(vA.x * 14.));
  c += PALE * dots * (1. - smoothstep(1., 2.5, abs(y - 348.))) + CYAN * (1. - smoothstep(1.2, 2.2, abs(y - 1.8))) * .9 + CYAN * step(350., y) * .10;
  c += mix(CYAN, PALE, .5) * wave * (y > 330. ? .55 : 1.2) + CYAN * lit(0., 0.) * .22;
  o = vec4(c + CYAN * exp(-(y - open) / 7.) * step(0., open) * 1.3, 1.);
}`],

  // Letters that shoot out of the ground where the Root goes up, each as high as the Root is at its place.

  sprout: [`
out vec2 vQ; flat out vec4 vD;
void main() {
  int i = gl_VertexID % 6; vec2 c = vec2(i == 1 || i == 2 || i == 4 ? 1. : 0., i == 2 || i == 4 || i == 5 ? 1. : 0.);
  float j = float(gl_VertexID / 6), r = h1(j + 2.), t = (uT - uRootAt) * 1.35 / uRootFor - .55 * h1(j * 3.7 + 1.), an = h1(j * 7.3 + 4.) * 6.28318, R = 32. + 92. * sqrt(r);
  if (t < 0. || t > 1.6) { gl_Position = vec4(2.); return; }
  float ch = 13., most = 378. * (1. - pow((R - 30.) / 98., .588)) + 30. + 60. * h1(j * 1.9);
  float head = most * (1. - pow(1. - min(t / .95, 1.), 2.)), y = mix(max(head - 170., 0.), head, c.y);
  vec2 e = uEye.xz - uRoot, side = normalize(vec2(-e.y, e.x)) * (c.x - .5) * ch * .7;
  vQ = vec2(c.x, y / ch); vD = vec4(j, floor(head / ch), 0., 1.5 * (1. - smoothstep(.85, 1.6, t)));
  gl_Position = uVP * vec4(uRoot.x + cos(an) * R + side.x, y, uRoot.y + sin(an) * R + side.y, 1.);
}`, INK],

  // The stalk above the crown, as a strip that always faces the camera. It shoots up once the Root stands, and the
  // pulse runs down it.

  stalk: [`
out vec2 vQ; out float vY;
void main() {
  int k = gl_VertexID / 6, i = gl_VertexID % 6; vec2 c = vec2(i == 1 || i == 2 || i == 4 ? 1. : -1., i == 2 || i == 4 || i == 5 ? 1. : 0.);
  float u = (float(k) + c.y) / 32.; vY = 378. + 14000. * u * u;
  vec2 e = uEye.xz - uRoot; float wide = max(8.5, 1.5 * uPxm * distance(uEye, vec3(uRoot.x, vY, uRoot.y)));
  vec2 side = normalize(vec2(-e.y, e.x)) * c.x * wide * 5.; vQ = vec2(c.x * 5., vY / 34.);
  gl_Position = uVP * vec4(uRoot.x + side.x, vY, uRoot.y + side.y, 1.);
}`, `
in vec2 vQ; in float vY; out vec4 o;
void main() {
  float g = clamp((uT - uStalkAt) / uStalkFor, 0., 1.), end = 378. + 800. * g + 14000. * g * g * g * g;
  if (g <= 0. || vY > end || uFront > 0. && vY < uFront * .55) discard;
  float x = abs(vQ.x), in1 = 1. - smoothstep(.92, 1.08, x), rail = in1 * (smoothstep(.62, .8, x) + (1. - smoothstep(.1, .22, x)) * .6), rung = in1 * step(.86, fract(vQ.y));
  float gone = vY - uDrop, tail = gone > 0. ? exp(-gone / 420.) : exp(gone / 26.), tip = exp(-abs(gone) / 70.);
  float fade = uFront < 0. ? 1. : 1. - smoothstep(2500., 7000., uFront);
  vec3 c = CYAN * (rail * .42 + rung * .30 + in1 * .10 + exp(-x * 1.5) * .05);
  c += mix(CYAN, PALE, .55) * tail * (in1 * 1.1 + exp(-x * 1.4) * .5) + PALE * tip * (in1 + exp(-x * .95) * .9) * (1. - smoothstep(3.6, 5., x));
  c += (g < 1. ? 1. : 0.) * mix(CYAN, PALE, .6) * exp(-(end - vY) / 110.) * (in1 * 1.2 + exp(-x * 1.1) * .8) * (1. - smoothstep(3.6, 5., x));
  o = vec4(c * fade, 0.);
}`],
};

const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; };
const norm = v => { const l = Math.hypot(...v); return v.map(q => q / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const smoother = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (6 * x - 15) + 10); };

// The camera's matrix and its inverse, as three builds them for a camera that looks at a point.

function view(eye, at, fov, aspect) {
  const z = norm(eye.map((q, i) => q - at[i])), x = norm([z[2], 0, -z[0]]), y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  const s = 1 / Math.tan(fov * Math.PI / 360), n = 40, f = 32000, a = (f + n) / (n - f), b = 2 * f * n / (n - f);
  const V = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
  const C = [...x, 0, ...y, 0, ...z, 0, ...eye, 1], I = [aspect / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, 0, 1 / b, 0, 0, -1, a / b];
  return { vp: mul([s / aspect, 0, 0, 0, 0, s, 0, 0, 0, 0, a, -1, 0, 0, b, 0], V), iv: mul(C, I) };
}

function unpack(buf) {
  const [, n, np, nl] = new Uint32Array(buf, 0, 4), [x0, z0, unit] = new Float32Array(buf, 16, 3);
  let o = 28;
  const u16 = k => { const a = new Uint16Array(buf, o, k); o += k * 2; return a; }, u8 = k => { const a = new Uint8Array(buf, o, k); o += k; return a; };
  const X = u16(n), Z = u16(n), Y = u16(n), H = u16(n), W = u8(n), D = u8(n), R = u8(n), C = u8(n), px = u16(np), pz = u16(np), len = u16(nl), box = new Float32Array(n * 9);
  for (let i = 0; i < n; i++) box.set([x0 + X[i] * unit, z0 + Z[i] * unit, W[i] * unit * 1.5, D[i] * unit * 1.5, Y[i] * unit, H[i] * unit, R[i] / 256 * Math.PI, C[i], i], i * 9);
  const seg = [];
  for (let l = 0, k = 0; l < nl; l++) {
    const m = len[l] & 0x3fff, kind = len[l] >> 14;
    for (let i = 1; i < m; i++) seg.push(x0 + px[k + i - 1] * unit, z0 + pz[k + i - 1] * unit, x0 + px[k + i] * unit, z0 + pz[k + i] * unit, kind);
    k += m;
  }
  return { box, seg: new Float32Array(seg) };
}

// The clock stands at at. While playing is on, each frame moves it on by the time since the last one, at most STEP ms, so
// after a stall the picture goes on from where it stood. away is the time a hidden tab missed. ready says the map is ready now. In a replay from names the
// moment of the timeline to play from, seek is a time to stop at, and readyAt is when the map counts as ready.

const STEP = 100;
let size = null, T = null, at = 0, since = 0, playing = true, readyAt = Infinity, stale = true;
onmessage = ({ data: m }) => {
  stale = true;
  if (m.size) size = m.size;
  if (m.times) T = m.times;
  if (m.readyAt) readyAt = m.readyAt;
  if (m.away && playing) at += m.away / 1000;
  if (m.ready) readyAt = at;
  if (m.canvas) { playing = false; start(m).catch(e => postMessage({ failed: String(e) })); }
  if (m.from) { at = timeline(T, readyAt)[m.from]; since = performance.now(); playing = true; }
  if (m.seek !== undefined) { at = m.seek; playing = false; }
  if (m.play !== undefined) { since = performance.now(); playing = m.play; }
};

async function start({ canvas, data, root, eye, target, fov, dpr, replay }) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) throw new Error('no WebGL2 in a worker');
  canvas.addEventListener('webglcontextlost', () => postMessage({ failed: 'the graphics context was lost' }));
  const file = fetch(data).then(r => { if (!r.ok) throw new Error(`${data}: ${r.status}`); return r.arrayBuffer(); });
  const progs = Object.fromEntries(Object.entries(PASS).map(([name, src]) => {
    const p = gl.createProgram();
    src.forEach((s, i) => { const o = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(o, GLSL + s); gl.compileShader(o); gl.attachShader(p, o); p[i] = o; });
    gl.linkProgram(p);
    return [name, { p }];
  }));

  // The browser compiles beside this thread. The first frames draw only what is ready, so the picture starts early.

  const side = gl.getExtension('KHR_parallel_shader_compile');
  const usable = (name, must) => {
    const g = progs[name], { p } = g;
    if (g.u) return true;
    if (!must && side && !gl.getProgramParameter(p, side.COMPLETION_STATUS_KHR)) return false;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${name}: ${gl.getProgramInfoLog(p)} ${gl.getShaderInfoLog(p[0])} ${gl.getShaderInfoLog(p[1])}`);
    g.u = Object.fromEntries(['uVP', 'uIV', 'uEye', 'uRoot', 'uPx', 'uT', 'uFront', 'uAge', 'uDrop', 'uDpr', 'uPxm', 'uRootAt', 'uStalkAt', 'uRingAt', 'uRootFor', 'uStalkFor', 'uBuildFor', 'uRing', 'uSpread', 'uWait'].map(k => [k, gl.getUniformLocation(p, k)]));
    return true;
  };
  const none = gl.createVertexArray(), feed = (array, stride, parts, corners) => {
    const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, array, gl.STATIC_DRAW);
    parts.forEach(([n, from], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, from * 4); gl.vertexAttribDivisor(i, 1); });
    if (corners) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, corners);
    return { v, n: array.length / stride };
  };

  // Building parts lie in order of their distance from the Beanstalk, as the work starts near it. started gives how many
  // of them have begun at a time, so the rest cost nothing. Letters rise at the largest parts only.

  const FACES = 5, LETTERS = 9000, corners = gl.createBuffer();
  gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, corners); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, Uint8Array.from({ length: FACES * 6 }, (_, i) => (i / 6 | 0) * 4 + [0, 1, 2, 0, 2, 3][i % 6]), gl.STATIC_DRAW);
  const away = (box, i) => Math.hypot(box[i * 9] - root[0], box[i * 9 + 1] - root[1]);
  const row = (box, list) => {

    // A number holds the distance in eighths of a metre and the part's index, so the plain sort of numbers does.

    const N = box.length / 9, keys = Float64Array.from(list, i => Math.round(away(box, i) * 8) * N + i).sort(), out = new Float32Array(keys.length * 9), far = new Float32Array(keys.length);
    for (let k = 0; k < keys.length; k++) {
      const i = keys[k] % N;
      far[k] = (keys[k] - i) / N / 8;
      for (let q = 0; q < 9; q++) out[k * 9 + q] = box[i * 9 + q];
    }
    return { ...feed(out, 9, [[4, 0], [4, 4], [1, 8]], corners), far };
  };
  const started = ({ far, n }, P, t) => {
    const d = 2200 * (Math.exp((t - P.build) * EDGE / T.spread) - 1) + 5;
    let a = 0, b = n;
    while (a < b) { const m = a + b >> 1; if (far[m] <= d) a = m + 1; else b = m; }
    return a;
  };

  // The camera stands still from stands on. Then only the parts in its view draw, and inView picks them.

  let blocks = null, close = null, letters = null, streets = null, city = null, shown = false;
  const inView = () => {
    if (!city) return;
    const { vp } = view(eye, target, fov, canvas.width / canvas.height), list = [];
    for (let i = 0; i < city.length / 9; i++) {
      const [x, z, w, d, foot, H, a] = city.subarray(i * 9, i * 9 + 7), s = Math.sin(a), c = Math.cos(a), out = [0, 0, 0, 0];
      for (let q = 0; q < 8; q++) {
        const u = q & 1 ? w : -w, v = q & 2 ? d : -d, X = x + u * c + v * s, Y = q & 4 ? foot + H : foot, Z = z - u * s + v * c;
        const clip = k => vp[k] * X + vp[4 + k] * Y + vp[8 + k] * Z + vp[12 + k], W = clip(3) * 1.01, px = clip(0), py = clip(1);
        if (px < -W) out[0]++; if (px > W) out[1]++; if (py < -W) out[2]++; if (py > W) out[3]++;
      }
      if (!out.includes(8)) list.push(i);
    }
    close = row(city, list);
  };

  // Each step is its own task, so frames run in between.

  const pause = () => new Promise(r => setTimeout(r, 20));
  file.then(async buf => {
    const d = unpack(buf), n = d.box.length / 9, first = k => Uint32Array.from({ length: Math.min(n, k) }, (_, i) => i);
    await pause(); streets = feed(d.seg, 5, [[4, 0], [1, 4]]); blocks = row(d.box, first(n));
    await pause(); letters = row(d.box, first(LETTERS));
    await pause(); city = d.box; inView();
  }).catch(e => postMessage({ failed: String(e) }));

  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL);

  // The first view looks at the Root alone, from low down and close. It flies to the opening view.

  const mix = (a, b, k) => a.map((q, i) => q + (b[i] - q) * k);
  const out = [eye[0] - root[0], eye[2] - root[1]], turn = -.5, near = 1500 / Math.hypot(...out);
  const eye0 = [root[0] + (out[0] * Math.cos(turn) - out[1] * Math.sin(turn)) * near, 420, root[1] + (out[0] * Math.sin(turn) + out[1] * Math.cos(turn)) * near], at0 = [root[0], 400, root[1]];

  // The first seconds need the Root's and the stalk's shaders. A phone can take seconds to compile them, so the clock
  // starts once they are ready. A page that waits for the first picture gets the black one.

  const OPENING = ['back', 'spire', 'sprout', 'stalk'];
  let opened = false;
  const frame = () => {
    if (!opened) {
      if (OPENING.filter(name => !usable(name)).length) { requestAnimationFrame(frame); return; }
      opened = true;
      since = performance.now();
      if (!replay) playing = true;
    }
    if (!playing && !stale) { requestAnimationFrame(frame); return; }
    stale = !blocks;
    if (playing) { const now = performance.now(); at += Math.min(now - since, STEP) / 1000; since = now; }
    if (size) { [canvas.width, canvas.height] = size; size = null; inView(); }
    const P = timeline(T, readyAt), t = Math.min(at, replay ? P.end : Infinity);
    const k = smoother((t - P.leave) / T.flight), cam = mix(eye0, eye, k), look = mix(at0, target, k), { vp, iv } = view(cam, look, fov, canvas.width / canvas.height);

    // The pulses that have started: every gap up to the last one. drop is the height of the one in the air, age that of
    // the last three rings before the front.

    const starts = [], upTo = Math.min(t, P.go);
    for (let q = Math.max(0, Math.floor((upTo - P.first) / P.gap) - 3); P.first + q * P.gap <= upTo; q++) if (P.first + q * P.gap < P.final - 1e-6) starts.push(P.first + q * P.gap);
    const age = starts.map(q => t - q - T.fall).filter(q => q >= 0).slice(-3);
    while (age.length < 3) age.push(-1);
    const fall = (t - (t >= P.final ? P.final : starts.at(-1) ?? Infinity)) / T.fall, drop = fall >= 0 && fall <= 1 ? 5600 * (1 - fall) ** 1.35 : -1e5;
    const front = t < P.reveal ? -1 : 2200 * (Math.exp((t - P.reveal) * END / T.reveal) - 1);
    if (replay) postMessage({ at: t, line: P, playing: playing && t < P.end });
    if (t >= P.end) { if (!replay) { postMessage({ over: true }); return; } at = P.end; playing = false; }
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const pass = (name, vao, count, n, must, faces) => {
      if (!usable(name, must)) return;
      const { p, u } = progs[name];
      gl.useProgram(p); gl.bindVertexArray(vao);
      gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniformMatrix4fv(u.uIV, false, iv); gl.uniform3fv(u.uEye, cam); gl.uniform2fv(u.uRoot, root); gl.uniform2f(u.uPx, canvas.width / 2, canvas.height / 2);
      gl.uniform1f(u.uT, t); gl.uniform1f(u.uFront, front); gl.uniform1f(u.uDpr, dpr); gl.uniform1f(u.uPxm, 2 * Math.tan(fov * Math.PI / 360) * dpr / canvas.height); gl.uniform3fv(u.uAge, age); gl.uniform1f(u.uDrop, drop);
      gl.uniform1f(u.uRootAt, P.root); gl.uniform1f(u.uStalkAt, P.stalk); gl.uniform1f(u.uRingAt, P.ring); gl.uniform1f(u.uRootFor, T.root); gl.uniform1f(u.uStalkFor, T.stalk); gl.uniform1f(u.uBuildFor, T.build);
      gl.uniform1f(u.uRing, T.ring / EDGE); gl.uniform1f(u.uSpread, T.spread / EDGE); gl.uniform1f(u.uWait, T.wait);
      if (faces) gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_BYTE, 0, n); else if (n) gl.drawArraysInstanced(gl.TRIANGLES, 0, count, n); else gl.drawArrays(gl.TRIANGLES, 0, count);
    };
    gl.disable(gl.DEPTH_TEST); pass('back', none, 3, 0, true);
    if (streets && t > P.ring) pass('street', streets.v, 6, streets.n);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); pass('spire', none, 128 * 35 * 6);

    // One part draws even before the work starts, so the shaders are in use before the page gets busy. Letters run .28 of
    // a building's time ahead of it.

    if (blocks) { const q = t >= P.stands && close || blocks; pass('block', q.v, FACES * 6, Math.max(1, started(q, P, t)), false, true); }
    gl.enable(gl.BLEND); gl.depthMask(false); if (letters) pass('letters', letters.v, 24, Math.max(1, started(letters, P, t + .29 * T.build)), false, true); if (t < P.root + 1.7 * T.root) pass('sprout', none, 170 * 6); pass('stalk', none, 32 * 6); gl.depthMask(true);
    if (!shown) { shown = true; postMessage({ shown: true }); }
    requestAnimationFrame(frame);
  };
  frame();
}
