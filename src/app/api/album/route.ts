import { NextResponse } from 'next/server';
import { getStore } from '@/lib/db';
import { getJourneyPreset, getRoomTotalDays } from '@/lib/journeyPresets';
import { buildClientReadingQuiz } from '@/lib/rules';
import { requireRoomAuth } from '@/lib/serverHelpers';
import { getSignedStampUrl } from '@/lib/storage';
import { isUnlockPhase } from '@/lib/time';
import { getOpenPromptForDay } from '@/lib/topics';

export async function GET(req: Request) {
  const auth = await requireRoomAuth(req);
  if (!auth.ok) return auth.response;
  const { room, me, partner, members, now } = auth.ctx;

  const store = getStore();
  const [letters, picks, reports, duo] = await Promise.all([
    store.listLettersByRoom(room.id),
    store.listPicksByRoom(room.id),
    store.listReportsByRoom(room.id),
    store.getPhotoboothDuoByRoom(room.id),
  ]);
  const duoFinalStripUrl =
    duo?.status === 'complete' && duo.final_strip_path
      ? await getSignedStampUrl(duo.final_strip_path, room.id)
      : null;

  const totalDays = getRoomTotalDays(room.start_at, room.unlock_at);
  const duoDay = getJourneyPreset(totalDays).duoPhotoDay;

  const sealedLetters = letters
    .filter((l) => l.status === 'sealed' && !(l.day_index === duoDay && l.word_count === 0))
    .sort((a, b) => a.day_index - b.day_index);

  const memberMap = new Map(members.map((m) => [m.id, m]));
  const pickByLetter = new Map(picks.map((p) => [p.letter_id, p]));
  const reportByLetter = new Map(reports.map((r) => [r.letter_id, r]));
  const unlocked = isUnlockPhase(now, room.unlock_at);

  // Build album entries — strictly obeying visibility rules!
  const entries = await Promise.all(
    sealedLetters.map(async (letter) => {
      const pick = pickByLetter.get(letter.id) || null;
      const report = reportByLetter.get(letter.id) || null;
      const author = memberMap.get(letter.author_id);
      const recipient = members.find((m) => m.id !== letter.author_id) || null;

      const isMine = letter.author_id === me.id;
      const canRead =
        (isMine && Boolean(pick && pick.solved_at)) ||
        (!isMine && unlocked && Boolean(pick && pick.reader_id === me.id && pick.solved_at));

      // Only include entries the user can read OR their own sealed letters (metadata only when unread)
      if (!isMine && !canRead) {
        return null;
      }

      const [stampUrl, thumbUrl] = await Promise.all([
        getSignedStampUrl(letter.stamp_path, room.id),
        getSignedStampUrl(letter.thumb_path || letter.stamp_path, room.id),
      ]);

      const prompt = canRead
        ? getOpenPromptForDay(
            letter.day_index,
            now,
            recipient?.display_name,
            room.start_at,
            room.id,
            room.topic_schedule,
            totalDays
          )
        : null;

      const readerMember = pick ? memberMap.get(pick.reader_id) || recipient : recipient;
      const quiz = canRead
        ? buildClientReadingQuiz(letter, pick, me.id, readerMember?.display_name)
        : null;

      return {
        letterId: letter.id,
        dayIndex: letter.day_index,
        isMine,
        authorName: author?.display_name || 'Penfriend',
        stringColor: author?.string_color || 'brick_red',
        sealedAt: letter.sealed_at,
        solvedAt: pick?.solved_at || null,
        wordCount: letter.word_count,
        stampUrl,
        thumbUrl,
        canRead,
        prompt,
        greeting: canRead ? letter.greeting : null,
        body: canRead ? letter.body : null,
        secretPlain: canRead ? letter.secret_plain : null,
        quiz,
        report: canRead ? report : null,
      };
    })
  );

  const visibleEntries = entries.filter((e): e is NonNullable<typeof e> => e !== null);

  // Stats:
  // 1) Total words written by me (and room total)
  const myTotalWords = sealedLetters
    .filter((l) => l.author_id === me.id)
    .reduce((acc, l) => acc + l.word_count, 0);
  const partnerTotalWords = partner
    ? sealedLetters
        .filter((l) => l.author_id === partner.id)
        .reduce((acc, l) => acc + l.word_count, 0)
    : 0;

  // 2) Reports received by me (ordered by day) for IELTS band progression chart
  const myReceivedReports = sealedLetters
    .filter((l) => l.author_id === me.id)
    .map((l) => {
      const rep = reportByLetter.get(l.id);
      if (!rep) return null;
      return {
        dayIndex: l.day_index,
        ta: rep.ta,
        cc: rep.cc,
        lr: rep.lr,
        gra: rep.gra,
        overall: rep.overall,
        createdAt: rep.created_at,
      };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null)
    .sort((a, b) => a.dayIndex - b.dayIndex);

  const avgBands =
    myReceivedReports.length > 0
      ? {
          ta: Number(
            (myReceivedReports.reduce((s, r) => s + r.ta, 0) / myReceivedReports.length).toFixed(1)
          ),
          cc: Number(
            (myReceivedReports.reduce((s, r) => s + r.cc, 0) / myReceivedReports.length).toFixed(1)
          ),
          lr: Number(
            (myReceivedReports.reduce((s, r) => s + r.lr, 0) / myReceivedReports.length).toFixed(1)
          ),
          gra: Number(
            (myReceivedReports.reduce((s, r) => s + r.gra, 0) / myReceivedReports.length).toFixed(1)
          ),
          overall: Number(
            (
              myReceivedReports.reduce((s, r) => s + r.overall, 0) / myReceivedReports.length
            ).toFixed(1)
          ),
        }
      : null;

  // 3) Collected favourite lines from readable letters with reports
  const favouriteLines = visibleEntries
    .filter((e) => e.canRead && e.body && e.report)
    .map((e) => {
      const rep = e.report!;
      const line = e.body!.slice(rep.favourite_start, rep.favourite_end).trim();
      return {
        letterId: e.letterId,
        dayIndex: e.dayIndex,
        authorName: e.authorName,
        isMine: e.isMine,
        line,
      };
    })
    .filter((f) => f.line.length > 0);

  // 4) Reading check stats per member
  const letterById = new Map(sealedLetters.map((l) => [l.id, l]));
  const buildReadingCheckStats = (memberId: string | null) => {
    if (!memberId) return { correct: 0, total: 0, byDay: [] as Array<{ dayIndex: number; correct: boolean }> };
    const byDay = picks
      .filter(
        (p) =>
          p.reader_id === memberId &&
          p.quiz_answered_at !== null &&
          p.quiz_answered_at !== undefined
      )
      .map((p) => {
        const l = letterById.get(p.letter_id);
        return l ? { dayIndex: l.day_index, correct: Boolean(p.quiz_correct) } : null;
      })
      .filter((x): x is { dayIndex: number; correct: boolean } => x !== null)
      .sort((a, b) => a.dayIndex - b.dayIndex);
    const correct = byDay.filter((d) => d.correct).length;
    return { correct, total: byDay.length, byDay };
  };

  const myReadingCheck = buildReadingCheckStats(me.id);
  const partnerReadingCheck = buildReadingCheckStats(partner?.id ?? null);

  // 5) Chronological Sent History / Dispatch Log (status & timestamp ONLY — never exposes content for sealed letters)
  const dispatchLog = sealedLetters
    .map((letter) => {
      const pick = pickByLetter.get(letter.id) || null;
      const author = memberMap.get(letter.author_id);
      const isMine = letter.author_id === me.id;
      const canRead =
        (isMine && Boolean(pick && pick.solved_at)) ||
        (!isMine && unlocked && Boolean(pick && pick.reader_id === me.id && pick.solved_at));
      return {
        letterId: letter.id,
        dayIndex: letter.day_index,
        isMine,
        authorName: author?.display_name || 'Penfriend',
        stringColor: author?.string_color || 'brick_red',
        sealedAt: letter.sealed_at || letter.updated_at,
        solvedAt: pick?.solved_at || null,
        canRead,
      };
    })
    .sort((a, b) => new Date(b.sealedAt).getTime() - new Date(a.sealedAt).getTime());

  // Finale check: when ALL sealed letters on both sides have been opened (and there is at least 1 letter per side, or all sealed > 0)
  const allCompleted =
    unlocked &&
    sealedLetters.length > 0 &&
    sealedLetters.every((l) => Boolean(pickByLetter.get(l.id)?.solved_at));

  return NextResponse.json({
    me: { id: me.id, displayName: me.display_name, stringColor: me.string_color },
    partner: partner
      ? { id: partner.id, displayName: partner.display_name, stringColor: partner.string_color }
      : null,
    entries: visibleEntries,
    dispatchLog,
    duoPhotoStrip: duoFinalStripUrl
      ? {
          stripUrl: duoFinalStripUrl,
          completedAt: duo?.completed_at || null,
        }
      : null,
    stats: {
      myTotalWords,
      partnerTotalWords,
      mySealedCount: sealedLetters.filter((l) => l.author_id === me.id).length,
      partnerSealedCount: partner
        ? sealedLetters.filter((l) => l.author_id === partner.id).length
        : 0,
      avgBands,
      bandTimeline: myReceivedReports,
      favouriteLines,
      myReadingCheck,
      partnerReadingCheck,
    },
    allCompleted,
  });
}
