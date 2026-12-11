'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { MAX_CORRECTIONS, MIN_REPORT_COMMENT_WORDS } from '@/lib/config';
import { calculateOverallBand, countWords } from '@/lib/rules';
import type {
  ClientPrompt,
  CorrectionItem,
  ReactionStickerId,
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
    quizGuess?: number | null;
  } | null;
  day1Lie: {
    facts: string[];
    lieIndex: number | null;
    readerGuess: number | null;
  } | null;
  readingQuiz?: {
    question: string;
    options: [string, string, string];
    answerIndex: number | null;
    readerGuess: number | null;
  } | null;
  report: ReportRecord | null;
}

interface SentenceSpan {
  start: number;
  end: number;
  text: string;
}

function splitSentencesWithOffsets(text: string): SentenceSpan[] {
  const spans: SentenceSpan[] = [];
  const regex = /[^.!?\n]+(?:[.!?]+|\n|$)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const raw = match[0];
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const leadingSpaces = raw.indexOf(trimmed);
    const start = match.index + leadingSpaces;
    spans.push({ start, end: start + trimmed.length, text: trimmed });
  }
  if (spans.length === 0 && text.trim()) {
    spans.push({ start: 0, end: text.length, text });
  }
  return spans;
}

function splitWordTokensWithOffsets(
  text: string
): Array<{ start: number; end: number; text: string; isWord: boolean }> {
  const parts: Array<{ start: number; end: number; text: string; isWord: boolean }> = [];
  const regex = /(\S+|\s+)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    const token = m[0];
    parts.push({ start: m.index, end: m.index + token.length, text: token, isWord: /\S/.test(token) });
  }
  return parts;
}

interface LetterReaderAndReportProps {
  letterId: string;
  onBack: () => void;
  onReportSubmitted?: () => void;
}

export function LetterReaderAndReport({
  letterId,
  onBack,
  onReportSubmitted,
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

  const [quizResult, setQuizResult] = useState<{
    correct: boolean;
    guessIndex: number;
    answerIndex: number;
    message: string;
  } | null>(null);

  const [ta, setTa] = useState(7.5);
  const [cc, setCc] = useState(7.5);
  const [lr, setLr] = useState(7.5);
  const [gra, setGra] = useState(7.5);
  const [interactionMode, setInteractionMode] = useState<'favourite' | 'correction'>('favourite');
  const [favRange, setFavRange] = useState<{ start: number; end: number } | null>(null);
  const [corrections, setCorrections] = useState<
    Array<{ start: number; end: number; original: string; suggestion: string; note: string }>
  >([]);
  const [draftCorrectionTarget, setDraftCorrectionTarget] = useState<{
    start: number;
    end: number;
    original: string;
  } | null>(null);
  const [corrSuggestion, setCorrSuggestion] = useState('');
  const [corrNote, setCorrNote] = useState('');
  const [comment, setComment] = useState('');
  const [sticker, setSticker] = useState<ReactionStickerId | null>('heart_mitten');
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

  const sentences = useMemo(
    () => (detail?.body ? splitSentencesWithOffsets(detail.body) : []),
    [detail?.body]
  );

  const wordTokens = useMemo(
    () => (detail?.body ? splitWordTokensWithOffsets(detail.body) : []),
    [detail?.body]
  );

  const overallScore = useMemo(() => calculateOverallBand(ta, cc, lr, gra), [ta, cc, lr, gra]);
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

  const handleQuizGuess = async (idx: number) => {
    if (!detail?.pick) return;
    const res = await fetch(`/api/picks/${detail.pick.id}/quiz-guess`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guessIndex: idx }),
    });
    const json = await res.json();
    if (res.ok) {
      setQuizResult(json);
      loadLetter();
    }
  };

  const addCorrection = () => {
    if (!draftCorrectionTarget || !corrSuggestion.trim() || corrections.length >= MAX_CORRECTIONS) return;
    setCorrections((prev) => [
      ...prev,
      { ...draftCorrectionTarget, suggestion: corrSuggestion.trim(), note: corrNote.trim() },
    ]);
    setDraftCorrectionTarget(null);
    setCorrSuggestion('');
    setCorrNote('');
  };

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setReportError(null);
    if (!favRange) {
      setReportError('Tap a favourite sentence in the letter first.');
      return;
    }
    if (commentWords < MIN_REPORT_COMMENT_WORDS) {
      setReportError(`Write at least ${MIN_REPORT_COMMENT_WORDS} words in your note.`);
      return;
    }
    setSubmittingReport(true);
    try {
      const res = await fetch(`/api/letters/${letterId}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ta,
          cc,
          lr,
          gra,
          favouriteStart: favRange.start,
          favouriteEnd: favRange.end,
          corrections,
          comment: comment.trim(),
          sticker,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setReportError(json.error || 'Could not send note.');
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
  const activeFav = detail.report
    ? { start: detail.report.favourite_start, end: detail.report.favourite_end }
    : favRange;
  const activeCorrections: Array<
    CorrectionItem | { start: number; end: number; original: string; suggestion: string; note?: string }
  > = detail.report ? detail.report.corrections : corrections;

  return (
    <div className="animate-letter-slide" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <button type="button" className="btn-paper" onClick={onBack} aria-label="Go back" style={{ alignSelf: 'flex-start' }}>
        ← Back
      </button>

      <div className="spread-reading">
        {/* LEFT COLUMN: Prompt + Letter Paper + Mini-Games */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {detail.prompt && <PromptCard prompt={detail.prompt} compact onDarkBg />}

          <article className="cotton-paper" style={{ padding: '26px 28px', borderRadius: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, marginBottom: 14 }}>
              <div>
                <div className="font-display" style={{ fontSize: '1.35rem', color: '#C8443C' }}>
                  Day {String(detail.dayIndex).padStart(2, '0')} · from {detail.authorName}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4, fontSize: '0.88rem', color: '#7A685B' }}>
                  <span>{detail.wordCount} words</span>
                  {detail.secretPlain && (
                    <span style={{ background: '#F4E6C0', color: '#382E28', padding: '1px 9px', borderRadius: 999, fontWeight: 700 }}>
                      ✦ {detail.secretPlain}
                    </span>
                  )}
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

            {canWriteReport && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 12 }}>
                <button
                  type="button"
                  onClick={() => setInteractionMode('favourite')}
                  className={interactionMode === 'favourite' ? 'btn-gold' : 'btn-paper'}
                  style={{ padding: '4px 12px', fontSize: '0.86rem', minHeight: 34 }}
                >
                  ✦ Highlight Favourite Line
                </button>
                <button
                  type="button"
                  onClick={() => setInteractionMode('correction')}
                  className={interactionMode === 'correction' ? 'btn-pine' : 'btn-paper'}
                  style={{ padding: '4px 12px', fontSize: '0.86rem', minHeight: 34 }}
                >
                  ✎ Suggest Word ({corrections.length}/{MAX_CORRECTIONS})
                </button>
              </div>
            )}

            {detail.greeting && (
              <p className="font-display" style={{ margin: '0 0 6px', fontSize: '1.35rem', color: '#C8443C' }}>
                {detail.greeting}
              </p>
            )}

            <div
              className="letter-lines"
              style={{ padding: '2px 6px', fontSize: '1.12rem', lineHeight: '36px', whiteSpace: 'pre-wrap', color: '#382E28' }}
            >
              {canWriteReport && interactionMode === 'favourite' ? (
                sentences.map((s) => {
                  const isSelected = favRange?.start === s.start && favRange?.end === s.end;
                  return (
                    <span
                      key={`${s.start}-${s.end}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => setFavRange({ start: s.start, end: s.end })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setFavRange({ start: s.start, end: s.end });
                        }
                      }}
                      style={{
                        cursor: 'pointer',
                        background: isSelected ? '#F5DF98' : 'transparent',
                        borderRadius: 4,
                        padding: '1px 3px',
                        marginRight: 4,
                      }}
                    >
                      {s.text}{' '}
                    </span>
                  );
                })
              ) : canWriteReport && interactionMode === 'correction' ? (
                wordTokens.map((tok, i) => {
                  if (!tok.isWord) return <React.Fragment key={i}>{tok.text}</React.Fragment>;
                  const isMarked = corrections.some((c) => c.start === tok.start && c.end === tok.end);
                  return (
                    <span
                      key={i}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        if (corrections.length >= MAX_CORRECTIONS) return;
                        setDraftCorrectionTarget({ start: tok.start, end: tok.end, original: tok.text });
                        setCorrSuggestion(tok.text);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setDraftCorrectionTarget({ start: tok.start, end: tok.end, original: tok.text });
                          setCorrSuggestion(tok.text);
                        }
                      }}
                      style={{
                        cursor: 'pointer',
                        borderBottom: isMarked ? '2px solid #C8443C' : 'none',
                        background: isMarked ? '#F7D8D6' : 'transparent',
                        borderRadius: 3,
                      }}
                    >
                      {tok.text}
                    </span>
                  );
                })
              ) : (
                renderHighlightedBody(detail.body, activeFav)
              )}
            </div>

            {draftCorrectionTarget && (
              <div
                style={{
                  marginTop: 12,
                  background: '#F6F1E4',
                  border: '2px dashed #2E6A4E',
                  borderRadius: 12,
                  padding: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ fontSize: '0.92rem', color: '#2E6A4E', fontWeight: 700 }}>
                  Suggestion for “{draftCorrectionTarget.original}”
                </div>
                <input
                  type="text"
                  value={corrSuggestion}
                  onChange={(e) => setCorrSuggestion(e.target.value)}
                  placeholder="Better word or phrase"
                  className="stationery-input"
                />
                <input
                  type="text"
                  value={corrNote}
                  onChange={(e) => setCorrNote(e.target.value)}
                  placeholder="Short note (optional)"
                  className="stationery-input"
                />
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button type="button" className="btn-paper" onClick={() => setDraftCorrectionTarget(null)}>
                    Cancel
                  </button>
                  <button type="button" className="btn-pine" onClick={addCorrection}>
                    Save
                  </button>
                </div>
              </div>
            )}

            {activeCorrections.length > 0 && (
              <div style={{ marginTop: 14, borderLeft: '3px solid #E4B24A', paddingLeft: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
                {activeCorrections.map((c, idx) => (
                  <div key={idx} style={{ fontSize: '0.94rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span>
                      <del style={{ color: '#C8443C' }}>{c.original}</del> →{' '}
                      <strong style={{ color: '#2E6A4E' }}>{c.suggestion}</strong>
                      {c.note ? <em style={{ color: '#6E5E52' }}> — {c.note}</em> : null}
                    </span>
                    {canWriteReport && (
                      <button
                        type="button"
                        onClick={() => setCorrections((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={`Remove note ${idx + 1}`}
                        style={{ background: 'none', border: 'none', color: '#C8443C', minHeight: 28 }}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </article>

          <LetterMiniGames
            isAuthor={detail.isAuthor}
            readingQuiz={detail.readingQuiz}
            quizResult={quizResult}
            onQuizGuess={handleQuizGuess}
            day1Lie={detail.day1Lie}
            lieResult={lieResult}
            onLieGuess={handleLieGuess}
          />
        </div>

        {/* RIGHT COLUMN: Playful Penfriend Note Postcard */}
        <aside>
          <PenfriendNotePostcard
            canWriteReport={canWriteReport}
            isAuthor={detail.isAuthor}
            authorName={detail.authorName}
            body={detail.body}
            report={detail.report}
            ta={ta}
            setTa={setTa}
            cc={cc}
            setCc={setCc}
            lr={lr}
            setLr={setLr}
            gra={gra}
            setGra={setGra}
            overallScore={overallScore}
            favRange={favRange}
            comment={comment}
            setComment={setComment}
            commentWords={commentWords}
            sticker={sticker}
            setSticker={setSticker}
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

function renderHighlightedBody(body: string, fav: { start: number; end: number } | null) {
  if (!fav || fav.start < 0 || fav.end <= fav.start || fav.end > body.length) return body;
  return (
    <>
      {body.slice(0, fav.start)}
      <mark style={{ background: '#F5DF98', color: '#2A211C', padding: '1px 3px', borderRadius: 3 }}>
        {body.slice(fav.start, fav.end)}
      </mark>
      {body.slice(fav.end)}
    </>
  );
}
