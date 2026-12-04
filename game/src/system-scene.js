// System 3D scene: star, textured planets, rings, derelict, mines, pickups.
import * as THREE from 'three';
import { planetTexture, ringTexture, glowSpriteTexture } from './planet-textures.js';
import { makeRng, hashSeed } from './rng.js';

export function buildSystemScene(state) {
  const group = new THREE.Group();
  const info = state.currentInfo;
  const rng = makeRng(hashSeed(state.seed, 'system', state.currentStar));

  const starColors = { O: 0xaec6ff, B: 0xc4d6ff, A: 0xeef2ff, F: 0xfff6dd, G: 0xffe9a8, K: 0xffc98a, M: 0xff9a6a };
  const starColor = starColors[info.spectral] || 0xffe9a8;
  const star = new THREE.Mesh(
    new THREE.SphereGeometry(16, 28, 20),
    new THREE.MeshBasicMaterial({ color: starColor })
  );
  group.add(star);
  const starGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowSpriteTexture('rgba(255,246,220,1)', 'rgba(255,190,110,0.5)'),
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  }));
  starGlow.scale.set(84, 84, 1);
  group.add(starGlow);
  const light = new THREE.PointLight(starColor, 0.9, 0, 0);
  group.add(light);
  group.add(new THREE.AmbientLight(0x445577, 0.3));

  const planetMeshes = [];
  for (const planet of state.planets) {
    const holder = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      map: planetTexture(planet.type.id, planet.seed),
      roughness: planet.type.id === 'teal' ? 0.35 : 0.85,
      metalness: 0.05,
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(planet.size, 26, 18), mat);
    holder.add(mesh);
    if (planet.ringed) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(planet.size * 1.35, planet.size * 2.25, 48),
        new THREE.MeshBasicMaterial({
          map: ringTexture(planet.seed), transparent: true, side: THREE.DoubleSide,
          depthWrite: false, opacity: 0.9,
        })
      );
      ring.rotation.x = -Math.PI / 2.4;
      holder.add(ring);
    }
    const moons = [];
    for (let m = 0; m < planet.moons; m++) {
      const moon = new THREE.Mesh(
        new THREE.SphereGeometry(planet.size * 0.26, 12, 9),
        new THREE.MeshStandardMaterial({ color: 0xb8bcc4, roughness: 0.9 })
      );
      holder.add(moon);
      moons.push(moon);
    }
    // Orbit guide ring.
    const guide = new THREE.Mesh(
      new THREE.RingGeometry(planet.orbitRadius - 0.25, planet.orbitRadius + 0.25, 96),
      new THREE.MeshBasicMaterial({ color: 0x3d4a6e, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })
    );
    guide.rotation.x = -Math.PI / 2;
    group.add(guide);
    group.add(holder);
    planetMeshes.push({ planet, holder, mesh, moons });
  }

  let derelict = null;
  if (info.hasDerelict) {
    derelict = buildDerelict(rng);
    const a = rng() * Math.PI * 2, r = 120 + rng() * 160;
    derelict.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    group.add(derelict);
  }

  const mines = [];
  const mineCount = 3 + info.threat * 2;
  for (let i = 0; i < mineCount; i++) {
    const mine = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.6, 0),
      new THREE.MeshStandardMaterial({ color: 0x55222a, roughness: 0.5, metalness: 0.5, emissive: 0x330a0a })
    );
    const a = rng() * Math.PI * 2, r = 90 + rng() * 320;
    mine.position.set(Math.cos(a) * r, (rng() - 0.5) * 6, Math.sin(a) * r);
    group.add(mine);
    mines.push({ mesh: mine, alive: true, phase: rng() * 9 });
  }

  const pickups = [];
  for (let i = 0; i < 5; i++) {
    const kind = ['crystal', 'alloy', 'bio'][i % 3];
    const colors = { crystal: 0x7df0e8, alloy: 0xffd166, bio: 0x8fe3a8 };
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.5, 0),
      new THREE.MeshBasicMaterial({ color: colors[kind] })
    );
    const a = rng() * Math.PI * 2, r = 70 + rng() * 300;
    mesh.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    group.add(mesh);
    pickups.push({ mesh, kind, amount: 4 + Math.floor(rng() * 7), taken: false });
  }

  // Scan ring: thin expanding circle shown while scanning.
  const scanRing = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.0, 48),
    new THREE.MeshBasicMaterial({ color: 0x7df0e8, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })
  );
  scanRing.rotation.x = -Math.PI / 2;
  scanRing.visible = false;
  group.add(scanRing);

  // Flare shell: expanding transparent sphere telegraph.
  const flare = new THREE.Mesh(
    new THREE.SphereGeometry(1, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0xffa03c, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false })
  );
  flare.visible = false;
  group.add(flare);

  group.userData = { star, starGlow, planetMeshes, derelict, mines, pickups, scanRing, flare };
  return group;
}

function buildDerelict(rng) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x5a5e6a, roughness: 0.8, metalness: 0.4 });
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.8, 14, 8), mat);
  hull.rotation.z = Math.PI / 2.3;
  g.add(hull);
  const broken = new THREE.Mesh(new THREE.BoxGeometry(4, 2.4, 5), mat);
  broken.position.set(4.5, 1.4, 1.5);
  broken.rotation.set(0.5, 0.4, 0.8);
  g.add(broken);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowSpriteTexture('rgba(200,220,255,0.8)', 'rgba(90,120,200,0.35)'),
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  }));
  glow.scale.set(16, 16, 1);
  g.add(glow);
  g.userData.salvaged = false;
  g.userData.lootSeed = Math.floor(rng() * 1e9);
  return g;
}

export function planetWorldPos(planetMesh, t, out) {
  const p = planetMesh.planet;
  const a = p.orbitPhase + t * p.orbitSpeed;
  out.set(Math.cos(a) * p.orbitRadius, 0, Math.sin(a) * p.orbitRadius);
  return out;
}

export function updateSystemScene(group, t) {
  const u = group.userData;
  for (const pm of u.planetMeshes) {
    planetWorldPos(pm, t, pm.holder.position);
    pm.mesh.rotation.y = t * 0.12;
    pm.moons.forEach((moon, i) => {
      const a = t * (0.7 + i * 0.23) + i * 2.1;
      const r = pm.planet.size * (2.6 + i * 0.9);
      moon.position.set(Math.cos(a) * r, Math.sin(a * 0.7) * 0.8, Math.sin(a) * r);
    });
  }
  for (const mine of u.mines) {
    if (!mine.alive) continue;
    mine.mesh.rotation.y = t * 0.6 + mine.phase;
    mine.mesh.position.y = Math.sin(t * 1.3 + mine.phase) * 1.6;
  }
  for (const pk of u.pickups) {
    if (pk.taken) continue;
    pk.mesh.rotation.y = t * 1.8;
    pk.mesh.position.y = Math.sin(t * 2 + pk.mesh.position.x) * 1.2;
  }
  if (u.derelict) u.derelict.rotation.y = t * 0.05;
  u.starGlow.scale.setScalar(82 + Math.sin(t * 1.7) * 5);
}
