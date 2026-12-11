'use client';

import React, { useEffect, useRef } from 'react';

interface SnowyNightSceneProps {
  snowBurst?: boolean;
}

interface Flake {
  x: number;
  y: number;
  r: number;
  speedY: number;
  drift: number;
  phase: number;
  opacity: number;
}

/**
 * Hand-crafted Crayon & Gouache Winter Night Diorama (ZERO AI stock JPGs!)
 * Seamlessly unified with the Advent House:
 * - Deep cobalt-indigo crayon night sky with glowing golden stars & crescent moon
 * - Snowy pine hills & warm candlelit neighbour cottages framing both sides of the house
 * - Draped glowing fairy-light strings from the side pine trees
 * - A miniature animated Santa pulling a red wooden gift sled across the foreground snow bank!
 */
export function SnowyNightScene({ snowBurst = false }: SnowyNightSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const burstRef = useRef(snowBurst);

  useEffect(() => {
    burstRef.current = snowBurst;
  }, [snowBurst]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const flakes: Flake[] = Array.from({ length: 92 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.5 + Math.random() * 2.5,
      speedY: 0.3 + Math.random() * 0.65,
      drift: 0.18 + Math.random() * 0.42,
      phase: Math.random() * Math.PI * 2,
      opacity: 0.35 + Math.random() * 0.55,
    }));

    // Draw a hand-crafted animated miniature Santa pulling a gift sled along the foreground snow!
    const drawSleddingSanta = (t: number) => {
      const cycle = ((t * 28) % (width + 260)) - 130;
      const sx = cycle;
      const sy = height - 42 + Math.sin(cycle * 0.014) * 6;
      const bob = Math.abs(Math.sin(t * 7)) * 2.5;

      ctx.save();
      ctx.translate(sx, sy);

      // Soft snow shadow
      ctx.fillStyle = 'rgba(26, 38, 66, 0.28)';
      ctx.beginPath();
      ctx.ellipse(-22, 16, 48, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rope connecting Santa to wooden sled
      ctx.strokeStyle = '#8F5D3C';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(4, -4 - bob);
      ctx.quadraticCurveTo(-12, 3, -24, 4);
      ctx.stroke();

      // Tiny wooden sled piled with 3 colourful crayon gifts
      ctx.save();
      ctx.translate(-44, 6);
      ctx.strokeStyle = '#7A4728';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-24, 8);
      ctx.lineTo(22, 8);
      ctx.quadraticCurveTo(30, 8, 28, 0);
      ctx.stroke();
      ctx.fillStyle = '#B83D35';
      ctx.fillRect(-20, 1, 40, 5);
      // Gift 1 (green)
      ctx.fillStyle = '#2E6A4E';
      ctx.fillRect(-16, -12, 14, 13);
      ctx.fillStyle = '#F4CF67';
      ctx.fillRect(-10, -12, 2.5, 13);
      // Gift 2 (gold)
      ctx.fillStyle = '#E4B24A';
      ctx.fillRect(-1, -16, 15, 17);
      ctx.fillStyle = '#C8443C';
      ctx.fillRect(5, -16, 3, 17);
      // Gift 3 (red small on top)
      ctx.fillStyle = '#D9534F';
      ctx.fillRect(-10, -21, 11, 9);
      ctx.restore();

      // Little walking Santa
      ctx.save();
      ctx.translate(10, -bob);
      const stride = Math.sin(t * 7) * 4;
      // Boots
      ctx.strokeStyle = '#2B211C';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-2, 6);
      ctx.lineTo(-2 + stride, 15);
      ctx.moveTo(3, 6);
      ctx.lineTo(3 - stride, 15);
      ctx.stroke();
      // Red coat
      ctx.fillStyle = '#C8443C';
      ctx.beginPath();
      ctx.ellipse(1, -2, 10, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      // Cream coat trim & belt
      ctx.fillStyle = '#FAF5E8';
      ctx.fillRect(-9, 4, 20, 4);
      ctx.fillStyle = '#2B211C';
      ctx.fillRect(-9, -1, 20, 3);
      // Head & fluffy beard
      ctx.fillStyle = '#F6D3BC';
      ctx.beginPath();
      ctx.arc(2, -14, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FDFBF4';
      ctx.beginPath();
      ctx.arc(4, -10, 5.5, 0, Math.PI * 2);
      ctx.fill();
      // Santa hat with bobbing pom-pom
      ctx.fillStyle = '#C8443C';
      ctx.beginPath();
      ctx.moveTo(-5, -17);
      ctx.quadraticCurveTo(2, -29, 10, -21);
      ctx.lineTo(8, -16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FDFBF4';
      ctx.beginPath();
      ctx.arc(-6, -18, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
    };

    let t = 0;
    const render = () => {
      t += 0.016;
      ctx.clearRect(0, 0, width, height);
      const mult = burstRef.current ? 3.2 : 1;

      if (!reduced) {
        for (const f of flakes) {
          f.y += f.speedY * mult;
          f.x += Math.sin(t * 0.9 + f.phase) * f.drift;
          if (f.y > height + 8) {
            f.y = -8;
            f.x = Math.random() * width;
          }
          if (f.x < -8) f.x = width + 8;
          if (f.x > width + 8) f.x = -8;

          ctx.beginPath();
          ctx.arc(f.x, f.y, burstRef.current ? f.r * 1.25 : f.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 250, 238, ${(burstRef.current ? Math.min(0.98, f.opacity + 0.25) : f.opacity).toFixed(2)})`;
          ctx.fill();
        }
        drawSleddingSanta(t);
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        pointerEvents: 'none',
        overflow: 'hidden',
        background: 'linear-gradient(180deg, #17233B 0%, #223557 52%, #2F4872 80%, #3E5882 100%)',
      }}
    >
      {/* Unified Hand-Drawn Crayon Winter Village & Snowy Hill Diorama */}
      <svg
        viewBox="0 0 1600 960"
        preserveAspectRatio="xMidYMax slice"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      >
        <defs>
          <radialGradient id="candle-halo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFE18C" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#FFE18C" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Warm crayon stars & crescent moon */}
        <g filter="url(#crayon-wobble)">
          <path
            d="M 1340 112 A 34 34 0 1 0 1380 156 A 27 27 0 1 1 1340 112 Z"
            fill="#F6D884"
            opacity="0.92"
          />
          {[
            [140, 88, 3.6], [285, 148, 2.5], [440, 74, 3.2], [620, 108, 2.2],
            [970, 82, 2.8], [1160, 134, 3.1], [1465, 185, 2.6], [190, 232, 2.4],
          ].map(([cx, cy, r], i) => (
            <circle key={i} cx={cx} cy={cy} r={r} fill="#FAF2D8" opacity="0.82" />
          ))}
        </g>

        {/* Warm fairy-light garland draping from left & right edges */}
        <g filter="url(#crayon-wobble)">
          <path d="M -10 72 Q 165 152 340 112" fill="none" stroke="#4D3A2D" strokeWidth="2.4" />
          <path d="M 1260 112 Q 1435 152 1610 72" fill="none" stroke="#4D3A2D" strokeWidth="2.4" />
          {[
            [52, 102], [118, 124], [188, 131], [258, 125], [322, 114],
            [1278, 114], [1342, 125], [1412, 131], [1482, 124], [1548, 102],
          ].map(([lx, ly], idx) => (
            <g key={idx} className="animate-fairy-glow" style={{ animationDelay: `${idx * 0.25}s` }}>
              <circle cx={lx} cy={ly} r="18" fill="url(#candle-halo)" />
              <circle cx={lx} cy={ly} r="5.5" fill="#FFF0B2" stroke="#D99B38" strokeWidth="1.2" />
            </g>
          ))}
        </g>

        {/* Distant cobalt-blue snowy ridge */}
        <path
          d="M -20 695 Q 360 618 780 682 T 1620 658 L 1620 980 L -20 980 Z"
          fill="#2D4369"
          filter="url(#crayon-wobble)"
        />

        {/* Left & Right candlelit storybook neighbour cottages tucked into the hills */}
        <g filter="url(#crayon-wobble)">
          {/* Far left cottage */}
          <g transform="translate(95, 650)">
            <rect x="0" y="28" width="112" height="72" rx="4" fill="#9E473D" />
            <polygon points="56,-8 -14,34 126,34" fill="#E8E4F0" />
            <rect x="20" y="48" width="24" height="26" rx="4" fill="#FFE08A" />
            <rect x="64" y="48" width="24" height="26" rx="4" fill="#FFE08A" />
            <circle cx="32" cy="61" r="28" fill="url(#candle-halo)" opacity="0.45" />
            <circle cx="76" cy="61" r="28" fill="url(#candle-halo)" opacity="0.45" />
          </g>

          {/* Far right cottage */}
          <g transform="translate(1375, 646)">
            <rect x="0" y="28" width="118" height="74" rx="4" fill="#3C5E53" />
            <polygon points="59,-10 -14,34 132,34" fill="#E8E4F0" />
            <rect x="22" y="48" width="26" height="26" rx="4" fill="#FFE08A" />
            <rect x="70" y="48" width="24" height="34" rx="10" fill="#FFD370" />
            <circle cx="35" cy="61" r="28" fill="url(#candle-halo)" opacity="0.45" />
          </g>
        </g>

        {/* Hand-drawn crayon snowy pine trees framing both sides of the Advent House */}
        <g filter="url(#crayon-wobble)">
          {[
            { x: 56, y: 805, s: 1.15 },
            { x: 222, y: 785, s: 0.92 },
            { x: 1358, y: 788, s: 0.95 },
            { x: 1525, y: 808, s: 1.18 },
          ].map((p, i) => (
            <g key={i} transform={`translate(${p.x}, ${p.y}) scale(${p.s})`}>
              <rect x="-8" y="-12" width="16" height="26" fill="#6D462C" />
              <polygon points="0,-138 -36,-72 36,-72" fill="#2A5B47" />
              <polygon points="0,-102 -48,-32 48,-32" fill="#224D3C" />
              <polygon points="0,-66 -58,0 58,0" fill="#1D4334" />
              {/* Snowy crayon bough tips */}
              <path d="M 0 -138 L -18 -104 Q 0 -98 18 -104 Z" fill="#EFEBE2" />
              <path d="M -32 -70 Q 0 -60 32 -70 L 22 -80 Q 0 -74 -22 -80 Z" fill="#EFEBE2" opacity="0.88" />
              {/* Tiny glowing tree lights */}
              <circle cx="-14" cy="-54" r="3.2" fill="#FFE08A" />
              <circle cx="18" cy="-34" r="3.2" fill="#E36252" />
              <circle cx="-22" cy="-18" r="3" fill="#FFE08A" />
              <circle cx="10" cy="-84" r="2.8" fill="#FFE08A" />
            </g>
          ))}
        </g>

        {/* Foreground warm snowy ground hill that the Advent House rests right onto! */}
        <path
          d="M -20 792 Q 420 738 800 762 T 1620 784 L 1620 980 L -20 980 Z"
          fill="#DCE3F0"
          filter="url(#crayon-wobble)"
        />
        <path
          d="M -20 842 Q 420 806 820 826 T 1620 834 L 1620 980 L -20 980 Z"
          fill="#F4EFE6"
          filter="url(#crayon-wobble)"
        />
      </svg>

      {/* Live falling snow + animated sledding Santa canvas */}
      <canvas
        ref={canvasRef}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      />
    </div>
  );
}
