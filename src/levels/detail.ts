import * as THREE from 'three';
import type { World } from '../game/world';
import { Deco, Item } from '../game/scatter';
import { Q } from '../engine/quality';
import { glow } from '../engine/materials';

const PASTEL = [0xff9ab8, 0x9affc8, 0xffe08a, 0x9ac8ff, 0xd8a8ff, 0xffb88a];
const GIFT = [0xd6203a, 0x1fae5a, 0x2a58c8, 0xffd23f, 0xff6bd0, 0x8a5bff];
const GLOW = [0x6fe8ff, 0xff7ad9, 0x9affc8, 0xffe08a, 0xb08aff];

/** Dense decoration on every static platform: snow clumps, rivets/chunks and hanging icicles. */
export function platformDetail(w: World, d: Deco) {
  const snow: Item[] = [], ice: Item[] = [], metal: Item[] = [], icicles: Item[] = [], candy: Item[] = [];
  for (const s of w.solids) {
    if (s.crate || s.move || s.crumble) continue;
    const top = s.max.y, W = s.s.x, D = s.s.z;
    const area = W * D;
    const isSnow = s.kind === 'snow' || s.kind === 'roof';
    const n = Math.min(120, Math.round(area * 0.16 * Q.detail));
    for (let i = 0; i < n; i++) {
      const x = s.c.x + (d.rng() - 0.5) * (W - 0.4), z = s.c.z + (d.rng() - 0.5) * (D - 0.4);
      const sc = d.r(0.07, 0.3);
      const it: Item = { x, y: top + sc * 0.25, z, sx: sc * d.r(1, 2), sy: sc * 0.55, sz: sc * d.r(1, 2), ry: d.rng() * 6 };
      if (isSnow) snow.push(it); else if (s.kind === 'ice') ice.push(it); else if (s.kind === 'metal' || s.kind === 'conv') { it.sx = it.sz = 0.1; it.sy = 0.05; metal.push(it); }
      else if (s.kind === 'candy' || s.kind === 'mint') { it.c = d.pick(PASTEL); candy.push(it); }
    }
    if ((isSnow || s.kind === 'ice') && W >= 3) {
      const step = 1.15 / Math.max(0.35, Q.detail);
      const edge = (x0: number, z0: number, x1: number, z1: number) => {
        const len = Math.hypot(x1 - x0, z1 - z0), k = Math.max(1, Math.floor(len / step));
        for (let i = 0; i <= k; i++) {
          const t = i / k;
          icicles.push({ x: x0 + (x1 - x0) * t + (d.rng() - 0.5) * 0.3, y: s.min.y + 0.05, z: z0 + (z1 - z0) * t + (d.rng() - 0.5) * 0.3, sx: d.r(0.7, 1.5), sy: d.r(0.5, 2.2), sz: d.r(0.7, 1.5) });
        }
      };
      edge(s.min.x, s.max.z, s.max.x, s.max.z); edge(s.min.x, s.min.z, s.max.x, s.min.z);
      edge(s.min.x, s.min.z, s.min.x, s.max.z); edge(s.max.x, s.min.z, s.max.x, s.max.z);
    }
  }
  d.clumps(snow, 'snow'); d.clumps(ice, 'ice'); d.clumps(candy, 'snow');
  if (metal.length) d.inst(new THREE.CylinderGeometry(1, 1, 1, 6), new THREE.MeshLambertMaterial({ color: 0xc9d2e3 }), metal, { cast: false });
  d.icicles(icicles.slice(0, 1400));
}

function onGround(d: Deco, n: number, r0: number, r1: number, y: number, sMin: number, sMax: number, extra: Partial<Item> = {}, cx = 0, cz = 0): Item[] {
  const out: Item[] = [];
  for (let i = 0; i < n; i++) { const p = d.ring(r0, r1, cx, cz); out.push({ x: p.x, y, z: p.z, s: d.r(sMin, sMax), ry: d.rng() * 6.28, ...extra }); }
  return out;
}

export function detailHub(w: World) {
  const d = new Deco(w.scene, 11);
  platformDetail(w, d);
  const G = -10;
  d.pines(onGround(d, d.count(280), 28, 110, G, 2.2, 4.8));
  d.rocks(onGround(d, d.count(60), 25, 75, G, 1.5, 5).map((i) => ({ ...i, sx: i.s! * d.r(0.8, 1.6), sy: i.s! * d.r(0.6, 1.1), sz: i.s! * d.r(0.8, 1.6) })));
  d.mounds(onGround(d, d.count(80), 25, 110, G, 3, 8).map((i) => ({ ...i, sy: i.s! * 0.4 })));
  // plaza rim: mounds, rocks, crystals, fence, lamps, presents, canes, snowmen
  const rimPoint = (inset: number) => { let side = Math.floor(d.rng() * 4); if (side === 1 && inset >= 2) side = 0; /* keep tall props away from the camera side */ const _ = 0; void _; const t = (d.rng() - 0.5) * 2 * (22 - inset), e = 23 - inset; return side === 0 ? { x: t, z: -e } : side === 1 ? { x: t, z: e } : side === 2 ? { x: -e, z: t } : { x: e, z: t }; };
  const rim = (n: number, inset: number, f: (p: { x: number; z: number }) => Item) => Array.from({ length: n }, () => f(rimPoint(inset)));
  d.mounds(rim(d.count(30), 1.5, (p) => ({ x: p.x, y: -0.15, z: p.z, sx: d.r(1.4, 3), sy: d.r(0.4, 0.9), sz: d.r(1.4, 3) })));
  d.rocks(rim(d.count(24), 1, (p) => ({ x: p.x, y: 0.1, z: p.z, sx: d.r(0.4, 1.1), sy: d.r(0.3, 0.8), sz: d.r(0.4, 1.1), ry: d.rng() * 6 })));
  d.crystals(rim(d.count(44), 2, (p) => ({ x: p.x, y: 0, z: p.z, s: d.r(0.5, 1.3), c: d.pick(GLOW), ry: d.rng() * 6 })));
  d.presents(rim(d.count(46), 3, (p) => ({ x: p.x, y: 0, z: p.z, s: d.r(0.6, 1.3), c: d.pick(GIFT), ry: d.rng() * 6 })));
  d.canes(rim(d.count(44), 2.5, (p) => ({ x: p.x, y: 0, z: p.z, s: d.r(1.2, 3), ry: d.rng() * 6 })));
  d.snowmen(rim(d.count(14), 4, (p) => ({ x: p.x, y: 0, z: p.z, s: d.r(0.8, 1.4), ry: Math.atan2(-p.x, -p.z) })));
  // fence + bunting lights around the plaza edge
  if (Q.detail >= 0.5) {
    const posts: Item[] = [], rails: Item[] = [], bulbs: Item[] = [];
    const step = 2.4 / Math.min(1.6, Q.detail + 0.2);
    for (let k = 0; k < 4; k++) {
      const horizontal = k < 2, e = k % 2 ? 22.5 : -22.5;
      const n = Math.floor(45 / step);
      for (let i = 0; i <= n; i++) {
        const t = -22.5 + (i / n) * 45;
        const x = horizontal ? t : e, z = horizontal ? e : t;
        posts.push({ x, y: 0, z, sx: 0.18, sy: 1.1, sz: 0.18 });
        if (i < n) {
          const t2 = -22.5 + ((i + 1) / n) * 45, xm = horizontal ? (t + t2) / 2 : e, zm = horizontal ? e : (t + t2) / 2;
          rails.push({ x: xm, y: 0.8, z: zm, sx: horizontal ? step : 0.1, sy: 0.1, sz: horizontal ? 0.1 : step });
          for (let b = 0; b < 4; b++) { const f = (b + 0.5) / 4; const bx = horizontal ? t + (t2 - t) * f : e, bz = horizontal ? e : t + (t2 - t) * f; bulbs.push({ x: bx, y: 1.5 - Math.sin(f * Math.PI) * 0.35, z: bz, c: GLOW[(i + b) % 5] }); }
        }
      }
    }
    d.beams(posts, 'wood'); d.beams(rails, 'wood'); d.bulbs(bulbs);
  }
  d.lamps(rim(d.count(14), 3.5, (p) => ({ x: p.x, y: 0, z: p.z, s: 1.2 })));
  // distant village below the island
  const houses = onGround(d, d.count(34), 40, 105, G, 1.6, 2.6);
  d.houses(houses);
  for (const h of houses.slice(0, Math.min(10, houses.length))) w.emitter(h.x + 1.4 * h.s!, G + 4.4 * h.s!, h.z, 0xb8b8d0, 1.6);
  d.pines(onGround(d, d.count(60), 22, 30, G, 2.2, 3.4));
  d.fireflies(d.count(260), 0, 1, 0, 30, 9, 30, 0xfff0a0, 0.3, w);
  d.fireflies(d.count(120), 0, 2, -10, 25, 12, 25, 0x9fe8ff, 0.26, w);
}

export function detailCandy(w: World) {
  const d = new Deco(w.scene, 23);
  platformDetail(w, d);
  const G = -9;
  const along = (n: number, xr0: number, xr1: number, z0: number, z1: number, y: number, sMin: number, sMax: number, extra: () => Partial<Item> = () => ({})): Item[] =>
    Array.from({ length: n }, () => { const side = d.rng() < 0.5 ? -1 : 1; return { x: side * d.r(xr0, xr1), y, z: d.r(z0, z1), s: d.r(sMin, sMax), ry: d.rng() * 6.28, ...extra() }; });
  d.gumdrops(along(d.count(300), 5, 12, 10, -225, G, 0.8, 2.6, () => ({ c: d.pick(PASTEL) })));
  d.lollipops(along(d.count(150), 5, 12, 10, -225, G, 2, 5, () => ({})));
  d.canes(along(d.count(160), 13, 30, 10, -225, G, 3, 8));
  d.pines(along(d.count(260), 22, 95, 30, -240, G, 2.2, 4.4));
  d.presents(along(d.count(130), 5, 11.5, 10, -225, G, 0.8, 2.2, () => ({ c: d.pick(GIFT) })));
  d.mounds(along(d.count(150), 4, 14, 10, -225, G, 2, 5, () => ({})).map((i) => ({ ...i, sy: i.s! * 0.4, c: d.pick([0xffffff, 0xffd8e8, 0xd8f8ff]) })));
  d.crystals(along(d.count(110), 6, 20, 10, -225, G, 0.8, 2.8, () => ({ c: d.pick(GLOW) })));
  d.rocks(along(d.count(60), 18, 60, 30, -240, G, 2, 6));
  d.snowmen(along(d.count(30), 6, 11, 5, -220, G, 1.6, 2.6));
  d.houses(along(d.count(26), 40, 90, 20, -230, G, 2, 3).map((i) => ({ ...i, ry: i.ry })));
  d.fireflies(d.count(300), 0, -6, -105, 20, 22, 125, 0xffe0ff, 0.3, w);
  d.fireflies(d.count(150), 0, 0, -105, 12, 10, 125, 0xbff0ff, 0.24, w);
}

export function detailChimney(w: World) {
  const d = new Deco(w.scene, 37);
  platformDetail(w, d);
  const G = -7;
  const side = (n: number, x0: number, x1: number, z0: number, z1: number, y: number, s0: number, s1: number, extra: () => Partial<Item> = () => ({})): Item[] =>
    Array.from({ length: n }, () => { const sd = d.rng() < 0.5 ? -1 : 1; const z = d.r(z0, z1); return { x: sd * d.r(x0, x1), y, z, s: d.r(s0, s1), ry: sd > 0 ? -Math.PI / 2 + d.r(-0.3, 0.3) : Math.PI / 2 + d.r(-0.3, 0.3), ...extra() }; });
  const houses = side(d.count(150), 14, 70, -30, 240, G, 1.3, 2.6);
  d.houses(houses);
  for (const h of houses.slice(0, Math.min(14, houses.length))) w.emitter(h.x + 1.4 * h.s!, G + 4.7 * h.s!, h.z, 0xb0b0c8, 1.8);
  d.pines(side(d.count(260), 24, 120, -40, 250, G, 2.2, 4.4));
  d.mounds(side(d.count(120), 10, 100, -40, 250, G, 2, 7).map((i) => ({ ...i, sy: i.s! * 0.35 })));
  d.rocks(side(d.count(50), 20, 90, -40, 250, G, 1.5, 5));
  d.crystals(side(d.count(40), 12, 60, -30, 240, G, 1, 3.4, () => ({ c: d.pick(GLOW) })));
  d.presents(side(d.count(70), 11, 18, -20, 235, G, 1, 2.2, () => ({ c: d.pick(GIFT) })));
  d.snowmen(side(d.count(30), 11, 20, -20, 235, G, 1.6, 2.6));
  // street lamps and cross-street string lights
  const lampZ: number[] = []; for (let z = -20; z < 235; z += 10 / Math.max(0.5, Q.detail)) lampZ.push(z);
  const lamps: Item[] = [], bulbs: Item[] = [];
  lampZ.forEach((z, k) => {
    for (const sx of [-9, 9]) lamps.push({ x: sx, y: G, z, sy: 3.2, sx: 1.2, sz: 1.2 });
    if (k % 2 === 0) for (let b = 0; b <= 14; b++) { const t = b / 14; bulbs.push({ x: -9 + 18 * t, y: G + 9.8 - Math.sin(t * Math.PI) * 1.3, z, c: GLOW[(k + b) % 5] }); }
  });
  d.lamps(lamps); d.bulbs(bulbs, 0.16);
  // floating lanterns in the sky
  const lant: Item[] = Array.from({ length: d.count(140) }, () => ({ x: d.r(-60, 60), y: d.r(6, 36), z: d.r(-30, 240), s: d.r(0.5, 1.2), c: d.pick([0xffb36b, 0xff7a7a, 0xffe08a]) }));
  d.inst(new THREE.SphereGeometry(0.4, 8, 6), glow(0xffffff), lant, { cast: false });
  d.fireflies(d.count(260), 0, -2, 100, 40, 28, 140, 0xffd9a0, 0.34, w);
}

export function detailFactory(w: World) {
  const d = new Deco(w.scene, 51);
  platformDetail(w, d);
  const G = -10;
  // forward section runs along -Z (x~0), side section along +X (z~-67)
  const zone = (): { x: number; z: number; fwd: boolean } => {
    if (d.rng() < 0.45) { const sd = d.rng() < 0.5 ? -1 : 1; return { x: sd * d.r(7, 22), z: d.r(12, -75), fwd: true }; }
    const sd = d.rng() < 0.5 ? -1 : 1; return { x: d.r(0, 150), z: -67 + sd * d.r(8, 26), fwd: false };
  };
  const pipes: Item[] = [], vp: Item[] = [], tanks: Item[] = [], beams: Item[] = [], cols: Item[] = [], crates: Item[] = [], lights: Item[] = [], gears: Item[] = [];
  for (let i = 0; i < d.count(150); i++) { const p = zone(); const L = d.r(6, 22), y = d.r(2, 16); pipes.push({ x: p.x, y, z: p.z, sx: L, sy: 1, sz: 1, ry: p.fwd ? Math.PI / 2 : 0 }); }
  for (let i = 0; i < d.count(70); i++) { const p = zone(); vp.push({ x: p.x, y: G, z: p.z, sx: d.r(0.6, 1.6), sy: d.r(10, 26), sz: d.r(0.6, 1.6) }); }
  for (let i = 0; i < d.count(60); i++) { const p = zone(); tanks.push({ x: p.x, y: G, z: p.z, sx: d.r(2, 4), sy: d.r(7, 16), sz: d.r(2, 4) }); }
  for (let i = 0; i < d.count(90); i++) { const p = zone(); beams.push(p.fwd ? { x: 0, y: d.r(15, 24), z: p.z, sx: d.r(26, 40), sy: 0.7, sz: 0.7 } : { x: p.x, y: d.r(15, 24), z: -67, sx: 0.7, sy: 0.7, sz: d.r(26, 40) }); }
  for (let i = 0; i < d.count(100); i++) { const p = zone(); cols.push({ x: p.x, y: G, z: p.z, sx: 0.9, sy: d.r(14, 32), sz: 0.9 }); }
  for (let i = 0; i < d.count(150); i++) { const p = zone(); const s = d.r(1.5, 4); for (let k = 0; k < 3; k++) crates.push({ x: p.x + d.r(-1.5, 1.5), y: G + k * s, z: p.z + d.r(-1.5, 1.5), sx: s, sy: s, sz: s, ry: d.rng() * 6 }); }
  for (let i = 0; i < d.count(120); i++) { const p = zone(); lights.push({ x: p.x, y: d.r(3, 26), z: p.z, s: d.r(0.25, 0.5), c: d.pick([0xff3b3b, 0xffb42a, 0x3bff7a]) }); }
  for (let i = 0; i < d.count(26); i++) { const p = zone(); gears.push({ x: p.x, y: d.r(8, 24), z: p.fwd ? p.z : -67 - 24, s: d.r(2, 6), ry: 0 }); }
  d.pipes(pipes); d.vpipes(vp); d.tanks(tanks); d.beams(beams); d.beams(cols); d.crates(crates); d.bulbs(lights, 0.45); d.gears(gears);
  for (let i = 0; i < Math.min(8, d.count(8)); i++) { const p = zone(); w.emitter(p.x, G + 12, p.z, 0xe8e8f0, 3); }
  d.fireflies(d.count(160), 60, 0, -50, 90, 14, 40, 0xffa84a, 0.26, w);
}

export function detailBoss(w: World) {
  const d = new Deco(w.scene, 67);
  platformDetail(w, d);
  const G = -12;
  d.spikes(onGround(d, d.count(240), 20, 85, G, 1, 2).map((i) => ({ ...i, sx: i.s! * d.r(0.8, 2), sy: d.r(6, 28), sz: i.s! * d.r(0.8, 2) })));
  d.crystals(onGround(d, d.count(130), 16, 70, G, 1.4, 4.2).map((i) => ({ ...i, c: d.pick(GLOW) })));
  d.pines(onGround(d, d.count(170), 34, 110, G, 2.2, 4.6));
  d.mounds(onGround(d, d.count(90), 20, 100, G, 3, 8).map((i) => ({ ...i, sy: i.s! * 0.4 })));
  d.rocks(onGround(d, d.count(60), 18, 80, G, 2, 6));
  const sh = d.shards(Array.from({ length: d.count(110) }, () => { const p = d.ring(24, 56); return { x: p.x, y: d.r(4, 32), z: p.z, s: d.r(0.8, 3), ry: d.rng() * 6 }; }));
  if (sh) w.spinner(sh, 'y', 0.04);
  d.fireflies(d.count(320), 0, 0, 0, 40, 18, 40, 0xff7ad9, 0.34, w);
  d.fireflies(d.count(200), 0, 0, 0, 40, 18, 40, 0x6fe8ff, 0.3, w);
}

export function applyDetail(w: World) {
  const fn = { hub: detailHub, candy: detailCandy, chimney: detailChimney, factory: detailFactory, boss: detailBoss }[w.meta.id as 'hub'];
  fn?.(w);
}
