import { NextResponse } from 'next/server';
import { buildSessionCookieHeader, createSessionToken, hashPin } from '@/lib/auth';
import { DEFAULT_START_AT, DEFAULT_UNLOCK_AT } from '@/lib/config';
import { getStore } from '@/lib/db';
import { generateRoomCode } from '@/lib/cryptoHelpers';
import { validateDisplayName, validatePin } from '@/lib/rules';
import type { StringColor } from '@/lib/types';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      displayName?: string;
      pin?: string;
      stringColor?: StringColor;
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

    const store = getStore();
    let code = generateRoomCode();
    for (let attempt = 0; attempt < 5; attempt++) {
      const existing = await store.getRoomByCode(code);
      if (!existing) break;
      code = generateRoomCode();
    }

    const room = await store.createRoom({
      code,
      start_at: DEFAULT_START_AT,
      unlock_at: DEFAULT_UNLOCK_AT,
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
        room: { id: room.id, code: room.code },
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
