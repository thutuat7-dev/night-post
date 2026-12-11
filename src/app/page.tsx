import React from 'react';
import { NightPostApp } from '@/components/NightPostApp';

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ room?: string }>;
}) {
  const params = await searchParams;
  const initialRoomCode = typeof params.room === 'string' ? params.room : '';
  return <NightPostApp initialRoomCode={initialRoomCode} />;
}
