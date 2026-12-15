import {
  DEFAULT_START_AT,
  DEFAULT_UNLOCK_AT,
  DEV_TIME_COOKIE_NAME,
  TIMEZONE,
  TIMEZONE_OFFSET_MINUTES,
  TOTAL_DAYS,
  isDevTimeAllowed,
} from './config';

// Shared globalThis dev simulated time override (survives Next.js dev route-bundle isolation + mirrored via cookie)
const globalForTime = globalThis as typeof globalThis & {
  __nightPostDevTimeIso?: string | null;
};

export function setDevSimulatedTime(iso: string | null): void {
  if (!isDevTimeAllowed()) return;
  if (iso === null) {
    globalForTime.__nightPostDevTimeIso = null;
    return;
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    throw new Error('Invalid ISO date string');
  }
  globalForTime.__nightPostDevTimeIso = d.toISOString();
}

export function getDevSimulatedTime(): string | null {
  if (!isDevTimeAllowed()) return null;
  return globalForTime.__nightPostDevTimeIso ?? null;
}

export function getServerNow(cookieHeader?: string | null): Date {
  if (isDevTimeAllowed()) {
    if (globalForTime.__nightPostDevTimeIso) {
      return new Date(globalForTime.__nightPostDevTimeIso);
    }
    if (cookieHeader) {
      const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${DEV_TIME_COOKIE_NAME}=([^;]+)`));
      if (match?.[1]) {
        const parsed = new Date(decodeURIComponent(match[1]));
        if (!Number.isNaN(parsed.getTime())) {
          return parsed;
        }
      }
    }
  }
  return new Date();
}

/**
 * Convert a Date to local wall-clock parts in Asia/Ho_Chi_Minh (fixed UTC+7).
 */
export function getVNParts(date: Date): {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number;
  minute: number;
  second: number;
  weekday: number; // 0=Sun..6=Sat
} {
  const shifted = new Date(date.getTime() + TIMEZONE_OFFSET_MINUTES * 60 * 1000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
    weekday: shifted.getUTCDay(),
  };
}

export function getCalendarDateVN(date: Date): string {
  const { year, month, day } = getVNParts(date);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function formatDisplayDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: TIMEZONE,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatShortDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: TIMEZONE,
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function getDayOpenTime(dayIndex: number, startAtIso = DEFAULT_START_AT): Date {
  const start = new Date(startAtIso);
  return new Date(start.getTime() + (dayIndex - 1) * 24 * 60 * 60 * 1000);
}

/**
 * Builds an N-day writing window starting today at 00:00 Asia/Ho_Chi_Minh,
 * unlocking for Phase 2 on Day (N+1) at 00:00 Asia/Ho_Chi_Minh.
 */
export function buildTodayScheduleWindow(
  now: Date,
  totalDays = TOTAL_DAYS
): { startAt: string; unlockAt: string; totalDays: number } {
  const days = Math.max(1, Math.min(14, Math.round(totalDays)));
  const todayStr = getCalendarDateVN(now);
  const start = new Date(`${todayStr}T00:00:00+07:00`);
  const unlock = new Date(start.getTime() + days * 24 * 60 * 60 * 1000);
  return {
    startAt: start.toISOString(),
    unlockAt: unlock.toISOString(),
    totalDays: days,
  };
}

/**
 * Computes how many calendar days remain until the upcoming Dec 25 (Asia/Ho_Chi_Minh),
 * clamped to our 10 adaptive late-start presets (1–10 days) when within 10 days of Christmas.
 */
export function getRecommendedChristmasPresetDays(now: Date): {
  daysUntilDec25: number;
  recommendedDays: number;
  unlockIso: string;
} {
  const vn = getVNParts(now);
  // If already on or after Dec 25 of current year, target next year's Dec 25
  const targetYear = vn.month === 12 && vn.day >= 25 ? vn.year + 1 : vn.year;
  const unlockIso = `${targetYear}-12-25T00:00:00+07:00`;
  const daysUntilDec25 = getDaysUntilChristmas(now, unlockIso);
  const recommendedDays =
    daysUntilDec25 <= 10 ? Math.max(1, daysUntilDec25) : Math.min(14, daysUntilDec25);
  return { daysUntilDec25, recommendedDays, unlockIso };
}

/**
 * Builds a Christmas-aligned countdown window ending at Dec 25 00:00+07:00
 * (or starting today for `requestedDays` if outside the final Christmas window).
 */
export function buildChristmasCountdownWindow(
  now: Date,
  requestedDays?: number
): { startAt: string; unlockAt: string; totalDays: number } {
  const { daysUntilDec25, recommendedDays, unlockIso } = getRecommendedChristmasPresetDays(now);
  const chosenDays = Math.max(1, Math.min(14, Math.round(requestedDays || recommendedDays)));

  // If today is within 1..14 days of Dec 25 and user chose exact matching countdown (or auto),
  // align directly so Day 1 opens today and Phase 2 unlocks on Dec 25 00:00!
  if (daysUntilDec25 >= 1 && daysUntilDec25 <= 14 && chosenDays === daysUntilDec25) {
    const todayStr = getCalendarDateVN(now);
    const start = new Date(`${todayStr}T00:00:00+07:00`);
    const unlock = new Date(unlockIso);
    return {
      startAt: start.toISOString(),
      unlockAt: unlock.toISOString(),
      totalDays: chosenDays,
    };
  }

  // Otherwise start immediately today for the chosen N-day template!
  return buildTodayScheduleWindow(now, chosenDays);
}

export function formatDayDateFromStart(dayIndex: number, startAtIso = DEFAULT_START_AT): string {
  return formatShortDate(getDayOpenTime(dayIndex, startAtIso));
}

export function getWritingDeadline(unlockAtIso = DEFAULT_UNLOCK_AT): Date {
  // Dec 24 23:59:59.999 is 1ms before Dec 25 00:00:00
  return new Date(new Date(unlockAtIso).getTime() - 1);
}

export function isDayOpen(
  dayIndex: number,
  now: Date,
  startAtIso = DEFAULT_START_AT,
  totalDays = TOTAL_DAYS
): boolean {
  if (dayIndex < 1 || dayIndex > totalDays) return false;
  return now.getTime() >= getDayOpenTime(dayIndex, startAtIso).getTime();
}

export function getOpenDayCount(
  now: Date,
  startAtIso = DEFAULT_START_AT,
  totalDays = TOTAL_DAYS
): number {
  const startMs = new Date(startAtIso).getTime();
  if (now.getTime() < startMs) return 0;
  const diffDays = Math.floor((now.getTime() - startMs) / (24 * 60 * 60 * 1000)) + 1;
  return Math.min(totalDays, Math.max(0, diffDays));
}

export function getTodayDayIndex(
  now: Date,
  startAtIso = DEFAULT_START_AT,
  unlockAtIso = DEFAULT_UNLOCK_AT,
  totalDays = TOTAL_DAYS
): number | null {
  const startMs = new Date(startAtIso).getTime();
  const unlockMs = new Date(unlockAtIso).getTime();
  if (now.getTime() < startMs || now.getTime() >= unlockMs) return null;
  const idx = Math.floor((now.getTime() - startMs) / (24 * 60 * 60 * 1000)) + 1;
  return idx >= 1 && idx <= totalDays ? idx : null;
}

export function isWritingPhase(
  now: Date,
  startAtIso = DEFAULT_START_AT,
  unlockAtIso = DEFAULT_UNLOCK_AT
): boolean {
  const t = now.getTime();
  return t >= new Date(startAtIso).getTime() && t < new Date(unlockAtIso).getTime();
}

export function isUnlockPhase(now: Date, unlockAtIso = DEFAULT_UNLOCK_AT): boolean {
  return now.getTime() >= new Date(unlockAtIso).getTime();
}

export function getPhase(
  now: Date,
  startAtIso = DEFAULT_START_AT,
  unlockAtIso = DEFAULT_UNLOCK_AT
): 'before_start' | 'writing' | 'opening' {
  const t = now.getTime();
  if (t < new Date(startAtIso).getTime()) return 'before_start';
  if (t < new Date(unlockAtIso).getTime()) return 'writing';
  return 'opening';
}

export function getDaysUntilChristmas(now: Date, unlockAtIso = DEFAULT_UNLOCK_AT): number {
  const unlockMs = new Date(unlockAtIso).getTime();
  if (now.getTime() >= unlockMs) return 0;
  // Calendar days difference in Asia/Ho_Chi_Minh
  const nowVN = getVNParts(now);
  const unlockVN = getVNParts(new Date(unlockAtIso));
  const nowDayStart = Date.UTC(nowVN.year, nowVN.month - 1, nowVN.day);
  const unlockDayStart = Date.UTC(unlockVN.year, unlockVN.month - 1, unlockVN.day);
  return Math.max(0, Math.round((unlockDayStart - nowDayStart) / (24 * 60 * 60 * 1000)));
}

export function getSecondsUntilMidnightVN(now: Date): number {
  const { hour, minute, second } = getVNParts(now);
  const elapsed = hour * 3600 + minute * 60 + second;
  return Math.max(0, 24 * 3600 - elapsed);
}

export const DEV_TIME_PRESETS = [
  { id: 'before', label: 'Before Dec 11', iso: '2026-12-09T20:00:00+07:00' },
  { id: 'day1', label: 'Dec 11 (Day 1)', iso: '2026-12-11T10:30:00+07:00' },
  { id: 'day6', label: 'Dec 16 (Day 6)', iso: '2026-12-16T21:15:00+07:00' },
  { id: 'day14', label: 'Dec 24 (Day 14)', iso: '2026-12-24T22:00:00+07:00' },
  { id: 'xmas', label: 'Dec 25 (Open!)', iso: '2026-12-25T09:00:00+07:00' },
  { id: 'dec26', label: 'Dec 26', iso: '2026-12-26T09:00:00+07:00' },
  { id: 'jan7', label: 'Jan 7', iso: '2027-01-07T18:00:00+07:00' },
] as const;
