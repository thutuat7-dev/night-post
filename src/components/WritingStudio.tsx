'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MIN_LETTER_WORDS } from '@/lib/config';
import { countWords } from '@/lib/rules';
import { compositeStampPng } from '@/lib/stampCompositor';
import type { ClientPrompt } from '@/lib/types';
import { CrayonCanvas, type CrayonCanvasHandle } from './CrayonCanvas';
import { PromptCard } from './PromptCard';
import { PuppyMascot } from './illustrations/PuppyMascot';
import { StockingDrawAnimation } from './illustrations/StockingDrawAnimation';

interface WritingStudioProps {
  roomCode: string;
  authorName: string;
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
    quiz?: {
      question: string;
      options: [string, string, string];
      answerIndex: number;
    } | null;
    updatedAt: string;
  } | null;
}

/**
 * True Desktop 2-Column Writing Desk (Step 1) + 2-Column Crayon Stamp Atelier (Step 2)
 * inspired by Refs 10 & 11 (open crimson envelope with speckled cotton letter sheet & brass clip).
 */
export function WritingStudio({
  roomCode,
  authorName,
  dayIndex,
  sendDateLabel,
  onBack,
  onSealed,
}: WritingStudioProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<DayApiPayload | null>(null);
  const [showDrawAnim, setShowDrawAnim] = useState(false);

  const [step, setStep] = useState<'write' | 'stamp' | 'sealing'>('write');

  const [greeting, setGreeting] = useState('');
  const [objectName, setObjectName] = useState('');
  const [body, setBody] = useState('');
  const [checklist, setChecklist] = useState<[boolean, boolean, boolean]>([false, false, false]);
  const [lieFacts, setLieFacts] = useState<string[]>(['', '', '', '']);
  const [lieIndex, setLieIndex] = useState<number | null>(null);
  const [quizQuestion, setQuizQuestion] = useState('');
  const [quizOptions, setQuizOptions] = useState<[string, string, string]>(['', '', '']);
  const [quizAnswerIndex, setQuizAnswerIndex] = useState<number>(0);
  const [saveNote, setSaveNote] = useState<string>('');

  const [timerRunning, setTimerRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(20 * 60);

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

        const alreadySeen =
          typeof window !== 'undefined' && window.localStorage.getItem(seenAnimKey) === '1';
        if (payload.status !== 'sealed' && !alreadySeen) {
          setShowDrawAnim(true);
        }

        let localDraft: {
          greeting?: string;
          objectName?: string;
          body?: string;
          checklist?: [boolean, boolean, boolean];
          lieIndex?: number | null;
          lieFacts?: string[];
          quiz?: { question: string; options: [string, string, string]; answerIndex: number } | null;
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
        if (payload.prompt.greetingEditable) {
          const extracted = chosenGreeting.replace(/^Dear\s+/i, '').replace(/,\s*$/, '').replace(/^___$/, '');
          setObjectName(useLocal ? localDraft?.objectName ?? extracted : extracted);
        }
        setBody(useLocal ? localDraft?.body || '' : payload.draft?.body || '');
        setChecklist(
          useLocal && localDraft?.checklist
            ? localDraft.checklist
            : payload.draft?.checklist || [false, false, false]
        );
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
          ]);
          setQuizAnswerIndex(restoredQuiz.answerIndex ?? 0);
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

  const effectiveGreeting = useMemo(() => {
    if (!data?.prompt.greeting) return '';
    if (data.prompt.greetingEditable) {
      return `Dear ${objectName.trim() || '___'},`;
    }
    return greeting || data.prompt.greeting;
  }, [data, greeting, objectName]);

  const wordCount = useMemo(
    () => countWords(body, effectiveGreeting),
    [body, effectiveGreeting]
  );

  const currentQuizPayload = useMemo(() => {
    const q = quizQuestion.trim();
    if (!q) return null;
    return {
      question: q,
      options: [quizOptions[0].trim(), quizOptions[1].trim(), quizOptions[2].trim()] as [
        string,
        string,
        string,
      ],
      answerIndex: quizAnswerIndex,
    };
  }, [quizQuestion, quizOptions, quizAnswerIndex]);

  useEffect(() => {
    if (!data || data.status === 'sealed' || !data.writingAllowed) return;
    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({
          greeting: effectiveGreeting,
          objectName,
          body,
          checklist,
          lieIndex,
          lieFacts,
          quiz: currentQuizPayload,
          updatedAt: Date.now(),
        })
      );
    } catch {
      // ignore
    }
  }, [data, storageKey, effectiveGreeting, objectName, body, checklist, lieIndex, lieFacts, currentQuizPayload]);

  const draftSnapshotRef = useRef({
    greeting: '',
    body: '',
    checklist: [false, false, false] as [boolean, boolean, boolean],
    lieIndex: null as number | null,
    lieFacts: ['', '', '', ''],
    quiz: null as { question: string; options: [string, string, string]; answerIndex: number } | null,
  });
  draftSnapshotRef.current = {
    greeting: effectiveGreeting,
    body,
    checklist,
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

  const allChecked = checklist[0] && checklist[1] && checklist[2];
  const day1LieReady = dayIndex !== 1 || (lieIndex !== null && lieIndex >= 0 && lieIndex <= 3);
  const wordsRemaining = Math.max(0, MIN_LETTER_WORDS - wordCount);
  const readyForStamp = wordCount >= MIN_LETTER_WORDS && allChecked && day1LieReady;

  const puppySignText =
    wordsRemaining > 0
      ? `${wordsRemaining} more words`
      : !allChecked
        ? 'Tick all 3'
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
          checklist,
          secretWord: trimmedSecret,
          stampDataUrl,
          lieIndex: dayIndex === 1 ? lieIndex : null,
          lieFacts: dayIndex === 1 ? lieFacts : null,
          quiz: currentQuizPayload,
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Top toolbar row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <button
          type="button"
          className="btn-paper"
          onClick={() => (step === 'stamp' ? setStep('write') : onBack())}
          aria-label={step === 'stamp' ? 'Back to writing desk' : 'Back to Advent house'}
        >
          ← {step === 'stamp' ? 'Back to Letter' : 'Back to Advent House'}
        </button>

        {/* Step breadcrumb */}
        <div className="font-mono" style={{ fontSize: '0.8rem', color: '#F6F1E4', letterSpacing: 1.2 }}>
          <span style={{ color: step === 'write' ? '#E8CA82' : 'rgba(246,241,228,0.6)' }}>
            01 · WRITE LETTER
          </span>
          <span style={{ margin: '0 10px', opacity: 0.45 }}>—</span>
          <span style={{ color: step === 'stamp' ? '#E8CA82' : 'rgba(246,241,228,0.6)' }}>
            02 · CRAYON STAMP &amp; SEAL
          </span>
        </div>

        {step === 'write' && (
          <button
            type="button"
            className={secondsLeft === 0 ? 'btn-gold' : 'btn-paper'}
            onClick={() => {
              if (secondsLeft === 0) {
                setSecondsLeft(20 * 60);
                setTimerRunning(false);
              } else {
                setTimerRunning((r) => !r);
              }
            }}
            aria-label="Toggle optional 20-minute writing timer"
          >
            <span className="font-mono">
              {String(timerMins).padStart(2, '0')}:{String(timerSecs).padStart(2, '0')}
            </span>
            <span>{secondsLeft === 0 ? '· Time’s up' : timerRunning ? 'Pause' : 'Start 20m Timer'}</span>
          </button>
        )}
      </div>

      {secondsLeft === 0 && step === 'write' && (
        <div className="cotton-paper" style={{ padding: '12px 18px', textAlign: 'center', background: '#F6E8C3' }}>
          Twenty minutes have passed — take all the quiet time you need, your desk stays open.
        </div>
      )}

      {step === 'write' ? (
        /* Desktop 2-Column Writing Desk (Clean unboxed 2-sheet spread, no stacked cards!) */
        <div className="spread-desk">
          {/* Left Column: ONE unified cotton-paper briefing sheet */}
          <div className="cotton-paper" style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 18 }}>
            <span className="paperclip-pin" aria-hidden="true" />

            {/* Prompt content inline on cream paper (dark ink!) */}
            <PromptCard prompt={data.prompt} compact onDarkBg={false} />

            {/* 3-Point Checklist */}
            <section aria-label="Checklist" style={{ borderTop: '1px dashed rgba(139,123,109,0.35)', paddingTop: 14 }}>
              <div style={{ fontSize: '0.88rem', color: '#C8443C', fontWeight: 800, marginBottom: 6 }}>
                Checklist (tick all 3)
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {data.prompt.bullets.map((bullet, idx) => (
                  <label
                    key={idx}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 10,
                      cursor: 'pointer',
                      minHeight: 36,
                      padding: '5px 4px',
                      borderRadius: 6,
                      background: checklist[idx] ? 'rgba(46, 106, 78, 0.08)' : 'transparent',
                      fontSize: '0.94rem',
                      lineHeight: 1.4,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checklist[idx]}
                      onChange={(e) => {
                        const next: [boolean, boolean, boolean] = [...checklist] as [
                          boolean,
                          boolean,
                          boolean,
                        ];
                        next[idx] = e.target.checked;
                        setChecklist(next);
                      }}
                      style={{ width: 18, height: 18, marginTop: 2, accentColor: '#2E6A4E', flexShrink: 0 }}
                    />
                    <span>{bullet}</span>
                  </label>
                ))}
              </div>
            </section>

            {/* NEW: Optional 1-Question Fun Reading Check for your penfriend! */}
            <section
              aria-label="Quick reading quiz"
              style={{ borderTop: '1px dashed rgba(139,123,109,0.35)', paddingTop: 14 }}
            >
              <div style={{ fontSize: '0.88rem', color: '#2E6A4E', fontWeight: 800, marginBottom: 6 }}>
                Reading Check Quiz (optional)
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                <input
                  type="text"
                  maxLength={200}
                  value={quizQuestion}
                  onChange={(e) => setQuizQuestion(e.target.value)}
                  placeholder="Ask 1 fun question about your letter…"
                  className="stationery-input"
                  style={{ fontSize: '0.92rem', minHeight: 38 }}
                />
                {quizQuestion.trim() && (
                  <>
                    {[0, 1, 2].map((idx) => (
                      <div key={idx} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <button
                          type="button"
                          onClick={() => setQuizAnswerIndex(idx)}
                          aria-label={`Mark option ${['A', 'B', 'C'][idx]} as correct`}
                          aria-pressed={quizAnswerIndex === idx}
                          className={quizAnswerIndex === idx ? 'btn-pine' : 'btn-paper'}
                          style={{ padding: '4px 10px', fontSize: '0.82rem', minWidth: 52, minHeight: 36 }}
                        >
                          {['A', 'B', 'C'][idx]} {quizAnswerIndex === idx ? '✓' : ''}
                        </button>
                        <input
                          type="text"
                          maxLength={120}
                          value={quizOptions[idx]}
                          onChange={(e) => {
                            const next: [string, string, string] = [...quizOptions] as [string, string, string];
                            next[idx] = e.target.value;
                            setQuizOptions(next);
                          }}
                          placeholder={`Choice ${['A', 'B', 'C'][idx]}`}
                          className="stationery-input"
                          style={{ fontSize: '0.9rem', minHeight: 36 }}
                        />
                      </div>
                    ))}
                  </>
                )}
              </div>
            </section>

            {/* Day 1 Three Truths & One Lie */}
            {dayIndex === 1 && (
              <section
                aria-label="Day 1 three truths and one lie"
                style={{ borderTop: '1px dashed rgba(139,123,109,0.4)', paddingTop: 16 }}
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
                pose={readyForStamp ? 'celebrate' : 'sign'}
                hat="beanie"
                withBird={false}
                signText={puppySignText}
                size={92}
              />
              <div style={{ flex: 1, fontSize: '0.84rem', lineHeight: 1.55 }}>
                <div style={{ color: wordsRemaining === 0 ? '#1C4B3F' : '#8E1F24' }}>
                  {wordsRemaining === 0 ? '✓' : '○'} {wordCount} / {MIN_LETTER_WORDS} words
                </div>
                <div style={{ color: allChecked ? '#1C4B3F' : '#8E1F24' }}>
                  {allChecked ? '✓' : '○'} All 3 checklist points
                </div>
                {dayIndex === 1 && (
                  <div style={{ color: day1LieReady ? '#1C4B3F' : '#8E1F24', fontWeight: day1LieReady ? 400 : 600 }}>
                    {day1LieReady ? '✓' : '○'} Mark 1 fact as the lie
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column (Wide): Open Deep-Crimson Envelope Letter Pad (Ref 11!) */}
          <section className="velvet-envelope" aria-label="Letter writing desk" style={{ padding: '24px 24px 28px' }}>
            <div className="cotton-paper" style={{ padding: '26px 30px 28px', borderRadius: 10 }}>
              {/* Torn "From: <name>" clipped slip top-right (Ref 11) */}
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
                    color: wordCount >= MIN_LETTER_WORDS ? '#1C4B3F' : '#8E1F24',
                    background: wordCount >= MIN_LETTER_WORDS ? '#E7F0EA' : '#FBECEB',
                    padding: '4px 12px',
                    borderRadius: 999,
                  }}
                >
                  {wordCount} / {MIN_LETTER_WORDS} words
                </span>
                <span className="font-mono" style={{ fontSize: '0.76rem', color: '#8B7B6D' }}>
                  {saveNote || 'Auto-saves every 10s'}
                </span>
              </div>

              {/* Pre-filled typewriter greeting line (Ref 11) */}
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
                  {data.prompt.greetingEditable ? (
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
                  ) : (
                    <span>{effectiveGreeting}</span>
                  )}
                </div>
              )}

              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                disabled={!data.writingAllowed}
                placeholder="Write your letter in English here… (at least 150 words)"
                aria-label="Letter body in English"
                rows={14}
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
                  minHeight: 468,
                }}
              />

              {/* Bottom action bar inside writing pad so it is immediately reachable */}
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
                <span className="font-mono" style={{ fontSize: '0.8rem', color: readyForStamp ? '#1C4B3F' : '#8E1F24' }}>
                  {readyForStamp
                    ? '✓ Ready! Draw your crayon stamp & set a secret word next.'
                    : wordsRemaining > 0
                      ? `${wordsRemaining} more words needed`
                      : !allChecked
                        ? 'Tick all 3 checklist points on the left'
                        : 'Click “Mark Lie” on 1 of your 4 Day 1 facts on the left'}
                </span>
                <button
                  type="button"
                  className="btn-crimson"
                  disabled={!readyForStamp || !data.writingAllowed}
                  onClick={() => setStep('stamp')}
                  aria-label="Proceed to draw crayon stamp"
                >
                  Next: Draw Crayon Stamp →
                </button>
              </div>
            </div>
          </section>
        </div>
      ) : (
        /* Step 2: Desktop 2-Column Crayon Stamp Atelier matching Day N's exact window shape */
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
                disabled={sending || !hasDrawn || !secretWord.trim()}
                onClick={handleStampAndSend}
                aria-label="Stamp and send letter"
                style={{ width: '100%', padding: '12px 20px', fontSize: '1.08rem' }}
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
