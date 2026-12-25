/**
 * What tells someone that rest is over: two soft knocks, like stone on stone, and a vibration.
 * The switch in Profile turns both off, on this device only.
 */
const OFF_KEY = 'obsidian_rest_alerts_off';

export function restAlertsOn(): boolean {
  try {
    return globalThis.localStorage?.getItem(OFF_KEY) !== '1';
  } catch {
    return true;
  }
}

export function setRestAlerts(on: boolean): void {
  try {
    if (on) globalThis.localStorage?.removeItem(OFF_KEY);
    else globalThis.localStorage?.setItem(OFF_KEY, '1');
  } catch {
    // Storage is blocked. The alert stays on.
  }
}

let audio: AudioContext | null = null;

/** Browsers only allow sound after a tap, so this runs on taps, before rest is over. */
export function readySound(): void {
  if (typeof AudioContext === 'undefined' || !restAlertsOn()) return;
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

export function playRestOver(): void {
  if (!restAlertsOn()) return;
  if (typeof navigator !== 'undefined') navigator.vibrate?.([180, 90, 180]);
  // A sound that can't play now must not play late, on the next tap
  if (audio?.state !== 'running') return;
  knock(audio, audio.currentTime + 0.01, 420);
  knock(audio, audio.currentTime + 0.2, 330);
}
