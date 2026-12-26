import test from 'node:test';
import assert from 'node:assert/strict';

import { buildWordPool } from '../src/js/words.js';
import {
  createSession,
  getListMastery,
  getAllListMasteries,
  detectNewlyStarredLists
} from '../src/js/session.js';

function createSeededRng(seed = 55) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

test('flashcard mode supports reveal, correct/wrong grading, adaptive phase, and zero-penalty stop()', () => {
  const session = createSession({
    mode: 'flashcard',
    listIds: [2], // 10 words
    rng: createSeededRng(1)
  });

  assert.equal(session.snapshot().status, 'idle');
  session.start();

  let snap = session.snapshot();
  assert.equal(snap.status, 'active');
  assert.equal(snap.phase, 'initial');
  assert.equal(snap.revealed, false);
  const firstWord = snap.currentWord;

  session.reveal();
  assert.equal(session.snapshot().revealed, true);

  const wrongRes = session.recordWrong();
  assert.equal(wrongRes.outcome, 'wrong');
  assert.equal(wrongRes.word.id, firstWord.id);

  snap = session.snapshot();
  assert.equal(snap.wrongCount, 1);
  assert.equal(snap.currentStreak, 0);
  assert.equal(snap.statsById[firstWord.id].failScore, 2);
  assert.equal(snap.revealed, false);
  assert.notEqual(snap.currentWord.id, firstWord.id);

  const secondWord = snap.currentWord;
  const okRes = session.recordCorrect();
  assert.equal(okRes.outcome, 'correct');
  assert.equal(okRes.word.id, secondWord.id);
  assert.equal(session.snapshot().correctCount, 1);
  assert.equal(session.snapshot().currentStreak, 1);

  // Stop mid-word without grading the current word
  const inFlight = session.snapshot().currentWord;
  const stopRes = session.stop();
  assert.deepEqual(stopRes, {
    outcome: 'stopped',
    correctCount: 1,
    wrongCount: 1
  });
  assert.equal(session.snapshot().status, 'idle');
  assert.equal(session.snapshot().currentWord, null);
  assert.equal(session.snapshot().statsById[inFlight.id], undefined);
});

test('batch mode dictates words one by one, enters review sheet, toggles misses, and commits stats', () => {
  const session = createSession({
    mode: 'batch',
    listIds: [2], // 10 words
    rng: createSeededRng(9)
  });

  session.start();
  let snap = session.snapshot();
  assert.equal(snap.status, 'batch_dictating');
  assert.equal(snap.batchWords.length, 10);
  assert.equal(snap.batchIndex, 0);

  // Step through all 10 words
  for (let i = 0; i < 9; i++) {
    assert.equal(session.nextBatchWord(), true);
    assert.equal(session.snapshot().batchIndex, i + 1);
  }

  // Stepping back works before finishing
  assert.equal(session.prevBatchWord(), true);
  assert.equal(session.snapshot().batchIndex, 8);
  session.nextBatchWord(); // back to index 9

  // Advancing past the last word opens the answer review sheet
  session.nextBatchWord();
  snap = session.snapshot();
  assert.equal(snap.status, 'batch_review');
  // By default all 10 words are marked correct (true) until Mom/Jojo taps mistakes
  assert.equal(Object.values(snap.batchMarks).every((v) => v === true), true);

  // Mark 2 words as wrong
  const w0 = snap.batchWords[0].id;
  const w3 = snap.batchWords[3].id;
  session.toggleBatchMark(w0);
  session.toggleBatchMark(w3);
  assert.equal(session.snapshot().batchMarks[w0], false);
  assert.equal(session.snapshot().batchMarks[w3], false);

  // Submit review -> updates statsById and transitions to batch_done
  const result = session.submitBatchReview();
  assert.equal(result.outcome, 'batch_done');
  assert.equal(result.correctCount, 8);
  assert.equal(result.wrongCount, 2);
  assert.equal(result.total, 10);
  assert.equal(result.perfect, false);

  const finalSnap = session.snapshot();
  assert.equal(finalSnap.status, 'batch_done');
  assert.equal(finalSnap.statsById[w0].failScore, 2);
  assert.equal(finalSnap.statsById[w3].failScore, 2);
  assert.equal(finalSnap.statsById[snap.batchWords[1].id].correct, 1);
  assert.equal(finalSnap.statsById[snap.batchWords[1].id].failScore, 0);
});

test('batch mode stop() before submit does not mutate stats', () => {
  const session = createSession({
    mode: 'batch',
    listIds: [4],
    rng: createSeededRng(3)
  });

  session.start();
  session.nextBatchWord();
  const res = session.stop();
  assert.equal(res.outcome, 'stopped');
  assert.equal(session.snapshot().status, 'idle');
  assert.deepEqual(session.snapshot().statsById, {});
});

test('list mastery awards stars per list and detects newly starred lists', () => {
  const list2Words = buildWordPool([2]);
  const prevStats = {};
  for (const w of list2Words.slice(0, 9)) {
    prevStats[w.id] = { attempts: 1, correct: 1, wrong: 0, failScore: 0 };
  }

  assert.equal(getListMastery(2, prevStats).starred, false);
  assert.equal(getListMastery(2, prevStats).mastered, 9);

  const nextStats = {
    ...prevStats,
    [list2Words[9].id]: { attempts: 1, correct: 1, wrong: 0, failScore: 0 }
  };

  assert.equal(getListMastery(2, nextStats).starred, true);
  assert.equal(getAllListMasteries(nextStats).totalStars, 1);
  assert.deepEqual(detectNewlyStarredLists(prevStats, nextStats), [2]);
  assert.deepEqual(detectNewlyStarredLists(nextStats, nextStats), []);
});
