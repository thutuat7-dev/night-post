import { NextResponse } from 'next/server';
import { getStore } from '@/lib/db';
import { hashSecretWord } from '@/lib/cryptoHelpers';
import { getJourneyPreset, getRoomTotalDays } from '@/lib/journeyPresets';
import {
  countWords,
  extractSecretHints,
  validateReadingQuiz,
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
import type { LetterQuizInput } from '@/lib/types';

export async function POST(
  req: Request,
  context: { params: Promise<{ dayIndex: string }> }
) {
  const auth = await requireRoomAuth(req);
  if (!auth.ok) return auth.response;
  const { room, me, partner, now } = auth.ctx;

  const totalDays = getRoomTotalDays(room.start_at, room.unlock_at);
  const preset = getJourneyPreset(totalDays);

  const { dayIndex: rawDay } = await context.params;
  const dayIndex = Number(rawDay);
  if (!Number.isInteger(dayIndex) || dayIndex < 1 || dayIndex > totalDays) {
    return NextResponse.json({ error: 'Invalid day index.' }, { status: 400 });
  }

  if (!isDayOpen(dayIndex, now, room.start_at, totalDays)) {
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
    quiz?: Partial<LetterQuizInput> | null;
  };

  const hasSchedule =
    preset.middleCount === 0 ||
    (Array.isArray(room.topic_schedule) && room.topic_schedule.length === preset.middleCount);
  if (dayIndex >= 2 && dayIndex < preset.duoPhotoDay && !hasSchedule) {
    return NextResponse.json(
      { error: `Finish the Topic Draft together before sealing Days 2–${preset.duoPhotoDay - 1}.` },
      { status: 403 }
    );
  }

  const prompt = getOpenPromptForDay(
    dayIndex,
    now,
    partner?.display_name,
    room.start_at,
    room.id,
    room.topic_schedule,
    totalDays
  );
  if (!prompt) {
    return NextResponse.json({ error: 'Prompt not available yet.' }, { status: 403 });
  }

  const greeting =
    typeof payload.greeting === 'string' && payload.greeting.trim()
      ? payload.greeting.trim().slice(0, 120)
      : prompt.greeting || '';

  const bodyText = typeof payload.body === 'string' ? payload.body.trim() : '';

  // Server-side word recount using the topic's length level (short: 80, long: 120)
  const wordCount = countWords(bodyText, greeting);
  if (wordCount < prompt.minWords) {
    return NextResponse.json(
      {
        error: `Your letter needs at least ${prompt.minWords} words (currently ${wordCount}).`,
        wordCount,
        minWords: prompt.minWords,
      },
      { status: 400 }
    );
  }

  // Day 1: writer marks which of the 4 facts is the lie (NO reading quiz required)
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

  // Days 2–14: Reading check (4-option question) is required before sealing
  let validatedQuiz: LetterQuizInput | null = null;
  if (prompt.requiresReadingQuiz) {
    const check = validateReadingQuiz(payload.quiz, bodyText.length);
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }
    validatedQuiz = check.quiz;
  }

  // Solo Photo Booth days (Days 5 & 10) do NOT require a secret word to guess!
  const isSoloPhotoBooth = prompt.photoBoothMode === 'solo';
  const secretWord = typeof payload.secretWord === 'string' ? payload.secretWord.trim() : '';
  if (!isSoloPhotoBooth) {
    const secretErr = validateSecretWordInput(secretWord);
    if (secretErr) {
      return NextResponse.json({ error: secretErr }, { status: 400 });
    }
  }

  // Validate stamp or photo booth strip image
  const stampDataUrl = typeof payload.stampDataUrl === 'string' ? payload.stampDataUrl : '';
  const pngBuffer = decodePngDataUrl(stampDataUrl);
  if (!pngBuffer) {
    return NextResponse.json(
      {
        error: isSoloPhotoBooth
          ? 'Please take your Photo Booth strip before sending.'
          : 'Please draw your stamp before sending.',
      },
      { status: 400 }
    );
  }

  const { stampPath, thumbPath } = await saveStampWithThumbnail(
    room.id,
    me.id,
    dayIndex,
    pngBuffer
  );

  const secretHash = !isSoloPhotoBooth ? hashSecretWord(secretWord) : null;
  const hints = !isSoloPhotoBooth
    ? extractSecretHints(secretWord)
    : { secretLen: null, hintFirst: null };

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
    secret_plain: !isSoloPhotoBooth ? secretWord : null,
    secret_len: hints.secretLen,
    hint_first: hints.hintFirst,
    lie_index: lieIndex,
    lie_facts: lieFacts,
    quiz_question: validatedQuiz?.question ?? null,
    quiz_options: validatedQuiz?.options ?? null,
    quiz_correct: validatedQuiz?.correctIndex ?? null,
    quiz_evidence_start: validatedQuiz?.evidenceStart ?? null,
    quiz_evidence_end: validatedQuiz?.evidenceEnd ?? null,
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
