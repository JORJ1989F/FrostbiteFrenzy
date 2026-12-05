import * as THREE from 'three';

export type Kind = 'snow' | 'ice' | 'candy' | 'mint' | 'wood' | 'metal' | 'conv' | 'brick' | 'roof' | 'ginger';
export type V3 = THREE.Vector3;

export interface MoveSpec { axis: 'x' | 'y' | 'z'; amp?: number; speed?: number; phase?: number }
export interface Move { axis: 0 | 1 | 2; amp: number; speed: number; phase: number }

export interface CrateState {
  type: 'orn' | 'boom' | 'check' | 'shield' | 'life';
  fuse: number; // <0 = idle
  broken: boolean;
  active: boolean; // checkpoint activated
}

export interface Solid {
  kind: Kind | 'crate';
  c: V3; s: V3; min: V3; max: V3; base: V3; d: V3;
  mesh: THREE.Mesh;
  move?: Move;
  conv?: [number, number];
  crate?: CrateState;
  scroll?: THREE.Texture;
  off?: boolean;
  crumble?: { phase: 'idle' | 'shake' | 'fall' | 'gone'; t: number };
}

export interface Zone { x0: number; x1: number; z0: number; z1: number; mode: 'follow' | 'side' | 'chase'; lockZ?: number }

export interface LevelMeta {
  id: string; name: string; music: string;
  fog: number; fogNear: number; fogFar: number;
  skyTop: number; skyBot: number; aurora: [number, number];
  spawn: V3; killY: number; zones: Zone[];
  boss?: boolean;
  snow?: number;
}

export interface Events {
  sfx(name: string, arg?: number): void;
  shake(v: number): void;
  msg(text: string, t?: number): void;
  tempo(v: number): void;
  flash(color: string): void;
}
