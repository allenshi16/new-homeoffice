let ctx: AudioContext | null = null;

/** Must be called from a user gesture; browsers block audio before one. */
export function unlockAudio(): void {
  if (typeof window === 'undefined') return;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return;
  if (!ctx) ctx = new Ctor();
  if (ctx.state === 'suspended') void ctx.resume();
}

function tone(freq: number, startOffset: number, duration: number, peak: number): void {
  if (!ctx) return;
  const t0 = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.05);
}

/** Break starting: brighter, three notes, meant to cut through attention. */
export function playBreakChime(): void {
  if (!ctx) return;
  if (ctx.state === 'suspended') void ctx.resume();
  tone(880, 0, 0.22, 0.16);
  tone(1174, 0.18, 0.22, 0.16);
  tone(1568, 0.36, 0.34, 0.14);
}

/** Focus resuming: two soft notes, lower and shorter. */
export function playFocusChime(): void {
  if (!ctx) return;
  if (ctx.state === 'suspended') void ctx.resume();
  tone(523, 0, 0.2, 0.1);
  tone(392, 0.16, 0.3, 0.09);
}