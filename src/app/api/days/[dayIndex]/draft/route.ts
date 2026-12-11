import { NextResponse } from 'next/server';
import { getStore } from '@/lib/db';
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
    quiz?: { question?: string; options?: string[]; answerIndex?: number } | null;
  };

  const prompt = getOpenPromptForDay(dayIndex, now, partner?.display_name, room.start_at);
  const greeting = typeof payload.greeting === 'string' ? payload.greeting.slice(0, 120) : (prompt?.greeting || '');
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

  const rawQuiz = payload.quiz;
  const quiz =
    rawQuiz && typeof rawQuiz.question === 'string' && rawQuiz.question.trim()
      ? {
          question: rawQuiz.question.trim().slice(0, 200),
          options: [
            String(rawQuiz.options?.[0] || '').trim().slice(0, 120),
            String(rawQuiz.options?.[1] || '').trim().slice(0, 120),
            String(rawQuiz.options?.[2] || '').trim().slice(0, 120),
          ] as [string, string, string],
          answerIndex:
            typeof rawQuiz.answerIndex === 'number' &&
            rawQuiz.answerIndex >= 0 &&
            rawQuiz.answerIndex <= 2
              ? Math.trunc(rawQuiz.answerIndex)
              : 0,
        }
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
    quiz,
    updated_at: now.toISOString(),
  });

  return NextResponse.json({
    ok: true,
    wordCount: saved.word_count,
    updatedAt: saved.updated_at,
  });
}
