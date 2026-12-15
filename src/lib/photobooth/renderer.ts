import type {
  PhotoboothFilterStyle,
  PhotoboothPaperStyle,
  PhotoboothStickerPlacement,
} from '@/lib/types';
import { STICKER_BY_ID, stickerToDataUrl } from './stickers';

export const PAPER_PALETTES: Record<
  PhotoboothPaperStyle,
  { label: string; bg: string; ink: string; muted: string; accent: string }
> = {
  cream: { label: 'Warm Cream', bg: '#F6F4EF', ink: '#161412', muted: '#5A534C', accent: '#C8342E' },
  berry: { label: 'Berry Red', bg: '#A3283A', ink: '#FFF8EC', muted: '#F4D8CE', accent: '#F4CF67' },
  pine: { label: 'Pine Green', bg: '#2C513D', ink: '#FFF8EC', muted: '#CFE0D4', accent: '#F4CF67' },
  midnight: { label: 'Midnight', bg: '#1D2C44', ink: '#FFF8EC', muted: '#C3CFE0', accent: '#F4CF67' },
};

export const FILTER_LABELS: Record<PhotoboothFilterStyle, string> = {
  bw: 'Silver B&W',
  warm: 'Warm Film',
  vintage: 'Cozy Sepia',
  color: 'Soft Color',
};

export function getLiveFilterCss(filter: PhotoboothFilterStyle): string {
  switch (filter) {
    case 'bw':
      return 'grayscale(1) contrast(1.18) brightness(0.96)';
    case 'warm':
      return 'contrast(1.06) saturate(1.12) sepia(0.18) brightness(1.02)';
    case 'vintage':
      return 'sepia(0.45) contrast(1.08) brightness(0.98) saturate(0.88)';
    case 'color':
    default:
      return 'contrast(1.04) brightness(1.02)';
  }
}

/**
 * Captures a cropped frame from a video or image element and develops it
 * with darkroom aesthetics (inspired by `other half` silver-gelatin B&W + warm film).
 */
export function captureAndDevelopFrame(
  source: HTMLVideoElement | HTMLImageElement,
  targetW: number,
  targetH: number,
  filter: PhotoboothFilterStyle,
  mirrored = true
): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = targetW;
  out.height = targetH;
  const ctx = out.getContext('2d')!;

  const srcW = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const srcH = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;

  // Center-crop to exact target aspect ratio
  const targetRatio = targetW / targetH;
  const srcRatio = srcW / Math.max(1, srcH);
  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;
  if (srcRatio > targetRatio) {
    sw = srcH * targetRatio;
    sx = (srcW - sw) * 0.5;
  } else {
    sh = srcW / targetRatio;
    sy = (srcH - sh) * 0.5;
  }

  ctx.save();
  if (mirrored) {
    ctx.translate(targetW, 0);
    ctx.scale(-1, 1);
  }
  ctx.filter = getLiveFilterCss(filter);
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, targetW, targetH);
  ctx.restore();

  // Darkroom silver-gelatin tone curve + subtle vignette + micro film grain
  if (filter === 'bw') {
    const imgData = ctx.getImageData(0, 0, targetW, targetH);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
      // Gentle S-curve with warm charcoal blacks (#0F0E0D) and creamy highlights (#F1EFEA)
      const curved = Math.max(0, Math.min(1, lum < 0.5 ? 2 * lum * lum * 0.96 + lum * 0.04 : 1 - 2 * (1 - lum) * (1 - lum) * 0.94));
      const grain = (Math.random() - 0.5) * 9;
      d[i] = Math.max(13, Math.min(242, Math.round(14 + curved * 226 + grain)));
      d[i + 1] = Math.max(13, Math.min(240, Math.round(14 + curved * 224 + grain)));
      d[i + 2] = Math.max(12, Math.min(236, Math.round(13 + curved * 220 + grain)));
    }
    ctx.putImageData(imgData, 0, 0);
  } else {
    // Subtle grain overlay for warm / vintage / color
    ctx.save();
    ctx.globalAlpha = 0.045;
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#1a1410';
      ctx.fillRect(Math.random() * targetW, Math.random() * targetH, 1.8, 1.8);
    }
    ctx.restore();
  }

  // Soft lens vignette
  const vig = ctx.createRadialGradient(
    targetW * 0.5,
    targetH * 0.5,
    Math.min(targetW, targetH) * 0.34,
    targetW * 0.5,
    targetH * 0.5,
    Math.max(targetW, targetH) * 0.72
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(14,12,10,0.22)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, targetW, targetH);

  return out;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image`));
    img.src = src;
  });
}

function drawTornEdgeClip(ctx: CanvasRenderingContext2D, w: number, h: number, seed = 17): void {
  let s = seed;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const step = 12;
  const amp = 2.6;
  ctx.beginPath();
  ctx.moveTo(4, 3);
  for (let x = step; x < w - 4; x += step) ctx.lineTo(x, 2 + rand() * amp);
  ctx.lineTo(w - 3, 4);
  for (let y = step; y < h - 4; y += step) ctx.lineTo(w - 2 - rand() * amp, y);
  ctx.lineTo(w - 4, h - 3);
  for (let x = w - step; x > 4; x -= step) ctx.lineTo(x, h - 2 - rand() * amp);
  ctx.lineTo(3, h - 4);
  for (let y = h - step; y > 4; y -= step) ctx.lineTo(2 + rand() * amp, y);
  ctx.closePath();
}

export interface RenderStripOptions {
  mode: 'solo' | 'duo';
  leftFrames: string[]; // 4 dataURLs or image URLs (full frames in solo; left halves in duo)
  rightFrames?: string[]; // 4 right halves in duo mode
  paperStyle: PhotoboothPaperStyle;
  stickers: PhotoboothStickerPlacement[];
  caption: string;
  dateLabel: string;
  includeDuoHeart?: boolean;
}

/**
 * Composites the full 4-frame vertical torn-edge photo strip (640 x 1540)
 * with paper fibers, organic frame jitter, center seam + heart sticker (duo),
 * gold star charm, all user-placed holiday stickers, and footer inscription.
 */
export async function renderPhotoStripCanvas(opts: RenderStripOptions): Promise<HTMLCanvasElement> {
  const W = 640;
  const padX = 30;
  const padTop = 34;
  const gap = 16;
  const frameW = W - padX * 2; // 580
  const frameH = opts.mode === 'duo' ? 290 : 326; // 2:1 for duo split-half; cozy portrait-ish 16:9 for solo
  const footerH = 104;
  const H = padTop + frameH * 4 + gap * 3 + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const palette = PAPER_PALETTES[opts.paperStyle] || PAPER_PALETTES.cream;

  // Torn-edge deckle paper silhouette
  ctx.save();
  drawTornEdgeClip(ctx, W, H, 42);
  ctx.clip();

  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, W, H);

  // Micro paper fiber speckles (inspired by `other half`)
  let s = 1337;
  const rand = () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 1100; i++) {
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(42,32,24,0.06)';
    ctx.fillRect(rand() * W, rand() * H, 1.5, 1.5);
  }

  // Draw 4 photo frames
  const loadedLeft = await Promise.all(opts.leftFrames.slice(0, 4).map((src) => loadImage(src)));
  const loadedRight =
    opts.mode === 'duo' && opts.rightFrames?.length === 4
      ? await Promise.all(opts.rightFrames.slice(0, 4).map((src) => loadImage(src)))
      : null;

  for (let i = 0; i < 4; i++) {
    const y = padTop + i * (frameH + gap);
    const jitterX = (rand() - 0.5) * 2.2;
    const jitterRot = (rand() - 0.5) * 0.005;

    ctx.save();
    ctx.translate(padX + frameW / 2 + jitterX, y + frameH / 2);
    ctx.rotate(jitterRot);
    ctx.translate(-frameW / 2, -frameH / 2);

    ctx.fillStyle = '#181614';
    ctx.fillRect(0, 0, frameW, frameH);

    if (opts.mode === 'duo') {
      const halfW = frameW / 2;
      if (loadedLeft[i]) ctx.drawImage(loadedLeft[i], 0, 0, halfW, frameH);
      if (loadedRight?.[i]) ctx.drawImage(loadedRight[i], halfW, 0, halfW, frameH);
      // Iconic 2px warm semi-transparent center seam
      ctx.fillStyle = 'rgba(246, 242, 234, 0.55)';
      ctx.fillRect(halfW - 1, 0, 2, frameH);
    } else {
      if (loadedLeft[i]) ctx.drawImage(loadedLeft[i], 0, 0, frameW, frameH);
    }

    // Subtle inset border
    ctx.strokeStyle = 'rgba(22, 20, 18, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0, 0, frameW, frameH);
    ctx.restore();
  }

  // Automatic Frame 1 center paper-heart sticker in Duo mode + chrome star on Frame 4
  if (opts.mode === 'duo' && opts.includeDuoHeart !== false) {
    const heartDef = STICKER_BY_ID.get('paper_heart');
    if (heartDef) {
      try {
        const hImg = await loadImage(stickerToDataUrl(heartDef.svg));
        ctx.save();
        ctx.translate(W * 0.5, padTop + frameH * 0.62);
        ctx.rotate(-0.04);
        ctx.shadowColor = 'rgba(0,0,0,0.22)';
        ctx.shadowBlur = 8;
        ctx.drawImage(hImg, -42, -42, 84, 84);
        ctx.restore();
      } catch {
        // ignore
      }
    }
  }

  // Draw all user-placed interactive stickers
  for (const st of opts.stickers) {
    const def = STICKER_BY_ID.get(st.stickerId);
    if (!def) continue;
    try {
      const img = await loadImage(stickerToDataUrl(def.svg));
      const size = 92 * (st.scale || 1);
      ctx.save();
      ctx.translate(st.x * W, st.y * H);
      ctx.rotate(((st.rotation || 0) * Math.PI) / 180);
      ctx.shadowColor = 'rgba(22, 16, 12, 0.22)';
      ctx.shadowBlur = 7;
      ctx.shadowOffsetY = 3;
      ctx.drawImage(img, -size / 2, -size / 2, size, size);
      ctx.restore();
    } catch {
      // ignore
    }
  }

  // Footer caption + date stamp
  const footerTop = padTop + frameH * 4 + gap * 3;
  ctx.fillStyle = palette.ink;
  ctx.font = '700 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(opts.caption || 'NIGHT POST · PHOTO BOOTH', W * 0.5, footerTop + 40);

  ctx.fillStyle = palette.muted;
  ctx.font = '600 17px monospace';
  ctx.fillText(`★  ${opts.dateLabel}  ★`, W * 0.5, footerTop + 74);

  ctx.restore();
  return canvas;
}

export type PolaroidFrameTheme = 'classic' | 'lights' | 'candy' | 'holly' | 'ginger';

export const POLAROID_FRAME_THEMES: Array<{
  id: PolaroidFrameTheme;
  label: string;
  swatch: string;
  ink: string;
  muted: string;
}> = [
  { id: 'classic', label: 'Cream', swatch: '#F7F3EA', ink: '#2B231D', muted: '#7A6C60' },
  { id: 'lights', label: 'Lights', swatch: '#FAF2DF', ink: '#2B231D', muted: '#7E6A52' },
  { id: 'candy', label: 'Candy', swatch: '#C83B37', ink: '#2B231D', muted: '#8E2B29' },
  { id: 'holly', label: 'Holly', swatch: '#294E3B', ink: '#FDF8EE', muted: '#CBE0D3' },
  { id: 'ginger', label: 'Ginger', swatch: '#C68853', ink: '#FFF9F0', muted: '#F6E1C8' },
];

export interface RenderSinglePolaroidOptions {
  photoSrc: string;
  doodleCanvas?: HTMLCanvasElement | null;
  frameTheme?: PolaroidFrameTheme;
  paperStyle?: PhotoboothPaperStyle;
  stickers?: PhotoboothStickerPlacement[];
  caption?: string;
  dateLabel: string;
}

export const POLAROID_WIDTH = 720;
export const POLAROID_HEIGHT = 900;
export const POLAROID_PHOTO_RECT = { x: 56, y: 64, w: 608, h: 652 };

function drawTinyStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? r : r * 0.34;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawTinyHeart(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, color: string) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.55);
  ctx.bezierCurveTo(-s * 1.1, -s * 0.15, -s * 0.65, -s * 1.05, 0, -s * 0.35);
  ctx.bezierCurveTo(s * 0.65, -s * 1.05, s * 1.1, -s * 0.15, 0, s * 0.55);
  ctx.fill();
  ctx.restore();
}

function drawHollyCluster(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number, angle: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Two cozy holly leaves
  const drawLeaf = (rot: number) => {
    ctx.save();
    ctx.rotate(rot);
    ctx.fillStyle = '#3F7D58';
    ctx.strokeStyle = '#1B3828';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(18, -14, 38, -4);
    ctx.quadraticCurveTo(28, 4, 36, 12);
    ctx.quadraticCurveTo(14, 14, 0, 0);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };
  drawLeaf(-0.45);
  drawLeaf(2.55);

  // Three red berries
  const berries = [
    [-6, 3],
    [6, 3],
    [0, -6],
  ];
  for (const [bx, by] of berries) {
    ctx.fillStyle = '#D93B36';
    ctx.beginPath();
    ctx.arc(bx, by, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(bx - 2, by - 2, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSnowflake(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(r * 0.28, -r * 0.78);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(-r * 0.28, -r * 0.78);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws the cute Christmas Polaroid border onto any 720×900 canvas
 * (shared between live preview and final PNG export so they match 100%!).
 */
export function drawPolaroidFrameBase(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  theme: PolaroidFrameTheme
): void {
  const { x: px, y: py, w: pw, h: ph } = POLAROID_PHOTO_RECT;
  ctx.clearRect(0, 0, W, H);

  if (theme === 'candy') {
    // Candy-cane striped outer border + warm cream inner card
    ctx.fillStyle = '#FAF5EC';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.strokeStyle = '#D23B36';
    ctx.lineWidth = 20;
    for (let d = -H; d < W + H; d += 44) {
      ctx.beginPath();
      ctx.moveTo(d, 0);
      ctx.lineTo(d + H, H);
      ctx.stroke();
    }
    ctx.restore();

    // Inner clean cream mat
    const rim = 22;
    ctx.fillStyle = '#FAF6EE';
    ctx.beginPath();
    ctx.roundRect(rim, rim, W - rim * 2, H - rim * 2, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(210, 59, 54, 0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Cute red hearts on bottom corners
    drawTinyHeart(ctx, 74, H - 72, 13, '#D23B36');
    drawTinyHeart(ctx, W - 74, H - 72, 13, '#D23B36');
    drawTinyStar(ctx, 108, H - 64, 7, '#E8B84A');
    drawTinyStar(ctx, W - 108, H - 64, 7, '#E8B84A');
  } else if (theme === 'holly') {
    ctx.fillStyle = '#294E3B';
    ctx.fillRect(0, 0, W, H);

    // Subtle snow speckles around the border
    const flakes = [
      [30, 140, 10],
      [690, 210, 11],
      [28, 520, 9],
      [692, 560, 10],
      [140, 32, 9],
      [560, 30, 10],
      [115, H - 74, 12],
      [W - 115, H - 74, 12],
    ];
    for (const [fx, fy, fr] of flakes) {
      drawSnowflake(ctx, fx, fy, fr, 'rgba(253, 248, 238, 0.55)');
    }
    // Delicate inner gold hairline
    ctx.strokeStyle = 'rgba(244, 207, 103, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, W - 36, H - 36);

    // Holly clusters in opposite corners
    drawHollyCluster(ctx, 58, 52, 1.05, -0.2);
    drawHollyCluster(ctx, W - 58, H - 56, 1.05, 0.25);
    drawTinyStar(ctx, W - 52, 42, 9, '#F4CF67');
    drawTinyStar(ctx, 52, H - 52, 9, '#F4CF67');
  } else if (theme === 'ginger') {
    // Cozy gingerbread cookie border with scalloped white royal icing!
    ctx.fillStyle = '#C68853';
    ctx.fillRect(0, 0, W, H);

    // Royal icing wavy piping along all 4 edges
    ctx.save();
    ctx.strokeStyle = '#FFF9F0';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.setLineDash([14, 14]);
    ctx.strokeRect(20, 20, W - 40, H - 40);
    ctx.restore();

    // Inner icing corner dots & sugar hearts
    const corners = [
      [34, 34],
      [W - 34, 34],
      [34, H - 34],
      [W - 34, H - 34],
    ];
    for (const [cx, cy] of corners) {
      drawTinyHeart(ctx, cx, cy, 10, '#D9433E');
    }
    drawTinyStar(ctx, 118, H - 78, 9, '#FFF9F0');
    drawTinyStar(ctx, W - 118, H - 78, 9, '#FFF9F0');
    drawTinyHeart(ctx, 82, H - 72, 10, '#2F6A4A');
    drawTinyHeart(ctx, W - 82, H - 72, 10, '#2F6A4A');
  } else if (theme === 'lights') {
    // Warm cream card with swooping Christmas fairy-light wire along top & bottom!
    ctx.fillStyle = '#FAF2DF';
    ctx.fillRect(0, 0, W, H);

    const drawLightGarland = (yBase: number, sag: number) => {
      ctx.save();
      ctx.strokeStyle = '#3B5241';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(16, yBase);
      ctx.quadraticCurveTo(W * 0.25, yBase + sag, W * 0.5, yBase + 4);
      ctx.quadraticCurveTo(W * 0.75, yBase + sag, W - 16, yBase);
      ctx.stroke();

      const colors = ['#E45046', '#F4C44E', '#3E8A61', '#65B5E8', '#E45046', '#F4C44E', '#3E8A61', '#E45046', '#F4C44E'];
      for (let i = 0; i < colors.length; i++) {
        const t = (i + 0.6) / (colors.length + 0.2);
        const bx = 16 + t * (W - 32);
        const halfT = t < 0.5 ? t * 2 : (t - 0.5) * 2;
        const by = yBase + 4 * halfT * (1 - halfT) * (sag * 0.65) + 8;

        // Warm glow halo
        const g = ctx.createRadialGradient(bx, by + 4, 1, bx, by + 4, 18);
        g.addColorStop(0, `${colors[i]}88`);
        g.addColorStop(1, `${colors[i]}00`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx, by + 4, 18, 0, Math.PI * 2);
        ctx.fill();

        // Bulb cap & bulb
        ctx.fillStyle = '#3B5241';
        ctx.fillRect(bx - 3, by - 4, 6, 4);
        ctx.fillStyle = colors[i];
        ctx.beginPath();
        ctx.ellipse(bx, by + 5, 5.5, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    drawLightGarland(22, 24);
    drawLightGarland(H - 36, 20);
    drawTinyStar(ctx, 28, 360, 8, '#E8B84A');
    drawTinyStar(ctx, W - 28, 410, 8, '#E8B84A');
  } else {
    // Classic warm cream Polaroid with subtle stitched margin
    ctx.fillStyle = '#F7F3EA';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.strokeStyle = 'rgba(143, 114, 88, 0.28)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.strokeRect(20, 20, W - 40, H - 40);
    ctx.restore();
  }

  // Subtle photo frame bezel
  ctx.strokeStyle = 'rgba(22, 20, 18, 0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(px - 1, py - 1, pw + 2, ph + 2);
}

/**
 * Composites a single 4:5 Polaroid photo (Days 5 & 10) with:
 * - Hand-drawn Christmas frame border (Cream / Lights / Candy / Holly / Ginger)
 * - Developed single photo inside the Polaroid window
 * - Freehand pen doodles drawn directly on BOTH the face & border
 * - Minimal date inscription in the bottom Polaroid chin
 */
export async function renderSinglePolaroidCanvas(
  opts: RenderSinglePolaroidOptions
): Promise<HTMLCanvasElement> {
  const W = POLAROID_WIDTH;
  const H = POLAROID_HEIGHT;
  const { x: px, y: py, w: pw, h: ph } = POLAROID_PHOTO_RECT;
  const theme: PolaroidFrameTheme = opts.frameTheme || 'classic';
  const themeMeta = POLAROID_FRAME_THEMES.find((t) => t.id === theme) || POLAROID_FRAME_THEMES[0];

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.save();
  drawTornEdgeClip(ctx, W, H, 73);
  ctx.clip();

  // 1. Decorative Christmas Polaroid border
  drawPolaroidFrameBase(ctx, W, H, theme);

  // 2. Subtle paper fiber speckles
  let s = 2026;
  const rand = () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(42,32,24,0.04)';
    ctx.fillRect(rand() * W, rand() * H, 1.5, 1.5);
  }

  // 3. Developed photo
  ctx.fillStyle = '#181614';
  ctx.fillRect(px, py, pw, ph);
  try {
    const img = await loadImage(opts.photoSrc);
    ctx.drawImage(img, px, py, pw, ph);
  } catch {
    // fallback dark frame
  }
  ctx.strokeStyle = 'rgba(22, 20, 18, 0.2)';
  ctx.lineWidth = 2;
  ctx.strokeRect(px, py, pw, ph);

  // 4. Minimal bottom inscription
  const footerCenterY = py + ph + (H - (py + ph)) * 0.44;
  ctx.fillStyle = themeMeta.ink;
  ctx.font = '700 28px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(opts.caption || opts.dateLabel, W * 0.5, footerCenterY);

  if (opts.caption) {
    ctx.fillStyle = themeMeta.muted;
    ctx.font = '600 18px monospace';
    ctx.fillText(opts.dateLabel, W * 0.5, footerCenterY + 34);
  }

  // 5. Freehand drawing layer (drawn across face & Polaroid border!)
  if (opts.doodleCanvas) {
    ctx.drawImage(opts.doodleCanvas, 0, 0, W, H);
  }

  ctx.restore();
  return canvas;
}

/**
 * Exports a 1080×1920 (9:16 story) keepsake card PNG inspired by `other half`.
 */
export function renderStoryCardCanvas(
  stripCanvas: HTMLCanvasElement,
  heading: string,
  subtitle: string
): HTMLCanvasElement {
  const W = 1080;
  const H = 1920;
  const out = document.createElement('canvas');
  out.width = W;
  out.height = H;
  const ctx = out.getContext('2d')!;

  ctx.fillStyle = '#EDE8E0';
  ctx.fillRect(0, 0, W, H);

  // Paper grain dots
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(22,20,18,0.05)';
    ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2);
  }

  // Top-left condensed header
  ctx.fillStyle = '#161412';
  ctx.font = '800 54px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`♥  ${heading.toUpperCase()}`, 72, 130);

  // Centered tilted photo strip with realistic soft shadow
  const scale = Math.min(720 / stripCanvas.width, 1460 / stripCanvas.height);
  const drawW = stripCanvas.width * scale;
  const drawH = stripCanvas.height * scale;

  ctx.save();
  ctx.translate(W * 0.5, H * 0.52);
  ctx.rotate(-0.032);
  ctx.shadowColor = 'rgba(22, 18, 14, 0.28)';
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 24;
  ctx.drawImage(stripCanvas, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();

  // Bottom-left colophon
  ctx.fillStyle = '#5A534C';
  ctx.font = '600 28px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`night post · ${subtitle}`, 72, H - 72);

  return out;
}
