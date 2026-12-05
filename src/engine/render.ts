import * as THREE from 'three';
import { gfx, setStyle as setMaterialStyle } from './materials';
import { Q } from './quality';

export type Style = 'hd' | 'ps1';

export class Renderer {
  renderer: THREE.WebGLRenderer;
  rt!: THREE.WebGLRenderTarget;
  quad: THREE.Mesh;
  quadScene = new THREE.Scene();
  quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  uniforms = {
    tDiffuse: { value: null as THREE.Texture | null },
    uRes: gfx.uRes,
    uDither: { value: 0 },
    uLevels: { value: 32 },
    uHD: { value: 1 },
    uBloom: { value: 0.55 },
    uTime: { value: 0 },
    uClay: gfx.uClay,
  };
  style: Style = 'hd';
  width = 960;
  height = 540;
  aspect = 16 / 9;
  private floatOk: boolean;

  constructor(public canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = Q.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.floatOk = this.renderer.extensions.has('EXT_color_buffer_float') || this.renderer.extensions.has('EXT_color_buffer_half_float');
    const m = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform sampler2D tDiffuse; uniform vec2 uRes; uniform float uDither; uniform float uLevels;
        uniform float uHD; uniform float uBloom; uniform float uTime; uniform float uClay;
        float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float a = fract(sin(dot(i, vec2(12.9898, 78.233))) * 43758.5453), b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(12.9898, 78.233))) * 43758.5453), c2 = fract(sin(dot(i + vec2(0.0, 1.0), vec2(12.9898, 78.233))) * 43758.5453), d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(12.9898, 78.233))) * 43758.5453); return mix(mix(a, b, f.x), mix(c2, d, f.x), f.y); }
        varying vec2 vUv;
        float bayer(vec2 p){
          int x = int(mod(p.x, 4.0)); int y = int(mod(p.y, 4.0));
          int i = x + y * 4;
          float m[16] = float[16](0.,8.,2.,10., 12.,4.,14.,6., 3.,11.,1.,9., 15.,7.,13.,5.);
          return m[i] / 16.0 - 0.5;
        }
        float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
        void main(){
          float tilt = clamp(abs(vUv.y - 0.55) * 2.0 - 0.3, 0.0, 1.0) * uClay * 1.4;   // tilt-shift miniature focus
          vec3 c = tilt > 0.0 ? textureLod(tDiffuse, vUv, tilt * 2.6).rgb : texture2D(tDiffuse, vUv).rgb;
          if (uHD > 0.5) {
            if (uBloom > 0.0) {
              vec3 b = textureLod(tDiffuse, vUv, 2.0).rgb * 0.5
                     + textureLod(tDiffuse, vUv, 3.0).rgb * 0.8
                     + textureLod(tDiffuse, vUv, 4.0).rgb * 1.0
                     + textureLod(tDiffuse, vUv, 5.0).rgb * 0.8
                     + textureLod(tDiffuse, vUv, 6.0).rgb * 0.5;
              b /= 3.6;
              float l = dot(b, vec3(0.299, 0.587, 0.114));
              b *= smoothstep(0.55, 1.6, l);
              c += b * uBloom * 2.0;
            }
            c = aces(c * 0.8);
            float g = dot(c, vec3(0.299, 0.587, 0.114));
            c = mix(vec3(g), c, 1.06);                       // saturation
            c = mix(c, c * c * (3.0 - 2.0 * c), 0.28);       // contrast
            c *= vec3(1.07, 1.0, 0.93) * mix(vec3(1.04, 0.97, 1.06), vec3(1.0), smoothstep(0.0, 0.5, g)); // warm highlights, plum shadows
            c = c * 0.94 + vec3(0.035, 0.022, 0.03);      // lifted, soft blacks
            if (uClay > 0.5) {
              vec2 px = vUv * uRes;
              float fp = vnoise(px * 0.09) * 0.6 + vnoise(px * 0.31) * 0.4;        // fingerprint smudges
              float ridge = sin((px.x * 0.7 + px.y * 0.4 + fp * 14.0)) * 0.5 + 0.5;
              c *= 0.84 + fp * 0.3 + ridge * 0.05;
              c = mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, 1.12);
            }
            c = pow(c, vec3(1.0 / 2.2));
            vec2 q = vUv - 0.5;
            c *= mix(vec3(1.0), vec3(1.0, 0.92, 0.86), dot(q, q) * 1.6) * (1.0 - dot(q, q) * 0.7); // warm vignette
            float paper = hash(floor(vUv * uRes * 0.5)) - 0.5;      // fixed paper fibre
            c += paper / 45.0 + (hash(vUv * uRes + fract(uTime)) - 0.5) / 200.0; // film grain / anti banding
          } else {
            c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
            float d = bayer(vUv * uRes) * uDither / uLevels;
            c = floor((c + d) * uLevels + 0.5) / uLevels;
          }
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
    this.quadScene.add(this.quad);
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  setStyle(s: Style) {
    this.style = s;
    setMaterialStyle(s === 'hd');
    this.uniforms.uHD.value = s === 'hd' ? 1 : 0;
    this.uniforms.uBloom.value = Q.bloom;
    this.resize();
  }

  /** Re-apply the current quality tier (resolution, AA, bloom, shadows). */
  applyQuality() {
    this.renderer.shadowMap.enabled = Q.shadows;
    this.renderer.shadowMap.type = Q.shadowSize >= 2048 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.uniforms.uBloom.value = Q.bloom;
    setMaterialStyle(this.style === 'hd');
    this.resize();
  }

  resize() {
    const hd = this.style === 'hd';
    const aspect = Math.max(1.2, Math.min(2.4, innerWidth / Math.max(1, innerHeight)));
    this.aspect = aspect;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const touch = matchMedia('(pointer: coarse)').matches || /[?&]touch=1/.test(location.search);
    this.height = hd ? Math.max(240, Math.min(touch ? 1080 : 2160, Math.round(innerHeight * dpr * Q.ss))) : 240;
    this.width = Math.round(this.height * aspect);
    this.renderer.setSize(this.width, this.height, false);
    gfx.uRes.value.set(this.width, this.height);
    if (this.rt) this.rt.dispose();
    this.rt = new THREE.WebGLRenderTarget(this.width, this.height, {
      type: hd && this.floatOk ? THREE.HalfFloatType : THREE.UnsignedByteType,
      minFilter: hd ? (Q.bloom > 0 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter) : THREE.NearestFilter,
      magFilter: hd ? THREE.LinearFilter : THREE.NearestFilter,
      generateMipmaps: hd && Q.bloom > 0,
      samples: hd ? Math.min(Q.msaa, this.renderer.capabilities.maxSamples) : 0,
      depthBuffer: true,
    });
    const style = this.canvas.style;
    const w = Math.min(innerWidth, innerHeight * aspect);
    style.width = `${w}px`;
    style.height = `${w / aspect}px`;
    this.canvas.style.imageRendering = hd ? 'auto' : 'pixelated';
  }

  setDither(on: boolean) { this.uniforms.uDither.value = on ? 1 : 0; }
  setWobble(on: boolean) { gfx.uWobble.value = on && this.style === 'ps1' ? 1 : 0; }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, t = 0) {
    camera.aspect = this.aspect;
    camera.updateProjectionMatrix();
    this.uniforms.uTime.value = t;
    this.renderer.setRenderTarget(this.rt);
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null);
    this.uniforms.tDiffuse.value = this.rt.texture;
    this.renderer.render(this.quadScene, this.quadCam);
  }
}
