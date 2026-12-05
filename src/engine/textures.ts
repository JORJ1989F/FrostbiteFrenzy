import * as THREE from 'three';
import { Q } from './quality';

const cache = new Map<string, THREE.CanvasTexture>();
let HD = true;
function applyFilter(t: THREE.Texture) {
  t.magFilter = HD ? THREE.LinearFilter : THREE.NearestFilter;
  t.minFilter = HD ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter;
  t.generateMipmaps = HD;
  t.anisotropy = HD ? Q.aniso : 1;
  t.needsUpdate = true;
}
export function setTexQuality(hd: boolean) { HD = hd; for (const t of cache.values()) applyFilter(t); }

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}
type G = CanvasRenderingContext2D;
type R = () => number;

function speckle(g: G, r: R, colors: string[], n: number, size = 64) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[Math.floor(r() * colors.length)];
    g.fillRect(Math.floor(r() * size), Math.floor(r() * size), 1 + Math.floor(r() * 2), 1 + Math.floor(r() * 2));
  }
}
function stripes(g: G, a: string, b: string, w = 16) {
  g.fillStyle = a; g.fillRect(0, 0, 64, 64);
  g.fillStyle = b;
  for (let i = -64; i < 128; i += w * 2) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + w, 0); g.lineTo(i + w + 64, 64); g.lineTo(i + 64, 64); g.closePath(); g.fill();
  }
}

const DRAW: Record<string, (g: G, r: R) => void> = {
  snow: (g, r) => { g.fillStyle = '#f2f8ff'; g.fillRect(0, 0, 64, 64); speckle(g, r, ['#dfeeff', '#ffffff', '#cfe3fa', '#e9f3ff'], 260); },
  snowside: (g, r) => { g.fillStyle = '#a9cdf0'; g.fillRect(0, 0, 64, 64); speckle(g, r, ['#8fb8e6', '#c8e2fa', '#7aa6d8'], 300); g.fillStyle = '#f2f8ff'; g.fillRect(0, 0, 64, 10); },
  ice: (g, r) => {
    g.fillStyle = '#9fe4ff'; g.fillRect(0, 0, 64, 64); speckle(g, r, ['#c9f3ff', '#7fd2f5', '#e8fbff'], 200);
    g.strokeStyle = '#e8fbff'; g.lineWidth = 1;
    for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(r() * 64, r() * 64); g.lineTo(r() * 64, r() * 64); g.stroke(); }
  },
  candy: (g) => stripes(g, '#e8213a', '#ffffff', 10),
  mint: (g) => stripes(g, '#1fae5a', '#ffffff', 10),
  wood: (g, r) => {
    g.fillStyle = '#9a6234'; g.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 16) { g.fillStyle = '#5e3a1c'; g.fillRect(0, y, 64, 1); }
    speckle(g, r, ['#7b4a25', '#b07a46', '#6b4120'], 160);
  },
  metal: (g, r) => {
    g.fillStyle = '#7e8aa0'; g.fillRect(0, 0, 64, 64); speckle(g, r, ['#8d99ae', '#6f7b92'], 160);
    g.fillStyle = '#c9d2e3'; for (const [x, y] of [[4, 4], [58, 4], [4, 58], [58, 58]]) g.fillRect(x, y, 3, 3);
    g.fillStyle = '#556079'; g.fillRect(0, 31, 64, 2);
  },
  conveyor: (g) => {
    g.fillStyle = '#2b2f3a'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#ffcc1a';
    for (let y = 0; y < 64; y += 16) { g.beginPath(); g.moveTo(8, y + 12); g.lineTo(32, y); g.lineTo(56, y + 12); g.lineTo(56, y + 16); g.lineTo(32, y + 4); g.lineTo(8, y + 16); g.closePath(); g.fill(); }
  },
  brick: (g, r) => {
    g.fillStyle = '#7a3524'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#c9b8a4';
    for (let y = 0; y < 64; y += 16) { g.fillRect(0, y, 64, 2); for (let x = (y / 16) % 2 ? 0 : 16; x < 64; x += 32) g.fillRect(x, y, 2, 16); }
    speckle(g, r, ['#8d4130', '#6a2c1d'], 120);
  },
  ginger: (g, r) => { g.fillStyle = '#b56a2c'; g.fillRect(0, 0, 64, 64); speckle(g, r, ['#9c5521', '#c98040'], 140); g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 3); g.fillRect(0, 61, 64, 3); },
  gingerface: (g) => {
    g.fillStyle = '#b56a2c'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#fff';
    g.fillRect(16, 20, 8, 8); g.fillRect(40, 20, 8, 8); g.fillStyle = '#2a1608'; g.fillRect(19, 23, 3, 3); g.fillRect(43, 23, 3, 3);
    g.fillStyle = '#fff'; g.fillRect(14, 42, 36, 4); g.fillRect(12, 38, 4, 4); g.fillRect(48, 38, 4, 4);
    g.fillStyle = '#e8213a'; g.fillRect(16, 8, 32, 4);
  },
  pine: (g, r) => { g.fillStyle = '#1f7a3e'; g.fillRect(0, 0, 64, 64); speckle(g, r, ['#176432', '#2a9a50', '#f2f8ff'], 220); },
  gift: (g) => { g.fillStyle = '#d6203a'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#ffd23f'; g.fillRect(28, 0, 8, 64); g.fillRect(0, 28, 64, 8); },
  coal: (g, r) => { g.fillStyle = '#1b1b22'; g.fillRect(0, 0, 64, 64); speckle(g, r, ['#33333d', '#0e0e12'], 60); },
  fire: (g, r) => { g.fillStyle = '#ff7a1a'; g.fillRect(0, 0, 64, 64); speckle(g, r, ['#ffd23f', '#ff3b1a', '#fff2a8'], 300); },
  crate_orn: (g) => {
    g.fillStyle = '#c4202f'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#ffd23f'; g.fillRect(0, 0, 64, 6); g.fillRect(0, 58, 64, 6); g.fillRect(0, 0, 6, 64); g.fillRect(58, 0, 6, 64);
    g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, rad = i % 2 ? 7 : 16; g.lineTo(32 + Math.cos(a) * rad, 32 + Math.sin(a) * rad); } g.closePath(); g.fill();
  },
  crate_boom: (g) => {
    g.fillStyle = '#1f6f3a'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#ff5a1a'; g.fillRect(0, 0, 64, 6); g.fillRect(0, 58, 64, 6);
    g.fillStyle = '#fff'; g.font = 'bold 22px monospace'; g.fillText('BOOM', 3, 38);
  },
  crate_check: (g) => {
    g.fillStyle = '#2a58c8'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#ffd23f'; g.fillRect(0, 0, 64, 5); g.fillRect(0, 59, 64, 5);
    g.beginPath(); g.moveTo(20, 44); g.quadraticCurveTo(20, 16, 32, 14); g.quadraticCurveTo(44, 16, 44, 44); g.closePath(); g.fill(); g.fillRect(30, 44, 4, 6);
  },
  crate_check_on: (g) => {
    g.fillStyle = '#34c759'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 5); g.fillRect(0, 59, 64, 5);
    g.beginPath(); g.moveTo(20, 44); g.quadraticCurveTo(20, 16, 32, 14); g.quadraticCurveTo(44, 16, 44, 44); g.closePath(); g.fill(); g.fillRect(30, 44, 4, 6);
  },
  crate_shield: (g) => { stripes(g, '#e8213a', '#ffffff', 8); g.fillStyle = '#fff'; g.fillRect(14, 14, 36, 36); g.fillStyle = '#1fae5a'; g.fillRect(18, 18, 28, 28); },
  crate_life: (g) => { g.fillStyle = '#17803a'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#fff'; g.font = 'bold 28px monospace'; g.fillText('+1', 10, 42); g.fillRect(0, 0, 64, 4); g.fillRect(0, 60, 64, 4); },
  shard: (g, r) => { g.fillStyle = '#bff0ff'; g.fillRect(0, 0, 64, 64); speckle(g, r, ['#fff', '#7fd2f5'], 80); },
  baron: (g, r) => { g.fillStyle = '#6fb6ff'; g.fillRect(0, 0, 64, 64); speckle(g, r, ['#c9f3ff', '#3a86e0', '#ffffff'], 240); },
  toy: (g) => { stripes(g, '#ffcc1a', '#2a58c8', 8); },
};

export function tex(name: string): THREE.CanvasTexture {
  let t = cache.get(name);
  if (t) return t;
  const draw = DRAW[name] ?? DRAW.snow;
  const c = document.createElement('canvas');
  const N = Math.max(64, Q.texRes);
  c.width = c.height = N;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingEnabled = false;
  g.scale(N / 64, N / 64);
  const r = rng(hash(name));
  draw(g, r);
  g.setTransform(1, 0, 0, 1, 0, 0);
  // fine grain so surfaces read as material instead of flat color
  const img = g.getImageData(0, 0, N, N), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const px = (i >> 2) % N, py = Math.floor((i >> 2) / N); const wv = (((px >> 1) + (py >> 1)) & 1 ? 5 : -5) + (((px * 7 + py * 3) % 9) < 1 ? -6 : 0); const n = (r() - 0.5) * 16 + wv; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0);
  t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  applyFilter(t);
  cache.set(name, t);
  return t;
}
export function cloneTex(name: string): THREE.CanvasTexture {
  const t = tex(name).clone();
  applyFilter(t);
  return t as THREE.CanvasTexture;
}

export function labelTexture(text: string, color = '#ffffff', w = 512, h = 128): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  const fs = Math.max(14, Math.min(46, Math.floor((w * 0.94) / (Math.max(1, text.length) * 0.6))));
  g.font = `bold ${fs}px "Trebuchet MS", "Segoe UI", sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(8,10,40,0.95)'; g.lineWidth = Math.max(5, fs * 0.26);
  g.strokeText(text, w / 2, h / 2);
  g.fillStyle = color; g.fillText(text, w / 2, h / 2);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
