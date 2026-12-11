import { NextResponse } from 'next/server';
import { getStore } from '@/lib/db';
import { requireRoomAuth } from '@/lib/serverHelpers';

/**
 * Allows the author of a sealed letter to hang/reposition their stamp ornament
 * on their favourite branch of the 3D ASCII Christmas tree.
 */
export async function PATCH(
  req: Request,
  context: { params: Promise<{ letterId: string }> }
) {
  const auth = await requireRoomAuth(req);
  if (!auth.ok) return auth.response;
  const { room, me } = auth.ctx;

  const { letterId } = await context.params;
  const store = getStore();
  const letter = await store.getLetterById(letterId);

  if (!letter || letter.room_id !== room.id || letter.author_id !== me.id) {
    return NextResponse.json({ error: 'Letter not found.' }, { status: 404 });
  }
  if (letter.status !== 'sealed') {
    return NextResponse.json({ error: 'Seal your letter before hanging its stamp.' }, { status: 400 });
  }

  const body = (await req.json()) as { treeF?: number; treeAngle?: number };
  const treeF = Number(body.treeF);
  const treeAngle = Number(body.treeAngle);

  if (
    !Number.isFinite(treeF) ||
    treeF < 0.06 ||
    treeF > 0.92 ||
    !Number.isFinite(treeAngle)
  ) {
    return NextResponse.json({ error: 'Invalid placement coordinates.' }, { status: 400 });
  }

  const normalizedAngle = ((treeAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const updated = await store.updateLetterPlacement(letter.id, treeF, normalizedAngle);

  return NextResponse.json({
    ok: true,
    letterId: updated.id,
    treeF: updated.tree_f,
    treeAngle: updated.tree_angle,
  });
}
