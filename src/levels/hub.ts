import * as THREE from 'three';
import { World } from '../game/world';
import { mat, glow } from '../engine/materials';
import { tree, cane, present, house, lamp, sprite, lightString, backdrop } from '../game/decor';

export interface HubStatus { [id: string]: { done: boolean; pct: number; star: boolean } }

export function buildHub(w: World, st: HubStatus) {
  w.setMeta({
    id: 'hub', name: 'North Pole Plaza', music: 'hub', fog: 0x1a2a66, fogNear: 40, fogFar: 150,
    skyTop: 0x0b1030, skyBot: 0x3a5aa8, aurora: [0x3bff9a, 0x8a5bff], spawn: new THREE.Vector3(0, 0.3, 14), killY: -14, zones: [],
  });
  w.plat(0, 0, 0, 46, 46, 'snow', { h: 2 });
  w.plat(0, 0.7, -6, 7, 7, 'mint', { h: 0.7 });
  // decor
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    tree(w.scene, Math.cos(a) * 21, 0, Math.sin(a) * 21, 1.2);
  }
  house(w.scene, -16, 0, 12, 0.5); house(w.scene, 16, 0, 12, -0.5); house(w.scene, -19, 0, -3, 1.2); house(w.scene, 19, 0, -3, -1.2);
  for (const [x, z] of [[-8, 8], [8, 8], [-8, -2], [8, -2]] as const) lamp(w.scene, x, 0, z);
  lightString(w.scene, new THREE.Vector3(-8, 3, 8), new THREE.Vector3(8, 3, 8), 14, 1.2);
  lightString(w.scene, new THREE.Vector3(-8, 3, -2), new THREE.Vector3(8, 3, -2), 14, 1.2);
  for (const [x, z] of [[-10, 4], [10, 5], [-16, -8], [16, -8], [-9, 17], [9, 17]] as const) cane(w.scene, x, 0, z, 2.4 + (x % 2));
  [[-11, 3, 0xd6203a], [-10, 3.5, 0x1fae5a], [11, 3, 0x2a58c8], [-17, -8, 0xd6203a], [17, -9, 0xffd23f]].forEach(([x, z, c], i) => present(w.scene, x as number, 0, z as number, c as number, 1 + (i % 2) * 0.4));
  const sign = sprite('NORTH POLE PLAZA', '#ffd23f', 12); sign.position.set(0, 11, -22); w.scene.add(sign);
  backdrop(w.scene, 0, 0, 0x2a3f8a, 14, 100);

  // portals
  const defs = [
    { id: 'candy', name: 'Candy Cane Canyon', x: -12, z: -13 },
    { id: 'chimney', name: 'Chimney Chase', x: 0, z: -17 },
    { id: 'factory', name: 'Toy Factory Frenzy', x: 12, z: -13 },
    { id: 'boss', name: 'The Frost Baron', x: 0, z: -6, y: 1.4 },
  ];
  const cleared = ['candy', 'chimney', 'factory'].every((k) => st[k]?.done);
  for (const d of defs) {
    const locked = d.id === 'boss' && !cleared;
    const y = d.y ?? 0;
    const g = new THREE.Group();
    const col = locked ? 0x6a7a9a : d.id === 'boss' ? 0xff4060 : 0x9fffd0;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.25, 5, 12), glow(col)); ring.name = 'ring'; ring.position.y = 2; g.add(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.6, 12), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: locked ? 0.25 : 0.5, side: THREE.DoubleSide, depthWrite: false })); disc.position.y = 2; g.add(disc);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 0.4, 8), mat('candy')); base.position.y = 0.2; g.add(base);
    const s = st[d.id];
    const text = locked ? `${d.name} (LOCKED)` : d.name;
    const lab = sprite(text, locked ? '#9aa8c8' : '#ffffff', 8); lab.position.y = 4.9; g.add(lab);
    const sub = d.id === 'boss' ? (locked ? 'Clear all 3 levels' : s?.done ? 'DEFEATED ★' : 'FINAL BOSS') : s?.done ? `${s.pct}%${s.star ? ' ★' : ''}` : 'New';
    const l2 = sprite(sub, s?.done ? '#7dff9a' : '#ffd23f', 6); l2.position.y = 4.1; g.add(l2);
    g.position.set(d.x, y, d.z); w.scene.add(g);
    w.portals.push({ id: d.id, pos: new THREE.Vector3(d.x, y, d.z), mesh: g, label: lab, locked });
  }
}
