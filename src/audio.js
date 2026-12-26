// All sound is synthesised, so there is nothing to download.
let ctx, out, noiseBuffer, muted = false, recent = [];

export function unlock() {
  if (!ctx) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    ctx = new Audio();
    out = ctx.createGain();
    out.gain.value = muted ? 0 : 0.7;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 10;
    out.connect(limiter).connect(ctx.destination);
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') ctx.resume();
}

export function setMuted(value) {
  muted = value;
  if (out) out.gain.setTargetAtTime(muted ? 0 : 0.7, ctx.currentTime, 0.01);
}

const vary = (n, by = 0.2) => n * (1 + (Math.random() * 2 - 1) * by);

function envelope(gain, length, at, attack = 0.002) {
  const g = ctx.createGain(), t = ctx.currentTime + at;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + length);
  g.connect(out);
  return g;
}

function noise(filter, freq, length, gain, { at = 0, q = 0.8, to = freq, attack } = {}) {
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), t = ctx.currentTime + at;
  src.buffer = noiseBuffer;
  src.loop = true;
  f.type = filter;
  f.Q.value = q;
  f.frequency.setValueAtTime(vary(freq), t);
  f.frequency.exponentialRampToValueAtTime(to, t + length);
  src.connect(f).connect(envelope(gain, length, at, attack));
  src.start(t, Math.random() * 0.5);
  src.stop(t + length + 0.6);
}

function tone(type, freq, length, gain, { at = 0, to = freq, attack } = {}) {
  const osc = ctx.createOscillator(), t = ctx.currentTime + at;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  osc.connect(envelope(gain, length, at, attack));
  osc.start(t);
  osc.stop(t + length + 0.6);
}

// Skip sounds when too many start together; the ear cannot tell them apart.
function ready(limit = 7) {
  if (!ctx || muted || ctx.state !== 'running') return false;
  const now = ctx.currentTime;
  recent = recent.filter((t) => now - t < 0.09);
  if (recent.length >= limit) return false;
  recent.push(now);
  return true;
}

const tinkle = (count, low, high, gain) => {
  for (let i = 0; i < count; i++) tone('sine', low + Math.random() * (high - low), 0.05 + Math.random() * 0.2, gain, { at: Math.random() * 0.28 });
};

const BREAK = {
  ceramic() { noise('bandpass', 2600, 0.14, 0.9); noise('lowpass', 500, 0.08, 0.8); tinkle(5, 1500, 4200, 0.09); },
  glass() { noise('highpass', 4200, 0.28, 0.6); noise('bandpass', 7000, 0.12, 0.7); tinkle(9, 3000, 8500, 0.08); },
  wood() { noise('lowpass', 900, 0.16, 1.2); noise('bandpass', 1500, 0.05, 0.9, { at: 0.03 }); tone('triangle', vary(130), 0.14, 0.7, { to: 60 }); },
  plastic() { noise('bandpass', 1300, 0.13, 1.1); noise('bandpass', 3200, 0.05, 0.8, { at: 0.05 }); tone('square', vary(170), 0.06, 0.2, { to: 70 }); },
  metal() { noise('bandpass', 2200, 0.1, 0.8); [830, 1370, 2210].forEach((f) => tone('triangle', vary(f, 0.05), 0.5, 0.14)); },
  electric() { BREAK.glass(); noise('lowpass', 400, 0.4, 1.4); tone('sawtooth', 90, 0.35, 0.25, { to: 40 }); for (let i = 0; i < 4; i++) noise('highpass', 6000, 0.02, 0.5, { at: 0.12 + i * 0.09 }); },
};

let hiss = null;

// The can hisses for as long as the nozzle is held down.
export function startHiss() {
  if (!ctx || hiss) return;
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noiseBuffer;
  src.loop = true;
  f.type = 'highpass';
  f.frequency.value = 3800;
  g.gain.setValueAtTime(0.0001, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + 0.04);
  src.connect(f).connect(g).connect(out);
  src.start();
  hiss = { src, g };
}

export function stopHiss() {
  if (!hiss) return;
  hiss.g.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
  hiss.src.stop(ctx.currentTime + 0.25);
  hiss = null;
}

export const sound = {
  rattle: () => ctx && !muted && [0, 0.09, 0.2, 0.28].forEach((at) => tone('triangle', vary(1500), 0.04, 0.25, { at })),
  break: (material) => ready() && BREAK[material](),
  hit: (material, force = 1) => ready(4) && (noise('lowpass', material === 'wood' ? 500 : 1100, 0.06, 0.7 * force), tone('triangle', vary(material === 'glass' ? 1900 : 190), 0.08, 0.4 * force)),
  swing: () => ready() && noise('bandpass', 500, 0.14, 0.35, { to: 1700, attack: 0.05 }),
  wall: () => ready() && noise('lowpass', 260, 0.12, 1.1),
  drop: () => ready() && tone('sine', 700, 0.4, 0.12, { to: 240 }),
  fuse: () => ready() && noise('highpass', 5000, 1.3, 0.1, { attack: 0.1 }),
  explode: () => ctx && !muted && (noise('lowpass', 1500, 1.1, 2, { to: 60 }), tone('sine', 120, 0.7, 1.5, { to: 28 })),
  frenzy: () => ctx && !muted && [110, 165, 220, 330].forEach((f, i) => tone('sawtooth', f, 0.5, 0.2, { at: i * 0.06, to: f * 1.5 })),
  sweep: () => ctx && !muted && [0, 0.6, 1.2, 1.8].forEach((at) => noise('bandpass', 2400, 0.35, 0.3, { at, attack: 0.15 })),
  calm: () => ctx && !muted && [220, 277, 330, 440].forEach((f, i) => tone('sine', f, 3, 0.12, { at: i * 0.25, attack: 0.5 })),
};
