import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const raw = (process.env.ANDROID_SHA256_CERT_FINGERPRINT ?? '').trim();
  const fingerprints = raw
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

  if (fingerprints.length === 0) {
    return NextResponse.json(
      { error: 'ANDROID_SHA256_CERT_FINGERPRINT is not configured.' },
      { status: 404, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  return NextResponse.json(
    [
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: 'fit.top1.app',
          sha256_cert_fingerprints: fingerprints,
        },
      },
    ],
    {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=3600',
      },
    }
  );
}
