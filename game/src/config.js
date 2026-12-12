// Sundial Garden — shared layout constants and small formatting helpers.
// The whole game is drawn on one 1280x480 canvas: a top HUD ribbon, the
// hedge maze on the left, and the cartographer's parchment panel on the right.
export const VIEW = { width: 1280, height: 480 };
export const HUD = { x: 0, y: 0, w: 1280, h: 52 };
export const MAZE_RECT = { x: 14, y: 62, w: 884, h: 404 };
export const PANEL_RECT = { x: 910, y: 62, w: 356, h: 404 };
export const MINIMAP_RECT = { x: 926, y: 104, w: 324, h: 196 };

export const DIFFICULTIES = [
  { id: 'stroll', label: 'Stroll', sizeBonus: -2, keepers: 0, seedBonus: 0 },
  { id: 'garden', label: 'Garden', sizeBonus: 0, keepers: 1, seedBonus: 2 },
  { id: 'grand', label: 'Grand Tour', sizeBonus: 2, keepers: 2, seedBonus: 4 },
];

export function formatClock(seconds) {
  const total = Math.max(0, seconds);
  const mins = Math.floor(total / 60);
  const secs = Math.floor(total % 60);
  const tenths = Math.floor((total * 10) % 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function clamp(value, lo, hi) { return Math.min(hi, Math.max(lo, value)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
