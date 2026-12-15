// Central timeline & security configuration for Night Post
export const TIMEZONE = 'Asia/Ho_Chi_Minh';
export const TIMEZONE_OFFSET_MINUTES = 7 * 60; // UTC+7, no DST in Vietnam

export const DEFAULT_START_AT =
  process.env.NIGHT_POST_START_AT || '2026-12-11T00:00:00+07:00';
export const DEFAULT_WRITING_END_AT = '2026-12-24T23:59:59+07:00';
export const DEFAULT_UNLOCK_AT =
  process.env.NIGHT_POST_UNLOCK_AT || '2026-12-25T00:00:00+07:00';

export const TOTAL_DAYS = 14;

// Length levels (replaces fixed 150 words / 20 min)
export const SHORT_MIN_WORDS = 80;
export const LONG_MIN_WORDS = 120;
export const SHORT_TIMER_MINUTES = 10;
export const LONG_TIMER_MINUTES = 15;
export const MIN_LETTER_WORDS = SHORT_MIN_WORDS; // default floor

export const MIN_REPORT_COMMENT_WORDS = 5;
export const MAX_CORRECTIONS = 5;
export const MAX_THANKS_CHARS = 200;
export const MAX_SECRET_WORD_CHARS = 30;
export const MAX_ROOM_MEMBERS = 2;
export const GUESS_RATE_LIMIT_PER_MIN = 10;

// Special Photo Booth days:
// - Days 5 & 10: Solo Photo Booth strip + holiday stickers (no crayon drawing, no secret word)
// - Day 14: Split-half 2-person Photo Booth finale (no letter required!)
export const SOLO_PHOTOBOOTH_DAYS = [5, 10] as const;
export const DUO_PHOTOBOOTH_DAY = 14 as const;

export function getPhotoBoothModeForDay(dayIndex: number): 'none' | 'solo' | 'duo' {
  if (dayIndex === DUO_PHOTOBOOTH_DAY) return 'duo';
  if ((SOLO_PHOTOBOOTH_DAYS as readonly number[]).includes(dayIndex)) return 'solo';
  return 'none';
}

export const SESSION_COOKIE_NAME = 'night_post_session';
export const DEV_TIME_COOKIE_NAME = 'night_post_dev_time';
export const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // 30 days

export function isDevTimeAllowed(): boolean {
  return process.env.NODE_ENV === 'development' || process.env.ALLOW_DEV_TIME === '1';
}

export function getSessionSecret(): string {
  return process.env.SESSION_SECRET || 'night-post-local-dev-session-secret-change-in-prod';
}

export function getSecretWordSalt(): string {
  return process.env.SECRET_WORD_SALT || 'night-post-local-dev-secret-salt-change-in-prod';
}
