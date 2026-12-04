// Surface 3D scene: noise terrain with biome vertex colors, sky, fog, ship.
import * as THREE from 'three';
import { makeNoise2D, fbm, makeRng } from './rng.js';
import { glowSpriteTexture } from './planet-textures.js';

export const SURFACE_SIZE = 340;

export const BIOMES = {
  dunes: { sky: 0x2a1408, fog: 0x6e3a1a, low: [0.42, 0.24, 0.12], high: [0.85, 0.55, 0.3], name: 'Rust Dunes' },
  fungal: { sky: 0x06231e, fog: 0x14584c, low: [0.08, 0.3, 0.24], high: [0.3, 0.75, 0.55], name: 'Fungal Groves' },
  glass: { sky: 0x0a1a2e, fog: 0x3a5a7c, low: [0.35, 0.5, 0.65], high: [0.85, 0.93, 1.0], name: 'Glass Plains' },
  crystal: { sky: 0x140a2e, fog: 0x3a2a6e, low: [0.1, 0.07, 0.24], high: [0.62, 0.5, 1.0], name: 'Crystal Fields' },
  ruins: { sky: 0x241a0c, fog: 0x5c4a28, low: [0.36, 0.29, 0.16], high: [0.72, 0.6, 0.38], name: 'Silent Ruins' },
};

export function terrainHeight(noise, x, z) {
  const h = fbm(noise, x * 0.012 + 40, z * 0.012 + 40, 4);
  const ridge = Math.abs(fbm(noise, x * 0.03 + 90, z * 0.03 + 90, 3) - 0.5);
  return (h - 0.42) * 20 + ridge * 9;
}

export function buildSurfaceScene(state, planet) {
  const group = new THREE.Group();
  const biome = BIOMES[planet.type.biome] || BIOMES.dunes;
  const noise = makeNoise2D(planet.seed);
  const rng = makeRng(planet.seed);

  const seg = 72;
  const geo = new THREE.PlaneGeometry(SURFACE_SIZE, SURFACE_SIZE, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const posAttr = geo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i), z = posAttr.getZ(i);
    const h = terrainHeight(noise, x, z);
    posAttr.setY(i, h);
    const t = Math.min(1, Math.max(0, (h + 7) / 16));
    const speck = 0.7 + rng() * 0.6;
    // Patch veins + slope shading so the ground reads as a varied biome.
    const patch = fbm(noise, x * 0.018 + 140, z * 0.018 + 140, 3);
    const vein = Math.min(1, Math.pow(Math.max(0, patch - 0.4) * 2.2, 2));
    const slope = Math.min(1, (Math.abs(terrainHeight(noise, x + 2.5, z) - h) + Math.abs(terrainHeight(noise, x, z + 2.5) - h)) * 0.35);
    const shade = (1 - slope * 0.35) * speck;
    const base = [0, 1, 2].map((k) => biome.low[k] + (biome.high[k] - biome.low[k]) * t);
    const accent = [0.2, 0.75, 0.7];
    colors[i * 3] = (base[0] + (accent[0] - base[0]) * vein * 0.7) * shade;
    colors[i * 3 + 1] = (base[1] + (accent[1] - base[1]) * vein * 0.7) * shade;
    colors[i * 3 + 2] = (base[2] + (accent[2] - base[2]) * vein * 0.7) * shade;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  group.add(terrain);

  // Scattered rocks and biome props for depth.
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x6a5a48, roughness: 0.9 });
  for (let i = 0; i < 110; i++) {
    const x = (rng() - 0.5) * SURFACE_SIZE * 0.92;
    const z = (rng() - 0.5) * SURFACE_SIZE * 0.92;
    const s = 0.7 + rng() * 2.4;
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), rockMat);
    rock.position.set(x, terrainHeight(noise, x, z) + s * 0.3, z);
    rock.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    group.add(rock);
  }
  if (planet.type.biome === 'crystal') {
    const shardMat = new THREE.MeshStandardMaterial({ color: 0x7df0e8, emissive: 0x1c6a66, roughness: 0.3 });
    const shardMat2 = new THREE.MeshStandardMaterial({ color: 0xb49aff, emissive: 0x3a2a7a, roughness: 0.3 });
    for (let i = 0; i < 40; i++) {
      const x = (rng() - 0.5) * SURFACE_SIZE * 0.55;
      const z = (rng() - 0.5) * SURFACE_SIZE * 0.55;
      const hgt = 0.8 + rng() * 2.6;
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.3 + rng() * 0.4, hgt, 5), rng() < 0.6 ? shardMat : shardMat2);
      shard.position.set(x, terrainHeight(noise, x, z) + hgt * 0.35, z);
      shard.rotation.set((rng() - 0.5) * 0.5, rng() * 3, (rng() - 0.5) * 0.5);
      group.add(shard);
    }
  }
  if (planet.type.biome === 'fungal') {
    const capMat = new THREE.MeshStandardMaterial({ color: 0x3fd8b0, emissive: 0x0d4a38, roughness: 0.6 });
    const stemMat = new THREE.MeshStandardMaterial({ color: 0xd8e8d0, roughness: 0.8 });
    for (let i = 0; i < 26; i++) {
      const x = (rng() - 0.5) * SURFACE_SIZE * 0.85;
      const z = (rng() - 0.5) * SURFACE_SIZE * 0.85;
      const y = terrainHeight(noise, x, z);
      const hgt = 2 + rng() * 4;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.5, hgt, 6), stemMat);
      stem.position.set(x, y + hgt / 2, z);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(1 + rng() * 1.4, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
      cap.position.set(x, y + hgt, z);
      group.add(stem); group.add(cap);
    }
  }
  if (planet.type.biome === 'ruins') {
    const ruinMat = new THREE.MeshStandardMaterial({ color: 0x8f7c52, roughness: 0.85 });
    for (let i = 0; i < 12; i++) {
      const x = (rng() - 0.5) * SURFACE_SIZE * 0.8;
      const z = (rng() - 0.5) * SURFACE_SIZE * 0.8;
      const y = terrainHeight(noise, x, z);
      const hgt = 3 + rng() * 7;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.6, hgt, 1.6), ruinMat);
      pillar.position.set(x, y + hgt / 2, z);
      pillar.rotation.y = rng() * Math.PI;
      group.add(pillar);
    }
  }

  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowSpriteTexture('rgba(255,240,210,0.95)', 'rgba(255,180,110,0.4)'),
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  }));
  sunGlow.scale.set(150, 150, 1);
  sunGlow.position.set(120, 90, -180);
  group.add(sunGlow);

  group.userData = { noise, biome, terrain };
  return group;
}
