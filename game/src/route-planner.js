// Route plotting: distance, fuel, sols, threat, and the stranded warning.
import * as THREE from 'three';
import { starPosition } from './galaxy-gen.js';
import { starInfo, threatLabel } from './star-catalog.js';
import { jumpRange } from './ship-systems.js';
import { planetsOfStar, guardianCountFor } from './planet-gen.js';

const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();

export function planRoute(state, targetIndex) {
  starPosition(state.galaxy, state.currentStar, tmpA);
  starPosition(state.galaxy, targetIndex, tmpB);
  const distance = tmpA.distanceTo(tmpB);
  const range = jumpRange(state.systems);
  const fuelCost = Math.max(2, Math.round(distance * 0.11));
  const solsCost = Math.max(1, Math.round(distance / 140));
  const info = starInfo(state.galaxy, targetIndex);
  const guardians = planetsOfStar(state.galaxy, targetIndex, info.name)
    .reduce((sum, planet) => sum + guardianCountFor(planet, info.richness, info.zone), 0);
  const guardiansKnown = state.scannedStars.has(targetIndex) || state.visitedStars.has(targetIndex);
  const inRange = distance <= range;
  const stranded = state.meters.fuel - fuelCost < 6 && targetIndex !== state.beaconStar;
  const coreLocked = info.zone === 'Core' && state.systems.engineTier < 2;
  const beaconLocked = targetIndex === state.beaconStar && !state.systems.built.stardrive;
  return {
    targetIndex,
    distance: Math.round(distance),
    range: Math.round(range),
    fuelCost,
    solsCost,
    threat: info.threat,
    guardians,
    guardiansKnown,
    threatText: guardiansKnown && guardians > 0 ? 'GUARDIANS ×' + guardians : threatLabel(info.threat),
    zone: info.zone,
    inRange,
    stranded,
    coreLocked,
    beaconLocked,
    canJump: inRange && !coreLocked && !beaconLocked && state.meters.fuel >= fuelCost,
    info,
  };
}

export function routeCardLines(route, state) {
  const info = route.info;
  const lines = [];
  lines.push(['System', info.name + ' (' + info.spectral + '-class)']);
  lines.push(['Zone', info.zone]);
  lines.push(['Distance', route.distance + ' ly (range ' + route.range + ')']);
  lines.push(['Fuel', route.fuelCost + ' · Sols ' + route.solsCost]);
  lines.push(['Threat', route.threatText]);
  if (route.guardiansKnown && route.guardians > 0) lines.push(['Guardians', '×' + route.guardians + ' — break guards to land']);
  if (info.coreSignal) lines.push(['Signal', 'TECH CORE SIGNATURE']);
  if (info.hasDerelict) lines.push(['Salvage', 'derelict wreck reported']);
  if (info.pirateBase) lines.push(['Warning', 'pirate activity']);
  if (!route.inRange) lines.push(['Status', 'OUT OF JUMP RANGE']);
  else if (route.coreLocked) lines.push(['Status', 'CORE NEEDS ENGINE II']);
  else if (route.beaconLocked) lines.push(['Status', 'BEACON NEEDS STAR DRIVE']);
  else if (state.meters.fuel < route.fuelCost) lines.push(['Status', 'NOT ENOUGH FUEL']);
  else if (route.stranded) lines.push(['Status', 'STRANDED RISK: low fuel after jump']);
  else lines.push(['Status', 'READY — press JUMP']);
  return lines;
}
