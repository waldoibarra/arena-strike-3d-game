// All game audio is synthesized with the Web Audio API — no asset files.
// The context can only start after a user gesture (keydown or click),
// hence initAudio() being called from the first such event. Gamepad input
// does NOT count as a gesture in any browser, so a controller-only player
// must click or press a key once to unlock sound for the session.

let ctx = null;

export function initAudio() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  // A context created outside a gesture starts suspended; resume() only
  // takes effect when called from within one, so keep this in the gesture path.
  if (ctx.state === 'suspended') ctx.resume();
}

// For the music sequencer, which schedules its own oscillators.
export function getCtx() {
  return ctx;
}

const PRESETS = {
  shoot:      { wave: 'square',   f0: 880, f1: 220,  dur: 0.09, vol: 0.06 },
  enemyShoot: { wave: 'sawtooth', f0: 440, f1: 110,  dur: 0.12, vol: 0.05 },
  hit:        { wave: 'triangle', f0: 220, f1: 60,   dur: 0.15, vol: 0.10 },
  kill:       { wave: 'square',   f0: 523, f1: 1046, dur: 0.25, vol: 0.08 },
  hurt:       { wave: 'sawtooth', f0: 150, f1: 50,   dur: 0.2,  vol: 0.10 },
  heal:       { wave: 'sine',     f0: 440, f1: 880,  dur: 0.2,  vol: 0.08 },
  pop:        { wave: 'square',   f0: 700, f1: 90,   dur: 0.25, vol: 0.05 },
};

export function playSound(type) {
  if (!ctx) return;
  const p = PRESETS[type];
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain).connect(ctx.destination);
  osc.type = p.wave;
  osc.frequency.setValueAtTime(p.f0, t);
  osc.frequency.exponentialRampToValueAtTime(p.f1, t + p.dur);
  gain.gain.setValueAtTime(p.vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + p.dur);
  osc.start(t);
  osc.stop(t + p.dur);
}
