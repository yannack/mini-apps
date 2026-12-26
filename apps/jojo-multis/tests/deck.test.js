import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ALL_TABLES,
  buildFacts,
  shuffle,
  createDeckState,
  drawNextFact
} from '../src/js/deck.js';

function createSeededRng(seed = 42) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

test('ALL_TABLES covers tables 2 through 10', () => {
  assert.deepEqual(ALL_TABLES, [2, 3, 4, 5, 6, 7, 8, 9, 10]);
});

test('buildFacts generates all 81 ordered pairs for tables 2 to 10 by default', () => {
  const facts = buildFacts();
  assert.equal(facts.length, 81);

  const ids = new Set(facts.map((f) => f.id));
  assert.equal(ids.size, 81);
  assert.ok(ids.has('2x2'));
  assert.ok(ids.has('10x10'));
  assert.ok(ids.has('3x7'));
  assert.ok(ids.has('7x3'));

  const sevenByEight = facts.find((f) => f.id === '7x8');
  assert.deepEqual(sevenByEight, { id: '7x8', a: 7, b: 8, answer: 56 });
});

test('buildFacts filters cleanly by selected tables', () => {
  const table7 = buildFacts([7]);
  assert.equal(table7.length, 9);
  assert.deepEqual(
    table7.map((f) => f.id),
    ['7x2', '7x3', '7x4', '7x5', '7x6', '7x7', '7x8', '7x9', '7x10']
  );

  const tables3And7 = buildFacts([7, 3, 7]);
  assert.equal(tables3And7.length, 18);
  assert.ok(tables3And7.every((f) => (f.a === 3 || f.a === 7) && f.b >= 2 && f.b <= 10));
});

test('buildFacts rejects empty or invalid table selection', () => {
  assert.throws(() => buildFacts([]), /table/i);
  assert.throws(() => buildFacts([1, 11]), /table/i);
});

test('shuffle returns a new shuffled array without mutating input', () => {
  const original = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const copy = [...original];
  const shuffledA = shuffle(original, createSeededRng(123));
  const shuffledB = shuffle(original, createSeededRng(123));

  assert.deepEqual(original, copy);
  assert.deepEqual(shuffledA, shuffledB);
  assert.notDeepEqual(shuffledA, original);
  assert.deepEqual([...shuffledA].sort((a, b) => a - b), original);
});

test('Phase 1 visits every fact exactly once in randomized order before entering adaptive phase', () => {
  const facts = buildFacts([6, 7]); // 18 facts
  const rng = createSeededRng(99);
  const deck = createDeckState(facts, rng);
  const statsById = {};

  assert.equal(deck.phase, 'initial');
  assert.equal(deck.initialRemaining, 18);

  const seen = [];
  for (let i = 0; i < 18; i++) {
    const fact = drawNextFact(deck, statsById, rng);
    seen.push(fact.id);
    assert.equal(deck.initialRemaining, 18 - (i + 1));
  }

  assert.equal(new Set(seen).size, 18);
  assert.notDeepEqual(seen, facts.map((f) => f.id));

  // Next draw transitions to adaptive phase
  const adaptiveFact = drawNextFact(deck, statsById, rng);
  assert.ok(adaptiveFact);
  assert.equal(deck.phase, 'adaptive');
});

test('Phase 2 repeats failed facts intensely while keeping mastered facts in rotation', () => {
  const facts = buildFacts(); // 81 facts
  const rng = createSeededRng(2026);
  const deck = createDeckState(facts, rng);

  // Exhaust Phase 1
  for (let i = 0; i < facts.length; i++) {
    drawNextFact(deck, {}, rng);
  }

  // Mark 3 weak facts (one failed more heavily than the others)
  const statsById = {
    '7x8': { failScore: 6, attempts: 3, wrong: 3 },
    '8x7': { failScore: 2, attempts: 1, wrong: 1 },
    '6x9': { failScore: 2, attempts: 1, wrong: 1 }
  };

  const counts = new Map();
  let previousId = deck.recentIds[deck.recentIds.length - 1] ?? null;
  const totalDraws = 2000;

  for (let i = 0; i < totalDraws; i++) {
    const fact = drawNextFact(deck, statsById, rng);
    // Anti-back-to-back guard
    assert.notEqual(fact.id, previousId, 'Must never draw the exact same card twice in a row');
    previousId = fact.id;
    counts.set(fact.id, (counts.get(fact.id) || 0) + 1);
  }

  assert.equal(deck.phase, 'adaptive');

  const weakIds = new Set(['7x8', '8x7', '6x9']);
  let weakDraws = 0;
  let masteredDraws = 0;
  let distinctMasteredSeen = 0;

  for (const fact of facts) {
    const c = counts.get(fact.id) || 0;
    if (weakIds.has(fact.id)) {
      weakDraws += c;
    } else {
      masteredDraws += c;
      if (c > 0) distinctMasteredSeen++;
    }
  }

  const avgWeakPerCard = weakDraws / weakIds.size;
  const avgMasteredPerCard = masteredDraws / (facts.length - weakIds.size);

  // Weak facts should appear dramatically more often per card than mastered facts
  assert.ok(
    avgWeakPerCard > avgMasteredPerCard * 5,
    `Expected weak per-card avg (${avgWeakPerCard.toFixed(1)}) > 5x mastered (${avgMasteredPerCard.toFixed(1)})`
  );

  // Heavier failScore (7x8 = 6) should appear more often than lighter failScore (6x9 = 2)
  assert.ok(
    (counts.get('7x8') || 0) > (counts.get('6x9') || 0) * 1.5,
    `Expected 7x8 (${counts.get('7x8')}) to appear >1.5x more often than 6x9 (${counts.get('6x9')})`
  );

  // Mastered facts must still stay actively in rotation
  assert.ok(
    masteredDraws >= totalDraws * 0.25,
    `Expected mastered draws (${masteredDraws}) to be at least 25% of total (${totalDraws})`
  );
  assert.ok(
    distinctMasteredSeen >= 70,
    `Expected broad mastered rotation, got ${distinctMasteredSeen}/78 distinct mastered cards`
  );
});

test('Phase 2 handles all-weak and all-mastered decks without crashing or repeating back-to-back', () => {
  const facts = buildFacts([9]); // 9 facts
  const rng = createSeededRng(7);
  const deck = createDeckState(facts, rng);
  for (let i = 0; i < facts.length; i++) drawNextFact(deck, {}, rng);

  // All weak
  const allWeak = Object.fromEntries(facts.map((f) => [f.id, { failScore: 2 }]));
  let prev = deck.recentIds[deck.recentIds.length - 1];
  for (let i = 0; i < 50; i++) {
    const f = drawNextFact(deck, allWeak, rng);
    assert.notEqual(f.id, prev);
    prev = f.id;
  }

  // All mastered
  for (let i = 0; i < 50; i++) {
    const f = drawNextFact(deck, {}, rng);
    assert.notEqual(f.id, prev);
    prev = f.id;
  }
});
