import * as THREE from 'three';
import { Renderer } from './engine/render';
import { Input } from './engine/input';
import { AudioEngine } from './engine/audio';
import { World } from './game/world';
import { Player } from './game/player';
import { interact } from './game/interact';
import { buildHub, HubStatus } from './levels/hub';
import { buildCandy } from './levels/candy';
import { buildChimney } from './levels/chimney';
import { buildFactory } from './levels/factory';
import { buildBoss } from './levels/boss';
import type { Events } from './game/types';

const STEP = 1 / 120;
type State = 'title' | 'hub' | 'level' | 'pause' | 'clear' | 'over' | 'victory';

interface Save { levels: Record<string, { done: boolean; pct: number; star: boolean }>; settings: { wobble: boolean; dither: boolean; volume: number; music: boolean } }
const DEFAULT_SAVE: Save = { levels: {}, settings: { wobble: true, dither: true, volume: 0.6, music: true } };

function loadSave(): Save {
  try {
    const raw = localStorage.getItem('frostbite-frenzy-save');
    if (raw) { const s = JSON.parse(raw); return { levels: s.levels ?? {}, settings: { ...DEFAULT_SAVE.settings, ...(s.settings ?? {}) } }; }
  } catch { /* ignore */ }
  return JSON.parse(JSON.stringify(DEFAULT_SAVE));
}

interface MenuItem { label: () => string; act?: () => void; adj?: (d: number) => void }

const CONTROLS = [
  'MOVE: WASD / Arrows / Left stick',
  'JUMP: Space (press again in air to double jump)',
  'SPIN: J / Shift (breaks crates, stuns enemies, deflects shards)',
  'ROLL: K / C / Ctrl (hold: crush crates and enemies, grows in snow)',
  'PAUSE: Esc / P',
];

export class Game {
  canvas = document.getElementById('c') as HTMLCanvasElement;
  rend = new Renderer(this.canvas);
  input = new Input();
  audio = new AudioEngine();
  camera = new THREE.PerspectiveCamera(62, 4 / 3, 0.1, 400);
  save = loadSave();
  state: State = 'title';
  world!: World;
  player: Player;
  levelId = 'hub';
  lives = 3;
  acc = 0;
  shake = 0;
  msgText = ''; msgT = 0;
  menu: MenuItem[] = []; menuIdx = 0; menuTitle = ''; menuLines: string[] = []; menuBack: (() => void) | null = null;
  trans: { t: number; phase: 'out' | 'in'; cb: () => void } | null = null;
  camPos = new THREE.Vector3(0, 6, 20); camFocusY = 0;
  camOff = new THREE.Vector3(0, 4.6, 8.8); camLook = new THREE.Vector3(0, 1.2, -3.5);
  lockedMsgT = 0;
  last = performance.now();
  timeAll = 0;
  prevState: State = 'hub';
  overlay = document.getElementById('overlay')!;
  hud = { lights: document.getElementById('h-lights')!, lives: document.getElementById('h-lives')!, hat: document.getElementById('h-hat')!, level: document.getElementById('h-level')!, msg: document.getElementById('msg')!, boss: document.getElementById('boss')!, fade: document.getElementById('fade')! };

  ev: Events = {
    sfx: (n) => this.audio.sfx(n),
    shake: (v) => { this.shake = Math.max(this.shake, v); },
    msg: (t, s = 2) => { this.msgText = t; this.msgT = s; },
  };

  constructor() {
    this.player = new Player(this.ev);
    this.applySettings();
    this.loadWorld('hub');
    this.openTitle();
    const unlock = () => { this.audio.unlock(); };
    addEventListener('keydown', unlock); addEventListener('pointerdown', unlock);
    requestAnimationFrame((t) => this.frame(t));
  }

  applySettings() {
    const s = this.save.settings;
    this.rend.setDither(s.dither); this.rend.setWobble(s.wobble);
    this.audio.volume = s.volume; this.audio.musicOn = s.music; this.audio.applyVolume();
  }
  persist() { try { localStorage.setItem('frostbite-frenzy-save', JSON.stringify(this.save)); } catch { /* ignore */ } }

  hubStatus(): HubStatus {
    const o: HubStatus = {};
    for (const k of Object.keys(this.save.levels)) o[k] = this.save.levels[k];
    return o;
  }

  loadWorld(id: string) {
    const old = this.world;
    if (old) old.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); });
    this.levelId = id;
    const w = new World(this.ev);
    w.player = this.player;
    switch (id) {
      case 'candy': buildCandy(w); break;
      case 'chimney': buildChimney(w); break;
      case 'factory': buildFactory(w); break;
      case 'boss': buildBoss(w); break;
      default: buildHub(w, this.hubStatus());
    }
    this.world = w;
    this.player.attach(w);
    this.player.lights = 0;
    this.player.respawn(w.meta.spawn);
    this.player.lives = this.lives;
    this.player.face = Math.PI;
    this.player.inv = 0;
    this.player.setVisible(true);
    if (w.boss) w.boss.onDefeated = () => this.onBossDefeated();
    this.audio.music(w.meta.music);
    // snap camera
    this.camFocusY = w.meta.spawn.y;
    this.camPos.set(w.meta.spawn.x, w.meta.spawn.y + 5, w.meta.spawn.z + 9);
    this.msgText = ''; this.msgT = 0;
  }

  transition(cb: () => void) { this.trans = { t: 0, phase: 'out', cb }; }

  enterLevel(id: string) {
    this.audio.sfx('portal');
    this.transition(() => {
      this.loadWorld(id);
      this.state = id === 'hub' ? 'hub' : 'level';
      this.closeOverlay();
      if (id !== 'hub') this.ev.msg(this.world.meta.name, 2.2);
    });
  }

  // ---------- menus ----------
  showMenu(title: string, lines: string[], items: MenuItem[], back: (() => void) | null = null) {
    this.menuTitle = title; this.menuLines = lines; this.menu = items; this.menuIdx = 0; this.menuBack = back;
    this.renderMenu();
  }
  renderMenu() {
    const big = this.state === 'title';
    const items = this.menu.map((m, i) => `<p class="${i === this.menuIdx ? 'sel' : ''}">${i === this.menuIdx ? '▶ ' : '&nbsp;&nbsp;'}${m.label()}</p>`).join('');
    this.overlay.innerHTML = `<h1 style="font-size:${big ? 56 : 36}px">${this.menuTitle}</h1>${this.menuLines.map((l) => `<p class="dim">${l}</p>`).join('')}<div style="margin-top:14px">${items}</div>`;
    this.overlay.classList.remove('hidden');
  }
  closeOverlay() { this.menu = []; this.overlay.classList.add('hidden'); this.overlay.innerHTML = ''; }

  openTitle() {
    this.state = 'title';
    this.showMenu('FROSTBITE FRENZY', ['A snowman. A stolen Christmas. One big spin.', ''], [
      { label: () => 'START', act: () => { this.audio.sfx('select'); this.state = 'hub'; this.closeOverlay(); this.ev.msg('Welcome to North Pole Plaza! Walk into a portal.', 3.5); } },
      { label: () => 'CONTROLS', act: () => this.openControls(() => this.openTitle()) },
      { label: () => 'SETTINGS', act: () => this.openSettings(() => this.openTitle()) },
    ]);
  }
  openControls(back: () => void) {
    this.showMenu('CONTROLS', CONTROLS, [{ label: () => 'BACK', act: back }], back);
  }
  openSettings(back: () => void) {
    const s = this.save.settings;
    const set = () => { this.applySettings(); this.persist(); this.renderMenu(); };
    this.showMenu('SETTINGS', ['PS1 effects are optional. Change them to taste.'], [
      { label: () => `MUSIC: ${s.music ? 'ON' : 'OFF'}`, act: () => { s.music = !s.music; set(); }, adj: () => { s.music = !s.music; set(); } },
      { label: () => `VOLUME: ${Math.round(s.volume * 100)}%`, adj: (d) => { s.volume = Math.max(0, Math.min(1, +(s.volume + d * 0.1).toFixed(2))); set(); }, act: () => { s.volume = s.volume >= 1 ? 0 : Math.min(1, s.volume + 0.2); set(); } },
      { label: () => `VERTEX WOBBLE: ${s.wobble ? 'ON' : 'OFF'}`, act: () => { s.wobble = !s.wobble; set(); }, adj: () => { s.wobble = !s.wobble; set(); } },
      { label: () => `DITHER + 15-BIT COLOR: ${s.dither ? 'ON' : 'OFF'}`, act: () => { s.dither = !s.dither; set(); }, adj: () => { s.dither = !s.dither; set(); } },
      { label: () => 'RESET PROGRESS', act: () => { this.save.levels = {}; this.persist(); this.ev.msg('Progress reset', 1.5); this.renderMenu(); } },
      { label: () => 'BACK', act: back },
    ], back);
  }
  openPause() {
    this.prevState = this.state;
    this.state = 'pause';
    const resume = () => { this.state = this.prevState; this.closeOverlay(); };
    this.showMenu('PAUSED', [this.world.meta.name], [
      { label: () => 'RESUME', act: resume },
      { label: () => 'CONTROLS', act: () => this.openControls(() => this.openPause2(resume)) },
      { label: () => 'SETTINGS', act: () => this.openSettings(() => this.openPause2(resume)) },
      ...(this.levelId !== 'hub' ? [{ label: () => 'RESTART LEVEL', act: () => { this.state = this.prevState; this.enterLevel(this.levelId); } }] : []),
      ...(this.levelId !== 'hub' ? [{ label: () => 'QUIT TO HUB', act: () => { this.state = 'hub'; this.enterLevel('hub'); } }] : []),
    ], resume);
  }
  openPause2(resume: () => void) {
    this.showMenu('PAUSED', [this.world.meta.name], [
      { label: () => 'RESUME', act: resume },
      { label: () => 'CONTROLS', act: () => this.openControls(() => this.openPause2(resume)) },
      { label: () => 'SETTINGS', act: () => this.openSettings(() => this.openPause2(resume)) },
      ...(this.levelId !== 'hub' ? [{ label: () => 'RESTART LEVEL', act: () => { this.state = this.prevState; this.enterLevel(this.levelId); } }] : []),
      ...(this.levelId !== 'hub' ? [{ label: () => 'QUIT TO HUB', act: () => { this.state = 'hub'; this.enterLevel('hub'); } }] : []),
    ], resume);
  }

  // ---------- flow ----------
  finishLevel() {
    const w = this.world;
    const pct = Math.min(100, Math.floor(
      (w.totalLights ? (w.lights / w.totalLights) * 40 : 40) +
      (w.totalCrates ? (w.crates / w.totalCrates) * 30 : 30) +
      (w.totalGifts ? (w.gifts / w.totalGifts) * 20 : 20) + (w.star ? 10 : 0)));
    const prev = this.save.levels[w.meta.id] ?? { done: false, pct: 0, star: false };
    this.save.levels[w.meta.id] = { done: true, pct: Math.max(prev.pct, pct), star: prev.star || w.star };
    this.persist();
    this.audio.sfx('clear'); this.audio.music(null);
    this.state = 'clear';
    this.showMenu('LEVEL CLEAR!', [
      w.meta.name,
      `Lights: ${w.lights}/${w.totalLights}`,
      `Crates: ${w.crates}/${w.totalCrates}`,
      `Gifts: ${w.gifts}/${w.totalGifts}`,
      `Golden star: ${w.star ? '★ YES' : 'not found'}`,
      `Completion: ${pct}%`,
    ], [{ label: () => 'BACK TO PLAZA', act: () => { this.state = 'hub'; this.enterLevel('hub'); } }]);
  }
  onBossDefeated() {
    this.save.levels['boss'] = { done: true, pct: 100, star: true };
    this.persist();
    this.audio.sfx('clear'); this.audio.music(null);
    this.state = 'victory';
    this.showMenu('CHRISTMAS IS SAVED!', ['The Frost Baron melted and the lights are back on.', 'Merry Christmas from Sir Flurry!', ''], [{ label: () => 'BACK TO PLAZA', act: () => { this.state = 'hub'; this.enterLevel('hub'); } }]);
  }
  gameOver() {
    this.state = 'over'; this.audio.music(null);
    this.showMenu('OUT OF LIVES', ['The snow melts away... but not for long.'], [{ label: () => 'TRY AGAIN IN THE PLAZA', act: () => { this.lives = 3; this.state = 'hub'; this.enterLevel('hub'); } }]);
  }

  // ---------- simulation ----------
  step(h: number) {
    const w = this.world, p = this.player;
    w.update(h);
    p.update(h, this.input);
    const r = interact(w, p, h);
    this.lives = p.lives;
    if (this.levelId === 'hub') {
      if (r.portal && !this.trans) this.enterLevel(r.portal);
      else if (r.lockedPortal && this.lockedMsgT <= 0) { this.ev.msg('Locked! Clear all three levels first.', 2); this.audio.sfx('locked'); this.lockedMsgT = 2.2; }
    } else if (r.finished && this.state === 'level' && !p.dead) this.finishLevel();
    if (p.dead && p.deadT <= 0) {
      p.lives--; this.lives = p.lives;
      if (p.lives <= 0) { this.gameOver(); return; }
      p.respawn(w.checkpoint);
      w.resetBoulder();
      w.boss?.reset(w);
      p.tailsVisible();
      this.ev.msg(`Lives left: ${p.lives}`, 1.5);
    }
    p.lives = this.lives;
  }

  updateCamera(dt: number) {
    const w = this.world, p = this.player;
    const z = w.zoneAt(p.pos);
    let off: THREE.Vector3, look: THREE.Vector3;
    if (w.meta.boss) { off = new THREE.Vector3(0, 7, 13); look = new THREE.Vector3(0, 1.2, -3); }
    else if (z.mode === 'side') { off = new THREE.Vector3(0, 3.6, 13); look = new THREE.Vector3(3, 1.2, 0); }
    else if (z.mode === 'chase') { off = new THREE.Vector3(0, 6.2, 11.5); look = new THREE.Vector3(0, 0.6, -1.5); }
    else { off = new THREE.Vector3(0, 4.8, 9); look = new THREE.Vector3(0, 1.2, -3.5); }
    const k = 1 - Math.exp(-4 * dt);
    this.camOff.lerp(off, k); this.camLook.lerp(look, k);
    if (p.ground || p.pos.y < this.camFocusY) this.camFocusY += (p.lastGroundY - this.camFocusY) * (1 - Math.exp(-5 * dt));
    const fy = this.camFocusY + (p.pos.y - p.lastGroundY) * 0.35;
    const fx = z.mode === 'side' ? p.pos.x : p.pos.x * (w.meta.boss ? 0.6 : 0.85);
    const target = new THREE.Vector3(fx + this.camOff.x, fy + this.camOff.y, p.pos.z + this.camOff.z);
    this.camPos.lerp(target, 1 - Math.exp(-9 * dt));
    this.camera.position.copy(this.camPos);
    if (this.shake > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake; this.camera.position.y += (Math.random() - 0.5) * this.shake;
      this.shake *= Math.exp(-5 * dt);
    }
    this.camera.lookAt(fx + this.camLook.x, fy + this.camLook.y, p.pos.z + this.camLook.z);
    w.followCamera(this.camera.position);
  }

  updateHud() {
    const p = this.player, h = this.hud;
    const playing = this.state === 'level' || this.state === 'hub' || this.state === 'pause';
    for (const el of [h.lights, h.lives, h.hat, h.level]) el.style.visibility = playing ? 'visible' : 'hidden';
    h.lights.textContent = `LIGHTS ${String(p.lightsTotal % 100).padStart(2, '0')}/100`;
    h.lives.textContent = `LIVES x${this.lives}`;
    const melt = Math.round(p.melt * 100);
    h.hat.textContent = `HAT ${p.hat ? 'ON' : 'OFF'}${p.shield ? ' +SHIELD' : ''}${melt > 5 ? `  MELT ${melt}%` : ''}`;
    h.level.textContent = this.levelId === 'hub' ? this.world.meta.name : `${this.world.meta.name}  ${this.world.lights}/${this.world.totalLights}`;
    h.msg.textContent = this.msgT > 0 ? this.msgText : '';
    const b = this.world.boss;
    h.boss.textContent = b && !b.dead && playing ? `FROST BARON  ${'█'.repeat(Math.max(0, b.hp))}${'░'.repeat(Math.max(0, b.maxHp - b.hp))}` : '';
  }

  menuInput() {
    const i = this.input;
    if (!this.menu.length) return;
    if (i.pressed('down')) { this.menuIdx = (this.menuIdx + 1) % this.menu.length; this.audio.sfx('menu'); this.renderMenu(); }
    if (i.pressed('up')) { this.menuIdx = (this.menuIdx + this.menu.length - 1) % this.menu.length; this.audio.sfx('menu'); this.renderMenu(); }
    const it = this.menu[this.menuIdx];
    if (i.pressed('left')) it.adj?.(-1);
    if (i.pressed('right')) it.adj?.(1);
    if (i.pressed('confirm')) { this.audio.sfx('select'); it.act?.(); }
    else if (i.pressed('pause') && this.menuBack) this.menuBack();
  }

  frame(ts: number) {
    const dt = Math.min(0.05, (ts - this.last) / 1000);
    this.last = ts;
    this.timeAll += dt;
    this.input.update();
    if (this.msgT > 0) this.msgT -= dt;
    this.lockedMsgT -= dt;

    // transitions
    let frozen = false;
    if (this.trans) {
      const tr = this.trans;
      tr.t += dt; frozen = true;
      const a = Math.min(1, tr.t / 0.35);
      this.hud.fade.style.opacity = String(tr.phase === 'out' ? a : 1 - a);
      if (tr.t >= 0.35) {
        if (tr.phase === 'out') { tr.cb(); tr.phase = 'in'; tr.t = 0; } else { this.trans = null; this.hud.fade.style.opacity = '0'; }
      }
    }

    if (!frozen) {
      if (this.state === 'level' || this.state === 'hub') {
        if (this.input.pressed('pause')) { this.input.consume(); this.openPause(); }
        else {
          this.acc += dt;
          let n = 0;
          while (this.acc >= STEP && n++ < 12) { this.step(STEP); this.input.consume(); this.acc -= STEP; if (this.state !== 'level' && this.state !== 'hub') break; }
          if (this.acc > STEP * 12) this.acc = 0;
        }
      } else {
        this.menuInput();
        if (this.state === 'title') { this.world.update(dt); this.player.setVisible(false); }
      }
      if (this.state === 'level' || this.state === 'hub') this.player.setVisible(!this.player.dead);
    }
    this.player.syncMesh(dt, this.world.time);
    this.world.particles.update(dt, this.camera.position, this.world.time);
    if (this.state !== 'title') this.updateCamera(dt);
    else { // slow title orbit
      const a = this.timeAll * 0.15;
      this.camera.position.set(Math.sin(a) * 18, 7, 18 * Math.cos(a) - 4);
      this.camera.lookAt(0, 2, -8);
      this.world.followCamera(this.camera.position);
    }
    this.updateHud();
    this.rend.render(this.world.scene, this.camera);
    requestAnimationFrame((t) => this.frame(t));
  }
}

const game = new Game();
(window as unknown as { game: Game }).game = game;
