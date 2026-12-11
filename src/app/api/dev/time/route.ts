import { NextResponse } from 'next/server';
import { DEV_TIME_COOKIE_NAME, isDevTimeAllowed } from '@/lib/config';
import {
  DEV_TIME_PRESETS,
  formatDisplayDate,
  getDevSimulatedTime,
  getServerNow,
  setDevSimulatedTime,
} from '@/lib/time';

export async function GET(req: Request) {
  if (!isDevTimeAllowed()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  const now = getServerNow(req.headers.get('cookie'));
  return NextResponse.json({
    simulatedTimeIso: getDevSimulatedTime(),
    effectiveNowIso: now.toISOString(),
    displayDate: formatDisplayDate(now),
    presets: DEV_TIME_PRESETS,
  });
}

export async function POST(req: Request) {
  if (!isDevTimeAllowed()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const body = (await req.json()) as { iso?: string | null };
  try {
    setDevSimulatedTime(body.iso ?? null);
  } catch {
    return NextResponse.json({ error: 'Invalid date.' }, { status: 400 });
  }

  const now = getServerNow();
  const res = NextResponse.json({
    simulatedTimeIso: getDevSimulatedTime(),
    effectiveNowIso: now.toISOString(),
    displayDate: formatDisplayDate(now),
  });

  if (body.iso) {
    res.headers.set(
      'Set-Cookie',
      `${DEV_TIME_COOKIE_NAME}=${encodeURIComponent(body.iso)}; Path=/; SameSite=Lax; Max-Age=86400`
    );
  } else {
    res.headers.set(
      'Set-Cookie',
      `${DEV_TIME_COOKIE_NAME}=; Path=/; SameSite=Lax; Max-Age=0`
    );
  }
  return res;
}
