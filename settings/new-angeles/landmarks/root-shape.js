// The shape of the Root: the column's curve and the tables of its eight legs, in meters from the tether and above the
// Root's ground. beanstalk.js builds the outside from it. The spire shader in engine/rise.worker.js repeats it by hand.

// The column. MIX is the share of the steep old curve; the rest is the slimmer curve of the 2026 design.

export const BODY = 337.5, CROWN = 346.5, MIX = .6;
const old = y => 26 + 70 * Math.pow(1 - Math.min(y, BODY) / BODY, 1.5);
const slim = y => 32 + 18 * Math.max(0, 1 - y / 337) + 44 * Math.max(0, 1 - y / 110) ** 2;
export const columnR = (y, mix = MIX) => Math.max(32, mix * old(y) + (1 - mix) * slim(y));

// The legs stand at 22.5° + 45° k, a great one at every even k. Rows of a table: height, outer radius, depth inward and
// half the width.

export const LEGS = 8, legA = k => (k + .5) * Math.PI / 4;
const GREAT = { top: 275, open: [112, 136, 206, 228], rows: [
  [0, 141, 32, 17], [40, 137, 31, 16.4], [90, 126, 30.5, 15.6], [140, 112, 28, 14], [190, 96.5, 26, 12.5], [225, 83, 24, 9.8], [250, 71, 15, 6.2], [275, 60, 3, 1.5]] };
const SLIM = { top: 135, open: null, rows: [
  [0, 130, 20, 7], [40, 112, 17, 6.1], [85, 90, 13, 5.1], [115, 71, 10, 3.3], [135, 57, 3, 2]] };

const leg = T => {
  const at = i => y => {
    const k = T.rows.findIndex(r => y <= r[0]);
    if (k < 1) return (k ? T.rows.at(-1) : T.rows[0])[i];
    const a = T.rows[k - 1], b = T.rows[k];
    return a[i] + (b[i] - a[i]) * (y - a[0]) / (b[0] - a[0]);
  };
  const out = at(1), deep = at(2), half = at(3);

  // face is the flat front that carries the dots. It stands .35 of the half width before the corners.

  return { ...T, great: T === GREAT, out, half, in: y => out(y) - deep(y), face: y => out(y) + .35 * half(y) };
};
export const GREAT_LEG = leg(GREAT), SLIM_LEG = leg(SLIM), legOf = k => k % 2 ? SLIM_LEG : GREAT_LEG;

// The web that ties a leg to the column is narrower than the leg.

export const webHalf = (L, y) => L.half(y) * (L.great ? .72 : .5);
