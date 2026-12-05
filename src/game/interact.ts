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
      if (c.age > 0.7 && d < 4 && d >= 1.3) { c.pos.lerp(center, 0.18); c.vel?.set(0, 0, 0); c.mesh.position.copy(c.pos); }
      if (c.age > 0.7 && d < 1.3) { c.taken = true; w.scene.remove(c.mesh); p.hat = true; w.ev.sfx('hat'); }
      continue;
    }
    if (d < (c.kind === 'light' ? 1.15 : 1.5)) {
      c.taken = true; w.scene.remove(c.mesh);
      if (c.kind === 'cocoa') { p.heal(); w.particles.burst(c.pos, 0xffffff, 14, 4, 3); w.popup(c.pos, 'WARM!', '#ffb36b'); }
      else if (c.kind === 'light' && c.val && c.val > 1) { w.lights += c.val; p.collectLights(c.val); w.ev.sfx('gift'); w.popup(c.pos, `+${c.val}`, '#ffd23f'); w.particles.burst(c.pos, 0xffd23f, 18, 5, 3); }
      else if (c.kind === 'light') { w.lightStreak = w.time - w.lastLightT < 0.7 ? Math.min(w.lightStreak + 1, 12) : 0; w.lastLightT = w.time; w.lights++; p.collectLights(1); w.ev.sfx('light', w.lightStreak); w.particles.burst(c.pos, 0xffd23f, 3, 2, 2); }
      else if (c.kind === 'gift') { w.gifts++; if (!p.hat) { p.hat = true; w.ev.msg('Gift: hat restored!', 1.4); } else p.collectLights(5); w.ev.sfx('gift'); w.ev.msg(`Gift ${w.gifts}/${w.totalGifts}`, 1.2); w.particles.burst(c.pos, 0xd6203a, 12, 4, 3); }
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
    if (e.state === 'dead' || e.passive) continue;
    const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z;
    const dist = Math.hypot(dx, dz);
    const vOverlap = p.pos.y < e.pos.y + e.h && p.pos.y + p.h > e.pos.y;
    if (p.spinT > 0 && dist < 2.3 && Math.abs(p.pos.y - e.pos.y) < 2) {
      if (e.kind === 'nut' || e.kind === 'yeti') { if (e.state !== 'stunned') { e.state = 'stunned'; e.t = 0; w.ev.sfx('stomp'); w.particles.burst(e.pos, 0xffd23f, 6, 3, 2); } }
      else w.killEnemy(e);
      continue;
    }
    if (dist < e.r + p.hx && vOverlap) {
      if (p.rolling) { w.killEnemy(e); continue; }
      const above = p.vel.y < 0 && p.pos.y > e.pos.y + e.h * 0.55;
      if (above) { w.killEnemy(e); p.vel.y = p.jumpHeld ? 14 : 11; p.ground = null; p.jumps = 1; continue; }
      if (e.state !== 'stunned') p.hurt(e.pos, 'enemy');
    }
  }

  // springs
  for (const s of w.springs) {
    if (Math.hypot(p.pos.x - s.pos.x, p.pos.z - s.pos.z) < 0.95 && p.pos.y > s.pos.y - 0.15 && p.pos.y < s.pos.y + 0.8 && p.vel.y <= 1) {
      p.vel.y = s.power; p.ground = null; p.jumps = 1; p.jumping = false; s.anim = 1; w.ev.sfx('boing'); p.pounding = false;
      w.particles.burst(s.pos, 0xff4060, 8, 3, 2);
    }
  }

  // hazards
  for (const h of w.hazards) {
    if (p.pos.x + p.hx > h.min.x && p.pos.x - p.hx < h.max.x && p.pos.y + p.h > h.min.y && p.pos.y < h.max.y && p.pos.z + p.hx > h.min.z && p.pos.z - p.hx < h.max.z) {
      if (h.kind === 'fire') { p.heat(dt); if (Math.random() < 0.3) w.particles.burst(p.pos.clone().add(new THREE.Vector3(0, 1, 0)), 0x9fd4ff, 1, 1, 2); }
      else p.hurt(h.c, h.kind);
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
