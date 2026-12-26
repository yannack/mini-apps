import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getTableMastery,
  getAllTableMasteries,
  detectNewlyStarredTables
} from '../src/js/mastery.js';

function makeMasteredTableStats(table) {
  const stats = {};
  for (let b = 2; b <= 10; b++) {
    stats[`${table}x${b}`] = { attempts: 1, correct: 1, wrong: 0, timeout: 0, failScore: 0 };
  }
  return stats;
}

test('getTableMastery reports unseen, partial, weak, and starred states accurately', () => {
  const empty = getTableMastery(7, {});
  assert.deepEqual(empty, {
    table: 7,
    total: 9,
    seen: 0,
    mastered: 0,
    weak: 0,
    starred: false
  });

  // 8 of 9 mastered -> not starred yet
  const almost = makeMasteredTableStats(7);
  delete almost['7x8'];
  assert.deepEqual(getTableMastery(7, almost), {
    table: 7,
    total: 9,
    seen: 8,
    mastered: 8,
    weak: 0,
    starred: false
  });

  // All 9 mastered -> starred!
  const full = makeMasteredTableStats(7);
  assert.deepEqual(getTableMastery(7, full), {
    table: 7,
    total: 9,
    seen: 9,
    mastered: 9,
    weak: 0,
    starred: true
  });

  // If one fact regresses (failScore > 0), table loses star until recovered
  full['7x8'] = { attempts: 2, correct: 1, wrong: 1, timeout: 0, failScore: 2 };
  assert.deepEqual(getTableMastery(7, full), {
    table: 7,
    total: 9,
    seen: 9,
    mastered: 8,
    weak: 1,
    starred: false
  });
});

test('getAllTableMasteries aggregates stars across tables 2 through 10', () => {
  const stats = {
    ...makeMasteredTableStats(2),
    ...makeMasteredTableStats(5),
    ...makeMasteredTableStats(10)
  };
  const summary = getAllTableMasteries(stats);
  assert.equal(summary.tables.length, 9);
  assert.equal(summary.totalStars, 3);
  assert.equal(summary.allStarred, false);
  assert.deepEqual(
    summary.tables.filter((t) => t.starred).map((t) => t.table),
    [2, 5, 10]
  );
});

test('detectNewlyStarredTables returns only tables that just crossed into starred status', () => {
  const prev = {
    ...makeMasteredTableStats(2),
    ...makeMasteredTableStats(7)
  };
  delete prev['7x9'];

  const next = {
    ...prev,
    '7x9': { attempts: 1, correct: 1, wrong: 0, timeout: 0, failScore: 0 }
  };

  // Table 2 was already starred, only Table 7 is newly starred
  assert.deepEqual(detectNewlyStarredTables(prev, next), [7]);
  assert.deepEqual(detectNewlyStarredTables(next, next), []);
});
