// System mode: flight, scanning, drone combat, salvage, flares, landing.
import * as THREE from 'three';
import { input, keyDown, keyPressed, thrustVector } from './input.js';
import { buildSystemScene, updateSystemScene, planetWorldPos } from './system-scene.js';
import { buildShipMesh, setShipThrust } from './ship-build.js';
import { newFlightState, updateFlight, shipBackDirection } from './ship-flight.js';
import { newCombat, playerFire, updateBolts, resolveBoltHits, lootForKill } from './combat.js';
import { spawnDroneWave, droneCountFor, updateDrones } from './enemies-space.js';
import { spawnPlanetGuardians, updateGuardians, alertGuardians, livingGuardians, handleGuardianKilled } from './enemies-guardians.js';
import { nearestScannable, updateScan } from './scan-system.js';
import { hurtShip, regenMeters, useMedGel, useFuelCell, useShieldCharge } from './survival-meters.js';
import { gainResource, resourceName } from './resources.js';
import { gainXp } from './character-rpg.js';
import { logEvent, discovery, narrate, showBanner } from './discovery-log.js';
import { spawnBurst, spawnPlume, spawnSmoke } from './particles-3d.js';
import { addPopup, projectToScreen } from './hud-dom.js';
import { makeRng, hashSeed } from './rng.js';
import { setThrustLevel, sfxWarning } from './audio-synth.js';

export function createSystemRuntime(ctx) {
  const { state, scene } = ctx;
  if (ctx.systemGroup) scene.remove(ctx.systemGroup);
  const group = buildSystemScene(state);
  scene.add(group);
  ctx.systemGroup = group;
  const ship = buildShipMesh();
  group.add(ship);
  const drones = spawnDroneWave(state, group, droneCountFor(state), state.currentInfo.threat + 1);
  if (drones.length) logEvent(state, '<b>' + drones.length + ' pirate drones</b> closing on the Emberstar.');
  const guardians = spawnPlanetGuardians(state, group, group.userData.planetMeshes, planetWorldPos);
  if (guardians.length) logEvent(state, '<b>' + guardians.length + ' guardian ships</b> hold orbit over guarded planets.');
  return {
    group, ship, drones, guardians,
    flight: newFlightState(),
    combat: newCombat(),
    flareTimer: 14 + Math.random() * 10,
    flareActive: 0,
    flareRadius: 0,
    salvaged: false,
    aimDir: new THREE.Vector3(0, 0, -1),
  };
}

export function updateSystemMode(ctx, dt) {
  const { state, camera } = ctx;
  const rt = ctx.systemRt;
  const u = rt.group.userData;
  updateSystemScene(rt.group, state.time);
  regenMeters(state, dt, false);

  const thrust = thrustVector();
  updateFlight(rt.flight, thrust, dt, state.systems.integrity.engine);
  rt.ship.position.copy(rt.flight.pos);
  rt.ship.rotation.y = rt.flight.heading;
  setShipThrust(rt.ship, rt.flight.thrustLevel);
  setThrustLevel(rt.flight.thrustLevel);
  if (rt.flight.thrustLevel > 0.1) {
    const tip = rt.flight.pos.clone().add(shipBackDirection(rt.flight.heading).multiplyScalar(3.4));
    spawnPlume(tip, shipBackDirection(rt.flight.heading), rt.flight.thrustLevel);
  }
  if (state.meters.hull < 35 && Math.random() < dt * 8) spawnSmoke(rt.flight.pos.clone());

  // Aim from mouse ray onto the flight plane.
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2((input.mouseX / window.innerWidth) * 2 - 1, -(input.mouseY / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const aimPoint = new THREE.Vector3();
  if (ray.ray.intersectPlane(plane, aimPoint)) {
    rt.aimDir = aimPoint.sub(rt.flight.pos).setY(0).normalize();
    rt.ship.rotation.y = Math.atan2(rt.aimDir.x, rt.aimDir.z);
  }
  if (input.mouseDown || keyDown(' ')) {
    playerFire(rt.combat, rt.group, state, rt.flight.pos, rt.flight.heading, rt.aimDir);
  }

  // Scanning.
  const near = nearestScannable(state, u.planetMeshes, rt.flight.pos, planetWorldPos);
  const holding = keyDown('f');
  const scanEvents = updateScan(state, dt, holding, near);
  for (const ev of scanEvents) {
    if (ev.leveled) ctx.onLevelUp();
    if (alertGuardians(rt.guardians, ev.planet)) {
      logEvent(state, 'Guardian ships over <b>' + ev.planet.name + '</b> answer the scan ping and break orbit.');
    }
    if (ev.planet.survey && ev.planet.survey.core) showBanner(state, 'TECH CORE SIGNATURE', ev.planet.name + ' — land and dig it out');
  }
  if (holding && state.scanTarget && alertGuardians(rt.guardians, state.scanTarget.planet)) {
    logEvent(state, 'Guardian ships over <b>' + state.scanTarget.planet.name + '</b> answer the scan ping and break orbit.');
  }
  if (state.scanTarget && state.scanProgress > 0) {
    u.scanRing.visible = true;
    u.scanRing.position.copy(state.scanTarget.holder.position);
    const r = state.scanTarget.planet.size * (1.6 + state.scanProgress * 1.6);
    u.scanRing.scale.set(r, r, r);
  } else u.scanRing.visible = false;

  // Drones, planet guardians + bolts.
  updateDrones(state, rt.drones, rt.combat, rt.group, rt.flight.pos, dt);
  const guardianAlerts = updateGuardians(state, rt.guardians, rt.combat, rt.group, rt.flight.pos, dt, planetWorldPos);
  for (const planet of guardianAlerts) {
    logEvent(state, 'Guardian ships over <b>' + planet.name + '</b> break orbit to intercept.');
  }
  updateBolts(rt.combat, dt, rt.group);
  const shipTarget = { pos: rt.flight.pos, radius: 2.6, hp: 9999, alive: true, isPlayer: true, kind: 'ship' };
  const targets = [...rt.drones, ...rt.guardians, shipTarget];
  const hits = resolveBoltHits(rt.combat, targets, rt.group);
  for (const hit of hits) {
    const sp = projectToScreen(camera, hit.pos);
    if (hit.target.isPlayer) {
      const dead = hurtShip(state, hit.damage);
      if (sp) addPopup('-' + hit.damage + ' HULL', sp.x, sp.y, 'dmg');
      if (dead) ctx.loseGame('Pirate fire tore the Emberstar apart over ' + state.currentInfo.name + '.');
    } else if (hit.target.kind === 'guardian') {
      if (sp) addPopup(hit.shieldHit ? 'SHIELD -' + hit.damage : String(hit.damage), sp.x, sp.y, 'dmg');
      if (hit.killed) handleGuardianKilled(ctx, hit.target);
    } else {
      if (sp) addPopup(String(hit.damage), sp.x, sp.y, 'dmg');
      if (hit.killed) onDroneKilled(ctx, hit.target);
    }
  }

  // Mines.
  for (const mine of u.mines) {
    if (!mine.alive) continue;
    if (mine.mesh.position.distanceTo(rt.flight.pos) < 7) {
      mine.alive = false;
      mine.mesh.visible = false;
      spawnBurst(mine.mesh.position, 0xffa03c, 30, 24, 0.8);
      sfxWarning();
      const dead = hurtShip(state, 12);
      logEvent(state, 'A <b>mine</b> detonated against the hull.');
      if (dead) ctx.loseGame('A mine finished what the crash started.');
    }
  }

  // Pickups.
  for (const pk of u.pickups) {
    if (pk.taken) continue;
    if (pk.mesh.position.distanceTo(rt.flight.pos) < 6) {
      pk.taken = true;
      pk.mesh.visible = false;
      const gained = gainResource(state, pk.kind, pk.amount);
      const sp = projectToScreen(camera, pk.mesh.position);
      if (sp) addPopup('+' + gained + ' ' + resourceName(pk.kind), sp.x, sp.y);
      spawnBurst(pk.mesh.position, 0xffe9b0, 14, 12, 0.5);
    }
  }

  // Derelict salvage.
  if (u.derelict && !rt.salvaged && u.derelict.position.distanceTo(rt.flight.pos) < 16) {
    rt.salvaged = true;
    const rng = makeRng(u.derelict.userData.lootSeed);
    const alloy = 10 + Math.floor(rng() * 14);
    const crystal = 6 + Math.floor(rng() * 10);
    gainResource(state, 'alloy', alloy);
    gainResource(state, 'crystal', crystal);
    const core = rng() < 0.35 ? gainResource(state, 'core', 1) : 0;
    discovery(state, 'Derelict salvaged', narrate(state, 'derelict') + ' +' + alloy + ' Alloy, +' + crystal + ' Crystal' + (core ? ', +1 TECH CORE' : '') + '.', 15);
    if (gainXp(state, 15, 'salvage')) ctx.onLevelUp();
    spawnBurst(u.derelict.position, 0xbfe0ff, 26, 16, 0.7);
    u.derelict.visible = false;
  }

  // Solar flare waves.
  rt.flareTimer -= dt;
  if (rt.flareTimer <= 0 && rt.flareActive <= 0) {
    rt.flareActive = 3.2;
    rt.flareRadius = 0;
    rt.flareTimer = 18 + Math.random() * 14;
    logEvent(state, '<b>FLARE INBOUND</b> — a plasma shell is expanding from the star. Keep distance from the shell edge.');
    sfxWarning();
  }
  if (rt.flareActive > 0) {
    rt.flareActive -= dt;
    rt.flareRadius += dt * 130;
    u.flare.visible = true;
    u.flare.scale.setScalar(Math.max(0.1, rt.flareRadius));
    const distStar = rt.flight.pos.length();
    if (Math.abs(distStar - rt.flareRadius) < 14) {
      const dead = hurtShip(state, 9 * dt * 3);
      if (dead) ctx.loseGame('A solar flare cooked the Emberstar\'s exposed hull.');
    }
    if (rt.flareActive <= 0) u.flare.visible = false;
  }

  // Camera chase.
  const back = shipBackDirection(rt.flight.heading);
  const camTarget = rt.flight.pos.clone().add(back.multiplyScalar(26)).add(new THREE.Vector3(0, 15, 0));
  camera.position.lerp(camTarget, Math.min(1, dt * 3.2));
  camera.lookAt(rt.flight.pos.x, 0, rt.flight.pos.z);

  if (keyPressed('l')) {
    const guards = near.target ? livingGuardians(rt.guardians, near.target.planet) : 0;
    if (near.target && near.target.planet.scanned && near.target.planet.type.landable && near.distance < 46 && guards > 0) {
      alertGuardians(rt.guardians, near.target.planet);
      logEvent(state, 'Guardians block descent — break the guard over <b>' + near.target.planet.name + '</b> (' + guards + ' remain).');
    } else if (near.target && near.target.planet.scanned && near.target.planet.type.landable && near.distance < 46) {
      ctx.landOnPlanet(near.target.planet);
    } else if (near.target && !near.target.planet.scanned) {
      logEvent(state, 'Scan <b>' + near.target.planet.name + '</b> first (hold F).');
    } else if (near.target && !near.target.planet.type.landable) {
      logEvent(state, 'Gas giants cannot be landed on.');
    }
  }
  if (keyPressed('m')) ctx.enterGalaxyMode();
  if (keyPressed('b')) ctx.openShipyard();
  if (keyPressed('1') && useMedGel(state)) logEvent(state, 'Med-gel applied. Health restored.');
  if (keyPressed('2') && useFuelCell(state)) logEvent(state, 'Fuel cell burned. +35 fuel.');
  if (keyPressed('3') && useShieldCharge(state)) logEvent(state, 'Shield charge dumped. Shield full.');
}

function onDroneKilled(ctx, drone) {
  const { state, camera } = ctx;
  state.stats.kills += 1;
  const rng = makeRng(hashSeed(state.seed, 'loot', state.stats.kills, drone.level));
  const loot = lootForKill('drone', drone.level, rng);
  let text = '';
  for (const [id, amt] of loot) {
    const gained = gainResource(state, id, amt);
    text += ' +' + gained + ' ' + resourceName(id);
  }
  discovery(state, 'Pirate drone destroyed', narrate(state, 'kill') + text + '.', 14);
  if (gainXp(state, 14 + drone.level * 3, 'kill')) ctx.onLevelUp();
  const sp = projectToScreen(camera, drone.pos);
  if (sp) addPopup('DRONE DOWN' + text, sp.x, sp.y);
  drone.mesh.visible = false;
}

export function systemMarkers(ctx, project) {
  const { state } = ctx;
  const rt = ctx.systemRt;
  const markers = [];
  for (const d of rt.drones) {
    if (!d.alive) continue;
    const sp = project(d.pos.clone().add(new THREE.Vector3(0, 4, 0)));
    if (sp) markers.push({ text: 'PIRATE Lv' + d.level + ' · HP ' + Math.max(0, Math.ceil(d.hp)) + '/' + d.hpMax, x: sp.x, y: sp.y });
  }
  for (const g of rt.guardians) {
    if (!g.alive) continue;
    if (!g.alerted && g.pos.distanceTo(rt.flight.pos) > 90) continue;
    const sp = project(g.pos.clone().add(new THREE.Vector3(0, 5.2, 0)));
    if (!sp) continue;
    const total = Math.max(0, g.shield + g.hp);
    const max = g.shieldMax + g.hpMax;
    const filled = Math.max(0, Math.min(10, Math.round((total / max) * 10)));
    const bar = '█'.repeat(filled) + '░'.repeat(10 - filled);
    markers.push({ text: g.name + ' [' + bar + '] ' + Math.ceil(total) + '/' + max, x: sp.x, y: sp.y });
  }
  const u = rt.group.userData;
  const placed = [];
  const sorted = [...u.planetMeshes].sort((a, b) =>
    a.holder.position.distanceTo(rt.flight.pos) - b.holder.position.distanceTo(rt.flight.pos));
  for (const pm of sorted) {
    if (pm.holder.position.distanceTo(rt.flight.pos) > 150) continue;
    const sp = project(pm.holder.position.clone().add(new THREE.Vector3(0, pm.planet.size + 3, 0)));
    if (!sp) continue;
    if (placed.some((p) => Math.hypot(p.x - sp.x, p.y - sp.y) < 52)) continue;
    placed.push(sp);
    markers.push({ text: pm.planet.name + (pm.planet.scanned ? ' ✓' : ''), x: sp.x, y: sp.y });
  }
  if (u.derelict && !rt.salvaged) {
    const sp = project(u.derelict.position.clone().add(new THREE.Vector3(0, 7, 0)));
    if (sp) markers.push({ text: 'DERELICT — fly close to salvage', x: sp.x, y: sp.y });
  }
  void state;
  return markers;
}
