// WebAudio synth: every sound is generated, no audio files.
let ctx = null;
let master = null;
let thrustOsc = null;
let thrustGain = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.32;
    master.connect(ctx.destination);
    thrustOsc = ctx.createOscillator();
    thrustOsc.type = 'sawtooth';
    thrustOsc.frequency.value = 52;
    thrustGain = ctx.createGain();
    thrustGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 320;
    thrustOsc.connect(filter); filter.connect(thrustGain); thrustGain.connect(master);
    thrustOsc.start();
  } catch (e) { ctx = null; }
}

export function setThrustLevel(level) {
  if (!ctx || !thrustGain) return;
  thrustGain.gain.setTargetAtTime(level * 0.16, ctx.currentTime, 0.08);
  thrustOsc.frequency.setTargetAtTime(52 + level * 46, ctx.currentTime, 0.08);
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type || 'sine';
  o.frequency.value = freq;
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  g.gain.setValueAtTime(vol || 0.2, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  o.connect(g); g.connect(master);
  o.start(); o.stop(ctx.currentTime + dur + 0.02);
}

export function sfxLaser() { tone(880, 0.14, 'square', 0.07, 220); }
export function sfxEnemyLaser() { tone(520, 0.16, 'square', 0.05, 180); }
export function sfxHit() { tone(160, 0.12, 'triangle', 0.18, 70); }
export function sfxExplosion() { tone(90, 0.5, 'sawtooth', 0.22, 32); tone(55, 0.7, 'triangle', 0.2, 24); }
export function sfxGather() { tone(660, 0.1, 'sine', 0.14); tone(990, 0.16, 'sine', 0.12); }
export function sfxScanPing() { tone(1240, 0.2, 'sine', 0.1, 1560); }
export function sfxScanDone() { tone(780, 0.12, 'sine', 0.14); tone(1170, 0.2, 'sine', 0.14); }
export function sfxWarning() { tone(220, 0.18, 'square', 0.09); tone(220, 0.18, 'square', 0.09); }
export function sfxLevelUp() {
  tone(523, 0.16, 'triangle', 0.16); tone(659, 0.16, 'triangle', 0.16);
  tone(784, 0.24, 'triangle', 0.18); tone(1046, 0.34, 'triangle', 0.18);
}
export function sfxDiscovery() {
  tone(392, 0.3, 'sine', 0.16); tone(587, 0.3, 'sine', 0.14); tone(880, 0.44, 'sine', 0.15);
}
export function sfxBuild() { tone(440, 0.14, 'triangle', 0.16); tone(660, 0.14, 'triangle', 0.16); tone(880, 0.3, 'triangle', 0.18); }
export function sfxJump() { tone(120, 0.6, 'sawtooth', 0.1, 900); }
