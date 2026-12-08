// The open-ground analysis (generator.js fillCells) gives the same result on every load, so a deploy bakes it
// into a packed file (gen/bake-fill.mjs) and the map reads it instead of computing it. The file holds the infill
// sites, the jungle band cells and the fill cells. Only deploy.sh and the public export bake, each into the tree
// it just built, so a file never outlives the code and data it came from. Without the file the map computes.
//
// Sites and cells store their numbers as 32-bit floats. snap() rounds the computed values the same way, so a
// baked load and a computed load build the same city.

const MAGIC = 0x3246414e; // 'NAF2'
const f32 = Math.fround;

// A site's derived fields (turn, outline, area) follow from its stored ones.

function shape(f) {
  f.c = Math.cos(f.a); f.s = Math.sin(f.a); f.area = f.w * f.d;
  const hw = f.w / 2, hd = f.d / 2;
  f.poly = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => [f.cx + p * hw * f.c + q * hd * f.s, f.cz - p * hw * f.s + q * hd * f.c]);
  return f;
}

export function snap({ cells, infill, band }) {
  for (const f of infill) {
    for (const k of ['cx', 'cz', 'w', 'd', 'a', 'edge']) f[k] = f32(f[k]);
    if ('posh' in f) { f.posh = f32(f.posh); f.urban = f32(f.urban); }
    shape(f);
  }
  for (const c of cells) { c.x = f32(c.x); c.z = f32(c.z); c.a = f32(c.a); }
  for (const c of band) { c.x = f32(c.x); c.z = f32(c.z); }
}

// Layout: a header of four words, the kit names as JSON padded to 4 bytes, then the float columns, then the byte
// columns. A site's kit byte is 255 for an infill site, 254 for a lane plot with no kit of its own.

const SITE_F = ['cx', 'cz', 'w', 'd', 'a', 'edge', 'posh', 'urban'];

export function encode({ cells, infill, band }) {
  const kits = [...new Set(infill.map(f => f.kit).filter(k => k !== undefined))];
  const names = new TextEncoder().encode(JSON.stringify(kits)), pad = (names.length + 3) & ~3;
  const nS = infill.length, nC = cells.length, nB = band.length;
  const floats = nS * SITE_F.length + nC * 3 + nB * 2, bytes = nS * 3;
  const buf = new ArrayBuffer(16 + pad + floats * 4 + bytes);
  new Uint32Array(buf, 0, 4).set([MAGIC, nS, nC, nB]);
  new Uint8Array(buf, 16, names.length).set(names);
  const F = new Float32Array(buf, 16 + pad, floats), B = new Int8Array(buf, 16 + pad + floats * 4, bytes);
  let o = 0;
  for (const k of SITE_F) for (const f of infill) F[o++] = f[k] ?? 0;
  for (const k of ['x', 'z', 'a']) for (const c of cells) F[o++] = c[k];
  for (const k of ['x', 'z']) for (const c of band) F[o++] = c[k];
  infill.forEach((f, i) => {
    B[i] = f.front.x; B[nS + i] = f.front.z;
    B[2 * nS + i] = !('posh' in f) ? -1 : f.kit === undefined ? -2 : kits.indexOf(f.kit);
  });
  return buf;
}

export function decode(buf) {
  if (!buf || buf.byteLength < 16) return null;
  const [magic, nS, nC, nB] = new Uint32Array(buf, 0, 4);
  if (magic !== MAGIC) return null;
  const body = new Uint8Array(buf, 16), end = body.indexOf(93) + 1, kits = JSON.parse(new TextDecoder().decode(body.subarray(0, end)));
  const pad = (end + 3) & ~3, floats = nS * SITE_F.length + nC * 3 + nB * 2;
  const F = new Float32Array(buf, 16 + pad, floats), B = new Int8Array(buf, 16 + pad + floats * 4, nS * 3);
  const infill = [], cells = [], band = [];
  for (let i = 0; i < nS; i++) {
    const f = { cx: F[i], cz: F[nS + i], w: F[2 * nS + i], d: F[3 * nS + i], a: F[4 * nS + i], edge: F[5 * nS + i], front: { x: B[i], z: B[nS + i] } };
    const k = B[2 * nS + i];
    if (k !== -1) { f.posh = F[6 * nS + i]; f.urban = F[7 * nS + i]; f.kit = k === -2 ? undefined : kits[k]; }
    infill.push(shape(f));
  }
  let o = nS * SITE_F.length;
  for (let i = 0; i < nC; i++) cells.push({ x: F[o + i], z: F[o + nC + i], a: F[o + 2 * nC + i] });
  o += nC * 3;
  for (let i = 0; i < nB; i++) band.push({ x: F[o + i], z: F[o + nB + i] });
  return { cells, infill, band };
}
