import { TAU, clamp } from './geometry';
import type { TreeLayoutMetrics } from './types';

/**
 * Draws the hand-crafted candlelit cozy Christmas living room:
 * - Timber wall panels, oak floorboards & plush circular crimson rug
 * - Brick fireplace with evergreen wreath, 3 flickering candles, 2 penfriend stockings & crackling fire
 * - Starry snow window looking out to a lit winter cottage + cozy crimson armchair
 * - Big plump hand-drawn crayon snowman waving hello beside the tree
 * - Warm overhead fairy-light garlands
 */
export function drawCozyLivingRoom(
  ctx: CanvasRenderingContext2D,
  metrics: TreeLayoutMetrics,
  realT: number
): void {
  const { W, H, treeCx, treeBaseY, treeMaxR } = metrics;

  // 1. Warm timber wall gradient
  const wallGrad = ctx.createLinearGradient(0, 0, 0, H);
  wallGrad.addColorStop(0, '#271E26');
  wallGrad.addColorStop(0.54, '#44302F');
  wallGrad.addColorStop(0.77, '#5B3D32');
  wallGrad.addColorStop(1, '#3D271E');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(255, 232, 198, 0.045)';
  ctx.lineWidth = 2;
  for (let x = 28; x < W; x += 52) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H * 0.77);
    ctx.stroke();
  }

  // 2. Warm oak floorboards & circular crimson rug
  ctx.fillStyle = '#593826';
  ctx.fillRect(0, H * 0.77, W, H * 0.23);
  ctx.strokeStyle = 'rgba(26, 15, 9, 0.3)';
  ctx.lineWidth = 1.5;
  for (let y = H * 0.80; y < H; y += 22) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  ctx.fillStyle = '#9D2E29';
  ctx.beginPath();
  ctx.ellipse(treeCx, treeBaseY + 26, treeMaxR * 1.52, 38, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#E8C57B';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.ellipse(treeCx, treeBaseY + 26, treeMaxR * 1.36, 31, 0, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);

  // 3. LEFT: Brick Fireplace + Wreath + 3 Candles + 2 Stockings
  const fpW = Math.min(210, W * 0.19);
  const fpH = Math.min(255, H * 0.35);
  const fpX = Math.max(22, W * 0.032);
  const fpY = H * 0.77 - fpH;

  const wrX = fpX + fpW * 0.52;
  const wrY = fpY - 82;
  ctx.save();
  ctx.strokeStyle = '#2C664A';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(wrX, wrY, 34, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#4B8A66';
  ctx.lineWidth = 5;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.arc(wrX, wrY, 34, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    ctx.fillStyle = i % 2 === 0 ? '#DF4C44' : '#F4CF67';
    ctx.beginPath();
    ctx.arc(wrX + Math.cos(a) * 34, wrY + Math.sin(a) * 34, 3.6, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#C8443C';
  ctx.beginPath();
  ctx.ellipse(wrX - 11, wrY - 32, 11, 6, -0.3, 0, TAU);
  ctx.ellipse(wrX + 11, wrY - 32, 11, 6, 0.3, 0, TAU);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#A64136';
  ctx.fillRect(fpX, fpY, fpW, fpH);
  ctx.strokeStyle = 'rgba(255,232,204,0.16)';
  ctx.lineWidth = 1.5;
  for (let by = fpY + 24; by < fpY + fpH; by += 24) {
    ctx.beginPath();
    ctx.moveTo(fpX, by);
    ctx.lineTo(fpX + fpW, by);
    ctx.stroke();
  }
  ctx.fillStyle = '#6D4329';
  ctx.fillRect(fpX - 12, fpY - 12, fpW + 24, 18);

  [
    { ox: 26, h: 30 },
    { ox: 52, h: 42 },
    { ox: fpW - 34, h: 28 },
  ].forEach((c, idx) => {
    const cx = fpX + c.ox;
    const cy = fpY - 12;
    ctx.fillStyle = '#FAF2DF';
    ctx.fillRect(cx - 5, cy - c.h, 10, c.h);
    const fl = Math.sin(realT * 8 + idx * 2) * 1.5;
    const cg = ctx.createRadialGradient(cx, cy - c.h - 6, 1, cx, cy - c.h - 6, 22);
    cg.addColorStop(0, 'rgba(255, 224, 120, 0.75)');
    cg.addColorStop(1, 'rgba(255, 224, 120, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, cy - c.h - 6, 22, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#FFE074';
    ctx.beginPath();
    ctx.ellipse(cx + fl * 0.3, cy - c.h - 7, 3.2, 6, 0, 0, TAU);
    ctx.fill();
  });

  [
    { ox: fpW - 62, col: '#C8443C' },
    { ox: fpW - 32, col: '#2E6A4E' },
  ].forEach((st) => {
    const sx = fpX + st.ox;
    const sy = fpY + 6;
    ctx.fillStyle = st.col;
    ctx.fillRect(sx, sy, 16, 32);
    ctx.beginPath();
    ctx.ellipse(sx + 14, sy + 32, 10, 6, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#FAF5E8';
    ctx.fillRect(sx - 2, sy - 2, 20, 7);
  });

  const hW = fpW * 0.62;
  const hH = fpH * 0.56;
  const hX = fpX + (fpW - hW) * 0.5;
  const hY = fpY + fpH - hH;
  ctx.fillStyle = '#221612';
  ctx.beginPath();
  ctx.moveTo(hX, hY + hH);
  ctx.lineTo(hX, hY + 24);
  ctx.quadraticCurveTo(hX + hW * 0.5, hY - 10, hX + hW, hY + 24);
  ctx.lineTo(hX + hW, hY + hH);
  ctx.closePath();
  ctx.fill();

  const flameWave = Math.sin(realT * 9.5) * 5;
  const fireGrad = ctx.createRadialGradient(hX + hW * 0.5, hY + hH - 22, 8, hX + hW * 0.5, hY + hH - 22, hW * 1.65);
  fireGrad.addColorStop(0, 'rgba(255, 198, 92, 0.5)');
  fireGrad.addColorStop(1, 'rgba(255, 150, 50, 0)');
  ctx.fillStyle = fireGrad;
  ctx.beginPath();
  ctx.arc(hX + hW * 0.5, hY + hH - 22, hW * 1.65, 0, TAU);
  ctx.fill();

  ctx.fillStyle = '#E86A33';
  ctx.beginPath();
  ctx.moveTo(hX + hW * 0.24, hY + hH - 6);
  ctx.quadraticCurveTo(hX + hW * 0.5 + flameWave, hY + 14, hX + hW * 0.76, hY + hH - 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FFE07D';
  ctx.beginPath();
  ctx.moveTo(hX + hW * 0.36, hY + hH - 6);
  ctx.quadraticCurveTo(hX + hW * 0.5 - flameWave * 0.6, hY + 38, hX + hW * 0.64, hY + hH - 6);
  ctx.closePath();
  ctx.fill();

  // 4. RIGHT: Starry Window + Lit Neighbour Cottage + Crimson Armchair
  const winW = Math.min(220, W * 0.19);
  const winH = Math.min(295, H * 0.39);
  const winX = W - winW - Math.max(46, W * 0.05);
  const winY = H * 0.12;
  ctx.fillStyle = '#1B3156';
  ctx.fillRect(winX, winY, winW, winH);
  ctx.fillStyle = '#DCE4F2';
  ctx.beginPath();
  ctx.moveTo(winX, winY + winH);
  ctx.quadraticCurveTo(winX + winW * 0.5, winY + winH - 58, winX + winW, winY + winH - 26);
  ctx.lineTo(winX + winW, winY + winH);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8F483E';
  ctx.fillRect(winX + winW * 0.52, winY + winH - 74, 42, 34);
  ctx.fillStyle = '#F2EFE9';
  ctx.beginPath();
  ctx.moveTo(winX + winW * 0.52 - 5, winY + winH - 72);
  ctx.lineTo(winX + winW * 0.52 + 21, winY + winH - 96);
  ctx.lineTo(winX + winW * 0.52 + 47, winY + winH - 72);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FFE082';
  ctx.fillRect(winX + winW * 0.52 + 14, winY + winH - 60, 12, 12);

  for (let i = 0; i < 20; i++) {
    const sx = winX + ((i * 37) % winW);
    const sy = winY + ((i * 53 + realT * 24) % winH);
    ctx.fillStyle = 'rgba(255, 250, 238, 0.8)';
    ctx.beginPath();
    ctx.arc(sx, sy, 1.8, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = '#6D4329';
  ctx.lineWidth = 7;
  ctx.strokeRect(winX, winY, winW, winH);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(winX + winW * 0.5, winY);
  ctx.lineTo(winX + winW * 0.5, winY + winH);
  ctx.moveTo(winX, winY + winH * 0.5);
  ctx.lineTo(winX + winW, winY + winH * 0.5);
  ctx.stroke();

  const chX = W - Math.min(188, W * 0.17);
  const chY = H * 0.77;
  ctx.fillStyle = '#B53530';
  ctx.beginPath();
  ctx.roundRect(chX - 58, chY - 122, 118, 95, 22);
  ctx.fill();
  ctx.fillStyle = '#C8443C';
  ctx.beginPath();
  ctx.roundRect(chX - 72, chY - 72, 144, 62, 18);
  ctx.fill();
  ctx.fillStyle = '#2E6A4E';
  ctx.beginPath();
  ctx.roundRect(chX - 24, chY - 102, 48, 40, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244,207,103,0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(chX - 18, chY - 96, 36, 28);
  ctx.fillStyle = '#5C3722';
  ctx.fillRect(chX - 54, chY - 12, 10, 18);
  ctx.fillRect(chX + 44, chY - 12, 10, 18);

  // 5. Big Plump Crayon Snowman beside the tree
  drawCrayonSnowman(ctx, metrics, realT);

  // 6. Right Crimson Curtain Drape
  ctx.fillStyle = '#8C2320';
  ctx.beginPath();
  ctx.moveTo(W, 0);
  ctx.lineTo(W - Math.max(54, W * 0.055), 0);
  ctx.quadraticCurveTo(W - Math.max(76, W * 0.075), H * 0.45, W - Math.max(36, W * 0.038), H * 0.85);
  ctx.lineTo(W, H * 0.85);
  ctx.closePath();
  ctx.fill();

  // 7. Overhead golden fairy-light garlands
  ctx.strokeStyle = 'rgba(28, 20, 16, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, H * 0.055);
  ctx.quadraticCurveTo(W * 0.28, H * 0.16, W * 0.52, H * 0.075);
  ctx.quadraticCurveTo(W * 0.76, H * 0.16, W, H * 0.055);
  ctx.stroke();

  for (let i = 1; i <= 15; i++) {
    const u = i / 16;
    const lx = u * W;
    const arc = u < 0.5 ? Math.sin(u * 2 * Math.PI) : Math.sin((u - 0.5) * 2 * Math.PI);
    const ly = H * 0.065 + arc * (H * 0.06);
    const pulse = 0.68 + 0.32 * Math.sin(realT * 2.5 + i * 0.9);
    const bulbGrad = ctx.createRadialGradient(lx, ly, 1, lx, ly, 24);
    bulbGrad.addColorStop(0, `rgba(255, 228, 140, ${(0.72 * pulse).toFixed(2)})`);
    bulbGrad.addColorStop(1, 'rgba(255, 228, 140, 0)');
    ctx.fillStyle = bulbGrad;
    ctx.beginPath();
    ctx.arc(lx, ly, 24, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#FFF3BF';
    ctx.beginPath();
    ctx.arc(lx, ly, 4.2, 0, TAU);
    ctx.fill();
  }
}

function drawCrayonSnowman(
  ctx: CanvasRenderingContext2D,
  metrics: TreeLayoutMetrics,
  realT: number
): void {
  const { W, H, treeCx, treeBaseY, treeMaxR } = metrics;
  const smScale = clamp(Math.min(W, H) / 860, 0.82, 1.18);
  const smX = treeCx - treeMaxR * 1.18;
  const smY = treeBaseY + 12;
  const waveAng = Math.sin(realT * 2.4) * 0.24;
  const scarfSway = Math.sin(realT * 2.1 + 0.6) * 4;
  const smBlink = Math.sin(realT * 1.35) > 0.965;

  ctx.save();
  ctx.translate(smX, smY);
  ctx.scale(smScale, smScale);

  ctx.fillStyle = 'rgba(34, 18, 12, 0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 32, 54, 13, 0, 0, TAU);
  ctx.fill();

  // Left waving twig arm
  ctx.save();
  ctx.translate(-30, -56);
  ctx.rotate(-0.45 + waveAng);
  ctx.strokeStyle = '#6E4528';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-34, -22);
  ctx.moveTo(-24, -15);
  ctx.lineTo(-34, -30);
  ctx.moveTo(-26, -16);
  ctx.lineTo(-42, -14);
  ctx.stroke();
  ctx.restore();

  // Right twig arm holding candy cane
  ctx.save();
  ctx.translate(30, -54);
  ctx.rotate(0.28 - waveAng * 0.45);
  ctx.strokeStyle = '#6E4528';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(32, -12);
  ctx.moveTo(22, -8);
  ctx.lineTo(34, -20);
  ctx.stroke();
  ctx.strokeStyle = '#FDFBF4';
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(31, 20);
  ctx.lineTo(31, -24);
  ctx.arc(38, -24, 7, Math.PI, 0, false);
  ctx.stroke();
  ctx.strokeStyle = '#D43F38';
  ctx.lineWidth = 6.5;
  ctx.setLineDash([5, 6]);
  ctx.beginPath();
  ctx.moveTo(31, 20);
  ctx.lineTo(31, -24);
  ctx.arc(38, -24, 7, Math.PI, 0, false);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  const drawSnowball = (cx: number, cy: number, r: number) => {
    const g = ctx.createRadialGradient(cx - r * 0.28, cy - r * 0.28, r * 0.12, cx, cy, r);
    g.addColorStop(0, '#FFFDF7');
    g.addColorStop(0.72, '#F3EDE0');
    g.addColorStop(1, '#D7DFEC');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(72, 62, 58, 0.42)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  };
  drawSnowball(0, -8, 46);
  drawSnowball(0, -64, 35);
  drawSnowball(0, -110, 26);

  ctx.fillStyle = '#312925';
  [-76, -58, -40].forEach((by) => {
    ctx.beginPath();
    ctx.arc(2, by, 4.2, 0, TAU);
    ctx.fill();
  });

  // Knitted scarf
  ctx.fillStyle = '#C8443C';
  ctx.beginPath();
  ctx.roundRect(-25, -94, 50, 14, 7);
  ctx.fill();
  ctx.strokeStyle = '#F4CF67';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-18, -87);
  ctx.lineTo(18, -87);
  ctx.stroke();
  ctx.fillStyle = '#B83831';
  ctx.beginPath();
  ctx.moveTo(10, -83);
  ctx.quadraticCurveTo(22 + scarfSway, -64, 16 + scarfSway * 1.2, -40);
  ctx.lineTo(30 + scarfSway * 1.2, -43);
  ctx.quadraticCurveTo(32 + scarfSway, -66, 22, -83);
  ctx.closePath();
  ctx.fill();

  // Face
  ctx.fillStyle = 'rgba(235, 130, 124, 0.52)';
  ctx.beginPath();
  ctx.ellipse(-12, -106, 6.2, 4, 0, 0, TAU);
  ctx.ellipse(12, -106, 6.2, 4, 0, 0, TAU);
  ctx.fill();

  ctx.fillStyle = '#2B2320';
  if (smBlink) {
    ctx.strokeStyle = '#2B2320';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-12, -115);
    ctx.lineTo(-5, -115);
    ctx.moveTo(5, -115);
    ctx.lineTo(12, -115);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(-9, -115, 3.6, 0, TAU);
    ctx.arc(9, -115, 3.6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-10, -116.5, 1.3, 0, TAU);
    ctx.arc(8, -116.5, 1.3, 0, TAU);
    ctx.fill();
  }

  ctx.fillStyle = '#2B2320';
  [
    [-9, -101], [-4.5, -98.5], [0, -97.5], [4.5, -98.5], [9, -101],
  ].forEach(([px, py]) => {
    ctx.beginPath();
    ctx.arc(px, py, 2.2, 0, TAU);
    ctx.fill();
  });

  ctx.fillStyle = '#EC7A2B';
  ctx.strokeStyle = '#9E4B16';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -112);
  ctx.lineTo(22, -107);
  ctx.lineTo(0, -104);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Top hat with holly sprig
  ctx.save();
  ctx.translate(-2, -132);
  ctx.rotate(-0.14);
  ctx.fillStyle = '#2E2A2B';
  ctx.strokeStyle = '#181414';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-28, -4, 56, 9, 4.5);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-18, -36, 36, 34, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#C8443C';
  ctx.fillRect(-18, -11, 36, 7);
  ctx.fillStyle = '#3B7E58';
  ctx.beginPath();
  ctx.ellipse(-9, -11, 7, 4, -0.4, 0, TAU);
  ctx.ellipse(-1, -14, 7, 4, 0.35, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#E6463E';
  ctx.beginPath();
  ctx.arc(-5, -10, 3, 0, TAU);
  ctx.arc(-1, -8, 2.6, 0, TAU);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}
