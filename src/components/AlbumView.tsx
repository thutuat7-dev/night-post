'use client';

import React, { useEffect, useState } from 'react';
import { downloadAlbumPdf } from '@/lib/pdfExport';
import type { ClientPrompt, ClientReadingQuiz, ReportRecord, StringColor } from '@/lib/types';
import { FireplaceFinale } from './illustrations/FireplaceFinale';
import { DispenserReveal } from './photobooth/DispenserReveal';

interface AlbumEntry {
  letterId: string;
  dayIndex: number;
  isMine: boolean;
  authorName: string;
  stringColor: StringColor;
  sealedAt: string | null;
  solvedAt: string | null;
  wordCount: number;
  stampUrl: string | null;
  thumbUrl: string | null;
  canRead: boolean;
  prompt: ClientPrompt | null;
  greeting: string | null;
  body: string | null;
  secretPlain: string | null;
  quiz?: ClientReadingQuiz | null;
  report: ReportRecord | null;
}

interface ReadingCheckStats {
  correct: number;
  total: number;
  byDay: Array<{ dayIndex: number; correct: boolean }>;
}

function formatSentTimestamp(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

interface DispatchLogItem {
  letterId: string;
  dayIndex: number;
  isMine: boolean;
  authorName: string;
  stringColor: StringColor;
  sealedAt: string;
  solvedAt: string | null;
  canRead: boolean;
}

interface AlbumResponse {
  me: { id: string; displayName: string; stringColor: StringColor };
  partner: { id: string; displayName: string; stringColor: StringColor } | null;
  entries: AlbumEntry[];
  dispatchLog?: DispatchLogItem[];
  duoPhotoStrip?: {
    stripUrl: string;
    completedAt: string | null;
  } | null;
  stats: {
    myTotalWords: number;
    partnerTotalWords: number;
    mySealedCount: number;
    partnerSealedCount: number;
    avgBands: { ta: number; cc: number; lr: number; gra: number; overall: number } | null;
    bandTimeline: Array<{
      dayIndex: number;
      ta: number;
      cc: number;
      lr: number;
      gra: number;
      overall: number;
    }>;
    favouriteLines: Array<{
      letterId: string;
      dayIndex: number;
      authorName: string;
      isMine: boolean;
      line: string;
    }>;
    myReadingCheck: ReadingCheckStats;
    partnerReadingCheck: ReadingCheckStats;
  };
  allCompleted: boolean;
}

interface AlbumViewProps {
  onOpenLetter: (letterId: string) => void;
}

/**
 * Wide Editorial Keepsake Album & IELTS Stats Gallery (Refs 1, 2, 5, 9).
 */
export function AlbumView({ onOpenLetter }: AlbumViewProps) {
  const [tab, setTab] = useState<'letters' | 'stats'>('letters');
  const [data, setData] = useState<AlbumResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    setLoading(true);
    fetch('/api/album')
      .then((r) => r.json())
      .then((json: AlbumResponse) => setData(json))
      .finally(() => setLoading(false));
  }, []);

  const handleDownloadPdf = async () => {
    if (!data || exporting) return;
    setExporting(true);
    try {
      const readable = data.entries.filter((e) => e.canRead && e.body);
      await downloadAlbumPdf(
        readable,
        data.me.displayName,
        data.partner?.displayName || 'Penfriend'
      );
    } finally {
      setExporting(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="cotton-paper" style={{ padding: 36, textAlign: 'center', maxWidth: 480, margin: '24px auto' }}>
        Opening your Night Post album…
      </div>
    );
  }

  const partnerOpened = data.entries.filter((e) => !e.isMine && e.canRead);
  const myLetters = data.entries.filter((e) => e.isMine);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {data.allCompleted && (
        <div>
          <FireplaceFinale
            meName={data.me.displayName}
            partnerName={data.partner?.displayName || 'Penfriend'}
          />
          <div style={{ textAlign: 'center' }}>
            <button
              type="button"
              className="btn-gold"
              disabled={exporting}
              onClick={handleDownloadPdf}
              aria-label="Download keepsake album as PDF"
              style={{ padding: '13px 28px', fontSize: '1.05rem' }}
            >
              {exporting ? 'Preparing your PDF keepsake…' : '✦ Download Keepsake Album (PDF)'}
            </button>
          </div>
        </div>
      )}

      {/* Clean editorial sub-tabs */}
      <div style={{ display: 'flex', gap: 10 }}>
        <button
          type="button"
          className={tab === 'letters' ? 'btn-gold' : 'btn-paper'}
          onClick={() => setTab('letters')}
          aria-pressed={tab === 'letters'}
        >
          Stamp &amp; Letter Collection ({data.entries.length})
        </button>
        <button
          type="button"
          className={tab === 'stats' ? 'btn-gold' : 'btn-paper'}
          onClick={() => setTab('stats')}
          aria-pressed={tab === 'stats'}
        >
          Stats &amp; Reading Check
        </button>
      </div>

      {tab === 'letters' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* Day 14 Together Photo Booth Strip keepsake */}
          {data.duoPhotoStrip?.stripUrl && (
            <section
              className="cotton-paper"
              style={{
                padding: '22px 24px',
                background: '#EDE8E0',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <div className="font-mono" style={{ fontSize: '0.78rem', color: '#8E1F24', letterSpacing: 1.5, fontWeight: 700 }}>
                ★ DAY 14 FINALE · OUR TOGETHER PHOTO STRIP ♥
              </div>
              <DispenserReveal
                stripUrl={data.duoPhotoStrip.stripUrl}
                heading="OUR STRIP"
                subtitle={`${data.me.displayName.toLowerCase()} & ${(data.partner?.displayName || 'penfriend').toLowerCase()}${data.duoPhotoStrip.completedAt ? ` · ${formatSentTimestamp(data.duoPhotoStrip.completedAt)}` : ''}`}
                animatePrint={false}
              />
            </section>
          )}

          {/* Partner's opened letters showcased on a burgundy stamp sheet (Ref 2!) */}
          <section className="velvet-envelope" style={{ padding: '22px 24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 16 }}>
              <h2 style={{ margin: 0, fontSize: '1.45rem', color: '#FBF8F0' }}>
                Letters From {data.partner?.displayName || 'Your Penfriend'}
              </h2>
              <span className="font-mono" style={{ fontSize: '0.78rem', color: '#E8CA82' }}>
                {partnerOpened.length} OPENED
              </span>
            </div>

            {partnerOpened.length === 0 ? (
              <div className="cotton-paper" style={{ padding: 24, textAlign: 'center', color: '#5E5046' }}>
                No letters opened yet. Unseal one envelope a day starting December 25!
              </div>
            ) : (
              <div className="album-grid">
                {partnerOpened.map((entry) => (
                  <button
                    key={entry.letterId}
                    type="button"
                    onClick={() => onOpenLetter(entry.letterId)}
                    className="cotton-paper"
                    style={{
                      padding: 16,
                      textAlign: 'center',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 8,
                      border: 'none',
                    }}
                  >
                    <span className="font-mono" style={{ fontSize: '0.74rem', color: '#8E1F24', letterSpacing: 1.2 }}>
                      DAY {String(entry.dayIndex).padStart(2, '0')}
                    </span>
                    {entry.thumbUrl && (
                      <img
                        src={entry.thumbUrl}
                        alt={`Day ${entry.dayIndex} stamp`}
                        style={{
                          width: 112,
                          height: 145,
                          objectFit: 'contain',
                          filter: 'drop-shadow(0 5px 10px rgba(0,0,0,0.16))',
                        }}
                      />
                    )}
                    <div className="font-display" style={{ fontSize: '1.1rem', color: '#2A211C' }}>
                      {entry.secretPlain ? `“${entry.secretPlain}”` : '📸 Polaroid Photo'}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#2E6A4E', fontWeight: 700 }}>
                      {entry.report ? 'Replied ✓' : 'Reply needed'} · {entry.wordCount}w
                      {entry.quiz?.answered && (
                        <span style={{ marginLeft: 5, color: entry.quiz.correct ? '#2E6A4E' : '#C8443C' }}>
                          {entry.quiz.correct ? '✓' : '✗'}
                        </span>
                      )}
                    </div>
                    {entry.sealedAt && (
                      <div className="font-mono" style={{ fontSize: '0.7rem', color: '#7A685B' }}>
                        Sent {formatSentTimestamp(entry.sealedAt)}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* My own sent letters */}
          <section className="cotton-paper" style={{ padding: '22px 24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 16 }}>
              <h2 style={{ margin: 0, fontSize: '1.4rem', color: '#1C4B3F' }}>
                Your Dispatched Letters
              </h2>
              <span className="font-mono" style={{ fontSize: '0.78rem', color: '#6D5E52' }}>
                {myLetters.length} SENT
              </span>
            </div>

            {myLetters.length === 0 ? (
              <p style={{ margin: 0, color: '#5E5046' }}>
                Your sealed letters and stamps will collect here as you write them.
              </p>
            ) : (
              <div className="album-grid">
                {myLetters.map((entry) => (
                  <button
                    key={entry.letterId}
                    type="button"
                    disabled={!entry.canRead}
                    onClick={() => entry.canRead && onOpenLetter(entry.letterId)}
                    style={{
                      padding: 16,
                      borderRadius: 12,
                      border: '1px solid rgba(139,123,109,0.35)',
                      background: entry.canRead ? '#FBF8F0' : '#EDE3CF',
                      color: '#2A211C',
                      opacity: entry.canRead ? 1 : 0.78,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <span className="font-mono" style={{ fontSize: '0.74rem', color: '#1C4B3F' }}>
                      DAY {String(entry.dayIndex).padStart(2, '0')}
                    </span>
                    {entry.thumbUrl && (
                      <img
                        src={entry.thumbUrl}
                        alt={`Your Day ${entry.dayIndex} stamp`}
                        style={{ width: 96, height: 124, objectFit: 'contain' }}
                      />
                    )}
                    <div className="font-mono" style={{ fontSize: '0.74rem', color: '#5E5046' }}>
                      {entry.canRead
                        ? entry.report
                          ? 'Replied · Read →'
                          : 'Opened · Read →'
                        : 'Sealed until opened'}
                    </div>
                    {entry.sealedAt && (
                      <div className="font-mono" style={{ fontSize: '0.7rem', color: '#7A685B' }}>
                        Sent {formatSentTimestamp(entry.sealedAt)}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Chronological Sent History / Dispatch Log (both penfriends, timestamps only for sealed letters) */}
          {data.dispatchLog && data.dispatchLog.length > 0 && (
            <section className="cotton-paper" style={{ padding: '20px 24px' }} aria-label="Sent history timeline">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 }}>
                <h2 style={{ margin: 0, fontSize: '1.3rem', color: '#8E1F24' }}>
                  Sent History
                </h2>
                <span className="font-mono" style={{ fontSize: '0.76rem', color: '#6D5E52' }}>
                  {data.dispatchLog.length} DISPATCHED
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {data.dispatchLog.map((item) => (
                  <div
                    key={item.letterId}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 8,
                      padding: '9px 12px',
                      borderRadius: 10,
                      background: '#F6F1E4',
                      borderLeft: `4px solid ${item.stringColor === 'brick_red' ? '#C8443C' : '#2E6A4E'}`,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span
                        className="font-mono"
                        style={{
                          fontSize: '0.74rem',
                          fontWeight: 800,
                          color: item.stringColor === 'brick_red' ? '#8E1F24' : '#1C4B3F',
                        }}
                      >
                        DAY {String(item.dayIndex).padStart(2, '0')}
                      </span>
                      <strong style={{ color: '#2A211C', fontSize: '0.96rem' }}>
                        {item.authorName}{item.isMine ? ' (you)' : ''}
                      </strong>
                      <span className="font-mono" style={{ fontSize: '0.78rem', color: '#6D5E52' }}>
                        · Sent {formatSentTimestamp(item.sealedAt)}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {item.solvedAt && (
                        <span className="font-mono" style={{ fontSize: '0.72rem', color: '#2E6A4E' }}>
                          Opened {formatSentTimestamp(item.solvedAt)}
                        </span>
                      )}
                      {item.canRead ? (
                        <button
                          type="button"
                          className="btn-paper"
                          onClick={() => onOpenLetter(item.letterId)}
                          style={{ padding: '3px 10px', minHeight: 30, fontSize: '0.82rem' }}
                        >
                          Read →
                        </button>
                      ) : (
                        <span className="font-mono" style={{ fontSize: '0.74rem', color: '#8A7464' }}>
                          Sealed ✦
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        /* Clean 2-Column Stats Spread: Words Written + Reading Check Scoreboard */
        <div className="spread-desk" style={{ gridTemplateColumns: '1fr 1.15fr' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, alignSelf: 'start' }}>
            <div className="cotton-paper" style={{ padding: 20, textAlign: 'center' }}>
              <div className="font-mono" style={{ fontSize: '0.75rem', color: '#6D5E52', letterSpacing: 1 }}>
                WORDS YOU WROTE
              </div>
              <div className="font-display" style={{ fontSize: '2.2rem', color: '#8E1F24', margin: '6px 0 2px' }}>
                {data.stats.myTotalWords.toLocaleString()}
              </div>
              <div style={{ fontSize: '0.84rem', color: '#5E5046' }}>
                across {data.stats.mySealedCount} letters
              </div>
            </div>
            <div className="cotton-paper" style={{ padding: 20, textAlign: 'center' }}>
              <div className="font-mono" style={{ fontSize: '0.75rem', color: '#6D5E52', letterSpacing: 1 }}>
                {(data.partner?.displayName || 'PENFRIEND').toUpperCase()} WROTE
              </div>
              <div className="font-display" style={{ fontSize: '2.2rem', color: '#1C4B3F', margin: '6px 0 2px' }}>
                {data.stats.partnerTotalWords.toLocaleString()}
              </div>
              <div style={{ fontSize: '0.84rem', color: '#5E5046' }}>
                across {data.stats.partnerSealedCount} letters
              </div>
            </div>
          </div>

          {/* Reading Check Scoreboard (per member + ✓ / ✗ dots by day) */}
          <section className="cotton-paper" style={{ padding: '20px 22px' }}>
            <h3 style={{ margin: '0 0 12px', fontSize: '1.3rem', color: '#2E6A4E' }}>
              Reading Check
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {[
                { label: data.me.displayName, stats: data.stats.myReadingCheck },
                ...(data.partner
                  ? [{ label: data.partner.displayName, stats: data.stats.partnerReadingCheck }]
                  : []),
              ].map((row) => (
                <div
                  key={row.label}
                  style={{
                    background: '#F6F1E4',
                    borderRadius: 10,
                    padding: '10px 14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 7,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ color: '#2A211C' }}>{row.label}</strong>
                    <span className="font-mono" style={{ fontSize: '0.86rem', color: '#2E6A4E', fontWeight: 700 }}>
                      Reading check: {row.stats.correct} / {row.stats.total} correct
                    </span>
                  </div>
                  {row.stats.byDay.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {row.stats.byDay.map((d) => (
                        <span
                          key={d.dayIndex}
                          className="font-mono"
                          title={`Day ${d.dayIndex}: ${d.correct ? 'Correct' : 'Wrong'}`}
                          style={{
                            fontSize: '0.74rem',
                            fontWeight: 800,
                            padding: '2px 7px',
                            borderRadius: 999,
                            background: d.correct ? '#DDF0E4' : '#F9DFDC',
                            color: d.correct ? '#1C4B3F' : '#8E1F24',
                          }}
                        >
                          D{d.dayIndex} {d.correct ? '✓' : '✗'}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
