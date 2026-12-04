import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_INPUT, clampHours, evaluateEyeStrain } from '../src/lib/eye-strain.ts';

test('eye-strain evaluator stays within 0-100 and factor points always sum to total', () => {
  const low = evaluateEyeStrain({
    dailyHours: 3,
    viewingDistance: 'far',
    lightingGlare: 'balanced',
    breakHabit: 'every20',
    nightUse: 'none',
  });
  assert.equal(low.score, 5);
  assert.equal(low.band, 'Low');
  assert.equal(low.factors.reduce((s, f) => s + f.points, 0), low.score);

  const mid = evaluateEyeStrain(DEFAULT_INPUT);
  assert.equal(mid.score, 58);
  assert.equal(mid.band, 'Moderate');
  assert.equal(mid.factors.reduce((s, f) => s + f.points, 0), mid.score);
  assert.equal(mid.dailyMicroBreaks, 24);

  const high = evaluateEyeStrain({
    dailyHours: 14,
    viewingDistance: 'close',
    lightingGlare: 'harsh',
    breakHabit: 'rare',
    nightUse: 'heavy',
  });
  assert.equal(high.score, 100);
  assert.equal(high.band, 'High');
  assert.equal(high.recommendedPreset, '30 / 5');
  assert.equal(high.factors.reduce((s, f) => s + f.points, 0), high.score);
});

test('clampHours guards out-of-range and non-finite inputs', () => {
  assert.equal(clampHours(-5), 1);
  assert.equal(clampHours(99), 14);
  assert.equal(clampHours(Number.NaN), DEFAULT_INPUT.dailyHours);
});
