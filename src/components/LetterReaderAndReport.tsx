'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MIN_REPORT_COMMENT_WORDS } from '@/lib/config';
import { countWords } from '@/lib/rules';
import type {
  ClientPrompt,
  ClientReadingQuiz,
  ReportRecord,
} from '@/lib/types';
import { PromptCard } from './PromptCard';
import { LetterMiniGames } from './letter/LetterMiniGames';
import { PenfriendNotePostcard } from './letter/PenfriendNotePostcard';

interface LetterDetailPayload {
  id: string;
  dayIndex: number;
  authorId: string;
  authorName: string;
  isAuthor: boolean;
  sealedAt?: string | null;
  stampUrl: string | null;
  canRead: boolean;
  prompt: ClientPrompt | null;
  greeting: string;
  body: string;
  wordCount: number;
  secretPlain: string | null;
  pick: {
    id: string;
    pickDate: string;
    solvedAt: string | null;
    attempts: number;
    lieGuess: number | null;
    quizAnsweredAt?: number | null;
  } | null;
  day1Lie: {
    facts: string[];
    lieIndex: number | null;
    readerGuess: number | null;
  } | null;
  quiz?: ClientReadingQuiz | null;
  report: ReportRecord | null;
}

interface LetterReaderAndReportProps {
  letterId: string;
  onBack: () => void;
  onReportSubmitted?: () => void;
  onSnowBurst?: () => void;
}

export function LetterReaderAndReport({
  letterId,
  onBack,
  onReportSubmitted,
  onSnowBurst,
}: LetterReaderAndReportProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<LetterDetailPayload | null>(null);

  const [lieResult, setLieResult] = useState<{
    spotted: boolean;
    lieIndex: number;
    guessIndex: number;
    message: string;
  } | null>(null);

  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [quizError, setQuizError] = useState<string | null>(null);
  const [pendingScrollEvidence, setPendingScrollEvidence] = useState(false);
  const evidenceMarkRef = useRef<HTMLElement | null>(null);

  const [comment, setComment] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [thanksInput, setThanksInput] = useState('');
  const [sendingThanks, setSendingThanks] = useState(false);

  const loadLetter = () => {
    setLoading(true);
    setError(null);
    fetch(`/api/letters/${letterId}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Could not open letter.');
        return json as LetterDetailPayload;
      })
      .then((payload) => {
        if (!payload.canRead) {
          setError('This letter is still sealed.');
          return;
        }
        setDetail(payload);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load letter.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadLetter();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [letterId]);

  const commentWords = useMemo(() => countWords(comment), [comment]);

  const handleLieGuess = async (idx: number) => {
    if (!detail?.pick) return;
    const res = await fetch(`/api/picks/${detail.pick.id}/lie-guess`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guessIndex: idx }),
    });
    const json = await res.json();
    if (res.ok) {
      setLieResult(json);
      loadLetter();
    }
  };

  const handleQuizSubmit = async (displayIndex: number) => {
    setQuizError(null);
    setSubmittingQuiz(true);
    try {
      const res = await fetch(`/api/quiz/${letterId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ choice: displayIndex }),
      });
      const json = (await res.json()) as {
        error?: string;
        correct?: boolean;
        correctDisplayIndex?: number;
        evidence?: { start: number; end: number } | null;
      };
      if (!res.ok) {
        setQuizError(json.error || 'Could not submit answer.');
        return;
      }
      if (json.correct) {
        onSnowBurst?.();
      }
      if (json.evidence) {
        setPendingScrollEvidence(true);
      }
      loadLetter();
    } catch {
      setQuizError('Network error while checking answer.');
    } finally {
      setSubmittingQuiz(false);
    }
  };

  useEffect(() => {
    if (!pendingScrollEvidence) return;
    if (evidenceMarkRef.current) {
      evidenceMarkRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setPendingScrollEvidence(false);
    }
  }, [pendingScrollEvidence, detail]);

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setReportError(null);
    if (commentWords < MIN_REPORT_COMMENT_WORDS) {
      setReportError(`Write at least ${MIN_REPORT_COMMENT_WORDS} words in your reply.`);
      return;
    }
    setSubmittingReport(true);
    try {
      const res = await fetch(`/api/letters/${letterId}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ comment: comment.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setReportError(json.error || 'Could not send reply.');
        setSubmittingReport(false);
        return;
      }
      onReportSubmitted?.();
      loadLetter();
    } catch {
      setReportError('Network error.');
    } finally {
      setSubmittingReport(false);
    }
  };

  const submitThanks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail?.report || !thanksInput.trim()) return;
    setSendingThanks(true);
    try {
      const res = await fetch(`/api/reports/${detail.report.id}/thanks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: thanksInput.trim() }),
      });
      if (res.ok) {
        setThanksInput('');
        onReportSubmitted?.();
        loadLetter();
      }
    } finally {
      setSendingThanks(false);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: 48, textAlign: 'center', color: '#FDFBF4', fontSize: '1.2rem', fontWeight: 700 }}>
        Unfolding letter…
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="cotton-paper" style={{ padding: 28, textAlign: 'center', maxWidth: 460, margin: '24px auto' }}>
        <p style={{ color: '#C8443C', marginTop: 0 }}>{error || 'Not available.'}</p>
        <button type="button" className="btn-paper" onClick={onBack}>
          ← Back
        </button>
      </div>
    );
  }

  const canWriteReport = !detail.isAuthor && !detail.report;
  const readingCheckLocked = Boolean(
    !detail.isAuthor && detail.quiz && !detail.quiz.answered
  );
  const activeEvidence =
    detail.quiz?.answered && detail.quiz.evidence ? detail.quiz.evidence : null;

  const authorReadingSummary =
    detail.isAuthor && detail.quiz?.answered
      ? `Reading check: ${detail.quiz.readerName || 'Your penfriend'} chose ${detail.quiz.chosenLetter} ${detail.quiz.correct ? '✓' : '✗'}`
      : null;

  return (
    <div className="animate-letter-slide" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <button type="button" className="btn-paper" onClick={onBack} aria-label="Go back" style={{ alignSelf: 'flex-start' }}>
        ← Back
      </button>

      <div className="spread-reading">
        {/* LEFT COLUMN: Prompt + Letter Paper + Reading Check / Day 1 Lie */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {detail.prompt && <PromptCard prompt={detail.prompt} compact onDarkBg />}

          <article className="cotton-paper" style={{ padding: '26px 28px', borderRadius: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, marginBottom: 14 }}>
              <div>
                <div className="font-display" style={{ fontSize: '1.35rem', color: '#C8443C' }}>
                  Day {String(detail.dayIndex).padStart(2, '0')} · from {detail.authorName}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 4, fontSize: '0.88rem', color: '#7A685B' }}>
                  <span>{detail.wordCount} words</span>
                  {detail.sealedAt && (
                    <span className="font-mono" style={{ fontSize: '0.78rem' }}>
                      · Sent{' '}
                      {new Intl.DateTimeFormat('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: false,
                      }).format(new Date(detail.sealedAt))}
                    </span>
                  )}
                  {detail.secretPlain ? (
                    <span style={{ background: '#F4E6C0', color: '#382E28', padding: '1px 9px', borderRadius: 999, fontWeight: 700 }}>
                      ✦ {detail.secretPlain}
                    </span>
                  ) : detail.prompt?.photoBoothMode === 'solo' ? (
                    <span style={{ background: '#F4E6C0', color: '#382E28', padding: '1px 9px', borderRadius: 999, fontWeight: 700 }}>
                      📸 Photo Booth Strip
                    </span>
                  ) : null}
                </div>
              </div>
              {detail.stampUrl && (
                <img
                  src={detail.stampUrl}
                  alt={`Day ${detail.dayIndex} stamp`}
                  style={{ width: 92, flexShrink: 0, filter: 'drop-shadow(0 4px 8px rgba(30,20,14,0.22))' }}
                />
              )}
            </div>

            {detail.greeting && (
              <p className="font-display" style={{ margin: '0 0 6px', fontSize: '1.35rem', color: '#C8443C' }}>
                {detail.greeting}
              </p>
            )}

            <div
              className="letter-lines"
              style={{ padding: '2px 6px', fontSize: '1.12rem', lineHeight: '36px', whiteSpace: 'pre-wrap', color: '#382E28' }}
            >
              {renderEvidenceHighlightedBody(detail.body, activeEvidence, evidenceMarkRef)}
            </div>
          </article>

          <LetterMiniGames
            isAuthor={detail.isAuthor}
            quiz={detail.quiz}
            submittingQuiz={submittingQuiz}
            quizError={quizError}
            onQuizSubmit={handleQuizSubmit}
            day1Lie={detail.day1Lie}
            lieResult={lieResult}
            onLieGuess={handleLieGuess}
          />
        </div>

        {/* RIGHT COLUMN: Clean Text-Only Reply Postcard */}
        <aside>
          <PenfriendNotePostcard
            canWriteReport={canWriteReport}
            readingCheckLocked={readingCheckLocked}
            authorReadingSummary={authorReadingSummary}
            isAuthor={detail.isAuthor}
            authorName={detail.authorName}
            report={detail.report}
            comment={comment}
            setComment={setComment}
            commentWords={commentWords}
            submittingReport={submittingReport}
            reportError={reportError}
            onSubmitReport={submitReport}
            thanksInput={thanksInput}
            setThanksInput={setThanksInput}
            sendingThanks={sendingThanks}
            onSubmitThanks={submitThanks}
          />
        </aside>
      </div>
    </div>
  );
}

function renderEvidenceHighlightedBody(
  body: string,
  evidence: { start: number; end: number } | null,
  evidenceRef: React.MutableRefObject<HTMLElement | null>
) {
  if (!evidence || evidence.start < 0 || evidence.end <= evidence.start || evidence.end > body.length) {
    return body;
  }
  return (
    <>
      {body.slice(0, evidence.start)}
      <mark
        ref={(el) => {
          evidenceRef.current = el;
        }}
        style={{
          background: '#FFF1A8',
          borderBottom: '2px solid #D4A024',
          color: '#2A211C',
          padding: '1px 3px',
          borderRadius: 3,
        }}
      >
        {body.slice(evidence.start, evidence.end)}
      </mark>
      {body.slice(evidence.end)}
    </>
  );
}
