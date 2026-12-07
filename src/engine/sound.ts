/** Tiny synthesized sound effects — no audio files needed. */
import { useSettings } from '../store/settings';

let ctx: AudioContext | null = null;
function ac(): AudioContext | null {
  if (!useSettings.getState().sound) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return null; }
}

function tone(freq: number, dur: number, opts: { type?: OscillatorType; delay?: number; vol?: number; slide?: number } = {}) {
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + (opts.delay ?? 0);
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = opts.type ?? 'sine';
  o.frequency.setValueAtTime(freq, t0);
  if (opts.slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * opts.slide), t0 + dur);
  const v = (opts.vol ?? 0.2) * useSettings.getState().volume;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function noise(dur: number, vol = 0.25) {
  const a = ac();
  if (!a) return;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const src = a.createBufferSource();
  const g = a.createGain();
  const f = a.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 1200;
  g.gain.value = vol * useSettings.getState().volume;
  src.buffer = buf;
  src.connect(f).connect(g).connect(a.destination);
  src.start();
}

export const sfx = {
  click: () => tone(660, 0.05, { type: 'triangle', vol: 0.08 }),
  flip: () => tone(420, 0.08, { type: 'triangle', vol: 0.08, slide: 1.6 }),
  correct: () => { tone(660, 0.12, { type: 'triangle' }); tone(990, 0.18, { type: 'triangle', delay: 0.08 }); },
  wrong: () => { tone(200, 0.22, { type: 'sawtooth', vol: 0.1, slide: 0.6 }); },
  combo: (n: number) => tone(500 + Math.min(n, 12) * 60, 0.1, { type: 'square', vol: 0.07 }),
  boom: () => { noise(0.35, 0.3); tone(120, 0.3, { slide: 0.4, vol: 0.2 }); },
  hit: () => { noise(0.12, 0.2); tone(300, 0.1, { type: 'square', vol: 0.08, slide: 0.5 }); },
  hurt: () => { tone(160, 0.3, { type: 'sawtooth', vol: 0.12, slide: 0.5 }); },
  tick: () => tone(1200, 0.03, { type: 'square', vol: 0.04 }),
  pop: () => tone(880, 0.06, { type: 'sine', vol: 0.12, slide: 1.8 }),
  levelUp: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, { type: 'triangle', delay: i * 0.09 })),
  win: () => [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, { type: 'triangle', delay: i * 0.08 })),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.25, { type: 'sawtooth', vol: 0.08, delay: i * 0.14 })),
  shoot: () => tone(900, 0.08, { type: 'square', vol: 0.05, slide: 0.3 }),
};
