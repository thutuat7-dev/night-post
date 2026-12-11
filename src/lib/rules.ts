import {
  MAX_CORRECTIONS,
  MAX_SECRET_WORD_CHARS,
  MAX_THANKS_CHARS,
  MIN_LETTER_WORDS,
  MIN_REPORT_COMMENT_WORDS,
} from './config';
import type { ReactionStickerId } from './types';

export const VALID_STICKERS: ReactionStickerId[] = [
  'laughing_puppy',
  'heart_mitten',
  'snowflake',
  'hot_cocoa',
  'star',
  'wow',
  'sleepy_bird',
  'thumbs_up_mitten',
];

/**
 * Count whitespace-separated tokens excluding punctuation-only tokens.
 * The pre-filled greeting line is stored separately and never counted,
 * and if a greeting line is passed we also strip it if duplicated at the start.
 */
export function countWords(body: string, prefilledGreeting?: string | null): number {
  let text = body.trim();
  if (prefilledGreeting) {
    const cleanGreeting = prefilledGreeting.trim();
    if (cleanGreeting && text.toLowerCase().startsWith(cleanGreeting.toLowerCase())) {
      text = text.slice(cleanGreeting.length).trim();
    }
  }
  if (!text) return 0;
  const tokens = text.split(/\s+/);
  let count = 0;
  for (const token of tokens) {
    if (/[\p{L}\p{N}]/u.test(token)) {
      count += 1;
    }
  }
  return count;
}

/**
 * Normalize a secret word:
 * - lowercase
 * - strip accents (NFD)
 * - remove non-alphanumerics (collapses/removes spaces so "Candy Cane" == "candycane")
 * - accept simple plural/singular match by stripping a single trailing "s" when length > 2 and not ending in "ss"
 */
export function normalizeSecretWord(raw: string): string {
  let cleaned = raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');

  if (cleaned.length > 2 && cleaned.endsWith('s') && !cleaned.endsWith('ss')) {
    cleaned = cleaned.slice(0, -1);
  }
  return cleaned;
}

/**
 * Count letters only (for secret_len) and extract first letter (for hint_first).
 */
export function extractSecretHints(raw: string): {
  secretLen: number;
  hintFirst: string;
} {
  const stripped = raw
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const letters = stripped.replace(/[^a-zA-Z0-9]/g, '');
  return {
    secretLen: letters.length,
    hintFirst: letters.charAt(0).toUpperCase() || '',
  };
}

/**
 * Build the blank pattern shown after 3 wrong guesses, e.g. "Candy Cane" -> "_ _ _ _ _   _ _ _ _".
 * If includeFirstLetter is true (after 5 wrong guesses), reveals the first letter.
 */
export function buildHintPattern(secretPlain: string, includeFirstLetter = false): string {
  const words = secretPlain
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/\s+/)
    .map((w) => w.replace(/[^a-zA-Z0-9]/g, ''))
    .filter(Boolean);

  let revealedFirst = false;
  return words
    .map((w) =>
      w
        .split('')
        .map((ch) => {
          if (includeFirstLetter && !revealedFirst) {
            revealedFirst = true;
            return ch.toUpperCase();
          }
          return '_';
        })
        .join(' ')
    )
    .join('   ');
}

/**
 * Validate a single IELTS criterion band: 1.0 to 9.0 in 0.5 steps.
 */
export function isValidBand(value: unknown): value is number {
  if (typeof value !== 'number' || Number.isNaN(value)) return false;
  if (value < 1 || value > 9) return false;
  return Math.abs(value * 2 - Math.round(value * 2)) < 1e-9;
}

/**
 * IELTS official rounding:
 * Average of 4 bands, rounded to the nearest 0.5 (.25 rounds UP to .5, .75 rounds UP to next .0).
 */
export function calculateOverallBand(ta: number, cc: number, lr: number, gra: number): number {
  const sumHalfBands =
    Math.round(ta * 2) + Math.round(cc * 2) + Math.round(lr * 2) + Math.round(gra * 2);
  const roundedHalfBands = Math.floor((sumHalfBands + 2) / 4);
  return roundedHalfBands / 2;
}

export function validateSecretWordInput(word: string): string | null {
  const trimmed = word.trim();
  if (trimmed.length < 1 || trimmed.length > MAX_SECRET_WORD_CHARS) {
    return `Secret word must be 1–${MAX_SECRET_WORD_CHARS} characters.`;
  }
  if (!normalizeSecretWord(trimmed)) {
    return 'Secret word must contain at least one English letter or number.';
  }
  return null;
}

export function validatePin(pin: string): boolean {
  return /^\d{4,6}$/.test(pin);
}

export function validateDisplayName(name: string): boolean {
  const trimmed = name.trim();
  return trimmed.length >= 1 && trimmed.length <= 24;
}

export const RULE_LIMITS = {
  MIN_LETTER_WORDS,
  MIN_REPORT_COMMENT_WORDS,
  MAX_CORRECTIONS,
  MAX_THANKS_CHARS,
  MAX_SECRET_WORD_CHARS,
};
