import { NextResponse } from 'next/server';
import { getOperator } from '@/app/admin/access';
import { loadExpoFunnelSummary } from '@/lib/expoFunnel';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const access = await getOperator();
  if (access.state === 'signed-out') {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  if (access.state === 'denied') {
    return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
  }
  if (access.state === 'unavailable') {
    return NextResponse.json({ error: 'Admin auth unavailable.' }, { status: 503 });
  }

  try {
    const url = new URL(request.url);
    const rawDays = Number(url.searchParams.get('days') ?? '30');
    const summary = await loadExpoFunnelSummary(rawDays);
    return NextResponse.json(summary, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (err) {
    console.error('[admin/expo-funnel]', err);
    return NextResponse.json(
      { error: 'Unable to load Expo funnel telemetry.' },
      { status: 500 }
    );
  }
}
