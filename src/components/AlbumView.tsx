'use client';

import React, { useEffect, useState } from 'react';
import { downloadAlbumPdf } from '@/lib/pdfExport';
import type { ClientPrompt, ClientReadingQuiz, ReportRecord, StringColor } from '@/lib/types';
import { FireplaceFinale } from './illustrations/FireplaceFinale';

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

interface AlbumResponse {
  me: { id: string; displayName: string; stringColor: StringColor };
  partner: { id: string; displayName: string; stringColor: StringColor } | null;
  entries: AlbumEntry[];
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
          Progress &amp; Favourite Lines
        </button>
      </div>

      {tab === 'letters' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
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
                      “{entry.secretPlain}”
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#2E6A4E', fontWeight: 700 }}>
                      {entry.report ? `Score ${entry.report.overall.toFixed(1)}` : 'Note needed'} · {entry.wordCount}w
                      {entry.quiz?.answered && (
                        <span style={{ marginLeft: 5, color: entry.quiz.correct ? '#2E6A4E' : '#C8443C' }}>
                          {entry.quiz.correct ? '✓' : '✗'}
                        </span>
                      )}
                    </div>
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
                          ? `Band ${entry.report.overall.toFixed(1)} · Read →`
                          : 'Opened · Read →'
                        : 'Sealed until opened'}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Desktop 2-Column Stats Spread */
        <div className="spread-desk" style={{ gridTemplateColumns: '1.15fr 1fr' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {/* Word Count Totals */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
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

            {/* IELTS Band Line Chart */}
            <section className="cotton-paper" style={{ padding: '22px 24px' }}>
              <h3 style={{ margin: '0 0 14px', fontSize: '1.35rem', color: '#C8443C' }}>Cozy Scores Over Time</h3>

              {data.stats.avgBands ? (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 16, textAlign: 'center' }}>
                    {[
                      { k: 'Vibe ✨', v: data.stats.avgBands.ta, c: '#C8443C' },
                      { k: 'Flow ☕', v: data.stats.avgBands.cc, c: '#2E6A4E' },
                      { k: 'Words 🎨', v: data.stats.avgBands.lr, c: '#2C4A73' },
                      { k: 'English 🌿', v: data.stats.avgBands.gra, c: '#8A5A3B' },
                    ].map((b) => (
                      <div key={b.k} style={{ background: '#F6F1E4', padding: '10px 6px', borderRadius: 8 }}>
                        <div style={{ fontSize: '0.82rem', color: b.c, fontWeight: 700 }}>{b.k}</div>
                        <div className="font-display" style={{ fontSize: '1.35rem' }}>{b.v.toFixed(1)}</div>
                      </div>
                    ))}
                  </div>
                  <BandLineChart points={data.stats.bandTimeline} />
                </>
              ) : (
                <p style={{ margin: 0, color: '#6E5E52' }}>
                  Scores appear once your penfriend sends their first note ✦
                </p>
              )}
            </section>
          </div>

          {/* Right Column: Collected Favourite Lines */}
          <section className="cotton-paper" style={{ padding: '22px 24px' }}>
            <span className="paperclip-pin" aria-hidden="true" />
            <div className="font-mono" style={{ fontSize: '0.76rem', color: '#8E1F24', letterSpacing: 1.4 }}>
              KEEPSAKE CLIPPINGS
            </div>
            <h3 style={{ margin: '4px 0 14px', fontSize: '1.35rem' }}>Favourite Lines Collected</h3>
            {data.stats.favouriteLines.length === 0 ? (
              <p style={{ margin: 0, color: '#5E5046' }}>
                Sentences highlighted in gold inside Examiner’s Reports will be pinned here.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {data.stats.favouriteLines.map((fav) => (
                  <blockquote
                    key={fav.letterId}
                    style={{
                      margin: 0,
                      background: '#F5E4B2',
                      borderLeft: '3px solid #8E1F24',
                      borderRadius: '0 8px 8px 0',
                      padding: '12px 14px',
                      fontSize: '0.96rem',
                      lineHeight: 1.55,
                    }}
                  >
                    “{fav.line}”
                    <footer className="font-mono" style={{ marginTop: 6, fontSize: '0.76rem', color: '#6D5E52' }}>
                      — {fav.authorName}, Day {String(fav.dayIndex).padStart(2, '0')}
                    </footer>
                  </blockquote>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function BandLineChart({
  points,
}: {
  points: Array<{ dayIndex: number; ta: number; cc: number; lr: number; gra: number; overall: number }>;
}) {
  const W = 400;
  const H = 180;
  const padL = 32;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const getX = (idx: number) =>
    points.length <= 1 ? padL + plotW / 2 : padL + (idx / (points.length - 1)) * plotW;
  const getY = (band: number) => padT + ((9 - band) / 8) * plotH;

  const series: Array<{ key: 'ta' | 'cc' | 'lr' | 'gra'; color: string }> = [
    { key: 'ta', color: '#8E1F24' },
    { key: 'cc', color: '#1C4B3F' },
    { key: 'lr', color: '#2C4A73' },
    { key: 'gra', color: '#8A5A3B' },
  ];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="IELTS bands line chart over time">
      {[9, 7, 5, 3, 1].map((b) => {
        const y = getY(b);
        return (
          <g key={b}>
            <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#8B7B6D" strokeWidth="0.8" strokeDasharray="3 4" opacity="0.45" />
            <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#6D5E52" fontFamily="var(--font-mono)">
              {b}
            </text>
          </g>
        );
      })}
      <line x1={padL} y1={padT} x2={padL} y2={H - padB} stroke="#2A211C" strokeWidth="1.4" />
      <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} stroke="#2A211C" strokeWidth="1.4" />
      {series.map((s) => {
        const path = points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(idx)} ${getY(p[s.key])}`).join(' ');
        return (
          <g key={s.key}>
            {points.length > 1 && <path d={path} fill="none" stroke={s.color} strokeWidth="2.2" strokeLinecap="round" />}
            {points.map((p, idx) => (
              <circle key={`${s.key}-${p.dayIndex}`} cx={getX(idx)} cy={getY(p[s.key])} r="3.5" fill={s.color} stroke="#FBF8F0" strokeWidth="1.2" />
            ))}
          </g>
        );
      })}
      {points.map((p, idx) => (
        <text key={p.dayIndex} x={getX(idx)} y={H - 8} textAnchor="middle" fontSize="10" fill="#2A211C" fontFamily="var(--font-mono)">
          D{p.dayIndex}
        </text>
      ))}
    </svg>
  );
}
