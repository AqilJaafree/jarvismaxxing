"use client";

let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq: number, durationMs: number, type: OscillatorType = "sine", gainPeak = 0.05, delayMs = 0) {
  const audio = getCtx();
  if (!audio) return;
  const start = audio.currentTime + delayMs / 1000;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(gainPeak, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationMs / 1000);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(start);
  osc.stop(start + durationMs / 1000 + 0.02);
}

/** Three-note ascending boot chime, played on the first user gesture. */
export function playBoot() {
  tone(440, 110, "sine", 0.04);
  tone(660, 130, "sine", 0.04, 100);
  tone(880, 170, "sine", 0.05, 220);
}

let booted = false;
/** Plays the boot chime exactly once per page load (needs a user gesture to unlock audio). */
export function playBootOnce() {
  if (booted) return;
  booted = true;
  playBoot();
}

export function playListenStart() {
  tone(880, 90, "sine", 0.05);
}

export function playListenStop() {
  tone(440, 90, "sine", 0.05);
}

export function playConfirm() {
  tone(660, 90, "triangle", 0.05);
  tone(990, 140, "triangle", 0.06, 90);
}

export function playError() {
  tone(220, 220, "sawtooth", 0.05);
}

/** Bright three-note flourish for "found a cheaper seller" moments. */
export function playArbitrage() {
  tone(523.25, 80, "sine", 0.04);
  tone(659.25, 80, "sine", 0.04, 80);
  tone(783.99, 130, "sine", 0.05, 160);
}
