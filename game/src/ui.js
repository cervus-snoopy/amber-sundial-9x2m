// Small UI helpers shared by the game shell: best-time storage and the
// star-rating rule. Kept apart from rendering so the rules are testable.
export function bestTimeKey(levelId, difficultyId) {
  return `sundial-garden-best-${levelId}-${difficultyId}`;
}

export function loadBest(levelId, difficultyId) {
  try {
    const raw = localStorage.getItem(bestTimeKey(levelId, difficultyId));
    const value = raw == null ? null : Number(raw);
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null; // storage unavailable (private mode etc.) — play on
  }
}

export function saveBest(levelId, difficultyId, seconds) {
  try {
    localStorage.setItem(bestTimeKey(levelId, difficultyId), String(seconds));
  } catch { /* best times are a nicety, never a blocker */ }
}

// Three stars for beating par with most seeds, two for a solid run,
// one for simply reaching the golden gate.
export function starRating({ elapsed, parSeconds, seedsTaken, seedsTotal }) {
  const seedShare = seedsTotal ? seedsTaken / seedsTotal : 1;
  if (elapsed <= parSeconds && seedShare >= 0.6) return 3;
  if (elapsed <= parSeconds * 1.8 || seedShare >= 0.8) return 2;
  return 1;
}

export function questTextFor(game) {
  if (game.screen === 'title') return 'Choose a garden and enter.';
  if (game.screen === 'win') return 'Garden complete — well mapped!';
  if (game.level.needsKey && !game.hasKey) return 'Find the brass key, then the gate ★';
  if (game.level.needsKey && game.hasKey) return 'Key in hand — reach the gate ★';
  return 'Reach the golden gate ★';
}
