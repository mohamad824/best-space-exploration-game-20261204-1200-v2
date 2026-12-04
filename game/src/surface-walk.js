// Surface walker: capsule suit, helmet, lamp cone, third-person movement.
import * as THREE from 'three';
import { terrainHeight } from './surface-scene.js';
import { clamp } from './rng.js';

export function buildWalkerMesh() {
  const g = new THREE.Group();
  const suitMat = new THREE.MeshStandardMaterial({ color: 0xd86a2e, roughness: 0.55 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x2c2f3a, roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.7, 4, 10), suitMat);
  body.position.y = 1.05;
  g.add(body);
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xbfeaff, roughness: 0.15, emissive: 0x1c3c4c })
  );
  helmet.position.y = 1.95;
  g.add(helmet);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.8, 0.35), darkMat);
  pack.position.set(0, 1.25, -0.48);
  g.add(pack);
  const lamp = new THREE.SpotLight(0xffe9b0, 120, 60, 0.55, 0.45, 1.4);
  lamp.position.set(0, 2.0, 0.2);
  g.add(lamp);
  g.add(lamp.target);
  lamp.target.position.set(0, 0.4, 14);
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(2.2, 11, 18, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffedb8, transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
  );
  cone.rotation.x = Math.PI / 2 + 0.12;
  cone.position.set(0, 1.6, 6.5);
  g.add(cone);
  const tool = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.7), darkMat);
  tool.position.set(0.5, 1.15, 0.45);
  g.add(tool);
  g.userData.lamp = lamp;
  return g;
}

export function newWalkerState() {
  return {
    pos: new THREE.Vector3(6, 0, 10),
    heading: Math.PI,
    camYaw: Math.PI,
    camPitch: 0.42,
    harvesting: null,
    harvestBeam: null,
  };
}

export function updateWalker(walker, move, dt, noise, sprinting, state) {
  const speed = sprinting && state.meters.stamina > 2 ? 15 : 8.5;
  if (move.active) {
    walker.heading = Math.atan2(move.x, move.z) + walker.camYaw;
    walker.pos.x += Math.sin(walker.heading) * speed * dt;
    walker.pos.z += Math.cos(walker.heading) * speed * dt;
    if (sprinting) state.meters.stamina = clamp(state.meters.stamina - 16 * dt, 0, state.meters.staminaMax);
  }
  const bound = 160;
  walker.pos.x = clamp(walker.pos.x, -bound, bound);
  walker.pos.z = clamp(walker.pos.z, -bound, bound);
  walker.pos.y = terrainHeight(noise, walker.pos.x, walker.pos.z);
  return walker;
}

export function walkerCameraPos(walker, out) {
  const dist = 13;
  const cx = walker.pos.x - Math.sin(walker.camYaw) * Math.cos(walker.camPitch) * dist;
  const cz = walker.pos.z - Math.cos(walker.camYaw) * Math.cos(walker.camPitch) * dist;
  const cy = walker.pos.y + Math.sin(walker.camPitch) * dist + 2.4;
  out.set(cx, cy, cz);
  return out;
}
