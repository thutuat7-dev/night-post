'use client';

import React from 'react';
import type { ClientPrompt } from '@/lib/types';
import { EmptyChartIllustration } from './illustrations/EmptyChartIllustration';

interface PromptCardProps {
  prompt: ClientPrompt;
  compact?: boolean;
  onDarkBg?: boolean;
}

/**
 * Clean, airy daily prompt card:
 * - High-contrast ivory/gold when floating directly over the winter night sky (`onDarkBg` or `compact`).
 * - Crisp ink-on-cream when rendered on cotton paper.
 * - Minimal text: just the day, prompt situation, optional empty chart, and 3 short cues.
 */
export function PromptCard({ prompt, compact = false, onDarkBg = compact }: PromptCardProps) {
  const titleColor = onDarkBg ? '#F5D76E' : '#C8443C';
  const bodyColor = onDarkBg ? '#FDFBF4' : '#382E28';
  const mutedColor = onDarkBg ? 'rgba(253, 251, 244, 0.85)' : '#6D5E52';

  return (
    <section
      className={compact ? undefined : 'cotton-paper'}
      aria-label={`Day ${prompt.dayIndex} prompt`}
      style={{
        padding: compact ? '4px 2px' : '20px 22px',
        textShadow: onDarkBg ? '0 1px 6px rgba(14, 24, 42, 0.65)' : 'none',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 8,
        }}
      >
        <span
          className="font-display"
          style={{ fontSize: '1.22rem', color: titleColor, letterSpacing: '0.03em' }}
        >
          DAY {String(prompt.dayIndex).padStart(2, '0')} · {prompt.dateLabel}
        </span>
        {!compact && (
          <span
            style={{
              fontSize: '0.84rem',
              color: onDarkBg ? '#F5D76E' : '#2E6A4E',
              fontWeight: 700,
            }}
          >
            150+ words
          </span>
        )}
      </div>

      <div
        style={{
          margin: '0 0 8px',
          fontSize: '1.04rem',
          lineHeight: 1.5,
          whiteSpace: 'pre-line',
          color: bodyColor,
          fontWeight: 600,
        }}
      >
        {prompt.situation}
      </div>

      <EmptyChartIllustration kind={prompt.kind} />

      <ul
        style={{
          margin: '6px 0 0',
          paddingLeft: 18,
          fontSize: '0.96rem',
          lineHeight: 1.5,
          color: mutedColor,
        }}
      >
        {prompt.bullets.map((b, i) => (
          <li key={i} style={{ marginBottom: 3 }}>
            {b}
          </li>
        ))}
      </ul>
    </section>
  );
}
