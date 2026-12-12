// Hedge-maze generation: a recursive backtracker carves a perfect maze,
// then "braiding" knocks down a share of dead-end walls so the garden has
// loops to discover instead of one forced route. Cells store four walls;
// neighbours() is the single source of truth for movement, A* and the map.
import { SeededRandom } from './random.js';

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { name: 'east', dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { name: 'south', dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { name: 'west', dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function cellKey(x, y) { return `${x},${y}`; }

export function generateMaze(cols, rows, seed, braidChance = 0.22) {
  const rng = new SeededRandom(seed);
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, visited: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? null : cells[y * cols + x];

  // Recursive backtracker (iterative, explicit stack).
  const stack = [at(0, Math.floor(rows / 2))];
  stack[0].visited = true;
  while (stack.length) {
    const current = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, next: at(current.x + d.dx, current.y + d.dy) }))
      .filter((o) => o.next && !o.next.visited);
    if (!options.length) { stack.pop(); continue; }
    const { d, next } = rng.pick(options);
    current.walls[d.wall] = false;
    next.walls[d.opposite] = false;
    next.visited = true;
    stack.push(next);
  }

  // Braiding: open some dead ends into loops.
  for (const cell of cells) {
    const open = DIRS.filter((d) => !cell.walls[d.wall]);
    if (open.length !== 1 || !rng.chance(braidChance)) continue;
    const closed = DIRS.filter((d) => cell.walls[d.wall] && at(cell.x + d.dx, cell.y + d.dy));
    if (!closed.length) continue;
    const d = rng.pick(closed);
    cell.walls[d.wall] = false;
    at(cell.x + d.dx, cell.y + d.dy).walls[d.opposite] = false;
  }

  const start = { x: 0, y: Math.floor(rows / 2) };
  const exit = { x: cols - 1, y: Math.floor(rows / 2) };
  return { cols, rows, cells, at, start, exit, seed };
}

export function neighbours(maze, x, y) {
  const cell = maze.at(x, y);
  if (!cell) return [];
  const out = [];
  for (const d of DIRS) {
    if (cell.walls[d.wall]) continue;
    const next = maze.at(x + d.dx, y + d.dy);
    if (next) out.push(next);
  }
  return out;
}

export function deadEnds(maze) {
  return maze.cells.filter((c) => DIRS.filter((d) => !c.walls[d.wall]).length === 1);
}

// Breadth-first distances from a cell — used to place the brass key and the
// sun-seeds far from the start, and to prove every garden is solvable.
export function distanceField(maze, from) {
  const dist = new Map([[cellKey(from.x, from.y), 0]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    const d = dist.get(cellKey(cur.x, cur.y));
    for (const next of neighbours(maze, cur.x, cur.y)) {
      const k = cellKey(next.x, next.y);
      if (!dist.has(k)) { dist.set(k, d + 1); queue.push(next); }
    }
  }
  return dist;
}
