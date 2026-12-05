import * as THREE from 'three';
import { mat, flat, glow, boxGeo, patched, gfx, sm } from '../engine/materials';
import { cloneTex } from '../engine/textures';
import { Particles } from '../engine/particles';
import { Q } from '../engine/quality';
import type { Player } from './player';
import type { Boss } from './boss';
import type { CrateState, Events, Kind, LevelMeta, Move, MoveSpec, Solid, V3, Zone } from './types';
import { sprite } from './decor';
import { plushCat, jackBox, snowBeast, rockingHorse, toyDragon, sockMonkey, toyTrain, plushReindeer } from './enemies2';
import { Builder } from './objdetail';
import { platformTrim, crateTrim, springTrim, goalTrim, boulderTrim, hazardTrim } from './objdetail';

const TOP: Record<Kind, string> = { snow: 'snow', ice: 'ice', candy: 'candy', mint: 'mint', wood: 'wood', metal: 'metal', conv: 'conveyor', brick: 'brick', roof: 'snow', ginger: 'ginger' };
const SIDE: Record<Kind, string> = { snow: 'snowside', ice: 'ice', candy: 'candy', mint: 'mint', wood: 'wood', metal: 'metal', conv: 'metal', brick: 'brick', roof: 'brick', ginger: 'ginger' };
const CRATE_TEX = { orn: 'crate_orn', boom: 'crate_boom', check: 'crate_check', shield: 'crate_shield', life: 'crate_life' } as const;
const LIGHT_COLORS = [0xff3b3b, 0xffd23f, 0x3bff7a, 0x3bb4ff, 0xff6bf0];

export interface Collect { kind: 'light' | 'gift' | 'star' | 'hat' | 'cocoa'; mesh: THREE.Object3D; pos: V3; taken: boolean; vel?: V3; age: number; bob: number; val?: number }
export interface Enemy {
  kind: 'ginger' | 'nut' | 'wind' | 'plush' | 'jack' | 'yeti' | 'horse' | 'dragon' | 'monkey' | 'train' | 'deer'; mesh: THREE.Group; pos: V3; dir: number; axis: 'x' | 'z';
  min: number; max: number; zmin: number; zmax: number; speed: number;
  state: 'patrol' | 'chase' | 'stunned' | 'dead'; t: number; r: number; h: number; face: number;
  dying?: number; shadow?: THREE.Mesh;
  mode?: string; mt?: number; cd?: number; vx?: number; vy?: number; vz?: number; passive?: boolean; baseY?: number;
}
export interface Hazard { kind: 'fire' | 'spike' | 'piston'; c: V3; s: V3; min: V3; max: V3; base: V3; d: V3; mesh: THREE.Object3D; move?: Move }
export interface Portal { id: string; pos: V3; mesh: THREE.Group; label: THREE.Sprite; locked: boolean }
export interface Boulder { mesh: THREE.Mesh; z: number; x: number; speed: number; r: number; startOffset: number; v0: number; v1: number; startZ: number; endZ: number }

export class World {
  scene = new THREE.Scene();
  solids: Solid[] = [];
  hazards: Hazard[] = [];
  collects: Collect[] = [];
  enemies: Enemy[] = [];
  portals: Portal[] = [];
  winds: { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number; fx: number; fz: number; strength: number; period: number; duty: number; phase: number }[] = [];
  pads: { x0: number; x1: number; z0: number; z1: number; y: number; inside: boolean; mesh: THREE.Mesh }[] = [];
  vents: { pos: THREE.Vector3; period: number; phase: number; glow: THREE.Mesh; on: boolean }[] = [];
  boulder: Boulder | null = null;
  boss: Boss | null = null;
  meta!: LevelMeta;
  goal: { pos: V3; r: number; mesh: THREE.Group } | null = null;
  checkpoint = new THREE.Vector3();
  time = 0;
  player!: Player;
  particles: Particles;
  sky: THREE.Mesh | null = null;
  sun!: THREE.DirectionalLight;
  baseSnow = 400;
  detailHook: ((w: World) => void) | null = null;
  tickers: ((t: number) => void)[] = [];
  /** Re-apply quality settings that live in the world (shadows, snow). */
  applyQuality() {
    this.sun.castShadow = Q.shadows;
    if (Q.shadows) { this.sun.shadow.mapSize.set(Q.shadowSize, Q.shadowSize); this.sun.shadow.map?.dispose(); (this.sun.shadow as unknown as { map: unknown }).map = null; }
    this.particles.setSnow(Math.round(this.baseSnow * Q.snow));
    this.scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined; if (m) (Array.isArray(m) ? m : [m]).forEach((x) => (x.needsUpdate = true)); });
  }
  aurora: THREE.Mesh[] = [];
  // stats
  totalLights = 0; totalCrates = 0; totalGifts = 0;
  lights = 0; crates = 0; gifts = 0; star = false; hasStar = false;
  private lightMeshGeo = new THREE.BoxGeometry(0.34, 0.34, 0.34);
  // v2 systems
  difficulty = 1;
  combo = 0; comboT = 0;
  lightStreak = 0; lastLightT = -9;
  popups: { sp: THREE.Sprite; t: number }[] = [];
  springs: { pos: V3; mesh: THREE.Group; power: number; anim: number }[] = [];
  bells: { mesh: THREE.Group; solid: Solid; swing: number }[] = [];
  spinners: { obj: THREE.Object3D; ax: 'x' | 'y' | 'z'; sp: number }[] = [];
  emitters: { pos: V3; color: number; rate: number; acc: number }[] = [];
  private haloTex: Record<number, THREE.SpriteMaterial> = {};

  constructor(public ev: Events) {
    this.particles = new Particles(this.scene);
    this.scene.add(new THREE.HemisphereLight(0xffe9d2, 0x82608c, 1.35));
    const sun = new THREE.DirectionalLight(0xffc98a, 2.3);
    sun.castShadow = true;
    sun.shadow.mapSize.set(Q.shadowSize, Q.shadowSize); sun.castShadow = Q.shadows;
    const sc = sun.shadow.camera; sc.left = -30; sc.right = 30; sc.top = 30; sc.bottom = -30; sc.near = 1; sc.far = 150;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; sun.shadow.radius = 3;
    this.sun = sun;
    this.scene.add(sun, sun.target);
    const rim = new THREE.DirectionalLight(0xb48aff, 0.7); rim.position.set(0.6, 0.5, -1); this.scene.add(rim);
  }

  // ---------- setup helpers ----------
  setMeta(m: LevelMeta) {
    this.meta = m;
    this.baseSnow = m.snow ?? 400;
    this.particles.setSnow(Math.round(this.baseSnow * Q.snow));
    const warmFog = new THREE.Color(m.fog).lerp(new THREE.Color(0xffd0b8), 0.12); // cozy dusk mist
    this.scene.fog = new THREE.Fog(warmFog, m.fogNear * Q.fog * 0.9, m.fogFar * Q.fog * 0.92);
    this.scene.background = warmFog.clone();
    this.checkpoint.copy(m.spawn);
    // sky dome with vertical gradient
    const g = new THREE.SphereGeometry(260, 12, 8);
    const top = new THREE.Color(m.skyTop), bot = new THREE.Color(m.skyBot);
    const cols: number[] = [];
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const t = THREE.MathUtils.clamp(pos.getY(i) / 260 * 1.4 + 0.1, 0, 1);
      const c = bot.clone().lerp(top, t);
      cols.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    this.sky = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    this.sky.renderOrder = -10;
    this.scene.add(this.sky);
    // moon with soft halo
    const mc = document.createElement('canvas'); mc.width = mc.height = 128;
    const mg = mc.getContext('2d')!; const halo = mg.createRadialGradient(64, 64, 6, 64, 64, 64);
    halo.addColorStop(0, 'rgba(255,250,225,1)'); halo.addColorStop(0.18, 'rgba(255,248,215,0.95)'); halo.addColorStop(0.22, 'rgba(255,248,215,0.35)'); halo.addColorStop(1, 'rgba(255,248,215,0)');
    mg.fillStyle = halo; mg.fillRect(0, 0, 128, 128);
    const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(mc), fog: false, transparent: true, depthWrite: false }));
    moon.scale.set(70, 70, 1); moon.position.set(-90, 120, -170); this.sky.add(moon);
    // stars
    const sp: number[] = [];
    for (let i = 0; i < Math.round(160 * Math.max(0.4, Q.detail)); i++) {
      const a = Math.random() * Math.PI * 2, e = Math.random() * 1.2 + 0.1, r = 240;
      sp.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r);
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false }));
    stars.name = 'stars'; this.scene.add(stars);
    // aurora ribbons
    for (let k = 0; k < 2; k++) {
      const c = document.createElement('canvas'); c.width = 64; c.height = 64;
      const x = c.getContext('2d')!;
      const gr = x.createLinearGradient(0, 0, 0, 64);
      const col = new THREE.Color(m.aurora[k]);
      gr.addColorStop(0, 'rgba(0,0,0,0)');
      gr.addColorStop(0.6, `rgba(${col.r * 255 | 0},${col.g * 255 | 0},${col.b * 255 | 0},0.55)`);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
      const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(420, 70, 12, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
      mesh.position.set(0, 90 + k * 22, -200 + k * 40); mesh.rotation.x = -0.15;
      mesh.renderOrder = -9;
      this.aurora.push(mesh); this.scene.add(mesh);
    }
  }

  zoneAt(p: V3): Zone {
    for (const z of this.meta.zones) if (p.x >= z.x0 && p.x <= z.x1 && p.z >= z.z0 && p.z <= z.z1) return z;
    return { x0: 0, x1: 0, z0: 0, z1: 0, mode: 'follow' };
  }

  /** platform whose TOP surface is at topY. */
  plat(x: number, topY: number, z: number, w: number, d: number, kind: Kind = 'snow', o: { h?: number; move?: MoveSpec; conv?: [number, number]; crumble?: boolean } = {}): Solid {
    const h = o.h ?? 1;
    const geo = boxGeo(w, h, d);
    let materials: THREE.Material[];
    let scroll: THREE.Texture | undefined;
    if (o.conv) {
      const t = cloneTex('conveyor'); t.repeat.set(w / 3, d / 3);
      scroll = t;
      const top = patched(new THREE.MeshLambertMaterial({ map: t, flatShading: true }));
      materials = [mat('metal'), mat('metal'), top, mat('metal'), mat('metal'), mat('metal')];
    } else {
      const s = mat(SIDE[kind]), t = mat(TOP[kind]);
      materials = [s, s, t, s, s, s];
    }
    const mesh = new THREE.Mesh(geo, materials);
    const c = new THREE.Vector3(x, topY - h / 2, z);
    mesh.position.copy(c);
    this.scene.add(mesh);
    { const tr = platformTrim(o.conv ? 'conv' : kind, w, h, d); if (tr) mesh.add(tr); }
    const s: Solid = {
      kind, c, s: new THREE.Vector3(w, h, d), min: new THREE.Vector3(), max: new THREE.Vector3(), base: c.clone(), d: new THREE.Vector3(), mesh, conv: o.conv, scroll,
    };
    if ((kind === 'snow' || kind === 'roof') && !o.move && !o.crumble) {
      const lip = new THREE.Mesh(boxGeo(w + 0.5, 0.3, d + 0.5), mat('snow'));
      lip.position.set(x, topY - 0.12, z); this.scene.add(lip);
    }
    if (o.crumble) s.crumble = { phase: 'idle', t: 0 };
    if (o.move) s.move = { axis: o.move.axis === 'x' ? 0 : o.move.axis === 'y' ? 1 : 2, amp: o.move.amp ?? 3, speed: o.move.speed ?? 1, phase: o.move.phase ?? 0 };
    this.updateBounds(s);
    this.solids.push(s);
    return s;
  }
  private updateBounds(s: Solid) {
    s.min.set(s.c.x - s.s.x / 2, s.c.y - s.s.y / 2, s.c.z - s.s.z / 2);
    s.max.set(s.c.x + s.s.x / 2, s.c.y + s.s.y / 2, s.c.z + s.s.z / 2);
  }

  crate(x: number, y: number, z: number, type: CrateState['type']) {
    const size = 1.2;
    const m = new THREE.Mesh(boxGeo(size, size, size), mat(CRATE_TEX[type]));
    const c = new THREE.Vector3(x, y + size / 2, z);
    m.position.copy(c); this.scene.add(m);
    { const tr = crateTrim(type, size); if (tr) m.add(tr); }
    const st: CrateState = { type, fuse: -1, broken: false, active: false };
    const s: Solid = { kind: 'crate', c, s: new THREE.Vector3(size, size, size), min: new THREE.Vector3(), max: new THREE.Vector3(), base: c.clone(), d: new THREE.Vector3(), mesh: m, crate: st };
    this.updateBounds(s); this.solids.push(s);
    if (type === 'check') {
      const bell = new THREE.Group();
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.5, 6), glow(0xffd23f)); body.position.y = -0.25; bell.add(body);
      const clap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), glow(0xffffff)); clap.position.y = -0.55; bell.add(clap);
      bell.position.set(x, y + size + 0.9, z); this.scene.add(bell);
      this.bells.push({ mesh: bell, solid: s, swing: 0.1 });
    }
    if (type === 'orn') { this.totalCrates++; this.totalLights += 5; }
    else if (type !== 'check') this.totalCrates++;
    return s;
  }

  light(x: number, y: number, z: number) {
    const i = this.collects.length;
    const m = new THREE.Mesh(this.lightMeshGeo, glow(LIGHT_COLORS[i % 5]));
    m.position.set(x, y, z); this.scene.add(m);
    const col = LIGHT_COLORS[i % 5];
    let hm = this.haloTex[col];
    if (!hm) {
      const c = document.createElement('canvas'); c.width = c.height = 32;
      const g = c.getContext('2d')!; const gr = g.createRadialGradient(16, 16, 1, 16, 16, 16);
      gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
      const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter;
      hm = new THREE.SpriteMaterial({ map: t, color: col, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
      this.haloTex[col] = hm;
    }
    const halo = new THREE.Sprite(hm); halo.scale.setScalar(1.6); m.add(halo);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.12, 6), flat(0x2a8a3a)); cap.position.y = 0.22; m.add(cap);
    const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), glow(0xffffff)); m.add(spark);
    this.collects.push({ kind: 'light', mesh: m, pos: new THREE.Vector3(x, y, z), taken: false, age: 0, bob: i * 0.7 });
    this.totalLights++;
  }
  /** Worth 5 lights: placed at risky or skilful spots. */
  bigLight(x: number, y: number, z: number) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.34), glow(0xffd23f)); g.add(m);
    for (let i = 0; i < 4; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.5, 4), glow(0xffffff)); sp.rotation.z = i * Math.PI / 2; sp.position.set(Math.cos(i * Math.PI / 2) * 0.4, Math.sin(i * Math.PI / 2) * 0.4, 0); sp.rotation.z = i * Math.PI / 2 - Math.PI / 2; g.add(sp); }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.04, 5, 14), glow(0xff7a1a)); g.add(ring);
    g.position.set(x, y, z); this.scene.add(g);
    this.collects.push({ kind: 'light', mesh: g, pos: g.position.clone(), taken: false, age: 0, bob: x + z, val: 5 });
    this.totalLights += 5;
  }
  /** Boost pad: touching it gives a burst of speed. */
  boostPad(x: number, y: number, z: number, w = 3, d = 4) {
    const b = new Builder();
    b.box(w, 0.08, d, 0, 0.04, 0, 0x1b1b22);
    for (let i = 0; i < 3; i++) { const zz = d / 2 - 0.7 - i * 0.9; b.box(w * 0.42, 0.05, 0.18, -w * 0.2, 0.1, zz + 0.2, 0xffd23f, 0.6); b.box(w * 0.42, 0.05, 0.18, w * 0.2, 0.1, zz + 0.2, 0xffd23f, -0.6); }
    const m = b.build(true)!; m.position.set(x, y, z); this.scene.add(m);
    this.pads.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y, inside: false, mesh: m });
  }
  lightLine(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, n: number) {
    for (let i = 0; i < n; i++) { const t = n === 1 ? 0 : i / (n - 1); this.light(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t); }
  }
  gift(x: number, y: number, z: number) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(boxGeo(0.9, 0.9, 0.9), mat('gift')); g.add(b);
    for (const sx of [-0.18, 0.18]) { const bow = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.2), glow(0xffd23f)); bow.position.set(sx, 0.55, 0); bow.rotation.z = sx * 3; g.add(bow); }
    const rb1 = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.96, 0.16), glow(0xffd23f)); g.add(rb1);
    const rb2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.96, 0.96), glow(0xffd23f)); g.add(rb2);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.14, 1.0), flat(0xff5a6a)); lid.position.y = 0.42; g.add(lid);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), glow(0xffe680)); knot.position.y = 0.52; g.add(knot);
    for (const s of [-1, 1]) { const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.04), glow(0xffd23f)); tail.position.set(s * 0.12, 0.35, 0.2); tail.rotation.z = s * 0.5; g.add(tail); }
    g.position.set(x, y + 0.6, z); this.scene.add(g);
    this.collects.push({ kind: 'gift', mesh: g, pos: g.position.clone(), taken: false, age: 0, bob: x + z });
    this.totalGifts++;
  }
  starPickup(x: number, y: number, z: number) {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.75), glow(0xffd23f));
    m.scale.z = 0.5; m.position.set(x, y + 1, z); this.scene.add(m);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const pt = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.6, 4), glow(0xffe680)); pt.position.set(Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0); pt.rotation.z = a - Math.PI / 2; m.add(pt); }
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.4), glow(0xffffff)); m.add(core);
    this.collects.push({ kind: 'star', mesh: m, pos: m.position.clone(), taken: false, age: 0, bob: 0 });
    this.hasStar = true;
  }

  enemy(kind: Enemy['kind'], x: number, y: number, z: number, o: { axis?: 'x' | 'z'; range?: number; zrange?: number } = {}) {
    const g = new THREE.Group();
    let r = 0.6, h = 1.5, speed = 2;
    if (kind === 'ginger') {
      const body = new THREE.Mesh(boxGeo(1, 1.1, 0.5), mat('ginger')); body.position.y = 0.75; g.add(body);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.7, 0.45), mat('gingerface')); head.position.y = 1.55; g.add(head);
      const armL = new THREE.Mesh(boxGeo(0.35, 0.8, 0.35), mat('ginger')); armL.position.set(-0.7, 0.9, 0); g.add(armL);
      const armR = armL.clone(); armR.position.x = 0.7; g.add(armR);
      for (const s of [-0.28, 0.28]) { const leg = new THREE.Mesh(boxGeo(0.35, 0.4, 0.4), mat('ginger')); leg.position.set(s, 0.2, 0); leg.name = s < 0 ? 'legA' : 'legB'; g.add(leg); }
      const btn = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.06), glow(0xff3b3b)); btn.position.set(0, 0.9, 0.28); g.add(btn);
      const icing = flat(0xfff4e8);
      for (const s of [-1, 1]) {
        const eyeW = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), flat(0xffffff)); eyeW.position.set(s * 0.18, 1.62, 0.24); g.add(eyeW);
        const pup = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), flat(0x111118)); pup.position.set(s * 0.18, 1.62, 0.33); g.add(pup);
        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.05), icing); brow.position.set(s * 0.18, 1.78, 0.25); brow.rotation.z = -s * 0.4; g.add(brow);
        const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.38), icing); cuff.position.set(s * 0.7, 0.55, 0); g.add(cuff);
        const hand = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), mat('ginger')); hand.position.set(s * 0.7, 0.4, 0); g.add(hand);
        const sock = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.43), icing); sock.position.set(s * 0.28, 0.38, 0); g.add(sock);
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), mat('ginger')); ear.position.set(s * 0.32, 1.98, 0); g.add(ear);
      }
      const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.05), flat(0x4a1c10)); mouth.position.set(0, 1.4, 0.24); g.add(mouth);
      for (let i = 0; i < 3; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), glow([0x3bff7a, 0xffd23f, 0x3bb4ff][i])); d.position.set(-0.3 + i * 0.3, 0.45, 0.27); g.add(d); }
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 6, 14), icing); collar.rotation.x = Math.PI / 2; collar.position.y = 1.22; g.add(collar);
      const zig = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.06), icing); zig.position.set(0, 1.05, 0.27); g.add(zig);
      speed = 2.2; r = 0.6; h = 1.9;
    } else if (kind === 'plush' || kind === 'jack' || kind === 'yeti' || kind === 'horse' || kind === 'dragon' || kind === 'monkey' || kind === 'train' || kind === 'deer') {
      const parts = { plush: plushCat, jack: jackBox, yeti: snowBeast, horse: rockingHorse, dragon: toyDragon, monkey: sockMonkey, train: toyTrain, deer: plushReindeer }[kind]();
      if (kind === 'horse' && parts.body) parts.body.rotation.y = -Math.PI / 2;
      if (parts.body) g.add(parts.body);
      if (parts.extra) g.add(parts.extra);
      if (parts.legA) { parts.legA.name = 'legA'; g.add(parts.legA); }
      if (parts.legB) { parts.legB.name = 'legB'; g.add(parts.legB); }
      if (kind === 'plush') { speed = 2.0; r = 0.7; h = 2.2; } else if (kind === 'jack') { speed = 0; r = 0.6; h = 3.7; } else if (kind === 'yeti') { speed = 1.4; r = 1.1; h = 4.2; } else if (kind === 'horse') { speed = 1.6; r = 0.9; h = 2.9; } else if (kind === 'dragon') { speed = 1.9; r = 0.8; h = 2.6; } else if (kind === 'monkey') { speed = 2.4; r = 0.6; h = 2.3; } else if (kind === 'train') { speed = 3.0; r = 0.7; h = 2.0; } else { speed = 2.1; r = 0.75; h = 3.2; }
    } else if (kind === 'nut') {
      const coat = new THREE.Mesh(boxGeo(1.1, 1.5, 0.8), flat(0xc4202f)); coat.position.y = 1; g.add(coat);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 6, 5), flat(0xf1c08a)); head.position.y = 2.05; g.add(head);
      const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.45, 0.9, 6), flat(0x1b1b22)); hat.position.y = 2.7; g.add(hat);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.12, 6), glow(0xffd23f)); band.position.y = 2.35; g.add(band);
      for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.06), glow(0xffd23f)); b.position.set(0, 1.5 - i * 0.4, 0.42); g.add(b); }
      const legs = new THREE.Mesh(boxGeo(0.9, 0.6, 0.6), flat(0xf4f4f4)); legs.position.y = 0.3; g.add(legs);
      const sword = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.6, 0.1), glow(0xdde6f5)); sword.position.set(0.8, 1.2, 0.2); g.add(sword);
      const gold = glow(0xffd23f);
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), flat(0x111118)); eye.position.set(s * 0.16, 2.12, 0.36); g.add(eye);
        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.05), flat(0x3a2210)); brow.position.set(s * 0.16, 2.24, 0.38); brow.rotation.z = -s * 0.35; g.add(brow);
        const epa = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), gold); epa.position.set(s * 0.62, 1.78, 0); g.add(epa);
        const fringe = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.06, 0.4, 6), gold); fringe.position.set(s * 0.62, 1.5, 0); g.add(fringe);
        const boot = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.7), flat(0x1b1b22)); boot.position.set(s * 0.25, 0.1, 0.05); boot.name = s < 0 ? 'legA' : 'legB'; g.add(boot);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.0, 0.3), flat(0xc4202f)); arm.position.set(s * 0.72, 1.1, 0.05); g.add(arm);
        const glove = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), flat(0xffffff)); glove.position.set(s * 0.72, 0.55, 0.05); g.add(glove);
      }
      const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.3, 0.3), flat(0xe0a870)); jaw.position.set(0, 1.85, 0.3); g.add(jaw);
      const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.05), flat(0xffffff)); teeth.position.set(0, 1.9, 0.46); g.add(teeth);
      const stache = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.08), flat(0xffffff)); stache.position.set(0, 2.0, 0.42); g.add(stache);
      const plume = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.6, 6), glow(0xff3b3b)); plume.position.set(0, 3.35, 0); g.add(plume);
      const belt = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.12, 0.84), flat(0x1b1b22)); belt.position.y = 0.75; g.add(belt);
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.06), gold); buckle.position.set(0, 0.75, 0.44); g.add(buckle);
      speed = 1.5; r = 0.75; h = 3.1;
    } else {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.9, 8), mat('toy')); body.position.y = 0.6; g.add(body);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 0.6), flat(0xffcc1a)); head.position.y = 1.35; g.add(head);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 0.06), glow(0xff3b3b)); eye.position.set(0, 1.4, 0.32); g.add(eye);
      const key = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.15, 0.15), flat(0xc0c8d8)); key.name = 'key'; key.position.set(0, 0.7, -0.6); g.add(key);
      for (const s of [-1, 1]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 10), flat(0x1b1b22)); wheel.rotation.z = Math.PI / 2; wheel.position.set(s * 0.52, 0.22, 0.2); wheel.name = 'wheel'; g.add(wheel);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.12, 8), flat(0xc0c8d8)); hub.rotation.z = Math.PI / 2; hub.position.set(s * 0.52, 0.22, 0.2); g.add(hub);
        const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 5), flat(0xc0c8d8)); ant.position.set(s * 0.2, 1.8, 0); g.add(ant);
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), glow(0xff3b3b)); tip.position.set(s * 0.2, 2.02, 0); g.add(tip);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.5, 0.14), flat(0xc0c8d8)); arm.position.set(s * 0.65, 0.75, 0); g.add(arm);
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.2, 4), flat(0xff7a1a)); claw.rotation.x = Math.PI; claw.position.set(s * 0.65, 0.4, 0); g.add(claw);
      }
      for (let i = 0; i < 4; i++) { const rv = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), flat(0xc0c8d8)); const a = i * Math.PI / 2 + 0.4; rv.position.set(Math.cos(a) * 0.5, 0.95, Math.sin(a) * 0.5); g.add(rv); }
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.57, 0.57, 0.12, 8), glow(0xffd23f)); stripe.position.y = 0.6; g.add(stripe);
      const grille = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.05), flat(0x1b1b22)); grille.position.set(0, 1.22, 0.33); g.add(grille);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.12, 8), flat(0xff3b3b)); cap.position.y = 1.68; g.add(cap);
      speed = 2.4; r = 0.55; h = 1.7;
    }
    { const rig = new THREE.Group(); rig.name = 'rig'; for (const ch of [...g.children]) rig.add(ch); g.add(rig); }
    g.position.set(x, y, z); this.scene.add(g);
    const shadow = this.makeShadow(r * 1.1); shadow.position.set(x, y + 0.03, z);
    const axis = o.axis ?? 'x', range = o.range ?? 3, zr = o.zrange ?? range;
    this.enemies.push({
      kind, mesh: g, pos: g.position, dir: 1, axis,
      min: (axis === 'x' ? x : z) - range, max: (axis === 'x' ? x : z) + range,
      zmin: z - zr, zmax: z + zr, speed, state: 'patrol', t: 0, r, h, face: 0, shadow,
    });
  }

  hazard(kind: Hazard['kind'], x: number, y: number, z: number, w: number, h: number, d: number, move?: MoveSpec) {
    const g = new THREE.Group();
    if (kind === 'fire') {
      for (let i = 0; i < 4; i++) {
        const f = new THREE.Mesh(new THREE.ConeGeometry(Math.min(w, d) * 0.3, h * (0.7 + (i % 2) * 0.4), 5), mat('fire'));
        f.position.set(((i % 2) - 0.5) * w * 0.5, h * 0.4, (Math.floor(i / 2) - 0.5) * d * 0.5); f.name = 'flame'; g.add(f);
      }
    } else if (kind === 'spike') {
      const n = Math.max(1, Math.floor(w / 0.8));
      for (let i = 0; i < n; i++) {
        const s = new THREE.Mesh(new THREE.ConeGeometry(0.35, h, 5), mat('shard'));
        s.position.set(-w / 2 + (i + 0.5) * (w / n), h / 2, 0); g.add(s);
      }
    } else {
      const b = new THREE.Mesh(boxGeo(w, h, d), mat('toy')); g.add(b);
      const rod = new THREE.Mesh(new THREE.BoxGeometry(0.4, 12, 0.4), flat(0x8d99ae)); rod.position.y = h / 2 + 6; g.add(rod);
    }
    { const tr = hazardTrim(kind, w, h, d); if (tr) g.add(tr); }
    const c = new THREE.Vector3(x, y + h / 2, z);
    g.position.set(x, y + (kind === 'piston' ? h / 2 : 0), z);
    this.scene.add(g);
    const hz: Hazard = { kind, c, s: new THREE.Vector3(w, h, d), min: new THREE.Vector3(), max: new THREE.Vector3(), base: c.clone(), d: new THREE.Vector3(), mesh: g };
    if (move) hz.move = { axis: move.axis === 'x' ? 0 : move.axis === 'y' ? 1 : 2, amp: move.amp ?? 3, speed: move.speed ?? 1, phase: move.phase ?? 0 };
    this.hbounds(hz);
    this.hazards.push(hz);
  }
  private hbounds(h: Hazard) {
    // fire/spikes: slightly smaller hitbox
    const sh = h.kind === 'piston' ? 0 : 0.15;
    h.min.set(h.c.x - h.s.x / 2 + sh, h.c.y - h.s.y / 2, h.c.z - h.s.z / 2 + sh);
    h.max.set(h.c.x + h.s.x / 2 - sh, h.c.y + h.s.y / 2, h.c.z + h.s.z / 2 - sh);
  }

  finish(x: number, y: number, z: number, rotY = 0) {
    const g = new THREE.Group();
    for (const sx of [-2.2, 2.2]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 5, 6), mat('candy')); p.position.set(sx, 2.5, 0); g.add(p);
    }
    const top = new THREE.Mesh(boxGeo(5.2, 0.6, 0.6), mat('mint')); top.position.y = 5; g.add(top);
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.6), glow(0xffd23f)); s.position.y = 6; s.name = 'spin'; g.add(s);
    const field = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.6), new THREE.MeshBasicMaterial({ color: 0x9fe4ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
    field.position.y = 2.4; g.add(field);
    const lab = sprite('FINISH', '#ffd23f', 5); lab.position.y = 7.2; g.add(lab);
    { const tr = goalTrim(); if (tr) g.add(tr); }
    g.position.set(x, y, z); g.rotation.y = rotY; this.scene.add(g);
    this.goal = { pos: new THREE.Vector3(x, y + 1, z), r: 2.6, mesh: g };
  }

  addBoulder(startZ: number, endZ: number, v0: number, v1: number, x = 0) {
    const r = 3.4;
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat('snow'));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.98, 0.3, 4, 12), mat('candy')); m.add(ring);
    { const tr = boulderTrim(r); if (tr) m.add(tr); }
    this.scene.add(m);
    this.boulder = { mesh: m, z: startZ - 15, x, speed: v0, r, startOffset: 15, v0, v1, startZ, endZ };
    m.position.set(x, r - 0.5, startZ - 15);
  }

  // ---------- simulation ----------
  update(dt: number) {
    this.time += dt;
    const t = this.time;
    for (const s of this.solids) {
      s.d.set(0, 0, 0);
      if (s.move) {
        const a = s.move.axis;
        const prev = s.c.getComponent(a);
        const nv = s.base.getComponent(a) + Math.sin(t * s.move.speed + s.move.phase) * s.move.amp;
        s.c.setComponent(a, nv);
        s.d.setComponent(a, nv - prev);
        s.mesh.position.copy(s.c);
        this.updateBounds(s);
      }
      if (s.crumble) this.updateCrumble(s, dt);
      if (s.scroll && s.conv) { s.scroll.offset.x -= s.conv[0] * dt * 0.1; s.scroll.offset.y += s.conv[1] * dt * 0.1; }
      if (s.crate && s.crate.fuse >= 0 && !s.crate.broken) {
        s.crate.fuse -= dt;
        const on = Math.floor(s.crate.fuse * 8) % 2 === 0;
        s.mesh.material = on ? mat('crate_boom', 0xff8888) : mat('crate_boom');
        if (Math.floor(s.crate.fuse * 8) !== Math.floor((s.crate.fuse + dt) * 8)) this.ev.sfx('fuse');
        if (s.crate.fuse < 0) this.explode(s);
      }
    }
    for (const h of this.hazards) {
      h.d.set(0, 0, 0);
      if (h.move) {
        const a = h.move.axis;
        const prev = h.c.getComponent(a);
        const nv = h.base.getComponent(a) + Math.sin(t * h.move.speed + h.move.phase) * h.move.amp;
        h.c.setComponent(a, nv);
        h.d.setComponent(a, nv - prev);
        h.mesh.position.set(h.c.x, h.c.y - (h.kind === 'piston' ? 0 : h.s.y / 2), h.c.z);
        this.hbounds(h);
      }
      if (h.kind === 'fire') h.mesh.children.forEach((c, i) => { if (c.name === 'flame') { c.scale.y = 0.8 + Math.sin(t * 9 + i * 2) * 0.25; c.rotation.y = t * 3 + i; } });
    }
    for (const c of this.collects) {
      if (c.taken) continue;
      c.age += dt;
      if (c.kind === 'hat') this.updateHat(c, dt);
      else {
        c.mesh.rotation.y = t * 2.5 + c.bob;
        c.mesh.position.y = c.pos.y + Math.sin(t * 3 + c.bob) * 0.12;
        if (c.kind === 'light') c.mesh.scale.setScalar((c.val && c.val > 1 ? 1.9 : 1) * (1 + Math.sin(t * 6 + c.bob * 3) * 0.14));
      }
    }
    this.updateEnemies(dt);
    this.updateMechanics(dt);
    this.updateExtras(dt);
    for (const fn of this.tickers) fn(t);
    if (this.goal) { const sp = this.goal.mesh.getObjectByName('spin'); if (sp) sp.rotation.y = t * 2; }
    for (const p of this.portals) { p.mesh.rotation.y = Math.sin(t * 0.8) * 0.15; const r = p.mesh.getObjectByName('ring'); if (r) r.rotation.z = t * (p.locked ? 0.3 : 1.5); const dsc = p.mesh.getObjectByName('disc'); if (dsc) dsc.rotation.z = -t * (p.locked ? 0.2 : 1.1); }
    if (this.boulder) this.updateBoulder(dt);
    if (this.boss) this.boss.update(dt, this);
    for (let i = 0; i < this.aurora.length; i++) {
      const am = this.aurora[i].material as THREE.MeshBasicMaterial; am.map!.offset.x = t * 0.01 * (i + 1); am.opacity = 0.7 + Math.sin(t * 0.6 + i * 2) * 0.3;
    }
  }

  /** Mark everything for the shadow pass and keep the shadow window around the player. */
  finalize() {
    this.detailHook?.(this);
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || o === this.sky || o.name === 'blob') return;
      const mt = m.material as THREE.Material | THREE.Material[];
      const first = Array.isArray(mt) ? mt[0] : mt;
      if (first instanceof THREE.MeshBasicMaterial) return;
      if (o.name === 'ground') { m.receiveShadow = true; return; }
      m.castShadow = true; m.receiveShadow = true;
    });
  }
  updateShadow(p: V3) {
    const t = this.sun.target.position;
    t.set(Math.round(p.x), Math.round(p.y), Math.round(p.z));
    this.sun.position.set(t.x - 22, t.y + 44, t.z + 26);
    this.sun.target.updateMatrixWorld();
  }
  followCamera(p: V3) {
    if (this.sky) this.sky.position.copy(p);
    const st = this.scene.getObjectByName('stars'); if (st) st.position.copy(p);
    this.aurora.forEach((a, i) => { a.position.x = p.x; a.position.z = p.z - 200 + i * 40; });
  }

  private updateBoulder(dt: number) {
    const b = this.boulder!;
    const p = this.player;
    if (!p.dead && this.meta.id === 'chimney') {
      const prog = THREE.MathUtils.clamp((p.pos.z - b.startZ) / (b.endZ - b.startZ), 0, 1);
      b.speed = THREE.MathUtils.lerp(b.v0, b.v1, prog) * (this.difficulty === 2 ? 1.12 : this.difficulty === 0 ? 0.9 : 1);
      this.ev.tempo(1 + THREE.MathUtils.clamp((14 - (p.pos.z - b.z)) / 14, 0, 1) * 0.3);
      b.z += b.speed * dt;
      b.x += (p.pos.x - b.x) * Math.min(1, dt * 1.5);
      b.mesh.position.set(b.x, b.r - 0.5, b.z);
      b.mesh.rotation.x += (b.speed / b.r) * dt;
      // lethal when the ball reaches the player
      if (b.z + b.r * 0.85 > p.pos.z && Math.abs(p.pos.x - b.x) < b.r && p.pos.y < b.r * 1.6) p.die('crush');
    }
  }
  resetBoulder() {
    if (!this.boulder) return;
    const b = this.boulder;
    b.z = this.checkpoint.z - 17; b.x = this.checkpoint.x;
    b.mesh.position.set(b.x, b.r - 0.5, b.z);
  }

  private updateHat(c: Collect, dt: number) {
    const v = c.vel!;
    v.y -= 28 * dt;
    c.pos.addScaledVector(v, dt);
    for (const s of this.solids) {
      if (s.crate?.broken || s.off) continue;
      if (c.pos.x > s.min.x && c.pos.x < s.max.x && c.pos.z > s.min.z && c.pos.z < s.max.z && c.pos.y < s.max.y + 0.1 && c.pos.y > s.max.y - 0.7 && v.y < 0) {
        c.pos.y = s.max.y + 0.1; v.y *= -0.45; v.x *= 0.7; v.z *= 0.7;
        if (Math.abs(v.y) < 1) v.set(0, 0, 0);
      }
    }
    c.mesh.position.copy(c.pos);
    c.mesh.rotation.y += dt * 6;
    if (v.lengthSq() > 4 && Math.random() < 0.35) this.particles.burst(c.pos, 0xffffff, 1, 0.5, 0.5);
    if (c.pos.y < this.meta.killY) { c.taken = true; this.scene.remove(c.mesh); }
  }
  dropHat(from: V3) {
    const g = new THREE.Group();
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.5, 8), flat(0x1b1b22)); top.position.y = 0.25; g.add(top);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.08, 8), flat(0x1b1b22)); g.add(brim);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.1, 8), flat(0xc4202f)); band.position.y = 0.12; g.add(band);
    g.position.copy(from).add(new THREE.Vector3(0, 1.8, 0));
    this.scene.add(g);
    this.collects.push({ kind: 'hat', mesh: g, pos: g.position.clone(), taken: false, vel: new THREE.Vector3((Math.random() - 0.5) * 6, 9, (Math.random() - 0.5) * 6), age: 0, bob: 0 });
  }
  clearHats() { for (const c of this.collects) if (c.kind === 'hat' && !c.taken) { c.taken = true; this.scene.remove(c.mesh); } }

  private updateEnemies(dt: number) {
    const p = this.player;
    for (const e of this.enemies) {
      if (e.dying !== undefined && e.dying > 0) {
        e.dying -= dt;
        const k = Math.max(0.05, e.dying / 0.25);
        e.mesh.scale.set(1 + (1 - k) * 0.8, k, 1 + (1 - k) * 0.8);
        if (e.dying <= 0) this.scene.remove(e.mesh);
        continue;
      }
      if (e.state === 'dead') continue;
      if (e.shadow) { e.shadow.visible = !gfx.hd; const gh = this.groundHeightAt(e.pos.x, e.pos.z, e.pos.y + 0.6); e.shadow.position.set(e.pos.x, gh + 0.04, e.pos.z); }
      e.t += dt;
      if (e.state === 'stunned') {
        if (e.t > 1.6) { e.state = 'patrol'; e.t = 0; }
        e.mesh.rotation.z = Math.sin(e.t * 30) * 0.15;
        continue;
      }
      e.mesh.rotation.z = 0;
      const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z;
      if (this.customAI(e, dt, dx, dz)) continue;
      const near = Math.abs(dx) < 9 && Math.abs(dz) < 9 && Math.abs(p.pos.y - e.pos.y) < 2.5;
      if (e.kind === 'wind') {
        if (near && !p.dead) e.state = 'chase'; else if (e.state === 'chase') e.state = 'patrol';
      }
      if (e.state === 'chase') {
        const m = Math.hypot(dx, dz) || 1;
        const sp = 5.4;
        e.pos.x = THREE.MathUtils.clamp(e.pos.x + (dx / m) * sp * dt, e.axis === 'x' ? e.min : e.pos.x - 10, e.axis === 'x' ? e.max : e.pos.x + 10);
        e.pos.z = THREE.MathUtils.clamp(e.pos.z + (dz / m) * sp * dt, e.zmin, e.zmax);
        if (e.axis === 'x') e.pos.x = THREE.MathUtils.clamp(e.pos.x, e.min, e.max);
        e.face = Math.atan2(dx, dz);
      } else {
        const k = e.axis === 'x' ? 'x' : 'z';
        e.pos[k] += e.dir * e.speed * dt;
        if (e.pos[k] > e.max) { e.pos[k] = e.max; e.dir = -1; }
        if (e.pos[k] < e.min) { e.pos[k] = e.min; e.dir = 1; }
        e.face = e.axis === 'x' ? (e.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (e.dir > 0 ? 0 : Math.PI);
      }
      e.mesh.rotation.y = e.face;
      const bob = Math.abs(Math.sin(e.t * (e.state === 'chase' ? 14 : 6))) * 0.12;
      // snap to the surface underneath so nothing sinks into or floats above the floor
      const gh = this.groundHeightAt(e.pos.x, e.pos.z, e.pos.y + 0.7);
      if (gh > -9000) e.pos.y += (gh - e.pos.y) * Math.min(1, dt * 18);
      const rig = e.mesh.getObjectByName('rig')!;
      const chase = e.state === 'chase', w = sm(e.t) * (chase ? 14 : e.kind === 'nut' ? 5 : 8);
      const sn = Math.sin(w), as = Math.abs(sn);
      if (e.kind === 'wind') {
        rig.position.y = as * 0.05; rig.rotation.x = chase ? 0.25 : 0.05; rig.rotation.z = Math.sin(w * 0.5) * 0.05;
        e.mesh.traverse((o) => { if (o.name === 'wheel') o.rotation.x += dt * (chase ? 14 : 6); });
        rig.scale.set(1, 1 + Math.sin(w * 2) * 0.02, 1);
      } else {
        rig.position.y = e.kind === 'train' ? as * 0.1 : e.kind === 'jack' ? Math.pow(as, 0.6) * 0.9 : as * (e.kind === 'nut' || e.kind === 'yeti' ? 0.07 : 0.12);       // step bounce
        rig.rotation.z = e.kind === 'horse' ? 0 : sn * (e.kind === 'nut' || e.kind === 'yeti' ? 0.035 : 0.09);       // waddle
        if (e.kind === 'horse') rig.rotation.x = Math.sin(e.t * 4) * 0.22;
        rig.rotation.x = chase ? 0.18 : 0.04 + as * 0.03;              // lean into movement
        rig.scale.set(1 + (1 - as) * 0.03, 1 - (1 - as) * 0.04 + as * 0.02, 1 + (1 - as) * 0.03); // squash and stretch
        const a = e.mesh.getObjectByName('legA'), b = e.mesh.getObjectByName('legB');
        if (a) { a.position.y = Math.max(0, sn) * 0.16 + (a.userData.y0 ??= a.position.y); a.position.z = sn * 0.12; }
        if (b) { b.position.y = Math.max(0, -sn) * 0.16 + (b.userData.y0 ??= b.position.y); b.position.z = -sn * 0.12; }
      }
      const key = e.mesh.getObjectByName('key'); if (key) key.rotation.z = e.t * 8;
    }
  }

  /** Behaviours beyond plain patrolling. Returns true when it moved/animated the enemy this frame. */
  private customAI(e: Enemy, dt: number, dx: number, dz: number): boolean {
    if (e.kind !== 'plush' && e.kind !== 'yeti' && e.kind !== 'jack') return false;
    const p = this.player, rig = e.mesh.getObjectByName('rig')!;
    const dist = Math.hypot(dx, dz) || 1, level = Math.abs(p.pos.y - e.pos.y) < 2 && !p.dead;
    e.mode ??= e.kind === 'jack' ? 'hide' : 'patrol'; e.mt ??= e.kind === 'jack' ? 1 + Math.random() * 1.5 : 0; e.cd = Math.max(0, (e.cd ?? 1) - dt); e.baseY ??= e.pos.y;
    const snap = (rate = 18) => { const gh = this.groundHeightAt(e.pos.x, e.pos.z, e.pos.y + 0.7); if (gh > -9000) e.pos.y += (gh - e.pos.y) * Math.min(1, dt * rate); };
    const clampBox = (m: number) => { if (e.axis === 'x') e.pos.x = THREE.MathUtils.clamp(e.pos.x, e.min - m, e.max + m); e.pos.z = THREE.MathUtils.clamp(e.pos.z, e.zmin - m, e.zmax + m); };
    rig.rotation.set(0, 0, 0); rig.position.set(0, 0, 0); rig.scale.set(1, 1, 1);
    if (e.kind === 'plush') {
      if (e.mode === 'patrol') { if (dist < 6.5 && level && e.cd <= 0) { e.mode = 'crouch'; e.mt = 0.55; this.ev.sfx('fuse'); } else return false; }
      if (e.mode === 'crouch') {
        e.mt! -= dt; e.face = Math.atan2(dx, dz); e.mesh.rotation.y = e.face;
        rig.scale.set(1.12, 0.66 + Math.sin(e.mt! * 40) * 0.02, 1.12); rig.rotation.x = 0.15;
        if (e.mt! <= 0) { const T = 0.7; e.vx = THREE.MathUtils.clamp(dx / T, -10, 10); e.vz = THREE.MathUtils.clamp(dz / T, -10, 10); e.vy = 30 * T / 2; e.mode = 'leap'; e.mt = 0; this.ev.sfx('jump'); }
        return true;
      }
      if (e.mode === 'leap') {
        e.vy! -= 30 * dt; e.pos.x += e.vx! * dt; e.pos.z += e.vz! * dt; e.pos.y += e.vy! * dt; clampBox(2.5);
        e.face = Math.atan2(e.vx!, e.vz!); e.mesh.rotation.y = e.face; rig.rotation.x = e.vy! > 0 ? -0.35 : 0.3; rig.scale.set(0.92, 1.12, 0.92);
        const gh = this.groundHeightAt(e.pos.x, e.pos.z, e.pos.y + 0.6);
        if (e.vy! < 0 && gh > -9000 && e.pos.y <= gh + 0.05) { e.pos.y = gh; e.mode = 'recover'; e.mt = 0.9; this.particles.burst(e.pos, 0xffffff, 8, 3, 1); this.ev.sfx('thud'); }
        else if (e.pos.y < (e.baseY ?? 0) - 12) this.killEnemy(e);
        return true;
      }
      // recover: dazed, easy to hit
      e.mt! -= dt; rig.scale.set(1.1, 0.85 + (1 - Math.max(0, e.mt!)) * 0.1, 1.1); rig.rotation.z = Math.sin(e.mt! * 30) * 0.05; snap();
      if (e.mt! <= 0) { e.mode = 'patrol'; e.cd = 1.4; }
      return true;
    }
    if (e.kind === 'yeti') {
      if (e.mode === 'patrol') { if (dist < 12 && level && e.cd <= 0) { e.mode = 'roar'; e.mt = 0.9; this.ev.sfx('stomp'); this.ev.shake(0.15); } else return false; }
      if (e.mode === 'roar') {
        e.mt! -= dt; e.face = Math.atan2(dx, dz); e.mesh.rotation.y = e.face; const k = 1 + Math.sin(e.mt! * 22) * 0.04;
        rig.scale.set(k, 1.05, k); rig.rotation.x = -0.2; rig.position.y = Math.abs(Math.sin(e.mt! * 18)) * 0.06; snap();
        if (e.mt! <= 0) { e.mode = 'charge'; e.mt = 1.3; e.vx = dx / dist; e.vz = dz / dist; }
        return true;
      }
      if (e.mode === 'charge') {
        e.mt! -= dt; const nx = e.pos.x + e.vx! * 8.5 * dt, nz = e.pos.z + e.vz! * 8.5 * dt;
        const gh = this.groundHeightAt(nx, nz, e.pos.y + 0.7);
        const ox = e.pos.x, oz = e.pos.z; e.pos.x = nx; e.pos.z = nz; clampBox(3);
        const blocked = gh < -9000 || Math.abs(e.pos.x - nx) > 0.01 || Math.abs(e.pos.z - nz) > 0.01;
        if (gh < -9000) { e.pos.x = ox; e.pos.z = oz; }
        e.face = Math.atan2(e.vx!, e.vz!); e.mesh.rotation.y = e.face; rig.rotation.x = 0.35; rig.position.y = Math.abs(Math.sin(e.t * 16)) * 0.1; snap();
        if (Math.random() < dt * 30) this.particles.puff(e.pos.x, e.pos.y + 0.2, e.pos.z, (Math.random() - 0.5) * 2, 1.5, (Math.random() - 0.5) * 2, 0xeaf4ff, 0.6);
        if (e.mt! <= 0 || blocked) { e.mode = 'patrol'; e.state = 'stunned'; e.t = 0; e.cd = 2.2; this.ev.sfx('thud'); this.ev.shake(0.2); }
        return true;
      }
      return false;
    }
    // jack-in-the-box: sleeps in its box, shakes, then pops up for a while
    const pop = e.mesh.getObjectByName('pop') as THREE.Mesh | undefined;
    e.mt! -= dt;
    if (e.mode === 'hide') {
      e.passive = true; if (pop) pop.visible = false; snap();
      if (e.mt! <= 0) { e.mode = 'shake'; e.mt = 0.8; }
    } else if (e.mode === 'shake') {
      e.passive = true; if (pop) pop.visible = false; rig.rotation.z = Math.sin(e.mt! * 60) * 0.1; rig.position.x = Math.sin(e.mt! * 80) * 0.04; snap();
      if (Math.floor(e.mt! * 8) !== Math.floor((e.mt! + dt) * 8)) this.ev.sfx('fuse');
      if (e.mt! <= 0) { e.mode = 'up'; e.mt = 2.2; e.t = 0; this.ev.sfx('boing'); this.particles.burst(e.pos.clone().setY(e.pos.y + 0.8), 0xffd23f, 10, 3, 3); }
    } else {
      e.passive = false; if (pop) { pop.visible = true; const k = Math.min(1, e.t / 0.18); pop.scale.set(1 - (1 - k) * 0.3, 0.1 + 0.9 * (1 - Math.pow(1 - k, 3)), 1 - (1 - k) * 0.3); }
      e.face = Math.atan2(dx, dz); e.mesh.rotation.y = e.face; rig.rotation.z = Math.sin(e.t * 4) * 0.04; snap();
      if (e.mt! <= 0) { e.mode = 'hide'; e.mt = 2.4; }
    }
    return true;
  }

  killEnemy(e: Enemy) {
    e.state = 'dead'; e.dying = 0.25;
    if (e.shadow) this.scene.remove(e.shadow);
    this.registerHit(e.pos.clone().add(new THREE.Vector3(0, 1.5, 0)));
    this.particles.burst(e.pos.clone().add(new THREE.Vector3(0, 1, 0)), e.kind === 'ginger' ? 0xb56a2c : e.kind === 'nut' ? 0xc4202f : e.kind === 'plush' ? 0xf08a24 : e.kind === 'jack' ? 0xff3b5c : e.kind === 'yeti' ? 0xe9f2fb : e.kind === 'dragon' ? 0x2fb36a : e.kind === 'train' ? 0xd6203a : e.kind === 'horse' ? 0xb0773f : e.kind === 'monkey' ? 0xb8855a : e.kind === 'deer' ? 0x9a6a3c : 0xffcc1a, 16, 5, 3);
    this.ev.sfx('stomp');
  }

  // ---------- crates ----------
  breakCrate(s: Solid, by: 'player' | 'blast' = 'player') {
    const c = s.crate!;
    if (c.broken || c.type === 'check') return;
    c.broken = true; this.scene.remove(s.mesh);
    this.crates++;
    this.particles.burst(s.c, 0xc4202f, 12, 4, 3); this.particles.burst(s.c, 0xffd23f, 8, 3, 4);
    this.ev.sfx('crate');
    this.registerHit(s.c);
    if (c.type === 'orn') { this.addLights(5); this.popup(s.c, '+5', '#ffd23f'); }
    else if (c.type === 'shield') { this.player.shield = true; this.ev.sfx('shield'); this.ev.msg('Candy cane shield!'); }
    else if (c.type === 'life') { this.player.addLife(); }
    else if (c.type === 'boom' && by === 'player') { this.explode(s, true); }
  }
  addLights(n: number) { this.lights += n; this.player.collectLights(n); }

  armBoom(s: Solid) { if (s.crate && s.crate.type === 'boom' && s.crate.fuse < 0 && !s.crate.broken) s.crate.fuse = 1.3; }
  explode(s: Solid, immediate = false) {
    const c = s.crate!;
    if (!c.broken) { c.broken = true; this.scene.remove(s.mesh); this.crates++; }
    c.fuse = -1;
    this.particles.burst(s.c, 0xff7a1a, 30, 9, 4); this.particles.burst(s.c, 0xffd23f, 20, 6, 5);
    this.ev.sfx('boom'); this.ev.shake(0.6);
    const p = this.player;
    if (p.pos.distanceTo(s.c) < 3.2 && !p.dead) p.hurt(s.c);
    for (const o of this.solids) {
      if (o === s || !o.crate || o.crate.broken || o.crate.type === 'check') continue;
      if (o.c.distanceTo(s.c) < 3.6) { if (o.crate.type === 'boom') this.explode(o); else this.breakCrate(o, 'blast'); }
    }
    for (const e of this.enemies) if (e.state !== 'dead' && e.pos.distanceTo(s.c) < 3.6) this.killEnemy(e);
    void immediate;
  }
  activateCheckpoint(s: Solid) {
    const c = s.crate!;
    if (c.active) return;
    c.active = true;
    s.mesh.material = mat('crate_check_on');
    this.checkpoint.set(s.c.x, s.max.y + 0.3, s.c.z);
    this.ev.sfx('bell'); this.ev.msg('Checkpoint!', 1.4);
    this.particles.burst(s.c, 0x34c759, 14, 4, 4);
    const bl = this.bells.find((b) => b.solid === s); if (bl) bl.swing = 1;
    if (this.difficulty === 0 && !this.player.shield) { this.player.shield = true; this.ev.msg('Checkpoint! Easy mode shield', 1.6); }
    this.resetBoulderRef();
  }
  private resetBoulderRef() { /* boulder keeps position on checkpoint; only respawn resets it */ }

  /** Axis-separated AABB movement with step-up tolerance. */
  moveBody(p: Player, dx: number, dy: number, dz: number) {
    const hx = p.hx, h = p.h;
    const pos = p.pos;
    const hit = (s: Solid) =>
      !(s.crate?.broken) && !s.off &&
      pos.x + hx > s.min.x && pos.x - hx < s.max.x &&
      pos.y + h > s.min.y && pos.y < s.max.y &&
      pos.z + hx > s.min.z && pos.z - hx < s.max.z;
    const crush = (s: Solid) => {
      if (s.crate && (p.rolling || p.spinT > 0)) { if (s.crate.type === 'boom') this.explode(s); else this.breakCrate(s); return true; }
      return false;
    };
    if (dx !== 0) {
      pos.x += dx;
      for (const s of this.solids) if (hit(s)) {
        if (crush(s)) continue;
        if (pos.y + (p.vel.y > 0 ? 0.7 : 0.32) >= s.max.y) { pos.y = s.max.y; continue; }
        pos.x = dx > 0 ? s.min.x - hx - 0.001 : s.max.x + hx + 0.001; p.vel.x = 0;
      }
    }
    if (dz !== 0) {
      pos.z += dz;
      for (const s of this.solids) if (hit(s)) {
        if (crush(s)) continue;
        if (pos.y + (p.vel.y > 0 ? 0.7 : 0.32) >= s.max.y) { pos.y = s.max.y; continue; }
        pos.z = dz > 0 ? s.min.z - hx - 0.001 : s.max.z + hx + 0.001; p.vel.z = 0;
      }
    }
    pos.y += dy;
    p.ground = null;
    for (const s of this.solids) if (hit(s)) {
      if (dy <= 0) {
        pos.y = s.max.y; p.ground = s;
        if (p.vel.y < -6 && s.kind !== 'crate') p.landed = Math.min(1, -p.vel.y / 25);
        p.vel.y = 0;
        if (s.crate) this.crateStomp(s, p);
      } else { pos.y = s.min.y - h - 0.001; p.vel.y = 0; }
    }
    // standing probe: keep grounded when resting exactly on a surface
    if (!p.ground && dy < 0.001) {
      for (const s of this.solids) {
        if (s.crate?.broken || s.off) continue;
        if (pos.x + hx > s.min.x && pos.x - hx < s.max.x && pos.z + hx > s.min.z && pos.z - hx < s.max.z && Math.abs(pos.y - s.max.y) < 0.02) { p.ground = s; break; }
      }
    }
  }
  private crateStomp(s: Solid, p: Player) {
    const c = s.crate!;
    if (c.type === 'check') { this.activateCheckpoint(s); return; }
    if (c.type === 'boom') { this.armBoom(s); p.vel.y = p.jumpHeld ? 13 : 10; p.ground = null; this.ev.sfx('stomp'); return; }
    this.breakCrate(s);
    p.vel.y = p.jumpHeld ? 13.5 : 9; p.ground = null; // bounce off a broken crate; hold jump for more height
  }

  // ---------- v2 helpers ----------
  makeShadow(r: number) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 14), new THREE.MeshBasicMaterial({ color: 0x000010, transparent: true, opacity: 0.38, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.visible = !gfx.hd; m.name = 'blob';
    this.scene.add(m);
    return m;
  }
  groundHeightAt(x: number, z: number, y: number): number {
    let best = -9999;
    for (const s of this.solids) {
      if (s.off || s.crate?.broken) continue;
      if (x > s.min.x && x < s.max.x && z > s.min.z && z < s.max.z && s.max.y <= y + 0.5 && s.max.y > best) best = s.max.y;
    }
    return best;
  }
  popup(pos: V3, text: string, color = '#ffffff') {
    const sp = sprite(text, color, 3.4);
    sp.position.copy(pos).add(new THREE.Vector3(0, 1.4, 0));
    this.scene.add(sp);
    this.popups.push({ sp, t: 0 });
  }
  registerHit(pos: V3) {
    this.combo++; this.comboT = 2.5;
    if (this.combo >= 3) {
      const b = this.combo - 2;
      this.addLights(b);
      this.popup(pos, `COMBO x${this.combo} +${b}`, '#ffd23f');
      this.ev.sfx('combo', this.combo);
    }
  }
  spring(x: number, y: number, z: number, power = 18) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 0.25, 8), mat('metal')); base.position.y = 0.12; g.add(base);
    const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.4, 6), flat(0xc0c8d8)); coil.name = 'coil'; coil.position.y = 0.4; g.add(coil);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.14, 8), mat('candy')); top.name = 'top'; top.position.y = 0.65; g.add(top);
    { const tr = springTrim(); if (tr) g.add(tr); }
    g.position.set(x, y, z); this.scene.add(g);
    this.springs.push({ pos: new THREE.Vector3(x, y, z), mesh: g, power, anim: 0 });
  }
  cocoa(x: number, y: number, z: number) {
    const g = new THREE.Group();
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.55, 8), flat(0xf4f4f4)); g.add(mug);
    const choc = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 8), flat(0x5a2f16)); choc.position.y = 0.26; g.add(choc);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.05, 4, 8), flat(0xf4f4f4)); handle.position.x = 0.38; g.add(handle);
    const marsh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), glow(0xffffff)); marsh.position.set(0, 0.36, 0); g.add(marsh);
    g.position.set(x, y + 0.9, z); this.scene.add(g);
    this.collects.push({ kind: 'cocoa', mesh: g, pos: g.position.clone(), taken: false, age: 0, bob: x + z });
  }
  spinner(obj: THREE.Object3D, ax: 'x' | 'y' | 'z', sp: number) { this.spinners.push({ obj, ax, sp }); }
  /** Gusts: push the player along (fx, fz) while active; telegraphed by streaks before each gust. */
  wind(x0: number, x1: number, z0: number, z1: number, y0: number, fx: number, fz: number, strength = 4.5, period = 6, duty = 0.5, phase = 0) {
    this.winds.push({ x0, x1, z0, z1, y0, y1: y0 + 8, fx, fz, strength, period, duty, phase });
  }
  /** Steam vent: glows, then blasts upward and launches whoever stands over it. */
  vent(x: number, y: number, z: number, period = 4, phase = 0) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.2, 10), mat('metal')); base.position.y = 0.1; g.add(base);
    for (let i = 0; i < 5; i++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 0.1), flat(0x15151a)); bar.position.y = 0.22; bar.rotation.y = i * 0.63; g.add(bar); }
    const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.05, 10), new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.2 }));
    gl.position.y = 0.2; g.add(gl);
    g.position.set(x, y, z); this.scene.add(g);
    this.vents.push({ pos: new THREE.Vector3(x, y, z), period, phase, glow: gl, on: false });
  }
  private updateMechanics(dt: number) {
    const p = this.player, t = this.time;
    for (const wn of this.winds) {
      const ph = ((t + wn.phase) % wn.period + wn.period) % wn.period, on = ph < wn.period * wn.duty;
      const warn = !on && ph > wn.period - 0.9;
      const inside = p.pos.x > wn.x0 && p.pos.x < wn.x1 && p.pos.z > wn.z0 && p.pos.z < wn.z1 && p.pos.y > wn.y0 - 1 && p.pos.y < wn.y1;
      if (on || warn) {
        const rate = on ? 22 : 6;
        for (let i = 0; i < rate * dt * 4; i++) { // streaks, drawn only near the player so cost stays tiny
          const x = p.pos.x + (Math.random() - 0.5) * 14, z = p.pos.z + (Math.random() - 0.5) * 14;
          if (x > wn.x0 && x < wn.x1 && z > wn.z0 && z < wn.z1) this.particles.puff(x - wn.fx * 2, wn.y0 + 0.6 + Math.random() * 3, z - wn.fz * 2, wn.fx * (on ? 11 : 3), 0, wn.fz * (on ? 11 : 3), 0xdff2ff, 0.5);
        }
      }
      if (on && inside && !p.dead && !p.pounding) this.moveBody(p, wn.fx * wn.strength * dt, 0, wn.fz * wn.strength * dt);
    }
    for (const pd of this.pads) {
      const on = !p.dead && p.pos.x > pd.x0 && p.pos.x < pd.x1 && p.pos.z > pd.z0 && p.pos.z < pd.z1 && Math.abs(p.pos.y - pd.y) < 1.2;
      if (on && !pd.inside) { p.boostT = 1.4; this.ev.sfx('boing'); this.particles.burst(p.pos, 0xffd23f, 10, 3, 1); }
      if (on) p.boostT = Math.max(p.boostT, 1.0);
      pd.inside = on;
      (pd.mesh.material as THREE.MeshLambertMaterial).emissive?.setScalar(0);
    }
    for (const v of this.vents) {
      const ph = ((t + v.phase) % v.period + v.period) % v.period;
      const warn = ph > v.period - 1.3 && ph <= v.period - 0.45, blast = ph > v.period - 0.45;
      const mat = v.glow.material as THREE.MeshBasicMaterial; mat.opacity = blast ? 0.95 : warn ? 0.35 + 0.35 * Math.sin(t * 25) : 0.15;
      if (warn && Math.random() < dt * 20) this.particles.puff(v.pos.x + (Math.random() - 0.5) * 0.8, v.pos.y + 0.3, v.pos.z + (Math.random() - 0.5) * 0.8, 0, 2, 0, 0xffb060, 0.5);
      if (blast) {
        for (let i = 0; i < 3; i++) this.particles.puff(v.pos.x + (Math.random() - 0.5) * 0.8, v.pos.y + 0.3, v.pos.z + (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 1.5, 9 + Math.random() * 4, (Math.random() - 0.5) * 1.5, 0xffffff, 0.7);
        if (!v.on) { v.on = true; this.ev.sfx('boing'); }
        if (!p.dead && Math.hypot(p.pos.x - v.pos.x, p.pos.z - v.pos.z) < 1.0 && p.pos.y > v.pos.y - 0.3 && p.pos.y < v.pos.y + 1.2) { p.vel.y = 17; p.ground = null; p.jumps = 1; p.jumping = false; p.pounding = false; }
      } else v.on = false;
    }
  }
  emitter(x: number, y: number, z: number, color: number, rate = 3) { this.emitters.push({ pos: new THREE.Vector3(x, y, z), color, rate, acc: Math.random() }); }
  confetti(pos: V3) {
    for (const c of [0xff3b3b, 0xffd23f, 0x3bff7a, 0x3bb4ff, 0xff6bf0]) this.particles.burst(pos.clone().add(new THREE.Vector3(0, 3, 0)), c, 14, 7, 6);
  }
  groundPound(p: Player) {
    this.ev.shake(0.5); this.ev.sfx('pound');
    this.particles.burst(p.pos, 0xffffff, 22, 7, 1.5);
    p.poundT = 0.25;
    for (const s of this.solids) {
      const c = s.crate;
      if (!c || c.broken || c.type === 'check') continue;
      if (Math.hypot(s.c.x - p.pos.x, s.c.z - p.pos.z) < 2.6 && Math.abs(s.c.y - p.pos.y) < 1.8) { if (c.type === 'boom') this.explode(s); else this.breakCrate(s); }
    }
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      if (Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 2.8 && Math.abs(e.pos.y - p.pos.y) < 2) {
        if (e.kind === 'nut' || e.kind === 'yeti') { e.state = 'stunned'; e.t = 0; this.ev.sfx('stomp'); } else this.killEnemy(e);
      }
    }
  }
  private updateCrumble(s: Solid, dt: number) {
    const c = s.crumble!;
    if (c.phase === 'idle') { if (this.player.ground === s) { c.phase = 'shake'; c.t = 0; } return; }
    c.t += dt;
    if (c.phase === 'shake') {
      s.mesh.position.x = s.c.x + Math.sin(this.time * 70) * 0.07;
      if (c.t > 0.55) { c.phase = 'fall'; c.t = 0; this.ev.sfx('crumble'); this.particles.burst(s.c, 0xdfeeff, 12, 3, 1); }
    } else if (c.phase === 'fall') {
      const dy = -12 * dt; s.c.y += dy; s.d.y = dy; s.mesh.position.copy(s.c); this.updateBounds(s);
      if (c.t > 1.2) { c.phase = 'gone'; c.t = 0; s.off = true; s.mesh.visible = false; }
    } else if (c.t > 3.5 && !(this.player.pos.distanceTo(s.base) < 2)) {
      s.c.copy(s.base); s.mesh.position.copy(s.c); this.updateBounds(s); s.off = false; s.mesh.visible = true; c.phase = 'idle'; c.t = 0;
    }
  }
  private updateExtras(dt: number) {
    const t = this.time;
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }
    for (const sp of this.springs) {
      if (sp.anim > 0) sp.anim = Math.max(0, sp.anim - dt * 3);
      const top = sp.mesh.getObjectByName('top'), coil = sp.mesh.getObjectByName('coil');
      if (top) top.position.y = 0.65 + Math.sin(sp.anim * Math.PI) * 0.35;
      if (coil) coil.scale.y = 1 + Math.sin(sp.anim * Math.PI) * 0.9;
    }
    for (const b of this.bells) { b.mesh.rotation.z = Math.sin(t * 14) * b.swing * 0.6; b.swing = Math.max(0.06, b.swing * Math.exp(-2.5 * dt)); }
    for (const s of this.spinners) s.obj.rotation[s.ax] += s.sp * dt;
    for (const e of this.emitters) {
      e.acc += dt * e.rate;
      while (e.acc >= 1) { e.acc -= 1; this.particles.burst(e.pos, e.color, 1, 0.5, 1.5); }
    }
    for (const p of this.popups) {
      p.t += dt; p.sp.position.y += dt * 1.7; p.sp.material.opacity = Math.max(0, 1 - p.t / 1.2);
      if (p.t > 1.2) { this.scene.remove(p.sp); p.sp.material.map?.dispose(); p.sp.material.dispose(); }
    }
    this.popups = this.popups.filter((p) => p.t <= 1.2);
  }
}
