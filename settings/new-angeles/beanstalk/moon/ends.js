// Where the tube-lev lines end. stationEnds() works out each end from its place, so an end follows the place when it
// moves. resolveLine() turns a line of plan.json into points. Plain JS: the planner imports it too.

const { PI, sin, cos, hypot } = Math, D = PI / 180;

const toward = (a, b, r) => { const L = hypot(b.x - a.x, b.z - a.z); return [a.x + (b.x - a.x) / L * r, a.z + (b.z - a.z) / L * r]; };
const polar = (s, deg, r) => [s.x + sin(deg * D) * r, s.z - cos(deg * D) * r];
const turned = (x, z, dx, dz, a, b) => { const L = hypot(dx, dz), fx = dx / L, fz = dz / L; return [x + fz * a + fx * b, z - fx * a + fz * b]; };

// Each end is [x, z, height of the tube's center over the ground]. They meet the stations the landmarks built. S is the
// sites object of plan.json.

export function stationEnds(S) {
  const U = [.9306, .3662], fmEnd = (k, dx, dz) => { const L = hypot(dx, dz), v = 30 * sin(k * 3.1) * (1 - .35), x = S.framauro.x + U[0] * 214 * k - U[1] * v, z = S.framauro.z + U[1] * 214 * k + U[0] * v; return [x + dx / L * 63, z + dz / L * 63, 4.6]; };
  const SHIELD = { x: S.sprawl.starshield[0], z: S.sprawl.starshield[1] };
  const deck = (s, a, b, to) => { const [x, z] = turned(s.x, s.z, SHIELD.x - S.sprawl.x, SHIELD.z - S.sprawl.z, a, b); return [...toward({ x, z }, to, 24), 5]; };
  const dock = (deg, to) => { const [x, z] = polar(S.docklands, deg, 1385); return [...toward({ x, z }, to, 24), 5]; };
  const [shx, shz] = turned(SHIELD.x, SHIELD.z, S.sprawl.x - SHIELD.x, S.sprawl.z - SHIELD.z, 58, 365);
  return {
    lunaKaguya: [...toward(S.lunacent, S.kaguya, 802), 4.6], lunaDocks: [...toward(S.lunacent, S.framauro, 802), 4.6], lunaMelange: [...toward(S.lunacent, S.hbrd, 802), 4.6],
    lunaSun: [...toward(S.lunacent, S.sunwoods, 802), 3.4], lunaArena: [...toward(S.lunacent, S.arena, 802), 3.4], lunaHarriman: [...toward(S.lunacent, S.harriman, 802), 3.4],
    arena: [S.arena.x + 210.6, S.arena.z + 113.6, 5], sunwoods: [S.sunwoods.x + 402.6, S.sunwoods.z - 129, 5],
    hbSouth: [S.hbrd.x + sin(.4) * 445, S.hbrd.z + cos(.4) * 445, 4.4], hbEast: [S.hbrd.x + sin(2.03) * 445, S.hbrd.z + cos(2.03) * 445, 4.4],
    portNorth: [...polar(S.kaguya, .8, 2015), 7], portWest: [...polar(S.kaguya, 289.9, 2015), 7], portEast: [...polar(S.kaguya, 123.3, 2015), 7],
    sunEast: [S.bluesun.x + cos(20 * D) * 498, S.bluesun.z + sin(20 * D) * 498, 4.4], sunWest: [S.bluesun.x + cos(163 * D) * 498, S.bluesun.z + sin(163 * D) * 498, 4.4],
    jinEast: [...toward(S.jinteki, S.bluesun, 376), 9.4], jinSouth: [...toward(S.jinteki, S.tranquility, 401), 9.4], jinWest: [...toward(S.jinteki, S.tsuki, 376), 9.4],
    tranq: [...toward({ x: S.tranquility.x + 72, z: S.tranquility.z - 535 }, { x: S.tranquility.x + 72 + S.jinteki.x - S.tranquility.x, z: S.tranquility.z - 535 + S.jinteki.z - S.tranquility.z }, 31), 9.4],
    tsuki: [...toward(S.tsuki, S.jinteki, 283), 9.4],
    fmEast: fmEnd(1, S.lunacent.x - S.framauro.x, S.lunacent.z - S.framauro.z), fmWest: fmEnd(-1, S.docklands.x - S.framauro.x, S.docklands.z - S.framauro.z),
    docksEast: dock(109.7, S.framauro), docksSouth: dock(211.4, S.sprawl),
    sprawlNorth: deck(S.sprawl, -14, -482, S.docklands), sprawlSouth: deck(S.sprawl, 52, 470, SHIELD),
    melange: [...toward({ x: polar(S.melange, 243, 676)[0], z: polar(S.melange, 243, 676)[1] }, S.hbrd, 20), 6],
    seGate: [...toward({ x: polar(S['melange-se'], 303, 2950)[0], z: polar(S['melange-se'], 303, 2950)[1] }, { x: 4060, z: 3620 }, 19), 6],
    shield: [...toward({ x: shx, z: shz }, S.sprawl, 24), 5],
    ruins: [S.ruins.x + cos(-22 * D) * 394, S.ruins.z + sin(-22 * D) * 394, 6],
  };
}

// The points of a line as [x, z]. A point of plan.json is [x, z], "@end" (a station end) or "#junction". J is the
// junctions object. ends saves the work when many lines share one set.

export function resolveLine(line, S, J, ends = stationEnds(S)) {
  return line.pts.map(p => {
    if (typeof p !== 'string') return [p[0], p[1]];
    const q = p[0] === '@' ? ends[p.slice(1)] : p[0] === '#' ? J[p.slice(1)] : null;
    if (!q) throw new Error(`line ${line.name}: no point ${p}`);
    return [q[0], q[1]];
  });
}

// The pressurized corridor from Harriman Dome to Angel Arena. Its bends keep their place between the two.

export function corridor(S) {
  const { harriman: h, arena: a } = S, dx = a.x - h.x - (900 - 2725), dz = a.z - h.z - (-1925 + 2100);
  return [[-247, -9, 0], [-630, -62, .35], [-1015, -62, .56], [-1325, 40, .73], [-1576, 183, 1]].map(([x, z, k]) => [h.x + x + dx * k, h.z + z + dz * k]);
}
