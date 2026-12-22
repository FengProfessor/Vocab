'use client';

const MUTE_KEY = 'lingopro:arena:muted:v1';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (isSoundMuted()) return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // ignore
  }
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.08,
  delaySec = 0,
): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playTileSelect(stepIndex: number): void {
  const scale = [392, 440, 493.88, 523.25, 587.33, 659.25, 783.99, 880];
  const freq = scale[Math.min(stepIndex, scale.length - 1)];
  playTone(freq, 0.09, 'triangle', 0.06);
}

export function playWordCrush(combo: number, isSpecial = false): void {
  const base = 523.25 + Math.min(combo, 6) * 45;
  playTone(base, 0.14, 'triangle', 0.09, 0);
  playTone(base * 1.25, 0.16, 'sine', 0.09, 0.06);
  playTone(base * 1.5, 0.22, 'sine', 0.1, 0.12);
  if (isSpecial) {
    playTone(base * 2, 0.26, 'triangle', 0.08, 0.17);
  }
}

export function playInvalid(): void {
  playTone(210, 0.12, 'sawtooth', 0.05, 0);
  playTone(165, 0.16, 'sawtooth', 0.05, 0.07);
}

export function playOpponentAttack(): void {
  playTone(310, 0.14, 'square', 0.04, 0);
  playTone(240, 0.2, 'square', 0.04, 0.1);
}

export function playVictory(): void {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
    playTone(f, 0.28, 'triangle', 0.1, idx * 0.09);
  });
}

export function playDefeat(): void {
  [392, 349.23, 311.13, 261.63].forEach((f, idx) => {
    playTone(f, 0.26, 'sine', 0.08, idx * 0.11);
  });
}

export function playTick(): void {
  playTone(880, 0.045, 'sine', 0.035);
}
