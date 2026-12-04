// Galaxy 3D scene: star points, zone rings, storm wall, route, markers.
import * as THREE from 'three';
import { starPointTexture, glowSpriteTexture } from './planet-textures.js';
import { starPosition } from './galaxy-gen.js';

export function buildGalaxyScene(state) {
  const group = new THREE.Group();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(state.galaxy.positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(state.galaxy.colors, 3));
  const mat = new THREE.PointsMaterial({
    size: 5.2, map: starPointTexture(), vertexColors: true,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  group.add(points);

  const coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowSpriteTexture('rgba(255,244,214,1)', 'rgba(255,190,110,0.5)'),
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  }));
  coreGlow.scale.set(420, 420, 1);
  group.add(coreGlow);

  for (const [radius, color] of [[180, 0xffd166], [420, 0x7df0e8], [700, 0x8fa8ff]]) {
    const ringGeo = new THREE.RingGeometry(radius - 1.6, radius + 1.6, 128);
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false,
    }));
    ring.rotation.x = -Math.PI / 2;
    group.add(ring);
  }

  // Nebula sprites for depth.
  const nebulaTex = glowSpriteTexture('rgba(140,110,255,0.5)', 'rgba(60,40,140,0.25)');
  const nebulaTex2 = glowSpriteTexture('rgba(80,220,220,0.4)', 'rgba(20,80,110,0.2)');
  for (let i = 0; i < 14; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: i % 2 ? nebulaTex : nebulaTex2, transparent: true, depthWrite: false, opacity: 0.5,
    }));
    const a = i * 2.39, r = 260 + (i * 67) % 640;
    s.position.set(Math.cos(a) * r, -30 - (i % 4) * 16, Math.sin(a) * r);
    const sc = 260 + (i % 5) * 70;
    s.scale.set(sc, sc * 0.6, 1);
    group.add(s);
  }

  // Storm wall: translucent red cylinder segment sweeping inward.
  const stormGeo = new THREE.CylinderGeometry(1, 1, 190, 96, 1, true);
  const storm = new THREE.Mesh(stormGeo, new THREE.MeshBasicMaterial({
    color: 0xff2a18, transparent: true, opacity: 0.16, side: THREE.DoubleSide,
    depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  storm.name = 'stormWall';
  group.add(storm);
  const stormRim = new THREE.Mesh(new THREE.RingGeometry(0.985, 1.015, 96), new THREE.MeshBasicMaterial({
    color: 0xff5a3c, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false,
  }));
  stormRim.rotation.x = -Math.PI / 2;
  stormRim.name = 'stormRim';
  group.add(stormRim);

  // Route line (dashed) + target ring.
  const routeGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const routeLine = new THREE.Line(routeGeo, new THREE.LineDashedMaterial({
    color: 0xffc98a, dashSize: 16, gapSize: 9, linewidth: 2, transparent: true, opacity: 0.95,
  }));
  routeLine.name = 'routeLine';
  routeLine.visible = false;
  group.add(routeLine);

  const shipMarker = new THREE.Mesh(
    new THREE.ConeGeometry(7, 20, 6),
    new THREE.MeshBasicMaterial({ color: 0xffd166 })
  );
  shipMarker.name = 'shipMarker';
  group.add(shipMarker);
  const shipGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowSpriteTexture('rgba(255,220,160,1)', 'rgba(255,150,60,0.6)'),
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  }));
  shipGlow.scale.set(70, 70, 1);
  shipGlow.name = 'shipGlow';
  group.add(shipGlow);

  const beaconGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowSpriteTexture('rgba(180,255,220,1)', 'rgba(60,220,160,0.55)'),
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  }));
  beaconGlow.scale.set(90, 90, 1);
  beaconGlow.name = 'beaconGlow';
  group.add(beaconGlow);
  const beaconRing = new THREE.Mesh(new THREE.RingGeometry(16, 20, 48), new THREE.MeshBasicMaterial({
    color: 0x6affc8, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false,
  }));
  beaconRing.rotation.x = -Math.PI / 2;
  beaconRing.name = 'beaconRing';
  group.add(beaconRing);

  group.userData = { points, storm, stormRim, routeLine, shipMarker, shipGlow, beaconGlow, beaconRing };
  return group;
}

const tmpV = new THREE.Vector3();
export function updateGalaxyScene(group, state, t) {
  const u = group.userData;
  u.storm.scale.set(state.stormRadius, 1, state.stormRadius);
  u.stormRim.scale.set(state.stormRadius, state.stormRadius, 1);
  u.storm.material.opacity = 0.12 + 0.05 * Math.sin(t * 2.2);
  starPosition(state.galaxy, state.currentStar, tmpV);
  u.shipMarker.position.copy(tmpV);
  u.shipMarker.position.y += 14 + Math.sin(t * 2) * 2;
  u.shipMarker.rotation.x = Math.PI;
  u.shipGlow.position.copy(tmpV);
  starPosition(state.galaxy, state.beaconStar, tmpV);
  u.beaconGlow.position.copy(tmpV);
  const pulse = 1 + 0.18 * Math.sin(t * 3);
  u.beaconGlow.scale.set(90 * pulse, 90 * pulse, 1);
  u.beaconRing.position.copy(tmpV);
  u.beaconRing.scale.setScalar(1 + 0.3 * ((t * 0.7) % 1));
  u.beaconRing.material.opacity = 0.85 * (1 - ((t * 0.7) % 1));
  if (state.route && state.selectedStar >= 0) {
    const a = starPosition(state.galaxy, state.currentStar, new THREE.Vector3());
    const b = starPosition(state.galaxy, state.selectedStar, new THREE.Vector3());
    u.routeLine.geometry.setFromPoints([a, b]);
    u.routeLine.computeLineDistances();
    u.routeLine.visible = true;
  } else {
    u.routeLine.visible = false;
  }
}

// Screen-space nearest-star picking: project candidate stars near the click.
export function pickStar(state, camera, ndcX, ndcY, maxDistPx) {
  const v = new THREE.Vector3();
  let best = -1, bestD = maxDistPx;
  const w = window.innerWidth, h = window.innerHeight;
  for (let i = 0; i < state.galaxy.count; i++) {
    v.set(state.galaxy.positions[i * 3], state.galaxy.positions[i * 3 + 1], state.galaxy.positions[i * 3 + 2]);
    v.project(camera);
    if (v.z > 1) continue;
    const sx = (v.x * 0.5 + 0.5) * w, sy = (-v.y * 0.5 + 0.5) * h;
    const cx = (ndcX * 0.5 + 0.5) * w, cy = (-ndcY * 0.5 + 0.5) * h;
    const d = Math.hypot(sx - cx, sy - cy);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}
