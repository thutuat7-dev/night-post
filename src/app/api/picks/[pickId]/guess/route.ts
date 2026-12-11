import { NextResponse } from 'next/server';
import { getStore } from '@/lib/db';
import { checkGuessRateLimit } from '@/lib/rateLimit';
import { verifySecretWord } from '@/lib/cryptoHelpers';
import { buildHintPattern } from '@/lib/rules';
import { requireRoomAuth } from '@/lib/serverHelpers';
import { isUnlockPhase } from '@/lib/time';

export async function POST(
  req: Request,
  context: { params: Promise<{ pickId: string }> }
) {
  const auth = await requireRoomAuth(req);
  if (!auth.ok) return auth.response;
  const { room, me, now } = auth.ctx;

  if (!isUnlockPhase(now, room.unlock_at)) {
    return NextResponse.json({ error: 'Letters are still sealed until Dec 25.' }, { status: 403 });
  }

  const { pickId } = await context.params;
  const store = getStore();
  const pick = await store.getPickById(pickId);

  if (!pick || pick.room_id !== room.id || pick.reader_id !== me.id) {
    return NextResponse.json({ error: 'Pick not found.' }, { status: 404 });
  }

  // Ensure this is the caller's current active unsolved pick
  if (pick.solved_at) {
    return NextResponse.json({ error: 'This letter is already opened.' }, { status: 409 });
  }

  // Rate limit: 10 guesses / minute per reader
  const limit = checkGuessRateLimit(`guess:${me.id}`);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many guesses! Take a breath and try again in a moment.' },
      {
        status: 429,
        headers: { 'Retry-After': String(limit.retryAfterSeconds) },
      }
    );
  }

  const body = (await req.json()) as { guess?: string };
  const guess = typeof body.guess === 'string' ? body.guess.trim() : '';
  if (!guess) {
    return NextResponse.json({ error: 'Please type a word to guess.' }, { status: 400 });
  }

  const letter = await store.getLetterById(pick.letter_id);
  if (!letter || !letter.secret_hash) {
    return NextResponse.json({ error: 'Letter not found.' }, { status: 404 });
  }

  const isMatch = verifySecretWord(guess, letter.secret_hash);

  if (isMatch) {
    await store.incrementPickAttempts(pick.id);
    const solved = await store.markPickSolved(pick.id, now.toISOString());
    return NextResponse.json({
      correct: true,
      attempts: solved.attempts,
      solvedAt: solved.solved_at,
      secretPlain: letter.secret_plain,
    });
  }

  const updated = await store.incrementPickAttempts(pick.id);
  const attempts = updated.attempts;

  return NextResponse.json({
    correct: false,
    attempts,
    secretLen: attempts >= 3 ? letter.secret_len : null,
    hintPattern:
      attempts >= 3 && letter.secret_plain
        ? buildHintPattern(letter.secret_plain, attempts >= 5)
        : null,
    hintFirst: attempts >= 5 ? letter.hint_first : null,
  });
}
