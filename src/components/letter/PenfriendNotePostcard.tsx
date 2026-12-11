'use client';

import React from 'react';
import { MAX_THANKS_CHARS, MIN_REPORT_COMMENT_WORDS } from '@/lib/config';
import type { ReactionStickerId, ReportRecord } from '@/lib/types';
import { ReactionSticker, STICKER_META } from '../illustrations/ReactionStickers';

const PLAYFUL_CRITERIA = [
  { key: 'ta', label: 'Story & Vibe ✨' },
  { key: 'cc', label: 'Cozy Flow ☕' },
  { key: 'lr', label: 'Fun Words 🎨' },
  { key: 'gra', label: 'Smooth English 🌿' },
] as const;

interface PenfriendNotePostcardProps {
  canWriteReport: boolean;
  readingCheckLocked?: boolean;
  authorReadingSummary?: string | null;
  isAuthor: boolean;
  authorName: string;
  body: string;
  report: ReportRecord | null;
  ta: number;
  setTa: (v: number) => void;
  cc: number;
  setCc: (v: number) => void;
  lr: number;
  setLr: (v: number) => void;
  gra: number;
  setGra: (v: number) => void;
  overallScore: number;
  favRange: { start: number; end: number } | null;
  comment: string;
  setComment: (v: string) => void;
  commentWords: number;
  sticker: ReactionStickerId | null;
  setSticker: (v: ReactionStickerId | null) => void;
  submittingReport: boolean;
  reportError: string | null;
  onSubmitReport: (e: React.FormEvent) => void;
  thanksInput: string;
  setThanksInput: (v: string) => void;
  sendingThanks: boolean;
  onSubmitThanks: (e: React.FormEvent) => void;
}

/**
 * Playful Penfriend Note reply postcard (form when reader hasn't submitted yet,
 * or stamped keepsake postcard with optional one-time author thank-you note).
 */
export function PenfriendNotePostcard({
  canWriteReport,
  readingCheckLocked = false,
  authorReadingSummary = null,
  isAuthor,
  authorName,
  body,
  report,
  ta,
  setTa,
  cc,
  setCc,
  lr,
  setLr,
  gra,
  setGra,
  overallScore,
  favRange,
  comment,
  setComment,
  commentWords,
  sticker,
  setSticker,
  submittingReport,
  reportError,
  onSubmitReport,
  thanksInput,
  setThanksInput,
  sendingThanks,
  onSubmitThanks,
}: PenfriendNotePostcardProps) {
  const sliderVals = [
    { ...PLAYFUL_CRITERIA[0], val: ta, set: setTa },
    { ...PLAYFUL_CRITERIA[1], val: cc, set: setCc },
    { ...PLAYFUL_CRITERIA[2], val: lr, set: setLr },
    { ...PLAYFUL_CRITERIA[3], val: gra, set: setGra },
  ];

  if (canWriteReport && readingCheckLocked) {
    return (
      <section
        className="cotton-paper"
        aria-label="Penfriend note locked"
        style={{ padding: '24px 22px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 10 }}
      >
        <div className="font-display" style={{ fontSize: '1.45rem', color: '#C8443C' }}>
          Penfriend Note
        </div>
        <p style={{ margin: 0, color: '#5E5046', fontSize: '0.98rem', fontWeight: 700 }}>
          Answer the Reading check first to unlock your reply postcard ✦
        </p>
      </section>
    );
  }

  if (canWriteReport) {
    return (
      <form
        onSubmit={onSubmitReport}
        className="cotton-paper"
        aria-label="Penfriend note form"
        style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="font-display" style={{ fontSize: '1.55rem', color: '#C8443C' }}>
            Penfriend Note
          </div>
          <div
            style={{
              border: '1.8px solid #2E6A4E',
              color: '#2E6A4E',
              borderRadius: 6,
              padding: '3px 7px',
              fontSize: '0.68rem',
              fontWeight: 800,
              transform: 'rotate(-5deg)',
              textAlign: 'center',
              lineHeight: 1.15,
            }}
          >
            NORTH POLE
            <br />
            APPROVED
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {sliderVals.map((item) => (
            <div key={item.key}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.98rem', fontWeight: 700 }}>
                <label htmlFor={`slider-${item.key}`}>{item.label}</label>
                <span style={{ color: '#C8443C' }}>❄ {item.val.toFixed(1)}</span>
              </div>
              <input
                id={`slider-${item.key}`}
                type="range"
                min={1}
                max={9}
                step={0.5}
                value={item.val}
                onChange={(e) => item.set(Number(e.target.value))}
                style={{ width: '100%', accentColor: '#C8443C', height: 24 }}
              />
            </div>
          ))}

          <div
            style={{
              background: '#2E6A4E',
              color: '#FDFBF4',
              borderRadius: 12,
              padding: '10px 16px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <span style={{ fontSize: '0.96rem', fontWeight: 700 }}>Cozy Score</span>
            <strong className="font-display" style={{ fontSize: '1.75rem', color: '#F5D76E' }}>
              {overallScore.toFixed(1)}
            </strong>
          </div>
        </div>

        <div
          style={{
            background: favRange ? '#F5E4B2' : '#F6F1E4',
            borderRadius: 10,
            padding: '9px 12px',
            fontSize: '0.92rem',
            color: '#382E28',
          }}
        >
          {favRange ? (
            <span>✦ “{body.slice(favRange.start, favRange.end)}”</span>
          ) : (
            <span style={{ color: '#7A685B' }}>✦ Tap a favourite line in the letter</span>
          )}
        </div>

        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: 4 }}>
            <label htmlFor="report-comment" style={{ fontWeight: 700 }}>Your reply</label>
            <span style={{ color: commentWords >= MIN_REPORT_COMMENT_WORDS ? '#2E6A4E' : '#C8443C', fontWeight: 700 }}>
              {commentWords}/{MIN_REPORT_COMMENT_WORDS} words
            </span>
          </div>
          <textarea
            id="report-comment"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="What made you smile?"
            rows={4}
            className="stationery-input"
            style={{ minHeight: 104, resize: 'vertical' }}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
          {STICKER_META.map((s) => {
            const active = sticker === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSticker(active ? null : s.id)}
                aria-label={s.label}
                title={s.label}
                aria-pressed={active}
                style={{
                  background: active ? '#F5E4B2' : '#F6F1E4',
                  border: active ? '2px solid #C8443C' : '1px solid rgba(139,123,109,0.28)',
                  borderRadius: 10,
                  padding: 6,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <ReactionSticker id={s.id} size={36} />
              </button>
            );
          })}
        </div>

        {reportError && (
          <div role="alert" style={{ color: '#C8443C', fontSize: '0.9rem', fontWeight: 700 }}>
            {reportError}
          </div>
        )}

        <button
          type="submit"
          className="btn-pine"
          disabled={submittingReport || !favRange || commentWords < MIN_REPORT_COMMENT_WORDS}
          style={{ width: '100%', padding: '12px 20px', fontSize: '1.1rem' }}
        >
          {submittingReport ? 'Sending…' : 'Send Note ✦'}
        </button>
      </form>
    );
  }

  if (report) {
    return (
      <section
        className="cotton-paper"
        aria-label="Penfriend note"
        style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div className="font-display" style={{ fontSize: '1.5rem', color: '#C8443C' }}>
              Penfriend Note
            </div>
            <div style={{ fontSize: '0.84rem', color: '#7A685B' }}>
              {new Date(report.created_at).toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
              })}
            </div>
          </div>
          {report.sticker && <ReactionSticker id={report.sticker} size={46} />}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 8,
            background: '#F6F1E4',
            padding: 12,
            borderRadius: 12,
            fontSize: '0.94rem',
          }}
        >
          <div>Story &amp; Vibe: <strong>{report.ta.toFixed(1)}</strong></div>
          <div>Cozy Flow: <strong>{report.cc.toFixed(1)}</strong></div>
          <div>Fun Words: <strong>{report.lr.toFixed(1)}</strong></div>
          <div>Smooth English: <strong>{report.gra.toFixed(1)}</strong></div>
          <div
            style={{
              gridColumn: '1 / -1',
              borderTop: '1px dashed rgba(139,123,109,0.4)',
              paddingTop: 8,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              color: '#2E6A4E',
            }}
          >
            <span style={{ fontWeight: 700 }}>Cozy Score</span>
            <strong className="font-display" style={{ fontSize: '1.5rem' }}>
              {report.overall.toFixed(1)}
            </strong>
          </div>
        </div>

        <p style={{ margin: 0, fontSize: '1rem', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
          “{report.comment}”
        </p>

        {authorReadingSummary && (
          <div
            style={{
              background: '#F6F1E4',
              border: '1px dashed rgba(139,123,109,0.45)',
              borderRadius: 10,
              padding: '8px 12px',
              fontSize: '0.9rem',
              fontWeight: 700,
              color: '#382E28',
            }}
          >
            {authorReadingSummary}
          </div>
        )}

        {report.thanks_text ? (
          <div style={{ background: '#E7F0EA', borderRadius: 10, padding: '10px 14px', fontSize: '0.95rem' }}>
            <strong style={{ color: '#2E6A4E' }}>{authorName}: </strong>
            {report.thanks_text}
          </div>
        ) : isAuthor ? (
          <form onSubmit={onSubmitThanks} style={{ display: 'flex', gap: 8 }}>
            <input
              id="thanks-reply"
              type="text"
              maxLength={MAX_THANKS_CHARS}
              value={thanksInput}
              onChange={(e) => setThanksInput(e.target.value)}
              placeholder="Say thank you…"
              className="stationery-input"
            />
            <button type="submit" className="btn-pine" disabled={sendingThanks || !thanksInput.trim()}>
              Send
            </button>
          </form>
        ) : null}
      </section>
    );
  }

  return (
    <div className="cotton-paper" style={{ padding: 24, textAlign: 'center', color: '#6E5E52' }}>
      Opened! Waiting for their note ✦
    </div>
  );
}
