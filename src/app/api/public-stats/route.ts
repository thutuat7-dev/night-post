import { NextResponse } from 'next/server';
import { getStore } from '@/lib/db';

/**
 * Anonymous aggregate usage metrics for the landing page & portfolio showcase.
 * Exposes zero room codes, names, or personal content.
 */
export async function GET() {
  try {
    const store = getStore();
    const stats = await store.getPublicStats();
    return NextResponse.json(stats, {
      status: 200,
      headers: {
        'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
      },
    });
  } catch {
    return NextResponse.json(
      { totalRooms: 0, totalLetters: 0, totalReports: 0, totalWords: 0 },
      { status: 200 }
    );
  }
}
