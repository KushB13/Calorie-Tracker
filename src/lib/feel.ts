/**
 * Everything the app does with vibration and sound. Phones without them stay silent, so there is
 * always something to see as well. One switch in Profile turns both off, on this device only.
 */
// Named for what the switch was first about. Kept, so nobody's choice is lost.
const OFF_KEY = 'obsidian_rest_alerts_off';

export function feelOn(): boolean {
  try {
    return globalThis.localStorage?.getItem(OFF_KEY) !== '1';
  } catch {
    return true;
  }
}

export function setFeel(on: boolean): void {
  try {
    if (on) globalThis.localStorage?.removeItem(OFF_KEY);
    else globalThis.localStorage?.setItem(OFF_KEY, '1');
  } catch {
    // Storage is blocked. It stays on.
  }
}

let audio: AudioContext | null = null;

/** Browsers only allow sound after a tap, so this runs on taps, before rest is over. */
export function readySound(): void {
  if (typeof AudioContext === 'undefined' || !feelOn()) return;
  try {
    // Plays along with someone's music instead of stopping it (Safari)
    const session = (navigator as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'ambient';
    audio ??= new AudioContext();
    if (audio.state !== 'running') audio.resume().catch(() => {});
  } catch {
    audio = null;
  }
}

export function releaseSound(): void {
  audio?.close().catch(() => {});
  audio = null;
}

function knock(ctx: AudioContext, at: number, pitch: number) {
  const tone = ctx.createOscillator();
  const level = ctx.createGain();
  tone.type = 'triangle';
  tone.frequency.setValueAtTime(pitch, at);
  tone.frequency.exponentialRampToValueAtTime(pitch * 0.6, at + 0.12);
  level.gain.setValueAtTime(0.0001, at);
  level.gain.exponentialRampToValueAtTime(0.5, at + 0.006);
  level.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
  tone.connect(level).connect(ctx.destination);
  tone.start(at);
  tone.stop(at + 0.22);
}

const BUZZ = { light: 12, strong: [180, 90, 180] };

/** Light: a finished set, something deleted. Strong: the end of rest, a record. */
export function buzz(strength: keyof typeof BUZZ): void {
  if (typeof navigator !== 'undefined' && feelOn()) navigator.vibrate?.(BUZZ[strength]);
}

/** Two soft knocks, like stone on stone, and a vibration. */
export function playRestOver(): void {
  if (!feelOn()) return;
  buzz('strong');
  // A sound that can't play now must not play late, on the next tap
  if (audio?.state !== 'running') return;
  knock(audio, audio.currentTime + 0.01, 420);
  knock(audio, audio.currentTime + 0.2, 330);
}
