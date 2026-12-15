import { NextResponse } from 'next/server';
import { getStore } from '@/lib/db';
import { getRoomTotalDays } from '@/lib/journeyPresets';
import { countWords } from '@/lib/rules';
import { requireRoomAuth } from '@/lib/serverHelpers';
import { isDayOpen, isWritingPhase } from '@/lib/time';
import { getOpenPromptForDay } from '@/lib/topics';

export async function PUT(
  req: Request,
  context: { params: Promise<{ dayIndex: string }> }
) {
  const auth = await requireRoomAuth(req);
  if (!auth.ok) return auth.response;
  const { room, me, partner, now } = auth.ctx;

  const totalDays = getRoomTotalDays(room.start_at, room.unlock_at);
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
    return NextResponse.json(
      { error: 'This letter is already sealed and cannot be edited.' },
      { status: 409 }
    );
  }

  const payload = (await req.json()) as {
    greeting?: string;
    body?: string;
    checklist?: [boolean, boolean, boolean];
    lieIndex?: number | null;
    lieFacts?: string[] | null;
    quiz?: {
      question?: string;
      options?: string[];
      correctIndex?: number | null;
      evidenceStart?: number | null;
      evidenceEnd?: number | null;
    } | null;
  };

  const prompt = getOpenPromptForDay(
    dayIndex,
    now,
    partner?.display_name,
    room.start_at,
    room.id,
    room.topic_schedule,
    totalDays
  );
  const greeting =
    typeof payload.greeting === 'string' ? payload.greeting.slice(0, 120) : prompt?.greeting || '';
  const bodyText = typeof payload.body === 'string' ? payload.body.slice(0, 20000) : '';
  const checklist: [boolean, boolean, boolean] =
    Array.isArray(payload.checklist) && payload.checklist.length === 3
      ? [Boolean(payload.checklist[0]), Boolean(payload.checklist[1]), Boolean(payload.checklist[2])]
      : [false, false, false];

  const lieIndex =
    dayIndex === 1 &&
    typeof payload.lieIndex === 'number' &&
    payload.lieIndex >= 0 &&
    payload.lieIndex <= 3
      ? Math.trunc(payload.lieIndex)
      : null;

  const lieFacts =
    dayIndex === 1 && Array.isArray(payload.lieFacts)
      ? payload.lieFacts.slice(0, 4).map((f) => String(f || '').slice(0, 160))
      : null;

  const rawQuiz = dayIndex >= 2 ? payload.quiz : null;
  const quizQuestion =
    rawQuiz && typeof rawQuiz.question === 'string' && rawQuiz.question.trim()
      ? rawQuiz.question.slice(0, 260)
      : null;
  const quizOptions: [string, string, string, string] | null =
    rawQuiz && Array.isArray(rawQuiz.options)
      ? [
          String(rawQuiz.options[0] || '').slice(0, 220),
          String(rawQuiz.options[1] || '').slice(0, 220),
          String(rawQuiz.options[2] || '').slice(0, 220),
          String(rawQuiz.options[3] || '').slice(0, 220),
        ]
      : null;
  const quizCorrect =
    rawQuiz &&
    typeof rawQuiz.correctIndex === 'number' &&
    Number.isInteger(rawQuiz.correctIndex) &&
    rawQuiz.correctIndex >= 0 &&
    rawQuiz.correctIndex <= 3
      ? rawQuiz.correctIndex
      : null;
  const quizEvidenceStart =
    rawQuiz && typeof rawQuiz.evidenceStart === 'number' && Number.isInteger(rawQuiz.evidenceStart)
      ? rawQuiz.evidenceStart
      : null;
  const quizEvidenceEnd =
    rawQuiz && typeof rawQuiz.evidenceEnd === 'number' && Number.isInteger(rawQuiz.evidenceEnd)
      ? rawQuiz.evidenceEnd
      : null;

  const wordCount = countWords(bodyText, greeting);

  const saved = await store.upsertDraft({
    room_id: room.id,
    author_id: me.id,
    day_index: dayIndex,
    greeting,
    body: bodyText,
    word_count: wordCount,
    checklist,
    lie_index: lieIndex,
    lie_facts: lieFacts,
    quiz_question: quizQuestion,
    quiz_options: quizOptions,
    quiz_correct: quizCorrect,
    quiz_evidence_start: quizEvidenceStart,
    quiz_evidence_end: quizEvidenceEnd,
    updated_at: now.toISOString(),
  });

  return NextResponse.json({
    ok: true,
    wordCount: saved.word_count,
    updatedAt: saved.updated_at,
  });
}
