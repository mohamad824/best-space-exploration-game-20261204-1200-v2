// Pirate drones: approach, strafe, fire. Waves guard rich systems.
import * as THREE from 'three';
import { buildDroneMesh } from './ship-build.js';
import { fireBolt } from './combat.js';
import { makeRng, hashSeed } from './rng.js';

export function spawnDroneWave(state, scene, count, level) {
  const rng = makeRng(hashSeed(state.seed, 'drones', state.currentStar, state.stats.kills));
  const drones = [];
  for (let i = 0; i < count; i++) {
    const mesh = buildDroneMesh();
    const a = rng() * Math.PI * 2;
    const r = 130 + rng() * 120;
    mesh.position.set(Math.cos(a) * r, (rng() - 0.5) * 8, Math.sin(a) * r);
    scene.add(mesh);
    drones.push({
      mesh,
      pos: mesh.position,
      vel: new THREE.Vector3(),
      hp: 30 + level * 16,
      hpMax: 30 + level * 16,
      level,
      radius: 2.2,
      alive: true,
      isPlayer: false,
      kind: 'drone',
      fireTimer: 1 + rng() * 2,
      strafeDir: rng() < 0.5 ? 1 : -1,
      phase: rng() * 9,
    });
  }
  return drones;
}

export function droneCountFor(state) {
  const info = state.currentInfo;
  if (info.pirateBase) return 3 + info.threat;
  if (info.threat >= 3) return info.threat;
  return info.threat >= 2 ? 2 : 0;
}

export function updateDrones(state, drones, combat, scene, shipPos, dt) {
  for (const d of drones) {
    if (!d.alive) { d.mesh.visible = false; continue; }
    const toShip = shipPos.clone().sub(d.pos);
    const dist = toShip.length();
    toShip.normalize();
    const desiredRange = 46;
    const strafe = new THREE.Vector3(-toShip.z, 0, toShip.x).multiplyScalar(d.strafeDir * 0.7);
    let accel = strafe.clone();
    if (dist > desiredRange + 14) accel.add(toShip);
    else if (dist < desiredRange - 12) accel.add(toShip.clone().multiplyScalar(-0.8));
    accel.y = Math.sin(state.time * 1.6 + d.phase) * 0.25;
    d.vel.addScaledVector(accel, 26 * dt);
    d.vel.multiplyScalar(Math.pow(0.4, dt));
    const sp = d.vel.length();
    if (sp > 30) d.vel.multiplyScalar(30 / sp);
    d.pos.addScaledVector(d.vel, dt);
    d.mesh.lookAt(shipPos.x, d.pos.y, shipPos.z);
    d.mesh.rotation.z += dt * 0.8;
    d.fireTimer -= dt;
    if (d.fireTimer <= 0 && dist < 110) {
      d.fireTimer = 1.6 + Math.random() * 1.4;
      const spread = new THREE.Vector3((Math.random() - 0.5) * 0.08, 0, (Math.random() - 0.5) * 0.08);
      const dir = toShip.clone().add(spread).normalize();
      fireBolt(combat, scene, d.pos.clone(), dir, false, 4 + d.level * 1.6);
    }
    if (Math.random() < dt * 0.05) d.strafeDir *= -1;
  }
}
