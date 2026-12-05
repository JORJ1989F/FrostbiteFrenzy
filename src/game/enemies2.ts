import * as THREE from 'three';
import { Builder } from './objdetail';

/** Each builder returns separate parts so legs can animate. Original designs (generic toy archetypes). */
export interface Parts { body: THREE.Mesh | null; legA: THREE.Mesh | null; legB: THREE.Mesh | null; extra?: THREE.Mesh | null }

/** Striped plush big-cat toy: stitched seams, button eyes, felt nose, tail. */
export function plushCat(): Parts {
  const o = 0xf08a24, st = 0x2a1a12, cream = 0xfff0d8;
  const b = new Builder();
  b.sph(0.62, 0, 0.95, 0, o, 1.05, 10);                         // torso
  b.sph(0.45, 0, 0.85, 0.28, cream, 0.95, 8);                   // belly patch
  for (let i = 0; i < 5; i++) { const y = 0.55 + i * 0.2; b.box(0.04, 0.13, 0.5, -0.6 + Math.abs(i - 2) * 0.03, y, 0, st, 0, 0.35 - i * 0.05); b.box(0.04, 0.13, 0.5, 0.6 - Math.abs(i - 2) * 0.03, y, 0, st, 0, -0.35 + i * 0.05); }
  b.sph(0.5, 0, 1.75, 0.08, o, 0.95, 10);                       // head
  b.sph(0.26, 0, 1.6, 0.42, cream, 0.8, 8);                     // muzzle
  b.sph(0.07, 0, 1.68, 0.64, 0xe0506a, 0.8, 6);                 // nose
  b.box(0.02, 0.1, 0.02, 0, 1.58, 0.62, st);
  for (const s of [-1, 1]) {
    b.sph(0.1, s * 0.2, 1.88, 0.45, 0x111118, 1, 6); b.sph(0.03, s * 0.18, 1.91, 0.54, 0xffffff, 1, 4); // button eyes + glint
    b.cyl(0.015, 0.015, 0.08, s * 0.2, 1.88, 0.52, 0xcfcfcf, 4, Math.PI / 2);                              // thread
    b.sph(0.17, s * 0.34, 2.18, 0, o, 1, 6); b.sph(0.1, s * 0.34, 2.16, 0.06, 0xf5a6b0, 0.9, 5);         // ears
    b.box(0.05, 0.01, 0.35, s * 0.18, 1.52, 0.55, st, s * 0.3);                                            // whiskers (felt)
    b.box(0.06, 0.28, 0.06, s * 0.78, 1.0, 0.1, o, 0, s * 0.4);                                            // arms
    b.sph(0.14, s * 0.84, 0.82, 0.12, cream, 1, 6);                                                        // paws
    b.box(0.03, 0.01, 0.3, s * 0.3, 2.04, 0.4, st, 0, 0, 0.4 * s);                                         // forehead stripes
  }
  for (let i = 0; i < 3; i++) b.box(0.3 - i * 0.05, 0.05, 0.03, 0, 2.0 + i * 0.05, 0.3 - i * 0.08, st);
  for (let i = 0; i < 6; i++) b.cyl(0.04, 0.04, 0.02, -0.3 + i * 0.12, 0.62, 0.52, 0xe8d6b0, 5, Math.PI / 2); // belly stitches
  const tail = new Builder();
  for (let i = 0; i < 6; i++) { tail.sph(0.12 - i * 0.008, 0, 0.9 + i * 0.12, -0.7 - i * 0.1, i % 2 ? st : o, 1, 6); }
  b.sph(0.1, 0, 1.55, -0.55, 0xf08a24, 1, 5);
  const bow = new Builder();
  bow.box(0.22, 0.14, 0.06, -0.14, 1.35, 0.38, 0xd6203a); bow.box(0.22, 0.14, 0.06, 0.14, 1.35, 0.38, 0xd6203a); bow.sph(0.06, 0, 1.35, 0.4, 0xffd23f, 1, 5);
  const la = new Builder(), lb = new Builder();
  for (const [bb, s] of [[la, -1], [lb, 1]] as const) { bb.sph(0.2, s * 0.3, 0.3, 0, o, 1.1, 7); bb.sph(0.22, s * 0.3, 0.1, 0.1, cream, 0.6, 7); for (let i = -1; i <= 1; i++) bb.sph(0.05, s * 0.3 + i * 0.08, 0.08, 0.28, st, 1, 4); }
  const body = b.build(true), t = tail.build(true), bo = bow.build(true);
  if (body) { if (t) body.add(t); if (bo) body.add(bo); }
  return { body, legA: la.build(true), legB: lb.build(true) };
}

/** Jack-in-the-box clown on a spring. */
export function jackBox(): Parts {
  const b = new Builder(), pop = new Builder();
  const wood = 0x8a3c2a, trim = 0xffd23f;
  b.box(1.0, 0.7, 1.0, 0, 0.35, 0, wood);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { b.box(0.14, 0.72, 0.14, sx * 0.5, 0.36, sz * 0.5, trim); b.sph(0.08, sx * 0.5, 0.74, sz * 0.5, 0xffffff, 1, 5); }
  for (let i = 0; i < 5; i++) b.box(0.12, 0.12, 0.04, -0.4 + i * 0.2, 0.35, 0.51, i % 2 ? 0x3bb4ff : 0xff3b5c);   // painted diamonds
  b.box(0.9, 0.06, 0.9, 0, 0.72, 0, 0x5a2418);                                                                      // lid rim
  b.box(0.2, 0.1, 0.06, 0.62, 0.45, 0, 0xc0c8d8); b.cyl(0.04, 0.04, 0.12, 0.7, 0.45, 0, 0xc0c8d8, 5, 0, Math.PI / 2); // crank
  for (let i = 0; i < 9; i++) pop.tor(0.2, 0.03, 0, 0.8 + i * 0.1, 0, 0xc8d0e0, Math.PI / 2, 8);                        // spring
  // clown torso + head
  pop.cyl(0.26, 0.32, 0.5, 0, 1.9, 0, 0xff3b5c, 8);
  for (let i = 0; i < 3; i++) pop.sph(0.06, 0, 1.78 + i * 0.16, 0.31, [0xffd23f, 0x3bb4ff, 0x3bff7a][i], 1, 5);
  pop.tor(0.3, 0.1, 0, 2.2, 0, 0xffffff, Math.PI / 2, 10);                                                              // ruff collar
  pop.sph(0.4, 0, 2.62, 0, 0xffe6d0, 1, 10);                                                                            // face
  pop.sph(0.12, 0, 2.58, 0.38, 0xff2a2a, 1, 6);                                                                         // nose
  for (const s of [-1, 1]) {
    pop.sph(0.09, s * 0.16, 2.72, 0.34, 0xffffff, 1, 6); pop.sph(0.045, s * 0.16, 2.72, 0.42, 0x111118, 1, 5);
    pop.box(0.2, 0.04, 0.04, s * 0.16, 2.88, 0.34, 0x3bb4ff, 0, s * 0.3);                                                 // eyebrows
    pop.sph(0.22, s * 0.46, 2.75, 0, [0xff3b5c, 0x3bb4ff][s < 0 ? 0 : 1], 1, 7);                                         // hair puffs
    pop.sph(0.1, s * 0.22, 2.5, 0.32, 0xff8aa0, 0.8, 5);                                                                  // rosy cheeks
    pop.box(0.1, 0.36, 0.1, s * 0.4, 1.95, 0, 0xff3b5c, 0, s * -0.5);                                                     // arms
    pop.sph(0.12, s * 0.5, 1.78, 0, 0xffffff, 1, 6);                                                                      // gloves
  }
  pop.box(0.36, 0.06, 0.04, 0, 2.38, 0.36, 0xd6203a);                                                                    // grin
  for (let i = 0; i < 5; i++) pop.box(0.04, 0.04, 0.03, -0.12 + i * 0.06, 2.4, 0.37, 0xffffff);                          // teeth
  pop.cone(0.3, 0.55, 0, 3.2, 0, 0x3bb4ff, 7);                                                                           // party hat
  for (let i = 0; i < 4; i++) pop.tor(0.2 - i * 0.04, 0.025, 0, 3.0 + i * 0.12, 0, 0xffd23f, Math.PI / 2, 8);
  pop.sph(0.1, 0, 3.5, 0, 0xff3b5c, 1, 6);
  const bm = b.build(true), pm = pop.build(true); if (pm) pm.name = 'pop';
  return { body: bm, legA: null, legB: null, extra: pm };
}

/** Big shaggy snow beast: horns, claws, fur tufts, fangs. */
export function snowBeast(): Parts {
  const fur = 0xe9f2fb, fur2 = 0xc9d9ea, dark = 0x16202e;
  const b = new Builder();
  b.sph(1.0, 0, 1.7, 0, fur, 1.15, 10);
  b.sph(0.8, 0, 1.4, 0.2, fur2, 1, 8);
  for (let i = 0; i < 26; i++) { const a = i * 2.4, u = ((i * 37) % 17) / 17; b.cone(0.17, 0.5, Math.cos(a) * 0.95 * (1 - u * 0.2), 0.9 + u * 1.7, Math.sin(a) * 0.9 * (1 - u * 0.2), i % 2 ? fur : fur2, 4, Math.sin(a) * 0.9, -Math.cos(a) * 0.9); }
  b.sph(0.62, 0, 2.95, 0.12, fur, 0.95, 10);                                                                       // head
  b.box(0.7, 0.35, 0.4, 0, 2.75, 0.58, 0x8a6a5a);                                                                  // face patch
  b.box(0.5, 0.1, 0.1, 0, 2.62, 0.78, 0xffffff);                                                                   // fangs bar
  for (let i = 0; i < 6; i++) b.cone(0.05, 0.22, -0.2 + i * 0.08, 2.52, 0.78, 0xfff6e0, 4, Math.PI);
  b.sph(0.13, 0, 2.9, 0.78, dark, 0.9, 6);                                                                         // nose
  for (const s of [-1, 1]) {
    b.sph(0.12, s * 0.26, 3.1, 0.62, 0xffffff, 1, 6); b.sph(0.07, s * 0.26, 3.1, 0.7, 0xff2a2a, 1, 5);             // eyes
    b.box(0.34, 0.07, 0.07, s * 0.26, 3.28, 0.66, dark, 0, s * 0.4);                                               // brow
    b.cone(0.16, 0.9, s * 0.52, 3.55, 0.05, 0xd8c8a0, 6, 0, -s * 0.5); b.cone(0.1, 0.4, s * 0.74, 3.95, 0.05, 0xd8c8a0, 5, 0, -s * 0.9); // horns
    b.sph(0.4, s * 1.15, 2.1, 0.1, fur, 1.4, 8); b.sph(0.35, s * 1.25, 1.35, 0.25, fur2, 1.3, 8);                    // arms
    for (let i = -1; i <= 1; i++) b.cone(0.07, 0.4, s * 1.28 + i * 0.12, 0.85, 0.5, 0xfff6e0, 4, Math.PI);          // claws
    b.cone(0.1, 0.35, s * 0.5, 3.35, 0.45, fur2, 4);
  }
  const la = new Builder(), lb = new Builder();
  for (const [bb, s] of [[la, -1], [lb, 1]] as const) { bb.sph(0.42, s * 0.5, 0.5, 0, fur, 1.2, 8); bb.sph(0.4, s * 0.5, 0.18, 0.2, fur2, 0.6, 7); for (let i = -1; i <= 1; i++) bb.cone(0.06, 0.25, s * 0.5 + i * 0.14, 0.12, 0.55, 0xfff6e0, 4, Math.PI / 2); }
  return { body: b.build(true), legA: la.build(true), legB: lb.build(true) };
}

/** Wooden rocking horse that rocks as it patrols. */
export function rockingHorse(): Parts {
  const wood = 0xb0773f, dark = 0x6a4020, mane = 0xf4e3b0, red = 0xd6203a;
  const b = new Builder();
  b.box(1.9, 0.12, 0.14, 0, 0.1, 0.4, dark); b.box(1.9, 0.12, 0.14, 0, 0.1, -0.4, dark);                 // runners
  for (const sx of [-1, 1]) { b.cone(0.08, 0.4, sx * 0.95, 0.22, 0.4, dark, 5, 0, sx * -1.2); b.cone(0.08, 0.4, sx * 0.95, 0.22, -0.4, dark, 5, 0, sx * -1.2); }
  for (const [x, z] of [[-0.55, 0.28], [0.55, 0.28], [-0.55, -0.28], [0.55, -0.28]]) b.cyl(0.07, 0.05, 0.9, x, 0.6, z, wood, 6, 0, (x > 0 ? -1 : 1) * 0.12);
  b.sph(0.6, 0, 1.3, 0, wood, 0.75, 9); b.box(1.5, 0.12, 0.7, 0, 1.0, 0, red);                          // body + blanket
  b.box(1.5, 0.05, 0.72, 0, 1.0, 0, 0xffd23f);
  b.box(0.34, 0.9, 0.3, 0.7, 1.85, 0, wood, 0, -0.35); b.sph(0.3, 1.0, 2.35, 0, wood, 1, 8);              // neck + head
  b.box(0.5, 0.28, 0.3, 1.3, 2.2, 0, wood, 0, -0.2); b.sph(0.07, 1.5, 2.2, 0.12, 0x111118, 1, 5);          // muzzle + nostril
  b.sph(0.08, 1.05, 2.5, 0.27, 0x111118, 1, 5); b.sph(0.08, 1.05, 2.5, -0.27, 0x111118, 1, 5);              // eyes
  b.cone(0.09, 0.3, 0.85, 2.7, 0.1, wood, 4); b.cone(0.09, 0.3, 0.85, 2.7, -0.1, wood, 4);                  // ears
  for (let i = 0; i < 6; i++) b.box(0.1, 0.3, 0.2, 0.55 + i * 0.07 - 0.1, 2.5 - i * 0.2, 0, mane, 0, -0.35);   // mane
  for (let i = 0; i < 5; i++) b.cone(0.07, 0.4, -0.75 - i * 0.04, 1.4 - i * 0.12, 0, mane, 4, 0, 1.5);       // tail
  b.box(0.1, 0.5, 0.05, 0.9, 2.05, 0.3, red); b.tor(0.1, 0.03, 1.2, 2.3, 0, 0xffd23f, 0);                   // reins + bit
  b.cyl(0.04, 0.04, 0.7, 0.15, 1.12, 0, 0xc0c8d8, 5, Math.PI / 2);                                          // saddle bar
  const la = new Builder(), lb = new Builder();
  return { body: b.build(true), legA: la.build(true), legB: lb.build(true) };
}

/** Toy dragon: stitched wings, spine plates, belly stripes. */
export function toyDragon(): Parts {
  const g = 0x2fb36a, g2 = 0x1d8a4f, belly = 0xffe08a, red = 0xd6203a;
  const b = new Builder();
  b.sph(0.7, 0, 1.0, 0, g, 1, 10); b.sph(0.55, 0, 0.95, 0.25, belly, 1, 8);
  for (let i = 0; i < 6; i++) b.box(0.55, 0.05, 0.04, 0, 0.5 + i * 0.16, 0.78 - Math.abs(i - 2.5) * 0.06, 0xd8bb60);
  b.sph(0.46, 0, 1.9, 0.2, g, 0.95, 9); b.box(0.5, 0.3, 0.45, 0, 1.75, 0.65, g2);                              // head + snout
  b.sph(0.05, -0.12, 1.77, 0.9, 0x111118, 1, 4); b.sph(0.05, 0.12, 1.77, 0.9, 0x111118, 1, 4);
  for (let i = 0; i < 6; i++) b.cone(0.04, 0.12, -0.15 + i * 0.06, 1.6, 0.85, 0xffffff, 4, Math.PI);           // teeth
  for (const s of [-1, 1]) {
    b.sph(0.11, s * 0.22, 2.05, 0.5, 0xffe08a, 1, 6); b.sph(0.06, s * 0.22, 2.05, 0.58, 0x111118, 1, 5);     // eyes
    b.cone(0.1, 0.5, s * 0.25, 2.5, 0.05, 0xf4e3b0, 5, 0, -s * 0.3);                                         // horns
    b.box(0.04, 0.9, 0.7, s * 0.85, 1.55, -0.25, red, 0, s * 0.4, 0.2); b.box(0.04, 0.5, 0.5, s * 1.25, 1.95, -0.25, 0xff6a7c, 0, s * 0.7, 0.2); // wings
    b.tor(0.18, 0.03, s * 0.85, 1.55, -0.25, 0xfff4e8, 0, 8);                                                  // wing stitching
    b.sph(0.18, s * 0.82, 1.0, 0.25, g, 1, 6); for (let i = -1; i <= 1; i++) b.cone(0.03, 0.14, s * 0.82 + i * 0.07, 0.85, 0.42, 0xfff4e8, 4, Math.PI / 2); // arms + claws
  }
  for (let i = 0; i < 8; i++) b.cone(0.1, 0.26, 0, 1.75 - i * 0.18, -0.55 - i * 0.05, i % 2 ? red : 0xffd23f, 4, -0.5);   // spine plates
  for (let i = 0; i < 7; i++) b.sph(0.22 - i * 0.025, 0, 0.5 - i * 0.03, -0.75 - i * 0.28, g, 0.9, 6);        // tail
  b.cone(0.12, 0.3, 0, 0.4, -2.6, red, 4, -1.5);
  b.cyl(0.03, 0.03, 0.25, 0, 1.5, 0.9, 0x777777, 4, Math.PI / 2); b.sph(0.08, 0, 1.45, 1.05, 0xff7a1a, 1, 5);   // toy smoke puff
  const la = new Builder(), lb = new Builder();
  for (const [bb, s] of [[la, -1], [lb, 1]] as const) { bb.sph(0.24, s * 0.35, 0.3, 0, g2, 1.1, 7); bb.sph(0.2, s * 0.35, 0.1, 0.12, belly, 0.6, 6); for (let i = -1; i <= 1; i++) bb.cone(0.04, 0.14, s * 0.35 + i * 0.1, 0.06, 0.3, 0xfff4e8, 4, Math.PI / 2); }
  return { body: b.build(true), legA: la.build(true), legB: lb.build(true) };
}

/** Patchwork sock monkey. */
export function sockMonkey(): Parts {
  const sock = 0xb8855a, patch = 0xe8c9a0, red = 0xd6203a;
  const b = new Builder();
  b.sph(0.5, 0, 0.95, 0, sock, 1.15, 9);
  for (let i = 0; i < 5; i++) b.box(0.95, 0.07, 0.05, 0, 0.55 + i * 0.18, 0.47 - Math.abs(i - 2) * 0.04, i % 2 ? red : 0xffffff);       // red-heel stripes
  b.sph(0.46, 0, 1.75, 0, sock, 1, 9);
  b.sph(0.3, 0, 1.62, 0.3, patch, 0.85, 8);                                                                      // muzzle
  b.sph(0.06, 0, 1.7, 0.58, 0x2a1a12, 1, 5); b.box(0.2, 0.04, 0.04, 0, 1.52, 0.55, red);
  for (const s of [-1, 1]) {
    b.sph(0.1, s * 0.18, 1.9, 0.38, 0x111118, 1, 6); b.sph(0.03, s * 0.16, 1.93, 0.46, 0xffffff, 1, 4);
    b.sph(0.22, s * 0.5, 1.8, 0, patch, 1, 7); b.sph(0.12, s * 0.5, 1.8, 0.08, 0xc08a60, 1, 6);              // ears
    b.cyl(0.1, 0.09, 0.9, s * 0.62, 1.0, 0.05, sock, 6, 0, s * 0.35); b.sph(0.13, s * 0.78, 0.55, 0.05, red, 1, 6); // arms + red mitts
    for (const [x, y] of [[0.3, 0.85], [-0.2, 1.1]]) b.box(0.18, 0.18, 0.04, s * x, y, 0.5, s > 0 ? 0x3bb4ff : 0xffd23f, 0, 0, 0.3); // patches
    b.cyl(0.01, 0.01, 0.24, s * 0.3, 0.85, 0.53, 0x2a1a12, 3, Math.PI / 2, 0.8);                              // stitch
  }
  for (let i = 0; i < 5; i++) b.sph(0.1, 0.1 + Math.sin(i) * 0.04, 0.5 - i * 0.14, -0.55 - i * 0.2, i === 4 ? red : sock, 1, 6);          // curly tail
  b.sph(0.07, 0, 2.28, 0, red, 1, 6); b.sph(0.25, 0, 2.15, 0, red, 0.5, 7);                                      // little cap + pompom
  const la = new Builder(), lb = new Builder();
  for (const [bb, s] of [[la, -1], [lb, 1]] as const) { bb.cyl(0.14, 0.12, 0.5, s * 0.28, 0.3, 0, sock, 6); bb.sph(0.17, s * 0.28, 0.08, 0.1, red, 0.7, 6); }
  return { body: b.build(true), legA: la.build(true), legB: lb.build(true) };
}

/** Wind-up toy train with square wheels (bumpy gait). */
export function toyTrain(): Parts {
  const red = 0xd6203a, blue = 0x2a58c8, gold = 0xffd23f, blk = 0x1b1b22;
  const b = new Builder();
  b.box(1.0, 0.18, 1.9, 0, 0.5, 0, blk);                                                                         // chassis
  b.box(0.9, 0.9, 0.9, 0, 1.1, -0.45, red); b.box(0.96, 0.08, 0.96, 0, 1.58, -0.45, blk);                         // cab + roof
  b.cyl(0.32, 0.32, 1.0, 0, 1.0, 0.45, blue, 10, Math.PI / 2);                                                   // boiler
  b.cyl(0.14, 0.18, 0.5, 0, 1.55, 0.7, blk, 8); b.cyl(0.24, 0.14, 0.12, 0, 1.85, 0.7, gold, 8);                    // smokestack
  b.sph(0.18, 0, 1.2, 0.98, 0xffffff, 1, 7); b.sph(0.1, 0, 1.2, 1.08, 0xffee88, 1, 6);                           // headlamp
  b.cone(0.45, 0.35, 0, 0.55, 1.1, gold, 4, Math.PI / 2);                                                         // cow-catcher
  for (let i = 0; i < 4; i++) b.tor(0.33, 0.025, 0, 1.0, 0.1 + i * 0.28, gold, 0, 10);                            // boiler bands
  for (const s of [-1, 1]) { b.box(0.04, 0.5, 0.4, s * 0.47, 1.2, -0.45, 0x99ddff); b.box(0.06, 0.04, 0.5, s * 0.5, 0.66, 0.2, gold); }  // windows + rails
  b.box(0.6, 0.06, 0.06, 0, 1.0, 0.78, gold); b.sph(0.12, 0, 1.95, 0.7, 0xdddddd, 1, 6); b.sph(0.1, 0.1, 2.15, 0.7, 0xeeeeee, 1, 6); // steam puffs
  b.cyl(0.04, 0.04, 0.5, 0.52, 0.9, -0.1, 0xc0c8d8, 4, Math.PI / 2);                                              // wind-up key
  const key = new Builder(); key.box(0.08, 0.5, 0.06, 0, 0, 0, gold); key.box(0.35, 0.08, 0.06, 0, 0.3, 0, gold);
  const k = key.build(true); if (k) { k.name = 'key'; k.position.set(0.6, 1.25, -0.5); }
  const la = new Builder(), lb = new Builder();
  for (const [bb, s] of [[la, -1], [lb, 1]] as const) for (const z of [-0.55, 0.4]) { bb.box(0.14, 0.4, 0.4, s * 0.55, 0.25, z, 0x8a8a96); bb.box(0.16, 0.12, 0.12, s * 0.56, 0.25, z, gold); }
  const body = b.build(true); if (body && k) body.add(k);
  return { body, legA: la.build(true), legB: lb.build(true) };
}

/** Plush reindeer with felt antlers and a jingle-bell collar. */
export function plushReindeer(): Parts {
  const br = 0x9a6a3c, cream = 0xf2e0c0, antler = 0xd8c8a0;
  const b = new Builder();
  b.sph(0.6, 0, 1.0, 0, br, 1, 10); b.sph(0.45, 0, 0.85, 0.3, cream, 0.95, 8);
  b.cyl(0.28, 0.35, 0.8, 0, 1.55, 0.35, br, 8, -0.4); b.sph(0.38, 0, 2.05, 0.55, br, 1, 9); b.sph(0.2, 0, 1.95, 0.88, cream, 0.9, 7);
  b.sph(0.08, 0, 1.98, 1.04, 0x2a1a12, 1, 5);                                                                   // plain brown nose
  b.tor(0.3, 0.05, 0, 1.55, 0.35, 0xd6203a, 1.1, 10); for (let i = 0; i < 4; i++) b.sph(0.06, Math.sin(i - 1.5) * 0.28, 1.4, 0.5 + Math.cos(i - 1.5) * 0.04, 0xffd23f, 1, 5); // collar bells
  for (const s of [-1, 1]) {
    b.sph(0.09, s * 0.22, 2.15, 0.82, 0x111118, 1, 6); b.sph(0.03, s * 0.21, 2.18, 0.9, 0xffffff, 1, 4);
    b.cone(0.1, 0.35, s * 0.35, 2.4, 0.4, br, 4, 0, -s * 0.8); b.sph(0.06, s * 0.35, 2.4, 0.45, 0xf5a6b0, 0.9, 5);
    b.cyl(0.05, 0.04, 0.6, s * 0.2, 2.65, 0.4, antler, 5, 0, -s * 0.35);                                        // antler main
    for (let i = 0; i < 3; i++) b.cyl(0.03, 0.02, 0.3, s * (0.3 + i * 0.1), 2.75 + i * 0.12, 0.42, antler, 4, 0, -s * 0.9);  // tines
    b.sph(0.06, s * 0.52, 3.05, 0.4, antler, 1, 5);
    b.sph(0.15, s * 0.4, 0.25, 0.4, br, 1, 6);
  }
  for (let i = 0; i < 5; i++) b.box(0.05, 0.05, 0.4, -0.3 + i * 0.15, 1.45, 0.05, 0x7a4a24, 0, 0, 0);                    // patchwork seams
  b.sph(0.12, 0, 1.0, -0.65, cream, 1, 6);
  const la = new Builder(), lb = new Builder();
  for (const [bb, s] of [[la, -1], [lb, 1]] as const) { bb.cyl(0.13, 0.1, 0.55, s * 0.3, 0.32, 0.1, br, 6); bb.sph(0.14, s * 0.3, 0.06, 0.15, 0x3a2a1c, 0.7, 6); bb.cyl(0.14, 0.1, 0.55, s * 0.3, 0.32, -0.45, br, 6); }
  return { body: b.build(true), legA: la.build(true), legB: lb.build(true) };
}
