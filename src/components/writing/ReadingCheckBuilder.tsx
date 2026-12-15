'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  computeWordOverlapRatio,
  countWords,
  validateReadingQuiz,
} from '@/lib/rules';
import type { LetterQuizInput } from '@/lib/types';

const STARTER_CHIPS = [
  'According to the writer, ',
  'Why does the writer ',
  'What is the main idea of ',
  'Which of the following is TRUE about ',
  "What does the writer mean by '…'?",
];

interface SentenceSpan {
  start: number;
  end: number;
  text: string;
}

function splitSentences(text: string): SentenceSpan[] {
  const spans: SentenceSpan[] = [];
  const regex = /[^.!?\n]+(?:[.!?]+|\n|$)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const raw = match[0];
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const leading = raw.indexOf(trimmed);
    const start = match.index + leading;
    spans.push({ start, end: start + trimmed.length, text: trimmed });
  }
  if (spans.length === 0 && text.trim()) {
    spans.push({ start: 0, end: text.length, text });
  }
  return spans;
}

interface ReadingCheckBuilderProps {
  letterBody: string;
  question: string;
  setQuestion: (q: string) => void;
  options: [string, string, string, string];
  setOptions: (opts: [string, string, string, string]) => void;
  correctIndex: number;
  setCorrectIndex: (idx: number) => void;
  evidenceRange: { start: number; end: number } | null;
  setEvidenceRange: (range: { start: number; end: number } | null) => void;
  onBack: () => void;
  onNext: () => void;
  nextLabel?: string;
}

const TIPS_SEEN_KEY = 'nightpost_reading_check_tips_seen_v1';

/**
 * Step 2 on Days 2–14: Writer creates ONE IELTS-Reading-style 4-option question
 * about their own letter, with optional evidence sentence highlighting.
 */
export function ReadingCheckBuilder({
  letterBody,
  question,
  setQuestion,
  options,
  setOptions,
  correctIndex,
  setCorrectIndex,
  evidenceRange,
  setEvidenceRange,
  onBack,
  onNext,
  nextLabel = 'Next: Draw Stamp →',
}: ReadingCheckBuilderProps) {
  const [tipsOpen, setTipsOpen] = useState(false);

  useEffect(() => {
    try {
      const seen = window.localStorage.getItem(TIPS_SEEN_KEY);
      if (!seen) {
        setTipsOpen(true);
        window.localStorage.setItem(TIPS_SEEN_KEY, '1');
      }
    } catch {
      // ignore
    }
  }, []);

  const sentences = useMemo(() => splitSentences(letterBody), [letterBody]);
  const qWordCount = useMemo(() => countWords(question), [question]);

  const quizCandidate: Partial<LetterQuizInput> = useMemo(
    () => ({
      question,
      options,
      correctIndex,
      evidenceStart: evidenceRange?.start ?? null,
      evidenceEnd: evidenceRange?.end ?? null,
    }),
    [question, options, correctIndex, evidenceRange]
  );

  const validation = useMemo(
    () => validateReadingQuiz(quizCandidate, letterBody.length),
    [quizCandidate, letterBody.length]
  );

  // Soft paraphrase nudge (never blocks sealing!)
  const paraphraseNudge = useMemo(() => {
    if (!evidenceRange) return false;
    const evText = letterBody.slice(evidenceRange.start, evidenceRange.end);
    const correctText = options[correctIndex] || '';
    if (!evText.trim() || !correctText.trim()) return false;
    return computeWordOverlapRatio(correctText, evText) > 0.6;
  }, [evidenceRange, letterBody, options, correctIndex]);

  return (
    <div className="spread-desk">
      {/* Left column: Question + 4 options A-D */}
      <section
        className="cotton-paper"
        aria-label="Create reading check question"
        style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0, fontSize: '1.45rem', color: '#2E6A4E' }}>
            Reading Check · 1 Question
          </h2>
          <button
            type="button"
            onClick={() => setTipsOpen((v) => !v)}
            style={{
              background: 'none',
              border: 'none',
              color: '#8E1F24',
              fontWeight: 700,
              fontSize: '0.86rem',
              cursor: 'pointer',
              minHeight: 30,
            }}
          >
            {tipsOpen ? '▾ Hide tips' : '▸ IELTS tips'}
          </button>
        </div>

        {tipsOpen && (
          <div
            style={{
              background: '#F6E8C3',
              border: '1px dashed rgba(139,123,109,0.5)',
              borderRadius: 10,
              padding: '10px 12px',
              fontSize: '0.88rem',
              lineHeight: 1.48,
              color: '#382E28',
            }}
          >
            <div>• Paraphrase — don&apos;t copy the exact words from your letter into the correct option.</div>
            <div>• Make the wrong options believable: use words from your letter with the wrong meaning.</div>
          </div>
        )}

        {/* Question input + starter chips */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
            <label htmlFor="rc-question" style={{ fontWeight: 700, fontSize: '0.96rem' }}>
              Question (5–25 words, end with ?)
            </label>
            <span
              className="font-mono"
              style={{
                fontSize: '0.8rem',
                color: qWordCount >= 5 && qWordCount <= 25 && question.trim().endsWith('?') ? '#2E6A4E' : '#C8443C',
                fontWeight: 700,
              }}
            >
              {qWordCount}w
            </span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 8 }}>
            {STARTER_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                className="btn-paper"
                onClick={() => setQuestion(chip)}
                style={{ padding: '3px 9px', minHeight: 28, fontSize: '0.8rem', borderRadius: 999 }}
              >
                {chip}
              </button>
            ))}
          </div>

          <input
            id="rc-question"
            type="text"
            maxLength={260}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. Why did the writer enjoy the snowy walk?"
            className="stationery-input"
            style={{ fontSize: '1rem' }}
          />
        </div>

        {/* 4 options A–D with radio buttons */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontWeight: 700, fontSize: '0.94rem', color: '#382E28' }}>
            4 Options (1–15 words each · mark the right one)
          </div>
          {(['A', 'B', 'C', 'D'] as const).map((letter, idx) => {
            const isSelected = correctIndex === idx;
            const optWords = countWords(options[idx]);
            return (
              <div key={letter} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                    minWidth: 50,
                    cursor: 'pointer',
                    fontWeight: 800,
                    color: isSelected ? '#2E6A4E' : '#5E5046',
                  }}
                >
                  <input
                    type="radio"
                    name="rc-correct-option"
                    checked={isSelected}
                    onChange={() => setCorrectIndex(idx)}
                    aria-label={`Mark option ${letter} as correct`}
                    style={{ width: 18, height: 18, accentColor: '#2E6A4E' }}
                  />
                  <span>{letter}</span>
                </label>
                <input
                  type="text"
                  maxLength={220}
                  value={options[idx]}
                  onChange={(e) => {
                    const next = [...options] as [string, string, string, string];
                    next[idx] = e.target.value;
                    setOptions(next);
                  }}
                  placeholder={`Option ${letter}${isSelected ? ' (correct answer)' : ''}`}
                  className="stationery-input"
                  style={{
                    fontSize: '0.95rem',
                    borderColor: isSelected ? '#2E6A4E' : undefined,
                    background: isSelected ? '#ECF6F0' : undefined,
                  }}
                />
                <span className="font-mono" style={{ fontSize: '0.74rem', color: optWords > 15 ? '#C8443C' : '#8B7B6D', minWidth: 26 }}>
                  {optWords}w
                </span>
              </div>
            );
          })}
        </div>

        {paraphraseNudge && (
          <div
            style={{
              background: '#F5E4B2',
              borderRadius: 10,
              padding: '8px 12px',
              fontSize: '0.9rem',
              color: '#5A3D12',
              fontWeight: 700,
            }}
          >
            Try paraphrasing the correct answer 😉
          </div>
        )}

        {/* Footer navigation */}
        <div
          style={{
            marginTop: 6,
            paddingTop: 12,
            borderTop: '1px dashed rgba(139,123,109,0.4)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <span style={{ fontSize: '0.88rem', fontWeight: 700, color: validation.ok ? '#2E6A4E' : '#C8443C' }}>
            {validation.ok ? '✓ Reading check ready!' : validation.error}
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn-paper" onClick={onBack}>
              ← Letter
            </button>
            <button
              type="button"
              className="btn-crimson"
              disabled={!validation.ok}
              onClick={onNext}
            >
              {nextLabel}
            </button>
          </div>
        </div>
      </section>

      {/* Right column: Optional evidence sentence picker from the writer's letter */}
      <section className="cotton-paper" aria-label="Evidence sentence picker" style={{ padding: '22px 24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <span style={{ fontWeight: 800, color: '#2E6A4E', fontSize: '0.98rem' }}>
            Evidence sentence (optional)
          </span>
          {evidenceRange && (
            <button
              type="button"
              onClick={() => setEvidenceRange(null)}
              style={{
                background: 'none',
                border: 'none',
                color: '#C8443C',
                fontSize: '0.84rem',
                fontWeight: 700,
                cursor: 'pointer',
                minHeight: 28,
              }}
            >
              Clear highlight
            </button>
          )}
        </div>
        <p style={{ margin: '0 0 12px', fontSize: '0.86rem', color: '#6D5E52' }}>
          Tap a sentence below to highlight the proof after your penfriend answers (optional).
        </p>

        <div
          className="letter-lines"
          style={{
            padding: '2px 6px',
            fontSize: '1.08rem',
            lineHeight: '36px',
            whiteSpace: 'pre-wrap',
            color: '#382E28',
          }}
        >
          {sentences.map((s) => {
            const selected =
              evidenceRange?.start === s.start && evidenceRange?.end === s.end;
            return (
              <span
                key={`${s.start}-${s.end}`}
                role="button"
                tabIndex={0}
                onClick={() =>
                  setEvidenceRange(selected ? null : { start: s.start, end: s.end })
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setEvidenceRange(selected ? null : { start: s.start, end: s.end });
                  }
                }}
                style={{
                  cursor: 'pointer',
                  background: selected ? '#F5DF98' : 'transparent',
                  borderRadius: 4,
                  padding: '1px 3px',
                  marginRight: 4,
                }}
              >
                {s.text}{' '}
              </span>
            );
          })}
        </div>
      </section>
    </div>
  );
}
