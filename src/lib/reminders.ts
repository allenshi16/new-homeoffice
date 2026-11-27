import type { Phase } from './timer';

export function durationLabel(ms: number): string {
  const seconds = Math.round(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  const parts: string[] = [];
  if (minutes) parts.push(`${minutes} minute${minutes === 1 ? '' : 's'}`);
  if (remainder || !minutes) parts.push(`${remainder} second${remainder === 1 ? '' : 's'}`);
  return parts.join(' ');
}

export function breakInstruction(ms: number): string {
  const activity = ms < 60_000
    ? 'look at something 20 feet (6 metres) away'
    : 'look away from the screen and move a little';
  return `${activity} for ${durationLabel(ms)}.`;
}

export function phaseReminder(
  ended: Phase,
  timing: { focusMs: number; breakMs: number; autoContinue: boolean },
): { title: string; body: string } {
  if (ended === 'focus') {
    return {
      title: 'Time for a break',
      body: `${timing.autoContinue ? 'Break started.' : 'Focus finished. Press Start to begin your break.'} Please ${breakInstruction(timing.breakMs)}`,
    };
  }
  return {
    title: 'Break over',
    body: timing.autoContinue
      ? `Focus resumed. Next break in ${durationLabel(timing.focusMs)}.`
      : `Break finished. Press Start for ${durationLabel(timing.focusMs)} of focus.`,
  };
}
