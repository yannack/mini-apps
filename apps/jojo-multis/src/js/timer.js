export const DEFAULT_TIME_LIMIT_MS = 2000;
export const MIN_TIME_LIMIT_MS = 500;
export const MAX_TIME_LIMIT_MS = 10000;
export const CHALLENGE_DURATION_MS = 60000;

export function normalizeTimeLimitMs(ms) {
  const num = Number(ms);
  if (!Number.isFinite(num)) return DEFAULT_TIME_LIMIT_MS;
  return Math.round(Math.min(MAX_TIME_LIMIT_MS, Math.max(MIN_TIME_LIMIT_MS, num)));
}

export function createCountdown(durationMs, startTimeMs) {
  const duration = Math.max(0, Number(durationMs) || 0);
  const startedAt = Number(startTimeMs) || 0;
  let pausedAt = null;
  let totalPausedMs = 0;

  function elapsedMs(nowMs) {
    const ref = pausedAt !== null ? pausedAt : nowMs;
    return Math.max(0, ref - startedAt - totalPausedMs);
  }

  function remainingMs(nowMs) {
    return Math.max(0, duration - elapsedMs(nowMs));
  }

  function progress(nowMs) {
    if (duration <= 0) return 0;
    return remainingMs(nowMs) / duration;
  }

  function isExpired(nowMs) {
    return elapsedMs(nowMs) >= duration;
  }

  function expiresAtMs() {
    if (pausedAt !== null) return null;
    return startedAt + totalPausedMs + duration;
  }

  function isPaused() {
    return pausedAt !== null;
  }

  function pause(nowMs) {
    if (pausedAt === null) {
      pausedAt = nowMs;
    }
  }

  function resume(nowMs) {
    if (pausedAt !== null) {
      totalPausedMs += Math.max(0, nowMs - pausedAt);
      pausedAt = null;
    }
  }

  return {
    elapsedMs,
    remainingMs,
    progress,
    isExpired,
    expiresAtMs,
    isPaused,
    pause,
    resume
  };
}
