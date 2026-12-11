import {
  MAX_CORRECTIONS,
  MAX_SECRET_WORD_CHARS,
  MAX_THANKS_CHARS,
  MIN_LETTER_WORDS,
  MIN_REPORT_COMMENT_WORDS,
} from './config';
import type {
  ClientReadingQuiz,
  LetterQuizInput,
  LetterRecord,
  PickRecord,
  ReactionStickerId,
} from './types';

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
 * - lowercase, strip accents (NFD), remove non-alphanumerics
 * - strip a single trailing "s" (when length > 2 and not ending in "ss")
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

export function buildHintPattern(raw: string, revealFirstLetter: boolean): string {
  const words = raw
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/\s+/)
    .map((w) => w.replace(/[^a-zA-Z0-9]/g, ''))
    .filter(Boolean);

  if (words.length === 0) return '';

  let revealed = false;
  return words
    .map((word) =>
      word
        .split('')
        .map((ch) => {
          if (revealFirstLetter && !revealed) {
            revealed = true;
            return ch.toUpperCase();
          }
          return '_';
        })
        .join(' ')
    )
    .join('   ');
}

export function isValidBandScore(n: unknown): n is number {
  if (typeof n !== 'number' || !Number.isFinite(n)) return false;
  if (n < 1 || n > 9) return false;
  return Math.abs(n * 2 - Math.round(n * 2)) < 1e-9;
}

export const isValidBand = isValidBandScore;

export function calculateOverallBand(ta: number, cc: number, lr: number, gra: number): number {
  const avg = (ta + cc + lr + gra) / 4;
  return Math.round(avg * 2) / 2;
}

export function validatePin(pin: string): boolean {
  return /^\d{4,6}$/.test(pin.trim());
}

export function validateDisplayName(name: string): boolean {
  const trimmed = name.trim();
  return trimmed.length >= 1 && trimmed.length <= 24;
}

export function validateSecretWordInput(word: string): string | null {
  const trimmed = word.trim();
  if (!trimmed) return 'Please enter a secret word for your stamp.';
  if (trimmed.length > MAX_SECRET_WORD_CHARS) {
    return `Secret word must be at most ${MAX_SECRET_WORD_CHARS} characters.`;
  }
  if (!normalizeSecretWord(trimmed)) {
    return 'Secret word must contain English letters or numbers.';
  }
  return null;
}

export function validateLetterBodyWords(
  body: string,
  greeting?: string | null,
  minWords = MIN_LETTER_WORDS
): boolean {
  return countWords(body, greeting) >= minWords;
}

export function validateReportComment(comment: string): boolean {
  return countWords(comment) >= MIN_REPORT_COMMENT_WORDS;
}

export function validateThanksText(text: string): boolean {
  const trimmed = text.trim();
  return trimmed.length >= 1 && trimmed.length <= MAX_THANKS_CHARS;
}

export function isValidSticker(sticker: unknown): sticker is ReactionStickerId | null {
  if (sticker === null || sticker === undefined) return true;
  return typeof sticker === 'string' && VALID_STICKERS.includes(sticker as ReactionStickerId);
}

/**
 * Reading Check validation (Days 2–14):
 * - Question: 5–25 words, must end with "?"
 * - Options: 4 strings A–D, 1–15 words each, all distinct (case-insensitive)
 * - correctIndex: 0..3
 * - Evidence range: OPTIONAL (per Length Levels spec). If provided, must lie inside [0, bodyLength].
 */
export function validateReadingQuiz(
  input: Partial<LetterQuizInput> | null | undefined,
  bodyLength: number
): { ok: true; quiz: LetterQuizInput } | { ok: false; error: string } {
  if (!input) {
    return { ok: false, error: 'Please create a 4-option reading check question.' };
  }

  const question = typeof input.question === 'string' ? input.question.trim() : '';
  const qWords = countWords(question);
  if (qWords < 5 || qWords > 25) {
    return { ok: false, error: 'Reading check question must be 5–25 words.' };
  }
  if (!question.endsWith('?')) {
    return { ok: false, error: 'Reading check question must end with "?".' };
  }

  if (!Array.isArray(input.options) || input.options.length !== 4) {
    return { ok: false, error: 'Reading check must have exactly 4 options (A–D).' };
  }

  const cleanedOptions: string[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < 4; i++) {
    const raw = typeof input.options[i] === 'string' ? input.options[i].trim() : '';
    const wCount = countWords(raw);
    if (wCount < 1 || wCount > 15) {
      return { ok: false, error: `Option ${['A', 'B', 'C', 'D'][i]} must be 1–15 words.` };
    }
    const norm = raw.toLowerCase().replace(/\s+/g, ' ');
    if (seen.has(norm)) {
      return { ok: false, error: 'All 4 options must be different.' };
    }
    seen.add(norm);
    cleanedOptions.push(raw.slice(0, 220));
  }

  if (
    typeof input.correctIndex !== 'number' ||
    !Number.isInteger(input.correctIndex) ||
    input.correctIndex < 0 ||
    input.correctIndex > 3
  ) {
    return { ok: false, error: 'Please select which option (A–D) is correct.' };
  }

  let evidenceStart: number | null = null;
  let evidenceEnd: number | null = null;
  const hasStart = input.evidenceStart !== null && input.evidenceStart !== undefined;
  const hasEnd = input.evidenceEnd !== null && input.evidenceEnd !== undefined;
  if (hasStart || hasEnd) {
    if (
      typeof input.evidenceStart !== 'number' ||
      typeof input.evidenceEnd !== 'number' ||
      !Number.isInteger(input.evidenceStart) ||
      !Number.isInteger(input.evidenceEnd) ||
      input.evidenceStart < 0 ||
      input.evidenceEnd <= input.evidenceStart ||
      input.evidenceEnd > bodyLength
    ) {
      return { ok: false, error: 'Evidence highlight range is outside the letter body.' };
    }
    evidenceStart = input.evidenceStart;
    evidenceEnd = input.evidenceEnd;
  }

  return {
    ok: true,
    quiz: {
      question: question.slice(0, 260),
      options: cleanedOptions as [string, string, string, string],
      correctIndex: input.correctIndex,
      evidenceStart,
      evidenceEnd,
    },
  };
}

/**
 * Compute word overlap ratio between the correct option and the evidence sentence.
 * Used for soft paraphrase nudge (> 0.6 -> "Try paraphrasing the correct answer 😉").
 */
export function computeWordOverlapRatio(optionText: string, evidenceText: string): number {
  const tokenize = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s']/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 2);
  const optWords = tokenize(optionText);
  if (optWords.length === 0) return 0;
  const evSet = new Set(tokenize(evidenceText));
  if (evSet.size === 0) return 0;
  let shared = 0;
  for (const w of optWords) {
    if (evSet.has(w)) shared += 1;
  }
  return shared / optWords.length;
}

/**
 * Deterministic Fisher-Yates shuffle of [0, 1, 2, 3] seeded from letterId + readerId.
 * Returns `displayToReal`: displayToReal[displayIndex] = realOptionIndex.
 */
export function buildShuffledQuizOrder(letterId: string, readerId: string): [number, number, number, number] {
  const seedStr = `${letterId}:${readerId}:quiz-v1`;
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  const nextRand = () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const arr = [0, 1, 2, 3];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr as [number, number, number, number];
}

const OPTION_LETTERS: readonly ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];

/**
 * Privacy-preserving serializer for the Reading Check quiz on a readable letter.
 * - For the reader: options are deterministically shuffled with (letterId + readerId).
 *   Before answering, NEVER sends correctDisplayIndex, choice, correct, or evidence.
 * - For the author: shows real option order; reveals reader's choice/result ONLY after reader answered.
 */
export function buildClientReadingQuiz(
  letter: LetterRecord,
  pick: PickRecord | null,
  viewerId: string,
  readerName?: string | null
): ClientReadingQuiz | null {
  if (
    !letter.quiz_question ||
    !Array.isArray(letter.quiz_options) ||
    letter.quiz_options.length !== 4 ||
    letter.quiz_correct === null ||
    letter.quiz_correct === undefined
  ) {
    return null;
  }

  const isAuthor = viewerId === letter.author_id;
  const answered = Boolean(
    pick &&
      pick.quiz_answered_at !== null &&
      pick.quiz_answered_at !== undefined &&
      pick.quiz_choice !== null &&
      pick.quiz_choice !== undefined
  );

  const evidence =
    letter.quiz_evidence_start !== null &&
    letter.quiz_evidence_start !== undefined &&
    letter.quiz_evidence_end !== null &&
    letter.quiz_evidence_end !== undefined
      ? { start: letter.quiz_evidence_start, end: letter.quiz_evidence_end }
      : null;

  if (!isAuthor) {
    const order = buildShuffledQuizOrder(letter.id, viewerId);
    const shuffledOptions = order.map((realIdx) => letter.quiz_options![realIdx]) as [
      string,
      string,
      string,
      string,
    ];
    if (!answered || !pick) {
      return {
        question: letter.quiz_question,
        options: shuffledOptions,
        answered: false,
      };
    }
    const displayChoice = order.indexOf(pick.quiz_choice!);
    const correctDisplayIndex = order.indexOf(letter.quiz_correct);
    return {
      question: letter.quiz_question,
      options: shuffledOptions,
      answered: true,
      choice: displayChoice,
      chosenLetter: OPTION_LETTERS[displayChoice] ?? 'A',
      chosenText: shuffledOptions[displayChoice] ?? '',
      correct: Boolean(pick.quiz_correct),
      correctDisplayIndex,
      evidence,
      readerName: readerName || undefined,
    };
  }

  // Author view: real option order; reveal reader outcome only once reader answered
  const realOptions = [...letter.quiz_options] as [string, string, string, string];
  if (!answered || !pick) {
    return {
      question: letter.quiz_question,
      options: realOptions,
      answered: false,
    };
  }
  const realChoice = pick.quiz_choice!;
  return {
    question: letter.quiz_question,
    options: realOptions,
    answered: true,
    choice: realChoice,
    chosenLetter: OPTION_LETTERS[realChoice] ?? 'A',
    chosenText: realOptions[realChoice] ?? '',
    correct: Boolean(pick.quiz_correct),
    correctDisplayIndex: letter.quiz_correct,
    evidence,
    readerName: readerName || 'Penfriend',
  };
}

export { MAX_CORRECTIONS };
