import * as THREE from 'three';
import { World } from '../game/world';
import { mat, glow, flat } from '../engine/materials';
import { tree, cane, present, house, lamp, sprite, lightString, backdrop, snowman, mound, ground } from '../game/decor';
import { IS_TOUCH as T } from '../engine/touch';

export const hubFlags = { unlockAll: false };
export interface HubStatus { [id: string]: { done: boolean; pct: number; star: boolean; best?: number } }

export function buildHub(w: World, st: HubStatus) {
  w.setMeta({
    id: 'hub', name: 'North Pole Plaza', music: 'hub', fog: 0x1a2a66, fogNear: 40, fogFar: 150,
    skyTop: 0x0b1030, skyBot: 0x3a5aa8, aurora: [0x3bff9a, 0x8a5bff], spawn: new THREE.Vector3(0, 0.3, 14), killY: -14, zones: [], snow: 500,
  });
  w.plat(0, 0, 0, 46, 46, 'snow', { h: 2 });
  w.plat(0, 0.7, -6, 7, 7, 'mint', { h: 0.7 });
  // decor
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    if (Math.sin(a) > 0.35) continue;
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
  ground(w.scene, -10, 0, 0, 'snowside');
  // snow mounds, snowman crowd, central ornament, big tree
  for (const [x, z, s] of [[-20, 16, 3], [20, 17, 2.6], [-21, -14, 3.4], [22, -12, 3], [-6, 21, 2.4], [7, 21, 2.2]] as const) mound(w.scene, x, 0, z, s, s * 0.35, s);
  for (const [x, z, r] of [[-14, 15, 0.6], [14, 16, -0.6], [-18, 6, 1.2], [18, 6, -1.2], [-9, -17, 0.3], [9, -17, -0.3]] as const) snowman(w.scene, x, 0, z, 1 + (Math.abs(x) % 3) * 0.12, r);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.2, 0.8, 8), mat('candy')); base.position.set(0, 0.4, 5); w.scene.add(base);
  const orn = new THREE.Mesh(new THREE.OctahedronGeometry(0.9), glow(0xffd23f)); orn.position.set(0, 2.4, 5); w.scene.add(orn); w.spinner(orn, 'y', 1.6);
  tree(w.scene, -30, 0, -26, 3.2); tree(w.scene, 30, 0, -26, 3.2);
  // cozy hearth with stockings that fill as you clear levels
  {
    const hx = -15, hz = 4.5;
    const stone = mat('brick'); const hb = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.6, 1.2), stone); hb.position.set(hx, 1.3, hz); hb.rotation.y = 0.5; w.scene.add(hb);
    const hole = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.3, 0.3), glow(0xff8a2a)); hole.position.set(hx + 0.3, 0.9, hz + 0.5); hole.rotation.y = 0.5; w.scene.add(hole);
    for (let i = 0; i < 3; i++) { const fl = new THREE.Mesh(new THREE.ConeGeometry(0.28 - i * 0.04, 0.8 - i * 0.12, 6), glow(i ? 0xffd23f : 0xff6a1a)); fl.position.set(hx + 0.2 + (i - 1) * 0.25, 1.0, hz + 0.65); w.scene.add(fl); w.spinner(fl, 'y', 2 + i); }
    w.emitter(hx + 0.3, 1.5, hz + 0.6, 0xffa040, 6);
    const glowL = new THREE.PointLight(0xff9040, 14, 16, 1.6); glowL.position.set(hx + 1.5, 1.6, hz + 2); w.scene.add(glowL);
    ['candy', 'chimney', 'factory'].forEach((id, i) => {
      const done = st[id]?.done; const sx = hx - 1 + i * 1.0, sz = hz - 0.3 + i * 0.5;
      const sock = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.7, 0.2), flat([0xd6203a, 0x1fae5a, 0x2a58c8][i])); sock.position.set(sx + 0.5, 2.2, sz + 0.7); sock.rotation.y = 0.5; w.scene.add(sock);
      const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.26), flat(0xffffff)); cuff.position.set(sx + 0.5, 2.62, sz + 0.7); cuff.rotation.y = 0.5; w.scene.add(cuff);
      if (done) { const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), glow(0xffd23f)); star.position.set(sx + 0.5, 2.85, sz + 0.7); w.scene.add(star); w.spinner(star, 'y', 2); }
    });
    const hs = sprite('HEARTH', '#ffd9a0', 4); hs.position.set(hx, 4, hz); w.scene.add(hs);
  }
  // tutorial signs
  const s1 = sprite(T ? 'JUMP (tap twice = DOUBLE JUMP)' : 'SPACE: JUMP (x2 = DOUBLE JUMP)', '#ffffff', 7); s1.position.set(-6.5, 3.4, 9); w.scene.add(s1);
  const s2 = sprite(T ? 'SPIN  ROLL  AIR ROLL = POUND' : 'J: SPIN  K: ROLL  AIR ROLL: POUND', '#ffffff', 7); s2.position.set(6.5, 3.4, 9); w.scene.add(s2);

  // portals
  const defs = [
    { id: 'candy', name: 'Candy Cane Canyon', x: -12, z: -13 },
    { id: 'chimney', name: 'Chimney Chase', x: 0, z: -17 },
    { id: 'factory', name: 'Toy Factory Frenzy', x: 12, z: -13 },
    { id: 'boss', name: 'The Frost Baron', x: 0, z: -6, y: 1.4 },
  ];
  const cleared = hubFlags.unlockAll || ['candy', 'chimney', 'factory'].every((k) => st[k]?.done);
  for (const d of defs) {
    const locked = d.id === 'boss' && !cleared;
    const y = d.y ?? 0;
    const g = new THREE.Group();
    const col = locked ? 0x6a7a9a : d.id === 'boss' ? 0xff4060 : 0x9fffd0;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.25, 12, 36), glow(col)); ring.name = 'ring'; ring.position.y = 2; g.add(ring);
    const sc = document.createElement('canvas'); sc.width = sc.height = 128;
    const sg = sc.getContext('2d')!; const cc = '#' + new THREE.Color(col).getHexString();
    const gr = sg.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.5, cc); gr.addColorStop(1, 'rgba(0,0,0,0)');
    sg.fillStyle = gr; sg.fillRect(0, 0, 128, 128);
    sg.strokeStyle = 'rgba(255,255,255,0.8)'; sg.lineWidth = 5;
    for (let k = 0; k < 4; k++) { sg.beginPath(); for (let a = 0; a < 5.2; a += 0.15) { const r = 6 + a * 11; const ang = a + k * Math.PI / 2; sg.lineTo(64 + Math.cos(ang) * r, 64 + Math.sin(ang) * r); } sg.stroke(); }
    const swirl = new THREE.CanvasTexture(sc); swirl.colorSpace = THREE.SRGBColorSpace;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.6, 28), new THREE.MeshBasicMaterial({ map: swirl, transparent: true, opacity: locked ? 0.35 : 0.9, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })); disc.name = 'disc'; disc.position.y = 2; g.add(disc);
    w.emitter(d.x, y + 2, d.z, col, locked ? 1 : 7);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 0.4, 8), mat('candy')); base.position.y = 0.2; g.add(base);
    const s = st[d.id];
    const text = locked ? `${d.name} (LOCKED)` : d.name;
    const lab = sprite(text, locked ? '#9aa8c8' : '#ffffff', 8); lab.position.y = 4.9; g.add(lab);
    const sub = d.id === 'boss' ? (locked ? 'Clear all 3 levels' : s?.done ? 'DEFEATED ★' : 'FINAL BOSS') : s?.done ? `${'★'.repeat(s.pct >= 90 ? 3 : s.pct >= 60 ? 2 : 1)}  ${s.pct}%${s.star ? ' +gold' : ''}${s.best ? '  ' + Math.floor(s.best / 60) + ':' + (s.best % 60).toFixed(1).padStart(4, '0') : ''}` : 'New';
    const l2 = sprite(sub, s?.done ? '#7dff9a' : '#ffd23f', 6); l2.position.y = 4.1; g.add(l2);
    if (s?.star || (s?.pct ?? 0) >= 100) { const medal = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), glow(0xffd23f)); medal.position.y = 3.9; g.add(medal); w.spinner(medal, 'y', 2.5); }
    g.position.set(d.x, y, d.z); w.scene.add(g);
    w.portals.push({ id: d.id, pos: new THREE.Vector3(d.x, y, d.z), mesh: g, label: lab, locked });
  }
}
