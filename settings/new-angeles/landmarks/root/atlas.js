// One 2048 px texture holds what the Root's interior shows as pictures: shop windows, hotel rooms, offices, the night city
// behind the tall windows, shop signs and the departures ring. All of it is INVENTED. cell() returns a picture's uv box.

const S = 2048, W = 512, H2 = 256;
const SIGNS = [
  ['NOODLES 24H', '#ff7a4a'], ['CAFE ECUADOR', '#ffc46a'], ['LAST STOP GIFTS', '#7de8ff'], ['CABLE CANTINA', '#ff5fa8'], ['LUGGAGE TO LEO', '#ffe2b0'], ['EMPANADAS', '#ffb347'], ['HOTEL ASCENSOR', '#ffe9c8'], ['SICKPILLS', '#8dff9a'],
  ['TETHER TAILOR', '#c9a6ff'], ['MONEY CHANGE', '#8dff9a'], ['SUSHI 21', '#ff6a6a'], ['PLAZA PHARMACY', '#8dff9a'], ['BEANPOD TOYS', '#7de8ff'], ['SOL JERSEYS', '#ffb347'], ['SLEEP 2H', '#8fb4ff'], ['VACSUIT HIRE', '#ffe2b0'],
  ['FLORES', '#ff8fc8'], ['LUNAR BAR', '#c9a6ff'], ['NEWS + INK', '#ffffff'], ['OPTICA RIVERO', '#7de8ff'], ['HOT CHOCOLATE', '#ffb98a'], ['SHOE REPAIR', '#ffc46a'], ['CLONE CUTS', '#ff5fa8'], ['ORBITAL TRAVEL', '#8fb4ff'],
  ['CEVICHE', '#7df0d8'], ['LOCKERS', '#ffffff'], ['PAWN', '#ff6a6a'], ['CHAPEL', '#ffe9c8'], ['RECUERDOS', '#ffb347'], ['TEA HOUSE', '#8dff9a'], ['MIDWAY ROOMS', '#ffe9c8'], ['CARGO CLAIMS', '#ffc46a'],
];

// Ways lead a visitor round the Root. AT holds each one's cell number.

const WAYS = [['PODS TO MIDWAY', '#eaf3ff'], ['GATE A', '#8dff9a'], ['ARRIVALS', '#ffd9a0'], ['GRAND LOOP', '#3ff2ff'], ['CENTER LOOP', '#ffb43f'], ['SOUTHWEST LINE', '#7bd389'], ['LIFTS TO THE PODS', '#eaf3ff'],
  ['LIFTS TO THE LOOPS', '#eaf3ff'], ['SECURITY SCAN', '#7df0d8'], ['CREW ONLY', '#ff6a5a'], ['THE BEANSTALK', '#ffffff'], ['SKY LOBBY', '#ffd9a0'],
  ['VIEWING DECK', '#eaf3ff'], ['HOTELS', '#ffe9c8'], ['PLAZA DEL CIELO', '#7de8ff']];
export const AT = Object.fromEntries(WAYS.map(([s], i) => [s, i]));
const ADS = [['HAAS-BIOROID', 'LABOR OF LOVE', '#1e0f3a', '#b48cff'], ['MELANGE MINING', 'HELIUM-3 FOR EARTH', '#3a1408', '#ffb98a']];
export const AD_KINDS = ADS.length;
export const SHOP_KINDS = 8, ROOM_KINDS = 16, SIGN_KINDS = SIGNS.length;

// Pixel boxes: [x, y, w, h] from the top left.

const px = {
  shop: i => [(i % 4) * W, (i >> 2) * H2, W, H2],
  city: i => [i * 512, 512, 512, 512],
  sign: i => [1024 + (i % 4) * 256, 512 + (i >> 2) * 64, 256, 64],
  room: i => [(i % 8) * 256, 1024 + (i >> 3) * 256, 256, 256],
  board: () => [0, 1536, 2048, 128],
  line: () => [0, 1664, 1024, 128],
  ad: i => [1024 + i * 512, 1664, 512, 128],
  way: i => [(i % 4) * 512, 1792 + (i >> 2) * 64, 512, 64],
};
export const cell = (kind, i = 0) => {
  const [x, y, w, h] = px[kind](i), e = 2.5;
  return [(x + e) / S, 1 - (y + h - e) / S, (x + w - e) / S, 1 - (y + e) / S];
};

export function atlas(H) {
  const r = H.rng(4051), pick = a => a[Math.floor(r() * a.length)], R = (a, b) => a + (b - a) * r();
  return H.canvasTexture(S, S, g => {
    g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
    const into = (b, f) => { g.save(); g.beginPath(); g.rect(...b); g.clip(); g.translate(b[0], b[1]); f(b[2], b[3]); g.restore(); };
    const lamp = (x, y, q, col) => { const d = g.createRadialGradient(x, y, 0, x, y, q); d.addColorStop(0, col); d.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = d; g.fillRect(x - q, y - q, 2 * q, 2 * q); };

    // Shop windows: a lit room with shelves of goods or tables, hanging lamps and a counter in front.

    const TONE = [['#e8b878', '#8a5426'], ['#f0d0a0', '#94683a'], ['#c8dce8', '#4a6478'], ['#e89a6a', '#7a3420'], ['#dcc8ec', '#5e4a7c'], ['#c4e4cc', '#3e6a54'], ['#f0c8b0', '#8c4a3a'], ['#f4e2b8', '#96763c']];
    for (let i = 0; i < SHOP_KINDS; i++) into(px.shop(i), (w, h) => {
      const [hi, lo] = TONE[i], d = g.createLinearGradient(0, 0, 0, h);
      d.addColorStop(0, hi); d.addColorStop(.7, lo); d.addColorStop(1, '#1c130c'); g.fillStyle = d; g.fillRect(0, 0, w, h);
      if (i % 2) for (let s = 0; s < 4; s++) {
        const y = 62 + s * 44;
        for (let x = 10; x < w - 12;) { const q = R(7, 24), t = R(12, 34); g.fillStyle = pick(['#6a2418', '#20404a', '#d8c090', '#2a2018', '#b45a28', '#48306a', '#e8e0d0', '#1c5444']); g.globalAlpha = .85; g.fillRect(x, y - t, q, t); g.globalAlpha = 1; x += q + R(1, 9); if (r() < .08) x += 30; }
        g.fillStyle = 'rgba(30,18,10,.9)'; g.fillRect(0, y, w, 5); g.fillStyle = 'rgba(255,240,210,.55)'; g.fillRect(0, y + 5, w, 2);
      } else {
        for (let x = 24; x < w - 40; x += R(70, 110)) { const q = R(40, 62); g.fillStyle = 'rgba(40,24,14,.6)'; g.fillRect(x, 52, q, R(70, 96)); g.fillStyle = pick(['#ffe8c0', '#ff9a5a', '#8ad0e8', '#e86a8a']); g.fillRect(x + 5, 58, q - 10, R(30, 60)); }
        for (let k = 0; k < 5; k++) { const x = R(20, w - 50); g.fillStyle = '#2a1a10'; g.fillRect(x, 178, 34, 5); g.fillRect(x + 15, 183, 4, 50); g.fillRect(x - 12, 196, 8, 38); g.fillRect(x + 40, 196, 8, 38); }
      }
      const c = R(.1, .5) * w; g.fillStyle = 'rgba(36,20,12,.95)'; g.fillRect(c, 192, w * .42, 64); g.fillStyle = 'rgba(255,220,170,.8)'; g.fillRect(c, 188, w * .42, 5);
      for (let x = 36; x < w; x += 73) { lamp(x, 26, 42, 'rgba(255,248,225,.95)'); g.fillStyle = '#fffdf4'; g.fillRect(x - 9, 16, 18, 9); }
      g.fillStyle = 'rgba(14,12,12,.95)'; for (const x of [0, w * .32, w * .5, w * .82, w - 7]) g.fillRect(x, 0, 7, h); g.fillRect(0, 0, w, 7);
    });

    // The city at night behind fluted glass: towers in haze, small lit windows and wide soft lights.

    for (let i = 0; i < 2; i++) into(px.city(i), (w, h) => {
      const d = g.createLinearGradient(0, 0, 0, h);
      d.addColorStop(0, '#060a20'); d.addColorStop(.4, '#1a2868'); d.addColorStop(.75, '#4a4896'); d.addColorStop(1, '#9a6a90'); g.fillStyle = d; g.fillRect(0, 0, w, h);
      for (let L = 0; L < 3; L++) for (let x = -20; x < w;) {
        const q = R(26, 66), t = R(.25, .8 - L * .17) * h, on = pick([.08, .16, .34]), hue = pick(['#ffc880', '#ffe0b0', '#8ad8ff', '#ff9a60']); g.fillStyle = ['#22307a', '#141c50', '#070b22'][L]; g.fillRect(x, h - t, q, t);
        for (let y = h - t + 6; y < h; y += 9) for (let k = x + 4; k < x + q - 5; k += 8) if (r() < on) { g.fillStyle = hue; g.globalAlpha = R(.35, .95); g.fillRect(k, y, 5, 4); g.globalAlpha = 1; }
        if (r() < .3) { g.fillStyle = pick(['#ff4a9a', '#40e0ff', '#ffb040', '#a070ff']); g.globalAlpha = .8; g.fillRect(x + q * .3, h - t + 12, 6, R(30, 80)); g.globalAlpha = 1; }
        x += q + R(-6, 16);
      }
      for (let k = 0; k < 34; k++) lamp(R(0, w), h * R(.35, 1), R(9, 30), pick(['rgba(255,190,110,.42)', 'rgba(90,200,255,.36)', 'rgba(255,90,170,.3)', 'rgba(170,130,255,.32)']));
      for (let x = 0; x < w; x += 16) { const f = g.createLinearGradient(x, 0, x + 16, 0); f.addColorStop(0, 'rgba(0,0,10,.26)'); f.addColorStop(.4, 'rgba(120,150,255,.06)'); f.addColorStop(1, 'rgba(0,0,10,.18)'); g.fillStyle = f; g.fillRect(x, 0, 16, h); }
    });
    SIGNS.forEach(([s, c], i) => into(px.sign(i), (w, h) => {
      const full = i % 5 === 2; g.fillStyle = full ? c : '#040507'; g.fillRect(0, 0, w, h);
      if (i % 3 === 0) { g.strokeStyle = full ? '#111' : c; g.lineWidth = 3; g.strokeRect(6, 6, w - 12, h - 12); }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${i % 4 === 1 ? 34 : 38}px "Avenir Next Condensed", "Arial Narrow", sans-serif`; g.fillStyle = full ? '#0a0a0c' : c; g.fillText(s, w / 2, h / 2 + 2, w - 26);
    }));

    // Rooms: 0 to 7 are hotel rooms, 8 to 15 offices.

    for (let i = 0; i < ROOM_KINDS; i++) into(px.room(i), (w, h) => {
      const hotel = i < 8, d = g.createLinearGradient(0, 0, 0, h), T = hotel ? pick([['#f0c488', '#6a3c1c'], ['#e8b48c', '#5a2c24'], ['#f4dcb0', '#7a5a34']]) : pick([['#dce8f0', '#5a7084'], ['#f0ecdc', '#7c745c'], ['#c4dcf0', '#3e5670']]);
      d.addColorStop(0, T[0]); d.addColorStop(1, T[1]); g.fillStyle = d; g.fillRect(0, 0, w, h);
      if (hotel) {
        g.fillStyle = 'rgba(60,30,18,.75)'; g.fillRect(R(30, 90), 168, 120, 88); g.fillStyle = 'rgba(250,240,225,.9)'; g.fillRect(R(40, 90), 176, 90, 22);
        g.fillStyle = 'rgba(70,34,20,.5)'; g.fillRect(R(60, 130), 60, 70, 46); lamp(R(40, 210), 120, 74, 'rgba(255,240,200,.95)');
        const q = R(20, 90), p = R(14, 70); g.fillStyle = pick(['#643a30', '#2c4a5a', '#8a6a3a', '#4a3a6a']); g.fillRect(0, 0, q, h); g.fillRect(w - p, 0, p, h); g.fillStyle = 'rgba(0,0,0,.25)'; for (let x = 0; x < q; x += 13) g.fillRect(x, 0, 5, h); for (let x = w - p; x < w; x += 13) g.fillRect(x, 0, 5, h);
      } else {
        g.fillStyle = 'rgba(255,255,250,.95)'; for (const y of [18, 44]) g.fillRect(0, y, w, 7);
        for (let x = 8; x < w; x += R(52, 80)) { g.fillStyle = 'rgba(24,32,44,.85)'; g.fillRect(x, 190, 46, 66); g.fillStyle = pick(['#8ae0ff', '#ffffff', '#ffd08a']); g.fillRect(x + 8, 160, 28, 20); }
        g.fillStyle = 'rgba(30,40,54,.45)'; g.fillRect(R(0, 160), 70, R(30, 80), 120);
        if (i % 3 === 0) for (let y = 0, e = R(90, 190); y < e; y += 11) { g.fillStyle = 'rgba(20,26,34,.7)'; g.fillRect(0, y, w, 7); }
      }
      g.fillStyle = 'rgba(8,9,12,.95)'; g.fillRect(w / 2 - 4, 0, 8, h); g.fillRect(0, 0, w, 6);
    });

    // The departures ring's two boards, and the line's name over the terminal's doors.

    into(px.board(), (w, h) => {
      g.fillStyle = '#03141c'; g.fillRect(0, 0, w, h); g.textBaseline = 'middle';
      [['MIDWAY', '23 MIN', 'POD 14', 'GATE A', 'BOARDING'], ['MIDWAY', '23 MIN', 'POD 15', 'GATE A', 'NEXT']].forEach((q, i) => {
        const x = 40 + i * 1024; g.fillStyle = '#c8f4ff'; g.font = '700 60px "Gill Sans", "Trebuchet MS", sans-serif'; g.fillText(q[0], x, 40, 480); g.fillText(q[1], x + 560, 40, 340);
        g.fillStyle = '#66d0f0'; g.font = '600 38px "Gill Sans", "Trebuchet MS", sans-serif'; g.fillText(q[2], x, 96); g.fillText(q[3], x + 280, 96); g.fillStyle = i ? '#66d0f0' : '#8dff9a'; g.fillText(q[4], x + 560, 96);
        g.fillStyle = 'rgba(90,200,240,.6)'; g.fillRect(i * 1024 + 994, 14, 5, h - 28);
      });
    });
    into(px.line(), (w, h) => {
      g.fillStyle = '#05080c'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#7bd389'; g.font = '600 70px "Gill Sans", "Trebuchet MS", sans-serif'; g.fillText('SOUTHWEST LINE', w / 2, h / 2 + 4, w - 60);
    });
    WAYS.forEach(([s, c], i) => into(px.way(i), (w, h) => {
      g.fillStyle = '#05080c'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.font = '600 44px "Gill Sans", "Trebuchet MS", sans-serif'; g.fillText(s, w / 2, h / 2 + 3, w - 40);
    }));
    ADS.forEach(([a, b, lo, hi], i) => into(px.ad(i), (w, h) => {
      const d = g.createLinearGradient(0, 0, w, h); d.addColorStop(0, lo); d.addColorStop(1, '#05060a'); g.fillStyle = d; g.fillRect(0, 0, w, h);
      for (let k = 0; k < 3; k++) lamp(w * (.7 + .12 * k), h * .5, 60 - 14 * k, i ? 'rgba(255,120,50,.5)' : 'rgba(80,210,255,.45)');
      g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = hi; g.font = '700 48px "Avenir Next Condensed", "Arial Narrow", sans-serif'; g.fillText(a, 28, 46, w - 56); g.fillStyle = '#fff'; g.font = '500 28px "Avenir Next Condensed", "Arial Narrow", sans-serif'; g.fillText(b, 28, 92, w - 56);
    }));
    g.fillStyle = '#fff'; g.fillRect(S - 64, S - 64, 64, 64);
  });
}
