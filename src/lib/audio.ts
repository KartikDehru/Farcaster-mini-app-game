let ctx: AudioContext | null = null;

function getCtx() {
  if (typeof window === "undefined") return null;
  if (!ctx) ctx = new AudioContext();
  return ctx;
}

function tone(
  freq: number,
  duration: number,
  type: OscillatorType = "sine",
  gain = 0.08,
) {
  const audio = getCtx();
  if (!audio) return;
  if (audio.state === "suspended") void audio.resume();

  const osc = audio.createOscillator();
  const amp = audio.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.value = gain;
  amp.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
  osc.connect(amp);
  amp.connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + duration);
}

export const sfx = {
  tap() {
    tone(520, 0.05, "triangle", 0.04);
  },
  good() {
    tone(640, 0.07, "sine", 0.07);
    tone(960, 0.09, "triangle", 0.04);
  },
  perfect() {
    tone(720, 0.06, "sine", 0.08);
    tone(1080, 0.1, "triangle", 0.05);
    tone(1440, 0.12, "sine", 0.03);
  },
  miss() {
    tone(180, 0.18, "sawtooth", 0.05);
  },
  over() {
    tone(220, 0.12, "sawtooth", 0.05);
    tone(140, 0.22, "triangle", 0.05);
  },
  start() {
    tone(420, 0.06, "triangle", 0.05);
    tone(630, 0.08, "sine", 0.04);
  },
};
