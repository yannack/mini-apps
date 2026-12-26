import { ALL_TABLES, sanitizeTables } from './deck.js';
import { DEFAULT_TIME_LIMIT_MS, MIN_TIME_LIMIT_MS, normalizeTimeLimitMs } from './timer.js';

export const STORAGE_PREFIX = 'jojo-multis:';

const SETTINGS_KEY = `${STORAGE_PREFIX}settings`;
const SOLO_SETTINGS_KEY = `${STORAGE_PREFIX}solo`;
const PROGRESS_KEY = `${STORAGE_PREFIX}progress`;

const DEFAULT_SOLO_TIME_LIMIT_MS = 3500;
const MAX_SOLO_TIME_LIMIT_MS = 15000;

export const DEFAULT_SETTINGS = Object.freeze({
  timeLimitMs: DEFAULT_TIME_LIMIT_MS,
  enabledTables: [...ALL_TABLES],
  showAnswer: true,
  soundEnabled: true
});

export const DEFAULT_SOLO_SETTINGS = Object.freeze({
  playStyle: 'adult',
  soloTimeLimitMs: DEFAULT_SOLO_TIME_LIMIT_MS
});

export const DEFAULT_PROGRESS = Object.freeze({
  statsById: {},
  challengeBestDurationMs: 0,
  challengeBestCount: 0,
  challengeWins: 0
});

function sanitizeSettings(raw) {
  if (!raw || typeof raw !== 'object') {
    return {
      timeLimitMs: DEFAULT_SETTINGS.timeLimitMs,
      enabledTables: [...ALL_TABLES],
      showAnswer: DEFAULT_SETTINGS.showAnswer,
      soundEnabled: DEFAULT_SETTINGS.soundEnabled
    };
  }
  const tables = sanitizeTables(raw.enabledTables);
  return {
    timeLimitMs: normalizeTimeLimitMs(raw.timeLimitMs),
    enabledTables: tables.length > 0 ? tables : [...ALL_TABLES],
    showAnswer: typeof raw.showAnswer === 'boolean' ? raw.showAnswer : DEFAULT_SETTINGS.showAnswer,
    soundEnabled:
      typeof raw.soundEnabled === 'boolean' ? raw.soundEnabled : DEFAULT_SETTINGS.soundEnabled
  };
}

function sanitizeSoloSettings(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SOLO_SETTINGS };
  }
  const playStyle = raw.playStyle === 'solo' ? 'solo' : 'adult';
  const rawLimit = Number(raw.soloTimeLimitMs);
  const soloTimeLimitMs = Number.isFinite(rawLimit)
    ? Math.round(Math.min(MAX_SOLO_TIME_LIMIT_MS, Math.max(MIN_TIME_LIMIT_MS, rawLimit)))
    : DEFAULT_SOLO_TIME_LIMIT_MS;
  return { playStyle, soloTimeLimitMs };
}

function sanitizeProgress(raw) {
  if (!raw || typeof raw !== 'object') {
    return {
      statsById: {},
      challengeBestDurationMs: 0,
      challengeBestCount: 0,
      challengeWins: 0
    };
  }
  const statsById =
    raw.statsById && typeof raw.statsById === 'object' && !Array.isArray(raw.statsById)
      ? raw.statsById
      : {};
  return {
    statsById,
    challengeBestDurationMs: Math.max(0, Number(raw.challengeBestDurationMs) || 0),
    challengeBestCount: Math.max(0, Number(raw.challengeBestCount) || 0),
    challengeWins: Math.max(0, Number(raw.challengeWins) || 0)
  };
}

export function loadSettings(storage) {
  try {
    const raw = storage.getItem(SETTINGS_KEY);
    if (!raw) return sanitizeSettings(null);
    return sanitizeSettings(JSON.parse(raw));
  } catch {
    return sanitizeSettings(null);
  }
}

export function saveSettings(storage, settings) {
  const clean = sanitizeSettings(settings);
  storage.setItem(SETTINGS_KEY, JSON.stringify(clean));
  return clean;
}

export function loadSoloSettings(storage) {
  try {
    const raw = storage.getItem(SOLO_SETTINGS_KEY);
    if (!raw) return sanitizeSoloSettings(null);
    return sanitizeSoloSettings(JSON.parse(raw));
  } catch {
    return sanitizeSoloSettings(null);
  }
}

export function saveSoloSettings(storage, soloSettings) {
  const clean = sanitizeSoloSettings(soloSettings);
  storage.setItem(SOLO_SETTINGS_KEY, JSON.stringify(clean));
  return clean;
}

export function loadProgress(storage) {
  try {
    const raw = storage.getItem(PROGRESS_KEY);
    if (!raw) return sanitizeProgress(null);
    return sanitizeProgress(JSON.parse(raw));
  } catch {
    return sanitizeProgress(null);
  }
}

export function saveProgress(storage, progress) {
  const clean = sanitizeProgress(progress);
  storage.setItem(PROGRESS_KEY, JSON.stringify(clean));
  return clean;
}

export function resetProgress(storage) {
  storage.removeItem(PROGRESS_KEY);
}
