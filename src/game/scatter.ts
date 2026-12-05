import * as THREE from 'three';
import { mat, flat, glow } from '../engine/materials';
import { Q } from '../engine/quality';

export interface Item { x: number; y: number; z: number; s?: number; sx?: number; sy?: number; sz?: number; ry?: number; c?: number }

/** Instanced scenery kits. Thousands of props for a handful of draw calls. */
export class Deco {
  rng: () => number;
  meshes: THREE.InstancedMesh[] = [];
  constructor(public scene: THREE.Scene, seed = 1) {
    let s = seed >>> 0;
    this.rng = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  }
  count(base: number) { return Math.max(0, Math.round(base * Q.detail)); }
  r(a: number, b: number) { return a + (b - a) * this.rng(); }
  pick<T>(arr: T[]) { return arr[Math.floor(this.rng() * arr.length)]; }
  /** Random point in an annulus around (cx, cz). */
  ring(r0: number, r1: number, cx = 0, cz = 0) {
    const a = this.rng() * Math.PI * 2, r = Math.sqrt(this.r(r0 * r0, r1 * r1));
    return { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r };
  }

  inst(geo: THREE.BufferGeometry, material: THREE.Material, items: Item[], o: { cast?: boolean } = {}) {
    if (!items.length) return null;
    const m = new THREE.InstancedMesh(geo, material, items.length);
    const d = new THREE.Object3D();
    const col = new THREE.Color();
    let hasCol = false;
    items.forEach((it, i) => {
      d.position.set(it.x, it.y, it.z);
      const s = it.s ?? 1;
      d.scale.set(it.sx ?? s, it.sy ?? s, it.sz ?? s);
      d.rotation.set(0, it.ry ?? 0, 0);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
      if (it.c !== undefined) { col.setHex(it.c); m.setColorAt(i, col); hasCol = true; }
    });
    m.instanceMatrix.needsUpdate = true;
    if (hasCol && m.instanceColor) m.instanceColor.needsUpdate = true;
    m.castShadow = o.cast ?? true; m.receiveShadow = true;
    this.scene.add(m); this.meshes.push(m);
    return m;
  }

  pines(items: Item[]) {
    const g = (geo: THREE.BufferGeometry, y: number) => geo.translate(0, y, 0);
    this.inst(g(new THREE.CylinderGeometry(0.25, 0.36, 1.5, 7), 0.75), mat('wood'), items);
    for (let i = 0; i < 4; i++) {
      const r = 2.1 - i * 0.45, h = 1.9;
      const y = 1.5 + i * 1.05 + h * 0.5;
      this.inst(g(new THREE.ConeGeometry(r, h, 9), y), mat('pine'), items);
      this.inst(g(new THREE.ConeGeometry(r * 0.74, h * 0.5, 9), y + h * 0.3), mat('snow'), items, { cast: false });
    }
  }
  rocks(items: Item[]) {
    this.inst(new THREE.IcosahedronGeometry(1, 0), flat(0x7a88a6), items);
    this.inst(new THREE.IcosahedronGeometry(1, 0).scale(0.8, 0.4, 0.8).translate(0, 0.6, 0), mat('snow'), items, { cast: false });
  }
  mounds(items: Item[]) { this.inst(new THREE.SphereGeometry(1, 12, 7), mat('snow'), items, { cast: false }); }
  crystals(items: Item[]) {
    const g = new THREE.OctahedronGeometry(1, 0).scale(0.55, 1.6, 0.55).translate(0, 1.4, 0);
    this.inst(g, glow(0xffffff), items, { cast: false });
  }
  gumdrops(items: Item[]) { this.inst(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), flat(0xffffff), items); }
  canes(items: Item[]) {
    this.inst(new THREE.CylinderGeometry(0.2, 0.2, 1, 7).translate(0, 0.5, 0), mat('candy'), items);
    this.inst(new THREE.TorusGeometry(0.4, 0.2, 6, 10, Math.PI).translate(0.4, 1, 0), mat('candy'), items);
  }
  lollipops(items: Item[]) {
    this.inst(new THREE.CylinderGeometry(0.07, 0.07, 1, 6).translate(0, 0.5, 0), flat(0xf4f4f4), items);
    this.inst(new THREE.CylinderGeometry(0.4, 0.4, 0.09, 14).rotateX(Math.PI / 2).translate(0, 1.2, 0), mat('mint'), items);
  }
  presents(items: Item[]) {
    this.inst(new THREE.BoxGeometry(1, 0.8, 1).translate(0, 0.4, 0), flat(0xffffff), items);
    this.inst(new THREE.BoxGeometry(1.06, 0.84, 0.16).translate(0, 0.4, 0), glow(0xffd23f), items, { cast: false });
    this.inst(new THREE.BoxGeometry(0.16, 0.84, 1.06).translate(0, 0.4, 0), glow(0xffd23f), items, { cast: false });
  }
  lamps(items: Item[]) {
    this.inst(new THREE.CylinderGeometry(0.06, 0.09, 3, 6).translate(0, 1.5, 0), mat('candy'), items);
    this.inst(new THREE.SphereGeometry(0.2, 8, 6).translate(0, 3.1, 0), glow(0xfff0a0), items, { cast: false });
  }
  bulbs(items: Item[], r = 0.11) { this.inst(new THREE.SphereGeometry(r, 6, 5), glow(0xffffff), items, { cast: false }); }
  houses(items: Item[]) {
    this.inst(new THREE.BoxGeometry(5, 3, 4).translate(0, 1.5, 0), mat('wood'), items);
    this.inst(new THREE.ConeGeometry(4, 2, 4).rotateY(Math.PI / 4).translate(0, 4, 0), mat('snow'), items);
    this.inst(new THREE.BoxGeometry(0.8, 1.6, 0.8).translate(1.4, 4.2, -0.8), mat('brick'), items);
    this.inst(new THREE.BoxGeometry(0.9, 0.9, 0.1).translate(-1.4, 1.8, 2.02), glow(0xffe08a), items, { cast: false });
    this.inst(new THREE.BoxGeometry(0.9, 0.9, 0.1).translate(1.4, 1.8, 2.02), glow(0xffe08a), items, { cast: false });
    this.inst(new THREE.BoxGeometry(0.9, 1.6, 0.1).translate(0, 0.8, 2.02), flat(0xb3202f), items);
  }
  snowmen(items: Item[]) {
    const sn = mat('snow');
    this.inst(new THREE.SphereGeometry(0.6, 12, 9).translate(0, 0.6, 0), sn, items);
    this.inst(new THREE.SphereGeometry(0.45, 12, 9).translate(0, 1.35, 0), sn, items);
    this.inst(new THREE.SphereGeometry(0.34, 12, 9).translate(0, 1.9, 0), sn, items);
    this.inst(new THREE.CylinderGeometry(0.26, 0.29, 0.5, 10).translate(0, 2.35, 0), flat(0x1b1b22), items);
    this.inst(new THREE.ConeGeometry(0.07, 0.4, 6).rotateX(Math.PI / 2).translate(0, 1.9, 0.45), flat(0xff7a1a), items, { cast: false });
    this.inst(new THREE.TorusGeometry(0.34, 0.09, 6, 12).rotateX(Math.PI / 2).translate(0, 1.62, 0), flat(0xffffff), items, { cast: false });
  }
  icicles(items: Item[]) { this.inst(new THREE.ConeGeometry(0.14, 1, 5).rotateX(Math.PI).translate(0, -0.5, 0), mat('shard'), items, { cast: false }); }
  clumps(items: Item[], texName = 'snow') { this.inst(new THREE.IcosahedronGeometry(1, 0), mat(texName), items, { cast: false }); }
  spikes(items: Item[]) { this.inst(new THREE.ConeGeometry(1, 1, 5).translate(0, 0.5, 0), mat('shard'), items); }
  shards(items: Item[]) { return this.inst(new THREE.OctahedronGeometry(1, 0).scale(0.5, 1.4, 0.5), mat('shard'), items, { cast: false }); }
  beams(items: Item[], texName = 'metal') { this.inst(new THREE.BoxGeometry(1, 1, 1), mat(texName), items); }
  pipes(items: Item[]) { this.inst(new THREE.CylinderGeometry(0.4, 0.4, 1, 8).rotateZ(Math.PI / 2), mat('metal'), items); }
  vpipes(items: Item[]) { this.inst(new THREE.CylinderGeometry(0.5, 0.5, 1, 8).translate(0, 0.5, 0), mat('metal'), items); }
  tanks(items: Item[]) {
    this.inst(new THREE.CylinderGeometry(1, 1, 1, 14).translate(0, 0.5, 0), mat('metal'), items);
    this.inst(new THREE.CylinderGeometry(1.03, 1.03, 0.06, 14).translate(0, 0.3, 0), mat('toy'), items, { cast: false });
    this.inst(new THREE.CylinderGeometry(1.03, 1.03, 0.06, 14).translate(0, 0.7, 0), mat('toy'), items, { cast: false });
  }
  gears(items: Item[]) {
    this.inst(new THREE.CylinderGeometry(1, 1, 0.25, 16).rotateX(Math.PI / 2), mat('toy'), items);
    this.inst(new THREE.CylinderGeometry(0.25, 0.25, 0.4, 8).rotateX(Math.PI / 2), mat('metal'), items);
  }
  crates(items: Item[]) { this.inst(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), mat('wood'), items); }
  fireflies(n: number, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, color = 0xfff0a0, size = 0.28, world?: { tickers: ((t: number) => void)[] }) {
    if (n <= 0) return;
    const pos = new Float32Array(n * 3), base = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      base[i * 3] = cx + (this.rng() - 0.5) * 2 * rx; base[i * 3 + 1] = cy + this.rng() * ry; base[i * 3 + 2] = cz + (this.rng() - 0.5) * 2 * rz;
    }
    pos.set(base);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const x = c.getContext('2d')!; const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color, size, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    pts.frustumCulled = false;
    this.scene.add(pts);
    world?.tickers.push((t) => {
      const a = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < n; i++) a.setXYZ(i, base[i * 3] + Math.sin(t * 0.6 + i) * 0.8, base[i * 3 + 1] + Math.sin(t * 0.9 + i * 1.7) * 0.6, base[i * 3 + 2] + Math.cos(t * 0.5 + i * 0.7) * 0.8);
      a.needsUpdate = true;
    });
  }
}
