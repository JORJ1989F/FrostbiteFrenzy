const KEYS: Record<string, string[]> = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  jump: ['Space', 'KeyZ'],
  spin: ['KeyJ', 'ShiftLeft', 'ShiftRight', 'KeyX'],
  roll: ['KeyK', 'KeyC', 'ControlLeft', 'ControlRight'],
  pause: ['Escape', 'KeyP'],
  retry: ['KeyR'],
  confirm: ['Enter', 'Space'],
};
type Act = keyof typeof KEYS;
const ACTS = Object.keys(KEYS) as Act[];

export class Input {
  private down = new Set<string>();
  private tapped = new Set<string>(); // keys pressed and released within one frame
  private cur: Record<string, boolean> = {};
  private prev: Record<string, boolean> = {};
  /** analog movement, x right, y screen-up */
  x = 0;
  y = 0;
  /** analog stick from on-screen touch controls */
  touchX = 0; touchY = 0;

  constructor() {
    addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      this.down.add(e.code);
      this.tapped.add(e.code);
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => this.down.clear());
  }
  /** Used by tests / touch: hold a virtual key. */
  setVirtual(code: string, on: boolean) { if (on) { this.down.add(code); this.tapped.add(code); } else this.down.delete(code); }

  update() {
    this.prev = this.cur;
    const cur: Record<string, boolean> = {};
    for (const a of ACTS) cur[a] = KEYS[a].some((k) => this.down.has(k) || this.tapped.has(k));
    this.tapped.clear();
    let ax = 0, ay = 0;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p) continue;
      const dz = (v: number) => (Math.abs(v) < 0.2 ? 0 : v);
      ax += dz(p.axes[0] ?? 0);
      ay -= dz(p.axes[1] ?? 0);
      const b = (i: number) => !!p.buttons[i]?.pressed;
      if (b(14)) ax -= 1; if (b(15)) ax += 1; if (b(12)) ay += 1; if (b(13)) ay -= 1;
      cur.jump = cur.jump || b(0);
      cur.confirm = cur.confirm || b(0) || b(9);
      cur.spin = cur.spin || b(2) || b(3);
      cur.roll = cur.roll || b(1) || b(7) || b(5);
      cur.pause = cur.pause || b(9);
    }
    ax += this.touchX; ay += this.touchY;
    ax += (cur.right ? 1 : 0) - (cur.left ? 1 : 0);
    ay += (cur.up ? 1 : 0) - (cur.down ? 1 : 0);
    const m = Math.hypot(ax, ay);
    if (m > 1) { ax /= m; ay /= m; }
    this.x = ax; this.y = ay;
    // menu navigation from analog
    cur.left = cur.left || ax < -0.6;
    cur.right = cur.right || ax > 0.6;
    cur.up = cur.up || ay > 0.6;
    cur.down = cur.down || ay < -0.6;
    this.cur = cur;
  }
  /** Clear edge flags so fixed-step sub-updates don't see a press twice. */
  consume() { this.prev = { ...this.cur }; }
  held(a: Act) { return !!this.cur[a]; }
  pressed(a: Act) { return !!this.cur[a] && !this.prev[a]; }
}
