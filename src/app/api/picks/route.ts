import { NextResponse } from 'next/server';
import { getStore } from '@/lib/db';
import { getJourneyPreset, getRoomTotalDays } from '@/lib/journeyPresets';
import { requireRoomAuth } from '@/lib/serverHelpers';
import { getSignedStampUrl } from '@/lib/storage';
import { getCalendarDateVN, isUnlockPhase } from '@/lib/time';

export async function POST(req: Request) {
  const auth = await requireRoomAuth(req);
  if (!auth.ok) return auth.response;
  const { room, me, partner, now } = auth.ctx;

  if (!isUnlockPhase(now, room.unlock_at)) {
    return NextResponse.json(
      { error: 'Letters unlock on Dec 25 at 00:00.' },
      { status: 403 }
    );
  }

  if (!partner) {
    return NextResponse.json(
      { error: 'Waiting for your penfriend to join first.' },
      { status: 400 }
    );
  }

  const body = (await req.json()) as { dayIndex?: number; letterId?: string };
  const store = getStore();

  let targetLetter = body.letterId
    ? await store.getLetterById(body.letterId)
    : typeof body.dayIndex === 'number'
      ? await store.getLetterByAuthorDay(room.id, partner.id, body.dayIndex)
      : null;

  if (
    !targetLetter ||
    targetLetter.room_id !== room.id ||
    targetLetter.author_id !== partner.id ||
    targetLetter.status !== 'sealed'
  ) {
    return NextResponse.json(
      { error: 'You can only pick one of your penfriend’s sealed letters.' },
      { status: 404 }
    );
  }

  const duoDay = getJourneyPreset(getRoomTotalDays(room.start_at, room.unlock_at)).duoPhotoDay;
  if (targetLetter.day_index === duoDay && targetLetter.word_count === 0) {
    return NextResponse.json(
      { error: `Day ${duoDay} is your Together Photo Strip — open Door ${duoDay} directly!` },
      { status: 400 }
    );
  }

  // Check if already picked this letter
  const existingForLetter = await store.getPickByReaderLetter(me.id, targetLetter.id);
  if (existingForLetter) {
    return NextResponse.json(
      { error: 'You have already picked this letter.' },
      { status: 409 }
    );
  }

  // Check if reader already picked ANY letter today (server calendar date VN)
  const todayVN = getCalendarDateVN(now);
  const todaysPick = await store.getPickByReaderDate(me.id, todayVN);
  if (todaysPick) {
    return NextResponse.json(
      { error: 'You have already picked today’s letter. Come back tomorrow!' },
      { status: 409 }
    );
  }

  // Check if any previous pick still has no Examiner's Report
  const myPicks = await store.listPicksByReader(me.id);
  for (const prev of myPicks) {
    const rep = await store.getReportByLetter(prev.letter_id);
    if (!rep) {
      const prevLetter = await store.getLetterById(prev.letter_id);
      return NextResponse.json(
        {
          error: `Finish your report on letter #${prevLetter?.day_index ?? '?'} first.`,
          blockedByDayIndex: prevLetter?.day_index ?? null,
          blockedByLetterId: prev.letter_id,
        },
        { status: 403 }
      );
    }
  }

  let pick = await store.createPick({
    room_id: room.id,
    reader_id: me.id,
    letter_id: targetLetter.id,
    pick_date: todayVN,
    created_at: now.toISOString(),
  });

  // Solo Photo Booth days have no secret word — unlock immediately on pick!
  const autoSolved = !targetLetter.secret_hash;
  if (autoSolved) {
    pick = await store.markPickSolved(pick.id, now.toISOString());
  }

  const stampUrl = await getSignedStampUrl(targetLetter.stamp_path, room.id);

  return NextResponse.json(
    {
      pickId: pick.id,
      letterId: targetLetter.id,
      dayIndex: targetLetter.day_index,
      pickDate: pick.pick_date,
      attempts: pick.attempts,
      solved: autoSolved,
      stampUrl,
      authorName: partner.display_name,
    },
    { status: 201 }
  );
}
