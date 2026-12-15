'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FILTER_LABELS,
  captureAndDevelopFrame,
  getLiveFilterCss,
  renderPhotoStripCanvas,
} from '@/lib/photobooth/renderer';
import {
  playCountdownBeep,
  playPaperRustle,
  playShutterClick,
} from '@/lib/photobooth/sfx';
import { STICKER_BY_ID, stickerToDataUrl } from '@/lib/photobooth/stickers';
import type {
  PhotoboothFilterStyle,
  PhotoboothPaperStyle,
  PhotoboothStickerPlacement,
} from '@/lib/types';
import { DispenserReveal } from './DispenserReveal';
import { StickerDecorator } from './StickerDecorator';

const SOLO_POSE_CUES = [
  '1 · warm winter wave',
  '2 · cozy smile',
  '3 · silly holiday face',
  '4 · cheers & sparkles ✦',
];

const DUO_POSE_CUES = [
  '1 · match half a heart ♥',
  '2 · cozy winter smile',
  '3 · silly holiday face',
  '4 · cheers to our 14 days ✦',
];

interface DuoServerState {
  status: 'not_started' | 'waiting_partner' | 'complete';
  isHost: boolean;
  canFinishAsGuest?: boolean;
  hostName: string | null;
  guestName: string | null;
  filterStyle: PhotoboothFilterStyle;
  paperStyle: PhotoboothPaperStyle;
  hostFrameUrls: string[];
  guestFrameUrls: string[];
  stickers: PhotoboothStickerPlacement[];
  finalStripUrl: string | null;
  hostCompletedAt: string | null;
  completedAt: string | null;
}

interface PhotoBoothStudioProps {
  mode: 'solo' | 'duo';
  roomCode: string;
  dayIndex: number;
  authorName: string;
  partnerName?: string | null;
  dateLabel: string;
  onBack?: () => void;
  /** Called in solo mode once the decorated photo strip PNG is ready to seal Day 5 / Day 10 */
  onCompleteSolo?: (stripDataUrl: string) => Promise<void>;
  /** Called in duo mode once Day 14 strip is finished or user exits back to house */
  onCompleteDuo?: () => void;
}

/**
 * Interactive 4-Frame Vintage Photo Booth inspired by `other half` & `the gingerbread shop`:
 * - Solo mode (Days 5 & 10): 4 full poses -> holiday sticker decorator -> send & hang on tree (no secret word!)
 * - Duo mode (Day 14 finale, no letter!): Host shoots 4 left halves -> Guest finishes 4 right halves side-by-side
 *   with Frame 1 dashed heart guide & paper heart -> decorate together -> mechanical dispenser print!
 */
export function PhotoBoothStudio({
  mode,
  roomCode,
  dayIndex,
  authorName,
  partnerName,
  dateLabel,
  onBack,
  onCompleteSolo,
  onCompleteDuo,
}: PhotoBoothStudioProps) {
  const [duoLoading, setDuoLoading] = useState(mode === 'duo');
  const [duoState, setDuoState] = useState<DuoServerState | null>(null);
  const [retakingHost, setRetakingHost] = useState(false);

  // Shooting & decorating states
  const [phase, setPhase] = useState<'shoot' | 'decorate' | 'printed'>('shoot');
  const [filterStyle, setFilterStyle] = useState<PhotoboothFilterStyle>('bw');
  const [paperStyle, setPaperStyle] = useState<PhotoboothPaperStyle>('cream');
  const [stickers, setStickers] = useState<PhotoboothStickerPlacement[]>([]);
  const [caption, setCaption] = useState(
    mode === 'duo'
      ? `${authorName.toUpperCase()} & ${(partnerName || 'PENFRIEND').toUpperCase()}`
      : `DAY ${String(dayIndex).padStart(2, '0')} · ${authorName.toUpperCase()}`
  );

  const [capturedFrames, setCapturedFrames] = useState<(string | null)[]>([null, null, null, null]);
  const [activeSlot, setActiveSlot] = useState<number>(0);
  const [shooting, setShooting] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [flashOn, setFlashOn] = useState(false);
  const [heartStamped, setHeartStamped] = useState(false);
  const [camReady, setCamReady] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [printedStripUrl, setPrintedStripUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortShootRef = useRef(false);

  const stopWebcam = useCallback(() => {
    abortShootRef.current = true;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCamReady(false);
  }, []);

  useEffect(() => {
    return () => stopWebcam();
  }, [stopWebcam]);

  // Fetch Day 14 Duo state
  const loadDuoState = useCallback(async (silent = false) => {
    if (mode !== 'duo') return;
    if (!silent) setDuoLoading(true);
    try {
      const res = await fetch('/api/photobooth/duo', { cache: 'no-store' });
      const json = (await res.json()) as DuoServerState & { error?: string };
      if (!res.ok) {
        setSaveError(json.error || 'Day 14 Photo Booth is not open yet.');
        return;
      }
      setDuoState(json);
      if (json.filterStyle) setFilterStyle(json.filterStyle);
      if (json.paperStyle) setPaperStyle(json.paperStyle);
      if (json.stickers?.length) setStickers(json.stickers);
      if (json.hostName && json.guestName) {
        setCaption(`${json.hostName.toUpperCase()} & ${json.guestName.toUpperCase()}`);
      } else if (json.hostName) {
        setCaption(`${json.hostName.toUpperCase()} & ${authorName.toUpperCase()}`);
      }
      if (json.status === 'complete' && json.finalStripUrl) {
        setPrintedStripUrl(json.finalStripUrl);
        setPhase('printed');
      }
    } finally {
      if (!silent) setDuoLoading(false);
    }
  }, [mode, authorName]);

  useEffect(() => {
    loadDuoState(false);
  }, [loadDuoState]);

  // Poll every 5s when Host is waiting for partner to complete the right half
  useEffect(() => {
    if (mode !== 'duo' || !duoState || duoState.status !== 'waiting_partner' || !duoState.isHost || retakingHost) {
      return;
    }
    const id = window.setInterval(() => loadDuoState(true), 5000);
    return () => window.clearInterval(id);
  }, [mode, duoState, retakingHost, loadDuoState]);

  const isDuoGuestRole =
    mode === 'duo' &&
    duoState?.status === 'waiting_partner' &&
    Boolean(duoState.canFinishAsGuest) &&
    !retakingHost;

  const isDuoHostWaiting =
    mode === 'duo' &&
    duoState?.status === 'waiting_partner' &&
    duoState.isHost &&
    !duoState.canFinishAsGuest &&
    !retakingHost;

  const startWebcam = async (): Promise<boolean> => {
    if (camReady && streamRef.current) return true;
    setCamError(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCamError('Webcam unavailable — use "Upload 4 Photos" below!');
        return false;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      const vid = videoRef.current;
      if (vid) {
        vid.srcObject = stream;
        if (vid.readyState < 2) {
          await new Promise<void>((resolve) => {
            const done = () => {
              vid.removeEventListener('loadedmetadata', done);
              resolve();
            };
            vid.addEventListener('loadedmetadata', done);
            window.setTimeout(resolve, 1500);
          });
        }
        await vid.play();
      }
      setCamReady(true);
      return true;
    } catch {
      setCamError('Camera access blocked — allow camera permission or use "Upload 4 Photos" below.');
      return false;
    }
  };

  const runFourPoseSequence = async () => {
    if (shooting) return;
    setSaveError(null);
    const ok = await startWebcam();
    if (!ok) return;

    abortShootRef.current = false;
    setShooting(true);
    setHeartStamped(false);
    setCapturedFrames([null, null, null, null]);
    const results: (string | null)[] = [null, null, null, null];

    const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms));
    const frameW = mode === 'duo' ? 600 : 800;
    const frameH = mode === 'duo' ? 600 : 450;

    for (let slot = 0; slot < 4; slot++) {
      if (abortShootRef.current) break;
      setActiveSlot(slot);

      // 3-2-1 countdown for every pose (snappy 750ms rhythm)
      for (const n of [3, 2, 1]) {
        if (abortShootRef.current) break;
        setCountdown(n);
        playCountdownBeep(n === 1);
        await sleep(760);
      }
      if (abortShootRef.current) break;
      setCountdown(null);

      // Shutter flash + darkroom capture
      const vid = videoRef.current;
      if (vid && vid.videoWidth > 0) {
        playShutterClick();
        setFlashOn(true);
        const developedCanvas = captureAndDevelopFrame(vid, frameW, frameH, filterStyle, true);
        results[slot] = developedCanvas.toDataURL('image/jpeg', 0.9);
        setCapturedFrames([...results]);

        if (slot === 0 && isDuoGuestRole) {
          playPaperRustle();
          setHeartStamped(true);
        }

        await sleep(360);
        setFlashOn(false);
        await sleep(480);
      }
    }

    setShooting(false);
    setCountdown(null);

    if (!abortShootRef.current && results.every((r) => Boolean(r))) {
      stopWebcam();
      // In Solo mode OR Duo Guest mode, proceed straight to holiday sticker decorating!
      if (mode === 'solo' || isDuoGuestRole) {
        setPhase('decorate');
      }
    }
  };

  const handleUploadPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 4);
    if (files.length === 0) return;
    setCamError(null);
    setSaveError(null);

    const frameW = mode === 'duo' ? 600 : 800;
    const frameH = mode === 'duo' ? 600 : 450;
    const loaded: string[] = [];

    for (let i = 0; i < 4; i++) {
      const file = files[i % files.length];
      const url = URL.createObjectURL(file);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Invalid image'));
          el.src = url;
        });
        const developed = captureAndDevelopFrame(img, frameW, frameH, filterStyle, false);
        loaded.push(developed.toDataURL('image/jpeg', 0.9));
      } finally {
        URL.revokeObjectURL(url);
      }
    }

    stopWebcam();
    setCapturedFrames(loaded);
    if (mode === 'solo' || isDuoGuestRole) {
      setPhase('decorate');
    }
    e.target.value = '';
  };

  // Host sends their 4 left halves for Day 14 Duo Booth
  const handleSendDuoHostHalf = async () => {
    const validFrames = capturedFrames.filter((f): f is string => Boolean(f));
    if (validFrames.length !== 4 || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const res = await fetch('/api/photobooth/duo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'host',
          frames: validFrames,
          filterStyle,
          paperStyle,
          stickers,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSaveError(json.error || 'Could not save your half.');
        return;
      }
      setRetakingHost(false);
      await loadDuoState(false);
    } catch {
      setSaveError('Network error while uploading your half.');
    } finally {
      setSaving(false);
    }
  };

  // Finalize & print (Solo mode -> seals Day 5/10 letter; Duo Guest -> completes Day 14!)
  const handlePrintAndSave = async () => {
    if (saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const myValidFrames = capturedFrames.filter((f): f is string => Boolean(f));
      if (myValidFrames.length !== 4) {
        setSaveError('Please capture all 4 poses first.');
        setSaving(false);
        return;
      }

      const leftFrames = isDuoGuestRole ? (duoState?.hostFrameUrls || []) : myValidFrames;
      const rightFrames = isDuoGuestRole ? myValidFrames : undefined;

      const stripCanvas = await renderPhotoStripCanvas({
        mode,
        leftFrames,
        rightFrames,
        paperStyle,
        stickers,
        caption,
        dateLabel,
        includeDuoHeart: mode === 'duo',
      });
      const stripDataUrl = stripCanvas.toDataURL('image/png');

      if (mode === 'solo' && onCompleteSolo) {
        setPrintedStripUrl(stripDataUrl);
        await onCompleteSolo(stripDataUrl);
        return;
      }

      // Duo Guest completes Day 14!
      const res = await fetch('/api/photobooth/duo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'guest',
          frames: myValidFrames,
          finalStripDataUrl: stripDataUrl,
          paperStyle,
          stickers,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSaveError(json.error || 'Could not finish the strip.');
        setSaving(false);
        return;
      }
      setPrintedStripUrl(json.finalStripUrl || stripDataUrl);
      setPhase('printed');
    } catch {
      setSaveError('Could not render or save your photo strip.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyInvite = async () => {
    const url = `${window.location.origin}/?room=${roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // ignore
    }
  };

  if (duoLoading) {
    return (
      <div className="cotton-paper" style={{ padding: 36, textAlign: 'center', maxWidth: 480, margin: '24px auto' }}>
        Warming up the Day 14 Photo Booth…
      </div>
    );
  }

  // Printed Dispenser Reveal (Day 14 completed!)
  if (phase === 'printed' && printedStripUrl) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'center', maxWidth: 740, margin: '0 auto' }}>
        <div style={{ textAlign: 'center', color: '#FDFBF4' }}>
          <div className="font-mono" style={{ fontSize: '0.8rem', color: '#F4CF67', letterSpacing: 2 }}>
            ★ DAY {String(dayIndex).padStart(2, '0')} · PHOTO BOOTH COMPLETE ★
          </div>
          <h2 className="font-display" style={{ margin: '4px 0 0', fontSize: '2rem', color: '#FDFBF4' }}>
            {caption}
          </h2>
        </div>

        <DispenserReveal
          stripUrl={printedStripUrl}
          heading={mode === 'duo' ? 'OUR STRIP' : `DAY ${dayIndex} STRIP`}
          subtitle={`${caption.toLowerCase()} · ${dateLabel}`}
          animatePrint
          actionLabel={onCompleteDuo ? 'Back to Advent House →' : undefined}
          onAction={onCompleteDuo}
        />
      </div>
    );
  }

  // Host waiting for partner to complete the right half on Day 14
  if (isDuoHostWaiting && duoState) {
    return (
      <div style={{ maxWidth: 720, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
        {onBack && (
          <button type="button" className="btn-paper" onClick={onBack} style={{ alignSelf: 'flex-start' }}>
            ← Back to Advent House
          </button>
        )}
        <div
          className="cotton-paper"
          style={{
            padding: '24px 26px',
            background: '#EDE8E0',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: 24,
            alignItems: 'center',
          }}
        >
          {/* Half-finished vertical strip preview */}
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <div style={{ width: 240, background: '#F6F4EF', padding: '12px 12px 16px', boxShadow: '0 14px 28px rgba(0,0,0,0.22)' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      aspectRatio: '2 / 1',
                      background: '#181614',
                      position: 'relative',
                    }}
                  >
                    {duoState.hostFrameUrls[i] && (
                      <img
                        src={duoState.hostFrameUrls[i]}
                        alt={`Your pose ${i + 1}`}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    )}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        border: '1.5px dashed rgba(246, 242, 234, 0.4)',
                        margin: 4,
                        color: 'rgba(246, 242, 234, 0.72)',
                        fontSize: '0.68rem',
                        fontFamily: 'var(--font-mono)',
                      }}
                    >
                      their half
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Waiting message & link */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="font-mono" style={{ fontSize: '0.78rem', color: '#8E1F24', letterSpacing: 1.5, fontWeight: 700 }}>
              ★ HALF 1 OF 2 READY
            </div>
            <h2 className="font-display" style={{ margin: 0, fontSize: '1.9rem', color: '#161412' }}>
              Waiting for {partnerName || 'your penfriend'} ♥
            </h2>
            <p style={{ margin: 0, color: '#5A534C', lineHeight: 1.55 }}>
              Your 4 left-half poses are developed and saved! Send the room link so{' '}
              <strong>{partnerName || 'your penfriend'}</strong> can take the right half and finish the strip together.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 4 }}>
              <button type="button" className="btn-crimson" onClick={handleCopyInvite}>
                {copiedLink ? '✓ Link Copied!' : 'Send Room Link ♥'}
              </button>
              <button
                type="button"
                className="btn-paper"
                onClick={() => {
                  setRetakingHost(true);
                  setCapturedFrames([null, null, null, null]);
                }}
              >
                Retake my half
              </button>
              <button type="button" className="btn-paper" onClick={() => loadDuoState(false)}>
                ↻ Refresh
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Decorate step (Solo Day 5/10 OR Duo Guest finishing Day 14!)
  if (phase === 'decorate') {
    const validMine = capturedFrames.filter((f): f is string => Boolean(f));
    const leftForDecor = isDuoGuestRole ? (duoState?.hostFrameUrls || []) : validMine;
    const rightForDecor = isDuoGuestRole ? validMine : undefined;

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 920, margin: '0 auto', width: '100%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            className="btn-paper"
            onClick={() => {
              setPhase('shoot');
              setCapturedFrames([null, null, null, null]);
            }}
          >
            ← Retake 4 Poses
          </button>
          <div className="font-mono" style={{ color: '#F4CF67', fontSize: '0.82rem', letterSpacing: 1.2 }}>
            ★ DECORATE &amp; PRINT YOUR STRIP ★
          </div>
        </div>

        <StickerDecorator
          mode={mode}
          leftFrames={leftForDecor}
          rightFrames={rightForDecor}
          paperStyle={paperStyle}
          setPaperStyle={setPaperStyle}
          stickers={stickers}
          setStickers={setStickers}
          caption={caption}
          setCaption={setCaption}
          dateLabel={dateLabel}
        />

        {saveError && (
          <div role="alert" style={{ textAlign: 'center', color: '#FFD2CC', fontWeight: 700 }}>
            {saveError}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 4 }}>
          <button
            type="button"
            className="btn-crimson"
            disabled={saving}
            onClick={handlePrintAndSave}
            style={{ padding: '13px 32px', fontSize: '1.12rem' }}
          >
            {saving
              ? 'Developing & Printing…'
              : mode === 'duo'
                ? 'Finish & Print Our Strip ♥'
                : 'Print & Hang Strip on Tree ✦'}
          </button>
        </div>
      </div>
    );
  }

  // Shoot Step — exact `other half` live strip-booth experience!
  const poseCues = mode === 'duo' ? DUO_POSE_CUES : SOLO_POSE_CUES;
  const allCaptured = capturedFrames.every((f) => Boolean(f));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 980, margin: '0 auto', width: '100%' }}>
      {/* Warm full-screen camera flash overlay */}
      {flashOn && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: '#FFFCF6',
            zIndex: 130,
            pointerEvents: 'none',
            opacity: 0.9,
          }}
        />
      )}

      {/* Hidden photo upload input fallback */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleUploadPhotos}
        style={{ display: 'none' }}
      />

      {mode === 'duo' && onBack && (
        <button type="button" className="btn-paper" onClick={onBack} style={{ alignSelf: 'flex-start' }}>
          ← Back to Advent House
        </button>
      )}

      <div
        className="cotton-paper"
        style={{
          background: '#EDE8E0',
          padding: '24px 24px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: 24,
          alignItems: 'center',
        }}
      >
        {/* Column 1: Editorial Intro & Controls (like `other half` left column) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <div style={{ fontSize: '1.2rem', color: '#C8342E', lineHeight: 1 }}>★</div>
            <h2
              style={{
                margin: '4px 0 6px',
                fontSize: '2.1rem',
                lineHeight: 0.96,
                letterSpacing: '-0.02em',
                textTransform: 'uppercase',
                color: '#161412',
                fontWeight: 900,
              }}
            >
              {mode === 'duo'
                ? isDuoGuestRole
                  ? 'FINISH THE STRIP'
                  : 'TAKE YOUR HALF'
                : '4 POSES · 1 STRIP'}
            </h2>
            <p style={{ margin: 0, color: '#5A534C', fontSize: '0.94rem', lineHeight: 1.5 }}>
              {mode === 'duo'
                ? isDuoGuestRole
                  ? `${duoState?.hostName || 'Your penfriend'} already took the left half! Line up your poses on the right & complete the heart on Frame 1.`
                  : 'Day 14 finale — no letter needed! Take your 4 left-half poses, then send to your penfriend to complete the right half together.'
                : `Day ${dayIndex} special — no crayon drawing or secret word! Snap 4 poses, decorate with holiday stickers, and hang your strip on the tree.`}
            </p>
          </div>

          {/* Filter pills (locked to host's filter when guest is completing duo strip so both halves match!) */}
          {!isDuoGuestRole && (
            <div>
              <div className="font-mono" style={{ fontSize: '0.72rem', color: '#5A534C', marginBottom: 6, fontWeight: 700 }}>
                DARKROOM FILM
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {(Object.keys(FILTER_LABELS) as PhotoboothFilterStyle[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    disabled={shooting}
                    onClick={() => setFilterStyle(f)}
                    style={{
                      padding: '5px 11px',
                      minHeight: 34,
                      borderRadius: 999,
                      border: filterStyle === f ? '2px solid #161412' : '1px solid rgba(22,20,18,0.22)',
                      background: filterStyle === f ? '#161412' : '#F6F4EF',
                      color: filterStyle === f ? '#F6F4EF' : '#161412',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                    }}
                  >
                    {FILTER_LABELS[f]}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Primary Start / Send Half / Upload buttons */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 4 }}>
            {!allCaptured ? (
              <>
                <button
                  type="button"
                  disabled={shooting}
                  onClick={runFourPoseSequence}
                  style={{
                    background: '#161412',
                    color: '#F6F4EF',
                    border: 'none',
                    borderRadius: 999,
                    padding: '12px 26px',
                    fontSize: '1.05rem',
                    fontWeight: 800,
                    cursor: shooting ? 'wait' : 'pointer',
                  }}
                >
                  {shooting ? `Snapping ${activeSlot + 1}/4…` : 'START ♥'}
                </button>
                <button
                  type="button"
                  disabled={shooting}
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    background: 'transparent',
                    color: '#161412',
                    border: '1.5px solid #161412',
                    borderRadius: 999,
                    padding: '10px 18px',
                    fontSize: '0.9rem',
                    fontWeight: 700,
                  }}
                >
                  Upload Photos
                </button>
              </>
            ) : (
              /* Host finished all 4 left-half poses in Duo mode */
              <>
                <button
                  type="button"
                  className="btn-crimson"
                  disabled={saving}
                  onClick={handleSendDuoHostHalf}
                  style={{ borderRadius: 999, padding: '12px 24px', fontSize: '1.02rem' }}
                >
                  {saving ? 'Saving your half…' : 'Send My Half ♥'}
                </button>
                <button
                  type="button"
                  className="btn-paper"
                  onClick={() => setCapturedFrames([null, null, null, null])}
                >
                  Retake
                </button>
              </>
            )}
          </div>

          {camError && (
            <div role="alert" style={{ color: '#A3283A', fontSize: '0.88rem', fontWeight: 700 }}>
              {camError}
            </div>
          )}
          {saveError && (
            <div role="alert" style={{ color: '#A3283A', fontSize: '0.88rem', fontWeight: 700 }}>
              {saveError}
            </div>
          )}
        </div>

        {/* Column 2: Centerpiece Vertical 4-Frame Live Strip Booth (Camera moves slot-by-slot!) */}
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <div
            style={{
              width: 'min(290px, 84vw)',
              background: '#F6F4EF',
              padding: '14px 12px 18px',
              boxShadow: '0 18px 36px rgba(18, 15, 12, 0.28)',
              borderRadius: 3,
              position: 'relative',
            }}
          >
            {/* Always-mounted live video element positioned smoothly inside the active slot! */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[0, 1, 2, 3].map((slot) => {
                const isLiveHere = slot === activeSlot && (shooting || (!allCaptured && camReady));
                const captured = capturedFrames[slot];
                const hostFrame = isDuoGuestRole ? duoState?.hostFrameUrls[slot] : null;

                return (
                  <div
                    key={slot}
                    style={{
                      position: 'relative',
                      width: '100%',
                      aspectRatio: mode === 'duo' ? '2 / 1' : '16 / 9',
                      background: '#181614',
                      overflow: 'hidden',
                      display: 'grid',
                      gridTemplateColumns: mode === 'duo' ? '1fr 1fr' : '1fr',
                    }}
                  >
                    {mode === 'duo' ? (
                      <>
                        {/* LEFT HALF */}
                        <div style={{ position: 'relative', overflow: 'hidden', background: '#141210' }}>
                          {isDuoGuestRole ? (
                            hostFrame && (
                              <img
                                src={hostFrame}
                                alt={`Host pose ${slot + 1}`}
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              />
                            )
                          ) : captured ? (
                            <img
                              src={captured}
                              alt={`Your pose ${slot + 1}`}
                              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            />
                          ) : isLiveHere ? (
                            <LiveVideoSlot videoRef={videoRef} filter={filterStyle} />
                          ) : (
                            <div style={placeholderStyle}>you · {slot + 1}/4</div>
                          )}
                        </div>

                        {/* RIGHT HALF */}
                        <div style={{ position: 'relative', overflow: 'hidden', background: '#1C1917' }}>
                          {isDuoGuestRole ? (
                            captured ? (
                              <img
                                src={captured}
                                alt={`Your pose ${slot + 1}`}
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              />
                            ) : isLiveHere ? (
                              <LiveVideoSlot videoRef={videoRef} filter={filterStyle} />
                            ) : (
                              <div style={placeholderStyle}>you go here</div>
                            )
                          ) : (
                            <div style={placeholderStyle}>their half</div>
                          )}
                        </div>

                        {/* 2px seam line */}
                        <div
                          style={{
                            position: 'absolute',
                            top: 0,
                            bottom: 0,
                            left: '50%',
                            width: 2,
                            transform: 'translateX(-1px)',
                            background: 'rgba(246, 242, 234, 0.5)',
                            pointerEvents: 'none',
                          }}
                        />

                        {/* Frame 1 iconic dashed heart alignment guide across center seam! */}
                        {slot === 0 && !heartStamped && (
                          <svg
                            viewBox="0 0 100 100"
                            style={{
                              position: 'absolute',
                              left: '50%',
                              top: '60%',
                              width: 44,
                              height: 44,
                              transform: 'translate(-50%, -50%)',
                              pointerEvents: 'none',
                              opacity: 0.78,
                            }}
                          >
                            <path
                              d="M50 84 C20 62 12 45 12 31 C12 18 22 11 33 11 C40 11 46 16 50 22 C54 16 60 11 67 11 C78 11 88 18 88 31 C88 45 80 62 50 84 Z"
                              fill="none"
                              stroke="#FFFCF6"
                              strokeWidth="3.2"
                              strokeDasharray="6 5"
                            />
                          </svg>
                        )}

                        {/* Paper-fold red heart stamped on Frame 1 when Guest snaps Pose 1! */}
                        {slot === 0 && heartStamped && (
                          <img
                            src={stickerToDataUrl(STICKER_BY_ID.get('paper_heart')!.svg)}
                            alt=""
                            className="animate-wax-pop"
                            style={{
                              position: 'absolute',
                              left: '50%',
                              top: '60%',
                              width: 46,
                              height: 46,
                              transform: 'translate(-50%, -50%)',
                              pointerEvents: 'none',
                            }}
                          />
                        )}
                      </>
                    ) : (
                      /* SOLO FULL FRAME */
                      <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
                        {captured ? (
                          <img
                            src={captured}
                            alt={`Pose ${slot + 1}`}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        ) : isLiveHere ? (
                          <LiveVideoSlot videoRef={videoRef} filter={filterStyle} />
                        ) : (
                          <div style={placeholderStyle}>pose {slot + 1} / 4</div>
                        )}
                      </div>
                    )}

                    {/* Big 3-2-1 countdown pop over the active slot */}
                    {isLiveHere && countdown !== null && (
                      <div
                        style={{
                          position: 'absolute',
                          inset: 0,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          background: 'rgba(14,12,10,0.22)',
                          color: '#FFFCF6',
                          fontSize: '3.2rem',
                          fontWeight: 900,
                          textShadow: '0 4px 16px rgba(0,0,0,0.6)',
                          pointerEvents: 'none',
                        }}
                      >
                        {countdown}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="font-mono" style={{ textAlign: 'center', marginTop: 10, fontSize: '0.7rem', color: '#5A534C' }}>
              ★ NIGHT POST · {dateLabel} ★
            </div>
          </div>
        </div>

        {/* Column 3: Live Pose Cue & 4-Beat Progress Bar */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="font-mono" style={{ fontSize: '0.72rem', color: '#8E1F24', letterSpacing: 1.5, fontWeight: 700 }}>
            POSE CUES
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {poseCues.map((cue, idx) => {
              const done = Boolean(capturedFrames[idx]);
              const active = shooting && activeSlot === idx;
              return (
                <div
                  key={cue}
                  style={{
                    padding: '8px 12px',
                    borderRadius: 10,
                    background: active ? '#161412' : done ? '#DDF0E4' : '#F6F4EF',
                    color: active ? '#F6F4EF' : done ? '#1C4B3F' : '#5A534C',
                    fontWeight: active || done ? 800 : 600,
                    fontSize: '0.92rem',
                    border: active ? '2px solid #C8342E' : '1px solid rgba(22,20,18,0.12)',
                  }}
                >
                  {done ? '✓ ' : active ? '● ' : ''}
                  {cue}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Offscreen persistent video element when not yet bound to an active slot */}
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        style={{ position: 'fixed', width: 1, height: 1, opacity: 0.001, pointerEvents: 'none' }}
      />
    </div>
  );
}

/**
 * Mirrors the live webcam stream cleanly into whichever strip slot is currently active!
 */
function LiveVideoSlot({
  videoRef,
  filter,
}: {
  videoRef: React.MutableRefObject<HTMLVideoElement | null>;
  filter: PhotoboothFilterStyle;
}) {
  const slotVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const src = videoRef.current;
    const dst = slotVideoRef.current;
    if (src && dst && src.srcObject) {
      dst.srcObject = src.srcObject;
      dst.play().catch(() => {});
    }
  }, [videoRef]);

  return (
    <video
      ref={slotVideoRef}
      playsInline
      muted
      autoPlay
      style={{
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        transform: 'scaleX(-1)',
        filter: getLiveFilterCss(filter),
        display: 'block',
      }}
    />
  );
}

const placeholderStyle: React.CSSProperties = {
  width: '100%',
  height: '100%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  border: '1.5px dashed rgba(246, 242, 234, 0.28)',
  color: 'rgba(246, 242, 234, 0.56)',
  fontSize: '0.72rem',
  fontFamily: 'var(--font-mono)',
};
