import confetti from "canvas-confetti";

let ctx: AudioContext | null = null;
let muted = localStorage.getItem("juleol:muted") === "1";

export const isMuted = () => muted;
export function setMuted(value: boolean) {
  muted = value;
  localStorage.setItem("juleol:muted", value ? "1" : "0");
  if (value) stopSounds();
}

function audio() {
  if (muted) return null;
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

// All lyd går via én hovedkanal, så vi kan kutte alt som er planlagt (f.eks. ved «Hopp over»).
let master: GainNode | null = null;
function output(ac: AudioContext) {
  if (!master) {
    master = ac.createGain();
    master.connect(ac.destination);
  }
  return master;
}

/** Stopper all lyd som spilles eller er planlagt. */
export function stopSounds() {
  master?.disconnect();
  master = null;
}

function tone(freq: number, start: number, duration: number, type: OscillatorType = "triangle", volume = 0.18) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + start;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(output(ac));
  osc.start(t);
  osc.stop(t + duration + 0.05);
}

let noiseBuffer: AudioBuffer | null = null;

/** Filtrert støy – brukes til trommer og cymbal. */
function noiseHit(start: number, duration: number, volume: number, type: BiquadFilterType, freq: number) {
  const ac = audio();
  if (!ac) return;
  if (!noiseBuffer) {
    noiseBuffer = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const t = ac.currentTime + start;
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ac.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  src.connect(filter).connect(gain).connect(output(ac));
  src.start(t);
  src.stop(t + duration + 0.05);
}

function kick(start: number, volume = 0.5) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + start;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.frequency.setValueAtTime(160, t);
  osc.frequency.exponentialRampToValueAtTime(45, t + 0.25);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  osc.connect(gain).connect(output(ac));
  osc.start(t);
  osc.stop(t + 0.45);
}

/** Trommevirvel som går fortere og blir sterkere. Varighet i sekunder. */
export function playDrumroll(duration: number) {
  for (let t = 0; t < duration; ) {
    const p = t / duration;
    noiseHit(t, 0.09, 0.04 + 0.22 * p * p, "bandpass", 1700 + 600 * p);
    t += 0.08 - 0.045 * p;
  }
}

/** «Ta-da!» – nivå 1 (bronse) er lavere og mer beskjeden enn nivå 2 (sølv). */
export function playTada(level: 1 | 2) {
  const root = level === 1 ? 392 : 523.25;
  const chord = [root, root * 1.26, root * 1.5];
  kick(0, level === 1 ? 0.35 : 0.45);
  noiseHit(0, 0.5, 0.1, "highpass", 6000);
  chord.forEach((f) => tone(f, 0, 0.11, "sawtooth", 0.045));
  chord.forEach((f) => {
    tone(f, 0.15, 1.1, "sawtooth", 0.045);
    tone(f * 2, 0.15, 0.7, "sine", 0.03);
  });
}

/** Cymbalslag og «We Wish You a Merry Christmas» med bjeller. */
export function playWinner() {
  kick(0, 0.7);
  noiseHit(0, 2.2, 0.28, "highpass", 4500);
  const D = 587.33, E = 659.25, Fs = 739.99, G = 783.99, A = 880, B = 987.77, C = 1046.5;
  const beat = 0.3;
  // prettier-ignore
  const melody: [number, number][] = [
    [D, 1],
    [G, 1], [G, 0.5], [A, 0.5], [G, 0.5], [Fs, 0.5],
    [E, 1], [E, 1], [E, 1],
    [A, 1], [A, 0.5], [B, 0.5], [A, 0.5], [G, 0.5],
    [Fs, 1], [D, 1], [D, 1],
    [B, 1], [B, 0.5], [C, 0.5], [B, 0.5], [A, 0.5],
    [G, 1], [E, 1], [D, 0.5], [D, 0.5],
    [E, 1], [A, 1], [Fs, 1],
    [G, 3],
  ];
  let t = 0.5;
  for (const [f, len] of melody) {
    const d = len * beat;
    tone(f, t, d * 0.95, "triangle", 0.16);
    tone(f * 2, t, Math.min(d, 0.4), "sine", 0.04); // bjelleklang
    t += d;
  }
  // Avsluttende akkord
  [G / 2, B / 2, D].forEach((f) => tone(f, t - 3 * beat, 1.6, "sawtooth", 0.035));
  kick(t - 3 * beat, 0.4);
}

/** «Jingle bells, jingle bells, jingle all the way» */
export function playJingle() {
  const E = 659.25, G = 783.99, C = 523.25, D = 587.33;
  const notes: [number, number][] = [
    [E, 0.18], [E, 0.18], [E, 0.36],
    [E, 0.18], [E, 0.18], [E, 0.36],
    [E, 0.18], [G, 0.18], [C, 0.27], [D, 0.09], [E, 0.6],
  ];
  let t = 0;
  for (const [f, d] of notes) {
    tone(f, t, d * 0.95);
    tone(f * 2, t, d * 0.5, "sine", 0.04); // bjelleklang
    t += d;
  }
}

export function playPop() {
  tone(880, 0, 0.08, "sine", 0.12);
  tone(1320, 0.06, 0.12, "sine", 0.1);
}

export function playTick() {
  tone(1500, 0, 0.03, "square", 0.04);
}

export function playFanfare() {
  const C = 523.25, E = 659.25, G = 783.99, C2 = 1046.5;
  [[C, 0], [E, 0.15], [G, 0.3], [C2, 0.45]].forEach(([f, s]) => tone(f, s, 0.5, "sawtooth", 0.08));
  tone(C2, 0.75, 1.2, "triangle", 0.16);
}

const COLORS = ["#e63946", "#ffc93c", "#2ec4a6", "#fff8ee", "#4cc9f0"];

export function celebrate(intensity = 1) {
  const count = Math.round(160 * intensity);
  confetti({ particleCount: count, spread: 90, origin: { y: 0.65 }, colors: COLORS });
  setTimeout(() => confetti({ particleCount: count / 2, angle: 60, spread: 70, origin: { x: 0 }, colors: COLORS }), 250);
  setTimeout(() => confetti({ particleCount: count / 2, angle: 120, spread: 70, origin: { x: 1 }, colors: COLORS }), 400);
}

export function bigCelebration() {
  const end = Date.now() + 3500;
  (function frame() {
    confetti({ particleCount: 5, angle: 60, spread: 60, origin: { x: 0 }, colors: COLORS });
    confetti({ particleCount: 5, angle: 120, spread: 60, origin: { x: 1 }, colors: COLORS });
    if (Date.now() < end) requestAnimationFrame(frame);
  })();
}

/** Konfetti i medaljefarge fra et punkt (x: 0 = venstre, 1 = høyre). */
export function medalConfetti(color: string, x = 0.5, intensity = 1) {
  confetti({
    particleCount: Math.round(90 * intensity),
    spread: 70,
    startVelocity: 42,
    origin: { x, y: 0.7 },
    colors: [color, "#fff8ee"],
  });
}

/** Gullregn med stjerner for vinneren. */
export function goldShower() {
  const colors = ["#ffc93c", "#fff8ee", "#c98a00"];
  confetti({ particleCount: 220, spread: 130, startVelocity: 55, origin: { y: 0.6 }, colors, shapes: ["star", "circle"], scalar: 1.3 });
  const end = Date.now() + 4000;
  (function frame() {
    confetti({ particleCount: 4, angle: 60, spread: 60, origin: { x: 0 }, colors, shapes: ["star"] });
    confetti({ particleCount: 4, angle: 120, spread: 60, origin: { x: 1 }, colors, shapes: ["star"] });
    if (Date.now() < end) requestAnimationFrame(frame);
  })();
}

export function vibrate(pattern: number | number[] = 30) {
  if ("vibrate" in navigator) navigator.vibrate(pattern);
}
