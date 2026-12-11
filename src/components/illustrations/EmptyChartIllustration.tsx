'use client';

import React from 'react';
import type { ChartTemplate, PromptKind } from '@/lib/types';

/**
 * Compact hand-inked empty chart / diagram / table / map templates
 * so the writer can fill in their own data in under a minute before summarising.
 */
export function EmptyChartIllustration({
  kind,
  template,
}: {
  kind: PromptKind;
  template?: ChartTemplate | null;
}) {
  if (kind === 'letter' || kind === 'task2' || kind === 'diary') return null;

  const categories = template?.categories || [];
  const rows = template?.rows || ['Row 1', 'Row 2', 'Row 3'];
  const cols = template?.columns || ['Col 1', 'Col 2'];

  return (
    <div
      style={{
        background: '#F6F1E4',
        border: '1.5px dashed rgba(139, 123, 109, 0.55)',
        borderRadius: 12,
        padding: '12px 14px',
        margin: '10px 0',
      }}
    >
      {kind === 'pie' && (
        <svg viewBox="0 0 320 142" width="100%" role="img" aria-label="Empty 4-slice pie chart">
          <circle cx="88" cy="72" r="54" fill="#FBF8F0" stroke="#3C2F28" strokeWidth="1.7" />
          <line x1="88" y1="72" x2="88" y2="18" stroke="#3C2F28" strokeWidth="1.4" />
          <line x1="88" y1="72" x2="142" y2="72" stroke="#3C2F28" strokeWidth="1.4" />
          <line x1="88" y1="72" x2="88" y2="126" stroke="#3C2F28" strokeWidth="1.4" />
          <line x1="88" y1="72" x2="34" y2="72" stroke="#3C2F28" strokeWidth="1.4" />
          <text x="106" y="54" fontSize="11" fill="#8B7B6D" fontFamily="var(--font-mono)">?%</text>
          <text x="106" y="96" fontSize="11" fill="#8B7B6D" fontFamily="var(--font-mono)">?%</text>
          <text x="54" y="96" fontSize="11" fill="#8B7B6D" fontFamily="var(--font-mono)">?%</text>
          <text x="54" y="54" fontSize="11" fill="#8B7B6D" fontFamily="var(--font-mono)">?%</text>
          {(categories.length === 4 ? categories : ['Slice 1', 'Slice 2', 'Slice 3', 'Slice 4']).map(
            (label, idx) => {
              const y = 26 + idx * 27;
              return (
                <g key={idx}>
                  <rect
                    x="166"
                    y={y}
                    width="14"
                    height="14"
                    rx="3"
                    fill={['#C89B45', '#C8443C', '#2E6A4E', '#3E6594'][idx]}
                    opacity="0.55"
                  />
                  <text
                    x="188"
                    y={y + 11}
                    fontSize="12"
                    fill="#382E28"
                    fontFamily="var(--font-body)"
                    fontWeight="700"
                  >
                    {label} — ___%
                  </text>
                </g>
              );
            }
          )}
        </svg>
      )}

      {kind === 'line' && (
        <svg viewBox="0 0 320 144" width="100%" role="img" aria-label="Empty 4-point line graph">
          <line x1="44" y1="18" x2="44" y2="112" stroke="#3C2F28" strokeWidth="1.6" />
          <line x1="44" y1="112" x2="300" y2="112" stroke="#3C2F28" strokeWidth="1.6" />
          <text x="36" y="24" textAnchor="end" fontSize="10" fill="#6D5E52" fontFamily="var(--font-mono)">10</text>
          <text x="36" y="68" textAnchor="end" fontSize="10" fill="#6D5E52" fontFamily="var(--font-mono)">5</text>
          <text x="36" y="114" textAnchor="end" fontSize="10" fill="#6D5E52" fontFamily="var(--font-mono)">0</text>
          {[36, 66, 90].map((y) => (
            <line
              key={y}
              x1="46"
              y1={y}
              x2="296"
              y2={y}
              stroke="#8B7B6D"
              strokeWidth="0.9"
              strokeDasharray="3 5"
              opacity="0.45"
            />
          ))}
          <path
            d="M 76 74 L 142 46 L 208 66 L 274 36"
            fill="none"
            stroke="#C8443C"
            strokeWidth="1.8"
            strokeDasharray="5 5"
            opacity="0.55"
          />
          {(categories.length === 4 ? categories : ['Mar', 'Jun', 'Sep', 'Dec']).map((m, idx) => {
            const cx = 76 + idx * 66;
            const cy = [74, 46, 66, 36][idx];
            return (
              <g key={m}>
                <circle cx={cx} cy={cy} r="4.5" fill="#FBF8F0" stroke="#C8443C" strokeWidth="1.8" />
                <text
                  x={cx}
                  y="132"
                  textAnchor="middle"
                  fontSize="11.5"
                  fill="#382E28"
                  fontFamily="var(--font-mono)"
                  fontWeight="700"
                >
                  {m}
                </text>
              </g>
            );
          })}
        </svg>
      )}

      {kind === 'table' && (
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            fontSize: '0.88rem',
            color: '#382E28',
            background: '#FBF8F0',
            borderRadius: 6,
            overflow: 'hidden',
          }}
        >
          <thead>
            <tr style={{ background: '#EFE6D2' }}>
              <th style={{ textAlign: 'left', padding: '6px 8px', border: '1px solid rgba(139,123,109,0.35)' }}>
                Category
              </th>
              {cols.slice(0, 2).map((c) => (
                <th
                  key={c}
                  style={{ textAlign: 'left', padding: '6px 8px', border: '1px solid rgba(139,123,109,0.35)' }}
                >
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 3).map((r) => (
              <tr key={r}>
                <td style={{ padding: '6px 8px', fontWeight: 700, border: '1px solid rgba(139,123,109,0.35)' }}>
                  {r}
                </td>
                <td style={{ padding: '6px 8px', color: '#8B7B6D', border: '1px solid rgba(139,123,109,0.35)' }}>
                  ………
                </td>
                <td style={{ padding: '6px 8px', color: '#8B7B6D', border: '1px solid rgba(139,123,109,0.35)' }}>
                  ………
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {kind === 'process' && (
        <svg viewBox="0 0 320 96" width="100%" role="img" aria-label="Empty 4-step process diagram">
          {(categories.length === 4 ? categories : ['Step 1', 'Step 2', 'Step 3', 'Step 4']).map(
            (label, i) => {
              const x = 10 + i * 78;
              return (
                <g key={i}>
                  <rect
                    x={x}
                    y="22"
                    width="64"
                    height="50"
                    rx="7"
                    fill="#FBF8F0"
                    stroke="#3C2F28"
                    strokeWidth="1.5"
                  />
                  <text
                    x={x + 32}
                    y="44"
                    textAnchor="middle"
                    fontSize="11"
                    fill="#2E6A4E"
                    fontFamily="var(--font-mono)"
                    fontWeight="700"
                  >
                    {label}
                  </text>
                  <line
                    x1={x + 12}
                    y1="58"
                    x2={x + 52}
                    y2="58"
                    stroke="#8B7B6D"
                    strokeWidth="1.2"
                    strokeDasharray="3 3"
                  />
                  {i < 3 && (
                    <path
                      d={`M ${x + 66} 47 L ${x + 76} 47`}
                      stroke="#C8443C"
                      strokeWidth="1.8"
                      markerEnd="none"
                    />
                  )}
                </g>
              );
            }
          )}
        </svg>
      )}

      {kind === 'maps' && (
        <svg viewBox="0 0 320 138" width="100%" role="img" aria-label="Two room plans: then and now">
          <text x="78" y="15" textAnchor="middle" fontSize="11" fill="#382E28" fontFamily="var(--font-mono)" fontWeight="700">
            THEN
          </text>
          <rect x="14" y="22" width="128" height="86" rx="6" fill="#FBF8F0" stroke="#3C2F28" strokeWidth="1.5" />
          <line x1="14" y1="65" x2="142" y2="65" stroke="#8B7B6D" strokeWidth="1" strokeDasharray="4 4" opacity="0.45" />
          <line x1="78" y1="22" x2="78" y2="108" stroke="#8B7B6D" strokeWidth="1" strokeDasharray="4 4" opacity="0.45" />

          <text x="160" y="70" textAnchor="middle" fontSize="15" fill="#C8443C" fontWeight="700">→</text>

          <text x="242" y="15" textAnchor="middle" fontSize="11" fill="#382E28" fontFamily="var(--font-mono)" fontWeight="700">
            NOW
          </text>
          <rect x="178" y="22" width="128" height="86" rx="6" fill="#FBF8F0" stroke="#3C2F28" strokeWidth="1.5" />
          <line x1="178" y1="65" x2="306" y2="65" stroke="#8B7B6D" strokeWidth="1" strokeDasharray="4 4" opacity="0.45" />
          <line x1="242" y1="22" x2="242" y2="108" stroke="#8B7B6D" strokeWidth="1" strokeDasharray="4 4" opacity="0.45" />

          <text x="160" y="128" textAnchor="middle" fontSize="10.5" fill="#5E5046" fontFamily="var(--font-mono)">
            Items: {(categories.length ? categories : ['Bed', 'Desk', 'Window', '+ One']).join(' · ')}
          </text>
        </svg>
      )}

      {template?.note && (
        <div
          style={{
            marginTop: 6,
            fontSize: '0.82rem',
            color: '#6D5E52',
            fontStyle: 'italic',
            textAlign: 'center',
          }}
        >
          {template.note}
        </div>
      )}
    </div>
  );
}
