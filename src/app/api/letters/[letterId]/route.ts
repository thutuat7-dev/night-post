import { NextResponse } from 'next/server';
import { getStore } from '@/lib/db';
import { getRoomTotalDays } from '@/lib/journeyPresets';
import { buildClientReadingQuiz, buildHintPattern } from '@/lib/rules';
import { requireRoomAuth } from '@/lib/serverHelpers';
import { getSignedStampUrl } from '@/lib/storage';
import { isUnlockPhase } from '@/lib/time';
import { getOpenPromptForDay } from '@/lib/topics';

export async function GET(
  req: Request,
  context: { params: Promise<{ letterId: string }> }
) {
  const auth = await requireRoomAuth(req);
  if (!auth.ok) return auth.response;
  const { room, me, members, now } = auth.ctx;

  const { letterId } = await context.params;
  const store = getStore();
  const letter = await store.getLetterById(letterId);

  if (!letter || letter.room_id !== room.id) {
    return NextResponse.json({ error: 'Letter not found.' }, { status: 404 });
  }

  // Drafts belong strictly to the author
  if (letter.status === 'draft') {
    if (letter.author_id !== me.id) {
      return NextResponse.json({ error: 'Letter not found.' }, { status: 404 });
    }
    return NextResponse.json({
      id: letter.id,
      dayIndex: letter.day_index,
      status: 'draft',
      greeting: letter.greeting,
      body: letter.body,
      wordCount: letter.word_count,
      checklist: letter.checklist,
    });
  }

  const author = members.find((m) => m.id === letter.author_id);
  const otherMember = members.find((m) => m.id !== letter.author_id) || null;
  const pick = await store.getPickByLetter(letter.id);
  const report = await store.getReportByLetter(letter.id);
  const unlocked = isUnlockPhase(now, room.unlock_at);

  const stampUrl = await getSignedStampUrl(letter.stamp_path, room.id);
  const thumbUrl = await getSignedStampUrl(letter.thumb_path || letter.stamp_path, room.id);

  // Strict Section 18 visibility rule:
  // (a) caller is the reader AND now >= unlock_at AND pick exists for caller with solved_at set; OR
  // (b) caller is the author AND the other person has solved this letter.
  const isReaderAndSolved =
    letter.author_id !== me.id &&
    unlocked &&
    Boolean(pick && pick.reader_id === me.id && pick.solved_at);

  const isAuthorAndPartnerSolved =
    letter.author_id === me.id &&
    Boolean(pick && pick.reader_id !== me.id && pick.solved_at);

  if (!isReaderAndSolved && !isAuthorAndPartnerSolved) {
    const isActivePickForCaller = Boolean(pick && pick.reader_id === me.id && !pick.solved_at);
    const attempts = isActivePickForCaller && pick ? pick.attempts : 0;

    return NextResponse.json({
      id: letter.id,
      dayIndex: letter.day_index,
      authorId: letter.author_id,
      authorName: author?.display_name || 'Penfriend',
      stringColor: author?.string_color || 'brick_red',
      status: letter.status,
      sealedAt: letter.sealed_at,
      stampUrl,
      thumbUrl,
      canRead: false,
      pickId: isActivePickForCaller && pick ? pick.id : null,
      attempts: isActivePickForCaller ? attempts : undefined,
      secretLen: isActivePickForCaller && attempts >= 3 ? letter.secret_len : null,
      hintPattern:
        isActivePickForCaller && attempts >= 3 && letter.secret_plain
          ? buildHintPattern(letter.secret_plain, attempts >= 5)
          : null,
      hintFirst: isActivePickForCaller && attempts >= 5 ? letter.hint_first : null,
    });
  }

  const totalDays = getRoomTotalDays(room.start_at, room.unlock_at);
  const prompt = getOpenPromptForDay(
    letter.day_index,
    now,
    otherMember?.display_name,
    room.start_at,
    room.id,
    room.topic_schedule,
    totalDays
  );

  const readerMember = pick ? members.find((m) => m.id === pick.reader_id) || otherMember : otherMember;
  const quiz = buildClientReadingQuiz(letter, pick, me.id, readerMember?.display_name);

  return NextResponse.json({
    id: letter.id,
    dayIndex: letter.day_index,
    authorId: letter.author_id,
    authorName: author?.display_name || 'Penfriend',
    stringColor: author?.string_color || 'brick_red',
    isAuthor: letter.author_id === me.id,
    status: letter.status,
    sealedAt: letter.sealed_at,
    stampUrl,
    thumbUrl,
    canRead: true,
    prompt,
    greeting: letter.greeting,
    body: letter.body,
    wordCount: letter.word_count,
    secretPlain: letter.secret_plain,
    pick: pick
      ? {
          id: pick.id,
          pickDate: pick.pick_date,
          solvedAt: pick.solved_at,
          attempts: pick.attempts,
          lieGuess: pick.lie_guess,
          quizAnsweredAt: pick.quiz_answered_at ?? null,
        }
      : null,
    day1Lie:
      letter.day_index === 1
        ? {
            facts: letter.lie_facts || [],
            // Reveal actual lieIndex only after reader makes a guess or if caller is author
            lieIndex:
              letter.author_id === me.id || pick?.lie_guess !== null ? letter.lie_index : null,
            readerGuess: pick?.lie_guess ?? null,
          }
        : null,
    quiz,
    report: report || null,
  });
}
