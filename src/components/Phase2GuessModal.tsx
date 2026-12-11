'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { ActivePickSummary } from '@/lib/types';
import { PuppyMascot } from './illustrations/PuppyMascot';

interface Phase2GuessModalProps {
  pick: ActivePickSummary;
  recipientName: string;
  onSolved: (letterId: string) => void;
  onClose: () => void;
}

/**
 * Tactile 3-Step Physical Letter Opening Ritual (Phase 2):
 *   1. FRONT  : Clean airmail envelope front (From, To, full crayon stamp) + minimal guess panel.
 *   2. BACK   : Guess correctly -> envelope flips 180° in 3D to its BACK showing the folded flap & crimson wax seal.
 *   3. OPENING: Click the wax seal -> wax seal breaks, back flap folds UP open, and the lined letter slowly glides out!
 */
export function Phase2GuessModal({
  pick,
  recipientName,
  onSolved,
  onClose,
}: Phase2GuessModalProps) {
  const [guess, setGuess] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [wrongShake, setWrongShake] = useState(false);
  const [attempts, setAttempts] = useState(pick.attempts);
  const [hintPattern, setHintPattern] = useState<string | null>(pick.hintPattern);
  const [secretLen, setSecretLen] = useState<number | null>(pick.secretLen);
  const [hintFirst, setHintFirst] = useState<string | null>(pick.hintFirst);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [stage, setStage] = useState<'front' | 'back' | 'opening'>('front');
  const [solvedWord, setSolvedWord] = useState<string | null>(null);
  const [letterOut, setLetterOut] = useState(false);

  const onSolvedRef = useRef(onSolved);
  onSolvedRef.current = onSolved;

  // Trigger flap open + rising letter smoothly right after clicking the wax seal
  // (uses ref for onSolved so 1-second midnight countdown ticks in parent never cancel the timer!)
  useEffect(() => {
    if (stage !== 'opening') return;
    const t1 = window.setTimeout(() => setLetterOut(true), 220);
    const t2 = window.setTimeout(() => onSolvedRef.current(pick.letterId), 2300);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [stage, pick.letterId]);

  const handleGuess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guess.trim() || submitting || stage !== 'front') return;
    setSubmitting(true);
    setFeedback(null);
    setWrongShake(false);

    try {
      const res = await fetch(`/api/picks/${pick.pickId}/guess`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ guess: guess.trim() }),
      });
      const json = await res.json();

      if (!res.ok) {
        setFeedback(json.error || 'Try again.');
        setSubmitting(false);
        return;
      }

      if (json.correct) {
        setSolvedWord(json.secretPlain || guess.trim());
        setStage('back');
        return;
      }

      setAttempts(json.attempts);
      setHintPattern(json.hintPattern ?? null);
      setSecretLen(json.secretLen ?? null);
      setHintFirst(json.hintFirst ?? null);
      setWrongShake(true);
      setFeedback('Not quite — try again!');
      window.setTimeout(() => setWrongShake(false), 600);
    } catch {
      setFeedback('Network error.');
    } finally {
      setSubmitting(false);
    }
  };

  const isFlipped = stage === 'back' || stage === 'opening';
  const isOpening = stage === 'opening';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 940, margin: '0 auto' }}>
      <button
        type="button"
        className="btn-paper"
        onClick={onClose}
        aria-label="Back"
        style={{ alignSelf: 'flex-start' }}
      >
        ← Back
      </button>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isFlipped ? 'minmax(310px, 560px)' : 'repeat(auto-fit, minmax(310px, 1fr))',
          justifyContent: 'center',
          gap: 28,
          alignItems: 'center',
          transition: 'all 0.55s ease',
        }}
      >
        {/* 3D FLIPPABLE ENVELOPE (FRONT -> BACK WITH WAX SEAL -> FLAP OPENS & LETTER SLIDES OUT!) */}
        <div
          style={{
            position: 'relative',
            paddingTop: isOpening ? 132 : 18,
            transition: 'padding-top 0.85s cubic-bezier(0.22, 1, 0.36, 1)',
            perspective: '1300px',
          }}
        >
          {/* Solved word whisper above flipped envelope */}
          {isFlipped && solvedWord && (
            <div
              style={{
                textAlign: 'center',
                marginBottom: isOpening ? 20 : 14,
                color: '#F5D76E',
                fontWeight: 800,
                fontSize: '1.15rem',
                textShadow: '0 2px 8px rgba(12, 18, 32, 0.65)',
                transition: 'margin 0.5s ease',
              }}
            >
              ✦ “{solvedWord}” ✦
            </div>
          )}

          {/* 3D Flipper Container */}
          <div
            className={wrongShake ? 'animate-shake' : undefined}
            style={{
              position: 'relative',
              width: '100%',
              minHeight: 330,
              transformStyle: 'preserve-3d',
              transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
              transition: 'transform 0.85s cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            {/* ==================== FRONT FACE OF ENVELOPE ==================== */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                borderRadius: 16,
                padding: 8,
                background:
                  'repeating-linear-gradient(-45deg, #C8443C 0 13px, #FAF3E3 13px 24px, #2E6A4E 24px 37px, #FAF3E3 37px 48px)',
                boxShadow: '0 18px 42px rgba(16, 12, 10, 0.44)',
              }}
            >
              <div
                style={{
                  height: '100%',
                  borderRadius: 10,
                  background: 'linear-gradient(180deg, #FCF7EA 0%, #F5EAD4 100%)',
                  border: '1.5px solid #D9C6A5',
                  padding: '24px 24px 22px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                {/* Top Row: From + Full Uncovered Crayon Stamp */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
                  <div>
                    <div style={{ fontSize: '0.84rem', color: '#8A7464', fontWeight: 700 }}>From</div>
                    <div className="font-display" style={{ fontSize: '1.68rem', color: '#382E28', lineHeight: 1.05 }}>
                      {pick.authorName}
                    </div>
                    <div style={{ fontSize: '0.84rem', color: '#8A7464', marginTop: 4 }}>
                      Day {String(pick.dayIndex).padStart(2, '0')} · Dec {10 + pick.dayIndex}
                    </div>
                  </div>

                  {pick.stampUrl && (
                    <img
                      src={pick.stampUrl}
                      alt={`Day ${pick.dayIndex} stamp from ${pick.authorName}`}
                      style={{
                        width: 174,
                        maxHeight: 168,
                        objectFit: 'contain',
                        display: 'block',
                        transform: 'rotate(2deg)',
                        filter: 'drop-shadow(0 6px 12px rgba(42, 24, 16, 0.28))',
                      }}
                    />
                  )}
                </div>

                {/* Center: To (Recipient) */}
                <div style={{ margin: '10px 0 8px', paddingLeft: 6 }}>
                  <div style={{ fontSize: '0.84rem', color: '#8A7464', fontWeight: 700 }}>To</div>
                  <div
                    className="font-display"
                    style={{
                      fontSize: '2.15rem',
                      color: '#2E6A4E',
                      lineHeight: 1.05,
                      borderBottom: '1.8px solid rgba(138, 90, 59, 0.36)',
                      paddingBottom: 3,
                      maxWidth: 280,
                    }}
                  >
                    {recipientName}
                  </div>
                </div>
              </div>
            </div>

            {/* ==================== BACK FACE OF ENVELOPE (FLAP + CLICKABLE WAX SEAL + RISING LETTER!) ==================== */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                transform: 'rotateY(180deg)',
                borderRadius: 16,
                padding: 8,
                background:
                  'repeating-linear-gradient(-45deg, #C8443C 0 13px, #FAF3E3 13px 24px, #2E6A4E 24px 37px, #FAF3E3 37px 48px)',
                boxShadow: '0 22px 50px rgba(14, 10, 8, 0.5)',
              }}
            >
              {/* Inner envelope cavity */}
              <div
                style={{
                  position: 'relative',
                  height: '100%',
                  borderRadius: 10,
                  background: '#E8D8BC',
                  border: '1.5px solid #CBB692',
                  overflow: 'visible',
                }}
              >
                {/* RISING LETTER SHEET — slowly slides UP out of the open envelope pocket! */}
                <button
                  type="button"
                  onClick={() => isOpening && onSolved(pick.letterId)}
                  aria-label="Read letter"
                  style={{
                    position: 'absolute',
                    left: '7%',
                    right: '7%',
                    top: 14,
                    height: 220,
                    borderRadius: 10,
                    background: '#FCF7EA',
                    border: '2px solid #D8C7A8',
                    boxShadow: '0 10px 26px rgba(32, 20, 14, 0.3)',
                    padding: '18px 22px',
                    textAlign: 'left',
                    zIndex: letterOut ? 4 : 2,
                    transform: letterOut ? 'translateY(-136px) rotate(-1deg)' : 'translateY(10px)',
                    opacity: isOpening ? 1 : 0,
                    transition: 'transform 1.15s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.35s ease',
                    pointerEvents: isOpening ? 'auto' : 'none',
                  }}
                >
                  <div style={{ fontSize: '0.8rem', color: '#C8443C', fontWeight: 800 }}>
                    DAY {String(pick.dayIndex).padStart(2, '0')} · FROM {pick.authorName.toUpperCase()}
                  </div>
                  <div className="font-display" style={{ fontSize: '1.55rem', color: '#2E6A4E', marginTop: 4 }}>
                    Dear {recipientName},
                  </div>
                  <div
                    style={{
                      marginTop: 10,
                      height: 86,
                      backgroundImage:
                        'repeating-linear-gradient(180deg, transparent 0px, transparent 20px, rgba(138, 90, 59, 0.34) 20px, rgba(138, 90, 59, 0.34) 22px)',
                    }}
                  />
                </button>

                {/* Back pocket folds (left, right & bottom triangles sitting in front of the lower half of the letter!) */}
                <svg
                  viewBox="0 0 500 314"
                  width="100%"
                  height="100%"
                  preserveAspectRatio="none"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius: 10,
                    zIndex: 5,
                    pointerEvents: 'none',
                  }}
                  aria-hidden="true"
                >
                  {/* Left & right side flaps */}
                  <polygon points="0,0 230,162 0,314" fill="#F3E7CF" stroke="#D1BD9A" strokeWidth="2" />
                  <polygon points="500,0 270,162 500,314" fill="#F1E4C9" stroke="#D1BD9A" strokeWidth="2" />
                  {/* Bottom pocket triangle */}
                  <polygon points="0,314 250,144 500,314" fill="#FBF4E4" stroke="#CEB893" strokeWidth="2.2" />
                </svg>

                {/* TOP TRIANGULAR FLAP — unfolds UPWARD when wax seal is pressed! */}
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    height: 176,
                    transformOrigin: 'top center',
                    transform: isOpening ? 'rotateX(174deg)' : 'rotateX(0deg)',
                    transition: 'transform 0.78s cubic-bezier(0.22, 1, 0.36, 1)',
                    zIndex: isOpening ? 1 : 6,
                    pointerEvents: 'none',
                  }}
                >
                  <svg viewBox="0 0 500 176" width="100%" height="100%" preserveAspectRatio="none" aria-hidden="true">
                    <polygon
                      points="0,0 500,0 250,170"
                      fill={isOpening ? '#EADAC0' : '#FAF1DE'}
                      stroke="#CBB590"
                      strokeWidth="2.4"
                    />
                  </svg>
                </div>

                {/* INTERACTIVE CRIMSON WAX SEAL ON THE FLAP TIP — TAP TO BREAK & OPEN! */}
                <button
                  type="button"
                  onClick={() => stage === 'back' && setStage('opening')}
                  disabled={stage !== 'back'}
                  aria-label="Break wax seal to open letter"
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: 164,
                    transform: isOpening
                      ? 'translate(-50%, -50%) scale(1.45)'
                      : 'translate(-50%, -50%) scale(1)',
                    opacity: isOpening ? 0 : 1,
                    transition: 'transform 0.42s ease, opacity 0.38s ease',
                    zIndex: 8,
                    width: 82,
                    height: 82,
                    borderRadius: '50%',
                    background: 'radial-gradient(circle at 34% 30%, #E6584D, #9E241E)',
                    border: '4px solid rgba(253, 251, 244, 0.85)',
                    boxShadow: '0 0 0 8px rgba(244, 207, 103, 0.32), 0 10px 24px rgba(42, 16, 12, 0.48)',
                    color: '#FFE694',
                    fontSize: '2rem',
                    fontWeight: 900,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: stage === 'back' ? 'pointer' : 'default',
                  }}
                >
                  ✦
                </button>
              </div>
            </div>
          </div>

          {/* Crisp action caption under the flipped back of the envelope */}
          {stage === 'back' && (
            <div style={{ textAlign: 'center', marginTop: 18 }}>
              <button
                type="button"
                className="btn-gold"
                onClick={() => setStage('opening')}
                style={{ padding: '10px 24px', fontSize: '1.08rem' }}
              >
                Tap the wax seal to open ✦
              </button>
            </div>
          )}

          {stage === 'opening' && (
            <div style={{ textAlign: 'center', marginTop: 18 }}>
              <button
                type="button"
                className="btn-pine"
                onClick={() => onSolved(pick.letterId)}
                style={{ padding: '10px 24px', fontSize: '1.08rem' }}
              >
                Read Letter →
              </button>
            </div>
          )}
        </div>

        {/* RIGHT: MINIMAL GUESS PANEL (only shown while looking at the FRONT of the envelope!) */}
        {!isFlipped && (
          <div
            className="cotton-paper"
            style={{ padding: '28px 28px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            <h2 style={{ margin: 0, fontSize: '1.9rem', color: '#382E28' }}>
              What’s on the stamp?
            </h2>

            <div style={{ display: 'flex', justifyContent: 'center', margin: '2px 0' }}>
              <PuppyMascot
                pose={wrongShake ? 'shake' : 'sit'}
                hat="beanie"
                withBird={true}
                size={112}
              />
            </div>

            {attempts >= 3 && hintPattern && (
              <div
                style={{
                  background: '#F6F1E4',
                  border: '2px dashed rgba(200, 155, 69, 0.8)',
                  borderRadius: 12,
                  padding: '8px 12px',
                }}
              >
                <div style={{ fontSize: '0.82rem', color: '#C8443C', fontWeight: 800 }}>
                  {attempts >= 5 ? `${secretLen} letters · starts with "${hintFirst}"` : `${secretLen} letters`}
                </div>
                <div className="font-display" style={{ fontSize: '1.55rem', letterSpacing: 4, color: '#2E6A4E' }}>
                  {hintPattern}
                </div>
              </div>
            )}

            <form onSubmit={handleGuess} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <input
                type="text"
                value={guess}
                onChange={(e) => setGuess(e.target.value)}
                placeholder="Type your guess…"
                aria-label="Guess the secret word"
                className={`stationery-input ${wrongShake ? 'animate-shake' : ''}`}
                style={{ textAlign: 'center', fontSize: '1.2rem', fontWeight: 700 }}
              />

              {feedback && (
                <div style={{ color: '#C8443C', fontSize: '0.96rem', fontWeight: 700 }} role="status">
                  {feedback}
                </div>
              )}

              <button
                type="submit"
                className="btn-crimson"
                disabled={submitting || !guess.trim()}
                aria-label="Check secret word"
                style={{ width: '100%', padding: '12px 20px', fontSize: '1.14rem' }}
              >
                {submitting ? 'Checking…' : 'Check Stamp ✦'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
