// The Verge Spiral: exactly 109,312 catalog stars in typed arrays,
// spiral arms + dense core + disc thickness, spectral classes with colors.
import { makeRng, hashSeed, clamp } from './rng.js';

export const STAR_COUNT = 109312;
export const GALAXY_RADIUS = 1000;

export const SPECTRAL = [
  { cls: 'O', color: [0.62, 0.74, 1.0], weight: 0.004 },
  { cls: 'B', color: [0.75, 0.84, 1.0], weight: 0.02 },
  { cls: 'A', color: [0.92, 0.95, 1.0], weight: 0.06 },
  { cls: 'F', color: [1.0, 0.98, 0.88], weight: 0.14 },
  { cls: 'G', color: [1.0, 0.92, 0.66], weight: 0.26 },
  { cls: 'K', color: [1.0, 0.78, 0.5], weight: 0.3 },
  { cls: 'M', color: [1.0, 0.58, 0.42], weight: 0.216 },
];

export function zoneOf(radius) {
  if (radius < 180) return { name: 'Core', threat: 4, richness: 2.2 };
  if (radius < 420) return { name: 'Inner Drift', threat: 3, richness: 1.6 };
  if (radius < 700) return { name: 'Mid Reach', threat: 2, richness: 1.15 };
  return { name: 'Outer Verge', threat: 1, richness: 0.8 };
}

export function generateGalaxy(seed) {
  const rng = makeRng(hashSeed(seed, 'galaxy'));
  const positions = new Float32Array(STAR_COUNT * 3);
  const colors = new Float32Array(STAR_COUNT * 3);
  const sizes = new Float32Array(STAR_COUNT);
  const radii = new Float32Array(STAR_COUNT);
  const spectralIdx = new Uint8Array(STAR_COUNT);
  const cumulative = [];
  let acc = 0;
  for (const s of SPECTRAL) { acc += s.weight; cumulative.push(acc); }

  for (let i = 0; i < STAR_COUNT; i++) {
    const roll = rng();
    let x, y, z, r;
    if (roll < 0.22) {
      // Dense core: gaussian-ish ball.
      const cr = Math.pow(rng(), 1.8) * 150;
      const th = rng() * Math.PI * 2;
      const ph = Math.acos(rng() * 2 - 1);
      x = cr * Math.sin(ph) * Math.cos(th);
      z = cr * Math.sin(ph) * Math.sin(th);
      y = cr * Math.cos(ph) * 0.45;
      r = Math.hypot(x, z);
    } else if (roll < 0.92) {
      // Two spiral arms with scatter growing outward.
      const arm = rng() < 0.5 ? 0 : Math.PI;
      const t = Math.pow(rng(), 0.72);
      r = 60 + t * (GALAXY_RADIUS - 60);
      const angle = arm + t * 4.4 + (rng() - 0.5) * (0.22 + t * 0.5);
      const scatter = (rng() + rng() + rng() - 1.5) * (14 + t * 55);
      x = Math.cos(angle) * r + Math.cos(angle + Math.PI / 2) * scatter;
      z = Math.sin(angle) * r + Math.sin(angle + Math.PI / 2) * scatter;
      y = (rng() + rng() - 1) * (6 + t * 26);
      r = Math.hypot(x, z);
    } else {
      // Halo drifters.
      r = 200 + rng() * 900;
      const th = rng() * Math.PI * 2;
      x = Math.cos(th) * r; z = Math.sin(th) * r;
      y = (rng() - 0.5) * 220;
    }
    positions[i * 3] = x; positions[i * 3 + 1] = y; positions[i * 3 + 2] = z;
    radii[i] = r;
    const sr = rng();
    let si = SPECTRAL.length - 1;
    for (let k = 0; k < cumulative.length; k++) if (sr <= cumulative[k]) { si = k; break; }
    spectralIdx[i] = si;
    const c = SPECTRAL[si].color;
    const bright = 0.55 + rng() * 0.65;
    colors[i * 3] = clamp(c[0] * bright, 0, 1);
    colors[i * 3 + 1] = clamp(c[1] * bright, 0, 1);
    colors[i * 3 + 2] = clamp(c[2] * bright, 0, 1);
    sizes[i] = 1.4 + rng() * 2.6 + (si <= 1 ? 1.6 : 0);
  }
  return { seed, positions, colors, sizes, radii, spectralIdx, count: STAR_COUNT };
}

export function starPosition(galaxy, i, out) {
  out.set(galaxy.positions[i * 3], galaxy.positions[i * 3 + 1], galaxy.positions[i * 3 + 2]);
  return out;
}

// Deterministic planet yield per star: 0..12, tuned so the galaxy total
// lands in the 650k-720k band. Computed for real at boot.
export function planetYieldForStar(galaxySeed, starIndex) {
  const rng = makeRng(hashSeed(galaxySeed, 'yield', starIndex));
  const r = rng();
  if (r < 0.01) return 0;
  if (r < 0.03) return 1;
  if (r < 0.07) return 2;
  if (r < 0.14) return 3;
  if (r < 0.25) return 4;
  if (r < 0.40) return 5;
  if (r < 0.58) return 6;
  if (r < 0.74) return 7;
  if (r < 0.85) return 8;
  if (r < 0.92) return 9;
  if (r < 0.96) return 10;
  if (r < 0.985) return 11;
  return 12;
}

export function countAllPlanets(galaxySeed) {
  let total = 0;
  for (let i = 0; i < STAR_COUNT; i++) total += planetYieldForStar(galaxySeed, i);
  return total;
}
