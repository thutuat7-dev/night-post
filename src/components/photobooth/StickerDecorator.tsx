'use client';

import React from 'react';
import { PAPER_PALETTES } from '@/lib/photobooth/renderer';
import { STICKER_BY_ID, stickerToDataUrl } from '@/lib/photobooth/stickers';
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
 * Clean `other half`-style strip finisher for Day 14 Together Photo Booth:
 * - Torn-edge 4-frame strip preview with Frame 1 red paper heart across the seam
 * - Strip paper colour picker & handwritten caption (no cluttered sticker tins)
 */
export function StickerDecorator({
  mode,
  leftFrames,
  rightFrames,
  paperStyle,
  setPaperStyle,
  caption,
  setCaption,
  dateLabel,
}: StickerDecoratorProps) {
  const palette = PAPER_PALETTES[paperStyle];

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
      {/* Left: Torn-edge 4-frame photo strip preview */}
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <div
          style={{
            position: 'relative',
            width: 'min(296px, 86vw)',
            background: palette.bg,
            padding: '16px 14px 18px',
            borderRadius: 4,
            boxShadow: '0 16px 36px rgba(15, 12, 10, 0.42)',
            userSelect: 'none',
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
        </div>
      </div>

      {/* Right: Clean Frame Paper + Caption Controls */}
      <div className="cotton-paper" style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div>
          <div className="font-mono" style={{ fontSize: '0.74rem', color: '#A3283A', letterSpacing: 1.4, fontWeight: 700 }}>
            FINISH YOUR STRIP
          </div>
          <h3 className="font-display" style={{ margin: '2px 0 4px', fontSize: '1.5rem', color: '#382E28' }}>
            Paper &amp; Inscription ♥
          </h3>
          <p style={{ margin: 0, fontSize: '0.88rem', color: '#6D5E52' }}>
            Pick your strip paper colour and write a short title before printing!
          </p>
        </div>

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
