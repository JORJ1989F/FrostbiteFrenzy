import * as THREE from 'three';
import { World } from '../game/world';
import { house, backdrop, ground, lamp } from '../game/decor';

export function buildChimney(w: World) {
  w.setMeta({
    id: 'chimney', name: 'Chimney Chase', music: 'chase', fog: 0x2b1b52, fogNear: 25, fogFar: 110,
    skyTop: 0x120a33, skyBot: 0xd9577a, aurora: [0xffd23f, 0xff5a8a], spawn: new THREE.Vector3(0, 0.3, 4), killY: -12,
    zones: [{ x0: -80, x1: 80, z0: -80, z1: 400, mode: 'chase' }], snow: 800,
  });
  const chim = (x: number, top: number, z: number) => { w.emitter(x, top + 2.0, z, 0x9a9ab0, 2.5); return w.plat(x, top + 1.6, z, 1.7, 1.7, 'brick', { h: 1.6 }); };

  w.plat(0, 0, -10, 10, 12, 'roof');
  w.plat(0, 0, 4, 10, 16, 'roof'); w.boostPad(0, 0, 8, 3, 4);
  w.lightLine(0, 1, 2, 0, 1, 10, 4);
  // roof 2
  w.plat(0, 0, 20, 8, 12, 'roof'); chim(-2, 0, 20); w.lightLine(2.5, 1, 15, 2.5, 1, 25, 5); w.gift(3.2, 0, 17);
  // roof 3
  w.plat(0, 0, 33, 8, 10, 'roof'); w.crate(-2, 0, 31, 'orn'); w.crate(2, 0, 31, 'orn'); w.enemy('plush', 0, 0, 36, { axis: 'x', range: 2.5 }); w.gift(-3, 0, 36);
  w.plat(-5.8, 1.4, 31, 2.4, 2.4, 'mint'); w.plat(-5.8, 2.8, 35.5, 2.4, 2.4, 'mint'); w.starPickup(-5.8, 2.8, 35.5);
  // roof 4 (up)
  w.plat(0, 1.5, 45, 8, 10, 'roof'); w.wind(-4, 4, 40, 50, 1.5, 1, 0, 3.4, 6, 0.4, 2); w.hazard('fire', -2.5, 1.5, 45, 2.5, 1.4, 2.5); chim(2.7, 1.5, 45); w.lightLine(0, 2.6, 41, 0, 2.6, 49, 4);
  // roof 5 + checkpoint
  w.plat(0, 1.5, 58, 8, 10, 'roof'); w.crate(0, 1.5, 58, 'check'); w.cocoa(2.5, 1.5, 55);
  w.spring(-3.5, 3, 118); w.lightLine(-3.5, 8, 118, -3.5, 11, 118, 3);
  w.lightLine(0, 4.2, 176, 0, 4.2, 187, 6); w.lightLine(0, 4, 20, 0, 4, 28, 4); w.crate(-3, 1.5, 61, 'orn');
  // roof 6
  w.plat(0, 3, 71, 8, 10, 'roof'); w.enemy('jack', 2.6, 3, 71, { axis: 'x', range: 0 }); w.wind(-4, 4, 66, 76, 3, 1, 0, 3.8, 7, 0.45); w.gift(3, 3, 74);
  // chimney tops
  w.bigLight(0, 6.2, 91.5);
  [[0, 80.5], [2, 86], [-2, 91.5], [0, 97]].forEach(([x, z], i) => { w.plat(x, 3, z, 3, 3, 'brick', { crumble: i >= 1 }); w.light(x, 4.4, z); });
  // big roof
  w.plat(0, 3, 110, 12, 18, 'roof');
  w.crate(0, 3, 104, 'check'); w.crate(-3, 3, 108, 'orn'); w.crate(3, 3, 108, 'orn'); w.crate(0, 3, 113, 'boom');
  w.enemy('wind', -3, 3, 114, { axis: 'x', range: 3, zrange: 3 }); w.enemy('wind', 3, 3, 116, { axis: 'x', range: 3, zrange: 3 });
  w.gift(4.5, 3, 114);
  // moving
  w.plat(0, 3, 126, 3.6, 3.6, 'mint', { move: { axis: 'x', amp: 3, speed: 1.4 } });
  w.plat(0, 3, 133, 3.6, 3.6, 'mint', { move: { axis: 'x', amp: 3, speed: 1.4, phase: 3 } });
  w.light(0, 5, 126); w.light(0, 5, 133);
  w.plat(0, 3, 146, 10, 16, 'roof'); w.hazard('spike', -3, 3, 146, 3, 1, 1); w.bigLight(-3, 5.4, 146); w.boostPad(0, 3, 140, 3, 4);
  // chimney weave
  w.plat(0, 3, 164, 10, 20, 'roof');
  w.crate(0, 3, 155, 'check');
  chim(-2.5, 3, 158); chim(2.5, 3, 162); chim(-2.5, 3, 166); chim(2.5, 3, 170);
  w.wind(-5, 5, 154, 174, 3, 1, 0, 4.2, 6, 0.5); w.wind(-5, 5, 154, 174, 3, -1, 0, 4.2, 6, 0.5, 3); // alternating gusts
  w.lightLine(0, 4, 157, 0, 4, 172, 6);
  // finale
  w.plat(0, 3, 190, 12, 24, 'roof');
  w.crate(-4, 3, 184, 'life'); w.gift(-4.5, 3, 200);
  w.finish(0, 3, 197);

  w.addBoulder(0, 197, 6.4, 7.4);
  // city decor
  ground(w.scene, -7, 0, 100, 'snowside');
  for (let z = -20; z < 220; z += 13) {
    house(w.scene, -17 - (z % 3) * 2, -7, z, 1.57); house(w.scene, 17 + (z % 4), -7, z + 5, -1.57);
    if (z % 26 === 0) { lamp(w.scene, -9, -7, z); lamp(w.scene, 9, -7, z); }
  }
  backdrop(w.scene, 0, 100, 0x3a2a7a, 14, 130);
}
