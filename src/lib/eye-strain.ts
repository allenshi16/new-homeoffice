export type ViewingDistance = 'far' | 'medium' | 'close';
export type LightingGlare = 'balanced' | 'moderate' | 'harsh';
export type BreakHabit = 'every20' | 'hourly' | 'rare';
export type NightUse = 'none' | 'some' | 'heavy';

export interface EyeStrainInput {
  dailyHours: number;
  viewingDistance: ViewingDistance;
  lightingGlare: LightingGlare;
  breakHabit: BreakHabit;
  nightUse: NightUse;
}

export interface FactorBreakdown {
  id: 'hours' | 'distance' | 'lighting' | 'breaks' | 'night';
  label: string;
  points: number;
  maxPoints: number;
  level: 'Low' | 'Moderate' | 'Elevated';
  action: string;
}

export interface BreakPlanRow {
  rhythm: string;
  cadence: string;
  purpose: string;
}

export interface EyeStrainResult {
  score: number;
  band: 'Low' | 'Moderate' | 'High';
  bandLabel: string;
  summary: string;
  dailyMicroBreaks: number;
  recommendedPreset: '20-20-20' | '30 / 5' | '50 / 10';
  factors: FactorBreakdown[];
  plan: BreakPlanRow[];
}

export const DEFAULT_INPUT: EyeStrainInput = {
  dailyHours: 8,
  viewingDistance: 'medium',
  lightingGlare: 'moderate',
  breakHabit: 'hourly',
  nightUse: 'some',
};

export function clampHours(hours: number): number {
  if (!Number.isFinite(hours)) return DEFAULT_INPUT.dailyHours;
  return Math.min(14, Math.max(1, Math.round(hours)));
}

function scoreDailyHours(hours: number): { points: number; level: FactorBreakdown['level']; action: string } {
  if (hours <= 4) {
    return {
      points: 5,
      level: 'Low',
      action: 'Short daily screen exposure. Keep regular distance glances during longer sessions.',
    };
  }
  if (hours <= 7) {
    return {
      points: 12,
      level: 'Moderate',
      action: 'Sustained workday exposure. Anchor 20-second visual breaks to natural task transitions.',
    };
  }
  if (hours <= 10) {
    return {
      points: 19,
      level: 'Elevated',
      action: 'Full-day screen load. Pair 20-20-20 visual resets with a 5-minute stand-up break every 30–50 minutes.',
    };
  }
  return {
    points: 25,
    level: 'Elevated',
    action: 'Heavy daily exposure (11+ hours). Use an automated break timer and schedule off-screen blocks between work periods.',
  };
}

function scoreDistance(distance: ViewingDistance): { points: number; level: FactorBreakdown['level']; action: string } {
  switch (distance) {
    case 'far':
      return {
        points: 0,
        level: 'Low',
        action: 'Around arm’s length (~20–28 in / 50–70 cm) with a slight downward gaze aligns with OSHA and AAO guidance.',
      };
    case 'medium':
      return {
        points: 10,
        level: 'Moderate',
        action: 'Push the display back toward arm’s length (~25 in / 63 cm) and increase text size instead of leaning in.',
      };
    case 'close':
      return {
        points: 20,
        level: 'Elevated',
        action: 'Viewing closer than 18 in (45 cm) increases focusing demand. Raise text scale, use an external monitor or stand, and sit back.',
      };
  }
}

function scoreLighting(glare: LightingGlare): { points: number; level: FactorBreakdown['level']; action: string } {
  switch (glare) {
    case 'balanced':
      return {
        points: 0,
        level: 'Low',
        action: 'Room brightness matches the display without direct reflections. Keep windows perpendicular to the screen.',
      };
    case 'moderate':
      return {
        points: 12,
        level: 'Moderate',
        action: 'Match screen brightness to the surrounding room, angle the monitor away from windows, or add a diffused desk lamp.',
      };
    case 'harsh':
      return {
        points: 20,
        level: 'Elevated',
        action: 'Eliminate direct window or overhead reflections first; avoid staring at a bright display in a dark room.',
      };
  }
}

function scoreBreaks(habit: BreakHabit): { points: number; level: FactorBreakdown['level']; action: string } {
  switch (habit) {
    case 'every20':
      return {
        points: 0,
        level: 'Low',
        action: 'Frequent visual breaks already in place. Keep blinking fully during each 20-second look away.',
      };
    case 'hourly':
      return {
        points: 10,
        level: 'Moderate',
        action: 'Add brief 20-second distance glances between hourly breaks so the focusing muscle resets more often.',
      };
    case 'rare':
      return {
        points: 20,
        level: 'Elevated',
        action: 'Long unbroken stretches let blink rate drop and eye muscles stay contracted. Start a 20-20-20 timer rather than relying on memory.',
      };
  }
}

function scoreNightUse(night: NightUse): { points: number; level: FactorBreakdown['level']; action: string } {
  switch (night) {
    case 'none':
      return {
        points: 0,
        level: 'Low',
        action: 'Minimal late-evening screen load. Keep room lighting soft and warm after sunset.',
      };
    case 'some':
      return {
        points: 7,
        level: 'Moderate',
        action: 'Lower display brightness in the evening and keep a warm ambient lamp (~2700K–3000K) on behind or beside the monitor.',
      };
    case 'heavy':
      return {
        points: 15,
        level: 'Elevated',
        action: 'Late-night viewing in dim rooms adds contrast fatigue and extends total daily strain. Dim the screen, add warm bias lighting, and wrap up earlier when possible.',
      };
  }
}

export function evaluateEyeStrain(rawInput: EyeStrainInput): EyeStrainResult {
  const dailyHours = clampHours(rawInput.dailyHours);
  const hours = scoreDailyHours(dailyHours);
  const distance = scoreDistance(rawInput.viewingDistance);
  const lighting = scoreLighting(rawInput.lightingGlare);
  const breaks = scoreBreaks(rawInput.breakHabit);
  const night = scoreNightUse(rawInput.nightUse);

  const factors: FactorBreakdown[] = [
    { id: 'hours', label: `Daily screen time (${dailyHours} h/day)`, maxPoints: 25, ...hours },
    { id: 'distance', label: 'Viewing distance & posture', maxPoints: 20, ...distance },
    { id: 'lighting', label: 'Ambient lighting & glare', maxPoints: 20, ...lighting },
    { id: 'breaks', label: 'Current break frequency', maxPoints: 20, ...breaks },
    { id: 'night', label: 'Evening / low-light use', maxPoints: 15, ...night },
  ];

  const score = factors.reduce((sum, item) => sum + item.points, 0);
  const band: EyeStrainResult['band'] = score >= 60 ? 'High' : score >= 30 ? 'Moderate' : 'Low';
  const bandLabel =
    band === 'High'
      ? 'High ergonomic load'
      : band === 'Moderate'
        ? 'Moderate ergonomic load'
        : 'Low ergonomic load';

  const summary =
    band === 'High'
      ? 'Several modifiable setup and habit factors are stacking up. Start with an automated 20-20-20 timer and fix viewing distance or glare before shortening intervals further.'
      : band === 'Moderate'
        ? 'Your current routine leaves room for afternoon eye fatigue or dryness. Consistent 20-second distance breaks and small lighting/distance tweaks should cover most of the gap.'
        : 'Your baseline setup and break habits already align well with common screen-ergonomics guidance. Keep the 20-20-20 cadence steady on heavier days.';

  const dailyMicroBreaks = Math.max(1, dailyHours * 3);
  const recommendedPreset: EyeStrainResult['recommendedPreset'] =
    band === 'High' || dailyHours >= 9 ? '30 / 5' : band === 'Moderate' ? '20-20-20' : '50 / 10';

  const plan: BreakPlanRow[] = [
    {
      rhythm: '20-20-20 visual reset',
      cadence: `Every 20 min · ~${dailyMicroBreaks} micro-breaks/day`,
      purpose: 'Look at least 20 ft (6 m) away for 20+ seconds so near-focus accommodation releases.',
    },
    {
      rhythm: 'Full-blink check',
      cadence: '5 slow, complete blinks during every break',
      purpose: 'Re-spreads the tear film after low blink rates during concentrated screen reading.',
    },
    {
      rhythm: 'Physical stand-up break',
      cadence: band === 'High' || dailyHours >= 8 ? '5 min every 30–50 min (30/5 or 50/10 preset)' : '5–10 min every 50–60 min (50/10 preset)',
      purpose: 'Relieves neck, shoulder and posture fatigue that 20-second eye breaks alone do not address.',
    },
    {
      rhythm: 'Lighting & evening check',
      cadence: rawInput.nightUse === 'none' && rawInput.lightingGlare === 'balanced'
        ? 'Check once at mid-afternoon as daylight shifts'
        : 'Match screen brightness to room light; warm lamp (2700K–3000K) after sunset',
      purpose: 'Reduces glare and harsh screen-to-room contrast without relying on blue-light glasses.',
    },
  ];

  return {
    score,
    band,
    bandLabel,
    summary,
    dailyMicroBreaks,
    recommendedPreset,
    factors,
    plan,
  };
}
