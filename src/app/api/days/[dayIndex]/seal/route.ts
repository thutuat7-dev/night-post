import { NextResponse } from 'next/server';
import { MIN_LETTER_WORDS } from '@/lib/config';
import { getStore } from '@/lib/db';
import { hashSecretWord } from '@/lib/cryptoHelpers';
import {
  countWords,
  extractSecretHints,
  validateSecretWordInput,
} from '@/lib/rules';
import { requireRoomAuth } from '@/lib/serverHelpers';
import {
  decodePngDataUrl,
  getSignedStampUrl,
  saveStampWithThumbnail,
} from '@/lib/storage';
import { isDayOpen, isWritingPhase } from '@/lib/time';
import { getOpenPromptForDay } from '@/lib/topics';

export async function POST(
  req: Request,
  context: { params: Promise<{ dayIndex: string }> }
) {
  const auth = await requireRoomAuth(req);
  if (!auth.ok) return auth.response;
  const { room, me, partner, now } = auth.ctx;

  const { dayIndex: rawDay } = await context.params;
  const dayIndex = Number(rawDay);
  if (!Number.isInteger(dayIndex) || dayIndex < 1 || dayIndex > 14) {
    return NextResponse.json({ error: 'Invalid day index.' }, { status: 400 });
  }

  if (!isDayOpen(dayIndex, now, room.start_at)) {
    return NextResponse.json({ error: 'This day has not opened yet.' }, { status: 403 });
  }

  if (!isWritingPhase(now, room.start_at, room.unlock_at)) {
    return NextResponse.json(
      { error: 'Writing closed on Dec 24 at 23:59.' },
      { status: 403 }
    );
  }

  const store = getStore();
  const existing = await store.getLetterByAuthorDay(room.id, me.id, dayIndex);
  if (existing?.status === 'sealed') {
    return NextResponse.json({ error: 'This letter is already sealed.' }, { status: 409 });
  }

  const payload = (await req.json()) as {
    greeting?: string;
    body?: string;
    checklist?: [boolean, boolean, boolean];
    secretWord?: string;
    stampDataUrl?: string;
    lieIndex?: number | null;
    lieFacts?: string[] | null;
    quiz?: { question?: string; options?: string[]; answerIndex?: number } | null;
  };

  const prompt = getOpenPromptForDay(dayIndex, now, partner?.display_name, room.start_at);
  const greeting =
    typeof payload.greeting === 'string' && payload.greeting.trim()
      ? payload.greeting.trim().slice(0, 120)
      : prompt?.greeting || '';

  const bodyText = typeof payload.body === 'string' ? payload.body.trim() : '';

  // Server-side word recount (strictly >= 150, excluding pre-filled greeting and punctuation-only tokens)
  const wordCount = countWords(bodyText, greeting);
  if (wordCount < MIN_LETTER_WORDS) {
    return NextResponse.json(
      {
        error: `Your letter needs at least ${MIN_LETTER_WORDS} words (currently ${wordCount}).`,
        wordCount,
      },
      { status: 400 }
    );
  }

  // Checklist must be fully ticked
  const checklist = payload.checklist;
  if (
    !Array.isArray(checklist) ||
    checklist.length !== 3 ||
    !checklist[0] ||
    !checklist[1] ||
    !checklist[2]
  ) {
    return NextResponse.json(
      { error: 'Please tick all 3 task checklist boxes before sending.' },
      { status: 400 }
    );
  }

  // Day 1: writer must mark which of the 4 facts is the lie
  let lieIndex: number | null = null;
  let lieFacts: string[] | null = null;
  if (dayIndex === 1) {
    if (
      typeof payload.lieIndex !== 'number' ||
      !Number.isInteger(payload.lieIndex) ||
      payload.lieIndex < 0 ||
      payload.lieIndex > 3
    ) {
      return NextResponse.json(
        { error: 'On Day 1, please mark which of your 4 facts is the lie.' },
        { status: 400 }
      );
    }
    lieIndex = payload.lieIndex;
    const rawFacts = Array.isArray(payload.lieFacts) ? payload.lieFacts : [];
    lieFacts = [0, 1, 2, 3].map((i) => {
      const text = typeof rawFacts[i] === 'string' ? rawFacts[i].trim().slice(0, 160) : '';
      return text || `Fact #${i + 1}`;
    });
  }

  // Validate secret word
  const secretWord = typeof payload.secretWord === 'string' ? payload.secretWord.trim() : '';
  const secretErr = validateSecretWordInput(secretWord);
  if (secretErr) {
    return NextResponse.json({ error: secretErr }, { status: 400 });
  }

  // Validate stamp PNG
  const stampDataUrl = typeof payload.stampDataUrl === 'string' ? payload.stampDataUrl : '';
  const pngBuffer = decodePngDataUrl(stampDataUrl);
  if (!pngBuffer) {
    return NextResponse.json(
      { error: 'Please draw your stamp before sending.' },
      { status: 400 }
    );
  }

  const { stampPath, thumbPath } = await saveStampWithThumbnail(
    room.id,
    me.id,
    dayIndex,
    pngBuffer
  );

  const secretHash = hashSecretWord(secretWord);
  const { secretLen, hintFirst } = extractSecretHints(secretWord);

  const rawQuiz = payload.quiz;
  const quiz =
    rawQuiz &&
    typeof rawQuiz.question === 'string' &&
    rawQuiz.question.trim() &&
    Array.isArray(rawQuiz.options) &&
    rawQuiz.options.filter((o) => typeof o === 'string' && o.trim()).length >= 2
      ? {
          question: rawQuiz.question.trim().slice(0, 200),
          options: [
            String(rawQuiz.options[0] || '').trim().slice(0, 120) || 'Option A',
            String(rawQuiz.options[1] || '').trim().slice(0, 120) || 'Option B',
            String(rawQuiz.options[2] || '').trim().slice(0, 120) || 'Option C',
          ] as [string, string, string],
          answerIndex:
            typeof rawQuiz.answerIndex === 'number' &&
            rawQuiz.answerIndex >= 0 &&
            rawQuiz.answerIndex <= 2
              ? Math.trunc(rawQuiz.answerIndex)
              : 0,
        }
      : null;

  const sealed = await store.sealLetter({
    room_id: room.id,
    author_id: me.id,
    day_index: dayIndex,
    greeting,
    body: bodyText,
    word_count: wordCount,
    checklist: [true, true, true],
    stamp_path: stampPath,
    thumb_path: thumbPath,
    secret_hash: secretHash,
    secret_plain: secretWord,
    secret_len: secretLen,
    hint_first: hintFirst,
    lie_index: lieIndex,
    lie_facts: lieFacts,
    quiz,
    sealed_at: now.toISOString(),
    updated_at: now.toISOString(),
  });

  const thumbUrl = await getSignedStampUrl(sealed.thumb_path, room.id);

  return NextResponse.json(
    {
      ok: true,
      letterId: sealed.id,
      dayIndex: sealed.day_index,
      wordCount: sealed.word_count,
      sealedAt: sealed.sealed_at,
      thumbUrl,
    },
    { status: 201 }
  );
}
