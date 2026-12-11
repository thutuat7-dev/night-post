import { NextResponse } from 'next/server';
import { MAX_ROOM_MEMBERS } from '@/lib/config';
import { getStore } from '@/lib/db';

export async function GET(
  _req: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const store = getStore();
  const room = await store.getRoomByCode(code);
  if (!room) {
    return NextResponse.json({ error: 'Room not found.' }, { status: 404 });
  }

  const members = await store.listMembersByRoom(room.id);
  return NextResponse.json({
    code: room.code,
    memberCount: members.length,
    isFull: members.length >= MAX_ROOM_MEMBERS,
    members: members.map((m) => ({
      id: m.id,
      displayName: m.display_name,
      stringColor: m.string_color,
    })),
  });
}
