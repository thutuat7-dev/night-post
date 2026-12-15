'use client';

import React, { useRef, useState } from 'react';
import { PAPER_PALETTES } from '@/lib/photobooth/renderer';
import { playStickerPop } from '@/lib/photobooth/sfx';
import { PHOTOBOOTH_STICKERS, STICKER_BY_ID, stickerToDataUrl } from '@/lib/photobooth/stickers';
import type { PhotoboothPaperStyle, PhotoboothStickerPlacement } from '@/lib/types';

interface StickerDecoratorProps {
  mode: 'solo' | 'duo';
  leftFrames: string[];
  rightFrames?: string[];
  paperStyle: PhotoboothPaperStyle;
  setPaperStyle: (p: PhotoboothPaperStyle) => void;
  stickers: PhotoboothStickerPlacement[];
  setStickers: React.Dispatch<React.SetStateAction<PhotoboothStickerPlacement[]>>;
  caption: string;
  setCaption: (c: string) => void;
  dateLabel: string;
}

/**
 * Cozy Gingerbread-Shop inspired interactive sticker studio:
 * - Red-rimmed circular sticker tins (tap to drop onto strip)
 * - Direct pointer drag to reposition anywhere on the 4-frame strip
 * - Scale & rotate controls + strip paper color picker & handwritten caption
 */
export function StickerDecorator({
  mode,
  leftFrames,
  rightFrames,
  paperStyle,
  setPaperStyle,
  stickers,
  setStickers,
  caption,
  setCaption,
  dateLabel,
}: StickerDecoratorProps) {
  const stripRef = useRef<HTMLDivElement | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const dragRef = useRef<{ id: string; offsetX: number; offsetY: number } | null>(null);

  const palette = PAPER_PALETTES[paperStyle];

  const addSticker = (stickerId: string) => {
    playStickerPop();
    const id = `st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    // Place on a pleasant default spot cycling down the 4 frames so stickers don't pile on one point
    const slotY = 0.14 + (stickers.length % 4) * 0.21;
    const slotX = stickers.length % 2 === 0 ? 0.24 : 0.76;
    const next: PhotoboothStickerPlacement = {
      id,
      stickerId,
      x: slotX,
      y: slotY,
      scale: 1,
      rotation: (stickers.length % 2 === 0 ? -8 : 8),
    };
    setStickers((prev) => [...prev.slice(-23), next]);
    setSelectedId(id);
  };

  const handleStickerPointerDown = (e: React.PointerEvent, st: PhotoboothStickerPlacement) => {
    e.stopPropagation();
    const rect = stripRef.current?.getBoundingClientRect();
    if (!rect) return;
    setSelectedId(st.id);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    dragRef.current = { id: st.id, offsetX: px - st.x, offsetY: py - st.y };
  };

  const handleStickerPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const rect = stripRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / rect.width - drag.offsetX));
    const ny = Math.max(0.03, Math.min(0.96, (e.clientY - rect.top) / rect.height - drag.offsetY));
    setStickers((prev) => prev.map((s) => (s.id === drag.id ? { ...s, x: nx, y: ny } : s)));
  };

  const handleStickerPointerUp = () => {
    dragRef.current = null;
  };

  const selectedSticker = stickers.find((s) => s.id === selectedId) || null;

  const updateSelected = (patch: Partial<PhotoboothStickerPlacement>) => {
    if (!selectedId) return;
    setStickers((prev) => prev.map((s) => (s.id === selectedId ? { ...s, ...patch } : s)));
  };

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
        gap: 22,
        alignItems: 'start',
        width: '100%',
      }}
    >
      {/* Left: Live interactive torn-edge photo strip canvas */}
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <div
          ref={stripRef}
          onClick={() => setSelectedId(null)}
          style={{
            position: 'relative',
            width: 'min(296px, 86vw)',
            background: palette.bg,
            padding: '16px 14px 18px',
            borderRadius: 4,
            boxShadow: '0 16px 36px rgba(15, 12, 10, 0.42)',
            userSelect: 'none',
            touchAction: 'none',
            border: '2px dashed rgba(42, 34, 28, 0.14)',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                style={{
                  position: 'relative',
                  width: '100%',
                  aspectRatio: mode === 'duo' ? '2 / 1' : '16 / 9',
                  background: '#181614',
                  overflow: 'hidden',
                  display: 'grid',
                  gridTemplateColumns: mode === 'duo' ? '1fr 1fr' : '1fr',
                }}
              >
                {leftFrames[i] && (
                  <img
                    src={leftFrames[i]}
                    alt={`Pose ${i + 1}`}
                    draggable={false}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                )}
                {mode === 'duo' && rightFrames?.[i] && (
                  <img
                    src={rightFrames[i]}
                    alt={`Partner pose ${i + 1}`}
                    draggable={false}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                )}
                {mode === 'duo' && (
                  <div
                    style={{
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      left: '50%',
                      width: 2,
                      transform: 'translateX(-1px)',
                      background: 'rgba(246, 242, 234, 0.55)',
                      pointerEvents: 'none',
                    }}
                  />
                )}
                {/* Automatic Duo Frame 1 paper heart across the seam */}
                {mode === 'duo' && i === 0 && (
                  <img
                    src={stickerToDataUrl(STICKER_BY_ID.get('paper_heart')!.svg)}
                    alt=""
                    draggable={false}
                    style={{
                      position: 'absolute',
                      left: '50%',
                      top: '62%',
                      width: 44,
                      height: 44,
                      transform: 'translate(-50%, -50%) rotate(-3deg)',
                      pointerEvents: 'none',
                      filter: 'drop-shadow(0 2px 5px rgba(0,0,0,0.35))',
                    }}
                  />
                )}
              </div>
            ))}
          </div>

          {/* Strip Footer */}
          <div style={{ textAlign: 'center', marginTop: 12 }}>
            <div style={{ fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: '0.96rem', color: palette.ink }}>
              {caption || 'NIGHT POST · PHOTO BOOTH'}
            </div>
            <div className="font-mono" style={{ fontSize: '0.68rem', color: palette.muted, marginTop: 2 }}>
              ★ {dateLabel} ★
            </div>
          </div>

          {/* Interactive placed stickers */}
          {stickers.map((st) => {
            const def = STICKER_BY_ID.get(st.stickerId);
            if (!def) return null;
            const isSel = st.id === selectedId;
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
                  width: 48 * st.scale,
                  height: 48 * st.scale,
                  transform: `translate(-50%, -50%) rotate(${st.rotation}deg)`,
                  cursor: 'grab',
                  border: isSel ? '2px dashed #A3283A' : '2px solid transparent',
                  borderRadius: 10,
                  padding: 2,
                  zIndex: isSel ? 15 : 8,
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
                      setSelectedId(null);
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
      </div>

      {/* Right: Gingerbread-Shop Sticker Tins + Frame Paper + Caption */}
      <div className="cotton-paper" style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div>
          <div className="font-mono" style={{ fontSize: '0.74rem', color: '#A3283A', letterSpacing: 1.4, fontWeight: 700 }}>
            DECORATE YOUR STRIP
          </div>
          <h3 className="font-display" style={{ margin: '2px 0 4px', fontSize: '1.5rem', color: '#382E28' }}>
            Holiday Sticker Tins ✦
          </h3>
          <p style={{ margin: 0, fontSize: '0.88rem', color: '#6D5E52' }}>
            Tap a sticker to place it, then drag it anywhere on your photo strip!
          </p>
        </div>

        {/* Circular red-rimmed holiday baking tins (inspired by The Gingerbread Shop!) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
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
                padding: 8,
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

        {/* Selected sticker quick size & tilt controls */}
        {selectedSticker && (
          <div
            style={{
              background: '#F6E8C3',
              borderRadius: 10,
              padding: '10px 12px',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem', fontWeight: 700 }}>
              <span>Selected: {STICKER_BY_ID.get(selectedSticker.stickerId)?.label}</span>
              <button
                type="button"
                onClick={() => {
                  setStickers((prev) => prev.filter((x) => x.id !== selectedSticker.id));
                  setSelectedId(null);
                }}
                style={{ background: 'none', border: 'none', color: '#A3283A', fontWeight: 800, minHeight: 24, padding: 0 }}
              >
                Delete
              </button>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.82rem' }}>
              <span style={{ minWidth: 46 }}>Size</span>
              <input
                type="range"
                min={0.55}
                max={1.9}
                step={0.05}
                value={selectedSticker.scale}
                onChange={(e) => updateSelected({ scale: Number(e.target.value) })}
                style={{ flex: 1, accentColor: '#A3283A' }}
              />
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.82rem' }}>
              <span style={{ minWidth: 46 }}>Tilt</span>
              <input
                type="range"
                min={-45}
                max={45}
                step={1}
                value={selectedSticker.rotation}
                onChange={(e) => updateSelected({ rotation: Number(e.target.value) })}
                style={{ flex: 1, accentColor: '#2E6A4E' }}
              />
            </label>
          </div>
        )}

        {/* Strip paper color */}
        <div>
          <div style={{ fontSize: '0.86rem', fontWeight: 700, color: '#382E28', marginBottom: 6 }}>
            Strip Paper Colour
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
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
                    padding: '7px 6px',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    minHeight: 38,
                  }}
                >
                  {p.label.split(' ')[0]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Strip caption */}
        <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.86rem', fontWeight: 700, color: '#382E28' }}>
          Strip Caption
          <input
            type="text"
            maxLength={36}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="e.g. WINTER NIGHT POST ♥"
            className="stationery-input"
            style={{ fontSize: '0.94rem' }}
          />
        </label>
      </div>
    </div>
  );
}
