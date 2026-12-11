'use client';

import React, { useState } from 'react';
import type { ClientPrompt } from '@/lib/types';
import { EmptyChartIllustration } from './illustrations/EmptyChartIllustration';

interface PromptCardProps {
  prompt: ClientPrompt;
  compact?: boolean;
  onDarkBg?: boolean;
  showTips?: boolean;
  onInsertPhrase?: (phrase: string) => void;
}

/**
 * Exam-paper style prompt card with collapsible "Exam tips" drawer (closed by default).
 * Useful language chips insert directly at the writer's cursor when `onInsertPhrase` is provided.
 */
export function PromptCard({
  prompt,
  compact = false,
  onDarkBg = compact,
  showTips = !compact,
  onInsertPhrase,
}: PromptCardProps) {
  const [tipsOpen, setTipsOpen] = useState(false);

  const titleColor = onDarkBg ? '#F5D76E' : '#C8443C';
  const bodyColor = onDarkBg ? '#FDFBF4' : '#2A211C';
  const mutedColor = onDarkBg ? 'rgba(253, 251, 244, 0.85)' : '#5E5046';

  return (
    <section
      className={compact ? undefined : 'cotton-paper'}
      aria-label={`Day ${prompt.dayIndex} prompt`}
      style={{
        padding: compact ? '4px 2px' : '18px 20px',
        textShadow: onDarkBg ? '0 1px 6px rgba(14, 24, 42, 0.65)' : 'none',
      }}
    >
      {/* Exam header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          flexWrap: 'wrap',
          gap: 8,
          marginBottom: 4,
        }}
      >
        <span
          className="font-display"
          style={{ fontSize: '1.18rem', color: titleColor, letterSpacing: '0.03em' }}
        >
          {prompt.heading} · DAY {String(prompt.dayIndex).padStart(2, '0')}
        </span>
        <span
          style={{
            fontSize: '0.84rem',
            color: onDarkBg ? '#F5D76E' : '#2E6A4E',
            fontWeight: 700,
          }}
        >
          {prompt.dateLabel} · {prompt.minWords}+ words · {prompt.timeMinutes}m
        </span>
      </div>

      {/* Time guidance line */}
      <p
        style={{
          margin: '0 0 8px',
          fontSize: '0.88rem',
          fontStyle: 'italic',
          color: mutedColor,
        }}
      >
        You should spend about {prompt.timeMinutes} minutes on this task.
      </p>

      {/* Main exam prompt box */}
      <div
        style={{
          margin: '0 0 8px',
          fontSize: '1.03rem',
          lineHeight: 1.5,
          whiteSpace: 'pre-line',
          color: bodyColor,
          fontWeight: 700,
        }}
      >
        {prompt.situation}
      </div>

      {prompt.instruction && (
        <p style={{ margin: '0 0 6px', fontSize: '0.94rem', color: bodyColor }}>
          {prompt.instruction}
        </p>
      )}

      <EmptyChartIllustration kind={prompt.kind} template={prompt.chartTemplate} />

      {prompt.bullets.length > 0 && (
        <ul
          style={{
            margin: '6px 0 8px',
            paddingLeft: 18,
            fontSize: '0.95rem',
            lineHeight: 1.5,
            color: bodyColor,
          }}
        >
          {prompt.bullets.map((b, i) => (
            <li key={i} style={{ marginBottom: 3 }}>
              {b}
            </li>
          ))}
        </ul>
      )}

      <p
        style={{
          margin: '6px 0 0',
          fontSize: '0.86rem',
          color: mutedColor,
          fontStyle: 'italic',
        }}
      >
        {prompt.footer}
      </p>

      {prompt.greeting && !compact && (
        <p
          style={{
            margin: '6px 0 0',
            fontSize: '0.88rem',
            color: onDarkBg ? '#F5D76E' : '#8E1F24',
            fontWeight: 700,
          }}
        >
          Begin your letter as follows: <span>{prompt.greeting}</span>
        </p>
      )}

      {/* Collapsible Exam Tips (closed by default) */}
      {showTips && prompt.tips && (
        <div
          style={{
            marginTop: 12,
            borderTop: '1px dashed rgba(139, 123, 109, 0.4)',
            paddingTop: 10,
          }}
        >
          <button
            type="button"
            onClick={() => setTipsOpen((v) => !v)}
            aria-expanded={tipsOpen}
            style={{
              background: 'none',
              border: 'none',
              padding: '2px 0',
              minHeight: 32,
              color: onDarkBg ? '#F5D76E' : '#2E6A4E',
              fontWeight: 800,
              fontSize: '0.92rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <span>{tipsOpen ? '▾' : '▸'} Exam tips</span>
            <span style={{ fontSize: '0.78rem', fontWeight: 500, opacity: 0.8 }}>
              (plan &amp; useful phrases)
            </span>
          </button>

          {tipsOpen && (
            <div
              style={{
                marginTop: 8,
                padding: '10px 12px',
                borderRadius: 10,
                background: onDarkBg ? 'rgba(20, 32, 54, 0.72)' : '#F6F1E4',
                border: '1px dashed rgba(139, 123, 109, 0.45)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                fontSize: '0.9rem',
                color: bodyColor,
              }}
            >
              <div>
                <strong style={{ color: onDarkBg ? '#F5D76E' : '#2E6A4E' }}>Plan: </strong>
                {prompt.tips.plan.join(' → ')}
              </div>

              <div>
                <div
                  style={{
                    fontWeight: 700,
                    color: onDarkBg ? '#F5D76E' : '#2E6A4E',
                    marginBottom: 5,
                  }}
                >
                  Useful language {onInsertPhrase ? '(tap to insert)' : ''}:
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {prompt.tips.phrases.map((phrase, idx) =>
                    onInsertPhrase ? (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => onInsertPhrase(phrase)}
                        className="btn-paper"
                        style={{
                          padding: '4px 10px',
                          minHeight: 32,
                          fontSize: '0.86rem',
                          borderRadius: 999,
                        }}
                      >
                        + {phrase}
                      </button>
                    ) : (
                      <span
                        key={idx}
                        style={{
                          background: '#EFE6D2',
                          color: '#382E28',
                          padding: '3px 9px',
                          borderRadius: 999,
                          fontSize: '0.84rem',
                        }}
                      >
                        {phrase}
                      </span>
                    )
                  )}
                </div>
              </div>

              <div style={{ fontSize: '0.86rem', color: onDarkBg ? '#F5D76E' : '#8E1F24' }}>
                <strong>Watch out: </strong>
                {prompt.tips.watchOut}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
