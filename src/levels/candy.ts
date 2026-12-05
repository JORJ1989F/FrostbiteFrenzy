import * as THREE from 'three';
import { World } from '../game/world';
import { mat } from '../engine/materials';
import { tree, cane, present, backdrop, ground, gumdrop, lollipop, sprite } from '../game/decor';
import { boxGeo } from '../engine/materials';

export function buildCandy(w: World) {
  w.setMeta({
    id: 'candy', name: 'Candy Cane Canyon', music: 'candy', fog: 0xb9d7ff, fogNear: 30, fogFar: 120,
    skyTop: 0x4d7fd8, skyBot: 0xf3c6e8, aurora: [0xff7ad9, 0x7affd0], spawn: new THREE.Vector3(0, 0.3, 2), killY: -14, zones: [], snow: 450,
  });
  // start
  w.plat(0, 0, 0, 10, 14, 'snow');
  // A: opening path
  w.plat(0, 0, -22, 7, 30, 'snow');
  w.lightLine(0, 1, -10, 0, 1, -34, 12);
  w.crate(-2.5, 0, -14, 'orn'); w.crate(2.5, 0, -14, 'orn'); w.crate(0, 0, -23, 'orn');
  w.enemy('horse', 0, 0, -18, { axis: 'x', range: 2.6 });
  w.enemy('monkey', 0, 0, -29, { axis: 'x', range: 2.6 });
  w.plat(-6, 0, -22, 2, 2, 'candy'); w.gift(-6, 0, -22);
  w.crate(0, 0, -35, 'check');
  // stepping stones
  const stones: [number, number][] = [[0, -41], [-2.5, -46], [2.5, -51], [0, -56]];
  stones.forEach(([x, z], i) => { w.plat(x, 0, z, 3, 3, 'mint', { crumble: i >= 2 }); w.light(x, 1.6, z); w.light(x, 2.4, z - 2.5); });
  w.gift(2.5, 0, -51);
  // B: moving lollipops
  w.plat(0, 0, -67, 8, 12, 'snow');
  w.gift(3, 0, -70);
  w.crate(0, 0, -64, 'shield'); w.crate(3.2, 0, -64, 'check'); w.cocoa(-3, 0, -69);
  w.spring(3, 0, -8); w.lightLine(3, 3.5, -8, 3, 8.5, -8, 5);
  const sg = sprite('SPIN (J) the crates · ROLL (K) to crush · POUND from the air', '#ffffff', 11); sg.position.set(0, 3.2, -3); w.scene.add(sg);
  // bonus star ladder
  w.plat(-7, 1.6, -66, 3, 3, 'mint'); w.plat(-11, 3.2, -66, 3, 3, 'mint'); w.plat(-15, 4.8, -66, 3, 3, 'mint');
  w.starPickup(-15, 4.8, -66); w.bigLight(-11, 5.2, -66);
  [[-77, 0, 1.0], [-84, 2, 1.3], [-91, 4, 0.9]].forEach(([z, ph, sp]) => { w.plat(0, 0, z, 4, 4, 'mint', { move: { axis: 'x', amp: 3.5, speed: sp, phase: ph } }); w.light(0, 2, z); });
  w.plat(0, 0, -99.5, 8, 8, 'snow');
  w.crate(0, 0, -101, 'check');
  // C: ice slide
  w.plat(0, 0, -119.5, 6, 32, 'ice'); w.cocoa(2.5, 0, -108);
  w.crate(-1.5, 0, -112, 'boom'); w.crate(1.5, 0, -125, 'boom');
  w.enemy('deer', 0, 0, -115, { axis: 'x', range: 2 }); w.enemy('plush', 0, 0, -130, { axis: 'x', range: 2 });
  w.hazard('fire', 0, 0, -120, 2, 1.4, 2); w.bigLight(0, 3.6, -120);
  w.boostPad(0, 0, -6, 3, 4);
  for (let i = 0; i < 10; i++) w.light(Math.sin(i) * 1.8, 1, -106 - i * 2.8);
  w.plat(6.5, 0, -118, 2.5, 2.5, 'mint'); w.gift(6.5, 0, -118);
  // D: candy bridge
  w.plat(0, 0, -145.5, 1.8, 20, 'candy', { h: 0.6 });
  w.enemy('dragon', 0, 0, -145, { axis: 'z', range: 5 });
  w.lightLine(0, 1.2, -137, 0, 1.2, -154, 7);
  // E: crate alley
  w.plat(0, 0, -160, 8, 10, 'snow');
  w.plat(0, 0, -175, 8, 20, 'ginger'); // sticky syrup: slows you down, so jump to keep your speed
  w.enemy('plush', -2, 0, -160, { axis: 'x', range: 2 });
  w.crate(0, 0, -158, 'check');
  for (let i = -2; i <= 2; i++) w.crate(i * 1.5, 0, -163, 'orn');
  for (let i = -2; i <= 2; i++) w.crate(i * 1.5, 0, -167, i === 0 ? 'shield' : 'orn');
  w.crate(-3, 0, -172, 'boom'); w.crate(3, 0, -172, 'boom');
  w.enemy('yeti', 0, 0, -177, { axis: 'x', range: 3 });
  w.gift(3.2, 0, -183);
  // F: plaza
  w.plat(0, 0, -200, 12, 30, 'snow'); w.boostPad(0, 0, -193, 3, 4);
  w.crate(-5, 0, -190, 'life');
  w.lightLine(-3, 1, -190, 3, 1, -204, 8);
  w.finish(0, 0, -210);
  // decor: canyon walls, trees, canes
  for (let z = 10; z > -225; z -= 14) {
    for (const sx of [-1, 1]) {
      const h = 12 + ((Math.abs(z) * 7) % 9);
      const m = new THREE.Mesh(boxGeo(7, h, 12), mat(Math.abs(z / 14) % 2 < 1 ? 'candy' : 'mint'));
      m.position.set(sx * 16, h / 2 - 5, z); w.scene.add(m);
      tree(w.scene, sx * 10.5, 0, z + 3, 1.1); cane(w.scene, sx * 8.6, 0, z - 4, 3 + (z % 3));
    }
  }
  for (let z = 6; z > -220; z -= 9) {
    gumdrop(w.scene, -12.2, -4, z, [0xff5a8a, 0x5aff9a, 0xffd23f, 0x5ab4ff][Math.abs(z / 9 | 0) % 4], 2.2);
    gumdrop(w.scene, 12.2, -4, z - 4, [0x5ab4ff, 0xff5a8a, 0x5aff9a, 0xffd23f][Math.abs(z / 9 | 0) % 4], 2.2);
    if (z % 27 === 0) { lollipop(w.scene, -8.2, 0, z, 4.5, 'candy'); lollipop(w.scene, 8.2, 0, z - 6, 4, 'mint'); }
  }
  present(w.scene, 6, 0, 3, 0xd6203a); present(w.scene, -6, 0, 4, 0x2a58c8, 1.4);
  ground(w.scene, -9, 0, -100);
  backdrop(w.scene, 0, -100, 0x7aa6e8, 16, 120);
}
