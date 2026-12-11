import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { MAX_CORRECTIONS, MIN_REPORT_COMMENT_WORDS } from '@/lib/config';
import { getStore } from '@/lib/db';
import {
  VALID_STICKERS,
  calculateOverallBand,
  countWords,
  isValidBand,
} from '@/lib/rules';
import { requireRoomAuth } from '@/lib/serverHelpers';
import { isUnlockPhase } from '@/lib/time';
import type { CorrectionItem, ReactionStickerId } from '@/lib/types';

export async function POST(
  req: Request,
  context: { params: Promise<{ letterId: string }> }
) {
  const auth = await requireRoomAuth(req);
  if (!auth.ok) return auth.response;
  const { room, me, now } = auth.ctx;

  if (!isUnlockPhase(now, room.unlock_at)) {
    return NextResponse.json({ error: 'Reports open on Dec 25.' }, { status: 403 });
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
      { error: 'You must open this letter before writing an Examiner’s Report.' },
      { status: 403 }
    );
  }

  // Days 2–14 with a reading check: must answer reading check before submitting report
  if (
    letter.day_index >= 2 &&
    letter.quiz_question &&
    (pick.quiz_answered_at === null || pick.quiz_answered_at === undefined)
  ) {
    return NextResponse.json(
      { error: 'Answer the reading check first' },
      { status: 403 }
    );
  }

  const existingReport = await store.getReportByLetter(letter.id);
  if (existingReport) {
    return NextResponse.json(
      { error: 'An Examiner’s Report has already been sent for this letter.' },
      { status: 409 }
    );
  }

  const body = (await req.json()) as {
    ta?: number;
    cc?: number;
    lr?: number;
    gra?: number;
    favouriteStart?: number;
    favouriteEnd?: number;
    corrections?: Array<{
      start?: number;
      end?: number;
      original?: string;
      suggestion?: string;
      note?: string;
    }>;
    comment?: string;
    sticker?: string | null;
  };

  if (
    !isValidBand(body.ta) ||
    !isValidBand(body.cc) ||
    !isValidBand(body.lr) ||
    !isValidBand(body.gra)
  ) {
    return NextResponse.json(
      { error: 'All four IELTS bands must be between 1.0 and 9.0 in 0.5 steps.' },
      { status: 400 }
    );
  }

  const favStart = Number(body.favouriteStart);
  const favEnd = Number(body.favouriteEnd);
  if (
    !Number.isInteger(favStart) ||
    !Number.isInteger(favEnd) ||
    favStart < 0 ||
    favEnd <= favStart ||
    favEnd > letter.body.length
  ) {
    return NextResponse.json(
      { error: 'Please highlight your favourite line in the letter.' },
      { status: 400 }
    );
  }

  const comment = typeof body.comment === 'string' ? body.comment.trim() : '';
  const commentWordCount = countWords(comment);
  if (commentWordCount < MIN_REPORT_COMMENT_WORDS) {
    return NextResponse.json(
      {
        error: `Your comment needs at least ${MIN_REPORT_COMMENT_WORDS} words (currently ${commentWordCount}).`,
        commentWordCount,
      },
      { status: 400 }
    );
  }

  const rawCorrections = Array.isArray(body.corrections) ? body.corrections : [];
  if (rawCorrections.length > MAX_CORRECTIONS) {
    return NextResponse.json(
      { error: `You can add at most ${MAX_CORRECTIONS} corrections.` },
      { status: 400 }
    );
  }

  const corrections: CorrectionItem[] = [];
  for (const item of rawCorrections) {
    const start = Number(item.start);
    const end = Number(item.end);
    const suggestion = typeof item.suggestion === 'string' ? item.suggestion.trim().slice(0, 120) : '';
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 0 ||
      end <= start ||
      end > letter.body.length ||
      !suggestion
    ) {
      return NextResponse.json({ error: 'Invalid correction range or suggestion.' }, { status: 400 });
    }
    corrections.push({
      id: crypto.randomUUID(),
      start,
      end,
      original: letter.body.slice(start, end),
      suggestion,
      note: typeof item.note === 'string' && item.note.trim() ? item.note.trim().slice(0, 160) : undefined,
    });
  }

  let sticker: ReactionStickerId | null = null;
  if (body.sticker) {
    if (!VALID_STICKERS.includes(body.sticker as ReactionStickerId)) {
      return NextResponse.json({ error: 'Unknown sticker.' }, { status: 400 });
    }
    sticker = body.sticker as ReactionStickerId;
  }

  const overall = calculateOverallBand(body.ta, body.cc, body.lr, body.gra);

  const report = await store.createReport({
    letter_id: letter.id,
    reader_id: me.id,
    ta: body.ta,
    cc: body.cc,
    lr: body.lr,
    gra: body.gra,
    overall,
    favourite_start: favStart,
    favourite_end: favEnd,
    corrections,
    comment,
    sticker,
    created_at: now.toISOString(),
  });

  return NextResponse.json({ report }, { status: 201 });
}
