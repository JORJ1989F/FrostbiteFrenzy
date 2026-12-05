import * as THREE from 'three';
import { World } from '../game/world';
import { Boss } from '../game/boss';
import { mat } from '../engine/materials';
import { backdrop, ground, tree, cane } from '../game/decor';

export function buildBoss(w: World) {
  w.setMeta({
    id: 'boss', name: 'The Frost Baron', music: 'boss', fog: 0x0d1b3f, fogNear: 30, fogFar: 110,
    skyTop: 0x050818, skyBot: 0x2a1a5a, aurora: [0xff3b6b, 0x3bb4ff], spawn: new THREE.Vector3(0, 0.3, 10), killY: -14, zones: [], boss: true, snow: 650,
  });
  w.plat(0, 0, 0, 28, 28, 'ice', { h: 2 });
  for (const [x, z] of [[-13, -13], [13, -13], [-13, 13], [13, 13]] as const) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 9, 6), mat('candy')); p.position.set(x, 4.5, z); w.scene.add(p);
  }
  w.crate(-8, 0, 8, 'orn'); w.crate(8, 0, 8, 'orn'); w.crate(0, 0, 2, 'shield');
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; tree(w.scene, Math.cos(a) * 26, -4, Math.sin(a) * 26, 1.6); }
  cane(w.scene, -16, 0, 0, 5); cane(w.scene, 16, 0, 0, 5);
  ground(w.scene, -12, 0, 0, 'ice');
  backdrop(w.scene, 0, 0, 0x1a2a6a, 14, 110);
  const ring = new THREE.Group();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; if (Math.sin(a) > 0.2) continue; const c = new THREE.Mesh(new THREE.OctahedronGeometry(1.1), mat('shard')); c.scale.y = 2; c.position.set(Math.cos(a) * 20, 3 + (i % 2) * 2, Math.sin(a) * 20); ring.add(c); }
  w.scene.add(ring); w.spinner(ring, 'y', 0.25);
  w.boss = new Boss(w);
}
