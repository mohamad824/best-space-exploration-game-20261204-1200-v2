// The four survival resources and every way they move.
export const RESOURCE_DEFS = [
  { id: 'crystal', name: 'FUEL CRYSTAL', cls: 'res-crystal', glyph: '◆' },
  { id: 'alloy', name: 'ALLOY', cls: 'res-alloy', glyph: '▣' },
  { id: 'bio', name: 'BIO-MATTER', cls: 'res-bio', glyph: '✿' },
  { id: 'core', name: 'TECH CORE', cls: 'res-core', glyph: '⬢' },
];

export function newResources() {
  return { crystal: 8, alloy: 12, bio: 4, core: 0 };
}

export function canAfford(resources, cost) {
  for (const id of Object.keys(cost)) {
    if ((resources[id] || 0) < cost[id]) return false;
  }
  return true;
}

export function payCost(resources, cost) {
  if (!canAfford(resources, cost)) return false;
  for (const id of Object.keys(cost)) resources[id] -= cost[id];
  return true;
}

export function gainResource(state, id, amount, sourceLabel) {
  const cap = 40 + state.systems.cargoTier * 60;
  const before = state.resources[id];
  state.resources[id] = Math.min(cap, before + amount);
  const gained = state.resources[id] - before;
  if (gained > 0) state.stats.gathers += gained;
  return gained;
}

export function costText(cost) {
  const parts = [];
  for (const def of RESOURCE_DEFS) {
    if (cost[def.id]) parts.push(cost[def.id] + ' ' + def.name);
  }
  return parts.join(' + ') || 'free';
}

export function resourceName(id) {
  const def = RESOURCE_DEFS.find((d) => d.id === id);
  return def ? def.name : id;
}
