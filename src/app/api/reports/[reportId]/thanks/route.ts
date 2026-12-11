import { NextResponse } from 'next/server';
import { MAX_THANKS_CHARS } from '@/lib/config';
import { getStore } from '@/lib/db';
import { requireRoomAuth } from '@/lib/serverHelpers';

export async function POST(
  req: Request,
  context: { params: Promise<{ reportId: string }> }
) {
  const auth = await requireRoomAuth(req);
  if (!auth.ok) return auth.response;
  const { room, me, now } = auth.ctx;

  const { reportId } = await context.params;
  const store = getStore();
  const report = await store.getReportById(reportId);
  if (!report) {
    return NextResponse.json({ error: 'Report not found.' }, { status: 404 });
  }

  const letter = await store.getLetterById(report.letter_id);
  if (!letter || letter.room_id !== room.id || letter.author_id !== me.id) {
    return NextResponse.json(
      { error: 'Only the letter writer can send a Thank you note.' },
      { status: 403 }
    );
  }

  if (report.thanks_text) {
    return NextResponse.json(
      { error: 'You already sent a Thank you reply to this report.' },
      { status: 409 }
    );
  }

  const body = (await req.json()) as { text?: string };
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text || text.length > MAX_THANKS_CHARS) {
    return NextResponse.json(
      { error: `Thank you note must be 1–${MAX_THANKS_CHARS} characters.` },
      { status: 400 }
    );
  }

  const updated = await store.setReportThanks(report.id, text, now.toISOString());
  return NextResponse.json({ report: updated });
}
