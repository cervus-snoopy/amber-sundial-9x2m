// All drawing for Sundial Garden: a sunlit topiary maze on the left, the
// cartographer's parchment panel on the right, and a HUD ribbon on top
// carrying the sundial timer, step count, sun-seeds and best time.
// Everything is procedural Canvas 2D — hedges with lit tops and shaded
// feet, stone paths, flowers, trees, a fountain plaza, a glowing golden
// exit gate — so the game needs no image files and no network.
import { VIEW, MAZE_RECT, PANEL_RECT, MINIMAP_RECT, formatClock, clamp } from './config.js';
import { cellKey } from './maze.js';

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = '"Segoe UI", system-ui, -apple-system, sans-serif';

// Hedge wall rectangles for a maze inside MAZE_RECT. The same rectangles
// are the collision solids, so what you see is exactly what blocks you.
export function computeWallRects(maze, rect = MAZE_RECT) {
  const cw = rect.w / maze.cols, ch = rect.h / maze.rows;
  const t = Math.min(cw, ch) * 0.36;
  const rects = [];
  for (const cell of maze.cells) {
    const x = rect.x + cell.x * cw, y = rect.y + cell.y * ch;
    if (cell.walls.n) rects.push({ x: x - t / 2, y: y - t / 2, w: cw + t, h: t, horiz: true, cx: cell.x, cy: cell.y });
    if (cell.walls.w) rects.push({ x: x - t / 2, y: y - t / 2, w: t, h: ch + t, horiz: false, cx: cell.x, cy: cell.y });
    if (cell.x === maze.cols - 1 && cell.walls.e) rects.push({ x: x + cw - t / 2, y: y - t / 2, w: t, h: ch + t, horiz: false, cx: cell.x, cy: cell.y });
    if (cell.y === maze.rows - 1 && cell.walls.s) rects.push({ x: x - t / 2, y: y + ch - t / 2, w: cw + t, h: t, horiz: true, cx: cell.x, cy: cell.y });
  }
  return { rects, cw, ch, thickness: t };
}

export function cellCentre(maze, cx, cy, rect = MAZE_RECT) {
  const cw = rect.w / maze.cols, ch = rect.h / maze.rows;
  return { x: rect.x + (cx + 0.5) * cw, y: rect.y + (cy + 0.5) * ch };
}

// Deterministic per-cell hash for leaf speckle and flower placement.
function hash2(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) >>> 0;
  h = Math.imul(h ^ (h >> 13), 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export class GardenRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  draw(game) {
    const ctx = this.ctx;
    this.drawBackdrop(game);
    this.drawMaze(game);
    this.drawPanel(game);
    this.drawHud(game);
    if (game.screen === 'title') this.drawTitle(game);
    if (game.screen === 'win') this.drawWin(game);
    if (game.paused && game.screen === 'play') this.drawPaused(game);
    if (game.message && game.screen === 'play') this.drawMessage(game);
  }

  drawBackdrop(game) {
    const ctx = this.ctx, theme = game.level.theme;
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    sky.addColorStop(0, theme.sky);
    sky.addColorStop(0.35, '#eaf7e2');
    sky.addColorStop(1, theme.lawn);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Sun with slow rays, top-right of the sky band.
    const sx = 1218, sy = 26;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(game.animTime * 0.05);
    ctx.fillStyle = 'rgba(255,205,60,0.55)';
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(16, -3); ctx.lineTo(30, 0); ctx.lineTo(16, 3);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    const sunGrad = ctx.createRadialGradient(sx, sy, 2, sx, sy, 17);
    sunGrad.addColorStop(0, '#fff6c9'); sunGrad.addColorStop(1, '#ffc93c');
    ctx.fillStyle = sunGrad;
    ctx.beginPath(); ctx.arc(sx, sy, 16, 0, 6.29); ctx.fill();
  }

  drawHud(game) {
    const ctx = this.ctx, theme = game.level.theme;
    ctx.fillStyle = 'rgba(255,251,238,0.94)';
    ctx.fillRect(0, 0, VIEW.width, 52);
    ctx.fillStyle = theme.accent;
    ctx.fillRect(0, 52, VIEW.width, 3);
    // Title block
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#274d1f';
    ctx.font = `bold 21px ${SERIF}`;
    ctx.fillText('☀ Sundial Garden', 16, 20);
    ctx.font = `12px ${SANS}`;
    ctx.fillStyle = '#6b7c5e';
    ctx.fillText(`Garden ${game.level.id} · ${game.level.name} — ${game.level.season}`, 17, 40);
    // Sundial timer: a little dial whose shadow sweeps as time passes.
    const dx = 372, dy = 26;
    ctx.fillStyle = '#e9dcc0';
    ctx.beginPath(); ctx.arc(dx, dy, 19, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#b39b5e'; ctx.lineWidth = 2; ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.strokeStyle = '#8a7440'; ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(dx + Math.cos(a) * 14, dy + Math.sin(a) * 14);
      ctx.lineTo(dx + Math.cos(a) * 17.5, dy + Math.sin(a) * 17.5);
      ctx.stroke();
    }
    const shadowAngle = -Math.PI / 2 + (game.elapsed / Math.max(30, game.level.parSeconds)) * Math.PI * 0.9;
    ctx.strokeStyle = 'rgba(90,70,30,0.85)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(dx, dy);
    ctx.lineTo(dx + Math.cos(shadowAngle) * 15, dy + Math.sin(shadowAngle) * 15); ctx.stroke();
    ctx.fillStyle = '#b8860b';
    ctx.beginPath(); ctx.arc(dx, dy, 3, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#274d1f';
    ctx.font = `bold 26px ${SANS}`;
    ctx.fillText(formatClock(game.elapsed), dx + 26, 22);
    ctx.font = `11px ${SANS}`; ctx.fillStyle = '#6b7c5e';
    ctx.fillText(game.best != null ? `best ${formatClock(game.best)} · par ${formatClock(game.level.parSeconds)}` : `par ${formatClock(game.level.parSeconds)}`, dx + 27, 41);
    // Steps, seeds, key, mapped — four stat chips.
    const chips = [
      { label: 'STEPS', value: String(game.steps), icon: '»' },
      { label: 'SUN-SEEDS', value: `${game.seedsTaken}/${game.seeds.length}`, icon: '☀' },
      { label: 'BRASS KEY', value: game.level.needsKey ? (game.hasKey ? 'in hand ✓' : 'not yet') : 'no lock', icon: '⚿' },
      { label: 'MAPPED', value: `${Math.round(game.mappedPercent())}%`, icon: '✎' },
    ];
    let chipX = 586;
    for (const chip of chips) {
      ctx.fillStyle = '#f4ecd7';
      roundRect(ctx, chipX, 7, 118, 38, 9); ctx.fill();
      ctx.strokeStyle = '#d9c896'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = '#8a7440'; ctx.font = `bold 9.5px ${SANS}`;
      ctx.fillText(`${chip.icon} ${chip.label}`, chipX + 10, 16);
      ctx.fillStyle = '#274d1f'; ctx.font = `bold 17px ${SANS}`;
      ctx.fillText(chip.value, chipX + 10, 34);
      chipX += 126;
    }
    ctx.fillStyle = '#6b7c5e'; ctx.font = `11px ${SANS}`; ctx.textAlign = 'right';
    ctx.fillText(game.audio.muted ? 'muted (M)' : 'sound on (M)', 1188, 41);
    ctx.textAlign = 'left';
  }

  drawMaze(game) {
    const ctx = this.ctx, theme = game.level.theme, rect = MAZE_RECT;
    const { rects, cw, ch } = game.geometry;
    // Stone path floor with a subtle checker of paving slabs.
    ctx.save();
    roundRect(ctx, rect.x - 4, rect.y - 4, rect.w + 8, rect.h + 8, 14);
    ctx.fillStyle = '#7a5c33'; ctx.fill();
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
    ctx.clip();
    ctx.fillStyle = theme.path;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    for (let y = 0; y < game.maze.rows; y++) {
      for (let x = 0; x < game.maze.cols; x++) {
        if ((x + y) % 2 === 0) continue;
        ctx.fillStyle = 'rgba(160,125,70,0.10)';
        ctx.fillRect(rect.x + x * cw, rect.y + y * ch, cw, ch);
      }
    }
    // Explored corridors get a warm inked tint underfoot.
    ctx.fillStyle = 'rgba(232,168,18,0.13)';
    for (const key of game.explored) {
      const [x, y] = key.split(',').map(Number);
      ctx.fillRect(rect.x + x * cw + 1, rect.y + y * ch + 1, cw - 2, ch - 2);
    }
    // Inked footprint trail of where the gardener has walked.
    ctx.fillStyle = 'rgba(122,84,40,0.4)';
    for (let i = 0; i < game.trail.length; i += 2) {
      const p = game.trail[i];
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 2.6, 1.7, p.angle, 0, 6.29);
      ctx.fill();
    }
    // Click-to-move route ribbon.
    if (game.player.path.length) {
      ctx.strokeStyle = 'rgba(232,168,18,0.75)';
      ctx.lineWidth = 3; ctx.setLineDash([2, 7]); ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(game.player.x, game.player.y);
      for (const p of game.player.path) ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.setLineDash([]);
      const dest = game.player.path[game.player.path.length - 1];
      ctx.strokeStyle = '#e8a812'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(dest.x, dest.y, 7 + Math.sin(game.animTime * 5) * 1.5, 0, 6.29); ctx.stroke();
    }
    // Sun-seeds and the brass key sit on the path, under the hedges' shade.
    for (const seed of game.seeds) if (!seed.taken) this.drawSunSeed(game, seed);
    if (game.keyItem && !game.hasKey) this.drawBrassKey(game);
    // Hedge walls: shadow, body, lit top, leaf speckle, flowers.
    for (const r of rects) {
      ctx.fillStyle = theme.hedgeShadow;
      roundRect(ctx, r.x + 3, r.y + 4, r.w, r.h, 7); ctx.fill();
    }
    for (const r of rects) this.drawHedgeBlock(game, r);
    this.drawFountainPlaza(game, cw, ch);
    // Corner trees lean over the hedges.
    const corners = [[rect.x + 22, rect.y + 20], [rect.x + rect.w - 22, rect.y + 20],
                     [rect.x + 22, rect.y + rect.h - 18], [rect.x + rect.w - 22, rect.y + rect.h - 18]];
    corners.forEach(([x, y], i) => this.drawTree(game, x, y, 34 + hash2(i, 7) * 8));
    this.drawStartArch(game);
    this.drawExitGate(game);
    for (const keeper of game.keepers) this.drawKeeper(game, keeper);
    this.drawGardener(game);
    if (game.hintUntil > game.animTime) this.drawCompassHint(game);
    // Drifting petals above everything.
    for (const p of game.petals.particles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin);
      ctx.fillStyle = p.colour;
      ctx.globalAlpha = p.petal ? 0.85 : 0.55;
      if (p.petal) { ctx.beginPath(); ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, 6.29); ctx.fill(); }
      else { ctx.beginPath(); ctx.arc(0, 0, p.size * 0.5, 0, 6.29); ctx.fill(); }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  drawHedgeBlock(game, r) {
    const ctx = this.ctx, theme = game.level.theme;
    const grad = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
    grad.addColorStop(0, theme.hedgeLight);
    grad.addColorStop(0.45, theme.hedge);
    grad.addColorStop(1, theme.hedgeDark);
    ctx.fillStyle = grad;
    roundRect(ctx, r.x, r.y, r.w, r.h, 7); ctx.fill();
    // Sunlit top edge.
    ctx.fillStyle = 'rgba(255,255,220,0.35)';
    roundRect(ctx, r.x + 1.5, r.y + 1, r.w - 3, Math.min(4, r.h * 0.32), 3); ctx.fill();
    // Leaf speckle, deterministic per block.
    const speckles = Math.max(2, Math.floor((r.w + r.h) / 14));
    for (let i = 0; i < speckles; i++) {
      const hx = hash2(r.cx * 3 + i, r.cy * 5, r.horiz ? 1 : 2);
      const hy = hash2(r.cx * 7, r.cy * 3 + i, r.horiz ? 3 : 4);
      ctx.fillStyle = hx > 0.5 ? 'rgba(255,255,230,0.20)' : 'rgba(0,40,10,0.22)';
      ctx.beginPath();
      ctx.arc(r.x + 3 + hx * Math.max(1, r.w - 6), r.y + 3 + hy * Math.max(1, r.h - 6), 1.7, 0, 6.29);
      ctx.fill();
    }
    // Flowers dotted along some hedges, by season colour.
    const flowerRoll = hash2(r.cx, r.cy, r.horiz ? 11 : 12);
    if (flowerRoll > 0.5) {
      const colour = theme.flowers[Math.floor(flowerRoll * 97) % theme.flowers.length];
      const fx = r.x + r.w * (0.25 + flowerRoll * 0.5);
      const fy = r.y + r.h * (0.3 + hash2(r.cy, r.cx, 13) * 0.4);
      ctx.fillStyle = colour;
      for (let petal = 0; petal < 5; petal++) {
        const a = (petal / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(a) * 2.6, fy + Math.sin(a) * 2.6, 2.1, 0, 6.29);
        ctx.fill();
      }
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(fx, fy, 1.8, 0, 6.29); ctx.fill();
    }
  }

  drawTree(game, x, y, size) {
    const ctx = this.ctx, theme = game.level.theme;
    ctx.fillStyle = 'rgba(40,70,30,0.3)';
    ctx.beginPath(); ctx.ellipse(x + 5, y + size * 0.42, size * 0.62, size * 0.2, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#7a4a26';
    ctx.fillRect(x - 3, y + size * 0.08, 6, size * 0.4);
    const blobs = [[0, -0.25, 0.62], [-0.42, 0.02, 0.45], [0.42, 0.02, 0.45], [0, 0.14, 0.5]];
    for (const [ox, oy, s] of blobs) {
      const g = ctx.createRadialGradient(x + ox * size - 4, y + oy * size - 5, 2, x + ox * size, y + oy * size, size * s);
      g.addColorStop(0, theme.tree); g.addColorStop(1, theme.treeDark);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x + ox * size, y + oy * size, size * s, 0, 6.29); ctx.fill();
    }
    // Blossom / fruit dots.
    for (let i = 0; i < 7; i++) {
      const a = hash2(i, Math.round(x), 21) * 6.28, d = hash2(i, Math.round(y), 22) * size * 0.55;
      ctx.fillStyle = theme.flowers[i % theme.flowers.length];
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * d, y - size * 0.08 + Math.sin(a) * d * 0.8, 2.2, 0, 6.29);
      ctx.fill();
    }
  }

  drawFountainPlaza(game, cw, ch) {
    // A round fountain medallion at the garden's heart; walk around it.
    const ctx = this.ctx;
    const centre = cellCentre(game.maze, Math.floor(game.maze.cols / 2), Math.floor(game.maze.rows / 2));
    const r = Math.min(cw, ch) * 0.52;
    ctx.fillStyle = '#cdbb92';
    ctx.beginPath(); ctx.arc(centre.x, centre.y, r + 4, 0, 6.29); ctx.fill();
    const water = ctx.createRadialGradient(centre.x - 3, centre.y - 3, 2, centre.x, centre.y, r);
    water.addColorStop(0, '#bfeaff'); water.addColorStop(1, '#4aa8d8');
    ctx.fillStyle = water;
    ctx.beginPath(); ctx.arc(centre.x, centre.y, r, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const ripple = ((game.animTime * 0.45 + i / 3) % 1) * r;
      ctx.globalAlpha = 0.8 - ripple / r * 0.7;
      ctx.beginPath(); ctx.arc(centre.x, centre.y, Math.max(1, ripple), 0, 6.29); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Jet of water.
    ctx.strokeStyle = 'rgba(220,245,255,0.9)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    const jet = 9 + Math.sin(game.animTime * 6) * 2;
    ctx.beginPath();
    ctx.moveTo(centre.x, centre.y);
    ctx.quadraticCurveTo(centre.x - 5, centre.y - jet, centre.x - 9, centre.y - 2);
    ctx.moveTo(centre.x, centre.y);
    ctx.quadraticCurveTo(centre.x + 5, centre.y - jet, centre.x + 9, centre.y - 2);
    ctx.moveTo(centre.x, centre.y);
    ctx.lineTo(centre.x, centre.y - jet - 3);
    ctx.stroke();
    ctx.fillStyle = '#8a7440';
    ctx.beginPath(); ctx.arc(centre.x, centre.y, 3, 0, 6.29); ctx.fill();
  }

  drawSunSeed(game, seed) {
    const ctx = this.ctx;
    const bob = Math.sin(game.animTime * 3 + seed.phase) * 2;
    const x = seed.x, y = seed.y + bob;
    const glow = ctx.createRadialGradient(x, y, 1, x, y, 17);
    glow.addColorStop(0, 'rgba(255,214,80,0.85)');
    glow.addColorStop(1, 'rgba(255,214,80,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, 17, 0, 6.29); ctx.fill();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(game.animTime * 0.9 + seed.phase);
    ctx.fillStyle = '#f5a623';
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(6, -2.2); ctx.lineTo(11, 0); ctx.lineTo(6, 2.2);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    const core = ctx.createRadialGradient(x - 2, y - 2, 1, x, y, 7);
    core.addColorStop(0, '#fff3b0'); core.addColorStop(1, '#ffb703');
    ctx.fillStyle = core;
    ctx.beginPath(); ctx.arc(x, y, 6.5, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#d98e04'; ctx.lineWidth = 1.2; ctx.stroke();
  }

  drawBrassKey(game) {
    const ctx = this.ctx;
    const { x, y } = game.keyItem;
    const bobY = y + Math.sin(game.animTime * 2.6) * 2.5;
    const glow = ctx.createRadialGradient(x, bobY, 1, x, bobY, 22);
    glow.addColorStop(0, 'rgba(255,220,110,0.9)');
    glow.addColorStop(1, 'rgba(255,220,110,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, bobY, 22, 0, 6.29); ctx.fill();
    ctx.save();
    ctx.translate(x, bobY);
    ctx.rotate(-0.5 + Math.sin(game.animTime * 2) * 0.12);
    ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(-7, 0, 5.5, 0, 6.29); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(13, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(9, 6); ctx.moveTo(13, 0); ctx.lineTo(13, 7.5); ctx.stroke();
    ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(-7, 0, 5.5, -2.4, -0.6); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#7a5a10'; ctx.font = `bold 9px ${SANS}`; ctx.textAlign = 'center';
    ctx.fillText('BRASS KEY', x, bobY + 20);
    ctx.textAlign = 'left';
  }

  drawStartArch(game) {
    const ctx = this.ctx;
    const start = cellCentre(game.maze, game.maze.start.x, game.maze.start.y);
    ctx.fillStyle = 'rgba(46,125,50,0.16)';
    ctx.beginPath(); ctx.arc(start.x, start.y, 15, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#2e7d32'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.arc(start.x, start.y, 15, 0, 6.29); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#1b4d22'; ctx.font = `bold 9px ${SANS}`; ctx.textAlign = 'center';
    ctx.fillText('START', start.x + 12, start.y + 24);
    ctx.textAlign = 'left';
  }

  drawExitGate(game) {
    const ctx = this.ctx;
    const exit = cellCentre(game.maze, game.maze.exit.x, game.maze.exit.y);
    const gx = MAZE_RECT.x + MAZE_RECT.w - 22, gy = exit.y;
    const locked = game.level.needsKey && !game.hasKey;
    // Golden glow spilling from the gate.
    const glow = ctx.createRadialGradient(gx, gy, 2, gx, gy, 46);
    glow.addColorStop(0, locked ? 'rgba(255,190,60,0.45)' : 'rgba(255,214,80,0.8)');
    glow.addColorStop(1, 'rgba(255,214,80,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(gx, gy, 46, 0, 6.29); ctx.fill();
    // Pillars and arch.
    for (const px of [gx - 11, gx + 7]) {
      const grad = ctx.createLinearGradient(px, gy - 26, px + 7, gy + 26);
      grad.addColorStop(0, '#ffe08a'); grad.addColorStop(0.5, '#e8a812'); grad.addColorStop(1, '#b8860b');
      ctx.fillStyle = grad;
      roundRect(ctx, px, gy - 26, 7, 52, 3); ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath(); ctx.arc(px + 3.5, gy - 28, 5, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 1.2; ctx.stroke();
    }
    ctx.strokeStyle = '#e8a812'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(gx - 2, gy - 24, 13, Math.PI, 0); ctx.stroke();
    ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(gx - 2, gy - 24, 13, Math.PI, 0); ctx.stroke();
    // Banner flag.
    const wave = Math.sin(game.animTime * 4) * 2;
    ctx.fillStyle = game.level.theme.accent;
    ctx.beginPath();
    ctx.moveTo(gx - 2, gy - 44);
    ctx.quadraticCurveTo(gx - 22, gy - 48 + wave, gx - 40, gy - 42 + wave);
    ctx.quadraticCurveTo(gx - 22, gy - 36 + wave, gx - 2, gy - 33);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = `bold 9.5px ${SANS}`; ctx.textAlign = 'center';
    ctx.fillText('EXIT', gx - 21, gy - 39 + wave * 0.6);
    // Gate doors: open rays when unlocked, chain + padlock when locked.
    if (locked) {
      ctx.strokeStyle = '#6b7280'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(gx - 9, gy - 12); ctx.lineTo(gx + 6, gy + 10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(gx - 9, gy + 10); ctx.lineTo(gx + 6, gy - 12); ctx.stroke();
      ctx.fillStyle = '#9ca3af';
      roundRect(ctx, gx - 8, gy - 3, 13, 12, 2.5); ctx.fill();
      ctx.strokeStyle = '#6b7280'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(gx - 1.5, gy - 3, 4.5, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#374151';
      ctx.beginPath(); ctx.arc(gx - 1.5, gy + 2.5, 2, 0, 6.29); ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(255,230,140,0.9)'; ctx.lineWidth = 2.4;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(gx - 2, gy);
        ctx.lineTo(gx - 2 - 16, gy + i * 9 + Math.sin(game.animTime * 3 + i) * 1.5);
        ctx.stroke();
      }
    }
    ctx.font = `bold 9px ${SANS}`;
    const gateLabel = locked ? 'LOCKED GATE' : 'GOLDEN GATE';
    const gateLabelW = ctx.measureText(gateLabel).width + 12;
    ctx.fillStyle = 'rgba(255,251,238,0.94)';
    roundRect(ctx, gx - 26 - gateLabelW / 2, gy + 31, gateLabelW, 14, 7); ctx.fill();
    ctx.strokeStyle = '#d9c896'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#7a5a10'; ctx.textAlign = 'center';
    ctx.fillText(gateLabel, gx - 26, gy + 38.5);
    ctx.textAlign = 'left';
  }

  drawGardener(game) {
    const ctx = this.ctx, p = game.player;
    const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 2.2 : Math.sin(game.animTime * 2.2) * 0.7;
    // Long afternoon shadow that swings as the sundial timer runs.
    const shadowAngle = 0.5 + (game.elapsed / Math.max(30, game.level.parSeconds)) * 0.9;
    ctx.fillStyle = 'rgba(50,70,30,0.32)';
    ctx.beginPath();
    ctx.ellipse(p.x + Math.cos(shadowAngle) * 11, p.y + 12 + Math.sin(shadowAngle) * 4, 13, 4.6, shadowAngle * 0.4, 0, 6.29);
    ctx.fill();
    ctx.save();
    ctx.translate(p.x, p.y - bob);
    ctx.scale(p.facing, 1);
    // Legs mid-stride.
    const stride = p.moving ? Math.sin(p.walkPhase) * 6 : 0;
    ctx.strokeStyle = '#5b4a8a'; ctx.lineWidth = 4.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(stride, 14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(-stride, 14); ctx.stroke();
    // Boots.
    ctx.fillStyle = '#7a4a26';
    ctx.beginPath(); ctx.ellipse(stride + 1.5, 15, 3.6, 2, 0, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-stride + 1.5, 15, 3.6, 2, 0, 0, 6.29); ctx.fill();
    // Teal coat.
    const coat = ctx.createLinearGradient(0, -8, 0, 9);
    coat.addColorStop(0, '#14b8a6'); coat.addColorStop(1, '#0f766e');
    ctx.fillStyle = coat;
    roundRect(ctx, -6.5, -8, 13, 16, 5); ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-1, -8, 2, 16);
    // Satchel with the map scroll.
    ctx.fillStyle = '#b45309';
    roundRect(ctx, -11, 0, 7, 8, 2); ctx.fill();
    ctx.fillStyle = '#fff7dd';
    ctx.save(); ctx.translate(-8, -1); ctx.rotate(0.5);
    ctx.fillRect(-1.6, -7, 3.2, 8); ctx.restore();
    // Arms swinging.
    ctx.strokeStyle = '#0f766e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(4, -5); ctx.lineTo(8, 2 - stride * 0.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-4, -5); ctx.lineTo(-7, 2 + stride * 0.5); ctx.stroke();
    ctx.fillStyle = '#f2c49b';
    ctx.beginPath(); ctx.arc(8, 3 - stride * 0.5, 2.6, 0, 6.29); ctx.fill();
    // Head and straw hat.
    ctx.fillStyle = '#f2c49b';
    ctx.beginPath(); ctx.arc(0, -13, 6, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#3f2d20';
    ctx.beginPath(); ctx.arc(2.6, -13.5, 1.1, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath(); ctx.ellipse(0, -17.5, 10.5, 3, 0, 0, 6.29); ctx.fill();
    const hat = ctx.createLinearGradient(0, -25, 0, -17);
    hat.addColorStop(0, '#fcd34d'); hat.addColorStop(1, '#f59e0b');
    ctx.fillStyle = hat;
    ctx.beginPath(); ctx.arc(0, -17.5, 6, Math.PI, 0); ctx.fill();
    ctx.fillStyle = game.level.theme.accent;
    ctx.fillRect(-6, -19.5, 12, 2.6);
    // A little sun-seed pouch sparkle when carrying seeds.
    if (game.seedsTaken > 0) {
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(-7.5, 4, 2.2 + Math.sin(game.animTime * 5) * 0.5, 0, 6.29); ctx.fill();
    }
    ctx.restore();
    // Name tag so the player is unmistakable at contact-sheet size.
    ctx.fillStyle = 'rgba(255,251,238,0.92)';
    const label = 'YOU';
    ctx.font = `bold 8.5px ${SANS}`;
    const w = ctx.measureText(label).width + 10;
    roundRect(ctx, p.x - w / 2, p.y - 38 - bob, w, 12, 6); ctx.fill();
    ctx.strokeStyle = '#d9c896'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#274d1f'; ctx.textAlign = 'center';
    ctx.fillText(label, p.x, p.y - 31.5 - bob);
    ctx.textAlign = 'left';
  }

  drawKeeper(game, keeper) {
    const ctx = this.ctx;
    const bob = Math.abs(Math.sin(keeper.bobPhase)) * 2;
    ctx.fillStyle = 'rgba(50,70,30,0.3)';
    ctx.beginPath(); ctx.ellipse(keeper.x + 4, keeper.y + 13, 12, 4.2, 0, 0, 6.29); ctx.fill();
    ctx.save();
    ctx.translate(keeper.x, keeper.y - bob);
    ctx.scale(keeper.facing, 1);
    // Little feet.
    ctx.fillStyle = '#7a4a26';
    const stride = Math.sin(keeper.bobPhase) * 5;
    ctx.beginPath(); ctx.ellipse(stride, 14, 3.6, 2, 0, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-stride, 14, 3.6, 2, 0, 0, 6.29); ctx.fill();
    // Topiary body: layered shrub blobs.
    const theme = game.level.theme;
    const blobs = [[0, -4, 13], [-8, 3, 9], [8, 3, 9], [0, 5, 11]];
    for (const [ox, oy, r] of blobs) {
      const g = ctx.createRadialGradient(ox - 3, oy - 4, 2, ox, oy, r);
      g.addColorStop(0, theme.hedgeLight); g.addColorStop(1, theme.hedgeDark);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(ox, oy, r, 0, 6.29); ctx.fill();
    }
    // Flowers in its leaves.
    for (let i = 0; i < 5; i++) {
      const a = i * 1.7 + 0.6;
      ctx.fillStyle = theme.flowers[i % theme.flowers.length];
      ctx.beginPath(); ctx.arc(Math.cos(a) * 8, -2 + Math.sin(a) * 7, 2, 0, 6.29); ctx.fill();
    }
    // Eyes and a stern little mouth — a guardian, not a monster.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(3.5, -6, 3.4, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(10, -6, 3.4, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#1f2937';
    ctx.beginPath(); ctx.arc(4.8, -6, 1.7, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(11.3, -6, 1.7, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#143d1b'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(4, 1.5); ctx.quadraticCurveTo(7, -0.5, 10, 1.5); ctx.stroke();
    // Watering can in hand.
    ctx.fillStyle = '#38bdf8';
    roundRect(ctx, 12, 4, 9, 8, 2); ctx.fill();
    ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(21, 6); ctx.lineTo(26, 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(16.5, 4, 4, Math.PI, 0); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,251,238,0.9)';
    ctx.font = `bold 8px ${SANS}`;
    const label = 'KEEPER';
    const w = ctx.measureText(label).width + 9;
    roundRect(ctx, keeper.x - w / 2, keeper.y - 34 - bob, w, 11.5, 5.5); ctx.fill();
    ctx.strokeStyle = '#d9c896'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#7c2d12'; ctx.textAlign = 'center';
    ctx.fillText(label, keeper.x, keeper.y - 27.8 - bob);
    ctx.textAlign = 'left';
  }

  drawCompassHint(game) {
    const ctx = this.ctx, p = game.player;
    const target = game.hintTarget();
    const angle = Math.atan2(target.y - p.y, target.x - p.x);
    const pulse = 1 + Math.sin(game.animTime * 6) * 0.12;
    ctx.save();
    ctx.translate(p.x, p.y - 4);
    ctx.rotate(angle);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#e8a812';
    ctx.strokeStyle = '#fff7dd'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(34, 0); ctx.lineTo(20, -7); ctx.lineTo(24, 0); ctx.lineTo(20, 7);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.font = `bold 10px ${SANS}`;
    const hintW = ctx.measureText(game.hintLabel()).width + 14;
    ctx.fillStyle = 'rgba(255,251,238,0.94)';
    roundRect(ctx, p.x - hintW / 2, p.y - 56, hintW, 15, 7.5); ctx.fill();
    ctx.strokeStyle = '#e8a812'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = '#7a5a10'; ctx.textAlign = 'center';
    ctx.fillText(game.hintLabel(), p.x, p.y - 48.5);
    ctx.textAlign = 'left';
  }

  drawPanel(game) {
    const ctx = this.ctx, theme = game.level.theme, panel = PANEL_RECT;
    ctx.fillStyle = 'rgba(255,251,238,0.96)';
    roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 14); ctx.fill();
    ctx.strokeStyle = '#c9ae6d'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = theme.accent;
    roundRect(ctx, panel.x, panel.y, panel.w, 34, 14); ctx.fill();
    ctx.fillRect(panel.x, panel.y + 20, panel.w, 14);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 15px ${SERIF}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText("🗺 Cartographer's Map", panel.x + 16, panel.y + 18);
    ctx.textAlign = 'right';
    ctx.font = `bold 15px ${SANS}`;
    ctx.fillText(`${Math.round(game.mappedPercent())}% inked`, panel.x + panel.w - 16, panel.y + 18);
    ctx.textAlign = 'left';
    this.drawMinimap(game);
    // Legend under the parchment.
    const ly = MINIMAP_RECT.y + MINIMAP_RECT.h + 16;
    ctx.font = `11.5px ${SANS}`; ctx.fillStyle = '#5b4a2a';
    const legend = [
      ['#d64545', '● you'], ['#e8a812', '★ golden gate'],
      [game.level.needsKey ? '#b8860b' : '#9ca3af', game.level.needsKey ? (game.hasKey ? '🗝 key in hand' : '🗝 brass key') : '🗝 no lock here'],
      ['#2e7d32', '● start'],
    ];
    legend.forEach(([colour, text], i) => {
      ctx.fillStyle = colour;
      ctx.fillText(text, panel.x + 16 + (i % 2) * 168, ly + Math.floor(i / 2) * 17);
    });
    // Quest card: what to do next, always readable.
    const qy = ly + 42;
    ctx.fillStyle = '#f4ecd7';
    roundRect(ctx, panel.x + 12, qy, panel.w - 24, 52, 10); ctx.fill();
    ctx.strokeStyle = '#d9c896'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#8a7440'; ctx.font = `bold 9.5px ${SANS}`;
    ctx.fillText('YOUR QUEST', panel.x + 22, qy + 13);
    ctx.fillStyle = '#274d1f'; ctx.font = `bold 13.5px ${SANS}`;
    ctx.fillText(game.questText(), panel.x + 22, qy + 32);
    // Controls footer.
    ctx.fillStyle = '#6b7c5e'; ctx.font = `11px ${SANS}`;
    const lines = [
      'WASD / arrows — walk      Click — pathfind there',
      'H — compass hint   P — pause   R — restart',
      `M — ${game.audio.muted ? 'unmute' : 'mute'}        Esc — garden menu`,
    ];
    lines.forEach((line, i) => ctx.fillText(line, panel.x + 16, qy + 72 + i * 16));
  }

  drawMinimap(game) {
    const ctx = this.ctx, map = MINIMAP_RECT, maze = game.maze;
    // Parchment with burnt-ink edges.
    const parchment = ctx.createRadialGradient(
      map.x + map.w / 2, map.y + map.h / 2, 30, map.x + map.w / 2, map.y + map.h / 2, map.w * 0.62);
    parchment.addColorStop(0, '#fdf3d8');
    parchment.addColorStop(0.8, '#f3e2b8');
    parchment.addColorStop(1, '#e3c98f');
    ctx.fillStyle = parchment;
    roundRect(ctx, map.x, map.y, map.w, map.h, 8); ctx.fill();
    ctx.strokeStyle = '#b39b5e'; ctx.lineWidth = 1.6; ctx.stroke();
    // Faint compass rose in a corner of the parchment.
    ctx.save();
    ctx.translate(map.x + map.w - 26, map.y + 26);
    ctx.strokeStyle = 'rgba(138,116,64,0.55)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(0, 0, 15, 0, 6.29); ctx.stroke();
    ctx.fillStyle = 'rgba(138,116,64,0.8)';
    ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(3.5, 0); ctx.lineTo(-3.5, 0); ctx.closePath(); ctx.fill();
    ctx.font = `bold 9px ${SERIF}`; ctx.textAlign = 'center';
    ctx.fillText('N', 0, -19);
    ctx.restore();
    ctx.textAlign = 'left';

    const pad = 12;
    const cw = (map.w - pad * 2) / maze.cols;
    const ch = (map.h - pad * 2) / maze.rows;
    const ox = map.x + pad, oy = map.y + pad;
    // Inked corridors: only explored cells are drawn; the rest stays blank
    // parchment, so the map visibly fills in as the gardener explores.
    for (const key of game.explored) {
      const [x, y] = key.split(',').map(Number);
      const cell = maze.at(x, y);
      ctx.fillStyle = '#e9d9ae';
      ctx.fillRect(ox + x * cw, oy + y * ch, cw + 0.6, ch + 0.6);
      ctx.strokeStyle = '#7a5a2e'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
      const cxp = ox + (x + 0.5) * cw, cyp = oy + (y + 0.5) * ch;
      ctx.beginPath();
      if (!cell.walls.n) { ctx.moveTo(cxp, cyp); ctx.lineTo(cxp, cyp - ch / 2); }
      if (!cell.walls.s) { ctx.moveTo(cxp, cyp); ctx.lineTo(cxp, cyp + ch / 2); }
      if (!cell.walls.w) { ctx.moveTo(cxp, cyp); ctx.lineTo(cxp - cw / 2, cyp); }
      if (!cell.walls.e) { ctx.moveTo(cxp, cyp); ctx.lineTo(cxp + cw / 2, cyp); }
      ctx.stroke();
      ctx.fillStyle = '#7a5a2e';
      ctx.beginPath(); ctx.arc(cxp, cyp, 1.3, 0, 6.29); ctx.fill();
    }
    // Hedge ticks around inked cells, so the maze shape reads on paper.
    ctx.strokeStyle = 'rgba(46,125,50,0.75)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (const key of game.explored) {
      const [x, y] = key.split(',').map(Number);
      const cell = maze.at(x, y);
      const px = ox + x * cw, py = oy + y * ch;
      ctx.beginPath();
      if (cell.walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + cw, py); }
      if (cell.walls.s) { ctx.moveTo(px, py + ch); ctx.lineTo(px + cw, py + ch); }
      if (cell.walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + ch); }
      if (cell.walls.e) { ctx.moveTo(px + cw, py); ctx.lineTo(px + cw, py + ch); }
      ctx.stroke();
    }
    const dot = (cell, colour, r) => {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(ox + (cell.x + 0.5) * cw, oy + (cell.y + 0.5) * ch, r, 0, 6.29);
      ctx.fill();
      ctx.strokeStyle = '#fff7dd'; ctx.lineWidth = 1.2; ctx.stroke();
    };
    dot(maze.start, '#2e7d32', 3.4);
    // Sun-seeds already inked onto the map.
    for (const seed of game.seeds) {
      if (!seed.taken && game.explored.has(cellKey(seed.cell.x, seed.cell.y))) dot(seed.cell, '#f5a623', 2.6);
    }
    if (game.keyItem && !game.hasKey && game.explored.has(cellKey(game.keyItem.cell.x, game.keyItem.cell.y))) {
      dot(game.keyItem.cell, '#b8860b', 3.6);
    }
    // The golden gate star is always charted — the way out worth finding.
    const ex = ox + (maze.exit.x + 0.5) * cw, ey = oy + (maze.exit.y + 0.5) * ch;
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(game.animTime * 0.6);
    ctx.fillStyle = '#e8a812';
    ctx.strokeStyle = '#7a5a10'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 7 : 3.1;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      ctx[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    // Player dot with a soft pulse.
    const pc = game.playerCell();
    const px = ox + (pc.x + 0.5) * cw, py = oy + (pc.y + 0.5) * ch;
    ctx.fillStyle = 'rgba(214,69,69,0.3)';
    ctx.beginPath(); ctx.arc(px, py, 7 + Math.sin(game.animTime * 4) * 1.6, 0, 6.29); ctx.fill();
    dot(pc, '#d64545', 4);
  }

  // ---- overlays -----------------------------------------------------------
  titleButtons(game) {
    const buttons = [];
    const cardX = 232, cardY = 84, cardW = 560;
    game.levels.forEach((level, i) => {
      buttons.push({
        id: `level-${level.id}`, x: cardX + 28 + i * 102, y: cardY + 168, w: 94, h: 58,
        label: `${level.id}`, sub: level.season, active: game.selectedLevel === level.id,
      });
    });
    game.difficulties.forEach((diff, i) => {
      buttons.push({
        id: `diff-${diff.id}`, x: cardX + 92 + i * 132, y: cardY + 244, w: 122, h: 34,
        label: diff.label, active: game.difficulty.id === diff.id,
      });
    });
    buttons.push({ id: 'play', x: cardX + 170, y: cardY + 292, w: 220, h: 46, label: '▶  Enter the Garden', primary: true });
    return buttons;
  }

  winButtons(game) {
    const cardX = 322, cardY = 108;
    const buttons = [
      { id: 'replay', x: cardX + 36, y: cardY + 238, w: 150, h: 42, label: '↻ Replay' },
      { id: 'menu', x: cardX + 198, y: cardY + 238, w: 150, h: 42, label: '☰ Gardens' },
    ];
    if (game.level.id < game.levels.length) {
      buttons.push({ id: 'next', x: cardX + 360, y: cardY + 238, w: 176, h: 42, label: 'Next Garden ▶', primary: true });
    }
    return buttons;
  }

  drawButton(button, hover) {
    const ctx = this.ctx;
    ctx.fillStyle = button.primary ? '#e8a812' : button.active ? '#2e7d32' : '#f4ecd7';
    if (hover && !button.primary) ctx.fillStyle = button.active ? '#388e3c' : '#efe0ba';
    if (hover && button.primary) ctx.fillStyle = '#f5b921';
    roundRect(ctx, button.x, button.y, button.w, button.h, 10); ctx.fill();
    ctx.strokeStyle = button.primary ? '#b8860b' : button.active ? '#1b4d22' : '#c9ae6d';
    ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = button.primary ? '#4a3405' : button.active ? '#ffffff' : '#274d1f';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (button.sub) {
      ctx.font = `bold 20px ${SERIF}`;
      ctx.fillText(button.label, button.x + button.w / 2, button.y + 19);
      ctx.font = `11px ${SANS}`;
      ctx.fillText(button.sub, button.x + button.w / 2, button.y + 41);
    } else {
      ctx.font = `bold ${button.primary ? 17 : 14}px ${SANS}`;
      ctx.fillText(button.label, button.x + button.w / 2, button.y + button.h / 2 + 1);
    }
    ctx.textAlign = 'left';
  }

  drawTitle(game) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(30,60,25,0.34)';
    ctx.fillRect(MAZE_RECT.x, MAZE_RECT.y, MAZE_RECT.w, MAZE_RECT.h);
    const cardX = 232, cardY = 84, cardW = 560, cardH = 356;
    ctx.fillStyle = 'rgba(255,251,238,0.97)';
    roundRect(ctx, cardX, cardY, cardW, cardH, 18); ctx.fill();
    ctx.strokeStyle = '#c9ae6d'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e8a812'; ctx.font = `26px ${SERIF}`;
    ctx.fillText('☀', cardX + cardW / 2, cardY + 30);
    ctx.fillStyle = '#274d1f'; ctx.font = `bold 40px ${SERIF}`;
    ctx.fillText('Sundial Garden', cardX + cardW / 2, cardY + 66);
    ctx.fillStyle = '#6b7c5e'; ctx.font = `13.5px ${SANS}`;
    ctx.fillText('Race the sundial through five hedge mazes. Ink your map as you go,', cardX + cardW / 2, cardY + 96);
    ctx.fillText('gather sun-seeds, mind the hedge-keepers, and reach the golden gate.', cardX + cardW / 2, cardY + 114);
    const selected = game.levels[game.selectedLevel - 1];
    ctx.fillStyle = '#274d1f'; ctx.font = `bold 15px ${SERIF}`;
    ctx.fillText(`Garden ${selected.id} — ${selected.name}`, cardX + cardW / 2, cardY + 140);
    ctx.fillStyle = '#6b7c5e'; ctx.font = `12px ${SANS}`;
    ctx.fillText(selected.blurb, cardX + cardW / 2, cardY + 157);
    for (const button of this.titleButtons(game)) this.drawButton(button, game.hoverId === button.id);
    ctx.fillStyle = '#8a7440'; ctx.font = `11px ${SANS}`;
    ctx.fillText('WASD / arrows or click to move · H hint · P pause · R restart · M mute', cardX + cardW / 2, cardY + cardH - 12);
    ctx.textAlign = 'left';
  }

  drawWin(game) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(60,45,5,0.36)';
    ctx.fillRect(MAZE_RECT.x, MAZE_RECT.y, MAZE_RECT.w, MAZE_RECT.h);
    const cardX = 322, cardY = 108, cardW = 572, cardH = 296;
    ctx.fillStyle = 'rgba(255,251,238,0.98)';
    roundRect(ctx, cardX, cardY, cardW, cardH, 18); ctx.fill();
    ctx.strokeStyle = '#e8a812'; ctx.lineWidth = 3; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#274d1f'; ctx.font = `bold 32px ${SERIF}`;
    ctx.fillText('🏆 Through the Golden Gate!', cardX + cardW / 2, cardY + 38);
    ctx.fillStyle = '#6b7c5e'; ctx.font = `13px ${SANS}`;
    ctx.fillText(`${game.level.name} complete${game.newBest ? ' — a new best time!' : ''}`, cardX + cardW / 2, cardY + 64);
    // Star rating.
    for (let i = 0; i < 3; i++) {
      const sx = cardX + cardW / 2 + (i - 1) * 58, sy = cardY + 102;
      ctx.save(); ctx.translate(sx, sy);
      ctx.fillStyle = i < game.stars ? '#ffc93c' : '#e5ddc4';
      ctx.strokeStyle = i < game.stars ? '#b8860b' : '#c9ae6d'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const r = k % 2 === 0 ? 22 : 9.5;
        const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
        ctx[k === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    const stats = [
      ['TIME', formatClock(game.elapsed)],
      ['STEPS', String(game.steps)],
      ['SUN-SEEDS', `${game.seedsTaken}/${game.seeds.length}`],
      ['MAPPED', `${Math.round(game.mappedPercent())}%`],
    ];
    stats.forEach(([label, value], i) => {
      const x = cardX + 36 + i * 128;
      ctx.fillStyle = '#f4ecd7';
      roundRect(ctx, x, cardY + 140, 116, 62, 10); ctx.fill();
      ctx.strokeStyle = '#d9c896'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = '#8a7440'; ctx.font = `bold 10px ${SANS}`;
      ctx.fillText(label, x + 58, cardY + 156);
      ctx.fillStyle = '#274d1f'; ctx.font = `bold 21px ${SANS}`;
      ctx.fillText(value, x + 58, cardY + 182);
    });
    ctx.fillStyle = '#6b7c5e'; ctx.font = `12px ${SANS}`;
    ctx.fillText(game.best != null ? `Best time for this garden: ${formatClock(game.best)}` : '', cardX + cardW / 2, cardY + 222);
    for (const button of this.winButtons(game)) this.drawButton(button, game.hoverId === button.id);
    ctx.textAlign = 'left';
  }

  drawPaused(game) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(30,60,25,0.42)';
    ctx.fillRect(MAZE_RECT.x, MAZE_RECT.y, MAZE_RECT.w, MAZE_RECT.h);
    ctx.fillStyle = 'rgba(255,251,238,0.97)';
    roundRect(ctx, 372, 196, 280, 96, 16); ctx.fill();
    ctx.strokeStyle = '#c9ae6d'; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#274d1f'; ctx.font = `bold 26px ${SERIF}`;
    ctx.fillText('⏸ Paused', 512, 230);
    ctx.fillStyle = '#6b7c5e'; ctx.font = `12.5px ${SANS}`;
    ctx.fillText('Press P to keep racing the sundial', 512, 260);
    ctx.textAlign = 'left';
  }

  drawMessage(game) {
    const ctx = this.ctx;
    ctx.font = `bold 14px ${SANS}`;
    const w = ctx.measureText(game.message).width + 36;
    const x = MAZE_RECT.x + (MAZE_RECT.w - w) / 2;
    const y = MAZE_RECT.y + MAZE_RECT.h - 44;
    ctx.fillStyle = 'rgba(39,77,31,0.92)';
    roundRect(ctx, x, y, w, 32, 16); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#fff7dd'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(game.message, x + w / 2, y + 17);
    ctx.textAlign = 'left';
  }
}

export { clamp };
