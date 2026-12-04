// Screenshot staging: composed mid-run frames through the real render paths.
// stageTick re-applies the composition every frame so the capture is stable.
import * as THREE from 'three';
import { starPosition } from './galaxy-gen.js';
import { planRoute, routeCardLines } from './route-planner.js';
import { enterSystem } from './state.js';
import { planetsOfStar, planetSurvey } from './planet-gen.js';
import { starInfo } from './star-catalog.js';
import { planetCard } from './scan-system.js';
import { fireBolt } from './combat.js';
import { spawnBurst, spawnPlume } from './particles-3d.js';
import { addPopup, clearPopups, projectToScreen } from './hud-dom.js';
import { terrainHeight } from './surface-scene.js';
import { showBanner, logEvent } from './discovery-log.js';
import { renderShipyard } from './shipyard-ui.js';
import { updateSystemScene } from './system-scene.js';
import { poseGuardianPair } from './enemies-guardians.js';

export function applyStaging(ctx, shot) {
  const { state } = ctx;
  state.paused = true;
  if (shot === 'cover') stageCover(ctx);
  else if (shot === 'system') stageSystem(ctx);
  else if (shot === 'surface') stageSurface(ctx);
  else if (shot === 'shipyard') stageShipyard(ctx);
}

function stageCover(ctx) {
  const { state } = ctx;
  state.mode = 'galaxy';
  state.resources = { crystal: 34, alloy: 57, bio: 21, core: 2 };
  state.character.level = 6;
  state.character.xp = 180; state.character.xpNext = 264;
  state.character.skills = { survival: 1, engineering: 2, combat: 1 };
  state.solsLeft = 18;
  state.stormRadius = 1250 - (1 - 18 / 30) * 1130;
  state.meters.hull = 84; state.systems.integrity.hull = 84;
  state.meters.fuel = 62;
  state.systems.integrity.engine = 78;
  state.quests[0].done = true; state.quests[1].done = true;
  // Find a pirate-threatened, core-signaling star in jump range toward the core.
  let target = -1;
  for (let i = 0; i < state.galaxy.count; i += 7) {
    const route = planRoute(state, i);
    if (route.inRange && route.distance > 130 && route.info.coreSignal && route.info.threat >= 3) { target = i; break; }
  }
  if (target < 0) {
    for (let i = 0; i < state.galaxy.count; i += 7) {
      const route = planRoute(state, i);
      if (route.inRange && route.distance > 130 && route.info.threat >= 3) { target = i; break; }
    }
  }
  if (target < 0) target = state.beaconStar;
  state.selectedStar = target;
  state.route = planRoute(state, target);
  state.route.threatText = 'PIRATES';
  state.card = { title: state.route.info.name, lines: routeCardLines(state.route, state) };
  state.log = [
    'Salvaged a <b>derelict</b> over ' + state.currentInfo.name + '. +18 Alloy.',
    'Scanner resolved a <b>TECH CORE</b> signature spinward.',
    'Pirate drones probed the hull. Shield held at 84%.',
    'Quest updated: <b>Build Engine II</b> to reach the Core.',
  ];
  showBanner(state, 'TECH CORE SIGNAL DETECTED', state.route.info.name + ' — ' + state.route.info.zone + ' · Threat: PIRATES');
  state.bannerTimer = 999;
  ctx.galaxyCam.yaw = 2.25; ctx.galaxyCam.pitch = 0.78; ctx.galaxyCam.dist = 1420;
}

function findGasGiantStar(state) {
  for (let i = 0; i < state.galaxy.count; i += 3) {
    const info = starInfo(state.galaxy, i);
    const planets = planetsOfStar(state.galaxy, i, info.name);
    const gas = planets.find((p) => p.type.id === 'gas' && p.ringed);
    if (gas) return { star: i, planet: gas };
  }
  return { star: state.homeStar, planet: state.planets[0] };
}

function stageSystem(ctx) {
  const { state } = ctx;
  const found = findGasGiantStar(state);
  enterSystem(state, found.star);
  ctx.enterSystemMode();
  state.mode = 'system';
  state.resources = { crystal: 41, alloy: 63, bio: 25, core: 2 };
  state.character.level = 7;
  state.character.xp = 210; state.character.xpNext = 383;
  state.solsLeft = 16;
  state.meters.hull = 76; state.meters.shield = 54; state.meters.fuel = 58;
  state.quests[0].done = true; state.quests[1].done = true;
  state.systems.built.weapon2 = true; state.systems.weaponTier = 2;
  state.systems.integrity.weapons = 90;
  const rt = ctx.systemRt;
  const u = rt.group.userData;
  const gasPm = u.planetMeshes.find((pm) => pm.planet.type.id === 'gas' && pm.planet.ringed) || u.planetMeshes[0];
  gasPm.planet.scanned = true;
  gasPm.planet.survey = planetSurvey(gasPm.planet, state.currentInfo.richness, state.currentInfo.zone);
  state.scanTarget = gasPm;
  state.scanProgress = 0.55;
  state.card = planetCard(state, gasPm.planet);
  state.log = [
    'Guardian ships hold orbit over <b>' + gasPm.planet.name + '</b>. Breaking the guard.',
    'Scan resolving <b>' + gasPm.planet.name + '</b> — ring system rich in crystal.',
    'Shield at 54%. Weapon II tracking true.',
  ];
  ctx.stageData = { gasPm };
}

function stageSystemTick(ctx) {
  const { state, camera } = ctx;
  const rt = ctx.systemRt;
  const { gasPm } = ctx.stageData;
  updateSystemScene(rt.group, state.time);
  const gasPos = gasPm.holder.position;
  // Compose tight: ship large in the foreground, drone mid-frame, giant behind.
  const toStar = gasPos.clone().multiplyScalar(-1).setY(0).normalize();
  const perp = new THREE.Vector3(-toStar.z, 0, toStar.x);
  const shipPos = gasPos.clone().addScaledVector(toStar, 36).addScaledVector(perp, 13);
  shipPos.y = 0.5;
  rt.flight.pos.copy(shipPos);
  rt.ship.position.copy(rt.flight.pos);
  rt.ship.scale.setScalar(1.25);
  rt.ship.userData.glow.scale.set(3.8, 3.8, 1);
  rt.ship.userData.light.intensity = 90;
  if (!ctx.stageData.fillLight) {
    const fill = new THREE.PointLight(0xbfd9ff, 110, 85, 1.7);
    rt.group.add(fill);
    ctx.stageData.fillLight = fill;
  }
  ctx.stageData.fillLight.position.copy(shipPos).addScaledVector(toStar, 10).addScaledVector(perp, 6).add(new THREE.Vector3(0, 9, 0));
  rt.drones.forEach((d) => { d.alive = false; d.mesh.visible = false; });
  const u0 = rt.group.userData;
  if (u0.derelict) u0.derelict.position.set(gasPos.x + 190, 0, gasPos.z - 170);
  let guardians = rt.guardians.filter((g) => g.planet.id === gasPm.planet.id);
  if (guardians.length < 2) guardians = rt.guardians.slice(0, 2);
  if (guardians.length < 2) return;
  const guardian = poseGuardianPair(guardians, shipPos, gasPos, toStar, perp);
  const aimDir = guardian.pos.clone().sub(rt.flight.pos).setY(0).normalize();
  rt.flight.heading = Math.atan2(aimDir.x, aimDir.z);
  rt.ship.rotation.y = rt.flight.heading;
  // Twin beams spanning ship -> guardian, refreshed each frame.
  const from = rt.flight.pos.clone().add(new THREE.Vector3(0, 0.5, 0));
  while (rt.combat.bolts.length < 2) fireBolt(rt.combat, rt.group, from, aimDir, true, 24);
  rt.combat.bolts.forEach((b, i) => {
    const side = new THREE.Vector3(-aimDir.z, 0, aimDir.x).multiplyScalar(i === 0 ? 0.7 : -0.7);
    const a = from.clone().add(side);
    const c = guardian.pos.clone().add(side.clone().multiplyScalar(0.25));
    b.mesh.position.copy(a.clone().add(c).multiplyScalar(0.5));
    b.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.clone().sub(a).normalize());
    b.mesh.scale.set(1.8, a.distanceTo(c) / 5.5, 1.8);
    b.life = 1;
  });
  spawnBurst(guardian.pos, 0x8ef7ff, 7, 13, 0.35);
  spawnBurst(guardian.pos, 0xffa03c, 4, 9, 0.4);
  spawnPlume(rt.flight.pos.clone().addScaledVector(aimDir, -3.6).add(new THREE.Vector3(0, 0.2, 0)), aimDir.clone().multiplyScalar(-1), 0.9);
  clearPopups();
  const sp = projectToScreen(camera, guardian.pos.clone().add(new THREE.Vector3(0, 4.2, 0)));
  if (sp) addPopup('24', sp.x + 26, sp.y - 8, 'dmg');
  const u = rt.group.userData;
  u.scanRing.visible = true;
  u.scanRing.position.copy(gasPos);
  const r = gasPm.planet.size * 2.5;
  u.scanRing.scale.set(r, r, r);
  state.scanProgress = 0.55;
  camera.position.copy(shipPos).addScaledVector(toStar, 14.5).addScaledVector(perp, 10.5);
  camera.position.y = 8.5;
  const look = rt.flight.pos.clone().lerp(gasPos, 0.45);
  camera.lookAt(look.x, 1.6, look.z);
}

function stageSurface(ctx) {
  const { state } = ctx;
  // Force a crystal-biome landing on the home system's first landable planet.
  let planet = state.planets.find((p) => p.type.landable) || state.planets[0];
  planet.type = { id: 'crystal', name: 'Crystal Reach', landable: true, biome: 'crystal', temp: 'cold' };
  planet.scanned = true;
  planet.survey = { crystal: 64, alloy: 22, bio: 14, core: 1, enemyLevel: 3, sites: 4, hazard: 'apex fauna' };
  state.resources = { crystal: 47, alloy: 58, bio: 29, core: 2 };
  state.character.level = 8;
  state.character.xp = 260; state.character.xpNext = 555;
  state.solsLeft = 14;
  state.meters.health = 82; state.meters.oxygen = 71; state.meters.oxygenMax = 100;
  state.quests[0].done = true; state.quests[1].done = true;
  ctx.landOnPlanet(planet);
  state.mode = 'surface';
  state.log = [
    'Harvesting a <b>Fuel Crystal Cluster</b>. The shards hum.',
    'A <b>spitter</b> is closing in. Pylon ready (Q).',
    'Oxygen at 71%. The Emberstar waits behind you.',
  ];
  ctx.stageData = { planet };
}

function stageSurfaceTick(ctx) {
  const { state, camera } = ctx;
  const rt = ctx.surfaceRt;
  const node = rt.nodes.find((n) => n.kind === 'crystal') || rt.nodes[0];
  if (!node) return;
  node.harvested = false; node.mesh.visible = true; node.progress = 0.62;
  // Walker beside the node, ship behind, spitter approaching.
  const wx = node.pos.x + 4.5, wz = node.pos.z + 3;
  rt.walker.pos.set(wx, terrainHeight(rt.noise, wx, wz), wz);
  rt.walker.heading = Math.atan2(node.pos.x - wx, node.pos.z - wz);
  rt.walkerMesh.position.copy(rt.walker.pos);
  rt.walkerMesh.rotation.y = rt.walker.heading;
  rt.ship.position.set(node.pos.x - 13, terrainHeight(rt.noise, node.pos.x - 13, node.pos.z - 9) + 1.6, node.pos.z - 9);
  rt.ship.rotation.y = 2.2;
  rt.beam.visible = true;
  const from = rt.walker.pos.clone().add(new THREE.Vector3(0, 1.3, 0));
  const to = node.pos.clone().add(new THREE.Vector3(0, 1.2, 0));
  const mid = from.clone().add(to).multiplyScalar(0.5);
  rt.beam.position.copy(mid);
  rt.beam.scale.y = from.distanceTo(to);
  rt.beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
  spawnBurst(node.pos.clone().add(new THREE.Vector3(0, 1, 0)), 0x7df0e8, 1, 4, 0.4);
  const spitter = rt.creatures.find((c) => c.kind === 'spitter') || rt.creatures[0];
  if (spitter) {
    spitter.alive = true; spitter.mesh.visible = true;
    spitter.name = 'Kor Spitter';
    spitter.hp = 38; spitter.hpMax = 51; spitter.level = 3;
    const sx = node.pos.x - 6.5, sz = node.pos.z + 2.5;
    spitter.pos.set(sx, terrainHeight(rt.noise, sx, sz), sz);
    spitter.mesh.lookAt(rt.walker.pos.x, spitter.pos.y, rt.walker.pos.z);
    spitter.mesh.rotateY(Math.PI / 2);
  }
  clearPopups();
  const sp = projectToScreen(camera, node.pos.clone().add(new THREE.Vector3(0, 3.6, 0)));
  if (sp) addPopup('+12 FUEL CRYSTAL', sp.x, sp.y - 36);
  camera.position.set(wx + 9, rt.walker.pos.y + 6, wz + 15.5);
  camera.lookAt(node.pos.x - 3.5, rt.walker.pos.y + 1.3, node.pos.z - 2);
  state.meters.oxygen = 71;
  state.meters.health = 82;
}

function stageShipyard(ctx) {
  const { state } = ctx;
  state.resources = { crystal: 52, alloy: 66, bio: 38, core: 1 };
  state.character.level = 11;
  state.character.xp = 420; state.character.xpNext = 1168;
  state.character.skills = { survival: 3, engineering: 3, combat: 2 };
  state.character.skillPoints = 0;
  state.solsLeft = 9;
  for (const id of Object.keys(state.systems.integrity)) state.systems.integrity[id] = 100;
  state.systems.built = { engine2: true, shield2: true, weapon2: true, cargo2: true, life2: true, stardrive: true };
  state.systems.engineTier = 2; state.systems.shieldTier = 2; state.systems.weaponTier = 2;
  state.systems.cargoTier = 2; state.systems.lifeTier = 2; state.systems.starDrive = 1;
  state.meters.hull = 100; state.meters.shield = 160; state.meters.shieldMax = 160;
  state.meters.health = 136; state.meters.healthMax = 136;
  state.meters.fuel = 88;
  state.stats = { kills: 23, gathers: 412, discoveries: 31, repairs: 14, jumps: 17, deaths: 0 };
  for (const q of state.quests) q.done = true;
  state.log = [
    'The <b>STAR DRIVE</b> hums awake. The Core is open.',
    'All systems green. The Emberstar is whole again.',
    'Extraction Beacon plotted. <b>9 sols</b> to spare.',
  ];
  ctx.openShipyard();
  state.mode = 'shipyard';
  state.victoryEdge = true;
  renderShipyard(state, ctx.shipyardHandlers);
}

export function stageTick(ctx, shot) {
  if (shot === 'system') stageSystemTick(ctx);
  else if (shot === 'surface') stageSurfaceTick(ctx);
  else if (shot === 'shipyard') {
    ctx.shipyardShip.rotation.y += 0.004;
    renderShipyard(ctx.state, ctx.shipyardHandlers);
  } else if (shot === 'cover') {
    ctx.state.bannerTimer = 999;
  }
}

export function logStagingNote(state) {
  logEvent(state, 'Staging frame composed.');
}
