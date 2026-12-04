// Scanning: hold near a planet, ring pulses, data card answers.
import { planetSurvey, richestResource } from './planet-gen.js';
import { logEvent, discovery } from './discovery-log.js';
import { gainXp } from './character-rpg.js';
import { sfxScanPing, sfxScanDone } from './audio-synth.js';

export function scanRange(state) {
  return 34 + state.systems.integrity.scanner * 0.35;
}

export function scanSpeed(state) {
  return 0.34 * (0.4 + 0.6 * (state.systems.integrity.scanner / 100));
}

export function nearestScannable(state, planetMeshes, shipPos, planetWorldPosFn) {
  let best = null, bestD = Infinity;
  const tmp = { x: 0, y: 0, z: 0 };
  for (const pm of planetMeshes) {
    planetWorldPosFn(pm, state.time, pm.holder.position);
    const d = pm.holder.position.distanceTo(shipPos) - pm.planet.size;
    if (d < bestD) { bestD = d; best = pm; }
  }
  void tmp;
  return { target: best, distance: bestD };
}

export function updateScan(state, dt, holding, targetInfo) {
  const events = [];
  if (!targetInfo || !targetInfo.target || targetInfo.distance > scanRange(state)) {
    state.scanProgress = Math.max(0, state.scanProgress - dt * 0.8);
    state.scanTarget = null;
    return events;
  }
  const pm = targetInfo.target;
  state.scanTarget = pm;
  if (holding && !pm.planet.scanned) {
    const before = state.scanProgress;
    state.scanProgress = Math.min(1, state.scanProgress + scanSpeed(state) * dt);
    if (Math.floor(before * 4) !== Math.floor(state.scanProgress * 4)) sfxScanPing();
    if (state.scanProgress >= 1) {
      pm.planet.scanned = true;
      pm.planet.survey = planetSurvey(pm.planet, state.currentInfo.richness, state.currentInfo.zone);
      sfxScanDone();
      const leveled = gainXp(state, 12, 'scan');
      const guards = pm.planet.guardiansAlive ?? pm.planet.survey.guardians;
      discovery(state, 'Scan complete: ' + pm.planet.name,
        'Richest yield: ' + richestResource(pm.planet.survey) + '. Enemy level ' +
        pm.planet.survey.enemyLevel + '. Guardians: ' + guards + '.', 12);
      state.card = planetCard(state, pm.planet);
      events.push({ type: 'scanned', planet: pm.planet, leveled });
      state.scanProgress = 0;
    }
  } else if (pm.planet.scanned && holding) {
    state.card = planetCard(state, pm.planet);
  }
  return events;
}

export function planetCard(state, planet) {
  const s = planet.survey || planetSurvey(planet, state.currentInfo.richness, state.currentInfo.zone);
  const guards = planet.guardiansAlive ?? s.guardians ?? 0;
  const lines = [
    ['Type', planet.type.name + ' · ' + planet.type.temp],
    ['Fuel Crystal', String(s.crystal)],
    ['Alloy', String(s.alloy)],
    ['Bio-Matter', String(s.bio)],
  ];
  if (s.core) lines.push(['Tech Core', 'SIGNATURE PRESENT']);
  lines.push(['Enemy level', String(s.enemyLevel)]);
  lines.push(['Guardians', guards > 0 ? guards + ' on patrol — landing blocked' : 'none — descent clear']);
  lines.push(['Hazard', s.hazard]);
  if (planet.type.landable && guards > 0) lines.push(['Landing', 'BLOCKED — break the guard']);
  else if (planet.type.landable) lines.push(['Landing sites', s.sites + ' — press L to land']);
  else lines.push(['Landing', 'not landable (gas giant)']);
  return { title: planet.name, lines };
}

export function scanLogLine(state, planet) {
  logEvent(state, 'Scanner locked on <b>' + planet.name + '</b>. Hold scan to resolve its survey.');
}
