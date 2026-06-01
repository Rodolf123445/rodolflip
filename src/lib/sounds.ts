// Web Audio synthesized sounds — no asset files required.
let ctx: AudioContext | null = null;
const getCtx = () => {
  if (typeof window === 'undefined') return null;
  if (!ctx) ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
  return ctx;
};

const tone = (freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.15) => {
  const c = getCtx();
  if (!c) return;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.value = gain;
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  osc.connect(g).connect(c.destination);
  osc.start();
  osc.stop(c.currentTime + dur);
};

const sweep = (from: number, to: number, dur: number, type: OscillatorType = 'sawtooth') => {
  const c = getCtx();
  if (!c) return;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, c.currentTime);
  osc.frequency.exponentialRampToValueAtTime(to, c.currentTime + dur);
  g.gain.value = 0.12;
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  osc.connect(g).connect(c.destination);
  osc.start();
  osc.stop(c.currentTime + dur);
};

export const sounds = {
  // Selección: dos notas tipo "ding" cortas y limpias
  select: () => {
    tone(880, 0.05, 'sine', 0.06);
    setTimeout(() => tone(1320, 0.08, 'sine', 0.05), 40);
  },
  // Inicio del upgrade: barrido ascendente suave
  start: () => sweep(320, 880, 0.35, 'sine'),
  // Tick durante el spin
  spin: () => tone(660, 0.04, 'sine', 0.04),
  // Win: arpegio Do-Mi-Sol-Do (acorde mayor brillante)
  win: () => {
    tone(523, 0.14, 'sine', 0.1);
    setTimeout(() => tone(659, 0.14, 'sine', 0.1), 90);
    setTimeout(() => tone(784, 0.14, 'sine', 0.1), 180);
    setTimeout(() => tone(1047, 0.32, 'sine', 0.11), 270);
  },
  // Lose: descenso grave
  lose: () => sweep(330, 130, 0.4, 'sine'),
  // Vender: chime estilo "cash" — dos notas descendentes brillantes
  sell: () => {
    tone(1175, 0.1, 'sine', 0.09);
    setTimeout(() => tone(880, 0.18, 'sine', 0.09), 80);
    setTimeout(() => tone(659, 0.22, 'triangle', 0.06), 200);
  },
};
