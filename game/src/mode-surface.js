// Surface mode: survival walking, harvesting, creature combat, pylons.
import * as THREE from 'three';
import { input, keyDown, keyPressed, thrustVector } from './input.js';
import { buildSurfaceScene, terrainHeight, BIOMES } from './surface-scene.js';
import { buildWalkerMesh, newWalkerState, updateWalker, walkerCameraPos } from './surface-walk.js';
import { buildShipMesh } from './ship-build.js';
import { spawnCreatures, updateCreatures } from './creatures-3d.js';
import { spawnGatherNodes, nearestNode, updateNodes } from './gather-nodes.js';
import { newCombat, playerFire, updateBolts, resolveBoltHits, lootForKill } from './combat.js';
import { hurtWalker, regenMeters, useMedGel } from './survival-meters.js';
import { oxygenDrainRate, gainXp, gatherBonus } from './character-rpg.js';
import { gainResource, resourceName } from './resources.js';
import { logEvent, discovery, narrate, showBanner } from './discovery-log.js';
import { spawnBurst } from './particles-3d.js';
import { addPopup, projectToScreen } from './hud-dom.js';
import { makeRng, hashSeed, clamp } from './rng.js';
import { sfxGather, sfxWarning } from './audio-synth.js';

export function createSurfaceRuntime(ctx, planet) {
  const { state, scene } = ctx;
  if (ctx.surfaceGroup) scene.remove(ctx.surfaceGroup);
  const group = buildSurfaceScene(state, planet);
  scene.add(group);
  ctx.surfaceGroup = group;
  const noise = group.userData.noise;
  const biome = group.userData.biome;
  scene.background = new THREE.Color(biome.sky);
  scene.fog = new THREE.Fog(biome.fog, 40, 230);
  const sun = new THREE.DirectionalLight(0xffe0b8, 2.6);
  sun.position.set(120, 140, -80);
  group.add(sun);
  group.add(new THREE.AmbientLight(0x55607c, 0.55));

  const ship = buildShipMesh();
  ship.scale.setScalar(1.6);
  ship.position.set(0, terrainHeight(noise, 0, 0) + 1.6, 0);
  ship.rotation.y = 0.7;
  group.add(ship);

  const walkerMesh = buildWalkerMesh();
  group.add(walkerMesh);

  const survey = planet.survey;
  const creatures = spawnCreatures(state, group, planet, survey.enemyLevel, noise);
  const nodes = spawnGatherNodes(state, group, planet, survey, noise);

  const beamGeo = new THREE.CylinderGeometry(0.16, 0.3, 1, 6);
  const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xffe9b0, transparent: true, opacity: 0.85 }));
  beam.visible = false;
  group.add(beam);

  logEvent(state, 'Landed on <b>' + planet.name + '</b> — ' + biome.name + '. Oxygen is draining. Gather, fight, survive.');
  return {
    group, ship, walkerMesh, creatures, nodes, noise, planet,
    walker: newWalkerState(), combat: newCombat(), beam,
    pylons: [], harvestNode: null, aimDir: new THREE.Vector3(0, 0, -1),
  };
}

export function updateSurfaceMode(ctx, dt) {
  const { state, camera } = ctx;
  const rt = ctx.surfaceRt;
  regenMeters(state, dt, true);

  // Oxygen pressure.
  state.meters.oxygen = clamp(state.meters.oxygen - oxygenDrainRate(state) * dt * 2.2, 0, state.meters.oxygenMax);
  if (state.meters.oxygen <= 0) {
    const dead = hurtWalker(state, 4.5 * dt * 2);
    if (dead) { ctx.loseGame('The suit ran dry on ' + rt.planet.name + '. The Verge keeps its harvest.'); return; }
  } else if (state.meters.oxygen < 25 && Math.random() < dt * 0.5) sfxWarning();

  if (input.dragging) {
    rt.walker.camYaw -= input.dragDX * 0.006;
    rt.walker.camPitch = clamp(rt.walker.camPitch + input.dragDY * 0.004, 0.12, 1.1);
  }
  const move = thrustVector();
  const sprinting = keyDown('shift');
  updateWalker(rt.walker, move, dt, rt.noise, sprinting, state);
  rt.walkerMesh.position.copy(rt.walker.pos);
  rt.walkerMesh.rotation.y = rt.walker.heading;

  const camPos = walkerCameraPos(rt.walker, new THREE.Vector3());
  camera.position.lerp(camPos, Math.min(1, dt * 5));
  camera.lookAt(rt.walker.pos.x, rt.walker.pos.y + 2.2, rt.walker.pos.z);

  // Aim + fire.
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2((input.mouseX / window.innerWidth) * 2 - 1, -(input.mouseY / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const aimPoint = ray.ray.at(60, new THREE.Vector3());
  rt.aimDir = aimPoint.sub(rt.walker.pos).normalize();
  if (input.mouseDown || keyDown(' ')) {
    const from = rt.walker.pos.clone().add(new THREE.Vector3(0, 1.4, 0));
    playerFire(rt.combat, rt.group, state, from, rt.walker.heading, rt.aimDir);
  }

  // Creatures.
  const creatureEvents = updateCreatures(state, rt.creatures, rt.combat, rt.group, rt.walker.pos, rt.noise, dt, rt.pylons);
  for (const ev of creatureEvents) {
    if (ev.type === 'ram' || ev.type === 'bite') {
      const dead = hurtWalker(state, ev.damage);
      const sp = projectToScreen(camera, rt.walker.pos.clone().add(new THREE.Vector3(0, 3, 0)));
      if (sp) addPopup('-' + Math.round(ev.damage) + ' HP', sp.x, sp.y, 'dmg');
      logEvent(state, '<b>' + ev.creature.name + '</b> hit you for ' + Math.round(ev.damage) + '.');
      if (dead) { ctx.loseGame(ev.creature.name + ' ended the expedition on ' + rt.planet.name + '.'); return; }
    }
  }

  // Bolts vs creatures and walker.
  updateBolts(rt.combat, dt, rt.group);
  const walkerTarget = { pos: rt.walker.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), radius: 1.1, hp: 9999, alive: true, isPlayer: true, kind: 'walker' };
  const hits = resolveBoltHits(rt.combat, [...rt.creatures, walkerTarget], rt.group);
  for (const hit of hits) {
    const sp = projectToScreen(camera, hit.pos);
    if (hit.target.isPlayer) {
      const dead = hurtWalker(state, hit.damage);
      if (sp) addPopup('-' + hit.damage + ' HP', sp.x, sp.y, 'dmg');
      if (dead) { ctx.loseGame('Acid and claws on ' + rt.planet.name + ' were too much.'); return; }
    } else {
      if (sp) addPopup(String(hit.damage), sp.x, sp.y, 'dmg');
      if (hit.killed) onCreatureKilled(ctx, hit.target);
    }
  }

  // Harvesting.
  updateNodes(rt.nodes, state.time);
  const node = nearestNode(rt.nodes, rt.walker.pos, 7);
  if (node && keyDown('e')) {
    rt.harvestNode = node;
    node.progress += dt * 0.55;
    rt.beam.visible = true;
    const from = rt.walker.pos.clone().add(new THREE.Vector3(0, 1.3, 0));
    const to = node.pos.clone().add(new THREE.Vector3(0, 1.2, 0));
    const mid = from.clone().add(to).multiplyScalar(0.5);
    rt.beam.position.copy(mid);
    rt.beam.scale.y = from.distanceTo(to);
    rt.beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
    spawnBurst(node.pos.clone().add(new THREE.Vector3(0, 1, 0)), 0xffe9b0, 1, 4, 0.4);
    if (node.progress >= 1) {
      node.harvested = true;
      node.mesh.visible = false;
      rt.beam.visible = false;
      const amount = Math.round(node.amount * gatherBonus(state));
      const gained = gainResource(state, node.resource, amount);
      sfxGather();
      const sp = projectToScreen(camera, node.pos.clone().add(new THREE.Vector3(0, 3, 0)));
      if (sp) addPopup('+' + gained + ' ' + resourceName(node.resource), sp.x, sp.y);
      discovery(state, node.label + ' harvested', narrate(state, node.resource) + ' +' + gained + ' ' + resourceName(node.resource) + '.', 8);
      if (node.resource === 'core') showBanner(state, 'TECH CORE RECOVERED', 'The Star Drive is within reach');
      if (gainXp(state, 8, 'gather')) ctx.onLevelUp();
    }
  } else {
    rt.beam.visible = false;
    if (rt.harvestNode) rt.harvestNode.progress = Math.max(0, rt.harvestNode.progress - dt);
    rt.harvestNode = null;
  }

  // Scan creature (F).
  if (keyPressed('f')) {
    let best = null, bestD = 30;
    for (const c of rt.creatures) {
      if (!c.alive) continue;
      const d = c.pos.distanceTo(rt.walker.pos);
      if (d < bestD) { bestD = d; best = c; }
    }
    if (best) {
      best.scanned = true;
      state.card = {
        title: best.name,
        lines: [['Species', best.kind], ['Level', String(best.level)], ['Health', Math.ceil(best.hp) + '/' + best.hpMax], ['Notes', best.def.note]],
      };
      discovery(state, 'Creature logged: ' + best.name, narrate(state, 'creature'), 6);
      if (gainXp(state, 6, 'scan')) ctx.onLevelUp();
    }
  }

  // Deploy pylon (Q).
  if (keyPressed('q') && state.pylons > 0) {
    state.pylons -= 1;
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.7, 3.4, 8),
      new THREE.MeshStandardMaterial({ color: 0x7cc4ff, emissive: 0x14304c, roughness: 0.4 })
    );
    const pos = rt.walker.pos.clone().add(new THREE.Vector3(Math.sin(rt.walker.heading) * 4, 0, Math.cos(rt.walker.heading) * 4));
    pos.y = terrainHeight(rt.noise, pos.x, pos.z);
    mesh.position.copy(pos).y += 1.7;
    rt.group.add(mesh);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(9, 18, 12),
      new THREE.MeshBasicMaterial({ color: 0x7cc4ff, transparent: true, opacity: 0.13, depthWrite: false })
    );
    dome.position.copy(pos);
    rt.group.add(dome);
    rt.pylons.push({ mesh, dome, pos });
    logEvent(state, 'Shield pylon deployed. Spitters cannot shoot through it.');
  }

  if (keyPressed('1') && useMedGel(state)) logEvent(state, 'Med-gel applied. Health restored.');
  if (keyPressed('r')) {
    if (rt.walker.pos.distanceTo(rt.ship.position) < 14) ctx.liftOff();
    else logEvent(state, 'Return to the Emberstar to lift off (R).');
  }
  if (keyPressed('b')) ctx.openShipyard();
}

function onCreatureKilled(ctx, creature) {
  const { state, camera } = ctx;
  state.stats.kills += 1;
  const rng = makeRng(hashSeed(state.seed, 'cloot', state.stats.kills));
  const loot = lootForKill(creature.kind === 'apex' ? 'apex' : 'creature', creature.level, rng);
  let text = '';
  for (const [id, amt] of loot) {
    const gained = gainResource(state, id, amt);
    text += ' +' + gained + ' ' + resourceName(id);
  }
  discovery(state, creature.name + ' slain', narrate(state, 'kill') + text + '.', 12);
  if (creature.kind === 'apex') showBanner(state, 'APEX SLAIN', creature.name + ' carried a Tech Core');
  if (gainXp(state, 12 + creature.level * 4, 'kill')) ctx.onLevelUp();
  const sp = projectToScreen(camera, creature.pos.clone().add(new THREE.Vector3(0, 3, 0)));
  if (sp) addPopup('SLAIN' + text, sp.x, sp.y);
  creature.mesh.visible = false;
}

export function surfaceMarkers(ctx, project) {
  const rt = ctx.surfaceRt;
  const markers = [];
  const shipSp = project(rt.ship.position.clone().add(new THREE.Vector3(0, 6, 0)));
  if (shipSp) markers.push({ text: 'EMBERSTAR — R to lift off', x: shipSp.x, y: shipSp.y });
  for (const c of rt.creatures) {
    if (!c.alive) continue;
    if (c.pos.distanceTo(rt.walker.pos) > 70) continue;
    const sp = project(c.pos.clone().add(new THREE.Vector3(0, 3.4 * c.def.scale, 0)));
    if (sp) markers.push({ text: c.name + ' · HP ' + Math.max(0, Math.ceil(c.hp)) + '/' + c.hpMax, x: sp.x, y: sp.y });
  }
  const node = nearestNode(rt.nodes, rt.walker.pos, 40);
  if (node) {
    const sp = project(node.pos.clone().add(new THREE.Vector3(0, 3.4, 0)));
    if (sp) markers.push({ text: node.label + ' — hold E', x: sp.x, y: sp.y });
  }
  return markers;
}
