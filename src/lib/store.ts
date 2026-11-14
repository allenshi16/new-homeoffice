export interface Settings {
  presetId: string;
  customFocusMin: number;
  customBreakMin: number;
  sound: boolean;
  notify: boolean;
  autoContinue: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  presetId: '20-20-20',
  customFocusMin: 25,
  customBreakMin: 5,
  sound: true,
  notify: false,
  autoContinue: true,
};

export function loadSettings(key: string): Settings {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<Settings>) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(key: string, settings: Settings): void {
  try {
    localStorage.setItem(key, JSON.stringify(settings));
  } catch {
    /* storage unavailable — settings stay in memory for this session */
  }
}

export interface TodayStats {
  date: string;
  cycles: number;
  focusMinutes: number;
}

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function loadToday(key: string): TodayStats {
  const fresh: TodayStats = { date: today(), cycles: 0, focusMinutes: 0 };
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fresh;
    const parsed = JSON.parse(raw) as TodayStats;
    return parsed.date === fresh.date ? parsed : fresh;
  } catch {
    return fresh;
  }
}

export function addCycle(key: string, focusMinutes: number): TodayStats {
  const stats = loadToday(key);
  stats.cycles += 1;
  stats.focusMinutes += focusMinutes;
  try {
    localStorage.setItem(key, JSON.stringify(stats));
  } catch {
    /* ignore */
  }
  return stats;
}