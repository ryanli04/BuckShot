import { getProgress } from './storage';

let ctx: AudioContext | null = null;
const pulses = new Map<number, PeriodicWave>();

// Narrow pulse waves (12.5% / 25% duty) are what give NES-style chip sounds their bite.
function pulseWave(c: AudioContext, duty: number) {
  let w = pulses.get(duty);
  if (!w) {
    const n = 32;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    for (let k = 1; k < n; k++) {
      real[k] = Math.sin(2 * Math.PI * k * duty) / (Math.PI * k);
      imag[k] = (1 - Math.cos(2 * Math.PI * k * duty)) / (Math.PI * k);
    }
    w = c.createPeriodicWave(real, imag);
    pulses.set(duty, w);
  }
  return w;
}

type Voice = OscillatorType | number;

function tone(freqs: number[], dur = 0.09, voice: Voice = 'square', gain = 0.04) {
  if (!getProgress().settings.sound) return;
  try {
    ctx ??= new AudioContext();
    const c = ctx;
    const t0 = c.currentTime;
    freqs.forEach((f, i) => {
      if (!f) return;
      const o = c.createOscillator();
      const g = c.createGain();
      if (typeof voice === 'number') o.setPeriodicWave(pulseWave(c, voice));
      else o.type = voice;
      o.frequency.value = f;
      const start = t0 + i * dur;
      // hard-gated envelope: chip sounds cut off rather than fade
      g.gain.setValueAtTime(gain, start);
      g.gain.setValueAtTime(gain, start + dur * 0.85);
      g.gain.linearRampToValueAtTime(0, start + dur);
      o.connect(g).connect(c.destination);
      o.start(start);
      o.stop(start + dur);
    });
  } catch { /* audio unavailable */ }
}

const arcade = () => getProgress().settings.style === 'arcade';

export const sfx = {
  correct: () => (arcade() ? tone([988, 1319, 1319], 0.055, 0.25, 0.05) : tone([660, 990], 0.07)),
  wrong: () => (arcade() ? tone([233, 175, 131], 0.09, 0.5, 0.06) : tone([180, 120], 0.12, 'sawtooth', 0.05)),
  combo: () => (arcade() ? tone([523, 659, 784, 1047, 1319], 0.045, 0.125, 0.045) : tone([660, 880, 1320], 0.06)),
  over: () => (arcade() ? tone([784, 740, 698, 659, 0, 523, 392, 262], 0.12, 0.25, 0.05) : tone([440, 330, 220, 110], 0.14, 'triangle', 0.06)),
  start: () => { if (arcade()) tone([988, 1319, 1319, 1319], 0.06, 0.25, 0.05); },
  highScore: () => { if (arcade()) tone([523, 659, 784, 1047, 0, 784, 1047, 1047], 0.08, 0.125, 0.05); },
};
