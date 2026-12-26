export function shuffle(items, rng = Math.random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createDeckState(words, rng = Math.random) {
  const wordList = [...words];
  const initialQueue = shuffle(wordList, rng);
  return {
    words: wordList,
    initialQueue,
    phase: 'initial',
    initialRemaining: initialQueue.length,
    recentIds: []
  };
}

function recordRecent(deckState, id) {
  deckState.recentIds.push(id);
  if (deckState.recentIds.length > 3) {
    deckState.recentIds.shift();
  }
}

function pickWeighted(items, weightFn, rng) {
  let total = 0;
  for (const item of items) {
    total += weightFn(item);
  }
  if (total <= 0) {
    return items[Math.floor(rng() * items.length)];
  }
  let threshold = rng() * total;
  for (const item of items) {
    threshold -= weightFn(item);
    if (threshold <= 0) return item;
  }
  return items[items.length - 1];
}

export function drawNextWord(deckState, statsById = {}, rng = Math.random) {
  if (deckState.initialQueue.length > 0) {
    const next = deckState.initialQueue.shift();
    deckState.initialRemaining = deckState.initialQueue.length;
    recordRecent(deckState, next.id);
    return next;
  }

  deckState.phase = 'adaptive';
  deckState.initialRemaining = 0;

  const { words, recentIds } = deckState;
  if (words.length === 1) {
    recordRecent(deckState, words[0].id);
    return words[0];
  }

  const lastId = recentIds[recentIds.length - 1] ?? null;
  const eligible = words.filter((w) => w.id !== lastId);

  const weak = [];
  const mastered = [];
  for (const word of eligible) {
    const failScore = statsById[word.id]?.failScore ?? 0;
    if (failScore > 0) weak.push(word);
    else mastered.push(word);
  }

  let chosen;
  if (weak.length > 0 && mastered.length > 0) {
    const rawRatio = (weak.length * 6) / (weak.length * 6 + mastered.length);
    const weakPoolProb = Math.min(0.75, Math.max(0.35, rawRatio));
    if (rng() < weakPoolProb) {
      chosen = pickWeighted(weak, (w) => statsById[w.id]?.failScore ?? 1, rng);
    } else {
      const cooler = mastered.filter((w) => !recentIds.includes(w.id));
      const pool = cooler.length > 0 ? cooler : mastered;
      chosen = pool[Math.floor(rng() * pool.length)];
    }
  } else if (weak.length > 0) {
    chosen = pickWeighted(weak, (w) => statsById[w.id]?.failScore ?? 1, rng);
  } else {
    const cooler = mastered.filter((w) => !recentIds.includes(w.id));
    const pool = cooler.length > 0 ? cooler : mastered;
    chosen = pool[Math.floor(rng() * pool.length)];
  }

  recordRecent(deckState, chosen.id);
  return chosen;
}

export function pickBatchWords(words, statsById = {}, batchSize = 10, rng = Math.random) {
  if (words.length <= 12) {
    return shuffle(words, rng);
  }

  const targetCount = Math.min(batchSize, words.length);
  const weak = [];
  const others = [];
  for (const w of words) {
    const score = statsById[w.id]?.failScore ?? 0;
    if (score > 0) weak.push({ word: w, score });
    else others.push(w);
  }

  // Shuffle within equal failScores, then sort highest failScore first
  const shuffledWeak = shuffle(weak, rng).sort((a, b) => b.score - a.score);
  const chosen = shuffledWeak.slice(0, targetCount).map((entry) => entry.word);

  if (chosen.length < targetCount) {
    const shuffledOthers = shuffle(others, rng);
    chosen.push(...shuffledOthers.slice(0, targetCount - chosen.length));
  }

  return shuffle(chosen, rng);
}
