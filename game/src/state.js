// Central game state: one object every system reads and writes.
import { generateGalaxy, countAllPlanets, STAR_COUNT } from './galaxy-gen.js';
import { findBeaconStar, findHomeStar, starInfo } from './star-catalog.js';
import { planetsOfStar } from './planet-gen.js';
import { newResources } from './resources.js';
import { newShipSystems } from './ship-systems.js';
import { newCharacter } from './character-rpg.js';
import { newMeters } from './survival-meters.js';
import { newQuests } from './quests.js';

export function createGame(seed) {
  const galaxy = generateGalaxy(seed);
  const homeStar = findHomeStar(galaxy);
  const beaconStar = findBeaconStar(galaxy);
  const state = {
    seed,
    galaxy,
    planetTotal: countAllPlanets(seed),
    starTotal: STAR_COUNT,
    mode: 'title', // title | galaxy | system | surface | shipyard | victory | defeat
    prevMode: 'galaxy',
    paused: false,
    time: 0,
    solsLeft: 30,
    solTimer: 0,
    stormRadius: 1250,
    currentStar: homeStar,
    homeStar,
    beaconStar,
    selectedStar: -1,
    route: null,
    scannedStars: new Set([homeStar]),
    visitedStars: new Set([homeStar]),
    clearedGuards: new Set(),
    resources: newResources(),
    systems: newShipSystems(),
    character: newCharacter(),
    meters: newMeters(),
    quests: newQuests(),
    log: [],
    banner: null,
    stats: { kills: 0, gathers: 0, discoveries: 0, repairs: 0, jumps: 0, deaths: 0 },
    system: null,   // live system-mode data
    surface: null,  // live surface-mode data
    card: null,     // open data card {title, lines[]}
    scanTarget: null,
    scanProgress: 0,
    bannerTimer: 0,
    defeatReason: '',
    grade: '',
    fuelCells: 1,
    medGels: 1,
    shieldCharges: 0,
    pylons: 0,
  };
  state.currentInfo = starInfo(galaxy, homeStar);
  state.planets = planetsOfStar(galaxy, homeStar, state.currentInfo.name);
  return state;
}

export function enterSystem(state, starIndex) {
  state.currentStar = starIndex;
  state.currentInfo = starInfo(state.galaxy, starIndex);
  state.planets = planetsOfStar(state.galaxy, starIndex, state.currentInfo.name);
  state.visitedStars.add(starIndex);
  state.scannedStars.add(starIndex);
  state.selectedStar = -1;
  state.route = null;
  state.card = null;
  state.scanTarget = null;
  state.scanProgress = 0;
}
