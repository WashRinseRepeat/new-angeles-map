// The ground map's plan, painted from the city file (groundmap.js). It touches neither three.js nor the page, so
// groundplan.worker.js paints it beside the main thread while the landmarks build.
//
// Four masks, one per channel: R paved, G lots, B the trodden track, A the town at full and the country at 0.6:
// the gate roads, the lots past the wall (suburb wards, named suburb-…, and village wards) and, on a relief with a
// moat, a band round the wall. The country is grass but for its roads. Each is blurred a little, so edges blend over a
// texel or two. Masks with the same blur share one canvas, each in its own colour channel: screen blending adds
// up overlapping shapes in a channel as plain painting in white does, and leaves the other channels alone.

const RED = '#f00', GREEN = '#0f0', BLUE = '#00f';

const canvas = (w, h) => {
  if (typeof document === 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
};

export function paintPlan({ G, CITY, CENTRE, CENTRE_R }, px = G.px) {
  const [ox, oz] = CITY.origin, [dx, dz] = CITY.dims, W = Math.ceil(dx / px), H = Math.ceil(dz / px);

  // The canvases only get read back, so they paint in memory. On the GPU each read waits for the whole canvas.

  const paint = (draw, blur, blend = 'screen') => {
    const c = canvas(W, H), g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    g.setTransform(1 / px, 0, 0, 1 / px, -ox / px, -oz / px);
    g.lineCap = g.lineJoin = 'round';
    g.globalCompositeOperation = blend;
    draw(g, v => { g.fillStyle = g.strokeStyle = v; });
    const o = canvas(W, H).getContext('2d', { willReadFrequently: true });
    o.filter = `blur(${blur}px)`;
    o.drawImage(c, 0, 0);
    return o.getImageData(0, 0, W, H).data;
  };
  const poly = (g, P) => { g.beginPath(); P.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.closePath(); g.fill(); };
  const line = (g, L, w) => { g.lineWidth = w; g.beginPath(); L.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.stroke(); };
  const streets = Object.entries(CITY.streets), rim = Math.max(1, G.edge / px / 3);

  // The kinds map, at half the plan's detail: R main streets, G minor streets, B garden wards with a soft rim.
  // Other streets are major.

  if (px !== G.px) {
    const width = kind => (G.paved[kind] ?? G.track) + 1;
    const data = paint((g, ink) => {
      for (const [kind, colour] of [['main', RED], ['minor', GREEN]]) { ink(colour); for (const L of CITY.streets[kind] ?? []) line(g, L, width(kind)); }
    }, 1);
    const gardens = G.gardens.length ? paint((g, ink) => { ink(BLUE); for (const d of CITY.districts) if (G.gardens.includes(d.id)) poly(g, d.poly); }, rim) : null;
    for (let i = 0; i < W * H * 4; i += 4) { if (gardens) data[i + 2] = gardens[i + 2]; data[i + 3] = 0; }
    return { data: new Uint8Array(data.buffer), W, H };
  }
  const data = paint((g, ink) => {
    ink(RED);
    for (const [kind, lines] of streets) if (G.paved[kind]) for (const L of lines) line(g, L, G.paved[kind]);
    if (CENTRE_R) { g.beginPath(); g.arc(CENTRE.x, CENTRE.y, CENTRE_R, 0, Math.PI * 2); g.fill(); }
    for (const s of CITY.sites ?? []) if (G.pavedSites.includes(s.kind)) {
      const c = Math.cos(s.rot ?? 0), n = Math.sin(s.rot ?? 0), hw = s.w / 2 + 2, hd = s.d / 2 + 2;
      poly(g, [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([u, v]) => [s.at[0] + u * c - v * n, s.at[1] + u * n + v * c]));
    }
    ink(GREEN);
    for (const P of CITY.blocks) poly(g, P);
    ink(BLUE);
    for (const [, lines] of streets) for (const L of lines) line(g, L, G.track);
  }, 1);
  const town = paint((g, ink) => {
    ink('#999');
    if (CITY.relief?.moat && CITY.wall?.length) { const m = CITY.relief.moat; line(g, [...CITY.wall, CITY.wall[0]], 2 * ((m.offset ?? 9) + (m.width ?? 12) / 2 + 20)); }
    for (const [kind, lines] of streets) for (const L of lines) line(g, L, (G.paved[kind] ?? G.track) + 2);
    ink('#fff');
    for (const d of CITY.districts) if (!d.id.startsWith('suburb-') && d.kind !== 'village') poly(g, d.poly);
    if (G.edge) return;
    ink('#999');
    for (const P of CITY.blocks) poly(g, P);
  }, rim, 'source-over');

  // A soft edge blurs only the town's extent. The lots stay sharp and keep at least their 0.6, so the blur never
  // spreads their lower value over the open ground between them.

  for (let i = 0; i < W * H * 4; i += 4) data[i + 3] = G.edge ? Math.max(town[i], Math.round(data[i + 1] * .6)) : town[i];
  return { data: new Uint8Array(data.buffer), W, H };
}
