// The quest chain that carries the whole survival arc.
export function newQuests() {
  return [
    { id: 'gather-alloy', text: 'Gather 20 Alloy', target: 20, progress: 0, done: false,
      check: (s) => s.resources.alloy >= 20 },
    { id: 'repair-hull', text: 'Repair Hull to 60%', done: false,
      check: (s) => s.systems.integrity.hull >= 60 },
    { id: 'engine2', text: 'Build Engine II', done: false,
      check: (s) => !!s.systems.built.engine2 },
    { id: 'cores', text: 'Recover 3 Tech Cores', target: 3, progress: 0, done: false,
      check: (s) => s.resources.core >= 3 || !!s.systems.built.stardrive },
    { id: 'stardrive', text: 'Forge the Star Drive', done: false,
      check: (s) => !!s.systems.built.stardrive },
    { id: 'beacon', text: 'Reach the Extraction Beacon', done: false,
      check: (s) => s.mode === 'victory' },
  ];
}

export function currentQuest(state) {
  for (const q of state.quests) if (!q.done) return q;
  return null;
}

export function refreshQuests(state) {
  const completed = [];
  for (const q of state.quests) {
    if (q.done) continue;
    if (q.id === 'gather-alloy') q.progress = Math.min(20, state.resources.alloy);
    if (q.id === 'cores') q.progress = Math.min(3, state.resources.core);
    if (q.check(state)) { q.done = true; completed.push(q); }
    break; // only the active quest can complete, keeping the chain ordered
  }
  return completed;
}

export function questTrackerText(state) {
  const q = currentQuest(state);
  if (!q) return 'All quests complete — fly free, Emberstar.';
  let text = q.text;
  if (q.target) text += ' (' + (q.progress || 0) + '/' + q.target + ')';
  return text;
}
