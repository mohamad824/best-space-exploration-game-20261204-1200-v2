// DOM HUD: meters, resources, level, quest tracker, log, cards, popups.
import { RESOURCE_DEFS } from './resources.js';
import { questTrackerText } from './quests.js';
import { stormWarning } from './storm-clock.js';

const el = (id) => document.getElementById(id);
let popups = [];
let markers = [];

function bar(cls, value, max) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return '<div class="bar ' + cls + '"><div style="width:' + pct.toFixed(1) + '%"></div></div>';
}
function row(label, value) {
  return '<div class="row"><span class="lbl">' + label + '</span><span class="val">' + value + '</span></div>';
}
function fmt(n) { return Math.round(n).toLocaleString('en-US'); }

export function renderHud(state) {
  const m = state.meters, ch = state.character;
  const onSurface = state.mode === 'surface';
  let left = '<div class="panel"><div class="title-font" style="font-size:15px;color:#ffc98a">EMBERSTAR</div>';
  left += row('HEALTH', fmt(m.health) + '/' + fmt(m.healthMax)) + bar('bar-hp', m.health, m.healthMax);
  if (onSurface) {
    left += row('OXYGEN', fmt(m.oxygen) + '/' + fmt(m.oxygenMax)) + bar('bar-o2', m.oxygen, m.oxygenMax);
    left += row('STAMINA', fmt(m.stamina)) + bar('bar-sys', m.stamina, m.staminaMax);
  } else {
    left += row('SHIELD', fmt(m.shield) + '/' + fmt(m.shieldMax)) + bar('bar-sh', m.shield, m.shieldMax);
    left += row('HULL', fmt(m.hull) + '%') + bar(m.hull < 30 ? 'bar-bad' : 'bar-hull', m.hull, m.hullMax);
    left += row('FUEL', fmt(m.fuel) + '/' + fmt(m.fuelMax)) + bar('bar-hull', m.fuel, m.fuelMax);
  }
  left += row('LEVEL ' + ch.level, 'XP ' + fmt(ch.xp) + '/' + fmt(ch.xpNext)) + bar('bar-xp', ch.xp, ch.xpNext);
  if (ch.skillPoints > 0) left += '<div class="row"><span class="warn">SKILL POINTS: ' + ch.skillPoints + ' (B)</span></div>';
  left += '</div>';
  el('hud-left').innerHTML = left;

  let top = '<div class="panel">';
  for (const def of RESOURCE_DEFS) {
    top += '<span><span class="' + def.cls + '">' + def.glyph + '</span> <b>' + fmt(state.resources[def.id]) + '</b> <span class="lbl">' + def.name + '</span></span>';
  }
  top += '<span><b>' + state.solsLeft + '</b> <span class="lbl">SOLS TO STORM</span></span>';
  top += '</div>';
  el('hud-top').innerHTML = top;

  let quest = '<div class="panel"><div class="lbl">QUEST</div>';
  quest += '<div style="font-size:15px" class="quest-now">' + questTrackerText(state) + '</div>';
  quest += row('System', state.currentInfo.name + ' · ' + state.currentInfo.zone);
  quest += row('Storm', stormWarning(state));
  quest += row('Catalog', fmt(state.starTotal) + ' stars · ' + fmt(state.planetTotal) + ' planets');
  quest += '</div>';
  el('hud-quest').innerHTML = quest;

  let log = '<div class="panel"><div class="lbl">SURVIVAL LOG</div>';
  for (const line of state.log.slice(0, 4)) log += '<div class="log-line">' + line + '</div>';
  log += '</div>';
  el('hud-log').innerHTML = log;

  const cardEl = el('card');
  if (state.card) {
    let html = '<div class="panel"><div class="title-font" style="font-size:16px;color:#7df0e8">' + state.card.title + '</div>';
    for (const [k, v] of state.card.lines) html += row(k, v);
    if (state.scanTarget && state.scanProgress > 0) html += bar('bar-o2', state.scanProgress * 100, 100);
    html += '</div>';
    cardEl.innerHTML = html;
    cardEl.classList.remove('hidden');
  } else if (state.scanTarget && state.scanProgress > 0) {
    cardEl.innerHTML = '<div class="panel"><div class="lbl">SCANNING ' + state.scanTarget.planet.name + '</div>' + bar('bar-o2', state.scanProgress * 100, 100) + '</div>';
    cardEl.classList.remove('hidden');
  } else {
    cardEl.classList.add('hidden');
  }

  const bannerEl = el('banner');
  if (state.banner && state.bannerTimer > 0) {
    bannerEl.innerHTML = '<div class="b-main title-font">' + state.banner.main + '</div><div class="b-sub">' + state.banner.sub + '</div>';
    bannerEl.classList.remove('hidden');
  } else {
    bannerEl.classList.add('hidden');
  }
}

export function renderHelp(state) {
  const help = {
    galaxy: 'Drag orbit · Wheel zoom · Click star · Enter jump · B shipyard',
    system: 'WASD thrust · Mouse aim · Click/Space fire · Hold F scan · L land · B shipyard · M map',
    surface: 'WASD move · Shift sprint · Hold E harvest · F scan · Click fire · Q pylon · R ship',
    shipyard: 'Click to repair/build/craft · B or Esc to close',
    title: '', victory: '', defeat: '',
  };
  el('help').textContent = help[state.mode] || '';
}

export function addPopup(text, x, y, cls) {
  popups.push({ text, x, y, cls: cls || '', life: 1.6, vy: -34 });
}
export function clearPopups() { popups = []; }
export function addMarker(text, x, y) {
  markers.push({ text, x, y });
}
export function clearMarkers() { markers = []; }

export function renderPopups(dt) {
  const host = el('popups');
  let html = '';
  popups = popups.filter((p) => p.life > 0);
  for (const p of popups) {
    p.life -= dt; p.y += p.vy * dt;
    html += '<div class="pop ' + p.cls + '" style="left:' + p.x + 'px;top:' + p.y + 'px;opacity:' + Math.min(1, p.life).toFixed(2) + '">' + p.text + '</div>';
  }
  for (const mk of markers) {
    html += '<div class="marker" style="left:' + mk.x + 'px;top:' + mk.y + 'px">' + mk.text + '</div>';
  }
  host.innerHTML = html;
}

export function projectToScreen(camera, vec3) {
  const v = vec3.clone().project(camera);
  if (v.z > 1) return null;
  return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight };
}
