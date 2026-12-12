// Living things in the garden: the gardener-cartographer (smooth pixel
// movement with circle-vs-hedge collision), patrolling hedge-keepers who
// walk A* routes between waypoints, and drifting petal/pollen particles.
import { clamp, dist2 } from './config.js';
import { findPath } from './pathfind.js';

export class Gardener {
  constructor(x, y) {
    this.x = x; this.y = y;
    this.radius = 9;
    this.facing = 1;          // 1 = right, -1 = left
    this.walkPhase = 0;       // drives the bob and swinging arms
    this.moving = false;
    this.path = [];           // click-to-move waypoints (pixel centres)
    this.stepAccumulator = 0;
  }

  // Move by (vx, vy) pixels, sliding along hedge walls. wallRects are the
  // solid hedge blocks; the gardener is a circle so corners feel kind.
  move(vx, vy, wallRects, bounds) {
    const tryAxis = (dx, dy) => {
      const nx = clamp(this.x + dx, bounds.x + this.radius, bounds.x + bounds.w - this.radius);
      const ny = clamp(this.y + dy, bounds.y + this.radius, bounds.y + bounds.h - this.radius);
      for (const r of wallRects) {
        const cx = clamp(nx, r.x, r.x + r.w);
        const cy = clamp(ny, r.y, r.y + r.h);
        if (dist2(nx, ny, cx, cy) < this.radius * this.radius) return false;
      }
      this.x = nx; this.y = ny;
      return true;
    };
    const beforeX = this.x, beforeY = this.y;
    if (vx) tryAxis(vx, 0);
    if (vy) tryAxis(0, vy);
    const moved = Math.hypot(this.x - beforeX, this.y - beforeY);
    this.moving = moved > 0.01;
    if (this.moving) {
      this.walkPhase += moved * 0.55;
      this.stepAccumulator += moved;
      if (Math.abs(vx) > 0.1) this.facing = vx > 0 ? 1 : -1;
    }
    return moved;
  }
}

export class HedgeKeeper {
  // A topiary guardian: a walking shrub with a watering can. It patrols
  // between far-apart cells along A* routes; touching it sends the
  // gardener back to the garden gate (seeds and map are kept).
  constructor(cell, waypoints, speed) {
    this.cell = { ...cell };
    this.x = 0; this.y = 0;    // pixel position, set by the game
    this.waypoints = waypoints;
    this.waypointIndex = 0;
    this.speed = speed;        // pixels per second
    this.route = [];
    this.bobPhase = Math.random() * 6;
    this.facing = 1;
  }

  planRoute(maze) {
    const target = this.waypoints[this.waypointIndex % this.waypoints.length];
    this.waypointIndex++;
    const path = findPath(maze, this.cell, target) || [];
    this.route = path.slice(1);
  }

  // Advance along the route; centreOf(cell) gives pixel coordinates.
  update(dt, maze, centreOf) {
    if (!this.route.length) this.planRoute(maze);
    const next = this.route[0];
    if (!next) return;
    const target = centreOf(next.x, next.y);
    const dx = target.x - this.x, dy = target.y - this.y;
    const d = Math.hypot(dx, dy);
    const step = this.speed * dt;
    this.bobPhase += dt * 7;
    if (d <= step) {
      this.x = target.x; this.y = target.y;
      this.cell = { x: next.x, y: next.y };
      this.route.shift();
    } else {
      this.x += (dx / d) * step;
      this.y += (dy / d) * step;
      if (Math.abs(dx) > 1) this.facing = dx > 0 ? 1 : -1;
    }
  }
}

export class PetalField {
  // Drifting petals and pollen motes, tinted by the season.
  constructor(count, rect, colours, rng) {
    this.rect = rect;
    this.particles = Array.from({ length: count }, () => ({
      x: rect.x + rng.next() * rect.w,
      y: rect.y + rng.next() * rect.h,
      vx: rng.range(4, 16), vy: rng.range(3, 11),
      size: rng.range(1.6, 3.6), spin: rng.range(0, 6.28),
      colour: rng.pick(colours), petal: rng.chance(0.55),
    }));
  }

  update(dt, time) {
    for (const p of this.particles) {
      p.x += (p.vx + Math.sin(time * 1.4 + p.spin) * 7) * dt;
      p.y += p.vy * dt;
      p.spin += dt * 1.6;
      if (p.x > this.rect.x + this.rect.w + 6) p.x = this.rect.x - 6;
      if (p.y > this.rect.y + this.rect.h + 6) p.y = this.rect.y - 6;
    }
  }
}
