import { NextResponse } from 'next/server';
import { getSessionFromRequest, verifyStampSignToken } from '@/lib/auth';
import { readStampFile } from '@/lib/storage';

export async function GET(
  req: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await context.params;
  const pathKey = segments.join('/');
  const roomId = segments[0];

  if (!roomId || segments.length < 3) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const url = new URL(req.url);
  const token = url.searchParams.get('token');
  const session = getSessionFromRequest(req);

  const authorizedByToken = verifyStampSignToken(pathKey, roomId, token);
  const authorizedBySession = Boolean(session && session.roomId === roomId);

  if (!authorizedByToken && !authorizedBySession) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const buffer = await readStampFile(pathKey);
  if (!buffer) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const contentType = pathKey.toLowerCase().endsWith('.webp') ? 'image/webp' : 'image/png';

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'private, max-age=86400, immutable',
    },
  });
}
