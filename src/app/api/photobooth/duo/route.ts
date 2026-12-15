import { NextResponse } from 'next/server';
import { getStore } from '@/lib/db';
import { getJourneyPreset, getRoomTotalDays } from '@/lib/journeyPresets';
import { requireRoomAuth } from '@/lib/serverHelpers';
import {
  decodePngDataUrl,
  getSignedStampUrl,
  savePhotoboothWebp,
} from '@/lib/storage';
import { isDayOpen } from '@/lib/time';
import type {
  PhotoboothFilterStyle,
  PhotoboothPaperStyle,
  PhotoboothStickerPlacement,
} from '@/lib/types';

const VALID_FILTERS = new Set<PhotoboothFilterStyle>(['bw', 'warm', 'vintage', 'color']);
const VALID_PAPERS = new Set<PhotoboothPaperStyle>(['cream', 'berry', 'pine', 'midnight']);

function sanitizeStickers(raw: unknown): PhotoboothStickerPlacement[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 24)
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const o = item as Record<string, unknown>;
      if (typeof o.stickerId !== 'string') return null;
      return {
        id: typeof o.id === 'string' ? o.id.slice(0, 48) : Math.random().toString(36).slice(2, 10),
        stickerId: o.stickerId.slice(0, 40),
        x: Math.max(0, Math.min(1, Number(o.x) || 0.5)),
        y: Math.max(0, Math.min(1, Number(o.y) || 0.5)),
        scale: Math.max(0.35, Math.min(2.4, Number(o.scale) || 1)),
        rotation: Math.max(-180, Math.min(180, Number(o.rotation) || 0)),
      };
    })
    .filter((x): x is PhotoboothStickerPlacement => x !== null);
}

/**
 * GET /api/photobooth/duo
 * Returns the room's Day 14 Split-Half Photo Booth state and signed WebP frame URLs.
 */
export async function GET(req: Request) {
  const auth = await requireRoomAuth(req);
  if (!auth.ok) return auth.response;
  const { room, me, members, now } = auth.ctx;

  const totalDays = getRoomTotalDays(room.start_at, room.unlock_at);
  const duoDay = getJourneyPreset(totalDays).duoPhotoDay;

  if (!isDayOpen(duoDay, now, room.start_at, totalDays)) {
    return NextResponse.json(
      { error: `The Together Photo Booth opens on Day ${duoDay}.` },
      { status: 403 }
    );
  }

  const store = getStore();
  const duo = await store.getPhotoboothDuoByRoom(room.id);

  if (!duo) {
    return NextResponse.json({
      status: 'not_started',
      isHost: false,
      hostName: null,
      guestName: null,
      filterStyle: 'bw',
      paperStyle: 'cream',
      hostFrameUrls: [],
      guestFrameUrls: [],
      stickers: [],
      finalStripUrl: null,
      hostCompletedAt: null,
      completedAt: null,
    });
  }

  const hostMember = members.find((m) => m.id === duo.host_id);
  const guestMember = duo.guest_id ? members.find((m) => m.id === duo.guest_id) : null;

  const [hostFrameUrls, guestFrameUrls, finalStripUrl] = await Promise.all([
    Promise.all((duo.host_frames || []).map((p) => getSignedStampUrl(p, room.id))),
    Promise.all((duo.guest_frames || []).map((p) => getSignedStampUrl(p, room.id))),
    getSignedStampUrl(duo.final_strip_path, room.id),
  ]);

  return NextResponse.json({
    status: duo.status,
    isHost: duo.host_id === me.id,
    canFinishAsGuest:
      duo.status === 'waiting_partner' &&
      (duo.host_id !== me.id || room.code.startsWith('DM')),
    hostName: hostMember?.display_name || 'Penfriend',
    guestName: guestMember?.display_name || null,
    filterStyle: duo.filter_style,
    paperStyle: duo.paper_style,
    hostFrameUrls: hostFrameUrls.filter((u): u is string => Boolean(u)),
    guestFrameUrls: guestFrameUrls.filter((u): u is string => Boolean(u)),
    stickers: duo.stickers || [],
    finalStripUrl,
    hostCompletedAt: duo.host_completed_at,
    completedAt: duo.completed_at,
  });
}

/**
 * POST /api/photobooth/duo
 * - action: 'host'  -> Person 1 uploads 4 left-half poses (can retake until partner finishes)
 * - action: 'guest' -> Person 2 uploads 4 right-half poses + composited final strip
 */
export async function POST(req: Request) {
  const auth = await requireRoomAuth(req);
  if (!auth.ok) return auth.response;
  const { room, me, now } = auth.ctx;

  const totalDays = getRoomTotalDays(room.start_at, room.unlock_at);
  const duoDay = getJourneyPreset(totalDays).duoPhotoDay;

  if (!isDayOpen(duoDay, now, room.start_at, totalDays)) {
    return NextResponse.json(
      { error: `The Together Photo Booth opens on Day ${duoDay}.` },
      { status: 403 }
    );
  }

  const body = (await req.json()) as {
    action?: 'host' | 'guest';
    frames?: string[];
    finalStripDataUrl?: string;
    filterStyle?: PhotoboothFilterStyle;
    paperStyle?: PhotoboothPaperStyle;
    stickers?: unknown;
  };

  if (body.action !== 'host' && body.action !== 'guest') {
    return NextResponse.json({ error: 'Invalid photo booth action.' }, { status: 400 });
  }

  if (!Array.isArray(body.frames) || body.frames.length !== 4) {
    return NextResponse.json({ error: 'Please capture all 4 poses first.' }, { status: 400 });
  }

  const decodedFrames: Buffer[] = [];
  for (let i = 0; i < 4; i++) {
    const buf = typeof body.frames[i] === 'string' ? decodePngDataUrl(body.frames[i]) : null;
    if (!buf) {
      return NextResponse.json({ error: `Pose #${i + 1} image is invalid.` }, { status: 400 });
    }
    decodedFrames.push(buf);
  }

  const store = getStore();
  const existing = await store.getPhotoboothDuoByRoom(room.id);

  if (existing?.status === 'complete') {
    return NextResponse.json(
      { error: 'Your Day 14 Together Photo Strip is already printed!' },
      { status: 409 }
    );
  }

  const filterStyle: PhotoboothFilterStyle = VALID_FILTERS.has(body.filterStyle as PhotoboothFilterStyle)
    ? (body.filterStyle as PhotoboothFilterStyle)
    : existing?.filter_style || 'bw';
  const paperStyle: PhotoboothPaperStyle = VALID_PAPERS.has(body.paperStyle as PhotoboothPaperStyle)
    ? (body.paperStyle as PhotoboothPaperStyle)
    : existing?.paper_style || 'cream';
  const stickers = sanitizeStickers(body.stickers);

  if (body.action === 'host') {
    if (existing && existing.host_id !== me.id) {
      return NextResponse.json(
        { error: 'Your penfriend already took the first half — finish the right half to complete the strip!' },
        { status: 409 }
      );
    }

    const hostPaths = await Promise.all(
      decodedFrames.map((buf, i) =>
        savePhotoboothWebp(room.id, `duo-host-${i}`, buf, 720, 720, 82)
      )
    );

    await store.upsertPhotoboothDuo({
      room_id: room.id,
      host_id: me.id,
      guest_id: null,
      filter_style: filterStyle,
      paper_style: paperStyle,
      host_frames: hostPaths,
      guest_frames: null,
      stickers,
      final_strip_path: null,
      final_thumb_path: null,
      status: 'waiting_partner',
      host_completed_at: now.toISOString(),
      completed_at: null,
    });

    return NextResponse.json({ ok: true, status: 'waiting_partner' }, { status: 201 });
  }

  // Guest action: completes the right half & prints the combined strip
  if (!existing || existing.host_frames.length !== 4) {
    return NextResponse.json(
      { error: 'The first half has not been taken yet.' },
      { status: 400 }
    );
  }

  if (existing.host_id === me.id && !room.code.startsWith('DM')) {
    return NextResponse.json(
      { error: 'Waiting for your penfriend to complete the other half!' },
      { status: 403 }
    );
  }

  const finalStripBuf =
    typeof body.finalStripDataUrl === 'string' ? decodePngDataUrl(body.finalStripDataUrl) : null;
  if (!finalStripBuf) {
    return NextResponse.json({ error: 'Final photo strip image is missing.' }, { status: 400 });
  }

  const [guestPaths, finalStripPath, finalThumbPath] = await Promise.all([
    Promise.all(
      decodedFrames.map((buf, i) =>
        savePhotoboothWebp(room.id, `duo-guest-${i}`, buf, 720, 720, 82)
      )
    ),
    savePhotoboothWebp(room.id, 'duo-final-strip', finalStripBuf, 720, 1750, 84),
    savePhotoboothWebp(room.id, 'duo-final-thumb', finalStripBuf, 320, 780, 76),
  ]);

  await store.upsertPhotoboothDuo({
    room_id: room.id,
    host_id: existing.host_id,
    guest_id: me.id,
    filter_style: existing.filter_style,
    paper_style: paperStyle,
    host_frames: existing.host_frames,
    guest_frames: guestPaths,
    stickers,
    final_strip_path: finalStripPath,
    final_thumb_path: finalThumbPath,
    status: 'complete',
    host_completed_at: existing.host_completed_at,
    completed_at: now.toISOString(),
  });

  // Automatically hang the completed final-day Duo Strip on the shared 3D Christmas Tree!
  const existingDuoDay = await store.getLetterByAuthorDay(room.id, me.id, duoDay);
  if (!existingDuoDay || existingDuoDay.status !== 'sealed') {
    await store.sealLetter({
      room_id: room.id,
      author_id: me.id,
      day_index: duoDay,
      greeting: '',
      body: `Day ${duoDay} · Together Photo Booth Strip`,
      word_count: 0,
      checklist: [true, true, true],
      stamp_path: finalStripPath,
      thumb_path: finalThumbPath,
      secret_hash: null,
      secret_plain: null,
      secret_len: null,
      hint_first: null,
      lie_index: null,
      lie_facts: null,
      sealed_at: now.toISOString(),
      updated_at: now.toISOString(),
    });
  }

  const finalStripUrl = await getSignedStampUrl(finalStripPath, room.id);

  return NextResponse.json({
    ok: true,
    status: 'complete',
    finalStripUrl,
  });
}
