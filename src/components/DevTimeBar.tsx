'use client';

import React, { useState } from 'react';
import { DEV_TIME_PRESETS } from '@/lib/time';

interface DevTimeBarProps {
  displayDate: string;
  simulatedTimeIso: string | null;
  onTimeChanged: () => void;
}

/**
 * Understated editorial Dev Clock strip (NODE_ENV=development only).
 */
export function DevTimeBar({
  displayDate,
  simulatedTimeIso,
  onTimeChanged,
}: DevTimeBarProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const applyTime = async (iso: string | null) => {
    setBusy(true);
    try {
      await fetch('/api/dev/time', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ iso }),
      });
      onTimeChanged();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="font-mono"
      style={{
        background: 'rgba(26, 46, 76, 0.78)',
        backdropFilter: 'blur(8px)',
        border: '1px dashed rgba(232, 202, 130, 0.5)',
        borderRadius: 10,
        padding: '7px 14px',
        color: '#F6F1E4',
        fontSize: '0.78rem',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <span>
          DEV CLOCK · <strong style={{ color: '#E8CA82' }}>{displayDate}</strong>
          {simulatedTimeIso ? ' (simulated)' : ' (live server clock)'}
        </span>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          {open &&
            DEV_TIME_PRESETS.map((p) => {
              const active = simulatedTimeIso === new Date(p.iso).toISOString();
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={busy}
                  onClick={() => applyTime(p.iso)}
                  style={{
                    background: active ? '#E8CA82' : 'rgba(246, 241, 228, 0.1)',
                    color: active ? '#2A211C' : '#F6F1E4',
                    border: '1px solid rgba(232, 202, 130, 0.45)',
                    borderRadius: 6,
                    padding: '4px 10px',
                    minHeight: 34,
                    fontSize: '0.75rem',
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          {open && (
            <button
              type="button"
              disabled={busy}
              onClick={() => applyTime(null)}
              style={{
                background: '#8E1F24',
                color: '#FBF8F0',
                border: 'none',
                borderRadius: 6,
                padding: '4px 10px',
                minHeight: 34,
                fontSize: '0.75rem',
              }}
            >
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            style={{
              background: 'rgba(232, 202, 130, 0.16)',
              color: '#E8CA82',
              border: '1px solid rgba(232, 202, 130, 0.45)',
              borderRadius: 6,
              padding: '4px 11px',
              minHeight: 34,
              fontSize: '0.75rem',
            }}
          >
            {open ? 'Hide Presets' : 'Simulate Date'}
          </button>
        </div>
      </div>
    </div>
  );
}
