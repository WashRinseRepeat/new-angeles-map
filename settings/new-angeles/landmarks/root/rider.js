// The rider's pod in the Root's hall (beanstalk/board.js). It is one of the timetable's pods with a sliding door toward the
// gangway and a lit cabin on its lower deck. The hull has a hole at the door, so the cabin shows from the bridge. The door and
// the cabin are INVENTED.
//
// place(state) sets it, and place(null) hides it:
//   y        the clamp's height over the Root's ground
//   door     0 shut to 1 open
//   within   the camera stands in the cabin, so the hull is off

import { DECKS, DOOR, HANG, R, SILL } from '../pod.js';

// Angles run round the pod's middle from south toward east, so the door stands at -PI / 2. The big window looks south, and
// its panes run between the angles in VIEW. A row of small windows looks east.

const WALL = R - .2, LOW = DOOR.y - DOOR.h / 2, TOP = DECKS[1] - .3, WEST = -Math.PI / 2, HALF = DOOR.half;
const VIEW = [-1.02, -.64, .12, .5], HEAD = -2, BED = DECKS[0] + SILL, EAST = [1, 1.3, 1.6, 1.9, 2.2];

function cabin(THREE) {
  const pos = [], col = [], at = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
  const tri = (p, c) => { for (const q of p) { pos.push(...q); col.push(...c); } };
  const quad = (a, b, c, d, rgb) => { tri([a, b, c], rgb); tri([a, c, d], rgb); };

  // A piece of wall between two angles and heights, and a bar that stands proud of it.

  const wall = (a, b, y0, y1, rgb, r = WALL) => { const n = Math.max(1, Math.ceil((b - a) / .14)); for (let i = 0; i < n; i++) { const s = a + (b - a) * i / n, e = a + (b - a) * (i + 1) / n; quad(at(s, r, y0), at(e, r, y0), at(e, r, y1), at(s, r, y1), rgb); } };
  const ring = (a, b, r0, r1, y, rgb) => { const n = Math.max(1, Math.ceil((b - a) / .14)); for (let i = 0; i < n; i++) { const s = a + (b - a) * i / n, e = a + (b - a) * (i + 1) / n; quad(at(s, r0, y), at(e, r0, y), at(e, r1, y), at(s, r1, y), rgb); } };
  const bar = (a, b, y0, y1, deep, rgb, lit = 1.25) => {
    wall(a, b, y0, y1, rgb, WALL - deep);
    ring(a, b, WALL - deep, WALL, y1, rgb.map(v => v * lit)); ring(a, b, WALL - deep, WALL, y0, rgb.map(v => v * .5));
    for (const e of [a, b]) quad(at(e, WALL - deep, y0), at(e, WALL, y0), at(e, WALL, y1), at(e, WALL - deep, y1), rgb.map(v => v * .7));
  };
  const PALE = [.2, .175, .15], DADO = [.07, .06, .055], FRAME = [.055, .06, .072], SEAT = [.12, .05, .038], LAMP = [1.5, 1.28, .95], CYAN = [.12, .5, .8], TAU = Math.PI * 2;

  // Walls. Each stretch is [from, to, opening's foot, opening's head].

  const solid = [];
  const stretch = (a, b, y0, y1) => {
    if (y0 > LOW) { wall(a, b, LOW, Math.min(y0, BED - .35), DADO); wall(a, b, BED - .35, y0, PALE.map(v => v * .8)); }
    wall(a, b, y1, TOP, PALE);
  };
  const end = WEST + TAU;
  stretch(WEST - HALF, WEST + HALF, LOW, DOOR.y + DOOR.h / 2);
  stretch(VIEW[0], VIEW.at(-1), BED, HEAD);
  stretch(EAST[0], EAST.at(-1), BED, -2.9);
  solid.push([WEST + HALF, VIEW[0]], [VIEW.at(-1), EAST[0]], [EAST.at(-1), end - HALF]);
  for (const [a, b] of solid) { wall(a, b, LOW, BED - .35, DADO); wall(a, b, BED - .35, TOP, PALE); }

  // Window frames: posts, a head and a ledge with a line of light under it.

  for (const [list, head] of [[VIEW, HEAD], [EAST, -2.9]]) {
    const a = list[0], b = list.at(-1);
    for (const p of list) bar(p - .022, p + .022, BED, head, .16, FRAME);
    bar(a - .03, b + .03, head, head + .14, .16, FRAME);
    bar(a - .03, b + .03, BED - .12, BED, .3, [.16, .105, .065], 1.5);
    wall(a, b, BED - .2, BED - .15, CYAN, WALL - .06);
  }

  // The door's jambs and the lamp over it.

  for (const s of [-1, 1]) { const a = WEST + s * HALF; quad(at(a, WALL - .1, LOW), at(a, R + .1, LOW), at(a, R + .1, DOOR.y + DOOR.h / 2), at(a, WALL - .1, DOOR.y + DOOR.h / 2), FRAME); }
  ring(WEST - HALF, WEST + HALF, WALL - .1, R + .1, DOOR.y + DOOR.h / 2 - .01, FRAME);
  ring(WEST - HALF, WEST + HALF, WALL - .5, R + .1, LOW + .02, [.8, .48, .06]);

  // Floor and ceiling, each with a ring of light.

  for (const [r0, r1, c] of [[0, 1.6, [.1, .078, .063]], [1.6, 1.7, [.45, .34, .22]], [1.7, 3.5, [.075, .058, .048]], [3.5, WALL, [.045, .04, .038]]]) ring(0, TAU, r0, r1, LOW, c);
  for (const [r0, r1, c] of [[0, 2.2, [.2, .175, .15]], [2.2, 2.5, LAMP], [2.5, 3.9, [.17, .15, .13]], [3.9, 4.05, LAMP.map(v => v * .7)], [4.05, WALL, [.14, .125, .11]]]) ring(0, TAU, r0, r1, TOP, c);

  // A padded bench runs under the east windows and along the back wall, with a lit strip for each seat behind it.

  for (let a = .72; a < 4.2; a += .29) { bar(a, a + .26, LOW + .12, LOW + .5, .75, SEAT, 1.9); if (a > EAST.at(-1)) { bar(a, a + .26, LOW + .55, BED + .5, .16, SEAT, 1.6); wall(a + .11, a + .15, BED + .75, BED + 1.7, LAMP, WALL - .04); } }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

export function riderPod(H, { body, lit, hull }) {
  const THREE = H.THREE, group = new THREE.Group(), pivot = new THREE.Group();

  // Both hull materials leave out what stands before the doorway. The lit one keeps its color in the dark.

  const hole = `{ vec3 q = vL - vec3(${HANG.map(v => v.toFixed(3))}); if (q.x < 0. && abs(atan(q.z, -q.x)) < ${HALF.toFixed(3)} && q.y > ${LOW.toFixed(3)} && q.y < ${(LOW + DOOR.h).toFixed(3)} && length(q.xz) < ${(R + .14).toFixed(2)}) discard; }`;
  const cut = (m, light) => {
    const o = m.clone();
    o.vertexShader = o.vertexShader.replace('void main(){', 'varying vec3 vL; void main(){ vL = position;');
    o.fragmentShader = o.fragmentShader.replace('void main(){', `varying vec3 vL; void main(){ ${hole}`);
    if (light) o.fragmentShader = o.fragmentShader.replace('vC * light', 'vC * .456');
    return o;
  };

  // The hall's hull shader reads an instance matrix, so the pod is an instanced mesh of one.

  const one = (g, m) => { const o = new THREE.InstancedMesh(g, m, 1); o.setMatrixAt(0, new THREE.Matrix4()); o.frustumCulled = false; group.add(o); return o; };
  const shell = [one(body, cut(hull)), one(lit, cut(hull, true))];
  const mesh = (g, m, into) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; into.add(o); return o; };
  pivot.position.set(...HANG);
  group.add(pivot);
  mesh(cabin(THREE), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }), pivot);

  // Two curved leaves slide apart round the doorway.

  const leafMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, .43, .33), side: THREE.DoubleSide }), edgeMat = new THREE.MeshBasicMaterial({ color: 0x171b22 });
  const leaves = [-1, 1].map(k => {
    const leaf = new THREE.Group(), e = WEST + k * .012;
    mesh(new THREE.CylinderGeometry(R + .22, R + .22, DOOR.h, 6, 1, true, WEST + (k > 0 ? 0 : -HALF), HALF).translate(0, DOOR.y, 0), leafMat, leaf);
    mesh(new THREE.BoxGeometry(.16, DOOR.h, .16).translate(Math.sin(e) * (R + .3), DOOR.y, Math.cos(e) * (R + .3)), edgeMat, leaf);
    pivot.add(leaf);
    return { k, leaf };
  });
  group.visible = false;
  return {
    group,
    place(st) {
      group.visible = !!st;
      if (!st) return;
      group.position.y = st.y;
      for (const m of shell) m.visible = !st.within;
      for (const { k, leaf } of leaves) leaf.rotation.y = k * st.door * 1.1 * HALF;

      // The hall places the pod after the scene has set its matrices, so the pod sets its own. Without this it draws a
      // frame behind the rider, which is .8 m at 50 m/s.

      group.updateMatrixWorld(true);
    },
  };
}
