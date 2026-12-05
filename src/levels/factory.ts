import * as THREE from 'three';
import { World } from '../game/world';
import { mat, boxGeo } from '../engine/materials';
import { backdrop, ground } from '../game/decor';
import { flat } from '../engine/materials';

export function buildFactory(w: World) {
  w.setMeta({
    id: 'factory', name: 'Toy Factory Frenzy', music: 'factory', fog: 0x241a3c, fogNear: 25, fogFar: 100,
    skyTop: 0x150f2a, skyBot: 0x5a3a8a, aurora: [0x3bb4ff, 0xffcc1a], spawn: new THREE.Vector3(0, 0.3, 2), killY: -14,
    zones: [{ x0: 6.5, x1: 220, z0: -75, z1: -60, mode: 'side', lockZ: -67 }], snow: 120,
  });
  // section 1: forward belts
  w.plat(0, 0, 0, 10, 14, 'metal');
  w.plat(0, 0, -17, 8, 20, 'conv', { conv: [3, 0] });
  w.enemy('wind', -2, 0, -13, { axis: 'x', range: 2.5, zrange: 2 });
  w.enemy('nut', -2, 0, -22, { axis: 'x', range: 1.5 });
  w.hazard('fire', 3, 0, -20, 2, 1.4, 2); w.vent(-3, 0, -17, 4, 1.2); w.lightLine(-3, 5, -17, -3, 6.5, -17, 3);
  w.lightLine(0, 1, -8, 0, 1, -26, 8);
  w.crate(-3, 0, -10, 'orn'); w.gift(-3.4, 0, -9);
  w.plat(0, 0, -32, 8, 8, 'metal'); w.crate(0, 0, -30, 'check'); w.cocoa(3, 0, -31);
  // steam vent launches you up to a bonus ledge
  w.vent(-3, 0, -35.5, 4, 0); w.plat(-3, 4.2, -38, 4, 3, 'mint'); w.lightLine(-3, 5.4, -37, -3, 5.4, -39, 3); w.gift(-3, 4.2, -38.2); w.bigLight(-3, 6.3, -37);
  w.emitter(0, 0.4, -45, 0xffaa33, 5); w.emitter(0, 0.4, -52, 0xffaa33, 5);
  w.plat(0, 0, -48, 8, 24, 'conv', { conv: [-3, 0] });
  w.hazard('fire', -3, 0, -41, 2, 1.4, 2);
  w.hazard('piston', 0, 5.0, -45, 6, 2.4, 3, { axis: 'y', amp: 2.3, speed: 2.2 });
  w.hazard('piston', 0, 5.0, -52, 6, 2.4, 3, { axis: 'y', amp: 2.3, speed: 2.2, phase: Math.PI });
  w.enemy('train', 2, 0, -56, { axis: 'x', range: 2.5, zrange: 1.5 });
  w.crate(3, 0, -38, 'orn'); w.gift(3.4, 0, -55);
  w.lightLine(0, 1, -38, 0, 1, -58, 8);
  // turntable
  w.plat(0, 0, -67, 10, 10, 'metal'); w.crate(-3.5, 0, -67, 'check'); w.gift(3.5, 0, -70);
  // section 2: side-scroller (z locked at -67)
  const Z = -67;
  w.plat(13, 0, Z, 10, 6, 'metal'); w.lightLine(9, 1, Z, 17, 1, Z, 5);
  w.plat(25, 0, Z, 12, 6, 'conv', { conv: [-4, 0] });
  w.enemy('wind', 25, 0, Z, { axis: 'x', range: 4, zrange: 0 });
  w.lightLine(20, 1, Z, 31, 1, Z, 6);
  w.plat(35, 0, Z, 4, 4, 'mint', { move: { axis: 'y', amp: 2.2, speed: 1.2 } });
  w.starPickup(35, 5.6, Z);
  w.plat(44, 2.6, Z, 8, 6, 'metal'); w.crate(41, 2.6, Z, 'check'); w.enemy('nut', 45.5, 2.6, Z, { axis: 'x', range: 1.8, zrange: 0 });
  w.plat(58, 2.6, Z, 14, 6, 'metal');
  w.hazard('piston', 55, 5.0 + 0, Z, 3, 2.4, 4, { axis: 'y', amp: 2.2, speed: 2 });
  w.hazard('piston', 61, 5.0, Z, 3, 2.4, 4, { axis: 'y', amp: 2.2, speed: 2, phase: Math.PI });
  w.lightLine(52, 3.6, Z, 64, 3.6, Z, 8);
  w.vent(80, 4.6, Z - 0.0, 3.6, 0.6);
  w.plat(70, 3.0, Z, 3, 4, 'mint', { crumble: true }); w.plat(75, 3.6, Z, 3, 4, 'mint'); w.gift(75, 3.6, Z); w.plat(80, 4.6, Z, 3, 4, 'mint', { crumble: true });
  w.spring(63, 2.6, Z); w.lightLine(63, 8, Z, 63, 11, Z, 3); w.emitter(55, 3.2, Z, 0xffaa33, 5); w.emitter(61, 3.2, Z, 0xffaa33, 5);
  w.hazard('fire', 14, 0, Z, 2, 1.4, 2);
  w.light(72.5, 5.5, Z); w.light(77.5, 6, Z);
  w.plat(92, 4.6, Z, 16, 6, 'metal');
  w.crate(86, 4.6, Z, 'check'); w.crate(94, 4.6, Z, 'boom'); w.crate(97, 4.6, Z, 'orn'); w.crate(90, 4.6, Z, 'shield');
  w.enemy('wind', 91, 4.6, Z, { axis: 'x', range: 4, zrange: 0 }); w.enemy('wind', 96, 4.6, Z, { axis: 'x', range: 2, zrange: 0 });
  w.plat(106, 4.6, Z, 4, 4, 'mint', { move: { axis: 'x', amp: 2.5, speed: 1.1 } });
  w.plat(113, 4.6, Z, 4, 4, 'mint', { move: { axis: 'x', amp: 2.5, speed: 1.1, phase: 2 } });
  w.light(106, 6.5, Z); w.light(113, 6.5, Z);
  w.plat(128, 4.6, Z, 20, 6, 'metal'); w.crate(121, 4.6, Z, 'life'); w.gift(123, 4.6, Z);
  w.finish(134, 4.6, Z, Math.PI / 2);

  // decor: gears, pipes, crate stacks
  for (let i = 0; i < 28; i++) {
    const m = new THREE.Mesh(boxGeo(2 + (i % 3), 6 + (i % 5) * 3, 2 + (i % 4)), mat(i % 2 ? 'metal' : 'toy'));
    const side = i % 2 ? 1 : -1;
    m.position.set(-14 + (i % 5) * 1 + (i >= 14 ? 40 + (i - 14) * 11 : 0), -2, side * 14 + (i >= 14 ? Z - 14 * side : -i * 5 + 5));
    w.scene.add(m);
  }
  for (let i = 0; i < 6; i++) {
    const gear = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 1, 8), mat('metal')); gear.rotation.x = Math.PI / 2;
    const holder = new THREE.Group(); holder.position.set(20 + i * 22, 8 + (i % 2) * 4, Z - 18); holder.add(gear); gear.position.set(0, 0, 0);
    for (let k = 0; k < 8; k++) { const tooth = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), flat(0xffcc1a)); const a = (k / 8) * Math.PI * 2; tooth.position.set(Math.cos(a) * 4.2, Math.sin(a) * 4.2, 0); holder.add(tooth); }
    w.scene.add(holder); w.spinner(holder, 'z', (i % 2 ? -1 : 1) * 0.6);
  }
  ground(w.scene, -10, 60, -50, 'metal');
  backdrop(w.scene, 60, -50, 0x3a2a6a, 12, 130);
}
