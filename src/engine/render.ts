import * as THREE from 'three';
import { gfx } from './materials';

const BASE_H = 240;

export class Renderer {
  renderer: THREE.WebGLRenderer;
  rt: THREE.WebGLRenderTarget;
  quad: THREE.Mesh;
  quadScene = new THREE.Scene();
  quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  uniforms = {
    tDiffuse: { value: null as THREE.Texture | null },
    uRes: gfx.uRes,
    uDither: { value: 1 },
    uLevels: { value: 32 },
  };
  width = 320;
  height = BASE_H;
  aspect = 4 / 3;

  constructor(public canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(1);
    this.rt = new THREE.WebGLRenderTarget(320, BASE_H, {
      minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true,
    });
    const m = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform sampler2D tDiffuse; uniform vec2 uRes; uniform float uDither; uniform float uLevels;
        varying vec2 vUv;
        float bayer(vec2 p){
          int x = int(mod(p.x, 4.0)); int y = int(mod(p.y, 4.0));
          int i = x + y * 4;
          float m[16] = float[16](0.,8.,2.,10., 12.,4.,14.,6., 3.,11.,1.,9., 15.,7.,13.,5.);
          return m[i] / 16.0 - 0.5;
        }
        void main(){
          vec3 c = texture2D(tDiffuse, vUv).rgb;
          c = pow(clamp(c, 0.0, 1.0), vec3(1.0/2.2));
          float d = bayer(vUv * uRes) * uDither / uLevels;
          c = floor((c + d) * uLevels + 0.5) / uLevels;
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
    this.quadScene.add(this.quad);
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  resize() {
    const aspect = Math.max(1.2, Math.min(2.2, innerWidth / Math.max(1, innerHeight)));
    this.aspect = aspect;
    this.height = BASE_H;
    this.width = Math.round(BASE_H * aspect);
    this.renderer.setSize(this.width, this.height, false);
    this.rt.setSize(this.width, this.height);
    gfx.uRes.value.set(this.width, this.height);
    const style = this.canvas.style;
    // letterbox to the internal aspect ratio
    const w = Math.min(innerWidth, innerHeight * aspect);
    style.width = `${w}px`;
    style.height = `${w / aspect}px`;
  }

  setDither(on: boolean) { this.uniforms.uDither.value = on ? 1 : 0; }
  setWobble(on: boolean) { gfx.uWobble.value = on ? 1 : 0; }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    camera.aspect = this.aspect;
    camera.updateProjectionMatrix();
    this.renderer.setRenderTarget(this.rt);
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null);
    this.uniforms.tDiffuse.value = this.rt.texture;
    this.renderer.render(this.quadScene, this.quadCam);
  }
}
