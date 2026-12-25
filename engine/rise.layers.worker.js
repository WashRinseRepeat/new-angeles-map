// Draws the city growing layer by layer while the page loads. It is rise.worker.js with a steady pulse that carries the
// layers (LAYERS below), and it stands on the real ground. ?rise=land,streets,… starts it (rise.js), with the layers in
// their order. A worker draws it in plain WebGL2, because the page's thread is busy then. rise.bin holds the shapes
// (gen/bake-rise.mjs) and rise-layers.json what the layers need.
//
// It starts black. Letters build the Beanstalk's Root from the ground up, and its stalk shoots out of the top. From then on
// pulses run down the stalk at one steady beat, hit the ground and spread as rings. A pulse waits for the beat, never for the
// load. If a layer is due, the next pulse brings it, and its ring spreads it over the city. When the map is ready the next
// pulse is the last, and its ring is the front: behind it this canvas is clear and shows the finished map. Each block the
// front reaches opens from the ground up. The open part cuts a hole in the picture, so the real building shows in its place.

// timeline turns the times (TIMES in rise.js, all in seconds) and the moment the map got ready into the moments of the
// animation. root, stalk and first are when the Root, the stalk and the first pulse start, ring is when the first pulse
// lands and stands when the camera has arrived. The pulses start at first and then every gap. The last one is the first of
// them that is still in the air when the map is ready and the camera stands. It starts at final, and its ring, the front, at
// reveal. hold keeps the last one back until the layers still to come have landed. The animation can jump, pause and run again (risetune.js), because every frame depends on its time and the list of
// pulses alone.

const EDGE = Math.log(1 + 9000 / 2200), END = Math.log(1 + 11200 / 2200);
function timeline(T, readyAt, hold = 0) {
  const root = T.black, stalk = root + T.root + T.rest, ring = stalk + T.stalk + T.land, first = ring - T.fall, leave = ring + T.leave, stands = leave + T.flight, gap = Math.max(T.gap, T.fall + .1);
  const go = Math.max(readyAt, stands, first, hold), final = go === Infinity ? Infinity : first + gap * Math.max(0, Math.ceil((go - T.fall - first) / gap - 1e-6));
  return { black: 0, root, stalk, first, ring, build: Infinity, leave, stands, final, reveal: final + T.fall, end: final + T.fall + T.reveal, gap };
}

// share says how many layers the pulse at the time t brings. out of n are there, p of the load is done and it takes left more
// seconds. A layer comes a little before the load reaches its part. If too few pulses are left for that, each brings more.
// The plan keeps one pulse spare, because left is a guess.

function share(T, L, t, out, n, p, left) {
  const pulses = Math.max(1, Math.ceil((Math.max(left - .3 * L.gap, L.stands - t) - T.fall) / L.gap - 1e-6)), rest = n - out;
  return rest && pulses <= rest ? Math.ceil(rest / pulses) : rest && p >= out / n * .8 ? 1 : 0;
}

const GLSL = `#version 300 es
precision highp float;
uniform mat4 uVP; uniform vec3 uEye, uAge; uniform vec2 uRoot, uPx; uniform float uT, uFront, uDrop, uDpr, uPxm;

// The timeline: when the Root, the stalk and the first ring start, how long the Root, the stalk and one building take,
// how long a ring and the building work take to the city's edge, and the pause between the two.

uniform highp sampler2D uLand; uniform vec4 uMap; uniform float uRootY, uStreetAt, uBuildAt, uCity0, uS, uK; uniform vec3 uHue[3], uPulse, uCity;
uniform float uRootAt, uStalkAt, uRingAt, uRootFor, uStalkFor, uBuildFor, uRing, uSpread, uWait;
const vec3 SKY = vec3(.008, .022, .060), HAZE = vec3(.012, .046, .092), CYAN = vec3(.34, .88, 1.), PALE = vec3(.86, .98, 1.);
float h1(float p) { p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }

// ground is the height of the land in metres (uLand, one value every 100 m).

float ground(vec2 p) { return textureLod(uLand, (p - uMap.xy) / uMap.zw, 0.).r; }
float haze(vec3 w) { return .88 * smoothstep(1800., 9500., distance(w, uEye)); }

// reach is the time a ring takes to a distance. It speeds up as it goes, because far ground covers little of the
// picture. The ring of the streets draws them, and born is when a building starts behind the ring of the buildings.

float reach(float d) { return uRing * log(1. + d / 2200.); }
float drawn(float d) { return uT - uStreetAt - reach(d); }
float born(float d) { return uBuildAt + uWait + uSpread * log(1. + d / 2200.); }

// The light the last three rings leave behind at distance d, each in the color of its pulse (uHue). On a wall it climbs,
// so up is the height over the ground in metres.

vec3 lit(float d, float up) {
  vec3 k = uAge - reach(d) - up / 520., v = step(0., k) * exp(-k * 4.2) * exp(-d / 7000.);
  return uHue[0] * v.x + uHue[1] * v.y + uHue[2] * v.z;
}

// uS is the time since the ring of the layer being drawn landed and uK its strength. own gives the time since that ring
// passed distance d. The city steps back for a layer, and dimmed says how much of it stays at distance d.

const vec3 AMBER = vec3(1., .58, .13), WARM = vec3(1., .62, .24);
float own(float d) { return uS - reach(d); }
float dimmed(float d) { float c = uCity0; for (int i = 0; i < 3; i++) c = mix(c, uCity[i], step(0., uAge[i]) * smoothstep(0., .45, uAge[i] - reach(d))); return c; }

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

  // The ray meets the ground at the height the land has there, found in small steps from the foot of the Beanstalk's. Where it
  // finds none, as over a slope higher than the eye, there is sky.

  float t = 1e6;
  if (r.y < -.001) {
    float y = uRootY; t = max(uEye.y - y, 1.) / -r.y;
    if (t < 20000.) { for (int i = 0; i < 14; i++) { y = ground(uEye.xz + r.xz * t); t = mix(t, max(uEye.y - y, 1.) / -r.y, .4); } if (abs(uEye.y + r.y * t - y) > 30.) t = 1e6; }
  }
  vec2 g = uEye.xz + r.xz * t;
  float d = min(distance(g, uRoot), 11000.), land = 1. - smoothstep(3000., 14000., t), on = uT - uRingAt - reach(d), lift = smoothstep(0., 2.5, uT - uRingAt);
  vec3 c = mix(SKY * .6, HAZE, (exp(-abs(r.y + .02) * 11.) * (1. - land) + land * .5 * smoothstep(3500., 9500., t)) * (.25 + .75 * lift));
  vec2 l = abs(fract(g / 240. + .5) - .5) * 240. / max(fwidth(g), vec2(.01));
  c += CYAN * land * exp(-t / 5200.) * max(1. - min(l.x, l.y), 0.) * step(0., on) * (.09 + .5 * exp(-max(on, 0.) * 3.));
  c = c * smoothstep(uRootAt, uRingAt, uT) + CYAN * land * (.10 * exp(-d / 190.) * smoothstep(uRootAt, uRootAt + uRootFor, uT) ) + .07 * land * lit(d, 0.);

  // The rings, and the flash where a pulse meets the ground.

  for (int i = 0; i < 3; i++) if (uAge[i] >= 0.) {
    float R = 2200. * (exp(uAge[i] / uRing) - 1.);
    c += uHue[i] * land * (exp(-abs(d - R) / (18. + R * .016)) * exp(-R / 8000.) * 1.15 + .30 * step(d, R) * exp(-max(R - d, 0.) / (90. + R * .16)) * exp(-R / 8000.) + exp(-d / 260.) * exp(-uAge[i] * 4.) * 1.5);
  }
  float sky = 1. - smoothstep(3800., 10400., uFront);
  float a = uFront < 0. ? 1. : smoothstep(uFront - 160., uFront, d) * mix(1., sky, smoothstep(5000., 11000., d));
  vec3 ring = uFront < 0. ? vec3(0.) : uPulse * land * exp(-abs(d - uFront + 60.) / (24. + uFront * .012)) * mix(.25, 1., sky);
  o = vec4(c * a + ring, a);
}`],

  // Streets are lines a few pixels wide that add their light. The first ring draws them, and each later one lights them.
  // The whole part of kind says how big a street is.

  street: [`
layout(location = 0) in vec4 a; layout(location = 1) in float kind; out vec3 vW; flat out float vK;
void main() {
  int i = gl_VertexID % 6; vec2 c = vec2(i == 1 || i == 2 || i == 4 ? 1. : 0., i == 2 || i == 4 || i == 5 ? 1. : -1.);
  vec3 p = vec3(a.x, ground(a.xy) + 1., a.y), q = vec3(a.z, ground(a.zw) + 1., a.w); vec4 A = uVP * vec4(p, 1.), B = uVP * vec4(q, 1.);
  if (A.w < 1. || B.w < 1.) { gl_Position = vec4(2.); return; }
  vec2 dir = normalize((B.xy / B.w - A.xy / A.w) * uPx + 1e-5), n = vec2(-dir.y, dir.x);
  vec4 P = mix(A, B, c.x); vW = mix(p, q, c.x); vK = floor(kind);
  P.xy += n * c.y * (kind < 1. ? 1.6 : kind < 2. ? 1.05 : .6) * uDpr / uPx * P.w; gl_Position = P;
}`, `
in vec3 vW; flat in float vK; out vec4 o;
/*STREET*/
void main() {
  float d = distance(vW.xz, uRoot), on = drawn(d);
  if (on < 0. || d < uFront) discard;
  float size = vK < .5 ? 1. : vK < 1.5 ? .55 : .3;
  vec3 c = CYAN * size * .36 * mix(.35, 1., dimmed(d)) + (.35 + .65 * size) * (mix(CYAN, PALE, .5) * exp(-on * 3.2) * .9 + lit(d, 0.) * .8);
  /*STREETS*/
  o = vec4(c * (1. - haze(vW)), 0.);
}`],

  // One block per building part. All it needs besides its box is its distance from the Beanstalk.

  block: [`
layout(location = 0) in vec4 a; layout(location = 1) in vec4 b; layout(location = 2) in float id;
out vec3 vW, vL; flat out vec3 vN, vS, vC; flat out vec4 vG; flat out vec2 vP;
void main() {
  int f = gl_VertexID / 4, i = gl_VertexID % 4; vec2 c = vec2(i == 1 || i == 2 ? 1. : -1., i > 1 ? 1. : -1.);
  vec3 n = f == 4 ? vec3(0, 1, 0) : vec3(f == 0 ? 1. : f == 1 ? -1. : 0., 0., f == 2 ? 1. : f == 3 ? -1. : 0.);
  vec3 u = f == 4 ? vec3(1, 0, 0) : vec3(-n.z, 0., n.x), v = f == 4 ? vec3(0, 0, -1) : vec3(0, 1, 0), q = n + u * c.x + v * c.y;
  float d = distance(a.xy, uRoot), seed = h1(floor(a.x / 30.) + floor(a.y / 30.) * 57.), g = (uT - born(d) - .4 * uBuildFor * seed) / (uBuildFor * (1. + .48 * seed));
  if (g <= 0.) { gl_Position = vec4(2.); return; }

  // A part stands on the ones below it, so it waits until the rising edge of its building gets to its foot.

  float base = ground(a.xy), foot = b.x, H = b.y, rel = max(foot - base, 0.), h = clamp((rel + H) * (1. - pow(1. - min(g, 1.), 2.2)) - rel, 0., H);
  if (h < .5) { gl_Position = vec4(2.); return; }
  vec3 l = vec3(q.x * a.z, (q.y * .5 + .5) * h, q.z * a.w); float s = sin(b.z), k = cos(b.z);
  vW = vec3(a.x + l.x * k + l.z * s, foot + l.y, a.y - l.x * s + l.z * k); vL = l; vS = vec3(a.z, h, a.w);
  vN = vec3(n.x * k + n.z * s, n.y, -n.x * s + n.z * k); float t = b.w;
  vC = vec3(floor(t / 32.) / 7., mod(floor(t / 4.), 8.) / 7., mod(t, 4.) / 3.);
  vP = vec2(uPxm * distance(vec3(a.x, foot, a.y), uEye), min(base, foot));
  vG = vec4(g, d, id, float(f)); gl_Position = uVP * vec4(vW, 1.);
}`, `
in vec3 vW, vL; flat in vec3 vN, vS, vC; flat in vec4 vG; flat in vec2 vP; out vec4 o;

// What a layer knows of the wall it colors: the place p, the size (half width, height, half depth), the letter cell i and the
// place w in it, the metres u along the wall from its middle, the metres a letter (ch) and a pixel (px) cover, the height up over the ground and top below the
// wall's top, high, far and seed from 0 to 1, the bright outline edge and the part's number id.

struct Wall { vec3 p, size; vec2 i, w; float u, ch, px, up, high, top, seed, far, edge, id; bool roof; };
/*WALL*/
void main() {
  float open = uFront < 0. ? -1. : (uFront - vG.y) * .55, up = vW.y - vP.y;
  if (up < open) { o = vec4(0.); return; }
  bool roof = vN.y > .5; float px = max(length(fwidth(vW)) * .6, .02);
  float uu = roof ? vL.x : vG.w < 1.5 ? vL.z : vL.x, hu = roof ? vS.x : vG.w < 1.5 ? vS.z : vS.x, ch = clamp(exp2(ceil(log2(8. * vP.x))), 8., 16.);
  vec2 cell = vec2(.7, 1.) * ch, at = vec2(uu + hu, roof ? vL.z + vS.z : up), i = floor(at / cell);
  float top = vS.y - vL.y, raw = 1. - smoothstep(.70, 1.30, vG.x), dist = vG.y, dim = dimmed(dist); vec3 G = lit(dist, up);

  // While a building goes up, its newest rows are letters alone, and the wall closes behind them.

  if (raw > 0. && (roof ? h2(i + vG.z) < raw * 1.4 : top / ch < raw * (3. + 5. * h1(i.x + vG.z)))) {
    float id = h2(i + vG.z) + floor(uT * 9. + h2(i.yx) * 7.) * .31, ink = ch / vP.x > 5. ? glyph(fract(at / cell), id) : step(.55, h2(i + floor(uT * 9.)));
    if (ink < .5) discard;
    o = vec4(mix(mix(CYAN * .62, PALE, .8 * exp(-top / ch)), HAZE, haze(vW)), 1.);
    return;
  }
  float side = hu - abs(uu), rim = roof ? vS.z - abs(vL.z) : vS.y - vL.y, line = min(side, rim), size = min(hu * 2., roof ? vS.z * 2. : vS.y);
  float edge = (1. - smoothstep(px * .4, px * 1.5, line)) * smoothstep(3., 14., size / px), young = exp(-max(vG.x - .8, 0.) * 1.8);

  // Dark glass, code that climbs the walls with a trace of the building's own colour, and thin bright edges.

  float seed = h1(vG.z), high = smoothstep(0., 190., up), far = smoothstep(1400., 6000., vP.x / uPxm);
  vec3 c = SKY * (roof ? 1.1 : .30 + 1.3 * max(dot(vN, normalize(vec3(.5, .2, -.8))), 0.)) * (.6 + 1.1 * high), ink = mix(CYAN, vC, .20);
  if (!roof) {
    vec2 s = code(at, cell, vG.z * .013 + vG.w, vP.x, 1.);
    float beat = (.22 + 1.25 * seed * seed) * (.30 + .85 * high) * (1. - .45 * far) * dim + .5 * young;
    c += 1.6 * G * (s.x + .06) + ink * (s.x + .03) * beat + PALE * s.y * beat * (1. - .85 * far);
  }
  c += edge * (CYAN * ((.20 + .36 * high) * dim + .6 * young) + 1.1 * G);
  Wall w = Wall(vW, vS, i, fract(at / cell), uu, ch, vP.x, up, high, top, seed, far, edge, vG.z, roof);
  /*WALLS*/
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
  float base = ground(a.xy), px = uPxm * distance(vec3(a.x, base, a.y), uEye), ch = clamp(8. * px, 6., 26.), s = sin(b.z), k = cos(b.z), m = h1(id * 3.1 + j * 11.) * 2. - 1.;
  vec2 e = uEye.xz - a.xy, l = vec2(e.x * k - e.y * s, e.x * s + e.y * k);
  l = fract(w * 77.) < .5 ? vec2(sign(l.x) * (a.z + 2.), m * a.w) : vec2(m * a.z, sign(l.y) * (a.w + 2.));
  float head = (max(b.x - base, 0.) + b.y + 15. + 90. * r * r * r) * (1. - pow(1. - min(t / 1.3, 1.), 2.)), y = mix(max(head - 230., 0.), head, c.y);
  vec2 side = normalize(vec2(-e.y, e.x)) * (c.x - .5) * ch * .7;
  vQ = vec2(c.x, y / ch); vD = vec4(id + j * 13., floor(head / ch), haze(vec3(a.x, 0., a.y)), few * (1. - smoothstep(1.15, 1.9, t)));
  gl_Position = uVP * vec4(a.x + l.x * k + l.y * s + side.x, base + y, a.y - l.x * s + l.y * k + side.y, 1.);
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
  vN = normalize(vec3(cos(an), q.y > 29. ? .9 : .25, sin(an))); vA = vec2(an, R); vW = vec3(uRoot.x + cos(an) * p.x, uRootY + p.y, uRoot.y + sin(an) * p.x);
  gl_Position = uVP * vec4(vW, 1.);
}`, `
in vec3 vW, vN; in vec2 vA; out vec4 o;
void main() {
  float open = uFront < 0. ? -1. : uFront * .55, y = vW.y - uRootY; if (y < open) { o = vec4(0.); return; }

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
  c += mix(uPulse, PALE, .3) * wave * (y > 330. ? .55 : 1.2) + lit(0., 0.) * .30;
  c *= mix(.7, 1., dimmed(0.));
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
  gl_Position = uVP * vec4(uRoot.x + cos(an) * R + side.x, uRootY + y, uRoot.y + sin(an) * R + side.y, 1.);
}`, INK],

  // The stalk above the crown, as a strip that always faces the camera. It shoots up once the Root stands, and the
  // pulse runs down it.

  stalk: [`
out vec2 vQ; out float vY;
void main() {
  int k = gl_VertexID / 6, i = gl_VertexID % 6; vec2 c = vec2(i == 1 || i == 2 || i == 4 ? 1. : -1., i == 2 || i == 4 || i == 5 ? 1. : 0.);
  float u = (float(k) + c.y) / 32.; vY = 378. + 14000. * u * u;
  vec2 e = uEye.xz - uRoot; float wide = max(8.5, 1.5 * uPxm * distance(uEye, vec3(uRoot.x, uRootY + vY, uRoot.y)));
  vec2 side = normalize(vec2(-e.y, e.x)) * c.x * wide * 5.; vQ = vec2(c.x * 5., vY / 34.);
  gl_Position = uVP * vec4(uRoot.x + side.x, uRootY + vY, uRoot.y + side.y, 1.);
}`, `
in vec2 vQ; in float vY; out vec4 o;
void main() {
  float g = clamp((uT - uStalkAt) / uStalkFor, 0., 1.), end = 378. + 800. * g + 14000. * g * g * g * g;
  if (g <= 0. || vY > end || uFront > 0. && vY < uFront * .55) discard;
  float x = abs(vQ.x), in1 = 1. - smoothstep(.92, 1.08, x), rail = in1 * (smoothstep(.62, .8, x) + (1. - smoothstep(.1, .22, x)) * .6), rung = in1 * step(.86, fract(vQ.y));
  float gone = vY - uDrop, tail = gone > 0. ? exp(-gone / 420.) : exp(gone / 26.), tip = exp(-abs(gone) / 70.);
  float fade = uFront < 0. ? 1. : 1. - smoothstep(2500., 7000., uFront);
  vec3 c = CYAN * (rail * .42 + rung * .30 + in1 * .10 + exp(-x * 1.5) * .05);
  c += mix(uPulse, PALE, .25) * tail * (in1 * 1.3 + exp(-x * 1.2) * .75) + mix(uPulse, PALE, .7) * tip * (in1 + exp(-x * .85) * 1.1) * (1. - smoothstep(3.6, 5., x));
  c += (g < 1. ? 1. : 0.) * mix(CYAN, PALE, .6) * exp(-(end - vY) / 110.) * (in1 * 1.2 + exp(-x * 1.1) * .8) * (1. - smoothstep(3.6, 5., x));
  o = vec4(c * fade, 0.);
}`],

  // The bar under the title, on a shade that keeps the picture back there. It has one piece for each layer in its color, fills
  // with the load, and names the newest layer. a is a rectangle in pixels, b what is in it: 0 the shade, 1 a piece of the
  // bar with its number, 2 a name with its row in the sheet of names.

  bar: [`
layout(location = 0) in vec4 a; layout(location = 1) in vec4 b; out vec2 vU; flat out vec4 vB; flat out vec2 vS;
void main() {
  int i = gl_VertexID % 6; vec2 c = vec2(i == 1 || i == 2 || i == 4 ? 1. : 0., i == 2 || i == 4 || i == 5 ? 1. : 0.);
  vU = c; vB = b; vS = a.zw; gl_Position = vec4((a.xy + c * a.zw) / uPx * vec2(1., -1.) + vec2(-1., 1.), 0., 1.);
}`, `
in vec2 vU; flat in vec4 vB; flat in vec2 vS; uniform highp sampler2D uNames; uniform vec3 uInk[16]; uniform vec4 uBar; uniform vec2 uName; out vec4 o;
void main() {
  if (vB.x < .5) { float q = vB.y > .5 ? smoothstep(1., .6, vU.y) : smoothstep(.7, .3, length(vU)); o = vec4(0., 0., 0., .85 * q * uBar.w); return; }
  if (vB.x < 1.5) {
    vec2 p = abs(vU - .5) * vS, r = max(p - vS * .5 + vec2(9., 9.) * uDpr + 2. * uDpr, 0.); float d = length(r) - 2. * uDpr, in1 = 1. - smoothstep(-.5, .5, d), at = vB.y + clamp((vU.x * vS.x - 9. * uDpr) / (vS.x - 18. * uDpr), 0., 1.), lit = step(vB.y + .5, uBar.y), full = 1. - smoothstep(uBar.x - .01, uBar.x + .01, at);
    vec3 C = uInk[int(vB.y)]; o = vec4(mix(vec3(.10, .15, .18), C, full) * in1 + C * (full * exp(-max(d, 0.) / (3. * uDpr)) * lit * .5 + exp(-abs(at - uBar.x) * 14.) * in1 * .5 * step(uBar.x, vB.z - .001)), in1) * uBar.w; return;
  }
  float n = floor(vB.y + .5), k = n == uName.x ? uName.y : 0.; if (k <= 0.) discard;
  o = texture(uNames, vec2(vU.x, (n + vU.y) / vB.z)).aaaa * k * uBar.w;
}`],
};

// The layers. A pulse brings each one, and its ring spreads it. A layer has a name, the color of its pulse (hue), rest, how strong it stays once a newer one has landed, and city,
// how much of the plain buildings stays while it is the newest.
//
// wall and street are the bodies of shader functions that add to the light of the buildings and the streets: s is the
// time since the ring passed and k the layer's strength. A wall gives its cover in alpha, which hides what was there.
// pass holds shaders of its own, make turns the baked data (rise-layers.json) into buffers and draw draws them. make is
// a generator, so a long one runs in steps between the frames.

const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

// The slopes outside the city stand up to 40 percent higher. c is 0 in the city and grows on the open slopes, 255 is sea.

const raised = (h, c) => h + Math.max(0, h - 230) * .4 * (c === 255 ? 0 : Math.min(1, c / 90));
const NEON = `vec3 neonHue(float i) { return i < .5 ? vec3(1., .10, .62) : i < 1.5 ? vec3(.10, .84, 1.) : i < 2.5 ? vec3(.56, .26, 1.) : vec3(.56, 1., .10); }
float neonStrike(float t, float r) { return t < 0. ? 0. : t < .5 ? step(.45, h1(floor(t * 20.) + r * 91.)) * 1.5 : 1. + 1.6 * exp(-(t - .5) * 2.6); }
`, NEON_AREA = `float neonNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }
vec3 neonArea(vec2 p) { float a = neonNoise(p / 420. + 7.), b = neonNoise(p / 560. + 31.); return mix(mix(vec3(1., .10, .60), vec3(.50, .24, 1.), smoothstep(.40, .62, a)), vec3(.08, .70, 1.), smoothstep(.56, .74, b)); }
`;

const LAYERS = {

  // The slopes of the Andes rise out of the plain as the ring passes, as a mesh with height lines that hides what is behind
  // it. Under the city it lies open, and there are height lines only. The Pacific fills in on one flat sheet, which
  // reads the distance to the water's edge from a small texture (uShore, 8 m a step). Surf rolls toward the shore.

  land: {
    name: 'Land and sea', hue: [.45, 1, .75], rest: .6, city: .45,
    pass: {
      hill: [`
layout(location = 0) in vec3 a; layout(location = 1) in vec4 h; layout(location = 2) in vec4 nx; layout(location = 3) in vec4 nz; layout(location = 4) in vec4 c;
out vec3 vW, vN; out vec2 vH;
void main() {
  int i = gl_VertexID % 6, k = i == 0 ? 0 : i == 1 || i == 3 ? 1 : i == 4 ? 3 : 2; vec2 q = vec2(k & 1, k >> 1);
  if (uS < 0. || own(max(distance(a.xy + a.z * .5, uRoot) - a.z, 0.)) < 0.) { gl_Position = vec4(2.); return; }
  vec2 g = a.xy + q * a.z; float d = distance(g, uRoot), t = max(own(d), 0.), up = 1. - exp(-t * 3.4) * (cos(t * 5.2) + .3 * sin(t * 5.2)), swell = 70. * exp(-t * 2.6) * sin(min(t * 6., 6.2832));
  vW = vec3(g.x, mix(min(h[k], uRootY), h[k], up) + swell * min(c[k] * 4., 1.), g.y); vN = vec3(nx[k], 1., nz[k]); vH = vec2(h[k], c[k]); gl_Position = uVP * vec4(vW, 1.);
}`, `
in vec3 vW, vN; in vec2 vH; uniform float uSolid, uFine, uGhost; out vec4 o;
float terrainLine(float v, float wide) { float w = max(fwidth(v), 1e-5); return (1. - smoothstep(wide * .5, wide * .5 + 1., abs(fract(v - .5) - .5) / w)) * (1. - smoothstep(.2, .45, w)); }
void main() {
  float d = distance(vW.xz, uRoot), t = own(d); if (t < 0. || d < uFront) discard;
  float rock = smoothstep(.0, .5, vH.y), high = smoothstep(300., 900., vH.x), flash = exp(-t * 2.6), far = haze(vW);
  vec3 n = normalize(vN), e = normalize(uEye - vW), MINT = vec3(.30, 1., .68);

  // In the city there are twice as many height lines. The extra ones fade before the slope begins.

  float city = uFine < 20. ? 1. - smoothstep(.0, .08, vH.y) : 0., y = vH.x + .3;
  float fine = max(terrainLine(y / 25., uDpr), city * terrainLine(y / 12.5, uDpr)), bold = max(terrainLine(y / 125., 2. * uDpr), city * terrainLine(y / 62.5, 2. * uDpr)), grid = max(terrainLine(vW.x / 100., uDpr * .5), terrainLine(vW.z / 100., uDpr * .5));
  float sun = max(dot(n, normalize(vec3(-.75, .45, -.35))), 0.), rim = pow(clamp(1. - dot(n, e), 0., 1.), 3.), open = 1. - rock;
  float climb = exp(-abs(vH.x - mod(uT * 130., 1500.)) / 16.);
  vec3 ink = mix(MINT * .8, PALE, high * .8);
  vec3 lines = ink * (fine * mix(.75, .36, rock) + bold * mix(.35, .85, rock) + grid * mix(.12, .16, rock)) + PALE * (fine + bold + grid * .7) * (flash * 1.1 + climb * .45 * rock);
  vec3 body = rock * (vec3(.012, .050, .045) + MINT * (sun * sun * .20 + rim * .16) + PALE * high * sun * .16 + MINT * flash * .22);
  float a = uSolid * rock * .96;
  body += open * MINT * (.022 + .16 * flash);
  o = vec4((lines + body) * uGhost * uK * (1. - .75 * far) + uSolid * rock * lit(d, 0.) * .5 * (1. - far), a);
}`],
      sea: [`
out vec3 vW;
void main() {
  int i = gl_VertexID; vec2 c = vec2(i == 1 || i == 2 || i == 4 ? 1. : 0., i == 2 || i == 4 || i == 5 ? 1. : 0.);
  vW = vec3(mix(-34000., 5000., c.x), 0., mix(-12000., 34000., c.y)); gl_Position = uS < 0. ? vec4(2.) : uVP * vec4(vW, 1.);
}`, `
in vec3 vW; uniform highp sampler2D uShore; uniform vec4 uShores; out vec4 o;
float waterNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }
void main() {
  float d = distance(vW.xz, uRoot), t = own(d); vec2 fw = fwidth(vW.xz);
  float shore = (texture(uShore, (vW.xz - uShores.xy) / uShores.zw).r * 255. - 128.) * 8.;
  float px = max(fwidth(shore), 1.);
  if (t < 0. || d < uFront || shore < -px * 3.) discard;
  float eye = distance(vW, uEye), m = max(fw.x, fw.y), wet = smoothstep(-px, px, shore);
  float n = waterNoise(vW.xz / 420. + uT * .05), n2 = waterNoise(vW.xz / 150. - uT * .11);
  float roll = shore / 210. + uT * .22 + n * 1.5, surf = pow(.5 + .5 * sin(roll * 6.2832), 5.) * exp(-max(shore, 0.) / 900.) * smoothstep(.25, .6, n2);
  float swell = pow(.5 + .5 * sin((vW.x * .8 - vW.z * .55) / 95. + n * 5. - uT * .8), 6.) * smoothstep(.45, .8, n2) * (1. - smoothstep(60., 200., m));
  vec2 g = floor(vW.xz / vec2(90., 90.)); float spark = step(.955, h2(g)) * pow(.5 + .5 * sin(uT * (1. + 2. * h2(g + 7.)) + h2(g + 3.) * 40.), 8.) * (1. - smoothstep(90., 260., m));
  float moon = pow(max(dot(normalize(vW.xz - uEye.xz), normalize(vec2(-.86, .51))), 0.), 160.) * smoothstep(.35, .85, n2 * .6 + .4 * waterNoise(vW.xz / 60. + uT * .3));
  float line = exp(-max(abs(shore) / px - 1.1, 0.) * 1.1), flash = exp(-t * 2.2);
  vec3 DEEP = vec3(.012, .070, .33), BLUE = vec3(.10, .42, 1.);
  vec3 c = wet * (DEEP * (.62 + .5 * n + .9 * exp(-max(shore, 0.) / 700.)) + BLUE * (surf * .75 + swell * .40 + spark * .8 + moon * .8 + flash * .5) + PALE * flash * flash * .6 * (.4 + n2)) + mix(BLUE, PALE, .55) * line * (.95 + flash);
  o = vec4(c * uK * (1. - .45 * smoothstep(5000., 20000., eye)), wet * .92 * uK) * (1. - smoothstep(3800., 10400., uFront));
}`],
    },
    *make({ data, feed, texture, views, W, H, gl }) {
      const H0 = new Uint16Array(bytes(data.h).buffer), C = bytes(data.c), { w, n, S, x, z } = data;
      const get = (A, i, j) => A[Math.min(n - 1, Math.max(0, j)) * w + Math.min(w - 1, Math.max(0, i))], lift = [];
      for (let j = 0; j < n; j++) for (let i = 0; i < w; i++) lift.push(raised(get(H0, i, j), get(C, i, j)));
      const cube = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
      const smooth = (A, u, v) => { const i = Math.floor(u), j = Math.floor(v), r = [-1, 0, 1, 2].map(q => cube(...[-1, 0, 1, 2].map(p => get(A, i + p, j + q)), u - i)); return cube(...r, v - j); };
      const hill = [], floor = [], seen = (i, j, h) => views.some(at => { const p = at(x + i * S, h, z + j * S); return p && p[0] > -160 && p[0] < W + 160 && p[1] < H + 160 && p[1] > -400; });
      const cell = (i, j, e, list) => {
        const four = [[0, 0], [e, 0], [0, e], [e, e]].map(([a, b]) => [i + a, j + b]), hs = four.map(([u, v]) => smooth(lift, u, v));
        if (!four.some(([u, v], k) => seen(u, v, hs[k]))) return;
        const g = (du, dv) => four.map(([u, v]) => (smooth(lift, u - du, v - dv) - smooth(lift, u + du, v + dv)) / S);
        list.push(x + i * S, z + j * S, S * e, ...hs, ...g(.5, 0), ...g(0, .5), ...four.map(([u, v]) => Math.min(1, Math.max(0, smooth(C, u, v)) / 40)));
      };
      for (let j = 1; j < n - 3; j++) {
        for (let i = 1; i < w - 3; i++) {
          const cs = [get(C, i, j), get(C, i + 1, j), get(C, i, j + 1), get(C, i + 1, j + 1)]; if (cs.some(c => c === 255)) continue;
          if (cs.some(c => c > 6)) for (const [a, b] of [[0, 0], [.5, 0], [0, .5], [.5, .5]]) cell(i + a, j + b, .5, hill); else cell(i, j, 1, floor);
        }
        yield;
      }
      const parts = [[3, 0], [4, 3], [4, 7], [4, 11], [4, 15]], q = data.sea;
      return { hill: feed(new Float32Array(hill), 19, parts), floor: feed(new Float32Array(floor), 19, parts), shore: texture(bytes(q.d), q.w, q.n, gl.R8, gl.RED, gl.UNSIGNED_BYTE), shores: [q.x - q.S / 2, q.z - q.S / 2, q.S * q.w, q.S * q.n] };
    },
    draw({ gl, pass, state, bind }) {
      const go = (buf, solid, fine, ghost) => pass('hill', buf, 6, set => { set('1f', 'uSolid', solid); set('1f', 'uFine', fine); set('1f', 'uGhost', ghost); });
      gl.depthMask(true); go(state.hill, 1, 25, 1); gl.depthMask(false);
      pass('sea', null, 6, set => { set('1i', 'uShore', bind(state.shore)); set('4fv', 'uShores', state.shores); });
      go(state.floor, 0, 12.5, .8);
    },
  },

  // The streets and the buildings are the picture itself. Their pulses only start them.

  streets: { name: 'Streets', hue: [.34, .88, 1], rest: 1, city: 1 },

  // The city plan. Behind the ring every plot is surveyed: lines run from corner to corner, a little past each corner as on
  // a drawing, and the plot fills with blueprint blue. Afterwards single plots light up in turn.

  plots: {
    name: 'Building plots', hue: [.72, .86, 1], rest: .45, city: .4,
    pass: { plot: [`
layout(location = 0) in vec4 a; layout(location = 1) in vec4 p; layout(location = 2) in vec4 q;
out vec4 vD, vU; out vec2 vM; out vec3 vW; flat out vec4 vL; flat out vec4 vS;
void main() {
  int i = gl_VertexID % 6, k = i == 0 || i == 3 ? 0 : i == 1 ? 1 : i == 2 || i == 4 ? 2 : 3; vec2 P[4] = vec2[4](p.xy, p.zw, q.xy, q.zw);
  float d = distance(a.xy, uRoot), t = own(d) - .35 * a.z; if (uS < 0. || t < 0. || d < uFront) { gl_Position = vec4(2.); return; }
  float eye = distance(vec3(a.x, ground(a.xy), a.y), uEye), px0 = uPxm * uDpr * eye, over, small = 1e4; for (int j = 0; j < 4; j++) { P[j] -= normalize(P[j] + 1e-4) * 2.2; }
  for (int j = 0; j < 4; j++) small = min(small, distance(P[j], P[(j + 1) & 3]));
  over = px0 * 5. * smoothstep(12., 26., small / px0); vec2 v = P[k], A = normalize(P[(k + 1) & 3] - v + 1e-4), B = normalize(v - P[(k + 3) & 3] + 1e-4); v += (B - A) * (over + 1.5 * px0);
  for (int j = 0; j < 4; j++) { vec2 e = P[(j + 1) & 3] - P[j]; float l = max(length(e), .1); e /= l; vD[j] = dot(v - P[j], vec2(-e.y, e.x)); vU[j] = dot(v - P[j], e); vL[j] = l; }
  vec2 e = normalize(P[1] - P[0] + 1e-4); vM = vec2(dot(v, e), dot(v, vec2(-e.y, e.x))); vS = vec4(t, a.z, over, smoothstep(5., 30., small / px0) * (1. - smoothstep(4300., 5900., eye))); v += a.xy; vW = vec3(v.x, ground(v) + 1., v.y); gl_Position = uVP * vec4(vW, 1.);
}`, `
in vec4 vD, vU; in vec2 vM; in vec3 vW; flat in vec4 vL; flat in vec4 vS; out vec4 o;
void main() {
  float t = vS.x, run = smoothstep(0., .8, t), over = vS.z; vec4 w = max(fwidth(vD), vec4(1e-3)), x = abs(vD) / w;
  vec4 on = step(-over * run, vU) * step(vU, (vL + over) * run), ink = (1. - smoothstep(vec4(.45 * uDpr), vec4(.45 * uDpr + 1.), x)) * on; float line = max(max(ink.x, ink.y), max(ink.z, ink.w));
  float inside = step(0., min(min(vD.x, vD.y), min(vD.z, vD.w))), full = inside * smoothstep(.35, 1.1, t), flash = exp(-t * 2.4), px = max(w.x, w.z);
  float turn = uT * .32 + vS.y * 17., pick = step(.955, h1(floor(turn) * 7.3 + vS.y * 531.)) * smoothstep(0., .12, fract(turn)) * (1. - smoothstep(.75, 1., fract(turn))) * step(1.6, t);
  float size = min(vL.x, vL.y), ch = clamp(size * .22, 5., 16.), num = 0.; vec2 g = vec2(vM.x / (ch * .72) + 1.5, vM.y / ch + .5);
  if (g.x > 0. && g.x < 3. && g.y > 0. && g.y < 1.) num = glyph(vec2(fract(g.x), fract(g.y)), floor(g.x) * .37 + vS.y * 9.) * smoothstep(3.5, 6.5, ch / px) * smoothstep(.7, 1.2, t);
  vec3 INK = vec3(.72, .86, 1.);
  vec3 c = full * vec3(.018, .062, .215) * (.55 + .9 * vS.y * vS.y) + INK * line * mix(.28, .72, vS.w) + INK * num * .5 + PALE * (line * mix(.5, 1.2, vS.w) + inside * .16) * flash + pick * (INK * line * .8 + inside * vec3(.18, .34, .62));
  o = vec4(c * uK * (1. - .8 * haze(vW)), full * .8 * uK) * (1. - smoothstep(4700., 6000., distance(vW, uEye)));
}`] },
    *make({ data, feed }) {
      const C = new Uint16Array(bytes(data.c).buffer), O = new Int8Array(bytes(data.o).buffer), n = C.length / 2, a = new Float32Array(n * 12);
      for (let i = 0; i < n; i++) a.set([data.x + C[i * 2] / 4, data.z + C[i * 2 + 1] / 4, (Math.sin(i * 12.9898) * 43758.5453) % 1 * .5 + .5, 0, ...O.subarray(i * 8, i * 8 + 8)], i * 12);
      return { plots: feed(a, 12, [[4, 0], [4, 4], [4, 8]]) };
    },
    draw({ pass, state }) { pass('plot', state.plots, 6); },
  },

  buildings: { name: 'Buildings', hue: [.34, .88, 1], rest: 1, city: 1 },

  // Street traffic. Every car is a short streak that follows its street, read from a texture of street points in the vertex
  // shader. It is white when it comes toward the viewer and red when it drives away.

  cars: {
    name: 'Street traffic', hue: [1, .86, .62], rest: .6, city: .4,
    street: `float busy = size > .9 ? 1. : size > .5 ? .55 : 0.; float pack = .7 + .3 * sin(dot(w.xz, vec2(.011, .013)) + uT * 1.3);
  return vec4((vec3(1., .50, .24) * .34 * pack + vec3(1., .93, .8) * exp(-s * 3.) * 1.2) * busy * k * min(1., 2300. / distance(w, uEye)), 0.);`,
    pass: { car: [`
layout(location = 0) in vec4 a; layout(location = 1) in vec4 b; uniform highp sampler2D uWay; out vec3 vQ; flat out vec4 vC;
vec2 carsAt(float q) { float i = clamp(floor(q), 0., a.y - 2.); int n = int(a.x + i); return mix(texelFetch(uWay, ivec2(n & 255, n >> 8), 0).xy, texelFetch(uWay, ivec2((n + 1) & 255, (n + 1) >> 8), 0).xy, clamp(q - i, 0., 1.)); }
void main() {
  int i = gl_VertexID % 6; vec2 c = vec2(i == 1 || i == 2 || i == 4 ? 1. : 0., i == 2 || i == 4 || i == 5 ? 1. : -1.);
  float d0 = distance(carsAt(a.z), uRoot), on = own(d0); if (uS < 0. || on < 0.) { gl_Position = vec4(2.); return; }

  // A car starts from rest when the ring passes it.

  float last = a.y - 1., q = mod(a.z + a.w * (on - (1. - exp(-1.6 * on)) / 1.6), last), way = sign(a.w), end = min(q, last - q);
  vec2 h = carsAt(q), t = carsAt(clamp(q - way * b.x, 0., last)), dir = carsAt(min(q + .5, last)) - carsAt(max(q - .5, 0.)); dir = dir * way / max(length(dir), 1e-3);
  vec2 off = vec2(-dir.y, dir.x) * b.y; h += off; t += off; vec3 H = vec3(h.x, ground(h) + 2., h.y), L = vec3(t.x, ground(t) + 2., t.y); float d = distance(H.xz, uRoot);
  vec4 A = uVP * vec4(L, 1.), B = uVP * vec4(H, 1.); if (A.w < 1. || B.w < 1. || d < uFront) { gl_Position = vec4(2.); return; }
  vec2 e = (B.xy / B.w - A.xy / A.w) * uPx; float len = length(e), r = clamp(3. / (uPxm * B.w), .95, 1.75) * uDpr * b.z * (1. + 1.3 * exp(-on * 3.)), R = r * 2.6; vec2 x = len > .01 ? e / len : vec2(1., 0.), y = vec2(-x.y, x.x);
  float along = mix(-R, len + R, c.x); vec4 P = B; P.xy = (A.xy / A.w * uPx + x * along + y * c.y * R) / uPx * B.w;
  vQ = vec3(along / r, c.y * 2.6, len / r); float come = smoothstep(-.12, .12, dot(dir, normalize(uEye.xz - H.xz)));
  vC = vec4(mix(vec3(1., .10, .055), vec3(1., .90, .70), come) * smoothstep(0., 2., end) * (1. - .55 * haze(H)), exp(-on * 2.4)); vC *= pow(min(1., 2300. / distance(H, uEye)), 2.); gl_Position = P;
}`, `
in vec3 vQ; flat in vec4 vC; uniform float uGhost; out vec4 o;
void main() {
  float u = clamp(vQ.x, 0., vQ.z), r = length(vec2(vQ.x - u, vQ.y)), t = vQ.z > .01 ? u / vQ.z : 1., nose = length(vec2(vQ.x - vQ.z, vQ.y));
  float body = (1. - smoothstep(.55, 1.15, r)) * (.35 + .65 * t), glow = exp(-r * 1.5) * .42 * smoothstep(2.6, 1.8, r) * (.3 + .7 * t);
  vec3 c = vC.rgb * (body * 1.25 + glow) + vec3(1.) * vC.r * exp(-nose * nose * 2.4) * .55 * vC.g;
  o = vec4((c + PALE * vC.a * (body + glow)) * uK * uGhost, 0.);
}`] },
    *make({ gl, feed, texture, seg, at, ground, W, H, eye }) {
      const STEP = 12, xy = [], cars = [], rnd = (s => () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, ((s ^ s >>> 13) >>> 0) / 4294967296))(77), runs = [];
      let line = null; const seen = (x, z) => { const p = at(x, ground(x, z), z); return p && p[0] > -40 && p[0] < W + 40 && p[1] > -10 && p[1] < H + 30; };
      const close = () => {
        if (!line || line.p.length < 2) return; const { p, kind } = line, out = [p[0]]; let left = STEP;
        for (let i = 1; i < p.length; i++) { let [x, z] = p[i - 1], L = Math.hypot(p[i][0] - x, p[i][1] - z), done = 0; while (L - done >= left) { done += left; out.push([x + (p[i][0] - x) * done / L, z + (p[i][1] - z) * done / L]); left = STEP; } left -= L - done; }

        // Only the stretch in the picture gets cars.

        const vis = out.map(q => seen(...q)); let a = vis.indexOf(true), b = vis.lastIndexOf(true); if (a < 0) return; a = Math.max(0, a - 6); b = Math.min(out.length - 1, b + 6); if (b - a < 8) return;
        runs.push({ from: xy.length / 2, n: b - a + 1, kind }); for (let i = a; i <= b; i++) xy.push(...out[i]);
      };
      for (let i = 0; i < seg.length; i += 5) {
        const [x, z, X, Z, k] = seg.subarray(i, i + 5), e = line?.p.at(-1); if (k > 1) continue;
        if (!e || line.kind !== k || e[0] !== x || e[1] !== z) { close(); line = { p: [[x, z]], kind: k }; }
        line.p.push([X, Z]); if (i % 4000 === 0) yield;
      }
      close();

      // Far streets need fewer cars, because their lights run together there.

      yield;
      const plan = []; for (const r of runs) { const gap = r.kind ? 28 : 13; for (let q = rnd() * gap / STEP; q < r.n - 1.02; q += gap / STEP * (.4 + 1.2 * rnd())) { const i = (r.from + Math.floor(q)) * 2, near = Math.min(1, 2300 / Math.hypot(xy[i] - eye[0], eye[1], xy[i + 1] - eye[2])); if (rnd() < Math.max(.42, near * near)) plan.push([r, q]); } }
      const fit = Math.min(1, 11000 / plan.length);
      for (const [r, q] of plan) if (rnd() < fit) cars.push(r.from, r.n, q, (rnd() < .5 ? 1 : -1) * (r.kind ? 1.7 + rnd() * 1.1 : 2.3 + rnd() * 1.5), (r.kind ? .8 : 1.2) + rnd() * .5, r.kind ? 6 : 6 + (rnd() < .5 ? 6 : 0), r.kind ? .85 : 1.05, 0);
      const rows = Math.ceil(xy.length / 512), all = new Float32Array(rows * 512); all.set(xy);
      return { cars: feed(new Float32Array(cars), 8, [[4, 0], [4, 4]]), way: texture(all, 256, rows, gl.RG32F, gl.RG, gl.FLOAT, false) };
    },
    draw({ gl, pass, state, bind }) {
      const go = ghost => pass('car', state.cars, 6, set => { set('1i', 'uWay', bind(state.way)); set('1f', 'uGhost', ghost); });
      go(1); gl.disable(gl.DEPTH_TEST); go(.22);
    },
  },

  // The maglev. Each line draws itself along its route, both ways from its place nearest the Root, and trains run on it. The
  // stations light up as the line reaches them.

  maglev: {
    name: 'Maglev', hue: [1, .58, .13], rest: .6, city: .42,
    pass: {
      line: [`
layout(location = 0) in vec3 a; layout(location = 1) in vec3 b; layout(location = 2) in vec4 s; layout(location = 3) in vec2 more;
out vec4 vS; out vec3 vW; flat out vec3 vM;
void main() {
  int i = gl_VertexID % 6; vec2 c = vec2(i == 1 || i == 2 || i == 4 ? 1. : 0., i == 2 || i == 4 || i == 5 ? 1. : -1.);
  vec4 A = uVP * vec4(a, 1.), B = uVP * vec4(b, 1.); float w = 0.;
  if (uS < 0. || A.w < 1. || B.w < 1.) { gl_Position = vec4(2.); return; }
  vec2 dir = normalize((B.xy / B.w - A.xy / A.w) * uPx + 1e-5), n = vec2(-dir.y, dir.x);
  vec4 P = mix(A, B, c.x); vW = mix(a, b, c.x);
  float core = clamp(6. / (uPxm * uDpr * distance(vW, uEye)), .75, 2.) * uDpr;
  vS = vec4(mix(s.x, s.y, c.x), mix(s.z, s.w, c.x), c.y * 6., core); vM = vec3(more, 0.);
  P.xy += (n * c.y + dir * (c.x * 2. - 1.) * .15) * core * 6. / uPx * P.w; gl_Position = P;
}`, `
in vec4 vS; in vec3 vW; flat in vec3 vM; uniform float uGhost; out vec4 o;
void main() {
  float d = distance(vW.xz, uRoot), on = uS - reach(vM.x) - 1.05 * reach(vS.x);
  if (on < 0. || d < uFront) discard;
  float x = abs(vS.z), core = 1. - smoothstep(.75, 1.25, x), halo = exp(-x * .95) - .0033;
  float behind = mod(uT * 520. - vS.y, vM.y), train = exp(-behind / 150.), nose = exp(-behind / 34.), head = exp(-on * 6.);
  vec3 c = AMBER * (core * .95 + halo * .34) + mix(AMBER, PALE, .35) * (core * 1.2 + halo * .9) * train + PALE * (core + halo) * (nose * 1.3 + head * 1.6);
  o = vec4(c * uGhost * mix(uK, 1., max(nose, head) * step(.05, uK)) * (1. - .45 * haze(vW)), 0.);
}`],
      stop: [`
layout(location = 0) in vec3 a; layout(location = 1) in vec2 s; out vec2 vQ; flat out vec2 vT;
void main() {
  int i = gl_VertexID % 6; vec2 c = vec2(i == 1 || i == 2 || i == 4 ? 1. : -1., i == 2 || i == 4 || i == 5 ? 1. : -1.);
  float on = uS - reach(s.y) - 1.05 * reach(s.x), d = distance(a.xz, uRoot);
  if (uS < 0. || on < 0. || d < uFront) { gl_Position = vec4(2.); return; }
  float r = clamp(26. / (uPxm * uDpr * distance(a, uEye)), 2.6, 6.5) * uDpr * (1. + 2.2 * exp(-on * 5.)) * 2.4;
  vec4 P = uVP * vec4(a, 1.); P.xy += c * r / uPx * P.w; vQ = c * 2.4; vT = vec2(on, 1. - .5 * haze(a)); gl_Position = P;
}`, `
in vec2 vQ; flat in vec2 vT;  out vec4 o;
void main() {
  float r = length(vQ), in1 = 1. - smoothstep(.9, 1.05, r), ring = in1 * smoothstep(.52, .66, r);
  o = vec4((mix(AMBER, PALE, .55) * ring * 1.3 + PALE * (1. - smoothstep(.2, .34, r)) + AMBER * exp(-r * 1.7) * .5 * step(1., r)) * vT.y * uK + uK * PALE * exp(-vT.x * 5.) * exp(-r * 1.5), in1 * .85 * vT.y * uK);
}`],
    },
    *make({ data, feed, far }) {
      const seg = [], where = [];
      for (const l of data.lines) {
        const n = l.length / 3, u = [0]; let near = 0;
        for (let i = 1; i < n; i++) u.push(u[i - 1] + Math.hypot(l[i * 3] - l[i * 3 - 3], l[i * 3 + 1] - l[i * 3 - 2], l[i * 3 + 2] - l[i * 3 - 1]));
        for (let i = 1; i < n; i++) if (far(l[i * 3], l[i * 3 + 2]) < far(l[near * 3], l[near * 3 + 2])) near = i;
        const L = u[n - 1], closed = Math.hypot(l[0] - l[n * 3 - 3], l[2] - l[n * 3 - 1]) < 30, late = Math.max(0, far(l[near * 3], l[near * 3 + 2]) - 250), gap = L / Math.max(1, Math.round(L / 2300));
        const way = v => { const a = Math.abs(v - u[near]); return closed ? Math.min(a, L - a) : a; };
        for (let i = 1; i < n; i++) {
          const A = l.slice(i * 3 - 3, i * 3), B = l.slice(i * 3, i * 3 + 3), cut = Math.max(1, Math.ceil((u[i] - u[i - 1]) / 300));
          for (let k = 0; k < cut; k++) {
            const p = A.map((q, j) => q + (B[j] - q) * k / cut), q = A.map((v, j) => v + (B[j] - v) * (k + 1) / cut), a = u[i - 1] + (u[i] - u[i - 1]) * k / cut, b = u[i - 1] + (u[i] - u[i - 1]) * (k + 1) / cut;
            seg.push(...p, ...q, way(a), way(b), a, b, late, gap); where.push([...p, way(a), late]);
          }
        }
      }
      const nets = feed(new Float32Array(seg), 12, [[3, 0], [3, 3], [4, 6], [2, 10]]);
      const stops = feed(new Float32Array(data.stations.flatMap(([x, y, z]) => { let b = null, m = 1e9; for (const w of where) { const d = Math.hypot(w[0] - x, w[2] - z); if (d < m) { m = d; b = w; } } return [x, y + 4, z, b[3], b[4]]; })), 5, [[3, 0], [2, 3]]);
      return { nets, stops };
    },
    draw({ gl, pass, state }) {
      pass('line', state.nets, 6, set => set('1f', 'uGhost', .6));
      gl.disable(gl.DEPTH_TEST); pass('line', state.nets, 6, set => set('1f', 'uGhost', .4)); pass('stop', state.stops, 6);
    },
  },

  // Neon. Signs, name boards and holo billboards strike like neon tubes when the ring passes, and the walls and streets round
  // them take their color.

  neon: {
    name: 'Neon signs', hue: [1, .14, .74], rest: .75, city: .4,
    pass: {
      sign: [NEON + `
layout(location = 0) in vec3 a; layout(location = 1) in vec4 b;
out vec2 vQ; flat out vec4 vB; flat out vec4 vD;
void main() {
  int i = gl_VertexID % 6; vec2 c = vec2(i == 1 || i == 2 || i == 4 ? 1. : -1., i == 2 || i == 4 || i == 5 ? 1. : -1.);
  float d = distance(a.xz, uRoot), r = h1(a.x * .37 + a.z * .73 + a.y), t = own(d) - .35 * r, kind = floor(b.w / 10.), on = neonStrike(t, r);
  if (uS < 0. || on <= 0. || d < uFront) { gl_Position = vec4(2.); return; }
  on *= 1. - .8 * step(.93, r) * step(h1(floor(uT * 11.) + r * 77.), .35) * step(.5, fract(uT * .13 + r * 9.));
  vec2 half_ = b.yz * .5; float glow = kind < .5 ? min(half_.x, half_.y) * .7 : min(half_.x, half_.y) * 2.2 + 2. * uPxm * distance(a, uEye);
  vec2 q = c * (half_ + glow); vec3 n = vec3(cos(b.x), 0., sin(b.x)), u = vec3(n.z, 0., -n.x), e = normalize(uEye - a), p = a + n * 3. + u * q.x + vec3(0., q.y, 0.);
  vec4 P = uVP * vec4(p, 1.), Q = uVP * vec4(p + e * (half_.x + 16.), 1.); P.z = Q.z / max(Q.w, 1.) * P.w;
  vQ = q; vB = vec4(half_, kind, mod(b.w, 10.)); vD = vec4(t, r, on * (1. - .7 * haze(a)), glow); gl_Position = P;
}`, NEON + `
in vec2 vQ; flat in vec4 vB; flat in vec4 vD; out vec4 o;
float arc(float r, float at, float w) { return 1. - smoothstep(w, w * 1.8, abs(r - at)); }
void main() {
  vec2 H = vB.xy, e = abs(vQ) - H; float px = max(fwidth(vQ.y), .001), out_ = length(max(e, 0.)), in_ = max(e.x, e.y), body = 1. - smoothstep(-px, 0., in_);
  vec3 C = neonHue(vB.w), D = neonHue(mod(vB.w + 1. + floor(vD.y * 2.99), 4.)), hot = mix(C, vec3(1.), .62), c = vec3(0.); float cover = 0.;
  float halo = exp(-max(out_, 0.) / vD.w * 3.4) - .034;
  if (vB.z < .5) {
    vec2 q = vQ / H.y; float show = floor(uT * .16 + vD.y * 7.), k = floor(h1(show + vD.y * 53.) * 4.99), w = px / H.y * 1.1, turn = fract(uT * .16 + vD.y * 7.);
    q.x += .12 * step(turn, .05) * (h1(floor(q.y * 9.) + floor(uT * 20.)) - .5) * 4.;
    float L = length(q), A = 0., Z = 0.;
    if (k < 1.) { float lid = length(vec2(q.x, abs(q.y) + .75)) - 1.42; A = arc(lid, 0., w * 1.3); Z = (1. - smoothstep(.44, .44 + w, L)) * step(.2, L) * step(lid, 0.) + arc(L, .55, w) * step(lid, 0.); }
    else if (k < 2.) { vec2 g = vec2(q.x * .9 + .15, (q.y + .10 * sin(q.x * 3. - uT * 3.)) * 1.); float f = length(vec2(g.x, abs(g.y) + .55)) - 1.05, tail = max(abs(g.y) - (-g.x - .78) * 1.1, max(-g.x - 1.35, g.x + .78)); A = 1. - smoothstep(0., w, min(f, tail)); Z = step(f, -.12) * step(.5, fract(g.x * 3.2)) * step(g.x, .4); A *= 1. - .7 * Z - step(length(g - vec2(.62, .12)), .09); }
    else if (k < 3.) { vec2 g = vec2(q.x / 1.667 * 1.5 + 1.5, q.y * .5 + .5) * vec2(1., 1.); float j = floor(g.x); vec2 f = vec2(fract(g.x) * 1.0, (g.y - .16) / .68); A = f.y > 0. && f.y < 1. ? glyph(vec2(f.x, f.y), j * 3.1 + show + vD.y) : 0.; }
    else if (k < 4.) { float an = atan(q.y, q.x + 1e-4) / 6.2832; A = arc(L, .78, .05) * step(.22, fract(an * 3. + uT * .12)); Z = arc(L, .50, .07) * step(.5, fract(an * 2. - uT * .2)) + 1. - smoothstep(.2, .2 + w, L); }
    else { float j = floor((q.x + 1.667) * 4.2), v = .2 + .75 * abs(sin(uT * (1.1 + h1(j)) + j * 2.1)); A = step(q.y * .55 + .5, v) * step(.22, fract((q.x + 1.667) * 4.2)) * step(-.82, q.y); Z = A * step(v - .16, q.y * .55 + .5); }
    float lines = .82 + .18 * smoothstep(-.3, .3, sin(vQ.y / max(px * 4., H.y * .05) * 6.28)), rim = smoothstep(-px * 2.2, -px * 1.2, in_) * body;
    c = body * ((C * .30 * (1. - .4 * q.y) + mix(C, vec3(1.), .28) * A * 1.25 + mix(D, vec3(1.), .25) * Z * 1.25) * lines + hot * rim * 1.1) + C * halo * (1. - body) * .55; cover = body * .82;
  } else if (vB.z < 2.5) {
    bool up = vB.z < 1.5; vec2 q = (vQ + H) / (2. * min(H.x, H.y)); float n = max(1., floor((up ? H.y / H.x : H.x / H.y) + .5)), ch = 2. * min(H.x, H.y) / px;
    float line = up ? (H.y - vQ.y) / (2. * H.y) * n : q.x / (H.x / H.y) * n, j = floor(line), run = up ? 0. : floor(uT * 1.4) * step(.6, vD.y);
    vec2 f = up ? vec2(q.x, 1. - fract(line)) : vec2(fract(line), q.y); f = (f - .5) / .74 + .5; f.x = f.x * .94 + .1;
    float ink = f.x > 0. && f.x < 1. && f.y > 0. && f.y < 1. ? glyph(f, h1(j + run + vD.y * 41.)) : 0.; ink = mix(.36, ink, smoothstep(4.5, 7., ch));
    float rim = smoothstep(-px * 2., -px * 1.1, in_) * body; rim *= smoothstep(5., 8., ch);
    c = body * (C * .22 + hot * ink * 1.35 + mix(C, vec3(1.), .3) * rim * 1.1) + C * halo * (1. - body) * .75; cover = body * .8;
  } else { c = body * mix(C, vec3(1.), .35) * 1.15 + C * halo * (1. - body) * .7; cover = body * .5; }
  float young = exp(-max(vD.x, 0.) * 2.4);
  o = vec4((c * vD.z + PALE * (body * .7 + halo * .5) * young * min(vD.z, 1.)) * uK, cover * min(vD.z, 1.) * uK);
}`],
      tube: [NEON + `
layout(location = 0) in vec3 a; layout(location = 1) in vec2 b; out vec2 vQ; flat out vec4 vD; flat out float vC;
void main() {
  int i = gl_VertexID % 6; vec2 c = vec2(i == 1 || i == 2 || i == 4 ? 1. : -1., i == 2 || i == 4 || i == 5 ? 1. : 0.);
  float d = distance(a.xz, uRoot), r = h1(a.x + a.z * .31), t = own(d) - .25 * r, D = distance(a, uEye);
  if (uS < 0. || t < 0. || d < uFront) { gl_Position = vec4(2.); return; }
  vec3 e = normalize(uEye - a), p = a + vec3(0., c.y * b.x * min(t / .35, 1.), 0.); vec4 P = uVP * vec4(p, 1.), Q = uVP * vec4(p + e * 14., 1.); P.z = Q.z / max(Q.w, 1.) * P.w;
  float core = clamp(2200. / D, .75, 1.2) * uDpr; P.x += c.x * core * 6. / uPx.x * P.w; vQ = vec2(c.x * 6., c.y); vD = vec4(t, r, neonStrike(t, r) * (1. - .75 * haze(a)), 0.); vC = b.y; gl_Position = P;
}`, NEON + `
in vec2 vQ; flat in vec4 vD; flat in float vC; out vec4 o;
void main() { float x = abs(vQ.x), core = 1. - smoothstep(.7, 1.3, x), halo = exp(-x * .8) - .008, run = exp(-fract(vQ.y - uT * .35 - vD.y) * 7.); vec3 C = neonHue(vC); o = vec4((mix(C, vec3(1.), .35) * core * (.75 + .6 * run) + C * halo * .5 + PALE * (core + halo) * exp(-vD.x * 2.5)) * vD.z * uK, 0.); }`],
    },
    glsl: NEON_AREA,
    wall: `
  vec3 C = neonArea(w.p.xz); float in1 = smoothstep(0., .5, s), young = exp(-s * 1.8), low = exp(-max(w.size.y - w.top, 0.) / 38.);
  return vec4(k * in1 * C * (w.edge * (.20 + .22 * w.high + .6 * young) + (w.roof ? .03 : low * .30 + .02)) * (1. - .4 * w.far), in1 * (.25 * k + .22 * smoothstep(.75, 1., k)));`,
    street: `return vec4(k * neonArea(w.xz) * size * (.55 + 1.2 * exp(-s * 2.)) * smoothstep(0., .3, s), 0.);`,
    *make({ data, feed }) {
      return {
        signs: feed(new Float32Array(data.signs.flatMap(([x, y, z, a, w, h, k]) => [x, y, z, a / 128 * Math.PI, w, h, k])), 7, [[3, 0], [4, 3]]),
        tubes: feed(new Float32Array(data.tubes.flat()), 5, [[3, 0], [2, 3]]),
      };
    },
    draw({ pass, state }) { pass('tube', state.tubes, 6); pass('sign', state.signs, 6); },
  },

  // The windows switch on one by one, and warm light lies on the streets. They stand on the finished city's window grid
  // (3.2 by 3.6 m, instances.js). Where one would be narrower than 4 pixels, the grid doubles.

  lights: {
    name: 'Building lights', hue: [1, .74, .38], rest: .8, city: .55,
    wall: `
  if (w.roof) return vec4(0.);
  float px = w.px / uDpr; vec2 cell = vec2(3.2, 3.6) * exp2(max(ceil(log2(4. * px / 3.2)), 0.)), q = vec2(w.u, w.p.y) / cell, i = floor(q), f = fract(q);
  float r = h2(i + w.id * 1.7), on = step(r, .54 + .26 * w.seed) * smoothstep(0., .12, s - 1.7 * fract(r * 57.) * fract(r * 57.)), kind = h2(i.yx + w.id);
  float pane = mix(.62, step(.18, f.x) * step(f.x, .82) * step(.24, f.y) * step(f.y, .80), smoothstep(2.5, 4., cell.x / px));
  vec3 tone = kind < .84 ? vec3(1., .54, .15) : kind < .95 ? PALE * .8 : CYAN;
  return vec4(k * (tone * on * pane * (1.1 + .9 * exp(-s * 1.2)) * (.7 + .3 * w.high) + WARM * .16 * exp(-w.up / 45.) * smoothstep(0., .6, s)), 0.);`,
    street: `return vec4(k * AMBER * size * .75 * smoothstep(0., .45, s), 0.);`,
  },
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
// after a stall the picture goes on from where it stood. away is the time a hidden tab missed. left is how many seconds the
// load still takes, as the page guesses it. ready says the map is ready now. In a replay from names the moment
// of the timeline to play from, seek is a time to stop at, and readyAt is when the map counts as ready.

const STEP = 100, RINGS = 3, UNIT = { land: 2, own: 3 };
let size = null, bar = null, T = null, at = 0, since = 0, playing = true, readyAt = Infinity, stale = true, load = { left: 14, at: performance.now() }, jump = null;
onmessage = ({ data: m }) => {
  stale = true;
  if (m.size) { size = m.size; bar = m.bar ?? bar; }
  if (m.times) T = m.times;
  if (m.readyAt) readyAt = m.readyAt;
  if (m.away && playing) at += m.away / 1000;
  if (m.left !== undefined) load = { left: m.left, at: performance.now() };
  if (m.ready) { readyAt = at; load.left = 0; }
  if (m.canvas) { playing = false; bar = m.bar; start(m).catch(e => postMessage({ failed: String(e) })); }
  if (m.from) { jump = m.from; since = performance.now(); playing = true; }
  if (m.seek !== undefined) { at = m.seek; jump = null; playing = false; }
  if (m.play !== undefined) { since = performance.now(); playing = m.play; }
};

async function start({ canvas, data, extra, layers, born, root, foot, eye, target, fov, dpr, replay }) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) throw new Error('no WebGL2 in a worker');
  canvas.addEventListener('webglcontextlost', () => postMessage({ failed: 'the graphics context was lost' }));
  const get = url => fetch(url, { priority: 'high' }).then(r => { if (!r.ok) throw new Error(`${url} ${r.status}`); return r; }), files = Promise.all([get(data).then(r => r.arrayBuffer()), get(extra).then(r => r.json())]);

  // The layers that color walls or streets do so inside the shaders of those.

  const hooks = kind => layers.filter(id => LAYERS[id][kind]), wired = (src, kind, args, call, dist) => {
    const ids = hooks(kind), KIND = kind.toUpperCase();
    return src.replace(`/*${KIND}*/`, () => ids.map(id => `uniform float uS_${id}, uK_${id};\n${LAYERS[id].glsl ?? ''}\nvec4 ${kind}_${id}(${args}, float s, float k) {${LAYERS[id][kind]}\n}`).join('\n'))
      .replace(`/*${KIND}S*/`, () => ids.map(id => `if (uS_${id} > 0.) { float s = uS_${id} - reach(${dist}); if (s > 0.) { vec4 q = ${kind}_${id}(${call}, s, uK_${id}); c = c * (1. - q.a) + q.rgb; } }`).join('\n  '));
  };
  const sources = { ...PASS };
  sources.street = [PASS.street[0], wired(PASS.street[1], 'street', 'vec3 w, float size, float d', 'vW, size, d', 'd')];
  sources.block = [PASS.block[0], wired(PASS.block[1], 'wall', 'Wall w', 'w', 'dist')];
  for (const id of layers) for (const [k, src] of Object.entries(LAYERS[id].pass ?? {})) sources[`${id}.${k}`] = src;
  const progs = Object.fromEntries(Object.entries(sources).map(([name, src]) => {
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
    g.u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const k = gl.getActiveUniform(p, i).name.replace('[0]', ''); g.u[k] = gl.getUniformLocation(p, k); }
    return true;
  };

  // feed puts numbers on the card, one instance for each stride of them. parts lists the attributes as [numbers, first one].

  const none = gl.createVertexArray(), feed = (array, stride, parts, corners) => {
    const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, array, gl.STATIC_DRAW);
    parts.forEach(([n, from], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, from * 4); gl.vertexAttribDivisor(i, 1); });
    if (corners) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, corners);
    return { v, n: array.length / stride };
  };
  const texture = (pixels, w, h, inner, format, type, linear = true, unit = UNIT.own) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, type, pixels);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, linear ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_MAG_FILTER, linear ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const bind = t => { gl.activeTexture(gl.TEXTURE0 + UNIT.own); gl.bindTexture(gl.TEXTURE_2D, t); return UNIT.own; };

  // The land is flat at the foot of the Beanstalk until its heights are here.

  let map = [root[0] - 50, root[1] - 50, 100, 100], ground = () => foot;
  texture(new Float32Array([foot]), 1, 1, gl.R16F, gl.RED, gl.FLOAT, true, UNIT.land);
  const lay = ({ h, c, w, n, S, x, z }) => {
    const C = bytes(c), H = Float32Array.from(new Uint16Array(bytes(h).buffer), (h, i) => raised(h, C[i])), value = (i, j) => H[Math.min(n - 1, Math.max(0, j)) * w + Math.min(w - 1, Math.max(0, i))];
    texture(H, w, n, gl.R16F, gl.RED, gl.FLOAT, true, UNIT.land); map = [x - S / 2, z - S / 2, S * w, S * n];
    ground = (X, Z) => { const u = (X - x) / S, v = (Z - z) / S, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return (value(i, j) * (1 - a) + value(i + 1, j) * a) * (1 - b) + (value(i, j + 1) * (1 - a) + value(i + 1, j + 1) * a) * b; };
  };

  // Building parts lie in order of their distance from the Beanstalk, as the work starts near it. started gives how many
  // of them have begun at a time, so the rest cost nothing. Letters rise at the largest parts only.

  const FACES = 5, LETTERS = 9000, corners = gl.createBuffer(), far = (x, z) => Math.hypot(x - root[0], z - root[1]);
  gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, corners); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, Uint8Array.from({ length: FACES * 6 }, (_, i) => (i / 6 | 0) * 4 + [0, 1, 2, 0, 2, 3][i % 6]), gl.STATIC_DRAW);
  const row = (box, list) => {

    // A number holds the distance in eighths of a metre and the part's index, so the plain sort of numbers does.

    const N = box.length / 9, keys = Float64Array.from(list, i => Math.round(far(box[i * 9], box[i * 9 + 1]) * 8) * N + i).sort(), out = new Float32Array(keys.length * 9), dist = new Float32Array(keys.length);
    for (let k = 0; k < keys.length; k++) {
      const i = keys[k] % N;
      dist[k] = (keys[k] - i) / N / 8;
      for (let q = 0; q < 9; q++) out[k * 9 + q] = box[i * 9 + q];
    }
    return { ...feed(out, 9, [[4, 0], [4, 4], [1, 8]], corners), far: dist };
  };
  const started = ({ far, n }, build, t) => {
    const d = 2200 * (Math.exp((t - build) * EDGE / T.spread) - 1) + 5;
    let a = 0, b = n;
    while (a < b) { const m = a + b >> 1; if (far[m] <= d) a = m + 1; else b = m; }
    return a;
  };

  // The camera stands still from stands on. Then only the parts in its view draw, and inView picks them.

  let blocks = null, close = null, letters = null, streets = null, city = null, seg = null, shown = false;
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

  // A long street follows the ground, so it is cut into pieces of at most CUT metres.

  const CUT = 120, drape = seg => {
    const out = [];
    for (let i = 0; i < seg.length; i += 5) {
      const [x, z, X, Z, kind] = seg.subarray(i, i + 5), n = Math.max(1, Math.ceil(Math.hypot(X - x, Z - z) / CUT));
      for (let k = 0; k < n; k++) out.push(x + (X - x) * k / n, z + (Z - z) * k / n, x + (X - x) * (k + 1) / n, z + (Z - z) * (k + 1) / n, kind);
    }
    return new Float32Array(out);
  };

  // kit is what a layer gets to work with. at turns a place in the city into one on the screen in CSS pixels, seen from the
  // opening view, or false when it lies behind the camera. views also has the start of the flight, when the land comes. What depends on that view is made again for a new canvas size.

  const pause = () => new Promise(r => setTimeout(r, 0)), states = {}; let baked = null, turn = 0;
  const make = async () => {
    const mine = ++turn, W = canvas.width / dpr, H = canvas.height / dpr;
    const views = [1, .08].map(k => view(mix(eye0, eye, k), mix(at0, target, k), fov, W / H).vp).map(vp => (x, y, z) => { const w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15]; return w > 1 && [(1 + (vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w) * W / 2, (1 - (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w) * H / 2]; });
    for (const id of layers) {
      const work = LAYERS[id].make?.({ gl, feed, texture, far, reachOf: d => T.ring / EDGE * Math.log(1 + d / 2200), at: views[0], views, W, H, narrow: W < 760, eye, seg, ground: (x, z) => ground(x, z), data: baked[id] });
      if (!work) continue;
      for (let end = performance.now() + 4;;) {
        const { done, value } = work.next();
        if (done) { states[id] = value; break; }
        if (performance.now() > end) { await pause(); if (mine !== turn) return; end = performance.now() + 4; }
      }
      await pause(); if (mine !== turn) return;
    }
  };

  // Each step is its own task, so frames run in between.

  files.then(async ([buf, json]) => {
    const d = unpack(buf), n = d.box.length / 9, first = k => Uint32Array.from({ length: Math.min(n, k) }, (_, i) => i);
    baked = json; lay(json.land); seg = d.seg;
    await pause(); streets = feed(drape(seg), 5, [[4, 0], [1, 4]]); blocks = row(d.box, first(n));
    await pause(); letters = row(d.box, first(LETTERS));
    await pause(); city = d.box; inView();
    await pause(); await make();
  }).catch(e => postMessage({ failed: String(e) }));
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL);

  // The bar. The page gives its place as [x, y, width] in CSS pixels. The names are white on black in one sheet, a row each.

  let board = null, sheet = null; const LINE = 24;
  const lines = () => {
    if (!bar) return;
    const n = layers.length, [x, y, w] = bar.map(q => q * dpr), narrow = canvas.width / dpr < 760, gapPx = 5 * dpr, piece = (w - gapPx * (n - 1)) / n, wide = 320 * dpr;
    if (!sheet) {
      const c = new OffscreenCanvas(wide, LINE * dpr * n), g = c.getContext('2d', { willReadFrequently: true });
      g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.font = `600 ${(narrow ? 13 : 15) * dpr}px system-ui, sans-serif`;
      layers.forEach((id, i) => { const y = (i + .5) * LINE * dpr, t = LAYERS[id].name; g.globalAlpha = 1; g.fillText(t, 0, y); const past = g.measureText(t).width + 9 * dpr; g.globalAlpha = .65; g.fillText(`${i + 1} of ${n}`, past, y); });
      sheet = texture(new Uint8Array(g.getImageData(0, 0, c.width, c.height).data.buffer), c.width, c.height, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, true);
    }
    const o = narrow ? [0, 0, canvas.width, (bar[1] + 105) * dpr, 0, 1, 0, 0] : [0, 0, 980 * dpr, 420 * dpr, 0, 0, 0, 0];
    for (let i = 0; i < n; i++) o.push(x + i * (piece + gapPx) - 9 * dpr, y - 9 * dpr, piece + 18 * dpr, 22 * dpr, 1, i, n, 0);
    for (let i = 0; i < n; i++) o.push(x, y + 12 * dpr, wide, LINE * dpr, 2, i, n, 0);
    board = feed(new Float32Array(o), 8, [[4, 0], [4, 4]]);
  };
  lines();

  // The first view looks at the Root alone, from low down and close. It flies to the opening view.

  const mix = (a, b, k) => a.map((q, i) => q + (b[i] - q) * k);
  const out = [eye[0] - root[0], eye[2] - root[1]], turned = -.5, near = 1500 / Math.hypot(...out);
  const eye0 = [root[0] + (out[0] * Math.cos(turned) - out[1] * Math.sin(turned)) * near, foot + 420, root[1] + (out[0] * Math.sin(turned) + out[1] * Math.cos(turned)) * near], at0 = [root[0], foot + 400, root[1]];

  // The pulses so far, each with the layers it brings and its number. In a replay the load counts as an even one that ends at
  // readyAt, so the list is the same each time.

  let pulses = [], hold = 0, shares = 0, filled = 0; const start0 = performance.timeOrigin - (born ?? performance.timeOrigin);

  // A layer is here once its data has come and its buffers are made. On a slow connection a pulse goes without the layers that
  // are not, and a later one brings them.

  const here = id => LAYERS[id].make ? !!states[id] : id === 'streets' || LAYERS[id].street && !LAYERS[id].wall ? !!streets : !!blocks;
  const send = (list, L, upto, p, more) => {
    for (let k = list.length; ; k++) {
      const when = L.first + k * L.gap; if (when > upto || when > L.final - 1e-6) return list;
      const out = list.reduce((n, q) => n + q.ids.length, 0), next = layers.slice(out, out + share(T, L, when, out, layers.length, p(when), more(when))), late = replay ? -1 : next.findIndex(id => !here(id));
      list.push({ at: when, ids: late < 0 ? next : next.slice(0, late) });
    }
  };
  const CYAN = [.34, .88, 1], hueOf = q => q?.ids.length ? LAYERS[q.ids.at(-1)].hue : CYAN;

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
    stale = !blocks || layers.some(id => LAYERS[id].make && !states[id]);
    const now = performance.now(), dt = Math.min(now - since, STEP) / 1000;
    if (playing) { at += dt; since = now; }
    if (size) { [canvas.width, canvas.height] = size; size = null; inView(); lines(); if (baked && city) make().catch(e => postMessage({ failed: String(e) })); }
    const P = timeline(T, readyAt, hold);
    if (replay) {
      pulses = send([], P, P.final < Infinity ? Infinity : at, w => Math.min(1, w / readyAt), w => readyAt - w);
      const q = pulses.find(q => q.ids.includes('buildings') && q.at < P.final - 1e-6); if (q) P.build = q.at + T.fall + T.wait;
      if (jump) { at = Number.isFinite(P[jump]) ? P[jump] : P.stands; jump = null; }
    }
    const t = Math.min(at, replay ? P.end : Infinity);

    // Between two messages of the page the time left runs down ever slower, so the share creeps on and never gets to 1.

    const elapsed = (start0 + now) / 1000, left = load.left * Math.exp(-(now - load.at) / 1000 / Math.max(load.left, .1));
    shares = replay ? Math.min(1, t / readyAt) : Math.max(shares, readyAt < Infinity ? 1 : elapsed / (elapsed + left));
    if (!replay) send(pulses, P, t, () => shares, () => left);

    // The reveal waits for a pulse with layers that is still in the air, and for layers that are here but have had no pulse.

    if (!replay && t < P.final) {
      const came = pulses.flatMap(q => q.ids).length, last = pulses.findLast(q => q.ids.length);
      hold = (came < layers.length && here(layers[came]) ? P.first + pulses.length * P.gap : last?.at ?? 0) + T.fall + .01;
    }
    const k = smoother((t - P.leave) / T.flight), cam = mix(eye0, eye, k), look = mix(at0, target, k), { vp, iv } = view(cam, look, fov, canvas.width / canvas.height);

    // Down are the pulses that have landed. A layer is at full strength until a pulse with a newer one lands and then falls to
    // its rest. The city stands back for the newest.

    const down = pulses.filter(q => q.at + T.fall <= t && q.at < P.final - 1e-6), rings = down.slice(-RINGS), landed = new Map();
    for (const q of pulses) for (const id of q.ids) if (q.at < P.final - 1e-6) landed.set(id, q);
    const newer = q => down.find(o => o.at > q.at && o.ids.length), strength = id => { const q = landed.get(id), n = q && newer(q), r = LAYERS[id].rest; return n ? r + (1 - r) * Math.exp(-(t - n.at - T.fall) / .7) : 1; };
    const cityOf = q => LAYERS[q.ids.at(-1)].city, before = down.slice(0, -RINGS).findLast(q => q.ids.length), city0 = before ? cityOf(before) : 1;
    let now0 = city0; const cities = [], hues = [], age = [];
    for (let i = 0; i < RINGS; i++) { const q = rings[i]; if (q?.ids.length) now0 = cityOf(q); cities.push(now0); hues.push(...hueOf(q)); age.push(q ? t - q.at - T.fall : -1); }
    const since0 = id => { const q = landed.get(id); return q ? t - q.at - T.fall : -1e4; }, landing = id => landed.has(id) ? landed.get(id).at + T.fall : 1e6;
    const streetAt = landing('streets'), buildAt = landing('buildings'), build = buildAt + T.wait;
    const air = t >= P.final ? pulses.find(q => q.at > P.final - 1e-6) ?? { at: P.final, ids: [] } : pulses.findLast(q => q.at <= t), fall = air && t >= air.at ? (t - air.at) / T.fall : 2, drop = fall <= 1 ? 5600 * (1 - fall) ** 1.35 : -1e5;
    const front = t < P.reveal ? -1 : 2200 * (Math.exp((t - P.reveal) * END / T.reveal) - 1);
    if (replay) postMessage({ at: t, line: P, playing: playing && t < P.end });
    if (t >= P.end) { if (!replay) { postMessage({ over: true }); return; } at = P.end; playing = false; }

    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const pass = (name, vao, count, n, { must, faces, hook, id, more } = {}) => {
      if (!usable(name, must)) return;
      const { p, u } = progs[name], f = (k, v) => { if (u[k]) gl.uniform1f(u[k], v); };
      gl.useProgram(p); gl.bindVertexArray(vao);
      gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniformMatrix4fv(u.uIV, false, iv); gl.uniform3fv(u.uEye, cam); gl.uniform2fv(u.uRoot, root); gl.uniform2f(u.uPx, canvas.width / 2, canvas.height / 2);
      gl.uniform1i(u.uLand, UNIT.land); gl.uniform4fv(u.uMap, map); gl.uniform3fv(u.uAge, age); gl.uniform3fv(u.uHue, hues); gl.uniform3fv(u.uPulse, hueOf(air)); gl.uniform3fv(u.uCity, cities);
      f('uT', t); f('uFront', front); f('uDpr', dpr); f('uPxm', 2 * Math.tan(fov * Math.PI / 360) * dpr / canvas.height); f('uDrop', drop); f('uRootY', foot); f('uCity0', city0); f('uStreetAt', streetAt); f('uBuildAt', buildAt);
      f('uRootAt', P.root); f('uStalkAt', P.stalk); f('uRingAt', P.ring); f('uRootFor', T.root); f('uStalkFor', T.stalk); f('uBuildFor', T.build); f('uRing', T.ring / EDGE); f('uSpread', T.spread / EDGE); f('uWait', T.wait);
      if (hook) for (const q of hooks(hook)) { f(`uS_${q}`, since0(q)); f(`uK_${q}`, strength(q)); }
      if (id) { f('uS', since0(id)); f('uK', strength(id)); }
      more?.((kind, k, ...v) => { if (u[k]) gl[`uniform${kind}`](u[k], ...v); });
      if (faces) gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_BYTE, 0, n); else if (n) gl.drawArraysInstanced(gl.TRIANGLES, 0, count, n); else gl.drawArrays(gl.TRIANGLES, 0, count);
    };
    gl.disable(gl.DEPTH_TEST); pass('back', none, 3, 0, { must: true });
    if (streets && t > streetAt) pass('street', streets.v, 6, streets.n, { hook: 'street' });
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); pass('spire', none, 128 * 35 * 6);

    // One part draws even before the work starts, so the shaders are in use before the page gets busy. Letters run .28 of
    // a building's time ahead of it.

    if (blocks) { const q = t >= P.stands && close || blocks; pass('block', q.v, FACES * 6, Math.max(1, started(q, build, t)), { faces: true, hook: 'wall' }); }
    gl.enable(gl.BLEND); gl.depthMask(false);

    // The layers in their order. A layer draws from the start of its pulse, so its shaders are in use when it lands. The stalk
    // stands in front of the land and behind the rest.

    const draw = id => {
      const L = LAYERS[id], q = landed.get(id); if (!L.draw || !states[id] || !q || t < q.at) return;
      L.draw({ gl, bind, state: states[id], pass: (name, buf, count, more) => pass(`${id}.${name}`, buf ? buf.v : none, count, buf ? buf.n : 0, { id, more }) });
      gl.enable(gl.DEPTH_TEST); gl.depthMask(false);
    };
    if (layers.includes('land')) draw('land');
    if (letters) pass('letters', letters.v, 24, Math.max(1, started(letters, build, t + .29 * T.build)), { faces: true });
    if (t < P.root + 1.7 * T.root) pass('sprout', none, 170 * 6);
    pass('stalk', none, 32 * 6);
    for (const id of layers) if (id !== 'land') draw(id);

    // The bar goes when the map is ready to show, with the title.

    if (board) {
      const n = layers.length, came = down.flatMap(q => q.ids).length, newest = came - 1, gone = Math.min(1, Math.max(0, 1 - (t - readyAt) / .5)), last = down.findLast(q => q.ids.length), full = readyAt < Infinity ? 1 : Math.min(.97, Math.max(shares, came / n));
      filled = replay ? full : filled + (full - filled) * (1 - Math.exp(-5 * dt));
      if (gone > 0) { gl.disable(gl.DEPTH_TEST); pass('bar', board.v, 6, board.n, { more: f => { f('1i', 'uNames', bind(sheet)); f('3fv', 'uInk', layers.flatMap(id => LAYERS[id].hue)); f('4f', 'uBar', filled * n, came, n, gone * Math.min(1, t / .6)); f('2f', 'uName', newest, last ? Math.min(1, (t - last.at - T.fall) / .3) : 0); } }); gl.enable(gl.DEPTH_TEST); }
    }
    gl.depthMask(true);
    if (!shown) { shown = true; postMessage({ shown: true }); }
    requestAnimationFrame(frame);
  };
  frame();
}
