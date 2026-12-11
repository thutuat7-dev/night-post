import type {
  FoliageParticle,
  GarlandNode,
  GiftBoxSpec,
  SparkleNode,
  TreeLayoutMetrics,
  TreeLightNode,
} from './types';

export const TAU = Math.PI * 2;

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeOutCubic = (x: number) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);

export const easeOutBack = (x: number) => {
  const c = clamp(x, 0, 1);
  const xm = c - 1;
  return 1 + 2.7 * xm * xm * xm + 1.7 * xm * xm;
};

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface TreeGeometryBundle {
  foliage: FoliageParticle[];
  garland: GarlandNode[];
  lights: TreeLightNode[];
  gifts: GiftBoxSpec[];
  sparkles: SparkleNode[];
}

const PINE_GREENS = ['#1B4B37', '#225B42', '#2B6E4F', '#357D5A', '#478A66', '#245840', '#5C966F'];
const BAUBLE_COLORS = ['#D9463E', '#F0C252', '#4B82BA', '#E67A62', '#FAF2DC', '#A06EB8'];

export function createTreeGeometry(seed = 20261225): TreeGeometryBundle {
  const rng = mulberry32(seed);

  const foliage: FoliageParticle[] = Array.from({ length: 3800 }, () => {
    const tier = Math.floor(rng() * 6);
    const f0 = tier * 0.155;
    const fLocal = rng();
    const f = clamp(f0 + fLocal * 0.22, 0.01, 0.99);
    const angle = rng() * TAU;
    const lobe = 0.84 + 0.16 * Math.sin(angle * (9 - tier) + tier * 1.3);
    const baseCone = (1 - f * 0.88) * (1 - fLocal * 0.22) * lobe;
    const radFrac = Math.pow(rng(), 0.42);
    return {
      f,
      angle,
      rNorm: baseCone * radFrac,
      w: 6 + rng() * 11,
      h: 3.5 + rng() * 6,
      tilt: (rng() - 0.5) * 0.85,
      color: PINE_GREENS[Math.floor(rng() * PINE_GREENS.length)],
      isSnowTip: radFrac > 0.86 && rng() < 0.18,
      alpha: 0.75 + rng() * 0.24,
    };
  });

  // Twin garlands: golden tinsel + red cranberry strand
  const garland: GarlandNode[] = Array.from({ length: 260 }, (_, i) => {
    const isBerry = i >= 160;
    const idx = isBerry ? i - 160 : i;
    const total = isBerry ? 100 : 160;
    const u = idx / (total - 1);
    const f = 0.93 - u * 0.82;
    const angle = u * (isBerry ? 3.5 : 4.5) * TAU + (isBerry ? Math.PI : 0);
    return {
      f,
      angle,
      rNorm: (1 - f * 0.87) * 1.03,
      isBerry,
      jitter: (rng() - 0.5) * 0.02,
    };
  });

  const lights: TreeLightNode[] = Array.from({ length: 135 }, (_, i) => {
    const f = 0.07 + rng() * 0.85;
    const angle = rng() * TAU;
    return {
      f,
      angle,
      rNorm: (1 - f * 0.87) * (0.94 + rng() * 0.1),
      isBauble: i < 50,
      color: BAUBLE_COLORS[i % BAUBLE_COLORS.length],
      size: i < 50 ? 5.5 + rng() * 4.5 : 3.2 + rng() * 2.5,
      phase: rng() * TAU,
      freq: 2.2 + rng() * 3.0,
    };
  });

  const gifts: GiftBoxSpec[] = [
    { dxNorm: -0.92, dy: 12, w: 58, h: 48, fill: '#C8443C', ribbon: '#F2D264', delay: 0.0 },
    { dxNorm: -0.42, dy: 24, w: 54, h: 42, fill: '#2E6A4E', ribbon: '#FDFBF4', delay: 0.09 },
    { dxNorm: 0.08, dy: 28, w: 62, h: 46, fill: '#946DB2', ribbon: '#F2D264', delay: 0.18 },
    { dxNorm: 0.54, dy: 22, w: 52, h: 40, fill: '#E4B24A', ribbon: '#C8443C', delay: 0.27 },
    { dxNorm: 0.96, dy: 12, w: 48, h: 38, fill: '#4E79A7', ribbon: '#F2D264', delay: 0.36 },
  ];

  const sparkles: SparkleNode[] = Array.from({ length: 75 }, () => ({
    x: rng(),
    y: rng(),
    r: 1.4 + rng() * 2.5,
    speed: 0.014 + rng() * 0.028,
    phase: rng() * TAU,
  }));

  return { foliage, garland, lights, gifts, sparkles };
}

export function projectScreenPointToTreeCone(
  px: number,
  py: number,
  metrics: TreeLayoutMetrics,
  rot: number
): { f: number; angle: number; screenX: number; screenY: number } | null {
  const { treeCx, treeBaseY, treeTipY, treeH, treeMaxR } = metrics;
  const f = clamp((treeBaseY - py) / treeH, 0.08, 0.90);
  const maxR = (1 - f * 0.87) * treeMaxR;
  const dx = px - treeCx;
  if (Math.abs(dx) > maxR * 1.15 || py < treeTipY - 10 || py > treeBaseY + 10) return null;
  const phi = Math.asin(clamp(dx / Math.max(12, maxR), -0.95, 0.95));
  const angle = ((phi - rot) % TAU + TAU) % TAU;
  return { f, angle, screenX: px, screenY: py };
}
