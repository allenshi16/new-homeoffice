import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GREEN_FILTER_SPEC,
  MAX_OUTPUT_GAIN,
  NOISE_KINDS,
  NOISE_PRESETS,
  NOISE_SPECS,
  TIMER_FADE_SECONDS,
  TIMER_MINUTES_OPTIONS,
  channelGain,
  clampPct,
  createSessionTimer,
  fillNoiseBuffer,
  formatCountdown,
  getRemainingMs,
  isTimerExpired,
  shouldStartTimerFade,
} from '../src/lib/noise.ts';

function seededRng(seed = 42) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function lag1Autocorrelation(samples) {
  let num = 0;
  let den = 0;
  for (let i = 1; i < samples.length; i++) {
    num += samples[i] * samples[i - 1];
    den += samples[i] * samples[i];
  }
  return den === 0 ? 0 : num / den;
}

test('all four noise buffers produce finite bounded audio with expected spectral ordering', () => {
  const results = {};
  for (const kind of NOISE_KINDS) {
    const buf = fillNoiseBuffer(kind, new Float32Array(8192), seededRng(12345));
    let sumSq = 0;
    for (let i = 0; i < buf.length; i++) {
      assert.ok(Number.isFinite(buf[i]), `${kind} sample ${i} must be finite`);
      assert.ok(buf[i] >= -1 && buf[i] <= 1, `${kind} sample ${i} out of [-1, 1]`);
      sumSq += buf[i] * buf[i];
    }
    const rms = Math.sqrt(sumSq / buf.length);
    assert.ok(rms > 0.01, `${kind} RMS too low: ${rms}`);
    results[kind] = lag1Autocorrelation(buf);
  }

  // Brown (-6 dB/oct) has strongest low-frequency correlation, Pink (-3 dB/oct) middle, White (0 dB/oct) near zero
  assert.ok(results.brown > 0.9, `Expected brown lag-1 autocorr > 0.9, got ${results.brown}`);
  assert.ok(results.pink > 0.4 && results.pink < results.brown, `Unexpected pink autocorr: ${results.pink}`);
  assert.ok(Math.abs(results.white) < 0.08, `Expected white autocorr near 0, got ${results.white}`);

  assert.equal(GREEN_FILTER_SPEC.type, 'bandpass');
  assert.equal(GREEN_FILTER_SPEC.frequencyHz, 500);
  assert.equal(NOISE_SPECS.length, 4);
  assert.ok(NOISE_PRESETS.length >= 4);
});

test('channelGain is bounded, monotonic, and respects mute and clamping', () => {
  assert.equal(clampPct(-10), 0);
  assert.equal(clampPct(150), 100);
  assert.equal(clampPct(Number.NaN), 0);

  assert.equal(channelGain(0, 100), 0);
  assert.equal(channelGain(100, 0), 0);
  assert.equal(channelGain(80, 80, true), 0);
  assert.equal(channelGain(100, 100), MAX_OUTPUT_GAIN);
  assert.ok(channelGain(50, 50) < channelGain(75, 50));
  assert.ok(channelGain(75, 50) < channelGain(75, 100));
});

test('session timer supports 20/25/45/60-min presets, drift-proof countdown, and fade-out window', () => {
  assert.deepEqual([...TIMER_MINUTES_OPTIONS], [0, 20, 25, 45, 60]);

  const continuous = createSessionTimer(0, 10_000);
  assert.equal(continuous.endAtMs, null);
  assert.equal(shouldStartTimerFade(continuous, 999_999), false);
  assert.equal(isTimerExpired(continuous, 999_999), false);

  const t20 = createSessionTimer(20, 1_000);
  assert.equal(getRemainingMs(t20, 1_000), 1_200_000);
  assert.equal(formatCountdown(getRemainingMs(t20, 1_000)), '20:00');
  assert.equal(shouldStartTimerFade(t20, 1_000 + 600_000), false);

  const fadePoint = 1_000 + 1_200_000 - TIMER_FADE_SECONDS * 1000;
  assert.equal(shouldStartTimerFade(t20, fadePoint), true);
  assert.equal(isTimerExpired(t20, fadePoint), false);

  assert.equal(isTimerExpired(t20, 1_000 + 1_200_000), true);
  assert.equal(formatCountdown(getRemainingMs(t20, 1_000 + 1_200_000)), '00:00');
});
