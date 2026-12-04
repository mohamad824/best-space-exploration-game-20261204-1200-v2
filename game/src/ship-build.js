// The Emberstar herself: arrow hull, twin fins, canopy, glowing drive.
// One builder reused in space, on surfaces, and in the shipyard.
import * as THREE from 'three';
import { glowSpriteTexture } from './planet-textures.js';

export function buildShipMesh() {
  const ship = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xc96a34, roughness: 0.45, metalness: 0.55, emissive: 0x301505 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x2c2f3a, roughness: 0.6, metalness: 0.4 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.35, metalness: 0.7, emissive: 0x553a08 });

  const hull = new THREE.Mesh(new THREE.ConeGeometry(1.15, 4.6, 8), hullMat);
  hull.rotation.x = Math.PI / 2;
  hull.position.z = 0.6;
  ship.add(hull);

  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 2.6), darkMat);
  spine.position.set(0, 0.15, -1.2);
  ship.add(spine);

  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0x9fe8ff, roughness: 0.12, metalness: 0.2, emissive: 0x2a6a82 })
  );
  canopy.scale.set(1, 0.62, 1.5);
  canopy.position.set(0, 0.55, 0.7);
  ship.add(canopy);

  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.5, 1.7), hullMat);
    fin.position.set(side * 1.05, 0.35, -1.9);
    fin.rotation.z = side * 0.5;
    ship.add(fin);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.1, 1.1), darkMat);
    wing.position.set(side * 1.25, -0.1, -1.5);
    wing.rotation.z = side * -0.18;
    ship.add(wing);
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 1.6, 8), trimMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(side * 0.75, -0.25, -1.8);
    ship.add(pod);
  }

  const drive = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.8, 0.7, 10), darkMat);
  drive.rotation.x = Math.PI / 2;
  drive.position.z = -2.5;
  ship.add(drive);

  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowSpriteTexture('rgba(255,230,180,1)', 'rgba(255,140,50,0.55)'),
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  }));
  glow.scale.set(3.2, 3.2, 1);
  glow.position.z = -3.1;
  ship.add(glow);

  const light = new THREE.PointLight(0xff9a4d, 60, 60, 1.8);
  light.position.set(0, 0.5, -2.6);
  ship.add(light);

  ship.userData.glow = glow;
  ship.userData.light = light;
  ship.userData.driveTip = new THREE.Vector3(0, 0, -3.2);
  return ship;
}

export function setShipThrust(ship, level) {
  const glow = ship.userData.glow;
  const s = 2.2 + level * 3.4;
  glow.scale.set(s, s, 1);
  ship.userData.light.intensity = 25 + level * 90;
}

// A compact pirate drone: spiked core with a red eye.
export function buildDroneMesh() {
  const drone = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x4a2028, roughness: 0.5, metalness: 0.6 });
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 0), bodyMat);
  drone.add(body);
  const eye = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xff3b30 })
  );
  eye.position.set(0, 0.15, 0.95);
  drone.add(eye);
  for (let i = 0; i < 4; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.3, 5), bodyMat);
    const a = (i / 4) * Math.PI * 2;
    spike.position.set(Math.cos(a) * 1.2, 0, Math.sin(a) * 1.2);
    spike.rotation.z = -Math.cos(a) * Math.PI / 2;
    spike.rotation.x = Math.sin(a) * Math.PI / 2;
    drone.add(spike);
  }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowSpriteTexture('rgba(255,120,90,0.9)', 'rgba(255,50,30,0.4)'),
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  }));
  glow.scale.set(3.4, 3.4, 1);
  drone.add(glow);
  return drone;
}
