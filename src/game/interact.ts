import * as THREE from 'three';
import type { World } from './world';
import type { Player } from './player';

export interface InteractResult { finished: boolean; portal: string | null; lockedPortal: string | null }

/** Everything the player touches or attacks. */
export function interact(w: World, p: Player, dt: number): InteractResult {
  const res: InteractResult = { finished: false, portal: null, lockedPortal: null };
  if (p.dead) return res;
  const center = new THREE.Vector3(p.pos.x, p.pos.y + 0.9, p.pos.z);

  // pit
  if (p.pos.y < w.meta.killY) { p.die('fall'); return res; }

  // collectibles
  for (const c of w.collects) {
    if (c.taken) continue;
    const d = c.pos.distanceTo(center);
    if (c.kind === 'hat') {
      if (c.age > 0.7 && d < 1.3) { c.taken = true; w.scene.remove(c.mesh); p.hat = true; w.ev.sfx('hat'); }
      continue;
    }
    if (d < (c.kind === 'light' ? 1.15 : 1.5)) {
      c.taken = true; w.scene.remove(c.mesh);
      if (c.kind === 'light') { w.lights++; p.collectLights(1); w.ev.sfx('light'); w.particles.burst(c.pos, 0xffd23f, 3, 2, 2); }
      else if (c.kind === 'gift') { w.gifts++; w.ev.sfx('gift'); w.ev.msg(`Gift ${w.gifts}/${w.totalGifts}`, 1.2); w.particles.burst(c.pos, 0xd6203a, 12, 4, 3); }
      else if (c.kind === 'star') { w.star = true; w.ev.sfx('star'); w.ev.msg('GOLDEN STAR!', 2); w.particles.burst(c.pos, 0xffd23f, 30, 6, 4); }
    }
  }

  // checkpoint crates by proximity (spin / run past)
  for (const s of w.solids) {
    const c = s.crate;
    if (!c || c.broken) continue;
    if (c.type === 'check' && !c.active) {
      if (p.pos.x + p.hx + 0.5 > s.min.x && p.pos.x - p.hx - 0.5 < s.max.x && p.pos.z + p.hx + 0.5 > s.min.z && p.pos.z - p.hx - 0.5 < s.max.z && p.pos.y < s.max.y + 0.5 && p.pos.y + p.h > s.min.y) w.activateCheckpoint(s);
    } else if (p.spinT > 0 && c.type !== 'check') {
      const d = Math.hypot(s.c.x - p.pos.x, s.c.z - p.pos.z);
      if (d < 2.2 && Math.abs(s.c.y - (p.pos.y + 0.8)) < 1.6) { if (c.type === 'boom') w.explode(s); else w.breakCrate(s); }
    } else if (p.rolling && c.type !== 'check') {
      const d = Math.hypot(s.c.x - p.pos.x, s.c.z - p.pos.z);
      if (d < 1.2 * p.rollSize + 0.6 && Math.abs(s.c.y - (p.pos.y + 0.6)) < 1.3) { if (c.type === 'boom') w.explode(s); else w.breakCrate(s); }
    }
  }

  // enemies
  for (const e of w.enemies) {
    if (e.state === 'dead') continue;
    const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z;
    const dist = Math.hypot(dx, dz);
    const vOverlap = p.pos.y < e.pos.y + e.h && p.pos.y + p.h > e.pos.y;
    if (p.spinT > 0 && dist < 2.3 && Math.abs(p.pos.y - e.pos.y) < 2) {
      if (e.kind === 'nut') { if (e.state !== 'stunned') { e.state = 'stunned'; e.t = 0; w.ev.sfx('stomp'); w.particles.burst(e.pos, 0xffd23f, 6, 3, 2); } }
      else w.killEnemy(e);
      continue;
    }
    if (dist < e.r + p.hx && vOverlap) {
      if (p.rolling) { w.killEnemy(e); continue; }
      const above = p.vel.y < 0 && p.pos.y > e.pos.y + e.h * 0.55;
      if (above) { w.killEnemy(e); p.vel.y = 11; p.ground = null; p.jumps = 1; continue; }
      if (e.state !== 'stunned') p.hurt(e.pos);
    }
  }

  // hazards
  for (const h of w.hazards) {
    if (p.pos.x + p.hx > h.min.x && p.pos.x - p.hx < h.max.x && p.pos.y + p.h > h.min.y && p.pos.y < h.max.y && p.pos.z + p.hx > h.min.z && p.pos.z - p.hx < h.max.z) {
      if (h.kind === 'fire') { p.heat(dt); if (Math.random() < 0.3) w.particles.burst(p.pos.clone().add(new THREE.Vector3(0, 1, 0)), 0x9fd4ff, 1, 1, 2); }
      else p.hurt(h.c);
    }
  }

  // goal
  if (w.goal) {
    const g = w.goal;
    if (Math.hypot(p.pos.x - g.pos.x, p.pos.z - g.pos.z) < g.r && Math.abs(p.pos.y - g.pos.y) < 4) res.finished = true;
  }
  // hub portals
  for (const po of w.portals) {
    if (Math.hypot(p.pos.x - po.pos.x, p.pos.z - po.pos.z) < 2.3 && Math.abs(p.pos.y - po.pos.y) < 3) {
      if (po.locked) res.lockedPortal = po.id; else res.portal = po.id;
    }
  }
  return res;
}
