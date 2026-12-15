import { NextResponse } from 'next/server';
import { getStore } from '@/lib/db';
import { getJourneyPreset, getRoomTotalDays } from '@/lib/journeyPresets';
import { requireRoomAuth } from '@/lib/serverHelpers';
import { getSignedStampUrl } from '@/lib/storage';
import { isDayOpen, isWritingPhase } from '@/lib/time';
import { getOpenPromptForDay } from '@/lib/topics';

export async function GET(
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

  // Strictly block future days so future prompts are never returned
  if (!isDayOpen(dayIndex, now, room.start_at, totalDays)) {
    return NextResponse.json(
      { error: 'This door is still locked until its day opens.' },
      { status: 403 }
    );
  }

  // Middle days require the Topic Draft to be completed by both members first (Day 1 can be written during the draft!)
  const hasSchedule =
    preset.middleCount === 0 ||
    (Array.isArray(room.topic_schedule) && room.topic_schedule.length === preset.middleCount);
  if (dayIndex >= 2 && dayIndex < preset.duoPhotoDay && !hasSchedule) {
    return NextResponse.json(
      { error: `Finish the Topic Draft together before opening Days 2–${preset.duoPhotoDay - 1}.` },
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

  const store = getStore();
  const myLetter = await store.getLetterByAuthorDay(room.id, me.id, dayIndex);
  const writingAllowed = isWritingPhase(now, room.start_at, room.unlock_at);

  // If draft: author may read and continue editing their own draft.
  if (myLetter && myLetter.status === 'draft') {
    const hasDraftQuiz =
      Boolean(myLetter.quiz_question) ||
      (Array.isArray(myLetter.quiz_options) && myLetter.quiz_options.some((o) => Boolean(o)));

    return NextResponse.json({
      prompt,
      writingAllowed,
      status: 'draft',
      draft: {
        greeting: myLetter.greeting,
        body: myLetter.body,
        wordCount: myLetter.word_count,
        checklist: myLetter.checklist,
        lieIndex: myLetter.lie_index,
        lieFacts: myLetter.lie_facts || ['', '', '', ''],
        quiz: hasDraftQuiz
          ? {
              question: myLetter.quiz_question || '',
              options: myLetter.quiz_options || ['', '', '', ''],
              correctIndex:
                typeof myLetter.quiz_correct === 'number' ? myLetter.quiz_correct : 0,
              evidenceStart: myLetter.quiz_evidence_start ?? null,
              evidenceEnd: myLetter.quiz_evidence_end ?? null,
            }
          : null,
        updatedAt: myLetter.updated_at,
      },
    });
  }

  // If sealed: author CANNOT re-read body until the other person has opened (solved) it!
  if (myLetter && myLetter.status === 'sealed') {
    const pick = await store.getPickByLetter(myLetter.id);
    const solvedByPartner = Boolean(pick?.solved_at);
    const stampUrl = await getSignedStampUrl(myLetter.stamp_path, room.id);

    return NextResponse.json({
      prompt,
      writingAllowed: false,
      status: 'sealed',
      letterId: myLetter.id,
      sealedAt: myLetter.sealed_at,
      stampUrl,
      wordCount: myLetter.word_count,
      solvedByPartner,
    });
  }

  return NextResponse.json({
    prompt,
    writingAllowed,
    status: 'none',
    draft: null,
  });
}
