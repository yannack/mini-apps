import test from 'node:test';
import assert from 'node:assert/strict';

import {
  STORAGE_PREFIX,
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
  loadProgress,
  saveProgress,
  resetProgress
} from '../src/js/storage.js';

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    key(index) {
      return Array.from(map.keys())[index] ?? null;
    },
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    }
  };
}

test('storage uses jojo-multis: namespace prefix for multi-app origin isolation', () => {
  assert.equal(STORAGE_PREFIX, 'jojo-multis:');
});

test('loadSettings returns clean defaults and handles corrupted JSON gracefully', () => {
  const mem = createMemoryStorage();
  assert.deepEqual(loadSettings(mem), DEFAULT_SETTINGS);
  assert.equal(DEFAULT_SETTINGS.timeLimitMs, 2000);
  assert.deepEqual(DEFAULT_SETTINGS.enabledTables, [2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.equal(DEFAULT_SETTINGS.showAnswer, true);

  mem.setItem(`${STORAGE_PREFIX}settings`, '{not valid json');
  assert.deepEqual(loadSettings(mem), DEFAULT_SETTINGS);
});

test('saveSettings and loadSettings persist and sanitize settings', () => {
  const mem = createMemoryStorage();
  saveSettings(mem, {
    timeLimitMs: 3000,
    enabledTables: [6, 7, 8],
    showAnswer: false,
    soundEnabled: false
  });

  const loaded = loadSettings(mem);
  assert.deepEqual(loaded, {
    timeLimitMs: 3000,
    enabledTables: [6, 7, 8],
    showAnswer: false,
    soundEnabled: false
  });

  // Invalid empty tables fall back to all tables; out-of-range timer gets clamped
  saveSettings(mem, {
    timeLimitMs: 50,
    enabledTables: [],
    showAnswer: true,
    soundEnabled: true
  });
  const sanitized = loadSettings(mem);
  assert.equal(sanitized.timeLimitMs, 500);
  assert.deepEqual(sanitized.enabledTables, [2, 3, 4, 5, 6, 7, 8, 9, 10]);
});

test('saveProgress, loadProgress, and resetProgress isolate sibling mini-app keys', () => {
  const mem = createMemoryStorage({
    'other-mini-app:state': '{"keep":true}'
  });

  const progress = {
    statsById: {
      '7x8': { attempts: 4, correct: 1, wrong: 2, timeout: 1, failScore: 3 }
    },
    challengeBestDurationMs: 42300,
    challengeBestCount: 28,
    challengeWins: 1
  };
  saveProgress(mem, progress);

  assert.deepEqual(loadProgress(mem), progress);

  resetProgress(mem);
  const afterReset = loadProgress(mem);
  assert.deepEqual(afterReset.statsById, {});
  assert.equal(afterReset.challengeBestDurationMs, 0);
  assert.equal(afterReset.challengeBestCount, 0);
  assert.equal(afterReset.challengeWins, 0);

  // Sibling mini-app storage on mini-apps.brehon.fr must remain untouched!
  assert.equal(mem.getItem('other-mini-app:state'), '{"keep":true}');
});
