import * as THREE from 'three';
import { IS_TOUCH } from '../engine/touch';
import type { World } from './world';
import type { Player } from './player';

export interface GuideHost {
  world: World; player: Player; camera: THREE.PerspectiveCamera;
  state: string; trans: unknown; levelId: string;
  save: { tutorialDone?: boolean; seen?: string[]; levels: Record<string, { done: boolean }>; settings: { marker?: boolean } };
  persist(): void; sfx(n: string): void;
}

const PORTALS: [string, string][] = [['candy', 'Candy Cane Canyon'], ['chimney', 'Chimney Chase'], ['factory', 'Toy Factory Frenzy'], ['boss', 'The Frost Baron']];
const k = (keys: string, touch: string) => (IS_TOUCH ? touch : keys);

interface Step { id: string; title: string; text: () => string; done: (p: Player, start: THREE.Vector3) => boolean }
const STEPS: Step[] = [
  { id: 'move', title: 'Move', text: () => k('Move with W A S D or the arrow keys.', 'Drag on the left side of the screen to move.'), done: (p, s) => Math.hypot(p.pos.x - s.x, p.pos.z - s.z) > 4 },
  { id: 'jump', title: 'Jump', text: () => k('Press SPACE to jump.', 'Tap JUMP.'), done: (p) => p.jumps >= 1 || !p.ground },
  { id: 'double', title: 'Double jump', text: () => k('Press SPACE again in mid-air for a double jump.', 'Tap JUMP again in mid-air.'), done: (p) => p.jumps >= 2 && !p.ground },
  { id: 'spin', title: 'Spin', text: () => k('Press J to spin. It breaks crates and knocks out enemies.', 'Tap SPIN. It breaks crates and knocks out enemies.'), done: (p) => p.spinT > 0 },
  { id: 'roll', title: 'Roll', text: () => k('Press K to roll. You crush crates and enemies on the way.', 'Tap ROLL. You crush crates and enemies on the way.'), done: (p) => p.rolling },
  { id: 'pound', title: 'Ground pound', text: () => k('Jump, then press K in the air to slam down.', 'Jump, then tap ROLL in the air to slam down.'), done: (p) => p.pounding },
];

/** First-meeting tips keyed by what is near the player. */
const TIPS: { id: string; text: string; test: (w: World, p: Player) => boolean }[] = [
  ...(['ginger', 'plush', 'monkey', 'deer', 'horse', 'dragon'] as const).map((kind) => ({ id: `e_${kind}`, text: kind === 'ginger' ? 'Gingerbread guard! Jump on its head or spin to crumble it.' : 'Toy on patrol! Stomp it, spin into it or roll through it.', test: (w: World, p: Player) => near(w, p, kind, 13) })),
  { id: 'e_nut', text: 'Nutcracker! A spin only stuns it. Then jump on it.', test: (w, p) => near(w, p, 'nut', 13) },
  { id: 'e_yeti', text: 'Snow beast! Spin to stun it, then jump on its head.', test: (w, p) => near(w, p, 'yeti', 14) },
  { id: 'e_jack', text: 'Jack-in-the-box! Jump on it when it drops down.', test: (w, p) => near(w, p, 'jack', 13) },
  { id: 'e_wind', text: 'Wind-up robot! It chases you when you get close.', test: (w, p) => near(w, p, 'wind', 13) },
  { id: 'e_train', text: 'Toy train! It rushes back and forth. Jump over or stomp it.', test: (w, p) => near(w, p, 'train', 13) },
  { id: 'h_fire', text: 'Fire melts you! Do not stay in it. Hot cocoa warms you back up.', test: (w, p) => w.hazards.some((h) => h.kind === 'fire' && dist(h.c, p) < 14) },
  { id: 'h_spike', text: 'Ice spikes hurt. Jump over them.', test: (w, p) => w.hazards.some((h) => h.kind === 'spike' && dist(h.c, p) < 14) },
  { id: 'h_piston', text: 'Pistons crush! Time your run between the slams.', test: (w, p) => w.hazards.some((h) => h.kind === 'piston' && dist(h.c, p) < 14) },
  { id: 'c_orn', text: 'Ornament crates hold lights. Spin or roll into them, or jump on them.', test: (w, p) => crate(w, p, 'orn') },
  { id: 'c_boom', text: 'Boom crate! Step back after you touch it.', test: (w, p) => crate(w, p, 'boom') },
  { id: 'c_check', text: 'Bell crate: a checkpoint. Touch it to save your spot.', test: (w, p) => crate(w, p, 'check') },
  { id: 'c_shield', text: 'Shield crate! It blocks one hit.', test: (w, p) => crate(w, p, 'shield') },
  { id: 'c_life', text: 'Heart crate: an extra life!', test: (w, p) => crate(w, p, 'life') },
  { id: 's_spring', text: 'Springs launch you high. Hold JUMP for extra height.', test: (w, p) => w.springs.some((s) => dist(s.pos, p) < 12) },
  { id: 'p_crumble', text: 'This ice cracks when you stand on it. Keep moving!', test: (w, p) => w.solids.some((s) => s.crumble && dist(s.c, p) < 12) },
  { id: 'p_syrup', text: 'Sticky syrup slows you down. Jump to keep your speed!', test: (w, p) => w.solids.some((s) => s.kind === 'ginger' && Math.abs(s.c.x - p.pos.x) < s.s.x / 2 + 6 && Math.abs(s.c.z - p.pos.z) < s.s.z / 2 + 6 && Math.abs(s.max.y - p.pos.y) < 3) },
  { id: 'w_wind', text: 'Wind gusts push you sideways. Watch the streaks and stay away from the edge!', test: (w, p) => w.winds.some((q) => p.pos.x > q.x0 - 6 && p.pos.x < q.x1 + 6 && p.pos.z > q.z0 - 6 && p.pos.z < q.z1 + 6 && Math.abs(p.pos.y - q.y0) < 4) },
  { id: 'v_vent', text: 'Steam vents blast you upward when they glow. Time it and ride the steam!', test: (w, p) => w.vents.some((v) => dist(v.pos, p) < 9 && Math.abs(v.pos.y - p.pos.y) < 4) },
  { id: 'e_plush2', text: 'The plush cat crouches before it pounces. Jump or sidestep, then hit it while it is dazed.', test: (w, p) => w.enemies.some((e) => e.kind === 'plush' && e.mode === 'crouch' && dist(e.pos, p) < 10) },
  { id: 'e_yeti2', text: 'The snow beast roars, then charges in a straight line. Dodge sideways!', test: (w, p) => w.enemies.some((e) => e.kind === 'yeti' && e.mode === 'roar' && dist(e.pos, p) < 14) },
  { id: 'e_jack2', text: 'The box shakes, then the clown pops out. Stomp it while it is up!', test: (w, p) => w.enemies.some((e) => e.kind === 'jack' && e.mode === 'shake' && dist(e.pos, p) < 12) },
  { id: 'p_pad', text: 'Boost pad! Run over it for a burst of speed.', test: (w, p) => w.pads.some((q) => p.pos.x > q.x0 - 5 && p.pos.x < q.x1 + 5 && p.pos.z > q.z0 - 8 && p.pos.z < q.z1 + 8 && Math.abs(p.pos.y - q.y) < 3) },
  { id: 'g_big', text: 'Golden sparkle: worth 5 lights! They hide in risky spots.', test: (w, p) => w.collects.some((c) => c.kind === 'light' && (c.val ?? 1) > 1 && !c.taken && dist(c.pos, p) < 11) },
  { id: 'b_boulder', text: 'RUN! The giant snowball is rolling after you.', test: (w) => !!w.boulder },
  { id: 'g_gift', text: 'Gifts hide off the main path. Look in corners and on high ledges.', test: (w, p) => w.collects.some((c) => c.kind === 'gift' && !c.taken && dist(c.pos, p) < 10) },
  { id: 'g_star', text: 'A golden star! Collecting it gives bonus completion.', test: (w, p) => w.collects.some((c) => c.kind === 'star' && !c.taken && dist(c.pos, p) < 12) },
];
function dist(a: { x: number; z: number; y?: number }, p: Player) { return Math.hypot(a.x - p.pos.x, a.z - p.pos.z); }
function near(w: World, p: Player, kind: string, r: number) { return w.enemies.some((e) => e.kind === kind && e.state !== 'dead' && dist(e.pos, p) < r && Math.abs(e.pos.y - p.pos.y) < 6); }
function crate(w: World, p: Player, type: string) { return w.solids.some((s) => s.crate && s.crate.type === type && !s.crate.broken && dist(s.c, p) < 12 && Math.abs(s.c.y - p.pos.y) < 5); }

export class Guide {
  private box = document.createElement('div');
  private ttl = document.createElement('b'); private txt = document.createElement('span'); private skip = document.createElement('i');
  private marker = document.createElement('div'); private mText = document.createElement('span'); private mArrow = document.createElement('em');
  private step = -1; private start = new THREE.Vector3(); private stepWait = 0; private doneT = 0;
  private tipT = 0; private tipCheck = 0; private queue: string | null = null;
  active = false;
  private v = new THREE.Vector3();

  constructor(private h: GuideHost) {
    this.box.id = 'coach'; this.box.className = 'hidden';
    this.box.append(this.ttl, this.txt, this.skip);
    this.skip.textContent = IS_TOUCH ? 'Skip' : 'Skip (T)';
    this.skip.addEventListener('pointerdown', (e) => { e.preventDefault(); this.end(); });
    document.body.appendChild(this.box);
    this.marker.id = 'marker'; this.marker.className = 'hidden'; this.marker.append(this.mArrow, this.mText);
    document.body.appendChild(this.marker);
    addEventListener('keydown', (e) => { if (e.code === 'KeyT' && this.active) this.end(); });
  }

  /** Begin the guided tutorial (first run, or replayed from the pause menu). */
  startTutorial() {
    this.active = true; this.step = 0; this.stepWait = 0.6; this.doneT = 0; this.start.copy(this.h.player.pos); this.show();
  }
  maybeStart() { if (!this.h.save.tutorialDone && this.h.levelId === 'hub') this.startTutorial(); }
  private end() { this.active = false; this.step = -1; this.h.save.tutorialDone = true; this.h.persist(); this.box.className = 'hidden'; }
  private show() {
    const s = STEPS[this.step];
    this.box.className = 'tut'; this.ttl.textContent = `Tutorial ${this.step + 1}/${STEPS.length}: ${s.title}`; this.txt.textContent = s.text();
  }
  private tip(text: string) { this.tipT = 5.5; this.box.className = 'tip'; this.ttl.textContent = 'Tip'; this.txt.textContent = text; this.skip.textContent = ''; }

  update(dt: number) {
    const h = this.h;
    const playing = (h.state === 'hub' || h.state === 'level') && !h.trans;
    this.box.style.visibility = h.state === 'pause' ? 'hidden' : '';
    if (!playing) { if (this.box.className !== 'hidden' && h.state !== 'pause') this.box.className = 'hidden'; return; }
    if (this.active) {
      this.skip.textContent = IS_TOUCH ? 'Skip' : 'Skip (T)';
      if (this.step >= STEPS.length) { // celebration
        this.doneT -= dt; if (this.doneT <= 0) this.end(); return;
      }
      if (this.stepWait > 0) { this.stepWait -= dt; return; }
      if (STEPS[this.step].done(h.player, this.start)) {
        h.sfx('gift'); this.step++; this.stepWait = 0.9;
        if (this.step >= STEPS.length) { this.box.className = 'tut'; this.ttl.textContent = 'Nice moves!'; this.txt.textContent = 'Walk into a glowing portal to start your first level.'; this.doneT = 5; h.save.tutorialDone = true; h.persist(); }
        else { this.start.copy(h.player.pos); this.show(); }
      }
      return;
    }
    if (this.tipT > 0) { this.tipT -= dt; if (this.tipT <= 0) this.box.className = 'hidden'; return; }
    this.tipCheck -= dt; if (this.tipCheck > 0) return; this.tipCheck = 0.35;
    const seen = (h.save.seen ??= []);
    for (const t of TIPS) {
      if (seen.includes(t.id)) continue;
      let hit = false; try { hit = t.test(h.world, h.player); } catch { hit = false; }
      if (hit) { seen.push(t.id); h.persist(); this.tip(t.text); break; }
    }
  }

  /** Objective marker: where to go next. */
  updateMarker() {
    const h = this.h, w = h.world;
    let target: THREE.Vector3 | null = null, label = '';
    const playing = (h.state === 'hub' || h.state === 'level') && !h.trans;
    if (playing && h.save.settings.marker !== false && !this.active) {
      if (h.levelId === 'hub') {
        for (const [id, name] of PORTALS) { const po = w.portals.find((q) => q.id === id); if (po && !po.locked && !h.save.levels[id]?.done) { target = po.pos.clone().setY(po.pos.y + 3.2); label = name; break; } }
      } else if (w.goal) { target = w.goal.pos.clone().setY(w.goal.pos.y + 6.5); label = 'FINISH'; }
      else if (w.boss && !w.boss.dead) { target = w.boss.group.position.clone().setY(w.boss.group.position.y + 6); label = 'FROST BARON'; }
    }
    if (!target) { this.marker.className = 'hidden'; return; }
    const d = Math.hypot(target.x - h.player.pos.x, target.z - h.player.pos.z);
    this.v.copy(target).project(h.camera);
    const behind = this.v.z > 1;
    let x = (this.v.x * 0.5 + 0.5) * innerWidth, y = (-this.v.y * 0.5 + 0.5) * innerHeight;
    if (behind) { x = innerWidth - x; y = innerHeight - y; }
    const m = 54, off = behind || x < m || x > innerWidth - m || y < m + 40 || y > innerHeight - m - 30;
    if (!off && d < 7) { this.marker.className = 'hidden'; return; }
    x = Math.min(innerWidth - m, Math.max(m, x)); y = Math.min(innerHeight - m - 30, Math.max(m + 40, y));
    this.marker.className = off ? 'edge' : '';
    this.marker.style.transform = `translate(${x}px,${y}px)`;
    this.mText.textContent = `${label}  ${Math.round(d)}m`;
    if (off) { const a = Math.atan2(y - innerHeight / 2, x - innerWidth / 2); this.mArrow.style.transform = `rotate(${a + Math.PI / 2}rad)`; } else this.mArrow.style.transform = 'rotate(180deg)';
  }
}
