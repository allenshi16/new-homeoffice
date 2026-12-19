import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FOCUS_SETTINGS,
  EYE_BREAK_INTERVAL_MS,
  FOCUS_PRESETS,
  checkEyeBreakCue,
  createLogEntry,
  formatClock,
  formatLogCsv,
  formatTabTitle,
  loadFocusLog,
  loadFocusSettings,
  nextPhaseTransition,
  phaseDurationMs,
  resolveTiming,
  sanitizeTiming,
  saveFocusLog,
  saveFocusSettings,
  summarizeLog,
} from '../src/lib/focus-timer.ts';

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
  };
}

test('presets and pomodoro 4-round long break cycle behave as documented', () => {
  assert.deepEqual(
    FOCUS_PRESETS.map((p) => [p.id, p.focusMinutes, p.shortBreakMinutes, p.longBreakMinutes, p.roundsUntilLongBreak]),
    [
      ['pomodoro', 25, 5, 15, 4],
      ['deep-work', 50, 10, 20, 3],
      ['ultradian', 90, 20, 20, 2],
    ],
  );

  const pomo = resolveTiming({ ...DEFAULT_FOCUS_SETTINGS, presetId: 'pomodoro' });
  assert.equal(phaseDurationMs('focus', pomo), 25 * 60_000);
  assert.equal(phaseDurationMs('short-break', pomo), 5 * 60_000);
  assert.equal(phaseDurationMs('long-break', pomo), 15 * 60_000);

  let phase = 'focus';
  let completed = 0;
  const sequence = [];
  for (let i = 0; i < 8; i++) {
    const next = nextPhaseTransition(phase, completed, pomo);
    sequence.push(next.nextPhase);
    phase = next.nextPhase;
    completed = next.completedFocusRounds;
  }
  assert.deepEqual(sequence, [
    'short-break', 'focus',
    'short-break', 'focus',
    'short-break', 'focus',
    'long-break', 'focus',
  ]);
  assert.equal(completed, 4);
});

test('20-20-20 Eye-Break Sync fires every 20 minutes during focus without firing in final minute or breaks', () => {
  assert.equal(checkEyeBreakCue('focus', false, EYE_BREAK_INTERVAL_MS, 30 * 60_000, 0), null);
  assert.equal(checkEyeBreakCue('short-break', true, EYE_BREAK_INTERVAL_MS, 5 * 60_000, 0), null);
  assert.equal(checkEyeBreakCue('focus', true, EYE_BREAK_INTERVAL_MS - 1000, 30 * 60_000, 0), null);

  // Minute 20 of a 50-min block -> cue #1
  assert.equal(checkEyeBreakCue('focus', true, EYE_BREAK_INTERVAL_MS, 30 * 60_000, 0), 1);
  // Same interval already fired -> null
  assert.equal(checkEyeBreakCue('focus', true, EYE_BREAK_INTERVAL_MS + 5000, 29 * 60_000, 1), null);
  // Minute 40 -> cue #2
  assert.equal(checkEyeBreakCue('focus', true, 2 * EYE_BREAK_INTERVAL_MS, 10 * 60_000, 1), 2);
  // Final minute (<60s remaining) -> skipped to avoid collision with phase end
  assert.equal(checkEyeBreakCue('focus', true, EYE_BREAK_INTERVAL_MS, 30_000, 0), null);
});

test('clock formatting, tab title, and custom timing clamping work cleanly', () => {
  assert.equal(formatClock(25 * 60_000), '25:00');
  assert.equal(formatClock(90 * 60_000), '1:30:00');
  assert.equal(formatTabTitle('idle', 'focus', 25 * 60_000, 'Online Focus Timer'), 'Online Focus Timer');
  assert.equal(formatTabTitle('running', 'focus', 125_000, 'Online Focus Timer'), '02:05 · Focus');
  assert.equal(formatTabTitle('paused', 'short-break', 60_000, 'Online Focus Timer'), '01:00 (Paused) · Short Break');

  const clamped = sanitizeTiming({ focusMinutes: 999, shortBreakMinutes: 0, longBreakMinutes: -5, roundsUntilLongBreak: 1 });
  assert.deepEqual(clamped, { focusMinutes: 180, shortBreakMinutes: 1, longBreakMinutes: 1, roundsUntilLongBreak: 2 });
});

test('local log summary, CSV export escaping, and storage persistence handle edge cases', () => {
  const storage = memoryStorage();
  const savedSettings = { ...DEFAULT_FOCUS_SETTINGS, presetId: 'deep-work', volume: 40, eyeBreakSync: false };
  saveFocusSettings(storage, savedSettings);
  assert.deepEqual(loadFocusSettings(storage), savedSettings);

  const e1 = createLogEntry({
    now: new Date('2026-12-19T09:30:00.000Z'),
    task: 'Write "Q4", plan',
    mode: 'Deep Work (50/10)',
    minutes: 50,
  });
  const e2 = createLogEntry({
    now: new Date('2026-12-18T15:00:00.000Z'),
    task: '=SUM(A1:A2)',
    mode: 'Classic Pomodoro (25/5)',
    minutes: 25,
  });
  saveFocusLog(storage, [e1, e2]);
  const loaded = loadFocusLog(storage);
  assert.equal(loaded.length, 2);

  const summary = summarizeLog(loaded, e1.date);
  assert.equal(summary.sessionsToday, 1);
  assert.equal(summary.minutesToday, 50);
  assert.equal(summary.totalSessions, 2);
  assert.equal(summary.totalMinutes, 75);

  const csv = formatLogCsv(loaded);
  assert.ok(csv.startsWith('date,completed_at,task,mode,duration_minutes\n'));
  assert.ok(csv.includes('"Write ""Q4"", plan"'));
  assert.ok(csv.includes("'=SUM(A1:A2)"));

  // Corrupted storage falls back safely
  const badStorage = { getItem: () => '{not-json' };
  assert.deepEqual(loadFocusSettings(badStorage), DEFAULT_FOCUS_SETTINGS);
  assert.deepEqual(loadFocusLog(badStorage), []);
});
