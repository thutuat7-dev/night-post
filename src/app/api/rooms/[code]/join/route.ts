import { NextResponse } from 'next/server';
import {
  buildSessionCookieHeader,
  createSessionToken,
  hashPin,
  verifyPin,
} from '@/lib/auth';
import { MAX_ROOM_MEMBERS } from '@/lib/config';
import { getStore } from '@/lib/db';
import { validateDisplayName, validatePin } from '@/lib/rules';
import type { StringColor } from '@/lib/types';

export async function POST(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const body = (await req.json()) as {
      mode?: 'join' | 'login';
      memberId?: string;
      displayName?: string;
      pin?: string;
    };

    const pin = (body.pin || '').trim();
    if (!validatePin(pin)) {
      return NextResponse.json({ error: 'PIN must be 4–6 digits.' }, { status: 400 });
    }

    const store = getStore();
    const room = await store.getRoomByCode(code);
    if (!room) {
      return NextResponse.json({ error: 'Room not found.' }, { status: 404 });
    }

    const members = await store.listMembersByRoom(room.id);

    // Sign back in as an existing member
    if (body.mode === 'login' || body.memberId) {
      const target = body.memberId
        ? members.find((m) => m.id === body.memberId)
        : members.find(
            (m) => m.display_name.toLowerCase() === (body.displayName || '').trim().toLowerCase()
          );

      if (!target) {
        return NextResponse.json({ error: 'Member not found in this room.' }, { status: 404 });
      }
      const ok = await verifyPin(pin, target.pin_hash);
      if (!ok) {
        return NextResponse.json({ error: 'Wrong PIN. Try again!' }, { status: 401 });
      }

      const token = createSessionToken(target.id, room.id);
      const res = NextResponse.json({
        room: { id: room.id, code: room.code },
        member: {
          id: target.id,
          displayName: target.display_name,
          stringColor: target.string_color,
        },
      });
      res.headers.set('Set-Cookie', buildSessionCookieHeader(token));
      return res;
    }

    // Join as the 2nd member
    if (members.length >= MAX_ROOM_MEMBERS) {
      return NextResponse.json(
        { error: 'This room already has 2 penfriends. Sign in instead!' },
        { status: 403 }
      );
    }

    const displayName = (body.displayName || '').trim();
    if (!validateDisplayName(displayName)) {
      return NextResponse.json(
        { error: 'Please enter a display name (1–24 characters).' },
        { status: 400 }
      );
    }

    if (members.some((m) => m.display_name.toLowerCase() === displayName.toLowerCase())) {
      return NextResponse.json(
        { error: 'That name is already taken in this room. Pick a different name or sign in.' },
        { status: 409 }
      );
    }

    // Assign opposite ornament string color automatically
    const usedColor = members[0]?.string_color;
    const stringColor: StringColor = usedColor === 'brick_red' ? 'pine_green' : 'brick_red';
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
    const message = err instanceof Error ? err.message : 'Failed to join room.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
