'use client';

import React from 'react';
import type { ReactionStickerId } from '@/lib/types';

export const STICKER_META: Array<{ id: ReactionStickerId; label: string }> = [
  { id: 'laughing_puppy', label: 'Laughing puppy' },
  { id: 'heart_mitten', label: 'Heart mitten' },
  { id: 'snowflake', label: 'Snowflake' },
  { id: 'hot_cocoa', label: 'Hot cocoa' },
  { id: 'star', label: 'Gold star' },
  { id: 'wow', label: 'Wow!' },
  { id: 'sleepy_bird', label: 'Sleepy bird' },
  { id: 'thumbs_up_mitten', label: 'Thumbs up' },
];

export function ReactionSticker({
  id,
  size = 44,
}: {
  id: ReactionStickerId;
  size?: number;
}) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} role="img" aria-label={id}>
      <circle cx="32" cy="32" r="29" fill="#FAF4E6" stroke="#2B2622" strokeWidth="2.8" />
      {id === 'laughing_puppy' && (
        <g>
          <circle cx="33" cy="34" r="16" fill="#F3EBD8" stroke="#2B2622" strokeWidth="2.5" />
          <path d="M 19 24 C 11 28 10 40 16 44 C 21 44 21 32 19 24 Z" fill="#2B2622" />
          <path d="M 25 30 Q 28 26 31 30" fill="none" stroke="#2B2622" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M 36 30 Q 39 26 42 30" fill="none" stroke="#2B2622" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="34" cy="35" r="3" fill="#2B2622" />
          <path d="M 28 40 Q 34 46 40 40 Z" fill="#B8352E" stroke="#2B2622" strokeWidth="2" />
        </g>
      )}
      {id === 'heart_mitten' && (
        <g>
          <path
            d="M 22 48 L 22 25 C 22 16 40 16 40 25 L 40 31 C 46 29 50 35 45 40 L 40 44 L 40 48 Z"
            fill="#B8352E"
            stroke="#2B2622"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <rect x="20" y="45" width="22" height="7" rx="3" fill="#F3EBD8" stroke="#2B2622" strokeWidth="2.2" />
          <path
            d="M 31 36 C 26 32 24 27 28 25 C 30 24 31 26 31 27 C 31 26 32 24 34 25 C 38 27 36 32 31 36 Z"
            fill="#E8B64A"
          />
        </g>
      )}
      {id === 'snowflake' && (
        <g stroke="#1F3557" strokeWidth="3" strokeLinecap="round">
          <line x1="32" y1="12" x2="32" y2="52" />
          <line x1="14" y1="22" x2="50" y2="42" />
          <line x1="50" y1="22" x2="14" y2="42" />
          <circle cx="32" cy="32" r="5" fill="#E8B64A" stroke="#2B2622" strokeWidth="2" />
        </g>
      )}
      {id === 'hot_cocoa' && (
        <g>
          <path d="M 24 20 Q 22 14 26 11" fill="none" stroke="#8A5A3B" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M 34 19 Q 32 13 36 10" fill="none" stroke="#8A5A3B" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="17" y="25" width="24" height="24" rx="5" fill="#2F5D46" stroke="#2B2622" strokeWidth="2.5" />
          <path d="M 41 30 C 49 30 49 43 41 43" fill="none" stroke="#2B2622" strokeWidth="3" />
          <ellipse cx="29" cy="27" rx="10" ry="3.5" fill="#8A5A3B" />
          <circle cx="26" cy="26" r="2.2" fill="#F3EBD8" />
          <circle cx="32" cy="27" r="2.2" fill="#F3EBD8" />
        </g>
      )}
      {id === 'star' && (
        <polygon
          points="32,12 37,25 51,26 40,35 44,49 32,41 20,49 24,35 13,26 27,25"
          fill="#E8B64A"
          stroke="#2B2622"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
      )}
      {id === 'wow' && (
        <g>
          <polygon
            points="32,8 38,18 50,15 47,26 57,33 46,39 48,51 36,47 30,56 24,46 13,49 16,38 7,31 18,25 16,14 27,18"
            fill="#E8B64A"
            stroke="#2B2622"
            strokeWidth="2.2"
          />
          <text x="32" y="37" textAnchor="middle" fontSize="14" fontWeight="700" fill="#B8352E">
            WOW!
          </text>
        </g>
      )}
      {id === 'sleepy_bird' && (
        <g>
          <ellipse cx="32" cy="38" rx="15" ry="12" fill="#C9733A" stroke="#2B2622" strokeWidth="2.5" />
          <path d="M 22 29 Q 32 17 42 29 Z" fill="#2F5D46" stroke="#2B2622" strokeWidth="2.3" />
          <circle cx="32" cy="20" r="3.5" fill="#E8B64A" stroke="#2B2622" strokeWidth="1.8" />
          <path d="M 24 37 Q 27 40 30 37" fill="none" stroke="#2B2622" strokeWidth="2.2" strokeLinecap="round" />
          <polygon points="17,37 11,40 17,42" fill="#E8B64A" stroke="#2B2622" strokeWidth="2" />
          <text x="45" y="23" fontSize="11" fill="#1F3557">zZ</text>
        </g>
      )}
      {id === 'thumbs_up_mitten' && (
        <g>
          <path
            d="M 22 44 L 22 30 C 22 25 27 25 28 22 C 29 16 35 14 36 20 L 36 27 L 44 27 C 49 27 49 44 43 44 Z"
            fill="#2F5D46"
            stroke="#2B2622"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <rect x="19" y="42" width="26" height="7" rx="3" fill="#E8B64A" stroke="#2B2622" strokeWidth="2.2" />
        </g>
      )}
    </svg>
  );
}
