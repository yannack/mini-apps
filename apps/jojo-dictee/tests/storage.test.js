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

test('storage uses jojo-dictee: namespace prefix isolated from jojo-multis', () => {
  assert.equal(STORAGE_PREFIX, 'jojo-dictee:');
});

test('loadSettings returns clean defaults and survives corrupt JSON', () => {
  const mem = createMemoryStorage();
  assert.deepEqual(loadSettings(mem), DEFAULT_SETTINGS);
  assert.deepEqual(DEFAULT_SETTINGS.enabledLists, [1]);
  assert.equal(DEFAULT_SETTINGS.showWord, false);
  assert.equal(DEFAULT_SETTINGS.includeSentence, true);

  mem.setItem('jojo-dictee:settings', '{invalid');
  assert.deepEqual(loadSettings(mem), DEFAULT_SETTINGS);
});

test('saveSettings sanitizes list selection and speech rate', () => {
  const mem = createMemoryStorage();
  saveSettings(mem, {
    enabledLists: [3, 1, 99],
    showWord: true,
    includeSentence: false,
    speechRate: 0.75,
    soundEnabled: false
  });
  assert.deepEqual(loadSettings(mem), {
    enabledLists: [1, 3],
    showWord: true,
    includeSentence: false,
    speechRate: 0.75,
    soundEnabled: false
  });

  // Empty lists fall back to [1]; out-of-range speechRate clamps to [0.5, 1.3]
  saveSettings(mem, {
    enabledLists: [],
    speechRate: 5
  });
  const clamped = loadSettings(mem);
  assert.deepEqual(clamped.enabledLists, [1]);
  assert.equal(clamped.speechRate, 1.3);
});

test('saveProgress, loadProgress, and resetProgress leave jojo-multis keys untouched', () => {
  const mem = createMemoryStorage({
    'jojo-multis:progress': '{"challengeWins":3}'
  });

  const prog = {
    statsById: {
      bientot: { attempts: 2, correct: 1, wrong: 1, failScore: 2 }
    },
    perfectBatches: 2
  };
  saveProgress(mem, prog);
  assert.deepEqual(loadProgress(mem), prog);

  resetProgress(mem);
  assert.deepEqual(loadProgress(mem), {
    statsById: {},
    perfectBatches: 0
  });
  assert.equal(mem.getItem('jojo-multis:progress'), '{"challengeWins":3}');
});
