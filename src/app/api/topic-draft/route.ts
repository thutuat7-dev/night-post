import { NextResponse } from 'next/server';
import { getStore } from '@/lib/db';
import { requireRoomAuth } from '@/lib/serverHelpers';
import {
  TOPIC_DRAFT_PICK_COUNT,
  buildDraftedSchedule,
  getDraftPoolForClient,
  isValidPoolTopicId,
} from '@/lib/topics';

/**
 * GET /api/topic-draft
 * Returns the 28-topic teaser pool (id, teaser, format, level — NEVER tags or full tasks)
 * and the current room's draft status.
 * Once `room.topic_schedule` is built, returns `{ status: 'complete' }` and never shows the draft again.
 */
export async function GET(req: Request) {
  const auth = await requireRoomAuth(req);
  if (!auth.ok) return auth.response;
  const { room, me, partner } = auth.ctx;

  const hasSchedule = Array.isArray(room.topic_schedule) && room.topic_schedule.length === 12;
  if (hasSchedule) {
    return NextResponse.json({
      status: 'complete',
      requiredCount: TOPIC_DRAFT_PICK_COUNT,
      myPicks: me.topic_picks ?? null,
      partnerJoined: Boolean(partner),
      partnerName: partner?.display_name ?? null,
      partnerPicked: Boolean(partner?.topic_picks?.length),
    });
  }

  const myPicked = Array.isArray(me.topic_picks) && me.topic_picks.length > 0;
  const partnerPicked = Boolean(partner && Array.isArray(partner.topic_picks) && partner.topic_picks.length > 0);

  return NextResponse.json({
    status: myPicked ? 'waiting_partner' : 'drafting',
    requiredCount: TOPIC_DRAFT_PICK_COUNT,
    pool: getDraftPoolForClient(),
    myPicks: myPicked ? me.topic_picks : null,
    partnerJoined: Boolean(partner),
    partnerName: partner?.display_name ?? null,
    partnerPicked,
  });
}

/**
 * POST /api/topic-draft
 * Submits the caller's 8 preferred topic IDs from the 28-topic pool.
 * As soon as BOTH members have submitted, automatically builds and saves the 12-day
 * schedule for Days 2–13 into `rooms.topic_schedule`.
 */
export async function POST(req: Request) {
  const auth = await requireRoomAuth(req);
  if (!auth.ok) return auth.response;
  const { room, me, partner, now } = auth.ctx;

  if (Array.isArray(room.topic_schedule) && room.topic_schedule.length === 12) {
    return NextResponse.json({ error: 'Topic draft is already complete.' }, { status: 409 });
  }

  if (Array.isArray(me.topic_picks) && me.topic_picks.length > 0) {
    return NextResponse.json({ error: 'You have already locked in your topic picks.' }, { status: 409 });
  }

  const body = (await req.json()) as { picks?: unknown };
  if (!Array.isArray(body.picks)) {
    return NextResponse.json(
      { error: `Please select ${TOPIC_DRAFT_PICK_COUNT} topics.` },
      { status: 400 }
    );
  }

  const uniquePicks = Array.from(
    new Set(body.picks.filter((x): x is string => typeof x === 'string' && isValidPoolTopicId(x)))
  );

  if (uniquePicks.length !== TOPIC_DRAFT_PICK_COUNT) {
    return NextResponse.json(
      { error: `Please pick exactly ${TOPIC_DRAFT_PICK_COUNT} distinct topics.` },
      { status: 400 }
    );
  }

  const store = getStore();
  await store.setMemberTopicPicks(me.id, uniquePicks, now.toISOString());

  // Re-fetch members so concurrent submissions from both partners never miss each other
  const freshMembers = await store.listMembersByRoom(room.id);
  const freshPartner = freshMembers.find((m) => m.id !== me.id) || partner;

  if (freshPartner && Array.isArray(freshPartner.topic_picks) && freshPartner.topic_picks.length > 0) {
    const schedule = buildDraftedSchedule(room.id, uniquePicks, freshPartner.topic_picks);
    await store.setRoomTopicSchedule(room.id, schedule);
    return NextResponse.json({
      status: 'complete',
      scheduleReady: true,
    });
  }

  return NextResponse.json({
    status: 'waiting_partner',
    scheduleReady: false,
  });
}
