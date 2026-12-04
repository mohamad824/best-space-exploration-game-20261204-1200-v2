// Galaxy mode: orbit camera, star picking, route card, jumping.
import * as THREE from 'three';
import { input, keyPressed } from './input.js';
import { pickStar, updateGalaxyScene } from './galaxy-scene.js';
import { planRoute, routeCardLines } from './route-planner.js';
import { starPosition } from './galaxy-gen.js';
import { enterSystem } from './state.js';
import { spendSols, starLostToStorm } from './storm-clock.js';
import { logEvent, showBanner } from './discovery-log.js';
import { sfxJump, sfxWarning } from './audio-synth.js';
import { clamp } from './rng.js';

export function newGalaxyCam() {
  return { yaw: 0.6, pitch: 0.85, dist: 1500, idle: 0 };
}

export function updateGalaxyCam(cam, dt) {
  if (input.dragging) {
    cam.yaw -= input.dragDX * 0.005;
    cam.pitch = clamp(cam.pitch + input.dragDY * 0.004, 0.15, 1.45);
    cam.idle = 0;
  } else {
    cam.idle += dt;
    if (cam.idle > 3) cam.yaw += dt * 0.03;
  }
  if (input.wheel) cam.dist = clamp(cam.dist * (1 + input.wheel * 0.12), 380, 2600);
}

export function applyGalaxyCam(camera, cam, focus) {
  const cx = focus.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist;
  const cz = focus.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist;
  const cy = focus.y + Math.sin(cam.pitch) * cam.dist;
  camera.position.set(cx, cy, cz);
  camera.lookAt(focus.x, focus.y, focus.z);
}

export function updateGalaxyMode(ctx, dt) {
  const { state, camera, galaxyGroup, galaxyCam } = ctx;
  updateGalaxyCam(galaxyCam, dt);
  const focus = new THREE.Vector3(0, 0, 0);
  applyGalaxyCam(camera, galaxyCam, focus);
  updateGalaxyScene(galaxyGroup, state, state.time);

  if (input.mouseClicked && !input.draggingMoved) {
    const ndcX = (input.mouseX / window.innerWidth) * 2 - 1;
    const ndcY = -(input.mouseY / window.innerHeight) * 2 + 1;
    const picked = pickStar(state, camera, ndcX, ndcY, 26);
    if (picked >= 0 && picked !== state.currentStar) {
      state.selectedStar = picked;
      state.route = planRoute(state, picked);
      state.card = { title: state.route.info.name, lines: routeCardLines(state.route, state) };
      if (state.route.info.coreSignal) {
        showBanner(state, 'TECH CORE SIGNAL DETECTED', state.route.info.name + ' — ' + state.route.info.zone);
      }
    }
  }
  if (keyPressed('enter') && state.route) tryJump(ctx);
  if (keyPressed('b')) ctx.openShipyard();
}

export function tryJump(ctx) {
  const { state } = ctx;
  const route = state.route;
  if (!route) return;
  if (!route.canJump) { sfxWarning(); return; }
  if (starLostToStorm(state, route.targetIndex)) {
    logEvent(state, 'That system is <b>behind the storm wall</b>. Gone.');
    sfxWarning();
    return;
  }
  state.meters.fuel -= route.fuelCost;
  state.stats.jumps += 1;
  sfxJump();
  const stormHit = spendSols(state, route.solsCost);
  enterSystem(state, route.targetIndex);
  ctx.enterSystemMode();
  logEvent(state, 'Jumped to <b>' + state.currentInfo.name + '</b> (' + state.currentInfo.zone + '). Threat: ' + route.threatText + '.');
  if (route.targetIndex === state.beaconStar) {
    ctx.winGame();
    return;
  }
  if (stormHit) ctx.loseGame('The storm wall closed over the Emberstar with ' + state.solsLeft + ' sols to spare — none.');
}

export function galaxyMarkers(ctx, project) {
  const { state } = ctx;
  const markers = [];
  const shipPos = starPosition(state.galaxy, state.currentStar, new THREE.Vector3());
  const sp = project(shipPos);
  if (sp) markers.push({ text: '◆ EMBERSTAR · ' + state.currentInfo.name, x: sp.x, y: sp.y });
  const beaconPos = starPosition(state.galaxy, state.beaconStar, new THREE.Vector3());
  const bp = project(beaconPos);
  if (bp) markers.push({ text: '✦ EXTRACTION BEACON', x: bp.x, y: bp.y });
  if (state.selectedStar >= 0 && state.route) {
    const tp = project(starPosition(state.galaxy, state.selectedStar, new THREE.Vector3()));
    if (tp) markers.push({ text: state.route.info.name + ' · ' + state.route.distance + ' ly', x: tp.x, y: tp.y });
  }
  return markers;
}
