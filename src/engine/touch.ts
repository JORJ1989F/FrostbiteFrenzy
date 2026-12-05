import type { Input } from './input';

/** True on phones/tablets (or with ?touch=1 for testing). */
export const IS_TOUCH: boolean = (() => {
  try {
    if (/[?&]touch=1/.test(location.search)) return true;
    if (/[?&]touch=0/.test(location.search)) return false;
    return matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints || 0) > 1 || 'ontouchstart' in window;
  } catch { return false; }
})();

/** On-screen controls: floating stick on the left, JUMP / SPIN / ROLL on the right, pause button. */
export class TouchControls {
  private root = document.createElement('div');
  private base = document.createElement('div');
  private knob = document.createElement('div');
  private stickId = -1; private ox = 0; private oy = 0;
  private shown = false;
  private zone = document.createElement('div');
  rotate = document.createElement('div');

  constructor(private input: Input, private onPause: () => void) {
    this.root.id = 'touch';
    this.zone.className = 'tzone';
    this.base.className = 'tbase'; this.knob.className = 'tknob'; this.base.appendChild(this.knob);
    this.root.append(this.zone, this.base);
    const mk = (cls: string, label: string, code: string) => {
      const b = document.createElement('div'); b.className = `tbtn ${cls}`; b.textContent = label;
      let id = -1;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); id = e.pointerId; b.setPointerCapture(id); b.classList.add('on'); this.input.setVirtual(code, true); });
      const up = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; b.classList.remove('on'); this.input.setVirtual(code, false); };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
      this.root.appendChild(b); return b;
    };
    mk('tjump', 'JUMP', 'Space'); mk('tspin', 'SPIN', 'KeyJ'); mk('troll', 'ROLL', 'KeyK');
    const p = document.createElement('div'); p.className = 'tpause'; p.textContent = 'II';
    p.addEventListener('pointerdown', (e) => { e.preventDefault(); this.onPause(); });
    this.root.appendChild(p);
    document.body.appendChild(this.root);

    this.rotate.id = 'rotate'; this.rotate.innerHTML = '<div><div style="font-size:64px">&#8635;</div>Rotate your phone to landscape<div class="dim" style="font-size:14px;margin-top:8px">Tip: Share &gt; Add to Home Screen for full-screen play</div></div>';
    document.body.appendChild(this.rotate);

    const z = this.zone;
    z.addEventListener('pointerdown', (e) => {
      if (this.stickId !== -1) return;
      e.preventDefault(); this.stickId = e.pointerId; z.setPointerCapture(e.pointerId);
      this.ox = e.clientX; this.oy = e.clientY;
      this.base.style.display = 'block'; this.base.style.left = `${this.ox}px`; this.base.style.top = `${this.oy}px`; this.knob.style.transform = 'translate(-50%,-50%)';
    });
    z.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.stickId) return;
      const R = 56; let dx = e.clientX - this.ox, dy = e.clientY - this.oy; const m = Math.hypot(dx, dy);
      if (m > R) { // drag the anchor so the thumb never leaves the stick
        this.ox += (dx / m) * (m - R); this.oy += (dy / m) * (m - R); dx = (dx / m) * R; dy = (dy / m) * R;
        this.base.style.left = `${this.ox}px`; this.base.style.top = `${this.oy}px`;
      }
      this.knob.style.transform = `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`;
      const dead = 0.12; let x = dx / R, y = -dy / R; const mm = Math.hypot(x, y);
      if (mm < dead) { x = 0; y = 0; } else { const k = (mm - dead) / (1 - dead) / mm; x *= k; y *= k; }
      this.input.touchX = x; this.input.touchY = y;
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== this.stickId) return;
      this.stickId = -1; this.input.touchX = 0; this.input.touchY = 0; this.base.style.display = 'none';
    };
    z.addEventListener('pointerup', end); z.addEventListener('pointercancel', end); z.addEventListener('lostpointercapture', end);

    // Kill every Safari gesture: scroll bounce, pinch zoom, double-tap zoom, long-press menus.
    const stop = (e: Event) => e.preventDefault();
    for (const ev of ['gesturestart', 'gesturechange', 'gestureend', 'contextmenu', 'dblclick']) document.addEventListener(ev, stop);
    document.addEventListener('touchmove', (e) => { if (!(e.target as HTMLElement).closest('#overlay')) e.preventDefault(); }, { passive: false });
    document.addEventListener('touchstart', (e) => { if (e.touches.length > 1 && !(e.target as HTMLElement).closest('#overlay')) e.preventDefault(); }, { passive: false });
    document.body.classList.add('touch');
  }

  /** Show the controls only while actually playing. */
  show(on: boolean) {
    if (on === this.shown) return; this.shown = on;
    this.root.style.display = on ? 'block' : 'none';
    if (!on) { this.stickId = -1; this.input.touchX = 0; this.input.touchY = 0; this.base.style.display = 'none'; for (const c of ['Space', 'KeyJ', 'KeyK']) this.input.setVirtual(c, false); }
  }
}
