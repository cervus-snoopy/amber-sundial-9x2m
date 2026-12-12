// A* over maze cells. Powers click-to-move, the hedge-keepers' patrol
// routes, the compass hint and the solvability proof for every garden.
import { neighbours, cellKey } from './maze.js';

export function findPath(maze, from, to) {
  if (from.x === to.x && from.y === to.y) return [{ x: from.x, y: from.y }];
  const open = [{ x: from.x, y: from.y, g: 0, f: 0 }];
  const cameFrom = new Map();
  const gScore = new Map([[cellKey(from.x, from.y), 0]]);
  const heuristic = (x, y) => Math.abs(x - to.x) + Math.abs(y - to.y);
  const closed = new Set();

  while (open.length) {
    let bestIndex = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bestIndex].f) bestIndex = i;
    const current = open.splice(bestIndex, 1)[0];
    const ck = cellKey(current.x, current.y);
    if (closed.has(ck)) continue;
    closed.add(ck);
    if (current.x === to.x && current.y === to.y) {
      const path = [{ x: current.x, y: current.y }];
      let k = ck;
      while (cameFrom.has(k)) {
        const prev = cameFrom.get(k);
        path.unshift({ x: prev.x, y: prev.y });
        k = cellKey(prev.x, prev.y);
      }
      return path;
    }
    for (const next of neighbours(maze, current.x, current.y)) {
      const nk = cellKey(next.x, next.y);
      const g = current.g + 1;
      if (g < (gScore.get(nk) ?? Infinity)) {
        gScore.set(nk, g);
        cameFrom.set(nk, { x: current.x, y: current.y });
        open.push({ x: next.x, y: next.y, g, f: g + heuristic(next.x, next.y) });
      }
    }
  }
  return null; // unreachable — generation guarantees this never happens
}

export function pathLength(maze, from, to) {
  const path = findPath(maze, from, to);
  return path ? path.length - 1 : Infinity;
}
