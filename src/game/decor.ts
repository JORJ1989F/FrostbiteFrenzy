import * as THREE from 'three';
import { mat, flat, glow } from '../engine/materials';
import { labelTexture } from '../engine/textures';

const LIGHT_COLORS = [0xff3b3b, 0xffd23f, 0x3bff7a, 0x3bb4ff, 0xff6bf0];

export function tree(scene: THREE.Scene, x: number, y: number, z: number, s = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 1.2, 8), mat('wood'));
  trunk.position.y = 0.6; g.add(trunk);
  for (let i = 0; i < 4; i++) {
    const r = 1.9 - i * 0.38, h = 1.7;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 12), mat('pine'));
    cone.position.y = 1.5 + i * 1.0; g.add(cone);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.78, h * 0.55, 12), mat('snow'));
    cap.position.y = 1.5 + i * 1.0 + h * 0.3; g.add(cap);
  }
  for (let i = 0; i < 16; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), glow(LIGHT_COLORS[i % 5]));
    const a = i * 2.4, hh = 1.2 + (i % 4) * 0.85, rr = 1.55 - (hh - 1.2) * 0.34;
    b.position.set(Math.cos(a) * rr * 0.8, hh, Math.sin(a) * rr * 0.8); g.add(b);
  }
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.34), glow(0xffd23f));
  star.position.y = 5.3; star.scale.y = 1.3; g.add(star);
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

/** Layered snowy mountains and a dark pine-forest ring so the horizon has depth. */
export function backdrop(scene: THREE.Scene, cx: number, cz: number, color: number, count = 14, spread = 90) {
  const rockMat = flat(color);
  for (let layer = 0; layer < 2; layer++) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + 0.3 + layer * 0.22;
      const d = spread + layer * 45 + (i % 3) * 14;
      const h = 26 + layer * 16 + ((i * 37) % 19);
      const rad = 16 + (i % 4) * 4 + layer * 6;
      const m = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 6), layer ? flat(new THREE.Color(color).multiplyScalar(0.75).getHex()) : rockMat);
      m.position.set(cx + Math.cos(a) * d, h / 2 - 14, cz + Math.sin(a) * d); scene.add(m);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.46, h * 0.4, 6), mat('snow'));
      cap.position.set(m.position.x, m.position.y + h * 0.31, m.position.z); scene.add(cap);
    }
  }
  const pine = flat(0x0f3a2c);
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2 + (i % 3) * 0.05, d = spread * 0.62 + (i % 5) * 6;
    const t = new THREE.Mesh(new THREE.ConeGeometry(3 + (i % 3), 10 + (i % 4) * 2, 7), pine);
    t.position.set(cx + Math.cos(a) * d, -9, cz + Math.sin(a) * d); scene.add(t);
  }
}


import { patched } from '../engine/materials';
import { cloneTex } from '../engine/textures';
/** Huge tiled ground plane far below the playable area. */
export function ground(scene: THREE.Scene, y: number, cx = 0, cz = 0, texName = 'snow') {
  const t = cloneTex(texName); t.repeat.set(150, 150);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), patched(new THREE.MeshLambertMaterial({ map: t })));
  m.rotation.x = -Math.PI / 2; m.position.set(cx, y, cz); m.name = 'ground'; scene.add(m);
  return m;
}

export function snowman(scene: THREE.Scene, x: number, y: number, z: number, s = 1, rot = 0) {
  const g = new THREE.Group();
  const sn = mat('snow');
  const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.6, 7, 5), sn); b1.position.y = 0.6;
  const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.45, 7, 5), sn); b2.position.y = 1.35;
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.34, 7, 5), sn); h.position.y = 1.9;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.35, 4), flat(0xff7a1a)); nose.rotation.x = Math.PI / 2; nose.position.set(0, 1.9, 0.42);
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.28, 0.45, 7), flat(0x1b1b22)); hat.position.y = 2.3;
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.09, 4, 7), mat('mint')); scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.62;
  g.add(b1, b2, h, nose, hat, scarf);
  g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.y = rot; scene.add(g);
  return g;
}
export function mound(scene: THREE.Scene, x: number, y: number, z: number, sx = 3, sy = 1, sz = 3) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 5), mat('snow'));
  m.scale.set(sx, sy, sz); m.position.set(x, y - sy * 0.35, z); scene.add(m); return m;
}
export function gumdrop(scene: THREE.Scene, x: number, y: number, z: number, color: number, s = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 7, 5, 0, Math.PI * 2, 0, Math.PI / 2), flat(color));
  m.scale.setScalar(s); m.position.set(x, y, z); scene.add(m); return m;
}
export function lollipop(scene: THREE.Scene, x: number, y: number, z: number, h = 4, kind = 'candy') {
  const g = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, h, 5), flat(0xf4f4f4)); stick.position.y = h / 2; g.add(stick);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.25, 10), mat(kind)); disc.rotation.x = Math.PI / 2; disc.position.y = h + 0.8; g.add(disc);
  g.position.set(x, y, z); scene.add(g); return g;
}
