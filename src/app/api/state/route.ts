import { NextResponse } from 'next/server';
import { isDevTimeAllowed } from '@/lib/config';
import { getStore } from '@/lib/db';
import { getJourneyPreset, getRoomTotalDays } from '@/lib/journeyPresets';
import { buildHintPattern } from '@/lib/rules';
import { requireRoomAuth } from '@/lib/serverHelpers';
import { getSignedStampUrl } from '@/lib/storage';
import {
  formatDisplayDate,
  formatShortDate,
  getCalendarDateVN,
  getDaysUntilChristmas,
  getDevSimulatedTime,
  getOpenDayCount,
  getPhase,
  getSecondsUntilMidnightVN,
  getTodayDayIndex,
  isDayOpen,
  isUnlockPhase,
} from '@/lib/time';
import { getDayDateLabel } from '@/lib/topics';
import { getSpotIndexForLetter } from '@/lib/treeSpots';
import type {
  ActivePickSummary,
  DaySummary,
  RoomStateResponse,
  TreeOrnament,
} from '@/lib/types';

export async function GET(req: Request) {
  const auth = await requireRoomAuth(req);
  if (!auth.ok) return auth.response;
  const { room, me, partner, members, now } = auth.ctx;

  const store = getStore();
  const [letters, picks, reports] = await Promise.all([
    store.listLettersByRoom(room.id),
    store.listPicksByRoom(room.id),
    store.listReportsByRoom(room.id),
  ]);

  const memberMap = new Map(members.map((m) => [m.id, m]));
  const pickByLetter = new Map(picks.map((p) => [p.letter_id, p]));
  const reportByLetter = new Map(reports.map((r) => [r.letter_id, r]));

  const totalDays = getRoomTotalDays(room.start_at, room.unlock_at);
  const preset = getJourneyPreset(totalDays);
  const duoDay = preset.duoPhotoDay;

  const phase = getPhase(now, room.start_at, room.unlock_at);
  const openDayCount = getOpenDayCount(now, room.start_at, totalDays);
  const todayDayIndex = getTodayDayIndex(now, room.start_at, room.unlock_at, totalDays);
  const unlocked = isUnlockPhase(now, room.unlock_at);
  const todayDateVN = getCalendarDateVN(now);

  // Build signed URLs for sealed letters (never expose bodies or secrets here)
  const sealedLetters = letters.filter((l) => l.status === 'sealed');
  const urlCache = new Map<string, { thumb: string | null; stamp: string | null }>();
  await Promise.all(
    sealedLetters.map(async (l) => {
      const [thumb, stamp] = await Promise.all([
        getSignedStampUrl(l.thumb_path || l.stamp_path, room.id),
        getSignedStampUrl(l.stamp_path, room.id),
      ]);
      urlCache.set(l.id, { thumb, stamp });
    })
  );

  // Build dynamic day summaries (1..totalDays, matching the room's chosen Christmas countdown preset!)
  const days: DaySummary[] = [];
  for (let d = 1; d <= totalDays; d++) {
    const myLetter = letters.find((l) => l.author_id === me.id && l.day_index === d) || null;
    const partnerLetter = partner
      ? letters.find((l) => l.author_id === partner.id && l.day_index === d && l.status === 'sealed') ||
        null
      : null;

    const myPick = myLetter ? pickByLetter.get(myLetter.id) || null : null;
    const myReport = myLetter ? reportByLetter.get(myLetter.id) || null : null;

    const partnerPick = partnerLetter ? pickByLetter.get(partnerLetter.id) || null : null;
    const partnerReport = partnerLetter ? reportByLetter.get(partnerLetter.id) || null : null;

    days.push({
      dayIndex: d,
      dateLabel: getDayDateLabel(d, room.start_at),
      isOpen: isDayOpen(d, now, room.start_at, totalDays),
      isToday: todayDayIndex === d,
      myStatus: !myLetter ? 'none' : myLetter.status,
      partnerStatus: partnerLetter ? 'sealed' : 'none',
      myLetterId: myLetter?.id || null,
      partnerLetterId: partnerLetter?.id || null,
      myThumbUrl: myLetter?.status === 'sealed' ? urlCache.get(myLetter.id)?.thumb || null : null,
      partnerThumbUrl: partnerLetter ? urlCache.get(partnerLetter.id)?.thumb || null : null,
      myLetterSolvedByPartner: Boolean(myPick?.solved_at),
      myLetterHasReport: Boolean(myReport),
      myLetterNeedsThanks: Boolean(myReport && !myReport.thanks_text),
      partnerPickedByMe: Boolean(partnerPick && partnerPick.reader_id === me.id),
      partnerSolvedByMe: Boolean(partnerPick && partnerPick.reader_id === me.id && partnerPick.solved_at),
      partnerReportedByMe: Boolean(partnerReport && partnerReport.reader_id === me.id),
    });
  }

  // Build shared tree ornaments (all sealed letters, max 28)
  const ornaments: TreeOrnament[] = sealedLetters
    .map((l) => {
      const author = memberMap.get(l.author_id);
      if (!author) return null;
      const pick = pickByLetter.get(l.id) || null;
      const report = reportByLetter.get(l.id) || null;
      const solved = Boolean(pick?.solved_at);
      const urls = urlCache.get(l.id);

      const isDuoStrip = l.day_index === duoDay && l.word_count === 0;
      let statusLabel = isDuoStrip ? 'Together Photo Strip ♥' : 'Sealed until Christmas';
      let openedDateLabel: string | null = null;
      if (!isDuoStrip && unlocked) {
        if (solved && pick?.solved_at) {
          openedDateLabel = formatShortDate(new Date(pick.solved_at));
          statusLabel = report
            ? `Opened on ${openedDateLabel} · Replied`
            : `Opened on ${openedDateLabel}`;
        } else {
          statusLabel = 'Waiting to be opened';
        }
      }

      const canRead =
        isDuoStrip ||
        (l.author_id !== me.id && unlocked && Boolean(pick && pick.reader_id === me.id && pick.solved_at)) ||
        (l.author_id === me.id && Boolean(pick && pick.solved_at));

      const spotIndex = getSpotIndexForLetter(l.day_index, author.string_color);
      // Deterministic evenly-distributed fallback 3D position on the cone if not yet custom-placed
      const defaultF = 0.14 + ((spotIndex % 14) / 14) * 0.72;
      const defaultAngle = (spotIndex * 2.39996) % (Math.PI * 2);
      const isCustomPlaced = typeof l.tree_f === 'number' && typeof l.tree_angle === 'number';

      return {
        spotIndex,
        letterId: l.id,
        dayIndex: l.day_index,
        authorId: l.author_id,
        authorName: author.display_name,
        stringColor: author.string_color,
        thumbUrl: urls?.thumb || null,
        stampUrl: urls?.stamp || null,
        sealedAt: l.sealed_at || l.updated_at,
        statusLabel,
        openedDateLabel,
        overallBand: report ? report.overall : null,
        isSolved: solved,
        canRead,
        treeF: isCustomPlaced ? l.tree_f! : defaultF,
        treeAngle: isCustomPlaced ? l.tree_angle! : defaultAngle,
        isCustomPlaced,
      } satisfies TreeOrnament;
    })
    .filter((o): o is TreeOrnament => o !== null)
    .sort((a, b) => a.spotIndex - b.spotIndex);

  // Phase 2 mailbox status for `me`
  const myPicks = picks
    .filter((p) => p.reader_id === me.id)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));

  const todaysPick = myPicks.find((p) => p.pick_date === todayDateVN) || null;
  const uncompletedPick = myPicks.find((p) => !reportByLetter.has(p.letter_id)) || null;
  const focusPick = todaysPick || uncompletedPick;

  let activePick: ActivePickSummary | null = null;
  if (unlocked && focusPick) {
    const pickedLetter = sealedLetters.find((l) => l.id === focusPick.letter_id) || null;
    if (pickedLetter) {
      const author = memberMap.get(pickedLetter.author_id);
      const solved = Boolean(focusPick.solved_at);
      const hasReport = reportByLetter.has(pickedLetter.id);
      const attempts = focusPick.attempts;
      activePick = {
        pickId: focusPick.id,
        letterId: pickedLetter.id,
        dayIndex: pickedLetter.day_index,
        pickDate: focusPick.pick_date,
        solved,
        solvedAt: focusPick.solved_at,
        attempts,
        hasReport,
        stampUrl: urlCache.get(pickedLetter.id)?.stamp || null,
        authorName: author?.display_name || 'Penfriend',
        secretLen: attempts >= 3 ? pickedLetter.secret_len : null,
        hintPattern:
          attempts >= 3 && pickedLetter.secret_plain
            ? buildHintPattern(pickedLetter.secret_plain, attempts >= 5)
            : null,
        hintFirst: attempts >= 5 ? pickedLetter.hint_first : null,
        secretPlain: solved ? pickedLetter.secret_plain : null,
      };
    }
  }

  const partnerSealedLetters = partner
    ? sealedLetters.filter(
        (l) => l.author_id === partner.id && !(l.day_index === duoDay && l.word_count === 0)
      )
    : [];
  const pickedIds = new Set(myPicks.map((p) => p.letter_id));
  const remainingUnpickedCount = partnerSealedLetters.filter((l) => !pickedIds.has(l.id)).length;

  let blockedByDayIndex: number | null = null;
  let blockedByLetterId: string | null = null;
  if (unlocked && !todaysPick && uncompletedPick) {
    const blockingLetter = sealedLetters.find((l) => l.id === uncompletedPick.letter_id);
    if (blockingLetter) {
      blockedByDayIndex = blockingLetter.day_index;
      blockedByLetterId = blockingLetter.id;
    }
  }

  const canPickToday =
    unlocked &&
    !todaysPick &&
    !uncompletedPick &&
    remainingUnpickedCount > 0;

  // New report badges for the author (reports received where author hasn't thanked yet)
  const newReportBadges = sealedLetters
    .filter((l) => l.author_id === me.id)
    .map((l) => {
      const rep = reportByLetter.get(l.id);
      if (!rep || rep.thanks_text) return null;
      return {
        dayIndex: l.day_index,
        letterId: l.id,
        reportId: rep.id,
        overall: rep.overall,
      };
    })
    .filter((b): b is NonNullable<typeof b> => b !== null);

  const hasSchedule =
    preset.middleCount === 0 ||
    (Array.isArray(room.topic_schedule) && room.topic_schedule.length === preset.middleCount);
  const hasLegacyMiddleLetters = sealedLetters.some((l) => l.day_index >= 2 && l.day_index < duoDay);
  const needsDraft = preset.middleCount > 0 && !hasSchedule && !hasLegacyMiddleLetters && phase !== 'opening';

  const payload: RoomStateResponse = {
    serverNowIso: now.toISOString(),
    displayDate: formatDisplayDate(now),
    phase,
    daysUntilChristmas: getDaysUntilChristmas(now, room.unlock_at),
    openDayCount,
    todayDayIndex,
    secondsUntilMidnight: getSecondsUntilMidnightVN(now),
    isDevMode: isDevTimeAllowed(),
    simulatedTimeIso: getDevSimulatedTime(),
    topicDraft: {
      needsDraft,
      myPicked: Boolean(me.topic_picks && me.topic_picks.length > 0),
      partnerPicked: Boolean(partner?.topic_picks && partner.topic_picks.length > 0),
      requiredCount: preset.draftPickCount,
    },
    room: {
      id: room.id,
      code: room.code,
      startAt: room.start_at,
      unlockAt: room.unlock_at,
      totalDays,
      duoPhotoDay: duoDay,
      soloPhotoDays: [...preset.soloPhotoDays],
    },
    me: {
      id: me.id,
      displayName: me.display_name,
      stringColor: me.string_color,
    },
    partner: partner
      ? {
          id: partner.id,
          displayName: partner.display_name,
          stringColor: partner.string_color,
        }
      : null,
    days,
    ornaments,
    totalSealedCount: sealedLetters.length,
    phase2: {
      canPickToday,
      activePick,
      blockedByDayIndex,
      blockedByLetterId,
      remainingUnpickedCount,
    },
    newReportBadges,
  };

  return NextResponse.json(payload);
}
