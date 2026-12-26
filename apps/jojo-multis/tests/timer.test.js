import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_TIME_LIMIT_MS,
  MIN_TIME_LIMIT_MS,
  MAX_TIME_LIMIT_MS,
  CHALLENGE_DURATION_MS,
  normalizeTimeLimitMs,
  createCountdown
} from '../src/js/timer.js';

test('timer constants match specification', () => {
  assert.equal(DEFAULT_TIME_LIMIT_MS, 2000);
  assert.equal(MIN_TIME_LIMIT_MS, 500);
  assert.equal(MAX_TIME_LIMIT_MS, 10000);
  assert.equal(CHALLENGE_DURATION_MS, 60000);
});

test('normalizeTimeLimitMs clamps bounds and falls back on invalid inputs', () => {
  assert.equal(normalizeTimeLimitMs(2000), 2000);
  assert.equal(normalizeTimeLimitMs(100), MIN_TIME_LIMIT_MS);
  assert.equal(normalizeTimeLimitMs(30000), MAX_TIME_LIMIT_MS);
  assert.equal(normalizeTimeLimitMs(NaN), DEFAULT_TIME_LIMIT_MS);
  assert.equal(normalizeTimeLimitMs(undefined), DEFAULT_TIME_LIMIT_MS);
  assert.equal(normalizeTimeLimitMs('3500'), 3500);
});

test('createCountdown tracks elapsed, remaining, progress, and expiry accurately', () => {
  const timer = createCountdown(2000, 10000);

  assert.equal(timer.elapsedMs(10000), 0);
  assert.equal(timer.remainingMs(10000), 2000);
  assert.equal(timer.progress(10000), 1);
  assert.equal(timer.isExpired(10000), false);
  assert.equal(timer.expiresAtMs(), 12000);

  assert.equal(timer.elapsedMs(11500), 1500);
  assert.equal(timer.remainingMs(11500), 500);
  assert.equal(timer.progress(11500), 0.25);
  assert.equal(timer.isExpired(11500), false);

  assert.equal(timer.elapsedMs(12000), 2000);
  assert.equal(timer.remainingMs(12000), 0);
  assert.equal(timer.progress(12000), 0);
  assert.equal(timer.isExpired(12000), true);

  assert.equal(timer.remainingMs(15000), 0);
  assert.equal(timer.progress(15000), 0);
  assert.equal(timer.isExpired(15000), true);
});

test('createCountdown handles pause and resume without losing or double-counting time', () => {
  const timer = createCountdown(2000, 1000);

  // Pause after 700ms elapsed
  timer.pause(1700);
  assert.equal(timer.isPaused(), true);
  assert.equal(timer.elapsedMs(5000), 700);
  assert.equal(timer.remainingMs(5000), 1300);
  assert.equal(timer.isExpired(5000), false);

  // Calling pause again while paused is a no-op
  timer.pause(4000);
  assert.equal(timer.elapsedMs(6000), 700);

  // Resume at t=6000 (5000ms paused -> 1300ms remaining -> expires at 7300)
  timer.resume(6000);
  assert.equal(timer.isPaused(), false);
  assert.equal(timer.expiresAtMs(), 7300);
  assert.equal(timer.remainingMs(6500), 800);
  assert.equal(timer.isExpired(7299), false);
  assert.equal(timer.isExpired(7300), true);

  // Calling resume when already running is a no-op
  timer.resume(7400);
  assert.equal(timer.isExpired(7400), true);
});
