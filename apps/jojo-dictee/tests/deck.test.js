import test from 'node:test';
import assert from 'node:assert/strict';

import { buildWordPool } from '../src/js/words.js';
import {
  shuffle,
  createDeckState,
  drawNextWord,
  pickBatchWords
} from '../src/js/deck.js';

function createSeededRng(seed = 314) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

test('shuffle returns a new shuffled array without mutating input', () => {
  const input = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const out = shuffle(input, createSeededRng(7));
  assert.deepEqual(input, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.notDeepEqual(out, input);
  assert.deepEqual([...out].sort((a, b) => a - b), input);
});

test('Phase 1 visits every selected word once in random order before entering adaptive phase', () => {
  const words = buildWordPool([2, 4]); // 20 words
  const rng = createSeededRng(12);
  const deck = createDeckState(words, rng);

  assert.equal(deck.phase, 'initial');
  assert.equal(deck.initialRemaining, 20);

  const seen = [];
  for (let i = 0; i < 20; i++) {
    seen.push(drawNextWord(deck, {}, rng).id);
  }
  assert.equal(new Set(seen).size, 20);
  assert.equal(deck.initialRemaining, 0);

  const adaptiveWord = drawNextWord(deck, {}, rng);
  assert.ok(adaptiveWord);
  assert.equal(deck.phase, 'adaptive');
});

test('Phase 2 intensely repeats missed words while keeping mastered words in rotation', () => {
  const words = buildWordPool([1, 2, 3, 4, 5]); // 52 words
  const rng = createSeededRng(2026);
  const deck = createDeckState(words, rng);

  for (let i = 0; i < words.length; i++) {
    drawNextWord(deck, {}, rng);
  }

  const weakIds = [words[0].id, words[10].id, words[25].id];
  const statsById = {
    [weakIds[0]]: { failScore: 6, attempts: 3, wrong: 3 },
    [weakIds[1]]: { failScore: 2, attempts: 1, wrong: 1 },
    [weakIds[2]]: { failScore: 2, attempts: 1, wrong: 1 }
  };

  const counts = new Map();
  let prev = deck.recentIds[deck.recentIds.length - 1];
  const draws = 1500;
  for (let i = 0; i < draws; i++) {
    const w = drawNextWord(deck, statsById, rng);
    assert.notEqual(w.id, prev, 'Never repeat exact same word back-to-back');
    prev = w.id;
    counts.set(w.id, (counts.get(w.id) || 0) + 1);
  }

  const weakSet = new Set(weakIds);
  let weakTotal = 0;
  let masteredTotal = 0;
  for (const w of words) {
    const c = counts.get(w.id) || 0;
    if (weakSet.has(w.id)) weakTotal += c;
    else masteredTotal += c;
  }

  const avgWeak = weakTotal / weakSet.size;
  const avgMastered = masteredTotal / (words.length - weakSet.size);
  assert.ok(avgWeak > avgMastered * 4, `Expected weak avg ${avgWeak} > 4x mastered ${avgMastered}`);
  assert.ok(masteredTotal >= draws * 0.25, `Expected mastered draws >= 25% of ${draws}`);
  assert.ok((counts.get(weakIds[0]) || 0) > (counts.get(weakIds[1]) || 0) * 1.4);
});

test('pickBatchWords returns full list when pool <= 12, or 10 unique words prioritizing weak words', () => {
  const list1 = buildWordPool([1]); // 11 words -> include all 11 of Liste 1
  const batch1 = pickBatchWords(list1, {}, 10, createSeededRng(1));
  assert.equal(batch1.length, list1.length);
  assert.equal(new Set(batch1.map((w) => w.id)).size, list1.length);

  const many = buildWordPool([1, 2, 3, 4]); // 42 words -> pick 10, prioritizing weak words
  const weakStats = {
    [many[0].id]: { failScore: 6 },
    [many[5].id]: { failScore: 4 },
    [many[15].id]: { failScore: 2 }
  };
  const batchMany = pickBatchWords(many, weakStats, 10, createSeededRng(2));
  assert.equal(batchMany.length, 10);
  const batchIds = new Set(batchMany.map((w) => w.id));
  assert.equal(batchIds.size, 10);
  assert.ok(batchIds.has(many[0].id));
  assert.ok(batchIds.has(many[5].id));
  assert.ok(batchIds.has(many[15].id));
});
