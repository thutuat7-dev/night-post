import { TAU, clamp, lerp } from './geometry';
import type { SantaKinematics, TreeLayoutMetrics } from './types';

export function drawCrayonStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  scale: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 2.6);
  grad.addColorStop(0, 'rgba(255, 224, 122, 0.78)');
  grad.addColorStop(1, 'rgba(255, 224, 122, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.6, 0, TAU);
  ctx.fill();

  for (let pass = 0; pass < 2; pass++) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? r : r * 0.44;
      const a = -Math.PI / 2 + (i * Math.PI) / 5 + pass * 0.04;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fillStyle = pass === 0 ? '#F4CA54' : 'rgba(255, 241, 178, 0.75)';
    ctx.fill();
    ctx.strokeStyle = '#B87C28';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawCrayonGift(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  ribbon: string,
  pop: number
): void {
  if (pop <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pop, pop);
  ctx.fillStyle = 'rgba(42, 24, 16, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 4, w * 0.62, 8, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.fillRect(-w / 2, -h, w, h);
  ctx.strokeStyle = 'rgba(56, 46, 40, 0.45)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 3]);
  ctx.strokeRect(-w / 2, -h, w, h);
  ctx.setLineDash([]);
  ctx.fillStyle = ribbon;
  ctx.fillRect(-4, -h, 8, h);
  ctx.fillRect(-w / 2, -h * 0.54, w, 7);
  ctx.strokeStyle = ribbon;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(-7, -h - 4, 8, 4.5, -0.35, 0, TAU);
  ctx.ellipse(7, -h - 4, 8, 4.5, 0.35, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/**
 * Storybook Climbing Harvest Santa on the 3D Crayon Christmas Tree.
 * Guided by 👌 OK Pinch (or mouse); closes into ✊ Fist to pluck a stamp.
 */
export function drawClimbingHarvestSanta(
  ctx: CanvasRenderingContext2D,
  santa: SantaKinematics,
  metrics: TreeLayoutMetrics,
  realT: number
): void {
  const { W, H } = metrics;
  const sx = santa.x;
  const sy = santa.y;
  const speed = Math.hypot(santa.vx, santa.vy);
  const breath = Math.sin(realT * 2.8) * 2.2;
  const bounce = santa.pluckBounce > 0.01 ? Math.sin(santa.pluckBounce * Math.PI) * -14 : 0;
  const climbWave = Math.sin(santa.climbPhase);
  const climbCos = Math.cos(santa.climbPhase);
  const bodyLean = clamp(santa.vx * 0.00075, -0.22, 0.22) + (santa.climbing ? climbWave * 0.05 : 0);
  const hatTrail = clamp(-santa.vx * 0.045, -16, 16) + Math.sin(realT * 3.6) * 3;
  const blinking = Math.sin(realT * 1.45) > 0.968;
  const santaScale = clamp(Math.min(W, H) / 860, 0.85, 1.15);

  // Target lock ring around nearest stamp
  if (santa.nearestOrn) {
    ctx.save();
    ctx.strokeStyle = '#FFE285';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(santa.nearestScreenX, santa.nearestScreenY, 40 + Math.sin(realT * 6) * 3.5, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255, 226, 133, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 10);
    ctx.lineTo(santa.nearestScreenX, santa.nearestScreenY);
    ctx.stroke();
    ctx.restore();
  }

  const relTargetX = santa.nearestOrn ? (santa.nearestScreenX - sx) / santaScale : 0;
  const relTargetY = santa.nearestOrn ? (santa.nearestScreenY - (sy + breath + bounce)) / santaScale : 0;

  ctx.save();
  ctx.translate(sx, sy + breath + bounce);
  ctx.scale(santaScale, santaScale);
  ctx.rotate(bodyLean);

  // Warm lantern aura
  const aura = ctx.createRadialGradient(0, -10, 8, 0, -10, 76);
  aura.addColorStop(0, santa.climbing ? 'rgba(255, 228, 140, 0.5)' : 'rgba(255, 224, 132, 0.28)');
  aura.addColorStop(1, 'rgba(255, 224, 132, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -10, 76, 0, TAU);
  ctx.fill();

  ctx.fillStyle = 'rgba(24, 16, 12, 0.3)';
  ctx.beginPath();
  ctx.ellipse(4, 10, 34, 42, 0, 0, TAU);
  ctx.fill();

  // Toy sack
  const sackSide = santa.facing >= 0 ? -1 : 1;
  ctx.save();
  ctx.translate(sackSide * 22, -4 + Math.abs(climbWave) * 2.5);
  ctx.rotate(sackSide * -0.18 + climbWave * 0.06);
  ctx.fillStyle = '#F5D05B';
  ctx.beginPath();
  ctx.arc(-4 * sackSide, -26, 7.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#2E6A4E';
  ctx.strokeStyle = '#1D4633';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, 2, 22, 27, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#F4CF67';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-10, -17);
  ctx.lineTo(10, -17);
  ctx.stroke();
  ctx.restore();

  // Climbing trousers & winter boots
  const leftLegLift = santa.climbing ? Math.max(0, climbWave) * 11 : 0;
  const rightLegLift = santa.climbing ? Math.max(0, -climbWave) * 11 : 0;
  const leftLegSpread = santa.climbing ? climbCos * 4 : 0;

  const drawLegAndBoot = (lx: number, lift: number, spread: number, side: number) => {
    ctx.save();
    ctx.translate(lx + spread, 20 - lift);
    ctx.fillStyle = '#B8332D';
    ctx.strokeStyle = '#5E1B18';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-9, -6, 18, 22, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDFBF4';
    ctx.beginPath();
    ctx.roundRect(-10, 11, 20, 7, 4);
    ctx.fill();
    ctx.fillStyle = '#2A211E';
    ctx.strokeStyle = '#140F0D';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, 16);
    ctx.lineTo(8, 16);
    ctx.lineTo(9 + side * 6, 26);
    ctx.quadraticCurveTo(10 + side * 9, 32, -8, 30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };
  drawLegAndBoot(-13, leftLegLift, leftLegSpread, -1);
  drawLegAndBoot(13, rightLegLift, -leftLegSpread, 1);

  // Velvet red coat & fur trim
  const coatGrad = ctx.createRadialGradient(-8, -6, 4, 0, 2, 34);
  coatGrad.addColorStop(0, '#E34B42');
  coatGrad.addColorStop(0.7, '#C4342D');
  coatGrad.addColorStop(1, '#94221D');
  ctx.fillStyle = coatGrad;
  ctx.strokeStyle = '#631A16';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-24, -14);
  ctx.quadraticCurveTo(-30, 8, -26, 23);
  ctx.quadraticCurveTo(0, 30, 26, 23);
  ctx.quadraticCurveTo(30, 8, 24, -14);
  ctx.quadraticCurveTo(0, -24, -24, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FDFBF4';
  ctx.beginPath();
  ctx.roundRect(-5, -15, 10, 40, 5);
  ctx.fill();
  for (let i = -22; i <= 22; i += 8.8) {
    ctx.beginPath();
    ctx.arc(i, 23, 6.2, 0, TAU);
    ctx.fill();
  }

  // Belt & gold buckle
  ctx.fillStyle = '#2C211D';
  ctx.beginPath();
  ctx.roundRect(-27, 4, 54, 9.5, 4);
  ctx.fill();
  ctx.fillStyle = '#F6CE58';
  ctx.strokeStyle = '#9E6E1A';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-8.5, 2, 17, 13.5, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2C211D';
  ctx.fillRect(-3.5, 5.5, 7, 6.5);

  // Articulated reaching arms & mittens
  const reachSide = santa.nearestOrn ? (relTargetX >= 0 ? 1 : -1) : 0;
  const drawArm = (side: -1 | 1) => {
    const shX = side * 21;
    const shY = -10;
    let handX = side * 34;
    let handY = -14 + (santa.climbing ? (side === 1 ? climbWave * 14 : -climbWave * 14) : Math.sin(realT * 2.4 + side) * 3);

    if (santa.nearestOrn && side === reachSide && santa.reachP > 0.02) {
      const clampDist = Math.min(54, Math.hypot(relTargetX - shX, relTargetY - shY));
      const ang = Math.atan2(relTargetY - shY, relTargetX - shX);
      handX = lerp(handX, shX + Math.cos(ang) * clampDist, santa.reachP);
      handY = lerp(handY, shY + Math.sin(ang) * clampDist, santa.reachP);
    }

    const elbowX = (shX + handX) * 0.5 + side * 6;
    const elbowY = (shY + handY) * 0.5 + 6;

    ctx.strokeStyle = '#631A16';
    ctx.lineWidth = 17;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(shX, shY);
    ctx.quadraticCurveTo(elbowX, elbowY, handX, handY);
    ctx.stroke();

    ctx.strokeStyle = '#D43E36';
    ctx.lineWidth = 12.5;
    ctx.beginPath();
    ctx.moveTo(shX, shY);
    ctx.quadraticCurveTo(elbowX, elbowY, handX, handY);
    ctx.stroke();

    const wristX = lerp(elbowX, handX, 0.78);
    const wristY = lerp(elbowY, handY, 0.78);
    ctx.fillStyle = '#FDFBF4';
    ctx.beginPath();
    ctx.arc(wristX, wristY, 7.5, 0, TAU);
    ctx.fill();

    ctx.fillStyle = '#2E6A4E';
    ctx.strokeStyle = '#1D4633';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(handX, handY, 7.2, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(handX - side * 5, handY - 3, 3.6, 0, TAU);
    ctx.fill();
  };
  drawArm(-1);
  drawArm(1);

  // Rosy head, blinking eyes, curling beard & velocity-trailing floppy Santa hat
  const headY = -31;
  const headTilt = santa.nearestOrn ? clamp(relTargetX * 0.002, -0.18, 0.18) : clamp(santa.vx * 0.0005, -0.12, 0.12);
  ctx.save();
  ctx.translate(0, headY);
  ctx.rotate(headTilt);

  ctx.fillStyle = '#FAD7BF';
  ctx.strokeStyle = '#7A4C36';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 19, 0, TAU);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(232, 108, 102, 0.52)';
  ctx.beginPath();
  ctx.ellipse(-10.5, 1.5, 5.2, 3.6, 0, 0, TAU);
  ctx.ellipse(10.5, 1.5, 5.2, 3.6, 0, 0, TAU);
  ctx.fill();

  ctx.strokeStyle = '#FDFBF4';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-11, -7.5);
  ctx.quadraticCurveTo(-7, -10.5, -3.5, -7.5);
  ctx.moveTo(3.5, -7.5);
  ctx.quadraticCurveTo(7, -10.5, 11, -7.5);
  ctx.stroke();

  const eyeLookX = santa.nearestOrn ? clamp(relTargetX * 0.03, -2, 2) : clamp(santa.vx * 0.01, -1.5, 1.5);
  if (blinking) {
    ctx.strokeStyle = '#2E2320';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-10, -3.5);
    ctx.quadraticCurveTo(-7, -6, -4, -3.5);
    ctx.moveTo(4, -3.5);
    ctx.quadraticCurveTo(7, -6, 10, -3.5);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#2B211E';
    ctx.beginPath();
    ctx.arc(-7 + eyeLookX, -3.5, 2.9, 0, TAU);
    ctx.arc(7 + eyeLookX, -3.5, 2.9, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-7.8 + eyeLookX, -4.6, 1.1, 0, TAU);
    ctx.arc(6.2 + eyeLookX, -4.6, 1.1, 0, TAU);
    ctx.fill();
  }

  // Multi-puff curling beard
  ctx.fillStyle = '#FDFBF4';
  ctx.strokeStyle = 'rgba(130, 118, 110, 0.38)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(-12, 11, 10.5, 0, TAU);
  ctx.arc(12, 11, 10.5, 0, TAU);
  ctx.arc(-6, 19, 11.5, 0, TAU);
  ctx.arc(6, 19, 11.5, 0, TAU);
  ctx.arc(0, 23, 11, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 15, 18, 14, 0, 0, TAU);
  ctx.fill();

  ctx.fillStyle = '#A8322E';
  ctx.beginPath();
  ctx.arc(0, 8.5, santa.nearestOrn ? 4.4 : 3.2, 0, Math.PI);
  ctx.fill();

  // Handlebar mustache
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = 'rgba(130, 118, 110, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 4.5);
  ctx.quadraticCurveTo(-9, 1.5, -16, 7.5);
  ctx.quadraticCurveTo(-9, 12.5, 0, 7.5);
  ctx.quadraticCurveTo(9, 12.5, 16, 7.5);
  ctx.quadraticCurveTo(9, 1.5, 0, 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rosy nose
  ctx.fillStyle = '#E56D62';
  ctx.beginPath();
  ctx.ellipse(0, 2, 4.6, 3.6, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.arc(-1.4, 1, 1.3, 0, TAU);
  ctx.fill();

  // Floppy Santa hat
  const pomX = 20 + hatTrail;
  const pomY = -27 + Math.sin(realT * 4.5) * 2.5 + Math.min(8, speed * 0.02);
  ctx.fillStyle = '#D43B34';
  ctx.strokeStyle = '#6E1D19';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-20, -10);
  ctx.quadraticCurveTo(-12, -38, 6 + hatTrail * 0.45, -36);
  ctx.quadraticCurveTo(22 + hatTrail * 0.85, -34, pomX, pomY);
  ctx.quadraticCurveTo(14 + hatTrail * 0.35, -20, 19, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FDFBF4';
  ctx.strokeStyle = 'rgba(120, 108, 98, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-22, -16, 44, 10.5, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FDFBF4';
  ctx.beginPath();
  ctx.arc(pomX, pomY, 7.2, 0, TAU);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}
