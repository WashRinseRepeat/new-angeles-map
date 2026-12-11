// A test district for the rock: one stamp of each kind on the sunlit flank, lamps for the floodlight bake and a
// buried box to cut open. Not part of the Castle; load it with ?only=rocktest on the dev page.

export const STAMPS = [
  { kind: 'flat', θ: 62, φ: 98, r: 180, depth: 8, edge: 50 },
  { kind: 'pit', θ: 58, φ: 126, r: 150, depth: 60, edge: 18 },
  { kind: 'bowl', θ: 80, φ: 142, r: 220, depth: 110 },
  { kind: 'trench', from: [68, 84], to: [90, 90], width: 60, depth: 30 },
  { kind: 'slot', θ: 84, φ: 112, w: 300, h: 140, depth: 70 },
  { kind: 'bench', θ: 44, φ: 112, r: 330, depth: 90, steps: 5 },
  { kind: 'bowl', θ: 180, φ: 0, r: 450, depth: 250 },
  { kind: 'flat', θ: 0, φ: 0, r: 450, level: 2550, edge: 120 },
];

export const BOX = { θ: 70, φ: 112, size: [260, 120, 180] };

export async function build(ctx) {
  const { THREE, rock, dirAt } = ctx, v = new THREE.Vector3();
  const lamp = (θ, φ, up, color, power, range) => {
    const { p, n } = rock.surface(θ, φ);
    ctx.lamp({ p: p.addScaledVector(n, up), color, power, range });
  };
  lamp(62, 98, 40, [1, .92, .8], 1.2, 320);
  lamp(58, 126, 30, [.7, .85, 1], 1, 260);
  lamp(84, 112, 60, [1, .62, .25], 1.6, 420);
  lamp(44, 112, 50, [1, .95, .85], 1, 400);
  for (let i = 0; i < 14; i++) lamp(120 + (i % 5) * 12, 20 + i * 26, 35 + (i % 3) * 20, i % 3 ? [1, .9, .75] : [.65, .8, 1], 1.3, 300 + (i % 4) * 60);
  lamp(180, 0, 120, [.8, .9, 1], 2, 700);
  return {};
}
