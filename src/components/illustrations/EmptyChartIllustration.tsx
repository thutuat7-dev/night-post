'use client';

import React from 'react';
import type { PromptKind } from '@/lib/types';

/**
 * Refined vintage editorial empty chart / diagram / map illustrations
 * drawn on speckled cream cotton paper so the writer imagines the IELTS data.
 */
export function EmptyChartIllustration({ kind }: { kind: PromptKind }) {
  if (kind === 'letter') return null;

  return (
    <div
      style={{
        background: '#F6F1E4',
        border: '1px dashed rgba(139, 123, 109, 0.55)',
        borderRadius: 10,
        padding: '12px 14px',
        margin: '12px 0',
      }}
    >
      {kind === 'pie' && (
        <svg viewBox="0 0 320 150" width="100%" role="img" aria-label="Empty 24-hour pie chart">
          <circle cx="100" cy="76" r="56" fill="#FBF8F0" stroke="#3C2F28" strokeWidth="1.6" />
          <line x1="100" y1="76" x2="100" y2="20" stroke="#3C2F28" strokeWidth="1.3" />
          <line x1="100" y1="76" x2="154" y2="60" stroke="#3C2F28" strokeWidth="1.3" />
          <line x1="100" y1="76" x2="130" y2="124" stroke="#3C2F28" strokeWidth="1.3" />
          <line x1="100" y1="76" x2="54" y2="108" stroke="#3C2F28" strokeWidth="1.3" />
          <line x1="100" y1="76" x2="50" y2="48" stroke="#3C2F28" strokeWidth="1.2" strokeDasharray="3 3" />
          <text x="118" y="54" fontSize="11" fill="#8B7B6D" fontFamily="var(--font-mono)">?%</text>
          <text x="122" y="95" fontSize="11" fill="#8B7B6D" fontFamily="var(--font-mono)">?%</text>
          <text x="72" y="110" fontSize="11" fill="#8B7B6D" fontFamily="var(--font-mono)">?%</text>
          <text x="64" y="64" fontSize="11" fill="#8B7B6D" fontFamily="var(--font-mono)">?%</text>
          <text x="186" y="34" fontSize="12" fill="#2A211C" fontFamily="var(--font-display)">My 24 Hours</text>
          {[48, 70, 92, 114].map((y, idx) => (
            <g key={y}>
              <rect
                x="186"
                y={y}
                width="13"
                height="13"
                rx="2"
                fill={['#C89B45', '#982127', '#1F5143', '#3E6594'][idx]}
                opacity="0.45"
              />
              <line x1="208" y1={y + 9} x2="296" y2={y + 9} stroke="#8B7B6D" strokeWidth="1.2" strokeDasharray="3 4" />
            </g>
          ))}
        </svg>
      )}

      {kind === 'process' && (
        <svg viewBox="0 0 320 136" width="100%" role="img" aria-label="Empty process diagram">
          {[
            { x: 14, y: 22, label: 'Step 01' },
            { x: 118, y: 22, label: 'Step 02' },
            { x: 222, y: 22, label: 'Step 03' },
            { x: 66, y: 84, label: 'Step 04' },
            { x: 176, y: 84, label: 'Secret Tip ✦' },
          ].map((b, i) => (
            <g key={i}>
              <rect
                x={b.x}
                y={b.y}
                width="84"
                height="38"
                rx="6"
                fill={i === 4 ? '#EFE3C2' : '#FBF8F0'}
                stroke={i === 4 ? '#C89B45' : '#3C2F28'}
                strokeWidth="1.4"
              />
              <text x={b.x + 42} y={b.y + 23} textAnchor="middle" fontSize="11" fill="#2A211C" fontFamily="var(--font-mono)">
                {b.label}
              </text>
            </g>
          ))}
          <path d="M 98 41 L 114 41" stroke="#3C2F28" strokeWidth="1.4" />
          <path d="M 202 41 L 218 41" stroke="#3C2F28" strokeWidth="1.4" />
          <path d="M 264 60 Q 264 74 108 74 L 108 82" fill="none" stroke="#8B7B6D" strokeWidth="1.3" strokeDasharray="3 3" />
          <path d="M 150 103 L 172 103" stroke="#3C2F28" strokeWidth="1.4" />
        </svg>
      )}

      {kind === 'line' && (
        <svg viewBox="0 0 320 150" width="100%" role="img" aria-label="Empty weekly energy line graph">
          <line x1="42" y1="20" x2="42" y2="120" stroke="#3C2F28" strokeWidth="1.5" />
          <line x1="42" y1="120" x2="300" y2="120" stroke="#3C2F28" strokeWidth="1.5" />
          <text x="10" y="26" fontSize="10" fill="#6D5E52" fontFamily="var(--font-mono)">100%</text>
          <text x="16" y="73" fontSize="10" fill="#6D5E52" fontFamily="var(--font-mono)">50%</text>
          <text x="22" y="120" fontSize="10" fill="#6D5E52" fontFamily="var(--font-mono)">0%</text>
          {[32, 62, 92].map((y) => (
            <line key={y} x1="44" y1={y} x2="296" y2={y} stroke="#8B7B6D" strokeWidth="0.9" strokeDasharray="3 5" opacity="0.45" />
          ))}
          <path
            d="M 58 84 Q 100 48 140 70 T 220 46 T 282 76"
            fill="none"
            stroke="#982127"
            strokeWidth="1.6"
            strokeDasharray="5 5"
            opacity="0.5"
          />
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, idx) => (
            <text key={d} x={58 + idx * 38} y="138" textAnchor="middle" fontSize="10.5" fill="#2A211C" fontFamily="var(--font-mono)">
              {d}
            </text>
          ))}
        </svg>
      )}

      {kind === 'maps' && (
        <svg viewBox="0 0 320 144" width="100%" role="img" aria-label="Two empty map frames: 10 years ago and now">
          <text x="82" y="16" textAnchor="middle" fontSize="11" fill="#2A211C" fontFamily="var(--font-mono)">10 YEARS AGO</text>
          <rect x="16" y="24" width="132" height="104" rx="6" fill="#FBF8F0" stroke="#3C2F28" strokeWidth="1.4" />
          <line x1="16" y1="76" x2="148" y2="76" stroke="#8B7B6D" strokeWidth="1" strokeDasharray="4 4" opacity="0.45" />
          <line x1="82" y1="24" x2="82" y2="128" stroke="#8B7B6D" strokeWidth="1" strokeDasharray="4 4" opacity="0.45" />
          <text x="134" y="40" fontSize="9.5" fill="#6D5E52" fontFamily="var(--font-mono)">N↑</text>

          <text x="160" y="82" textAnchor="middle" fontSize="14" fill="#8E1F24">→</text>

          <text x="238" y="16" textAnchor="middle" fontSize="11" fill="#2A211C" fontFamily="var(--font-mono)">NOW</text>
          <rect x="172" y="24" width="132" height="104" rx="6" fill="#FBF8F0" stroke="#3C2F28" strokeWidth="1.4" />
          <line x1="172" y1="76" x2="304" y2="76" stroke="#8B7B6D" strokeWidth="1" strokeDasharray="4 4" opacity="0.45" />
          <line x1="238" y1="24" x2="238" y2="128" stroke="#8B7B6D" strokeWidth="1" strokeDasharray="4 4" opacity="0.45" />
          <text x="290" y="40" fontSize="9.5" fill="#6D5E52" fontFamily="var(--font-mono)">N↑</text>
        </svg>
      )}
    </div>
  );
}
