// Narrated discovery log + the big-moment banner.
export function logEvent(state, text) {
  state.log.unshift(text);
  if (state.log.length > 14) state.log.pop();
}

export function showBanner(state, main, sub) {
  state.banner = { main, sub: sub || '' };
  state.bannerTimer = 3.4;
}

export function discovery(state, title, narration, xpGain) {
  state.stats.discoveries += 1;
  logEvent(state, '<b>' + title + '</b> — ' + narration);
}

export const NARRATION = {
  crystal: [
    'Fuel crystals sing faintly as they leave the rock.',
    'The cluster cracks open, warm with stored starlight.',
    'Raw fuel, humming with promise.',
  ],
  alloy: [
    'Good alloy. The Emberstar will wear this well.',
    'Dense, clean metal — shipyard gold.',
    'The seam runs deep and rich.',
  ],
  bio: [
    'Living matter, still warm. Life support will thank you.',
    'The pod pulses once, then settles into the pack.',
    'Strange spores. Useful ones.',
  ],
  core: [
    'A TECH CORE. The Star Drive just got closer.',
    'Ancient circuitry, still dreaming of engines.',
    'This core remembers how to bend a star.',
  ],
  derelict: [
    'A dead ship, picked clean by time — but not by us.',
    'Someone else lost this race. Their cargo is ours now.',
    'The wreck sighs as the salvage arms bite.',
  ],
  creature: [
    'Logged. The atlas of the Verge grows by one life.',
    'It watches you back. Both of you survive the meeting.',
    'A new entry for the survival record.',
  ],
  kill: [
    'Threat down. The Verge exhales.',
    'It fought hard. You fought harder.',
    'Salvage rights: yours.',
  ],
  levelup: [
    'The suit recalibrates. You feel sharper already.',
    'Experience hardens into instinct.',
    'Another scar, another lesson, another level.',
  ],
};

export function narrate(state, kind) {
  const lines = NARRATION[kind] || NARRATION.creature;
  const idx = Math.floor(state.time * 7 + state.stats.discoveries) % lines.length;
  return lines[Math.abs(idx) % lines.length];
}
