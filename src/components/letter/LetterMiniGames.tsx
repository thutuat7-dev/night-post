'use client';

import React, { useState } from 'react';
import type { ClientReadingQuiz } from '@/lib/types';
import { PuppyMascot } from '../illustrations/PuppyMascot';

interface Day1LieData {
  facts: string[];
  lieIndex: number | null;
  readerGuess: number | null;
}

interface LetterMiniGamesProps {
  isAuthor: boolean;
  quiz?: ClientReadingQuiz | null;
  submittingQuiz?: boolean;
  quizError?: string | null;
  onQuizSubmit: (displayIndex: number) => void;
  day1Lie?: Day1LieData | null;
  lieResult: { spotted: boolean; lieIndex: number; guessIndex: number; message: string } | null;
  onLieGuess: (idx: number) => void;
}

const LETTERS = ['A', 'B', 'C', 'D'] as const;

/**
 * Interactive reading tasks attached beneath an opened letter (open-book):
 * - Reading check · Question 1 of 1 (Days 2–14, 4 shuffled options, 1 attempt)
 * - Day 1 Spot the Lie (3 truths + 1 lie)
 */
export function LetterMiniGames({
  isAuthor,
  quiz,
  submittingQuiz = false,
  quizError = null,
  onQuizSubmit,
  day1Lie,
  lieResult,
  onLieGuess,
}: LetterMiniGamesProps) {
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);

  return (
    <>
      {quiz && (
        <section className="cotton-paper" aria-label="Reading check" style={{ padding: '20px 22px' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 8,
            }}
          >
            <div className="font-display" style={{ fontSize: '1.22rem', color: '#2E6A4E' }}>
              Reading check · Question 1 of 1
            </div>
            {quiz.answered && (
              <span
                className="font-mono"
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  color: quiz.correct ? '#2E6A4E' : '#C8443C',
                  background: quiz.correct ? '#DDF0E4' : '#F9DFDC',
                  padding: '3px 10px',
                  borderRadius: 999,
                }}
              >
                {quiz.correct ? '✓ Correct' : '✗ Incorrect'}
              </span>
            )}
          </div>

          <p style={{ margin: '0 0 12px', fontSize: '1.05rem', fontWeight: 700, color: '#382E28' }}>
            {quiz.question}
          </p>

          {/* Author view */}
          {isAuthor ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {quiz.answered ? (
                <div
                  style={{
                    background: quiz.correct ? '#DDF0E4' : '#F9DFDC',
                    color: quiz.correct ? '#1C4B3F' : '#8E1F24',
                    padding: '9px 12px',
                    borderRadius: 10,
                    fontWeight: 800,
                    fontSize: '0.96rem',
                  }}
                >
                  Reading check: {quiz.readerName || 'Your penfriend'} chose {quiz.chosenLetter}{' '}
                  {quiz.correct ? '✓' : '✗'}
                  {!quiz.correct && quiz.chosenText ? ` (“${quiz.chosenText}”)` : ''}
                </div>
              ) : (
                <p style={{ margin: '0 0 4px', fontSize: '0.9rem', color: '#6D5E52', fontStyle: 'italic' }}>
                  Waiting for your penfriend to answer your reading check.
                </p>
              )}

              {quiz.options.map((opt, idx) => {
                const isRight = quiz.answered && quiz.correctDisplayIndex === idx;
                const isPicked = quiz.answered && quiz.choice === idx;
                return (
                  <div
                    key={idx}
                    style={{
                      padding: '9px 12px',
                      borderRadius: 10,
                      background: isRight ? '#DDF0E4' : isPicked ? '#F9DFDC' : '#F6F1E4',
                      border: isRight
                        ? '2px solid #2E6A4E'
                        : isPicked
                          ? '2px dashed #C8443C'
                          : '1px solid rgba(139,123,109,0.22)',
                      fontSize: '0.96rem',
                    }}
                  >
                    <strong>{LETTERS[idx]}.</strong> {opt}{' '}
                    {isRight && <strong style={{ color: '#2E6A4E' }}>✓</strong>}
                    {isPicked && !isRight && <strong style={{ color: '#C8443C' }}>✗</strong>}
                  </div>
                );
              })}
            </div>
          ) : !quiz.answered ? (
            /* Reader view — unanswered: pick 1 option then tap "Check answer" (1 attempt) */
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {quiz.options.map((opt, idx) => {
                const active = selectedChoice === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedChoice(idx)}
                    aria-pressed={active}
                    className="btn-paper"
                    style={{
                      justifyContent: 'flex-start',
                      textAlign: 'left',
                      padding: '10px 14px',
                      background: active ? '#F5E4B2' : undefined,
                      borderColor: active ? '#C8443C' : undefined,
                      borderWidth: active ? 2 : 1,
                    }}
                  >
                    <strong style={{ color: '#C8443C', marginRight: 8 }}>{LETTERS[idx]}.</strong>
                    <span>{opt}</span>
                  </button>
                );
              })}

              {quizError && (
                <div role="alert" style={{ color: '#C8443C', fontSize: '0.9rem', fontWeight: 700 }}>
                  {quizError}
                </div>
              )}

              <button
                type="button"
                className="btn-pine"
                disabled={selectedChoice === null || submittingQuiz}
                onClick={() => selectedChoice !== null && onQuizSubmit(selectedChoice)}
                style={{ alignSelf: 'flex-start', marginTop: 4, padding: '10px 20px' }}
              >
                {submittingQuiz ? 'Checking…' : 'Check answer'}
              </button>
            </div>
          ) : (
            /* Reader view — answered */
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {quiz.correct ? (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    background: '#DDF0E4',
                    borderRadius: 12,
                    padding: '10px 14px',
                  }}
                >
                  <PuppyMascot pose="celebrate" hat="santa" withBird={false} size={64} />
                  <div>
                    <div className="font-display" style={{ fontSize: '1.3rem', color: '#1C4B3F' }}>
                      ✓ Band 9 reader!
                    </div>
                    {quiz.evidence && (
                      <div style={{ fontSize: '0.84rem', color: '#2E6A4E' }}>
                        Evidence highlighted in yellow above ✦
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div
                  style={{
                    background: '#F9DFDC',
                    color: '#8E1F24',
                    borderRadius: 10,
                    padding: '10px 14px',
                    fontWeight: 700,
                    fontSize: '0.95rem',
                  }}
                >
                  ✗ Not quite — the right answer is highlighted in green below.
                  {quiz.evidence ? ' See the yellow highlight in the letter above!' : ''}
                </div>
              )}

              {quiz.options.map((opt, idx) => {
                const isRight = quiz.correctDisplayIndex === idx;
                const isPicked = quiz.choice === idx;
                return (
                  <div
                    key={idx}
                    style={{
                      padding: '9px 12px',
                      borderRadius: 10,
                      background: isRight ? '#DDF0E4' : isPicked ? '#F9DFDC' : '#F6F1E4',
                      border: isRight
                        ? '2px solid #2E6A4E'
                        : isPicked
                          ? '2px dashed #C8443C'
                          : '1px solid rgba(139,123,109,0.22)',
                      fontSize: '0.98rem',
                    }}
                  >
                    <strong>{LETTERS[idx]}.</strong> {opt}{' '}
                    {isRight && <strong style={{ color: '#2E6A4E' }}>✓</strong>}
                    {isPicked && !isRight && <strong style={{ color: '#C8443C' }}>✗</strong>}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {day1Lie && day1Lie.facts.length > 0 && (
        <section className="cotton-paper" style={{ padding: '20px 22px' }}>
          <div className="font-display" style={{ fontSize: '1.22rem', color: '#C8443C', marginBottom: 8 }}>
            Spot the Lie ✦
          </div>
          {day1Lie.readerGuess === null && !isAuthor && !lieResult ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {day1Lie.facts.map((fact, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="btn-paper"
                  onClick={() => onLieGuess(idx)}
                  style={{ justifyContent: 'flex-start', textAlign: 'left' }}
                >
                  {idx + 1}. {fact}
                </button>
              ))}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {lieResult && (
                <p style={{ margin: '0 0 6px', color: '#2E6A4E', fontWeight: 700 }}>{lieResult.message}</p>
              )}
              {day1Lie.facts.map((fact, idx) => {
                const isLie = day1Lie.lieIndex === idx;
                return (
                  <div
                    key={idx}
                    style={{
                      padding: '8px 12px',
                      borderRadius: 10,
                      background: isLie ? '#F5E4B2' : '#F6F1E4',
                      fontSize: '0.96rem',
                    }}
                  >
                    {idx + 1}. {fact}{' '}
                    {isLie && <strong style={{ color: '#C8443C' }}>← Lie!</strong>}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </>
  );
}
