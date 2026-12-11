'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { ClientDraftTopic, TopicFormat } from '@/lib/types';
import { PuppyMascot } from './illustrations/PuppyMascot';

interface TopicDraftPayload {
  status: 'drafting' | 'waiting_partner' | 'complete';
  requiredCount: number;
  pool?: ClientDraftTopic[];
  myPicks: string[] | null;
  partnerJoined: boolean;
  partnerName: string | null;
  partnerPicked: boolean;
}

interface TopicDraftScreenProps {
  roomCode: string;
  day1Open: boolean;
  day1Sealed: boolean;
  onWriteDay1: () => void;
  onComplete: () => void;
}

const FORMAT_META: Record<TopicFormat, { label: string; color: string; bg: string }> = {
  letter: { label: 'Letter', color: '#8E1F24', bg: '#FBECEB' },
  chart: { label: 'Chart', color: '#1C4B3F', bg: '#E5F2EC' },
  task2: { label: 'Task 2', color: '#2C4A73', bg: '#E8EFF8' },
  diary: { label: 'Diary', color: '#8A5A3B', bg: '#F6ECE0' },
};

/**
 * Shown ONLY right after a room is created until both members lock in their picks
 * and the server automatically builds the Days 2–13 schedule.
 * Displays ONLY teaser titles + format + length (NEVER hidden tags or full tasks).
 */
export function TopicDraftScreen({
  roomCode,
  day1Open,
  day1Sealed,
  onWriteDay1,
  onComplete,
}: TopicDraftScreenProps) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<TopicDraftPayload | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [filter, setFilter] = useState<'all' | TopicFormat>('all');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const loadDraft = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch('/api/topic-draft', { cache: 'no-store' });
      const json = (await res.json()) as TopicDraftPayload;
      if (!res.ok) return;
      if (json.status === 'complete') {
        onComplete();
        return;
      }
      setData(json);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [onComplete]);

  useEffect(() => {
    loadDraft(false);
  }, [loadDraft]);

  // While waiting for partner, poll gently every 8s so the room unlocks automatically
  useEffect(() => {
    if (data?.status !== 'waiting_partner') return;
    const id = window.setInterval(() => loadDraft(true), 8000);
    return () => window.clearInterval(id);
  }, [data?.status, loadDraft]);

  const requiredCount = data?.requiredCount ?? 8;
  const pool = data?.pool ?? [];

  const filteredPool = useMemo(
    () => (filter === 'all' ? pool : pool.filter((t) => t.format === filter)),
    [pool, filter]
  );

  const togglePick = (id: string) => {
    setError(null);
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= requiredCount) return prev;
      return [...prev, id];
    });
  };

  const handleRandomPick = () => {
    setError(null);
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    setSelected(shuffled.slice(0, requiredCount).map((t) => t.id));
  };

  const handleSubmit = async () => {
    if (selected.length !== requiredCount || submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/topic-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ picks: selected }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Could not save your picks.');
        setSubmitting(false);
        return;
      }
      if (json.status === 'complete' || json.scheduleReady) {
        onComplete();
        return;
      }
      await loadDraft(false);
    } catch {
      setError('Network error while saving your picks.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyInvite = async () => {
    const url = `${window.location.origin}/?room=${roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // ignore
    }
  };

  if (loading || !data) {
    return (
      <div className="cotton-paper" style={{ padding: 36, textAlign: 'center', maxWidth: 500, margin: '24px auto' }}>
        Preparing your 28 topic cards…
      </div>
    );
  }

  // Waiting state after caller locked in their picks
  if (data.status === 'waiting_partner') {
    const chosenTopics = pool.filter((t) => data.myPicks?.includes(t.id));
    return (
      <div style={{ maxWidth: 660, margin: '12px auto', width: '100%' }}>
        <div className="velvet-envelope">
          <div className="cotton-paper" style={{ padding: '28px 28px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center' }}>
            <PuppyMascot pose="celebrate" hat="santa" size={112} />
            <div className="font-mono" style={{ fontSize: '0.78rem', color: '#2E6A4E', letterSpacing: 1.4, fontWeight: 700 }}>
              TOPIC DRAFT · YOUR PICKS ARE IN
            </div>
            <h2 className="font-display" style={{ margin: 0, fontSize: '1.85rem', color: '#C8443C' }}>
              Waiting for {data.partnerName || 'your penfriend'}…
            </h2>
            <p style={{ margin: 0, color: '#5E5046', maxWidth: 460, lineHeight: 1.5 }}>
              As soon as {data.partnerName || 'your penfriend'} picks their {requiredCount} topics,
              we&apos;ll mix both lists into your secret Days 2–13 calendar automatically!
            </p>

            {chosenTopics.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginTop: 4 }}>
                {chosenTopics.map((t) => (
                  <span
                    key={t.id}
                    style={{
                      background: '#F6F1E4',
                      border: '1px dashed rgba(139,123,109,0.5)',
                      borderRadius: 999,
                      padding: '4px 11px',
                      fontSize: '0.86rem',
                      color: '#382E28',
                      fontWeight: 700,
                    }}
                  >
                    ✓ {t.teaser}
                  </span>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 8 }}>
              {!data.partnerJoined && (
                <button type="button" className="btn-gold" onClick={handleCopyInvite}>
                  {copied ? '✓ Invite Link Copied' : `Copy Invite Link (${roomCode})`}
                </button>
              )}
              {day1Open && !day1Sealed && (
                <button type="button" className="btn-crimson" onClick={onWriteDay1}>
                  Write Day 1 while waiting →
                </button>
              )}
              {day1Sealed && (
                <span style={{ color: '#2E6A4E', fontWeight: 700, fontSize: '0.92rem', alignSelf: 'center' }}>
                  ✓ Day 1 letter sealed!
                </span>
              )}
              <button type="button" className="btn-paper" onClick={() => loadDraft(false)}>
                ↻ Check status
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 980, margin: '0 auto', width: '100%' }}>
      {/* Header banner */}
      <section className="cotton-paper" style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <div className="font-mono" style={{ fontSize: '0.76rem', color: '#2E6A4E', letterSpacing: 1.4, fontWeight: 700 }}>
              ROOM SETUP · ONE-TIME TOPIC DRAFT
            </div>
            <h1 className="font-display" style={{ margin: '2px 0 4px', fontSize: '1.9rem', color: '#C8443C' }}>
              Pick {requiredCount} Topics You&apos;d Love
            </h1>
            <p style={{ margin: 0, color: '#5E5046', fontSize: '0.96rem' }}>
              Day 1 (<em>Hello, penfriend</em>) &amp; Day 14 (<em>Looking back</em>) are fixed.
              Pick {requiredCount} teasers below — once {data.partnerName || 'your penfriend'} picks too,
              we build Days 2–13 together!
            </p>
          </div>

          {day1Open && !day1Sealed && (
            <button type="button" className="btn-paper" onClick={onWriteDay1}>
              ✎ Write Day 1 now
            </button>
          )}
        </div>

        {/* Filter pills + status */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, paddingTop: 6, borderTop: '1px dashed rgba(139,123,109,0.35)' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {(
              [
                { id: 'all', label: `All (${pool.length})` },
                { id: 'letter', label: `Letter (${pool.filter((t) => t.format === 'letter').length})` },
                { id: 'chart', label: `Chart (${pool.filter((t) => t.format === 'chart').length})` },
                { id: 'task2', label: `Task 2 (${pool.filter((t) => t.format === 'task2').length})` },
                { id: 'diary', label: `Diary (${pool.filter((t) => t.format === 'diary').length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={filter === tab.id ? 'btn-gold' : 'btn-paper'}
                style={{ padding: '5px 12px', minHeight: 34, fontSize: '0.88rem' }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {data.partnerPicked && (
              <span style={{ fontSize: '0.84rem', color: '#2E6A4E', fontWeight: 700 }}>
                ✓ {data.partnerName || 'Partner'} already picked!
              </span>
            )}
            <button
              type="button"
              className="btn-paper"
              onClick={handleRandomPick}
              style={{ padding: '5px 12px', minHeight: 34, fontSize: '0.86rem' }}
            >
              ✦ Random {requiredCount}
            </button>
          </div>
        </div>
      </section>

      {/* 28 teaser cards grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(215px, 1fr))',
          gap: 12,
        }}
      >
        {filteredPool.map((topic) => {
          const isPicked = selected.includes(topic.id);
          const atLimit = !isPicked && selected.length >= requiredCount;
          const meta = FORMAT_META[topic.format];
          return (
            <button
              key={topic.id}
              type="button"
              onClick={() => togglePick(topic.id)}
              disabled={atLimit}
              aria-pressed={isPicked}
              className="cotton-paper"
              style={{
                padding: '14px 16px',
                textAlign: 'left',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                cursor: atLimit ? 'not-allowed' : 'pointer',
                opacity: atLimit ? 0.58 : 1,
                border: isPicked ? '2.5px solid #C8443C' : '1.5px solid rgba(139,123,109,0.28)',
                background: isPicked ? '#FFF6DD' : undefined,
                transform: isPicked ? 'translateY(-2px)' : 'none',
                transition: 'transform 120ms ease, border-color 120ms ease',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                <span
                  className="font-mono"
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    color: meta.color,
                    background: meta.bg,
                    padding: '2px 8px',
                    borderRadius: 999,
                    textTransform: 'uppercase',
                  }}
                >
                  {meta.label}
                </span>
                <span className="font-mono" style={{ fontSize: '0.72rem', color: '#7A685B' }}>
                  {isPicked ? '✓ Picked' : topic.level === 'long' ? '120w · 15m' : '80w · 10m'}
                </span>
              </div>
              <div style={{ fontSize: '1.04rem', fontWeight: 800, color: '#2A211C', lineHeight: 1.32 }}>
                {topic.teaser}
              </div>
            </button>
          );
        })}
      </div>

      {/* Bottom lock-in bar */}
      <div
        className="cotton-paper"
        style={{
          position: 'sticky',
          bottom: 12,
          padding: '14px 20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          boxShadow: '0 10px 26px rgba(15, 22, 38, 0.35)',
        }}
      >
        <div>
          <span
            className="font-mono"
            style={{
              fontSize: '0.96rem',
              fontWeight: 800,
              color: selected.length === requiredCount ? '#2E6A4E' : '#C8443C',
            }}
          >
            {selected.length} / {requiredCount} topics picked
          </span>
          {error && (
            <div role="alert" style={{ color: '#C8443C', fontSize: '0.86rem', fontWeight: 700, marginTop: 2 }}>
              {error}
            </div>
          )}
        </div>

        <button
          type="button"
          className="btn-crimson"
          disabled={selected.length !== requiredCount || submitting}
          onClick={handleSubmit}
          style={{ padding: '11px 24px', fontSize: '1.05rem' }}
        >
          {submitting ? 'Saving picks…' : `Lock in my ${requiredCount} picks ✦`}
        </button>
      </div>
    </div>
  );
}
