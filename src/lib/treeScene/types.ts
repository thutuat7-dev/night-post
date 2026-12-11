import type { TreeOrnament } from '@/lib/types';

export interface TreeLayoutMetrics {
  W: number;
  H: number;
  treeCx: number;
  treeBaseY: number;
  treeTipY: number;
  treeH: number;
  treeMaxR: number;
}

export interface FoliageParticle {
  f: number;
  angle: number;
  rNorm: number;
  w: number;
  h: number;
  tilt: number;
  color: string;
  isSnowTip: boolean;
  alpha: number;
}

export interface GarlandNode {
  f: number;
  angle: number;
  rNorm: number;
  isBerry: boolean;
  jitter: number;
}

export interface TreeLightNode {
  f: number;
  angle: number;
  rNorm: number;
  isBauble: boolean;
  color: string;
  size: number;
  phase: number;
  freq: number;
}

export interface GiftBoxSpec {
  dxNorm: number;
  dy: number;
  w: number;
  h: number;
  fill: string;
  ribbon: string;
  delay: number;
}

export interface SparkleNode {
  x: number;
  y: number;
  r: number;
  speed: number;
  phase: number;
}

export interface PluckSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

export interface SantaKinematics {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  climbPhase: number;
  facing: number;
  reachP: number;
  pluckBounce: number;
  climbing: boolean;
  pluckCooldown: number;
  pluckHoldSec: number;
  nearestOrn: TreeOrnament | null;
  nearestScreenX: number;
  nearestScreenY: number;
}

export interface ProjectedOrnament {
  orn: TreeOrnament;
  screenX: number;
  screenY: number;
  w: number;
  h: number;
}
