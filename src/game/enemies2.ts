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
  const b = new Builder();
  const wood = 0x8a3c2a, trim = 0xffd23f;
  b.box(1.0, 0.7, 1.0, 0, 0.35, 0, wood);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { b.box(0.14, 0.72, 0.14, sx * 0.5, 0.36, sz * 0.5, trim); b.sph(0.08, sx * 0.5, 0.74, sz * 0.5, 0xffffff, 1, 5); }
  for (let i = 0; i < 5; i++) b.box(0.12, 0.12, 0.04, -0.4 + i * 0.2, 0.35, 0.51, i % 2 ? 0x3bb4ff : 0xff3b5c);   // painted diamonds
  b.box(0.9, 0.06, 0.9, 0, 0.72, 0, 0x5a2418);                                                                      // lid rim
  b.box(0.2, 0.1, 0.06, 0.62, 0.45, 0, 0xc0c8d8); b.cyl(0.04, 0.04, 0.12, 0.7, 0.45, 0, 0xc0c8d8, 5, 0, Math.PI / 2); // crank
  for (let i = 0; i < 9; i++) b.tor(0.2, 0.03, 0, 0.8 + i * 0.1, 0, 0xc8d0e0, Math.PI / 2, 8);                        // spring
  // clown torso + head
  b.cyl(0.26, 0.32, 0.5, 0, 1.9, 0, 0xff3b5c, 8);
  for (let i = 0; i < 3; i++) b.sph(0.06, 0, 1.78 + i * 0.16, 0.31, [0xffd23f, 0x3bb4ff, 0x3bff7a][i], 1, 5);
  b.tor(0.3, 0.1, 0, 2.2, 0, 0xffffff, Math.PI / 2, 10);                                                              // ruff collar
  b.sph(0.4, 0, 2.62, 0, 0xffe6d0, 1, 10);                                                                            // face
  b.sph(0.12, 0, 2.58, 0.38, 0xff2a2a, 1, 6);                                                                         // nose
  for (const s of [-1, 1]) {
    b.sph(0.09, s * 0.16, 2.72, 0.34, 0xffffff, 1, 6); b.sph(0.045, s * 0.16, 2.72, 0.42, 0x111118, 1, 5);
    b.box(0.2, 0.04, 0.04, s * 0.16, 2.88, 0.34, 0x3bb4ff, 0, s * 0.3);                                                 // eyebrows
    b.sph(0.22, s * 0.46, 2.75, 0, [0xff3b5c, 0x3bb4ff][s < 0 ? 0 : 1], 1, 7);                                         // hair puffs
    b.sph(0.1, s * 0.22, 2.5, 0.32, 0xff8aa0, 0.8, 5);                                                                  // rosy cheeks
    b.box(0.1, 0.36, 0.1, s * 0.4, 1.95, 0, 0xff3b5c, 0, s * -0.5);                                                     // arms
    b.sph(0.12, s * 0.5, 1.78, 0, 0xffffff, 1, 6);                                                                      // gloves
  }
  b.box(0.36, 0.06, 0.04, 0, 2.38, 0.36, 0xd6203a);                                                                    // grin
  for (let i = 0; i < 5; i++) b.box(0.04, 0.04, 0.03, -0.12 + i * 0.06, 2.4, 0.37, 0xffffff);                          // teeth
  b.cone(0.3, 0.55, 0, 3.2, 0, 0x3bb4ff, 7);                                                                           // party hat
  for (let i = 0; i < 4; i++) b.tor(0.2 - i * 0.04, 0.025, 0, 3.0 + i * 0.12, 0, 0xffd23f, Math.PI / 2, 8);
  b.sph(0.1, 0, 3.5, 0, 0xff3b5c, 1, 6);
  return { body: b.build(true), legA: null, legB: null };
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
