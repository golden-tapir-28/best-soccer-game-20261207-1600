// audio.js — every sound is synthesized with the Web Audio API, so the game
// ships no audio files and makes no network request. Silent until the first
// user gesture creates the context.

let ctx = null;
let crowdGain = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') void ctx.resume();
    return true;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    // A low bed of crowd noise that swells after a goal.
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 500;
    filter.Q.value = 0.6;
    crowdGain = ctx.createGain();
    crowdGain.gain.value = 0.012;
    noise.connect(filter).connect(crowdGain).connect(ctx.destination);
    noise.start();
    return true;
  } catch {
    return false;
  }
}

function tone(freq, dur, type, vol, when = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/** A short thump when a foot meets the ball. */
export function playKick() {
  if (!ctx) return;
  tone(150, 0.09, 'sine', 0.25);
  tone(90, 0.12, 'triangle', 0.18);
}

/** The referee's whistle: two blasts, longer at full time. */
export function playWhistle(long = false) {
  if (!ctx) return;
  tone(2350, 0.28, 'square', 0.07);
  tone(2350, 0.28, 'square', 0.07, 0.32);
  if (long) tone(2350, 0.7, 'square', 0.08, 0.66);
}

/** The crowd roars: the bed swells, then settles back down. */
export function playCheer() {
  if (!ctx || !crowdGain) return;
  const t = ctx.currentTime;
  crowdGain.gain.cancelScheduledValues(t);
  crowdGain.gain.setValueAtTime(crowdGain.gain.value, t);
  crowdGain.gain.linearRampToValueAtTime(0.11, t + 0.25);
  crowdGain.gain.exponentialRampToValueAtTime(0.012, t + 3.2);
  tone(660, 0.4, 'sine', 0.05, 0.05);
  tone(880, 0.5, 'sine', 0.05, 0.2);
}

/** A soft click for menu buttons. */
export function playClick() {
  if (!ctx) return;
  tone(1200, 0.05, 'sine', 0.12);
}
