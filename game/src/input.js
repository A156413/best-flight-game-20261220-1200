// Keyboard + mouse controls. Mouse steers like a yoke when held/dragged;
// keys always work. One-shot keys are queued for the game loop.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { active: false, x: 0, y: 0 };
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (!this.keys.has(k)) this.pressed.add(k);
      this.keys.add(k);
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('pointerdown', (e) => {
      this.mouse.active = true; this.setMouse(e, canvas);
    });
    window.addEventListener('pointermove', (e) => {
      if (this.mouse.active) this.setMouse(e, canvas);
    });
    window.addEventListener('pointerup', () => { this.mouse.active = false; });
  }
  setMouse(e, canvas) {
    const r = canvas.getBoundingClientRect();
    this.mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    this.mouse.y = ((e.clientY - r.top) / r.height) * 2 - 1;
  }
  down(...names) { return names.some((n) => this.keys.has(n)); }
  justPressed(...names) { return names.some((n) => this.pressed.has(n)); }
  endFrame() { this.pressed.clear(); }

  // Continuous flight controls for this frame.
  controls() {
    let pitch = 0, roll = 0;
    if (this.down('arrowup', 'w')) pitch += 1;      // pull up
    if (this.down('arrowdown', 's')) pitch -= 1;    // push down
    if (this.down('arrowleft', 'a')) roll -= 1;
    if (this.down('arrowright', 'd')) roll += 1;
    if (this.mouse.active) {
      roll += Math.max(-1, Math.min(1, this.mouse.x * 1.4));
      pitch += Math.max(-1, Math.min(1, -this.mouse.y * 1.4));
    }
    let throttleDelta = 0;
    if (this.down('shift')) throttleDelta += 1;
    if (this.down('control')) throttleDelta -= 1;
    if (this.down('r')) throttleDelta += 1;
    if (this.down('f')) throttleDelta -= 1;
    return {
      pitch: Math.max(-1, Math.min(1, pitch)),
      roll: Math.max(-1, Math.min(1, roll)),
      throttleDelta,
      boost: this.down(' '),
      brake: this.down('b'),
    };
  }
}
