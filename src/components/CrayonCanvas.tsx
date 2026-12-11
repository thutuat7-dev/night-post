'use client';

import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { getDoorShape } from '@/lib/doorShapes';

export interface CrayonCanvasHandle {
  getCanvas: () => HTMLCanvasElement | null;
  hasDrawn: () => boolean;
}

interface CrayonCanvasProps {
  dayIndex: number;
  onStrokeChange?: (hasDrawn: boolean) => void;
  sidebarFooter?: React.ReactNode;
}

const MAX_HISTORY = 30;

// 24 warm wax-crayon colours matching our picture-book pastel palette
const VINTAGE_PALETTE: Array<{ name: string; hex: string }> = [
  { name: 'Berry Red', hex: '#A2322C' },
  { name: 'Crayon Red', hex: '#C8443C' },
  { name: 'Coral', hex: '#DF6E58' },
  { name: 'Cinnamon', hex: '#C96D3B' },
  { name: 'Tangerine', hex: '#E89B42' },
  { name: 'Butter Gold', hex: '#E8BC52' },
  { name: 'Lemon', hex: '#F3DF7F' },
  { name: 'Warm Ochre', hex: '#B78C40' },
  { name: 'Deep Pine', hex: '#214F3A' },
  { name: 'Pine Green', hex: '#2E6A4E' },
  { name: 'Sage Leaf', hex: '#7B996B' },
  { name: 'Mint', hex: '#9FC6B3' },
  { name: 'Night Blue', hex: '#28456E' },
  { name: 'Cobalt Crayon', hex: '#446D9E' },
  { name: 'Sky Blue', hex: '#88AFD4' },
  { name: 'Plum', hex: '#6A4773' },
  { name: 'Lavender', hex: '#A688B0' },
  { name: 'Blush Pink', hex: '#E3A4A4' },
  { name: 'Soft Peach', hex: '#F2C3AC' },
  { name: 'Dark Wood', hex: '#5C3C26' },
  { name: 'Crayon Brown', hex: '#8F5D3C' },
  { name: 'Sand Cream', hex: '#DBC7A6' },
  { name: 'Charcoal', hex: '#382E28' },
  { name: 'Snow White', hex: '#FDFBF4' },
];

const DRAWING_IDEAS = [
  'Christmas tree',
  'snowman',
  'mitten',
  'bell',
  'candy cane',
  'reindeer',
  'gingerbread',
  'fireplace',
  'hot cocoa',
  'sled',
  'scarf',
  'star',
  'stocking',
  'snowflake',
  'wreath',
  'candle',
  'gift box',
  'snow globe',
];

const BRUSH_SIZES = [
  { id: 'sm', label: 'Fine', radius: 9 },
  { id: 'md', label: 'Medium', radius: 18 },
  { id: 'lg', label: 'Broad', radius: 30 },
] as const;

type ToolMode = 'crayon' | 'eraser' | 'fill';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export const CrayonCanvas = React.forwardRef<CrayonCanvasHandle, CrayonCanvasProps>(
  function CrayonCanvas({ dayIndex, onStrokeChange, sidebarFooter }, ref) {
    const spec = getDoorShape(dayIndex);
    const INTERNAL_W = spec.canvasWidth;
    const INTERNAL_H = spec.canvasHeight;
    const isCircle = spec.shape === 'circle';

    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const paperCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const grainMapRef = useRef<Float32Array | null>(null);

    const historyRef = useRef<ImageData[]>([]);
    const historyIndexRef = useRef<number>(-1);
    const strokeCountRef = useRef<number>(0);

    const isDrawingRef = useRef(false);
    const lastPtRef = useRef<{ x: number; y: number; time: number } | null>(null);

    const [color, setColor] = useState(VINTAGE_PALETTE[1].hex);
    const [sizeIdx, setSizeIdx] = useState(1);
    const [tool, setTool] = useState<ToolMode>('crayon');
    const [canUndo, setCanUndo] = useState(false);
    const [canRedo, setCanRedo] = useState(false);
    const [showClearConfirm, setShowClearConfirm] = useState(false);
    const [ideaText, setIdeaText] = useState<string | null>(null);

    useImperativeHandle(ref, () => ({
      getCanvas: () => canvasRef.current,
      hasDrawn: () => strokeCountRef.current > 0,
    }));

    const syncHistoryFlags = useCallback(() => {
      setCanUndo(historyIndexRef.current > 0);
      setCanRedo(historyIndexRef.current < historyRef.current.length - 1);
    }, []);

    const pushHistory = useCallback(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      const snap = ctx.getImageData(0, 0, INTERNAL_W, INTERNAL_H);
      const next = historyRef.current.slice(0, historyIndexRef.current + 1);
      next.push(snap);
      if (next.length > MAX_HISTORY + 1) next.shift();
      historyRef.current = next;
      historyIndexRef.current = next.length - 1;
      syncHistoryFlags();
    }, [INTERNAL_W, INTERNAL_H, syncHistoryFlags]);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      const paper = document.createElement('canvas');
      paper.width = INTERNAL_W;
      paper.height = INTERNAL_H;
      const pCtx = paper.getContext('2d', { willReadFrequently: true });
      if (!pCtx) return;

      const img = pCtx.createImageData(INTERNAL_W, INTERNAL_H);
      const grain = new Float32Array(INTERNAL_W * INTERNAL_H);
      const data = img.data;

      let seed = 20261211 + dayIndex * 97;
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };

      for (let y = 0; y < INTERNAL_H; y++) {
        for (let x = 0; x < INTERNAL_W; x++) {
          const idx = y * INTERNAL_W + x;
          const tooth =
            0.5 +
            0.25 * Math.sin(x * 0.42 + y * 0.13) +
            0.25 * Math.cos(y * 0.37 - x * 0.19);
          const n = rand();
          const gVal = Math.max(0, Math.min(1, tooth * 0.55 + n * 0.45));
          grain[idx] = gVal;

          const delta = (gVal - 0.5) * 16;
          const o = idx * 4;
          data[o] = Math.min(255, Math.max(0, 250 + delta));
          data[o + 1] = Math.min(255, Math.max(0, 245 + delta));
          data[o + 2] = Math.min(255, Math.max(0, 232 + delta));
          data[o + 3] = 255;
        }
      }

      pCtx.putImageData(img, 0, 0);
      paperCanvasRef.current = paper;
      grainMapRef.current = grain;
      ctx.drawImage(paper, 0, 0);
      historyRef.current = [];
      historyIndexRef.current = -1;
      strokeCountRef.current = 0;
      pushHistory();
    }, [INTERNAL_W, INTERNAL_H, dayIndex, pushHistory]);

    const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current!;
      const rect = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) * (INTERNAL_W / rect.width),
        y: (e.clientY - rect.top) * (INTERNAL_H / rect.height),
      };
    };

    const stampCrayonDab = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      radius: number,
      pressure: number,
      hex: string,
      isEraser: boolean
    ) => {
      const grain = grainMapRef.current;
      const paper = paperCanvasRef.current;
      if (!grain) return;

      const [r, g, b] = hexToRgb(hex);
      const effectiveRadius = radius * (0.68 + pressure * 0.55);
      const dotCount = Math.max(18, Math.round(effectiveRadius * 2.9));

      for (let i = 0; i < dotCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const dist = Math.sqrt(Math.random()) * effectiveRadius;
        const px = Math.round(cx + Math.cos(angle) * dist);
        const py = Math.round(cy + Math.sin(angle) * dist);
        if (px < 0 || px >= INTERNAL_W || py < 0 || py >= INTERNAL_H) continue;

        const gVal = grain[py * INTERNAL_W + px];
        const edgeRatio = dist / effectiveRadius;
        const threshold = 0.22 + edgeRatio * 0.42 - pressure * 0.22;
        if (gVal < threshold) continue;

        const alpha = (0.5 + Math.random() * 0.4) * (0.55 + gVal * 0.45) * (0.65 + pressure * 0.35);
        const dotSize = 1.6 + Math.random() * 2.6;

        if (isEraser && paper) {
          ctx.save();
          ctx.globalAlpha = Math.min(0.92, alpha);
          ctx.drawImage(
            paper,
            px,
            py,
            Math.ceil(dotSize + 1),
            Math.ceil(dotSize + 1),
            px,
            py,
            Math.ceil(dotSize + 1),
            Math.ceil(dotSize + 1)
          );
          ctx.restore();
        } else {
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${Math.min(0.9, alpha).toFixed(2)})`;
          ctx.fillRect(px, py, dotSize, dotSize);
        }
      }
    };

    const drawCrayonSegment = (x0: number, y0: number, x1: number, y1: number, pressure: number) => {
      const ctx = canvasRef.current?.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      const baseRadius = BRUSH_SIZES[sizeIdx].radius;
      const dx = x1 - x0;
      const dy = y1 - y0;
      const dist = Math.hypot(dx, dy);
      const step = Math.max(2.5, baseRadius * 0.26);
      const steps = Math.max(1, Math.ceil(dist / step));

      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        stampCrayonDab(
          ctx,
          x0 + dx * t + (Math.random() - 0.5) * 1.6,
          y0 + dy * t + (Math.random() - 0.5) * 1.6,
          baseRadius,
          pressure,
          color,
          tool === 'eraser'
        );
      }
    };

    const floodFill = (startX: number, startY: number, hex: string) => {
      const grain = grainMapRef.current;
      const ctx = canvasRef.current?.getContext('2d', { willReadFrequently: true });
      if (!ctx || !grain) return;

      const sx = Math.max(0, Math.min(INTERNAL_W - 1, Math.round(startX)));
      const sy = Math.max(0, Math.min(INTERNAL_H - 1, Math.round(startY)));

      const img = ctx.getImageData(0, 0, INTERNAL_W, INTERNAL_H);
      const d = img.data;
      const startIdx = (sy * INTERNAL_W + sx) * 4;
      const sr = d[startIdx];
      const sg = d[startIdx + 1];
      const sb = d[startIdx + 2];

      const [tr, tg, tb] = hexToRgb(hex);
      if (Math.abs(sr - tr) < 10 && Math.abs(sg - tg) < 10 && Math.abs(sb - tb) < 10) return;

      const tolerance = 52;
      const visited = new Uint8Array(INTERNAL_W * INTERNAL_H);
      const stack = new Int32Array(INTERNAL_W * INTERNAL_H);
      let top = 0;
      const startCell = sy * INTERNAL_W + sx;
      visited[startCell] = 1;
      stack[top++] = startCell;

      while (top > 0) {
        const idx = stack[--top];

        const o = idx * 4;
        const diff = Math.abs(d[o] - sr) + Math.abs(d[o + 1] - sg) + Math.abs(d[o + 2] - sb);
        if (diff > tolerance * 2.4) continue;

        const blend = 0.8 + grain[idx] * 0.2;
        d[o] = Math.round(tr * blend + d[o] * (1 - blend));
        d[o + 1] = Math.round(tg * blend + d[o + 1] * (1 - blend));
        d[o + 2] = Math.round(tb * blend + d[o + 2] * (1 - blend));
        d[o + 3] = 255;

        const x = idx % INTERNAL_W;
        const y = (idx - x) / INTERNAL_W;
        if (x > 0 && !visited[idx - 1]) {
          visited[idx - 1] = 1;
          stack[top++] = idx - 1;
        }
        if (x < INTERNAL_W - 1 && !visited[idx + 1]) {
          visited[idx + 1] = 1;
          stack[top++] = idx + 1;
        }
        if (y > 0 && !visited[idx - INTERNAL_W]) {
          visited[idx - INTERNAL_W] = 1;
          stack[top++] = idx - INTERNAL_W;
        }
        if (y < INTERNAL_H - 1 && !visited[idx + INTERNAL_W]) {
          visited[idx + INTERNAL_W] = 1;
          stack[top++] = idx + INTERNAL_W;
        }
      }

      ctx.putImageData(img, 0, 0);
      strokeCountRef.current += 1;
      onStrokeChange?.(true);
      pushHistory();
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      e.preventDefault();
      canvasRef.current?.setPointerCapture(e.pointerId);
      const pt = getCanvasPoint(e);
      if (tool === 'fill') {
        floodFill(pt.x, pt.y, color);
        return;
      }
      isDrawingRef.current = true;
      lastPtRef.current = { x: pt.x, y: pt.y, time: performance.now() };
      const pressure = e.pressure > 0 && e.pressure !== 0.5 ? e.pressure : 0.72;
      drawCrayonSegment(pt.x, pt.y, pt.x + 0.1, pt.y + 0.1, pressure);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!isDrawingRef.current || !lastPtRef.current) return;
      e.preventDefault();
      const pt = getCanvasPoint(e);
      const now = performance.now();
      const dt = Math.max(4, now - lastPtRef.current.time);
      const dist = Math.hypot(pt.x - lastPtRef.current.x, pt.y - lastPtRef.current.y);
      let pressure = e.pressure;
      if (!pressure || pressure === 0.5) {
        pressure = Math.max(0.32, Math.min(0.95, 0.92 - (dist / dt) * 0.25));
      }
      drawCrayonSegment(lastPtRef.current.x, lastPtRef.current.y, pt.x, pt.y, pressure);
      lastPtRef.current = { x: pt.x, y: pt.y, time: now };
    };

    const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!isDrawingRef.current) return;
      e.preventDefault();
      isDrawingRef.current = false;
      lastPtRef.current = null;
      strokeCountRef.current += 1;
      onStrokeChange?.(true);
      pushHistory();
    };

    const handleUndo = () => {
      if (historyIndexRef.current <= 0) return;
      const ctx = canvasRef.current?.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      historyIndexRef.current -= 1;
      ctx.putImageData(historyRef.current[historyIndexRef.current], 0, 0);
      strokeCountRef.current = historyIndexRef.current;
      onStrokeChange?.(historyIndexRef.current > 0);
      syncHistoryFlags();
    };

    const handleRedo = () => {
      if (historyIndexRef.current >= historyRef.current.length - 1) return;
      const ctx = canvasRef.current?.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      historyIndexRef.current += 1;
      ctx.putImageData(historyRef.current[historyIndexRef.current], 0, 0);
      strokeCountRef.current = historyIndexRef.current;
      onStrokeChange?.(historyIndexRef.current > 0);
      syncHistoryFlags();
    };

    const handleClear = () => {
      const ctx = canvasRef.current?.getContext('2d', { willReadFrequently: true });
      if (!ctx || !paperCanvasRef.current) return;
      ctx.drawImage(paperCanvasRef.current, 0, 0);
      strokeCountRef.current = 0;
      onStrokeChange?.(false);
      pushHistory();
      setShowClearConfirm(false);
    };

    const shapeLabel =
      spec.shape === 'circle'
        ? 'Round Stamp'
        : spec.shape === 'wide'
          ? 'Wide Landscape Stamp'
          : spec.shape === 'tall'
            ? 'Tall Portrait Stamp'
            : 'Square Stamp';

    return (
      <div className="spread-stamp-atelier">
        {/* Left: Stamp Canvas shaped EXACTLY like Day N's house window! */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <div
            className="cotton-paper"
            style={{
              padding: 16,
              width: '100%',
              maxWidth: spec.shape === 'tall' ? 380 : spec.shape === 'wide' ? 620 : 480,
              borderRadius: isCircle ? '50%' : 18,
              background: spec.stampPastel,
            }}
          >
            <div
              style={{
                width: '100%',
                aspectRatio: `${INTERNAL_W} / ${INTERNAL_H}`,
                borderRadius: isCircle ? '50%' : 12,
                overflow: 'hidden',
                border: '2.5px dashed rgba(56, 46, 40, 0.45)',
                background: '#FAF5E8',
              }}
            >
              <canvas
                ref={canvasRef}
                width={INTERNAL_W}
                height={INTERNAL_H}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={finishStroke}
                onPointerCancel={finishStroke}
                style={{
                  width: '100%',
                  height: '100%',
                  display: 'block',
                  touchAction: 'none',
                  userSelect: 'none',
                  WebkitUserSelect: 'none',
                  WebkitTouchCallout: 'none',
                  cursor: tool === 'fill' ? 'cell' : 'crosshair',
                }}
                aria-label={`Day ${dayIndex} ${shapeLabel} crayon drawing canvas`}
              />
            </div>
          </div>

          <div style={{ fontSize: '0.96rem', color: '#FAF5E8', textShadow: '0 2px 8px rgba(0,0,0,0.45)' }}>
            Day {dayIndex} shape: <strong>{shapeLabel}</strong> (fits right into Window #{dayIndex}!)
          </div>
        </div>

        {/* Right: Crayon Box, Tools & Secret Word */}
        <div className="cotton-paper" style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <h2 className="crayon-heading" style={{ margin: 0, fontSize: '1.8rem', color: '#C8443C' }}>
              Crayon Stamp Box
            </h2>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                onClick={() => setTool('crayon')}
                aria-pressed={tool === 'crayon'}
                className={tool === 'crayon' ? 'btn-crimson' : 'btn-paper'}
              >
                Crayon
              </button>
              <button
                type="button"
                onClick={() => setTool('fill')}
                aria-pressed={tool === 'fill'}
                className={tool === 'fill' ? 'btn-crimson' : 'btn-paper'}
              >
                Fill
              </button>
              <button
                type="button"
                onClick={() => setTool('eraser')}
                aria-pressed={tool === 'eraser'}
                className={tool === 'eraser' ? 'btn-crimson' : 'btn-paper'}
              >
                Erase
              </button>
            </div>

            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" onClick={handleUndo} disabled={!canUndo} className="btn-paper" aria-label="Undo">
                ↶
              </button>
              <button type="button" onClick={handleRedo} disabled={!canRedo} className="btn-paper" aria-label="Redo">
                ↷
              </button>
              <button
                type="button"
                onClick={() => setShowClearConfirm(true)}
                className="btn-paper"
                style={{ color: '#C8443C' }}
              >
                Clear
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {BRUSH_SIZES.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSizeIdx(idx)}
                  aria-pressed={sizeIdx === idx}
                  className={sizeIdx === idx ? 'btn-gold' : 'btn-paper'}
                  style={{ padding: '5px 12px', fontSize: '0.96rem' }}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setIdeaText(DRAWING_IDEAS[Math.floor(Math.random() * DRAWING_IDEAS.length)])}
              className="btn-paper"
            >
              ✦ Need an idea?
            </button>
          </div>

          {ideaText && (
            <div style={{ fontSize: '1rem', color: '#2E6A4E' }}>
              Try drawing: <strong>{ideaText}</strong> (or any word you like!)
            </div>
          )}

          {showClearConfirm && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <span style={{ color: '#C8443C' }}>Clear whole drawing?</span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn-paper" onClick={() => setShowClearConfirm(false)}>
                  Keep
                </button>
                <button type="button" className="btn-crimson" onClick={handleClear}>
                  Clear
                </button>
              </div>
            </div>
          )}

          <div
            role="radiogroup"
            aria-label="24 vintage crayon colours"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(8, 1fr)',
              gap: 7,
            }}
          >
            {VINTAGE_PALETTE.map((swatch) => {
              const active = color === swatch.hex && tool !== 'eraser';
              return (
                <button
                  key={swatch.hex}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={swatch.name}
                  title={swatch.name}
                  onClick={() => {
                    setColor(swatch.hex);
                    if (tool === 'eraser') setTool('crayon');
                  }}
                  style={{
                    minHeight: 40,
                    borderRadius: 10,
                    background: swatch.hex,
                    border: active ? '3px solid #382E28' : '1.5px solid rgba(56,46,40,0.25)',
                    transform: active ? 'scale(1.1) rotate(-3deg)' : 'none',
                    padding: 0,
                  }}
                />
              );
            })}
          </div>

          {sidebarFooter}
        </div>
      </div>
    );
  }
);
