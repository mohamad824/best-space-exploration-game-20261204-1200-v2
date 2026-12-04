// Survival meters: health, oxygen, stamina, hull, shield, fuel.
import { clamp } from './rng.js';

export function newMeters() {
  return {
    health: 100, healthMax: 100,
    oxygen: 100, oxygenMax: 100,
    stamina: 100, staminaMax: 100,
    hull: 42, hullMax: 100,
    shield: 30, shieldMax: 80,
    fuel: 55, fuelMax: 100,
  };
}

export function hurtShip(state, amount) {
  const m = state.meters;
  let left = amount;
  if (m.shield > 0) {
    const absorbed = Math.min(m.shield, left);
    m.shield -= absorbed;
    left -= absorbed;
  }
  if (left > 0) {
    m.hull = clamp(m.hull - left, 0, m.hullMax);
    state.systems.integrity.hull = Math.round(m.hull);
  }
  return m.hull <= 0;
}

export function hurtWalker(state, amount) {
  const m = state.meters;
  m.health = clamp(m.health - amount, 0, m.healthMax);
  return m.health <= 0;
}

export function regenMeters(state, dt, onSurface) {
  const m = state.meters;
  const shieldRate = (state.systems.shieldTier >= 2 ? 7 : 3.5) *
    (state.systems.integrity.shield / 100) * (1 + state.character.skills.combat * 0.06);
  m.shield = clamp(m.shield + shieldRate * dt, 0, m.shieldMax);
  m.stamina = clamp(m.stamina + 14 * dt, 0, m.staminaMax);
  if (!onSurface) {
    m.oxygen = clamp(m.oxygen + 30 * dt, 0, m.oxygenMax);
    if (state.systems.lifeTier >= 2) {
      m.health = clamp(m.health + 1.2 * dt, 0, m.healthMax);
    }
  }
}

export function useMedGel(state) {
  if (state.medGels <= 0) return false;
  state.medGels -= 1;
  state.meters.health = clamp(state.meters.health + 45, 0, state.meters.healthMax);
  return true;
}

export function useFuelCell(state) {
  if (state.fuelCells <= 0) return false;
  state.fuelCells -= 1;
  state.meters.fuel = clamp(state.meters.fuel + 35, 0, state.meters.fuelMax);
  return true;
}

export function useShieldCharge(state) {
  if (state.shieldCharges <= 0) return false;
  state.shieldCharges -= 1;
  state.meters.shield = state.meters.shieldMax;
  return true;
}
