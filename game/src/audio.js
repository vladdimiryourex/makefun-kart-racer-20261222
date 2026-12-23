// audio.js — synthesized WebAudio effects, no audio files, no network.
let ctx = null;
let muted = false;
let engineOsc = null;
let engineGain = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { ctx = null; }
  return ctx;
}
export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'square', vol = 0.12, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  count(final) { tone(final ? 880 : 440, final ? 0.5 : 0.22, 'square', 0.16); },
  item() { tone(660, 0.12, 'triangle', 0.16, 990); tone(990, 0.16, 'triangle', 0.14, 1320, 0.1); },
  boost() { tone(220, 0.55, 'sawtooth', 0.1, 880); },
  comet() { tone(1200, 0.4, 'sine', 0.14, 300); },
  banana() { tone(500, 0.25, 'triangle', 0.14, 180); },
  shield() { tone(520, 0.3, 'sine', 0.14, 780); },
  star() { [660, 880, 1100, 1320].forEach((f, i) => tone(f, 0.18, 'triangle', 0.14, null, i * 0.09)); },
  hit() { tone(160, 0.35, 'sawtooth', 0.16, 60); },
  lap() { tone(784, 0.16, 'square', 0.13); tone(1046, 0.24, 'square', 0.13, null, 0.14); },
  drift() { tone(300, 0.3, 'sawtooth', 0.05, 520); },
  finish(win) {
    const notes = win ? [523, 659, 784, 1046, 1318] : [392, 440, 523, 587];
    notes.forEach((f, i) => tone(f, 0.32, 'triangle', 0.16, null, i * 0.16));
  },
  click() { tone(700, 0.07, 'square', 0.08); },
};

// A quiet engine hum whose pitch follows the kart's speed.
export function engineSound(speedPct, racing) {
  if (!ctx || muted) return;
  if (!engineOsc) {
    engineOsc = ctx.createOscillator();
    engineGain = ctx.createGain();
    engineOsc.type = 'sawtooth';
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 640;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
  }
  const target = racing ? 55 + speedPct * 165 : 0;
  engineOsc.frequency.setTargetAtTime(Math.max(30, target), ctx.currentTime, 0.08);
  engineGain.gain.setTargetAtTime(racing ? 0.028 + speedPct * 0.03 : 0, ctx.currentTime, 0.1);
}
