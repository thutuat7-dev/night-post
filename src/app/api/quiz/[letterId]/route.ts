import { NextResponse } from 'next/server';
import { getStore } from '@/lib/db';
import { buildShuffledQuizOrder } from '@/lib/rules';
import { requireRoomAuth } from '@/lib/serverHelpers';
import { isUnlockPhase } from '@/lib/time';

export async function POST(
  req: Request,
  context: { params: Promise<{ letterId: string }> }
) {
  const auth = await requireRoomAuth(req);
  if (!auth.ok) return auth.response;
  const { room, me, now } = auth.ctx;

  if (!isUnlockPhase(now, room.unlock_at)) {
    return NextResponse.json({ error: 'Reading checks open on Dec 25.' }, { status: 403 });
  }

  const { letterId } = await context.params;
  const store = getStore();
  const letter = await store.getLetterById(letterId);

  if (!letter || letter.room_id !== room.id || letter.author_id === me.id) {
    return NextResponse.json({ error: 'Letter not found.' }, { status: 404 });
  }

  const pick = await store.getPickByReaderLetter(me.id, letter.id);
  if (!pick || !pick.solved_at) {
    return NextResponse.json(
      { error: 'Open this letter first before answering the reading check.' },
      { status: 403 }
    );
  }

  if (
    !letter.quiz_question ||
    !Array.isArray(letter.quiz_options) ||
    letter.quiz_options.length !== 4 ||
    letter.quiz_correct === null ||
    letter.quiz_correct === undefined
  ) {
    return NextResponse.json({ error: 'This letter has no reading check.' }, { status: 400 });
  }

  // Strictly one attempt
  if (pick.quiz_answered_at !== null && pick.quiz_answered_at !== undefined) {
    return NextResponse.json({ error: 'Already answered' }, { status: 403 });
  }

  const body = (await req.json()) as { choice?: number };
  const displayChoice = body.choice;
  if (
    typeof displayChoice !== 'number' ||
    !Number.isInteger(displayChoice) ||
    displayChoice < 0 ||
    displayChoice > 3
  ) {
    return NextResponse.json({ error: 'Invalid option choice (0–3).' }, { status: 400 });
  }

  const order = buildShuffledQuizOrder(letter.id, me.id);
  const realChoice = order[displayChoice];
  const correct = realChoice === letter.quiz_correct;
  const correctDisplayIndex = order.indexOf(letter.quiz_correct);

  await store.setPickQuizAnswer(pick.id, realChoice, correct, now.getTime());

  const evidence =
    letter.quiz_evidence_start !== null &&
    letter.quiz_evidence_start !== undefined &&
    letter.quiz_evidence_end !== null &&
    letter.quiz_evidence_end !== undefined
      ? { start: letter.quiz_evidence_start, end: letter.quiz_evidence_end }
      : null;

  return NextResponse.json({
    correct,
    correctDisplayIndex,
    evidence,
  });
}
