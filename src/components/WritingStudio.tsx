'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { countWords, validateReadingQuiz } from '@/lib/rules';
import { compositeStampPng } from '@/lib/stampCompositor';
import type { ClientPrompt, LetterQuizInput } from '@/lib/types';
import { CrayonCanvas, type CrayonCanvasHandle } from './CrayonCanvas';
import { PromptCard } from './PromptCard';
import { PuppyMascot } from './illustrations/PuppyMascot';
import { StockingDrawAnimation } from './illustrations/StockingDrawAnimation';
import { PhotoBoothStudio } from './photobooth/PhotoBoothStudio';
import { ReadingCheckBuilder } from './writing/ReadingCheckBuilder';

interface WritingStudioProps {
  roomCode: string;
  authorName: string;
  partnerName?: string | null;
  dayIndex: number;
  sendDateLabel: string;
  onBack: () => void;
  onSealed: (letterId: string) => void;
}

interface DayApiPayload {
  prompt: ClientPrompt;
  writingAllowed: boolean;
  status: 'none' | 'draft' | 'sealed';
  letterId?: string;
  sealedAt?: string | null;
  stampUrl?: string | null;
  wordCount?: number;
  solvedByPartner?: boolean;
  draft?: {
    greeting: string;
    body: string;
    wordCount: number;
    checklist: [boolean, boolean, boolean];
    lieIndex: number | null;
    lieFacts: string[];
    quiz?: LetterQuizInput | null;
    updatedAt: string;
  } | null;
}

export function WritingStudio({
  roomCode,
  authorName,
  partnerName,
  dayIndex,
  sendDateLabel,
  onBack,
  onSealed,
}: WritingStudioProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<DayApiPayload | null>(null);
  const [showDrawAnim, setShowDrawAnim] = useState(false);

  const [step, setStep] = useState<'write' | 'quiz' | 'stamp' | 'sealing'>('write');

  const [greeting, setGreeting] = useState('');
  const [objectName, setObjectName] = useState('');
  const [body, setBody] = useState('');
  const [lieFacts, setLieFacts] = useState<string[]>(['', '', '', '']);
  const [lieIndex, setLieIndex] = useState<number | null>(null);

  // Reading check (Days 2–14)
  const [quizQuestion, setQuizQuestion] = useState('');
  const [quizOptions, setQuizOptions] = useState<[string, string, string, string]>(['', '', '', '']);
  const [quizCorrectIndex, setQuizCorrectIndex] = useState<number>(0);
  const [quizEvidence, setQuizEvidence] = useState<{ start: number; end: number } | null>(null);

  const [saveNote, setSaveNote] = useState<string>('');
  const [timerRunning, setTimerRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(10 * 60);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const canvasRef = useRef<CrayonCanvasHandle | null>(null);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [secretWord, setSecretWord] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const storageKey = `nightpost_draft_${roomCode}_day_${dayIndex}`;
  const seenAnimKey = `nightpost_seen_draw_${roomCode}_day_${dayIndex}`;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    fetch(`/api/days/${dayIndex}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Could not load prompt.');
        return json as DayApiPayload;
      })
      .then((payload) => {
        if (!active) return;
        setData(payload);
        setSecondsLeft((payload.prompt.timeMinutes || 10) * 60);

        const alreadySeen =
          typeof window !== 'undefined' && window.localStorage.getItem(seenAnimKey) === '1';
        if (payload.status !== 'sealed' && !alreadySeen) {
          setShowDrawAnim(true);
        }

        let localDraft: {
          greeting?: string;
          objectName?: string;
          body?: string;
          lieIndex?: number | null;
          lieFacts?: string[];
          quiz?: Partial<LetterQuizInput> | null;
          updatedAt?: number;
        } | null = null;
        try {
          const raw = window.localStorage.getItem(storageKey);
          if (raw) localDraft = JSON.parse(raw);
        } catch {
          // ignore
        }

        const serverUpdated = payload.draft?.updatedAt
          ? new Date(payload.draft.updatedAt).getTime()
          : 0;
        const useLocal = localDraft && (localDraft.updatedAt || 0) > serverUpdated;

        const baseGreeting = payload.prompt.greeting || '';
        const chosenGreeting = useLocal
          ? localDraft?.greeting ?? baseGreeting
          : payload.draft?.greeting || baseGreeting;

        setGreeting(chosenGreeting);
        if (payload.prompt.greetingEditable && baseGreeting.includes('[object]')) {
          const extracted = chosenGreeting
            .replace(/^Dear\s+/i, '')
            .replace(/,\s*$/, '')
            .replace(/^\[object\]$|^___$/i, '');
          setObjectName(useLocal ? localDraft?.objectName ?? extracted : extracted);
        }
        setBody(useLocal ? localDraft?.body || '' : payload.draft?.body || '');
        setLieIndex(useLocal ? localDraft?.lieIndex ?? null : payload.draft?.lieIndex ?? null);
        setLieFacts(
          useLocal && Array.isArray(localDraft?.lieFacts) && localDraft.lieFacts.length === 4
            ? localDraft.lieFacts
            : payload.draft?.lieFacts?.length === 4
              ? payload.draft.lieFacts
              : ['', '', '', '']
        );

        const restoredQuiz = useLocal ? localDraft?.quiz : payload.draft?.quiz;
        if (restoredQuiz) {
          setQuizQuestion(restoredQuiz.question || '');
          setQuizOptions([
            restoredQuiz.options?.[0] || '',
            restoredQuiz.options?.[1] || '',
            restoredQuiz.options?.[2] || '',
            restoredQuiz.options?.[3] || '',
          ]);
          setQuizCorrectIndex(
            typeof restoredQuiz.correctIndex === 'number' &&
              restoredQuiz.correctIndex >= 0 &&
              restoredQuiz.correctIndex <= 3
              ? restoredQuiz.correctIndex
              : 0
          );
          if (
            typeof restoredQuiz.evidenceStart === 'number' &&
            typeof restoredQuiz.evidenceEnd === 'number'
          ) {
            setQuizEvidence({
              start: restoredQuiz.evidenceStart,
              end: restoredQuiz.evidenceEnd,
            });
          }
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load day.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [dayIndex, seenAnimKey, storageKey]);

  const isObjectGreeting = Boolean(data?.prompt.greeting?.includes('[object]'));

  const effectiveGreeting = useMemo(() => {
    if (!data?.prompt.greeting) return '';
    if (isObjectGreeting) {
      return `Dear ${objectName.trim() || '[object]'},`;
    }
    return greeting || data.prompt.greeting;
  }, [data, greeting, isObjectGreeting, objectName]);

  const minWords = data?.prompt.minWords ?? 80;
  const timeMinutes = data?.prompt.timeMinutes ?? 10;
  const requiresQuiz = Boolean(data?.prompt.requiresReadingQuiz);

  const wordCount = useMemo(
    () => countWords(body, effectiveGreeting),
    [body, effectiveGreeting]
  );

  // If body shrinks past the selected evidence range, drop invalid highlight automatically
  useEffect(() => {
    if (quizEvidence && quizEvidence.end > body.length) {
      setQuizEvidence(null);
    }
  }, [body.length, quizEvidence]);

  const currentQuizPayload = useMemo<Partial<LetterQuizInput> | null>(() => {
    if (!requiresQuiz) return null;
    const hasAny =
      quizQuestion.trim().length > 0 || quizOptions.some((o) => o.trim().length > 0);
    if (!hasAny) return null;
    return {
      question: quizQuestion,
      options: quizOptions,
      correctIndex: quizCorrectIndex,
      evidenceStart: quizEvidence?.start ?? null,
      evidenceEnd: quizEvidence?.end ?? null,
    };
  }, [requiresQuiz, quizQuestion, quizOptions, quizCorrectIndex, quizEvidence]);

  useEffect(() => {
    if (!data || data.status === 'sealed' || !data.writingAllowed) return;
    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({
          greeting: effectiveGreeting,
          objectName,
          body,
          lieIndex,
          lieFacts,
          quiz: currentQuizPayload,
          updatedAt: Date.now(),
        })
      );
    } catch {
      // ignore
    }
  }, [data, storageKey, effectiveGreeting, objectName, body, lieIndex, lieFacts, currentQuizPayload]);

  const draftSnapshotRef = useRef({
    greeting: '',
    body: '',
    checklist: [true, true, true] as [boolean, boolean, boolean],
    lieIndex: null as number | null,
    lieFacts: ['', '', '', ''],
    quiz: null as Partial<LetterQuizInput> | null,
  });
  draftSnapshotRef.current = {
    greeting: effectiveGreeting,
    body,
    checklist: [true, true, true],
    lieIndex,
    lieFacts,
    quiz: currentQuizPayload,
  };

  useEffect(() => {
    if (!data || data.status === 'sealed' || !data.writingAllowed) return;
    const interval = window.setInterval(async () => {
      const snap = draftSnapshotRef.current;
      if (!snap.body.trim()) return;
      try {
        const res = await fetch(`/api/days/${dayIndex}/draft`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(snap),
        });
        if (res.ok) {
          setSaveNote('Draft saved');
          window.setTimeout(() => setSaveNote(''), 2500);
        }
      } catch {
        // silent retry
      }
    }, 10_000);
    return () => window.clearInterval(interval);
  }, [data, dayIndex]);

  useEffect(() => {
    if (!timerRunning || secondsLeft <= 0) return;
    const id = window.setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, secondsLeft]);

  const finishDrawAnimation = useCallback(() => {
    try {
      window.localStorage.setItem(seenAnimKey, '1');
    } catch {
      // ignore
    }
    setShowDrawAnim(false);
  }, [seenAnimKey]);

  // Insert useful-language chip directly at the textarea cursor
  const handleInsertPhrase = useCallback((phrase: string) => {
    const clean = phrase.replace(/…/g, ' ').replace(/\s+/g, ' ').trim();
    const el = textareaRef.current;
    if (!el) {
      setBody((prev) => (prev ? `${prev.trimEnd()} ${clean} ` : `${clean} `));
      return;
    }
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    setBody((prev) => {
      const before = prev.slice(0, start);
      const after = prev.slice(end);
      const needsLeadingSpace = before.length > 0 && !/\s$/.test(before);
      const insert = `${needsLeadingSpace ? ' ' : ''}${clean} `;
      const next = `${before}${insert}${after}`;
      window.requestAnimationFrame(() => {
        el.focus();
        const cursor = before.length + insert.length;
        el.setSelectionRange(cursor, cursor);
      });
      return next;
    });
  }, [body.length]);

  const day1LieReady = dayIndex !== 1 || (lieIndex !== null && lieIndex >= 0 && lieIndex <= 3);
  const wordsRemaining = Math.max(0, minWords - wordCount);
  const readyForNextFromWrite = wordCount >= minWords && day1LieReady;

  const quizValidation = useMemo(
    () => (requiresQuiz ? validateReadingQuiz(currentQuizPayload, body.trim().length) : { ok: true as const }),
    [requiresQuiz, currentQuizPayload, body]
  );

  const puppySignText =
    wordsRemaining > 0
      ? `${wordsRemaining} words to go`
      : !day1LieReady
        ? 'Mark the lie'
        : 'Ready!';

  const handleStampAndSend = async () => {
    setSendError(null);
    const trimmedSecret = secretWord.trim();
    if (!trimmedSecret) {
      setSendError('Please type a secret word for your stamp.');
      return;
    }
    const rawCanvas = canvasRef.current?.getCanvas();
    if (!rawCanvas || !hasDrawn) {
      setSendError('Draw a clue on your stamp canvas first.');
      return;
    }

    setSending(true);
    try {
      const stampDataUrl = compositeStampPng(rawCanvas, dayIndex, sendDateLabel);
      const res = await fetch(`/api/days/${dayIndex}/seal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          greeting: effectiveGreeting,
          body,
          checklist: [true, true, true],
          secretWord: trimmedSecret,
          stampDataUrl,
          lieIndex: dayIndex === 1 ? lieIndex : null,
          lieFacts: dayIndex === 1 ? lieFacts : null,
          quiz: requiresQuiz ? currentQuizPayload : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSendError(json.error || 'Could not seal letter.');
        setSending(false);
        return;
      }

      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // ignore
      }

      setStep('sealing');
      window.setTimeout(() => onSealed(json.letterId), 1650);
    } catch {
      setSendError('Network error while sealing your letter.');
      setSending(false);
    }
  };

  const handleSoloPhotoBoothSeal = async (stripDataUrl: string) => {
    setSendError(null);
    setSending(true);
    try {
      const res = await fetch(`/api/days/${dayIndex}/seal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          greeting: effectiveGreeting,
          body,
          checklist: [true, true, true],
          secretWord: '',
          stampDataUrl: stripDataUrl,
          lieIndex: null,
          lieFacts: null,
          quiz: requiresQuiz ? currentQuizPayload : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSendError(json.error || 'Could not seal photo strip letter.');
        setSending(false);
        return;
      }

      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // ignore
      }

      setStep('sealing');
      window.setTimeout(() => onSealed(json.letterId), 1650);
    } catch {
      setSendError('Network error while sealing your photo strip.');
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="cotton-paper" style={{ padding: 40, textAlign: 'center', maxWidth: 520, margin: '24px auto' }}>
        Fetching Day {dayIndex} from the postbag…
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="cotton-paper" style={{ padding: 32, textAlign: 'center', maxWidth: 520, margin: '24px auto' }}>
        <p style={{ color: '#8E1F24', marginTop: 0 }}>{error || 'Door is locked.'}</p>
        <button type="button" className="btn-paper" onClick={onBack} aria-label="Back to Advent house">
          ← Return to Advent House
        </button>
      </div>
    );
  }

  // Day 14 Finale: Together Split-Half Photo Booth (no letter writing required!)
  if (data.prompt.photoBoothMode === 'duo') {
    return (
      <PhotoBoothStudio
        mode="duo"
        roomCode={roomCode}
        dayIndex={dayIndex}
        authorName={authorName}
        partnerName={partnerName}
        dateLabel={sendDateLabel}
        onBack={onBack}
        onCompleteDuo={onBack}
      />
    );
  }

  if (showDrawAnim) {
    return <StockingDrawAnimation dayIndex={dayIndex} onComplete={finishDrawAnimation} />;
  }

  if (data.status === 'sealed') {
    return (
      <div style={{ maxWidth: 620, margin: '10px auto', width: '100%' }}>
        <button type="button" className="btn-paper" onClick={onBack} style={{ marginBottom: 16 }}>
          ← Return to Advent House
        </button>
        <div className="velvet-envelope">
          <div className="cotton-paper" style={{ padding: '28px 32px', textAlign: 'center' }}>
            <div className="font-mono" style={{ fontSize: '0.78rem', color: '#8E1F24', letterSpacing: 1.6 }}>
              DAY {String(dayIndex).padStart(2, '0')} · SEALED IN CRIMSON WAX
            </div>
            <h2 style={{ margin: '8px 0 14px', fontSize: '1.65rem' }}>
              Your Stamp Hangs on the Tree
            </h2>
            {data.stampUrl && (
              <img
                src={data.stampUrl}
                alt={`Your Day ${dayIndex} stamp`}
                style={{
                  width: 190,
                  display: 'block',
                  margin: '8px auto 16px',
                  filter: 'drop-shadow(0 8px 18px rgba(24,16,12,0.2))',
                }}
              />
            )}
            <p style={{ margin: '0 0 8px', color: '#5E5046' }}>
              {data.wordCount} words sealed safely inside the envelope.
              {data.sealedAt && (
                <>
                  {' '}
                  <span className="font-mono" style={{ fontSize: '0.84rem', color: '#7A685B' }}>
                    (Sent{' '}
                    {new Intl.DateTimeFormat('en-US', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: false,
                    }).format(new Date(data.sealedAt))}
                    )
                  </span>
                </>
              )}
            </p>
            <p style={{ margin: 0, color: '#1C4B3F', fontSize: '0.94rem' }}>
              {data.solvedByPartner
                ? 'Your penfriend has opened this letter! You may re-read it in the Letter Album.'
                : 'No peeking — you will be able to re-read your letter once your penfriend unseals it after Christmas.'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (step === 'sealing') {
    return (
      <div className="velvet-envelope" style={{ maxWidth: 560, margin: '24px auto', textAlign: 'center' }}>
        <div className="cotton-paper" style={{ padding: '36px 28px' }}>
          <div
            className="animate-wax-pop"
            style={{
              width: 82,
              height: 82,
              borderRadius: '50%',
              background: '#8E1F24',
              margin: '0 auto 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#E8CA82',
              fontSize: '1.9rem',
              boxShadow: '0 8px 18px rgba(111, 21, 26, 0.35)',
            }}
          >
            ✦
          </div>
          <h2 style={{ margin: '0 0 8px', fontSize: '1.7rem', color: '#8E1F24' }}>
            Sealed &amp; Dispatched
          </h2>
          <p style={{ margin: '0 0 14px', color: '#5E5046' }}>
            Hanging your Day {dayIndex} ornament on the shared Christmas tree…
          </p>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <PuppyMascot pose="celebrate" hat="santa" size={126} />
          </div>
        </div>
      </div>
    );
  }

  const timerMins = Math.floor(secondsLeft / 60);
  const timerSecs = secondsLeft % 60;

  const handleTopBack = () => {
    if (step === 'stamp') {
      setStep(requiresQuiz ? 'quiz' : 'write');
    } else if (step === 'quiz') {
      setStep('write');
    } else {
      onBack();
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Top toolbar row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <button
          type="button"
          className="btn-paper"
          onClick={handleTopBack}
          aria-label="Go back a step"
        >
          ← {step === 'stamp' ? (requiresQuiz ? 'Back to Reading Check' : 'Back to Letter') : step === 'quiz' ? 'Back to Letter' : 'Back to Advent House'}
        </button>

        {/* Step breadcrumb */}
        <div className="font-mono" style={{ fontSize: '0.78rem', color: '#F6F1E4', letterSpacing: 1.1 }}>
          <span style={{ color: step === 'write' ? '#E8CA82' : 'rgba(246,241,228,0.6)' }}>
            01 · WRITE
          </span>
          {requiresQuiz && (
            <>
              <span style={{ margin: '0 8px', opacity: 0.45 }}>—</span>
              <span style={{ color: step === 'quiz' ? '#E8CA82' : 'rgba(246,241,228,0.6)' }}>
                02 · READING CHECK
              </span>
            </>
          )}
          <span style={{ margin: '0 8px', opacity: 0.45 }}>—</span>
          <span style={{ color: step === 'stamp' ? '#E8CA82' : 'rgba(246,241,228,0.6)' }}>
            {requiresQuiz ? '03' : '02'} · {data.prompt.photoBoothMode === 'solo' ? 'PHOTO BOOTH 📸' : 'STAMP & SEAL'}
          </span>
        </div>

        {step === 'write' && (
          <button
            type="button"
            className={secondsLeft === 0 ? 'btn-gold' : 'btn-paper'}
            onClick={() => {
              if (secondsLeft === 0) {
                setSecondsLeft(timeMinutes * 60);
                setTimerRunning(false);
              } else {
                setTimerRunning((r) => !r);
              }
            }}
            aria-label={`Toggle optional ${timeMinutes}-minute writing timer`}
          >
            <span className="font-mono">
              {String(timerMins).padStart(2, '0')}:{String(timerSecs).padStart(2, '0')}
            </span>
            <span>{secondsLeft === 0 ? '· Time’s up' : timerRunning ? 'Pause' : `Start ${timeMinutes}m Timer`}</span>
          </button>
        )}
      </div>

      {secondsLeft === 0 && step === 'write' && (
        <div className="cotton-paper" style={{ padding: '12px 18px', textAlign: 'center', background: '#F6E8C3' }}>
          {timeMinutes} minutes have passed — take all the quiet time you need, your desk stays open.
        </div>
      )}

      {step === 'write' ? (
        <div className="spread-desk">
          {/* Left Column: Exam-paper prompt + collapsible Exam tips + Day 1 lie picker */}
          <div className="cotton-paper" style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <span className="paperclip-pin" aria-hidden="true" />

            <PromptCard
              prompt={data.prompt}
              compact
              onDarkBg={false}
              showTips
              onInsertPhrase={handleInsertPhrase}
            />

            {/* Day 1 Three Truths & One Lie */}
            {dayIndex === 1 && (
              <section
                aria-label="Day 1 three truths and one lie"
                style={{ borderTop: '1px dashed rgba(139,123,109,0.4)', paddingTop: 14 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span className="font-mono" style={{ fontSize: '0.74rem', color: '#8E1F24', letterSpacing: 1.4 }}>
                    DAY 1 · 3 TRUTHS &amp; 1 LIE
                  </span>
                  <span
                    className="font-mono"
                    style={{
                      fontSize: '0.72rem',
                      color: lieIndex === null ? '#8E1F24' : '#1C4B3F',
                      fontWeight: 700,
                    }}
                  >
                    {lieIndex === null ? 'Pick 1 lie ↓' : `Fact #${lieIndex + 1} is the lie ✓`}
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  {[0, 1, 2, 3].map((idx) => (
                    <div key={idx} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <button
                        type="button"
                        onClick={() => setLieIndex(idx)}
                        aria-label={`Mark fact ${idx + 1} as the lie`}
                        aria-pressed={lieIndex === idx}
                        className={lieIndex === idx ? 'btn-crimson' : 'btn-paper'}
                        style={{ padding: '5px 10px', fontSize: '0.76rem', whiteSpace: 'nowrap', minWidth: 92 }}
                      >
                        {lieIndex === idx ? 'THE LIE ✦' : `Mark Lie #${idx + 1}`}
                      </button>
                      <input
                        type="text"
                        value={lieFacts[idx] || ''}
                        onChange={(e) => {
                          const next = [...lieFacts];
                          next[idx] = e.target.value;
                          setLieFacts(next);
                        }}
                        placeholder={`Fact #${idx + 1} summary`}
                        className="stationery-input"
                        style={{ fontSize: '0.86rem', minHeight: 40 }}
                      />
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Compact Progress & Puppy inline footer */}
            <div
              style={{
                borderTop: '1px dashed rgba(139,123,109,0.4)',
                paddingTop: 14,
                display: 'flex',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <PuppyMascot
                pose={readyForNextFromWrite ? 'celebrate' : 'sign'}
                hat="beanie"
                withBird={false}
                signText={puppySignText}
                size={92}
              />
              <div style={{ flex: 1, fontSize: '0.9rem', lineHeight: 1.55 }}>
                <div style={{ color: wordsRemaining === 0 ? '#2E6A4E' : '#C8443C', fontWeight: 700 }}>
                  {wordsRemaining === 0 ? '✓' : '○'} {wordCount} / {minWords} words
                </div>
                {dayIndex === 1 && (
                  <div style={{ color: day1LieReady ? '#2E6A4E' : '#C8443C', fontWeight: day1LieReady ? 500 : 700 }}>
                    {day1LieReady ? '✓' : '○'} Mark 1 fact as the lie
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column (Wide): Letter Pad */}
          <section className="velvet-envelope" aria-label="Letter writing desk" style={{ padding: '24px 24px 28px' }}>
            <div className="cotton-paper" style={{ padding: '26px 30px 28px', borderRadius: 10 }}>
              <div
                className="font-mono"
                style={{
                  position: 'absolute',
                  top: 16,
                  right: 20,
                  background: '#EFE7D6',
                  color: '#8E1F24',
                  padding: '5px 12px',
                  fontSize: '0.78rem',
                  transform: 'rotate(-2deg)',
                  border: '1px dashed rgba(142, 31, 36, 0.35)',
                }}
              >
                From: {authorName}
              </div>

              {/* Word counter + autosave status */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
                <span
                  className="font-mono"
                  style={{
                    fontSize: '0.9rem',
                    fontWeight: 700,
                    color: wordCount >= minWords ? '#1C4B3F' : '#8E1F24',
                    background: wordCount >= minWords ? '#E7F0EA' : '#FBECEB',
                    padding: '4px 12px',
                    borderRadius: 999,
                  }}
                >
                  {wordCount} / {minWords} words
                </span>
                <span className="font-mono" style={{ fontSize: '0.76rem', color: '#8B7B6D' }}>
                  {saveNote || 'Auto-saves every 10s'}
                </span>
              </div>

              {/* Pre-filled greeting line */}
              {data.prompt.greeting && (
                <div
                  className="font-mono"
                  style={{
                    borderBottom: '1px solid rgba(139, 123, 109, 0.35)',
                    paddingBottom: 10,
                    marginBottom: 12,
                    fontSize: '1.08rem',
                    color: '#8E1F24',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  {isObjectGreeting ? (
                    <>
                      <span>Dear</span>
                      <input
                        type="text"
                        value={objectName}
                        onChange={(e) => setObjectName(e.target.value)}
                        placeholder="my trusty kettle"
                        aria-label="Object name for greeting"
                        className="stationery-input font-mono"
                        style={{ maxWidth: 280, color: '#8E1F24' }}
                      />
                      <span>,</span>
                    </>
                  ) : data.prompt.greetingEditable ? (
                    <input
                      type="text"
                      value={greeting}
                      onChange={(e) => setGreeting(e.target.value)}
                      aria-label="Greeting line"
                      className="stationery-input font-mono"
                      style={{ maxWidth: 320, color: '#8E1F24' }}
                    />
                  ) : (
                    <span>{effectiveGreeting}</span>
                  )}
                </div>
              )}

              <textarea
                ref={textareaRef}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                disabled={!data.writingAllowed}
                placeholder={`Write your response in English here… (at least ${minWords} words)`}
                aria-label="Letter body in English"
                rows={13}
                className="letter-lines"
                style={{
                  width: '100%',
                  border: 'none',
                  outline: 'none',
                  padding: '2px 6px 0',
                  fontSize: '1.18rem',
                  lineHeight: '36px',
                  color: '#382E28',
                  resize: 'vertical',
                  minHeight: 432,
                }}
              />

              {/* Bottom action bar */}
              <div
                style={{
                  marginTop: 16,
                  paddingTop: 14,
                  borderTop: '1px dashed rgba(139, 123, 109, 0.45)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 12,
                }}
              >
                <span style={{ fontSize: '0.92rem', fontWeight: 700, color: readyForNextFromWrite ? '#2E6A4E' : '#C8443C' }}>
                  {readyForNextFromWrite
                    ? requiresQuiz
                      ? '✓ Ready! Create 1 reading check question next.'
                      : '✓ Ready! Draw your stamp next.'
                    : wordsRemaining > 0
                      ? `${wordsRemaining} words to go`
                      : 'Mark 1 lie on the left'}
                </span>
                <button
                  type="button"
                  className="btn-crimson"
                  disabled={!readyForNextFromWrite || !data.writingAllowed}
                  onClick={() => setStep(requiresQuiz ? 'quiz' : 'stamp')}
                  aria-label={requiresQuiz ? 'Proceed to reading check' : 'Proceed to draw crayon stamp'}
                >
                  {requiresQuiz ? 'Next: Reading Check →' : 'Next: Draw Crayon Stamp →'}
                </button>
              </div>
            </div>
          </section>
        </div>
      ) : step === 'quiz' ? (
        <ReadingCheckBuilder
          letterBody={body.trim()}
          question={quizQuestion}
          setQuestion={setQuizQuestion}
          options={quizOptions}
          setOptions={setQuizOptions}
          correctIndex={quizCorrectIndex}
          setCorrectIndex={setQuizCorrectIndex}
          evidenceRange={quizEvidence}
          setEvidenceRange={setQuizEvidence}
          onBack={() => setStep('write')}
          onNext={() => setStep('stamp')}
          nextLabel={data.prompt.photoBoothMode === 'solo' ? 'Next: Photo Booth 📸 →' : 'Next: Draw Stamp →'}
        />
      ) : data.prompt.photoBoothMode === 'solo' ? (
        /* Solo Photo Booth Days (Day 5 & Day 10): 4 poses + holiday stickers, NO crayon drawing & NO secret word! */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {sendError && (
            <div role="alert" style={{ textAlign: 'center', color: '#FFD2CC', fontWeight: 700 }}>
              {sendError}
            </div>
          )}
          <PhotoBoothStudio
            mode="solo"
            roomCode={roomCode}
            dayIndex={dayIndex}
            authorName={authorName}
            partnerName={partnerName}
            dateLabel={sendDateLabel}
            onCompleteSolo={handleSoloPhotoBoothSeal}
          />
        </div>
      ) : (
        /* Step 3 (or Step 2 on Day 1): Crayon Stamp Atelier */
        <CrayonCanvas
          ref={canvasRef}
          dayIndex={dayIndex}
          onStrokeChange={setHasDrawn}
          sidebarFooter={
            <div style={{ borderTop: '1px dashed rgba(139,123,109,0.4)', paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <label
                  htmlFor="secret-word-input"
                  style={{ display: 'block', fontSize: '1rem', fontWeight: 800, marginBottom: 6, color: '#382E28' }}
                >
                  Secret word on your stamp
                </label>
                <input
                  id="secret-word-input"
                  type="text"
                  maxLength={30}
                  value={secretWord}
                  onChange={(e) => setSecretWord(e.target.value)}
                  placeholder="e.g. Snowman"
                  className="stationery-input"
                  style={{ fontSize: '1.08rem', fontWeight: 700 }}
                />
              </div>

              {sendError && (
                <div role="alert" style={{ color: '#C8443C', fontSize: '0.92rem', fontWeight: 700 }}>
                  {sendError}
                </div>
              )}

              <button
                type="button"
                className="btn-crimson"
                disabled={sending || !hasDrawn || !secretWord.trim() || !quizValidation.ok}
                onClick={handleStampAndSend}
                style={{ width: '100%', padding: '12px 18px', fontSize: '1.08rem' }}
                aria-label="Stamp and send letter"
              >
                {sending ? 'Sealing…' : 'Stamp & Send ✦'}
              </button>
            </div>
          }
        />
      )}
    </div>
  );
}
