import test from 'node:test';
import assert from 'node:assert/strict';

import { createSession } from '../src/js/session.js';

function createSeededRng(seed = 101) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

test('training session starts idle and activates with card + 2s timer on start()', () => {
  const session = createSession({
    mode: 'training',
    tables: [2, 3],
    timeLimitMs: 2000,
    rng: createSeededRng(1)
  });

  let snap = session.snapshot(1000);
  assert.equal(snap.status, 'idle');
  assert.equal(snap.currentCard, null);

  session.start(1000);
  snap = session.snapshot(1000);
  assert.equal(snap.status, 'active');
  assert.equal(snap.phase, 'initial');
  assert.ok(snap.currentCard);
  assert.equal(snap.cardRemainingMs, 2000);
  assert.equal(snap.totalCardsInDeck, 18);
});

test('training recordCorrect within time limit increments streak, decays failScore, and advances card', () => {
  const session = createSession({
    mode: 'training',
    tables: [7],
    timeLimitMs: 2000,
    initialStats: { '7x2': { attempts: 1, correct: 0, wrong: 1, timeout: 0, failScore: 2 } },
    rng: createSeededRng(5)
  });

  session.start(1000);
  const firstCard = session.snapshot(1000).currentCard;

  const res = session.recordCorrect(2400); // 1400ms < 2000ms
  assert.equal(res.outcome, 'correct');
  assert.equal(res.fact.id, firstCard.id);
  assert.equal(res.responseMs, 1400);

  const snap = session.snapshot(2400);
  assert.equal(snap.status, 'active');
  assert.equal(snap.correctCount, 1);
  assert.equal(snap.currentStreak, 1);
  assert.equal(snap.bestStreak, 1);
  assert.notEqual(snap.currentCard.id, firstCard.id);
  assert.equal(snap.cardRemainingMs, 2000);
});

test('training recordWrong bumps failScore by +2 (capped at 6), resets streak, and advances card', () => {
  const session = createSession({
    mode: 'training',
    tables: [7],
    timeLimitMs: 2000,
    rng: createSeededRng(10)
  });

  session.start(0);
  const firstCard = session.snapshot(0).currentCard;

  session.recordCorrect(500);
  assert.equal(session.snapshot(500).currentStreak, 1);

  const secondCard = session.snapshot(500).currentCard;
  const wrongRes = session.recordWrong(1200);
  assert.equal(wrongRes.outcome, 'wrong');
  assert.equal(wrongRes.fact.id, secondCard.id);

  const snap = session.snapshot(1200);
  assert.equal(snap.status, 'active');
  assert.equal(snap.wrongCount, 1);
  assert.equal(snap.currentStreak, 0);
  assert.equal(snap.bestStreak, 1);
  assert.equal(snap.statsById[secondCard.id].failScore, 2);
  assert.notEqual(snap.currentCard.id, secondCard.id);
  assert.notEqual(firstCard.id, secondCard.id);
});

test('training auto-fails on timeout (> timeLimitMs) and pauses until nextCard() to prevent runaway cascade', () => {
  const session = createSession({
    mode: 'training',
    tables: [8],
    timeLimitMs: 2000,
    rng: createSeededRng(20)
  });

  session.start(1000);
  const card = session.snapshot(1000).currentCard;

  // Still active at 2999ms (1999ms elapsed)
  assert.equal(session.tick(2999), null);
  assert.equal(session.snapshot(2999).status, 'active');

  // Auto-fail at 3000ms (2000ms elapsed)
  const timeoutEvent = session.tick(3000);
  assert.ok(timeoutEvent);
  assert.equal(timeoutEvent.outcome, 'timeout');
  assert.equal(timeoutEvent.fact.id, card.id);

  const snap = session.snapshot(5000);
  assert.equal(snap.status, 'timeout_pause');
  assert.equal(snap.timeoutCount, 1);
  assert.equal(snap.currentStreak, 0);
  assert.equal(snap.statsById[card.id].failScore, 2);
  assert.equal(snap.statsById[card.id].timeout, 1);

  // Subsequent ticks during timeout_pause do NOT cause additional auto-fails
  assert.equal(session.tick(10000), null);
  assert.equal(session.snapshot(10000).timeoutCount, 1);

  // Advancing via nextCard starts a fresh card & timer
  session.nextCard(10000);
  const nextSnap = session.snapshot(10000);
  assert.equal(nextSnap.status, 'active');
  assert.notEqual(nextSnap.currentCard.id, card.id);
  assert.equal(nextSnap.cardRemainingMs, 2000);
});

test('clicking green AFTER time limit elapsed strictly records a timeout auto-fail', () => {
  const session = createSession({
    mode: 'training',
    tables: [5],
    timeLimitMs: 1500,
    rng: createSeededRng(33)
  });

  session.start(1000);
  const card = session.snapshot(1000).currentCard;

  // Late green click at 2600ms (1600ms > 1500ms)
  const res = session.recordCorrect(2600);
  assert.equal(res.outcome, 'timeout');
  assert.equal(res.fact.id, card.id);

  const snap = session.snapshot(2600);
  assert.equal(snap.status, 'timeout_pause');
  assert.equal(snap.correctCount, 0);
  assert.equal(snap.timeoutCount, 1);
});

test('training pause and resume freezes the card timer cleanly', () => {
  const session = createSession({
    mode: 'training',
    tables: [4],
    timeLimitMs: 2000,
    rng: createSeededRng(44)
  });

  session.start(1000);
  assert.equal(session.pause(1800), true);
  assert.equal(session.snapshot(1800).status, 'paused');

  // Tick way later while paused must NOT auto-fail
  assert.equal(session.tick(9000), null);
  assert.equal(session.snapshot(9000).cardRemainingMs, 1200);

  assert.equal(session.resume(9000), true);
  assert.equal(session.snapshot(9000).status, 'active');
  assert.equal(session.tick(10199), null);

  const expired = session.tick(10200);
  assert.equal(expired.outcome, 'timeout');
});

test('training transitions from initial pass to adaptive phase after seeing every card', () => {
  const session = createSession({
    mode: 'training',
    tables: [2], // 9 facts
    timeLimitMs: 2000,
    rng: createSeededRng(55)
  });

  let now = 0;
  session.start(now);

  for (let i = 0; i < 9; i++) {
    assert.equal(session.snapshot(now).phase, 'initial');
    now += 800;
    if (i === 0) {
      session.recordWrong(now);
    } else {
      session.recordCorrect(now);
    }
  }

  assert.equal(session.snapshot(now).phase, 'adaptive');
});

test('challenge mode runs 60s countdown and wins if zero mistakes for full minute', () => {
  const session = createSession({
    mode: 'challenge',
    tables: [2, 3, 4],
    timeLimitMs: 2000,
    challengeDurationMs: 60000,
    rng: createSeededRng(77)
  });

  let now = 1000;
  session.start(now);

  // Pause is disallowed in challenge mode
  assert.equal(session.pause(1200), false);
  assert.equal(session.snapshot(1200).status, 'active');

  // Answer 40 cards at 1.4s each = 56s elapsed
  for (let i = 0; i < 40; i++) {
    now += 1400;
    const res = session.recordCorrect(now);
    assert.equal(res.outcome, 'correct');
    assert.equal(session.snapshot(now).status, 'active');
  }

  // Answer 2 more cards at 1.5s each -> 59s elapsed (t = 60000)
  now += 1500; // 57.5s
  session.recordCorrect(now);
  now += 1500; // 59.0s -> card expires at +2.0s (61.0s), challenge expires at 60.0s!
  session.recordCorrect(now);

  // Tick at t = 61000 (60s elapsed) -> challenge won!
  const winEvent = session.tick(61000);
  assert.ok(winEvent);
  assert.equal(winEvent.outcome, 'challenge_won');

  const snap = session.snapshot(61000);
  assert.equal(snap.status, 'challenge_won');
  assert.equal(snap.correctCount, 42);
  assert.equal(snap.challengeRemainingMs, 0);
});

test('challenge mode fails immediately on first wrong answer', () => {
  const session = createSession({
    mode: 'challenge',
    tables: [6, 7],
    timeLimitMs: 2000,
    challengeDurationMs: 60000,
    rng: createSeededRng(88)
  });

  session.start(0);
  session.recordCorrect(1000);
  const failedCard = session.snapshot(1000).currentCard;

  const res = session.recordWrong(2100);
  assert.equal(res.outcome, 'challenge_failed');
  assert.equal(res.failureReason, 'wrong');
  assert.equal(res.fact.id, failedCard.id);

  const snap = session.snapshot(2100);
  assert.equal(snap.status, 'challenge_failed');
  assert.equal(snap.failureReason, 'wrong');
  assert.equal(snap.correctCount, 1);
  assert.equal(snap.challengeElapsedMs, 2100);
});

test('challenge mode fails immediately on first card timeout, even if tick arrives after 60s', () => {
  const session = createSession({
    mode: 'challenge',
    tables: [6, 7],
    timeLimitMs: 2000,
    challengeDurationMs: 60000,
    rng: createSeededRng(89)
  });

  let now = 0;
  session.start(now);

  // Advance to 57.5s with valid answers
  for (let i = 0; i < 38; i++) {
    now += 1500; // 57000ms total
    session.recordCorrect(now);
  }
  // Current card started at 57000ms, so it expires at 59000ms (BEFORE 60000ms!)
  const expiredCard = session.snapshot(57000).currentCard;

  // Suppose browser throttles and next tick doesn't fire until 60500ms:
  const event = session.tick(60500);
  assert.ok(event);
  assert.equal(event.outcome, 'challenge_failed');
  assert.equal(event.failureReason, 'timeout');
  assert.equal(event.fact.id, expiredCard.id);

  const snap = session.snapshot(60500);
  assert.equal(snap.status, 'challenge_failed');
  assert.equal(snap.failureReason, 'timeout');
});
