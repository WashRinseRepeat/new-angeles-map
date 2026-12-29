// The shape of the Root: the column's curve and the tables of its eight legs, in meters from the tether and above the
// Root's ground. beanstalk.js builds the outside from it. The spire shader in engine/rise.worker.js repeats it by hand.

// The Root stands in two stages with the sky ring between them. The lower stage is the column and the eight legs up to
// RING.y0. The upper stage is a narrower column with eight buttresses of its own, from the ring's roof RING.y1 to BODY.
// Its top opens into a cup that holds the plaza. RIM is the radius of the plaza's deck and sets the width of the cup.

export const BODY = 590.6, CROWN = 599.6, RING = { y0: 296, y1: 334, r: 100 }, RIM = 75;

// The column of the lower stage. MIX is the share of the steep old curve; the rest is the slimmer curve of the 2026 design.

export const MIX = .6;
const old = y => 26 + 70 * Math.pow(1 - Math.min(y, 337.5) / 337.5, 1.5);
const slim = y => 32 + 18 * Math.max(0, 1 - y / 337) + 44 * Math.max(0, 1 - y / 110) ** 2;
const lower = (y, mix) => Math.max(32, mix * old(y) + (1 - mix) * slim(y));

// The upper stage's column. It takes over inside the ring, over 12 m.

const upper = y => 32 + 11 * Math.max(0, 1 - Math.max(0, y - RING.y1) / 235) ** 1.6;
export const columnR = (y, mix = MIX) => {
  const k = Math.min(1, Math.max(0, (y - RING.y0 - 14) / 12));
  return k ? lower(y, mix) * (1 - k) + upper(y) * k : lower(y, mix);
};

// smooth(rows) runs an even curve through a table: smooth(rows)(i)(y) reads column i at height y. linear(rows) joins the
// rows with straight lines.

const smooth = rows => {
  const n = rows.length - 1, slope = (k, i) => {
    const a = rows[Math.max(0, k - 1)], b = rows[Math.min(n, k + 1)];
    return (b[i] - a[i]) / (b[0] - a[0]);
  };
  return i => y => {
    if (y <= rows[0][0]) return rows[0][i];
    if (y >= rows[n][0]) return rows[n][i];
    const k = rows.findIndex(r => y <= r[0]), a = rows[k - 1], b = rows[k], h = b[0] - a[0], t = (y - a[0]) / h, u = 1 - t;
    return a[i] * (1 + 2 * t) * u * u + slope(k - 1, i) * h * t * u * u + b[i] * (1 + 2 * u) * t * t - slope(k, i) * h * u * t * t;
  };
};
const linear = rows => i => y => {
  const k = rows.findIndex(r => y <= r[0]);
  if (k < 1) return (k ? rows.at(-1) : rows[0])[i];
  const a = rows[k - 1], b = rows[k];
  return a[i] + (b[i] - a[i]) * (y - a[0]) / (b[0] - a[0]);
};

// The cup opens from the upper column at CUP. A narrower cup starts higher, so its flare keeps the same slope. coreR is
// the outside of the column and cup together.

export const CUP = 474 + (98 - RIM) * .9;
const up = (y0, y1, t) => y0 + (y1 - y0) * t;
const cup = smooth([[0, 0], [.265, .083], [.52, .239], [.735, .477], [.89, .743], [1, 1]].map(([t, q]) => [up(CUP, BODY, t), up(columnR(CUP), RIM - 10, q)]))(1);
export const coreR = y => y > CUP ? Math.max(columnR(y), cup(y)) : columnR(y);

// The plaza is a wide deck round the crown's ring: the height of its floor, and the top of its glass wall as radius and
// height.

export const PLAZA = { y: CROWN + 1.2, wall: [RIM + 4.5, CROWN + 9 + (RIM - 54) * .136] };

// The legs stand at 22.5° + 45° k, a great one at every even k. Rows of a table: height, outer radius, depth inward and
// half the width. A great leg bends out again above 225 m and carries the ring. Each row of open is an opening in a leg's web:
// foot, spring of the lower arch, spring of the upper arch and head.

export const LEGS = 8, legA = k => (k + .5) * Math.PI / 4;
const GREAT = { base: 0, top: 299, open: [[112, 136, 206, 228]], rows: [
  [0, 141, 32, 17], [40, 137, 31, 16.4], [90, 126, 30.5, 15.6], [140, 112, 28, 14], [190, 96.5, 26, 12.5], [225, 83, 24, 9.8], [250, 79, 25, 8.6], [275, 82, 30, 8], [299, 92, 43, 8]] };
const SLIM = { base: 0, top: 135, open: null, rows: [
  [0, 130, 20, 7], [40, 112, 17, 6.1], [85, 90, 13, 5.1], [115, 71, 10, 3.3], [135, 57, 3, 2]] };

// The upper stage's buttresses stand on the ring's roof over the legs. The tall ones stand over the great legs. They lean
// in to a waist, then out again to carry the plaza's rim, and end in tips over it.

const WAIST = CUP - 14, TIP = CROWN + 26, tall = t => up(WAIST, CROWN, t), lean = q => up(52.5, RIM + 7, q);
const TALL = { base: RING.y1, top: TIP, open: [[352, 368, 424, 440], [.06, .16, .42, .58].map(tall)], rows: [
  [334, 68, 10, 5], [370, 62, 9.5, 4.6], [410, 56.5, 9, 4.2], [WAIST, 52.5, 8.5, 3.9], [tall(.31), lean(.06), 9, 4.2], [tall(.59), lean(.32), 11, 5],
  [tall(.825), lean(.66), 12.5, 5.8], [CROWN, lean(1), 12, 5.2], [TIP, RIM + 21, 2, 1.2]] };
const SHORT = { base: RING.y1, top: 436, open: null, rows: [
  [334, 60, 10, 3.4], [370, 53, 8.5, 3], [410, 46.5, 6, 2.3], [436, 41.5, 2.5, 1.1]] };

// A stay springs from the column over each short buttress and carries the rim between two tall ones.

const FOOT = CUP - 28, stay = (t, q) => [up(FOOT, 612, t), up(36, RIM, q)];
const STAY = { base: FOOT, top: 612, open: null, rows: [
  [...stay(0, 0), 5, 1.8], [...stay(.32, .137), 9, 3], [...stay(.565, .371), 12, 3.8], [...stay(.75, .677), 14, 4.4], [...stay(.88, 1), 14, 4.4], [612, RIM + 12, 2, 1]] };

const leg = (T, curve) => {
  const at = curve(T.rows), out = at(1), deep = at(2), half = at(3);

  // face is the flat front that carries the dots. It stands .35 of the half width before the corners.

  return { ...T, great: T === GREAT, wide: !!T.open, out, half, in: y => out(y) - deep(y), face: y => out(y) + .35 * half(y) };
};
export const GREAT_LEG = leg(GREAT, linear), SLIM_LEG = leg(SLIM, linear), legOf = k => k % 2 ? SLIM_LEG : GREAT_LEG;
const TALL_LEG = leg(TALL, smooth), SHORT_LEG = leg(SHORT, linear);
export const STAY_LEG = leg(STAY, smooth);
export const upperLegOf = k => k % 2 ? SHORT_LEG : TALL_LEG;

// The web that ties a leg to the column is narrower than the leg.

export const webHalf = (L, y) => L.half(y) * (L.wide ? .72 : .5);
