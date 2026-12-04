// EMBERSTAR 3D: Survival Protocol — boot, mode router, main loop.
import * as THREE from 'three';
import { createGame } from './state.js';
import { buildGalaxyScene, updateGalaxyScene } from './galaxy-scene.js';
import { buildShipMesh } from './ship-build.js';
import { initParticles, updateParticles } from './particles-3d.js';
import { initInput, endFrame, keyPressed } from './input.js';
import { initAudio, sfxLevelUp, sfxBuild, sfxDiscovery } from './audio-synth.js';
import { renderHud, renderHelp, renderPopups, addMarker, clearMarkers, projectToScreen } from './hud-dom.js';
import { renderShipyard, hideShipyard } from './shipyard-ui.js';
import { showTitle, showVictory, showDefeat, hideOverlay } from './screens.js';
import { newGalaxyCam, updateGalaxyMode, applyGalaxyCam, galaxyMarkers } from './mode-galaxy.js';
import { createSystemRuntime, updateSystemMode, systemMarkers } from './mode-system.js';
import { createSurfaceRuntime, updateSurfaceMode, surfaceMarkers } from './mode-surface.js';
import { repairSystem, buildModule } from './ship-systems.js';
import { craft } from './crafting.js';
import { spendSkill, gainXp } from './character-rpg.js';
import { refreshQuests } from './quests.js';
import { tickStorm } from './storm-clock.js';
import { logEvent, showBanner, narrate } from './discovery-log.js';
import { applyStaging, stageTick } from './shots-staging.js';

const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '12345', 10);
const shot = params.get('shot');
const state = createGame(seed);

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05070f);
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 8000);
camera.position.set(0, 900, 1500);

const galaxyGroup = buildGalaxyScene(state);
scene.add(galaxyGroup);
initParticles(scene);

// Shipyard backdrop: the Emberstar turning inside a hangar ring.
const shipyardGroup = new THREE.Group();
const shipyardShip = buildShipMesh();
shipyardShip.scale.setScalar(1.5);
shipyardGroup.add(shipyardShip);
const hangarRing = new THREE.Mesh(
  new THREE.TorusGeometry(10, 0.35, 10, 48),
  new THREE.MeshStandardMaterial({ color: 0x2ec5c5, emissive: 0x0d4a4a, roughness: 0.4 })
);
hangarRing.rotation.x = Math.PI / 2.3;
shipyardGroup.add(hangarRing);
const hangarRing2 = hangarRing.clone();
hangarRing2.scale.setScalar(1.25);
hangarRing2.rotation.x = Math.PI / 1.8;
shipyardGroup.add(hangarRing2);
shipyardGroup.add(new THREE.AmbientLight(0x66779c, 1.1));
const yardLight = new THREE.DirectionalLight(0xffe0b8, 2.4);
yardLight.position.set(14, 20, 10);
shipyardGroup.add(yardLight);
shipyardGroup.visible = false;
scene.add(shipyardGroup);

const ctx = {
  state, scene, camera, renderer, galaxyGroup,
  galaxyCam: newGalaxyCam(),
  systemGroup: null, surfaceGroup: null,
  systemRt: null, surfaceRt: null,
  shipyardShip, stageData: null,
};

function setGroupVisibility() {
  galaxyGroup.visible = ['galaxy', 'title', 'victory', 'defeat'].includes(state.mode);
  if (ctx.systemGroup) ctx.systemGroup.visible = state.mode === 'system';
  if (ctx.surfaceGroup) ctx.surfaceGroup.visible = state.mode === 'surface';
  shipyardGroup.visible = state.mode === 'shipyard';
  if (state.mode !== 'surface') { scene.fog = null; scene.background = new THREE.Color(0x05070f); }
}

ctx.enterGalaxyMode = () => { state.mode = 'galaxy'; state.card = null; setGroupVisibility(); };
ctx.enterSystemMode = () => {
  ctx.systemRt = createSystemRuntime(ctx);
  state.mode = 'system';
  setGroupVisibility();
};
ctx.landOnPlanet = (planet) => {
  ctx.surfaceRt = createSurfaceRuntime(ctx, planet);
  state.mode = 'surface';
  setGroupVisibility();
};
ctx.liftOff = () => {
  state.mode = 'system';
  logEvent(state, 'Lifted off from <b>' + ctx.surfaceRt.planet.name + '</b>. The Emberstar climbs back to orbit.');
  setGroupVisibility();
};
ctx.openShipyard = () => {
  if (state.mode === 'shipyard') return;
  state.prevMode = state.mode;
  state.mode = 'shipyard';
  document.body.classList.add('shipyard-open');
  renderShipyard(state, ctx.shipyardHandlers);
  setGroupVisibility();
};
ctx.closeShipyard = () => {
  hideShipyard();
  document.body.classList.remove('shipyard-open');
  state.mode = state.prevMode || 'galaxy';
  setGroupVisibility();
};
ctx.winGame = () => {
  state.mode = 'victory';
  state.quests[state.quests.length - 1].done = true;
  showVictory(state, restart);
  setGroupVisibility();
};
ctx.loseGame = (reason) => {
  if (state.mode === 'defeat' || state.mode === 'victory') return;
  state.defeatReason = reason;
  state.mode = 'defeat';
  showDefeat(state, restart);
  setGroupVisibility();
};
ctx.onLevelUp = () => {
  showBanner(state, 'LEVEL ' + state.character.level, narrate(state, 'levelup') + ' Skill point earned (B).');
  sfxLevelUp();
  logEvent(state, 'Level up: <b>Level ' + state.character.level + '</b>.');
};

ctx.shipyardHandlers = {
  repair: (id) => {
    const res = repairSystem(state, id);
    if (res.ok) {
      logEvent(state, 'Repaired <b>' + id + '</b> to full integrity.');
      sfxBuild();
      if (gainXp(state, 10, 'repair')) ctx.onLevelUp();
    }
    renderShipyard(state, ctx.shipyardHandlers);
    checkQuests();
  },
  build: (id) => {
    const res = buildModule(state, id);
    if (res.ok) {
      showBanner(state, res.def.name.toUpperCase() + ' BUILT', res.def.effect);
      sfxBuild(); sfxDiscovery();
      logEvent(state, 'Built <b>' + res.def.name + '</b>. ' + res.def.effect + '.');
      if (gainXp(state, 25, 'build')) ctx.onLevelUp();
    }
    renderShipyard(state, ctx.shipyardHandlers);
    checkQuests();
  },
  craft: (id) => {
    const res = craft(state, id);
    if (res.ok) { logEvent(state, 'Crafted <b>' + res.recipe.name + '</b>.'); sfxBuild(); }
    renderShipyard(state, ctx.shipyardHandlers);
  },
  skill: (id) => {
    if (spendSkill(state, id)) logEvent(state, 'Skill trained: <b>' + id + '</b>.');
    renderShipyard(state, ctx.shipyardHandlers);
  },
  close: () => ctx.closeShipyard(),
  restart: () => restart(),
};

function checkQuests() {
  const completed = refreshQuests(state);
  for (const q of completed) {
    showBanner(state, 'QUEST COMPLETE', q.text);
    logEvent(state, 'Quest complete: <b>' + q.text + '</b>.');
    if (gainXp(state, 20, 'quest')) ctx.onLevelUp();
  }
}

function restart() {
  location.search = '?seed=' + seed;
}

initInput(() => initAudio());
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

logEvent(state, 'The Emberstar is down in the Outer Verge. <b>30 sols</b> until the storm takes the rim.');
logEvent(state, 'First task: <b>gather 20 Alloy</b>. Scan a planet (F), land (L), harvest (E).');

if (shot) {
  hideOverlay();
  applyStaging(ctx, shot);
  setGroupVisibility();
} else {
  showTitle(state, () => {
    hideOverlay();
    initAudio();
    state.mode = 'galaxy';
    setGroupVisibility();
  });
  setGroupVisibility();
}

let last = performance.now();
let hudTimer = 0, questTimer = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  if (state.bannerTimer > 0) state.bannerTimer -= dt;

  if (shot) {
    if (shot === 'cover') {
      applyGalaxyCam(camera, ctx.galaxyCam, new THREE.Vector3(0, 0, 0));
      updateGalaxyScene(galaxyGroup, state, state.time);
    }
    if (shot === 'shipyard') {
      const a = state.time * 0.12;
      camera.position.set(Math.sin(a) * 17 + 7, 6.5, Math.cos(a) * 17);
      camera.lookAt(7, 0.5, 0);
    }
    stageTick(ctx, shot);
  } else if (state.mode === 'title' || state.mode === 'victory' || state.mode === 'defeat') {
    ctx.galaxyCam.yaw += dt * 0.02;
    applyGalaxyCam(camera, ctx.galaxyCam, new THREE.Vector3(0, 0, 0));
    updateGalaxyScene(galaxyGroup, state, state.time);
  } else if (state.mode === 'galaxy') {
    updateGalaxyMode(ctx, dt);
  } else if (state.mode === 'system') {
    updateSystemMode(ctx, dt);
  } else if (state.mode === 'surface') {
    updateSurfaceMode(ctx, dt);
  } else if (state.mode === 'shipyard') {
    shipyardShip.rotation.y += dt * 0.35;
    hangarRing.rotation.z += dt * 0.12;
    const a = state.time * 0.1;
    camera.position.set(Math.sin(a) * 17 + 7, 6.5, Math.cos(a) * 17);
    camera.lookAt(7, 0.5, 0);
    if (keyPressed('b') || keyPressed('escape')) ctx.closeShipyard();
  }

  if (!shot && ['galaxy', 'system', 'surface'].includes(state.mode)) {
    if (tickStorm(state, dt)) {
      logEvent(state, 'A sol passes. <b>' + state.solsLeft + ' sols</b> to the storm wall.');
      if (state.solsLeft <= 0) ctx.loseGame('The storm wall swallowed the Emberstar whole.');
    }
    questTimer -= dt;
    if (questTimer <= 0) { questTimer = 0.5; checkQuests(); }
  }

  updateParticles(dt);

  clearMarkers();
  const project = (v) => projectToScreen(camera, v);
  let markers = [];
  if (state.mode === 'galaxy') markers = galaxyMarkers(ctx, project);
  else if (state.mode === 'system' && ctx.systemRt) markers = systemMarkers(ctx, project);
  else if (state.mode === 'surface' && ctx.surfaceRt) markers = surfaceMarkers(ctx, project);
  for (const m of markers) addMarker(m.text, m.x, m.y);

  hudTimer -= dt;
  if (hudTimer <= 0) { hudTimer = 0.12; renderHud(state); renderHelp(state); }
  renderPopups(dt);
  endFrame();
  renderer.render(scene, camera);
}
requestAnimationFrame(loop);
