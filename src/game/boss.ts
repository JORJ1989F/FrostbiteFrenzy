import * as THREE from 'three';
import { mat, flat, glow } from '../engine/materials';
import type { World } from './world';

interface Shard { mesh: THREE.Mesh; vel: THREE.Vector3; life: number }
interface Wave { mesh: THREE.Mesh; r: number }
interface Icicle { mesh: THREE.Mesh; ring: THREE.Mesh; x: number; z: number; t: number; hit: boolean }

type State = 'intro' | 'attack' | 'fall' | 'recover' | 'dead';
type Atk = 'shards' | 'slam' | 'rain';

export class Boss {
  group = new THREE.Group();
  hp = 6;
  maxHp = 6;
  state: State = 'intro';
  t = 0;
  dead = false;
  onDefeated: (() => void) | null = null;
  private pos = new THREE.Vector3(0, 4, -7);
  private shards: Shard[] = [];
  private waves: Wave[] = [];
  private icicles: Icicle[] = [];
  private atkQueue: Atk[] = [];
  private atk: Atk | null = null;
  private atkT = 0;
  private fired = 0;
  private slamStage = 0;
  private rainAcc = 0;
  private core: THREE.Mesh;
  private doneTimer = 0;
  private arms: THREE.Mesh[] = [];
  private aura: THREE.Mesh;
  private parts: { m: THREE.Mesh; orig: THREE.Material | THREE.Material[] }[] = [];
  private flashT = 0;
  private boomDone = false;

  constructor(world: World) {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.25, 3.2, 7), mat('baron')); body.position.y = 1.6; this.group.add(body);
    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 0), mat('baron')); head.position.y = 3.7; this.group.add(head);
    for (let i = 0; i < 5; i++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.9, 4), glow(0xbff0ff));
      const a = (i / 5) * Math.PI * 2; c.position.set(Math.cos(a) * 0.65, 4.55, Math.sin(a) * 0.65); c.rotation.z = -Math.cos(a) * 0.3; c.rotation.x = Math.sin(a) * 0.3; this.group.add(c);
    }
    for (const sx of [-0.35, 0.35]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.1), glow(0xff3030)); e.position.set(sx, 3.75, 0.85); this.group.add(e); }
    for (const sx of [-1.9, 1.9]) { const a = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 0), mat('baron')); a.position.set(sx, 2.4, 0.3); this.arms.push(a); this.group.add(a); }
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.1, 6, 10), glow(0xffd23f)); crown.rotation.x = Math.PI / 2; crown.position.y = 4.3; this.group.add(crown);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const sp = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.4, 4), glow(0xffd23f)); sp.position.set(Math.cos(a) * 0.7, 4.55, Math.sin(a) * 0.7); this.group.add(sp); }
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; const r = new THREE.Mesh(new THREE.ConeGeometry(0.25, 1.0, 4), glow(0xbff0ff)); r.position.set(Math.cos(a) * 1.0, 2.9 + (i % 2) * 0.3, Math.sin(a) * 0.9 - 0.1); r.rotation.z = -Math.cos(a) * 0.9; r.rotation.x = Math.sin(a) * 0.9; this.group.add(r); }
    for (const sx of [-1, 1]) { for (let k = 0; k < 3; k++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.5, 4), glow(0xbff0ff)); f.position.set(sx * (1.9 + (k - 1) * 0.28), 2.0, 0.65); f.rotation.x = Math.PI / 2 + 0.2; this.group.add(f); } }
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.1), flat(0x10131c)); mouth.position.set(0, 3.45, 0.88); this.group.add(mouth);
    for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 4), flat(0xeaf8ff)); t.rotation.x = Math.PI; t.position.set(-0.18 + i * 0.12, 3.5, 0.9); this.group.add(t); }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), glow(0xff3030)); gem.position.set(0, 1.2, 1.05); this.group.add(gem);
    const cape = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.8, 0.1), flat(0x2a3a8a)); cape.position.set(0, 1.9, -0.8); this.group.add(cape);
    this.core = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), glow(0xffd23f)); this.core.position.set(0, 2.2, 0.8); this.core.visible = false; this.group.add(this.core);
    this.aura = new THREE.Mesh(new THREE.TorusGeometry(3, 0.16, 4, 16), glow(0xffd23f)); this.aura.rotation.x = Math.PI / 2; this.aura.visible = false; world.scene.add(this.aura);
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) this.parts.push({ m, orig: m.material }); });
    this.group.scale.setScalar(1.25);
    this.group.position.copy(this.pos);
    world.scene.add(this.group);
    world.ev.msg('The Frost Baron stole the Christmas lights!', 3); world.ev.sfx('sting');
  }

  get phase() { return this.hp > 4 ? 1 : this.hp > 2 ? 2 : 3; }

  private queueAttacks() {
    const p = this.phase;
    this.atkQueue = p === 1 ? ['shards', 'shards'] : p === 2 ? ['shards', 'slam', 'rain'] : ['rain', 'slam', 'shards', 'slam'];
  }

  hurtBoss(world: World, how: string) {
    if (this.state !== 'fall') return;
    this.hp--; this.flashT = 0.18;
    world.ev.sfx('bossHurt'); world.ev.shake(0.7); world.ev.flash('rgba(255,255,255,0.35)');
    if (this.hp > 0 && world.collects.filter((c) => c.kind === 'cocoa' && !c.taken).length < 2) world.cocoa((Math.random() - 0.5) * 16, 0, 3 + Math.random() * 7);
    world.particles.burst(this.pos.clone().add(new THREE.Vector3(0, 2, 0)), 0xbff0ff, 30, 8, 5);
    this.core.visible = false;
    void how;
    if (this.hp <= 0) { this.state = 'dead'; this.t = 0; world.ev.msg('The Frost Baron melts away!', 3); }
    else { this.state = 'recover'; this.t = 0; world.ev.msg(this.hp === 4 || this.hp === 2 ? 'He is getting angry!' : 'Hit!', 1.2); }
  }

  update(dt: number, world: World) {
    const p = world.player;
    this.t += dt;
    world.ev.tempo(1 + (this.phase - 1) * 0.1);
    // fog/sky mood shifts as the fight escalates
    const fogCol = new THREE.Color(this.phase === 1 ? 0x0d1b3f : this.phase === 2 ? 0x2a1450 : 0x4a1030);
    (world.scene.fog as THREE.Fog).color.lerp(fogCol, Math.min(1, dt * 0.8));
    (world.scene.background as THREE.Color).copy((world.scene.fog as THREE.Fog).color);
    this.aura.visible = this.state === 'fall' && !this.dead;
    if (this.aura.visible) { this.aura.position.set(this.pos.x, 0.25, this.pos.z); this.aura.rotation.z += dt * 3; this.aura.scale.setScalar(1 + Math.sin(world.time * 8) * 0.08); }
    if (this.flashT > 0) {
      this.flashT -= dt;
      const white = glow(0xffffff);
      this.parts.forEach(({ m, orig }) => { m.material = this.flashT > 0 ? white : orig; });
    }
    const target = new THREE.Vector3(p.pos.x, 0, p.pos.z);
    // face the player
    this.group.rotation.y = Math.atan2(target.x - this.pos.x, target.z - this.pos.z);
    this.arms.forEach((a, i) => { a.rotation.y += dt * 2; a.position.y = 2.4 + Math.sin(world.time * 3 + i * 3) * 0.2; });

    switch (this.state) {
      case 'intro':
        this.pos.y = 4 + Math.sin(this.t * 2) * 0.3;
        if (this.t > 2.8) { this.state = 'attack'; this.t = 0; this.queueAttacks(); this.atk = null; }
        break;
      case 'attack': this.doAttack(dt, world); break;
      case 'fall': {
        // drop to the arena center and become vulnerable
        const gy = 0;
        this.pos.x += (0 - this.pos.x) * Math.min(1, dt * 4);
        this.pos.z += (-2 - this.pos.z) * Math.min(1, dt * 4);
        this.pos.y += (gy - this.pos.y) * Math.min(1, dt * 6);
        this.core.visible = Math.floor(world.time * 6) % 2 === 0;
        this.group.rotation.z = Math.sin(this.t * 6) * 0.08;
        // damage check
        const d = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
        const hitBySpin = p.spinT > 0 && d < 3.0 && Math.abs(p.pos.y - this.pos.y) < 2.5;
        const hitByRoll = p.rolling && d < 2.4;
        const hitByPound = p.poundT > 0 && d < 3.4;
        const hitByStomp = p.vel.y < 0 && p.pos.y > this.pos.y + 2.2 && p.pos.y < this.pos.y + 5.2 && d < 1.7;
        if (this.t > 0.5 && (hitBySpin || hitByRoll || hitByStomp || hitByPound)) {
          if (hitByStomp) p.vel.y = 12;
          this.hurtBoss(world, hitBySpin ? 'spin' : 'other');
        } else if (this.t > 5.5) { this.state = 'recover'; this.t = 0; this.core.visible = false; world.ev.msg('Too slow!', 1); }
        break;
      }
      case 'recover':
        this.group.rotation.z = 0;
        this.pos.y += (4 - this.pos.y) * Math.min(1, dt * 3);
        if (this.t > 1.2) { this.state = 'attack'; this.t = 0; this.queueAttacks(); this.atk = null; }
        break;
      case 'dead':
        this.group.rotation.z += dt * 3;
        this.group.scale.multiplyScalar(1 - dt * 0.5);
        if (Math.floor(this.t * 10) !== Math.floor((this.t - dt) * 10)) world.particles.burst(this.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, 2 + Math.random() * 2, (Math.random() - 0.5) * 3)), 0xbff0ff, 8, 5, 4);
        this.doneTimer += dt;
        if (this.doneTimer > 2.4 && !this.boomDone) { this.boomDone = true; world.ev.shake(1); world.ev.sfx('boom'); world.confetti(this.pos); for (let i = 0; i < 4; i++) world.particles.burst(this.pos.clone().add(new THREE.Vector3(0, 2, 0)), 0xffffff, 40, 12, 6); }
        if (this.doneTimer > 2.6 && !this.dead) { this.dead = true; this.group.visible = false; this.onDefeated?.(); }
        break;
    }
    this.group.position.copy(this.pos);
    this.updateProjectiles(dt, world);

    // contact damage while he is dangerous
    if (this.state !== 'fall' && this.state !== 'dead' && !p.dead) {
      const d = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
      if (d < 1.9 && p.pos.y < this.pos.y + 4.2 && p.pos.y + p.h > this.pos.y) p.hurt(this.pos);
    }
  }

  private doAttack(dt: number, world: World) {
    const p = world.player;
    if (!this.atk) {
      const next = this.atkQueue.shift();
      if (!next) { this.state = 'fall'; this.t = 0; world.ev.msg('He is exposed! Spin or stomp him!', 2); return; }
      this.atk = next; this.atkT = 0; this.fired = 0; this.slamStage = 0; this.rainAcc = 0;
    }
    this.atkT += dt;
    const sp = 1 + (this.phase - 1) * 0.25;
    if (this.atk === 'shards') {
      // strafe around the arena while firing fans
      const ang = world.time * 0.9 * sp;
      this.pos.x += (Math.cos(ang) * 9 - this.pos.x) * Math.min(1, dt * 2);
      this.pos.z += (Math.sin(ang) * 6 - 2 - this.pos.z) * Math.min(1, dt * 2);
      this.pos.y = 4 + Math.sin(this.atkT * 4) * 0.4;
      const interval = 1.1 / sp;
      if (this.atkT > 0.8 + this.fired * interval && this.fired < 3) {
        this.fired++;
        const n = 3 + this.phase * 2;
        const base = Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
        for (let i = 0; i < n; i++) {
          const a = base + (i - (n - 1) / 2) * 0.22;
          const m = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.1, 4), mat('shard'));
          m.position.copy(this.pos).add(new THREE.Vector3(0, 2.2, 0));
          m.rotation.x = Math.PI / 2;
          m.rotation.y = a;
          const v = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(8.5 * sp);
          m.lookAt(m.position.clone().add(v));
          world.scene.add(m);
          this.shards.push({ mesh: m, vel: v, life: 3.5 });
        }
        world.ev.sfx('shard');
      }
      if (this.atkT > 0.8 + 3 * interval + 0.4) this.atk = null;
    } else if (this.atk === 'slam') {
      if (this.slamStage === 0) { // track the player from above
        this.pos.x += (p.pos.x - this.pos.x) * Math.min(1, dt * 3);
        this.pos.z += (p.pos.z - this.pos.z) * Math.min(1, dt * 3);
        this.pos.y += (8 - this.pos.y) * Math.min(1, dt * 4);
        if (this.atkT > 1.4 / sp) { this.slamStage = 1; this.atkT = 0; }
      } else if (this.slamStage === 1) { // drop
        this.pos.y -= 40 * dt;
        if (this.pos.y <= 0.1) {
          this.pos.y = 0; this.slamStage = 2; this.atkT = 0;
          world.ev.sfx('slam'); world.ev.shake(0.8);
          const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.22, 4, 20), glow(0xbff0ff)); ring.rotation.x = Math.PI / 2; ring.position.set(this.pos.x, 0.35, this.pos.z);
          world.scene.add(ring); this.waves.push({ mesh: ring, r: 1 });
          world.particles.burst(this.pos, 0xffffff, 24, 8, 2);
        }
      } else if (this.atkT > 1.0) { this.atk = null; }
    } else if (this.atk === 'rain') {
      this.pos.x += (0 - this.pos.x) * Math.min(1, dt * 2);
      this.pos.z += (-4 - this.pos.z) * Math.min(1, dt * 2);
      this.pos.y = 5 + Math.sin(this.atkT * 5) * 0.3;
      this.rainAcc += dt;
      const gap = this.phase === 3 ? 0.26 : 0.4;
      if (this.rainAcc > gap && this.atkT < 3.6) {
        this.rainAcc = 0;
        const x = THREE.MathUtils.clamp(p.pos.x + (Math.random() - 0.5) * 5, -11, 11);
        const z = THREE.MathUtils.clamp(p.pos.z + (Math.random() - 0.5) * 5, -11, 11);
        const ice = new THREE.Mesh(new THREE.ConeGeometry(0.5, 3, 5), mat('shard')); ice.rotation.x = Math.PI; ice.position.set(x, 14, z); ice.visible = false;
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 1.2, 12), new THREE.MeshBasicMaterial({ color: 0xff4040, transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
        ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.06, z);
        world.scene.add(ice, ring); this.icicles.push({ mesh: ice, ring, x, z, t: 0, hit: false });
      }
      if (this.atkT > 4.6) this.atk = null;
    }
  }

  private updateProjectiles(dt: number, world: World) {
    const p = world.player;
    const pc = new THREE.Vector3(p.pos.x, p.pos.y + 0.9, p.pos.z);
    for (const s of this.shards) {
      s.life -= dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      const d = s.mesh.position.distanceTo(pc);
      if (!p.dead && p.spinT > 0 && d < 2.2) { s.life = 0; world.particles.burst(s.mesh.position, 0xbff0ff, 6, 3, 1); world.ev.sfx('stomp'); }
      else if (!p.dead && d < 0.95) { s.life = 0; p.hurt(s.mesh.position); }
      if (s.life <= 0) world.scene.remove(s.mesh);
    }
    this.shards = this.shards.filter((s) => s.life > 0);

    for (const w of this.waves) {
      w.r += 9 * dt;
      w.mesh.scale.setScalar(w.r);
      const d = Math.hypot(p.pos.x - w.mesh.position.x, p.pos.z - w.mesh.position.z);
      if (!p.dead && Math.abs(d - w.r) < 0.9 && p.pos.y < 0.7) p.hurt(new THREE.Vector3(w.mesh.position.x, 0, w.mesh.position.z));
      if (w.r > 18) world.scene.remove(w.mesh);
    }
    this.waves = this.waves.filter((w) => w.r <= 18);

    for (const ic of this.icicles) {
      ic.t += dt;
      if (ic.t < 0.9) { (ic.ring.material as THREE.MeshBasicMaterial).opacity = 0.3 + (ic.t / 0.9) * 0.6; ic.ring.scale.setScalar(0.6 + ic.t * 0.5); }
      else if (ic.t < 1.15) { ic.mesh.visible = true; ic.mesh.position.y = 14 - ((ic.t - 0.9) / 0.25) * 12.5; }
      else if (!ic.hit) {
        ic.hit = true; ic.mesh.position.y = 1.5;
        world.ev.sfx('crate'); world.particles.burst(new THREE.Vector3(ic.x, 0.3, ic.z), 0xbff0ff, 10, 4, 3);
        if (!p.dead && Math.hypot(p.pos.x - ic.x, p.pos.z - ic.z) < 1.3 && p.pos.y < 1.8) p.hurt(new THREE.Vector3(ic.x, 0, ic.z));
      }
      if (ic.t > 1.6) { world.scene.remove(ic.mesh, ic.ring); ic.t = 99; }
    }
    this.icicles = this.icicles.filter((i) => i.t < 90);
  }

  /** Called when the player respawns after dying during the fight. */
  reset(world: World) {
    for (const s of this.shards) world.scene.remove(s.mesh);
    for (const w of this.waves) world.scene.remove(w.mesh);
    for (const i of this.icicles) world.scene.remove(i.mesh, i.ring);
    this.shards = []; this.waves = []; this.icicles = [];
    if (this.state === 'attack' || this.state === 'intro') { this.atk = null; this.queueAttacks(); }
  }
}
