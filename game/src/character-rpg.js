// Character RPG: level, XP, skill points across three trees.
export const SKILL_DEFS = [
  { id: 'survival', name: 'Survival', effect: '+12 max health, slower oxygen drain' },
  { id: 'engineering', name: 'Engineering', effect: 'cheaper repairs, richer gathers' },
  { id: 'combat', name: 'Combat', effect: '+18% laser damage, sturdier shield' },
];

export function newCharacter() {
  return {
    level: 1,
    xp: 0,
    xpNext: 60,
    skillPoints: 0,
    skills: { survival: 0, engineering: 0, combat: 0 },
  };
}

export function gainXp(state, amount, sourceLabel) {
  const ch = state.character;
  ch.xp += amount;
  let leveled = false;
  while (ch.xp >= ch.xpNext) {
    ch.xp -= ch.xpNext;
    ch.level += 1;
    ch.skillPoints += 1;
    ch.xpNext = Math.round(ch.xpNext * 1.45);
    leveled = true;
    state.meters.health = state.meters.healthMax;
  }
  return leveled;
}

export function spendSkill(state, skillId) {
  const ch = state.character;
  if (ch.skillPoints <= 0) return false;
  if (ch.skills[skillId] >= 6) return false;
  ch.skillPoints -= 1;
  ch.skills[skillId] += 1;
  applySkillEffects(state);
  return true;
}

export function applySkillEffects(state) {
  const s = state.character.skills;
  state.meters.healthMax = 100 + s.survival * 12;
  state.meters.health = Math.min(state.meters.health, state.meters.healthMax);
}

export function laserDamage(state) {
  const tier = state.systems.weaponTier >= 2 ? 22 : 10;
  const skill = 1 + state.character.skills.combat * 0.18;
  const integrity = 0.5 + 0.5 * (state.systems.integrity.weapons / 100);
  return tier * skill * integrity;
}

export function gatherBonus(state) {
  return 1 + state.character.skills.engineering * 0.15;
}

export function oxygenDrainRate(state) {
  const life = state.systems.lifeTier >= 2 ? 0.5 : 1;
  const skill = 1 - state.character.skills.survival * 0.07;
  const integrity = 1.6 - 0.6 * (state.systems.integrity.life / 100);
  return 0.55 * life * skill * integrity;
}
