'use client';

import React, { useState } from 'react';
import {
  ORNAMENT_HEIGHT,
  ORNAMENT_WIDTH,
  TREE_SPOTS,
  TREE_VIEWBOX_HEIGHT,
  TREE_VIEWBOX_WIDTH,
} from '@/lib/treeSpots';
import type { TreeOrnament } from '@/lib/types';

interface LivingRoomTreeProps {
  ornaments: TreeOrnament[];
  totalSealedCount: number;
  highlightLetterId?: string | null;
  onOpenReadableLetter?: (letterId: string) => void;
}

/**
 * Widescreen Desktop Shared Tree & Gift-Tag Inspector Gallery (Refs 1, 2, 3, 4):
 * - Left: Atmospheric gouache living room (starry snow window, plaid drapes, warm hearth,
 *   lush pine tree with brightening 8-point star, 28 non-overlapping striped gift-tag ornaments)
 * - Right: Luxury vintage striped gift-tag inspector card showing enlarged scalloped stamp,
 *   "Day N · From <name>", status, and direct link to read letter & Examiner's Report!
 */
export function LivingRoomTree({
  ornaments,
  totalSealedCount,
  highlightLetterId,
  onOpenReadableLetter,
}: LivingRoomTreeProps) {
  const [selected, setSelected] = useState<TreeOrnament | null>(
    () => ornaments.find((o) => o.letterId === highlightLetterId) || ornaments[ornaments.length - 1] || null
  );

  const starBrightness = Math.min(1, totalSealedCount / 28);
  const ornamentBySpot = new Map(ornaments.map((o) => [o.spotIndex, o]));
  const activeOrn = selected || ornaments[0] || null;

  return (
    <div className="spread-tree">
      {/* Left Wide Living Room & Tree Print */}
      <div
        className="cotton-paper"
        style={{
          padding: 16,
          background: '#F6F1E4',
        }}
      >
        <div
          style={{
            borderRadius: 10,
            overflow: 'hidden',
            border: '1px solid rgba(42, 33, 28, 0.2)',
            background: '#223A5C',
          }}
        >
          <svg
            viewBox={`0 0 ${TREE_VIEWBOX_WIDTH} ${TREE_VIEWBOX_HEIGHT}`}
            width="100%"
            style={{ display: 'block', maxHeight: 650 }}
            role="img"
            aria-label={`Shared Christmas tree with ${totalSealedCount} of 28 stamp ornaments`}
          >
            <defs>
              <pattern id="plaid-drapes" width="12" height="12" patternUnits="userSpaceOnUse">
                <rect width="12" height="12" fill="#8E1F24" />
                <line x1="0" y1="4" x2="12" y2="4" stroke="#1C4B3F" strokeWidth="2.4" opacity="0.7" />
                <line x1="4" y1="0" x2="4" y2="12" stroke="#1C4B3F" strokeWidth="2.4" opacity="0.7" />
                <line x1="0" y1="9" x2="12" y2="9" stroke="#E8CA82" strokeWidth="0.9" opacity="0.65" />
                <line x1="9" y1="0" x2="9" y2="12" stroke="#E8CA82" strokeWidth="0.9" opacity="0.65" />
              </pattern>
              <radialGradient id="star-halo" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#E8CA82" stopOpacity={0.28 + starBrightness * 0.72} />
                <stop offset="100%" stopColor="#E8CA82" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="room-wall" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2A4468" />
                <stop offset="100%" stopColor="#1D314F" />
              </linearGradient>
            </defs>

            {/* Warm dusk living room wall */}
            <rect x="0" y="0" width="360" height="414" fill="url(#room-wall)" />
            {[30, 66, 102, 138, 174, 210, 246, 282, 318].map((x) => (
              <line key={x} x1={x} y1="0" x2={x} y2="414" stroke="#F6F1E4" strokeWidth="0.7" opacity="0.06" />
            ))}

            {/* Warm oak floor */}
            <rect x="0" y="412" width="360" height="58" fill="#774D32" />
            <line x1="0" y1="412" x2="360" y2="412" stroke="#E8CA82" strokeWidth="1.2" opacity="0.35" />

            {/* Left window with starry snow & neighbors' lit cottages */}
            <g>
              <rect x="14" y="34" width="90" height="118" rx="4" fill="#2A4D79" stroke="#F6F1E4" strokeWidth="2.5" />
              <rect x="23" y="114" width="26" height="28" fill="#466168" />
              <polygon points="36,99 20,114 52,114" fill="#F6F1E4" />
              <rect x="32" y="122" width="8" height="9" fill="#E8CA82" />
              <rect x="62" y="120" width="30" height="22" fill="#6F4C3A" />
              <polygon points="77,106 59,120 95,120" fill="#F6F1E4" />
              <rect x="72" y="128" width="9" height="7" fill="#E8CA82" />
              {[[28, 52], [44, 68], [76, 56], [88, 82], [56, 90], [34, 86]].map(([sx, sy], i) => (
                <circle key={i} cx={sx} cy={sy} r="1.8" fill="#FBF8F0" opacity="0.82" />
              ))}
              <line x1="59" y1="34" x2="59" y2="152" stroke="#F6F1E4" strokeWidth="2" />
              <line x1="14" y1="92" x2="104" y2="92" stroke="#F6F1E4" strokeWidth="2" />
              <path d="M 10 30 L 32 30 Q 26 96 14 156 L 10 156 Z" fill="url(#plaid-drapes)" />
              <path d="M 108 30 L 86 30 Q 92 96 104 156 L 108 156 Z" fill="url(#plaid-drapes)" />
              <line x1="6" y1="30" x2="112" y2="30" stroke="#C89B45" strokeWidth="3.5" strokeLinecap="round" />
            </g>

            {/* Right brick fireplace hearth */}
            <g transform="translate(264, 236)">
              <rect x="0" y="14" width="88" height="162" rx="3" fill="#8E1F24" />
              <rect x="-6" y="6" width="100" height="12" rx="3" fill="#6D442B" />
              <path d="M 18 176 L 18 112 Q 46 88 74 112 L 74 176 Z" fill="#231915" />
              <path d="M 28 174 Q 46 116 64 174 Z" fill="#E8CA82" opacity="0.88" />
              <path d="M 36 174 Q 46 136 56 174 Z" fill="#D96452" />
            </g>

            {/* Tree trunk & lush layered evergreen */}
            <rect x="165" y="404" width="30" height="32" rx="3" fill="#5A3923" />
            <polygon points="180,68 42,418 318,418" fill="#1F5143" />
            <polygon points="180,68 96,245 264,245" fill="#245C4C" opacity="0.65" />
            <path d="M 122 174 Q 180 190 238 174" fill="none" stroke="#153B30" strokeWidth="3" strokeLinecap="round" />
            <path d="M 92 260 Q 180 280 268 260" fill="none" stroke="#153B30" strokeWidth="3" strokeLinecap="round" />
            <path d="M 64 344 Q 180 368 296 344" fill="none" stroke="#153B30" strokeWidth="3" strokeLinecap="round" />

            {/* Painted gifts under tree (Ref 5 palette) */}
            <g>
              <rect x="66" y="418" width="44" height="30" rx="2" fill="#982127" />
              <line x1="88" y1="418" x2="88" y2="448" stroke="#E8CA82" strokeWidth="3.5" />
              <rect x="116" y="426" width="36" height="22" rx="2" fill="#E8CA82" />
              <line x1="134" y1="426" x2="134" y2="448" stroke="#1C4B3F" strokeWidth="3.2" />
              <rect x="212" y="422" width="42" height="26" rx="2" fill="#F6F1E4" />
              <line x1="233" y1="422" x2="233" y2="448" stroke="#982127" strokeWidth="3.5" />
              <rect x="260" y="428" width="32" height="20" rx="2" fill="#1C4B3F" />
              <line x1="276" y1="428" x2="276" y2="448" stroke="#E8CA82" strokeWidth="3" />
            </g>

            {/* Brightening 8-point starburst at tree apex (Refs 3 & 4) */}
            <g>
              <circle cx="180" cy="48" r={22 + starBrightness * 28} fill="url(#star-halo)" />
              <path
                d="M 180 22 L 184 40 L 198 30 L 188 44 L 206 48 L 188 52 L 198 66 L 184 56 L 180 74 L 176 56 L 162 66 L 172 52 L 154 48 L 172 44 L 162 30 L 176 40 Z"
                fill={totalSealedCount === 0 ? '#9D885D' : '#E8CA82'}
                opacity={0.45 + starBrightness * 0.55}
              />
            </g>

            {/* 28 fixed non-overlapping gift-tag ornaments */}
            {TREE_SPOTS.map((spot) => {
              const orn = ornamentBySpot.get(spot.index);
              if (!orn) {
                return (
                  <circle
                    key={spot.index}
                    cx={spot.x}
                    cy={spot.y}
                    r="2.6"
                    fill="#E8CA82"
                    opacity="0.3"
                  />
                );
              }

              const isFocused = activeOrn?.letterId === orn.letterId;
              const isNew = highlightLetterId === orn.letterId;
              const ribbonColor = orn.stringColor === 'brick_red' ? '#C4383E' : '#85C9A8';
              const halfW = ORNAMENT_WIDTH / 2;
              const halfH = ORNAMENT_HEIGHT / 2;

              return (
                <g
                  key={orn.letterId}
                  transform={`translate(${spot.x}, ${spot.y})`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelected(orn)}
                  role="button"
                  tabIndex={0}
                  aria-label={`Day ${orn.dayIndex} stamp from ${orn.authorName}, ${orn.statusLabel}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelected(orn);
                    }
                  }}
                >
                  <g className={isNew ? 'animate-fly-in' : 'animate-sway'}>
                    <line
                      x1="0"
                      y1={-halfH - 7}
                      x2="0"
                      y2={-halfH + 4}
                      stroke={ribbonColor}
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                    <rect
                      x={-halfW}
                      y={-halfH}
                      width={ORNAMENT_WIDTH}
                      height={ORNAMENT_HEIGHT}
                      rx="3"
                      fill="#FBF8F0"
                      stroke={isFocused ? '#E8CA82' : '#3C2F28'}
                      strokeWidth={isFocused ? '2.4' : '1.2'}
                      transform={`rotate(${spot.tilt})`}
                    />
                    <circle cx="0" cy={-halfH + 4} r="2" fill="#1F5143" />
                    {orn.thumbUrl ? (
                      <image
                        href={orn.thumbUrl}
                        x={-halfW + 2.5}
                        y={-halfH + 7}
                        width={ORNAMENT_WIDTH - 5}
                        height={ORNAMENT_HEIGHT - 10}
                        preserveAspectRatio="xMidYMid meet"
                        transform={`rotate(${spot.tilt})`}
                      />
                    ) : (
                      <text x="0" y="5" textAnchor="middle" fontSize="9" fill="#2A211C">
                        {orn.dayIndex}
                      </text>
                    )}
                  </g>
                </g>
              );
            })}
          </svg>
        </div>

        <div
          className="font-mono"
          style={{
            marginTop: 12,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '0.82rem',
            color: '#5E5046',
          }}
        >
          <span>✦ Star Glow: {totalSealedCount} / 28 Stamps Hung</span>
          <span>Click any gift tag on the tree to inspect</span>
        </div>
      </div>

      {/* Right Side Luxury Striped Gift-Tag Inspector (Inspired by Ref 1!) */}
      <aside aria-label="Selected ornament detail">
        {activeOrn ? (
          <div
            style={{
              padding: 14,
              borderRadius: 18,
              background:
                activeOrn.stringColor === 'brick_red'
                  ? 'repeating-linear-gradient(90deg, #B52A2F 0px, #B52A2F 11px, #FBF8F0 11px, #FBF8F0 22px)'
                  : 'repeating-linear-gradient(90deg, #4B6E54 0px, #4B6E54 11px, #FBF8F0 11px, #FBF8F0 22px)',
              boxShadow: 'var(--shadow-soft)',
              border: '1px solid rgba(42,33,28,0.18)',
            }}
          >
            {/* Punched gift-tag string hole at top center (Ref 1) */}
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
              <span
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: '50%',
                  background: '#1A2E4C',
                  border: '2px solid #FBF8F0',
                  boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.45)',
                }}
              />
            </div>

            {/* Scalloped inner cream gift-tag card */}
            <div
              className="cotton-paper"
              style={{
                padding: '20px 18px',
                borderRadius: 14,
                textAlign: 'center',
                border: '1.5px solid rgba(139, 123, 109, 0.45)',
              }}
            >
              <div
                className="font-mono"
                style={{ fontSize: '0.76rem', color: '#8E1F24', letterSpacing: 1.5 }}
              >
                NIGHT POST ORNAMENT · DAY {String(activeOrn.dayIndex).padStart(2, '0')}
              </div>

              <div className="gold-divider">✦</div>

              {activeOrn.stampUrl && (
                <img
                  src={activeOrn.stampUrl}
                  alt={`Day ${activeOrn.dayIndex} stamp drawn by ${activeOrn.authorName}`}
                  style={{
                    width: '100%',
                    maxWidth: 230,
                    margin: '8px auto 14px',
                    display: 'block',
                    filter: 'drop-shadow(0 8px 16px rgba(30,20,14,0.22))',
                  }}
                />
              )}

              {/* Classic "From:" / "Status:" gift tag lines (Ref 1) */}
              <div
                style={{
                  textAlign: 'left',
                  fontSize: '0.92rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  marginTop: 10,
                }}
              >
                <div style={{ borderBottom: '1px solid rgba(134, 149, 117, 0.5)', paddingBottom: 4 }}>
                  <span style={{ color: '#6D5E52' }}>From: </span>
                  <strong>{activeOrn.authorName}</strong>
                </div>
                <div style={{ borderBottom: '1px solid rgba(134, 149, 117, 0.5)', paddingBottom: 4 }}>
                  <span style={{ color: '#6D5E52' }}>Status: </span>
                  <span>{activeOrn.statusLabel}</span>
                </div>
              </div>

              {activeOrn.canRead && onOpenReadableLetter && (
                <button
                  type="button"
                  className="btn-pine"
                  onClick={() => onOpenReadableLetter(activeOrn.letterId)}
                  aria-label={`Read Day ${activeOrn.dayIndex} letter and report`}
                  style={{ width: '100%', marginTop: 16 }}
                >
                  Read Letter &amp; Report →
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="cotton-paper" style={{ padding: 28, textAlign: 'center' }}>
            <div style={{ fontSize: '1.6rem', color: '#C89B45', marginBottom: 8 }}>✦</div>
            <h3 style={{ margin: '0 0 8px', fontSize: '1.25rem' }}>The Tree Awaits Its First Stamp</h3>
            <p style={{ margin: 0, color: '#5E5046', fontSize: '0.94rem', lineHeight: 1.6 }}>
              Every sealed letter turns into a hand-drawn crayon postage stamp hung on a striped gift tag.
            </p>
          </div>
        )}
      </aside>
    </div>
  );
}
