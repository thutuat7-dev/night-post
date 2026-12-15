'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FILTER_LABELS,
  PAPER_PALETTES,
  POLAROID_HEIGHT,
  POLAROID_PHOTO_RECT,
  POLAROID_WIDTH,
  captureAndDevelopFrame,
  getLiveFilterCss,
  renderSinglePolaroidCanvas,
} from '@/lib/photobooth/renderer';
import {
  playCountdownBeep,
  playShutterClick,
  playStickerPop,
} from '@/lib/photobooth/sfx';
import {
  PHOTOBOOTH_STICKERS,
  STICKER_BY_ID,
  stickerToDataUrl,
} from '@/lib/photobooth/stickers';
import type {
  PhotoboothFilterStyle,
  PhotoboothPaperStyle,
  PhotoboothStickerPlacement,
} from '@/lib/types';

type BrushMode = 'crayon' | 'marker' | 'sparkle' | 'eraser';

const DOODLE_COLORS = [
  { hex: '#FFFDF7', label: 'Snow White' },
  { hex: '#FF8BA7', label: 'Rosy Blush' },
  { hex: '#E03E36', label: 'Santa Red' },
  { hex: '#F4C44E', label: 'Star Gold' },
  { hex: '#2E7D54', label: 'Pine Green' },
  { hex: '#5BC0EB', label: 'Frost Blue' },
  { hex: '#C39BD3', label: 'Winter Lilac' },
  { hex: '#F59E56', label: 'Ginger Orange' },
  { hex: '#7FD1B9', label: 'Peppermint' },
  { hex: '#FFCFD2', label: 'Soft Pink' },
  { hex: '#6F4E37', label: 'Cocoa Brown' },
  { hex: '#1E1B18', label: 'Ink Black' },
];

const BRUSH_SIZES = [
  { id: 'S', label: 'S', px: 8 },
  { id: 'M', label: 'M', px: 16 },
  { id: 'L', label: 'L', px: 28 },
] as const;

interface SoloPolaroidBoothProps {
  dayIndex: number;
  authorName: string;
  dateLabel: string;
  onCompleteSolo: (polaroidDataUrl: string) => Promise<void>;
}

/**
 * Single-Photo Polaroid Booth for Solo Photo Days (Day 5 & Day 10):
 * 1. Take ONE photo (webcam 3-2-1 or instant snap, or upload 1 photo)
 * 2. Draw directly on your face & around the Polaroid frame (Crayon / Marker / Sparkle / Eraser)
 *    + place & drag Gingerbread-Shop holiday stickers + pick frame color & caption!
 * 3. Hang directly on the 3D Christmas Tree (no crayon stamp & no secret word needed!).
 */
export function SoloPolaroidBooth({
  dayIndex,
  authorName,
  dateLabel,
  onCompleteSolo,
}: SoloPolaroidBoothProps) {
  const [phase, setPhase] = useState<'shoot' | 'decorate'>('shoot');
  const [toolTab, setToolTab] = useState<'draw' | 'stickers'>('draw');

  // Camera & filter state
  const [filterStyle, setFilterStyle] = useState<PhotoboothFilterStyle>('warm');
  const [photoSrc, setPhotoSrc] = useState<string | null>(null);
  const [camReady, setCamReady] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [snapping, setSnapping] = useState(false);
  const [flashOn, setFlashOn] = useState(false);

  // Frame, caption & sticker state
  const [paperStyle, setPaperStyle] = useState<PhotoboothPaperStyle>('cream');
  const [caption, setCaption] = useState(
    `DAY ${String(dayIndex).padStart(2, '0')} · ${authorName.toUpperCase()}`
  );
  const [stickers, setStickers] = useState<PhotoboothStickerPlacement[]>([]);
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(null);

  // Drawing tool state
  const [brushMode, setBrushMode] = useState<BrushMode>('crayon');
  const [brushColor, setBrushColor] = useState<string>('#FF8BA7');
  const [brushSize, setBrushSize] = useState<number>(16);
  const [undoCount, setUndoCount] = useState<number>(0);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const doodleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const undoStackRef = useRef<ImageData[]>([]);
  const drawingRef = useRef<{ active: boolean; lastX: number; lastY: number; sparkleDist: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
    sparkleDist: 0,
  });
  const stickerDragRef = useRef<{ id: string; offsetX: number; offsetY: number } | null>(null);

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

  const startWebcam = async (): Promise<boolean> => {
    if (camReady && streamRef.current) return true;
    setCamError(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCamError('Camera unavailable — tap "Upload 1 Photo" below!');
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
      setCamError('Camera blocked — allow camera permission or tap "Upload 1 Photo".');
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
        await sleep(740);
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
      await sleep(280);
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
      setCamError('Could not read that image file — please try another photo.');
    } finally {
      URL.revokeObjectURL(url);
      e.target.value = '';
    }
  };

  // --- Drawing helpers on transparent 720x900 full-Polaroid canvas ---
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

  const handleClearDoodle = () => {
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

  const drawSparkleStar = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    color: string
  ) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((Math.random() - 0.5) * 0.5);
    ctx.fillStyle = color;
    ctx.shadowColor = 'rgba(255,250,220,0.65)';
    ctx.shadowBlur = 5;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r : r * 0.34;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  const dabSegment = (
    ctx: CanvasRenderingContext2D,
    x0: number,
    y0: number,
    x1: number,
    y1: number
  ) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);

    if (brushMode === 'eraser') {
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = brushSize * 1.6;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (brushMode === 'marker') {
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = brushColor;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = brushSize;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (brushMode === 'sparkle') {
      drawingRef.current.sparkleDist += dist;
      const spacing = Math.max(20, brushSize * 1.7);
      if (drawingRef.current.sparkleDist >= spacing || dist === 0) {
        drawingRef.current.sparkleDist = 0;
        const jitterX = (Math.random() - 0.5) * brushSize * 0.7;
        const jitterY = (Math.random() - 0.5) * brushSize * 0.7;
        drawSparkleStar(ctx, x1 + jitterX, y1 + jitterY, brushSize * 0.82, brushColor);
        // tiny companion dot
        ctx.save();
        ctx.fillStyle = brushColor;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.arc(
          x1 - jitterX * 1.1 + (Math.random() - 0.5) * 10,
          y1 - jitterY * 1.1 + (Math.random() - 0.5) * 10,
          Math.max(2, brushSize * 0.16),
          0,
          Math.PI * 2
        );
        ctx.fill();
        ctx.restore();
      }
      return;
    }

    // Waxy crayon texture: soft jittered micro-grains along the segment
    ctx.save();
    ctx.fillStyle = brushColor;
    const steps = Math.max(1, Math.ceil(dist / 2.2));
    const radius = brushSize * 0.52;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const cx = x0 + dx * t;
      const cy = y0 + dy * t;
      const dots = Math.max(6, Math.round(radius * 1.1));
      for (let d = 0; d < dots; d++) {
        const ang = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * radius;
        const px = cx + Math.cos(ang) * r;
        const py = cy + Math.sin(ang) * r;
        ctx.globalAlpha = 0.42 + Math.random() * 0.45;
        const dotR = 1.1 + Math.random() * 1.9;
        ctx.fillRect(px - dotR * 0.5, py - dotR * 0.5, dotR, dotR);
      }
    }
    ctx.restore();
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (toolTab !== 'draw') return;
    const c = doodleCanvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    e.preventDefault();
    c.setPointerCapture(e.pointerId);
    pushUndoSnapshot();
    const pt = toCanvasPoint(e);
    drawingRef.current = { active: true, lastX: pt.x, lastY: pt.y, sparkleDist: 0 };
    dabSegment(ctx, pt.x, pt.y, pt.x, pt.y);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current.active || toolTab !== 'draw') return;
    const ctx = doodleCanvasRef.current?.getContext('2d');
    if (!ctx) return;
    e.preventDefault();
    const pt = toCanvasPoint(e);
    dabSegment(ctx, drawingRef.current.lastX, drawingRef.current.lastY, pt.x, pt.y);
    drawingRef.current.lastX = pt.x;
    drawingRef.current.lastY = pt.y;
  };

  const handleCanvasPointerUp = () => {
    drawingRef.current.active = false;
  };

  // --- Sticker interaction ---
  const addSticker = (stickerId: string) => {
    playStickerPop();
    setToolTab('stickers');
    const id = `st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const presets = [
      { x: 0.5, y: 0.22 },
      { x: 0.2, y: 0.16 },
      { x: 0.82, y: 0.18 },
      { x: 0.18, y: 0.78 },
      { x: 0.82, y: 0.8 },
    ];
    const spot = presets[stickers.length % presets.length];
    const next: PhotoboothStickerPlacement = {
      id,
      stickerId,
      x: spot.x,
      y: spot.y,
      scale: 1,
      rotation: stickers.length % 2 === 0 ? -8 : 8,
    };
    setStickers((prev) => [...prev.slice(-23), next]);
    setSelectedStickerId(id);
  };

  const handleStickerPointerDown = (e: React.PointerEvent, st: PhotoboothStickerPlacement) => {
    if (toolTab !== 'stickers') return;
    e.stopPropagation();
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect) return;
    setSelectedStickerId(st.id);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    stickerDragRef.current = { id: st.id, offsetX: px - st.x, offsetY: py - st.y };
  };

  const handleStickerPointerMove = (e: React.PointerEvent) => {
    const drag = stickerDragRef.current;
    if (!drag) return;
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / rect.width - drag.offsetX));
    const ny = Math.max(0.04, Math.min(0.95, (e.clientY - rect.top) / rect.height - drag.offsetY));
    setStickers((prev) => prev.map((s) => (s.id === drag.id ? { ...s, x: nx, y: ny } : s)));
  };

  const handleStickerPointerUp = () => {
    stickerDragRef.current = null;
  };

  const handleFinishAndSend = async () => {
    if (!photoSrc || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const finalCanvas = await renderSinglePolaroidCanvas({
        photoSrc,
        doodleCanvas: doodleCanvasRef.current,
        paperStyle,
        stickers,
        caption,
        dateLabel,
      });
      const dataUrl = finalCanvas.toDataURL('image/png');
      await onCompleteSolo(dataUrl);
    } catch {
      setSaveError('Could not save your decorated photo — please try again.');
      setSaving(false);
    }
  };

  const palette = PAPER_PALETTES[paperStyle];
  const selectedSticker = stickers.find((s) => s.id === selectedStickerId) || null;

  // --- STEP 1: SNAP 1 SINGLE PHOTO ---
  if (phase === 'shoot') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 880, margin: '0 auto', width: '100%' }}>
        {flashOn && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: '#FFFCF6',
              zIndex: 130,
              pointerEvents: 'none',
              opacity: 0.9,
            }}
          />
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleUploadSinglePhoto}
          style={{ display: 'none' }}
        />

        <div
          className="cotton-paper"
          style={{
            background: '#EDE8E0',
            padding: '24px 26px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))',
            gap: 24,
            alignItems: 'center',
          }}
        >
          {/* Left: Clean Editorial Intro & Controls */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <div style={{ fontSize: '1.15rem', color: '#C8342E', lineHeight: 1 }}>★ DAY {String(dayIndex).padStart(2, '0')} SPECIAL</div>
              <h2
                style={{
                  margin: '4px 0 6px',
                  fontSize: '2rem',
                  lineHeight: 0.98,
                  letterSpacing: '-0.02em',
                  textTransform: 'uppercase',
                  color: '#161412',
                  fontWeight: 900,
                }}
              >
                1 PHOTO · DOODLE &amp; FRAME
              </h2>
              <p style={{ margin: 0, color: '#5A534C', fontSize: '0.94rem', lineHeight: 1.5 }}>
                No secret word today! Snap <strong>1 cozy Polaroid photo</strong>, then draw right on your face &amp; frame border with crayons and holiday stickers.
              </p>
            </div>

            {/* Film filter pills */}
            <div>
              <div className="font-mono" style={{ fontSize: '0.72rem', color: '#5A534C', marginBottom: 6, fontWeight: 700 }}>
                FILM TONE
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {(Object.keys(FILTER_LABELS) as PhotoboothFilterStyle[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    disabled={snapping}
                    onClick={() => setFilterStyle(f)}
                    style={{
                      padding: '5px 11px',
                      minHeight: 34,
                      borderRadius: 999,
                      border: filterStyle === f ? '2px solid #161412' : '1px solid rgba(22,20,18,0.22)',
                      background: filterStyle === f ? '#161412' : '#F6F4EF',
                      color: filterStyle === f ? '#F6F4EF' : '#161412',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                    }}
                  >
                    {FILTER_LABELS[f]}
                  </button>
                ))}
              </div>
            </div>

            {/* Primary camera actions */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 4 }}>
              <button
                type="button"
                disabled={snapping}
                onClick={() => snapSinglePhoto(true)}
                style={{
                  background: '#161412',
                  color: '#F6F4EF',
                  border: 'none',
                  borderRadius: 999,
                  padding: '12px 24px',
                  fontSize: '1.02rem',
                  fontWeight: 800,
                  cursor: snapping ? 'wait' : 'pointer',
                }}
              >
                {snapping ? 'Smile! 📸' : 'Snap Photo (3s) 📸'}
              </button>
              {camReady && !snapping && (
                <button
                  type="button"
                  onClick={() => snapSinglePhoto(false)}
                  className="btn-crimson"
                  style={{ borderRadius: 999, padding: '10px 18px', fontSize: '0.92rem' }}
                >
                  Snap Now
                </button>
              )}
              <button
                type="button"
                disabled={snapping}
                onClick={() => fileInputRef.current?.click()}
                style={{
                  background: 'transparent',
                  color: '#161412',
                  border: '1.5px solid #161412',
                  borderRadius: 999,
                  padding: '10px 18px',
                  fontSize: '0.9rem',
                  fontWeight: 700,
                }}
              >
                Upload 1 Photo
              </button>
            </div>

            {camError && (
              <div role="alert" style={{ color: '#A3283A', fontSize: '0.88rem', fontWeight: 700 }}>
                {camError}
              </div>
            )}
          </div>

          {/* Right: Live Single Polaroid Viewfinder */}
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <div
              style={{
                width: 'min(320px, 84vw)',
                background: '#F6F4EF',
                padding: '18px 18px 46px',
                borderRadius: 4,
                boxShadow: '0 18px 38px rgba(15, 12, 10, 0.34)',
                border: '1.5px solid rgba(42,34,28,0.12)',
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
                      background: 'radial-gradient(circle at 50% 42%, #2B2622, #161412)',
                      border: 'none',
                      color: '#F6F4EF',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 10,
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ fontSize: '2.4rem' }}>📸</span>
                    <span className="font-mono" style={{ fontSize: '0.84rem', letterSpacing: 1 }}>
                      TAP TO OPEN CAMERA
                    </span>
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
                      fontSize: '5rem',
                      fontWeight: 900,
                      textShadow: '0 4px 20px rgba(0,0,0,0.65)',
                    }}
                  >
                    {countdown}
                  </div>
                )}
              </div>

              <div style={{ textAlign: 'center', marginTop: 14 }}>
                <div style={{ fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: '0.96rem', color: '#161412' }}>
                  {caption}
                </div>
                <div className="font-mono" style={{ fontSize: '0.68rem', color: '#5A534C', marginTop: 2 }}>
                  ★ {dateLabel} ★
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- STEP 2: DRAW ON FACE & BORDER + STICKERS & FRAME ---
  const photoLeftPct = (POLAROID_PHOTO_RECT.x / POLAROID_WIDTH) * 100;
  const photoTopPct = (POLAROID_PHOTO_RECT.y / POLAROID_HEIGHT) * 100;
  const photoWidthPct = (POLAROID_PHOTO_RECT.w / POLAROID_WIDTH) * 100;
  const photoHeightPct = (POLAROID_PHOTO_RECT.h / POLAROID_HEIGHT) * 100;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 960, margin: '0 auto', width: '100%' }}>
      {/* Top toolbar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <button
          type="button"
          className="btn-paper"
          onClick={() => {
            setPhase('shoot');
            setPhotoSrc(null);
            setStickers([]);
            setSelectedStickerId(null);
          }}
        >
          ← Retake Photo
        </button>

        {/* Quick toggle between Draw-on-Face/Border & Drag Stickers */}
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className={toolTab === 'draw' ? 'btn-gold' : 'btn-paper'}
            onClick={() => {
              setToolTab('draw');
              setSelectedStickerId(null);
            }}
          >
            🖍️ Draw on Face &amp; Frame
          </button>
          <button
            type="button"
            className={toolTab === 'stickers' ? 'btn-gold' : 'btn-paper'}
            onClick={() => setToolTab('stickers')}
          >
            🎄 Stickers &amp; Border ({stickers.length})
          </button>
        </div>
      </div>

      {/* Main Split Studio */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: 22,
          alignItems: 'start',
        }}
      >
        {/* Left: Interactive Polaroid Card (Draw directly on face + border, or drag stickers!) */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div
            ref={cardRef}
            onClick={() => setSelectedStickerId(null)}
            style={{
              position: 'relative',
              width: 'min(372px, 90vw)',
              aspectRatio: `${POLAROID_WIDTH} / ${POLAROID_HEIGHT}`,
              background: palette.bg,
              borderRadius: 5,
              boxShadow: '0 20px 44px rgba(15, 12, 10, 0.46)',
              border: '2px dashed rgba(42, 34, 28, 0.16)',
              overflow: 'hidden',
              userSelect: 'none',
            }}
          >
            {/* Developed single photo */}
            {photoSrc && (
              <img
                src={photoSrc}
                alt="Your Day Photo"
                draggable={false}
                style={{
                  position: 'absolute',
                  left: `${photoLeftPct}%`,
                  top: `${photoTopPct}%`,
                  width: `${photoWidthPct}%`,
                  height: `${photoHeightPct}%`,
                  objectFit: 'cover',
                  border: '1px solid rgba(22, 20, 18, 0.2)',
                  pointerEvents: 'none',
                }}
              />
            )}

            {/* Polaroid bottom caption */}
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: `${photoTopPct + photoHeightPct + 2.5}%`,
                textAlign: 'center',
                pointerEvents: 'none',
                padding: '0 14px',
              }}
            >
              <div
                style={{
                  fontFamily: 'Georgia, serif',
                  fontWeight: 700,
                  fontSize: 'clamp(0.9rem, 2.5vw, 1.06rem)',
                  color: palette.ink,
                }}
              >
                {caption || 'NIGHT POST · PHOTO'}
              </div>
              <div className="font-mono" style={{ fontSize: '0.68rem', color: palette.muted, marginTop: 2 }}>
                ★ {dateLabel} ★
              </div>
            </div>

            {/* Transparent full-Polaroid Doodle Canvas (covers BOTH face & frame border!) */}
            <canvas
              ref={doodleCanvasRef}
              width={POLAROID_WIDTH}
              height={POLAROID_HEIGHT}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                touchAction: 'none',
                zIndex: toolTab === 'draw' ? 12 : 6,
                cursor:
                  toolTab === 'draw'
                    ? brushMode === 'eraser'
                      ? 'cell'
                      : 'crosshair'
                    : 'default',
                pointerEvents: toolTab === 'draw' ? 'auto' : 'none',
              }}
            />

            {/* Interactive Holiday Stickers */}
            {stickers.map((st) => {
              const def = STICKER_BY_ID.get(st.stickerId);
              if (!def) return null;
              const isSel = toolTab === 'stickers' && st.id === selectedStickerId;
              return (
                <div
                  key={st.id}
                  onPointerDown={(e) => handleStickerPointerDown(e, st)}
                  onPointerMove={handleStickerPointerMove}
                  onPointerUp={handleStickerPointerUp}
                  onPointerCancel={handleStickerPointerUp}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    position: 'absolute',
                    left: `${st.x * 100}%`,
                    top: `${st.y * 100}%`,
                    width: 62 * st.scale,
                    height: 62 * st.scale,
                    transform: `translate(-50%, -50%) rotate(${st.rotation}deg)`,
                    cursor: toolTab === 'stickers' ? 'grab' : 'default',
                    pointerEvents: toolTab === 'stickers' ? 'auto' : 'none',
                    border: isSel ? '2px dashed #A3283A' : '2px solid transparent',
                    borderRadius: 10,
                    padding: 2,
                    zIndex: isSel ? 20 : 14,
                  }}
                >
                  <img
                    src={stickerToDataUrl(def.svg)}
                    alt={def.label}
                    draggable={false}
                    style={{ width: '100%', height: '100%', display: 'block', pointerEvents: 'none' }}
                  />
                  {isSel && (
                    <button
                      type="button"
                      aria-label="Remove sticker"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => {
                        setStickers((prev) => prev.filter((x) => x.id !== st.id));
                        setSelectedStickerId(null);
                      }}
                      style={{
                        position: 'absolute',
                        top: -11,
                        right: -11,
                        width: 22,
                        height: 22,
                        minHeight: 22,
                        borderRadius: '50%',
                        border: '2px solid #FFF8EC',
                        background: '#A3283A',
                        color: '#FFF8EC',
                        fontSize: '0.72rem',
                        fontWeight: 800,
                        padding: 0,
                        lineHeight: 1,
                      }}
                    >
                      ×
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="font-mono" style={{ fontSize: '0.76rem', color: '#F6F1E4', opacity: 0.9 }}>
            {toolTab === 'draw'
              ? '✦ Draw right on your face or around the frame border!'
              : '✦ Drag stickers onto your head, cheeks, or frame corners!'}
          </div>
        </div>

        {/* Right: Active Tool Palette (Draw Palette OR Sticker Tins & Frame) */}
        <div className="cotton-paper" style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 15 }}>
          {toolTab === 'draw' ? (
            <>
              <div>
                <div className="font-mono" style={{ fontSize: '0.74rem', color: '#A3283A', letterSpacing: 1.3, fontWeight: 700 }}>
                  DOODLE ON FACE &amp; BORDER
                </div>
                <h3 className="font-display" style={{ margin: '2px 0 4px', fontSize: '1.45rem', color: '#382E28' }}>
                  Crayon &amp; Sparkle Pens 🖍️
                </h3>
                <p style={{ margin: 0, fontSize: '0.86rem', color: '#6D5E52' }}>
                  Draw rosy cheeks, cat whiskers, reindeer antlers, hearts, or cute doodles around the border!
                </p>
              </div>

              {/* Brush style selector */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 7 }}>
                {(
                  [
                    { id: 'crayon', label: '🖍️ Crayon' },
                    { id: 'marker', label: '✏️ Pen' },
                    { id: 'sparkle', label: '✨ Sparkle' },
                    { id: 'eraser', label: '🧼 Erase' },
                  ] as const
                ).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBrushMode(b.id)}
                    aria-pressed={brushMode === b.id}
                    className={brushMode === b.id ? 'btn-crimson' : 'btn-paper'}
                    style={{ padding: '7px 4px', fontSize: '0.8rem', minHeight: 38 }}
                  >
                    {b.label}
                  </button>
                ))}
              </div>

              {/* 12 cozy doodle colors */}
              <div>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#382E28', marginBottom: 7 }}>
                  Ink Colour
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 8 }}>
                  {DOODLE_COLORS.map((c) => {
                    const active = brushMode !== 'eraser' && brushColor === c.hex;
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        title={c.label}
                        aria-label={c.label}
                        onClick={() => {
                          setBrushColor(c.hex);
                          if (brushMode === 'eraser') setBrushMode('crayon');
                        }}
                        style={{
                          aspectRatio: '1 / 1',
                          borderRadius: '50%',
                          background: c.hex,
                          border: active ? '3px solid #161412' : '2px solid rgba(42,34,28,0.22)',
                          boxShadow: active ? '0 0 0 2px #F4CF67' : 'inset 0 2px 4px rgba(0,0,0,0.1)',
                          cursor: 'pointer',
                          minHeight: 34,
                        }}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Brush size + Undo / Clear */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#382E28' }}>Size:</span>
                  {BRUSH_SIZES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setBrushSize(s.px)}
                      className={brushSize === s.px ? 'btn-gold' : 'btn-paper'}
                      style={{ padding: '4px 12px', minHeight: 34, fontSize: '0.84rem' }}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn-paper"
                    disabled={undoCount === 0}
                    onClick={handleUndo}
                    style={{ padding: '5px 12px', minHeight: 34, fontSize: '0.84rem' }}
                  >
                    ↶ Undo
                  </button>
                  <button
                    type="button"
                    className="btn-paper"
                    onClick={handleClearDoodle}
                    style={{ padding: '5px 12px', minHeight: 34, fontSize: '0.84rem', color: '#A3283A' }}
                  >
                    Clear ink
                  </button>
                </div>
              </div>

              <button
                type="button"
                className="btn-paper"
                onClick={() => setToolTab('stickers')}
                style={{ width: '100%', fontSize: '0.92rem' }}
              >
                + Add Holiday Stickers or Change Frame Colour →
              </button>
            </>
          ) : (
            <>
              <div>
                <div className="font-mono" style={{ fontSize: '0.74rem', color: '#A3283A', letterSpacing: 1.3, fontWeight: 700 }}>
                  STICKERS &amp; FRAME
                </div>
                <h3 className="font-display" style={{ margin: '2px 0 4px', fontSize: '1.45rem', color: '#382E28' }}>
                  Holiday Sticker Tins ✦
                </h3>
                <p style={{ margin: 0, fontSize: '0.86rem', color: '#6D5E52' }}>
                  Tap a sticker to drop it, then drag it onto your photo or frame corners!
                </p>
              </div>

              {/* 12 Circular Red-Rimmed Sticker Tins */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 9 }}>
                {PHOTOBOOTH_STICKERS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => addSticker(s.id)}
                    title={s.label}
                    aria-label={`Add ${s.label} sticker`}
                    style={{
                      aspectRatio: '1 / 1',
                      borderRadius: '50%',
                      background: 'radial-gradient(circle at 35% 30%, #FFFDF8, #EFE5D3)',
                      border: '2.5px solid #A3283A',
                      boxShadow: 'inset 0 2px 5px rgba(74,46,34,0.14), 0 3px 6px rgba(0,0,0,0.12)',
                      padding: 7,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <img
                      src={stickerToDataUrl(s.svg)}
                      alt={s.label}
                      draggable={false}
                      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                    />
                  </button>
                ))}
              </div>

              {selectedSticker && (
                <div
                  style={{
                    background: '#F6E8C3',
                    borderRadius: 10,
                    padding: '10px 12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 7,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem', fontWeight: 700 }}>
                    <span>{STICKER_BY_ID.get(selectedSticker.stickerId)?.label}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setStickers((prev) => prev.filter((x) => x.id !== selectedSticker.id));
                        setSelectedStickerId(null);
                      }}
                      style={{ background: 'none', border: 'none', color: '#A3283A', fontWeight: 800, minHeight: 24, padding: 0 }}
                    >
                      Delete
                    </button>
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.82rem' }}>
                    <span style={{ minWidth: 44 }}>Size</span>
                    <input
                      type="range"
                      min={0.55}
                      max={2.1}
                      step={0.05}
                      value={selectedSticker.scale}
                      onChange={(e) =>
                        setStickers((prev) =>
                          prev.map((s) =>
                            s.id === selectedSticker.id ? { ...s, scale: Number(e.target.value) } : s
                          )
                        )
                      }
                      style={{ flex: 1, accentColor: '#A3283A' }}
                    />
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.82rem' }}>
                    <span style={{ minWidth: 44 }}>Tilt</span>
                    <input
                      type="range"
                      min={-45}
                      max={45}
                      step={1}
                      value={selectedSticker.rotation}
                      onChange={(e) =>
                        setStickers((prev) =>
                          prev.map((s) =>
                            s.id === selectedSticker.id ? { ...s, rotation: Number(e.target.value) } : s
                          )
                        )
                      }
                      style={{ flex: 1, accentColor: '#2E6A4E' }}
                    />
                  </label>
                </div>
              )}

              {/* Polaroid frame color */}
              <div>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#382E28', marginBottom: 6 }}>
                  Frame Border Colour
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 7 }}>
                  {(Object.keys(PAPER_PALETTES) as PhotoboothPaperStyle[]).map((key) => {
                    const p = PAPER_PALETTES[key];
                    const active = paperStyle === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setPaperStyle(key)}
                        aria-pressed={active}
                        style={{
                          background: p.bg,
                          color: p.ink,
                          border: active ? '2.5px solid #C8443C' : '1.5px solid rgba(42,34,28,0.25)',
                          borderRadius: 10,
                          padding: '6px 4px',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          minHeight: 36,
                        }}
                      >
                        {p.label.split(' ')[0]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Caption */}
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.84rem', fontWeight: 700, color: '#382E28' }}>
                Frame Caption
                <input
                  type="text"
                  maxLength={32}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  className="stationery-input"
                  style={{ fontSize: '0.92rem' }}
                />
              </label>
            </>
          )}

          {saveError && (
            <div role="alert" style={{ color: '#A3283A', fontSize: '0.88rem', fontWeight: 700 }}>
              {saveError}
            </div>
          )}

          <button
            type="button"
            className="btn-crimson"
            disabled={saving}
            onClick={handleFinishAndSend}
            style={{ width: '100%', padding: '13px 20px', fontSize: '1.08rem', marginTop: 4 }}
          >
            {saving ? 'Sealing & Hanging…' : 'Print & Hang Photo on Tree ✦'}
          </button>
        </div>
      </div>
    </div>
  );
}
