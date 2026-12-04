// The 30-sol storm clock: time pressure made visible on the galaxy map.
export const SOL_SECONDS = 75;

export function stormRadiusForSols(solsLeft) {
  // The storm wall sweeps from the rim (1250) toward the core (120).
  const t = 1 - solsLeft / 30;
  return 1250 - t * 1130;
}

export function tickStorm(state, dt) {
  state.solTimer += dt;
  let solPassed = false;
  if (state.solTimer >= SOL_SECONDS) {
    state.solTimer -= SOL_SECONDS;
    state.solsLeft -= 1;
    solPassed = true;
  }
  state.stormRadius = stormRadiusForSols(Math.max(0, state.solsLeft));
  return solPassed;
}

export function spendSols(state, sols) {
  state.solsLeft -= sols;
  state.stormRadius = stormRadiusForSols(Math.max(0, state.solsLeft));
  return state.solsLeft <= 0;
}

export function starLostToStorm(state, starIndex) {
  return state.galaxy.radii[starIndex] > state.stormRadius;
}

export function stormWarning(state) {
  if (state.solsLeft <= 3) return 'THE STORM IS HERE';
  if (state.solsLeft <= 8) return 'Storm closing fast';
  if (state.solsLeft <= 15) return 'Storm advancing';
  return 'Storm distant';
}
