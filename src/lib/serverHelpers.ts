import 'server-only';
import { NextResponse } from 'next/server';
import { getSessionFromRequest } from './auth';
import { getStore } from './db';
import { getServerNow } from './time';
import type { MemberRecord, RoomRecord } from './types';

export interface AuthContext {
  room: RoomRecord;
  me: MemberRecord;
  partner: MemberRecord | null;
  members: MemberRecord[];
  now: Date;
}

export async function requireRoomAuth(
  req: Request
): Promise<{ ok: true; ctx: AuthContext } | { ok: false; response: NextResponse }> {
  const session = getSessionFromRequest(req);
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Not signed in.' }, { status: 401 }),
    };
  }

  const store = getStore();
  const [room, me] = await Promise.all([
    store.getRoomById(session.roomId),
    store.getMemberById(session.memberId),
  ]);

  if (!room || !me || me.room_id !== room.id) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Room membership required.' }, { status: 403 }),
    };
  }

  const members = await store.listMembersByRoom(room.id);
  const partner = members.find((m) => m.id !== me.id) || null;
  const now = getServerNow(req.headers.get('cookie'));

  return {
    ok: true,
    ctx: { room, me, partner, members, now },
  };
}
