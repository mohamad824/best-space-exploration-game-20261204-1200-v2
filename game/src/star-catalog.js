// Star identities: syllable names, threat, resource promise, beacon placement.
import { makeRng, hashSeed } from './rng.js';
import { SPECTRAL, zoneOf, STAR_COUNT } from './galaxy-gen.js';

const ONSET = ['Ka', 'Vor', 'Hel', 'Thren', 'Ost', 'Mer', 'Cal', 'Dun', 'Ser', 'Tal',
  'Rho', 'Nyx', 'Al', 'Bel', 'Cor', 'Dra', 'Esk', 'Fen', 'Gar', 'Hul', 'Ith', 'Jor',
  'Kel', 'Lor', 'Mir', 'Nal', 'Or', 'Pel', 'Quel', 'Rin', 'Sol', 'Tar', 'Ul', 'Vex',
  'Wyn', 'Yar', 'Zel', 'Ash', 'Bri', 'Cyn'];
const MID = ['a', 'e', 'i', 'o', 'u', 'ae', 'ia', 'or', 'en', 'ar', 'il', 'un'];
const END = ['ris', 'dor', 'mir', 'th', 'nax', 'lia', 'ron', 'sk', 'var', 'eth', 'os',
  'une', 'ara', 'ek', 'ion', 'ur', 'ath', 'il', 'on', 'ex'];

export function starName(galaxySeed, index) {
  const rng = makeRng(hashSeed(galaxySeed, 'name', index));
  const a = ONSET[Math.floor(rng() * ONSET.length)];
  const b = MID[Math.floor(rng() * MID.length)];
  const c = END[Math.floor(rng() * END.length)];
  const suffix = rng() < 0.35 ? ' ' + (1 + Math.floor(rng() * 9)) : '';
  return a + b + c + suffix;
}

export function starInfo(galaxy, index) {
  const r = galaxy.radii[index];
  const zone = zoneOf(r);
  const rng = makeRng(hashSeed(galaxy.seed, 'info', index));
  const threatRoll = rng();
  const threat = Math.max(0, Math.min(5, zone.threat + (threatRoll < 0.2 ? -1 : threatRoll > 0.82 ? 1 : 0)));
  const richness = zone.richness * (0.7 + rng() * 0.7);
  const hasDerelict = rng() < 0.16 + zone.threat * 0.03;
  const pirateBase = rng() < 0.1 + zone.threat * 0.045;
  const coreSignal = rng() < 0.02 + zone.threat * 0.012;
  return {
    index,
    name: starName(galaxy.seed, index),
    spectral: SPECTRAL[galaxy.spectralIdx[index]].cls,
    radius: r,
    zone: zone.name,
    threat,
    richness,
    hasDerelict,
    pirateBase,
    coreSignal,
  };
}

// The Extraction Beacon sits deep: the catalog star nearest a fixed core point.
export function findBeaconStar(galaxy) {
  let best = 0, bestD = Infinity;
  for (let i = 0; i < STAR_COUNT; i++) {
    const r = galaxy.radii[i];
    if (r < 60 || r > 200) continue;
    const x = galaxy.positions[i * 3], z = galaxy.positions[i * 3 + 2];
    const d = Math.hypot(x - 95, z - 40);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

// Home star: an Outer Verge star where the Emberstar crashed.
export function findHomeStar(galaxy) {
  let best = 0, bestD = Infinity;
  for (let i = 0; i < STAR_COUNT; i++) {
    const r = galaxy.radii[i];
    if (r < 780 || r > 940) continue;
    const x = galaxy.positions[i * 3], z = galaxy.positions[i * 3 + 2];
    const d = Math.hypot(x - 620, z - 480);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

export function threatLabel(threat) {
  return ['QUIET', 'LOW', 'MODERATE', 'PIRATES', 'HOSTILE', 'DEADLY'][threat] || 'UNKNOWN';
}
