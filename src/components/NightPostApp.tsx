'use client';

import React, { useCallback, useEffect, useState } from 'react';
import type { DaySummary, RoomStateResponse } from '@/lib/types';
import { AlbumView } from './AlbumView';
import { AsciiHandTreeSpace } from './AsciiHandTreeSpace';
import { DevTimeBar } from './DevTimeBar';
import { LetterReaderAndReport } from './LetterReaderAndReport';
import { OnboardingGate } from './OnboardingGate';
import { Phase2GuessModal } from './Phase2GuessModal';
import { TopicDraftScreen } from './TopicDraftScreen';
import { WritingStudio } from './WritingStudio';
import { PuppyHouseCalendar } from './illustrations/PuppyHouseCalendar';
import { SnowyNightScene } from './illustrations/SnowyNightScene';

function formatCountdownHms(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

/**
 * 100% Hand-Drawn Crayon Night Post Web App:
 * - Home shows ONLY the Crayon Advent House (countdown inside the pitched roof + 14 packed shaped windows)
 *   floating over the oil-pastel coastal snow village.
 * - Click anywhere in the scenic village sky around the house to enter the Cozy Crayon Living Room
 *   and summon your 3D Crayon Christmas Tree with 3 quick hand gestures!
 */
export function NightPostApp({ initialRoomCode = '' }: { initialRoomCode?: string }) {
  const [loading, setLoading] = useState(true);
  const [state, setState] = useState<RoomStateResponse | null>(null);

  const [inTreeSpace, setInTreeSpace] = useState(false);
  const [placingLetterId, setPlacingLetterId] = useState<string | null>(null);
  const [showKeepsake, setShowKeepsake] = useState(false);

  const [writingDay, setWritingDay] = useState<number | null>(null);
  const [readingLetterId, setReadingLetterId] = useState<string | null>(null);
  const [showGuessView, setShowGuessView] = useState(false);
  const [pickError, setPickError] = useState<string | null>(null);

  const [snowBurst, setSnowBurst] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [midnightTick, setMidnightTick] = useState(0);

  const refreshState = useCallback(async () => {
    try {
      const res = await fetch('/api/state', { cache: 'no-store' });
      if (res.status === 401 || res.status === 403) {
        setState(null);
        return;
      }
      if (!res.ok) return;
      const json = (await res.json()) as RoomStateResponse;
      setState(json);
      setMidnightTick(json.secondsUntilMidnight);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshState();
  }, [refreshState]);

  useEffect(() => {
    if (!state || state.phase !== 'opening') return;
    const id = window.setInterval(() => {
      setMidnightTick((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [state]);

  const handleCopyInvite = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!state) return;
    const url = `${window.location.origin}/?room=${state.room.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 2200);
    } catch {
      // ignore
    }
  };

  const handleLogout = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await fetch('/api/auth/logout', { method: 'POST' });
    setState(null);
    setWritingDay(null);
    setReadingLetterId(null);
    setShowGuessView(false);
    setInTreeSpace(false);
    setShowKeepsake(false);
  };

  // House doors:
  // - Day 14 (once open): always opens the Together Photo Booth Finale (Phase 1 & Phase 2!)
  // - Phase 1: open day prompt to write
  // - Phase 2: the house showcases partner's stamps; opening new letters happens ONLY on the Christmas Tree!
  const handleSelectHouseDoor = (day: DaySummary) => {
    if (!state) return;
    setPickError(null);

    if (day.dayIndex === state.room.duoPhotoDay && day.isOpen) {
      setWritingDay(state.room.duoPhotoDay);
      return;
    }

    if (state.phase === 'opening') {
      if (day.partnerSolvedByMe && day.partnerLetterId) {
        setReadingLetterId(day.partnerLetterId);
        return;
      }
      // Step into the Christmas Tree room to pluck & unseal from the tree!
      setInTreeSpace(true);
      return;
    }

    if (day.isOpen) {
      setWritingDay(day.dayIndex);
    }
  };

  // Instant Tree Pluck (✊ Closed Fist or click on a tree stamp):
  // - Day 14 Together Photo Strip -> open the Duo Photo Booth / Dispenser directly!
  // - Before Dec 25, own stamp, or already-opened stamp -> does NOT open (returns brief whisper status)
  // - Partner's unopened stamp in Phase 2 -> immediately picks & opens (auto-unlocks Solo Photo Booth days!)
  const handlePluckFromTree = async (orn: {
    letterId: string;
    dayIndex: number;
    authorId: string;
    isSolved: boolean;
  }): Promise<string | null> => {
    if (!state) return null;

    if (orn.dayIndex === state.room.duoPhotoDay) {
      setInTreeSpace(false);
      setPlacingLetterId(null);
      setWritingDay(state.room.duoPhotoDay);
      return null;
    }

    if (state.phase !== 'opening') {
      return 'Sealed until Dec 25 ✦';
    }
    if (orn.authorId === state.me.id) {
      return 'Your own stamp ✦';
    }
    if (orn.isSolved) {
      return 'Already opened ✦';
    }

    // Already today's active unsolved pick -> open envelope right away!
    if (state.phase2.activePick?.letterId === orn.letterId && !state.phase2.activePick.solved) {
      setInTreeSpace(false);
      setPlacingLetterId(null);
      setShowGuessView(true);
      return null;
    }

    if (state.phase2.blockedByDayIndex) {
      return `Finish your note on Day ${state.phase2.blockedByDayIndex} first`;
    }
    if (!state.phase2.canPickToday) {
      return `Next letter in ${formatCountdownHms(midnightTick)}`;
    }

    try {
      const res = await fetch('/api/picks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ letterId: orn.letterId }),
      });
      const json = await res.json();
      if (!res.ok) {
        return json.error || 'Could not open this letter yet.';
      }
      setInTreeSpace(false);
      setPlacingLetterId(null);
      if (json.solved) {
        // Solo Photo Booth days (Day 5 & Day 10) have no secret word — unlock immediately!
        await triggerSnowBurstAndOpenLetter(orn.letterId);
      } else {
        await refreshState();
        setShowGuessView(true);
      }
      return null;
    } catch {
      return 'Network error — try again.';
    }
  };

  const triggerSnowBurstAndOpenLetter = async (letterId: string) => {
    setSnowBurst(true);
    window.setTimeout(() => setSnowBurst(false), 2100);
    setShowGuessView(false);
    await refreshState();
    setReadingLetterId(letterId);
  };

  const partnerColor =
    state?.partner?.stringColor ||
    (state?.me.stringColor === 'brick_red' ? 'pine_green' : 'brick_red');

  const isOnHomeHouse =
    Boolean(state) &&
    !state?.topicDraft?.needsDraft &&
    !inTreeSpace &&
    !showKeepsake &&
    writingDay === null &&
    !readingLetterId &&
    !showGuessView;

  const roofNumber = !state
    ? ''
    : state.phase === 'opening'
      ? state.phase2.blockedByDayIndex
        ? `#${state.phase2.blockedByDayIndex}`
        : state.phase2.canPickToday
          ? '1'
          : state.phase2.remainingUnpickedCount === 0
            ? '✦'
            : formatCountdownHms(midnightTick)
      : String(state.daysUntilChristmas);

  const roofLabel = !state
    ? ''
    : state.phase === 'opening'
      ? state.phase2.blockedByDayIndex
        ? 'finish report first'
        : state.phase2.canPickToday
          ? 'letter to open today'
          : state.phase2.remainingUnpickedCount === 0
            ? 'all letters opened'
            : 'until next letter'
      : state.daysUntilChristmas === 1
        ? 'day until Christmas'
        : 'days until Christmas';

  const roofSubtext = !state
    ? ''
    : `${state.displayDate} · ${state.me.displayName}${state.partner ? ` & ${state.partner.displayName}` : ''}`;

  return (
    <>
      <SnowyNightScene snowBurst={snowBurst} />

      {state && inTreeSpace && (
        <AsciiHandTreeSpace
          ornaments={state.ornaments}
          placingLetterId={placingLetterId}
          onExit={() => {
            setInTreeSpace(false);
            setPlacingLetterId(null);
            refreshState();
          }}
          onPlacedOrnament={() => {
            setPlacingLetterId(null);
            refreshState();
          }}
          onPluckOrnament={handlePluckFromTree}
        />
      )}

      <main
        className="web-shell"
        onClick={() => {
          if (isOnHomeHouse) {
            setInTreeSpace(true);
          }
        }}
        style={{ cursor: isOnHomeHouse ? 'pointer' : 'default' }}
      >
        {loading ? (
          <div
            style={{
              margin: '120px auto',
              textAlign: 'center',
              color: '#FDFBF4',
              fontSize: '1.3rem',
              fontWeight: 700,
              textShadow: '0 2px 10px rgba(14, 22, 38, 0.65)',
            }}
          >
            Sharpening the crayons…
          </div>
        ) : !state ? (
          <div onClick={(e) => e.stopPropagation()}>
            <OnboardingGate initialRoomCode={initialRoomCode} onAuthenticated={refreshState} />
          </div>
        ) : (
          <>
            {/* Whisper-light unboxed crayon corner links (NO heavy navbar!) */}
            <header
              onClick={(e) => e.stopPropagation()}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 16,
                flexWrap: 'wrap',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setWritingDay(null);
                  setReadingLetterId(null);
                  setShowGuessView(false);
                  setShowKeepsake(false);
                  setInTreeSpace(false);
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  minHeight: 36,
                  color: '#FDFBF4',
                  textShadow: '0 2px 8px rgba(42,34,28,0.45)',
                  display: 'inline-flex',
                  alignItems: 'baseline',
                  gap: 8,
                }}
              >
                <span className="font-display crayon-heading" style={{ fontSize: '1.9rem' }}>
                  Night Post
                </span>
                <span style={{ color: '#F4CF67' }}>✦</span>
              </button>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 16,
                  fontSize: '1.02rem',
                  fontWeight: 700,
                  textShadow: '0 1px 6px rgba(42,34,28,0.45)',
                }}
              >
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  style={{ background: 'none', border: 'none', color: '#FDFBF4', padding: 0, minHeight: 36 }}
                >
                  {copiedInvite ? 'invite copied ✓' : `room ${state.room.code}`}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWritingDay(null);
                    setReadingLetterId(null);
                    setShowGuessView(false);
                    setShowKeepsake((v) => !v);
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: showKeepsake ? '#F4CF67' : '#FDFBF4',
                    padding: 0,
                    minHeight: 36,
                  }}
                >
                  {showKeepsake ? '← house' : 'keepsake'}
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  style={{ background: 'none', border: 'none', color: 'rgba(253,251,244,0.75)', padding: 0, minHeight: 36 }}
                >
                  sign out
                </button>
              </div>
            </header>

            {state.isDevMode && (
              <div onClick={(e) => e.stopPropagation()}>
                <DevTimeBar
                  displayDate={state.displayDate}
                  simulatedTimeIso={state.simulatedTimeIso}
                  onTimeChanged={() => {
                    setWritingDay(null);
                    setReadingLetterId(null);
                    setShowGuessView(false);
                    refreshState();
                  }}
                />
              </div>
            )}

            {writingDay !== null ? (
              <div onClick={(e) => e.stopPropagation()}>
                <WritingStudio
                  roomCode={state.room.code}
                  authorName={state.me.displayName}
                  partnerName={state.partner?.displayName}
                  dayIndex={writingDay}
                  sendDateLabel={state.displayDate}
                  onBack={() => {
                    setWritingDay(null);
                    refreshState();
                  }}
                  onSealed={async (letterId) => {
                    setWritingDay(null);
                    await refreshState();
                    setPlacingLetterId(letterId);
                    setInTreeSpace(true);
                  }}
                />
              </div>
            ) : showGuessView && state.phase2.activePick && !state.phase2.activePick.solved ? (
              <div onClick={(e) => e.stopPropagation()}>
                <Phase2GuessModal
                  pick={state.phase2.activePick}
                  recipientName={state.me.displayName}
                  onSolved={triggerSnowBurstAndOpenLetter}
                  onClose={() => setShowGuessView(false)}
                />
              </div>
            ) : readingLetterId ? (
              <div onClick={(e) => e.stopPropagation()}>
                <LetterReaderAndReport
                  letterId={readingLetterId}
                  onBack={() => {
                    setReadingLetterId(null);
                    refreshState();
                  }}
                  onReportSubmitted={() => refreshState()}
                  onSnowBurst={() => {
                    setSnowBurst(true);
                    window.setTimeout(() => setSnowBurst(false), 2400);
                  }}
                />
              </div>
            ) : showKeepsake ? (
              <div onClick={(e) => e.stopPropagation()}>
                <AlbumView
                  onOpenLetter={(letterId) => {
                    setShowKeepsake(false);
                    setReadingLetterId(letterId);
                  }}
                />
              </div>
            ) : state.topicDraft?.needsDraft ? (
              <div onClick={(e) => e.stopPropagation()}>
                <TopicDraftScreen
                  roomCode={state.room.code}
                  day1Open={Boolean(state.days[0]?.isOpen)}
                  day1Sealed={state.days[0]?.myStatus === 'sealed'}
                  onWriteDay1={() => setWritingDay(1)}
                  onComplete={() => refreshState()}
                />
              </div>
            ) : (
              /* HOME: ONLY the Crayon Advent House (countdown inside roof + 14 packed shaped windows) */
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 14,
                  padding: '0 0 24px',
                }}
              >
                {(state.newReportBadges.length > 0 ||
                  (state.phase === 'opening' && state.phase2.activePick && !state.phase2.activePick.hasReport) ||
                  !state.partner ||
                  pickError) && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 10,
                      justifyContent: 'center',
                      alignItems: 'center',
                    }}
                  >
                    {state.room.code.startsWith('DM') && (
                      <span
                        className="cotton-paper"
                        style={{
                          padding: '6px 14px',
                          fontSize: '0.86rem',
                          color: '#2A211C',
                          fontWeight: 700,
                        }}
                      >
                        ✦ Demo Tour: tap the tree below &amp; pluck Day 2 (word: <strong>snowman</strong>) or Day 3 (<strong>mug</strong>)!
                      </span>
                    )}

                    {state.phase === 'opening' &&
                      state.phase2.activePick &&
                      !state.phase2.activePick.hasReport && (
                        <button
                          type="button"
                          className="btn-gold"
                          onClick={() =>
                            state.phase2.activePick!.solved
                              ? setReadingLetterId(state.phase2.activePick!.letterId)
                              : setShowGuessView(true)
                          }
                        >
                          {state.phase2.activePick.solved
                            ? `Finish Note #${state.phase2.activePick.dayIndex} →`
                            : `Open Envelope #${state.phase2.activePick.dayIndex} →`}
                        </button>
                      )}

                    {state.newReportBadges.map((b) => (
                      <button
                        key={b.reportId}
                        type="button"
                        className="btn-gold"
                        onClick={() => setReadingLetterId(b.letterId)}
                      >
                        New reply on Day {b.dayIndex} ✉
                      </button>
                    ))}

                    {!state.partner && (
                      <span
                        style={{
                          fontSize: '0.98rem',
                          color: '#FDFBF4',
                          fontWeight: 700,
                          textShadow: '0 2px 8px rgba(42,34,28,0.55)',
                        }}
                      >
                        Share room code <strong>{state.room.code}</strong> with your penfriend!
                      </span>
                    )}

                    {pickError && (
                      <span
                        style={{
                          fontSize: '0.98rem',
                          color: '#FFE5E0',
                          fontWeight: 700,
                          textShadow: '0 2px 6px rgba(0,0,0,0.6)',
                        }}
                      >
                        {pickError}
                      </span>
                    )}
                  </div>
                )}

                <PuppyHouseCalendar
                  phase={state.phase}
                  roofNumber={roofNumber}
                  roofLabel={roofLabel}
                  roofSubtext={roofSubtext}
                  days={state.days}
                  myColor={state.me.stringColor}
                  partnerColor={partnerColor}
                  partnerName={state.partner?.displayName || 'Penfriend'}
                  activePickDayIndex={state.phase2.activePick?.dayIndex ?? null}
                  onSelectDay={handleSelectHouseDoor}
                />

                {/* Unboxed crayon whisper to step inside the cozy living room & summon the 3D Crayon Tree */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setInTreeSpace(true);
                  }}
                  aria-label="Enter cozy crayon living room to summon the Christmas tree"
                  className="animate-float"
                  style={{
                    background: 'rgba(253,251,244,0.82)',
                    border: '2px dashed rgba(143,93,60,0.45)',
                    borderRadius: 999,
                    color: '#C8443C',
                    fontSize: '1.06rem',
                    fontWeight: 700,
                    padding: '6px 20px',
                  }}
                >
                  ✦ step inside to summon the crayon tree ({state.totalSealedCount} / {state.room.totalDays * 2} stamps) ✦
                </button>
              </div>
            )}
          </>
        )}
      </main>
    </>
  );
}
