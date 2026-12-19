export type FocusPresetId = 'pomodoro' | 'deep-work' | 'ultradian' | 'custom';
export type FocusPhase = 'focus' | 'short-break' | 'long-break';
export type FocusStatus = 'idle' | 'running' | 'paused';

export interface FocusTiming {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  roundsUntilLongBreak: number;
}

export interface FocusPreset extends FocusTiming {
  id: Exclude<FocusPresetId, 'custom'>;
  label: string;
  badge: string;
  description: string;
}

export interface FocusSettings {
  presetId: FocusPresetId;
  custom: FocusTiming;
  eyeBreakSync: boolean;
  sound: boolean;
  volume: number;
}

export interface FocusLogEntry {
  id: string;
  date: string;
  completedAt: string;
  task: string;
  mode: string;
  minutes: number;
}

export interface RhythmComparisonRow {
  rhythm: string;
  workBreak: string;
  bestFor: string;
  eyeBreakFit: string;
}

export const FOCUS_STORAGE_KEYS = {
  settings: 'ho.focus.settings',
  log: 'ho.focus.log',
} as const;

export const EYE_BREAK_INTERVAL_MS = 20 * 60_000;
export const EYE_BREAK_DURATION_MS = 20_000;
export const EYE_BREAK_MIN_REMAINING_MS = 60_000;

export const FOCUS_PRESETS: readonly FocusPreset[] = [
  {
    id: 'pomodoro',
    label: 'Classic Pomodoro',
    badge: '25 / 5 · 15m long',
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    roundsUntilLongBreak: 4,
    description: '25 minutes focused work, 5-minute short breaks, and a 15-minute long break after 4 rounds.',
  },
  {
    id: 'deep-work',
    label: 'Deep Work',
    badge: '50 / 10',
    focusMinutes: 50,
    shortBreakMinutes: 10,
    longBreakMinutes: 20,
    roundsUntilLongBreak: 3,
    description: '50 minutes of uninterrupted work followed by a 10-minute reset, with a 20-minute break every 3 rounds.',
  },
  {
    id: 'ultradian',
    label: 'Ultradian',
    badge: '90 / 20',
    focusMinutes: 90,
    shortBreakMinutes: 20,
    longBreakMinutes: 20,
    roundsUntilLongBreak: 2,
    description: '90-minute extended focus blocks paired with 20-minute recovery breaks for complex creative or coding work.',
  },
] as const;

export const RHYTHM_COMPARISON: readonly RhythmComparisonRow[] = [
  {
    rhythm: 'Classic Pomodoro',
    workBreak: '25 / 5 (15m after 4)',
    bestFor: 'Starting tasks you have been putting off, admin work, and steady momentum.',
    eyeBreakFit: 'One optional 20-second distance glance at minute 20, then a full 5-minute screen break at minute 25.',
  },
  {
    rhythm: 'Deep Work',
    workBreak: '50 / 10',
    bestFor: 'Writing, coding, analysis, and meetings-free blocks where 25 minutes feels too short.',
    eyeBreakFit: 'Enable 20-20-20 Eye-Break Sync for gentle 20-second look-aways at minutes 20 and 40 without stopping your clock.',
  },
  {
    rhythm: '52 / 17 Rule',
    workBreak: '52 / 17 (use Custom)',
    bestFor: 'High-intensity work sprints followed by a genuine walk away from the desk.',
    eyeBreakFit: 'Set Custom to 52/17 with Eye-Break Sync on to get visual resets at minutes 20 and 40.',
  },
  {
    rhythm: 'Ultradian',
    workBreak: '90 / 20',
    bestFor: 'Long architecture, design, or research sessions that need extended uninterrupted context.',
    eyeBreakFit: 'Strongly pair with Eye-Break Sync so your eyes still relax at minutes 20, 40, 60, and 80.',
  },
] as const;

export const DEFAULT_CUSTOM_TIMING: FocusTiming = {
  focusMinutes: 52,
  shortBreakMinutes: 17,
  longBreakMinutes: 20,
  roundsUntilLongBreak: 3,
};

export const DEFAULT_FOCUS_SETTINGS: FocusSettings = {
  presetId: 'pomodoro',
  custom: { ...DEFAULT_CUSTOM_TIMING },
  eyeBreakSync: true,
  sound: true,
  volume: 60,
};

export function clampInt(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function sanitizeTiming(input: Partial<FocusTiming> | undefined): FocusTiming {
  return {
    focusMinutes: clampInt(Number(input?.focusMinutes), 1, 180, DEFAULT_CUSTOM_TIMING.focusMinutes),
    shortBreakMinutes: clampInt(Number(input?.shortBreakMinutes), 1, 60, DEFAULT_CUSTOM_TIMING.shortBreakMinutes),
    longBreakMinutes: clampInt(Number(input?.longBreakMinutes), 1, 60, DEFAULT_CUSTOM_TIMING.longBreakMinutes),
    roundsUntilLongBreak: clampInt(Number(input?.roundsUntilLongBreak), 2, 8, DEFAULT_CUSTOM_TIMING.roundsUntilLongBreak),
  };
}

export function resolveTiming(settings: FocusSettings): FocusTiming {
  if (settings.presetId === 'custom') {
    return sanitizeTiming(settings.custom);
  }
  const preset = FOCUS_PRESETS.find((p) => p.id === settings.presetId) ?? FOCUS_PRESETS[0];
  return {
    focusMinutes: preset.focusMinutes,
    shortBreakMinutes: preset.shortBreakMinutes,
    longBreakMinutes: preset.longBreakMinutes,
    roundsUntilLongBreak: preset.roundsUntilLongBreak,
  };
}

export function phaseDurationMs(phase: FocusPhase, timing: FocusTiming): number {
  if (phase === 'focus') return timing.focusMinutes * 60_000;
  if (phase === 'long-break') return timing.longBreakMinutes * 60_000;
  return timing.shortBreakMinutes * 60_000;
}

export function phaseLabel(phase: FocusPhase): string {
  if (phase === 'focus') return 'Focus';
  if (phase === 'long-break') return 'Long Break';
  return 'Short Break';
}

export function presetModeLabel(settings: FocusSettings): string {
  const t = resolveTiming(settings);
  if (settings.presetId === 'custom') {
    return `Custom (${t.focusMinutes}/${t.shortBreakMinutes})`;
  }
  const preset = FOCUS_PRESETS.find((p) => p.id === settings.presetId) ?? FOCUS_PRESETS[0];
  return `${preset.label} (${t.focusMinutes}/${t.shortBreakMinutes})`;
}

export function nextPhaseTransition(
  currentPhase: FocusPhase,
  completedFocusRounds: number,
  timing: FocusTiming,
): { nextPhase: FocusPhase; completedFocusRounds: number } {
  if (currentPhase === 'focus') {
    const nextCompleted = completedFocusRounds + 1;
    const isLong = nextCompleted % timing.roundsUntilLongBreak === 0;
    return {
      nextPhase: isLong ? 'long-break' : 'short-break',
      completedFocusRounds: nextCompleted,
    };
  }
  return {
    nextPhase: 'focus',
    completedFocusRounds,
  };
}

/**
 * Checks whether a 20-20-20 micro eye-break cue should fire during a focus block.
 * Returns the new cue index (1, 2, 3...) when triggered, or null otherwise.
 * Never triggers within the final minute of a focus block so it does not collide
 * with the main session end.
 */
export function checkEyeBreakCue(
  phase: FocusPhase,
  enabled: boolean,
  elapsedMs: number,
  remainingMs: number,
  lastCueIndex: number,
): number | null {
  if (!enabled || phase !== 'focus') return null;
  if (remainingMs < EYE_BREAK_MIN_REMAINING_MS) return null;
  const cueIndex = Math.floor(elapsedMs / EYE_BREAK_INTERVAL_MS);
  if (cueIndex >= 1 && cueIndex > lastCueIndex) {
    return cueIndex;
  }
  return null;
}

export function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatTabTitle(
  status: FocusStatus,
  phase: FocusPhase,
  remainingMs: number,
  baseTitle: string,
): string {
  if (status === 'idle') return baseTitle;
  const clock = formatClock(remainingMs);
  const label = phaseLabel(phase);
  return status === 'paused' ? `${clock} (Paused) · ${label}` : `${clock} · ${label}`;
}

export function localDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createLogEntry(params: {
  now?: Date;
  task: string;
  mode: string;
  minutes: number;
}): FocusLogEntry {
  const now = params.now ?? new Date();
  const cleanTask = params.task.trim().slice(0, 120) || 'Untitled focus session';
  return {
    id: `${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`,
    date: localDateKey(now),
    completedAt: now.toISOString(),
    task: cleanTask,
    mode: params.mode,
    minutes: clampInt(params.minutes, 1, 180, 25),
  };
}

export function summarizeLog(
  entries: readonly FocusLogEntry[],
  todayKey: string,
): { sessionsToday: number; minutesToday: number; totalSessions: number; totalMinutes: number } {
  let sessionsToday = 0;
  let minutesToday = 0;
  let totalMinutes = 0;
  for (const e of entries) {
    totalMinutes += e.minutes;
    if (e.date === todayKey) {
      sessionsToday += 1;
      minutesToday += e.minutes;
    }
  }
  return {
    sessionsToday,
    minutesToday,
    totalSessions: entries.length,
    totalMinutes,
  };
}

function escapeCsvCell(value: string | number): string {
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatLogCsv(entries: readonly FocusLogEntry[]): string {
  const header = 'date,completed_at,task,mode,duration_minutes';
  const rows = entries.map((e) =>
    [e.date, e.completedAt, e.task, e.mode, e.minutes].map(escapeCsvCell).join(','),
  );
  return [header, ...rows].join('\n');
}

export function loadFocusSettings(storage: Pick<Storage, 'getItem'> | null): FocusSettings {
  if (!storage) return { ...DEFAULT_FOCUS_SETTINGS, custom: { ...DEFAULT_CUSTOM_TIMING } };
  try {
    const raw = storage.getItem(FOCUS_STORAGE_KEYS.settings);
    if (!raw) return { ...DEFAULT_FOCUS_SETTINGS, custom: { ...DEFAULT_CUSTOM_TIMING } };
    const parsed = JSON.parse(raw) as Partial<FocusSettings>;
    const validPresets: FocusPresetId[] = ['pomodoro', 'deep-work', 'ultradian', 'custom'];
    const presetId = validPresets.includes(parsed.presetId as FocusPresetId)
      ? (parsed.presetId as FocusPresetId)
      : DEFAULT_FOCUS_SETTINGS.presetId;
    return {
      presetId,
      custom: sanitizeTiming(parsed.custom),
      eyeBreakSync: typeof parsed.eyeBreakSync === 'boolean' ? parsed.eyeBreakSync : DEFAULT_FOCUS_SETTINGS.eyeBreakSync,
      sound: typeof parsed.sound === 'boolean' ? parsed.sound : DEFAULT_FOCUS_SETTINGS.sound,
      volume: clampInt(Number(parsed.volume), 0, 100, DEFAULT_FOCUS_SETTINGS.volume),
    };
  } catch {
    return { ...DEFAULT_FOCUS_SETTINGS, custom: { ...DEFAULT_CUSTOM_TIMING } };
  }
}

export function saveFocusSettings(storage: Pick<Storage, 'setItem'> | null, settings: FocusSettings): void {
  if (!storage) return;
  try {
    storage.setItem(FOCUS_STORAGE_KEYS.settings, JSON.stringify(settings));
  } catch {
    // Ignore quota / privacy-mode errors
  }
}

export function loadFocusLog(storage: Pick<Storage, 'getItem'> | null): FocusLogEntry[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(FOCUS_STORAGE_KEYS.log);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is FocusLogEntry =>
          item &&
          typeof item.id === 'string' &&
          typeof item.date === 'string' &&
          typeof item.completedAt === 'string' &&
          typeof item.task === 'string' &&
          typeof item.mode === 'string' &&
          typeof item.minutes === 'number' &&
          Number.isFinite(item.minutes),
      )
      .slice(0, 500);
  } catch {
    return [];
  }
}

export function saveFocusLog(storage: Pick<Storage, 'setItem'> | null, entries: readonly FocusLogEntry[]): void {
  if (!storage) return;
  try {
    storage.setItem(FOCUS_STORAGE_KEYS.log, JSON.stringify(entries.slice(0, 500)));
  } catch {
    // Ignore quota / privacy-mode errors
  }
}
