import { getCtx, getDestination } from './audio.js';

// Synthesized per-level soundtrack. Each track is a 16-step loop
// (eighth notes) of melody + bass, defined as semitone offsets from
// A4 (null = rest). The mood tracks the threat: bright major at a
// stroll, sliding into fast dark phrygian by the final level.
//
// A lookahead scheduler (setInterval + AudioContext clock) keeps
// timing sample-accurate regardless of frame rate.

const f = st => 440 * Math.pow(2, st / 12);

const TRACKS = [
  // L1 Meadow — bouncy C-major pentatonic
  { bpm: 100, wave: 'triangle', vol: 0.035, bassWave: 'sine', bassVol: 0.05,
    melody: [3, 7, 10, 7, 12, 10, 7, 3, 5, 8, 12, 8, 10, 7, 3, null],
    bass:   [-21, null, -21, null, -16, null, -21, null, -16, null, -14, null, -21, null, -14, null] },
  // L2 Dusk — still major, more motion
  { bpm: 112, wave: 'triangle', vol: 0.035, bassWave: 'sine', bassVol: 0.055,
    melody: [3, 5, 7, 10, 8, 7, 5, 3, 0, 3, 5, 8, 7, 5, 3, 0],
    bass:   [-21, null, -14, null, -16, null, -14, null, -21, null, -14, null, -12, null, -14, null] },
  // L3 Storm — A minor, square lead
  { bpm: 124, wave: 'square', vol: 0.022, bassWave: 'triangle', bassVol: 0.06,
    melody: [0, 3, 5, 7, 5, 3, 0, null, 0, 3, 7, 10, 7, 5, 3, null],
    bass:   [-24, null, -12, null, -24, null, -12, null, -19, null, -7, null, -17, null, -5, null] },
  // L4 Ember — driving harmonic-minor riff
  { bpm: 138, wave: 'sawtooth', vol: 0.02, bassWave: 'sawtooth', bassVol: 0.045,
    melody: [0, null, 3, 0, 7, null, 3, 0, -2, null, 2, -2, 8, 7, 3, 2],
    bass:   [-24, -24, null, -24, -24, null, -24, -24, -26, -26, null, -26, -22, -22, -24, null] },
  // L5 Inferno — fast phrygian, bass on every step
  { bpm: 152, wave: 'sawtooth', vol: 0.022, bassWave: 'sawtooth', bassVol: 0.05,
    melody: [0, 1, 0, 5, 0, 1, 7, 5, 0, 1, 0, 5, 8, 7, 5, 1],
    bass:   [-24, -24, -12, -24, -24, -24, -12, -24, -23, -23, -11, -23, -22, -22, -19, -17] },
];

let desiredLevel = 0; // 0 = silence
let step = 0;
let nextTime = 0;
let intervalId = null;

export function setMusicLevel(level) {
  if (level !== desiredLevel) step = 0;
  desiredLevel = level;
  ensureMusic();
}

export function stopMusic() {
  desiredLevel = 0;
}

// Called on level change AND on the first user keypress: the scheduler
// can only start once the AudioContext exists (browser gesture rule).
export function ensureMusic() {
  const ctx = getCtx();
  if (!ctx || intervalId) return;
  nextTime = ctx.currentTime + 0.1;
  intervalId = setInterval(schedule, 40);
}

function schedule() {
  const ctx = getCtx();
  const track = TRACKS[desiredLevel - 1];
  if (!track) { nextTime = ctx.currentTime + 0.1; return; }

  const stepDur = 60 / track.bpm / 2;
  while (nextTime < ctx.currentTime + 0.15) {
    const m = track.melody[step % 16];
    if (m !== null) note(ctx, f(m), track.wave, track.vol, nextTime, stepDur * 0.9);
    const b = track.bass[step % 16];
    if (b !== null) note(ctx, f(b), track.bassWave, track.bassVol, nextTime, stepDur * 0.95);
    step++;
    nextTime += stepDur;
  }
}

function note(ctx, freq, wave, vol, when, dur) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain).connect(getDestination());
  osc.type = wave;
  osc.frequency.setValueAtTime(freq, when);
  gain.gain.setValueAtTime(vol, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + dur);
  osc.start(when);
  osc.stop(when + dur);
}

// One-shot stings, scheduled as short note runs.
export function playFanfare() {
  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime + 0.05;
  [3, 7, 10, 15, 10, 15, 19].forEach((st, i) => {
    note(ctx, f(st), 'square', 0.05, t + i * 0.14, 0.3);
    note(ctx, f(st - 12), 'triangle', 0.06, t + i * 0.14, 0.3);
  });
}

export function playDefeat() {
  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime + 0.05;
  [0, -4, -7, -12].forEach((st, i) => {
    note(ctx, f(st), 'sawtooth', 0.045, t + i * 0.28, 0.5);
  });
}
