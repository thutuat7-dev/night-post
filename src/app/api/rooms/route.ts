import { NextResponse } from 'next/server';
import { buildSessionCookieHeader, createSessionToken, hashPin } from '@/lib/auth';
import { DEFAULT_START_AT, DEFAULT_UNLOCK_AT } from '@/lib/config';
import { getStore } from '@/lib/db';
import { generateRoomCode } from '@/lib/cryptoHelpers';
import { checkGuessRateLimit } from '@/lib/rateLimit';
import { validateDisplayName, validatePin } from '@/lib/rules';
import {
  buildChristmasCountdownWindow,
  buildTodayScheduleWindow,
  getServerNow,
} from '@/lib/time';
import type { StringColor } from '@/lib/types';

export async function POST(req: Request) {
  try {
    // Gentle anti-spam guard: max 12 rooms per IP per hour (skipped in test env)
    if (process.env.NODE_ENV !== 'test') {
      const ip =
        req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
        req.headers.get('x-real-ip') ||
        'local';
      const limit = checkGuessRateLimit(`room-create:${ip}`, Date.now(), 12, 60 * 60 * 1000);
      if (!limit.allowed) {
        return NextResponse.json(
          { error: 'Too many rooms created recently. Please try again later.' },
          { status: 429 }
        );
      }
    }

    const body = (await req.json()) as {
      displayName?: string;
      pin?: string;
      stringColor?: StringColor;
      scheduleMode?: 'today' | 'christmas' | 'christmas_auto';
      presetDays?: number;
    };

    const displayName = (body.displayName || '').trim();
    const pin = (body.pin || '').trim();
    const stringColor: StringColor =
      body.stringColor === 'pine_green' ? 'pine_green' : 'brick_red';

    if (!validateDisplayName(displayName)) {
      return NextResponse.json(
        { error: 'Please enter a display name (1–24 characters).' },
        { status: 400 }
      );
    }
    if (!validatePin(pin)) {
      return NextResponse.json(
        { error: 'Please choose a 4–6 digit PIN.' },
        { status: 400 }
      );
    }

    const now = getServerNow(req.headers.get('cookie'));
    const validPresetDays =
      typeof body.presetDays === 'number' && Number.isInteger(body.presetDays) && body.presetDays >= 1 && body.presetDays <= 14
        ? body.presetDays
        : undefined;

    const schedule =
      body.scheduleMode === 'christmas_auto' || validPresetDays !== undefined
        ? buildChristmasCountdownWindow(now, validPresetDays)
        : body.scheduleMode === 'today'
          ? buildTodayScheduleWindow(now)
          : { startAt: DEFAULT_START_AT, unlockAt: DEFAULT_UNLOCK_AT };

    const store = getStore();
    let code = generateRoomCode();
    for (let attempt = 0; attempt < 5; attempt++) {
      const existing = await store.getRoomByCode(code);
      if (!existing) break;
      code = generateRoomCode();
    }

    const room = await store.createRoom({
      code,
      start_at: schedule.startAt,
      unlock_at: schedule.unlockAt,
    });

    const pinHash = await hashPin(pin);
    const member = await store.createMember({
      room_id: room.id,
      display_name: displayName,
      pin_hash: pinHash,
      string_color: stringColor,
    });

    const token = createSessionToken(member.id, room.id);
    const res = NextResponse.json(
      {
        room: {
          id: room.id,
          code: room.code,
          startAt: room.start_at,
          unlockAt: room.unlock_at,
        },
        member: {
          id: member.id,
          displayName: member.display_name,
          stringColor: member.string_color,
        },
      },
      { status: 201 }
    );
    res.headers.set('Set-Cookie', buildSessionCookieHeader(token));
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create room.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
