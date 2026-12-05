import * as THREE from 'three';

function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d')!; const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function sparkTexture() { // four-point sparkle with soft core
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!; const cx = 32;
  const gr = g.createRadialGradient(cx, cx, 0, cx, cx, 14); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(255,255,255,.95)';
  g.beginPath(); g.moveTo(cx, 2); g.lineTo(cx + 4, cx - 4); g.lineTo(62, cx); g.lineTo(cx + 4, cx + 4); g.lineTo(cx, 62); g.lineTo(cx - 4, cx + 4); g.lineTo(2, cx); g.lineTo(cx - 4, cx - 4); g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function flakeTexture() { // six-arm snowflake
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!; g.translate(32, 32); g.strokeStyle = '#fff'; g.lineCap = 'round';
  for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * Math.PI / 3); g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -26); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(0, -14); g.lineTo(-7, -21); g.moveTo(0, -14); g.lineTo(7, -21); g.stroke(); g.restore(); }
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 9); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(-32, -32, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export class Particles {
  private n = 700;
  private pos = new Float32Array(this.n * 3);
  private col = new Float32Array(this.n * 3);
  private vel = new Float32Array(this.n * 3);
  private life = new Float32Array(this.n);
  private next = 0;
  points: THREE.Points;
  private snow: THREE.Points;
  private snowBase: Float32Array;
  private readonly S = 2600;
  private snowN = 400;
  setSnow(n: number) { this.snowN = Math.min(this.S, n); this.snow.geometry.setDrawRange(0, this.snowN); }

  constructor(scene: THREE.Scene) {
    for (let i = 0; i < this.n; i++) this.pos[i * 3 + 1] = -9999;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.62, sizeAttenuation: true, vertexColors: true, map: sparkTexture(), transparent: true, depthWrite: false, alphaTest: 0.02 }));
    this.points.frustumCulled = false;
    scene.add(this.points);

    this.snowBase = new Float32Array(this.S * 3);
    for (let i = 0; i < this.S; i++) {
      this.snowBase[i * 3] = Math.random() * 60 - 30;
      this.snowBase[i * 3 + 1] = Math.random() * 30;
      this.snowBase[i * 3 + 2] = Math.random() * 60 - 30;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.S * 3), 3));
    this.snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.34, sizeAttenuation: true, map: flakeTexture(), transparent: true, depthWrite: false, opacity: 0.92, alphaTest: 0.02 }));
    this.snow.frustumCulled = false;
    scene.add(this.snow);
  }

  burst(p: THREE.Vector3, color: number, count = 10, speed = 5, up = 3) {
    const c = new THREE.Color(color);
    for (let k = 0; k < count; k++) {
      const i = this.next; this.next = (this.next + 1) % this.n;
      this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
      const a = Math.random() * Math.PI * 2, s = Math.random() * speed;
      this.vel[i * 3] = Math.cos(a) * s; this.vel[i * 3 + 1] = Math.random() * speed * 0.6 + up; this.vel[i * 3 + 2] = Math.sin(a) * s;
      this.col[i * 3] = c.r; this.col[i * 3 + 1] = c.g; this.col[i * 3 + 2] = c.b;
      this.life[i] = 0.5 + Math.random() * 0.6;
    }
  }

  /** one particle with an explicit velocity (wind streaks, steam, dust) */
  puff(x: number, y: number, z: number, vx: number, vy: number, vz: number, color = 0xffffff, life = 0.8) {
    const i = this.next; this.next = (this.next + 1) % this.n;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    const c = new THREE.Color(color); this.col[i * 3] = c.r; this.col[i * 3 + 1] = c.g; this.col[i * 3 + 2] = c.b;
    this.life[i] = life;
  }

  update(dt: number, cam: THREE.Vector3, t: number) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) { this.pos[i * 3 + 1] = -9999; continue; }
      this.life[i] -= dt;
      this.vel[i * 3 + 1] -= 14 * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
    }
    (this.points.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.points.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;

    const sp = this.snow.geometry.attributes.position as THREE.BufferAttribute;
    const wrap = (v: number, c: number, size: number) => c + ((((v - c + size / 2) % size) + size) % size) - size / 2;
    for (let i = 0; i < this.snowN; i++) {
      const bx = this.snowBase[i * 3] + Math.sin(t * 0.6 + i) * 0.8;
      const by = this.snowBase[i * 3 + 1] - t * (1.6 + (i % 5) * 0.3);
      const bz = this.snowBase[i * 3 + 2];
      sp.setXYZ(i, wrap(bx, cam.x, 60), wrap(by, cam.y + 8, 30), wrap(bz, cam.z, 60));
    }
    sp.needsUpdate = true;
  }
}
