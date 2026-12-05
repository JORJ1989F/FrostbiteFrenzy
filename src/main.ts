import * as THREE from 'three';
import { Renderer } from './engine/render';
import { Input } from './engine/input';
import { AudioEngine } from './engine/audio';
import { World } from './game/world';
import { Player } from './game/player';
import { interact } from './game/interact';
import { buildHub, hubFlags, HubStatus } from './levels/hub';
import { buildCandy } from './levels/candy';
import { buildChimney } from './levels/chimney';
import { buildFactory } from './levels/factory';
import { buildBoss } from './levels/boss';
import type { Events } from './game/types';
import { applyDetail } from './levels/detail';
import { gfx } from './engine/materials';
import { Q, TIERS, setQuality, tierIndex } from './engine/quality';

const STEP = 1 / 120;
type State = 'title' | 'hub' | 'level' | 'pause' | 'clear' | 'over' | 'victory';

interface Settings { marker: boolean; quality: number; style: 'hd' | 'ps1'; wobble: boolean; dither: boolean; volume: number; music: boolean; qHigh?: boolean; shake: boolean; stopMotion: boolean; clay: boolean; unlockAll: boolean; reduceMotion: boolean; scanlines: boolean; fps: boolean; difficulty: number }
interface LevelSave { done: boolean; pct: number; star: boolean; best?: number }
interface Save { version: number; levels: Record<string, LevelSave>; settings: Settings; tutorialDone?: boolean; seen?: string[]; scarf?: number }
const SAVE_VERSION = 2;
const VERSION = 'v1.1';
import { IS_TOUCH, TouchControls } from './engine/touch';
import { Guide } from './game/guide';
const DEFAULT_SAVE: Save = { version: SAVE_VERSION, levels: {}, settings: { marker: true, quality: 3, style: 'hd', wobble: true, dither: true, volume: 0.6, music: true, shake: true, stopMotion: false, clay: false, unlockAll: false, reduceMotion: false, scanlines: false, fps: false, difficulty: 1 } };
const START_LIVES = [5, 3, 2];
const SCARVES: { name: string; color: number; need: string | null; hint: string }[] = [
  { name: 'Candy red', color: 0xffffff, need: null, hint: '' },
  { name: 'Ocean blue', color: 0x7fc4ff, need: 'candy', hint: 'Clear Candy Cane Canyon' },
  { name: 'Pine green', color: 0x8dff9f, need: 'chimney', hint: 'Clear Chimney Chase' },
  { name: 'Toy gold', color: 0xffe27a, need: 'factory', hint: 'Clear Toy Factory Frenzy' },
  { name: 'Frost violet', color: 0xd7a8ff, need: 'boss', hint: 'Defeat the Frost Baron' },
];
const DIFF_NAMES = ['EASY', 'NORMAL', 'HARD'];
const fmtTime = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

function loadSave(): Save {
  try {
    const raw = localStorage.getItem('frostbite-frenzy-save');
    if (raw) {
      const s = JSON.parse(raw);
      const settings = { ...DEFAULT_SAVE.settings, ...(typeof s.settings === 'object' && s.settings ? s.settings : {}) };
      settings.difficulty = [0, 1, 2].includes(settings.difficulty) ? settings.difficulty : 1;
      if (settings.style !== 'ps1') settings.style = 'hd';
      if (typeof settings.quality !== 'number' || settings.quality < 0 || settings.quality > 5) settings.quality = 3;
      if (!s.settings?.qHigh && !IS_TOUCH) { settings.quality = Math.max(settings.quality, 3); } // one-time bump to the new default (High)
      settings.qHigh = true;
      return { version: SAVE_VERSION, levels: typeof s.levels === 'object' && s.levels ? s.levels : {}, settings, scarf: typeof s.scarf === 'number' ? s.scarf : 0, tutorialDone: !!s.tutorialDone, seen: Array.isArray(s.seen) ? s.seen.filter((x: unknown) => typeof x === 'string') : [] };
    }
  } catch { /* ignore */ }
  const d: Save = JSON.parse(JSON.stringify(DEFAULT_SAVE));
  if (IS_TOUCH) d.settings.quality = 2; // phones: Medium by default for a steady frame rate
  return d;
}

interface MenuItem { label: () => string; act?: () => void; adj?: (d: number) => void }

const CONTROLS = [
  ...(IS_TOUCH ? ['TOUCH: drag on the left half to move, JUMP / SPIN / ROLL buttons on the right (II to pause)'] : []),
  'MOVE: WASD / Arrows / Left stick',
  'JUMP: Space (press again in air to double jump)',
  'SPIN: J / Shift (breaks crates, stuns enemies, deflects shards)',
  'ROLL: K / C / Ctrl (hold: crush crates and enemies, grows in snow)',
  'GROUND POUND: press ROLL in the air (breaks crates, hurts the boss)',
  'PAUSE: Esc / P   RETRY LEVEL: R   FULLSCREEN: F   MUTE: M   FPS: F3',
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
  lowFpsT = 0; advised = false;
  touch: TouchControls | null = null;
  guide!: Guide;
  autoBand = 0;
  levelTime = 0; levelDeaths = 0; cardT = 0; flashT = 0; fpsT = 0; fpsN = 0;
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
  hud = { lights: document.getElementById('h-lights')!, lives: document.getElementById('h-lives')!, hat: document.getElementById('h-hat')!, level: document.getElementById('h-level')!, msg: document.getElementById('msg')!, boss: document.getElementById('boss')!, fade: document.getElementById('fade')!, stars: document.getElementById('h-stars')!, time: document.getElementById('h-time')!, melt: document.getElementById('b-melt')!, prog: document.getElementById('b-prog')!, flash: document.getElementById('flash')!, card: document.getElementById('card')!, hint: document.getElementById('hint')!, fps: document.getElementById('fps')!, scan: document.getElementById('scan')! };

  ev: Events = {
    sfx: (n, a) => this.audio.sfx(n, a),
    shake: (v) => { if (!this.save.settings.shake || this.save.settings.reduceMotion) return; this.shake = Math.max(this.shake, v); if (v >= 0.4) this.rumble(v); },
    msg: (t, s = 2) => { this.msgText = t; this.msgT = s; },
    tempo: (v) => this.audio.setTempo(v),
    flash: (c) => this.flash(c),
  };

  constructor() {
    this.player = new Player(this.ev);
    const self = this;
    this.guide = new Guide({ get world() { return self.world; }, get player() { return self.player; }, get camera() { return self.camera; }, get state() { return self.state; }, get trans() { return self.trans; }, get levelId() { return self.levelId; }, get save() { return self.save; }, persist: () => this.persist(), sfx: (n: string) => this.audio.sfx(n) } as never);
    setQuality(this.save.settings.quality);
    this.rend.applyQuality();
    this.lives = START_LIVES[this.save.settings.difficulty];
    this.applySettings();
    this.applyScarf();
    addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (e.code === 'KeyF') { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen?.(); }
      if (e.code === 'KeyC' && !e.repeat) this.toggleClay();
      if (e.code === 'KeyM') { const m = this.audio.toggleMute(); this.ev.msg(m ? 'Sound muted' : 'Sound on', 1.2); }
      if (e.code === 'F3') { e.preventDefault(); this.save.settings.fps = !this.save.settings.fps; this.applySettings(); this.persist(); }
    });
    addEventListener('blur', () => { if (this.state === 'level' || this.state === 'hub') this.openPause(); });
    if (IS_TOUCH) this.touch = new TouchControls(this.input, () => { if (this.state === 'level' || this.state === 'hub') this.openPause(); });
    const autoPause = () => { if (this.state === 'level' || this.state === 'hub') this.openPause(); };
    document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });
    addEventListener('pagehide', autoPause);
    if (IS_TOUCH) matchMedia('(orientation: portrait)').addEventListener('change', (e) => { if (e.matches) autoPause(); });
    this.overlay.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const el = (e.target as HTMLElement).closest('[data-i]') as HTMLElement | null;
      if (el) { const i = +el.dataset.i!; if (i !== this.menuIdx) { this.menuIdx = i; this.audio.sfx('menu'); this.renderMenu(); } }
    });
    this.overlay.addEventListener('click', (e) => {
      this.audio.unlock();
      if ((e.target as HTMLElement).closest('[data-back]')) { this.audio.sfx('menu'); this.menuBack?.(); return; }
      const el = (e.target as HTMLElement).closest('[data-i]') as HTMLElement | null;
      if (el) { this.menuIdx = +el.dataset.i!; this.audio.sfx('select'); this.menu[this.menuIdx]?.act?.(); }
      else if (this.state === 'title') this.menu[0]?.act?.();
    });
    this.loadWorld('hub');
    this.openTitle();
    const unlock = () => { this.audio.unlock(); this.audio.ambience(this.levelId !== 'factory'); this.audio.fire(this.levelId === 'hub'); };
    document.getElementById('claybtn')?.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.toggleClay(); });
    addEventListener('keydown', unlock); addEventListener('pointerdown', unlock); addEventListener('touchend', unlock, { passive: true }); addEventListener('click', unlock);
    requestAnimationFrame((t) => { this.frame(t); (window as unknown as { __booted: boolean }).__booted = true; const l = document.getElementById('loading'); if (l) l.style.display = 'none'; });
  }

  toggleClay() { const s = this.save.settings; s.clay = !s.clay; this.applySettings(); this.persist(); this.ev.msg(`Claymation ${s.clay ? 'ON' : 'OFF'}`, 1.4); this.audio.sfx('menu'); }
  unlockedScarves() { return SCARVES.map((s) => this.save.settings.unlockAll || !s.need || !!this.save.levels[s.need]?.done); }
  applyScarf() { const u = this.unlockedScarves(); let i = this.save.scarf ?? 0; if (!u[i]) i = 0; this.save.scarf = i; this.player.setScarf(SCARVES[i].color); }
  applySettings() {
    const s = this.save.settings;
    if (s.quality !== tierIndex) { setQuality(s.quality); this.rend.applyQuality(); this.world?.applyQuality(); this.ev.msg(`Graphics: ${Q.name}. Scenery density applies next time you enter a level; texture detail after a reload.`, 4); }
    this.rend.setStyle(s.style);
    hubFlags.unlockAll = !!s.unlockAll; if (s.unlockAll && this.world) for (const pt of this.world.portals) pt.locked = false;
    document.getElementById('claybtn')?.classList.toggle('on', !!s.clay);
    gfx.stopMotion = !!(s.stopMotion || s.clay); gfx.uClay.value = s.clay && s.style === 'hd' ? 1 : 0; this.rend.setDither(s.dither); this.rend.setWobble(s.wobble && !s.reduceMotion);
    this.hud.scan.style.display = s.scanlines ? 'block' : 'none';
    this.hud.fps.style.display = s.fps ? 'block' : 'none';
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
    w.difficulty = this.save.settings.difficulty;
    this.player.heatMul = [0.6, 1, 1.5][w.difficulty];
    this.world = w;
    this.player.attach(w);
    w.detailHook = applyDetail;
    w.finalize();
    this.levelTime = 0; this.levelDeaths = 0; this.autoBand = 0;
    this.audio.setTempo(1);
    this.audio.ambience(id !== 'factory'); this.audio.fire(id === 'hub');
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
    this.audio.sfx('portal'); this.audio.muffle(false);
    this.transition(() => {
      this.loadWorld(id);
      this.state = id === 'hub' ? 'hub' : 'level';
      this.closeOverlay();
      this.cardT = id === 'hub' ? 0 : 1.8;
      if (id !== 'hub') { this.hud.card.innerHTML = `${this.world.meta.name}<br><span style="font-size:26px;color:#fff">GET READY!</span>`; this.audio.sfx('ready'); }
    });
  }

  // ---------- menus ----------
  showMenu(title: string, lines: string[], items: MenuItem[], back: (() => void) | null = null) {
    this.menuTitle = title; this.menuLines = lines; this.menu = items; this.menuIdx = 0; this.menuBack = back;
    this.renderMenu();
    this.overlay.querySelector('.sheet')?.classList.add('enter');
  }
  renderMenu() {
    const big = this.state === 'title' && this.menuTitle === 'FROSTBITE FRENZY';
    const ACR = /\b(FPS|PS1|HD|UI|CPU|GPU|1UP)\b/;
    const tc = (t: string) => t.toLowerCase().replace(/(^|[\s(\-/])([a-z0-9])/g, (_m, p, c) => p + c.toUpperCase()).replace(/\b(Fps|Ps1|Hd|Ui|1up)\b/g, (m) => m.toUpperCase());
    void ACR;
    const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const rows = this.menu.map((m, i) => {
      const label = m.label();
      let cls = 'row', inner = '', mm: RegExpMatchArray | null;
      if ((mm = label.match(/^(.*): (ON|OFF)$/))) {
        inner = `<span class="nm">${esc(tc(mm[1]))}</span><span class="sw ${mm[2] === 'ON' ? 'on' : ''}"><i></i></span>`;
      } else if ((mm = label.match(/^(.*): (\d+)%$/))) {
        inner = `<span class="nm">${esc(tc(mm[1]))}</span><span class="sl"><b style="width:${mm[2]}%"></b></span><span class="vl">${mm[2]}%</span>`;
      } else if ((mm = label.match(/^([^:]+): (.*)$/))) {
        const parts = mm[2].split('  -  ');
        inner = `<span class="nm">${esc(tc(mm[1]))}${parts[1] ? `<small>${esc(parts[1])}</small>` : ''}</span><span class="vl">${esc(parts[0])}</span><span class="chev">&#8250;</span>`;
      } else if (/^BACK/.test(label)) { cls += ' back'; inner = `<span class="nm">&#8249; ${esc(tc(label))}</span>`;
      } else {
        if (/^(START|RESUME)$/.test(label)) cls += ' primary';
        if (/RESET|ERASE|^YES|QUIT/.test(label)) cls += ' danger';
        inner = `<span class="nm">${esc(tc(label))}</span>${/^(START|RESUME)$/.test(label) ? '' : '<span class="chev">&#8250;</span>'}`;
      }
      return `<div data-i="${i}" class="${cls}${i === this.menuIdx ? ' sel' : ''}">${inner}</div>`;
    });
    const isInfo = (l: string) => /^[^:>]{1,24}: /.test(l) && !big;
    const infoLines = this.menuLines.filter(isInfo), capLines = this.menuLines.filter((l) => !isInfo(l) && !l.startsWith('> ') && l);
    const hintLines = this.menuLines.filter((l) => l.startsWith('> '));
    const lines = capLines.map((l, i) => `<p class="cap${i === 0 && big ? ' tag' : ''}">${esc(l)}</p>`).join('')
      + (infoLines.length ? `<div class="group info">${infoLines.map((l) => { const k = l.indexOf(': '); return `<div class="row"><span class="nm">${esc(tc(l.slice(0, k)))}</span><span class="vl">${esc(l.slice(k + 2))}</span></div>`; }).join('')}</div>` : '')
      + hintLines.map((l) => `<p class="cap hintline">${esc(l.slice(2))}</p>`).join('');
    const d = new Date(), clock = `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`;
    const hint = IS_TOUCH ? 'Tap an option' : '<kbd>&uarr;</kbd><kbd>&darr;</kbd> select &nbsp; <kbd>Enter</kbd> confirm &nbsp; <kbd>Esc</kbd> back &nbsp; <kbd>&larr;</kbd><kbd>&rarr;</kbd> adjust';
    const first = rows.length > 1 && !this.menu[0] ? 0 : 0; void first;
    const keepScroll = (this.overlay.querySelector('.sheet') as HTMLElement | null)?.scrollTop ?? 0;
    this.overlay.innerHTML = `<div class="sheet${big ? ' hero' : ''}"><div class="status"><b>${clock}</b><span class="sig"><i></i><i></i><i></i><i></i></span><span class="bat"><i></i></span></div>`
      + `<div class="nav">${this.menuBack ? '<span class="navbtn" data-back="1">&#8249; Back</span>' : '<span></span>'}<span class="navtitle">${esc(tc(this.menuTitle))}</span><span></span></div>`
      + `${big ? '<div class="icon">&#9731;</div>' : ''}<h1>${esc(tc(this.menuTitle))}</h1>${lines}<div class="group">${rows.join('')}</div><p class="foot">${hint}</p></div>`;
    const sh = this.overlay.querySelector('.sheet') as HTMLElement | null;
    if (sh) { sh.scrollTop = keepScroll; (sh.querySelector('.sel') as HTMLElement | null)?.scrollIntoView({ block: 'nearest' }); }
    this.overlay.classList.remove('hidden');
  }
  closeOverlay() { this.menu = []; this.overlay.classList.add('hidden'); this.overlay.innerHTML = ''; }

  openTitle() {
    this.state = 'title';
    const lv = this.save.levels;
    const cleared = ['candy', 'chimney', 'factory'].filter((k) => lv[k]?.done).length;
    const stars = ['candy', 'chimney', 'factory', 'boss'].filter((k) => lv[k]?.star).length;
    this.showMenu('FROSTBITE FRENZY', ['A snowman. A stolen Christmas. One big spin.', `Levels cleared ${cleared}/3 · Golden stars ${stars}/4${lv.boss?.done ? ' · Baron defeated' : ''}`, `${VERSION} · sound starts on your first key press`], [
      { label: () => 'START', act: () => { this.audio.sfx('select'); this.state = 'hub'; this.closeOverlay(); if (!this.save.tutorialDone) this.guide.startTutorial(); else this.ev.msg('Welcome back! Walk into a portal.', 3); } },
      { label: () => 'CONTROLS', act: () => this.openControls(() => this.openTitle()) },
      { label: () => 'SETTINGS', act: () => this.openSettings(() => this.openTitle()) },
      { label: () => 'CREDITS', act: () => this.openCredits() },
    ]);
  }
  openCredits() {
    this.showMenu('CREDITS', ['Frostbite Frenzy - an original game', 'Design, code, art and music: generated with Claude', 'Built with TypeScript, Vite and Three.js', 'Every sound and texture is made in code', 'Merry Christmas!'], [{ label: () => 'BACK', act: () => this.openTitle() }], () => this.openTitle());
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
      { label: () => `GRAPHICS: ${TIERS[s.quality].name}  -  ${TIERS[s.quality].blurry}`, act: () => { s.quality = (s.quality + 1) % TIERS.length; set(); }, adj: (d) => { s.quality = (s.quality + d + TIERS.length) % TIERS.length; set(); } },
      { label: () => `VISUAL STYLE: ${s.style === 'hd' ? 'HD' : 'RETRO PS1'}`, act: () => { s.style = s.style === 'hd' ? 'ps1' : 'hd'; set(); }, adj: () => { s.style = s.style === 'hd' ? 'ps1' : 'hd'; set(); } },
      { label: () => `UNLOCK ALL: ${s.unlockAll ? 'ON' : 'OFF'}`, act: () => { s.unlockAll = !s.unlockAll; set(); this.ev.msg(s.unlockAll ? 'All levels, boss and scarves unlocked' : 'Unlock all off', 2); }, adj: () => { s.unlockAll = !s.unlockAll; set(); } },
      { label: () => `CLAYMATION MODE: ${s.clay ? 'ON' : 'OFF'}`, act: () => { s.clay = !s.clay; set(); }, adj: () => { s.clay = !s.clay; set(); } },
      { label: () => `STOP-MOTION: ${s.stopMotion ? 'ON' : 'OFF'}`, act: () => { s.stopMotion = !s.stopMotion; set(); }, adj: () => { s.stopMotion = !s.stopMotion; set(); } },
      { label: () => `RETRO: VERTEX WOBBLE: ${s.wobble ? 'ON' : 'OFF'}`, act: () => { s.wobble = !s.wobble; set(); }, adj: () => { s.wobble = !s.wobble; set(); } },
      { label: () => `RETRO: DITHER + 15-BIT COLOR: ${s.dither ? 'ON' : 'OFF'}`, act: () => { s.dither = !s.dither; set(); }, adj: () => { s.dither = !s.dither; set(); } },
      { label: () => `SCREEN SHAKE: ${s.shake ? 'ON' : 'OFF'}`, act: () => { s.shake = !s.shake; set(); }, adj: () => { s.shake = !s.shake; set(); } },
      { label: () => `REDUCE MOTION: ${s.reduceMotion ? 'ON' : 'OFF'}`, act: () => { s.reduceMotion = !s.reduceMotion; set(); }, adj: () => { s.reduceMotion = !s.reduceMotion; set(); } },
      { label: () => `SCANLINES: ${s.scanlines ? 'ON' : 'OFF'}`, act: () => { s.scanlines = !s.scanlines; set(); }, adj: () => { s.scanlines = !s.scanlines; set(); } },
      { label: () => `OBJECTIVE MARKER: ${s.marker ? 'ON' : 'OFF'}`, act: () => { s.marker = !s.marker; set(); }, adj: () => { s.marker = !s.marker; set(); } },
      { label: () => `FPS COUNTER: ${s.fps ? 'ON' : 'OFF'}`, act: () => { s.fps = !s.fps; set(); }, adj: () => { s.fps = !s.fps; set(); } },
      { label: () => { const i = this.save.scarf ?? 0; return `SCARF: ${SCARVES[i].name}`; }, act: () => { const u = this.unlockedScarves(); let i = this.save.scarf ?? 0; for (let n = 0; n < SCARVES.length; n++) { i = (i + 1) % SCARVES.length; if (u[i]) break; } this.save.scarf = i; this.applyScarf(); const lock = SCARVES.find((_s, k) => !u[k]); if (lock) this.ev.msg(`Next scarf: ${lock.name}. ${lock.hint}.`, 3); this.persist(); this.renderMenu(); } },
      { label: () => `DIFFICULTY: ${DIFF_NAMES[s.difficulty]} (next level)`, act: () => { s.difficulty = (s.difficulty + 1) % 3; set(); }, adj: (d) => { s.difficulty = (s.difficulty + d + 3) % 3; set(); } },
      { label: () => 'RESET PROGRESS', act: () => this.confirmReset(back) },
      { label: () => 'BACK', act: back },
    ], back);
  }
  confirmReset(back: () => void) {
    this.showMenu('RESET PROGRESS?', ['This erases cleared levels, stars and best times.'], [
      { label: () => 'NO, KEEP IT', act: () => this.openSettings(back) },
      { label: () => 'YES, ERASE', act: () => { this.save.levels = {}; this.persist(); this.ev.msg('Progress reset', 1.5); this.openSettings(back); } },
    ], () => this.openSettings(back));
  }
  flash(color: string) { if (this.save.settings.reduceMotion) return; this.hud.flash.style.background = color; this.flashT = 0.28; }
  rumble(v: number) {
    if (this.save.settings.reduceMotion || !navigator.getGamepads) return;
    for (const g of navigator.getGamepads()) {
      const a = (g as unknown as { vibrationActuator?: { playEffect?: (t: string, o: object) => void } } | null)?.vibrationActuator;
      a?.playEffect?.('dual-rumble', { duration: 180, strongMagnitude: Math.min(1, v), weakMagnitude: Math.min(1, v * 0.7) });
    }
  }
  openPause() {
    this.prevState = this.state;
    this.state = 'pause';
    this.audio.muffle(true);
    const resume = () => { this.audio.muffle(false); this.state = this.prevState; this.closeOverlay(); };
    this.showMenu('PAUSED', this.pauseLines(), [
      { label: () => 'RESUME', act: resume },
      { label: () => 'CONTROLS', act: () => this.openControls(() => this.openPause2(resume)) },
      ...(this.levelId === 'hub' ? [{ label: () => 'REPLAY TUTORIAL', act: () => { resume(); this.guide.startTutorial(); } }] : []),
      { label: () => 'SETTINGS', act: () => this.openSettings(() => this.openPause2(resume)) },
      ...(this.levelId !== 'hub' ? [{ label: () => 'RESTART LEVEL', act: () => { this.state = this.prevState; this.enterLevel(this.levelId); } }] : []),
      ...(this.levelId !== 'hub' ? [{ label: () => 'QUIT TO HUB', act: () => { this.state = 'hub'; this.enterLevel('hub'); } }] : []),
    ], resume);
  }
  pauseLines() {
    const w = this.world, lv = this.save.levels;
    const cleared = ['candy', 'chimney', 'factory'].filter((k) => lv[k]?.done).length;
    if (this.levelId === 'hub') return [w.meta.name, `Goal: ${cleared >= 3 ? 'Face the Frost Baron!' : 'Clear all 3 levels (' + cleared + '/3 done)'}`, `Difficulty: ${DIFF_NAMES[this.save.settings.difficulty]}`, '> Walk into a glowing portal to enter a level. The Frost Baron portal opens after all three.'];
    return [w.meta.name, `Goal: ${w.meta.boss ? 'Defeat the Frost Baron' : 'Reach the finish gate'}`, `Time: ${fmtTime(this.levelTime)}`, `Deaths: ${this.levelDeaths}`, `Lights: ${w.lights}/${w.totalLights}`, `Crates: ${w.crates}/${w.totalCrates}`, `Gifts: ${w.gifts}/${w.totalGifts}`, `Golden star: ${w.star ? 'Found' : 'Not yet'}`, '> Bonus: break crates, find gifts and the golden star for 100% completion.'];
  }
  openPause2(resume: () => void) {
    this.showMenu('PAUSED', this.pauseLines(), [
      { label: () => 'RESUME', act: resume },
      { label: () => 'CONTROLS', act: () => this.openControls(() => this.openPause2(resume)) },
      ...(this.levelId === 'hub' ? [{ label: () => 'REPLAY TUTORIAL', act: () => { resume(); this.guide.startTutorial(); } }] : []),
      { label: () => 'SETTINGS', act: () => this.openSettings(() => this.openPause2(resume)) },
      ...(this.levelId !== 'hub' ? [{ label: () => 'RESTART LEVEL', act: () => { this.state = this.prevState; this.enterLevel(this.levelId); } }] : []),
      ...(this.levelId !== 'hub' ? [{ label: () => 'QUIT TO HUB', act: () => { this.state = 'hub'; this.enterLevel('hub'); } }] : []),
    ], resume);
  }

  // ---------- flow ----------
  finishLevel() {
    const w = this.world;
    const r = (a: number, b: number) => (b ? Math.min(1, a / b) : 1);
    const flawless = this.levelDeaths === 0;
    const base = r(w.lights, w.totalLights) * 40 + r(w.crates, w.totalCrates) * 30 + r(w.gifts, w.totalGifts) * 20 + (w.star ? 10 : 0);
    const pct = Math.min(100, Math.floor(base * 0.95) + (flawless ? 5 : 0));
    const scarvesBefore = this.unlockedScarves().filter(Boolean).length;
    const prev = this.save.levels[w.meta.id] ?? { done: false, pct: 0, star: false };
    const record = prev.best === undefined || this.levelTime < prev.best;
    this.save.levels[w.meta.id] = { done: true, pct: Math.max(prev.pct, pct), star: prev.star || w.star, best: record ? +this.levelTime.toFixed(2) : prev.best };
    this.persist();
    this.audio.sfx('clear'); this.audio.music(null);
    w.confetti(this.player.pos);
    this.state = 'clear';
    this.showMenu('LEVEL CLEAR!', [
      w.meta.name,
      `Rating: ${'★'.repeat(pct >= 90 ? 3 : pct >= 60 ? 2 : 1)}${'☆'.repeat(pct >= 90 ? 0 : pct >= 60 ? 1 : 2)}`,
      `Time: ${fmtTime(this.levelTime)}${record ? ' (new record!)' : ` (best ${fmtTime(prev.best ?? 0)})`}`,
      `Lights: ${w.lights}/${w.totalLights}`,
      `Crates: ${w.crates}/${w.totalCrates}`,
      `Gifts: ${w.gifts}/${w.totalGifts}`,
      `Golden star: ${w.star ? 'Found' : 'Not found'}`,
      `Deaths: ${this.levelDeaths}${flawless ? ' (flawless +5%)' : ''}`,
      `Completion: ${pct}%`,
      ...(w.gifts < w.totalGifts ? [`> ${w.totalGifts - w.gifts} gift${w.totalGifts - w.gifts > 1 ? 's' : ''} missed. They hide off the main path, in corners and on high ledges.`] : []),
      ...(!w.star && w.hasStar ? ['> The golden star is hidden somewhere in this level. Look for a side path or a high ledge.'] : []),
      ...(w.crates < w.totalCrates ? ['> Break every crate: spin (J), roll (K) or jump on them.'] : []),
      ...(this.unlockedScarves().filter(Boolean).length > scarvesBefore ? [`> New scarf unlocked: ${SCARVES[this.unlockedScarves().lastIndexOf(true)].name}! Pick it in Settings.`] : []),
      ...(pct >= 90 ? ['> Amazing run!'] : ['> Replay for a better rating: collect more lights and avoid deaths.']),
    ], [{ label: () => 'BACK TO PLAZA', act: () => { this.state = 'hub'; this.enterLevel('hub'); } }]);
  }
  onBossDefeated() {
    const had = this.unlockedScarves()[4];
    this.save.levels['boss'] = { done: true, pct: 100, star: true };
    this.persist();
    this.audio.sfx('clear'); this.audio.music(null);
    this.state = 'victory';
    this.showMenu('CHRISTMAS IS SAVED!', ['The Frost Baron melted and the lights are back on.', 'Merry Christmas from Sir Flurry!', ...(had ? [] : ['> New scarf unlocked: Frost violet! Pick it in Settings.'])], [{ label: () => 'BACK TO PLAZA', act: () => { this.state = 'hub'; this.enterLevel('hub'); } }]);
  }
  gameOver() {
    this.state = 'over'; this.audio.music(null);
    this.showMenu('OUT OF LIVES', ['The snow melts away... but not for long.'], [{ label: () => 'TRY AGAIN IN THE PLAZA', act: () => { this.lives = START_LIVES[this.save.settings.difficulty]; this.state = 'hub'; this.enterLevel('hub'); } }]);
  }

  // ---------- simulation ----------
  step(h: number) {
    const w = this.world, p = this.player;
    if (this.state === 'level' && !p.dead) this.levelTime += h;
    w.update(h);
    p.update(h, this.input);
    const r = interact(w, p, h);
    this.guide.update(h);
    this.lives = p.lives;
    if (this.levelId === 'hub') {
      if (r.portal && !this.trans) this.enterLevel(r.portal);
      else if (r.lockedPortal && this.lockedMsgT <= 0) { this.ev.msg('Locked! Clear all three levels first.', 2); this.audio.sfx('locked'); this.lockedMsgT = 2.2; }
    } else if (r.finished && this.state === 'level' && !p.dead) this.finishLevel();
    else if (this.state === 'level' && !p.dead && w.goal && !w.meta.boss) {
      // automatic checkpoints every quarter of the way, on solid ground only
      const s = w.meta.spawn, g = w.goal.pos, dx = g.x - s.x, dz = g.z - s.z;
      const prog = THREE.MathUtils.clamp(((p.pos.x - s.x) * dx + (p.pos.z - s.z) * dz) / (dx * dx + dz * dz), 0, 1);
      const band = Math.floor(prog * 4);
      if (band > this.autoBand && band < 4 && p.ground && !p.ground.move && !p.ground.crumble && !p.ground.crate && !w.enemies.some((e) => e.state !== 'dead' && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 5) && !w.hazards.some((hz) => Math.hypot(hz.c.x - p.pos.x, hz.c.z - p.pos.z) < 5)) {
        this.autoBand = band; w.checkpoint.set(p.pos.x, p.pos.y + 0.3, p.pos.z); const warmed = !p.hat || p.melt > 0; p.melt = 0; p.hat = true; this.ev.msg(warmed ? 'Checkpoint saved - warmed up!' : 'Checkpoint saved', 1.6); this.audio.sfx(warmed ? 'cocoa' : 'bell'); // breather
      }
    }
    if (p.dead && p.deadT <= 0) {
      p.lives--; this.lives = p.lives; this.levelDeaths++;
      if (p.lives <= 0) { this.gameOver(); return; }
      p.respawn(w.checkpoint);
      w.resetBoulder();
      w.boss?.reset(w);
      p.tailsVisible();
      const WHY: Record<string, string> = { fall: 'You fell', crush: 'Crushed by the snowball', fire: 'Melted by fire', enemy: 'Caught by an enemy', spike: 'Hit by ice spikes', piston: 'Squashed by a piston', hit: 'Ouch' };
      let note = '';
      if ((this.save.settings.difficulty === 0 && this.levelDeaths >= 3) || this.levelDeaths >= 6) { p.shield = true; note = '  Here is a shield, you can do it!'; }
      this.ev.msg(`${WHY[p.deathWhy] ?? 'Ouch'}. Lives left: ${p.lives}.${note}`, 2.6);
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
    const rm = this.save.settings.reduceMotion;
    const ahead = rm ? 0 : THREE.MathUtils.clamp(p.vel.x * 0.12, -1.2, 1.2);
    const fx = (z.mode === 'side' ? p.pos.x : p.pos.x * (w.meta.boss ? 0.6 : 0.85)) + ahead;
    const tf = 62 + (p.rolling && !rm ? 7 : 0) + (p.pounding && !rm ? -4 : 0);
    this.camera.fov += (tf - this.camera.fov) * (1 - Math.exp(-6 * dt));
    const target = new THREE.Vector3(fx + this.camOff.x, fy + this.camOff.y, p.pos.z + this.camOff.z);
    this.camPos.lerp(target, 1 - Math.exp(-9 * dt));
    this.camera.position.copy(this.camPos);
    if (this.shake > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake; this.camera.position.y += (Math.random() - 0.5) * this.shake;
      this.shake *= Math.exp(-5 * dt);
    }
    this.camera.lookAt(fx + this.camLook.x, fy + this.camLook.y, p.pos.z + this.camLook.z);
    w.followCamera(this.camera.position);
    w.updateShadow(p.pos);
  }

  updateHud() {
    const p = this.player, h = this.hud, w = this.world;
    this.guide.updateMarker();
    const playing = this.state === 'level' || this.state === 'hub' || this.state === 'pause';
    const inLevel = this.levelId !== 'hub';
    for (const el of [h.lights, h.lives, h.hat, h.level, h.stars]) el.style.visibility = playing ? 'visible' : 'hidden';
    h.lights.textContent = `LIGHTS ${String(p.lightsTotal % 100).padStart(2, '0')}/100`;
    h.lives.textContent = `LIVES x${this.lives}`;
    const melt = Math.round(p.melt * 100);
    h.hat.textContent = `HAT ${p.hat ? 'ON' : 'OFF!'}${p.shield ? ' +SHIELD' : ''}${melt > 5 ? `  MELT ${melt}%` : ''}`;
    h.hat.className = p.hat ? '' : 'blink';
    const stars = ['candy', 'chimney', 'factory', 'boss'].filter((k) => this.save.levels[k]?.star).length;
    h.stars.textContent = `STARS ${stars}/4`;
    h.level.textContent = !inLevel ? w.meta.name : `${w.meta.name}  ${w.lights}/${w.totalLights}`;
    h.msg.textContent = this.msgT > 0 ? this.msgText : '';
    const b = w.boss;
    h.boss.textContent = b && !b.dead && playing ? `FROST BARON  ${'█'.repeat(Math.max(0, b.hp))}${'░'.repeat(Math.max(0, b.maxHp - b.hp))}` : '';
    h.boss.style.color = b ? (b.hp > 4 ? '#bff0ff' : b.hp > 2 ? '#ffd23f' : '#ff5a5a') : '';
    h.time.textContent = playing && inLevel ? `TIME ${fmtTime(this.levelTime)}` : '';
    { const hc = document.getElementById('h-coll')!; hc.textContent = playing && inLevel && !w.meta.boss ? `Gifts ${w.gifts}/${w.totalGifts} \u00b7 Crates ${w.crates}/${w.totalCrates}` : ''; }
    h.melt.style.width = `${Math.round(p.melt * 100)}%`;
    h.melt.parentElement!.style.visibility = playing && (p.melt > 0.02) ? 'visible' : 'hidden';
    let prog = 0;
    if (inLevel && w.goal) {
      const s = w.meta.spawn, g = w.goal.pos;
      const dx = g.x - s.x, dz = g.z - s.z;
      prog = THREE.MathUtils.clamp(((p.pos.x - s.x) * dx + (p.pos.z - s.z) * dz) / (dx * dx + dz * dz), 0, 1);
    }
    h.prog.style.width = `${Math.round(prog * 100)}%`;
    h.prog.parentElement!.style.visibility = playing && inLevel && w.goal ? 'visible' : 'hidden';
    this.touch?.show(playing && !this.menu.length);
    { const sd = h.time.parentElement!; const vis = !!h.time.textContent || h.melt.parentElement!.style.visibility === 'visible' || h.prog.parentElement!.style.visibility === 'visible'; sd.style.display = vis ? '' : 'none'; }
    h.hint.textContent = playing && !IS_TOUCH ? 'SPACE jump (x2) · J spin · K roll · ROLL in air = ground pound · R retry · Esc pause' : '';
    const best = this.save.levels[this.levelId]?.best;
    if (playing && inLevel && best) h.time.textContent += `  (BEST ${fmtTime(best)})`;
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
    if (this.cardT > 0) this.cardT -= dt;
    this.hud.card.style.opacity = this.cardT > 0 ? '1' : '0';
    if (this.flashT > 0) { this.flashT -= dt; this.hud.flash.style.opacity = String(Math.max(0, this.flashT / 0.28)); }
    this.fpsN++; this.fpsT += dt;
    if (this.fpsT >= 0.5) {
      const fps = this.fpsN / this.fpsT;
      if ((this.state === 'level' || this.state === 'hub') && fps < 24) this.lowFpsT += 0.5; else this.lowFpsT = Math.max(0, this.lowFpsT - 0.25);
      if (this.lowFpsT >= 6 && !this.advised && this.save.settings.quality > 0) { this.advised = true; this.ev.msg('Running slowly? Lower GRAPHICS in Settings (Esc).', 5); } this.hud.fps.textContent = `${Math.round(this.fpsN / this.fpsT)} FPS`; this.fpsN = 0; this.fpsT = 0; }
    if (this.state === 'level' && !this.trans && this.input.pressed('retry')) { this.enterLevel(this.levelId); }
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
      this.world.updateShadow(new THREE.Vector3(0, 0, -2));
    }
    this.updateHud();
    this.rend.render(this.world.scene, this.camera, this.timeAll);
    requestAnimationFrame((t) => this.frame(t));
  }
}

try {
  const game = new Game();
  (window as unknown as { game: Game }).game = game;
} catch (e) {
  console.error(e);
  document.body.innerHTML = '<div style="color:#fff;font:20px monospace;padding:40px;text-align:center">Frostbite Frenzy needs a browser with WebGL 2 enabled.<br>Please try a recent Chrome, Edge, Firefox or Safari.</div>';
}
