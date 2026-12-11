'use client';

import React from 'react';

interface FireplaceFinaleProps {
  meName: string;
  partnerName: string;
}

/**
 * Wide editorial finale scene shown when all letters on both sides are opened.
 */
export function FireplaceFinale({ meName, partnerName }: FireplaceFinaleProps) {
  return (
    <div className="velvet-envelope" style={{ marginBottom: 20 }}>
      <div className="cotton-paper" style={{ padding: '24px 28px', textAlign: 'center' }}>
        <div className="font-mono" style={{ fontSize: '0.78rem', color: '#8E1F24', letterSpacing: 2 }}>
          ALL LETTERS OPENED · MERRY CHRISTMAS 2026
        </div>
        <h2 style={{ margin: '6px 0 12px', fontSize: '1.8rem', color: '#1C4B3F' }}>
          {meName} &amp; {partnerName}’s Night Post Keepsake
        </h2>

        <svg
          viewBox="0 0 640 210"
          width="100%"
          style={{ maxWidth: 620, borderRadius: 10, display: 'block', margin: '0 auto 12px' }}
          role="img"
          aria-label="Two penfriends by a warm fireplace beside a glowing Christmas tree"
        >
          <rect x="0" y="0" width="640" height="210" rx="10" fill="#243C60" />
          <rect x="0" y="162" width="640" height="48" fill="#774D32" />
          <ellipse cx="320" cy="186" rx="190" ry="16" fill="#8E1F24" opacity="0.85" />

          {/* Glowing pine tree on left */}
          <polygon points="118,26 56,162 180,162" fill="#1F5143" />
          <path
            d="M 118 8 L 121 20 L 131 14 L 124 24 L 136 27 L 124 30 L 131 40 L 121 34 L 118 46 L 115 34 L 105 40 L 112 30 L 100 27 L 112 24 L 105 14 L 115 20 Z"
            fill="#E8CA82"
          />
          {[[118, 66, '#E8CA82'], [96, 98, '#D96452'], [138, 102, '#FBF8F0'], [84, 134, '#E8CA82'], [118, 130, '#D96452'], [152, 136, '#E8CA82']].map(
            ([cx, cy, fill], i) => (
              <circle key={i} cx={Number(cx)} cy={Number(cy)} r="5" fill={String(fill)} />
            )
          )}

          {/* Warm fireplace on right */}
          <rect x="448" y="48" width="144" height="114" rx="4" fill="#8E1F24" />
          <rect x="438" y="38" width="164" height="14" rx="3" fill="#6D442B" />
          <path d="M 480 162 L 480 100 Q 520 74 560 100 L 560 162 Z" fill="#231915" />
          <path d="M 494 160 Q 520 102 546 160 Z" fill="#E8CA82" opacity="0.9" />
          <path d="M 506 160 Q 520 124 534 160 Z" fill="#D96452" />

          {/* Two cosy red-coated penfriends */}
          <g transform="translate(275, 102)">
            <circle cx="0" cy="14" r="14" fill="#FBF8F0" />
            <path d="M -16 60 C -16 32 16 32 16 60 Z" fill="#982127" />
            <path d="M -12 8 Q 0 -6 12 8 Z" fill="#982127" />
          </g>
          <g transform="translate(345, 104)">
            <circle cx="0" cy="14" r="14" fill="#FBF8F0" />
            <path d="M -16 58 C -16 30 16 30 16 58 Z" fill="#1F5143" />
            <path d="M -12 8 Q 0 -6 12 8 Z" fill="#1F5143" />
          </g>

          {/* Puppy & bird curled on rug */}
          <ellipse cx="310" cy="176" rx="24" ry="10" fill="#FBF8F0" />
          <circle cx="328" cy="171" r="9" fill="#FBF8F0" />
          <ellipse cx="320" cy="171" rx="3.2" ry="5.5" fill="#2A211C" />
          <circle cx="333" cy="171" r="2" fill="#2A211C" />
          <ellipse cx="364" cy="177" rx="8" ry="5.5" fill="#C97343" />
        </svg>

        <p style={{ margin: 0, color: '#5E5046', fontSize: '0.98rem' }}>
          Fourteen prompts written, guessed, and graded together. Download your printed keepsake album below.
        </p>
      </div>
    </div>
  );
}
