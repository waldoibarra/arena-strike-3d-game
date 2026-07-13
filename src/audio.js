// All game audio is synthesized with the Web Audio API — no asset files.
// The context can only start after a user gesture (keydown, click, or a
// gamepadconnect event + unlock trick); initAudio() creates it eagerly but
// it starts suspended.  unlock() uses the silent-audio-element trick to
// activate the page's audio policy so ctx.resume() takes effect even when
// the gesture is a gamepad connect (which browsers don't recognise alone).

let ctx = null;
let master = null;   // single gain node all sound passes through, for global mute
let muted = false;    // may be set before ctx/master exist; applied when created

export function initAudio() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (!master) {
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 1;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

// Node every sound producer (here and in music.js) should connect to instead
// of ctx.destination, so a single gain ramp can silence everything at once.
export function getDestination() {
  return master || ctx?.destination;
}

// Ramped rather than snapped to 0/1 to avoid an audible click on toggle.
export function setMuted(value) {
  muted = value;
  if (master) master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.05);
}

export function isMuted() {
  return muted;
}

// Best-effort unlock: play a silent media element then resume the context.
// Safari may throw synchronously on Audio.play() with data URIs, so the
// entire body is wrapped in try/catch — callers must never be blocked by
// a failed unlock.
export function unlock() {
  try {
    initAudio();
    if (ctx.state === 'running') return Promise.resolve();
    const el = new Audio('data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAAZkYXQ=');
    el.muted = true;
    return el.play().catch(() => {}).then(() => ctx.resume());
  } catch { return Promise.resolve(); }
}

// For the music sequencer, which schedules its own oscillators.
export function getCtx() {
  return ctx;
}

const PRESETS = {
  shoot0:     { wave: 'square',   f0: 880, f1: 220,  dur: 0.09, vol: 0.06 },
  shoot1:     { wave: 'sawtooth', f0: 660, f1: 330,  dur: 0.08, vol: 0.06 },
  shoot2:     { wave: 'sine',     f0: 220, f1: 55,   dur: 0.15, vol: 0.09 },
  shoot3:     { wave: 'sawtooth', f0: 1200, f1: 200, dur: 0.06, vol: 0.05 },
  shoot4:     { wave: 'square',   f0: 440, f1: 60,   dur: 0.18, vol: 0.10 },
  enemyShoot: { wave: 'sawtooth', f0: 440, f1: 110,  dur: 0.12, vol: 0.05 },
  hit:        { wave: 'triangle', f0: 220, f1: 60,   dur: 0.15, vol: 0.10 },
  kill:       { wave: 'square',   f0: 523, f1: 1046, dur: 0.25, vol: 0.08 },
  hurt:       { wave: 'sawtooth', f0: 150, f1: 50,   dur: 0.2,  vol: 0.10 },
  heal:       { wave: 'sine',     f0: 440, f1: 880,  dur: 0.2,  vol: 0.08 },
  pop:        { wave: 'square',   f0: 700, f1: 90,   dur: 0.25, vol: 0.05 },
  upgrade:    { wave: 'sine',     f0: 523, f1: 1568, dur: 0.35, vol: 0.10 },
};

export function playSound(type) {
  if (!ctx) return;
  const p = PRESETS[type];
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain).connect(getDestination());
  osc.type = p.wave;
  osc.frequency.setValueAtTime(p.f0, t);
  osc.frequency.exponentialRampToValueAtTime(p.f1, t + p.dur);
  gain.gain.setValueAtTime(p.vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + p.dur);
  osc.start(t);
  osc.stop(t + p.dur);
}
