// Keyboard and mouse input. Keys are tracked as a held-set so movement is
// smooth and diagonal; discrete actions (pause, restart, hint, mute, menu)
// fire once per press. Mouse clicks either press a menu button or set a
// click-to-move destination inside the maze.
export class InputController {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.game = game;
    this.held = new Set();
    this.hoverId = null;

    window.addEventListener('keydown', (event) => {
      const key = event.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
      if (event.repeat) return;
      this.held.add(key);
      game.audio.ensure();
      game.onKeyPress(key);
    });
    window.addEventListener('keyup', (event) => this.held.delete(event.key.toLowerCase()));
    window.addEventListener('blur', () => this.held.clear());

    canvas.addEventListener('pointermove', (event) => {
      const pos = this.toCanvas(event);
      game.hoverId = game.buttonAt(pos.x, pos.y)?.id ?? null;
      canvas.style.cursor = game.hoverId ? 'pointer' : (game.screen === 'play' ? 'crosshair' : 'default');
    });
    canvas.addEventListener('pointerdown', (event) => {
      const pos = this.toCanvas(event);
      game.audio.ensure();
      game.onPointerDown(pos.x, pos.y);
    });
  }

  // Canvas is displayed responsively; map client pixels back to 1280x480.
  toCanvas(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (this.canvas.width / rect.width),
      y: (event.clientY - rect.top) * (this.canvas.height / rect.height),
    };
  }

  // Normalised movement direction from WASD / arrow keys.
  direction() {
    let dx = 0, dy = 0;
    if (this.held.has('a') || this.held.has('arrowleft')) dx -= 1;
    if (this.held.has('d') || this.held.has('arrowright')) dx += 1;
    if (this.held.has('w') || this.held.has('arrowup')) dy -= 1;
    if (this.held.has('s') || this.held.has('arrowdown')) dy += 1;
    const len = Math.hypot(dx, dy);
    return len ? { x: dx / len, y: dy / len } : { x: 0, y: 0 };
  }
}
