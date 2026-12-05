import * as THREE from 'three';
import { tex } from './textures';

/** Shared uniforms for the PS1-style vertex snapping. */
export const gfx = {
  uRes: { value: new THREE.Vector2(320, 240) },
  uWobble: { value: 1 },
};

function patch<T extends THREE.Material>(m: T): T {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRes = gfx.uRes;
    sh.uniforms.uWobble = gfx.uWobble;
    sh.vertexShader =
      'uniform vec2 uRes; uniform float uWobble;\n' +
      sh.vertexShader.replace(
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
    m = patch(new THREE.MeshLambertMaterial({ map: tex(texName), color, flatShading: true }));
    cache.set(key, m);
  }
  return m;
}
export function flat(color: number): THREE.MeshLambertMaterial {
  const key = `F:${color}`;
  let m = cache.get(key) as THREE.MeshLambertMaterial | undefined;
  if (!m) { m = patch(new THREE.MeshLambertMaterial({ color, flatShading: true })); cache.set(key, m); }
  return m;
}
export function glow(color: number): THREE.MeshBasicMaterial {
  const key = `B:${color}`;
  let m = cache.get(key) as THREE.MeshBasicMaterial | undefined;
  if (!m) { m = patch(new THREE.MeshBasicMaterial({ color })); cache.set(key, m); }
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
