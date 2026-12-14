export type NoiseKind = 'brown' | 'pink' | 'white' | 'green';

export type NoiseLevels = Record<NoiseKind, number>;

export interface NoiseSpec {
  id: NoiseKind;
  name: string;
  slope: string;
  character: string;
  officeUse: string;
  limits: string;
}

export interface NoisePreset {
  id: string;
  label: string;
  levels: NoiseLevels;
}

export const NOISE_KINDS: readonly NoiseKind[] = ['brown', 'pink', 'white', 'green'] as const;

export const NOISE_SPECS: readonly NoiseSpec[] = [
  {
    id: 'brown',
    name: 'Brown Noise',
    slope: '-6 dB/octave',
    character: 'Deep, low-frequency rumble (like distant thunder or heavy rainfall).',
    officeUse: 'Masking low-frequency HVAC hum, traffic rumble, or sharp room contrast during deep focus.',
    limits: 'Less effective at masking high-pitched keyboard clicks or nearby voices unless blended with pink or green noise.',
  },
  {
    id: 'pink',
    name: 'Pink Noise',
    slope: '-3 dB/octave',
    character: 'Balanced, equal energy per octave (like steady rain or rustling leaves).',
    officeUse: 'General-purpose speech and office-chatter masking with a softer treble than white noise.',
    limits: 'Can still feel slightly bright on sensitive headphones if master volume is set too high.',
  },
  {
    id: 'white',
    name: 'White Noise',
    slope: '0 dB/octave',
    character: 'Flat spectral density across all frequencies (like analog radio static or a box fan).',
    officeUse: 'Broadband masking of sudden high-frequency clicks, notifications, or hallway noise.',
    limits: 'Sounds harsher and more fatiguing over long sessions than pink or brown noise at the same volume.',
  },
  {
    id: 'green',
    name: 'Green Noise',
    slope: 'Bandpass ~500 Hz',
    character: 'Mid-frequency emphasis centered around 500 Hz with rolled-off highs and sub-bass.',
    officeUse: 'Blending with brown noise to soften mid-range voice frequencies without high-frequency hiss.',
    limits: 'Not a formal physics standard like white/pink/brown; implementations vary by filter bandwidth.',
  },
] as const;

export const GREEN_FILTER_SPEC = {
  type: 'bandpass' as const,
  frequencyHz: 500,
  q: 0.7,
  gainCompensation: 1.35,
};

export const NOISE_PRESETS: readonly NoisePreset[] = [
  { id: 'brown', label: 'Brown Focus', levels: { brown: 65, pink: 0, white: 0, green: 0 } },
  { id: 'pink', label: 'Pink Steady', levels: { brown: 0, pink: 60, white: 0, green: 0 } },
  { id: 'green', label: 'Green Mid', levels: { brown: 0, pink: 0, white: 0, green: 65 } },
  { id: 'white', label: 'White Mask', levels: { brown: 0, pink: 0, white: 45, green: 0 } },
  { id: 'office', label: 'Office Blend', levels: { brown: 45, pink: 35, white: 0, green: 20 } },
] as const;

export const DEFAULT_LEVELS: NoiseLevels = { ...NOISE_PRESETS[0].levels };
export const DEFAULT_MASTER_VOLUME = 50;
export const MAX_OUTPUT_GAIN = 0.85;
export const FADE_IN_SECONDS = 0.4;
export const FADE_OUT_SECONDS = 0.5;
export const TIMER_FADE_SECONDS = 6;

export const TIMER_MINUTES_OPTIONS = [0, 20, 25, 45, 60] as const;
export type TimerMinutes = (typeof TIMER_MINUTES_OPTIONS)[number];

export function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

/**
 * Perceptual quadratic gain curve with conservative ceiling to prevent clipping
 * when multiple channels are mixed simultaneously.
 */
export function channelGain(channelPct: number, masterPct: number, muted = false): number {
  if (muted) return 0;
  const c = clampPct(channelPct) / 100;
  const m = clampPct(masterPct) / 100;
  return Number((c * c * m * m * MAX_OUTPUT_GAIN).toFixed(6));
}

function applyLoopCrossfade(buffer: Float32Array): void {
  const n = buffer.length;
  const fadeLen = Math.min(Math.floor(n * 0.05), 2048);
  if (fadeLen < 2) return;
  for (let i = 0; i < fadeLen; i++) {
    const t = i / fadeLen;
    const tailIdx = n - fadeLen + i;
    buffer[tailIdx] = buffer[tailIdx] * (1 - t) + buffer[i] * t;
  }
}

/**
 * Fills a Float32Array with synthesized noise samples in [-1, 1].
 * Green noise uses white source samples intended to pass through GREEN_FILTER_SPEC.
 */
export function fillNoiseBuffer(
  kind: NoiseKind,
  output: Float32Array,
  rng: () => number = Math.random,
): Float32Array {
  const n = output.length;
  if (n === 0) return output;

  if (kind === 'white' || kind === 'green') {
    const scale = kind === 'green' ? 0.45 : 0.35;
    for (let i = 0; i < n; i++) {
      output[i] = (rng() * 2 - 1) * scale;
    }
    applyLoopCrossfade(output);
    return output;
  }

  if (kind === 'pink') {
    // Paul Kellet's refined 7-stage pink noise approximation (-3 dB/octave)
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < n; i++) {
      const white = rng() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
      b6 = white * 0.115926;
      output[i] = Math.max(-1, Math.min(1, sample));
    }
    applyLoopCrossfade(output);
    return output;
  }

  // Brown noise: leaky integrator (-6 dB/octave)
  let last = 0;
  for (let i = 0; i < n; i++) {
    const white = rng() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    output[i] = Math.max(-1, Math.min(1, last * 1.45));
  }
  applyLoopCrossfade(output);
  return output;
}

export interface SessionTimerState {
  durationMs: number;
  endAtMs: number | null;
}

export function createSessionTimer(minutes: TimerMinutes, nowMs: number): SessionTimerState {
  const durationMs = minutes > 0 ? minutes * 60_000 : 0;
  return {
    durationMs,
    endAtMs: durationMs > 0 ? nowMs + durationMs : null,
  };
}

export function getRemainingMs(state: SessionTimerState, nowMs: number): number {
  if (state.endAtMs === null) return 0;
  return Math.max(0, state.endAtMs - nowMs);
}

export function shouldStartTimerFade(state: SessionTimerState, nowMs: number): boolean {
  if (state.endAtMs === null) return false;
  const remaining = getRemainingMs(state, nowMs);
  return remaining > 0 && remaining <= TIMER_FADE_SECONDS * 1000;
}

export function isTimerExpired(state: SessionTimerState, nowMs: number): boolean {
  return state.endAtMs !== null && nowMs >= state.endAtMs;
}

export function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
