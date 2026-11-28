// All sounds are synthesized locally. No audio fetch or microphone access is needed.
const preferenceKey = 'toast-sunshine.audio.v1';
const defaults = { music: true, ambience: true, effects: true };
const levels = { music: 0.22, ambience: 0.18, effects: 0.43 };
const random = (min, max) => min + Math.random() * (max - min);
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

function readPreferences() {
  let values = {};
  try {
    values = JSON.parse(localStorage.getItem(preferenceKey)) || {};
  } catch {}
  return Object.fromEntries(
    Object.keys(defaults).map((key) => [
      key,
      typeof values[key] === 'boolean' ? values[key] : defaults[key],
    ]),
  );
}

const preferences = readPreferences();
const channels = {};
const lastPlayed = new Map();
const plucks = new Map();
let context, noiseBuffer, heater, pulseTimer;
let unlocked = false;
let phrase = 0;
let nextBeat = 0;
let nextBird = 0;
const pageVisible = () => typeof document === 'undefined' || !document.hidden;

function applyVolume(channel) {
  if (!context) return;
  const volume = channels[channel].gain;
  const now = context.currentTime;
  volume.cancelScheduledValues(now);
  volume.setTargetAtTime(preferences[channel] ? levels[channel] : 0, now, 0.018);
}

function init() {
  const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Context) return false;
  context = new Context({ latencyHint: 'interactive' });
  // Guard against layering transients when several particles land together.
  const compressor = context.createDynamicsCompressor();
  compressor.threshold.value = -15;
  compressor.ratio.value = 3;
  compressor.connect(context.destination);
  for (const name of Object.keys(preferences)) {
    channels[name] = context.createGain();
    channels[name].gain.value = preferences[name] ? levels[name] : 0;
    channels[name].connect(compressor);
  }
  noiseBuffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const samples = noiseBuffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = random(-1, 1);
  return true;
}

function output(channel, pan = 0) {
  if (!pan || !context.createStereoPanner) return channels[channel];
  const panner = context.createStereoPanner();
  panner.pan.value = pan;
  panner.connect(channels[channel]);
  return panner;
}

function envelope(t, length, level, attack) {
  const gain = context.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(level, t + Math.min(attack, length * 0.4));
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  return gain;
}

function grain(
  t,
  length,
  frequency,
  level,
  { q = 0.7, type = 'bandpass', channel = 'effects', pan = 0, attack = 0.003 } = {},
) {
  const source = context.createBufferSource();
  source.buffer = noiseBuffer;
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  const gain = envelope(t, length, level, attack);
  source.connect(filter).connect(gain).connect(output(channel, pan));
  source.start(t, random(0, Math.max(0, noiseBuffer.duration - length - 0.02)), length);
}

function tone(
  t,
  length,
  frequency,
  level,
  { end = frequency, pan = 0, channel = 'effects', attack = 0.004 } = {},
) {
  const osc = context.createOscillator();
  osc.frequency.setValueAtTime(frequency, t);
  osc.frequency.exponentialRampToValueAtTime(end, t + length);
  const gain = envelope(t, length, level, attack);
  osc.connect(gain).connect(output(channel, pan));
  osc.start(t);
  osc.stop(t + length + 0.01);
}

function contact(t, low, softness) {
  tone(t, 0.095, low, 0.42 * softness, { end: low * 0.63 });
  grain(t, 0.06, low * 3.3, softness, { type: 'lowpass' });
}

// Several inharmonic, damped modes produce a small physical bell or ceramic tap.
function chime(t, base, level, decay) {
  [
    [1, 1, 1],
    [2.67, 0.19, 0.66],
    [4.12, 0.09, 0.32],
  ].forEach(([ratio, amp, tail]) => tone(t, decay * tail, base * ratio, level * amp));
}

function crack(t, count, brightness) {
  for (let i = 0; i < count; i++) {
    const at = t + i * random(0.008, 0.016);
    grain(at, random(0.014, 0.035), random(1250, 4100) * brightness, random(0.16, 0.48));
  }
}

function playEffect(name, t) {
  switch (name) {
    case 'bread':
      contact(t, 145, 0.75);
      crack(t + 0.018, 3, 0.63);
      break;
    case 'press':
      contact(t, 180, 0.62);
      grain(t + 0.037, 0.055, 1780, 0.29);
      contact(t + 0.072, 235, 0.52);
      break;
    case 'heat':
      grain(t, 0.47, 1270, 0.095, { attack: 0.08 });
      break;
    case 'pop':
      stopHeat();
      contact(t, 155, 0.52);
      grain(t + 0.015, 0.09, 880, 0.37);
      chime(t + 0.065, 1038, 0.24, 0.85);
      break;
    case 'jar':
      grain(t, 0.09, 1550, 0.31, { attack: 0.022 });
      tone(t + 0.074, 0.085, 540, 0.19, { end: 305 });
      break;
    case 'spread':
      grain(t, random(0.115, 0.17), random(690, 1220), 0.27, { attack: 0.035, q: 0.48 });
      grain(t + 0.028, 0.1, 2430, 0.067, { attack: 0.035 });
      break;
    case 'place':
      contact(t, random(160, 220), 0.43);
      break;
    case 'sprinkle':
      for (let i = 0; i < 7; i++)
        grain(
          t + i * 0.014 + random(0, 0.006),
          random(0.016, 0.044),
          random(1720, 5400),
          random(0.09, 0.19),
          { pan: random(-0.22, 0.22) },
        );
      break;
    case 'cut':
      contact(t, 293, 0.72);
      grain(t + 0.01, 0.065, 2030, 0.33);
      break;
    case 'plate':
      chime(t, random(1230, 1390), 0.14, 0.37);
      contact(t + 0.012, 190, 0.27);
      break;
    case 'bite':
      crack(t, 10, 1);
      grain(t + 0.04, 0.17, 1250, 0.53, { q: 0.4 });
      crack(t + 0.17, 4, 0.55);
      break;
    case 'sip':
      grain(t, 0.24, 750, 0.23, { attack: 0.07 });
      tone(t + 0.12, 0.07, 470, 0.065, { end: 335 });
      break;
    case 'save':
      [69, 76].forEach((midi, i) => strum(t + i * 0.105, midi, 0.41, 'effects'));
      break;
    case 'unlock':
      [64, 69, 73, 76].forEach((midi, i) => strum(t + i * 0.105, midi, 0.39, 'effects'));
      break;
  }
}

// A plucked string's filtered delay line develops its own overtone decay.
function stringBuffer(midi) {
  if (plucks.has(midi)) return plucks.get(midi);
  const rate = context.sampleRate;
  const period = rate / hz(midi) - 0.5;
  const delay = Math.floor(period);
  const fraction = period - delay;
  const buffer = context.createBuffer(1, Math.ceil(rate * 2.5), rate);
  const data = buffer.getChannelData(0);
  let previous = 0;
  for (let i = 0; i <= delay; i++) {
    previous = previous * 0.66 + random(-0.43, 0.43);
    data[i] = previous * Math.sin((Math.PI * (i + 1)) / (delay + 2));
  }
  let dc = 0;
  for (let i = 0; i <= delay; i++) dc += data[i];
  dc /= delay + 1;
  for (let i = 0; i <= delay; i++) data[i] -= dc;
  for (let i = delay + 1; i < data.length; i++) {
    const a = (data[i - delay] + data[i - delay - 1]) * 0.5;
    const b = i === delay + 1 ? a : (data[i - delay - 1] + data[i - delay - 2]) * 0.5;
    data[i] = (a * (1 - fraction) + b * fraction) * 0.991;
  }
  // Taper release before the sample ends.
  const tail = Math.ceil(rate * 0.09);
  for (let i = 0; i < tail; i++) data[data.length - tail + i] *= (tail - i) / tail;
  plucks.set(midi, buffer);
  return buffer;
}

function strum(t, midi, level, channel = 'music', pan = 0) {
  const source = context.createBufferSource();
  source.buffer = stringBuffer(midi);
  const gain = context.createGain();
  gain.gain.value = level;
  source.connect(gain).connect(output(channel, pan));
  source.start(t);
}

// Eight bars of fingerpicked major sevenths in D, at an unhurried 68 BPM.
const bars = [
  [50, 57, 66, 61, 69, 66],
  [47, 54, 62, 57, 66, 62],
  [43, 55, 62, 59, 66, 62],
  [45, 57, 64, 59, 68, 64],
  [50, 57, 64, 61, 66, 69],
  [42, 54, 61, 57, 66, 61],
  [43, 55, 62, 59, 67, 62],
  [45, 52, 61, 57, 64, 61],
];
const beats = [0, 0.51, 1.03, 1.54, 2.51, 3.43];
const quarter = 60 / 68;
function musicBar(t) {
  bars[phrase++ % bars.length].forEach((midi, i) => {
    strum(
      t + beats[i] * quarter + random(0, 0.009),
      midi,
      (i === 0 ? 1.02 : 0.8) * random(0.85, 1),
      'music',
      i === 0 ? -0.1 : 0.12,
    );
  });
}

function birds(t) {
  const base = random(1800, 2350);
  const side = random(-0.65, 0.65);
  const count = Math.random() < 0.4 ? 2 : 3;
  for (let i = 0; i < count; i++) {
    const at = t + 0.19 * i;
    const osc = context.createOscillator();
    osc.frequency.setValueAtTime(base * 0.85, at);
    osc.frequency.exponentialRampToValueAtTime(base * random(1.22, 1.43), at + 0.042);
    osc.frequency.exponentialRampToValueAtTime(base * 0.99, at + 0.13);
    const gain = envelope(at, 0.14, random(0.074, 0.12), 0.027);
    osc.connect(gain).connect(output('ambience', side));
    osc.start(at);
    osc.stop(at + 0.15);
  }
}

function tick() {
  if (context?.state !== 'running' || !pageVisible()) return;
  const t = context.currentTime;
  if (preferences.music && t + 0.12 >= nextBeat) {
    const start = Math.max(t + 0.02, nextBeat);
    musicBar(start);
    nextBeat = start + 4 * quarter;
  }
  if (preferences.ambience && t >= nextBird) {
    birds(t + 0.015);
    nextBird = t + random(10, 22);
  }
}

function resetClock() {
  nextBeat = Math.max(context.currentTime + 0.12, nextBeat);
  nextBird = context.currentTime + random(2.4, 5.5);
  if (pulseTimer == null) pulseTimer = setInterval(tick, 85);
}

async function unlock() {
  try {
    if (!context && !init()) return false;
    if (!pageVisible()) return false;
    unlocked = true;
    if (context.state !== 'running') await context.resume();
    if (!pageVisible()) return false;
    if (pulseTimer == null) resetClock();
    return context.state === 'running';
  } catch {
    return false;
  }
}

function stopHeat() {
  if (!heater) return;
  const { source, gain } = heater;
  heater = undefined;
  const t = context.currentTime;
  gain.gain.cancelScheduledValues(t);
  gain.gain.setTargetAtTime(0, t, 0.032);
  try {
    source.stop(t + 0.16);
  } catch {}
}

function startHeat() {
  if (!preferences.effects || context?.state !== 'running' || heater || !pageVisible()) return;
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  source.buffer = noiseBuffer;
  source.loop = true;
  filter.type = 'bandpass';
  filter.frequency.value = 920;
  filter.Q.value = 0.42;
  gain.gain.value = 0;
  gain.gain.setTargetAtTime(0.085, context.currentTime, 0.21);
  source.connect(filter).connect(gain).connect(channels.effects);
  source.start();
  source.stop(context.currentTime + 15);
  heater = { source, gain };
  source.onended = () => {
    if (heater?.source === source) heater = undefined;
  };
}

const throttles = { spread: 0.09, sprinkle: 0.12, place: 0.045, bite: 0.13, sip: 0.13, heat: 0.35 };
function play(name) {
  if (!preferences.effects || context?.state !== 'running' || !pageVisible()) return;
  const t = context.currentTime;
  if (t - (lastPlayed.get(name) ?? -Infinity) < (throttles[name] || 0.03)) return;
  lastPlayed.set(name, t);
  playEffect(name, t + 0.004);
}

function set(channel, value) {
  if (!Object.hasOwn(defaults, channel)) return;
  preferences[channel] = !!value;
  if (context && !value && channel === 'effects') stopHeat();
  applyVolume(channel);
  try {
    localStorage.setItem(preferenceKey, JSON.stringify(preferences));
  } catch {}
}

function pause() {
  if (pulseTimer != null) clearInterval(pulseTimer);
  pulseTimer = undefined;
  stopHeat();
  if (context?.state === 'running') context.suspend().catch(() => {});
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
    else if (unlocked) unlock();
  });
  globalThis.addEventListener?.('pagehide', pause);
  globalThis.addEventListener?.('pageshow', () => {
    if (unlocked && pageVisible()) unlock();
  });
}

export const sound = {
  unlock,
  play,
  set,
  startHeat,
  stopHeat,
  get settings() {
    return { ...preferences };
  },
};
