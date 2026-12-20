// The fjord: a winding river canyon under aurora, its mail gates,
// harbour towns, pine slopes and the dawn runway at the far end.
import { COURSE } from './config.js';
import { fbm, hash2, clamp } from './random.js';

// Centreline of the river: a lazy S-curve the whole course follows.
export function riverCenterX(z) {
  return Math.sin(z * 0.00055) * 420 + Math.sin(z * 0.0016 + 1.7) * 150;
}
export function riverHeading(z) {
  const d = 40;
  return Math.atan2(riverCenterX(z + d) - riverCenterX(z - d), 2 * d);
}

// Terrain height in metres. Flat water in the channel, pine benches,
// then steep snow walls. Flattened near both runways.
export function terrainHeight(x, z) {
  const dx = Math.abs(x - riverCenterX(z));
  const wall = Math.pow(clamp((dx - 130) / 520, 0, 1), 1.7) * 430;
  const ridge = fbm(x * 0.0016 + 9, z * 0.0016) * 210 * clamp(dx / 420, 0, 1);
  const bench = fbm(x * 0.006, z * 0.006) * 26 * clamp((dx - 90) / 160, 0, 1);
  let h = -4 + wall + ridge + bench;
  // Home strip (z<260) and dawn strip flatten the valley floor.
  const homeFlat = clamp((340 - z) / 260, 0, 1);
  const dawnFlat = clamp((z - (COURSE.runwayZ - 520)) / 420, 0, 1);
  const flat = Math.max(homeFlat, dawnFlat) * clamp(1 - dx / 300, 0, 1);
  return h * (1 - flat) + 2 * flat;
}
export function isWater(x, z) {
  return Math.abs(x - riverCenterX(z)) < 105 && terrainHeight(x, z) < 3;
}

// Twelve glowing mail gates hung over the river, alternating heights.
export function buildGates(radius) {
  const gates = [];
  for (let i = 0; i < COURSE.gateCount; i++) {
    const z = COURSE.firstGateZ + i * COURSE.gateSpacing;
    const sway = Math.sin(i * 2.3) * 55;
    gates.push({
      index: i, z,
      x: riverCenterX(z) + sway,
      y: 95 + Math.sin(i * 1.35) * 42 + (i % 3) * 16,
      radius, passed: false, missed: false, flash: 0,
    });
  }
  return gates;
}

export const RUNWAY = {
  get z() { return COURSE.runwayZ; },
  get x() { return riverCenterX(COURSE.runwayZ); },
  length: 560, width: 44, elevation: 2,
};

// Harbour towns: clusters of warm windows on the benches.
export function buildTowns() {
  const towns = [];
  for (let i = 0; i < 9; i++) {
    const z = 700 + i * 880 + hash2(i, 7) * 300;
    const side = i % 2 ? 1 : -1;
    const cx = riverCenterX(z) + side * (190 + hash2(i, 3) * 90);
    const houses = [];
    for (let j = 0; j < 26; j++) {
      const hx = cx + (hash2(i * 40 + j, 1) - 0.5) * 170;
      const hz = z + (hash2(i * 40 + j, 2) - 0.5) * 200;
      houses.push({ x: hx, z: hz, y: Math.max(terrainHeight(hx, hz), 3),
                    warm: hash2(j, i) });
    }
    towns.push({ x: cx, z, houses });
  }
  return towns;
}

// Pine trees scattered on the lower slopes (billboard triangles).
export function buildPines(count = 900) {
  const pines = [];
  for (let i = 0; i < count; i++) {
    const z = hash2(i, 11) * (COURSE.runwayZ + 900) - 300;
    const side = hash2(i, 12) > 0.5 ? 1 : -1;
    const x = riverCenterX(z) + side * (120 + hash2(i, 13) * 380);
    const y = terrainHeight(x, z);
    if (y > 6 && y < 230) pines.push({ x, y, z, s: 9 + hash2(i, 14) * 13 });
  }
  return pines;
}

// Stars and the aurora curtain anchors, fixed on the sky dome.
export function buildSky() {
  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({ az: hash2(i, 21) * Math.PI * 2,
                 el: 0.08 + hash2(i, 22) * 1.25,
                 tw: hash2(i, 23) * Math.PI * 2,
                 r: 0.6 + hash2(i, 24) * 1.5 });
  }
  return { stars };
}

// Weather phases along the route: clear, snow squall, aurora peak, dawn.
export function weatherAt(progress) {
  if (progress < 0.3) return { name: 'Clear polar night', snow: 0.12, aurora: 0.75, dawn: 0 };
  if (progress < 0.55) return { name: 'Snow squall', snow: 1, aurora: 0.35, dawn: 0 };
  if (progress < 0.82) return { name: 'Aurora peak', snow: 0.25, aurora: 1, dawn: 0.15 };
  return { name: 'Dawn approach', snow: 0.05, aurora: 0.45, dawn: 1 };
}
