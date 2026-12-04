// Planets per star: type, biome, resources, hazards, landing sites.
import { makeRng, hashSeed } from './rng.js';
import { planetYieldForStar } from './galaxy-gen.js';

export const PLANET_TYPES = [
  { id: 'rust', name: 'Rust World', landable: true, biome: 'dunes', temp: 'scorching' },
  { id: 'teal', name: 'Teal Ocean', landable: true, biome: 'fungal', temp: 'temperate' },
  { id: 'ice', name: 'Ice Shelf', landable: true, biome: 'glass', temp: 'frigid' },
  { id: 'crystal', name: 'Crystal Reach', landable: true, biome: 'crystal', temp: 'cold' },
  { id: 'ruin', name: 'Ruin World', landable: true, biome: 'ruins', temp: 'dry' },
  { id: 'gas', name: 'Gas Giant', landable: false, biome: 'none', temp: 'crushing' },
  { id: 'ember', name: 'Ember Rock', landable: true, biome: 'dunes', temp: 'volcanic' },
];

const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

export function planetsOfStar(galaxy, starIndex, starNameStr) {
  const count = planetYieldForStar(galaxy.seed, starIndex);
  const rng = makeRng(hashSeed(galaxy.seed, 'planets', starIndex));
  const planets = [];
  let orbit = 55 + rng() * 30;
  for (let k = 0; k < count; k++) {
    const type = PLANET_TYPES[Math.floor(rng() * PLANET_TYPES.length)];
    orbit += 26 + rng() * 46;
    planets.push({
      id: starIndex + ':' + k,
      starIndex,
      name: starNameStr + ' ' + NUMERALS[k],
      type,
      orbitRadius: orbit,
      orbitSpeed: (0.14 / Math.sqrt(orbit)) * (0.7 + rng() * 0.6),
      orbitPhase: rng() * Math.PI * 2,
      size: type.id === 'gas' ? 7 + rng() * 4 : 2.4 + rng() * 2.6,
      ringed: rng() < (type.id === 'gas' ? 0.55 : 0.12),
      moons: rng() < 0.4 ? 1 + Math.floor(rng() * 2) : 0,
      seed: hashSeed(galaxy.seed, 'planet', starIndex, k),
      scanned: false,
    });
  }
  return planets;
}

// Guardian strength follows the planet's wealth and the danger of its zone.
export function guardianCountFor(planet, starRichness = 1, zone = 'Outer Verge', survey = null) {
  const s = survey || planetSurvey(planet, starRichness, zone);
  const wealth = s.crystal + s.alloy + s.bio + s.core * 35;
  let count = wealth >= 78 ? 2 : wealth >= 42 ? 1 : 0;
  if (planet.type.id === 'gas' && s.crystal >= 16) count = Math.max(count, 2);
  if ((zone === 'Inner Drift' || zone === 'Core') && wealth >= 48) count += 1;
  if (zone === 'Core' && wealth >= 78) count += 1;
  if (zone === 'Outer Verge' && wealth < 85) count = Math.min(count, 1);
  return Math.max(0, Math.min(3, count));
}

// Resource promise of a planet, revealed by scanning.
export function planetSurvey(planet, starRichness, zone = 'Outer Verge') {
  const rng = makeRng(hashSeed(planet.seed, 'survey'));
  const rich = starRichness;
  const survey = {
    crystal: Math.round(rng() * 30 * rich * (planet.type.id === 'crystal' ? 2.4 : 0.7)),
    alloy: Math.round(rng() * 34 * rich * (planet.type.id === 'rust' || planet.type.id === 'ember' ? 1.9 : 0.8)),
    bio: Math.round(rng() * 26 * rich * (planet.type.id === 'teal' ? 2.2 : 0.6)),
    core: rng() < 0.1 * rich ? 1 : 0,
    enemyLevel: Math.max(1, Math.round(rich * 2 + rng() * 3)),
    sites: planet.type.landable ? 2 + Math.floor(rng() * 4) : 0,
    hazard: ['none', 'radiation', 'storms', 'apex fauna', 'unstable crust'][Math.floor(rng() * 5)],
  };
  survey.guardians = guardianCountFor(planet, starRichness, zone, survey);
  return survey;
}

export function richestResource(survey) {
  const entries = [['FUEL CRYSTAL', survey.crystal], ['ALLOY', survey.alloy],
    ['BIO-MATTER', survey.bio], ['TECH CORE', survey.core * 40]];
  entries.sort((a, b) => b[1] - a[1]);
  return entries[0][0];
}
