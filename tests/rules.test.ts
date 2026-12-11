import { describe, expect, it } from 'vitest';
import { hashSecretWord, verifySecretWord } from '@/lib/cryptoHelpers';
import {
  buildHintPattern,
  buildShuffledQuizOrder,
  calculateOverallBand,
  computeWordOverlapRatio,
  countWords,
  extractSecretHints,
  isValidBand,
  normalizeSecretWord,
  validateReadingQuiz,
} from '@/lib/rules';
import {
  ORNAMENT_HEIGHT,
  ORNAMENT_WIDTH,
  TREE_SPOTS,
  TREE_VIEWBOX_WIDTH,
} from '@/lib/treeSpots';

describe('Night Post domain rules', () => {
  it('counts words excluding punctuation-only tokens and pre-filled greetings', () => {
    expect(countWords('Hello world --- ... ! ? 2026')).toBe(3);
    expect(countWords('Dear Linh, Hello my dear friend!', 'Dear Linh,')).toBe(4);

    const words149 = Array.from({ length: 149 }, (_, i) => `word${i}`).join(' ');
    const words150 = Array.from({ length: 150 }, (_, i) => `word${i}`).join(' ');
    expect(countWords(words149)).toBe(149);
    expect(countWords(`${words149} ... --- !!!`)).toBe(149);
    expect(countWords(words150)).toBe(150);
  });

  it('normalizes and matches secret words (spaces, case, accents, trailing s)', () => {
    const hash = hashSecretWord('Candy Cane', 'test-salt');
    expect(verifySecretWord('candy cane', hash, 'test-salt')).toBe(true);
    expect(verifySecretWord('candycane', hash, 'test-salt')).toBe(true);
    expect(verifySecretWord('CANDY-CANE!', hash, 'test-salt')).toBe(true);
    expect(verifySecretWord('candy canes', hash, 'test-salt')).toBe(true);
    expect(verifySecretWord('snowman', hash, 'test-salt')).toBe(false);

    const treeHash = hashSecretWord('tree', 'test-salt');
    expect(verifySecretWord('trees', treeHash, 'test-salt')).toBe(true);
    expect(verifySecretWord('Tree', treeHash, 'test-salt')).toBe(true);

    expect(normalizeSecretWord('Café')).toBe('cafe');
  });

  it('builds progressive hint blanks and first-letter reveals', () => {
    expect(extractSecretHints('Candy Cane')).toEqual({ secretLen: 9, hintFirst: 'C' });
    expect(buildHintPattern('Candy Cane', false)).toBe('_ _ _ _ _   _ _ _ _');
    expect(buildHintPattern('Candy Cane', true)).toBe('C _ _ _ _   _ _ _ _');
  });

  it('rounds IELTS overall band accurately to the nearest 0.5', () => {
    // 6.75 -> 7.0
    expect(calculateOverallBand(7.0, 7.0, 6.5, 6.5)).toBe(7.0);
    // 6.25 -> 6.5
    expect(calculateOverallBand(6.5, 6.5, 6.0, 6.0)).toBe(6.5);
    // 6.125 -> 6.0
    expect(calculateOverallBand(6.5, 6.0, 6.0, 6.0)).toBe(6.0);
    // 6.375 -> 6.5
    expect(calculateOverallBand(6.5, 6.5, 6.5, 6.0)).toBe(6.5);
    // 6.625 -> 6.5
    expect(calculateOverallBand(7.0, 6.5, 6.5, 6.5)).toBe(6.5);
    // 6.875 -> 7.0
    expect(calculateOverallBand(7.0, 7.0, 7.0, 6.5)).toBe(7.0);

    expect(isValidBand(1)).toBe(true);
    expect(isValidBand(7.5)).toBe(true);
    expect(isValidBand(9)).toBe(true);
    expect(isValidBand(0.5)).toBe(false);
    expect(isValidBand(9.5)).toBe(false);
    expect(isValidBand(6.3)).toBe(false);
  });

  it('places all 28 ornaments on the Christmas tree with zero overlap at 375px width', () => {
    expect(TREE_SPOTS).toHaveLength(28);
    // Scale factor at 375px width (inside 14px horizontal padding -> 347px card width)
    const scale = 347 / TREE_VIEWBOX_WIDTH;
    const wPx = ORNAMENT_WIDTH * scale;
    const hPx = ORNAMENT_HEIGHT * scale;

    for (let i = 0; i < TREE_SPOTS.length; i++) {
      for (let j = i + 1; j < TREE_SPOTS.length; j++) {
        const a = TREE_SPOTS[i];
        const b = TREE_SPOTS[j];
        const dx = Math.abs(a.x - b.x) * scale;
        const dy = Math.abs(a.y - b.y) * scale;
        const overlaps = dx < wPx && dy < hPx;
        expect(overlaps, `Spots ${i} and ${j} overlap (dx=${dx.toFixed(1)}, dy=${dy.toFixed(1)})`).toBe(false);
      }
    }
  });

  it('validates reading check questions, options, paraphrase overlap, and deterministic shuffle', () => {
    const valid = validateReadingQuiz(
      {
        question: 'Why did the writer enjoy this winter evening?',
        options: ['Warm cocoa by the window', 'A loud alarm clock', 'Missing the last bus', 'Losing a mitten'],
        correctIndex: 0,
        evidenceStart: 0,
        evidenceEnd: 24,
      },
      200
    );
    expect(valid.ok).toBe(true);

    // Optional evidence is allowed
    const withoutEvidence = validateReadingQuiz(
      {
        question: 'What is the main idea of this note?',
        options: ['A cozy holiday snack', 'A summer beach trip', 'A science exam', 'A new bicycle'],
        correctIndex: 0,
        evidenceStart: null,
        evidenceEnd: null,
      },
      200
    );
    expect(withoutEvidence.ok).toBe(true);

    // Duplicate options (case-insensitive) fail
    const dup = validateReadingQuiz(
      {
        question: 'Which statement is TRUE about the letter?',
        options: ['Hot tea', 'hot tea', 'Cold rain', 'Warm scarf'],
        correctIndex: 0,
      },
      200
    );
    expect(dup.ok).toBe(false);

    // Evidence outside body fails
    const badEv = validateReadingQuiz(
      {
        question: 'Which statement is TRUE about the letter?',
        options: ['Hot tea', 'Warm bread', 'Cold rain', 'Warm scarf'],
        correctIndex: 0,
        evidenceStart: 10,
        evidenceEnd: 250,
      },
      200
    );
    expect(badEv.ok).toBe(false);

    // Paraphrase overlap ratio > 0.6 detects near-copy
    expect(
      computeWordOverlapRatio(
        'Warm cocoa beside the snowy window',
        'I drank warm cocoa beside the snowy window tonight.'
      )
    ).toBeGreaterThan(0.6);

    // Deterministic shuffle is stable for same (letterId, readerId)
    const o1 = buildShuffledQuizOrder('letter-1', 'reader-A');
    const o2 = buildShuffledQuizOrder('letter-1', 'reader-A');
    expect(o1).toEqual(o2);
    expect([...o1].sort()).toEqual([0, 1, 2, 3]);
  });
});
