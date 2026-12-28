// The Cinch: an older crater town of terraces under a pillowed roof, tied down to the bedrock by cables. Place, shapes,
// names and text are INVENTED.
//
// The town is built round its own center at pad level and stands in home, a group at X, Y, Z. The collar and the needle
// use the kit's shared material. The terraces and gardens lie below the ground, so their own deep material carries the
// light of the streets and looks the same in both light modes. The roof is a skin of pillows, and its south wedge is a
// separate mesh. It fades when the camera comes within OPEN_AT and looks down on the roof from more than RISE degrees,
// or stands inside. A tube-lev ride may cross the open bowl (bowl() and crossing() below).

import { PLAN, SITES } from '../layout.js';
import { network, ridesOf, routePath, trackEnds } from '../ride-path.js';
import * as solid from '../solid.js';

export const site = { ...SITES.cinch, accent: 0x4fa35a };

const FLOOR = -330, STEP = 28, DEEP = 27, INNER = 380, LEVELS = 14, RIM = 84, OPEN_AT = 2000, RISE = 19, TAU = Math.PI * 2;

// The roof has SEG pillows round and ROWS from the throat to the rim. Pillows CUT0 to CUT1 form the wedge.

const SEG = 96, ROWS = 12, CUT0 = 13, CUT1 = 35;
const ROOF = [[90, 22], [112, 56], [165, 98], [240, 130], [330, 150], [430, 156], [530, 149], [620, 131], [695, 105], [746, 78]];

// Small squares break the southern streets: the level and the angle from due south.

const SQUARES = [[3, -.52], [5, .34], [7, -.22], [9, .6], [10, -.62], [12, .14]];

// Strokes of the digits 0 to 9 on a grid 2 wide and 4 high: x, y, w, h.

const [T, M, B, TL, TR, BL, BR] = [[0, 1.75, 2, .5], [0, 0, 2, .5], [0, -1.75, 2, .5], [-.75, .9, .5, 1.3], [.75, .9, .5, 1.3], [-.75, -.9, .5, 1.3], [.75, -.9, .5, 1.3]];
const STROKES = [[T, B, TL, TR, BL, BR], [TR, BR], [T, TR, M, BL, B], [T, TR, M, BR, B], [TL, TR, M, BR], [T, TL, M, BR, B], [T, TL, M, BL, BR, B], [T, TR, BR], [T, M, B, TL, TR, BL, BR], [T, TL, TR, M, BR, B]];

// Codes of the inner material, in the kind slot of the look.

const FACE = 5, LEAF = 6, GARDEN = 7, WATER = 8, STREET = 9, STAIR = 10;

const treadY = r => r < INNER ? FLOOR : FLOOR + STEP * (Math.min(LEVELS - 1, Math.floor((r - INNER) / DEEP)) + 1);
const throat = y => 35 + 55 * Math.pow((Math.max(y, FLOOR) - FLOOR) / (22 - FLOOR), 2.1);

// The bowl in world meters. Y is the pad, the ground's mean height round the collar. Heights below count from Y.
// wall(y) is the radius of the terrace wall at height y, tread(r) the street's or garden's height at radius r, roof(r)
// the height of the roof's net and throat(y) the radius of the glass in the middle. The rock stands outside wall(y).
// fit(y) is a tube's height over the street in front of the wall it meets. 8 to 20 leaves both streets whole.
// A tube may pass from floor + 30 to top, KEEP meters or more from the center.

const KEEP = 150, BORE = 7.4;
let known = null;
export function bowl(at) {
  if (known?.at === at) return known;
  const { x: X, z: Z } = SITES.cinch, N = 96;
  let sum = 0, low = 1e9;
  for (let i = 0; i < N; i++) { const h = at(X + Math.cos(i / N * TAU) * 850, Z + Math.sin(i / N * TAU) * 850); sum += h / N; low = Math.min(low, h); }
  return known = {
    at, X, Y: sum, Z, low: low - sum, floor: FLOOR, step: STEP, deep: DEEP, inner: INNER, levels: LEVELS, keep: KEEP, top: -25, bore: BORE,
    wall: y => INNER + DEEP * Math.max(0, Math.min(LEVELS - 1, Math.floor((y - FLOOR) / STEP))),
    tread: treadY, throat, fit: y => (y - FLOOR) % STEP,
    roof: r => { const k = Math.max(1, ROOF.findIndex(p => p[0] >= r)), [a, h] = ROOF[k - 1], [b, j] = ROOF[k]; return h + (j - h) * Math.max(0, (r - a) / (b - a)); },
  };
}

// Where the rides with a cinch hint run through the bowl, or null when none does. all holds one crossing for each: s0 and
// s1 are the ride's meters at the two mouths in the terrace walls, s the point nearest the center and off its distance
// from it, y the tube's height there over Y. A line may end in the bowl. Its last mouth is then the track's end, and
// ends says which of the two are real mouths. deck is the stop that hangs in the bowl, DECK meters or more from a mouth.
//
// mouths holds the point and heading of every mouth, lo and hi the tubes' lowest and highest points over Y. pier is the
// footbridge from the outermost deck to the street: its heading a from the center, its radii r0 and r1 and the street's
// height y. gap(x, z) is the distance in plan from the nearest tube, deck or pier. The build leaves out the ties, trees
// and houses near it and opens the walls BORE meters round each mouth.

const DECK = 55, HALF = 34;

let found = null;
export function crossing(at) {
  if (found?.at === at) return found.hit;
  found = { at, hit: null };
  if (!SITES.cinch) return null;
  const rides = ridesOf(PLAN).filter(r => r.hints?.some(h => h.kind === 'cinch')), b = rides.length && bowl(at);
  const all = rides.map(ride => cross(ride, at, b)).filter(Boolean);
  if (!all.length) return null;
  const lines = all.map(c => c.line), decks = all.filter(c => c.deck).map(c => ({ ...c.deck, r: Math.hypot(c.deck.x - b.X, c.deck.z - b.Z) })).sort((p, q) => q.r - p.r);
  let pier = null;
  if (decks.length) {
    const { x, y, z, r } = decks[0], a = Math.atan2(z - b.Z, x - b.X), r1 = b.wall(y - b.Y - 2) - DEEP + 1.5;
    if (r1 - r > 24) { pier = { a, r0: r + 10, r1, y: b.tread(r1 + 2) }; lines.push(Array.from({ length: 12 }, (_, i) => { const q = r + (r1 + 14 - r) * i / 11; return [b.X + Math.cos(a) * q, b.Z + Math.sin(a) * q]; })); }
  }
  const wide = decks.length ? (x, z) => Math.min(...decks.map(d => Math.hypot(d.x - x, d.z - z))) < HALF + 6 : () => false;
  const gap = (x, z) => lines.flat().reduce((d, [a, c]) => Math.min(d, Math.hypot(a - x, c - z)), 1e9) - (wide(x, z) ? 8 : 0);
  return found.hit = { all, mouths: all.flatMap(c => c.mouths), lo: Math.min(...all.map(c => c.lo)), hi: Math.max(...all.map(c => c.hi)), pier, gap };
}

function cross(ride, at, b) {
  const path = routePath(ride, at, network(PLAN, at).all), { s, dist } = path.near(b.X, b.Z);
  const open = q => { const p = path.sample(q), y = p.y - b.Y; return y > FLOOR + 30 && y < b.top && Math.hypot(p.x - b.X, p.z - b.Z) < b.wall(y); };
  if (dist < KEEP || !open(s)) return null;
  const [from, to] = path.closed ? [-1e9, 1e9] : trackEnds(path);
  let s0 = s, s1 = s;
  while (s - s0 < 900 && s0 > from && open(s0 - .5)) s0 -= .5;
  while (s1 - s < 900 && s1 < to && open(s1 + .5)) s1 += .5;
  const ends = [s0 > from, s1 < to], halt = path.stops.find(o => o.s > (ends[0] ? s0 + DECK : from) && o.s < (ends[1] ? s1 - DECK : to));
  const line = [];
  for (let q = s0 - 12; q <= s1 + 12; q += 3) { const p = path.sample(q); line.push([p.x, p.z]); }
  const ys = [s0, s, s1].map(q => path.sample(q).y - b.Y);
  return { ride: ride.id, path, s, s0, s1, ends, line, off: dist, y: ys[1], lo: Math.min(...ys), hi: Math.max(...ys), mouths: [s0, s1].filter((_, i) => ends[i]).map(q => path.sample(q)), deck: halt ? { ...path.sample(halt.s), s: halt.s, name: halt.name } : null };
}

export default async function build(K) {
  const { THREE, V, HUE, at, rnd, lerp, ring, rest } = K, SOUTH = TAU / 4, NORTH = -TAU / 4, B = bowl(at), { X, Y, Z } = B, hit = crossing(at), O = new V(X, Y, Z);
  const home = new THREE.Group(), ground = (x, z) => at(X + x, Z + z) - Y, clear = (x, z, r) => !hit || hit.gap(X + x, Z + z) > r;
  home.position.copy(O);
  K.group.add(home);
  const polar = (r, a, y) => new V(Math.cos(a) * r, y, Math.sin(a) * r), lin = h => new THREE.Color(h);
  const turn = (a, b) => Math.abs(((a - b + Math.PI) % TAU + TAU) % TAU - Math.PI);
  K.place({
    name: 'The Cinch', kicker: 'Terraced crater town', district: site.district, at: new V(X, Y + 270, Z), view: { dist: 1760, az: 8, pol: 66 },
    text: 'Fourteen terraces of houses ring this old crater, with a garden on its floor. Air pressure pushes the quilted roof up, so steel cables cinch it down to the bedrock, straight through streets and back yards. Every cable has a number, and people here use it as their address. A mirror on the needle sends light down the glass shaft in the middle. Trams circle three of the terraces, lifts climb the cables, and most evenings end at the fountain.',
  });
  K.hole(X, Z, 812);

  // A list of flat faces with a color each. The corners run counterclockwise as seen from the lit side.

  function faces() {
    const pos = [], col = [];
    const F = {
      quad(a, b, c, d, k) { for (const p of [a, b, c, a, c, d]) { pos.push(p.x, p.y, p.z); col.push(k.r, k.g, k.b); } },
      flat: (r0, r1, a0, a1, y, k, y1 = y) => F.quad(polar(r0, a0, y), polar(r0, a1, y), polar(r1, a1, y1), polar(r1, a0, y1), k),
      wall: (r, a0, a1, y0, y1, k, r1 = r) => F.quad(polar(r, a0, y0), polar(r, a1, y0), polar(r1, a1, y1), polar(r1, a0, y1), k),
      into(S, kind, gloss = .1, glow = 0) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        S.add(g, { kind, gloss, glow });
      },
    };
    return F;
  }

  // ---------- the inner city ----------

  const mouths = hit?.mouths.map(m => [[m.x - X, m.y - Y, m.z - Z], m.dir].map(v => `vec3(${v.map(c => c.toFixed(4)).join(', ')})`)) ?? [];
  const inner = K.deepLit(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
    look: true, key: 'cinch inner',
    head: 'float soft(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3. - 2. * f); return mix(mix(cell(i), cell(i + vec2(1, 0)), f.x), mix(cell(i + vec2(0, 1)), cell(i + 1.), f.x), f.y); }',
    emit: `
      vec3 p = vWP - vec3(${X.toFixed(3)}, ${Y.toFixed(3)}, ${Z.toFixed(3)}), n = normalize(vWN), al = diffuseColor.rgb, add = vec3(0.);

      // The streets bring their own light, so most of the deep material's lamp shade goes.

      totalEmissiveRadiance -= al * mix(.09, .34, .5 + .5 * n.y * (gl_FrontFacing ? 1. : -1.)) * .9;
      ${mouths.map(([o, d]) => `{ vec3 q = p - ${o}; if (abs(dot(q, ${d})) < 30. && length(cross(q, ${d})) < ${BORE.toFixed(1)}) discard; }`).join(' ')}
      float spill = 0., k = vLook.w, r = length(p.xz), a = atan(p.z, p.x), lvl = floor((p.y - ${FLOOR}. + .3) / ${STEP}.), h = p.y - ${FLOOR}. - lvl * ${STEP}.;
      vec2 er = p.xz / max(r, 1.);
      float px = max(length(fwidth(p)), 1e-3);
      if (k > 4.5 && k < 5.5) {
        float side = step(abs(dot(n.xz, er)), .6), s = mix(a * r, r, side);
        vec2 q = vec2(s / 3.4, h / 4.), id = floor(q), f = fract(q);
        float shop = step(id.y, .5), near = 1. - smoothstep(1.1, 3.4, px), wall = step(abs(n.y), .5);
        float pane = step(mix(.24, .07, shop), f.x) * step(f.x, mix(.76, .93, shop)) * step(mix(.24, .06, shop), f.y) * step(f.y, .8) * step(h, 24.) * wall;
        float on = step(mix(.5, .16, shop), cell(id + lvl * 17.)) * (.35 + .9 * cell(id + 5.));
        float fine = 1. - smoothstep(.06, .3, px), bars = max(step(abs(f.x - .5), .025), step(abs(f.y - .58), .018)) * fine;
        float drape = 1. - .55 * fine * step(.6, cell(id + 71.)) * step(f.y, .55);
        al *= (1. - .7 * pane * near) * (1. - .35 * side);
        al *= 1. - .4 * step(.93, f.y) * wall * near;
        vec3 warm = mix(vec3(1., .62, .27), vec3(1., .84, .6), cell(id + 40.));
        add += warm * mix(.2 * wall * step(h, 24.) * (1. + shop), pane * on, near) * mix(.95, 1.1, shop) * mix(1., .62 * drape * (1. - .85 * bars), fine);

        // Close to a front: doors and signs on the ground floor, balconies on every second bay above.

        float bay = mod(id.x + lvl, 3.), low = shop * wall * fine, high = (1. - shop) * wall * fine * step(h, 23.) * step(mod(id.x + floor(h / 12.), 2.), .5);
        float door = low * step(bay, .5) * step(abs(f.x - .5), .17) * step(f.y, .7), jamb = low * step(bay, .5) * step(.17, abs(f.x - .5));
        vec3 paint = mix(vec3(.36, .1, .05), vec3(.05, .22, .2), step(.5, cell(id + 3.)));
        al = mix(al, paint, door); add *= 1. - .92 * max(door, jamb * step(f.y, .8));
        add += warm * door * step(abs(f.x - .5), .1) * step(.42, f.y) * step(f.y, .62) * .7;
        float sign = low * step(.84, f.y) * step(f.y, .97) * step(abs(f.x - .5), .4) * step(.35, cell(id + 12.));
        vec3 tint = cell(id + 6.) < .4 ? vec3(1., .5, .16) : cell(id + 6.) < .7 ? vec3(.25, .8, .5) : vec3(.9, .85, .7);
        al = mix(al, vec3(.03), sign); add += tint * sign * step(.42, cell(vec2(floor(q.x * 15.), id.x))) * step(.87, f.y) * step(f.y, .945) * .9;
        float rail = high * step(f.y, .34) * max(max(step(.315, f.y), step(f.y, .06)), step(fract(f.x * 13.), .2));
        al = mix(al, vec3(.05, .05, .045), rail); add *= 1. - rail;
        al *= 1. - .5 * high * step(.86, f.y);
        if (h > 25.4 && h < 26.9) { al = vec3(.09, .42, .12); add += al * .12; }
      }
      if (k > 5.5 && k < 6.5 && px < .12 && abs(n.y) < .98 && abs(dot(n, normalize(cameraPosition - vWP))) < .75 * soft(vec2(a * r, p.y) * 3.3 + p.xz)) discard;
      if (k > 5.5 && k < 6.5) al *= (.45 + .5 * soft(p.xz * 1.3 + p.y * 1.7) + .5 * soft(p.xz * 3.1 - p.y * 2.3)) * (.5 + .65 * max(n.y, 0.));
      if (k > 6.5 && k < 7.5) {
        float ringN = r < 130. ? 0. : r < 215. ? 1. : r < 300. ? 2. : 3., cnt = ringN < 1. ? 12. : ringN < 3. ? 24. : 48.;
        float g = a / ${TAU.toFixed(5)} * cnt, sect = floor(g), arc = abs(fract(g) - .5), kind = cell(vec2(sect, ringN * 7.) + 3.);
        float leafy = .55 + .5 * soft(p.xz / 9.) + .35 * soft(p.xz / 1.6), row = .5 + .5 * sin(r * 2.1), rowA = .5 + .5 * sin(a * r * 1.6);
        al = kind < .3 ? vec3(.1, .19, .06) * leafy : kind < .5 ? mix(vec3(.05, .13, .03), vec3(.2, .3, .07), row) : kind < .66 ? mix(vec3(.09, .06, .035), vec3(.12, .3, .07), rowA) : kind < .8 ? mix(vec3(.1, .2, .06), vec3(.46, .27, .12), smoothstep(.55, .7, soft(p.xz / 2.2))) : vec3(.06, .13, .06) * leafy;
        float w = max(px, .4), ways = max(max(1. - smoothstep(2.6, 2.6 + w, abs(r - 130.)), 1. - smoothstep(3.4, 3.4 + w, abs(r - 215.))), max(1. - smoothstep(2.6, 2.6 + w, abs(r - 300.)), smoothstep(364. - w, 364., r)));
        ways = max(ways, smoothstep(.5 - 2.2 / (r * ${TAU.toFixed(3)} / cnt) - w * cnt / r / 6., .5 - 2.2 / (r * ${TAU.toFixed(3)} / cnt), arc) * step(100., r));
        ways = max(ways, 1. - smoothstep(9., 9. + w, abs(p.x)));
        float basin = length(p.xz - vec2(0., 172.));
        ways = max(ways, 1. - smoothstep(38., 38. + w, basin));
        ways = max(ways, 1. - smoothstep(58., 58. + w, r));
        for (int i = 0; i < 4; i++) { float R = i < 1 ? 126. : i < 2 ? 210. : i < 3 ? 295. : 368., c = i < 1 ? 24. : i < 2 ? 36. : i < 3 ? 48. : 64., g2 = fract(a / 6.28319 * c + .5) - .5; vec2 d = vec2(g2 * 6.28319 / c * r, r - R); spill += 1.3 * exp(-dot(d, d) / 34.); }
        al = mix(al, vec3(.4, .35, .27) * (.85 + .3 * cell(floor(p.xz / 2.))), ways);
      }
      if (k > 7.5 && k < 8.5) {
        float wave = sin(r * .9 - uTime * 2.2 + sin(a * 60.) * 2.) * .5 + .5, fall = 1. - n.y;
        al = mix(vec3(.03, .13, .14), vec3(.62, .78, .76), .18 * wave + 2.2 * fall * (.4 + .6 * cell(vec2(floor(p.x / 1.1), floor((p.y + uTime * 7.) / 2.2)))));
        add += vec3(.02, .08, .09) + vec3(.42, .5, .48) * smoothstep(.2, .5, fall) * (.4 + .8 * soft(vec2(p.x * 1.4, (p.y + uTime * 7.) / 5.)));
      }
      if (k > 8.5 && k < 9.5) {
        float q = mod(r - ${INNER}., ${DEEP}.), along = a * (${INNER}. + ${DEEP}. * (lvl - .5));
        vec2 st = vec2(along / 3., q / 1.5); st.x += .5 * mod(floor(st.y), 2.);
        vec2 sf = abs(fract(st) - .5) * vec2(3., 1.5);
        float slab = 1. - smoothstep(.1, .5, px);
        al = al * mix(1., .72 + .3 * cell(floor(st)), slab) * (1. - .6 * slab * max(step(1.47, sf.x), step(.72, sf.y)));
        al *= mix(lvl < 5. ? vec3(1.25, .8, .58) : lvl < 10. ? vec3(.66, .92, 1.08) : vec3(1.2, 1.05, .72), vec3(.42, .56, .82), slab);
        spill += .4 * slab;
        float plaza = 0.;
        ${SQUARES.map(([l, q]) => `plaza = max(plaza, step(abs(lvl - ${l}.), .5) * step(abs(a - ${(SOUTH + q).toFixed(4)}) * r, 24.));`).join(' ')}
        if (q > 2. && q < 6.2) al = vec3(.06, .15, .04) * (.6 + .8 * soft(p.xz / 1.5));
        al = mix(al, vec3(.6, .54, .42) * (.8 + .3 * mod(floor(along / 4.) + floor(q / 4.), 2.)), plaza);
        spill += plaza * .9;
        vec2 d = vec2((fract(along / 17.) - .5) * 17., q - 7.4);
        spill += mix(3. * exp(-dot(d, d) / 24.), 1.7 * exp(-d.y * d.y / 34.), smoothstep(.8, 2.2, px)) + .75 * smoothstep(12., 24., q) * smoothstep(.25, .8, soft(vec2(along / 13., lvl * 7.)));
        float track = step(.5, mod(lvl + 1., 4.)) < .5 ? 1. : 0.;
        if (abs(q - 11.) < 2.2) al = mix(al, vec3(.02), track);
        al = mix(al, vec3(.04), (1. - track) * slab * step(abs(abs(q - 11.) - 1.), .07));
        add += vec3(1., .6, .25) * track * smoothstep(1., 2.5, px) * exp(-(q - 11.) * (q - 11.) / 9.) * .42;
        add += vec3(1., .55, .2) * .06 * smoothstep(1., 2.5, px);
        add += vec3(1., .62, .28) * track * (1. - smoothstep(.12, .12 + min(px, .5), abs(abs(q - 11.) - 1.7))) * .3;
      }
      if (k > 9.5) { al *= .62 + .5 * mix(.5, step(.5, fract(p.y / 1.4)), 1. - smoothstep(.4, 1.2, px)); spill += .4; }
      float ward = .26 + 1.1 * smoothstep(.25, .75, soft(vec2(a * 9., lvl * .55 + 3.)));
      if (r < 376.) ward = 1.;
      if (k > 5.5 && k < 6.5) spill += r > 380. ? .2 : .12;
      if (k > 5.5 && k < 6.5 && r > 380.) al = mix(al, al * vec3(1.3, .8, .7), smoothstep(.8, 2.5, px));
      float up = .5 + .5 * n.y, beat = .55 + .45 * cos(a * floor(r / 8.) * 3.);
      if (k > 8.5 && k < 9.5) beat = .85;
      vec3 L = vec3(.075, .062, .055) * (.4 + .6 * up);
      L += vec3(1., .6, .28) * (spill + (k > 4.5 && k < 5.5 ? .85 : k > 6.5 && k < 9.5 ? 0. : .4) * exp(-h / 3.6) * beat);
      L += vec3(.55, .33, .14) * .1 * smoothstep(-220., 90., p.y);
      float rays = .72 + .5 * pow(.5 + .5 * cos(a * 24.), 3.);
      L += vec3(1., .95, .82) * .85 * exp(-max(r - 90., 0.) / 190.) * rays * (.35 + .65 * up) * smoothstep(-120., -320., p.y);
      totalEmissiveRadiance += al * L * mix(1., ward, .75) + add * ward;`,
  });

  const inside = await K.part(async S => {
    const court = faces(), digits = faces(), leafGreen = lin(0x3fae4a);
    const cream = [0xc9bda4, 0xb7a27e, 0x9c8562, 0x8b8a84, 0xddd6c6, 0x86644a, 0x6f7a6c].map(lin), basalt = lin(0x4a4844), pave = lin(0x8a8172), stone = lin(0xbdb4a2), green = [0x3f7a35, 0x56913f, 0x2f5f32, 0x7a9a3f].map(lin);
    const face = faces(), street = faces(), leaf = faces(), garden = faces(), water = faces(), stair = faces(), plain = faces();
    const N = 96, da = TAU / N;

    // Avenues of stairs climb through all the terraces at eight bearings. The north one carries the cascade.

    const avenues = Array.from({ length: 8 }, (_, i) => ({ a: NORTH + i * TAU / 8, w: i ? i % 2 ? 9 : 14 : 30 }));
    for (let i = 0; i < LEVELS; i++) {
      await rest();
      const r0 = INNER + DEEP * i, y0 = FLOOR + STEP * i, y1 = y0 + STEP;
      ring(N, (a, j) => {
        const c = cream[(i * 5 + (j >> 2) * 3) % cream.length];
        face.wall(r0, a, a + da, y0, y1 + .2, c);
        face.wall(r0 - .9, a, a + da, y1 - 2.8, y1 + 1.1, cream[4]);
        plain.flat(r0 - .9, r0 + .6, a, a + da, y1 + 1.1, stone);
        street.flat(r0 + .2, r0 + DEEP + .1, a, a + da, y1, pave);
      });

      // Houses stand against the wall behind each street, with gardens on their roofs.

      const n = Math.round(TAU * r0 / 21), w = TAU / n;
      for (let j = 0; j < n; j++) {
        const a = (j + .5) * w, half = w * lerp(.3, .47, rnd());
        if (avenues.some(v => turn(a, v.a) * r0 < v.w + 12) || rnd() < .15 || SQUARES.some(([l, q]) => l === i && turn(a, SOUTH + q) * r0 < 27)) continue;
        if (hit && hit.mouths.some(m => Math.abs(m.y - Y - y0 - 14) < 20 && Math.hypot(X + Math.cos(a) * r0 - m.x, Z + Math.sin(a) * r0 - m.z) < 24)) continue;
        const h = 4 * Math.round(lerp(2, 5.6, rnd())) + .6, d = lerp(3.5, 9.5, rnd()), c = cream[Math.floor(rnd() * cream.length)], rf = r0 - d, A = a - half, B = a + half;
        face.wall(rf, A, B, y0, y0 + h, c);
        face.quad(polar(r0, A, y0), polar(rf, A, y0), polar(rf, A, y0 + h), polar(r0, A, y0 + h), c);
        face.quad(polar(rf, B, y0), polar(r0, B, y0), polar(r0, B, y0 + h), polar(rf, B, y0 + h), c);
        (rnd() < .55 ? leaf : plain).flat(rf, r0, A, B, y0 + h, rnd() < .7 ? green[Math.floor(rnd() * 4)] : stone);

        // A lit courtyard opens in the deeper roofs.

        if (d > 6 && j % 2) court.flat(rf + 1.8, r0 - 1.6, a - half * .5, a + half * .5, y0 + h + .25, lin(HUE.amber));
      }

      // The level's number stands on the wall beside every second avenue.

      for (const v of avenues.filter((_, k) => k % 2 === 0)) {
        const text = String(i + 1), r = r0 - .5, m = v.a - (v.w + 7) / r0;
        [...text].forEach((ch, k) => { for (const [x, y, w, h] of STROKES[+ch]) { const u = x * 1.5 + (k - (text.length - 1) / 2) * 4.8, q = s => m + (u + s * w * .75) / r0; digits.wall(r, q(-1), q(1), y0 + 14 + (y - h / 2) * 1.5, y0 + 14 + (y + h / 2) * 1.5, leafGreen); } });
      }
      for (const v of avenues) {
        const half = v.w / r0, run = 19, foot = r0 - run, main = v.w > 20;
        for (const [s0, s1, F] of main ? [[-1, -.45, stair], [-.45, .45, water], [.45, 1, stair]] : v.w > 10 ? [[-1, 1, stair]] : [[-1, .1, stair], [.1, 1, leaf]])
          F.quad(polar(foot, v.a + s0 * half, y0 + .3), polar(foot, v.a + s1 * half, y0 + .3), polar(r0 + .4, v.a + s1 * half, y1 + 1.4), polar(r0 + .4, v.a + s0 * half, y1 + 1.4), F === leaf ? green[1] : stone);
        if (main) water.flat(r0 + .4, r0 + DEEP - run, v.a - .45 * half, v.a + .45 * half, y1 + 1.4, stone, y1 + .35);
        for (const s of main ? [-1, -.45, .45, 1] : [-1, 1]) {
          const a = v.a + s * half;
          S.beam(polar(foot, a, y0 + .9), polar(r0 + 1, a, y1 + 2), 1.6, 3.4, { color: 0xd8cfbc, kind: 4 });
          S.beam(polar(foot, a, y0 + 3.3), polar(r0 + 1, a, y1 + 4.4), .7, .7, { color: HUE.amber, glow: main ? 1.5 : .9, kind: 4 });
          S.add(solid.oct(.9), { color: HUE.amber, glow: 2.2, kind: 4, at: polar(foot, a, y0 + 5) });
          S.box(...polar(foot, a, y0).toArray(), .5, 4.4, .5, { color: HUE.basalt, kind: 4 });
        }
      }
    }

    // The garden floor, the ring pool round the throat's foot, and the fountain's basin in front of it.

    ring(N, a => {
      for (const [r0, r1] of [[34, 130], [130, 215], [215, 300], [300, 381]]) garden.flat(r0, r1, a, a + da, FLOOR, pave);
      water.flat(64, 92, a, a + da, FLOOR + .5, stone);
      for (const [r0, r1] of [[62.5, 64.6], [91.4, 93.5]]) { plain.flat(r0, r1, a, a + da, FLOOR + 1.1, stone); }
      face.wall(62.5, a, a + da, FLOOR - 1, FLOOR + 1.1, cream[4]);
      plain.quad(polar(93.5, a + da, FLOOR - 1), polar(93.5, a, FLOOR - 1), polar(93.5, a, FLOOR + 1.1), polar(93.5, a + da, FLOOR + 1.1), stone);
    });
    for (const [r, h, k] of [[30, 1.2, 0], [17, 3, 1], [7, 6, 0]]) {
      S.add(new THREE.CylinderGeometry(r, r + 1, h, 32, 1, true).translate(0, h / 2, 0), { color: 0xcfc6b2, kind: 4, at: [0, FLOOR, 172] });
      S.add(new THREE.CircleGeometry(r - .3, 32).rotateX(-Math.PI / 2), { color: HUE.chalk, kind: WATER, at: [0, FLOOR + h - .3, 172] });
    }
    for (const [x0, x1] of [[-9.5, -4], [4, 9.5]]) for (const [z0, z1] of [[60, 95]]) S.box((x0 + x1) / 2, FLOOR + .2, (z0 + z1) / 2, x1 - x0, 1.6, z1 - z0, { color: 0xcfc6b2, kind: 4 });
    face.into(S, FACE); street.into(S, STREET); leaf.into(S, LEAF); garden.into(S, GARDEN); water.into(S, WATER); stair.into(S, STAIR); plain.into(S, 4); court.into(S, 4, .1, .5); digits.into(S, 4, .1, .55);

    // Trees stand in the garden's beds and along the edge of every street.

    const tree = (x, y, z, h, c) => {
      if (hit && y + h > hit.lo - 9 && y < hit.hi + 6 && !clear(x, z, 10)) return;
      const g = new THREE.IcosahedronGeometry(1, 0), n = g.attributes.normal, q = g.attributes.position;
      for (let i = 0; i < q.count; i++) n.setXYZ(i, q.getX(i), q.getY(i), q.getZ(i));
      S.add(g.scale(h * .4, h * .46, h * .4).rotateY(rnd() * 3), { color: c, kind: LEAF, at: [x, y + h * .62, z] });
      S.add(new THREE.CylinderGeometry(h * .04, h * .06, h * .4, 3, 1, true).translate(0, h * .2, 0), { color: 0x6b5238, kind: 4, at: [x, y, z] });
    };
    const hues = [0x4c8a38, 0x3a7034, 0x6d9c3e, 0x2c5a33, 0x8aa348];
    for (let i = 0; i < 690; i++) {
      const r = lerp(102, 360, Math.sqrt(rnd())), a = rnd() * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.abs(x) < 14 || Math.hypot(x, z - 172) < 44 || [130, 215, 300].some(q => Math.abs(r - q) < 6)) continue;
      tree(x, FLOOR, z, lerp(5, 13, rnd() * rnd()), hues[Math.floor(rnd() * 5)]);
    }
    for (let i = 0; i < LEVELS - 1; i++) { const r = INNER + DEEP * i + 4, n = Math.round(r / 7); ring(n, a => { if (rnd() < .3 && avenues.every(v => turn(a, v.a) * r > v.w + 4)) tree(Math.cos(a) * r, FLOOR + STEP * (i + 1), Math.sin(a) * r, lerp(4, 7.5, rnd()), hues[Math.floor(rnd() * 5)]); }); }
  });
  inside.material = inner;
  home.add(inside);

  // ---------- the roof ----------

  const curve = new THREE.CatmullRomCurve3(ROOF.map(([r, y]) => new V(r, y, 0)), false, 'centripetal'), FINE = 4, line = curve.getSpacedPoints(ROWS * FINE);
  const node = (i, j) => polar(line[i * FINE].x, j / SEG * TAU, line[i * FINE].y);

  const roofMat = open => {
    const m = K.lit(Object.assign(new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, roughness: .5 }), { userData: { uniforms: { uOpen: open } } }), {
      key: 'cinch roof', head: 'varying vec4 vCell; varying vec4 vSize; uniform float uOpen;', emit: `
        float gone = smoothstep(0., .3, uOpen * 1.3 - vSize.w);
        if (gone > .985) discard;
        vec3 n = normalize(vWN), eye = normalize(cameraPosition - vWP);

        // The ties and the roof's underside take no light from the sky, so the town looks the same in both light modes.

        if (gl_FrontFacing && vSize.z < .5 || vSize.z > .65) totalEmissiveRadiance = vec3(0.);
        if (vSize.z > .5) { diffuseColor = vec4(.14, .13, .075, 1. - gone); totalEmissiveRadiance += vec3(.3, .22, .1) * .35 * vSize.z; if (vSize.z > .65) { totalEmissiveRadiance += diffuseColor.rgb * .12; diffuseColor.rgb = vec3(0.); } }
        else {
          vec2 e = min(vCell.xy, 1. - vCell.xy) * vSize.xy;
          float edge = min(e.x, e.y), px = max(length(fwidth(vWP)), 1e-3), id = cell(floor(vCell.zw) + 2.), id2 = cell(floor(vCell.zw) + 60.);
          float net = (1. - smoothstep(.55, .55 + clamp(px, .25, 2.5), edge)) * min(1., 3.5 / px), hem = 1. - smoothstep(1.2, 5., edge);
          float foil = step(.95, id);
          vec2 s4 = abs(fract(vCell.xy * 4. + .5) - .5) * vSize.xy / 4.;
          float seam = (1. - smoothstep(.09, .09 + clamp(px, .05, 1.), min(s4.x, s4.y))) * min(1., .5 / px);
          vec3 cloth = mix(vec3(.17, .13, .09), vec3(.23, .19, .14), id2);
          cloth = mix(cloth, vec3(.3, .3, .285), foil);
          cloth *= (1. - .3 * hem) * (1. - .5 * seam);
          diffuseColor.rgb = mix(cloth, vec3(.035, .034, .025), net);
          float below = gl_FrontFacing ? 1. : 0.;
          float thin = pow(clamp(1. - hem, 0., 1.), .7), r = length(vWP.xz - vec2(${X.toFixed(3)}, ${Z.toFixed(3)}));
          float lampUnder = .55 + .45 * smoothstep(700., 250., r);
          vec2 mid = vCell.xy - .5;
          float heart = exp(-dot(mid, mid) * 7.);
          vec3 glow = mix(vec3(.95, .36, .07), vec3(1., .61, .24), heart * (.6 + .4 * id2)) * (.1 + .92 * heart * heart) * (1. - .55 * seam) * (.5 + .8 * id2) * thin * lampUnder * (1. - .9 * foil);
          totalEmissiveRadiance += glow * mix(.42, .8, below) * (1. - net);
          float knot = length(e);
          float w = fract(uTime / 75. + vWP.x / 11000.), band = smoothstep(0., .02, w) * (1. - smoothstep(.05, .09, w));
          totalEmissiveRadiance += below * mix(vec3(1., .39, .02), vec3(1.3, 1.2, 1.), band) * (1. - smoothstep(.7, .8 + px * .8, knot)) * 1.5 * min(1., 3. / px) * step(120., r);
          diffuseColor.a = mix(mix(.99, .94, below * thin * (1. - foil) * max(dot(n, eye), 0.)), 1., net) * (1. - gone);
          totalEmissiveRadiance += diffuseColor.rgb * .1 * below;
          diffuseColor.rgb *= 1. - below;
        }`,
    }), own = m.onBeforeCompile;
    m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aCell, aSize; varying vec4 vCell, vSize;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCell = aCell; vSize = aSize;');
      own(s);
    };
    return m;
  };

  // aCell is the place inside the pillow and the pillow's number. aSize is its width and length, 1 for a cable, and
  // when it leaves as the wedge opens.

  function skin(from, to, uOpen, wedge) {
    const pos = [], nor = [], cell = [], size = [], idx = [], late = j => wedge ? Math.min(1, Math.abs(j + .5 - (from + to) / 2) / ((to - from) / 2)) * .75 : -1;
    const p = new V(), e = new V(), f = new V(), n = new V(), M = FINE;
    const spot = (i, j, u, v, out) => {
      const k = i * M + u * M, l = Math.min(line.length - 2, Math.floor(k + 1e-6)), g = k - l, r = lerp(line[l].x, line[l + 1].x, g), y = lerp(line[l].y, line[l + 1].y, g), a = (j + v) / SEG * TAU;
      const tx = line[l + 1].x - line[l].x, ty = line[l + 1].y - line[l].y, tl = Math.hypot(tx, ty), wide = r * TAU / SEG, B = Math.min(11, wide * .24) * Math.pow(Math.max(0, Math.sin(Math.PI * u) * Math.sin(Math.PI * v)), .62);
      return out.set(Math.cos(a) * (r - ty / tl * B), y + tx / tl * B, Math.sin(a) * (r - ty / tl * B));
    };
    for (let j = from; j < to; j++) for (let i = 0; i < ROWS; i++) {
      const base = pos.length / 3, wide = line[i * M + 2].x * TAU / SEG, long = line[i * M].distanceTo(line[(i + 1) * M]);
      for (let u = 0; u <= M; u++) for (let v = 0; v <= M; v++) {
        const U = u / M, W = v / M, h = .04;
        spot(i, j, U, W, p);
        spot(i, j, Math.min(1, U + h), W, e).sub(spot(i, j, Math.max(0, U - h), W, n));
        spot(i, j, U, Math.min(1, W + h), f).sub(spot(i, j, U, Math.max(0, W - h), n));
        n.crossVectors(f, e).normalize();
        pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); cell.push(U, W, i + .5, j + .5); size.push(long, wide, 0, late(j));
        if (u < M && v < M) { const q = base + u * (M + 1) + v; idx.push(q, q + 1, q + M + 2, q, q + M + 2, q + M + 1); }
      }
    }
    const cable = (a, b, r, when, glow) => {
      const g = new THREE.CylinderGeometry(r, r, a.distanceTo(b), r < 1 ? 3 : 4, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), b.clone().sub(a).normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), base = pos.length / 3;
      pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
      for (let k = 0; k < g.attributes.position.count; k++) { cell.push(0, 0, 0, 0); size.push(1, 1, glow, when); }
      idx.push(...Array.from(g.index.array, k => k + base));
    };

    // A radial cable follows the pillows' seam: a low ridge on the side given by out, 1 for the sky and -1 for the city.

    const rope = (j, i, out, r) => {
      const w = j / SEG * TAU, step = i < 4 ? 1 : 2, base = pos.length / 3, from = i * M, side = new V(-Math.sin(w), 0, Math.cos(w));
      for (let k = from, c = 0; k <= from + M; k += step, c++) {
        const a = line[Math.max(0, k - 1)], b = line[Math.min(line.length - 1, k + 1)], l = Math.hypot(b.x - a.x, b.y - a.y), up = polar(-(b.y - a.y) / l * out, w, (b.x - a.x) / l * out), p = polar(line[k].x, w, line[k].y);
        for (const s of [-1, 0, 1]) { const q = p.clone().addScaledVector(side, s * r).addScaledVector(up, s ? .3 : .3 + r * 1.5), m = side.clone().multiplyScalar(s).add(up).normalize(); pos.push(q.x, q.y, q.z); nor.push(m.x, m.y, m.z); cell.push(0, 0, 0, 0); size.push(1, 1, out > 0 ? .6 : .7, -1); }
        if (c) for (const s of [0, 1]) { const o = base + (c - 1) * 3 + s, f = out > 0 ? [o, o + 1, o + 4, o, o + 4, o + 3] : [o, o + 4, o + 1, o, o + 3, o + 4]; idx.push(...f); }
      }
    };

    // The cables over the wedge belong to the fixed part, so the net stays whole when the wedge is open.

    if (!wedge) {
      for (let j = 0; j < SEG; j += 4) if (j !== CUT0 && j !== CUT1) for (let i = 0; i < ROWS; i++) for (const o of [1, -1]) rope(j, i, o, o > 0 ? 1.1 : .8);
      for (let i = 1; i < ROWS; i++) for (let j = CUT0; j < CUT1; j++) cable(node(i, j).setY(line[i * M].y + .7), node(i, j + 1).setY(line[i * M].y + .7), .6, -1, .6);
    }

    // The straight ties, from the net's knots down to the streets and gardens.

    for (let i = 2; i < ROWS; i++) for (let j = from + (wedge ? 1 : 0); j < to; j++) if ((j * 2 + i) % 3 && turn(j / SEG * TAU, NORTH) * line[i * M].x > 34 && clear(Math.cos(j / SEG * TAU) * line[i * M].x, Math.sin(j / SEG * TAU) * line[i * M].x, 9)) {
      const t = node(i, j), r = line[i * M].x, foot = r < INNER ? r : INNER + DEEP * Math.floor((r - INNER) / DEEP) + 7.6, b = polar(foot, j / SEG * TAU, treadY(foot) - 1);
      cable(b, t, .36, late(j), .7);
      if (!wedge) ties.push([b, t]);
    }
    const g = new THREE.BufferGeometry();
    for (const [name, a, c] of [['position', pos, 3], ['normal', nor, 3], ['aCell', cell, 4], ['aSize', size, 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, c));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, roofMat(uOpen));
    home.add(m);
    return m;
  }
  const ties = [], open = { value: 0 };
  skin(CUT1, SEG + CUT0, { value: -1 }, false);
  const wedge = skin(CUT0, CUT1, open, true);

  // ---------- the throat ----------

  const glass = new THREE.Mesh(new THREE.LatheGeometry(Array.from({ length: 13 }, (_, i) => { const y = lerp(FLOOR + 1, 21, i / 12); return new THREE.Vector2(throat(y), y); }), 48), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vP, vN, vE; void main() { vP = position; vN = normal; vE = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vE, 1.); }',
    fragmentShader: `varying vec3 vP, vN, vE;
      void main() {
        float f = 1. - abs(dot(normalize(vN), normalize(cameraPosition - vE))), a = atan(vP.z, vP.x), d = clamp((vP.y + 330.) / 352., 0., 1.);
        float facet = fract(sin(floor(a * 48. / 6.28318) * 12.9 + floor(vP.y / 14.) * 78.2) * 43758.5);
        vec3 c = mix(vec3(1., .86, .6), vec3(.55, .75, .82), d);
        gl_FragColor = vec4(c * (.035 + .2 * f * f * f + .13 * facet * facet * (1. - .5 * d)), 1.);
      }`,
  }));
  glass.userData.noShadow = true;
  home.add(glass);
  ring(24, a => { for (let i = 0; i < 6; i++) { const y0 = lerp(FLOOR - 1, 22, i / 6), y1 = lerp(FLOOR - 1, 22, (i + 1) / 6); K.bar(polar(throat(Math.max(y0, FLOOR)) + .8, a, y0), polar(throat(y1) + .8, a, y1), .55, { color: 0xb8ae93, glow: .22, seg: 4 }); } });
  for (const y of [-300, -240, -170, -90, -20]) K.add(new THREE.TorusGeometry(throat(y) + .8, .7, 3, 36).rotateX(Math.PI / 2), { color: 0xb8ae93, glow: .25, at: [0, y, 0] });
  const lathe = (pts, o, seg = 96) => K.add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg).toNonIndexed(), o);
  lathe([[86, 18], [86, 27], [92, 29], [95, 27], [95, 18]], { color: HUE.iron, gloss: .6 }, 48);
  K.add(new THREE.CircleGeometry(34.5, 32).rotateX(-Math.PI / 2), { color: 0xdcd6c8, glow: .5, at: [0, FLOOR - .2, 0] });

  // ---------- the needle: two spars, an eye at the top, and the mirror in it ----------

  const spar = [[13, FLOOR - 2], [13, -120], [12, 40], [8, 150], [6.5, 205], [16, 228], [27, 250], [30, 268], [26, 286], [15, 303], [1.2, 318]], thick = [3.4, 3.4, 3.2, 3, 2.8, 2.5, 2.3, 2.2, 2, 1.7, 1.2];
  for (const s of [-1, 1]) for (let i = 0; i < spar.length - 1; i++) K.bar(new V(spar[i][0] * s, spar[i][1], 0), new V(spar[i + 1][0] * s, spar[i + 1][1], 0), thick[i], { r1: thick[i + 1], seg: 8, color: spar[i][1] < 40 ? HUE.chalk : 0x827d74, gloss: .3, glow: spar[i][1] < 0 ? .1 : 0, open: true });
  for (let y = -312, i = 0; y < 196; y += 24, i++) {
    const w = q => q < -120 ? 13 : q < 40 ? lerp(13, 12, (q + 120) / 160) : q < 150 ? lerp(12, 8, (q - 40) / 110) : lerp(8, 6.5, (q - 150) / 55), o = { color: HUE.iron, gloss: .5, seg: 5, glow: y < 0 ? .12 : 0 };
    K.bar(new V(-w(y), y, 0), new V(w(y), y, 0), .9, o);
    if (y < 176) for (const s of [-1, 1]) K.bar(new V(-w(y) * s, y, s * .6), new V(w(y + 24) * s, y + 24, s * .6), .4, o);
    if (y > 40) for (const s of [-1, 1]) K.box(s * (w(y) + 3.4), y, 0, 1.2, .8, 1.2, { color: HUE.amber, glow: 2.4 });
  }
  K.spindle(new V(0, 312, 0), new V(0, 352, 0), 1.5, { color: HUE.chalk });
  K.add(solid.oct(1.8, 1), { color: HUE.white, glow: 2.2, at: [0, 353, 0] });
  for (const s of [-1, 1]) K.bar(new V(30 * s, 268, 0), new V(23 * s, 264, 0), 1.5, { color: HUE.iron, gloss: .6, seg: 8 });
  K.box(0, 199, 0, 20, 8, 13, { color: HUE.foil, win: 1.5, gloss: .4 });
  K.drum(0, 197.6, 0, 13, 13, 1.2, { color: HUE.iron, seg: 16 });

  const mirror = K.part(S => {
// Thirty facets in three rings on a dark back plate. Two of them catch the sun.

    S.add(new THREE.CylinderGeometry(21.6, 21.6, .5, 24), { color: HUE.basalt, at: [0, -.4, 0] });
    for (const [r0, r1, n] of [[2.4, 8.2, 6], [8.7, 14.8, 12], [15.3, 21, 12]]) ring(n, (a, k) => {
      const w = TAU / n, g = new THREE.BufferGeometry(), y = -1 - .25 * rnd(), tip = .5 * (rnd() - .5), p = (r, q, h) => [Math.cos(a + q * w) * r, y + h, Math.sin(a + q * w) * r], A = p(r0, .02, 0), B = p(r1, .02, tip), C = p(r1, .5, tip), D = p(r1, .98, tip), E = p(r0, .98, 0);
      g.setAttribute('position', new THREE.Float32BufferAttribute([A, B, C, A, C, E, C, D, E].flat(), 3));
      S.add(g, { color: [0x5d6a74, 0x7b8892, 0x48545e][Math.floor(rnd() * 3)], gloss: .9, glow: n === 12 && (r0 > 15 ? k === 4 : k === 7) ? 3.4 : .1 + .16 * rnd() });
    });
    S.add(new THREE.TorusGeometry(22, 1.1, 6, 24).rotateX(Math.PI / 2), { color: HUE.iron, gloss: .6 });
    for (let k = 0; k < 6; k++) { const a = k * TAU / 6; S.bar(new V(0, 6, 0), new V(Math.cos(a) * 21, .6, Math.sin(a) * 21), .5, { color: HUE.iron }); }
    S.drum(0, 0, 0, 4, 2.4, 6.5, { color: HUE.basalt, seg: 10 });
  });
  mirror.position.set(0, 264, 0);
  home.add(mirror);

  // Stays run dead straight from the needle's waist to the collar. None crosses the wedge.

  const bearings = Array.from({ length: 10 }, (_, i) => (CUT1 + .5 + i * (SEG - CUT1 + CUT0 - 1) / 9) / SEG * TAU);
  for (const a of bearings) {
    K.bar(polar(6, a, 207), polar(783, a, RIM + 13), .95, { color: HUE.tie, gloss: .2, seg: 5 });
    K.box(...polar(784, a, RIM).toArray(), 15, 17, 15, { color: HUE.basalt, gloss: .4, yaw: a });
    K.lampBulb(polar(784, a, RIM + 17), 2.2);
  }

  // ---------- the collar ----------

  lathe([[741, 50], [741, 78], [745, 82], [748, RIM], [772, RIM], [773, RIM - 4], [800, RIM - 6], [803, RIM - 22], [814, RIM - 24], [816, RIM - 34], [831, 4], [842, Math.min(-6, B.low - 14)]], { color: HUE.block, gloss: .05 }, 128);
  lathe([[804.2, 63], [804.2, 75]], { color: HUE.basalt, win: 1.3, kind: 2 }, 128);
  lathe([[804.6, 75.4], [804.6, 76.9]], { color: K.accent, glow: .3 }, 128);
  for (const [r, y, w] of [[819, 64, 1.5], [823, 63, 1]]) ring(120, a => K.bar(polar(r, a, y), polar(r, a + TAU / 120, y), w, { color: w > 1.2 ? HUE.foil : HUE.iron, gloss: .5, seg: 6, open: true }));
  lathe([[740.2, 71], [740.2, 73]], { color: HUE.amber, glow: 1.1 }, 128);
  ring(SEG, (a, j) => {
    const w = a, y = RIM - 6.4, big = j % 4 === 0, h = big ? 15 : 10, o = { yaw: a, color: big ? HUE.block : HUE.basalt, gloss: .25, kind: 2 };
    if (turn(a, SOUTH) < .03 || turn(a, 0) < .03 || turn(a, Math.PI) < .03 || turn(a, NORTH) < .03) return;
    K.box(...polar(787, w, y).toArray(), 17, h, big ? 17 : 12, { ...o, win: big ? 1.1 : .8 });
    K.box(...polar(789, w, y + h).toArray(), 8, 3.4, 7, { yaw: a, color: HUE.iron, gloss: .4 });
    K.lampBulb(polar(789, w, y + h + 3.4), big ? 1.5 : 1.1);
    K.beam(polar(746, w, 78), polar(782, w, y + h - 1.5), 1.6, 1.6, { color: HUE.tie });
    const gx = Math.cos(a) * 840, gz = Math.sin(a) * 840;
    K.beam(polar(805, w, 68), new V(gx, ground(gx, gz) - 4, gz), 3.4, 5, { color: HUE.block, kind: 3 });
  });

  // The two seam girders frame the wedge's opening, each with a line of lamps along its foot.

  for (const [j, s] of [[CUT0, 1], [CUT1, -1]]) {
    const a = j / SEG * TAU, t = new V(-Math.sin(a) * s, 0, Math.cos(a) * s);
    for (let i = 0; i < ROWS * 2; i++) {
      const p = line[i * 2], q = line[i * 2 + 2], A = polar(p.x, a, p.y), B = polar(q.x, a, q.y), up = k => new V(0, k, 0);
      K.beam(A.clone().add(up(2.2)), B.clone().add(up(2.2)), 5.4, 2, { color: HUE.iron, gloss: .5 });
      K.beam(A.clone().add(up(-1.6)), B.clone().add(up(-1.6)), 2.2, 6, { color: HUE.basalt, gloss: .3 });
      K.beam(A.clone().add(up(-5.4)), B.clone().add(up(-5.4)), 4.6, 1.6, { color: HUE.iron, gloss: .5 });
      K.beam(A.clone().add(up(-3.9)).addScaledVector(t, 1.6), B.clone().add(up(-3.9)).addScaledVector(t, 1.6), .7, .7, { color: HUE.amber, glow: 1.7 });
      K.bar(A.clone().add(up(1.4)).addScaledVector(t, 1.9), A.clone().add(up(-4.8)).addScaledVector(t, 1.9), .5, { color: HUE.iron, seg: 4 });
    }
  }

  // The shapes so far stand round 0, 0. They move to the pad, and what follows stands on the ground in world meters.

  for (const g of K.parts) solid.shift(g, X, Y, Z);
  await rest();

  // The far copy (far.js) knows only the kit's shapes, so it gets a plain roof that never draws up close.

  const lid = new THREE.LatheGeometry(line.filter((_, i) => i % FINE === 0).map(p => new THREE.Vector2(p.x, p.y)), 48).toNonIndexed(), tone = [];
  for (let i = 0, c; i < lid.attributes.position.count; i++) { if (i % 6 === 0) c = lin([0x6b4a2c, 0x80552e, 0x5a4230, 0x8a6338][Math.floor(rnd() * 4)]); tone.push(c.r, c.g, c.b); }
  lid.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3));
  K.group.remove(K.copies(S => S.add(lid, { glow: .35, gloss: .1 }), [new THREE.Matrix4().setPosition(O)]));

  // ---------- the street outside the collar ----------

  // Points every few meters on the lines, roads, belts and rides that pass over the ground here. Nothing stands under them.

  const net = network(PLAN, at), ways = [], pass = (x, z) => { if (Math.hypot(x - X, z - Z) < 1080) ways.push([x, z]); };
  for (const { X: xs, Z: zs } of [...net.all, ...net.roads]) for (let i = 1; i < xs.length; i++) { const n = Math.ceil(Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1]) / 8); for (let k = 0; k < n; k++) pass(lerp(xs[i - 1], xs[i], k / n), lerp(zs[i - 1], zs[i], k / n)); }
  for (const ride of ridesOf(PLAN)) { const p = routePath(ride, at, net.all); for (let s = 0; s < p.len; s += 8) { const q = p.sample(s); if (q.y > at(q.x, q.z) - 12) pass(q.x, q.z); } }
  const free = (x, z, r) => ways.every(([a, b]) => Math.hypot(a - x, b - z) > r + 10);

  ring(48, (a, j) => {
    const a1 = a + TAU / 96, r = 905 + (j % 3) * 9, x = X + Math.cos(a1) * r, z = Z + Math.sin(a1) * r;
    if (turn(a1, SOUTH) * 860 < 50 || turn(a1, 0) * 860 < 50 || turn(a1, Math.PI) * 860 < 50 || turn(a1, NORTH) * 860 < 50 || !free(x, z, 12)) return;
    K.tie(polar(796, a1, RIM - 8).add(O), x, z, 1, 1);
    K.pool(x, z, 34, .4);
    if (j % 3 === 0) { const b = a1 + .022; K.winch(X + Math.cos(b) * (r + 6), Z + Math.sin(b) * (r + 6), a1); }
  });
  ring(150, (a, j) => {
    const r = (j % 2 ? 860 : 926) + rnd() * 14, x = X + Math.cos(a) * r, z = Z + Math.sin(a) * r;
    if ([SOUTH, 0, Math.PI, NORTH].some(q => turn(a, q) * r < 46) || !free(x, z, 20)) return;
    const w = lerp(14, 34, rnd()), h = lerp(6, 15, rnd());
    K.box(x, at(x, z) - 3, z, lerp(9, 14, rnd()), h + 3, w, { yaw: a, color: [HUE.block, HUE.foil, HUE.basalt, HUE.iron][j % 4], kind: 2, win: .55 + .4 * rnd() });
    K.box(x, at(x, z) + h - .2, z, 5, 2.2, w * .4, { yaw: a, color: HUE.iron });
    if (j % 2) K.pool(X + Math.cos(a) * 886, Z + Math.sin(a) * 886, 34, .45);
  });
  ring(20, (a, j) => {
    const b = a + .1, r = 975, x = X + Math.cos(b) * r, z = Z + Math.sin(b) * r;
    if ([SOUTH, 0, Math.PI, NORTH].some(q => turn(b, q) * r < 60) || !free(x, z, 34)) return;
    K.hall(x, z, 48, b + (j % 2 ? 0 : Math.PI / 2) - Math.PI / 2, j % 5 ? {} : { color: HUE.foil, kind: 2 });
    if (j % 3 === 0) for (let k = 0; k < 4; k++) { const q = b + .07, u = X + Math.cos(q) * (955 + k * 12), v = Z + Math.sin(q) * (955 + k * 12); K.fin(u, at(u, v) + 1.5, v, 18, 5); K.bar(K.P(u, -1, v), K.P(u, 2, v), .4); }
  });

  // Four gates pierce the collar. Each has two pylons, a lit lock and a causeway to the ring road.

  for (const a of [SOUTH, 0, Math.PI, NORTH]) {
    const s = (r, o, y) => new V(X + Math.cos(a) * r - Math.sin(a) * o, Y + y, Z + Math.sin(a) * r + Math.cos(a) * o), g = ground(Math.cos(a) * 850, Math.sin(a) * 850), end = ground(Math.cos(a) * 1012, Math.sin(a) * 1012);
    for (const o of [-24, 24]) {
      K.box(...s(806, o, g - 20).toArray(), 44, RIM + 34 - g + 20, 14, { yaw: a, color: HUE.block, kind: 2, win: .9 });
      K.box(...s(806, o, RIM + 34).toArray(), 30, 9, 9, { yaw: a, color: HUE.basalt, win: 1.4 });
      K.lampBulb(s(806, o, RIM + 43), 2.4);
      K.beam(s(828.3, o, g + 4), s(828.3, o, RIM + 28), .5, 2, { color: HUE.amber, glow: 1.3 });
      K.beam(s(829, o - 4, RIM + 16), s(829, o + 4, RIM + 16), .6, 1.5, { color: K.accent, glow: .8 });
    }
    K.box(...s(806, 0, RIM + 6).toArray(), 34, 12, 34.4, { yaw: a, color: HUE.basalt, kind: 2, win: 1.2 });
    K.box(...s(806, 0, g - 4).toArray(), 26, RIM + 10 - g, 34.4, { yaw: a, color: HUE.basalt });
    K.box(...s(819.4, 0, g + 1).toArray(), .8, 17, 22, { yaw: a, color: HUE.amber, glow: 1 });
    for (const o of [-7.4, 0, 7.4]) K.box(...s(820.2, o, g + .5).toArray(), .8, 18, .9, { yaw: a, color: HUE.basalt });
    K.beam(s(816, 0, g + .7), s(1012, 0, end + .7), 22, 3, { color: 0x45433f, gloss: .3 });
    for (let r = 846; r < 1010; r += 27) for (const o of [-12, 12]) { const y = lerp(g, end, (r - 850) / 162); K.box(...s(r, o, y - 3).toArray(), .8, 8, .8, { color: HUE.iron }); K.box(...s(r, o, y + 5.1).toArray(), 1.3, 1, 1.3, { color: HUE.amber, glow: 2.5 }); K.pool(s(r, o, 0).x, s(r, o, 0).z, 22, .9); }
  }

  // ---------- near detail ----------

  // The rail and lamps on the collar, then people, lamps and tie sockets inside.

  const close = K.copies(S => {
    ring(128, a => { S.bar(polar(771, a, RIM - .2), polar(771, a, RIM + 1.3), .07, { seg: 4 }); S.beam(polar(771, a, RIM + 1.25), polar(771, a + TAU / 128, RIM + 1.25), .12, .12); });
    ring(96, a => { const b = a + .02; S.box(...polar(760, b, RIM - .1).toArray(), .25, 3.4, .25, { color: HUE.basalt }); S.box(...polar(760, b, RIM + 3.4).toArray(), .8, .35, .5, { color: HUE.amber, glow: 2.6, yaw: a }); });
    const person = (x, y, z) => { const c = [0xe6e2d8, 0x4fa35a, 0xb06a3c, 0x54657a, 0xd9b25c][Math.floor(rnd() * 5)]; S.box(x, y, z, .5, 1.35, .32, { color: c, kind: 4, glow: .12, yaw: rnd() * 3 }); S.add(solid.oct(.2), { color: 0xc99a78, kind: 4, glow: .1, at: [x, y + 1.6, z] }); };
    const lamp = p => { S.box(p.x, p.y - .2, p.z, .16, 4, .16, { color: HUE.basalt, kind: 4 }); S.box(p.x, p.y + 3.9, p.z, .5, .5, .5, { color: HUE.amber, glow: 2.6, kind: 4 }); };
    for (const [r, n] of [[126, 24], [210, 36], [295, 48], [368, 64]]) ring(n, a => lamp(polar(r, a, FLOOR)));
    for (let i = 0; i < 90; i++) { const r = [130, 215, 300, 370][i % 4] + (rnd() - .5) * 4, p = polar(r, rnd() * TAU, FLOOR); person(p.x, p.y, p.z); }
    for (let i = 0; i < 26; i++) { const a = rnd() * TAU, r = 33 + rnd() * 4; person(Math.cos(a) * r, FLOOR, 172 + Math.sin(a) * r); }
    for (let i = 0; i < 120; i++) { const k = Math.floor(rnd() * 8), p = polar(INNER + DEEP * k + 15 + rnd() * 2, rnd() * TAU, FLOOR + STEP * (k + 1)); person(p.x, p.y, p.z); }
    ring(16, a => { const b = polar(36, a, FLOOR).add(new V(0, 0, 172)); S.box(b.x, b.y, b.z, 1, .5, 3, { color: 0x8a6a44, kind: 4, yaw: a }); });

    // Each garden tie has a socket block and a number plate.

    for (const [b] of ties) if (b.y < FLOOR + STEP * 3) { S.box(b.x, b.y, b.z, 3, 2, 3, { color: 0x6a665e, kind: 4 }); const a = Math.atan2(b.z, b.x), q = polar(Math.hypot(b.x, b.z) - .75, a, b.y + 4); S.box(q.x, q.y, q.z, .12, .9, 1.5, { color: K.accent, kind: 4, glow: .4, yaw: a }); }
  }, [new THREE.Matrix4()], { moving: true, dist: 1300 });
  close.material = inner;
  home.add(close);

  // The life of a street: ten meters of it with people, a stall under an awning, a bench, a tree and a lamp. BLOCKS copies
  // stand on the level the camera walks on. x runs along the street, z from the hedge to the houses.

  const BLOCKS = 22, crowd = K.copies(S => {
    const o = { kind: 4, glow: .34 };
    for (const [x, z, c] of [[-4.2, .4, 0xe6e2d8], [-3.4, .7, 0xb06a3c], [2.6, 2.1, 0x4fa35a], [4.4, -.6, 0xd9b25c]]) { S.box(x, 0, z, .5, 1.35, .32, { ...o, color: c, yaw: x * 2 }); S.add(solid.oct(.22), { ...o, color: 0xc99a78, at: [x, 1.62, z] }); }
    S.box(1.5, 0, 4, 3.2, 1, 1.1, { ...o, color: 0x7a5636 }).box(1.5, 1, 4, 2.9, .3, .8, { ...o, color: 0xd98a3a, glow: .5 });
    for (const x of [0, 3]) S.box(x, 0, 3.2, .1, 2.6, .1, { ...o, color: HUE.basalt });
    for (let k = 0; k < 4; k++) S.add(new THREE.PlaneGeometry(.9, 2.4).rotateX(-1.2).translate(.15 + k * .9, 2.85, 4), { ...o, color: k % 2 ? 0xe6dcc4 : 0xa8452c, glow: .22 });
    S.box(-1.6, .4, -3.4, 2.4, .12, .6, { ...o, color: 0x8a6a44 });
    for (const x of [-2.5, -.7]) S.box(x, 0, -3.4, .15, .4, .5, { ...o, color: HUE.iron });
    S.add(new THREE.CylinderGeometry(.13, .2, 2.6, 5, 1, true), { kind: 4, color: 0x6b5238, at: [2.2, 1.3, -4.4] });
    const g = new THREE.IcosahedronGeometry(1, 1), n = g.attributes.normal, q = g.attributes.position;
    for (let i = 0; i < q.count; i++) n.setXYZ(i, q.getX(i), q.getY(i), q.getZ(i));
    S.add(g.scale(1.9, 1.6, 1.9), { kind: LEAF, color: 0x5f9a44, at: [2.2, 3.7, -4.4] });
    S.box(-4.6, 0, -4.4, .16, 4, .16, { ...o, color: HUE.basalt }).box(-4.6, 4, -4.4, .5, .5, .5, { kind: 4, color: HUE.amber, glow: 2.4 });
  }, Array.from({ length: BLOCKS }, () => new THREE.Matrix4()), { moving: true });
  crowd.material = inner;
  home.add(crowd);
  const eye = new V();
  let street = -1, block = 1e9;

  // ---------- motion ----------

  // Trams circle three terraces, four cars to a train, and lifts climb the ties. All are the same car.

  const TRAMS = 72, LIFTS = 44, lifts = ties.filter((_, i) => i % Math.floor(ties.length / LIFTS) === 3).slice(0, LIFTS);
  const cars = K.copies(S => {
    S.box(0, 0, 0, 2.8, 3.1, 9.4, { color: HUE.foil, gloss: .5, glow: .16 });
    S.box(0, 1.2, 0, 3.1, 1.1, 8.4, { color: HUE.amber, glow: 1.5 });
    S.box(0, 3.1, 0, 1.8, .5, 7.6, { color: K.accent, glow: .5 });
  }, Array.from({ length: TRAMS + lifts.length }, () => new THREE.Matrix4()), { moving: true });
  home.add(cars);
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(0, 0, 0, 'YXZ'), p4 = new V(), one = new V(1, 1, 1);

  // Beam, fountain and the mirror's glint share one glowing mesh. aKind is 0, 1 or 2, then the corner and a seed.

  const fxPos = [], fxNor = [], fxKind = [];
  { const g = new THREE.CylinderGeometry(13, 11, 250 - FLOOR, 24, 1, true).translate(0, (250 + FLOOR) / 2, 0).toNonIndexed(); fxPos.push(...g.attributes.position.array); fxNor.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) fxKind.push(0, 0, 0, 0); }
  const spark = (p, n, k, seed) => { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { fxPos.push(...p); fxNor.push(...n); fxKind.push(k, x, y, seed); } };
  for (let i = 0; i < 420; i++) { const a = rnd() * TAU, s = i % 3 ? .25 + rnd() * .35 : 1.5 + rnd() * .35; spark([0, FLOOR + 6, 172], [Math.cos(a) * s, i % 3 ? 9.9 - rnd() * .5 : 6.4, Math.sin(a) * s], 1, rnd()); }
  spark([4, 262, 0], [0, 0, 0], 2, 0);
  const fxGeo = new THREE.BufferGeometry();
  for (const [name, a, c] of [['position', fxPos, 3], ['normal', fxNor, 3], ['aKind', fxKind, 4]]) fxGeo.setAttribute(name, new THREE.Float32BufferAttribute(a, c));
  const fx = new THREE.Mesh(fxGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: K.light.uTime },
    vertexShader: `attribute vec4 aKind; varying vec4 vK; varying vec3 vN, vP; uniform float uTime;
      void main() {
        vK = aKind; vN = normal; vP = (modelMatrix * vec4(position, 1.)).xyz;
        vec4 v = viewMatrix * vec4(vP, 1.);
        if (aKind.x > .5 && aKind.x < 1.5) {
          float T = normal.y / .81, s = fract(uTime / T + aKind.w) * T;
          v = viewMatrix * vec4(vP + vec3(normal.x * s, normal.y * s - .81 * s * s, normal.z * s), 1.);
          v.xy += aKind.yz * max(.42, -v.z * .0009);
        }
        if (aKind.x > 1.5) v.xyz += vec3(aKind.yz * vec2(95., 42.), 24.);
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `varying vec4 vK; varying vec3 vN, vP;
      void main() {
        vec3 c; float d = length(vK.yz);
        if (vK.x < .5) { float f = abs(dot(normalize(vN), normalize(cameraPosition - vP))); c = vec3(1., .95, .82) * f * f * .075; }
        else if (vK.x < 1.5) c = vec3(.75, .95, 1.) * max(1. - d, 0.) * .75;
        else c = smoothstep(250., 800., length(cameraPosition - vP)) * vec3(1., .93, .8) * (.22 * pow(max(1. - d, 0.), 4.) + .3 * max(1. - abs(vK.y), 0.) * smoothstep(.05, 0., abs(vK.z)));
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  fx.userData.noShadow = true; fx.frustumCulled = false; fx.renderOrder = 3; glass.renderOrder = 2;
  home.add(fx);

  // The wedge opens over two seconds. After a jump of the camera it stands open or shut at once.

  // Puts the street's life round the camera. It moves only when the camera comes to another block or level.

  function settle(cam) {
    const { x, y, z } = eye.copy(cam.position).sub(O), lvl = Math.round((y - 4 - FLOOR) / STEP), r = INNER + DEEP * (lvl - 1) + 12, n = Math.floor(TAU * r / 10.5), here = Math.round(Math.atan2(z, x) / TAU * n);
    crowd.visible = lvl > 0 && lvl < LEVELS && Math.hypot(x, z) < 760 && Math.abs(Math.hypot(x, z) - r) < 90;
    if (!crowd.visible || lvl === street && here === block) return;
    street = lvl; block = here;
    for (let i = 0; i < BLOCKS; i++) {
      const k = here + i - BLOCKS / 2, a = k / n * TAU, odd = ((k * 7 + lvl * 3) % 5 + 5) % 5, near = turn(a, Math.round(a / (TAU / 8)) * TAU / 8) * r;
      m4.makeRotationY(Math.PI / 2 - a);
      const taken = hit && FLOOR + STEP * lvl > hit.lo - 26 && FLOOR + STEP * lvl < hit.hi + 22 && !clear(Math.cos(a) * r, Math.sin(a) * r, 11);
      crowd.setMatrixAt(i, m4.scale(one.setScalar(taken || near < (turn(a, NORTH) * r < 60 ? 42 : 22) ? 0 : .92 + odd * .04)).setPosition(Math.cos(a) * (r + odd * .2), FLOOR + STEP * lvl + .04, Math.sin(a) * (r + odd * .2)));
    }
    one.set(1, 1, 1);
    crowd.instanceMatrix.needsUpdate = true;
  }

  const last = new V(1e9, 0, 0), shown = [inside, crowd, close, cars, fx, glass];
  let goal = 0, from = 0, start = -1e9, sunk = false;
  return {
    bowl: B, crossing: hit, home,

    // Below ground only a rider near the bowl sees it, with the roof whole.

    under(on) { sunk = on; if (!on) K.group.visible = true; },
    update(t, dt, cam) {
      eye.copy(cam.position).sub(O);
      const flat = Math.hypot(eye.x, eye.z), rise = Math.atan2(eye.y, flat) / TAU * 360, within = flat < 760 && eye.y < 100;
      if (sunk && !(K.group.visible = flat < 900)) return;
      const want = !sunk && eye.length() < (goal ? OPEN_AT + 80 : OPEN_AT) && (rise > (goal ? RISE - 4 : RISE) || within) ? 1 : 0;
      if (want !== goal) { from = open.value; goal = want; start = last.distanceTo(cam.position) > 400 ? -1e9 : t; }
      last.copy(cam.position);
      const u = THREE.MathUtils.clamp((t - start) / 2, 0, 1);
      open.value = lerp(from, goal, u * u * (3 - 2 * u));
      wedge.visible = open.value < .999;

      // A shut roof hides the town from outside, so its parts draw only through the open wedge or from within.

      const seen = open.value > .001 || within;
      for (const m of shown) m.visible = seen && (m !== close || eye.length() < 1300);
      if (!seen) return;
      settle(cam);

      mirror.rotation.set(0, t * 2.4e-6, Math.PI / 4 + .04);
      for (let i = 0; i < TRAMS; i++) {
        const l = i % 3, lvl = 3 + l * 4, r = INNER + DEEP * (lvl - 1) + 11, train = Math.floor(i / 12), car = Math.floor(i / 3) % 4, dir = l % 2 ? -1 : 1;
        const a = dir * (t * 9 / r + train * TAU / 6) + car * 10.2 / r;
        p4.set(Math.cos(a) * r, FLOOR + STEP * lvl + .7, Math.sin(a) * r);
        cars.setMatrixAt(i, m4.compose(p4, q4.setFromEuler(e4.set(0, -a, .06)), one));
      }
      for (let i = 0; i < lifts.length; i++) {
        const [b, top] = lifts[i], w = (t / (50 + i % 7 * 6) + i * .37) % 2, k = THREE.MathUtils.smoothstep(w < 1 ? w : 2 - w, .06, .94);
        p4.copy(b).lerp(top, .02 + .9 * k);
        p4.x *= 1 - 2.6 / Math.hypot(b.x, b.z); p4.z *= 1 - 2.6 / Math.hypot(b.x, b.z);
        cars.setMatrixAt(TRAMS + i, m4.compose(p4, q4.setFromEuler(e4.set(-Math.PI / 2, -Math.atan2(b.z, b.x), 0)), one));
      }
      cars.instanceMatrix.needsUpdate = true;
    },
  };
}
