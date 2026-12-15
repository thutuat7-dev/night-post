'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FILTER_LABELS,
  POLAROID_FRAME_THEMES,
  POLAROID_HEIGHT,
  POLAROID_PHOTO_RECT,
  POLAROID_WIDTH,
  type PolaroidFrameTheme,
  captureAndDevelopFrame,
  drawPolaroidFrameBase,
  getLiveFilterCss,
  renderSinglePolaroidCanvas,
} from '@/lib/photobooth/renderer';
import { playCountdownBeep, playShutterClick } from '@/lib/photobooth/sfx';
import type { PhotoboothFilterStyle } from '@/lib/types';

const PEN_COLORS = [
  '#FFFDF7',
  '#FF8BA7',
  '#E03E36',
  '#F4C44E',
  '#2E7D54',
  '#5BC0EB',
  '#C39BD3',
  '#F59E56',
  '#6F4E37',
  '#1E1B18',
];

interface SoloPolaroidBoothProps {
  dayIndex: number;
  authorName: string;
  dateLabel: string;
  onCompleteSolo: (polaroidDataUrl: string) => Promise<void>;
}

/**
 * Minimal Single-Photo Polaroid Booth (Days 5 & 10):
 * - Snap or upload 1 photo
 * - Draw normally with a smooth fine-tip pen (2–20px slider) + eraser
 * - Pick 1 of 5 cute Christmas Polaroid frames
 */
export function SoloPolaroidBooth({
  dayIndex,
  authorName,
  dateLabel,
  onCompleteSolo,
}: SoloPolaroidBoothProps) {
  const [phase, setPhase] = useState<'shoot' | 'decorate'>('shoot');
  const [filterStyle, setFilterStyle] = useState<PhotoboothFilterStyle>('warm');
  const [frameTheme, setFrameTheme] = useState<PolaroidFrameTheme>('lights');
  const [photoSrc, setPhotoSrc] = useState<string | null>(null);

  const [camReady, setCamReady] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [snapping, setSnapping] = useState(false);
  const [flashOn, setFlashOn] = useState(false);

  // Normal smooth pen + eraser + fine-tip slider (default 4px)
  const [isEraser, setIsEraser] = useState(false);
  const [penColor, setPenColor] = useState<string>('#FF8BA7');
  const [penSize, setPenSize] = useState<number>(4);
  const [undoCount, setUndoCount] = useState<number>(0);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const frameCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const doodleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const undoStackRef = useRef<ImageData[]>([]);
  const drawingRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  const stopWebcam = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCamReady(false);
  }, []);

  useEffect(() => {
    return () => stopWebcam();
  }, [stopWebcam]);

  // Repaint the Christmas frame canvas whenever frameTheme changes in decorate phase
  useEffect(() => {
    if (phase !== 'decorate') return;
    const c = frameCanvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    drawPolaroidFrameBase(ctx, POLAROID_WIDTH, POLAROID_HEIGHT, frameTheme);
  }, [phase, frameTheme]);

  const startWebcam = async (): Promise<boolean> => {
    if (camReady && streamRef.current) return true;
    setCamError(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCamError('Camera unavailable — upload a photo instead.');
        return false;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 960 } },
        audio: false,
      });
      streamRef.current = stream;
      const vid = videoRef.current;
      if (vid) {
        vid.srcObject = stream;
        if (vid.readyState < 2) {
          await new Promise<void>((resolve) => {
            const done = () => {
              vid.removeEventListener('loadedmetadata', done);
              resolve();
            };
            vid.addEventListener('loadedmetadata', done);
            window.setTimeout(resolve, 1500);
          });
        }
        await vid.play();
      }
      setCamReady(true);
      return true;
    } catch {
      setCamError('Allow camera access or upload a photo.');
      return false;
    }
  };

  const snapSinglePhoto = async (withCountdown: boolean) => {
    if (snapping) return;
    setSaveError(null);
    const ok = await startWebcam();
    if (!ok) return;

    setSnapping(true);
    const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

    if (withCountdown) {
      for (const n of [3, 2, 1]) {
        setCountdown(n);
        playCountdownBeep(n === 1);
        await sleep(720);
      }
      setCountdown(null);
    }

    const vid = videoRef.current;
    if (vid && vid.videoWidth > 0) {
      playShutterClick();
      setFlashOn(true);
      const developed = captureAndDevelopFrame(
        vid,
        POLAROID_PHOTO_RECT.w * 2,
        POLAROID_PHOTO_RECT.h * 2,
        filterStyle,
        true
      );
      setPhotoSrc(developed.toDataURL('image/jpeg', 0.92));
      await sleep(260);
      setFlashOn(false);
      stopWebcam();
      undoStackRef.current = [];
      setUndoCount(0);
      setPhase('decorate');
    }
    setSnapping(false);
  };

  const handleUploadSinglePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCamError(null);
    setSaveError(null);
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Invalid image'));
        el.src = url;
      });
      const developed = captureAndDevelopFrame(
        img,
        POLAROID_PHOTO_RECT.w * 2,
        POLAROID_PHOTO_RECT.h * 2,
        filterStyle,
        false
      );
      stopWebcam();
      setPhotoSrc(developed.toDataURL('image/jpeg', 0.92));
      undoStackRef.current = [];
      setUndoCount(0);
      setPhase('decorate');
    } catch {
      setCamError('Invalid image file.');
    } finally {
      URL.revokeObjectURL(url);
      e.target.value = '';
    }
  };

  // --- Normal smooth freehand pen drawing (2px–20px) ---
  const pushUndoSnapshot = () => {
    const c = doodleCanvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const snap = ctx.getImageData(0, 0, c.width, c.height);
    undoStackRef.current = [...undoStackRef.current.slice(-24), snap];
    setUndoCount(undoStackRef.current.length);
  };

  const handleUndo = () => {
    const c = doodleCanvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx || undoStackRef.current.length === 0) return;
    const prev = undoStackRef.current.pop()!;
    ctx.putImageData(prev, 0, 0);
    setUndoCount(undoStackRef.current.length);
  };

  const handleClear = () => {
    const c = doodleCanvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    pushUndoSnapshot();
    ctx.clearRect(0, 0, c.width, c.height);
  };

  const toCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = doodleCanvasRef.current!;
    const rect = c.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * c.width,
      y: ((e.clientY - rect.top) / rect.height) * c.height,
    };
  };

  const drawSmoothSegment = (
    ctx: CanvasRenderingContext2D,
    x0: number,
    y0: number,
    x1: number,
    y1: number
  ) => {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (isEraser) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = Math.max(8, penSize * 1.8);
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = penColor;
      ctx.lineWidth = penSize;
    }
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.restore();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = doodleCanvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    e.preventDefault();
    c.setPointerCapture(e.pointerId);
    pushUndoSnapshot();
    const pt = toCanvasPoint(e);
    drawingRef.current = { active: true, lastX: pt.x, lastY: pt.y };
    drawSmoothSegment(ctx, pt.x, pt.y, pt.x + 0.01, pt.y + 0.01);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current.active) return;
    const ctx = doodleCanvasRef.current?.getContext('2d');
    if (!ctx) return;
    e.preventDefault();
    const pt = toCanvasPoint(e);
    drawSmoothSegment(ctx, drawingRef.current.lastX, drawingRef.current.lastY, pt.x, pt.y);
    drawingRef.current.lastX = pt.x;
    drawingRef.current.lastY = pt.y;
  };

  const handlePointerUp = () => {
    drawingRef.current.active = false;
  };

  const handleFinishAndSend = async () => {
    if (!photoSrc || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const finalCanvas = await renderSinglePolaroidCanvas({
        photoSrc,
        doodleCanvas: doodleCanvasRef.current,
        frameTheme,
        caption: `Day ${dayIndex} · ${authorName}`,
        dateLabel,
      });
      await onCompleteSolo(finalCanvas.toDataURL('image/png'));
    } catch {
      setSaveError('Could not save photo.');
      setSaving(false);
    }
  };

  const activeThemeMeta =
    POLAROID_FRAME_THEMES.find((t) => t.id === frameTheme) || POLAROID_FRAME_THEMES[0];

  // --- STEP 1: SNAP 1 PHOTO (Minimal!) ---
  if (phase === 'shoot') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, maxWidth: 440, margin: '0 auto', width: '100%' }}>
        {flashOn && (
          <div style={{ position: 'fixed', inset: 0, background: '#FFFCF6', zIndex: 130, pointerEvents: 'none', opacity: 0.9 }} />
        )}

        <input ref={fileInputRef} type="file" accept="image/*" onChange={handleUploadSinglePhoto} style={{ display: 'none' }} />

        {/* Live Polaroid Viewfinder */}
        <div
          style={{
            width: 'min(340px, 88vw)',
            background: '#F7F3EA',
            padding: '18px 18px 44px',
            borderRadius: 5,
            boxShadow: '0 20px 44px rgba(15, 12, 10, 0.42)',
          }}
        >
          <div
            style={{
              position: 'relative',
              width: '100%',
              aspectRatio: `${POLAROID_PHOTO_RECT.w} / ${POLAROID_PHOTO_RECT.h}`,
              background: '#181614',
              overflow: 'hidden',
            }}
          >
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                transform: 'scaleX(-1)',
                filter: getLiveFilterCss(filterStyle),
                display: camReady ? 'block' : 'none',
              }}
            />
            {!camReady && (
              <button
                type="button"
                onClick={() => startWebcam()}
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  background: '#1E1A17',
                  border: 'none',
                  color: '#F6F4EF',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  cursor: 'pointer',
                }}
              >
                <span style={{ fontSize: '2.2rem' }}>📸</span>
                <span className="font-mono" style={{ fontSize: '0.8rem' }}>Open Camera</span>
              </button>
            )}

            {countdown !== null && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'rgba(18, 16, 14, 0.25)',
                  color: '#FFFDF8',
                  fontSize: '4.6rem',
                  fontWeight: 900,
                }}
              >
                {countdown}
              </div>
            )}
          </div>
          <div style={{ textAlign: 'center', marginTop: 12, fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: '0.94rem', color: '#2B231D' }}>
            Day {dayIndex} · {dateLabel}
          </div>
        </div>

        {/* 4 compact filter pills */}
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
          {(Object.keys(FILTER_LABELS) as PhotoboothFilterStyle[]).map((f) => (
            <button
              key={f}
              type="button"
              disabled={snapping}
              onClick={() => setFilterStyle(f)}
              style={{
                padding: '4px 11px',
                minHeight: 32,
                borderRadius: 999,
                border: filterStyle === f ? '2px solid #F4CF67' : '1px solid rgba(253,251,244,0.35)',
                background: filterStyle === f ? '#161412' : 'rgba(253,251,244,0.16)',
                color: '#FDFBF4',
                fontSize: '0.8rem',
                fontWeight: 700,
              }}
            >
              {FILTER_LABELS[f]}
            </button>
          ))}
        </div>

        {/* Action buttons */}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button
            type="button"
            className="btn-crimson"
            disabled={snapping}
            onClick={() => snapSinglePhoto(true)}
            style={{ borderRadius: 999, padding: '11px 24px', fontSize: '1rem' }}
          >
            {snapping ? '…' : 'Snap 📸'}
          </button>
          {camReady && !snapping && (
            <button
              type="button"
              className="btn-gold"
              onClick={() => snapSinglePhoto(false)}
              style={{ borderRadius: 999, padding: '10px 18px', fontSize: '0.92rem' }}
            >
              Now
            </button>
          )}
          <button
            type="button"
            className="btn-paper"
            disabled={snapping}
            onClick={() => fileInputRef.current?.click()}
            style={{ borderRadius: 999, padding: '10px 18px', fontSize: '0.92rem' }}
          >
            Upload
          </button>
        </div>

        {camError && (
          <div role="alert" style={{ color: '#FFD2CC', fontSize: '0.86rem', fontWeight: 700 }}>
            {camError}
          </div>
        )}
      </div>
    );
  }

  // --- STEP 2: NORMAL DRAW + 5 CHRISTMAS FRAMES (Ultra-minimal!) ---
  const photoLeftPct = (POLAROID_PHOTO_RECT.x / POLAROID_WIDTH) * 100;
  const photoTopPct = (POLAROID_PHOTO_RECT.y / POLAROID_HEIGHT) * 100;
  const photoWidthPct = (POLAROID_PHOTO_RECT.w / POLAROID_WIDTH) * 100;
  const photoHeightPct = (POLAROID_PHOTO_RECT.h / POLAROID_HEIGHT) * 100;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 820, margin: '0 auto', width: '100%' }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
          gap: 20,
          alignItems: 'center',
        }}
      >
        {/* Left: Interactive Polaroid Card with Christmas Border + Direct Freehand Pen */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              position: 'relative',
              width: 'min(368px, 90vw)',
              aspectRatio: `${POLAROID_WIDTH} / ${POLAROID_HEIGHT}`,
              borderRadius: 5,
              boxShadow: '0 20px 44px rgba(15, 12, 10, 0.48)',
              overflow: 'hidden',
              userSelect: 'none',
            }}
          >
            {/* 1. Live Christmas Frame Border Canvas (exact match with final export!) */}
            <canvas
              ref={frameCanvasRef}
              width={POLAROID_WIDTH}
              height={POLAROID_HEIGHT}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                pointerEvents: 'none',
              }}
            />

            {/* 2. Developed Photo */}
            {photoSrc && (
              <img
                src={photoSrc}
                alt="Your Photo"
                draggable={false}
                style={{
                  position: 'absolute',
                  left: `${photoLeftPct}%`,
                  top: `${photoTopPct}%`,
                  width: `${photoWidthPct}%`,
                  height: `${photoHeightPct}%`,
                  objectFit: 'cover',
                  pointerEvents: 'none',
                }}
              />
            )}

            {/* 3. Subtle Bottom Date */}
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: `${photoTopPct + photoHeightPct + 3}%`,
                textAlign: 'center',
                pointerEvents: 'none',
              }}
            >
              <div style={{ fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: '0.96rem', color: activeThemeMeta.ink }}>
                Day {dayIndex} · {authorName}
              </div>
              <div className="font-mono" style={{ fontSize: '0.68rem', color: activeThemeMeta.muted, marginTop: 1 }}>
                {dateLabel}
              </div>
            </div>

            {/* 4. Smooth Pen Doodle Canvas */}
            <canvas
              ref={doodleCanvasRef}
              width={POLAROID_WIDTH}
              height={POLAROID_HEIGHT}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                touchAction: 'none',
                zIndex: 10,
                cursor: isEraser ? 'cell' : 'crosshair',
              }}
            />
          </div>
        </div>

        {/* Right: Ultra-Minimal Drawing & Christmas Frame Panel */}
        <div className="cotton-paper" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Row 1: Pen / Erase / Undo / Clear */}
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              onClick={() => setIsEraser(false)}
              className={!isEraser ? 'btn-crimson' : 'btn-paper'}
              style={{ flex: 1, padding: '7px 8px', minHeight: 36, fontSize: '0.84rem' }}
            >
              ✏️ Pen
            </button>
            <button
              type="button"
              onClick={() => setIsEraser(true)}
              className={isEraser ? 'btn-crimson' : 'btn-paper'}
              style={{ flex: 1, padding: '7px 8px', minHeight: 36, fontSize: '0.84rem' }}
            >
              🧼 Erase
            </button>
            <button
              type="button"
              className="btn-paper"
              disabled={undoCount === 0}
              onClick={handleUndo}
              aria-label="Undo"
              style={{ padding: '7px 11px', minHeight: 36, fontSize: '0.84rem' }}
            >
              ↶
            </button>
            <button
              type="button"
              className="btn-paper"
              onClick={handleClear}
              style={{ padding: '7px 10px', minHeight: 36, fontSize: '0.82rem', color: '#A3283A' }}
            >
              Clear
            </button>
          </div>

          {/* Row 2: Fine-tip Brush Size Slider (2px–20px) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              aria-hidden="true"
              style={{
                width: Math.max(4, Math.min(20, penSize)),
                height: Math.max(4, Math.min(20, penSize)),
                borderRadius: '50%',
                background: isEraser ? '#D6CBB8' : penColor,
                border: '1.5px solid rgba(42,34,28,0.35)',
                flexShrink: 0,
              }}
            />
            <input
              type="range"
              aria-label="Brush size"
              min={2}
              max={20}
              step={1}
              value={penSize}
              onChange={(e) => setPenSize(Number(e.target.value))}
              style={{ flex: 1, accentColor: '#A3283A', cursor: 'pointer' }}
            />
            <span className="font-mono" style={{ fontSize: '0.76rem', color: '#5A534C', minWidth: 28, textAlign: 'right' }}>
              {penSize}px
            </span>
          </div>

          {/* Row 3: 10 Color Dots */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8 }}>
            {PEN_COLORS.map((hex) => {
              const active = !isEraser && penColor === hex;
              return (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Color ${hex}`}
                  onClick={() => {
                    setPenColor(hex);
                    setIsEraser(false);
                  }}
                  style={{
                    height: 32,
                    borderRadius: 999,
                    background: hex,
                    border: active ? '3px solid #161412' : '1.5px solid rgba(42,34,28,0.24)',
                    boxShadow: active ? '0 0 0 2px #F4CF67' : 'none',
                    cursor: 'pointer',
                  }}
                />
              );
            })}
          </div>

          {/* Row 4: 5 Cute Christmas Frames */}
          <div style={{ borderTop: '1px dashed rgba(139,123,109,0.35)', paddingTop: 12 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6 }}>
              {POLAROID_FRAME_THEMES.map((t) => {
                const active = frameTheme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setFrameTheme(t.id)}
                    aria-pressed={active}
                    style={{
                      background:
                        t.id === 'candy'
                          ? 'repeating-linear-gradient(45deg, #FAF5EC 0 5px, #D23B36 5px 10px)'
                          : t.swatch,
                      color: t.id === 'candy' ? '#161412' : t.ink,
                      border: active ? '2.5px solid #C8443C' : '1.5px solid rgba(42,34,28,0.22)',
                      boxShadow: active ? '0 0 0 2px #F4CF67' : 'none',
                      borderRadius: 10,
                      padding: '8px 2px',
                      fontSize: '0.74rem',
                      fontWeight: 800,
                      minHeight: 38,
                      textShadow: t.id === 'candy' ? '0 0 6px #FFF, 0 0 6px #FFF' : 'none',
                    }}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          {saveError && (
            <div role="alert" style={{ color: '#A3283A', fontSize: '0.84rem', fontWeight: 700 }}>
              {saveError}
            </div>
          )}

          {/* Row 5: Retake & Send */}
          <div style={{ display: 'flex', gap: 8, marginTop: 2 }}>
            <button
              type="button"
              className="btn-paper"
              onClick={() => {
                setPhase('shoot');
                setPhotoSrc(null);
              }}
              style={{ padding: '10px 14px', fontSize: '0.9rem' }}
            >
              ↺ Retake
            </button>
            <button
              type="button"
              className="btn-crimson"
              disabled={saving}
              onClick={handleFinishAndSend}
              style={{ flex: 1, padding: '11px 18px', fontSize: '1rem' }}
            >
              {saving ? 'Sending…' : 'Hang on Tree ✦'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
