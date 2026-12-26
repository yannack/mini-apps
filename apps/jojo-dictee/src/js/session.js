import { ALL_LIST_IDS, WORD_LISTS, buildWordPool } from './words.js';
import { createDeckState, drawNextWord, pickBatchWords } from './deck.js';

const MAX_FAIL_SCORE = 6;
const FAIL_SCORE_PENALTY = 2;

function cloneStats(initialStats) {
  const out = {};
  if (!initialStats || typeof initialStats !== 'object') return out;
  for (const [id, entry] of Object.entries(initialStats)) {
    if (!entry || typeof entry !== 'object') continue;
    out[id] = {
      attempts: Number(entry.attempts) || 0,
      correct: Number(entry.correct) || 0,
      wrong: Number(entry.wrong) || 0,
      failScore: Math.max(0, Math.min(MAX_FAIL_SCORE, Number(entry.failScore) || 0))
    };
  }
  return out;
}

export function getListMastery(listId, statsById = {}) {
  const list = WORD_LISTS.find((l) => l.id === listId);
  const words = list ? list.words : [];
  const stats = statsById || {};
  let seen = 0;
  let mastered = 0;
  let weak = 0;

  for (const w of words) {
    const s = stats[w.id];
    if (s && s.attempts > 0) {
      seen += 1;
      if ((s.failScore || 0) > 0) {
        weak += 1;
      } else if ((s.correct || 0) > 0) {
        mastered += 1;
      }
    }
  }

  return {
    listId,
    total: words.length,
    seen,
    mastered,
    weak,
    starred: words.length > 0 && mastered === words.length
  };
}

export function getAllListMasteries(statsById = {}) {
  const lists = ALL_LIST_IDS.map((id) => getListMastery(id, statsById));
  const totalStars = lists.filter((l) => l.starred).length;
  return {
    lists,
    totalStars,
    allStarred: totalStars === ALL_LIST_IDS.length
  };
}

export function detectNewlyStarredLists(prevStatsById = {}, nextStatsById = {}) {
  const newly = [];
  for (const id of ALL_LIST_IDS) {
    if (!getListMastery(id, prevStatsById).starred && getListMastery(id, nextStatsById).starred) {
      newly.push(id);
    }
  }
  return newly;
}

export function createSession({
  mode = 'flashcard',
  listIds = [1],
  batchSize = 10,
  initialStats = {},
  rng = Math.random
} = {}) {
  const sessionMode = mode === 'batch' ? 'batch' : 'flashcard';
  const words = buildWordPool(listIds);
  const statsById = cloneStats(initialStats);

  let deck = createDeckState(words, rng);
  let status = 'idle';
  let currentWord = null;
  let revealed = false;

  let correctCount = 0;
  let wrongCount = 0;
  let currentStreak = 0;
  let bestStreak = 0;
  let lastResult = null;

  // Batch mode state
  let batchWords = [];
  let batchIndex = 0;
  let batchMarks = {};

  function ensureStat(id) {
    if (!statsById[id]) {
      statsById[id] = {
        attempts: 0,
        correct: 0,
        wrong: 0,
        failScore: 0
      };
    }
    return statsById[id];
  }

  function applyCorrect(word) {
    const s = ensureStat(word.id);
    s.attempts += 1;
    s.correct += 1;
    s.failScore = Math.max(0, s.failScore - 1);
  }

  function applyWrong(word) {
    const s = ensureStat(word.id);
    s.attempts += 1;
    s.wrong += 1;
    s.failScore = Math.min(MAX_FAIL_SCORE, s.failScore + FAIL_SCORE_PENALTY);
  }

  function start() {
    correctCount = 0;
    wrongCount = 0;
    currentStreak = 0;
    bestStreak = 0;
    lastResult = null;
    revealed = false;

    if (sessionMode === 'batch') {
      batchWords = pickBatchWords(words, statsById, batchSize, rng);
      batchIndex = 0;
      batchMarks = Object.fromEntries(batchWords.map((w) => [w.id, true]));
      currentWord = batchWords[0] ?? null;
      status = 'batch_dictating';
      return;
    }

    deck = createDeckState(words, rng);
    currentWord = drawNextWord(deck, statsById, rng);
    status = 'active';
  }

  function reveal() {
    if (status !== 'active') return false;
    revealed = true;
    return true;
  }

  function recordCorrect() {
    if (status !== 'active' || !currentWord) return null;
    const word = currentWord;
    applyCorrect(word);
    correctCount += 1;
    currentStreak += 1;
    if (currentStreak > bestStreak) bestStreak = currentStreak;

    lastResult = { outcome: 'correct', word };
    currentWord = drawNextWord(deck, statsById, rng);
    revealed = false;
    return lastResult;
  }

  function recordWrong() {
    if (status !== 'active' || !currentWord) return null;
    const word = currentWord;
    applyWrong(word);
    wrongCount += 1;
    currentStreak = 0;

    lastResult = { outcome: 'wrong', word };
    currentWord = drawNextWord(deck, statsById, rng);
    revealed = false;
    return lastResult;
  }

  function nextBatchWord() {
    if (status !== 'batch_dictating') return false;
    if (batchIndex < batchWords.length - 1) {
      batchIndex += 1;
      currentWord = batchWords[batchIndex];
      return true;
    }
    status = 'batch_review';
    currentWord = null;
    return true;
  }

  function prevBatchWord() {
    if (status !== 'batch_dictating' || batchIndex <= 0) return false;
    batchIndex -= 1;
    currentWord = batchWords[batchIndex];
    return true;
  }

  function toggleBatchMark(wordId) {
    if (status !== 'batch_review' || !(wordId in batchMarks)) return false;
    batchMarks[wordId] = !batchMarks[wordId];
    return true;
  }

  function submitBatchReview() {
    if (status !== 'batch_review') return null;
    let ok = 0;
    let missed = 0;
    for (const w of batchWords) {
      if (batchMarks[w.id]) {
        applyCorrect(w);
        ok += 1;
      } else {
        applyWrong(w);
        missed += 1;
      }
    }
    correctCount = ok;
    wrongCount = missed;
    status = 'batch_done';
    lastResult = {
      outcome: 'batch_done',
      correctCount: ok,
      wrongCount: missed,
      total: batchWords.length,
      perfect: missed === 0 && batchWords.length > 0
    };
    return lastResult;
  }

  function stop() {
    if (status !== 'active' && status !== 'batch_dictating' && status !== 'batch_review') {
      return null;
    }
    status = 'idle';
    currentWord = null;
    revealed = false;
    batchWords = [];
    batchIndex = 0;
    batchMarks = {};
    const summary = {
      outcome: 'stopped',
      correctCount,
      wrongCount
    };
    lastResult = summary;
    return summary;
  }

  function snapshot() {
    let weakCount = 0;
    for (const w of words) {
      if ((statsById[w.id]?.failScore ?? 0) > 0) weakCount += 1;
    }

    return {
      mode: sessionMode,
      status,
      phase: deck.phase,
      currentWord,
      revealed,
      totalWordsInPool: words.length,
      initialRemaining: deck.initialRemaining,
      correctCount,
      wrongCount,
      currentStreak,
      bestStreak,
      weakCount,
      batchWords: [...batchWords],
      batchIndex,
      batchMarks: { ...batchMarks },
      lastResult,
      statsById
    };
  }

  return {
    start,
    reveal,
    recordCorrect,
    recordWrong,
    nextBatchWord,
    prevBatchWord,
    toggleBatchMark,
    submitBatchReview,
    stop,
    snapshot
  };
}
