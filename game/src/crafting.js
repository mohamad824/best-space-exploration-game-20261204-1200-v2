// Crafting bench: consumables and deployables from gathered resources.
import { payCost } from './resources.js';

export const RECIPES = [
  { id: 'medgel', name: 'Med-Gel', cost: { bio: 6 }, effect: 'Restore 45 health (key 1)' },
  { id: 'fuelcell', name: 'Fuel Cell', cost: { crystal: 8 }, effect: 'Restore 35 fuel (key 2)' },
  { id: 'shieldcharge', name: 'Shield Charge', cost: { crystal: 6, alloy: 3 }, effect: 'Full shield instantly (key 3)' },
  { id: 'pylon', name: 'Shield Pylon', cost: { alloy: 10, crystal: 4 }, effect: 'Deployable cover on surfaces (Q)' },
  { id: 'o2tank', name: 'Oxygen Tank', cost: { alloy: 6, bio: 4 }, effect: '+25 max oxygen, refills suit' },
];

export function craft(state, recipeId) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return { ok: false, why: 'unknown recipe' };
  if (!payCost(state.resources, recipe.cost)) return { ok: false, why: 'not enough resources' };
  if (recipeId === 'medgel') state.medGels += 1;
  if (recipeId === 'fuelcell') state.fuelCells += 1;
  if (recipeId === 'shieldcharge') state.shieldCharges += 1;
  if (recipeId === 'pylon') state.pylons += 1;
  if (recipeId === 'o2tank') {
    state.meters.oxygenMax += 25;
    state.meters.oxygen = state.meters.oxygenMax;
  }
  return { ok: true, recipe };
}

export function inventoryText(state) {
  return 'Med-Gel ×' + state.medGels + ' · Fuel Cell ×' + state.fuelCells +
    ' · Shield Charge ×' + state.shieldCharges + ' · Pylon ×' + state.pylons;
}
