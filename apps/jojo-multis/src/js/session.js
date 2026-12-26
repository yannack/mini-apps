import { ALL_TABLES, buildFacts, createDeckState, drawNextFact } from './deck.js';
import {
  DEFAULT_TIME_LIMIT_MS,
  MIN_TIME_LIMIT_MS,
  CHALLENGE_DURATION_MS,
  createCountdown
} from './timer.js';

const MAX_FAIL_SCORE = 6;
const FAIL_SCORE_PENALTY = 2;
const MAX_SESSION_TIME_LIMIT_MS = 15000;

function normalizeSessionTimeLimitMs(ms) {
  const num = Number(ms);
  if (!Number.isFinite(num)) return DEFAULT_TIME_LIMIT_MS;
  return Math.round(Math.min(MAX_SESSION_TIME_LIMIT_MS, Math.max(MIN_TIME_LIMIT_MS, num)));
}

function cloneStats(initialStats) {
  const out = {};
  if (!initialStats || typeof initialStats !== 'object') return out;
  for (const [id, entry] of Object.entries(initialStats)) {
    if (!entry || typeof entry !== 'object') continue;
    out[id] = {
      attempts: Number(entry.attempts) || 0,
      correct: Number(entry.correct) || 0,
      wrong: Number(entry.wrong) || 0,
      timeout: Number(entry.timeout) || 0,
      failScore: Math.max(0, Math.min(MAX_FAIL_SCORE, Number(entry.failScore) || 0)),
      lastResponseMs: entry.lastResponseMs ?? null
    };
  }
  return out;
}

export function createSession({
  mode = 'training',
  tables = ALL_TABLES,
  timeLimitMs = DEFAULT_TIME_LIMIT_MS,
  challengeDurationMs = CHALLENGE_DURATION_MS,
  pauseOnWrong = false,
  initialStats = {},
  rng = Math.random
} = {}) {
  const sessionMode = mode === 'challenge' ? 'challenge' : 'training';
  const shouldPauseOnWrong = Boolean(pauseOnWrong) && sessionMode === 'training';
  const normalizedLimitMs = normalizeSessionTimeLimitMs(timeLimitMs);
  const normalizedChallengeMs = Math.max(1000, Number(challengeDurationMs) || CHALLENGE_DURATION_MS);
  const facts = buildFacts(tables);
  const statsById = cloneStats(initialStats);

  let deck = createDeckState(facts, rng);
  let status = 'idle';
  let currentCard = null;
  let cardTimer = null;
  let challengeTimer = null;

  let correctCount = 0;
  let wrongCount = 0;
  let timeoutCount = 0;
  let currentStreak = 0;
  let bestStreak = 0;
  let totalResponseMs = 0;
  let answeredCorrectForAvg = 0;

  let failureReason = null;
  let failedCard = null;
  let lastResult = null;
  let challengeFinishedElapsedMs = null;

  function ensureStat(id) {
    if (!statsById[id]) {
      statsById[id] = {
        attempts: 0,
        correct: 0,
        wrong: 0,
        timeout: 0,
        failScore: 0,
        lastResponseMs: null
      };
    }
    return statsById[id];
  }

  function applyFailure(fact, reason) {
    const stat = ensureStat(fact.id);
    stat.attempts += 1;
    if (reason === 'timeout') {
      stat.timeout += 1;
      timeoutCount += 1;
      stat.lastResponseMs = normalizedLimitMs;
    } else {
      stat.wrong += 1;
      wrongCount += 1;
    }
    stat.failScore = Math.min(MAX_FAIL_SCORE, stat.failScore + FAIL_SCORE_PENALTY);
    currentStreak = 0;
  }

  function advanceCard(nowMs) {
    currentCard = drawNextFact(deck, statsById, rng);
    cardTimer = createCountdown(normalizedLimitMs, nowMs);
  }

  function start(nowMs = Date.now()) {
    deck = createDeckState(facts, rng);
    status = 'active';
    correctCount = 0;
    wrongCount = 0;
    timeoutCount = 0;
    currentStreak = 0;
    bestStreak = 0;
    totalResponseMs = 0;
    answeredCorrectForAvg = 0;
    failureReason = null;
    failedCard = null;
    lastResult = null;
    challengeFinishedElapsedMs = null;

    challengeTimer =
      sessionMode === 'challenge' ? createCountdown(normalizedChallengeMs, nowMs) : null;

    advanceCard(nowMs);
  }

  function tick(nowMs = Date.now()) {
    if (status !== 'active' || !cardTimer || !currentCard) return null;

    if (sessionMode === 'challenge' && challengeTimer) {
      const cardExpired = cardTimer.isExpired(nowMs);
      const challengeExpired = challengeTimer.isExpired(nowMs);
      const cardExpiresAt = cardTimer.expiresAtMs();
      const challengeExpiresAt = challengeTimer.expiresAtMs();

      if (cardExpired && (!challengeExpired || cardExpiresAt <= challengeExpiresAt)) {
        const fact = currentCard;
        applyFailure(fact, 'timeout');
        status = 'challenge_failed';
        failureReason = 'timeout';
        failedCard = fact;
        challengeFinishedElapsedMs = Math.min(
          normalizedChallengeMs,
          challengeTimer.elapsedMs(cardExpiresAt)
        );
        lastResult = {
          outcome: 'challenge_failed',
          failureReason: 'timeout',
          fact,
          responseMs: normalizedLimitMs
        };
        return lastResult;
      }

      if (challengeExpired) {
        status = 'challenge_won';
        challengeFinishedElapsedMs = normalizedChallengeMs;
        lastResult = {
          outcome: 'challenge_won',
          correctCount
        };
        return lastResult;
      }

      return null;
    }

    if (cardTimer.isExpired(nowMs)) {
      const fact = currentCard;
      applyFailure(fact, 'timeout');
      status = 'timeout_pause';
      lastResult = {
        outcome: 'timeout',
        fact,
        responseMs: normalizedLimitMs
      };
      return lastResult;
    }

    return null;
  }

  function recordCorrect(nowMs = Date.now()) {
    if (status !== 'active' || !cardTimer || !currentCard) return null;

    const expiryEvent = tick(nowMs);
    if (expiryEvent) return expiryEvent;

    const fact = currentCard;
    const responseMs = cardTimer.elapsedMs(nowMs);
    const stat = ensureStat(fact.id);
    stat.attempts += 1;
    stat.correct += 1;
    stat.failScore = Math.max(0, stat.failScore - 1);
    stat.lastResponseMs = responseMs;

    correctCount += 1;
    currentStreak += 1;
    if (currentStreak > bestStreak) bestStreak = currentStreak;
    totalResponseMs += responseMs;
    answeredCorrectForAvg += 1;

    lastResult = {
      outcome: 'correct',
      fact,
      responseMs
    };

    advanceCard(nowMs);
    return lastResult;
  }

  function recordWrong(nowMs = Date.now(), meta = {}) {
    if (status !== 'active' || !cardTimer || !currentCard) return null;

    const fact = currentCard;
    const responseMs = cardTimer.elapsedMs(nowMs);
    const enteredValue = meta && 'enteredValue' in meta ? meta.enteredValue : undefined;

    if (sessionMode === 'challenge' && challengeTimer) {
      applyFailure(fact, 'wrong');
      status = 'challenge_failed';
      failureReason = 'wrong';
      failedCard = fact;
      challengeFinishedElapsedMs = Math.min(
        normalizedChallengeMs,
        challengeTimer.elapsedMs(nowMs)
      );
      lastResult = {
        outcome: 'challenge_failed',
        failureReason: 'wrong',
        fact,
        responseMs,
        ...(enteredValue !== undefined ? { enteredValue } : {})
      };
      return lastResult;
    }

    applyFailure(fact, 'wrong');
    lastResult = {
      outcome: 'wrong',
      fact,
      responseMs,
      ...(enteredValue !== undefined ? { enteredValue } : {})
    };
    if (shouldPauseOnWrong) {
      status = 'wrong_pause';
    } else {
      advanceCard(nowMs);
    }
    return lastResult;
  }

  function nextCard(nowMs = Date.now()) {
    if (status !== 'timeout_pause' && status !== 'wrong_pause') return false;
    status = 'active';
    advanceCard(nowMs);
    return true;
  }

  function pause(nowMs = Date.now()) {
    if (sessionMode === 'challenge' || status !== 'active' || !cardTimer) return false;
    cardTimer.pause(nowMs);
    status = 'paused';
    return true;
  }

  function resume(nowMs = Date.now()) {
    if (status !== 'paused' || !cardTimer) return false;
    cardTimer.resume(nowMs);
    status = 'active';
    return true;
  }

  function stop() {
    if (
      status !== 'active' &&
      status !== 'paused' &&
      status !== 'timeout_pause' &&
      status !== 'wrong_pause'
    ) {
      return null;
    }

    status = 'idle';
    currentCard = null;
    cardTimer = null;
    challengeTimer = null;
    failureReason = null;
    failedCard = null;
    challengeFinishedElapsedMs = null;

    const summary = {
      outcome: 'stopped',
      correctCount,
      wrongCount,
      timeoutCount
    };
    lastResult = summary;
    return summary;
  }

  function snapshot(nowMs = Date.now()) {
    let weakCount = 0;
    for (const fact of facts) {
      if ((statsById[fact.id]?.failScore ?? 0) > 0) {
        weakCount += 1;
      }
    }

    const challengeElapsedMs =
      challengeFinishedElapsedMs !== null
        ? challengeFinishedElapsedMs
        : challengeTimer
          ? Math.min(normalizedChallengeMs, challengeTimer.elapsedMs(nowMs))
          : 0;

    const challengeRemainingMs =
      sessionMode === 'challenge'
        ? Math.max(0, normalizedChallengeMs - challengeElapsedMs)
        : 0;

    return {
      mode: sessionMode,
      status,
      phase: deck.phase,
      currentCard,
      totalCardsInDeck: facts.length,
      initialRemaining: deck.initialRemaining,
      timeLimitMs: normalizedLimitMs,
      cardRemainingMs: cardTimer ? cardTimer.remainingMs(nowMs) : normalizedLimitMs,
      cardProgress: cardTimer ? cardTimer.progress(nowMs) : 1,
      challengeDurationMs: normalizedChallengeMs,
      challengeRemainingMs,
      challengeElapsedMs,
      correctCount,
      wrongCount,
      timeoutCount,
      currentStreak,
      bestStreak,
      avgResponseMs:
        answeredCorrectForAvg > 0 ? Math.round(totalResponseMs / answeredCorrectForAvg) : 0,
      failureReason,
      failedCard,
      lastResult,
      weakCount,
      statsById
    };
  }

  return {
    start,
    tick,
    recordCorrect,
    recordWrong,
    nextCard,
    pause,
    resume,
    stop,
    snapshot
  };
}
