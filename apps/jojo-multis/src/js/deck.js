export const ALL_TABLES = Object.freeze([2, 3, 4, 5, 6, 7, 8, 9, 10]);

export function sanitizeTables(tables) {
  if (!Array.isArray(tables)) return [];
  const validSet = new Set();
  for (const n of tables) {
    const num = Number(n);
    if (Number.isInteger(num) && num >= 2 && num <= 10) {
      validSet.add(num);
    }
  }
  return Array.from(validSet).sort((a, b) => a - b);
}

export function buildFacts(tables = ALL_TABLES) {
  const validTables = sanitizeTables(tables);
  if (validTables.length === 0) {
    throw new Error('At least one valid multiplication table (2 to 10) must be selected.');
  }

  const facts = [];
  for (const a of validTables) {
    for (const b of ALL_TABLES) {
      facts.push({
        id: `${a}x${b}`,
        a,
        b,
        answer: a * b
      });
    }
  }
  return facts;
}

export function shuffle(items, rng = Math.random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createDeckState(facts, rng = Math.random) {
  const factList = [...facts];
  const initialQueue = shuffle(factList, rng);
  return {
    facts: factList,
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

export function drawNextFact(deckState, statsById = {}, rng = Math.random) {
  if (deckState.initialQueue.length > 0) {
    const next = deckState.initialQueue.shift();
    deckState.initialRemaining = deckState.initialQueue.length;
    recordRecent(deckState, next.id);
    return next;
  }

  deckState.phase = 'adaptive';
  deckState.initialRemaining = 0;

  const { facts, recentIds } = deckState;
  if (facts.length === 1) {
    recordRecent(deckState, facts[0].id);
    return facts[0];
  }

  const lastId = recentIds[recentIds.length - 1] ?? null;
  const eligible = facts.filter((f) => f.id !== lastId);

  const weak = [];
  const mastered = [];
  for (const fact of eligible) {
    const failScore = statsById[fact.id]?.failScore ?? 0;
    if (failScore > 0) {
      weak.push(fact);
    } else {
      mastered.push(fact);
    }
  }

  let chosen;
  if (weak.length > 0 && mastered.length > 0) {
    const rawRatio = (weak.length * 6) / (weak.length * 6 + mastered.length);
    const weakPoolProb = Math.min(0.75, Math.max(0.35, rawRatio));
    if (rng() < weakPoolProb) {
      chosen = pickWeighted(weak, (f) => statsById[f.id]?.failScore ?? 1, rng);
    } else {
      const coolerMastered = mastered.filter((f) => !recentIds.includes(f.id));
      const pool = coolerMastered.length > 0 ? coolerMastered : mastered;
      chosen = pool[Math.floor(rng() * pool.length)];
    }
  } else if (weak.length > 0) {
    chosen = pickWeighted(weak, (f) => statsById[f.id]?.failScore ?? 1, rng);
  } else {
    const coolerMastered = mastered.filter((f) => !recentIds.includes(f.id));
    const pool = coolerMastered.length > 0 ? coolerMastered : mastered;
    chosen = pool[Math.floor(rng() * pool.length)];
  }

  recordRecent(deckState, chosen.id);
  return chosen;
}
