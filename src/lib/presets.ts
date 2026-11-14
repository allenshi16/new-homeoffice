export interface Preset {
  id: string;
  label: string;
  focusMs: number;
  breakMs: number;
  blurb: string;
}

const MIN = 60_000;

export const PRESETS: Preset[] = [
  {
    id: '20-20-20',
    label: '20-20-20',
    focusMs: 20 * MIN,
    breakMs: 20_000,
    blurb: 'Every 20 minutes, look at something 20 feet away for 20 seconds.',
  },
  {
    id: '30-5',
    label: '30 / 5',
    focusMs: 30 * MIN,
    breakMs: 5 * MIN,
    blurb: 'A longer stretch of focus with a real stand-up break.',
  },
  {
    id: '50-10',
    label: '50 / 10',
    focusMs: 50 * MIN,
    breakMs: 10 * MIN,
    blurb: 'Deep-work blocks. Best when you can protect the hour.',
  },
  {
    id: 'pomodoro',
    label: 'Pomodoro',
    focusMs: 25 * MIN,
    breakMs: 5 * MIN,
    blurb: 'The classic 25-minute sprint, five minutes off.',
  },
];

export const CUSTOM_ID = 'custom';

export function findPreset(id: string): Preset | undefined {
  return PRESETS.find((p) => p.id === id);
}

export function resolveDurations(
  presetId: string,
  customFocusMin: number,
  customBreakMin: number,
): { focusMs: number; breakMs: number } {
  const preset = findPreset(presetId);
  if (preset) return { focusMs: preset.focusMs, breakMs: preset.breakMs };
  return {
    focusMs: Math.max(1, Math.round(customFocusMin)) * MIN,
    breakMs: Math.max(5, Math.round(customBreakMin * 60)) * 1000,
  };
}