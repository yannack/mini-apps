import { sanitizeListIds } from './words.js';

export const STORAGE_PREFIX = 'jojo-dictee:';

const SETTINGS_KEY = `${STORAGE_PREFIX}settings`;
const PROGRESS_KEY = `${STORAGE_PREFIX}progress`;

export const DEFAULT_SETTINGS = Object.freeze({
  enabledLists: [1],
  showWord: false,
  includeSentence: true,
  speechRate: 0.92,
  soundEnabled: true
});

export const DEFAULT_PROGRESS = Object.freeze({
  statsById: {},
  perfectBatches: 0
});

function sanitizeSettings(raw) {
  if (!raw || typeof raw !== 'object') {
    return {
      enabledLists: [...DEFAULT_SETTINGS.enabledLists],
      showWord: DEFAULT_SETTINGS.showWord,
      includeSentence: DEFAULT_SETTINGS.includeSentence,
      speechRate: DEFAULT_SETTINGS.speechRate,
      soundEnabled: DEFAULT_SETTINGS.soundEnabled
    };
  }
  const lists = sanitizeListIds(raw.enabledLists);
  const rawRate = Number(raw.speechRate);
  const speechRate = Number.isFinite(rawRate)
    ? Math.round(Math.min(1.3, Math.max(0.5, rawRate)) * 100) / 100
    : DEFAULT_SETTINGS.speechRate;

  return {
    enabledLists: lists.length > 0 ? lists : [...DEFAULT_SETTINGS.enabledLists],
    showWord: typeof raw.showWord === 'boolean' ? raw.showWord : DEFAULT_SETTINGS.showWord,
    includeSentence:
      typeof raw.includeSentence === 'boolean'
        ? raw.includeSentence
        : DEFAULT_SETTINGS.includeSentence,
    speechRate,
    soundEnabled:
      typeof raw.soundEnabled === 'boolean' ? raw.soundEnabled : DEFAULT_SETTINGS.soundEnabled
  };
}

function sanitizeProgress(raw) {
  if (!raw || typeof raw !== 'object') {
    return { statsById: {}, perfectBatches: 0 };
  }
  const statsById =
    raw.statsById && typeof raw.statsById === 'object' && !Array.isArray(raw.statsById)
      ? raw.statsById
      : {};
  return {
    statsById,
    perfectBatches: Math.max(0, Number(raw.perfectBatches) || 0)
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
