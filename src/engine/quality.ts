/** Graphics quality tiers. Mutable singleton `Q` is read by renderer, textures, world and scenery code. */
export interface Quality {
  name: string;
  /** internal render height as a multiple of the real screen height (supersampling when > 1) */
  ss: number;
  msaa: number;
  shadows: boolean;
  shadowSize: number;
  bloom: number;
  /** scenery density multiplier */
  detail: number;
  aniso: number;
  snow: number;
  fog: number;
  texRes: number;
  blurry: string;
}

export const TIERS: Quality[] = [
  { name: 'POTATO', ss: 0.5, msaa: 0, shadows: false, shadowSize: 512, bloom: 0, detail: 0.12, aniso: 1, snow: 0.25, fog: 0.6, texRes: 64, blurry: 'No shadows, no bloom, tiny scenery. For toasters.' },
  { name: 'LOW', ss: 0.65, msaa: 0, shadows: true, shadowSize: 1024, bloom: 0, detail: 0.35, aniso: 2, snow: 0.5, fog: 0.8, texRes: 128, blurry: 'Basic shadows, light scenery.' },
  { name: 'MEDIUM', ss: 0.8, msaa: 2, shadows: true, shadowSize: 2048, bloom: 0.4, detail: 0.6, aniso: 4, snow: 0.8, fog: 1, texRes: 128, blurry: 'Soft shadows, bloom, 2x AA.' },
  { name: 'HIGH', ss: 1, msaa: 4, shadows: true, shadowSize: 2048, bloom: 0.55, detail: 1, aniso: 8, snow: 1, fog: 1, texRes: 128, blurry: 'Full-res, 4x AA, dense scenery.' },
  { name: 'ULTRA', ss: 1.25, msaa: 4, shadows: true, shadowSize: 4096, bloom: 0.6, detail: 1.6, aniso: 16, snow: 1.5, fog: 1.2, texRes: 256, blurry: '1.25x supersampling, sharp shadows, 256px textures, very dense scenery.' },
  { name: 'SUPERCOMPUTER', ss: 1.75, msaa: 8, shadows: true, shadowSize: 8192, bloom: 0.7, detail: 2.6, aniso: 16, snow: 2.5, fog: 1.6, texRes: 512, blurry: '1.75x supersampling, 8x AA, 8K shadows, 512px textures, absurd scenery. Needs a beast of a GPU.' },
];

export const DEFAULT_TIER = 4;
export const Q: Quality = { ...TIERS[DEFAULT_TIER] };
export let tierIndex = DEFAULT_TIER;
export function setQuality(i: number) {
  tierIndex = Math.max(0, Math.min(TIERS.length - 1, Math.round(i)));
  Object.assign(Q, TIERS[tierIndex]);
}
