'use client';

import React from 'react';
import { MAX_THANKS_CHARS, MIN_REPORT_COMMENT_WORDS } from '@/lib/config';
import type { ReportRecord } from '@/lib/types';

interface PenfriendNotePostcardProps {
  canWriteReport: boolean;
  readingCheckLocked?: boolean;
  authorReadingSummary?: string | null;
  isAuthor: boolean;
  authorName: string;
  report: ReportRecord | null;
  comment: string;
  setComment: (v: string) => void;
  commentWords: number;
  submittingReport: boolean;
  reportError: string | null;
  onSubmitReport: (e: React.FormEvent) => void;
  thanksInput: string;
  setThanksInput: (v: string) => void;
  sendingThanks: boolean;
  onSubmitThanks: (e: React.FormEvent) => void;
}

/**
 * Simple, warm text-only reply postcard (no band sliders or required highlights).
 */
export function PenfriendNotePostcard({
  canWriteReport,
  readingCheckLocked = false,
  authorReadingSummary = null,
  isAuthor,
  authorName,
  report,
  comment,
  setComment,
  commentWords,
  submittingReport,
  reportError,
  onSubmitReport,
  thanksInput,
  setThanksInput,
  sendingThanks,
  onSubmitThanks,
}: PenfriendNotePostcardProps) {
  if (canWriteReport && readingCheckLocked) {
    return (
      <section
        className="cotton-paper"
        aria-label="Reply locked"
        style={{ padding: '24px 22px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 10 }}
      >
        <div className="font-display" style={{ fontSize: '1.45rem', color: '#C8443C' }}>
          Reply Note
        </div>
        <p style={{ margin: 0, color: '#5E5046', fontSize: '0.96rem', fontWeight: 700 }}>
          Answer the Reading check first to write your reply ✦
        </p>
      </section>
    );
  }

  if (canWriteReport) {
    return (
      <form
        onSubmit={onSubmitReport}
        className="cotton-paper"
        aria-label="Reply note form"
        style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 12 }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="font-display" style={{ fontSize: '1.5rem', color: '#C8443C' }}>
            Write a Reply
          </div>
          <span
            className="font-mono"
            style={{
              fontSize: '0.8rem',
              color: commentWords >= MIN_REPORT_COMMENT_WORDS ? '#2E6A4E' : '#8A7464',
              fontWeight: 700,
            }}
          >
            {commentWords}w
          </span>
        </div>

        <textarea
          id="report-comment"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder={`Leave a warm note back for ${authorName}…`}
          aria-label="Your reply note"
          rows={5}
          className="stationery-input"
          style={{ minHeight: 132, resize: 'vertical', fontSize: '1rem', lineHeight: 1.55 }}
        />

        {reportError && (
          <div role="alert" style={{ color: '#C8443C', fontSize: '0.9rem', fontWeight: 700 }}>
            {reportError}
          </div>
        )}

        <button
          type="submit"
          className="btn-pine"
          disabled={submittingReport || commentWords < MIN_REPORT_COMMENT_WORDS}
          style={{ width: '100%', padding: '12px 20px', fontSize: '1.08rem' }}
        >
          {submittingReport ? 'Sending…' : 'Send Reply ✦'}
        </button>
      </form>
    );
  }

  if (report) {
    return (
      <section
        className="cotton-paper"
        aria-label="Penfriend reply"
        style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 12 }}
      >
        <div>
          <div className="font-display" style={{ fontSize: '1.5rem', color: '#C8443C' }}>
            Penfriend Reply
          </div>
          <div style={{ fontSize: '0.84rem', color: '#7A685B' }}>
            {new Date(report.created_at).toLocaleDateString('en-US', {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
            })}
          </div>
        </div>

        <p style={{ margin: 0, fontSize: '1.04rem', lineHeight: 1.65, whiteSpace: 'pre-wrap', color: '#2A211C' }}>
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
      Opened! Waiting for their reply ✦
    </div>
  );
}
