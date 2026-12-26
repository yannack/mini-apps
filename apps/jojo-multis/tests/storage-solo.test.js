import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_SOLO_SETTINGS,
  loadSoloSettings,
  saveSoloSettings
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

test('loadSoloSettings returns clean defaults and handles invalid JSON', () => {
  const mem = createMemoryStorage();
  assert.deepEqual(loadSoloSettings(mem), {
    playStyle: 'adult',
    soloTimeLimitMs: 3500
  });
  assert.deepEqual(DEFAULT_SOLO_SETTINGS, {
    playStyle: 'adult',
    soloTimeLimitMs: 3500
  });

  mem.setItem('jojo-multis:solo', 'broken{json');
  assert.deepEqual(loadSoloSettings(mem), DEFAULT_SOLO_SETTINGS);
});

test('saveSoloSettings persists and sanitizes playStyle and soloTimeLimitMs', () => {
  const mem = createMemoryStorage();
  saveSoloSettings(mem, { playStyle: 'solo', soloTimeLimitMs: 4500 });
  assert.deepEqual(loadSoloSettings(mem), {
    playStyle: 'solo',
    soloTimeLimitMs: 4500
  });

  saveSoloSettings(mem, { playStyle: 'invalid', soloTimeLimitMs: 99999 });
  assert.deepEqual(loadSoloSettings(mem), {
    playStyle: 'adult',
    soloTimeLimitMs: 15000
  });

  saveSoloSettings(mem, { playStyle: 'solo', soloTimeLimitMs: 100 });
  assert.deepEqual(loadSoloSettings(mem), {
    playStyle: 'solo',
    soloTimeLimitMs: 500
  });
});
