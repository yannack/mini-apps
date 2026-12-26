import { ALL_TABLES } from './deck.js';

export function getTableMastery(table, statsById = {}) {
  const stats = statsById || {};
  const total = ALL_TABLES.length;
  let seen = 0;
  let mastered = 0;
  let weak = 0;

  for (const b of ALL_TABLES) {
    const entry = stats[`${table}x${b}`];
    if (entry && entry.attempts > 0) {
      seen += 1;
      const failScore = entry.failScore || 0;
      if (failScore > 0) {
        weak += 1;
      } else if ((entry.correct || 0) > 0) {
        mastered += 1;
      }
    }
  }

  return {
    table,
    total,
    seen,
    mastered,
    weak,
    starred: mastered === total
  };
}

export function getAllTableMasteries(statsById = {}) {
  const tables = ALL_TABLES.map((t) => getTableMastery(t, statsById));
  const totalStars = tables.filter((t) => t.starred).length;
  return {
    tables,
    totalStars,
    allStarred: totalStars === ALL_TABLES.length
  };
}

export function detectNewlyStarredTables(prevStatsById = {}, nextStatsById = {}) {
  const newlyStarred = [];
  for (const t of ALL_TABLES) {
    const before = getTableMastery(t, prevStatsById).starred;
    const after = getTableMastery(t, nextStatsById).starred;
    if (!before && after) {
      newlyStarred.push(t);
    }
  }
  return newlyStarred;
}
