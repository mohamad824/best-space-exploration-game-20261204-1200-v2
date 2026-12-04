// Surface creatures: grazers flee, spitters shoot, chargers ram, apex prowls.
import * as THREE from 'three';
import { makeRng, hashSeed } from './rng.js';
import { terrainHeight } from './surface-scene.js';
import { fireBolt } from './combat.js';

const KIND_DEFS = {
  grazer: { hp: 24, speed: 7, dmg: 0, scale: 1, body: 0x7a9a5c, note: 'Gentle herbivore. Flees lamplight.' },
  spitter: { hp: 34, speed: 4.5, dmg: 6, scale: 1.05, body: 0x9a5c7a, note: 'Spits acid globs. Weak to lasers.' },
  charger: { hp: 52, speed: 10, dmg: 10, scale: 1.25, body: 0xa8482e, note: 'Charges in straight lines. Sidestep it.' },
  apex: { hp: 150, speed: 8, dmg: 16, scale: 1.9, body: 0x5c2a6e, note: 'Apex predator. Carries a Tech Core.' },
};

const NAME_A = ['Vex', 'Mor', 'Tal', 'Ish', 'Kor', 'Nal', 'Rhu', 'Sel', 'Ost', 'Yar'];
const NAME_B = ['grazer', 'spitter', 'charger', 'stalker', 'lurker', 'runner', 'maw', 'horn'];

export function creatureName(seed, kind, i) {
  const rng = makeRng(hashSeed(seed, 'creature', kind, i));
  return NAME_A[Math.floor(rng() * NAME_A.length)] + ' ' +
    (kind === 'apex' ? 'Apex' : NAME_B[Math.floor(rng() * NAME_B.length)]);
}

export function buildCreatureMesh(kind) {
  const def = KIND_DEFS[kind];
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: def.body, roughness: 0.75 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), bodyMat);
  body.scale.set(1.5, 0.95, 1);
  body.position.y = 1.15;
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), bodyMat);
  head.position.set(1.55, 1.35, 0);
  g.add(head);
  const eyeMat = new THREE.MeshBasicMaterial({ color: kind === 'grazer' ? 0x222222 : 0xffd23c });
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), eyeMat);
    eye.position.set(1.95, 1.5, s * 0.28);
    g.add(eye);
  }
  const legMat = new THREE.MeshStandardMaterial({ color: 0x3a3230, roughness: 0.85 });
  const legs = [];
  for (const [lx, lz] of [[0.9, 0.5], [0.9, -0.5], [-0.9, 0.5], [-0.9, -0.5]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 1.15, 6), legMat);
    leg.position.set(lx, 0.55, lz);
    g.add(leg);
    legs.push(leg);
  }
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.5, 6), bodyMat);
  tail.position.set(-1.7, 1.3, 0);
  tail.rotation.z = 1.9;
  g.add(tail);
  if (kind === 'charger' || kind === 'apex') {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.1, 6),
      new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.5 }));
    horn.position.set(2.1, 1.45, 0);
    horn.rotation.z = -Math.PI / 2;
    g.add(horn);
  }
  if (kind === 'spitter') {
    const sac = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xc8e04a, emissive: 0x3a4a08, roughness: 0.4 }));
    sac.position.set(1.2, 1.9, 0);
    g.add(sac);
  }
  g.scale.setScalar(def.scale);
  g.userData.legs = legs;
  return g;
}

export function spawnCreatures(state, scene, planet, enemyLevel, noise) {
  const rng = makeRng(hashSeed(planet.seed, 'creatures'));
  const creatures = [];
  const kinds = ['grazer', 'grazer', 'spitter', 'grazer', 'spitter', 'charger', 'grazer', 'charger'];
  if (enemyLevel >= 4) kinds.push('apex');
  kinds.forEach((kind, i) => {
    const def = KIND_DEFS[kind];
    const mesh = buildCreatureMesh(kind);
    const x = (rng() - 0.5) * 260, z = (rng() - 0.5) * 260;
    mesh.position.set(x, terrainHeight(noise, x, z), z);
    scene.add(mesh);
    const hp = Math.round(def.hp * (0.8 + enemyLevel * 0.22));
    creatures.push({
      mesh, pos: mesh.position, kind, def,
      name: creatureName(planet.seed, kind, i),
      hp, hpMax: hp, level: enemyLevel,
      radius: 1.9 * def.scale, alive: true, isPlayer: false,
      heading: rng() * Math.PI * 2, wanderTimer: rng() * 3,
      attackTimer: 1 + rng() * 2, scanned: false, phase: rng() * 9,
      chargeState: 0,
    });
  });
  return creatures;
}

export function updateCreatures(state, creatures, combat, scene, walkerPos, noise, dt, pylons) {
  const events = [];
  for (const c of creatures) {
    if (!c.alive) { c.mesh.visible = false; continue; }
    const toWalker = walkerPos.clone().sub(c.pos);
    toWalker.y = 0;
    const dist = toWalker.length();
    let moveDir = null, speed = 0;
    if (c.kind === 'grazer') {
      if (dist < 26) { moveDir = toWalker.multiplyScalar(-1).normalize(); speed = c.def.speed; }
      else { c.wanderTimer -= dt; if (c.wanderTimer <= 0) { c.heading = Math.random() * Math.PI * 2; c.wanderTimer = 2 + Math.random() * 3; } moveDir = new THREE.Vector3(Math.cos(c.heading), 0, Math.sin(c.heading)); speed = 2; }
    } else if (c.kind === 'spitter') {
      if (dist > 30) { moveDir = toWalker.normalize(); speed = c.def.speed; }
      else if (dist < 16) { moveDir = toWalker.multiplyScalar(-1).normalize(); speed = c.def.speed; }
      c.attackTimer -= dt;
      if (c.attackTimer <= 0 && dist < 42) {
        c.attackTimer = 2.2 + Math.random();
        const blocked = pylons.some((p) => p.pos.distanceTo(c.pos) < 16);
        if (!blocked) {
          const dir = walkerPos.clone().sub(c.pos).normalize();
          dir.y = 0.12;
          fireBolt(combat, scene, c.pos.clone().add(new THREE.Vector3(0, 1.6, 0)), dir, false, c.def.dmg + c.level);
          events.push({ type: 'spit', creature: c });
        }
      }
    } else if (c.kind === 'charger') {
      if (dist < 44 && c.chargeState === 0) c.chargeState = 1;
      if (c.chargeState === 1) {
        moveDir = toWalker.normalize(); speed = c.def.speed * 1.7;
        if (dist < 3.2) { events.push({ type: 'ram', creature: c, damage: c.def.dmg + c.level * 1.4 }); c.chargeState = 2; c.attackTimer = 1.4; }
      } else {
        c.attackTimer -= dt;
        if (c.attackTimer <= 0) c.chargeState = 0;
        moveDir = toWalker.multiplyScalar(-1).normalize(); speed = 3;
      }
    } else if (c.kind === 'apex') {
      moveDir = toWalker.normalize(); speed = c.def.speed;
      c.attackTimer -= dt;
      if (dist < 4 && c.attackTimer <= 0) {
        c.attackTimer = 1.6;
        events.push({ type: 'bite', creature: c, damage: c.def.dmg + c.level * 1.6 });
      }
    }
    if (moveDir) {
      c.pos.addScaledVector(moveDir, speed * dt);
      c.pos.y = terrainHeight(noise, c.pos.x, c.pos.z);
      c.mesh.lookAt(c.pos.x + moveDir.x, c.pos.y, c.pos.z + moveDir.z);
      c.mesh.rotateY(Math.PI / 2);
      const legs = c.mesh.userData.legs;
      legs.forEach((leg, i) => { leg.rotation.x = Math.sin(state.time * 9 + c.phase + i * Math.PI) * 0.4; });
    }
  }
  return events;
}
