// Particle bursts, engine plume, smoke, and sparkle fields in 3D.
import * as THREE from 'three';
import { starPointTexture } from './planet-textures.js';

const MAX = 1400;
let points = null;
let pos = null, col = null, vel = null, life = null, maxLife = null;
let cursor = 0;
const tmpColor = new THREE.Color();

export function initParticles(scene) {
  pos = new Float32Array(MAX * 3);
  col = new Float32Array(MAX * 3);
  vel = new Float32Array(MAX * 3);
  life = new Float32Array(MAX);
  maxLife = new Float32Array(MAX);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size: 2.4, map: starPointTexture(), vertexColors: true,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);
  return points;
}

export function spawnBurst(origin, colorHex, count, speed, lifeSec, spread) {
  if (!points) return;
  tmpColor.setHex(colorHex);
  for (let n = 0; n < count; n++) {
    const i = cursor; cursor = (cursor + 1) % MAX;
    pos[i * 3] = origin.x; pos[i * 3 + 1] = origin.y; pos[i * 3 + 2] = origin.z;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(Math.random() * 2 - 1);
    const sp = speed * (0.35 + Math.random() * 0.85);
    vel[i * 3] = Math.sin(ph) * Math.cos(th) * sp;
    vel[i * 3 + 1] = Math.cos(ph) * sp * (spread === undefined ? 1 : spread);
    vel[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * sp;
    col[i * 3] = tmpColor.r; col[i * 3 + 1] = tmpColor.g; col[i * 3 + 2] = tmpColor.b;
    life[i] = maxLife[i] = lifeSec * (0.5 + Math.random() * 0.8);
  }
}

export function spawnPlume(origin, backDir, intensity) {
  if (!points || intensity <= 0.02) return;
  const n = Math.round(intensity * 3);
  for (let k = 0; k < n; k++) {
    const i = cursor; cursor = (cursor + 1) % MAX;
    pos[i * 3] = origin.x; pos[i * 3 + 1] = origin.y; pos[i * 3 + 2] = origin.z;
    const jitter = 2.2;
    vel[i * 3] = backDir.x * 26 + (Math.random() - 0.5) * jitter;
    vel[i * 3 + 1] = backDir.y * 26 + (Math.random() - 0.5) * jitter;
    vel[i * 3 + 2] = backDir.z * 26 + (Math.random() - 0.5) * jitter;
    const warm = Math.random();
    col[i * 3] = 1; col[i * 3 + 1] = 0.55 + warm * 0.3; col[i * 3 + 2] = 0.2 + warm * 0.25;
    life[i] = maxLife[i] = 0.35 + Math.random() * 0.3;
  }
}

export function spawnSmoke(origin) {
  if (!points) return;
  const i = cursor; cursor = (cursor + 1) % MAX;
  pos[i * 3] = origin.x; pos[i * 3 + 1] = origin.y; pos[i * 3 + 2] = origin.z;
  vel[i * 3] = (Math.random() - 0.5) * 3;
  vel[i * 3 + 1] = 3 + Math.random() * 3;
  vel[i * 3 + 2] = (Math.random() - 0.5) * 3;
  col[i * 3] = 0.32; col[i * 3 + 1] = 0.3; col[i * 3 + 2] = 0.3;
  life[i] = maxLife[i] = 1.1;
}

export function updateParticles(dt) {
  if (!points) return;
  for (let i = 0; i < MAX; i++) {
    if (life[i] <= 0) { pos[i * 3 + 1] = -9999; continue; }
    life[i] -= dt;
    pos[i * 3] += vel[i * 3] * dt;
    pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
    pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
    vel[i * 3] *= 0.985; vel[i * 3 + 1] *= 0.985; vel[i * 3 + 2] *= 0.985;
  }
  points.geometry.attributes.position.needsUpdate = true;
  points.geometry.attributes.color.needsUpdate = true;
}
