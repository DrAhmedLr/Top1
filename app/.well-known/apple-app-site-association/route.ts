import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const teamId = (process.env.APPLE_APP_TEAM_ID ?? '').trim();
  if (!teamId) {
    return NextResponse.json(
      { error: 'APPLE_APP_TEAM_ID is not configured.' },
      { status: 404, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  return NextResponse.json(
    {
      applinks: {
        details: [
          {
            appIDs: [`${teamId}.fit.top1.app`],
            components: [
              { '/': '/start/*' },
              { '/': '/login' },
              { '/': '/new-password' },
            ],
          },
        ],
      },
    },
    {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=3600',
      },
    }
  );
}
