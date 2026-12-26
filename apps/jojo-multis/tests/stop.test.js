import test from 'node:test';
import assert from 'node:assert/strict';

import { createSession } from '../src/js/session.js';

function createSeededRng(seed = 202) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

test('stop() in active training returns to idle without failing or succeeding the current card', () => {
  const session = createSession({
    mode: 'training',
    tables: [7],
    timeLimitMs: 2000,
    rng: createSeededRng(11)
  });

  session.start(1000);
  const firstCard = session.snapshot(1000).currentCard;
  session.recordCorrect(1800);

  const inFlightCard = session.snapshot(1800).currentCard;
  assert.notEqual(inFlightCard.id, firstCard.id);

  // Stop mid-card (after 900ms elapsed on inFlightCard)
  const stopEvent = session.stop();
  assert.deepEqual(stopEvent, {
    outcome: 'stopped',
    correctCount: 1,
    wrongCount: 0,
    timeoutCount: 0
  });

  const snap = session.snapshot(5000);
  assert.equal(snap.status, 'idle');
  assert.equal(snap.currentCard, null);
  assert.equal(snap.correctCount, 1);
  assert.equal(snap.wrongCount, 0);
  assert.equal(snap.timeoutCount, 0);

  // First card recorded its success, in-flight card was NEVER touched
  assert.equal(snap.statsById[firstCard.id].correct, 1);
  assert.equal(snap.statsById[inFlightCard.id], undefined);

  // Subsequent ticks must not trigger any timeout
  assert.equal(session.tick(10000), null);
  assert.equal(session.snapshot(10000).timeoutCount, 0);
});

test('stop() works from paused, timeout_pause, and active challenge without penalizing current card', () => {
  // From paused training
  const s1 = createSession({ mode: 'training', tables: [6], rng: createSeededRng(12) });
  s1.start(0);
  const card1 = s1.snapshot(0).currentCard;
  s1.pause(500);
  const res1 = s1.stop();
  assert.equal(res1.outcome, 'stopped');
  assert.equal(s1.snapshot(5000).status, 'idle');
  assert.equal(s1.snapshot(5000).statsById[card1.id], undefined);

  // From timeout_pause training
  const s2 = createSession({ mode: 'training', tables: [6], timeLimitMs: 1000, rng: createSeededRng(13) });
  s2.start(0);
  s2.tick(1000);
  assert.equal(s2.snapshot(1000).status, 'timeout_pause');
  const res2 = s2.stop();
  assert.equal(res2.outcome, 'stopped');
  assert.equal(res2.timeoutCount, 1);
  assert.equal(s2.snapshot(2000).status, 'idle');

  // From active challenge
  const s3 = createSession({ mode: 'challenge', tables: [6], timeLimitMs: 2000, rng: createSeededRng(14) });
  s3.start(0);
  s3.recordCorrect(900);
  const challengeInFlight = s3.snapshot(900).currentCard;
  const res3 = s3.stop();
  assert.equal(res3.outcome, 'stopped');
  assert.equal(res3.correctCount, 1);
  assert.equal(s3.snapshot(70000).status, 'idle');
  assert.equal(s3.snapshot(70000).statsById[challengeInFlight.id], undefined);
  assert.equal(s3.tick(70000), null);
});

test('stop() is a safe no-op when session is idle or already finished', () => {
  const s = createSession({ mode: 'challenge', tables: [5], rng: createSeededRng(15) });
  assert.equal(s.stop(), null);

  s.start(0);
  s.recordWrong(500);
  assert.equal(s.snapshot(500).status, 'challenge_failed');
  assert.equal(s.stop(), null);
});

test('pauseOnWrong (solo training) pauses on wrong answer to display correction and resumes via nextCard()', () => {
  const session = createSession({
    mode: 'training',
    tables: [8],
    timeLimitMs: 3500,
    pauseOnWrong: true,
    rng: createSeededRng(30)
  });

  session.start(1000);
  const card = session.snapshot(1000).currentCard;

  const wrongRes = session.recordWrong(2200, { enteredValue: 99 });
  assert.equal(wrongRes.outcome, 'wrong');
  assert.equal(wrongRes.fact.id, card.id);
  assert.equal(wrongRes.enteredValue, 99);

  const snap = session.snapshot(6000);
  assert.equal(snap.status, 'wrong_pause');
  assert.equal(snap.wrongCount, 1);
  assert.equal(snap.statsById[card.id].failScore, 2);

  // Ticks while viewing correction must NOT cause runaway timeouts
  assert.equal(session.tick(20000), null);
  assert.equal(session.snapshot(20000).timeoutCount, 0);

  // Advancing starts next card with fresh timer
  assert.equal(session.nextCard(20000), true);
  const nextSnap = session.snapshot(20000);
  assert.equal(nextSnap.status, 'active');
  assert.notEqual(nextSnap.currentCard.id, card.id);
  assert.equal(nextSnap.cardRemainingMs, 3500);

  // Stop also works cleanly from wrong_pause
  session.recordWrong(20500);
  assert.equal(session.snapshot(20500).status, 'wrong_pause');
  assert.equal(session.stop().outcome, 'stopped');
  assert.equal(session.snapshot(21000).status, 'idle');
});
