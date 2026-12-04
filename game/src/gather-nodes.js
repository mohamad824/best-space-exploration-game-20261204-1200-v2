// Gather nodes: crystal clusters, ore rocks, bio pods, ruins caches.
import * as THREE from 'three';
import { makeRng, hashSeed } from './rng.js';
import { terrainHeight } from './surface-scene.js';

const NODE_KINDS = {
  crystal: { resource: 'crystal', color: 0x7df0e8, emissive: 0x0d5c5c, label: 'Fuel Crystal Cluster' },
  alloy: { resource: 'alloy', color: 0xc98a3a, emissive: 0x3a2408, label: 'Alloy Ore Seam' },
  bio: { resource: 'bio', color: 0x6fe08a, emissive: 0x14401c, label: 'Bio Pod Grove' },
  core: { resource: 'core', color: 0xd0a2ff, emissive: 0x3a1c6e, label: 'Ancient Cache' },
};

export function buildNodeMesh(kind, rng) {
  const def = NODE_KINDS[kind];
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: def.color, emissive: def.emissive, roughness: 0.35, metalness: 0.2 });
  if (kind === 'crystal') {
    for (let i = 0; i < 5; i++) {
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.4 + rng() * 0.3, 1.6 + rng() * 2.2, 5), mat);
      shard.position.set((rng() - 0.5) * 2.4, 0.9, (rng() - 0.5) * 2.4);
      shard.rotation.set((rng() - 0.5) * 0.5, 0, (rng() - 0.5) * 0.5);
      g.add(shard);
    }
  } else if (kind === 'alloy') {
    for (let i = 0; i < 3; i++) {
      const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9 + rng() * 0.7, 0), mat);
      rock.position.set((rng() - 0.5) * 2.2, 0.6, (rng() - 0.5) * 2.2);
      g.add(rock);
    }
  } else if (kind === 'bio') {
    for (let i = 0; i < 4; i++) {
      const pod = new THREE.Mesh(new THREE.SphereGeometry(0.55 + rng() * 0.4, 10, 8), mat);
      pod.position.set((rng() - 0.5) * 2.6, 0.5, (rng() - 0.5) * 2.6);
      pod.scale.y = 1.3;
      g.add(pod);
    }
  } else {
    const cache = new THREE.Mesh(new THREE.OctahedronGeometry(1.3, 0), mat);
    cache.position.y = 1.2;
    g.add(cache);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.12, 8, 24), mat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.2;
    g.add(ring);
  }
  return g;
}

export function spawnGatherNodes(state, scene, planet, survey, noise) {
  const rng = makeRng(hashSeed(planet.seed, 'nodes'));
  const nodes = [];
  const plan = [];
  const crystalN = Math.max(1, Math.round(survey.crystal / 14));
  const alloyN = Math.max(1, Math.round(survey.alloy / 14));
  const bioN = Math.max(1, Math.round(survey.bio / 13));
  for (let i = 0; i < crystalN; i++) plan.push('crystal');
  for (let i = 0; i < alloyN; i++) plan.push('alloy');
  for (let i = 0; i < bioN; i++) plan.push('bio');
  if (survey.core) plan.push('core');
  plan.forEach((kind) => {
    const mesh = buildNodeMesh(kind, rng);
    const x = (rng() - 0.5) * 280, z = (rng() - 0.5) * 280;
    mesh.position.set(x, terrainHeight(noise, x, z), z);
    scene.add(mesh);
    const baseAmount = kind === 'core' ? 1 : 8 + Math.floor(rng() * 9);
    nodes.push({
      mesh, pos: mesh.position, kind, resource: NODE_KINDS[kind].resource,
      label: NODE_KINDS[kind].label, amount: baseAmount,
      harvested: false, progress: 0, phase: rng() * 9,
    });
  });
  return nodes;
}

export function nearestNode(nodes, walkerPos, maxDist) {
  let best = null, bestD = maxDist;
  for (const n of nodes) {
    if (n.harvested) continue;
    const d = n.pos.distanceTo(walkerPos);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

export function updateNodes(nodes, t) {
  for (const n of nodes) {
    if (n.harvested) continue;
    n.mesh.rotation.y = t * 0.4 + n.phase;
    const s = 1 + Math.sin(t * 2.4 + n.phase) * 0.05;
    n.mesh.scale.setScalar(s);
  }
}
