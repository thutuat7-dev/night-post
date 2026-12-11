'use client';

import React from 'react';

export type PuppyPose = 'wave' | 'sit' | 'lie' | 'sign' | 'shake' | 'celebrate';

interface PuppyMascotProps {
  pose?: PuppyPose;
  hat?: 'santa' | 'beanie';
  withBird?: boolean;
  signText?: string;
  size?: number;
  className?: string;
}

/**
 * Refined storybook illustration of the original Night Post mascot:
 * A cream-white puppy with one floppy charcoal ear, round nose, crimson scarf,
 * Santa hat or spruce wool beanie, and tiny russet bird in a pine beanie.
 * Delicate editorial ink linework (no heavy thick cartoon strokes).
 */
export function PuppyMascot({
  pose = 'wave',
  hat = 'santa',
  withBird = true,
  signText,
  size = 136,
  className = '',
}: PuppyMascotProps) {
  const isLying = pose === 'lie';
  const isWaving = pose === 'wave' || pose === 'celebrate';
  const isShaking = pose === 'shake';

  return (
    <svg
      viewBox="0 0 210 180"
      width={size}
      height={Math.round((size * 180) / 210)}
      className={`${isShaking ? 'animate-shake' : ''} ${className}`}
      role="img"
      aria-label="Night Post storybook puppy mascot with crimson scarf and little bird"
    >
      {/* Soft pastel snow shadow */}
      <ellipse cx="96" cy="166" rx="58" ry="7" fill="#3B5B82" opacity="0.16" />

      {isLying ? (
        <g>
          <path
            d="M 42 141 Q 24 128 31 114"
            fill="none"
            stroke="#3C2F28"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M 40 146 C 39 122 68 113 108 117 C 140 120 153 135 151 153 C 149 164 54 164 40 146 Z"
            fill="#FBF8F0"
            stroke="#3C2F28"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <ellipse cx="145" cy="156" rx="16" ry="7" fill="#FBF8F0" stroke="#3C2F28" strokeWidth="2" />
          <ellipse cx="126" cy="160" rx="15" ry="6.8" fill="#FBF8F0" stroke="#3C2F28" strokeWidth="2" />
          {/* Crimson knitted scarf */}
          <path
            d="M 99 115 Q 124 128 144 114 L 145 127 Q 124 140 97 127 Z"
            fill="#A6252B"
            stroke="#3C2F28"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M 105 126 L 88 148 L 99 153 L 116 130 Z"
            fill="#A6252B"
            stroke="#3C2F28"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <g transform="translate(88, 66) rotate(4)">{renderHead(hat, pose)}</g>
        </g>
      ) : (
        <g>
          <path
            d="M 56 142 Q 38 134 42 120"
            fill="none"
            stroke="#3C2F28"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M 60 160 C 56 123 71 101 96 102 C 121 103 132 123 128 160 Z"
            fill="#FBF8F0"
            stroke="#3C2F28"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <ellipse cx="77" cy="162" rx="14" ry="6.8" fill="#FBF8F0" stroke="#3C2F28" strokeWidth="2" />
          <ellipse cx="113" cy="162" rx="14" ry="6.8" fill="#FBF8F0" stroke="#3C2F28" strokeWidth="2" />

          {isWaving ? (
            <path
              d="M 63 118 Q 39 104 37 83 C 36 74 47 73 50 82 Q 53 96 68 108"
              fill="#FBF8F0"
              stroke="#3C2F28"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <path
              d="M 66 122 Q 55 135 60 147"
              fill="none"
              stroke="#3C2F28"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
          )}

          {pose === 'celebrate' ? (
            <path
              d="M 124 118 Q 149 102 151 81 C 152 72 141 71 138 80 Q 135 94 120 108"
              fill="#FBF8F0"
              stroke="#3C2F28"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : pose === 'sign' ? (
            <g>
              <line x1="152" y1="74" x2="152" y2="152" stroke="#8A5A3B" strokeWidth="4" strokeLinecap="round" />
              <rect
                x="112"
                y="32"
                width="92"
                height="44"
                rx="6"
                fill="#F6F1E4"
                stroke="#C89B45"
                strokeWidth="2"
              />
              <text
                x="158"
                y="58"
                textAnchor="middle"
                fontSize="11.5"
                fill="#8E1F24"
                fontFamily="var(--font-mono), monospace"
                fontWeight="700"
              >
                {signText || 'Keep writing'}
              </text>
              <path
                d="M 124 121 Q 139 123 151 118"
                fill="none"
                stroke="#3C2F28"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx="151" cy="118" r="6" fill="#FBF8F0" stroke="#3C2F28" strokeWidth="1.9" />
            </g>
          ) : (
            <path
              d="M 122 122 Q 132 135 127 147"
              fill="none"
              stroke="#3C2F28"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
          )}

          {/* Crimson knitted scarf */}
          <path
            d="M 66 104 Q 95 117 124 103 C 127 112 125 120 119 122 Q 95 131 70 121 C 65 119 64 111 66 104 Z"
            fill="#A6252B"
            stroke="#3C2F28"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M 105 119 L 115 145 L 100 148 L 93 123 Z"
            fill="#A6252B"
            stroke="#3C2F28"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <line x1="99" y1="138" x2="111" y2="136" stroke="#E8CA82" strokeWidth="2" strokeLinecap="round" />

          <g transform="translate(56, 36)">{renderHead(hat, pose)}</g>
        </g>
      )}

      {/* Companion tiny russet bird in pine beanie */}
      {withBird && (
        <g transform={isLying ? 'translate(54, 96)' : 'translate(164, 145)'}>
          <ellipse cx="0" cy="4" rx="15" ry="11.5" fill="#C97343" stroke="#3C2F28" strokeWidth="1.8" />
          <path d="M 3 2 Q 11 4 9 10 Q 3 10 1 6" fill="#B25E32" />
          <path d="M -10 -4 Q 0 -17 10 -4 Z" fill="#1F5143" stroke="#3C2F28" strokeWidth="1.7" />
          <circle cx="0" cy="-14" r="3.4" fill="#E8CA82" stroke="#3C2F28" strokeWidth="1.4" />
          <polygon points="-14,3 -22,6 -14,9" fill="#E8CA82" stroke="#3C2F28" strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="-6.5" cy="2" r="2" fill="#2A211C" />
          <line x1="-4" y1="15" x2="-4" y2="20" stroke="#3C2F28" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="4" y1="15" x2="4" y2="20" stroke="#3C2F28" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

function renderHead(hat: 'santa' | 'beanie', pose: PuppyPose) {
  return (
    <g>
      <path
        d="M 5 36 C 3 9 27 -3 52 3 C 77 9 86 27 82 48 C 77 67 53 74 28 70 C 11 66 5 52 5 36 Z"
        fill="#FBF8F0"
        stroke="#3C2F28"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      {/* Soft warm blush */}
      <ellipse cx="26" cy="48" rx="6" ry="3.5" fill="#E7B8B1" opacity="0.65" />
      <ellipse cx="70" cy="47" rx="5.5" ry="3.2" fill="#E7B8B1" opacity="0.65" />

      {/* One floppy charcoal ear */}
      <path
        d="M 11 18 C -7 25 -12 48 -5 60 C 1 68 13 64 15 50 C 17 39 16 26 11 18 Z"
        fill="#2E2623"
        stroke="#2E2623"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />

      {hat === 'santa' ? (
        <g>
          <path
            d="M 12 12 C 23 -17 61 -22 83 -3 C 72 5 70 12 69 16 Z"
            fill="#A6252B"
            stroke="#3C2F28"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <ellipse cx="42" cy="13" rx="33" ry="8.5" fill="#FBF8F0" stroke="#3C2F28" strokeWidth="1.9" />
          <circle cx="86" cy="-1" r="9" fill="#FBF8F0" stroke="#3C2F28" strokeWidth="1.8" />
        </g>
      ) : (
        <g>
          <path
            d="M 13 13 C 17 -13 67 -13 71 13 Z"
            fill="#1F5143"
            stroke="#3C2F28"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect x="11" y="9" width="62" height="10" rx="5" fill="#E8CA82" stroke="#3C2F28" strokeWidth="1.8" />
          <circle cx="42" cy="-10" r="7.5" fill="#FBF8F0" stroke="#3C2F28" strokeWidth="1.7" />
        </g>
      )}

      {pose === 'lie' ? (
        <>
          <path d="M 30 36 Q 35 40 40 36" fill="none" stroke="#2A211C" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M 56 35 Q 61 39 66 35" fill="none" stroke="#2A211C" strokeWidth="2.1" strokeLinecap="round" />
        </>
      ) : pose === 'shake' ? (
        <>
          <path d="M 32 33 L 38 39 M 38 33 L 32 39" stroke="#2A211C" strokeWidth="2" strokeLinecap="round" />
          <path d="M 58 32 L 64 38 M 64 32 L 58 38" stroke="#2A211C" strokeWidth="2" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="35" cy="35" r="3" fill="#2A211C" />
          <circle cx="61" cy="34" r="3" fill="#2A211C" />
        </>
      )}

      <ellipse cx="52" cy="45" rx="6.5" ry="5.2" fill="#2A211C" />
      <path
        d={pose === 'shake' ? 'M 44 56 Q 51 53 58 56' : 'M 43 54 Q 51 60 59 54'}
        fill="none"
        stroke="#2A211C"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </g>
  );
}
