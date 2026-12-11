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
    return NextResponse.json({ error: 'Replies open once letters unlock.' }, { status: 403 });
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
      { error: 'Open this letter first before sending a reply.' },
      { status: 403 }
    );
  }

  // Days 2–14 with a reading check: must answer reading check before submitting reply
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
      { error: 'A reply has already been sent for this letter.' },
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

  // Written reply is the only required field
  const comment = typeof body.comment === 'string' ? body.comment.trim() : '';
  const commentWordCount = countWords(comment);
  if (commentWordCount < MIN_REPORT_COMMENT_WORDS) {
    return NextResponse.json(
      {
        error: `Please write at least ${MIN_REPORT_COMMENT_WORDS} words in your reply (currently ${commentWordCount}).`,
        commentWordCount,
      },
      { status: 400 }
    );
  }

  // Bands are optional (default to 8.0 in storage for backward DB schema compatibility)
  const ta = body.ta !== undefined ? body.ta : 8.0;
  const cc = body.cc !== undefined ? body.cc : 8.0;
  const lr = body.lr !== undefined ? body.lr : 8.0;
  const gra = body.gra !== undefined ? body.gra : 8.0;
  if (!isValidBand(ta) || !isValidBand(cc) || !isValidBand(lr) || !isValidBand(gra)) {
    return NextResponse.json(
      { error: 'Optional band scores must be between 1.0 and 9.0 in 0.5 steps.' },
      { status: 400 }
    );
  }

  // Favourite highlight range is optional (defaults to 0, 0)
  let favStart = 0;
  let favEnd = 0;
  if (body.favouriteStart !== undefined && body.favouriteEnd !== undefined) {
    const s = Number(body.favouriteStart);
    const e = Number(body.favouriteEnd);
    if (Number.isInteger(s) && Number.isInteger(e) && s >= 0 && e > s && e <= letter.body.length) {
      favStart = s;
      favEnd = e;
    }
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

  const overall = calculateOverallBand(ta, cc, lr, gra);

  const report = await store.createReport({
    letter_id: letter.id,
    reader_id: me.id,
    ta,
    cc,
    lr,
    gra,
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
