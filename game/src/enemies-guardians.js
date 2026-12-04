// Planet guardian ships: heavy orbit patrols that break formation to fight.
import * as THREE from 'three';
import { fireBolt, lootForKill } from './combat.js';
import { makeRng, hashSeed } from './rng.js';
import { guardianCountFor, planetSurvey } from './planet-gen.js';
import { gainResource, resourceName } from './resources.js';
import { gainXp } from './character-rpg.js';
import { discovery, logEvent, narrate, showBanner } from './discovery-log.js';
import { addPopup, projectToScreen } from './hud-dom.js';

function part(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function buildGuardianShip() {
  const ship = new THREE.Group();
  const bronze = new THREE.MeshStandardMaterial({ color: 0x9a642f, roughness: 0.34, metalness: 0.78, emissive: 0x2b1204 });
  const crimson = new THREE.MeshStandardMaterial({ color: 0x7d1f26, roughness: 0.42, metalness: 0.62, emissive: 0x2a0508 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x252733, roughness: 0.58, metalness: 0.45 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd8a84e, roughness: 0.3, metalness: 0.8, emissive: 0x3a2405 });
  const hull = part(ship, new THREE.CylinderGeometry(0.62, 1.18, 5.2, 6), bronze);
  hull.rotation.x = Math.PI / 2; hull.scale.set(1.45, 0.72, 1);
  const prow = part(ship, new THREE.ConeGeometry(1.05, 2.1, 6), crimson, 0, 0, 3.15);
  prow.rotation.x = Math.PI / 2; prow.scale.set(1.35, 0.62, 1);
  part(ship, new THREE.BoxGeometry(1.05, 0.62, 3.4), dark, 0, 0.42, -0.35);
  const wing = part(ship, new THREE.BoxGeometry(6.6, 0.18, 1.85), crimson, 0, -0.12, -0.55);
  wing.rotation.z = 0.04;
  for (const side of [-1, 1]) {
    const plate = part(ship, new THREE.BoxGeometry(1.7, 0.16, 2.5), bronze, side * 2.55, 0.12, -0.25);
    plate.rotation.z = side * -0.16;
    const cannon = part(ship, new THREE.CylinderGeometry(0.17, 0.22, 2.7, 8), dark, side * 1.78, 0.05, 1.95);
    cannon.rotation.x = Math.PI / 2;
    part(ship, new THREE.SphereGeometry(0.24, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd166 }), side * 1.78, 0.05, 3.35);
    const fin = part(ship, new THREE.BoxGeometry(0.14, 1.35, 1.25), brass, side * 0.92, 0.72, -2.05);
    fin.rotation.z = side * 0.38;
  }
  const drive = part(ship, new THREE.CylinderGeometry(0.72, 0.95, 0.72, 10), dark, 0, 0, -2.85);
  drive.rotation.x = Math.PI / 2;
  const driveGlow = part(ship, new THREE.SphereGeometry(0.62, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff8a3c }), 0, 0, -3.3);
  driveGlow.scale.set(1, 0.72, 0.45);
  const beacon = part(ship, new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff2d2d }), 0, 1.05, -0.45);
  const beaconLight = new THREE.PointLight(0xff3b30, 18, 46, 1.8);
  beaconLight.position.copy(beacon.position);
  ship.add(beaconLight);
  const shieldBubble = part(ship, new THREE.SphereGeometry(1, 18, 12),
    new THREE.MeshBasicMaterial({ color: 0xff5a4d, transparent: true, opacity: 0.1, depthWrite: false }));
  shieldBubble.scale.set(2.9, 1.25, 3.6);
  ship.scale.setScalar(1.32);
  ship.userData.beacon = beacon;
  ship.userData.beaconLight = beaconLight;
  ship.userData.shieldBubble = shieldBubble;
  ship.userData.cannons = [new THREE.Vector3(-1.78, 0.05, 3.4), new THREE.Vector3(1.78, 0.05, 3.4)];
  return ship;
}

function planetCenter(pm, time, planetWorldPosFn) {
  const center = new THREE.Vector3();
  planetWorldPosFn(pm, time, center);
  return center;
}

export function spawnPlanetGuardians(state, scene, planetMeshes, planetWorldPosFn) {
  const guardians = [];
  const cleared = state.clearedGuards || new Set();
  for (const pm of planetMeshes) {
    const planet = pm.planet;
    const survey = planetSurvey(planet, state.currentInfo.richness, state.currentInfo.zone);
    planet.survey = planet.survey || survey;
    const count = cleared.has(planet.id) ? 0 : guardianCountFor(planet, state.currentInfo.richness, state.currentInfo.zone, survey);
    planet.guardianCount = count;
    planet.guardiansAlive = count;
    planet.guardiansAlerted = false;
    if (!count) continue;

    const rng = makeRng(hashSeed(planet.seed, 'guardians', state.currentStar));
    const level = Math.max(2, survey.enemyLevel + 1);
    const center = planetCenter(pm, state.time, planetWorldPosFn);
    for (let i = 0; i < count; i++) {
      const mesh = buildGuardianShip();
      const orbitRadius = planet.size + 10 + i * 3.5;
      const orbitAngle = rng() * Math.PI * 2;
      mesh.position.set(
        center.x + Math.cos(orbitAngle) * orbitRadius,
        center.y + (rng() - 0.5) * 3,
        center.z + Math.sin(orbitAngle) * orbitRadius
      );
      scene.add(mesh);
      const shieldMax = 58 + level * 18;
      const hpMax = 92 + level * 26;
      guardians.push({
        mesh,
        pos: mesh.position,
        vel: new THREE.Vector3(),
        planet,
        planetMesh: pm,
        name: planet.name + ' Guardian',
        level,
        shield: shieldMax,
        shieldMax,
        hp: hpMax,
        hpMax,
        radius: 3.6,
        alive: true,
        isPlayer: false,
        kind: 'guardian',
        alerted: false,
        orbitRadius,
        orbitAngle,
        orbitSpeed: (0.34 + rng() * 0.18) * (i % 2 ? -1 : 1),
        guardRadius: planet.size + 44,
        fireTimer: 0.8 + rng() * 1.4,
        strafeDir: rng() < 0.5 ? 1 : -1,
        phase: rng() * 9,
      });
    }
  }
  return guardians;
}

export function livingGuardians(guardians, planet) {
  return guardians.filter((g) => g.alive && g.planet.id === planet.id).length;
}

export function alertGuardians(guardians, planet) {
  let first = false;
  for (const g of guardians) {
    if (g.alive && g.planet.id === planet.id && !g.alerted) {
      g.alerted = true;
      first = true;
    }
  }
  if (first) planet.guardiansAlerted = true;
  return first;
}

function pulseGuardian(g, time) {
  const rate = g.alerted ? 9.5 : 3.2;
  const pulse = 0.5 + 0.5 * Math.sin(time * rate + g.phase);
  g.mesh.userData.beacon.scale.setScalar(0.82 + pulse * 0.75);
  g.mesh.userData.beaconLight.intensity = g.alerted ? 34 + pulse * 52 : 10 + pulse * 16;
  const bubble = g.mesh.userData.shieldBubble;
  bubble.visible = g.shield > 0;
  bubble.material.opacity = 0.07 + pulse * 0.09;
}

function guardianFire(g, combat, scene, shipPos) {
  const toShip = shipPos.clone().sub(g.pos).setY(0).normalize();
  for (const local of g.mesh.userData.cannons) {
    const from = local.clone().applyQuaternion(g.mesh.quaternion).add(g.pos);
    const spread = new THREE.Vector3((Math.random() - 0.5) * 0.045, 0, (Math.random() - 0.5) * 0.045);
    const dir = toShip.clone().add(spread).normalize();
    fireBolt(combat, scene, from, dir, false, 5 + g.level * 1.45);
  }
}

export function updateGuardians(state, guardians, combat, scene, shipPos, dt, planetWorldPosFn) {
  const alerts = [];
  for (const g of guardians) {
    if (!g.alive) {
      g.mesh.visible = false;
      continue;
    }
    const center = planetCenter(g.planetMesh, state.time, planetWorldPosFn);
    const shipToPlanet = shipPos.distanceTo(center);
    const shipToGuardian = shipPos.distanceTo(g.pos);
    if (!g.alerted && (shipToPlanet <= g.guardRadius || shipToGuardian < 58)) {
      if (alertGuardians(guardians, g.planet)) alerts.push(g.planet);
    }

    if (!g.alerted) {
      g.orbitAngle += g.orbitSpeed * dt;
      const desired = new THREE.Vector3(
        center.x + Math.cos(g.orbitAngle) * g.orbitRadius,
        center.y + Math.sin(state.time * 1.4 + g.phase) * 1.4,
        center.z + Math.sin(g.orbitAngle) * g.orbitRadius
      );
      g.pos.copy(desired);
      const ahead = new THREE.Vector3(
        center.x + Math.cos(g.orbitAngle + Math.sign(g.orbitSpeed) * 0.18) * g.orbitRadius,
        g.pos.y,
        center.z + Math.sin(g.orbitAngle + Math.sign(g.orbitSpeed) * 0.18) * g.orbitRadius
      );
      g.mesh.lookAt(ahead.x, g.pos.y, ahead.z);
    } else {
      const toShip = shipPos.clone().sub(g.pos);
      const dist = toShip.length();
      toShip.normalize();
      const strafe = new THREE.Vector3(-toShip.z, 0, toShip.x).multiplyScalar(g.strafeDir * 0.62);
      const accel = strafe.clone();
      if (dist > 58) accel.add(toShip);
      else if (dist < 34) accel.add(toShip.clone().multiplyScalar(-0.85));
      accel.y = Math.sin(state.time * 1.25 + g.phase) * 0.18;
      g.vel.addScaledVector(accel, 21 * dt);
      g.vel.multiplyScalar(Math.pow(0.42, dt));
      const speed = g.vel.length();
      if (speed > 27) g.vel.multiplyScalar(27 / speed);
      g.pos.addScaledVector(g.vel, dt);
      g.mesh.lookAt(shipPos.x, g.pos.y, shipPos.z);
      g.fireTimer -= dt;
      if (g.fireTimer <= 0 && dist < 132) {
        g.fireTimer = 1.25 + Math.random() * 0.75;
        guardianFire(g, combat, scene, shipPos);
      }
      if (Math.random() < dt * 0.04) g.strafeDir *= -1;
    }
    pulseGuardian(g, state.time);
  }
  return alerts;
}

export function handleGuardianKilled(ctx, guardian) {
  const { state, camera } = ctx;
  const rt = ctx.systemRt;
  state.stats.kills += 1;
  guardian.planet.guardiansAlive = Math.max(0, (guardian.planet.guardiansAlive || 1) - 1);
  const rng = makeRng(hashSeed(state.seed, 'guardian-loot', state.stats.kills, guardian.planet.seed));
  const loot = lootForKill('guardian', guardian.level, rng, state.currentInfo.richness);
  let text = '';
  for (const [id, amt] of loot) {
    const gained = gainResource(state, id, amt);
    text += ' +' + gained + ' ' + resourceName(id);
  }
  discovery(state, guardian.name + ' destroyed', narrate(state, 'kill') + text + '.', 26);
  if (gainXp(state, 30 + guardian.level * 6, 'kill')) ctx.onLevelUp();
  const sp = projectToScreen(camera, guardian.pos);
  if (sp) addPopup('GUARDIAN DOWN' + text, sp.x, sp.y);
  guardian.mesh.visible = false;
  if (livingGuardians(rt.guardians, guardian.planet) === 0) {
    state.clearedGuards.add(guardian.planet.id);
    const sub = guardian.planet.type.landable
      ? guardian.planet.name + ' open for landing'
      : guardian.planet.name + ' orbit clear — scan and salvage freely';
    showBanner(state, 'GUARD BROKEN', sub);
    logEvent(state, 'The guard over <b>' + guardian.planet.name + '</b> is broken.');
  }
}

// Screenshot staging pose: one guardian under fire, its wingmate closing in.
export function poseGuardianPair(guardians, shipPos, gasPos, toStar, perp) {
  const guardian = guardians[0];
  const wing = guardians[1];
  guardian.alive = true; guardian.alerted = true; guardian.shield = 16; guardian.hp = 86;
  guardian.pos.copy(shipPos).addScaledVector(toStar, -13).addScaledVector(perp, -6);
  guardian.pos.y = 1.4;
  guardian.mesh.visible = true;
  guardian.mesh.lookAt(shipPos.x, guardian.pos.y, shipPos.z);
  guardian.mesh.userData.beacon.scale.setScalar(1.55);
  guardian.mesh.userData.beaconLight.intensity = 82;
  guardian.mesh.userData.shieldBubble.visible = true;
  guardian.mesh.userData.shieldBubble.material.opacity = 0.12;
  wing.alive = true; wing.alerted = true; wing.shield = wing.shieldMax; wing.hp = wing.hpMax;
  wing.pos.copy(gasPos).addScaledVector(toStar, 20).addScaledVector(perp, 17);
  wing.pos.y = 2.2;
  wing.mesh.visible = true;
  wing.mesh.lookAt(shipPos.x, wing.pos.y, shipPos.z);
  wing.mesh.userData.beacon.scale.setScalar(1.7);
  wing.mesh.userData.beaconLight.intensity = 92;
  wing.mesh.userData.shieldBubble.visible = true;
  wing.mesh.userData.shieldBubble.material.opacity = 0.1;
  return guardian;
}
