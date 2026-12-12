// Deterministic screenshot modes (?shot=cover|play|late|win). Each mode
// stages a real mid-run moment — gardener partway along the true solution
// route, parchment map partly inked, timer and steps non-zero, keepers and
// sun-seeds in view — then freezes the clock so the frame is reproducible.
import { findPath } from './pathfind.js';
import { neighbours, cellKey } from './maze.js';
import { cellCentre } from './render.js';

function solutionRoute(game) {
  if (game.level.needsKey && game.keyItem) {
    const toKey = findPath(game.maze, game.maze.start, game.keyItem.cell) || [];
    const toGate = findPath(game.maze, game.keyItem.cell, game.maze.exit) || [];
    return [...toKey, ...toGate.slice(1)];
  }
  return findPath(game.maze, game.maze.start, game.maze.exit) || [];
}

function stageRun(game, { levelId, fraction, elapsed, steps, seedsTaken, hasKey = false, hint = false, inkRounds = 1 }) {
  game.loadLevel(levelId);
  game.screen = 'play';
  game.paused = false;
  game.frozen = true;
  game.animTime = 14.37; // a fixed, lively moment for petals and glows
  game.elapsed = elapsed;
  game.steps = steps;
  game.hasKey = hasKey;
  game.best = elapsed * 0.92;

  const route = solutionRoute(game);
  // Stage the gardener near the requested route fraction, but never on the
  // top/bottom rows where the sprite and its label would clip the frame.
  const wanted = Math.min(route.length - 2, Math.max(1, Math.floor(route.length * fraction)));
  let playerIndex = wanted;
  for (let offset = 0; offset < route.length; offset++) {
    const candidates = [wanted + offset, wanted - offset];
    const found = candidates.find((i) => i > 0 && i < route.length - 1 &&
      route[i].y >= 2 && route[i].y <= game.maze.rows - 2 &&
      route[i].x >= 1 && route[i].x <= game.maze.cols - 3);
    if (found !== undefined) { playerIndex = found; break; }
  }
  const playerCell = route[playerIndex];
  const centre = cellCentre(game.maze, playerCell.x, playerCell.y);
  game.player.x = centre.x;
  game.player.y = centre.y;
  game.player.facing = 1;
  game.player.walkPhase = 2.1;
  game.player.moving = true;

  // Ink the map along the route walked so far, plus peeked side corridors.
  game.explored = new Set();
  for (let i = 0; i <= playerIndex; i++) {
    game.explored.add(cellKey(route[i].x, route[i].y));
    for (const next of neighbours(game.maze, route[i].x, route[i].y)) {
      game.explored.add(cellKey(next.x, next.y));
    }
  }
  // Widen the inked region organically: side corridors the gardener peeked
  // into and short detours, round by round from the walked route.
  for (let round = 0; round < inkRounds; round++) {
    const frontier = [...game.explored].map((key) => key.split(',').map(Number));
    for (const [x, y] of frontier) {
      for (const next of neighbours(game.maze, x, y)) game.explored.add(cellKey(next.x, next.y));
    }
  }

  // Footprint trail along the walked route.
  game.trail = [];
  for (let i = 1; i <= playerIndex; i++) {
    const a = cellCentre(game.maze, route[i - 1].x, route[i - 1].y);
    const b = cellCentre(game.maze, route[i].x, route[i].y);
    for (let t = 0.25; t < 1; t += 0.25) {
      game.trail.push({
        x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t,
        angle: Math.atan2(b.y - a.y, b.x - a.x),
      });
    }
  }

  // Mark the requested number of sun-seeds as gathered (nearest first).
  const byDistance = game.seeds.slice()
    .sort((a, b) => Math.hypot(a.x - centre.x, a.y - centre.y) - Math.hypot(b.x - centre.x, b.y - centre.y));
  byDistance.forEach((seed, i) => { seed.taken = i < seedsTaken; });
  game.seedsTaken = Math.min(seedsTaken, game.seeds.length);

  // Park keepers a few corridors away from the gardener — visible in the
  // frame, never touching — choosing cells by Manhattan distance.
  const keeperSpots = game.maze.cells
    .filter((c) => c.y >= 2 && c.y <= game.maze.rows - 3)
    .map((c) => ({ c, d: Math.abs(c.x - playerCell.x) + Math.abs(c.y - playerCell.y) }))
    .filter(({ d }) => d >= 5 && d <= 8)
    .sort((a, b) => a.d - b.d || a.c.x - b.c.x || a.c.y - b.c.y);
  game.keepers.forEach((keeper, i) => {
    const spot = keeperSpots[Math.floor(keeperSpots.length * (i === 0 ? 0.15 : 0.75))] || keeperSpots[0];
    if (!spot) return;
    const pos = cellCentre(game.maze, spot.c.x, spot.c.y);
    keeper.cell = { x: spot.c.x, y: spot.c.y };
    keeper.x = pos.x; keeper.y = pos.y;
    keeper.bobPhase = 1.3 + i;
    keeper.facing = spot.c.x > playerCell.x ? -1 : 1;
  });

  if (hint) game.hintUntil = game.animTime + 10;
  game.message = '';
}

export function applyShotMode(game, shot) {
  if (shot === 'cover') {
    // The Grand Sundial finale: locked gate, brass key to find, two
    // hedge-keepers on patrol, compass hint showing.
    stageRun(game, { levelId: 5, fraction: 0.42, elapsed: 84.6, steps: 118, seedsTaken: 5, hint: true, inkRounds: 2 });
  } else if (shot === 'play') {
    // Spring Tulip Court, early in the run.
    stageRun(game, { levelId: 1, fraction: 0.55, elapsed: 24.7, steps: 34, seedsTaken: 3, inkRounds: 1 });
  } else if (shot === 'late') {
    // Winter Pine Terrace, key in hand, nearly home.
    stageRun(game, { levelId: 4, fraction: 0.5, elapsed: 112.4, steps: 132, seedsTaken: 6, hasKey: true, inkRounds: 8 });
  } else if (shot === 'win') {
    stageRun(game, { levelId: 2, fraction: 0.97, elapsed: 58.2, steps: 96, seedsTaken: 6, inkRounds: 7 });
    game.screen = 'win';
    game.stars = 3;
    game.newBest = true;
    game.best = game.elapsed;
    const exit = cellCentre(game.maze, game.maze.exit.x, game.maze.exit.y);
    game.player.x = exit.x; game.player.y = exit.y;
  }
}
