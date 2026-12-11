'use client';

import { getDoorShape } from './doorShapes';

/**
 * Composites each day's crayon drawing into a postage stamp whose EXACT SHAPE
 * matches that day's Advent House door:
 * - wide (1140×720)
 * - tall (720×1140)
 * - square (960×960)
 * - circle (960×960 round scalloped wax-crayon stamp!)
 */
export function compositeStampPng(
  drawingCanvas: HTMLCanvasElement,
  dayIndex: number,
  sendDateLabel: string
): string {
  const spec = getDoorShape(dayIndex);
  const W = spec.canvasWidth;
  const H = spec.canvasHeight;

  const out = document.createElement('canvas');
  out.width = W;
  out.height = H;
  const ctx = out.getContext('2d');
  if (!ctx) return drawingCanvas.toDataURL('image/png');

  ctx.clearRect(0, 0, W, H);

  if (spec.shape === 'circle') {
    const cx = W / 2;
    const cy = H / 2;
    const outerR = Math.min(W, H) * 0.46;

    // 1. Cream scalloped circular stamp silhouette
    ctx.save();
    ctx.fillStyle = '#FAF5E8';
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.fill();

    // Scalloped circular perforations around the rim
    ctx.globalCompositeOperation = 'destination-out';
    const teeth = 36;
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * outerR, cy + Math.sin(a) * outerR, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Pastel crayon ring
    const ringR = outerR - 36;
    ctx.fillStyle = spec.stampPastel;
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#382E28';
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Clipped circular artwork
    const artR = ringR - 54;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, artR, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(drawingCanvas, cx - artR, cy - artR, artR * 2, artR * 2);
    ctx.restore();

    ctx.strokeStyle = '#382E28';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy, artR, 0, Math.PI * 2);
    ctx.stroke();

    // Top & bottom curved/centered crayon captions
    ctx.fillStyle = '#382E28';
    ctx.font = 'bold 34px Gaegu, cursive, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`NIGHT POST · 2026`, cx, cy - artR - 26);

    ctx.fillStyle = '#C8443C';
    ctx.font = 'bold 40px Gaegu, cursive, sans-serif';
    ctx.fillText(`DAY ${String(dayIndex).padStart(2, '0')}`, cx, cy + artR + 28);

    drawPostmark(ctx, cx + artR * 0.45, cy + artR * 0.45, sendDateLabel);
    return out.toDataURL('image/png');
  }

  // Rectangular (wide, tall, or square) perforated crayon stamp
  const margin = 24;
  const stampX = margin;
  const stampY = margin;
  const stampW = W - margin * 2;
  const stampH = H - margin * 2;

  ctx.save();
  ctx.fillStyle = '#FAF5E8';
  ctx.fillRect(stampX, stampY, stampW, stampH);

  ctx.globalCompositeOperation = 'destination-out';
  const toothR = 12;
  const toothStep = 36;
  for (let x = stampX + 18; x <= stampX + stampW - 18; x += toothStep) {
    ctx.beginPath();
    ctx.arc(x, stampY, toothR, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, stampY + stampH, toothR, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let y = stampY + 18; y <= stampY + stampH - 18; y += toothStep) {
    ctx.beginPath();
    ctx.arc(stampX, y, toothR, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(stampX + stampW, y, toothR, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const pad = 54;
  ctx.fillStyle = spec.stampPastel;
  ctx.fillRect(pad, pad, W - pad * 2, H - pad * 2);
  ctx.strokeStyle = '#382E28';
  ctx.lineWidth = 3.5;
  ctx.setLineDash([12, 6]);
  ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
  ctx.setLineDash([]);

  const artX = pad + 24;
  const artY = pad + 58;
  const artW = W - artX * 2;
  const artH = H - artY - (pad + 68);

  ctx.save();
  ctx.beginPath();
  ctx.rect(artX, artY, artW, artH);
  ctx.clip();
  ctx.drawImage(drawingCanvas, artX, artY, artW, artH);
  ctx.restore();

  ctx.strokeStyle = '#382E28';
  ctx.lineWidth = 3;
  ctx.strokeRect(artX, artY, artW, artH);

  ctx.fillStyle = '#382E28';
  ctx.font = 'bold 34px Gaegu, cursive, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('NIGHT POST', artX, pad + 30);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#C8443C';
  ctx.fillText('2026', artX + artW, pad + 30);

  ctx.fillStyle = '#382E28';
  ctx.font = 'bold 42px Gaegu, cursive, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`DAY ${String(dayIndex).padStart(2, '0')}`, artX, H - pad - 34);

  ctx.font = 'bold 26px Gaegu, cursive, sans-serif';
  ctx.fillStyle = '#6A5B50';
  ctx.textAlign = 'right';
  ctx.fillText('AIR MAIL · CRAYON', artX + artW, H - pad - 34);

  drawPostmark(ctx, W - 185, H - 185, sendDateLabel);
  return out.toDataURL('image/png');
}

function drawPostmark(ctx: CanvasRenderingContext2D, pmX: number, pmY: number, sendDateLabel: string) {
  ctx.save();
  ctx.translate(pmX, pmY);
  ctx.rotate(-0.22);

  const stampPass = (alpha: number, offset: number) => {
    ctx.save();
    ctx.translate(offset, offset);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#9E332B';
    ctx.fillStyle = '#9E332B';

    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, 0, 96, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 78, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-76, -18);
    ctx.lineTo(76, -18);
    ctx.moveTo(-76, 18);
    ctx.lineTo(76, 18);
    ctx.stroke();

    ctx.font = 'bold 19px Gaegu, cursive, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NIGHT POST', 0, -42);
    ctx.fillText('AIR MAIL', 0, 42);
    ctx.font = 'bold 22px Gaegu, cursive, sans-serif';
    ctx.fillText(sendDateLabel.toUpperCase(), 0, 0);
    ctx.restore();
  };

  stampPass(0.2, 2);
  stampPass(0.72, 0);
  ctx.restore();
}
