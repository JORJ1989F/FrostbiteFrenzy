import * as THREE from 'three';
import { mat, flat, glow } from '../engine/materials';
import { labelTexture } from '../engine/textures';

const LIGHT_COLORS = [0xff3b3b, 0xffd23f, 0x3bff7a, 0x3bb4ff, 0xff6bf0];

export function tree(scene: THREE.Scene, x: number, y: number, z: number, s = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1, 0.5), mat('wood'));
  trunk.position.y = 0.5; g.add(trunk);
  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.8 - i * 0.4, 1.9, 7), mat('pine'));
    cone.position.y = 1.6 + i * 1.15; g.add(cone);
  }
  for (let i = 0; i < 9; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), glow(LIGHT_COLORS[i % 5]));
    const a = i * 2.4, h = 1.2 + (i % 3) * 1.1, r = 1.5 - (h - 1.2) * 0.3;
    b.position.set(Math.cos(a) * r * 0.75, h, Math.sin(a) * r * 0.75); g.add(b);
  }
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.3), glow(0xffd23f));
  star.position.y = 4.9; g.add(star);
  g.position.set(x, y, z); g.scale.setScalar(s);
  scene.add(g);
  return g;
}

export function cane(scene: THREE.Scene, x: number, y: number, z: number, h = 3, kind = 'candy') {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, h, 6), mat(kind));
  pole.position.y = h / 2; g.add(pole);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.22, 5, 8, Math.PI), mat(kind));
  hook.position.set(0.5, h, 0); g.add(hook);
  g.position.set(x, y, z); scene.add(g);
  return g;
}

export function present(scene: THREE.Scene, x: number, y: number, z: number, color = 0xd6203a, s = 1) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(1, 0.8, 1), flat(color));
  b.position.y = 0.4; g.add(b);
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.84, 0.18), flat(0xffd23f)); r1.position.y = 0.4; g.add(r1);
  const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.84, 1.04), flat(0xffd23f)); r2.position.y = 0.4; g.add(r2);
  g.position.set(x, y, z); g.scale.setScalar(s); scene.add(g);
  return g;
}

export function house(scene: THREE.Scene, x: number, y: number, z: number, rot = 0) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 4), mat('wood'));
  body.position.y = 1.5; g.add(body);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4, 2, 4), mat('snow'));
  roof.rotation.y = Math.PI / 4; roof.position.y = 4; g.add(roof);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.6, 0.1), flat(0xb3202f)); door.position.set(0, 0.8, 2.02); g.add(door);
  for (const wx of [-1.6, 1.6]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.1), glow(0xffe08a)); w.position.set(wx, 1.8, 2.02); g.add(w);
  }
  const ch = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.6, 0.8), mat('brick')); ch.position.set(1.4, 4.4, -0.8); g.add(ch);
  g.position.set(x, y, z); g.rotation.y = rot; scene.add(g);
  return g;
}

export function lamp(scene: THREE.Scene, x: number, y: number, z: number) {
  const g = new THREE.Group();
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3, 5), mat('candy')); p.position.y = 1.5; g.add(p);
  const l = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.35), glow(0xfff0a0)); l.position.y = 3.1; g.add(l);
  g.position.set(x, y, z); scene.add(g);
  return g;
}

export function sprite(text: string, color = '#ffffff', scale = 6) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture(text, color), transparent: true, depthWrite: false }));
  s.scale.set(scale, scale / 4, 1);
  return s;
}

export function lightString(scene: THREE.Scene, a: THREE.Vector3, b: THREE.Vector3, n = 10, sag = 0.8) {
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), glow(LIGHT_COLORS[i % 5]));
    m.position.lerpVectors(a, b, t); m.position.y -= Math.sin(t * Math.PI) * sag;
    scene.add(m);
  }
}

/** Large mountain/backdrop silhouettes so the void does not look empty. */
export function backdrop(scene: THREE.Scene, cx: number, cz: number, color: number, count = 14, spread = 90) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + 0.3;
    const d = spread + (i % 3) * 18;
    const h = 22 + ((i * 37) % 17);
    const m = new THREE.Mesh(new THREE.ConeGeometry(14 + (i % 4) * 4, h, 5), flat(color));
    m.position.set(cx + Math.cos(a) * d, h / 2 - 14, cz + Math.sin(a) * d);
    scene.add(m);
  }
}

import { patched } from '../engine/materials';
import { cloneTex } from '../engine/textures';
/** Huge tiled ground plane far below the playable area. */
export function ground(scene: THREE.Scene, y: number, cx = 0, cz = 0, texName = 'snow') {
  const t = cloneTex(texName); t.repeat.set(150, 150);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), patched(new THREE.MeshLambertMaterial({ map: t })));
  m.rotation.x = -Math.PI / 2; m.position.set(cx, y, cz); scene.add(m);
  return m;
}
