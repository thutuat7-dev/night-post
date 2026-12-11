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
  if (!letter || !letter.quiz) {
    return NextResponse.json({ error: 'This letter has no reading question.' }, { status: 400 });
  }

  const body = (await req.json()) as { guessIndex?: number };
  if (
    typeof body.guessIndex !== 'number' ||
    !Number.isInteger(body.guessIndex) ||
    body.guessIndex < 0 ||
    body.guessIndex > 2
  ) {
    return NextResponse.json({ error: 'Pick one of the options.' }, { status: 400 });
  }

  await store.setPickQuizGuess(pick.id, body.guessIndex);
  const correct = body.guessIndex === letter.quiz.answerIndex;

  return NextResponse.json({
    correct,
    guessIndex: body.guessIndex,
    answerIndex: letter.quiz.answerIndex,
    message: correct
      ? 'Spot on! You read every word carefully ✦'
      : `Haha close! Answer ${['A', 'B', 'C'][letter.quiz.answerIndex]} was the right one.`,
  });
}
