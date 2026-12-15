import type { PhotoBoothMode } from './types';

export interface JourneyPreset {
  /** Total writing days in this countdown (1–10 for late-join Christmas presets, or 14 for full Advent) */
  days: number;
  /** Short badge title */
  label: string;
  /** Compact tagline for the preset picker */
  tagline: string;
  /** Number of drafted middle days (Days 2 .. days-1) */
  middleCount: number;
  /** Number of topic teasers each person picks during Topic Draft (0 if skipped) */
  draftPickCount: number;
  /** Days that use the 1-shot Solo Polaroid Doodle Booth (no secret word!) */
  soloPhotoDays: readonly number[];
  /** Final day of the room — Together Split-Half Duo Photo Booth (no letter writing!) */
  duoPhotoDay: number;
}

/**
 * 10 pre-built adaptive Christmas countdown templates (for 10 days down to 1 day before Dec 25),
 * plus the classic 14-day full Advent calendar for rooms created early or on a custom 14-day schedule.
 */
export const CHRISTMAS_JOURNEY_PRESETS: readonly JourneyPreset[] = [
  {
    days: 10,
    label: '10 Days',
    tagline: 'Dec 15 → Dec 24 · 2 Polaroid days + Duo Finale',
    middleCount: 8,
    draftPickCount: 6,
    soloPhotoDays: [4, 7],
    duoPhotoDay: 10,
  },
  {
    days: 9,
    label: '9 Days',
    tagline: 'Dec 16 → Dec 24 · 2 Polaroid days + Duo Finale',
    middleCount: 7,
    draftPickCount: 5,
    soloPhotoDays: [4, 7],
    duoPhotoDay: 9,
  },
  {
    days: 8,
    label: '8 Days',
    tagline: 'Dec 17 → Dec 24 · 2 Polaroid days + Duo Finale',
    middleCount: 6,
    draftPickCount: 5,
    soloPhotoDays: [3, 6],
    duoPhotoDay: 8,
  },
  {
    days: 7,
    label: '7 Days',
    tagline: '1 Winter Week · 2 Polaroid days + Duo Finale',
    middleCount: 5,
    draftPickCount: 4,
    soloPhotoDays: [3, 5],
    duoPhotoDay: 7,
  },
  {
    days: 6,
    label: '6 Days',
    tagline: 'Dec 19 → Dec 24 · 2 Polaroid days + Duo Finale',
    middleCount: 4,
    draftPickCount: 4,
    soloPhotoDays: [3, 5],
    duoPhotoDay: 6,
  },
  {
    days: 5,
    label: '5 Days',
    tagline: 'Cozy 5-Day Sprint · 1 Polaroid day + Duo Finale',
    middleCount: 3,
    draftPickCount: 3,
    soloPhotoDays: [3],
    duoPhotoDay: 5,
  },
  {
    days: 4,
    label: '4 Days',
    tagline: 'Mini Advent · 1 Polaroid day + Duo Finale',
    middleCount: 2,
    draftPickCount: 2,
    soloPhotoDays: [2],
    duoPhotoDay: 4,
  },
  {
    days: 3,
    label: '3 Days',
    tagline: 'Eve Trio · Intro + Polaroid + Duo Finale',
    middleCount: 1,
    draftPickCount: 2,
    soloPhotoDays: [2],
    duoPhotoDay: 3,
  },
  {
    days: 2,
    label: '2 Days',
    tagline: 'Eve Duo · Day 1 Letter + Day 2 Duo Photo Booth',
    middleCount: 0,
    draftPickCount: 0,
    soloPhotoDays: [],
    duoPhotoDay: 2,
  },
  {
    days: 1,
    label: '1 Day',
    tagline: 'Christmas Eve Special · Together Duo Photo Booth',
    middleCount: 0,
    draftPickCount: 0,
    soloPhotoDays: [],
    duoPhotoDay: 1,
  },
];

export const CLASSIC_14_DAY_PRESET: JourneyPreset = {
  days: 14,
  label: '14 Days',
  tagline: 'Classic Full Advent · 2 Polaroid days + Duo Finale',
  middleCount: 12,
  draftPickCount: 8,
  soloPhotoDays: [5, 10],
  duoPhotoDay: 14,
};

const PRESET_MAP = new Map<number, JourneyPreset>([
  ...CHRISTMAS_JOURNEY_PRESETS.map((p) => [p.days, p] as const),
  [14, CLASSIC_14_DAY_PRESET],
]);

/**
 * Returns the exact JourneyPreset for any valid room duration (1–14 days).
 * Supports all 10 late-start Christmas templates (1–10d), classic 14d, and graceful fallbacks for 11–13d.
 */
export function getJourneyPreset(totalDays: number): JourneyPreset {
  const clamped = Math.max(1, Math.min(14, Math.round(totalDays || 14)));
  const exact = PRESET_MAP.get(clamped);
  if (exact) return exact;

  // Fallback for 11, 12, 13 days if ever created
  const middleCount = Math.max(0, clamped - 2);
  return {
    days: clamped,
    label: `${clamped} Days`,
    tagline: `${clamped}-Day Countdown · 2 Polaroid days + Duo Finale`,
    middleCount,
    draftPickCount: Math.min(8, Math.max(2, Math.ceil(middleCount * 0.7))),
    soloPhotoDays: [Math.round(clamped * 0.35), Math.round(clamped * 0.72)],
    duoPhotoDay: clamped,
  };
}

/**
 * Derives a room's total writing days directly from its `start_at` and `unlock_at` timestamps
 * (zero extra DB columns needed; 100% backward compatible with existing 14-day rooms!).
 */
export function getRoomTotalDays(startAtIso: string, unlockAtIso: string): number {
  const startMs = new Date(startAtIso).getTime();
  const unlockMs = new Date(unlockAtIso).getTime();
  if (!Number.isFinite(startMs) || !Number.isFinite(unlockMs) || unlockMs <= startMs) {
    return 14;
  }
  const diff = Math.round((unlockMs - startMs) / (24 * 60 * 60 * 1000));
  return Math.max(1, Math.min(14, diff));
}

export function getPhotoBoothModeForDay(dayIndex: number, totalDays = 14): PhotoBoothMode {
  const preset = getJourneyPreset(totalDays);
  if (dayIndex === preset.duoPhotoDay) return 'duo';
  if (preset.soloPhotoDays.includes(dayIndex)) return 'solo';
  return 'none';
}
