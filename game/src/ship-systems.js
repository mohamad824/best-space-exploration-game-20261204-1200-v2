// Ship systems: integrity, repairs, and buildable module tiers.
import { payCost } from './resources.js';

export const SYSTEM_DEFS = [
  { id: 'hull', name: 'Hull', repair: { alloy: 6 } },
  { id: 'engine', name: 'Engine', repair: { alloy: 4, crystal: 2 } },
  { id: 'life', name: 'Life Support', repair: { bio: 3, alloy: 2 } },
  { id: 'scanner', name: 'Scanner', repair: { core: 0, alloy: 3 } },
  { id: 'shield', name: 'Shield', repair: { crystal: 3 } },
  { id: 'weapons', name: 'Weapons', repair: { alloy: 3, crystal: 1 } },
  { id: 'cargo', name: 'Cargo', repair: { alloy: 4 } },
];

export const MODULE_DEFS = [
  { id: 'engine2', name: 'Engine II', cost: { alloy: 30, crystal: 18 },
    effect: 'Jump range 320, unlocks the Core', tier: 'engineTier', tierVal: 2 },
  { id: 'shield2', name: 'Shield II', cost: { crystal: 22, alloy: 12 },
    effect: 'Shield capacity 160, faster recharge', tier: 'shieldTier', tierVal: 2 },
  { id: 'weapon2', name: 'Weapon II', cost: { alloy: 24, crystal: 10 },
    effect: 'Laser damage x2.2, twin bolts', tier: 'weaponTier', tierVal: 2 },
  { id: 'cargo2', name: 'Cargo II', cost: { alloy: 20, bio: 8 },
    effect: 'Resource cap 160 per type', tier: 'cargoTier', tierVal: 2 },
  { id: 'life2', name: 'Life Support II', cost: { bio: 20, alloy: 10 },
    effect: 'Oxygen drain halved, health regen', tier: 'lifeTier', tierVal: 2 },
  { id: 'stardrive', name: 'STAR DRIVE', cost: { core: 3, crystal: 40, alloy: 40 },
    effect: 'Required to reach the Extraction Beacon', tier: 'starDrive', tierVal: 1 },
];

export function newShipSystems() {
  return {
    integrity: { hull: 42, engine: 30, life: 55, scanner: 70, shield: 25, weapons: 48, cargo: 60 },
    engineTier: 1, shieldTier: 1, weaponTier: 1, cargoTier: 1, lifeTier: 1,
    starDrive: 0,
    built: {},
  };
}

export function jumpRange(systems) {
  const base = systems.engineTier >= 2 ? 330 : 190;
  return base * (0.45 + 0.55 * (systems.integrity.engine / 100));
}

export function repairCost(systems, systemId, engineeringBonus) {
  const def = SYSTEM_DEFS.find((d) => d.id === systemId);
  const missing = 100 - systems.integrity[systemId];
  if (missing <= 0) return null;
  const scale = Math.max(0.35, 1 - engineeringBonus * 0.09);
  const cost = {};
  for (const id of Object.keys(def.repair)) {
    const per = def.repair[id];
    if (per > 0) cost[id] = Math.max(1, Math.round(per * (missing / 25) * scale));
  }
  return cost;
}

export function repairSystem(state, systemId) {
  const cost = repairCost(state.systems, systemId, state.character.skills.engineering);
  if (!cost) return { ok: false, why: 'already at full integrity' };
  if (!payCost(state.resources, cost)) return { ok: false, why: 'not enough resources' };
  state.systems.integrity[systemId] = 100;
  state.stats.repairs += 1;
  if (systemId === 'hull') state.meters.hull = 100;
  if (systemId === 'shield') state.meters.shield = state.meters.shieldMax;
  return { ok: true };
}

export function buildModule(state, moduleId) {
  const def = MODULE_DEFS.find((d) => d.id === moduleId);
  if (!def) return { ok: false, why: 'unknown module' };
  if (state.systems.built[moduleId]) return { ok: false, why: 'already built' };
  if (!payCost(state.resources, def.cost)) return { ok: false, why: 'not enough resources' };
  state.systems.built[moduleId] = true;
  state.systems[def.tier] = def.tierVal;
  if (moduleId === 'shield2') { state.meters.shieldMax = 160; state.meters.shield = 160; }
  return { ok: true, def };
}

export function damageSystem(state, systemId, amount) {
  state.systems.integrity[systemId] = Math.max(0, state.systems.integrity[systemId] - amount);
}

export function shipReadiness(systems) {
  const vals = Object.values(systems.integrity);
  return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
}
