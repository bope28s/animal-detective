/* Web Audio API로 만드는 0KB 효과음. 외부 음원 파일 없음. */
let ctx: AudioContext | null = null;
let muted = false;

try {
  muted = localStorage.getItem('ad.muted') === '1';
} catch {
  muted = false;
}

function ac(): AudioContext | null {
  if (muted) return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function isMuted() {
  return muted;
}

export function setMuted(next: boolean) {
  muted = next;
  try {
    localStorage.setItem('ad.muted', next ? '1' : '0');
  } catch {
    /* ignore */
  }
  if (next && ctx) {
    void ctx.suspend();
  }
}

interface ToneOpts {
  freq: number;
  dur?: number;
  type?: OscillatorType;
  gain?: number;
  delay?: number;
  sweepTo?: number;
}

function tone({ freq, dur = 0.16, type = 'sine', gain = 0.16, delay = 0, sweepTo }: ToneOpts) {
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (sweepTo) osc.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur = 0.2, gain = 0.08, delay = 0) {
  const a = ac();
  if (!a) return;
  const frames = Math.floor(a.sampleRate * dur);
  const buffer = a.createBuffer(1, frames, a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / frames) ** 2;
  }
  const src = a.createBufferSource();
  src.buffer = buffer;
  const g = a.createGain();
  g.gain.value = gain;
  const filter = a.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1800;
  src.connect(filter).connect(g).connect(a.destination);
  src.start(a.currentTime + delay);
}

export const sfx = {
  tap() {
    tone({ freq: 660, dur: 0.06, type: 'triangle', gain: 0.08 });
  },
  magnify() {
    noise(0.26, 0.05);
    tone({ freq: 320, dur: 0.2, type: 'sine', gain: 0.07, sweepTo: 720 });
  },
  click() {
    tone({ freq: 1200, dur: 0.05, type: 'square', gain: 0.06 });
    tone({ freq: 300, dur: 0.08, type: 'square', gain: 0.05, delay: 0.05 });
  },
  clue() {
    [784, 988, 1319].forEach((f, i) => tone({ freq: f, dur: 0.22, type: 'sine', gain: 0.12, delay: i * 0.07 }));
  },
  wrong() {
    tone({ freq: 190, dur: 0.3, type: 'sawtooth', gain: 0.12, sweepTo: 120 });
    tone({ freq: 128, dur: 0.34, type: 'square', gain: 0.08, delay: 0.05 });
  },
  win() {
    [523, 659, 784, 1047, 1319].forEach((f, i) =>
      tone({ freq: f, dur: 0.34, type: 'triangle', gain: 0.14, delay: i * 0.1 }),
    );
    noise(0.5, 0.03, 0.4);
  },
  penalty() {
    tone({ freq: 320, dur: 0.5, type: 'sawtooth', gain: 0.09, sweepTo: 160 });
  },
};
