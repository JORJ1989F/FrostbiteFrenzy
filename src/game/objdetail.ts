import * as THREE from 'three';
import { patched } from '../engine/materials';
import { Q } from '../engine/quality';
import type { Kind } from './types';

/** Collects small coloured primitives and merges them into ONE mesh (one draw call per object). */
export class Builder {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = [];
  count = 0;
  private static mat: THREE.Material | null = null;
  private add(g: THREE.BufferGeometry, x: number, y: number, z: number, color: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const ng = g.index ? g.toNonIndexed() : g;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    ng.applyMatrix4(m);
    const p = ng.attributes.position.array, n = ng.attributes.normal.array;
    const c = new THREE.Color(color);
    for (let i = 0; i < p.length; i++) { this.pos.push(p[i]); this.nor.push(n[i]); }
    for (let i = 0; i < p.length / 3; i++) this.col.push(c.r, c.g, c.b);
    this.count++;
    if (ng !== g) g.dispose();
    ng.dispose();
  }
  box(w: number, h: number, d: number, x: number, y: number, z: number, c: number, ry = 0, rz = 0, rx = 0) { this.add(new THREE.BoxGeometry(w, h, d), x, y, z, c, rx, ry, rz); }
  cyl(r0: number, r1: number, h: number, x: number, y: number, z: number, c: number, seg = 6, rx = 0, rz = 0) { this.add(new THREE.CylinderGeometry(r0, r1, h, seg), x, y, z, c, rx, 0, rz); }
  cone(r: number, h: number, x: number, y: number, z: number, c: number, seg = 5, rx = 0, rz = 0) { this.add(new THREE.ConeGeometry(r, h, seg), x, y, z, c, rx, 0, rz); }
  sph(r: number, x: number, y: number, z: number, c: number, sy = 1, seg = 6) { this.add(new THREE.SphereGeometry(r, seg, Math.max(3, seg - 2)), x, y, z, c, 0, 0, 0, 1, sy, 1); }
  tor(r: number, t: number, x: number, y: number, z: number, c: number, rx = Math.PI / 2, seg = 12) { this.add(new THREE.TorusGeometry(r, t, 5, seg), x, y, z, c, rx, 0, 0); }
  oct(r: number, x: number, y: number, z: number, c: number) { this.add(new THREE.OctahedronGeometry(r), x, y, z, c); }
  build(force = false): THREE.Mesh | null {
    if (!this.count || (!force && Q.detail < 0.3)) return null;
    const g = new THREE.BufferGeometry();
    // hand-made wobble: tiny deterministic offset per unique vertex position so seams stay closed
    const p = this.pos.slice();
    for (let i = 0; i < p.length; i += 3) {
      const k = Math.round(p[i] * 40) * 73856093 ^ Math.round(p[i + 1] * 40) * 19349663 ^ Math.round(p[i + 2] * 40) * 83492791;
      const h = (n: number) => (((Math.imul(k ^ n, 2654435761) >>> 0) % 1000) / 1000 - 0.5) * 0.014;
      p[i] += h(1); p[i + 1] += h(2); p[i + 2] += h(3);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (!Builder.mat) Builder.mat = patched(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    const m = new THREE.Mesh(g, Builder.mat);
    m.name = 'detail';
    return m;
  }
}

const D = () => Math.max(0.12, Q.detail);
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/** Walk the four top edges of a w x d slab, calling f(x, z, along, side) every `step` units (local coords). */
function edges(w: number, d: number, step: number, f: (x: number, z: number, a: number, side: number) => void) {
  const nx = Math.max(1, Math.round(w / step)), nz = Math.max(1, Math.round(d / step));
  for (let i = 0; i <= nx; i++) { const x = -w / 2 + (i / nx) * w; f(x, d / 2, 0, 0); f(x, -d / 2, 0, 1); }
  for (let i = 1; i < nz; i++) { const z = -d / 2 + (i / nz) * d; f(w / 2, z, 1, 2); f(-w / 2, z, 1, 3); }
}

/** Rich per-kind trim for a platform. Local space, origin at slab centre. */
export function platformTrim(kind: Kind, w: number, h: number, d: number): THREE.Mesh | null {
  const b = new Builder(); const top = h / 2; const k = D();
  seed = Math.floor(w * 131 + d * 71 + h * 13) + 3;
  const step = 0.9 / Math.min(2, k + 0.3);
  const big = w * d > 6;
  switch (kind) {
    case 'snow': case 'roof': {
      edges(w, d, step * 1.4, (x, z, a) => { const s = 0.12 + rnd() * 0.16; b.sph(s, x, top + 0.02, z, rnd() < 0.5 ? 0xffffff : 0xe6f2ff, 0.6); });
      for (let i = 0; i < Math.min(40, w * d * 0.2 * k); i++) b.sph(0.05 + rnd() * 0.07, (rnd() - 0.5) * w, top + 0.05, (rnd() - 0.5) * d, 0xffffff, 0.5);
      if (kind === 'roof') { // shingle ridges and chimney bricks
        for (let i = 0; i < Math.min(18, d / 0.6); i++) b.box(w * 0.96, 0.06, 0.08, 0, top + 0.03, -d / 2 + (i + 0.5) * (d / Math.min(18, d / 0.6)), 0xb8c4d8);
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.sph(0.18, sx * (w / 2), -top * 0.2, sz * (d / 2), 0xdbe9f8, 0.8);
      break;
    }
    case 'ice': {
      edges(w, d, step * 1.2, (x, z) => { if (rnd() < 0.6) b.cone(0.05 + rnd() * 0.07, 0.25 + rnd() * 0.5, x, top + 0.15, z, rnd() < 0.5 ? 0xcfefff : 0x9fd8ff, 4); });
      for (let i = 0; i < Math.min(20, w * d * 0.15 * k); i++) b.box(0.04, 0.02, 0.5 + rnd() * 1.2, (rnd() - 0.5) * (w - 1), top + 0.01, (rnd() - 0.5) * (d - 1), 0x7fbfe8, rnd() * 3);
      for (let i = 0; i < Math.min(14, w * d * 0.1 * k); i++) b.oct(0.05 + rnd() * 0.05, (rnd() - 0.5) * w, top + 0.08, (rnd() - 0.5) * d, 0xffffff);
      break;
    }
    case 'candy': case 'mint': {
      const cols = kind === 'candy' ? [0xff3b5c, 0xffffff] : [0x39d98a, 0xffffff];
      let i = 0;
      edges(w, d, 0.55, (x, z, a) => { b.box(a ? 0.14 : 0.3, 0.14, a ? 0.3 : 0.14, x, top + 0.05, z, cols[i++ % 2]); });
      for (let n = 0; n < Math.min(60, w * d * 0.35 * k); n++) b.box(0.07, 0.04, 0.16, (rnd() - 0.5) * (w - 0.5), top + 0.03, (rnd() - 0.5) * (d - 0.5), [0xff9ab8, 0xffe08a, 0x9ac8ff, 0xc89aff][n % 4], rnd() * 6);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.sph(0.26, sx * (w / 2 - 0.1), top + 0.1, sz * (d / 2 - 0.1), cols[0], 1, 7);
      for (let n = 0; n < Math.min(8, w / 0.8); n++) b.sph(0.13, -w / 2 + 0.4 + n * 0.8, -top + 0.05, d / 2 + 0.05, 0xffe08a, 1.2, 5);
      break;
    }
    case 'wood': {
      for (let i = 1; i < Math.min(14, d / 0.6); i++) b.box(w * 0.98, 0.03, 0.04, 0, top + 0.015, -d / 2 + i * (d / Math.min(14, d / 0.6)), 0x4a2c14);
      edges(w, d, 1.3, (x, z) => b.cyl(0.05, 0.05, 0.05, x, top + 0.03, z, 0x2a2a30, 5));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(0.22, h + 0.2, 0.22, sx * (w / 2 - 0.1), 0, sz * (d / 2 - 0.1), 0x5a3418);
      for (const sz of [-1, 1]) b.box(w, 0.14, 0.1, 0, -top - 0.06, sz * (d / 2), 0x4a2c14);
      for (let i = 0; i < Math.min(12, w * d * 0.25); i++) b.box(0.18 + rnd() * 0.2, 0.02, 0.03, (rnd() - 0.5) * w, top + 0.02, (rnd() - 0.5) * d, 0x6a4524, rnd() * 6);
      break;
    }
    case 'metal': case 'conv': {
      let i = 0;
      edges(w, d, 0.5, (x, z, a) => { b.box(a ? 0.12 : 0.26, 0.05, a ? 0.26 : 0.12, x, top + 0.03, z, i++ % 2 ? 0x15151a : 0xffc61a); });
      edges(w, d, 1.0, (x, z) => b.cyl(0.07, 0.07, 0.05, x * 0.94, top + 0.06, z * 0.94, 0xb4bccb, 6));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(0.3, h + 0.1, 0.3, sx * (w / 2 - 0.1), 0, sz * (d / 2 - 0.1), 0x4a5568);
      if (big) for (let n = 0; n < Math.min(5, w / 2); n++) b.cyl(0.08, 0.08, d * 0.95, -w / 2 + (n + 0.5) * (w / Math.min(5, w / 2)), -top - 0.12, 0, 0x6a7a96, 6, Math.PI / 2);
      for (let n = 0; n < Math.min(6, w * d * 0.05 * k); n++) b.box(0.4, 0.03, 0.4, (rnd() - 0.5) * (w - 1), top + 0.02, (rnd() - 0.5) * (d - 1), 0x3a4558);
      break;
    }
    case 'brick': {
      let i = 0;
      edges(w, d, 0.6, (x, z, a) => b.box(a ? 0.34 : 0.5, 0.14, a ? 0.5 : 0.34, x, top + 0.05, z, i++ % 3 ? 0x8a3d2a : 0xa44b32));
      for (let n = 0; n < Math.min(20, w * d * 0.15 * k); n++) b.box(0.4, 0.03, 0.2, (rnd() - 0.5) * w, top + 0.02, (rnd() - 0.5) * d, 0x6a2c1c, rnd() * 6);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(0.4, 0.2, 0.4, sx * (w / 2 - 0.1), top + 0.1, sz * (d / 2 - 0.1), 0xc4c4c4);
      break;
    }
    case 'ginger': {
      let i = 0;
      edges(w, d, 0.5, (x, z) => b.sph(0.1, x, top + 0.03, z, 0xfff4e8, 0.7));
      for (let n = 0; n < Math.min(30, w * d * 0.3 * k); n++) b.sph(0.1, (rnd() - 0.5) * (w - 0.5), top + 0.05, (rnd() - 0.5) * (d - 0.5), [0xff3b5c, 0x39d98a, 0xffd23f, 0x3bb4ff][i++ % 4], 0.7, 5);
      for (let n = 0; n < Math.min(8, d / 0.7); n++) b.box(w * 0.9, 0.03, 0.05, 0, -top * 0.2, -d / 2 + 0.3 + n * 0.7, 0xfff4e8);
      break;
    }
  }
  return b.build();
}

export function crateTrim(type: string, size: number): THREE.Mesh | null {
  const b = new Builder(); const s = size / 2 + 0.02;
  const metal = 0xb4bccb, dark = 0x3a3a44;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    b.box(0.22, 0.22, 0.22, sx * s, sy * s, sz * s, metal);
    b.cyl(0.04, 0.04, 0.05, sx * s * 1.1, sy * s * 1.1, sz * s * 1.1, dark, 5);
  }
  for (const sy of [-1, 1]) for (const sz of [-1, 1]) b.box(size, 0.09, 0.09, 0, sy * s, sz * s, metal);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(0.09, size, 0.09, sx * s, 0, sz * s, metal);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) b.box(0.09, 0.09, size, sx * s, sy * s, 0, metal);
  for (const side of [-1, 1]) { for (let i = 0; i < 4; i++) { b.box(0.03, 0.03, 0.02, side * s, -0.4 + i * 0.27, 0.5, dark); b.box(0.02, 0.03, 0.03, 0.5, -0.4 + i * 0.27, side * s, dark); } }
  if (type === 'boom') { for (let i = 0; i < 3; i++) b.cyl(0.07, 0.07, 0.4, -0.2 + i * 0.2, size / 2 + 0.2, 0, 0xd6203a, 6); b.cyl(0.015, 0.015, 0.3, 0, size / 2 + 0.5, 0, 0x222222, 4); b.sph(0.05, 0, size / 2 + 0.68, 0, 0xffaa22, 1, 5); }
  else if (type === 'orn') { for (const [x, z, c] of [[-0.3, -0.3, 0xff3b5c], [0.3, 0.3, 0xffd23f], [0.3, -0.3, 0x3bb4ff], [-0.3, 0.3, 0x3bff7a]] as const) { b.sph(0.12, x, size / 2 + 0.12, z, c, 1, 7); b.cyl(0.04, 0.04, 0.06, x, size / 2 + 0.26, z, 0xffd23f, 5); } }
  else if (type === 'shield') { b.cone(0.3, 0.3, 0, size / 2 + 0.2, 0, 0x39b8ff, 6); b.tor(0.28, 0.04, 0, size / 2 + 0.05, 0, 0xffffff); }
  else if (type === 'life') { b.sph(0.15, -0.13, size / 2 + 0.15, 0, 0xff3b5c, 1, 7); b.sph(0.15, 0.13, size / 2 + 0.15, 0, 0xff3b5c, 1, 7); b.cone(0.28, 0.3, 0, size / 2 + 0.05, 0, 0xff3b5c, 4, Math.PI, 0); }
  else if (type === 'check') { b.cyl(0.04, 0.04, 0.5, 0, size / 2 + 0.25, 0, 0xffd23f, 5); b.sph(0.1, 0, size / 2 + 0.52, 0, 0xffd23f, 1, 6); }
  return b.build();
}

export function springTrim(): THREE.Mesh | null {
  const b = new Builder();
  for (let i = 0; i < 6; i++) b.tor(0.26, 0.035, 0, 0.26 + i * 0.07, 0, 0xe8edf8);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; b.cyl(0.04, 0.04, 0.06, Math.cos(a) * 0.62, 0.27, Math.sin(a) * 0.62, 0xffd23f, 5); b.box(0.14, 0.06, 0.04, Math.cos(a) * 0.55, 0.7, Math.sin(a) * 0.55, i % 2 ? 0xffffff : 0xff3b5c, -a); }
  b.tor(0.72, 0.05, 0, 0.27, 0, 0xffd23f);
  return b.build();
}

export function goalTrim(): THREE.Mesh | null {
  const b = new Builder();
  for (const sx of [-2.2, 2.2]) {
    for (let i = 0; i < 10; i++) b.cyl(0.33, 0.33, 0.25, sx, 0.25 + i * 0.5, 0, i % 2 ? 0xffffff : 0xff3b5c, 6);
    b.sph(0.45, sx, 5.1, 0, 0xffd23f, 1, 8); b.cyl(0.5, 0.55, 0.3, sx, 0.1, 0, 0x5a5a68, 7);
    for (let i = 0; i < 5; i++) b.sph(0.12, sx + (i % 2 ? 0.3 : -0.3), 0.5 + i * 0.9, 0.25, [0xff3b5c, 0xffd23f, 0x3bff7a, 0x3bb4ff, 0xff6bf0][i], 1, 5);
  }
  for (let i = 0; i < 14; i++) { const x = -2.4 + i * 0.37; b.box(0.3, 0.3, 0.1, x, 4.7 - Math.abs(Math.sin(i * 0.45)) * 0.1, 0.35, i % 2 ? 0xffffff : 0xd6203a); b.sph(0.1, x, 4.5, 0.4, [0xff3b5c, 0xffd23f, 0x3bff7a, 0x3bb4ff][i % 4], 1, 5); }
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; b.oct(0.08, Math.cos(a) * 0.9, 6 + Math.sin(a) * 0.9, 0.1, 0xffe680); }
  return b.build();
}

export function boulderTrim(r: number): THREE.Mesh | null {
  seed = 99; const b = new Builder();
  for (let i = 0; i < 70 * Math.min(2, D() + 0.4); i++) {
    const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, q = Math.sqrt(1 - u * u);
    const x = q * Math.cos(a) * r, y = u * r, z = q * Math.sin(a) * r;
    b.cone(0.18 + rnd() * 0.3, 0.6 + rnd() * 0.9, x * 1.02, y * 1.02, z * 1.02, rnd() < 0.5 ? 0xe8f4ff : 0xbfd8f2, 5, 0, 0);
  }
  for (let i = 0; i < 24; i++) { const u = rnd() * 2 - 1, a = rnd() * 6.28, q = Math.sqrt(1 - u * u); b.sph(0.2 + rnd() * 0.3, q * Math.cos(a) * r * 0.99, u * r * 0.99, q * Math.sin(a) * r * 0.99, 0x6a5a4a, 0.8, 5); }
  return b.build();
}

export function hazardTrim(kind: string, w: number, h: number, d: number): THREE.Mesh | null {
  seed = Math.floor(w * 17 + d * 7) + 5; const b = new Builder();
  if (kind === 'fire') {
    for (let i = 0; i < 5; i++) b.cyl(0.14, 0.14, Math.max(w, d) * 0.9, 0, 0.1 + (i % 2) * 0.12, 0, 0x3a2418, 6, Math.PI / 2, i * 0.6);
    for (let i = 0; i < 14; i++) b.oct(0.04 + rnd() * 0.05, (rnd() - 0.5) * w, 0.3 + rnd() * h, (rnd() - 0.5) * d, rnd() < 0.5 ? 0xffd23f : 0xff7a1a);
    for (let i = 0; i < 8; i++) b.sph(0.18 + rnd() * 0.12, (rnd() - 0.5) * w * 1.2, 0.05, (rnd() - 0.5) * d * 1.2, 0x2a2a30, 0.6, 5);
  } else if (kind === 'spike') {
    b.box(w + 0.3, 0.12, 0.8, 0, 0.02, 0, 0x6a7a96);
    const n = Math.max(2, Math.floor(w / 0.4));
    for (let i = 0; i < n; i++) b.cone(0.1, h * (0.3 + rnd() * 0.25), -w / 2 + (i + 0.5) * (w / n), h * 0.18, (rnd() - 0.5) * 0.5, 0xdff4ff, 4);
    for (let i = 0; i < n / 2; i++) b.cyl(0.04, 0.04, 0.05, -w / 2 + i * (w / (n / 2)), 0.1, 0.35, 0xc0c8d8, 5);
  } else {
    for (let i = 0; i < 6; i++) b.cyl(0.1, 0.1, 0.04, (i % 3 - 1) * w * 0.35, h / 2 + 0.03, (i < 3 ? -1 : 1) * d * 0.3, 0xffd23f, 6);
    let i = 0; for (let x = -w / 2 + 0.25; x < w / 2; x += 0.5) b.box(0.25, 0.05, d + 0.05, x, -h / 2 + 0.2, 0, i++ % 2 ? 0x15151a : 0xffc61a);
  }
  return b.build();
}
