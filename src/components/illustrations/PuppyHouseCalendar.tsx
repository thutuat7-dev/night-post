'use client';

import React from 'react';
import { getPhotoBoothModeForDay } from '@/lib/config';
import { getHouseGridForTotalDays, type DoorShapeSpec } from '@/lib/doorShapes';
import type { DaySummary, StringColor } from '@/lib/types';

interface PuppyHouseCalendarProps {
  phase: 'before_start' | 'writing' | 'opening';
  roofNumber: string;
  roofLabel: string;
  roofSubtext: string;
  days: DaySummary[];
  myColor: StringColor;
  partnerColor: StringColor;
  partnerName: string;
  activePickDayIndex: number | null;
  onSelectDay: (day: DaySummary) => void;
}

function renderCrayonDoodle(doodle: DoorShapeSpec['doodle']) {
  const s = 'url(#crayon-wobble)';
  switch (doodle) {
    case 'tree':
      return (
        <svg viewBox="0 0 48 48" width="32" height="32" filter={s} aria-hidden="true">
          <rect x="21" y="36" width="6" height="8" rx="2" fill="#8F5D3C" />
          <path d="M24 6 L12 20 L17 20 L9 36 L39 36 L31 20 L36 20 Z" fill="#2E6A4E" stroke="#FDFBF4" strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="24" cy="6" r="3.5" fill="#F2D264" />
          <circle cx="20" cy="24" r="2.2" fill="#E36252" />
          <circle cx="28" cy="30" r="2.2" fill="#F2D264" />
        </svg>
      );
    case 'stocking':
      return (
        <svg viewBox="0 0 48 48" width="34" height="34" filter={s} aria-hidden="true">
          <path d="M18 11 H31 V27 C31 35 37 36 34 40 C31 44 19 42 14 37 C10 33 13 28 18 27 Z" fill="#DF5C4E" stroke="#FDFBF4" strokeWidth="1.5" strokeLinejoin="round" />
          <rect x="15" y="7" width="19" height="7" rx="3" fill="#FDFBF4" />
          <circle cx="23" cy="24" r="2.2" fill="#F2D264" />
        </svg>
      );
    case 'gingerbread':
      return (
        <svg viewBox="0 0 48 48" width="34" height="34" filter={s} aria-hidden="true">
          <circle cx="24" cy="14" r="6.5" fill="#C98A55" stroke="#FDFBF4" strokeWidth="1.4" />
          <path d="M12 24 H36 M18 22 H30 V33 H18 Z M18 33 L15 43 M30 33 L33 43" fill="#C98A55" stroke="#C98A55" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="24" cy="25" r="1.8" fill="#DF5C4E" />
          <circle cx="24" cy="30" r="1.8" fill="#2E6A4E" />
        </svg>
      );
    case 'mitten':
      return (
        <svg viewBox="0 0 48 48" width="30" height="30" filter={s} aria-hidden="true">
          <path d="M16 36 V19 C16 12 29 12 29 19 V24 C34 22 37 27 33 31 L29 34 V36 Z" fill="#DF5C4E" stroke="#FDFBF4" strokeWidth="1.5" strokeLinejoin="round" />
          <rect x="14" y="34" width="18" height="6" rx="3" fill="#F6C8C1" />
        </svg>
      );
    case 'scarf':
      return (
        <svg viewBox="0 0 48 48" width="30" height="30" filter={s} aria-hidden="true">
          <path d="M10 18 Q24 23 38 18 V26 Q24 31 10 26 Z" fill="#DF5C4E" stroke="#FDFBF4" strokeWidth="1.4" />
          <path d="M27 25 L33 40 L24 41 L20 26 Z" fill="#DF5C4E" stroke="#FDFBF4" strokeWidth="1.4" />
          <line x1="15" y1="22" x2="33" y2="22" stroke="#FDFBF4" strokeWidth="2.4" strokeDasharray="4 4" />
        </svg>
      );
    case 'candle':
      return (
        <svg viewBox="0 0 48 48" width="30" height="30" filter={s} aria-hidden="true">
          <rect x="18" y="21" width="12" height="20" rx="3" fill="#FDFBF4" stroke="#8F5D3C" strokeWidth="1.5" />
          <path d="M24 8 C28 13 28 18 24 20 C20 18 20 13 24 8 Z" fill="#F4C244" />
        </svg>
      );
    case 'wreath':
      return (
        <svg viewBox="0 0 48 48" width="30" height="30" filter={s} aria-hidden="true">
          <circle cx="24" cy="24" r="12" fill="none" stroke="#3F7E58" strokeWidth="6.5" strokeDasharray="5 2" />
          <circle cx="24" cy="12" r="3" fill="#DF5C4E" />
          <circle cx="34" cy="22" r="2.2" fill="#F2D264" />
        </svg>
      );
    case 'star':
      return (
        <svg viewBox="0 0 48 48" width="30" height="30" filter={s} aria-hidden="true">
          <polygon points="24,7 28.5,18 40,19 31,27 34,39 24,32 14,39 17,27 8,19 19.5,18" fill="#F5D76E" stroke="#FDFBF4" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      );
    case 'candy':
      return (
        <svg viewBox="0 0 48 48" width="32" height="32" filter={s} aria-hidden="true">
          <path d="M20 40 V18 C20 10 32 10 32 18 C32 21 29 22 27 22" fill="none" stroke="#FDFBF4" strokeWidth="6" strokeLinecap="round" />
          <path d="M20 40 V18 C20 10 32 10 32 18 C32 21 29 22 27 22" fill="none" stroke="#DF5C4E" strokeWidth="6" strokeDasharray="5 6" strokeLinecap="round" />
        </svg>
      );
    case 'cocoa':
      return (
        <svg viewBox="0 0 48 48" width="30" height="30" filter={s} aria-hidden="true">
          <rect x="13" y="19" width="18" height="19" rx="4" fill="#FDFBF4" stroke="#382E28" strokeWidth="1.4" />
          <path d="M31 23 C38 23 38 33 31 33" fill="none" stroke="#FDFBF4" strokeWidth="3" />
          <ellipse cx="22" cy="21" rx="7" ry="2.5" fill="#8F5D3C" />
        </svg>
      );
    case 'gift':
      return (
        <svg viewBox="0 0 48 48" width="30" height="30" filter={s} aria-hidden="true">
          <rect x="12" y="19" width="24" height="20" rx="3" fill="#F5D76E" stroke="#FDFBF4" strokeWidth="1.4" />
          <line x1="24" y1="19" x2="24" y2="39" stroke="#DF5C4E" strokeWidth="4" />
          <line x1="12" y1="29" x2="36" y2="29" stroke="#DF5C4E" strokeWidth="4" />
        </svg>
      );
    case 'bell':
      return (
        <svg viewBox="0 0 48 48" width="30" height="30" filter={s} aria-hidden="true">
          <path d="M24 10 C16 10 14 19 14 28 L10 34 H38 L34 28 C34 19 32 10 24 10 Z" fill="#F4CF67" stroke="#FDFBF4" strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="24" cy="37" r="3" fill="#DF5C4E" />
        </svg>
      );
    case 'flake':
      return (
        <svg viewBox="0 0 48 48" width="28" height="28" filter={s} aria-hidden="true">
          <g stroke="#FDFBF4" strokeWidth="2.4" strokeLinecap="round">
            <line x1="24" y1="9" x2="24" y2="39" />
            <line x1="11" y1="16.5" x2="37" y2="31.5" />
            <line x1="37" y1="16.5" x2="11" y2="31.5" />
          </g>
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 48 48" width="30" height="30" filter={s} aria-hidden="true">
          <ellipse cx="18" cy="24" rx="8" ry="5" transform="rotate(-24 18 24)" fill="#7EB87F" />
          <ellipse cx="30" cy="24" rx="8" ry="5" transform="rotate(24 30 24)" fill="#5CA06B" />
          <circle cx="24" cy="26" r="3.4" fill="#E3534A" />
        </svg>
      );
  }
}

/**
 * Seamless Crayon Advent Cottage:
 * - Solid red pitched crayon roof (NO white inner triangle) with HUGE white countdown number
 *   + small crisp subtitle directly on the red roof, plus animated miniature Santas climbing & peeking!
 * - Roof eaves overhang seamlessly over the warm painted cottage wall below (ZERO harsh brown border!)
 * - Every door ALWAYS keeps its Day Number (01–14) even when a living stamp is stuck on top!
 * - Partner's stamp (drawn FOR you!) sticks animated onto your house's window!
 */
export function PuppyHouseCalendar({
  phase,
  roofNumber,
  roofLabel,
  roofSubtext,
  days,
  myColor,
  partnerColor,
  partnerName,
  activePickDayIndex,
  onSelectDay,
}: PuppyHouseCalendarProps) {
  const dotHex = (c: StringColor) => (c === 'brick_red' ? '#C8443C' : '#2E6A4E');

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      style={{
        width: 'min(840px, 96vw)',
        margin: '0 auto',
        position: 'relative',
      }}
    >
      {/* SOLID RED CRAYON PITCHED ROOF OVERHANGING THE HOUSE WALLS */}
      <div style={{ position: 'relative', marginBottom: -12, zIndex: 3 }}>
        <svg
          viewBox="0 0 840 198"
          width="100%"
          style={{ display: 'block', overflow: 'visible' }}
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="roof-bulb-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFE599" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#FFE599" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="red-crayon-roof" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C8443C" />
              <stop offset="65%" stopColor="#AE3630" />
              <stop offset="100%" stopColor="#942C27" />
            </linearGradient>
          </defs>

          {/* Right brick chimney + peeking Santa */}
          <g filter="url(#crayon-wobble)">
            <g className="animate-santa-peek">
              <path d="M 684 46 Q 696 32 702 38" fill="none" stroke="#C8443C" strokeWidth="6" strokeLinecap="round" />
              <circle cx="703" cy="38" r="4" fill="#FDFBF4" />
              <circle cx="672" cy="42" r="11" fill="#F6D3BC" />
              <ellipse cx="672" cy="49" rx="10" ry="7" fill="#FDFBF4" />
              <circle cx="668" cy="40" r="1.7" fill="#382E28" />
              <circle cx="676" cy="40" r="1.7" fill="#382E28" />
              <path d="M 659 36 Q 672 14 688 30 L 684 37 Z" fill="#C8443C" />
              <rect x="658" y="33" width="28" height="6" rx="3" fill="#FDFBF4" />
              <circle cx="690" cy="29" r="4.5" fill="#FDFBF4" />
            </g>
            <rect x="644" y="50" width="56" height="68" rx="4" fill="#B5463E" stroke="#5A2823" strokeWidth="2.4" />
            <path d="M 646 68 H 698 M 646 86 H 698" stroke="rgba(253,251,244,0.28)" strokeWidth="1.8" />
            <rect x="638" y="46" width="68" height="12" rx="5" fill="#F4EFE6" stroke="#5A2823" strokeWidth="2" />
          </g>

          {/* Solid terracotta-red pitched crayon roof (NO white inner triangle!) */}
          <g filter="url(#crayon-wobble)">
            <polygon
              points="420,20 10,184 830,184"
              fill="url(#red-crayon-roof)"
              stroke="#6A2621"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            {/* Soft crayon roof-shingle strokes */}
            <path
              d="M 275 88 H 565 M 185 126 H 655 M 95 162 H 745"
              stroke="rgba(253,251,244,0.16)"
              strokeWidth="2.2"
              strokeDasharray="16 12"
            />

            {/* Soft snow blanket draping along pitched eaves & scalloped lower roof lip */}
            <path
              d="M 420 16 C 284 68 140 124 8 180 C 2 192 22 200 44 191 C 74 198 106 190 138 188 L 702 188 C 734 190 766 198 796 191 C 818 200 838 192 832 180 C 700 124 556 68 420 16 Z"
              fill="none"
              stroke="#F5F1E9"
              strokeWidth="12"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Glowing roof fairy lights */}
            {[
              [140, 134], [212, 106], [282, 78], [348, 52],
              [492, 52], [558, 78], [628, 106], [700, 134],
            ].map(([bx, by], i) => (
              <g key={i} className="animate-fairy-glow" style={{ animationDelay: `${i * 0.3}s` }}>
                <circle cx={bx} cy={by} r="14" fill="url(#roof-bulb-glow)" />
                <circle cx={bx} cy={by} r="4.5" fill="#FFF1B5" stroke="#D19432" strokeWidth="1" />
              </g>
            ))}

            {/* Golden crayon star at roof apex */}
            <polygon
              points="420,4 424,15 436,16 427,23 430,35 420,28 410,35 413,23 404,16 416,15"
              fill="#F5D76E"
              stroke="#8F5D3C"
              strokeWidth="1.5"
            />
          </g>

          {/* Left wooden ladder + climbing miniature Santa */}
          <g filter="url(#crayon-wobble)">
            <line x1="76" y1="224" x2="148" y2="110" stroke="#7A4C2E" strokeWidth="5" strokeLinecap="round" />
            <line x1="98" y1="228" x2="170" y2="115" stroke="#7A4C2E" strokeWidth="5" strokeLinecap="round" />
            {[0.15, 0.32, 0.5, 0.68, 0.85].map((u, idx) => (
              <line
                key={idx}
                x1={76 + (148 - 76) * u}
                y1={224 + (110 - 224) * u}
                x2={98 + (170 - 98) * u}
                y2={228 + (115 - 228) * u}
                stroke="#9B6642"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            ))}
            <g transform="translate(115, 168)">
              <g className="animate-santa-climb">
                <ellipse cx="-14" cy="-6" rx="13" ry="15" fill="#2E6A4E" stroke="#382E28" strokeWidth="1.5" />
                <path d="M -22 -16 L -12 -24 L -5 -15" fill="#E4B24A" />
                <circle cx="-2" cy="14" r="4.5" fill="#2B211C" />
                <circle cx="8" cy="8" r="4.5" fill="#2B211C" />
                <ellipse cx="2" cy="-2" rx="11" ry="12" fill="#C8443C" />
                <rect x="-8" y="4" width="20" height="4" rx="2" fill="#FDFBF4" />
                <circle cx="14" cy="-10" r="4" fill="#FDFBF4" />
                <circle cx="10" cy="-18" r="4" fill="#FDFBF4" />
                <circle cx="5" cy="-17" r="8" fill="#F6D3BC" />
                <ellipse cx="6" cy="-13" rx="6" ry="4.5" fill="#FDFBF4" />
                <path d="M -3 -21 Q 5 -36 16 -24 L 13 -19 Z" fill="#C8443C" />
                <circle cx="-4" cy="-23" r="3.5" fill="#FDFBF4" />
              </g>
            </g>
          </g>

          {/* Roof ridge walking Santa with lantern */}
          <g filter="url(#crayon-wobble)">
            <g transform="translate(492, 52)">
              <g className="animate-santa-walk">
                <circle cx="16" cy="-2" r="14" fill="url(#roof-bulb-glow)" />
                <rect x="13" y="-6" width="6" height="8" rx="2" fill="#FFE694" stroke="#8F5D3C" strokeWidth="1.2" />
                <circle cx="0" cy="-14" r="6" fill="#F6D3BC" />
                <ellipse cx="1" cy="-11" rx="5" ry="4" fill="#FDFBF4" />
                <path d="M -6 -17 Q 0 -29 8 -19 Z" fill="#C8443C" />
                <ellipse cx="0" cy="-2" rx="8" ry="9" fill="#C8443C" />
                <line x1="6" y1="-4" x2="14" y2="-4" stroke="#C8443C" strokeWidth="3.5" strokeLinecap="round" />
              </g>
            </g>
          </g>
        </svg>

        {/* HUGE CRISP WHITE COUNTDOWN NUMBER + SMALL NEAT SUBTITLE RIGHT ON THE RED ROOF! */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            bottom: 22,
            transform: 'translateX(-50%)',
            textAlign: 'center',
            pointerEvents: 'none',
            width: 'min(360px, 68%)',
          }}
        >
          <div
            className="font-display"
            style={{
              fontSize: roofNumber.length > 4 ? 'clamp(2.1rem, 4vw, 3rem)' : 'clamp(3.2rem, 6vw, 4.5rem)',
              color: '#FDFBF4',
              lineHeight: 0.92,
              textShadow: '0 3px 12px rgba(72, 18, 16, 0.55)',
            }}
          >
            {roofNumber}
          </div>
          <div
            style={{
              fontSize: '0.96rem',
              color: '#FBEBC4',
              fontWeight: 700,
              marginTop: 2,
              textShadow: '0 1px 6px rgba(72, 18, 16, 0.5)',
            }}
          >
            {roofLabel}
          </div>
          <div
            style={{
              fontSize: '0.76rem',
              color: 'rgba(253, 251, 244, 0.76)',
              marginTop: 1,
            }}
          >
            {roofSubtext}
          </div>
        </div>
      </div>

      {/* SEAMLESS WARM PAINTED COTTAGE WALLS (Tucked slightly narrower under overhanging roof, NO harsh brown box border!) */}
      <div
        style={{
          margin: '0 26px',
          padding: '22px 18px 22px',
          borderRadius: '0 0 18px 18px',
          background:
            'linear-gradient(180deg, #E2D1B7 0%, #EFE4CE 14%, #F4EBDA 86%, #E8DCC7 100%)',
          backgroundImage:
            'linear-gradient(180deg, rgba(84, 34, 28, 0.16) 0%, transparent 18px), repeating-linear-gradient(180deg, transparent 0px, transparent 54px, rgba(138, 102, 74, 0.08) 54px, rgba(138, 102, 74, 0.08) 56px)',
          boxShadow: '0 24px 48px rgba(14, 22, 38, 0.48)',
          position: 'relative',
          zIndex: 2,
        }}
      >
        {(() => {
          const totalDays = days.length || 14;
          const houseGrid = getHouseGridForTotalDays(totalDays);
          return (
        <div
          className="packed-advent-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${houseGrid.columns}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${houseGrid.rows}, ${houseGrid.rowHeightPx}px)`,
            gap: 10,
          }}
        >
          {days.map((day, idx) => {
            const spec = houseGrid.doors[idx] || houseGrid.doors[0];
            const isPhase2 = phase === 'opening';
            const dayNum = String(day.dayIndex).padStart(2, '0');
            const photoBoothMode = getPhotoBoothModeForDay(day.dayIndex, totalDays);
            const isDuoPhotoDay = photoBoothMode === 'duo';
            const isSoloPhotoDay = photoBoothMode === 'solo';
            const isCircle = spec.shape === 'circle';
            const borderRadius = isCircle ? '50%' : '14px';
            const animClass = `living-stamp-${idx % 4}`;

            // Phase 2: stamps appear on the house windows ONCE opening day arrives ("khi đến ngày bóc ra")!
            const stuckStampUrl = isPhase2 ? (day.partnerThumbUrl || (isDuoPhotoDay ? day.myThumbUrl : null)) : null;
            const hasPartnerStamp = Boolean(stuckStampUrl);

            if (isPhase2) {
              const hasPartnerLetter = day.partnerStatus === 'sealed' || isDuoPhotoDay;
              const isOpened = day.partnerSolvedByMe;
              const isPickedNow = activePickDayIndex === day.dayIndex;

              return (
                <button
                  key={day.dayIndex}
                  type="button"
                  disabled={!hasPartnerLetter}
                  onClick={() => onSelectDay(day)}
                  className={hasPartnerStamp ? 'living-stamp-wrap' : undefined}
                  aria-label={
                    isDuoPhotoDay
                      ? 'Day 14: Together Photo Booth Finale'
                      : !hasPartnerLetter
                        ? `Day ${day.dayIndex}: unwritten`
                        : isOpened
                          ? `Day ${day.dayIndex}: opened letter from ${partnerName}`
                          : isPickedNow
                            ? `Day ${day.dayIndex}: today's chosen letter`
                            : `Day ${day.dayIndex}: pick letter from ${partnerName}`
                  }
                  style={{
                    gridColumn: spec.gridColumn,
                    gridRow: spec.gridRow,
                    borderRadius,
                    border: isPickedNow || isDuoPhotoDay
                      ? '3px dashed #F4CF67'
                      : hasPartnerLetter
                        ? '2.5px solid #FDFBF4'
                        : '2px dashed rgba(122, 96, 74, 0.38)',
                    background: !hasPartnerLetter
                      ? 'rgba(138, 114, 94, 0.2)'
                      : isPickedNow
                        ? '#C8443C'
                        : spec.crayonBg,
                    color: !hasPartnerLetter ? '#6F5B4C' : '#FDFBF4',
                    padding: '7px 9px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    position: 'relative',
                    overflow: 'hidden',
                    opacity: hasPartnerLetter ? 1 : 0.82,
                    boxShadow: isPickedNow
                      ? '0 0 0 3px rgba(244,207,103,0.65), 0 6px 16px rgba(180,52,44,0.4)'
                      : hasPartnerLetter
                        ? '0 4px 12px rgba(42, 26, 18, 0.25)'
                        : 'none',
                  }}
                >
                  {/* Day Number ALWAYS stays bold & visible even with stamp stuck on top! */}
                  <span
                    className="font-display"
                    style={{
                      position: 'relative',
                      zIndex: 4,
                      alignSelf: isCircle ? 'center' : 'flex-start',
                      fontSize: hasPartnerLetter ? '1.46rem' : '1.18rem',
                      fontWeight: hasPartnerLetter ? 900 : 500,
                      lineHeight: 1,
                      background: hasPartnerStamp ? 'rgba(56, 46, 40, 0.78)' : 'transparent',
                      color: hasPartnerLetter ? '#FDFBF4' : '#6F5B4C',
                      padding: hasPartnerStamp ? '2px 8px' : 0,
                      borderRadius: 999,
                      textShadow: hasPartnerLetter ? '0 2px 4px rgba(32,18,12,0.45)' : 'none',
                    }}
                  >
                    {dayNum}
                    {photoBoothMode !== 'none' ? ' 📸' : ''}
                  </span>

                  {/* Opening Day: Partner's living stamp appears stuck ON TOP of the numbered window! */}
                  {hasPartnerStamp ? (
                    <img
                      src={stuckStampUrl!}
                      alt={`Day ${day.dayIndex} stamp from ${partnerName}`}
                      className={`living-stamp-img ${animClass}`}
                      style={{
                        position: 'absolute',
                        inset: '14% 12% 14% 12%',
                        width: '76%',
                        height: '76%',
                        objectFit: 'contain',
                        zIndex: 2,
                        filter: 'drop-shadow(0 4px 8px rgba(32,20,14,0.38))',
                        animationDelay: `${(idx * 0.35).toFixed(2)}s`,
                      }}
                    />
                  ) : hasPartnerLetter ? (
                    renderCrayonDoodle(spec.doodle)
                  ) : (
                    <span>—</span>
                  )}

                  <span
                    style={{
                      position: 'relative',
                      zIndex: 4,
                      fontSize: '0.76rem',
                      fontWeight: 800,
                      background: hasPartnerStamp ? 'rgba(56, 46, 40, 0.78)' : 'transparent',
                      padding: hasPartnerStamp ? '1px 8px' : 0,
                      borderRadius: 999,
                    }}
                  >
                    {isDuoPhotoDay
                      ? 'Duo Booth ♥'
                      : !hasPartnerLetter
                        ? 'Empty'
                        : day.partnerReportedByMe
                          ? 'Graded ✦'
                          : isOpened
                            ? 'Opened ✦'
                            : isSoloPhotoDay
                              ? 'Photo 🎄'
                              : 'On tree 🎄'}
                  </span>
                </button>
              );
            }

            // Phase 1 (Writing, Dec 11–24):
            // Written days are clearly BOLDED; stamps stay a surprise until Dec 25 opening day!
            const isLocked = !day.isOpen;
            const isSentByMe = day.myStatus === 'sealed';
            const isSentByPartner = day.partnerStatus === 'sealed';
            const isWrittenAny = isSentByMe || isSentByPartner;
            const isToday = day.isToday && !isSentByMe;
            const isAjar = day.isOpen && !isSentByMe;

            return (
              <button
                key={day.dayIndex}
                type="button"
                disabled={isLocked}
                onClick={() => onSelectDay(day)}
                aria-label={
                  isLocked
                    ? `Day ${day.dayIndex} (${day.dateLabel}): locked`
                    : isSentByMe
                      ? `Day ${day.dayIndex} (${day.dateLabel}): written & sealed`
                      : isToday
                        ? `Day ${day.dayIndex} (${day.dateLabel}): open today`
                        : `Day ${day.dayIndex} (${day.dateLabel}): open to write`
                }
                style={{
                  gridColumn: spec.gridColumn,
                  gridRow: spec.gridRow,
                  borderRadius,
                  border: isToday
                    ? '3px dashed #F4CF67'
                    : isSentByMe
                      ? '3px solid #FDFBF4'
                      : isSentByPartner
                        ? '2.5px solid rgba(244,207,103,0.9)'
                        : '2px dashed rgba(253,251,244,0.42)',
                  background: isToday
                    ? '#2E6A4E'
                    : isSentByMe
                      ? spec.crayonBg
                      : isAjar
                        ? '#C8443C'
                        : spec.crayonBg,
                  color: '#FDFBF4',
                  padding: '7px 9px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  position: 'relative',
                  overflow: 'hidden',
                  opacity: isLocked ? 0.56 : isWrittenAny ? 1 : 0.88,
                  filter: isWrittenAny ? 'saturate(1.22) contrast(1.06)' : 'none',
                  boxShadow: isToday
                    ? '0 0 0 3px rgba(244,207,103,0.58), 0 6px 18px rgba(46,106,78,0.34)'
                    : isSentByMe
                      ? 'inset 0 0 0 2px rgba(56, 46, 40, 0.22), 0 5px 14px rgba(42, 26, 18, 0.34)'
                      : 'none',
                }}
              >
                {/* Top row: Written days have EXTRA-BOLD day number so they stand out immediately! */}
                <div
                  style={{
                    position: 'relative',
                    zIndex: 4,
                    width: '100%',
                    display: 'flex',
                    justifyContent: isCircle ? 'center' : 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span
                    className="font-display"
                    style={{
                      fontSize: isWrittenAny ? '1.52rem' : '1.22rem',
                      fontWeight: isWrittenAny ? 900 : 500,
                      lineHeight: 1,
                      letterSpacing: isWrittenAny ? '0.02em' : 0,
                      textShadow: isWrittenAny
                        ? '0 2px 0 rgba(42, 24, 18, 0.55), 0 0 8px rgba(255, 245, 210, 0.35)'
                        : 'none',
                    }}
                  >
                    {dayNum}
                    {photoBoothMode !== 'none' ? ' 📸' : ''}
                  </span>
                  {!isCircle && (
                    <span
                      style={{
                        fontSize: '0.74rem',
                        fontWeight: isWrittenAny ? 800 : 400,
                        opacity: isWrittenAny ? 1 : 0.82,
                      }}
                    >
                      {day.dateLabel}
                    </span>
                  )}
                </div>

                {/* Middle: Written wax-sealed envelope icon (stamps reveal on Dec 25!) OR Today sparkle OR crayon doodle */}
                {isSentByMe ? (
                  <div
                    style={{
                      zIndex: 2,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 1,
                    }}
                  >
                    <svg viewBox="0 0 56 38" width="44" height="30" filter="url(#crayon-wobble)" aria-hidden="true">
                      <rect x="3" y="4" width="50" height="30" rx="5" fill="#FDF8EC" stroke="#382E28" strokeWidth="2.4" />
                      <path d="M 4 6 L 28 22 L 52 6" fill="none" stroke="#382E28" strokeWidth="2.2" strokeLinejoin="round" />
                      <circle cx="28" cy="21" r="6" fill="#C8443C" stroke="#FDF8EC" strokeWidth="1.4" />
                      <text x="28" y="24" textAnchor="middle" fill="#F5D76E" fontSize="8" fontWeight="900">✦</text>
                    </svg>
                  </div>
                ) : isToday ? (
                  <div className="animate-float" style={{ textAlign: 'center', zIndex: 2 }}>
                    <div style={{ color: '#F4CF67', fontSize: '1.1rem', lineHeight: 1 }}>✦</div>
                    <div style={{ fontSize: '0.9rem', color: '#F4CF67', fontWeight: 700 }}>
                      Open Today!
                    </div>
                  </div>
                ) : (
                  <div style={{ zIndex: 2, opacity: isLocked ? 0.82 : 1 }}>{renderCrayonDoodle(spec.doodle)}</div>
                )}

                {/* Footer: Bold written status + 2 penfriend dots */}
                <div
                  style={{
                    position: 'relative',
                    zIndex: 4,
                    width: '100%',
                    display: 'flex',
                    justifyContent: isCircle ? 'center' : 'space-between',
                    alignItems: 'center',
                  }}
                >
                  {!isCircle && (
                    <span
                      style={{
                        fontSize: isWrittenAny ? '0.78rem' : '0.72rem',
                        fontWeight: isWrittenAny ? 900 : 400,
                        color: isSentByMe ? '#FFF2B8' : 'rgba(253,251,244,0.88)',
                        textShadow: isWrittenAny ? '0 1px 3px rgba(32,18,12,0.5)' : 'none',
                      }}
                    >
                      {isLocked
                        ? isDuoPhotoDay
                          ? 'duo booth'
                          : 'locked'
                        : isDuoPhotoDay
                          ? 'Duo Booth ♥'
                          : isSentByMe && isSentByPartner
                            ? 'Both sent ✦'
                            : isSentByMe
                              ? 'Written ✓'
                              : isToday
                                ? isSoloPhotoDay
                                  ? 'write + 📸'
                                  : 'write →'
                                : isSentByPartner
                                  ? `${partnerName} sent`
                                  : isSoloPhotoDay
                                    ? 'photo day'
                                    : 'open'}
                    </span>
                  )}
                  <span
                    style={{
                      display: 'inline-flex',
                      gap: 4,
                      background: isWrittenAny ? 'rgba(253,251,244,0.9)' : 'transparent',
                      padding: isWrittenAny ? '2px 5px' : 0,
                      borderRadius: 999,
                    }}
                    aria-hidden="true"
                  >
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        border: isWrittenAny ? '1.3px solid #382E28' : '1.3px solid rgba(253,251,244,0.88)',
                        background: isSentByMe ? dotHex(myColor) : 'transparent',
                      }}
                    />
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        border: isWrittenAny ? '1.3px solid #382E28' : '1.3px solid rgba(253,251,244,0.88)',
                        background: isSentByPartner ? dotHex(partnerColor) : 'transparent',
                      }}
                    />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
          );
        })()}
      </div>

      {/* Soft crayon snowdrift hugging the base of the cottage */}
      <svg
        viewBox="0 0 840 28"
        width="100%"
        style={{ display: 'block', marginTop: -12, position: 'relative', zIndex: 4, pointerEvents: 'none' }}
        aria-hidden="true"
      >
        <path
          d="M 14 24 Q 130 2 250 15 T 480 12 T 710 15 T 826 24 Z"
          fill="#F4EFE6"
          filter="url(#crayon-wobble)"
        />
      </svg>
    </div>
  );
}
