import test from 'node:test';
import assert from 'node:assert/strict';
import { Timer } from '../src/lib/timer.ts';
import { showNotification } from '../src/lib/notify.ts';
import { phaseReminder } from '../src/lib/reminders.ts';
import { PRESETS } from '../src/lib/presets.ts';
import { loadSettings } from '../src/lib/store.ts';

function environment() {
  let now = 1000;
  let id = 0;
  const callbacks = new Map();
  const data = new Map();
  const doc = new EventTarget();
  doc.visibilityState = 'visible';
  globalThis.document = doc;
  const win = new EventTarget();
  win.setInterval = win.setTimeout = fn => { callbacks.set(++id, fn); return id; };
  win.clearInterval = win.clearTimeout = key => callbacks.delete(key);
  globalThis.window = win;
  globalThis.localStorage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  const originalNow = Date.now;
  Date.now = () => now;
  return { data, callbacks, advance: ms => { now += ms; }, visible: () => doc.dispatchEvent(new Event('visibilitychange')), restore: () => { Date.now = originalNow; } };
}

test('notification requires both user preference and browser permission; mobile failure is safe', () => {
  globalThis.window = {};
  let count = 0;
  class Notification { static permission = 'granted'; constructor() { count++; } }
  globalThis.Notification = window.Notification = Notification;
  assert.equal(showNotification(false, 'title', 'body'), false);
  assert.equal(count, 0);
  assert.equal(showNotification(true, 'title', 'body'), true);
  assert.equal(count, 1);
  Notification.permission = 'denied';
  assert.equal(showNotification(true, 'title', 'body'), false);
  assert.equal(count, 1);
  class UnsupportedNotification { static permission = 'granted'; constructor() { throw new Error('unsupported'); } }
  globalThis.Notification = window.Notification = UnsupportedNotification;
  assert.equal(showNotification(true, 'title', 'body'), false);
  delete window.Notification;
  assert.equal(showNotification(true, 'title', 'body'), false);
});

test('all presets and custom intervals describe the actual next phase and manual start', () => {
  for (const timing of [...PRESETS, { focusMs: 7 * 60000, breakMs: 90000 }]) {
    const automatic = { ...timing, autoContinue: true };
    const manual = { ...timing, autoContinue: false };
    const focusText = phaseReminder('break', automatic).body;
    assert.ok(focusText.includes(`${timing.focusMs / 60000} minutes`));
    assert.match(phaseReminder('focus', automatic).body, /Break started/);
    assert.match(phaseReminder('focus', manual).body, /Press Start/);
    assert.doesNotMatch(phaseReminder('break', manual).body, /resumed|Next break in/);
    assert.match(phaseReminder('break', manual).body, /Press Start/);
  }
  assert.match(phaseReminder('focus', { ...PRESETS[0], autoContinue: true }).body, /20 seconds/);
  assert.match(phaseReminder('focus', { focusMs: 420000, breakMs: 90000, autoContinue: true }).body, /1 minute 30 seconds/);
  assert.match(phaseReminder('focus', { ...PRESETS[1], autoContinue: true }).body, /5 minutes/);
});

test('pause, reload and resume retain remaining time and existing settings', () => {
  const env = environment();
  const opts = { focusMs: 60000, breakMs: 20000, autoContinue: true, storageKey: 'timer', onTick() {}, onPhaseEnd() {} };
  try {
    let timer = new Timer(opts);
    timer.start(); env.advance(15000); timer.pause();
    assert.equal(timer.snapshot().remainingMs, 45000);
    timer.destroy(); env.advance(100000);
    timer = new Timer({ ...opts });
    assert.equal(timer.snapshot().status, 'paused');
    assert.equal(timer.snapshot().remainingMs, 45000);
    timer.start(); env.advance(5000);
    assert.equal(timer.snapshot().remainingMs, 40000);
    timer.destroy();
    env.data.set('settings', JSON.stringify({ presetId: '30-5', notify: false, sound: false }));
    const settings = loadSettings('settings');
    assert.equal(settings.notify, false);
    assert.equal(settings.presetId, '30-5');
    assert.equal(settings.autoContinue, true);
  } finally { env.restore(); }
});

test('background delay advances once on return, and manual continuation waits', () => {
  for (const autoContinue of [true, false]) {
    const env = environment();
    let transitions = 0;
    const timer = new Timer({ focusMs: 60000, breakMs: 20000, autoContinue, storageKey: 'timer', onTick() {}, onPhaseEnd() { transitions++; } });
    try {
      timer.start(); env.advance(300000); env.visible(); env.visible();
      assert.equal(transitions, 1);
      assert.equal(timer.snapshot().phase, 'break');
      assert.equal(timer.snapshot().remainingMs, 20000);
      assert.equal(timer.snapshot().status, autoContinue ? 'running' : 'idle');
    } finally { timer.destroy(); env.restore(); }
  }
});

test('reload restores active durations; expired closed tab waits without notification', () => {
  const env = environment();
  let transitions = 0;
  const opts = { focusMs: 1800000, breakMs: 300000, autoContinue: false, storageKey: 'timer', onTick() {}, onPhaseEnd() { transitions++; } };
  try {
    let timer = new Timer({ ...opts }); timer.start(); env.advance(10000); timer.destroy();
    timer = new Timer({ ...opts, focusMs: 1200000, breakMs: 20000, autoContinue: true });
    assert.deepEqual(timer.getTiming(), { focusMs: 1800000, breakMs: 300000, autoContinue: false });
    assert.equal(timer.snapshot().remainingMs, 1790000);
    timer.destroy(); env.advance(2000000);
    timer = new Timer({ ...opts });
    assert.equal(timer.snapshot().phase, 'break');
    assert.equal(timer.snapshot().status, 'idle');
    assert.equal(transitions, 0);
    timer.destroy();
  } finally { env.restore(); }
});
