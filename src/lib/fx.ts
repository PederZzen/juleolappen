import confetti from "canvas-confetti";

let ctx: AudioContext | null = null;
let muted = localStorage.getItem("juleol:muted") === "1";

export const isMuted = () => muted;
export function setMuted(value: boolean) {
  muted = value;
  localStorage.setItem("juleol:muted", value ? "1" : "0");
}

function audio() {
  if (muted) return null;
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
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
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + duration + 0.05);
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

export function vibrate(pattern: number | number[] = 30) {
  if ("vibrate" in navigator) navigator.vibrate(pattern);
}
