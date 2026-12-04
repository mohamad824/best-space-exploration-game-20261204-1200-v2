// Shipyard overlay: repairs, module builds, crafting, character sheet.
import { SYSTEM_DEFS, MODULE_DEFS, repairCost } from './ship-systems.js';
import { RECIPES, inventoryText } from './crafting.js';
import { SKILL_DEFS } from './character-rpg.js';
import { canAfford, costText } from './resources.js';
import { computeGrade } from './screens.js';

function barFor(value) {
  const cls = value < 35 ? 'bar-bad' : 'bar-sys';
  return '<div class="bar ' + cls + '"><div style="width:' + value + '%"></div></div>';
}

export function renderShipyard(state, handlers) {
  const host = document.getElementById('shipyard');
  const s = state.systems, ch = state.character;
  let html = '<div class="sheet"><h1 class="title-font" style="font-size:23px;color:#ffc98a;text-align:center">EMBERSTAR SHIPYARD</h1>';
  if (state.victoryEdge) {
    html += '<div class="victory-strip"><div class="v-main title-font">EXTRACTION REACHED — GRADE ' + computeGrade(state) + '</div>' +
      '<div class="v-sub">Star Drive forged · ' + state.solsLeft + ' sols to spare · Level ' + ch.level +
      ' · ' + state.stats.kills + ' kills · ' + state.stats.gathers + ' gathered · ' + state.stats.discoveries + ' discoveries</div>' +
      '<button class="act" data-restart="1" style="margin-top:6px">Fly Again</button></div>';
  }
  html += '<p class="center">' + inventoryText(state) + ' · Sols to storm: <b>' + state.solsLeft + '</b></p>';

  html += '<div class="sect">SHIP SYSTEMS — REPAIR</div><div class="sys-grid">';
  for (const def of SYSTEM_DEFS) {
    const val = s.integrity[def.id];
    const cost = repairCost(s, def.id, ch.skills.engineering);
    html += '<div class="sys-row"><div class="row"><span>' + def.name + ' <b>' + val + '%</b></span>';
    if (cost) {
      const ok = canAfford(state.resources, cost);
      html += '<button class="act" data-repair="' + def.id + '"' + (ok ? '' : ' disabled') + '>Repair</button></div>' + barFor(val) + '<div class="cost">' + costText(cost) + '</div>';
    } else {
      html += '<span class="good">FULL</span></div>' + barFor(val);
    }
    html += '</div>';
  }
  html += '</div>';

  html += '<div class="sect">BUILD MODULES</div><div class="sys-grid">';
  for (const def of MODULE_DEFS) {
    const built = !!s.built[def.id];
    const ok = !built && canAfford(state.resources, def.cost);
    html += '<div class="sys-row"><div class="row"><span>' + def.name + '</span>';
    html += built ? '<span class="good">BUILT</span>' :
      '<button class="act" data-build="' + def.id + '"' + (ok ? '' : ' disabled') + '>Build</button>';
    html += '</div><div class="cost">' + def.effect + (built ? '' : ' · ' + costText(def.cost)) + '</div></div>';
  }
  html += '</div>';

  html += '<div class="sect">CHARACTER — LEVEL ' + ch.level + ' · XP ' + ch.xp + '/' + ch.xpNext +
    ' · SKILL POINTS ' + ch.skillPoints + '</div><div class="sys-grid">';
  for (const def of SKILL_DEFS) {
    const lvl = ch.skills[def.id];
    const ok = ch.skillPoints > 0 && lvl < 6;
    html += '<div class="sys-row"><div class="row"><span>' + def.name + ' <b>' + lvl + '/6</b></span>' +
      '<button class="act" data-skill="' + def.id + '"' + (ok ? '' : ' disabled') + '>+ Skill</button></div>' +
      '<div class="cost">' + def.effect + '</div></div>';
  }
  html += '</div>';

  html += '<div class="sect">QUEST LOG</div>';
  for (const q of state.quests) {
    const cls = q.done ? 'quest-done' : (q === state.quests.find((x) => !x.done) ? 'quest-now' : '');
    html += '<div class="row"><span class="' + cls + '">' + (q.done ? '✓ ' : '› ') + q.text + '</span></div>';
  }

  html += '<div class="sect">CRAFTING</div><div class="sys-grid">';
  for (const recipe of RECIPES) {
    const ok = canAfford(state.resources, recipe.cost);
    html += '<div class="sys-row"><div class="row"><span>' + recipe.name + '</span>' +
      '<button class="act" data-craft="' + recipe.id + '"' + (ok ? '' : ' disabled') + '>Craft</button></div>' +
      '<div class="cost">' + recipe.effect + ' · ' + costText(recipe.cost) + '</div></div>';
  }
  html += '</div>';

  html += '<div class="center"><button class="act big" data-close="1">Close (B)</button></div></div>';
  host.innerHTML = html;
  host.classList.remove('hidden');

  host.querySelectorAll('[data-repair]').forEach((b) => b.addEventListener('click', () => handlers.repair(b.dataset.repair)));
  host.querySelectorAll('[data-build]').forEach((b) => b.addEventListener('click', () => handlers.build(b.dataset.build)));
  host.querySelectorAll('[data-craft]').forEach((b) => b.addEventListener('click', () => handlers.craft(b.dataset.craft)));
  host.querySelectorAll('[data-skill]').forEach((b) => b.addEventListener('click', () => handlers.skill(b.dataset.skill)));
  host.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => handlers.close()));
  host.querySelectorAll('[data-restart]').forEach((b) => b.addEventListener('click', () => handlers.restart && handlers.restart()));
}

export function hideShipyard() {
  document.getElementById('shipyard').classList.add('hidden');
}
