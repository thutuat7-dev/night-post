'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  CHRISTMAS_JOURNEY_PRESETS,
  CLASSIC_14_DAY_PRESET,
  getJourneyPreset,
} from '@/lib/journeyPresets';
import { getRecommendedChristmasPresetDays } from '@/lib/time';
import type { StringColor } from '@/lib/types';
import { PuppyMascot } from './illustrations/PuppyMascot';

interface OnboardingGateProps {
  initialRoomCode?: string;
  onAuthenticated: () => void;
}

interface RoomPreview {
  code: string;
  memberCount: number;
  isFull: boolean;
  members: Array<{ id: string; displayName: string; stringColor: StringColor }>;
}

/**
 * Widescreen Desktop 2-Column Editorial Landing Spread:
 * - Left: Framed gouache winter storybook print (Refs 3, 4, 5)
 * - Right: Open crimson velvet envelope with speckled cotton stationery card & brass paperclip (Refs 10 & 11)
 */
export function OnboardingGate({
  initialRoomCode = '',
  onAuthenticated,
}: OnboardingGateProps) {
  const [mode, setMode] = useState<'create' | 'join'>(initialRoomCode ? 'join' : 'create');
  const [roomCode, setRoomCode] = useState(initialRoomCode.toUpperCase());
  const [preview, setPreview] = useState<RoomPreview | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [displayName, setDisplayName] = useState('');
  const [pin, setPin] = useState('');
  const [stringColor, setStringColor] = useState<StringColor>('brick_red');
  const autoMatch = useMemo(() => getRecommendedChristmasPresetDays(new Date()), []);
  const [presetDays, setPresetDays] = useState<number>(autoMatch.recommendedDays);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [publicStats, setPublicStats] = useState<{
    totalRooms: number;
    totalLetters: number;
    totalReports: number;
    totalWords: number;
  } | null>(null);

  useEffect(() => {
    fetch('/api/public-stats')
      .then((r) => (r.ok ? r.json() : null))
      .then((stats) => {
        if (stats && typeof stats.totalRooms === 'number') setPublicStats(stats);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const clean = roomCode.trim().toUpperCase();
    if (mode !== 'join' || clean.length !== 6) {
      setPreview(null);
      setSelectedMemberId('');
      return;
    }
    let active = true;
    fetch(`/api/rooms/${encodeURIComponent(clean)}`)
      .then(async (res) => (res.ok ? ((await res.json()) as RoomPreview) : null))
      .then((data) => {
        if (!active) return;
        setPreview(data);
        if (data?.isFull && data.members.length > 0) {
          setSelectedMemberId(data.members[0].id);
        }
      })
      .catch(() => {
        if (active) setPreview(null);
      });
    return () => {
      active = false;
    };
  }, [mode, roomCode]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName,
          pin,
          stringColor,
          scheduleMode: 'christmas_auto',
          presetDays,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Could not create room.');
        return;
      }
      onAuthenticated();
    } catch {
      setError('Network error.');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinOrLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const cleanCode = roomCode.trim().toUpperCase();
    try {
      const isLogin = Boolean(selectedMemberId);
      const res = await fetch(`/api/rooms/${encodeURIComponent(cleanCode)}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          isLogin
            ? { mode: 'login', memberId: selectedMemberId, pin }
            : { mode: 'join', displayName, pin }
        ),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Could not enter room.');
        return;
      }
      onAuthenticated();
    } catch {
      setError('Network error.');
    } finally {
      setLoading(false);
    }
  };

  const handleTryDemo = async () => {
    setError(null);
    setDemoLoading(true);
    try {
      const res = await fetch('/api/demo', { method: 'POST' });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Could not launch interactive demo.');
        return;
      }
      onAuthenticated();
    } catch {
      setError('Network error.');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="spread-onboarding">
      {/* Left: Framed Gouache Storybook Winter Print (Refs 3, 4, 5) */}
      <div
        className="cotton-paper"
        style={{
          padding: '22px 22px 26px',
          borderRadius: 14,
        }}
      >
        <div
          style={{
            position: 'relative',
            borderRadius: 8,
            overflow: 'hidden',
            background: 'linear-gradient(180deg, #3B6290 0%, #4E78A6 55%, #375B87 100%)',
          }}
        >
          <svg
            viewBox="0 0 520 470"
            width="100%"
            style={{ display: 'block' }}
            role="img"
            aria-label="Storybook winter night print with a pine tree, glowing coral star, winding snow path, and two penfriends"
          >
            <defs>
              <filter id="print-blur" x="-10%" y="-10%" width="120%" height="120%">
                <feGaussianBlur stdDeviation="2.2" />
              </filter>
              <linearGradient id="path-cream" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FBF3EC" />
                <stop offset="100%" stopColor="#EADAD3" />
              </linearGradient>
            </defs>

            {/* Editorial red print title top-left (Ref 5) */}
            <text
              x="28"
              y="52"
              fill="#FBF8F0"
              fontFamily="var(--font-display), Georgia, serif"
              fontSize="26"
              fontWeight="700"
              letterSpacing="1"
            >
              NIGHT POST
            </text>
            <text
              x="29"
              y="74"
              fill="#E8CA82"
              fontFamily="var(--font-mono), monospace"
              fontSize="11.5"
              letterSpacing="2"
            >
              DEC 11 – DEC 25 · 2026
            </text>

            {/* Delicate 8-point starbursts (Refs 3 & 4) */}
            {[
              [310, 48, 0.8, '#FBF8F0'],
              [420, 74, 1.0, '#E8CA82'],
              [468, 148, 0.65, '#FBF8F0'],
              [265, 118, 0.65, '#FBF8F0'],
              [82, 146, 0.72, '#FBF8F0'],
              [370, 176, 0.78, '#E8CA82'],
            ].map(([cx, cy, s, c], i) => (
              <g key={i} transform={`translate(${cx}, ${cy}) scale(${s})`}>
                <path
                  d="M0 -11 L2 -3 L8 -7 L3 -1 L11 0 L3 1 L8 7 L2 3 L0 11 L-2 3 L-8 7 L-3 1 L-11 0 L-3 -1 L-8 -7 L-2 -3 Z"
                  fill={String(c)}
                />
              </g>
            ))}

            {/* Soft snow slopes & winding cream-blush path (Refs 3 & 4) */}
            <path d="M 0 325 Q 160 288 330 335 T 520 315 L 520 470 L 0 470 Z" fill="#6D91B9" opacity="0.55" filter="url(#print-blur)" />
            <path d="M 0 355 Q 190 310 380 356 T 520 345 L 520 470 L 0 470 Z" fill="url(#path-cream)" />
            <path d="M 0 415 Q 200 375 410 422 T 520 408 L 520 470 L 0 470 Z" fill="#89A8CA" opacity="0.48" filter="url(#print-blur)" />

            {/* Soft painterly Christmas pine tree with coral-red star (Ref 3) */}
            <g transform="translate(158, 336)">
              <g filter="url(#print-blur)">
                <polygon points="0,-168 -30,-104 30,-104" fill="#1F5943" />
                <polygon points="0,-130 -44,-54 44,-54" fill="#1C523D" />
                <polygon points="0,-86 -58,0 58,0" fill="#184735" />
              </g>
              {/* Soft coral ornament berries */}
              <circle cx="-12" cy="-106" r="5" fill="#DF6757" />
              <circle cx="18" cy="-78" r="5" fill="#DF6757" />
              <circle cx="-26" cy="-42" r="5.5" fill="#DF6757" />
              <circle cx="28" cy="-18" r="5.5" fill="#DF6757" />
              <circle cx="-4" cy="-28" r="4.5" fill="#E8CA82" />
              {/* Large coral starburst on top (Ref 3!) */}
              <path
                d="M 0 -202 L 6 -178 L 24 -192 L 10 -173 L 34 -168 L 10 -163 L 24 -144 L 6 -158 L 0 -134 L -6 -158 L -24 -144 L -10 -163 L -34 -168 L -10 -173 L -24 -192 L -6 -178 Z"
                fill="#DF6757"
              />
            </g>

            {/* Two tiny warm red-coated penfriends walking together on the snow (Ref 3) */}
            <g transform="translate(274, 342)">
              {/* Long soft blue winter shadows */}
              <ellipse cx="-26" cy="48" rx="30" ry="4" fill="#7D9CC0" opacity="0.45" transform="rotate(-14 -26 48)" />
              <ellipse cx="14" cy="48" rx="28" ry="4" fill="#7D9CC0" opacity="0.45" transform="rotate(-14 14 48)" />
              {/* Person 1 */}
              <circle cx="0" cy="10" r="5.5" fill="#D55748" />
              <path d="M -9 38 L -5 17 L 6 17 L 11 38 Z" fill="#D55748" />
              <line x1="-2" y1="38" x2="-3" y2="48" stroke="#D55748" strokeWidth="3" strokeLinecap="round" />
              <line x1="4" y1="38" x2="5" y2="48" stroke="#D55748" strokeWidth="3" strokeLinecap="round" />
              {/* Person 2 */}
              <circle cx="36" cy="4" r="5.5" fill="#D55748" />
              <path d="M 29 36 L 31 12 L 42 12 L 44 36 Z" fill="#D55748" />
              <line x1="33" y1="36" x2="32" y2="48" stroke="#D55748" strokeWidth="3.2" strokeLinecap="round" />
              <line x1="40" y1="36" x2="41" y2="48" stroke="#D55748" strokeWidth="3.2" strokeLinecap="round" />
            </g>
          </svg>

          {/* Storybook puppy & little bird tucked at bottom-right of print */}
          <div style={{ position: 'absolute', right: 14, bottom: 6 }}>
            <PuppyMascot pose="wave" hat="santa" withBird={true} size={118} />
          </div>
        </div>

        {/* Editorial print colophon underneath */}
        <div style={{ marginTop: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.65rem', color: '#2A211C' }}>
              Fourteen Letters Before Christmas
            </h1>
            <p style={{ margin: '6px 0 0', fontSize: '0.95rem', color: '#5E5046', lineHeight: 1.55 }}>
              One short IELTS-style prompt each day, a 4-option reading check, a hand-drawn crayon stamp on the 3D tree, and one wax-sealed letter to unseal every day.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 12 }}>
              <button
                type="button"
                className="btn-gold"
                disabled={demoLoading}
                onClick={handleTryDemo}
                aria-label="Try one-click interactive demo room"
                style={{ padding: '8px 16px', fontSize: '0.92rem' }}
              >
                {demoLoading ? 'Setting up demo room…' : '✦ Try Interactive Demo (1 click)'}
              </button>
              {publicStats && publicStats.totalRooms > 0 && (
                <span className="font-mono" style={{ fontSize: '0.76rem', color: '#6D5E52' }}>
                  {publicStats.totalRooms} rooms · {publicStats.totalLetters} letters ·{' '}
                  {publicStats.totalWords.toLocaleString()} words
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Right: Open Crimson Velvet Envelope + Speckled Cotton Stationery Card (Refs 10 & 11) */}
      <div className="velvet-envelope" style={{ padding: '26px 24px 28px' }}>
        <div className="cotton-paper" style={{ padding: '28px 28px 26px', borderRadius: 10 }}>
          {/* Brass paperclip at top-left (Ref 10) */}
          <span className="paperclip-pin" aria-hidden="true" />

          {/* Torn stationery note pinned top-right (Ref 11) */}
          <div
            className="font-mono"
            style={{
              position: 'absolute',
              top: 14,
              right: 16,
              background: '#EFE7D6',
              color: '#8E1F24',
              padding: '4px 10px',
              fontSize: '0.72rem',
              letterSpacing: 1,
              transform: 'rotate(-2deg)',
              border: '1px dashed rgba(142, 31, 36, 0.35)',
            }}
          >
            FOR 2 PENFRIENDS
          </div>

          <div style={{ textAlign: 'center', marginTop: 8, marginBottom: 18 }}>
            <div className="font-mono" style={{ fontSize: '0.74rem', color: '#8E1F24', letterSpacing: 2 }}>
              NIGHT POST · AIR MAIL
            </div>
            <h2 style={{ margin: '6px 0 4px', fontSize: '1.75rem', color: '#8E1F24' }}>
              {mode === 'create' ? 'Open Your Postbox' : 'Enter Your Room'}
            </h2>
            <div className="gold-divider">✦</div>
          </div>

          {/* Segmented Stationery Tabs */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 8,
              background: '#EDE3CF',
              padding: 4,
              borderRadius: 10,
              marginBottom: 18,
            }}
          >
            <button
              type="button"
              onClick={() => {
                setMode('create');
                setError(null);
              }}
              aria-pressed={mode === 'create'}
              aria-label="Create a new two-person room"
              style={{
                minHeight: 44,
                borderRadius: 8,
                border: 'none',
                background: mode === 'create' ? '#FBF8F0' : 'transparent',
                color: mode === 'create' ? '#8E1F24' : '#5E5046',
                fontWeight: mode === 'create' ? 600 : 400,
                boxShadow: mode === 'create' ? '0 2px 6px rgba(0,0,0,0.08)' : 'none',
              }}
            >
              New Room
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('join');
                setError(null);
              }}
              aria-pressed={mode === 'join'}
              aria-label="Join or sign in to a room"
              style={{
                minHeight: 44,
                borderRadius: 8,
                border: 'none',
                background: mode === 'join' ? '#FBF8F0' : 'transparent',
                color: mode === 'join' ? '#8E1F24' : '#5E5046',
                fontWeight: mode === 'join' ? 600 : 400,
                boxShadow: mode === 'join' ? '0 2px 6px rgba(0,0,0,0.08)' : 'none',
              }}
            >
              Join / Sign In
            </button>
          </div>

          {mode === 'create' ? (
            <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.9rem', color: '#5E5046' }}>
                Display Name
                <input
                  type="text"
                  required
                  maxLength={24}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Linh or Mei"
                  className="stationery-input"
                />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.9rem', color: '#5E5046' }}>
                4–6 Digit Secret PIN (no email required)
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4,6}"
                  required
                  maxLength={6}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="••••"
                  className="stationery-input font-mono"
                />
              </label>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginBottom: 6 }}>
                  <span style={{ fontSize: '0.88rem', color: '#5E5046', fontWeight: 700 }}>
                    Countdown Template ({presetDays} {presetDays === 1 ? 'day' : 'days'})
                  </span>
                  {autoMatch.daysUntilDec25 >= 1 && autoMatch.daysUntilDec25 <= 14 && (
                    <span className="font-mono" style={{ fontSize: '0.72rem', color: '#2E6A4E', fontWeight: 700 }}>
                      ❄ {autoMatch.daysUntilDec25}d until Dec 25
                    </span>
                  )}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 5 }}>
                  {[...CHRISTMAS_JOURNEY_PRESETS, CLASSIC_14_DAY_PRESET].map((p) => {
                    const active = presetDays === p.days;
                    const isRecommended = p.days === autoMatch.recommendedDays;
                    return (
                      <button
                        key={p.days}
                        type="button"
                        onClick={() => setPresetDays(p.days)}
                        aria-pressed={active}
                        title={p.tagline}
                        style={{
                          minHeight: 34,
                          padding: '4px 2px',
                          borderRadius: 8,
                          border: active
                            ? '2px solid #8E1F24'
                            : isRecommended
                              ? '1.5px dashed #2E6A4E'
                              : '1px solid rgba(139,123,109,0.35)',
                          background: active ? '#8E1F24' : '#FBF8F0',
                          color: active ? '#FBF8F0' : '#382E28',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                        }}
                      >
                        {p.days}d{isRecommended ? '★' : ''}
                      </button>
                    );
                  })}
                </div>
                <div className="font-mono" style={{ fontSize: '0.72rem', color: '#7A685B', marginTop: 5 }}>
                  {getJourneyPreset(presetDays).tagline}
                </div>
              </div>

              <div>
                <div style={{ fontSize: '0.9rem', color: '#5E5046', marginBottom: 6 }}>
                  Choose your ornament ribbon colour:
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => setStringColor('brick_red')}
                    className={stringColor === 'brick_red' ? 'btn-crimson' : 'btn-paper'}
                    aria-pressed={stringColor === 'brick_red'}
                    aria-label="Choose crimson red ribbon"
                  >
                    ● Brick Red
                  </button>
                  <button
                    type="button"
                    onClick={() => setStringColor('pine_green')}
                    className={stringColor === 'pine_green' ? 'btn-pine' : 'btn-paper'}
                    aria-pressed={stringColor === 'pine_green'}
                    aria-label="Choose pine green ribbon"
                  >
                    ● Pine Green
                  </button>
                </div>
              </div>

              {error && (
                <div role="alert" style={{ color: '#8E1F24', fontSize: '0.9rem' }}>
                  {error}
                </div>
              )}

              <button
                type="submit"
                className="btn-crimson"
                disabled={loading}
                aria-label="Create room and get invite link"
                style={{ width: '100%', marginTop: 4 }}
              >
                {loading ? 'Preparing your postbox…' : 'Create Room & Get Invite Link →'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleJoinOrLogin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.9rem', color: '#5E5046' }}>
                6-Character Room Code
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  placeholder="X7K9M2"
                  className="stationery-input font-mono"
                  style={{ letterSpacing: 4, textTransform: 'uppercase' }}
                />
              </label>

              {preview && (
                <div
                  style={{
                    background: '#F6F1E4',
                    border: '1px dashed rgba(200, 155, 69, 0.7)',
                    borderRadius: 10,
                    padding: 12,
                  }}
                >
                  <div style={{ fontSize: '0.84rem', color: '#5E5046', marginBottom: 8 }}>
                    {preview.isFull
                      ? 'Select your name to sign in:'
                      : 'Sign in as an existing member, or join as penfriend #2:'}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {preview.members.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSelectedMemberId(m.id)}
                        className={selectedMemberId === m.id ? 'btn-gold' : 'btn-paper'}
                        aria-label={`Sign in as ${m.displayName}`}
                        style={{ padding: '6px 14px', fontSize: '0.88rem' }}
                      >
                        {m.displayName}
                      </button>
                    ))}
                    {!preview.isFull && (
                      <button
                        type="button"
                        onClick={() => setSelectedMemberId('')}
                        className={selectedMemberId === '' ? 'btn-pine' : 'btn-paper'}
                        aria-label="Join as new penfriend"
                        style={{ padding: '6px 14px', fontSize: '0.88rem' }}
                      >
                        + Join as Penfriend #2
                      </button>
                    )}
                  </div>
                </div>
              )}

              {!selectedMemberId && (
                <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.9rem', color: '#5E5046' }}>
                  Your Display Name
                  <input
                    type="text"
                    required
                    maxLength={24}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your name"
                    className="stationery-input"
                  />
                </label>
              )}

              <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.9rem', color: '#5E5046' }}>
                {selectedMemberId ? 'Your 4–6 Digit PIN' : 'Choose a 4–6 Digit PIN'}
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4,6}"
                  required
                  maxLength={6}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="••••"
                  className="stationery-input font-mono"
                />
              </label>

              {error && (
                <div role="alert" style={{ color: '#8E1F24', fontSize: '0.9rem' }}>
                  {error}
                </div>
              )}

              <button
                type="submit"
                className="btn-pine"
                disabled={loading || roomCode.length !== 6}
                aria-label="Enter penfriend room"
                style={{ width: '100%', marginTop: 4 }}
              >
                {loading
                  ? 'Unsealing door…'
                  : selectedMemberId
                    ? 'Sign In →'
                    : 'Join Penfriend Room →'}
              </button>
            </form>
          )}
        </div>

        {/* Subtle crimson ribbon bow footer on envelope flap (Ref 10) */}
        <div
          className="font-mono"
          style={{
            marginTop: 14,
            textAlign: 'center',
            color: 'rgba(251, 248, 240, 0.78)',
            fontSize: '0.76rem',
            letterSpacing: 1.5,
          }}
        >
          ✦ PRIVATE TWO-PERSON ROOM · SERVER-LOCKED UNTIL DEC 25 ✦
        </div>
      </div>
    </div>
  );
}
