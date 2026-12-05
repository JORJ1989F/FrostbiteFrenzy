import * as THREE from 'three';
import { mat, flat, glow, gfx, patched, sm } from '../engine/materials';
import type { Input } from '../engine/input';
import type { World } from './world';
import type { Solid, V3 } from './types';
import { Builder } from './objdetail';

const RUN = 7.5;
const GRAV = 34;

export class Player {
  pos = new THREE.Vector3();
  vel = new THREE.Vector3();
  ground: Solid | null = null;
  hx = 0.4;
  h = 1.7;
  face = Math.PI;
  coyote = 0; buf = 0; jumps = 0; jumping = false;
  spinT = 0; spinCd = 0;
  rolling = false; rollSize = 1;
  hat = true; shield = false;
  inv = 0; melt = 0;
  dead = false; deadT = 0;
  landed = 0; squash = 0;
  lights = 0; lives = 3; lightsTotal = 0;
  lastGroundY = 0;
  spinHit = false;
  pounding = false; poundT = 0; jumpHeld = false; stepT = 0; trailT = 0; heatMul = 1;
  private shadow: THREE.Mesh | null = null;
  group = new THREE.Group();
  private body = new THREE.Group();
  private ball: THREE.Mesh;
  private hatMesh = new THREE.Group();
  private armL: THREE.Mesh; private armR: THREE.Mesh;
  private tails: THREE.Mesh[] = [];
  private shieldMesh: THREE.Mesh;
  private world!: World;
  private lids: THREE.Mesh[] = [];
  private scarfMat: THREE.MeshLambertMaterial;
  private blinkT = 2.5; private idleT = 0;

  constructor(private ev: { sfx(n: string, a?: number): void; shake(v: number): void; msg(t: string, s?: number): void; flash(c: string): void }) {
    const snow = mat('snow');
    this.scarfMat = patched((mat('candy') as THREE.MeshLambertMaterial).clone());
    const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.55, 22, 16), snow); b1.position.y = 0.55;
    const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 14), snow); b2.position.y = 1.2;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.33, 20, 14), snow); head.position.y = 1.7;
    this.body.add(b1, b2, head);
    for (const sx of [-0.12, 0.12]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), mat('coal')); e.position.set(sx, 1.78, 0.29); this.body.add(e);
      const gl = new THREE.Mesh(new THREE.SphereGeometry(0.017, 6, 5), glow(0xffffff)); gl.position.set(sx + 0.015, 1.8, 0.335); this.body.add(gl);
      const ch = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), flat(0xffa0a8)); ch.scale.z = 0.35; ch.position.set(sx * 1.7, 1.66, 0.27); this.body.add(ch);
    }
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.46, 12), flat(0xff7a1a)); nose.rotation.x = Math.PI / 2; nose.position.set(0, 1.7, 0.45); this.body.add(nose);
    for (let i = 0; i < 3; i++) { const bt = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mat('coal')); bt.position.set(0, 0.5 + i * 0.28, 0.5 - i * 0.07); this.body.add(bt); }
    const mouthMat = mat('coal');
    for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 1.5; const m = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 5), mouthMat); m.position.set(Math.sin(a) * 0.17, 1.58 + (Math.cos(a) - 1) * -0.12 - 0.03, 0.3 + Math.cos(a) * 0.04); this.body.add(m); }
    for (const sx of [-1, 1]) {
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.03), flat(0x5a3a22)); brow.position.set(sx * 0.12, 1.88, 0.3); brow.rotation.z = -sx * 0.25; this.body.add(brow);
      const boot = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), flat(0x3a2a22)); boot.scale.set(1, 0.6, 1.4); boot.position.set(sx * 0.25, 0.08, 0.2); this.body.add(boot);
      const muff = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), flat(0xc4202f)); muff.position.set(sx * 0.34, 1.76, 0); this.body.add(muff);
      for (let f = 0; f < 3; f++) { const tw = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.22, 5), flat(0x6a4224)); tw.position.set(sx * (0.98 + f * 0.04), 1.5 + f * 0.1 - 0.1, 0); tw.rotation.z = sx * (0.9 + (f - 1) * 0.6); this.body.add(tw); }
    }
    const band2 = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.035, 6, 18), flat(0x6a4224)); band2.rotation.x = Math.PI / 2; band2.position.y = 1.83; band2.visible = false; this.body.add(band2);
    for (let i = 0; i < 2; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34 - i * 0.08, 0.05), mat('candy')); st.position.set(0.18 + i * 0.1, 1.2 - i * 0.04, 0.3 - i * 0.04); st.rotation.z = 0.2 + i * 0.25; this.body.add(st); }
    for (let i = 0; i < 6; i++) { const fl = new THREE.Mesh(new THREE.OctahedronGeometry(0.035), flat(0xeaf8ff)); const a = i * 1.05; fl.position.set(Math.cos(a) * 0.5, 0.35 + (i % 3) * 0.3, Math.sin(a) * 0.45); this.body.add(fl); }
    // ---- extra hero detail, merged into single draw calls ----
    const d = new Builder(); const W = 0xffffff, W2 = 0xe6f1fc;
    for (let i = 0; i < 46; i++) { // snow lumps, wind-packed texture on the three balls
      const ball = i % 3, R = [0.55, 0.42, 0.33][ball], cy = [0.55, 1.2, 1.7][ball];
      const u = ((i * 0.618) % 1) * 2 - 1, a = i * 2.399, q = Math.sqrt(1 - u * u);
      d.sph(0.035 + (i % 4) * 0.012, Math.cos(a) * q * R * 0.99, cy + u * R * 0.99, Math.sin(a) * q * R * 0.99, i % 2 ? W : W2, 0.7, 5);
    }
    for (let i = 0; i < 3; i++) d.tor(0.5 - i * 0.07, 0.025, 0, 0.98 + i * 0.12, 0, W2, Math.PI / 2, 14); // pressed seams
    for (let i = 0; i < 4; i++) d.tor(0.075 - i * 0.012, 0.012, 0, 1.7, 0.2 + i * 0.075, 0xe0600f, 0, 8);          // carrot ridges
    for (let i = 0; i < 5; i++) { const a = (i / 4 - 0.5) * 1.8; d.box(0.05, 0.02, 0.08, Math.sin(a) * 0.42, 1.43 + Math.cos(a) * 0.0, Math.cos(a) * 0.42, 0xffffff, a); } // scarf stripes
    d.box(0.2, 0.2, 0.14, 0.22, 1.36, 0.28, 0xc4202f, -0.2);                                                       // scarf knot
    for (let i = 0; i < 2; i++) { const x = 0.2 + i * 0.1; d.box(0.12, 0.42 - i * 0.1, 0.05, x, 1.1 - i * 0.05, 0.36, i ? 0xffffff : 0xc4202f, 0, 0.15 + i * 0.3); for (let f = 0; f < 3; f++) d.box(0.02, 0.07, 0.02, x - 0.04 + f * 0.04, 0.9 - i * 0.12, 0.38, 0xffe08a, 0, 0.15 + i * 0.3); }
    for (const sx of [-1, 1]) { d.cyl(0.025, 0.025, 0.1, sx * 0.17, 1.8, 0.29, 0x111118, 5, Math.PI / 2); d.box(0.1, 0.02, 0.02, sx * 0.12, 1.6, 0.31, 0x2a1a12, 0, -sx * 0.5); } // lash + smile dimples
    for (let i = 0; i < 3; i++) d.sph(0.012, -0.05 + i * 0.05, 1.6, 0.33, 0x2a1a12, 1, 4);                           // freckles
    for (let i = 0; i < 9; i++) d.box(0.06, 0.03, 0.03, Math.cos(i / 9 * 6.28) * 0.31, 0.04, Math.sin(i / 9 * 6.28) * 0.31, 0x3a2a22);  // boot soles
    const detail = d.build(true); if (detail) this.body.add(detail);
    const hd = new Builder();
    hd.tor(0.255, 0.012, 0, 0.0, 0, 0x555566, Math.PI / 2, 14); hd.box(0.1, 0.07, 0.03, 0, 0.08, 0.255, 0xffd23f); hd.box(0.06, 0.04, 0.035, 0, 0.08, 0.26, 0x111118); // buckle
    for (let i = 0; i < 5; i++) hd.sph(0.02, Math.cos(i * 1.2) * 0.2, 0.38, Math.sin(i * 1.2) * 0.2, 0x2a2a34, 0.6, 4);                      // felt fuzz
    hd.sph(0.05, 0.28, 0.14, 0.02, 0xff2a2a, 1, 5); hd.sph(0.05, 0.31, 0.1, -0.05, 0xff2a2a, 1, 5);                                          // extra berries
    for (let i = 0; i < 3; i++) hd.cone(0.04, 0.16, 0.25 + i * 0.03, 0.16, 0.05 - i * 0.05, 0x1fae5a, 4, 0, -1.4 + i * 0.5);                 // holly
    const hdm = hd.build(true); if (hdm) this.hatMesh.add(hdm);
    for (const sx of [-1, 1]) { // eyelids for blinking
      const lid = new THREE.Mesh(new THREE.SphereGeometry(0.067, 8, 6), mat('snow')); lid.position.set(sx * 0.12, 1.78, 0.29); lid.visible = false; this.body.add(lid); this.lids.push(lid);
    }
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.11, 8, 18), this.scarfMat); scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.43; this.body.add(scarf);
    this.armL = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.95, 7), flat(0x6a4224)); this.armL.position.set(-0.6, 1.25, 0); this.armL.rotation.z = 0.9;
    this.armR = this.armL.clone(); this.armR.position.x = 0.6; this.armR.rotation.z = -0.9;
    this.body.add(this.armL, this.armR);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.4, 18), flat(0x1b1b22)); top.position.y = 0.2;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 20), flat(0x1b1b22));
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.255, 0.08, 18), flat(0xc4202f)); band.position.y = 0.08;
    for (let i = 0; i < 3; i++) { const berry = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), glow(0xff2a2a)); berry.position.set(0.2 + i * 0.03, 0.12 + (i % 2) * 0.05, 0.12 - i * 0.1); this.hatMesh.add(berry); }
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 5), flat(0x1fae5a)); leaf.position.set(0.22, 0.1, 0.0); leaf.rotation.z = -1.2; this.hatMesh.add(leaf);
    this.hatMesh.add(top, brim, band); this.hatMesh.position.y = 1.98; this.body.add(this.hatMesh);
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.7, 20, 14), mat('snow')); this.ball.position.y = 0.7; this.ball.visible = false;
    this.ball.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), mat('candy')));
    this.group.add(this.body, this.ball);
    this.shieldMesh = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.09, 4, 12), mat('candy')); this.shieldMesh.rotation.x = Math.PI / 2; this.shieldMesh.position.y = 0.9; this.shieldMesh.visible = false;
    this.group.add(this.shieldMesh);
    for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.22 - i * 0.03, 0.12, 0.28), this.scarfMat); this.tails.push(t); }
  }

  setScarf(color: number) { this.scarfMat.color.setHex(color); }

  attach(world: World) {
    this.world = world;
    world.scene.add(this.group);
    for (const t of this.tails) world.scene.add(t);
    this.shadow = world.makeShadow(0.7);
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    for (const t of this.tails) t.castShadow = true;
  }

  respawn(at: V3) {
    this.pos.copy(at); this.vel.set(0, 0, 0);
    this.dead = false; this.hat = true; this.melt = 0; this.inv = 1.2; this.rolling = false; this.spinT = 0; this.rollSize = 1;
    this.shield = false; this.boostT = 0; this.pounding = false; this.ground = null; this.group.visible = true; this.lastGroundY = at.y;
    this.tails.forEach((t) => (t.position.copy(at)));
    this.world?.clearHats();
  }

  get collectedBonus() { return this.lights; }
  collectLights(n: number) {
    this.lights += n; this.lightsTotal += n;
    const before = Math.floor((this.lightsTotal - n) / 100);
    if (Math.floor(this.lightsTotal / 100) > before) this.addLife();
    else if (Math.floor(this.lightsTotal / 25) > Math.floor((this.lightsTotal - n) / 25)) { this.boostT = Math.max(this.boostT, 3.5); this.ev.sfx('star'); this.ev.msg('LIGHT SURGE! Speed boost', 1.6); } // every 25 lights
  }
  addLife() { this.lives++; this.ev.sfx('life'); this.ev.msg('1UP!', 1.5); }

  deathWhy = ''; boostT = 0;
  hurt(from: V3 | null, cause = 'hit'): boolean {
    if (this.dead || this.inv > 0) return false;
    this.ev.shake(0.4); this.ev.sfx('hit'); this.ev.flash('rgba(255,40,40,0.45)'); this.pounding = false;
    if (this.shield) { this.shield = false; this.inv = 1.2; this.ev.msg('Shield broken!', 1); return true; }
    if (this.hat) {
      this.hat = false; this.inv = 1.6;
      this.world.dropHat(this.pos);
      const k = from ? new THREE.Vector3(this.pos.x - from.x, 0, this.pos.z - from.z) : new THREE.Vector3(0, 0, 1);
      if (k.lengthSq() < 0.01) k.set(0, 0, 1);
      k.normalize().multiplyScalar(8);
      this.vel.set(k.x, 8, k.z); this.ground = null;
      return true;
    }
    this.die(cause);
    return true;
  }
  die(why: string) {
    if (this.dead) return;
    this.deathWhy = why;
    this.dead = true; this.deadT = 1.1;
    this.ev.sfx('die'); this.ev.shake(0.5);
    this.world.particles.burst(this.pos.clone().add(new THREE.Vector3(0, 1, 0)), 0xffffff, 28, 6, 5);
    this.group.visible = false;
    this.tails.forEach((t) => (t.visible = false));
  }
  heal() { this.melt = 0; this.hat = true; this.world.clearHats(); this.ev.sfx('cocoa'); this.ev.msg('Hot cocoa! Fully warmed up', 1.6); }
  heat(dt: number) {
    this.melt = Math.min(1, this.melt + dt * 0.55 * this.heatMul);
    if (this.melt >= 1) { this.melt = 0.5; this.hurt(null, 'fire'); }
  }

  update(dt: number, inp: Input) {
    const w = this.world;
    if (this.dead) { this.deadT -= dt; return; }
    this.inv = Math.max(0, this.inv - dt);
    this.poundT = Math.max(0, this.poundT - dt);
    this.jumpHeld = inp.held('jump');
    this.spinCd = Math.max(0, this.spinCd - dt);
    this.squash *= Math.max(0, 1 - dt * 9);
    const zone = w.zoneAt(this.pos);
    let ix = inp.x, iz = -inp.y;
    if (zone.lockZ !== undefined) iz = 0;
    const mag = Math.hypot(ix, iz);
    if (mag > 1) { ix /= mag; iz /= mag; }

    const onGround = !!this.ground;
    if (onGround) { this.coyote = 0.1; this.jumps = 0; this.lastGroundY = this.pos.y; }
    else { this.coyote -= dt; if (this.coyote <= 0 && this.jumps === 0) this.jumps = 1; }

    // roll / spin
    if (inp.pressed('roll') && !this.ground && !this.pounding && !this.rolling && this.spinT <= 0) {
      this.pounding = true; this.vel.set(0, -30, 0); this.ev.sfx('pound');
    }
    this.rolling = inp.held('roll') && !this.spinT && !this.pounding;
    if (!this.rolling) this.rollSize = Math.max(1, this.rollSize - dt * 0.25);
    if (inp.pressed('spin') && this.spinCd <= 0 && !this.rolling) { this.spinT = 0.45; this.spinCd = 0.65; this.ev.sfx('spin'); }
    if (this.spinT > 0) this.spinT -= dt;
    this.hx = this.rolling ? 0.5 : 0.4;
    this.h = this.rolling ? 1.2 : 1.7;

    const k = this.ground?.kind;
    const ice = k === 'ice';
    let speed = RUN * (this.rolling ? 1.5 : 1) * (this.spinT > 0 ? 0.9 : 1);
    speed *= 1 - this.melt * 0.15;
    if (k === 'ginger') speed *= 0.55; // sticky syrup
    if (this.boostT > 0) { this.boostT -= dt; speed *= 1.55; if (Math.random() < dt * 40) this.world.particles.puff(this.pos.x, this.pos.y + 0.3, this.pos.z, (Math.random() - 0.5) * 2, 1, (Math.random() - 0.5) * 2, 0xffd23f, 0.4); }
    const tx = ix * speed, tz = iz * speed;
    const accel = onGround ? (ice ? (mag > 0.1 ? 7 : 1.2) : (mag > 0.1 ? 75 : 60)) : 38;
    const step = accel * dt;
    if (this.pounding) { this.vel.x = 0; this.vel.z = 0; }
    else {
      this.vel.x += THREE.MathUtils.clamp(tx - this.vel.x, -step, step);
      this.vel.z += THREE.MathUtils.clamp(tz - this.vel.z, -step, step);
    }
    if (this.rolling && k === 'snow') this.rollSize = Math.min(1.6, this.rollSize + dt * 0.3);

    // jumping
    this.buf = inp.pressed('jump') ? 0.12 : this.buf - dt;
    if (this.buf > 0) {
      if (this.coyote > 0) { this.vel.y = 11.8; this.buf = 0; this.coyote = 0; this.jumps = 1; this.jumping = true; this.ground = null; this.ev.sfx('jump'); this.squash = -0.3; this.world.particles.burst(this.pos, 0xffffff, 5, 2, 1); }
      else if (this.jumps < 2) { this.vel.y = 10.4; this.buf = 0; this.jumps = 2; this.jumping = true; this.ev.sfx('double'); this.world.particles.burst(this.pos, 0xcfe8ff, 12, 3, 0.5); }
    }
    if (this.jumping && !inp.held('jump') && this.vel.y > 4) this.vel.y -= 70 * dt;
    if (this.vel.y <= 0) this.jumping = false;
    this.vel.y = Math.max(this.pounding ? -34 : -32, this.vel.y - GRAV * dt);
    if (this.spinT > 0 && !this.ground && !this.pounding && this.vel.y < -2.5) this.vel.y = -2.5; // spin glide
    // footsteps and roll trail
    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (this.ground && hs > 3) {
      this.stepT -= dt;
      if (this.stepT <= 0) {
        this.stepT = this.rolling ? 0.1 : 0.22;
        if (!this.rolling) this.ev.sfx('step');
        this.world.particles.burst(this.pos, this.rolling ? 0xffffff : 0xdfeeff, this.rolling ? 2 : 1, 1.4, 0.5);
      }
    }

    // carried by ground
    if (this.ground) {
      this.pos.add(this.ground.d);
      if (this.ground.conv) { this.pos.x += this.ground.conv[0] * dt; this.pos.z += this.ground.conv[1] * dt; }
    }
    const wasGround = !!this.ground;
    this.landed = 0;
    w.moveBody(this, this.vel.x * dt, this.vel.y * dt, this.vel.z * dt);
    if (this.pounding && this.ground) { this.pounding = false; w.groundPound(this); }
    if (!wasGround && this.ground && this.landed > 0.2 && !this.pounding) { this.ev.sfx('thud'); this.squash = this.landed * 0.4; this.world.particles.burst(this.pos, 0xffffff, 6, 2.5, 0.5); }

    if (zone.lockZ !== undefined) this.pos.z += (zone.lockZ - this.pos.z) * Math.min(1, dt * 12);

    // facing
    if (mag > 0.15) {
      const target = Math.atan2(ix, iz);
      let d = target - this.face;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      this.face += d * Math.min(1, dt * 16);
    }
    // melt recovery
    this.melt = Math.max(0, this.melt - dt * 0.2);
  }

  syncMesh(dt: number, t: number) {
    t = sm(t);
    if (this.dead) return;
    const g = this.group;
    g.position.copy(this.pos);
    if (this.shadow) {
      const gh = this.world.groundHeightAt(this.pos.x, this.pos.z, this.pos.y + 0.6);
      const hgt = Math.max(0, this.pos.y - gh);
      this.shadow.visible = gh > -9000 && !gfx.hd;
      this.shadow.position.set(this.pos.x, gh + 0.05, this.pos.z);
      this.shadow.scale.setScalar(Math.max(0.35, 1 - hgt * 0.07));
    }
    g.rotation.y = this.face + (this.spinT > 0 ? (0.45 - this.spinT) * Math.PI * 2 * 3 : 0);
    const rolling = this.rolling;
    this.body.visible = !rolling; this.ball.visible = rolling;
    if (rolling) {
      const s = this.rollSize; this.ball.scale.setScalar(s); this.ball.position.y = 0.7 * s - 0.1;
      this.ball.rotation.x -= Math.hypot(this.vel.x, this.vel.z) * dt * 1.2;
    }
    const stretch = THREE.MathUtils.clamp(this.vel.y * 0.012, -0.12, 0.16);
    const sq = this.squash;
    const melt = 1 - this.melt * 0.35;
    const pnd = this.pounding ? 0.25 : 0;
    this.body.scale.set(1 - stretch * 0.5 + sq * 0.5 - pnd * 0.4, (1 + stretch - sq + pnd) * melt, 1 - stretch * 0.5 + sq * 0.5 - pnd * 0.4);
    this.hatMesh.visible = this.hat;
    const spinning = this.spinT > 0;
    const spd = Math.hypot(this.vel.x, this.vel.z) / RUN;
    // blink, idle breathing and a lean into the run
    this.blinkT -= dt; if (this.blinkT < -0.14) this.blinkT = 2 + Math.random() * 3;
    for (const l of this.lids) l.visible = this.blinkT < 0 && !this.dead;
    this.idleT += dt * (spd < 0.05 ? 1 : 0);
    if (spd < 0.05 && this.ground && !spinning) { const br = Math.sin(this.idleT * 2.2); this.body.scale.x *= 1 + br * 0.012; this.body.scale.z *= 1 + br * 0.012; this.body.scale.y *= 1 - br * 0.012; this.hatMesh.rotation.z = Math.sin(this.idleT * 1.1) * 0.03; }
    else this.hatMesh.rotation.z = 0;
    this.body.rotation.x += (Math.min(0.22, spd * 0.2) - this.body.rotation.x) * Math.min(1, dt * 10);
    this.body.rotation.z = this.ground && spd > 0.3 ? Math.sin(t * 14) * 0.04 * spd : 0;
    this.body.position.y = this.ground && spd > 0.3 ? Math.abs(Math.sin(t * 14)) * 0.06 * spd : 0;
    const air = !this.ground && !spinning;
    this.armL.rotation.z = spinning ? 1.5 : air ? 2.0 + Math.sin(t * 10) * 0.08 : 0.9 + Math.sin(t * 14) * 0.35 * spd;
    this.armR.rotation.z = spinning ? -1.5 : air ? -2.0 - Math.sin(t * 10) * 0.08 : -0.9 - Math.sin(t * 14 + 3.14) * 0.35 * spd;
    this.armL.rotation.x = spinning || air ? 0 : Math.sin(t * 14) * 0.5 * spd;
    this.armR.rotation.x = spinning || air ? 0 : -Math.sin(t * 14) * 0.5 * spd;
    this.shieldMesh.visible = this.shield; this.shieldMesh.rotation.z = t * 4;
    g.visible = this.inv > 0 ? Math.floor(t * 20) % 2 === 0 : true;
    // scarf tail follows with lag
    const back = new THREE.Vector3(-Math.sin(this.face), 0, -Math.cos(this.face));
    let prev = new THREE.Vector3(this.pos.x, this.pos.y + 1.4 * melt, this.pos.z).addScaledVector(back, 0.3);
    this.tails.forEach((tl, i) => {
      tl.visible = !rolling && !this.dead;
      const goal = prev.clone().addScaledVector(back, 0.3).add(new THREE.Vector3(0, Math.sin(t * 9 + i) * 0.06 - 0.02, 0));
      tl.position.lerp(goal, Math.min(1, dt * (14 - i * 2)));
      tl.lookAt(prev);
      prev = tl.position;
    });
  }

  tailsVisible() { this.tails.forEach((t) => (t.visible = true)); }
  /** Hide when hub etc. */
  setVisible(v: boolean) { if (this.shadow) this.shadow.visible = v; this.group.visible = v; this.tails.forEach((t) => (t.visible = v)); }
  glowFlash() { return glow; }
}
