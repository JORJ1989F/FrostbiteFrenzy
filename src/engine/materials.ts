import * as THREE from 'three';
import { tex, setTexQuality } from './textures';

/** Shared uniforms for the PS1-style vertex snapping. */
export const gfx = {
  uRes: { value: new THREE.Vector2(320, 240) },
  uWobble: { value: 0 },
  uClay: { value: 0 },
  hd: true,
  stopMotion: false,
};
/** Quantise animation time to 12 fps when stop-motion is on (claymation look). */
export function sm(t: number): number { return gfx.stopMotion ? Math.floor(t * 12) / 12 : t; }
const SHINY = new Set(['ice', 'candy', 'mint', 'metal', 'shard', 'baron', 'toy', 'gift', 'ginger']);

function patch<T extends THREE.Material>(m: T): T {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRes = gfx.uRes;
    sh.uniforms.uWobble = gfx.uWobble;
    sh.uniforms.uClay = gfx.uClay;
    sh.vertexShader =
      'uniform vec2 uRes; uniform float uWobble; uniform float uClay;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed += normal * (sin(position.x * 3.1 + position.y * 2.3) * sin(position.z * 2.7 + position.x * 1.7) + 0.5 * sin(position.y * 7.3 + position.z * 5.1)) * 0.035 * uClay;`).replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        { vec4 q = gl_Position; vec2 n = q.xy / q.w;
          vec2 sn = floor(n * 0.5 * uRes + 0.5) / (0.5 * uRes);
          q.xy = mix(n, sn, uWobble) * q.w; gl_Position = q; }`
      );
  };
  m.customProgramCacheKey = () => 'ps1';
  return m;
}

const cache = new Map<string, THREE.Material>();

export function mat(texName: string, color = 0xffffff): THREE.MeshLambertMaterial {
  const key = `L:${texName}:${color}`;
  let m = cache.get(key) as THREE.MeshLambertMaterial | undefined;
  if (!m) {
    m = patch(SHINY.has(texName)
      ? (new THREE.MeshPhongMaterial({ map: tex(texName), color, flatShading: !gfx.hd, shininess: 14, specular: 0x2a2420 }) as unknown as THREE.MeshLambertMaterial)
      : new THREE.MeshLambertMaterial({ map: tex(texName), color, flatShading: !gfx.hd }));
    cache.set(key, m);
  }
  return m;
}
export function flat(color: number): THREE.MeshLambertMaterial {
  const key = `F:${color}`;
  let m = cache.get(key) as THREE.MeshLambertMaterial | undefined;
  if (!m) { m = patch(new THREE.MeshLambertMaterial({ color, flatShading: !gfx.hd })); cache.set(key, m); }
  return m;
}
export function glow(color: number): THREE.MeshBasicMaterial {
  const key = `B:${color}`;
  let m = cache.get(key) as THREE.MeshBasicMaterial | undefined;
  if (!m) { m = patch(new THREE.MeshBasicMaterial({ color })); m.color.multiplyScalar(2.6); cache.set(key, m); } // HDR-bright so it blooms
  return m;
}
export function patched<T extends THREE.Material>(m: T): T { return patch(m); }

/** Box geometry whose UVs tile every 3 world units. */
export function boxGeo(w: number, h: number, d: number): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const sc = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++)
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, (uv.getX(i) * sc[f][0]) / 3, (uv.getY(i) * sc[f][1]) / 3);
    }
  return g;
}

/** Switch between smooth HD shading and faceted retro shading. */
export function setStyle(hd: boolean) {
  gfx.hd = hd;
  for (const m of cache.values()) {
    const l = m as THREE.MeshLambertMaterial;
    if ('flatShading' in l) { l.flatShading = !hd; l.needsUpdate = true; }
  }
  setTexQuality(hd);
}
