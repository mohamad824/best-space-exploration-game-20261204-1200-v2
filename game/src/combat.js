// Combat: laser bolts with tracers, hit flashes, damage numbers, loot.
import * as THREE from 'three';
import { laserDamage } from './character-rpg.js';
import { sfxLaser, sfxEnemyLaser, sfxHit, sfxExplosion } from './audio-synth.js';
import { spawnBurst } from './particles-3d.js';

const boltGeo = new THREE.CylinderGeometry(0.16, 0.16, 5.5, 6);
const playerBoltMat = new THREE.MeshBasicMaterial({ color: 0x8ef7ff });
const enemyBoltMat = new THREE.MeshBasicMaterial({ color: 0xff6a4d });

export function newCombat() {
  return { bolts: [], cooldown: 0, enemyCooldown: 0 };
}

export function fireBolt(combat, scene, from, dir, fromPlayer, damage) {
  const mesh = new THREE.Mesh(boltGeo, fromPlayer ? playerBoltMat : enemyBoltMat);
  mesh.position.copy(from);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  scene.add(mesh);
  combat.bolts.push({
    mesh, dir: dir.clone().normalize(), speed: fromPlayer ? 190 : 120,
    fromPlayer, damage, life: 1.4,
  });
  if (fromPlayer) sfxLaser(); else sfxEnemyLaser();
}

export function playerFire(combat, scene, state, shipPos, heading, aimDir) {
  if (combat.cooldown > 0) return false;
  combat.cooldown = state.systems.weaponTier >= 2 ? 0.16 : 0.26;
  const dmg = laserDamage(state);
  const origin = shipPos.clone();
  origin.y += 0.4;
  fireBolt(combat, scene, origin, aimDir, true, dmg);
  if (state.systems.weaponTier >= 2) {
    const side = new THREE.Vector3(-aimDir.z, 0, aimDir.x).multiplyScalar(1.1);
    fireBolt(combat, scene, origin.clone().add(side), aimDir, true, dmg * 0.7);
  }
  void heading;
  return true;
}

export function updateBolts(combat, dt, scene) {
  for (let i = combat.bolts.length - 1; i >= 0; i--) {
    const b = combat.bolts[i];
    b.life -= dt;
    b.mesh.position.addScaledVector(b.dir, b.speed * dt);
    if (b.life <= 0) {
      scene.remove(b.mesh);
      combat.bolts.splice(i, 1);
    }
  }
  combat.cooldown = Math.max(0, combat.cooldown - dt);
}

// Returns hit events: {target, damage, killed, pos}
export function resolveBoltHits(combat, targets, scene) {
  const events = [];
  for (let i = combat.bolts.length - 1; i >= 0; i--) {
    const b = combat.bolts[i];
    for (const t of targets) {
      if (!t.alive) continue;
      if (b.fromPlayer === t.isPlayer) continue;
      const d = b.mesh.position.distanceTo(t.pos);
      if (d < t.radius + 1.2) {
        let remaining = b.damage;
        let shieldHit = false;
        if (t.shield > 0) {
          const absorbed = Math.min(t.shield, remaining);
          t.shield -= absorbed;
          remaining -= absorbed;
          shieldHit = absorbed > 0;
        }
        t.hp -= remaining;
        spawnBurst(b.mesh.position, shieldHit ? 0xff8a5c : b.fromPlayer ? 0x8ef7ff : 0xff6a4d, 8, 14, 0.4);
        sfxHit();
        const killed = t.hp <= 0;
        if (killed) {
          t.alive = false;
          spawnBurst(t.pos, 0xffa03c, 42, 30, 0.9);
          spawnBurst(t.pos, 0xffe9b0, 24, 18, 0.7);
          sfxExplosion();
        }
        events.push({ target: t, damage: Math.round(b.damage), shieldHit, killed, pos: b.mesh.position.clone() });
        scene.remove(b.mesh);
        combat.bolts.splice(i, 1);
        break;
      }
    }
  }
  return events;
}

export function lootForKill(kind, level, rng, richness = 1) {
  const loot = [];
  const roll = rng();
  if (kind === 'drone') {
    loot.push(['alloy', 3 + Math.floor(rng() * 5 + level)]);
    if (roll < 0.4) loot.push(['crystal', 2 + Math.floor(rng() * 4)]);
    if (roll > 0.9) loot.push(['core', 1]);
  } else if (kind === 'guardian') {
    loot.push(['alloy', 9 + Math.floor(rng() * 8 + level)]);
    loot.push(['crystal', 6 + Math.floor(rng() * 7 + level * 0.5)]);
    if (rng() < 0.35) loot.push(['bio', 3 + Math.floor(rng() * 5)]);
    if (rng() < Math.min(0.8, 0.22 + richness * 0.18)) loot.push(['core', 1]);
  } else if (kind === 'creature') {
    loot.push(['bio', 2 + Math.floor(rng() * 4 + level * 0.5)]);
    if (roll < 0.3) loot.push(['crystal', 1 + Math.floor(rng() * 3)]);
  } else if (kind === 'apex') {
    loot.push(['bio', 10 + Math.floor(rng() * 8)]);
    loot.push(['core', 1]);
    loot.push(['alloy', 6 + Math.floor(rng() * 6)]);
  }
  return loot;
}
