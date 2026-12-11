'use client';

import React from 'react';

interface ReadingQuizData {
  question: string;
  options: [string, string, string];
  answerIndex: number | null;
  readerGuess: number | null;
}

interface Day1LieData {
  facts: string[];
  lieIndex: number | null;
  readerGuess: number | null;
}

interface LetterMiniGamesProps {
  isAuthor: boolean;
  readingQuiz?: ReadingQuizData | null;
  quizResult: { correct: boolean; guessIndex: number; answerIndex: number; message: string } | null;
  onQuizGuess: (idx: number) => void;
  day1Lie?: Day1LieData | null;
  lieResult: { spotted: boolean; lieIndex: number; guessIndex: number; message: string } | null;
  onLieGuess: (idx: number) => void;
}

/**
 * Interactive reading mini-games attached beneath an opened letter:
 * - Quick Reading Check (optional 1-question A/B/C comprehension quiz authored by the writer)
 * - Day 1 Spot the Lie (3 truths + 1 lie)
 */
export function LetterMiniGames({
  isAuthor,
  readingQuiz,
  quizResult,
  onQuizGuess,
  day1Lie,
  lieResult,
  onLieGuess,
}: LetterMiniGamesProps) {
  return (
    <>
      {readingQuiz && (
        <section className="cotton-paper" style={{ padding: '20px 22px' }}>
          <div className="font-display" style={{ fontSize: '1.22rem', color: '#2E6A4E', marginBottom: 6 }}>
            Quick Reading Check ✦
          </div>
          <p style={{ margin: '0 0 12px', fontSize: '1.05rem', fontWeight: 700, color: '#382E28' }}>
            {readingQuiz.question}
          </p>

          {readingQuiz.readerGuess === null && !isAuthor && !quizResult ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {readingQuiz.options.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="btn-paper"
                  onClick={() => onQuizGuess(idx)}
                  style={{ justifyContent: 'flex-start', textAlign: 'left', padding: '10px 14px' }}
                >
                  <strong style={{ color: '#C8443C', marginRight: 6 }}>{['A', 'B', 'C'][idx]}.</strong>
                  {opt}
                </button>
              ))}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {quizResult && (
                <p
                  style={{
                    margin: '0 0 6px',
                    color: quizResult.correct ? '#2E6A4E' : '#C8443C',
                    fontWeight: 800,
                  }}
                >
                  {quizResult.message}
                </p>
              )}
              {readingQuiz.options.map((opt, idx) => {
                const isRight = readingQuiz.answerIndex === idx;
                const isPicked = (quizResult?.guessIndex ?? readingQuiz.readerGuess) === idx;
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
                    <strong>{['A', 'B', 'C'][idx]}.</strong> {opt}{' '}
                    {isRight && <strong style={{ color: '#2E6A4E' }}>✓</strong>}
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
