// Title, victory, and defeat screens.
import { shipReadiness } from './ship-systems.js';

function fmt(n) { return Math.round(n).toLocaleString('en-US'); }

export function computeGrade(state) {
  const score = state.solsLeft * 3 + state.character.level * 4 + state.stats.kills * 1.5 +
    shipReadiness(state.systems) * 0.4 + state.stats.discoveries;
  if (score >= 150) return 'S';
  if (score >= 105) return 'A';
  if (score >= 65) return 'B';
  return 'C';
}

export function showTitle(state, onStart) {
  const host = document.getElementById('overlay');
  host.innerHTML = '<div class="sheet">' +
    '<h1 class="title-font">EMBERSTAR 3D</h1><h2>Survival Protocol</h2>' +
    '<p>Your survey ship <b>Emberstar</b> crash-landed in the Verge Spiral — engine dead, hull torn, life support failing. A system storm is sweeping inward. You have <b>30 sols</b>.</p>' +
    '<p><b>WIN:</b> gather Fuel Crystal, Alloy, Bio-Matter and Tech Cores; repair and rebuild the ship; forge the <b>Star Drive</b>; reach the <b>Extraction Beacon</b> in the Core.</p>' +
    '<p><b>LOSE:</b> health, hull, or sols reach zero. Pirates and predators hunt the rich systems. Deeper zones pay more — and bite harder.</p>' +
    '<p class="center">Catalog: <b>' + fmt(state.starTotal) + ' stars</b> · <b>' + fmt(state.planetTotal) + ' planets</b> charted</p>' +
    '<p class="center">WASD move · Mouse aim · Click fire · F scan · E harvest · B shipyard · M map</p>' +
    '<div class="center"><button class="act big" id="start-btn">Begin Survival</button></div></div>';
  host.classList.remove('hidden');
  document.getElementById('start-btn').addEventListener('click', onStart);
}

export function showVictory(state, onRestart) {
  const host = document.getElementById('overlay');
  const grade = computeGrade(state);
  state.grade = grade;
  host.innerHTML = '<div class="sheet">' +
    '<h1 class="title-font">EXTRACTION REACHED</h1>' +
    '<div class="grade">' + grade + '</div>' +
    '<p class="center">The Emberstar rides the beacon light out of the storm. The Verge keeps its secrets — you kept your crew.</p>' +
    statsGrid(state) +
    '<div class="center"><button class="act big" id="restart-btn">Fly Again</button></div></div>';
  host.classList.remove('hidden');
  document.getElementById('restart-btn').addEventListener('click', onRestart);
}

export function showDefeat(state, onRestart) {
  const host = document.getElementById('overlay');
  host.innerHTML = '<div class="sheet">' +
    '<h1 class="title-font" style="color:#ff8a6a">SIGNAL LOST</h1>' +
    '<p class="center">' + state.defeatReason + '</p>' +
    '<p class="center">The storm takes another chart. The next captain will read your log and do better.</p>' +
    statsGrid(state) +
    '<div class="center"><button class="act big" id="restart-btn">Try Again</button></div></div>';
  host.classList.remove('hidden');
  document.getElementById('restart-btn').addEventListener('click', onRestart);
}

function statsGrid(state) {
  const s = state.stats;
  return '<div class="stat-grid">' +
    '<span>Sols left: <b>' + state.solsLeft + '</b></span>' +
    '<span>Level: <b>' + state.character.level + '</b></span>' +
    '<span>Kills: <b>' + s.kills + '</b></span>' +
    '<span>Gathered: <b>' + fmt(s.gathers) + '</b></span>' +
    '<span>Discoveries: <b>' + s.discoveries + '</b></span>' +
    '<span>Repairs: <b>' + s.repairs + '</b></span>' +
    '<span>Jumps: <b>' + s.jumps + '</b></span>' +
    '<span>Ship readiness: <b>' + shipReadiness(state.systems) + '%</b></span>' +
    '<span>Star Drive: <b>' + (state.systems.built.stardrive ? 'FORGED' : 'not built') + '</b></span>' +
    '</div>';
}

export function hideOverlay() {
  document.getElementById('overlay').classList.add('hidden');
}
