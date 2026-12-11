import { NextResponse } from 'next/server';
import { getStore } from '@/lib/db';
import { requireRoomAuth } from '@/lib/serverHelpers';

export async function POST(
  req: Request,
  context: { params: Promise<{ pickId: string }> }
) {
  const auth = await requireRoomAuth(req);
  if (!auth.ok) return auth.response;
  const { room, me } = auth.ctx;

  const { pickId } = await context.params;
  const store = getStore();
  const pick = await store.getPickById(pickId);

  if (!pick || pick.room_id !== room.id || pick.reader_id !== me.id) {
    return NextResponse.json({ error: 'Pick not found.' }, { status: 404 });
  }
  if (!pick.solved_at) {
    return NextResponse.json({ error: 'Open the letter first!' }, { status: 403 });
  }

  const letter = await store.getLetterById(pick.letter_id);
  if (!letter || letter.day_index !== 1 || letter.lie_index === null) {
    return NextResponse.json({ error: 'Spot-the-lie is only for Day 1.' }, { status: 400 });
  }

  const body = (await req.json()) as { guessIndex?: number };
  if (
    typeof body.guessIndex !== 'number' ||
    !Number.isInteger(body.guessIndex) ||
    body.guessIndex < 0 ||
    body.guessIndex > 3
  ) {
    return NextResponse.json({ error: 'Pick one of the 4 facts.' }, { status: 400 });
  }

  await store.setPickLieGuess(pick.id, body.guessIndex);
  const spotted = body.guessIndex === letter.lie_index;

  return NextResponse.json({
    spotted,
    guessIndex: body.guessIndex,
    lieIndex: letter.lie_index,
    message: spotted
      ? 'Sharp detective! You spotted the lie right away!'
      : 'Haha, they fooled you! That one was actually true!',
  });
}
