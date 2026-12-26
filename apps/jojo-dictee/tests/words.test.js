import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ALL_LIST_IDS,
  WORD_LISTS,
  buildWordPool,
  highlightSpellingTraps
} from '../src/js/words.js';

test('ALL_LIST_IDS covers lists 1 through 14', () => {
  assert.deepEqual(ALL_LIST_IDS, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
  assert.equal(WORD_LISTS.length, 14);
});

test('every list has >= 10 unique French mots invariables with non-empty context sentences', () => {
  const seenIds = new Set();
  const seenWords = new Set();

  for (const list of WORD_LISTS) {
    assert.ok(list.id >= 1 && list.id <= 14);
    assert.ok(list.words.length >= 10, `List ${list.id} should have at least 10 words`);

    for (const entry of list.words) {
      assert.ok(entry.id && !seenIds.has(entry.id), `Duplicate or missing id: ${entry.id}`);
      seenIds.add(entry.id);
      assert.ok(entry.word && !seenWords.has(entry.word), `Duplicate word: ${entry.word}`);
      seenWords.add(entry.word);
      assert.equal(entry.listId, list.id);
      assert.ok(
        typeof entry.sentence === 'string' && entry.sentence.length >= 10,
        `Missing context sentence for "${entry.word}"`
      );
      // Context sentence must actually contain the target word (case-insensitive)
      assert.ok(
        entry.sentence.toLowerCase().includes(entry.word.toLowerCase()),
        `Sentence "${entry.sentence}" must include target word "${entry.word}"`
      );
    }
  }

  // Spot-check key entries across all 4 columns from the school sheet
  assert.ok(seenWords.has("aujourd'hui"));
  assert.ok(seenWords.has('au-dessous'));
  assert.ok(seenWords.has('aussitôt'));
  assert.ok(seenWords.has('bientôt'));
  assert.ok(seenWords.has('déjà'));
  assert.ok(seenWords.has('dès lors'));
  assert.ok(seenWords.has('dorénavant'));
  assert.ok(seenWords.has('guère'));
  assert.ok(seenWords.has("jusqu'à"));
  assert.ok(seenWords.has('néanmoins'));
  assert.ok(seenWords.has('peut-être'));
  assert.ok(seenWords.has('plutôt'));
  assert.ok(seenWords.has('quelquefois'));
  assert.ok(seenWords.has('tantôt'));
  assert.ok(seenWords.has('tout à coup'));
  assert.ok(seenWords.has('volontiers'));
  assert.ok(seenWords.has('vraiment'));
});

test('buildWordPool filters by selected list IDs and rejects empty/invalid selections', () => {
  const all = buildWordPool();
  assert.ok(all.length >= 140);

  const list2 = buildWordPool([2]);
  assert.equal(list2.length, 10);
  assert.ok(list2.every((w) => w.listId === 2));

  const lists2And5 = buildWordPool([5, 2, 5]);
  assert.equal(lists2And5.length, 20);
  assert.ok(lists2And5.every((w) => w.listId === 2 || w.listId === 5));

  assert.throws(() => buildWordPool([]), /list/i);
  assert.throws(() => buildWordPool([0, 15]), /list/i);
});

test('highlightSpellingTraps marks accents, hyphens, apostrophes, and double consonants cleanly', () => {
  const segs1 = highlightSpellingTraps('bientôt');
  assert.equal(segs1.map((s) => s.text).join(''), 'bientôt');
  assert.ok(segs1.some((s) => s.text === 'ô' && s.trap === true));

  const segs2 = highlightSpellingTraps('au-dessous');
  assert.equal(segs2.map((s) => s.text).join(''), 'au-dessous');
  assert.ok(segs2.some((s) => s.text === '-' && s.trap === true));
  assert.ok(segs2.some((s) => s.text === 'ss' && s.trap === true));

  const segs3 = highlightSpellingTraps("aujourd'hui");
  assert.equal(segs3.map((s) => s.text).join(''), "aujourd'hui");
  assert.ok(segs3.some((s) => s.text === "'" && s.trap === true));
});
