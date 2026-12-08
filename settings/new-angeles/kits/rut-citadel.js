// Phase G landmarks for Rutherford (SotB 162–164, WoA 129).
// The Citadel of the Starlight Crusade: a glass Gothic hall and tower in a ring of light-throwing spires.

export const kits = () => ({});

export function landmarks(H) {
  const { THREE, SKINS, GLOWS, PROPS, bld, prop, glow, put, beam, laser, pool, beacon, textSign } = H;

  const dim = (c, k) => c.map(v => v * k);
  const STAR = [1.5, 1.6, 1.9], ICE = [.5, .85, 1.7], VIO = [1.1, .45, 1.7], GOLD = [1.6, 1.2, .5], WARM = [1.4, 1.15, .8];
  const STEEL = [.42, .45, .52], PAVE = [.2, .2, .22], PLANT = [.05, .16, .08];

  // Stained transplas: a pointed arch of coloured cells round a white star, clear outside the arch.
  // Every window shares one material, so they merge into one draw.

  let glassMat;
  const stained = () => glassMat ??= new THREE.MeshBasicMaterial({ alphaTest: .5, side: THREE.DoubleSide, color: new THREE.Color(1.2, 1.2, 1.25),
    map: H.canvasTexture(256, 512, (g, W, Hh) => {
      const sp = Hh * .42, arch = () => {
        g.beginPath(); g.moveTo(0, Hh); g.lineTo(0, sp);
        g.quadraticCurveTo(0, sp * .3, W / 2, 0); g.quadraticCurveTo(W, sp * .3, W, sp); g.lineTo(W, Hh); g.closePath();
      };
      g.save(); arch(); g.clip();
      const COLS = ['#5a2fd0', '#2a5ee8', '#19b8e0', '#e0a02a', '#c0309a', '#3a2a90', '#7fd0ff'];
      let s = 7;
      const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let y = 0; y < Hh; y += 32) for (let x = 0; x < W; x += 32) {
        g.fillStyle = COLS[Math.floor(rnd() * COLS.length)]; g.fillRect(x, y, 32, 32);
      }
      g.strokeStyle = '#0a0c14'; g.lineWidth = 5;
      for (let x = 0; x <= W; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, Hh); g.stroke(); }
      for (let y = 0; y <= Hh; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      const cx = W / 2, cy = sp * .62;
      g.fillStyle = '#fffbe8'; g.beginPath();
      for (let k = 0; k < 16; k++) {
        const a = k / 16 * Math.PI * 2, rr = k % 2 ? 20 : 70;
        g.lineTo(cx + Math.sin(a) * rr, cy - Math.cos(a) * rr);
      }
      g.closePath(); g.fill(); g.stroke();
      g.restore();
      g.lineWidth = 12; arch(); g.stroke();
    }) });

  // A stained window, w × h with its foot at y. ry turns it to face along (sin ry, cos ry).

  const plane = new THREE.PlaneGeometry(1, 1);
  const window_ = (x, y, z, w, h, ry = 0) => {
    const m = new THREE.Mesh(plane, stained());
    m.position.set(x, y + h / 2, z); m.scale.set(w, h, 1); m.rotation.y = ry;
    H.decor.add(m);
  };

  // A pointed arch outline in light strips, on a face that looks along +z at depth z.

  const arch = (x, y, z, w, spring, apex, rgb, t = .35) => {
    for (const s of [-1, 1]) {
      const a = [x + s * w / 2, y, z], b = [x + s * w / 2, y + spring, z], m = [x + s * w * .36, y + spring + (apex - spring) * .62, z], c = [x, y + apex, z];
      beam(a, b, t, rgb, 'glow'); beam(b, m, t, rgb, 'glow'); beam(m, c, t, rgb, 'glow');
    }
  };

  // A light strip round the edge of a w × d roof, t thick, centred at height y.

  const rim = (x, y, z, w, d, rgb, t = .45) => {
    for (const s of [-1, 1]) {
      glow(x, y, z + s * (d / 2 + t / 2 + .1), w + t * 2 + .2, t, t, rgb);
      glow(x + s * (w / 2 + t / 2 + .1), y, z, t, t, d + .2, rgb);
    }
  };

  // A star: a bright core with four long rays and four short ones, on a face that looks along +z.

  const star = (x, y, z, R, rgb) => {
    put(GLOWS.sphere, x, y, z, R * .35, R * .35, R * .2, 0, 0, rgb);
    glow(x, y, z + .1, R * 2, R * .08, .1, rgb); glow(x, y, z + .1, R * .08, R * 2, .1, rgb);
    for (const s of [-1, 1]) beam([x - R * .6, y - s * R * .6, z + .1], [x + R * .6, y + s * R * .6, z + .1], R * .06, dim(rgb, .8), 'glow');
  };

  return {

    // Citadel of the Starlight Crusade: a dark glass hall under a steep glass roof, a portal of nested pointed
    // arches under a stained window, and a glass tower with tall lit windows and a needle crown. Eight slender
    // spires ring the site, tied to the hall by flying buttresses, and four of them throw soft beams into the sky.
    // The forecourt in front (+z) is the plaza every visitor crosses on foot.

    rc_citadel: { at: [497, 561], label: 'Citadel of the Starlight Crusade', labelY: 330, minSide: 52, reach: 300, face: [0, 1], build(x, z, w, d, st, r) {
      const glass = { ...st, base: [.05, .065, .1], win: [.7, .8, 1], lit: .3, grime: .03 };
      const opt = { roof: false, kibble: false };
      const k = Math.min(w, d) / 54;

      // Paving over the whole site, and a forecourt with a star inlaid in light.

      prop('box', x, .15, z, w, .3, d, PAVE);
      const Hw = 26 * k, zb = z - d / 2 + 6, zf = z + d / 2 - 15, L = zf - zb, zc = (zb + zf) / 2, hh = 22 * k, gh = 17 * k;
      const fz = (zf + z + d / 2) / 2;
      for (let q = 0; q < 8; q++) {
        const a = q / 8 * Math.PI * 2, R = q % 2 ? 4 : 8;
        beam([x, .45, fz], [x + Math.sin(a) * R, .45, fz + Math.cos(a) * R], .25, dim(STAR, .5), 'glow');
      }
      put(GLOWS.ring, x, .5, fz, 11, 1, 11, 0, 0, dim(ICE, .6));
      pool(x, fz, 14, [.1, .1, .14]);

      // Planters with trees along the forecourt sides.

      for (const s of [-1, 1]) for (const t of [0, 1]) {
        const px = x + s * (w / 2 - 4), pz = zf + 3 + t * 6;
        prop('cyl', px, .8, pz, 3.2, 1, 3.2, STEEL);
        prop('cone', px, 4.2, pz, 3.4, 6, 3.4, PLANT);
        glow(px, 1.4, pz, 3.3, .15, 3.3, dim(ICE, .3));
      }

      // Hall: glass walls with fins, a steep glass gable roof, light ribs over the roof, and lancets in the sides.

      bld(x, zc, Hw, L, hh, glass, r, { ...opt, skin: SKINS.fins, lit: .12 });
      bld(x, zc, L + .6, Hw + 1.2, gh, glass, r, { ...opt, y0: hh - .3, shape: 'gable', ry: Math.PI / 2, lit: .08 });
      const sl = Math.hypot((Hw + 1.2) / 2, gh), nx = gh / sl * .4, ny = (Hw + 1.2) / 2 / sl * .4;
      for (let q = 0; q <= 4; q++) {
        const pz = zb + .3 + (L - .6) * q / 4;
        for (const s of [-1, 1]) beam([x + s * ((Hw + 1.2) / 2 + nx), hh - .3 + ny, pz], [x + s * nx * .2, hh - .3 + gh + ny, pz], .2, dim(STAR, .3), 'glow');
      }
      glow(x, hh - .3 + gh + .5, zc, .5, .5, L + .6, dim(STAR, .8));
      for (let q = 0; q < 4; q++) for (const s of [-1, 1]) {
        const pz = zb + 4 + (L - 8) * (q + .5) / 4;
        window_(x + s * (Hw / 2 + .2), 4 * k, pz, 4 * k, 15 * k, s * Math.PI / 2);
      }

      // Portal: a pale porch with three receding pointed arches round a warm lit door, and the great stained
      // window above it in the gable.

      const Pw = 12 * k, Ph = 14 * k, Pd = 3;
      prop('box', x, Ph / 2, zf + Pd / 2, Pw, Ph, Pd, STEEL);
      prop('cone', x, Ph + 3 * k, zf + Pd / 2, Pw * 1.05, 6 * k, Pd * 1.6, STEEL);
      glow(x, 4.2 * k, zf + Pd + .1, Pw * .32, 8.4 * k, .2, WARM);
      for (let q = 0; q < 3; q++) arch(x, 0, zf + Pd + .3 + q * .15, Pw * (.5 + q * .14), 8 * k + q, 11 * k + q * 1.2, q ? dim(ICE, .9) : dim(STAR, .9));
      textSign('STARLIGHT CRUSADE', x, Ph + .2, zf + Pd + .9, Pw * .9, 1.6 * k, 0, dim(STAR, .9));
      window_(x, Ph + 1.5 * k, zf + .5, Hw * .62, hh + gh * .78 - Ph - 1.5 * k);
      arch(x, Ph + 1.5 * k, zf + .7, Hw * .62 + 1, (hh + gh * .78 - Ph - 1.5 * k) * .42, hh + gh * .78 - Ph - 1.5 * k + .6, dim(STAR, .8), .4);
      pool(x, zf + Pd + 6, 8, [.14, .11, .08]);

      // Tower over the back of the hall: tall lit windows on every face, two setbacks with pinnacles, a glass
      // spire and a needle with a star at its tip.

      const tz = zb + 9 * k, T = 16 * k, th = 200, T2 = T * .7, th2 = 236, top = th2 + 50 + 30;
      bld(x, tz, T, T, th, glass, r, { ...opt, skin: SKINS.fins, lit: .45 });
      bld(x, tz, T2, T2, th2 - th, glass, r, { ...opt, y0: th, skin: SKINS.fins, lit: .5 });
      bld(x, tz, T2 * 1.02, T2 * 1.02, 50, glass, r, { ...opt, y0: th2, shape: 'pyr', lit: .5 });
      prop('cone', x, th2 + 50 + 14, tz, 1.4, 30, 1.4, STEEL);
      star(x, top + 1.5, tz, 3, STAR);
      put(GLOWS.sphere, x, top + 1.5, tz, 2.2, 2.2, 2.2, 0, 0, [2.2, 2.2, 2.4]);
      for (const [fx, fz2] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const ry = Math.atan2(fx, fz2), ox = fx * (T / 2 + .25), oz = fz2 * (T / 2 + .25);
        window_(x + ox, th - 64, tz + oz, T * .6, 52, ry);
        window_(x + fx * (T2 / 2 + .25), th + 6, tz + fz2 * (T2 / 2 + .25), T2 * .55, 22, ry);
        for (const s of [-1, 1]) {
          const u = s * T * .36, gx = x + ox + (fx ? 0 : u), gz = tz + oz + (fx ? u : 0);
          glow(gx, (hh + gh + th - 70) / 2, gz, fx ? .2 : .5, th - 70 - hh - gh, fx ? .5 : .2, dim(ICE, .8));
        }
      }
      for (const [y, s] of [[th - .3, T], [th2 - .3, T2]]) {
        rim(x, y, tz, s, s, dim(STAR, .8));
        for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          bld(x + cx * (s / 2 - 1), tz + cz * (s / 2 - 1), 2, 2, 10, glass, r, { ...opt, y0: y + .3, shape: 'oct' });
          prop('cone', x + cx * (s / 2 - 1), y + 10.3 + 4, tz + cz * (s / 2 - 1), 2.2, 8, 2.2, STEEL);
          put(GLOWS.sphere, x + cx * (s / 2 - 1), y + 18.6, tz + cz * (s / 2 - 1), .9, .9, .9, 0, 0, STAR);
        }
      }
      put(GLOWS.ring, x, th2 + 10, tz, T2 * 2.2, 1, T2 * 2.2, 0, 0, dim(VIO, .8));
      beacon(x, th2 - 4, tz, r);

      // Ring of spires. Each is a slim glass shaft with light rings and a cone, braced to the hall by a flying
      // buttress, with a lamp at its tip. The four tall ones throw soft beams into the sky. The two front spires frame the forecourt.

      const rx = w / 2 - 3, rz = d / 2 - 3, tops = [];
      for (let q = 0; q < 8; q++) {
        const a = (q + .5) / 8 * Math.PI * 2, sx = Math.sin(a), sz = Math.cos(a), px = x + sx * rx, pz = z + sz * rz;
        const sh = q % 2 ? 72 : 90;
        bld(px, pz, 2.4, 2.4, sh, glass, r, { ...opt, shape: 'oct', skin: SKINS.fins, lit: .5 });
        prop('cone', px, sh + 7, pz, 2.8, 14, 2.8, STEEL);
        for (const y of [hh, sh * .62, sh - 1]) put(GLOWS.ring, px, y, pz, 3.6, 1, 3.6, 0, 0, dim(q % 2 ? VIO : ICE, .9));
        put(GLOWS.sphere, px, sh + 14.6, pz, 1.6, 1.6, 1.6, 0, 0, [2, 2, 2.3]);
        for (const s of [-1, 1]) glow(px + sx * s * 1.4, sh / 2, pz + sz * s * 1.4, .25, sh - 4, .25, dim(q % 2 ? VIO : ICE, .7));
        const hx = Math.max(-Hw / 2, Math.min(Hw / 2, px - x)) + x, hz = Math.max(zb, Math.min(zf, pz)), dx = hx - px, dz = hz - pz, dl = Math.hypot(dx, dz) || 1;
        beam([px + dx / dl * 1.2, hh * .6, pz + dz / dl * 1.2], [hx - dx / dl * .3, hh - 1, hz - dz / dl * .3], .9, STEEL);
        beam([px + dx / dl * 1.2, hh * .6 + .7, pz + dz / dl * 1.2], [hx - dx / dl * .3, hh - .3, hz - dz / dl * .3], .2, dim(ICE, .6), 'glow');
        tops.push({ px, py: sh + 14.6, pz, sx, sz, q });
      }

      // Sky beams: soft cones from the four tall spires and the needle, in one instanced mesh. The needle adds a
      // faint, still laser core so the crown holds a line of light from far away.

      const beams = tops.filter(t => t.q % 2 === 0);
      const soft = new THREE.InstancedMesh(H.beamGeo, H.searchBeam([.75, .85, 1.25], .7), beams.length + 1);
      soft.frustumCulled = false; soft.userData.noTile = true;
      const o = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0);
      const cone = (i, p, dir, len, wide) => {
        o.position.set(...p); o.quaternion.setFromUnitVectors(up, dir); o.scale.set(wide, len, wide); o.updateMatrix();
        soft.setMatrixAt(i, o.matrix);
      };
      beams.forEach(({ px, py, pz, sx, sz }, i) => cone(i, [px, py, pz], new THREE.Vector3(sx * .2, 1, sz * .2).normalize(), 520, 15));
      cone(beams.length, [x, top + 1.5, tz], up, 650, 14);

      laser([x, top + 1.5, tz], [x, top + 701.5, tz], .6, dim(STAR, .1));
      H.decor.add(soft);
    } },

    // Harmonia: eleven entertainment towers on one block, laced together at many levels by thin lit slidewalks.
    // Each tower has its own figure: setbacks with sky gardens, lit fins under a lit pyramid, a drum of halo rings,
    // a twisting stack, open sky-garden gaps and a lit lantern, a blade with a lit ridge. They rise from the street
    // front to the Carnation Casino in the middle, which wears a glass dome inside a crown of glowing carnation
    // petals, ringed by its botanical garden.

    rc_harmonia: { at: [489, 600], label: 'Harmonia', labelY: 470, minSide: 52, reach: 250, face: [0, 1], build(x, z, w, d, st, r) {
      const HOT = [[1.8, .15, 1.2], [.18, 1.4, 1.8], [1.6, .9, .1], [1.2, .2, 1.6], [.2, 1.6, 1.3]];
      const pick = a => a[Math.floor(r() * a.length)];
      const DECK = [.18, .19, .22], LAWN = [.05, .2, .08], DARK = [.1, .1, .13];
      const PINK = [1.9, .35, .6], RED = [1.7, .1, .25], BLUSH = [1.8, .75, .95];
      const FLOWERS = [[1.8, .2, .35], [1.7, .5, .8], [1.6, 1.4, 1.3], [1.6, .15, .2], [1.4, .3, 1.4]];
      const WORDS = ['SENSIES', 'HOLOGOLF', 'ARCADE', 'PLAY', 'HARMONIA', 'LIVE', 'BOOTHS', 'MARKET'];
      const opt = { roof: false, kibble: false };
      const k = Math.min(w / 62, d / 53);

      // Paving and soft light between the towers.

      prop('box', x, .15, z, w, .3, d, DECK);
      pool(x, z, Math.min(w, d) * .6, [.1, .06, .1]);

      // Ten towers round the casino: tall at the back, lower at the street front, so the web shows from the street.
      // [x, z, w, d, height, kind]. wt is the highest level a slidewalk may join.

      const SPEC = [
        [-23, -19, 11, 10, 320, 'setback'], [-8, -20, 11, 10, 350, 'fins'], [8, -20, 10, 10, 330, 'drum'], [23, -19, 10, 10, 300, 'twist'],
        [-23, 0, 10, 11, 270, 'garden'], [23, 1, 9, 11, 250, 'blade'],
        [-23, 18, 10, 9, 170, 'drum'], [-8, 19, 10, 9, 210, 'twist'], [8, 19, 10, 9, 190, 'setback'], [23, 18, 9, 9, 150, 'fins'],
      ];
      const T = SPEC.map(([cx, cz, bw, bd, h, kind]) => ({
        cx: x + cx * k + (r() - .5) * 1.5, cz: z + cz * k + (r() - .5) * 1.5, bw: bw * k, bd: bd * k, h, kind, col: pick(HOT),
        round: kind === 'drum' || kind === 'twist', wt: kind === 'setback' ? h * .55 - 4 : kind === 'garden' ? h * .4 - 4 : h - 10,
      }));
      const C = { cx: x, cz: z - 2 * k, bw: 21 * k, bd: 18 * k, h: 260, kind: 'casino', col: PINK, wt: 254 };
      T.push(C);

      // A vertical light strip on each face of a w × d box, from y0 to y1, at offsets u across the face.

      const ribs = (cx, cz, bw, bd, y0, y1, rgb, us = [0]) => {
        for (const u of us) for (const s of [-1, 1]) {
          glow(cx + u * bw, (y0 + y1) / 2, cz + s * (bd / 2 + .3), .35, y1 - y0, .25, rgb);
          glow(cx + s * (bw / 2 + .3), (y0 + y1) / 2, cz + u * bd, .25, y1 - y0, .35, rgb);
        }
      };

      // Sky garden on a terrace at height y: a lawn deck, small trees, a lit rail.

      const terrace = (cx, cz, bw, bd, y, rgb) => {
        prop('box', cx, y + .2, cz, bw - .4, .3, bd - .4, LAWN);
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) prop('cone', cx + sx * (bw / 2 - 1.4), y + 2.6, cz + sz * (bd / 2 - 1.4), 1.8, 4, 1.8, LAWN);
        rim(cx, y + 1.2, cz, bw, bd, dim(rgb, .8), .2);
      };

      for (const t of T) {
        if (t.kind === 'casino') continue;
        const { cx, cz, bw, bd, h, col } = t, top = h + .3;
        const glass = { ...st, base: [.05, .06, .09], win: pick([[.9, .8, 1], [.6, .85, 1], [1, .75, .6]]), lit: .45, grime: .05 };
        const skin = pick([SKINS.bands, SKINS.curtain, SKINS.grid]);

        if (t.kind === 'setback') {

          // Three tiers, each setback a lit sky garden, under a needle.

          const tiers = [[0, h * .55, 1], [h * .55, h * .8, .78], [h * .8, h, .56]];
          for (const [y0, y1, s] of tiers) bld(cx, cz, bw * s, bd * s, y1 - y0, glass, r, { ...opt, y0, skin });
          for (const [, y1, s] of tiers.slice(0, 2)) terrace(cx, cz, bw * s, bd * s, y1, col);
          rim(cx, h - .3, cz, bw * .56, bd * .56, col);
          prop('cone', cx, h + 14, cz, 1.2, 28, 1.2, STEEL);
          put(GLOWS.ring, cx, h + 6, cz, bw * .9, 1, bw * .9, 0, 0, col);
          beacon(cx, h + 28.5, cz, r);
        } else if (t.kind === 'fins') {

          // Lit fins up every face, and a lit pyramid crown with glowing hips and a mast.

          bld(cx, cz, bw, bd, h, glass, r, { ...opt, skin: SKINS.fins });
          ribs(cx, cz, bw, bd, 6, h - 1, dim(col, .8), [-.33, .33]);
          const ph = bw * 1.8;
          bld(cx, cz, bw * .98, bd * .98, ph, glass, r, { ...opt, y0: h, shape: 'pyr', lit: .6 });
          for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) beam([cx + sx * bw / 2, top, cz + sz * bd / 2], [cx, h + ph + .2, cz], .3, col, 'glow');
          rim(cx, h - .3, cz, bw, bd, col);
          prop('cone', cx, h + ph + 8, cz, .8, 16, .8, STEEL);
          beacon(cx, h + ph + 16.5, cz, r);
        } else if (t.kind === 'drum') {

          // A round tower in halo rings, the rings closing in toward a lit crown.

          bld(cx, cz, bw, bw, h, glass, r, { ...opt, shape: 'cyl', skin });
          for (let y = 12; y < h - 8; y += 18) put(GLOWS.ring, cx, y, cz, bw * 1.12, 1, bw * 1.12, 0, 0, dim(col, .7));
          for (let q = 0; q < 4; q++) put(GLOWS.ring, cx, h + 2 + q * 3, cz, bw * (1.1 - q * .2), 1, bw * (1.1 - q * .2), 0, 0, col);
          put(GLOWS.sphere, cx, h + 15, cz, 2.4, 2.4, 2.4, 0, 0, col);
          prop('cone', cx, h + 7, cz, bw * .5, 14, bw * .5, STEEL);
        } else if (t.kind === 'twist') {

          // Slabs turning a little each storey band, so the tower twists as it rises. A lit edge marks every fourth.

          const n = Math.round(h / 9), sh = h / n;
          for (let q = 0; q < n; q++) {
            const a = q * .06;
            bld(cx, cz, bw, bd, sh, glass, r, { ...opt, y0: q * sh, ry: a, skin });
            if (q % 4 === 3) for (const s of [-1, 1]) {
              const ex = Math.sin(a) * s * (bd / 2 + .3), ez = Math.cos(a) * s * (bd / 2 + .3);
              beam([cx + ex - Math.cos(a) * bw / 2, (q + 1) * sh - .5, cz + ez + Math.sin(a) * bw / 2], [cx + ex + Math.cos(a) * bw / 2, (q + 1) * sh - .5, cz + ez - Math.sin(a) * bw / 2], .3, dim(col, .8), 'glow');
            }
          }
          put(GLOWS.ring, cx, h + 1, cz, bw * 1.3, 1, bw * 1.3, 0, 0, col);
          prop('cone', cx, h + 11, cz, 1, 22, 1, STEEL);
          beacon(cx, h + 22.5, cz, r);
        } else if (t.kind === 'garden') {

          // Two open sky gardens cut into the shaft, and a lit lantern frame on top.

          const gaps = [h * .4, h * .7], gh = 10;
          let y0 = 0;
          for (const g of [...gaps, h]) {
            bld(cx, cz, bw, bd, g - y0, glass, r, { ...opt, y0, skin });
            if (g < h) {
              bld(cx, cz, bw * .45, bd * .45, gh, glass, r, { ...opt, y0: g, lit: .8 });
              terrace(cx, cz, bw, bd, g, col);
              for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) prop('box', cx + sx * (bw / 2 - .4), g + gh / 2, cz + sz * (bd / 2 - .4), .6, gh, .6, STEEL);
              y0 = g + gh;
            }
          }
          rim(cx, h - .3, cz, bw, bd, col);
          const L = 9, ly = h + .4;
          for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) beam([cx + sx * bw * .4, ly, cz + sz * bd * .4], [cx + sx * bw * .4, ly + L, cz + sz * bd * .4], .35, col, 'glow');
          rim(cx, ly + L, cz, bw * .8, bd * .8, col, .35);
          put(GLOWS.sphere, cx, ly + L / 2, cz, 3, 3, 3, 0, 0, dim(col, .9));
        } else {

          // A slim slab under a tall gable with a lit ridge and rakes.

          bld(cx, cz, bw, bd, h, glass, r, { ...opt, skin });
          ribs(cx, cz, bw, bd, 6, h - 1, dim(col, .7));
          const gh = 22;
          bld(cx, cz, bd * 1.01, bw * 1.01, gh, glass, r, { ...opt, y0: h, shape: 'gable', ry: Math.PI / 2, lit: .5 });
          glow(cx, h + gh + .4, cz, .5, .5, bd + .4, col);
          for (const s of [-1, 1]) for (const e of [-1, 1]) beam([cx + s * (bw / 2 + .3), top, cz + e * bd / 2], [cx, h + gh + .4, cz + e * bd / 2], .3, col, 'glow');
          rim(cx, h - .3, cz, bw, bd, col);
        }

        // Colour bands, a lit door and a neon sign low on the front.

        if (t.kind !== 'drum') for (let y = 10; y < t.wt; y += 22 + Math.floor(r() * 3) * 9) glow(cx, y, cz, bw + .4, .45, bd + .4, dim(r() < .6 ? col : pick(HOT), .8));
        glow(cx, 3.5, cz + bd / 2 + .3, bw * .7, 5, .2, dim(col, .6));
        if (r() < .8) textSign(pick(WORDS), cx, 14 + r() * 40, cz + bd / 2 + .5, bw * .85, bw * .22, 0, col);
      }

      // Slidewalks: a dark deck with two lit rails, from face to face. Every near pair of towers gets a few, at
      // staggered levels under the lower joining level, so the block reads as a web from above. A walk that would
      // pass through a third tower is dropped.

      const exitAt = (t, ux, uz) => t.round ? t.bw / 2 : Math.min(t.bw / 2 / (Math.abs(ux) || 1e-6), t.bd / 2 / (Math.abs(uz) || 1e-6));
      const inside = (t, px, pz) => Math.abs(px - t.cx) < t.bw / 2 + 1.5 && Math.abs(pz - t.cz) < t.bd / 2 + 1.5;
      const walk = (a, b, rgb) => {
        const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz), hl = Math.hypot(dx, dz);
        put(PROPS.box, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 2.2, .35, L, Math.atan2(dx, dz), -Math.asin(dy / L), DECK);
        const px = dz / hl * 1.05, pz = -dx / hl * 1.05;
        for (const s of [-1, 1]) beam([a[0] + s * px, a[1] + .35, a[2] + s * pz], [b[0] + s * px, b[1] + .35, b[2] + s * pz], .3, rgb, 'glow');
      };
      for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) {
        const A = T[i], B = T[j], dx = B.cx - A.cx, dz = B.cz - A.cz, D = Math.hypot(dx, dz);
        if (D > 32 * k) continue;
        const ux = dx / D, uz = dz / D, ea = exitAt(A, ux, uz), eb = exitAt(B, -ux, -uz);
        if (D - ea - eb < 2) continue;
        if (T.some(t => t !== A && t !== B && [.25, .5, .75].some(f => inside(t, A.cx + dx * f, A.cz + dz * f)))) continue;
        const lo = Math.min(A.wt, B.wt), n = Math.min(10, Math.floor(lo / 14));
        for (let q = 0; q < n; q++) {
          if (r() < .15) continue;
          const y = 10 + (lo - 10) * ((q + r() * .8) / n) ** 1.15, tilt = (r() - .5) * 8;
          walk([A.cx + ux * (ea + .1), y - tilt, A.cz + uz * (ea + .1)], [B.cx - ux * (eb + .1), y + tilt, B.cz - uz * (eb + .1)], dim(pick(HOT), 1));
        }
      }

      // Carnation Casino tower: a broad shaft with pink ribs, a setback with a garden terrace at 260 m, and an upper
      // shaft to 390 m. The casino itself is a glass drum under a glowing glass dome, in a crown of carnation
      // petals: deep red outside, pink, then blush at the heart. The botanical garden rings the drum on the roof.

      const cg = { ...st, base: [.08, .05, .07], win: [1.1, .75, .8], lit: .5, grime: .03 };
      const H1 = C.h, H2 = 390, w2 = 17 * k, d2 = 15 * k, z2 = C.cz - .5 * k;
      bld(C.cx, C.cz, C.bw, C.bd, H1, cg, r, { ...opt, skin: SKINS.fins });
      bld(C.cx, z2, w2, d2, H2 - H1, cg, r, { ...opt, y0: H1, skin: SKINS.fins, lit: .6 });
      ribs(C.cx, C.cz, C.bw, C.bd, 4, H1 - 1, dim(PINK, .8), [-.42, 0, .42]);
      ribs(C.cx, z2, w2, d2, H1 + 2, H2 - 1, dim(PINK, .9), [-.42, .42]);
      for (let y = 30; y < H1 - 10; y += 30) glow(C.cx, y, C.cz, C.bw + .4, .5, C.bd + .4, dim(RED, .7));

      // Lower garden terrace at the setback, with flowers along its front.

      terrace(C.cx, C.cz, C.bw, C.bd, H1, PINK);
      for (let q = 0; q < 30; q++) {
        const fx = C.cx + (r() - .5) * (C.bw - 2), fz = C.cz + C.bd / 2 - 1 - r() * 2.5;
        put(GLOWS.sphere, fx, H1 + .8, fz, .8, .5, .8, 0, 0, pick(FLOWERS));
      }

      // Roof garden round the drum.

      prop('box', C.cx, H2 + .2, z2, w2 - .4, .3, d2 - .4, LAWN);
      rim(C.cx, H2 + 1.2, z2, w2, d2, dim(PINK, .9), .25);
      for (let q = 0; q < 60; q++) {
        const a = r() * Math.PI * 2, rr = 6 * k + r() * 1.5 * k;
        const fx = C.cx + Math.sin(a) * Math.min(rr, w2 / 2 - .6), fz = z2 + Math.cos(a) * Math.min(rr, d2 / 2 - .6);
        put(GLOWS.sphere, fx, H2 + .8, fz, .7, .5, .7, 0, 0, pick(FLOWERS));
      }
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) prop('cone', C.cx + sx * (w2 / 2 - 1.3), H2 + 3, z2 + sz * (d2 / 2 - 1.3), 2.2, 5, 2.2, LAWN);

      // Glass drum and dome.

      const R = 6.2 * k, dy = H2 + .4, Dh = 12, cy = dy + Dh;
      bld(C.cx, z2, R * 2, R * 2, Dh, { ...st, base: [.1, .06, .08], win: [1.3, .8, .85], lit: .9, grime: 0 }, r, { ...opt, y0: dy, shape: 'cyl', skin: SKINS.curtain });
      put(GLOWS.ring, C.cx, dy + .6, z2, R * 2.3, 1, R * 2.3, 0, 0, PINK);
      put(GLOWS.sphere, C.cx, cy, z2, R * 2 - .2, R * 1.5, R * 2 - .2, 0, 0, [1.1, .6, .75]);
      put(GLOWS.ring, C.cx, cy + .2, z2, R * 2.15, 1, R * 2.15, 0, 0, BLUSH);

      // Petals: flat ellipsoids that lean out from the dome in four rings, steeper toward the heart, so the crown
      // forms a full cup. Neighbours alternate their lean and length, so the rim looks ruffled like a carnation.
      // Five green sepals hold the cup from below.

      for (const [n, rr, y, len, wid, tilt, rgb] of [
        [5, R * .9, cy - 3.5, 9, 2.8, 1.2, [.25, 1, .4]],
        [24, R * .9, cy - 1.5, 14, 5.2, .55, RED], [20, R * .75, cy + .8, 12.5, 4.6, .85, [1.8, .2, .4]],
        [15, R * .55, cy + 3, 10.5, 4, 1.1, PINK], [10, R * .3, cy + 5, 8, 3.2, 1.3, BLUSH],
      ]) for (let q = 0; q < n; q++) {
        const a = (q + (n % 2) * .5) / n * Math.PI * 2, t = tilt + (q % 2 ? .12 : -.1), l = len * (q % 2 ? .9 : 1);
        const px = C.cx + Math.sin(a) * (rr + l / 2 * Math.cos(t)), pz = z2 + Math.cos(a) * (rr + l / 2 * Math.cos(t));
        put(GLOWS.sphere, px, y + l / 2 * Math.sin(t), pz, wid, .4, l, a, -t, rgb);
      }
      put(GLOWS.sphere, C.cx, cy + 10, z2, 3, 3, 3, 0, 0, [2.2, 1.2, 1.4]);
      laser([C.cx, cy + 12, z2], [C.cx, cy + 512, z2], .5, dim(PINK, .12));

      // Name and neon carnation on the front of the upper shaft.

      textSign('CARNATION CASINO', C.cx, H2 - 8, z2 + d2 / 2 + .4, w2 * .92, w2 * .2, 0, [1.3, .4, .6]);
      const fy = H2 - 30, fz = z2 + d2 / 2 + .45;
      put(GLOWS.sphere, C.cx, fy, fz, 3, 3, .3, 0, 0, [1.9, .9, 1.1]);
      for (let q = 0; q < 14; q++) {
        const a = q / 14 * Math.PI * 2, rr = 3.6 + (q % 2) * 1.2;
        put(GLOWS.sphere, C.cx + Math.sin(a) * rr, fy + Math.cos(a) * rr, fz + .05, 2.4, 2.4, .3, 0, 0, q % 2 ? [1.9, .25, .45] : RED);
      }
      glow(C.cx, fy - 11, fz, .4, 11, .2, [.3, 1.4, .5]);
      textSign('HARMONIA', C.cx, 8, C.cz + C.bd / 2 + .4, C.bw * .7, C.bw * .16, 0, PINK);
      glow(C.cx, 3.5, C.cz + C.bd / 2 + .3, C.bw * .5, 5, .2, dim(PINK, .6));
      return { focus: [0, 0], span: 160 };
    } },
  };
}
