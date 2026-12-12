// Sundial Garden — game shell and rules. You are the gardener-cartographer:
// race the sundial through five sunlit hedge mazes, ink the parchment map
// as you explore, gather sun-seeds, fetch the brass key where the golden
// gate is locked, and dodge the patrolling hedge-keepers.
// Move with WASD/arrows or click a path; H hint, P pause, R restart, M mute.
import { MAZE_RECT, DIFFICULTIES, clamp } from './config.js';
import { SeededRandom } from './random.js';
import { generateMaze, neighbours, deadEnds, distanceField, cellKey } from './maze.js';
import { findPath } from './pathfind.js';
import { LEVELS, levelSeed } from './levels.js';
import { Gardener, HedgeKeeper, PetalField } from './entities.js';
import { GardenAudio } from './audio.js';
import { InputController } from './input.js';
import { GardenRenderer, computeWallRects, cellCentre } from './render.js';
import { loadBest, saveBest, starRating, questTextFor } from './ui.js';
import { applyShotMode } from './shots.js';

const PLAYER_SPEED = 152; // pixels per second — brisk but controllable

export class SundialGarden {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new GardenRenderer(canvas);
    this.audio = new GardenAudio();
    this.levels = LEVELS;
    this.difficulties = DIFFICULTIES;
    this.selectedLevel = 1;
    this.difficulty = DIFFICULTIES[1]; // Garden
    this.screen = 'title';
    this.paused = false;
    this.frozen = false;               // screenshot modes freeze the clock
    this.animTime = 0;
    this.hoverId = null;
    this.message = '';
    this.messageUntil = 0;
    this.hintUntil = 0;
    this.hintReadyAt = 0;
    this.loadLevel(1);
    this.input = new InputController(canvas, this);
  }

  // ---- level setup --------------------------------------------------------
  loadLevel(levelId) {
    this.level = LEVELS[levelId - 1];
    this.selectedLevel = levelId;
    const bonus = this.difficulty.sizeBonus;
    const cols = Math.max(11, this.level.cols + bonus);
    const rows = Math.max(7, this.level.rows + (bonus > 0 ? 2 : bonus < 0 ? -2 : 0));
    const seed = levelSeed(levelId, this.difficulty.id);
    this.maze = generateMaze(cols, rows, seed, this.level.braid);
    this.geometry = computeWallRects(this.maze);
    const rng = new SeededRandom(seed * 31 + 7);

    const startCentre = cellCentre(this.maze, this.maze.start.x, this.maze.start.y);
    this.player = new Gardener(startCentre.x, startCentre.y);
    this.explored = new Set();
    this.trail = [];
    this.lastTrailPoint = { x: startCentre.x, y: startCentre.y };
    this.elapsed = 0;
    this.steps = 0;
    this.hasKey = false;
    this.stars = 0;
    this.newBest = false;
    this.graceUntil = 0;
    this.lockedWarnedAt = -10;
    this.best = loadBest(levelId, this.difficulty.id);
    this.inkAround(this.maze.start.x, this.maze.start.y);

    // Brass key: the farthest dead end from the start, worth the detour.
    const distances = distanceField(this.maze, this.maze.start);
    this.keyItem = null;
    if (this.level.needsKey) {
      const candidates = deadEnds(this.maze)
        .filter((c) => !(c.x === this.maze.exit.x && c.y === this.maze.exit.y))
        .sort((a, b) => (distances.get(cellKey(b.x, b.y)) || 0) - (distances.get(cellKey(a.x, a.y)) || 0));
      const keyCell = candidates[0] || this.maze.at(cols - 1, 0);
      const centre = cellCentre(this.maze, keyCell.x, keyCell.y);
      this.keyItem = { cell: { x: keyCell.x, y: keyCell.y }, x: centre.x, y: centre.y };
    }

    // Sun-seeds: tucked into dead ends and far corners first.
    const seedCount = this.level.seeds + this.difficulty.seedBonus;
    const farCells = this.maze.cells
      .filter((c) => (distances.get(cellKey(c.x, c.y)) || 0) >= 4)
      .filter((c) => !(c.x === this.maze.exit.x && c.y === this.maze.exit.y))
      .filter((c) => !this.keyItem || !(c.x === this.keyItem.cell.x && c.y === this.keyItem.cell.y));
    const dead = new Set(deadEnds(this.maze).map((c) => cellKey(c.x, c.y)));
    const ranked = rng.shuffle(farCells)
      .sort((a, b) => (dead.has(cellKey(b.x, b.y)) ? 1 : 0) - (dead.has(cellKey(a.x, a.y)) ? 1 : 0));
    this.seeds = [];
    for (const cell of ranked) {
      if (this.seeds.length >= seedCount) break;
      if (this.seeds.some((s) => Math.abs(s.cell.x - cell.x) + Math.abs(s.cell.y - cell.y) < 3)) continue;
      const centre = cellCentre(this.maze, cell.x, cell.y);
      this.seeds.push({ cell: { x: cell.x, y: cell.y }, x: centre.x, y: centre.y, taken: false, phase: rng.range(0, 6.28) });
    }
    this.seedsTaken = 0;

    // Hedge-keepers patrol between distant waypoints.
    const keeperCount = this.difficulty.id === 'stroll' ? 0
      : this.level.keepers + (this.difficulty.id === 'grand' ? 1 : 0);
    this.keepers = [];
    const waypointPool = [
      { x: Math.floor(cols * 0.75), y: 1 },
      { x: Math.floor(cols * 0.3), y: rows - 2 },
      { x: cols - 2, y: rows - 2 },
      { x: Math.floor(cols * 0.55), y: 1 },
      { x: 2, y: 1 },
      { x: Math.floor(cols * 0.45), y: rows - 2 },
    ];
    for (let i = 0; i < keeperCount; i++) {
      const home = waypointPool[(i * 2) % waypointPool.length];
      const waypoints = [waypointPool[(i * 2 + 1) % waypointPool.length],
                         waypointPool[(i * 2 + 3) % waypointPool.length], home];
      const keeper = new HedgeKeeper(home, waypoints, 52 + levelId * 5 + i * 6);
      const centre = cellCentre(this.maze, home.x, home.y);
      keeper.x = centre.x; keeper.y = centre.y;
      this.keepers.push(keeper);
    }

    this.petals = new PetalField(46, MAZE_RECT, this.level.theme.flowers, rng);
    this.message = '';
  }

  startLevel(levelId) {
    this.loadLevel(levelId);
    this.screen = 'play';
    this.paused = false;
    this.showMessage(this.level.needsKey
      ? 'Find the brass key, then reach the golden gate!'
      : 'Reach the golden gate — race the sundial!');
  }

  // ---- helpers the renderer reads ----------------------------------------
  playerCell() {
    const { cw, ch } = this.geometry;
    return {
      x: clamp(Math.floor((this.player.x - MAZE_RECT.x) / cw), 0, this.maze.cols - 1),
      y: clamp(Math.floor((this.player.y - MAZE_RECT.y) / ch), 0, this.maze.rows - 1),
    };
  }

  mappedPercent() {
    return (this.explored.size / (this.maze.cols * this.maze.rows)) * 100;
  }

  questText() { return questTextFor(this); }

  hintTarget() {
    if (this.level.needsKey && !this.hasKey && this.keyItem) return { x: this.keyItem.x, y: this.keyItem.y };
    return cellCentre(this.maze, this.maze.exit.x, this.maze.exit.y);
  }

  hintLabel() {
    return (this.level.needsKey && !this.hasKey) ? 'brass key →' : 'golden gate →';
  }

  showMessage(text, seconds = 3.2) {
    this.message = text;
    this.messageUntil = this.animTime + seconds;
  }

  inkAround(cx, cy) {
    this.explored.add(cellKey(cx, cy));
    for (const next of neighbours(this.maze, cx, cy)) this.explored.add(cellKey(next.x, next.y));
  }

  // ---- input --------------------------------------------------------------
  buttonAt(x, y) {
    const buttons = this.screen === 'title' ? this.renderer.titleButtons(this)
      : this.screen === 'win' ? this.renderer.winButtons(this) : [];
    return buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null;
  }

  onPointerDown(x, y) {
    const button = this.buttonAt(x, y);
    if (button) { this.pressButton(button.id); return; }
    if (this.screen !== 'play' || this.paused) return;
    if (x < MAZE_RECT.x || x > MAZE_RECT.x + MAZE_RECT.w || y < MAZE_RECT.y || y > MAZE_RECT.y + MAZE_RECT.h) return;
    const { cw, ch } = this.geometry;
    const target = {
      x: clamp(Math.floor((x - MAZE_RECT.x) / cw), 0, this.maze.cols - 1),
      y: clamp(Math.floor((y - MAZE_RECT.y) / ch), 0, this.maze.rows - 1),
    };
    const path = findPath(this.maze, this.playerCell(), target);
    if (path && path.length > 1) {
      this.player.path = path.slice(1).map((cell) => cellCentre(this.maze, cell.x, cell.y));
      this.audio.click();
    }
  }

  pressButton(id) {
    this.audio.click();
    if (id.startsWith('level-')) {
      const levelId = Number(id.slice(6));
      this.selectedLevel = levelId;
      this.loadLevel(levelId); // preview the garden behind the menu card
    } else if (id.startsWith('diff-')) {
      this.difficulty = this.difficulties.find((d) => d.id === id.slice(5)) || this.difficulty;
      this.loadLevel(this.selectedLevel);
    } else if (id === 'play') {
      this.startLevel(this.selectedLevel);
    } else if (id === 'replay') {
      this.startLevel(this.level.id);
    } else if (id === 'next') {
      this.startLevel(Math.min(this.levels.length, this.level.id + 1));
    } else if (id === 'menu') {
      this.screen = 'title';
      this.loadLevel(this.selectedLevel);
    }
  }

  onKeyPress(key) {
    if (key === 'm') { this.audio.muted = !this.audio.muted; return; }
    if (this.screen === 'title') {
      if (key >= '1' && key <= '5') this.pressButton(`level-${key}`);
      if (key === 'enter' || key === ' ') this.startLevel(this.selectedLevel);
      return;
    }
    if (this.screen === 'win') {
      if (key === 'enter') this.pressButton(this.level.id < this.levels.length ? 'next' : 'replay');
      if (key === 'escape') this.pressButton('menu');
      return;
    }
    if (key === 'p') this.paused = !this.paused;
    else if (key === 'r') this.startLevel(this.level.id);
    else if (key === 'escape') { this.screen = 'title'; this.loadLevel(this.selectedLevel); }
    else if (key === 'h') this.useHint();
  }

  useHint() {
    if (this.screen !== 'play' || this.paused) return;
    if (this.animTime < this.hintReadyAt) {
      this.showMessage(`Compass recharging… ${Math.ceil(this.hintReadyAt - this.animTime)}s`, 1.6);
      return;
    }
    this.hintUntil = this.animTime + 2.6;
    this.hintReadyAt = this.animTime + 8;
    this.audio.hint();
  }

  // ---- simulation ---------------------------------------------------------
  update(dt) {
    if (this.frozen) return;
    this.animTime += dt;
    if (this.message && this.animTime > this.messageUntil) this.message = '';
    this.petals.update(dt, this.animTime);
    this.audio.updateBirds(dt, this.screen === 'play' && !this.paused);
    if (this.screen !== 'play' || this.paused) return;

    this.elapsed += dt;
    const beforeCell = this.playerCell();
    this.movePlayer(dt);
    const afterCell = this.playerCell();
    if (afterCell.x !== beforeCell.x || afterCell.y !== beforeCell.y) {
      this.steps++;
      this.inkAround(afterCell.x, afterCell.y);
    }
    if (this.player.stepAccumulator > 34) {
      this.player.stepAccumulator = 0;
      this.audio.step();
    }
    if (Math.hypot(this.player.x - this.lastTrailPoint.x, this.player.y - this.lastTrailPoint.y) > 13) {
      const angle = Math.atan2(this.player.y - this.lastTrailPoint.y, this.player.x - this.lastTrailPoint.x);
      this.trail.push({ x: this.player.x, y: this.player.y, angle });
      if (this.trail.length > 900) this.trail.shift();
      this.lastTrailPoint = { x: this.player.x, y: this.player.y };
    }

    for (const keeper of this.keepers) {
      keeper.update(dt, this.maze, (cx, cy) => cellCentre(this.maze, cx, cy));
      if (this.animTime > this.graceUntil &&
          Math.hypot(keeper.x - this.player.x, keeper.y - this.player.y) < 21) {
        this.caughtByKeeper();
      }
    }
    this.checkPickups();
    this.checkExit();
  }

  movePlayer(dt) {
    const dir = this.input.direction();
    let vx = 0, vy = 0;
    if (dir.x || dir.y) {
      this.player.path = []; // keyboard takes over from click-to-move
      vx = dir.x * PLAYER_SPEED * dt;
      vy = dir.y * PLAYER_SPEED * dt;
    } else if (this.player.path.length) {
      const target = this.player.path[0];
      const dx = target.x - this.player.x, dy = target.y - this.player.y;
      const d = Math.hypot(dx, dy);
      const step = PLAYER_SPEED * dt;
      if (d <= Math.max(step, 4)) {
        this.player.move(dx, dy, this.geometry.rects, MAZE_RECT);
        this.player.path.shift();
        return;
      }
      vx = (dx / d) * step;
      vy = (dy / d) * step;
    }
    if (vx || vy) this.player.move(vx, vy, this.geometry.rects, MAZE_RECT);
    else this.player.moving = false;
  }

  checkPickups() {
    for (const seed of this.seeds) {
      if (!seed.taken && Math.hypot(seed.x - this.player.x, seed.y - this.player.y) < 17) {
        seed.taken = true;
        this.seedsTaken++;
        this.audio.seed();
        this.showMessage(`☀ Sun-seed gathered (${this.seedsTaken}/${this.seeds.length})`, 1.8);
      }
    }
    if (this.keyItem && !this.hasKey &&
        Math.hypot(this.keyItem.x - this.player.x, this.keyItem.y - this.player.y) < 19) {
      this.hasKey = true;
      this.audio.key();
      this.showMessage('🗝 Brass key in hand — the golden gate awaits!', 3);
    }
  }

  checkExit() {
    const cell = this.playerCell();
    if (cell.x !== this.maze.exit.x || cell.y !== this.maze.exit.y) return;
    if (this.level.needsKey && !this.hasKey) {
      if (this.animTime - this.lockedWarnedAt > 2.5) {
        this.lockedWarnedAt = this.animTime;
        this.audio.gateLocked();
        this.showMessage('🔒 Locked! Fetch the brass key first (press H for a hint).', 2.6);
      }
      return;
    }
    this.winLevel();
  }

  caughtByKeeper() {
    const start = cellCentre(this.maze, this.maze.start.x, this.maze.start.y);
    this.player.x = start.x;
    this.player.y = start.y;
    this.player.path = [];
    this.elapsed += 5;
    this.graceUntil = this.animTime + 2;
    this.audio.caught();
    this.showMessage('🌿 A hedge-keeper marched you back to the start! (+5s)', 3);
  }

  winLevel() {
    this.screen = 'win';
    this.stars = starRating({
      elapsed: this.elapsed, parSeconds: this.level.parSeconds,
      seedsTaken: this.seedsTaken, seedsTotal: this.seeds.length,
    });
    this.newBest = this.best == null || this.elapsed < this.best;
    if (this.newBest) {
      this.best = this.elapsed;
      saveBest(this.level.id, this.difficulty.id, this.elapsed);
    }
    this.audio.fanfare();
  }

  draw() { this.renderer.draw(this); }
}

// ---- boot -------------------------------------------------------------------
const canvas = document.getElementById('garden');
const game = new SundialGarden(canvas);
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) applyShotMode(game, shot);
window.__sundial = game; // handy for automated verification

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.update(dt);
  game.draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
