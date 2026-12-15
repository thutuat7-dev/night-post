'use client';

import React, { useEffect, useState } from 'react';
import { playCozyChime, playDispenserWhir, playPaperTap } from '@/lib/photobooth/sfx';
import { renderStoryCardCanvas } from '@/lib/photobooth/renderer';

interface DispenserRevealProps {
  stripUrl: string;
  heading: string;
  subtitle: string;
  animatePrint?: boolean;
  actionLabel?: string;
  onAction?: () => void;
}

/**
 * Brushed-metal photo booth dispenser animation inspired by `maddykim-other-half`:
 * 4 mechanical ratchet pulls + darkroom develop + -2deg tilt drop into the catch tray,
 * plus full-screen lightbox & 9:16 Story Card PNG export!
 */
export function DispenserReveal({
  stripUrl,
  heading,
  subtitle,
  animatePrint = true,
  actionLabel,
  onAction,
}: DispenserRevealProps) {
  const [step, setStep] = useState(animatePrint ? 0 : 5);
  const [developed, setDeveloped] = useState(!animatePrint);
  const [lightbox, setLightbox] = useState(false);
  const [exportingStory, setExportingStory] = useState(false);

  useEffect(() => {
    if (!animatePrint) return;
    playDispenserWhir();
    const t1 = window.setTimeout(() => setStep(1), 120);
    const t2 = window.setTimeout(() => setStep(2), 680);
    const t3 = window.setTimeout(() => setStep(3), 1240);
    const t4 = window.setTimeout(() => setStep(4), 1820);
    const t5 = window.setTimeout(() => {
      setStep(5);
      playPaperTap();
      playCozyChime();
    }, 2400);
    const t6 = window.setTimeout(() => setDeveloped(true), 2650);
    return () => {
      [t1, t2, t3, t4, t5, t6].forEach((t) => window.clearTimeout(t));
    };
  }, [animatePrint]);

  const translateY =
    step === 0
      ? '-95%'
      : step === 1
        ? '-72%'
        : step === 2
          ? '-48%'
          : step === 3
            ? '-24%'
            : step === 4
              ? '-4%'
              : '6px';

  const handleDownloadRaw = () => {
    const a = document.createElement('a');
    a.href = stripUrl;
    a.download = 'night-post-photobooth-strip.png';
    a.click();
  };

  const handleDownloadStory = async () => {
    if (exportingStory) return;
    setExportingStory(true);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.crossOrigin = 'anonymous';
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Could not load strip image'));
        el.src = stripUrl;
      });
      const tmp = document.createElement('canvas');
      tmp.width = img.naturalWidth;
      tmp.height = img.naturalHeight;
      tmp.getContext('2d')!.drawImage(img, 0, 0);

      const storyCanvas = renderStoryCardCanvas(tmp, heading, subtitle);
      const a = document.createElement('a');
      a.href = storyCanvas.toDataURL('image/png');
      a.download = 'night-post-story-card.png';
      a.click();
    } finally {
      setExportingStory(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
      {/* Brushed-metal photo booth dispenser slot */}
      <div
        style={{
          width: 'min(360px, 92vw)',
          background: 'linear-gradient(180deg, #D9D5CE 0%, #B8B2A9 48%, #8F8980 100%)',
          borderRadius: 16,
          padding: '14px 20px 16px',
          border: '2px solid #5B554E',
          boxShadow: 'inset 0 2px 4px rgba(255,255,255,0.6), 0 10px 24px rgba(15,12,10,0.42)',
          position: 'relative',
          zIndex: 4,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#6D675F', boxShadow: 'inset 0 1px 2px #222' }} />
          <span className="font-mono" style={{ fontSize: '0.72rem', letterSpacing: 2, color: '#2B2622', fontWeight: 800 }}>
            ★ NIGHT POST PHOTO DISPENSER ★
          </span>
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#6D675F', boxShadow: 'inset 0 1px 2px #222' }} />
        </div>
        {/* Dark metal chute opening */}
        <div
          style={{
            height: 14,
            borderRadius: 999,
            background: '#161412',
            boxShadow: 'inset 0 4px 8px rgba(0,0,0,0.85)',
          }}
        />
      </div>

      {/* Dispensing strip viewport */}
      <div
        style={{
          marginTop: -24,
          paddingTop: 10,
          overflow: 'hidden',
          width: 'min(310px, 86vw)',
          display: 'flex',
          justifyContent: 'center',
          paddingBottom: 24,
        }}
      >
        <button
          type="button"
          onClick={() => setLightbox(true)}
          aria-label="Zoom photo strip"
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            cursor: 'zoom-in',
            transform: `translateY(${translateY}) rotate(${step >= 5 ? '-2deg' : '0deg'})`,
            transition: 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <img
            src={stripUrl}
            alt="Finished photo booth strip"
            style={{
              width: 'min(265px, 76vw)',
              display: 'block',
              borderRadius: 4,
              filter: developed
                ? 'brightness(1) contrast(1) drop-shadow(0 16px 26px rgba(14,10,8,0.45))'
                : 'brightness(1.7) contrast(0.45) drop-shadow(0 12px 18px rgba(14,10,8,0.3))',
              transition: 'filter 1.6s ease',
            }}
          />
        </button>
      </div>

      {/* Action buttons once landed */}
      {step >= 5 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
          <button type="button" className="btn-paper" onClick={handleDownloadRaw}>
            ↓ Save Strip (PNG)
          </button>
          <button
            type="button"
            className="btn-gold"
            disabled={exportingStory}
            onClick={handleDownloadStory}
          >
            {exportingStory ? 'Rendering Story…' : '✦ Save 9:16 Story Card'}
          </button>
          {actionLabel && onAction && (
            <button type="button" className="btn-crimson" onClick={onAction}>
              {actionLabel}
            </button>
          )}
        </div>
      )}

      {/* Fullscreen lightbox */}
      {lightbox && (
        <div
          onClick={() => setLightbox(false)}
          role="dialog"
          aria-label="Photo strip preview"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 120,
            background: 'rgba(18, 15, 13, 0.88)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            gap: 14,
          }}
        >
          <img
            src={stripUrl}
            alt="Full photo strip"
            style={{
              maxHeight: '82vh',
              maxWidth: '92vw',
              objectFit: 'contain',
              filter: 'drop-shadow(0 18px 40px rgba(0,0,0,0.6))',
            }}
          />
          <button type="button" className="btn-paper" onClick={() => setLightbox(false)}>
            Close Preview
          </button>
        </div>
      )}
    </div>
  );
}
