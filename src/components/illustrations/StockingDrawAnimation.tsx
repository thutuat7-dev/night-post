'use client';

import React, { useEffect, useState } from 'react';
import { PuppyMascot } from './PuppyMascot';

interface StockingDrawAnimationProps {
  dayIndex: number;
  onComplete: () => void;
}

/**
 * Refined ~1.5s skippable Phase 1 stocking draw scene:
 * Puppy reaches into a striped Christmas stocking by the warm hearth,
 * pulls out today's cream Task 1 card, and flips it open.
 */
export function StockingDrawAnimation({
  dayIndex,
  onComplete,
}: StockingDrawAnimationProps) {
  const [stage, setStage] = useState<'reach' | 'pull' | 'flip'>('reach');

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onComplete();
      return;
    }
    const t1 = window.setTimeout(() => setStage('pull'), 450);
    const t2 = window.setTimeout(() => setStage('flip'), 1000);
    const t3 = window.setTimeout(() => onComplete(), 1650);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [onComplete]);

  return (
    <div
      className="velvet-envelope"
      style={{ maxWidth: 680, margin: '24px auto', textAlign: 'center' }}
    >
      <div className="cotton-paper" style={{ padding: '24px 28px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <span className="font-mono" style={{ fontSize: '0.8rem', color: '#8E1F24', letterSpacing: 1.4 }}>
            DAY {String(dayIndex).padStart(2, '0')} · DRAWING FROM THE STOCKING
          </span>
          <button
            type="button"
            className="btn-paper"
            onClick={onComplete}
            aria-label="Skip stocking draw animation"
          >
            Skip →
          </button>
        </div>

        <div style={{ position: 'relative', height: 230, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg viewBox="0 0 380 210" width="100%" height="210" role="img" aria-label="Puppy drawing today's card from a Christmas stocking">
            <rect x="44" y="28" width="292" height="170" rx="8" fill="#8E1F24" opacity="0.14" stroke="#8E1F24" strokeWidth="1.2" />
            <rect x="30" y="18" width="320" height="18" rx="4" fill="#774D32" />
            <path d="M 110 198 L 110 124 Q 190 92 270 124 L 270 198 Z" fill="#2A211C" />
            <path d="M 148 196 Q 190 132 232 196 Z" fill="#E8CA82" opacity="0.86" />
            <path d="M 166 196 Q 190 156 214 196 Z" fill="#C94B3E" opacity="0.82" />

            <g transform="translate(216, 36)">
              <g
                style={{
                  transition: 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
                  transform:
                    stage === 'reach'
                      ? 'translate(0px, 8px) rotate(-5deg) scale(0.88)'
                      : stage === 'pull'
                        ? 'translate(0px, -28px) rotate(3deg) scale(1.06)'
                        : 'translate(-22px, -20px) rotate(0deg) scale(1.16)',
                }}
              >
                <rect
                  x="8"
                  y="-6"
                  width="64"
                  height="46"
                  rx="4"
                  fill={stage === 'flip' ? '#FBF8F0' : '#E8CA82'}
                  stroke="#8E1F24"
                  strokeWidth="1.5"
                />
                <text
                  x="40"
                  y="21"
                  textAnchor="middle"
                  fontSize="11"
                  fill="#2A211C"
                  fontFamily="var(--font-mono), monospace"
                >
                  {stage === 'flip' ? `DAY ${String(dayIndex).padStart(2, '0')}` : 'TASK 1'}
                </text>
              </g>

              <path
                d="M 14 20 L 58 20 L 58 76 C 58 94 78 96 76 112 C 74 126 52 126 36 118 C 18 110 14 96 14 78 Z"
                fill="#982127"
                stroke="#3C2F28"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <line x1="16" y1="45" x2="56" y2="45" stroke="#1C4B3F" strokeWidth="6" />
              <line x1="16" y1="68" x2="56" y2="68" stroke="#E8CA82" strokeWidth="5" />
              <rect x="8" y="8" width="56" height="17" rx="5" fill="#FBF8F0" stroke="#3C2F28" strokeWidth="1.6" />
            </g>
          </svg>

          <div
            style={{
              position: 'absolute',
              left: 56,
              bottom: 6,
              transition: 'transform 0.35s ease',
              transform: stage === 'reach' ? 'translateX(16px)' : 'translateX(0px)',
            }}
          >
            <PuppyMascot pose="wave" hat="santa" withBird={false} size={122} />
          </div>
        </div>

        <p style={{ margin: '10px 0 0', fontSize: '1.05rem', color: '#5E5046', fontStyle: 'italic' }}>
          {stage === 'reach'
            ? 'Reaching into the wool stocking…'
            : stage === 'pull'
              ? 'Pulling out today’s IELTS prompt card…'
              : `Revealing Day ${dayIndex}!`}
        </p>
      </div>
    </div>
  );
}
